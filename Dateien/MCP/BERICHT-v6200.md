# v6200 · Marktbericht in Claude als Ansicht wie das Profi-PDF (mit und ohne Objekt)

Stand 04.12.2026. Staging `8376e10e8` (v6200), `ac4cc28c9` (v6200a), `08ea6543e` (v6200b), `c4c1bae1e` (v6200c).
Prod per Cherry-pick auf `b8c7b1420`: `98258ae17`, `38954e379`, `0ba373c68`, `9aa0fc20a`.

Marcel 06.12.2026: „Kann der Marktbericht auch visualisiert werden im MCP, dass er so dargestellt wird wie das PDF, nur in Claude?“
Vorher sagte Claude bei einem Bericht ohne Objekt, er lasse sich nicht als Ansicht einblenden, und gab nur den PDF-Link.

## 1 · Gemeinsame Datenquelle (Beleg: PDF unverändert)

Gemessen: der Connector (`backend/src/services/mcp/marktbericht.js`) führte eine „wörtlich übertragene“ Fassung von `verfahren()` und
`ergName` des PDFs. Sie war schon auseinandergelaufen: „amtlich, Stufe“ statt „amtlich · Stufe“, eine Mietzeile „Vergleichsmiete“, die das
PDF nicht hat, andere Quellenzeilen (Stichtag nicht als Datum, „. “ statt „ — “).

- **Neu `frontend/js/marktbericht-profi-daten.js`** (`window.DpProfiDaten`): die Aufbereitung des Profi-PDFs, aus `marktbericht-profi.js`
  herausgelöst, nicht umgeschrieben: `verfahren`, `ergebnis` (bb6/bb6b, Erbbaurecht), `kacheln` (Deckblatt inkl. „Stützend“), `spanne`,
  `balken`, `fuehrendKasten`, `mieten`, `mietband`, `ergZusatz` (Score der App kommt als Parameter), `objekt`, `lage`, `markt` (Quartile,
  Entwicklung, Verläufe, Vergleichsangebote), `rechenwege` (Boden-, Sach-, Vergleichs-, Ertragswert, Erbbaurecht mit Fundstellen),
  `quellen` (Karten und Zonen als Parameter), `einschaetzung`, `ausfuehrlich`, `satz`, und `bericht()` für alles. Kein DOM, kein
  localStorage, keine Einstellung.
- `marktbericht-profi.js` zeichnet nur noch (`PD.bericht()` am Anfang von `html()`), geladen nach dem Datenmodul (`index.html`, Buster v6200).
- Backend: Spiegelung wie die Rechenkerne (`tools/rechenkerne-spiegeln.mjs`, `services/rechenkerne.js profiDaten()`). Der Connector ruft
  dieselbe Funktion, seine Kopie von `verfahren()`/`ergebnis()` ist weg.

**Byte-Vergleich des PDF-HTML vorher/nachher** (`DpProfi._html` im vm-Fenster wie im Browser, alte Datei aus git gegen neue):
sechs Staging-Berichte (546 Gewerbe Stufe 2, 598 und 628 Wohnung, 633 EFH im Erbbaurecht mit IRW, 693 MFH, 695 Stufe 1 ohne Objekt), je
ohne und mit Karten, Bodenrichtwertzonen, Fotos und Objektdaten: **12 von 12 Byte für Byte gleich**, auf staging und auf main.
Beispiel SHA-256: 633 `23c80d5c…14961e6`, 693 `e6f0fd40…efa708`, vorher wie nachher. Der PDF-Dienst druckt auf Staging (633: 1,6 MB,
„Verkehrswert im Erbbaurecht 404.487“) und Prod (Bericht 81: 11 Seiten) weiter.

## 2 · Die Ansicht `ui://dealpilot/marktbericht-v6200.html` (`backend/src/services/mcp/ui/marktbericht.html`)

Aufbau und Optik des PDFs, gezeichnet aus `structuredContent.profi`:
Deckblatt (Obsidian mit Marktbericht und Ort, Titelbild über `_meta`, Adresse, Objektzeile, Kennzahl-Karten mit Goldkante: Verkehrswert
bzw. Wertindikation/Marktpreisindikation, **Stützend** mit Abweichung, Kaufpreis, Bodenrichtwert, Erbbaurecht), Stichtag, Grundlage,
Berichtsnummer, Knöpfe **PDF öffnen** (ruft `pdf_erstellen`, öffnet den Download-Link) und **In DealPilot öffnen**, Inhaltsverzeichnis ·
01 Ergebnis (führendes Verfahren mit Grund und Satz zum stützenden, Aussagekraft, Score der App, Angaben zum Prüfen, Wertspanne als Band,
Verfahrensbalken, Einschätzung) · 02 Objekt (Energieskala, Mieten, **Mietband** als SVG mit Ist und angesetzter Miete) · 03 Lage
(Teilnoten, In der Nähe, Region, Zensus) · 04 Markt (Quartile, Entwicklung, Kennzahlen, **Verläufe als SVG**, Bewertung, Vergleichsangebote)
· 05 Rechenwege aufklappbar · 06 Ausführliche Einschätzung (KI-Text wie gespeichert, aufklappbar) · 07 Quellen und Grundlagen.

Hell und dunkel, Breite nach der Ansicht (Container-Stufen 760/620/440 px), Tabellen in eigenem Scroller, SVG-Farben nur über Klassen,
keine externen Ressourcen, CSP wie die übrigen Ansichten. Nicht im Bericht: Karten, Zonen und weitere Fotos (holt nur das PDF beim Drucken),
die Ansicht sagt das. Alter KI-Text mit drittem Verfahren bleibt wie gespeichert.

## 3 · Werkzeuge

| Werkzeug | Neu |
|---|---|
| `marktbericht_anzeigen` | eigene Ansicht; `id` nicht mehr Pflicht: **ohne Objekt nur `report_id`**, geprüft gegen die Liste des eigenen Kontos (fremd/unbekannt abgewiesen, `/reports/one` bindet den Nutzer zusätzlich). Hängt der Bericht an einem Objekt des Kontos, wird es erkannt. `profi`, `so_sagen` (Ergebnis, führend, stützend, Spanne) |
| `marktberichte_liste` (neu) | alle Berichte des Kontos, mit und ohne Objekt, neueste zuerst; in der Ansicht öffnet ein Tipp den Bericht |
| `pdf_erstellen` art marktbericht | ohne Objekt mit `report_id` (nur eigener Bericht) |
| `marktpreis_ohne_objekt_abrufen` | im Connector Hinweis und Feld `ansicht`: danach `marktbericht_anzeigen` mit der `report_id` |

Antwort auf Marcels Frage: Die Marktpreisindikation selbst blendet keine Ansicht ein (sie ist ein kostenpflichtiger Abruf im Bot-Modul),
Claude bekommt aber die `report_id` und den Auftrag, sie sofort mit `marktbericht_anzeigen` zu zeigen. Den Satz „geht nicht“ gibt es nicht mehr.
Alias: der Stamm `marktbericht` steht in `resources/list`, ältere Namen (`marktbericht-v61xx`) liefern die neue Fassung. Werkzeuglisten mit
der alten Adresse `auswertung-v6190` für `marktbericht_anzeigen` zeigen weiter die bisherige Karte (Felder bleiben erhalten).
`SERVER_VERSION` 6200.

## 4 · Hub 0.45.0 (Zusatz des Koordinators)

- Pilot-Wissensbasis, Rubrik „Aufgaben und Termine“, nur mit Hub: `hub_protokoll` (Diktat „Schreib ein Protokoll zur Besichtigung eben …“)
  und `hub_aufnahme` (Aufnahme hochladen, Kosten „wenige Cent je Stunde Aufnahme“, Audiodatei wird gelöscht). Dazu Einträge
  `marktbericht_ansicht` (neu formuliert) und `marktbericht_ohne_objekt`. `claude-pilot-wissen.js` neu erzeugt, Buster v6200.
- **Befund:** in Stufe `MCP_SCHWAERZEN=dokumente` kam das Transkript von `hub_aufnahme_text` im Klartext an (Hub-Werkzeuge werden dort nur
  bei Datei-Namen pseudonymisiert). Behoben: `mcpSchwaerzen.HUB_DOKUMENT` um `aufnahme|protokoll|transkript`. Stufe `alles` (Vorgabe) war
  schon richtig. Rücktausch bei `hub_protokoll_anlegen` (text, zusammenfassung, teilnehmer) läuft über denselben Weg wie Mail-Entwürfe,
  mit `aufnahme_id` holt der Hub den Klartext selbst. Grenze wie immer: Namen ohne Signal im Transkript bleiben stehen.
- `Dateien/MCP/FUNKTIONSMATRIX.md` nachgetragen.

## 5 · Prüfer

| Prüfer | Ergebnis |
|---|---|
| `mcp-visuell-pruefen` | 175 grün (staging und main); neu **A5** (17 Punkte: Ansicht, ohne Objekt, Liste, PDF ohne Objekt, Kernzahlen == PDF-HTML, Gegenprobe), **K2** (33: Sandbox-Rahmen mit CSP, 1280/800/700/600/390 hell und dunkel, mit/ohne Objekt und Liste, kein Überlauf auch mit aufgeklappten Rechenwegen, Zahlen im DOM == PDF-HTML, drei Gegenproben), `--live` Staging 147 grün |
| **S** `--staging-berichte` (nur gelesen) | EFH 633 (Verkehrswert im Erbbaurecht 404.487 €, stützend Vergleichswert 423.925 €, +0,2 %), ETW 628 (Marktpreisindikation 138.000 €, stützend Ertragswert 150.000 €, +8,7 %), MFH 693 (vorläufiger Ertragswert 985.000 €, kein stützendes), ohne Objekt 695: echtes `marktbericht_anzeigen` im Container == PDF-HTML |
| `mcp-postfach-pruefen` | 102 (neu D2, Nachbau-Hub 0.45.0; Gegenprobe ohne die Änderung: Klartext in Stufe dokumente, ROT) |
| `mcp-pruefen` 162, `mcp-werkzeuge` 83, `claude-pilot` 51, `ki-text-zahlen` 75/75, `wertermittlung` RC 0, `buster-ebenen` sauber, `mcp-tagesplan` 150, `mcp-bestaetigung` 73, `mcp-schwaerzen` 69, `score-ketten` 442, `rechenkerne-spiegeln --pruefen` 18 Kerne, `kartenvermerk` 33 | grün |

`kartenvermerk-pruefen` angepasst: die Quellenzeile „Kartengrundlage“ steht jetzt im Datenmodul.
Bilder (nicht committet): `Dateien/MCP/v6200/marktbericht-{mit,ohne,liste}-<breite>[-dunkel].png` (erfundene Daten) und `echt-*.png`
(Staging-Berichte 633 und 695, enthalten echte Anschriften, nur lokal).

## 6 · Stand

- **Staging:** gepusht, `git pull`, Backend gebaut, im Container: Ansicht 41 kB, CSP `connectDomains` = Staging, Alias, `SERVER_VERSION` 6200.
  PDF-Dienst nicht neu gebaut (sein Code ist unverändert, er lädt die App und damit das neue Frontend), Druck nachgemessen.
- **Prod:** eigene Arbeitskopie von `origin/main` (`b8c7b1420`, enthält `a44dfb21e` biz-1, beides war schon auf dem Server), Cherry-pick
  (Konflikte nur Buster `claude-pilot-wissen.js` und `SERVER_VERSION`), Prüfer grün, Byte-Vergleich auch auf main 12/12. Kein Build lief.
  Sicherungen angesehen: `/root/backups/haupt-20261204-1244-v6200.sql.gz` (7,4 MB), `/root/backups/mb-20261204-1244-v6200.sql.gz` (32 MB),
  Kopf je „PostgreSQL database dump“. `git pull`, Backend gebaut, healthy, `/mcp` ohne Token 401, Ansicht und Alias im Container,
  `marktbericht_anzeigen` und `marktberichte_liste` mit `marktbericht-v6200`, `marktbericht-profi-daten.js?v=v6200` liefert 200, Profi-PDF gedruckt.

## 7 · Offen

1. Abnahme in Claude Desktop (neuer Chat bzw. Connector neu laden, damit die neue Werkzeugliste kommt).
2. Die Ansicht trägt keine Karten: dafür müsste der Bericht die Kartenbilder speichern oder der Connector sie als `data:` holen (Kosten des
   Kartendienstes, eigenes Paket).
3. `datum()` der Aufbereitung nutzt die Zeitzone des Prozesses; ein Erstellungszeitpunkt kurz vor Mitternacht UTC kann im Container einen
   Tag früher zeigen als im Browser (betrifft nur das Erstellt-Datum, nicht den Stichtag).
