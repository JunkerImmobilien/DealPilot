# PDF über den Claude-Connector · Formatierung (v5940, 03.12.2026)

Befund Marcel: Investment Case Parkstr. 9 über MCP `pdf_erstellen` (Prod) „da passt mal gar nichts von der Formatierung“.
Vergleich: kaputt 23 Seiten (MCP), richtig 29 Seiten (Westerfeldstr. 146 aus der App).

## Ursachen, gemessen

| Fehler | Ursache |
|---|---|
| 1 · Inhalt nur 2/3 breit, Kopfbild 2/3 | Chrome verkleinert beim Druck das GANZE Dokument, sobald ein Element breiter als die Seite ist. Im PDF messbar an der Seiten-Transformation: kaputt 2,098, richtig 3,125 (Massstab 0,671). Auslöser beim Parkstr. 9 zwei Tabellenzellen mit `white-space:nowrap` (td.num): Annahmen „Wert-Anker der Wertsteigerung“ (130 Zeichen, Tabelle 1.118 px) und Wert und Zielbild „Mieterhöhung“ (95 Zeichen, Tabelle 968 px). Objektabhängig: Westerfeld hat kürzere Texte und war deshalb heil. Trifft den Knopf der App genauso. |
| 2 · Inhaltsverzeichnis ohne „S. n“ | Die Seitenzahlen setzt der PDF-Dienst. Das tat nur der Weg `html` (Knopf der App, `/rechenkerne/html-pdf`). Der Weg `dok_*` (Connector, Telegram, Rückfall `/rechenkerne/dok-pdf`) druckte im Fenster der App ohne diesen Schritt. |
| 3 · Absender nur „majunker@gmx.net“ | Der Absender kommt aus Einstellungen › Profil, serverseitig in `user_settings` `stammdaten` (konto-stammdaten.js), im Browser `dp_user_settings`. Auf Staging gemessen: das Konto **majunker@gmx.net** hat dort genau `pdf_email = majunker@gmx.net` und sonst nichts, info@junker-immobilien.io hat Junker Solution, Marcel Junker, Anschrift, Telefon. Das PDF zeigt also die Stammdaten des Kontos majunker@gmx.net. Der Dienst nimmt immer das Konto des Zugangs (ctx.userId). Der Score im kaputten PDF (69) weicht ebenfalls vom Staging-Stand des Kontos info@ (75) ab. Prod-Datenbank konnte ich nicht lesen (gesperrt) — bitte unter Einstellungen › Verbundene Apps prüfen, an welchem Konto der Connector hängt. Zusätzlich behoben: der Dienst baute nach 2,5 s Netzruhe, ohne zu wissen, ob Plan (Branding ab `custom_logo`) und Stammdaten schon geladen sind. |
| 4 · Seite 1 endet mittig | Folge von 1 (Deckblatt 297 mm × 0,67). |
| 5 · 23 statt 29 Seiten | Folge von 1, es fehlt kein Abschnitt. Nachher hat derselbe Investment Case 29 Seiten, Inhaltsverzeichnis mit allen 15 Abschnitten. |
| Marktbericht-Wahl | `/objects/history` liefert aufsteigend, `[length-1]` war der neueste, aber der neueste JEDER Stufe. Jetzt übergibt `pdf_erstellen` keine report_id mehr, die App wählt wie überall (marktbericht-profi.js `berichtFuer`, v5840): neuester Stufe-3-Bericht, sonst ab Stufe 2. |

## Änderungen

- `pdf-dienst/server.js` `druckeHtml()` (Z. 133): EIN Druckweg für `html` und alle `dok_*` — frisches Fenster, kein Skript, Netz nur data: und Schriften, Seitenzahlen je Abschnitt ins Verzeichnis, Fusszeile aus `.fuss` (wie dok-weiche.js). Z. 155: Messung jeder Tabelle gegen ihre Seite (A4 hoch 794 px, quer 1123 px), lange Zellen dürfen dann umbrechen, Protokoll nennt die Zelle. Z. 380: wartet auf `DealPilotPlanReady` und `DpKontoStammdaten.fertig()` (höchstens 10 s). Z. 412: `dok_*` druckt über `druckeHtml`. Marktbericht Profi bleibt im App-Fenster (braucht sein Skript EINPASSEN, gemessen 1:1).
- `frontend/js/dp-dokument.js:192` `liste()` und `frontend/js/dp-dokumente.js:122` `tab()`: Text über 40 Zeichen bricht um. Buster v5940 in index.html und den drei Landing-Ladern, `buster-ebenen-pruefen` SAUBER.
- `backend/src/services/mcpWerkzeuge.js:223` (nur `pdf_erstellen`): report_id leer, Prüfung nur noch „gibt es überhaupt einen Bericht“.
- Neu `tools/pdf-dienst-pruefen.mjs` (+ `.live.cjs`): je Art aus `PDF_ARTEN` ein PDF über `telegramPdfService.erzeugen` im Staging-Container, prüft Massstab 1:1 (Transformation im Inhaltsstrom), „S. n“ im Inhaltsverzeichnis (pdftotext), Absender. Gegenprobe: das kaputte PDF aus Downloads → 3× ROT (0,671 · 0 Seitenzahlen · kein Absender), das richtige grün.

## Nachweis Staging (Konto info@junker-immobilien.io, Parkstr. 9)

| Art | vorher | nachher |
|---|---|---|
| investment | 23 S., Massstab 0,671, Verzeichnis leer | 29 S., 1:1, S. 3 bis S. 29, Absender Junker Solution |
| bank | 13 S., 0,671 | 15 S., 1:1, Verzeichnis mit Seiten |
| kurz | 14 S., 0,671 | 15 S., 1:1, Verzeichnis mit Seiten |
| kaufpreisaufteilung, werbungskosten, werbungskosten_anlage_v | 1:1 | 1:1, unverändert |
| marktbericht (Profi) | 1:1 | 1:1, neuester Stufe-3-Bericht |
| trackrecord, bankexport (quer) | 1:1 | 1:1 |

`node tools/pdf-dienst-pruefen.mjs --live --konto=info@junker-immobilien.io --objekt="Parkstr. 9" --absender="Junker Solution"` → Alles grün (zwei Läufe, weil ein paralleler Backend-Neustart den ersten abbrach). Angesehen: Investment S. 1–3, 21–22, 29 · Bankexport S. 1–2 · Anlage V S. 1–2. PDFs in diesem Ordner (nicht committet), `vorher/` = Stand vor dem Umbau.

## Commits (staging)

- `274881f67` v5940 · PDF-Dienst druckt die einheitlichen Dokumente wie der Knopf der App
- `60eba19de` v5940a · Lange Tabellenzellen brechen um
- `508793b6a` v5940b · Tabellen der Dokumente bleiben in der Seite

Ausgerollt: Staging (git pull, `dealpilot-pdf` und `dealpilot-backend` neu gebaut). Prod NICHT.

## Offen

- Prod: an welchem Konto hängt der Connector? Absender kommt aus dessen Einstellungen › Profil.
- Prod-Rollout (pdf-dienst-Container + Backend + Frontend). Auf Prod läuft der PDF-Dienst per eigener Compose-Datei, beim Rollout mitbauen.
- Andere Tabellen mit langen Texten in `td.num` ausserhalb von `liste()`/`tab()` fängt nur das Netz im PDF-Dienst; die Vorschau im Browser (Drucken aus der App) hat das Netz nicht.
