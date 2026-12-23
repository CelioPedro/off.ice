# Forma do corpo e do rosto: os valores daqui são os da Lia, que servem de base para as outras. Usado pela etapa 1 e pelo laboratório de rostos (lab_rosto.py).
from comum import *
import addon_utils, numpy as np

MACRO = dict(gender=0.0, age=0.41, muscle=0.5, weight=0.42, proportions=0.8, height=0.5, cupsize=0.42, firmness=0.7, race=dict(asian=.2, caucasian=.7, african=.1))
CORPO = {'torso/measure-shoulder-dist-decr': .75, 'neck/neck-scale-horiz-decr': .55, 'neck/neck-scale-depth-decr': .15, 'neck/measure-neck-height-incr': .1}
# feições: nome do controle -> força. Os que começam com * valem para os dois lados.
FEICOES = {
    'head/head-oval': .6, 'forehead/forehead-nubian-incr': .2, 'eyebrows/eyebrows-trans-backward': .45, '*eyes/eye-corner2-up': .4, '*ears/ear-wing-decr': .8, '*ears/ear-scale-decr': .5,
    'nose/nose-scale-horiz-decr': .32, 'nose/nose-point-up': .4, 'nose/nose-scale-vert-decr': .2, 'nose/nose-width1-decr': .3, '*cheek/cheek-bones-incr': .3, '*cheek/cheek-volume-incr': .26,
    'chin/chin-width-decr': .38, 'chin/chin-height-incr': .22, 'chin/chin-triangle': .28, 'chin/chin-prominent-incr': .2, 'chin/chin-prognathism-incr': .12,  # a linha do perfil é acertada em ESTILO
    'mouth/mouth-scale-depth-decr': .1, 'mouth/mouth-upperlip-height-decr': .25, 'mouth/mouth-lowerlip-height-decr': .22, 'mouth/mouth-scale-horiz-incr': .2, 'mouth/mouth-scale-vert-decr': .25, 'mouth/mouth-angles-up': .55, 'mouth/mouth-cupidsbow-incr': .3, 'mouth/mouth-lowerlip-volume-incr': .2,
}
# proporções próprias, aplicadas por cima dos controles
ESTILO = dict(olho_x=.31, olho_z=.35, inclina=.10, afina=.082, cabeca=.07, testa=.97, boca_atras=0.0, temporas=.0088, mandibula=.0048, nuca=.12, cranio=.90, pescoco=.06, sobe_mand=.0085, garganta=.007, nuca_baixa=0.0, olho_fundo=.0038, labio_frente=.002, queixo_tras=.001, nariz_frente=.003, raiz_nariz=.0075, testa_frente=.0042)

def suave(a, b, x): t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def preparar():
    bpy.ops.wm.read_factory_settings(use_empty=True); addon_utils.enable('bl_ext.blender_org.mpfb', default_set=False)
def servicos():
    from bl_ext.blender_org.mpfb.services.humanservice import HumanService
    from bl_ext.blender_org.mpfb.services.targetservice import TargetService
    raiz = os.path.dirname(os.path.dirname(TargetService.target_full_path('head-oval')))
    def caminho(p): b = os.path.join(raiz, *p.split('/')); return next(b + x for x in ('.target.gz', '.target') if os.path.exists(b + x))
    return HumanService, TargetService, caminho

ZOLHO = 1.4021  # altura dos olhos da Lia antes da estilização: todos são modelados nela, e a altura real volta no site
def moldar(macro=None, feicoes=None, estilo=None, corpo=None):
    """cria a malha com as feições pedidas; o que vier em cada dicionário substitui o padrão"""
    H, T, caminho = servicos(); m = {**MACRO, **(macro or {})}; f = {**(corpo or CORPO), **({} if (feicoes or {}).get('zerar') else FEICOES), **{k: v for k, v in (feicoes or {}).items() if k != 'zerar'}}; S = {**ESTILO, **(estilo or {})}
    h = H.create_human(mask_helpers=False, detailed_helpers=True, extra_vertex_groups=True, feet_on_ground=True, scale=0.1, macro_detail_dict=m); h.name = 'Corpo'
    for k, v in f.items():
        if not v: continue
        for n in ([k[1:].replace('/', '/l-', 1), k[1:].replace('/', '/r-', 1)] if k[0] == '*' else [k]): T.load_target(h, caminho(n), weight=v, name=n.split('/')[-1])
    T.bake_targets(h)
    gi = {g.index: g.name for g in h.vertex_groups}; mem = [{gi[g.group] for g in v.groups} for v in h.data.vertices]
    def centro(n): a = [v.co for v, q in zip(h.data.vertices, mem) if n in q]; return V([(min(c[i] for c in a) + max(c[i] for c in a)) / 2 for i in range(3)])
    fator = ZOLHO / centro('helper-l-eye').z; h['escala'] = 1 / fator
    for v in h.data.vertices: v.co *= fator
    olhos = [centro('helper-l-eye'), centro('helper-r-eye')]; zo = olhos[0].z; print('olhos em', round(zo, 5), 'escala', round(1 / fator, 4)); queixo = zo - .092
    for v, q in zip(h.data.vertices, mem):
        c = v.co
        for o in olhos: # aumenta em volta de cada olho; o globo e os cílios vão junto
            d = V(((c.x - o.x) * .92, (c.y - o.y) * .55, (c.z - o.z) * 1.15)).length; k = (1 - suave(.017, .047, d)) * suave(o.y + .055, o.y + .022, c.y)
            if 'helper' in ' '.join(q) and abs(c.x - o.x) < .022 and abs(c.z - o.z) < .022 and c.y < o.y + .03: k = 1
            if k: c.x += (c.x - o.x) * S['olho_x'] * k; c.z += (c.z - o.z) * S['olho_z'] * k + S['inclina'] * (abs(c.x) - abs(o.x)) * k; c.y += (c.y - o.y) * .16 * k + S['olho_fundo'] * k * suave(.004, .016, abs(c.x))
        if c.z > queixo - .06 and c.y < .03: # afina da maçã do rosto para baixo
            k = suave(zo - .015, zo - .085, c.z) * suave(queixo - .055, queixo - .005, c.z); c.x *= 1 - S['afina'] * k
        if S['boca_atras']: k = suave(.040, .012, abs(c.x)) * suave(zo - .035, zo - .055, c.z) * suave(zo - .10, zo - .08, c.z) * suave(-.09, -.12, c.y); c.y += S['boca_atras'] * k
        # formato da cabeça: têmporas mais estreitas, mandíbula mais cheia, nuca e topo mais curtos
        lx = 1 if c.x > 0 else -1; a_ = abs(c.x)
        if c.z > queixo - .03:
            c.x -= lx * S['temporas'] * suave(.034, .080, a_) * suave(zo - .050, zo - .005, c.z)
            c.x += lx * S['mandibula'] * suave(.022, .050, a_) * suave(zo - .035, zo - .070, c.z) * suave(queixo - .030, queixo + .004, c.z) * suave(.03, -.02, c.y)
        if c.y > 0 and c.z > 1.36: c.y *= 1 - S['nuca'] * suave(1.38, 1.46, c.z)
        if c.z > zo + .07: c.z = zo + .07 + (c.z - zo - .07) * S['cranio']
        if 1.30 < c.z < queixo + .02: k = suave(1.30, 1.37, c.z) * suave(queixo + .02, queixo - .02, c.z) * suave(.09, .06, a_); c.x *= 1 + S['pescoco'] * k
        # perfil: a mandíbula sobe do queixo para a orelha, a garganta avança e a nuca entra
        if c.z > 1.28:
            k = suave(-.118, -.062, c.y) * suave(.03, .0, c.y) * suave(queixo - .050, queixo - .016, c.z) * suave(queixo + .040, queixo + .004, c.z); c.z += S['sobe_mand'] * k
            k = suave(.02, -.03, c.y) * suave(queixo - .075, queixo - .040, c.z) * suave(queixo + .004, queixo - .012, c.z) * suave(.075, .045, a_) * suave(-.12, -.09, c.y); c.y -= S['garganta'] * k
            k = suave(.0, .035, c.y) * suave(queixo - .075, queixo - .03, c.z) * suave(queixo + .045, queixo + .01, c.z); c.y -= S['nuca_baixa'] * k
        zt = zo + .045
        if c.z > zt: c.z = zt + (c.z - zt) * S['testa']
        k = suave(1.36, 1.46, c.z); e = S['cabeca']; c.x *= 1 + e * k; c.y = -.02 + (c.y + .02) * (1 + e * k); c.z += (c.z - 1.40) * e * k
    # linha do perfil: só profundidade, a vista de frente não muda
    corpo_ = [(v, q) for v, q in zip(h.data.vertices, mem)]; lb = [v.co for v, q in corpo_ if 'lips' in q and 'body' in q]; zl = sum(c.z for c in lb) / len(lb); meio_ = [v.co for v, q in corpo_ if 'body' in q and abs(v.co.x) < .004 and v.co.y < -.05]
    zn = min((c for c in meio_ if zl + .012 < c.z < zo - .005), key=lambda c: c.y).z; zr = zo + .012
    for v, q in corpo_:
        c = v.co; a_ = abs(c.x)
        if c.y > -.07 or c.z < zl - .06: continue
        c.y -= S['nariz_frente'] * suave(.016, .003, a_) * suave(zr, zn, c.z) * suave(zn - .016, zn - .004, c.z)
        c.y += S['raiz_nariz'] * suave(.026, .006, a_) * suave(zr + .034, zr + .004, c.z) * suave(zn + .010, zr - .002, c.z)
        c.y -= S['testa_frente'] * suave(.066, .015, a_) * suave(zo + .018, zo + .048, c.z) * suave(zo + .105, zo + .070, c.z)
        c.y -= S['labio_frente'] * suave(.034, .008, a_) * suave(zl + .022, zl + .006, c.z) * suave(zl - .018, zl - .006, c.z)
        c.y += S['queixo_tras'] * suave(.045, .012, a_) * suave(zl - .012, zl - .026, c.z)
    # lábios encostados em repouso
    lab = [v for v, q in zip(h.data.vertices, mem) if 'lips' in q and 'body' in q]; frente = min(v.co.y for v in lab); meio = [v.co.z for v in lab if abs(v.co.x) < .012 and v.co.y > frente + .004 and v.co.y < frente + .012]; zm = sum(meio) / len(meio) if meio else sum(v.co.z for v in lab) / len(lab)
    for v, q in zip(h.data.vertices, mem):
        c = v.co
        if 'body' in q and c.y < frente + .03: k = suave(.030, .020, abs(c.x)) * suave(.012, .003, abs(c.z - zm)); c.z += k * (.0013 if c.z < zm else -.0009)
    return h

def de(pessoa):
    """os argumentos de moldar() para uma pessoa da equipe"""
    import ficha; t = ficha.traduzir(pessoa, FEICOES, ESTILO); return t, dict(macro=t['macro'], feicoes=t['feicoes'], estilo=t['estilo'], corpo=t['corpo'] or None)
