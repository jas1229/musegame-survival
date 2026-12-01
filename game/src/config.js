// Emberfall — tuning, palette and recipes. Every number that shapes the
// game lives here so the rest of the code reads as rules, not magic numbers.

/** The island the player survives on, in world pixels. */
export const WORLD = { width: 2560, height: 1800 };

/** The camera's logical viewport, scaled to the browser window. */
export const VIEW = { width: 1280, height: 720 };

export const STEP = 1 / 60;

/** One full day: 90 s of daylight, 20 s of dusk, 30 s of night, 10 s of dawn. */
export const DAY_LENGTH = 150;
export const DAY_PARTS = { day: 90, dusk: 110, night: 140, dawn: 150 };
/** Survive this many nights and dawn breaks on the win screen. */
export const NIGHTS_TO_WIN = 5;

export const PLAYER = {
  radius: 16,
  speed: 230,
  maxHp: 100,
  maxHunger: 100,
  maxWarmth: 100,
  /** Hunger drains to empty in about 4 minutes of play. */
  hungerDrain: 100 / 240,
  /** Warmth drains at night when away from fire; refills in daylight. */
  warmthNightDrain: 100 / 75,
  warmthDayGain: 100 / 90,
  starveDps: 2.5,
  freezeDps: 3,
  swingRange: 78,
  swingArc: 1.9,
  swingTime: 0.32,
  bareDamage: 8,
  axeDamage: 16,
  invulnerable: 0.8,
};

export const WOLF = {
  radius: 15,
  hp: 34,
  speed: 165,
  stalkSpeed: 70,
  biteDamage: 9,
  biteCooldown: 1.1,
  /** Wolves only hunt after dusk; how many prowl each night. */
  perNight: [0, 2, 3, 4, 5, 6],
  aggroRange: 700,
  meatDrop: 2,
};

export const RESOURCE = {
  tree: { hp: 4, axeHp: 2, yield: { wood: 3 }, respawn: 0 },
  rock: { hp: 4, axeHp: 3, yield: { stone: 3 }, respawn: 0 },
  bush: { hp: 1, axeHp: 1, yield: { berry: 3 }, respawn: 45 },
  tuft: { hp: 1, axeHp: 1, yield: { fiber: 2 }, respawn: 30 },
};

/** What each craft costs, what it gives, and where it can be made. */
export const RECIPES = [
  { id: 'axe', name: 'Stone Axe', desc: 'Chop twice as fast, hit twice as hard', cost: { wood: 3, stone: 2 }, needsFire: false, build: false },
  { id: 'torch', name: 'Pine Torch', desc: 'Light that follows you through the night', cost: { wood: 2, fiber: 1 }, needsFire: false, build: false },
  { id: 'campfire', name: 'Campfire', desc: 'Warmth, light and a place to cook', cost: { wood: 5, stone: 3 }, needsFire: false, build: true },
  { id: 'wall', name: 'Log Wall', desc: 'Wolves cannot pass it', cost: { wood: 4 }, needsFire: false, build: true },
  { id: 'cooked', name: 'Cooked Meat', desc: 'Roast wolf meat at a campfire · +45 food', cost: { meat: 1 }, needsFire: true, build: false },
  { id: 'bandage', name: 'Fiber Bandage', desc: 'Bind a wound · +30 health', cost: { fiber: 3 }, needsFire: false, build: false },
];

/** Hotbar order: the inventory the HUD shows, eight slots. */
export const HOTBAR = ['wood', 'stone', 'fiber', 'berry', 'meat', 'cooked', 'axe', 'torch'];

export const ITEM_INFO = {
  wood: { name: 'Wood', icon: '🪵', color: '#b07a3f' },
  stone: { name: 'Stone', icon: '🪨', color: '#9aa3ad' },
  fiber: { name: 'Fiber', icon: '🌿', color: '#7fb069' },
  berry: { name: 'Berries', icon: '🫐', color: '#7d5ba6' },
  meat: { name: 'Raw Meat', icon: '🍖', color: '#c96f5a' },
  cooked: { name: 'Cooked Meat', icon: '🍗', color: '#e0a458' },
  axe: { name: 'Stone Axe', icon: '🪓', color: '#8d99ae' },
  torch: { name: 'Torch', icon: '🔥', color: '#f4a259' },
};

export const PALETTE = {
  grassA: '#5d8a4a', grassB: '#527d42', grassC: '#6a9a52',
  dirt: '#8a6b4a', water: '#3f7d8c', waterDeep: '#2f6472',
  pine: '#2e5d3a', pineDark: '#24492e', oak: '#4c7a35', oakTrunk: '#6b4a2f',
  rock: '#8d939c', rockDark: '#6e747d',
  playerCloak: '#c96f2e', playerSkin: '#e8b98a', playerHood: '#8a4b1d',
  wolf: '#5a5f6b', wolfDark: '#3c4048',
  fire: '#ff9f2e', fireCore: '#ffd23f', ember: '#ff6b1a',
  panel: 'rgba(16, 22, 18, 0.88)', panelEdge: '#3d5a3a',
  text: '#f2ead8', muted: '#b9c4a8', danger: '#ff5a4e', gold: '#ffd23f',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'emberfall.best';
