# Etapa 6: reduz, pinta oclusão nos vértices, prende ao esqueleto e exporta o boneco para o site.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comum import *
import numpy as np, json, ficha
abrir('5.blend'); sc = bpy.context.scene; O = bpy.data.objects; info = json.load(open(tmp('rosto.json'))); rig, corpo, pele = O['Esqueleto'], O['Corpo'], O['Pele']
SAIDA = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else tmp('lia.glb')
import bmesh
# só a pele de verdade empresta pesos: as peças auxiliares da base confundem o tecido
fonte = corpo.copy(); fonte.data = corpo.data.copy(); fonte.name = 'Fonte'; sc.collection.objects.link(fonte); fonte.shape_key_clear(); fonte.modifiers.clear(); ib = fonte.vertex_groups['body'].index; bm = bmesh.new(); bm.from_mesh(fonte.data); dl = bm.verts.layers.deform.verify(); bmesh.ops.delete(bm, geom=[v for v in bm.verts if ib not in v[dl]], context='VERTS'); bm.to_mesh(fonte.data); bm.free()
for g in list(fonte.vertex_groups):
    if g.name not in {b.name for b in rig.data.bones}: fonte.vertex_groups.remove(g)
fonte.hide_render = True
def so(o): bpy.ops.object.select_all(action='DESELECT'); o.hide_set(False); o.select_set(True); bpy.context.view_layer.objects.active = o
# olhos ganham osso próprio
so(rig); bpy.ops.object.mode_set(mode='EDIT'); eb = rig.data.edit_bones
for l in 'lr': b = eb.new('olho_' + l); c = V(info['olho_' + l]); b.head = c; b.tail = c + V((0, -.02, 0)); b.parent = eb['head']
bpy.ops.object.mode_set(mode='OBJECT')
# materiais finais
def tex(m, cor, nor, tinta, rug, forca=1):
    nt = m.node_tree; nt.nodes.clear(); out = nt.nodes.new('ShaderNodeOutputMaterial'); p = nt.nodes.new('ShaderNodeBsdfPrincipled'); nt.links.new(p.outputs[0], out.inputs[0]); p.inputs['Roughness'].default_value = rug
    a = nt.nodes.new('ShaderNodeTexImage'); a.image = bpy.data.images.load(tmp(cor), check_existing=True); vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Cor'; mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; nt.links.new(a.outputs[0], mx.inputs[6]); nt.links.new(vc.outputs[0], mx.inputs[7]); nt.links.new(mx.outputs[2], p.inputs['Base Color'])
    n = nt.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(tmp(nor), check_existing=True); n.image.colorspace_settings.name = 'Non-Color'; nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = forca; nt.links.new(n.outputs[0], nm.inputs['Color']); nt.links.new(nm.outputs[0], p.inputs['Normal'])
def liso(m, rug, metal): 
    nt = m.node_tree; nt.nodes.clear(); out = nt.nodes.new('ShaderNodeOutputMaterial'); p = nt.nodes.new('ShaderNodeBsdfPrincipled'); nt.links.new(p.outputs[0], out.inputs[0]); p.inputs['Roughness'].default_value = rug; p.inputs['Metallic'].default_value = metal; vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Cor'; nt.links.new(vc.outputs[0], p.inputs['Base Color'])
MM = {k: bpy.data.materials.new('m_' + k) for k in ('linho', 'jeans', 'lona', 'malha', 'metal', 'liso')}
tex(MM['linho'], 'linho_cor.png', 'linho_nor.png', None, .86, .8); tex(MM['jeans'], 'jeans_cor.png', 'jeans_nor.png', None, .9, .9); tex(MM['lona'], 'lona_cor.png', 'lona_nor.png', None, .85, .8); tex(MM['malha'], 'malha_cor.png', 'malha_nor.png', None, .92, .5); liso(MM['metal'], .26, 1); liso(MM['liso'], .45, 0)
# prefixo do objeto: (material, cor, triângulos máximos, prender em)
C = ficha.cores(); LIA = ficha.ID == 'lia'; TIPO = ficha.TODAS[ficha.ID]['roupa']['tipo']; TC = 'linho' if TIPO == 'aberta' else 'malha'
REGRAS = [('PunhoCamisa', TC, C['camisa'], 900, None), ('GolaCamiseta', 'malha', C['baixo'], 1100, None), ('Gola', TC, C['camisa'], 2600, None), ('Bainha', TC, C['camisa2'], 1500, None), ('Capuz2', TC, C['camisa'], 1500, None), ('Capuz', TC, C['camisa'], 3000, None), ('Cordao', 'liso', C['cadarco'], 300, None), ('BolsoMoletom', TC, C['camisa'], 500, None), ('BarraMoletom', TC, C['camisa'], 1700, None), ('Bolso', TC, C['camisa'], 400, None), ('Camiseta', 'malha', C['baixo'], 3000, None), ('Camisa', TC, C['camisa'], 15000 if TIPO == 'aberta' else 11000, None), ('Calca', 'jeans', C['calca'], 10000, None), ('Barra', 'jeans', C['barra'], 900, None),
    ('Meia', 'malha', '#f4ecdc', 400, 'pe'), ('Tenis', 'lona', C['tenis'], 2200, 'pe'), ('Sola', 'liso', C['sola'], 900, 'pe'), ('Cadarco', 'liso', C['cadarco'], 200, 'pe'), ('Lapis', 'liso', '#cf3f63', 200, None), ('Botao', 'liso', '#f4ecdc', 90, None), ('Colar', 'metal', '#d99a2b', 1200, None), ('Pingente', 'liso', '#c0283f', 300, None), ('Pulseira0', 'liso', '#cf3f63', 640, 'hand_l'), ('Pulseira1', 'liso', '#d9f1f7', 640, 'hand_l'), ('Pulseira2', 'metal', '#d99a2b', 640, 'hand_l'), ('Brinco', 'metal', '#d99a2b', 460, 'head'), ('Acess', 'liso', None, 1400, 'head')]
pecas = []
for o in list(sc.objects):
    r = next((r for r in REGRAS if o.type == 'MESH' and o.name.startswith(r[0])), None)
    if not r: continue
    so(o); cor_ = r[2] or '#' + o.data.materials[0].name.split('#')[1][:6]
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); o.data.calc_loop_triangles(); t = len(o.data.loop_triangles)
    if t > r[3]: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = r[3] / t; m.use_symmetry = False; bpy.ops.object.modifier_apply(modifier='d')
    while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
    o.data.uv_layers.new(name='UVMap'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.cube_project(cube_size=.04, correct_aspect=False, clip_to_bounds=False, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
    o.data.materials.clear(); o.data.materials.append(MM[r[1]]); o.vertex_groups.clear()
    for a in list(o.data.color_attributes): o.data.color_attributes.remove(a)
    o.data.color_attributes.new('Cor', 'BYTE_COLOR', 'POINT'); o['cor'] = cor_; bpy.ops.object.shade_smooth()
    if r[4]:
        lado = 'l' if sum(v.co.x for v in o.data.vertices) > 0 else 'r'; g = o.vertex_groups.new(name='foot_' + lado if r[4] == 'pe' else r[4]); g.add(range(len(o.data.vertices)), 1, 'REPLACE')
    else:
        m = o.modifiers.new('t', 'DATA_TRANSFER'); m.object = fonte; m.use_vert_data = True; m.data_types_verts = {'VGROUP_WEIGHTS'}; m.vert_mapping = 'POLYINTERP_NEAREST'; m.layers_vgroup_select_src = 'ALL'; m.layers_vgroup_select_dst = 'NAME'; bpy.ops.object.datalayout_transfer(modifier='t'); bpy.ops.object.modifier_apply(modifier='t')
    pecas.append(o)
# oclusão nos vértices, multiplicada pela cor da peça
sc.render.engine = 'CYCLES'; sc.cycles.samples = 40; sc.cycles.device = 'GPU'; P = bpy.context.preferences.addons['cycles'].preferences; P.compute_device_type = 'HIP'; P.get_devices()
for q in P.devices: q.use = q.type == 'HIP'
sc.world = sc.world or bpy.data.worlds.new('w'); sc.world.light_settings.distance = .12; corpo.hide_render = True
sc.render.bake.target = 'VERTEX_COLORS'
bpy.ops.object.select_all(action='DESELECT')
for o in pecas: o.select_set(True); o.data.color_attributes.active_color_index = 0; o.data.color_attributes.render_color_index = 0
bpy.context.view_layer.objects.active = pecas[0]; bpy.ops.object.bake(type='AO')
for o in pecas:
    n = len(o.data.vertices); a = np.empty(n * 4, np.float32); at = o.data.color_attributes[0].data; at.foreach_get('color', a); a = a.reshape(n, 4); k = np.clip(a[:, :3].mean(1), 0, 1); c = np.array(srgb(o['cor'])); piso = np.array([.46, .36, .32]); k = np.maximum(k, .88) if o.name.startswith('BolsoMoletom') else .5 + .5 * k if o.name.startswith(('BarraMoletom', 'Capuz')) else .62 + .38 * k if TIPO == 'camiseta' and o.name.startswith(('Camisa', 'Gola', 'Bainha')) else k; k = k[:, None] ** 1.15; a[:, :3] = c * (piso + (1 - piso) * k); a[:, 3] = 1; at.foreach_set('color', a.ravel().astype(np.float32))
# o que é rígido na cabeça
def prende(o, osso): o.vertex_groups.clear(); g = o.vertex_groups.new(name=osso); g.add(range(len(o.data.vertices)), 1, 'REPLACE')
for n in ('Cabelo', 'CabeloNucleo', 'Cilios', 'Boca'):
    if n in O: prende(O[n], 'head')
O['Boca'].shape_key_clear() if False else None
for l in 'lr': prende(O['Olho_' + l], 'olho_' + l)
def juntar(nome, lista):
    bpy.ops.object.select_all(action='DESELECT')
    for o in lista: o.hide_set(False); o.select_set(True)
    bpy.context.view_layer.objects.active = lista[0]; bpy.ops.object.join(); lista[0].name = nome; lista[0].data.name = nome; return lista[0]
finais = [pele, O['Boca'], O['Cilios'], *[O[n] for n in ('Cabelo', 'CabeloNucleo') if n in O], juntar('Olhos', [O['Olho_l'], O['Olho_r']])]
lotes = {k: [o for o in pecas if o.data.materials[0] == MM[k]] for k in MM}
for k, l in lotes.items(): finais.append(juntar('Roupa_' + k, l)) if l else None
bones = {b.name for b in rig.data.bones}
for o in finais:
    o.modifiers.clear(); o.parent = rig; o.matrix_parent_inverse.identity(); m = o.modifiers.new('a', 'ARMATURE'); m.object = rig
    for g in list(o.vertex_groups):
        if g.name not in bones: o.vertex_groups.remove(g)
    so(o); bpy.ops.object.vertex_group_limit_total(limit=4) if len(o.vertex_groups) > 4 else None; bpy.ops.object.vertex_group_normalize_all(lock_active=False) if o.vertex_groups else None
    o.data.calc_loop_triangles(); print(o.name, len(o.data.vertices), 'v', len(o.data.loop_triangles), 't', o.data.shape_keys and len(o.data.shape_keys.key_blocks))
salvar('6.blend')
bpy.ops.object.select_all(action='DESELECT'); rig.hide_set(False); rig.select_set(True)
for o in finais: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=SAIDA, export_format='GLB', use_selection=True, **(dict(export_image_format='WEBP', export_image_quality=82) if LIA else dict(export_image_format='NONE')), export_animations=False, export_morph=True, export_morph_normal=False, export_try_sparse_sk=True, export_skins=True, export_def_bones=False, **(dict(export_vertex_color='MATERIAL') if LIA else dict(export_vertex_color='ACTIVE', export_all_vertex_colors=False)), export_yup=True, export_tangents=False, export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7, export_draco_position_quantization=14, export_draco_normal_quantization=10, export_draco_texcoord_quantization=13, export_draco_color_quantization=8)
print('arquivo', round(os.path.getsize(SAIDA) / 1e6, 2), 'MB')
