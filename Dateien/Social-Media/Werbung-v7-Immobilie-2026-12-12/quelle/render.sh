#!/bin/sh
# v7: rendert die Handy-Fassungen mit eigenem Headless-Chrome (eigenes Profil). Aufruf: sh render.sh [nur-zielname]
CH="/c/Program Files/Google/Chrome/Application/chrome.exe"
Q="$(cd "$(dirname "$0")" && pwd -W)"
Z="$Q/.."
PROF="${TEMP:-/tmp}/dp-v7-render-profil"
r(){ [ -n "$NUR" ] && [ "$NUR" != "$3" ] && return
  case $2 in feed) S=1080,1350;; story) S=1080,1920;; esac
  "$CH" --headless=new --user-data-dir="$PROF" --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
    --allow-file-access-from-files --virtual-time-budget=4000 --window-size=$S \
    --screenshot="$Z/$3.png" "file:///$Q/wb7.html?i=$1&f=$2" 2>/dev/null
  echo "$3"; }
NUR="$1"
r 1 feed 01-auswertung-handy-feed
r 1 story 01-auswertung-handy-story
r 2 feed 02-zwei-scores-handy-feed
r 3 feed 03-steckbrief-handy-feed
r 4 feed 04-bestand-handy-feed
r 5 feed 05-steuer-handy-feed
r 6 feed 06-wert-handy-feed
