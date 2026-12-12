#!/bin/sh
# Rendert alle Motive in beiden Fassungen mit eigenem Headless-Chrome (eigenes Profil).
# Aufruf: sh render.sh   (aus dem Ordner quelle/)
CH="/c/Program Files/Google/Chrome/Application/chrome.exe"
Q="$(cd "$(dirname "$0")" && pwd -W)"
Z="$Q/.."
PROF="${TEMP:-/tmp}/dp-mcp-v2-render-profil"
r(){ # motiv format datei
  case $2 in feed) S=1080,1350;; story) S=1080,1920;; li) S=1200,627;; esac
  for v in wort slot; do
    "$CH" --headless=new --user-data-dir="$PROF" --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
      --allow-file-access-from-files --virtual-time-budget=4000 --window-size=$S \
      --screenshot="$Z/$3-$v.png" "file:///$Q/wb.html?i=$1&v=$v" 2>/dev/null
  done
  echo "$3"
}
r 1 feed 01-lohnt-sich-feed
r 2 feed 02-unterlagen-feed
r 3 feed 03-ertragswert-feed
r 4 feed 04-miete-feed
r 5 feed 05-besichtigung-feed
r 6 feed 06-ein-satz-feed
r 7 feed 07-verbinden-feed
r 8 story 08-lohnt-sich-story
r 9 story 09-ertragswert-story
r 10 li 10-lohnt-sich-linkedin
