// 3D aquarium scene for AquaHaven: tank, water, plants, decorations, fish, FX.
import * as THREE from './vendor/three.module.min.js';
import { SPECIES, stageScale, clamp } from './data.js';

const W = 8.4, H = 4.3, D = 4.4;      // tank glass size
const SAND = 0.42;                     // sand top (tank local Y)
const WATER = 3.5;                     // water surface (tank local Y)
const ROOT_Y = -0.55;                  // tank group height in the room
const TAU = Math.PI * 2;

let renderer, scene, camera, canvasEl, tankRoot, tankGroup;
let waterBodyMat, waterSurfaceMat, waterSurfaceGeo, waterSurfacePositions, waterSurfaceBase;
let interiorLight, ledOn = false;
let filterProps, heaterProps, airProps, ledProps, filterBubbles, airBubbles;
let eggGroup, eggBaseY, highlightRing, foodPoints, foodMat;
let lampGlowMat = null;
let leafSway = [];
let fishRt = new Map();
let foodParticles = [];
let elapsed = 0, lastTs = 0;
let onFrameCb = null, onFishClickCb = null;
let selectedId = null;
let qualityTarget = 100, qualityShown = 100;

const cam = { az: 0.38, el: 0.17, zoom: 1, target: new THREE.Vector3(0, 0.8, 0) };
const DEFAULT_CAM = { az: 0.38, el: 0.17, zoom: 1 };
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const tmpV = new THREE.Vector3();

const C_WATER_CLEAN = new THREE.Color(0x1497c4);
const C_WATER_DIRTY = new THREE.Color(0x5b7a4a);
const C_SURF_CLEAN = new THREE.Color(0x7bd8ff);
const C_SURF_DIRTY = new THREE.Color(0x9aa766);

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
function canvasTex(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  draw(ctx, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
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
export function initScene(canvas, { onFrame, onFishClick } = {}) {
  canvasEl = canvas;
  onFrameCb = onFrame;
  onFishClickCb = onFishClick;

  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.setClearColor(0x000000, 0);

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.1, 120);

  buildFinGeometries();
  buildLights();
  buildRoomAndTank();
  buildFishHighlight();
  buildFoodPoints();
  bindControls();
  onResize();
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
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
  lastTs = now;
  elapsed += dt;
  if (onFrameCb) onFrameCb(dt, elapsed);
  if (renderer && scene && camera) {
    updateVisuals(dt, elapsed);
    renderer.render(scene, camera);
  }
}

/* ------------------------------------------------------------------ */
/* Lights, room, tank                                                  */
/* ------------------------------------------------------------------ */
function buildLights() {
  scene.add(new THREE.HemisphereLight(0xcdefff, 0x2d1e16, 2.15));

  const key = new THREE.DirectionalLight(0xfff1dc, 2.55);
  key.position.set(7, 13, 11);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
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

  const fill = new THREE.DirectionalLight(0x86dcff, 1.0);
  fill.position.set(-9, 5, 7);
  scene.add(fill);

  const rim = new THREE.DirectionalLight(0xffb879, 0.9);
  rim.position.set(4, 5, -9);
  scene.add(rim);
}

function buildRoomAndTank() {
  const FLOOR_Y = -3.35;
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

  // Cabinet
  const cab = new THREE.Group();
  tankRoot.add(cab);
  const woodDark = std(0x2a1b15, { rough: 0.6, metal: 0.05 });
  const wood = std(0x3a2820, { rough: 0.55, metal: 0.05 });
  const woodLight = std(0x463126, { rough: 0.5, metal: 0.05 });
  const woodInset = std(0x261812, { rough: 0.65, metal: 0.04 });
  const brass = std(0xcba264, { rough: 0.28, metal: 0.85 });

  addBox(cab, 9.0, 0.24, 5.2, 0, -0.12, 0, wood, { cast: true, receive: true });
  addBox(cab, 8.6, 2.3, 4.7, 0, -1.4, 0, woodDark, { cast: true, receive: true });
  for (const side of [-1, 1]) {
    addBox(cab, 3.95, 1.72, 0.08, side * 2.06, -1.42, 2.36, woodLight, { receive: true });
    addBox(cab, 3.2, 1.08, 0.045, side * 2.06, -1.42, 2.405, woodInset);
    addBox(cab, 0.065, 0.62, 0.07, side * 0.45, -1.3, 2.5, brass, { cast: true });
  }
  for (const x of [-3.85, 3.85]) for (const z of [-1.9, 1.9]) {
    addBox(cab, 0.26, 0.25, 0.26, x, -2.675, z, woodDark, { cast: true });
  }

  // Tank
  tankGroup = new THREE.Group();
  tankRoot.add(tankGroup);

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xa7e6ff, transparent: true, opacity: 0.085, roughness: 0.04, metalness: 0,
    clearcoat: 1, clearcoatRoughness: 0.04, side: THREE.DoubleSide, depthWrite: false,
  });
  const pane = (w, h, d, x, y, z, op) => {
    const m = addBox(tankGroup, w, h, d, x, y, z, glassMat.clone(), { order: 8 });
    m.material.opacity = op;
    return m;
  };
  pane(W, H, 0.05, 0, H / 2, -D / 2, 0.05);
  pane(W, H, 0.05, 0, H / 2, D / 2, 0.075);
  pane(0.05, H, D, -W / 2, H / 2, 0, 0.085);
  pane(0.05, H, D, W / 2, H / 2, 0, 0.085);
  pane(W, 0.06, D, 0, 0.04, 0, 0.07);

  const frameMat = std(0x0c1e27, { rough: 0.42, metal: 0.42 });
  // Bottom rim
  addBox(tankGroup, W + 0.42, 0.2, 0.27, 0, 0.06, D / 2 + 0.05, frameMat, { cast: true });
  addBox(tankGroup, W + 0.42, 0.2, 0.27, 0, 0.06, -D / 2 - 0.05, frameMat);
  addBox(tankGroup, 0.27, 0.2, D + 0.1, W / 2 + 0.05, 0.06, 0, frameMat, { cast: true });
  addBox(tankGroup, 0.27, 0.2, D + 0.1, -W / 2 - 0.05, 0.06, 0, frameMat, { cast: true });
  // Top rim
  addBox(tankGroup, W + 0.34, 0.11, 0.2, 0, H + 0.02, D / 2 + 0.02, frameMat);
  addBox(tankGroup, W + 0.34, 0.11, 0.2, 0, H + 0.02, -D / 2 - 0.02, frameMat);
  addBox(tankGroup, 0.2, 0.11, D + 0.04, W / 2 + 0.02, H + 0.02, 0, frameMat);
  addBox(tankGroup, 0.2, 0.11, D + 0.04, -W / 2 - 0.02, H + 0.02, 0, frameMat);
  // Corner posts
  for (const x of [-W / 2, W / 2]) for (const z of [-D / 2, D / 2]) {
    addBox(tankGroup, 0.085, H, 0.085, x, H / 2, z, frameMat);
  }
  // Subtle glowing glass edges
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(W + 0.01, H - 0.05, D + 0.01)),
    new THREE.LineBasicMaterial({ color: 0xbbeeff, transparent: true, opacity: 0.16, depthWrite: false })
  );
  edges.position.y = H / 2;
  edges.renderOrder = 8;
  tankGroup.add(edges);

  // Sand
  const sandTex = canvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#d9b57d';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 1900; i++) {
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
  const sandMat = std(0xffffff, { rough: 0.95, metal: 0.0 });
  sandMat.map = sandTex;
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

  // Water volume
  const waterH = WATER - SAND;
  waterBodyMat = new THREE.MeshBasicMaterial({
    color: C_WATER_CLEAN.clone(), transparent: true, opacity: 0.15, depthWrite: false, side: THREE.FrontSide,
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
    const m = new THREE.Mesh(new THREE.PlaneGeometry(wdt, hgt), shaftMat.clone());
    m.position.set(x, y, z);
    m.rotation.y = ry;
    m.renderOrder = 3;
    tankGroup.add(m);
  }

  // Water surface
  waterSurfaceGeo = new THREE.PlaneGeometry(W - 0.26, D - 0.26, 18, 10);
  waterSurfaceGeo.rotateX(-Math.PI / 2);
  waterSurfacePositions = waterSurfaceGeo.attributes.position;
  waterSurfaceBase = [];
  for (let i = 0; i < waterSurfacePositions.count; i++) {
    waterSurfaceBase.push({ x: waterSurfacePositions.getX(i), z: waterSurfacePositions.getZ(i) });
  }
  waterSurfaceMat = new THREE.MeshPhysicalMaterial({
    color: C_SURF_CLEAN.clone(), transparent: true, opacity: 0.22, roughness: 0.07, metalness: 0.05,
    clearcoat: 1, clearcoatRoughness: 0.08, side: THREE.DoubleSide, depthWrite: false,
  });
  const surface = new THREE.Mesh(waterSurfaceGeo, waterSurfaceMat);
  surface.position.y = WATER;
  surface.renderOrder = 4;
  tankGroup.add(surface);

  // Interior light
  interiorLight = new THREE.PointLight(0xbfefff, 22, 13, 2);
  interiorLight.position.set(0, 3.05, 0.55);
  tankGroup.add(interiorLight);

  buildGearProps();
  buildEggs();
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
  addBox(filterProps, 0.56, 0.07, 0.34, 3.02, 3.63, -1.84, dark);
  addCyl(filterProps, 0.055, 0.055, 2.5, 3.52, 2.55, -2.0, tubeMat, { seg: 10 });
  addBox(filterProps, 0.09, 0.25, 0.09, 3.52, 1.2, -2.0, dark);
  tankGroup.add(filterProps);
  filterProps.visible = false;

  // Heater (left back)
  heaterProps = new THREE.Group();
  const heaterMat = new THREE.MeshStandardMaterial({
    color: 0xffb36b, emissive: 0xff6a2a, emissiveIntensity: 1.2, roughness: 0.2, metalness: 0.1,
    transparent: true, opacity: 0.86,
  });
  addCyl(heaterProps, 0.09, 0.09, 1.9, -3.74, 1.75, -1.92, heaterMat, { seg: 12 });
  addCyl(heaterProps, 0.12, 0.12, 0.15, -3.74, 2.76, -1.92, dark, { seg: 12 });
  addCyl(heaterProps, 0.12, 0.12, 0.15, -3.74, 0.74, -1.92, dark, { seg: 12 });
  addBox(heaterProps, 0.14, 0.1, 0.2, -3.74, 2.35, -2.14, dark);
  addBox(heaterProps, 0.14, 0.1, 0.2, -3.74, 1.15, -2.14, dark);
  const hLight = new THREE.PointLight(0xff9a5a, 5, 4.5, 2);
  hLight.position.set(-3.25, 1.65, -1.5);
  heaterProps.add(hLight);
  tankGroup.add(heaterProps);
  heaterProps.visible = false;

  // Air pump airstone (left back)
  airProps = new THREE.Group();
  addCyl(airProps, 0.2, 0.24, 0.17, -3.0, SAND + 0.085, -1.7, std(0x8fa3a8, { rough: 0.85, metal: 0.1 }), { seg: 14 });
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
  filterBubbles.points.visible = false;
  airBubbles.points.visible = false;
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
  return { points, data, count, top };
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

function createFishModel(fish) {
  const sp = SPECIES[fish.species];
  const v = fish.variant ?? 0.5;
  const [bx, by, bz] = sp.bodyScale;

  const root = new THREE.Group();
  root.userData.fishId = fish.id;
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const bodyColor = new THREE.Color(sp.bodyColor).offsetHSL((v - 0.5) * 0.025, 0.06 + (v - 0.5) * 0.05, -0.035 + (v - 0.5) * 0.05);
  const finColor = new THREE.Color(sp.finColor).offsetHSL((v - 0.5) * 0.03, 0.08, -0.06 + (v - 0.5) * 0.04);
  const bodyMat = std(bodyColor, { rough: 0.34, metal: 0.12 });
  const bellyMat = std(sp.belly, { rough: 0.42, metal: 0.05 });
  const finMat = new THREE.MeshStandardMaterial({
    color: finColor, roughness: 0.46, metalness: 0.05, side: THREE.DoubleSide, transparent: true, opacity: 0.93,
  });
  const finMat2 = new THREE.MeshStandardMaterial({
    color: finColor.clone().offsetHSL(0, -0.04, 0.1), roughness: 0.46, metalness: 0.05,
    side: THREE.DoubleSide, transparent: true, opacity: 0.9,
  });

  // Body + belly
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), bodyMat);
  body.scale.set(bx, by, bz);
  body.castShadow = true;
  bodyGroup.add(body);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), bellyMat);
  belly.scale.set(bx * 0.86, by * 0.62, bz * 0.94);
  belly.position.set(bx * 0.13, -by * 0.38, 0);
  bodyGroup.add(belly);

  // Eyes
  const eyeMat = std(0x0a0c11, { rough: 0.22, metal: 0.1 });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 10), eyeMat);
    eye.position.set(bx * 0.6, by * 0.16, side * bz * 0.79);
    bodyGroup.add(eye);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), glintMat);
    glint.position.set(bx * 0.6 + 0.022, by * 0.16 + 0.022, side * (bz * 0.79 + 0.045));
    bodyGroup.add(glint);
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
  for (const spec of tailSpecs) {
    const m = new THREE.Mesh(fg.tail, spec.mat);
    m.scale.set(sp.tailScale[0] * spec.sx, sp.tailScale[1] * spec.sy, 1);
    m.rotation.x = spec.rot;
    tailRoot.add(m);
  }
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

  return { root, bodyGroup, tailRoot, dorsal, anal, pects };
}

/* ------------------------------------------------------------------ */
/* Fish runtime                                                        */
/* ------------------------------------------------------------------ */
function getBounds() {
  const sx = tankRoot ? tankRoot.scale.x : 1;
  const sz = tankRoot ? tankRoot.scale.z : 1;
  return { x: 3.05 * sx, zMin: -0.92 * sz, zMax: 1.32 * sz, yMin: 0.95, yMax: 2.95 };
}
function pickTarget(rt, high) {
  const b = getBounds();
  let tx = 0, ty = 1.8, tz = 0.2;
  for (let i = 0; i < 8; i++) {
    tx = rand(-b.x + 0.25, b.x - 0.25);
    tz = rand(b.zMin + 0.28, b.zMax - 0.28);
    ty = high ? rand(2.4, 2.92) : rand(b.yMin + 0.1, b.yMax);
    if (Math.hypot(tx - rt.pos.x, ty - rt.pos.y, tz - rt.pos.z) > 1.25) break;
  }
  rt.target.set(tx, ty, tz);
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
    pos = new THREE.Vector3(
      rand(-b.x * 0.62, b.x * 0.62), rand(b.yMin + 0.35, b.yMax - 0.3), rand(b.zMin + 0.3, b.zMax * 0.55)
    );
  }
  const rt = {
    ...parts, fish, id: fish.id, pos,
    target: new THREE.Vector3(pos.x, pos.y, pos.z),
    vel: new THREE.Vector3(rand(-0.25, 0.25), rand(-0.05, 0.05), rand(-0.15, 0.15)),
    yaw: rand(-1.2, 1.2), pitch: 0, phase: rand(0, TAU),
    exciteUntil: 0, spawnAge: opts.spawn ? 0 : 1,
  };
  pickTarget(rt, false);
  if (opts.spawn) {
    rt.target.set(rand(-b.x + 0.3, b.x - 0.3), rand(1.6, b.yMax - 0.1), rand(b.zMin + 0.4, b.zMax - 0.4));
  }
  rt.root.position.copy(rt.pos);
  rt.root.rotation.order = 'YXZ';
  const intro = opts.spawn ? 0 : 1;
  rt.root.scale.setScalar(SPECIES[fish.species].baseScale * stageScale(fish.growth) * intro);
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

function updateFish(rt, dt, t) {
  const fish = rt.fish;
  const sp = SPECIES[fish.species];
  const b = getBounds();
  const high = rt.exciteUntil > t;
  let tx = rt.target.x, ty = high ? clamp(rt.target.y, 2.38, 2.92) : rt.target.y, tz = rt.target.z;
  let dx = tx - rt.pos.x, dy = ty - rt.pos.y, dz = tz - rt.pos.z;
  let dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (dist < 0.5 || rt.target.x < -b.x || rt.target.x > b.x || rt.target.z < b.zMin - 0.08 || rt.target.z > b.zMax + 0.08 || rt.target.y < b.yMin - 0.15 || rt.target.y > b.yMax + 0.15) {
    pickTarget(rt, high);
    tx = rt.target.x; ty = high ? clamp(rt.target.y, 2.38, 2.92) : rt.target.y; tz = rt.target.z;
    dx = tx - rt.pos.x; dy = ty - rt.pos.y; dz = tz - rt.pos.z;
    dist = Math.sqrt(dx * dx + dy * dy + dz * dz) || 0.001;
  }
  const isFry = fish.growth < 25;
  const speed = clamp((sp.swimSpeed || 0.55) * (isFry ? 0.62 : 1) + 0.08, 0.28, 1.05);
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
  if (rt.pos.x < -b.x) { rt.pos.x = -b.x; pickTarget(rt, high); }
  if (rt.pos.x > b.x) { rt.pos.x = b.x; pickTarget(rt, high); }
  if (rt.pos.z < b.zMin - 0.08) { rt.pos.z = b.zMin - 0.08; pickTarget(rt, high); }
  if (rt.pos.z > b.zMax + 0.08) { rt.pos.z = b.zMax + 0.08; pickTarget(rt, high); }
  if (rt.pos.y < b.yMin) { rt.pos.y = b.yMin; rt.vel.y = Math.abs(rt.vel.y) * 0.5; }
  if (rt.pos.y > b.yMax) { rt.pos.y = b.yMax; rt.vel.y = -Math.abs(rt.vel.y) * 0.5; }

  const vx = rt.vel.x, vz = rt.vel.z, vy = rt.vel.y;
  const horiz = Math.hypot(vx, vz);
  if (horiz > 0.04) {
    const targetYaw = Math.atan2(-vz, vx);
    let diff = targetYaw - rt.yaw;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    rt.yaw += diff * (1 - Math.exp(-dt * 4));
  }
  const targetPitch = clamp(Math.atan2(vy, horiz + 0.05), -0.55, 0.55) * 0.75;
  rt.pitch += (targetPitch - rt.pitch) * (1 - Math.exp(-dt * 4));

  const wigSpeed = 0.6 + Math.min(1, rt.vel.length() / Math.max(0.15, speed)) * 0.9;
  const rate = (4.2 + speed * 2.2 + (isFry ? 1.3 : 0)) * (0.9 + 0.1 * wigSpeed);
  const wave = Math.sin(t * rate + rt.phase);
  rt.bodyGroup.rotation.y = wave * 0.075 * wigSpeed;
  rt.tailRoot.rotation.y = Math.sin(t * rate + rt.phase - 0.9) * 0.5 * wigSpeed;
  if (rt.dorsal) rt.dorsal.rotation.z = Math.sin(t * rate + rt.phase + 0.6) * 0.06;
  if (rt.anal) rt.anal.rotation.z = Math.sin(t * rate + rt.phase + 1.3) * 0.07;
  if (rt.pects[0]) rt.pects[0].rotation.z = -0.18 + Math.sin(t * rate * 1.35 + rt.phase) * 0.26;
  if (rt.pects[1]) rt.pects[1].rotation.z = -0.18 + Math.sin(t * rate * 1.35 + rt.phase + 0.7) * 0.26;

  rt.spawnAge = Math.min(1, rt.spawnAge + dt / 0.7);
  const s0 = rt.spawnAge;
  const intro = s0 >= 1 ? 1 : 1 + 2.70158 * Math.pow(s0 - 1, 3) + 1.70158 * Math.pow(s0 - 1, 2);
  rt.root.position.copy(rt.pos);
  rt.root.rotation.set(0, rt.yaw, rt.pitch, 'YXZ');
  rt.root.scale.setScalar(sp.baseScale * stageScale(fish.growth) * intro);
}

export function exciteFish(seconds) {
  const until = elapsed + seconds;
  for (const rt of fishRt.values()) {
    rt.exciteUntil = until;
    const b = getBounds();
    rt.target.set(rand(-b.x + 0.35, b.x - 0.35), rand(2.4, 2.9), rand(b.zMin + 0.4, b.zMax - 0.4));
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
  const surfaceY = ROOT_Y + WATER;
  for (let i = 0; i < 18; i++) {
    foodParticles.push({
      x: rand(-2.1, 2.1) * sx, y: surfaceY - rand(0.08, 0.24), z: rand(-0.9, 0.9) * sz,
      vx: rand(-0.07, 0.07), vy: -rand(0.13, 0.3), vz: rand(-0.05, 0.05),
      age: 0, life: rand(3.6, 6.2), phase: rand(0, TAU),
    });
  }
  if (foodParticles.length > 48) foodParticles.splice(0, foodParticles.length - 48);
}

function updateFood(dt) {
  if (!foodPoints) return;
  for (let i = foodParticles.length - 1; i >= 0; i--) {
    const p = foodParticles[i];
    p.age += dt;
    p.y += p.vy * dt;
    p.x += (p.vx + Math.sin(p.age * 3 + p.phase) * 0.05) * dt;
    p.z += p.vz * dt;
    if (p.age > p.life || p.y < ROOT_Y + 0.62) foodParticles.splice(i, 1);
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
export function setTankScale(sx, sz) {
  if (!tankRoot) return;
  tankRoot.scale.set(sx, 1, sz);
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
  cam.az = DEFAULT_CAM.az;
  cam.el = DEFAULT_CAM.el;
  cam.zoom = DEFAULT_CAM.zoom;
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
  const sx = currentScale();
  const f = 0.9 + 0.1 * sx;
  const base = 15.6 * f;
  let rFit;
  let targetY = mobile ? 0.72 : 0.7;
  if (mobile) {
    rFit = base * Math.max(1, 1.08 / aspect);
  } else {
    // Keep the tank inside the stage area that is not covered by the side panel.
    const panelEl = document.getElementById('panelShell');
    const panelW = panelEl ? panelEl.getBoundingClientRect().width : 392;
    const stageW = Math.max(320, w - panelW - 16);
    const fit = (12.2 * sx * h) / (10.137 * f * stageW);
    rFit = base * Math.max(1, fit);
    // Pan vertically so the tank sits between the top hint and the starter goals card.
    const px = h / (2 * rFit * Math.tan(THREE.MathUtils.degToRad(18)));
    const topLimit = 130;
    const tankTop = ROOT_Y + H + 0.1;
    const tankBase = ROOT_Y;
    const topMin = tankTop - (h / 2 - topLimit) / px;
    const goalsEl = document.getElementById('goalsCard');
    let bottomMax = Infinity;
    if (goalsEl && goalsEl.offsetParent !== null) {
      const goalsTop = goalsEl.getBoundingClientRect().top;
      bottomMax = tankBase - (h / 2 - goalsTop - 8) / px;
    }
    targetY = bottomMax >= topMin ? clamp(0.7, topMin, bottomMax) : topMin;
  }
  const r = rFit * cam.zoom;
  cam.target.set(0, targetY, 0);
  const ce = Math.cos(cam.el), se = Math.sin(cam.el);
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
function onResize() {
  if (!renderer) return;
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h, false);
  updateViewOffset();
  applyCamera();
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
          setHoverFish(pickFishAt(e.clientX, e.clientY));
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
        cam.az -= dx * 0.0055;
        cam.el = clamp(cam.el + dy * 0.0042, -0.05, 0.62);
        applyCamera();
      }
    } else if (pointers.size === 2) {
      const d = twoDist();
      if (pinchDist > 0 && d > 0) cam.zoom = clamp(cam.zoom * (pinchDist / d), ZOOM_MIN, ZOOM_MAX);
      pinchDist = d;
      applyCamera();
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
        const id = pickFishAt(wasDrag.x, wasDrag.y);
        if (onFishClickCb) onFishClickCb(id);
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
    cam.zoom = clamp(cam.zoom * Math.exp(dy * 0.0011), ZOOM_MIN, ZOOM_MAX);
    applyCamera();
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

  // Water tint and surface waves
  qualityShown += (qualityTarget - qualityShown) * (1 - Math.exp(-dt * 1.6));
  const dirty = clamp((70 - qualityShown) / 55, 0, 1);
  if (waterBodyMat) {
    waterBodyMat.color.copy(C_WATER_CLEAN).lerp(C_WATER_DIRTY, dirty * 0.9);
    waterBodyMat.opacity = 0.15 + dirty * 0.24;
  }
  if (waterSurfaceMat) {
    waterSurfaceMat.color.copy(C_SURF_CLEAN).lerp(C_SURF_DIRTY, dirty);
    waterSurfaceMat.opacity = 0.22 + dirty * 0.18;
  }
  if (waterSurfacePositions) {
    for (let i = 0; i < waterSurfacePositions.count; i++) {
      const b = waterSurfaceBase[i];
      waterSurfacePositions.setZ(i, Math.sin(b.x * 1.35 + t * 1.25) * 0.03 + Math.cos(b.z * 2.0 + t * 1.05) * 0.022);
    }
    waterSurfacePositions.needsUpdate = true;
  }

  // Fish
  for (const rt of fishRt.values()) updateFish(rt, dt, t);

  // Bubbles
  for (const em of [filterBubbles, airBubbles]) {
    if (!em || !em.points.visible) continue;
    const pos = em.points.geometry.attributes.position;
    for (let i = 0; i < em.count; i++) {
      const d = em.data[i];
      d.y += d.speed * dt;
      if (d.y > em.top) {
        d.y = rand(0, 0.08);
        d.x0 = rand(-0.14, 0.14);
        d.z0 = rand(-0.12, 0.12);
        d.speed = rand(0.32, 0.75);
      }
      pos.setXYZ(i, d.x0 + Math.sin(t * 1.9 + d.phase) * d.wobble, d.y, d.z0 + Math.cos(t * 1.4 + d.phase) * d.wobble);
    }
    pos.needsUpdate = true;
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
      const sc = sp.baseScale * stageScale(rt.fish.growth);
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
    interiorLight.intensity = (ledOn ? 56 : 22) + Math.sin(t * 2.1) * (ledOn ? 2 : 1.2);
  }
}
