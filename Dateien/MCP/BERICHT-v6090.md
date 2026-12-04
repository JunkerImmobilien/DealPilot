# v6090 · Quick-Check im Connector mit der kompletten Auswertung der App

Stand 04.12.2026. Code-Commit `4785da9c9` (Staging: `git pull --ff-only`, Backend neu gebaut). **Prod nicht angefasst**, das bündelt der Hauptchat.

Marcel 04.12.2026: „Mir fehlt im MCP, wenn wir einen Quick-Check machen, die komplette Auswertung, wie wir sie im Quick-Check haben … die gesamte
hundertprozentige Visualisierung.“ Nachtrag zur Ansicht: zu schmal, „Annahmen ändern“ wird nicht richtig angezeigt, mehr Annahmen änderbar,
Cashflow im Jahr und Teilscores vergrößerbar, die „Absage“ (das Urteil) klar am Ende.

## 1 · Messung in der App (Staging, eigener Tab, nichts gespeichert, Tab geschlossen)

Vier Fälle im Quick-Check (Marcels Konto, Einstellungen unverändert: Lageklassen 3,75 / 5 / 7 %, eigene Score-Gewichte 20/22/14/14/30,
Leerstand 2 %, Makler 3,57 %, Notar und Grundbuch nach GNotKG, Zins nach Beleihung):

| Bild | Fall | Score | Urteil |
|---|---|---|---|
| `Dateien/MCP/v6090/app-1-etw-zustand-normal.jpg` | ETW Bielefeld 65 m², 180.000 €, 650 €, Zustand mittel | 22 Kritisch | Finger weg. Weitersuchen |
| `app-2-etw-ohne-zustand.jpg` | dieselbe ETW, 140.000 €, ohne Zustand | 30 Kritisch | Objekt passt. Finanzierung prüfen |
| `app-3-mfh-zustand-gut.jpg` | MFH Herford 420 m², 6 WE, 690.000 €, 3.600 €, Zustand gut | 36 Schwach | Objekt passt. Finanzierung prüfen |
| `app-4-mfh-mietpotenzial.jpg` | dasselbe MFH, 420.000 €, 2.400 € (Mietpotenzial) | 50 Solide | Kauf möglich. Verhandeln nötig |

Der sichtbare Text der Bewertungskarte (`#qcb-host`), die Eingaben, die Mietspiegelwerte der Anfrage und der Gemeindeschlüssel sind eingefroren in
`tools/mcp-quickcheck/app-referenz.json` (Mietspiegel nur die EINEN Werte der Anfrage, keine Tabelle).

**Welche Funktion welchen Block erzeugt hat, und was nur im Browser lief (bis v6089):**

| Block | Funktion bis v6089 | lief nur im Browser |
|---|---|---|
| Score, Teilscores, Grenze | `_dpPilotScore` (inline) → `DpQcScore.rechne` → `DealKpis.compute`, `DealScore.computeFromKpis` | die Abbildung `_dpPilotScore` (inline) |
| Kaufnebenkosten | `_qcKnkPct` (inline, GrESt nach PLZ, GNotKG, Einstellungen) | ja |
| Eigenkapital nach Beleihungsknopf | `_ekAuto` (inline) | ja |
| Mietkette (Kappung, Bremse, Vergleichsmiete, Neuvermietung) | `_qcMietpotenzial` (inline) mit `DpMietpotenzial`, Mietspiegel-Route | die Auswahl inline |
| Cashflow-null-Preis | `_qcKpCf0` (inline, Suche über die echte Rechnung) | ja |
| Ersteinschätzung (Überschrift, Rat, Argumente) | `_qcUrteil` (inline, Worte) auf `QcHeuristik.empfehlung` | die Worte inline |
| Dafür / Dagegen | `renderAI` (inline) mit `QcHeuristik.zielUrteil` und Schwellen | ja |
| Prüfsteine, Zielkaufpreis, angesetzte Miete, Mietpotenzial | `_renderBewertungNeu` (inline) mit `QcHeuristik.zielKaufpreisTeile`, `zielKaufpreisZweistufig`, `DpModernisierung.bestimmen` | ja |

## 2 · Gebaut: Spiegel statt zweiter Rechnung

Die Inline-Teile sind **wörtlich** nach `frontend/js/qc-auswertung.js` (`QcAuswertung`, kein DOM) gezogen. Der Quick-Check der App ruft sie jetzt
selbst (`quickcheck-app.html`), das Backend bekommt dieselbe Datei über `tools/rechenkerne-spiegeln.mjs`.

| Funktion in `qc-auswertung.js` | vorher inline | Aufrufer App | Aufrufer Connector |
|---|---|---|---|
| `knkSaetze` | `_qcKnkPct` | `window._qcKnkPct` (sammelt PLZ, Einstellungen, Beleihung, Abwahl) | Grunderwerbsteuer aus `frontend-konstanten.json`, Vorgaben aus `config.js` |
| `ekAuto` | `_ekAuto` | `_ekAuto` | Beleihung (Vorgabe 100 % wie der Knopf) |
| `vglAusMs`, `modPunkte`, `mietspiegelAnfrage`, `mietpotenzial` | `_qcVglAusMs`, `_qcModPunkte`, `_qcMietpotenzial` | `window._qcMietpotenzial` | Mietspiegel-Route `mietspiegelHolen` (nur freie Werte), `kappungsgrenzen.json` |
| `score` | `_dpPilotScore` | `window._dpPilotScore` | mit den Score-Gewichten des Kontos |
| `kpCf0` | `_qcKpCf0` | `window._qcKpCf0` (EK nach Knopf, Zins nach Beleihung) | dieselben Regeln, Zins aus `bauzinsService` |
| `prosCons`, `urteilDaten`, `urteil` | `renderAI`, `_qcUrteil` | `renderAI`, `_qcUrteil` | gleich |
| `bewertung`, `bewertungHtml` | `_renderBewertungNeu` | Karte = `bewertungHtml(bewertung(…))` | Struktur in `structuredContent`, eigene Ansicht |

Nachweis, dass die App unverändert rechnet und zeigt: vor dem Ausrollen im Browser die neue Datei in den alten Quick-Check geladen und das HTML
der Karte verglichen, **Zeichen für Zeichen gleich**, auch mit Marktspanne, Zensus, Makrolage und Restnutzungsdauer. Nach dem Ausrollen die vier
Fälle in der neuen App erneut eingegeben: **alle vier Texte == Messung**.

**Neu gespiegelt** (`backend/src/generated/rechenkerne/`): `qc-auswertung.js`, `qc-score-weg.js`, `mietpotenzial-kern.js`, `schwellen.js`,
`lage-profil.js` und die Daten `kappungsgrenzen.json` (Prüfsumme im Manifest unter `daten`). `frontend-konstanten.json` führt jetzt die
Vorgaben des Investmentprofils (`config.js investmentProfileDefaults`) und die Abschlagsstufen der Angebotsmiete. Einzige Kernänderung:
`qc-score-weg.js` reicht `p.gewichte` an `computeFromKpis` durch (nur im Backend gesetzt, der Browser nimmt weiter die eigenen).

**Connector:** `backend/src/services/mcp/quickcheck.js` (`quickcheck_auswertung`, eigene Ansicht `ui://dealpilot/quickcheck-v6090.html`),
`backend/src/services/mcp/ui/quickcheck.html`. `visuell.js` leitet nur Registrierung, Liste, Ressource und Text um, `quickcheck_uebernehmen` und
`quickcheck_zuordnen` unverändert (die Ansicht übergibt `uebernehmen_argumente`, Einmal-Bestätigung v6020 wie gehabt).

## 3 · Block für Block: App gegen Connector

| Block | App | Connector | gleich? | Kern |
|---|---|---|---|---|
| Ersteinschätzung: Score-Ring, Stufe, Überschrift, Rat mit Argumenten | ja | ja | gleich (4 von 4 Fällen, Wort für Wort) | DealScore, QcHeuristik.empfehlung, QcAuswertung.urteil |
| Lageklasse mit Ziel | Umschalter A/B/C | Umschalter, ruft das Werkzeug neu | gleich | Lageprofil des Kontos |
| Preis in der Marktspanne (Balken) | nur nach bezahlter DealPilot-Marktbewertung | Struktur und Balken vorhanden, gefüllt nur mit Bewertung | **abweichend in der Praxis**: ohne Bewertung beide „Preis ohne Marktvergleich“ | QcAuswertung.bewertung |
| Zustand und Modernisierung | Punkte x von 20, Annahme je Gewerk | gleich, Annahme aufklappbar | gleich, ohne Zustand entfällt sie in beiden | DpModernisierung.bestimmen |
| Rendite gegen das Ziel der Lage | ja | ja | gleich | QcHeuristik |
| Finanzierung trägt sich | ja | ja | gleich | DealKpis, Schwellen |
| Zielkaufpreis (Rendite, Cashflow null, Marktwert, zweite Stufe) | ja | ja, greifende Grenze markiert | gleich | zielKaufpreisTeile, zielKaufpreisZweistufig, kpCf0 |
| Angesetzte Miete mit Mietpreisbremse und Kappung | ja | ja, Verordnung als Link | gleich | DpMietpotenzial, Mietspiegel-Route |
| Mietpotenzial (Balken Ist, zulässig, Neuvermietung) | ja | ja, vergrößerbar | gleich | DpMietpotenzial.zulaessig, neuvermietung |
| Dafür / Dagegen je drei | ja | ja, dazu als Abschlusskarte mit Urteil und Zielkaufpreis | gleich | QcAuswertung.prosCons |
| Kennzahlen, Teilscores, Cashflow im Jahr | Seitenleiste und Kacheln | Kacheln, Teilscore-Balken, Cashflow-Zusammensetzung im Jahr, vergrößerbar | gleiche Zahlen | DealKpis, DealScore |
| Kommentar des Co-Piloten (KI-Text) | zugeklappt | nicht übernommen | fehlt bewusst (KI, kostet) | |

## 4 · Ansicht (Rückmeldung zur Breite und zu den Annahmen)

- **Volle Breite**, ab 640 px zwei, ab 1080 px drei Spalten, bei 390 px gestapelt. Gemessen ohne waagrechten Überlauf bei 390, 600, 800,
  1200 und 1280 px (`scrollWidth` ≤ Breite).
- **Annahmen ändern** als Eingabemaske im Fenster mit allen Eingaben des Quick-Checks (26 Felder: Objekt, Miete einzeln, Bewirtschaftung mit
  Leerstand, Finanzierung mit Beleihung oder Eigenkapital, Zins, Tilgung, Kaufnebenkosten, Makler), Einheiten und Grenzen. Selbst gesetzte Werte
  stehen im Feld, abgeleitete als „automatisch …“, damit „Neu rechnen“ sie weiter wie der Quick-Check ableitet. Zinsbindung, Mietsteigerung und
  Wertsteigerung kennt der Quick-Check nicht, die Maske sagt das.
- **Vergrößern**: jede Kachel und jedes Diagramm per ⤢ als Großansicht, schließen mit × oder Esc (gemessen), fordert beim Host die Vollbildansicht an.
- **Abschlusskarte** mit Urteil, Begründung, Dafür/Dagegen und Zielkaufpreis, Knöpfe „Als Objekt übernehmen“ und „Annahmen ändern“.
- **Cashflow je Jahr als Verlauf**: der Quick-Check rechnet nur das erste Jahr, deshalb kein Verlaufsdiagramm. Es steht in der Ansicht und unter
  `entfaellt`. Gezeigt wird die Zusammensetzung im ersten Jahr (Miete, Leerstand, Kosten, Kapitaldienst, Cashflow).
- Hell und dunkel nach Host, keine externen Quellen, Text-Rückfall mit Tabellen, `so_sagen` für Sprache.

Bilder (lokal gerendert mit den Zahlen von Fall 4 bzw. 2, nicht committet): `Dateien/MCP/v6090/mcp-1280-oben.jpg`, `mcp-1280-mitte.jpg`,
`mcp-1280-unten-abschluss.jpg`, `mcp-1280-annahmen-aendern.jpg`, `mcp-1280-grossansicht-cashflow.jpg`, `mcp-390.png`, `mcp-800-dunkel.png`,
neben den App-Bildern `app-1` bis `app-4`.

## 5 · Prüfer

| Prüfer | Ergebnis |
|---|---|
| `tools/mcp-quickcheck-pruefen.mjs` (neu) | 62 von 62: Spiegel == Frontend, App ruft den Kern, keine Inline-Rechnung mehr, vier Fälle: alle Wörter und Zahlen der Karte == App, Score == App, Zustand entfällt ohne Angabe, Rückfrage bei fünf fehlenden Pflichtangaben, Schema, Ansicht ohne externe Quellen, Übernehmen ohne Bestätigung schreibt nichts, zwei Gegenproben |
| `… --live` gegen Staging | 75 von 75: echte Anmeldung, echte Mietspiegel-Route, vier Fälle == App, Marktzins ohne Angabe 4,76 % (== App), Rückfrage, Übernehmen erst mit Einmal-Token genau ein Objekt, Testkonto abgeräumt |
| `rechenkerne-spiegeln --pruefen` | 17 Kerne aktuell |
| `frontend-konstanten --pruefen`, `buster-ebenen-pruefen`, `score-ketten-pruefen` (216) | sauber |
| `mcp-visuell-pruefen` | 97 von 97 (Quick-Check-Teil auf die neue Auswertung umgestellt), `--live` 123 von 124: ROT ist „v6050 Steckbrief … im Bestand ohne Kaufempfehlung“, auch ohne diese Änderung rot (kommt aus v6100 E1, nicht aus v6090) |
| `mcp-werkzeuge` (83), `mcp-bestaetigung` (67), `mcp-pruefen` (152), `mcp-schwaerzen` (69), `mcp-akquise` (72), `mietpotenzial-pruefen`, `flow-berechnen-pruefen`, `vorschau-pruefen` | sauber |
| `gold-audit.py` | nicht gelaufen (kein Python auf diesem Rechner), die neuen Dateien tragen kein Gold-Literal außerhalb der Ansicht des Connectors |

## 6 · Offen und bewusst anders

1. **Preis in der Marktspanne** braucht die DealPilot-Marktbewertung, die Kontingent kostet. Der Connector ruft sie nicht selbst ab. Ohne sie steht
   wie in der App „Preis ohne Marktvergleich … oben die DealPilot-Marktbewertung abrufen“ (wörtlich aus der App, das „oben“ passt im Chat nicht).
   Vorschlag für Marcel: Abruf über die bestehende Preisansage mit Einmal-Bestätigung, dann füllt sich der Balken.
2. **Nicht umlagefähiger Anteil**: die App schlägt ihn aus Anlage 3 vor (`bwk-profil.js`, Werte vom Server, nicht gespiegelt). Der Connector fragt
   danach (Prozent vom Hausgeld oder Euro im Jahr) statt anzunehmen.
3. **Gemeindeschlüssel**: App über `/marktbericht/wertparameter/zinssatz`, Connector über `/ags` der PLZ. In beiden Testorten gleich.
4. **Mietspiegel**: der Connector fragt immer mit `nur_frei` (M7/M8, die Ausgabe verlässt DealPilot). In Städten mit gesperrtem Mietspiegel kann
   die Vergleichsmiete auf Staging deshalb von der App abweichen (auf Prod fragt die App ebenfalls nur frei).
5. **`schnellcheck`** (und damit `akquise_expose`) rechnet weiter über `objektRechnung` (Objekt-Abbildung, wie Telegram-Bot und Flow), nicht über
   den Quick-Check-Weg. Für dieselben Eckdaten können Score und Zielpreis dort anders ausfallen als im Quick-Check. Umstellen wäre ein eigenes Paket.
6. Ein Quick-Check-Feld fiel bei der Nachmessung mit 5,01 % Zins vorbelegt auf (alter Stand im Fenster). Frisch geladen folgt der Zins wie bisher
   der Beleihung (4,83 → 4,76 %), keine Folge dieses Pakets.
7. Abnahme in Claude selbst (Ansicht im Chat, Höhe, Knöpfe) steht aus.
