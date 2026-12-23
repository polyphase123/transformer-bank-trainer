import assert from 'node:assert/strict';
import test from 'node:test';
import { CONFIGS, PRIMARIES, LESSONS } from '../MERALCO/js/data.js';
import { solve, readVolts, rating, explain } from '../MERALCO/js/phasor.js';
import { bank, faults, fits } from '../MERALCO/js/wiring.js';
const cfg = id => CONFIGS.find(c => c.id === id), lineFor = c => PRIMARIES.find(p => fits(c, p));
const B = (id, pri = lineFor(cfg(id)), kva = 50, fault) => bank({ cfg: cfg(id), pri, kva, fault });
const v = (id, p, q, b, pr) => { const k = B(id, pr); return readVolts(k, solve(k, b), p, q); };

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
test('corner-grounded services', () => {
  assert.equal(v('1p2g', 'L1', 'G'), 0); assert.equal(v('1p2g', 'L2', 'G'), 230); assert.equal(v('1p2w', 'L1', 'G'), 115);
  for (const id of ['230vg', '230dg']) { assert.equal(v(id, 'a', 'G'), 0); assert.equal(v(id, 'b', 'G'), 230); assert.equal(v(id, 'c', 'G'), 230); assert.equal(v(id, 'b', 'c'), 230); }
});
test('primary voltages', () => {
  for (const c of CONFIGS) for (const pr of PRIMARIES) if (fits(c, pr) && !(c.type === 'single' && pr.kind === 'wye')) { assert.equal(v(c.id, 'A', 'B', 'nominal', pr), pr.ll); assert.equal(v(c.id, 'C', 'G', 'nominal', pr), pr.ln); }
});
test('bank rating', () => {
  const r = (id, k, m, pr) => rating(B(id, pr, k), k, m), P = id => PRIMARIES.find(p => p.id === id);
  assert.ok(Math.abs(r('230v', 50).bank / r('230d', 50).bank - 0.577) < 0.001);
  assert.ok(Math.abs(r('230v', 50).iSec - 50000 / 240) < 0.01, 'open delta line current equals pot current');
  assert.ok(Math.abs(r('400y', 1000, 'pad').iSec - 1387.9) < 0.1);
  assert.ok(Math.abs(r('1p2w', 50).iPri - 2.51) < 0.01);
  assert.ok(Math.abs(r('230d', 50, 'pole', P('13.8')).iPri - 6.276) < 0.01); assert.ok(Math.abs(r('230v', 50, 'pole', P('13.8')).iPri - 3.623) < 0.01);
});
test('every pair has an explanation and a reading, or says why not; lessons are valid', () => {
  for (const c of CONFIGS) for (const pr of PRIMARIES) if (fits(c, pr)) for (const f of [null, ...faults(c, pr).map(x => x.id)]) {
    const b = B(c.id, pr, 50, f), s = solve(b), k = Object.keys(s.points);
    for (const p of k) for (const q of k) if (p !== q) { const u = readVolts(b, s, p, q); assert.ok(Number.isFinite(u) || (u === null && b.sys === 'delta')); assert.ok(explain(b, s, p, q)); }
  }
  for (const l of LESSONS) { const pr = PRIMARIES.find(p => p.id === (l.pri || '34.5')); assert.ok(fits(cfg(l.cfg), pr), l.t); const s = solve(B(l.cfg, pr, 50, l.fault)); for (const k of l.want) assert.ok(s.points[k], l.t); }
});
