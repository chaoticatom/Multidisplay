// Aquarium: a tank of tropical fish. Fish of a few kinds swim along at their
// own depths and speeds, tails flicking, turning now and then; bubbles rise
// from the sand to the surface; weed sways on the floor and light ripples
// down through the water. Fish drift up and down as they swim, now and then
// diving or rising to a new depth; every minute or two a visitor passes
// through (seahorse, jellyfish, crab, turtle, pufferfish, octopus, shark,
// diver - option visitors: off / sometimes / often). On the cube the tank wraps round the four sides
// (fish swim from one side round onto the next) and the top is the water
// surface seen from below, rippling with light; fills a flat panel.
'use strict';
const { defineCanvasEffect, fillTop } = require('./canvas');
const { hsl } = require('../core');

const KINDS = [
  { len: 9, h: 5, body: [1, 0.5, 0.05], stripe: [1, 1, 1] }, // clownfish
  { len: 7, h: 5, body: [0.15, 0.45, 1], stripe: [1, 0.9, 0.1] }, // blue tang
  { len: 6, h: 3, body: [0.2, 0.9, 0.9], stripe: [1, 0.2, 0.3] }, // neon tetra
  { len: 11, h: 7, body: [1, 0.85, 0.2], stripe: [0.2, 0.1, 0.05] }, // angelfish
];
const st = { W: 0, H: 0, fish: [], bubbles: [], weed: [] };
const rnd = (a, b) => a + Math.random() * (b - a);

function populate(W, H, wrap) {
  st.W = W; st.H = H;
  const n = Math.round(W / 64 * 6);
  st.fish = Array.from({ length: n }, () => {
    const k = KINDS[Math.floor(Math.random() * KINDS.length)], dir = Math.random() < 0.5 ? 1 : -1;
    const y = rnd(H * 0.15, H * 0.75);
    return { k, x: rnd(0, W), y, ty: y, vy: 0, dir, speed: rnd(6, 14), phase: rnd(0, 6), turnIn: rnd(4, 14), diveIn: rnd(3, 12), bob: rnd(1.5, 3.5), flee: 0, wrap };
  });
  st.weed = Array.from({ length: Math.round(W / 9) }, () => ({ x: rnd(0, W), h: rnd(H * 0.15, H * 0.4), hue: rnd(0.25, 0.4), ph: rnd(0, 6) }));
  st.bubbles = [];
  st.visitor = null; st.visitorIn = rnd(15, 40); // the first visitor comes soon
}

function drawFish(c, f, t) {
  const { len, h, body, stripe } = f.k, sc = c.H / 64;
  const L = len * sc, Hh = h * sc, tail = Math.sin(t * 8 + f.phase) * 1.2 * sc;
  for (let i = -L / 2 - 3 * sc; i <= L / 2; i++) {
    const u = (i + L / 2) / L; // 0 tail end .. 1 nose
    let half;
    if (u < 0) half = (-u * L / (3 * sc)) * Hh * 0.55; // the tail fin, fanning out
    else half = Math.sin(Math.min(1, u) * Math.PI) * Hh / 2 + (u < 0.2 ? 0.4 : 0);
    for (let j = -half; j <= half; j++) {
      const tilt = Math.max(-0.5, Math.min(0.5, f.vy / 12)); // nose up when climbing, down when diving
      const x = f.x + i * f.dir, y = f.y + j + (u < 0 ? tail * (-u) : 0) + i * tilt;
      const band = u > 0.25 && u < 0.35 || (u > 0.6 && u < 0.67 && len > 8);
      const shade = 0.55 + 0.45 * (1 - Math.abs(j) / (half + 0.5)) - (j > 0 ? 0.15 : 0);
      const col = band ? stripe : body;
      c.set(x, y, col[0] * shade, col[1] * shade, col[2] * shade);
    }
  }
  c.set(f.x + (L / 2 - 1.5 * sc) * f.dir, f.y - Hh * 0.15 + (L / 2 - 1.5 * sc) * Math.max(-0.5, Math.min(0.5, f.vy / 12)), 0.02, 0.02, 0.02); // the eye
}

const tank = defineCanvasEffect({
  panorama: true,
  caps: surfaceTop,
  render(c, { t, dt, core }) {
    const W = c.W, H = c.H;
    if (st.W !== W || st.H !== H) populate(W, H, !!c.wrap);
    const wx = (x) => (c.wrap ? ((x % W) + W) % W : x);
    // Water: lighter blue near the surface, deep at the floor, with light rays.
    const floor = H * 0.86;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const v = y / H;
      let r = 0.01 + 0.03 * (1 - v), g = 0.06 + 0.12 * (1 - v), b = 0.14 + 0.2 * (1 - v);
      const ray = Math.max(0, Math.sin(x * 0.11 + Math.sin(t * 0.4 + x * 0.03) * 2 + y * 0.04)) ** 8 * 0.06 * (1 - v);
      r += ray; g += ray * 1.2; b += ray * 1.2;
      if (y > floor) { const s = 0.18 + 0.05 * Math.sin(x * 1.7 + y * 3.1); r = s; g = s * 0.85; b = s * 0.55; } // sand
      c.set(x, y, r, g, b);
    }
    // Weed swaying.
    for (const w of st.weed) for (let k = 0; k < w.h; k++) {
      const x = w.x + Math.sin(t * 1.2 + w.ph + k * 0.15) * k * 0.12, [r, g, b] = hsl(w.hue, 0.7, 0.18 + 0.1 * (k / w.h));
      c.set(wx(x), floor - k, r, g, b); c.set(wx(x + 1), floor - k, r * 0.6, g * 0.6, b * 0.6);
    }
    // Fish.
    for (const f of st.fish) {
      // Up and down: a gentle bob round a depth that changes now and then
      // (a dive or a rise), eased so the fish glides rather than jumps.
      if ((f.diveIn -= dt) <= 0) { f.ty = rnd(H * 0.12, H * 0.78); f.diveIn = rnd(5, 15); }
      const want = f.ty + Math.sin(t * 0.9 + f.phase) * f.bob * (H / 64);
      f.vy += ((want - f.y) * 1.2 - f.vy) * Math.min(1, dt * 2.5);
      f.y += f.vy * dt;
      const fast = f.flee > 0 ? 2.6 : 1; if (f.flee > 0) f.flee -= dt;
      f.x += f.dir * f.speed * fast * dt;
      if ((f.turnIn -= dt) <= 0) { f.dir = -f.dir; f.turnIn = rnd(6, 16); }
      if (c.wrap) f.x = wx(f.x);
      else if (f.x < -10 || f.x > W + 10) f.dir = f.x < 0 ? 1 : -1;
      drawFish(c, f, t);
      if (c.wrap && (f.x < 8 || f.x > W - 8)) { const x0 = f.x; f.x = f.x < 8 ? f.x + W : f.x - W; drawFish(c, f, t); f.x = x0; } // across the seam
    }
    visitors(c, t, dt, wx, floor, core);
    // Bubbles rising to the surface.
    if (Math.random() < dt * W / 30) st.bubbles.push({ x: rnd(0, W), y: floor, r: rnd(0.6, 1.6) * H / 64, w: rnd(0, 6) });
    for (const b of st.bubbles) {
      b.y -= dt * (10 + b.r * 6); const x = b.x + Math.sin(t * 3 + b.w) * 1.2;
      c.add(wx(x), b.y, 0.25, 0.35, 0.45); if (b.r > 1.1) { c.add(wx(x + 1), b.y, 0.12, 0.18, 0.22); c.add(wx(x), b.y - 1, 0.12, 0.18, 0.22); }
    }
    st.bubbles = st.bubbles.filter((b) => b.y > 0);
  },
});

// ── Visitors: now and then one creature passes through (one at a time).
// Option visitors: 'off', 'sometimes' (default, every minute or two) or 'often'.
const VISITORS = ['seahorse', 'jellyfish', 'crab', 'turtle', 'puffer', 'octopus', 'shark', 'diver'];
function ell(c, cx, cy, rx, ry, col, wx) { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) { const d = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2; if (d <= 1) c.set(wx(x), y, col[0], col[1], col[2]); } }
function dot(c, x, y, col, wx) { c.set(wx(Math.round(x)), Math.round(y), col[0], col[1], col[2]); }
function visitors(c, t, dt, wx, floor, core) {
  const opt = ((core && core.effectOptions && core.effectOptions.aquarium) || {}).visitors || 'sometimes';
  const W = c.W, H = c.H, s = H / 64;
  if (!st.visitor) {
    if (opt === 'off') return;
    if ((st.visitorIn -= dt) > 0) return;
    const kind = VISITORS[Math.floor(Math.random() * VISITORS.length)], dir = Math.random() < 0.5 ? 1 : -1;
    const span = c.wrap ? W : W + 40 * s;
    st.visitor = { kind, dir, x: dir > 0 ? -20 * s : W + 20 * s, y: kind === 'crab' ? floor - 3 * s : kind === 'jellyfish' ? floor : rnd(H * 0.25, H * 0.6), age: 0,
      speed: { seahorse: 3, jellyfish: 0, crab: 7, turtle: 6, puffer: 5, octopus: 4, shark: 16, diver: 8 }[kind] * s, life: kind === 'jellyfish' ? 22 : span / ({ seahorse: 3, crab: 7, turtle: 6, puffer: 5, octopus: 4, shark: 16, diver: 8 }[kind] * s) };
    if (kind === 'jellyfish') st.visitor.x = rnd(W * 0.1, W * 0.9);
  }
  const v = st.visitor; v.age += dt;
  if (v.age > v.life) { st.visitor = null; st.visitorIn = opt === 'often' ? rnd(15, 35) : rnd(50, 110); return; }
  v.x += v.dir * v.speed * dt;
  const x = v.x, y = v.y, d = v.dir;
  if (v.kind === 'seahorse') { // upright, bobbing, curled tail
    const yy = y + Math.sin(t * 1.5) * 2 * s, o = [1, 0.7, 0.28];
    for (let k = 0; k < 14 * s; k++) { const px = x + Math.sin(k / (4 * s)) * 2.5 * s * d, py = yy - 6 * s + k; dot(c, px, py, o, wx); dot(c, px + d, py, o, wx); }
    ell(c, x + 1.5 * s * d, yy - 8 * s, 2.5 * s, 1.6 * s, o, wx); dot(c, x + 2 * s * d, yy - 8.5 * s, [0, 0, 0], wx);
    for (let k = 0; k < 3; k++) dot(c, x - 1.5 * s * d + Math.cos(k) * s, yy + 8 * s + k * 0.6, o, wx);
  } else if (v.kind === 'jellyfish') { // rises in slow pulses
    const pulse = Math.max(0, Math.sin(t * 2.2)); v.y -= (2 + pulse * 7) * s * dt;
    if (v.y < -10 * s) v.age = v.life;
    const r = (6 + pulse * 1.5) * s;
    for (let yy = -r * 0.8; yy <= 0; yy++) for (let xx = -r; xx <= r; xx++) if ((xx / r) ** 2 + (yy / (r * 0.8)) ** 2 <= 1) c.add(wx(Math.round(x + xx)), Math.round(v.y + yy), 0.55, 0.3, 0.55);
    for (let k = 0; k < 5; k++) for (let j = 0; j < 12 * s; j++) c.add(wx(Math.round(x - r * 0.7 + k * r * 0.35 + Math.sin(t * 2 + j * 0.4 + k) * 1.2)), Math.round(v.y + j), 0.35, 0.15, 0.35);
  } else if (v.kind === 'crab') { // sideways along the sand, claws snapping
    const red = [0.9, 0.22, 0.12], snap = Math.sin(t * 8) > 0 ? 1 : 0;
    ell(c, x, y, 5 * s, 2.5 * s, red, wx);
    for (const side of [-1, 1]) { dot(c, x + side * 6 * s, y - 3 * s - snap, red, wx); dot(c, x + side * 7 * s, y - 3 * s - snap, red, wx); dot(c, x + side * 6 * s, y - 2 * s, red, wx); for (let k = 0; k < 3; k++) dot(c, x + side * (2 + k * 1.5) * s, y + 3 * s + ((k + Math.floor(t * 6)) % 2), red, wx); }
    dot(c, x - 1.5 * s, y - 3 * s, [1, 1, 1], wx); dot(c, x + 1.5 * s, y - 3 * s, [1, 1, 1], wx);
  } else if (v.kind === 'turtle') {
    const row = Math.sin(t * 2) * 1.5 * s, shell = [0.25, 0.5, 0.2], skin = [0.5, 0.75, 0.4];
    for (const [fx, fy] of [[-3, -1], [-3, 1], [4, -1], [4, 1]]) ell(c, x + fx * s * d, y + fy * (4.5 * s + (fx > 0 ? row : -row)), 2.5 * s, 1.2 * s, skin, wx);
    ell(c, x, y, 7 * s, 4.5 * s, shell, wx); ell(c, x + 8 * s * d, y - 0.5 * s, 2.5 * s, 2 * s, skin, wx);
    for (const [px, py] of [[-3, -1], [1, -2], [-1, 1.5], [3, 1]]) dot(c, x + px * s, y + py * s, [0.15, 0.32, 0.12], wx);
    dot(c, x + 9 * s * d, y - s, [0, 0, 0], wx);
  } else if (v.kind === 'puffer') { // puffs up halfway across, then deflates
    const mid = v.life / 2, puff = Math.max(0, 1 - Math.abs(v.age - mid) / 3), r = (3.5 + puff * 4) * s, yel = [0.95, 0.82, 0.35];
    if (puff > 0) v.x -= v.dir * v.speed * dt; // holds still while puffed
    ell(c, x, y, r * (1.3 - puff * 0.3), r, yel, wx);
    if (puff > 0.3) for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2; dot(c, x + Math.cos(a) * (r + 1.5), y + Math.sin(a) * (r + 1.5), [0.8, 0.6, 0.2], wx); }
    dot(c, x + r * 0.6 * d, y - r * 0.3, [0, 0, 0], wx);
  } else if (v.kind === 'octopus') { // creeps, changes colour, then jets off
    const jet = v.age > v.life * 0.6; if (jet) { v.x += v.dir * v.speed * 5 * dt; v.y -= 6 * s * dt; }
    const hue = 0.78 + Math.sin(t * 0.8) * 0.12, col = hsl(hue, 0.6, 0.5);
    ell(c, x, y, 4.5 * s, 5 * s, col, wx);
    for (let k = 0; k < 6; k++) for (let j = 0; j < 9 * s; j++) dot(c, x - 4 * s + k * 1.6 * s + Math.sin(t * 3 + j * 0.5 + k) * (jet ? 0.3 : 1.2), y + 4 * s + j * (jet ? 1.2 : 1), col, wx);
    dot(c, x - 1.5 * s, y - s, [1, 1, 1], wx); dot(c, x + 1.5 * s, y - s, [1, 1, 1], wx);
  } else if (v.kind === 'shark') { // fish nearby scatter
    const grey = [0.48, 0.54, 0.6], belly = [0.82, 0.86, 0.9];
    for (let i = -14 * s; i <= 14 * s; i++) { const u = (i + 14 * s) / (28 * s), half = Math.sin(u * Math.PI) * 3.5 * s; for (let j = -half; j <= half; j++) dot(c, x + i * d, y + j, j > half * 0.35 ? belly : grey, wx); }
    for (let k = 0; k < 5 * s; k++) dot(c, x + (k * 0.4) * d, y - 3.5 * s - k, grey, wx); // dorsal fin
    for (let k = 0; k < 5 * s; k++) { dot(c, x - (14 * s + k) * d, y - k, grey, wx); dot(c, x - (14 * s + k) * d, y + k, grey, wx); } // tail
    dot(c, x + 10 * s * d, y - s, [0, 0, 0], wx);
    for (const f of st.fish) { const dx = f.x - x; if (Math.abs(dx) < 22 * s && Math.abs(f.y - y) < 14 * s) { f.dir = dx >= 0 ? 1 : -1; f.flee = 2; f.ty = Math.max(H * 0.1, Math.min(H * 0.8, f.y + (f.y < y ? -12 : 12) * s)); } }
  } else if (v.kind === 'diver') {
    const kick = Math.sin(t * 5) * 1.5 * s;
    ell(c, x, y, 5 * s, 2 * s, [1, 0.82, 0.3], wx); ell(c, x + 6 * s * d, y - 0.5 * s, 2 * s, 2 * s, [0.9, 0.92, 0.95], wx); dot(c, x + 6.5 * s * d, y - 0.5 * s, [0.15, 0.45, 1], wx);
    ell(c, x, y - 2.5 * s, 3.5 * s, 1.2 * s, [0.65, 0.7, 0.75], wx);
    for (let k = 0; k < 5 * s; k++) dot(c, x - (5 * s + k) * d, y + kick * (k / (5 * s)), [0.15, 0.15, 0.18], wx);
    if (Math.random() < dt * 4) st.bubbles.push({ x: wx(x + 7 * s * d), y: y - 2 * s, r: rnd(0.8, 1.4) * s, w: rnd(0, 6) });
  }
}

// The cube's top: the water's surface from below - bright, shifting caustic
// light. The bottom is the sand.
function surfaceTop(core, face, t) {
  if (face === 5) { fillTop(core, 0.16, 0.14, 0.09, 5); return; }
  const X = core.surfX, Z = core.surfZ, cb = core.colBuf;
  for (const i of core.faceMap[4]) {
    if (i < 0) continue;
    const x = X[i] * 9, z = Z[i] * 9;
    const c1 = Math.sin(x + Math.sin(z * 1.3 + t * 0.9) * 1.4 + t * 0.6), c2 = Math.sin(z * 1.1 + Math.sin(x * 0.9 - t * 0.7) * 1.5 - t * 0.5);
    const caustic = Math.pow(Math.max(0, 1 - Math.abs(c1 + c2) * 0.6), 4), o = i * 3;
    cb[o] = 0.04 + caustic * 0.35; cb[o + 1] = 0.16 + caustic * 0.55; cb[o + 2] = 0.3 + caustic * 0.6;
  }
}

module.exports = tank;
module.exports.VISITORS = VISITORS;
module.exports._state = st;
