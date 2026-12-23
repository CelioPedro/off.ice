# junta os retratos de conferência: python verP.py pele teo dora maya
import sys, os
from PIL import Image
B = os.path.expandvars('C:/Users/$USERNAME/AppData/Local/Temp/office-bonecos/'); n = sys.argv[1]; I = [Image.open(f'{B}{p}/{n}.png').convert('RGB') for p in sys.argv[2:]]; C = 2 if len(I) > 3 else 1; w, h = I[0].size
S = Image.new('RGB', (w * C, h * ((len(I) + C - 1) // C))); [S.paste(i, ((k % C) * w, (k // C) * h)) for k, i in enumerate(I)]; S.thumbnail((2600, 2600)); S.save(B + 'v.png')
