#!/bin/sh
# v4: rendert alle Motive mit eigenem Headless-Chrome (eigenes Profil). Aufruf: sh render.sh [nur-datei-praefix]
CH="/c/Program Files/Google/Chrome/Application/chrome.exe"
Q="$(cd "$(dirname "$0")" && pwd -W)"
Z="$Q/.."
PROF="${TEMP:-/tmp}/dp-v4-render-profil"
r(){ # nr format datei
  case $2 in feed) S=1080,1350;; li) S=1200,627;; esac
  "$CH" --headless=new --user-data-dir="$PROF" --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
    --allow-file-access-from-files --virtual-time-budget=4000 --window-size=$S \
    --screenshot="$Z/$3.png" "file:///$Q/wb.html?i=$1&f=$2" 2>/dev/null
  echo "$3"
}
r 1 li 01-lohnt-sich-linkedin
r 2 li 02-unterlagen-linkedin
r 3 li 03-zielkaufpreis-linkedin
r 4 li 04-argumente-bank-linkedin
r 5 li 05-kennzahlen-ampel-linkedin
r 6 li 06-mietpotenzial-linkedin
r 7 li 07-kappungsgrenze-linkedin
r 8 li 08-cashflow-hebel-linkedin
r 9 li 09-portfolio-linkedin
r 10 li 10-afa-linkedin
r 11 li 11-anlage-v-linkedin
r 12 li 12-steuer-je-jahr-linkedin
r 13 li 13-jahresabgleich-linkedin
r 14 li 14-ertragswert-linkedin
r 15 li 15-marktwert-linkedin
r 16 li 16-sicherheit-linkedin
r 17 li 17-prompt-startseite-linkedin
r 18 li 18-quick-check-linkedin
r 19 li 19-halten-optimieren-linkedin
r 20 li 20-score-erklaert-linkedin
r 1 feed 01-lohnt-sich-feed
r 2 feed 02-unterlagen-feed
r 6 feed 06-mietpotenzial-feed
r 13 feed 13-jahresabgleich-feed
r 14 feed 14-ertragswert-feed
r 16 feed 16-sicherheit-feed
r 19 feed 19-halten-optimieren-feed
