#!/bin/bash
# standbilder.sh <Komposition> <ausgabe-ordner> <bild...> · Standbilder headless (Remotion-Chrome), Medien aus dem Arbeitsordner auf G:
PUB="G:/Meine Ablage/DealPilot/Werbung/2026-12-10 Quick-Check-MCP/v2/arbeit/public"
cd "$(dirname "$0")"
K="$1"; Z="$2"; shift 2; mkdir -p "$Z"
for b in "$@"; do
  npx remotion still src/index.ts "$K" "$Z/$K-$b.png" --frame="$b" --public-dir="$PUB" --concurrency=1 --log=error >/dev/null 2>&1 || echo "Fehler bei $b"
done
ls "$Z" | grep "$K" | wc -l
