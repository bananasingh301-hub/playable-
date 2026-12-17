import * as THREE from 'three';
import { BIOME_COLORS, BIOME_LABELS } from '../world/config.js';
import { sound } from '../audio/sound.js';

export class HUDController {
  constructor({ onReset, onPlayAgain }) {
    this.els = {
      wood: document.getElementById('val-wood'),
      stone: document.getElementById('val-stone'),
      iron: document.getElementById('val-iron'),
      resin: document.getElementById('val-resin'),
      relics: document.getElementById('val-relics'),
      objective: document.getElementById('objective-text'),
      biome: document.getElementById('biome-badge'),
      vibWrap: document.getElementById('vib-meter'),
      vibFill: document.getElementById('vib-fill'),
      vibLabel: document.getElementById('vib-label'),
      tideWrap: document.getElementById('tide-meter'),
      tideFill: document.getElementById('tide-fill'),
      tideLabel: document.getElementById('tide-label'),
      tool: document.getElementById('pill-tool'),
      house: document.getElementById('pill-house'),
      popups: document.getElementById('popups-layer'),
      victory: document.getElementById('victory-overlay'),
      btnMute: document.getElementById('btn-mute'),
      btnReset: document.getElementById('btn-reset'),
      btnPlayAgain: document.getElementById('btn-play-again'),
    };

    this.els.btnMute?.addEventListener('click', () => {
      sound.unlock();
      const next = !sound.muted;
      sound.setMuted(next);
      this.els.btnMute.textContent = next ? '🔇' : '🔊';
    });

    this.els.btnReset?.addEventListener('click', () => {
      if (confirm('Reset your Skyhearth progress?')) onReset();
    });

    this.els.btnPlayAgain?.addEventListener('click', () => {
      this.els.victory?.classList.remove('show');
      onPlayAgain();
    });
  }

  bumpPill(key) {
    const el = document.getElementById(`pill-${key}`);
    if (!el) return;
    el.classList.remove('bump');
    void el.offsetWidth;
    el.classList.add('bump');
    setTimeout(() => el.classList.remove('bump'), 140);
  }

  sync(state, biome, isSafe, vibration, tideNorm, isLowTide) {
    this.els.wood.textContent = state.resources.wood;
    this.els.stone.textContent = state.resources.stone;
    this.els.iron.textContent = state.resources.iron;
    this.els.resin.textContent = state.resources.resin;
    this.els.relics.textContent = `${state.relicCount}/3`;

    this.els.objective.textContent = state.getObjectiveText();
    this.els.tool.textContent = `${state.currentTool.icon} ${state.currentTool.name}`;
    this.els.house.textContent = `🏠 Home Lv.${state.houseStage}/5`;

    this.els.biome.textContent = isSafe && biome !== 'sanctuary'
      ? `${BIOME_LABELS[biome]} · SAFE`
      : BIOME_LABELS[biome];
    this.els.biome.style.color = BIOME_COLORS[biome] || '#f8fafc';

    // Show Desert Vibration meter when in desert or vibrating
    const showVib = biome === 'desert' || vibration > 2;
    this.els.vibWrap.classList.toggle('visible', showVib);
    if (showVib) {
      this.els.vibFill.style.width = `${Math.round(vibration)}%`;
      this.els.vibLabel.textContent = isSafe ? 'SILENT (STONE)' : 'SAND VIBRATION';
    }

    // Show Sea Tide meter when in sea
    const showTide = biome === 'sea';
    this.els.tideWrap.classList.toggle('visible', showTide);
    if (showTide) {
      this.els.tideFill.style.width = `${Math.round(tideNorm * 100)}%`;
      this.els.tideLabel.textContent = isLowTide ? 'LOW TIDE (SAFE TO SALVAGE)' : 'HIGH TIDE (SERPENT!)';
    }
  }

  spawnPopup(text, worldPos, camera, color = '#fef08a') {
    const v = new THREE.Vector3(worldPos.x, worldPos.y + 2.4, worldPos.z);
    v.project(camera);
    const x = (v.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-v.y * 0.5 + 0.5) * window.innerHeight;

    const div = document.createElement('div');
    div.className = 'float-popup';
    div.textContent = text;
    div.style.left = `${x}px`;
    div.style.top = `${y}px`;
    div.style.color = color;
    this.els.popups.appendChild(div);
    setTimeout(() => div.remove(), 1100);
  }

  showVictory() {
    this.els.victory?.classList.add('show');
  }
}
