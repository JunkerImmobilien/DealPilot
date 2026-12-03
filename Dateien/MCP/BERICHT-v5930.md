# v5930 · DealPilot für Claude: Belege und Unterlagen lesen, Steuer-Checkliste, kurze Zustimmung

Stand 03.12.2026. Staging ausgerollt (Commit `9a1d647cc`, Backend neu gebaut, Migration 141 angewendet, Sicherung `/root/backups/haupt-20261203-1311-v5930.sql.gz`, 66 MB). Prod nicht angefasst.

Marcel 03.12.2026: „ja top dann so umsetzen“ (Claude geht Rechnungen mit Posten und Summen sowie Verträge durch, ohne personenbezogene Daten). Zwei Zusätze am selben Tag: die Zustimmungsseite kürzer, mit Pflicht-Häkchen und Fenster „Details und Bestimmungen“, und die Frage „Ich muss meine Steuer 2026 machen. Was fehlt mir bei meinen Objekten dieses Jahr noch?“.

## 1 · Gemessen: was DealPilot beim Einlesen dauerhaft speichert

| Was | Wo | Inhalt | Volltext? |
|---|---|---|---|
| Rechnungsposten (Beleg-Import, Modus Werbungskosten) | `objects.data._dok_eingang.buchungen[]` (beleg-import.js `_applyWk`, höchstens 3.000) | je Posten: Jahr, Steuerposten (Feld der Anlage V), **Bruttobetrag**, Datei, Positionstext, Aussteller, Datum, Kategorie, von Hand, Eintrag, Tag | nein |
| Belege zum Abgleich, wenn ViVi führt (v5920) | `_dok_eingang.vivi_belege[]` (vivi-steuer-abgleich.js `belegeMerken`) | Jahr, Datum, Betrag, Absender, **Rechnungsnummer**, Text, Posten, Datei, Datei-Kennung | nein |
| Herkunft je Steuerposten | `_dok_eingang.herkunft.yJJJJ.<feld>` | Quelle (Beleg, Unterlage), Dokument, Tag, Betrag | nein |
| Verlauf je Einlesen | `_dok_eingang.verlauf[]` (höchstens 50) | Dokumente (Name, Typ), Übernommenes als Satz, nicht Gelesenes, Änderungen | nein |
| Unterlagen-Auswertung | `objects.data._dok_auswertung` (unterlagen.js) | je Dokument: Typ, Bezeichnung, Datei, Datum, Art, Jahr, Fakten (Sätze), Hausgeld-Werte, Protokoll-Aufstellung, Steuer- und Sonderumlage-Vorschläge. Dazu die Auswertung (Risiken mit Quelle, WEG, Grundbuch, Baulasten, offene Fragen) | nein |
| Vertragsdaten | am Objekt `mv_*`, beim MFH je Wohnung `_mfh.einheiten[].mv_*` mit `mv_historie` | Art, Beginn, Mieter, Kaution, Befristung, Kündigungsverzicht, letzte und nächste Erhöhung, Staffel (Höhe, Rhythmus, offene Stufen), Nebenkosten, Stellplatz, Küche, Notiz | nein |
| Steuerwerte | `_tax_overrides.yJJJJ`, Tabelle `tax_records` | angesetzte Werte je Posten, gerechnete Jahre | nein |
| Datei | Tabelle `dateien` (verschlüsselt auf dem Laufwerk) | Name, Ordner, Art, Größe, Prüfsumme, `meta` {art, jahr} | die Datei selbst, nie an Claude |

**Nicht gespeichert:** Volltext bzw. Textauszug eines Dokuments, Netto und Umsatzsteuer je Posten (der Leser liefert sie, `_rows` in beleg-import.js, sie werden aber nur brutto gebucht), Rechnungsnummer außerhalb des ViVi-Abgleichs, Kündigungsfrist (steht nicht im Mietvertrags-Schema), Klauseln wie Schönheits- und Kleinreparaturen (das Schema liest sie als `besonderheiten`, gespeichert wird nur, was in Felder oder Risiken geht), die Staffelliste als Liste (nur abgeleitete Höhe, Rhythmus, nächste Stufe).

**Was `objekt_unterlagen` vorher lieferte:** die verdichtete Auswertung aus `_dok_auswertung` (objektWissen.unterlagen: Risiken, Investitionsthese, WEG, Maßnahmen mit Anteil, Baulasten, Abt. II, offene Fragen, Dokumentliste als Text). Keine Rechnungsposten, keine Vertragsdaten, keine Ablage-Kennungen.

## 2 · Gebaut

| Teil | Stelle |
|---|---|
| Katalog aller Dokumente eines Objekts (Ablage, Auswertung, Buchungen, ViVi, Verlauf, nach Dateiname zusammengeführt) | `backend/src/services/mcpWerkzeuge.js` `_katalog` Z. 307 |
| `dokument_lesen` {id, dokument}: ohne dokument die Liste, mit dokument Rechnung (Posten, Summe, je Steuerjahr, je Kategorie, Rechnungsnummer aus ViVi, Netto/USt ehrlich `null`), Vertragsdaten je Wohnung, Auswertung, Risiken dieses Dokuments, `volltext: null`, `nicht_gespeichert` | Z. 360, Liste Z. 719 |
| `belege_liste` {id, jahr}: je Steuerjahr Belege mit Posten, Summe je Kategorie und je Steuerposten, Gesamtsumme, Ablage-Belege ohne Posten, ViVi-Abgleich, Herkunft der Steuerwerte | Z. 431, Liste Z. 728. Nicht doppelt: `steuer_je_jahr` nennt nur Dateinamen je Jahr |
| `steuer_checkliste` {jahr, id}: je Bestandsobjekt erledigt / teilweise / fehlt mit Quelle, nächster Schritt, Ampel | `checklistePunkte` Z. 502 (rein, prüfbar), `steuer_checkliste` Z. 625, Liste Z. 734 |
| Häkchen je Verbindung, Sperre vor dem Aufruf | `mcpRpc.js` Z. 177 (`INHALT_WERKZEUGE` = dokument_lesen, belege_liste, objekt_unterlagen, `mcpWerkzeuge.js` Z. 744), Text Z. 39, Instruktionen Regel 9 |
| Platzhalter | `mcpSchwaerzen.js` `DOKUMENT_WERKZEUGE` Z. 354 (alle drei neuen), Aussteller Z. 291: Firma und Behörde bleiben (`FIRMA` Z. 246), ein Mensch wird `[Name n]` |
| Zugang | `backend/migrations/141_mcp_dokumente.sql` (`dokumente_lesen` Vorgabe false, `bestimmungen_am`), `mcpZugang.js` Pflicht Z. 86, Speichern Z. 99, `dokumenteSetzen` Z. 185 |
| Route | `routes/mcpZugaenge.js` `kurzListe` Z. 41, Zustimmung Z. 82, `PATCH /:id` Z. 100 |
| Zustimmungsseite | `frontend/mcp-verbinden.html` neu: Kopf, Konto mit „anderes Konto“, höchstens vier Zeilen, Pflicht-Häkchen mit Link „Details und Bestimmungen“, freiwilliges Unterlagen-Häkchen klein darunter, Fenster mit allem Text (nur Schließen, ×, Esc) |
| Einstellungen | `frontend/js/mcp-apps.js` `dokumente` Z. 75, je Verbindung das Häkchen |
| Hilfe | `frontend/js/help.js` Thema `claude`: „Belege, Rechnungen und Verträge in Claude“, „Steuer eines Jahres mit Claude durchgehen“ (mit Beispielsatz) |
| Doku | `Dateien/MCP/ANLEITUNG.md`, `DATENSCHUTZ-ENTWURF.md` (Absätze Belege und Unterlagen, Nachweis der Zustimmung, Marcel prüft) |
| Buster | `index.html` `mcp-apps.js?v=v5930`, `help.js?v=v5930` (mit dem Commit v5920a des parallelen Strangs schon eingecheckt, der `index.html` als Ganzes übernahm) |

### Steuer-Checkliste: was gelesen wird (nichts neu gerechnet)

Gesucht, ob es das gibt: der Jahresabgleich (`jahresabgleich.js` `stand()`, Pilot-Analyse › Jahresabgleich) und der Assistent „Jahr fertig machen“ (`jahresabschluss.js`) prüfen dieselben Dinge, aber nur im Browser am offenen Objekt. Die Checkliste liest dieselben gespeicherten Stellen:

| Punkt | erledigt, wenn | sonst |
|---|---|---|
| Mieteinnahmen | `_jahre[J].nkm_j` oder `nkm_j_vivi` oder angesetzt `einnahmen_km` | fehlt (laufendes Jahr: laufend), gerechneter Sollwert aus `tax_records` dabei |
| Umlagen | angesetzt `einnahmen_nk` | teilweise (nur Sollwert am Objekt) oder nicht nötig (keine Umlage) |
| Schuldzinsen | angesetzt `schuldzinsen` (mit Herkunft = Zinsbescheinigung) | teilweise (nur Tilgungsplan), nicht nötig ohne Darlehen |
| AfA-Grundlage | Gebäudeanteil, AfA-Satz, Kaufdatum (oder eigene AfA) | fehlt mit der fehlenden Angabe |
| Belege | Buchungen des Jahres (je Kategorie mit Summe) oder ViVi-Belege | fehlt |
| Hausgeld- bzw. Nebenkostenabrechnung | ETW/WEG: Jahresabrechnung J eingelesen oder Schritt Haus festgeschrieben, Haus: Nebenkosten angesetzt oder belegt | teilweise (nur Wirtschaftsplan) bzw. fehlt |
| Grundsteuer, Versicherung | Beleg des Jahres, Grundsteuerbescheid, bei ETW Versicherung im Hausgeld | fehlt |
| Werte aus Unterlagen | keine offenen Vorschläge (`_dok_auswertung.dokumente[].steuer`, im Jahr ohne Ansatz) | fehlt, mit den Vorschlägen |
| Steuerstand | `_jahre[J].steuer_status` bescheid | erklärt = teilweise, geplant = offen |
| ViVi | nur bei „Belege führt ViVi“: gemerkte gegen in ViVi gelesene Belege, Stand | teilweise bzw. offen |

Ampel: rot bei einem „fehlt“, gelb bei teilweise, offen oder laufend, sonst grün. Bestand = gewonnen, nicht verloren, Kaufdatum nicht nach dem Jahr. Die Checkliste steht NICHT hinter dem Unterlagen-Häkchen (wie `steuer_je_jahr`), sie nennt nur Summen je Kategorie, keine Posten und Aussteller.

## 3 · Beispielausgabe (erfundene Daten, aus `tools/mcp-pruefen.mjs`, `MCP_BEISPIEL=1`)

`dokument_lesen` mit einer Rechnung, Häkchen an:

```json
{ "ok": true,
  "dokument": { "name": "Rechnung-Heizung.pdf", "art": "Rechnung / Beleg", "ordner": "Belege", "jahr": 2025, "in_ablage": true },
  "eingelesen": [{ "am": "2026-02-01T10:00:00Z", "weg": "Belege", "uebernommen": ["Steuer 2025 · Erhaltungsaufwand: +1.190,00 €"] }],
  "rechnung": { "aussteller": "[Name 1]", "rechnungsdatum": "12.01.2025", "rechnungsnummer": "R-2025-0042",
    "posten": [
      { "position": "Austausch Umwälzpumpe, Herr [Name 1] vor Ort", "kategorie": "Erhaltungsaufwand / Reparatur",
        "steuerposten_name": "Erhaltungsaufwand", "steuerjahr": 2025, "betrag_brutto_eur": 950.5 },
      { "position": "Anfahrt und Material", "steuerjahr": 2025, "betrag_brutto_eur": 239.5 } ],
    "summe_brutto_eur": 1190, "je_steuerjahr": { "2025": 1190 }, "netto_eur": null, "umsatzsteuer_eur": null },
  "volltext": null,
  "nicht_gespeichert": ["Volltext des Dokuments", "Netto und Umsatzsteuer je Posten (gespeichert ist der Bruttobetrag)", "…"] }
```

Vertrag, Wohnung 2: `"mv_mieter": "[Name 2]", "mv_beginn": "2024-03-01", "mv_kaution": "1920", "mv_kuendigungsverzicht_bis": "2027-02-28", "wohnflaeche_m2": 72.5`. Ohne Häkchen: `isError` mit „Das Lesen von Inhalten deiner Belege und Unterlagen ist für diese Verbindung ausgeschaltet. Nichts wurde gelesen. Einschalten kannst du es in DealPilot unter Einstellungen › Konto › „Mit Claude verbunden“ …“.

Live auf Staging, Steuer-Checkliste 2025 am Testobjekt: Mieteinnahmen erledigt, Umlagen nicht nötig, Schuldzinsen nicht nötig, AfA-Grundlage erledigt, Belege erledigt, Nebenkosten des Hauses fehlt, Grundsteuer fehlt, Versicherung fehlt, Steuerstand teilweise, Ampel rot.

## 4 · Zustimmungsseite (gemessen im Browser auf Staging, Seite im iframe mit genauer Breite)

| | 390 × 844 | 1280 × 800 |
|---|---|---|
| Unterkante „Zugriff erlauben“ | 510 px, ohne Scrollen | 651 px |
| Knopf ohne Pflicht-Häkchen | gesperrt, mit Häkchen frei, wieder aus gesperrt | gleich |
| Fenster Details | 8 bis 836 px, Inhalt scrollt, Fuß „Schließen“ bleibt stehen. Klick daneben schließt nicht, Esc schließt | |

Bildschirmfotos (Kontoadresse für das Foto durch `konto@beispiel.test` ersetzt): `v5930-zustimmung-390.png`, `v5930-details-390.png`, `v5930-zustimmung-1280.jpg`.

## 5 · Nachweis

- `node tools/mcp-pruefen.mjs` RC=0, 135 Punkte (neu: Häkchen aus je Werkzeug abgewiesen, Summen 1.602,80 € je Kategorie und Steuerposten, Platzhalter, Firma bleibt, Rücktausch, Pflicht-Häkchen im Backend, Fenster ohne Klick daneben, Kurzliste höchstens vier Zeilen, Kundentexte ohne „–“ und „;“, Checkliste in fünf Lagen).
- `node tools/mcp-pruefen.mjs --live` gegen Staging RC=0, **203 Punkte**, darunter: Zugang Vorgabe aus mit Zeitpunkt der Bestätigung, Zustimmung ohne Pflicht 400, `belege_liste` und `objekt_unterlagen` mit Häkchen aus abgewiesen, fremdes Konto kann das Häkchen nicht setzen, mit Häkchen Posten und Summe 1.190 € und Aussteller als Platzhalter, `dokument_lesen` ohne Volltext, fremdes Objekt nicht gefunden, `steuer_checkliste` ein Bestandsobjekt mit Ampel. Testkonten abgeräumt.
- `node tools/mcp-schwaerzen-pruefen.mjs` RC=0, 69 Punkte (neu Abschnitt F: Rechnung und Vertrag, Firma, Behörde, Einzelunternehmer, Beträge unverändert, Stufe dokumente).
- `vorschau-pruefen` sauber, `buster-ebenen-pruefen` sauber.
- Migration 141 auf Staging: `schema_migrations` 141, Spalten `dokumente_lesen`, `bestimmungen_am` da.

## 6 · Was fehlt, Vorschläge (nicht gebaut, Marcel entscheidet)

1. **Volltext.** DealPilot speichert keinen Textauszug. Vorschlag: beim Einlesen den Text, den der Server ohnehin für die KI aufbereitet (nach `schwaerzen.js`, also schon ohne Namen), verschlüsselt mit der Datei ablegen (`dateien.meta` oder eigene Spalte, gleicher Schlüssel wie die Ablage) und über `dokument_lesen` nur mit dem Häkchen herausgeben. Gilt nur für künftig eingelesene Dokumente. Nachträglich Dateien an eine KI schicken: bewusst nicht.
2. **Netto und Umsatzsteuer je Posten** liest der Beleg-Leser schon, gebucht wird nur brutto. Vorschlag: in `buchungen` `netto` und `ust` mitschreiben (beleg-import.js, derzeit vom ViVi-Strang bearbeitet, deshalb nicht angefasst).
3. **Rechnungsnummer** außerhalb des ViVi-Abgleichs: liest die KI seit v5920, gespeichert nur bei ViVi. Vorschlag wie 2.
4. **Mietvertrag:** Kündigungsfrist steht nicht im Schema, `besonderheiten` (Schönheitsreparaturen, Kleinreparaturen) und die Staffelliste werden nicht gespeichert. Vorschlag: Schema um `kuendigungsfrist` erweitern und `besonderheiten` und `staffeln` an der Wohnung ablegen.
5. **Zuordnung Datei zu Wohnung** beim Mietvertrag wird nicht gespeichert, `dokument_lesen` liefert deshalb die Vertragsdaten aller Wohnungen mit Hinweis.
6. **Co-Pilot:** `dealpilot_copilot` fragt den Co-Piloten der App, der intern `objekt_unterlagen` nutzen kann. Seine Antwort läuft durch die Platzhalter, aber nicht hinter dem Unterlagen-Häkchen. Entscheidung offen: Co-Pilot ohne Häkchen ohne Unterlagen-Wissen fragen.
7. Firmenerkennung beim Aussteller ist eine Liste (Rechtsform, Behörde, Versorger). Ein Gewerk ohne Rechtsform („Malerbetrieb …“) wird Platzhalter, eine „Stadtkasse“ ebenfalls. Lieber zu viel ersetzt als zu wenig.
8. Prod: nicht ausgerollt (Auftrag). Bestehende Verbindungen stehen nach Migration 141 auf „Inhalte aus“, die Nutzer müssen das Häkchen in den Einstellungen setzen.
