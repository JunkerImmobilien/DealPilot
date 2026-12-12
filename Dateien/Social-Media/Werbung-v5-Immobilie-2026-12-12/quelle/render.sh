#!/bin/sh
# v5: rendert die Motive mit eigenem Headless-Chrome (eigenes Profil). Aufruf: sh render.sh [nur-zielname]
CH="/c/Program Files/Google/Chrome/Application/chrome.exe"
Q="$(cd "$(dirname "$0")" && pwd -W)"
Z="$Q/.."
PROF="${TEMP:-/tmp}/dp-v5-render-profil"
r(){ # nr format datei
  [ -n "$NUR" ] && [ "$NUR" != "$3" ] && return
  case $2 in feed) S=1080,1350;; li) S=1200,627;; story) S=1080,1920;; esac
  "$CH" --headless=new --user-data-dir="$PROF" --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
    --allow-file-access-from-files --virtual-time-budget=4000 --window-size=$S \
    --screenshot="$Z/$3.png" "file:///$Q/wb5.html?i=$1&f=$2" 2>/dev/null
  echo "$3"
}
NUR="$1"
r 1 li 01-zwei-scores-linkedin
r 2 li 02-jede-bewertung-linkedin
r 3 li 03-chat-linkedin
r 4 feed 04-vor-dem-kauf-feed
r 4 story 04-vor-dem-kauf-story
r 5 feed 05-teilbewertungen-feed
r 6 feed 06-handy-feed
