#!/usr/bin/env bash
# tools/evalion-zugang-setzen.sh · hp-evalion-2 (11.12.2026)
#
# Traegt die Zugangsdaten des Gutachterpartners (Evalion, nach aussen gutachten.org) in /opt/dealpilot/.env
# ein, OHNE dass sie durch einen Chat, ein Log oder die Kommandozeile laufen. Marcel 11.12.2026: „ja für das
# eintragen bitte vorbereiten für prod“.
#
# Aufruf vom eigenen Rechner (die drei Zeilen stehen in einer Textdatei, danach die Datei loeschen):
#   ssh root@157.90.117.167 "bash /root/evalion-zugang-setzen.sh" < evalion-prod.txt
# Inhalt der Datei, genau diese drei Zeilen:
#   EVALION_BASE_URL=https://partner-api.evalion.net
#   EVALION_KEY_ID=<Kennung von Evalion>
#   EVALION_SECRET=<Secret von Evalion>
#
# Prueft: alle drei da, https, auf Prod kein staging/test/sandbox im Host, Secret mindestens 32 Zeichen.
# Sichert .env nach /root/backups/, ersetzt vorhandene EVALION_BASE_URL/KEY_ID/SECRET, baut den Container neu
# (--force-recreate, die .env wird nur beim Erzeugen gelesen) und zeigt nur Host, Key-ID und Laenge des Secrets.
set -euo pipefail
ENV=/opt/dealpilot/.env
cd /opt/dealpilot

url=""; kid=""; sec=""
while IFS= read -r z || [ -n "$z" ]; do
  z="${z%$'\r'}"
  case "$z" in
    EVALION_BASE_URL=*) url="${z#EVALION_BASE_URL=}" ;;
    EVALION_KEY_ID=*)   kid="${z#EVALION_KEY_ID=}" ;;
    EVALION_SECRET=*)   sec="${z#EVALION_SECRET=}" ;;
    ''|'#'*) ;;
    *) echo "ABBRUCH: unbekannte Zeile (nur EVALION_BASE_URL, EVALION_KEY_ID, EVALION_SECRET)"; exit 2 ;;
  esac
done

[ -n "$url" ] && [ -n "$kid" ] && [ -n "$sec" ] || { echo "ABBRUCH: es fehlen Zeilen (BASE_URL, KEY_ID und SECRET noetig)"; exit 2; }
case "$url" in https://*) ;; *) echo "ABBRUCH: BASE_URL muss mit https:// beginnen"; exit 2 ;; esac
host="$(printf '%s' "$url" | sed -E 's#^https://([^/:]+).*#\1#')"
# Marcel 11.12.2026: „bitte trag dort erst die test key id und secret ein ... test reicht, weil ich ja eh selber einreiche“.
# Die Test-Adresse auf Prod nur mit ERLAUBE_TEST=1 beim Aufruf, sonst Abbruch.
if [ "$(hostname -I 2>/dev/null | grep -c '157.90.117.167' || true)" != "0" ] && printf '%s' "$host" | grep -qiE 'staging|test|sandbox'; then
  if [ "${ERLAUBE_TEST:-0}" = "1" ]; then echo "HINWEIS: Prod nutzt die TESTUMGEBUNG des Partners ($host), ausdruecklich erlaubt"
  else echo "ABBRUCH: auf Prod keine Test-Adresse des Partners ($host), ausser mit ERLAUBE_TEST=1"; exit 2; fi
fi
[ "${#sec}" -ge 32 ] || { echo "ABBRUCH: Secret kuerzer als 32 Zeichen, bitte Zeile pruefen"; exit 2; }
case "$sec" in *' '*|*'"'*|*"'"*) echo "ABBRUCH: Secret enthaelt Leerzeichen oder Anfuehrungszeichen, bitte pruefen"; exit 2 ;; esac
case "$sec" in *'$'*) echo "ABBRUCH: Secret enthaelt \$, das muss in .env als \$\$ stehen, bitte melden"; exit 2 ;; esac

mkdir -p /root/backups
cp "$ENV" "/root/backups/env-vor-evalion-zugang-$(date +%Y%m%d-%H%M%S)"
tmp="$(mktemp)"
grep -vE '^EVALION_(BASE_URL|KEY_ID|SECRET)=' "$ENV" > "$tmp" || true
{
  cat "$tmp"
  printf '\n# Gutachterpartner (Evalion), eingetragen %s mit tools/evalion-zugang-setzen.sh\n' "$(date +%Y-%m-%d)"
  printf 'EVALION_BASE_URL=%s\nEVALION_KEY_ID=%s\nEVALION_SECRET=%s\n' "$url" "$kid" "$sec"
} > "$ENV"
rm -f "$tmp"
chmod 600 "$ENV" 2>/dev/null || true

docker compose -f docker-compose.prod.yml up -d --force-recreate backend >/dev/null 2>&1
for i in $(seq 1 60); do
  s="$(docker inspect -f '{{.State.Health.Status}}' dealpilot-backend 2>/dev/null || echo fehlt)"
  [ "$s" = "healthy" ] && break
  sleep 2
done
echo "Eingetragen: Host $host, Key-ID $kid, Secret ${#sec} Zeichen"
echo "Container: $(docker inspect -f '{{.State.Health.Status}}' dealpilot-backend)"
echo "Im Container gesetzt: $(docker exec dealpilot-backend sh -c 'test -n "$EVALION_SECRET" && echo ja || echo nein')"
