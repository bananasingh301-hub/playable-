export const WORLD_RADIUS = 72;
export const SANCTUARY_RADIUS = 13.5;

export const BIOME_LABELS = {
  sanctuary: 'Central Sanctuary',
  forest: 'Deep Forest (NW)',
  desert: 'Great Desert (NE)',
  sea: 'Sunken Sea (South)',
};

export const BIOME_COLORS = {
  sanctuary: '#fbbf24',
  forest: '#4ade80',
  desert: '#f59e0b',
  sea: '#2dd4bf',
};

export function getBiomeAt(x, z) {
  const dist = Math.hypot(x, z);
  if (dist <= SANCTUARY_RADIUS) return 'sanctuary';
  const a = Math.atan2(z, x);
  if (a >= Math.PI / 6 && a <= (5 * Math.PI) / 6) return 'sea';
  if (a >= -Math.PI / 2 && a < Math.PI / 6) return 'desert';
  return 'forest';
}

export const TOOL_TIERS = [
  {
    level: 0,
    name: 'Stone Axe',
    icon: '🪓',
    harvestSpeed: 1.0,
    canDigDeep: false,
    canCutIronwood: false,
    cost: null,
  },
  {
    level: 1,
    name: 'Shovel & Pick',
    icon: '⛏️',
    harvestSpeed: 1.45,
    canDigDeep: true,
    canCutIronwood: false,
    cost: { wood: 8, stone: 6 },
  },
  {
    level: 2,
    name: 'Iron Axe & Lantern',
    icon: '🔥',
    harvestSpeed: 1.95,
    canDigDeep: true,
    canCutIronwood: true,
    cost: { wood: 10, iron: 8 },
  },
  {
    level: 3,
    name: 'Steam Multi-Rig',
    icon: '⚙️',
    harvestSpeed: 2.6,
    canDigDeep: true,
    canCutIronwood: true,
    cost: { iron: 12, resin: 8 },
  },
];

export const HOUSE_STAGES = [
  {
    stage: 1,
    title: 'Timber Cabin',
    cost: { wood: 10, stone: 6 },
    desc: 'Cozy cabin walls & shingled roof',
  },
  {
    stage: 2,
    title: 'Desert Smelter Wing',
    cost: { stone: 10, iron: 8 },
    desc: 'Brass furnace & smoking chimney',
  },
  {
    stage: 3,
    title: 'Second Story & Porch',
    cost: { wood: 16, iron: 8 },
    desc: 'Upper loft, warm lanterns & garden',
  },
  {
    stage: 4,
    title: 'Windmill & Radar',
    cost: { wood: 12, iron: 10, resin: 8 },
    desc: 'Spinning sails & seismic dish',
  },
  {
    stage: 5,
    title: 'Sky-Lift Balloons',
    cost: { wood: 14, iron: 12, resin: 10, relics: 3 },
    desc: 'Attach balloons & launch your home!',
  },
];

// Interlocked safe-route structures across all 3 biomes
export const ROUTE_BLUEPRINTS = [
  // FOREST: Cut & wall safe corridor + lanterns + watch-hut
  {
    id: 'forest_palisade_1',
    biome: 'forest',
    kind: 'palisade',
    label: 'Log Palisade',
    x: -16,
    z: -9,
    rot: Math.PI / 6,
    safeRadius: 6.5,
    cost: { wood: 6 },
  },
  {
    id: 'forest_lantern_1',
    biome: 'forest',
    kind: 'lantern',
    label: 'Lantern Post',
    x: -26,
    z: -15,
    rot: 0,
    safeRadius: 9.5,
    cost: { wood: 4, iron: 3 },
  },
  {
    id: 'forest_outpost',
    biome: 'forest',
    kind: 'watch_hut',
    label: 'Forest Watch-Hut',
    x: -38,
    z: -22,
    rot: Math.PI / 4,
    safeRadius: 11.5,
    cost: { wood: 10, stone: 4, iron: 4 },
  },
  {
    id: 'forest_lantern_2',
    biome: 'forest',
    kind: 'lantern',
    label: 'Deep Lantern',
    x: -50,
    z: -29,
    rot: 0,
    safeRadius: 11,
    cost: { wood: 6, iron: 5 },
  },

  // DESERT: Silent stone slabs & safe pads (masks vibration from Sandworms!)
  {
    id: 'desert_slab_1',
    biome: 'desert',
    kind: 'stone_pad',
    label: 'Silent Stone Path',
    x: 17,
    z: -10,
    rot: -Math.PI / 6,
    safeRadius: 6.8,
    cost: { stone: 5 },
  },
  {
    id: 'desert_slab_2',
    biome: 'desert',
    kind: 'stone_pad',
    label: 'Silent Stone Pad',
    x: 29,
    z: -17,
    rot: -Math.PI / 6,
    safeRadius: 7.5,
    cost: { stone: 6 },
  },
  {
    id: 'desert_bunker',
    biome: 'desert',
    kind: 'stone_bunker',
    label: 'Worm-Proof Bunker',
    x: 42,
    z: -24,
    rot: 0,
    safeRadius: 10.5,
    cost: { stone: 8, resin: 4 },
  },
  {
    id: 'desert_slab_3',
    biome: 'desert',
    kind: 'stone_pad',
    label: 'Deep Stone Pad',
    x: 54,
    z: -31,
    rot: -Math.PI / 6,
    safeRadius: 8.5,
    cost: { stone: 8, iron: 4 },
  },

  // SEA: Anchored Timber Piers (Forest Wood + Desert Iron Anchors!)
  {
    id: 'sea_pier_1',
    biome: 'sea',
    kind: 'pier',
    label: 'Anchored Pier 1',
    x: 0,
    z: 20,
    rot: 0,
    safeRadius: 7.2,
    cost: { wood: 6, iron: 2 },
  },
  {
    id: 'sea_pier_2',
    biome: 'sea',
    kind: 'pier',
    label: 'Anchored Pier 2',
    x: 0,
    z: 33,
    rot: 0,
    safeRadius: 7.5,
    cost: { wood: 8, iron: 4 },
  },
  {
    id: 'sea_dock',
    biome: 'sea',
    kind: 'sea_dock',
    label: 'Salvage Outpost Dock',
    x: 0,
    z: 47,
    rot: 0,
    safeRadius: 10.0,
    cost: { wood: 10, iron: 6 },
  },
];

// One Core Relic deep in each of the 3 frontiers
export const RELIC_LOCATIONS = [
  {
    id: 'relic_forest',
    biome: 'forest',
    name: 'Forest Hearthstone',
    color: 0x4ade80,
    x: -58,
    z: -34,
  },
  {
    id: 'relic_desert',
    biome: 'desert',
    name: 'Desert Brass Gyro',
    color: 0xfbbf24,
    x: 61,
    z: -35,
  },
  {
    id: 'relic_sea',
    biome: 'sea',
    name: 'Sunken Sea Turbine',
    color: 0x38bdf8,
    x: 0,
    z: 60,
  },
];
