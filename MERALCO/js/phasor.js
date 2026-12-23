// Voltage maths. Phasors are {x, y} in volts, all measured from the grounded neutral.
// Phase A points straight up, B lags by 120 degrees, C leads by 120 degrees.

const polar = (r, deg) => ({ x: r * Math.cos(deg * Math.PI / 180), y: r * Math.sin(deg * Math.PI / 180) });
const ZERO = { x: 0, y: 0 };
const ANGLE = { A: 90, B: -30, C: 210 };

export function solve(cfg, primary, basis = 'nominal') {
  const ll = basis === 'nameplate' ? cfg.rll : cfg.ll;
  const ln = basis === 'nameplate' ? cfg.rln : cfg.ln;
  const p = { G: { v: ZERO, side: 'both' } };
  const phases = cfg.pots === 1 ? ['A'] : ['A', 'B', 'C'];
  for (const k of phases) p[k] = { v: polar(primary.ll / Math.sqrt(3), ANGLE[k]), side: 'high' };
  if (cfg.type !== 'single2') p.N = { v: ZERO, side: 'both' };

  if (cfg.type === 'single2' || cfg.type === 'single3') {
    p.L1 = { v: polar(ll / 2, 90), side: 'low' };
    p.L2 = { v: polar(ll / 2, -90), side: 'low' };
  } else if (cfg.type === 'wye') {
    p.a = { v: polar(ll / Math.sqrt(3), 90), side: 'low' };
    p.b = { v: polar(ll / Math.sqrt(3), -30), side: 'low' };
    p.c = { v: polar(ll / Math.sqrt(3), 210), side: 'low' };
  } else {
    // Pot A spans a-b, pot B spans b-c (closed delta only), pot C spans c-a with its mid-point at N.
    // That puts the high leg on b.
    const c = polar(ll / 2, 210), a = polar(ll / 2, 30), vab = polar(ll, 90);
    p.a = { v: a, side: 'low' };
    p.b = { v: { x: a.x - vab.x, y: a.y - vab.y }, side: 'low' };
    p.c = { v: c, side: 'low' };
  }
  return { points: p, ll, ln };
}

// Windings as pairs of points, one entry per pot. "tap" is where the mid-point goes.
export function windings(cfg) {
  switch (cfg.type) {
    case 'single2': return [{ phase: 'A', ends: ['L1', 'L2'], tap: 'G' }];
    case 'single3': return [{ phase: 'A', ends: ['L1', 'L2'], tap: 'N' }];
    case 'wye': return [{ phase: 'A', ends: ['a', 'N'] }, { phase: 'B', ends: ['b', 'N'] }, { phase: 'C', ends: ['c', 'N'] }];
    case 'cdelta': return [{ phase: 'A', ends: ['a', 'b'] }, { phase: 'B', ends: ['b', 'c'] }, { phase: 'C', ends: ['c', 'a'], tap: 'N' }];
    case 'odelta': return [{ phase: 'A', ends: ['a', 'b'] }, { phase: 'C', ends: ['c', 'a'], tap: 'N' }];
  }
}

export function readVolts(cfg, primary, sol, p, q) {
  const P = sol.points[p], Q = sol.points[q];
  if (!P || !Q) return null;
  const ref = k => k === 'N' || k === 'G';
  // Use the published phase-to-neutral figures, which MERALCO rounds (19.92 kV, 265 V, 230 V).
  if (ref(p) !== ref(q)) {
    const hot = ref(p) ? q : p;
    if (sol.points[hot].side === 'high') return primary.ln;
    if (cfg.type === 'wye') return sol.ln;
  }
  const v = Math.hypot(P.v.x - Q.v.x, P.v.y - Q.v.y);
  return v > 2000 ? Math.round(v / 10) * 10 : Math.round(v);
}

export function rating(cfg, primary, kva, mount) {
  const S = mount === 'pad' ? kva
    : cfg.type === 'odelta' ? 2 * kva * Math.sqrt(3) / 2
    : cfg.pots * kva;
  const three = cfg.pots > 1;
  // Rated current always uses the nameplate voltage. Using 230 V instead of 240 V would overload the winding.
  const iSec = S * 1000 / (three ? Math.sqrt(3) * cfg.rll : cfg.rll);
  // Open-wye: each primary phase carries its own pot at full rating.
  const iPri = cfg.type === 'odelta' ? kva * 1000 / primary.ln
    : S * 1000 / (three ? Math.sqrt(3) * primary.ll : primary.ln);
  return { bank: S, iSec, iPri };
}

export const pointName = k => ({
  A: 'primary A', B: 'primary B', C: 'primary C', N: 'neutral', G: 'pole ground',
  L1: 'line 1', L2: 'line 2', a: 'leg a', b: 'leg b', c: 'leg c',
}[k]);

export function explain(cfg, sol, p, q) {
  const s = new Set([p, q]);
  const has = (...k) => k.every(x => s.has(x));
  const P = sol.points[p], Q = sol.points[q];
  if (has('N', 'G')) return 'Neutral and ground are tied together at the transformer. A healthy connection reads near zero.';
  const sides = [P.side, Q.side];
  if (sides.includes('high') && sides.includes('low')) return 'High side to low side. The shared ground makes this a real voltage, but nobody measures it in the field.';
  const ref = s.has('N') || s.has('G');
  if (sides.includes('high')) return ref
    ? 'Phase to neutral on the line. This is the voltage across each pot’s primary winding.'
    : 'Phase to phase on the line. The two wires peak at different times, so you get 1.73 times the phase-to-neutral voltage, not double.';
  if (cfg.type.startsWith('single')) return ref
    ? 'Half of the winding, from one end to the grounded mid-point.'
    : 'The full winding, end to end. This is the voltage appliances use.';
  if (cfg.type === 'wye') return ref
    ? 'Straight across one winding. Every leg of a wye reads the same to neutral.'
    : 'Leg to leg. Two windings 120 degrees apart give 1.73 times the voltage of one.';
  if (ref) return s.has('b')
    ? 'The high leg: 1.73 times the other two legs. Do not connect a 115 V load here.'
    : 'Half of the lighting pot, from one end to its grounded mid-point.';
  if (cfg.type === 'odelta' && has('b', 'c')) return 'No pot sits between these two wires. The other two pots add up to the same voltage across the gap.';
  return 'Straight across one pot. In a delta, winding voltage equals line voltage.';
}
