# Bericht v6270: Skill „DealPilot und ViVi“ für Abrechnungen

Stand 06.12.2026, nur Staging (`8152f7cab`, `v6270a`). Auftrag Marcel 06.12.2026: *„Man könnte einen Skill bauen, der unseren MCP und den von ViVi nimmt, und dann können wir in Kombi die Abrechnungen und so machen. Ist das sinnvoll? Dann musst du den bereitstellen und auch unter Verbindungen bzw. MCP angeben, mit Anleitung.“*

## 1 · Befund mit Quellen

**ViVi hat einen eigenen MCP-Server.** `https://mcp.vivi-immo.de/mcp`, Anmeldung OAuth, eingerichtet im Hauptkonto von ViVi unter Einstellungen › Integrationen › „MCP-Verbindung“, ohne Aufpreis und ohne ViVi-Credits.
- Produktseite: https://www.vivi-immo.de/funktionen/chatgpt-claude-integration/
- Hilfe mit Schritten für Claude und ChatGPT: https://www.vivi-immo.de/kb/ki-vivi-per-chatgpt-claude.html
- Rechte laut Zustimmungsseite: lesen „Immobilien, Kosten und Einnahmen“, schreiben „Mietzahlungen und Kosten verwalten“, „Neue Objekte und Einheiten anlegen“, dazu Darlehen korrigieren, Mietverhältnis beenden, Zähler tauschen, Mieterkonto abrufen. Löschen und alles, was eine Mail an Mieter auslöst, nur mit Bestätigung.
- **Werkzeugnamen veröffentlicht ViVi nicht.** Deshalb nennen Skill und Prompt die ViVi-Werkzeuge nur nach Inhalt.
- Daneben eine Kunden-API v1.5.0 (`Dateien/Architektur/vivi/vivi-openapi-v1.json`, die wir schon nutzen). Sie kennt Mietzahlungen (`/rental-payments`), Mieterkonto, Kosten, Einnahmen, Steuerübersicht Anlage V, AfA, Zähler, Verträge, Belege, aber **keinen Endpunkt für die Nebenkostenabrechnung selbst**. Die erstellt ViVi in der App (Funktion Nebenkostenabrechnung mit Mieterbrief).

**Unser Connector heute (nur lesen):** `vivi_einheiten` (Mietverhältnisse, Vorauszahlung, Mietverlauf, letzte Erhöhung, Kaution), `vivi_belege` (Summen je Zeile der Anlage V, Posten je Kostenart, Belegliste mit Zahlstatus), `vivi_vorgaenge`, `vivi_handwerker`, `vivi_darlehen` (Restschuld, Zinsen und Tilgung eines Jahres), dazu `belege_liste` und `steuer_checkliste` mit dem ViVi-Abgleich. Nur für verknüpfte Objekte, Plan-Merkmal `vivi` ab Investor, Mieter abgekürzt.

**Was für „Abrechnungen“ fehlte:** kein Ablauf, der beide Seiten zusammenbringt. Mietzahlungen je Monat und das Mieterkonto liest unser Connector nicht, der von ViVi schon. Die Nebenkostenabrechnung selbst kann keiner der beiden Connectoren erzeugen, nur ViVi in der App.

## 2 · Bewertung: sinnvoll, ja

- Die Arbeit ist echt zweiseitig: ViVi kennt Buchungen, Zahlungen und Mieter, DealPilot kennt Flächen, Umlage, AfA, Darlehen, Steuerwerte, Mietspiegel. Kein System allein kann die Prüfung machen.
- Kein neues Werkzeug nötig: ViVi bringt Mietzahlungen und Mieterkonto über den eigenen Connector, wir bringen den Rest. Ohne ViVi-Connector reicht unser `vivi_*` für alles außer den Monatszahlungen.
- Mehrwert je Ablauf: **Nebenkosten prüfen** (nicht umlagefähige Posten, Sprünge, Frist 12 Monate, Vorauszahlung je Wohnung), **Anlage V** (ViVi gegen DealPilot je Zeile, AfA und Zinsen aus DealPilot), **Mieteingänge gegen Soll** (nur mit ViVi-Connector monatsgenau), **Mieterhöhung** (ViVi-Mietverlauf plus Mietspiegel und Kappung aus DealPilot), **Jahresabschluss je Objekt** (beides zusammen, Werte über `jahresabgleich_gefuehrt` in DealPilot).
- Grenze: der Skill prüft und bereitet vor. Die Abrechnung an die Mieter und die Steuererklärung bleiben bei ViVi bzw. der Steuerberatung.

## 3 · Gebaut

| | |
|---|---|
| Skill | `Dateien/MCP/skills/dealpilot-vivi/SKILL.md` (Frontmatter name, description 622 Zeichen) und `referenz/ablaeufe.md` mit den fünf Abläufen, Regeln: Zahlen nur aus Werkzeugen mit Herkunft, Schreiben nur nach Ja (auch in ViVi), keine Steuer- und Rechtsberatung, Mieter nur abgekürzt, Quellen nur DealPilot, ViVi, ImmoMetrica, ohne „–“ und „;“ |
| ZIP | `frontend/downloads/dealpilot-vivi-skill.zip` (14.075 Bytes), gebaut mit `node tools/skill-zip-bauen.mjs dealpilot-vivi`, bitgenau reproduzierbar. **Mit `git add -f`**, weil `.gitignore` `dealpilot-v*.zip` die Datei sonst schluckt |
| MCP-Prompt | `abrechnung_mit_vivi` (ablauf, objekt, jahr) in `services/mcp/prompts.js`, derselbe Ablauf für Claude und ChatGPT. Ohne ablauf fragt Claude nach |
| App | Einstellungen › Account & Sicherheit › „Skill für Abrechnungen mit ViVi“ mit „Skill herunterladen“ und „So fügst du ihn hinzu“. Im Fenster „DealPilot mit Claude verbinden“ Abschnitt mit fünf Schritten. `mcp-apps.js?v=v6270a` |
| Pilot | Eintrag `vivi_abrechnung` in `tools/claude-pilot-tabelle.mjs`. **`frontend/js/claude-pilot-wissen.js` ist NICHT neu erzeugt**: der Erzeuger schreibt nur ohne ROT, und drei Werkzeuge des ImmoMetrica-Strangs (`immometrica_angebote`, `immometrica_kontingent`, `immometrica_abruf_automatik`) haben noch keinen Eintrag. Wer die nachträgt, erzeugt die Datei neu, dann kommt der ViVi-Eintrag mit |
| Doku | `Dateien/MCP/ANLEITUNG-SKILL-VIVI.md`, Zeile in `ANLEITUNG.md` und `FUNKTIONSMATRIX.md` |

## 4 · Nachweis

- `mcp-integrationen-pruefen` 91 grün (12 neu: Prompt je Ablauf mit vorhandenen Werkzeugen und Kundentext, Skill-Kopf, Skill-Werkzeuge vorhanden, ZIP-Inhalt, ZIP passt bitgenau zur Quelle). `--live` gegen Staging 116 grün, neu: Skill-ZIP ausgeliefert. Dabei einen alten roten Punkt behoben: der Live-Prüfer erwartete `sprung.js?v=v5990`, index.html lädt seit v6210 `v6210`. Jetzt liest er den Buster aus index.html.
- `mcp-pruefen` 162, `mcp-werkzeuge-pruefen` 83, `mcp-chatgpt-pruefen` 22, `mcp-jahresabschluss-pruefen` 140, `mcp-gefuehrt-pruefen` 49, `vivi-pruefen` 406, `vivi-copilot-pruefen` 47, `vivi-belege-fuehrung-pruefen` 69, `vorschau-pruefen`, `buster-ebenen-pruefen` alle grün.
- Staging: `prompts/list` im Container führt `abrechnung_mit_vivi`, ZIP mit 200 `application/zip`, bitgleich mit dem Repo.
- Headless-Chrome, eigenes Testkonto (`anlage-v@anlage-v-pruefung.dealpilot.test`, danach abgeräumt), 1280 und 390: Fenster mit Skill-Abschnitt offen, fünf Schritte, Link lädt das ZIP, kein Querscrollen. Einstellungen: Karte da, „So fügst du ihn hinzu“ öffnet das Fenster am Skill-Abschnitt. Bilder `Dateien/MCP/v6270/`. Danach den Download-Link im Fenster im DealPilot-Stil gesetzt (war Browser-Blau, v6270a).
- **Nicht geprüft:** das Hochladen in Claude und ein Lauf mit dem echten ViVi-Connector (kein ViVi-Konto in diesem Auftrag). Abnahmepunkt unten.

## 5 · Abnahme für Marcel

1. Staging, Einstellungen › Account & Sicherheit › „Skill herunterladen“. Datei `dealpilot-vivi-skill.zip`.
2. Claude › Einstellungen › Fähigkeiten › Skills › „Skill hochladen“, ZIP wählen. `dealpilot-vivi` muss eingeschaltet in der Liste stehen.
3. In Claude sind DealPilot (Staging oder Prod) und ViVi verbunden (`https://mcp.vivi-immo.de/mcp`). Fragen: „Prüf meine Nebenkostenabrechnung 2025 für Objekt 2026-1006“ und „Bereite die Anlage V 2025 vor“. Erwartet: Claude zeigt die Zuordnung DealPilot und ViVi, rechnet nur mit Werkzeugzahlen, nennt die Herkunft, endet mit dem Satz ohne Beratung, schreibt nichts ohne Ja.
4. In ChatGPT oder Claude ohne Skill: Ablauf „Abrechnung mit ViVi“ aus dem DealPilot-Connector wählen.
5. Sagen, welche Werkzeugnamen der ViVi-Connector in Claude zeigt. Dann kann der Skill sie beim Namen nennen (genauer).

## 6 · Offen

- Prod: nicht ausgerollt (Auftrag). Geht mit dem nächsten Rollout.
- Optional, wenn ein Kunde keinen ViVi-Connector verbinden will: ein Lese-Werkzeug `vivi_mietzahlungen` über `/rental-payments` (Soll, Ist, offen je Monat), gleiche Rechte und Abkürzung wie die übrigen `vivi_*`. Heute nicht gebaut, weil ViVi das selbst liefert.

## Nachtrag v6280 bis v6280b: auch unter Start › Verbindungen

- Zeile „ViVi in Claude/ChatGPT“: Adresse `https://mcp.vivi-immo.de/mcp`, „Adresse kopieren“, Pille „ViVi in DealPilot verbunden“ bzw. „nicht verbunden“ / „ab Investor“ (aus `/vivi/verbindung`, derselbe Abruf wie die ViVi-Zeile).
- Zeile „Skill für Abrechnungen mit ViVi“: „Herunterladen“ (dasselbe ZIP) und „Anleitung“ (dasselbe Fenster, Abschnitt Skill offen).
- Adresse und ZIP nur in `mcp-apps.js` (`DpMcpApps.VIVI_MCP`, `DpMcpApps.skillZip`), Prüfer `mcp-integrationen-pruefen` 94 (+3).
- Gemessen bei 1280 und 390 im Headless-Chrome, Bilder `Dateien/MCP/v6280/`. Kopieren ohne Zwischenablage-Recht markiert die Adresse statt eines `prompt()`.
