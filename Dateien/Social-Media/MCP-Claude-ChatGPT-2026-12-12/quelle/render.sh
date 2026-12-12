#!/bin/sh
# Rendert alle Motive mit einem eigenen Headless-Chrome (eigenes Profil, stoert keine andere Sitzung).
# Aufruf: sh render.sh   (aus dem Ordner quelle/)
CH="/c/Program Files/Google/Chrome/Application/chrome.exe"
Q="$(cd "$(dirname "$0")" && pwd -W)"
Z="$Q/.."
PROF="${TEMP:-/tmp}/dp-mcp-render-profil"
r(){ # idee format datei
  case $2 in feed) S=1080,1350;; story) S=1080,1920;; li) S=1200,627;; esac
  "$CH" --headless=new --user-data-dir="$PROF" --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
    --allow-file-access-from-files --virtual-time-budget=4000 --window-size=$S \
    --screenshot="$Z/$3" "file:///$Q/wb.html?i=$1&f=$2" 2>/dev/null
  echo "$3"
}
r 1 feed 01-lohnt-sich-feed.png
r 2 feed 02-verhandlungsrahmen-feed.png
r 3 feed 03-unterlagen-feed.png
r 4 feed 04-miete-feed.png
r 5 feed 05-ertragswert-feed.png
r 6 feed 06-portfolio-feed.png
r 7 feed 07-prompt-feed.png
r 8 story 08-besichtigung-story.png
r 9 story 09-verbinden-story.png
r 10 li 10-lohnt-sich-linkedin.png
