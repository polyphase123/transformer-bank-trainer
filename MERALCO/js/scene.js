// 3D street scene. Units are roughly metres. The line runs along z, the building sits to the right (+x).
import * as T from '../../vendor/three.min.js';
import { COLORS } from './map.js';
import { bank, order, nodeName, highText, lowText } from './wiring.js';

const V = (x, y, z) => new T.Vector3(x, y, z);
const PHASE = { A: 0, a: 0, L1: 0, L2: Math.PI, B: -2.094, b: -2.094, C: 2.094, c: 2.094 };
const GREY = '#8d939b', STEEL = '#6f747b', BRONZE = '#b0813f', COPPER = '#c4793f', PORCELAIN = '#8a5a44';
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
  renderer.shadowMap.autoUpdate = false; // the street stands still, so shadows are redrawn only when parts move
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
    m.castShadow = !o.flat; m.receiveShadow = true; m.userData.s = cur;
    g.add(m); return m;
  };
  let cur = 0; // assembly step that the next part belongs to, 0 = always there
  // A straight bar between two points: bolts, braces, hooks.
  const bar3 = (g, a, b, r, color, o) => {
    const m = add(g, cyl(r, r, a.distanceTo(b), 10), color, 0, 0, 0, o);
    m.position.lerpVectors(a, b, 0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); return m;
  };
  const ring = (g, R, r, color, x, y, z, rot) => add(g, new T.TorusGeometry(R, r, 8, 20), color, x, y, z, { r: rot, m: METAL });
  const METAL = { metalness: 0.45, roughness: 0.45 };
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

  // Hundreds of bolts and sheds would be hundreds of draw calls. Join the ones that share a parent, a material and an assembly step.
  function join(root, keep = new Set()) {
    const parents = []; root.updateMatrixWorld(true); root.traverse(o => { if (!o.isMesh) parents.push(o); });
    for (const p of parents) {
      const sets = new Map();
      for (const m of [...p.children]) {
        if (!m.isMesh || m.isInstancedMesh || keep.has(m)) continue;
        const k = `${m.material.uuid}|${m.userData.s || 0}|${m.castShadow}`; if (!sets.has(k)) sets.set(k, []); sets.get(k).push(m);
      }
      for (const ms of sets.values()) {
        if (ms.length < 2) continue;
        const parts = ms.map(m => { m.updateMatrix(); const q = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); q.applyMatrix4(m.matrix); m.geometry.dispose(); return q; });
        const one = new T.Mesh(T.mergeGeometries(parts), ms[0].material); parts.forEach(q => q.dispose());
        one.castShadow = ms[0].castShadow; one.receiveShadow = true; one.userData.s = ms[0].userData.s; p.remove(...ms); p.add(one);
      }
    }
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

  join(world);

  // ---------- rebuilt for each configuration ----------
  let popBorn = -1e9;
  let rodX = null, steps = [], tubesF = [], AT = {}; // assembly steps, hinged fuse tubes, step numbers
  let wires = [], terms = []; // end points of every drawn wire, and every winding terminal, for tests/trace.mjs
  let delay = -1, born = -1e9, grow = [], pops = [], stops = [], lit = null; // build-up animation and inspection stops
  let st = null, job = null, flows = [], anchors = {}, colored = [], dots = null, state = null;

  function tube(g, pts, key, r = 0.028, flow = false, radial = 7) {
    const c = pts instanceof T.CatmullRomCurve3 ? pts : new T.CatmullRomCurve3(pts, false, 'centripetal');
    const color = COLORS[key] || key;
    wires.push({ key, a: c.points[0].toArray(), b: c.points.at(-1).toArray() });
    const m = new T.Mesh(new T.TubeGeometry(c, Math.max(12, Math.min(70, Math.round(c.getLength() * 9))), r, radial), mat(color, { roughness: 0.55 }));
    m.castShadow = true; m.userData.s = cur; g.add(m);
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
    if (Object.keys(lines).length > 1) { // flat braces and the through bolt
      for (const s of [-1, 1]) bar3(g, V(s * 0.85, 10.3, z + 0.27), V(0, 9.8, z + 0.24), 0.018, STEEL, { m: METAL });
      bar3(g, V(0, 10.35, z + 0.1), V(0, 10.35, z + 0.32), 0.03, STEEL, { m: METAL });
    }
    for (const k in lines) {
      const one = lines[k] === 0, y = one ? 11 : 10.42, Z = z + (one ? 0 : 0.2);
      insulator(g, lines[k], y, Z); ring(g, 0.05, 0.008, '#c9cdd1', lines[k], y + 0.3, Z, [Math.PI / 2, 0, 0]); // tie wire
    }
  }

  function build(s, how) {
    if (job) { scene.remove(job); job.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); }
    job = new T.Group(); scene.add(job);
    flows = []; anchors = {}; colored = []; wires = []; terms = []; grow = []; pops = []; stops = []; steps = []; tubesF = []; cur = 0; asm = null; falls = []; open = false; ang = 0; delay = -1; state = s;
    born = calm || !how ? -1e9 : how === 'pots' ? performance.now() - 5000 : performance.now();
    popBorn = calm || !how ? -1e9 : performance.now();
    const { cfg, mount, kva } = s, B = bank(s), g = job, pad = mount === 'pad';
    AT = pad ? { arm: 1, unit: 2, gnd: 3, cut: 4, bond: 3, lv: 5, hv: 6 } : { arm: 1, gnd: 2, unit: 3, cut: 4, bond: 5, lv: 6, hv: 7 };
    const solo = B.sys === 'wye' && B.pots.length === 1; st = B;
    const lines = solo ? { A: 0 } : { A: -1.25, B: 0.5, C: 1.25 };
    const lineY = solo ? 11.32 : 10.74, lineZ = solo ? 0 : 0.2;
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
    cur = AT.arm; add(g, box(0.05, 1.25, 0.09), STEEL, 0.24, 5.93, 0.1, { m: METAL });
    for (const y of [5.4, 6.46]) bar3(g, V(0.18, y, 0.1), V(0.3, y, 0.1), 0.022, '#c9cdd1');
    cur = AT.gnd;
    if (B.sys === 'wye') for (const [a, b] of [[-17, 0], [0, 17]]) tube(g, sag(rackX, NY, a, b, 0.45, 0.1), 'N', 0.022);
    // Ground lead and rod
    tube(g, [V(rackX, NY, 0.1), V(0.28, 5.2, 0.2), V(0.24, 3, 0.18), V(0.29, 0.5, 0.2), V(0.32, 0.02, 0.22)], 'G', 0.018);
    anchors.G = V(0.25, 2.95, 0.22);
    add(g, box(0.09, 2.1, 0.05), '#8a8577', 0.27, 1.5, 0.215); // moulding over the ground wire within reach
    add(g, cyl(0.02, 0.02, 0.4, 10), COPPER, 0.33, 0.2, 0.24, { m: METAL }); add(g, box(0.07, 0.05, 0.06), BRONZE, 0.32, 0.3, 0.24, { m: METAL });
    // The buried part, drawn through the soil only when grounding is being shown
    rodX = new T.Group(); rodX.visible = false; g.add(rodX);
    const seen = new T.MeshBasicMaterial({ color: '#f0a35e', transparent: true, opacity: 0.8, depthTest: false }), buried = add(rodX, cyl(0.028, 0.02, 2.4, 10), seen, 0.33, -1.2, 0.24, { flat: 1 }); buried.renderOrder = 5;
    cur = 0;

    const secKeys = B.deliver, hot = secKeys.filter(k => k !== 'N');
    building(g, cfg.building);
    if (pad) padmount(g, lines, lineY, lineZ, kva, hot);
    else poleBank(g, cfg, B, lines, lineY, lineZ, kva, hot, secKeys, rackX, NY);

    join(g, new Set([...grow.map(w => w.m), ...colored.map(c => c[0])]));
    // Flow dots, one instanced mesh for everything
    dots = new T.InstancedMesh(new T.SphereGeometry(1, 10, 8), new T.MeshBasicMaterial({ color: '#ffe680' }), 260);
    dots.instanceMatrix.setUsage(T.DynamicDrawUsage); dots.frustumCulled = false; g.add(dots);
    let n = 0;
    for (const f of flows) { f.n = Math.max(1, Math.round(f.len / 0.95)); f.at0 = n; n += f.n; }
    dots.count = Math.min(260, n);
    stopTags = null; applyLook(); makeTags(); moveDots(performance.now()); buildUp(performance.now());
  }

  // Hinged fuse cutout. Line side on top, load side at the bottom, tube swings out and hangs when the fuse blows.
  const PIVOT = [8.85, 0.66];
  function cutout(g, x, key, lx, lineY, lineZ, to, along = 0) {
    wires.push({ key: 'fuse', a: [x, 9.44, 0.42], b: [x, 8.76, 0.42] });
    delay = 0.1; cur = AT.cut;
    const metal = { m: METAL };
    add(g, box(0.08, 0.05, 0.14), STEEL, x, 9.1, 0.34, metal); bar3(g, V(x, 9.1, 0.16), V(x, 9.1, 0.32), 0.02, '#c9cdd1'); // bracket and carriage bolt
    add(g, cyl(0.036, 0.036, 0.62, 14), PORCELAIN, x, 9.1, 0.42);
    for (const y of [8.88, 8.95, 9.02, 9.18, 9.25, 9.32]) add(g, cyl(0.045, 0.078, 0.036, 16), PORCELAIN, x, y, 0.42);
    add(g, cyl(0.05, 0.05, 0.07, 14), STEEL, x, 9.1, 0.42, metal);
    for (const y of [8.79, 9.41]) { add(g, box(0.05, 0.03, 0.26), BRONZE, x, y, 0.54, metal); add(g, box(0.06, 0.06, 0.05), '#c9cdd1', x, y + (y > 9 ? 0.03 : -0.03), 0.42, metal); }
    add(g, box(0.11, 0.015, 0.17), '#c9cdd1', x, 9.475, 0.63, { m: METAL, r: [0.12, 0, 0] }); add(g, box(0.03, 0.06, 0.03), STEEL, x, 9.445, 0.58, metal); // sleet hood
    for (const s of [-1, 1]) { // loadbreak hooks above, hinge yoke below
      bar3(g, V(x + s * 0.03, 9.41, 0.6), V(x + s * 0.075, 9.41, 0.72), 0.009, '#c9cdd1', metal); bar3(g, V(x + s * 0.075, 9.41, 0.72), V(x + s * 0.075, 9.46, 0.74), 0.009, '#c9cdd1', metal);
      add(g, box(0.014, 0.09, 0.09), BRONZE, x + s * 0.045, 8.82, 0.66, metal);
    }
    bar3(g, V(x - 0.07, PIVOT[0], PIVOT[1]), V(x + 0.07, PIVOT[0], PIVOT[1]), 0.014, STEEL, metal);
    const f = new T.Group(); f.position.set(x, ...PIVOT); g.add(f); tubesF.push(f);
    add(f, cyl(0.023, 0.023, 0.5, 14), '#cdb992', 0, 0.27, 0); add(f, cyl(0.032, 0.032, 0.07, 14), BRONZE, 0, 0.03, 0, metal); add(f, cyl(0.031, 0.031, 0.08, 14), BRONZE, 0, 0.5, 0, metal);
    add(f, cyl(0.025, 0.029, 0.035, 14), '#c9cdd1', 0, 0.555, 0, metal); ring(f, 0.03, 0.007, BRONZE, 0, 0.5, 0.06, [0, Math.PI / 2, 0]);
    bar3(f, V(0, 0, 0), V(0.012, -0.07, 0.012), 0.006, COPPER, metal); // fuse link tail
    // Stirrup and hot-line clamp hang off the line, clear of the insulator.
    cur = AT.hv; const cz = lineZ + 0.45 + along, t = (cz - lineZ) / 17, cy = lineY - 3 * t * (1 - t);
    for (const s of [-1, 1]) { add(g, box(0.05, 0.07, 0.05), '#c9cdd1', lx, cy, cz + s * 0.1, metal); bar3(g, V(lx, cy, cz + s * 0.1), V(lx, cy - 0.13, cz + s * 0.07), 0.011, COPPER, metal); }
    bar3(g, V(lx, cy - 0.13, cz - 0.07), V(lx, cy - 0.13, cz + 0.07), 0.013, COPPER, metal);
    add(g, box(0.06, 0.1, 0.05), BRONZE, lx, cy - 0.16, cz, metal); ring(g, 0.022, 0.007, BRONZE, lx, cy - 0.26, cz, [0, 0, 0]); bar3(g, V(lx, cy - 0.2, cz), V(lx, cy - 0.24, cz), 0.009, BRONZE, metal);
    const tap = V(lx + 0.03, cy - 0.17, cz); wires.push({ key: 'clamp', a: [lx, lineY, lineZ], b: tap.toArray() });
    tube(g, [tap, V(lx * 0.75 + x * 0.25 + 0.05, cy - 0.45, 0.56), V(x, 9.72, 0.44), V(x, 9.44, 0.42)], key, 0.018, true);
    tube(g, [V(x, 8.76, 0.42), ...to], key, 0.018, true);
    return { tap: V(lx, cy - 0.13, cz), clamp: V(lx, cy - 0.19, cz), line: V(lx, cy, cz + 0.1) };
  }
  const cutoutParts = x => [['Line terminal, top', V(x, 9.44, 0.42)], ['Hood and upper contact', V(x, 9.45, 0.64)], ['Pull ring', V(x, 9.35, 0.73)], ['Fuse tube, link inside', V(x, 9.12, 0.68)], ['Porcelain insulator', V(x - 0.06, 9.25, 0.42)], ['Mounting bracket', V(x, 9.1, 0.33)], ['Hinge', V(x, 8.85, 0.68)], ['Load terminal, bottom', V(x, 8.76, 0.42)]];

  // foot: where the mounting strap ends
  function arrester(g, x, y, z, foot) {
    add(g, cyl(0.035, 0.035, 0.36, 12), '#55565e', x, y - 0.17, z);
    for (let i = 0; i < 6; i++) add(g, cyl(0.045, i % 2 ? 0.062 : 0.078, 0.022, 16), '#6a6c76', x, y - 0.03 - i * 0.056, z);
    add(g, cyl(0.016, 0.016, 0.06, 10), '#c9cdd1', x, y + 0.02, z, { m: METAL });
    bar3(g, V(x, y - 0.345, z), foot, 0.016, STEEL, { m: METAL });
    add(g, cyl(0.026, 0.022, 0.05, 12), '#d2682f', x, y - 0.38, z); // ground lead disconnector
  }

  function poleBank(g, cfg, B, lines, lineY, lineZ, kva, hot, secKeys, rackX, NY) {
    const wind = B.pots, n = wind.length, k = Math.min(1.42, Math.max(0.82, Math.cbrt(kva / 50)));
    const R = 0.38 * k, H = 1.05 * k, top = 8, spread = R + 0.62;
    const spots = n === 1 ? [[0, 0.24 + R]] : n === 2 ? [[-spread * 0.72, 0.2 + R * 0.7], [spread * 0.72, 0.2 + R * 0.7]]
      : [[-spread, 0.1], [0, 0.34 + R], [spread, 0.1]];
    cur = AT.arm; add(g, box(2 * spread, 0.1, 0.1), STEEL, 0, 9.1, 0.24, { m: METAL });
    for (const s of [-1, 1]) bar3(g, V(s * spread * 0.7, 9.06, 0.27), V(0, 8.62, 0.24), 0.016, STEEL, { m: METAL });
    if (n > 1) for (const y of [top - 0.2, top - H + 0.2]) add(g, box(2 * spread * (n === 2 ? 0.72 : 1), 0.08, 0.08), '#6f747b', 0, y, 0.18);

    const rack = {}; hot.forEach((key, i) => { rack[key] = V(rackX, NY - 0.3 * (i + 1), 0.1); }); rack.N = V(rackX, NY, 0.1);
    const spools = secKeys.includes('N') ? secKeys : [...hot, 'N'];
    spools.forEach(key => { // clevis, spool and the connector where the pot leads meet the service wire
      const y = rack[key].y; cur = AT.arm;
      add(g, cyl(0.05, 0.05, 0.1, 14), '#e7e2d6', 0.36, y, 0.1); ring(g, 0.05, 0.012, '#d0cabd', 0.36, y, 0.1, [Math.PI / 2, 0, 0]);
      for (const s of [-1, 1]) add(g, box(0.17, 0.012, 0.05), STEEL, 0.32, y + s * 0.062, 0.1, { m: METAL });
      bar3(g, V(0.36, y - 0.09, 0.1), V(0.36, y + 0.09, 0.1), 0.011, '#c9cdd1');
      cur = key === 'N' ? AT.gnd : AT.lv; add(g, box(0.09, 0.055, 0.06), '#c9cdd1', rackX + 0.02, y, 0.11, { m: METAL });
    });

    const high = [], live = k => 'ABC'.includes(k), arr = []; let clampAt; // every high-side terminal, and where arresters stand
    const place = (i, k) => (B.sys === 'wye' ? spots[i][0] : n === 3 ? spots[i][0] : n === 2 ? [spots[0][0], 0, spots[1][0]][k] : [-0.34, 0.34][k]);
    const hy = top + 0.09 * k, hb = B.two ? R * 0.42 : 0, metal = { m: METAL };
    wind.forEach((w, i) => {
      const [x, z] = spots[i], c = COLORS[w.h.find(live)];
      cur = AT.unit; const pop = new T.Group(), q = new T.Group(); pop.position.set(x, top, z); q.position.set(-x, -top, -z); pop.add(q); g.add(pop); pops.push({ g: pop, at: 0.25 + i * 0.13 });
      add(q, cyl(R, R, H, 28), '#aeb4b8', x, top - H / 2, z, { m: { metalness: 0.25, roughness: 0.55 } });
      add(q, cyl(R * 0.72, R * 1.04, 0.1 * k, 28), '#9aa0a5', x, top + 0.05 * k, z, { m: { metalness: 0.25 } });
      const band = add(q, cyl(R * 1.012, R * 1.012, 0.09, 28), c, x, top - H + 0.09, z); colored.push([band, c]);
      const s = R * 0.95, plate = (h, y, m) => { const p = new T.Mesh(new T.PlaneGeometry(s, h), m); p.position.set(x, y, z + R + 0.008); p.userData.s = cur; q.add(p); };
      plate(s * 0.58, top - H * 0.56, textMat([String(kva)], 128, 74, '#f7f5ee', '#1f1d2b', 52));
      plate(s * 0.26, top - H * 0.76, textMat([`${B.two && B.pri.id === '34.5' ? 'W' : B.pri.prefix} 000000 ${cfg.suffix}`], 256, 66, '#1f1d2b', '#f2c230', 40)); // company number pattern: prefix = high side, suffix = low side
      // Tank hardware: cover band, lifting lugs, hanger brackets, relief valve, ground pad
      ring(q, R * 1.03, 0.016, '#868c92', x, top - 0.01, z, [Math.PI / 2, 0, 0]); add(q, box(0.05, 0.05, 0.06), '#c9cdd1', x + R * 0.6, top - 0.01, z + R * 0.88, metal);
      for (const sx of [-1, 1]) { const a = x + sx * R * 0.95, b = z + R * 0.3; add(q, box(0.035, 0.12, 0.06), '#868c92', a, top - 0.17, b, { m: METAL, r: [0, sx * 1.2, 0] }); ring(q, 0.028, 0.011, '#868c92', a + sx * 0.02, top - 0.12, b + 0.01, [0, sx * 1.2, 0]); }
      const side = Math.sign(x), hv = side ? V(-side, 0, 0) : V(0, 0, -1);
      for (const y of [top - 0.2, top - H + 0.2]) add(q, box(0.13, 0.15, 0.13), STEEL, x + hv.x * (R + 0.03), y, z + hv.z * (R + 0.03), metal);
      const relief = V(x, top - 0.09, z + R + 0.03); bar3(q, relief.clone().add(V(0, 0, -0.04)), relief, 0.02, BRONZE, metal); ring(q, 0.018, 0.005, '#c9cdd1', relief.x, relief.y - 0.022, relief.z + 0.01, [0, 0, 0]);
      const pad = V(x + R * 0.98, top - 0.12, z); add(q, box(0.05, 0.06, 0.06), BRONZE, pad.x + 0.01, pad.y, pad.z, metal);
      // H1 is on the left seen from the low side. A one-bushing pot has its H2 end on the tank.
      const h1 = V(x - hb, hy + 0.36, z), h2 = B.two ? V(x + hb, hy + 0.36, z) : V(x + R, top - 0.12, z);
      insulator(q, x - hb, hy, z, 0.34, '#d8d3c8'); if (B.two) insulator(q, x + hb, hy, z, 0.34, '#d8d3c8');
      for (const h of B.two ? [h1, h2] : [h1]) { add(q, cyl(0.014, 0.014, 0.1, 10), '#c9cdd1', h.x, h.y - 0.02, h.z, metal); add(q, box(0.05, 0.035, 0.035), BRONZE, h.x, h.y, h.z, metal); }
      terms.push({ n: `H1.${i}`, p: h1.toArray() }, { n: `H2.${i}`, p: h2.toArray() });
      [h1, h2].forEach((p, j) => high.push({ i, j, k: w.h[j], p, q }));
      w.h.forEach((k2, j) => { // neutral end of the winding, when it has its own bushing
        if (k2 !== 'N' || !B.two) return; cur = AT.bond;
        tube(g, j ? [h2, V(x + R * 1.18, top + 0.22, z), V(x + R * 1.15, top - 0.35, z - 0.06), V(x * 0.6 + 0.34, 7.1, 0.26), rack.N] : [h1, V(x - R * 1.18, top + 0.22, z), V(x - R * 1.15, top - H * 0.6, z), V(x - R * 0.6, top - H - 0.14, z), V(x * 0.4 + 0.2, 6.75, 0.4), rack.N], 'N', 0.016);
      });

      delay = 0.75 + i * 0.15;
      // Low-side bushings around the front of the tank, in nameplate order
      const by = top - 0.2 * k, bz = z + R + 0.05, names = order(B), ang = names.length === 4 ? [-0.95, -0.33, 0.33, 0.95] : [-0.62, 0, 0.62], at = {};
      names.forEach((t, j) => {
        const d = V(Math.sin(ang[j]), 0, Math.cos(ang[j])), on = r => V(x + d.x * r, by, z + d.z * r), p = on(R + 0.12); at[t] = p;
        cur = AT.unit; bar3(q, on(R - 0.03), on(R + 0.1), 0.032, '#d8d3c8'); add(q, box(0.035, 0.06, 0.035), '#c9cdd1', p.x, by, p.z, metal);
        if (w.x[t]) { cur = AT.lv; add(q, cyl(0.026, 0.026, 0.07, 10), '#c9cdd1', p.x, by - 0.055, p.z + 0.015, metal); } // lug, only where something is connected
        terms.push({ n: `${t}.${i}`, p: p.toArray() });
      });
      const run = (t, i2) => {
        const from = at[t], key = w.x[t], to = rack[key], low = to.y - 0.2 - i2 * 0.05, n2 = key === 'N';
        cur = n2 ? AT.bond : AT.lv;
        tube(g, [from, V(from.x, by - 0.3, from.z + 0.05), ...(n2 ? [V(from.x * 0.6 + 0.12, NY + 0.35, Math.max(0.4, bz * 0.7))] : [V(from.x * 0.75 + rackX * 0.25, Math.min(by - H * 0.95, low + 0.55), Math.max(0.42, from.z * 0.75)), V(rackX + 0.03, low + 0.05, 0.3)]), to], key, n2 ? 0.02 : 0.023, !n2);
      };
      const link = (s1, s2, key) => { cur = AT.lv; const a = at[s1], b = at[s2]; tube(g, [a, a.clone().lerp(b, 0.5).add(V(0, -0.02, 0.06)), b], key, 0.021); };
      if (B.four) { if (w.x.X3 === 'join') link('X3', 'X2', COPPER); else { link('X1', 'X3', w.x.X1); link('X2', 'X4', 'N'); } run('X1', i); run('X4', i + 1); }
      else { run('X1', i); run('X3', i + 1); if (w.x.X2) run('X2', i); }
      stops.push({ t: `Pot ${i + 1}: high side`, pot: i, d: highText(B, w), look: V(x, top + 0.42, z), from: V(0.7, 0.75, 2.7), terms: { H1: h1, H2: h2 } });
      stops.push({ t: `Pot ${i + 1}: low side`, pot: i, d: lowText(B, w), look: V(x, by - 0.28, bz), from: V(0.2, 0.5, 2.15), terms: { ...at } });
      cur = AT.bond; // tank ground. On a one-bushing pot this is also the neutral end of the winding.
      tube(g, [V(x + R, top - 0.12, z), V(x * 0.6 + 0.3, 7.2, 0.24), rack.N], B.two ? 'G' : 'N', 0.015);
    });

    // Feeds. On a wye line each pot has its own cutout. On a delta line each phase has one, and jumpers carry it to the next pot.
    const feeds = B.sys === 'wye' ? high.filter(h => live(h.k)).map(h => ({ h, x: place(h.i) }))
      : [...new Set(high.map(h => h.k))].sort().map((key, j) => ({ h: high.find(h => h.k === key && h.i === j && !h.j) || high.find(h => h.k === key), x: place(j, j) }));
    const used = {};
    for (const { h, x } of feeds) {
      const dup = used[h.k] = (used[h.k] || 0) + 1, [, z] = spots[h.i], px = spots[h.i][0], sd = h.j ? 1 : -1;
      const c1 = cutout(g, x, h.k, lines[h.k], lineY, lineZ, [V(x, 8.64, 0.42), V(h.p.x, hy + 0.5, z * 0.8 + 0.08), h.p], (dup - 1) * 0.4); clampAt ??= c1;
      const ax = px + sd * (R + 0.1), az = z - (h.j ? 0.14 : 0), ex = px + sd * R * 0.97;
      cur = AT.cut; arrester(h.q, ax, top + 0.3, az, V(ex, top - 0.1, az)); cur = AT.hv; tube(g, [h.p, V(px + sd * R * 0.75, top + 0.62, az), V(ax, top + 0.32, az)], h.k, 0.013);
      cur = AT.bond; tube(g, [V(ax, top - 0.1, az), V(px + sd * (R + 0.08), top - 0.24, az + 0.02), V(px + sd * R * 0.98, top - 0.34, az)], 'G', 0.013); // arrester base to tank
      arr.push(V(ax, top + 0.12, az));
    }
    delay = 0.6;
    if (B.sys === 'delta') { // phase jumpers from pot to pot
      cur = AT.hv;
      for (const { h } of feeds) for (const o of high) if (o.k === h.k && o !== h) {
        const a = h.p, b = o.p, far = Math.abs(h.i - o.i) > 1, m = a.clone().lerp(b, 0.5);
        tube(g, far ? [a, V(a.x * 0.6, a.y + 0.16, -0.12), V(0, a.y + 0.16, -0.36), V(b.x * 0.6, b.y + 0.16, -0.12), b] : [a, m.add(V(0, 0.15, 0)), b], h.k, 0.018);
      }
    }
    // Star point: joins the H2 bushings to each other and to nothing else.
    const star = high.filter(h => h.k === 'star').map(h => h.p); cur = AT.bond;
    for (let i = 1; i < star.length; i++) tube(g, [star[i - 1], star[i - 1].clone().lerp(star[i], 0.5).add(V(0, 0.16, 0)), star[i]], '#7d6bb0', 0.022);
    if (B.ground) { cur = AT.bond; const a = rack[B.ground]; tube(g, [a, V(rackX + 0.14, a.y + 0.15, 0.2), rack.N], 'G', 0.018); }

    delay = 1.3; cur = AT.lv; serviceDrop(g, secKeys, rack, hot);
    const ps = [...new Set(feeds.map(f => f.h.k))], all = ps.length === 1 ? `phase ${ps[0]}` : `phases ${ps.slice(0, -1).join(', ')} and ${ps.at(-1)}`;
    const x0 = spots[0][0], z0 = spots[0][1], by0 = top - 0.2 * k;
    stops.unshift(
      { t: n === 1 ? 'From the line to the pot' : 'The bank from line to pots', d: `${ps.length === 1 && n === 1 ? 'One tap comes off phase A and passes through a fuse cutout to the pot.' : `Taps come off ${all}. Each passes through its own fuse cutout, then to a pot.${B.sys === 'delta' && n > 1 ? ' Jumpers between the high-side bushings carry each phase to the next pot.' : ''}`}${B.sys === 'wye' && n === 2 && !B.fault ? ` Phase ${[...'ABC'].find(k2 => !ps.includes(k2))} has no tap in this bank.` : ''}`, look: V(0, 9.2, 0.4), from: V(1.5, 0.6, 5.4), terms: {} },
      { t: 'Line tap', d: 'The stirrup takes the wear, so the clamp never bites the line itself. The clamp goes on and comes off with a hot stick.', look: clampAt.clamp, from: V(0.8, 0.1, 1.5), parts: [['Phase conductor', clampAt.line], ['Stirrup', clampAt.tap], ['Hot-line clamp', clampAt.clamp]] },
      { t: 'Fuse cutout', d: 'Line on top, load at the bottom. When the link melts, the tube drops and hangs open.', look: V(feeds[0].x, 9.12, 0.55), from: V(1.15, 0.3, 1.25), parts: cutoutParts(feeds[0].x), fuse: true },
      { t: 'Lightning arrester', d: 'It sits beside the bushing with short leads, because every bit of lead length adds surge voltage across the winding.', look: arr[0], from: V(-0.5, 0.3, 1.5), parts: [['Line lead, from H1', V(x0 - R - 0.1, top + 0.33, z0)], ['Arrester body', V(x0 - R - 0.1, top + 0.15, z0)], ['Strap to the tank', V(x0 - R - 0.03, top - 0.06, z0)], ['Disconnector', V(x0 - R - 0.1, top - 0.08, z0)], ['Ground lead', V(x0 - R - 0.07, top - 0.25, z0 + 0.02)]] },
      { t: 'Pot hardware', d: 'Lift by the lugs, never by the bushings. The big number is the kVA. In the company number, the first letter gives the high-side voltage and the last letter the low side.', look: V(x0, top - H * 0.32, z0), from: V(0.55, 0.45, 2.7), parts: [['Cover band', V(x0 + R * 0.6, top, z0 + R * 0.9)], ['Lifting lug', V(x0 - R * 0.98, top - 0.13, z0 + R * 0.32)], ['Pressure relief valve', V(x0, top - 0.09, z0 + R + 0.03)], ['Low-side bushing', V(x0 + R * 0.6, by0, z0 + R * 0.9)], ['Company number', V(x0, top - H * 0.76, z0 + R)], ['Tank ground pad', V(x0 + R, top - 0.12, z0)], [n === 1 ? 'Pole bracket' : 'Hanger bracket', n === 1 ? V(x0, top - H + 0.2, z0 - R) : V(x0 + R + 0.05, top - H + 0.2, z0 + 0.06)]] });
    if (star.length) stops.push({ t: 'Floating star point', d: 'The purple jumper joins the three H2 bushings to each other only. Follow it: it never reaches the neutral.', look: V(0, top + 0.62, 0.3), from: V(0.9, 1.5, 2.9), terms: { Star: star[1] } });
    stops.push({ t: 'Secondary rack', d: `From the top: neutral, then ${hot.map(k2 => k2.length === 2 ? `line ${k2[1]}` : `leg ${k2}`).join(', ')}. ${B.ground ? `${nodeName(B.ground)[0].toUpperCase() + nodeName(B.ground).slice(1)} is tied to the neutral and ground here.` : secKeys.includes('N') ? 'The neutral is tied to the ground wire here.' : 'The neutral stays on the pole. Only the two hot wires go to the house.'}`, look: V(rackX, NY - 0.45, 0.15), from: V(1.6, 0.5, 2.2), terms: Object.fromEntries([...hot, 'N'].map(k2 => [k2, rack[k2]])) });
    if (B.fault) stops.unshift({ t: `Wrong on purpose: ${B.fault.chip}`, d: B.fault.d, look: V(0, 7.9, 0.5), from: V(0.4, 0.7, 5), terms: {} });
    stops.push(groundStop(), meterStop(cfg));
    const bank = { look: V(0, 8.4, 0.4), from: V(1.6, 0.9, 6.4) };
    steps = [
      { t: 'Start: the bare pole', d: 'The line is already up. Nothing is tapped to it yet.', look: V(0, 8.6, 0.4), from: V(1.6, 0.8, 7) },
      { t: 'Bolt on the hardware', d: `Crossarm and braces for the cutouts, ${n > 1 ? 'bank brackets, ' : ''}and the secondary rack with its spools.`, look: V(0, 7.6, 0.4), from: V(1.6, 0.8, 6.4) },
      { t: 'Ground and neutral first', rod: true, d: B.sys === 'wye' ? 'Drive the rod, run the ground wire up the pole and join it to the system neutral.' : 'Drive the rod and run the ground wire up the pole to the rack neutral. This delta line has no neutral wire of its own.', look: V(0.2, 2.7, 0.2), from: V(3, 1.4, 11) },
      { t: n > 1 ? 'Hang the pots' : 'Hang the pot', d: 'Lift upright by the lugs and seat the brackets. Before lifting, check the nameplate: kVA, voltages, polarity, tap setting, and the inside link on a dual voltage pot.', ...bank },
      { t: 'Mount cutouts and lightning arresters', d: 'Leave every fuse tube hanging open. The bank stays dead until the last step.', look: V(0, 8.8, 0.4), from: V(1.6, 0.8, 5) },
      { t: 'Bond the grounds', d: `Tanks and arrester bases go to ground. ${star.length ? 'The purple star jumper joins the H2 bushings and stays off ground.' : B.sys === 'wye' ? 'The H2 ends go to the neutral.' : ''} ${B.ground ? `${nodeName(B.ground)[0].toUpperCase() + nodeName(B.ground).slice(1)} is grounded at the rack.` : ''} ${!B.four && wind.some(w => !w.x.X2) ? 'Take the X2 strap off every pot whose X2 is left open.' : ''}`.replace(/ +/g, ' ').trim(), look: V(0, 7.6, 0.4), from: V(1.7, 1, 5.4) },
      { t: 'Connect the low side', d: `${B.four ? (cfg.link === 'par' ? 'Join X1 to X3 and X2 to X4 on each pot. ' : 'Join X3 to X2 on each pot, clear of the tank. ') : ''}Pot leads go to the rack, then the service drop.`, look: V(1, 6.9, 0.6), from: V(2.4, 1, 7) },
      { t: 'Connect the high side', d: 'Cutout to H1, arrester lead, then the tap to the line. The high side is always the last to be connected.', look: V(0, 9.2, 0.4), from: V(1.6, 0.6, 5.4) },
      { t: 'Close the fuses and test', d: `Close each tube with a hot stick. With the customer main switch open, check every voltage${n > 1 ? ' and the phase sequence' : ''} there first.${cfg.type === 'cdelta' ? ' Crews first leave one corner of the delta open and close it only if the gap reads near zero. One pot with reversed polarity makes it read 480 V.' : ''}`, ...bank },
    ];
  }
  const groundStop = () => ({ t: 'Grounding', rod: true, d: 'One wire ties the neutral, tank and arresters to a rod driven into the soil. Moulding covers the wire where people can reach.', look: V(0.28, 0.95, 0.2), from: V(2.4, 1.3, 6.4), parts: [['Ground wire', V(0.25, 2.75, 0.2)], ['Moulding', V(0.27, 1.6, 0.24)], ['Rod clamp', V(0.32, 0.3, 0.26)], ['Ground rod, buried', V(0.33, -0.55, 0.24)]] });
  const meterStop = cfg => ({ t: 'Meter and panel', d: `Service is metered on the low side at ${cfg.type === 'wye' ? `${cfg.ll}/${cfg.ln}` : cfg.ll} V, then feeds the main panel. The panel has its own ground wire and rod.`, look: V(6.9, 1.3, 2.75), from: V(0.4, 0.5, 4), terms: {} });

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
    tube(g, [V(x + 1.1, 1.12, z), V(x + 1.1, 0.6, z + 0.02), V(x + 1.12, 0.16, z + 0.08)], 'G', 0.014); // service ground
    add(g, cyl(0.02, 0.02, 0.26, 10), COPPER, x + 1.13, 0.1, z + 0.09, { m: METAL }); add(g, box(0.06, 0.04, 0.05), BRONZE, x + 1.13, 0.17, z + 0.09, { m: METAL });
    const pts = mast ? [V(x, 4.9, z + 0.09), V(x, 1.7, z + 0.17)] : [V(x, 0.1, z + 0.09), V(x, 1.5, z + 0.17)];
    const run = (p) => { const c = new T.CatmullRomCurve3(p); flows.push({ pts: c.getSpacedPoints(80), len: c.getLength(), r: 0.045, ph: 0, at: 1.9 }); };
    run(pts); run([V(x, 1.65, z + 0.17), V(x + 0.8, 1.65, z + 0.13)]);
    add(g, cyl(0.03, 0.03, 0.6, 8), '#8d939b', x + 0.4, 1.6, z, { r: [0, 0, Math.PI / 2] });
  }

  function padmount(g, lines, lineY, lineZ, kva, hot) {
    const k = Math.min(1.35, Math.max(0.8, Math.pow(kva / 500, 0.22)));
    const X = 3.1, Z = 2.1, w = 1.9 * k, h = 1.45 * k, d = 1.25 * k, f = Z + d / 2;
    cur = AT.arm; add(g, box(w + 0.5, 0.16, d + 0.5), '#b5afa5', X, 0.08, Z); cur = AT.unit;
    add(g, box(w, h, d), '#4d6b4f', X, 0.16 + h / 2, Z);
    add(g, box(w + 0.06, 0.07, d + 0.1), '#415c44', X, 0.19 + h, Z);
    for (let i = 0; i < 7; i++) add(g, box(0.05, h * 0.7, 0.16), '#415c44', X - w * 0.38 + i * w * 0.127, 0.2 + h / 2, Z - d / 2 - 0.08);
    // Open front: left compartment is high voltage, right is low voltage
    add(g, box(w * 0.94, h * 0.86, 0.02), '#2c3a30', X, 0.16 + h / 2, f + 0.005);
    add(g, box(0.04, h * 0.86, 0.1), '#4d6b4f', X - w * 0.08, 0.16 + h / 2, f + 0.05);
    for (const s of [-1, 1]) add(g, box(0.05, h * 0.92, w * 0.46), '#4d6b4f', X + s * (w / 2 + 0.02), 0.16 + h / 2, f + w * 0.23);
    const plate = new T.Mesh(new T.PlaneGeometry(0.5, 0.2), textMat([`${kva} kVA`], 256, 102, '#f7f5ee', '#1f1d2b', 58)); plate.position.set(X + w * 0.2, 0.16 + h * 0.86, f + 0.03); g.add(plate);

    // Cabinet fittings
    const metal = { m: METAL }, hx = X - w * 0.27, base = 0.16;
    const sign = new T.Mesh(new T.PlaneGeometry(0.42, 0.2), textMat(['DANGER', 'HIGH VOLTAGE'], 256, 122, '#f7f5ee', '#b3261e', 38)); sign.position.set(hx - 0.06, base + h * 0.88, f + 0.03); sign.userData.s = cur; g.add(sign); plate.userData.s = cur;
    for (let i = 0; i < 3; i++) { // bayonet fuses above, parking stands beside the bushings
      const a = X - w * 0.4 + i * w * 0.12; bar3(g, V(a, base + h * 0.72, f), V(a, base + h * 0.755, f + 0.13), 0.026, '#d8d3c8'); ring(g, 0.024, 0.007, BRONZE, a, base + h * 0.755, f + 0.16, [0, Math.PI / 2, 0]);
      add(g, box(0.05, 0.03, 0.07), STEEL, a + w * 0.055, base + h * 0.42, f + 0.04, metal);
    }
    add(g, box(w * 0.36, 0.035, 0.03), COPPER, hx, base + h * 0.14, f + 0.04, metal); // ground bar
    add(g, cyl(0.05, 0.05, 0.03, 20), '#f7f5ee', X + w * 0.42, base + h * 0.82, f + 0.03, { r: [Math.PI / 2, 0, 0] }); bar3(g, V(X + w * 0.42, base + h * 0.82, f + 0.05), V(X + w * 0.42 + 0.025, base + h * 0.82 + 0.025, f + 0.05), 0.005, '#b3261e');
    bar3(g, V(X + w * 0.44, base + h * 0.13, f), V(X + w * 0.44, base + h * 0.13, f + 0.1), 0.028, BRONZE, metal); // drain valve
    cur = AT.arm;
    // Line taps, cutouts, then riser down the pole and underground
    add(g, box(2, 0.1, 0.1), '#6f747b', 0, 9.1, 0.24);
    add(g, cyl(0.09, 0.09, 7.6, 14), '#d2682f', 0.3, 3.9, 0.12);
    for (const y of [1.2, 3.4, 5.4, 7.2]) ring(g, 0.1, 0.014, STEEL, 0.3, y, 0.12, [Math.PI / 2, 0, 0]); // pipe straps
    const hvTerms = {}; let clampAt;
    Object.keys(lines).forEach((key, i) => {
      const cx = -0.85 + i * 0.85;
      const c1 = cutout(g, cx, key, lines[key], lineY, lineZ, [V(cx * 0.6 + 0.1, 8.35, 0.5), V(0.3, 7.75, 0.14 + i * 0.02)]); if (!i) clampAt = c1;
      // Line-side arrester ahead of the fuse, as in the MERALCO single-line diagram
      cur = AT.cut; arrester(g, cx - 0.24, 9.36, 0.46, V(cx - 0.24, 9.08, 0.28)); cur = AT.hv; tube(g, [V(cx, 9.44, 0.42), V(cx - 0.12, 9.54, 0.44), V(cx - 0.24, 9.4, 0.46)], key, 0.013);
      cur = AT.gnd; tube(g, [V(cx - 0.24, 8.96, 0.46), V(cx * 0.6 - 0.1, 8.5, 0.4), V(0.26, 7.6, 0.24), V(0.42, 6.42, 0.1)], 'G', 0.012);
      cur = AT.hv; const ex = X - w * 0.4 + i * w * 0.12, off = i * 0.13;
      tube(g, [V(0.36, 0.3, 0.2), V(0.5, 0.05, 0.6 + off), V(1.2, 0.045, f + 0.9 + off), V(ex, 0.05, f + 0.75), V(ex, 0.3, f + 0.24), V(ex, 0.16 + h * 0.52, f + 0.13)], key, 0.028, true);
      hvTerms[key] = V(ex, 0.16 + h * 0.52, f + 0.18);
      add(g, cyl(0.055, 0.045, 0.2, 14), '#26262e', ex, 0.16 + h * 0.52, f + 0.1, { r: [Math.PI / 2, 0, 0] }); // elbow: bushing end, cable end, pulling eye
      add(g, cyl(0.052, 0.036, 0.24, 14), '#26262e', ex, 0.16 + h * 0.52 - 0.1, f + 0.15); ring(g, 0.03, 0.009, '#c9cdd1', ex, 0.16 + h * 0.52, f + 0.22, [0, Math.PI / 2, 0]);
    });
    delay = 1; cur = AT.gnd;
    // System neutral follows the primary cables and bonds the tank and the low-side neutral
    const nx = X + w * hot.length * 0.135, ny = 0.16 + h * (0.62 - (hot.length % 2) * 0.12);
    tube(g, [V(0.42, 6.42, 0.1), V(0.46, 3, 0.3), V(0.46, 0.25, 0.34), V(0.6, 0.05, 1), V(1.3, 0.045, f + 1.35), V(X - w * 0.1, 0.05, f + 1.15), V(X - w * 0.1, 0.24, f + 0.2), V(X + w * 0.1, 0.24, f + 0.1), V(nx, 0.3, f + 0.1), V(nx, ny, f + 0.13)], 'N', 0.024);
    [...hot, 'N'].forEach((key, i) => {
      const lx = X + w * (0.0 + i * 0.135), y = 0.16 + h * (0.62 - (i % 2) * 0.12), off = i * 0.1;
      cur = AT.unit; add(g, box(0.07, 0.16, 0.12), '#c08a4a', lx, y, f + 0.07, { m: { metalness: 0.5 } });
      cur = AT.lv; for (const dy of [-0.03, 0.04]) add(g, cyl(0.014, 0.014, 0.03, 6), '#c9cdd1', lx, y + dy, f + 0.14, { m: METAL, r: [Math.PI / 2, 0, 0] });
      tube(g, [V(lx, y, f + 0.13), V(lx, 0.35, f + 0.2), V(lx + 0.05, 0.05, f + 0.45 + off), V(5.4, 0.045, f + 0.75 + off), V(6.35 + off * 0.4, 0.05, 3.15), V(6.3 + off * 0.35, 0.5, 2.88)], key, 0.03, key !== 'N');
      anchors[key] = V(lx, y + 0.02, f + 0.16);
    });
    const span = [...hot, 'N']; // spread tags sideways so they do not overlap
    span.forEach(key => { anchors[key].y -= h * 0.2; anchors[key].z += 0.03; });
    cur = 0; entrance(g, V(6.35, 4.95, 2.75), false);
    stops.push(
      { t: 'Line taps, arresters and fuses', d: 'Each phase has a surge arrester ahead of its fuse cutout, then enters the riser.', look: V(0, 9.3, 0.4), from: V(1.4, 0.5, 4.6), terms: {} },
      { t: 'Line tap', d: 'The stirrup takes the wear, so the clamp never bites the line itself. The clamp goes on and comes off with a hot stick.', look: clampAt.clamp, from: V(0.8, 0.1, 1.5), parts: [['Phase conductor', clampAt.line], ['Stirrup', clampAt.tap], ['Hot-line clamp', clampAt.clamp]] },
      { t: 'Fuse cutout', d: 'Line on top, load at the bottom. When the link melts, the tube drops and hangs open.', look: V(-0.85, 9.12, 0.55), from: V(1.15, 0.3, 1.25), parts: cutoutParts(-0.85), fuse: true },
      { t: 'Lightning arrester', d: 'It taps the line ahead of the fuse, so it protects the cable and the transformer without blowing the link.', look: V(-1.09, 9.2, 0.46), from: V(-0.7, 0.3, 1.5), parts: [['Line lead', V(-1.09, 9.4, 0.46)], ['Arrester body', V(-1.09, 9.22, 0.46)], ['Strap to the crossarm', V(-1.09, 9.05, 0.33)], ['Disconnector', V(-1.09, 8.98, 0.46)], ['Ground lead', V(-1, 8.8, 0.44)]] },
      { t: 'Cable riser', d: 'Three primary cables and the neutral come down the pole and go underground to the padmount.', look: V(0.4, 1.2, 0.8), from: V(2.4, 1.6, 4.4), terms: {} },
      { t: 'High-voltage side', d: 'Phases A, B and C plug in on the left through insulated elbows, so no live metal is exposed.', look: V(X - w * 0.27, 0.16 + h * 0.5, f), from: V(0.1, 0.5, 2.5), parts: [['Primary bushings and elbows', hvTerms.B], ['Pulling eye, for a hot stick', V(X - w * 0.4, 0.16 + h * 0.52, f + 0.22)], ['Bayonet fuses', V(X - w * 0.28, base + h * 0.755, f + 0.13)], ['Parking stand', V(X - w * 0.105, base + h * 0.42, f + 0.06)], ['Ground bar', V(hx, base + h * 0.14, f + 0.05)]] },
      { t: 'Low-voltage side', d: 'Legs a, b and c and the neutral leave from the right. The neutral bar is bonded to the tank and to ground.', look: V(X + w * 0.22, 0.16 + h * 0.5, f), from: V(0.2, 0.5, 2.5), terms: Object.fromEntries([...hot, 'N'].map((key, i) => [key, V(X + w * i * 0.135, 0.16 + h * (0.62 - (i % 2) * 0.12), f + 0.13)])) },
      { t: 'Unit fittings', d: 'The gauge and drain valve let crews check and service the oil without opening the tank.', look: V(X + w * 0.3, base + h * 0.5, f), from: V(0.5, 0.4, 2.9), parts: [['Rating plate', V(X + w * 0.2, base + h * 0.86, f + 0.04)], ['Gauge', V(X + w * 0.42, base + h * 0.82, f + 0.05)], ['Drain valve', V(X + w * 0.44, base + h * 0.13, f + 0.08)]] },
      groundStop(), meterStop(state.cfg));
    const riser = { look: V(0, 9, 0.4), from: V(1.6, 0.6, 5.4) }, unit = { look: V(X, 0.9, f), from: V(0.8, 1.3, 4.6) };
    steps = [
      { t: 'Start: the bare pole', d: 'The line is already up. Nothing is tapped to it yet.', look: V(1.4, 5.4, 0.8), from: V(4, 2, 14) },
      { t: 'Pour the pad, fix the riser', d: 'Concrete pad with buried conduit, a riser pipe strapped to the pole and a crossarm for the cutouts.', look: V(1.4, 4.6, 0.8), from: V(3.6, 2, 13) },
      { t: 'Set the transformer', d: 'Lower it onto the pad with the two compartments facing the working side. Check the plate before connecting.', ...unit },
      { t: 'Ground and neutral first', rod: true, d: 'Ground rod, ground wire and system neutral go in and are bonded to the tank.', look: V(1.4, 2.6, 0.8), from: V(2.6, 2, 9.5) },
      { t: 'Mount cutouts and lightning arresters', d: 'Leave every fuse tube hanging open. The unit stays dead until the last step.', ...riser },
      { t: 'Connect the low side', d: 'Bolt the low-voltage cables to the spades on the right, matching the phase marks.', ...unit },
      { t: 'Connect the high side', d: 'Taps, riser cables and elbows. The high side is always the last to be connected.', look: V(1.4, 4.6, 0.8), from: V(3.6, 2, 13) },
      { t: 'Close the fuses and test', d: 'Close each tube with a hot stick. With the customer main switch open, check every voltage and the phase sequence there first.', ...riser },
    ];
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
    sticks.forEach((s, i) => { const a = anchors[p[i]]; s.visible = !!a && stop < 0; if (a) { s.position.copy(a); s.rotation.set(0.35, 0, i ? -0.5 : 0.5); } });
    dirty = true;
  }

  let asm = null, falls = [], fallAt = 0, open = false, ang = 0; // assembly step shown, parts dropping in, fuse tubes
  let termEls = {};
  function showTerms() {
    for (const k in termEls) termEls[k].remove(); termEls = {};
    for (const k in stopTags || {}) { const e = document.createElement('span'); e.className = 'term'; e.textContent = k; e.setAttribute('aria-hidden', 'true'); tagLayer.append(e); termEls[k] = e; }
    dirty = true;
  }
  let labelsOn = true, moved = true;
  let flowOn = true, field = false, dirty = true, phase = 0;
  function applyLook() { for (const [m, c] of colored) m.material = mat(field ? GREY : c, { roughness: 0.55 }); if (dots) dots.visible = flowOn && !open; dirty = true; }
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
    building_up = age < 3 || pAge < 1.5; dirty = moved = true;
  }

  // ---------- camera ----------
  let anim = null, view = 'whole', stop = -1, stopTags = null;
  function setView(name, instant) {
    view = name; stop = -1; stopTags = null; showTerms(); setProbes(probes); if (rodX) rodX.visible = false; if (asm !== null) showStep(null);
    const v = (state?.mount === 'pad' && { whole: PAD_WHOLE, pots: PAD_VIEW }[name]) || VIEWS[name];
    const t = V(...v.t), dir = V(...v.p).sub(t), fit = Math.max(1, 1.32 / camera.aspect, 0.92 * H / Math.max(120, H - 58 - 30));
    // Tall panes need more distance to keep the pole and the building in frame.
    const p = t.clone().add(dir.multiplyScalar(name === 'whole' || name === 'building' ? fit : Math.max(1, 1 / camera.aspect)));
    if (state?.cfg.building === 'midrise' && name === 'whole') p.add(V(0.6, 0.4, 2));
    if (instant || calm) { camera.position.copy(p); ctl.target.copy(t); anim = null; dirty = true; }
    else anim = { s: performance.now(), p0: camera.position.clone(), t0: ctl.target.clone(), p, t };
  }
  // Show only the parts fitted up to this step. The newest ones drop into place.
  function showStep(n) {
    for (const f of falls) f.m.position.y = f.y; falls = [];
    job.traverse(o => {
      if (!o.isMesh || o === dots) return; const at = o.userData.s || 0;
      o.visible = n === null || at <= n; if (n !== null && at === n && n && !calm) falls.push({ m: o, y: o.position.y });
    });
    if (n !== null || asm !== null) { born = -1e9; buildUp(performance.now()); }
    asm = n; fallAt = performance.now(); dirty = moved = true;
  }
  function setFuse(v) { open = v; if (calm) ang = v ? 1 : 0; applyLook(); }
  let list = stops;
  // Fly close to one connection and name its terminals.
  function inspect(i, instant, which = list) {
    list = which; const s = list[i]; if (!s) return; stop = i; view = null;
    const t = s.look.clone(), p = t.clone().add(s.from.clone().multiplyScalar(Math.max(1, 0.95 * W / (W - side) / camera.aspect, 0.72 * H / Math.max(120, H - bar))));
    sticks.forEach(x => { x.visible = false; });
    stopTags = s.parts ? Object.fromEntries(s.parts.map((p, j) => [j + 1, p[1]])) : s.terms || {}; showTerms();
    if (rodX) rodX.visible = !!s.rod;
    if (!instant) showStep(list === steps ? i : null);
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

  let W = 0, H = 0, bar = 58, side = 0;
  let barNow = 58, sideNow = 0;
  const shift = () => camera.setViewOffset(W, H, sideNow * 0.5, barNow * 0.5, W, H); // lift the picture clear of the controls
  const fit = still => {
    W = canvas.parentElement.clientWidth; H = canvas.parentElement.clientHeight; if (!W || !H) return;
    renderer.setSize(W, H, false); camera.aspect = W / H;
shift(); dirty = true; if (still === true) return;
    if (stop >= 0) inspect(stop, true); else if (view) setView(view, true); dirty = true;
  };
  const ro = new ResizeObserver(() => fit());
  ro.observe(canvas.parentElement);

  // Labels sit beside the equipment and point to the wire with a thin line, so they never cover the transformer.
  const S = new T.Vector3(); let lastLines = '';
  const toScreen = v => { S.copy(v).project(camera); return { x: (S.x + 1) / 2 * W, y: (1 - S.y) / 2 * H, z: S.z }; };
  function equipmentBox() {
    const [lo, hi] = state.mount === 'pad' ? [V(1.9, 0.1, 1.2), V(4.3, 1.9, 2.9)] : st.pots.length === 1 ? [V(-0.7, 6.6, -0.3), V(0.7, 9.5, 1.3)] : [V(-1.6, 6.6, -0.4), V(1.6, 9.5, 1.3)];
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
    // Numbered parts: tags stand to the left and right, in height order.
    const nums = Object.keys(termEls).filter(k => +k).map(k => { const p = toScreen(stopTags[k]); return { k, ax: p.x, ay: p.y, y: p.y }; }).sort((a, b) => a.ax - b.ax);
    nums.forEach((t, i) => { t.d = i < nums.length / 2 ? 0 : 1; });
    for (const d of [0, 1]) {
      const col = nums.filter(t => t.d === d).sort((a, b) => a.y - b.y), all = nums.map(t => t.ax);
      const x = d ? Math.min(W - side - 20, Math.max(...all) + 58) : Math.max(20, Math.min(...all) - 58);
      col.forEach((t, i) => { t.x = x; if (i) t.y = Math.max(t.y, col[i - 1].y + 32); }); const over = col.length ? col.at(-1).y - (H - bar - 18) : 0; if (over > 0) col.forEach(t => { t.y -= over; });
    }
    const gone = open && list[stop]?.fuse; for (const k in termEls) termEls[k].style.visibility = gone && (k === '3' || k === '4') ? 'hidden' : '';
    for (const t of nums) {
      if (gone && (t.k === '3' || t.k === '4')) continue;
      const pos = `x1="${t.ax.toFixed(1)}" y1="${t.ay.toFixed(1)}" x2="${t.x.toFixed(1)}" y2="${t.y.toFixed(1)}"`;
      lines += `<line ${pos} stroke="#17151f" stroke-width="4"/><line ${pos} stroke="#ffd84d" stroke-width="2"/><circle cx="${t.ax.toFixed(1)}" cy="${t.ay.toFixed(1)}" r="4" fill="#ffd84d" stroke="#17151f" stroke-width="1.5"/>`;
      termEls[t.k].style.transform = `translate(${t.x.toFixed(1)}px,${t.y.toFixed(1)}px) translate(-50%,-50%)`;
    }
    // Terminal names while inspecting: spread them in a row above the picture's terminals.
    const tt = Object.keys(termEls).filter(k => !+k).map(k => { const p = toScreen(stopTags[k]); return { k, ax: p.x, ay: p.y, x: p.x, y: p.y - 46 }; }).sort((a, b) => a.x - b.x);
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
  // On a slow phone, draw fewer pixels instead of dropping frames.
  let ratio = Math.min(devicePixelRatio, 2), seen = 0, slow = 0, lastDraw = 0;
  function pace(now) {
    const gap = now - lastDraw; lastDraw = now; if (gap > 250) return;
    seen++; if (gap > 34) slow++;
    if (seen < 45) return; if (slow > 27 && ratio > 1) { ratio = Math.max(1, ratio * 0.75); renderer.setPixelRatio(ratio); fit(true); } seen = slow = 0;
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
    if (W && (Math.abs(bar - barNow) > 0.5 || Math.abs(side - sideNow) > 0.5)) { const k = 1 - Math.exp(-dt * 9); barNow += (bar - barNow) * k; sideNow += (side - sideNow) * k; shift(); dirty = true; }
    if (building_up) buildUp(now);
    if (falls.length) { // drop the new parts in
      const u = Math.min(1, (now - fallAt) / 650), off = 0.7 * (1 - ease(u)); for (const f of falls) f.m.position.y = f.y + off; if (u === 1) falls = []; dirty = moved = true;
    }
    if (ang !== (open ? 1 : 0) || tubesF[0]?.rotation.x !== 2.75 * ang * ang) { // tubes swing down on their hinges
      ang = Math.min(1, Math.max(0, ang + (open ? 1 : -1) * dt / 0.55)); for (const f of tubesF) f.rotation.x = 2.75 * ang * ang; dirty = moved = true;
    }
    if (flowOn && dots) { phase += dt * 1.25; moveDots(now); dirty = true; }
    if (!dirty || !W) return;
    if (moved) { renderer.shadowMap.needsUpdate = true; moved = false; }
    dirty = false; renderer.render(scene, camera); placeTags(); pace(now);
  }
  requestAnimationFrame(frame);

  return { build, stops: () => stops.map(({ t, d, parts, fuse, pot }) => ({ t, d, fuse, pot, parts: parts?.map(p => p[0]) })), inspect: (i, now) => inspect(i, now, stops), steps: () => steps.map(({ t, d }) => ({ t, d })), setFuse, assemble: (i, now) => inspect(i, now, steps), setBar(px, sx = 0) { bar = px; side = sx; if (calm) { barNow = px; sideNow = sx; if (W) shift(); } dirty = true; }, trace: () => ({ wires, terms, calls: renderer.info.render.calls, tris: renderer.info.render.triangles }), setProbes, setView, nudge, setLabels(v) { labelsOn = v; dirty = true; }, setFlow(v) { flowOn = v; applyLook(); }, setField(v) { field = v; applyLook(); } };
}
