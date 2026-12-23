# Etapa 5: junta tudo num boneco só. Com PREVIA=1, só fotografa.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comum import *
import numpy as np, bmesh, json, ficha
abrir('2.blend'); sc = bpy.context.scene; O = bpy.data.objects; info = json.load(open(tmp('rosto.json')))
def textura(m, soquete, arq, cor=True):
    nt = m.node_tree; i = nt.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(tmp(arq), check_existing=True); i.image.colorspace_settings.name = 'sRGB' if cor else 'Non-Color'; p = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    if soquete == 'Normal': n = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(i.outputs[0], n.inputs['Color']); nt.links.new(n.outputs[0], p.inputs['Normal'])
    elif soquete == 'ORM': s = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(i.outputs[0], s.inputs[0]); nt.links.new(s.outputs[1], p.inputs['Roughness']); nt.links.new(s.outputs[2], p.inputs['Metallic'])
    else: nt.links.new(i.outputs[0], p.inputs[soquete])
    return i
def trazer(blend, nomes):
    with bpy.data.libraries.load(tmp(blend)) as (a, b): b.objects = [n for n in a.objects if nomes(n)]
    for o in b.objects: sc.collection.objects.link(o)
    return b.objects
pele, boca = O['Pele'], O['Boca']; pele.hide_render = boca.hide_render = False
m = principled('pele', rug=.5); textura(m, 'Base Color', 'pele_cor.png'); textura(m, 'Normal', 'pele_nor.png', False); textura(m, 'ORM', 'pele_orm.png', False); pele.data.materials.clear(); pele.data.materials.append(m)
for p in pele.data.polygons: p.use_smooth = True; p.material_index = 0
# olhos
mo = principled('olho', rug=.08); textura(mo, 'Base Color', 'olho.png'); r = info['raio'] * .965
for l in 'lr':
    c = V(info['olho_' + l]); bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=32, ring_count=20, location=c + V((0, r * .035, 0)), rotation=(math.pi / 2, 0, 0)); e = bpy.context.object; e.name = 'Olho_' + l; bpy.ops.object.transform_apply(location=False, rotation=True); bpy.ops.object.shade_smooth(); e.data.materials.append(mo); u = e.data.uv_layers.active.data
    for lp in e.data.loops: q = e.data.vertices[lp.vertex_index].co; k = 1 if q.y < 0 else 0; u[lp.index].uv = (.5 + q.x / r * .5, .5 + q.z / r * .5) if k else (.02, .5)
# dentes e língua
gi = {g.index: g.name for g in boca.vertex_groups}; boca.data.materials.clear(); boca.data.materials.append(principled('dente', srgb('#efe8dc'), .3)); boca.data.materials.append(principled('lingua', srgb('#b5534f'), .4))
for p in boca.data.polygons: p.use_smooth = True; p.material_index = int(all(any('tongue' in gi[g.group] for g in boca.data.vertices[i].groups) for i in p.vertices))
# a língua sai: na boca pequena do estilo escolhido, ela só cobria os dentes. Os de cima descem um pouco para aparecer no riso
lin = {i for p in boca.data.polygons if p.material_index for i in p.vertices}; cima = {v.index for v in boca.data.vertices if any(gi[g.group] == 'helper-upper-teeth' for g in v.groups)}; base = [v.co.copy() for v in boca.data.vertices]; ks = boca.data.shape_keys.key_blocks
for k in ks:
    for i in range(len(base)):
        if i in cima: k.data[i].co = V((base[i].x * (.80 if ficha.ID == 'lia' else .64), base[i].y + (.0042 if ficha.ID == 'lia' else .0060), base[i].z - .0045))  # presos ao crânio: não acompanham o lábio
        elif i not in lin: k.data[i].co = V((k.data[i].co.x * (.74 if ficha.ID == 'lia' else .60), k.data[i].co.y + (.009 if ficha.ID == 'lia' else .0105), k.data[i].co.z - .0065))
bm = bmesh.new(); bm.from_mesh(boca.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.verts[i] for i in lin], context='VERTS'); bm.to_mesh(boca.data); bm.free()
# cílios: fios curvos que nascem na linha dos cílios da base e herdam o piscar
bpy.data.objects.remove(O['CiliosBase']); ks = pele.data.shape_keys.key_blocks; NK = [k.name for k in ks]; C = {k.name: np.array([d.co for d in k.data]) for k in ks}; B = C[NK[0]]; vs, fs, dv = [], [], {k: [] for k in NK}; rng = np.random.default_rng(3)
for l, sx in (('l', 1), ('r', -1)):
    olho = np.array(info['olho_' + l]); perto = np.where((np.abs(B - olho) < .03).all(1))[0]
    for cima in (True, False):
        q = np.array(info['bordas']['cima' if cima else 'baixo']); q = q[2:-2]; n = 50 if cima else 18
        for j in range(n):
            u = (j + rng.uniform(.2, .8)) / n; u = u if cima else .25 + .72 * u; t = u * (len(q) - 1); a = int(t); f = t - a; base = q[a] * (1 - f) + q[min(a + 1, len(q) - 1)] * f; base = base * np.array([sx, 1, 1]); viz = perto[np.argsort(np.linalg.norm(B[perto] - base, axis=1))[:4]]; pe = 1 / (np.linalg.norm(B[viz] - base, axis=1) + 1e-4); pe /= pe.sum()
            comp = (.0034 + .0060 * u ** 1.5) * rng.uniform(.8, 1.12) if cima else .0026 * rng.uniform(.7, 1.1); comp *= 1 if ficha.TODAS[ficha.ID].get('cilios') else .46; d0 = np.array([sx * (-.30 + 1.15 * u), -1.0, .28 if cima else -.55]); d0 /= np.linalg.norm(d0); larg = .00042 if cima else .00022; lado = np.cross(d0, (0, 0, 1)); lado /= np.linalg.norm(lado); k0 = len(vs)
            for s_ in range(5):
                w = s_ / 4; p = base + d0 * comp * w + np.array([0, 0, (1 if cima else -.55)]) * comp * (.60 * w ** 1.9); g = larg * (1 - w) ** .7
                for z in ((-1, 1) if s_ < 4 else (0,)):
                    vs.append(p + lado * z * g)
                    for k in NK: dv[k].append(((C[k][viz] - B[viz]) * pe[:, None]).sum(0))
                if s_: i0 = k0 + (s_ - 1) * 2; fs.append((i0, i0 + 1, i0 + 3, i0 + 2) if s_ < 4 else (i0, i0 + 1, i0 + 2))
me = bpy.data.meshes.new('Cilios'); me.from_pydata([tuple(v) for v in vs], [], fs); cil = O.new('Cilios', me); sc.collection.objects.link(cil); me.materials.append(principled('cilio', (.008, .004, .003), .6)); me.materials[0].use_backface_culling = False
for k in NK:
    kb = cil.shape_key_add(name=k)
    for i, d in enumerate(dv[k]): kb.data[i].co = V(vs[i]) + V(d)
O['Corpo'].hide_render = True
roupa = trazer('3b.blend', lambda n: n.startswith(('Camis', 'Calca', 'Punho', 'Barra', 'Meia', 'Gola', 'Bainha', 'Bolso', 'Lapis', 'Botao', 'Tenis', 'Sola', 'Cadarco', 'Colar', 'Pingente', 'Pulseira', 'Brinco', 'Capuz', 'Cordao')))
if ficha.ID != 'lia':  # a pele escondida pela roupa sai: não aparece por baixo e pesa menos
    from mathutils.bvhtree import BVHTree
    bpy.context.view_layer.update(); av = [BVHTree.FromPolygons([v.co for v in O[n].data.vertices], [p.vertices for p in O[n].data.polygons]) for n in ('Camisa', 'Camiseta') if n in O]; zp = info['pescoco']; bm = bmesh.new(); bm.from_mesh(pele.data); bm.normal_update(); some = set()
    for v in bm.verts:
        if (v.co.z < zp - .10 and abs(v.co.x) < .145) or v.co.z < zp - .045 and all(any(a.ray_cast(v.co - v.normal * .012, (v.normal + V(d) * .6).normalized(), .09)[0] is not None for a in av) for d in ((0, 0, 0), (1, 0, 0), (-1, 0, 0), (0, 0, 1), (0, 0, -1))): some.add(v)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if all(v in some for v in f.verts)], context='FACES'); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); bm.to_mesh(pele.data); bm.free(); print('pele', len(pele.data.vertices))
cab = trazer('4.blend', lambda n: n.startswith(('Cabelo', 'Acess'))) if os.path.exists(tmp('4.blend')) else []
salvar('5.blend')
if os.environ.get('PREVIA'):
    pele.modifiers.new('s', 'SUBSURF').render_levels = 1; f = (0, -.06, info['olho_l'][2] - .012)
    fotografar(os.environ['PREVIA'], [(f, .62, 0, 0, 85), (f, .62, 35, 4, 85), ((0, -.03, 1.36), 1.7, 25, 4, 85)], (640, 760), 'CYCLES', 40)
