# Python comum: tira o granulado, guarda a luz em 8 bits (com raiz, para não perder os escuros) e grava as texturas em WebP.
import os, numpy as np
from PIL import Image
from scipy.ndimage import median_filter
TMP = os.path.expandvars('C:/Users/$USERNAME/AppData/Local/Temp/office-sala'); S = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/modelos/sala'); os.makedirs(S, exist_ok=True); MAX = 4.0
for n in ('arq', 'mov'):
    a = np.load(f'{TMP}/luz_{n}.npy').astype(np.float32); a = np.clip(a, 0, MAX); vazio = a.sum(-1, keepdims=True) < 1e-5; a = np.where(vazio, a, np.dstack([median_filter(a[..., c], 3) for c in range(3)])); l = np.log(a + .02)
    # filtro bilateral simples: alisa sem borrar as bordas das sombras
    soma, peso = l.copy(), np.ones(l.shape[:2] + (1,), np.float32); R = 4
    for dy in range(-R, R + 1):
        for dx in range(-R, R + 1):
            if not (dx or dy): continue
            q = np.roll(l, (dy, dx), (0, 1)); w = np.exp(-(dx * dx + dy * dy) / 14 - ((q - l) ** 2).sum(-1, keepdims=True) / .22); soma += q * w; peso += w
    a = np.exp(soma / peso) - .02; b = np.clip(a / MAX, 0, 1) ** (1 / 2.2); b = b + (np.random.default_rng(1).random(b.shape) - .5) / 255; Image.fromarray((np.clip(b, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{S}/luz_{n}.webp', quality=90, method=6)
for n, t in (('piso_cor', (2048, 1024)), ('piso_nor', (1024, 512)), ('carvalho_cor', (1024, 512)), ('carvalho_nor', (512, 256)), ('couro_nor', (256, 256)), ('parede_nor', (256, 256)), ('tecido_nor', (256, 256))): Image.open(f'{TMP}/{n}.png').resize(t, Image.LANCZOS).save(f'{S}/{n}.webp', quality=93, method=6)
print({f: os.path.getsize(f'{S}/{f}') // 1024 for f in os.listdir(S)})
