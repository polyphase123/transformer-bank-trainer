// Compares wiring.js with tests/deck.json, terminal by terminal and volt by volt.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { CONFIGS, PRIMARIES } from '../MERALCO/js/data.js';
import { bank, faults, fits, order, polarity, sheet } from '../MERALCO/js/wiring.js';
import { readVolts, solve } from '../MERALCO/js/phasor.js';
const deck = JSON.parse(readFileSync(new URL('deck.json', import.meta.url))).pages, seen = new Set();
export const combos = [];
for (const cfg of CONFIGS) for (const pri of PRIMARIES) if (fits(cfg, pri)) for (const kva of [25, 167]) for (const f of [null, ...faults(cfg, pri).map(x => x.id)]) combos.push({ cfg, pri, kva, fault: f });
const show = (b, k, t) => k === 'join' ? (t === 'X2' ? 'X3' : 'X2') : k ?? 'open';
const lineNames = b => b.pots.length === 1 ? (b.cfg.ground ? { L1: 'a', L2: 'b' } : { L1: 'a', L2: 'b' }) : {};

test('every terminal matches the page it cites', () => {
  for (const c of combos) {
    const b = bank(c), d = deck[b.page], nm = lineNames(b); assert.ok(d, `page ${b.page}`); seen.add(String(b.page));
    assert.equal(b.pots.length, d.pots.length);
    b.pots.forEach((p, i) => {
      const mine = { H1: p.h[0], H2: p.h[1], ...Object.fromEntries(Object.entries(p.x).map(([t, k]) => [t, nm[k] || show(b, k, t)])) };
      for (const t of Object.keys(d.pots[i])) assert.equal(mine[t], d.pots[i][t], `${c.cfg.id} ${c.pri.id} p.${b.page} pot ${i + 1} ${t}`);
      assert.equal(Object.keys(mine).length, Object.keys(d.pots[i]).length);
    });
    assert.equal(b.drawnOther, b.pol !== d.polarity, `${c.cfg.id} ${c.pri.id} polarity note`);
  }
  assert.deepEqual(Object.keys(deck).filter(p => !seen.has(p)), [], 'every page read is used');
});
test('readings match the voltages printed on the page', () => {
  for (const c of combos) {
    if (c.cfg.id === '400y') continue; // no page shows it
    const b = bank(c), d = deck[b.page]; if (!d.volts) continue;
    const s = solve(b, 'nameplate'), key = k => b.pots.length === 1 ? { a: 'L1', b: 'L2', n: 'G' }[k] : k === 'n' ? 'N' : k;
    for (const [pq, v] of Object.entries(d.volts)) assert.ok(Math.abs(readVolts(b, s, key(pq[0]), key(pq[1])) - v) <= 1, `${c.cfg.id} ${c.pri.id} p.${b.page} ${pq}`);
  }
});
test('polarity examples on page 30, and bushing order on pages 28 and 29', () => {
  const P = (id) => PRIMARIES.find(p => p.id === id);
  assert.equal(polarity(P('6.24'), 100), 'add'); assert.equal(polarity(P('13.2'), 250), 'sub'); assert.equal(polarity(P('34.5'), 25), 'sub'); assert.equal(polarity(P('13.8'), 167), 'sub');
  assert.deepEqual(order({ four: true, pol: 'sub' }), ['X1', 'X3', 'X2', 'X4']); assert.deepEqual(order({ four: true, pol: 'add' }), ['X4', 'X2', 'X3', 'X1']); assert.deepEqual(order({ pol: 'add' }), ['X3', 'X2', 'X1']);
});
test('connections offered on each line follow the table on page 35', () => {
  const T = { '34.5': 'single wye odelta', '13.2': 'single wye odelta cdelta', '8.3': 'single odelta cdelta', '6.24': 'single odelta cdelta', '4.16': 'single odelta cdelta', '13.8': 'single odelta cdelta', '4.8': 'single odelta cdelta' };
  for (const p of PRIMARIES) assert.deepEqual([...new Set(CONFIGS.filter(c => fits(c, p)).map(c => c.type))].join(' '), T[p.id]);
});
test('the sheet lists every terminal with a source', () => {
  for (const c of combos) { const b = bank(c); sheet(b).pots.forEach((p, i) => { for (const t of ['H1', 'H2', ...Object.keys(b.pots[i].x)]) assert.ok(p.rows.some(r => r[0] === t && r[2]), t); }); }
});
