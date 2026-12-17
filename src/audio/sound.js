class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.comboStep = 0;
    this.lastPickupAt = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(flag) {
    this.muted = flag;
  }

  _tone({ freq = 440, endFreq = null, duration = 0.12, type = 'triangle', gain = 0.14, delay = 0 }) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gain, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  _noise({ duration = 0.08, filterFreq = 900, gain = 0.09, delay = 0 }) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const length = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.value = 1.2;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.ctx.destination);
    src.start(now);
  }

  chop() {
    this._tone({ freq: 165, endFreq: 72, duration: 0.09, type: 'triangle', gain: 0.16 });
    this._noise({ duration: 0.06, filterFreq: 1400, gain: 0.08 });
  }

  mine() {
    this._tone({ freq: 520, endFreq: 260, duration: 0.08, type: 'square', gain: 0.08 });
    this._tone({ freq: 1240, endFreq: 880, duration: 0.06, type: 'sine', gain: 0.07 });
  }

  dig() {
    this._noise({ duration: 0.11, filterFreq: 680, gain: 0.12 });
    this._tone({ freq: 130, endFreq: 85, duration: 0.09, type: 'sine', gain: 0.09 });
  }

  splash() {
    this._noise({ duration: 0.14, filterFreq: 1800, gain: 0.11 });
    this._tone({ freq: 280, endFreq: 420, duration: 0.11, type: 'sine', gain: 0.07 });
  }

  pickup() {
    const now = performance.now();
    if (now - this.lastPickupAt < 950) {
      this.comboStep = Math.min(7, this.comboStep + 1);
    } else {
      this.comboStep = 0;
    }
    this.lastPickupAt = now;
    const scale = [392, 440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5];
    const f = scale[this.comboStep];
    this._tone({ freq: f, endFreq: f * 1.06, duration: 0.14, type: 'sine', gain: 0.13 });
  }

  buildSnap() {
    this._tone({ freq: 240, endFreq: 360, duration: 0.1, type: 'triangle', gain: 0.14 });
    this._tone({ freq: 480, endFreq: 720, duration: 0.14, type: 'sine', gain: 0.11, delay: 0.05 });
  }

  upgrade() {
    const notes = [392, 493.88, 587.33, 783.99];
    notes.forEach((n, idx) => {
      this._tone({ freq: n, duration: 0.22, type: 'triangle', gain: 0.13, delay: idx * 0.07 });
    });
  }

  warningPulse() {
    this._tone({ freq: 92, endFreq: 60, duration: 0.2, type: 'sawtooth', gain: 0.12 });
  }

  hit() {
    this._tone({ freq: 140, endFreq: 38, duration: 0.32, type: 'sawtooth', gain: 0.2 });
    this._noise({ duration: 0.24, filterFreq: 420, gain: 0.16 });
  }

  launchFanfare() {
    const chord = [261.63, 329.63, 392, 523.25, 659.25, 783.99];
    chord.forEach((n, idx) => {
      this._tone({ freq: n, duration: 0.75, type: 'triangle', gain: 0.12, delay: idx * 0.09 });
    });
  }
}

export const sound = new SoundEngine();
