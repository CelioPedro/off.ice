# Ferramentas comuns das etapas de modelagem (rodam dentro do Blender).
import bpy, math, os, sys, mathutils
V = mathutils.Vector
TMP = os.environ.get('LIA_TMP') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '.tmp')
os.makedirs(TMP, exist_ok=True)
def tmp(n): return os.path.join(TMP, n)
def abrir(n): bpy.ops.wm.open_mainfile(filepath=tmp(n))
def salvar(n): bpy.ops.wm.save_as_mainfile(filepath=tmp(n), check_existing=False)

def principled(nome, cor=(.8, .8, .8), rug=.5, metal=0, **extra):
    m = bpy.data.materials.new(nome); m.use_nodes = True
    p = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    p.inputs['Base Color'].default_value = (*cor, 1); p.inputs['Roughness'].default_value = rug; p.inputs['Metallic'].default_value = metal
    for k, v in extra.items(): p.inputs[k.replace('_', ' ')].default_value = v
    return m

def srgb(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)

def estudio():
    """luz de estúdio neutra para as prévias"""
    sc = bpy.context.scene
    if 'previa' in bpy.data.objects: return
    def area(n, loc, e, cor, t):
        l = bpy.data.lights.new(n, 'AREA'); l.energy = e; l.color = cor; l.size = t; o = bpy.data.objects.new(n, l); o.location = loc
        o.rotation_euler = (V((0, 0, 1.3)) - V(loc)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)
    area('previa', (-1.6, -2.4, 2.6), 90, (1, .92, .83), 1.4); area('previa2', (2.4, -1.6, 1.8), 34, (.8, .9, 1), 2); area('previa3', (.6, 2.4, 2.6), 70, (1, .95, .9), 1)
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes.get('Background'); bg.inputs[0].default_value = (.62, .6, .57, 1); bg.inputs[1].default_value = .55

def fotografar(nome, vistas, tam=(520, 620), motor='BLENDER_EEVEE', amostras=16):
    """vistas: lista de (alvo, distância, azimute em graus, altura em graus, lente)"""
    estudio(); sc = bpy.context.scene
    try: sc.render.engine = motor
    except TypeError: sc.render.engine = 'BLENDER_EEVEE_NEXT'
    if motor == 'CYCLES':
        sc.cycles.samples = amostras; sc.cycles.use_denoising = True; P = bpy.context.preferences.addons['cycles'].preferences
        try:
            P.compute_device_type = 'HIP'; P.get_devices(); [setattr(d, 'use', d.type == 'HIP') for d in P.devices]; sc.cycles.device = 'GPU'
        except Exception as e: print('sem GPU', e)
    sc.view_settings.view_transform = 'Standard'; sc.render.resolution_x, sc.render.resolution_y = tam; sc.render.resolution_percentage = 100
    c = bpy.data.cameras.new('cam'); cam = bpy.data.objects.new('cam', c); sc.collection.objects.link(cam); sc.camera = cam; arq = []
    for i, (alvo, d, az, el, lente) in enumerate(vistas):
        a, e = math.radians(az), math.radians(el); c.lens = lente; alvo = V(alvo)
        cam.location = alvo + V((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))) * d; cam.rotation_euler = (alvo - cam.location).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = tmp(f'{nome}-{i}.png'); bpy.ops.render.render(write_still=True); arq.append(sc.render.filepath)
    bpy.data.objects.remove(cam)
    import numpy as np
    ims = [];
    for a in arq:
        im = bpy.data.images.load(a); w, h = im.size; ims.append(np.array(im.pixels[:]).reshape(h, w, 4)); bpy.data.images.remove(im); os.remove(a)
    J = np.concatenate(ims, 1); o = bpy.data.images.new('folha', J.shape[1], J.shape[0]); o.pixels = J.ravel().tolist(); o.filepath_raw = tmp(f'{nome}.png'); o.file_format = 'PNG'; o.save(); bpy.data.images.remove(o)
