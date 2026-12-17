import * as THREE from 'three';
import { sound } from '../audio/sound.js';

export class ThreatManager {
  constructor(scene, particles) {
    this.scene = scene;
    this.particles = particles;

    // 1. Desert Sandworm state
    this.sandVibration = 0; // 0..100
    this.wormState = 'idle'; // idle | telegraph | erupting
    this.wormTimer = 0;
    this.wormTarget = new THREE.Vector3();
    this.rippleTimer = 0;
    this.ripples = [];
    this.wormGroup = this._buildSandworm();

    // 2. Forest Lurkers
    this.lurkers = [];
    this._buildForestLurkers();

    // 3. Sea Serpent
    this.serpentAngle = 0;
    this.serpentGroup = this._buildSeaSerpent();
    this.hitCooldown = 0;
  }

  _buildSandworm() {
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0xb45309,
      roughness: 0.75,
      flatShading: true,
    });
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      roughness: 0.5,
      flatShading: true,
    });
    const mawMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });

    for (let i = 0; i < 8; i++) {
      const r = 1.55 - i * 0.11;
      const seg = new THREE.Mesh(
        new THREE.DodecahedronGeometry(r, 0),
        i % 2 === 0 ? bodyMat : ringMat
      );
      seg.position.set(0, -i * 1.15, 0);
      seg.castShadow = true;
      g.add(seg);
    }

    // Glowing mandibles at head
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.1, 4), mawMat);
      tooth.position.set(Math.cos(a) * 1.0, 1.35, Math.sin(a) * 1.0);
      tooth.rotation.z = -Math.cos(a) * 0.4;
      tooth.rotation.x = Math.sin(a) * 0.4;
      g.add(tooth);
    }

    g.visible = false;
    this.scene.add(g);
    return g;
  }

  _buildForestLurkers() {
    const homes = [
      { x: -31, z: -13 },
      { x: -44, z: -29 },
      { x: -53, z: -20 },
    ];
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x1e1b4b,
      roughness: 0.7,
      flatShading: true,
    });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });

    homes.forEach((h, idx) => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), bodyMat);
      body.position.y = 1.2;
      body.scale.set(1.1, 1.35, 1.1);
      g.add(body);

      const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 6), eyeMat);
      eyeL.position.set(-0.32, 1.45, 0.78);
      const eyeR = eyeL.clone();
      eyeR.position.x = 0.32;
      g.add(eyeL, eyeR);

      g.position.set(h.x, 0, h.z);
      this.scene.add(g);
      this.lurkers.push({
        group: g,
        homeX: h.x,
        homeZ: h.z,
        phase: idx * 2.1,
      });
    });
  }

  _buildSeaSerpent() {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
      color: 0x7c3aed,
      emissive: 0x3b0764,
      emissiveIntensity: 0.35,
      roughness: 0.35,
      flatShading: true,
    });
    for (let i = 0; i < 6; i++) {
      const seg = new THREE.Mesh(new THREE.DodecahedronGeometry(1.1 - i * 0.12, 0), mat);
      seg.position.set(0, 0.25, -i * 1.45);
      g.add(seg);
    }
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x2dd4bf });
    const e1 = new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 6), eyeMat);
    e1.position.set(-0.45, 0.65, 0.75);
    const e2 = e1.clone();
    e2.position.x = 0.45;
    g.add(e1, e2);

    g.position.set(12, 0.1, 34);
    this.scene.add(g);
    return g;
  }

  _spawnRipple(x, z, color = 0xf97316) {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.5, 0.85, 24),
      new THREE.MeshBasicMaterial({
        color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.08, z);
    this.scene.add(mesh);
    this.ripples.push({ mesh, life: 0.75, maxLife: 0.75 });
  }

  update(dt, time, player, env, biome, isMoving, isDigging, onPlayerHit) {
    if (this.hitCooldown > 0) this.hitCooldown -= dt;

    const isSafe = env.isSafeSpot(player.x, player.z, biome);

    // Update ground seismic ripples
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.scene.remove(r.mesh);
        this.ripples.splice(i, 1);
        continue;
      }
      const p = 1 - r.life / r.maxLife;
      const s = 1 + p * 6.5;
      r.mesh.scale.set(s, s, s);
      r.mesh.material.opacity = (1 - p) * 0.8;
    }

    // --- 1. DESERT SANDWORM LOGIC ---
    if (biome === 'desert' && !isSafe) {
      const rate = isDigging ? 36 : isMoving ? 20 : 4;
      this.sandVibration = Math.min(100, this.sandVibration + rate * dt);
      if (isMoving || isDigging) {
        this.rippleTimer += dt;
        if (this.rippleTimer > (isDigging ? 0.25 : 0.42)) {
          this.rippleTimer = 0;
          this._spawnRipple(
            player.x,
            player.z,
            this.sandVibration > 70 ? 0xf43f5e : 0xfbbf24
          );
        }
      }
    } else {
      // Stepping on Silent Stone Slabs or Rock Outcrops drops vibration fast!
      this.sandVibration = Math.max(0, this.sandVibration - 52 * dt);
    }

    if (this.wormState === 'idle' && this.sandVibration >= 100) {
      this.wormState = 'telegraph';
      this.wormTimer = 1.05;
      this.wormTarget.set(player.x, 0, player.z);
      sound.warningPulse();
      this._spawnRipple(player.x, player.z, 0xf43f5e);
    } else if (this.wormState === 'telegraph') {
      this.wormTimer -= dt;
      if (Math.random() < 0.35) {
        this.particles.burst({
          x: this.wormTarget.x,
          y: 0.2,
          z: this.wormTarget.z,
          color: 0xd97706,
          count: 3,
          speed: 3,
          up: 3,
        });
      }
      if (this.wormTimer <= 0) {
        this.wormState = 'erupting';
        this.wormTimer = 1.35;
        this.wormGroup.visible = true;
        this.wormGroup.position.set(this.wormTarget.x, -4, this.wormTarget.z);
        this.particles.burst({
          x: this.wormTarget.x,
          y: 0.6,
          z: this.wormTarget.z,
          color: 0xf59e0b,
          count: 26,
          speed: 8,
          up: 8,
          scale: 1.5,
        });

        const dist = Math.hypot(player.x - this.wormTarget.x, player.z - this.wormTarget.z);
        if (dist < 4.4 && !isSafe && this.hitCooldown <= 0) {
          this.hitCooldown = 2.4;
          onPlayerHit('SANDWORM STRIKE! Step on Stone Slabs!');
        }
      }
    } else if (this.wormState === 'erupting') {
      this.wormTimer -= dt;
      const t = 1 - this.wormTimer / 1.35;
      // Dramatic vertical arc out of the sand and back down
      this.wormGroup.position.y = Math.sin(t * Math.PI) * 8.2 - 1.5;
      this.wormGroup.rotation.y = time * 4;
      if (this.wormTimer <= 0) {
        this.wormState = 'idle';
        this.wormGroup.visible = false;
        this.sandVibration = 15;
      }
    }

    // --- 2. FOREST LURKERS ---
    for (const l of this.lurkers) {
      l.phase += dt * 1.4;
      const distToPlayer = Math.hypot(player.x - l.group.position.x, player.z - l.group.position.z);
      const canChase = biome === 'forest' && !isSafe && distToPlayer < 13.5;

      let targetX = l.homeX + Math.cos(l.phase) * 5.2;
      let targetZ = l.homeZ + Math.sin(l.phase * 0.8) * 5.2;
      let speed = 3.2;

      if (canChase) {
        targetX = player.x;
        targetZ = player.z;
        speed = 5.4;
      }

      const dx = targetX - l.group.position.x;
      const dz = targetZ - l.group.position.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.2) {
        const nextX = l.group.position.x + (dx / d) * speed * dt;
        const nextZ = l.group.position.z + (dz / d) * speed * dt;
        // Palisades, Lanterns & Watch-Huts physically repel lurkers!
        if (!env.isSafeSpot(nextX, nextZ, 'forest')) {
          l.group.position.x = nextX;
          l.group.position.z = nextZ;
          l.group.rotation.y = Math.atan2(dx, dz);
        }
      }
      l.group.position.y = Math.sin(time * 5 + l.phase) * 0.22;

      if (
        biome === 'forest' &&
        !isSafe &&
        this.hitCooldown <= 0 &&
        Math.hypot(player.x - l.group.position.x, player.z - l.group.position.z) < 1.9
      ) {
        this.hitCooldown = 2.4;
        onPlayerHit('LURKER AMBUSH! Build Palisades & Lanterns!');
      }
    }

    // --- 3. SEA SERPENT ---
    this.serpentAngle += dt * 0.85;
    const playerInWater = biome === 'sea' && !isSafe;
    const highTide = !env.isLowTide();
    let sTargetX = Math.cos(this.serpentAngle) * 16;
    let sTargetZ = 36 + Math.sin(this.serpentAngle) * 14;
    let sSpeed = 6.2;

    if (playerInWater && highTide) {
      sTargetX = player.x;
      sTargetZ = player.z;
      sSpeed = 8.4;
    }

    const sdx = sTargetX - this.serpentGroup.position.x;
    const sdz = sTargetZ - this.serpentGroup.position.z;
    const sd = Math.hypot(sdx, sdz);
    if (sd > 0.3) {
      this.serpentGroup.position.x += (sdx / sd) * sSpeed * dt;
      this.serpentGroup.position.z += (sdz / sd) * sSpeed * dt;
      this.serpentGroup.rotation.y = Math.atan2(sdx, sdz);
    }
    this.serpentGroup.position.y = env.tideLevel + 0.15 + Math.sin(time * 4.5) * 0.16;

    if (
      playerInWater &&
      highTide &&
      this.hitCooldown <= 0 &&
      Math.hypot(player.x - this.serpentGroup.position.x, player.z - this.serpentGroup.position.z) < 2.6
    ) {
      this.hitCooldown = 2.4;
      onPlayerHit('SEA SERPENT! Stay on Anchored Piers during High Tide!');
    }
  }
}
