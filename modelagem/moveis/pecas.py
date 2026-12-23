# As peças do kit. Coordenadas do site: quem senta olha para +z; a origem fica no chão, no centro da peça.
from base import *
FOLHAS = ['#4d7a44', '#3f6a3b', '#5a8449', '#456f3f']
# ---------------------------------------------------------------- assentos
def rodizios(R=.31, cor=PRETO, metal='liso'):
    for i in range(5):
        a = i * 2 * pi / 5 + .3; b = giro(0, -a, 0); cx(R * .52, .083, 0, R * .92, .026, .042, metal, cor, .008, rz=-.07, base=b); cl(R - .01, .06, 0, .010, .04, 'liso', PRETO, v=8, base=b)
        for s in (-1, 1): cl(R + .005, .030, s * .014, .030, .018, 'liso', '#2b2d2f', v=14, rx=pi / 2, base=b)
    cl(0, .10, 0, .042, .07, metal, cor, .032); cl(0, .24, 0, .020, .26, 'metal', METAL, v=14); cl(0, .20, 0, .029, .15, 'liso', PRETO, v=14)
peca('cadeira'); rodizios()
cx(0, .392, -.02, .20, .045, .26, 'liso', PRETO, .012); tubo([(.09, .392, .02), (.22, .392, .03)], .008, 'liso', PRETO, 6); cx(.235, .392, .03, .05, .012, .03, 'liso', PRETO, .005)
almofada(0, .425, 0, .47, .03, .45, 'liso', PRETO, .014, 0, n=3, curva=lambda p: p + V((0, .014 * (p.x / .235) ** 2 - .03 * max(0, p.z / .225) ** 3, 0)))
almofada(0, .468, .005, .50, .066, .49, 'tecido.a', r=.032, fofo=.010, curva=lambda p: p + V((0, .016 * (p.x / .25) ** 2 - .032 * max(0, p.z / .245) ** 3, 0)))
cb = lambda p: p + V((0, 0, .050 * (p.x / .23) ** 2 + .018 * math.cos((p.y + .10) / .26 * pi / 2)))
almofada(0, .835, -.305, .46, .50, .052, 'tecido.a', r=.025, fofo=.008, eixo=2, curva=cb, rx=-.13); almofada(0, .835, -.328, .44, .47, .020, 'liso', PRETO, r=.009, fofo=0, eixo=2, curva=cb, rx=-.13, n=3)
tubo([(0, .395, -.10), (0, .390, -.27), (0, .44, -.345), (0, .60, -.352), (0, .80, -.340)], .019, 'liso', PRETO, 8); cx(0, .80, -.338, .16, .10, .022, 'liso', PRETO, .008, rx=-.13)
peca('cadeira_reuniao'); rodizios(.29, METAL, 'metal'); cx(0, .40, 0, .18, .03, .22, 'liso', PRETO, .01)
almofada(0, .452, .01, .49, .075, .49, 'couro.a', r=.035, fofo=.008, curva=lambda p: p + V((0, .012 * (p.x / .25) ** 2 - .03 * max(0, p.z / .245) ** 3, 0)))
for y, h in ((.62, .16), (.785, .16), (.95, .16)): almofada(0, y, -.255 - (y - .62) * .17, .47, h, .055, 'couro.a', r=.026, fofo=.010, eixo=2, rx=-.17, curva=lambda p: p + V((0, 0, .045 * (p.x / .235) ** 2)))
for s in (-1, 1): tubo([(s * .15, .41, -.05), (s * .275, .42, -.06), (s * .285, .52, -.02), (s * .285, .645, .06)], .011, 'metal', METAL, 8); cx(s * .285, .655, -.01, .045, .022, .27, 'liso', PRETO, .009, seg=2); tubo([(s * .285, .645, -.10), (s * .25, .66, -.24), (s * .16, .72, -.30)], .010, 'metal', METAL, 8)
peca('banqueta'); torno(0, 0, 0, [(0, 0), (.17, 0), (.175, .006), (.17, .014), (.04, .022), (.02, .04), (.018, .66), (0, .66)], 'liso', PRETO); tubo([(math.cos(a) * .13, .26, math.sin(a) * .13) for a in [i * pi / 8 for i in range(16)]], .008, 'metal', METAL, 6, 1, True); [tubo([(0, .26, 0), (math.cos(a) * .13, .26, math.sin(a) * .13)], .006, 'metal', METAL, 6) for a in (0, 2.09, 4.19)]
cl(0, .665, 0, .11, .02, 'liso', PRETO); torno(0, .675, 0, [(0, 0), (.165, 0), (.18, .012), (.182, .035), (.165, .052), (.09, .058), (0, .055)], 'couro.a', v=28)
peca('poltrona')
for sx in (-1, 1):
    for sz in (-1, 1): cl(sx * .29, .09, sz * .27, .013, .19, 'madeira', CARV, .019, v=12, rx=sz * -.14, rz=sx * .14)
almofada(0, .245, 0, .70, .12, .70, 'tecido.a', r=.05, fofo=0); almofada(0, .365, .04, .54, .15, .58, 'tecido.a', r=.055, fofo=.025); almofada(0, .56, -.285, .66, .56, .15, 'tecido.a', r=.07, fofo=.025, eixo=2, rx=-.2, curva=lambda p: p + V((0, 0, .07 * (p.x / .33) ** 2)))
for s in (-1, 1): almofada(s * .335, .40, .0, .11, .34, .64, 'tecido.a', r=.05, fofo=.008, eixo=0, curva=lambda p: p + V((0, -.05 * max(0, p.z / .32), 0)))
almofada(.03, .53, -.13, .36, .27, .11, 'tecido.b', r=.05, fofo=.03, eixo=2, rx=-.35, rz=.12)
def sofa(n, w, lugares):
    peca(n)
    for sx in (-1, 1):
        for sz in (-1, 1): cl(sx * (w / 2 - .13), .06, sz * .28, .016, .13, 'madeira', CARV, .022, v=12)
    almofada(0, .20, 0, w - .06, .16, .78, 'tecido.a', r=.045, fofo=0); a = (w - .40) / lugares
    for i in range(lugares): x = -w / 2 + .20 + a * (i + .5); almofada(x, .355, .055, a - .008, .17, .64, 'tecido.a', r=.06, fofo=.022); almofada(x, .605, -.235, a - .012, .40, .19, 'tecido.a', r=.08, fofo=.035, eixo=2, rx=-.2)
    almofada(0, .47, -.345, w - .10, .54, .13, 'tecido.a', r=.055, fofo=0, eixo=2)
    for s in (-1, 1): almofada(s * (w / 2 - .10), .385, .0, .19, .43, .80, 'tecido.a', r=.075, fofo=.012, eixo=0)
    almofada(-w / 2 + .38, .60, -.05, .40, .38, .13, 'tecido.b', r=.06, fofo=.04, eixo=2, rx=-.35, rz=.14); almofada(w / 2 - .40, .59, -.06, .36, .34, .12, 'tecido.c', r=.055, fofo=.04, eixo=2, rx=-.35, rz=-.18)
sofa('sofa', 1.95, 2); sofa('banco_sofa', 2.3, 3)
peca('pufe'); torno(0, 0, 0, [(0, .01), (.40, .01), (.45, .04), (.475, .15), (.465, .28), (.41, .355), (.25, .385), (0, .375)], 'tecido.a', v=36); tubo([(math.cos(a) * .467, .27, math.sin(a) * .467) for a in [i * pi / 14 for i in range(28)]], .006, 'tecido.a', TINTA, 6, 1, True)
peca('pufe_saco'); almofada(0, .24, 0, .84, .50, .84, 'tecido.a', r=.23, fofo=.02, n=6, curva=lambda p: V((p.x * (1 - .18 * max(0, p.y / .25)), p.y * (1 + .45 * max(0, -p.z / .42)) - (.10 * math.exp(-((p.x / .22) ** 2 + ((p.z - .06) / .24) ** 2)) if p.y > .05 else 0), p.z * (1 - .22 * max(0, p.y / .25)) - .05 * max(0, p.y / .25))))
for s in (-1, 1): tubo([(s * .30, .02, .34), (s * .33, .25, .30), (s * .24, .46, .06), (s * .16, .56, -.2)], .005, 'tecido.a', TINTA, 5)
# ---------------------------------------------------------------- mesas
def pe_quadro(x, d=.74, h=.70, t=.045, z=0):
    """quadro de aço com pés levemente abertos"""
    for s in (-1, 1): cx(x, h / 2, z + s * (d / 2 - .022), t, h - .03, t, 'liso', PRETO, .005, rx=-s * .03)
    cx(x, .017, z, t + .012, .022, d + .05, 'liso', PRETO, .006); cx(x, h - .012, z, t, .024, d - .02, 'liso', PRETO, .004)
def mesa(n, w, tampo, cor, d=.90):
    peca(n); L = w / 2 - .11; cx(0, .7425, 0, w, .032, d, tampo, cor, .004, 2)
    if tampo != 'madeira': cx(0, .7245, 0, w - .004, .010, d - .004, 'madeira', CARV, 0)   # miolo de madeira aparente na borda
    for a in (-L, L): pe_quadro(a, d - .14)
    for z in (-.24, .24): cx(0, .695, z, w - .2, .028, .045, 'liso', PRETO, .004)
    cx(0, .62, .27, w - .55, .010, .15, 'liso', PRETO, .002); [cx(0, .655, .27 + s * .075, w - .55, .075, .006, 'liso', PRETO, .002) for s in (-1, 1)]   # calha dos cabos
    tubo([(w * .12, .74, .30), (w * .12, .60, .30), (w * .13, .30, .33), (w * .2, .02, .36), (w * .3, .008, .40)], .006, 'fosco', '#2b2d2f', 6)
for n, w in (('200', 2.0), ('178', 1.78), ('170', 1.70)): mesa('mesa_b' + n, w, 'liso', BRANCO); mesa('mesa_c' + n, w, 'madeira', CARV); mesa('mesa_n' + n, w, 'madeira', NOG)
mesa('mesa_c250', 2.5, 'madeira', CARV, .95)
peca('bancada'); W = 8.95; cx(0, .7425, 0, W, .032, .90, 'liso', BRANCO, .004, 2); cx(0, .7245, 0, W - .004, .010, .896, 'madeira', CARV, 0); [pe_quadro(x, .76) for x in (-4.37, -2.32, 0, 2.33, 4.38)]; cx(0, .62, .30, W - .3, .010, .16, 'liso', PRETO, .002); cx(0, .655, .38, W - .3, .075, .006, 'liso', PRETO, .002)
for x in (-1.16, -3.47, 1.18, 3.38): cx(x, .764, .06, .26, .012, .10, 'liso', PRETO, .003)
for x in (-2.36, 0, 2.34): cx(x, .93, .10, .024, .34, .70, 'tecido.a', TINTA, .009, 2); [cx(x, .765, .10 + s * .25, .034, .02, .06, 'liso', PRETO, .003) for s in (-1, 1)]   # painéis entre um posto e outro
peca('mesa_reuniao'); cx(0, .735, 0, 3.0, .045, 1.12, 'madeira', CARV, .012, 3); [(cx(x, .36, 0, .07, .70, .74, 'liso', PRETO, .006), cx(x, .015, 0, .10, .03, .95, 'liso', PRETO, .006)) for x in (-1.08, 1.08)]; cx(0, .55, 0, 2.1, .08, .04, 'liso', PRETO, .005); cx(0, .762, 0, .34, .008, .11, 'liso', PRETO, .002)
def redonda(n, r, h, tampo, cor, base='liso'):
    peca(n); e = .028; torno(0, h - e, 0, [(0, 0), (r - .03, 0), (r, .014), (r, e - .004), (r - .004, e), (0, e)], tampo, cor, v=44); torno(0, 0, 0, [(0, 0), (r * .62, 0), (r * .63, .008), (r * .60, .016), (.05, .03), (.028, .06), (.026, h - .10), (.07, h - e), (0, h - e)], base, PRETO, v=32)
redonda('mesa_alta', .42, 1.06, 'madeira', CARV); redonda('mesa_trabalho', .62, .74, 'madeira', NOG); redonda('mesa_estudio', .46, .76, 'liso', PRETO)
peca('mesa_centro'); torno(0, .50, 0, [(0, 0), (.36, 0), (.40, .018), (.40, .036), (.394, .042), (0, .042)], 'madeira', NOG, v=44); [tubo([(math.cos(a) * .20, .50, math.sin(a) * .20), (math.cos(a) * .30, .005, math.sin(a) * .30)], .013, 'liso', PRETO, 10, r2=.009, reto=True) for a in (.4, 2.49, 4.59)]
# ---------------------------------------------------------------- em cima da mesa
def tela(n, w, h, alto):
    """monitor de frente para +z; a imagem é posta no site"""
    peca(n); y = .14 + alto + h / 2; cx(0, .008, -.045, .24, .010, .17, 'liso', PRETO, .004); tubo([(0, .012, -.085), (0, y * .6, -.085), (0, y, -.07)], .017, 'liso', PRETO, 10); cx(0, y, -.052, .11, .11, .03, 'liso', '#2b2d2f', .008)
    almofada(0, y, -.018, w * .96, h * .92, .034, 'liso', '#26282b', r=.016, fofo=.010, eixo=2, n=3); cx(0, y, .004, w, h, .016, 'liso', PRETO, .005, 2); cx(0, y - h / 2 + .010, .0125, .03, .003, .001, 'liso', '#8f9396', 0); cx(w * .3, y + h * .30, -.047, .11, .012, .003, 'liso.a', TINTA, .001)
tela('monitor', .68, .408, 0); tela('monitor_p', .62, .372, 0); tela('monitor_alto', .68, .408, .16)
peca('teclado')   # 0 no tampo; quem digita está em -z
cx(-.12, .003, 0, .92, .005, .34, 'fosco.a', TINTA, .002); cx(0, .014, 0, .42, .014, .135, 'liso', '#d9d5cc', .005, 2, rx=-.03); y0 = .0235
for f in range(5):
    x = -.197
    for i in range([14, 14, 13, 12, 8][f]):
        w = {4: [.026, .026, .026, .150, .026, .026, .026, .026]}.get(f, None); w = w[i] if w else (.394 - .0275 * [13, 13, 12, 11][f]) if i == [13, 0, 12, 11][f] else .025
        cx(.394 / 2 - (x + .197) - w / 2, y0 + (2 - f) * -.0005, .050 - f * .0255, w, .008, .022, 'liso', '#f3f1ec' if (f, i) not in ((0, 0), (2, 12)) else '#e0a336', 0); x += w + .0027
almofada(-.36, .018, -.01, .062, .030, .108, 'liso', '#e9e6df', r=.015, fofo=.006, n=3, curva=lambda p: p + V((0, -.006 * max(0, -p.z / .05), 0))); cx(-.36, .034, .022, .006, .006, .016, 'liso', GRAF, .002)
peca('notebook')   # tela virada para -z
cx(0, .010, 0, .36, .012, .25, 'metal', '#a9acb0', .004, 2); cx(0, .0165, .025, .31, .001, .11, 'liso', PRETO, 0); cx(0, .0165, -.075, .11, .001, .07, 'liso', '#8f9396', 0); [cx(-.142 + i * .0218, .0178, .068 - f * .0215, .0185, .0015, .018, 'liso', '#3a3d40', 0) for f in range(5) for i in range(14)]
B = MX.Translation((0, .016, .125)) @ giro(.26); cx(0, .125, .004, .36, .245, .008, 'metal', '#a9acb0', .004, 2, base=B); cx(0, .128, -.0008, .345, .225, .002, 'liso', PRETO, 0, base=B); cl(0, .135, .0085, .018, .001, 'liso', '#e9e6df', rx=pi / 2, base=B, b=0)
peca('caneca'); torno(0, 0, 0, [(0, .002), (.034, 0), (.039, .006), (.042, .05), (.043, .092), (.041, .096), (.0385, .092), (.0375, .078), (0, .078)], 'liso.a', v=24); torno(0, .0785, 0, [(.0375, 0), (0, .0005)], 'liso', '#3b2416', v=20); tubo([(.040, .075, 0), (.060, .076, 0), (.069, .052, 0), (.060, .026, 0), (.039, .022, 0)], .0055, 'liso.a', TINTA, 8, 4)
peca('luminaria')
torno(0, 0, 0, [(0, 0), (.085, 0), (.09, .006), (.086, .016), (.02, .024), (.012, .04), (0, .04)], 'liso.a', v=32); A, Bq, Cq = (0, .03, 0), (.10, .40, 0), (-.20, .58, 0)
for s in (-.012, .012): tubo([(A[0], A[1], s), (Bq[0], Bq[1], s)], .0055, 'liso.a', TINTA, 8, reto=True); tubo([(Bq[0], Bq[1], s), (Cq[0], Cq[1], s)], .0055, 'liso.a', TINTA, 8, reto=True)
for q in (A, Bq, Cq): cl(*q, .016, .045, 'metal', METAL, rx=pi / 2, v=14)
torno(-.235, .55, 0, [(.030, .075), (.040, .07), (.052, .03), (.088, -.045), (.084, -.045), (.048, .03), (0, .04)], 'liso.a', v=28, rz=-.35); bola(-.245, .535, 0, .026, 'luz', '#ffe2ae', 12)
peca('porta_canetas'); torno(0, 0, 0, [(0, 0), (.037, 0), (.04, .004), (.04, .10), (.036, .10), (.036, .01), (0, .01)], 'fosco.a', v=20)
for i, c in enumerate(('#e0a336', '#24282a', '#b7304f', '#efe8da', '#2f5f59')): a = i * 1.26; r = .016; B = MX.Translation((math.cos(a) * r, .012, math.sin(a) * r)) @ giro(math.sin(a) * .17, 0, -math.cos(a) * .17); cl(0, .078, 0, .0037, .155, 'liso', c, v=7, base=B); cl(0, .162, 0, .0037, .014, 'fosco', '#d8b98d', .0008, v=7, base=B)
peca('cadernos'); cx(0, .009, 0, .21, .016, .285, 'couro.a', TINTA, .004); cx(.004, .009, 0, .206, .011, .279, 'fosco', '#efe8da', .001); cx(.02, .024, .01, .15, .013, .21, 'fosco.b', TINTA, .003, ry=.22); cl(.02, .035, .02, .0042, .145, 'liso', PRETO, rx=pi / 2 - .0, ry=0, v=8)
peca('papeis'); [cx(random.uniform(-.006, .006), .002 + i * .0032, random.uniform(-.006, .006), .21, .0028, .297, 'fosco', '#fbfaf6' if i % 3 else '#e7e2d6', 0, ry=random.uniform(-.09, .09)) for i in range(9)]; cx(.03, .0325, -.05, .10, .001, .075, 'fosco.a', TINTA, 0, ry=.1); cx(-.02, .0325, .07, .13, .001, .004, 'fosco', '#8a8577', 0); cx(-.03, .0325, .085, .11, .001, .004, 'fosco', '#8a8577', 0)
peca('caderno_aberto'); [cx(s * .101, .007, 0, .198, .010, .28, 'fosco', '#f6f1e6', .002, rz=s * .035) for s in (-1, 1)]; cx(0, .003, 0, .41, .004, .29, 'couro', '#24282a', .001); [cx(s * .10 + (.012 if i % 2 else 0) * -1, .0165, -.10 + i * .026, .15 - (i * 37 % 5) * .012, .0008, .0025, 'fosco', '#8a8577', 0, rz=s * .035) for s in (-1, 1) for i in range(8 if s < 0 else 5)]
peca('pilha_livros'); pilha(0, 0, 0, 4)
peca('livros_metro'); livros(-.42, .42, 0, 0, .19, .21, .30)
peca('livros_curto'); livros(-.24, .24, 0, 0, .18, .19, .27); cx(.235, .10, 0, .012, .20, .12, 'metal', METAL, .003)
peca('caixas'); cx(0, .075, 0, .24, .15, .19, 'fosco', '#c99a66', .004); cx(0, .1505, 0, .05, .001, .19, 'fosco', '#e7dcc8', 0); cx(.01, .205, 0, .17, .11, .15, 'fosco.a', TINTA, .004, ry=.3); cx(.01, .2605, 0, .172, .002, .035, 'fosco', '#efe8da', 0, ry=.3)
peca('fone'); tubo([(math.cos(a) * .078, .09 + math.sin(a) * .085, 0) for a in [pi * i / 8 for i in range(9)]], .007, 'liso.a', TINTA, 8, 2); [(cl(s * .079, .075, 0, .036, .026, 'liso.a', TINTA, rz=pi / 2, v=20), cl(s * .064, .075, 0, .034, .016, 'couro', PRETO, rz=pi / 2, v=20)) for s in (-1, 1)]; cl(0, .003, 0, .05, .006, 'liso', PRETO); cl(0, .09, 0, .006, .17, 'liso', PRETO, v=10)
peca('calculadora'); cx(0, .010, 0, .10, .014, .155, 'liso', GRAF, .004, 2, rx=.05); cx(0, .019, .052, .08, .002, .028, 'liso', '#a9b8a4', .001, rx=.05); [cx(-.033 + i * .022, .0185 - f * -.001, .022 - f * .022, .016, .006, .015, 'liso', '#e0a336' if i == 3 else '#efe8da', .001, rx=.05) for f in range(4) for i in range(4)]
peca('telefone_mesa'); cx(0, .028, 0, .17, .018, .19, 'liso', PRETO, .006, 2, rx=-.16); cx(-.055, .054, 0, .045, .022, .19, 'liso', '#2b2d2f', .009, 2, rx=-.16); cx(.03, .043, -.045, .085, .004, .045, 'liso', '#a9c4b8', .001, rx=-.16); [cx(.008 + i * .022, .041 - f * -.0, .0 + f * .022, .015, .004, .014, 'liso', '#8f9396', .001, rx=-.16) for f in range(3) for i in range(3)]
# ---------------------------------------------------------------- móveis de guardar
def puxador(x, y, z, w, base=None): cx(x, y, z, w, .010, .016, 'liso', PRETO, .003, base=base)
peca('gaveteiro')
cx(0, .33, 0, .41, .54, .56, 'liso.a', TINTA, .008, 2); cx(0, .612, 0, .42, .022, .57, 'liso', '#e7e4de', .006)
for i, (y, h) in enumerate(((.515, .125), (.375, .125), (.185, .235))): cx(0, y, -.286, .392, h, .018, 'liso.a', TINTA, .004); puxador(0, y + h / 2 - .022, -.302, .12)
for sx in (-1, 1):
    for sz in (-1, 1): cl(sx * .16, .028, sz * .22, .027, .022, 'liso', PRETO, rz=pi / 2, v=14)
def baixo(n, w, portas, cor=CARV, d=.42, h=.72):
    """aparador de portas lisas sobre pés finos"""
    peca(n); y0 = .13; cx(0, y0 + (h - y0) / 2, 0, w, h - y0, d, 'madeira', cor, .006, 2, veio=0); a = (w - .05) / portas
    for i in range(portas): x = -w / 2 + .025 + a * (i + .5); cx(x, y0 + (h - y0) / 2, d / 2 + .006, a - .008, h - y0 - .05, .016, 'madeira' if (i + 1) % 3 else 'liso.a', cor if (i + 1) % 3 else TINTA, .003, veio=0); cx(x + (a / 2 - .035) * (1 if i % 2 == 0 else -1), y0 + (h - y0) / 2 + .10, d / 2 + .020, .008, .14, .010, 'liso', PRETO, .003)
    for sx in (-1, 1):
        for sz in (-1, 1): cl(sx * (w / 2 - .12), y0 / 2, sz * (d / 2 - .07), .011, y0, 'liso', PRETO, .015, v=12)
baixo('aparador', 1.8, 4); baixo('aparador_n', 1.8, 4, NOG); baixo('aparador_g', 2.4, 5)
def estante(n, w, alturas, d=.34, cor=CARV, fundo=True):
    peca(n); h = alturas[-1]
    for s in (-1, 1): cx(s * (w / 2 - .014), h / 2, 0, .028, h, d, 'madeira', cor, .003, veio=1)
    for y in alturas: cx(0, y - .013, 0, w - .05, .026, d - .006, 'madeira', cor, .003)
    if fundo: cx(0, h / 2, -d / 2 + .006, w - .03, h - .02, .008, 'madeira', '#d8c4ab', 0, veio=1)
estante('estante_corpo', 1.9, [.10, .74, 1.37, 1.98, 2.48], .38)
B = MX.Translation((0, 0, .02))   # recheio da estante grande
livros(-.90, -.20, .10, .02, .24, .30, .42); livros(.18, .88, .74, .02, .24, .28, .40); livros(-.90, -.42, 1.37, .02, .24, .28, .40); livros(.10, .86, 1.98, .02, .24, .26, .36); pilha(-.62, .74, .02, 5, .28, .20); pilha(-.05, 1.98, .02, 3, .26, .18)
cx(.16, .235, .02, .34, .25, .28, 'tecido', '#e0a336', .02, 2); cx(.16, .25, .163, .09, .03, .004, 'couro', '#5a3a25', .001); cx(.60, .235, .02, .38, .25, .28, 'tecido', '#d9cfbd', .02, 2); cx(.60, .25, .163, .09, .03, .004, 'couro', '#5a3a25', .001)
torno(-.45, 1.98, .02, [(0, 0), (.06, 0), (.095, .07), (.10, .13), (.06, .21), (.035, .25), (.045, .28), (.038, .28), (.028, .25), (0, .24)], 'fosco', '#c4663f'); bola(-.25, 2.06, .03, .08, 'metal', METAL, 20)
estante('estante_baixa', 2.2, [.09, .46, .84], .32, NOG)
livros(-1.03, -.30, .09, .01, .22, .22, .31); livros(.36, 1.02, .46, .01, .22, .22, .31); pilha(-.02, .09, .01, 5, .26, .19); livros(-1.03, -.62, .46, .01, .22, .22, .30); cx(.62, .20, .01, .40, .21, .25, 'tecido', '#8a7fa8', .02, 2); cx(-.18, .575, .02, .34, .22, .02, 'liso', PRETO, .004, rx=-.12); cx(-.18, .576, .033, .29, .17, .004, 'fosco', '#e9dcc6', 0, rx=-.12); cl(-.14, .59, .0365, .04, .002, 'fosco', '#8a6fc4', rx=pi / 2 - .12, b=0)
peca('mapoteca'); cx(0, .47, 0, 1.5, .78, .74, 'liso.a', TINTA, .010, 2); cx(0, .875, 0, 1.54, .035, .78, 'madeira', CARV, .006, 2); cx(0, .04, 0, 1.40, .08, .64, 'liso', PRETO, .004)
for i in range(6): y = .150 + i * .124; cx(0, y, .374, 1.44, .114, .018, 'liso.a', TINTA, .004); [(cx(x, y + .008, .387, .13, .030, .010, 'metal', '#c9a24a', .004), cx(x, y - .006, .392, .10, .010, .016, 'metal', '#c9a24a', .003)) for x in (-.42, .42)]; cx(0, y, .3845, .10, .034, .002, 'fosco', '#efe8da', 0)
for i, (c, z) in enumerate((('#f3ead8', -.20), ('#e0a336', -.09), ('#f3ead8', .02), ('#b7304f', -.145))): torno(-.24, .945 + (.095 if i == 3 else 0), z, [(.030, -.42), (.05, -.42), (.05, .42), (.030, .42), (.030, -.42)], 'fosco', c, v=18, rz=pi / 2, ry=.05 * (i - 1))
for x, z, c in ((.42, -.08, '#b7304f'), (.62, .06, '#cfe3ea')): cl(x, .985, z, .085, .18, 'metal', METAL, v=26); cl(x, 1.074, z, .072, .006, 'liso', c, v=26, b=0); tubo([(x - .085, 1.04, z), (x, 1.11, z + .05), (x + .085, 1.04, z)], .0025, 'metal', METAL, 6)
peca('arquivo'); cx(0, .60, 0, .46, 1.16, .60, 'liso.a', TINTA, .008, 2); cx(0, .012, 0, .42, .024, .56, 'liso', PRETO, .003)
for i in range(4): y = .175 + i * .282; cx(0, y, .306, .43, .268, .016, 'liso.a', TINTA, .005, 2); cx(0, y + .055, .318, .15, .012, .018, 'metal', METAL, .004); cx(0, y + .095, .316, .09, .032, .004, 'metal', METAL, .001); cx(0, y + .095, .3185, .078, .022, .001, 'fosco', '#efe8da', 0)
peca('rack'); cx(0, .92, 0, .62, 1.80, .80, 'liso', PRETO, .010, 2); cx(0, .02, 0, .54, .04, .70, 'liso', PRETO, .004)
for i in range(13):
    y = .20 + i * .118; t = i % 4; cx(0, y, .395, .52, .104, .03, 'liso', ['#2b2d2f', '#3a3d40', '#24282a', '#34373a'][t], .003)
    if t in (0, 2): [cx(-.20 + k * .044, y, .412, .036, .074, .006, 'liso', '#4a4d50', .002) for k in range(8)]; [cx(-.20 + k * .044, y - .028, .4155, .006, .006, .002, 'luz', ['#4fd88b', '#4fd88b', '#e0a336', '#4fd88b'][(i + k) % 4], 0) for k in range(8)]
    elif t == 1: [cx(-.18 + k * .03, y + .01, .412, .022, .022, .004, 'liso', '#101214', .001) for k in range(12)]; [tubo([(-.18 + k * .03, y + .01, .414), (-.18 + k * .03, y - .03, .45), (-.10 + k * .02, y - .09, .43)], .004, 'fosco', ['#4a78b8', '#e0a336', '#2f9e8f'][k % 3], 5, 3) for k in range(0, 12, 2)]
    else: [cx(-.21 + k * .021, y, .412, .010, .07, .003, 'liso', '#17181a', 0) for k in range(21)]
[cx(s * .285, .92, .395, .035, 1.74, .03, 'liso', '#2b2d2f', .003) for s in (-1, 1)]
peca('impressora'); cx(0, .30, 0, .58, .54, .56, 'liso', '#e7e4de', .012, 2); [cx(0, .17 + i * .21, .284, .53, .19, .014, 'liso', '#d3d0c9', .005) for i in range(2)]; [puxador(0, .235 + i * .21, .292, .20) for i in range(2)]
cx(0, .70, -.02, .60, .22, .54, 'liso', '#f3f1ec', .016, 2); cx(0, .60, .02, .50, .035, .50, 'liso', '#26282b', .004); cx(0, .845, -.02, .58, .07, .50, 'liso', GRAF, .016, 2); cx(0, .895, -.04, .40, .035, .34, 'liso', '#26282b', .010, 2); cx(.18, .80, .27, .20, .012, .12, 'liso', '#26282b', .005, rx=.5); cx(.18, .808, .274, .16, .004, .08, 'luz', '#8fd0c4', 0, rx=.5); cx(-.05, .625, .10, .21, .006, .297, 'fosco', '#fbfaf6', 0)
[cl(sx * .22, .02, sz * .20, .02, .04, 'liso', PRETO, v=10) for sx in (-1, 1) for sz in (-1, 1)]
peca('plotter')
for x in (-.72, .72): cx(x, .40, -.02, .05, .66, .07, 'liso', PRETO, .008); cx(x, .055, 0, .06, .05, .60, 'liso', PRETO, .012, 2); [cl(x, .028, s * .26, .028, .03, 'liso', '#2b2d2f', rz=pi / 2, v=14) for s in (-1, 1)]
tubo([(-.72, .24, -.02), (.72, .24, -.02)], .016, 'liso', PRETO, 10, reto=True); almofada(0, .86, 0, 1.74, .25, .36, 'liso', '#efece5', r=.06, fofo=0, n=3); cx(-.06, .965, .05, 1.32, .06, .24, 'liso', '#2b2d2f', .02, 2, rx=.25); cx(-.06, .80, .178, 1.30, .035, .02, 'liso', PRETO, .004)
cx(.70, .985, .02, .24, .03, .22, 'liso', '#26282b', .008, 2, rx=.3); cx(.70, 1.002, .024, .19, .003, .15, 'luz', '#8fd0c4', 0, rx=.3); torno(0, .93, -.215, [(.02, -.62), (.06, -.62), (.06, .62), (.02, .62)], 'fosco', '#f3ead8', v=20, rz=pi / 2); [cx(x, .92, -.20, .03, .16, .10, 'liso', PRETO, .006) for x in (-.66, .66)]
# ---------------------------------------------------------------- plantas
def vaso(r, h, mat, cor, pe=0):
    if pe: [tubo([(math.cos(a) * r * .86, 0, math.sin(a) * r * .86), (math.cos(a) * r * .86, pe + h * .45, math.sin(a) * r * .86)], .009, 'madeira', NOG, 8, reto=True) for a in (.8, 2.37, 3.94, 5.51)]; tubo([(math.cos(a) * r * .86, pe, math.sin(a) * r * .86) for a in [i * pi / 8 for i in range(16)]], .008, 'madeira', NOG, 6, 1, True)
    torno(0, pe, 0, [(0, .004), (r * .72, 0), (r * .78, .012), (r * .94, h * .45), (r, h - .02), (r, h), (r * .92, h), (r * .90, h - .03), (0, h - .03)], mat, cor, v=32); torno(0, pe + h - .032, 0, [(r * .905, 0), (r * .5, .008), (0, .012)], 'fosco', '#3a2a1e', v=20); return pe + h - .03
def ficus(n, h, qtd, mat, cor, pe=0, sem=1):
    peca(n); random.seed(sem); y = vaso(.20, .36, mat, cor, pe); topo = []
    for i, (dx, dz, k) in enumerate(((.02, .01, 1), (-.13, .08, .8), (.12, -.10, .66))): P = [(dx * .1, y, dz * .1), (dx * .5 + .02, y + h * k * .4, dz * .5), (dx + .03 * (-1) ** i, y + h * k * .8, dz), (dx * 1.3, y + h * k, dz * 1.3)]; tubo(P, .013, 'fosco', '#6b5238', 7, 4, r2=.006); topo.append((P, k))
    for i in range(qtd):
        P, k = topo[i % 3]; t = .34 + .66 * ((i // 3) + random.random() * .6) / (qtd / 3); t = min(t, 1); q = V(P[1]).lerp(V(P[3]), max(0, (t - .3) / .7)); folha(q, i * 2.4 + random.random() * .5, .55 + t * .45, random.uniform(.24, .33), random.uniform(.15, .20), random.choice(FOLHAS), .42, lambda u: .32 * math.sin(pi * min(1, u * 1.9)) ** .8 * (u < .5) + math.sin(pi * max(0, (u - .12) / .9)) ** .8 * .95 if u > .12 else .3 * u / .12, 6, .10, random.uniform(-.25, .25))
ficus('ficus', 1.25, 34, 'fosco', '#d9d2c5', 0, 3); ficus('ficus_p', .72, 24, 'fosco', '#8f8c86', .10, 8)
peca('bananeira'); y = vaso(.21, .38, 'fosco', '#e6e1d6', .10)
for i in range(13): a = i * 2.4; s = 1.38 - (i / 13) * .55; q = V((math.cos(a) * .05, y, math.sin(a) * .05)); l = .34 + random.random() * .22 + i * .012; p2 = q + V((math.cos(a) * math.cos(s) * l, math.sin(s) * l, math.sin(a) * math.cos(s) * l)); tubo([q, q.lerp(p2, .5) + V((0, .02, 0)), p2], .008, 'folha', '#5f8c4e', 6, 3, r2=.005); folha(p2, a, s - .12, random.uniform(.46, .62), random.uniform(.17, .22), random.choice(FOLHAS), .52, None, 8, .14, random.uniform(-.2, .2))
peca('espada'); y = vaso(.17, .32, 'fosco', '#34373a')
for i in range(17): a = i * 2.4; r = .02 + .085 * (i / 17) ** .5; folha((math.cos(a) * r, y - .01, math.sin(a) * r), a, 1.52 - r * 1.6, random.uniform(.42, .74), .062, random.choice(['#4f7a50', '#63895a', '#7c9a63']), .05, lambda u: (.75 + .25 * math.sin(pi * u)) * (1 - max(0, (u - .72) / .28) ** 1.6), 5, .22, random.uniform(-.8, .8))
peca('vasinho'); torno(0, 0, 0, [(0, 0), (.040, 0), (.046, .006), (.056, .085), (.052, .088), (.049, .078), (0, .078)], 'fosco.a', v=22); torno(0, .078, 0, [(.049, 0), (0, .003)], 'fosco', '#3a2a1e', v=14)
for i in range(16): a = i * 2.4; folha((math.cos(a) * .012, .078, math.sin(a) * .012), a, 1.35 - i * .055, random.uniform(.085, .13), .045, random.choice(FOLHAS), .7, None, 4, .15)
peca('pendente_folha'); torno(0, 0, 0, [(0, 0), (.07, 0), (.08, .01), (.092, .13), (.086, .135), (.08, .12), (0, .12)], 'fosco.a', v=24)
for i in range(26): a = i * 2.4; folha((math.cos(a) * .05, .12, math.sin(a) * .05), a, .9 - i * .02, random.uniform(.16, .30), .055, random.choice(FOLHAS), 1.15, None, 6, .12)
peca('flores'); torno(0, 0, 0, [(0, 0), (.045, 0), (.052, .01), (.056, .10), (.036, .17), (.042, .20), (.037, .20), (.030, .17), (0, .165)], 'liso.a', v=26)
for i in range(9):
    a = i * 2.4; r = .02 + .06 * (i / 9); h = .36 + random.random() * .10; P = V((math.cos(a) * r * 1.9, h, math.sin(a) * r * 1.9)); tubo([(math.cos(a) * .012, .16, math.sin(a) * .012), (math.cos(a) * r, h * .7, math.sin(a) * r), P], .0028, 'folha', '#4d7a44', 5, 3); c = ['#cf3f63', '#e0a336', '#f3ead8', '#e8875b'][i % 4]
    for k in range(9): folha(P, k * .7 + i, .95 - (k % 3) * .32, .042, .030, c, .5, None, 3, .1)
    bola(*(P + V((0, .006, 0))), .011, 'fosco', '#e0a336' if i % 4 != 1 else '#7b4b2e', 8)
    if i % 2: folha((math.cos(a) * r * .6, .24, math.sin(a) * r * .6), a + .8, .7, .11, .035, '#4d7a44', .6, None, 4)
# ---------------------------------------------------------------- luz
peca('pendente'); cl(0, 2.975, 0, .0035, 1.05, 'liso', PRETO, v=6, b=0); torno(0, 2.24, 0, [(.262, 0), (.258, .012), (.19, .10), (.075, .175), (.035, .19), (.028, .23), (0, .235)], 'liso.a', v=36); torno(0, 2.24, 0, [(.256, .002), (.18, .092), (0, .10)], 'fosco', '#f3e6cc', v=30); bola(0, 2.275, 0, .055, 'luz', '#ffe7bd', 16); cl(0, 3.49, 0, .05, .02, 'liso', PRETO)
peca('luminaria_pe'); torno(0, 0, 0, [(0, 0), (.15, 0), (.155, .008), (.15, .018), (.015, .028), (0, .028)], 'liso', PRETO, v=32); tubo([(0, .02, 0), (0, 1.1, 0), (.04, 1.55, 0), (.22, 1.72, 0), (.42, 1.66, 0)], .010, 'liso', PRETO, 8, 7); torno(.44, 1.52, 0, [(.15, 0), (.148, .01), (.09, .12), (.03, .16), (0, .165)], 'liso.a', v=32); torno(.44, 1.52, 0, [(.145, .002), (.085, .11), (0, .12)], 'fosco', '#f3e6cc', v=26); bola(.44, 1.55, 0, .04, 'luz', '#ffe7bd', 14)
peca('aro_luz'); [tubo([(0, .42, 0), (math.cos(a) * .30, .01, math.sin(a) * .30)], .010, 'liso', PRETO, 8, reto=True) for a in (.5, 2.59, 4.69)]; cl(0, .86, 0, .011, 1.1, 'liso', PRETO, v=10); cl(0, .44, 0, .022, .05, 'liso', '#2b2d2f', v=14); cl(0, .92, 0, .018, .05, 'liso', '#2b2d2f', v=14)
n = 40; tubo([(math.cos(2 * pi * i / n) * .25, 1.70 + math.sin(2 * pi * i / n) * .25, -.012) for i in range(n)], .034, 'liso', PRETO, 10, 1, True); tubo([(math.cos(2 * pi * i / n) * .25, 1.70 + math.sin(2 * pi * i / n) * .25, .012) for i in range(n)], .024, 'luz', '#fff0d2', 10, 1, True); cx(0, 1.70, 0, .076, .152, .010, 'liso', '#24282a', .004, 2); cx(0, 1.70, .006, .068, .142, .001, 'luz', '#7a5c86', 0); tubo([(0, 1.42, -.02), (0, 1.62, -.015)], .008, 'liso', PRETO, 8, reto=True)
# ---------------------------------------------------------------- copa
peca('copa_bancada')   # frente em -x, comprimento em z
cx(.02, .06, 0, .54, .12, 1.98, 'liso', PRETO, .002); cx(.01, .50, 0, .58, .76, 2.02, 'liso', '#e7e4de', .002); cx(0, .905, 0, .66, .035, 2.06, 'pedra', '#ffffff', .005, 2)
for i in range(4): z = -.756 + i * .504; cx(-.288, .50, z, .020, .745, .496, 'madeira', CARV, .003, veio=1); cx(-.304, .80, z, .014, .012, .20, 'liso', PRETO, .004)
cx(.303, .50, 0, .006, .76, 2.02, 'liso', '#26282b', 0); [cx(.318, .50, -.985 + i * 1.97 / 39, .026, .76, .026, 'madeira', '#e9d9c6', .003, veio=1) for i in range(40)]   # costas ripadas, à vista de quem olha pelo vidro
cx(-.02, .924, -.15, .40, .006, .46, 'metal', METAL, .003); cx(-.02, .926, -.15, .34, .004, .40, 'liso', '#3a3d40', .002); tubo([(.17, .92, -.15), (.17, 1.18, -.15), (.13, 1.25, -.15), (.02, 1.24, -.15), (-.01, 1.18, -.15)], .012, 'metal', METAL, 10, 6)
peca('cafeteira')   # frente em -x
cx(0, .03, 0, .34, .06, .44, 'liso', '#26282b', .010, 2); cx(.08, .22, 0, .18, .34, .44, 'metal', '#c9cbce', .014, 2); cx(-.02, .375, 0, .36, .10, .45, 'liso.a', TINTA, .016, 2); cx(-.10, .062, 0, .15, .006, .38, 'metal', METAL, .002)
for z in (-.10, .10): cl(-.10, .29, z, .034, .05, 'metal', METAL, v=20); cl(-.10, .255, z, .030, .025, 'liso', PRETO, v=20); tubo([(-.12, .26, z), (-.24, .25, z)], .012, 'liso', PRETO, 8, reto=True)
tubo([(-.10, .33, .20), (-.13, .22, .215), (-.13, .12, .20)], .006, 'metal', METAL, 8); [cl(-.205, .385, -.14 + i * .07, .011, .012, 'liso', c, rz=pi / 2, v=12) for i, c in enumerate(('#efe8da', '#e0a336', '#4fd88b'))]; [torno(.02 + (i % 2) * .09, .425, -.13 + (i // 2) * .10, [(0, 0), (.026, 0), (.034, .05), (.031, .05), (.024, .006), (0, .006)], 'liso', '#f3f1ec', v=16) for i in range(6)]
peca('moedor'); cx(0, .10, 0, .13, .20, .15, 'liso', PRETO, .012, 2); torno(0, .20, 0, [(.03, 0), (.05, .02), (.065, .13), (.06, .135), (0, .135)], 'liso', '#6b4a32', v=20); cl(0, .345, 0, .066, .014, 'liso', PRETO)
peca('fruteira'); torno(0, 0, 0, [(0, 0), (.07, 0), (.075, .008), (.15, .07), (.165, .095), (.158, .095), (.14, .07), (.06, .018), (0, .014)], 'fosco', '#d9d2c5', v=32); [bola(math.cos(i * 1.7) * r, y, math.sin(i * 1.7) * r, s, 'liso', c, 14) for i, (r, y, s, c) in enumerate(((.07, .075, .042, '#c9402f'), (.075, .078, .044, '#e8a02e'), (.07, .075, .042, '#7fae45'), (.076, .078, .043, '#e8a02e'), (.0, .10, .045, '#c9402f')))]
for i in range(3): tubo([(-.06 + i * .03, .115, -.09), (-.02 + i * .03, .165, -.02), (.0 + i * .03, .15, .08)], .017, 'liso', '#e9c23c', 8, 4, r2=.012)
peca('geladeira')   # frente em -x
cx(0, .95, 0, .66, 1.86, .70, 'liso', '#c9c9c6', .016, 2); cx(-.336, 1.36, 0, .022, 1.00, .685, 'metal', '#c4c6c9', .008, 2); cx(-.336, .44, 0, .022, .80, .685, 'metal', '#c4c6c9', .008, 2); [cx(-.366, y, -.27, .018, h, .022, 'liso', PRETO, .006) for y, h in ((1.20, .50), (.62, .34))]; [cx(-.349, y, z, .003, w, w * .8, 'fosco', c, 0, rx=.1) for y, z, w, c in ((1.60, .10, .10, '#e0a336'), (1.52, -.05, .08, '#cfe3ea'), (1.42, .14, .11, '#efe8da'))]; cx(0, .02, 0, .58, .04, .62, 'liso', PRETO, .002)
peca('prateleira_canecas'); [cx(0, y, 0, .24, .03, 1.3, 'madeira', CARV, .003) for y in (0, .34)]; [tubo([(.11, y - .015, z), (.11, .72, z)], .006, 'liso', PRETO, 6, reto=True) for z in (-.55, .55) for y in (0,)]
[torno(-.02, .015 + (.34 if i > 5 else 0), -.5 + (i % 6) * .11, [(0, 0), (.034, 0), (.040, .07), (.037, .07), (.031, .006), (0, .006)], 'liso', ['#f3f1ec', '#34373a', '#e0a336', '#f3f1ec', '#b7304f', '#f3f1ec'][(i * 5) % 6], v=16) for i in range(11)]
# ---------------------------------------------------------------- recepção
peca('balcao')   # visitante em +x, comprimento em z
cx(0, .50, 0, .62, 1.0, 2.34, 'liso', '#26282b', .004); n = 46
for i in range(n): cx(.325, .53, -1.15 + i * 2.30 / (n - 1), .030, .98, .026, 'madeira', '#e9d9c6', .003, veio=1)
for s in (-1, 1): [cx(-.28 + i * .056, .53, s * 1.185, .030, .98, .026, 'madeira', '#e9d9c6', .003, veio=1) for i in range(11)]
cx(.02, 1.055, 0, .80, .050, 2.50, 'pedra', '#ffffff', .006, 2); cx(.345, .035, 0, .012, .020, 2.30, 'luz', '#ffd9a0', 0); cx(-.36, .76, 0, .34, .030, 2.2, 'madeira', CARV, .004)
peca('campainha'); torno(0, 0, 0, [(0, 0), (.045, 0), (.047, .008), (.04, .014), (.041, .02), (.036, .038), (.018, .05), (0, .053)], 'metal', '#d9b45a', v=26); cl(0, .058, 0, .006, .014, 'liso', PRETO, v=10)
peca('revistas'); [cx(random.uniform(-.01, .01), .004 + i * .006, 0, .21, .005, .28, 'fosco', c, .001, ry=random.uniform(-.3, .3)) for i, c in enumerate(('#efe8da', '#2f5f59', '#e0a336', '#b7304f'))]
# ---------------------------------------------------------------- estúdio e marketing
peca('mic_braco')   # preso na borda; a cápsula fica em +x
cl(0, .02, 0, .030, .04, 'liso', PRETO, v=16); [tubo([(0, .04, s), (-.10, .36, s)], .005, 'liso', PRETO, 7, reto=True) for s in (-.012, .012)]; [tubo([(-.10, .36, s), (.20, .30, s)], .005, 'liso', PRETO, 7, reto=True) for s in (-.012, .012)]; cl(-.10, .36, 0, .016, .05, 'metal', METAL, rx=pi / 2, v=14)
torno(.22, .235, 0, [(0, -.07), (.020, -.07), (.026, -.06), (.026, .02), (.0, .02)], 'liso', '#26282b', v=20, rz=.25); torno(.20, .305, 0, [(0, -.045), (.030, -.045), (.036, -.03), (.036, .02), (.022, .045), (0, .05)], 'tecido.a', v=22, rz=.25); tubo([(.20, .30, 0), (.25, .27, 0)], .006, 'liso', PRETO, 7, reto=True)
peca('camera')   # lente em +z
for a in (.5, 2.59, 4.69): tubo([(math.cos(a) * .04, 1.28, math.sin(a) * .04), (math.cos(a) * .30, .02, math.sin(a) * .30)], .013, 'liso', PRETO, 8, reto=True, r2=.009); tubo([(0, .62, 0), (math.cos(a) * .17, .72, math.sin(a) * .17)], .005, 'metal', METAL, 6, reto=True)
cl(0, 1.0, 0, .014, .72, 'liso', '#2b2d2f', v=12); cl(0, 1.33, 0, .035, .05, 'liso', PRETO, v=18); cx(0, 1.44, -.02, .145, .115, .14, 'liso', '#26282b', .014, 2); cx(.0, 1.515, -.03, .055, .035, .09, 'liso', '#26282b', .008); torno(0, 1.44, .05, [(.050, 0), (.050, .05), (.046, .055), (.046, .11), (.054, .115), (.054, .14), (.046, .14), (.040, .125), (0, .12)], 'liso', PRETO, v=26, rx=pi / 2); cl(0, 1.44, .172, .040, .002, 'liso', '#4a5a78', v=24, rx=pi / 2, b=0); cx(.11, 1.45, -.10, .10, .07, .008, 'liso', PRETO, .003, ry=.5); cx(.112, 1.45, -.105, .088, .058, .001, 'luz', '#7a5c86', 0, ry=.5); tubo([(-.02, 1.32, -.04), (-.03, 1.26, -.20), (-.03, 1.22, -.30)], .008, 'liso', PRETO, 8)
peca('softbox')   # luz virada para +z
for a in (.5, 2.59, 4.69): tubo([(0, .55, 0), (math.cos(a) * .36, .01, math.sin(a) * .36)], .009, 'liso', PRETO, 8, reto=True)
cl(0, 1.08, 0, .012, 1.35, 'liso', PRETO, v=10); B = MX.Translation((0, 1.82, 0)) @ giro(.35); bm = bmesh.new(); a = [bm.verts.new((x * .07, y * .07, -.06)) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; b = [bm.verts.new((x * .34, y * .24, .26)) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; [bm.faces.new((a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i])) for i in range(4)]; bm.faces.new(a[::-1]); bm.faces.new(b); poe(bm, 'fosco', PRETO, B); cx(0, 0, .262, .66, .46, .006, 'luz', '#fff3dc', 0, base=B); [cx(0, s * .238, .262, .69, .016, .014, 'fosco', PRETO, 0, base=B) for s in (-1, 1)]; [cx(s * .338, 0, .262, .016, .48, .014, 'fosco', PRETO, 0, base=B) for s in (-1, 1)]; cl(0, 0, -.12, .05, .13, 'liso', '#26282b', rx=pi / 2, base=B)
peca('painel_acustico')   # 40 x 40 cm, na parede, frente em +z
[almofada(-.15 + i * .10, 0, .022, .098, .395, .044, 'tecido.a', TINTA, .018, .004, eixo=2, n=2) for i in range(4)]
peca('fundo_infinito'); bm = bmesh.new(); P = [(1.55, -.40)] + [(1.55 - i * .14, -.40) for i in range(1, 6)] + [(.82 - .34 * math.sin(t) + 0, -.40 + .34 * (1 - math.cos(t))) for t in [k * pi / 16 for k in range(1, 9)]] + [(.48, .10), (.48, .40)]; Lh = [[bm.verts.new((s * .48, y - .0 + .30, z)) for s in (-1, 1)] for y, z in P]; [bm.faces.new((a[0], a[1], b[1], b[0])) for a, b in zip(Lh, Lh[1:])]; poe(bm, 'folha', '#e8b6a0'); cx(0, .755, 0, 1.0, .03, .82, 'madeira', CARV, .004); [cx(sx * .45, .37, sz * .36, .04, .74, .04, 'liso', PRETO, .004) for sx in (-1, 1) for sz in (-1, 1)]; [cl(s * .5, 1.30, -.42, .010, 1.14, 'liso', PRETO, v=8) for s in (-1, 1)]; tubo([(-.52, 1.86, -.42), (.52, 1.86, -.42)], .022, 'fosco', '#e8b6a0', 14, reto=True)
torno(-.12, .784, .06, [(0, 0), (.045, 0), (.048, .006), (.048, .14), (.036, .155), (.02, .165), (.02, .20), (0, .20)], 'liso', '#2f5f59', v=24); torno(.05, .784, .12, [(0, 0), (.05, 0), (.054, .008), (.054, .05), (.05, .056), (0, .056)], 'liso', '#f3ead8', v=26); cl(.20, .814, .0, .075, .06, 'fosco', '#f3ead8', v=28); torno(.20, .845, 0, [(0, 0), (.030, 0), (.033, .005), (.033, .09), (.028, .10), (0, .10)], 'liso', '#e0a336', v=22)
def nicho(n, w, h, cols, lins, d=.32, cor=CARV):
    peca(n)
    for i in range(cols + 1): cx(-w / 2 + i * w / cols, h / 2 + .06, 0, .024, h, d, 'madeira', cor, .003, veio=1)
    for j in range(lins + 1): cx(0, .06 + j * h / lins, 0, w + .02, .024, d, 'madeira', cor, .003)
    cx(0, .025, 0, w - .06, .05, d - .06, 'liso', PRETO, .002)
nicho('nichos', 1.6, 1.44, 4, 3)
def em(i, j): return -.8 + .4 * (i + .5), .072 + .48 * j
for i, j, t in ((0, 0, 'c'), (1, 0, 'l'), (2, 0, 'k'), (3, 0, 'c'), (0, 1, 'v'), (1, 1, 'c'), (2, 1, 'l'), (3, 1, 'p'), (0, 2, 'l'), (1, 2, 'q'), (2, 2, 'v'), (3, 2, 'c')):
    x, y = em(i, j); c = ['#e0a336', '#b7304f', '#2f5f59', '#e8b6a0', '#cfe3ea', '#efe8da'][(i * 2 + j * 3) % 6]
    if t == 'c': cx(x - .06, y + .09, 0, .16, .18, .18, 'fosco', c, .003); cx(x + .10, y + .06, .02, .11, .12, .13, 'fosco', '#efe8da', .003, ry=.3); cx(x - .06, y + .11, .0905, .09, .05, .001, 'fosco', '#fbfaf6', 0)
    if t == 'l': livros(x - .17, x + .14, y, 0, .20, .22, .32)
    if t == 'k': cx(x, y + .12, 0, .32, .24, .26, 'tecido', '#c9b89c', .02, 2)
    if t == 'v': [torno(x - .10 + k * .10, y, .02 * (-1) ** k, [(0, 0), (.032, 0), (.035, .006), (.035, .11 + k * .03), (.014, .14 + k * .03), (.014, .17 + k * .03), (0, .17 + k * .03)], 'liso', [c, '#efe8da', '#34373a'][k], v=16) for k in range(3)]
    if t == 'p': torno(x, y, 0, [(0, 0), (.055, 0), (.07, .09), (.064, .09), (0, .08)], 'fosco', '#d9d2c5', v=20); [folha((x, y + .08, 0), k * 2.4, 1.2 - k * .06, .18, .05, random.choice(FOLHAS), .8, None, 5) for k in range(14)]
    if t == 'q': cx(x, y + .15, -.02, .26, .30, .018, 'liso', PRETO, .003, rx=-.12); cx(x, y + .15, -.008, .21, .25, .004, 'fosco', '#efe8da', 0, rx=-.12); cl(x, y + .17, -.003, .05, .002, 'fosco', '#b7304f', rx=pi / 2 - .12, b=0)
peca('tv_pe')   # tela em +z; a imagem é posta no site
cx(0, .012, 0, .74, .020, .46, 'liso', PRETO, .006); [cx(s * .10, .72, -.06, .035, 1.40, .035, 'liso', PRETO, .005) for s in (-1, 1)]; cx(0, 1.40, -.045, .42, .26, .03, 'liso', '#2b2d2f', .006); cx(0, 1.40, 0, 1.52, .885, .045, 'liso', PRETO, .010, 2); cx(0, .62, -.02, .50, .02, .26, 'liso', PRETO, .005); cx(0, .915, .02, .60, .055, .07, 'liso', '#2b2d2f', .012, 2)
peca('extintor'); torno(0, 0, 0, [(0, 0), (.062, 0), (.065, .01), (.065, .34), (.045, .39), (.018, .41), (.018, .43), (0, .43)], 'liso', '#c02f2f', v=22); cx(0, .45, .01, .022, .035, .07, 'liso', PRETO, .005); cx(0, .485, .025, .018, .010, .11, 'liso', PRETO, .003, rx=-.2); tubo([(.02, .43, 0), (.085, .36, .01), (.082, .18, .02), (.07, .12, .02)], .008, 'liso', PRETO, 7)
peca('lixeira'); torno(0, 0, 0, [(0, .004), (.115, 0), (.12, .006), (.145, .34), (.149, .345), (.142, .345), (.116, .012), (0, .012)], 'liso', '#3a3d40', v=26)
