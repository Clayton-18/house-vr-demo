import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { house } from './house.js';
import { buildHouse } from './builder.js';

const $ = (id) => document.getElementById(id);
const D2R = THREE.MathUtils.DEG2RAD;
const clamp = THREE.MathUtils.clamp;
const params = new URLSearchParams(location.search);
// auto = use the baked (Blender-lit) house if it exists, else build it live
const MODE = params.has('export') ? 'export' : params.has('live') ? 'live' : 'auto';

const settings = {
  threshold: parseFloat(localStorage.hv_sens || '1.4'),  // m/s^2 vertical bounce that counts as a step
  speed: parseFloat(localStorage.hv_speed || '1.3'),      // m/s while walking
  ipd: parseFloat(localStorage.hv_ipd || '0.063'),        // eye spacing, meters
};

// ---------- renderer / scene ----------
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: params.has('shot') });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#bcd6ec');
const root = new THREE.Group();
scene.add(root);

const player = new THREE.Object3D();
const head = new THREE.Object3D();
head.position.y = 1.6;
player.add(head);
scene.add(player);
const camMono = new THREE.PerspectiveCamera(70, 1, 0.1, 200);
const camL = new THREE.PerspectiveCamera(85, 1, 0.1, 200);
const camR = new THREE.PerspectiveCamera(85, 1, 0.1, 200);
head.add(camMono, camL, camR);

// ---------- sky (also lights the Blender bake, so outside and inside match) ----------
const pmrem = new THREE.PMREMGenerator(renderer);
let envMap = null;
const skyReady = new RGBELoader().loadAsync('assets/sky_2k.hdr').then((t) => {
  t.mapping = THREE.EquirectangularReflectionMapping;
  scene.background = t;
  envMap = pmrem.fromEquirectangular(t).texture;
  scene.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of [].concat(o.material)) if (m.userData.glossy) { m.envMap = envMap; m.needsUpdate = true; }
  });
}).catch((e) => console.warn('sky', e));

// ---------- materials ----------
// Material keys come from builder.js. Textured ones use Poly Haven scans (CC0), recolored to the model home.
const AVG = { plank: '#d2c8bc', carpet: '#b8b1a7', granite: '#cdc8be', brick: '#b69168', roof: '#575552', concrete: '#bcb7ae', grass: '#64843f' };
const TEXTURED = {
  plank: { tile: 1.7, rough: 0.3, nor: 0.5, roughMap: true, env: 0.5 },
  carpet: { tile: 0.6, rough: 1, nor: 0.8 },
  granite: { tile: 0.9, rough: 0.2, env: 0.9 },
  brick: { tile: 1.0, rough: 0.9, nor: 1 },
  roof: { tile: 4.0, rough: 0.85, nor: 1 },
  concrete: { tile: 2.0, rough: 0.8, nor: 0.6 },
  grass: { tile: 2.0, rough: 1, nor: 1 },
};
const FLAT = { // key: [color, roughness, metalness]
  paint: [house.wallColor, 0.9], trim: ['#f7f7f4', 0.45], ceiling: ['#f4f4f1', 0.95], door: ['#f6f6f3', 0.45],
  cabinet: ['#f6f5f1', 0.42], steel: ['#c3c6ca', 0.3, 0.85], black: ['#141414', 0.22], porcelain: ['#fbfbfa', 0.12],
  bedding: ['#f3f1ec', 0.95], mirror: ['#dfe5ea', 0.03, 1], fence: ['#8f6e52', 0.9], garagedoor: ['#ecebe7', 0.6], seam: ['#cfcdc8', 0.7],
};
const parseKey = (k) => (k.startsWith('c_') ? ['#' + k.slice(2), 0.8] : k.startsWith('paint_') ? ['#' + k.slice(6), 0.9] : null);
const isOurKey = (k) => !!(TEXTURED[k] || FLAT[k] || parseKey(k) || k === 'glass' || k === 'lamp');
const texLoader = new THREE.TextureLoader();
const texCache = {};
function tex(name, tile, srgb = true) {
  const k = name + '@' + tile;
  if (!texCache[k]) {
    const t = texLoader.load(`assets/tex/${name}.jpg`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1 / tile, 1 / tile);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    texCache[k] = t;
  }
  return texCache[k];
}
const matCache = {};
let BAKED = false;
function material(key) {
  if (matCache[key]) return matCache[key];
  let m;
  const glossy = (mm) => { mm.userData.glossy = true; if (envMap) mm.envMap = envMap; };
  if (key === 'glass') {
    m = new THREE.MeshStandardMaterial({ color: '#d6e6f2', transparent: true, opacity: 0.15, roughness: 0.02, depthWrite: false });
    glossy(m);
  } else if (key === 'lamp') {
    m = MODE === 'export'
      ? new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff6e8', emissiveIntensity: 1 })
      : new THREE.MeshBasicMaterial({ color: '#fffaf0' });
  } else if (MODE === 'export') {
    // flat average colors: Blender only needs the right albedo to bounce light correctly
    const c = AVG[key] || (FLAT[key] || parseKey(key) || ['#cccccc'])[0];
    m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 });
  } else if (TEXTURED[key]) {
    const d = TEXTURED[key];
    m = new THREE.MeshStandardMaterial({ map: tex(`${key}_diff`, d.tile), roughness: d.rough });
    if (d.nor) { m.normalMap = tex(`${key}_nor`, d.tile, false); m.normalScale.set(d.nor, d.nor); }
    if (d.roughMap) m.roughnessMap = tex(`${key}_rough`, d.tile, false);
    if (d.env) { m.envMapIntensity = d.env; glossy(m); }
  } else {
    const [c, r, metal = 0] = FLAT[key] || parseKey(key) || ['#cccccc', 0.8];
    m = new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: metal });
    if (key === 'ceiling' && !BAKED) m.emissive.set('#8d8b86'); // live preview only: a downward face gets no sky light
    if (r < 0.5 || metal > 0.5) glossy(m);
  }
  m.name = key;
  return (matCache[key] = m);
}

// ---------- the house ----------
const built = buildHouse(house);
const { segs: collisionSegs, boxes: collisionBoxes, bounds } = built;
const { minX, maxX, minZ, maxZ } = bounds;

const gltfLoader = new GLTFLoader();
const modelCache = {};
const loadModel = (id) => (modelCache[id] ||= gltfLoader.loadAsync(`assets/models/${id}/${id}.gltf`));
async function placeModels(list, parent) {
  for (const p of list) {
    const gltf = await loadModel(p.id);
    const re = p.node ? new RegExp(p.node) : null;
    const obj = new THREE.Group();
    for (const child of gltf.scene.children) if (!re || re.test(child.name)) obj.add(child.clone(true));
    const bb = new THREE.Box3().setFromObject(obj), c = bb.getCenter(new THREE.Vector3());
    for (const ch of obj.children) { ch.position.x -= c.x; ch.position.z -= c.z; ch.position.y -= bb.min.y; }
    const g = new THREE.Group();
    g.add(obj);
    g.position.set(p.x, p.y, p.z);
    g.rotation.y = p.yaw;
    g.scale.setScalar(p.scale);
    g.name = `MODEL:${p.id}`;
    parent.add(g);
  }
}

let liveLights = null;
function addLiveLights() {
  liveLights = new THREE.Group();
  liveLights.add(new THREE.HemisphereLight('#ffffff', '#8d8272', 1.5));
  const sun = new THREE.DirectionalLight('#fff1dc', 1.2);
  sun.position.set(9, 20, 14);
  liveLights.add(sun);
  scene.add(liveLights);
}
function buildLive() {
  for (const m of built.meshes) {
    const mesh = new THREE.Mesh(m.geometry, material(m.key));
    mesh.name = m.name;
    root.add(mesh);
  }
  if (MODE !== 'export') addLiveLights();
  return placeModels(built.models, root);
}

const LM_GAIN = Math.PI * parseFloat(params.get('lm') || '1');
async function loadBaked(meta) {
  const gltf = await gltfLoader.loadAsync('baked/house.glb');
  const lm = {};
  for (const [name, info] of Object.entries(meta.groups)) {
    const t = await texLoader.loadAsync(`baked/${info.file}`);
    t.flipY = false;
    t.colorSpace = THREE.SRGBColorSpace;
    t.channel = 1;
    lm[name] = { tex: t, intensity: info.intensity };
  }
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    let p = o, group = null;
    while (p) { if (lm[p.name]) { group = p.name; break; } p = p.parent; }
    const one = (m) => {
      const base = m.name.replace(/\.\d+$/, '');
      const nm = isOurKey(base) ? material(base).clone() : m;
      nm.userData.glossy = isOurKey(base) ? !!material(base).userData.glossy : false;
      if (envMap && nm.userData.glossy) nm.envMap = envMap;
      if (group && o.geometry.attributes.uv1) { nm.lightMap = lm[group].tex; nm.lightMapIntensity = lm[group].intensity * LM_GAIN; }
      return nm;
    };
    o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material);
  });
  root.add(gltf.scene);
  // models that were not baked (plants) still need some light
  scene.add(new THREE.HemisphereLight('#ffffff', '#8d8272', 0.6));
}

const ready = (async () => {
  let meta = null;
  if (MODE === 'auto') {
    try { const r = await fetch('baked/lightmaps.json', { cache: 'no-store' }); if (r.ok) meta = await r.json(); } catch {}
  }
  if (meta) { BAKED = true; renderer.toneMappingExposure = meta.exposure || 1; await loadBaked(meta); }
  else await buildLive();
  if (params.get('exp')) renderer.toneMappingExposure = +params.get('exp');
  await skyReady;
})();

// room labels
for (const l of built.labels) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(18,22,28,.55)';
  if (g.roundRect) { g.beginPath(); g.roundRect(56, 20, 400, 88, 40); g.fill(); } else g.fillRect(56, 20, 400, 88);
  g.fillStyle = '#fff';
  g.font = '600 52px -apple-system, Helvetica, Arial, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(l.text, 256, 66);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, toneMapped: false }));
  s.scale.set(0.9, 0.225, 1);
  s.position.set(l.x, 2.3, l.z);
  s.name = 'label';
  if (MODE !== 'export') scene.add(s);
}

// export for the Blender bake (driven by tools/export.mjs)
window.__export = async () => {
  await ready;
  const glb = await new GLTFExporter().parseAsync(root, { binary: true });
  let bin = '';
  const bytes = new Uint8Array(glb);
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return {
    glb: btoa(bin),
    meta: { wallHeight: house.wallHeight, models: built.models, roomLights: built.roomLights, bounds },
  };
};

// ---------- collision ----------
const RADIUS = 0.2;
function collide(p) {
  for (let it = 0; it < 3; it++) {
    for (const s of collisionSegs) {
      const abx = s.bx - s.ax, abz = s.bz - s.az;
      const k = clamp(((p.x - s.ax) * abx + (p.z - s.az) * abz) / (abx * abx + abz * abz), 0, 1);
      pushOut(p, s.ax + abx * k, s.az + abz * k, RADIUS + s.half);
    }
    for (const b of collisionBoxes) pushOut(p, clamp(p.x, b.minX, b.maxX), clamp(p.z, b.minZ, b.maxZ), RADIUS);
  }
  p.x = clamp(p.x, minX - 30, maxX + 30);
  p.z = clamp(p.z, minZ - 30, maxZ + 30);
}
function pushOut(p, cx, cz, R) {
  let dx = p.x - cx, dz = p.z - cz;
  const d = Math.hypot(dx, dz);
  if (d >= R) return;
  if (d < 1e-6) { dx = 1; dz = 0; } else { dx /= d; dz /= d; }
  p.x = cx + dx * R;
  p.z = cz + dz * R;
}

player.position.set(house.start.x, 0, house.start.z);

// ---------- head tracking (phone gyro) ----------
const orient = { alpha: 0, beta: 0, gamma: 0, have: false };
addEventListener('deviceorientation', (e) => {
  if (e.alpha == null) return;
  orient.alpha = e.alpha; orient.beta = e.beta; orient.gamma = e.gamma; orient.have = true;
});
const zee = new THREE.Vector3(0, 0, 1), yAxis = new THREE.Vector3(0, 1, 0);
const euler = new THREE.Euler(), q0 = new THREE.Quaternion();
const q1 = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5)); // camera looks out the back of the phone
const devQ = new THREE.Quaternion(), yawOffset = new THREE.Quaternion();
let needAlign = true;
const screenAngle = () => (screen.orientation && typeof screen.orientation.angle === 'number') ? screen.orientation.angle : (window.orientation || 0);
function readDevice(out) {
  euler.set(orient.beta * D2R, orient.alpha * D2R, -orient.gamma * D2R, 'YXZ');
  out.setFromEuler(euler).multiply(q1).multiply(q0.setFromAxisAngle(zee, -screenAngle() * D2R));
  return out;
}
const yawOf = (q) => { const f = new THREE.Vector3(0, 0, -1).applyQuaternion(q); return Math.atan2(-f.x, -f.z); };

// desktop fallback: drag to look, W/S or arrows to walk, space = one step
let deskYaw = house.start.facing * D2R, deskPitch = 0, dragging = false;
const keys = {};
addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') dragging = true; });
addEventListener('pointerup', () => { dragging = false; });
addEventListener('pointermove', (e) => {
  if (!dragging) return;
  deskYaw -= e.movementX * 0.004;
  deskPitch = clamp(deskPitch - e.movementY * 0.004, -1.4, 1.4);
});
addEventListener('keydown', (e) => { keys[e.code] = true; if (e.code === 'Space') onStep(); });
addEventListener('keyup', (e) => { keys[e.code] = false; });

// ---------- step detection (walk in place) ----------
let filtered = 0, above = false, lastStep = 0, walkUntil = 0, steps = 0;
function onStep() {
  const now = performance.now();
  lastStep = now;
  walkUntil = now + 650;
  steps++;
  $('stepCount').textContent = steps;
}
addEventListener('devicemotion', (e) => {
  const a = e.acceleration, g = e.accelerationIncludingGravity;
  if (!a || !g || a.x == null || g.x == null) return;
  // gravity direction = (with gravity) - (without); project the user's motion onto it = vertical bounce
  const gx = g.x - a.x, gy = g.y - a.y, gz = g.z - a.z;
  const gm = Math.hypot(gx, gy, gz) || 1;
  const vert = Math.abs((a.x * gx + a.y * gy + a.z * gz) / gm);
  filtered = filtered * 0.6 + vert * 0.4;
  const now = performance.now();
  if (!above && filtered > settings.threshold && now - lastStep > 280) { above = true; onStep(); }
  else if (above && filtered < settings.threshold * 0.45) above = false;
  // live meter on the setup screen
  $('meterBar').style.width = Math.min(100, (filtered / 4) * 100) + '%';
});

// ---------- setup screen ----------
const sens = $('sens'), speed = $('speed'), ipd = $('ipd');
sens.value = settings.threshold; speed.value = settings.speed; ipd.value = settings.ipd;
function syncSettings() {
  settings.threshold = +sens.value; settings.speed = +speed.value; settings.ipd = +ipd.value;
  localStorage.hv_sens = sens.value; localStorage.hv_speed = speed.value; localStorage.hv_ipd = ipd.value;
  $('sensVal').textContent = `(${(+sens.value).toFixed(1)})`;
  $('speedVal').textContent = `(${(+speed.value).toFixed(1)} m/s)`;
  $('ipdVal').textContent = `(${Math.round(ipd.value * 1000)} mm)`;
  $('meterMark').style.left = Math.min(100, (settings.threshold / 4) * 100) + '%';
}
[sens, speed, ipd].forEach((el) => el.addEventListener('input', syncSettings));
syncSettings();

$('enable').addEventListener('click', async () => {
  // iOS: both permission prompts must be started inside the tap
  const reqs = [];
  if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) reqs.push(DeviceOrientationEvent.requestPermission());
  if (typeof DeviceMotionEvent !== 'undefined' && DeviceMotionEvent.requestPermission) reqs.push(DeviceMotionEvent.requestPermission());
  try {
    const res = await Promise.all(reqs);
    if (res.some((r) => r !== 'granted')) { alert('Motion access was denied. Close the tab and reopen the link to try again.'); return; }
  } catch (err) { alert('Could not get motion access: ' + err.message); return; }
  $('enable').classList.add('hidden');
  $('calib').classList.remove('hidden');
});

let mode = null; // 'stereo' | 'mono' | null (setup screen)
let wakeLock = null;
async function enter(m) {
  mode = m;
  needAlign = true;
  $('intro').classList.add('hidden');
  $('hud').classList.toggle('hidden', m !== 'mono');
  try { wakeLock = await navigator.wakeLock?.request('screen'); } catch {}
  resize();
}
$('enter').addEventListener('click', () => enter('stereo'));
$('enterMono').addEventListener('click', () => enter('mono'));

let lastTap = 0;
addEventListener('touchend', (e) => {
  if (!mode) return;
  const now = performance.now();
  if (now - lastTap < 350) { mode = null; $('intro').classList.remove('hidden'); $('rotate').classList.add('hidden'); wakeLock?.release?.(); }
  lastTap = now;
});

// ---------- loop ----------
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  canvas.style.width = innerWidth + 'px';
  canvas.style.height = innerHeight + 'px';
}
addEventListener('resize', resize);
resize();

const fwd = new THREE.Vector3();
let curSpeed = 0, last = performance.now();
renderer.setAnimationLoop(() => {
  const now = performance.now();
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  // head rotation
  if (orient.have) {
    readDevice(devQ);
    if (needAlign) { yawOffset.setFromAxisAngle(yAxis, house.start.facing * D2R - yawOf(devQ)); needAlign = false; }
    head.quaternion.copy(yawOffset).multiply(devQ);
  } else {
    head.quaternion.setFromEuler(euler.set(deskPitch, deskYaw, 0, 'YXZ'));
  }

  // walking
  const back = keys.KeyS || keys.ArrowDown;
  const walking = now < walkUntil || keys.KeyW || keys.ArrowUp;
  const target = back ? -settings.speed : walking ? settings.speed : 0;
  curSpeed += clamp(target - curSpeed, -dt * 4, dt * 4);
  if (mode && Math.abs(curSpeed) > 0.001) {
    fwd.set(0, 0, -1).applyQuaternion(head.quaternion);
    fwd.y = 0;
    if (fwd.lengthSq() > 0.01) {
      fwd.normalize();
      player.position.addScaledVector(fwd, curSpeed * dt);
      collide(player.position);
    }
  }

  // draw
  const w = innerWidth, h = innerHeight;
  const portrait = mode === 'stereo' && h > w;
  $('rotate').classList.toggle('hidden', !portrait);
  if (mode === 'stereo') {
    const hw = w / 2;
    for (const c of [camL, camR]) { c.aspect = hw / h; c.updateProjectionMatrix(); }
    camL.position.x = -settings.ipd / 2;
    camR.position.x = settings.ipd / 2;
    renderer.setScissorTest(true);
    renderer.setViewport(0, 0, hw, h); renderer.setScissor(0, 0, hw, h); renderer.render(scene, camL);
    renderer.setViewport(hw, 0, hw, h); renderer.setScissor(hw, 0, hw, h); renderer.render(scene, camR);
    renderer.setScissorTest(false);
  } else {
    camMono.aspect = w / h;
    camMono.updateProjectionMatrix();
    renderer.setViewport(0, 0, w, h);
    renderer.render(scene, camMono);
    if (mode === 'mono') $('hud').textContent = `${steps} steps · ${curSpeed > 0.05 ? 'walking' : 'standing'} · double-tap for settings`;
  }
});

// for automated checks
window.__hv = { player, head, collide, onStep, scene, root, ready, renderer, built,
  look: (yaw, pitch) => { deskYaw = yaw; deskPitch = pitch; },
  hideRoof: (v) => root.traverse((o) => { if (o.isMesh && /roof|ceiling/.test([].concat(o.material)[0].name)) o.visible = !v; }) };
