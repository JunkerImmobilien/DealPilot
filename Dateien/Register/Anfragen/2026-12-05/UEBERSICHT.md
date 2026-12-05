# Anfragen an die Gutachterausschüsse · vorbereitet am 05.12.2026

> **Nichts ist versendet, nichts ist in eine Datenbank geschrieben.** Dieser Ordner enthält 3 Mustertexte und 40 fertige Entwürfe. Grundlage: Punkt 3 aus `Dateien/Register/naechste-ernte-2026-12-05.md`.

## Deine Entscheidungen, Marcel

1. **Versand ja oder nein?** Drei Möglichkeiten:
   - **a) alle 40 auf einmal.**
   - **b) in Wellen (Vorschlag):** zuerst die 17 Entwürfe ohne Kaufpreis (Art A und C, kosten nur eine Mail), parallel Entwurf 01 Rheinland-Pfalz (150 € für 35 Gebiete und 3,9 Mio. Einwohner, der mit Abstand beste Kauf). Die übrigen Käufe erst, wenn die ersten Antworten zeigen, ob ein gekaufter Bericht die gewerbliche Nutzung überhaupt abdeckt.
   - **c) noch nicht versenden.**
2. **Budget für Käufe:** Alle bezifferten kostenpflichtigen Berichte der Top 40 kosten zusammen **1.569,60 €** (19 Berichte, Spanne 1.472,60 € bis 1.569,60 €, weil der Landkreis Leipzig 70 bis 167 € verlangt). Dazu kommen **4 Berichte ohne bekannten Preis** (GAA in Stuttgart, GAA im Erzgebirgskreis, GAA LK Mittelsachsen, GAA LK Görlitz). Die Preise sind Brutto (Junker Solution zieht als Kleinunternehmer keine Vorsteuer). Die meisten Berichte erscheinen jährlich, die Summe fällt also jedes Jahr wieder an.
3. **Obergrenze für Lizenzentgelte:** Die Texte fragen überall, ob der Kauf die gewerbliche Nutzung abdeckt und was eine Lizenz kostet. Ab welchem Betrag je Ausschuss und Jahr willst du vor einer Zusage gefragt werden?
4. **Absender:** Von welcher Adresse gehen die Mails raus, und soll die Signatur Anschrift und Telefon tragen? Die Entwürfe enden wie die Vorlage vom 20.11. mit „Marcel Junker, Junker Solution · DealPilot“.
5. **Status nach dem Versand** setzt du in Admin › Register & Ernte › Anfragen an Ämter auf „angefragt“. Claude schreibt dort nicht. Heute steht in `mb.amt_anfragen` (Staging) genau eine Zeile: Oder-Spree, „offen“.

## Was die 40 Anfragen freischalten würden

- **16.256.066 Einwohner** in **114 Gebieten** (Gemeinden oder Kreise), für die das Register heute keinen Liegenschaftszins oder keinen Sachwertfaktor führt (München Landeshauptstadt zum Beispiel nur beim Sachwertfaktor).
- Liegenschaftszins-Gebiete je Land in den Top 40: BW 45, RP 35, SN 10, BY 9, SH 6, MV 5, SL 2, HB 1.
- Gegen die Planung: **RP 35 von 35** Gemeinden bzw. Kreisen (ein Kauf), **BW 45 von 448** (Esslingen allein 41, dazu Stuttgart, Karlsruhe, Mannheim, Freiburg), **BY 9 von 85** Kreisen. BW und BY bestehen aus vielen kleinen Ausschüssen mit wenigen Einwohnern, deshalb stehen sie nach Einwohnern weiter hinten (siehe unten).

## Top 10

| Nr | Land | Ausschuss | Einwohner ohne LZS/SWF | Art | Gebühr |
|---:|---|---|---:|---|---:|
| 1 | RP | Oberer GAA Rheinland-Pfalz (Landesgrundstücksmarktbericht) | 3.899.134 | B+C | 150 € |
| 2 | BY | GAA München, Landeshauptstadt | 1.505.036 | B | 85 € |
| 3 | BW | GAA in Stuttgart | 609.365 | B | unbekannt |
| 4 | BY | GAA Nürnberg | 531.159 | B | 60 € |
| 5 | BW | Gutachterausschuss für den Landkreis Esslingen (GuA LKES) | 408.812 | B | 60 € |
| 6 | HB | GAA in Bremen (bei GeoInformation Bremen) | 588.413 | B | 50 € |
| 7 | BY | GAA München (Landkreis) | 353.994 | C+A | unbekannt |
| 8 | SN | GAA im Erzgebirgskreis | 315.274 | B+C | unbekannt |
| 9 | SN | GAA LK Mittelsachsen | 294.037 | B+C | unbekannt |
| 10 | BW | GAA in Karlsruhe | 309.247 | B | 50 € |

## Die drei Anfragearten

| Art | Muster | wofür | Anzahl (Hauptart) |
|---|---|---|---:|
| A | `MUSTER-A-Nutzungserlaubnis.md` | Werte stehen im Bericht, Nutzung genehmigungspflichtig oder nur nichtkommerziell | 11 |
| B | `MUSTER-B-Bezug-mit-Lizenz.md` | Werte nur im kostenpflichtigen Vollbericht, erst Nutzung klären, dann kaufen | 17 |
| C | `MUSTER-C-Veroeffentlichung-Auskunft.md` | Werte auf Anfrage oder nicht veröffentlicht, Bitte um Auskunft und Veröffentlichung | 12 |

Hat ein Ausschuss mehrere Gründe, nimmt der Entwurf die Art mit den meisten Sperren und hängt für die übrigen Kennzahlen einen Satz an. Alle Kundentexte sind ohne Gedankenstrich und ohne Semikolon geschrieben (geprüft per grep).

## Alle 40 Entwürfe

| Nr | Land | Ausschuss | An | Einwohner ohne LZS/SWF | Gebiete | Kennzahlen | Art | Gebühr | Entwurf |
|---:|---|---|---|---:|---:|---|---|---:|---|
| 1 | RP | Oberer GAA Rheinland-Pfalz (Landesgrundstücksmarktbericht) | oga.rlp@vermkv.rlp.de | 3.899.134 | 35 | LZS, SWF, VGF, UK Fläche, UK WGFZ | B+C | 150 € | [01-RP-OGA-Landesgrundstuecksmarktbericht.md](01-RP-OGA-Landesgrundstuecksmarktbericht.md) |
| 2 | BY | GAA München, Landeshauptstadt | gutachterausschuss@muenchen.de | 1.505.036 | 1 | SWF, VGF | B | 85 € | [02-BY-Muenchen-Landeshauptstadt.md](02-BY-Muenchen-Landeshauptstadt.md) |
| 3 | BW | GAA in Stuttgart | stadtmessungsamt@stuttgart.de | 609.365 | 1 | LZS, SWF, VGF, UK WGFZ | B | unbekannt | [03-BW-Stuttgart.md](03-BW-Stuttgart.md) |
| 4 | BY | GAA Nürnberg | geo-kb@stadt.nuernberg.de | 531.159 | 1 | LZS, SWF, VGF, UK Fläche, UK WGFZ | B | 60 € | [04-BY-Nuernberg.md](04-BY-Nuernberg.md) |
| 5 | BW | Gutachterausschuss für den Landkreis Esslingen (GuA LKES) | info@gua-lkes.de | 408.812 | 41 | LZS, SWF, VGF, UK Fläche | B | 60 € | [05-BW-LK-Esslingen.md](05-BW-LK-Esslingen.md) |
| 6 | HB | GAA in Bremen (bei GeoInformation Bremen) | gutachterausschuss@geo.bremen.de | 588.413 | 1 | LZS, VGF | B | 50 € | [06-HB-Bremen.md](06-HB-Bremen.md) |
| 7 | BY | GAA München (Landkreis) | gutachterausschuss@lra-m.bayern.de | 353.994 | 1 | LZS, SWF, VGF, UK WGFZ | C+A | unbekannt | [07-BY-LK-Muenchen.md](07-BY-LK-Muenchen.md) |
| 8 | SN | GAA im Erzgebirgskreis | gutachterausschuss@kreis-erz.de | 315.274 | 1 | LZS, SWF, VGF, UK Fläche, UK WGFZ | B+C | unbekannt | [08-SN-Erzgebirgskreis.md](08-SN-Erzgebirgskreis.md) |
| 9 | SN | GAA LK Mittelsachsen | gutachterausschuss@landkreis-mittelsachsen.de | 294.037 | 1 | LZS, SWF, VGF, UK Fläche, UK WGFZ | B+C | unbekannt | [09-SN-LK-Mittelsachsen.md](09-SN-LK-Mittelsachsen.md) |
| 10 | BW | GAA in Karlsruhe | gga@karlsruhe.de | 309.247 | 1 | LZS, SWF, VGF, UK Fläche | B | 50 € | [10-BW-Karlsruhe.md](10-BW-Karlsruhe.md) |
| 11 | SN | GAA LK Zwickau | gaa@landkreis-zwickau.de | 303.634 | 1 | LZS, SWF, VGF, UK Fläche | B | 140 € | [11-SN-LK-Zwickau.md](11-SN-LK-Zwickau.md) |
| 12 | SL | GAA für den Regionalverband Saarbrücken | gutachterausschuss@rvsbr.de | 331.994 | 1 | LZS, SWF, UK Fläche, UK WGFZ | A+C+B | 50 € | [12-SL-Regionalverband-Saarbruecken.md](12-SL-Regionalverband-Saarbruecken.md) |
| 13 | BY | GAA Augsburg | bodenrichtwert@augsburg.de | 301.786 | 1 | LZS, SWF, VGF, UK WGFZ | B+C+A | 50 € | [13-BY-Augsburg.md](13-BY-Augsburg.md) |
| 14 | SH | GAA im Kreis Pinneberg | gutachterausschuss-pinneberg@lvermgeo.landsh.de | 325.858 | 1 | LZS, SWF, UK Fläche, UK WGFZ | A+C | 0 € | [14-SH-Pinneberg.md](14-SH-Pinneberg.md) |
| 15 | BW | GAA in Mannheim | gutachterausschuss@mannheim.de | 319.536 | 1 | LZS, SWF, VGF | B+C | 40 € | [15-BW-Mannheim.md](15-BW-Mannheim.md) |
| 16 | SN | GAA LK Bautzen | gutachterausschuss@lra-bautzen.de | 290.610 | 1 | LZS, SWF, VGF, UK Fläche | A | 0 € | [16-SN-LK-Bautzen.md](16-SN-LK-Bautzen.md) |
| 17 | SN | GAA LK Leipzig | gutachterausschuss@lk-l.de | 259.516 | 1 | LZS, SWF, VGF, UK Fläche, UK WGFZ | B+C | 167 € | [17-SN-LK-Leipzig.md](17-SN-LK-Leipzig.md) |
| 18 | SN | GAA in der Stadt Chemnitz | gutachterausschuss@stadt-chemnitz.de | 247.252 | 1 | LZS, SWF, VGF, UK Fläche, UK WGFZ | B+C | 65 € | [18-SN-Chemnitz.md](18-SN-Chemnitz.md) |
| 19 | MV | GAA LK Mecklenburgische Seenplatte | gaa@lk-seenplatte.de | 245.998 | 1 | LZS, SWF, VGF, UK Fläche, UK WGFZ | A | 0 € | [19-MV-LK-Mecklenburgische-Seenplatte.md](19-MV-LK-Mecklenburgische-Seenplatte.md) |
| 20 | SN | GAA LK Görlitz | gutachterausschuss@kreis-gr.de | 241.749 | 1 | LZS, SWF, VGF, UK Fläche, UK WGFZ | C+B | unbekannt | [20-SN-LK-Goerlitz.md](20-SN-LK-Goerlitz.md) |
| 21 | SH | GAA im Kreis Segeberg | gutachterausschuss@segeberg.de | 283.770 | 1 | LZS, SWF, UK Fläche, UK WGFZ | C+A | 0 € | [21-SH-Segeberg.md](21-SH-Segeberg.md) |
| 22 | MV | GAA LK Vorpommern-Greifswald | gutachterausschuss@kreis-vg.de | 225.867 | 1 | LZS, SWF, VGF, UK Fläche, UK WGFZ, RoF | A | 0 € | [22-MV-LK-Vorpommern-Greifswald.md](22-MV-LK-Vorpommern-Greifswald.md) |
| 23 | SH | GAA im Kreis Rendsburg-Eckernförde | gutachterausschuss@kreis-rd.de | 277.263 | 1 | LZS, SWF, VGF | B+A | 50 € | [23-SH-Rendsburg-Eckernfoerde.md](23-SH-Rendsburg-Eckernfoerde.md) |
| 24 | SN | GAA LK Sächsische Schweiz-Osterzgebirge | gutachterausschuss@landratsamt-pirna.de | 242.471 | 1 | LZS, SWF, VGF, UK Fläche | A | 0 € | [24-SN-LK-Saechsische-Schweiz-Osterzgebirge.md](24-SN-LK-Saechsische-Schweiz-Osterzgebirge.md) |
| 25 | BY | GAA LK Augsburg | gutachterausschuss@lra-a.bayern.de | 263.381 | 1 | LZS, SWF, VGF | C+B | 280 € | [25-BY-LK-Augsburg.md](25-BY-LK-Augsburg.md) |
| 26 | BY | GAA Fürstenfeldbruck | gutachterausschuss@lra-ffb.bayern.de | 218.580 | 1 | LZS, SWF, VGF, UK Fläche, UK WGFZ | C+A+B | 50 € | [26-BY-Fuerstenfeldbruck.md](26-BY-Fuerstenfeldbruck.md) |
| 27 | MV | GAA LK Vorpommern-Rügen | gutachterausschuss@lk-vr.de | 217.817 | 1 | LZS, SWF, VGF, UK Fläche, UK WGFZ | A | 0 € | [27-MV-LK-Vorpommern-Ruegen.md](27-MV-LK-Vorpommern-Ruegen.md) |
| 28 | BY | GAA LK Rosenheim | gutachterausschuss@lra-rosenheim.de | 258.824 | 1 | LZS, SWF, VGF | C+B | 40 € | [28-BY-LK-Rosenheim.md](28-BY-LK-Rosenheim.md) |
| 29 | MV | GAA in der Hanse- und Universitätsstadt Rostock | gutachterausschuss@rostock.de | 204.929 | 1 | LZS, SWF, VGF, UK Fläche, UK WGFZ, RoF | A | 0 € | [29-MV-Hanse-und-Universitaetsstadt-Rostock.md](29-MV-Hanse-und-Universitaetsstadt-Rostock.md) |
| 30 | MV | GAA LK Rostock | gutachterausschuss@lkros.de | 218.123 | 1 | LZS, SWF, VGF, UK Fläche, RoF | A | 0 € | [30-MV-LK-Rostock.md](30-MV-LK-Rostock.md) |
| 31 | BW | GAA in Freiburg i. Br. | gutachterausschuss@freiburg.de | 238.299 | 1 | LZS, SWF, VGF | B+C | 47,60 € | [31-BW-Freiburg-i-Br.md](31-BW-Freiburg-i-Br.md) |
| 32 | SN | GAA LK Nordsachsen | gutachterausschuss@lra-nordsachsen.de | 198.639 | 1 | LZS, SWF, VGF, UK Fläche, UK WGFZ | B+C | 60 € | [32-SN-LK-Nordsachsen.md](32-SN-LK-Nordsachsen.md) |
| 33 | SH | GAA im Kreis Stormarn | ga@kreis-stormarn.de | 247.394 | 1 | LZS, SWF, UK WGFZ | A+C | 0 € | [33-SH-Stormarn.md](33-SH-Stormarn.md) |
| 34 | SN | GAA LK Meißen | gutachterausschuss@kreis-meissen.de | 238.334 | 1 | LZS, SWF, UK Fläche | C | unbekannt | [34-SN-LK-Meissen.md](34-SN-LK-Meissen.md) |
| 35 | BY | GAA LK Regensburg | gutachterausschuss@landratsamt-regensburg.de | 196.410 | 1 | LZS, SWF, VGF, UK Fläche | C | unbekannt | [35-BY-LK-Regensburg.md](35-BY-LK-Regensburg.md) |
| 36 | BY | GAA LK Passau | gutachterausschuss@landkreis-passau.de | 194.329 | 1 | LZS, SWF, VGF, UK Fläche | C | unbekannt | [36-BY-LK-Passau.md](36-BY-LK-Passau.md) |
| 37 | SH | GAA im Kreis Schleswig-Flensburg | gutachterausschuss@schleswig-flensburg.de | 205.816 | 1 | LZS, SWF, VGF | C | 0 € | [37-SH-Schleswig-Flensburg.md](37-SH-Schleswig-Flensburg.md) |
| 38 | BY | GAA LK Ansbach | gaa@landratsamt-ansbach.de | 187.487 | 1 | LZS, SWF, VGF, UK Fläche | C | unbekannt | [38-BY-LK-Ansbach.md](38-BY-LK-Ansbach.md) |
| 39 | SL | GAA für den Landkreis Saarlouis | amt62@kreis-saarlouis.de | 204.087 | 1 | LZS, SWF, UK Fläche, UK WGFZ | C+B | 75 € | [39-SL-LK-Saarlouis.md](39-SL-LK-Saarlouis.md) |
| 40 | SH | GAA in der Landeshauptstadt Kiel | gutachterausschuss@kiel.de | 251.842 | 1 | LZS, SWF | A | 0 € | [40-SH-Landeshauptstadt-Kiel.md](40-SH-Landeshauptstadt-Kiel.md) |

## Kosten, wenn alle kostenpflichtigen Berichte der Top 40 gekauft würden

| Nr | Ausschuss | Preis | Wortlaut |
|---:|---|---:|---|
| 1 | Oberer GAA Rheinland-Pfalz (Landesgrundstücksmarktbericht) | 150 € | Landesgrundstücksmarktbericht 2025 als PDF 150 €, ein Kauf für alle 13 Bereiche (Druck 200 €) |
| 2 | GAA München, Landeshauptstadt | 85 € | Immobilienmarktbericht 2025, 85 € (PDF oder Broschüre) |
| 3 | GAA in Stuttgart | unbekannt | Volltext beim Kundenzentrum des Stadtmessungsamts, Preis nicht beziffert |
| 4 | GAA Nürnberg | 60 € | Grundstücksmarktbericht Nürnberg 2025, 60 € (gedruckt zzgl. Porto) |
| 5 | Gutachterausschuss für den Landkreis Esslingen (GuA LKES) | 60 € | Grundstücksmarktbericht 2025 als PDF, 60 € |
| 6 | GAA in Bremen (bei GeoInformation Bremen) | 50 € | Vollbericht 50 € (PDF), Verbreitung zusätzlich genehmigungspflichtig |
| 8 | GAA im Erzgebirgskreis | unbekannt | auf schriftlichen Antrag gegen Gebührenbescheid, Höhe vorab zu erfragen |
| 9 | GAA LK Mittelsachsen | unbekannt | schriftliche Anfrage gegen Gebühr nach Gebührenordnung, Höhe nicht genannt |
| 10 | GAA in Karlsruhe | 50 € | Immobilienmarktbericht 2025 als PDF, 50 € |
| 11 | GAA LK Zwickau | 140 € | Vollversion 140 €, Verwertung zusätzlich erlaubnispflichtig |
| 12 | GAA für den Regionalverband Saarbrücken | 50 € | Vollversion GMB 2024, 50 €, Verbreitung genehmigungspflichtig |
| 13 | GAA Augsburg | 50 € | Marktbericht 2025, 50 € über BORIS-Bayern |
| 15 | GAA in Mannheim | 40 € | Grundstücksmarktbericht als PDF 40 € (Druck 50 €) |
| 17 | GAA LK Leipzig | 167 € | aktueller Bericht 70 bis 167 € laut Gutachterausschusssatzung, angesetzt die Obergrenze |
| 18 | GAA in der Stadt Chemnitz | 65 € | Bericht 65 € (PDF oder Druck), Verwertung zusätzlich erlaubnispflichtig |
| 20 | GAA LK Görlitz | unbekannt | kein Bericht online, Gebühr bei der Geschäftsstelle zu erfragen |
| 23 | GAA im Kreis Rendsburg-Eckernförde | 50 € | vollständiger Grundstücksmarktbericht 2025 mit Tabellen, 50 € |
| 25 | GAA LK Augsburg | 280 € | wertermittlungsrelevante Daten als PDF-Rechner 280 € (Paket mit Bericht 340 €) |
| 26 | GAA Fürstenfeldbruck | 50 € | Geschäftsstellenbericht 2024, 50 € über BORIS-Bayern |
| 28 | GAA LK Rosenheim | 40 € | BORIS-Bayern-Produkt Vergleichsfaktoren bebaute Grundstücke 2023 bis 2024, 40 € (ohne ETW) |
| 31 | GAA in Freiburg i. Br. | 47,60 € | Immobilienmarktbericht als PDF 40 € zzgl. 19 % USt = 47,60 € |
| 32 | GAA LK Nordsachsen | 60 € | aktueller Bericht 60 € (Amtsblatt Nordsachsen) |
| 39 | GAA für den Landkreis Saarlouis | 75 € | Grundstücksmarktbericht des Saarlandes (ZGGA), 75 € |
| | **Summe beziffert** | **1.569,60 €** | Spanne 1.472,60 € bis 1.569,60 €, dazu 4 ohne Preis |

Nicht eingerechnet: Lizenzentgelte für die gewerbliche Nutzung (unbekannt, das fragen die Texte), Versand gedruckter Ausgaben, Gebühren für Auskünfte der Art C. Die Ausschüsse der Art A geben ihren Bericht meist kostenlos ab (Vorpommern-Rügen verlangt 50 € Schutzgebühr je gedrucktem Exemplar), die Hürde ist dort nur die Erlaubnis.

## Wie die Rangfolge entsteht

- **Lücke** = Gebiet (AGS), für das das Register eine Sperre dieser Kennzahl mit einem durch Anfrage lösbaren Grund führt und keinen Wert derselben Kennzahl, weder auf dem Gebiet noch auf dem Kreis darüber noch in einer Gemeinde des Kreises. Gelesen über `leseSaatdateien(SAATDATEIEN)` am Stand `origin/staging` d5c886378 (18.525 Sätze).
- **Lösbar:** kostenpflichtig (Art B), genehmigungspflichtig und nichtkommerziell (Art A), auf Anfrage, auf Anfrage kostenfrei, nicht veröffentlicht (Art C). Nicht angefragt wird bei „nicht abgeleitet“, „frei bzw. kostenfrei, aber nicht verwertbar“, „veraltet“ und „ohne Angabe“, dort bringt eine Anfrage keinen Wert.
- **Einwohner:** `mb.makro_werte` (`bevoelkerung`, `bevoelkerung_gemeinde`, Jahr 2025) auf Staging, nur per SELECT gelesen. Liegt eine Gemeinde in einem Kreis, der selbst Lücke ist, zählt sie nicht doppelt.
- **Punkte** = Summe über die Kennzahlen aus Einwohner ohne Wert × Gewicht: LZS 1,0, SWF 0,7, Vergleichsfaktor 0,4, Umrechnungskoeffizienten 0,2, sonst 0,1. So steht vorn, wer viele Einwohner hat und den Liegenschaftszins freischaltet.
- **Rheinland-Pfalz** ist zu einem Entwurf zusammengefasst: alle Bereiche hängen am Landesgrundstücksmarktbericht des Oberen Gutachterausschusses, ein Kauf deckt alle 13 Bereiche ab. Die Kopie an die örtlichen Geschäftsstellen ist optional.
- **Kontrolle gegen die Planung:** Die Zählung ergibt dieselben Zahlen wie `naechste-ernte-2026-12-05.md` (LZS ohne Wert: BW kostenpflichtig 340, genehmigungspflichtig 108, BY auf Anfrage 61, kostenpflichtig 24, RP 35).
- **Empfänger** nur aus `marktbericht/backend/src/lib/ausschuss_kontakte.json` (belegte Funktionspostfächer, Beleg und Lesedatum stehen in jedem Entwurf).

## Vor dem Versand prüfen

- **13 Augsburg (Stadt):** Die Kontaktdatei sagt, eine Quelle des Satzes sei eine Leseprobe des Landkreises. Zuordnung vor dem Versand ansehen.
- **07 Landkreis München:** Adresse erst am 05.12.2026 von der Stadt auf das Landratsamt korrigiert (`gutachterausschuss@lra-m.bayern.de`).
- **39 Saarlouis:** `zgga@lvgl.saarland.de` (Zentrale Geschäftsstelle, Herausgeberin des Landesberichts) ist nicht belegt, deshalb geht der Entwurf an das Kreisamt. Saarlouis braucht den Landesbericht des Saarlandes (75 €), der Regionalverband Saarbrücken seine eigene Vollversion (50 €), beide stehen in der Summe.
- **01 Rheinland-Pfalz:** Für die Stadt Trier gibt es keine belegte Adresse, sie fehlt in der Kopie.
- **Sachsen (08, 09, 11, 16, 17, 18, 20, 24, 32, 34):** Das Register nennt Sachsen bei LZS und SWF flächendeckend genehmigungspflichtig. Die Texte der Art B fragen deshalb ausdrücklich nach dem Nutzungsrecht, nicht nur nach dem Preis. Vorbild: Dresden und Leipzig haben am 01.10.2026 eine Nutzungserlaubnis erteilt (`wissen/2026-10-01.md`).

## Nicht in den Top 40

- **Schon vorbereitet, nicht neu angelegt:** Oberer Gutachterausschuss Brandenburg (`../2026-11-20-OGA-Brandenburg-Nutzungserlaubnis.md`), Straubing-Bogen und Roth (`../2026-11-21-Straubing-Bogen-und-Roth-Nutzungserlaubnis.md`, Rang 109 und 123). Auch sie warten auf deinen Versand.
- **Baden-Württemberg:** 107 Ausschüsse mit lösbarer Lücke, 5 davon in den Top 40. Die übrigen 102 sind meist Gemeinde-Ausschüsse mit einer bis wenigen Gemeinden: 27 kostenpflichtig (227 LZS-Gebiete, 2.572.139 Einwohner), 12 genehmigungspflichtig (131 LZS-Gebiete, 1.297.064 Einwohner), 63 auf Anfrage (68 LZS-Gebiete, 1.555.207 Einwohner). Für sie reichen die Muster mit den Angaben aus `../../Sperren-Anfrageliste.csv`.
- **Ohne belegte E-Mail:** 17 von 270 Ausschüssen mit lösbarer Lücke.

**Rang 41 bis 80** (für eine zweite Runde):

| Rang | Land | Ausschuss | E-Mail | Einwohner ohne LZS/SWF | Gebiete | Art |
|---:|---|---|---|---:|---:|---|
| 41 | BY | GAA Freising | gutachterausschuss@kreis-fs.de | 184.399 | 1 | A+C |
| 42 | BY | GAA Neu-Ulm | gutachterausschuss@landkreis-nu.de | 183.829 | 1 | C |
| 43 | SN | GAA im Vogtlandkreis | gutachterausschuss@vogtlandkreis.de | 216.387 | 1 | A |
| 44 | BY | GAA LK Aschaffenburg | gutachterausschuss@lra-ab.bayern.de | 170.120 | 1 | C |
| 45 | MV | GAA LK Nordwestmecklenburg | gutachterausschuss@nordwestmecklenburg.de | 155.869 | 1 | A |
| 46 | BY | GAA Nürnberger Land | gaa-boris@nuernberger-land.de | 168.282 | 1 | C+B |
| 47 | SL | GAA für die Landeshauptstadt Saarbrücken | vermessungsamt@saarbruecken.de | 182.859 | 1 | C+B |
| 48 | BW | Gemeinsamer GAA bei der Stadt Göppingen | gutachterausschuss@goeppingen.de | 180.783 | 23 | A |
| 49 | BY | GAA LK Würzburg | gutachterausschuss@lra-wue.bayern.de | 161.586 | 1 | C |
| 50 | BY | GAA Traunstein | gutachterausschuss@traunstein.bayern | 175.319 | 1 | B+C |
| 51 | BW | Gemeinsamer GAA (Geschäftsstelle c/o Universitätsstadt Tübingen) | gutachterausschuss@tuebingen.de | 165.335 | 10 | B+A |
| 52 | BY | GAA Ebersberg | gutachterausschuss@lra-ebe.de | 144.526 | 1 | C+B+A |
| 53 | SL | GAA für den Saarpfalz-Kreis | gutachterausschuss@saarpfalz-kreis.de | 143.300 | 1 | C+B |
| 54 | BY | GAA Dachau | gutachterausschuss@lra-dah.bayern.de | 154.176 | 1 | C+A |
| 55 | BY | GAA Erding | gutachterausschuss@lra-ed.de | 140.456 | 1 | A+C |
| 56 | BY | GAA LK Landshut | gutachterausschuss@landkreis-landshut.de | 162.624 | 1 | C |
| 57 | BW | GAA für den Bereich nördlicher Rhein-Neckar-Kreis | gutachterausschuss@gaa-nrnk.de | 161.673 | 14 | A+C |
| 58 | BY | GAA Unterallgäu | gutachterausschuss@lra.unterallgaeu.de | 147.386 | 1 | C |
| 59 | BW | Gemeinsamer Gutachterausschuss Westlicher Landkreis Ravensburg | gutachterausschuss@ravensburg.de | 158.090 | 23 | B+C |
| 60 | BW | Gemeinsamer Gutachterausschuss Offenburg-Kinzigtal | gutachterausschuss@offenburg.de | 156.409 | 22 | B+C |
| 61 | BY | GAA Fürth | gutachterausschuss@fuerth.de | 131.344 | 1 | B+C+A |
| 62 | BW | GAA in Heidelberg | wertermittlung@heidelberg.de | 156.092 | 1 | B+A |
| 63 | BY | GAA Ostallgäu | gutachterausschuss@lra-oal.bayern.de | 142.065 | 1 | C+B |
| 64 | BY | GAA Oberallgäu | gutachterausschuss@lra-oa.bayern.de | 155.421 | 1 | C |
| 65 | SH | GAA im Kreis Plön | gutachterausschuss.kreis_ploen@lvermgeo.landsh.de | 130.318 | 1 | B |
| 66 | BY | GAA Starnberg | gutachterausschuss@lra-starnberg.de | 139.709 | 1 | C+A |
| 67 | BY | GAA Weilheim-Schongau | gutachterausschuss@lra-wm.bayern.de | 139.241 | 1 | B+C+A |
| 68 | BY | GAA Regensburg | gutachterausschuss@regensburg.de | 151.517 | 1 | C |
| 69 | BW | Zweckverband Gemeinsamer Gutachterausschuss im Enzkreis (Geschäftsstelle Mühlacker) | Gutachter@gua-enzkreis.de | 186.176 | 26 | A+B |
| 70 | BY | GAA Schwandorf | Gutachterausschuss@lra-sad.de | 149.363 | 1 | C |
| 71 | BY | GAA Eichstätt | gutachterausschuss@lra-ei.bayern.de | 135.982 | 1 | C |
| 72 | BY | GAA Donau-Ries | gutachterausschuss@lra-donau-ries.de | 135.262 | 1 | C |
| 73 | BW | Gemeinsamer Gutachterausschuss Heidenheim | gutachterausschuss@heidenheim.de | 135.075 | 11 | C+B |
| 74 | BY | GAA Landsberg am Lech | gutachterausschuss@LRA-LL.bayern.de | 122.307 | 1 | C+A |
| 75 | BW | GAA für den Neckar-Odenwald-Kreis | gutachterausschuss@mosbach.de | 144.909 | 27 | B+C |
| 76 | SH | GAA im Kreis Steinburg | gutachterausschuss@steinburg.de | 132.217 | 1 | C+B |
| 77 | BY | GAA Pfaffenhofen a.d.Ilm | gutachterausschuss@landratsamt-paf.de | 131.079 | 1 | C |
| 78 | BW | Gemeinsamer Gutachterausschuss nordöstlicher Schwarzwald-Baar-Kreis | gutachterausschuss@villingen-schwenningen.de | 130.992 | 9 | B+C |
| 79 | BY | GAA Günzburg | gutachterausschuss@landkreis-guenzburg.de | 129.580 | 1 | B+C |
| 80 | HB | GAA in Bremerhaven (Geschäftsstelle beim Vermessungs- und Katasteramt Bremerhaven) | gutachterausschuss@magistrat.bremerhaven.de | 118.502 | 1 | C+B+A |

## Nach einer Zusage

Werte mit dem Lizenzvermerk der Antwort ernten (Agent `register-ernte`), Sperre ablösen, `nutzungsrecht` mit Datum und Aktenzeichen eintragen, dann `saat-pruefen.mjs --basislinie`, `wertermittlung-pruefen.mjs`, `sperren-anfrageliste.mjs` und `messe-schleife-daten.mjs` laufen lassen.
