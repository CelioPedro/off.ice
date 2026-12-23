# Etapa 3: roupa. Sai do próprio corpo, folgada, e cai com simulação de tecido para as dobras serem reais.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comum import *
import numpy as np, bmesh, ficha
F = ficha.TODAS[ficha.ID]
from mathutils.bvhtree import BVHTree
abrir('1.blend'); sc = bpy.context.scene; corpo = bpy.data.objects['Corpo']; rig = bpy.data.objects['Esqueleto']
gi = {g.index: g.name for g in corpo.vertex_groups}; membros = [{gi[g.group] for g in v.groups if g.weight > .01} for v in corpo.data.vertices]
P = np.array([v.co for v in corpo.data.vertices]); osso = {b.name: (rig.matrix_world @ b.head_local, rig.matrix_world @ b.tail_local) for b in rig.data.bones}
ehcorpo = np.array(['body' in m for m in membros])
# peito liso sob a roupa
liso = [i for i, m in enumerate(membros) if m & {'nipple', 'nippleTip'}]; viz = {i: set() for i in range(len(P))}
for e in corpo.data.edges: a, b = e.vertices; viz[a].add(b); viz[b].add(a)
CENTROS = [i for i, m in enumerate(membros) if 'nippleTip' in m] or list(liso); liso = set(liso)
for _ in range(2 if ficha.ID == 'lia' else 5): liso |= {j for i in liso for j in viz[i]}
for _ in range(40):
    N = {i: P[list(viz[i])].mean(0) for i in liso}
    for i, c in N.items(): P[i] = c
BRACO = ('upperarm', 'lowerarm', 'hand', 'index', 'middle', 'ring', 'pinky', 'thumb')
def so(n): bpy.ops.object.select_all(action='DESELECT'); n.select_set(True); bpy.context.view_layer.objects.active = n
def braco(p, lado):  # 0 no ombro, 1 no cotovelo, 2 no punho
    a, b, c = osso['upperarm_' + lado][0], osso['lowerarm_' + lado][0], osso['hand_' + lado][0]; p = V(p)
    t = (p - a).dot(b - a) / (b - a).length_squared; u = (p - b).dot(c - b) / (c - b).length_squared
    return t if t < 1 else 1 + max(0, u)

# colisor: só o corpo, sem os auxiliares
def copia(nome, manter, origem=corpo):
    """objeto novo só com as faces cujos vértices passam em manter(i)"""
    ok = np.array([bool(manter(i)) for i in range(len(P))]); me = origem.data; idx = {}; vs, fs = [], []
    for f in me.polygons:
        if all(ok[i] for i in f.vertices):
            for i in f.vertices:
                if i not in idx: idx[i] = len(vs); vs.append(P[i])
            fs.append([idx[i] for i in f.vertices])
    m = bpy.data.meshes.new(nome); m.from_pydata([tuple(v) for v in vs], [], fs); o = bpy.data.objects.new(nome, m); sc.collection.objects.link(o)
    for p in m.polygons: p.use_smooth = True
    return o
pele = copia('Colisor', lambda i: ehcorpo[i])
bvh = BVHTree.FromObject(pele, bpy.context.evaluated_depsgraph_get())

def ajustar(o, folga, suavizar, lisos=()):
    """afasta do corpo e alisa, para o tecido não colar na anatomia"""
    bm = bmesh.new(); bm.from_mesh(o.data); bm.normal_update()
    for v in bm.verts: v.co += v.normal * folga(v.co)
    for _ in range(suavizar):
        novo = {}
        for v in bm.verts:
            viz = [e.other_vert(v).co for e in v.link_edges if (not v.is_boundary) or e.is_boundary]
            novo[v] = v.co.lerp(sum(viz, V()) / len(viz), .5)
        for v, c in novo.items(): v.co = c
        for v in bm.verts:  # não deixa entrar no corpo
            loc, n, _, d = bvh.find_nearest(v.co); m = folga(v.co) * .75; s = (v.co - loc).dot(n)
            if s < m: v.co += n * (m - s)
    bm.to_mesh(o.data); bm.free()

def tecido(o, quadros, encolhe, preso, rigidez=.4, massa=.25, folga=.006):
    s = o.modifiers.new('sub', 'SUBSURF'); s.levels = s.render_levels = 2; so(o); bpy.ops.object.modifier_apply(modifier='sub')
    g = o.vertex_groups.new(name='preso')
    for v in o.data.vertices:
        w = preso(v.co)
        if w > 0: g.add([v.index], w, 'REPLACE')
    c = o.modifiers.new('pano', 'CLOTH'); q = c.settings; q.quality = 6; q.mass = massa; q.tension_stiffness = q.compression_stiffness = 18; q.shear_stiffness = 6; q.bending_stiffness = rigidez; q.air_damping = 2
    q.vertex_group_mass = 'preso'; q.pin_stiffness = 1; q.shrink_min = encolhe; c.collision_settings.distance_min = .003; c.collision_settings.collision_quality = 3; c.collision_settings.use_self_collision = False
    c.point_cache.frame_start = 1; c.point_cache.frame_end = quadros
    for f in range(1, quadros + 1): sc.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get(); m = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = m; sc.frame_set(1)
    # garantia: nada do pano dentro da pele
    for v in m.vertices:
        loc, n, _, d = bvh.find_nearest(v.co); s = (v.co - loc).dot(n)
        if s < folga: v.co += n * (folga - s)
    # bordas lisas, como uma bainha costurada
    bm = bmesh.new(); bm.from_mesh(m)
    for _ in range(14):
        novo = {v: v.co.lerp(sum((e.other_vert(v).co for e in v.link_edges if e.is_boundary), V()) / 2, .5) for v in bm.verts if v.is_boundary and sum(e.is_boundary for e in v.link_edges) == 2}
        for v, c in novo.items(): v.co = c
    for _ in range(3): bmesh.ops.smooth_vert(bm, verts=[v for v in bm.verts if any(e.other_vert(v).is_boundary for e in v.link_edges) and not v.is_boundary], factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.to_mesh(m); bm.free()
    print(o.name, len(m.vertices), [round(x, 3) for x in o.dimensions])

pele.modifiers.new('col', 'COLLISION'); pele.collision.thickness_outer = .002; pele.collision.cloth_friction = 8
zp = osso['neck_01'][0].z; zq = osso['thigh_l'][0].z; zj = osso['calf_l'][0].z; zt = osso['foot_l'][0].z; zc = osso['spine_02'][0].z
print('pescoco', zp, 'quadril', zq, 'joelho', zj, 'tornozelo', zt)
def lateral(i): return max(braco(P[i], 'l' if P[i][0] > 0 else 'r'), 0) if any(n.startswith(BRACO) for n in membros[i]) else 0
lat = np.array([lateral(i) if ehcorpo[i] else 9 for i in range(len(P))])
ax = osso['upperarm_l'][0].x

# peças de cima, conforme a ficha. 'Camisa' é sempre a de fora; 'Camiseta', a que aparece por baixo da aberta
R = F['roupa']; TIPO, MANGA, ROLE = R['tipo'], R['manga'], R.get('role'); PUNHO = 1.16 if MANGA == 'dobrada' else 1.90
BARRA = ficha.ID in ficha.BARRA
def gola_redonda(p, f=0): return zp - .006 + f - .55 * max(0, -p[1]) + 1.1 * max(0, abs(p[0]) - .050)
if TIPO == 'aberta':
    def camis(i): p = P[i]; return ehcorpo[i] and zq + .06 < p[2] < (zp + .050 if ROLE else gola_redonda(p)) and lat[i] < .12 and abs(p[0]) < ax * 1.12
    cam = copia('Camiseta', camis); ajustar(cam, lambda c: .004, 4)
    # camisa aberta: mangas até logo abaixo do cotovelo (dobradas) ou até o punho
    def camisa(i):
        p = P[i]; abre = .030 + .030 * max(0, min(1, (p[2] - zp + .143) / .2)) + .035 * max(0, min(1, (zp - .243 - p[2]) / .16))
        return ehcorpo[i] and zq - .085 < p[2] < zp + .03 - .25 * max(0, -p[1]) and lat[i] < PUNHO and not (p[1] < -.03 and abs(p[0]) < abre)
    cs = copia('Camisa', camisa); ajustar(cs, lambda c: (.008 if abs(c.x) > ax * .82 else .012) + .013 * max(0, min(1, (zp - .163 - c.z) / .2)), 8)
elif TIPO == 'camiseta':
    cam = None
    cs = copia('Camisa', lambda i: ehcorpo[i] and zq - .045 < P[i][2] < gola_redonda(P[i]) and lat[i] < .56); ajustar(cs, lambda c: (.011 if abs(c.x) > ax * .9 else .009) + .013 * max(0, min(1, (zp - .16 - c.z) / .2)), 8)
else:  # moletom: grosso, mais solto, preso na barra e nos punhos
    cam = None
    cs = copia('Camisa', lambda i: ehcorpo[i] and zq - .020 < P[i][2] < gola_redonda(P[i], .012) and lat[i] < PUNHO); ajustar(cs, lambda c: .017 + .008 * max(0, min(1, (zp - .16 - c.z) / .2)), 12)
# calça
def calca(i): p = P[i]; return ehcorpo[i] and zt + (.035 if BARRA else .014) < p[2] < zq + .105 and lat[i] < .01 + 9 * (p[2] < zq + .12) and abs(p[0]) < .30 and not (abs(p[0]) > .22 and p[2] > zq - .1)
cl = copia('Calca', calca); ajustar(cl, lambda c: .007 + .009 * max(0, min(1, (zj + .1 - c.z) / .3)), 5)
tecido(cl, 14, -.035, lambda c: 1 if c.z > zq + .06 else (.6 if c.z < zt + .06 else 0), .5)
cl.modifiers.new('col', 'COLLISION'); cl.collision.thickness_outer = .002
def segura(c):
    if c.z > zp - .035 and abs(c.x) < ax * .8: return 1
    b_ = max(braco(c, 'l' if c.x > 0 else 'r'), 0) if abs(c.x) > ax * .9 else 0
    if TIPO == 'moletom' and c.z < zq + .012 and abs(c.x) < .26: return .8
    return .5 if MANGA != 'curta' and b_ > PUNHO - .06 else 0
tecido(cs, 22, {'aberta': -.045, 'camiseta': -.040, 'moletom': -.070}[TIPO], segura, {'aberta': .3, 'camiseta': .22, 'moletom': .9}[TIPO], folga=.012 if TIPO == 'moletom' else .008)
def alisar_peito(o, raio, voltas):
    """o pano cai reto na frente do peito, sem franzir"""
    cs_ = [V(P[[i for i in CENTROS if P[i][0] * l > 0]].mean(0)) for l in (1, -1)]; bm = bmesh.new(); bm.from_mesh(o.data)
    alvo = [(v, min(1, 1.6 * (1 - min((v.co - c).length for c in cs_) / raio))) for v in bm.verts if not v.is_boundary and min((v.co - c).length for c in cs_) < raio]
    for _ in range(voltas):
        novo = [(v, v.co.lerp(sum((e.other_vert(v).co for e in v.link_edges), V()) / len(v.link_edges), .8 * k)) for v, k in alvo]
        for v, c in novo: v.co = c
    for v, k in alvo:
        loc, n, _, d = bvh.find_nearest(v.co); q = (v.co - loc).dot(n)
        if q < .004: v.co += n * (.004 - q)
    for _ in range(12):
        novo = [(v, v.co.lerp(sum((e.other_vert(v).co for e in v.link_edges), V()) / len(v.link_edges), .5 * k)) for v, k in alvo]
        for v, c in novo: v.co = c
    bm.to_mesh(o.data); bm.free()
if ficha.ID != 'lia': alisar_peito(cs, .085 if TIPO == 'moletom' else .070, 160)
if cam: s = cam.modifiers.new('sub', 'SUBSURF'); s.levels = 1; so(cam); bpy.ops.object.modifier_apply(modifier='sub')
for o, cor in ((cam, R.get('baixo', '#f4ecdc')), (cs, R['cor']), (cl, F['calca'])):
    if not o: continue
    o.data.materials.clear(); o.data.materials.append(principled(o.name, srgb(cor), .85))
salvar('3a.blend')
if os.environ.get('PREVIA'):
    corpo.hide_render = True; pele.data.materials.append(principled('p', srgb('#c08a62')))
    for f in pele.data.polygons: f.use_smooth = True
    fotografar('p3', [((0, -.02, 1.12), 2.3, 15, 5, 85), ((0, -.02, 1.12), 2.3, 60, 5, 85), ((0, -.02, 1.12), 2.3, 170, 5, 85), ((0, -.02, .5), 2.6, 25, 0, 85)])
