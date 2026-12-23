# Etapa 7: a versão leve, para quem está longe. Mesmo esqueleto, sem expressões, uma malha de cor por vértice + pele + olhos.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comum import *
import numpy as np, bmesh
abrir('6.blend'); sc = bpy.context.scene; O = bpy.data.objects; rig = O['Esqueleto']; SAIDA = sys.argv[sys.argv.index('--') + 1]
def so(o): bpy.ops.object.select_all(action='DESELECT'); o.hide_set(False); o.select_set(True); bpy.context.view_layer.objects.active = o
def media(m):
    """cor média da textura do material, para entrar na cor do vértice"""
    n = next((n for n in m.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image and n.image.colorspace_settings.name == 'sRGB'), None)
    if not n: p = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); return np.ones(3) if p.inputs['Base Color'].is_linked else np.array(p.inputs['Base Color'].default_value[:3])
    a = np.empty(len(n.image.pixels), np.float32); n.image.pixels.foreach_get(a); a = a.reshape(-1, 4)[::7, :3]; return np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4).mean(0)
def reduzir(o, alvo):
    so(o); o.data.calc_loop_triangles(); t = len(o.data.loop_triangles)
    if t > alvo: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = alvo / t; bpy.ops.object.modifier_move_to_index(modifier='d', index=0); bpy.ops.object.modifier_apply(modifier='d')
for n in ('Boca', 'Cilios'): bpy.data.objects.remove(O[n])
pele, olhos = O['Pele'], O['Olhos']; pele.shape_key_clear()
bm = bmesh.new(); bm.from_mesh(olhos.data); u = bm.loops.layers.uv.active; bmesh.ops.delete(bm, geom=[f for f in bm.faces if all(abs(l[u].uv.x - .02) < .001 for l in f.loops)], context='FACES'); bm.to_mesh(olhos.data); bm.free()
reduzir(pele, 3600); reduzir(olhos, 380)
ALVO = dict(Cabelo=3600, CabeloNucleo=260, Roupa_linho=2700, Roupa_malha=1500, Roupa_jeans=1500, Roupa_lona=560, Roupa_metal=160, Roupa_liso=620); cor = []
if 'Roupa_linho' not in O: ALVO['Roupa_malha'] = 3000
for n, a in ALVO.items():
    if n not in O: continue
    o = O[n]; reduzir(o, a); k = media(o.data.materials[0]); at = o.data.color_attributes; d = at[0] if len(at) else None; N = len(o.data.loops); c = np.ones((N, 4), np.float32)
    li = np.empty(N, np.int32); o.data.loops.foreach_get('vertex_index', li)
    if d: q = np.empty(len(d.data) * 4, np.float32); d.data.foreach_get('color', q); q = q.reshape(-1, 4); c = q[li].copy() if d.domain == 'POINT' else q.copy()
    c[:, :3] *= k
    while len(at): at.remove(at[0])
    while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
    x = at.new('Cor', 'BYTE_COLOR', 'CORNER'); x.data.foreach_set('color', c.ravel()); at.active_color_index = at.render_color_index = 0; cor.append(o)
bpy.ops.object.select_all(action='DESELECT')
for o in cor: o.select_set(True)
bpy.context.view_layer.objects.active = cor[0]; bpy.ops.object.join(); c = cor[0]; c.name = 'Cores'; c.data.materials.clear(); m = bpy.data.materials.new('cores'); m.use_nodes = True; c.data.materials.append(m)
for p in c.data.polygons: p.material_index = 0
bpy.ops.object.select_all(action='DESELECT'); rig.hide_set(False); rig.select_set(True)
for o in (pele, olhos, c): o.select_set(True); o.data.calc_loop_triangles(); print('leve', o.name, len(o.data.loop_triangles))
bpy.ops.export_scene.gltf(filepath=SAIDA, export_format='GLB', use_selection=True, export_image_format='NONE', export_animations=False, export_morph=False, export_skins=True, export_def_bones=False, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_yup=True, export_tangents=False, export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7, export_draco_position_quantization=12, export_draco_normal_quantization=8, export_draco_texcoord_quantization=11, export_draco_color_quantization=8)
print('leve arquivo', round(os.path.getsize(SAIDA) / 1e3), 'KB')
