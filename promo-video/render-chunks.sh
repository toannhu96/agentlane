#!/usr/bin/env bash
# Renders the promo in 300-frame chunks (retrying each up to 4 times), then joins them and adds the voiceover.
# Survives a busy machine: a stalled frame only costs one chunk, not the whole render.
set -uo pipefail
cd "$(dirname "$0")"
TOTAL=2850
CHUNK=300
mkdir -p out/chunks
: > out/chunks/list.txt
# 300-frame chunks up to SMALL_FROM, then 50-frame chunks for the heavier closing scenes.
SMALL_FROM=2100
STARTS=$(seq 0 "$CHUNK" $((SMALL_FROM - 1)); seq "$SMALL_FROM" 50 $((TOTAL - 1)))
for start in $STARTS; do
  if [ "$start" -lt "$SMALL_FROM" ]; then size=$CHUNK; else size=50; fi
  end=$((start + size - 1)); [ "$end" -ge "$TOTAL" ] && end=$((TOTAL - 1))
  file="out/chunks/c$(printf '%04d' "$start").mp4"
  if [ ! -s "$file" ]; then
    for attempt in 1 2 3 4; do
      echo "chunk $start-$end attempt $attempt"
      if npx remotion render src/index.ts AgentLanePromo "$file" --codec h264 --crf 18 --muted \
        --frames="$start-$end" --concurrency 2 --timeout 900000 --log=error >/dev/null 2>&1; then
        break
      fi
      pkill -f chrome-headless-shell; rm -f "$file"
    done
  fi
  [ -s "$file" ] || { echo "FAILED chunk $start-$end"; exit 1; }
  echo "file '$(basename "$file")'" >> out/chunks/list.txt
done
ffmpeg -nostdin -hide_banner -loglevel error -y -f concat -safe 0 -i out/chunks/list.txt -i public/voiceover.mp3 \
  -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -t 95 -movflags +faststart out/AgentLane-promo.mp4
echo "DONE"
