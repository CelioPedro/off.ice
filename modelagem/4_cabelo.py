# Etapa 4: cabelo. Mechas achatadas que seguem a cabeça até o coque, com franja lateral e fios soltos.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comum import *
import numpy as np, json
from mathutils.bvhtree import BVHTree
abrir('2.blend'); sc = bpy.context.scene; O = bpy.data.objects; info = json.load(open(tmp('rosto.json'))); pele = O['Pele']; av = BVHTree.FromPolygons([v.co for v in pele.data.vertices], [p.vertices for p in pele.data.polygons]); rng = np.random.default_rng(11)
zo = info['olho_l'][2]; topo = info['topo']; CY = -.02
import ficha; F = ficha.TODAS[ficha.ID]; LIA = ficha.ID == 'lia'; EST = F['cabelo']['estilo']; PH, HZ = ficha.linha_cabelo(); ELA = bool(F['corpo'].get('busto'))
# o coque assenta no crânio, no alto da nuca
_c = V((0, CY + .015, zo + .02)); _d = V((0, .36, .93)).normalized(); _h = av.ray_cast(_c + _d * .3, -_d); COQUE = _h[0] + _d * .008; CN = _d; CU = V((1, 0, 0)); CW = CN.cross(CU)
def pousar(p, f):
    q, n, _, _ = av.find_nearest(p); fora = (p - V((0, CY + .01, zo + .03))).normalized(); n = n if n.dot(fora) > 0 else -n; return q + n * f, n
def raiz(phi, dz=0):
    z = zo + np.interp(abs(phi), PH, HZ) + dz; d = V((math.sin(phi), -math.cos(phi), 0)); h = av.ray_cast(V((0, CY, z)) + d * .25, -d); return h[0] if h[0] else V((0, CY, z)) + d * .08
vs, fs, uvs, tom = [], [], [], []
def mecha(pts, nor, larg, esp, t, n=5, u0=None):
    """tira abaulada: larg e esp são funções de 0 a 1; o avesso fica fechado"""
    k0 = len(vs); m = len(pts); comp = np.cumsum([0] + [(pts[i + 1] - pts[i]).length for i in range(m - 1)]); u0 = rng.random() if u0 is None else u0
    for i in range(m):
        w = i / (m - 1); tg = (pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]).normalized(); no = (nor[i] - tg * nor[i].dot(tg)).normalized(); la = tg.cross(no)
        for j in range(n):
            a = j / (n - 1) * 2 - 1; vs.append(pts[i] + la * a * larg(w) + no * esp(w) * (1 - a * a) ** .75 - no * esp(w) * .55 * abs(a) ** 3); uvs.append((u0 + (j / (n - 1)) * .16, comp[i] / .22)); tom.append(t)
    for i in range(m - 1):
        for j in range(n - 1): a = k0 + i * n + j; fs.append((a, a + 1, a + n + 1, a + n))
def curva(P, k=5):
    out = []
    for i in range(len(P) - 1):
        a, b, c, d = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
        for j in range(k): t = j / k; out.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out + [P[-1]]
def puxada(phi, alto, larg, t, dz=0, solta=0):
    """da linha do cabelo até a base do coque, colada na cabeça"""
    alto = alto * (.36 + .54 * math.sin(min(math.pi, abs(phi))) ** 2)  # rente na testa e na nuca, com corpo nas laterais
    a = raiz(phi, dz); b = COQUE + (CU * math.sin(phi) + V((0, -.93, .36)) * math.cos(phi)) * .022; P, N = [], []; M = 13
    for i in range(M):
        w = i / (M - 1); q = a.lerp(b, w); q += (q - V((0, CY, zo + .02))).normalized() * .10 * math.sin(math.pi * w); f = alto * (math.sin(math.pi * min(1, w * 1.05)) ** (.55 + .75 * max(0, 1 - abs(phi) / 1.1))) * (1 + solta * math.sin(math.pi * w)) * min(1, w / .08 + .1) + .0006
        p, n = pousar(q, f); 
        if w > .86: p = p.lerp(b, (w - .86) / .14)
        P.append(p); N.append(n)
    for _ in range(3): P = [P[0]] + [(P[i - 1] + 2 * P[i] + P[i + 1]) / 4 for i in range(1, M - 1)] + [P[-1]]
    abertura = 1 if abs(phi) < 2.4 else .9
    ponta = rng.uniform(.10, .26) * (.45 if abs(phi) > 1.45 else 1); mecha(P, N, lambda w: larg * abertura * min(1, .10 + (w / ponta) ** .8) * (.55 + .75 * math.sin(math.pi * min(1, .12 + w * .75)) - .55 * max(0, w - .75) / .25), lambda w: .0042 * min(1, w / .1 + .08) * (.35 + .65 * math.sin(math.pi * min(1, .1 + w * .9))), t)
def solta(P, larg, esp, t, k=5, normal=None, colado=0):
    P = curva([V(p) for p in P], k); N = []
    if colado:  # nunca passa por dentro da cabeça
        for _ in range(3):
            for i, p in enumerate(P):
                q, n = pousar(p, 0); d = (p - q).dot(n)
                if d < colado: P[i] = q + n * colado
            P = [P[0]] + [(P[i - 1] + 2 * P[i] + P[i + 1]) / 4 for i in range(1, len(P) - 1)] + [P[-1]]
    for p in P: _, n = pousar(p, 0); N.append((n * .6 + V((0, -1, .1)) * .4).normalized() if normal is None else V(normal))
    mecha(P, N, larg, esp, t)
fino = lambda l: (lambda w: l * (.55 + .45 * math.sin(math.pi * min(1, w * 1.1 + .1))) * (1 - w ** 3.2) + .0002); ab = lambda e: (lambda w: e * (1 - w ** 2.5) + .0002)
# franja lateral: sai do repartido e varre a testa para o lado esquerdo dela
def naTesta(x, z, f): h = av.ray_cast(V((x, -.4, z)), V((0, 1, 0))); return (h[0] + h[1] * f) if h[0] else V((x, -.09, z))

R_ = rng.random; U_ = rng.uniform
# corpo inteiro, para os cabelos compridos caírem por fora dos ombros
_co = O['Corpo']; _gb = _co.vertex_groups['body'].index; _ok = [any(g.group == _gb for g in v.groups) for v in _co.data.vertices]; _ix = {}; _v, _f = [], []
for p in _co.data.polygons:
    if all(_ok[i] for i in p.vertices): _f.append([_ix.setdefault(i, len(_ix)) for i in p.vertices])
_v = [None] * len(_ix)
for i, k in _ix.items(): _v[k] = _co.data.vertices[i].co.copy()
corpo_ = BVHTree.FromPolygons(_v, _f)
def fora(P, folga, voltas=3, arv=None):
    """empurra os pontos para fora do corpo e alisa o caminho"""
    for _ in range(voltas):
        for i, p in enumerate(P):
            q, n, _, _ = (arv or corpo_).find_nearest(p); fl = folga(i / (len(P) - 1)) if callable(folga) else folga; d = (p - q).dot(n)
            if d < fl: P[i] = q + n * fl
        P = [P[0]] + [(P[i - 1] + 2 * P[i] + P[i + 1]) / 4 for i in range(1, len(P) - 1)] + [P[-1]]
    return P
def normais(P, c=None):
    c = c or V((0, CY + .01, zo + .02)); N = []
    for p in P: k = V((c.x, c.y, min(p.z, c.z))); N.append((p - k).normalized())
    return N
def topo_de(x, y): h = av.ray_cast(V((x, y, topo + .2)), V((0, 0, -1))); return h[0] if h[0] else V((x, y, topo))
def tira(P, larg, esp, t, n=5, k=4): P = curva(P, k); mecha(P, normais(P), larg, esp, t, n)
ponta_ = lambda l, a=.5, f=2.2: (lambda w: l * min(1, .25 + w / .12) * (1 - max(0, w - a) / (1 - a)) ** (1 / f) + .0002); grossa_ = lambda e: (lambda w: e * min(1, .3 + w / .1) * (1 - w ** 3) + .0002)

def comprido(fim, franja, part=-.012, volume=.010, curva_dentro=0, n=(46, 62)):
    """cai do repartido por cima da cabeça até a altura fim (em relação aos olhos)"""
    for camada, qtd in enumerate(n):
        for i in range(qtd):
            lado = 1 if i % 2 else -1; u = (i // 2 + U_(.1, .9)) / (qtd / 2); y0 = -.084 + .118 * u; x0 = part + lado * U_(.001, .004); a = topo_de(x0, y0); a = a + (a - V((0, CY, zo + .03))).normalized() * (.001 + .003 * camada)
            phi = (.70 + 2.42 * u ** .9) * lado; vol = volume * (.55 + .45 * camada) + .003 * R_(); f = fim + U_(-.012, .010) - (.010 if u > .7 else 0); P = [a]
            for z, k in ((zo + .062, .55), (zo + .020, 1), (zo - .030, 1.15), (zo - .075, 1.15)):
                if abs(phi) < 1.12 and z < zo + .05: phi = lado * min(1.14, abs(phi) + .30)  # contorna o rosto
                if z < zo + f + .012: break
                d = V((math.sin(phi), -math.cos(phi), 0)); h = av.ray_cast(V((0, CY, max(z, zo - .035))) + d * .25, -d); b = (h[0] if h[0] else V((0, CY, z)) + d * .075); b = V((b.x, b.y, z)) + d * (vol * k + .004); P.append(b)
            z = P[-1].z - .055; base = P[-1].copy(); d = V((math.sin(phi), -math.cos(phi), 0))
            while z > zo + f: q = base + d * (-.006 if abs(phi) < 1.5 else .004); P.append(V((q.x, q.y, z))); base = P[-1]; z -= .055
            fimp = V((base.x, base.y, zo + f)) - d * curva_dentro; P.append(fimp); P = fora(curva(P, 3), lambda w: .0035 + vol * .55 + (.010 if w > .55 and fim < -.13 else 0)); P[0] = a
            if min(p.z for p in P) < zo + f - .02 or max((P[j + 1] - P[j]).length for j in range(len(P) - 1)) > .10: continue
            l = (.0125 if not camada else .0085) * U_(.8, 1.15); mecha(P, normais(P), ponta_(l, .72, 2.4), grossa_(.0042), (.25 if not camada else .45) + .45 * R_(), 5)
    if franja == 'lado':  # varre a testa a partir do repartido
        for lado in (1, -1):  # cobre o alto da testa e se junta às mechas da lateral
            for camada in (0, 1):
                for i in range(26):
                    k = i / 25; ph = lado * (.26 + .78 * k); xe = raiz(lado * 1.20, -.030)
                    P = [topo_de(part + lado * .003, -.080 + .052 * k) + V((0, 0, .002)), raiz(ph * .86, .034 - .008 * k), raiz(ph, .007) + V((lado * .001, -.002, 0)), raiz(lado * (1.05 + .05 * k), -.004 - .010 * (1 - k)) + V((lado * .006, -.004, 0)), V((xe.x + lado * .008, xe.y - .004 + .012 * k, zo - .036)), V((xe.x + lado * (.010 - curva_dentro * .6), xe.y - .002 + .014 * k, zo + max(fim, -.17) + .010 * (1 - k)))]
                    solta(P, ponta_(.0105 - .003 * camada, .75, 2.4), grossa_(.0030), .25 + .25 * camada + .45 * R_(), 5, colado=.0030 + .0022 * camada + .0015 * R_())
        for i in range(26):
            k = i / 25; lado = 1; P = [topo_de(part + .003, -.070 - .012 * k) + V((0, -.002, .004)), naTesta(part + .016 + .010 * k, zo + .078 - .004 * k, .010), naTesta(part + .042 + .006 * k, zo + .056 - .014 * k, .009), raiz(1.02 + .10 * k, .000 - .022 * k) + V((.006, -.006, 0)), raiz(1.20, -.018 - .030 * k) + V((.010, -.008, -.010 * k))]; solta(P, fino(.0064), ab(.0028), .5 + .5 * R_(), 5, colado=.0045 + .002 * R_())
        for i in range(14):
            k = i / 13; P = [topo_de(part - .003, -.070 - .010 * k) + V((0, -.002, .003)), naTesta(part - .012 - .008 * k, zo + .076, .008), raiz(-.80 - .1 * k, -.006 - .010 * k) + V((-.004, -.005, 0)), raiz(-1.14, -.012 - .028 * k) + V((-.009, -.007, 0))]; solta(P, fino(.0062), ab(.0028), .5 + .5 * R_(), 5, colado=.0045 + .002 * R_())

def rabo():
    global COQUE
    for i in range(48): puxada((i + .5) / 48 * math.tau - math.pi, .0040, .0115, .30 + .15 * R_())
    for i in range(70): puxada((i + U_(.2, .8)) / 70 * math.tau - math.pi, .0066 + .0024 * R_(), .0068 + .003 * R_(), .45 + .45 * R_(), U_(-.006, 0))
    c0 = COQUE + CN * .006
    for i in range(64):  # o rabo sobe um pouco e cai pelas costas
        az = U_(0, math.tau); r = .011 * math.sqrt(R_()); o_ = V((math.cos(az), 0, math.sin(az))) * r; ab_ = V((math.cos(az), .35 * math.sin(az), 0)); f = U_(-.150, -.105)
        P = [c0 + o_ * .8, c0 + CN * .022 + V((0, .018, .004)) + o_ * 1.5, c0 + V((0, .058, -.010)) + ab_ * .020, V((c0.x, c0.y + .070, zo + .010)) + ab_ * .026, V((c0.x, c0.y + .060, zo - .050)) + ab_ * .026, V((c0.x, c0.y + .052, zo + f)) + ab_ * .012]; P = curva(P, 4); mecha(P, [(ab_ + V((0, .35, 0))).normalized()] * len(P), ponta_(.0088 * U_(.8, 1.1), .6), grossa_(.0044), .4 + .55 * R_(), 5)
    for i in range(30):  # franja reta e leve
        k = i / 29 * 2 - 1; P = [raiz(k * .62, .014) + V((0, 0, .003)), naTesta(k * .040, zo + .064, .0075), naTesta(k * .046 + U_(-.003, .003), zo + .043 + .004 * abs(k) + U_(-.003, .003), .0055)]; solta(P, fino(.0052), ab(.0022), .5 + .5 * R_(), 4, colado=.0035)
    for s in (1, -1):
        for i in range(7): j = U_(-1, 1); a = raiz(s * (1.10 + .02 * i), .004) + V((s * .003, -.002, 0)); c = U_(.050, .082); solta([a, a + V((s * .007, -.007, -c * .4)), a + V((s * (.006 + .002 * j), -.010, -c))], fino(.0030), ab(.0016), .5 + .5 * R_(), 5)

def curto(lado_, alto_, onda, frente, dens=1.0, comp=1.0):
    """cortes curtos: laterais rentes, topo mais longo. frente: para onde o topo é penteado (x, y)"""
    tem = []
    NF, NW = int(84 * dens), 15
    for phi_i in range(NF):
        for fila in range(NW):
            phi = (phi_i + U_(0, 1)) / NF * math.tau - math.pi; b0 = raiz(phi, .001); w = (fila + U_(0, .9)) / NW; alvo = V((0, .012, topo)); q = b0.lerp(alvo, w); q += (q - V((0, CY, zo + .02))).normalized() * .10 * math.sin(math.pi * min(1, w)); p, n = pousar(q, .0006)
            z_ = b0.z + (topo - b0.z) * w
            if z_ < zo + .035:  # nuca e laterais: projeção reta, para não pular a curva da nuca
                d_ = V((math.sin(phi), -math.cos(phi), 0)); h_ = av.ray_cast(V((0, CY, z_)) + d_ * .25, -d_)
                if h_[0]: p, n = h_[0] + h_[1] * .0006, h_[1]
            if 1.20 < abs(phi) < 1.72 and p.z < zo + .020: continue  # orelha
            al = min(1, max(0, (p.z - zo - .035) / .055)); (tem.append((p, n, phi, w)) if R_() > .62 * al else None)
    for p, n, phi, w in tem:
        alto = min(1, max(0, (p.z - zo - .035) / .055)); alto = alto * alto * (3 - 2 * alto); ks_ = min(1, max(0, (p.y + .015) / .06)); dfre = V((frente[0], frente[1], 0)) * (1 - ks_) + V((0, .9, -.5)) * ks_; baixo_ = V((0, .55, -1)); t = (dfre * alto + baixo_ * (1 - alto)); t = (t - n * t.dot(n)); t = t.normalized() if t.length > 1e-4 else V((0, 1, 0)); t = (t + n.cross(t) * U_(-.20, .20)).normalized()
        L_ = comp * (lado_ + (alto_ - lado_) * alto) * U_(.8, 1.15) * (.55 if 1.05 < abs(phi) < 1.80 and p.z < zo + .045 else 1); lev = .03 + .24 * alto * (1 - .6 * ks_); P = []; m = 6 if alto > .3 else 4
        for i in range(m): s_ = i / (m - 1); c = p + t * L_ * s_ + n * (L_ * lev * math.sin(min(1, s_ * 1.25) * math.pi * .62) + .001); c += n.cross(t) * onda * L_ * .22 * math.sin(s_ * 7 + phi * 3); P.append(c)
        P = fora(P, lambda s_: .0012 + .0035 * alto * min(1, s_ * 3), 1, av); N = [n] + [(P[i] - V((0, CY, zo + .015))).normalized() for i in range(1, m)]; mecha(P, N, ponta_((.0030 + .0078 * alto) * U_(.8, 1.2), .15 + .35 * alto, 1.25 + .95 * alto), grossa_(.0008 + .0026 * alto), .22 + .22 * alto + .5 * R_(), 3 if alto < .3 else 5)

def topete():
    curto(.016, .024, .15, (0, 1), dens=1.05)
    alt = .026 if ficha.ID == 'caio' else .019
    for i in range(150):  # o topo nasce na testa, sobe, vira para trás e assenta na cabeça
        k = U_(-1, 1); f = R_(); a = raiz(k * .80, .001).lerp(topo_de(k * .050, .020), f * .80); a, n = pousar(a, .0008); h = alt * (1 - .30 * k * k) * (1 - .45 * f) * U_(.85, 1.1); L_ = U_(.080, .105) * (1 - .30 * f); P = [a, a + V((0, -.007 * (1 - f) ** 2, h * .72))]
        for q in (.35, .62, .85, 1.05):
            y = a.y + L_ * q; x = a.x * (1 - .10 * q) + .008 * k * q; c = topo_de(x, y)
            if c.z < topo - .050: break
            m_ = (c - V((0, CY + .015, zo + .02))).normalized(); P.append(c + m_ * (h * (1 - .72 * q ** 1.6) + .0022))
        if len(P) < 4: continue
        P = curva(P, 3); P = [P[0]] + [(P[j - 1] + 2 * P[j] + P[j + 1]) / 4 for j in range(1, len(P) - 1)] + [P[-1]]; mecha(P, normais(P), ponta_(.0092 * U_(.8, 1.15), .62, 2.0), grossa_(.0034), .30 + .6 * R_(), 5)

def cachos():
    ct = V((0, CY + .022, zo + .042)); RX, RY, RZ = .112, .112, .108
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1, location=ct, segments=28, ring_count=18); nu = bpy.context.object; nu.scale = (RX * .80, RY * .84, RZ * .84); nu.name = 'CabeloNucleo'; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); me_ = nu.data
    for v in me_.vertices:  # abre o rosto
        w_ = v.co + ct
        if w_.y < -.055 and w_.z < zo + .062: v.co.y = max(v.co.y, -.020 - ct.y)
    n = 0; ouro = math.pi * (3 - math.sqrt(5)); T_ = 520
    for i in range(T_):
        z_ = 1 - 2 * (i + .5) / T_; r_ = math.sqrt(1 - z_ * z_); a_ = i * ouro; d = V((math.cos(a_) * r_, math.sin(a_) * r_, z_)); p = ct + V((d.x * RX, d.y * RY, d.z * RZ)) * U_(.86, 1.0); phi = math.atan2(p.x, -(p.y - CY))
        rosto = abs(phi) < 1.02 and p.z < zo + .066 + .010 * math.cos(phi * 2); pesc = p.z < zo - .058
        if rosto or pesc: continue
        u = d.orthogonal().normalized(); w = d.cross(u); r = U_(.0085, .0125); fase = U_(0, math.tau); tomb = V((U_(-.5, .5), U_(-.5, .5), U_(-.9, .1))); eixo_ = (d * .55 + tomb).normalized(); u = eixo_.orthogonal().normalized(); w = eixo_.cross(u); L_ = U_(.022, .032); P, N = [], []
        for k in range(13): s_ = k / 12; an = fase + s_ * math.tau * 1.45; rr = r * (1 - .35 * s_); q = p + eixo_ * L_ * (s_ - .5) + (u * math.cos(an) + w * math.sin(an)) * rr; P.append(q); N.append((u * math.cos(an) + w * math.sin(an)))
        mecha(P, N, lambda s_: .0062 * (math.sin(math.pi * (.12 + .80 * s_)) ** .5), lambda s_: .0040, .25 + .7 * R_(), 4); n += 1
    return nu

def pelos(tipo, comp, larg):
    """barba: fios curtos que nascem na pele e descem"""
    V_ = [v.co for v in pele.data.vertices]; fs_ = [p for p in pele.data.polygons if all(abs(V_[i].x) < .09 for i in p.vertices)]; area = 0; cand = []
    for p in fs_: c = sum((V_[i] for i in p.vertices), V()) / len(p.vertices); m = float(ficha.barba(tipo, abs(c.x), c.y, c.z, info)); (cand.append((p, m)) if m > .25 else None)
    pesos = np.array([p.area * m for p, m in cand]); pesos /= pesos.sum(); qt = {'bigode': 260, 'cavanhaque': 420}.get(tipo, 1050)
    for i in rng.choice(len(cand), qt, p=pesos):
        p, _ = cand[i]; vv = [V_[j] for j in p.vertices]; r1, r2 = R_(), R_(); c = (vv[0].lerp(vv[1], r1)).lerp(vv[-1].lerp(vv[-2], r1), r2); m = float(ficha.barba(tipo, abs(c.x), c.y, c.z, info))
        if m < .4: continue
        _, _, l1 = info['labios'][1]; bg = c.z > l1 - .001 and abs(c.x) < info['labios'][1][0] * 1.15; t = V((np.sign(c.x) * (.95 if bg else .10), -.12, -1 if not bg else -.55)); n = p.normal; t = (t - n * t.dot(n)).normalized(); L_ = comp * U_(.7, 1.15) * (.75 if bg else 1) * (.6 + .4 * m); P = [c + n * .0004, c + t * L_ * .45 + n * (.0016 + L_ * .14), c + t * L_ + n * (.0010 + L_ * .08)]; P = curva(P, 2); mecha(P, [n] * len(P), ponta_(larg * U_(.8, 1.2), .35, 1.7), grossa_(.0011), .30 + .65 * R_(), 3)

nu = None
if EST == 'coque':
    # camadas: por baixo mechas largas que fecham tudo, por cima mais finas e irregulares
    for i in range(44): puxada((i + .5) / 44 * math.tau - math.pi, .0042, .0120, .30 + .10 * rng.random())
    for i in range(66): puxada((i + rng.uniform(.2, .8)) / 66 * math.tau - math.pi, .0074 + .0026 * rng.random(), .0070 + .0032 * rng.random(), .45 + .4 * rng.random(), rng.uniform(-.006, .000), rng.uniform(0, .35))
    for i in range(40): puxada(rng.uniform(-math.pi, math.pi), .0112, .0028 + .002 * rng.random(), .6 + .4 * rng.random(), rng.uniform(0, .010), rng.uniform(.1, .5))
    # coque: voltas de mechas em torno de uma bola achatada
    cb = COQUE + CN * .025; E = V((.041, .040, .033))
    for i in range(30):
        inc = rng.uniform(-.75, .75); az = rng.uniform(0, math.tau); eixo = V((math.sin(inc) * math.cos(az), math.sin(inc) * math.sin(az), math.cos(inc))).normalized(); u = eixo.orthogonal().normalized(); w_ = eixo.cross(u); a0 = rng.uniform(0, math.tau); volta = rng.uniform(2.6, 4.6); lat = rng.uniform(-.75, .85); P, N = [], []
        for k in range(20):
            t = k / 19; a = a0 + volta * t; la = lat + .35 * (t - .5); d = (u * math.cos(a) + w_ * math.sin(a)) * math.cos(la) + eixo * math.sin(la); R = 1 + .05 * math.sin(i * 1.7) - .22 * (max(0, t - .8) / .2) ** 2 - .22 * (max(0, .2 - t) / .2) ** 2; P.append(cb + V((d.x * E.x, d.y * E.y, d.z * E.z)) * R); N.append(d)
        l = .0095 + .004 * rng.random(); mecha(P, N, lambda w: l * math.sin(math.pi * (.08 + .84 * w)) ** .5, lambda w: .0058 * math.sin(math.pi * (.08 + .84 * w)) ** .5, .4 + .5 * rng.random())
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1, location=cb, segments=24, ring_count=14); nu = bpy.context.object; nu.scale = E * .93; nu.name = 'CabeloNucleo'; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if LIA:
        # franja: sai do repartido, à direita dela, e abre para os dois lados, emoldurando o rosto
        for lado, n in ((1, 30), (-1, 18)):
            for i in range(n):
                k = i / (n - 1); j = rng.uniform(-1, 1); P = [raiz(-.30 + lado * (.02 + .10 * k), .024 - .003 * k) + V((0, .003, .004))]
                ab_ = .5 + .5 * k; larg_ = (.050 if lado > 0 else .024) * ab_
                x0 = -.027; P.append(naTesta(x0 + lado * (.006 + larg_ * .35), zo + .081 - .004 * k + .0012 * j, .0024 - .0004 * k)); P.append(naTesta(x0 + lado * (.010 + larg_ * .95), zo + .068 - .010 * k + .0015 * j, .0024 - .0004 * k))
                fim = lado * (1.05 + .10 * k); P.append(raiz(fim, .006 - .016 * k) + V((lado * .006, -.006, 0))); c = rng.uniform(.030, .062) if k > .55 else rng.uniform(.010, .025)
                e = raiz(lado * 1.20, -.004) + V((lado * (.006 + .003 * j), -.008, -c)); P.append(e)
                solta(P, fino(.0066 - .002 * abs(j)), ab(.0021), .5 + .5 * rng.random(), 6, colado=.0015 + .0012 * rng.random())
        # preenche entre a raiz e a franja, para não sobrar uma faixa de pele
        for lado, n in ((1, 20), (-1, 12)):
            for i in range(n):
                k = i / (n - 1); desce = .002 + (.017 if lado > 0 else .011) * k; P = []
                for q in range(7):
                    t = q / 6; phi = -.30 + lado * .04 + (lado * 1.12 - (-.30 + lado * .04)) * t; P.append(raiz(phi, .006 - desce * math.sin(math.pi * min(1, .12 + t * .82)) ** .8))
                solta(P, fino(.0062), ab(.0018), .45 + .5 * rng.random(), 4, colado=.0010 + .0008 * rng.random())
        # mechas soltas nas têmporas e na nuca
        for s in (1, -1):
            for i in range(6):
                j = rng.uniform(-1, 1); a = raiz(s * (1.16 + .05 * i / 5), .002) + V((s * .003, 0, 0)); c = rng.uniform(.055, .095); P = [a, a + V((s * .007, -.006, -c * .3)), a + V((s * (.008 + .002 * j), -.010, -c * .65)), a + V((s * (.002 + .003 * j), -.012 + .003 * j, -c))]; solta(P, fino(.0024 + .001 * rng.random()), ab(.0014), .6 + .4 * rng.random(), 5)
        for i in range(16): phi = rng.uniform(2.2, 4.05); a = raiz(((phi + math.pi) % math.tau) - math.pi, .002); solta([a, a + V((math.sin(phi) * .006, .004, -.014)), a + V((math.sin(phi) * .004, .002, -.014 - rng.uniform(.002, .014)))], fino(.0010), ab(.0006), .6, 4)
        for i in range(16): # pontas arrepiadas no coque
            az = rng.uniform(0, math.tau); el = rng.uniform(.2, 1.3); d = V((math.cos(az) * math.cos(el), math.sin(az) * math.cos(el), math.sin(el))); a = cb + V((d.x * E.x, d.y * E.y, d.z * E.z)) * .95; g = d.cross(V((0, 0, 1))).normalized() * rng.uniform(-.012, .012); solta([a, a + d * .010 + g * .5, a + d * .016 + g * 1.5 - V((0, 0, .003))], fino(.0022), ab(.0012), .7, 4, d.cross(g).normalized())
    else:
        for s in (1, -1):
            for i in range(5): j = U_(-1, 1); a = raiz(s * (1.14 + .03 * i), .002) + V((s * .003, 0, 0)); c = U_(.035, .060); solta([a, a + V((s * .005, -.006, -c * .5)), a + V((s * (.004 + .002 * j), -.007, -c))], fino(.0022), ab(.0012), .6 + .4 * R_(), 5)
elif EST == 'longo': comprido(-.265 if ficha.ID == 'bia' else -.235, 'lado', -.016 if ficha.ID == 'bia' else .010)
elif EST == 'chanel': comprido({'dora': -.082, 'iris': -.098, 'julia': -.078}.get(ficha.ID, -.09), 'lado', {'julia': -.026, 'iris': -.018}.get(ficha.ID, -.014), volume=.014, curva_dentro=.016)
elif EST == 'rabo': rabo()
elif EST == 'cachos': nu = cachos()
elif EST == 'topete': topete()
elif EST == 'ondulado': curto(*{'teo': (.024, .056, .8, (.7, -.55)), 'leo': (.018, .054, .5, (.9, -.35)), 'rui': (.013, .040, 1.9, (.4, -.5))}.get(ficha.ID, (.02, .055, 1, (.5, -.7))), dens=1.15)
if F.get('barba') and F['barba'] != 'rala': pelos(F['barba'], {'teo': .016, 'gil': .011}.get(ficha.ID, .010), .0021)
CA, CB = [np.array(srgb(F['cabelo'][k])) for k in ('cor', 'luz')]; CB = CA * .35 + CB * .65; CA = CA * .8 + CB * .2
if not vs: vs, fs, uvs, tom = [V((0, 0, 1.4)), V((0, .0001, 1.4)), V((0, 0, 1.4001))], [(0, 1, 2)], [(0, 0)] * 3, [.5] * 3  # cabeça raspada
me = bpy.data.meshes.new('Cabelo'); me.from_pydata([tuple(v) for v in vs], [], fs); o = O.new('Cabelo', me); sc.collection.objects.link(o); u = me.uv_layers.new(name='UVMap').data; c = me.color_attributes.new('Cor', 'BYTE_COLOR', 'CORNER').data
for l in me.loops:
    u[l.index].uv = uvs[l.vertex_index]; v = vs[l.vertex_index]; t = .62 + .55 * tom[l.vertex_index]; c[l.index].color = (min(1, t), min(1, t), min(1, t), 1) if LIA else (*[CA[k] + (CB[k] - CA[k]) * min(1, max(0, (tom[l.vertex_index] - .25) / .8)) for k in range(3)], 1)
for p in me.polygons: p.use_smooth = True
# textura de fios
import numpy.random as npr
W, H = 1024, 512; g = npr.default_rng(5); col = np.zeros(W)
for f, a in ((380, .32), (140, .36), (40, .36)): x = g.random(f); col += a * np.interp(np.linspace(0, f, W, endpoint=False), np.arange(f + 1), np.r_[x, x[0]])
col = (col - col.min()) / (col.max() - col.min()); long = np.interp(np.linspace(0, 8, H), np.arange(9), np.r_[g.random(8), 0][list(range(8)) + [0]])[:, None]; M = np.clip(col[None] * .85 + .15 * long, 0, 1)
A, B_, L_ = (np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]) for h in (('2a130a', '5c2f15', '9a5c30') if LIA else ('8e8e8e', 'cccccc', 'ffffff'))); cor = A + (B_ - A) * np.clip(M * 1.25 + .15, 0, 1)[..., None] + (L_ - B_) * (np.clip(M - .62, 0, 1) * 1.7)[..., None]
def gravar(nome, a): im = bpy.data.images.new(nome, W, H); r = np.ones((H, W, 4), np.float32); r[..., :3] = a; im.pixels.foreach_set(r.ravel()); im.filepath_raw = tmp(nome + '.png'); im.file_format = 'PNG'; im.save(); return im
ic = gravar('cabelo_cor', cor); d = np.gradient(col) * W / 150; n = np.dstack([np.tile(-d, (H, 1)), np.zeros((H, W)), np.ones((H, W))]); n /= np.linalg.norm(n, axis=-1, keepdims=True); in_ = gravar('cabelo_nor', n * .5 + .5); in_.colorspace_settings.name = 'Non-Color'
m = principled('cabelo', rug=.52); nt = m.node_tree; p = next(x for x in nt.nodes if x.type == 'BSDF_PRINCIPLED'); t = nt.nodes.new('ShaderNodeTexImage'); t.image = ic; at = nt.nodes.new('ShaderNodeVertexColor'); at.layer_name = 'Cor'; mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1
nt.links.new(t.outputs[0], mx.inputs[6]); nt.links.new(at.outputs[0], mx.inputs[7]); nt.links.new(mx.outputs[2], p.inputs['Base Color']); t2 = nt.nodes.new('ShaderNodeTexImage'); t2.image = in_; nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(t2.outputs[0], nm.inputs['Color']); nt.links.new(nm.outputs[0], p.inputs['Normal']); me.materials.append(m)
if nu is None: bpy.ops.mesh.primitive_uv_sphere_add(radius=.001, location=(0, 0, 1.4), segments=4, ring_count=3); nu = bpy.context.object; nu.name = 'CabeloNucleo'
nu.data.materials.append(principled('nucleo', srgb('#1d0d07') if LIA else tuple(CA * .8), .8)); print('cabelo', len(vs), len(fs)); 
def peca(nome, linhas, mat, fecha_u=True, fecha_v=True):
    n, k = len(linhas), len(linhas[0]); vv = [tuple(p) for l in linhas for p in l]; ff = [(i * k + j, ((i + 1) % n) * k + j, ((i + 1) % n) * k + (j + 1) % k, i * k + (j + 1) % k) for i in range(n if fecha_u else n - 1) for j in range(k if fecha_v else k - 1)]
    m = bpy.data.meshes.new(nome); m.from_pydata(vv, [], ff); o = O.new(nome, m); sc.collection.objects.link(o); m.materials.append(mat); [setattr(p, 'use_smooth', True) for p in m.polygons]; return o
def tubo(nome, pts, r, mat, fecha=False, n=8, achata=1):
    L = []; m = len(pts)
    for i, p in enumerate(pts):
        a, b = pts[(i - 1) % m] if fecha or i else pts[0], pts[(i + 1) % m] if fecha or i < m - 1 else pts[-1]; t = (V(b) - V(a)).normalized(); u = t.cross(V((.05, 1, .08))).normalized(); w = t.cross(u); L.append([V(p) + u * math.cos(j / n * math.tau) * r + w * math.sin(j / n * math.tau) * r * achata for j in range(n)])
    return peca(nome, L, mat, fecha, True)
ox, oy, oz = info['olho_l']; orelha = max((v.co for v in pele.data.vertices if v.co.x > 0 and abs(v.co.z - oz + .01) < .03 and -.06 < v.co.y < .03), key=lambda c: c.x); print('orelha', orelha[:])
if F.get('oculos'):
    mo = principled('acess_' + F['oculos']['cor'], srgb(F['oculos']['cor']), .32); frente = min(naTesta(x, z, 0).y for x in (.012, ox, ox + .018) for z in (oz - .016, oz, oz + .012)); yb = frente - .0085; qd = F['oculos']['forma'] == 'quadrado'; cx_ = max(ox + .001, .031); RX, RZ = (.0275, .0205) if qd else (.0250, .0250); zc = oz - .0025
    def aro(s, k): a = k / 40 * math.tau; c, d = math.cos(a), math.sin(a); e = .42 if qd else 1; f = lambda q: math.copysign(abs(q) ** e, q); x = cx_ + RX * f(c); return V((s * x, yb + .38 * max(0, x - cx_ + .006) ** 1.35, zc + RZ * f(d)))
    for s in (1, -1):
        tubo('AcessAro', [aro(s, k) for k in range(40)], .0017, mo, True); lente = [aro(s, k) for k in range(40)]
        ax_ = aro(s, 3 if qd else 2); lat = orelha.x + .001; tubo('AcessHaste', [ax_, V((s * (abs(ax_.x) + .006), ax_.y + .006, ax_.z)), V((s * max(lat, abs(ax_.x) + .003), (ax_.y + orelha.y) / 2, oz + .010)), V((s * (lat + .001), orelha.y - .002, oz + .012)), V((s * (lat - .003), orelha.y + .016, oz - .006))], .0015, mo, achata=1.5)
    g = cx_ - RX; tubo('AcessPonte', [V((-g - .0005, yb + .0002, zc + .006)), V((-g * .5, yb - .0010, zc + .0095)), V((g * .5, yb - .0010, zc + .0095)), V((g + .0005, yb + .0002, zc + .006))], .0017, mo)
if F.get('extra'):
    fone = F['extra'] == 'fones'; mf = principled('acess_#cf3f63' if fone else 'acess_#22282a', srgb('#cf3f63' if fone else '#22282a'), .4); mp_ = principled('acess_#1c2022', srgb('#1c2022'), .75); alt = max((v for v in vs), key=lambda v: v.z if abs(v.y - orelha.y) < .02 and abs(v.x) < .02 else -1).z if vs else topo; larg_ = max(max([abs(v.x) for v in vs if abs(v.y - orelha.y) < .025 and abs(v.z - oz - .03) < .03] or [0]), orelha.x) + .003; zc = oz - .004; larg_ = min(larg_, .098 if EST in ('chanel', 'longo') else orelha.x + (.013 if fone else .006))
    arco = [V(((larg_ + .004) * math.copysign(abs(math.cos(a)) ** .72, math.cos(a)), orelha.y + .004, zc + .012 + (max(alt, topo + .004) + .007 - zc - .012) * math.sin(a) ** .78)) for a in [i / 32 * math.pi for i in range(33)]]
    tubo('AcessArco', arco, .0062 if fone else .0038, mf, achata=1.0, n=10)
    bx_ = larg_ - .012 if fone else orelha.x - .004
    for s in (1, -1):
        perfis = [(.0, .010), (.0, .024), (.004, .0265), (.014, .0265), (.019, .023), (.021, .012), (.021, .0)] if fone else [(.0, .008), (.0, .017), (.003, .019), (.010, .019), (.013, .016), (.0135, .0)]
        peca('AcessConcha', [[V((s * (bx_ + h), orelha.y + .004 + r_ * .92 * math.cos(k / 28 * math.tau), zc + r_ * 1.12 * math.sin(k / 28 * math.tau))) for k in range(28)] for h, r_ in perfis], mf, False, True); peca('AcessAlmofada', [[V((s * (bx_ - .006 + h), orelha.y + .004 + r_ * .92 * math.cos(k / 28 * math.tau), zc + r_ * 1.12 * math.sin(k / 28 * math.tau))) for k in range(28)] for h, r_ in ([(0, .012), (-.002, .020), (.002, .025), (.007, .025)] if fone else [(0, .008), (-.001, .014), (.002, .018), (.007, .018)])], mp_, False, True)
    if not fone: lb_ = info['labios'][0]; tubo('AcessHasteMic', curva([V((orelha.x + .004, orelha.y - .010, zc - .012)), V((orelha.x + .002, orelha.y - .050, zc - .042)), V((.050, lb_[1] + .006, lb_[2] - .002)), V((.034, lb_[1] - .006, lb_[2] - .002))], 5), .0014, mf); tubo('AcessMic', [V((.036, lb_[1] - .004, lb_[2] - .002)), V((.032, lb_[1] - .0075, lb_[2] - .002)), V((.026, lb_[1] - .0095, lb_[2] - .002))], .0042, mp_)
salvar('4.blend')
