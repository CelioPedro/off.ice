# Confere a pintura: rosto com pele, olhos e sobrancelhas, sem cabelo. PESSOA=caio sh run.sh lab_pele.py
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comum import *
import json
abrir('2.blend'); sc = bpy.context.scene; O = bpy.data.objects; info = json.load(open(tmp('rosto.json')))
for o in sc.objects: o.hide_render = True
def tex(m, sq, arq, cor):
    nt = m.node_tree; i = nt.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(tmp(arq)); i.image.colorspace_settings.name = 'sRGB' if cor else 'Non-Color'; p = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    if sq == 'Normal': n = nt.nodes.new('ShaderNodeNormalMap'); n.inputs['Strength'].default_value = .7; nt.links.new(i.outputs[0], n.inputs['Color']); nt.links.new(n.outputs[0], p.inputs['Normal'])
    else: nt.links.new(i.outputs[0], p.inputs[sq])
pele = O['Pele']; pele.hide_render = False; m = principled('pele', rug=.5); tex(m, 'Base Color', 'pele_cor.png', True); tex(m, 'Normal', 'pele_nor.png', False); pele.data.materials.clear(); pele.data.materials.append(m); pele.modifiers.new('s', 'SUBSURF').render_levels = 1
for p in pele.data.polygons: p.use_smooth = True; p.material_index = 0
mo = principled('olho', rug=.1); tex(mo, 'Base Color', 'olho.png', True); r = info['raio'] * .965
for l in 'lr':
    c = V(info['olho_' + l]); bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=48, ring_count=32, location=c + V((0, r * .035, 0)), rotation=(math.pi / 2, 0, 0)); e = bpy.context.object; bpy.ops.object.transform_apply(location=False, rotation=True); bpy.ops.object.shade_smooth(); e.data.materials.append(mo); u = e.data.uv_layers.active.data
    for lp in e.data.loops: q = e.data.vertices[lp.vertex_index].co; u[lp.index].uv = (.5 + q.x / r * .5, .5 + q.z / r * .5) if q.y < 0 else (.02, .5)
if os.path.exists(tmp('4.blend')):
    with bpy.data.libraries.load(tmp('4.blend')) as (a, b): b.objects = [n for n in a.objects if n.startswith(('Cabelo', 'Acess'))]
    for o in b.objects: sc.collection.objects.link(o); o.hide_render = False
z = info['olho_l'][2] - .012; fotografar('pele', [((0, -.02, z), 1.9, az, el, 165) for az, el in ((0, 0), (40, 4), (90, 2), (150, 8))], (330, 420))
