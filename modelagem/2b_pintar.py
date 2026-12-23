# Etapa 2b (Python comum, com numpy, scipy e Pillow): pinta pele, sobrancelhas, lábios e olhos a partir dos mapas de posição.
import os, json, math, numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter as gf
from scipy.spatial import cKDTree
import ficha
TMP = os.environ.get('LIA_TMP') or os.path.expandvars('C:/Users/$USERNAME/AppData/Local/Temp/office-bonecos/') + ficha.ID; F = ficha.TODAS[ficha.ID]; RO = lambda k: F['rosto'].get(k, 0) or 0; ELA = bool(F['corpo'].get('busto')); LIA = ficha.ID == 'lia'; t = lambda n: os.path.join(TMP, n); rng = np.random.default_rng(7)
info = json.load(open(t('rosto.json'))); pos, oc, mask, nor = (np.load(t(n + '.npy')).astype(np.float32) for n in ('pos', 'oc', 'mask', 'nor')); T = pos.shape[0]
val = (np.abs(pos[..., :3]).sum(-1) > 1e-4) & (pos[..., 3] > .5); X, Y, Z = pos[..., 0], pos[..., 1], pos[..., 2]; ax = np.abs(X); N = nor[..., :3] * 2 - 1
ox, oy, oz = info['olho_l']; R = info['raio']; lb = np.array(info['labios']); zp = info['pescoco']; perf = np.array(info['perfil']); narizz = perf[(perf[:, 2] > lb[1, 2]) & (perf[:, 2] < oz)]; nz = narizz[narizz[:, 1].argmin()]; cabeca = (Z > zp + .02) & (ax < .13)
hexa = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255
s = lambda a, b, x: (lambda q: q * q * (3 - 2 * q))(np.clip((x - a) / (b - a), 0, 1))
def bola(x, y, z, r, e=(1, 1, 1)): return np.exp(-(((ax - x) / (r * e[0])) ** 2 + ((Y - y) / (r * e[1])) ** 2 + ((Z - z) / (r * e[2])) ** 2))
def turvo(m, k): w = gf(val.astype(np.float32), k) + 1e-5; return np.where(val, gf(np.where(val, m, 0), k) / w, 0)
def ruido(k):
    e = max(1, int(k / 3)); a = gf(rng.standard_normal((T // e, T // e)).astype(np.float32), k / e)
    if e > 1: a = np.asarray(Image.fromarray(a).resize((T, T), Image.BICUBIC))
    return a / a.std()
if LIA: BASE, SOMBRA, LUZ, RUBOR, LABIO, OLHO, PELO = map(hexa, ('#b67c57', '#7c4430', '#e5b28b', '#cf5c50', '#ab4f4c', '#7d4038', '#2e160b'))
else:
    p_ = F['pele']; BASE, SOMBRA, LUZ, RUBOR = (hexa(p_[k]) for k in ('base', 'sombra', 'luz', 'corado')); PELO = hexa(F['sobrancelha']['cor']); claro = BASE.mean()
    LABIO = (hexa(F['batom']) * .62 + (BASE * .4 + RUBOR * .6) * .38) if F.get('batom') else BASE * .45 + RUBOR * .55 * (.75 + .25 * claro); OLHO = (hexa(F['sombraOlho']) * .6 + SOMBRA * .4) if F.get('sombraOlho') else SOMBRA
MAQ = 1 if F.get('cilios') else .30; CABELO = hexa(F['cabelo']['cor']) if not LIA else PELO; CLUZ = hexa(F['cabelo']['luz']); IDADE = max(0, RO('idade'))
cor = np.ones((T, T, 3), np.float32) * BASE
def misturar(c, k): global cor; cor = cor * (1 - np.clip(k, 0, 1)[..., None]) + c * np.clip(k, 0, 1)[..., None]
# relevo pintado: luz no alto dos volumes, calor nas bochechas, nariz, orelhas e juntas
misturar(LUZ, .30 * bola(0, nz[1] + .06, oz + .055, .045, (1.1, 2, .7)) + .34 * bola(0, nz[1] + .01, nz[2] + .014, .016, (.32, 1.6, 1.5)) + .32 * bola(ox + .010, oy - .01, oz - .026, .016, (1.4, 2, .6)) + .22 * bola(0, lb[0, 1], lb[0, 2] - .016, .012))
misturar(SOMBRA, .10 * bola(.066, -.085, oz - .055, .026, (.8, 1.6, 1.1)) + .08 * bola(.016, nz[1] + .03, oz + .004, .010, (.7, 1.5, 1.6)) + .22 * bola(0, lb[0, 1] + .006, lb[0, 2] - .004, .008, (1.8, 1.4, .5)) + .12 * s(.030, -.02, Z - (lb[0, 2] - .045)) * s(zp - .06, zp + .05, Z) * (ax < .13) * s(-.10, -.05, Y))
misturar(RUBOR, (.27 if ELA else .15) * bola(.050, -.115, oz - .036, .022, (1.15, 1.8, .8)) + .12 * bola(0, nz[1], nz[2], .010, (1.3, 1.5, .9)) + .15 * bola(0, lb[0, 1], lb[0, 2] - .024, .012) + .38 * turvo(mask[..., 2], 5) * cabeca)
mao = ax > .30; palma = turvo(np.where(N[..., 2] < -.1, 1, 0).astype(np.float32), 6) * mao; misturar(LUZ, .38 * palma); misturar(RUBOR, .12 * mao * turvo((oc[..., 0] < .75).astype(np.float32), 5))
cor *= (1 + .011 * ruido(26) + .008 * ruido(7) + .009 * ruido(1.4))[..., None] * np.array([1, 1, 1], np.float32); cor[..., 0] += .006 * ruido(12)
# oclusão com tom quente
o = np.clip(turvo(oc[..., 0], 1.5), 0, 1); o = (1 - (1 - o) * (1 - .75 * bola(ox, oy - .01, oz + .008, .034, (1.1, 2, 1))))[..., None]; cor *= 1 - (1 - o) * np.array([.24, .36, .40], np.float32)
# olhos: côncavo esfumado, delineado rente aos cílios
perto = np.argwhere(val & (Y < -.075) & (np.abs(ax - ox) < .045) & (np.abs(Z - oz) < .04)); pp = pos[perto[:, 0], perto[:, 1], :3].copy(); pp[:, 0] = np.abs(pp[:, 0])
def dist(n): m = np.full((T, T), 1.0, np.float32); m[perto[:, 0], perto[:, 1]] = cKDTree(np.array(info['bordas'][n])).query(pp)[0]; return m
dc, db = dist('cima'), dist('baixo'); acima = s(-.004, .002, Z - oz + (ax - ox) * -.10); u = np.clip((ax - ox) / .02, -1, 1)
misturar(OLHO, (.15 if LIA else .30 * MAQ) * acima * s(.0155 + .003 * u, .001, dc)); misturar(OLHO * .7, .26 * (MAQ if not LIA else 1) * acima * s(.0060, .001, dc)); misturar(LUZ, .42 * acima * bola(ox, oy - .012, oz + .0165, .011, (1.7, 3, .8)))
misturar(PELO * .5 if not LIA else PELO, (.92 if MAQ == 1 else .55) * s((.0021 if MAQ == 1 else .0012) + .0016 * np.clip(u, 0, 1), .0006, dc)); misturar(OLHO * .9, .30 * MAQ * s(.0022, .0004, db)); misturar(np.array([.80, .47, .42]), .5 * s(.0009, .0002, db))
# lábios
L = np.clip(turvo(mask[..., 0], 3.0) * 1.25 - .12, 0, 1) * cabeca; meio = np.exp(-((Z - (lb[0, 2] + (lb[1, 2] - lb[0, 2]) * .56)) / .0016) ** 2); vinco = np.sin(X * 2600 + 3 * np.sin(X * 700)) * .5 + .5
misturar(LABIO, (.74 if MAQ == 1 else .52) * L); misturar(np.array([.93, .56, .50]) if LIA else np.clip(LABIO * 1.35 + .05, 0, 1), (.30 if MAQ == 1 else .14) * L * bola(0, lb[0, 1], lb[0, 2] + .0095, .0075, (1.7, 2, .55))); misturar(LABIO * .42, .75 * L * meio); misturar(LABIO * .7, .10 * L * vinco)
unha = np.clip(turvo(mask[..., 1], 1.5) * 1.4 - .2, 0, 1); misturar(hexa('#d98a7c') if LIA else np.clip(RUBOR * .5 + LUZ * .5, 0, 1), .72 * unha)
# fios: cada traço nasce num ponto 3D e é achado no mapa
sel = val & cabeca; ij = np.argwhere(sel)[::2]; arv = cKDTree(pos[ij[:, 0], ij[:, 1], :3]); S = 2; tela = Image.new('L', (T * S, T * S)); g = ImageDraw.Draw(tela)
def riscar(p, larg, forca):
    dd, k = arv.query(p)
    if dd.max() > .006: return
    q = ij[k][:, ::-1] * S; 
    for i in range(len(q) - 1):
        if np.abs(q[i] - q[i + 1]).max() < 60 * S: g.line([tuple(q[i].tolist()), tuple(q[i + 1].tolist())], fill=int(255 * forca), width=max(1, round(larg * S * (1 - .6 * i / len(q)))))
superficie = cKDTree(np.c_[X[sel][::3], Z[sel][::3]][(Y[sel][::3] < -.06)]); ys = Y[sel][::3][Y[sel][::3] < -.06]
def frenteY(x, z): dd, k = superficie.query(np.c_[x, z], k=6); return ys[k].min(1)
SG, SA, SH = RO('sobGrossura') if not LIA else 0, RO('sobArco') if not LIA else 0, RO('sobAltura') if not LIA else 0; SI = 0 if LIA else RO('sobInclinacao'); GR = (.0034 if ELA else .0044) * (1 + .38 * SG); CMP = .0425 if ELA else .0415
eixo = lambda u: (.0125 + u * CMP, oz + (.0252 if ELA else .0222) + .0035 * SH + .0078 * (1 if ELA else .62) * (1 + .5 * SA) * np.sin(np.clip(u, 0, 1) * 2.25) - .0048 * u ** 3 + .004 * SI * (u - .5))
for lado in (1, -1):
    for i in range(int(620 * (1 + .3 * SG))):
        u = rng.random() ** .92; x0, z0 = eixo(u); gross = GR * (1 - u ** 2.4 * .82) * (.72 + .28 * min(1, u * 5)); v = rng.uniform(-1, 1); a = (1.25 - 1.25 * min(1, u * 2.2) + .10) - .55 * u - v * .30; c = (.0075 - .003 * u) * rng.uniform(.7, 1.1); q = np.linspace(0, 1, 6)
        xs = x0 + np.cos(a - q * .45) * c * q; zs = z0 + v * gross + np.sin(a - q * .45) * c * q; xs = xs * lado; 
        if frenteY(xs, zs).max() > -.084 and not LIA: continue
        riscar(np.c_[xs, frenteY(xs, zs), zs], 1.35, rng.uniform(.55, .95))
fio = np.asarray(tela.resize((T, T), Image.LANCZOS), np.float32) / 255; ub = np.clip((ax - .0125) / CMP, 0, 1); _, zb = eixo(ub)
misturar(PELO * 1.35, .62 * np.exp(-((Z - zb) / (GR * .94 * (1 - ub ** 2.4 * .8))) ** 2) * s(.010, .017, ax) * s(.0155 + CMP, .0095 + CMP, ax) * (Y < -.05) * (1 if LIA else s(-.080, -.090, Y)) * cabeca); misturar(PELO, fio * .92)
# couro cabeludo: tom do cabelo até a linha onde ele nasce, com fios finos na borda
PH, HZ = ficha.linha_cabelo(); RASPADO = F['cabelo']['estilo'] == 'raspado'; FUNDO = PELO * 1.2 if LIA else CABELO * .85 + CLUZ * .15
phi = np.abs(np.arctan2(X, -(Y + .02))); hz = oz + np.interp(phi, PH, HZ); misturar(FUNDO, (.97 if not RASPADO else .80 + .10 * ruido(1.0)) * s(-.004, .010 if not RASPADO else .016, Z - hz) * cabeca)
# barba: tom sob os fios, ou a sombra da barba por fazer
if F.get('barba'):
    mb = ficha.barba(F['barba'] if F['barba'] != 'rala' else 'cheia', ax, Y, Z, info) * cabeca; misturar(FUNDO, mb * ((.26 + .16 * np.clip(ruido(.9), -1, 2)) if F['barba'] == 'rala' else .72 + .1 * ruido(1.2)))
# marcas de idade: sulcos pintados e depois gravados no relevo
rugas = np.zeros((T, T), np.float32)
if IDADE > .1:
    def sulco(pts, larg, f):
        global rugas
        p = np.array(pts); d = np.full((T, T), 1.0, np.float32); sel_ = cabeca & (Y < -.05)
        for a_, b_ in zip(p[:-1], p[1:]): e = b_ - a_; t_ = np.clip(((ax - a_[0]) * e[0] + (Z - a_[1]) * e[1]) / (e @ e), 0, 1); d = np.minimum(d, np.hypot(ax - a_[0] - t_ * e[0], Z - a_[1] - t_ * e[1]))
        rugas = np.maximum(rugas, np.where(sel_, f * np.exp(-(d / larg) ** 2), 0))
    lx_ = lb[1, 0]; sulco([(.0155, nz[2] + .001), (.024, nz[2] - .010), (lx_ + .004, lb[1, 2] + .002), (lx_ + .005, lb[0, 2] + .004)], .0016, .9); ec = ox + .0225
    for dz_, k_ in ((.006, .0), (.001, -.002), (-.004, -.006)): sulco([(ec + .002, oz + dz_), (ec + .013, oz + dz_ + k_)], .0009, .55)
    for j_, h_ in enumerate((.047, .054, .061)): sulco([(0, oz + h_), (.018, oz + h_ + .0012), (.036 - .004 * j_, oz + h_ - .0006)], .0011, .5)
    sulco([(ox - .016, oz - .0175), (ox, oz - .0215), (ox + .016, oz - .0175)], .0014, .6); misturar(SOMBRA, .42 * IDADE * rugas)
tela = Image.new('L', (T * S, T * S)); g = ImageDraw.Draw(tela); todos = cKDTree(pos[ij[:, 0], ij[:, 1], :3])
for i in range(2600):
    p = rng.uniform(0, 3.1) * rng.choice((-1, 1)); z0 = oz + np.interp(abs(p), PH, HZ) + rng.uniform(-.0035, .004); q = np.linspace(0, 1, 5); r = np.linspace(.03, .14, 45); cand = np.c_[np.sin(p) * r, -.02 - np.cos(p) * r, np.full(45, z0)]; dd, _ = todos.query(cand); k = len(dd) - 1 - dd[::-1].argmin(); b = cand[k]
    if dd.min() > .004: continue
    alvo = np.array([0, .055, oz + .11]); riscar(b + (alvo - b) * q[:, None] * .13, 1.0, rng.uniform(.10, .28))
misturar(FUNDO, np.asarray(tela.resize((T, T), Image.LANCZOS), np.float32) / 255)
# preenche fora das ilhas
from scipy.ndimage import distance_transform_edt as edt
def sangrar(a): _, k = edt(~val, return_indices=True); return a[k[0], k[1]]
Image.fromarray((np.clip(sangrar(cor), 0, 1) * 255).astype(np.uint8)).save(t('pele_cor.png'))
alto = .5 * ruido(1.1) + .35 * ruido(2.2); alto = alto * (.35 + .65 * (1 - L)) - 1.4 * L * (1 - vinco) - 1.1 * turvo(fio, .6) * -1 - 3.2 * IDADE * rugas + (.8 * ruido(.8) * mb if F.get('barba') else 0) + (.9 * ruido(.9) * s(0, .01, Z - hz) * cabeca if RASPADO else 0); dy, dx = np.gradient(gf(alto, .5)); FR = .10; n = np.dstack([-dx * FR, dy * FR, np.ones_like(dx)]); n /= np.linalg.norm(n, axis=-1, keepdims=True); Image.fromarray(((sangrar(n) * .5 + .5) * 255).astype(np.uint8)).save(t('pele_nor.png'))
ru = np.full((T, T), .56, np.float32) - .22 * L - .12 * bola(0, nz[1], nz[2] + .01, .018) - .10 * bola(0, -.12, oz + .05, .035) - .25 * unha + .05 * ruido(2) * .3 + .2 * s(0, .01, Z - hz) * cabeca; orm = np.dstack([np.ones_like(ru), np.clip(ru, .2, 1), np.zeros_like(ru)]); Image.fromarray((sangrar(orm) * 255).astype(np.uint8)).resize((1024, 1024), Image.LANCZOS).save(t('pele_orm.png'))
# olho: esclera, íris com fibras, anel escuro e pupila
E = 1024; yy, xx = np.mgrid[0:E, 0:E]; u = (xx / E - .5) * 2; v = (.5 - yy / E) * 2; r = np.hypot(u, v); th = np.arctan2(v, u); I = .63
def r1(f, k): a = np.interp(th, np.linspace(-np.pi, np.pi, f), gf(rng.standard_normal(f), 1, mode='wrap')); return a * k
c1, c2, c3 = (hexa('#80552e'), hexa('#4c2b15'), hexa('#180a05')) if LIA else [(lambda c: (c * .62 + c.mean() * .38) * .80)(hexa(h_)) for h_ in F['olhos']]; ol = np.ones((E, E, 3), np.float32) * np.array([.93, .90, .875]); ol *= (1 - .20 * s(.45, 1, r))[..., None]; ol[..., 1:] -= (.05 * s(.55, 1.0, np.abs(u)))[..., None]
ir = r / I; fibra = r1(260, .5) + r1(90, .5); q = np.clip(ir * 1.25 - .30 + fibra * .16, 0, 1)[..., None]; iris = c1 * (1 - q) + c2 * q; iris = iris * (1 + .22 * r1(420, 1)[..., None] * s(.25, .5, ir)[..., None]); iris = iris * (1 + .55 * s(.35, -.75, v / I)[..., None] - .30 * s(0, .9, v / I)[..., None]); bor = s(.80, 1.0, ir)[..., None]; iris = iris * (1 - .80 * bor) + c3 * .55 * .80 * bor
k = s(1.03, .965, ir)[..., None]; ol = ol * (1 - k) + iris * k; k = s(.40, .355, ir)[..., None]; ol = ol * (1 - k) + np.array([.02, .012, .01]) * k
for cu, cv_, cr, cf in ((-.17, .21, .085, .95), (.16, -.17, .05, .35)): k = (s(cr, cr * .55, np.hypot(u - cu, v - cv_)) * cf)[..., None]; ol = ol * (1 - k) + k  # brilho do olhar
Image.fromarray((np.clip(ol, 0, 1) * 255).astype(np.uint8)).resize((512, 512), Image.LANCZOS).save(t('olho.png')); print('pintado', nz, lb.tolist())
