# Ferramentas do kit de móveis. Tudo é escrito nas coordenadas do site: x para o lado, y para cima, z para a frente, em metros.
import bpy, bmesh, math, random, os, sys, mathutils
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); from comum import srgb
V, MX = mathutils.Vector, mathutils.Matrix; D = bpy.data; pi = math.pi
BRANCO, GRAF, PRETO, METAL, CARV, NOG = '#f3f1ec', '#34373a', '#1d1f21', '#b9bcc0', '#ffffff', '#a18a76'
TINTA = '#ffffff'  # peças em materiais com ".a" ou ".b" são pintadas no site
# metros cobertos por uma repetição da textura
REPETE = {'madeira': (1.6, .8), 'tecido': (.16, .16), 'couro': (.2, .2), 'pedra': (1.2, 1.2)}
PECAS, atual = {}, [None]; mats = {}
def peca(n): atual[0] = PECAS.setdefault(n, []); random.seed(n)
def material(n):
    if n not in mats: mats[n] = D.materials.new(n); mats[n].use_nodes = True
    return mats[n]
def giro(rx=0, ry=0, rz=0): return mathutils.Euler((rx, ry, rz), 'XYZ').to_matrix().to_4x4()
def poe(bm, mat, cor, M=MX.Identity(4), veio=None):
    """dá mapa em metros (com o veio no comprimento da peça), cor e posição"""
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces) if mat != 'folha' else None
    rx, ry = REPETE.get(mat.split('.')[0], (1, 1)); des = (random.random(), random.random()) if mat.startswith('madeira') else (0, 0); bm.normal_update()
    if veio is None:
        t = [max(v.co[i] for v in bm.verts) - min(v.co[i] for v in bm.verts) for i in range(3)]; veio = t.index(max(t))
    uv = bm.loops.layers.uv.new('UVMap'); k = bm.loops.layers.float_color.new('Cor'); c = (*srgb(cor), 1) if isinstance(cor, str) else (*cor, 1)
    for f in bm.faces:
        f.smooth = True; e = max(range(3), key=lambda i: abs(f.normal[i])); a, b = [i for i in range(3) if i != e]
        if b == veio: a, b = b, a
        for l in f.loops: p = l.vert.co; l[uv].uv = (p[a] / rx + des[0], p[b] / ry + des[1]); l[k] = c
    me = D.meshes.new('m'); bm.to_mesh(me); bm.free(); me.transform(M); me.materials.append(material(mat)); o = D.objects.new('m', me); atual[0].append(o); return o
def cx(x, y, z, w, h, d, mat, cor=TINTA, b=.005, seg=1, rx=0, ry=0, rz=0, base=None, veio=None):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); [setattr(v, 'co', V((v.co.x * w, v.co.y * h, v.co.z * d))) for v in bm.verts]
    b = min(b, w * .45, h * .45, d * .45)
    if b > 0: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=b, segments=seg, affect='EDGES', profile=.5)
    M = MX.Translation((x, y, z)) @ giro(rx, ry, rz); return poe(bm, mat, cor, base @ M if base else M, veio)
def torno(x, y, z, perfil, mat, cor=TINTA, v=24, rx=0, ry=0, rz=0, base=None):
    """sólido de revolução: perfil é uma lista de (raio, altura), de baixo para cima"""
    bm = bmesh.new(); aneis = [[bm.verts.new((r * math.cos(2 * pi * i / v), h, r * math.sin(2 * pi * i / v))) for i in range(v)] if r > 1e-5 else [bm.verts.new((0, h, 0))] for r, h in perfil]
    for a, b in zip(aneis, aneis[1:]):
        for i in range(v):
            j = (i + 1) % v
            if len(a) > 1 and len(b) > 1: bm.faces.new((a[i], b[i], b[j], a[j]))
            elif len(a) > 1: bm.faces.new((a[i], b[0], a[j]))
            elif len(b) > 1: bm.faces.new((a[0], b[i], b[j]))
    M = MX.Translation((x, y, z)) @ giro(rx, ry, rz); return poe(bm, mat, cor, base @ M if base else M)
def cl(x, y, z, r, h, mat, cor=TINTA, r2=None, v=20, b=.003, **k):
    r2 = r if r2 is None else r2; b = min(b, r * .4, r2 * .4, h * .4); return torno(x, y, z, [(0, -h / 2), (r - b, -h / 2), (r, -h / 2 + b), (r2, h / 2 - b), (r2 - b, h / 2), (0, h / 2)], mat, cor, v, **k)
def bola(x, y, z, r, mat, cor=TINTA, v=16, esc=(1, 1, 1), base=None):
    n = max(6, v // 2); M = MX.Translation((x, y, z)) @ MX.Diagonal((*esc, 1)); bm = None
    return torno(0, 0, 0, [(r * math.sin(pi * i / n), -r * math.cos(pi * i / n)) for i in range(n + 1)], mat, cor, v, base=(base @ M if base else M))
def tubo(pts, r, mat, cor=TINTA, lados=8, passos=5, fechado=False, base=None, reto=False, r2=None):
    """cano por pontos, curvas suaves (Catmull-Rom) ou reto"""
    P = [V(p) for p in pts]; L = []; n = len(P)
    if reto: L = P
    else:
        for i in range(n if fechado else n - 1):
            a, b, c, d = (P[(i + j) % n] if fechado else P[min(max(i + j, 0), n - 1)] for j in (-1, 0, 1, 2))
            for k in range(passos): t = k / passos; L.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
        if not fechado: L.append(P[-1])
    bm = bmesh.new(); aneis = []; m = len(L); lado = None
    for i, p in enumerate(L):
        t = ((L[(i + 1) % m] - L[i - 1]) if fechado else (L[min(i + 1, m - 1)] - L[max(i - 1, 0)])).normalized()
        if lado is None: lado = t.orthogonal().normalized()
        lado = (lado - t * lado.dot(t)).normalized(); o = t.cross(lado); q = r if r2 is None else r + (r2 - r) * i / (m - 1); aneis.append([bm.verts.new(p + (lado * math.cos(2 * pi * j / lados) + o * math.sin(2 * pi * j / lados)) * q) for j in range(lados)])
    for i in range(m if fechado else m - 1):
        a, b = aneis[i], aneis[(i + 1) % m]; [bm.faces.new((a[j], a[(j + 1) % lados], b[(j + 1) % lados], b[j])) for j in range(lados)]
    if not fechado: bm.faces.new(aneis[0][::-1]); bm.faces.new(aneis[-1])
    return poe(bm, mat, cor, base or MX.Identity(4))
def almofada(x, y, z, w, h, d, mat, cor=TINTA, r=.03, fofo=.015, eixo=1, curva=None, rx=0, ry=0, rz=0, base=None, n=4):
    """estofado: caixa de cantos redondos, estufada no eixo dado; curva(p) deforma no fim"""
    H = (w / 2, h / 2, d / 2); r = min(r, *(t * .98 for t in H)); G = []
    for t in H: i = t - r; G.append([-t, -t + r * .3, -i] + [-i + 2 * i * k / n for k in range(1, n)] + [i, t - r * .3, t] if i > r * .3 else [-t, -t + r * .3, 0, t - r * .3, t])
    bm = bmesh.new(); C = {}
    def vert(i, j, k):
        if (i, j, k) not in C:
            p = V((G[0][i], G[1][j], G[2][k])); q = V([max(-(H[a] - r), min(H[a] - r, p[a])) for a in range(3)]); e = p - q; p = q + e.normalized() * r if e.length > 1e-9 else p
            a, b = [t for t in range(3) if t != eixo]; p[eixo] += math.copysign(fofo, p[eixo]) * (1 - (p[a] / H[a]) ** 2) * (1 - (p[b] / H[b]) ** 2) if abs(p[eixo]) > 1e-6 else 0
            C[i, j, k] = bm.verts.new(curva(p) if curva else p)
        return C[i, j, k]
    N = [len(g) - 1 for g in G]
    for a in range(3):
        b, c = (a + 1) % 3, (a + 2) % 3
        for lado in (0, N[a]):
            for i in range(N[b]):
                for j in range(N[c]):
                    q = []
                    for di, dj in ((0, 0), (1, 0), (1, 1), (0, 1)): t = [0, 0, 0]; t[a] = lado; t[b] = i + di; t[c] = j + dj; q.append(vert(*t))
                    try: bm.faces.new(q)
                    except ValueError: pass
    M = MX.Translation((x, y, z)) @ giro(rx, ry, rz); return poe(bm, mat, cor, base @ M if base else M)
def folha(p, az, sobe, comp, larg, cor, cai=.5, perfil=None, passos=5, dobra=.18, torce=0):
    """uma folha: nasce em p, vai na direção az subindo `sobe` (radianos) e cai na ponta"""
    perfil = perfil or (lambda u: math.sin(pi * min(1, .04 + u * .96)) ** .75); bm = bmesh.new(); L = []; q = V(p); ang = sobe; f = V((math.cos(az), 0, math.sin(az))); lado = V((-math.sin(az), 0, math.cos(az)))
    c = srgb(cor); s = random.uniform(.82, 1.16); c = tuple(min(1, k * s) for k in c)
    for i in range(passos + 1):
        u = i / passos; w = larg * perfil(u) * .5; n = V((0, 1, 0)) * math.cos(ang) - f * math.sin(ang); l2 = lado * math.cos(torce) + n * math.sin(torce); L.append([bm.verts.new(q + l2 * w * k + n * abs(k) * w * dobra * 2) for k in (-1, 0, 1)]); q = q + (f * math.cos(ang) + V((0, 1, 0)) * math.sin(ang)) * comp / passos; ang -= cai * 2 * u / passos * 1.6 + cai * .3 / passos
    for a, b in zip(L, L[1:]): bm.faces.new((a[0], a[1], b[1], b[0])); bm.faces.new((a[1], a[2], b[2], b[1]))
    bm.normal_update()
    if sum(f.normal.y for f in bm.faces) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    return poe(bm, 'folha', c)
LOMBADAS = ['#24282a', '#efe8da', '#d9cfbd', '#e0a336', '#b7304f', '#2f5f59', '#8f8c86', '#4a6a86', '#c4663f', '#f3f1ec']
def livros(x0, x1, y, z, prof=.17, hmin=.19, hmax=.27, base=None, tomba=True):
    x = x0
    while x < x1 - .02:
        w = random.uniform(.018, .042); h = random.uniform(hmin, hmax); p = prof * random.uniform(.85, 1); c = random.choice(LOMBADAS)
        cx(x + w / 2, y + h / 2, z + (p - prof) / 2, w, h, p, 'fosco', c, .003, base=base)
        if w > .026: cx(x + w / 2, y + h * .78, z + p - prof / 2 + .0005, w * .7, h * .06, .002, 'fosco', random.choice(['#efe8da', '#e0a336', '#24282a']), 0, base=base)
        x += w + .0015
def pilha(x, y, z, n, w=.24, d=.17, cores=None, base=None):
    for i in range(n): h = random.uniform(.018, .036); k = random.uniform(.86, 1); cx(x, y + h / 2, z, w * k, h, d * k, 'fosco', (cores or LOMBADAS)[i % len(cores or LOMBADAS)], .003, ry=random.uniform(-.25, .25), base=base); y += h
    return y
