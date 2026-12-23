// 3D street scene. Units are roughly metres. The line runs along z, the building sits to the right (+x).
import * as T from '../../vendor/three.min.js';
import { COLORS } from './map.js';
import { windings } from './phasor.js';

const V = (x, y, z) => new T.Vector3(x, y, z);
const PHASE = { A: 0, a: 0, L1: 0, L2: Math.PI, B: -2.094, b: -2.094, C: 2.094, c: 2.094 };
const GREY = '#8d939b';
const VIEWS = {
  whole: { t: [4.2, 5.2, 0.4], p: [9.5, 8.2, 18.5] },
  top: { t: [0, 9.7, 0.3], p: [3.6, 11.6, 6.4] },
  pots: { t: [0, 7.4, 0.5], p: [2.7, 8.4, 5.4] },
  building: { t: [6.6, 2.6, 1.5], p: [8.6, 4.2, 11.5] },
};
const PAD_WHOLE = { t: [4.4, 5, 0.6], p: [9.6, 8.6, 20.5] };
const PAD_VIEW = { t: [3.1, 1.1, 2.6], p: [4.6, 3.2, 8.4] };

export function createScene(canvas, tagLayer, onPick) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene();
  scene.fog = new T.Fog('#8a5a74', 32, 95);
  const camera = new T.PerspectiveCamera(38, 1, 0.1, 200);
  const ctl = new T.OrbitControls(camera, canvas);
  Object.assign(ctl, { enableDamping: true, enablePan: true, minDistance: 0.9, maxDistance: 34, maxPolarAngle: 1.53 });

  scene.add(new T.HemisphereLight('#c3c8ff', '#5b4a3c', 1.9));
  const sun = new T.DirectionalLight('#ffd2a6', 2.6);
  sun.position.set(12, 16, 14); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 14, bottom: -8, near: 2, far: 45 });
  scene.add(sun);

  const mats = new Map();
  const mat = (color, o = {}) => {
    const k = color + JSON.stringify(o);
    if (!mats.has(k)) mats.set(k, new T.MeshStandardMaterial({ color, roughness: 0.8, ...o }));
    return mats.get(k);
  };
  const add = (g, geo, color, x, y, z, o = {}) => {
    const m = new T.Mesh(geo, typeof color === 'string' ? mat(color, o.m) : color);
    m.position.set(x, y, z);
    if (o.r) m.rotation.set(...o.r);
    m.castShadow = !o.flat; m.receiveShadow = true;
    g.add(m); return m;
  };
  const box = (w, h, d) => new T.BoxGeometry(w, h, d);
  const cyl = (a, b, h, n = 18) => new T.CylinderGeometry(a, b, h, n);

  function textMat(lines, w, h, bg, fg, size) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, w, h);
    x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `700 ${size}px Barlow, Arial, sans-serif`;
    lines.forEach((t, i) => x.fillText(t, w / 2, h * (i + 0.5) / lines.length + size * 0.05));
    const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
    return new T.MeshStandardMaterial({ map: tex, roughness: 0.8 });
  }

  // ---------- fixed surroundings ----------
  const world = new T.Group(); scene.add(world);
  {
    const sky = document.createElement('canvas'); sky.width = 4; sky.height = 256;
    const x = sky.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#23264d'); g.addColorStop(0.32, '#4a4378'); g.addColorStop(0.47, '#b9657a'); g.addColorStop(0.505, '#f3a266'); g.addColorStop(1, '#5b4a3c');
    x.fillStyle = g; x.fillRect(0, 0, 4, 256);
    const tex = new T.CanvasTexture(sky); tex.colorSpace = T.SRGBColorSpace;
    const dome = new T.Mesh(new T.SphereGeometry(110, 24, 24), new T.MeshBasicMaterial({ map: tex, side: T.BackSide, fog: false }));
    world.add(dome);
    add(world, new T.PlaneGeometry(220, 220), '#66704f', 0, 0, 0, { r: [-Math.PI / 2, 0, 0], flat: 1 });
    add(world, box(6.4, 0.06, 200), '#3f4049', -5.4, 0.01, 0, { flat: 1 });
    add(world, box(1.7, 0.16, 200), '#a39c92', -1.3, 0.03, 0, { flat: 1 });
    for (let z = -60; z < 40; z += 5) add(world, box(0.14, 0.02, 2.4), '#e6dfcf', -5.4, 0.05, z, { flat: 1 });
    // Skyline with a few lit windows
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 26; i++) {
      const h = 5 + rnd() * 17, w = 3 + rnd() * 4, X = -34 + i * 3.3, Z = -44 - rnd() * 18;
      add(world, box(w, h, w), '#4b3f63', X, h / 2, Z, { flat: 1 });
      for (let k = 0; k < 5; k++) add(world, box(0.5, 0.6, 0.1), '#ffd08a', X - w / 2 + 0.6 + rnd() * (w - 1.2), 1 + rnd() * (h - 2), Z + w / 2 + 0.05, { flat: 1, m: { emissive: '#ffb45e', emissiveIntensity: 0.9 } });
    }
    for (const [X, Z, s] of [[15.5, -4, 1.1], [13.2, -9, 1.3], [3.4, -8.5, 1], [-11.5, -5, 1.2], [-12, 5, 1], [17, 4, 0.9]]) palm(world, X, Z, s);
  }
  function palm(g, x, z, s) {
    const p = new T.Group(); p.position.set(x, 0, z); p.scale.setScalar(s); g.add(p);
    add(p, cyl(0.12, 0.2, 5, 8), '#7a6049', 0, 2.5, 0);
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2, f = new T.Group(); f.position.y = 5; f.rotation.y = a; p.add(f);
      add(f, box(1.3, 0.05, 0.34), '#4f7a4a', 0.6, 0.12, 0, { r: [0, 0, 0.18] });
      add(f, box(1.2, 0.05, 0.26), '#456e43', 1.7, -0.13, 0, { r: [0, 0, -0.62] });
    }
  }

  // ---------- rebuilt for each configuration ----------
  let popBorn = -1e9;
  let wires = [], terms = []; // end points of every drawn wire, and every winding terminal, for tests/trace.mjs
  let delay = -1, born = -1e9, grow = [], pops = [], stops = [], lit = null; // build-up animation and inspection stops
  let job = null, flows = [], anchors = {}, colored = [], dots = null, state = null;

  function tube(g, pts, key, r = 0.028, flow = false, radial = 7) {
    const c = pts instanceof T.CatmullRomCurve3 ? pts : new T.CatmullRomCurve3(pts, false, 'centripetal');
    const color = COLORS[key] || key;
    wires.push({ key, a: c.points[0].toArray(), b: c.points.at(-1).toArray() });
    const m = new T.Mesh(new T.TubeGeometry(c, Math.max(12, Math.min(70, Math.round(c.getLength() * 9))), r, radial), mat(color, { roughness: 0.55 }));
    m.castShadow = true; g.add(m);
    if (delay >= 0) grow.push({ m, at: delay, n: m.geometry.parameters.tubularSegments, step: radial * 6 });
    if (COLORS[key] && key !== 'N' && key !== 'G') colored.push([m, color]);
    if (flow) flows.push({ pts: c.getSpacedPoints(80), len: c.getLength(), r: Math.max(0.03, r * 1.7), ph: PHASE[key] || 0, at: Math.max(0, delay) + 0.5 });
    return c;
  }

  function insulator(g, x, y, z, h = 0.3, color = '#8a5a44') {
    for (let i = 0; i < 4; i++) add(g, cyl(0.065 - i * 0.008, 0.08 - i * 0.008, h / 4.6, 12), color, x, y + h * (i + 0.5) / 4, z);
  }

  function pole(g, z, lines) {
    add(g, cyl(0.15, 0.25, 11, 20), '#a7a49d', 0, 5.5, z);
    if (Object.keys(lines).length > 1) add(g, box(2.9, 0.13, 0.13), '#8d8a84', 0, 10.35, z + 0.2);
    for (const k in lines) insulator(g, lines[k], lines[k] === 0 ? 11 : 10.42, z + (lines[k] === 0 ? 0 : 0.2));
  }

  function build(s, how) {
    if (job) { scene.remove(job); job.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); }
    job = new T.Group(); scene.add(job);
    flows = []; anchors = {}; colored = []; wires = []; terms = []; grow = []; pops = []; stops = []; delay = -1; state = s;
    born = calm || !how ? -1e9 : how === 'pots' ? performance.now() - 5000 : performance.now();
    popBorn = calm || !how ? -1e9 : performance.now();
    const { cfg, mount, kva } = s, g = job, pad = mount === 'pad';
    const lines = cfg.pots === 1 ? { A: 0 } : { A: -1.25, B: 0.5, C: 1.25 };
    const lineY = cfg.pots === 1 ? 11.32 : 10.74, lineZ = cfg.pots === 1 ? 0 : 0.2;
    for (const z of [-17, 0, 17]) pole(g, z, lines);

    const sag = (x, y, z0, z1, d, zo) => {
      const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(V(x, y - d * 4 * t * (1 - t), z0 + (z1 - z0) * t + zo)); }
      return pts;
    };
    for (const k in lines) {
      tube(g, sag(lines[k], lineY, -17, 0, 0.75, lineZ), k, 0.026, true);
      tube(g, sag(lines[k], lineY, 0, 17, 0.75, lineZ), k, 0.026);
      for (const [a, b] of [[-34, -17], [17, 34]]) tube(g, sag(lines[k], lineY, a, b, 0.75, lineZ), k, 0.026);
    }
    const top = Object.keys(lines);
    top.forEach((k, i) => { { const z = 3.4 + i * 1.5, t = z / 17; anchors[k] = V(lines[k], lineY - 0.75 * 4 * t * (1 - t), lineZ - z); } });

    // Secondary rack and system neutral
    const rackX = 0.42, NY = 6.42;
    add(g, box(0.05, 1.25, 0.09), '#6f747b', 0.24, 5.93, 0.1);
    for (const [a, b] of [[-17, 0], [0, 17]]) tube(g, sag(rackX, NY, a, b, 0.45, 0.1), 'N', 0.022);
    // Ground lead and rod
    tube(g, [V(rackX, NY, 0.1), V(0.28, 5.2, 0.2), V(0.24, 3, 0.18), V(0.29, 0.5, 0.2), V(0.32, 0.02, 0.22)], 'G', 0.018);
    anchors.G = V(0.27, 2.1, 0.24);

    const wind = windings(cfg);
    const secKeys = [...new Set(wind.flatMap(w => w.ends))].filter(k => k !== 'N');
    if (cfg.type !== 'single2') secKeys.push('N');
    const hot = secKeys.filter(k => k !== 'N');
    building(g, cfg.building);
    if (pad) padmount(g, lines, lineY, lineZ, kva, hot);
    else poleBank(g, cfg, wind, lines, lineY, lineZ, kva, hot, secKeys, rackX, NY);

    // Flow dots, one instanced mesh for everything
    dots = new T.InstancedMesh(new T.SphereGeometry(1, 10, 8), new T.MeshBasicMaterial({ color: '#ffe680' }), 260);
    dots.instanceMatrix.setUsage(T.DynamicDrawUsage); dots.frustumCulled = false; g.add(dots);
    let n = 0;
    for (const f of flows) { f.n = Math.max(1, Math.round(f.len / 0.95)); f.at0 = n; n += f.n; }
    dots.count = Math.min(260, n);
    stopTags = null; applyLook(); makeTags(); moveDots(performance.now()); buildUp(performance.now());
  }

  function cutout(g, x, key, lx, lineY, lineZ, to) {
    wires.push({ key: 'fuse', a: [x, 9.4, 0.65], b: [x, 8.8, 0.62] });
    delay = 0.1;
    add(g, cyl(0.055, 0.055, 0.5, 12), '#8a5a44', x, 9.1, 0.42);
    add(g, cyl(0.026, 0.026, 0.62, 10), '#d9d4c9', x, 9.08, 0.62, { r: [0.14, 0, 0] });
    for (const y of [8.84, 9.36]) add(g, box(0.06, 0.05, 0.26), '#6f747b', x, y, 0.53);
    tube(g, [V(lx, lineY, lineZ), V(lx * 0.8 + x * 0.2, lineY - 0.5, 0.42), V(x, 9.75, 0.6), V(x, 9.4, 0.65)], key, 0.02, true);
    tube(g, [V(x, 8.8, 0.62), ...to], key, 0.02, true);
  }

  function arrester(g, x, y, z) {
    for (let i = 0; i < 5; i++) add(g, cyl(0.06, 0.075, 0.07, 12), '#55565e', x, y - i * 0.085, z);
  }

  function poleBank(g, cfg, wind, lines, lineY, lineZ, kva, hot, secKeys, rackX, NY) {
    const n = wind.length, k = Math.min(1.42, Math.max(0.82, Math.cbrt(kva / 50)));
    const R = 0.38 * k, H = 1.05 * k, top = 8, spread = R + 0.62;
    const spots = n === 1 ? [[0, 0.24 + R]] : n === 2 ? [[-spread * 0.72, 0.2 + R * 0.7], [spread * 0.72, 0.2 + R * 0.7]]
      : [[-spread, 0.1], [0, 0.34 + R], [spread, 0.1]];
    add(g, box(2 * spread, 0.1, 0.1), '#6f747b', 0, 9.1, 0.24);
    if (n > 1) for (const y of [top - 0.2, top - H + 0.2]) add(g, box(2 * spread * (n === 2 ? 0.72 : 1), 0.08, 0.08), '#6f747b', 0, y, 0.18);

    const rack = {}; hot.forEach((key, i) => { rack[key] = V(rackX, NY - 0.3 * (i + 1), 0.1); }); rack.N = V(rackX, NY, 0.1);
    const spools = cfg.type === 'single2' ? [...hot, 'N'] : secKeys;
    spools.forEach(key => add(g, cyl(0.06, 0.06, 0.13, 12), '#e7e2d6', 0.33, rack[key].y, 0.1, { r: [0, 0, Math.PI / 2] }));

    const star = [];
    wind.forEach((w, i) => {
      const [x, z] = spots[i], c = COLORS[w.phase];
      const pop = new T.Group(), q = new T.Group(); pop.position.set(x, top, z); q.position.set(-x, -top, -z); pop.add(q); g.add(pop); pops.push({ g: pop, at: 0.25 + i * 0.13 });
      add(q, cyl(R, R, H, 28), '#aeb4b8', x, top - H / 2, z, { m: { metalness: 0.25, roughness: 0.55 } });
      add(q, cyl(R * 0.72, R * 1.04, 0.1 * k, 28), '#9aa0a5', x, top + 0.05 * k, z, { m: { metalness: 0.25 } });
      const band = add(q, cyl(R * 1.012, R * 1.012, 0.09, 28), c, x, top - H + 0.09, z); colored.push([band, c]);
      const s = R * 0.95, label = new T.Mesh(new T.PlaneGeometry(s, s * 0.72), textMat([String(kva)], 128, 92, '#f7f5ee', '#1f1d2b', 58));
      label.position.set(x, top - H * 0.62, z + R + 0.008); q.add(label);
      // A floating star point needs a second full-voltage bushing. The other banks tie that end to the grounded tank.
      const two = cfg.type === 'cdelta', hb = two ? R * 0.42 : 0, hy = top + 0.09 * k;
      insulator(q, x - hb, hy, z, 0.34, '#d8d3c8');
      const h1 = V(x - hb, hy + 0.36, z), h2 = two ? V(x + hb, hy + 0.36, z) : V(x + R, top - 0.12, z);
      if (two) { insulator(q, x + hb, hy, z, 0.34, '#d8d3c8'); star.push(h2); }
      terms.push({ n: `H1.${i}`, p: h1.toArray() }, { n: `H2.${i}`, p: h2.toArray() });
      cutout(g, x, w.phase, lines[w.phase], lineY, lineZ, [V(x, 8.62, 0.62 * 0.5 + z * 0.5 + 0.08), h1]);
      arrester(q, x - R - 0.1, top + 0.3, z); tube(g, [h1, V(x - R * 0.5, top + 0.62, z), V(x - R - 0.1, top + 0.32, z)], w.phase, 0.013);
      tube(g, [V(x - R - 0.1, top - 0.08, z), V(x - R - 0.08, top - 0.24, z + 0.02), V(x - R * 0.98, top - 0.34, z)], 'G', 0.013); // arrester base to tank

      delay = 0.75 + i * 0.15;
      // Low-side bushings on the front of the tank
      const by = top - 0.2 * k, bz = z + R + 0.05;
      const bush = dx => { add(q, cyl(0.032, 0.032, 0.13, 10), '#d8d3c8', x + dx, by, bz, { r: [Math.PI / 2, 0, 0] }); return V(x + dx, by, bz + 0.07); };
      const run = (from, key, i2) => {
        const to = rack[key] || rack.N, low = to.y - 0.2 - i2 * 0.05;
        tube(g, [from, V(from.x, by - 0.3, from.z + 0.05), V(from.x * 0.75 + rackX * 0.25, Math.min(by - H * 0.95, low + 0.55), Math.max(0.42, from.z * 0.75)), V(rackX + 0.03, low + 0.05, 0.3), to], key, 0.023, key !== 'N');
      };
      const term = (n, dx) => { const p = bush(dx); terms.push({ n: `${n}.${i}`, p: p.toArray() }); return p; };
      run(term('X1', -R * 0.48), w.ends[0], i); run(term('X3', R * 0.48), w.ends[1], i + 1);
      if (w.tap) { // grounded mid-point
        const m = term('X2', 0);
        tube(g, [m, V(x, by - 0.3, bz + 0.05), V(x * 0.6 + 0.12, NY + 0.35, Math.max(0.4, bz * 0.7)), rack.N], 'N', 0.02);
      }
      const say = k2 => k2 === 'N' ? 'the neutral' : k2.length === 2 ? `line ${k2[1]}` : `leg ${k2}`;
      const vHi = two ? 'H2 goes to the star point shared by the three pots. It is not grounded.' : 'H2 is the tank end of the winding, tied to the neutral and ground.';
      stops.push({ t: `Pot ${i + 1}: high side`, d: `H1 connects through the fuse cutout to phase ${w.phase} of the line. ${vHi}`, look: V(x, top + 0.42, z), from: V(0.7, 0.75, 2.7), terms: { H1: h1, H2: h2 } });
      stops.push({ t: `Pot ${i + 1}: low side`, d: `X1 goes to ${say(w.ends[0])} and X3 to ${say(w.ends[1])}.${w.tap ? ` X2, the winding mid-point, is grounded${w.tap === 'N' ? ' and becomes the neutral' : ' at the pole'}.` : ''}`, look: V(x, by - 0.28, bz), from: V(0.35, 0.35, 2), terms: Object.fromEntries(terms.filter(t => t.n.startsWith('X') && t.n.endsWith(`.${i}`)).map(t => [t.n.slice(0, 2), V(...t.p)])) });
      // Primary neutral end (H2)
      tube(g, [V(x + R, top - 0.12, z), V(x * 0.6 + 0.3, 7.2, 0.24), rack.N], two ? 'G' : 'N', 0.015); // grounds the tank, and the winding too unless the star floats
    });
    delay = 0.6;
    // Star point: joins the second bushings to each other and to nothing else.
    for (let i = 1; i < star.length; i++) tube(g, [star[i - 1], star[i - 1].clone().lerp(star[i], 0.5).add(V(0, 0.16, 0)), star[i]], '#7d6bb0', 0.022);

    delay = 1.3; serviceDrop(g, secKeys, rack, hot);
    const ps = wind.map(w => w.phase), all = ps.length === 1 ? `phase ${ps[0]}` : `phases ${ps.slice(0, -1).join(', ')} and ${ps.at(-1)}`;
    stops.unshift({ t: 'Line taps, fuses and arresters', d: `Taps come off ${all}. Each passes through its own fuse cutout.${cfg.type === 'odelta' ? ' Phase B has no tap in this bank.' : ''} Each arrester is bonded to the pot’s grounded tank.`, look: V(0, 9.5, 0.4), from: V(1.5, 0.6, 5), terms: {} });
    if (star.length) stops.push({ t: 'Floating star point', d: 'The purple jumper joins the three H2 bushings to each other only. Follow it: it never reaches the neutral.', look: V(0, top + 0.62, 0.3), from: V(0.9, 1.5, 2.9), terms: { Star: star[1] } });
    stops.push({ t: 'Secondary rack', d: `From the top: neutral, then ${hot.map(k2 => k2.length === 2 ? `line ${k2[1]}` : `leg ${k2}`).join(', ')}. ${cfg.type === 'single2' ? 'The neutral stays on the pole. Only the two hot wires go to the house.' : 'The neutral is tied to the ground wire here.'}`, look: V(rackX, NY - 0.45, 0.15), from: V(1.6, 0.5, 2.2), terms: Object.fromEntries([...hot, 'N'].map(k2 => [k2, rack[k2]])) });
    stops.push(meterStop(cfg));
  }
  const meterStop = cfg => ({ t: 'Meter and panel', d: `Service is metered on the low side at ${cfg.type === 'wye' ? `${cfg.ll}/${cfg.ln}` : cfg.ll} V, then feeds the main panel.`, look: V(6.8, 1.75, 2.75), from: V(0.4, 0.5, 3.4), terms: {} });

  function serviceDrop(g, keys, rack, hot) {
    const end = V(6.35, 4.95, 2.75), n = keys.length, start = V(rack.N.x + 0.75, 5.72, 0.32);
    keys.forEach((key, i) => {
      const pts = [rack[key]];
      for (let j = 0; j <= 46; j++) {
        const t = j / 46, a = t * 30 + i * 2 * Math.PI / n, r = 0.05 * Math.min(1, t * 8 + 0.4), p = start.clone().lerp(end, t);
        p.y -= 0.55 * 4 * t * (1 - t) - Math.cos(a) * r; p.z += Math.sin(a) * r; pts.push(p);
      }
      tube(g, new T.CatmullRomCurve3(pts), key, 0.026, hot.includes(key), 6);
      wires.at(-1).b = `svc:${key}`;
      const t = 0.3 + i * 0.56 / Math.max(1, n - 1), q = start.clone().lerp(end, t); q.y -= 0.55 * 4 * t * (1 - t); anchors[key] = q;
    });
    entrance(g, end, true);
  }

  function entrance(g, end, mast) {
    const x = end.x, z = end.z;
    if (mast) { add(g, cyl(0.05, 0.05, 3.3, 12), '#8d939b', x, 3.25, z); add(g, new T.SphereGeometry(0.1, 14, 10), '#8d939b', x, 4.95, z); }
    add(g, box(0.36, 0.5, 0.14), '#b9bec2', x, 1.62, z);
    add(g, cyl(0.15, 0.15, 0.12, 22), '#e9f1f3', x, 1.68, z + 0.1, { r: [Math.PI / 2, 0, 0] });
    add(g, box(0.62, 1, 0.12), '#cfd3d5', x + 0.95, 1.6, z);
    for (let r = 0; r < 6; r++) for (const c of [-0.11, 0.11]) add(g, box(0.15, 0.08, 0.04), '#2b2b33', x + 0.95 + c, 1.95 - r * 0.13, z + 0.075, { flat: 1 });
    const pts = mast ? [V(x, 4.9, z + 0.09), V(x, 1.7, z + 0.17)] : [V(x, 0.1, z + 0.09), V(x, 1.5, z + 0.17)];
    const run = (p) => { const c = new T.CatmullRomCurve3(p); flows.push({ pts: c.getSpacedPoints(80), len: c.getLength(), r: 0.045, ph: 0, at: 1.9 }); };
    run(pts); run([V(x, 1.65, z + 0.17), V(x + 0.8, 1.65, z + 0.13)]);
    add(g, cyl(0.03, 0.03, 0.6, 8), '#8d939b', x + 0.4, 1.6, z, { r: [0, 0, Math.PI / 2] });
  }

  function padmount(g, lines, lineY, lineZ, kva, hot) {
    const k = Math.min(1.35, Math.max(0.8, Math.pow(kva / 500, 0.22)));
    const X = 3.1, Z = 2.1, w = 1.9 * k, h = 1.45 * k, d = 1.25 * k, f = Z + d / 2;
    add(g, box(w + 0.5, 0.16, d + 0.5), '#b5afa5', X, 0.08, Z);
    add(g, box(w, h, d), '#4d6b4f', X, 0.16 + h / 2, Z);
    add(g, box(w + 0.06, 0.07, d + 0.1), '#415c44', X, 0.19 + h, Z);
    for (let i = 0; i < 7; i++) add(g, box(0.05, h * 0.7, 0.16), '#415c44', X - w * 0.38 + i * w * 0.127, 0.2 + h / 2, Z - d / 2 - 0.08);
    // Open front: left compartment is high voltage, right is low voltage
    add(g, box(w * 0.94, h * 0.86, 0.02), '#2c3a30', X, 0.16 + h / 2, f + 0.005);
    add(g, box(0.04, h * 0.86, 0.1), '#4d6b4f', X - w * 0.08, 0.16 + h / 2, f + 0.05);
    for (const s of [-1, 1]) add(g, box(0.05, h * 0.92, w * 0.46), '#4d6b4f', X + s * (w / 2 + 0.02), 0.16 + h / 2, f + w * 0.23);
    const plate = new T.Mesh(new T.PlaneGeometry(0.5, 0.2), textMat([`${kva} kVA`], 256, 102, '#f7f5ee', '#1f1d2b', 58)); plate.position.set(X + w * 0.2, 0.16 + h * 0.86, f + 0.03); g.add(plate);

    // Line taps, cutouts, then riser down the pole and underground
    add(g, box(2, 0.1, 0.1), '#6f747b', 0, 9.1, 0.24);
    add(g, cyl(0.09, 0.09, 7.6, 14), '#d2682f', 0.3, 3.9, 0.12);
    const hvTerms = {};
    Object.keys(lines).forEach((key, i) => {
      const cx = -0.85 + i * 0.85;
      cutout(g, cx, key, lines[key], lineY, lineZ, [V(cx * 0.6 + 0.1, 8.35, 0.5), V(0.3, 7.75, 0.14 + i * 0.02)]);
      // Line-side arrester ahead of the fuse, as in the MERALCO single-line diagram
      arrester(g, cx - 0.2, 9.32, 0.62); tube(g, [V(cx, 9.4, 0.65), V(cx - 0.1, 9.5, 0.64), V(cx - 0.2, 9.34, 0.62)], key, 0.013);
      tube(g, [V(cx - 0.2, 8.94, 0.62), V(cx * 0.6 - 0.1, 8.5, 0.4), V(0.26, 7.6, 0.24), V(0.42, 6.42, 0.1)], 'G', 0.012);
      const ex = X - w * 0.4 + i * w * 0.12, off = i * 0.13;
      tube(g, [V(0.36, 0.3, 0.2), V(0.5, 0.05, 0.6 + off), V(1.2, 0.045, f + 0.9 + off), V(ex, 0.05, f + 0.75), V(ex, 0.3, f + 0.24), V(ex, 0.16 + h * 0.52, f + 0.13)], key, 0.028, true);
      hvTerms[key] = V(ex, 0.16 + h * 0.52, f + 0.18);
      add(g, cyl(0.055, 0.045, 0.2, 12), '#26262e', ex, 0.16 + h * 0.52, f + 0.1, { r: [Math.PI / 2, 0, 0] });
    });
    delay = 1;
    // System neutral follows the primary cables and bonds the tank and the low-side neutral
    const nx = X + w * hot.length * 0.135, ny = 0.16 + h * (0.62 - (hot.length % 2) * 0.12);
    tube(g, [V(0.42, 6.42, 0.1), V(0.46, 3, 0.3), V(0.46, 0.25, 0.34), V(0.6, 0.05, 1), V(1.3, 0.045, f + 1.35), V(X - w * 0.1, 0.05, f + 1.15), V(X - w * 0.1, 0.24, f + 0.2), V(X + w * 0.1, 0.24, f + 0.1), V(nx, 0.3, f + 0.1), V(nx, ny, f + 0.13)], 'N', 0.024);
    [...hot, 'N'].forEach((key, i) => {
      const lx = X + w * (0.0 + i * 0.135), y = 0.16 + h * (0.62 - (i % 2) * 0.12), off = i * 0.1;
      add(g, box(0.07, 0.16, 0.12), '#c08a4a', lx, y, f + 0.07, { m: { metalness: 0.5 } });
      tube(g, [V(lx, y, f + 0.13), V(lx, 0.35, f + 0.2), V(lx + 0.05, 0.05, f + 0.45 + off), V(5.4, 0.045, f + 0.75 + off), V(6.35 + off * 0.4, 0.05, 3.15), V(6.3 + off * 0.35, 0.5, 2.88)], key, 0.03, key !== 'N');
      anchors[key] = V(lx, y + 0.02, f + 0.16);
    });
    const span = [...hot, 'N']; // spread tags sideways so they do not overlap
    span.forEach(key => { anchors[key].y -= h * 0.2; anchors[key].z += 0.03; });
    entrance(g, V(6.35, 4.95, 2.75), false);
    stops.push(
      { t: 'Line taps, arresters and fuses', d: 'Each phase has a surge arrester ahead of its fuse cutout, then enters the riser.', look: V(0, 9.3, 0.4), from: V(1.4, 0.5, 4.6), terms: {} },
      { t: 'Cable riser', d: 'Three primary cables and the neutral come down the pole and go underground to the padmount.', look: V(0.4, 1.2, 0.8), from: V(2.4, 1.6, 4.4), terms: {} },
      { t: 'High-voltage side', d: 'Phases A, B and C plug in on the left through insulated elbows, so no live metal is exposed.', look: V(X - w * 0.27, 0.16 + h * 0.5, f), from: V(0.1, 0.5, 2.5), terms: hvTerms },
      { t: 'Low-voltage side', d: 'Legs a, b and c and the neutral leave from the right. The neutral bar is bonded to the tank and to ground.', look: V(X + w * 0.22, 0.16 + h * 0.5, f), from: V(0.2, 0.5, 2.5), terms: Object.fromEntries([...hot, 'N'].map((key, i) => [key, V(X + w * i * 0.135, 0.16 + h * (0.62 - (i % 2) * 0.12), f + 0.13)])) },
      meterStop(state.cfg));
  }

  const LIT = { emissive: '#ffb45e', emissiveIntensity: 0.55 };
  function windowRow(g, x0, y, z, n, step, w, h) { for (let i = 0; i < n; i++) { add(g, box(w + 0.12, h + 0.12, 0.06), '#efe9dc', x0 + i * step, y, z, { flat: 1 }); add(g, box(w, h, 0.08), '#ffd79a', x0 + i * step, y, z + 0.01, { flat: 1, m: LIT }); lit = mat('#ffd79a', LIT); } }

  function building(g, kind) {
    const x = 9, z = 0, front = 2.68;
    if (kind === 'house') {
      add(g, box(6, 3, 5.2), '#ead9b8', x, 1.5, z);
      const s = new T.Shape(); s.moveTo(-3.5, 0); s.lineTo(3.5, 0); s.lineTo(0, 1.6); s.closePath();
      const roof = add(g, new T.ExtrudeGeometry(s, { depth: 6, bevelEnabled: false }), '#a8452f', x, 3, z - 3);
      roof.castShadow = true;
      add(g, box(0.95, 2.1, 0.1), '#6b4632', 9.1, 1.05, front - 0.04);
      windowRow(g, 10.8, 1.75, front - 0.06, 1, 1, 1.3, 1.1);
      add(g, box(1.8, 0.1, 1), '#a8452f', 9.1, 2.45, front + 0.4, { r: [0.15, 0, 0] });
    } else if (kind === 'shop') {
      add(g, box(6, 5, 5.2), '#d98f62', x, 2.5, z);
      add(g, box(6.2, 0.3, 5.4), '#f0e6d4', x, 5.1, z);
      const sign = new T.Mesh(new T.PlaneGeometry(3.4, 0.6), textMat(['TINDAHAN'], 512, 90, '#23264d', '#ffd84d', 66)); sign.position.set(9.9, 3, front + 0.02); g.add(sign);
      add(g, box(3.8, 0.08, 1.2), '#c8402c', 9.9, 2.5, front + 0.5, { r: [0.25, 0, 0] });
      add(g, box(1, 2.1, 0.1), '#385a6b', 11, 1.05, front - 0.04); windowRow(g, 9.2, 1.4, front - 0.06, 1, 1, 1.5, 1.4); windowRow(g, 7.6, 4, front - 0.06, 4, 1.25, 0.8, 0.9);
    } else if (kind === 'midrise') {
      add(g, box(6, 9.6, 5.2), '#cfd0d6', x, 4.8, z);
      for (let f = 1; f < 4; f++) { add(g, box(6.1, 0.14, 5.3), '#9fa3b3', x, f * 2.4, z); windowRow(g, 7, f * 2.4 + 1.25, front - 0.06, 4, 1.35, 0.95, 1.2); }
      add(g, box(1.8, 2.1, 0.1), '#385a6b', 10, 1.05, front - 0.04); add(g, box(2.6, 0.14, 1.2), '#d9480f', 10, 2.3, front + 0.5);
      for (const X of [7.8, 9.8]) add(g, box(1.3, 0.8, 1.3), '#b3b7ba', X, 10, 0.4);
    } else {
      add(g, box(8, 4.8, 7), '#8fa0ad', 10, 2.4, -0.85);
      for (let i = 0; i < 3; i++) { const s = new T.Shape(); s.moveTo(0, 0); s.lineTo(2.66, 0); s.lineTo(0, 1.3); s.closePath(); add(g, new T.ExtrudeGeometry(s, { depth: 7, bevelEnabled: false }), '#6f8290', 6 + i * 2.67, 4.8, -4.35); }
      add(g, box(2.6, 2.9, 0.1), '#d9480f', 11.8, 1.45, front - 0.03); for (let i = 0; i < 6; i++) add(g, box(2.6, 0.04, 0.12), '#a83a0e', 11.8, 0.3 + i * 0.5, front);
      add(g, box(0.95, 2.1, 0.1), '#385a6b', 9.4, 1.05, front - 0.04); windowRow(g, 8, 3.9, front - 0.06, 4, 1.4, 1, 0.6);
      add(g, cyl(0.28, 0.36, 4, 16), '#c9c4ba', 13, 6.9, -2.5);
    }
  }

  // ---------- probes, tags, look ----------
  const sticks = [0, 1].map(() => {
    const s = new T.Group();
    const tip = new T.Mesh(new T.ConeGeometry(0.05, 0.22, 12), new T.MeshBasicMaterial({ color: '#1f1d2b' })); tip.rotation.x = Math.PI; tip.position.y = 0.11;
    const rod = new T.Mesh(cyl(0.05, 0.05, 1.1, 12), new T.MeshBasicMaterial({ color: '#ffd84d' })); rod.position.y = 0.77;
    s.add(tip, rod); s.visible = false; scene.add(s); return s;
  });
  let tags = {}, probes = [];
  function makeTags() {
    tagLayer.innerHTML = '<svg aria-hidden="true"></svg>'; lastLines = ''; termEls = {}; tags = {};
    for (const k in anchors) {
      const b = document.createElement('button'); b.className = 'tag'; b.dataset.k = k;
      b.setAttribute('aria-label', `Probe ${k}`); b.innerHTML = `<b style="background:${COLORS[k]}">${k}</b>`;
      b.addEventListener('click', () => onPick(k)); tagLayer.append(b); tags[k] = b;
    }
    setProbes(probes);
  }
  function setProbes(p) {
    probes = p;
    for (const k in tags) {
      const i = p.indexOf(k); tags[k].classList.toggle('on', i >= 0);
      tags[k].querySelector('i')?.remove();
      if (i >= 0) { const n = document.createElement('i'); n.textContent = i + 1; tags[k].append(n); }
    }
    sticks.forEach((s, i) => { const a = anchors[p[i]]; s.visible = !!a; if (a) { s.position.copy(a); s.rotation.set(0.35, 0, i ? -0.5 : 0.5); } });
    dirty = true;
  }

  let termEls = {};
  function showTerms() {
    for (const k in termEls) termEls[k].remove(); termEls = {};
    for (const k in stopTags || {}) { const e = document.createElement('span'); e.className = 'term'; e.textContent = k; tagLayer.append(e); termEls[k] = e; }
    dirty = true;
  }
  let labelsOn = true;
  let flowOn = true, field = false, dirty = true, phase = 0;
  function applyLook() { for (const [m, c] of colored) m.material = mat(field ? GREY : c, { roughness: 0.55 }); if (dots) dots.visible = flowOn; dirty = true; }
  const O = new T.Object3D();
  // Pulses ride the wires towards the load. Each phase swells a third of a cycle after the one before it.
  function moveDots(now) {
    const age = (now - born) / 1000, beat = now / 1000 * 3.2;
    for (const f of flows) {
      const on = Math.min(1, Math.max(0, (age - f.at) / 0.4)), swell = calm ? 1 : 0.8 + 0.4 * Math.sin(beat + f.ph);
      for (let j = 0; j < f.n && f.at0 + j < 260; j++) {
        const v = (j / f.n + phase / f.len) % 1, u = v * 80, a = Math.floor(u), p = f.pts[a], q = f.pts[Math.min(80, a + 1)];
        const ends = Math.min(1, v * f.len / 0.15, (1 - v) * f.len / 0.15);
        O.position.lerpVectors(p, q, u - a); if (a < 80) O.lookAt(O.position.x + q.x - p.x, O.position.y + q.y - p.y, O.position.z + q.z - p.z);
        const k = Math.max(0.0001, f.r * on * swell * ends); O.scale.set(k, k, k * 2.6); O.updateMatrix(); dots.setMatrixAt(f.at0 + j, O.matrix);
      }
    }
    dots.instanceMatrix.needsUpdate = true;
  }
  // When a connection is chosen: wires run out from the line, pots drop in, then the building lights up.
  let building_up = false;
  const ease = u => 1 - (1 - u) ** 3, back = u => 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2;
  function buildUp(now) {
    const age = (now - born) / 1000, pAge = (now - popBorn) / 1000, part = (at, d, t = age) => Math.min(1, Math.max(0, (t - at) / d));
    for (const w of grow) w.m.geometry.setDrawRange(0, Math.ceil(ease(part(w.at, 0.7)) * w.n) * w.step);
    for (const p of pops) p.g.scale.setScalar(Math.max(0.001, back(part(p.at, 0.45, pAge))));
    if (lit) lit.emissiveIntensity = 0.04 + 0.51 * part(2.1, 0.5);
    building_up = age < 3 || pAge < 1.5; dirty = true;
  }

  // ---------- camera ----------
  let anim = null, view = 'whole', stop = -1, stopTags = null;
  function setView(name, instant) {
    view = name; stop = -1; stopTags = null; showTerms();
    const v = (state?.mount === 'pad' && { whole: PAD_WHOLE, pots: PAD_VIEW }[name]) || VIEWS[name];
    const t = V(...v.t), dir = V(...v.p).sub(t), fit = Math.max(1, 1.32 / camera.aspect);
    // Tall panes need more distance to keep the pole and the building in frame.
    const p = t.clone().add(dir.multiplyScalar(name === 'whole' || name === 'building' ? fit : Math.max(1, 1 / camera.aspect)));
    if (state?.cfg.building === 'midrise' && name === 'whole') p.add(V(0.6, 0.4, 2));
    if (instant || calm) { camera.position.copy(p); ctl.target.copy(t); anim = null; dirty = true; }
    else anim = { s: performance.now(), p0: camera.position.clone(), t0: ctl.target.clone(), p, t };
  }
  // Fly close to one connection and name its terminals.
  function inspect(i, instant) {
    const s = stops[i]; if (!s) return; stop = i; view = null;
    const t = s.look.clone(), p = t.clone().add(s.from.clone().multiplyScalar(Math.max(1, 0.95 / camera.aspect)));
    stopTags = s.terms; showTerms();
    if (instant || calm) { camera.position.copy(p); ctl.target.copy(t); anim = null; dirty = true; }
    else anim = { s: performance.now(), p0: camera.position.clone(), t0: ctl.target.clone(), p, t, ms: 1000 };
  }
  // Double tap anywhere to move in on that spot.
  const ray = new T.Raycaster(), P2 = new T.Vector2(); let tapAt = 0, tapX = 0, tapY = 0, downX = 0, downY = 0;
  canvas.addEventListener('pointerdown', e => { downX = e.clientX; downY = e.clientY; });
  canvas.addEventListener('pointerup', e => {
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 8) return;
    const now = performance.now(), again = now - tapAt < 350 && Math.hypot(e.clientX - tapX, e.clientY - tapY) < 30;
    tapAt = again ? 0 : now; tapX = e.clientX; tapY = e.clientY; if (!again) return;
    const b = canvas.getBoundingClientRect(); P2.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2);
    ray.setFromCamera(P2, camera); const hit = ray.intersectObject(job, true).find(h => h.object !== dots); if (!hit) return;
    const o = camera.position.clone().sub(ctl.target); o.setLength(Math.max(1.6, Math.min(o.length(), camera.position.distanceTo(hit.point)) * 0.45)); view = null;
    anim = { s: performance.now(), p0: camera.position.clone(), t0: ctl.target.clone(), p: hit.point.clone().add(o), t: hit.point.clone(), ms: 600 };
  });
  function nudge(act) {
    anim = null; const o = camera.position.clone().sub(ctl.target);
    if (act === 'left' || act === 'right') o.applyAxisAngle(V(0, 1, 0), act === 'left' ? -0.35 : 0.35);
    else { o.multiplyScalar(act === 'in' ? 0.8 : 1.25); o.setLength(Math.min(ctl.maxDistance, Math.max(ctl.minDistance, o.length()))); }
    anim = { s: performance.now(), p0: camera.position.clone(), t0: ctl.target.clone(), p: ctl.target.clone().add(o), t: ctl.target.clone(), ms: 260 };
  }
  ctl.addEventListener('start', () => { anim = null; view = null; });
  ctl.addEventListener('change', () => { dirty = true; });

  let W = 0, H = 0, bar = 58;
  const fit = () => {
    W = canvas.parentElement.clientWidth; H = canvas.parentElement.clientHeight; if (!W || !H) return;
    renderer.setSize(W, H, false); camera.aspect = W / H;
    camera.setViewOffset(W, H, 0, bar * 0.45, W, H); // lift the picture clear of the controls
    if (stop >= 0) inspect(stop, true); else if (view) setView(view, true); dirty = true;
  };
  const ro = new ResizeObserver(fit);
  ro.observe(canvas.parentElement);

  // Labels sit beside the equipment and point to the wire with a thin line, so they never cover the transformer.
  const S = new T.Vector3(); let lastLines = '';
  const toScreen = v => { S.copy(v).project(camera); return { x: (S.x + 1) / 2 * W, y: (1 - S.y) / 2 * H, z: S.z }; };
  function equipmentBox() {
    const [lo, hi] = state.mount === 'pad' ? [V(1.9, 0.1, 1.2), V(4.3, 1.9, 2.9)] : state.cfg.pots === 1 ? [V(-0.7, 6.6, -0.3), V(0.7, 9.5, 1.3)] : [V(-1.6, 6.6, -0.4), V(1.6, 9.5, 1.3)];
    const b = { l: 1e9, r: -1e9, t: 1e9, b: -1e9 };
    for (const x of [lo.x, hi.x]) for (const y of [lo.y, hi.y]) for (const z of [lo.z, hi.z]) {
      const p = toScreen(V(x, y, z)); b.l = Math.min(b.l, p.x); b.r = Math.max(b.r, p.x); b.t = Math.min(b.t, p.y); b.b = Math.max(b.b, p.y);
    }
    return b;
  }
  function placeTags() {
    const at = [], low = H - bar - 16, eq = equipmentBox(), small = eq.r - eq.l < W * 0.5;
    for (const k in tags) {
      const p = toScreen(anchors[k]), show = stop < 0 && (labelsOn || probes.includes(k));
      const ok = show && p.z < 1 && p.x > 4 && p.x < W - 4 && p.y > 4 && p.y < H - bar;
      tags[k].style.visibility = ok ? '' : 'hidden'; if (!ok) continue;
      const up = 'ABC'.includes(k), t = { k, ax: p.x, ay: p.y, x: p.x + (k === 'G' ? -34 : up ? 6 : 0), y: p.y + (k === 'G' ? 0 : up ? -34 : 38) };
      if (small && t.x > eq.l - 14 && t.x < eq.r + 14 && t.y > eq.t - 14 && t.y < eq.b + 14) t.x = k === 'G' ? eq.l - 16 : eq.r + 16;
      at.push(t);
    }
    at.sort((a, b) => a.x - b.x);
    for (let n = 0; n < 24; n++) for (let i = 0; i < at.length; i++) for (let j = i + 1; j < at.length; j++) {
      const a = at[i], b = at[j], gap = 30 - (b.x - a.x);
      if (gap > 0 && Math.abs(a.y - b.y) < 28) { a.x -= gap / 2; b.x += gap / 2; }
    }
    let lines = '';
    for (const t of at) {
      t.x = Math.min(W - 14, Math.max(14, t.x)); t.y = Math.min(low, Math.max(14, t.y));
      const c = COLORS[t.k], pos = `x1="${t.ax.toFixed(1)}" y1="${t.ay.toFixed(1)}" x2="${t.x.toFixed(1)}" y2="${t.y.toFixed(1)}"`;
      lines += `<line ${pos} stroke="#17151f" stroke-width="3.5"/><line ${pos} stroke="${c}" stroke-width="1.5"/><circle cx="${t.ax.toFixed(1)}" cy="${t.ay.toFixed(1)}" r="4" fill="${c}" stroke="#17151f" stroke-width="1.5"/>`;
      tags[t.k].style.transform = `translate(${t.x.toFixed(1)}px,${t.y.toFixed(1)}px)`;
    }
    // Terminal names while inspecting: spread them in a row above the picture's terminals.
    const tt = Object.keys(termEls).map(k => { const p = toScreen(stopTags[k]); return { k, ax: p.x, ay: p.y, x: p.x, y: p.y - 46 }; }).sort((a, b) => a.x - b.x);
    for (let n = 0; n < 24; n++) for (let i = 0; i < tt.length; i++) for (let j = i + 1; j < tt.length; j++) {
      const a = tt[i], b = tt[j], gap = 44 - (b.x - a.x); if (gap > 0 && Math.abs(a.y - b.y) < 28) { a.x -= gap / 2; b.x += gap / 2; }
    }
    for (const t of tt) {
      t.x = Math.min(W - 24, Math.max(24, t.x)); t.y = Math.min(low, Math.max(16, t.y));
      const pos = `x1="${t.ax.toFixed(1)}" y1="${t.ay.toFixed(1)}" x2="${t.x.toFixed(1)}" y2="${t.y.toFixed(1)}"`;
      lines += `<line ${pos} stroke="#17151f" stroke-width="4"/><line ${pos} stroke="#ffd84d" stroke-width="2"/><circle cx="${t.ax.toFixed(1)}" cy="${t.ay.toFixed(1)}" r="9" fill="none" stroke="#ffd84d" stroke-width="2.5" class="ping"/>`;
      termEls[t.k].style.transform = `translate(${t.x.toFixed(1)}px,${t.y.toFixed(1)}px) translate(-50%,-50%)`;
    }
    if (lines !== lastLines) tagLayer.firstElementChild.innerHTML = lastLines = lines;
  }
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
    if (anim) {
      const u = Math.min(1, (now - anim.s) / (anim.ms || 900)), e = u < 0.5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2;
      camera.position.lerpVectors(anim.p0, anim.p, e); camera.position.y += Math.sin(Math.PI * e) * 0.07 * anim.p0.distanceTo(anim.p); ctl.target.lerpVectors(anim.t0, anim.t, e); if (u === 1) anim = null; dirty = true;
    }
    ctl.update();
    if (building_up) buildUp(now);
    if (flowOn && dots) { phase += dt * 1.25; moveDots(now); dirty = true; }
    if (!dirty || !W) return;
    dirty = false; renderer.render(scene, camera); placeTags();
  }
  requestAnimationFrame(frame);

  return { build, stops: () => stops.map(({ t, d }) => ({ t, d })), inspect, setBar(px) { bar = px; fit(); }, trace: () => ({ wires, terms }), setProbes, setView, nudge, setLabels(v) { labelsOn = v; dirty = true; }, setFlow(v) { flowOn = v; applyLook(); }, setField(v) { field = v; applyLook(); } };
}
