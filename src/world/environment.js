import * as THREE from 'three';
import {
  RELIC_LOCATIONS,
  ROUTE_BLUEPRINTS,
  SANCTUARY_RADIUS,
  WORLD_RADIUS,
  getBiomeAt,
} from './config.js';
import { TerrainSystem, getTerrainHeight } from './terrain.js';
import { createWoodTexture } from './textures.js';
import { formatCost, makeTextSprite } from './house.js';

export class WorldEnvironment {
  constructor(scene, particles) {
    this.scene = scene;
    this.particles = particles;
    this.woodTex = createWoodTexture();

    this.terrain = new TerrainSystem(scene);

    this.nodes = [];
    this.blueprints = [];
    this.relics = [];
    this.rockOutcrops = [];
    this.forestFogClouds = [];
    this.clouds = [];

    this.tidePhase = 0; // 0..2PI; low tide when sin < 0
    this.tideLevel = -0.35;

    this._buildDecorativeFoliage();
    this._buildNaturalRockOutcrops();
    this._buildHarvestNodes();
    this._buildForestFog();
    this._buildRouteBlueprints();
    this._buildRelics();
    this._buildDriftingClouds();
  }

  _buildDecorativeFoliage() {
    // 1. Instanced grass tufts across Sanctuary & Forest
    const grassGeo = new THREE.ConeGeometry(0.16, 0.55, 4);
    const grassMat = new THREE.MeshStandardMaterial({
      color: 0x4ade80,
      roughness: 0.85,
      flatShading: true,
    });
    const grassMatrices = [];
    const dummy = new THREE.Object3D();

    for (let i = 0; i < 260; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 6 + Math.random() * 58;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const biome = getBiomeAt(x, z);
      if (biome !== 'forest' && biome !== 'sanctuary') continue;
      if (r < 7.5) continue;
      const y = getTerrainHeight(x, z);
      dummy.position.set(x, y + 0.22, z);
      dummy.rotation.set((Math.random() - 0.5) * 0.2, Math.random() * Math.PI, (Math.random() - 0.5) * 0.2);
      const s = 0.7 + Math.random() * 0.8;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      grassMatrices.push(dummy.matrix.clone());
    }

    if (grassMatrices.length > 0) {
      const inst = new THREE.InstancedMesh(grassGeo, grassMat, grassMatrices.length);
      grassMatrices.forEach((m, i) => inst.setMatrixAt(i, m));
      inst.instanceMatrix.needsUpdate = true;
      this.scene.add(inst);
    }

    // 2. Stylized Desert Cacti & Bleached Rib Arches (NE)
    const cactusMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.8, flatShading: true });
    const cactusSpots = [
      [18, -12], [26, -7], [31, -24], [40, -16], [49, -22], [53, -38], [21, -28], [44, -8],
    ];
    cactusSpots.forEach(([x, z]) => {
      const y = getTerrainHeight(x, z);
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.rotation.y = Math.random() * Math.PI * 2;

      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 2.2, 6), cactusMat);
      stem.position.y = 1.1;
      stem.castShadow = true;
      g.add(stem);

      const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.9, 6), cactusMat);
      armL.position.set(-0.42, 1.35, 0);
      armL.rotation.z = Math.PI / 4;
      g.add(armL);

      const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.8, 6), cactusMat);
      armR.position.set(0.38, 1.05, 0);
      armR.rotation.z = -Math.PI / 4;
      g.add(armR);

      this.scene.add(g);
    });

    // 3. Coastal Palm Trees near the Southern Beach
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.9, flatShading: true });
    const frondMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.75, flatShading: true });
    const palmSpots = [[-9.5, 11.2], [9.5, 11.2], [-12.5, 8.2], [12.5, 8.2]];
    palmSpots.forEach(([x, z]) => {
      const y = getTerrainHeight(x, z);
      const g = new THREE.Group();
      g.position.set(x, y, z);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 3.6, 6), trunkMat);
      trunk.position.y = 1.75;
      trunk.rotation.z = x > 0 ? -0.15 : 0.15;
      trunk.castShadow = true;
      g.add(trunk);

      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const frond = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.1, 4), frondMat);
        frond.position.set(Math.cos(a) * 0.75, 3.5, Math.sin(a) * 0.75);
        frond.rotation.z = Math.PI / 2.6;
        frond.rotation.y = -a;
        frond.castShadow = true;
        g.add(frond);
      }
      this.scene.add(g);
    });
  }

  _buildNaturalRockOutcrops() {
    const spots = [
      { x: 23, z: -4, r: 3.2 },
      { x: 35, z: -10, r: 3.5 },
      { x: 25, z: -26, r: 3.1 },
      { x: 48, z: -16, r: 3.6 },
      { x: 46, z: -38, r: 3.4 },
      { x: 58, z: -22, r: 3.3 },
    ];
    const mat = new THREE.MeshStandardMaterial({ color: 0xa8a29e, roughness: 0.92, flatShading: true });
    spots.forEach((s) => {
      const y = getTerrainHeight(s.x, s.z);
      const slab = new THREE.Mesh(new THREE.CylinderGeometry(s.r, s.r + 0.65, 0.55, 8), mat);
      slab.position.set(s.x, y + 0.12, s.z);
      slab.receiveShadow = true;
      slab.castShadow = true;
      this.scene.add(slab);
      this.rockOutcrops.push(s);
    });
  }

  _buildHarvestNodes() {
    // 1. Starter Stone Boulders around Sanctuary rim
    const starterStones = [
      { x: -9.8, z: 3.2 },
      { x: -7.8, z: 8.0 },
      { x: 9.8, z: 3.2 },
      { x: 7.8, z: 8.0 },
      { x: 10.6, z: -2.0 },
      { x: -10.6, z: -2.0 },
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

    // 3. Great Desert Layered Sand Mounds (NE)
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

    // 4. Sunken Sea Shipwrecks & Coral Reefs (South)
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
    const y = getTerrainHeight(cfg.x, cfg.z);
    const group = new THREE.Group();
    group.position.set(cfg.x, y, cfg.z);
    group.rotation.y = Math.random() * Math.PI * 2;

    if (cfg.type === 'wood' || cfg.type === 'ironwood') {
      const trunkColor = cfg.type === 'ironwood' ? 0x451a03 : 0x78350f;
      const leafColors =
        cfg.type === 'ironwood'
          ? [0x064e3b, 0x065f46, 0x047857]
          : [0x15803d, 0x16a34a, 0x22c55e];

      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.44, 2.2, 6),
        new THREE.MeshStandardMaterial({ color: trunkColor, roughness: 0.9, flatShading: true })
      );
      trunk.position.y = 1.05;
      trunk.castShadow = true;
      group.add(trunk);

      // Multi-cluster stylized organic canopy (not a naked cone!)
      const puffs = [
        { x: 0, y: 2.8, z: 0, r: 1.45, c: leafColors[0] },
        { x: 0.72, y: 2.55, z: 0.4, r: 0.95, c: leafColors[1] },
        { x: -0.68, y: 2.6, z: -0.35, r: 1.02, c: leafColors[1] },
        { x: 0.1, y: 3.75, z: -0.1, r: 0.92, c: leafColors[2] },
      ];
      puffs.forEach((p) => {
        const mesh = new THREE.Mesh(
          new THREE.DodecahedronGeometry(p.r, 0),
          new THREE.MeshStandardMaterial({ color: p.c, roughness: 0.78, flatShading: true })
        );
        mesh.position.set(p.x, p.y, p.z);
        mesh.scale.set(1.05, 0.88, 1.05);
        mesh.castShadow = true;
        group.add(mesh);
      });
    } else if (cfg.type === 'stone') {
      // Multi-rock cluster with smaller companion stones
      const stoneMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.92, flatShading: true });
      const darkMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.95, flatShading: true });
      const main = new THREE.Mesh(new THREE.DodecahedronGeometry(1.05, 0), stoneMat);
      main.position.y = 0.65;
      main.scale.set(1.15, 0.78, 0.95);
      main.castShadow = true;
      group.add(main);

      const sub1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), darkMat);
      sub1.position.set(0.75, 0.35, 0.4);
      sub1.castShadow = true;
      group.add(sub1);

      const sub2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), stoneMat);
      sub2.position.set(-0.65, 0.28, -0.35);
      group.add(sub2);
    } else if (cfg.isSandMound) {
      const mound = new THREE.Mesh(
        new THREE.ConeGeometry(1.9, 1.15, 9),
        new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.95, flatShading: true })
      );
      mound.position.y = 0.48;
      mound.receiveShadow = true;
      group.add(mound);

      const scrap = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.58, 0),
        new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.65, roughness: 0.3 })
      );
      scrap.position.set(0.15, 0.98, 0);
      scrap.castShadow = true;
      group.add(scrap);
      cfg.moundMesh = mound;
    } else if (cfg.type === 'resin') {
      // Sunken shipwreck ribs + glowing coral cluster sitting on seabed
      group.position.y = Math.max(-0.85, y);
      const hullMat = new THREE.MeshStandardMaterial({
        color: 0x713f12,
        map: this.woodTex,
        roughness: 0.88,
        flatShading: true,
      });
      const crate = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.85, 1.1), hullMat);
      crate.position.y = 0.35;
      crate.rotation.set(0.12, 0.4, -0.08);
      group.add(crate);

      const crystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.68, 0),
        new THREE.MeshStandardMaterial({
          color: 0x2dd4bf,
          emissive: 0x0d9488,
          emissiveIntensity: 0.55,
          roughness: 0.25,
          flatShading: true,
        })
      );
      crystal.position.set(0, 1.05, 0);
      group.add(crystal);
    }

    this.scene.add(group);
    this.nodes.push({
      ...cfg,
      baseY: group.position.y,
      group,
      hp: cfg.maxHp,
      respawnTimer: 0,
      shakeTimer: 0,
      active: true,
    });
  }

  _buildForestFog() {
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
        opacity: 0.38,
        depthWrite: false,
      });
      const cloud = new THREE.Mesh(new THREE.SphereGeometry(7.2, 10, 8), mat);
      cloud.position.set(s.x, getTerrainHeight(s.x, s.z) + 2.8, s.z);
      cloud.scale.set(1.2, 0.45, 1.2);
      this.scene.add(cloud);
      this.forestFogClouds.push({ mesh: cloud, clearBy: s.clearBy });
    });
  }

  _buildRouteBlueprints() {
    ROUTE_BLUEPRINTS.forEach((bp) => {
      const isSea = bp.biome === 'sea';
      const y = isSea ? 0 : getTerrainHeight(bp.x, bp.z);

      const group = new THREE.Group();
      group.position.set(bp.x, y, bp.z);
      group.rotation.y = bp.rot || 0;

      // Clean glowing ground ring + proximity-fading badge (no screen-wide text clutter!)
      const ghost = new THREE.Group();
      const ringColor = bp.biome === 'forest' ? 0x4ade80 : bp.biome === 'desert' ? 0xfbbf24 : 0x38bdf8;
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(1.6, 2.05, 24),
        new THREE.MeshBasicMaterial({
          color: ringColor,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.85,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = isSea ? 0.35 : 0.16;
      ghost.add(ring);

      const label = makeTextSprite(`${bp.label} · ${formatCost(bp.cost)}`);
      label.position.set(0, 2.4, 0);
      label.material.opacity = 0;
      ghost.add(label);
      group.add(ghost);

      const built = this._createStructureMesh(bp);
      built.visible = false;
      group.add(built);

      this.scene.add(group);
      this.blueprints.push({
        ...bp,
        group,
        ghost,
        ring,
        label,
        built,
        isBuilt: false,
      });
    });
  }

  _createStructureMesh(bp) {
    const g = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x92400e,
      map: this.woodTex,
      roughness: 0.85,
      flatShading: true,
    });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.88, flatShading: true });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.5, roughness: 0.45 });

    if (bp.kind === 'palisade') {
      [-2.8, 2.8].forEach((side) => {
        for (let i = -2; i <= 2; i++) {
          const log = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 2.4, 6), woodMat);
          log.position.set(i * 1.1, 1.15, side);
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
      const radius = bp.kind === 'stone_bunker' ? 4.4 : 3.4;
      const slab = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius + 0.35, 0.38, 8), stoneMat);
      slab.position.y = 0.16;
      slab.receiveShadow = true;
      g.add(slab);

      if (bp.kind === 'stone_bunker') {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const wall = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.6, 0.55), stoneMat);
          wall.position.set(Math.cos(a) * 3.2, 0.95, Math.sin(a) * 3.2);
          wall.rotation.y = -a + Math.PI / 2;
          wall.castShadow = true;
          g.add(wall);
        }
      }
    } else if (bp.kind === 'pier' || bp.kind === 'sea_dock') {
      const width = bp.kind === 'sea_dock' ? 6.6 : 4.6;
      const len = bp.kind === 'sea_dock' ? 6.6 : 12.2;
      const deck = new THREE.Mesh(new THREE.BoxGeometry(width, 0.36, len), woodMat);
      deck.position.y = 0.45;
      deck.receiveShadow = true;
      deck.castShadow = true;
      g.add(deck);

      [-width / 2 + 0.35, width / 2 - 0.35].forEach((px) => {
        [-len / 2 + 0.6, len / 2 - 0.6].forEach((pz) => {
          const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 3.0, 6), ironMat);
          piling.position.set(px, -0.35, pz);
          g.add(piling);
        });
      });
    }
    return g;
  }

  _buildRelics() {
    RELIC_LOCATIONS.forEach((rel) => {
      const y = rel.biome === 'sea' ? -0.35 : getTerrainHeight(rel.x, rel.z);
      const group = new THREE.Group();
      group.position.set(rel.x, y, rel.z);

      const ped = new THREE.Mesh(
        new THREE.CylinderGeometry(1.5, 1.9, 1.1, 8),
        new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.7, flatShading: true })
      );
      ped.position.y = 0.55;
      group.add(ped);

      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.95, 0),
        new THREE.MeshStandardMaterial({
          color: rel.color,
          emissive: rel.color,
          emissiveIntensity: 0.65,
          roughness: 0.2,
          flatShading: true,
        })
      );
      gem.position.y = 2.25;
      group.add(gem);

      const label = makeTextSprite(`🔮 ${rel.name}`, 'rgba(15,23,42,0.88)', '#e9d5ff');
      label.position.set(0, 3.9, 0);
      group.add(label);

      this.scene.add(group);
      this.relics.push({ ...rel, group, gem, label, collected: false });
    });
  }

  _buildDriftingClouds() {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.95,
      flatShading: true,
      transparent: true,
      opacity: 0.85,
    });
    for (let i = 0; i < 12; i++) {
      const c = new THREE.Group();
      for (let p = 0; p < 3; p++) {
        const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(2.4 + Math.random() * 1.6, 0), mat);
        puff.position.set((p - 1) * 2.3, Math.random() * 0.6, (Math.random() - 0.5) * 1.4);
        puff.scale.set(1.2, 0.55, 1.0);
        c.add(puff);
      }
      c.position.set(
        (Math.random() - 0.5) * 140,
        24 + Math.random() * 10,
        (Math.random() - 0.5) * 140
      );
      this.scene.add(c);
      this.clouds.push({ group: c, speed: 0.6 + Math.random() * 0.7 });
    }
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
    return (Math.sin(this.tidePhase) + 1) * 0.5;
  }

  // Exact walkable ground elevation (including elevated Sea Piers & Desert Rock Pads)
  getWalkableY(x, z) {
    let y = getTerrainHeight(x, z);
    for (const bp of this.blueprints) {
      if (!bp.isBuilt) continue;
      if ((bp.kind === 'pier' || bp.kind === 'sea_dock') && Math.hypot(x - bp.x, z - bp.z) <= bp.safeRadius) {
        y = Math.max(y, 0.62);
      }
    }
    return y;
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

  update(dt, time, playerX, playerZ) {
    // Tide stays strictly below Sanctuary (y=1.45), Forest (y>0.6), and Desert (y>0.5)
    this.tidePhase += dt * 0.22;
    const tideNorm = this.getTideNormalized();
    this.tideLevel = -0.68 + tideNorm * 0.72; // -0.68 (low tide) to +0.04 (high tide)
    this.terrain.updateWater(dt, time, this.tideLevel);

    // Proximity fade on blueprint labels so the world looks clean!
    for (const bp of this.blueprints) {
      if (bp.isBuilt) continue;
      const d = Math.hypot(playerX - bp.x, playerZ - bp.z);
      const alpha = Math.max(0, Math.min(1, 1 - (d - 7.5) / 7.5));
      bp.label.material.opacity = alpha;
      bp.label.visible = alpha > 0.04;
      const pulse = 1 + Math.sin(time * 3.2) * 0.06;
      bp.ring.scale.set(pulse, pulse, 1);
    }

    // Node respawn & hit-shake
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

    // Relic spin
    for (const r of this.relics) {
      if (!r.collected) {
        r.gem.rotation.y = time * 1.6;
        r.gem.position.y = 2.25 + Math.sin(time * 2.8) * 0.25;
      }
    }

    // Drifting sky clouds
    for (const c of this.clouds) {
      c.group.position.x += c.speed * dt;
      if (c.group.position.x > 80) c.group.position.x = -80;
    }
  }
}
