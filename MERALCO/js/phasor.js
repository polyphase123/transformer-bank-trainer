// Voltage maths. Phasors are {x, y} in volts, all measured from the grounded neutral.
// Phase A points straight up, B lags by 120 degrees, C leads by 120 degrees.

const polar = (r, deg) => ({ x: r * Math.cos(deg * Math.PI / 180), y: r * Math.sin(deg * Math.PI / 180) });
const ZERO = { x: 0, y: 0 };
const ANGLE = { A: 90, B: -30, C: 210 };

// Works for any bank in wiring.js, right or wrong: start at the grounded point and walk through the windings.
export function solve(b, basis = 'nominal') {
  const { cfg, pri } = b, ll = basis === 'nameplate' ? cfg.rll : cfg.ll, ln = basis === 'nameplate' ? cfg.rln : cfg.ln;
  const half = cfg.type === 'wye' ? ll / Math.sqrt(3) / (cfg.link === 'ser' ? 2 : 1) : ll / 2;
  const phases = b.sys === 'wye' && b.pots.length === 1 ? ['A'] : ['A', 'B', 'C'], side = b.sys === 'delta' ? 'low' : 'both';
  const hv = { N: ZERO, star: ZERO }, p = { G: { v: ZERO, side } };
  for (const k of 'ABC') hv[k] = polar(pri.ll / Math.sqrt(3), ANGLE[k]);
  for (const k of phases) p[k] = { v: hv[k], side: 'high' };
  if (b.deliver.includes('N')) p.N = { v: ZERO, side };
  const at = { [b.ground || 'N']: ZERO, N: ZERO }, edges = [];
  b.pots.forEach((w, i) => {
    const n = t => ({ join: `j${i}` })[w.x[t]] || w.x[t] || `${t}${i}`;
    const d = { x: hv[w.h[0]].x - hv[w.h[1]].x, y: hv[w.h[0]].y - hv[w.h[1]].y }, m = Math.hypot(d.x, d.y), u = { x: d.x / m * half, y: d.y / m * half };
    edges.push([n('X1'), n('X2'), u], [n(b.four ? 'X3' : 'X2'), n(b.four ? 'X4' : 'X3'), u]);
  });
  for (let r = 0; r < 8; r++) for (const [s, e, u] of edges) {
    if (at[e] && !at[s]) at[s] = { x: at[e].x + u.x, y: at[e].y + u.y };
    if (at[s] && !at[e]) at[e] = { x: at[s].x - u.x, y: at[s].y - u.y };
  }
  for (const k of b.deliver) if (k !== 'N') p[k] = { v: at[k], side: 'low' };
  return { points: p, ll, ln };
}

// null means the pair has no fixed voltage.
export function readVolts(b, sol, p, q) {
  const P = sol.points[p], Q = sol.points[q];
  if (!P || !Q) return null;
  if (b.sys === 'delta' && (P.side === 'high') !== (Q.side === 'high')) return null;
  const ref = k => k === 'N' || k === 'G';
  // Use the published phase-to-neutral figures, which MERALCO rounds (19.92 kV, 265 V, 230 V).
  if (ref(p) !== ref(q)) {
    const hot = ref(p) ? q : p;
    if (sol.points[hot].side === 'high') return b.pri.ln;
    if (b.cfg.type === 'wye') return sol.ln;
  }
  if (P.side === 'high' && Q.side === 'high') return b.pri.ll;
  return Math.round(Math.hypot(P.v.x - Q.v.x, P.v.y - Q.v.y));
}

export function rating(b, kva, mount) {
  const { cfg, pri } = b, n = b.pots.length, three = n > 1;
  const S = mount === 'pad' ? kva : n === 2 ? 2 * kva * Math.sqrt(3) / 2 : n * kva;
  // Rated current always uses the nameplate voltage. Using 230 V instead of 240 V would overload the winding.
  const iSec = S * 1000 / (three ? Math.sqrt(3) * cfg.rll : cfg.rll);
  // One pot, or two in open connection: each line wire carries one pot at full rating.
  const iPri = n < 3 && mount !== 'pad' ? kva * 1000 / (b.sys === 'delta' ? pri.ll : pri.ln) : S * 1000 / (Math.sqrt(3) * pri.ll);
  return { bank: S, iSec, iPri };
}

export const pointName = k => ({
  A: 'primary A', B: 'primary B', C: 'primary C', N: 'neutral', G: 'pole ground',
  L1: 'line 1', L2: 'line 2', a: 'leg a', b: 'leg b', c: 'leg c',
}[k]);

export function explain(b, sol, p, q) {
  const { cfg } = b, s = new Set([p, q]), has = (...k) => k.every(x => s.has(x)), P = sol.points[p], Q = sol.points[q];
  if (has('N', 'G')) return 'Neutral and ground are tied together at the transformer. A healthy connection reads near zero.';
  const sides = [P.side, Q.side], high = sides.includes('high'), ref = s.has('N') || s.has('G');
  if (high && b.sys === 'delta' && (P.side === 'high') !== (Q.side === 'high')) return 'This delta line has no neutral wire, so a phase has no fixed voltage to ground or to the low side.';
  if (high && sides.includes('low')) return 'High side to low side. The shared ground makes this a real voltage, but nobody measures it in the field.';
  if (high) return ref ? 'Phase to neutral on the line. Pots connected line to neutral see this voltage.'
    : b.sys === 'delta' ? 'Phase to phase on the line. On a delta line this is the voltage across each pot.' : 'Phase to phase on the line. The two wires peak at different times, so you get 1.73 times the phase-to-neutral voltage, not double.';
  if (b.fault) return b.fault.d;
  if (b.ground && has(b.ground, 'G')) return 'This leg is grounded on purpose at the pole, so it reads zero to ground. It still carries load current.';
  if (b.ground && s.has('G')) return 'One leg is grounded, so every other leg reads the full line voltage to ground.';
  if (cfg.type === 'single') return ref ? 'Half of the winding, from one end to the grounded mid-point.' : 'The full winding, end to end. This is the voltage appliances use.';
  if (cfg.type === 'wye') return ref ? 'Straight across one winding. Every leg of a wye reads the same to neutral.' : 'Leg to leg. Two windings 120 degrees apart give 1.73 times the voltage of one.';
  if (ref) return s.has('c') ? 'The high leg: 1.73 times the other two legs. MERALCO’s deck calls it the bastard voltage. Do not connect a 115 V load here.' : 'Half of the main pot, from one end to its grounded mid-point.';
  if (cfg.type === 'odelta' && has('a', 'c')) return 'No pot sits between these two wires. The other two pots add up to the same voltage across the gap.';
  return 'Straight across one pot. In a delta, winding voltage equals line voltage.';
}
