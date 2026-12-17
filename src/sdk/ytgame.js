const SAVE_KEY = 'skyhearth_save_v1';

class YTGameBridge {
  constructor() {
    this.sdk = typeof window !== 'undefined' && window.ytgame ? window.ytgame : null;
    this.audioEnabled = true;
    this._audioListeners = [];
    this._initListeners();
  }

  _initListeners() {
    if (this.sdk?.system?.onAudioEnabledChange) {
      try {
        this.audioEnabled = this.sdk.system.isAudioEnabled();
        this.sdk.system.onAudioEnabledChange((enabled) => {
          this.audioEnabled = enabled;
          this._audioListeners.forEach((fn) => fn(enabled));
        });
      } catch {
        // Standalone browser fallback
      }
    }
  }

  onAudioChange(fn) {
    this._audioListeners.push(fn);
  }

  firstFrameReady() {
    try {
      this.sdk?.game?.firstFrameReady?.();
    } catch {}
  }

  gameReady() {
    try {
      this.sdk?.game?.gameReady?.();
    } catch {}
  }

  sendScore(value) {
    try {
      this.sdk?.engagement?.sendScore?.({ value: Math.floor(value) });
    } catch {}
  }

  async saveData(obj) {
    const str = JSON.stringify(obj);
    try {
      if (this.sdk?.game?.saveData) {
        await this.sdk.game.saveData(str);
      }
    } catch {}
    try {
      localStorage.setItem(SAVE_KEY, str);
    } catch {}
  }

  async loadData() {
    try {
      if (this.sdk?.game?.loadData) {
        const raw = await this.sdk.game.loadData();
        if (raw) return JSON.parse(raw);
      }
    } catch {}
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    return null;
  }

  clearSave() {
    try {
      localStorage.removeItem(SAVE_KEY);
      if (this.sdk?.game?.saveData) {
        this.sdk.game.saveData('');
      }
    } catch {}
  }
}

export const ytBridge = new YTGameBridge();
