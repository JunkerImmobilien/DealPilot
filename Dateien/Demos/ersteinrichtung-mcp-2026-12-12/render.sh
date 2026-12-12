#!/bin/sh
# Rendert die Demo mit eigenem Headless-Chrome (eigenes Profil, stoert keine andere Sitzung).
# Aufruf: sh render.sh   (aus diesem Ordner)
# Handy: Headless-Chrome rendert nie schmaler als 500 px, darum laeuft 390 px ueber handy-rahmen.html (iframe 390x844).
CH="/c/Program Files/Google/Chrome/Application/chrome.exe"
Q="$(cd "$(dirname "$0")" && pwd -W)"
PROF="${TEMP:-/tmp}/dp-ersteinrichtung-mcp-profil"
r(){ # groesse parameter datei [seite]
  "$CH" --headless=new --user-data-dir="$PROF" --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
    --allow-file-access-from-files --virtual-time-budget=5000 --window-size=$1 \
    --screenshot="$Q/$3" "file:///$Q/${4:-index.html}?bild=1&$2" 2>/dev/null
  echo "$3"
}
r 1440,900 "z=auswahl"                 desktop-1-auswahl.png
r 1440,900 "z=verbinden&ki=claude"     desktop-2-verbinden-claude.png
r 1440,900 "z=verbinden&ki=chatgpt"    desktop-2b-verbinden-chatgpt.png
r 1440,900 "z=verbunden&ki=claude"     desktop-3-verbunden-absprung.png
r 1440,900 "z=zurueck&ki=claude"       desktop-4-zurueck-stand.png
r 1440,900 "z=leer&ki=claude"          desktop-5-noch-nichts.png
r 390,844  "z=auswahl"                 handy-1-auswahl.png handy-rahmen.html
r 390,844  "z=verbinden&ki=claude"     handy-2-verbinden.png handy-rahmen.html
r 390,844  "z=verbunden&ki=claude"     handy-3-verbunden-absprung.png handy-rahmen.html
r 390,844  "z=zurueck&ki=claude"       handy-4-zurueck-stand.png handy-rahmen.html
