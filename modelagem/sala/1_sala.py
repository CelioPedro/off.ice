# Sala de reunião e corredor de chegada: modela, assa a luz e exporta. Roda no Blender: sh ../run.sh sala/1_sala.py
import bpy, math, random, os, sys, bmesh, mathutils, numpy as np
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); from comum import principled, srgb
V = mathutils.Vector; random.seed(4); D = bpy.data; bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; AQUI = os.path.dirname(os.path.abspath(__file__))
TMP = f"C:/Users/{os.environ['USERNAME']}/AppData/Local/Temp/office-sala"; ETAPA = os.environ.get('ETAPA', 'tudo'); SAIDA = os.path.join(AQUI, '../../public/modelos')
# material: (textura de cor, normal, repetição em metros, rugosidade, metal, emissão)
MATS = {'piso': ('piso_cor', 'piso_nor', (2.56, 1.28), .36, 0, 0), 'carvalho': ('carvalho_cor', 'carvalho_nor', (1.6, .8), .42, 0, 0), 'couro': (None, 'couro_nor', (.2, .2), .5, 0, 0), 'parede': (None, 'parede_nor', (.6, .6), .9, 0, 0), 'tecido': (None, 'tecido_nor', (.05, .05), .95, 0, 0),
    'liso': (None, None, (1, 1), .5, 0, 0), 'fosco': (None, None, (1, 1), .85, 0, 0), 'metal': (None, None, (1, 1), .18, 1, 0), 'luz': (None, None, (1, 1), 1, 0, 9), 'fora': (None, None, (1, 1), 1, 0, 2.2)}
M = {}
for n, (c, nn, r, ru, me, em) in MATS.items():
    m = D.materials.new(n); m.use_nodes = True; nt = m.node_tree; p = next(x for x in nt.nodes if x.type == 'BSDF_PRINCIPLED'); p.inputs['Roughness'].default_value = ru; p.inputs['Metallic'].default_value = me; vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Cor'; saida = vc.outputs[0]
    uv = nt.nodes.new('ShaderNodeUVMap'); uv.uv_map = 'UVMap'
    if c: t = nt.nodes.new('ShaderNodeTexImage'); t.image = D.images.load(f'{TMP}/{c}.png'); nt.links.new(uv.outputs[0], t.inputs[0]); mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; nt.links.new(t.outputs[0], mx.inputs[6]); nt.links.new(saida, mx.inputs[7]); saida = mx.outputs[2]
    if nn: t = nt.nodes.new('ShaderNodeTexImage'); t.image = D.images.load(f'{TMP}/{nn}.png'); t.image.colorspace_settings.name = 'Non-Color'; nt.links.new(uv.outputs[0], t.inputs[0]); k = nt.nodes.new('ShaderNodeNormalMap'); k.uv_map = 'UVMap'; k.inputs['Strength'].default_value = .7; nt.links.new(t.outputs[0], k.inputs['Color']); nt.links.new(k.outputs[0], p.inputs['Normal'])
    nt.links.new(saida, p.inputs['Base Color'])
    if em: nt.links.new(vc.outputs[0], p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = em
    M[n] = m
grupo = {'arq': [], 'mov': [], 'porta': [], 'tela': []}; G = ['arq']
def fecha(o, mat, cor, veio='x', suave=.6):
    """aplica tudo, dá cor, mapa em metros (com o veio na direção pedida) e guarda no grupo atual"""
    bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.object.convert(target='MESH'); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); me = o.data; me.materials.clear(); me.materials.append(M[mat])
    bpy.ops.object.shade_smooth_by_angle(angle=suave) if suave else None
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
    while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
    u = me.uv_layers.new(name='UVMap').data; rx, ry = MATS[mat][2]; des = (random.random(), random.random()) if mat == 'carvalho' else (0, 0)
    for f in me.polygons:
        n = f.normal; e = max(range(3), key=lambda i: abs(n[i]))
        for l in f.loop_indices:
            c = me.vertices[me.loops[l].vertex_index].co; a, b = {0: (c.y, c.z), 1: (c.x, c.z), 2: (c.x, c.y)}[e]
            if veio == 'z' and e != 2: a, b = b, a
            if veio == 'y' and e == 2: a, b = b, a
            u[l].uv = (a / rx + des[0], b / ry + des[1])
    for a in list(me.color_attributes): me.color_attributes.remove(a)
    k = me.color_attributes.new('Cor', 'BYTE_COLOR', 'CORNER'); cr = (*srgb(cor), 1); [setattr(d, 'color', cr) for d in k.data]; grupo[G[0]].append(o); return o
def cx(x, y, z, w, d, h, mat, cor='#ffffff', b=.008, rz=0, rx=0, ry=0, base=None, veio='x', seg=2):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z), rotation=(rx, ry, rz)); o = bpy.context.object; o.scale = (w, d, h); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if b: q = o.modifiers.new('b', 'BEVEL'); q.width = b; q.segments = seg
    if base: o.matrix_world = base @ o.matrix_basis
    return fecha(o, mat, cor, veio)
def cl(x, y, z, r, h, mat, cor='#ffffff', r2=None, rx=0, rz=0, v=28, base=None):
    bpy.ops.mesh.primitive_cone_add(vertices=v, radius1=r, radius2=r if r2 is None else r2, depth=h, location=(x, y, z), rotation=(rx, 0, rz)); o = bpy.context.object
    if base: o.matrix_world = base @ o.matrix_basis
    return fecha(o, mat, cor)
def plano(x0, y0, x1, y1, z, mat, cor, vira=False, div=1):
    bpy.ops.mesh.primitive_plane_add(size=1, location=((x0 + x1) / 2, (y0 + y1) / 2, z), rotation=(math.pi if vira else 0, 0, 0)); o = bpy.context.object; o.scale = (x1 - x0, y1 - y0, 1); return fecha(o, mat, cor)
X, Y, Z = 6.4, 4.4, 2.85; HX, H0, H1 = -2.9, -1.3, 3.9; E = .12; PY0, PY1, PZ = .62, 1.60, 2.14
GRAF, CLARA, TETO, PRETO, AREIA = '#3a3d40', '#cfc8bc', '#efece5', '#17181a', '#b9b0a2'
# ---- arquitetura
plano(HX, H0, -E, H1, 0, 'piso', '#ffffff'); plano(0, 0, X, Y, 0, 'piso', '#ffffff'); plano(-E, PY0, 0, PY1, .001, 'piso', '#ffffff')
plano(0, 0, X, Y, Z, 'fosco', TETO, True); plano(HX, H0, -E, H1, Z, 'fosco', TETO, True)
def parede(x0, y0, x1, y1, z0, z1, cor): cx((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, 'parede', cor, 0)
parede(X, 0, X + .1, Y, 0, Z, GRAF); parede(0, Y, X, Y + .1, 0, Z, CLARA)
J = (2.0, 4.7, .92, 2.35); parede(0, -.1, J[0], 0, 0, Z, CLARA); parede(J[1], -.1, X, 0, 0, Z, CLARA); parede(J[0], -.1, J[1], 0, 0, J[2], CLARA); parede(J[0], -.1, J[1], 0, J[3], Z, CLARA)
# parede da porta: face de dentro clara, face do corredor grafite
for x0, x1, c, y0, y1 in ((-E / 2, 0, CLARA, 0, Y), (-E, -E / 2, GRAF, H0, H1)): parede(x0, y0, x1, PY0, 0, Z, c); parede(x0, PY1, x1, y1, 0, Z, c); parede(x0, PY0, x1, PY1, PZ, Z, c)
parede(HX, H0 - .1, -E, H0, 0, Z, CLARA); parede(HX, H1, -E, H1 + .1, 0, Z, CLARA); parede(HX - .1, H0, HX, H1, 0, Z, CLARA)
for y in (PY0 + .02, PY1 - .02): cx(-E / 2, y, PZ / 2, E + .05, .06, PZ + .03, 'liso', PRETO, .004)
cx(-E / 2, (PY0 + PY1) / 2, PZ - .01, E + .05, PY1 - PY0 + .02, .06, 'liso', PRETO, .004)
R = .09
for (x0, y0, x1, y1) in ((.0, Y - .014, X, Y), (0, 0, X, .014), (X - .014, 0, X, Y), (0, PY1, .014, Y), (0, 0, .014, PY0), (-E - .014, H0, -E, PY0), (-E - .014, PY1, -E, H1), (HX, H0, -E, H0 + .014), (HX, H1 - .014, -E, H1)): cx((x0 + x1) / 2, (y0 + y1) / 2, R / 2, x1 - x0, y1 - y0, R, 'liso', PRETO, .002)
# janela
for x in (J[0], (J[0] + J[1]) / 2, J[1]): cx(x, -.04, (J[2] + J[3]) / 2, .05, .1, J[3] - J[2], 'liso', PRETO, .004)
for z in (J[2], J[3]): cx((J[0] + J[1]) / 2, -.03, z, J[1] - J[0] + .05, .15, .05, 'liso', PRETO, .004)
for i in range(25): cx((J[0] + J[1]) / 2, .035, J[2] + .07 + i * .054, J[1] - J[0] - .05, .045, .003, 'liso', '#e9e3d6', 0, rx=.42)
bpy.ops.mesh.primitive_plane_add(size=1, location=((J[0] + J[1]) / 2, -.55, 1.7), rotation=(-math.pi / 2, 0, 0)); o = bpy.context.object; o.scale = (5.4, 3.2, 1); o.name = 'Fora'; fecha(o, 'fora', '#bcd6e8')
# parede da TV: ripado, fio de luz e painel
for i in range(23): cx(X - .025, .16 + i * .058, Z / 2, .05, .034, Z - .01, 'carvalho', '#e9d9c6', .003, veio='z', seg=1)
cx(X - .012, 1.49, Z / 2, .02, .018, Z - .1, 'luz', '#ffc58a', 0); cx(X - .055, 2.78, 1.52, .05, 1.96, 1.13, 'liso', PRETO, .01); cx(X - .02, 2.78, 1.52, .02, 1.78, .95, 'luz', '#ffc58a', 0); cx(X - .235, 2.78, .47, .43, 2.2, .36, 'carvalho', '#d8c2a6', .008, veio='y')
for y in (2.23, 2.78, 3.33): cx(X - .452, y, .47, .004, .006, .34, 'liso', PRETO, 0)
G[0] = 'tela'; bpy.ops.mesh.primitive_plane_add(size=1, location=(X - .0825, 2.78, 1.52), rotation=(math.pi / 2, 0, -math.pi / 2)); o = bpy.context.object; o.scale = (1.9, 1.07, 1); fecha(o, 'liso', '#101416'); me = o.data
for l in me.loops: c = me.vertices[l.vertex_index].co; me.uv_layers[0].data[l.index].uv = ((3.73 - c.y) / 1.9, (c.z - .985) / 1.07)
G[0] = 'mov'
F = D.fonts.load(os.path.join(AQUI, 'gabarito.ttf'))
def letreiro(s, x, y, z, t, rz, mat='metal', cor='#d9dadd', e=.028):
    c = D.curves.new(s, 'FONT'); c.body = s; c.size = t; c.extrude = e; c.bevel_depth = min(.008, e * .35); c.bevel_resolution = 2; c.resolution_u = 5; c.align_x = 'CENTER'; c.align_y = 'CENTER'; c.font = F; o = D.objects.new(s, c); o.location = (x, y, z); o.rotation_euler = (math.pi / 2, 0, rz); sc.collection.objects.link(o); return fecha(o, mat, cor)
letreiro('off.ice', 1.15, Y - .05, 1.85, .46, 0); letreiro('off.ice', -E - .045, 2.72, 1.78, .52, -math.pi / 2)
# mesa, tapete e cadeiras
plano(1.5, .75, 5.6, 3.65, .008, 'tecido', '#6d6a66'); cx(3.55, 2.2, .735, 2.9, 1.15, .045, 'carvalho', '#ffffff', .012, seg=3)
for x in (2.5, 4.6): cx(x, 2.2, .36, .07, .75, .7, 'liso', PRETO); cx(x, 2.2, .025, .1, .95, .03, 'liso', PRETO)
def cadeira(x, y, r):
    b = mathutils.Matrix.Translation((x, y, 0)) @ mathutils.Matrix.Rotation(r, 4, 'Z')
    def almofada(px, py, pz, w, d, h, rx, curva):
        bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.scale = (w, d, h); bpy.ops.object.transform_apply(scale=True); s = o.modifiers.new('b', 'BEVEL'); s.width = min(w, d, h) * .46; s.segments = 4; bpy.ops.object.modifier_apply(modifier='b'); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if e.calc_length() > .15], cuts=5, use_grid_fill=True)
        for v in bm.verts: k = (v.co.x / (w / 2)) ** 2; v.co.y += curva[0] * k; v.co.z += curva[1] * k
        bm.to_mesh(o.data); bm.free(); o.location = (px, py, pz); o.rotation_euler = (rx, 0, 0); o.matrix_world = b @ o.matrix_basis; fecha(o, 'couro', '#2b2927', suave=1.2)
    almofada(0, .01, .465, .50, .50, .085, 0, (0, .012)); almofada(0, -.245, .80, .47, .07, .56, .15, (.035, 0)); cx(0, -.275, .58, .05, .025, .30, 'liso', PRETO, base=b)
    for s in (-1, 1): cx(s * .275, -.02, .655, .045, .30, .028, 'liso', PRETO, .01, base=b); cx(s * .275, -.12, .56, .028, .03, .19, 'liso', PRETO, base=b); cx(s * .15, -.12, .455, .27, .03, .02, 'liso', PRETO, base=b)
    cl(0, 0, .26, .026, .34, 'metal', '#b9bcc0', base=b, v=18)
    for i in range(5): t = i * 1.2566; cx(math.cos(t) * .15, math.sin(t) * .15, .088, .30, .036, .022, 'metal', '#b9bcc0', .006, rz=t, base=b); cl(math.cos(t) * .29, math.sin(t) * .29, .034, .033, .03, 'liso', PRETO, rx=math.pi / 2, rz=t, base=b, v=16)
for x, a, c in ((2.65, .10, -.14), (3.6, -.06, .10), (4.5, .16, -.10)): cadeira(x, 1.30, a); cadeira(x, 3.12, math.pi + c)
cadeira(1.72, 2.2, -math.pi / 2)
# sobre a mesa
for x, y, c in ((2.62, 1.86, '#e0a336'), (4.15, 2.58, '#efe8da'), (4.35, 1.93, '#b7304f')): cl(x, y, .806, .034, .09, 'liso', c, .040); cl(x, y, .851, .036, .003, 'liso', '#3b2416'); 
for x, y, r in ((2.78, 2.47, .15), (3.75, 2.52, -.2), (3.9, 1.93, .1), (2.42, 2.12, 1.52)): cx(x, y, .7645, .15, .21, .013, 'couro', '#24282a', .003, rz=r, seg=1); cx(x + .004, y, .773, .143, .2, .005, 'fosco', '#f0e9db', .001, rz=r, seg=1); cl(x + .10 * math.cos(r), y + .10 * math.sin(r), .7625, .004, .14, 'liso', '#e0a336', rx=math.pi / 2, rz=r, v=10)
def planta(x, y, z, n, t, cor):
    for i in range(n):
        a = i * 2.4; b = .35 + random.random() * .55; l = t * (.6 + random.random() * .5); vs, fs = [], []
        for k in range(8):
            u = k / 7; r = l * math.sin(b) * u; h = l * math.cos(b) * u - .35 * l * u * u * b; w = .24 * l * math.sin(math.pi * min(1, .05 + u * .95)) ** .8 * (.25 + u)
            for s in (-1, 0, 1): vs.append((math.cos(a) * r - math.sin(a) * w * s * .5, math.sin(a) * r + math.cos(a) * w * s * .5, h + abs(s) * .12 * w))
            if k: q = k * 3; fs += [(q - 3, q - 2, q + 1, q), (q - 2, q - 1, q + 2, q + 1)]
        me = D.meshes.new('f'); me.from_pydata(vs, [], fs); o = D.objects.new('f', me); o.location = (x, y, z); sc.collection.objects.link(o); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .0016; s = o.modifiers.new('s2', 'SUBSURF'); s.levels = s.render_levels = 1; fecha(o, 'liso', cor[i % len(cor)], suave=1.5)
VERDE = ['#4d7a44', '#3f6a3b', '#5f8c4e']; cl(3.45, 2.25, .80, .062, .085, 'fosco', '#d9d2c5', .08); cl(3.45, 2.25, .838, .074, .004, 'fosco', '#3a2a1e'); planta(3.45, 2.25, .835, 9, .2, VERDE)
cl(5.92, 4.0, .22, .18, .44, 'fosco', '#d9d2c5', .23); cl(5.92, 4.0, .43, .215, .01, 'fosco', '#3a2a1e'); planta(5.92, 4.0, .42, 17, 1.0, VERDE); cl(-.80, 3.42, .24, .19, .48, 'fosco', '#d9d2c5', .24); cl(-.80, 3.42, .47, .225, .01, 'fosco', '#3a2a1e'); planta(-.80, 3.42, .46, 15, .72, VERDE)
# estantes
for z in (1.35, 1.85): cx(4.3, Y - .13, z, 2.1, .25, .032, 'carvalho', '#e9d9c6', .004); cx(4.3, Y - .03, z - .02, 1.95, .012, .01, 'luz', '#ffc58a', 0)
x = 3.36
for i in range(16): w = random.uniform(.022, .045); h = random.uniform(.19, .29); cx(x + w / 2, Y - .13, 1.366 + h / 2, w, .17, h, 'fosco', random.choice(['#24282a', '#efe8da', '#e0a336', '#b7304f', '#2f5f59', '#8f8c86']), .003, seg=1); x += w + .002
cl(4.62, Y - .13, 1.45, .05, .17, 'liso', '#e0a336', .03); cx(5.05, Y - .1, 1.49, .2, .02, .25, 'liso', PRETO, .004); cx(5.05, Y - .112, 1.49, .16, .004, .21, 'fosco', '#efe8da', 0); bpy.ops.mesh.primitive_uv_sphere_add(radius=.09, location=(3.62, Y - .13, 1.956), segments=36, ring_count=20); fecha(bpy.context.object, 'metal', '#d9dadd', suave=3)
cl(4.25, Y - .14, 1.905, .05, .08, 'fosco', '#d9d2c5', .06); planta(4.25, Y - .14, 1.93, 9, .22, VERDE); cx(4.85, Y - .13, 1.90, .3, .2, .07, 'fosco', '#efe8da', .004); cx(4.84, Y - .13, 1.955, .26, .18, .04, 'fosco', '#b7304f', .004)
# pendentes
for x in (2.7, 3.55, 4.4): cl(x, 2.2, 2.37, .005, .98, 'liso', PRETO, v=8); cl(x, 2.2, 1.87, .155, .18, 'liso', '#1d1f21', .045, v=40); cl(x, 2.2, 1.7765, .135, .005, 'luz', '#ffc58a', v=32)
# corredor: banco, quadros e placa da sala
cx(-.42, 2.72, .43, .42, 1.5, .06, 'carvalho', '#e9d9c6', .01, veio='y'); [cx(-.42, y, .2, .36, .05, .40, 'liso', PRETO, .004) for y in (2.1, 3.34)]; cx(-.42, 2.72, .485, .38, 1.44, .06, 'couro', '#4a4a49', .025, seg=3)
cx(-E - .012, .32, 1.52, .02, .24, .24, 'liso', PRETO, .006); letreiro('1', -E - .026, .32, 1.545, .15, -math.pi / 2, 'liso', '#efe8da', .002); letreiro('Reunião', -E - .026, .32, 1.445, .038, -math.pi / 2, 'liso', '#e0a336', .001)
for y, c1, c2 in ((-.55, '#2f5f59', '#e0a336'),): cx(-E - .02, y, 1.55, .03, .62, .86, 'liso', PRETO, .004); cx(-E - .037, y, 1.55, .004, .54, .78, 'fosco', '#efe8da', 0); cx(-E - .041, y, 1.38, .003, .54, .22, 'fosco', c1, 0); cl(-E - .042, y + .04, 1.66, .15, .003, 'fosco', c2, rx=0, v=48).data.transform(mathutils.Matrix.Identity(4))
o = grupo['mov'][-1]; o.data.transform(mathutils.Matrix.Translation((-E - .042, -.51, 1.66)) @ mathutils.Matrix.Rotation(math.pi / 2, 4, 'Y') @ mathutils.Matrix.Translation((E + .042, .51, -1.66)))
# ---- porta (gira na dobradiça; sem luz assada)
G[0] = 'porta'; pw = PY1 - PY0 - .075; cx(-E / 2, (PY0 + PY1) / 2, PZ / 2 - .012, .044, pw, PZ - .05, 'carvalho', '#f0e2d0', .003, veio='z')
for s in (-1, 1): cx(-E / 2 + s * .034, PY1 - .13, 1.03, .018, .03, .34, 'metal', '#c9ccd0', .006)
# ---- luzes
def spot(p, rot, e, cor, tam, blend=.8, raio=.1):
    l = D.lights.new('s', 'SPOT'); l.energy = e; l.color = cor; l.spot_size = tam; l.spot_blend = blend; l.shadow_soft_size = raio; q = D.objects.new('s', l); q.location = p; q.rotation_euler = rot; sc.collection.objects.link(q)
def area(p, rot, e, cor, w, h): l = D.lights.new('a', 'AREA'); l.energy = e; l.color = cor; l.shape = 'RECTANGLE'; l.size = w; l.size_y = h; q = D.objects.new('a', l); q.location = p; q.rotation_euler = rot; sc.collection.objects.link(q)
Q = (1, .78, .54)
for x in (2.7, 3.55, 4.4): spot((x, 2.2, 1.77), (0, 0, 0), 58, Q, 2.1)
area((2.9, 2.2, 2.82), (0, 0, 0), 62, (1, .88, .74), 4.4, 3.2); area((3.35, -.45, 1.75), (-math.pi / 2, 0, 0), 95, (.62, .79, 1), 2.7, 1.4)
spot((1.15, Y - .55, 2.78), (.52, 0, 0), 46, (1, .82, .62), 1.0); spot((5.6, .7, 2.78), (0, .52, 0), 34, (1, .82, .62), 1.1); spot((5.55, 1.35, 2.8), (0, 0, 0), 26, (1, .85, .68), 1.2)
area((-1.6, 1.3, 2.82), (0, 0, 0), 84, (1, .88, .74), 1.6, 3.6)
for y in (-.55, 1.11, 2.3, 3.15): spot((-.95, y, 2.8), (0, -.42, 0), 72, (1, .82, .62), .95)
s = D.lights.new('sol', 'SUN'); s.energy = 2.4; s.color = (1, .86, .67); s.angle = .02; q = D.objects.new('sol', s); q.rotation_euler = (1.02, 0, .42); sc.collection.objects.link(q)
w = D.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (.4, .55, .75, 1); bg.inputs[1].default_value = .35
# ---- junta por grupo
J_ = {}
for n, l in grupo.items():
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in l]; bpy.context.view_layer.objects.active = l[0]; bpy.ops.object.join() if len(l) > 1 else None; o = l[0]; o.name = o.data.name = 'sala_' + n; J_[n] = o; o.data.calc_loop_triangles(); print(n, len(o.data.loop_triangles), 'tri')
for n in ('porta',): o = J_[n]; d = V((-E / 2, PY0 + .035, 0)); o.data.transform(mathutils.Matrix.Translation(-d)); o.location = d
sc.render.engine = 'CYCLES'; P = bpy.context.preferences.addons['cycles'].preferences; P.compute_device_type = 'HIP'; P.get_devices(); [setattr(d, 'use', d.type == 'HIP') for d in P.devices]; sc.cycles.device = 'GPU'
if ETAPA == 'foto':
    J_['porta'].rotation_euler.z = 0; sc.cycles.samples = 48; sc.cycles.use_denoising = True; sc.view_settings.view_transform = 'AgX'; sc.view_settings.exposure = .5; sc.render.resolution_x, sc.render.resolution_y = 1000, 600
    for i, (a, b, ang) in enumerate((((.5, 1.2, 1.6), (5.4, 2.6, 1.15), 78), ((-2.6, 1.6, 1.55), (0, 1.75, 1.35), 74), ((5.6, 1.0, 1.6), (1.5, 3.6, 1.2), 80))):
        c = D.cameras.new('c'); c.angle = math.radians(ang); o = D.objects.new('c', c); o.location = a; o.rotation_euler = (V(b) - V(a)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o); sc.camera = o; sc.render.filepath = f'{TMP}/foto{i}.png'; bpy.ops.render.render(write_still=True)
else: bpy.ops.wm.save_as_mainfile(filepath=TMP + '/sala.blend', check_existing=False)
