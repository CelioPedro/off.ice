#!/bin/sh
# refaz a sala inteira: sh sala/tudo.sh (na pasta modelagem; leva uns 3 minutos)
F='error|line [0-9]|^luz|arquivo'
python sala/texturas.py; ETAPA=blend sh run.sh sala/1_sala.py | grep -iE "$F"
for a in uv arq mov glb; do ALVO=$a sh run.sh sala/2_assar.py | grep -iE "$F"; done
python sala/3_mapas.py
