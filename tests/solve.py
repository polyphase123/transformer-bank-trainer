"""Independent check of the drawn 3D wiring.

Reads the end points of every drawn wire (tests/trace.mjs), joins ends that touch, and solves the
resulting circuit with a small complex nodal solver. It shares no code or numbers with phasor.js.
Usage: python3 tests/solve.py trace.json
"""
import cmath, json, math, sys

def solve(A, b):
    n = len(b); M = [r[:] + [b[i]] for i, r in enumerate(A)]
    for c in range(n):
        p = max(range(c, n), key=lambda r: abs(M[r][c])); M[c], M[p] = M[p], M[c]
        if abs(M[c][c]) < 1e-14: raise ValueError('singular')
        for r in range(n):
            if r != c and M[r][c]:
                f = M[r][c] / M[c][c]
                M[r] = [x - f * y for x, y in zip(M[r], M[c])]
    return [M[i][n] / M[i][i] for i in range(n)]

def netlist(tr):
    pts = []
    def node(p):
        if isinstance(p, str): return p
        for q, name in pts:
            if math.dist(p, q) < 0.06: return name
        pts.append((p, f'n{len(pts)}')); return pts[-1][1]
    par = {}
    def find(x):
        par.setdefault(x, x)
        while par[x] != x: x = par[x]
        return x
    src = {}
    for w in tr['wires']:
        a, b = node(w['a']), node(w['b']); par[find(a)] = find(b)
        if w['key'] in 'ABC' and not isinstance(w['a'], str) and w['a'][2] < -10: src[w['key']] = a
        if w['key'] == 'G': src.setdefault('G', b)
    T = {t['n']: node(t['p']) for t in tr['terms']}
    return find, src, T

def run(tr, cfg, vln, load=0.0, openph=None, heavy=None):
    find, src, T = netlist(tr)
    pots = sorted({k.split('.')[1] for k in T}); ratio = 19920 / cfg['pot']
    names, comps = {}, []
    gnd = find(src['G'])
    def n(x):
        x = find(x)
        if x == gnd: return None
        return names.setdefault(x, len(names))
    for ph, ang in (('A', 90), ('B', -30), ('C', 210)):
        if ph in src: comps.append(('V', n(src[ph]) if ph != openph else names.setdefault('src' + ph, len(names)), None, cmath.rect(vln, math.radians(ang))))
    svc = {k: n(f'svc:{k}') for k in cfg['svc']}
    for i in pots:   # ideal two-winding or centre-tapped transformer with 2% series impedance
        h1, h2, x1, x3 = (n(T[f'{t}.{i}']) for t in ('H1', 'H2', 'X1', 'X3'))
        if f'X2.{i}' in T:
            x2 = n(T[f'X2.{i}']); comps.append(('T', h1, h2, [(x1, x2, 0.5 / ratio), (x2, x3, 0.5 / ratio)]))
        else: comps.append(('T', h1, h2, [(x1, x3, 1 / ratio)]))
    if load:
        k = [x for x in cfg['svc'] if x != 'N']
        for a, b in ([(k[0], k[1])] if len(k) == 2 else [(k[0], k[1]), (k[1], k[2]), (k[2], k[0])]): comps.append(('R', svc[a], svc[b], load))
    if heavy: comps.append(('R', svc[heavy[0]], svc[heavy[1]], 0.05))  # one pot loaded very heavily
    N = len(names); extra = sum(1 if c[0] == 'V' else len(c[3]) if c[0] == 'T' else 0 for c in comps); S = N + extra
    A = [[0j] * S for _ in range(S)]; b = [0j] * S; e = N
    def add(r, c, v):
        if r is not None and c is not None: A[r][c] += v
    for i in range(N): A[i][i] += 1e-9  # stray leakage to ground keeps floating points defined
    cur = {}
    for c in comps:
        if c[0] == 'R':
            for r, k, v in ((c[1], c[1], 1), (c[2], c[2], 1), (c[1], c[2], -1), (c[2], c[1], -1)): add(r, k, v / c[3])
        elif c[0] == 'V':
            add(c[1], e, 1); add(e, c[1], 1); b[e] = c[3]; e += 1
        else:
            for p, q, k in c[3]:
                add(p, e, 1); add(q, e, -1); add(c[1], e, -k); add(c[2], e, k)
                add(e, p, 1); add(e, q, -1); add(e, c[1], -k); add(e, c[2], k)
                A[e][e] -= 0.002 * k * ratio + 0.004j * k * ratio
                cur[(c[1], p, q)] = e; e += 1
    x = solve(A, b); V = lambda m: 0 if m is None else x[m]
    keys = {**{k: svc[k] for k in svc}, **{p: n(src[p]) for p in 'ABC' if p in src}}
    if 'N' not in keys: keys['N'] = None
    return {k: V(v) for k, v in keys.items()}, [abs(x[i]) for i in cur.values()]

EXPECT = {
    '1p2w': (240, ['L1', 'L2'], {'L1-L2': 240, 'L1-N': 120, 'L2-N': 120}),
    '1p3w': (240, ['L1', 'L2', 'N'], {'L1-L2': 240, 'L1-N': 120, 'L2-N': 120}),
    '230y': (138.56, list('abcN'), {'a-b': 240, 'b-c': 240, 'c-a': 240, 'a-N': 138.6, 'b-N': 138.6, 'c-N': 138.6}),
    '400y': (240, list('abcN'), {'a-b': 415.7, 'b-c': 415.7, 'c-a': 415.7, 'a-N': 240, 'b-N': 240, 'c-N': 240}),
    '460y': (277.1, list('abcN'), {'a-b': 480, 'b-c': 480, 'c-a': 480, 'a-N': 277.1, 'b-N': 277.1, 'c-N': 277.1}),
    '230d': (240, list('abcN'), {'a-b': 240, 'b-c': 240, 'c-a': 240, 'a-N': 120, 'b-N': 207.8, 'c-N': 120}),
    '230v': (240, list('abcN'), {'a-b': 240, 'b-c': 240, 'c-a': 240, 'a-N': 120, 'b-N': 207.8, 'c-N': 120}),
}
bad = 0
for rec in json.load(open(sys.argv[1])):
    pot, svc, want = EXPECT[rec['id']]; cfg = {'pot': pot, 'svc': svc}
    try:
        v, i0 = run(rec, cfg, 19920)
        got = {k: abs(v[k.split('-')[0]] - v[k.split('-')[1]]) for k in want}
        ok = all(abs(got[k] - want[k]) < 1.5 for k in want)
        seq = '' if len(svc) < 4 else 'a-b-c' if ((v['b'] - v['c']) / (v['a'] - v['b'])).imag < 0 else 'REVERSED'
        circ = max(i0); ok = ok and seq != 'REVERSED' and circ < 1
        find, src, T = netlist(rec); g = find(src['G'])
        h2 = {find(T[k]) == g for k in T if k.startswith('H2')}
        want_g = rec['id'] != '230d'; ok = ok and h2 == {want_g}
        unloaded = f"no-load circulating {circ:.2f} A, primary star {'grounded' if h2 == {True} else 'floating' if h2 == {False} else 'MIXED'}"
        print('OK  ' if ok else 'FAIL', rec['id'], rec['kva'], {k: round(x, 1) for k, x in got.items()}, seq, unloaded)
        vll = want['a-b'] if len(svc) == 4 else 240
        vl, il = run(rec, cfg, 19920, load=vll * math.sqrt(3) / 100 if len(svc) == 4 else 2.4)
        need = 57.7 if rec['id'] == '230d' else 100
        hot = [k for k in svc if k != 'N']; drop = abs(vl[hot[0]] - vl[hot[1]]) / vll
        if not (all(abs(x - need) < 6 for x in il) and 0.93 < drop <= 1.001): ok = False
        print('      100 A load:', 'pass' if ok else 'FAIL', 'winding currents', [round(x, 1) for x in il], f'voltage held at {drop:.0%}')
        if rec['id'] == '230d' and h2 == {False}:
            print('      backfeed on an opened primary, per unit:', {p: round(max(abs(run(rec, cfg, 19920, openph=p, heavy=k)[0][p]) for k in ('ab', 'bc', 'ca')) / 19920, 2) for p in 'ABC'})
    except Exception as e: ok = False; print('FAIL', rec['id'], repr(e))
    bad += not ok
sys.exit(bool(bad))
