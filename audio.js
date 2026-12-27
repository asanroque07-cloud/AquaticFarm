// AquaHaven background music. A calm loop made with the Web Audio API,
// so the game needs no audio files and works offline.

const STORAGE_KEY = 'aquahaven_music';
const VOLUME_KEY = 'aquahaven_volume';
const BPM = 74;
const BEAT = 60 / BPM;
const BAR = BEAT * 4;
const LOOKAHEAD = 0.7;

// Four-bar chord loop in C major: Cmaj7, Am7, Fmaj7, G6.
const CHORDS = [
  { bass: 48, notes: [55, 60, 64, 71] },
  { bass: 45, notes: [57, 60, 64, 67] },
  { bass: 41, notes: [53, 57, 60, 64] },
  { bass: 43, notes: [55, 59, 62, 64] },
];
// C major pentatonic notes for the gentle melody.
const MELODY = [72, 74, 76, 79, 81, 84, 86, 88];

let ctx = null;
let master = null;
let volumeNode = null;
let timer = null;
let nextBarTime = 0;
let barIndex = 0;
let wantedOn = true;
let unlocked = false;
const listeners = new Set();

function readPref() {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    return v === null ? true : v === '1';
  } catch (err) {
    return true;
  }
}
function writePref(on) {
  try { localStorage.setItem(STORAGE_KEY, on ? '1' : '0'); } catch (err) { /* storage can be off */ }
}
wantedOn = readPref();

function readVolume() {
  try {
    const v = parseFloat(localStorage.getItem(VOLUME_KEY));
    return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0.7;
  } catch (err) {
    return 0.7;
  }
}
function writeVolume(v) {
  try { localStorage.setItem(VOLUME_KEY, String(v)); } catch (err) { /* storage can be off */ }
}
let volume = readVolume();

function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }

function ensureContext() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try {
    ctx = new AC();
  } catch (err) {
    return null;
  }
  master = ctx.createGain();
  master.gain.value = 0;
  // A soft low-pass keeps the tone warm and calm.
  const tone = ctx.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = 3200;
  tone.Q.value = 0.4;
  volumeNode = ctx.createGain();
  volumeNode.gain.value = volume;
  master.connect(volumeNode);
  volumeNode.connect(tone);
  tone.connect(ctx.destination);
  return ctx;
}

function padNote(freq, start, dur, gain, type) {
  const osc = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type || 'triangle';
  osc2.type = 'sine';
  osc.frequency.value = freq;
  osc2.frequency.value = freq * 1.004;
  const attack = 0.9;
  const release = 1.6;
  g.gain.setValueAtTime(0, start);
  g.gain.linearRampToValueAtTime(gain, start + attack);
  g.gain.setValueAtTime(gain, Math.max(start + attack, start + dur - release));
  g.gain.linearRampToValueAtTime(0, start + dur + release * 0.4);
  osc.connect(g);
  osc2.connect(g);
  g.connect(master);
  osc.start(start);
  osc2.start(start);
  const end = start + dur + release;
  osc.stop(end);
  osc2.stop(end);
}

function pluck(freq, start, dur, gain) {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.value = freq;
  g.gain.setValueAtTime(0, start);
  g.gain.linearRampToValueAtTime(gain, start + 0.03);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(g);
  g.connect(master);
  osc.start(start);
  osc.stop(start + dur + 0.05);
}

function scheduleBar(startTime, index) {
  const chord = CHORDS[index % CHORDS.length];
  // Soft pad chord
  chord.notes.forEach((n, i) => {
    padNote(mtof(n), startTime + i * 0.05, BAR * 0.94, 0.032);
  });
  // Low bass note
  padNote(mtof(chord.bass), startTime, BAR * 0.9, 0.055, 'sine');

  // Gentle melody: a few pentatonic notes per bar, with rests.
  const pattern = index % 2 === 0 ? [0, 1, 2, 3] : [0, 2, 1, 3];
  for (const step of pattern) {
    if (Math.random() < 0.22) continue;
    const t = startTime + step * BEAT + (Math.random() < 0.25 ? BEAT * 0.5 : 0);
    const note = MELODY[Math.floor(Math.random() * MELODY.length)];
    pluck(mtof(note), t, 0.9 + Math.random() * 0.5, 0.042 + Math.random() * 0.016);
    // A soft octave echo a beat later
    if (Math.random() < 0.45) pluck(mtof(note + 12), t + BEAT * 0.5, 0.6, 0.012);
  }
}

function tick() {
  if (!ctx || !wantedOn) return;
  if (ctx.state === 'suspended') return;
  // If the tab was asleep, jump back to now instead of playing a backlog.
  if (nextBarTime < ctx.currentTime - 0.5) nextBarTime = ctx.currentTime + 0.1;
  while (nextBarTime < ctx.currentTime + LOOKAHEAD) {
    scheduleBar(nextBarTime, barIndex);
    nextBarTime += BAR;
    barIndex++;
  }
}

function startScheduler() {
  if (timer || !ctx) return;
  nextBarTime = ctx.currentTime + 0.15;
  tick();
  timer = setInterval(tick, 120);
}
function stopScheduler() {
  if (timer) { clearInterval(timer); timer = null; }
}

function fade(to, seconds) {
  if (!ctx || !master) return;
  const now = ctx.currentTime;
  master.gain.cancelScheduledValues(now);
  master.gain.setValueAtTime(master.gain.value, now);
  master.gain.linearRampToValueAtTime(to, now + seconds);
}

function emit() {
  for (const fn of listeners) {
    try { fn(wantedOn); } catch (err) { /* ignore */ }
  }
}

/** Call from a user gesture so the browser lets audio start. */
export function unlockMusic() {
  const c = ensureContext();
  if (!c) return;
  unlocked = true;
  if (c.state === 'suspended') c.resume().catch(() => {});
  if (wantedOn) {
    fade(0.9, 2.5);
    startScheduler();
  }
  emit();
}

export function musicWanted() { return wantedOn; }

export function setMusic(on) {
  wantedOn = !!on;
  writePref(wantedOn);
  if (wantedOn) {
    unlockMusic();
    if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); fade(0.9, 1.2); startScheduler(); }
  } else {
    fade(0, 0.5);
    stopScheduler();
  }
  emit();
}

export function toggleMusic() {
  setMusic(!wantedOn);
  return wantedOn;
}

export function musicVolume() { return volume; }

export function setVolume(v) {
  volume = Math.min(1, Math.max(0, Number(v) || 0));
  writeVolume(volume);
  if (volumeNode) volumeNode.gain.value = volume;
}

export function onMusicChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// Stop the music while the tab is hidden. Resume on return.
document.addEventListener('visibilitychange', () => {
  if (!ctx || !unlocked) return;
  if (document.hidden) {
    stopScheduler();
    fade(0, 0.3);
  } else if (wantedOn) {
    ctx.resume().catch(() => {});
    fade(0.9, 1.2);
    startScheduler();
  }
});
