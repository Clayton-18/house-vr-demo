// Turns the house description (house.js) into geometry, grouped by category + material key.
// Used three ways: live in the viewer (fallback), exported to Blender for the lighting bake,
// and for collision (always).
//
// Categories: ARCH (walls, floors, trim, roof - baked), FURN (built-in furniture - baked),
// GROUND (lawn - baked at low res), GLASS and LAMP (never baked), MODEL (downloaded furniture).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const DIR = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] };
export const yawFor = (face) => ({ S: 0, E: Math.PI / 2, N: Math.PI, W: -Math.PI / 2 }[face || 'S']);
const hex = (c) => c.replace('#', '').toLowerCase();

// texture coordinates in meters, projected along the face's main axis, so tiling textures stay to scale
function worldUV(geo) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    if (ay >= ax && ay >= az) uv.setXY(i, p.getX(i), -p.getZ(i));
    else if (ax >= az) uv.setXY(i, p.getZ(i), p.getY(i));
    else uv.setXY(i, p.getX(i), p.getY(i));
  }
}

export function buildHouse(house) {
  const H = house.wallHeight;
  const parts = new Map();
  const segs = [], boxes = [], labels = [], models = [], roomLights = [];
  const put = (cat, key, geo) => {
    const k = `${cat}|${key}`;
    if (!parts.has(k)) parts.set(k, []);
    parts.get(k).push(geo);
  };
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
  function place(geo, x, y, z, rotY = 0) {
    M.compose(V.set(x, y, z), Q.setFromEuler(E.set(0, rotY, 0)), ONE);
    geo.applyMatrix4(M);
    worldUV(geo);
    return geo;
  }
  const box = (cat, key, w, h, d, x, y, z, rotY = 0) => {
    if (w <= 0.0005 || h <= 0.0005 || d <= 0.0005) return;
    put(cat, key, place(new THREE.BoxGeometry(w, h, d), x, y, z, rotY));
  };
  const cyl = (cat, key, r, h, x, y, z, seg = 24, preRotX = 0, rotY = 0) => {
    const g = new THREE.CylinderGeometry(r, r, h, seg);
    if (preRotX) g.rotateX(preRotX);
    put(cat, key, place(g, x, y, z, rotY));
  };

  // a local frame for furniture: origin at the item's center on the floor, +z = the item's front
  function frame(item) {
    const yaw = yawFor(item.face);
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const ew = item.face === 'E' || item.face === 'W';
    const L = ew ? item.d : item.w;   // length across the front
    const D = ew ? item.w : item.d;   // depth front-to-back
    const y0 = item.y || 0;
    const at = (lx, lz) => [item.x + lx * c + lz * s, item.z - lx * s + lz * c];
    return {
      L, D, yaw,
      box: (cat, key, w, h, d, lx, ly, lz) => { const [x, z] = at(lx, lz); box(cat, key, w, h, d, x, y0 + ly, z, yaw); },
      cyl: (cat, key, r, h, lx, ly, lz, seg = 24, preRotX = 0) => { const [x, z] = at(lx, lz); cyl(cat, key, r, h, x, y0 + ly, z, seg, preRotX, yaw); },
    };
  }

  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;

  // ---------------- walls ----------------
  for (const wall of house.walls) {
    const [ax, az] = wall.from, [bx, bz] = wall.to;
    const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
    const ux = dx / L, uz = dz / L, ang = Math.atan2(dz, dx), t = wall.t;
    minX = Math.min(minX, ax, bx); maxX = Math.max(maxX, ax, bx);
    minZ = Math.min(minZ, az, bz); maxZ = Math.max(maxZ, az, bz);
    const left = [-uz, ux]; // normal on the wall's left side
    const sideOf = (dir) => (dir ? (DIR[dir][0] * left[0] + DIR[dir][1] * left[1] > 0 ? 1 : -1) : 0);
    const outSide = sideOf(wall.out), paintSide = wall.paint ? sideOf(wall.paint.side) : 0;
    const paintKey = wall.paint ? `paint_${hex(wall.paint.color)}` : null;

    const at = (s, off) => [ax + ux * s + left[0] * off, az + uz * s + left[1] * off];
    const piece = (s0, s1, y0, y1, key = 'paint', depth = t, off = 0, cat = 'ARCH') => {
      if (s1 - s0 < 0.001 || y1 - y0 < 0.001) return;
      const [x, z] = at((s0 + s1) / 2, off);
      box(cat, key, s1 - s0, y1 - y0, depth, x, (y0 + y1) / 2, z, -ang);
      if (key !== 'paint') return;
      const skin = t / 2 + 0.006;
      if (outSide) { const [cx, cz] = at((s0 + s1) / 2, outSide * skin); box('ARCH', 'brick', s1 - s0, y1 - y0, 0.01, cx, (y0 + y1) / 2, cz, -ang); }
      if (paintSide) { const [cx, cz] = at((s0 + s1) / 2, paintSide * skin); box('ARCH', paintKey, s1 - s0, y1 - y0, 0.01, cx, (y0 + y1) / 2, cz, -ang); }
    };
    const solidSeg = (s0, s1) => {
      if (s1 - s0 > 0.001) { const [x0, z0] = at(s0, 0), [x1, z1] = at(s1, 0); segs.push({ ax: x0, az: z0, bx: x1, bz: z1, half: t / 2 }); }
    };
    const baseboard = (s0, s1) => {
      for (const side of [1, -1]) {
        if (side === outSide) continue;
        const off = side * (t / 2 + 0.008 + (side === paintSide ? 0.011 : 0));
        const [x, z] = at((s0 + s1) / 2, off);
        if (s1 - s0 > 0.02) box('ARCH', 'trim', s1 - s0, 0.1, 0.014, x, 0.05, z, -ang);
      }
    };

    const ops = [...(wall.openings || [])].sort((a, b) => a.at - b.at);
    let cursor = -t / 2, collStart = 0, baseStart = -t / 2;
    for (const op of ops) {
      const s0 = op.at - op.width / 2, s1 = op.at + op.width / 2;
      piece(cursor, s0, 0, H);
      const tr = 0.06, td = t + 0.03;
      if (op.type === 'door') {
        const dh = op.height || 2.03;
        piece(s0, s1, dh, H);
        piece(s0 - tr, s0, 0, dh + tr, 'trim', td);
        piece(s1, s1 + tr, 0, dh + tr, 'trim', td);
        piece(s0 - tr, s1 + tr, dh, dh + tr, 'trim', td);
        solidSeg(collStart, s0); collStart = s1;
        baseboard(baseStart, s0 - tr); baseStart = s1 + tr;
        // the door slab, standing open at 90 degrees
        if (op.leaf !== false && (!wall.out || op.leaf)) {
          const sw = op.swing || (outSide ? -outSide : 1);
          const hingeEnd = op.hinge === 'end';
          const sh = hingeEnd ? s1 - 0.025 : s0 + 0.025;
          const lw = op.width - 0.03;
          const n = [left[0] * sw, left[1] * sw];
          const hx = ax + ux * sh + n[0] * (t / 2), hz = az + uz * sh + n[1] * (t / 2);
          const cx = hx + n[0] * (lw / 2), cz = hz + n[1] * (lw / 2);
          const leafYaw = -Math.atan2(n[1], n[0]);
          box('FURN', op.leafKey || 'door', lw, dh - 0.02, 0.04, cx, (dh - 0.02) / 2, cz, leafYaw);
          const kx = hx + n[0] * (lw - 0.07), kz = hz + n[1] * (lw - 0.07);
          box('FURN', 'steel', 0.03, 0.03, 0.12, kx, 0.95, kz, leafYaw);
        }
      } else if (op.type === 'panel') {
        const ph = op.height || 2.13;
        piece(s0, s1, ph, H);
        piece(s0, s1, 0, ph, op.key || 'garagedoor', t * 0.5);
        // horizontal panel seams on the outside
        if (outSide) for (let k = 1; k < 4; k++) {
          const [x, z] = at((s0 + s1) / 2, outSide * (t * 0.25 + 0.004));
          box('ARCH', 'seam', s1 - s0, 0.012, 0.006, x, (ph / 4) * k, z, -ang);
        }
        baseboard(baseStart, s0); baseStart = s1;
      } else {
        const sill = op.sill, head = op.head;
        piece(s0, s1, 0, sill);
        piece(s0, s1, head, H);
        piece(s0 + 0.03, s1 - 0.03, sill + 0.03, head - 0.03, 'glass', 0.01, 0, 'GLASS');
        // frame: sill, head, jambs, and a meeting rail (single-hung)
        piece(s0 - tr, s1 + tr, sill - 0.035, sill, 'trim', td + 0.05);
        piece(s0 - tr, s1 + tr, head, head + tr, 'trim', td);
        piece(s0 - tr, s0, sill, head, 'trim', td);
        piece(s1, s1 + tr, sill, head, 'trim', td);
        piece(s0, s1, sill, sill + 0.03, 'trim', t);
        piece(s0, s1, head - 0.03, head, 'trim', t);
        piece(s0, s0 + 0.03, sill, head, 'trim', t);
        piece(s1 - 0.03, s1, sill, head, 'trim', t);
        piece(s0, s1, (sill + head) / 2 - 0.02, (sill + head) / 2 + 0.02, 'trim', t * 0.6);
      }
      cursor = s1;
    }
    piece(cursor, L + t / 2, 0, H);
    solidSeg(collStart, L);
    baseboard(baseStart, L + t / 2);
  }

  // ---------------- floors, labels, lights ----------------
  const floorPlane = (cat, key, x0, z0, x1, z1, y) => {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
    g.rotateX(-Math.PI / 2);
    put(cat, key, place(g, (x0 + x1) / 2, y, (z0 + z1) / 2));
  };
  for (const room of house.rooms) {
    const [x0, z0, x1, z1] = room.rect;
    floorPlane('ARCH', room.floor, x0, z0, x1, z1, 0.002);
    if (!room.name) continue;
    labels.push({ text: room.name, x: (x0 + x1) / 2, z: (z0 + z1) / 2 });
    if (room.outdoor) continue;
    // recessed cans on a rough grid, plus one area light per room for the bake
    const w = x1 - x0, d = z1 - z0;
    const nx = Math.max(1, Math.round(w / 2.6)), nz = Math.max(1, Math.round(d / 2.6));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const g = new THREE.CircleGeometry(0.085, 20);
      g.rotateX(Math.PI / 2);
      put('LAMP', 'lamp', place(g, x0 + (w * (i + 0.5)) / nx, H - 0.004, z0 + (d * (j + 0.5)) / nz));
    }
    roomLights.push({ name: room.name, x: (x0 + x1) / 2, z: (z0 + z1) / 2, w, d });
  }

  // ---------------- ceiling, roof ----------------
  const OH = 0.45; // eave overhang
  const rx0 = minX - OH, rx1 = maxX + OH, rz0 = minZ - OH, rz1 = maxZ + OH;
  {
    const g = new THREE.PlaneGeometry(rx1 - rx0, rz1 - rz0);
    g.rotateX(Math.PI / 2); // faces down
    put('ARCH', 'ceiling', place(g, (rx0 + rx1) / 2, H - 0.002, (rz0 + rz1) / 2));
  }
  put('ARCH', 'roof', hipRoof(rx0, rz0, rx1, rz1, H, house.roofPitch || 0.5));
  for (const [w, d, x, z] of [
    [rx1 - rx0, 0.04, (rx0 + rx1) / 2, rz0], [rx1 - rx0, 0.04, (rx0 + rx1) / 2, rz1],
    [0.04, rz1 - rz0, rx0, (rz0 + rz1) / 2], [0.04, rz1 - rz0, rx1, (rz0 + rz1) / 2],
  ]) box('ARCH', 'trim', w, 0.22, d, x, H + 0.07, z);

  // ---------------- yard ----------------
  const G = 36;
  floorPlane('GROUND', 'grass', (minX + maxX) / 2 - G, (minZ + maxZ) / 2 - G, (minX + maxX) / 2 + G, (minZ + maxZ) / 2 + G, -0.01);
  if (house.fence) {
    const f = house.fence, fh = f.h || 1.83;
    const run = (x0, z0, x1, z1) => {
      const len = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(z1 - z0, x1 - x0);
      box('ARCH', 'fence', len, fh, 0.02, (x0 + x1) / 2, fh / 2, (z0 + z1) / 2, -a);
      for (const y of [0.25, fh - 0.3]) box('ARCH', 'fence', len, 0.09, 0.04, (x0 + x1) / 2 - Math.sin(a) * 0.03, y, (z0 + z1) / 2 + Math.cos(a) * 0.03, -a);
      const n = Math.ceil(len / 2.4);
      for (let i = 0; i <= n; i++) { const k = i / n; box('ARCH', 'fence', 0.09, fh + 0.05, 0.09, x0 + (x1 - x0) * k, (fh + 0.05) / 2, z0 + (z1 - z0) * k); }
      segs.push({ ax: x0, az: z0, bx: x1, bz: z1, half: 0.05 });
    };
    for (const r of f.runs) run(...r);
  }

  // ---------------- furniture ----------------
  for (const it of house.furniture) {
    const type = it.type || 'box';
    const solid = it.solid !== false && type !== 'rug' && type !== 'curtain' && type !== 'art';
    if (solid && (it.y || 0) < 1.0) {
      boxes.push({ minX: it.x - it.w / 2, maxX: it.x + it.w / 2, minZ: it.z - it.d / 2, maxZ: it.z + it.d / 2 });
    }
    const key = it.key || (it.color ? `c_${hex(it.color)}` : 'c_cccccc');
    const f = frame(it);
    const L = f.L, D = f.D, h = it.h;
    switch (type) {
      case 'model':
        models.push({ id: it.model, node: it.node, x: it.x, z: it.z, y: it.y || 0, yaw: yawFor(it.face), scale: it.scale || 1, bake: it.bake !== false });
        break;
      case 'cyl':
        cyl('FURN', key, Math.min(it.w, it.d) / 2, h, it.x, (it.y || 0) + h / 2, it.z, 32);
        break;
      case 'cabinet': case 'upper': {
        const upper = type === 'upper';
        const kick = upper ? 0 : 0.1, topT = it.top === false || upper ? 0 : 0.03;
        const bodyH = h - topT;
        f.box('FURN', 'cabinet', L, bodyH - kick, D - 0.02, 0, kick + (bodyH - kick) / 2, -0.01);
        if (kick) f.box('FURN', 'c_3a3a3a', L, kick, D - 0.08, 0, kick / 2, -0.04);
        if (topT) f.box('FURN', it.topKey || 'granite', L + 0.02, topT, D + 0.02, 0, bodyH + topT / 2, 0.01);
        const n = Math.max(1, Math.round(L / 0.46)), dw = L / n;
        const drawerH = upper ? 0 : 0.16;
        const zf = D / 2;
        const shaker = (cx, cy, w, hh, horizontal) => {
          const fr = 0.055;
          f.box('FURN', 'cabinet', w - 0.006, hh - 0.006, 0.01, cx, cy, zf + 0.005);
          f.box('FURN', 'cabinet', w - 0.006, fr, 0.019, cx, cy + hh / 2 - fr / 2 - 0.003, zf + 0.0095);
          f.box('FURN', 'cabinet', w - 0.006, fr, 0.019, cx, cy - hh / 2 + fr / 2 + 0.003, zf + 0.0095);
          f.box('FURN', 'cabinet', fr, hh - 0.006, 0.019, cx - w / 2 + fr / 2 + 0.003, cy, zf + 0.0095);
          f.box('FURN', 'cabinet', fr, hh - 0.006, 0.019, cx + w / 2 - fr / 2 - 0.003, cy, zf + 0.0095);
          if (horizontal) f.box('FURN', 'steel', 0.13, 0.012, 0.03, cx, cy, zf + 0.03);
          else f.box('FURN', 'steel', 0.012, 0.13, 0.03, cx + (w / 2 - 0.05) * (horizontal === 0 ? -1 : 1), upper ? cy - hh / 2 + 0.1 : cy + hh / 2 - 0.1, zf + 0.03);
        };
        for (let i = 0; i < n; i++) {
          const cx = -L / 2 + dw * (i + 0.5);
          if (it.appliance === i) { f.box('FURN', 'steel', dw - 0.006, bodyH - kick - 0.01, 0.02, cx, kick + (bodyH - kick) / 2, zf + 0.01); continue; }
          const doorH = bodyH - kick - drawerH;
          shaker(cx, kick + doorH / 2, dw, doorH, i % 2 ? false : 0);
          if (drawerH) shaker(cx, kick + doorH + drawerH / 2, dw, drawerH, true);
        }
        if (it.sink) {
          f.box('FURN', 'steel', 0.7, 0.012, 0.42, it.sinkAt || 0, bodyH + topT + 0.001, -0.02);
          f.cyl('FURN', 'steel', 0.016, 0.32, it.sinkAt || 0, bodyH + topT + 0.16, -D / 2 + 0.08, 12);
          f.box('FURN', 'steel', 0.03, 0.03, 0.22, it.sinkAt || 0, bodyH + topT + 0.32, -D / 2 + 0.18);
        }
        break;
      }
      case 'vanity': {
        f.box('FURN', 'cabinet', L, h - 0.1 - 0.03, D - 0.02, 0, 0.1 + (h - 0.13) / 2, -0.01);
        f.box('FURN', 'c_3a3a3a', L, 0.1, D - 0.08, 0, 0.05, -0.04);
        f.box('FURN', 'porcelain', L + 0.02, 0.03, D + 0.02, 0, h - 0.015, 0.01);
        const n = Math.max(1, Math.round(L / 0.5)), dw = L / n;
        for (let i = 0; i < n; i++) {
          const cx = -L / 2 + dw * (i + 0.5);
          f.box('FURN', 'cabinet', dw - 0.008, h - 0.16, 0.018, cx, 0.1 + (h - 0.16) / 2, D / 2 + 0.009);
          f.box('FURN', 'steel', 0.012, 0.1, 0.025, cx + dw / 2 - 0.05, h - 0.2, D / 2 + 0.03);
        }
        for (const sx of it.sinks || [0]) {
          f.box('FURN', 'c_e9e9e7', 0.42, 0.006, 0.3, sx, h + 0.001, 0.02);
          f.cyl('FURN', 'steel', 0.014, 0.18, sx, h + 0.09, -D / 2 + 0.07, 12);
          f.box('FURN', 'steel', 0.025, 0.025, 0.12, sx, h + 0.18, -D / 2 + 0.12);
        }
        // mirror on the wall behind
        f.box('FURN', 'mirror', L - 0.04, 0.9, 0.012, 0, h + 0.25 + 0.45, -D / 2 - 0.006);
        break;
      }
      case 'fridge': {
        f.box('FURN', 'steel', L - 0.01, h, D - 0.04, 0, h / 2, -0.02);
        f.box('FURN', 'c_222222', 0.006, h * 0.62, 0.01, 0, h * 0.69, D / 2);
        f.box('FURN', 'c_222222', L - 0.01, 0.006, 0.01, 0, h * 0.38, D / 2);
        for (const sx of [-0.05, 0.05]) f.box('FURN', 'steel', 0.02, h * 0.4, 0.05, sx, h * 0.68, D / 2 + 0.03);
        f.box('FURN', 'steel', L * 0.6, 0.02, 0.05, 0, h * 0.33, D / 2 + 0.03);
        break;
      }
      case 'range': {
        f.box('FURN', 'steel', L, 0.91, D - 0.03, 0, 0.455, -0.015);
        f.box('FURN', 'black', L - 0.01, 0.012, D - 0.06, 0, 0.916, -0.015);
        f.box('FURN', 'black', L - 0.16, 0.36, 0.01, 0, 0.42, D / 2 - 0.01);
        f.box('FURN', 'steel', L - 0.1, 0.02, 0.05, 0, 0.7, D / 2 + 0.01);
        f.box('FURN', 'steel', L, 0.14, 0.06, 0, 0.98, -D / 2 + 0.03);
        for (const [cx, cz] of [[-0.19, -0.12], [0.19, -0.12], [-0.19, 0.14], [0.19, 0.14]]) f.cyl('FURN', 'c_333333', 0.1, 0.004, cx, 0.924, cz, 24);
        break;
      }
      case 'microwave': {
        f.box('FURN', 'steel', L, h, D, 0, h / 2, 0);
        f.box('FURN', 'black', L * 0.62, h * 0.7, 0.006, -L * 0.1, h / 2, D / 2 + 0.003);
        break;
      }
      case 'washer': {
        f.box('FURN', 'c_f4f4f4', L - 0.02, h, D - 0.02, 0, h / 2, 0);
        f.cyl('FURN', 'c_8a8f96', 0.2, 0.02, 0, h * 0.48, D / 2, 32, Math.PI / 2);
        f.cyl('FURN', 'black', 0.15, 0.024, 0, h * 0.48, D / 2, 32, Math.PI / 2);
        f.box('FURN', 'c_e2e2e2', L - 0.02, 0.1, D * 0.25, 0, h + 0.05, -D / 2 + D * 0.125);
        break;
      }
      case 'bed': {
        const fabric = it.frameKey || 'c_6d6f73';
        f.box('FURN', fabric, L, 0.3, D, 0, 0.15, 0);
        f.box('FURN', 'bedding', L - 0.02, 0.24, D - 0.05, 0, 0.42, -0.02);
        f.box('FURN', 'bedding', L + 0.06, 0.06, D * 0.72, 0, 0.565, D / 2 - D * 0.36 + 0.03);
        f.box('FURN', 'bedding', 0.02, 0.3, D * 0.72, -L / 2 - 0.03, 0.42, D / 2 - D * 0.36 + 0.03);
        f.box('FURN', 'bedding', 0.02, 0.3, D * 0.72, L / 2 + 0.03, 0.42, D / 2 - D * 0.36 + 0.03);
        f.box('FURN', 'bedding', L + 0.06, 0.3, 0.02, 0, 0.42, D / 2 + 0.04);
        const np = L > 1.7 ? 3 : 2, pw = (L - 0.12) / np;
        for (let i = 0; i < np; i++) f.box('FURN', 'bedding', pw - 0.04, 0.15, 0.42, -L / 2 + 0.06 + pw * (i + 0.5), 0.62, -D / 2 + 0.3);
        if (it.throwKey) f.box('FURN', it.throwKey, L + 0.08, 0.02, 0.42, 0, 0.6, D / 2 - 0.3);
        f.box('FURN', it.headKey || fabric, L + 0.1, it.headH || 1.25, 0.08, 0, (it.headH || 1.25) / 2, -D / 2 - 0.04);
        break;
      }
      case 'toilet': {
        f.box('FURN', 'porcelain', 0.48, 0.38, 0.19, 0, 0.6, -D / 2 + 0.1);
        f.box('FURN', 'porcelain', 0.5, 0.03, 0.21, 0, 0.8, -D / 2 + 0.1);
        f.cyl('FURN', 'porcelain', 0.18, 0.36, 0, 0.2, 0.05, 28);
        f.cyl('FURN', 'porcelain', 0.2, 0.03, 0, 0.395, 0.05, 28);
        f.box('FURN', 'porcelain', 0.2, 0.36, 0.25, 0, 0.18, -0.12);
        break;
      }
      case 'tub': {
        const wt = 0.08;
        f.box('FURN', 'porcelain', L, h, wt, 0, h / 2, D / 2 - wt / 2);
        f.box('FURN', 'porcelain', L, h, wt, 0, h / 2, -D / 2 + wt / 2);
        f.box('FURN', 'porcelain', wt, h, D, -L / 2 + wt / 2, h / 2, 0);
        f.box('FURN', 'porcelain', wt, h, D, L / 2 - wt / 2, h / 2, 0);
        f.box('FURN', 'porcelain', L, 0.12, D, 0, 0.06, 0);
        break;
      }
      case 'shelves': {
        const st = 0.02;
        f.box('FURN', 'cabinet', st, h, D, -L / 2 + st / 2, h / 2, 0);
        f.box('FURN', 'cabinet', st, h, D, L / 2 - st / 2, h / 2, 0);
        for (let i = 0; i <= 5; i++) f.box('FURN', 'cabinet', L, st, D, 0, 0.05 + (h - 0.07) * i / 5, 0);
        for (let i = 1; i < 5; i++) for (let j = 0; j < 2; j++) f.box('FURN', ['c_c9c2b6', 'c_9aa3ab'][(i + j) % 2], L * 0.36, 0.1, D * 0.7, -L / 4 + j * L / 2, 0.06 + (h - 0.07) * i / 5 + 0.06, 0);
        break;
      }
      case 'sofa': {
        // modern track-arm sofa: legs, base, arms, back, two seat + two back cushions
        const arm = 0.17, inner = L - 2 * arm, n = it.cushions || 2, cw = inner / n;
        for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) f.box('FURN', 'c_222222', 0.05, 0.08, 0.05, sx * (L / 2 - 0.06), 0.04, sz * (D / 2 - 0.06));
        f.box('FURN', key, L, 0.32, D, 0, 0.24, 0);
        for (const sx of [-1, 1]) f.box('FURN', key, arm, 0.6, D, sx * (L / 2 - arm / 2), 0.38, 0);
        f.box('FURN', key, inner, 0.48, 0.18, 0, 0.6, -D / 2 + 0.09);
        for (let i = 0; i < n; i++) {
          const cx = -inner / 2 + cw * (i + 0.5);
          f.box('FURN', key, cw - 0.012, 0.13, D - 0.22, cx, 0.465, 0.08);
          f.box('FURN', key, cw - 0.012, 0.36, 0.15, cx, 0.72, -D / 2 + 0.25);
        }
        break;
      }
      case 'tv':
        f.box('FURN', 'black', L, h, 0.04, 0, h / 2, 0);
        break;
      case 'curtain': {
        const folds = Math.max(3, Math.round(L / 0.12));
        for (let i = 0; i < folds; i++) f.box('FURN', key, L / folds + 0.01, h, D * (i % 2 ? 0.6 : 1), -L / 2 + (L / folds) * (i + 0.5), h / 2, i % 2 ? -D * 0.2 : 0);
        break;
      }
      case 'glasspanel':
        f.box('GLASS', 'glass', L, h, 0.01, 0, h / 2, 0);
        break;
      default:
        box('FURN', key, it.w, h, it.d, it.x, (it.y || 0) + h / 2, it.z);
    }
  }

  // merge everything that shares a category + material into one mesh
  const meshes = [];
  for (const [k, geos] of parts) {
    const [cat, mkey] = k.split('|');
    const g = mergeGeometries(geos, false);
    meshes.push({ cat, key: mkey, geometry: g, name: `${cat}:${mkey}` });
  }
  return { meshes, segs, boxes, labels, models, roomLights, bounds: { minX, maxX, minZ, maxZ } };
}

function hipRoof(x0, z0, x1, z1, y, pitch) {
  const swap = x1 - x0 > z1 - z0;
  const P = (a, b, h) => (swap ? [b, h, a] : [a, h, b]); // build along z, swap axes if the house is wider than deep
  const [a0, a1, b0, b1] = swap ? [z0, z1, x0, x1] : [x0, x1, z0, z1];
  const w = a1 - a0, rise = (w / 2) * pitch, ca = (a0 + a1) / 2;
  const A = P(a0, b0, y), B = P(a1, b0, y), C = P(a1, b1, y), D = P(a0, b1, y);
  const R0 = P(ca, b0 + w / 2, y + rise), R1 = P(ca, b1 - w / 2, y + rise);
  const tris = [[A, B, R0], [B, C, R1], [B, R1, R0], [C, D, R1], [D, A, R0], [D, R0, R1]];
  const pos = [];
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3();
  for (let [p, q, r] of tris) {
    v1.fromArray(p); v2.fromArray(q).sub(v1); v3.fromArray(r).sub(v1);
    if (v2.cross(v3).y < 0) [q, r] = [r, q]; // keep every face pointing up/out
    pos.push(...p, ...q, ...r);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((pos.length / 3) * 2).fill(0), 2));
  g.setIndex([...Array(pos.length / 3).keys()]);
  g.computeVertexNormals();
  worldUV(g);
  return g;
}
