#!/bin/sh
# rostos lado a lado: sh lab.sh lia caio teo dora   (PERFIL=1 mostra o perfil de perto)
cd "$(dirname "$0")"; T="C:/Users/$USERNAME/AppData/Local/Temp/office-lia"; N=${SAIDA:-lab}; python -c "import json,sys;json.dump([{'pessoa':p} for p in sys.argv[1:]],open('$T/$N.json','w'))" "$@"; export LIA_TMP="$T/$N"; mkdir -p "$LIA_TMP"
sh run.sh lab_rosto.py "$T/$N.json" | grep -iE "error|line [0-9]"
