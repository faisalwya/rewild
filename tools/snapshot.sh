#!/bin/sh
# Copies index.html into versions/rewild-vNN.html, using the VERSION number set in index.html.
# Run from anywhere: sh tools/snapshot.sh
cd "$(dirname "$0")/.." || exit 1
N=$(grep -o 'const VERSION=[0-9]*' index.html | grep -o '[0-9]*$')
[ -n "$N" ] || { echo "No 'const VERSION=' found in index.html"; exit 1; }
OUT=versions/rewild-v$(printf %02d "$N").html
# The copy lives one folder down, so point it at ../vendor
sed 's#src="vendor/#src="../vendor/#' index.html > "$OUT" && echo "Saved $OUT"
