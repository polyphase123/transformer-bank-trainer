import assert from 'node:assert/strict';
import test from 'node:test';
import { CONFIGS, PRIMARIES, LESSONS } from '../MERALCO/js/data.js';
import { solve, readVolts, rating, windings, explain } from '../MERALCO/js/phasor.js';
const P = PRIMARIES[0], cfg = id => CONFIGS.find(c => c.id === id);
const v = (id, p, q, b, pr = P) => readVolts(cfg(id), pr, solve(cfg(id), pr, b), p, q);

test('published service voltages', () => {
  assert.equal(v('1p2w', 'L1', 'L2'), 230); assert.equal(v('1p3w', 'L1', 'N'), 115);
  assert.equal(v('230y', 'a', 'b'), 230); assert.equal(v('230y', 'a', 'N'), 133);
  assert.equal(v('400y', 'b', 'c'), 400); assert.equal(v('400y', 'c', 'N'), 230);
  assert.equal(v('460y', 'c', 'a'), 460); assert.equal(v('460y', 'a', 'N'), 265);
  assert.equal(v('230y', 'a', 'b', 'nameplate'), 240); assert.equal(v('230y', 'a', 'N', 'nameplate'), 139);
});
test('deltas: equal legs and a high leg', () => {
  for (const id of ['230d', '230v']) {
    for (const [p, q] of [['a', 'b'], ['b', 'c'], ['c', 'a']]) assert.equal(v(id, p, q), 230);
    assert.equal(v(id, 'a', 'N'), 115); assert.equal(v(id, 'b', 'N'), 115);
    assert.equal(v(id, 'c', 'N'), 199); assert.equal(v(id, 'c', 'N', 'nameplate'), 208);
  }
});
test('primary voltages', () => {
  for (const pr of PRIMARIES) { assert.equal(v('230y', 'A', 'B', 'nominal', pr), pr.ll); assert.equal(v('230y', 'C', 'G', 'nominal', pr), pr.ln); }
});
test('secondary windings are in phase with their primary phase', () => {
  for (const c of CONFIGS) {
    const { points } = solve(c, P);
    for (const w of windings(c)) {
      const [s, e] = w.ends.map(k => points[k].v), pri = points[w.phase].v;
      const d = { x: s.x - e.x, y: s.y - e.y };
      const cos = (d.x * pri.x + d.y * pri.y) / Math.hypot(d.x, d.y) / Math.hypot(pri.x, pri.y);
      assert.ok(cos > 0.9999, `${c.id} pot ${w.phase}`);
    }
  }
});
test('bank rating', () => {
  const r = (id, k, m) => rating(cfg(id), P, solve(cfg(id), P), k, m);
  assert.ok(Math.abs(r('230v', 50).bank / r('230d', 50).bank - 0.577) < 0.001);
  assert.ok(Math.abs(r('230v', 50).iSec - 50000 / 230) < 0.01, 'open delta line current equals pot current');
  assert.ok(Math.abs(r('400y', 1000, 'pad').iSec - 1443.4) < 0.1);
  assert.ok(Math.abs(r('1p2w', 50).iPri - 2.51) < 0.01);
});
test('every pair has a reading and an explanation; lessons are valid', () => {
  for (const c of CONFIGS) { const s = solve(c, P), k = Object.keys(s.points);
    for (const p of k) for (const q of k) if (p !== q) { assert.equal(typeof readVolts(c, P, s, p, q), 'number'); assert.ok(explain(c, s, p, q)); } }
  for (const l of LESSONS) for (const k of l.want) assert.ok(solve(cfg(l.cfg), P).points[k], l.t);
});
