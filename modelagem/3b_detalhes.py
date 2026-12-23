# Etapa 3b: acabamentos da roupa, tênis e joias.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comum import *
import numpy as np, bmesh, ficha
from mathutils.bvhtree import BVHTree
abrir('3a.blend'); sc = bpy.context.scene; dg = bpy.context.evaluated_depsgraph_get()
O = bpy.data.objects; pele, cam, cs, cl, rig = O['Colisor'], O.get('Camiseta'), O['Camisa'], O['Calca'], O['Esqueleto']
F = ficha.TODAS[ficha.ID]; TIPO, MANGA, ROLE = F['roupa']['tipo'], F['roupa']['manga'], F['roupa'].get('role'); COR = ficha.cores(); LIA = ficha.ID == 'lia'
for o in (pele, cl): o.modifiers.clear()
arv = {o.name: BVHTree.FromPolygons([v.co for v in o.data.vertices], [p.vertices for p in o.data.polygons]) for o in (pele, cam, cs, cl) if o}
osso = {b.name: (rig.matrix_world @ b.head_local, rig.matrix_world @ b.tail_local) for b in rig.data.bones}
MAT = {k: principled(k, srgb(c), r, m) for k, (c, r, m) in dict(camisa=(COR['camisa'], .85, 0), creme=(COR['baixo'], .85, 0), jeans=(COR['calca'], .9, 0), jeansClaro=(COR['barra'], .9, 0), tenis=(COR['tenis'], .8, 0), sola=(COR['sola'], .7, 0), cadarco=(COR['cadarco'], .7, 0), ouro=('#d99a2b', .25, 1), pedra=('#c0283f', .15, 0), couro=('#5a3520', .55, 0), gelo=('#d9f1f7', .4, 0), lapis=('#cf3f63', .5, 0)).items()}
def malha(nome, vs, fs, mat):
    m = bpy.data.meshes.new(nome); m.from_pydata([tuple(v) for v in vs], [], fs); m.validate(); o = O.new(nome, m); sc.collection.objects.link(o); m.materials.append(MAT[mat])
    bm = bmesh.new(); bm.from_mesh(m); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(m); bm.free()
    for p in m.polygons: p.use_smooth = True
    return o
def grade(nome, linhas, mat, fecha_u=False, fecha_v=False):
    """linhas: lista de perfis (cada um uma lista de pontos)"""
    n, k = len(linhas), len(linhas[0]); vs = [p for l in linhas for p in l]; fs = []
    for i in range(n if fecha_u else n - 1):
        for j in range(k if fecha_v else k - 1):
            a, b = i * k + j, ((i + 1) % n) * k + j; j2 = (j + 1) % k; fs.append((a, b, ((i + 1) % n) * k + j2, i * k + j2))
    return malha(nome, vs, fs, mat)
def anel(nome, centro, eixo, alvo, mat, perfil, n=56, limite=.16, alisa=5, ref=V((0, -1, 0)), amarrota=1, canelado=0):
    """banda em volta de um membro: perfil é uma lista (altura ao longo do eixo, afastamento do tecido)"""
    e = eixo.normalized(); u = (ref - e * ref.dot(e)).normalized(); w = e.cross(u); R = []
    for i in range(n):
        a = i / n * math.tau; d = u * math.cos(a) + w * math.sin(a); r = 0
        for dz in (-.008, 0, .008):
            o = centro + e * dz; hit = arv[alvo].ray_cast(o + d * .002, d, limite); r = max(r, hit[3] or 0)
        R.append(r)
    med = float(np.median([r for r in R if r])); R = [min(r or med, med * 1.3) for r in R]
    if amarrota > 1:
        for _ in range(6): R = [max(R[i - 1], R[i], R[(i + 1) % n]) for i in range(n)]
    for _ in range(alisa): R = [(R[i - 1] + 2 * R[i] + R[(i + 1) % n]) / 4 for i in range(n)]
    L = []
    for i in range(n):
        a = i / n * math.tau; d = u * math.cos(a) + w * math.sin(a); amassa = amarrota * (.0011 * math.sin(a * 5 + 1) + .0008 * math.sin(a * 11))
        can = canelado * (i % 2)
        L.append([centro + e * (h + amassa * 1.5) + d * (R[i] + f + amassa - (can if f > .004 else 0)) for h, f in perfil])
    return grade(nome, L, mat, True, True)
def tubo(nome, pts, r, mat, n=10, fecha=False):
    L = [];
    for i, p in enumerate(pts):
        a, b = pts[(i - 1) % len(pts)] if fecha or i else pts[0], pts[(i + 1) % len(pts)] if fecha or i < len(pts) - 1 else pts[-1]; t = (V(b) - V(a)).normalized(); u = t.cross(V((.13, .27, 1))).normalized(); w = t.cross(u)
        rr = r(i / (len(pts) - 1)) if callable(r) else r; L.append([V(p) + (u * math.cos(j / n * math.tau) + w * math.sin(j / n * math.tau)) * rr for j in range(n)])
    return grade(nome, L, mat, fecha, True)
def suavizado(pts, k=6):
    out = []; P = [V(p) for p in pts]
    for i in range(len(P) - 1):
        a, b, c, d = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
        for j in range(k): t = j / k; out.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out + [P[-1]]

# tira o que fica escondido: camiseta e pele sob a camisa e a calça
def aparar(o, cobre, dist, guarda):
    bm = bmesh.new(); bm.from_mesh(o.data); bm.normal_update(); some = []
    for v in bm.verts:
        if all(arv[c].ray_cast(v.co - v.normal * .001, (v.normal + V(d) * .55).normalized(), dist)[0] is not None for c in cobre for d in guarda): some.append(v)
    some = set(some); bmesh.ops.delete(bm, geom=[f for f in bm.faces if all(v in some for v in f.verts)], context='FACES'); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); bm.to_mesh(o.data); bm.free(); print(o.name, len(o.data.vertices))
seis = [(1, 0, 0), (-1, 0, 0), (0, 0, 1), (0, 0, -1), (0, 0, 0)]
if cam: aparar(cam, ['Camisa'], .06, seis)
zp, zq = osso['neck_01'][0].z, osso['thigh_l'][0].z

if not LIA:
    from scipy_mini import borrar
    # frente do peito: o pano vira uma superfície lisa, sempre à frente do corpo
    passo = .003; X = np.arange(-.186, .1861, passo); Z = np.arange(zp - .36, zp - .02, passo); Hs = np.full((len(Z), len(X)), np.nan); Hc = Hs.copy()
    for i, z in enumerate(Z):
        for j, x in enumerate(X):
            for H, n_ in ((Hs, 'Colisor'), (Hc, 'Camisa')):
                h = arv[n_].ray_cast(V((x, -.6, z)), V((0, 1, 0)))
                if h[0] and h[0].y < .02: H[i, j] = h[0].y
    g_ = {'aberta': .010, 'camiseta': .009, 'moletom': .017}[TIPO]; Hs = np.where(np.isnan(Hs), .03, Hs); Hc = np.where(np.isnan(Hc), Hs - g_, Hc); alvo = borrar(np.minimum(borrar(Hc, 5), Hs - g_), 7)
    # tecido faz ponte entre os volumes: preenche um pouco os vales
    for _ in range(30): alvo = np.minimum(alvo, borrar(alvo, 3) + .0012)
    alvo = borrar(alvo, 5)
    def assentar(bm, dentro):
      for v in bm.verts:
        x, y, z = v.co
        if y < .0 and Z[0] < z < Z[-1] and abs(x) < .18:
            kx = max(0, min(1, (.150 - abs(x)) / .035)); kz = max(0, min(1, (z - Z[0]) / .06)) * max(0, min(1, (zp - .055 - z) / .035)); k = kx * kz
            if k > 0:
                a, b = (z - Z[0]) / passo, (x - X[0]) / passo; i, j = min(int(a), len(Z) - 2), min(int(b), len(X) - 2); a -= i; b -= j; yy = (alvo[i, j] * (1 - a) + alvo[i + 1, j] * a) * (1 - b) + (alvo[i, j + 1] * (1 - a) + alvo[i + 1, j + 1] * a) * b
                if abs(yy + dentro - y) < .05: v.co.y = y + (yy + dentro - y) * k
    if cam: bm = bmesh.new(); bm.from_mesh(cam.data); assentar(bm, .0065); bm.to_mesh(cam.data); bm.free(); arv['Camiseta'] = BVHTree.FromPolygons([v.co for v in cam.data.vertices], [p.vertices for p in cam.data.polygons])
    bm = bmesh.new(); bm.from_mesh(cs.data); assentar(bm, 0)
    # bainha de trás: sem a ponta que descia entre as pernas
    tras_ = [v for v in bm.verts if v.is_boundary and v.co.y > .02 and v.co.z < zq + .06 and .05 < abs(v.co.x) < .12]
    if tras_:
        zh = sorted(v.co.z for v in tras_)[len(tras_) // 2]; R_ = [v for v in bm.verts if v.co.y > -.01 and abs(v.co.x) < .075 and v.co.z < zq + .10]
        for v in R_: v.co.z = max(v.co.z, zh - .002) if v.is_boundary else max(v.co.z, zh + .001)
        for _ in range(70):
            novo = []
            for v in R_:
                viz = [e.other_vert(v).co for e in v.link_edges if e.is_boundary or not v.is_boundary]; k = min(1, (.075 - abs(v.co.x)) / .03) * min(1, max(0, (zq + .10 - v.co.z) / .04)); novo.append((v, v.co.lerp(sum(viz, V()) / len(viz), .7 * k)))
            for v, c in novo: v.co = c
        for v in R_:  # sempre por fora da calça
            q, n, _, _ = arv['Calca'].find_nearest(v.co); d = (v.co - q).dot(n)
            if d < .006 and (v.co - q).length < .04: v.co += n * (.006 - d)
    bm.to_mesh(cs.data); bm.free()
    # barra da calça reta e sem amassado
    zt = osso['foot_l'][0].z; bm = bmesh.new(); bm.from_mesh(cl.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < zt + .040], context='VERTS'); R_ = [v for v in bm.verts if v.co.z < zt + .15]
    for _ in range(25):
        novo = []
        for v in R_: viz = [e.other_vert(v).co for e in v.link_edges if e.is_boundary or not v.is_boundary]; novo.append((v, v.co.lerp(sum(viz, V()) / len(viz), .6 * min(1, (zt + .15 - v.co.z) / .06))))
        for v, c in novo: v.co = c
    bm.to_mesh(cl.data); bm.free()
    for o in (cs, cl): arv[o.name] = BVHTree.FromPolygons([v.co for v in o.data.vertices], [p.vertices for p in o.data.polygons])
# mangas: dobradas no cotovelo, com punho abotoado, com punho canelado ou curtas com bainha
CORTE = {}
for s in 'lr':
    a, b, c = osso['upperarm_' + s][0], osso['lowerarm_' + s][0], osso['hand_' + s][0]; e = (c - b).normalized()
    if MANGA == 'dobrada':
        anel('PunhoCamisa_' + s, b + e * .030, e, 'Camisa', 'camisa', [(-.026, .0025), (-.024, .0065), (0, .0085), (.017, .0075), (.021, .003), (.019, -.004), (0, -.003), (-.02, -.002)], limite=.12)
        anel('PunhoCamisa2_' + s, b + e * .030, e, 'Camisa', 'camisa', [(-.006, .008), (-.004, .0115), (.012, .0118), (.025, .0105), (.028, .006), (.026, .0), (.01, .004)], limite=.12); CORTE[s] = .020
    elif MANGA == 'longa':
        # o punho segue o pulso, não a manga bufante: a manga entra nele
        g = TIPO == 'moletom'; k = .0085 if g else .0060
        anel('PunhoCamisa_' + s, c - e * .026, e, 'Colisor', 'camisa', [(-.030, .001), (-.031, k + .001), (-.026, k + .0045), (0, k + .0038), (.022, k + .0032), (.026, k - .001), (.024, .0015), (0, .0015)], 72 if g else 56, .07, amarrota=.5, canelado=.0016 if g else 0); CORTE[s] = (c - b).length - .046
    # barra da calça dobrada, com o avesso mais claro
    k, t = osso['calf_' + s][0], osso['foot_' + s][0]; e = (t - k).normalized(); ct = t - e * .052
    anel('Barra_' + s, ct, e, 'Calca', 'jeansClaro', [(-.024, .001), (-.0235, .005), (0, .0075), (.02, .0072), (.023, .003), (.021, -.005), (0, -.003)], limite=.12, amarrota=1.2, alisa=12)
    # meia
    anel('Meia_' + s, t - e * .015, e, 'Colisor', 'creme', [(-.045, .002), (-.044, .004), (-.03, .0045), (0, .004), (.012, .0035), (.012, .001), (0, .001)], limite=.09)
# desfaz pregas que entraram em si mesmas
bm = bmesh.new(); bm.from_mesh(cs.data)
for _ in range(4): bmesh.ops.smooth_vert(bm, verts=[v for v in bm.verts if not v.is_boundary], factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
bm.to_mesh(cs.data); bm.free()
# alisa o degrau que a cintura da calça deixa na camisa
bm = bmesh.new(); bm.from_mesh(cs.data); zq = osso['thigh_l'][0].z
for _ in range(40):
    novo = {}
    for v in bm.verts:
        k = max(0, 1 - abs(v.co.z - (zq + .075)) / .075)
        if k and not v.is_boundary: viz = [e.other_vert(v).co for e in v.link_edges]; novo[v] = v.co.lerp(sum(viz, V()) / len(viz), .8 * k)
    for v, c in novo.items(): v.co = c
bm.to_mesh(cs.data); bm.free(); arv['Camisa'] = BVHTree.FromPolygons([v.co for v in cs.data.vertices], [p.vertices for p in cs.data.polygons])
# a manga termina escondida dentro do punho
bm = bmesh.new(); bm.from_mesh(cs.data); fora = []
for s, lim in CORTE.items():
    b, c = osso['lowerarm_' + s][0], osso['hand_' + s][0]; e = (c - b).normalized(); d_ = (c - b).length
    if MANGA == 'longa':  # afina até o punho, com um leve bufado antes dele
        for v in bm.verts:
            w = v.co - b; h = w.dot(e); r_ = w - e * h
            if v.co.x * b.x > 0 and h > d_ * .55 and r_.length < .13:
                q, n, _, _ = arv['Colisor'].find_nearest(v.co); alvo = q + (v.co - q).normalized() * (.0085 if TIPO == 'moletom' else .0055); k = max(0, min(1, (h - (lim - .040)) / .036)); k = k * k * (3 - 2 * k); v.co = v.co.lerp(alvo, k)
    fora += [v for v in bm.verts if (v.co - b).dot(e) > lim and (v.co - b).cross(e).length < .13 and v.co.x * b.x > 0]
bmesh.ops.delete(bm, geom=fora, context='VERTS'); bm.to_mesh(cs.data); bm.free(); arv['Camisa'] = BVHTree.FromPolygons([v.co for v in cs.data.vertices], [p.vertices for p in cs.data.polygons])
if TIPO == 'aberta':
    # gola: percorre a borda do decote da camisa
    bm = bmesh.new(); bm.from_mesh(cs.data); bm.normal_update()
    borda = {v for v in bm.verts if v.is_boundary}; ini = min((v for v in borda if v.co.x > 0 and v.co.y < -.02 and v.co.z < zp - .10), key=lambda v: abs(v.co.z - (zp - .115)) + abs(v.co.x - .07) * .3); tras = max(borda, key=lambda v: v.co.y + (v.co.z > zp - .03) * .2 - abs(v.co.x))
    def caminha(v, sobe):
        r, at, ant = [v], v, None
        for _ in range(2000):
            viz = [e.other_vert(at) for e in at.link_edges if e.is_boundary and e.other_vert(at) is not ant]
            if not viz: break
            px = max(viz, key=lambda q: q.co.z) if ant is None and sobe else viz[0]; ant, at = at, px; r.append(at)
            if at.co.x < 0 and at.co.y < -.02 and at.co.z < zp - .115: break
        return r
    c = caminha(ini, True); print('gola', len(c), c[0].co[:], c[-1].co[:]); pts = [v.co.copy() for v in c]; nor = [v.normal.copy() for v in c]; bm.free()
    comp = np.cumsum([0] + [(pts[i + 1] - pts[i]).length for i in range(len(pts) - 1)]); N = 72; T = np.linspace(0, comp[-1], N)
    pts = [V([np.interp(t, comp, [p[k] for p in pts]) for k in range(3)]) for t in T]
    for _ in range(6): pts = [pts[0]] + [(pts[i - 1] + 2 * pts[i] + pts[i + 1]) / 4 for i in range(1, N - 1)] + [pts[-1]]
    L = []
    for i in range(N):
        t = (pts[min(i + 1, N - 1)] - pts[max(i - 1, 0)]).normalized(); q, n, _, _ = arv['Colisor'].find_nearest(pts[i]); n = (n - t * n.dot(t)).normalized(); up = n.cross(t).normalized()
        if up.dot(V((0, 0, 1)) + (V((0, 0, pts[i].z)) + V((0, .02, 0)) - V((pts[i].x, pts[i].y, pts[i].z))).normalized()) < 0: up = -up
        s = abs(i / (N - 1) * 2 - 1); frente = max(0, (s - .55) / .45); alto = .030 * (1 - .75 * frente ** 1.5); desce = .034 + .026 * math.sin(math.pi * min(1, max(0, (s - .35) / .6))) ** 1.3 * (1 if s < .95 else (1 - s) / .05); fora = V((0, 0, -1)) * (1 - frente * .75) - up * frente * .75
        b, topo = pts[i] - up * .004 + n * .002, pts[i] + up * alto + n * (.004 + .003 * (1 - frente)); aba = topo + n * (.010) + fora * desce
        q, nn, _, _ = arv['Camisa'].find_nearest(aba); d = (aba - q).dot(nn if nn.dot(n) > 0 else -nn); aba = aba + n * max(0, .007 - d)
        meio = (topo + aba) / 2 + n * .006; L.append([b - n * .003, topo - n * .003, topo + up * .003 + n * .002, topo + n * .0065, meio, aba + n * .001, aba - n * .0025, meio - n * .003, topo + n * .002, b])
    grade('Gola', L, 'camisa', False, True).modifiers.new('s', 'SUBSURF').render_levels = 1
def laco_do_pescoco(o):
    """borda do decote, em ordem, como pontos lisos"""
    bm = bmesh.new(); bm.from_mesh(o.data); q = [v.co.copy() for v in bm.verts if v.is_boundary and v.co.z > zp - .11 and abs(v.co.x) < .12]; bm.free(); ce = V((0, sum(p.y for p in q) / len(q), 0)); q.sort(key=lambda p: math.atan2(p.x - ce.x, -(p.y - ce.y))); n = 72; A = [math.atan2(p.x, -(p.y - ce.y)) for p in q]; A3 = [a - math.tau for a in A] + A + [a + math.tau for a in A]; Q3 = q * 3
    p = [V([np.interp(-math.pi + i / n * math.tau, A3, [c[k] for c in Q3]) for k in range(3)]) for i in range(n)]
    for _ in range(8): p = [(p[i - 1] + 2 * p[i] + p[(i + 1) % n]) / 4 for i in range(n)]
    return p, ce
if TIPO == 'camiseta':  # gola canelada
    p, ce = laco_do_pescoco(cs); L = []
    for i, c in enumerate(p):
        d = V((c.x, c.y - ce.y, 0)).normalized(); q, n, _, _ = arv['Colisor'].find_nearest(c); n = n if n.dot(d + V((0, 0, .6))) > 0 else -n; t_ = (p[(i + 1) % 72] - p[i - 1]).normalized(); up = n.cross(t_).normalized(); up = up if up.dot(V((0, 0, 1)) - d * .7) > 0 else -up; b_ = q + n * .0045
        L.append([b_ + up * h + n * f for h, f in [(-.009, .0015), (-.008, .0042), (0, .0046), (.007, .0040), (.009, .0012), (.006, -.0014), (-.004, -.0014)]])
    grade('Gola', L, 'camisa', True, True)
if TIPO == 'moletom':  # capuz caído nas costas, bolso canguru, barra canelada e cordões
    p, ce = laco_do_pescoco(cs); L = []; m_ = 14
    for i, c in enumerate(p):
        a_ = -math.pi + i / 72 * math.tau; tr = (1 - math.cos(a_)) / 2; tr = tr ** 1.6  # 0 na frente, 1 atrás
        d = V((c.x, c.y - ce.y, 0)).normalized(); fr = max(0, math.cos(a_)) ** 3; rf, rh = .0105 + .022 * tr, .015 + .026 * tr; dobra_ = 1 + .10 * math.sin(a_ * 5 + .7) * (.3 + tr); ce_ = c + d * (rf * .55 + .012 * tr) + V((0, -.004 * fr, .008 + .004 * tr - .030 * fr))
        eixo = (V((0, 0, 1)) - d * (.35 + .75 * tr)).normalized(); lado = (d - eixo * d.dot(eixo)).normalized()
        anel_ = []
        for j in range(m_):
            b_ = j / m_ * math.tau; x_, y_ = math.cos(b_), math.sin(b_); q = ce_ + lado * x_ * rf * dobra_ * (1 - .15 * y_) + eixo * y_ * rh * dobra_; q2, n, _, _ = arv['Camisa'].find_nearest(q); n = n if n.dot(d + V((0, 0, .5))) > 0 else -n; f = (q - q2).dot(n)
            if f < -.004 and x_ > -.3: q = q2 + n * -.002
            anel_.append(q)
        L.append(anel_)
    o = grade('Capuz', L, 'camisa', True, True); m = o.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = 1
    # bico do capuz, deitado nas costas
    L = []; N1 = 24
    for i in range(N1):
        u = i / (N1 - 1) * 2 - 1; col = []
        for j in range(12):
            w = j / 11; larg = .116 * (1 - .10 * w) * math.sqrt(max(0, 1 - max(0, w - .35) ** 2 / .4225)) if w > .35 else .116 * (.94 + .06 * w / .35); x = u * larg; z = zp + .012 - .172 * w; h = arv['Camisa'].ray_cast(V((x, .6, z)), V((0, -1, 0))); y = h[0].y if h[0] else .06; cheio = (1 - abs(u) ** 2.6) * math.sin(math.pi * min(1, .22 + .78 * w)) ** .7 if w < 1 else 0; prega = .0022 * math.sin(w * 13 + abs(u) * 4) * cheio
            col.append(V((x, y + .002 + .046 * max(0, cheio) + prega, z)))
        L.append(col)
    o = grade('Capuz2', L, 'camisa'); m = o.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = 1
    zb = min(v.co.z for v in cs.data.vertices); yb = [v.co.y for v in cs.data.vertices if v.co.z < zb + .02 and abs(v.co.x) < .25]; yb = (min(yb) + max(yb)) / 2
    anel('BarraMoletom', V((0, yb, zb + .026)), V((0, 0, 1)), 'Camisa', 'camisa', [(-.030, -.010), (-.031, -.004), (-.028, .0005), (0, .0018), (.020, .0014), (.025, -.001), (.022, -.008), (0, -.010)], 128, .30, alisa=10, amarrota=.4, canelado=.0016)
if TIPO == 'moletom':
    bm = bmesh.new(); bm.from_mesh(cs.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < zb + .034 and abs(v.co.x) < .27], context='VERTS'); bm.to_mesh(cs.data); bm.free()
def naCamisa(x, z, f): h = arv['Camisa'].ray_cast(V((x, -.6, z)), V((0, 1, 0))); return h[0] + V((0, -f, 0)) if h[0] else V((x, -.15, z))
if TIPO == 'moletom':
    L = []; NB = 21
    for i in range(NB):
        u = i / (NB - 1) * 2 - 1; col = []
        for j in range(12):
            w = j / 11; larg = .098 if w < .30 else .098 - .038 * ((w - .30) / .70) ** .8; borda_ = min(1 - abs(u), w, 1 - w); col.append(naCamisa(u * larg, zb + .060 + .125 * w, .0012 + .0065 * min(1, borda_ * 8)))
        L.append(col)
    o = grade('BolsoMoletom', L, 'camisa')
    pf = max(p, key=lambda q: -q.y); pf = V((pf.x, pf.y, pf.z - .030))
    for s_ in (1, -1):
        x0 = s_ * .024; z0 = pf.z - .004; pts = [naCamisa(x0 + s_ * .004 * math.sin(k * 1.1), z0 - .0125 * k * (1 if s_ > 0 else 1.12), .0042 + (.010 if k == 0 else 0)) for k in range(10)]; tubo('Cordao', suavizado(pts, 3), .0021, 'cadarco', 7); tubo('Cordao', [pts[-1], pts[-1] + V((0, -.0005, -.013))], .0031, 'cadarco', 8)
# bainhas grossas na frente aberta e embaixo: dão espessura à camisa
bm = bmesh.new(); bm.from_mesh(cs.data); vis = set(); k = 0
for v0 in [v for v in bm.verts if v.is_boundary]:
    if v0 in vis: continue
    laco, at = [v0], v0; vis.add(v0)
    while True:
        px = [e.other_vert(at) for e in at.link_edges if e.is_boundary and e.other_vert(at) not in vis]
        if not px: break
        at = px[0]; vis.add(at); laco.append(at)
    if len(laco) > (200 if TIPO == 'aberta' else 60) and TIPO != 'moletom' and not (TIPO == 'camiseta' and sum(v.co.z for v in laco) / len(laco) > zp - .09): tubo(f'Bainha{k}', [v.co for v in laco[::3]], .0022 if TIPO == 'aberta' else .0017, 'camisa', 6, True); k += 1
bm.free()
# bolso, lápis e botões
if F['roupa'].get('bolso'):
    bx, bz = .098, zp - .073; L = []
    for i in range(9):
        u = i / 8 * 2 - 1; col = []
        for j in range(10):
            w = j / 9; bico = .010 * (1 - abs(u)) * (w == 0); borda_ = min(1 - abs(u), w, 1) ; col.append(naCamisa(bx + u * .030, bz - .036 + w * .070 - bico, .0015 + .0035 * min(1, borda_ * 6)))
        L.append(col)
    o = grade('Bolso', L, 'camisa'); m = o.modifiers.new('e', 'SOLIDIFY'); m.thickness = .002
    tubo('Lapis', [naCamisa(.107, zp - .063, .008), naCamisa(.109, zp - .038, .0115), naCamisa(.110, zp - .038, .0115) + V((.002, .002, .030))], .0032, 'lapis', 8)
if TIPO == 'aberta':
    for z in (zp - .028, zp - .103, zp - .178, zp - .253) if LIA else (zp - .150, zp - .215, zp - .280):
        x = next((x / 1000 for x in range(-20, -120, -1) if arv['Camisa'].ray_cast(V((x / 1000, -.6, z)), V((0, 1, 0)))[0] and (arv['Camisa'].ray_cast(V((x / 1000, -.6, z)), V((0, 1, 0)))[0].y < 0)), -.06) - .011; p = naCamisa(x, z, .001)
        bpy.ops.mesh.primitive_cylinder_add(radius=.0055, depth=.0025, location=p, rotation=(math.pi / 2, 0, 0), vertices=20); b = bpy.context.object; b.name = 'Botao'; b.data.materials.append(MAT['creme']); m = b.modifiers.new('b', 'BEVEL'); m.width = .0008; m.segments = 2
# gola da camiseta de baixo
if ROLE: anel('GolaCamiseta', V((0, osso['neck_01'][0].y * .5 + osso['head'][0].y * .5, zp + .034)), V((0, -.30, 1)), 'Colisor', 'creme', [(-.024, .003), (-.022, .0085), (-.004, .0105), (.010, .0095), (.016, .006), (.014, .002), (0, .003)], 72, .12, amarrota=1.0)
elif cam:
    bm = bmesh.new(); bm.from_mesh(cam.data); alto = [v for v in bm.verts if v.is_boundary and v.co.z > zp - .075 and abs(v.co.x) < .075 and v.co.y < -.035]; alto.sort(key=lambda v: math.atan2(v.co.x, -(v.co.y + .02)))
    if len(alto) > 12:
        p = [v.co.copy() for v in alto]
        for _ in range(14): p = [p[0]] + [(p[i - 1] + 2 * p[i] + p[i + 1]) / 4 for i in range(1, len(p) - 1)] + [p[-1]]
        tubo('GolaCamiseta', p, .0038, 'creme', 8, False)
    bm.free()
# tênis: o cabedal nasce do pé, a sola do contorno dele
for s, lado in (('l', 1), ('r', -1)):
    t = osso['foot_' + s][0]; bm = bmesh.new(); bm.from_mesh(pele.data); bm.normal_update()
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not (v.co.x * lado > .02 and v.co.z < t.z + .028 and abs(v.co.x - t.x) < .12)], context='VERTS'); m = bpy.data.meshes.new('Tenis_' + s)
    for v in bm.verts: v.co += v.normal * .007; v.co.z = max(v.co.z, .012)
    bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary]); bm.to_mesh(m); bm.free(); o = O.new('Tenis_' + s, m); sc.collection.objects.link(o); m.materials.append(MAT['tenis'])
    r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = .0035; r.use_smooth_shade = True; q = o.modifiers.new('s', 'SMOOTH'); q.factor = .6; q.iterations = 26
    d2 = bpy.context.evaluated_depsgraph_get(); m2 = bpy.data.meshes.new_from_object(o.evaluated_get(d2)); o.modifiers.clear(); o.data = m2; m2.materials.clear(); m2.materials.append(MAT['tenis'])
    for v in m2.vertices: # bico mais cheio
        f = max(0, min(1, (t.y - .07 - v.co.y) / .06)); v.co.z += .006 * f * (v.co.z > .02)
    xy = np.array([(v.co.x, v.co.y) for v in m2.vertices if v.co.z < .05]); ce = xy.mean(0); n = 64; R = []
    for i in range(n):
        a = i / n * math.tau; d = np.array((math.cos(a), math.sin(a))); R.append(((xy - ce) @ d - 14 * np.maximum(0, np.abs((xy - ce) @ np.array((-d[1], d[0]))) - .004)).max())
    for _ in range(3): R = [(R[i - 1] + 2 * R[i] + R[(i + 1) % n]) / 4 for i in range(n)]
    perf = [(0, 0, .3), (0, -.004, .95), (.003, -.0015, 1), (.017, .0005, 1), (.021, -.001, 1), (.022, -.005, 1), (.020, -.02, 1)]
    L = [[V((ce[0] + math.cos(i / n * math.tau) * (R[i] * k + f), ce[1] + math.sin(i / n * math.tau) * (R[i] * k + f), h)) for h, f, k in perf] for i in range(n)]; grade('Sola_' + s, L, 'sola', True)
    av = BVHTree.FromPolygons([v.co for v in m2.vertices], [p.vertices for p in m2.polygons])
    def emcima(x, y, f): h = av.ray_cast(V((x, y, .3)), V((0, 0, -1))); return h[0] + h[1] * f if h[0] else V((x, y, .06))
    for i in range(4): # cadarços
        y = t.y - .052 - i * .0185; cx = t.x + lado * (.006 + i * .003); tubo('Cadarco', suavizado([emcima(cx + k * .021, y + abs(k) * .004, .0015 + .002 * (1 - abs(k))) for k in (-1, -.5, 0, .5, 1)], 3), .0026, 'cadarco', 6)
    # borda do tênis no tornozelo
    arv['T' + s] = av
# colar, brincos e pulseiras
if F.get('colar'):
    cv = suavizado([(x, 0, zp - .012 - (.110 if ROLE else .062) * (1 - (abs(x) / .056) ** 1.6)) for x in (-.056, -.046, -.032, -.016, 0, .016, .032, .046, .056)], 5)
    def nafrente(x, z, f): h = [arv[k].ray_cast(V((x, -.6, z)), V((0, 1, 0))) for k in ('Camiseta', 'Camisa', 'Colisor') if k in arv]; h = [q for q in h if q[0]]; q = min(h, key=lambda q: q[3]); return q[0] + V((0, -f, 0))
    cv = [nafrente(p.x, p.z, .0022) for p in cv]; tubo('Colar', cv, .0011, 'ouro', 6); b = min(cv, key=lambda p: p.z)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.006, location=b + V((0, -.002, -.007)), segments=20, ring_count=14); g = bpy.context.object; g.scale = (.8, .5, 1.25); g.name = 'Pingente'; g.data.materials.append(MAT['pedra']); bpy.ops.object.shade_smooth()
if F.get('pulseiras'):
    e = (osso['hand_l'][0] - osso['lowerarm_l'][0]).normalized()
    for i, (m, r) in enumerate((('pedra', .0030), ('gelo', .0024), ('ouro', .0022))): anel(f'Pulseira{i}', osso['hand_l'][0] - e * (.020 + i * .008), e, 'Colisor', m, [(r * math.sin(a / 8 * math.tau), .0025 + r * math.cos(a / 8 * math.tau)) for a in range(8)], 40, .07, amarrota=0)
if F.get('brincos'):
    P = np.array([v.co for v in pele.data.vertices])
    for s in (1, -1): # brinco no lóbulo
        # a orelha é o ponto mais afastado do centro, na altura dos olhos; o lóbulo é a parte mais baixa dela
        zo = osso['head'][0].z; q = [p for p in P if p[0] * s > 0 and zo - .02 < p[2] < zo + .09 and -.07 < p[1] < .03]; xm = max(abs(p[0]) for p in q); lob = min((p for p in q if abs(p[0]) > xm - .009), key=lambda p: p[2]); c = V(lob) + V((s * .001, 0, -.0075)); print('lobulo', c[:])
        tubo('Brinco', [c + V((0, math.sin(a / 28 * math.tau) * .0088, math.cos(a / 28 * math.tau) * .0088)) for a in range(28)], .0014, 'ouro', 8, True)
salvar('3b.blend')
if os.environ.get('PREVIA'):
    O['Corpo'].hide_render = True; pele.data.materials.clear(); pele.data.materials.append(principled('p', srgb('#c08a62')))
    fotografar('p3b', [((0, -.02, 1.2), 1.7, 12, 5, 85), ((0, -.02, 1.2), 1.7, 60, 8, 85), ((.12, -.06, .06), .75, 40, 22, 85), ((0, -.02, .8), 4.6, 30, 5, 85)])
