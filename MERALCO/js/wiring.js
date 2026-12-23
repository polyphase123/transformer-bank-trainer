// Terminal-by-terminal connections. This file is the single source for the 3D wires, the diagram, the sheet and the voltages.
// Pages are those of the "Refresher Course on Distribution Transformers" deck (see SOURCES in data.js).
//
// A pot is { h: [H1, H2], x: { X1, X2, X3, X4 } }. Each value names the point the terminal connects to:
//   A B C   line phases          N     system neutral, grounded       star  floating star point, not grounded
//   a b c L1 L2  service legs    join  X2 and X3 joined to each other only     null  left open
const S = (h1, h2, x1, x2, x3) => ({ h: [h1, h2], x: { X1: x1, X2: x2, X3: x3 } });       // three low-side bushings
const F = (h1, a, b) => ({ h: [h1, 'N'], x: { X1: a, X3: b === 2 ? 'join' : a, X2: b === 2 ? 'join' : 'N', X4: 'N' } }); // four

const WYE = {
  sub: {
    single: { p: 36, pots: [S('A', 'N', 'L1', 'N', 'L2')] },
    odelta: { p: 40, pots: [S('A', 'N', 'a', 'N', 'b'), S('B', 'N', 'b', null, 'c')] },
    par: { p: 48, pots: [F('A', 'a'), F('B', 'b'), F('C', 'c')] },
    ser: { p: 49, pots: [F('A', 'a', 2), F('B', 'b', 2), F('C', 'c', 2)] },
  },
  add: {
    single: { p: 37, pots: [S('A', 'N', 'L2', 'N', 'L1')] },
    odelta: { p: 41, pots: [S('B', 'N', 'b', 'N', 'a'), S('C', 'N', 'c', null, 'b')] },
    cdelta: { p: 45, pots: [S('A', 'star', 'a', null, 'c'), S('B', 'star', 'b', 'N', 'a'), S('C', 'star', 'c', null, 'b')] },
    par: { p: 50, pots: [F('A', 'a'), F('B', 'b'), F('C', 'c')] },
    ser: { p: 51, pots: [F('A', 'a', 2), F('B', 'b', 2), F('C', 'c', 2)] },
    gsingle: { p: 58, pots: [S('A', 'N', 'L1', null, 'L2')] },
    godelta: { p: 59, pots: [S('A', 'N', 'a', null, 'c'), S('B', 'N', 'b', null, 'a')] },
    gcdelta: { p: 60, pots: [S('A', 'star', 'a', null, 'c'), S('B', 'star', 'b', null, 'a'), S('C', 'star', 'c', null, 'b')] },
  },
};
const DELTA = {
  sub: {
    single: { p: 38, pots: [S('A', 'B', 'L2', 'N', 'L1')] },
    odelta: { p: 52, pots: [S('A', 'B', 'a', 'N', 'b'), S('B', 'C', 'b', null, 'c')] },
    cdelta: { p: 56, pots: [S('A', 'B', 'a', 'N', 'b'), S('B', 'C', 'b', null, 'c'), S('C', 'A', 'c', null, 'a')] },
  },
  add: {
    single: { p: 39, pots: [S('A', 'B', 'L1', 'N', 'L2')] },
    odelta: { p: 53, pots: [S('A', 'B', 'b', 'N', 'a'), S('B', 'C', 'c', null, 'b')] },
    cdelta: { p: 57, pots: [S('A', 'B', 'a', null, 'c'), S('B', 'C', 'b', 'N', 'a'), S('C', 'A', 'c', null, 'b')] },
  },
};

// The deck's own list of common mistakes, with the pots as it draws them. two = needs pots with two high-side bushings.
export const FAULTS = {
  wye: [
    { id: 'x1x1', p: 42, chip: 'X1 joined to X1', pots: [S('B', 'N', 'b', 'N', 'a'), S('C', 'N', 'b', null, 'c')], d: 'The two pots are joined X1 to X1 instead of X1 to X3, so the second pot is backwards. Leg c to a is too high.' },
    { id: 'h2', p: 43, two: true, chip: 'H2 tapped, not H1', pots: [S('N', 'A', 'a', null, 'c'), S('B', 'N', 'b', 'N', 'a')], d: 'On pot 1, H2 went to the line and H1 to the neutral. That turns the pot around. Leg b to c is too high.' },
    { id: 'same', p: 44, chip: 'Both pots on one phase', pots: [S('B', 'N', 'a', null, 'c'), S('B', 'N', 'b', 'N', 'a')], d: 'Both H1 bushings are fed from phase B, for example after a line jumper came loose upstream. The two pots simply add: there is no three phase.' },
  ],
  delta: [
    { id: 'x3x3', p: 55, chip: 'X3 joined to X3', pots: [S('A', 'B', 'a', 'N', 'b'), S('B', 'C', 'c', null, 'b')], d: 'The two pots are joined X3 to X3 instead of X1 to X3, so the second pot is backwards. Leg c to a is too high.' },
  ],
};

// Which connection group each line system uses, from the table on page 35.
const GROUPS = { '34.5': ['single', 'odelta', 'wye'], '13.2': ['single', 'odelta', 'wye', 'cdelta'], '8.3': ['single', 'odelta', 'cdelta'], '6.24': ['single', 'odelta', 'cdelta'], '4.16': ['single', 'odelta', 'cdelta'], '13.8': ['single', 'odelta', 'cdelta'], '4.8': ['single', 'odelta', 'cdelta'] };
const group = cfg => cfg.type.startsWith('single') ? 'single' : cfg.type;
export const fits = (cfg, pri) => GROUPS[pri.id].includes(group(cfg)) && !(cfg.ground && pri.kind === 'delta'); // corner grounding is only drawn on wye lines

export const windingVolts = pri => pri.kind === 'delta' ? pri.ll : pri.ln;
// Page 27: additive only when 200 kVA or smaller and 8.66 kV or below. Everything else is subtractive.
export const polarity = (pri, kva) => kva <= 200 && windingVolts(pri) <= 8660 ? 'add' : 'sub';

export function bank({ cfg, pri, kva, fault }) {
  const pol = polarity(pri, kva), sys = pri.kind, set = sys === 'delta' ? DELTA : WYE, f = fault && faults(cfg, pri).find(x => x.id === fault);
  const key = cfg.type === 'wye' ? cfg.link : (cfg.ground ? 'g' : '') + cfg.type, found = set[pol][key], ref = found || set[pol === 'add' ? 'sub' : 'add'][key];
  const pots = (f || ref).pots;
  return {
    cfg, pri, pol, sys, pots, page: (f || ref).p, fault: f || null, ground: cfg.ground || null, deliver: cfg.wires,
    drawnOther: !(f ? pol === 'add' : found), // the page draws the other polarity: same terminal names, X1 on the other side
    four: 'X4' in pots[0].x, star: pots.some(p => p.h.includes('star')),
    // Pages 10 and 11: grounded wye pots for 34.5 and 13.2 kV have one high-side bushing. The rest have two.
    two: !(sys === 'wye' && ['34.5', '13.2'].includes(pri.id) && pots.every(p => p.h[1] === 'N')) || !!f?.two,
  };
}
export const faults = (cfg, pri) => cfg.type === 'odelta' && !cfg.ground ? FAULTS[pri.kind].filter(f => !f.two || pri.id !== '34.5') : [];
// Bushing order across the low side, seen from the front, with H1 on the left. Pages 28 and 29.
export const order = b => { const n = b.four ? ['X1', 'X3', 'X2', 'X4'] : ['X1', 'X2', 'X3']; return b.pol === 'add' ? n.reverse() : n; };

export const nodeName = k => 'ABC'.includes(k) ? `phase ${k}` : k === 'N' ? 'the neutral' : k === 'star' ? 'the floating star point' : k[0] === 'L' ? `line ${k[1]}` : `leg ${k}`;
const cap = t => t[0].toUpperCase() + t.slice(1);
export function highText(b, p) {
  return `H1 goes to ${nodeName(p.h[0])} and H2 to ${nodeName(p.h[1])}.` + (b.star ? ' The star point joins the three pots and is not grounded.' : !b.two ? ' On this pot H2 is the tank end of the winding, so the tank ground is also its neutral.' : '');
}
export function lowText(b, p) {
  const x = p.x, side = b.pol === 'add' ? 'Additive pot: X1 is on the right, diagonally across from H1.' : 'Subtractive pot: X1 is on the left, the same side as H1.';
  if (b.four) return (x.X3 === 'join' ? `X1 goes to ${nodeName(x.X1)}. X3 and X2 are joined to each other only. X4 goes to the neutral. ` : `X1 and X3 are joined and go to ${nodeName(x.X1)}. X2 and X4 are joined and go to the neutral. `) + side;
  return `X1 goes to ${nodeName(x.X1)} and X3 to ${nodeName(x.X3)}. ${x.X2 ? 'X2, the mid-point, goes to the neutral.' : 'X2 is left open, with its tank strap off.'} ${side}`;
}

// Wiring sheet rows: [from, to, status, source]. Status: m = MERALCO training deck, u = US utility standard, n = nothing found, inferred.
export function sheet(b) {
  const pg = `p. ${b.page}`, m = b.cfg.id === '400y' ? ['n', `Same terminals as ${pg}, which draws 480 V`] : b.cfg.id === '1p2w' ? ['m', pg] : ['m', pg];
  const pots = b.pots.map((p, i) => {
    const rows = ['H1', 'H2'].map((t, j) => [t, p.h[j] === 'N' && !b.two && j ? 'Neutral and ground, through the tank' : cap(nodeName(p.h[j])) + ('ABC'.includes(p.h[j]) ? ', through its fuse cutout' : ''), ...m]);
    if (b.four) {
      const join = p.x.X3 === 'join';
      rows.push(['X1', cap(nodeName(p.x.X1)), ...m], ['X3', join ? 'X2 only, nothing else' : `X1, so also ${nodeName(p.x.X1)}`, ...m], ['X2', join ? 'X3 only, nothing else' : 'X4, so also the neutral', ...m], ['X4', 'Neutral', ...m]);
      if (join) rows.push(['X2-X3 joint', 'Keep it clear of the tank and ground', 'n', 'Grounding it would short half the winding']);
    } else {
      rows.push(...['X1', 'X2', 'X3'].map(t => [t, p.x[t] ? cap(nodeName(p.x[t])) : 'Nothing. Leave it open', ...m]));
      if (!p.x.X2) rows.push(['X2 tank strap', 'Remove it, if fitted', 'u', 'T165 note 7']);
    }
    rows.push(['Tank', 'Pole ground', 'u', 'T115']);
    return { name: `Pot ${i + 1}`, main: !b.four && p.x.X2 === 'N' && b.pots.length > 1, rows };
  });
  const all = [];
  if (b.star) all.push(['H2 star point', 'Joined to each other only. Not neutral, not ground', ...m]);
  if (b.ground) all.push([cap(nodeName(b.ground)), 'Neutral and ground at the pole. Drawn as the bare wire', ...m]);
  all.push(['Low-side neutral', b.sys === 'delta' ? 'Pole ground. This line has no neutral wire' : 'System neutral and pole ground', ...m]);
  if (b.cfg.id === '1p2w') all.push(['Neutral', 'Stays on the pole. Only two wires go to the customer', 'n', 'The deck draws three wires']);
  all.push(['Surge arrester', 'From each live high-side terminal to the tank and ground', 'u', 'T155. MERALCO’s one-line diagrams show arresters on the line side of the fuse']);
  return { pots, all };
}

// The connection diagram, drawn as an SVG string.
export function diagram(b, C) {
  const n = b.pots.length, gap = 132, W = Math.max(300, 78 + n * gap), top = ['A', 'B', 'C', ...(b.sys === 'wye' ? ['N'] : [])], low = [...(b.ground ? [] : ['N']), ...(b.pots.length === 1 ? ['L1', 'L2'] : ['a', 'b', 'c'])];
  const ty = {}, ly = {}, ink = '#1f1d2b', x0 = 34, x1 = W - 14, cy = 160, r = 38, base = 262; let o = '';
  top.forEach((k, i) => { ty[k] = 16 + i * 17; }); low.forEach((k, i) => { ly[k] = base + i * 19; }); const H = base + low.length * 19 + 26;
  const col = k => ({ N: '#6d7a74', join: '#8a5a2c', star: '#7a4fc0' }[k] || C[k]), L = (d, k, w = 2.6) => { o += `<path d="${d}" fill="none" stroke="${col(k)}" stroke-width="${w}"/>`; }, dot = (x, y) => { o += `<circle cx="${x}" cy="${y}" r="3.6" fill="${ink}"/>`; };
  const txt = (t, x, y, s = 12, a = 'middle', f = ink) => { o += `<text x="${x}" y="${y}" font-size="${s}" text-anchor="${a}" fill="${f}">${t}</text>`; };
  for (const [ys, ks] of [[ty, top], [ly, low]]) for (const k of ks) { L(`M${x0} ${ys[k]}H${x1}`, k); txt(ys === ly && k === 'N' ? 'n' : k, x0 - 8, ys[k] + 4, 13, 'end'); }
  const starY = 92, left = [];
  b.pots.forEach((p, i) => {
    const cx = x0 + 60 + i * gap, names = order(b), dx = b.four ? [-33, -11, 11, 33] : [-28, 0, 28];
    p.h.forEach((k, j) => { const x = cx + (j ? 24 : -24), y = k === 'star' ? starY : ty[k]; L(`M${x} ${cy - 29}V${y}`, k); if (k === 'star') left.push(x); dot(x, y); txt(j ? 'H2' : 'H1', x + (j ? 6 : -6), cy - 36, 12, j ? 'start' : 'end'); });
    o += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#fffdf8" stroke="${ink}" stroke-width="2"/>`; const coil = (a, z, y, up) => { let d = `M${a} ${y}`; const s = (z - a) / 4; for (let q = 1; q <= 4; q++) d += `A${s / 2} ${s / 2} 0 0 ${up} ${a + s * q} ${y}`; o += `<path d="${d}" fill="none" stroke="${ink}" stroke-width="2"/>`; };
    coil(cx - 24, cx + 24, cy - 14, 0); o += `<path d="M${cx - 24} ${cy - 29}V${cy - 14}M${cx + 24} ${cy - 29}V${cy - 14}" stroke="${ink}" stroke-width="2"/>`; txt(i + 1, cx, cy + 5, 13);
    const at = {}, edge = d => cy + Math.sqrt(r * r - d * d); names.forEach((t, q) => { at[t] = { x: cx + dx[q], y: edge(dx[q]) }; });
    if (b.four) { const [p0, p1, p2, p3] = names.map(t => at[t].x), y = cy + 14; coil(p0, cx - 4, y, 1); coil(cx + 4, p3, y, 1); o += `<path d="M${cx - 4} ${y}L${p2} ${at[names[2]].y}M${cx + 4} ${y}L${p1} ${at[names[1]].y}M${p0} ${y}V${at[names[0]].y}M${p3} ${y}V${at[names[3]].y}" stroke="${ink}" stroke-width="2"/>`; }
    else { coil(cx - 28, cx, cy + 16, 1); coil(cx, cx + 28, cy + 16, 1); o += `<path d="M${cx - 28} ${cy + 16}V${at[names[0]].y}M${cx} ${cy + 16}V${at[names[1]].y}M${cx + 28} ${cy + 16}V${at[names[2]].y}" stroke="${ink}" stroke-width="2"/>`; }
    const done = new Set(); names.forEach((t, q) => {
      const k = p.x[t], { x, y } = at[t], out = q === names.length - 1 ? 1 : q ? 0 : -1; const inner = b.four && (q === 1 || q === 2);
      txt(t, x + (inner ? 0 : (out || 1) * 5), inner ? 246 : y + 13, 11, inner ? 'middle' : out < 0 ? 'end' : 'start');
      if (!k) { o += `<path d="M${x} ${y}v28m-5 -5l10 10m0 -10l-10 10" stroke="#b3261e" stroke-width="2"/>`; return; }
      if (k === 'join') { if (!done.has(k)) L(`M${at.X3.x} ${at.X3.y}V226H${at.X2.x}V${at.X2.y}`, 'join', 3); done.add(k); return; }
      if (inner) { const mate = at[t === 'X3' ? 'X1' : 'X4'].x; L(`M${x} ${y}V226H${mate}`, k); dot(mate, 226); return; }
      L(`M${x} ${y}V${ly[k]}`, k); dot(x, ly[k]);
    });
  });
  if (left.length) { L(`M${left[0]} ${starY}H${left.at(-1)}`, 'star'); txt('floating star', left[0] + 5, starY - 5, 11, 'start', '#5b35a0'); }
  // Ground at the right, tied to whichever low-side wire is grounded and to the line neutral.
  const g = ly[b.ground || 'N'], gx = x1 - 4; o += `<path d="M${gx} ${ty.N ?? g}V${H - 18}M${gx - 9} ${H - 18}h18M${gx - 6} ${H - 13}h12M${gx - 3} ${H - 8}h6" stroke="#8a5a2c" stroke-width="2.2" fill="none"/>`; dot(gx, g); if (ty.N) dot(gx, ty.N);
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Connection diagram" style="max-width:${W * 1.5}px">${o}</svg>`;
}
