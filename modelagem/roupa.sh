#!/bin/sh
# roupa de várias pessoas, três por vez (simulação de tecido, ~1 min cada): sh roupa.sh maya teo ...
cd "$(dirname "$0")"; uma() { PESSOA=$1 sh run.sh 3_roupa.py | grep -iE "error|line [0-9]"; echo "roupa $1"; }
i=0; for p in "$@"; do uma $p & i=$((i+1)); [ $((i%3)) = 0 ] && wait; done; wait; echo ROUPAS
