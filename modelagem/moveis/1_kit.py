# Monta as peças, calcula a sombra de contato em cada vértice e exporta o kit. sh ../run.sh moveis/1_kit.py [prévia]
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import bpy
bpy.ops.wm.read_factory_settings(use_empty=True); import base; from base import *; import time as _t; _a = _t.time(); import pecas; print('peças', round(_t.time() - _a, 1), flush=True)
import numpy as np, time; T0 = time.time()
sc = bpy.context.scene; TMP = f"C:/Users/{os.environ['USERNAME']}/AppData/Local/Temp/office-moveis"; os.makedirs(TMP, exist_ok=True); AQUI = os.path.dirname(os.path.abspath(__file__)); C = MX.Rotation(pi / 2, 4, 'X'); O = {}
for i, (n, l) in enumerate(PECAS.items()):
    for o in l: sc.collection.objects.link(o)
    with bpy.context.temp_override(active_object=l[0], object=l[0], selected_objects=l, selected_editable_objects=l): bpy.ops.object.join()
    o = l[0]; o.name = o.data.name = n; me = o.data; me.transform(C); me.set_sharp_from_angle(angle=.90); o.location = ((i % 10) * 14, (i // 10) * 6, 0); O[n] = o
    m = o.modifiers.new('n', 'WEIGHTED_NORMAL'); m.keep_sharp = True; bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.object.modifier_apply(modifier='n')
print('modelado', round(time.time() - T0, 1), flush=True)
# sombra de contato: calculada pelo Cycles em cada canto
sc.render.engine = 'CYCLES'; P = bpy.context.preferences.addons['cycles'].preferences; P.compute_device_type = 'HIP'; P.get_devices(); [setattr(d, 'use', d.type == 'HIP') for d in P.devices]; sc.cycles.device = 'GPU'; sc.cycles.samples = 64
w = D.worlds.new('w'); sc.world = w; w.light_settings.distance = .45; bpy.ops.mesh.primitive_plane_add(size=400, location=(60, 20, -.001)); chao = bpy.context.object; t0 = time.time()
# uma cópia com tudo junto: uma só passada, na mesma ordem de cantos das peças
bm = bmesh.new()
def junto():
    v0 = 0; Vs, Fs = [], []
    for o in O.values(): Vs += [tuple(o.matrix_basis @ v.co) for v in o.data.vertices]; Fs += [[i + v0 for i in p.vertices] for p in o.data.polygons]; v0 += len(o.data.vertices)
    me = D.meshes.new('tudo'); me.from_pydata(Vs, [], Fs); me.shade_smooth(); me.set_sharp_from_angle(angle=.90); me.color_attributes.new('AO', 'FLOAT_COLOR', 'CORNER'); me.materials.append(material('tudo')); o = D.objects.new('tudo', me); sc.collection.objects.link(o); return o
T = junto(); [setattr(o, 'hide_render', True) for o in O.values()]; bpy.ops.object.select_all(action='DESELECT'); T.select_set(True); bpy.context.view_layer.objects.active = T; print('pronto para a sombra', round(time.time() - t0, 1), flush=True)
bpy.ops.object.bake(type='AO', target='VERTEX_COLORS'); print('sombra', round(time.time() - t0, 1), 's', flush=True)
TA = np.empty(len(T.data.loops) * 4, np.float32); T.data.color_attributes['AO'].data.foreach_get('color', TA); D.objects.remove(T); ini = 0; [setattr(o, 'hide_render', False) for o in O.values()]
tri = 0; rel = []
for n, o in O.items():
    me = o.data; N = len(me.loops); a = TA[ini:ini + N * 4]; ini += N * 4; k = np.empty(N * 4, np.float32); me.color_attributes['Cor'].data.foreach_get('color', k); a = a.reshape(-1, 4)[:, :1]; k = k.reshape(-1, 4)
    f = np.empty(N, np.int32); me.loops.foreach_get('vertex_index', f); m_ = np.bincount(f, a[:, 0]) / np.maximum(1, np.bincount(f)); a = np.round(m_[f] * 24)[:, None] / 24;   # uma sombra por vértice: o arquivo fica bem menor
    mi = np.repeat([me.materials[p.material_index].name in ('luz', 'folha') for p in me.polygons], [p.loop_total for p in me.polygons]); luz = np.where(mi[:, None], .7 + .3 * a, .42 + .58 * a); k[:, :3] *= luz
    me.color_attributes['Cor'].data.foreach_set('color', k.ravel()); me.color_attributes.active_color = me.color_attributes['Cor']; me.color_attributes.render_color_index = 0; tx = np.repeat([me.materials[p.material_index].name.split('.')[0] in base.REPETE for p in me.polygons], [p.loop_total for p in me.polygons]); uv = np.empty(N * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2) * tx[:, None]; me.uv_layers[0].data.foreach_set('uv', uv.ravel()); me.calc_loop_triangles(); t = len(me.loop_triangles); tri += t; rel.append(f'{n} {t}')
print(' | '.join(rel)); print('total', tri)
if sys.argv[-1] == 'previa':
    for n, m in base.mats.items():
        nt = m.node_tree; p = next(x for x in nt.nodes if x.type == 'BSDF_PRINCIPLED'); vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Cor'; g = n.split('.')[0]; sai = vc.outputs[0]; p.inputs['Roughness'].default_value = {'liso': .45, 'metal': .25, 'couro': .5, 'madeira': .5}.get(g, .85); p.inputs['Metallic'].default_value = 1 if g == 'metal' else 0
        if '.' in n: q = nt.nodes.new('ShaderNodeMix'); q.data_type = 'RGBA'; q.blend_type = 'MULTIPLY'; q.inputs[0].default_value = 1; q.inputs[7].default_value = (*srgb({'a': '#4a5a62', 'b': '#e0a336', 'c': '#d9cfbd'}[n[-1]]), 1); nt.links.new(sai, q.inputs[6]); sai = q.outputs[2]
        if g in ('madeira', 'pedra'): t = nt.nodes.new('ShaderNodeTexImage'); t.image = D.images.load(os.path.join(AQUI, f'../../public/modelos/moveis/{g}_cor.webp')); q = nt.nodes.new('ShaderNodeMix'); q.data_type = 'RGBA'; q.blend_type = 'MULTIPLY'; q.inputs[0].default_value = 1; nt.links.new(sai, q.inputs[6]); nt.links.new(t.outputs[0], q.inputs[7]); sai = q.outputs[2]
        nt.links.new(sai, p.inputs['Base Color'])
        if g == 'luz': nt.links.new(sai, p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = 2
    col = 11; L = list(O.values()); x = y = 0; alt = 0; linhas = []
    for o in L:
        d = o.dimensions; passo = max(.5, d.x + .35)
        if x + passo > 15: x = 0; y -= max(1.1, alt + .5); alt = 0
        c = [min(v[0] for v in o.bound_box), max(v[0] for v in o.bound_box)]; o.location = (x - c[0], y, 0); x += passo; alt = max(alt, d.y)
    chao.location = (7, y / 2, 0); m = D.materials.new('ch'); m.use_nodes = True; next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color'].default_value = (.55, .53, .5, 1); chao.data.materials.append(m)
    s = D.lights.new('s', 'SUN'); s.energy = 3; s.angle = .1; q = D.objects.new('s', s); q.rotation_euler = (.7, .3, .4); sc.collection.objects.link(q); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.75, .8, .9, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .7
    c = D.cameras.new('c'); c.type = 'ORTHO'; q = D.objects.new('c', c); sc.collection.objects.link(q); sc.camera = q; sc.cycles.samples = 24; sc.cycles.use_denoising = True; sc.view_settings.view_transform = 'Standard'; sc.render.resolution_x, sc.render.resolution_y = 1900, 1150; print('altura da folha', y)
    for i in range(2): meio = y * (.25 + .5 * i); c.ortho_scale = 15.6; q.location = (7.2, meio - 20, 17); q.rotation_euler = (V((7.2, meio, .4)) - q.location).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = f'{TMP}/kit{i}.png'; bpy.ops.render.render(write_still=True)
else:
    D.objects.remove(chao); [setattr(o, 'location', (0, 0, 0)) for o in O.values()]; S = os.path.join(AQUI, '../../public/modelos/moveis.glb')
    bpy.ops.export_scene.gltf(filepath=S, export_format='GLB', export_materials='EXPORT', export_image_format='NONE', export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7, export_draco_position_quantization=14, export_draco_normal_quantization=9, export_draco_texcoord_quantization=12, export_draco_color_quantization=9); print('arquivo', round(os.path.getsize(S) / 1024), 'KB')
