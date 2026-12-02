#!/usr/bin/env bash
# Renders AgentLanePromoV2: video in 150-frame chunks (each retried up to 4 times, so a stalled
# frame on a busy machine only costs one chunk), the mixed audio once, then joins them.
set -uo pipefail
cd "$(dirname "$0")"
COMP=AgentLanePromoV2
TOTAL=1800
CHUNK=150
DIR=out/v2chunks
mkdir -p "$DIR"
: > "$DIR/list.txt"
for ((start = 0; start < TOTAL; start += CHUNK)); do
  end=$((start + CHUNK - 1)); [ "$end" -ge "$TOTAL" ] && end=$((TOTAL - 1))
  file="$DIR/c$(printf '%04d' "$start").mp4"
  if [ ! -s "$file" ]; then
    for attempt in 1 2 3 4; do
      echo "frames $start-$end attempt $attempt"
      if npx remotion render src/index.ts "$COMP" "$file" --codec h264 --crf 17 --muted \
        --frames="$start-$end" --concurrency 3 --timeout 900000 --log=error >/dev/null 2>&1; then
        break
      fi
      pkill -f chrome-headless-shell; rm -f "$file"
    done
  fi
  [ -s "$file" ] || { echo "FAILED frames $start-$end"; exit 1; }
  echo "file '$(basename "$file")'" >> "$DIR/list.txt"
done
echo "audio"
npx remotion render src/index.ts "$COMP" "$DIR/audio.wav" --codec wav --log=error >/dev/null 2>&1 || { echo "FAILED audio"; exit 1; }
ffmpeg -nostdin -hide_banner -loglevel error -y -f concat -safe 0 -i "$DIR/list.txt" -i "$DIR/audio.wav" \
  -map 0:v -map 1:a -c:v copy -c:a aac -b:a 256k -shortest -movflags +faststart out/AgentLane-promo-v2.mp4
echo "DONE"
