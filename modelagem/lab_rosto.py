# Laboratório: várias versões do rosto lado a lado, com pintura simples. Uso: sh run.sh lab_rosto.py variantes.json
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from forma import *
import json
preparar(); VAR = json.load(open(sys.argv[sys.argv.index('--') + 1], encoding='utf8')); sc = bpy.context.scene; vistas = []
mp = principled('p', rug=.48, Subsurface_Weight=.12, Subsurface_Radius=(.02, .008, .004)); nt = mp.node_tree; vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'C'; nt.links.new(vc.outputs[0], next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color'])
mb, mi, mk = principled('b', (.80, .77, .74), .12), principled('i', srgb('#6b431f'), .08), principled('k', (.004, .003, .003), .05); cab = principled('cab', srgb('#3a1d0f'), .5)
P_, L_, S_ = np.array(srgb('#c28a63')), np.array(srgb('#b05c52')), np.array(srgb('#2e160b'))
for n, v in enumerate(VAR):
    antes = set(sc.objects)
    h = moldar(**(de(v['pessoa'])[1] if 'pessoa' in v else {k: v.get(k) for k in ('macro', 'feicoes', 'estilo')})); fic = de(v.get('pessoa', 'lia'))[0]['ficha']; P_, L_, S_ = np.array(srgb(fic['pele']['base'])), np.array(srgb(fic.get('batom') or fic['pele']['corado'])), np.array(srgb(fic['sobrancelha']['cor'])); gb = 1 + .7 * fic['rosto'].get('sobGrossura', 0) + (0 if fic['corpo'].get('busto') else .35); gi = {g.index: g.name for g in h.vertex_groups}; me = h.data
    m = h.modifiers.new('m', 'MASK'); m.vertex_group = 'body'; g = [{gi[x.group]: x.weight for x in q.groups} for q in me.vertices]; co = np.array([q.co for q in me.vertices]); oc = {}
    for l in 'lr': a = co[[i for i, x in enumerate(g) if f'helper-{l}-eye' in x]]; oc[l] = ((a.min(0) + a.max(0)) / 2, (a.max(0) - a.min(0)).max() / 2)
    o, r = oc['l']; lab = np.array([x.get('lips', 0) for x in g]) * np.array(['body' in x for x in g]); s_ = h.modifiers.new('s', 'SUBSURF'); s_.levels = s_.render_levels = 2; dg = bpy.context.evaluated_depsgraph_get()
    at = me.attributes.new('lab', 'FLOAT', 'POINT'); at.data.foreach_set('value', lab.astype(np.float32)); dg = bpy.context.evaluated_depsgraph_get(); e = bpy.data.meshes.new_from_object(h.evaluated_get(dg)); f = bpy.data.objects.new(f'v{n}', e); sc.collection.objects.link(f); bpy.data.objects.remove(h)
    c = np.array([q.co for q in e.vertices]); lb = np.array([d.value for d in e.attributes['lab'].data]); ax = np.abs(c[:, 0]); cor = np.tile(P_, (len(c), 1)); u = np.clip((ax - .013) / .044, 0, 1); zb = o[2] + (.0265 if fic['corpo'].get('busto') else .0215) + .004 * fic['rosto'].get('sobAltura', 0) + .0095 * np.sin(u * 2.3) - .005 * u ** 3
    def mix(q, k): global cor; cor = cor * (1 - k[:, None]) + q * k[:, None]
    mix(L_, np.clip(lb * 1.3 - .15, 0, 1) * (.85 if fic.get('batom') else .35)); mix(S_, .85 * np.exp(-((c[:, 2] - zb) / (.0030 * gb * (1 - .65 * u ** 2))) ** 2) * (ax > .012) * (ax < .058) * (c[:, 1] < -.05)); mix(S_, np.clip((c[:, 2] - (o[2] + .070 - .9 * np.maximum(0, ax - .045) - 3 * np.maximum(0, c[:, 1] + .06) * (c[:, 1] < .0)) ) / .004, 0, 1) * .95)
    orelha = (c[:, 1] > -.075) & (c[:, 1] < .0) & (np.abs(c[:, 2] - o[2] + .015) < .035); L_z = lambda z: 2 * np.abs(c[(np.abs(c[:, 2] - z) < .003) & ~orelha, 0]).max(); alt = c[:, 2].max() - (o[2] - .092); print('MEDIDA', n, 'testa', round(L_z(o[2] + .05) / alt, 3), 'olhos', round(L_z(o[2]) / alt, 3), 'boca', round(L_z(o[2] - .065) / alt, 3), 'queixo', round(L_z(o[2] - .085) / alt, 3), 'altura', round(alt, 3))
    pm = c[(ax < .003) & (c[:, 1] < -.05)]; fx = lambda z0, z1: pm[(pm[:, 2] > o[2] + z0) & (pm[:, 2] < o[2] + z1)][:, 1]; print('PERFIL', n, {k: round(float(-(fx(*z).min() if m else fx(*z).max())) * 1000, 1) for k, z, m in (('testa', (.045, .055), 1), ('raiz', (.002, .022), 0), ('ponta', (-.05, -.02), 1), ('labioC', (-.066, -.058), 1), ('labioB', (-.076, -.068), 1), ('dobra', (-.086, -.076), 0), ('queixo', (-.105, -.086), 1))}, 'olho', round(-(oc['l'][0][1] - oc['l'][1] * .965) * 1000, 1))
    a = e.color_attributes.new('C', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[cor, np.ones(len(cor))].astype(np.float32).ravel()); e.materials.clear(); e.materials.append(mp)
    for p in e.polygons: p.use_smooth = True; p.material_index = 0
    X = 0; f.location.x = X
    for l in 'lr':
        o, r = oc[l]; r *= .965; bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=V(o) + V((X, r * .035, 0)), rotation=(math.pi / 2, 0, 0), segments=64, ring_count=48); w = bpy.context.object; bpy.ops.object.transform_apply(location=False, rotation=True); bpy.ops.object.shade_smooth(); [w.data.materials.append(q) for q in (mb, mi, mk)]
        for p in w.data.polygons: d = math.hypot(p.center.x, p.center.z) / r; p.material_index = 0 if p.center.y > 0 or d > .64 else (2 if d < .27 else 1)
    z = o[2] - .012; meus = [q for q in sc.objects if q not in antes and q.type == 'MESH']
    fotografar(f'lab{n}', [((0, -.05, z), 1.6, 0, 0, 200), ((0, -.09, z - .015), 1.6, 90, 0, 330), ((0, -.07, z), 1.6, 58, 2, 230)] if os.environ.get('PERFIL') else [((0, -.05, z), 1.6, az, el, 200) for az, el in ((0, 0), (38, 3), (88, 0))], (330, 420))
    for q in meus: bpy.data.objects.remove(q)
a = []
for n in range(len(VAR)): im = bpy.data.images.load(tmp(f'lab{n}.png')); w, hh = im.size; a.append(np.array(im.pixels[:]).reshape(hh, w, 4))
if len(a) % 2 and len(a) > 1: a.append(np.ones_like(a[0]))
J = a[0] if len(a) == 1 else np.concatenate([np.concatenate(a[k:k + 2], 1) for k in range(0, len(a), 2)][::-1], 0)
o = bpy.data.images.new('x', J.shape[1], J.shape[0]); o.pixels = J.ravel().tolist(); o.filepath_raw = tmp('lab.png'); o.file_format = 'PNG'; o.save()
