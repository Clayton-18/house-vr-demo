import * as THREE from 'three';
import { house } from './house.js';

const $ = (id) => document.getElementById(id);
const D2R = THREE.MathUtils.DEG2RAD;
const clamp = THREE.MathUtils.clamp;

const settings = {
  threshold: parseFloat(localStorage.hv_sens || '1.4'),  // m/s^2 vertical bounce that counts as a step
  speed: parseFloat(localStorage.hv_speed || '1.3'),      // m/s while walking
  ipd: parseFloat(localStorage.hv_ipd || '0.063'),        // eye spacing, meters
};

// ---------- renderer / scene ----------
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#bcd6ec');
scene.fog = new THREE.Fog('#bcd6ec', 35, 110);

scene.add(new THREE.HemisphereLight('#ffffff', '#8d8272', 1.7));
const sun = new THREE.DirectionalLight('#fff1dc', 1.3);
sun.position.set(9, 20, 14);
scene.add(sun);

// player rig: player = feet on the floor, head = eye height + rotation, cameras inside the head
const player = new THREE.Object3D();
const head = new THREE.Object3D();
head.position.y = 1.6;
player.add(head);
scene.add(player);
const camMono = new THREE.PerspectiveCamera(70, 1, 0.05, 300);
const camL = new THREE.PerspectiveCamera(85, 1, 0.05, 300);
const camR = new THREE.PerspectiveCamera(85, 1, 0.05, 300);
head.add(camMono, camL, camR);

// ---------- procedural textures ----------
function canvasTex(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}
const rnd = (a, b) => a + Math.random() * (b - a);
const textures = {
  // texture tile size in meters is the second value
  wood: [canvasTex(512, (g, s) => {
    const rows = 8, rh = s / rows;
    for (let r = 0; r < rows; r++) {
      let x = -rnd(0, s);
      while (x < s) {
        const len = s * rnd(0.45, 0.9);
        g.fillStyle = `hsl(${rnd(26, 32)},${rnd(38, 48)}%,${rnd(36, 46)}%)`;
        g.fillRect(x, r * rh, len, rh);
        g.strokeStyle = 'rgba(30,18,8,.35)';
        g.lineWidth = 2;
        g.strokeRect(x, r * rh, len, rh);
        // with wrap, also draw the part that runs off the right edge on the left
        if (x + len > s) { g.fillRect(x - s, r * rh, len, rh); g.strokeRect(x - s, r * rh, len, rh); }
        x += len;
      }
    }
  }), 1.6],
  // light wood-look plank tile; tinted by the room color
  plank: [canvasTex(512, (g, s) => {
    const rows = 6, rh = s / rows;
    for (let r = 0; r < rows; r++) {
      let x = -rnd(0, s);
      while (x < s) {
        const len = s * rnd(0.55, 0.95);
        g.fillStyle = `hsl(${rnd(28, 36)},${rnd(6, 14)}%,${rnd(84, 93)}%)`;
        g.strokeStyle = 'rgba(80,70,60,.28)';
        g.lineWidth = 2;
        for (const off of [0, -s]) { g.fillRect(x + off, r * rh, len, rh); g.strokeRect(x + off, r * rh, len, rh); }
        x += len;
      }
    }
  }), 2.4],
  tile: [canvasTex(256, (g, s) => {
    g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, s, s);
    const n = 4, ts = s / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      g.fillStyle = `hsl(0,0%,${rnd(93, 99)}%)`;
      g.fillRect(i * ts + 2, j * ts + 2, ts - 4, ts - 4);
    }
  }), 1.2],
  carpet: [canvasTex(256, (g, s) => {
    const img = g.createImageData(s, s);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = rnd(215, 255);
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }), 0.6],
  concrete: [canvasTex(256, (g, s) => {
    const img = g.createImageData(s, s);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = rnd(225, 250);
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }), 2],
  grass: [canvasTex(256, (g, s) => {
    g.fillStyle = '#6f9a4e'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 4000; i++) {
      g.fillStyle = `hsl(${rnd(80, 105)},${rnd(30, 50)}%,${rnd(28, 45)}%)`;
      g.fillRect(rnd(0, s), rnd(0, s), 2, rnd(2, 5));
    }
  }), 3],
};

// horizontal rectangle with UVs taken from world position, so textures stay to scale
function floorRect(x0, z0, x1, z1, y, material, tile) {
  const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
  geo.rotateX(-Math.PI / 2);
  geo.translate((x0 + x1) / 2, y, (z0 + z1) / 2);
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / tile, -pos.getZ(i) / tile);
  const m = new THREE.Mesh(geo, material);
  scene.add(m);
  return m;
}

// ---------- build the house ----------
const H = house.wallHeight;
const wallMat = new THREE.MeshStandardMaterial({ color: house.wallColor, roughness: 0.92 });
const trimMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6 });
const glassMat = new THREE.MeshStandardMaterial({ color: '#a9cbe6', transparent: true, opacity: 0.22, roughness: 0.05, depthWrite: false });
const claddingMat = new THREE.MeshStandardMaterial({ color: house.exteriorColor || house.wallColor, roughness: 0.95 });
const SIDES = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] }; // plan directions (x, z)
const collisionSegs = []; // {ax, az, bx, bz, half}
const collisionBoxes = []; // {minX, maxX, minZ, maxZ}
let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;

function addBox(w, h, d, mat, x, y, z, rotY = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.rotation.y = rotY;
  scene.add(m);
  return m;
}

for (const wall of house.walls) {
  const [ax, az] = wall.from, [bx, bz] = wall.to;
  const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
  const ux = dx / L, uz = dz / L, ang = Math.atan2(dz, dx), t = wall.t;
  minX = Math.min(minX, ax, bx); maxX = Math.max(maxX, ax, bx);
  minZ = Math.min(minZ, az, bz); maxZ = Math.max(maxZ, az, bz);

  // a thin skin on one face of the wall: brick-tone outside, or an accent paint color inside
  const skins = [];
  if (wall.out) skins.push({ n: SIDES[wall.out], mat: claddingMat });
  if (wall.paint) skins.push({ n: SIDES[wall.paint.side], mat: new THREE.MeshStandardMaterial({ color: wall.paint.color, roughness: 0.92 }) });
  const piece = (s0, s1, y0, y1, mat = wallMat, depth = t) => {
    if (s1 - s0 < 0.001 || y1 - y0 < 0.001) return;
    const s = (s0 + s1) / 2;
    const cx = ax + ux * s, cz = az + uz * s;
    addBox(s1 - s0, y1 - y0, depth, mat, cx, (y0 + y1) / 2, cz, -ang);
    if (mat !== wallMat) return;
    for (const sk of skins) {
      const off = t / 2 + 0.006;
      addBox(s1 - s0, y1 - y0, 0.01, sk.mat, cx + sk.n[0] * off, (y0 + y1) / 2, cz + sk.n[1] * off, -ang);
    }
  };
  const solid = (s0, s1) => {
    if (s1 - s0 > 0.001) collisionSegs.push({ ax: ax + ux * s0, az: az + uz * s0, bx: ax + ux * s1, bz: az + uz * s1, half: t / 2 });
  };

  const ops = [...(wall.openings || [])].sort((a, b) => a.at - b.at);
  let cursor = -t / 2, collStart = 0;
  for (const op of ops) {
    const s0 = op.at - op.width / 2, s1 = op.at + op.width / 2;
    piece(cursor, s0, 0, H);
    const trim = 0.05, td = t + 0.03;
    if (op.type === 'door') {
      const dh = op.height || 2.1;
      piece(s0, s1, dh, H);
      piece(s0 - trim, s0, 0, dh + trim, trimMat, td);
      piece(s1, s1 + trim, 0, dh + trim, trimMat, td);
      piece(s0 - trim, s1 + trim, dh, dh + trim, trimMat, td);
      solid(collStart, s0);
      collStart = s1;
    } else if (op.type === 'panel') {
      // closed door (e.g. garage): a flat panel set into the opening, still solid
      const ph = op.height || 2.13;
      piece(s0, s1, ph, H);
      piece(s0, s1, 0, ph, new THREE.MeshStandardMaterial({ color: op.color || '#eeeeee', roughness: 0.7 }), t * 0.5);
    } else {
      piece(s0, s1, 0, op.sill);
      piece(s0, s1, op.head, H);
      piece(s0, s1, op.sill + 0.005, op.head - 0.005, glassMat, 0.01);
      piece(s0 - trim, s1 + trim, op.sill - trim, op.sill, trimMat, td + 0.04);
      piece(s0 - trim, s1 + trim, op.head, op.head + trim, trimMat, td);
      piece(s0 - trim, s0, op.sill, op.head, trimMat, td);
      piece(s1, s1 + trim, op.sill, op.head, trimMat, td);
    }
    cursor = s1;
  }
  piece(cursor, L + t / 2, 0, H);
  solid(collStart, L);
}

for (const room of house.rooms) {
  const [x0, z0, x1, z1] = room.rect;
  const [tex, tile] = textures[room.floor] || textures.concrete;
  const roughness = room.floor === 'wood' ? 0.55 : room.floor === 'tile' ? 0.35 : 0.95;
  floorRect(x0, z0, x1, z1, 0.002, new THREE.MeshStandardMaterial({ map: tex, color: room.color, roughness }), tile);
  if (room.name) {
    label(room.name, (x0 + x1) / 2, (z0 + z1) / 2);
    const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.18, 24), new THREE.MeshBasicMaterial({ color: '#fffbe8' }));
    lamp.rotation.x = Math.PI / 2;
    lamp.position.set((x0 + x1) / 2, H - 0.01, (z0 + z1) / 2);
    scene.add(lamp);
  }
}

for (const f of house.furniture) {
  const y = f.y || 0;
  const mat = new THREE.MeshStandardMaterial({ color: f.color, roughness: 0.8 });
  if (f.shape === 'cyl') {
    const r = Math.min(f.w, f.d) / 2;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, f.h, 28), mat);
    m.position.set(f.x, y + f.h / 2, f.z);
    scene.add(m);
  } else {
    addBox(f.w, f.h, f.d, mat, f.x, y + f.h / 2, f.z);
  }
  if (f.solid !== false && y < 1.0) {
    collisionBoxes.push({ minX: f.x - f.w / 2, maxX: f.x + f.w / 2, minZ: f.z - f.d / 2, maxZ: f.z + f.d / 2 });
  }
}

// ceiling, roof, yard
const ceil = new THREE.Mesh(new THREE.PlaneGeometry(maxX - minX, maxZ - minZ), new THREE.MeshStandardMaterial({ color: '#fbfaf7', emissive: '#c9c6bf', roughness: 1 }));
ceil.rotation.x = Math.PI / 2;
ceil.position.set((minX + maxX) / 2, H - 0.002, (minZ + maxZ) / 2);
scene.add(ceil);
const roof = addBox(maxX - minX + 0.8, 0.25, maxZ - minZ + 0.8, new THREE.MeshStandardMaterial({ color: '#5a5e65', roughness: 0.9 }),
  (minX + maxX) / 2, H + 0.125, (minZ + maxZ) / 2);
floorRect(minX - 80, minZ - 80, maxX + 80, maxZ + 80, -0.01, new THREE.MeshStandardMaterial({ map: textures.grass[0], roughness: 1 }), textures.grass[1]);

function label(text, x, z) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(18,22,28,.6)';
  if (g.roundRect) { g.beginPath(); g.roundRect(56, 20, 400, 88, 40); g.fill(); } else g.fillRect(56, 20, 400, 88);
  g.fillStyle = '#fff';
  g.font = '600 56px -apple-system, Helvetica, Arial, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 256, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false }));
  s.scale.set(1.1, 0.275, 1);
  s.position.set(x, 2.3, z);
  scene.add(s);
}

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
window.__hv = { player, head, collide, onStep, scene, roof, ceil,
  look: (yaw, pitch) => { deskYaw = yaw; deskPitch = pitch; } };
