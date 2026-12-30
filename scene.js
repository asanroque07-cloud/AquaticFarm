// 3D aquarium scene for AquaHaven: tank, water, plants, decorations, fish, FX.
import * as THREE from './vendor/three.module.min.js';
import { SPECIES, stageScale, clamp } from './data.js';

const W = 8.4, H = 4.3, D = 4.4;      // tank glass size
const SAND = 0.42;                     // sand top (tank local Y)
const WATER = 3.5;                     // water surface (tank local Y)
const ROOT_Y = -0.55;                  // tank group height in the room at scale 1
const FLOOR_Y = -3.35;                 // room floor height
const TANK_FLOOR_LOCAL = 2.8;          // bottom of the cabinet or pond base in tank space
const FISH_VIS = 1.4;                  // draw fish a little bigger so they are easy to see
const FISH_TANK_GROW = 0.42;           // fish grow with big tanks, so they stay big on screen in any home
const TAU = Math.PI * 2;

let renderer, scene, camera, canvasEl, tankRoot, tankGroup;
let pondGroup = null, pondWaterMat = null, pondPads = [], pondRipples = [];
let tankKind = 'tank';
// Shape of the tank model, so each home looks like its shop picture.
let tankShape = 'rimless';
let frameGroup = null, frameMatRef = null;
let cabGroups = {}, hoodCanopy = null, hoodMatRef = null, lampBar = null;
let pondReeds = null;
let camFocus = null;
let rackShift = 0;
const homeSlots = new Map();
// Shelf rack in the room that shows the other homes (tanks and ponds)
const RACK = { cols: [6.75, 8.65, 10.55], rows: [-2.9, -0.35, 2.2], z: -2.6, w: 1.7, h: 2.0, d: 1.0 };
const RACK_X_MAX = 12.1;
const RACK_SLOTS = RACK.cols.length * RACK.rows.length;
let rackGroup = null, roomHomesGroup = null, roomSlotCount = 0;
let homeHits = [], roomFishAnim = [];
let onHomeClickCb = null;
let waterBodyMat, waterSurfaceMat, waterSurfaceGeo, waterSurfacePositions, waterSurfaceBase;
let causticsMat2 = null, lightShafts = [], surfaceRipples = [], rippleEmitT = 0;
let pondSurfaceGeo = null, pondSurfacePositions = null, pondSurfaceBase = [];
let fishScaleTex = null, fishDetailTex = null;
let interiorLight, ledOn = false;
let filterProps, heaterProps, airProps, ledProps, filterBubbles, airBubbles, roamBubbles;
let heaterGlowMat = null, heaterLight = null, filterLedMat = null, airStoneMat = null;
let waterGlints = null, glintData = [];
let eggGroup, eggBaseY, highlightRing, foodPoints, foodMat;
let lampGlowMat = null;
let leafSway = [];
let fishRt = new Map();
let foodParticles = [];
let elapsed = 0, lastTs = 0;
let onFrameCb = null, onFishClickCb = null;
let selectedId = null;
let qualityTarget = 100, qualityShown = 100;
let keyLight = null;
let realism = 'high';
let waterNormalTex = null, causticsMat = null;
let dustPoints = null, dustData = [];
let perfAcc = 0, perfFrames = 0, qualityScale = 1;
let dirtLayers = [], dirtPoints = null, dirtSpecks = [], pondScumMat = null, pondScum = null;
const REALISM = {
  low: { pixelRatio: 1.25, shadows: false, shadowSize: 512 },
  medium: { pixelRatio: 2, shadows: true, shadowSize: 2048 },
  high: { pixelRatio: 3, shadows: true, shadowSize: 4096 },
};

const cam = { az: 0.38, el: 0.17, zoom: 1, azT: 0.38, elT: 0.17, zoomT: 1, target: new THREE.Vector3(0, 0.8, 0) };
const DEFAULT_CAM = { az: 0.38, el: 0.17, zoom: 1 };
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const tmpV = new THREE.Vector3();

const C_WATER_CLEAN = new THREE.Color(0x1497c4);
const C_WATER_DIRTY = new THREE.Color(0x5b7a4a);
const C_SURF_CLEAN = new THREE.Color(0x7bd8ff);
const C_SURF_DIRTY = new THREE.Color(0x9aa766);
const C_POND_CLEAN = new THREE.Color(0x27a3cf);
const C_POND_DIRTY = new THREE.Color(0x55784a);

const fg = {};

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */
function rand(a, b) { return a + Math.random() * (b - a); }
function addBox(parent, w, h, d, x, y, z, mat, opts = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  if (opts.cast) m.castShadow = true;
  if (opts.receive) m.receiveShadow = true;
  if (opts.order !== undefined) m.renderOrder = opts.order;
  parent.add(m);
  return m;
}
function addCyl(parent, rt, rb, h, x, y, z, mat, opts = {}) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, opts.seg || 16), mat);
  m.position.set(x, y, z);
  if (opts.cast) m.castShadow = true;
  if (opts.receive) m.receiveShadow = true;
  if (opts.rotX) m.rotation.x = opts.rotX;
  if (opts.rotZ) m.rotation.z = opts.rotZ;
  parent.add(m);
  return m;
}
function maxAniso() {
  const cap = renderer && renderer.capabilities ? renderer.capabilities.getMaxAnisotropy() : 1;
  return Math.min(16, cap || 1);
}
function canvasTex(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  draw(ctx, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = maxAniso();
  return t;
}
function std(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color, roughness: opts.rough ?? 0.4, metalness: opts.metal ?? 0.08,
    side: opts.side ?? THREE.FrontSide, transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1, emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 1,
  });
}

/* ------------------------------------------------------------------ */
/* Init                                                                */
/* ------------------------------------------------------------------ */
export function initScene(canvas, { onFrame, onFishClick, onHomeClick } = {}) {
  canvasEl = canvas;
  onFrameCb = onFrame;
  onFishClickCb = onFishClick;
  onHomeClickCb = onHomeClick || null;

  renderer = new THREE.WebGLRenderer({ canvas, antialias: realism !== 'low', alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(effectivePixelRatio());
  renderer.shadowMap.enabled = REALISM[realism].shadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.setClearColor(0x000000, 0);

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.1, 120);

  buildEnvironment();
  buildFinGeometries();
  buildLights();
  buildRoomAndTank();
  buildRack();
  buildFishHighlight();
  buildFoodPoints();
  bindControls();
  applyRealism();
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', () => setTimeout(onResize, 250));

  if (!started) {
    started = true;
    lastTs = performance.now();
    requestAnimationFrame(loop);
  }
  return true;
}
let started = false;

function loop(now) {
  requestAnimationFrame(loop);
  const rawDt = Math.max(0.001, (now - lastTs) / 1000);
  const dt = Math.min(0.05, rawDt);
  lastTs = now;
  elapsed += dt;
  if (onFrameCb) onFrameCb(dt, elapsed);
  if (renderer && scene && camera) {
    updateVisuals(dt, elapsed);
    renderer.render(scene, camera);
    trackPerf(rawDt);
  }
}

// Keep motion smooth: if frames run slow, lower the picture sharpness a little.
function trackPerf(rawDt) {
  if (document.hidden || rawDt > 0.25) return;
  perfAcc += rawDt;
  perfFrames++;
  if (perfFrames < 45) return;
  const avg = perfAcc / perfFrames;
  perfAcc = 0;
  perfFrames = 0;
  let next = qualityScale;
  if (avg > 0.03 && qualityScale > 0.6) next = Math.max(0.6, qualityScale - 0.1);
  else if (avg < 0.0185 && qualityScale < 1) next = Math.min(1, qualityScale + 0.05);
  if (Math.abs(next - qualityScale) > 0.01) {
    qualityScale = next;
    renderer.setPixelRatio(effectivePixelRatio());
  }
}

// Soft picture of the room, used for reflections on glass, water, brass and fish.
function buildEnvironment() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const ctx = c.getContext('2d');
  const sky = ctx.createLinearGradient(0, 0, 0, 256);
  sky.addColorStop(0, '#0c3147');
  sky.addColorStop(0.42, '#19536d');
  sky.addColorStop(0.62, '#0c2838');
  sky.addColorStop(1, '#040f18');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 512, 256);
  const lightPanel = (x, y, r, col, a) => {
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, `rgba(${col},${a})`);
    g.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };
  lightPanel(92, 62, 96, '220,246,255', 0.95);
  lightPanel(292, 46, 120, '180,232,255', 0.8);
  lightPanel(430, 110, 82, '150,220,250', 0.55);
  lightPanel(200, 196, 120, '255,196,130', 0.35);
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromEquirectangular(tex).texture;
  tex.dispose();
  pmrem.dispose();
}

// Seamless normal map made from crossing waves, so water catches the light.
function makeWaterNormalMap() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const waves = [];
  for (let i = 0; i < 7; i++) {
    waves.push({
      fx: 1 + Math.floor(Math.random() * 3), fy: 1 + Math.floor(Math.random() * 3),
      ph: rand(0, TAU), amp: rand(0.45, 1) / (1 + i * 0.35),
    });
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size;
      let dx = 0, dy = 0;
      for (const w of waves) {
        const a = TAU * (w.fx * u + w.fy * v) + w.ph;
        const cs = Math.cos(a) * w.amp;
        dx += cs * w.fx;
        dy += cs * w.fy;
      }
      let nx = -dx * 0.07, ny = -dy * 0.07, nz = 1;
      const l = Math.hypot(nx, ny, nz);
      nx /= l; ny /= l; nz /= l;
      const k = (y * size + x) * 4;
      img.data[k] = (nx * 0.5 + 0.5) * 255;
      img.data[k + 1] = (ny * 0.5 + 0.5) * 255;
      img.data[k + 2] = (nz * 0.5 + 0.5) * 255;
      img.data[k + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2.4, 1.7);
  t.anisotropy = maxAniso();
  return t;
}

// Bright bending light shapes that play over the sand.
function makeCausticsTexture() {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, size, size);
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  const offsets = [[0, 0], [-size, 0], [size, 0], [0, -size], [0, size]];
  for (let pass = 0; pass < 2; pass++) {
    try { ctx.filter = pass === 0 ? 'blur(5px)' : 'blur(1.1px)'; } catch (err) { /* ignore */ }
    for (let i = 0; i < 42; i++) {
      const x0 = Math.random() * size, y0 = Math.random() * size;
      const x1 = x0 + rand(-80, 80), y1 = y0 + rand(-80, 80);
      const cx = (x0 + x1) / 2 + rand(-34, 34), cy = (y0 + y1) / 2 + rand(-34, 34);
      ctx.strokeStyle = pass === 0 ? 'rgba(160,236,255,0.2)' : 'rgba(190,244,255,0.46)';
      ctx.lineWidth = pass === 0 ? rand(4, 10) : rand(1, 2.4);
      for (const [ox, oy] of offsets) {
        ctx.beginPath();
        ctx.moveTo(x0 + ox, y0 + oy);
        ctx.quadraticCurveTo(cx + ox, cy + oy, x1 + ox, y1 + oy);
        ctx.stroke();
      }
    }
  }
  ctx.filter = 'none';
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1.7, 1.7);
  t.anisotropy = maxAniso();
  return t;
}

// Gentle surface wave height for the tank water and the pond water.
function waveHeight(x, z, t) {
  return Math.sin(x * 1.15 + z * 0.55 + t * 1.05) * 0.028
    + Math.sin(z * 1.95 - x * 0.45 + t * 0.85) * 0.022
    + Math.sin((x + z) * 2.6 + t * 1.7) * 0.009
    + Math.sin((x - z) * 4.1 - t * 2.3) * 0.004;
}

// Round water sheet with inner vertices, so pond waves can move.
function makeDiscGeometry(R, seg) {
  const geo = new THREE.PlaneGeometry(R * 2, R * 2, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > R) { const k = R / r; pos.setX(i, x * k); pos.setZ(i, z * k); }
  }
  geo.computeVertexNormals();
  return geo;
}

function buildSurfaceRipples() {
  const geo = new THREE.RingGeometry(0.1, 0.145, 30);
  for (let i = 0; i < 6; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xd8f5ff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(0, WATER + 0.012, 0);
    m.renderOrder = 5;
    m.visible = false;
    tankGroup.add(m);
    surfaceRipples.push({ mesh: m, age: 0, dur: 1.6, size: 1, active: false });
  }
}

function spawnRipple(x, z, size) {
  if (!tankKind || tankKind !== 'tank') return;
  const halfW = W / 2 - 0.35, halfD = D / 2 - 0.35;
  x = clamp(x, -halfW, halfW);
  z = clamp(z, -halfD, halfD);
  let r = null;
  for (const item of surfaceRipples) { if (!item.active) { r = item; break; } }
  if (!r) return;
  r.active = true;
  r.age = 0;
  r.dur = rand(1.5, 2.3);
  r.size = size || rand(1.0, 1.7);
  r.mesh.position.x = x;
  r.mesh.position.z = z;
  r.mesh.scale.setScalar(0.35);
  r.mesh.material.opacity = 0.32;
  r.mesh.visible = true;
}

/* Algae and waste: the tank looks dirty as water quality drops. */
function makeAlgaeTexture() {
  return canvasTex(512, (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    for (let i = 0; i < 70; i++) {
      const x = Math.random() * s, y = Math.random() * s;
      const r = rand(24, 100);
      const g = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
      const tone = Math.random();
      const col = tone < 0.45 ? '78,128,58' : tone < 0.8 ? '110,124,52' : '92,86,48';
      const a = rand(0.12, 0.42);
      g.addColorStop(0, `rgba(${col},${a})`);
      g.addColorStop(0.6, `rgba(${col},${a * 0.55})`);
      g.addColorStop(1, `rgba(${col},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 1000; i++) {
      const x = Math.random() * s;
      const y = s * (0.3 + Math.pow(Math.random(), 0.6) * 0.7);
      const r = rand(0.6, 2.8);
      const col = Math.random() > 0.5 ? '96,134,62' : '122,104,54';
      ctx.fillStyle = `rgba(${col},${rand(0.15, 0.5)})`;
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    }
    for (let i = 0; i < 44; i++) {
      const x = Math.random() * s, y = s * rand(0.2, 0.82), h = rand(14, 52);
      const g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, 'rgba(104,132,60,0.26)');
      g.addColorStop(1, 'rgba(104,132,60,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, rand(1.5, 4.5), h);
    }
  });
}
function makeGrimeTexture() {
  return canvasTex(512, (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    for (let i = 0; i < 90; i++) {
      const x = Math.random() * s, y = Math.random() * s, r = rand(20, 88);
      const g = ctx.createRadialGradient(x, y, 1, x, y, r);
      const col = Math.random() > 0.4 ? '44,58,30' : '66,58,34';
      g.addColorStop(0, `rgba(${col},${rand(0.18, 0.5)})`);
      g.addColorStop(1, `rgba(${col},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 800; i++) {
      ctx.fillStyle = `rgba(38,44,26,${rand(0.15, 0.5)})`;
      ctx.beginPath(); ctx.arc(Math.random() * s, Math.random() * s, rand(0.6, 2.6), 0, TAU); ctx.fill();
    }
  });
}
function buildDirtFX() {
  const algaeTex = makeAlgaeTexture();
  const grimeTex = makeGrimeTexture();
  const waterH = WATER - SAND + 0.02;
  const midY = SAND + waterH / 2;
  const addLayer = (geo, mat, x, y, z, rotX, rotY, order, max) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (rotX) m.rotation.x = rotX;
    if (rotY) m.rotation.y = rotY;
    m.renderOrder = order;
    m.visible = false;
    tankGroup.add(m);
    dirtLayers.push({ mesh: m, mat, max });
    return m;
  };
  const algaeMat = () => {
    const t = algaeTex.clone();
    t.needsUpdate = true;
    return new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  };
  // Algae films on the inside of the glass
  addLayer(new THREE.PlaneGeometry(W - 0.12, waterH), algaeMat(), 0, midY, D / 2 - 0.045, 0, 0, 7, 0.66);
  addLayer(new THREE.PlaneGeometry(W - 0.12, waterH), algaeMat(), 0, midY, -D / 2 + 0.045, 0, 0, 1, 0.5);
  addLayer(new THREE.PlaneGeometry(D - 0.12, waterH), algaeMat(), W / 2 - 0.045, midY, 0, 0, -Math.PI / 2, 6, 0.56);
  addLayer(new THREE.PlaneGeometry(D - 0.12, waterH), algaeMat(), -W / 2 + 0.045, midY, 0, 0, Math.PI / 2, 6, 0.56);
  // Grime patches on the sand
  const grimeMat = new THREE.MeshBasicMaterial({ map: grimeTex, transparent: true, opacity: 0, depthWrite: false });
  addLayer(new THREE.PlaneGeometry(W - 0.32, D - 0.32), grimeMat, 0, SAND + 0.024, 0, -Math.PI / 2, 0, 1, 0.76);

  // Waste specks drifting in dirty water
  const count = 130;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const d = {
      x: rand(-3.7, 3.7), y: rand(SAND + 0.1, WATER - 0.15), z: rand(-1.9, 1.9),
      sp: rand(0.004, 0.022), ph: rand(0, TAU), amp: rand(0.05, 0.22),
    };
    dirtSpecks.push(d);
    positions[i * 3] = d.x;
    positions[i * 3 + 1] = d.y;
    positions[i * 3 + 2] = d.z;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const speckTex = canvasTex(32, (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(150,134,86,0.95)');
    g.addColorStop(0.5, 'rgba(120,110,70,0.45)');
    g.addColorStop(1, 'rgba(120,110,70,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });
  const mat = new THREE.PointsMaterial({
    size: 0.075, map: speckTex, color: 0xc0b07c, transparent: true, opacity: 0,
    depthWrite: false, sizeAttenuation: true,
  });
  dirtPoints = new THREE.Points(geo, mat);
  dirtPoints.frustumCulled = false;
  dirtPoints.renderOrder = 6;
  dirtPoints.visible = false;
  tankGroup.add(dirtPoints);
}

function buildSandFX() {
  // Caustics layer just above the sand
  causticsMat = new THREE.MeshBasicMaterial({
    map: makeCausticsTexture(), color: 0xbdf3ff, transparent: true, opacity: 0.24,
    depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const caustics = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.36, D - 0.36), causticsMat);
  caustics.rotation.x = -Math.PI / 2;
  caustics.position.set(0, SAND + 0.016, 0);
  caustics.renderOrder = 1;
  tankGroup.add(caustics);
  // Second, finer caustics layer that drifts the other way
  causticsMat2 = new THREE.MeshBasicMaterial({
    map: makeCausticsTexture(), color: 0xaeeaff, transparent: true, opacity: 0.13,
    depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const caustics2 = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.36, D - 0.36), causticsMat2);
  caustics2.rotation.x = -Math.PI / 2;
  caustics2.position.set(0, SAND + 0.02, 0);
  caustics2.renderOrder = 1;
  tankGroup.add(caustics2);
  buildSurfaceRipples();

  // Glass glints on the front pane
  const streakTex = canvasTex(64, (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    const g = ctx.createLinearGradient(0, 0, s, s);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.5)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.5)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    ctx.globalCompositeOperation = 'destination-in';
    const v = ctx.createLinearGradient(0, 0, 0, s);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(0.3, 'rgba(0,0,0,1)');
    v.addColorStop(0.7, 'rgba(0,0,0,1)');
    v.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, s, s);
  });
  const streaks = [
    [-2.55, 1.1, 3.3, 0.46, 0.15],
    [1.55, 0.9, 3.0, 0.44, 0.09],
    [-0.2, 0.55, 2.4, 0.42, 0.065],
  ];
  for (const [x, w, h, rot, op] of streaks) {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: streakTex, color: 0xdff7ff, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    m.position.set(x, H / 2, D / 2 + 0.035);
    m.rotation.z = rot;
    m.renderOrder = 9;
    tankGroup.add(m);
  }

  // Floating dust in the water gives the tank depth
  const count = 90;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const d = {
      x: rand(-3.7, 3.7), y: rand(SAND + 0.15, WATER - 0.2), z: rand(-1.85, 1.85),
      sp: rand(0.015, 0.05), ph: rand(0, TAU), amp: rand(0.08, 0.28),
    };
    dustData.push(d);
    positions[i * 3] = d.x;
    positions[i * 3 + 1] = d.y;
    positions[i * 3 + 2] = d.z;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const dotTex = canvasTex(32, (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(235,250,255,0.95)');
    g.addColorStop(0.4, 'rgba(200,240,255,0.4)');
    g.addColorStop(1, 'rgba(200,240,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });
  const mat = new THREE.PointsMaterial({
    size: 0.055, map: dotTex, color: 0xd8f5ff, transparent: true, opacity: 0.42,
    depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
  });
  dustPoints = new THREE.Points(geo, mat);
  dustPoints.frustumCulled = false;
  dustPoints.renderOrder = 6;
  tankGroup.add(dustPoints);
  buildWaterGlints();
  buildDirtFX();
}

// Bright glints of light that drift through the water and twinkle.
function buildWaterGlints() {
  const count = 46;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const d = {
      x: rand(-3.6, 3.6), z: rand(-1.85, 1.85), y: rand(1.1, WATER - 0.2),
      sp: rand(0.06, 0.22), ph: rand(0, TAU), amp: rand(0.04, 0.16), tw: rand(1.2, 2.8),
    };
    glintData.push(d);
    positions[i * 3] = d.x;
    positions[i * 3 + 1] = d.y;
    positions[i * 3 + 2] = d.z;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const starTex = canvasTex(64, (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    const h = s / 2;
    const glow = ctx.createRadialGradient(h, h, 0, h, h, h);
    glow.addColorStop(0, 'rgba(255,255,255,0.95)');
    glow.addColorStop(0.22, 'rgba(190,242,255,0.5)');
    glow.addColorStop(1, 'rgba(160,230,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, s, s);
    ctx.globalCompositeOperation = 'lighter';
    const beam = (x0, y0, x1, y1, w) => {
      const g = ctx.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, 'rgba(220,248,255,0)');
      g.addColorStop(0.5, 'rgba(245,253,255,0.95)');
      g.addColorStop(1, 'rgba(220,248,255,0)');
      ctx.strokeStyle = g;
      ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    };
    beam(4, h, s - 4, h, 3.2);
    beam(h, 4, h, s - 4, 3.2);
  });
  const mat = new THREE.PointsMaterial({
    size: 0.13, map: starTex, color: 0xd6f8ff, transparent: true, opacity: 0.46,
    depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
  });
  waterGlints = new THREE.Points(geo, mat);
  waterGlints.frustumCulled = false;
  waterGlints.renderOrder = 7;
  tankGroup.add(waterGlints);
}

/* ------------------------------------------------------------------ */
/* Lights, room, tank                                                  */
/* ------------------------------------------------------------------ */
function buildLights() {
  scene.add(new THREE.HemisphereLight(0xcdefff, 0x2d1e16, 1.6));

  const key = new THREE.DirectionalLight(0xfff1dc, 2.3);
  keyLight = key;
  key.position.set(7, 13, 11);
  key.castShadow = true;
  key.shadow.mapSize.set(REALISM[realism].shadowSize, REALISM[realism].shadowSize);
  key.shadow.camera.left = -11;
  key.shadow.camera.right = 11;
  key.shadow.camera.top = 11;
  key.shadow.camera.bottom = -9;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 42;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.03;
  key.target.position.set(0, -0.4, 0);
  scene.add(key, key.target);

  const fill = new THREE.DirectionalLight(0x86dcff, 0.8);
  fill.position.set(-9, 5, 7);
  scene.add(fill);

  const rim = new THREE.DirectionalLight(0xffb879, 0.8);
  rim.position.set(4, 5, -9);
  scene.add(rim);
}

/* Cabinet under the tank. Three looks: wood, black, or an open stand. */
function buildCabinet(kind) {
  const g = new THREE.Group();
  let dark, mid, light, inset, trim;
  if (kind === 'wood') {
    dark = std(0x2a1b15, { rough: 0.6, metal: 0.05 });
    mid = std(0x3a2820, { rough: 0.55, metal: 0.05 });
    light = std(0x463126, { rough: 0.5, metal: 0.05 });
    inset = std(0x261812, { rough: 0.65, metal: 0.04 });
    trim = std(0xcba264, { rough: 0.28, metal: 0.85 });
  } else if (kind === 'black') {
    dark = std(0x15191d, { rough: 0.62, metal: 0.1 });
    mid = std(0x1d2227, { rough: 0.5, metal: 0.15 });
    light = std(0x232a30, { rough: 0.55, metal: 0.1 });
    inset = std(0x101418, { rough: 0.7, metal: 0.08 });
    trim = std(0x9aa6ad, { rough: 0.34, metal: 0.7 });
  } else {
    dark = std(0x4c3828, { rough: 0.66, metal: 0.04 });
    mid = std(0x7a5c41, { rough: 0.56, metal: 0.04 });
    light = std(0x62493a, { rough: 0.58, metal: 0.04 });
    inset = std(0x3b2a1e, { rough: 0.7, metal: 0.03 });
    trim = std(0xbfc7cc, { rough: 0.36, metal: 0.6 });
  }
  if (kind === 'stand') {
    // Open rimless stand: thick wood top, apron rails, sturdy legs, and a low shelf.
    addBox(g, 8.9, 0.22, 5.0, 0, -0.11, 0, mid, { cast: true, receive: true });
    addBox(g, 8.5, 0.12, 4.7, 0, -0.29, 0, dark, { cast: true, receive: true });
    addBox(g, 8.0, 0.18, 0.16, 0, -0.44, 2.14, dark, { cast: true });
    addBox(g, 8.0, 0.18, 0.16, 0, -0.44, -2.14, dark, { cast: true });
    addBox(g, 0.16, 0.18, 4.1, 4.14, -0.44, 0, dark, { cast: true });
    addBox(g, 0.16, 0.18, 4.1, -4.14, -0.44, 0, dark, { cast: true });
    for (const x of [-4.0, 4.0]) for (const z of [-2.1, 2.1]) {
      addBox(g, 0.3, 2.5, 0.3, x, -1.55, z, dark, { cast: true, receive: true });
    }
    // Low shelf under the tank
    addBox(g, 7.9, 0.16, 4.3, 0, -2.17, 0, mid, { cast: true, receive: true });
    addBox(g, 7.7, 0.08, 0.12, 0, -2.3, 2.05, dark);
    for (const z of [-2.1, 2.1]) addBox(g, 7.6, 0.12, 0.12, 0, -2.72, z, dark);
    addBox(g, 0.12, 0.12, 4.0, 4.0, -2.72, 0, dark);
  } else {
    addBox(g, 9.0, 0.24, 5.2, 0, -0.12, 0, mid, { cast: true, receive: true });
    addBox(g, 8.6, 2.3, 4.7, 0, -1.4, 0, dark, { cast: true, receive: true });
    for (const side of [-1, 1]) {
      addBox(g, 3.95, 1.72, 0.08, side * 2.06, -1.42, 2.36, light, { receive: true });
      addBox(g, 3.2, 1.08, 0.045, side * 2.06, -1.42, 2.405, inset);
      addBox(g, 0.065, 0.62, 0.07, side * 0.45, -1.3, 2.5, trim, { cast: true });
      addBox(g, 0.14, 2.3, 0.14, side * 4.25, -1.4, 2.34, light);
    }
    for (const x of [-3.85, 3.85]) for (const z of [-1.9, 1.9]) {
      addBox(g, 0.26, 0.25, 0.26, x, -2.675, z, dark, { cast: true });
    }
  }
  cabGroups[kind] = g;
  return g;
}

function buildRoomAndTank() {
  tankRoot = new THREE.Group();
  tankRoot.position.y = ROOT_Y;
  scene.add(tankRoot);

  // Floor
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 80),
    std(0x091824, { rough: 0.88, metal: 0.06 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = FLOOR_Y;
  floor.receiveShadow = true;
  scene.add(floor);

  // Room backdrop behind the tank: wallpaper wall with glowing windows
  buildBackdrop(FLOOR_Y);

  // Soft glow on the floor under the tank
  const glowTex = canvasTex(128, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(70,205,230,0.34)');
    g.addColorStop(0.45, 'rgba(40,150,190,0.12)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(23, 19),
    new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.set(0, FLOOR_Y + 0.012, 0.4);
  scene.add(glow);

  // Cabinet under the tank: one look per tank shape.
  tankRoot.add(buildCabinet('wood'));
  tankRoot.add(buildCabinet('black'));
  tankRoot.add(buildCabinet('stand'));

  // Tank
  tankGroup = new THREE.Group();
  tankRoot.add(tankGroup);

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xbdeeff, transparent: true, opacity: 0.06, roughness: 0.025, metalness: 0,
    clearcoat: 1, clearcoatRoughness: 0.025, side: THREE.DoubleSide, depthWrite: false,
  });
  const pane = (w, h, d, x, y, z, op) => {
    const m = addBox(tankGroup, w, h, d, x, y, z, glassMat.clone(), { order: 8 });
    m.material.opacity = op;
    return m;
  };
  pane(W, H, 0.05, 0, H / 2, -D / 2, 0.035);
  pane(W, H, 0.05, 0, H / 2, D / 2, 0.045);
  pane(0.05, H, D, -W / 2, H / 2, 0, 0.06);
  pane(0.05, H, D, W / 2, H / 2, 0, 0.06);
  pane(W, 0.06, D, 0, 0.04, 0, 0.06);

  const frameMat = std(0x0c1e27, { rough: 0.42, metal: 0.42 });
  frameMatRef = frameMat;
  frameGroup = new THREE.Group();
  tankGroup.add(frameGroup);
  // Bottom rim
  addBox(frameGroup, W + 0.42, 0.2, 0.27, 0, 0.06, D / 2 + 0.05, frameMat, { cast: true });
  addBox(frameGroup, W + 0.42, 0.2, 0.27, 0, 0.06, -D / 2 - 0.05, frameMat);
  addBox(frameGroup, 0.27, 0.2, D + 0.1, W / 2 + 0.05, 0.06, 0, frameMat, { cast: true });
  addBox(frameGroup, 0.27, 0.2, D + 0.1, -W / 2 - 0.05, 0.06, 0, frameMat, { cast: true });
  // Top rim
  addBox(frameGroup, W + 0.34, 0.11, 0.2, 0, H + 0.02, D / 2 + 0.02, frameMat);
  addBox(frameGroup, W + 0.34, 0.11, 0.2, 0, H + 0.02, -D / 2 - 0.02, frameMat);
  addBox(frameGroup, 0.2, 0.11, D + 0.04, W / 2 + 0.02, H + 0.02, 0, frameMat);
  addBox(frameGroup, 0.2, 0.11, D + 0.04, -W / 2 - 0.02, H + 0.02, 0, frameMat);
  // Corner posts
  for (const x of [-W / 2, W / 2]) for (const z of [-D / 2, D / 2]) {
    addBox(frameGroup, 0.085, H, 0.085, x, H / 2, z, frameMat);
  }
  // Hood on top: wood canopy for cabinet tanks, black hood for hood tanks.
  hoodMatRef = std(0x12161a, { rough: 0.42, metal: 0.3 });
  hoodCanopy = new THREE.Group();
  tankGroup.add(hoodCanopy);
  addBox(hoodCanopy, W + 0.95, 0.24, D + 0.85, 0, H + 0.52, 0, hoodMatRef, { cast: true });
  addBox(hoodCanopy, W + 0.8, 0.1, D + 0.7, 0, H + 0.66, 0, hoodMatRef, { cast: true });
  for (const side of [-1, 1]) {
    addBox(hoodCanopy, 0.16, 0.4, D + 0.6, side * (W / 2 + 0.42), H + 0.28, 0, hoodMatRef, { cast: true });
  }
  addBox(hoodCanopy, W + 0.8, 0.4, 0.16, 0, H + 0.28, -D / 2 - 0.36, hoodMatRef, { cast: true });
  addBox(hoodCanopy, W + 0.5, 0.14, 0.2, 0, H + 0.42, D / 2 + 0.28, hoodMatRef, { cast: true });
  // Lamp bar that lights the water from above
  lampBar = new THREE.Group();
  tankGroup.add(lampBar);
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xe9fbff });
  lampMat.toneMapped = false;
  addBox(lampBar, W - 0.7, 0.05, 0.3, 0, H + 0.16, 0.5, lampMat);
  addBox(lampBar, W - 0.4, 0.06, 0.36, 0, H + 0.2, 0.5, std(0x1b2429, { rough: 0.5, metal: 0.3 }));
  // Subtle glowing glass edges
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(W + 0.01, H - 0.05, D + 0.01)),
    new THREE.LineBasicMaterial({ color: 0xbbeeff, transparent: true, opacity: 0.24, depthWrite: false })
  );
  edges.position.y = H / 2;
  edges.renderOrder = 8;
  tankGroup.add(edges);

  // Soft light streaks on the front glass, so the tank reads as real glass.
  const sheenTex = canvasTex(128, (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    const g = ctx.createLinearGradient(0, 0, s, s);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.45, 'rgba(214,244,255,0.8)');
    g.addColorStop(0.55, 'rgba(214,244,255,0.8)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.save();
    ctx.translate(s / 2, s / 2);
    ctx.rotate(-0.5);
    ctx.fillRect(-s * 0.09, -s, s * 0.18, s * 2);
    ctx.fillRect(s * 0.3, -s, s * 0.05, s * 2);
    ctx.restore();
  });
  for (const side of [-1, 1]) {
    const sheen = new THREE.Mesh(
      new THREE.PlaneGeometry(W * 0.56, H * 0.94),
      new THREE.MeshBasicMaterial({
        map: sheenTex, transparent: true, opacity: 0.13, depthWrite: false,
        blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      })
    );
    sheen.position.set(side * W * 0.2, H * 0.5, D / 2 + 0.06);
    sheen.renderOrder = 9;
    tankGroup.add(sheen);
  }

  // Sand
  const sandTex = canvasTex(512, (ctx, s) => {
    ctx.fillStyle = '#d9b57d';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 7600; i++) {
      const x = Math.random() * s, y = Math.random() * s, r = Math.random() * 1.7 + 0.35;
      const light = Math.random() > 0.5;
      ctx.fillStyle = light ? `rgba(255,236,196,${Math.random() * 0.32})` : `rgba(105,76,44,${Math.random() * 0.26})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    }
  });
  sandTex.wrapS = sandTex.wrapT = THREE.RepeatWrapping;
  sandTex.repeat.set(3, 2);
  const sandMat = std(0xffffff, { rough: 0.92, metal: 0.0 });
  sandMat.map = sandTex;
  sandMat.bumpMap = sandTex;
  sandMat.bumpScale = 0.014;
  addBox(tankGroup, W - 0.3, 0.42, D - 0.3, 0, 0.21, 0, sandMat, { receive: true });

  // Pebbles
  const pebbleMats = [std(0x8c9aa0, { rough: 0.9, metal: 0.02 }), std(0xc9b08a, { rough: 0.9, metal: 0.02 }), std(0x5f6f77, { rough: 0.85, metal: 0.04 }), std(0xada49a, { rough: 0.9, metal: 0.02 })];
  const pebbleGeo = new THREE.DodecahedronGeometry(1, 0);
  for (let i = 0; i < 26; i++) {
    const m = new THREE.Mesh(pebbleGeo, pebbleMats[i % pebbleMats.length]);
    const sc = rand(0.055, 0.14);
    m.scale.set(sc, sc * rand(0.45, 0.7), sc * rand(0.8, 1.1));
    m.position.set(rand(-3.8, 3.8), SAND + 0.03, rand(-1.95, 1.85));
    m.rotation.y = rand(0, TAU);
    m.receiveShadow = true;
    tankGroup.add(m);
  }

  // Rocks
  const rockDefs = [
    [-3.48, -1.5, 0.62, 0.54, 0.54, 0x66757d, 0.4],
    [-3.02, -1.76, 0.42, 0.36, 0.44, 0x7d8b90, 1.2],
    [-3.08, -1.18, 0.3, 0.24, 0.3, 0x8d9a9c, 2.1],
    [3.58, -1.35, 0.5, 0.46, 0.46, 0x5b6b73, 0.8],
    [3.18, -1.62, 0.3, 0.26, 0.32, 0x77858a, 1.9],
  ];
  for (const [x, z, sx, sy, sz, col, ry] of rockDefs) {
    const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), std(col, { rough: 0.95, metal: 0.02 }));
    rock.position.set(x, SAND + sy * 0.52, z);
    rock.scale.set(sx, sy, sz);
    rock.rotation.set(0.12, ry, 0.1);
    rock.castShadow = true;
    rock.receiveShadow = true;
    tankGroup.add(rock);
  }

  // Little ceramic castle
  const castle = new THREE.Group();
  castle.position.set(2.72, SAND, -1.58);
  castle.scale.setScalar(0.9);
  tankGroup.add(castle);
  const stone = std(0xe3d6c0, { rough: 0.9, metal: 0.02 });
  const stoneDark = std(0xb8a88f, { rough: 0.9, metal: 0.02 });
  const roof = std(0xc8674b, { rough: 0.7, metal: 0.05 });
  addCyl(castle, 0.5, 0.56, 0.9, 0, 0.45, 0, stone, { cast: true, receive: true, seg: 20 });
  addCyl(castle, 0.56, 0.6, 0.12, 0, 0.06, 0, stoneDark, { receive: true, seg: 20 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const c = addBox(castle, 0.17, 0.18, 0.15, Math.cos(a) * 0.45, 0.98, Math.sin(a) * 0.45, stone, { cast: true });
    c.rotation.y = -a;
  }
  addCyl(castle, 0.3, 0.36, 0.44, 0.04, 1.17, 0, roof, { cast: true, seg: 16 });
  addCyl(castle, 0.22, 0.26, 1.25, -0.36, 0.625, 0.06, stone, { cast: true, seg: 16 });
  addCyl(castle, 0.3, 0.3, 0.1, -0.36, 1.27, 0.06, stoneDark, { seg: 16 });
  addCyl(castle, 0.31, 0.04, 0.46, -0.36, 1.55, 0.06, roof, { cast: true, seg: 16 });
  addBox(castle, 0.24, 0.38, 0.07, 0, 0.2, 0.53, stoneDark);
  addBox(castle, 0.1, 0.17, 0.06, -0.36, 0.84, 0.305, stoneDark);
  addBox(castle, 0.1, 0.17, 0.06, -0.36, 0.55, 0.315, stoneDark);

  // Plants
  const plantClusters = [
    { x: -3.35, z: -1.6, n: 10, h: [1.7, 2.6], colors: [0x2f9c6d, 0x43b97c, 0x1f7d5c] },
    { x: -2.42, z: -1.82, n: 7, h: [1.15, 1.85], colors: [0x277f5e, 0x3aa86e] },
    { x: 3.42, z: -1.08, n: 8, h: [1.25, 2.15], colors: [0x2b8f66, 0x4cc282, 0x7bd28a] },
    { x: 1.32, z: -1.78, n: 7, h: [0.95, 1.75], colors: [0xc9603d, 0xe07a48, 0xb44c32] },
    { x: -0.62, z: -1.92, n: 5, h: [0.7, 1.2], colors: [0x2e9568, 0x4fc085] },
    { x: 2.0, z: -1.9, n: 5, h: [0.8, 1.35], colors: [0x2f9c6d, 0x50c489] },
    { x: -3.48, z: 0.78, n: 6, h: [0.95, 1.55], colors: [0x2b8b63, 0x43b97c] },
  ];
  const leafMatCache = new Map();
  const leafMat = (c) => {
    if (!leafMatCache.has(c)) leafMatCache.set(c, std(c, { rough: 0.78, metal: 0.02, side: THREE.DoubleSide }));
    return leafMatCache.get(c);
  };
  const leafBasePts = [];
  for (const c of plantClusters) {
    const grp = new THREE.Group();
    grp.position.set(c.x, SAND - 0.02, c.z);
    tankGroup.add(grp);
    for (let i = 0; i < c.n; i++) {
      const angle = (i / c.n) * TAU + rand(-0.35, 0.35);
      const hgt = rand(c.h[0], c.h[1]);
      const wid = hgt * 0.16 + 0.05;
      const geo = makeLeafGeometry(hgt, wid, rand(0.1, 0.26));
      const mesh = new THREE.Mesh(geo, leafMat(c.colors[Math.floor(Math.random() * c.colors.length)]));
      mesh.position.set(Math.sin(angle) * 0.04, 0, Math.cos(angle) * 0.04);
      mesh.rotation.y = angle;
      const baseTilt = rand(-0.12, 0.12);
      mesh.rotation.z = baseTilt;
      leafSway.push({ mesh, base: baseTilt, phase: rand(0, TAU), amp: rand(0.035, 0.07) });
      grp.add(mesh);
    }
  }

  // Water volume (normal map for the surface and pond water)
  waterNormalTex = makeWaterNormalMap();
  const waterH = WATER - SAND;
  // Water gets lighter at the top and deeper at the bottom
  const waterGrad = canvasTex(64, (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    const g = ctx.createLinearGradient(0, 0, 0, s);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.4, 'rgba(255,255,255,0.45)');
    g.addColorStop(1, 'rgba(255,255,255,0.06)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });
  waterGrad.colorSpace = THREE.NoColorSpace;
  waterBodyMat = new THREE.MeshBasicMaterial({
    color: C_WATER_CLEAN.clone(), transparent: true, opacity: 0.24, depthWrite: false, side: THREE.FrontSide,
    alphaMap: waterGrad,
  });
  const waterBody = new THREE.Mesh(new THREE.BoxGeometry(W - 0.28, waterH, D - 0.28), waterBodyMat);
  waterBody.position.y = SAND + waterH / 2;
  waterBody.renderOrder = 2;
  tankGroup.add(waterBody);

  // Light shafts
  const shaftTex = canvasTex(64, (ctx, s) => {
    const g = ctx.createLinearGradient(0, 0, 0, s);
    g.addColorStop(0, 'rgba(255,255,255,0.62)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.16)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    // soften the sides with destination-in gradients
    ctx.globalCompositeOperation = 'destination-in';
    const h = ctx.createLinearGradient(0, 0, s, 0);
    h.addColorStop(0, 'rgba(0,0,0,0)');
    h.addColorStop(0.5, 'rgba(0,0,0,1)');
    h.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = h;
    ctx.fillRect(0, 0, s, s);
  });
  const shaftMat = new THREE.MeshBasicMaterial({
    map: shaftTex, color: 0x9fe8ff, transparent: true, opacity: 0.2, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const shaftDefs = [
    [-2.0, 2.1, -0.45, 0.95, 0.14, 3.0],
    [0.35, 2.05, -0.7, 1.15, -0.08, 3.1],
    [2.35, 2.1, -0.25, 0.85, 0.2, 2.8],
  ];
  for (const [x, y, z, wdt, ry, hgt] of shaftDefs) {
    const mat = shaftMat.clone();
    const m = new THREE.Mesh(new THREE.PlaneGeometry(wdt, hgt), mat);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    m.renderOrder = 3;
    tankGroup.add(m);
    lightShafts.push({ mesh: m, mat, phase: rand(0, TAU), x });
  }

  // Water surface
  waterSurfaceGeo = new THREE.PlaneGeometry(W - 0.26, D - 0.26, 36, 20);
  waterSurfaceGeo.rotateX(-Math.PI / 2);
  waterSurfacePositions = waterSurfaceGeo.attributes.position;
  waterSurfaceBase = [];
  for (let i = 0; i < waterSurfacePositions.count; i++) {
    waterSurfaceBase.push({ x: waterSurfacePositions.getX(i), z: waterSurfacePositions.getZ(i) });
  }
  waterSurfaceMat = new THREE.MeshPhysicalMaterial({
    color: C_SURF_CLEAN.clone(), transparent: true, opacity: 0.32, roughness: 0.04, metalness: 0.0,
    clearcoat: 1, clearcoatRoughness: 0.045, normalMap: waterNormalTex,
    normalScale: new THREE.Vector2(0.68, 0.68), envMapIntensity: 1.85,
    side: THREE.DoubleSide, depthWrite: false,
  });
  const surface = new THREE.Mesh(waterSurfaceGeo, waterSurfaceMat);
  surface.position.y = WATER;
  surface.renderOrder = 4;
  tankGroup.add(surface);

  buildSandFX();

  // Interior light
  interiorLight = new THREE.PointLight(0xeaf7ff, 12, 16, 2);
  interiorLight.position.set(0, 3.05, 0.55);
  tankRoot.add(interiorLight);

  buildGearProps();
  buildEggs();
  buildPond();
}

/* Room wall: a tall cylinder around the scene, seen from the inside. */
function buildBackdrop(floorY) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 512;
  const ctx = c.getContext('2d');
  const W2 = c.width, H2 = c.height;
  // Wall colour: deep night blue at the top, a little lighter near the floor.
  const wall = ctx.createLinearGradient(0, 0, 0, H2);
  wall.addColorStop(0, '#030c16');
  wall.addColorStop(0.45, '#0a2130');
  wall.addColorStop(0.8, '#103044');
  wall.addColorStop(1, '#071923');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, W2, H2);
  // Subtle wallpaper stripes
  for (let x = 0; x < W2; x += 32) {
    ctx.fillStyle = 'rgba(140,210,240,0.035)';
    ctx.fillRect(x, 0, 12, H2);
  }
  // Wainscot along the bottom
  ctx.fillStyle = '#061822';
  ctx.fillRect(0, 425, W2, H2 - 425);
  ctx.fillStyle = 'rgba(150,220,245,0.14)';
  ctx.fillRect(0, 425, W2, 3);

  // Four tall arched windows per tile
  for (let i = 0; i < 4; i++) {
    const cx = 128 + i * 256;
    const top = 232, bottom = 422, hw = 62;
    // Glow around the window
    const glow = ctx.createRadialGradient(cx, (top + bottom) / 2, 20, cx, (top + bottom) / 2, 190);
    glow.addColorStop(0, 'rgba(120,200,240,0.22)');
    glow.addColorStop(1, 'rgba(120,200,240,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - 200, top - 150, 400, bottom - top + 200);
    // Frame
    ctx.fillStyle = '#0a2230';
    ctx.beginPath();
    ctx.moveTo(cx - hw - 10, bottom + 16);
    ctx.lineTo(cx - hw - 10, top + 46);
    ctx.quadraticCurveTo(cx, top - 44, cx + hw + 10, top + 46);
    ctx.lineTo(cx + hw + 10, bottom + 16);
    ctx.closePath();
    ctx.fill();
    // Night sky glass
    const sky = ctx.createLinearGradient(0, top, 0, bottom);
    sky.addColorStop(0, '#0d3a5c');
    sky.addColorStop(0.55, '#2a7ba7');
    sky.addColorStop(1, '#7ccbe4');
    ctx.fillStyle = sky;
    ctx.beginPath();
    ctx.moveTo(cx - hw, bottom);
    ctx.lineTo(cx - hw, top + 46);
    ctx.quadraticCurveTo(cx, top - 30, cx + hw, top + 46);
    ctx.lineTo(cx + hw, bottom);
    ctx.closePath();
    ctx.fill();
    // Moon and stars
    ctx.fillStyle = 'rgba(230,248,255,0.85)';
    ctx.beginPath();
    ctx.arc(cx + 26, top + 30, 9, 0, TAU);
    ctx.fill();
    for (let s = 0; s < 9; s++) {
      ctx.fillStyle = `rgba(220,245,255,${0.35 + Math.random() * 0.5})`;
      ctx.beginPath();
      ctx.arc(cx - 48 + Math.random() * 96, top + 18 + Math.random() * 110, 1.4, 0, TAU);
      ctx.fill();
    }
    // Water line at the bottom of the window (it is a rainy night)
    ctx.fillStyle = 'rgba(20,60,84,0.45)';
    ctx.fillRect(cx - hw, bottom - 34, hw * 2, 34);
    // Mullions
    ctx.strokeStyle = '#0b2432';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(cx, top - 6);
    ctx.lineTo(cx, bottom);
    ctx.moveTo(cx - hw, top + 104);
    ctx.lineTo(cx + hw, top + 104);
    ctx.moveTo(cx - hw, top + 158);
    ctx.lineTo(cx + hw, top + 158);
    ctx.stroke();
    // Sill
    ctx.fillStyle = '#123246';
    ctx.fillRect(cx - hw - 18, bottom + 2, hw * 2 + 36, 9);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(5, 1);
  const wallGeo = new THREE.CylinderGeometry(30, 30, 30, 64, 1, true);
  const wallMat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, depthWrite: false });
  wallMat.toneMapped = false;
  const wallMesh = new THREE.Mesh(wallGeo, wallMat);
  wallMesh.position.set(0, floorY + 15, 0);
  wallMesh.renderOrder = -5;
  scene.add(wallMesh);
}

/* Rack on the right side of the room. It shows the other tanks and ponds
   you own, plus a clickable empty slot to add a new home. */
function buildRack() {
  rackGroup = new THREE.Group();
  scene.add(rackGroup);
  const wood = std(0x3a2820, { rough: 0.55, metal: 0.05 });
  const woodDark = std(0x2a1b15, { rough: 0.6, metal: 0.05 });
  const cx = (RACK.cols[0] + RACK.cols[1]) / 2;
  const spanW = (RACK.cols[1] - RACK.cols[0]) + RACK.w + 0.6;
  const backZ = RACK.z - RACK.d / 2 - 0.26;
  addBox(rackGroup, spanW, 8.2, 0.14, cx, 0.95, backZ, woodDark, { receive: true });
  addBox(rackGroup, 0.16, 8.2, RACK.d + 0.6, cx - spanW / 2 + 0.08, 0.95, RACK.z - 0.1, wood, { cast: true });
  addBox(rackGroup, 0.16, 8.2, RACK.d + 0.6, cx + spanW / 2 - 0.08, 0.95, RACK.z - 0.1, wood, { cast: true });
  addBox(rackGroup, spanW, 0.18, RACK.d + 0.6, cx, 5.05, RACK.z - 0.1, wood, { cast: true });
  for (const y of RACK.rows) {
    addBox(rackGroup, spanW - 0.2, 0.14, RACK.d + 0.5, cx, y - 0.07, RACK.z - 0.08, wood, { cast: true, receive: true });
  }
  // A soft warm lamp so the shelf tanks read well in the dark room
  const lamp = new THREE.PointLight(0xfff0dc, 8, 10, 2);
  lamp.position.set(cx, 2.6, RACK.z + 1.9);
  rackGroup.add(lamp);
  roomHomesGroup = new THREE.Group();
  rackGroup.add(roomHomesGroup);
}

function disposeDeep(obj) {
  obj.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) m.dispose();
    }
  });
}

function addMiniFish(parent, color, x, y, z, sc = 1) {
  const g = new THREE.Group();
  // Shelf homes sit in dim light, so the little fish carry their own warm colour.
  const mat = new THREE.MeshStandardMaterial({
    color, roughness: 0.5, metalness: 0.03, envMapIntensity: 0.25,
    emissive: new THREE.Color(color), emissiveIntensity: 0.85,
  });
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), mat);
  body.scale.set(0.21, 0.125, 0.09);
  g.add(body);
  const belly = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), std(0xffe0ad, { rough: 0.42, metal: 0.04 }));
  belly.scale.set(0.12, 0.062, 0.062);
  belly.position.set(0.035, -0.045, 0);
  g.add(belly);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.105, 0.22, 8), mat);
  tail.rotation.z = -Math.PI / 2;
  tail.position.x = -0.27;
  tail.scale.z = 0.38;
  g.add(tail);
  const fin = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.13, 6), mat);
  fin.rotation.z = 0.3;
  fin.position.set(0.02, 0.118, 0);
  fin.scale.z = 0.32;
  g.add(fin);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 6), new THREE.MeshBasicMaterial({ color: 0x12161a }));
    eye.position.set(0.142, 0.024, side * 0.072);
    g.add(eye);
  }
  g.position.set(x, y, z);
  g.scale.setScalar(sc);
  g.rotation.y = rand(-0.5, 0.5);
  // Draw the fish over the see-through water box so their real colours show.
  g.traverse((o) => { if (o.isMesh) o.renderOrder = 4; });
  parent.add(g);
  roomFishAnim.push({ mesh: g, x0: x, phase: rand(0, TAU), speed: rand(0.5, 0.9), amp: rand(0.06, 0.12) });
}

function buildMiniHome(home, x, y, z, parent) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  const w = RACK.w, h = RACK.h, d = RACK.d;
  // A bigger home shows a bigger model on the shelf, like its real size.
  const sizeScale = clamp(0.88 + 0.062 * (Number(home.size) || 1), 0.94, 1.05);
  g.scale.setScalar(sizeScale);
  const hit = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.34, h + 0.34, d + 0.45),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false })
  );
  hit.position.y = h / 2;
  hit.userData.homeId = home.id;
  g.add(hit);
  homeHits.push(hit);
  homeSlots.set(home.id, new THREE.Vector3(x, y + h * 0.46 * sizeScale, z));

  const shape = home.shape || (home.kind === 'pond' ? 'pond' : 'hood');
  const dirty = clamp((70 - (Number(home.water) || 100)) / 55, 0, 1);
  const waterCol = new THREE.Color(0x27a3cf).lerp(new THREE.Color(0x55784a), dirty);
  const waterMat = new THREE.MeshBasicMaterial({ color: waterCol, transparent: true, opacity: 0.32 + dirty * 0.22, depthWrite: false });
  waterMat.toneMapped = false;
  const cols = home.fishColors && home.fishColors.length ? home.fishColors : [0xffb16a];
  const glassMat = new THREE.MeshBasicMaterial({ color: 0xa7e6ff, transparent: true, opacity: 0.1, depthWrite: false });
  const edgeMat = new THREE.LineBasicMaterial({ color: 0xbbeeff, transparent: true, opacity: 0.3, depthWrite: false });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xf2fdff });
  lampMat.toneMapped = false;
  const sandMat = std(0xd9b57d, { rough: 0.95, metal: 0 });

  if (shape === 'pond' || shape === 'lily') {
    // Round stone pond bowl (Lily Pond is bigger with more pads and flowers)
    const bowl = new THREE.Group();
    bowl.scale.setScalar(shape === 'lily' ? 1.08 : 1);
    g.add(bowl);
    addCyl(bowl, 0.86, 0.72, 0.78, 0, 0.39, 0, std(0x6f7d82, { rough: 0.92, metal: 0.03 }), { seg: 26 });
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.13, 10, 30), std(0x8b9799, { rough: 0.9, metal: 0.03 }));
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.8;
    bowl.add(rim);
    const water = new THREE.Mesh(new THREE.CircleGeometry(0.74, 30), waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = 0.8;
    water.renderOrder = 4;
    bowl.add(water);
    const padDefs = shape === 'lily'
      ? [[-0.3, 0.14, 0.2], [0.27, -0.22, 0.16], [0.06, 0.3, 0.15], [0.4, 0.16, 0.12], [-0.2, -0.34, 0.14]]
      : [[-0.3, 0.14, 0.2], [0.27, -0.22, 0.16]];
    for (const [px, pz, r] of padDefs) {
      const pad = new THREE.Mesh(
        new THREE.CircleGeometry(r, 12, 0.4, TAU - 0.8),
        std(0x3fb871, { rough: 0.7, metal: 0.03, side: THREE.DoubleSide })
      );
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(px, 0.815, pz);
      bowl.add(pad);
    }
    if (shape === 'lily') {
      for (const [px, pz] of [[-0.12, 0.12], [0.2, -0.1]]) {
        const fl = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), std(0xff9ec4, { rough: 0.5, metal: 0.02 }));
        fl.scale.set(1.3, 0.55, 1.3);
        fl.position.set(px, 0.87, pz);
        bowl.add(fl);
      }
    } else {
      // Cattails on the garden pond
      for (const [px, pz] of [[-0.62, -0.35], [0.6, -0.4], [0.7, 0.25]]) {
        addCyl(bowl, 0.02, 0.025, 0.95, px, 1.15, pz, std(0x4c9a58, { rough: 0.8, metal: 0.02 }), { seg: 6 });
        addCyl(bowl, 0.065, 0.065, 0.24, px, 1.68, pz, std(0x7a4a24, { rough: 0.9, metal: 0.02 }), { seg: 8 });
      }
    }
    cols.slice(0, 3).forEach((c, i) => addMiniFish(bowl, c, -0.24 + i * 0.28, 0.84, 0.22 - i * 0.2, 0.9));
    return;
  }

  const woodMat = std(0x3a2820, { rough: 0.55, metal: 0.05 });
  const woodDark = std(0x2a1b15, { rough: 0.6, metal: 0.05 });
  const frameMat = std(shape === 'hood' ? 0x12161a : shape === 'rimless' ? 0x1c2429 : 0x2b1b12, {
    rough: 0.45, metal: shape === 'hood' || shape === 'rimless' ? 0.4 : 0.15,
  });

  if (shape === 'corner') {
    // Six-sided corner tank on a wood cabinet with a wood hood
    const R = w * 0.6, th = h - 0.46;
    const base = addCyl(g, R + 0.05, R + 0.05, 0.22, 0, 0.13, 0, woodMat, { seg: 6 });
    base.rotation.y = Math.PI / 6;
    base.castShadow = true;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(R, R, th, 6), glassMat);
    body.position.y = 0.24 + th / 2;
    body.rotation.y = Math.PI / 6;
    body.renderOrder = 8;
    g.add(body);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.CylinderGeometry(R, R, th, 6)), edgeMat);
    edges.position.y = 0.24 + th / 2;
    edges.rotation.y = Math.PI / 6;
    g.add(edges);
    const wh = th * 0.66;
    const water = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.08, R - 0.08, wh, 6), waterMat);
    water.position.y = 0.28 + wh / 2;
    water.rotation.y = Math.PI / 6;
    water.renderOrder = 3;
    g.add(water);
    const cap = addCyl(g, R + 0.1, R + 0.1, 0.18, 0, h + 0.05, 0, woodDark, { seg: 6 });
    cap.rotation.y = Math.PI / 6;
    addBox(g, w * 0.72, 0.05, 0.14, 0, h - 0.06, 0.12, lampMat);
    for (let i = 0; i < Math.min(cols.length, 6); i++) {
      addMiniFish(g, cols[i], -0.3 + (i % 2) * 0.6, 0.62 + Math.floor(i / 2) * 0.36, 0.2 - (i % 2) * 0.16, 0.9);
    }
    return;
  }

  // Rectangular tanks
  const baseH = shape === 'cabinet' ? 0.3 : shape === 'rimless' ? 0.05 : 0.12;
  const gh = h - baseH;
  const cy = baseH + gh / 2;
  if (shape === 'cabinet') {
    addBox(g, w + 0.16, baseH, d + 0.16, 0, baseH / 2, 0, woodMat, { cast: true });
    addBox(g, w + 0.1, 0.05, d + 0.1, 0, baseH + gh + 0.02, 0, woodDark);
  } else if (shape === 'rimless') {
    addBox(g, w + 0.1, baseH, d + 0.1, 0, baseH / 2, 0, frameMat);
  } else {
    addBox(g, w + 0.12, baseH, d + 0.12, 0, baseH / 2, 0, frameMat);
    addBox(g, w + 0.08, 0.07, d + 0.08, 0, h, 0, frameMat);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      addBox(g, 0.05, gh, 0.05, sx * (w / 2), cy, sz * (d / 2), frameMat);
    }
  }
  const glass = addBox(g, w, gh, d, 0, cy, 0, glassMat);
  glass.renderOrder = 8;
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, gh, d)), edgeMat);
  edges.position.y = cy;
  g.add(edges);
  addBox(g, w - 0.1, 0.14, d - 0.1, 0, baseH + 0.07, 0, sandMat);
  const wh = gh * 0.72;
  const water = addBox(g, w - 0.12, wh, d - 0.12, 0, baseH + 0.13 + wh / 2, 0, waterMat);
  water.renderOrder = 3;
  // Light and hood on top
  if (shape === 'rimless') {
    addBox(g, w - 0.1, 0.06, 0.2, 0, h + 0.18, 0, frameMat);
    addBox(g, w - 0.24, 0.05, 0.14, 0, h + 0.14, 0, lampMat);
  } else {
    addBox(g, w + 0.2, 0.18, d + 0.2, 0, h + 0.14, 0, shape === 'cabinet' ? woodDark : frameMat, { cast: true });
    addBox(g, w - 0.24, 0.05, 0.14, 0, h + 0.03, 0.05, lampMat);
  }
  for (let i = 0; i < Math.min(cols.length, 6); i++) {
    const fxp = -0.46 + (i % 3) * 0.46 + (i > 2 ? 0.1 : -0.08);
    const fyp = 0.56 + Math.floor(i / 3) * (wh * 0.46);
    const fzp = -0.2 + (i % 2) * 0.32;
    addMiniFish(g, cols[i], fxp, fyp, fzp, 0.9);
  }
}

function buildAddSlot(x, y, z, parent) {
  const w = RACK.w, h = RACK.h, d = RACK.d;
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  const hit = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.16, h + 0.2, d + 0.45),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false })
  );
  hit.position.y = h / 2;
  hit.userData.homeAdd = true;
  g.add(hit);
  homeHits.push(hit);
  const pane = addBox(g, w, h, d, 0, h / 2, 0, new THREE.MeshBasicMaterial({ color: 0x7fe6ff, transparent: true, opacity: 0.06, depthWrite: false }));
  pane.renderOrder = 8;
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d)),
    new THREE.LineBasicMaterial({ color: 0x7fe6ff, transparent: true, opacity: 0.55, depthWrite: false })
  );
  edges.position.y = h / 2;
  g.add(edges);
  const plusMat = new THREE.MeshBasicMaterial({ color: 0x8fe9ff });
  plusMat.toneMapped = false;
  addBox(g, 0.62, 0.1, 0.07, 0, h / 2, d / 2 + 0.03, plusMat);
  addBox(g, 0.1, 0.62, 0.07, 0, h / 2, d / 2 + 0.03, plusMat);
}

/** Show the other homes on the room rack. homes: [{ id, kind, water, fishColors }] */
export function setRoomHomes(homes) {
  if (!roomHomesGroup) return;
  for (const c of [...roomHomesGroup.children]) {
    roomHomesGroup.remove(c);
    disposeDeep(c);
  }
  homeHits = [];
  roomFishAnim = [];
  homeSlots.clear();
  const list = Array.isArray(homes) ? homes.slice(0, RACK_SLOTS) : [];
  let i = 0;
  const cols = RACK.cols.length;
  for (const h of list) {
    buildMiniHome(h, RACK.cols[i % cols], RACK.rows[Math.floor(i / cols)], RACK.z, roomHomesGroup);
    i++;
  }
  if (i < RACK_SLOTS) {
    // First free slot: click it to add a new tank or pond
    buildAddSlot(RACK.cols[i % cols], RACK.rows[Math.floor(i / cols)], RACK.z, roomHomesGroup);
    i++;
  }
  roomSlotCount = i;
  applyCamera();
}

function pickHomeAt(clientX, clientY) {
  if (!homeHits.length) return null;
  const rect = canvasEl.getBoundingClientRect();
  ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(ndc, camera);
  const hits = raycaster.intersectObjects(homeHits, false);
  if (!hits.length) return null;
  const ud = hits[0].object.userData;
  return ud.homeAdd ? { add: true } : { id: ud.homeId };
}

/* Garden pond: a round stone pool that replaces the glass tank for pond homes. */
function buildPond() {
  const R = 3.9;
  pondGroup = new THREE.Group();
  pondGroup.visible = false;
  tankRoot.add(pondGroup);

  const stone = std(0x6f7d82, { rough: 0.92, metal: 0.03 });
  const stoneDark = std(0x3d4a51, { rough: 0.95, metal: 0.03 });
  const stoneLight = std(0x95a1a2, { rough: 0.9, metal: 0.03 });

  // Round stone base and basin
  addCyl(pondGroup, R + 0.5, R + 0.66, 2.95, 0, -1.48, 0, stoneDark, { cast: true, receive: true, seg: 44 });
  addCyl(pondGroup, R + 0.36, R + 0.44, 0.3, 0, -0.04, 0, stone, { cast: true, receive: true, seg: 44 });

  // Inner basin wall and floor
  const wall = new THREE.Mesh(
    new THREE.CylinderGeometry(R + 0.02, R - 0.12, 3.24, 52, 1, true),
    std(0x33434b, { rough: 0.95, metal: 0.02, side: THREE.DoubleSide })
  );
  wall.position.y = SAND + 1.62;
  pondGroup.add(wall);
  const bed = new THREE.Mesh(
    new THREE.CircleGeometry(R - 0.08, 44),
    std(0x4c5a55, { rough: 0.95, metal: 0.02 })
  );
  bed.rotation.x = -Math.PI / 2;
  bed.position.y = SAND + 0.03;
  bed.receiveShadow = true;
  pondGroup.add(bed);

  // Stone rim: a ring plus cap stones
  const rim = new THREE.Mesh(new THREE.TorusGeometry(R + 0.16, 0.3, 14, 72), stone);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = WATER + 0.22;
  rim.castShadow = true;
  rim.receiveShadow = true;
  pondGroup.add(rim);
  const capGeo = new THREE.BoxGeometry(0.66, 0.22, 0.46);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    const cap = new THREE.Mesh(capGeo, i % 3 === 0 ? stoneLight : i % 3 === 1 ? stone : stoneDark);
    cap.position.set(Math.cos(a) * (R + 0.16), WATER + 0.4, Math.sin(a) * (R + 0.16));
    cap.rotation.y = -a;
    cap.castShadow = true;
    pondGroup.add(cap);
  }
  // A few rocks on the ground beside the pond
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  for (const [a, dist, sc] of [[0.5, R + 0.95, 0.4], [2.5, R + 1.0, 0.32], [4.4, R + 0.9, 0.36], [5.4, R + 1.05, 0.28]]) {
    const rock = new THREE.Mesh(rockGeo, stone);
    rock.position.set(Math.cos(a) * dist, -0.1, Math.sin(a) * dist);
    rock.scale.set(sc, sc * 0.7, sc);
    rock.rotation.y = a;
    rock.castShadow = true;
    pondGroup.add(rock);
  }

  // Water surface (a moving sheet, so waves roll across the pond)
  pondSurfaceGeo = makeDiscGeometry(R, 34);
  pondSurfacePositions = pondSurfaceGeo.attributes.position;
  pondSurfaceBase = [];
  for (let i = 0; i < pondSurfacePositions.count; i++) {
    pondSurfaceBase.push({ x: pondSurfacePositions.getX(i), z: pondSurfacePositions.getZ(i), edge: Math.min(1, Math.hypot(pondSurfacePositions.getX(i), pondSurfacePositions.getZ(i)) / R) });
  }
  pondWaterMat = new THREE.MeshPhysicalMaterial({
    color: C_POND_CLEAN.clone(), transparent: true, opacity: 0.64, roughness: 0.05, metalness: 0.0,
    clearcoat: 1, clearcoatRoughness: 0.05, normalMap: waterNormalTex,
    normalScale: new THREE.Vector2(0.6, 0.6), envMapIntensity: 1.4,
    side: THREE.DoubleSide, depthWrite: false,
  });
  const water = new THREE.Mesh(pondSurfaceGeo, pondWaterMat);
  water.position.y = WATER;
  water.renderOrder = 4;
  pondGroup.add(water);
  // Algae scum that builds up on the pond when the water gets dirty
  pondScumMat = new THREE.MeshBasicMaterial({ map: makeGrimeTexture(), transparent: true, opacity: 0, depthWrite: false });
  const scum = new THREE.Mesh(new THREE.CircleGeometry(R - 0.06, 48), pondScumMat);
  scum.rotation.x = -Math.PI / 2;
  scum.position.y = WATER + 0.022;
  scum.renderOrder = 5;
  scum.visible = false;
  pondScum = scum;
  pondGroup.add(scum);

  // Ripple rings drifting on the water
  const rippleMat = new THREE.MeshBasicMaterial({ color: 0xcdf3ff, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
  for (let i = 0; i < 4; i++) {
    const a = rand(0, TAU), d = rand(0.5, R - 1.1);
    const m = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.4, 32), rippleMat.clone());
    m.rotation.x = -Math.PI / 2;
    m.position.set(Math.cos(a) * d, WATER + 0.012, Math.sin(a) * d);
    m.renderOrder = 5;
    pondGroup.add(m);
    pondRipples.push({ mesh: m, phase: rand(0, TAU), speed: rand(0.5, 0.9) });
  }

  // Lily pads with two lotus flowers
  const padCols = [0x2f9c5e, 0x3fb871, 0x267f52];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + rand(-0.3, 0.3);
    const d = rand(R * 0.34, R * 0.8);
    const pad = new THREE.Group();
    pad.position.set(Math.cos(a) * d, WATER + 0.035, Math.sin(a) * d);
    pad.rotation.y = rand(0, TAU);
    const r = rand(0.34, 0.56);
    const leaf = new THREE.Mesh(
      new THREE.CircleGeometry(r, 16, 0.4, TAU - 0.8),
      std(padCols[i % padCols.length], { rough: 0.7, metal: 0.03, side: THREE.DoubleSide })
    );
    leaf.rotation.x = -Math.PI / 2;
    pad.add(leaf);
    pondGroup.add(pad);
    pondPads.push({ mesh: pad, baseY: WATER + 0.035, phase: rand(0, TAU) });
    if (i === 1 || i === 3 || i === 5 || i === 7) {
      const flower = new THREE.Group();
      const petalMat = std(i === 1 || i === 5 ? 0xffb7d2 : 0xfff0f5, { rough: 0.55, metal: 0.02 });
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), std(0xffd166, { rough: 0.5, metal: 0.05 }));
      core.position.y = 0.09;
      flower.add(core);
      for (let p = 0; p < 7; p++) {
        const pa = (p / 7) * TAU;
        const petal = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), petalMat);
        petal.scale.set(0.62, 0.42, 1.25);
        petal.position.set(Math.cos(pa) * 0.16, 0.06, Math.sin(pa) * 0.16);
        petal.rotation.y = -pa + Math.PI / 2;
        petal.rotation.x = -0.5;
        flower.add(petal);
      }
      flower.position.set(rand(-0.1, 0.1), 0.03, rand(-0.1, 0.1));
      pad.add(flower);
    }
  }

  // Cattails: only shown for the Garden Pond, like its shop picture
  pondReeds = new THREE.Group();
  pondGroup.add(pondReeds);
  const stemMat = std(0x4c9a58, { rough: 0.8, metal: 0.02 });
  const headMat = std(0x7a4a24, { rough: 0.9, metal: 0.02 });
  for (const [a, dist] of [[1.15, R - 0.55], [4.2, R - 0.6]]) {
    const clump = new THREE.Group();
    clump.position.set(Math.cos(a) * dist, SAND + 0.05, Math.sin(a) * dist);
    pondReeds.add(clump);
    for (let i = 0; i < 6; i++) {
      const ox = rand(-0.32, 0.32), oz = rand(-0.3, 0.3);
      const hgt = rand(2.5, 3.4);
      const stem = addCyl(clump, 0.03, 0.035, hgt, ox, hgt / 2, oz, stemMat, { seg: 6 });
      stem.rotation.z = rand(-0.07, 0.07);
      if (i < 4) {
        addCyl(clump, 0.09, 0.09, 0.5, ox, hgt + 0.2, oz, headMat, { seg: 8 });
      } else {
        const leaf = new THREE.Mesh(
          makeLeafGeometry(hgt * 0.82, 0.1, rand(0.08, 0.2)),
          std(0x3f9a5c, { rough: 0.8, metal: 0.02, side: THREE.DoubleSide })
        );
        leaf.position.set(ox, 0, oz);
        leaf.rotation.y = rand(0, TAU);
        leafSway.push({ mesh: leaf, base: rand(-0.1, 0.1), phase: rand(0, TAU), amp: 0.04 });
        clump.add(leaf);
      }
    }
  }

  // Reeds at the back of the pond
  const reedDefs = [
    { a: 2.35, d: R - 0.5, n: 9, h: [2.3, 3.3], cols: [0x2f9c6d, 0x49b97f] },
    { a: 3.6, d: R - 0.45, n: 8, h: [2.0, 3.0], cols: [0x2b8f66, 0x5cc98a] },
    { a: 1.35, d: R - 0.6, n: 6, h: [1.7, 2.5], cols: [0x338f62, 0x4fc085] },
    { a: 5.8, d: R - 0.55, n: 6, h: [1.6, 2.4], cols: [0x2f9c6d, 0x77cf8d] },
  ];
  for (const rd of reedDefs) {
    const grp = new THREE.Group();
    grp.position.set(Math.cos(rd.a) * rd.d, SAND + 0.02, Math.sin(rd.a) * rd.d);
    pondGroup.add(grp);
    for (let i = 0; i < rd.n; i++) {
      const ang = (i / rd.n) * TAU + rand(-0.4, 0.4);
      const hgt = rand(rd.h[0], rd.h[1]);
      const mesh = new THREE.Mesh(
        makeLeafGeometry(hgt, hgt * 0.1 + 0.04, rand(0.06, 0.18)),
        std(rd.cols[Math.floor(Math.random() * rd.cols.length)], { rough: 0.78, metal: 0.02, side: THREE.DoubleSide })
      );
      mesh.position.set(Math.sin(ang) * 0.08, 0, Math.cos(ang) * 0.08);
      mesh.rotation.y = ang;
      const baseTilt = rand(-0.08, 0.08);
      mesh.rotation.z = baseTilt;
      leafSway.push({ mesh, base: baseTilt, phase: rand(0, TAU), amp: rand(0.03, 0.06) });
      grp.add(mesh);
    }
  }
}

function makeLeafGeometry(height, width, bend) {
  const geo = new THREE.PlaneGeometry(width, height, 1, 8);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = (y + height / 2) / height;
    const taper = (0.58 + 0.42 * Math.sin(Math.PI * Math.min(1, t))) * (1 - Math.pow(t, 2.4));
    pos.setX(i, pos.getX(i) * Math.max(0.02, taper));
    pos.setZ(i, bend * t * t * height);
    pos.setY(i, y + height / 2);
  }
  geo.computeVertexNormals();
  return geo;
}

/* ------------------------------------------------------------------ */
/* Gear props & bubbles                                                */
/* ------------------------------------------------------------------ */
function buildGearProps() {
  const dark = std(0x0e2029, { rough: 0.4, metal: 0.4 });
  const tubeMat = std(0xaac6cf, { rough: 0.25, metal: 0.25, transparent: true, opacity: 0.5 });

  // Power filter (right back rim)
  filterProps = new THREE.Group();
  addBox(filterProps, 0.76, 0.56, 0.42, 3.32, 3.96, -2.05, dark);
  addBox(filterProps, 0.6, 0.1, 0.46, 3.32, 4.27, -2.05, dark);
  filterLedMat = new THREE.MeshBasicMaterial({ color: 0x7dffc0 });
  addBox(filterProps, 0.11, 0.035, 0.11, 3.13, 4.325, -1.86, filterLedMat);
  addBox(filterProps, 0.56, 0.07, 0.34, 3.02, 3.63, -1.84, dark);
  addCyl(filterProps, 0.055, 0.055, 2.5, 3.52, 2.55, -2.0, tubeMat, { seg: 10 });
  addBox(filterProps, 0.09, 0.25, 0.09, 3.52, 1.2, -2.0, dark);
  tankGroup.add(filterProps);
  filterProps.visible = false;

  // Heater (left back)
  heaterProps = new THREE.Group();
  heaterGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffb36b, emissive: 0xff6a2a, emissiveIntensity: 1.2, roughness: 0.2, metalness: 0.1,
    transparent: true, opacity: 0.86,
  });
  addCyl(heaterProps, 0.09, 0.09, 1.9, -3.74, 1.75, -1.92, heaterGlowMat, { seg: 12 });
  addCyl(heaterProps, 0.12, 0.12, 0.15, -3.74, 2.76, -1.92, dark, { seg: 12 });
  addCyl(heaterProps, 0.12, 0.12, 0.15, -3.74, 0.74, -1.92, dark, { seg: 12 });
  addBox(heaterProps, 0.14, 0.1, 0.2, -3.74, 2.35, -2.14, dark);
  addBox(heaterProps, 0.14, 0.1, 0.2, -3.74, 1.15, -2.14, dark);
  heaterLight = new THREE.PointLight(0xff9a5a, 5, 4.5, 2);
  heaterLight.position.set(-3.25, 1.65, -1.5);
  heaterProps.add(heaterLight);
  tankGroup.add(heaterProps);
  heaterProps.visible = false;

  // Air pump airstone (left back)
  airProps = new THREE.Group();
  airStoneMat = std(0x8fa3a8, { rough: 0.85, metal: 0.1 });
  airStoneMat.emissive = new THREE.Color(0x86e6ff);
  airStoneMat.emissiveIntensity = 0.16;
  addCyl(airProps, 0.2, 0.24, 0.17, -3.0, SAND + 0.085, -1.7, airStoneMat, { seg: 14 });
  addCyl(airProps, 0.035, 0.035, 2.9, -3.22, 1.95, -1.95, tubeMat, { seg: 8, rotZ: 0.06 });
  tankGroup.add(airProps);
  airProps.visible = false;

  // LED lamp bar
  ledProps = new THREE.Group();
  addBox(ledProps, 5.6, 0.085, 0.32, 0, 4.64, 0.55, dark);
  addBox(ledProps, 0.07, 0.46, 0.07, -2.7, 4.42, 0.55, dark);
  addBox(ledProps, 0.07, 0.46, 0.07, 2.7, 4.42, 0.55, dark);
  lampGlowMat = new THREE.MeshBasicMaterial({ color: 0xe2f9ff });
  addBox(ledProps, 5.2, 0.03, 0.2, 0, 4.59, 0.55, lampGlowMat);
  tankGroup.add(ledProps);
  ledProps.visible = false;

  // Bubble emitters
  filterBubbles = createBubbleEmitter(3.05, -1.62, 26, 0.14);
  airBubbles = createBubbleEmitter(-3.0, -1.68, 34, 0.13);
  filterBubbles.ripple = true;
  airBubbles.ripple = true;
  filterBubbles.points.visible = false;
  airBubbles.points.visible = false;
  // A few loose bubbles that rise through the whole tank.
  roamBubbles = createRoamBubbles();
}

function createBubbleEmitter(x, z, count, size) {
  const bubbleTex = canvasTex(64, (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    const g = ctx.createRadialGradient(s * 0.38, s * 0.34, 2, s * 0.5, s * 0.5, s * 0.46);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.25, 'rgba(190,240,255,0.25)');
    g.addColorStop(0.72, 'rgba(160,230,255,0.22)');
    g.addColorStop(0.86, 'rgba(225,250,255,0.85)');
    g.addColorStop(1, 'rgba(220,250,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(s / 2, s / 2, s * 0.46, 0, TAU);
    ctx.fill();
  });
  const positions = new Float32Array(count * 3);
  const data = [];
  const top = WATER - 0.05 - (SAND + 0.05);
  for (let i = 0; i < count; i++) {
    const d = {
      x0: rand(-0.14, 0.14), z0: rand(-0.12, 0.12), y: Math.random() * top,
      speed: rand(0.32, 0.75), phase: rand(0, TAU), wobble: rand(0.02, 0.06),
    };
    data.push(d);
    positions[i * 3] = d.x0;
    positions[i * 3 + 1] = d.y;
    positions[i * 3 + 2] = d.z0;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    size, map: bubbleTex, transparent: true, opacity: 0.82, depthWrite: false,
    color: 0xe2f8ff, sizeAttenuation: true, alphaTest: 0.01,
  });
  const points = new THREE.Points(geo, mat);
  points.position.set(x, SAND + 0.05, z);
  points.frustumCulled = false;
  points.renderOrder = 9;
  tankGroup.add(points);
  return { points, data, count, top, rangeX: 0.14, rangeZ: 0.12, ripple: false };
}

// Slow loose bubbles from the plants and sand, so the water always feels alive.
function createRoamBubbles() {
  const count = 18;
  const bubbleTex = canvasTex(64, (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    const g = ctx.createRadialGradient(s * 0.38, s * 0.34, 2, s * 0.5, s * 0.5, s * 0.46);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.25, 'rgba(190,240,255,0.25)');
    g.addColorStop(0.72, 'rgba(160,230,255,0.22)');
    g.addColorStop(0.86, 'rgba(225,250,255,0.85)');
    g.addColorStop(1, 'rgba(220,250,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(s / 2, s / 2, s * 0.46, 0, TAU);
    ctx.fill();
  });
  const positions = new Float32Array(count * 3);
  const data = [];
  const top = WATER - SAND - 0.16;
  for (let i = 0; i < count; i++) {
    const d = {
      x0: rand(-3.6, 3.6), z0: rand(-1.75, 1.75), y: Math.random() * top,
      speed: rand(0.14, 0.36), phase: rand(0, TAU), wobble: rand(0.04, 0.11),
    };
    data.push(d);
    positions[i * 3] = d.x0;
    positions[i * 3 + 1] = d.y;
    positions[i * 3 + 2] = d.z0;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    size: 0.085, map: bubbleTex, transparent: true, opacity: 0.62, depthWrite: false,
    color: 0xd8f6ff, sizeAttenuation: true, alphaTest: 0.01,
  });
  const points = new THREE.Points(geo, mat);
  points.position.set(0, SAND + 0.05, 0);
  points.frustumCulled = false;
  points.renderOrder = 9;
  tankGroup.add(points);
  return { points, data, count, top, rangeX: 3.6, rangeZ: 1.75, ripple: false };
}

function buildEggs() {
  eggGroup = new THREE.Group();
  eggGroup.position.set(1.32, 1.18, -1.18);
  eggBaseY = eggGroup.position.y;
  const eggMat = new THREE.MeshStandardMaterial({
    color: 0xfff0c2, emissive: 0xffb347, emissiveIntensity: 0.7, roughness: 0.25, metalness: 0.05,
    transparent: true, opacity: 0.93,
  });
  const geo = new THREE.SphereGeometry(1, 12, 10);
  const offsets = [
    [0, 0, 0, 0.08], [0.15, 0.07, 0.04, 0.065], [-0.14, 0.05, 0.05, 0.07], [0.05, 0.17, 0.02, 0.06],
    [-0.05, -0.1, 0.08, 0.07], [0.17, -0.08, 0.02, 0.058], [-0.17, -0.05, 0.03, 0.055], [0.02, 0.07, -0.08, 0.06],
  ];
  for (const [x, y, z, r] of offsets) {
    const m = new THREE.Mesh(geo, eggMat);
    m.position.set(x, y, z);
    m.scale.setScalar(r);
    eggGroup.add(m);
  }
  eggGroup.visible = false;
  tankGroup.add(eggGroup);
}

/* ------------------------------------------------------------------ */
/* Fish geometry & models                                              */
/* ------------------------------------------------------------------ */
function buildFinGeometries() {
  const fan = new THREE.Shape();
  fan.moveTo(0, 0.12);
  fan.bezierCurveTo(-0.25, 0.28, -0.52, 0.58, -0.86, 0.62);
  fan.quadraticCurveTo(-0.78, 0.3, -0.7, 0.04);
  fan.quadraticCurveTo(-0.64, 0, -0.7, -0.04);
  fan.quadraticCurveTo(-0.78, -0.3, -0.86, -0.62);
  fan.bezierCurveTo(-0.52, -0.58, -0.25, -0.28, 0, -0.12);
  fan.closePath();
  fg.tail = new THREE.ShapeGeometry(fan, 14);

  const dorsal = new THREE.Shape();
  dorsal.moveTo(0.32, 0);
  dorsal.quadraticCurveTo(0.12, 0.42, -0.38, 0.5);
  dorsal.quadraticCurveTo(-0.26, 0.2, -0.34, 0);
  dorsal.closePath();
  fg.dorsal = new THREE.ShapeGeometry(dorsal, 10);

  const pect = new THREE.Shape();
  pect.moveTo(0, 0.08);
  pect.quadraticCurveTo(-0.2, 0.28, -0.42, 0.18);
  pect.quadraticCurveTo(-0.3, 0, -0.08, -0.12);
  pect.closePath();
  fg.pect = new THREE.ShapeGeometry(pect, 8);
}

// Subtle scale pattern that gives the wet fish body some texture.
function makeScaleTexture() {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, s, s);
  const cols = 10, rows = 10, cw = s / cols, ch = s / rows;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const ox = (r % 2) * cw * 0.5;
      const x = col * cw + ox, y = r * ch;
      for (const dx of [0, -s, s]) {
        ctx.beginPath();
        ctx.arc(x + dx + cw / 2, y + ch * 0.15, cw * 0.62, 0.12 * Math.PI, 0.88 * Math.PI);
        ctx.strokeStyle = 'rgba(220,230,240,0.8)';
        ctx.lineWidth = 4.2;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x + dx + cw / 2, y + ch * 0.15 + 5, cw * 0.62, 0.16 * Math.PI, 0.84 * Math.PI);
        ctx.strokeStyle = 'rgba(35,40,50,0.55)';
        ctx.lineWidth = 3.4;
        ctx.stroke();
      }
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3.2, 2.2);
  t.anisotropy = maxAniso();
  return t;
}

// Rich colour map for fish skin: soft scale plates, wet glints and a pale belly fade.
function makeFishDetailMap() {
  const s = 512;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const ctx = c.getContext('2d');
  const base = ctx.createLinearGradient(0, 0, 0, s);
  base.addColorStop(0, '#fbfbfb');
  base.addColorStop(0.42, '#f0f0f0');
  base.addColorStop(0.78, '#e2e2e2');
  base.addColorStop(1, '#cfcfcf');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, s, s);
  const cols = 12, rows = 13, cw = s / cols, ch = s / rows;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const ox = (r % 2) * cw * 0.5;
      const x = col * cw + ox, y = r * ch;
      for (const dx of [0, -s, s]) {
        const cx = x + dx + cw / 2, cy = y + ch * 0.15;
        // Soft plate shadow under each scale.
        const plate = ctx.createRadialGradient(cx, cy + ch * 0.12, cw * 0.08, cx, cy + ch * 0.3, cw * 0.72);
        plate.addColorStop(0, 'rgba(255,255,255,0.2)');
        plate.addColorStop(0.68, 'rgba(120,120,120,0.12)');
        plate.addColorStop(1, 'rgba(90,90,90,0)');
        ctx.fillStyle = plate;
        ctx.beginPath();
        ctx.arc(cx, cy + ch * 0.1, cw * 0.68, 0, Math.PI);
        ctx.fill();
        // Bright wet scale edge.
        ctx.beginPath();
        ctx.arc(cx, cy, cw * 0.62, 0.1 * Math.PI, 0.9 * Math.PI);
        ctx.strokeStyle = 'rgba(255,255,255,0.66)';
        ctx.lineWidth = 5;
        ctx.stroke();
        // Dark lower rim, so each scale reads clearly.
        ctx.beginPath();
        ctx.arc(cx, cy + 6, cw * 0.6, 0.16 * Math.PI, 0.84 * Math.PI);
        ctx.strokeStyle = 'rgba(105,105,105,0.38)';
        ctx.lineWidth = 4;
        ctx.stroke();
        // Small glossy centre glint.
        ctx.beginPath();
        ctx.arc(cx - cw * 0.16, cy + ch * 0.04, cw * 0.13, 0, TAU);
        ctx.fillStyle = 'rgba(255,255,255,0.34)';
        ctx.fill();
      }
    }
  }
  // Fine pearly speckles make the skin shimmer in the tank light.
  for (let i = 0; i < 260; i++) {
    const x = Math.random() * s, y = Math.random() * s, r = rand(1.2, 4.2);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.42)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const shade = ctx.createLinearGradient(0, 0, 0, s);
  shade.addColorStop(0, 'rgba(255,255,255,0.08)');
  shade.addColorStop(0.62, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(30,30,30,0.16)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, s, s);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3.2, 2.2);
  t.anisotropy = maxAniso();
  return t;
}

// Round goldfish body: full at the front, slim at the tail root.
function makeFishBodyGeometry(bx, by, bz) {
  const geo = new THREE.SphereGeometry(1, 44, 30);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const tailT = Math.max(0, -x);
    const taper = 1 - 0.58 * Math.pow(tailT, 1.3);
    const headT = Math.max(0, x);
    const nose = 1 - 0.1 * headT * headT;
    const bellyDrop = -0.07 * Math.max(0, 1 - Math.pow((x + 0.12) * 1.5, 2));
    pos.setXYZ(i, x * bx * (1 - 0.04 * tailT), (y * taper * nose + bellyDrop) * by, z * taper * bz);
  }
  geo.computeVertexNormals();
  return geo;
}

/* Snail: soft foot, head with eye stalks, and a glossy spiral shell. */
function createSnailModel(fish, sp) {
  const root = new THREE.Group();
  root.userData.fishId = fish.id;
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);
  const v = fish.variant ?? 0.5;
  const bodyCol = new THREE.Color(sp.bodyColor).offsetHSL((v - 0.5) * 0.03, 0.1, 0);
  const shellCol = new THREE.Color(sp.shellColor ?? sp.finColor).offsetHSL((v - 0.5) * 0.05, 0.1, -0.02 + (v - 0.5) * 0.05);
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: bodyCol, roughness: 0.4, metalness: 0.04, clearcoat: 0.7, clearcoatRoughness: 0.25,
    emissive: bodyCol.clone().multiplyScalar(0.28), emissiveIntensity: 0.6, envMapIntensity: 1.1,
  });
  const shellMat = new THREE.MeshPhysicalMaterial({
    color: shellCol, roughness: 0.18, metalness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08,
    emissive: shellCol.clone().multiplyScalar(0.32), emissiveIntensity: 0.65, envMapIntensity: 1.4,
  });
  const shellDark = std(shellCol.clone().offsetHSL(0, 0, -0.12), { rough: 0.24, metal: 0.2 });
  shellDark.emissive = shellCol.clone().multiplyScalar(0.18);
  shellDark.emissiveIntensity = 0.5;

  // Foot and head
  const foot = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), bodyMat);
  foot.scale.set(0.34, 0.085, 0.2);
  foot.position.set(0.06, 0.075, 0);
  foot.castShadow = true;
  bodyGroup.add(foot);
  const head = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), bodyMat);
  head.scale.set(0.13, 0.105, 0.115);
  head.position.set(0.34, 0.125, 0);
  bodyGroup.add(head);
  // Eye stalks
  const tentacles = [];
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x14171c });
  for (const side of [-1, 1]) {
    const t = new THREE.Group();
    t.position.set(0.4, 0.17, side * 0.06);
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.024, 0.24, 6), bodyMat);
    stalk.rotation.z = -0.85;
    stalk.position.set(0.07, 0.07, 0);
    t.add(stalk);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 6), eyeMat);
    eye.position.set(0.16, 0.14, 0);
    t.add(eye);
    bodyGroup.add(t);
    tentacles.push(t);
  }
  // Shell: round whorl with rings on both sides so the spiral reads from any angle
  const shell = new THREE.Group();
  shell.position.set(-0.08, 0.35, 0);
  bodyGroup.add(shell);
  const shellBall = new THREE.Mesh(new THREE.SphereGeometry(0.29, 22, 16), shellMat);
  shellBall.scale.set(1, 1, 0.86);
  shellBall.castShadow = true;
  shell.add(shellBall);
  const rings = [[0.22, 0.05, -0.1, 0.01, 0.1], [0.14, 0.048, -0.02, 0.005, 0.16], [0.066, 0.042, 0.03, 0, 0.2]];
  for (const side of [-1, 1]) {
    for (const [r, tube, x, y, z] of rings) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 10, 26), side > 0 ? shellDark : shellMat);
      ring.position.set(x, y, side * z);
      ring.scale.z = 0.7;
      shell.add(ring);
    }
  }
  const tailRoot = new THREE.Group();
  bodyGroup.add(tailRoot);
  return { root, bodyGroup, tailRoot, dorsal: null, anal: null, pects: [], tailLobes: [], tentacles, snail: true };
}

function createFishModel(fish) {
  const sp = SPECIES[fish.species];
  if (sp.snail) return createSnailModel(fish, sp);
  const v = fish.variant ?? 0.5;
  const [bx, by, bz] = sp.bodyScale;

  const root = new THREE.Group();
  root.userData.fishId = fish.id;
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Strong, bright colour: the fish must pop against the blue water.
  const bodyColor = new THREE.Color(sp.bodyColor).offsetHSL((v - 0.5) * 0.025, 0.26 + (v - 0.5) * 0.06, -0.09 + (v - 0.5) * 0.05);
  const finColor = new THREE.Color(sp.finColor).offsetHSL((v - 0.5) * 0.03, 0.22, -0.08 + (v - 0.5) * 0.04);
  if (!fishScaleTex) fishScaleTex = makeScaleTexture();
  if (!fishDetailTex) fishDetailTex = makeFishDetailMap();
  // Wet, glossy fish skin: a clear coat catches the tank light, colour stays deep and bright.
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: bodyColor, roughness: 0.22, metalness: 0.08,
    clearcoat: 1.0, clearcoatRoughness: 0.1,
    emissive: bodyColor.clone().multiplyScalar(0.2), emissiveIntensity: 0.55,
    envMapIntensity: 1.35,
  });
  bodyMat.map = fishDetailTex;
  bodyMat.bumpMap = fishScaleTex;
  bodyMat.bumpScale = 0.032;
  const bellyCol = new THREE.Color(sp.belly).offsetHSL(0, 0.12, -0.08);
  const bellyMat = std(bellyCol, { rough: 0.34, metal: 0.06 });
  bellyMat.emissive = bellyCol.clone().multiplyScalar(0.1);
  bellyMat.emissiveIntensity = 0.5;
  bellyMat.envMapIntensity = 0.85;
  const finMat = new THREE.MeshStandardMaterial({
    color: finColor, roughness: 0.42, metalness: 0.06, side: THREE.DoubleSide, transparent: true, opacity: 0.95,
    emissive: finColor.clone().multiplyScalar(0.13), emissiveIntensity: 0.5, envMapIntensity: 0.9,
  });
  const finMat2 = new THREE.MeshStandardMaterial({
    color: finColor.clone().offsetHSL(0, -0.04, 0.1), roughness: 0.42, metalness: 0.06,
    side: THREE.DoubleSide, transparent: true, opacity: 0.92,
    emissive: finColor.clone().multiplyScalar(0.11), emissiveIntensity: 0.5, envMapIntensity: 0.9,
  });

  // Body + belly
  const body = new THREE.Mesh(makeFishBodyGeometry(bx, by, bz), bodyMat);
  body.castShadow = true;
  bodyGroup.add(body);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), bellyMat);
  belly.scale.set(bx * 0.74, by * 0.46, bz * 0.84);
  belly.position.set(bx * 0.18, -by * 0.42, 0);
  bodyGroup.add(belly);

  // Eyes with a pale ring around the dark pupil
  const eyeMat = std(0x0a0c11, { rough: 0.16, metal: 0.1 });
  const irisMat = std(new THREE.Color(sp.belly).offsetHSL(0, 0, 0.04), { rough: 0.3, metal: 0.08 });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  // Black Moor has big telescope eyes that bulge out from the head.
  const eyeK = sp.telescope ? 1.7 : 1;
  const eyeOut = sp.telescope ? 0.26 : 0;
  const eyes = [];
  for (const side of [-1, 1]) {
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.078 * eyeK, 14, 12), irisMat);
    iris.position.set(bx * 0.58, by * 0.16, side * bz * (0.78 + eyeOut));
    iris.scale.set(1, 1, 0.72);
    bodyGroup.add(iris);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.052 * eyeK, 12, 10), eyeMat);
    eye.position.set(bx * 0.62, by * 0.16, side * bz * (0.825 + eyeOut * 1.08));
    bodyGroup.add(eye);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.017 * eyeK, 8, 6), glintMat);
    glint.position.set(bx * 0.62 + 0.02, by * 0.16 + 0.022 * eyeK, side * (bz * (0.825 + eyeOut * 1.08) + 0.04 * eyeK));
    bodyGroup.add(glint);
    eyes.push({ iris, eye, glint });
  }

  // Small mouth and soft gill lines
  const mouthMat = std(new THREE.Color(sp.bodyColor).offsetHSL(0, 0.04, -0.16), { rough: 0.5, metal: 0.04 });
  const mouth = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), mouthMat);
  mouth.scale.set(bx * 0.055, by * 0.075, bz * 0.17);
  mouth.position.set(bx * 0.985, -by * 0.1, 0);
  bodyGroup.add(mouth);
  const gillMat = std(new THREE.Color(sp.bodyColor).offsetHSL(0, 0, -0.11), { rough: 0.45, metal: 0.06 });
  const gills = [];
  for (const side of [-1, 1]) {
    const gill = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), gillMat);
    gill.scale.set(bx * 0.035, by * 0.42, bz * 0.075);
    gill.position.set(bx * 0.3, -by * 0.02, side * bz * 0.88);
    bodyGroup.add(gill);
    gills.push({ mesh: gill, baseZ: bz * 0.075 });
  }

  // Patches / stripes / neon accents
  if (sp.patches && sp.patches.length) {
    const patchMats = new Map();
    sp.patches.forEach((color, i) => {
      if (!patchMats.has(color)) patchMats.set(color, std(color, { rough: 0.4, metal: 0.08 }));
      const pm = patchMats.get(color);
      const px = bx * (-0.22 + i * 0.24);
      const py = by * (i % 2 === 0 ? 0.14 : -0.18);
      const nx = px / bx, ny = py / by;
      const surf = Math.sqrt(Math.max(0.16, 1 - nx * nx - ny * ny));
      for (const side of [-1, 1]) {
        const m = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), pm);
        m.scale.set(bx * 0.22, by * 0.4, bz * 0.13);
        m.position.set(px, py, side * bz * surf * 0.95);
        bodyGroup.add(m);
      }
    });
  }
  if (sp.stripes) {
    const stripeMat = std(0x2a313b, { rough: 0.45, metal: 0.06 });
    for (const xf of [-0.34, 0.02, 0.32]) {
      const px = bx * xf;
      for (const side of [-1, 1]) {
        const m = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), stripeMat);
        m.scale.set(bx * 0.065, by * 0.84, bz * 0.1);
        m.position.set(px, 0, side * bz * 0.93);
        bodyGroup.add(m);
      }
    }
  }
  if (sp.neonStripe) {
    const redMat = std(0xff3b4e, { rough: 0.35, metal: 0.08 });
    const cyanMat = std(0xa9f6ff, { rough: 0.3, metal: 0.1, emissive: 0x3ec8ff, emissiveIntensity: 0.35 });
    for (const side of [-1, 1]) {
      const red = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), redMat);
      red.scale.set(bx * 0.34, by * 0.17, bz * 0.1);
      red.position.set(-bx * 0.28, -by * 0.22, side * bz * 0.86);
      bodyGroup.add(red);
      const cyan = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), cyanMat);
      cyan.scale.set(bx * 0.3, by * 0.1, bz * 0.09);
      cyan.position.set(bx * 0.06, by * 0.1, side * bz * 0.88);
      bodyGroup.add(cyan);
    }
  }

  // Wen (head hood) for oranda / ranchu
  if (sp.wenColor) {
    const wen = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), std(sp.wenColor, { rough: 0.55, metal: 0.04 }));
    wen.scale.set(bx * 0.26, by * 0.22, bz * 0.28);
    wen.position.set(bx * 0.72, by * 0.26, 0);
    bodyGroup.add(wen);
  }

  // Tail
  const tailRoot = new THREE.Group();
  tailRoot.position.set(-bx * 0.84, 0, 0);
  bodyGroup.add(tailRoot);
  let tailSpecs;
  if (sp.tail === 'double') {
    tailSpecs = [
      { rot: 0, sx: 1, sy: 1, mat: finMat },
      { rot: 0.55, sx: 0.86, sy: 0.86, mat: finMat2 },
      { rot: -0.55, sx: 0.86, sy: 0.86, mat: finMat2 },
    ];
  } else if (sp.tail === 'veil') {
    tailSpecs = [
      { rot: 0, sx: 1.05, sy: 1.0, mat: finMat },
      { rot: 0.5, sx: 0.92, sy: 0.94, mat: finMat2 },
      { rot: -0.5, sx: 0.92, sy: 0.94, mat: finMat2 },
      { rot: 0.95, sx: 0.7, sy: 0.8, mat: finMat },
      { rot: -0.95, sx: 0.7, sy: 0.8, mat: finMat },
    ];
  } else {
    tailSpecs = [{ rot: 0, sx: 1, sy: 1, mat: finMat }];
  }
  const tailLobes = [];
  tailSpecs.forEach((spec, i) => {
    const m = new THREE.Mesh(fg.tail, spec.mat);
    m.scale.set(sp.tailScale[0] * spec.sx, sp.tailScale[1] * spec.sy, 1);
    m.rotation.x = spec.rot;
    tailRoot.add(m);
    tailLobes.push({ mesh: m, baseX: spec.rot, lag: 0.25 + i * 0.45, amp: 1 - i * 0.12 });
  });
  if (sp.tailOverlay) {
    const overMat = new THREE.MeshStandardMaterial({
      color: sp.tailOverlay, roughness: 0.46, metalness: 0.05, side: THREE.DoubleSide, transparent: true, opacity: 0.9,
    });
    for (const z of [-0.025, 0.025]) {
      const m = new THREE.Mesh(fg.tail, overMat);
      m.scale.set(sp.tailScale[0] * 0.62, sp.tailScale[1] * 0.62, 1);
      m.position.set(-0.03, 0, z);
      tailRoot.add(m);
    }
  }

  // Dorsal + anal fins
  let dorsal = null, anal = null;
  if (!sp.noDorsal) {
    dorsal = new THREE.Mesh(fg.dorsal, finMat);
    dorsal.scale.set(sp.dorsal[0], sp.dorsal[1], 1);
    dorsal.position.set(bx * 0.12, by * 0.82, 0);
    bodyGroup.add(dorsal);
  }
  if (sp.anal && sp.anal[0] > 0) {
    anal = new THREE.Mesh(fg.dorsal, finMat);
    anal.scale.set(sp.anal[0], -sp.anal[1], 1);
    anal.position.set(bx * 0.12, -by * 0.82, 0);
    bodyGroup.add(anal);
  }

  // Pectoral fins
  const pects = [];
  const pectScale = sp.pectScale || 1;
  for (const side of [-1, 1]) {
    const pm = new THREE.MeshStandardMaterial({
      color: finColor, roughness: 0.5, metalness: 0.04, side: THREE.DoubleSide, transparent: true, opacity: 0.86,
    });
    const m = new THREE.Mesh(fg.pect, pm);
    m.scale.setScalar(pectScale);
    m.position.set(bx * 0.34, -by * 0.08, side * bz * 0.8);
    m.rotation.y = side * 0.95;
    m.rotation.z = -0.18;
    bodyGroup.add(m);
    pects.push(m);
  }

  return { root, bodyGroup, tailRoot, dorsal, anal, pects, tailLobes, eyes, mouth, mouthBaseY: by * 0.075, gills };
}

/* ------------------------------------------------------------------ */
/* Fish runtime                                                        */
/* ------------------------------------------------------------------ */
// Fish grow with the tank, so a fish stays a big, clear size in a small tank or a big one.
function fishVis() {
  if (!tankRoot) return FISH_VIS;
  const sx = (tankRoot.scale.x + tankRoot.scale.z) / 2;
  return FISH_VIS * (1 + FISH_TANK_GROW * (sx - 1));
}
function getBounds() {
  const sx = tankRoot ? tankRoot.scale.x : 1;
  const sy = tankRoot ? tankRoot.scale.y : 1;
  const sz = tankRoot ? tankRoot.scale.z : 1;
  const base = tankRoot ? tankRoot.position.y : ROOT_Y;
  if (tankKind === 'pond') {
    // Round swimming zone inside the pond rim. Fish stay near the top so you can see them.
    const rx = 3.9 * 0.74 * sx, rz = 3.9 * 0.74 * sz;
    const surface = base + WATER * sy;
    return { pond: true, rx, rz, x: rx, zMin: -rz, zMax: rz, yMin: surface - 1.95 * sy, yMax: surface - 0.46 * sy };
  }
  // Leave room for the fish body below the water line, so big fish never stick out of the water.
  return { x: 2.85 * sx, zMin: -0.78 * sz, zMax: 1.18 * sz, yMin: base + 1.3 * sy, yMax: base + (WATER - 0.68) * sy };
}
// Random point in the swimming zone, scaled by margin (0..1).
function randomXZ(b, margin) {
  if (b.pond) {
    const a = rand(0, TAU), r = Math.sqrt(Math.random()) * margin;
    return [Math.cos(a) * r * b.rx, Math.sin(a) * r * b.rz];
  }
  return [rand(-b.x + margin, b.x - margin), rand(b.zMin + margin, b.zMax - margin)];
}
function pickTarget(rt, high) {
  const b = getBounds();
  const sp = rt.fish ? SPECIES[rt.fish.species] : null;
  const bottom = !!(sp && sp.bottom);
  let tx = 0, ty = 1.8, tz = 0.2;
  for (let i = 0; i < 8; i++) {
    [tx, tz] = randomXZ(b, b.pond ? 0.94 : 1);
    // Bottom dwellers (pleco, cory, loach) stay near the sand.
    ty = high ? rand(2.5, b.yMax - 0.05)
      : bottom ? rand(b.yMin + 0.05, b.yMin + (b.yMax - b.yMin) * 0.42)
        : rand(b.yMin + 0.1, b.yMax);
    if (Math.hypot(tx - rt.pos.x, ty - rt.pos.y, tz - rt.pos.z) > 1.25) break;
  }
  rt.target.set(tx, ty, tz);
}
function pickSnailTarget(rt) {
  const b = getBounds();
  if (b.pond) {
    const a = rand(0, TAU), r = Math.sqrt(Math.random()) * 0.86;
    rt.target.set(Math.cos(a) * r * b.rx, 0, Math.sin(a) * r * b.rz);
  } else {
    rt.target.set(rand(-b.x + 0.5, b.x - 0.5), 0, rand(b.zMin + 0.35, b.zMax - 0.35));
  }
}
export function addFish(fish, opts = {}) {
  if (!tankRoot) return;
  if (fishRt.has(fish.id)) removeFish(fish.id);
  const parts = createFishModel(fish);
  scene.add(parts.root);
  const b = getBounds();
  let pos;
  if (opts.nearEggs && eggGroup) {
    eggGroup.getWorldPosition(tmpV);
    pos = new THREE.Vector3(
      clamp(tmpV.x - rand(0.25, 0.7), -b.x + 0.3, b.x - 0.3),
      clamp(tmpV.y + rand(0.02, 0.3), b.yMin + 0.3, b.yMax - 0.2),
      clamp(tmpV.z + rand(0.25, 0.65), b.zMin + 0.35, b.zMax - 0.3)
    );
  } else {
    const [px, pz] = randomXZ(b, 0.6);
    pos = new THREE.Vector3(px, rand(b.yMin + 0.35, b.yMax - 0.3), pz);
  }
  const rt = {
    ...parts, fish, id: fish.id, pos,
    target: new THREE.Vector3(pos.x, pos.y, pos.z),
    vel: new THREE.Vector3(rand(-0.25, 0.25), rand(-0.05, 0.05), rand(-0.15, 0.15)),
    yaw: rand(-1.2, 1.2), pitch: 0, bank: 0, phase: rand(0, TAU),
    exciteUntil: 0, spawnAge: opts.spawn ? 0 : 1,
    nextBlink: elapsed + rand(0.8, 5), blinkT: -10,
  };
  pickTarget(rt, false);
  if (opts.spawn) {
    const [tx, tz] = randomXZ(b, 0.75);
    rt.target.set(tx, rand(1.6, b.yMax - 0.1), tz);
  }
  rt.root.position.copy(rt.pos);
  rt.root.rotation.order = 'YXZ';
  const intro = opts.spawn ? 0 : 1;
  rt.root.scale.setScalar(SPECIES[fish.species].baseScale * stageScale(fish.growth) * intro * fishVis());
  fishRt.set(fish.id, rt);
}
export function removeFish(id) {
  const rt = fishRt.get(id);
  if (!rt) return;
  scene.remove(rt.root);
  fishRt.delete(id);
  if (selectedId === id) selectedId = null;
}
export function clearFish() {
  for (const id of [...fishRt.keys()]) removeFish(id);
  foodParticles = [];
  if (foodPoints) foodPoints.geometry.setDrawRange(0, 0);
}

// Snails crawl slowly along the sand or pond floor and wiggle their eye stalks.
function updateSnail(rt, dt, t) {
  const sp = SPECIES[rt.fish.species];
  const b = getBounds();
  let dx = rt.target.x - rt.pos.x, dz = rt.target.z - rt.pos.z;
  let dist = Math.hypot(dx, dz);
  if (dist < 0.3) {
    pickSnailTarget(rt);
    dx = rt.target.x - rt.pos.x; dz = rt.target.z - rt.pos.z;
    dist = Math.hypot(dx, dz) || 0.001;
  }
  const speed = (sp.swimSpeed || 0.2) * 0.9 + 0.04;
  const inv = 1 / Math.max(0.001, dist);
  const desiredX = dx * inv * speed + Math.sin(t * 0.4 + rt.phase) * 0.02;
  const desiredZ = dz * inv * speed + Math.cos(t * 0.35 + rt.phase) * 0.02;
  const k = 1 - Math.exp(-dt * 1.6);
  rt.vel.x += (desiredX - rt.vel.x) * k;
  rt.vel.z += (desiredZ - rt.vel.z) * k;
  rt.pos.x += rt.vel.x * dt;
  rt.pos.z += rt.vel.z * dt;
  if (b.pond) {
    const nx = rt.pos.x / b.rx, nz = rt.pos.z / b.rz;
    const d = Math.hypot(nx, nz);
    if (d > 0.94) { rt.pos.x = (nx / d) * b.rx * 0.94; rt.pos.z = (nz / d) * b.rz * 0.94; pickSnailTarget(rt); }
  } else {
    rt.pos.x = clamp(rt.pos.x, -b.x + 0.4, b.x - 0.4);
    rt.pos.z = clamp(rt.pos.z, b.zMin + 0.3, b.zMax - 0.3);
  }
  // Hug the sand (tank) or the basin floor (pond).
  const sandY = b.pond ? b.yMin + 0.1 : tankRoot.position.y + (SAND + 0.15) * tankRoot.scale.y;
  rt.pos.y += (sandY - rt.pos.y) * (1 - Math.exp(-dt * 3));
  if (Math.hypot(rt.vel.x, rt.vel.z) > 0.008) {
    const targetYaw = Math.atan2(-rt.vel.z, rt.vel.x);
    let diff = targetYaw - rt.yaw;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    rt.yaw += diff * (1 - Math.exp(-dt * 2.2));
  }
  rt.spawnAge = Math.min(1, rt.spawnAge + dt / 0.7);
  const s0 = rt.spawnAge;
  const intro = s0 >= 1 ? 1 : 1 + 2.70158 * Math.pow(s0 - 1, 3) + 1.70158 * Math.pow(s0 - 1, 2);
  rt.root.position.copy(rt.pos);
  rt.root.rotation.set(0, rt.yaw, 0, 'YXZ');
  rt.root.scale.setScalar(sp.baseScale * stageScale(rt.fish.growth) * intro * fishVis());
  rt.bodyGroup.position.y = 0.006 + Math.abs(Math.sin(t * 1.6 + rt.phase)) * 0.02;
  rt.bodyGroup.rotation.z = Math.sin(t * 1.6 + rt.phase) * 0.045;
  rt.bodyGroup.rotation.y = Math.sin(t * 1.1 + rt.phase) * 0.04;
  if (rt.tentacles) {
    for (let i = 0; i < rt.tentacles.length; i++) {
      const tn = rt.tentacles[i];
      tn.rotation.z = Math.sin(t * 2.2 + rt.phase + i * 1.3) * 0.22;
      tn.rotation.x = Math.cos(t * 1.7 + rt.phase + i) * 0.16;
    }
  }
}

function updateFish(rt, dt, t) {
  const fish = rt.fish;
  const sp = SPECIES[fish.species];
  const b = getBounds();
  if (sp.snail) { updateSnail(rt, dt, t); return; }
  const high = rt.exciteUntil > t;
  let tx = rt.target.x, ty = high ? clamp(rt.target.y, 2.38, 2.92) : rt.target.y, tz = rt.target.z;
  let dx = tx - rt.pos.x, dy = ty - rt.pos.y, dz = tz - rt.pos.z;
  let dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
  const targetOut = b.pond
    ? Math.hypot(rt.target.x / b.rx, rt.target.z / b.rz) > 0.98 || rt.target.y < b.yMin - 0.15 || rt.target.y > b.yMax + 0.15
    : rt.target.x < -b.x || rt.target.x > b.x || rt.target.z < b.zMin - 0.08 || rt.target.z > b.zMax + 0.08 || rt.target.y < b.yMin - 0.15 || rt.target.y > b.yMax + 0.15;
  if (dist < 0.5 || targetOut) {
    pickTarget(rt, high);
    tx = rt.target.x; ty = high ? clamp(rt.target.y, 2.38, 2.92) : rt.target.y; tz = rt.target.z;
    dx = tx - rt.pos.x; dy = ty - rt.pos.y; dz = tz - rt.pos.z;
    dist = Math.sqrt(dx * dx + dy * dy + dz * dz) || 0.001;
  }
  const isFry = fish.growth < 25;
  const pace = 0.78 + 0.22 * Math.sin(t * 0.55 + rt.phase * 2);
  const speed = clamp((sp.swimSpeed || 0.55) * (isFry ? 0.62 : 1) * pace * (high ? 1.32 : 1) + 0.08, 0.26, high ? 1.42 : 1.05);
  const inv = 1 / dist;
  const desiredX = dx * inv * speed + Math.sin(t * 0.7 + rt.phase) * 0.11;
  const desiredY = dy * inv * speed * 0.65 + Math.cos(t * 1.0 + rt.phase) * 0.055;
  const desiredZ = dz * inv * speed + Math.cos(t * 0.6 + rt.phase * 1.3) * 0.09;
  const k = 1 - Math.exp(-dt * 1.8);
  rt.vel.x += (desiredX - rt.vel.x) * k;
  rt.vel.y += (desiredY - rt.vel.y) * k;
  rt.vel.z += (desiredZ - rt.vel.z) * k;
  rt.pos.x += rt.vel.x * dt;
  rt.pos.y += rt.vel.y * dt;
  rt.pos.z += rt.vel.z * dt;

  // Soft bounds
  if (b.pond) {
    const nx = rt.pos.x / b.rx, nz = rt.pos.z / b.rz;
    const d = Math.hypot(nx, nz);
    if (d > 1) {
      rt.pos.x = (nx / d) * b.rx;
      rt.pos.z = (nz / d) * b.rz;
      pickTarget(rt, high);
    }
  } else {
    if (rt.pos.x < -b.x) { rt.pos.x = -b.x; pickTarget(rt, high); }
    if (rt.pos.x > b.x) { rt.pos.x = b.x; pickTarget(rt, high); }
    if (rt.pos.z < b.zMin - 0.08) { rt.pos.z = b.zMin - 0.08; pickTarget(rt, high); }
    if (rt.pos.z > b.zMax + 0.08) { rt.pos.z = b.zMax + 0.08; pickTarget(rt, high); }
  }
  if (rt.pos.y < b.yMin) { rt.pos.y = b.yMin; rt.vel.y = Math.abs(rt.vel.y) * 0.5; }
  if (rt.pos.y > b.yMax) { rt.pos.y = b.yMax; rt.vel.y = -Math.abs(rt.vel.y) * 0.5; }

  const vx = rt.vel.x, vz = rt.vel.z, vy = rt.vel.y;
  const horiz = Math.hypot(vx, vz);
  if (horiz > 0.04) {
    const targetYaw = Math.atan2(-vz, vx);
    let diff = targetYaw - rt.yaw;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    rt.yaw += diff * (1 - Math.exp(-dt * 4));
    const bankTarget = clamp(-diff * 1.1, -0.42, 0.42);
    rt.bank += (bankTarget - rt.bank) * (1 - Math.exp(-dt * 5));
  }
  const targetPitch = clamp(Math.atan2(vy, horiz + 0.05), -0.55, 0.55) * 0.75;
  rt.pitch += (targetPitch - rt.pitch) * (1 - Math.exp(-dt * 4));

  const wigSpeed = 0.55 + Math.min(1, rt.vel.length() / Math.max(0.15, speed)) * 0.95;
  const rate = (4.0 + speed * 2.0 + (isFry ? 1.3 : 0)) * (0.88 + 0.12 * wigSpeed);
  const ph = t * rate + rt.phase;
  const wave = Math.sin(ph);
  // Body sways in an S-curve, then the tail pushes the water back.
  rt.bodyGroup.rotation.y = wave * 0.105 * wigSpeed;
  rt.bodyGroup.rotation.z = rt.bank;
  rt.bodyGroup.rotation.x = Math.cos(ph) * 0.028 * wigSpeed;
  rt.bodyGroup.position.y = Math.sin(t * 1.9 + rt.phase) * 0.018;
  rt.bodyGroup.position.z = Math.sin(ph - 0.55) * 0.018 * wigSpeed;
  rt.tailRoot.rotation.y = Math.sin(ph - 0.9) * 0.66 * wigSpeed;
  rt.tailRoot.rotation.z = Math.sin(ph - 1.5) * 0.12 * wigSpeed;
  for (const lobe of rt.tailLobes) {
    lobe.mesh.rotation.x = lobe.baseX + Math.sin(ph - 0.9 - lobe.lag) * 0.22 * lobe.amp * wigSpeed;
  }
  if (rt.dorsal) rt.dorsal.rotation.z = Math.sin(ph + 0.6) * 0.11 * wigSpeed;
  if (rt.anal) rt.anal.rotation.z = Math.sin(ph + 1.3) * 0.13 * wigSpeed;
  // Pectoral fins row like little oars, out of step with the tail.
  if (rt.pects[0]) {
    rt.pects[0].rotation.z = -0.18 + Math.sin(ph * 0.9) * 0.3;
    rt.pects[0].rotation.x = Math.sin(ph * 0.9 + 0.4) * 0.16;
    rt.pects[0].rotation.y = -0.95 + Math.sin(ph * 0.9 + 0.5) * 0.2;
  }
  if (rt.pects[1]) {
    rt.pects[1].rotation.z = -0.18 + Math.sin(ph * 0.9 + 0.8) * 0.3;
    rt.pects[1].rotation.x = Math.sin(ph * 0.9 + 1.4) * 0.16;
    rt.pects[1].rotation.y = 0.95 - Math.sin(ph * 0.9 + 1.1) * 0.2;
  }
  // Mouth opens and closes as the fish swims and feeds.
  if (rt.mouth) {
    const open = 0.66 + 0.28 * (0.5 + 0.5 * Math.sin(ph * 0.62 + 0.5)) + wigSpeed * 0.12;
    rt.mouth.scale.y = rt.mouthBaseY * clamp(open, 0.55, 1.38);
  }
  // Gills flare with each breath.
  if (rt.gills) {
    for (let i = 0; i < rt.gills.length; i++) {
      const g = rt.gills[i];
      g.mesh.scale.z = g.baseZ * (1 + 0.24 * (0.5 + 0.5 * Math.sin(ph * 0.62 + i * 0.3)));
    }
  }
  // Blink now and then so the eyes look alive.
  if (t > rt.nextBlink) { rt.blinkT = t; rt.nextBlink = t + rand(2.4, 5.8); }
  if (rt.eyes) {
    const bk = clamp(1 - Math.abs(t - rt.blinkT) / 0.1, 0, 1);
    const lid = 1 - bk * 0.88;
    for (const e of rt.eyes) {
      e.iris.scale.y = lid;
      e.eye.scale.y = lid;
      e.glint.visible = bk < 0.5;
    }
  }

  rt.spawnAge = Math.min(1, rt.spawnAge + dt / 0.7);
  const s0 = rt.spawnAge;
  const intro = s0 >= 1 ? 1 : 1 + 2.70158 * Math.pow(s0 - 1, 3) + 1.70158 * Math.pow(s0 - 1, 2);
  rt.root.position.copy(rt.pos);
  rt.root.rotation.set(0, rt.yaw, rt.pitch, 'YXZ');
  rt.root.scale.setScalar(sp.baseScale * stageScale(fish.growth) * intro * fishVis());
}

/* Fresh water splash: rings race across the surface after a water change. */
export function splashWater() {
  if (!tankRoot) return;
  for (let i = 0; i < 5; i++) spawnRipple(rand(-2.8, 2.8), rand(-1.25, 1.25), rand(1.1, 2.1));
}

export function exciteFish(seconds) {
  const until = elapsed + seconds;
  for (const rt of fishRt.values()) {
    rt.exciteUntil = until;
    const b = getBounds();
    const [ex, ez] = randomXZ(b, 0.8);
    rt.target.set(ex, rand(Math.max(2.4, b.yMax - 0.5), b.yMax - 0.05), ez);
  }
}

/* ------------------------------------------------------------------ */
/* FX: highlight ring, food particles                                  */
/* ------------------------------------------------------------------ */
function buildFishHighlight() {
  highlightRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.34, 0.024, 8, 36),
    new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.9, depthTest: false })
  );
  highlightRing.rotation.x = Math.PI / 2;
  highlightRing.renderOrder = 20;
  highlightRing.visible = false;
  scene.add(highlightRing);
}

function buildFoodPoints() {
  const pelletTex = canvasTex(64, (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    const g = ctx.createRadialGradient(s * 0.4, s * 0.38, 2, s * 0.5, s * 0.5, s * 0.46);
    g.addColorStop(0, 'rgba(255,219,150,1)');
    g.addColorStop(0.45, 'rgba(238,153,70,1)');
    g.addColorStop(0.85, 'rgba(170,90,36,0.95)');
    g.addColorStop(1, 'rgba(120,60,20,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(s / 2, s / 2, s * 0.46, 0, TAU);
    ctx.fill();
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(48 * 3), 3));
  geo.setDrawRange(0, 0);
  foodMat = new THREE.PointsMaterial({
    size: 0.14, map: pelletTex, transparent: true, opacity: 0.96, depthWrite: false,
    sizeAttenuation: true, alphaTest: 0.03, color: 0xffffff,
  });
  foodPoints = new THREE.Points(geo, foodMat);
  foodPoints.frustumCulled = false;
  foodPoints.renderOrder = 10;
  scene.add(foodPoints);
}

export function spawnFoodParticles() {
  if (!tankRoot) return;
  const sx = tankRoot.scale.x, sz = tankRoot.scale.z;
  const surfaceY = tankRoot.position.y + WATER * tankRoot.scale.y;
  for (let i = 0; i < 18; i++) {
    const lx = rand(-2.1, 2.1), lz = rand(-0.9, 0.9);
    foodParticles.push({
      x: lx * sx, y: surfaceY - rand(0.08, 0.24), z: lz * sz,
      vx: rand(-0.07, 0.07), vy: -rand(0.13, 0.3), vz: rand(-0.05, 0.05),
      age: 0, life: rand(3.6, 6.2), phase: rand(0, TAU),
    });
    if (i % 5 === 0) spawnRipple(lx, lz, rand(1.2, 1.8));
  }
  if (foodParticles.length > 48) foodParticles.splice(0, foodParticles.length - 48);
}

function updateFood(dt) {
  if (!foodPoints) return;
  const tas = tankRoot ? tankRoot.scale.y : 1;
  const sinkFloor = (tankRoot ? tankRoot.position.y : ROOT_Y) + (SAND + 0.12) * tas;
  for (let i = foodParticles.length - 1; i >= 0; i--) {
    const p = foodParticles[i];
    p.age += dt;
    p.y += p.vy * dt;
    p.x += (p.vx + Math.sin(p.age * 3 + p.phase) * 0.05) * dt;
    p.z += p.vz * dt;
    if (p.age > p.life || p.y < sinkFloor) foodParticles.splice(i, 1);
  }
  const pos = foodPoints.geometry.attributes.position;
  const n = Math.min(foodParticles.length, 48);
  for (let i = 0; i < n; i++) {
    const p = foodParticles[i];
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  foodPoints.geometry.setDrawRange(0, n);
  pos.needsUpdate = true;
}

/* ------------------------------------------------------------------ */
/* Public visual setters                                               */
/* ------------------------------------------------------------------ */
export function setTankScale(sx, sy, sz) {
  if (!tankRoot) return;
  const sxv = sx || 1;
  const syv = sy || 1;
  const szv = sz || sxv;
  tankRoot.scale.set(sxv, syv, szv);
  // Keep the cabinet or pond base on the room floor as the home grows.
  tankRoot.position.y = FLOOR_Y + TANK_FLOOR_LOCAL * syv;
  // Shadows cover the whole home, even a big pond.
  if (keyLight && keyLight.shadow) {
    const m = Math.max(12, 5.4 * Math.max(sxv, szv) + 3);
    const c = keyLight.shadow.camera;
    c.left = -m; c.right = m; c.top = m; c.bottom = -m;
    c.updateProjectionMatrix();
  }
  updateRackShift();
  applyCamera();
}
export function setTankKind(kind) {
  tankKind = kind === 'pond' ? 'pond' : 'tank';
  if (tankGroup) tankGroup.visible = tankKind === 'tank';
  if (pondGroup) pondGroup.visible = tankKind === 'pond';
  if (highlightRing) highlightRing.visible = false;
  updateRackShift();
}
// Move the shelf right when the main home is wide, so the homes never overlap.
function updateRackShift() {
  if (!rackGroup) return;
  const sx = tankRoot ? tankRoot.scale.x : 1;
  const heroHalf = (tankKind === 'pond' ? 4.7 : 4.75) * sx;
  rackShift = Math.max(0, heroHalf + 1.1 - 5.6);
  rackGroup.position.x = rackShift;
}
/* Each home keeps the shape from its shop picture: rimless, hood, cabinet, corner, pond, lily. */
export function setTankShape(shape) {
  tankShape = shape || 'rimless';
  const s = tankShape;
  const wood = s === 'cabinet' || s === 'corner';
  const rimless = s === 'rimless';
  if (frameGroup) frameGroup.visible = !rimless;
  if (frameMatRef) {
    frameMatRef.color.set(wood ? 0x2b1b12 : 0x0c1e27);
    frameMatRef.roughness = wood ? 0.5 : 0.42;
    frameMatRef.metalness = wood ? 0.15 : 0.42;
  }
  if (cabGroups.wood) cabGroups.wood.visible = wood;
  if (cabGroups.black) cabGroups.black.visible = s === 'hood';
  if (cabGroups.stand) cabGroups.stand.visible = rimless;
  if (hoodMatRef) hoodMatRef.color.set(wood ? 0x2b1b12 : 0x12161a);
  if (hoodCanopy) hoodCanopy.visible = !rimless && tankKind === 'tank';
  if (lampBar) lampBar.visible = tankKind === 'tank';
  if (pondReeds) pondReeds.visible = s === 'pond';
  applyCamera();
}
/* Zoom the camera onto one home on the room shelf. It does not change the other homes. */
export function focusHome(id, close = false) {
  const p = homeSlots.get(id);
  if (!p) { clearFocus(); return false; }
  camFocus = new THREE.Vector3(p.x + rackShift, p.y, p.z);
  cam.zoom = 1.04;
  cam.zoomT = close ? 0.52 : 0.82;
  applyCamera();
  return true;
}
export function clearFocus() {
  if (!camFocus) return;
  camFocus = null;
  cam.zoom = 1;
  cam.zoomT = 1;
  applyCamera();
}
export function setGear(gear) {
  if (!filterProps) return;
  const g = gear || {};
  filterProps.visible = !!g.filter;
  heaterProps.visible = !!g.heater;
  airProps.visible = !!g.airpump;
  ledProps.visible = !!g.light;
  ledOn = !!g.light;
  if (lampGlowMat) lampGlowMat.color.set(ledOn ? 0xe6faff : 0x23323a);
  filterBubbles.points.visible = !!g.filter;
  airBubbles.points.visible = !!g.airpump;
}
export function setWaterQuality(q) { qualityTarget = clamp(q, 0, 100); }
export function setBreedingEggs(active) { if (eggGroup) eggGroup.visible = !!active; }
export function setSelectedFish(id) {
  selectedId = id;
  if (highlightRing && !id) highlightRing.visible = false;
}
export function resetCamera() {
  camFocus = null;
  cam.az = cam.azT = DEFAULT_CAM.az;
  cam.el = cam.elT = DEFAULT_CAM.el;
  cam.zoom = DEFAULT_CAM.zoom * 0.82;
  cam.zoomT = DEFAULT_CAM.zoom;
  applyCamera();
}

/* ------------------------------------------------------------------ */
/* Camera, view offset, resize                                         */
/* ------------------------------------------------------------------ */
function currentScale() {
  return tankRoot ? tankRoot.scale.x : 1;
}
function applyCamera() {
  const w = window.innerWidth, h = window.innerHeight;
  const aspect = w / h;
  const mobile = w <= 900;
  const pond = tankKind === 'pond';
  if (camFocus) {
    // Looking at one home on the shelf: zoom to it, leave the rest of the room as it is.
    cam.target.set(camFocus.x, camFocus.y, camFocus.z);
    const r = 8.4 * cam.zoom;
    const el = Math.max(cam.el, 0.24);
    const ce = Math.cos(el), se = Math.sin(el);
    camera.position.set(
      cam.target.x + Math.sin(cam.az) * ce * r,
      cam.target.y + se * r,
      cam.target.z + Math.cos(cam.az) * ce * r
    );
    camera.lookAt(cam.target);
    return;
  }
  const sx = currentScale();
  const sy = tankRoot ? tankRoot.scale.y : 1;
  const f = 0.9 + 0.1 * sx;
  const base = 15.6 * f;
  const tanH = Math.tan(THREE.MathUtils.degToRad(18));
  const rootY = tankRoot ? tankRoot.position.y : ROOT_Y;
  // World-space top and bottom of the whole home, so big tanks and ponds fit the screen.
  const topLocal = pond ? (tankShape === 'pond' ? 4.5 : 3.9) : H + (tankShape === 'rimless' ? 0.45 : 0.62);
  const tankTop = rootY + sy * topLocal;
  const tankBase = FLOOR_Y;
  const halfH = ((tankTop - tankBase) / 2) * 1.06;
  // Look at the water and fish: taller homes sit higher, so the view target goes up too.
  const targetDefault = pond ? rootY + sy * 2.5 : rootY + sy * 1.3;
  let rFit;
  let targetX = 0;
  let targetY = targetDefault;
  if (mobile) {
    // Fit the whole home across the phone screen, hoods and pond rims included.
    const halfW = (pond ? 5.0 : tankShape === 'rimless' ? 4.6 : 5.0) * sx;
    const widthFit = (halfW * 1.1) / (tanH * aspect);
    const usable = clamp((h - 220) / h, 0.5, 1);
    rFit = Math.max(base * Math.max(1, 1.08 / aspect), widthFit, halfH / (tanH * usable));
  } else {
    // Keep the tank inside the stage area that is not covered by the side panel.
    const panelEl = document.getElementById('panelShell');
    const panelW = panelEl ? panelEl.getBoundingClientRect().width : 392;
    const stageW = Math.max(320, w - panelW - 16);
    const fit = (12.2 * sx * h) / (10.137 * f * stageW);
    rFit = Math.max(base * Math.max(1, fit), halfH / (tanH * 0.82));
    // When the room rack is shown, fit the main tank and the rack side by side.
    if (roomSlotCount > 0) {
      const left = -4.8 * sx;
      const right = RACK_X_MAX + rackShift;
      const totalW = (right - left) * 1.06;
      rFit = Math.max(rFit, base * Math.max(1, (totalW * h) / (10.137 * f * stageW)));
      targetX = clamp((left + right) / 2, -8, 14);
    }
    // Pan vertically so the tank sits between the top hint and the starter goals card.
    const px = h / (2 * rFit * tanH);
    const topLimit = 130;
    const topMin = tankTop - (h / 2 - topLimit) / px;
    const goalsEl = document.getElementById('goalsCard');
    let bottomMax = Infinity;
    if (goalsEl && goalsEl.offsetParent !== null) {
      const goalsTop = goalsEl.getBoundingClientRect().top;
      // Only the water part must stay above the goals card; the cabinet may sit behind it.
      const contentBottom = pond ? rootY - 0.25 : rootY - 0.15;
      bottomMax = contentBottom - (h / 2 - goalsTop - 8) / px;
    }
    targetY = bottomMax >= topMin ? clamp(targetDefault, topMin, bottomMax) : topMin;
  }
  const r = rFit * cam.zoom;
  cam.target.set(targetX, targetY, 0);
  // Ponds sit low, so look down a little more to see the water and fish.
  const el = pond ? Math.max(cam.el, 0.34) : cam.el;
  const ce = Math.cos(el), se = Math.sin(el);
  camera.position.set(
    cam.target.x + Math.sin(cam.az) * ce * r,
    cam.target.y + se * r,
    cam.target.z + Math.cos(cam.az) * ce * r
  );
  camera.lookAt(cam.target);
}
function updateViewOffset() {
  const w = window.innerWidth, h = window.innerHeight;
  camera.clearViewOffset();
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  let ox = 0, oy = 0;
  const panel = document.getElementById('panelShell');
  const header = document.getElementById('topbar');
  if (panel) {
    const pr = panel.getBoundingClientRect();
    if (w > 900) {
      ox = Math.round((pr.width + 16) / 2);
    } else {
      const top = (header ? header.getBoundingClientRect().bottom : 110) + 4;
      const centerY = (top + pr.top) / 2;
      oy = Math.max(0, Math.round(h / 2 - centerY));
    }
  }
  if (ox || oy) camera.setViewOffset(w, h, ox, oy, w, h);
}
function currentPixelRatio() {
  return Math.min(window.devicePixelRatio || 1, REALISM[realism].pixelRatio);
}
function effectivePixelRatio() {
  return Math.max(0.9, currentPixelRatio() * qualityScale);
}
function onResize() {
  if (!renderer) return;
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setPixelRatio(effectivePixelRatio());
  renderer.setSize(w, h, false);
  updateViewOffset();
  applyCamera();
}

/* Realism setting: shadows and picture sharpness. low / medium / high */
function applyRealism() {
  if (!renderer) return;
  const q = REALISM[realism];
  qualityScale = 1;
  renderer.setPixelRatio(effectivePixelRatio());
  renderer.shadowMap.enabled = q.shadows;
  if (keyLight) {
    if (keyLight.shadow.mapSize.x !== q.shadowSize) {
      if (keyLight.shadow.map) { keyLight.shadow.map.dispose(); keyLight.shadow.map = null; }
      keyLight.shadow.mapSize.set(q.shadowSize, q.shadowSize);
    }
  }
  if (scene) {
    scene.traverse((o) => {
      if (!o.material) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) m.needsUpdate = true;
    });
  }
  onResize();
}
export function setRealism(level) {
  realism = REALISM[level] ? level : 'high';
  applyRealism();
}

/* ------------------------------------------------------------------ */
/* Input: orbit, zoom, fish picking                                    */
/* ------------------------------------------------------------------ */
const pointers = new Map();
let drag = null, pinchDist = 0;
const ZOOM_MIN = 0.55, ZOOM_MAX = 1.65;   // zoom in / zoom out limits
const DRAG_SLOP = 8;                      // pixels the pointer must travel before the view turns
const FISH_TAP_RADIUS = 26;               // pixels around a fish centre that still count as a click

function twoDist() {
  const p = [...pointers.values()];
  if (p.length < 2) return 0;
  return Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
}
function pickFishAt(clientX, clientY) {
  if (!fishRt.size) return null;
  const rect = canvasEl.getBoundingClientRect();
  ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(ndc, camera);
  const roots = [];
  for (const rt of fishRt.values()) roots.push(rt.root);
  const hits = raycaster.intersectObjects(roots, true);
  for (const hit of hits) {
    let obj = hit.object;
    while (obj) {
      if (obj.userData && obj.userData.fishId) return obj.userData.fishId;
      obj = obj.parent;
    }
  }
  // Fry are tiny. If the ray misses, take the fish whose centre is closest to the pointer.
  let bestId = null, bestDist = FISH_TAP_RADIUS;
  for (const rt of fishRt.values()) {
    tmpV.copy(rt.pos).project(camera);
    if (tmpV.z > 1) continue;
    const px = rect.left + (tmpV.x + 1) * 0.5 * rect.width;
    const py = rect.top + (1 - tmpV.y) * 0.5 * rect.height;
    const d = Math.hypot(px - clientX, py - clientY);
    if (d < bestDist) { bestDist = d; bestId = rt.id; }
  }
  return bestId;
}
function setHoverFish(on) {
  canvasEl.classList.toggle('is-hover-fish', !!on);
}

function bindControls() {
  canvasEl.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    try { canvasEl.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0, active: false };
      canvasEl.classList.add('is-grabbing');
    } else {
      // Second finger down: start a pinch.
      drag = null;
      pinchDist = twoDist();
      canvasEl.classList.remove('is-grabbing');
    }
  });

  canvasEl.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) {
      // Hover cursor for mouse and pen only, with a throttled raycast.
      if (e.pointerType === 'mouse' || e.pointerType === 'pen') {
        const now = performance.now();
        if (now - lastHoverAt > 70) {
          lastHoverAt = now;
          setHoverFish(pickHomeAt(e.clientX, e.clientY) || pickFishAt(e.clientX, e.clientY));
        }
      }
      return;
    }
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (pointers.size === 1 && drag) {
      drag.moved += Math.abs(dx) + Math.abs(dy);
      if (!drag.active && drag.moved > DRAG_SLOP) {
        drag.active = true;
        setHoverFish(false);
      }
      if (drag.active) {
        cam.azT -= dx * 0.0055;
        cam.elT = clamp(cam.elT + dy * 0.0042, -0.05, 0.62);
      }
    } else if (pointers.size === 2) {
      const d = twoDist();
      if (pinchDist > 0 && d > 0) cam.zoomT = clamp(cam.zoomT * (pinchDist / d), ZOOM_MIN, ZOOM_MAX);
      pinchDist = d;
    }
  });

  const endPointer = (e) => {
    if (!pointers.has(e.pointerId)) return;
    const wasDrag = drag && drag.id === e.pointerId ? drag : null;
    pointers.delete(e.pointerId);
    if (pointers.size === 0) {
      drag = null;
      pinchDist = 0;
      canvasEl.classList.remove('is-grabbing');
      // A quick press and release is a tap. It selects the fish under the press point,
      // or clears the selection when that point is open water.
      if (wasDrag && !wasDrag.active && e.type === 'pointerup') {
        setHoverFish(false);
        const home = pickHomeAt(wasDrag.x, wasDrag.y);
        if (home) {
          if (onHomeClickCb) onHomeClickCb(home, wasDrag.x, wasDrag.y);
        } else {
          const id = pickFishAt(wasDrag.x, wasDrag.y);
          if (onFishClickCb) onFishClickCb(id);
        }
      }
    } else {
      // A finger lifted during a pinch. The remaining finger keeps looking around,
      // and its release is not a tap.
      const rest = pointers.keys().next().value;
      drag = rest !== undefined ? { id: rest, x: 0, y: 0, moved: DRAG_SLOP + 1, active: true } : null;
      pinchDist = pointers.size === 2 ? twoDist() : 0;
    }
  };
  canvasEl.addEventListener('pointerup', endPointer);
  canvasEl.addEventListener('pointercancel', endPointer);
  canvasEl.addEventListener('wheel', (e) => {
    e.preventDefault();
    // Zoom by the scroll amount, so a mouse wheel and a trackpad both feel smooth.
    let dy = e.deltaY;
    if (e.deltaMode === 1) dy *= 33;        // scroll by lines
    else if (e.deltaMode === 2) dy *= 400;  // scroll by pages
    dy = clamp(dy, -240, 240);
    cam.zoomT = clamp(cam.zoomT * Math.exp(dy * 0.0011), ZOOM_MIN, ZOOM_MAX);
  }, { passive: false });
  window.addEventListener('keydown', (e) => {
    if (e.key === '0' && !e.target.closest('input,textarea')) resetCamera();
  });
}
let lastHoverAt = 0;

/* ------------------------------------------------------------------ */
/* Per-frame visuals                                                   */
/* ------------------------------------------------------------------ */
function updateVisuals(dt, t) {
  if (!tankRoot) return;

  // Smooth camera: ease toward the wanted angle and zoom
  const kc = 1 - Math.exp(-dt * 14);
  let camMoved = false;
  for (const key of ['az', 'el', 'zoom']) {
    const tk = key + 'T';
    const diff = cam[tk] - cam[key];
    if (Math.abs(diff) > 0.0002) { cam[key] += diff * kc; camMoved = true; }
    else if (diff !== 0) { cam[key] = cam[tk]; camMoved = true; }
  }
  if (camMoved) applyCamera();

  // Water tint and surface waves
  qualityShown += (qualityTarget - qualityShown) * (1 - Math.exp(-dt * 1.6));
  const dirty = clamp((70 - qualityShown) / 55, 0, 1);
  if (waterBodyMat) {
    waterBodyMat.color.copy(C_WATER_CLEAN).lerp(C_WATER_DIRTY, dirty * 0.9);
    waterBodyMat.opacity = 0.24 + dirty * 0.36;
  }
  if (waterSurfaceMat) {
    waterSurfaceMat.color.copy(C_SURF_CLEAN).lerp(C_SURF_DIRTY, dirty);
    waterSurfaceMat.opacity = 0.3 + dirty * 0.18;
  }
  if (pondWaterMat) {
    pondWaterMat.color.copy(C_POND_CLEAN).lerp(C_POND_DIRTY, dirty * 0.92);
    pondWaterMat.opacity = 0.64 + dirty * 0.16;
  }
  // Algae films, sand grime and waste specks grow with dirt
  for (const l of dirtLayers) {
    const o = clamp(dirty * l.max, 0, 1);
    l.mesh.visible = o > 0.01;
    l.mat.opacity = o;
  }
  if (pondScum && pondScumMat) {
    pondScum.visible = dirty > 0.02;
    pondScumMat.opacity = clamp(dirty * 0.62, 0, 1);
  }
  if (dirtPoints) {
    const vis = dirty > 0.02;
    dirtPoints.visible = vis;
    dirtPoints.material.opacity = clamp(dirty * 0.85, 0, 1);
    if (vis) {
      const pos = dirtPoints.geometry.attributes.position;
      const lo = SAND + 0.1, span = WATER - 0.2 - lo;
      for (let i = 0; i < dirtSpecks.length; i++) {
        const d = dirtSpecks[i];
        const y = lo + (((d.y - lo - t * d.sp) % span) + span) % span;
        pos.setXYZ(i, d.x + Math.sin(t * 0.3 + d.ph) * d.amp, y, d.z + Math.cos(t * 0.24 + d.ph * 1.3) * d.amp * 0.8);
      }
      pos.needsUpdate = true;
    }
  }
  // Pond: floating lily pads and slow ripples
  for (const p of pondPads) {
    p.mesh.position.y = p.baseY + Math.sin(t * 1.15 + p.phase) * 0.022;
    p.mesh.rotation.z = Math.sin(t * 0.8 + p.phase) * 0.02;
  }
  for (const r of pondRipples) {
    const k = (t * r.speed + r.phase) % 1;
    r.mesh.scale.setScalar(0.5 + k * 1.9);
    r.mesh.material.opacity = 0.26 * (1 - k);
  }
  if (waterSurfacePositions && tankKind === 'tank') {
    for (let i = 0; i < waterSurfacePositions.count; i++) {
      const b = waterSurfaceBase[i];
      waterSurfacePositions.setY(i, waveHeight(b.x, b.z, t));
    }
    waterSurfacePositions.needsUpdate = true;
    waterSurfaceGeo.computeVertexNormals();
  }
  // Pond water waves roll across the round surface
  if (pondSurfacePositions && tankKind === 'pond') {
    for (let i = 0; i < pondSurfacePositions.count; i++) {
      const b = pondSurfaceBase[i];
      pondSurfacePositions.setY(i, waveHeight(b.x * 0.8, b.z * 0.8, t) * (0.55 + 0.6 * b.edge));
    }
    pondSurfacePositions.needsUpdate = true;
    pondSurfaceGeo.computeVertexNormals();
  }
  // Ripple rings on the tank surface (drips and food)
  rippleEmitT -= dt;
  if (rippleEmitT <= 0) {
    rippleEmitT = rand(1.2, 2.8);
    if (tankKind === 'tank') spawnRipple(rand(-3.3, 3.3), rand(-1.7, 1.7), rand(0.9, 1.6));
  }
  for (const r of surfaceRipples) {
    if (!r.active) continue;
    r.age += dt;
    const k = r.age / r.dur;
    if (k >= 1) { r.active = false; r.mesh.visible = false; continue; }
    r.mesh.scale.setScalar(0.35 + k * r.size * 1.6);
    r.mesh.material.opacity = 0.32 * (1 - k) * (0.7 + 0.3 * Math.sin(k * 14));
  }
  // Light shafts sway and breathe
  for (const s of lightShafts) {
    s.mat.opacity = (0.2 + Math.sin(t * 0.45 + s.phase) * 0.07) * (ledOn ? 1 : 0.6);
    s.mesh.rotation.z = Math.sin(t * 0.25 + s.phase) * 0.025;
    s.mesh.scale.x = 1 + Math.sin(t * 0.32 + s.phase) * 0.07;
  }
  if (waterNormalTex) {
    waterNormalTex.offset.x = (t * 0.035) % 1;
    waterNormalTex.offset.y = (t * 0.022) % 1;
  }
  // Caustics drift over the sand in two layers
  if (causticsMat && causticsMat.map) {
    causticsMat.map.offset.x = (t * 0.03) % 1;
    causticsMat.map.offset.y = (t * 0.018) % 1;
    causticsMat.opacity = (0.29 - dirty * 0.16) * (0.78 + 0.22 * Math.sin(t * 0.7)) * (ledOn ? 1 : 0.6);
  }
  if (causticsMat2 && causticsMat2.map) {
    causticsMat2.map.offset.x = (-t * 0.021 + 0.4) % 1;
    causticsMat2.map.offset.y = (t * 0.027 + 0.2) % 1;
    causticsMat2.opacity = (0.17 - dirty * 0.1) * (0.72 + 0.28 * Math.sin(t * 0.95 + 1.4)) * (ledOn ? 1 : 0.6);
  }
  // Floating dust
  if (dustPoints) {
    const pos = dustPoints.geometry.attributes.position;
    const lo = SAND + 0.15, span = WATER - 0.25 - lo;
    for (let i = 0; i < dustData.length; i++) {
      const d = dustData[i];
      const y = lo + (((d.y - lo + t * d.sp) % span) + span) % span;
      pos.setXYZ(i, d.x + Math.sin(t * 0.35 + d.ph) * d.amp, y, d.z + Math.cos(t * 0.28 + d.ph * 1.3) * d.amp * 0.8);
    }
    pos.needsUpdate = true;
  }
  // Twinkling glints of light in the water
  if (waterGlints) {
    const pos = waterGlints.geometry.attributes.position;
    const bot = SAND + 0.55, top = WATER - 0.16, span = top - bot;
    for (let i = 0; i < glintData.length; i++) {
      const d = glintData[i];
      const y = bot + ((((d.y - bot) + t * d.sp) % span) + span) % span;
      pos.setXYZ(i, d.x + Math.sin(t * 0.5 + d.ph) * d.amp, y, d.z + Math.cos(t * 0.42 + d.ph * 1.4) * d.amp * 0.8);
    }
    pos.needsUpdate = true;
    waterGlints.material.opacity = (0.36 + 0.2 * Math.sin(t * 1.55)) * (1 - dirty * 0.55);
  }

  // Fish
  for (const rt of fishRt.values()) updateFish(rt, dt, t);

  // Bubbles: filter outlet, airstone, and slow loose bubbles
  for (const em of [filterBubbles, airBubbles, roamBubbles]) {
    if (!em || !em.points.visible) continue;
    const pos = em.points.geometry.attributes.position;
    for (let i = 0; i < em.count; i++) {
      const d = em.data[i];
      d.y += d.speed * dt;
      if (d.y > em.top) {
        d.y = rand(0, 0.08);
        d.x0 = rand(-em.rangeX, em.rangeX);
        d.z0 = rand(-em.rangeZ, em.rangeZ);
        d.speed = em.ripple ? rand(0.34, 0.82) : rand(0.14, 0.36);
        if (em.ripple && d.speed > 0.7 && tankKind === 'tank' && Math.random() < 0.55) {
          spawnRipple(em.points.position.x + d.x0, em.points.position.z + d.z0, rand(0.42, 0.72));
        }
      }
      const wob = em.ripple ? Math.sin(t * 2.3 + d.phase) : Math.sin(t * 1.25 + d.phase);
      pos.setXYZ(i, d.x0 + wob * d.wobble, d.y, d.z0 + Math.cos(t * (em.ripple ? 1.8 : 1.05) + d.phase) * d.wobble);
    }
    pos.needsUpdate = true;
  }

  // Tiny fish in the room rack
  for (const f of roomFishAnim) {
    const s = Math.sin(t * f.speed + f.phase);
    f.mesh.position.x = f.x0 + s * f.amp;
    f.mesh.rotation.y = Math.cos(t * f.speed + f.phase) >= 0 ? 0 : Math.PI;
  }

  // Plants sway
  for (let i = 0; i < leafSway.length; i++) {
    const l = leafSway[i];
    l.mesh.rotation.z = l.base + Math.sin(t * 1.15 + l.phase) * l.amp;
  }

  // Eggs
  if (eggGroup && eggGroup.visible) {
    eggGroup.position.y = eggBaseY + Math.sin(t * 2.2) * 0.05;
    eggGroup.rotation.y = Math.sin(t * 0.6) * 0.12;
    const pulse = 1 + Math.sin(t * 2.6) * 0.035;
    eggGroup.scale.setScalar(pulse);
  }

  // Highlight ring on selected fish
  if (highlightRing) {
    const rt = selectedId ? fishRt.get(selectedId) : null;
    if (rt) {
      const sp = SPECIES[rt.fish.species];
      const sc = sp.baseScale * stageScale(rt.fish.growth) * fishVis();
      highlightRing.visible = true;
      highlightRing.position.set(rt.pos.x, rt.pos.y + sc * 0.42 + 0.2, rt.pos.z);
      const ringScale = 0.8 + sc * 0.35 + Math.sin(t * 3) * 0.04;
      highlightRing.scale.setScalar(ringScale);
      highlightRing.material.opacity = 0.72 + Math.sin(t * 3) * 0.16;
    } else {
      highlightRing.visible = false;
    }
  }

  // Food flakes
  updateFood(dt);

  // Interior light breathing
  if (interiorLight) {
    interiorLight.intensity = (ledOn ? 24 : 12) + Math.sin(t * 2.1) * (ledOn ? 1.6 : 0.8);
  }

  // Gear comes alive: heater glow, filter lamp, lamp bar and air stone pulse.
  if (heaterGlowMat) {
    const hk = 0.5 + 0.5 * Math.sin(t * 1.9);
    heaterGlowMat.emissiveIntensity = 0.95 + 0.75 * hk;
  }
  if (heaterLight) heaterLight.intensity = 4.2 + 2.4 * (0.5 + 0.5 * Math.sin(t * 1.9));
  if (filterLedMat) {
    const fk = 0.5 + 0.5 * Math.sin(t * 2.6);
    filterLedMat.color.setRGB(0.35 + 0.5 * fk, 0.95, 0.62 + 0.24 * fk);
  }
  if (airStoneMat) airStoneMat.emissiveIntensity = 0.12 + 0.16 * (0.5 + 0.5 * Math.sin(t * 3.1));
  if (ledOn && lampGlowMat) {
    const lk = 0.5 + 0.5 * Math.sin(t * 1.15);
    lampGlowMat.color.setRGB(0.86 + 0.09 * lk, 0.96 + 0.035 * lk, 1);
  }
}
