# Etapa 2: cabeça e mãos visíveis, com mapa próprio, e os mapas de posição, normal e oclusão para pintar por fora.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comum import *
import ficha; MANGA = ficha.TODAS[ficha.ID]['roupa']['manga']; LIM = {'curta': None, 'dobrada': -.02, 'longa': .80}[MANGA]
import numpy as np, bmesh, json
abrir('1.blend'); sc = bpy.context.scene; h = bpy.data.objects['Corpo']; rig = bpy.data.objects['Esqueleto']; gi = {g.index: g.name for g in h.vertex_groups}
osso = {b.name: rig.matrix_world @ b.head_local for b in rig.data.bones}; zp = osso['neck_01'].z
def grupos(v): return {gi[g.group] for g in v.groups if g.weight > .01}
G = [grupos(v) for v in h.data.vertices]; P = np.array([v.co for v in h.data.vertices])
def faixa(n): a = P[[i for i, g in enumerate(G) if n in g]]; return a.min(0), a.max(0)
info = {}
for l in 'lr': a, b = faixa(f'helper-{l}-eye'); info['olho_' + l] = ((a + b) / 2).tolist(); info['raio'] = float((b - a).max() / 2)
labios = P[[i for i, g in enumerate(G) if 'lips' in g and 'body' in g]]; info['labios'] = [labios.min(0).tolist(), labios.max(0).tolist()]
info['pescoco'] = zp; info['topo'] = float(P[[i for i, g in enumerate(G) if 'body' in g]][:, 2].max()); info['mao_l'] = list(osso['hand_l'])
frente = P[[i for i, g in enumerate(G) if 'body' in g and abs(P[i][0]) < .004 and P[i][2] > zp + .03]]; info['perfil'] = frente[np.argsort(frente[:, 2])].tolist()
narizz = frente[(frente[:, 2] > labios[:, 2].max()) & (frente[:, 2] < info['olho_l'][2])]; info['nariz'] = narizz[narizz[:, 1].argmin()].tolist(); lab0 = labios[:, 2].min(); meio2 = P[[i for i, g in enumerate(G) if 'body' in g and abs(P[i][0]) < .006 and P[i][1] < -.04]]; qx = meio2[(meio2[:, 2] < lab0 - .010) & (meio2[:, 2] > lab0 - .06)]; info['queixo'] = float(qx[(qx[:, 1] < qx[:, 1].min() + .010)][:, 2].min())
# 1) recorta: cabeça, pescoço, colo, antebraços e mãos
def braco(p, s): b, c = osso['lowerarm_' + s], osso['hand_' + s]; return (V(p) - b).dot(c - b) / (c - b).length_squared
BR = ('lowerarm', 'hand', 'index', 'middle', 'ring', 'pinky', 'thumb')
def fica(i):
    g = G[i]
    if 'body' not in g: return False
    p = P[i]; l = 'l' if p[0] > 0 else 'r'
    if p[2] > zp - .15 and abs(p[0]) < .13: return True
    if LIM is None: a, b = osso['upperarm_' + l], osso['lowerarm_' + l]; return any(n.startswith(BR + ('upperarm',)) for n in g) and (V(p) - a).dot(b - a) / (b - a).length_squared > .30
    return any(n.startswith(BR) for n in g) and braco(p, l) > LIM
def dente(i): return bool(G[i] & {'helper-upper-teeth', 'helper-lower-teeth', 'helper-tongue'})
def cilio(i): return bool(G[i] & {f'helper-{l}-eyelashes-{n}' for l in 'lr' for n in (1, 2)})
def separar(nome, teste):
    o = h.copy(); o.data = h.data.copy(); o.name = nome; sc.collection.objects.link(o); o.modifiers.clear(); bm = bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not teste(v.index)], context='VERTS'); bm.to_mesh(o.data); bm.free(); print(nome, len(o.data.vertices)); return o
pele = separar('Pele', fica); boca = separar('Boca', dente); cil = separar('CiliosBase', cilio)
# rebaixa as mãos que não serão vistas? não: tudo que ficou é visível
def so(o): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
# 2) mapa: rosto grande, mãos menores
# borda real das pálpebras: onde um raio de frente deixa de bater na pele e passa a ver o olho
from mathutils.bvhtree import BVHTree
av = BVHTree.FromPolygons([v.co for v in pele.data.vertices], [p.vertices for p in pele.data.polygons]); arv = mathutils.kdtree.KDTree(len(pele.data.vertices)); [arv.insert(v.co, v.index) for v in pele.data.vertices]; arv.balance()
c = info['olho_l']; r = info['raio'] * .965; bordas = {'cima': [], 'baixo': []}
def pelefrente(x, z):
    h = av.ray_cast(V((x, -.4, z)), V((0, 1, 0)))[0]; q = r * r - (x - c[0]) ** 2 - (z - c[2]) ** 2; return h and (q <= 0 or h.y < c[1] + r * .035 - math.sqrt(q))
for k in range(121):
    x = c[0] - .024 + k * .0004; zs = [c[2] - .014 + j * .0002 for j in range(141)]; livre = [z for z in zs if not pelefrente(x, z)]
    if len(livre) < 4: continue
    for n, z in (('cima', livre[-1] + .0002), ('baixo', livre[0] - .0002)): h = av.ray_cast(V((x, -.4, z)), V((0, 1, 0)))[0]; bordas[n].append([x, h.y, z])
info['bordas'] = bordas; print('palpebras', len(bordas['cima']), bordas['cima'][0], bordas['cima'][-1])
so(pele); uv = pele.data.uv_layers[0].data
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
uv = pele.data.uv_layers[0].data
# lente de aumento no meio do rosto: olhos, nariz e boca ganham mais pixels que a nuca
bm = bmesh.new(); bm.from_mesh(pele.data); lu = bm.loops.layers.uv.active; bm.faces.ensure_lookup_table(); dono = [-1] * len(bm.faces); ilhas = []
for f0 in bm.faces:
    if dono[f0.index] >= 0: continue
    pilha, il = [f0], []; dono[f0.index] = len(ilhas)
    while pilha:
        f = pilha.pop(); il.append(f)
        for l in f.loops:
            for m in l.edge.link_loops:
                g = m.face
                if dono[g.index] < 0 and (l[lu].uv - m.link_loop_next[lu].uv).length < 1e-5 and (l.link_loop_next[lu].uv - m[lu].uv).length < 1e-5: dono[g.index] = len(ilhas); pilha.append(g)
    ilhas.append(il)
zo = info['olho_l'][2]
for il in ilhas:
    c = [l[lu].uv.copy() for f in il for l in f.loops if l.vert.co.y < -.105 and zo - .075 < l.vert.co.z < zo + .035 and .004 < abs(l.vert.co.x) < .045]
    print('ilha', len(il), len(c))
    if len(il) < 1000:
        if len(c) > 200:  # interior da boca e das órbitas: quase não aparece
            for f in il:
                for l in f.loops: l[lu].uv = l[lu].uv * .35
        continue
    if len(c) < 200: continue
    c = sum(c, mathutils.Vector((0, 0))) / len(c); R = max((l[lu].uv - c).length for f in il for l in f.loops); K = 2.4
    for f in il:
        for l in f.loops: q = l[lu].uv - c; r = q.length / R; l[lu].uv = c + q * ((1 + K) / (1 + K * r))
bm.to_mesh(pele.data); bm.free(); uv = pele.data.uv_layers[0].data
for f in pele.data.polygons:
    z = sum(P2.z for P2 in (pele.data.vertices[i].co for i in f.vertices)) / len(f.vertices); mao = z < zp - .16 or abs(pele.data.vertices[f.vertices[0]].co.x) > .14
    if mao:
        for l in f.loop_indices: uv[l].uv = uv[l].uv * .55 + V((3, 0))
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(margin=.006, rotate=True); bpy.ops.object.mode_set(mode='OBJECT')
# 3) mapas assados de uma versão mais densa
bpy.context.view_layer.objects.active = pele
d = pele.copy(); d.data = pele.data.copy(); sc.collection.objects.link(d); d.name = 'Densa'; d.shape_key_clear(); m = d.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = 2; m.uv_smooth = 'PRESERVE_BOUNDARIES'
for p in d.data.polygons: p.use_smooth = True; p.material_index = 0
d.data.materials.clear(); mt = principled('assar', (.8, .8, .8)); d.data.materials.append(mt); nt = mt.node_tree; tx = nt.nodes.new('ShaderNodeTexImage'); nt.nodes.active = tx
sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.device = 'GPU'; sc.render.bake.margin = 6; pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'HIP'; pr.get_devices()
for q in pr.devices: q.use = q.type == 'HIP'
w = bpy.data.worlds.new('w'); sc.world = w
for o in sc.objects: o.hide_render = o is not d
T = 2048; so(d)
at = d.data.attributes.new('mascara', 'FLOAT_COLOR', 'POINT') # lábios, unhas, orelha, couro cabeludo
orig = [i for i in range(len(P)) if fica(i)]
for k, i in enumerate(orig): g = G[i]; at.data[k].color = ('lips' in g, 'fingernails' in g, 'ears' in g, 'scalp' in g)
def assar(nome, tipo, cor=False, **kw):
    im = bpy.data.images.new(nome, T, T, float_buffer=True, alpha=True); im.generated_color = (0, 0, 0, 0); im.colorspace_settings.name = 'Non-Color'; tx.image = im; bpy.ops.object.bake(type=tipo, **kw); a = np.empty(T * T * 4, np.float32); im.pixels.foreach_get(a); np.save(tmp(nome + '.npy'), a.reshape(T, T, 4)[::-1].astype(np.float16)); bpy.data.images.remove(im)
assar('oc', 'AO'); sc.cycles.samples = 1; assar('pos', 'POSITION')  # com mais amostras, a posição sai somada
ps = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); aa = nt.nodes.new('ShaderNodeAttribute'); aa.attribute_name = 'mascara'; em = nt.nodes.new('ShaderNodeEmission'); nt.links.new(aa.outputs['Color'], em.inputs[0]); nt.links.new(em.outputs[0], next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL').inputs[0]); sc.cycles.samples = 4; assar('mask', 'EMIT')
geo = nt.nodes.new('ShaderNodeNewGeometry'); nt.links.new(geo.outputs['Normal'], em.inputs[0]); 
vm = nt.nodes.new('ShaderNodeVectorMath'); vm.operation = 'MULTIPLY_ADD'; vm.inputs[1].default_value = (.5,) * 3; vm.inputs[2].default_value = (.5,) * 3; nt.links.new(geo.outputs['Normal'], vm.inputs[0]); nt.links.new(vm.outputs[0], em.inputs[0]); assar('nor', 'EMIT')
bpy.data.objects.remove(d); json.dump(info, open(tmp('rosto.json'), 'w')); 
cb = {v.index: v.co[:] for v in cil.data.vertices}; print('cilios', len(cb))
salvar('2.blend'); print('ok', info['olho_l'], info['raio'], info['labios'])
