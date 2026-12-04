# v6060 · Claude-Test Am Markt 9 (2026-1007): Befunde in der App und Miettabelle im Connector

Stand 04.12.2026. Staging ausgerollt (Backend neu gebaut). Prod nicht angefasst. Objekt `ec2d0f32-…` (Konto Marcel, Staging)
nur gelesen: DB-Prüfsumme vorher und nachher gleich (`c0193c54…`, updated_at 11.11.2026), im Browser `saveObj` vor dem
Laden stummgeschaltet (die App wollte beim Laden viermal speichern, abgefangen).

Marcel: „Haben wir das so im DealPilot oder fehlt uns da was für den MCP? Was ist mit unserer Tabelle für die Mieten und den
amtlichen Mieten? Und was ist mit den Eindrücken, die dort stehen?“

Gemessen: App im eigenen Tab (Reiter Kennzahlen, Miete, Objekt-Cockpit), Connector im Container mit denselben Werkzeugen
(`objekt_kennzahlen`, `objekt_schnellblick`, `score_detail`, `objekt_steckbrief`, `pilot_analyse_lesen`, `potenzial_lesen`,
`mietspiegel`, `flowBerechnung.berechnen` ohne Speichern). Die Zahlen 5,60 % und 13,26 % aus dem Test ließen sich mit dem
heutigen Stand nicht nachstellen (siehe 2).

## Befunde

| # | Befund im Test | Zeigt die App es auch? | Ursache | Ergebnis |
|---|---|---|---|---|
| 1 | Empfehlung „Verhandeln/Kaufen“, Zielpreis 126.000 € (−4,5 %) bzw. „Kaufpreis erfüllt alle Grenzen“ bei einem Objekt im Bestand | Ja. Die App zeigt gleichzeitig drei Urteile: Quick-Check „NICHT KAUFEN“ mit 126.000 € (Zielrendite 7,0 % der C-Lage), Investor Deal Score „Kaufen“ (mit Deckel DSCR unter 1,2), Pilot-Analyse „PRÜFEN“ | Kaufempfehlung und Zielkaufpreis kennen den Status „im Bestand“ nicht. „Kaufpreis erfüllt alle Grenzen“ setzt `flowBerechnung.js` Z. 129, sobald der Zielpreis über dem Kaufpreis liegt (z. B. bei `was_waere_wenn` mit geänderten Werten). | **Entscheidung E1** |
| 2 | EK-Rendite: Ampel 5,60 %, im Score 13,26 % | Heute: Ampel 6,67 % (Cash-on-Cash vor Steuer = 1.080 / 16.196 €), Score `cashOnCash` 6,67 %, Kopfkachel „EK-Rendite 37,0 % nach Steuer mit Vermögensdelta“ (beim Laden zuerst 31,6 %), Connector gleich (6,67 %) | Vier Größen tragen das Wort EK-Rendite (calc.js `ekr`, `ekr_ns`, `ekr4`, DS2 `cashOnCash` mit dem Namen „EK-Rendite nach Steuer“, dealscore2.js Z. 388, Wert aus `ekr4.k2`). 5,60/13,26 nicht nachstellbar, vermutlich ein anderer Stand oder eine Rechnung mit geänderten Werten. | **Entscheidung E3** (Namen) |
| 3 | Leerstand 10 % beim vermieteten Bestand | Nein. App: Leerstand 0 %, Score „Leerstand 0 % = 100 Punkte“. Connector heute ebenso 0 % | Die 10 % stehen im Worst Case der Pilot-Analyse („Reduziert sich die Miete um 10 %“), KI-Freitext, kein Ansatz in der Rechnung | gewollt, kein Fehler |
| 4 | Bevölkerung „stark wachsend“ (100 Punkte) gegen Marktbericht −0,26 %/Jahr | Ja. Der Score nimmt die Eingabe am Objekt (`ds2_bevoelkerung`). Die App markiert die Abweichung in der Vergleichstabelle mit „≠“ (Bericht −0,26 %/Jahr) | Eigeneinschätzung schlägt Bericht, so gebaut. Der Connector gibt das „≠“ nicht weiter | **Entscheidung E2** |
| 5 | Mikrolage „gut“ (80) gegen Bericht 39/100 | Ja, gleich wie 4 („Mikrolage Gut · Score 39 ≠“) | wie 4 | **Entscheidung E2** |
| 6 | Cashflow nach Steuer = vor Steuer (1.080 €) | Ja (Kachel „nach Steuer +90 €/Monat“, Zeile „± Steuern … –0 €“) | Halter „Demo Immobilien GmbH“ (überführt): Steuer der Gesellschaft (15,825 %). Zu versteuernder CF −408 € ist ein Verlust, die Gesellschaft bekommt nichts erstattet (Vortrag). Richtig gerechnet | gewollt. Der Connector nennt den Grund nicht (Vorschlag unten) |
| 7 | Ampel Bruttorendite 6,73 % bei Ziel 7,0 % gelb, aber `am_ziel: true` | Ampel gelb ist richtig (unter Ziel) | `am_ziel` heißt im Kern „gemessen am Ziel der Lageklasse“ (qc-heuristik.js Z. 1060), nicht „erreicht“. Claude las es als erreicht | **behoben** im Connector: Ampel-Zeile trägt `ziel_erreicht: false, ziel_pct: 7` (objektRechnung.js `_zielErreicht`, der Kern bleibt). Auf Staging nachgemessen |
| 8 | Näherung: ein einzelnes Merkmal wie „Zustand“ verschiebt den Wert nicht | Nein, die App zeigte die Einordnung nirgends | Regel in `lib/mietanker.js einordnung` (zwei Merkmalgruppen gleicher Richtung, BGH VIII ZR 82/18). Modernisierungspunkte zählen bei der Näherung nicht mit, weil die Näherung sie schon selbst unterscheidet | **behoben**: Satz am Mietspiegel-Hinweis im Reiter Miete (potenzial.js `msEinordnungHtml`), Text aus dem mb-Backend, wird bei Änderung von Zustand, Mikrolage, Standardstufe, Punkten nachgezogen. Gemessen: Standardstufe 4 → „Einordnung am Oberwert: Ausstattung gehoben (Standardstufe 4), Lage gut“, zurück auf 3 → „Einordnung am Mittelwert (Lage gut. Für eine Einordnung oben oder unten braucht es zwei Merkmalgruppen in derselben Richtung)“ |
| 9 | 2000–2009 auf 1990er-Niveau angehoben | — | MT1 (Marcel 01.12.2026, Kirchlengern): ab Zensus-Klasse 1980 ist eine jüngere Baujahresklasse nie günstiger als eine ältere (`naeherung.js BJ_MONOTON_AB`). Dokumentiert in `wissen/2026-12-01.md`, `claude/projektanweisung-hauptapp.md`, Rechenweg sagt „angehoben auf die ältere Klasse …, jüngere Gebäude nie günstiger“ | gewollt, dokumentiert |
| 10 | Soll-Miete 840 € ab 2027 über dem Oberwert ~808 € | Der Kern rechnet richtig: 808,30 € (Oberwert 6,85 × 118 m², Grenze Vergleichsmiete), daneben „zulässig 715 € (Vergleichsmiete der Wohnung 6,06 €/m²), Maximum 808 €, wenn Ausstattung, Lage und Zustand den oberen Wert tragen“ (mietpotenzial-kern, Hinweis zu § 558 vorhanden). Die 840 € kamen aus zwei Stellen | (a) Steckbrief liest den am Objekt gespeicherten Stand `_potenzial` vom 03.11.2026 (damals Vergleichsmiete aus Angebotsmiete −10 % = 7,75 €/m², Kappung 20 % bindet: 700 × 1,2 = 840). (b) Reiter Miete zeichnete den Block „Mieterhöhung“ vor dem Eintreffen der Näherung und nie neu (beim Laden steht zuerst 7,75 €/m² aus Angebotsmieten) | (b) **behoben** (miete-demo.js hört auf `dp:mietspiegel-werte`), gemessen: der Block zeigt jetzt ohne Zutun 715 € zulässig, 808 € Maximum. (a) offen, siehe E4 |

Nebenbefunde im Connector: `mietspiegel` zeigte ohne Mietspiegel die AGS statt des Gemeindenamens in der Überschrift
(**behoben**, Name aus der Näherung). Der Text der Kappungsgrenze aus `/schnell/ort` lautet „steht nicht in der  — Landesliste“
(doppeltes Leerzeichen, Gedankenstrich im Kundentext, mb-Backend `kappungsgrenzen`), nur gemeldet.

## Miettabelle über den Connector (Aufgabe B)

**Gemessen:** Die Tabelle der App ist der Knopf „Tabelle“ an der Mietspiegel-Zeile im Reiter Miete (`frontend/js/miete-tabelle.js`).
Sie zeigt die Vergleichsmiete der Wohnung der Gemeinde als Raster 9 Baujahre (1915 … 2020) × 7 Wohnflächen (35 … 120 m²) ×
4 Modernisierungsstufen (0, 8, 14, 19 Punkte), je Zelle Mittelwert und Spanne. Route `GET /marktbericht/mietspiegel/raster`
(Haupt-Backend) → mb-Backend `routes/api.js /mietspiegel/raster`, je Zelle `mietspiegelAntwort()` (dieselbe Rechnung wie
`/mietspiegel`), Merkmale aus `DpPotenzial.msMerkmalQuery()` ohne Baujahr, Fläche, Punkte. Über den Connector war sie **nicht**
erreichbar (kein Werkzeug rief die Route), daher die zehn `mietspiegel`-Aufrufe im Test.

**Gebaut:**

| Teil | Stelle |
|---|---|
| Werkzeug `miettabelle` (lesen, kostet nichts) | `backend/src/services/mcp/miettabelle.js`, Funktion `miettabelle`, `WERKZEUGE` am Ende |
| Eine Funktion für App und Connector | `backend/src/routes/marktbericht.js` `mietspiegelRasterHolen` (Route `/mietspiegel/raster` ruft sie auch), Connector immer `nur_frei` |
| Registrierung, eine Zeile | `backend/src/services/mcpWerkzeuge.js` nach `mcp/mietspiegel` |
| Wann nehmen / Wann nicht | `backend/src/services/mcp/pflege.js` `WANN.miettabelle` |
| Prüfer | `tools/mcp-miettabelle-pruefen.mjs` (A 24 Punkte), `tools/mcp-miettabelle-pruefen.live.cjs` (B Staging) |

Ausgabe: Gemeinde, Mietspiegel-Kopf (Art, Rechte), Quelle und Stand, Tabelle der gewählten Modernisierungsstufe (Stufe des
Objekts bzw. `modernisierung_punkte`) als Markdown mit markierter Zelle, alle vier Stufen in `alle_stufen` (structuredContent),
Stufe je Zeile (`mietspiegel` oder `naeherung_n`), Einschränkungen. M7/M8: gesperrte Gemeinde-Mietspiegel liefern im Raster nur
die Näherung (Route, `opts.tabelle`), Verbands-Mietspiegel nie.

**Beispiel (Staging, live):** Bielefeld 1970 / 70 m²: 7,27 €/m² (6,18 bis 8,43), gleich dem Werkzeug `mietspiegel` (v5960).
Kabelsketal 2000 / 120 m², Stufe 8 Punkte: ca. 6,66 €/m² (5,81 bis 7,53), Näherung N.

**Prüfer live:** Kabelsketal (Objekt), Bielefeld, Minden je 252 von 252 Zellen gleich der App-Route (Mittel, unten, oben),
Minden nur Näherung mit Rechtevorbehalt-Hinweis, fremde id und unbekannter Ort ohne Wert. `mcp-miettabelle-pruefen --live`
42 Punkte, `mcp-werkzeuge-pruefen --live` 107, `mcp-bestaetigung-pruefen --live` 86, `mcp-mietspiegel-pruefen --live` 103,
`mcp-pruefen` 152, `flow-berechnen-pruefen`, `mietpotenzial-pruefen` 320/320, `zielurteil-pruefen`, `buster-ebenen-pruefen`: alle RC=0.

## Entscheidungsfragen an Marcel

- **E1 · Empfehlung im Bestand.** Heute bekommt ein Bestandsobjekt eine Kaufempfehlung und einen Zielkaufpreis, dazu drei
  verschiedene Urteile (NICHT KAUFEN, Kaufen, PRÜFEN). *Vorschlag:* im Bestand keine Kaufempfehlung und kein Zielkaufpreis,
  stattdessen „Halten und optimieren“ mit den Hebeln (Miete bis zur Vergleichsmiete, Anschlussfinanzierung), in App und Connector gleich.
  Zielpreis nur im Ankauf.
- **E2 · Eigeneinschätzung gegen Bericht (Bevölkerung, Mikrolage).** Heute zählt die Eingabe, die App zeigt „≠“.
  *Vorschlag:* Eingabe bleibt vorne, der Connector bekommt je Kennzahl den Berichtswert und `abweichung_bericht` mit, damit Claude
  dasselbe „≠“ sagt wie die App. Alternative: Bericht gewinnt, wenn er jünger ist als die Eingabe.
- **E3 · Namen der EK-Rendite.** Vier Größen heißen ähnlich (Cash-on-Cash vor Steuer, nach Steuer, mit Vermögensdelta, DS2
  „EK-Rendite nach Steuer“). *Vorschlag:* im Connector je Wert die Definition mitgeben, in der App den DS2-Namen an den Wert angleichen.
- **E4 · Gespeicherter Potenzial-Stand im Steckbrief.** `objekt_steckbrief` liest `_potenzial` vom 03.11. (840 €), der Kern rechnet
  heute 808 € bzw. 715 € zulässig. *Vorschlag:* Steckbrief zeigt `potenzial_stand` sichtbar und verweist für die Miete auf
  `mietspiegel`/`miettabelle` (visuell.js gehört dem Strang v6050, dort nicht angefasst).
- **E5 · Steuer im Connector.** Bei Gesellschaften nennt `objekt_kennzahlen` nicht, warum nach Steuer = vor Steuer.
  *Vorschlag:* Halter und Steuerregime (privat oder Gesellschaft, Verlust ohne Erstattung) mit ausgeben.

## Commits

- `fdec493d8` v6060: Werkzeug miettabelle, Einordnung am Mietspiegel-Hinweis, Reiter Miete zeichnet nach der Vergleichsmiete neu, ziel_erreicht an der Ampel
