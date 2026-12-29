// Shared game data and rules for AquaHaven.

export const MAX_FISH = 24;
export const BASE_HOMES = 6;
// Room space you can buy in the shop. Each spot adds one more home slot.
export const SPACE_PRICES = [120, 200, 320];
export const MAX_TANKS = BASE_HOMES + SPACE_PRICES.length;
export const START_CASH = 100;
export const GROW_PER_SEC = 0.24;
// Fish grow slower as they get older: fry grow fast, adults creep.
export const GROW_STAGE_MULT = { fry: 1.0, juvenile: 0.75, adult: 0.5 };
export const FULL_DECAY = 0.42;
export const FEED_COOLDOWN = 6;
export const FEED_FULL_LIMIT = 95;
export const FEED_GROWTH = { basic: 1.2, premium: 2.0 };
export const BREED_TIME = 60;          // default hatch time in seconds
export const BREED_COOLDOWN = 18;
export const BREED_WATER = 65;
export const GROW_WATER = 40;
export const GROW_FULL = 35;
export const BREED_FULL = 45;
export const MIN_RESTOCK_CASH = 18;
// Fish keep growing while the game is closed. Time away is capped, and grows slower.
export const OFFLINE_CAP = 6 * 3600;     // max seconds counted while away (6 hours)
export const OFFLINE_GROW_MULT = 0.35;  // growth speed while away
export const OFFLINE_WATER_MULT = 0.15; // water gets dirty slower while away
// Water change (clean the tank by hand).
export const CLEAN_COOLDOWN = 25;
export const CLEAN_GAIN = 32;
export const RARITY_CLASS = { Common: 'r-common', Uncommon: 'r-uncommon', Rare: 'r-rare', Epic: 'r-epic' };

export const SPECIES = {
  common: {
    id: 'common', name: 'Common Goldfish', price: 10, adultValue: 18, space: 12,
    temp: 'cold', growthRate: 1.0, baseScale: 0.9, swimSpeed: 0.62, tone: 'orange',
    rarity: 'Common', hatchTime: 60,
    bodyScale: [0.58, 0.36, 0.25], bodyColor: 0xf47a1d, finColor: 0xff9b45, belly: 0xffd27f,
    tail: 'single', tailScale: [0.9, 0.72], dorsal: [0.85, 0.75], anal: [0.6, 0.5],
    blurb: 'Hardy starter fish. Easy to breed and steady to grow.',
  },
  fantail: {
    id: 'fantail', name: 'Fantail Goldfish', price: 22, adultValue: 40, space: 20,
    temp: 'cold', growthRate: 0.9, baseScale: 0.95, swimSpeed: 0.5, tone: 'orange',
    rarity: 'Common', hatchTime: 60,
    bodyScale: [0.52, 0.4, 0.27], bodyColor: 0xf26a1b, finColor: 0xffb668, belly: 0xffe3ae,
    tail: 'double', tailScale: [0.95, 0.82], dorsal: [0.95, 0.85], anal: [0.8, 0.6],
    blurb: 'Flowing double tail. A graceful step up.',
  },
  oranda: {
    id: 'oranda', name: 'Oranda Goldfish', price: 38, adultValue: 68, space: 24,
    temp: 'cold', growthRate: 0.8, baseScale: 1.0, swimSpeed: 0.46, tone: 'gold',
    rarity: 'Uncommon', hatchTime: 100,
    bodyScale: [0.5, 0.42, 0.29], bodyColor: 0xf7f2ea, finColor: 0xff9848, belly: 0xffffff,
    patches: [0xf57d2a], wenColor: 0xff7d33,
    tail: 'double', tailScale: [0.95, 0.82], dorsal: [0.9, 0.8], anal: [0.8, 0.55],
    blurb: 'Orange hood and fancy fins. A favourite at market.',
  },
  ranchu: {
    id: 'ranchu', name: 'Ranchu Goldfish', price: 32, adultValue: 58, space: 24,
    temp: 'cold', growthRate: 0.8, baseScale: 0.95, swimSpeed: 0.44, tone: 'orange',
    rarity: 'Rare', hatchTime: 140,
    bodyScale: [0.5, 0.42, 0.3], bodyColor: 0xf56b2a, finColor: 0xffb37a, belly: 0xffe7c2,
    wenColor: 0xffd39c, noDorsal: true,
    tail: 'double', tailScale: [0.86, 0.7], dorsal: [0, 0], anal: [0.75, 0.55],
    blurb: 'Round body and cute waddle. Calm and collectible.',
  },
  koi: {
    id: 'koi', name: 'Butterfly Koi', price: 55, adultValue: 110, space: 50,
    temp: 'cold', growthRate: 0.65, baseScale: 1.2, swimSpeed: 0.55, tone: 'gold',
    rarity: 'Rare', hatchTime: 150,
    bodyScale: [0.68, 0.32, 0.23], bodyColor: 0xfbf7ef, finColor: 0xffb266, belly: 0xffffff,
    patches: [0xf37a2a, 0x262930, 0xf37a2a], longFin: true,
    tail: 'single', tailScale: [1.12, 0.95], dorsal: [1.2, 1.0], anal: [1.0, 0.75],
    blurb: 'Big, bold and valuable. Needs plenty of swimming room.',
  },
  betta: {
    id: 'betta', name: 'Betta', price: 16, adultValue: 30, space: 8,
    temp: 'tropical', growthRate: 0.85, baseScale: 0.85, swimSpeed: 0.5, tone: 'violet',
    rarity: 'Uncommon', hatchTime: 80,
    bodyScale: [0.44, 0.35, 0.22], bodyColor: 0x3651ee, finColor: 0x8d5bf7, tailOverlay: 0xff6fb5,
    belly: 0xff6f91,
    tail: 'veil', tailScale: [1.12, 1.1], dorsal: [1.45, 1.4], anal: [1.4, 1.1],
    blurb: 'Jewel-toned fins. Tropical — needs a heater.',
  },
  angelfish: {
    id: 'angelfish', name: 'Angelfish', price: 26, adultValue: 48, space: 20,
    temp: 'tropical', growthRate: 0.78, baseScale: 1.0, swimSpeed: 0.48, tone: 'cyan',
    rarity: 'Uncommon', hatchTime: 90,
    bodyScale: [0.36, 0.56, 0.2], bodyColor: 0xdde5ec, finColor: 0xf7f9fb, belly: 0xffffff,
    stripes: true,
    tail: 'single', tailScale: [0.8, 0.9], dorsal: [1.1, 1.75], anal: [1.05, 1.5],
    blurb: 'Tall and elegant. Tropical — needs a heater.',
  },
  neon: {
    id: 'neon', name: 'Neon Tetra', price: 5, adultValue: 9, space: 4,
    temp: 'tropical', growthRate: 1.2, baseScale: 0.55, swimSpeed: 0.9, tone: 'sky',
    rarity: 'Common', hatchTime: 60,
    bodyScale: [0.58, 0.28, 0.2], bodyColor: 0x24b6ff, finColor: 0xa9e9ff, belly: 0xffffff,
    neonStripe: true,
    tail: 'small', tailScale: [0.55, 0.55], dorsal: [0.36, 0.36], anal: [0.3, 0.3], pectScale: 0.45,
    blurb: 'Tiny, bright schooling fish. Great for big tanks.',
  },
  guppy: {
    id: 'guppy', name: 'Guppy', price: 7, adultValue: 13, space: 6,
    temp: 'tropical', growthRate: 1.1, baseScale: 0.62, swimSpeed: 0.72, tone: 'pink',
    rarity: 'Common', hatchTime: 60,
    bodyScale: [0.5, 0.3, 0.21], bodyColor: 0xffa62b, finColor: 0xff4fa3, tailOverlay: 0x2ad9e8,
    belly: 0xfff0c9, patches: [0x22d3ee, 0xff4fa3],
    tail: 'fan', tailScale: [0.95, 0.95], dorsal: [0.8, 0.85], anal: [0.8, 0.8],
    blurb: 'Colourful fan tails. Tropical — needs a heater.',
  },
  arowana: {
    id: 'arowana', name: 'Silver Arowana', price: 180, adultValue: 380, space: 140,
    temp: 'tropical', growthRate: 0.5, baseScale: 1.45, swimSpeed: 0.6, tone: 'sky',
    rarity: 'Epic', hatchTime: 240,
    bodyScale: [0.7, 0.3, 0.22], bodyColor: 0xd4dfe6, finColor: 0xeaf6ff, belly: 0xffffff,
    patches: [0xffb04d, 0xff8a3d],
    tail: 'single', tailScale: [1.0, 0.85], dorsal: [0.9, 0.8], anal: [1.25, 0.85],
    pondOnly: true,
    blurb: 'A giant centrepiece fish. Needs a pond and a heater. Slow to grow.',
  },
};

export const SPECIES_ORDER = ['common', 'fantail', 'oranda', 'ranchu', 'koi', 'betta', 'angelfish', 'neon', 'guppy', 'arowana'];

// Each home model grows with its water capacity: 60L is the base size, and a bigger
// number of litres gives a bigger tank or pond (width, depth, and height), close to
// the real room each size needs. Widths follow typical real tank and pond sizes.
export const TANKS = [
  { id: 'starter', name: 'Starter 60L', capacity: 60, price: 0, kind: 'tank', shape: 'rimless', maxFish: 24, scale: [1.0, 1.0, 1.0], blurb: 'A cozy rimless glass tank for your first goldfish.' },
  { id: 'community', name: 'Community 120L', capacity: 120, price: 65, kind: 'tank', shape: 'hood', maxFish: 24, scale: [1.2, 1.1, 1.2], blurb: 'Glass tank with a black frame and a light hood.' },
  { id: 'showcase', name: 'Showcase 220L', capacity: 220, price: 140, kind: 'tank', shape: 'cabinet', maxFish: 24, scale: [1.45, 1.22, 1.45], blurb: 'A wood cabinet tank with a hood. A statement for serious breeders.' },
  { id: 'grand', name: 'Grand 360L', capacity: 360, price: 260, kind: 'tank', shape: 'corner', maxFish: 32, scale: [1.68, 1.34, 1.68], blurb: 'A big corner tank on a wood cabinet. Space for a full aquarium empire.' },
  { id: 'pond', name: 'Garden Pond 600L', capacity: 600, price: 450, kind: 'pond', shape: 'pond', maxFish: 48, scale: [1.9, 1.42, 1.9], blurb: 'A round stone pond with reeds. Holds many fish and big fish.' },
  { id: 'bigpond', name: 'Lily Pond 1000L', capacity: 1000, price: 800, kind: 'pond', shape: 'lily', maxFish: 72, scale: [2.2, 1.56, 2.2], blurb: 'A huge pond full of lily pads and flowers. Room for a school of giants.' },
];

export const GEAR = [
  { id: 'filter', name: 'Power Filter', price: 30, icon: 'filter', blurb: 'Keeps water clean for much longer.', effect: 'Water stays clean 3x longer', toast: 'Water now stays clean 3x longer.' },
  { id: 'heater', name: 'Tank Heater', price: 35, icon: 'heater', blurb: 'Required for tropical fish.', effect: 'Unlocks tropical fish', toast: 'Tropical fish are now available in the Fish tab.' },
  { id: 'airpump', name: 'Air Pump', price: 25, icon: 'bubbles', blurb: 'Adds oxygen and slowly improves dirty water.', effect: 'Water quality recovers over time', toast: 'Water quality now slowly recovers.' },
  { id: 'light', name: 'LED Light', price: 20, icon: 'light', blurb: 'Brightens the tank and speeds up growth.', effect: 'Fish grow 25% faster', toast: 'Fish now grow 25% faster.' },
];

export const FOODS = [
  { id: 'basic', name: 'Goldfish Flakes', price: 8, units: 14, icon: 'food', tone: 'amber', effect: '+55 fullness, +1.2 growth', blurb: 'Everyday flakes. One tub feeds the whole tank 14 times.' },
  { id: 'premium', name: 'Premium Pellets', price: 16, units: 18, icon: 'spark', tone: 'gold', effect: '+70 fullness, +2 growth', blurb: 'Rich pellets for faster growth. Used first when you feed.' },
];

export const STAGE_MULT = { fry: 0.35, juvenile: 0.6, adult: 1.0 };
export const STAGE_NAME = { fry: 'Fry', juvenile: 'Juvenile', adult: 'Adult' };

export const GOALS = [
  { id: 'buyFood', label: 'Buy fish food', tab: 'food' },
  { id: 'feed', label: 'Feed your goldfish', tab: 'feed' },
  { id: 'filter', label: 'Buy a water filter', tab: 'gear' },
  { id: 'breed', label: 'Breed 2 adult goldfish', tab: 'myfish' },
  { id: 'sell', label: 'Sell an adult fish', tab: 'myfish' },
  { id: 'upgrade', label: 'Buy a new tank or pond', tab: 'tanks' },
];

export const NAMES = [
  'Sunny', 'Bubbles', 'Peach', 'Mango', 'Nemo', 'Pearl', 'Ziggy', 'Clementine', 'Splash', 'Goldie',
  'Marigold', 'Tango', 'Pebble', 'Coral', 'Juno', 'Mochi', 'Pip', 'Saffron', 'Dory', 'Kiwi',
  'Honey', 'Comet', 'Opal', 'Rusty', 'Skye', 'Sprout', 'Maple', 'Biscuit', 'Noodle', 'Poppy',
];

export function clamp(v, min, max) { return Math.min(max, Math.max(min, v)); }
export function fmtMoney(v) { return '$' + Math.round(v).toLocaleString('en-US'); }
// Short clock text for hatch timers: 60 -> "1:00", 150 -> "2:30".
export function fmtTime(sec) {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m + ':' + String(r).padStart(2, '0');
}
export function stageOf(growth) {
  if (growth < 25) return 'fry';
  if (growth < 70) return 'juvenile';
  return 'adult';
}
export function stageScale(growth) {
  const g = clamp(growth, 0, 100);
  if (g <= 25) return 0.42 + (g / 25) * 0.26;
  if (g <= 70) return 0.68 + ((g - 25) / 45) * 0.32;
  return 1.0 + ((g - 70) / 30) * 0.05;
}
export function sellValue(fish) {
  const sp = SPECIES[fish.species];
  return Math.max(1, Math.round(sp.adultValue * STAGE_MULT[stageOf(fish.growth)]));
}
export function speciesOf(fish) { return SPECIES[fish.species]; }
