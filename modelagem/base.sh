#!/bin/sh
# corpo e pele de várias pessoas, três por vez: sh base.sh caio bia nina ...
cd "$(dirname "$0")"; uma() { export PESSOA=$1; mkdir -p "C:/Users/$USERNAME/AppData/Local/Temp/office-bonecos/$1"; sh run.sh 1_corpo.py | grep -iE "error|line [0-9]"; sh run.sh 2_pele.py | grep -iE "error|line [0-9]"; echo "base $1"; }
i=0; for p in "$@"; do uma $p & i=$((i+1)); [ $((i%3)) = 0 ] && wait; done; wait; echo BASE
