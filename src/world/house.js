import * as THREE from 'three';

export function makeTextSprite(text, bgColor = 'rgba(15,23,42,0.84)', textColor = '#fef3c7') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bgColor;
  ctx.beginPath();
  ctx.roundRect(16, 18, 480, 92, 24);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = textColor;
  ctx.font = 'bold 34px -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 65);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(5.4, 1.35, 1);
  return sprite;
}

export function formatCost(cost) {
  if (!cost) return 'MAX';
  const icons = { wood: '🪵', stone: '🪨', iron: '⚙️', resin: '💧', relics: '🔮' };
  return Object.entries(cost)
    .map(([k, v]) => `${icons[k] || k}${v}`)
    .join(' ');
}

export class SkyhearthHouse {
  constructor(scene, particles) {
    this.scene = scene;
    this.particles = particles;
    this.root = new THREE.Group();
    this.root.position.set(0, 0, -2.5);
    this.scene.add(this.root);

    this.stageGroups = [];
    this.animatingStages = [];
    this.windmillBlades = null;
    this.radarDish = null;
    this.propellers = [];
    this.balloonsGroup = null;
    this.campfireFlame = null;

    this.smokeTimer = 0;
    this.launching = false;
    this.launchTime = 0;

    this._buildStage0Base();
    this._buildStage1Cabin();
    this._buildStage2Smelter();
    this._buildStage3UpperPorch();
    this._buildStage4WindmillRadar();
    this._buildStage5Balloons();

    // Interactive Pads in Central Sanctuary
    this.housePadPos = new THREE.Vector3(5.6, 0, 2.2);
    this.workbenchPos = new THREE.Vector3(-5.6, 0, 2.2);

    this.housePad = this._createPad(this.housePadPos, 0xfbbf24, '🏠 Upgrade Home');
    this.workbenchPad = this._createPad(this.workbenchPos, 0x38bdf8, '⚒️ Craft Tool');

    this._buildWorkbenchProp();
  }

  _createPad(pos, color, label) {
    const g = new THREE.Group();
    g.position.copy(pos);

    const ringGeo = new THREE.CylinderGeometry(2.1, 2.3, 0.22, 24);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.7,
      flatShading: true,
    });
    const base = new THREE.Mesh(ringGeo, ringMat);
    base.position.y = 0.11;
    base.receiveShadow = true;
    g.add(base);

    const glowGeo = new THREE.RingGeometry(1.45, 1.95, 28);
    const glowMat = new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    });
    const glow = new THREE.Mesh(glowGeo, glowMat);
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = 0.24;
    g.add(glow);

    const sprite = makeTextSprite(label);
    sprite.position.set(0, 2.7, 0);
    g.add(sprite);

    this.scene.add(g);
    return { group: g, glow, sprite };
  }

  _buildWorkbenchProp() {
    const wb = new THREE.Group();
    wb.position.set(this.workbenchPos.x - 1.9, 0, this.workbenchPos.z - 1.4);
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.8, flatShading: true });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.5, roughness: 0.4 });

    const table = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.9, 1.1), woodMat);
    table.position.y = 0.45;
    table.castShadow = true;
    wb.add(table);

    const anvil = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.45, 0.45), ironMat);
    anvil.position.set(0.3, 1.1, 0);
    anvil.castShadow = true;
    wb.add(anvil);

    this.scene.add(wb);
  }

  _buildStage0Base() {
    const g = new THREE.Group();
    const deckMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.85, flatShading: true });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.9, flatShading: true });

    const deck = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.7, 0.4, 8), deckMat);
    deck.position.y = 0.2;
    deck.receiveShadow = true;
    deck.castShadow = true;
    g.add(deck);

    // Cozy campfire in front
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), stoneMat);
      rock.position.set(Math.cos(a) * 0.75, 0.22, 5.2 + Math.sin(a) * 0.75);
      g.add(rock);
    }
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
    this.campfireFlame = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.1, 6), flameMat);
    this.campfireFlame.position.set(0, 0.65, 5.2);
    g.add(this.campfireFlame);

    const fireLight = new THREE.PointLight(0xfb923c, 2.2, 12);
    fireLight.position.set(0, 1.4, 5.2);
    g.add(fireLight);

    this.root.add(g);
  }

  _buildStage1Cabin() {
    const g = new THREE.Group();
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.78, flatShading: true });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.7, flatShading: true });
    const winMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const doorMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(5.2, 3.0, 4.4), wallMat);
    body.position.y = 1.9;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(4.3, 2.3, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 4.5;
    roof.castShadow = true;
    g.add(roof);

    const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.8, 0.2), doorMat);
    door.position.set(0, 1.3, 2.22);
    g.add(door);

    const winL = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.2), winMat);
    winL.position.set(-1.55, 2.0, 2.22);
    g.add(winL);

    const winR = winL.clone();
    winR.position.x = 1.55;
    g.add(winR);

    g.visible = false;
    this.root.add(g);
    this.stageGroups[1] = g;
  }

  _buildStage2Smelter() {
    const g = new THREE.Group();
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85, flatShading: true });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.55, roughness: 0.35 });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });

    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.4, 2.6), stoneMat);
    wing.position.set(3.4, 1.5, -0.2);
    wing.castShadow = true;
    g.add(wing);

    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.6, 3.8, 6), stoneMat);
    chimney.position.set(3.5, 4.2, -0.5);
    chimney.castShadow = true;
    g.add(chimney);

    const brassBand = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.35, 8), brassMat);
    brassBand.position.set(3.5, 5.7, -0.5);
    g.add(brassBand);

    const furnaceGlow = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 0.2), glowMat);
    furnaceGlow.position.set(3.4, 1.0, 1.12);
    g.add(furnaceGlow);

    g.visible = false;
    this.root.add(g);
    this.stageGroups[2] = g;
  }

  _buildStage3UpperPorch() {
    const g = new THREE.Group();
    const timberMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.8, flatShading: true });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.65, flatShading: true });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.75, flatShading: true });
    const lanternMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });

    // Second story loft
    const loft = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.1, 3.4), timberMat);
    loft.position.set(-0.4, 4.6, -0.2);
    loft.castShadow = true;
    g.add(loft);

    const upperRoof = new THREE.Mesh(new THREE.ConeGeometry(3.3, 1.8, 4), roofMat);
    upperRoof.rotation.y = Math.PI / 4;
    upperRoof.position.set(-0.4, 6.5, -0.2);
    upperRoof.castShadow = true;
    g.add(upperRoof);

    // Side garden balcony
    const balcony = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.35, 3.6), timberMat);
    balcony.position.set(-3.4, 3.1, 0.1);
    balcony.castShadow = true;
    g.add(balcony);

    for (let i = 0; i < 4; i++) {
      const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), leafMat);
      bush.position.set(-3.5, 3.55, -1.1 + i * 0.75);
      g.add(bush);
    }

    // Hanging warm paper lanterns
    [-2.4, 2.4].forEach((lx) => {
      const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), lanternMat);
      lantern.position.set(lx, 3.0, 2.6);
      g.add(lantern);
    });

    g.visible = false;
    this.root.add(g);
    this.stageGroups[3] = g;
  }

  _buildStage4WindmillRadar() {
    const g = new THREE.Group();
    const sailMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6, flatShading: true });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.6, roughness: 0.3 });

    // Sea-canvas Windmill on left
    const hub = new THREE.Group();
    hub.position.set(-3.6, 5.2, 0.2);
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.45, 2.2, 6), woodMat);
    tower.position.set(-3.6, 4.2, 0.2);
    g.add(tower);

    for (let i = 0; i < 4; i++) {
      const arm = new THREE.Group();
      arm.rotation.z = (i * Math.PI) / 2;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.1, 0.08), sailMat);
      blade.position.y = 1.15;
      arm.add(blade);
      hub.add(arm);
    }
    this.windmillBlades = hub;
    g.add(hub);

    // Desert brass seismic radar dish on right
    const dishGroup = new THREE.Group();
    dishGroup.position.set(2.4, 5.8, 0.8);
    const dish = new THREE.Mesh(new THREE.ConeGeometry(0.85, 0.5, 10, 1, true), brassMat);
    dish.rotation.x = Math.PI / 3;
    dishGroup.add(dish);
    this.radarDish = dishGroup;
    g.add(dishGroup);

    g.visible = false;
    this.root.add(g);
    this.stageGroups[4] = g;
  }

  _buildStage5Balloons() {
    const g = new THREE.Group();
    const colors = [0xf43f5e, 0xfbbf24, 0x38bdf8];
    const ropeMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.65, roughness: 0.3 });

    const offsets = [
      { x: 0, y: 11.2, z: -0.2, r: 2.5 },
      { x: -2.9, y: 9.8, z: -1.4, r: 1.7 },
      { x: 2.9, y: 9.8, z: -1.4, r: 1.7 },
    ];

    offsets.forEach((b, idx) => {
      const bMat = new THREE.MeshStandardMaterial({
        color: colors[idx],
        roughness: 0.45,
        flatShading: true,
      });
      const balloon = new THREE.Mesh(new THREE.DodecahedronGeometry(b.r, 1), bMat);
      balloon.position.set(b.x, b.y, b.z);
      balloon.scale.set(1, 1.18, 1);
      balloon.castShadow = true;
      g.add(balloon);

      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 4.5, 4), ropeMat);
      rope.position.set(b.x * 0.7, b.y - 3.4, b.z * 0.7);
      g.add(rope);
    });

    // Twin lift propellers on sides
    [-4.3, 4.3].forEach((px) => {
      const prop = new THREE.Group();
      prop.position.set(px, 2.2, 0);
      const blade1 = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 0.35), brassMat);
      const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.12, 2.2), brassMat);
      prop.add(blade1, blade2);
      this.propellers.push(prop);
      g.add(prop);
    });

    this.balloonsGroup = g;
    g.visible = false;
    this.root.add(g);
    this.stageGroups[5] = g;
  }

  syncStage(stage, animateNewest = false) {
    for (let s = 1; s <= 5; s++) {
      const grp = this.stageGroups[s];
      if (!grp) continue;
      const shouldShow = s <= stage;
      if (shouldShow && !grp.visible && animateNewest) {
        grp.visible = true;
        grp.scale.set(0.01, 0.01, 0.01);
        this.animatingStages.push({ grp, t: 0 });
        this.particles.burst({
          x: this.root.position.x,
          y: 2.5 + s * 0.8,
          z: this.root.position.z,
          color: 0xfbbf24,
          count: 24,
          speed: 6.5,
          up: 6,
          scale: 1.4,
        });
      } else {
        grp.visible = shouldShow;
        if (shouldShow) grp.scale.set(1, 1, 1);
      }
    }
  }

  updatePadLabels(nextHouse, nextTool, launched) {
    const houseText = launched
      ? '☁️ LAUNCHED!'
      : nextHouse
      ? `🏠 ${nextHouse.title} (${formatCost(nextHouse.cost)})`
      : '🚀 STEP TO LAUNCH!';
    const toolText = nextTool
      ? `⚒️ ${nextTool.name} (${formatCost(nextTool.cost)})`
      : '⚒️ MAX TOOL';

    this._replaceSprite(this.housePad, houseText);
    this._replaceSprite(this.workbenchPad, toolText);
  }

  _replaceSprite(pad, text) {
    if (pad.lastText === text) return;
    pad.lastText = text;
    pad.group.remove(pad.sprite);
    pad.sprite = makeTextSprite(text);
    pad.sprite.position.set(0, 2.7, 0);
    pad.group.add(pad.sprite);
  }

  triggerLaunch() {
    this.launching = true;
    this.launchTime = 0;
  }

  update(dt, time, currentStage) {
    if (this.campfireFlame) {
      this.campfireFlame.scale.y = 0.85 + Math.sin(time * 14) * 0.22;
      this.campfireFlame.rotation.y = time * 3;
    }

    if (this.windmillBlades && currentStage >= 4) {
      this.windmillBlades.rotation.z -= dt * 2.2;
    }
    if (this.radarDish && currentStage >= 4) {
      this.radarDish.rotation.y = Math.sin(time * 1.4) * 1.1;
    }
    if (currentStage >= 5) {
      const spin = this.launching ? 16 : 6;
      this.propellers.forEach((p) => (p.rotation.y += dt * spin));
      if (this.balloonsGroup) {
        this.balloonsGroup.position.y = Math.sin(time * 2.2) * 0.22;
      }
    }

    // Chimney smoke once Smelter Wing (Stage 2) is built
    if (currentStage >= 2) {
      this.smokeTimer += dt;
      if (this.smokeTimer > 0.45) {
        this.smokeTimer = 0;
        this.particles.smokePuff(
          this.root.position.x + 3.5,
          this.root.position.y + 6.2,
          this.root.position.z - 0.5
        );
      }
    }

    // Squash & stretch pop-in animations
    for (let i = this.animatingStages.length - 1; i >= 0; i--) {
      const item = this.animatingStages[i];
      item.t = Math.min(1, item.t + dt * 2.4);
      const ease = 1 - Math.pow(1 - item.t, 3);
      const bounce = ease + Math.sin(item.t * Math.PI) * 0.16;
      item.grp.scale.set(bounce, bounce, bounce);
      if (item.t >= 1) {
        item.grp.scale.set(1, 1, 1);
        this.animatingStages.splice(i, 1);
      }
    }

    // Sky-Lift Ascent!
    if (this.launching) {
      this.launchTime += dt;
      const lift = Math.pow(this.launchTime, 1.55) * 1.8;
      this.root.position.y = lift;
      this.root.rotation.y = Math.sin(this.launchTime * 0.7) * 0.15;
    }
  }
}
