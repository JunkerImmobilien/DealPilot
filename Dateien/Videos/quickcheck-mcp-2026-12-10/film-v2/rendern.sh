#!/bin/bash
# rendern.sh <Komposition> <ziel.mp4> · MUSIK=0 ohne Musikspur, STARTBILD=1 mit Logo-Startbild · headless rendern (Remotion-Chrome), danach Lautheit −15 LUFS (loudnorm, zwei Durchgänge), Video kopiert
PUB="G:/Meine Ablage/DealPilot/Werbung/2026-12-10 Quick-Check-MCP/v2/arbeit/public"
cd "$(dirname "$0")"
K="$1"; Z="$2"; ROH="${Z%.mp4}.roh.mp4"
# MUSIK=0: ohne Musikspur · STARTBILD=1: Logo-Startbild vor dem Film (beides Marcel 10.12.2026)
P=(); [ "$MUSIK" = "0" ] && P+=('"musik":false'); [ "$STARTBILD" = "1" ] && P+=('"startbild":true')
EXTRA=(); [ ${#P[@]} -gt 0 ] && EXTRA=(--props="{$(IFS=,; echo "${P[*]}")}")
[ -n "$BROWSER" ] && EXTRA+=(--browser-executable="$BROWSER")  # BROWSER=<chrome-headless-shell.exe>, wenn der Browser-Download scheitert
node node_modules/@remotion/cli/remotion-cli.js render src/index.ts "$K" "$ROH" --public-dir="$PUB" --concurrency=3 --crf=18 --audio-bitrate=192k --log=error "${EXTRA[@]}" || exit 1
J=$(ffmpeg -hide_banner -nostats -threads 2 -i "$ROH" -af loudnorm=I=-15:TP=-1.5:LRA=11:print_format=json -f null - 2>&1 | sed -n '/^{/,/^}/p')
mi=$(echo "$J" | grep input_i | grep -o '[-0-9.]*'); mtp=$(echo "$J" | grep input_tp | grep -o '[-0-9.]*')
mlra=$(echo "$J" | grep input_lra | grep -o '[-0-9.]*'); mth=$(echo "$J" | grep input_thresh | grep -o '[-0-9.]*'); off=$(echo "$J" | grep target_offset | grep -o '[-0-9.]*')
ffmpeg -v error -y -threads 2 -i "$ROH" -c:v copy -af "loudnorm=I=-15:TP=-1.5:LRA=11:measured_I=$mi:measured_TP=$mtp:measured_LRA=$mlra:measured_thresh=$mth:offset=$off:linear=true,aresample=48000" -c:a aac -b:a 192k -movflags +faststart "$Z" && rm "$ROH"
ffmpeg -hide_banner -nostats -i "$Z" -af ebur128 -f null - 2>&1 | grep -E "^\s+I:" | tail -1
ffprobe -v error -show_entries format=duration -of csv=p=0 "$Z"
