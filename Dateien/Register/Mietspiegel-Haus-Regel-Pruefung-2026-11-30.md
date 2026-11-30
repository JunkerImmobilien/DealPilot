# Mietspiegel: Haus-Regel im Register geprüft (D6, 30.11.2026)

Anlass: Dritter Prüfbericht zu D5, Befund F-C. Die Haus-Regel einer Mietspiegel-Datei (`marktbericht/backend/src/lib/mietspiegel/werte/<ags>.json`, Feld `haus.regel`) entscheidet, ob App, Marktbericht und Haus-Check bei einem Haus den Mietspiegel nutzen. Bei `ausgeschlossen` verwirft die Route den Mietspiegel und rechnet die DealPilot-Näherung.

## Ergebnis

- 66 Dateien führen `ausgeschlossen` bzw. tragen jetzt eine D6-Beleg-Angabe. **Nur 10 davon trugen den Platzhalter** „laut Dokument, siehe Zuschlag bzw. Geltungsbereich in dieser Datei“. Die übrigen 56 haben einen echten Beleg mit Seite und Wortlaut (vor allem Region Hannover, S. 3 bis 5 Nr. 2 Geltungsbereich).
- Die 10 Platzhalter-Dateien habe ich am Dokument gelesen (PDF der verlinkten Quelle, 30.11.2026, mit pdftotext).

| AGS | Gemeinde | Wortlaut im Dokument | Lesart | Änderung |
|---|---|---|---|---|
| 05711000 | Bielefeld | S. 4: „Der Mietspiegel ist nur bedingt anwendbar für Wohneinheiten in Ein- und Zweifamilienhäusern. Die Werte … können allerdings als Orientierungswerte herangezogen werden.“ | **orientierung** | Regel `ausgeschlossen` → `orientierung`, Wortlaut als Beleg |
| 03454032 | Lingen (Ems) | S. 5 Geltungsbereich: keine Mieten berücksichtigt für „Wohnungen in Ein- und Zweifamilienhäusern (auch in Form von Doppel-, Reihen- und Kettenhäusern)“ | ausgeschlossen | nur Beleg |
| 05913000 | Dortmund | S. 1: „enthält keine Vergleichsmieten für Wohnungen in Ein- und Zweifamilienhäusern“ | ausgeschlossen | nur Beleg |
| 14612000 | Dresden | S. 8: „Nicht anzuwenden ist der Mietspiegel bei: … Wohnungen in Einfamilienhäusern und Zweifamilienhäusern, dazu gehören auch Reihenhäuser.“ | ausgeschlossen | nur Beleg |
| 06413000 | Offenbach am Main | S. 2: „gelten ausschließlich für … Mietwohnungen … in Mehrfamilienhäusern“ | ausgeschlossen | nur Beleg |
| 05334002 | Aachen | S. 3 Nr. 2: „gilt nur für abgeschlossene, frei finanzierte Mietwohnungen in Mehrfamilienhäusern“ | ausgeschlossen | nur Beleg |
| 05758024 | Löhne | S. 1: „(Keine Anwendung für Einfamilienhäuser)“, S. 2: „Mietwerte für Einfamilienhäuser blieben unberücksichtigt“ | ausgeschlossen für EFH, zu ZFH/DHH/RH nichts | nur Beleg, **Lesart für ZFH/DHH/RH offen (Marcel)** |
| 03103000 | Wolfsburg | S. 7: Wohnungen „in Einfamilien-, Zweifamilien-, Reihenhäusern oder Doppelhaushälften“ in der Erhebung nicht oder unzureichend. S. 8: Hinweis auf BGH VIII ZR 58/08 (Bezugnahme bei EFH möglich) | ausgeschlossen oder orientierung | nur Beleg, **Lesart offen (Marcel)** |
| 05758012 | Herford | S. 2: „Mietwerte für Einfamilienhäuser blieben unberücksichtigt.“ Das beschreibt die Datengrundlage, kein Anwendungsausschluss. ZFH, DHH, RH nicht genannt | offen | **nicht geändert, entscheidet Marcel** |
| 05758016 | Hiddenhausen | S. 1: „Mietwerte für Einfamilienhäuser blieben dabei unberücksichtigt.“ (gleiche Formulierung wie Herford) | offen | **nicht geändert, gleiche Frage wie Herford** |

## Alle Einträge mit Haus-Regel `ausgeschlossen` bzw. D6-Beleg

| AGS | Gemeinde | Regel | Beleg (gekürzt) | Quelle |
|---|---|---|---|---|
| 03103000 | Wolfsburg | ausgeschlossen | S. 7: Wohnungen „in Einfamilien-, Zweifamilien-, Reihenhäusern oder Doppelhaushälften (weniger als 3 Wohnungen an der Ad | https://statistik.stadt.wolfsburg.de/Informationsportal_15/Upload/Veroeffentlichungen/PDF/StadtWolfsburg_Mietspiegelbroschuere2026.pdf |
| 03241002 | Barsinghausen | ausgeschlossen | S. 4 Nr. 2 Geltungsbereich: ausgenommen „Wohnungen in Ein- und Zweifamilienhäusern“ | https://www.hannover.de/content/download/644658/file/Mietspiegel_Barsinghausen_2025.pdf |
| 03241003 | Burgdorf | ausgeschlossen | S. 4 Nr. 2 Geltungsbereich: ausgenommen „Wohnungen in Ein- und Zweifamilienhäusern“ | https://www.hannover.de/content/download/528889/file/Mietspiegel_Burgdorf_2025.pdf |
| 03241004 | Burgwedel | ausgeschlossen | S. 4 Nr. 2 Geltungsbereich: ausgenommen „Wohnungen in Ein- und Zweifamilienhäusern“ | https://www.hannover.de/content/download/542198/file/Mietspiegel_Burgwedel_2025.pdf |
| 03241006 | Gehrden | ausgeschlossen | S. 4 Nr. 2 Geltungsbereich: ausgenommen „Wohnungen in Ein- und Zweifamilienhäusern“ | https://www.hannover.de/content/download/544628/file/Mietspiegel_Gehrden_2025.pdf |
| 03241007 | Hemmingen | ausgeschlossen | S. 5 Nr. 2 Geltungsbereich: ausgenommen „Wohnungen in Ein- und Zweifamilienhäusern“ | https://www.hannover.de/content/download/533041/file/Mietspiegel_Hemmingen_2025.pdf |
| 03241008 | Isernhagen | ausgeschlossen | S. 3 Nr. 2 Geltungsbereich: ausgenommen „Wohnungen in Ein- und Zweifamilienhäusern“ | https://www.hannover.de/content/download/541292/file/Mietspiegel_Isernhagen_2025.pdf |
| 03241009 | Laatzen | ausgeschlossen | S. 4 Nr. 2 Geltungsbereich: ausgenommen „Wohnungen in Ein- und Zweifamilienhäusern“ | https://www.hannover.de/content/download/528890/file/Mietspiegel_Laatzen_2025.pdf |
| 03241011 | Lehrte | ausgeschlossen | S. 4 Nr. 2 Geltungsbereich: ausgenommen „Wohnungen in Ein- und Zweifamilienhäusern“ | https://www.hannover.de/content/download/644660/file/Mietspiegel_Lehrte_2025.pdf |
| 03241012 | Neustadt am Rübenberge | ausgeschlossen | S. 4 Nr. 2 Geltungsbereich: ausgenommen „Wohnungen in Ein- und Zweifamilienhäusern“ | https://www.hannover.de/content/download/644661/file/Mietspiegel_Neustadt_am_Ruebenberge_2025.pdf |
| 03241013 | Pattensen | ausgeschlossen | S. 4 Nr. 2 Geltungsbereich: ausgenommen „Wohnungen in Ein- und Zweifamilienhäusern“ | https://www.hannover.de/content/download/528891/file/Mietspiegel_Pattensen_2025.pdf |
| 03241014 | Ronnenberg | ausgeschlossen | S. 4 Nr. 2 Geltungsbereich: ausgenommen „Wohnungen in Ein- und Zweifamilienhäusern“ | https://www.hannover.de/content/download/644662/file/Mietspiegel_Ronnenberg_2025.pdf |
| 03241015 | Seelze | ausgeschlossen | S. 5 Nr. 2 Geltungsbereich: ausgenommen „Wohnungen in Ein- und Zweifamilienhäusern“ | https://www.hannover.de/content/download/528888/file/Mietspiegel_Seelze_2025.pdf |
| 03241016 | Sehnde | ausgeschlossen | S. 4 Nr. 2 Geltungsbereich: ausgenommen „Wohnungen in Ein- und Zweifamilienhäusern“ | https://www.hannover.de/content/download/528892/file/Mietspiegel_Sehnde_2025.pdf |
| 03241017 | Springe | ausgeschlossen | S. 4 Nr. 2 Geltungsbereich: ausgenommen „Wohnungen in Ein- und Zweifamilienhäusern“ | https://www.hannover.de/content/download/651035/file/Mietspiegel_Springe_2025.pdf |
| 03241018 | Uetze | ausgeschlossen | S. 4 Nr. 2 Geltungsbereich: ausgenommen „Wohnungen in Ein- und Zweifamilienhäusern“ | https://www.hannover.de/content/download/644663/file/Mietspiegel_Uetze_2025.pdf |
| 03241019 | Wedemark | ausgeschlossen | S. 5 Nr. 2 Geltungsbereich: ausgenommen „Wohnungen in Ein- und Zweifamilienhäusern“ | https://www.hannover.de/content/download/542201/file/Mietspiegel_Wedemark_2025.pdf |
| 03241020 | Wennigsen (Deister) | ausgeschlossen | S. 4 Nr. 2 Geltungsbereich: ausgenommen „Wohnungen in Ein- und Zweifamilienhäusern“ | https://www.hannover.de/content/download/528887/file/Mietspiegel_Wennigsen_2025.pdf |
| 03241021 | Wunstorf | ausgeschlossen | S. 3 Nr. 2 Geltungsbereich: ausgenommen „Wohnungen in Ein- und Zweifamilienhäusern“ | https://www.hannover.de/content/download/542202/file/Mietspiegel_Wunstorf_2025.pdf |
| 03353040 | Winsen (Luhe) | ausgeschlossen | S. 5 Geltungsbereich: gilt nicht für „Wohnungen in Ein- und Zweifamilienhäusern“; S. 7: nur Mehrfamilienhäuser mit drei  | https://www.winsen.de/downloads/datei/NzYzMzg2ZTQyM2RkMjRjZmNWUDkyK0NrR3g0QlovM2ZEa3hhOUsvYWNTejdqVkEyVDlDNnpXa3dJTEh6K2wzSFJPZy8rSXVCZkRGZWtIZU9aRzNxZWV4bUMxeU9UWSsxdDdoWXFYQjhZNjRGVlpHSE4yL2kzUEkwOGNGNDZxYit3K3lURS81ZUVLNndaQUJCTFRSaWlrMFVWU1ppNk91MlU1SGo0QT09 |
| 03454032 | Lingen (Ems) | ausgeschlossen | S. 5, Geltungsbereich: keine Mieten berücksichtigt für „Wohnungen in Ein- und Zweifamilienhäusern (auch in Form von Dopp | https://www.lingen.de/pdf_files/mietspiegel-2026_14309_1.pdf |
| 05158032 | Velbert | ausgeschlossen | PDF-S. 2: „Der Mietspiegel dient als Richtschnur … für vergleichbare Wohnungen in Mehrfamilienhäusern. Er enthält keine  | https://serviceportal.velbert.de/detail/-/vr-bis-detail/dokument/570630/download |
| 05314000 | Bonn | ausgeschlossen | Broschüre 2024 S. 7 Gültigkeitsbereich: „Weitere Ausschlüsse … Ein- und Zweifamilienhäuser“ | https://bonn.de/medien-global/amt-62/Mietspiegeldokumentation-Bonn-2026.pdf |
| 05334002 | Aachen | ausgeschlossen | S. 3, Nr. 2 Geltungsbereich: „Der Mietspiegel gilt nur für abgeschlossene, frei finanzierte Mietwohnungen in Mehrfamilie | https://serviceportal.aachen.de/suche/-/vr-bis-detail/dokument/8201673/download |
| 05362004 | Bedburg | ausgeschlossen | S. 1: „Einfamilienhäuser sind nicht erfasst.“ | https://www.rheinische-immobilienboerse.de/upload/Bedburg_2026_1732.pdf |
| 05362008 | Bergheim | ausgeschlossen | S. 1: „Kleinappartements und Einfamilienhäuser sind nicht erfasst.“ | https://web.rheinische-immobilienboerse.de/upload/Bergheim_2026_1721.pdf |
| 05362012 | Brühl | ausgeschlossen | S. 1: „Einfamilienhäuser Kleinappartements sind nicht erfasst.“ | https://www.rheinische-immobilienboerse.de/upload/Bru_hl_2026_1734.pdf |
| 05362016 | Elsdorf | ausgeschlossen | S. 1: „… Kleinappartements und Einfamilienhäuser sind nicht erfasst.“ | https://www.rheinische-immobilienboerse.de/upload/2026_Elsdorf_1741.pdf |
| 05362020 | Erftstadt | ausgeschlossen | S. 1: „Kleinappartements und Einfamilienhäuser sind nicht erfasst.“ | https://www.rheinische-immobilienboerse.de/upload/2026_Erftstadt_1752.pdf |
| 05362024 | Frechen | ausgeschlossen | S. 1: „Einfamilienhäuser und Kleinstappartements …“ nicht erfasst (Satz über den Spaltenumbruch) | https://www.rheinische-immobilienboerse.de/upload/2026_Frechen_1771.pdf |
| 05362032 | Kerpen | ausgeschlossen | S. 1 Allgemeine Erläuterungen: „Einfamilienhäuser sind nicht erfasst“ | https://www.rheinische-immobilienboerse.de/upload/2026_Kerpen_1751.pdf |
| 05362036 | Pulheim | ausgeschlossen | S. 1: „Einfamilienhäuser und Kleinappartements sind nicht erfasst.“ | https://www.rheinische-immobilienboerse.de/upload/2026_Pulheim_1761.pdf |
| 05362040 | Wesseling | ausgeschlossen | S. 1: „Einfamilienhäuser und Kleinstappartements sind nicht erfasst.“ | https://www.rheinische-immobilienboerse.de/upload/2026_Wesseling_1772.pdf |
| 05366016 | Euskirchen | ausgeschlossen | S. 1 Allgemeine Erläuterungen: „Einfamilienhäuser sind nicht erfasst.“ | https://www.euskirchen.de/fileadmin/user_upload/PDF/service/Mietspiegel_2026.pdf |
| 05366040 | Weilerswist | ausgeschlossen | S. 1 Allgemeine Erläuterungen: „Einfamilienhäuser sind nicht erfasst.“ | https://www.euskirchen.de/fileadmin/user_upload/PDF/service/Mietspiegel_2026.pdf |
| 05378004 | Bergisch Gladbach | ausgeschlossen | Dokumentation S. 2 Geltungsbereich: „Nicht in die Erhebung gehen ein: Wohnungen in Ein- und Zweifamilienhäusern, Reihenh | https://www.rheinische-immobilienboerse.de/upload/2026_Mietspiegel_1661.pdf |
| 05378012 | Kürten | ausgeschlossen | Dokumentation S. 2 Geltungsbereich: „Nicht in die Erhebung gehen ein: Wohnungen in Ein- und Zweifamilienhäusern, Reihenh | https://www.rheinische-immobilienboerse.de/upload/2026_Mietspiegel_1661.pdf |
| 05378020 | Odenthal | ausgeschlossen | Dokumentation S. 2 Geltungsbereich: „Nicht in die Erhebung gehen ein: Wohnungen in Ein- und Zweifamilienhäusern, Reihenh | https://www.rheinische-immobilienboerse.de/upload/2026_Mietspiegel_1661.pdf |
| 05378024 | Overath | ausgeschlossen | Dokumentation S. 2 Geltungsbereich: „Nicht in die Erhebung gehen ein: Wohnungen in Ein- und Zweifamilienhäusern, Reihenh | https://www.rheinische-immobilienboerse.de/upload/2026_Mietspiegel_1661.pdf |
| 05378028 | Rösrath | ausgeschlossen | Dokumentation S. 2 Geltungsbereich: „Nicht in die Erhebung gehen ein: Wohnungen in Ein- und Zweifamilienhäusern, Reihenh | https://www.rheinische-immobilienboerse.de/upload/2026_Mietspiegel_1661.pdf |
| 05570052 | Warendorf | ausgeschlossen | S. 19 Kapitel 3 „Einfacher Mietspiegel für Einfamilienhäuser“ | https://www.warendorf.de/de/stadt/stadtverwaltung/satzungen-verordnungen/alphabetische-uebersicht/5-03-qualifizierter-mietspiegel-2026-31.03.2026.pdf?cid=i0g |
| 05711000 | Bielefeld | orientierung | S. 4, Abschnitt „Wohnungen in Ein- und Zweifamilienhäusern“: „Der Mietspiegel ist nur bedingt anwendbar für Wohneinheite | https://www.bielefeld.de/sites/default/files/datei/2026/20260629_Broschuere_Mietspiegel_A5-B-1.pdf |
| 05758004 | Bünde | ausgeschlossen | S. 2 Allgemeine Erläuterungen: „Mietwerte für Einfamilienhäuser blieben unberücksichtigt.“ | https://www.buende.de/PDF/Mietspiegel_ab_01_11_2025.PDF?ObjSvrID=608&ObjID=3461&ObjLa=1&Ext=PDF&WTR=1&_ts=1762332181 |
| 05758012 | Herford | ausgeschlossen | laut Dokument, siehe Zuschlag bzw. Geltungsbereich in dieser Datei | https://www.herford.de/loadDocument.phtml?FID=4041.465.1&Ext=PDF |
| 05758016 | Hiddenhausen | ausgeschlossen | laut Dokument, siehe Zuschlag bzw. Geltungsbereich in dieser Datei | https://www.hiddenhausen.de/loadDocument.phtml?ObjSvrID=2483&ObjID=6109&ObjLa=1&Ext=PDF |
| 05758024 | Löhne | ausgeschlossen | S. 1: „(Keine Anwendung für Einfamilienhäuser)“, S. 2: „Mietwerte für Einfamilienhäuser blieben unberücksichtigt“. Zu ZF | https://www.loehne.de/loadDocument.phtml?FID=2955.9355.1&Ext=PDF |
| 05758028 | Rödinghausen | ausgeschlossen | S. 1 Tabellenkopf: „keine Anwendung für Einfamilienhäuser“; S. 2: „Mietwerte für Einfamilienhäuser blie[ben unberücksich | https://www.roedinghausen.de/loadDocument.phtml?ObjSvrID=3463&ObjID=1473&ObjLa=1&Ext=PDF |
| 05758036 | Vlotho | ausgeschlossen | S. 2 Allgemeine Erläuterungen: „Mietwerte für Einfamilienhäuser bleiben dabei unberücksichtigt.“ | https://www.vlotho.de/PDF/Mietspiegel_2023.PDF?ObjSvrID=3136&ObjID=5768&ObjLa=1&Ext=PDF&WTR=1&_ts=1701182331 |
| 05913000 | Dortmund | ausgeschlossen | S. 1: „Die Mietspiegeltabelle enthält keine Vergleichsmieten für Wohnungen in Ein- und Zweifamilienhäusern“ (D6, 30.11.2 | https://www.dortmund.de/dortmund/projekte/rathaus/verwaltung/amt-fuer-wohnen/downloads/mietspiegel/mietspiegel-dortmund-2025_2026.pdf |
| 05914000 | Hagen | ausgeschlossen | S. 1 Geltungsbereich: „gilt nicht für Ein- und Zweifamilienhäuser“; S. 5: nur Mehrfamilienhäuser ab drei Wohneinheiten | https://www.hagen.de/dateien/aus-dem-rathaus/fachbereiche-und-aemter/a-z/fachbereich-geoinformation-und-liegenschaftskataster/mietspiegel-2025-hagen.pdf |
| 06413000 | Offenbach am Main | ausgeschlossen | S. 2, Anwendungsbereich: Werte „gelten ausschließlich für nicht preisgebundene Mietwohnungen mit einer Wohnfläche zwisch | https://www.offenbach.de/vv/produkte/tsabus/mietspiegel_8975575.php.media/225732/Mietspiegel_2026.pdf |
| 09271119 | Deggendorf | ausgeschlossen | S. 1 Abschnitt 2 Erstellung | https://service.deggendorf.de/formular-pdf/handreichung-qualifizierter-mietspiegel-stadt-deggendorf/ |
| 09461000 | Bamberg | ausgeschlossen | S. 1: „gilt für freifinanzierten Wohnraum in Mehrfamilienhäusern mit drei und mehr Wohnungen“ | https://www.stadt.bamberg.de/media/custom/3481_8944_1.PDF |
| 09662000 | Schweinfurt | ausgeschlossen | S. 2 Tabellenkopf: „für Wohnungen in Mehrfamilienhäusern“ | https://www.schweinfurt.de/media/www.schweinfurt.de/org/med_6487/47489_mietspiegel_2025.pdf |
| 12052000 | Cottbus/Chóśebuz | ausgeschlossen | S. 7 (nicht mietspiegelrelevant: „Wohnungen in Ein- und Zweifamilienhäusern, bzw. Wohn- oder Geschäftshaus mit weniger a | https://cottbus.de/download/13826/mietspiegel/109407/cottbuser-mietspiegel-2024-anlage-a.pdf |
| 12064472 | Strausberg | ausgeschlossen | S. 6 Geltungsbereich: gilt nicht für „Ein- und Zweifamilienhäuser“; S. 7 Art: „Der Mietspiegel gilt nicht für Ein- und Z | https://www.stadt-strausberg.de/wp-content/uploads/2026/10/Angepasster-neunter-Mietspiegel_2026_final-1.pdf |
| 12065136 | Hennigsdorf | ausgeschlossen | S. 2 Nr. 2 Geltungsbereich: ausgenommen „Wohnungen in Ein- und Zweifamilienhäusern“; S. 4 Nr. 4.2.1: nur Mieten in Mehrf | https://www.hennigsdorf.de/media/custom/3590_5594_1.PDF |
| 14521020 | Annaberg-Buchholz | ausgeschlossen | S. 5 Geltungsbereich: nicht anwendbar für „Wohnungen in Einfamilienhäusern (vermietete Einfamilienhäuser)“; das 2-Famili | https://www.annaberg-buchholz.de/stadtleben/planen_bauen_wohnen/Mietspiegel-Annaberg-Buchholz-2024.pdf |
| 14612000 | Dresden | ausgeschlossen | S. 8, Geltungsbereich: „Nicht anzuwenden ist der Mietspiegel bei: … Wohnungen in Einfamilienhäusern und Zweifamilienhäus | https://www.dresden.de/media/pdf/sozialamt/Mietspiegel_Dresden_2025.pdf |
| 14625020 | Bautzen | ausgeschlossen | S. 3 Geltungsbereich: findet keine Anwendung, wenn „die Wohnung sich in einem 1- oder 2-Familienhaus bzw. in einem Reihe | https://www.bautzen.de/fileadmin/media/statistik_wahlen/8.-bautzener-mietspiegel.pdf |
| 14627010 | Coswig | ausgeschlossen | S. 2 Art der Wohnung: „Für Ein- und Zweifamilienhäuser liegen keine ausreichenden Datenmengen vor. Der Mietspiegel gilt  | https://www.coswig.de/de/mietspiegel.html?file=files%2Fcoswig%2Fstadtleben%2Fbauen_wohnen%2Fmietspiegel%2FMietspiegel_2025-26.pdf&cid=12439 |
| 14627140 | Meißen | ausgeschlossen | PDF S. 2 Art der Wohnung: „Für Ein- und Zweifamilienhäuser liegen keine ausreichenden Datenmengen vor. Der Mietspiegel g | https://www.stadt-meissen.de/de/datei/anzeigen/id/41609,24/mietspiegel_fortgeschrieben_01_07_2025.pdf |
| 14627210 | Radebeul | ausgeschlossen | PDF S. 1 (Amtsblatt S. 18) Art der Wohnung: „Für Ein- und Zweifamilienhäuser liegen keine ausreichenden Datenmengen vor. | https://www.radebeul.de/radebeulmedia/Dokumente/Merk-und-Informationsblaetter/Mietspiegel/Wohnraummietspiegel-der-Grossen-Kreisstadt-Radebeul-2026.pdf |
| 15084355 | Naumburg (Saale) | ausgeschlossen | Fortschreibung 2026 S. 3 Tabellenkopf: „Der Mietspiegel der Stadt Naumburg (Saale) gilt nur für Wohnungen im Geschosswoh | https://www.naumburg.de/de/datei/anzeigen/id/109674,1164/fortschreibung_qualifizierter_mietspiegel_naumburg_+_bad_koesen_2026-2028.pdf |
| 16052000 | Gera | ausgeschlossen | S. 5 Anwendungsbereich: „Der Mietspiegel findet keine Anwendung auf: … Wohnungen in Einfamilienhäusern“ | https://cms.gera.de/fileadmin/gera_de/Stadtverwaltung/3000/3100_Sozialamt/Dokumente/Dokumente/2026_Mietspiegel_Gera.pdf |
| 16054000 | Suhl | ausgeschlossen | S. 6 Anwendungsbereich: „Der Mietspiegel gilt nicht für Ein- und Zweifamilienhäuser“ | https://www.suhl.eu/_files/ugd/b4a114_6fe15c80d2e7451cb1cefd9c5257fd2b.pdf |
## Nachtrag R7 (30.11.2026, v5500r7)

Marcels Auftrag lautete: „recherchier das und setz es so um, dass es richtig ist“. Der Maßstab dafür:
- **ausgeschlossen** nur, wo der Wortlaut die ANWENDUNG ausschließt („ausgenommen“, „gilt nicht“, „gilt nur für … Mehrfamilienhäuser“, „nicht anzuwenden“, „Keine Anwendung“).
- **orientierung**, wo nur die Erhebungsdaten fehlen („blieben unberücksichtigt“, „nicht erfasst“, „nicht in die Erhebung“, „enthält keine“), gestützt auf BGH VIII ZR 58/08.

Umgestellt auf `orientierung` (22):
- Wolfsburg, Lingen, Velbert, Dortmund
- Rhein-Erft-Kreis (9)
- Euskirchen, Weilerswist
- Rheinisch-Bergischer Kreis (5)
- Bünde, Vlotho, Herford, Hiddenhausen
- Deggendorf

Wo der Beleg nur Einfamilienhäuser nennt, bleibt `gilt_fuer` [efh, dhh, rh] erhalten. Für Wohnungen im ZFH gilt der Mietspiegel dann direkt. Löhne bleibt `ausgeschlossen` für efh/dhh/rh („Keine Anwendung“), ZFH gilt. Bremen hat jetzt den Wortlaut von S. 11 Tab. 4 als Beleg.

Offen: Warendorf hat einen eigenen EFH-Mietspiegel (S. 19, Kapitel 3), der noch zu ernten ist.

Einzelheiten und Haus-Check-Tabelle: `Dateien/Konzepte/Fachfragen-DHH-2026-11-30.md`. Den Maßstab bewacht `tools/dhh-pruefen.mjs` Abschnitt K.


## Maßstab D7 (30.11.2026, nach dem 4. Prüfbericht)

Ein Maßstab für ALLE Wertedateien, bewacht von `tools/haus-regel-massstab.mjs` (einzeln lauffähig, RC 1 bei Abweichung) und `tools/dhh-pruefen.mjs` Abschnitt K2 in beiden Richtungen.

**regel**
- `ausgeschlossen` nur, wenn der Wortlaut den Geltungsbereich ausdrücklich beschränkt: „gilt nicht für“, „gilt nur für“, „ausgenommen“, „keine Anwendung“, „nicht anzuwenden“, „nicht anwendbar“, „gilt ausschließlich“, „nicht mietspiegelrelevant“, „Richtschnur … für … Wohnungen in Mehrfamilienhäusern“, „gilt für … in Mehrfamilienhäusern“. Ausnahme: das Dokument erlaubt selbst Orientierung, Anhaltspunkt oder mittelbare Anwendung (z. B. Wolfsburg S. 7 „Nicht unmittelbar …“, Erfurt, Rudolstadt). Ein Tabellenkopf, der nur „für Wohnungen in Mehrfamilienhäusern“ beschreibt, schließt nicht aus.
- `orientierung` sonst: es fehlen nur Erhebungsdaten („blieben unberücksichtigt“, „nicht erfasst“, „nicht in die Erhebung“), oder das Dokument erlaubt Orientierung.

**gilt_fuer** (eine Regel): nennt der Beleg Zweifamilienhäuser, „weniger als 3 Wohnungen“ oder einen Geltungsbereich nur für Mehrfamilienhäuser bzw. Geschosswohnungsbau: efh, zfh, dhh, rh. Nennt er nur Einfamilienhäuser bzw. „Gebäude mit nur einer Wohneinheit“: efh, dhh, rh (§ 181 Abs. 2 BewG, DHH und RH sind Einfamilienhäuser in anderer Bauweise). Eine engere Liste nur mit eigenem Beleg im Feld `gilt_fuer_beleg` (Trier: DHH und Reihenhäuser stecken laut Dokument in den Daten; Annaberg-Buchholz: das 2-Familien-Haus ist ein Merkmal der Tabelle).

**Wirkung (eine Stelle, `werte.js hausWerteAnwenden`, für Route, App, Haus-Check und Wertkern)**
- Eigene Haus-Regel des Mietspiegels (`zuschlag`, `oberer_spannenwert`, `gilt`): dessen Regel.
- Rückfall `gilt` (Bauform außerhalb `gilt_fuer`): ihre Mieten stecken in den Daten, Mietspiegel unmittelbar, kein Zuschlag.
- `orientierung` und Mietspiegel ohne Angabe zu Häusern: Mietspiegelwert × abgeleiteter Hauszuschlag (`haus-zuschlag.json`, `tools/hauszuschlag-ableiten.mjs`: Median der Mietspiegel mit eigenem Hausansatz je Dokument und Bauform; Stand 30.11.2026 EFH +10 % aus 58 Dokumenten, Quartile 9 bis 20 %; DHH +9,3 % (56); RH +9,3 % (55); ZFH aus unter 10 Dokumenten, deshalb Gesamtmedian +10 % (59)). Grund: BGH VIII ZR 58/08 („im Regelfall über der Miete für Wohnungen in Mehrfamilienhäusern“).
- `ausgeschlossen`: keine Mietspiegelwerte, die DealPilot-Näherung rechnet. Sie enthält vermietete Häuser (Zensus 2022 erfasst alle Mietwohnungen in Wohngebäuden), deshalb dort kein Zuschlag.
- Der pauschale Zuschlag von 15 % im Haus-Check entfällt.

**Geänderte Dateien D7 (28 haus-Felder)**
- Regel geändert: Velbert `orientierung` → `ausgeschlossen` („Richtschnur … in Mehrfamilienhäusern“, PDF-S. 1), Warendorf `ausgeschlossen` → `orientierung` (kein Ausschluss-Wortlaut, eigener EFH-Mietspiegel Kapitel 3 S. 19 noch nicht geerntet), Schweinfurt `ausgeschlossen` → `orientierung` (nur Tabellenkopf).
- gilt_fuer nach der einen Regel: Euskirchen, Weilerswist, Enger, Gera, Rudolstadt, Annaberg-Buchholz (mit Beleg), 8 Gemeinden der Mietübersicht Hockenheim/Schwetzingen, Deggendorf → efh, dhh, rh; Hagen, Wolfsburg, Velbert, Bonn, Schweinfurt, Erfurt, Rheinisch-Bergischer Kreis (5) → alle vier; Trier efh mit Beleg.
- Belege mit Wortlaut ersetzt: Wolfsburg (tragender Satz S. 7), Bonn (Seite der Stadt Bonn, „gilt er nicht für Ein- und Zweifamilienhäuser“; die Broschüre 2024 ist 34 MB groß und wurde nicht geladen), Rheinisch-Bergischer Kreis (Dokumentation PDF-S. 3, am Dokument gelesen; Tabelle nur bis 150 m², Feld geltung.wfl_bis), Trier (S. 4), Hockenheim/Schwetzingen (S. 10), Deggendorf (S. 1), Erfurt (S. 6), Velbert (PDF-S. 1).

## Nachtrag D8 (30.11.2026, nach dem 5. Prüfbericht)

**Maßstab gehärtet** (`tools/haus-regel-massstab.mjs`): ein Ausschluss zählt nur, wenn derselbe Satz die Beschränkung mit Bezug auf Häuser bzw. Gebäudearten ausspricht; eine verneinte Erlaubnis („Eine Orientierung ist nicht möglich“) erlaubt nichts; neue Formulierungen „nicht übertragbar“, „gehören nicht zum Geltungsbereich“, „betrifft nur Wohnungen in …“, „sind ausgeschlossen: …“; die auf Velbert zugeschnittene Regex „Richtschnur … Mehrfamilienh“ ist entfernt; die Seite ist Pflicht (eine URL reicht nicht); `gilt_fuer_beleg` braucht selbst Seite und Wortlaut; alle Wertedateien werden auf Feldform und Beleg geprüft (`pruefeFeld`). Stand: 77 ohne Angabe, 81 zuschlag, 39 orientierung, 39 ausgeschlossen, 32 gilt, 1 oberer Spannenwert.

**21 Einträge geändert:**

| Datei | Gemeinde | vorher → nachher | Beleg |
|---|---|---|---|
| 05158032 | Velbert | ausgeschlossen → orientierung | PDF-S. 1: Zweckangabe „Richtschnur … Mehrfamilienhäuser“, „enthält keine Werte für Einfamilienhäuser“, kein Ausschlussverb |
| 05570052 | Warendorf | orientierung → ausgeschlossen (efh, dhh, rh), ZFH gilt | S. 5 Nr. 2.1: „… betrifft nur Wohnungen in Zwei-, Drei- und Mehrfamilienhäusern.“ Kapitel 3 (eigener EFH-Mietspiegel, S. 19) noch nicht geerntet |
| 05314000 | Bonn | ausgeschlossen, Beleg ersetzt | Dokumentation 2024 mit Anlagen, PDF-S. 68 und 42; Webseite nur ergänzend |
| 07211000 | Trier | gilt_fuer_beleg | PDF-S. 6 Merkmal Art (Doppelhäuser, Reihenhäuser in den Daten) |
| 14521020 | Annaberg-Buchholz | gilt_fuer_beleg | PDF-S. 11 Ausstattungstabelle „2-Familien-Haus“ |
| 05114000 | Krefeld | oberer Spannenwert, Beleg | PDF-S. 3 |
| 05170008 | Dinslaken | gilt, Beleg | PDF-S. 3 Nr. 7 d) (Bild-PDF, abgelesen) |
| 05358008 | Düren | gilt, Beleg | PDF-S. 3 Nr. 1 |
| 05554008 | Bocholt | gilt, Beleg | PDF-S. 7 |
| 05754004 … 05754052 | Kreis Gütersloh (12) | ohne Angabe → gilt | Nr. 5.1 Art: Mietwohnungen aus Ein- und Zweifamilienhäusern einbezogen (Borgholzhausen S. 8, Langenberg S. 10, Rietberg S. 9, Versmold S. 8; die übrigen 8 verlinken die Kreis-Dokumentation, dort fehlt der Abschnitt, gleiche Vorlage) |

**Hauszuschlag je Familie** (`tools/hauszuschlag-ableiten.mjs`): Familie = Host und Ordner der Quelle (Moers 11, Coesfeld 11, Unna 8, Neuss 3 zählen je einmal), Mehrdatei-Dokument als Median, zweite Normgröße 1975 / 80 m². EFH +9,8 % (31 Familien, 60 Dokumente), DHH +9,9 % (29), RH +9,6 % (28), ZFH wie EFH (nur 8 Familien mit eigenem Wert). 7 Dokumente ohne Wert an beiden Normgrößen (Frankfurt, Krefeld, Mönchengladbach, Tübingen, Lüneburg, Sankt Augustin, Rastatt).

**Hausansatz der Näherung** (`tools/hausansatz-naeherung-messen.mjs`, Prüfbericht D7 Befund 1): Hauswert der Mietspiegel mit eigenem Hausansatz / Näherung − 1 unter 180 m² (Bj 1975, 1985 × 110, 130, 150 m²): EFH +11,4 % (18 Familien, Quartile 7,6 bis 20,2), DHH und RH +9,3 % (17). Ab 180 m² gemessen +37 % (nur 7 Familien), nicht angewandt. Die Näherung trifft den Wohnungswert dieser Mietspiegel (Median −6 bis +2 %), die Begründung „Zensus enthält Häuser“ ist damit widerlegt.
