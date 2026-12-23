#!/bin/sh
# exporta as duas versões de cada pessoa para o site: sh exportar.sh teo maya ...
cd "$(dirname "$0")"; D="$PWD/../public/modelos/pessoas"; mkdir -p "$D"; T="C:/Users/$USERNAME/AppData/Local/Temp"
for p in "$@"; do ( export PESSOA=$p; mkdir -p "$T/office-bonecos/$p"; cp "$T"/office-lia/linho_*.png "$T"/office-lia/jeans_*.png "$T"/office-lia/lona_*.png "$T"/office-lia/malha_*.png "$T/office-bonecos/$p/"
  [ "$SO6" ] || [ $p = lia ] || sh run.sh 5_montar.py | grep -iE "error|line [0-9]"
  sh run.sh 6_exportar.py "../public/modelos/pessoas/$p.glb" | grep -iE "error|line [0-9]|arquivo| v "; sh run.sh 7_leve.py "../public/modelos/pessoas/$p-leve.glb" | grep -iE "error|line [0-9]|leve" ) & done; wait
