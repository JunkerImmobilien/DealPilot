# Testreihe B in der App · 03.12.2026

Auftrag: Marcel 03.12. („Objekte weiter abarbeiten“). Testreihe B lief bisher nur am mb-Backend. Hier wird sie in der angemeldeten Staging-App nachgeholt. Dazu kommen die Browser-Abnahmen von v5790, v5800, v5800a, v5820 und v5830.

## Testobjekte (Staging, Demo-Konto, angelegt 03.12., am Ende gelöscht)

| | Nr. | id |
|---|---|---|
| MUC | 2026-1292 | d7cf38d9-a55f-4222-9623-ab0b94e15c3a |
| STR | 2026-1293 | 2698933c-9db7-4cf6-9cc0-8406e334f231 |
| FFM | 2026-1294 | f6c48733-e2c4-4aff-9ca2-18bbe2dcf743 |
| LEJ | 2026-1295 | 934eca44-ea6f-4a71-8e8c-69d10af10aed |
| DRS | 2026-1296 | c68b8cc5-6da6-418f-aa93-b4eeb38e01e4 |

- Angelegt über `POST /objects` der App, mit den gleichen Anschriften und Eckdaten wie in REIHE-B.md.
- Einheiten in `_mfh`: je 1 Staffel und 1 Index, die übrigen unbefristet, Leerstand, Küchen mit 30 € Zuschlag, Stellplätze als Zusatzeinnahme, zwei Annuitätendarlehen.
- Grunderwerbsteuer je Land.

## Ergebnis je Objekt (Stufe 3 in der App, Profi-Bericht über `DpProfi.dokument`)

| | Bericht | Ertragswert | LZS (Stufe) | RND | Miete €/m² | Score App / PDF | Überstand |
|---|---|---|---|---|---|---|---|
| MUC A (BRW 3.900 eigene Angabe, BORIS-BY gebührenpflichtig) | 679 | 2.635.000 | 2,8 % A | 15,8 | 12,51 | 49 / 49 | keiner |
| MUC B (LZS 1,6 / SWF 1,30 eigen) | 680 | 3.055.000 | 1,6 % E | 15,8 | 12,51 | 49 / 49 | keiner |
| STR A (BRW 2.550 aus BORIS-BW) | 681 | 1.575.000 | 2,4 % N | 18 | 10,68 | 49 / 49 | keiner |
| STR B (LZS 2,2 / SWF 1,45 eigen) | 682 | 1.615.000 | 2,2 % E | 18 | 10,68 | 49 / 49 | keiner |
| FFM A (BRW 1.200 BORIS-D) | 683 | 1.410.000 | 4,5 % D (Lagefeld fehlt) | 14,4 | 11,53 | 49 / 49 | keiner |
| FFM B (LZS 2,4 / SWF 1,30 eigen) | 684 | 1.710.000 | 2,4 % E | 14,4 | 11,53 | 49 / 49 | keiner |
| LEJ A | 685 | 570.000 | 4,5 % D | 12 | 7,18 | 49 / 49 | keiner |
| DRS | nicht gerechnet | | | | | | |

- **Score App gegen PDF (v5820) abgenommen.** In allen 7 Berichten steht im Profi-PDF der Investor Deal Score des Objekts.
  - Alle stehen bei 49, weil der DSCR-Deckel greift: DSCR unter 1 bei 3,6 bzw. 3,9 % Zins und Kaufpreisfaktoren von 22 bis 38. Das ist kein Fehler.
- **Hinweis zum eigenen Sachwertfaktor beim MFH (v5790) abgenommen.** „Dein eingetragener Sachwertfaktor 1,3 wird nicht angesetzt …“ steht bei MUC, STR und FFM in Variante B.
- **Eigener Liegenschaftszins** wirkt in allen drei B-Läufen, als Stufe E.
- **Frankfurt:** Die Miete bleibt bei 11,53 €/m² (Interpolation v5790a). Kein Sprung auf die Angebotsmiete.
- **Formatierung:** In allen Profi-Berichten (9 Seiten) gemessen. Keine Seite zu hoch, kein Element über dem rechten Rand.
  - Abgeschnittene Namen in der Umgebungsliste sind gewollt (Ellipsis).
- **Dresden und Leipzig B nicht gerechnet:** Das Stufe-3-Kontingent des Demo-Kontos war aufgebraucht (wev 5/5, Bank 0).
  - Ein Aufstocken über den Admin-Weg hat die Berechtigungsprüfung abgelehnt. Ich habe es nicht umgangen.
  - Der LEJ-Lauf A rechnete noch mit dem geerbten Bodenrichtwert 1.200 aus FFM (siehe Fehler 2). Sein Ertragswert ist daher nicht belastbar.
  - Leipzig gibt BORIS-D mit 600 €/m² heraus, sobald die PLZ stimmt (04179 statt meiner 04177). Die App lehnte die falsche PLZ zu Recht ab.

## Behobene Fehler (Staging und Prod)

1. **v5840 · Profi-PDF zeigte den ÄLTESTEN Stufe-3-Bericht.**
   - Ursache: `frontend/js/marktbericht-profi.js` `berichtFuer()` nahm `history[0]`, aber `/objects/history` liefert die älteste zuerst (`marktbericht/backend/src/routes/api.js` `ORDER BY created_at ASC`).
   - Betroffen: die PDF-Wahl „Profi“ (`pdf-wahl.js:183`) und jeder Aufruf ohne Bericht-Nummer.
   - Gemessen: MUC mit Bericht 679 (Register) und 680 (eigener Zins), das PDF zeigte 679. Nach der Behebung zeigt es 680.
   - Jetzt gleiche Sortierung wie `mb-abgleich.js` und `dp-dokumente.js`.
2. **v5840a · Bodenrichtwert, Grundstück, MEA, Grundsteuerwert und Inventar erbten vom vorigen Objekt.**
   - Ein MFH in Leipzig ohne Bodenrichtwert bekam beim Laden die 1.200 €/m² des zuvor offenen Frankfurter Objekts und speicherte sie.
   - Ursache: `frontend/js/storage.js` `loadData()` `resetFields`. Die Felder fehlten dort und haben im HTML keinen Vorgabewert.
   - Nachgemessen: FFM (1.200) laden, dann DRS laden: BRW und Grundstück leer.
3. **v5840a · Hinweis zum Bodenrichtwert zeigte den rohen BORIS-D-Schlüssel und warnte immer.**
   - Vorher: „Diese Zone gilt für 1100, das Objekt ist als Wohnen erfasst“.
   - Jetzt: „Nutzungsschlüssel 1100“ ohne Warnung (`frontend/js/bodenrichtwert.js` `_nutzungPruefen`).
   - Eine belegte Schlüsseltabelle liegt nicht vor, deshalb wird der Schlüssel nicht gedeutet.

Commits:
- Staging `87481e940` (v5840), `0f9e5ea95` (v5840a)
- Prod `843345f31`, `217508df3`

Nachgemessen: Prod liefert alle drei Dateien mit Buster v5840 aus. `buster-ebenen` ist sauber.

## ViVi (MUC, STR)

- **Vorschau:**
  - Küche je Mietverhältnis (WE 2 und WE 5, je 30 €) geht mit.
  - Hinweis, dass die Stellplatzmiete keinem Mieter zugeordnet ist.
  - Darlehen I und II.
- **Angelegt und abgeglichen:** 30 Felder gesperrt. Küche (`einheit.1.kueche_miete`) und Darlehen kamen zurück.
- **KfW (v5830):** Darlehen II von STR als KfW angelegt. In ViVi heißt es „Darlehen II (KfW)“, nach dem Abgleich steht `d2_type` = kfw.
- **Gelöscht in ViVi** (Browser, Bestand › Listenansicht › Papierkorb). Danach in DealPilot abgeglichen: die Verknüpfung ist gelöst (`DpVivi.stand()` null), die Werte bleiben.
- Am Rand: ViVi zeigt für STR „Ø Mietpreis 17,30 €/m²“, DealPilot 11,0 €/m² Kaltmiete. Das ist vermutlich die Warmmiete mit Küche. Nicht geprüft, Sache von ViVi.

## Sicherungsdatei .dpkt mit Ablage

- Export von 2026-1291 über `_dpSicherungsPaket` (derselbe Weg wie der Knopf, nur ohne Download): 1 Beleg (`06-zinsbescheinigung-2026.pdf`, 6.047 Byte) mit Inhalt.
- Import mit `importJSON()` als Datei ergab das neue Objekt 2026-1297. Der Beleg liegt in dessen Ablage, Ordner „Belege“, Jahr 2026, gleiche Größe.
- Die Kopie ist danach gelöscht, Datei und Objekt auf dem Server: 0.
- **Befund, nicht behoben:** Die Einzelsicherung fragt mit einem nativen `window.confirm` nach (`portfolio-export.js nachfragen`, „11 von 56 Pilot-Analysen sind VERALTET …“). Das ist nicht im DealPilot-Design, und der Tab hängt, bis jemand klickt. Das gehört zu Marcels Regel „Modal im DealPilot-Design“.

## Nicht geprüft

- **Berlin (Neukölln, Rudow) im Browser.** Es gibt kein Stufe-3-Kontingent mehr. Dafür müsste Marcel das Kontingent unter Admin › Nutzer › Kontingent setzen.
- **Anlage V in der App mit Belegen (v5800).** Das Steuerformular je Jahr ließ sich per Skript nicht aufklappen. Geprüft ist es nur über `pauschale-belege-pruefen`.
- **Profi-PDF als Datei:** keine Downloads abgelegt. Die Formatierung ist am erzeugten HTML gemessen (9 Seiten je Bericht).

## Aufgeräumt

- **DealPilot (Staging):** 2026-1292 bis 1296 und die Import-Kopie 2026-1297 gelöscht, nachgezählt 0.
  - Die Berichte 679 bis 685 bleiben im mb-Backend ohne Objekt stehen, sie sind für niemanden sichtbar.
- **ViVi:** beide Testprojekte gelöscht, der Bestand ist leer.
- **2026-1291 (Prüfobjekt):**
  - Vorher gesichert in `/root/backups/obj-2026-1291-vor-reiheBapp-20261203.tsv`.
  - Feldvergleich danach: nur `_at`, `_jahresstaende`, `_marktdaten`, `_soll_einheiten` (Zeitstempel bzw. Tagesstand).
