#!/bin/sh
# junta as etapas prontas e exporta: sh montar.sh ../public/modelos/lia.glb
sh "$(dirname "$0")/run.sh" 5_montar.py | grep -iE "error|line [0-9]"
sh "$(dirname "$0")/run.sh" 6_exportar.py "$1" | grep -iE "error|line [0-9]| v |arquivo"
