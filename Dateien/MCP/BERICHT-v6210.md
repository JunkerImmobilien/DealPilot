# v6210 · Jahresabschluss in Claude: je Objekt, für das Portfolio, als Ansicht, und durchführen

Stand 05.12.2026. Staging `6edde8c9d` (v6210), `d0b2bd765` (v6210a, Prüfer). Prod per Cherry-pick auf `405427e5c`: `f10aeb68a`, `1771c91f0`.

Marcel 05.12.2026: „Kann der MCP-Connector auch den Jahresabschluss von Objekten, und auch von den Objekten des ganzen Jahres, und
auch visualisiert?“ Nachgereicht: „ja, aber über den MCP“ (durchführen, nicht nur ansehen).

## 1 · Stand vorher (gemessen)

| Werkzeug | Eingabe | Ausgabe |
|---|---|---|
| `jahresabschluss` (v6030, `jahr.js`) | `jahr?`, `id?` | je Objekt die fünf Schritte, Steuer-Checkliste, eine Zeile Steuerverlauf (Einnahmen, Werbungskosten, Ergebnis, Steuerwirkung) und Jahresbuch (Miete Plan/Ist), fehlende Unterlagen. Ansicht: die allgemeine Karte `auswertung-v6190`, ohne Grafik |
| `jahresabgleich_gefuehrt` (v6050c) | `id, jahr?, schritt?, antworten?` | schreibt `_jahre[J]`: `nkm_j`, `leer_monate`, `rs_ist`, `steuer_status` (Rückfrage, Einmal-Token) |
| `jahresabschluss_festschreiben` (v6030) | `id, jahr, schritte?, steuerstand?` | `_jahre[J].fest`, Protokoll |
| `steuer_verlauf`, `objekt_cockpit`, `steuer_checkliste`, `unterlagen_hochladen` (mit `jahr`) | | lesen bzw. hochladen |

Es gab kein Portfolio mit Summen und Kennzahlen, keinen Wasserfall, keinen Cashflow je Jahr, keine Belege-Zahl und keinen Absprung auf
ein bestimmtes Jahr.

**Was die App je Objekt und Jahr zeigt und wo es liegt:**

| Wert | gespeichert | Quelle im Code |
|---|---|---|
| Einnahmen (Kaltmiete, Umlagen), Posten der Werbungskosten, AfA, Ergebnis V+V, Steuerwirkung | `tax_records` je Jahr, geschrieben beim Speichern aus `_computeYearTotal` | `frontend/js/storage.js:1513` (PUT timeline), Spalten `backend/migrations/005_tax_records.sql`, `006_tax_extended.sql` |
| dieselben Werte, wie die App sie anzeigt | nein, im Browser neu gerechnet | `frontend/js/tax.js` `_computeYearTotal`, `frontend/js/jahresabschluss.js:206` (Schritt Steuer), `frontend/js/steuer-verlauf.js:29` |
| eigene Posten der Anlage V | `_tax_overrides['yJJJJ'][feld]` | `tax.js:1503` `_setYearOverride`, `tax.js:3223` `dpSteuerSetzen`, `storage.js:421` |
| Herkunft eines Postens (Beleg, Unterlage) | `_dok_eingang.herkunft` | `frontend/js/unterlagen-eingang.js:277` |
| Ist-Miete, Leerstand, Restschuld 31.12., Steuerstand, Festschreiben | `_jahre[J]` | `frontend/js/jahresbuch.js:14` (Datenkopf), `zeile()` ab Z. 142 |
| Plan (Miete, Cashflow vor und nach Steuer, Restschuld) | `_ankauf.plan` (beim Ankauf eingefroren) | `frontend/js/jahresstaende.js:127` `planJetzt` |
| Kennzahlen eines Jahres (Cashflow v./n. St., DSCR, Bruttorendite) | `_jahresstaende[]` (nur Jahre, in denen gespeichert wurde) | `jahresstaende.js:160`, `frontend/js/ankauf.js:59` (KENNZAHLEN) |
| Cashflow eines Jahres aus der heutigen Rechnung, Projektion, Tilgung je Jahr | nein, nur `State.cfRows` | `frontend/js/calc.js:2804` |
| Wert des Jahres (erledigt) | Marktbericht mit Stichtag im Jahr | `jahresbuch.js` `mbImJahr` |
| Belege des Jahres | `_dok_eingang.buchungen` bzw. ViVi-Belege | `backend/src/services/mcpWerkzeuge.js` `checklistePunkte` |
| Jahres-PDF | **keines je Objekt und Jahr.** Nächstes: „Werbungskosten mit Anlage V“, die ersten drei Jahre der Zeitleiste | `frontend/js/dp-dokumente.js:1598` `finanzamt(3, true)`, `mcpWerkzeuge.js:196` |

## 2 · Werkzeug und Ansicht

`jahresabschluss {jahr, objekt_id?}` (`backend/src/services/mcp/jahr.js:401`, `id` bleibt gleichbedeutend):

- **mit `objekt_id`**: `objekte[0].abschluss` (`abschluss()` Z. 289): Steuer (Einnahmen, Kaltmiete, Umlagen, Schuldzinsen, AfA,
  Werbungskosten, Ergebnis, Steuerwirkung, Stand, gespeichert am), **Wasserfall** Einnahmen minus Gruppen bis zum Ergebnis, Ist gegen
  Plan (Miete, Leerstand, Restschuld, Tilgung als Differenz der gespeicherten Restschuld), Cashflow (Plan und Jahresstand), Kennzahlen,
  Belege-Zahl, Fortschritt, Zusammenfassung, `durchfuehren` je offenem Schritt, `pdf`, Absprünge.
- **ohne**: alle Bestandsobjekte des Jahres plus `portfolio` (`portfolioBlock()` Z. 380): Summen, Ø Bruttorendite, Ø DSCR (einfache
  Mittel der gespeicherten Werte), Leerstandsmonate, Fortschritt je Objekt, Zahl der Objekte ohne Anlage V.
- **Fehlt die Anlage V des Jahres**: `steuer: null`, kein Wasserfall, Satz „In der App noch nicht abgeschlossen …“ mit Absprung Reiter
  Steuer. Wurde ein Posten nach dem Speichern geändert (`_tax_overrides` ≠ gespeicherter Satz), steht er als „noch nicht eingerechnet“
  da, das Ergebnis bleibt der gespeicherte Wert. **Keine Steuerrechnung im Backend.**
- Alle bisherigen Felder bleiben, damit Chats mit alter Werkzeugliste (Karte `auswertung-v6190`) weiter funktionieren.

**Welcher Wert aus welcher Quelle:** Steuerzahlen `tax_records` · Wasserfall Summen der gespeicherten Posten (Gruppen wie `steuer_verlauf`,
Rest als „Weitere Angaben der Anlage V“) · Plan `_ankauf.plan` · Ist `_jahre[J]` (eigen vor ViVi, ohne Eintrag leer statt Projektion) ·
Cashflow-Stand, DSCR, Rendite `_jahresstaende` des Jahres, sonst Kennzahl am Objekt (gekennzeichnet „Stand heute“) · Belege Checkliste.

**Ansicht `ui://dealpilot/jahresabschluss-v6210.html`** (`backend/src/services/mcp/ui/jahresabschluss.html`): je Objekt Kopf (Obsidian,
Ring „x/4 Schritte“, Zusammenfassung wenn fertig), Kennzahl-Karten, Wasserfall (SVG), Ist gegen Plan, Schritte mit „Mit Claude
durchführen“ (`ui/message`, Claude fragt dann nacheinander) und „In DealPilot“ (Absprung). Portfolio: Karten, Ergebnis je Objekt (um null),
sortierbare Tabelle mit Summe und Fortschrittsbalken, Zeile öffnet das Objekt mit „Zurück zum Portfolio“. Knopf **PDF** nur, wenn das Jahr
in der Aufstellung „Werbungskosten mit Anlage V“ steht (erste drei Jahre), sonst gar nicht. Hell und dunkel, Container-Stufen 760/560/400,
Grafikbreite nach der Ansicht, SVG-Farben nur über Klassen, keine externen Ressourcen. Alias: `jahresabschluss-v…` älterer Namen liefert
die neue Fassung (Stamm in `resources/list`).

**Absprung (`frontend/js/sprung.js:170`):** `&jahr=JJJJ` wählt im Jahresabgleich das Jahr (`DpJahresabgleich.jahrWaehlen`, neu),
`&fenster=jahresabschluss` öffnet den Assistenten „JJJJ fertig machen“. Buster `sprung.js`, `jahresabgleich.js`, `pilot-wissen.js` v6210.

## 3 · Durchführen über Claude

`jahresabgleich_gefuehrt` Schritt `steuer` schreibt jetzt auch die Posten der Anlage V (`jahresabgleich.js:48` `ANLAGE`):
`kaltmiete_anlage_v`, `umlagen`, `schuldzinsen`, `nebenkosten_umlagefaehig`, `nebenkosten_nicht_umlagefaehig`, `erhaltungsaufwand`,
`hausverwaltung`, `kontofuehrung`, dazu `unterlagen_uebernehmen` (Vorschläge der Unterlagen wie `unterlagenOffen` der App). Geschrieben
wird genau wie in der App: `_tax_overrides['yJJJJ'][feld]` = gerundeter Betrag (`dpSteuerSetzen`), Herkunft „Unterlage“ bzw. bei eigener
Angabe entfernt (`herkunftSetzen`). Nur wenn das Jahr in der Zeitleiste liegt (Satz in `tax_records`), nie bei festgeschriebener Steuer,
immer erst Rückfrage mit alt und neu und Einmal-Token, Hinweis „Ergebnis rechnet DealPilot beim Speichern neu“.
Am Ende nennt das Werkzeug „Jahr JJJJ abgeschlossen für Objekt …“, im Portfolio steht der Fortschritt je Objekt.

| Schritt | in Claude möglich | Grund |
|---|---|---|
| Miete: Ist-Kaltmiete, Leerstand, Restschuld | ja | Felder `_jahre[J]` wie das Jahresbuch |
| Miete: Mieterhöhungen | nein | Liste der Erhöhungen und Projektion nur in der App, Absprung Reiter Miete (`feld=mv-erh-host`) |
| Wert | teilweise | Wert = Marktbericht mit Stichtag im Jahr, für vergangene Jahre nur in der App. In Claude: Bericht ansehen, Schritt festschreiben |
| Haus & Belege | ja | `unterlagen_hochladen` mit Jahr, Übernahme über `einlesen_uebernehmen` |
| Steuer: Stand geplant, erklärt, Bescheid | ja | `_jahre[J].steuer_status` |
| Steuer: Posten der Anlage V, Werte aus Unterlagen | ja (neu) | `_tax_overrides`, gespeicherte Eingabe wie im Reiter Steuer |
| Steuer: Ergebnis und Steuerwirkung neu rechnen | nein | rechnet nur der Browser (`_computeYearTotal`), Absprung Reiter Steuer, beim Speichern aktuell |
| Steuer: Sonderumlagen | nein | `DpSonderumlage` nur in der App |
| Festschreiben | ja | `jahresabschluss_festschreiben`, Freigeben nur in der App |

## 4 · Prüfer

`tools/mcp-jahresabschluss-pruefen.mjs` (bestand seit v6030, erweitert; Datei `.staging.cjs` neu):

| Block | Inhalt | Ergebnis |
|---|---|---|
| A (bisher) | angepasst: `jahresabschluss` mit eigener Ansicht | grün |
| **C** ohne DB | Ansicht, CSP, Alias, ohne externe Ressourcen, SVG ohne `var()`. Werte == `tax_records`, Wasserfall geht auf, Ist/Plan == `_ankauf.plan`/`_jahre`, Cashflow, Belege, Fortschritt, PDF nur im Jahr der Aufstellung (Gegenprobe laufendes Jahr), fehlende Anlage V = Hinweis ohne Zahl, veralteter Posten gekennzeichnet, Anlage V schreiben (Rückfrage, nach Ja `_tax_overrides`, `tax_records` unberührt), Jahr ohne Anlage V abgewiesen, Unterlagen übernehmen mit Herkunft, festgeschriebene Steuer gesperrt, Zusammenfassung und Portfolio-Fortschritt, Kundentexte ohne „–“ und „;“, E1 | grün |
| **K** Sandbox-Rahmen | Chrome, CSP aus `_meta.ui.csp`, Objekt, Portfolio, ohne Anlage V, abgeschlossen, je 1280/800/700/600/390 hell und dunkel: keine CSP-Sperre, kein Skriptfehler, kein Überlauf, Karte und Wasserfall == structuredContent, Knöpfe je offenem Schritt, PDF-Knopf nur mit pdf, Sortieren, Zeile öffnet Objekt, „Mit Claude durchführen“ sendet `ui/message`. Gegenproben Fremdquelle, zu breites Element, falscher Kartenwert: alle ROT erkannt | grün |
| **S** `--staging-objekte` | nur lesend im Staging-Container, 5 Objekte mit Jahr 2025 plus eines ohne Anlage V: Werkzeug == `tax_records` und Ist/Plan == `DpJahresbuch.zeile()` der App (echte Datei im vm), ETW mit Plan (Miete Plan 6.240, Ist 6.770 ViVi, Cashflow Plan −2.227), Portfolio eines Kontos mit 17 Objekten (Summen == Objekte) | grün |

Gesamt 198 von 198 (mit `--staging-objekte`), 140 ohne. Dazu grün: `mcp-visuell` 175 (mit Browser), `mcp-pruefen` 162, `mcp-werkzeuge` 83,
`mcp-bestaetigung` 73, `mcp-schwaerzen` 69, `claude-pilot` 51, `pilot` 72, `steuerjahr` 43, `buster-ebenen` sauber, `vorschau` sauber,
`claude-pilot-wissen --pruefen`, `pilot-wissen --pruefen`. Auf main dieselben grün.

Grenze der Messung „gleich der App“: Die App rechnet die Steuerzahlen im Browser neu, gespeichert ist der Stand des letzten Speicherns
(`tax_records.updated_at`, im Werkzeug als `gespeichert_am`). Ein echter Browserlauf mit Anmeldung wurde nicht gemacht.

Bilder (nicht committet): `Dateien/MCP/v6210/jahresabschluss-{objekt,portfolio}-{1280,800,700,600,390}[-dunkel].png`, `-fehlt-700`,
`-fertig-700` (erfundene Daten), `echt-*.png` (Staging-Daten, Anschriften ersetzt).

## 5 · Stand

- **Staging:** gepusht, `git pull`, Backend gebaut. Im Container: `SERVER_VERSION` 6210, Ansicht 33.543 Zeichen, CSP `connectDomains`
  = Staging, Alias `jahresabschluss-v6030` liefert die neue Fassung. `/mcp` ohne Token 401.
- **Prod:** eigene Arbeitskopie von `origin/main` (`405427e5c`), Cherry-pick (Konflikt nur `SERVER_VERSION`), Prüfer grün. Kein Build lief.
  Sicherungen angesehen: `/root/backups/haupt-20261205-0735-v6210.sql.gz` (7,5 MB), `/root/backups/mb-20261205-0735-v6210.sql.gz` (32 MB),
  Kopf je „PostgreSQL database dump“. `git pull`, Backend gebaut, healthy. `/mcp` ohne Token 401, Ansicht und Alias im Container, CSP
  `https://app.dealpilot.immo`, Werkzeug `jahresabschluss` mit `jahresabschluss-v6210` und Parametern `jahr, objekt_id, id`,
  `sprung.js?v=v6210` liefert 200.

## 6 · Was Marcel in Claude sagt

- „Zeig mir den Jahresabschluss 2025 für mein Portfolio.“ (Tabelle, Summen, Rendite, DSCR, Leerstand, Fortschritt)
- „Zeig mir den Jahresabschluss 2025 der Lindenallee.“ (Wasserfall, Ist gegen Plan, Schritte)
- „Geh die offenen Schritte 2025 mit mir durch.“ oder in der Ansicht „Mit Claude durchführen“: Claude fragt Ist-Miete, Leerstand,
  Restschuld, Schuldzinsen, Nebenkosten usw. nacheinander ab und speichert erst nach dem Ja.
- „Schreib 2025 für die Lindenallee fest.“

Neuer Chat reicht meist, sonst Connector neu verbinden. Mit alter Werkzeugliste kommt weiter die bisherige Karte.

## 7 · Offen

1. Abnahme in Claude Desktop, auch ob `ui/message` aus der Ansicht ankommt (die Ansicht schickt die Liste von Blöcken nach
   ext-apps 2026-01-26 und fällt auf die Form der übrigen Ansichten zurück).
2. Kein Jahres-PDF je Objekt und Jahr in der App. Die Aufstellung „Werbungskosten mit Anlage V“ deckt nur die ersten drei Jahre der
   Zeitleiste. Ein PDF für ein frei gewähltes Jahr wäre ein eigenes Paket (PDF-Dienst mit Jahresoption).
3. Nach geänderten Posten über Claude stimmen Ergebnis und Steuerwirkung erst, wenn das Objekt in der App gespeichert wird. Die Ansicht
   sagt das, rechnet aber bewusst nicht selbst.
4. Ø Rendite und Ø DSCR nehmen den Jahresstand des Jahres, sonst die Kennzahl von heute (so gekennzeichnet). Viele Objekte haben für
   vergangene Jahre keinen Jahresstand.
