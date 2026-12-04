# v6120 (mb) · Marktbericht: nur das führende und das stützende Verfahren

Stand 04.12.2026. Staging, **Prod nicht angefasst.**

Marcel 04.12.2026: *„Im Marktbericht geben wir immer drei Verfahren an. Ich glaube, da sollten wir nur das
führende und das unterstützende Verfahren angeben. Das wäre richtig so.“*

## 1 · Gemessen: wie es vorher war

**Führendes Verfahren** wählt `lib/verfahrenswahl.js` nach der Art des Objekts (§ 6 Abs. 1 ImmoWertV), aufgerufen in
`CrossCheckService.js` (Abschnitt „verfahrenswahl“ nach dem Vergleichsblock):

| Objekt | führend | Beleg im Code |
|---|---|---|
| MFH, Gewerbe, mehr als 2 WE | Ertragswert | `fuehrendesVerfahren()`: „Renditeobjekt“, § 6 Abs. 1 ImmoWertV |
| EFH, ZFH, DHH, RH, Wohnung in Objekt mit höchstens 2 WE | Sachwert | Grundstücksmarktbericht 2025 Minden-Lübbecke Abschnitt 5.1.4, § 6 Abs. 1 |
| Wohnungseigentum mit Kaufpreisbasis (Vergleichsfaktor, IRW) | Vergleichswert | Grundstücksmarktbericht Abschnitt 6.1, ImmoWertA 6.(1) |
| Wohnungseigentum ohne Kaufpreisbasis, mit Abschlag | Vergleichswert aus Angebotspreisen, Stufe M | v3242, Marcel 09.11.2026 |
| EFH mit IRW ohne amtlichen Sachwertfaktor | Vergleichswert | `verfahrenMitIrw()` (E7, v2620): § 21 Abs. 3, § 39 |

**Stützend** gab es schon (v3201e, Marcel 07.11.2026: *„das führende Verfahren sollten wir immer angeben und auch das
stützende“*), aber nur als Name in `verfahrenswahl.stuetzend` und als Notiz. Ausgegeben wurden trotzdem alle
gerechneten Werte:

| Ausgabe | was dort stand |
|---|---|
| App-Ansicht (`frontend/marktbericht-app/app.js` `_renderWertverfahren`) | Karten Vergleichswert (IRW), Marktpreisindikation, Ertragswert, Sachwert, dazu Zeilen für jedes nicht gerechnete Verfahren |
| Profi-PDF (`frontend/js/marktbericht-profi.js` `verfahren()`) | Liste Sachwert, Vergleichswert, Ertragswert und Marktpreisindikation, Deckblatt „Spanne der Verfahren · n Verfahren“, Führend-Kasten „Zur Plausibilisierung: alle übrigen“ |
| Connector `marktbericht_anzeigen` (`backend/src/services/mcp/marktbericht.js`, Spiegel des Profi-PDF) | dieselbe Liste |
| Telegram/Agent (`agentWerkzeuge.js` `_berichtZahlen`) | Ertragswert, Sachwert, Vergleichswert |
| KI-Text | ganzer Payload als JSON, also alle drei, dazu der nicht maßgebliche Sachwert (v3043) samt Zahl unter `sachwert_nicht_massgeblich` |
| Wertanker im Reiter Objekt (`objekt-reiter.js`, Verlauf `/objects/history`) | je Bericht Ertrags-, Sach- und Vergleichswert zur Übernahme |

## 2 · Die Regel führend / stützend je Objektart

Nichts neu erfunden. Es gilt die Reihenfolge von v3201e, und wo `verfahrenMitIrw()` (E7) ausdrücklich ein zweites
Verfahren nennt (`weitere`), geht dieses vor:

| führend | stützend (erstes, das gerechnet ist) | Beleg |
|---|---|---|
| Ertragswert (MFH, Renditeobjekt) | `weitere` (Vergleichswert aus IRW), sonst Sachwert, sonst Vergleichswert | v3201e, E7 (`verfahrenMitIrw`: „Vergleichswert aus dem IRW (Teilmarkt MFH) daneben“) |
| Sachwert (EFH/ZFH) | Vergleichswert, sonst Ertragswert | v3201e, E7 („Vergleichswert steht als zweites Verfahren daneben“), Marcel 24.11.2026 (pilot-analyse-v4.js v4490: „das stützende Verfahren … wäre dann das Ertragswert-Verfahren“) |
| Vergleichswert (ETW) | Ertragswert, sonst Sachwert | v3201e, E7 (`verfahrenMitIrw`: „Der Ertragswert steht zur Plausibilisierung daneben“), ImmoWertA 6.(1) |

- Stützen darf nur ein Verfahren, das im Bericht gerechnet und ausgewiesen ist. Ein Sachwert ohne Sachwertfaktor
  bei MFH und ETW ist es nicht (v3043).
- Die **Marktpreisindikation aus Angebotspreisen ist kein Verfahren nach ImmoWertV** und stützt nie. Als Verfahren
  erscheint sie nur, wenn sie führt (Stufe M, Wohnungseigentum). Im Kopf des Berichts und unter Markt bleibt sie.
- **Kein führendes Verfahren** (z. B. EFH ohne NHK-Gebäudeart seit v6110, `waere: sachwert`): das erste gerechnete
  Verfahren in der Reihenfolge des Verfahrens, das führen würde, steht **zur Plausibilisierung** da, sonst keins.
- **Nur ein Verfahren rechenbar:** nur dieses, mit Grund (`verfahrenswahl.stuetzend_grund`), z. B. MFH: „Der Sachwert
  ohne Sachwertfaktor des Gutachterausschusses bildet hier keinen Marktwert ab. Ein Vergleichswert aus Kaufpreisen
  liegt nicht vor.“ (vorher mit Semikolon, jetzt Kundentext ohne „;“).
- Abweichung: `(stützend / führend − 1) × 100`, eine Nachkommastelle, in `verfahrenswahl.stuetzend_abweichung_pct`.

**Was mit dem dritten Verfahren passiert:** es wird weiter gerechnet, weil der Beleihungswert-Check (BelWertV § 4,
Ertrags- UND Sachwert), das Erbbaurecht (Liegenschaftszins) und die Gegenrechnung es brauchen. Es liegt nur intern unter
`cross_check.intern_verfahren`, geht nicht in den KI-Text und in keine Ansicht. An seiner Stelle steht ein Platzhalter
`{ available: false, nicht_ausgewiesen: true, grund }`.

## 3 · Änderungen

| Datei | Stelle | was |
|---|---|---|
| `marktbericht/backend/src/lib/zwei_verfahren.js` | neu | `waehle()`, `stuetzendSetzen()` (Wahl, Abweichung, Notiz direkt hinter „Führendes Verfahren“), `zweiVerfahren()` (drittes Verfahren aus der Ausgabe, Vergleichsblock min/max/spread nur über die zwei, Annahmen und Quellennachweis bereinigt, `sachwert_nicht_massgeblich` intern, idempotent, Kennung `zwei_verfahren.regel = 'v6120'`), Hinweise zur Rechnung des dritten Verfahrens nach `intern_verfahren.notes` (nach dem Gegenstand des Satzes, Sätze zur Verfahrenswahl bleiben), `mitInternenVerfahren()`, `ohneIntern()` |
| `marktbericht/backend/src/services/CrossCheckService.js` | Z. 37 Import, Z. 3017 (v3201e-Block ersetzt), Z. 3174 `stuetzendSetzen(out)` nach dem Vergleichsblock | |
| `marktbericht/backend/src/services/ReportOrchestrator.js` | Z. 19 Import, Z. 2069 `zweiVerfahren(crossCheck)` vor dem Payload | App, PDF, KI-Text und Snapshot bekommen zwei Verfahren |
| `marktbericht/backend/src/routes/api.js` | Z. 73 Import, Z. 1638 `GET /reports/one`, Z. 772 `/hauscheck-objekt`, Z. 732 `/beleihungswert` (SQL sieht `intern_verfahren`), Z. 1055 und 1067 `/objects/history` (`verfahren_ausgewiesen`, `stuetzend` je Stand) | gespeicherte Berichte beim Lesen reduziert, **DB unverändert** |
| `marktbericht/backend/src/lib/beleihungswert.js` | Z. 23, Z. 104 | liest das interne Verfahren (`mitInternenVerfahren`), VERSION v6120 |
| `marktbericht/backend/src/services/ReportGenerationService.js` | Z. 17, Z. 275 (`JSON.stringify(payload, ohneIntern)`), Z. 652, Z. 677 (`verfahrenFakten`) | KI bekommt nur die zwei und die feste Aussage „genau zwei Verfahren, Abweichung, kein drittes“ |
| `marktbericht/backend/src/lib/verfahrenswahl.js` | Z. 299, 308 | Grund sagt „stützendes Verfahren zur Plausibilisierung“ statt „zweites Verfahren“ |
| `frontend/marktbericht-app/app.js` | Z. 995 (Badge), 1036 bis 1070 (Abweichung, `zv`-Hilfen), 1137, 1167 bis 1173, 1238, 1266 bis 1290 | Karten nur führend und stützend (Badge „stützend · +x %“), Marktpreisindikation als Karte nur wenn führend, keine Zeilen für das dritte, sichtbare Zeile „Stützend: kein stützendes Verfahren. Grund“ |
| `frontend/js/marktbericht-profi.js` | Z. 126 bis 145 (`verfahren()`), Z. 362 bis 373 (Führend-Kasten), Z. 380 (Balken), Z. 791 (Deckblatt) | Liste = führend + stützend, das führende des Kerns geht vor, Deckblatt-Kachel „Stützend · Vergleichswert 423.925 € · 0,2 % über dem führenden“ statt „Spanne der Verfahren“ |
| `backend/src/services/mcp/marktbericht.js` | Z. 89 bis 104, Z. 246 bis 250, Z. 372 bis 374 | Spiegel des Profi-PDF: `verfahren` nur zwei, `stuetzend`, `abweichung_zum_fuehrenden_pct`, `ohne_stuetzendes` |
| `backend/src/services/agentWerkzeuge.js` | Z. 3825 bis 3837 | Telegram/Agent: `stuetzendes_verfahren`, `stuetzend_abweichung_pct`, `kein_stuetzendes_verfahren`, kein Satz zum dritten |
| `frontend/js/objekt-reiter.js` | Z. 1305 bis 1319 | Wertanker bietet je Bericht nur führend und stützend an (Marktpreisindikation bleibt) |
| `frontend/index.html` Z. 4252, 4835 · `frontend/marktbericht-app/index.html` Z. 718 | Buster `v6120` | nur diese drei Zeilen |
| `tools/wertermittlung-pruefen.mjs` | B-ZV (vor B70) | 23 Punkte, siehe Prüfer |
| `tools/mcp-visuell-pruefen.mjs` Z. 248, 328 · `tools/bgf-knopf-pruefen.mjs` Z. 140 | Prüffall mit `stuetzend`, Buster-Prüfung lässt v6xxx zu | |

## 4 · Ebene C

**Kein Fall neu eingefroren.** Ebene C prüft die Kernwerte (Ertrags-, Sachwert, Rechenweg), die rechnet der Kern
unverändert, 99/99 grün. Die Reduktion auf zwei Verfahren liegt hinter dem Kern. B-ZV listet je Fall, was ausgewiesen
wird (`node tools/wertermittlung-pruefen.mjs --zwei-verfahren`):

| Fall | führend | stützend | nicht ausgewiesen |
|---|---|---|---|
| demo, voll, ueber, demo2leer, westerfeld_body, westerfeld_voll, bismarck (MFH) | Ertragswert | keins (Sachwert ohne Faktor, kein Vergleichswert aus Kaufpreisen) | nichts (Sachwert war seit v3043 schon weg) |
| etw, etw_leer | Vergleichswert | keins (Ertragswert im eingefrorenen Fall nicht gerechnet) | nichts |
| huellhorst | keins | Ertragswert zur Plausibilisierung | nichts |
| loehner (ZFH, 1.12) | Sachwert 222.830 € | Ertragswert 271.000 € (+21,6 %) | nichts |

In keinem eingefrorenen Fall fällt ein drittes Verfahren weg. Betroffen sind Objekte mit allen drei Werten, typisch
EFH in NRW mit Immobilienrichtwert und Sachwertfaktor: dort fällt der Ertragswert weg.

## 5 · Nachgemessen auf Staging

`git pull --ff-only` auf `/opt/dealpilot` (f4fcb037a), `mb-backend` und `backend` neu gebaut. Kein kostenpflichtiger Abruf,
die Datenbank nur gelesen.

- `GET /reports/one?id=633` (Habighorst 17, EFH, gespeichert mit Sachwert 422.933, IRW-Vergleichswert 423.925,
  Ertragswert): `zwei_verfahren` führend Sachwert, stützend Vergleichswert, +0,2 %, `nicht_ausgewiesen: [ertragswert]`,
  Ertragswert als Platzhalter, Vergleichsblock 422.933 bis 423.925, Liegenschaftszins nicht mehr im Quellennachweis,
  Notiz „Stützendes Verfahren: Vergleichswertverfahren, +0,2 % zum führenden Sachwertverfahren.“
- App-Ansicht (Renderfunktion der App mit dem Bericht vom Server): „Vergleichswert stützend · +0,2 % 423.925 €“,
  „Sachwert führend 422.933 €“, Bodenwert, Erbbaurecht. Kein Ertragswert, keine Karte Marktpreisindikation.
- Bericht 693 (MFH Berlin): nur „Ertragswert führend 985.000 €“ und die Zeile „Stützend: kein stützendes Verfahren.
  Der Sachwert ohne Sachwertfaktor …“. Bericht 628 (Wohnung, Stufe M): Vergleichswert führend 138.000 €, Ertragswert
  stützend +8,7 %.
- Connector-Kern im Backend-Container auf 633: `[sachwert 422933 führend] [vergleichswert 423925 stützend 0,2]`, auf
  693: nur Ertragswert, `Vorläufiger Ertragswert`, Grund ohne stützendes Verfahren.
- **Profi-PDF** von Bericht 633 über den PDF-Dienst (`tools/pdf-dienst-pruefen.mjs --live --nur=marktbericht`,
  13 Seiten, Maßstab 1:1), angesehen: Deckblatt „Verkehrswert im Erbbaurecht 404.487 €“ und neue Kachel „Stützend ·
  Vergleichswert 423.925 €, 0,2 % über dem führenden“. Ergebnisseite: Führend-Kasten mit „Stützendes Verfahren zur
  Plausibilisierung: Vergleichswertverfahren 423.925 €, 0,2 % über dem führenden Verfahren.“, Wertspanne und „Die
  Verfahren“ nur noch Sachwert (führend) und Vergleichswert (stützend +0,2 %). Rechenwege: Bodenwert, Sachwert,
  Vergleichswert, Erbbaurecht, **kein Ertragswert mehr**. Die Mietentabelle hat die Zeile „Im Ertragswert angesetzt“ nicht mehr.

### Befunde beim Ansehen, nicht behoben

1. **Der gespeicherte KI-Text alter Berichte nennt das dritte Verfahren weiter.** Bericht 633, „Einschätzung“ und
   „Ausführliche Einschätzung“: „der vorläufige Ertragswert … bei 299.000 Euro“, „Ein Sachwert von 422.933 Euro ist
   ebenfalls vorhanden“. Der Text liegt fertig in `report_md`, die Datenbank bleibt unverändert. Neue Berichte schreibt
   die KI mit der festen Aussage „genau zwei Verfahren“ (nicht live gemessen, das hätte einen kostenpflichtigen Lauf
   gebraucht; geprüft am Kern mit B-ZV und `ki-text-zahlen-pruefen`). **Entscheidung offen:** alte Texte so lassen
   oder Sätze zum dritten Verfahren beim Lesen entfernen (wie v5950 beim Kaufpreis als Miete).
2. Das **Erbbaurecht** rechnet mit „1,8 % (Liegenschaftszins des Berichts)“, also dem Zins des nicht mehr
   ausgewiesenen Ertragswerts. Der Satz steht mit Zahl im Rechenweg, der Zins selbst nirgends mehr.
3. Der **Abgleich im Reiter Miete** (`mb-abgleich.js`) liest die Miete aus `cross_check.ertragswert`. Wo der
   Ertragswert das dritte Verfahren ist (EFH mit IRW und Sachwertfaktor), fehlt ihm diese Miete jetzt.
4. **Einzel-Check und Haus-Check** (`backend/src/services/einzelcheck.js`) führen eine eigene Liste aller drei
   Verfahren. Mit dem Platzhalter steht dort beim dritten „nicht verfügbar“ mit dem Grund „Ausgewiesen sind das führende
   und das stützende Verfahren …“. Nicht Teil dieses Auftrags, nicht geändert.
5. Profi-PDF: bei vorläufigem Sachwert (ohne Faktor) als führendem Verfahren ist jetzt der Sachwert die Hauptzahl
   („Wertindikation aus dem Sachwert“), bisher die Marktpreisindikation. Grund: das führende Verfahren des Kerns geht
   vor, sonst zeigte das PDF ein anderes führendes Verfahren als App und KI-Text.

## 6 · Prüfer

- `wertermittlung-pruefen` RC=0: A 119/119, B 417/417 (63 Fälle, neu B-ZV 23 Punkte), C 99/99. Gegenprobe:
  `zweiVerfahren` ausgeschaltet, B-ZV rot.
- `ki-text-zahlen-pruefen` 75/75, `prompt-lecks-pruefen` sauber, `score-ketten-pruefen` 216 Punkte gleich,
  `beleihungswert-pruefen` RC=0, `mcp-visuell-pruefen` 98/98 (neuer Punkt „nur führend und stützend: Sachwert stützt
  mit −5,8 %, Marktpreisindikation nicht als Verfahren“), `mcp-visuell-pruefen --live` auf Staging 125/125,
  `mcp-vorschlaege-pruefen` 45, `aufteilung-pruefen` 20/20, `mietanker-pruefen` 83/83, `markt-messung-pruefen` 37,
  `bgf-knopf-pruefen` 29/29, `kartenvermerk-pruefen` 33, `buster-ebenen-pruefen` sauber.
- Schon vorher rot, nicht von v6120: `einzelcheck-pruefen` (Anker fehlt, siehe v6110).
