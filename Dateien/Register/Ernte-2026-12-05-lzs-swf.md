# Ernte 05.12.2026 · Liegenschaftszinssatz und Sachwertfaktor

Dauerauftrag Marcel 05.12.2026 („neben bei durchgehend ernten“). Gebiet: Lücken bei
Liegenschaftszinssatz (LZS) und Sachwertfaktor (SWF), zuerst BY, SL, HB, dann RP und HH,
danach neue Grundstücksmarktberichte 2026 in allen Ländern. Nur Registerdateien, keine
Datenbank, kein Prod.

## Ergebnis in Zahlen

| | Anzahl |
|---|---:|
| neue Werte | **0** |
| neue Sperren | 4 (BY, München Stadt, SWF 2026) |
| Sperren mit belegtem Bestellweg nachgeschärft | 19 (BY) |
| Sperren, die bisher nur Freitext trugen und jetzt `zugang` haben | 113 (BB 15, BE 6, BW 22, MV 1, NW 14, SN 4, ST 23, TH 6) |
| Kontaktdatei berichtigt | 1 (Landkreis München) |

Register danach (messe-schleife-daten, nach Rebase auf die parallelen Ernten VF/WGFZ desselben
Tages): 165 Dateien, 18.517 Sätze, 6.181 Werte (LZS 2.516, SWF 847, UK 297). LZS und SWF sind
durch diese Ernte unverändert. Sperren-Anfrageliste: 12.336 Sperren, 397 Ausschüsse, 368 mit E-Mail.

## Lage vorher gemessen (LZS/SWF je Land, Wert/Sperre)

BY 1/765 · SL 0/72 · HB 0/19 · RP 27/296 · HH 7/3. Bei BY, SL und HB stammen die Sperren
aus vollständigen Durchgängen (05.10., 20.11., 22.11., 26.11.); die Gründe sind belegt
(kostenpflichtig, genehmigungspflichtig, nicht abgeleitet). HH ist vollständig (Formelwerk
LZS, SWF nur EFH amtlich). RP: alle Ausschüsse außer Mainz verkaufen ihre Berichte.

## Was neu ist

### BY · München (Landeshauptstadt), AGS 09162
- Jahresbericht „Immobilienmarktbericht für 2025“ (Juni 2026), Inhaltsverzeichnis frei:
  LZS für Einfamilienhäuser S. 30, durchschnittliche LZS S. 43, Sachwertfaktoren S. 58 mit dem
  Hinweis **„keine Sachwertfaktoren für Eigentumswohnungen“**.
  Quelle: https://lhm.muenchen.swm.de/dam/jcr:e6701022-5eba-4b23-a995-ebf4d48aa3f1/Inhaltsverzeichnis_JB%202025_Hinweis.pdf
- Preis: 85 € (PDF über www.bodenrichtwerte-muenchen.de, Broschüre 85 € zzgl. Einschreiben),
  Bestellformular Stand 06/2026:
  https://stadt.muenchen.de/dam/jcr:996d28e7-dfc8-473f-afd5-0c32e080a1d8/101%20Bestellung%20der%20Bodenrichtwertkarte%20und%20des%20Immobilienmarktberichts_2026.pdf
- LZS ezfh, rhdhh, etw: `auf_anfrage` → `kostenpflichtig` mit Gebühr und `bestell_url`.
- **Neue Datei `ernte-by-20261205.json`** (in SAATDATEIEN): SWF 2026 ezfh, rhdhh, mfh
  `kostenpflichtig` (S. 58), etw `nicht abgeleitet` (wörtlicher Hinweis). Bisher führte das
  Register für München Stadt nur die SWF-Sperren 2024 aus dem Korrekturblatt.

### BY · Günzburg, AGS 09774
- 8 Sperren `auf_anfrage` → `kostenpflichtig`: „in der Regel zwischen 20,00 und 70,00 EUR“,
  zzgl. Porto, Online-Formular oder gutachterausschuss@landkreis-guenzburg.de.
  https://www.landkreis-guenzburg.de/buergerservice/grundstuecksmarktbericht-bestellung/

### BY · Nürnberg, AGS 09564
- Freie Leseprobe des Grundstücksmarktberichts 2025 (Ausgabe April 2026, „Leseprobe ohne
  Daten“): Gebühr 60 EUR zzgl. Porto; SWF Kap. 8.1.1 S. 124 und 8.1.2 S. 132, LZS Kap. 9.1
  S. 137 und 9.2 S. 138.
  https://www.nuernberg.de/imperia/md/gutachterausschuss/dokumente/25v400_gmb_nurnberg_2025_leseprobe.pdf
- SWF 4 Sperren `auf_anfrage` → `kostenpflichtig`; LZS 4 Sperren um Gebühr und Fundstelle ergänzt.

### Kontaktdatei · Landkreis München
`ausschuss_kontakte.json` führte unter „Gutachterausschuss für Grundstückswerte München“ die
Adresse der **Landeshauptstadt** — im Register heißt so aber der **Landkreis** (AGS 09184,
13 Sperren). Die Anfragen für den Landkreis wären an die Stadt gegangen. Jetzt:
gutachterausschuss@lra-m.bayern.de (Landratsamt München, Seite Gutachterausschuss, am
05.12.2026 gelesen); Telefon/Anschrift der Stadt stehen beim Eintrag „…, Landeshauptstadt“.

### `zugang` nachgetragen (113 Sätze, nur aus dem eigenen Sperrtext)
| Datei | Land | zugang |
|---|---|---|
| berlin.json | BE | veraltet (Satz 2024, abgelöst durch 2025/2026) |
| lzs-/swf-be-bb-hh-hb-2026.json | BE | nicht abgeleitet (5) |
| lzs-be-bb-hh-hb-2026.json | BB | nicht abgeleitet (13: Elbe-Elster, MOL, LOS, Uckermark) |
| swf-be-bb-hh-hb-2026.json | BB | frei (2: SPN/OSL, nur Gruppenmittel) |
| lzs-th-st-sn-mv-2026.json | ST | frei (9 Grundzentren, nur Spanne), nicht abgeleitet (14 ETW) |
| lzs-/swf-th-st-sn-mv-2026.json | SN | nicht veröffentlicht (4 Meißen, Marktinformation ohne Werte) |
| lzs-st-th-sh-ni-2025.json | TH | frei (3), nicht abgeleitet (1), veraltet (2 Kyffhäuser 2018) |
| swf-ernte-20261028-mv.json | MV | nicht abgeleitet (Schwerin MFH) |
| swf-nw-2026-block3.json, swf-nw-he-2026-block4.json | NW | nicht abgeleitet (9), frei (5) |
| lzs-/swf-by-bw-2026.json | BW | FORM A kostenpflichtig 7, FORM B genehmigungspflichtig 7, FORM C nichtkommerziell 1, FORM D frei 7 |

## Geprüft, ohne neuen Wert
- **BY Landkreise:** Traunstein (LZS-Auswertung 50 €, Sperre stimmt), Landkreis Augsburg und
  Aichach-Friedberg (Leseproben 2025 ohne Zahlen, „Weitergabe oder Vervielfältigung nicht
  zulässig“), München Herbstanalyse 2026 noch nicht erschienen.
- **SN:** Zwickau 2026 ist die gekürzte öffentliche Fassung (Tabellen 58–62 fehlen im Text),
  Bautzen 2026 Verwertung nur mit Erlaubnis — beide Sperren stimmen. Meine erste Annahme,
  Zwickau liege vollständig frei vor, war falsch (Tab. 58 nur im Inhaltsverzeichnis).
- **BW:** Stuttgart 2026 (Werte nur in der Kaufversion), Sindelfingen/Magstadt und
  Ludwigsburg 2026 schon als genehmigungspflichtig im Register.
- **RP:** Mainz 2026 noch nicht erschienen (Download-Muster 404); Zwischenauswertung des
  OGA (Zu-/Abschläge auf den kostenpflichtigen LGMB 2025) ist allein kein Wert.
- **TH:** JPortal der ThULB per Solr abgefragt (43 Reihen der Ausschüsse): neue Hefte 2026
  nur Gera (LZS, SWF) und Erfurt (SWF) — beide schon geerntet.
- **ST:** LZS- und SWF-Blätter 2026 noch nicht erschienen (jüngste 2025).
- **BB:** SPN/OSL weiter nur GMB 2024.
- **HE:** Immobilienmarktbericht des Landes Hessen 2026 nicht frei auffindbar; Bad Homburg
  druckt einen Auszug (Tab. 11.3) mit dem Vermerk der ZGGH „nicht vom Gutachterausschuss
  beschlossen … nicht § 193 Abs. 5 BauGB“.

## Offene Fragen an Marcel
1. **HE Landeswert 2026:** Der Register-Landessatz (AGS 06, Stufe C) ist von 2025 und hat
   weder `gnd_jahre` noch Baupreisindex-Bezug. Den hessenweiten ZGGH-Faktor 2026 über einen
   regionalen Abdruck (Bad Homburg Tab. 11.3) nachziehen oder auf den Landesbericht warten?
2. **Bad Homburg LZS:** Der Ausschuss „empfiehlt … die von Seiten der ZGGH … ermittelten
   Liegenschaftszinssätze zu nutzen (Tab. 12.3)“. Zählt das als Übernahme in SEIN Dokument
   (dann Wert mit `herkunft`), oder bleibt es bei „nicht abgeleitet“ wie bisher?

## Prüfer
- `node tools/saat-pruefen.mjs marktbericht/backend/src/lib/register/ernte-by-20261205.json` → RC 0
- `node tools/saat-pruefen.mjs --basislinie` → RC 0 (nichts über dem Deckel)
- `node tools/messe-schleife-daten.mjs` → RC 0
- `node tools/sperren-anfrageliste.mjs` → RC 0, Kontaktdatei sauber (381 Einträge)
