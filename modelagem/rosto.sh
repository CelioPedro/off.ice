#!/bin/sh
# refaz só a cabeça (o corpo precisa já estar pronto) e exporta: sh rosto.sh ../public/modelos/lia.glb
cd "$(dirname "$0")"; F='error|line [0-9]'
sh run.sh 2_pele.py | grep -iE "$F"
python 2b_pintar.py > /dev/null & sh run.sh 4_cabelo.py | grep -iE "$F"; wait
[ -n "$1" ] && sh montar.sh "$1"
