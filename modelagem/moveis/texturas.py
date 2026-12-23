# Texturas dos móveis e dos pisos (Python comum: numpy, scipy, Pillow). Cada linha final diz quantos metros a imagem cobre.
import os, sys, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as gf
SAIDA = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/modelos/moveis'); os.makedirs(SAIDA, exist_ok=True); g = np.random.default_rng(12)
def ru(T, k): a = gf(g.standard_normal(T if isinstance(T, tuple) else (T, T)), k, mode='wrap'); return a / a.std()
def salva(n, a, q=86): Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).save(f'{SAIDA}/{n}.webp', quality=q, method=6)
def normal(h, f): p = np.pad(h, 1, mode='wrap'); dy, dx = np.gradient(p); n = np.dstack([-dx[1:-1, 1:-1] * f, dy[1:-1, 1:-1] * f, np.ones(h.shape)]); return n / np.linalg.norm(n, axis=-1, keepdims=True) * .5 + .5
hx = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255
def madeira(L, C): v = ru((C, L), (2.2, 90)) * .55 + ru((C, L), (6, 160)) * .7 + ru((C, L), (.8, 26)) * .25; y = np.linspace(0, 1, C, endpoint=False)[:, None]; on = np.sin((y * 7 + ru((C, L), (30, 200)) * .22) * 2 * np.pi); return v * .5 + on * .3
def tres(v, a, b, c): t = np.clip(v * .2 + .5, 0, 1)[..., None]; return np.where(t < .5, a + (b - a) * t * 2, b + (c - b) * (t - .5) * 2)
CARV = [hx(c) for c in ('#a67c50', '#c69b6b', '#dbb88b')]
v = madeira(1024, 512); salva('madeira_cor', tres(v, *CARV)); salva('madeira_nor', normal(v * .1, 1.0))                          # 1,6 x 0,8 m
# tábuas claras: 3,2 x 1,6 m, 8 fileiras de 20 cm
W, H, F = 2048, 1024, 128; cor = np.zeros((H, W, 3)); alt = np.zeros((H, W)); T = [hx(c) for c in ('#b08b62', '#cba57a', '#dcbd95')]
for f in range(8):
    v = madeira(W, F); d = int(g.integers(0, W)); cortes = [0, int(g.integers(560, 860)), int(g.integers(1200, 1560)), W]
    for a, b in zip(cortes, cortes[1:]):
        tom = g.uniform(.88, 1.07); p = np.roll(v, int(g.integers(0, W)), 1)[:, a:b]; i = (np.arange(a, b) + d) % W; y = slice(f * F, (f + 1) * F); cor[y, i] = tres(p, *T) * tom; alt[y, i] = p * .08; alt[y, i[:2]] -= 1.3; cor[y, i[:2]] *= .62
    alt[f * F:f * F + 2] -= 1.3; cor[f * F:f * F + 2] *= .62
salva('tabua_cor', cor); salva('tabua_nor', normal(gf(alt, .6, mode='wrap'), .8))
# carpete em placas: 1 x 1 m, quatro placas de 50 cm com o pelo em sentidos alternados. Cinza neutro: a cor vem do site
N = 1024; fio = ru(N, .8) * .6 + ru(N, 1.6) * .5; y, x = np.mgrid[0:N, 0:N]; q = ((x // 512) + (y // 512)) % 2; risco = np.where(q, np.sin(x * 2 * np.pi / 8), np.sin(y * 2 * np.pi / 8)); alt = fio * .5 + risco * .55
b = np.minimum.reduce([x % 512, 511 - x % 512, y % 512, 511 - y % 512]); borda = np.clip(b / 3, 0, 1); alt = alt - (1 - borda) * 1.5; tom = .80 + alt * .035 + ru(N, 60) * .012 + np.where(q, .022, -.022); salva('carpete_cor', np.repeat((tom * (.86 + .14 * borda))[..., None], 3, 2)); salva('carpete_nor', normal(gf(alt, .7, mode='wrap'), 1.2).reshape(512, 2, 512, 2, 3).mean((1, 3)), 80)  # metade do tamanho: o pelo não precisa de mais
# pedra escura: 1,2 x 1,2 m, uma placa por imagem
veia = -np.abs(ru(N, 26) + ru(N, 9) * .25); veia = np.clip(1 + veia * 9, 0, 1); p = .30 + ru(N, 3) * .012 + ru(N, 40) * .022 + veia * .07; y, x = np.mgrid[0:N, 0:N]; b = np.minimum.reduce([x, N - 1 - x, y, N - 1 - y]); j = np.clip(b / 2.5, 0, 1); salva('pedra_cor', (p * (.55 + .45 * j))[..., None] * np.array([1.03, 1, .96])); salva('pedra_nor', normal(gf(j * 1.2, 1, mode='wrap') + ru(N, 2) * .03, .8))
# porcelanato: 0,8 x 0,8 m, placas de 20 cm com rejunte
c = np.minimum.reduce([x % 256, 255 - x % 256, y % 256, 255 - y % 256]); j = np.clip((c - 2) / 2.5, 0, 1); placa = g.uniform(-.03, .03, (4, 4))[y // 256, x // 256]; salva('porcelanato_cor', ((.86 + placa + ru(N, 12) * .008) * j + .60 * (1 - j))[..., None] * np.array([1, .985, .95])); salva('porcelanato_nor', normal(gf(j * 1.6, 1.2, mode='wrap'), 1.0))
# tecido: 16 cm; couro: 20 cm
u, w = x * 40 / N, y * 40 / N; k = (np.floor(u) + np.floor(w)) % 2; f = lambda n: np.abs(np.sin(np.pi * n)); t = gf(np.where(k, f(u) * (.7 + .3 * f(w)), f(w) * (.7 + .3 * f(u))), 1.6, mode='wrap') + .1 * ru(N, 1.6); Image.fromarray((normal(t, 1.9) * 255).astype(np.uint8)).resize((512, 512), Image.LANCZOS).save(f'{SAIDA}/tecido_nor.webp', quality=88, method=6)
c = -np.abs(ru(512, 3.2)) * .6 + ru(512, 1.4) * .25; salva('couro_nor', normal(gf(c, .7, mode='wrap'), 1.0)); print('texturas ok')
