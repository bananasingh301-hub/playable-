import * as THREE from 'three';

export class PlayerRig {
  constructor(scene) {
    this.scene = scene;
    this.x = 0;
    this.z = 7.5;
    this.facing = 0;

    this.group = new THREE.Group();
    this.group.position.set(this.x, 0, this.z);
    this.scene.add(this.group);

    this.walkCycle = 0;
    this.swingTimer = 0;

    this._buildBody();
    this._buildToolMeshes();
    this._buildActionRing();
  }

  _buildBody() {
    const tunicMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.7, flatShading: true });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xfdba74, roughness: 0.75, flatShading: true });
    const scarfMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.7, flatShading: true });
    const bootMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.85, flatShading: true });
    const packMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85, flatShading: true });

    // Legs
    this.legL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.65, 0.34), bootMat);
    this.legL.position.set(-0.22, 0.34, 0);
    this.legL.castShadow = true;
    this.legR = this.legL.clone();
    this.legR.position.x = 0.22;
    this.group.add(this.legL, this.legR);

    // Torso
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.95, 0.58), tunicMat);
    torso.position.y = 1.1;
    torso.castShadow = true;
    this.group.add(torso);

    // Scarf
    const scarf = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.22, 0.66), scarfMat);
    scarf.position.y = 1.56;
    this.group.add(scarf);

    // Head
    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), skinMat);
    head.position.y = 1.98;
    head.castShadow = true;
    this.group.add(head);

    // Explorer Hat
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.65, 0.1, 8), bootMat);
    brim.position.y = 2.28;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.45, 0.34, 7), bootMat);
    crown.position.y = 2.46;
    this.group.add(brim, crown);

    // Backpack
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.78, 0.36), packMat);
    pack.position.set(0, 1.18, -0.45);
    pack.castShadow = true;
    this.group.add(pack);

    // Tool Arm pivot
    this.rightArm = new THREE.Group();
    this.rightArm.position.set(0.56, 1.38, 0.1);
    const armMesh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.68, 0.24), tunicMat);
    armMesh.position.y = -0.22;
    this.rightArm.add(armMesh);
    this.group.add(this.rightArm);
  }

  _buildToolMeshes() {
    this.toolHolder = new THREE.Group();
    this.toolHolder.position.set(0, -0.48, 0.3);
    this.rightArm.add(this.toolHolder);

    const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.9, flatShading: true });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.6, roughness: 0.35 });
    const cyanMat = new THREE.MeshStandardMaterial({
      color: 0x2dd4bf,
      emissive: 0x0d9488,
      emissiveIntensity: 0.5,
      metalness: 0.4,
    });

    this.toolVisuals = [];

    // Tier 0: Stone Axe
    const t0 = new THREE.Group();
    const h0 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.1, 6), woodMat);
    h0.rotation.x = Math.PI / 2;
    const head0 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.38), stoneMat);
    head0.position.set(0, 0.14, 0.45);
    t0.add(h0, head0);
    this.toolHolder.add(t0);
    this.toolVisuals.push(t0);

    // Tier 1: Shovel & Pick
    const t1 = new THREE.Group();
    const h1 = h0.clone();
    const head1 = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.55, 4), stoneMat);
    head1.rotation.x = Math.PI / 2;
    head1.position.set(0, 0, 0.55);
    t1.add(h1, head1);
    t1.visible = false;
    this.toolHolder.add(t1);
    this.toolVisuals.push(t1);

    // Tier 2: Iron Axe & Lantern
    const t2 = new THREE.Group();
    const h2 = h0.clone();
    const head2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.52, 0.48), ironMat);
    head2.position.set(0, 0.16, 0.48);
    const glow = new THREE.PointLight(0xfde047, 1.6, 10);
    glow.position.set(0, 0.4, 0.4);
    t2.add(h2, head2, glow);
    t2.visible = false;
    this.toolHolder.add(t2);
    this.toolVisuals.push(t2);

    // Tier 3: Steam Multi-Rig
    const t3 = new THREE.Group();
    const body3 = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 0.85, 8), ironMat);
    body3.rotation.x = Math.PI / 2;
    body3.position.z = 0.25;
    const bit3 = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.72, 6), cyanMat);
    bit3.rotation.x = Math.PI / 2;
    bit3.position.z = 0.88;
    t3.add(body3, bit3);
    t3.visible = false;
    this.toolHolder.add(t3);
    this.toolVisuals.push(t3);
  }

  _buildActionRing() {
    this.ringMesh = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.38, 24),
      new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.75,
      })
    );
    this.ringMesh.rotation.x = -Math.PI / 2;
    this.ringMesh.position.y = 0.12;
    this.ringMesh.visible = false;
    this.group.add(this.ringMesh);
  }

  setToolLevel(lvl) {
    this.toolVisuals.forEach((m, i) => {
      m.visible = i === Math.min(lvl, this.toolVisuals.length - 1);
    });
  }

  triggerSwing() {
    this.swingTimer = 0.24;
  }

  setActionHighlight(active, color = 0xfbbf24) {
    this.ringMesh.visible = active;
    if (active) this.ringMesh.material.color.setHex(color);
  }

  update(dt, moveVec, speed) {
    if (moveVec.mag > 0.05) {
      this.x += moveVec.x * speed * dt;
      this.z += moveVec.z * speed * dt;

      // World boundary clamp
      const r = Math.hypot(this.x, this.z);
      if (r > 68) {
        this.x = (this.x / r) * 68;
        this.z = (this.z / r) * 68;
      }

      const targetFacing = Math.atan2(moveVec.x, moveVec.z);
      let diff = targetFacing - this.facing;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.facing += diff * Math.min(1, dt * 14);

      this.walkCycle += dt * 13 * moveVec.mag;
      this.legL.rotation.x = Math.sin(this.walkCycle) * 0.65;
      this.legR.rotation.x = -Math.sin(this.walkCycle) * 0.65;
      this.group.position.y = Math.abs(Math.sin(this.walkCycle)) * 0.14;
    } else {
      this.legL.rotation.x *= 0.8;
      this.legR.rotation.x *= 0.8;
      this.group.position.y *= 0.8;
    }

    if (this.swingTimer > 0) {
      this.swingTimer = Math.max(0, this.swingTimer - dt);
      const s = Math.sin((this.swingTimer / 0.24) * Math.PI);
      this.rightArm.rotation.x = -0.3 - s * 1.45;
    } else {
      this.rightArm.rotation.x = Math.sin(this.walkCycle) * 0.35;
    }

    this.group.position.x = this.x;
    this.group.position.z = this.z;
    this.group.rotation.y = this.facing;
  }
}
