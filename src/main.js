import * as THREE from 'three';
import { getBiomeAt } from './world/config.js';
import { createSkyDome } from './world/textures.js';
import { GameState } from './systems/gameState.js';
import { InputController } from './systems/input.js';
import { ParticleSystem } from './systems/particles.js';
import { SkyhearthHouse } from './world/house.js';
import { WorldEnvironment } from './world/environment.js';
import { ThreatManager } from './world/threats.js';
import { PlayerRig } from './world/player.js';
import { HUDController } from './ui/hud.js';
import { sound } from './audio/sound.js';
import { ytBridge } from './sdk/ytgame.js';

const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xbae6fd, 0.0068);
scene.add(createSkyDome());

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.5, 260);

// Golden-hour sunlit lighting
const hemi = new THREE.HemisphereLight(0xfef9c3, 0x3f6212, 0.92);
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xfff7ed, 1.7);
sun.position.set(36, 48, 28);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.near = 5;
sun.shadow.camera.far = 165;
const d = 60;
sun.shadow.camera.left = -d;
sun.shadow.camera.right = d;
sun.shadow.camera.top = d;
sun.shadow.camera.bottom = -d;
sun.shadow.bias = -0.0005;
scene.add(sun);

// Core Systems
const state = new GameState();
const input = new InputController(canvas);
const particles = new ParticleSystem(scene);
const env = new WorldEnvironment(scene, particles);
const house = new SkyhearthHouse(scene, particles);
const threats = new ThreatManager(scene, particles);
const player = new PlayerRig(scene);

let shakeTimer = 0;
let harvestTimer = 0;
let padCooldown = 0;

function resetWorld() {
  state.reset(true);
  player.x = 0;
  player.z = 7.5;
  player.y = env.getWalkableY(0, 7.5);
  player.setToolLevel(0);
  house.launching = false;
  house.root.position.set(0, house.baseY, -2.5);
  house.root.rotation.set(0, 0, 0);
  house.syncStage(0, false);
  house.updatePadLabels(state.nextHouseStage, state.nextTool, false);
  env.syncBuiltRoutes(state.builtRoutes, state.collectedRelics);
  threats.sandVibration = 0;
}

const hud = new HUDController({
  onReset: resetWorld,
  onPlayAgain: resetWorld,
});

ytBridge.onAudioChange((enabled) => {
  sound.setMuted(!enabled);
});

function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', onResize);

function onPlayerHit(message) {
  sound.hit();
  shakeTimer = 0.45;
  const spilled = state.spillBagFraction(0.35);
  hud.spawnPopup(
    spilled > 0 ? `${message} (-${spilled} bag)` : message,
    { x: player.x, y: player.y + 1.5, z: player.z },
    camera,
    '#fb7185'
  );
  particles.burst({ x: player.x, y: player.y + 1.2, z: player.z, color: 0xf43f5e, count: 18, speed: 6, up: 5 });
  player.x = 0;
  player.z = 7.5;
  player.y = env.getWalkableY(0, 7.5);
  threats.sandVibration = 0;
}

function handleHarvesting(dt) {
  let nearest = null;
  let nearestDist = 3.25;

  for (const node of env.nodes) {
    if (!node.active) continue;
    const dist = Math.hypot(player.x - node.x, player.z - node.z);
    if (dist < nearestDist) {
      nearestDist = dist;
      nearest = node;
    }
  }

  if (!nearest) {
    player.setActionHighlight(false);
    return false;
  }

  if (nearest.lowTideOnly && !env.isLowTide()) {
    player.setActionHighlight(true, 0xf43f5e);
    return false;
  }
  if (nearest.minTool > state.toolLevel) {
    player.setActionHighlight(true, 0xf43f5e);
    if (harvestTimer <= 0) {
      harvestTimer = 1.1;
      const req = nearest.minTool === 1 ? 'Need Shovel & Pick!' : 'Need Iron Axe!';
      hud.spawnPopup(req, { x: nearest.x, y: nearest.baseY + 1.2, z: nearest.z }, camera, '#fca5a5');
    }
    harvestTimer -= dt;
    return false;
  }

  player.setActionHighlight(true, 0xfbbf24);
  harvestTimer -= dt * state.currentTool.harvestSpeed;
  if (harvestTimer <= 0) {
    harvestTimer = 0.44;
    player.triggerSwing();
    nearest.hp -= 1;
    nearest.shakeTimer = 0.2;

    if (nearest.type === 'wood' || nearest.type === 'ironwood') {
      sound.chop();
      particles.burst({ x: nearest.x, y: nearest.baseY + 1.4, z: nearest.z, color: 0x92400e, count: 7 });
    } else if (nearest.type === 'stone') {
      sound.mine();
      particles.burst({ x: nearest.x, y: nearest.baseY + 1.0, z: nearest.z, color: 0xcbd5e1, count: 7 });
    } else if (nearest.isSandMound) {
      sound.dig();
      if (nearest.moundMesh) {
        const ratio = Math.max(0.25, nearest.hp / nearest.maxHp);
        nearest.moundMesh.scale.set(1, ratio, 1);
      }
      particles.burst({ x: nearest.x, y: nearest.baseY + 0.7, z: nearest.z, color: 0xf59e0b, count: 9 });
    } else if (nearest.type === 'resin') {
      sound.splash();
      particles.burst({ x: nearest.x, y: nearest.baseY + 0.9, z: nearest.z, color: 0x2dd4bf, count: 9 });
    }

    if (nearest.hp <= 0) {
      nearest.active = false;
      nearest.group.visible = false;
      nearest.respawnTimer = 16;
      const resKey = nearest.type === 'ironwood' ? 'wood' : nearest.type;
      state.addResource(resKey, nearest.yieldAmount);
      state.save();
      sound.pickup();
      hud.bumpPill(resKey);
      const labels = { wood: 'Wood', stone: 'Stone', iron: 'Iron', resin: 'Resin' };
      hud.spawnPopup(
        `+${nearest.yieldAmount} ${labels[resKey]}`,
        { x: nearest.x, y: nearest.baseY + 1.2, z: nearest.z },
        camera,
        '#fef08a'
      );
    }
  }

  return !!nearest.isSandMound;
}

function handlePadsAndRoutes(dt) {
  if (padCooldown > 0) {
    padCooldown -= dt;
    return;
  }

  if (Math.hypot(player.x - house.housePadPos.x, player.z - house.housePadPos.z) < 2.4) {
    const next = state.nextHouseStage;
    if (next && state.canAfford(next.cost)) {
      state.spend(next.cost);
      state.houseStage = next.stage;
      state.score += 250;
      state.save();
      sound.upgrade();
      shakeTimer = 0.25;
      house.syncStage(state.houseStage, true);
      house.updatePadLabels(state.nextHouseStage, state.nextTool, state.launched);
      hud.spawnPopup(`🏠 ${next.title} Built!`, house.housePadPos, camera, '#fbbf24');
      padCooldown = 1.2;
      return;
    } else if (!next && !state.launched) {
      state.launched = true;
      state.score += 1000;
      state.save();
      ytBridge.sendScore(state.score);
      sound.launchFanfare();
      house.triggerLaunch();
      house.updatePadLabels(null, state.nextTool, true);
      hud.spawnPopup('🚀 SKYHEARTH ASCENDING!', house.root.position, camera, '#fde047');
      setTimeout(() => hud.showVictory(), 3200);
      padCooldown = 5;
      return;
    }
  }

  if (Math.hypot(player.x - house.workbenchPos.x, player.z - house.workbenchPos.z) < 2.4) {
    const nextTool = state.nextTool;
    if (nextTool && state.canAfford(nextTool.cost)) {
      state.spend(nextTool.cost);
      state.toolLevel = nextTool.level;
      state.score += 150;
      state.save();
      sound.upgrade();
      player.setToolLevel(state.toolLevel);
      house.updatePadLabels(state.nextHouseStage, state.nextTool, state.launched);
      particles.burst({ x: player.x, y: player.y + 1.5, z: player.z, color: 0x38bdf8, count: 20, speed: 5, up: 5 });
      hud.spawnPopup(`${nextTool.icon} Crafted ${nextTool.name}!`, house.workbenchPos, camera, '#38bdf8');
      padCooldown = 1.2;
      return;
    }
  }

  for (const bp of env.blueprints) {
    if (bp.isBuilt) continue;
    if (Math.hypot(player.x - bp.x, player.z - bp.z) < 2.8) {
      if (state.canAfford(bp.cost)) {
        state.spend(bp.cost);
        state.builtRoutes[bp.id] = true;
        state.score += 120;
        state.save();
        sound.buildSnap();
        env.syncBuiltRoutes(state.builtRoutes, state.collectedRelics);
        particles.burst({ x: bp.x, y: player.y + 1.2, z: bp.z, color: 0x4ade80, count: 18, speed: 5.5, up: 5 });
        hud.spawnPopup(`✅ ${bp.label} Built!`, { x: bp.x, y: player.y + 1.2, z: bp.z }, camera, '#4ade80');
        padCooldown = 0.8;
        return;
      }
    }
  }

  for (const rel of env.relics) {
    if (rel.collected) continue;
    if (Math.hypot(player.x - rel.x, player.z - rel.z) < 2.6) {
      state.collectedRelics[rel.id] = true;
      state.score += 400;
      state.save();
      sound.upgrade();
      env.syncBuiltRoutes(state.builtRoutes, state.collectedRelics);
      hud.bumpPill('relics');
      particles.burst({ x: rel.x, y: player.y + 2.0, z: rel.z, color: rel.color, count: 26, speed: 7, up: 6 });
      hud.spawnPopup(`🔮 ${rel.name} Found!`, { x: rel.x, y: player.y + 2.0, z: rel.z }, camera, '#e9d5ff');
      padCooldown = 0.8;
      return;
    }
  }
}

let lastTime = performance.now();
let firstFrameSent = false;

async function start() {
  await state.load();
  player.setToolLevel(state.toolLevel);
  player.y = env.getWalkableY(player.x, player.z);
  house.syncStage(state.houseStage, false);
  house.updatePadLabels(state.nextHouseStage, state.nextTool, state.launched);
  env.syncBuiltRoutes(state.builtRoutes, state.collectedRelics);

  ytBridge.gameReady();
  requestAnimationFrame(loop);
}

function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const time = now / 1000;

  const move = input.getMoveVector();
  const biome = getBiomeAt(player.x, player.z);
  const isSafe = env.isSafeSpot(player.x, player.z, biome);

  const inDeepWater = biome === 'sea' && !isSafe && !env.isLowTide();
  const moveSpeed = inDeepWater ? 5.2 : 9.8;

  const groundY = env.getWalkableY(player.x, player.z);
  player.update(dt, move, moveSpeed, groundY);
  const isDigging = handleHarvesting(dt);
  handlePadsAndRoutes(dt);

  env.update(dt, time, player.x, player.z);
  house.update(dt, time, state.houseStage, player.x, player.z);
  threats.update(dt, time, player, env, biome, move.mag > 0.1, isDigging, onPlayerHit);
  particles.update(dt);

  // Closer, richer 3/4 golden-hour camera framing
  const isPortrait = window.innerHeight > window.innerWidth;
  const camHeight = state.launched ? 22 + house.root.position.y * 0.45 : isPortrait ? 19.5 : 15.5;
  const camBack = state.launched ? 26 : isPortrait ? 19.5 : 16.5;

  const focusX = state.launched ? 0 : player.x;
  const focusZ = state.launched ? -2.5 : player.z;
  const focusY = state.launched ? Math.min(18, house.root.position.y * 0.75) : player.y + 1.1;

  let shakeX = 0;
  let shakeY = 0;
  if (shakeTimer > 0) {
    shakeTimer = Math.max(0, shakeTimer - dt);
    shakeX = (Math.random() - 0.5) * 0.9 * (shakeTimer / 0.45);
    shakeY = (Math.random() - 0.5) * 0.9 * (shakeTimer / 0.45);
  }

  camera.position.x += (focusX + shakeX - camera.position.x) * Math.min(1, dt * 6);
  camera.position.y += (player.y + camHeight + shakeY - camera.position.y) * Math.min(1, dt * 5);
  camera.position.z += (focusZ + camBack - camera.position.z) * Math.min(1, dt * 6);
  camera.lookAt(focusX, focusY, focusZ);

  hud.sync(state, biome, isSafe, threats.sandVibration, env.getTideNormalized(), env.isLowTide());

  renderer.render(scene, camera);

  if (!firstFrameSent) {
    firstFrameSent = true;
    ytBridge.firstFrameReady();
  }
}

start();
