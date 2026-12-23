#!/bin/sh
# uso: sh run.sh 1_corpo.py  (roda uma etapa no Blender, sem janela)
export PESSOA="${PESSOA:-lia}"
export LIA_TMP="${LIA_TMP:-C:/Users/$USERNAME/AppData/Local/Temp/office-bonecos/$PESSOA}"
"/c/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b -P "$(dirname "$0")/$1" -- "$2" 2>&1 | grep -vE "^\[(INFO|DEBUG)|^Fra:|WARNING|^Saved|^Info|^$|render  |^Blender|quit"
