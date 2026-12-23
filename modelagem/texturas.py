# Texturas do site, em webp: as de cada pessoa e as que todos dividem. python texturas.py teo maya ... (ou "todos")
import os, sys
from PIL import Image
B = os.path.expandvars('C:/Users/$USERNAME/AppData/Local/Temp/office-bonecos/'); L = os.path.expandvars('C:/Users/$USERNAME/AppData/Local/Temp/office-lia/'); S = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../public/modelos/pessoas/'); os.makedirs(S, exist_ok=True)
def grava(de, para, t=None, q=84): i = Image.open(de).convert('RGB'); i = i.resize((t, round(t * i.height / i.width)), Image.LANCZOS) if t and i.width > t else i; i.save(S + para, quality=q, method=6)
for p in sys.argv[1:]:
    if p == 'comuns':
        for n in ('linho', 'jeans', 'lona', 'malha'): grava(L + n + '_cor.png', n + '-cor.webp', 512, 80); grava(L + n + '_nor.png', n + '-nor.webp', 512, 88)
        d = B + 'teo/'; grava(d + 'cabelo_cor.png', 'cabelo-cor.webp', 1024, 84); grava(d + 'cabelo_nor.png', 'cabelo-nor.webp', 1024, 88); continue
    d = L if p == 'lia' else B + p + '/'; grava(d + 'pele_cor.png', p + '-longe.webp', 512, 82); grava(d + 'olho.png', p + '-olho.webp', 256, 84)
    if p != 'lia': grava(d + 'pele_cor.png', p + '-pele.webp', 2048, 86); grava(d + 'pele_nor.png', p + '-nor.webp', 1024, 88); grava(d + 'pele_orm.png', p + '-orm.webp', 512, 84)
