#!/usr/bin/env bash
# Renderiza el reel en tres tramos (cada uno arranca su propio navegador). Los une assemble.sh.
# Uso: bash production/render_chunks.sh   (desde la carpeta del proyecto)
set -u
CLI="${HF_CLI:-npx hyperframes}"
# Permite dejar el script corriendo con nohup/setsid: sin esto la CLI cancela el
# render cuando termina el proceso que lo lanzó.
export HYPERFRAMES_RENDER_DETACHED="${HYPERFRAMES_RENDER_DETACHED:-1}"
mkdir -p renders/parts
for part in "0 35" "35 70" "70 105"; do
  set -- $part
  out="renders/parts/part_${1}_${2}.mp4"
  if [ -s "$out" ]; then echo "skip $out"; continue; fi
  echo "== $out $(date +%T)"
  $CLI render --start "$1" --end "$2" -w auto -o "$out" || { echo "FAILED $out"; exit 1; }
done
echo "== done $(date +%T)"
