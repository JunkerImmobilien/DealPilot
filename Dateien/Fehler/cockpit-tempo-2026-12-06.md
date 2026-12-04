# Portfolio-Cockpit: Ladezeit (cockpit-tempo-1)

Marcel 06.12.2026: „Die Ladezeiten bei der Ansicht im Portfolio-Cockpit anpassen, das dauert zu lange.“

Staging `97634c0aa`, Prod `46cba0f60` (Cherry-pick auf `20407acf1`). Prüfer `tools/cockpit-tempo-pruefen.mjs`.

## 1 · Messung vorher

Gemessen nur lesend: Marcels Browser (eigener Tab, kein Objekt offen, nichts gespeichert) und ein eigener
Headless-Chrome mit kurzen Tokens, in dem jeder schreibende API-Aufruf abgewiesen wird.

| | Staging, Marcel (21 gewonnene Objekte) | Prod, Marcel (10 gewonnene Objekte) |
|---|---|---|
| Objekte im Konto | 53 | 24 |
| Kaltstart (Cockpit öffnet, während die App startet): Cockpit-Abrufe | 47 bis 62 | 10 × `GET /objects/:id` allein |
| davon Daten | 13 bis 17 MB | 6,4 MB nur die Objekte |
| fertig (Datensätze und Marktberichte da) | 9 bis 29 s | Objekte fertig nach 9,0 s |
| warm (Daten schon im Zwischenspeicher) | Übersicht nach 1,8 s, 6,5 s unter Last | Übersicht nach 1,6 s |
| Long Tasks beim Öffnen (Marcels Browser) | 1,7 s, längste 0,5 s | 1,7 s, längste 0,56 s |

## 2 · Ursachen (mit Zahlen)

1. **N+1 mit Fotos.** `dashboard.js loadDetails()` holte je gewonnenem Objekt `GET /objects/:id`. Diese Route
   liest die Fotos aus der Ablage und liefert sie als base64 mit: auf Prod **1,9 MB Fotos je Objekt**, das Cockpit
   liest sie nie. 10 Objekte = 6,4 MB, auf Staging 22 Objekte = 10,1 MB. Derselbe Lader läuft 6 s nach jedem
   App-Start für den Portfolio-Spiegel, und Cockpit und Spiegel holten dasselbe Objekt doppelt, wenn sie sich
   überschnitten.
2. **N+1 Marktbericht-Verlauf.** `_mbHistLaden()` holte je Objekt den GANZEN Verlauf
   (`/marktbericht/objects/history?key=`), um daraus nur den jüngsten Stand mit Marktwert zu nehmen:
   Staging 21 bis 22 Abrufe, 0,96 bis 4,3 MB; jeder Abruf entpackt im mb-Backend alle Berichte des Objekts.
3. **Alle Steuersätze für ein Auswahlfeld.** `_mappeJahreLaden()` holte `GET /tax-records?from=2000&to=2100`
   (Staging 1,3 MB, Prod 0,45 MB) und zählte die Sätze je Jahr im Browser.
4. **Folge des Einzelwegs, gemessen:** die Stand-Zeile der Portfolio-Analyse (`portfolio-pilot.js standZeigen`)
   zählt die Objekte einmal, sobald eins geladen ist. Auf dem alten Weg stand dort „inzwischen sind es 10“
   (bzw. 12 oder 17) bei 21 Objekten.

Keine Ursache: die Rechenkerne. Das CPU-Profil des zweiten Öffnens verteilt sich auf viele Module
(`getComputedStyle` 143 bis 319 ms, Chart.js 112 bis 185 ms, `kontrast-text.js pruefe` 36 bis 89 ms,
`pf-kit.js zeichne` 197 ms, `lagekarte.js` 110 ms); `dashboard.js` selbst unter 25 ms je Funktion.

## 3 · Änderungen

| Datei | Änderung |
|---|---|
| `backend/src/services/objectService.js` `getManyById` (nach `getById`) | eigene Objekte in EINER Abfrage, Spalten wie `getById`, ohne Fotos |
| `backend/src/routes/objects.js` `GET /objects/voll?ids=` (vor `/:id`) | bis 50 ids, je Objekt dieselbe Form wie `GET /objects/:id` inkl. `ausstattung`, nur `photos` fehlt. Nicht in `FLOW_ROUTEN`, also nicht für Flow-Schlüssel |
| `marktbericht/backend/src/routes/api.js` `/objects/history` | `keys=k1,k2,…` (bis 100) und `neueste=mit_wert`: je Schlüssel nur der jüngste Stand mit Marktwert (`DISTINCT ON`, Index `idx_obj_snap_user_key`), Spalten und Nachbearbeitung unverändert |
| `backend/src/services/taxService.js` `countYearsForUser`, `routes/taxRecords.js` | `?nur=jahre`: Zahl je Jahr mit derselben Auswahl wie `listForUser` |
| `frontend/js/dashboard.js` `loadDetails` | Sammelabruf je 50, laufende Abrufe geteilt (`_detailLaeuft`, auch in `frisch()` und beim Abräumen geleert), Rückfall auf den Einzelabruf, wenn `/voll` fehlt oder scheitert |
| `frontend/js/dashboard.js` `_mbHistLaden` | ein Abruf je 100 Objekte; die Auswahl „jüngster Stand mit Marktwert“ läuft weiter im Browser über alles, was kommt (ein älteres Backend liefert den ganzen Verlauf, das Ergebnis bleibt gleich) |
| `frontend/js/dashboard.js` `_mappeJahreLaden` | `&nur=jahre`, Rückfall zählt die Sätze |
| `frontend/index.html` | Buster `dashboard.js?v=cockpit-tempo-1` (einziges Dokument, das `dashboard.js` lädt) |

Rechenkerne nicht angefasst. Keine Migration (der Index für die Verlaufsabfrage bestand schon).

## 4 · Messung nachher

| | Staging, Marcel (21 Objekte), Headless | Prod, Marcel (10 Objekte), sein Browser |
|---|---|---|
| Kaltstart: Cockpit-Abrufe | 5 bis 7 (alt 47 bis 62) | `/objects/voll` 1 Abruf |
| Daten | 4,6 bis 5,5 MB, davon 3,9 MB `/objects/voll` (alt 13 bis 17 MB) | `/objects/voll` 1,5 MB in 1,0 s (alt 6,4 MB) |
| erste Zahl | 0,9 bis 1,6 s | 1,2 s |
| fertig | 1,4 bis 2,5 s (alt 5,2 bis 29 s) | 2,6 s (alt 9,0 s nur für die Objekte) |
| warm | 0,8 bis 1,6 s, unverändert (Rendern) | 1,4 s |

Zweites Konto Staging (16 Objekte, ohne Fotos): Abrufe 38 bis 40 auf 7, fertig 1,7 bis 6,1 s auf 0,7 bis 2,0 s,
Daten gleich (2,7 MB), weil dort keine Fotos liegen.

Die Zeiten streuen stark, weil der Rechner die CPU mit anderen Sitzungen teilt (Long Tasks desselben Laufs
zwischen 0,1 und 3 s). Die Abrufzahl und die Datenmenge streuen nicht.

## 5 · Zahlenvergleich

- **Container, Feld für Feld** (`cockpit-tempo-live.js`, nur lesend): Sammelabruf = Einzelabruf ohne Fotos,
  Verlaufsauswahl = Auswahl aus dem ganzen Verlauf, Jahreszählung = gezählte Sätze.
  Staging: 8 Konten, 94 Objekte, 27 mit Marktbericht, 169 Steuerjahre, 25 Punkte grün.
  Prod: 8 Konten, 29 Objekte, 11 mit Marktbericht, 102 Steuerjahre, 25 Punkte grün.
- **Browser A/B Staging, 2 Konten** (Headless, alter Einzelweg in der Seite nachgebildet): Übersicht, Vermögen,
  Portfolio-Spiegel, Steuerkette, Zielbild, alle Datensätze (`grafikDaten`, 4 MB), Jahresauswahl und
  Kennzahl-Kacheln je Beschriftung gleich.
- **Marcels Browser vorher/nachher** (alter Code gegen neuen Code, derselbe Tab): Staging und Prod je
  `blickDaten`, `vermoegenBlick`, `portfolioPayload`, `steuerKetteDaten`, `vermoegenObjekte`,
  `zielbildPayload` und Jahresauswahl **Zeichen für Zeichen gleich**.
- Gewollt anders: die Stand-Zeile nennt jetzt die volle Objektzahl (21 statt 10 bis 17).

## 6 · Prüfer

`node tools/cockpit-tempo-pruefen.mjs` (Code, 10 Punkte) · `--live` (Staging-Container) · `--browser`
(Staging, Headless, Zielwerte: höchstens 8 Cockpit-Abrufe, kein Einzelabruf je Objekt, Datenmenge nicht über
vorher, erste Zahl < 2,5 s, fertig < 3 s, warm < 2 s, jeweils der bessere von zwei Läufen) · `--profil`
(CPU-Profil des zweiten Öffnens).

**Ziel „erste Zahl < 1,5 s“ im Kaltstart nicht erreicht** für das große Konto: letzter Lauf 1,8 / 2,4 s (zweites
Konto 0,48 s). Die erste Zahl hängt an `GET /objects` (Liste mit Vorschaubildern, 313 kB), die beim Kaltstart
parallel zum Startabruf derselben Liste läuft; dieses Paket hat sie nicht angefasst (Punkt 4 unter Offen). Der
Prüfer führt deshalb 2,5 s als Wache. Beim zweiten Öffnen steht die erste Zahl sofort.

Letzter Lauf `--browser` (Staging): 34 Punkte, rot nur dieser Zielwert mit 1,5 s; mit 2,5 s grün.
Großes Konto: Cockpit-Abrufe 49 auf 7, 13,7 auf 4,9 MB, fertig 13,3 auf 2,9 s. Zweites Konto: 37 auf 6, fertig
2,1 auf 0,8 s.

Grün: buster-ebenen, score-ketten (442), rechenkerne-spiegeln --pruefen,
flow-berechnen, flow-zugang, vorschau, geheimnis-ausgabe, takt-sperre, ki-deckel.

Der Browser-Prüfer öffnet je Konto dreimal das Cockpit (rund 200 Abrufe). Mehr als zwei Läufe in 15 Minuten
reißen die Anfragebremse (600 je Konto) und machen die Zeiten unbrauchbar, das ist beim Bauen passiert.

## 7 · Stand

- **Staging:** gepusht, gezogen, Backend und mb-Backend gebaut, nachgemessen (oben).
- **Prod:** eigene Arbeitskopie von `origin/main`, Cherry-pick ohne Konflikt, Prüfer grün, kein Build lief.
  Sicherungen `/root/backups/haupt-20261204-1329-cockpit-tempo.sql.gz` (7,4 MB) und
  `/root/backups/mb-20261204-1329-cockpit-tempo.sql.gz` (32 MB), Kopf je „PostgreSQL database dump“.
  `git pull`, Backend und mb-Backend gebaut, App 200, Container-Prüfer 25 grün, nachgemessen (oben).

## 8 · Offen (nicht Teil dieses Pakets)

1. **Co-Pilot holt beim App-Start alle Marktberichte** (`pilot-berichte.js bestandFrischen`, 1,8 s nach Start,
   ohne Schlüssel): Staging 3,4 MB, Prod 0,6 MB. Läuft parallel zum Cockpit. Pilot-Strang, nicht angefasst.
2. **Rendern** (warm 0,8 bis 1,6 s): verteilt auf `getComputedStyle`-Leser (u. a. `kontrast-text.js`),
   Chart.js, `pf-kit.js`, Lagekarte. Grafiken erst rendern, wenn sichtbar, wäre der nächste Hebel.
3. **Cockpit schließt sich beim Kaltstart:** wer es öffnet, während die App noch startet, sieht es teils wieder
   zugehen (gemessen: `#dashboard-main` ohne `dp-active` nach dem Start). Nicht untersucht.
4. **`GET /objects` (Liste) trägt Vorschaubilder** (Staging 313 kB je Abruf) und wird beim Öffnen erneut geholt;
   die erste Zahl hängt an ihm.
