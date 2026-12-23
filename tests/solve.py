"""Independent check of the drawn 3D wiring.

Reads the end points of every drawn wire (tests/trace.mjs) and joins ends that touch. Then it
1. compares what each terminal is joined to with tests/deck.json, the reading of the MERALCO deck;
2. checks the left-to-right order of the bushings against pages 28 and 29;
3. solves the drawn circuit with a small nodal solver and compares it with the voltages on the page.
It shares no code or numbers with wiring.js or phasor.js.
Usage: python3 tests/solve.py trace.json
"""
import cmath, json, math, os, sys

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
    pts, par, src = [], {}, {}
    def node(p):
        if isinstance(p, str): return p
        for q, name in pts:
            if math.dist(p, q) < 0.05: return name
        pts.append((p, f'n{len(pts)}')); return pts[-1][1]
    def find(x):
        par.setdefault(x, x)
        while par[x] != x: x = par[x]
        return x
    for w in tr['wires']:
        a, b = node(w['a']), node(w['b']); par[find(a)] = find(b)
        if w['key'] in 'ABC' and not isinstance(w['a'], str) and w['a'][2] < -10: src[w['key']] = a
        if w['key'] == 'G' and not isinstance(w['b'], str) and w['b'][1] < 0.1: src['G'] = b
    return find, src, {t['n']: node(t['p']) for t in tr['terms']}

def names(tr):
    """What each drawn terminal is joined to, in the words used by deck.json."""
    find, src, T = netlist(tr); g = {t: find(n) for t, n in T.items()}; lab = {}
    for k in 'ABC':
        if k in src: lab.setdefault(find(src[k]), []).append(k)
    gnd = find(src['G']); out = {}
    svc = [w['b'][4:] for w in tr['wires'] if isinstance(w['b'], str)]
    for k in svc:
        if find('svc:' + k) != gnd: lab.setdefault(find('svc:' + k), []).append({'L1': 'a', 'L2': 'b'}.get(k, k))
    corner = [k for k in svc if k != 'N' and find('svc:' + k) == gnd]
    assert len(corner) < 2, 'two legs grounded'
    for t, n in g.items():
        same = [u for u in g if g[u] == n and u != t]
        if n == gnd: out[t] = 'a' if corner and t[0] == 'X' else 'N'
        elif n in lab: out[t] = '+'.join(lab[n])
        elif not same: out[t] = 'open'
        elif t[0] == 'H' and all(u[:2] == 'H2' for u in same): out[t] = 'star'
        elif len(same) == 1 and same[0][2:] == t[2:]: out[t] = same[0][:2]
        else: out[t] = 'joined to ' + ','.join(same)
    return out

def run(tr, half, volts, delta, load=None):
    find, src, T = netlist(tr); nm, comps, gnd = {}, [], find(src['G'])
    def n(x):
        x = find(x); return None if x == gnd else nm.setdefault(x, len(nm))
    for ph, ang in (('A', 90), ('B', -30), ('C', 210)):
        if ph in src: comps.append(('V', n(src[ph]), cmath.rect(volts / math.sqrt(3) if delta else volts, math.radians(ang))))
    ratio = volts / half; wind = []
    for i in sorted({t.split('.')[1] for t in T}):  # each half of the low side is its own winding, 2% impedance
        q = [(f'X1.{i}', f'X2.{i}'), (f'X3.{i}', f'X4.{i}')] if f'X4.{i}' in T else [(f'X1.{i}', f'X2.{i}'), (f'X2.{i}', f'X3.{i}')]
        wind.append([(n(T[f'H1.{i}']), n(T[f'H2.{i}']), n(T[a]), n(T[b])) for a, b in q])
    svc = {w['b'][4:]: n(w['b']) for w in tr['wires'] if isinstance(w['b'], str)}
    if load:
        k = [x for x in svc if x != 'N']
        for a, b in ([(k[0], k[1])] if len(k) == 2 else [(k[0], k[1]), (k[1], k[2]), (k[2], k[0])]): comps.append(('R', svc[a], svc[b], load))
    flat = [w for p in wind for w in p]; S = len(nm) + sum(c[0] == 'V' for c in comps) + len(flat); A = [[0j] * S for _ in range(S)]; b = [0j] * S; e = len(nm)
    def add(r, c, v):
        if r is not None and c is not None: A[r][c] += v
    for i in range(len(nm)): A[i][i] += 1e-9  # stray leakage keeps floating points defined
    for c in comps:
        if c[0] == 'R':
            for r, k, v in ((c[1], c[1], 1), (c[2], c[2], 1), (c[1], c[2], -1), (c[2], c[1], -1)): add(r, k, v / c[3])
        else: add(c[1], e, 1); add(e, c[1], 1); b[e] = c[2]; e += 1
    first = e
    for h1, h2, p, q in flat:
        add(p, e, 1); add(q, e, -1); add(h1, e, -1 / ratio); add(h2, e, 1 / ratio); add(e, p, 1); add(e, q, -1); add(e, h1, -1 / ratio); add(e, h2, 1 / ratio); A[e][e] -= 0.002 + 0.004j; e += 1
    x = solve(A, b); V = lambda m: 0 if m is None else x[m]
    return {'n': 0, **{{'L1': 'a', 'L2': 'b', 'N': 'n'}.get(k, k): V(v) for k, v in svc.items()}}, [abs(z) for z in x[first:]]

LINE = {'34.5': (19920, 0), '13.2': (7620, 0), '8.3': (4800, 0), '6.24': (3600, 0), '4.16': (2400, 0), '13.8': (13800, 1), '4.8': (4800, 1)}
deck = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'deck.json')))['pages']; bad, tally = 0, {}
for tr in json.load(open(sys.argv[1])):
    who = f"{tr['id']} {tr['line']} kV {tr['kva']} kVA {tr['fault'] or ''} p.{tr['page']}"; err = []; d = deck[str(tr['page'])]
    try:
        got = names(tr)
        for i, pot in enumerate(d['pots']):
            for t, want in pot.items():
                if got.get(f'{t}.{i}') != want: err.append(f'pot {i + 1} {t}: drawn to {got.get(f"{t}.{i}")}, page says {want}')
        if len(got) != sum(map(len, d['pots'])): err.append('bushing count differs')
        volts, delta = LINE[tr['line']]; additive = tr['kva'] <= 200 and volts <= 8660
        P = {t['n']: t['p'] for t in tr['terms']}; want = ['X1', 'X3', 'X2', 'X4'] if 'X4.0' in P else ['X1', 'X2', 'X3']
        for i in range(len(d['pots'])):
            row = sorted(want, key=lambda t: P[f'{t}.{i}'][0])
            if row != (want[::-1] if additive else want): err.append(f'pot {i + 1} bushing order {row}')
            if P[f'H1.{i}'][0] >= P[f'H2.{i}'][0]: err.append(f'pot {i + 1}: H1 is not on the left')
        half = 139 if tr['id'] in ('230y', '460y') else 120; ref = {k: v * 416 / 480 for k, v in d['volts'].items()} if tr['id'] == '400y' else d.get('volts', {'ab': 240})
        v, i0 = run(tr, half, volts, delta)
        for k, w in ref.items():
            if abs(abs(v[k[0]] - v[k[1]]) - w) > 1.6: err.append(f'V{k} = {abs(v[k[0]] - v[k[1]]):.0f}, page says {w:.0f}')
        if max(i0) > 1: err.append(f'no-load current {max(i0):.1f} A')
        if not tr['fault']:
            if 'c' in v and ((v['b'] - v['c']) / (v['a'] - v['b'])).imag > 0: err.append('phase sequence reversed')
            vl, il = run(tr, half, volts, delta, load=2.4)
            if abs(vl['a'] - vl['b']) / ref['ab'] < 0.9: err.append('voltage collapses under load')
            if max(il) > 1.35 * min(il) and tr['id'] != '230d' : err.append(f'halves share unevenly {[round(z) for z in il]}')
    except Exception as e: err.append(repr(e))
    bad += bool(err); tally.setdefault(tr['page'], [0, 0])[bool(err)] += 1
    if err: print('FAIL', who, *err, sep='\n     ')
print('page: banks matching / not matching'); print('  '.join(f'{p}: {a}/{b}' for p, (a, b) in sorted(tally.items())))
print(sum(a + b for a, b in tally.values()), 'banks drawn,', bad, 'with problems'); sys.exit(bool(bad))
