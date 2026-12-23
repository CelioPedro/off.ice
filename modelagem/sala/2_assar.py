# Assa a luz (sem a cor dos materiais) num segundo mapa e exporta a malha. ALVO=arq|mov escolhe o que assar; ALVO=glb exporta.
import bpy, os, sys, numpy as np
TMP = f"C:/Users/{os.environ['USERNAME']}/AppData/Local/Temp/office-sala"; ALVO = os.environ['ALVO']; AQUI = os.path.dirname(os.path.abspath(__file__)); T = 2048
bpy.ops.wm.open_mainfile(filepath=TMP + ('/sala_uv.blend' if ALVO != 'uv' else '/sala.blend')); sc = bpy.context.scene; O = bpy.data.objects
def so(o): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
if ALVO == 'uv':
    for n in ('sala_arq', 'sala_mov'):
        o = O[n]; so(o); o.data.uv_layers.new(name='Luz'); o.data.uv_layers.active = o.data.uv_layers['Luz']; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=.0012, area_weight=0, correct_aspect=False, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT'); u = np.empty(len(o.data.loops) * 2, np.float32); o.data.uv_layers['Luz'].data.foreach_get('uv', u); print(n, 'uv', u.min(), u.max())
    bpy.ops.wm.save_as_mainfile(filepath=TMP + '/sala_uv.blend', check_existing=False)
elif ALVO == 'glb':
    for m in bpy.data.materials:
        nt = m.node_tree; nt.nodes.clear(); s = nt.nodes.new('ShaderNodeOutputMaterial'); p = nt.nodes.new('ShaderNodeBsdfPrincipled'); nt.links.new(p.outputs[0], s.inputs[0]); v = nt.nodes.new('ShaderNodeVertexColor'); v.layer_name = 'Cor'; nt.links.new(v.outputs[0], p.inputs['Base Color'])
    for n in ('arq', 'mov', 'porta', 'tela'):
        ca = O['sala_' + n].data.color_attributes; i = [a.name for a in ca].index('Cor'); ca.active_color_index = i; ca.render_color_index = i
    bpy.ops.object.select_all(action='DESELECT'); [O['sala_' + n].select_set(True) for n in ('arq', 'mov', 'porta', 'tela')]; sai = os.path.join(AQUI, '../../public/modelos/sala.glb')
    bpy.ops.export_scene.gltf(filepath=sai, export_format='GLB', use_selection=True, export_image_format='NONE', export_animations=False, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_yup=True, export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7, export_draco_position_quantization=14, export_draco_normal_quantization=10, export_draco_texcoord_quantization=14); print('arquivo', round(os.path.getsize(sai) / 1e6, 2), 'MB')
else:
    o = O['sala_' + ALVO]; O['sala_porta'].hide_render = True; sc.render.engine = 'CYCLES'; P = bpy.context.preferences.addons['cycles'].preferences; P.compute_device_type = 'HIP'; P.get_devices(); [setattr(d, 'use', d.type == 'HIP') for d in P.devices]; sc.cycles.device = 'GPU'; sc.cycles.samples = int(os.environ.get('AM', 480)); sc.cycles.max_bounces = 6; sc.cycles.caustics_reflective = False; sc.cycles.sample_clamp_indirect = 4; sc.render.bake.margin = 6
    im = bpy.data.images.new('luz', T, T, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; o.data.uv_layers.active = o.data.uv_layers['Luz']
    for m in o.data.materials: nt = m.node_tree; t = nt.nodes.new('ShaderNodeTexImage'); t.image = im; [setattr(x, 'select', False) for x in nt.nodes]; t.select = True; nt.nodes.active = t
    so(o); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=6); a = np.empty(T * T * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(T, T, 4)[::-1, :, :3]; np.save(f'{TMP}/luz_{ALVO}.npy', a.astype(np.float16)); print('luz', ALVO, np.percentile(a, [5, 50, 95, 99.5]).round(3))
