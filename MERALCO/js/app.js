import { CONFIGS, PRIMARIES, POLE_KVA, GLOSSARY, SOURCES, LESSONS } from './data.js';
import { solve, readVolts, rating, explain, pointName } from './phasor.js';
import { drawMap, COLORS } from './map.js';
import { bank, fits, faults, sheet, diagram, polarity } from './wiring.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = id => document.getElementById(id);
const fmt = (n, d = 0) => n.toLocaleString('en-US', { maximumFractionDigits: d });
const s = { cfg: CONFIGS.find(c => c.id === '230y'), pri: PRIMARIES[0], fault: null, notice: '', mount: 'pole', kva: 50, basis: 'nominal', side: 'low', probes: [], guided: false, step: 0, solved: false };
let sol, wired, scene = null;

function chips(el, items, isOn, pick) {
  el.replaceChildren(...items.map(it => {
    const b = document.createElement('button'); b.textContent = it.label; b.setAttribute('aria-pressed', isOn(it));
    b.addEventListener('click', () => pick(it)); return b;
  }));
}
const kvaList = () => s.mount === 'pad' ? s.cfg.padKva : POLE_KVA;

function setConfig(cfg, mount = s.mount, fault = null) {
  s.notice = ''; s.fault = fault;
  if (!fits(cfg, s.pri)) { const was = s.pri; s.pri = PRIMARIES.find(p => fits(cfg, p)); s.notice = `The MERALCO deck does not draw this connection on a ${was.label} line, so the line is now ${s.pri.label}.`; }
  s.cfg = cfg; s.mount = mount === 'pad' && cfg.padKva ? 'pad' : 'pole';
  if (!kvaList().includes(s.kva)) s.kva = s.mount === 'pad' ? cfg.padKva[Math.min(4, cfg.padKva.length - 1) >> 1] : 50;
  s.probes = []; endInspect(); rebuild('all');
}
function setPrimary(pri) {
  s.pri = pri; s.fault = null; s.notice = '';
  if (!fits(s.cfg, pri)) { const was = s.cfg; s.cfg = CONFIGS.find(c => c.type === 'cdelta' && fits(c, pri)) || CONFIGS[0]; s.mount = 'pole'; if (!kvaList().includes(s.kva)) s.kva = 50; s.probes = []; s.notice = `The MERALCO deck does not draw "${was.chip}" on a ${pri.label} line, so the connection is now "${s.cfg.chip}".`; }
  s.probes = []; endInspect(); rebuild('all');
}
function setFault(f) { s.fault = f; endInspect(); rebuild('pots'); if (f) scene?.setView('pots'); }
function rebuild(how) { wired = bank(s); sol = solve(wired, s.basis); if (how) scene?.build(s, how); render(); }

function pick(k) {
  if (!sol.points[k]) return;
  if (s.probes.includes(k)) s.probes = s.probes.filter(x => x !== k);
  else s.probes = s.probes.length === 2 ? [k] : [...s.probes, k];
  // Show the side being measured. N and G appear on both.
  const side = sol.points[k].side;
  if (side !== 'both' && s.side !== 'waves' && s.probes.includes(k)) s.side = side;
  if (s.guided) checkLesson();
  render();
}

// The reading runs up to its value, like a digital meter settling.
let shown = null, vRaf = 0;
function showVolts(v) {
  cancelAnimationFrame(vRaf); const el = $('volts'), from = shown || 0; shown = v;
  if (v === null) { el.textContent = '– – –'; return; }
  if (calm || from === v) { el.textContent = `${fmt(v)} V`; return; }
  const t0 = performance.now(), step = now => {
    const u = Math.min(1, Math.max(0, (now - t0) / 380)); el.textContent = `${fmt(Math.round(from + (v - from) * (1 - (1 - u) ** 3)))} V`;
    if (u < 1) vRaf = requestAnimationFrame(step);
  };
  vRaf = requestAnimationFrame(step);
}

// ---------- inspect mode ----------
let at = -1, tour = 'stops';
const short = matchMedia('(max-height:500px) and (orientation:landscape)');
function setFuse(open) { s.open = open; scene?.setFuse(open); $('insFuse').textContent = open ? 'Close fuse' : 'Open fuse'; render(); }
function inspect(i, which = tour) {
  const list = scene?.[which]() || []; if (!list.length) return;
  const first = at < 0; tour = which; at = (i + list.length) % list.length; const it = list[at];
  $('app').classList.add('big'); $('app').classList.toggle('probing', s.probes.length === 2); $('inspect').hidden = false; $('hint').hidden = !first; $('cam').hidden = true;
  $('insN').textContent = which === 'steps' ? `Assembly, step ${at} of ${list.length - 1}` : `${at + 1} of ${list.length}`; $('insT').textContent = it.t; $('insD').textContent = it.d;
  $('insParts').replaceChildren(...(it.parts || []).map(p => { const li = document.createElement('li'); li.textContent = p; return li; })); $('insParts').hidden = !it.parts;
  $('insFuse').hidden = !it.fuse; $('insD').append(s.mount === 'pole' && it.pot !== undefined ? ` (Deck page ${wired.page}.)` : ''); setFuse(which === 'steps' && at < list.length - 1);
  if (short.matches) scene.setBar(0, card.offsetWidth + 16); else scene.setBar(card.offsetHeight + 16);
  scene[which === 'steps' ? 'assemble' : 'inspect'](at);
  if (first) $('insNext').focus({ preventScroll: true });
}
function endInspect() {
  if (at < 0) return; at = -1; setFuse(false);
  $('app').classList.toggle('big', full); $('app').classList.remove('probing'); $('inspect').hidden = true; $('cam').hidden = false; scene.setBar(58); scene.setView('whole');
}
// Full screen 3D on a phone
let full = false;
$('full').addEventListener('click', () => { full = !full; $('app').classList.toggle('big', full); $('full').setAttribute('aria-pressed', full); $('full').textContent = full ? 'Show panel' : 'Full view'; });
// Swipe the card to move between stops
let sx = 0, sy = 0; const card = $('inspect');
card.addEventListener('touchstart', e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
card.addEventListener('touchend', e => { const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; if (Math.abs(dx) > 50 && Math.abs(dx) > 2 * Math.abs(dy)) inspect(at + (dx < 0 ? 1 : -1)); });
$('openIns').addEventListener('click', () => inspect(0, 'stops'));
$('openAsm').addEventListener('click', () => inspect(0, 'steps'));
$('insFuse').addEventListener('click', () => setFuse(!s.open));
$('insNext').addEventListener('click', () => inspect(at + 1));
$('insPrev').addEventListener('click', () => inspect(at - 1));
$('insEnd').addEventListener('click', endInspect);
addEventListener('keydown', e => { if (at < 0) return; if (e.key === 'Escape') endInspect(); if (e.key === 'ArrowRight') inspect(at + 1); if (e.key === 'ArrowLeft') inspect(at - 1); });

function render() {
  // With every cutout open the low side sits at neutral voltage. The line above the cutouts stays live.
  const [p, q] = s.probes, dead = k => s.open && !'ABCNG'.includes(k) ? 'G' : k;
  const v = p && q ? (dead(p) === dead(q) ? 0 : readVolts(wired, sol, dead(p), dead(q))) : null;
  $('p1').textContent = p ? pointName(p) : 'tap a point';
  $('p2').textContent = q ? pointName(q) : 'tap a point';
  showVolts(v);
  $('why').textContent = !(p && q) ? 'Tap any two points: on the 3D view, on the map, or on the buttons below.' : s.open ? 'The fuse cutouts are open, so the low side reads zero. The line above them is still live.' : explain(wired, sol, p, q);
  drawMap($('map'), { b: wired, cfg: s.cfg, sol, side: s.side, probes: s.probes, volts: v });
  $('map').setAttribute('aria-label', `Voltage map of ${s.cfg.title}. ${v === null ? '' : `${pointName(p)} to ${pointName(q)} reads ${v} volts.`}`);
  const idle = wired.sys === 'wye' && wired.pots.length === 2 && !wired.fault ? [...'ABC'].find(k => !wired.pots.some(w => w.h.includes(k))) : '';
  $('mapNote').textContent = s.side === 'waves' ? 'Two cycles at 60 Hz, each measured to ground.'
    : s.side === 'high' ? 'Distance is voltage. Coils are the primary windings.' + (wired.star ? ' The pots’ star point floats and is not tied to N.' : idle ? ` Phase ${idle} passes by without a pot.` : wired.sys === 'delta' ? ' This line has no neutral.' : '')
    : 'Distance is voltage. Coils match the band on each pot.' + (s.cfg.type === 'odelta' ? ' The dashed side has no pot.' : '');
  document.querySelectorAll('[data-side]').forEach(b => b.setAttribute('aria-pressed', b.dataset.side === s.side));

  chips($('probes'), Object.keys(sol.points).sort((a, b) => 'NG'.indexOf(a) - 'NG'.indexOf(b)).map(k => ({ k, label: 'ABC'.includes(k) ? `Primary ${k}` : k })), it => s.probes.includes(it.k), it => pick(it.k));
  chips($('cfgs'), CONFIGS.map(c => ({ c, label: c.chip })), it => it.c === s.cfg, it => { leaveGuide(); setConfig(it.c); });
  $('openSheet').hidden = s.mount === 'pad';
  chips($('mounts'), [{ m: 'pole', label: 'Pole' }, ...(s.cfg.padKva ? [{ m: 'pad', label: 'Padmount' }] : [])], it => it.m === s.mount, it => { leaveGuide(); setConfig(s.cfg, it.m); scene?.setView('whole'); });
  chips($('pris'), PRIMARIES.map(x => ({ x, label: x.label })), it => it.x === s.pri, it => { leaveGuide(); setPrimary(it.x); });
  $('notice').textContent = s.notice; $('notice').hidden = !s.notice;
  const bad = s.mount === 'pole' ? faults(s.cfg, s.pri) : []; $('faultBox').hidden = !bad.length;
  chips($('faults'), [{ id: null, chip: 'Correct' }, ...bad].map(f => ({ f, label: f.chip })), it => it.f.id === s.fault, it => { leaveGuide(); setFault(it.f.id); });
  $('kvaHead').textContent = s.mount === 'pad' ? 'Size of the transformer, kVA' : wired.pots.length === 1 ? 'Size of the pot, kVA' : 'Size of each pot, kVA';
  chips($('kvas'), kvaList().map(k => ({ k, label: fmt(k, 1) })), it => it.k === s.kva, it => { s.kva = it.k; endInspect(); rebuild('pots'); });
  chips($('bases'), [{ b: 'nominal', label: 'Nominal service' }, { b: 'nameplate', label: 'Nameplate' }], it => it.b === s.basis, it => { s.basis = it.b; rebuild(); });
  // On a phone the connection row scrolls sideways, so keep the chosen one in view.
  const row = $('cfgs'), cur = row.querySelector('[aria-pressed=true]');
  if (row.scrollWidth > row.clientWidth) row.scrollLeft = cur.offsetLeft - row.offsetLeft - (row.clientWidth - cur.offsetWidth) / 2;
  info(); lesson();
  $('mGuided').setAttribute('aria-pressed', s.guided); $('mExplore').setAttribute('aria-pressed', !s.guided);
  scene?.setProbes(s.probes);
}

const el = (tag, text, cls, to) => { const x = document.createElement(tag); if (text !== undefined) x.textContent = text; if (cls) x.className = cls; to?.append(x); return x; };
const POL = { sub: 'Subtractive, X1 on the left', add: 'Additive, X1 on the right' };
function info() {
  const c = s.cfg, r = rating(wired, s.kva, s.mount), pad = s.mount === 'pad';
  const rows = [
    ['Service voltage', c.type === 'wye' || c.id === '1p3w' ? `${c.ll}/${c.ln} V` : c.wires.length === 4 ? `${c.ll} V, 115 V tap` : `${c.ll} V`],
    ['Nameplate secondary', c.type === 'wye' ? `${c.rll}Y/${c.rln} V` : `${c.rll}/${c.rln} V`],
    [pad ? 'Transformer rating' : 'Bank rating', `${fmt(r.bank, 1)} kVA`],
    ['Rated current, low side', `${fmt(r.iSec)} A`],
    ['Rated current, line side', `${fmt(r.iPri, 1)} A`],
  ];
  if (!pad) rows.push(['Pot winding', c.winding], ['Polarity by the usual rule', POL[polarity(s.pri, s.kva)]]);
  if (c.maxKva) rows.push(['Largest MERALCO-supplied, non-residential', `${fmt(c.maxKva)} kVA`]);
  const a = $('info'); a.replaceChildren(); const put = (tag, text, cls) => el(tag, text, cls, a);
  put('span', pad ? 'Unit and kVA range in MERALCO files' : c.gap ? 'Wiring inferred, not drawn in any MERALCO file' : `Wiring from the MERALCO training deck, page ${wired.page}`, 'basis'); put('h2', c.title);
  if (wired.fault) put('p', `Wired wrong on purpose. ${wired.fault.d}`, 'warn');
  put('p', pad ? 'One three-phase padmount with a grounded wye secondary. The phase connections are inside the tank.' : c.what);
  put('p', c.watch + (wired.sys === 'wye' && c.wyeNote ? ` ${c.wyeNote}` : ''));
  if (c.gap && !pad) put('p', c.gap, 'warn');
  if (!pad) { const b2 = put('button', 'Open the wiring sheet', 'big'); b2.addEventListener('click', openSheet); }
  const t = el('table'); rows.forEach(([k, v]) => { const tr = t.insertRow(); tr.insertCell().textContent = k; tr.insertCell().textContent = v; }); a.append(t);
  if (s.pri.id === '13.8') put('p', 'The files differ here. The training deck treats 13.8 kV as a delta line with no neutral. The Service Application Process deck lists 13.8/7.97 kV grounded wye. Confirm with MERALCO which one the line is.', 'warn');
  put('p', c.service + (pad ? '' : ' Pot sizes shown are common sizes, not a MERALCO list.'), 'fine');
}

// ---------- wiring sheet ----------
const STATUS = { m: 'MERALCO deck', u: 'US standard', n: 'Not confirmed' };
function openSheet() {
  const d = sheet(wired), body = $('sheetBody'); body.replaceChildren();
  $('sh').textContent = s.cfg.title; el('p', `${s.pri.label} line, ${fmt(s.kva, 1)} kVA ${wired.pots.length > 1 ? 'pots' : 'pot'}. ${POL[wired.pol]}, as seen facing the low side.`, '', body);
  if (wired.fault) el('p', `This sheet shows a wrong connection on purpose. ${wired.fault.d}`, 'warn', body);
  if (s.cfg.gap) el('p', s.cfg.gap, 'warn', body);
  const fig = el('div', undefined, 'fig', body); fig.innerHTML = diagram(wired, COLORS);
  if (wired.drawnOther) el('p', `Page ${wired.page} draws ${wired.pol === 'add' ? 'subtractive' : 'additive'} pots. This pot is ${wired.pol === 'add' ? 'additive' : 'subtractive'}, so X1 sits on the other side. The terminal names and where they go do not change.`, 'fine', body);
  const table = (name, rows, extra) => {
    const h = el('h3', name, '', body); if (extra) h.append(extra);
    const t = el('table', undefined, 'sheet', body); rows.forEach(([a, b, st, src]) => { const tr = t.insertRow(); tr.insertCell().textContent = a; const c2 = tr.insertCell(); c2.textContent = b; el('span', `${STATUS[st]}${src ? `, ${src}` : ''}`, `src ${st}`, c2); });
  };
  d.pots.forEach((p, i) => { const b3 = el('button', 'Show in 3D'); b3.addEventListener('click', () => { $('sheet').close(); const j = scene?.stops().findIndex(x => x.pot === i) ?? -1; if (j >= 0) inspect(j + 1, 'stops'); }); table(p.name + (p.main ? ', main pot' : ''), p.rows, scene ? b3 : null); });
  table('Whole bank', d.all);
  $('sheet').showModal(); $('sheet').scrollTop = 0;
}

// ---------- guided mode ----------
function startLesson(i) {
  s.guided = true; s.step = i; s.solved = false; const l = LESSONS[i];
  s.pri = PRIMARIES.find(p => p.id === (l.pri || '34.5')); s.basis = 'nominal'; s.side = l.side;
  setConfig(CONFIGS.find(c => c.id === l.cfg), 'pole', l.fault); scene?.setView(l.view); $('panel').scrollTop = 0;
}
function leaveGuide() { s.guided = false; }
function checkLesson() { const w = LESSONS[s.step].want; if (s.probes.length === 2 && w.every(k => s.probes.includes(k))) s.solved = true; }
function lesson() {
  const el = $('lesson'); el.hidden = !s.guided; if (!s.guided) return;
  const l = LESSONS[s.step], last = s.step === LESSONS.length - 1; el.replaceChildren();
  const put = (tag, text, cls, to = el) => { const x = document.createElement(tag); x.textContent = text; if (cls) x.className = cls; to.append(x); return x; };
  put('span', `Lesson ${s.step + 1} of ${LESSONS.length}`, 'fine'); put('h2', l.t); put('p', l.d);
  if (s.solved) put('p', l.done, 'ok');
  const r = put('div', '', 'row'), btn = (t, f, off, cls) => { const b = put('button', t, cls, r); b.disabled = off; b.addEventListener('click', f); };
  btn('Back', () => startLesson(s.step - 1), s.step === 0);
  if (!s.solved) btn('Show me', () => { s.probes = [...l.want]; s.solved = true; render(); }, false);
  btn(last ? 'Finish' : 'Next', () => { if (last) { leaveGuide(); render(); } else startLesson(s.step + 1); }, false, s.solved ? 'go' : '');
}

// ---------- wiring up ----------
$('map').addEventListener('click', e => { const n = e.target.closest('.node'); if (n) pick(n.dataset.k); });
$('clear').addEventListener('click', () => { s.probes = []; render(); });
document.querySelectorAll('[data-side]').forEach(b => b.addEventListener('click', () => { s.side = b.dataset.side; render(); }));
$('mGuided').addEventListener('click', () => startLesson(s.step));
$('mExplore').addEventListener('click', () => { leaveGuide(); render(); });
$('openSheet').addEventListener('click', openSheet);
$('printSheet').addEventListener('click', () => print());
$('closeSheet').addEventListener('click', () => $('sheet').close());
$('sheet').addEventListener('click', e => { if (e.target === $('sheet')) $('sheet').close(); });
$('openGloss').addEventListener('click', () => $('gloss').showModal());
$('closeGloss').addEventListener('click', () => $('gloss').close());
$('gloss').addEventListener('click', e => { if (e.target === $('gloss')) $('gloss').close(); });
GLOSSARY.forEach(([t, d]) => { const a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = t; b.textContent = d; $('glossList').append(a, b); });
SOURCES.forEach(x => { const li = document.createElement('li'); if (x.u) { const a = document.createElement('a'); a.href = x.u; a.textContent = x.t; li.append(a); } else li.append(x.t); li.append(`. ${x.n}`); $('srcList').append(li); });
document.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => scene?.setView(b.dataset.view)));
document.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => scene?.nudge(b.dataset.act)));
let flow = !calm, field = false, labels = true;
const toggles = () => { $('flow').setAttribute('aria-pressed', flow); $('field').setAttribute('aria-pressed', field); $('labels').setAttribute('aria-pressed', labels); scene?.setFlow(flow); scene?.setField(field); scene?.setLabels(labels); };
$('labels').addEventListener('click', () => { labels = !labels; toggles(); });
$('flow').addEventListener('click', () => { flow = !flow; toggles(); });
$('field').addEventListener('click', () => { field = !field; toggles(); });
const mapRo = new ResizeObserver(() => render());

s.probes = ['a', 'b'];
wired = bank(s); sol = solve(wired, s.basis); render(); mapRo.observe($('map'));

// The 3D library loads after the panel is usable, and the app still works without it.
import('./scene.js').then(m => {
  scene = m.createScene($('gl'), $('tags'), pick);
  scene.build(s, 'all'); scene.setProbes(s.probes); scene.setView(s.guided ? LESSONS[s.step].view : 'whole', true); toggles(); $('load').hidden = true;
}).catch(err => { console.error(err); scene = null; $('load').hidden = true; $('noGl').hidden = false; $('cam').hidden = true; });
