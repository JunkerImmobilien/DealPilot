# Testreihe B, Rest in der App · 03.12.2026

Auftrag: Marcel 03.12. („das Kontingent kannst du auch hochnehmen“). Nachgeholt wurden die drei offenen Läufe aus REIHE-B-APP.md (Dresden, Leipzig mit eigenen Werten, Berlin mit Gebietsgruppe v5830) und die Abnahme der Anlage V mit Belegen im Browser. Alles auf Staging, Demo-Konto, eigener Tab.

## Kontingent (nur Staging)

- Weg im Code: Admin › Nutzer › Kontingent ist `POST /admin/users/:id/kontingent` (`backend/src/routes/admin.js`). Die Route SETZT `ai_credits_user.<art>_bank` und schreibt `user.kontingent_set` in `admin_audit_log`.
- Genau so in die Staging-DB geschrieben: `wev_bank` 0 → **20**, dazu ein Eintrag in `admin_audit_log` (vorher 0, nachher 20, Grund „Testreihe B Rest“).
- Vorher gesichert: `/root/backups/ai_credits_user-staging-20261203-1136-vor-wev20.sql.gz` (3,7 K, Anfang und Zeile des Kontos angesehen).
- **Stand jetzt: Bank 17** (Monatskontingent 5/5 verbraucht). Drei Objekte, drei Abbuchungen. Weitere Läufe am selben Objekt sind frei, weil die Stufe je Objekt nur einmal bezahlt wird (`_faelligeStufe`).

## Die drei Läufe (Stufe 3 im Reiter Objekt, Profi-PDF über `DpProfi.dokument`)

Testobjekte als MFH mit Einheiten angelegt (je 1 Staffel, 1 Index, 2 Küchen mit 30 €, 1 Wohnung leer, zwei Annuitätendarlehen 55 % / 25 %, Kauf 01.02.2026). Bodenrichtwert über den Knopf „Bodenrichtwert abrufen“, Stufe 3 über „abrufen“ in der Karte „Experte · Stufe 3“.

| Lauf | Bericht | Ertragswert | LZS (Stufe) | BRW | RND | Miete €/m² | Score App / PDF |
|---|---|---|---|---|---|---|---|
| Dresden A, Bürgerstraße 38, Bj 1912, 6 WE | 686 | 473.000 | 4,0 % D (§ 256) | 600 (BORIS-D) | 12 | 7,45 | 49 / 49 |
| Dresden B, LZS 3,1 / SWF 1,10 eigen | 687 | 510.000 | 3,1 % E | 600 | 12 | 7,45 | 49 / 49 |
| Leipzig A, Georg-Schwarz-Straße 104, 04179, Bj 1905, 9 WE | 688 | 610.000 | 4,5 % D (RND außerhalb der Bänder) | 600 (BORIS-D) | 12 | 7,06 | 49 / 49 |
| Leipzig B, LZS 3,4 / SWF 1,35 eigen | 689 | 620.000 | 3,4 % E | 600 | 12 | 6,51 | 49 / 49 |
| Berlin, Neuköllner Straße 250, 12357 (Rudow), Bj 1962, 8 WE | 691 / 693 | 985.000 | **2,9 % A** (GAA Berlin 2026, Zweig `mfh_suedost`) | 570 (BORIS-Berlin) | 18 | 8,90 | 49 / 49 |

- **Score:** In allen Berichten steht im Profi-PDF der Investor Deal Score des Objekts, gleich der App (49, DSCR-Deckel wie in Reihe B). 9 Seiten je Bericht, kein „NaN“ oder „undefined“.
- **Eigener Sachwertfaktor beim MFH (v5790):** „Dein eingetragener Sachwertfaktor 1,1 / 1,35 wird nicht angesetzt …“ steht in beiden B-Läufen.
- **Eigener Liegenschaftszins** wirkt als Stufe E.
- **Berlin (v5830) abgenommen:** Ortsteil Rudow aus ALKIS, Gebietsgruppe Südost, amtlicher Satz 2,9 % Stufe A statt bisher D.
- **Leipzig:** Der Ausschuss führt MFH-Altbau nur für RND 20 bis 35+. Ohne Modernisierungsangaben ergibt Bj 1905 RND 12, deshalb § 256. Das ist richtig so. Ein Versuch mit Modernisierungspunkten scheiterte, das Feld setzt die App aus den Bauteilen selbst zurück.
- **Auffällig, nicht geändert:** Mit eigenem Zins wechselt der Mietanker von der Zensus-Bandmiete zum Mietspiegel (Leipzig 7,06 → 6,51 €/m², deshalb steigt der Ertragswert trotz 1,1 Punkte niedrigerem Zins nur um 10.000 €). Das gleiche Muster stand schon in REIHE-B.md (Dresden A Zensus, B Mietspiegel).

## Anlage V mit Belegen (Dresden, Kauf für den Test auf 01.03.2025 gestellt, Umlage 900 €/Monat)

Belege über den echten Übernahmeweg des Beleg-Imports (`DealPilotBelegImport._pruefstand` + `apply`, also `dpWkUebernehmen` und Buchungen in `_dok_eingang`, nur ohne KI-Lesen). Danach das Steuerformular im Reiter Steuer, Ansicht Detail, je Jahr gelesen.

| Jahr | Belege |
|---|---|
| 2025 | Grundsteuer 1.240 · Hausverwaltung 2.400 · Reparatur 3.800 · Nebenkosten umlagefähig 2.150 |
| 2026 | Versicherung 1.680 · Hausverwaltung 2.880 · nicht umlagefähig 640 · Nebenkosten umlagefähig 12.500 |

**Gefundener Fehler (vor v5890):** 2026 zeigte „Nicht umgelegte Kosten und Verwaltung“ 3.520 € (640 Beleg + 2.880 Hausverwaltung). Die Pauschale von 21.497 € war weg, der Verlust 10.854 € statt rund 30.000 €. Ursache unten unter 1.

**Nach v5890, im Browser nachgemessen:**

| | 2025 | 2026 |
|---|---|---|
| Kaltmiete (Z. 15) | 26.820 | 32.184 |
| Umlagen (Z. 20), folgt den umgelegten Kosten | 9.000 | 14.180 |
| Umgelegte Kosten | 9.000 (Belege 3.390 unter der Pauschale 9.000, die bleibt) | 14.180 (Belege über der Pauschale 10.908) |
| Nicht umlagefähig (Zeile) | 12.102 (Pauschale 17.737, davon 5.635 durch Belege ersetzt) | 19.913 (Pauschale 21.497, davon 2.224 ersetzt, dazu Beleg 640) |
| Hausverwaltung | 2.400 | 2.880 |
| Erhaltung | 3.800 | 0 |
| Schuldzinsen / AfA | 19.062 / 14.232 | 22.439 / 17.079 |
| Werbungskosten gesamt | 60.596 | 76.491 |
| Einnahmen V+V | 35.820 | 46.364 |
| **Ergebnis** | **−24.776** | **−30.127** |

Von Hand nachgerechnet, beide Jahre stimmen. Die Umlage ist durchlaufend (Einnahme = umgelegte Kosten). Die Herkunft steht je Zeile („aus Belegen …“, „Pauschale …, davon … ersetzt, dazu Belege …“).

## Behobene Fehler (v5890, nur Staging)

1. **Ein Beleg „Nebenkosten nicht umlagefähig“ schlug die ganze Pauschale** (`frontend/js/tax.js`).
   - Ursache: `dpWkUebernehmen` setzt ohne vorhandenen Wert den Beleg als Jahreswert. Ein eigener Wert für `nk_n_umlf` schlägt Pauschale und Belege (v5800). v5800 hatte diese Belege zwar in den Ersatz der Verwaltung gerechnet, aber nie in die Zeile.
   - Jetzt: kein eigener Jahreswert aus einem solchen Beleg. Er ersetzt mit der Hausverwaltung den Verwaltungsteil und steht selbst in der Zeile (`_computeAutoForYear`). Steht ein Wert von Hand, wird addiert wie bisher. Vorschau `dpWkBelegNeu` = Stand + Beleg. Umbuchen in „Belege je Jahr“ geht ohne eigenen Wert (`belege-anlage-v.js`).
   - Prüfer `pauschale-belege-pruefen` H neu, mit Gegenprobe. Fall C korrigiert: bei der ETW ging bisher der Rest des Hausgelds verloren, jetzt Hausgeld voll (3.000).
2. **Herkunft des Bodenrichtwerts erbte vom vorigen Objekt** (`frontend/js/storage.js`). Die Statuszeile `#brw-ai-status` ist kein Feld und blieb beim Wechsel stehen. Leipzig zeigte „Zone 61213170“ aus Dresden, auch in der Kachel im Reiter Objekt (`objekt-reiter.js brwZeile` liest sie). Nachgemessen: Berlin abgerufen, Leipzig geladen, Zeile leer.
3. **BORIS-Berlin warnte beim Wohnobjekt in der Wohnzone** (`frontend/js/bodenrichtwert.js`): „Diese Zone gilt für W - WOHNGEBIET, das Objekt ist als Wohnen erfasst, bitte prüfen“. Jetzt wird das Kürzel vor dem Bindestrich geprüft. Nachgemessen: „Zone 1951 · Wohngebiet · BORIS-Berlin“ ohne Warnung.
4. **„Ausgewiesen ist der vorläufige Sachwert ohne Marktanpassung“ beim MFH**, obwohl der Sachwert dort gar nicht ausgewiesen wird (v3043). Stand in den Hinweisen und im Profi-PDF (`CrossCheckService.js`). Nachgemessen in Bericht 692/693: weg.
5. **„konnte aber nicht zugeordnet werden: eine Angabe fehlt“**, obwohl nichts fehlte, nur die RND außerhalb aller Bänder lag (Leipzig). Jetzt „Kein amtlicher Liegenschaftszinssatz für dieses Objekt: Die Restnutzungsdauer von 12 Jahren liegt außerhalb der Bänder …“ (Bericht 692).
6. **„(matrix_interp)“ im Kundentext und im Profi-PDF** (Berlin, `lib/lzs_anpassung.js`). Jetzt „(Tabelle, zwischen den Tabellenwerten linear interpoliert)“. Ein unbekannter Formschlüssel erscheint gar nicht mehr. Nachgemessen in Bericht 693.

Commits: `b809e0d0e` (v5890), `1f80da358` (Frontend-Konstanten). Staging ausgerollt, mb-backend neu gebaut. Buster tax/storage/bodenrichtwert/belege-anlage-v v5890, `buster-ebenen` sauber. Grün: pauschale-belege (24), unterlagen-steuer (53), steuerjahr (43), wertermittlung, be-gebietsgruppen (68). **Nicht auf Prod.**

## Offen, nicht behoben

- **KI-Text Berlin:** „Die Mieten des Objekts orientieren sich an der durchschnittlichen Miete des Liegenschaftszinssatzes von 8,22 €/m²“. Gemeint sind die Modelldaten der Kauffälle (Ø Miete). Sachlich schief, das gehört in den Prompt im mb-Backend.
- **Gebietsgruppe nicht genannt:** Der Berliner Bericht nennt weder Ortsteil Rudow noch Gebietsgruppe Südost als Grund für den Satz. Die Quelle (GAA Berlin 2026) steht da. Ist es gewünscht, dass die Gruppe im Kundentext steht?
- **Kontingentanzeige veraltet:** Die Karte „Experte · Stufe 3“ zeigte nach zwei Abbuchungen weiter „20 frei“, erst nach Neuladen 17.
- **Vorschau im Beleg-Import** für „nicht umlagefähig“ zeigt Stand + Beleg (22.137). Der Ersatz des Verwaltungsteils (−2.224) erscheint erst nach der Übernahme (19.913).
- **Hinweis BWK:** Bei Dresden und Leipzig steht als Quelle der Bewirtschaftungskosten nach Anlage 3 der Obere Gutachterausschuss **Brandenburg**. Das ist vermutlich nur die Fundstelle der fortgeschriebenen Bundeswerte, sieht im Bericht aber wie eine falsche Landeszuordnung aus.
- **Deploy-Meldung, nicht von mir:** `register-db-abgleich` meldet auf Staging 12 Abweichungen formel/geltungsbereich (vermutlich die Berliner Gebietsgruppen-Sätze v5830).

## Aufgeräumt

- Testobjekte 2026-1292 (Dresden), 2026-1293 (Leipzig), 2026-1294 (Berlin) über die App gelöscht. Nachgezählt in der DB: 0. Ihre Belege lagen nur als Buchungen im Objekt, sie sind mitgefallen, Dateien gab es keine.
- Die Berichte 686 bis 693 bleiben im mb-Backend ohne Objekt stehen, wie bei Reihe B.
- Eigener Tab geschlossen. Andere Objekte nicht angefasst. Beim Laden der Testobjekte gab es keinen Wechsel von einem fremden Objekt, die erste Ladung kam aus der leeren App.
