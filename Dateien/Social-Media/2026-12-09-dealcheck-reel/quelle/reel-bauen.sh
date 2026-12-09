#!/bin/bash
# Deal-Check-Reel v2 (09.12.2026): Bilder aus dc.html (eigener Headless-Chrome auf Port 9333), Ton = Sprecherspur (ton-bauen.mjs)
set -e
Q="E:/DealPilot/repo/Dateien/Social-Media/2026-12-09-dealcheck-reel/quelle"
TMP="${TMPDIR:-/tmp}/dc-reel-v2-frames"
cd "$Q"; node ton-bauen.mjs
node reel-aufnahme.mjs "dc.html?v=reel&f=story&m=reel&d=30" 30 "$TMP"
ffmpeg -v error -y -framerate 30 -i "$TMP/f%04d.jpg" -i ton/sprecher.wav -c:v libx264 -crf 18 -preset slow -pix_fmt yuv420p -c:a aac -b:a 192k -shortest -movflags +faststart ../C-reel-deal-check.mp4
echo FERTIG
