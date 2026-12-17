import * as THREE from 'three';
import {
  RELIC_LOCATIONS,
  ROUTE_BLUEPRINTS,
  SANCTUARY_RADIUS,
  WORLD_RADIUS,
} from './config.js';
import { formatCost, makeTextSprite } from './house.js';

export class WorldEnvironment {
  constructor(scene, particles) {
    this.scene = scene;
    this.particles = particles;

    this.nodes = [];
    this.blueprints = [];
    this.relics = [];
    this.rockOutcrops = [];
    this.forestFogClouds = [];

    this.seaMesh = null;
    this.tidePhase = 0; // 0..2PI; low tide when sin < 0
    this.tideLevel = 0;

    this._buildGround();
    this._buildSanctuary();
    this._buildNaturalRockOutcrops();
    this._buildHarvestNodes();
    this._buildForestFog();
    this._buildRouteBlueprints();
    this._buildRelics();
  }

  _buildGround() {
    // 3 distinct 120-degree biome wedges
    const makeSector = (startAngle, length, color, y = -0.05) => {
      const geo = new THREE.CircleGeometry(WORLD_RADIUS, 36, startAngle, length);
      const mat = new THREE.MeshStandardMaterial({
        color,
        roughness: 0.92,
        flatShading: true,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = y;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
      return mesh;
    };

    // Note: CircleGeometry rotates around -Z when rotated -PI/2 on X, so atan2(z, x) corresponds to -theta!
    // Sunken Sea: atan2(z, x) in [PI/6, 5PI/6] -> CircleGeometry theta in [-5PI/6, -PI/6]
    makeSector((-5 * Math.PI) / 6, (2 * Math.PI) / 3, 0x0e7490, -0.55); // seabed sandbar
    // Great Desert: atan2(z, x) in [-PI/2, PI/6] -> CircleGeometry theta in [-PI/6, PI/2]
    makeSector(-Math.PI / 6, (2 * Math.PI) / 3, 0xeab308, -0.02);
    // Deep Forest: remaining 120° -> CircleGeometry theta in [PI/2, 7PI/6]
    makeSector(Math.PI / 2, (2 * Math.PI) / 3, 0x15803d, -0.02);

    // Animated translucent Sea Water plane over the South sector
    const seaGeo = new THREE.CircleGeometry(WORLD_RADIUS + 4, 36, (-5 * Math.PI) / 6, (2 * Math.PI) / 3);
    const seaMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      roughness: 0.25,
      metalness: 0.1,
      transparent: true,
      opacity: 0.78,
    });
    this.seaMesh = new THREE.Mesh(seaGeo, seaMat);
    this.seaMesh.rotation.x = -Math.PI / 2;
    this.seaMesh.position.y = -0.15;
    this.scene.add(this.seaMesh);
  }

  _buildSanctuary() {
    const islandGeo = new THREE.CylinderGeometry(SANCTUARY_RADIUS, SANCTUARY_RADIUS + 1.2, 0.7, 24);
    const islandMat = new THREE.MeshStandardMaterial({
      color: 0x65a30d,
      roughness: 0.85,
      flatShading: true,
    });
    const island = new THREE.Mesh(islandGeo, islandMat);
    island.position.y = -0.32;
    island.receiveShadow = true;
    this.scene.add(island);

    // Stone border ring
    const rimGeo = new THREE.TorusGeometry(SANCTUARY_RADIUS, 0.35, 6, 36);
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.9, flatShading: true });
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.05;
    this.scene.add(rim);

    // Directional biome signposts
    const signs = [
      { x: -10.5, z: -6.2, text: '🌲 FOREST' },
      { x: 10.5, z: -6.2, text: '🏜️ DESERT' },
      { x: 0, z: 11.2, text: '🌊 SEA' },
    ];
    signs.forEach((s) => {
      const sp = makeTextSprite(s.text, 'rgba(15,23,42,0.75)', '#f8fafc');
      sp.scale.set(3.2, 0.8, 1);
      sp.position.set(s.x, 1.9, s.z);
      this.scene.add(sp);
    });
  }

  _buildNaturalRockOutcrops() {
    // Small safe rocky islands scattered in the desert so player can duck off sand
    const spots = [
      { x: 23, z: -4, r: 3.1 },
      { x: 35, z: -10, r: 3.4 },
      { x: 25, z: -26, r: 3.0 },
      { x: 48, z: -16, r: 3.6 },
      { x: 46, z: -38, r: 3.4 },
      { x: 58, z: -22, r: 3.2 },
    ];
    const mat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.92, flatShading: true });
    spots.forEach((s) => {
      const slab = new THREE.Mesh(new THREE.CylinderGeometry(s.r, s.r + 0.5, 0.42, 7), mat);
      slab.position.set(s.x, 0.18, s.z);
      slab.receiveShadow = true;
      slab.castShadow = true;
      this.scene.add(slab);
      this.rockOutcrops.push(s);
    });
  }

  _buildHarvestNodes() {
    // 1. Starter Stone Boulders around Sanctuary rim
    const starterStones = [
      { x: -9.5, z: 3.5 },
      { x: -7.5, z: 8.5 },
      { x: 9.8, z: 3.0 },
      { x: 8.0, z: 8.2 },
      { x: 11.0, z: -1.5 },
      { x: -11.2, z: -1.2 },
    ];
    starterStones.forEach((p, i) =>
      this._addNode({
        id: `stone_${i}`,
        type: 'stone',
        biome: 'sanctuary',
        x: p.x,
        z: p.z,
        maxHp: 3,
        yieldAmount: 3,
        minTool: 0,
      })
    );

    // 2. Deep Forest Trees (NW) + Ironwood in deeper ring
    const forestPoints = [
      [-18, -3], [-21, -12], [-15, -18], [-25, -6], [-29, -20],
      [-20, -25], [-33, -10], [-36, -28], [-28, -32], [-42, -16],
      [-45, -26], [-39, -37], [-50, -20], [-54, -36], [-47, -42],
      [-32, -2], [-24, 2], [-40, -6], [-56, -24],
    ];
    forestPoints.forEach(([x, z], i) => {
      const dist = Math.hypot(x, z);
      const isIronwood = dist > 42;
      this._addNode({
        id: `tree_${i}`,
        type: isIronwood ? 'ironwood' : 'wood',
        biome: 'forest',
        x,
        z,
        maxHp: isIronwood ? 5 : 3,
        yieldAmount: isIronwood ? 5 : 3,
        minTool: isIronwood ? 2 : 0,
      });
    });

    // 3. Great Desert Layered Sand Mounds (NE) — physically shrink when dug!
    const desertPoints = [
      [20, -5], [22, -15], [16, -21], [27, -23], [32, -8],
      [35, -19], [38, -29], [28, -34], [43, -12], [46, -27],
      [50, -35], [55, -19], [58, -28], [41, -40], [34, 2],
      [24, 5], [48, -6],
    ];
    desertPoints.forEach(([x, z], i) => {
      const dist = Math.hypot(x, z);
      const isDeep = dist > 36;
      this._addNode({
        id: `sand_${i}`,
        type: 'iron',
        biome: 'desert',
        x,
        z,
        maxHp: isDeep ? 5 : 3,
        yieldAmount: isDeep ? 4 : 2,
        minTool: isDeep ? 1 : 0,
        isSandMound: true,
      });
    });

    // 4. Sunken Sea Shipwrecks & Coral Reefs (South) — salvageable at Low Tide!
    const seaPoints = [
      [-8, 22], [8, 23], [-12, 30], [11, 31], [-7, 38],
      [9, 39], [-14, 46], [13, 47], [-6, 53], [7, 54],
      [-18, 36], [17, 37],
    ];
    seaPoints.forEach(([x, z], i) => {
      this._addNode({
        id: `sea_${i}`,
        type: 'resin',
        biome: 'sea',
        x,
        z,
        maxHp: 3,
        yieldAmount: 3,
        minTool: 0,
        lowTideOnly: true,
      });
    });
  }

  _addNode(cfg) {
    const group = new THREE.Group();
    group.position.set(cfg.x, 0, cfg.z);

    if (cfg.type === 'wood' || cfg.type === 'ironwood') {
      const trunkColor = cfg.type === 'ironwood' ? 0x451a03 : 0x78350f;
      const leafColor = cfg.type === 'ironwood' ? 0x065f46 : 0x22c55e;
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.42, 1.9, 6),
        new THREE.MeshStandardMaterial({ color: trunkColor, roughness: 0.9, flatShading: true })
      );
      trunk.position.y = 0.95;
      trunk.castShadow = true;
      group.add(trunk);

      const foliage1 = new THREE.Mesh(
        new THREE.ConeGeometry(1.45, 2.5, 7),
        new THREE.MeshStandardMaterial({ color: leafColor, roughness: 0.8, flatShading: true })
      );
      foliage1.position.y = 2.6;
      foliage1.castShadow = true;
      group.add(foliage1);

      const foliage2 = new THREE.Mesh(
        new THREE.ConeGeometry(1.05, 1.9, 7),
        new THREE.MeshStandardMaterial({ color: leafColor, roughness: 0.75, flatShading: true })
      );
      foliage2.position.y = 3.9;
      foliage2.castShadow = true;
      group.add(foliage2);
    } else if (cfg.type === 'stone') {
      const rock = new THREE.Mesh(
        new THREE.DodecahedronGeometry(1.15, 0),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.92, flatShading: true })
      );
      rock.position.y = 0.75;
      rock.scale.set(1.1, 0.8, 1.0);
      rock.castShadow = true;
      group.add(rock);
    } else if (cfg.isSandMound) {
      // Buried scrap peeking out of a diggable sand mound
      const mound = new THREE.Mesh(
        new THREE.ConeGeometry(1.8, 1.25, 8),
        new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.95, flatShading: true })
      );
      mound.position.y = 0.55;
      mound.receiveShadow = true;
      group.add(mound);

      const scrap = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.55, 0),
        new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.6, roughness: 0.35 })
      );
      scrap.position.set(0.15, 1.05, 0);
      scrap.castShadow = true;
      group.add(scrap);
      cfg.moundMesh = mound;
    } else if (cfg.type === 'resin') {
      // Sunken wreck crate + glowing turquoise coral crystal
      const crate = new THREE.Mesh(
        new THREE.BoxGeometry(1.4, 0.9, 1.1),
        new THREE.MeshStandardMaterial({ color: 0x713f12, roughness: 0.85, flatShading: true })
      );
      crate.position.y = 0.15;
      crate.rotation.y = 0.4;
      group.add(crate);

      const crystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.65, 0),
        new THREE.MeshStandardMaterial({
          color: 0x2dd4bf,
          emissive: 0x0d9488,
          emissiveIntensity: 0.45,
          roughness: 0.3,
          flatShading: true,
        })
      );
      crystal.position.set(0, 0.85, 0);
      group.add(crystal);
    }

    this.scene.add(group);
    this.nodes.push({
      ...cfg,
      group,
      hp: cfg.maxHp,
      respawnTimer: 0,
      shakeTimer: 0,
      active: true,
    });
  }

  _buildForestFog() {
    // Soft translucent dark-teal shadow clouds over deep forest until lanterns clear them
    const spots = [
      { x: -27, z: -16, clearBy: 'forest_lantern_1' },
      { x: -38, z: -22, clearBy: 'forest_outpost' },
      { x: -50, z: -29, clearBy: 'forest_lantern_2' },
      { x: -56, z: -34, clearBy: 'forest_lantern_2' },
    ];
    spots.forEach((s) => {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x0f172a,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      });
      const cloud = new THREE.Mesh(new THREE.SphereGeometry(7.2, 10, 8), mat);
      cloud.position.set(s.x, 2.8, s.z);
      cloud.scale.set(1.2, 0.45, 1.2);
      this.scene.add(cloud);
      this.forestFogClouds.push({ mesh: cloud, clearBy: s.clearBy });
    });
  }

  _buildRouteBlueprints() {
    ROUTE_BLUEPRINTS.forEach((bp) => {
      const group = new THREE.Group();
      group.position.set(bp.x, 0, bp.z);
      group.rotation.y = bp.rot || 0;

      // Blueprint ghost pad
      const ghost = new THREE.Group();
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(1.7, 2.2, 24),
        new THREE.MeshBasicMaterial({
          color: bp.biome === 'forest' ? 0x4ade80 : bp.biome === 'desert' ? 0xfbbf24 : 0x38bdf8,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.8,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.12;
      ghost.add(ring);

      const label = makeTextSprite(`${bp.label} (${formatCost(bp.cost)})`);
      label.position.set(0, 2.6, 0);
      ghost.add(label);
      group.add(ghost);

      // Built structure mesh
      const built = this._createStructureMesh(bp);
      built.visible = false;
      group.add(built);

      this.scene.add(group);
      this.blueprints.push({
        ...bp,
        group,
        ghost,
        built,
        isBuilt: false,
      });
    });
  }

  _createStructureMesh(bp) {
    const g = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.85, flatShading: true });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.88, flatShading: true });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.5, roughness: 0.45 });

    if (bp.kind === 'palisade') {
      // Twin log palisade walls lining the forest path
      [-2.8, 2.8].forEach((side) => {
        for (let i = -2; i <= 2; i++) {
          const log = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 2.4, 6), woodMat);
          log.position.set(i * 1.1, 1.2, side);
          log.castShadow = true;
          g.add(log);
        }
      });
    } else if (bp.kind === 'lantern') {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 3.6, 6), woodMat);
      post.position.y = 1.8;
      g.add(post);
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.45, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xfef08a })
      );
      orb.position.y = 3.8;
      g.add(orb);
      const light = new THREE.PointLight(0xfde047, 2.8, 16);
      light.position.y = 4.0;
      g.add(light);
    } else if (bp.kind === 'watch_hut') {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.4, 4.4), woodMat);
      deck.position.y = 0.2;
      g.add(deck);
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.4, 3.2), woodMat);
      cabin.position.y = 1.6;
      cabin.castShadow = true;
      g.add(cabin);
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(2.9, 1.7, 4),
        new THREE.MeshStandardMaterial({ color: 0x0f766e, flatShading: true })
      );
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 3.6;
      g.add(roof);
      const light = new THREE.PointLight(0xfb923c, 3.0, 18);
      light.position.set(0, 3.2, 2.0);
      g.add(light);
    } else if (bp.kind === 'stone_pad' || bp.kind === 'stone_bunker') {
      // Silent Stone Slabs that completely mask footsteps from Sandworms
      const radius = bp.kind === 'stone_bunker' ? 4.4 : 3.4;
      const slab = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius + 0.35, 0.36, 8), stoneMat);
      slab.position.y = 0.18;
      slab.receiveShadow = true;
      g.add(slab);

      if (bp.kind === 'stone_bunker') {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const wall = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.6, 0.55), stoneMat);
          wall.position.set(Math.cos(a) * 3.2, 1.0, Math.sin(a) * 3.2);
          wall.rotation.y = -a + Math.PI / 2;
          wall.castShadow = true;
          g.add(wall);
        }
      }
    } else if (bp.kind === 'pier' || bp.kind === 'sea_dock') {
      const width = bp.kind === 'sea_dock' ? 6.6 : 4.6;
      const len = bp.kind === 'sea_dock' ? 6.6 : 11.5;
      const deck = new THREE.Mesh(new THREE.BoxGeometry(width, 0.35, len), woodMat);
      deck.position.y = 0.45;
      deck.receiveShadow = true;
      deck.castShadow = true;
      g.add(deck);

      // Iron anchor pilings on corners
      [-width / 2 + 0.35, width / 2 - 0.35].forEach((px) => {
        [-len / 2 + 0.6, len / 2 - 0.6].forEach((pz) => {
          const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 2.4, 6), ironMat);
          piling.position.set(px, 0.3, pz);
          g.add(piling);
        });
      });
    }
    return g;
  }

  _buildRelics() {
    RELIC_LOCATIONS.forEach((rel) => {
      const group = new THREE.Group();
      group.position.set(rel.x, 0, rel.z);

      const ped = new THREE.Mesh(
        new THREE.CylinderGeometry(1.5, 1.9, 0.9, 8),
        new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.7, flatShading: true })
      );
      ped.position.y = 0.45;
      group.add(ped);

      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.95, 0),
        new THREE.MeshStandardMaterial({
          color: rel.color,
          emissive: rel.color,
          emissiveIntensity: 0.6,
          roughness: 0.2,
          flatShading: true,
        })
      );
      gem.position.y = 2.1;
      group.add(gem);

      const label = makeTextSprite(`🔮 ${rel.name}`, 'rgba(15,23,42,0.88)', '#e9d5ff');
      label.position.set(0, 3.8, 0);
      group.add(label);

      this.scene.add(group);
      this.relics.push({ ...rel, group, gem, label, collected: false });
    });
  }

  syncBuiltRoutes(builtRoutes, collectedRelics) {
    this.blueprints.forEach((bp) => {
      const built = !!builtRoutes[bp.id];
      bp.isBuilt = built;
      bp.ghost.visible = !built;
      bp.built.visible = built;
    });

    this.forestFogClouds.forEach((cloud) => {
      cloud.mesh.visible = !builtRoutes[cloud.clearBy];
    });

    this.relics.forEach((r) => {
      const got = !!collectedRelics[r.id];
      r.collected = got;
      r.gem.visible = !got;
      r.label.visible = !got;
    });
  }

  isLowTide() {
    return Math.sin(this.tidePhase) < 0.08;
  }

  getTideNormalized() {
    // 0 = lowest tide, 1 = highest tide
    return (Math.sin(this.tidePhase) + 1) * 0.5;
  }

  isSafeSpot(x, z, biome) {
    if (biome === 'sanctuary') return true;
    for (const bp of this.blueprints) {
      if (!bp.isBuilt) continue;
      if (Math.hypot(x - bp.x, z - bp.z) <= bp.safeRadius) return true;
    }
    if (biome === 'desert') {
      for (const rock of this.rockOutcrops) {
        if (Math.hypot(x - rock.x, z - rock.z) <= rock.r + 0.6) return true;
      }
    }
    return false;
  }

  update(dt, time) {
    // Tide cycle (~28s full cycle)
    this.tidePhase += dt * 0.22;
    const tideNorm = this.getTideNormalized();
    this.tideLevel = -0.52 + tideNorm * 0.82; // low tide exposes seabed, high tide floods
    if (this.seaMesh) {
      this.seaMesh.position.y = this.tideLevel + Math.sin(time * 2.1) * 0.04;
    }

    // Node respawn & hit-shake animation
    for (const node of this.nodes) {
      if (!node.active) {
        node.respawnTimer -= dt;
        if (node.respawnTimer <= 0) {
          node.active = true;
          node.hp = node.maxHp;
          node.group.visible = true;
          node.group.scale.set(1, 1, 1);
          if (node.moundMesh) node.moundMesh.scale.set(1, 1, 1);
        }
      } else if (node.shakeTimer > 0) {
        node.shakeTimer = Math.max(0, node.shakeTimer - dt);
        node.group.rotation.z = Math.sin(node.shakeTimer * 45) * 0.14;
      } else {
        node.group.rotation.z = 0;
      }
    }

    // Relic float spin
    for (const r of this.relics) {
      if (!r.collected) {
        r.gem.rotation.y = time * 1.6;
        r.gem.position.y = 2.05 + Math.sin(time * 2.8) * 0.25;
      }
    }
  }
}
