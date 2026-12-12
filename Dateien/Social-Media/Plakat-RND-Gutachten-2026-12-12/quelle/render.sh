#!/bin/sh
# Rendert alle Formate aus quelle/plakat.html (eigener Headless-Chrome, eigenes Profil)
cd "$(dirname "$0")/.."
CH="C:/Program Files/Google/Chrome/Application/chrome.exe"
U="file:///$(cd quelle && pwd -W)/plakat.html"
PROF="$(mktemp -d)"
r() { "$CH" --headless=new --user-data-dir="$PROF" --hide-scrollbars --force-device-scale-factor=$4 --window-size=$2,$3 --virtual-time-budget=4000 --screenshot="$(pwd -W)/$5" "$U?f=$1&src=$6" 2>/dev/null; }
r feed 1080 1350 1 01-rnd-gutachten-feed.png instagram
r li 1200 627 1 02-rnd-gutachten-linkedin.png linkedin
r story 1080 1920 1 03-rnd-gutachten-story.png instagram
r a3 1145 1610 2 04-rnd-gutachten-plakat-a3-vorschau.png plakat
"$CH" --headless=new --user-data-dir="$PROF" --no-pdf-header-footer --virtual-time-budget=4000 --print-to-pdf="$(pwd -W)/04-rnd-gutachten-plakat-a3.pdf" "$U?f=a3&src=plakat" 2>/dev/null
rm -rf "$PROF"
