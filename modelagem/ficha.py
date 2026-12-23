# Lê a ficha de uma pessoa e traduz os traços (de -1 a 1, os mesmos do montador) para os controles da base anatômica.
import json, os
AQUI = os.path.dirname(os.path.abspath(__file__)); TODAS = json.load(open(os.path.join(AQUI, 'fichas.json'), encoding='utf8')); ID = os.environ.get('PESSOA', 'lia')
ETNIA = dict(caio=(.1, .85, .05), dora=(.1, .88, .02), teo=(.03, .95, .02), maya=(.05, .15, .80), bia=(.22, .68, .10), nina=(.90, .10, 0), davi=(.02, .13, .85), iris=(.05, .93, .02), vitor=(.2, .7, .1), sofia=(.12, .86, .02), gil=(.05, .35, .60), julia=(.30, .68, .02), leo=(.04, .95, .01), rui=(.15, .45, .40), helena=(.05, .20, .75), lia=(.2, .7, .1))
IDADE = dict(caio=.52, dora=.74, teo=.55, maya=.40, bia=.48, nina=.38, davi=.52, iris=.46, vitor=.66, sofia=.42, gil=.68, julia=.42, leo=.44, rui=.45, helena=.64, lia=.41)
# ajustes de gosto, por cima da tradução: controles e estilo de cada um
AJUSTE = {}
_p = os.path.join(AQUI, 'ajustes.json')
if os.path.exists(_p): AJUSTE = json.load(open(_p, encoding='utf8'))

BASE_ELE = {'head/head-oval': .15, 'eyebrows/eyebrows-trans-backward': .15, '*ears/ear-wing-decr': .7, '*ears/ear-scale-decr': .25, 'nose/nose-scale-vert-decr': .15, 'nose/nose-scale-horiz-decr': .15, 'nose/nose-hump-decr': .2, '*cheek/cheek-bones-incr': .25, 'mouth/mouth-scale-depth-decr': .15, 'mouth/mouth-angles-up': .4, 'mouth/mouth-scale-horiz-incr': .15, 'mouth/mouth-scale-vert-decr': .15,
    'chin/chin-prominent-incr': .3, 'neck/neck-scale-horiz-decr': .2, 'neck/neck-scale-depth-decr': .15, '*eyes/eye-bag-decr': .5, '*eyes/eye-height1-incr': .45, '*eyes/eye-height2-incr': .75, '*eyes/eye-height3-incr': .45, '*eyes/eye-eyefold-up': .35, '*eyes/eye-scale-incr': .35}
ESTILO_ELE = dict(olho_x=.25, olho_z=.33, inclina=.05, afina=.03, cabeca=.09, testa=.96, temporas=.0065, mandibula=.0035, nuca=.10, cranio=.92, pescoco=0, sobe_mand=.006, garganta=.004, olho_fundo=.003, labio_frente=.0012, queixo_tras=0, nariz_frente=.002, raiz_nariz=.0045, testa_frente=.0025)

def dois(d, v, mais, menos, k):
    """soma força a um par de controles opostos"""
    if not v: return
    n = mais if v > 0 else menos; o = menos if v > 0 else mais; f = abs(v) * k
    if o in d: t = d[o] - f; d.pop(o); (d.__setitem__(o, t) if t > 0 else d.__setitem__(n, -t)) if t else None
    else: d[n] = min(1, d.get(n, 0) + f)

def traduzir(i=ID, base_ela=None, estilo_ela=None):
    f = TODAS[i]; r, c = f.get('rosto', {}), f.get('corpo', {}); ela = bool(c.get('busto')); g = lambda k: r.get(k, 0) or 0; q = lambda k: c.get(k, 0) or 0
    if i == 'lia': return dict(ficha=f, ela=True, macro={}, feicoes={}, estilo={}, corpo={})
    et = ETNIA[i]; macro = dict(gender=0.0 if ela else 1.0, age=IDADE[i], weight=max(.25, min(.85, .43 + .30 * q('peso'))), muscle=.5 if ela else .52 + .12 * q('ombros'), height=.5, proportions=.8 if ela else .72, race=dict(asian=et[0], caucasian=et[1], african=et[2]))
    d = dict(base_ela if ela else BASE_ELE); s = dict(estilo_ela if ela else ESTILO_ELE); d['zerar'] = 1
    H = '-horiz-'; dois(d, g('largura'), 'head/head-scale-horiz-incr', 'head/head-scale-horiz-decr', .45); dois(d, g('comprimento'), 'head/head-scale-vert-incr', 'head/head-scale-vert-decr', .40)
    dois(d, g('maxilar'), 'chin/chin-bones-incr', 'chin/chin-bones-decr', .5); s['mandibula'] += .0035 * g('maxilar'); s['afina'] -= .035 * g('maxilar'); dois(d, g('queixo'), 'chin/chin-width-incr', 'chin/chin-width-decr', .40); dois(d, g('queixoFrente'), 'chin/chin-prominent-incr', 'chin/chin-prominent-decr', .3)
    dois(d, g('bochecha'), '*cheek/cheek-volume-incr', '*cheek/cheek-volume-decr', .5); dois(d, g('macas'), '*cheek/cheek-bones-incr', '*cheek/cheek-bones-decr', .35); dois(d, g('testa'), 'forehead/forehead-scale-vert-incr', 'forehead/forehead-scale-vert-decr', .3); dois(d, g('arcada'), 'eyebrows/eyebrows-trans-forward', 'eyebrows/eyebrows-trans-backward', .35); dois(d, g('orelha'), '*ears/ear-scale-incr', '*ears/ear-scale-decr', .5)
    s['olho_x'] += .07 * g('olhoTamanho'); s['olho_z'] += .06 * g('olhoTamanho') + .07 * g('olhoAbertura'); s['inclina'] += .08 * g('olhoInclinacao'); dois(d, g('olhoDistancia'), '*eyes/eye-trans-out', '*eyes/eye-trans-in', .35); dois(d, g('olhoInclinacao'), '*eyes/eye-corner2-up', '*eyes/eye-corner2-down', .45)
    dois(d, g('narizLargura'), 'nose/nose-scale-horiz-incr', 'nose/nose-scale-horiz-decr', .45); dois(d, g('narizComprimento'), 'nose/nose-scale-vert-incr', 'nose/nose-scale-vert-decr', .35); s['nariz_frente'] += .0025 * g('narizProjecao'); dois(d, g('narizPonte'), 'nose/nose-hump-incr', 'nose/nose-hump-decr', .35); dois(d, g('narizPonta'), 'nose/nose-point-up', 'nose/nose-point-down', .4)
    dois(d, g('bocaLargura'), 'mouth/mouth-scale-horiz-incr', 'mouth/mouth-scale-horiz-decr', .45); dois(d, g('labioCima'), 'mouth/mouth-upperlip-height-incr', 'mouth/mouth-upperlip-height-decr', .35); dois(d, g('labioBaixo'), 'mouth/mouth-lowerlip-height-incr', 'mouth/mouth-lowerlip-height-decr', .35); dois(d, g('sorriso'), 'mouth/mouth-angles-up', 'mouth/mouth-angles-down', .3)
    dois(d, q('peso') - (.15 if ela else .1), 'head/head-fat-incr', 'head/head-fat-decr', .55); s['mandibula'] += .003 * max(0, q('peso'))
    if IDADE[i] > .6: d['*eyes/eye-height2-incr'] = d.get('*eyes/eye-height2-incr', 0) + .35  # a idade fecha as pálpebras além da conta
    k = {'neck/measure-neck-height-incr': .1}; dois(k, q('ombros') - (.9 if ela else 0), 'torso/measure-shoulder-dist-incr', 'torso/measure-shoulder-dist-decr', .7 if ela else .45); dois(d, q('pescoco'), 'neck/neck-scale-horiz-incr', 'neck/neck-scale-horiz-decr', .35)
    a = AJUSTE.get(i, {}); d.update(a.get('feicoes', {})); s.update(a.get('estilo', {})); macro.update(a.get('macro', {})); k.update(a.get('corpo', {})); return dict(ficha=f, ela=ela, macro=macro, feicoes=d, estilo=s, corpo=k)

def linha_cabelo(i=ID):
    """altura em que o cabelo nasce, em relação aos olhos, conforme o ângulo em volta da cabeça (0 = testa, pi = nuca)"""
    f = TODAS[i]
    if f['corpo'].get('busto'): return [0, .5, .85, 1.12, 1.28, 1.40, 1.54, 1.66, 1.80, 2.2, 2.6, 3.15], [.070, .066, .050, .018, -.014, .002, .006, -.012, -.034, -.044, -.047, -.048]
    r = .006 * max(0, f['rosto'].get('testa', 0)) + (.006 if IDADE[i] > .6 else 0)
    return [0, .35, .70, .95, 1.10, 1.20, 1.30, 1.42, 1.54, 1.66, 1.80, 2.2, 2.6, 3.15], [.068 + r, .071 + r * 1.5, .063 + r, .034, .006, -.022, -.024, -.004, .006, -.012, -.036, -.050, -.056, -.058]

def barba(tipo, ax, y, z, info):
    """0 a 1: onde nasce a barba. Serve para números e para matrizes"""
    import numpy as np
    s = lambda a, b, x: (lambda q: q * q * (3 - 2 * q))(np.clip((x - a) / (b - a), 0, 1)); (_, _, l0), (lx, _, l1) = info['labios']; oz = info['olho_l'][2]; nz = info['nariz'][2]; ch = info['queixo']
    face = np.interp(ax, [0, .018, .030, .042, .056, .066, .076], [l1 - .004, l1 - .002, l1 + .004, l1 + .010, oz - .040, oz - .022, oz - .008]); boca = s(1.0, 1.25, np.hypot(ax / (lx * 1.02), (z - (l0 + l1) / 2) / ((l1 - l0) * .60)))
    baixo = s(ch - .022, ch - .004, z - .42 * np.maximum(0, y + .092)); queixo_ = s(face + .003, face - .004, z) * baixo * s(.0, -.030, y) * boca; big = s(lx * 1.18, lx * .92, ax + .45 * np.maximum(0, z - l1)) * s(l1 - .003, l1 + .001, z) * s(nz - .006, nz - .011, z) * s(-.085, -.10, y) * s(.0, .0035, ax)
    if tipo == 'bigode': return big
    if tipo == 'cavanhaque': return np.maximum(big * .9, queixo_ * s(lx * 1.22, lx * .95, ax) * s(-.095, -.108, y))
    return np.maximum(big, queixo_)

BARRA = ('lia', 'maya', 'davi', 'julia', 'rui', 'leo', 'sofia', 'iris')  # calça com a barra dobrada
def mistura(a, b, k): h = lambda c: [int(c[i:i + 2], 16) for i in (1, 3, 5)]; return '#' + ''.join('%02x' % round(x * (1 - k) + y * k) for x, y in zip(h(a), h(b)))
def cores(i=ID):
    """cores das peças. As da Lia são as aprovadas; as dos outros vêm da ficha"""
    f = TODAS[i]; r = f['roupa']; claro = lambda c: sum(int(c[k:k + 2], 16) for k in (1, 3, 5)) / 765
    if i == 'lia': return dict(camisa='#e6a836', camisa2='#e09f2e', baixo='#f4ecdc', calca='#46698c', barra='#93abc2', tenis='#c93f60', sola='#efe6d4', cadarco='#f4ecdc')
    ca = mistura(f['calca'], '#ffffff', .06); te = f['tenis']
    return dict(camisa=r['cor'], camisa2=mistura(r['cor'], '#000000', .07), baixo=r.get('baixo', '#f4ecdc'), calca=ca, barra=mistura(ca, '#ffffff', .42 if claro(ca) < .75 else .0) if i in BARRA else mistura(ca, '#000000', .06), tenis=te, sola='#efe6d4' if claro(te) < .85 else '#e2d6c0', cadarco='#f4ecdc' if claro(te) < .80 else mistura(r['cor'], '#ffffff', .1))
