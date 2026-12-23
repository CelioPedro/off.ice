# Confere a pessoa montada (etapa 5), de corpo inteiro: PESSOA=caio sh run.sh lab_corpo.py
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comum import *
import json
abrir('5.blend'); O = bpy.data.objects; info = json.load(open(tmp('rosto.json'))); O['Corpo'].hide_render = True
O['Pele'].modifiers.new('s', 'SUBSURF').render_levels = 1; z = info['pescoco']
fotografar('corpo', [((0, 0, .80), 4.3, 0, 3, 85), ((0, 0, .80), 4.3, 40, 5, 85), ((0, 0, .80), 4.3, 165, 5, 85), ((0, -.02, z - .02), 1.75, 20, 6, 85)], (440, 660))
