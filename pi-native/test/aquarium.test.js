// Aquarium (src/effects/aquarium.js): fish drift up and down rather than
// keeping one depth, and the occasional visitors all draw without errors on
// the cube and a wall; visitors 'off' keeps them away.
const assert = require('assert');
const { CubeCore } = require('../src/core');
const { EFFECTS, WALL_EFFECTS } = require('../src/effects');
const aquarium = require('../src/effects/aquarium');

function test(name, fn) {
  try { fn(); console.log(`  ok - ${name}`); } catch (err) { console.error(`  FAIL - ${name}`); console.error(err); process.exitCode = 1; }
}

test('fish change depth as they swim', () => {
  const c = new CubeCore(64); c.effectOptions = { aquarium: { visitors: 'off' } };
  EFFECTS.aquarium(c, 1 / 30);
  const st = aquarium._state, lo = st.fish.map((f) => f.y), hi = lo.slice();
  for (let i = 0; i < 30 * 40; i++) { EFFECTS.aquarium(c, 1 / 30); st.fish.forEach((f, k) => { lo[k] = Math.min(lo[k], f.y); hi[k] = Math.max(hi[k], f.y); }); }
  const span = Math.max(...hi.map((h, k) => h - lo[k]));
  assert.ok(span > 12, 'a fish travelled up or down the tank: ' + span.toFixed(1) + ' px');
});

test('every visitor draws on the cube and on a wall', () => {
  for (const kind of aquarium.VISITORS) {
    for (const wall of [false, true]) {
      const c = new CubeCore(64); c.effectOptions = { aquarium: {} };
      if (wall) c.initWall([{ gx: 0, gy: 0 }, { gx: 1, gy: 0 }], 64);
      const run = () => (wall ? WALL_EFFECTS.aquarium(c, 1 / 30) : EFFECTS.aquarium(c, 1 / 30));
      run();
      const st = aquarium._state; st.visitorIn = 0; st.visitor = null;
      const orig = Math.random; let first = true;
      Math.random = () => { if (first) { first = false; return aquarium.VISITORS.indexOf(kind) / aquarium.VISITORS.length + 0.001; } return orig(); };
      try { run(); } finally { Math.random = orig; }
      assert.ok(st.visitor && st.visitor.kind === kind, `${kind} arrived`);
      for (let i = 0; i < 30 * 8; i++) run();
    }
  }
});

test("visitors 'off' keeps them away", () => {
  const c = new CubeCore(32); c.effectOptions = { aquarium: { visitors: 'off' } };
  EFFECTS.aquarium(c, 1 / 30); aquarium._state.visitorIn = 0;
  for (let i = 0; i < 60; i++) EFFECTS.aquarium(c, 1 / 30);
  assert.strictEqual(aquarium._state.visitor, null);
});

if (!process.exitCode) console.log('\nAll aquarium tests passed');
