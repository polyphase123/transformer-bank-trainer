// Voltage map (phasor plot) and waveform view, drawn as SVG.
import { windings } from './phasor.js';

export const COLORS = {
  A: '#4f9dff', B: '#ff9a3c', C: '#ea6fd2', a: '#4f9dff', b: '#ff9a3c', c: '#ea6fd2',
  L1: '#4f9dff', L2: '#9ccbff', N: '#cfd6d2', G: '#c98f58',
};
const INK = '#1f1d2b', PROBE = '#ffc400';

// Coil drawn as a row of small arcs from p to q.
function coil(p, q, color) {
  const n = 7, dx = (q.x - p.x) / n, dy = (q.y - p.y) / n, r = Math.hypot(dx, dy) / 2;
  let d = `M${p.x} ${p.y}`;
  for (let i = 1; i <= n; i++) d += `A${r} ${r} 0 0 1 ${p.x + dx * i} ${p.y + dy * i}`;
  return `<path d="${d}" fill="none" stroke="${color}" stroke-width="3.5"/>`;
}
const line = (p, q, color, w = 3, dash = '') =>
  `<line x1="${p.x}" y1="${p.y}" x2="${q.x}" y2="${q.y}" stroke="${color}" stroke-width="${w}" stroke-linecap="round" ${dash && `stroke-dasharray="${dash}"`}/>`;

export function drawMap(svg, { cfg, sol, side, probes, volts }) {
  const W = svg.clientWidth || 360, H = svg.clientHeight || 236;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  if (side === 'waves') { drawWaves(svg, W, H, sol, probes); return; }

  const keys = Object.keys(sol.points).filter(k => sol.points[k].side === side || sol.points[k].side === 'both');
  const raw = keys.map(k => sol.points[k].v);
  const xs = raw.map(v => v.x), ys = raw.map(v => v.y);
  const spanX = Math.max(...xs) - Math.min(...xs), spanY = Math.max(...ys) - Math.min(...ys);
  const pad = 26, s = Math.min((W - 2 * pad - 60) / (spanX || 1), (H - 2 * pad) / (spanY || 1));
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2;
  const at = {};
  for (const k of keys) { const v = sol.points[k].v; at[k] = { x: W / 2 + (v.x - cx) * s, y: H / 2 - (v.y - cy) * s }; }
  const zero = { x: W / 2 - cx * s, y: H / 2 + cy * s };
  at.G = at.N ? { x: zero.x + 38, y: zero.y } : { ...zero };

  let o = '';
  if (at.N) o += line(at.N, at.G, '#8b8794', 3);
  const wind = windings(cfg);
  if (side === 'high') {
    for (const k of ['A', 'B', 'C']) if (at[k]) {
      const used = wind.some(w => w.phase === k);
      o += used ? coil(zero, at[k], COLORS[k]) : line(zero, at[k], COLORS[k], 2.5, '3 7');
    }
  } else {
    wind.forEach(w => { o += coil(at[w.ends[0]], at[w.ends[1]], COLORS[w.phase]); });
    if (cfg.type === 'odelta') o += line(at.c, at.a, '#8b8794', 2.5, '3 7');
    if (cfg.type.endsWith('delta')) o += line(at.N, at.c, '#b9b3a8', 1.5, '2 6');
  }
  const [p, q] = probes;
  if (p && q && at[p] && at[q]) {
    o += line(at[p], at[q], PROBE, 11);
    const mx = (at[p].x + at[q].x) / 2, my = (at[p].y + at[q].y) / 2, t = `${volts.toLocaleString('en-US')} V`, w = t.length * 8.5 + 14;
    const lx = Math.min(W - w / 2 - 2, Math.max(w / 2 + 2, mx)), ly = Math.max(14, my);
    o += `<rect x="${lx - w / 2}" y="${ly - 13}" width="${w}" height="26" rx="5" fill="${INK}"/><text x="${lx}" y="${ly + 5}" text-anchor="middle" font-size="15" fill="#fff">${t}</text>`;
  }
  for (const k of keys) {
    const n = probes.indexOf(k), { x, y } = at[k];
    o += `<g class="node" data-k="${k}"><circle cx="${x}" cy="${y}" r="21" fill="transparent"/>`
      + (n >= 0 ? `<circle cx="${x}" cy="${y}" r="19" fill="${PROBE}"/>` : '')
      + `<circle cx="${x}" cy="${y}" r="14" fill="${COLORS[k]}" stroke="${INK}" stroke-width="2"/><text x="${x}" y="${y + 5}" text-anchor="middle" font-size="14" fill="${INK}">${k}</text></g>`;
  }
  svg.innerHTML = o;
}

function drawWaves(svg, W, H, sol, probes) {
  const [p, q] = probes, pts = sol.points;
  const both = p && q;
  const hot = Object.keys(pts).filter(k => pts[k].side === (p && pts[p].side === 'high' ? 'high' : 'low'));
  const keys = both ? [p, q] : hot;
  const L = 10, R = W - 10, mid = H / 2, sets = keys.map(k => ({ k, v: pts[k].v, c: COLORS[k], w: 3 }));
  if (both) sets.push({ k: `${p} to ${q}`, v: { x: pts[p].v.x - pts[q].v.x, y: pts[p].v.y - pts[q].v.y }, c: '#c79400', w: 5 });
  const max = Math.max(1, ...sets.map(s => Math.hypot(s.v.x, s.v.y))), amp = (H / 2 - 24) / max;
  let o = `<line x1="${L}" x2="${R}" y1="${mid}" y2="${mid}" stroke="#b9b3a8"/>`;
  for (const s of sets) {
    const r = Math.hypot(s.v.x, s.v.y), ph = Math.atan2(s.v.y, s.v.x);
    let d = '';
    for (let i = 0; i <= 120; i++) d += `${i ? 'L' : 'M'}${(L + (R - L) * i / 120).toFixed(1)} ${(mid - amp * r * Math.cos(i / 120 * 4 * Math.PI + ph - Math.PI / 2)).toFixed(1)}`;
    o += `<path d="${d}" fill="none" stroke="${s.c}" stroke-width="${s.w}"/>`;
  }
  let x = L;
  for (const s of sets) {
    o += `<circle cx="${x + 6}" cy="${H - 8}" r="6" fill="${s.c}" stroke="${INK}"/><text x="${x + 16}" y="${H - 3}" font-size="14" fill="${INK}">${s.k}</text>`;
    x += 34 + s.k.length * 8;
  }
  svg.innerHTML = o;
}
