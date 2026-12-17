import { HOUSE_STAGES, TOOL_TIERS } from '../world/config.js';
import { ytBridge } from '../sdk/ytgame.js';

export class GameState {
  constructor() {
    this.reset(false);
  }

  reset(clearRemote = true) {
    this.resources = { wood: 0, stone: 0, iron: 0, resin: 0 };
    this.toolLevel = 0;
    this.houseStage = 0;
    this.builtRoutes = {};
    this.collectedRelics = {};
    this.launched = false;
    this.score = 0;
    if (clearRemote) ytBridge.clearSave();
  }

  async load() {
    const saved = await ytBridge.loadData();
    if (!saved) return;
    if (saved.resources) this.resources = { ...this.resources, ...saved.resources };
    if (typeof saved.toolLevel === 'number') this.toolLevel = saved.toolLevel;
    if (typeof saved.houseStage === 'number') this.houseStage = saved.houseStage;
    if (saved.builtRoutes) this.builtRoutes = saved.builtRoutes;
    if (saved.collectedRelics) this.collectedRelics = saved.collectedRelics;
    if (typeof saved.score === 'number') this.score = saved.score;
  }

  save() {
    ytBridge.saveData({
      resources: this.resources,
      toolLevel: this.toolLevel,
      houseStage: this.houseStage,
      builtRoutes: this.builtRoutes,
      collectedRelics: this.collectedRelics,
      score: this.score,
    });
  }

  get relicCount() {
    return Object.keys(this.collectedRelics).length;
  }

  get currentTool() {
    return TOOL_TIERS[Math.min(this.toolLevel, TOOL_TIERS.length - 1)];
  }

  get nextTool() {
    return TOOL_TIERS[this.toolLevel + 1] || null;
  }

  get nextHouseStage() {
    return HOUSE_STAGES[this.houseStage] || null;
  }

  addResource(type, amount) {
    this.resources[type] = (this.resources[type] || 0) + amount;
    this.score += amount * 10;
    ytBridge.sendScore(this.score);
  }

  canAfford(cost) {
    if (!cost) return false;
    for (const [k, v] of Object.entries(cost)) {
      if (k === 'relics') {
        if (this.relicCount < v) return false;
      } else if ((this.resources[k] || 0) < v) {
        return false;
      }
    }
    return true;
  }

  spend(cost) {
    if (!this.canAfford(cost)) return false;
    for (const [k, v] of Object.entries(cost)) {
      if (k === 'relics') continue;
      this.resources[k] -= v;
    }
    this.save();
    return true;
  }

  spillBagFraction(fraction = 0.35) {
    let spilled = 0;
    for (const k of Object.keys(this.resources)) {
      const loss = Math.floor(this.resources[k] * fraction);
      this.resources[k] = Math.max(0, this.resources[k] - loss);
      spilled += loss;
    }
    this.save();
    return spilled;
  }

  getObjectiveText() {
    if (this.launched) return 'Skyhearth has ascended into the clouds!';
    if (this.houseStage === 0) {
      return 'Chop Forest trees & mine Stone → Build your Timber Cabin';
    }
    if (this.toolLevel === 0) {
      return 'Visit the Workbench in Base → Craft Shovel & Pick for Desert digging';
    }
    if (!this.builtRoutes['desert_slab_1']) {
      return 'Lay a Silent Stone Path in the Desert to hide from Sandworms';
    }
    if (this.toolLevel === 1) {
      return 'Dig Iron in the Desert → Craft Iron Axe & Lantern for Deep Forest';
    }
    if (!this.builtRoutes['sea_pier_1']) {
      return 'Build an Anchored Pier in the Sunken Sea (Wood + Desert Iron)';
    }
    if (this.relicCount < 3) {
      return `Push routes into all 3 biomes & collect Core Relics (${this.relicCount}/3)`;
    }
    if (this.houseStage < 5) {
      const next = this.nextHouseStage;
      return `Upgrade Skyhearth Home → ${next ? next.title : 'Final Stage'}`;
    }
    return 'Step onto the Launch Pad to lift Skyhearth into the sky!';
  }
}
