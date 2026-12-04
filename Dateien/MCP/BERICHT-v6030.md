# v6030 · Investor Deal Score in zwei Teilen, Steuerverlauf, Objekt-Cockpit, Jahresabschluss, Hochladen im Chat-Fenster

Stand 04.12.2026. Code-Commit `abd759e4f`, Staging: `git pull --ff-only`, `docker compose -f docker-compose.prod.yml up -d --build backend`,
Migration 143 angewendet (Sicherung vorher `/root/backups/haupt-20261204-0638-v6030.sql.gz`, 66 MB, angesehen), Container meldet `SERVER_VERSION 6030`.
**Prod nicht angefasst**, in keine Prod-Datenbank geschrieben.

Marcels Rückmeldung nach dem Test (04.12.2026): Investor Deal Score statt normalem Deal Score, Grafiken aus Steuer und Objekt-Cockpit,
Jahresabschluss über Claude mit Unterlagen, und: „haben wir die Möglichkeit, wenn wir die Dokumente hochladen und dieses Fenster aufgeht,
dass die auch dort hochgeladen werden bei uns?“

## 1 · Score: nur der Investor Deal Score, in zwei Teilen

**Gemessen, wie die App entscheidet:** die Seitenleiste (`frontend/js/calc.js`, v5730/v5750) zeigt den Investor Deal Score, wenn das Plan-Merkmal
`deal_score_v2` gesetzt ist (Investor, Pro, Business; Free hat `demo`), sonst (Starter) den DealPilot-Score. Das Investment-Case-PDF
(`dp-dokumente.js`, „Auf einen Blick“, `idsGruppen`) zeigt den Investor Deal Score als Gesamtwertung mit Investment- und Finanzierungs-Score und den
Gruppen mit Kennzahlen. Die zwei Teile sind **nicht** am Objekt gespeichert: Seitenleiste, Portfolio-Cockpit (`dashboard.js _zweiJeObjekt`) und PDF
teilen die gespeicherten Kategorien `_ds2_categories` mit `DealScore2._zweiScores()` auf.

**Umsetzung, ohne eigene Rechnung:**
- `frontend/js/dealscore2.js` ist jetzt in die Spiegelung der Rechenkerne aufgenommen (`tools/rechenkerne-spiegeln.mjs`, `backend/src/generated/rechenkerne/dealscore2.js`).
- `backend/src/services/rechenkerne.js:238` `ds2Konfig(keys)`: die Bewertungsvorlage des Kontos mit genau der `loadConfig()` der App, aus den Schlüsseln
  `dp_dealscore2_preset` / `dp_dealscore2_config` in `user_settings browser_vorgaben` (`flowProfil.js` reicht sie jetzt als `profil.ds.ds2` mit).
  Der Kern liest keine Einstellungen, er bekommt sie als Parameter.
- `backend/src/services/mcp/visuell.js:130` `zweiTeile()`: **Gesamtwertung = gespeicherter `_ds2_score`** (dieselbe Zahl wie Seitenleiste, Karte, PDF),
  Investment- und Finanzierungs-Score und ihre Gruppen aus `_zweiScores` auf den gespeicherten Kategorien, DSCR wie `dashboard.js` (`Dscr.ausGespeichert`),
  Darlehen d1 + d2 + weitere. Kennzahlen je Gruppe mit Wert und Punkten aus `breakdown` (wie `idsGruppen`).
- `visuell.js:167` `scoreBlock`: im Investor-Plan mit gerechnetem Investor Deal Score `anzeige: 'investor'`, der DealPilot-Score steht dann **nicht** im
  Ergebnis (`ausgeblendet`, keine Zahl), auch nicht Teilscores, Hebel und Heuristik-Empfehlung des DealPilot-Scores. Empfehlung kommt aus dem Investor-Kern
  („Kaufen“, „Objekt passt, Finanzierung umbauen“ …). Starter bzw. nicht gerechneter Investor-Score: wie bisher der DealPilot-Score.
- Gilt in `objekt_steckbrief`, `score_detail`, `objekte_vergleich` (Spalten Investor, Investment, Finanzierung) und im neuen `objekt_cockpit`.
  Ansicht: drei Ringe (Investor Deal Score, Investment, Finanzierung), zwei Karten mit Gruppen und Kennzahlen (`ui/auswertung.html` `investorTeil` Z. 167).
- Gemessen: Steckbrief, Score und Vergleich ergeben genau `DealScore2.compute()` der App (Gesamt, Investment, Finanzierung, Gruppen, Anteile).

**Grenze:** `_zweiScores` bekommt den Marktwert nicht (wie im Portfolio-Cockpit). Ist ein Darlehen höher als der Marktwert, kann die App im Reiter
Bewertung den Finanzierungs-Score enger begrenzen. Die Gesamtwertung ist davon nicht betroffen (gespeichert).

## 2 · Grafiken aus Steuer und Objekt-Cockpit

| Werkzeug | Ansicht | Quelle (gespeichert) | weggelassen, weil nur im Browser |
|---|---|---|---|
| `steuer_verlauf` {id, von?, bis?} (`jahr.js:124`) | Ergebnis V+V je Jahr mit Wendepunkt, Steuerwirkung je Jahr, Einnahmen gegen Werbungskosten, Werbungskosten nach Gruppe (gestapelt), Tabelle | `tax_records` je Jahr (beim Speichern aus `tax.js _computeYearTotal`, dieselbe Quelle wie `steuer-verlauf.js`), Steuerstand aus `_jahre`; Gruppen = Summen der gespeicherten Posten, Werbungskosten gesamt = Einnahmen − Ergebnis, Rest als „weitere Angaben der Anlage V“; Wendepunkt wie `steuer-verlauf.js` v2946; Zinsbindung und § 23 aus Kaufdatum | Cashflow nach Steuern je Jahr (`State.cfRows`) |
| `objekt_cockpit` {id} (`jahr.js:180`) | Kaltmiete Plan gegen Ist, Restschuld Plan gegen Ist, Mietentwicklung (Bestand, Mieterhöhung, Zielbild), Tilgung bis Zinsbindungsende, Steuer je Jahr, Soll/Ist, Hausgeld, offene Punkte, Score | Plan = `_ankauf.plan` (beim Ankauf eingefroren), Ist = `_jahre` (`nkm_j`, sonst `nkm_j_vivi`, `rs_ist`) wie `jahresbuch.js`, `soll_ist_lesen`, `_potenzial`, `_kpis_rs_bindung`, `hg_ul`/`hg_nul` und Hausgeld-Unterlagen, `portfolio_todos` | heutige Projektion je Jahr, Ist-Miete aus der Projektion, Hausgeld-Ist (steht in der Jahresabrechnung) |

Bildschirmfotos (lokal gerendert, erfundene Daten): `Dateien/MCP/v6030/steuerverlauf-1280.png` / `-390.png`, `cockpit-*.png`, `steckbrief-investor-*.png`, `score-investor-*.png`, `vergleich-investor-*.png`.

## 3 · Jahresabschluss über den Connector

Gemessen: der Assistent der App (`frontend/js/jahresabschluss.js`) hat fünf Schritte je vergangenem Jahr (Miete, Wert, Haus & Belege, Steuer, Festschreiben),
Festschreiben schreibt `_jahre[J].fest` mit `fest_protokoll` (`jahresbuch.js festSetzen`), der Steuerstand `_jahre[J].steuer_status` (`statusSetzen`).

- `jahresabschluss` {jahr?, id?} (`jahr.js:241`, ohne Jahr das Vorjahr): je Bestandsobjekt bzw. Portfolio die fünf Schritte mit Stand, die Steuer-Checkliste
  (v5930), die Jahreszahlen (Steuerverlauf und Jahresbuch: Einnahmen, Werbungskosten, Ergebnis, Steuerwirkung, Miete Plan/Ist), **die Unterlagen, die fehlen**
  (Zinsbescheinigung, Rechnungen, Hausgeld-Jahresabrechnung, Grundsteuerbescheid, Versicherung …) und je Objekt der Hochlade-Weg
  `unterlagen_hochladen {id, jahr}`. Den Schritt Wert setzt der Nutzer in der App (dort braucht er den Marktbericht), er steht als „in der App“.
- `jahresabschluss_festschreiben` {id, jahr, schritte?, steuerstand?} (`jahr.js:295`): nur vergangene Jahre, nur über die Einmal-Bestätigung
  (`bestaetigung.js` VORSCHAU `fn`), Rückfrage mit Objekt, Jahr und Schritten, Protokoll „DealPilot für Claude“, Version wird geprüft. Freigeben nur in der App.
- `unterlagen_hochladen` hat jetzt `jahr` (nur mit `id`): die Originale gehen **gleich in die Ablage dieses Objekts** mit diesem Jahr (sonst wie bisher erst bei der Übernahme).
- Ansicht: je Objekt Schrittleiste, Zahlen, „Fehlt noch“, Knöpfe „Unterlagen hier hochladen“, „Jahr festschreiben“, „Im Cockpit öffnen“. Schreibende Knöpfe
  zeigen erst die Rückfrage in der Karte, erst der Klick auf „Ja, ausführen“ sendet `naechster_aufruf`.
- MCP-Prompt „Jahresabschluss“ (`prompts.js`). Werkzeugpflege „Wann nehmen / Wann nicht“ für alle vier Werkzeuge (`pflege.js`).

## 4 · Hochladen im Chat-Fenster: geht, mit einer offenen Abnahme

**Antwort: technisch ja, gebaut. Ob claude.ai es für einen eigenen Connector zulässt, muss im echten Client abgenommen werden. Der Link bleibt als Rückfall.**

Recherche:
- MCP-Apps-Spezifikation 2026-01-26 ([apps.mdx](https://github.com/modelcontextprotocol/ext-apps/blob/main/specification/2026-01-26/apps.mdx)): die Ansicht läuft in
  einer Sandbox mit `allow-scripts` und `allow-same-origin`. Netzwerkzugriffe (fetch, XHR) nur zu Ursprüngen, die die Ressource in `_meta.ui.csp.connectDomains`
  nennt, ohne Angabe gar keine. Zu Datei-Eingaben sagt die Spezifikation nichts, ein `<input type=file>` braucht keine eigene Sandbox-Erlaubnis.
- Claude: Ansicht unter `<hash>.claudemcpcontent.com` ([CSP und CORS](https://apps.extensions.modelcontextprotocol.io/api/documents/csp-and-cors.html),
  [Embedded sites](https://claude.com/docs/connectors/building/mcp-apps/embedded-sites)). Ob claude.ai die `connectDomains` eines **eigenen** Connectors
  übernimmt, ist nicht dokumentiert (zu `frameDomains` gab es einen Fehler, als behoben gemeldet). Deshalb Abnahmepunkt.
- ChatGPT: `_meta.ui.csp.connectDomains` wird unterstützt, dazu gäbe es `window.openai.uploadFile` ([Apps SDK Reference](https://developers.openai.com/apps-sdk/reference)).
  Nicht angebunden, der eigene Weg funktioniert in beiden.

Bauweise:
- `unterlagen_hochladen` erzeugt neben dem Link einen **zweiten Schlüssel für denselben Vorgang** (gleiche 30 Minuten, gleiches „einmal“: wer zuerst hochlädt,
  Seite oder Fenster, belegt ihn), gespeichert nur als SHA-256 (`mcp_einlesen.fenster_hash`, Migration 143). Adresse und Schlüssel stehen **nur in `_meta`**
  (`dealpilot/hochladen`), nie im Text oder im structuredContent, also nicht beim Modell.
- Ansicht `ui://dealpilot/hochladen-v6030.html` (dieselbe Datei wie die Auswertung, `ANSICHT_FUER` in `visuell.js:464`), `connectDomains` = nur der eigene
  DealPilot-Ursprung (`ressourceLesen` Z. 492). Datei-Wahl, Prüfung von Anzahl, Typ, Größe im Fenster, `fetch` mit Kopf `X-DP-Fenster`, `credentials: 'omit'`,
  danach Fortschritt je Datei (Art, Ordner, abgelegt), Knopf „Im Chat weitermachen“. Fehlt `_meta` oder scheitert die Verbindung: Hinweis und Knopf zur Hochlade-Seite.
- Route `POST/GET /api/v1/mcp-einlesen/fenster` (`dokumente.js:809`, eingehängt in `index.js:56` vor dem allgemeinen `cors()`): ohne Anmeldung, Berechtigung ist
  allein der Schlüssel im Kopf (nie in der Adresse, also in keinem Zugriffsprotokoll). CORS nur für `https://*.claudemcpcontent.com`, `*.oaiusercontent.com`,
  `*.openai.com` und `MCP_FENSTER_HERKUNFT`, dazu `Origin: null` (abschaltbar mit `MCP_FENSTER_NULL=aus`), andere oder fehlende Herkunft 403. Keine Cookies,
  kein `Allow-Credentials`. Größen, Typen, Anzahl, Verarbeitung und Vorschau-Sperre `mcp` wie die Hochlade-Seite (dieselben Funktionen), eigener Limiter 30 je Minute.

**Wohin die Dateien gehen:** in jedem Fall in die DealPilot-Ablage, Ordner nach Art (Belege, Verträge, Exposé …), auch über den Link. Mit `jahr` und Objekt
gleich in die Ablage dieses Objekts mit dem Jahr, sonst „ohne Objekt“ bis zur Übernahme (`einlesen_uebernehmen`). Auf Staging gemessen: eine Rechnung aus dem
Fenster in 2 s gelesen, „Rechnung / Beleg“, Ordner Belege, im Objekt, Jahr 2025.

## 5 · Prüfungen

| Prüfer | ohne DB | --live Staging |
|---|---|---|
| `mcp-jahresabschluss-pruefen` (neu) | 49 grün | 73 grün |
| `mcp-visuell-pruefen` (Investor statt Deal Score, A2) | 56 grün | 76 grün |
| `mcp-pruefen` | 149 | 217 |
| `mcp-werkzeuge-pruefen` | 62 | 86 |
| `mcp-bestaetigung-pruefen` (Festschreiben aufgenommen) | 62 | 84 |
| `mcp-dokumente-pruefen` | 71 | 111 |
| `mcp-integrationen-pruefen` | 77 | 101 |
| `mcp-mietspiegel-pruefen` | 21 | 103 |
| `mcp-schwaerzen-pruefen` | 69 | |
| `rechenkerne-spiegeln --pruefen`, `score-ketten-pruefen` (216), `zwei-scores-pruefen`, `vorschau-pruefen`, `ki-deckel-pruefen` | grün | |

Live gemessen u. a.: Steckbrief (Pro) zeigt nur den Investor Deal Score 66 in zwei Teilen; `steuer_verlauf` == eingefügte `tax_records`; Cockpit Plan gegen Ist;
Festschreiben ohne Bestätigung schreibt nichts, mit Bestätigung genau Miete und Steuer mit Protokoll; laufendes Jahr abgewiesen; Fenster: OPTIONS 204 mit genau
dem Ursprung und ohne Credentials, fremde oder fehlende Herkunft 403, ohne oder falscher Schlüssel 404, ZIP 400, 21 MB 413, PDF 202, zweites Mal 410;
Hochlade-Seite verlangt weiter die Anmeldung. Testkonten abgeräumt (auch die Ablage).

Bildschirmfotos 1280 und 390 px: `Dateien/MCP/v6030/*.png` (390 px ohne waagrechtes Scrollen, im 390-px-Rahmen gerendert).

## 6 · Offen

1. **Abnahme in Claude (eigener Connector, Staging):** zeigt claude.ai die Ansicht, lässt es `fetch` zum DealPilot-Ursprung zu (connectDomains), öffnet die Datei-Wahl,
   kommen `_meta` und die Ergebnisse eigener Knöpfe (tools/call aus der Ansicht) an. Wenn nicht: der Link funktioniert wie bisher.
2. Gleiche Abnahme in ChatGPT.
3. Cashflow nach Steuern je Jahr und die heutige Projektion je Jahr gibt es erst, wenn `calc.js projectAll` gespiegelt wird (eigenes Paket).
4. Hausgeld Ist je Jahr: nur über die eingelesene Jahresabrechnung in der App.
5. Prod: nicht ausgerollt. Für Prod braucht es Migration 143 (Rebuild) und die Abnahme oben.
