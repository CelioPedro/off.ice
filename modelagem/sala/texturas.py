# Texturas da sala que se repetem (Python comum: numpy, scipy, Pillow). Cada arquivo diz quantos metros cobre.
import os, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as gf
TMP = os.path.expandvars('C:/Users/$USERNAME/AppData/Local/Temp/office-sala'); os.makedirs(TMP, exist_ok=True); g = np.random.default_rng(8)
def ru(T, k): a = gf(g.standard_normal(T if isinstance(T, tuple) else (T, T)), k, mode='wrap'); return a / a.std()
def salva(n, a): Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).save(f'{TMP}/{n}.png')
def normal(h, f): p = np.pad(h, 1, mode='wrap'); dy, dx = np.gradient(p); n = np.dstack([-dx[1:-1, 1:-1] * f, dy[1:-1, 1:-1] * f, np.ones(h.shape)]); return n / np.linalg.norm(n, axis=-1, keepdims=True) * .5 + .5
hx = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255
def madeira(L, C, semente):  # L ao longo do veio (eixo x), C atravessado
    v = ru((C, L), (2.2, 90)) * .55 + ru((C, L), (6, 160)) * .7 + ru((C, L), (.8, 26)) * .25; y = np.linspace(0, 1, C, endpoint=False)[:, None]; on = np.sin((y * 9 + ru((C, L), (30, 200)) * .22) * 2 * np.pi); return v * .5 + on * .35
def cor_mad(v, a, b, c): t = np.clip(v * .22 + .5, 0, 1)[..., None]; return np.where(t < .5, a + (b - a) * t * 2, b + (c - b) * (t - .5) * 2)
# piso: 2,56 m x 1,28 m, 8 fileiras de tábuas de 16 cm
W, H = 2048, 1024; piso = np.zeros((H, W, 3)); alt = np.zeros((H, W)); A = [hx(c) for c in ('#7d5533', '#a4744a', '#c2935f')]
for f in range(8):
    y0, y1 = f * 128, (f + 1) * 128; d = int(g.integers(0, W)); cortes = sorted([0, int(g.integers(700, 1300))]); veio = madeira(W, 128, f)
    for i, c0 in enumerate(cortes):
        c1 = cortes[(i + 1) % 2] if i == 0 else W; tom = g.uniform(.84, 1.10); pedaco = np.roll(veio, int(g.integers(0, W)), 1)[:, c0:c1]; cor = cor_mad(pedaco, *A) * tom; idx = (np.arange(c0, c1) + d) % W; piso[y0:y1, idx] = cor; alt[y0:y1, idx] = pedaco * .10 + tom; alt[y0:y1, idx[:2]] -= 1.6; piso[y0:y1, idx[:2]] *= .55
    alt[y0:y0 + 2] -= 1.6; piso[y0:y0 + 2] *= .55
salva('piso_cor', piso); salva('piso_nor', normal(gf(alt, .6, mode='wrap'), .9))
v = madeira(1024, 512, 1); salva('carvalho_cor', cor_mad(v, hx('#8d6238'), hx('#b98a58'), hx('#d6ad79'))); salva('carvalho_nor', normal(v * .12, 1.0))  # 1,6 m x 0,8 m
# couro: 20 cm; parede: 60 cm; tecido: 5 cm
c = -np.abs(ru(512, 3.2)) * .6 + ru(512, 1.4) * .25; salva('couro_nor', normal(gf(c, .7, mode='wrap'), 1.1)); salva('parede_nor', normal(ru(512, 2.0) * .22 + ru(512, 7) * .3, .55))
y, x = np.mgrid[0:512, 0:512] / 512; u, w = x * 32, y * 32; xa = (np.floor(u) + np.floor(w)) % 2; f = lambda n: np.abs(np.sin(np.pi * n)); t = gf(np.where(xa, f(u) * (.7 + .3 * f(w)), f(w) * (.7 + .3 * f(u))), 1.2, mode='wrap') + .1 * ru(512, 1.5); salva('tecido_nor', normal(t, 1.7)); print('texturas ok')
