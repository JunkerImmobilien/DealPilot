# Portfolio-Cockpit: „Ansicht anpassen“ (cockpit-tempo-2)

Marcel 05.12.2026: „Ich meine unter ‚Ansicht anpassen‘ im Portfolio-Cockpit, das ist langsam und dauert lange.“

Gemeint ist der Arbeitsbereich `frontend/js/pf-werkstatt.js` (Fenster „Ansicht anpassen“, geöffnet über
`grafiken-portfolio.js` `ansichtOeffnen()` → `DpPfWerkstatt.oeffnen(GP_API)`), nicht das Laden des Cockpits (cockpit-tempo-1).

Staging `2b168b008`, Prod `7004fedbe` (Cherry-pick ct2-1 bis ct2-6 auf `1771c91f0`). Prüfer `tools/cockpit-tempo-pruefen.mjs --ansicht`.

## 1 · Messung vorher

Nur lesend. Staging: eigener Headless-Chrome, kurzes Token für Marcels Konto, jeder schreibende Abruf im Browser
abgewiesen. Prod: Marcels Browser, eigener Tab, `fetch`/XHR für alles außer GET im Tab gesperrt, `dp_gp_ansicht` vorher
gemerkt und danach zurückgesetzt. Am Server stand danach unverändert `wert: null, updated_at: null`.

| | Staging (Headless, 1440 px, 2 Läufe) | Prod (Marcels Browser, 2400 px) |
|---|---|---|
| Fenster steht | 0,52 bis 0,57 s | 1,5 s |
| bedienbar (danach wartet kein Klick mehr als 100 ms) | 11,6 bis 12,7 s | 31,3 s |
| Long Tasks beim Öffnen | 10,7 bis 11,8 s, Eingabe wartet bis 1,1 s | 30,7 s, Eingabe wartet bis 1,1 s |
| Baustein hinzu / Breite / verschieben / weg | 8,0 bis 9,6 s **je Klick** | 16,8 bis 21,4 s je Klick |
| Kennzahl hinzu / weg | 8,1 bis 9,4 s | 16,8 bis 22,7 s |
| Vorlage / Rückgängig / Zurücksetzen | 8,1 bis 9,5 s | 20,8 bis 23,4 s |
| Handy / Bildschirm | 0,4 bis 0,8 s, Eingabe wartet bis 1,1 s | 0,0 s Klick, danach 1,4 bis 1,8 s Long Tasks |
| große Vorschau (Überfahren) | 0,24 bis 0,28 s | 0,9 s |
| Speichern | einmal je Änderung, entprellt 500 ms (in Ordnung) | dito |
| Fenster beim Öffnen | 15.180 Knoten, 49 Vorschaubilder, 73 Palette-Einträge | 11.356 Knoten, 50 Bilder |

Gespeichert und neu geladen wurde also nichts Unnötiges, und keine Chart.js-Grafik wurde neu angelegt (Zähler 0).
Die Zeit lag vollständig im Fenster selbst.

## 2 · Ursachen (mit Zahlen)

CPU-Profil Staging (`--profil`, Selbstzeit über einen Lauf):

1. **Ein erzwungenes Layout je Vorschaubild.** `pf-werkstatt.js` `skalierenIn()` (alte Zeile 371) las je Bild
   `clientWidth`, schrieb Breite und `transform`, las `scrollHeight` und schrieb die Höhe, Bild für Bild. Jedes Lesen
   nach einem Schreiben erzwang ein Layout der ganzen Seite (Cockpit + 15.000 Knoten Fenster). **116 s Selbstzeit**
   in dieser einen Funktion (unter dem Profiler), mit Abstand der größte Posten.
2. **Jeder Klick baute das ganze Fenster neu.** `zeichnen()` (alte Zeile 336) setzte `innerHTML` von Vorlagenleiste
   (9 Bilder mit je Score-Kopf und 5 Bausteinen), Palette (73 Einträge), Score-Kopf und Raster neu und rief danach
   `skalieren()` über alle 49 Bilder, also Ursache 1 bei jedem Klick: 8 bis 9,6 s je Klick.
3. **Öffnen lud alle 49 Bilder** (`ladeSchritt`, Rückfall `_warte[0]`), auch die unsichtbaren unten in der Palette,
   je Bild ein Layout. Dazu `appBreite()` mit `offsetWidth` je Bild.
4. **`dp-band-fix.js fixOne`** misst bei JEDER DOM-Änderung im Dokument (Beobachter auf `body`, je Änderung ein
   `requestAnimationFrame`) das Markenband des Fensters und schreibt 20 Inline-Eigenschaften neu, auch wenn sie gleich
   sind: **5,4 s** erzwungene Layouts über einen Prüflauf, nachdem 1 bis 3 behoben waren.
5. **Cockpit-Nachzeichnen je Fensteränderung.** Der Beobachter in `grafiken-portfolio.js start()` stieß bei jeder
   Änderung im Fenster `lauf()` an; Vorlage, Rückgängig und Zurücksetzen (`speichern(true)` → `kzGeaendert()`) zeichneten
   das Cockpit hinter dem Fenster zusätzlich im Klick neu (0,7 bis 1,2 s nach ct2-3).

Keine Ursache: die Rechenkerne, Chart.js (0 neue Grafiken), das Speichern (einmal je Änderung, entprellt).

## 3 · Änderungen

| Datei | Änderung |
|---|---|
| `frontend/js/pf-werkstatt.js` `skalierenIn` | erst alle Maße lesen, dann schreiben; Höhe in voller Breite einmal (`data-nh`), geschrieben nur bei geänderter Kastenbreite (`data-bw`); verborgene Kästen später |
| `pf-werkstatt.js` `zeichnen` | Vorlagenleiste und Score-Kopf nur beim Öffnen, danach nur Markierung `an`/`aria-pressed`; Palette (`paletteAbgleich`) und Raster über `abgleich()` nach Schlüssel und Signatur: Unverändertes bleibt stehen, nur Geändertes wird gebaut, die Bilder des alten Knotens werden umgehängt; neue Bilder im nächsten Frame skaliert |
| `pf-werkstatt.js` `_ablage` | Bilder entfernter Bausteine werden aufgehoben (Rückgängig, Vorlagenwechsel lesen sie nicht neu ein) |
| `pf-werkstatt.js` `ladeSchritt`/`naechster` | nur sichtbare Bilder laden (große Vorschau, Arbeitsbereich, Palette, Vorlagenleiste), der Rest beim Blättern, Schublade, Gerätewechsel |
| `pf-werkstatt.js` sonst | `appBreite()` einmal je Öffnen; `#dp-pw .pw-mini{contain:strict}`; Messfläche `#pw-off` mit `contain:layout paint style` |
| `frontend/js/grafiken-portfolio.js` | Beobachter übergeht `#dp-pw`/`#pw-off` und deren Ein- und Aushängen (`nurWerkstatt`); `GP_API.speichern` speichert sofort, wendet im Cockpit an und zeichnet entprellt nach; `GP_API.offen(true/false)`: solange das Fenster offen ist, wird im verdeckten Cockpit erst beim Schließen einmal angewandt und nachgezeichnet. Ein Arbeitsbereich ohne `offen()` wendet wie bisher sofort an |
| `frontend/js/dp-band-fix.js` | ein Durchgang je Frame statt je Änderung, nichts schreiben, wenn Mitte und Wert gleich sind, kein Durchgang ohne `.dp-modal-topband` |
| `frontend/index.html` | Buster `pf-werkstatt.js?v=cockpit-tempo-2d`, `grafiken-portfolio.js?v=cockpit-tempo-2c`, `dp-band-fix.js?v=cockpit-tempo-2` (einziges Dokument, das sie lädt) |

Rechenkerne nicht angefasst. Seitenleiste „Als Liste“ (`ansichtOeffnenLeiste`) unverändert.

## 4 · Messung nachher

| | Staging (Headless, Läufe ohne fremde Last) | Staging unter Last (Gegenprobe im selben Lauf) | Prod (Marcels Browser) |
|---|---|---|---|
| Fenster steht | 0,31 bis 0,35 s | 0,49 bis 0,69 s | 1,1 s |
| bedienbar | 4,1 bis 4,3 s | 5,8 bis 7,1 s (alt im selben Lauf 22,2 s) | 10,3 s (vorher 31,3) |
| Eingabe wartet beim Öffnen höchstens | 0,28 s | 0,46 s | 0,57 s (vorher 1,07) |
| Baustein hinzu / Breite / verschieben / weg | 0,08 bis 0,27 s | 0,13 bis 0,42 s (alt 14,5 bis 15,4 s) | 0,25 bis 0,42 s (vorher 16,8 bis 21,4) |
| Kennzahl hinzu / weg | 0,13 bis 0,14 s | 0,18 bis 0,25 s | 0,25 bis 0,26 s (vorher 16,8 bis 22,7) |
| Vorlage / Rückgängig / Zurücksetzen | 0,14 bis 0,22 s Klick | 0,19 bis 0,33 s | 0,15 bis 0,49 s (vorher 20,8 bis 23,4) |
| Handy / Bildschirm | 0,00 s | 0,00 s | 0,00 s |
| Speichern | einmal je Änderung, nie beim Ansehen | dito | dito |

Die Zeiten streuen stark, weil der Rechner die CPU mit anderen Sitzungen teilt (dasselbe Öffnen 4,1 bis 12 s je nach
Last). Darum misst der Prüfer die Gegenprobe im selben Tab und Lauf.

**Bleibt (gemessen, nicht behoben):** Nach Vorlage oder Rückgängig zeichnet das Fenster Bilder für Bausteine, die es
noch nicht gezeichnet hatte, einzeln nach: einzelne Long Tasks bis 0,7 bis 1,0 s (`pf-kit.js zeichne`, außerhalb des
Fensters gezeichnet). Beim Öffnen sind es 32 sichtbare Bilder, davon 17 außerhalb gezeichnet, deshalb „bedienbar“ erst
nach 4 bis 10 s; das Fenster ist in der Zeit bedienbar, ein Klick wartet höchstens 0,3 bis 0,6 s. Nächster Hebel wäre,
die Vorlagenbilder (je 5 Bausteine, 112 px breit) aus dem echten Cockpit zu verkleinern statt jeden Baustein zu zeichnen,
oder `pf-kit` in Teilschritten zu zeichnen.

## 5 · Gleichheit

- **Ansicht-Stand nach jeder Aktion** (an, Reihenfolge, Gruppe, Breiten, Kennzahlen, Vorlage) Zeichen für Zeichen wie
  mit dem alten Code: Basis aus dem Lauf vorher (`--basis-schreiben`), **15/15 gleich** in jedem Lauf danach.
- **Cockpit nach dem Schließen** passt je Modul zum Stand (sichtbar, `order`, `gp-halb`): grün auf Staging und Prod.
- **Speichern**: höchstens ein PUT je Änderung, keiner beim Ansehen (Vorschau, Blättern, Handy/Bildschirm, Fertig).

## 6 · Prüfer

`node tools/cockpit-tempo-pruefen.mjs` Teil A2 (6 Code-Punkte, Gegenprobe am Stand `55e2db321`: alle 6 rot) und
`--ansicht [--gegenprobe] [--profil] [--laeufe=2]` Teil D (Seitenskript `tools/cockpit-tempo-ansicht-seite.js`,
Headless Staging, Schreiben abgewiesen). Zielwerte (`ZIEL_ANSICHT`, besserer von zwei Läufen): Fenster < 1,5 s,
bedienbar < 8 s, Eingabe wartet < 0,8 s, sichtbare Bilder < 9 s, Klick < 0,7 s (Vorlage, Rückgängig, Zurücksetzen < 1 s),
längste Blockade < 1,5 s. Die Grenzen liegen zwischen nachher unter Last und vorher, damit der alte Zustand sicher rot
ist. `--gegenprobe` lädt den alten Arbeitsbereich in denselben Tab und muss die Klick-Ziele reißen.

Letzter Lauf `--ansicht --gegenprobe` (Staging): **44 Punkte, 0 rot**, 37 schreibende Aufrufe abgewiesen.
Grün außerdem: `buster-ebenen`, `score-ketten` (442), `vorschau-pruefen` (Gegenprobe 19/19).

Ein Lauf `--ansicht` öffnet das Cockpit (rund 100 Abrufe) und dauert 3 bis 5 Minuten. Nicht öfter als zweimal in
15 Minuten (Anfragebremse 600 je Konto).

## 7 · Stand

- **Staging:** ct2-1 bis ct2-6 gepusht und gezogen (nur Frontend, kein Build), nachgemessen (oben).
- **Prod:** eigene Arbeitskopie von `origin/main` (`1771c91f0`), Cherry-pick ohne Konflikt, Dateien gleich wie Staging,
  Prüfer grün. Kein Rollout lief. Sicherung `/root/backups/haupt-20261205-0752-cockpit-tempo-2.sql.gz` (7,5 MB,
  Kopf „PostgreSQL database dump“). Push auf `main` (`7004fedbe`), `git pull` auf Prod, `pf-werkstatt.js` 200,
  in Marcels Browser nachgemessen (oben).

## 8 · Offen

1. Erstes Zeichnen eines Bausteinbildes (`pf-kit.js zeichne`) bleibt bis ~1 s am Stück (siehe 4).
2. `calc.js _updateWfTop` setzt bei jeder Klassenänderung am `body` zwei Variablen an `<html>`, auch wenn sie gleich
   bleiben (1 s im Profil); calc.js nicht angefasst.
3. Die App versucht beim Ändern der Ansicht `PUT /portfolio-spiegel` (im Messtab abgewiesen); nicht Teil dieses Pakets.
