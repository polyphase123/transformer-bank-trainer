// 3D street scene. Units are roughly metres. The line runs along z, the building sits to the right (+x).
import * as T from '../../vendor/three.min.js';
import { COLORS } from './map.js';
import { windings } from './phasor.js';

const V = (x, y, z) => new T.Vector3(x, y, z);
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
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene();
  scene.fog = new T.Fog('#8a5a74', 32, 95);
  const camera = new T.PerspectiveCamera(38, 1, 0.1, 200);
  const ctl = new T.OrbitControls(camera, canvas);
  Object.assign(ctl, { enableDamping: true, enablePan: false, minDistance: 3, maxDistance: 34, maxPolarAngle: 1.53 });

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
  let job = null, flows = [], anchors = {}, colored = [], dots = null, state = null;

  function tube(g, pts, key, r = 0.028, flow = false, radial = 7) {
    const c = pts instanceof T.CatmullRomCurve3 ? pts : new T.CatmullRomCurve3(pts, false, 'centripetal');
    const color = COLORS[key] || key;
    const m = new T.Mesh(new T.TubeGeometry(c, Math.max(12, Math.min(70, Math.round(c.getLength() * 9))), r, radial), mat(color, { roughness: 0.55 }));
    m.castShadow = true; g.add(m);
    if (COLORS[key] && key !== 'N' && key !== 'G') colored.push([m, color]);
    if (flow) flows.push({ pts: c.getSpacedPoints(80), len: c.getLength(), r: r * 1.9 });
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

  function build(s) {
    if (job) { scene.remove(job); job.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); }
    job = new T.Group(); scene.add(job);
    flows = []; anchors = {}; colored = []; state = s;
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
    top.forEach((k, i) => { anchors[k] = V(lines[k], lineY - 0.34 - i * 0.05, lineZ - 2.2 - i * 0.9); });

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
    dots = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6), new T.MeshBasicMaterial({ color: '#ffd84d' }), 260);
    dots.instanceMatrix.setUsage(T.DynamicDrawUsage); dots.frustumCulled = false; g.add(dots);
    let n = 0;
    for (const f of flows) { f.n = Math.max(1, Math.round(f.len / 0.85)); f.at = n; n += f.n; }
    dots.count = Math.min(260, n);
    applyLook(); makeTags(); moveDots(0);
  }

  function cutout(g, x, key, lx, lineY, lineZ, to) {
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

    wind.forEach((w, i) => {
      const [x, z] = spots[i], c = COLORS[w.phase];
      add(g, cyl(R, R, H, 28), '#aeb4b8', x, top - H / 2, z, { m: { metalness: 0.25, roughness: 0.55 } });
      add(g, cyl(R * 0.72, R * 1.04, 0.1 * k, 28), '#9aa0a5', x, top + 0.05 * k, z, { m: { metalness: 0.25 } });
      const band = add(g, cyl(R * 1.012, R * 1.012, 0.09, 28), c, x, top - H + 0.09, z); colored.push([band, c]);
      const s = R * 0.95, label = new T.Mesh(new T.PlaneGeometry(s, s * 0.72), textMat([String(kva)], 128, 92, '#f7f5ee', '#1f1d2b', 58));
      label.position.set(x, top - H * 0.62, z + R + 0.008); g.add(label);
      insulator(g, x, top + 0.09 * k, z, 0.34, '#d8d3c8');
      const h1 = V(x, top + 0.09 * k + 0.36, z);
      cutout(g, x, w.phase, lines[w.phase], lineY, lineZ, [V(x, 8.62, 0.62 * 0.5 + z * 0.5 + 0.08), h1]);
      arrester(g, x - R - 0.1, top + 0.3, z); tube(g, [h1, V(x - R * 0.5, top + 0.62, z), V(x - R - 0.1, top + 0.32, z)], w.phase, 0.013);

      // Low-side bushings on the front of the tank
      const by = top - 0.2 * k, bz = z + R + 0.05;
      const bush = dx => { add(g, cyl(0.032, 0.032, 0.13, 10), '#d8d3c8', x + dx, by, bz, { r: [Math.PI / 2, 0, 0] }); return V(x + dx, by, bz + 0.07); };
      const run = (from, key, i2) => {
        const to = rack[key] || rack.N, low = to.y - 0.2 - i2 * 0.05;
        tube(g, [from, V(from.x, by - 0.3, from.z + 0.05), V(from.x * 0.75 + rackX * 0.25, Math.min(by - H * 0.95, low + 0.55), Math.max(0.42, from.z * 0.75)), V(rackX + 0.03, low + 0.05, 0.3), to], key, 0.023, key !== 'N');
      };
      run(bush(-R * 0.48), w.ends[0], i); run(bush(R * 0.48), w.ends[1], i + 1);
      if (w.tap) { // grounded mid-point
        const m = bush(0);
        tube(g, [m, V(x, by - 0.3, bz + 0.05), V(x * 0.6 + 0.12, NY + 0.35, Math.max(0.4, bz * 0.7)), rack.N], 'N', 0.02);
      }
      // Primary neutral end (H2)
      if (cfg.type !== 'cdelta') tube(g, [V(x + R, top - 0.12, z), V(x * 0.6 + 0.3, 7.2, 0.24), rack.N], 'N', 0.015);
    });
    if (cfg.type === 'cdelta') // star point joined between pots only, left floating
      tube(g, spots.map(([x, z]) => V(x, top - 0.05, z - (x ? R + 0.03 : -R * 0.2))), '#7d6bb0', 0.02);

    serviceDrop(g, secKeys, rack, hot);
  }

  function serviceDrop(g, keys, rack, hot) {
    const end = V(6.35, 4.95, 2.75), n = keys.length, start = V(rack.N.x + 0.75, 5.72, 0.32);
    keys.forEach((key, i) => {
      const pts = [rack[key]];
      for (let j = 0; j <= 46; j++) {
        const t = j / 46, a = t * 30 + i * 2 * Math.PI / n, r = 0.05 * Math.min(1, t * 8 + 0.4), p = start.clone().lerp(end, t);
        p.y -= 0.55 * 4 * t * (1 - t) - Math.cos(a) * r; p.z += Math.sin(a) * r; pts.push(p);
      }
      tube(g, new T.CatmullRomCurve3(pts), key, 0.026, hot.includes(key), 6);
      const t = 0.2 + i * 0.62 / Math.max(1, n - 1), q = start.clone().lerp(end, t); q.y -= 0.55 * 4 * t * (1 - t); anchors[key] = q;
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
    const run = (p) => { const c = new T.CatmullRomCurve3(p); flows.push({ pts: c.getSpacedPoints(80), len: c.getLength(), r: 0.05 }); };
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
    Object.keys(lines).forEach((key, i) => {
      const cx = -0.85 + i * 0.85;
      cutout(g, cx, key, lines[key], lineY, lineZ, [V(cx * 0.6 + 0.1, 8.35, 0.5), V(0.3, 7.75, 0.14 + i * 0.02)]);
      arrester(g, cx - 0.18, 8.75, 0.5);
      const ex = X - w * 0.4 + i * w * 0.12, off = i * 0.13;
      tube(g, [V(0.36, 0.3, 0.2), V(0.5, 0.05, 0.6 + off), V(1.2, 0.045, f + 0.9 + off), V(ex, 0.05, f + 0.75), V(ex, 0.3, f + 0.24), V(ex, 0.16 + h * 0.52, f + 0.13)], key, 0.028, true);
      add(g, cyl(0.055, 0.045, 0.2, 12), '#26262e', ex, 0.16 + h * 0.52, f + 0.1, { r: [Math.PI / 2, 0, 0] });
    });
    [...hot, 'N'].forEach((key, i) => {
      const lx = X + w * (0.0 + i * 0.135), y = 0.16 + h * (0.62 - (i % 2) * 0.12), off = i * 0.1;
      add(g, box(0.07, 0.16, 0.12), '#c08a4a', lx, y, f + 0.07, { m: { metalness: 0.5 } });
      tube(g, [V(lx, y, f + 0.13), V(lx, 0.35, f + 0.2), V(lx + 0.05, 0.05, f + 0.45 + off), V(5.4, 0.045, f + 0.75 + off), V(6.35 + off * 0.4, 0.05, 3.15), V(6.3 + off * 0.35, 0.5, 2.88)], key, 0.03, key !== 'N');
      anchors[key] = V(lx, y + 0.02, f + 0.16);
    });
    const span = [...hot, 'N']; // spread tags sideways so they do not overlap
    span.forEach((key, i) => { anchors[key].x = X + w * (-0.02 + i * 0.17); anchors[key].y = 0.16 + h * (i % 2 ? 0.36 : 0.66); });
    entrance(g, V(6.35, 4.95, 2.75), false);
  }

  function windowRow(g, x0, y, z, n, step, w, h) { for (let i = 0; i < n; i++) { add(g, box(w + 0.12, h + 0.12, 0.06), '#efe9dc', x0 + i * step, y, z, { flat: 1 }); add(g, box(w, h, 0.08), '#ffd79a', x0 + i * step, y, z + 0.01, { flat: 1, m: { emissive: '#ffb45e', emissiveIntensity: 0.55 } }); } }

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
    tagLayer.replaceChildren(); tags = {};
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

  let flowOn = true, field = false, dirty = true, phase = 0;
  function applyLook() { for (const [m, c] of colored) m.material = mat(field ? GREY : c, { roughness: 0.55 }); if (dots) dots.visible = flowOn; dirty = true; }
  const O = new T.Object3D();
  function moveDots() {
    for (const f of flows) for (let j = 0; j < f.n && f.at + j < 260; j++) {
      const u = ((j / f.n + phase / f.len) % 1) * 80, a = Math.floor(u), p = f.pts[a], q = f.pts[Math.min(80, a + 1)];
      O.position.lerpVectors(p, q, u - a); O.scale.setScalar(f.r); O.updateMatrix(); dots.setMatrixAt(f.at + j, O.matrix);
    }
    dots.instanceMatrix.needsUpdate = true;
  }

  // ---------- camera ----------
  let anim = null, view = 'whole';
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function setView(name, instant) {
    view = name;
    const v = (state?.mount === 'pad' && { whole: PAD_WHOLE, pots: PAD_VIEW }[name]) || VIEWS[name];
    const t = V(...v.t), dir = V(...v.p).sub(t), fit = Math.max(1, 1.32 / camera.aspect);
    // Tall panes need more distance to keep the pole and the building in frame.
    const p = t.clone().add(dir.multiplyScalar(name === 'whole' || name === 'building' ? fit : Math.max(1, 1 / camera.aspect)));
    if (state?.cfg.building === 'midrise' && name === 'whole') p.add(V(0.6, 0.4, 2));
    if (instant || calm) { camera.position.copy(p); ctl.target.copy(t); anim = null; dirty = true; }
    else anim = { s: performance.now(), p0: camera.position.clone(), t0: ctl.target.clone(), p, t };
  }
  function nudge(act) {
    anim = null; const o = camera.position.clone().sub(ctl.target);
    if (act === 'left' || act === 'right') o.applyAxisAngle(V(0, 1, 0), act === 'left' ? -0.35 : 0.35);
    else { o.multiplyScalar(act === 'in' ? 0.8 : 1.25); o.setLength(Math.min(ctl.maxDistance, Math.max(ctl.minDistance, o.length()))); }
    anim = { s: performance.now(), p0: camera.position.clone(), t0: ctl.target.clone(), p: ctl.target.clone().add(o), t: ctl.target.clone(), ms: 260 };
  }
  ctl.addEventListener('start', () => { anim = null; view = null; });
  ctl.addEventListener('change', () => { dirty = true; });

  let W = 0, H = 0;
  const ro = new ResizeObserver(() => {
    W = canvas.parentElement.clientWidth; H = canvas.parentElement.clientHeight; if (!W || !H) return;
    renderer.setSize(W, H, false); camera.aspect = W / H;
    camera.setViewOffset(W, H, 0, Math.min(26, H * 0.07), W, H); // lift the picture clear of the view buttons if (view) setView(view, true); dirty = true;
  });
  ro.observe(canvas.parentElement);

  const S = new T.Vector3();
  function placeTags() {
    const at = [];
    for (const k in tags) {
      S.copy(anchors[k]).project(camera); const x = (S.x + 1) / 2 * W, y = (1 - S.y) / 2 * H;
      const ok = S.z < 1 && x > 4 && x < W - 4 && y > 4 && y < H - 58;
      tags[k].style.visibility = ok ? '' : 'hidden'; if (ok) at.push({ k, x, y });
    }
    // Push overlapping tags apart sideways so each one stays tappable.
    at.sort((a, b) => a.x - b.x);
    for (let n = 0; n < 24; n++) for (let i = 0; i < at.length; i++) for (let j = i + 1; j < at.length; j++) {
      const a = at[i], b = at[j], gap = 32 - (b.x - a.x);
      if (gap > 0 && Math.abs(a.y - b.y) < 32) { a.x -= gap / 2; b.x += gap / 2; }
    }
    for (const t of at) tags[t.k].style.transform = `translate(${t.x.toFixed(1)}px,${t.y.toFixed(1)}px)`;
  }
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
    if (anim) {
      const u = Math.min(1, (now - anim.s) / (anim.ms || 750)), e = u * u * (3 - 2 * u);
      camera.position.lerpVectors(anim.p0, anim.p, e); ctl.target.lerpVectors(anim.t0, anim.t, e); if (u === 1) anim = null; dirty = true;
    }
    ctl.update();
    if (flowOn && dots) { phase += dt * 1.1; moveDots(); dirty = true; }
    if (!dirty || !W) return;
    dirty = false; renderer.render(scene, camera); placeTags();
  }
  requestAnimationFrame(frame);

  return { build, setProbes, setView, nudge, setFlow(v) { flowOn = v; applyLook(); }, setField(v) { field = v; applyLook(); } };
}
