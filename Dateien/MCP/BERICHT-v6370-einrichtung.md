# Bericht v6370 · Einrichtung, Neues Objekt, Quick-Check und Haus-Check geführt im Connector (Claude und ChatGPT)

Stand 06.12.2026, nur Staging (`app.staging.dealpilot.immo/mcp`). Commits `a5cbd778e` (v6370) und v6370a (Feinschliff, Bericht).
Haupt-DB Staging vorher gesichert: `/root/backups/haupt-20261206-1731-v6370.sql.gz` (66 MB, Kopf „PostgreSQL database dump“).
Backend neu gebaut, `/mcp` ohne Token 401, `initialize` meldet 6370. **Nicht auf Prod** (Connector-Pakete warten auf Marcels Test).

Marcel 06.12.2026: „Kann man die Einrichtung und alles auch über den MCP abbilden? Auch das Anlegen der Objekte, also unter Neues Objekt
oder Quick-Check? Und das visualisiert in Claude und ChatGPT, also geführt und auch grafisch optisch dargestellt?“

## 1 · Gemessen vorher

| Bereich | App | Connector bis v6360 |
|---|---|---|
| Einstieg | Start „Womit willst du starten?“ (startbereich.js): Neues Objekt, Quick Boarding, Unterlagen | kein Einstieg, nur einzelne Werkzeuge |
| Einrichtung | Einrichtungsfenster (onboarding.js): Aussehen, Deine Daten, Anlegerprofil, Steuer, Bewertung, Detailgrad, Hilfe | nur `vorgaben_setzen` (Zins, Tilgung, Grenzen), keine Anlegerprofile, keine Steuer, kein Bewertungsprofil, keine Ansicht |
| Neues Objekt | Wahl Vermieten oder Selbst nutzen, dann Quick-Check oder komplettes Objekt | `objekt_gefuehrt` (v6240) nur zum Vermieten, keine Wahl |
| Quick-Check | Quick Boarding, sechs Zahlen | `quickcheck_auswertung` mit Ansicht, aber nicht geführt Schritt für Schritt |
| Selbst nutzen | Haus-Score und Leistbarkeit (eigennutzer-kern.js, Vorschau `eigennutzer`) | nichts |

Befunde aus der Messung, die die Bauart bestimmt haben:
- **Eine „Linie“ oder „Nutzung“ fragt das Einrichtungsfenster nicht.** Die Nutzung fragt die App je Objekt (Fenster „Wofür ist das Objekt?“).
- **Aussehen (`dp_layout`) und Detailgrad (`dp_detailgrad_zuletzt`) liegen nur im Browser**, nicht am Konto. Der Connector kann sie nicht
  setzen, ohne einen zweiten Speicher zu erfinden. Er verlinkt sie in die App. Ebenso Name und Anschrift für PDFs (persönliche Daten) und das
  zu versteuernde Einkommen (Entscheidung v6000: Einkommensdaten nur in der App).
- Am Konto liegen Investmentprofil, Anlegerprofil-Set und Bewertungsprofil (`user_settings browser_vorgaben`, vorgaben-sync.js, Server gewinnt
  beim Laden). Genau dort schreibt der Connector, über denselben Blob wie `flowProfil` und `steuerung`.
- Die Anlegerprofile (`DpStandardKarten.SETS`) standen nur im Frontend. Sie werden jetzt von `tools/frontend-konstanten.mjs` geerntet,
  dazu die Risikotexte je Profil (`onboarding.js GRENZEN`). Keine Abschrift.

## 2 · Neu

**Eine Ansicht `ui://dealpilot/start-v6370.html`** (`services/mcp/ui/start.html`) in einer Bildsprache (Obsidian-Kopf mit Runway-Linie, Gold,
Creme, Karten, Score-Dial mit Stufe aus ScoreTier). Whitelabel: Markenname und Akzent des Partners aus `resellerBrandLookup`, dann „Plattform
DealPilot“. Läuft in Claude (MCP Apps) und ChatGPT (`window.openai`, auch `openai:set_globals`), jede Art auch als Text mit Tabellen.

| Werkzeug | Stufe | was |
|---|---|---|
| `dealpilot_start` | lesen | drei Wege als Wahlkarten (Einrichten, Neues Objekt, Quick-Check), Stand des Kontos, Unterlagen-Hinweis |
| `einrichtung_gefuehrt` | lesen | Schrittleiste wie das Einrichtungsfenster, Anlegerprofile als Karten mit Zielwerten, Selbst festlegen (Zins Markt oder eigen, Zinsbindung, Zinsstufe, Tilgung, Eigenkapital, LTV, Mietausfall, Mindest-DSCR), Steuer, Bewertungsprofile (alle sechs, Vorschlag aus dem Anlegerprofil), Verbindungen nur als Stand mit Link, Zusammenfassung alt und neu, am Ende EINE Rückfrage |
| `einrichtung_speichern` | schreiben | Tor mit Einmal-Token (bestaetigung.js, VORSCHAU 'fn'), schreibt Investmentprofil, `dp_std_set`, `dp_dealscore2_preset` (löscht eigene Gewichte wie `DealScore2.setActivePreset`), Risikotext |
| `objekt_neu` | lesen | Vermieten oder Selbst nutzen (gesperrt mit Grund ohne Vorschau), dann Quick-Check bzw. Haus-Check oder komplettes Objekt |
| `quickcheck_gefuehrt` | lesen | sechs Pflichtangaben des Quick-Checks (aus `pflichtPruefen`) nacheinander oder auf einmal, dann derselbe Werkzeugeintrag wie `quickcheck_auswertung` (mit der MPI-Hülle, wenn am Konto an), Score-Dial, Ampeln, Zielkaufpreis bzw. im Bestand „Halten und optimieren“, „Als Objekt anlegen“ über `quickcheck_uebernehmen` |
| `haus_check` | lesen | Selbst nutzen: Eigennutzer-Kern der App (`rechneDemo`), Marktdaten über `marketStats.schnellcheckDaten` (derselbe Weg wie die App), Marktzins wie der Quick-Check. Netto-Einkommen freiwillig, steht nicht in der Ausgabe, wird nicht gespeichert. Nur mit Vorschau `eigennutzer` |
| Prompt `dealpilot_starten` | | Einstieg mit den drei Wegen |

Erweitert, nicht neu gebaut: `objekt_gefuehrt` (v6240) und `objekt_anlegen` kennen `nutzung: eigen` und setzen `_nutzung` (dasselbe Feld wie der
Umschalter im Reiter Objekt), nur mit Vorschau `eigennutzer` (`vorschau.darf`, in vorschau-funktionen.json eingetragen).
Werkzeuge in tools/list: 107 (vorher 101).

## 3 · Bilder (Dateien/MCP/v6370/, gestellte Daten aus den echten Werkzeugen)

| Bild | zeigt |
|---|---|
| `start-390.png`, `start-1280.png`, `start_marke-390.png` | Start mit drei Wahlkarten, Whitelabel-Kopf (Muster Immobilien, Akzent blau) |
| `einr_anleger-390.png`, `einr_anleger-1280.png` | Schrittleiste, Anlegerprofile mit Zielwerten |
| `einr_bewertung-390.png`, `einr_verbindungen-390.png` | Bewertungsprofile mit Feinjustierung, Verbindungen nur als Stand |
| `einr_zusammenfassung-390.png`, `einr_gespeichert-390.png` | Zusammenfassung alt und neu, „Speichern“, danach „Gespeichert“ |
| `neu_wahl-390.png`, `neu_eigen-390.png` | Neues Objekt: Nutzung und Ziel als große Karten |
| `qc_schritt-390.png`, `qc_ergebnis-390.png`, `qc_ergebnis-1280-dunkel.png`, `qc_bestand-390.png` | Quick-Check Schritt, Ergebnis mit Score-Dial und Ampeln, dunkel, Bestand |
| `haus_schritt-390.png`, `haus_ergebnis-390.png`, `haus_ergebnis-1280.png` | Haus-Check Schritt, Ergebnis mit Haus-Score, Teilen und Leistbarkeits-Ampel |

## 4 · Nachweis

| Prüfer | Ergebnis |
|---|---|
| `tools/mcp-einrichtung-pruefen.mjs` (neu) | **153** ohne DB über `mcpRpc.bearbeiten` (derselbe Weg wie /mcp): Werkzeuge, Ansicht, Prompt; Anlegerprofile == `standardwerte-karten.js` Zeile für Zeile; Schreiben nur mit Token, nicht ohne, nicht mit geänderten Angaben, nicht zweimal, nicht mit dem Token eines anderen Kontos oder einer anderen Verbindung; App übernimmt beim Laden (`vorgaben-sync.js zusammenfuehren`); Quick-Check geführt == `quickcheck_auswertung` == App-Messung (4 Fälle, Score und ganze Auswertung); Haus-Check == frisch geladener `frontend/js/eigennutzer-kern.js`; Ansicht im Sandbox-Rahmen (Chrome headless, eigenes Profil, CSP wie `_meta.ui.csp`) 15 Fälle × 390/1280 × hell/dunkel ohne Konsolenfehler, CSP-Sperre, Überlauf, abgeschnittene Karten und Gedankenstrich; Klickproben (Speichern sendet den Token erst nach dem Klick), zwei Gegenproben |
| dasselbe `--live` | **22** im Staging-Container, zwei Testkonten @mcp-einrichtung-pruefer.dealpilot.test über OAuth: Einrichtung gespeichert und von `flowProfil` so gelesen, fremder Token abgewiesen, Quick-Check geführt == Auswertung (Score 22 und 30 wie die App am 04.12.), Haus-Check mit echten Marktdaten (Haus-Score 49 Schwach, Zins 4,45 % tagesaktuell, Mietspiegel), selbst genutztes Objekt nach dem Ja angelegt, ohne Vorschau gesperrt, abgeräumt (0 Konten) |
| mcp-pruefen 162, mcp-visuell 176 (live 203), mcp-gefuehrt 49 (live 49), mcp-chatgpt 22 (live 49), mcp-bestaetigung 80, mcp-werkzeuge 83, mcp-integrationen 95, mcp-mieterhoehung 52, mcp-akquise 124, mcp-makler 101, hub-linien 36, eigennutzer 101, score-ketten 442, vorschau, buster-ebenen, prompt-lecks, frontend-konstanten --pruefen | grün |
| mcp-quickcheck | 61/62, der rote Punkt („quickcheck-app.html lädt qc-auswertung.js“) ist **vorbestehend** auf origin/staging (schon in BERICHT-v6240 und BERICHT-CHATGPT so vermerkt), nicht angefasst |

## 5 · Entscheidungen für Marcel

1. **Selbst nutzen plus Quick-Check** gibt es in der App nicht (ausgegraut). Im Connector führt diese Wahl zum **Haus-Check** (Eigennutzer-Kern,
   nur Vorschau-Konten). So lassen oder wie die App sperren?
2. **Aussehen und Detailgrad** liegen nur im Browser. Sollen sie ans Konto (dann auch über Claude setzbar und auf jedem Gerät gleich)? Das wäre
   eine Produktänderung an vorgaben-sync.js, nicht gebaut.
3. Ein offenes DealPilot-Fenster übernimmt die neue Einrichtung beim nächsten Laden. Schreibt ein alter offener Tab vorher seinen ganzen Stand,
   gewinnt der Tab (wie heute bei Hub und Flow). Der Connector sagt deshalb „einmal neu laden“.

## 6 · Abnahme für Marcel (Staging-Connector in Claude oder ChatGPT, nach „Refresh“ der Werkzeugliste und neuem Chat)

1. „Starte DealPilot.“ (oder Prompt „DealPilot starten“) → drei Wahlkarten.
2. „Richte DealPilot für mich ein.“ → Schrittleiste, Karte „Vorsichtig“ anklicken, Weiter, Steuer, Bewertung, Zusammenfassung alt und neu,
   „Speichern“ → danach in der App unter Einstellungen › Standardwerte prüfen (Fenster neu laden).
3. „Ich will ein neues Objekt anlegen.“ → Vermieten oder Selbst nutzen, dann Quick-Check oder komplettes Objekt (geführte Eingabe mit Fortschritt).
4. „Mach mit mir einen Quick-Check, frag mich die Zahlen einzeln ab.“ → sechs Schritte, Score-Dial, Ampeln, Zielkaufpreis, „Als Objekt anlegen“.
5. „Mach einen Quick-Check für meine Wohnung im Bestand …“ → „Halten und optimieren“ statt Zielkaufpreis.
6. „Wir wollen selbst einziehen, können wir uns das Haus leisten?“ → Haus-Check (dein Konto hat die Vorschau).
7. Im Partner-Konto mit Whitelabel: Kopf mit Partnername und Partnerfarbe.
