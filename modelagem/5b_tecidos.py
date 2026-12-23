# Etapa 5b (Python comum): texturas de tecido que se repetem, 1 repetição = 4 cm de pano.
import os, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as gf
TMP = os.environ.get('LIA_TMP') or os.path.expandvars('C:/Users/$USERNAME/AppData/Local/Temp/office-lia'); T = 512; g = np.random.default_rng(2); y, x = np.mgrid[0:T, 0:T] / T; W = np.pi * 2
def ru(k): a = gf(g.standard_normal((T, T)), k, mode='wrap'); return a / a.std()
def normal(h, f): dy, dx = np.gradient(np.pad(h, 1, mode='wrap')); n = np.dstack([-dx[1:-1, 1:-1] * f, dy[1:-1, 1:-1] * f, np.ones((T, T))]); return n / np.linalg.norm(n, axis=-1, keepdims=True) * .5 + .5
def salva(n, a): Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).save(os.path.join(TMP, n + '.png'))
def tecido(nome, h, claro, fn): c = 1 - claro + claro * (h - h.min()) / np.ptp(h); c = c * (1 + .025 * ru(9)); salva(nome + '_cor', np.dstack([c] * 3)); salva(nome + '_nor', normal(h, fn))
fio = lambda n, p=0: np.abs(np.sin(np.pi * (n + p)))
u, v = x * 44, y * 44; xadrez = (np.floor(u) + np.floor(v)) % 2; tecido('linho', gf(np.where(xadrez, fio(u) * (.7 + .3 * fio(v)), fio(v) * (.7 + .3 * fio(u))), 1, mode='wrap') + .10 * ru(1.5) + .12 * ru([1, 14]), .20, 1.6)
d = x * 46 + y * 46; tecido('jeans', gf(fio(d) * .8 + .35 * fio(x * 92), .8, mode='wrap') + .16 * ru([14, 1]) + .10 * ru(1), .42, 1.5)
u, v = x * 24, y * 24; xadrez = (np.floor(u) + np.floor(v)) % 2; tecido('lona', gf(np.where(xadrez, fio(u), fio(v)), 1.4, mode='wrap') + .06 * ru(1.5), .22, 2.2)
u = x * 40; tecido('malha', gf(fio(u) * (.6 + .4 * np.sin(W * y * 40 + np.floor(u) * np.pi)), 1.2, mode='wrap') + .05 * ru(2), .10, 1.0)
