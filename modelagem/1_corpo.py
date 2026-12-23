# Etapa 1: corpo e rosto. Base humana do MPFB (CC0), com proporções estilizadas próprias. PESSOA=caio escolhe de quem.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from forma import *
preparar()
# expressões que viram controles no navegador
EXPRESSOES = {'piscar': ['eye-left-closure', 'eye-right-closure'], 'apertar': ['eye-left-slit', 'eye-right-slit'], 'abrirOlhos': ['eye-left-opened-up', 'eye-right-opened-up'], 'sorriso': ['mouth-corner-puller'], 'boca': ['mouth-open'], 'labios': ['mouth-part-later'],
    'sobE': ['eyebrows-left-up'], 'sobD': ['eyebrows-right-up'], 'sobInterna': ['eyebrows-left-inner-up', 'eyebrows-right-inner-up'], 'sobBaixa': ['eyebrows-left-down', 'eyebrows-right-down'], 'bico': ['mouth-protusion']}

HumanService, TargetService, caminho = servicos(); fic, arg = de(os.environ.get('PESSOA', 'lia')); h = moldar(**arg); gi = {g.index: g.name for g in h.vertex_groups}
rig = HumanService.add_builtin_rig(h, 'game_engine'); rig.name = 'Esqueleto'
for nome, us in EXPRESSOES.items():
    # soma as unidades numa chave só
    if not h.data.shape_keys: h.shape_key_add(name='Basis', from_mix=False)
    for i, u in enumerate(us):
        TargetService.load_target(h, caminho('expression/units/caucasian/' + u), weight=0, name=f'{nome}.{i}')
    ks = h.data.shape_keys.key_blocks; a = ks[f'{nome}.0']; base = ks[0]
    for i in range(1, len(us)):
        b = ks[f'{nome}.{i}']
        for v in range(len(a.data)): a.data[v].co = a.data[v].co + (b.data[v].co - base.data[v].co)
        h.shape_key_remove(b)
    a.name = nome
salvar('1.blend')
