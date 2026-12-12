#!/bin/sh
# Rendert die Demo mit eigenem Headless-Chrome (eigenes Profil, stoert keine andere Sitzung).
# Aufruf: sh render.sh   (aus diesem Ordner)
# Handy: Headless-Chrome rendert nie schmaler als 500 px, darum laeuft 390 px ueber handy-rahmen.html (iframe 390x844).
CH="/c/Program Files/Google/Chrome/Application/chrome.exe"
Q="$(cd "$(dirname "$0")" && pwd -W)"
PROF="${TEMP:-/tmp}/dp-prompt-auswahl-profil"
r(){ # groesse parameter datei [seite]
  "$CH" --headless=new --user-data-dir="$PROF" --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
    --allow-file-access-from-files --virtual-time-budget=5000 --window-size=$1 \
    --screenshot="$Q/$3" "file:///$Q/${4:-index.html}?$2" 2>/dev/null
  echo "$3"
}
r 1440,900  "s=ja"            desktop-verbunden.png
r 1440,900  "s=nein"          desktop-nicht-verbunden.png
r 1440,900  "s=ja&fenster=1"  desktop-auswahl-offen.png
r 1440,1500 "s=ja&auf=1"      desktop-verbunden-lang.png
r 390,844   "s=ja"            handy-verbunden.png handy-rahmen.html
r 390,844   "s=nein"          handy-nicht-verbunden.png handy-rahmen.html
r 390,844   "s=ja&fenster=4"  handy-auswahl-offen.png handy-rahmen.html
