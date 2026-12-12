#!/usr/bin/env bash
# Une los tramos de renders/parts/ (solo vídeo, sin recodificar) y añade la mezcla
# completa de voz, música y ambientes. Uso: bash production/assemble.sh
set -euo pipefail
cd "$(dirname "$0")/.."
list=renders/parts/list.txt
: > "$list"
for p in part_0_35 part_35_70 part_70_105; do echo "file '$p.mp4'" >> "$list"; done
ffmpeg -y -hide_banner -loglevel error -f concat -safe 0 -i "$list" -map 0:v -c:v copy renders/parts/video.mp4
ffmpeg -y -hide_banner -loglevel error -i renders/parts/video.mp4 \
  -i assets/audio/voice.wav -i assets/audio/music.wav -i assets/audio/sfx.wav \
  -filter_complex "[1][2][3]amix=inputs=3:normalize=0[a]" \
  -map 0:v -map "[a]" -c:v copy -c:a aac -b:a 256k -ar 48000 -t 105 -movflags +faststart \
  renders/teotihuacan_reel.mp4
ffprobe -v error -show_entries format=duration,size:stream=codec_name,width,height,r_frame_rate,nb_frames \
  -of compact renders/teotihuacan_reel.mp4
