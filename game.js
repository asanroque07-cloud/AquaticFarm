// AquaHaven game logic and UI.
import {
  initScene, addFish, removeFish, clearFish, setTankScale, setTankKind, setTankShape, setGear, setWaterQuality,
  setBreedingEggs, setSelectedFish, spawnFoodParticles, exciteFish, splashWater, resetCamera, setRoomHomes, setRealism,
  focusHome, clearFocus,
} from './scene.js';
import {
  SPECIES, SPECIES_ORDER, TANKS, GEAR, FOODS, GOALS, NAMES, MAX_TANKS, BASE_HOMES, SPACE_PRICES, START_CASH,
  GROW_PER_SEC, GROW_STAGE_MULT, FULL_DECAY, FEED_COOLDOWN, FEED_FULL_LIMIT, FEED_GROWTH, BREED_COOLDOWN,
  BREED_WATER, GROW_WATER, GROW_FULL, BREED_FULL, MIN_RESTOCK_CASH, CLEAN_COOLDOWN, CLEAN_GAIN, RARITY_CLASS,
  OFFLINE_CAP, OFFLINE_GROW_MULT, OFFLINE_WATER_MULT,
  clamp, fmtMoney, fmtTime, stageOf, sellValue, STAGE_NAME,
} from './data.js';
import { unlockMusic, toggleMusic, setMusic, musicWanted, musicVolume, setVolume, onMusicChange } from './audio.js';

const SAVE_KEY = 'aquahaven_save_v2';
const SAVE_VERSION = 3;
const SETTINGS_KEY = 'aquahaven_settings';
const APP_VERSION = { code: 13, name: '1.3.0' };
const UPDATE_TIMEOUT = 4200;

/* ------------------------------------------------------------------ */
/* Icons                                                               */
/* ------------------------------------------------------------------ */
const ICONS = {
  fish: '<path d="M3.5 12c2.8-3.8 6.6-4.8 9.5-4.8 3 0 5 1.9 6 4.8-1 2.9-3 4.8-6 4.8-2.9 0-6.7-1-9.5-4.8z"/><path d="M19 12l2.5-3.5v7L19 12z"/><circle cx="8" cy="11" r=".9" fill="currentColor" stroke="none"/>',
  coin: '<circle cx="12" cy="12" r="9"/><path d="M12 7v10M15 9.2c-.6-.8-1.7-1.2-3-1.2-1.8 0-3 .9-3 2.2 0 3 6 1.5 6 4.4 0 1.3-1.3 2.2-3 2.2-1.4 0-2.6-.5-3.2-1.4"/>',
  droplet: '<path d="M12 3.2s6 6.2 6 10.2A6 6 0 0 1 6 13.4C6 9.4 12 3.2 12 3.2z"/><path d="M9.5 14.5c.3 1.3 1.2 2 2.5 2.2"/>',
  tank: '<rect x="3" y="4" width="18" height="17" rx="2.5"/><path d="M3 9h18"/><path d="M8 15c1.6-2.4 4.4-2.4 6 0"/><path d="M14 15l3-2v4l-3-2z"/>',
  bowl: '<path d="M3.5 11.5h17a8 8 0 0 1-4.1 6.9l.3 1.6H7.3l.3-1.6a8 8 0 0 1-4.1-6.9z"/><path d="M8 8c.8-2 2.5-2.6 3.7-1.6M13 8c.7-1.8 2.3-2.4 3.5-1.5"/><path d="M9.5 20h5"/>',
  filter: '<path d="M4 5h16l-6 7v6l-4 2v-8L4 5z"/><path d="M9.5 9.5h5"/>',
  heater: '<path d="M10 14V5a2 2 0 1 1 4 0v9a4 4 0 1 1-4 0z"/><path d="M12 9v8"/><path d="M17 7h2M17 11h2"/>',
  bubbles: '<circle cx="8" cy="15" r="3"/><circle cx="15.5" cy="9.5" r="2.2"/><circle cx="17.5" cy="16.5" r="1.4"/>',
  light: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
  food: '<path d="M4 12h16l-1.8 7H5.8L4 12z"/><path d="M7.5 8.5c.8-2 2.4-2 3.2-.8M12.8 8.5c.8-2 2.4-2 3.2-.8"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.2a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.2a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3h.1a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.2a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9v.1a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.2a1.7 1.7 0 0 0-1.5 1z"/>',
  check: '<path d="M4.5 12.5l5 5 10-11"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  reset: '<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1"/><path d="M3.5 4v5h5"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none"/>',
  heart: '<path d="M12 20.5S4 15.7 4 9.8A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 8 2.2c0 5.9-8 10.7-8 10.7z"/>',
  trophy: '<path d="M8 4h8v4.5a4 4 0 0 1-8 0V4z"/><path d="M8 5.5H5v1.7A3.3 3.3 0 0 0 8.3 10.5M16 5.5h3v1.7a3.3 3.3 0 0 1-3.3 3.3"/><path d="M12 12.5V17M8.5 20.5h7M10 17h4v3.5h-4z"/>',
  move: '<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.5v.2"/>',
  spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z"/>',
  music: '<path d="M9 18V5l10-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
  musicOff: '<path d="M9 18V5l10-2v11"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/><path d="M3 3l18 18"/>',
  pond: '<ellipse cx="12" cy="14" rx="9" ry="5"/><path d="M5 9.5c2-2 4-2 6 0s4 2 6 0"/><path d="M12 9.5V6M12 6c1.2-1.4 2.8-1.4 3.8-.4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  bag: '<path d="M5 8h14l-1.3 11.2a1.5 1.5 0 0 1-1.5 1.3H7.8a1.5 1.5 0 0 1-1.5-1.3L5 8z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
  download: '<path d="M12 3v12"/><path d="M7 11l5 5 5-5"/><path d="M4 20h16"/>',
};
function icon(name, cls = '') {
  return `<svg class="ico ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.info}</svg>`;
}

/* ------------------------------------------------------------------ */
/* DOM refs                                                            */
/* ------------------------------------------------------------------ */
const $ = (id) => document.getElementById(id);
const els = {};
function cacheEls() {
  [
    'tankCanvas', 'topbar', 'cashValue', 'waterValue', 'waterBar', 'tankLabel', 'spaceValue', 'spaceBar',
    'fishValue', 'feedBtn', 'feedLabel', 'feedSub', 'resetBtn', 'fishCard', 'fishCardClose', 'fishCardAvatar',
    'fishCardSpecies', 'fishCardName', 'fishCardStage', 'fishCardGrowthBar', 'fishCardFedText', 'fishCardFedBar',
    'fishCardValue', 'fishCardSell', 'mobileGoalsBtn', 'mobileGoalCount', 'goalsCard', 'goalsProgress', 'goalsBar',
    'goalsList', 'toasts', 'panelShell', 'tabs', 'panelBody', 'introModal', 'introStartBtn', 'winModal', 'winStats',
    'winContinueBtn', 'confirmModal', 'confirmCancelBtn', 'confirmResetBtn', 'tankStrip',
    'homePop', 'homePopClose', 'homePopIco', 'homePopKind', 'homePopName', 'homePopMeta',
    'homePopView', 'homePopFeed', 'homePopAddFish', 'homePopAddTank', 'homeFocusBar', 'homeFocusName',
    'homeFocusView', 'homeFocusEdit', 'homeFocusBack', 'shopBtn', 'sheetHandle',
    'settingsBtn', 'settingsModal', 'settingsClose', 'settingsDoneBtn', 'realismOptions', 'realismNote',
    'soundToggle', 'soundState', 'volumeRange', 'volumeValue',
    'updateModal', 'updateTitle', 'updateLead', 'updateNotes', 'updateProgress', 'updateBar',
    'updateProgressText', 'updateBtn', 'updateFoot',
  ].forEach((id) => { els[id] = $(id); });
}

/* ------------------------------------------------------------------ */
/* Game state                                                          */
/* ------------------------------------------------------------------ */
let state = null;
let activeTab = 'food';
let selectedFishId = null;
let panelTankId = null;   // home shown in the shop panel (a zoomed shelf home, or the main room home)
let sceneReady = false;

const TABS = [
  { id: 'fish', label: 'Fish', icon: 'fish' },
  { id: 'tanks', label: 'Tanks', icon: 'tank' },
  { id: 'gear', label: 'Gear', icon: 'gear' },
  { id: 'food', label: 'Food', icon: 'food' },
  { id: 'myfish', label: 'My Fish', icon: 'heart' },
];

function uid() { return 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function tankUid() { return 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function pickName(t) {
  const used = new Set();
  for (const tk of (state && state.tanks ? state.tanks : [])) for (const f of tk.fish) used.add(f.name);
  if (t) for (const f of t.fish) used.add(f.name);
  const free = NAMES.filter((n) => !used.has(n));
  if (free.length) return free[Math.floor(Math.random() * free.length)];
  return 'Fish ' + Math.floor(100 + Math.random() * 900);
}
function makeFish(speciesId, opts = {}) {
  return {
    id: opts.id || uid(),
    species: speciesId,
    name: opts.name || pickName(),
    growth: opts.growth ?? 10,
    fullness: opts.fullness ?? 70,
    variant: opts.variant ?? Math.random(),
  };
}
function emptyGear() { return { filter: false, heater: false, airpump: false, light: false }; }
function homeLimit() { return BASE_HOMES + (state ? state.spaceBought || 0 : 0); }

/* Game settings: realism of the 3D view. Sound prefs live in audio.js. */
const DEFAULT_SETTINGS = { realism: 'high' };
const REALISM_NOTE = {
  low: 'Low turns shadows off and uses a simpler picture. Best for older or slower phones.',
  medium: 'Medium keeps soft shadows with a balanced picture. Good for most devices.',
  high: 'High uses soft shadows and the sharpest picture. Pick Low if the game feels slow.',
};
let settings = { ...DEFAULT_SETTINGS };
function loadSettings() {
  try {
    const s = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
    settings = { ...DEFAULT_SETTINGS, realism: s && REALISM_NOTE[s.realism] ? s.realism : 'high' };
  } catch (err) {
    settings = { ...DEFAULT_SETTINGS };
  }
}
function saveSettings() {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (err) { /* storage can be off */ }
}
// Shop pictures: one image per item so players can spot each one at a glance.
// Newer fish and snails use vector pictures; the first ten use photos.
const FISH_SVG_IDS = new Set([
  'comet', 'shubunkin', 'ryukin', 'pearlscale', 'moor', 'lionhead', 'platy', 'molly', 'swordtail', 'danio',
  'cherrybarb', 'rasbora', 'corydoras', 'pleco', 'ram', 'gourami', 'clownloach', 'discus', 'snail', 'nerite',
]);
const SHOP_PIC = {
  fish: (id) => `assets/shop/fish-${id}.${FISH_SVG_IDS.has(id) ? 'svg' : 'jpg'}`,
  tank: (id) => `assets/shop/tank-${id}.jpg`,
  gear: (id) => `assets/shop/gear-${id}.jpg`,
  food: (id) => `assets/shop/food-${id}.jpg`,
  space: 'assets/shop/space.jpg',
};
function itemPic(src, alt) {
  return `<div class="item-icon item-pic"><img src="${src}" alt="${alt}" loading="lazy" decoding="async"></div>`;
}
function makeTank(typeId, opts = {}) {
  const def = TANKS.find((t) => t.id === typeId) || TANKS[0];
  return {
    id: opts.id || tankUid(),
    type: def.id,
    name: opts.name || def.name,
    fish: opts.fish || [],
    water: opts.water ?? 100,
    gear: { ...emptyGear(), ...(opts.gear || {}) },
    breeding: opts.breeding || [],
    breedCooldowns: opts.breedCooldowns || {},
    feedCooldown: opts.feedCooldown || 0,
    cleanCooldown: opts.cleanCooldown || 0,
  };
}
function newGameState() {
  const fish = [
    makeFish('common', { name: 'Sunny', growth: 55, fullness: 70, variant: 0.56 }),
    makeFish('common', { name: 'Bubbles', growth: 55, fullness: 70, variant: 0.44 }),
  ];
  const starter = makeTank('starter', { fish });
  return {
    version: SAVE_VERSION,
    cash: START_CASH,
    food: { basic: 0, premium: 0 },
    tanks: [starter],
    currentTankId: starter.id,
    goals: { buyFood: false, feed: false, filter: false, breed: false, sell: false, upgrade: false },
    stats: { spent: 0, earned: 0, sold: 0, bought: 0, fed: 0, bred: 0 },
    spaceBought: 0,
    introSeen: false,
    goalsCelebrated: false,
    lastSeen: Date.now(),
  };
}

/* Clean one saved fish. */
function cleanFish(f) {
  return {
    id: String(f.id || uid()),
    species: f.species,
    name: String(f.name || 'Fish'),
    growth: clamp(Number(f.growth) || 0, 0, 100),
    fullness: clamp(Number.isFinite(Number(f.fullness)) ? Number(f.fullness) : 70, 0, 100),
    variant: clamp(Number.isFinite(Number(f.variant)) ? Number(f.variant) : 0.5, 0, 1),
  };
}
function cleanBreeding(list) {
  return (Array.isArray(list) ? list : [])
    .filter((b) => b && SPECIES[b.species])
    .map((b) => {
      const sp = SPECIES[b.species];
      const hatch = sp.hatchTime || 60;
      const total = clamp(Number(b.total) || hatch, 1, 600);
      return { id: String(b.id || uid()), species: b.species, remaining: clamp(Number(b.remaining) || 0, 0, total), total, fry: 2 };
    });
}
/* Clean one saved tank instance and drop fish over its limit. */
function cleanTank(raw) {
  const def = TANKS.find((t) => t.id === raw.type) || TANKS[0];
  const fish = (Array.isArray(raw.fish) ? raw.fish : []).filter((f) => f && SPECIES[f.species]).map(cleanFish).slice(0, def.maxFish);
  const water = clamp(Number.isFinite(Number(raw.water)) ? Number(raw.water) : 100, 0, 100);
  return makeTank(def.id, {
    id: String(raw.id || tankUid()),
    name: String(raw.name || def.name).slice(0, 40),
    fish,
    water,
    gear: raw.gear || {},
    breeding: cleanBreeding(raw.breeding),
    breedCooldowns: { ...(raw.breedCooldowns || {}) },
    feedCooldown: Math.max(0, Number(raw.feedCooldown) || 0),
    cleanCooldown: Math.max(0, Number(raw.cleanCooldown) || 0),
  });
}
function nextTankName(typeId, extraCount = 0) {
  const def = TANKS.find((t) => t.id === typeId) || TANKS[0];
  const n = state.tanks.filter((t) => t.type === def.id).length + extraCount;
  return n === 0 ? def.name : `${def.name} ${n + 1}`;
}

function loadState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    if (!s || (s.version !== SAVE_VERSION && s.version !== 2)) return null;
    const base = newGameState();
    const st = {
      ...base,
      version: SAVE_VERSION,
      goals: { ...base.goals, ...(s.goals || {}) },
      stats: { ...base.stats, ...(s.stats || {}) },
      cash: Math.max(0, Number.isFinite(Number(s.cash)) ? Number(s.cash) : START_CASH),
      food: {
        basic: Math.max(0, Math.floor(Number(s.food && s.food.basic) || 0)),
        premium: Math.max(0, Math.floor(Number(s.food && s.food.premium) || 0)),
      },
      introSeen: !!s.introSeen,
      goalsCelebrated: !!s.goalsCelebrated,
      spaceBought: clamp(Math.floor(Number(s.spaceBought) || 0), 0, SPACE_PRICES.length),
      // When you were last in the game. Fish keep growing while you are away.
      lastSeen: Math.min(Date.now(), Math.max(0, Number(s.lastSeen) || Date.now())),
    };
    const saveLimit = Math.max(MAX_TANKS, BASE_HOMES + st.spaceBought);

    if (s.version === 2) {
      // Old save: one active tank type plus a list of owned tank types.
      const owned = (Array.isArray(s.tanks) ? s.tanks : []).filter((id) => TANKS.some((t) => t.id === id));
      if (!owned.includes('starter')) owned.unshift('starter');
      const activeType = owned.includes(s.currentTank) ? s.currentTank : owned[0];
      const list = [];
      for (const type of owned.slice(0, saveLimit)) {
        if (type === activeType) {
          list.push(makeTank(type, { fish: Array.isArray(s.fish) ? s.fish : [], water: s.water, gear: s.gear, breeding: s.breeding, breedCooldowns: s.breedCooldowns, feedCooldown: s.feedCooldown }));
        } else {
          list.push(makeTank(type));
        }
      }
      st.tanks = list.map(cleanTank);
      const curType = st.tanks.find((t) => t.type === activeType) || st.tanks[0];
      st.currentTankId = curType.id;
    } else {
      if (Array.isArray(s.tanks)) {
        st.tanks = s.tanks.filter((t) => t && TANKS.some((d) => d.id === t.type)).slice(0, saveLimit).map(cleanTank);
      }
      const ids = new Set();
      st.tanks = st.tanks.filter((t) => { if (ids.has(t.id)) return false; ids.add(t.id); return true; });
      if (!st.tanks.length) st.tanks = [makeTank('starter')];
      st.currentTankId = st.tanks.some((t) => t.id === s.currentTankId) ? s.currentTankId : st.tanks[0].id;
    }
    return st;
  } catch (err) {
    console.warn('Could not load save:', err);
    return null;
  }
}
function saveState() {
  if (state) state.lastSeen = Date.now();
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (err) { /* storage can be unavailable */ }
}
// Short text for time away: 45 s, 12 min, 2 h 05 min.
function fmtAway(sec) {
  const s = Math.max(0, Math.round(sec));
  if (s < 60) return s + ' s';
  if (s < 3600) return Math.floor(s / 60) + ' min';
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return h + ' h' + (m ? ' ' + m + ' min' : '');
}

/* ------------------------------------------------------------------ */
/* Derived values & rules                                              */
/* ------------------------------------------------------------------ */
function cur() { return state.tanks.find((t) => t.id === state.currentTankId) || state.tanks[0]; }
// The home you edit in the shop panel. A zoomed shelf home is edited in place; the room tank stays the same.
function panelTank() {
  if (panelTankId) {
    const t = state.tanks.find((tk) => tk.id === panelTankId);
    if (t) return t;
  }
  return cur();
}
function tankDefOf(t) { return TANKS.find((x) => x.id === t.type) || TANKS[0]; }
function tankDef() { return tankDefOf(cur()); }
function totalFood() { return state.food.basic + state.food.premium; }
function occupiedSpace(t = cur()) { return t.fish.reduce((a, f) => a + SPECIES[f.species].space, 0); }
function reservedSpace(t = cur()) { return t.breeding.reduce((a, b) => a + b.fry * SPECIES[b.species].space, 0); }
function usedSpace(t = cur()) { return occupiedSpace(t) + reservedSpace(t); }
function pendingFry(t = cur()) { return t.breeding.reduce((a, b) => a + b.fry, 0); }
function freeSpace(t = cur()) { return tankDefOf(t).capacity - usedSpace(t); }
function avgFed(list) {
  if (!list.length) return 0;
  return list.reduce((a, f) => a + f.fullness, 0) / list.length;
}
function totalValue(t = cur()) { return t.fish.reduce((a, f) => a + sellValue(f), 0); }

function fishBuyBlock(sp, tank) {
  const t = tank || panelTank();
  const def = tankDefOf(t);
  if (sp.pondOnly && def.kind !== 'pond') return 'Needs a pond — buy one in Tanks';
  if (sp.temp === 'tropical' && !t.gear.heater) return 'Needs a heater for this home — buy one in Gear';
  if (t.fish.length + pendingFry(t) >= def.maxFish) return `${t.name} is at the ${def.maxFish}-fish limit`;
  if (freeSpace(t) < sp.space) return 'Needs ' + sp.space + ' L — free up ' + Math.max(0, sp.space - freeSpace(t)) + ' L more';
  if (state.cash < sp.price) return 'You need ' + fmtMoney(sp.price - state.cash) + ' more';
  return null;
}

function breedStatus(speciesId, tank) {
  const sp = SPECIES[speciesId];
  const t = tank || panelTank();
  const def = tankDefOf(t);
  const group = t.fish.filter((f) => f.species === speciesId);
  const adults = group.filter((f) => stageOf(f.growth) === 'adult');
  const pending = t.breeding.filter((b) => b.species === speciesId);
  const litterSpace = sp.space * 2; // every fish reserves its full adult space
  if (pending.length) {
    const rem = Math.min(...pending.map((b) => b.remaining));
    return { ok: false, label: 'Eggs ' + fmtTime(rem), reason: 'Eggs are hatching' };
  }
  if (adults.length < 2) return { ok: false, label: 'Breed pair', reason: 'Needs 2 adults' };
  const cd = Math.ceil(t.breedCooldowns[speciesId] || 0);
  if (cd > 0) return { ok: false, label: 'Resting ' + cd + 's', reason: 'Pair needs a short rest' };
  if (t.fish.length + pendingFry(t) + 2 > def.maxFish) return { ok: false, label: 'Breed pair', reason: 'Tank limit is ' + def.maxFish + ' fish' };
  if (freeSpace(t) < litterSpace) return { ok: false, label: 'Breed pair', reason: 'Needs ' + litterSpace + ' L free space' };
  if (t.water < BREED_WATER) return { ok: false, label: 'Breed pair', reason: 'Water too dirty (need ' + BREED_WATER + '%)' };
  if (avgFed(adults) < BREED_FULL) return { ok: false, label: 'Breed pair', reason: 'Adults need food first' };
  return { ok: true, label: 'Breed pair', reason: '' };
}

function feedStatus(t = cur()) {
  const food = totalFood();
  if (!t.fish.length) return { ok: false, label: 'Feed fish', sub: 'No fish' };
  if (food <= 0) return { ok: false, label: 'Feed fish', sub: 'Buy food' };
  if (t.feedCooldown > 0) return { ok: false, label: 'Feed fish', sub: 'Ready in ' + Math.ceil(t.feedCooldown) + 's' };
  if (avgFed(t.fish) >= FEED_FULL_LIMIT) return { ok: false, label: 'Fish are full', sub: food + ' feeds left' };
  return { ok: true, label: 'Feed fish', sub: (state.food.premium > 0 ? 'Premium · ' : '') + food + ' left' };
}

/* ------------------------------------------------------------------ */
/* Toasts & modals                                                     */
/* ------------------------------------------------------------------ */
function showToast(text, tone = 'info') {
  if (!els.toasts) return;
  // Do not stack the same message twice.
  const last = els.toasts.lastElementChild;
  if (last && !last.classList.contains('out') && last.dataset.text === text) return;
  const div = document.createElement('div');
  div.className = 'toast ' + tone;
  div.dataset.text = text;
  const ico = tone === 'good' ? 'check' : tone === 'warn' ? 'info' : 'spark';
  div.innerHTML = `<span class="toast-ico">${icon(ico)}</span><span>${text}</span>`;
  els.toasts.appendChild(div);
  while (els.toasts.children.length > 2) els.toasts.firstElementChild.remove();
  setTimeout(() => {
    div.classList.add('out');
    setTimeout(() => div.remove(), 280);
  }, 3600);
}
function isPaused() {
  return !els.introModal.hidden || !els.winModal.hidden || !els.confirmModal.hidden || !els.settingsModal.hidden;
}
function openModal(el) {
  el.hidden = false;
  closeGoalsCard();
  saveState();
}
function closeModal(el) {
  el.hidden = true;
}
function closeGoalsCard() {
  els.goalsCard.classList.remove('show');
  els.mobileGoalsBtn.setAttribute('aria-expanded', 'false');
}
function toggleGoalsCard() {
  const open = els.goalsCard.classList.toggle('show');
  els.mobileGoalsBtn.setAttribute('aria-expanded', String(open));
}

/* Mobile shop sheet: closed until the player taps Shop */
const mobileQuery = window.matchMedia('(max-width: 900px)');
let sheetOpen = false;
function isMobile() { return mobileQuery.matches; }
function openSheet() {
  if (!isMobile()) return;
  sheetOpen = true;
  els.panelShell.classList.add('is-open');
  els.panelShell.removeAttribute('aria-hidden');
  document.body.classList.add('sheet-open');
  if (els.shopBtn) els.shopBtn.setAttribute('aria-expanded', 'true');
}
function closeSheet() {
  sheetOpen = false;
  els.panelShell.classList.remove('is-open');
  document.body.classList.remove('sheet-open');
  if (isMobile()) els.panelShell.setAttribute('aria-hidden', 'true');
  else els.panelShell.removeAttribute('aria-hidden');
  if (els.shopBtn) els.shopBtn.setAttribute('aria-expanded', 'false');
}
function syncSheet() { closeSheet(); }

/* ------------------------------------------------------------------ */
/* Rendering: tabs, panel, goals, HUD                                  */
/* ------------------------------------------------------------------ */
function setText(el, txt) { if (el && el.textContent !== txt) el.textContent = txt; }

function renderTabs() {
  els.tabs.innerHTML = TABS.map((t) => {
    const on = t.id === activeTab;
    let badge = '';
    if (t.id === 'myfish' && state.tanks.some((tk) => tk.breeding.length)) badge = `<span class="tab-badge">${'!'}</span>`;
    return `<button class="tab ${on ? 'active' : ''}" type="button" role="tab" aria-selected="${on}" data-tab="${t.id}">${icon(t.icon)}<span>${t.label}</span>${badge}</button>`;
  }).join('');
}

function setActiveTab(tab) {
  activeTab = tab;
  closeHomePopover();
  closeGoalsCard();
  renderTabs();
  els.panelBody.scrollTop = 0;
  renderPanel(false);
  openSheet();
}

function heading(title, sub, pill = '') {
  return `<div class="panel-heading"><div><h2>${title}</h2><p>${sub}</p></div>${pill ? `<span class="count-pill">${pill}</span>` : ''}</div>`;
}

function renderPanel(preserveScroll = true) {
  if (!els.panelBody) return;
  const y = els.panelBody.scrollTop;
  let html = '';
  if (activeTab === 'fish') html = renderFishTab();
  else if (activeTab === 'tanks') html = renderTanksTab();
  else if (activeTab === 'gear') html = renderGearTab();
  else if (activeTab === 'food') html = renderFoodTab();
  else html = renderMyFishTab();
  els.panelBody.innerHTML = html;
  els.panelBody.scrollTop = preserveScroll ? y : 0;
}

const FISH_GROUPS = [
  { id: 'cold', title: 'Goldfish & coldwater', sub: 'Hardy fish that need no heater.' },
  { id: 'tropical', title: 'Tropical fish', sub: 'Each home needs a Tank Heater for these fish.' },
  { id: 'crew', title: 'Clean-up crew', sub: 'Snails and janitor fish slow down dirt in their home.' },
];
function speciesGroup(sp) { return sp.cleaner ? 'crew' : sp.temp === 'tropical' ? 'tropical' : 'cold'; }

function fishShopCard(id) {
  const sp = SPECIES[id];
  const block = fishBuyBlock(sp);
  const tag = sp.temp === 'tropical' ? '<span class="tag tropical">Tropical</span>' : '<span class="tag cold">Coldwater</span>';
  const note = block ? `<div class="item-note">${icon('info')}<span>${block}</span></div>` : '';
  const btn = block
    ? `<button class="btn btn-buy btn-item" type="button" disabled>Buy</button>`
    : `<button class="btn btn-buy btn-item" type="button" data-action="buy-fish" data-id="${id}">Buy</button>`;
  const rarity = `<span class="tag ${RARITY_CLASS[sp.rarity] || 'cold'}">${sp.rarity}</span>`;
  const growthChip = sp.growthRate >= 1 ? 'Grows fast' : sp.growthRate >= 0.78 ? 'Grows steady' : 'Grows slow';
  return `<article class="item">
      ${itemPic(SHOP_PIC.fish(id), sp.name)}
      <div class="item-main">
        <div class="item-title"><h3>${sp.name}</h3>${rarity}${tag}</div>
        <p class="item-desc">${sp.blurb}</p>
        <div class="chips">
          <span class="chip">${sp.space} L</span>
          ${sp.pondOnly ? '<span class="chip"><b>Pond only</b></span>' : ''}
          ${sp.cleaner ? `<span class="chip"><b>Cleans water</b></span>` : ''}
          <span class="chip">${growthChip}</span>
          <span class="chip">Eggs hatch in <b>${fmtTime(sp.hatchTime)}</b></span>
          <span class="chip">Adult sells <b>${fmtMoney(sp.adultValue)}</b></span>
        </div>
        ${note}
      </div>
      <div class="item-side"><span class="item-price">${fmtMoney(sp.price)}</span>${btn}</div>
    </article>`;
}

function renderFishTab() {
  const td = panelTank();
  const blocks = FISH_GROUPS.map((grp) => {
    const ids = SPECIES_ORDER.filter((id) => speciesGroup(SPECIES[id]) === grp.id);
    if (!ids.length) return '';
    return `<h3 class="section-title">${grp.title}</h3><p class="section-sub">${grp.sub}</p><div class="item-list">${ids.map(fishShopCard).join('')}</div>`;
  }).join('');
  return heading('Fish for sale', `Pick a fish for ${td.name}. Each fish reserves its full adult space.`, `${td.fish.length}/${tankDefOf(td).maxFish}`) + blocks;
}

function renderTanksTab() {
  const mine = state.tanks.map((t) => {
    const def = tankDefOf(t);
    const inUse = state.currentTankId === t.id;
    const kindIcon = def.kind === 'pond' ? 'pond' : 'tank';
    return `<article class="item ${inUse ? 'is-active' : ''}">
      ${itemPic(SHOP_PIC.tank(t.type), def.name)}
      <div class="item-main">
        <div class="item-title"><h3>${t.name}</h3>${inUse ? '<span class="tag cold">Viewing</span>' : ''}</div>
        <p class="item-desc">${def.blurb}</p>
        <div class="chips">
          <span class="chip">${t.fish.length} / ${def.maxFish} fish</span>
          <span class="chip">${usedSpace(t)} / ${def.capacity} L</span>
          <span class="chip">Water ${Math.round(t.water)}%</span>
        </div>
      </div>
      <div class="item-side">${inUse
        ? `<button class="btn btn-item is-owned" type="button" disabled>${icon('check')}Here</button>`
        : `<button class="btn btn-teal btn-item" type="button" data-action="use-tank" data-id="${t.id}">Switch</button>`}</div>
    </article>`;
  }).join('');

  const limit = homeLimit();
  const full = state.tanks.length >= limit;
  const shop = TANKS.map((t) => {
    const ownedCount = state.tanks.filter((x) => x.type === t.id).length;
    const freeStarter = t.price === 0;
    const missing = t.price - state.cash;
    const kindIcon = t.kind === 'pond' ? 'pond' : 'tank';
    const tag = t.kind === 'pond' ? '<span class="tag cold">Pond</span>' : '<span class="tag cold">Tank</span>';
    let note = '';
    let btn = '';
    if (ownedCount > 0) {
      note = `<div class="item-note">${icon('info')}<span>You own ${ownedCount} of these. You can buy another copy.</span></div>`;
    }
    if (freeStarter && ownedCount > 0) {
      btn = `<button class="btn btn-item is-owned" type="button" disabled>${icon('check')}Owned</button>`;
    } else if (full && !(freeStarter && ownedCount === 0)) {
      note = `<div class="item-note">${icon('info')}<span>You own the maximum of ${limit} homes. Buy more room space below.</span></div>`;
      btn = `<button class="btn btn-buy btn-item" type="button" disabled>Buy</button>`;
    } else if (missing > 0) {
      note = `<div class="item-note">${icon('info')}<span>You need ${fmtMoney(missing)} more</span></div>`;
      btn = `<button class="btn btn-buy btn-item" type="button" disabled>Buy</button>`;
    } else {
      btn = `<button class="btn btn-buy btn-item" type="button" data-action="buy-tank" data-id="${t.id}">Buy</button>`;
    }
    return `<article class="item">
      ${itemPic(SHOP_PIC.tank(t.id), t.name)}
      <div class="item-main">
        <div class="item-title"><h3>${t.name}</h3>${tag}</div>
        <p class="item-desc">${t.blurb}</p>
        <div class="chips">
          <span class="chip">${t.capacity} L</span>
          <span class="chip">Up to ${t.maxFish} fish</span>
          ${t.kind === 'pond' ? '<span class="chip"><b>Fits big fish</b></span>' : `<span class="chip">Fits ${Math.floor(t.capacity / SPECIES.common.space)} goldfish</span>`}
        </div>
        ${note}
      </div>
      <div class="item-side"><span class="item-price">${freeStarter && ownedCount === 0 ? 'Free' : fmtMoney(t.price)}</span>${btn}</div>
    </article>`;
  }).join('');

  const spaceList = SPACE_PRICES.map((price, i) => {
    const owned = i < state.spaceBought;
    const isNext = i === state.spaceBought;
    const spotNo = BASE_HOMES + i + 1;
    const missing = price - state.cash;
    let note = '';
    let btn = '';
    if (owned) {
      btn = `<button class="btn btn-item is-owned" type="button" disabled>${icon('check')}Owned</button>`;
    } else if (!isNext) {
      note = `<div class="item-note">${icon('info')}<span>Buy the earlier room space first.</span></div>`;
      btn = `<button class="btn btn-buy btn-item" type="button" disabled>Buy</button>`;
    } else if (missing > 0) {
      note = `<div class="item-note">${icon('info')}<span>You need ${fmtMoney(missing)} more</span></div>`;
      btn = `<button class="btn btn-buy btn-item" type="button" disabled>Buy</button>`;
    } else {
      btn = `<button class="btn btn-buy btn-item" type="button" data-action="buy-space">Buy</button>`;
    }
    return `<article class="item ${owned ? 'is-active' : ''}">
      ${itemPic(SHOP_PIC.space, 'Room shelf spot')}
      <div class="item-main">
        <div class="item-title"><h3>Room shelf spot ${spotNo}</h3>${owned ? '<span class="tag cold">Owned</span>' : ''}</div>
        <p class="item-desc">One more space in your room for a new tank or pond.</p>
        <div class="chips"><span class="chip">Home limit <b>${spotNo}</b></span></div>
        ${note}
      </div>
      <div class="item-side"><span class="item-price ${owned ? 'is-owned' : ''}">${owned ? 'Owned' : fmtMoney(price)}</span>${btn}</div>
    </article>`;
  }).join('');

  return heading('Tanks & ponds', 'Own many homes. Each tank and pond keeps its own fish, water, and gear. Ponds hold more fish and big fish.', `${state.tanks.length}/${limit}`)
    + `<h3 class="section-title">Your homes</h3><div class="item-list">${mine}</div>`
    + `<h3 class="section-title">Buy a new home</h3><div class="item-list">${shop}</div>`
    + `<div class="shop-divider" role="separator"><span>Buy more space</span></div>`
    + `<h3 class="section-title">Room space</h3><p class="section-sub">Buy more space in your room to put another tank or pond. Each spot raises your home limit by 1.</p><div class="item-list">${spaceList}</div>`;
}

function renderGearTab() {
  const t = panelTank();
  const items = GEAR.map((g) => {
    const owned = !!t.gear[g.id];
    const missing = g.price - state.cash;
    const note = !owned && missing > 0 ? `<div class="item-note">${icon('info')}<span>You need ${fmtMoney(missing)} more</span></div>` : '';
    const btn = owned
      ? `<button class="btn btn-item is-owned" type="button" disabled>${icon('check')}Owned</button>`
      : missing > 0
        ? `<button class="btn btn-buy btn-item" type="button" disabled>Buy</button>`
        : `<button class="btn btn-buy btn-item" type="button" data-action="buy-gear" data-id="${g.id}">Buy</button>`;
    return `<article class="item ${owned ? 'is-active' : ''}">
      ${itemPic(SHOP_PIC.gear(g.id), g.name)}
      <div class="item-main">
        <div class="item-title"><h3>${g.name}</h3>${owned ? '<span class="tag cold">Installed</span>' : ''}</div>
        <p class="item-desc">${g.blurb}</p>
        <div class="chips"><span class="chip">${g.effect}</span></div>
        ${note}
      </div>
      <div class="item-side"><span class="item-price ${owned ? 'is-owned' : ''}">${owned ? 'Owned' : fmtMoney(g.price)}</span>${btn}</div>
    </article>`;
  }).join('');
  return heading('Equipment', `Gear for ${t.name}. Each home needs its own gear to keep fish healthy and unlock new fish.`, t.name) + `<div class="item-list">${items}</div>`;
}

function renderFoodTab() {
  const items = FOODS.map((f) => {
    const missing = f.price - state.cash;
    const note = missing > 0 ? `<div class="item-note">${icon('info')}<span>You need ${fmtMoney(missing)} more</span></div>` : '';
    const btn = missing > 0
      ? `<button class="btn btn-buy btn-item" type="button" disabled>Buy</button>`
      : `<button class="btn btn-buy btn-item" type="button" data-action="buy-food" data-id="${f.id}">Buy</button>`;
    return `<article class="item">
      ${itemPic(SHOP_PIC.food(f.id), f.name)}
      <div class="item-main">
        <div class="item-title"><h3>${f.name}</h3><span class="tag cold">${f.units} feeds</span></div>
        <p class="item-desc">${f.blurb}</p>
        <div class="chips"><span class="chip">${f.effect}</span></div>
        ${note}
      </div>
      <div class="item-side"><span class="item-price">${fmtMoney(f.price)}</span>${btn}</div>
    </article>`;
  }).join('');
  const stock = `<div class="summary-grid">
    <div class="summary"><span>Flakes in stock</span><strong>${state.food.basic} feeds</strong></div>
    <div class="summary"><span>Premium in stock</span><strong>${state.food.premium} feeds</strong></div>
  </div>`;
  return heading('Fish food', 'Well-fed fish grow faster. Premium pellets are used first when you feed.', totalFood() + ' feeds') + stock + `<div class="item-list">${items}</div>`;
}

function renderMyFishTab() {
  const t = panelTank();
  const def = tankDefOf(t);
  const summary = `<div class="summary-grid">
    <div class="summary"><span>Fish in home</span><strong>${t.fish.length} / ${def.maxFish}</strong></div>
    <div class="summary"><span>Space used</span><strong>${usedSpace(t)} / ${def.capacity} L</strong></div>
    <div class="summary"><span>Fish value</span><strong class="gold">${fmtMoney(totalValue(t))}</strong></div>
  </div>`;

  const banner = t.breeding.length
    ? `<div class="breeding-banner">
        <div class="breeding-title">${icon('heart')}<span>Nursery — fry on the way</span></div>
        ${t.breeding.map((b) => `<div class="breeding-chip"><span>${SPECIES[b.species].name}</span><span>· ${b.fry} eggs</span><span class="timer-pill" data-live="timer-${b.id}">${fmtTime(b.remaining)}</span></div>`).join('')}
      </div>`
    : '';

  let groups = '';
  for (const sid of SPECIES_ORDER) {
    const group = t.fish.filter((f) => f.species === sid).sort((a, b) => b.growth - a.growth);
    if (!group.length) continue;
    const sp = SPECIES[sid];
    const status = breedStatus(sid, t);
    const adults = group.filter((f) => stageOf(f.growth) === 'adult').length;
    const rows = group.map((f) => {
      const st = stageOf(f.growth);
      return `<div class="fish-row ${selectedFishId === f.id ? 'is-selected' : ''}" data-action="select-fish" data-id="${f.id}">
        <div class="fish-avatar tone-${sp.tone}">${icon('fish')}</div>
        <div class="fish-info">
          <div class="fish-name"><strong>${f.name}</strong><span class="stage-badge ${st}" data-live="stage-${f.id}">${STAGE_NAME[st]}</span></div>
          <div class="meter row-meter"><i data-live="bar-${f.id}" style="width:${clamp(f.growth, 0, 100)}%"></i></div>
          <div class="fish-meta" data-live="meta-${f.id}">${Math.round(f.growth)}% grown · Fed ${Math.round(f.fullness)}%</div>
        </div>
        <div class="fish-sale"><strong data-live="value-${f.id}">${fmtMoney(sellValue(f))}</strong><button class="btn btn-sell btn-sm" type="button" data-action="sell-fish" data-id="${f.id}">Sell</button></div>
      </div>`;
    }).join('');
    groups += `<section class="fish-group">
      <div class="group-head">
        <div class="group-title">
          <div class="group-icon tone-${sp.tone}">${icon('fish')}</div>
          <div><h3>${sp.name}</h3><small>${group.length} in tank · ${adults} adult${adults === 1 ? '' : 's'}</small></div>
        </div>
        <div class="breed-wrap">
          <button class="btn btn-soft btn-item" type="button" data-action="breed" data-id="${sid}" data-breed-species="${sid}" ${status.ok ? '' : 'disabled'}>${icon('heart')}<span data-breed-label>${status.label}</span></button>
          <div class="breed-reason" data-breed-reason ${status.reason ? '' : 'hidden'}>${status.reason}</div>
        </div>
      </div>
      ${rows}
    </section>`;
  }

  const empty = `<div class="empty">
    <div class="big-ico">${icon('fish')}</div>
    <h3>${t.name} is empty</h3>
    <p>Visit the Fish tab to add a new fish to ${t.name}.</p>
    <button class="btn btn-buy" type="button" data-action="goto-tab" data-tab="fish">Browse fish</button>
  </div>`;

  const cleanCd = Math.ceil(t.cleanCooldown || 0);
  const cleanNote = t.water < 70
    ? 'The tank looks dirty. Algae grows on the glass and waste settles on the sand.'
    : 'Dirty tanks grow algae on the glass and waste on the sand. Clean the tank to raise water quality.';
  const care = `<div class="care-row">
    <div class="care-copy">${icon('droplet')}<div><strong>Tank care</strong><span>${cleanNote}</span></div></div>
    <button class="btn btn-teal btn-sm" type="button" data-action="clean-tank" ${cleanCd > 0 ? 'disabled' : ''}>${cleanCd > 0 ? 'Cleaning ' + cleanCd + 's' : 'Clean tank'}</button>
  </div>`;

  const tip = `<div class="tip-row">${icon('info')}<span>Fish grow when water quality is ${GROW_WATER}%+ and Fed is ${GROW_FULL}%+. Fry grow fast. Adults grow slowly and are the only fish that can breed. Breed when water is ${BREED_WATER}%+, the pair is well fed, and there is room for 2 eggs at adult size. Eggs hatch in 1 minute. Rare fish take longer. Food, water, and eggs work in all your homes at the same time. Fish also keep growing and eggs keep hatching while the game is closed.</span></div>`;

  return heading('My fish', `Feed adults, breed pairs, and sell fish in ${t.name}.`, `${t.fish.length}/${def.maxFish}`)
    + summary + care + banner + (t.fish.length ? groups : empty) + tip;
}

/* Settings for see-through "Fish at 55%" fast bars are handled live. */
function refreshLivePanel() {
  if (activeTab !== 'myfish') return;
  const t = panelTank();
  for (const f of t.fish) {
    const st = stageOf(f.growth);
    const stageEl = els.panelBody.querySelector(`[data-live="stage-${f.id}"]`);
    if (stageEl) { setText(stageEl, STAGE_NAME[st]); stageEl.className = 'stage-badge ' + st; }
    const bar = els.panelBody.querySelector(`[data-live="bar-${f.id}"]`);
    if (bar) bar.style.width = `${clamp(f.growth, 0, 100)}%`;
    const meta = els.panelBody.querySelector(`[data-live="meta-${f.id}"]`);
    if (meta) setText(meta, `${Math.round(f.growth)}% grown · Fed ${Math.round(f.fullness)}%`);
    const val = els.panelBody.querySelector(`[data-live="value-${f.id}"]`);
    if (val) setText(val, fmtMoney(sellValue(f)));
  }
  for (const b of t.breeding) {
    const el = els.panelBody.querySelector(`[data-live="timer-${b.id}"]`);
    if (el) setText(el, fmtTime(b.remaining));
  }
  const cleanBtn = els.panelBody.querySelector('[data-action="clean-tank"]');
  if (cleanBtn) {
    const cd = Math.ceil(t.cleanCooldown || 0);
    cleanBtn.disabled = cd > 0;
    setText(cleanBtn, cd > 0 ? 'Cleaning ' + cd + 's' : 'Clean tank');
  }
  for (const btn of els.panelBody.querySelectorAll('[data-breed-species]')) {
    const sid = btn.dataset.breedSpecies;
    const status = breedStatus(sid, t);
    btn.disabled = !status.ok;
    const label = btn.querySelector('[data-breed-label]');
    if (label) setText(label, status.label);
    const wrap = btn.closest('.breed-wrap');
    const reason = wrap ? wrap.querySelector('[data-breed-reason]') : null;
    if (reason) {
      if (status.reason) { reason.hidden = false; setText(reason, status.reason); }
      else { reason.hidden = true; setText(reason, ''); }
    }
  }
}

function updateHUD() {
  if (!state) return;
  const st = feedStatus();
  // Top bar
  const t = cur();
  const td = tankDefOf(t);
  setText(els.cashValue, fmtMoney(state.cash));
  const wq = Math.round(t.water);
  setText(els.waterValue, wq + '%');
  els.waterBar.style.width = clamp(t.water, 0, 100) + '%';
  els.waterBar.className = wq >= BREED_WATER ? '' : wq >= GROW_WATER ? 'warn' : 'bad';
  const used = usedSpace(t);
  setText(els.tankLabel, t.name);
  setText(els.spaceValue, `${used} / ${td.capacity} L`);
  els.spaceBar.style.width = clamp((used / td.capacity) * 100, 0, 100) + '%';
  els.spaceBar.className = used >= td.capacity ? 'warn' : 'teal';
  setText(els.fishValue, `${t.fish.length} / ${td.maxFish}`);

  // Feed button
  setText(els.feedLabel, st.label);
  setText(els.feedSub, st.sub);
  els.feedBtn.classList.toggle('is-ready', st.ok);
  els.feedBtn.setAttribute('aria-label', st.ok ? `Feed fish. ${st.sub}` : `${st.label}. ${st.sub}`);

  updateSelectedCard();
}

function renderHUD() {
  updateHUD();
}

function renderGoals() {
  if (!state) return;
  const done = GOALS.filter((g) => state.goals[g.id]).length;
  setText(els.goalsProgress, `${done} / ${GOALS.length}`);
  els.goalsBar.style.width = `${(done / GOALS.length) * 100}%`;
  setText(els.mobileGoalCount, `${done}/${GOALS.length}`);
  els.mobileGoalsBtn.setAttribute('aria-label', `Starter goals: ${done} of ${GOALS.length} complete. Tap to ${els.goalsCard.classList.contains('show') ? 'hide' : 'show'}.`);
  els.goalsList.innerHTML = GOALS.map((g) => `<button class="goal ${state.goals[g.id] ? 'done' : ''}" type="button" data-goal="${g.id}" aria-pressed="${!!state.goals[g.id]}">
    <span class="goal-check">${icon('check')}</span><span>${g.label}</span><span class="goal-go">${icon('arrow')}</span>
  </button>`).join('');
  els.goalsCard.classList.toggle('complete', done === GOALS.length);
}

/* Selected fish card + highlight */
function syncRowSelection() {
  for (const row of els.panelBody.querySelectorAll('.fish-row')) {
    row.classList.toggle('is-selected', row.dataset.id === selectedFishId);
  }
}
function updateSelectedCard() {
  const f = selectedFishId ? panelTank().fish.find((x) => x.id === selectedFishId) : null;
  if (!f) {
    selectedFishId = null;
    if (!els.fishCard.hidden) els.fishCard.hidden = true;
    return;
  }
  const sp = SPECIES[f.species];
  const st = stageOf(f.growth);
  els.fishCard.hidden = false;
  setText(els.fishCardSpecies, sp.name);
  setText(els.fishCardName, f.name);
  els.fishCardAvatar.className = 'fish-avatar tone-' + sp.tone;
  setText(els.fishCardStage, `${STAGE_NAME[st]} · ${Math.round(f.growth)}%`);
  els.fishCardGrowthBar.style.width = clamp(f.growth, 0, 100) + '%';
  setText(els.fishCardFedText, Math.round(f.fullness) + '%');
  els.fishCardFedBar.style.width = clamp(f.fullness, 0, 100) + '%';
  setText(els.fishCardValue, fmtMoney(sellValue(f)));
  const sellBtn = els.fishCardSell;
  sellBtn.textContent = `Sell for ${fmtMoney(sellValue(f))}`;
}
function selectFish(id) {
  const t = panelTank();
  if (!t.fish.some((f) => f.id === id)) return;
  selectedFishId = id;
  setSelectedFish(t.id === state.currentTankId ? id : null);
  updateSelectedCard();
  syncRowSelection();
}
function deselectFish() {
  selectedFishId = null;
  setSelectedFish(null);
  updateSelectedCard();
  syncRowSelection();
}

/* ------------------------------------------------------------------ */
/* Commit & celebration                                                */
/* ------------------------------------------------------------------ */
function commit(opts = {}) {
  const { panel = true, goals = true } = opts;
  renderHUD();
  if (panel) renderPanel(true);
  if (goals) renderGoals();
  updateSelectedCard();
  renderTankStrip();
  syncRoomHomes();
  refreshHomePopover();
  saveState();
  maybeCelebrate();
}
function maybeCelebrate() {
  if (state.goalsCelebrated) return;
  if (!GOALS.every((g) => state.goals[g.id])) return;
  state.goalsCelebrated = true;
  state.cash += 25;
  state.stats.earned += 25;
  saveState();
  els.winStats.innerHTML = `<div class="summary"><span>Fish sold</span><strong>${state.stats.sold}</strong></div>
    <div class="summary"><span>Fry bred</span><strong>${state.stats.bred}</strong></div>
    <div class="summary"><span>Total earned</span><strong>${fmtMoney(state.stats.earned)}</strong></div>`;
  renderHUD();
  openModal(els.winModal);
}

/* ------------------------------------------------------------------ */
/* Actions                                                             */
/* ------------------------------------------------------------------ */
function buyFish(id) {
  const sp = SPECIES[id];
  if (!sp) return;
  const t = panelTank();
  const block = fishBuyBlock(sp, t);
  if (block) { showToast(block, 'warn'); return; }
  state.cash -= sp.price;
  state.stats.spent += sp.price;
  state.stats.bought++;
  const fish = makeFish(id, { growth: 8, fullness: 65 });
  fish._runtimeStage = stageOf(fish.growth);
  t.fish.push(fish);
  const inRoom = t.id === state.currentTankId;
  if (sceneReady && inRoom) addFish(fish, { spawn: true });
  selectedFishId = fish.id;
  setSelectedFish(inRoom ? fish.id : null);
  showToast(`${fish.name} the ${sp.name} joined ${t.name}!`, 'good');
  commit();
}

function buyTank(typeId) {
  const def = TANKS.find((x) => x.id === typeId);
  if (!def) return;
  if (state.tanks.length >= homeLimit()) { showToast(`You can own up to ${homeLimit()} homes. Buy more room space in Tanks.`, 'warn'); return; }
  if (def.price === 0 && state.tanks.some((t) => t.type === def.id)) { showToast('You already have the free starter tank.', 'info'); return; }
  if (state.cash < def.price) { showToast(`You need ${fmtMoney(def.price - state.cash)} more for the ${def.name}.`, 'warn'); return; }
  state.cash -= def.price;
  state.stats.spent += def.price;
  const name = nextTankName(def.id);
  const tank = makeTank(def.id, { name });
  state.tanks.push(tank);
  state.currentTankId = tank.id;
  state.goals.upgrade = true;
  showCurrentTank();
  const msg = def.kind === 'pond'
    ? `${name} is yours! It is ready for fish. Ponds hold more fish and big fish.`
    : `${name} is yours! It is ready for fish.`;
  showToast(msg, 'good');
  commit();
}

function buySpace() {
  const i = state.spaceBought || 0;
  if (i >= SPACE_PRICES.length) { showToast('Your room is full. You already own all the room space.', 'info'); return; }
  const price = SPACE_PRICES[i];
  if (state.cash < price) { showToast(`You need ${fmtMoney(price - state.cash)} more for room space.`, 'warn'); return; }
  state.cash -= price;
  state.stats.spent += price;
  state.spaceBought = i + 1;
  showToast(`Room space bought! You can now own up to ${homeLimit()} homes.`, 'good');
  commit();
}

function switchTank(id) {
  if (!state.tanks.some((t) => t.id === id) || state.currentTankId === id) return;
  panelTankId = null;
  clearHomeFocus();
  state.currentTankId = id;
  const t = cur();
  showCurrentTank();
  showToast(`Now viewing ${t.name}.`, 'info');
  commit();
}

function buyGear(id) {
  const g = GEAR.find((x) => x.id === id);
  const t = panelTank();
  if (!g || t.gear[id]) return;
  if (state.cash < g.price) { showToast(`You need ${fmtMoney(g.price - state.cash)} more for the ${g.name}.`, 'warn'); return; }
  state.cash -= g.price;
  state.stats.spent += g.price;
  t.gear[id] = true;
  if (id === 'filter') { state.goals.filter = true; t.water = Math.min(100, t.water + 8); }
  if (id === 'airpump') t.water = Math.min(100, t.water + 6);
  if (t.id === state.currentTankId) applyGearVisuals();
  showToast(`${g.name} installed in ${t.name}. ${g.toast}`, 'good');
  commit();
}

function buyFood(id) {
  const f = FOODS.find((x) => x.id === id);
  if (!f) return;
  if (state.cash < f.price) { showToast(`You need ${fmtMoney(f.price - state.cash)} more for ${f.name}.`, 'warn'); return; }
  state.cash -= f.price;
  state.stats.spent += f.price;
  state.food[id] += f.units;
  state.goals.buyFood = true;
  showToast(`${f.units} feeds of ${f.name} added to the pantry.`, 'good');
  commit();
}

function feedTank(tankArg) {
  // Ignore a click event if the button passes one; use the current tank instead.
  const t = tankArg && tankArg.fish ? tankArg : cur();
  const status = feedStatus(t);
  if (!status.ok) {
    if (status.sub === 'Buy food') {
      setActiveTab('food');
      showToast('No food in the pantry. Buy fish food here, then tap Feed fish.', 'warn');
    }
    else if (status.sub === 'No fish') showToast(`Add a fish to ${t.name} before you feed it.`, 'warn');
    else if (status.label === 'Fish are full') showToast(`The fish in ${t.name} are full. Wait a little before feeding again.`, 'info');
    else showToast(status.sub, 'info');
    return;
  }
  const premium = state.food.premium > 0;
  if (premium) state.food.premium -= 1; else state.food.basic -= 1;
  const raise = premium ? 70 : 55;
  const boost = FEED_GROWTH[premium ? 'premium' : 'basic'];
  for (const f of t.fish) {
    f.fullness = Math.min(100, f.fullness + raise);
    if (f.growth < 100) f.growth = Math.min(100, f.growth + boost);
  }
  const waste = Math.min(25, 1.3 * t.fish.length);
  t.water = Math.max(0, t.water - waste);
  t.feedCooldown = FEED_COOLDOWN;
  state.goals.feed = true;
  state.stats.fed++;
  if (t === cur()) {
    spawnFoodParticles();
    exciteFish(4);
  }
  checkMaturedAfterFeed(t);
  const n = t.fish.length;
  const extra = state.tanks.length > 1 ? ' Other homes wait for their own feeding.' : '';
  showToast(`${n} fish in ${t.name} fed with ${premium ? 'premium pellets' : 'flakes'}. Growth +${boost} each.${extra}`, 'good');
  commit();
}

function doWaterChange() {
  const t = panelTank();
  const cd = Math.ceil(t.cleanCooldown || 0);
  if (cd > 0) { showToast(`Water change is ready in ${cd}s.`, 'info'); return; }
  if (t.water >= 99) { showToast(`${t.name} is already clean.`, 'info'); return; }
  const before = t.water;
  t.water = Math.min(100, t.water + CLEAN_GAIN);
  t.cleanCooldown = CLEAN_COOLDOWN;
  if (sceneReady && t.id === state.currentTankId) { setWaterQuality(t.water); splashWater(); }
  showToast(`Water change done in ${t.name}. Water quality +${Math.round(t.water - before)}%.`, 'good');
  commit();
}

function checkMaturedAfterFeed(tank = cur()) {
  for (const f of tank.fish) {
    const nowStage = stageOf(f.growth);
    const prev = f._runtimeStage || nowStage;
    if (nowStage !== prev) {
      f._runtimeStage = nowStage;
      if (nowStage === 'adult') {
        showToast(`${f.name} is now an adult! Worth ${fmtMoney(SPECIES[f.species].adultValue)} at market.`, 'good');
      }
    }
  }
}

function breedSpecies(sid) {
  const sp = SPECIES[sid];
  if (!sp) return;
  const status = breedStatus(sid);
  if (!status.ok) {
    showToast(status.reason || 'This pair is not ready to breed yet.', 'warn');
    return;
  }
  const t = panelTank();
  const adults = t.fish.filter((f) => f.species === sid && stageOf(f.growth) === 'adult');
  for (const f of adults) f.fullness = Math.max(15, f.fullness - 18);
  const hatch = sp.hatchTime || 60;
  t.breeding.push({ id: 'b' + uid(), species: sid, remaining: hatch, total: hatch, fry: 2 });
  state.goals.breed = true;
  if (sceneReady && t.id === state.currentTankId) syncEggs();
  showToast(`A pair of ${sp.name} laid eggs in ${t.name}. 2 fry hatch in ${fmtTime(hatch)}.`, 'good');
  commit();
}

function finishBreeding(tank, id) {
  const idx = tank.breeding.findIndex((b) => b.id === id);
  if (idx < 0) return;
  const b = tank.breeding[idx];
  tank.breeding.splice(idx, 1);
  const sp = SPECIES[b.species];
  const def = tankDefOf(tank);
  const isCur = tank.id === state.currentTankId;
  const names = [];
  for (let i = 0; i < b.fry; i++) {
    if (tank.fish.length >= def.maxFish) break;
    const baby = makeFish(b.species, { growth: 8, fullness: 80 });
    baby._runtimeStage = stageOf(baby.growth);
    tank.fish.push(baby);
    if (isCur && sceneReady && !offlineSim) addFish(baby, { spawn: true, nearEggs: true });
    names.push(baby.name);
  }
  tank.breedCooldowns[b.species] = BREED_COOLDOWN;
  state.stats.bred += names.length;
  if (offlineSim) return; // Quiet hatches while you are away; a summary shows when you return.
  if (isCur && sceneReady) syncEggs();
  if (names.length) showToast(`${names.join(' and ')} — ${names.length} new ${sp.name} fry hatched in ${tank.name}!`, 'good');
  else showToast(`${tank.name} is full, so the fry could not stay. Sell some fish first.`, 'warn');
  syncRoomHomes();
  saveState();
  renderHUD();
}

function sellFish(id) {
  const t = panelTank();
  const idx = t.fish.findIndex((f) => f.id === id);
  if (idx < 0) return;
  const f = t.fish[idx];
  const sp = SPECIES[f.species];
  const st = stageOf(f.growth);
  const price = sellValue(f);
  t.fish.splice(idx, 1);
  state.cash += price;
  state.stats.earned += price;
  state.stats.sold++;
  if (st === 'adult') state.goals.sell = true;
  if (sceneReady) removeFish(id);
  if (selectedFishId === id) { selectedFishId = null; setSelectedFish(null); updateSelectedCard(); }
  const hint = st === 'adult' ? ' Adult price!' : st === 'juvenile' ? ' Raise fish to adult for the best price.' : ' Adults sell for much more.';
  showToast(`Sold ${f.name} for ${fmtMoney(price)}.${hint}`, 'good');
  const allEmpty = state.tanks.every((tk) => tk.fish.length === 0 && tk.breeding.length === 0);
  if (allEmpty && state.cash < MIN_RESTOCK_CASH) {
    state.cash = MIN_RESTOCK_CASH;
    showToast('The aquarium club sent a small restock grant. Welcome back!', 'info');
  }
  commit();
}

function handleGoal(goalId) {
  const g = GOALS.find((x) => x.id === goalId);
  if (!g) return;
  if (state.goals[g.id]) { setActiveTab(g.tab === 'feed' ? 'food' : g.tab); return; }
  if (g.id === 'feed') {
    const st = feedStatus();
    if (st.ok) { closeGoalsCard(); feedTank(); return; }
    if (totalFood() <= 0) {
      setActiveTab('food');
      showToast('Buy food first, then feed your fish.', 'warn');
    } else if (st.label === 'Fish are full') {
      closeGoalsCard();
      showToast('Your fish are full. Wait a little, then feed them again.', 'info');
    } else {
      closeGoalsCard();
      showToast(st.sub, 'info');
    }
    return;
  }
  setActiveTab(g.tab);
}

/* ------------------------------------------------------------------ */
/* Scene bridges                                                       */
/* ------------------------------------------------------------------ */
function applyTankVisuals() {
  const def = tankDef();
  if (!sceneReady) return;
  setTankScale(def.scale[0], def.scale[1], def.scale[2]);
  setTankKind(def.kind || 'tank');
  setTankShape(def.shape || 'rimless');
}
function applyGearVisuals() {
  if (sceneReady) setGear(cur().gear);
}
function syncEggs() {
  if (sceneReady) setBreedingEggs(cur().breeding.length > 0);
}
/* Put the current home on screen: its fish, tank or pond, gear, and water. */
function showCurrentTank() {
  const t = cur();
  clearHomeFocus();
  selectedFishId = null;
  if (sceneReady) { setSelectedFish(null); clearFish(); }
  for (const f of t.fish) {
    f._runtimeStage = stageOf(f.growth);
    if (sceneReady) addFish(f, { spawn: false });
  }
  applyTankVisuals();
  applyGearVisuals();
  if (sceneReady) { setWaterQuality(t.water); syncEggs(); resetCamera(); }
  syncRoomHomes();
}

/* Other homes shown on the room rack: ["Garden Pond 600L", ...] */
const TONE_HEX = {
  orange: 0xff9a4d, gold: 0xffd166, violet: 0xa98cff, cyan: 0x62d9ff,
  sky: 0x45b8ff, pink: 0xff7ab5, teal: 0x37d6c4, amber: 0xffc56d,
  red: 0xff6b6b, blue: 0x5b8cff, green: 0x58d68d, silver: 0xc7d3da, slate: 0x8fa3b5,
};
function syncRoomHomes() {
  if (!sceneReady || !state) return;
  const homes = state.tanks
    .filter((t) => t.id !== state.currentTankId)
    .map((t) => ({
      id: t.id,
      kind: tankDefOf(t).kind,
      shape: tankDefOf(t).shape,
      size: tankDefOf(t).scale[0],
      water: t.water,
      fishColors: t.fish.slice(0, 6).map((f) => TONE_HEX[SPECIES[f.species].tone] || 0xffb16a),
    }));
  setRoomHomes(homes);
}

/* ------------------------------------------------------------------ */
/* Simulation                                                          */
/* ------------------------------------------------------------------ */
// Every home runs at the same time: fish grow, water changes, and fry hatch
// even while you look at another tank or pond, and while the game is closed.
let offlineSim = false;
function simulate(dt, offline = false) {
  let panelDirty = false;
  const waterMult = offline ? OFFLINE_WATER_MULT : 1;   // water gets dirty slower when you are away
  const growMult = offline ? OFFLINE_GROW_MULT : 1;     // fish grow slower when you are away
  for (const tank of state.tanks) {
    const def = tankDefOf(tank);
    const isCur = tank.id === state.currentTankId;

    // Water quality (ponds settle a little slower)
    const cap = def.capacity;
    const load = (0.035 + 0.018 * tank.fish.length) * (def.kind === 'pond' ? 0.7 : 1);
    let delta = -load * (tank.gear.filter ? 0.32 : 1) * Math.sqrt(60 / cap) * waterMult;
    if (tank.gear.airpump) delta += (tank.water < 50 ? 0.55 : 0.16) * waterMult;
    if (tank.gear.filter && tank.water < 55) delta += 0.10 * waterMult;
    // Clean-up crew: snails and janitor fish eat algae and scraps, so water stays clean longer.
    let cleaner = 0;
    for (const f of tank.fish) cleaner += SPECIES[f.species].cleaner || 0;
    if (cleaner > 0) delta += Math.min(1.6, cleaner) * 0.045 * waterMult;
    // While you are away the water gets dirty, but it never drains a tank completely.
    tank.water = clamp(tank.water + delta * dt, offline ? 22 : 0, 100);

    // Cooldowns
    if (tank.feedCooldown > 0) tank.feedCooldown = Math.max(0, tank.feedCooldown - dt);
    if (tank.cleanCooldown > 0) tank.cleanCooldown = Math.max(0, tank.cleanCooldown - dt);
    for (const key of Object.keys(tank.breedCooldowns)) {
      tank.breedCooldowns[key] -= dt;
      if (tank.breedCooldowns[key] <= 0) delete tank.breedCooldowns[key];
    }

    // Fish
    const matured = [];
    for (const f of tank.fish) {
      if (!offline) f.fullness = Math.max(0, f.fullness - FULL_DECAY * dt);
      // Away from the game, fish nibble on the tank and still grow while the water is clean enough.
      if (tank.water >= GROW_WATER && f.growth < 100 && (offline || f.fullness >= GROW_FULL)) {
        const sp = SPECIES[f.species];
        const slow = GROW_STAGE_MULT[stageOf(f.growth)] || 1;
        f.growth = Math.min(100, f.growth + dt * GROW_PER_SEC * sp.growthRate * slow * (tank.gear.light ? 1.25 : 1) * growMult);
      }
      const nowStage = stageOf(f.growth);
      if (nowStage !== f._runtimeStage) {
        f._runtimeStage = nowStage;
        matured.push(f);
      }
    }

    // Breeding
    const due = [];
    for (const b of tank.breeding) {
      b.remaining -= dt;
      if (b.remaining <= 0) due.push(b.id);
    }
    for (const id of due) finishBreeding(tank, id);

    if (!offline) {
      for (const f of matured) {
        if (stageOf(f.growth) === 'adult') {
          const where = isCur ? '' : ` (${tank.name})`;
          showToast(`${f.name} is now an adult${where}! Worth ${fmtMoney(SPECIES[f.species].adultValue)} at market.`, 'good');
        }
      }
    }
    if (matured.length || due.length) panelDirty = true;
  }
  if (panelDirty && !offline) {
    // Shop buttons depend on space, fish count and cash; keep them in sync after births.
    if (activeTab === 'myfish' || activeTab === 'fish' || activeTab === 'tanks') renderPanel(true);
    renderTankStrip();
  }
}

let hudTimer = 0, liveTimer = 0, saveTimer = 0;
function onFrame(dt) {
  if (!state) return;
  if (!isPaused()) simulate(dt);
  hudTimer += dt;
  if (hudTimer >= 0.1) {
    hudTimer = 0;
    updateHUD();
    if (sceneReady) setWaterQuality(cur().water);
  }
  liveTimer += dt;
  if (liveTimer >= 0.25) {
    liveTimer = 0;
    if (activeTab === 'myfish' && !isPaused()) refreshLivePanel();
  }
  saveTimer += dt;
  if (saveTimer >= 4) {
    saveTimer = 0;
    if (!isPaused()) saveState();
  }
}

/* ------------------------------------------------------------------ */
/* Lifecycle & events                                                  */
/* ------------------------------------------------------------------ */
/* Catch up on the time you were away: fish keep growing and eggs keep cooking
   while the game is closed. Time away is capped at OFFLINE_CAP. */
let pendingWelcome = null;
function applyOfflineProgress(deferToast = false) {
  const now = Date.now();
  const last = Number(state.lastSeen);
  if (!Number.isFinite(last)) { state.lastSeen = now; return false; }
  const rawSec = (now - last) / 1000;
  if (rawSec < 30) { state.lastSeen = now; return false; }
  const away = Math.min(rawSec, OFFLINE_CAP);
  const hatchedBefore = state.stats.bred;
  const growthBefore = new Map();
  for (const tk of state.tanks) for (const f of tk.fish) growthBefore.set(f.id, f.growth);
  offlineSim = true;
  let t = 0;
  while (t < away) {
    const dt = Math.min(10, away - t);
    simulate(dt, true);
    t += dt;
  }
  offlineSim = false;
  state.lastSeen = now;
  let grew = 0;
  for (const tk of state.tanks) {
    for (const f of tk.fish) {
      const before = growthBefore.get(f.id);
      if (before !== undefined && f.growth - before >= 1) grew++;
    }
  }
  const hatched = Math.max(0, state.stats.bred - hatchedBefore);
  const awayText = fmtAway(away);
  const parts = [];
  if (hatched) parts.push(`${hatched} egg${hatched === 1 ? '' : 's'} hatched`);
  if (grew) parts.push(`${grew} fish grew`);
  const msg = parts.length
    ? `Welcome back! You were away ${awayText}. ${parts.join(' and ')}.`
    : `Welcome back! You were away ${awayText}. Your fish are fine.`;
  const tone = parts.length ? 'good' : 'info';
  // On the first load the loading screen is still up, so hold the note until it fades.
  if (deferToast) pendingWelcome = { msg, tone };
  else showToast(msg, tone);
  saveState();
  return true;
}

function beginState() {
  for (const tank of state.tanks) {
    for (const f of tank.fish) f._runtimeStage = stageOf(f.growth);
    for (const b of tank.breeding) {
      const hatch = SPECIES[b.species].hatchTime || 60;
      if (!b.total || b.total > 600) b.total = hatch;
      b.remaining = clamp(b.remaining, 0, b.total);
      b.fry = 2;
    }
  }
  showCurrentTank();
  renderTabs();
  renderTankStrip();
  els.panelBody.scrollTop = 0;
  renderPanel(false);
  renderGoals();
  updateHUD();
  closeGoalsCard();
  setTimeout(() => window.dispatchEvent(new Event('resize')), 80);
}

function resetEverything() {
  closeModal(els.confirmModal);
  closeModal(els.winModal);
  state = newGameState();
  activeTab = 'food';
  saveState();
  beginState();
  openModal(els.introModal);
}

function paintStaticIcons() {
  document.querySelectorAll('[data-icon]').forEach((el) => {
    el.innerHTML = icon(el.dataset.icon);
  });
}

// Fade out the loading screen once the tank has drawn its first frames.
function finishLoader() {
  const loader = document.getElementById('gameLoader');
  if (!loader) return;
  const minShow = 4800;
  const start = performance.now();
  const hint = loader.querySelector('.loader-hint');
  const stages = [
    [1600, 'Filling the tank…'],
    [3000, 'Warming the water…'],
    [4100, 'Welcoming the fish…'],
  ];
  for (const [ms, text] of stages) {
    setTimeout(() => {
      if (!hint || loader.classList.contains('is-done')) return;
      hint.textContent = text;
      hint.classList.remove('hint-swap');
      void hint.offsetWidth;
      hint.classList.add('hint-swap');
    }, ms);
  }
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const wait = Math.max(0, minShow - (performance.now() - start));
    setTimeout(() => {
      loader.classList.add('is-done');
      setTimeout(() => { loader.hidden = true; }, 1100);
      if (pendingWelcome) {
        const w = pendingWelcome;
        pendingWelcome = null;
        setTimeout(() => showToast(w.msg, w.tone), 600);
      }
    }, wait);
  }));
}

/* ------------------------------------------------------------------ */
/* In-app update                                                       */
/* A new version is announced on the loading screen. In the Android app  */
/* the Update button downloads the new web files and reloads the game.   */
/* In the browser it clears the offline cache and reloads.               */
/* ------------------------------------------------------------------ */
let updateInfo = null;
let updating = false;

function nativeUpdater() {
  const b = window.AquaHavenUpdate;
  return b && typeof b.check === 'function' && typeof b.download === 'function' ? b : null;
}

// Ask the server (or the Android app shell) for the newest version info.
function checkForUpdate(cb) {
  let done = false;
  const finish = (info) => { if (done) return; done = true; cb(info); };
  const bridge = nativeUpdater();
  if (bridge) {
    window.__ahUpdateCheck = (raw) => {
      try {
        const info = typeof raw === 'string' ? JSON.parse(raw) : raw;
        finish(info && typeof info === 'object' ? info : null);
      } catch (err) { finish(null); }
    };
    try { bridge.check(APP_VERSION.code); } catch (err) { finish(null); }
    return;
  }
  if (location.protocol === 'file:') { finish(null); return; }
  fetch('version.json?t=' + Date.now(), { cache: 'no-store' })
    .then((r) => (r && r.ok ? r.json() : null))
    .then((info) => finish(info && typeof info === 'object' ? info : null))
    .catch(() => finish(null));
}

function setUpdateBusy(busy, text) {
  if (els.updateBtn) {
    els.updateBtn.disabled = busy;
    els.updateBtn.textContent = busy ? 'Updating…' : 'Update now';
  }
  if (els.updateProgress) els.updateProgress.hidden = !busy;
  if (busy && els.updateBar) els.updateBar.style.width = '8%';
  if (busy && els.updateProgressText && text) els.updateProgressText.textContent = text;
}

function paintUpdateModal(info) {
  updateInfo = info;
  if (!els.updateModal) return;
  const name = info.name ? ' ' + String(info.name) : '';
  setText(els.updateLead, `Version${name} is ready. Update now to play the newest version of AquaHaven.`);
  if (els.updateNotes) {
    els.updateNotes.innerHTML = '';
    const notes = Array.isArray(info.notes) ? info.notes : [];
    notes.forEach((n) => {
      const li = document.createElement('li');
      li.textContent = String(n);
      els.updateNotes.appendChild(li);
    });
    els.updateNotes.hidden = notes.length === 0;
  }
  setUpdateBusy(false);
  if (els.updateFoot) {
    els.updateFoot.textContent = nativeUpdater()
      ? 'The update is installed inside the app. You do not need to install the APK again.'
      : 'The game updates itself. You do not need to install anything.';
  }
  els.updateModal.hidden = false;
}

function startUpdate() {
  if (!updateInfo || updating) return;
  updating = true;
  setUpdateBusy(true, 'Downloading the update…');
  const bridge = nativeUpdater();
  if (bridge) {
    window.__ahUpdateProgress = (pct) => {
      const n = clamp(Math.round(Number(pct) || 0), 0, 100);
      if (els.updateBar) els.updateBar.style.width = n + '%';
      if (els.updateProgressText) els.updateProgressText.textContent = n >= 100 ? 'Installing the update…' : 'Downloading ' + n + '%';
    };
    window.__ahUpdateFail = (msg) => {
      updating = false;
      setUpdateBusy(false);
      if (els.updateLead) els.updateLead.textContent = 'The update did not finish. Check your internet connection and try again.';
      if (els.updateBtn) els.updateBtn.textContent = 'Try again';
      if (els.updateFoot) els.updateFoot.textContent = msg ? String(msg) : 'Your fish and tanks are safe.';
    };
    try { bridge.download(updateInfo.zip); }
    catch (err) { window.__ahUpdateFail('Could not start the update.'); }
    return;
  }
  applyBrowserUpdate();
}

async function applyBrowserUpdate() {
  if (els.updateProgressText) els.updateProgressText.textContent = 'Updating the game…';
  if (els.updateBar) els.updateBar.style.width = '70%';
  try {
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
    }
  } catch (err) { /* the reload still fetches fresh files */ }
  location.replace(location.pathname + '?v=' + Date.now());
}

// Hold the loading screen while we look for an update. The game starts at
// once when there is no update, or if the check takes too long.
function startUpdateGate() {
  let released = false;
  const release = () => { if (released) return; released = true; finishLoader(); };
  const timer = setTimeout(release, UPDATE_TIMEOUT);
  checkForUpdate((info) => {
    clearTimeout(timer);
    if (released) return;
    if (info && Number(info.code) > APP_VERSION.code) {
      released = true;
      paintUpdateModal(info);
    } else {
      release();
    }
  });
}

function showFatal(err) {
  console.error(err);
  const loader = document.getElementById('gameLoader');
  if (loader) loader.hidden = true;
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;inset:0;z-index:9999;display:grid;place-items:center;padding:24px;background:#061520;text-align:center;font:600 15px/1.6 sans-serif;color:#eaf7fa;';
  box.innerHTML = '<div><h2 style="font-size:26px;margin-bottom:10px">AquaHaven needs WebGL</h2><p>Your browser could not start the 3D view. Try a current browser with hardware acceleration turned on.</p></div>';
  document.body.appendChild(box);
}

function onFishClick(id) {
  if (id) {
    // A fish in the main room tank: leave any shelf zoom, then show that fish.
    if (focusedHomeId) clearHomeFocus();
    selectFish(id);
  } else {
    deselectFish();
    if (focusedHomeId) clearHomeFocus();
  }
}

/* Strip of owned tanks and ponds at the top left. */
function renderTankStrip() {
  if (!els.tankStrip || !state) return;
  const chips = state.tanks.map((t) => {
    const def = tankDefOf(t);
    const on = t.id === state.currentTankId;
    const kindIcon = def.kind === 'pond' ? 'pond' : 'tank';
    return `<button class="tank-chip ${on ? 'active' : ''}" type="button" data-tank-id="${t.id}" aria-pressed="${on}" title="${t.name}">${icon(kindIcon)}<span class="tank-chip-name">${t.name}</span><b>${t.fish.length}</b></button>`;
  }).join('');
  const add = `<button class="tank-chip tank-chip-add" type="button" data-tank-add aria-label="Buy a new tank or pond">${icon('plus')}<span>New home</span></button>`;
  els.tankStrip.innerHTML = chips + add;
}

/* Home action card: opened from the Edit tank button, not from clicking a tank */
let popTankId = null;
let focusedHomeId = null;
function homeTank() { return popTankId ? state.tanks.find((t) => t.id === popTankId) : null; }
function fillHomePopover() {
  const t = homeTank();
  if (!t || t.id === state.currentTankId) { closeHomePopover(); return; }
  const def = tankDefOf(t);
  els.homePopIco.innerHTML = icon(def.kind === 'pond' ? 'pond' : 'tank');
  els.homePopIco.className = 'home-pop-ico ' + (def.kind === 'pond' ? 'tone-cyan' : 'tone-teal');
  setText(els.homePopKind, def.kind === 'pond' ? 'Pond' : 'Tank');
  setText(els.homePopName, t.name);
  const st = feedStatus(t);
  const feedLine = st.ok ? 'Ready to feed' : st.label === 'Fish are full' ? 'Fish are full' : st.sub || st.label;
  setText(els.homePopMeta, `${t.fish.length} / ${def.maxFish} fish · Water ${Math.round(t.water)}% · ${feedLine}`);
  els.homePopFeed.title = st.ok ? '' : (st.reason || st.sub || st.label);
  els.homePopView.textContent = 'Edit tank';
}
function refreshHomePopover() {
  if (els.homePop && !els.homePop.hidden) fillHomePopover();
}
function openHomePopover(id, x, y) {
  const t = state.tanks.find((tk) => tk.id === id);
  if (!t) return;
  popTankId = id;
  els.homePop.hidden = false;
  fillHomePopover();
  const w = Math.min(278, window.innerWidth - 20);
  els.homePop.style.width = w + 'px';
  const h = els.homePop.offsetHeight || 184;
  const wide = window.innerWidth > 900;
  const panel = els.panelShell ? els.panelShell.getBoundingClientRect() : null;
  const maxLeft = wide && panel ? panel.left - w - 12 : window.innerWidth - w - 10;
  const left = clamp(x - w / 2, 10, Math.max(10, maxLeft));
  const bottomLimit = !wide && sheetOpen && panel ? panel.top - 10 : window.innerHeight - 10;
  let top = y + 12;
  if (top + h > bottomLimit) top = Math.max(10, y - h - 12);
  els.homePop.style.left = left + 'px';
  els.homePop.style.top = top + 'px';
}
function closeHomePopover() {
  popTankId = null;
  if (els.homePop) els.homePop.hidden = true;
}
/* Clicking a tank or pond in the room only zooms to it. The focus bar lets you view its fish or edit it. */
function showHomeFocus(id) {
  const t = state.tanks.find((tk) => tk.id === id);
  if (!t) return;
  if (focusedHomeId !== id && panelTankId) {
    // Moving the zoom to another home: the shop panel goes back to the main room home.
    panelTankId = null;
    selectedFishId = null;
    if (sceneReady) setSelectedFish(null);
    updateSelectedCard();
    if (activeTab === 'myfish' || activeTab === 'fish' || activeTab === 'gear') renderPanel(true);
  }
  focusedHomeId = id;
  if (sceneReady) focusHome(id);
  if (els.homeFocusName) setText(els.homeFocusName, t.name);
  if (els.homeFocusBar) els.homeFocusBar.hidden = false;
}
function clearHomeFocus() {
  const hadPanel = panelTankId && panelTankId === focusedHomeId;
  focusedHomeId = null;
  closeHomePopover();
  if (els.homeFocusBar) els.homeFocusBar.hidden = true;
  if (sceneReady) clearFocus();
  if (hadPanel) {
    panelTankId = null;
    selectedFishId = null;
    if (sceneReady) setSelectedFish(null);
    updateSelectedCard();
    if (activeTab === 'myfish' || activeTab === 'fish' || activeTab === 'gear') renderPanel(true);
  }
}
/* Open the shop panel for a zoomed home. The main room tank never changes. */
function editHome(id, tab) {
  const t = state.tanks.find((tk) => tk.id === id);
  if (!t) return;
  closeHomePopover();
  panelTankId = id === state.currentTankId ? null : id;
  selectedFishId = null;
  if (sceneReady) setSelectedFish(null);
  updateSelectedCard();
  setActiveTab(tab);
}
function onHomeClick(hit) {
  if (!hit) return;
  if (hit.add) {
    clearHomeFocus();
    setActiveTab('tanks');
    showToast('Pick a tank or pond to add it to your room.', 'info');
    return;
  }
  // Clicking a tank or pond only zooms the view to it. It does not switch, edit, or add fish.
  if (focusedHomeId !== hit.id) closeHomePopover();
  showHomeFocus(hit.id);
}

/* Settings modal: realism and sound */
function updateSoundUI() {
  if (!els.soundToggle) return;
  const on = musicWanted();
  els.soundToggle.setAttribute('aria-checked', String(on));
  setText(els.soundState, on ? 'On' : 'Off');
  const v = Math.round(musicVolume() * 100);
  if (els.volumeRange) {
    els.volumeRange.value = String(v);
    els.volumeRange.style.setProperty('--fill', v + '%');
    els.volumeRange.disabled = !on;
  }
  setText(els.volumeValue, v + '%');
}
function updateSettingsUI() {
  if (!els.realismOptions) return;
  for (const b of els.realismOptions.querySelectorAll('[data-realism]')) {
    const on = b.dataset.realism === settings.realism;
    b.classList.toggle('active', on);
    b.setAttribute('aria-checked', String(on));
    b.tabIndex = on ? 0 : -1;
  }
  setText(els.realismNote, REALISM_NOTE[settings.realism]);
  updateSoundUI();
}
function openSettings() {
  closeHomePopover();
  closeGoalsCard();
  updateSettingsUI();
  openModal(els.settingsModal);
}
function closeSettings() {
  closeModal(els.settingsModal);
}
function setRealismSetting(level) {
  if (!REALISM_NOTE[level]) return;
  settings.realism = level;
  saveSettings();
  if (sceneReady) setRealism(level);
  updateSettingsUI();
}

function bindUI() {
  // Tabs
  els.tabs.addEventListener('click', (e) => {
    const b = e.target.closest('[data-tab]');
    if (!b) return;
    const tab = b.dataset.tab;
    // On phones, tapping the open tab again hides the sheet.
    if (isMobile() && sheetOpen && tab === activeTab) { closeSheet(); return; }
    setActiveTab(tab);
    openSheet();
  });

  // Mobile shop sheet triggers
  if (els.shopBtn) {
    els.shopBtn.addEventListener('click', () => {
      if (sheetOpen) { closeSheet(); return; }
      closeGoalsCard();
      openSheet();
    });
  }
  if (els.sheetHandle) els.sheetHandle.addEventListener('click', closeSheet);
  els.tankCanvas.addEventListener('pointerdown', () => { if (sheetOpen) closeSheet(); }, { passive: true });
  if (mobileQuery.addEventListener) mobileQuery.addEventListener('change', syncSheet);
  else if (mobileQuery.addListener) mobileQuery.addListener(syncSheet);

  // Panel actions
  els.panelBody.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]');
    if (!el || !els.panelBody.contains(el) || el.disabled) return;
    const { action, id } = el.dataset;
    switch (action) {
      case 'buy-fish': buyFish(id); break;
      case 'buy-tank': buyTank(id); break;
      case 'buy-space': buySpace(); break;
      case 'use-tank': switchTank(id); break;
      case 'buy-gear': buyGear(id); break;
      case 'buy-food': buyFood(id); break;
      case 'sell-fish': sellFish(id); break;
      case 'breed': breedSpecies(id); break;
      case 'clean-tank': doWaterChange(); break;
      case 'select-fish': selectFish(id); break;
      case 'goto-tab': setActiveTab(el.dataset.tab || 'fish'); break;
      default: break;
    }
  });

  // Home action card (a tank or pond clicked in the room)
  if (els.homePop) {
    els.homePopClose.addEventListener('click', closeHomePopover);
    els.homePopView.addEventListener('click', () => {
      const id = popTankId;
      if (id) editHome(id, 'myfish');
    });
    els.homePopFeed.addEventListener('click', () => {
      const t = homeTank();
      if (t) feedTank(t);
    });
    els.homePopAddFish.addEventListener('click', () => {
      const id = popTankId;
      if (id) editHome(id, 'fish');
    });
    els.homePopAddTank.addEventListener('click', () => {
      closeHomePopover();
      setActiveTab('tanks');
    });
    window.addEventListener('pointerdown', (e) => {
      if (!els.homePop.hidden && !els.homePop.contains(e.target)) closeHomePopover();
    }, true);
    window.addEventListener('resize', closeHomePopover);
  }

  // Focus bar: shown after you click a tank or pond on the shelf.
  // View fish only zooms closer. Edit tank opens the panel for that home, without switching tanks.
  if (els.homeFocusBar) {
    els.homeFocusBack.addEventListener('click', clearHomeFocus);
    if (els.homeFocusView) {
      els.homeFocusView.addEventListener('click', () => {
        if (focusedHomeId && sceneReady) focusHome(focusedHomeId, true);
      });
    }
    els.homeFocusEdit.addEventListener('click', () => {
      if (!focusedHomeId) return;
      const r = els.homeFocusBar.getBoundingClientRect();
      openHomePopover(focusedHomeId, r.left + r.width / 2, r.top);
    });
  }

  // Tank strip: switch home, or open the Tanks tab to buy another home
  if (els.tankStrip) {
    els.tankStrip.addEventListener('click', (e) => {
      const addBtn = e.target.closest('[data-tank-add]');
      if (addBtn) { setActiveTab('tanks'); return; }
      const chip = e.target.closest('[data-tank-id]');
      if (chip) switchTank(chip.dataset.tankId);
    });
  }

  // Settings: realism and sound
  if (els.settingsBtn) els.settingsBtn.addEventListener('click', openSettings);
  if (els.settingsClose) els.settingsClose.addEventListener('click', closeSettings);
  if (els.settingsDoneBtn) els.settingsDoneBtn.addEventListener('click', closeSettings);
  if (els.settingsModal) {
    els.settingsModal.addEventListener('click', (e) => { if (e.target === els.settingsModal) closeSettings(); });
  }
  if (els.realismOptions) {
    els.realismOptions.addEventListener('click', (e) => {
      const b = e.target.closest('[data-realism]');
      if (b) setRealismSetting(b.dataset.realism);
    });
  }
  if (els.soundToggle) {
    els.soundToggle.addEventListener('click', () => {
      toggleMusic();
      updateSoundUI();
    });
  }
  if (els.volumeRange) {
    els.volumeRange.addEventListener('input', () => {
      const v = clamp(Number(els.volumeRange.value) || 0, 0, 100);
      setVolume(v / 100);
      updateSoundUI();
      if (v > 0 && !musicWanted()) setMusic(true);
    });
  }
  onMusicChange(() => { if (els.settingsModal && !els.settingsModal.hidden) updateSoundUI(); });
  updateSoundUI();
  const unlock = () => unlockMusic();
  window.addEventListener('pointerdown', unlock, { once: true, passive: true });
  window.addEventListener('keydown', unlock, { once: true });

  // Feed button (wrap so the click event is not passed as a tank)
  els.feedBtn.addEventListener('click', () => feedTank());

  // Fish card
  els.fishCardClose.addEventListener('click', deselectFish);
  els.fishCardSell.addEventListener('click', () => { if (selectedFishId) sellFish(selectedFishId); });

  // Goals
  els.goalsList.addEventListener('click', (e) => {
    const b = e.target.closest('[data-goal]');
    if (b) handleGoal(b.dataset.goal);
  });
  els.mobileGoalsBtn.addEventListener('click', toggleGoalsCard);

  // Modals
  els.introStartBtn.addEventListener('click', () => {
    state.introSeen = true;
    saveState();
    closeModal(els.introModal);
    if (activeTab !== 'food') setActiveTab('food');
    showToast('Tip: buy flakes first, then tap Feed fish.', 'info');
    updateHUD();
  });
  els.winContinueBtn.addEventListener('click', () => {
    closeModal(els.winModal);
    showToast('The $25 grant is in your cash. Keep growing your aquarium!', 'good');
    updateHUD();
  });
  els.resetBtn.addEventListener('click', () => {
    openModal(els.confirmModal);
    els.confirmCancelBtn.focus();
  });
  els.confirmCancelBtn.addEventListener('click', () => closeModal(els.confirmModal));
  els.confirmResetBtn.addEventListener('click', resetEverything);
  els.confirmModal.addEventListener('click', (e) => { if (e.target === els.confirmModal) closeModal(els.confirmModal); });
  if (els.updateBtn) els.updateBtn.addEventListener('click', startUpdate);

  // Keyboard
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (els.homePop && !els.homePop.hidden) closeHomePopover();
    else if (els.homeFocusBar && !els.homeFocusBar.hidden) clearHomeFocus();
    else if (els.settingsModal && !els.settingsModal.hidden) closeSettings();
    else if (!els.confirmModal.hidden) closeModal(els.confirmModal);
    else if (els.goalsCard.classList.contains('show')) closeGoalsCard();
    else if (sheetOpen) closeSheet();
    else if (selectedFishId) deselectFish();
  });

  // Persistence on leave. On return, catch up on the time away.
  window.addEventListener('beforeunload', saveState);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { saveState(); return; }
    if (!state || offlineSim) return;
    if (applyOfflineProgress()) beginState();
  });

  // Fonts change layout slightly; recalculate the camera framing once ready.
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      if (sceneReady) window.dispatchEvent(new Event('resize'));
    }).catch(() => {});
  }
}

function boot() {
  cacheEls();
  loadSettings();
  paintStaticIcons();
  bindUI();

  try {
    initScene(els.tankCanvas, { onFrame, onFishClick, onHomeClick });
    sceneReady = true;
    setRealism(settings.realism);
  } catch (err) {
    showFatal(err);
    return;
  }

  const loaded = loadState();
  state = loaded || newGameState();
  activeTab = state.introSeen ? 'fish' : 'food';
  applyOfflineProgress(true);
  beginState();
  closeSheet();
  if (!state.introSeen) {
    openModal(els.introModal);
  } else {
    updateSelectedCard();
  }
  startUpdateGate();
}

boot();
