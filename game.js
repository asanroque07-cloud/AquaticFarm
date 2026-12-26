// AquaHaven game logic and UI.
import {
  initScene, addFish, removeFish, clearFish, setTankScale, setGear, setWaterQuality,
  setBreedingEggs, setSelectedFish, spawnFoodParticles, exciteFish, resetCamera,
} from './scene.js';
import {
  SPECIES, SPECIES_ORDER, TANKS, GEAR, FOODS, GOALS, NAMES, MAX_FISH, START_CASH,
  GROW_PER_SEC, FULL_DECAY, FEED_COOLDOWN, FEED_FULL_LIMIT, BREED_TIME, BREED_COOLDOWN,
  BREED_WATER, GROW_WATER, GROW_FULL, BREED_FULL, MIN_RESTOCK_CASH,
  clamp, fmtMoney, stageOf, sellValue, STAGE_NAME,
} from './data.js';

const SAVE_KEY = 'aquahaven_save_v2';
const SAVE_VERSION = 2;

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
    'winContinueBtn', 'confirmModal', 'confirmCancelBtn', 'confirmResetBtn',
  ].forEach((id) => { els[id] = $(id); });
}

/* ------------------------------------------------------------------ */
/* Game state                                                          */
/* ------------------------------------------------------------------ */
let state = null;
let activeTab = 'food';
let selectedFishId = null;
let sceneReady = false;

const TABS = [
  { id: 'fish', label: 'Fish', icon: 'fish' },
  { id: 'tanks', label: 'Tanks', icon: 'tank' },
  { id: 'gear', label: 'Gear', icon: 'gear' },
  { id: 'food', label: 'Food', icon: 'food' },
  { id: 'myfish', label: 'My Fish', icon: 'heart' },
];

function uid() { return 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function pickName() {
  const used = new Set((state && state.fish ? state.fish : []).map((f) => f.name));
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
function newGameState() {
  const fish = [
    makeFish('common', { name: 'Sunny', growth: 55, fullness: 70, variant: 0.56 }),
    makeFish('common', { name: 'Bubbles', growth: 55, fullness: 70, variant: 0.44 }),
  ];
  return {
    version: SAVE_VERSION,
    cash: START_CASH,
    water: 100,
    food: { basic: 0, premium: 0 },
    gear: { filter: false, heater: false, airpump: false, light: false },
    tanks: ['starter'],
    currentTank: 'starter',
    fish,
    breeding: [],
    feedCooldown: 0,
    breedCooldowns: {},
    goals: { buyFood: false, feed: false, filter: false, breed: false, sell: false, upgrade: false },
    stats: { spent: 0, earned: 0, sold: 0, bought: 0, fed: 0, bred: 0 },
    introSeen: false,
    goalsCelebrated: false,
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    if (!s || s.version !== SAVE_VERSION || !Array.isArray(s.fish)) return null;
    const base = newGameState();
    const st = { ...base, ...s };
    st.food = { basic: 0, premium: 0, ...(s.food || {}) };
    st.gear = { filter: false, heater: false, airpump: false, light: false, ...(s.gear || {}) };
    st.goals = { ...base.goals, ...(s.goals || {}) };
    st.stats = { ...base.stats, ...(s.stats || {}) };
    st.breedCooldowns = { ...(s.breedCooldowns || {}) };
    st.fish = s.fish.filter((f) => f && SPECIES[f.species]).slice(0, MAX_FISH).map((f) => ({
      id: String(f.id || uid()),
      species: f.species,
      name: String(f.name || 'Fish'),
      growth: clamp(Number(f.growth) || 0, 0, 100),
      fullness: clamp(Number.isFinite(Number(f.fullness)) ? Number(f.fullness) : 70, 0, 100),
      variant: clamp(Number.isFinite(Number(f.variant)) ? Number(f.variant) : 0.5, 0, 1),
    }));
    st.breeding = (Array.isArray(s.breeding) ? s.breeding : [])
      .filter((b) => b && SPECIES[b.species])
      .map((b) => ({ id: String(b.id || uid()), species: b.species, remaining: clamp(Number(b.remaining) || 0, 0, BREED_TIME), total: BREED_TIME, fry: 2 }));
    st.tanks = Array.isArray(s.tanks) ? s.tanks.filter((id) => TANKS.some((t) => t.id === id)) : ['starter'];
    if (!st.tanks.includes('starter')) st.tanks.unshift('starter');
    st.currentTank = st.tanks.includes(s.currentTank) ? s.currentTank : 'starter';
    st.cash = Math.max(0, Number.isFinite(Number(s.cash)) ? Number(s.cash) : START_CASH);
    st.water = clamp(Number.isFinite(Number(s.water)) ? Number(s.water) : 100, 0, 100);
    st.feedCooldown = Math.max(0, Number(s.feedCooldown) || 0);
    st.food = { basic: Math.max(0, Math.floor(Number(st.food.basic) || 0)), premium: Math.max(0, Math.floor(Number(st.food.premium) || 0)) };
    st.gear = { filter: !!st.gear.filter, heater: !!st.gear.heater, airpump: !!st.gear.airpump, light: !!st.gear.light };
    st.introSeen = !!s.introSeen;
    st.goalsCelebrated = !!s.goalsCelebrated;
    st.version = SAVE_VERSION;
    return st;
  } catch (err) {
    console.warn('Could not load save:', err);
    return null;
  }
}
function saveState() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (err) { /* storage can be unavailable */ }
}

/* ------------------------------------------------------------------ */
/* Derived values & rules                                              */
/* ------------------------------------------------------------------ */
function tankDef(id = state.currentTank) { return TANKS.find((t) => t.id === id) || TANKS[0]; }
function totalFood() { return state.food.basic + state.food.premium; }
function occupiedSpace() { return state.fish.reduce((a, f) => a + SPECIES[f.species].space, 0); }
function reservedSpace() { return state.breeding.reduce((a, b) => a + b.fry * SPECIES[b.species].space, 0); }
function usedSpace() { return occupiedSpace() + reservedSpace(); }
function pendingFry() { return state.breeding.reduce((a, b) => a + b.fry, 0); }
function freeSpace() { return tankDef().capacity - usedSpace(); }
function avgFed(list = state.fish) {
  if (!list.length) return 0;
  return list.reduce((a, f) => a + f.fullness, 0) / list.length;
}
function totalValue() { return state.fish.reduce((a, f) => a + sellValue(f), 0); }

function fishBuyBlock(sp) {
  if (sp.temp === 'tropical' && !state.gear.heater) return 'Needs a heater — buy one in Gear';
  if (state.fish.length + pendingFry() >= MAX_FISH) return 'Tank is at the 24-fish limit';
  if (freeSpace() < sp.space) return 'Needs ' + sp.space + ' L — free up ' + Math.max(0, sp.space - freeSpace()) + ' L more';
  if (state.cash < sp.price) return 'You need ' + fmtMoney(sp.price - state.cash) + ' more';
  return null;
}

function breedStatus(speciesId) {
  const sp = SPECIES[speciesId];
  const group = state.fish.filter((f) => f.species === speciesId);
  const adults = group.filter((f) => stageOf(f.growth) === 'adult');
  const pending = state.breeding.filter((b) => b.species === speciesId);
  const litterSpace = sp.space * 2; // every fish reserves its full adult space
  if (pending.length) {
    const t = Math.min(...pending.map((b) => Math.ceil(b.remaining)));
    return { ok: false, label: 'Breeding ' + t + 's', reason: 'Fry are on the way' };
  }
  if (adults.length < 2) return { ok: false, label: 'Breed pair', reason: 'Needs 2 adults' };
  const cd = Math.ceil(state.breedCooldowns[speciesId] || 0);
  if (cd > 0) return { ok: false, label: 'Resting ' + cd + 's', reason: 'Pair needs a short rest' };
  if (state.fish.length + pendingFry() + 2 > MAX_FISH) return { ok: false, label: 'Breed pair', reason: 'Tank limit is ' + MAX_FISH + ' fish' };
  if (freeSpace() < litterSpace) return { ok: false, label: 'Breed pair', reason: 'Needs ' + litterSpace + ' L free space' };
  if (state.water < BREED_WATER) return { ok: false, label: 'Breed pair', reason: 'Water too dirty (need ' + BREED_WATER + '%)' };
  if (avgFed(adults) < BREED_FULL) return { ok: false, label: 'Breed pair', reason: 'Adults need food first' };
  return { ok: true, label: 'Breed pair', reason: '' };
}

function feedStatus() {
  const food = totalFood();
  if (!state.fish.length) return { ok: false, label: 'Feed fish', sub: 'No fish' };
  if (food <= 0) return { ok: false, label: 'Feed fish', sub: 'Buy food' };
  if (state.feedCooldown > 0) return { ok: false, label: 'Feed fish', sub: 'Ready in ' + Math.ceil(state.feedCooldown) + 's' };
  if (avgFed() >= FEED_FULL_LIMIT) return { ok: false, label: 'Fish are full', sub: food + ' feeds left' };
  return { ok: true, label: 'Feed fish', sub: (state.food.premium > 0 ? 'Premium · ' : '') + food + ' left' };
}

/* ------------------------------------------------------------------ */
/* Toasts & modals                                                     */
/* ------------------------------------------------------------------ */
function showToast(text, tone = 'info') {
  if (!els.toasts) return;
  const div = document.createElement('div');
  div.className = 'toast ' + tone;
  const ico = tone === 'good' ? 'check' : tone === 'warn' ? 'info' : 'spark';
  div.innerHTML = `<span class="toast-ico">${icon(ico)}</span><span>${text}</span>`;
  els.toasts.appendChild(div);
  while (els.toasts.children.length > 4) els.toasts.firstElementChild.remove();
  setTimeout(() => {
    div.classList.add('out');
    setTimeout(() => div.remove(), 280);
  }, 3600);
}
function isPaused() {
  return !els.introModal.hidden || !els.winModal.hidden || !els.confirmModal.hidden;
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

/* ------------------------------------------------------------------ */
/* Rendering: tabs, panel, goals, HUD                                  */
/* ------------------------------------------------------------------ */
function setText(el, txt) { if (el && el.textContent !== txt) el.textContent = txt; }

function renderTabs() {
  els.tabs.innerHTML = TABS.map((t) => {
    const on = t.id === activeTab;
    let badge = '';
    if (t.id === 'myfish' && state.breeding.length) badge = `<span class="tab-badge">${'!'}</span>`;
    return `<button class="tab ${on ? 'active' : ''}" type="button" role="tab" aria-selected="${on}" data-tab="${t.id}">${icon(t.icon)}<span>${t.label}</span>${badge}</button>`;
  }).join('');
}

function setActiveTab(tab) {
  activeTab = tab;
  closeGoalsCard();
  renderTabs();
  els.panelBody.scrollTop = 0;
  renderPanel(false);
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

function renderFishTab() {
  const items = SPECIES_ORDER.map((id) => {
    const sp = SPECIES[id];
    const block = fishBuyBlock(sp);
    const tag = sp.temp === 'tropical' ? '<span class="tag tropical">Tropical</span>' : '<span class="tag cold">Coldwater</span>';
    const note = block ? `<div class="item-note">${icon('info')}<span>${block}</span></div>` : '';
    const btn = block
      ? `<button class="btn btn-buy btn-item" type="button" disabled>Buy</button>`
      : `<button class="btn btn-buy btn-item" type="button" data-action="buy-fish" data-id="${id}">Buy</button>`;
    return `<article class="item">
      <div class="item-icon tone-${sp.tone}">${icon('fish')}</div>
      <div class="item-main">
        <div class="item-title"><h3>${sp.name}</h3>${tag}</div>
        <p class="item-desc">${sp.blurb}</p>
        <div class="chips">
          <span class="chip">${sp.space} L</span>
          <span class="chip">Grows fast</span>
          <span class="chip">Adult sells <b>${fmtMoney(sp.adultValue)}</b></span>
        </div>
        ${note}
      </div>
      <div class="item-side"><span class="item-price">${fmtMoney(sp.price)}</span>${btn}</div>
    </article>`;
  }).join('');
  return heading('Fish for sale', 'Pick a fish for your tank. Each fish reserves its full adult space.', `${state.fish.length}/${MAX_FISH}`) + `<div class="item-list">${items}</div>`;
}

function renderTanksTab() {
  const items = TANKS.map((t) => {
    const owned = state.tanks.includes(t.id);
    const inUse = state.currentTank === t.id;
    const fits = usedSpace() <= t.capacity;
    const missing = t.price - state.cash;
    let note = '';
    let btn = '';
    if (inUse) {
      btn = `<button class="btn btn-item is-owned" type="button" disabled>${icon('check')}In use</button>`;
    } else if (owned) {
      if (fits) {
        btn = `<button class="btn btn-teal btn-item" type="button" data-action="use-tank" data-id="${t.id}">Use</button>`;
      } else {
        note = `<div class="item-note">${icon('info')}<span>Too many fish for this tank. Sell or rehome first.</span></div>`;
        btn = `<button class="btn btn-buy btn-item" type="button" disabled>Use</button>`;
      }
    } else if (missing > 0) {
      note = `<div class="item-note">${icon('info')}<span>You need ${fmtMoney(missing)} more</span></div>`;
      btn = `<button class="btn btn-buy btn-item" type="button" disabled>Buy</button>`;
    } else {
      btn = `<button class="btn btn-buy btn-item" type="button" data-action="buy-tank" data-id="${t.id}">Buy</button>`;
    }
    return `<article class="item ${inUse ? 'is-active' : ''}">
      <div class="item-icon tone-teal">${icon('tank')}</div>
      <div class="item-main">
        <div class="item-title"><h3>${t.name}</h3>${inUse ? '<span class="tag cold">Your tank</span>' : owned ? '<span class="tag cold">Owned</span>' : ''}</div>
        <p class="item-desc">${t.blurb}</p>
        <div class="chips">
          <span class="chip">${t.capacity} L</span>
          <span class="chip">Fits ${Math.min(MAX_FISH, Math.floor(t.capacity / SPECIES.common.space))} goldfish</span>
          <span class="chip">Cleaner water</span>
        </div>
        ${note}
      </div>
      <div class="item-side"><span class="item-price ${owned ? 'is-owned' : ''}">${owned ? 'Owned' : fmtMoney(t.price)}</span>${btn}</div>
    </article>`;
  }).join('');
  return heading('Fish tanks', 'Bigger tanks hold more fish and keep water cleaner for longer.', `${tankDef().capacity} L`) + `<div class="item-list">${items}</div>`;
}

function renderGearTab() {
  const items = GEAR.map((g) => {
    const owned = !!state.gear[g.id];
    const missing = g.price - state.cash;
    const note = !owned && missing > 0 ? `<div class="item-note">${icon('info')}<span>You need ${fmtMoney(missing)} more</span></div>` : '';
    const btn = owned
      ? `<button class="btn btn-item is-owned" type="button" disabled>${icon('check')}Owned</button>`
      : missing > 0
        ? `<button class="btn btn-buy btn-item" type="button" disabled>Buy</button>`
        : `<button class="btn btn-buy btn-item" type="button" data-action="buy-gear" data-id="${g.id}">Buy</button>`;
    return `<article class="item ${owned ? 'is-active' : ''}">
      <div class="item-icon tone-teal">${icon(g.icon)}</div>
      <div class="item-main">
        <div class="item-title"><h3>${g.name}</h3>${owned ? '<span class="tag cold">Installed</span>' : ''}</div>
        <p class="item-desc">${g.blurb}</p>
        <div class="chips"><span class="chip">${g.effect}</span></div>
        ${note}
      </div>
      <div class="item-side"><span class="item-price ${owned ? 'is-owned' : ''}">${owned ? 'Owned' : fmtMoney(g.price)}</span>${btn}</div>
    </article>`;
  }).join('');
  return heading('Equipment', 'Gear keeps fish healthy and unlocks new fish for your tank.') + `<div class="item-list">${items}</div>`;
}

function renderFoodTab() {
  const items = FOODS.map((f) => {
    const missing = f.price - state.cash;
    const note = missing > 0 ? `<div class="item-note">${icon('info')}<span>You need ${fmtMoney(missing)} more</span></div>` : '';
    const btn = missing > 0
      ? `<button class="btn btn-buy btn-item" type="button" disabled>Buy</button>`
      : `<button class="btn btn-buy btn-item" type="button" data-action="buy-food" data-id="${f.id}">Buy</button>`;
    return `<article class="item">
      <div class="item-icon tone-${f.tone}">${icon(f.icon)}</div>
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
  const summary = `<div class="summary-grid">
    <div class="summary"><span>Fish in tank</span><strong>${state.fish.length} / ${MAX_FISH}</strong></div>
    <div class="summary"><span>Space used</span><strong>${usedSpace()} / ${tankDef().capacity} L</strong></div>
    <div class="summary"><span>Tank value</span><strong class="gold">${fmtMoney(totalValue())}</strong></div>
  </div>`;

  const banner = state.breeding.length
    ? `<div class="breeding-banner">
        <div class="breeding-title">${icon('heart')}<span>Nursery — fry on the way</span></div>
        ${state.breeding.map((b) => `<div class="breeding-chip"><span>${SPECIES[b.species].name}</span><span>· ${b.fry} fry</span><span class="timer-pill" data-live="timer-${b.id}">${Math.ceil(b.remaining)}s</span></div>`).join('')}
      </div>`
    : '';

  let groups = '';
  for (const sid of SPECIES_ORDER) {
    const group = state.fish.filter((f) => f.species === sid).sort((a, b) => b.growth - a.growth);
    if (!group.length) continue;
    const sp = SPECIES[sid];
    const status = breedStatus(sid);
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
    <h3>Your tank is empty</h3>
    <p>Visit the Fish tab to add a new fish to your aquarium.</p>
    <button class="btn btn-buy" type="button" data-action="goto-tab" data-tab="fish">Browse fish</button>
  </div>`;

  const tip = `<div class="tip-row">${icon('info')}<span>Fish grow when water quality is ${GROW_WATER}%+ and Fed is ${GROW_FULL}%+. Breed when water is ${BREED_WATER}%+, the pair is well fed, and there is room for 2 fry at adult size. Fry are born 12 seconds after breeding starts.</span></div>`;

  return heading('My fish', 'Feed adults, breed pairs, and sell fish when they are ready.', `${state.fish.length}/${MAX_FISH}`)
    + summary + banner + (state.fish.length ? groups : empty) + tip;
}

/* Settings for see-through "Fish at 55%" fast bars are handled live. */
function refreshLivePanel() {
  if (activeTab !== 'myfish') return;
  for (const f of state.fish) {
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
  for (const b of state.breeding) {
    const t = els.panelBody.querySelector(`[data-live="timer-${b.id}"]`);
    if (t) setText(t, `${Math.max(0, Math.ceil(b.remaining))}s`);
  }
  for (const btn of els.panelBody.querySelectorAll('[data-breed-species]')) {
    const sid = btn.dataset.breedSpecies;
    const status = breedStatus(sid);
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
  setText(els.cashValue, fmtMoney(state.cash));
  const wq = Math.round(state.water);
  setText(els.waterValue, wq + '%');
  els.waterBar.style.width = clamp(state.water, 0, 100) + '%';
  els.waterBar.className = wq >= BREED_WATER ? '' : wq >= GROW_WATER ? 'warn' : 'bad';
  const td = tankDef();
  const used = usedSpace();
  setText(els.tankLabel, td.name);
  setText(els.spaceValue, `${used} / ${td.capacity} L`);
  els.spaceBar.style.width = clamp((used / td.capacity) * 100, 0, 100) + '%';
  els.spaceBar.className = used >= td.capacity ? 'warn' : 'teal';
  setText(els.fishValue, `${state.fish.length} / ${MAX_FISH}`);

  // Feed button
  setText(els.feedLabel, st.label);
  setText(els.feedSub, st.sub);
  els.feedBtn.disabled = !st.ok;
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
  const f = selectedFishId ? state.fish.find((x) => x.id === selectedFishId) : null;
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
  if (!state.fish.some((f) => f.id === id)) return;
  selectedFishId = id;
  setSelectedFish(id);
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
  const block = fishBuyBlock(sp);
  if (block) { showToast(block, 'warn'); return; }
  state.cash -= sp.price;
  state.stats.spent += sp.price;
  state.stats.bought++;
  const fish = makeFish(id, { growth: 8, fullness: 65 });
  fish._runtimeStage = stageOf(fish.growth);
  state.fish.push(fish);
  if (sceneReady) addFish(fish, { spawn: true });
  selectedFishId = fish.id;
  setSelectedFish(fish.id);
  showToast(`${fish.name} the ${sp.name} joined your tank!`, 'good');
  commit();
}

function buyTank(id) {
  const t = TANKS.find((x) => x.id === id);
  if (!t || state.tanks.includes(id)) return;
  if (state.cash < t.price) { showToast(`You need ${fmtMoney(t.price - state.cash)} more for the ${t.name}.`, 'warn'); return; }
  state.cash -= t.price;
  state.stats.spent += t.price;
  state.tanks.push(id);
  state.goals.upgrade = true;
  let moved = false;
  if (usedSpace() <= t.capacity) {
    state.currentTank = id;
    applyTankVisuals();
    moved = true;
  }
  showToast(moved ? `${t.name} is yours! Your fish have more room.` : `${t.name} is yours. Sell some fish to fit it.`, 'good');
  commit();
}

function useTank(id) {
  const t = TANKS.find((x) => x.id === id);
  if (!t || !state.tanks.includes(id) || state.currentTank === id) return;
  if (usedSpace() > t.capacity) { showToast('Too many fish for this tank. Sell or rehome first.', 'warn'); return; }
  state.currentTank = id;
  applyTankVisuals();
  showToast(`Moved your fish to the ${t.name}.`, 'good');
  commit();
}

function buyGear(id) {
  const g = GEAR.find((x) => x.id === id);
  if (!g || state.gear[id]) return;
  if (state.cash < g.price) { showToast(`You need ${fmtMoney(g.price - state.cash)} more for the ${g.name}.`, 'warn'); return; }
  state.cash -= g.price;
  state.stats.spent += g.price;
  state.gear[id] = true;
  if (id === 'filter') { state.goals.filter = true; state.water = Math.min(100, state.water + 8); }
  if (id === 'airpump') state.water = Math.min(100, state.water + 6);
  applyGearVisuals();
  showToast(`${g.name} installed. ${g.toast}`, 'good');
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

function feedTank() {
  const status = feedStatus();
  if (!status.ok) {
    if (status.sub === 'Buy food') showToast('No food in the pantry. Buy some in the Food tab.', 'warn');
    else if (status.sub === 'No fish') showToast('Add a fish before you feed the tank.', 'warn');
    else if (status.label === 'Fish are full') showToast('Your fish are full. Wait a little before feeding again.', 'info');
    return;
  }
  const premium = state.food.premium > 0;
  if (premium) state.food.premium -= 1; else state.food.basic -= 1;
  const raise = premium ? 70 : 55;
  const boost = premium ? 9 : 5;
  for (const f of state.fish) {
    f.fullness = Math.min(100, f.fullness + raise);
    if (f.growth < 100) f.growth = Math.min(100, f.growth + boost);
  }
  const waste = Math.min(25, 1.3 * state.fish.length);
  state.water = Math.max(0, state.water - waste);
  state.feedCooldown = FEED_COOLDOWN;
  state.goals.feed = true;
  state.stats.fed++;
  spawnFoodParticles();
  exciteFish(4);
  checkMaturedAfterFeed();
  const n = state.fish.length;
  showToast(`${n} fish fed with ${premium ? 'premium pellets' : 'flakes'}. Growth +${boost} each.`, 'good');
  commit();
}

function checkMaturedAfterFeed() {
  for (const f of state.fish) {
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
  const adults = state.fish.filter((f) => f.species === sid && stageOf(f.growth) === 'adult');
  for (const f of adults) f.fullness = Math.max(15, f.fullness - 18);
  state.breeding.push({ id: 'b' + uid(), species: sid, remaining: BREED_TIME, total: BREED_TIME, fry: 2 });
  state.goals.breed = true;
  syncEggs();
  showToast(`A pair of ${sp.name} is breeding. 2 fry in ${BREED_TIME} seconds.`, 'good');
  commit();
}

function finishBreeding(id) {
  const idx = state.breeding.findIndex((b) => b.id === id);
  if (idx < 0) return;
  const b = state.breeding[idx];
  state.breeding.splice(idx, 1);
  const sp = SPECIES[b.species];
  const names = [];
  for (let i = 0; i < b.fry; i++) {
    if (state.fish.length >= MAX_FISH) break;
    const baby = makeFish(b.species, { growth: 8, fullness: 80 });
    baby._runtimeStage = stageOf(baby.growth);
    state.fish.push(baby);
    if (sceneReady) addFish(baby, { spawn: true, nearEggs: true });
    names.push(baby.name);
  }
  state.breedCooldowns[b.species] = BREED_COOLDOWN;
  state.stats.bred += names.length;
  syncEggs();
  if (names.length) showToast(`${names.join(' and ')} — ${names.length} new ${sp.name} fry!`, 'good');
  else showToast('The tank is full, so the fry could not stay. Sell some fish first.', 'warn');
  saveState();
  renderHUD();
}

function sellFish(id) {
  const idx = state.fish.findIndex((f) => f.id === id);
  if (idx < 0) return;
  const f = state.fish[idx];
  const sp = SPECIES[f.species];
  const st = stageOf(f.growth);
  const price = sellValue(f);
  state.fish.splice(idx, 1);
  state.cash += price;
  state.stats.earned += price;
  state.stats.sold++;
  if (st === 'adult') state.goals.sell = true;
  if (sceneReady) removeFish(id);
  if (selectedFishId === id) { selectedFishId = null; setSelectedFish(null); updateSelectedCard(); }
  const hint = st === 'adult' ? ' Adult price!' : st === 'juvenile' ? ' Raise fish to adult for the best price.' : ' Adults sell for much more.';
  showToast(`Sold ${f.name} for ${fmtMoney(price)}.${hint}`, 'good');
  if (state.fish.length === 0 && state.breeding.length === 0 && state.cash < MIN_RESTOCK_CASH) {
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
  const t = tankDef();
  if (sceneReady) setTankScale(t.scale[0], t.scale[1]);
}
function applyGearVisuals() {
  if (sceneReady) setGear(state.gear);
}
function syncEggs() {
  if (sceneReady) setBreedingEggs(state.breeding.length > 0);
}

/* ------------------------------------------------------------------ */
/* Simulation                                                          */
/* ------------------------------------------------------------------ */
function simulate(dt) {
  // Water quality
  const cap = tankDef().capacity;
  const load = 0.035 + 0.018 * state.fish.length;
  let delta = -load * (state.gear.filter ? 0.32 : 1) * Math.sqrt(60 / cap);
  if (state.gear.airpump) delta += state.water < 50 ? 0.55 : 0.16;
  if (state.gear.filter && state.water < 55) delta += 0.10;
  state.water = clamp(state.water + delta * dt, 0, 100);

  // Cooldowns
  if (state.feedCooldown > 0) state.feedCooldown = Math.max(0, state.feedCooldown - dt);
  for (const key of Object.keys(state.breedCooldowns)) {
    state.breedCooldowns[key] -= dt;
    if (state.breedCooldowns[key] <= 0) delete state.breedCooldowns[key];
  }

  // Fish
  const matured = [];
  for (const f of state.fish) {
    f.fullness = Math.max(0, f.fullness - FULL_DECAY * dt);
    if (state.water >= GROW_WATER && f.fullness >= GROW_FULL && f.growth < 100) {
      const sp = SPECIES[f.species];
      f.growth = Math.min(100, f.growth + dt * GROW_PER_SEC * sp.growthRate * (state.gear.light ? 1.25 : 1));
    }
    const nowStage = stageOf(f.growth);
    if (nowStage !== f._runtimeStage) {
      f._runtimeStage = nowStage;
      matured.push(f);
    }
  }

  // Breeding
  const due = [];
  for (const b of state.breeding) {
    b.remaining -= dt;
    if (b.remaining <= 0) due.push(b.id);
  }
  for (const id of due) finishBreeding(id);

  if (matured.length) {
    for (const f of matured) {
      if (stageOf(f.growth) === 'adult') {
        showToast(`${f.name} is now an adult! Worth ${fmtMoney(SPECIES[f.species].adultValue)} at market.`, 'good');
      }
    }
  }
  if (matured.length || due.length) {
    if (activeTab === 'myfish' || activeTab === 'fish') renderPanel(true);
    if (activeTab === 'fish' || activeTab === 'tanks') {
      // Shop buttons depend on space, fish count and cash; keep them in sync after births.
      renderPanel(true);
    }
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
    if (sceneReady) setWaterQuality(state.water);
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
function beginState() {
  selectedFishId = null;
  setSelectedFish(null);
  if (sceneReady) clearFish();
  for (const f of state.fish) {
    f._runtimeStage = stageOf(f.growth);
    if (sceneReady) addFish(f, { spawn: false });
  }
  for (const b of state.breeding) { b.total = BREED_TIME; b.fry = 2; }
  applyTankVisuals();
  applyGearVisuals();
  if (sceneReady) { setWaterQuality(state.water); syncEggs(); resetCamera(); }
  renderTabs();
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

function showFatal(err) {
  console.error(err);
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;inset:0;z-index:9999;display:grid;place-items:center;padding:24px;background:#061520;text-align:center;font:600 15px/1.6 sans-serif;color:#eaf7fa;';
  box.innerHTML = '<div><h2 style="font-size:26px;margin-bottom:10px">AquaHaven needs WebGL</h2><p>Your browser could not start the 3D view. Try a current browser with hardware acceleration turned on.</p></div>';
  document.body.appendChild(box);
}

function onFishClick(id) {
  if (id) selectFish(id);
  else deselectFish();
}

function bindUI() {
  // Tabs
  els.tabs.addEventListener('click', (e) => {
    const b = e.target.closest('[data-tab]');
    if (b) setActiveTab(b.dataset.tab);
  });

  // Panel actions
  els.panelBody.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]');
    if (!el || !els.panelBody.contains(el) || el.disabled) return;
    const { action, id } = el.dataset;
    switch (action) {
      case 'buy-fish': buyFish(id); break;
      case 'buy-tank': buyTank(id); break;
      case 'use-tank': useTank(id); break;
      case 'buy-gear': buyGear(id); break;
      case 'buy-food': buyFood(id); break;
      case 'sell-fish': sellFish(id); break;
      case 'breed': breedSpecies(id); break;
      case 'select-fish': selectFish(id); break;
      case 'goto-tab': setActiveTab(el.dataset.tab || 'fish'); break;
      default: break;
    }
  });

  // Feed button
  els.feedBtn.addEventListener('click', feedTank);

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

  // Keyboard
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!els.confirmModal.hidden) closeModal(els.confirmModal);
    else if (els.goalsCard.classList.contains('show')) closeGoalsCard();
    else if (selectedFishId) deselectFish();
  });

  // Persistence on leave
  window.addEventListener('beforeunload', saveState);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) saveState();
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
  paintStaticIcons();
  bindUI();

  try {
    initScene(els.tankCanvas, { onFrame, onFishClick });
    sceneReady = true;
  } catch (err) {
    showFatal(err);
    return;
  }

  const loaded = loadState();
  state = loaded || newGameState();
  activeTab = state.introSeen ? 'fish' : 'food';
  beginState();
  if (!state.introSeen) {
    openModal(els.introModal);
  } else {
    updateSelectedCard();
  }
}

boot();
