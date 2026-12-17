import { sound } from '../audio/sound.js';

export class InputController {
  constructor(domElement) {
    this.domElement = domElement;
    this.keys = new Set();
    this.pointerId = null;
    this.originX = 0;
    this.originY = 0;
    this.joyX = 0;
    this.joyY = 0;
    this.maxRadius = 46;

    this.baseEl = document.getElementById('joystick-base');
    this.knobEl = document.getElementById('joystick-knob');

    this._bindEvents();
  }

  _bindEvents() {
    window.addEventListener('keydown', (e) => {
      sound.unlock();
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    this.domElement.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      sound.unlock();
      this.pointerId = e.pointerId;
      this.originX = e.clientX;
      this.originY = e.clientY;
      this.joyX = 0;
      this.joyY = 0;
      if (this.baseEl) {
        this.baseEl.style.display = 'block';
        this.baseEl.style.left = `${this.originX}px`;
        this.baseEl.style.top = `${this.originY}px`;
      }
      if (this.knobEl) {
        this.knobEl.style.transform = 'translate(-50%, -50%)';
      }
    });

    window.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.pointerId) return;
      const dx = e.clientX - this.originX;
      const dy = e.clientY - this.originY;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(dist, this.maxRadius);
      const angle = Math.atan2(dy, dx);
      const nx = dist > 4 ? (Math.cos(angle) * clamped) / this.maxRadius : 0;
      const ny = dist > 4 ? (Math.sin(angle) * clamped) / this.maxRadius : 0;
      this.joyX = nx;
      this.joyY = ny;
      if (this.knobEl) {
        const kx = Math.cos(angle) * clamped;
        const ky = Math.sin(angle) * clamped;
        this.knobEl.style.transform = `translate(calc(-50% + ${kx}px), calc(-50% + ${ky}px))`;
      }
    });

    const release = (e) => {
      if (e.pointerId !== this.pointerId) return;
      this.pointerId = null;
      this.joyX = 0;
      this.joyY = 0;
      if (this.baseEl) this.baseEl.style.display = 'none';
    };

    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
  }

  getMoveVector() {
    let x = this.joyX;
    let z = this.joyY;

    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) z -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) z += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;

    const mag = Math.hypot(x, z);
    if (mag > 1) {
      x /= mag;
      z /= mag;
    }
    return { x, z, mag: Math.min(1, mag) };
  }
}
