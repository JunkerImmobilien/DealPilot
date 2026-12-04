# v6110 (mb) · Kein Sachwert ohne NHK-Gebäudeart, Stufe 1 und 2 ohne Sachwert

Stand 04.12.2026. Staging, **Prod nicht angefasst.**

Marcel 04.12.2026 auf die Frage „Soll der Marktbericht ohne Angabe zur Bauart gar keinen Sachwert ausweisen statt
Wohnfläche × 1,35?“: *„ja, Stufe 1 und 2 bekommen keinen Sachwert“.*

Anlass war Befund 2 aus `Dateien/Fehler/bgf-knopf-2026-12-04.md`: der vereinfachte Sachwert-Weg in
`CrossCheckService.js` rechnete ohne NHK-Gebäudeart mit 835 €/m² BGF, BGF = Wohnfläche × 1,35 (`BGF_FAKTOR`),
Sachwertfaktor 1,0.

## Änderungen

| Datei | Stelle | was |
|---|---|---|
| `marktbericht/backend/src/services/CrossCheckService.js` | Sachwert-Weiche, Zweig nach `_istMfh` (vorher `else if (wfl && buildYear)`, ~80 Zeilen) | Pauschalweg entfernt. Neu: `else`-Zweig ohne Wert, `sachwert = { available: false, grund_code: 'nhk_angaben_fehlen', fehlt: [...], grund }`, Hinweis auch in `notes`. Die Liste nennt genau, was fehlt: „die Gebäudeart nach NHK 2010 (Hausform, Geschosse und Unterkellerung, Dachausbildung)“, „die Standardstufe“, „die Wohnfläche oder die Brutto-Grundfläche (BGF)“, „das Baujahr“. Fehlt nichts davon und der NHK-Kern lieferte trotzdem keinen Wert, steht sein Grund da. Ohne Gebäudeart und ohne BGF zusätzlich der Satz, dass die BGF aus Gebäudeart und Wohnfläche abgeleitet wird |
| dieselbe Datei | Z. 166 | `const BGF_FAKTOR = 1.35` entfernt (Kommentar an seiner Stelle) |
| dieselbe Datei | `assumptions` Z. 422, `vorgaben_vereinfacht` und `_a.bgf_faktor` (~Z. 3277 bis 3281) | `bgf_faktor: null` (kein Leser im Frontend, gesucht) |
| `marktbericht/backend/src/lib/stufe_umfang.js` | neu | `umfangDerStufe(data)`: bei `ref.wert_stufe` 1 oder 2 wird ein noch voller Quercheck durch denselben „nicht im Umfang“-Block ersetzt, den der Orchestrator seit v1435 beim Erzeugen setzt, Erbbaurecht am Sachwert fällt auf `erbbaurecht_mpi` zurück. Ohne Stufenangabe unverändert (kein Raten) |
| `marktbericht/backend/src/routes/api.js` | Import Z. 72, `GET /reports/one` Z. 1611 | Lesesperre vor `rechenwegAnhaengen` |
| `tools/wertermittlung-pruefen.mjs` | B10k, neuer Fall B-ST12 vor Ebene C | siehe Prüfer |

**Mit Gebäudeart** rechnet unverändert der NHK-Kern, und der nähert eine fehlende BGF selbst über
`nhk2010.bgf()` mit dem Faktor der Gebäudeart (SW-RL Anl. 1, derselbe Weg wie der Knopf bgf-1). Am Prüffall EFH
140 m², Typ 1.01, Stufe 3, ohne BGF: 322 m² BGF (× 2,3), nicht 189 m² (× 1,35).

## Vorher / nachher (Kern im Prüfer)

| Fall | vorher | nachher |
|---|---|---|
| EFH 140 m², Bj 1990, 500 m², BRW 200, ohne Gebäudeart und Stufe | vereinfachter Sachwert **291.000 €** (vorläufig) | kein Sachwert: „Sachwert nicht ausgewiesen: es fehlt die Gebäudeart nach NHK 2010 (Hausform, Geschosse und Unterkellerung, Dachausbildung) und die Standardstufe. …“ |
| dasselbe ohne Grundstücksfläche | kein Sachwert, Grund „Bodenwert fehlt“ | kein Sachwert, Grund nennt Gebäudeart und Standardstufe |
| dasselbe mit Typ 1.01, ohne Stufe | vereinfachter Sachwert (× 1,35) | kein Sachwert, `fehlt: ["die Standardstufe"]` |
| dasselbe mit Typ 1.01 und Stufe 3, ohne BGF | NHK-Sachwert, BGF 322 m² | unverändert |

## Ebene C (eingefrorene Demo-Objekte)

**Kein Fall betroffen, nichts neu eingefroren.** 11 Fälle, 99 Werte grün, vorher wie nachher. Nur `loehner`
trägt einen Sachwert (222.830 €), und der kommt aus dem NHK-Kern (Typ 1.12, BGF 346,62 m² direkt). Alle übrigen
Fälle haben schon vorher keinen Sachwert (MFH, Wohnung, Hüllhorst als Wohnung).

| Fall | Art | Sachwert vorher | nachher |
|---|---|---:|---:|
| demo, voll, ueber, demo2leer, bismarck, westerfeld_body, westerfeld_voll | MFH | kein | kein |
| etw, etw_leer, huellhorst | Wohnung | kein | kein |
| loehner | Haus, 1.12, BGF direkt | 222.830 € | 222.830 € |

## Stufe 1 und 2

**Neu erzeugte Berichte zeigten schon keinen Sachwert:** `ReportOrchestrator` setzt seit v1435 bei `wert_stufe < 3`
den Quercheck vor dem Payload auf „nicht im Umfang“ (App, Profi-Bericht, KI-Text, Connector bekommen ihn nicht).

**Gespeicherte ältere Berichte zeigten ihn aber noch.** Gemessen auf Staging (`mb.market_reports`, nur lesend):

| Stufe | Berichte | mit Sachwert im Payload | zuletzt |
|---|---:|---:|---|
| 1 | 201 | 4 (87, 101, 102, 123) | 14.09.2026 |
| 2 | 38 | 5 (81, 82, 122, 505, 530) | 14.09.2026 |
| ohne Angabe | 21 | 5 | 01.08.2026 |
| 3 | 413 | 222 (1 davon Pauschalweg) | 30.11.2026 |

Alle Lesewege (App über `/marktbericht/reports/one`, Profi-Bericht `marktbericht-profi.js`, Dokumente
`dp-dokumente.js`, Claude-Connector `marktbericht_anzeigen` über `telegramMarktService.bericht`) holen den
gespeicherten Bericht über `GET /reports/one`. Dort greift jetzt `umfangDerStufe`. Der KI-Text dieser neun Berichte
nennt keinen Sachwert (gemessen, `report_md ilike '%sachwert%'` bei allen neun falsch). Die Datenbank bleibt
unverändert. **Berichte ohne Stufenangabe** (21, vor August) bleiben wie gespeichert, sie werden nicht geraten.
**Prod nicht gemessen.**

## Prüfer

- `wertermittlung-pruefen` RC=0: A 119/119, B 387/387 (62 Fälle), C 99/99. **B bewusst geändert:** die zwei
  B10k-Punkte, die den Pauschalweg festschrieben („Pauschalweg ohne Bodenwert: kein Sachwert“ mit `bodenwert_fehlt`,
  „Pauschalweg mit Bodenwert rechnet weiter (vorläufig)“), prüfen jetzt Marcels Entscheidung. Dazu zwei neue B10k-Punkte
  (mit Typ ohne Stufe, mit Typ ohne BGF = 322 m²) und B-ST12 (5 Punkte, Lesesperre Stufe 1/2/3/ohne). Gegenprobe mit
  dem alten Kern: drei B10k-Punkte rot, darunter „ausgewiesen 291.000“.
- `score-ketten-pruefen` 216 Punkte gleich, `ki-text-zahlen-pruefen` 75/75, `mcp-visuell-pruefen` 91/91,
  `bgf-knopf-pruefen` 29/29, `mcp-vorschlaege-pruefen` 45, `beleihungswert-pruefen`, `markt-messung-pruefen`,
  `mietanker-pruefen` sauber.
- Schon vorher rot, mit dem alten Kern genauso (nicht von v6110): `dhh-pruefen` (3, Quick-Check), `einzelcheck-pruefen`
  (Anker fehlt), `miete-zusatz-pruefen` (16).

## Nachgemessen auf Staging

`git pull --ff-only` auf `/opt/dealpilot` (08a7108d3), `mb-backend` neu gebaut (Backend unverändert, keine Datei dort
geändert). Kern direkt im Container, kein kostenpflichtiger Abruf:

- EFH 140 m², Bj 1990, 500 m², ohne Gebäudeart, Stufe 3: `available false`, `grund_code nhk_angaben_fehlen`,
  „Sachwert nicht ausgewiesen: es fehlt die Gebäudeart nach NHK 2010 (Hausform, Geschosse und Unterkellerung,
  Dachausbildung) und die Standardstufe. …“
- mit Typ 1.01 ohne Stufe: `fehlt ["die Standardstufe"]`
- mit Typ 1.01 und Stufe 3: Sachwert 426.005 € aus dem NHK-Kern, BGF 322 m²
- `GET /api/v1/marktbericht/reports/one?id=81` (gespeicherter Stufe-2-Bericht mit Sachwert 242.274 €, nur lesend):
  `cross_check` = „nicht im Umfang“, Stufe 2, kein Sachwert.
