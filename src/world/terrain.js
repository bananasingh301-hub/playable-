import * as THREE from 'three';
import { SANCTUARY_RADIUS, WORLD_RADIUS } from './config.js';
import { createTerrainDetailTexture, createWaterTexture } from './textures.js';

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Organic deterministic noise for rolling hills, dunes & wavy biome borders
function fbm(x, z) {
  return (
    Math.sin(x * 0.085 + z * 0.06) * 0.55 +
    Math.cos(x * 0.055 - z * 0.095) * 0.45 +
    Math.sin((x + z) * 0.16) * 0.22 +
    Math.cos((x - z) * 0.21) * 0.14
  );
}

function angleDist(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}

// Smooth biome weights (forest, desert, sea) with wavy natural borders
export function getBiomeWeights(x, z) {
  const warp = Math.sin(x * 0.065) * 0.12 + Math.cos(z * 0.065) * 0.12;
  const a = Math.atan2(z, x) + warp;

  // Centers of the three 120° regions:
  // Sea: +PI/2 (south), Desert: -PI/6 (NE), Forest: -5PI/6 (NW)
  const dSea = angleDist(a, Math.PI / 2);
  const dDesert = angleDist(a, -Math.PI / 6);
  const dForest = angleDist(a, (-5 * Math.PI) / 6);

  const wSea = 1 - smoothstep(0.75, 1.32, dSea);
  const wDesert = 1 - smoothstep(0.75, 1.32, dDesert);
  const wForest = 1 - smoothstep(0.75, 1.32, dForest);

  const sum = wSea + wDesert + wForest + 0.0001;
  return {
    sea: wSea / sum,
    desert: wDesert / sum,
    forest: wForest / sum,
  };
}

// Shared height function used by terrain mesh, player, trees, boulders, and buildings
export function getTerrainHeight(x, z) {
  const dist = Math.hypot(x, z);
  const w = getBiomeWeights(x, z);

  // 1. Elevated Central Sanctuary plateau (y = 1.45) with gentle slope down to biomes
  const sanctuaryPlateau = 1.45;
  const sanctuaryBlend = 1 - smoothstep(SANCTUARY_RADIUS - 1.2, SANCTUARY_RADIUS + 4.8, dist);

  // 2. Forest rolling mossy terrain (y ~ 0.65 .. 1.45)
  const forestH = 0.72 + Math.max(0, fbm(x * 0.9, z * 0.9)) * 0.85;

  // 3. Desert wind-sculpted sand dunes (y ~ 0.55 .. 1.65)
  const duneWave = Math.sin(x * 0.17 + z * 0.08) * 0.45 + Math.cos(z * 0.14 - x * 0.06) * 0.25;
  const desertH = 0.75 + duneWave + fbm(x * 0.6, z * 0.6) * 0.28;

  // 4. Sea basin: sandy beach near sanctuary dropping smoothly below water (-1.45)
  // with shallow exposed sandbars around salvage wrecks at low tide
  const shoreDrop = smoothstep(SANCTUARY_RADIUS + 1.5, SANCTUARY_RADIUS + 11, dist);
  const sandbar = Math.sin(x * 0.16) * Math.cos(z * 0.12) * 0.35;
  const seaH = 0.35 * (1 - shoreDrop) + (-1.15 + sandbar) * shoreDrop;

  const biomeH = w.forest * forestH + w.desert * desertH + w.sea * seaH;

  // Blend plateau smoothly into surrounding biomes
  let h = sanctuaryPlateau * sanctuaryBlend + biomeH * (1 - sanctuaryBlend);

  // Outer world rim gently rises on land or drops into deep ocean
  if (dist > WORLD_RADIUS - 6) {
    const rim = smoothstep(WORLD_RADIUS - 6, WORLD_RADIUS + 6, dist);
    h += (w.sea > 0.5 ? -2.2 : 2.8) * rim;
  }

  return h;
}

export class TerrainSystem {
  constructor(scene) {
    this.scene = scene;
    this.waterMesh = null;
    this.waterTex = null;
    this.foamRing = null;

    this._buildTerrainMesh();
    this._buildWaterPlane();
    this._buildSanctuaryDetails();
  }

  _buildTerrainMesh() {
    const size = (WORLD_RADIUS + 14) * 2;
    const segs = 136;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);

    const cSanctuary = new THREE.Color(0x65a30d);
    const cSanctuaryEdge = new THREE.Color(0x78716c); // rocky cliff rim
    const cForestLow = new THREE.Color(0x166534);
    const cForestHigh = new THREE.Color(0x3f6212);
    const cDesertLow = new THREE.Color(0xd97706);
    const cDesertHigh = new THREE.Color(0xfde047);
    const cBeach = new THREE.Color(0xfcd34d);
    const cSeabed = new THREE.Color(0x0e7490);
    const cPath = new THREE.Color(0xd6d3d1);

    const tmp = new THREE.Color();
    const tmpForest = new THREE.Color();
    const tmpDesert = new THREE.Color();
    const tmpSea = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = getTerrainHeight(x, z);
      pos.setY(i, y);

      const dist = Math.hypot(x, z);
      const w = getBiomeWeights(x, z);
      const n = (fbm(x * 1.4, z * 1.4) + 1.2) * 0.42;

      tmpForest.copy(cForestLow).lerp(cForestHigh, Math.max(0, Math.min(1, n)));
      tmpDesert.copy(cDesertLow).lerp(cDesertHigh, Math.max(0, Math.min(1, (y - 0.3) * 0.85)));

      const beachFactor = 1 - smoothstep(-0.35, 0.35, y);
      tmpSea.copy(cBeach).lerp(cSeabed, beachFactor);

      tmp.setRGB(
        w.forest * tmpForest.r + w.desert * tmpDesert.r + w.sea * tmpSea.r,
        w.forest * tmpForest.g + w.desert * tmpDesert.g + w.sea * tmpSea.g,
        w.forest * tmpForest.b + w.desert * tmpDesert.b + w.sea * tmpSea.b
      );

      // Central Sanctuary lush meadow + cliff edge
      if (dist < SANCTUARY_RADIUS + 4.8) {
        const plat = 1 - smoothstep(SANCTUARY_RADIUS - 1.2, SANCTUARY_RADIUS + 1.8, dist);
        const cliff = smoothstep(SANCTUARY_RADIUS - 1.5, SANCTUARY_RADIUS + 0.8, dist) *
          (1 - smoothstep(SANCTUARY_RADIUS + 1.2, SANCTUARY_RADIUS + 4.2, dist));

        tmp.lerp(cSanctuary, plat);
        tmp.lerp(cSanctuaryEdge, cliff * 0.85);

        // Subtle warm dirt/cobble paths radiating toward Forest, Desert, Sea
        const onSeaPath = z > 1 && Math.abs(x) < 2.2;
        const onForestPath = x < -1 && z < 0 && Math.abs(x * 0.5 - z * 0.86) < 2.0;
        const onDesertPath = x > 1 && z < 0 && Math.abs(x * 0.5 + z * 0.86) < 2.0;
        if ((onSeaPath || onForestPath || onDesertPath) && dist > 3.5 && dist < SANCTUARY_RADIUS + 1.2) {
          tmp.lerp(cPath, 0.55);
        }
      }

      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const detailTex = createTerrainDetailTexture();
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: detailTex,
      roughness: 0.9,
      metalness: 0.02,
      flatShading: true,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    this.scene.add(mesh);
  }

  _buildWaterPlane() {
    this.waterTex = createWaterTexture();
    // Large water plane sits strictly at sea elevation (-0.65..+0.02),
    // cleanly BELOW the elevated Sanctuary (y=1.45), Forest (y>0.6), and Desert (y>0.5)!
    const geo = new THREE.PlaneGeometry(WORLD_RADIUS * 2.6, WORLD_RADIUS * 2.6, 48, 48);
    geo.rotateX(-Math.PI / 2);

    const mat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      map: this.waterTex,
      roughness: 0.18,
      metalness: 0.12,
      transparent: true,
      opacity: 0.84,
    });

    this.waterMesh = new THREE.Mesh(geo, mat);
    this.waterMesh.position.y = -0.35;
    this.waterMesh.receiveShadow = true;
    this.scene.add(this.waterMesh);

    // Subtle white shoreline foam arc along the southern sanctuary beach
    const foamGeo = new THREE.RingGeometry(
      SANCTUARY_RADIUS + 2.6,
      SANCTUARY_RADIUS + 3.4,
      36,
      1,
      (-5 * Math.PI) / 6,
      (2 * Math.PI) / 3
    );
    const foamMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    });
    this.foamRing = new THREE.Mesh(foamGeo, foamMat);
    this.foamRing.rotation.x = -Math.PI / 2;
    this.foamRing.position.y = -0.3;
    this.scene.add(this.foamRing);
  }

  _buildSanctuaryDetails() {
    // Cozy wooden fence posts & glowing entrance torches framing the Sanctuary rim
    const postMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.88, flatShading: true });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.9, flatShading: true });
    const torchMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      // Leave wide open gateways toward Forest (-5PI/6), Desert (-PI/6), and Sea (+PI/2)
      if (
        angleDist(a, Math.PI / 2) < 0.28 ||
        angleDist(a, -Math.PI / 6) < 0.28 ||
        angleDist(a, (-5 * Math.PI) / 6) < 0.28
      ) {
        continue;
      }
      const rx = Math.cos(a) * (SANCTUARY_RADIUS - 0.6);
      const rz = Math.sin(a) * (SANCTUARY_RADIUS - 0.6);
      const ry = getTerrainHeight(rx, rz);

      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 1.05, 6), postMat);
      post.position.set(rx, ry + 0.45, rz);
      post.castShadow = true;
      this.scene.add(post);

      if (i % 4 === 0) {
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 6), torchMat);
        cap.position.set(rx, ry + 1.08, rz);
        this.scene.add(cap);
      }
    }

    // Physical stone step-bridges leading cleanly off the sanctuary plateau into each biome
    const bridges = [
      { angle: Math.PI / 2, color: 0x94a3b8 }, // Sea
      { angle: -Math.PI / 6, color: 0xd6d3d1 }, // Desert
      { angle: (-5 * Math.PI) / 6, color: 0x92400e }, // Forest
    ];
    bridges.forEach((b) => {
      const mat = b.color === 0x92400e ? postMat : stoneMat;
      for (let s = 0; s < 4; s++) {
        const r = SANCTUARY_RADIUS - 0.4 + s * 1.45;
        const bx = Math.cos(b.angle) * r;
        const bz = Math.sin(b.angle) * r;
        const by = getTerrainHeight(bx, bz);
        const slab = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.28, 1.25), mat);
        slab.position.set(bx, by + 0.08, bz);
        slab.rotation.y = -b.angle + Math.PI / 2;
        slab.receiveShadow = true;
        slab.castShadow = true;
        this.scene.add(slab);
      }
    });
  }

  updateWater(dt, time, tideLevel) {
    if (this.waterMesh) {
      this.waterMesh.position.y = tideLevel + Math.sin(time * 1.8) * 0.035;
    }
    if (this.waterTex) {
      this.waterTex.offset.x += dt * 0.04;
      this.waterTex.offset.y += dt * 0.025;
    }
    if (this.foamRing) {
      this.foamRing.position.y = tideLevel + 0.04;
      const pulse = 1 + Math.sin(time * 2.4) * 0.022;
      this.foamRing.scale.set(pulse, pulse, 1);
      this.foamRing.material.opacity = 0.38 + Math.sin(time * 2.4) * 0.16;
    }
  }
}
