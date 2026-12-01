# Mietspiegel-Lücken der Pflichtgemeinden (mehr als 50.000 Einwohner)

Stand 30.11.2026 (Fork R8). Quelle der Liste: `marktbericht/backend/src/lib/mietspiegel/verzeichnis.json` (Einwohner Destatis GV 31.12.2024, Zensus-Basis) gegen die Wertedateien in `werte/`.

Rechtsgrundlage, am Wortlaut geprüft (buzer.de, Fassung MsRG 10.08.2021, in Kraft 01.07.2022): § 558c Abs. 4 Satz 2 BGB „Für Gemeinden mit mehr als 50.000 Einwohnern sind Mietspiegel zu erstellen.“ Fristen laut Verzeichnis: Art. 229 § 62 EGBGB, einfacher Mietspiegel bis 01.01.2023, qualifizierter bis 01.01.2024 (nicht neu nachgelesen).

## Zahlen

- Pflichtgemeinden im Verzeichnis: 195
- mit Wertedatei: 111, davon gesperrt (Rechtevorbehalt, nicht auf Prod): 24
- ohne Wertedatei: 84 (rund 13.8 Mio. Einwohner)
  - davon Speicherverbot im Dokument (dürfen nie ins Register): 6
  - davon Regressions-Mietspiegel oder nur Online-Rechner (Ernte braucht eigene Form): 53
  - übrige, normal erntbar: 25

## Ohne Wertedatei

| Gemeinde | Land | Einwohner | Art | Zugang | Grund bzw. Hinweis | Link |
|---|---|---:|---|---|---|---|
| München | BY | 1.505.005 | qualifiziert | frei | Regression/Rechner | https://stadt.muenchen.de/infos/mietspiegel.html |
| Köln | NW | 1.024.621 | einfach | frei | nicht geerntet | https://www.rheinische-immobilienboerse.de/upload/Koeln_2025_1621.pdf |
| Düsseldorf | NW | 618.685 | einfach | frei | nicht geerntet | https://hausundgrundddf.de/wp-content/uploads/2026/08/Mietspiegel-Duesseldorf-08-2026_web_s.pdf |
| Stuttgart | BW | 612.663 | qualifiziert | frei | Regression/Rechner | https://www.stuttgart.de/service/statistik-und-wahlen/mietspiegel/ |
| Essen | NW | 574.682 | qualifiziert | frei | Speicherverbot | https://service.essen.de/detail/-/vr-bis-detail/dokument/7025891/download |
| Nürnberg | BY | 529.508 | qualifiziert | ? | Regression/Rechner | https://www.nuernberg.de/imperia/md/wohnen/dokumente/20260729_nurnberg_2026_dokumentation_v5_clean.pdf |
| Duisburg | NW | 502.270 | qualifiziert | frei | nicht geerntet | https://duisburg.de/microsites/wohnen-in-duisburg/wohnungsmarkt-in-zahlen/mietspiegel.php |
| Mannheim | BW | 318.035 | qualifiziert | frei | Regression/Rechner | https://mannheim.de/sites/default/files/2024-12/Mannheimer_Mietspiegel_2025-2026.pdf |
| Karlsruhe | BW | 309.050 | qualifiziert | frei | Regression/Rechner | https://web1.karlsruhe.de/service/Buergerdienste/leistung.php?id=6002637 |
| Münster | NW | 308.258 | qualifiziert | frei | Regression/Rechner | https://www.stadt-muenster.de/fileadmin/user_upload/stadt-muenster/64_wohnungsamt/pdf/Wohnraumfoerderung/Mietspiegel/2025/Mietspiegel_2025_WEB.pdf |
| Augsburg | BY | 301.105 | qualifiziert | ? | Regression/Rechner | https://www.augsburg.de/fileadmin/user_upload/buergerservice_rathaus/wohnen_bauen/mietspiegel/Augsburg_2025_Dokumentation_V6_inkl_Fragebogen.pdf |
| Wiesbaden | HE | 288.850 | einfach | frei | nicht geerntet | https://www.wiesbaden.de/medien/downloads/leben-wohnen/amt-66/Mietspiegel-01012025-neu.pdf |
| Braunschweig | NI | 252.962 | qualifiziert | frei | Regression/Rechner | https://www.braunschweig.de/politik_verwaltung/politik/stadtrecht/2_07_Mietspiegel_Braunschweig_2025.pdf |
| Kiel | SH | 252.668 | qualifiziert | frei | Regression/Rechner | https://www.kiel.de/de/kiel_zukunft/wohnen/_dokumente_mietspiegel/kieler_mietspiegel_2025.pdf |
| Chemnitz | SN | 245.618 | qualifiziert | frei | Regression/Rechner | https://www.chemnitz.de/de/leben-in-chemnitz/lebenssituationen/bauen-und-wohnen/mietspiegel |
| Magdeburg | ST | 244.329 | qualifiziert | frei | Regression/Rechner | https://www.magdeburg.de/loadDocument.phtml?FID=698.19217.1&Ext=PDF |
| Freiburg im Breisgau | BW | 237.460 | qualifiziert | frei | Regression/Rechner | https://www.freiburg.de/pb/229416.html |
| Halle (Saale) | ST | 226.767 | qualifiziert | frei | Regression/Rechner | https://www.halle.de/fileadmin/Binaries/Publikationen/Stadtentwicklung/Mietspiegel/Mietspiegel_2026_2027_Broschuere_Korrektur.pdf |
| Ludwigshafen am Rhein | RP | 177.222 | qualifiziert | frei | Regression/Rechner | https://ludwigshafen.de/fileadmin/ludwigshafen/standort_mit_zukunft/Wohnen/Mietspiegel/mietspiegel_25.pdf |
| Leverkusen | NW | 168.581 | qualifiziert | frei | Regression/Rechner | https://www.leverkusen.de/stadt-entwickeln/planen-bauen/dokumente-planen-und-bauen/Mietspiegel-Leverkusen-2025-Broschuere_Fortschreibung.pdf |
| Heidelberg | BW | 155.756 | qualifiziert | frei | Regression/Rechner | https://www.heidelberg.de/HD/Rathaus/Mietspiegel.html |
| Ingolstadt | BY | 141.185 | qualifiziert | frei | Regression/Rechner | https://www.ingolstadt.de/mietspiegel |
| Pforzheim | BW | 134.912 | qualifiziert | frei | Speicherverbot | https://cdn.pforzheim-web.de/fileadmin/user_upload/statistik/Mietspiegel_2025_Stadt_Pforzheim.pdf |
| Würzburg | BY | 133.258 | qualifiziert | frei | Regression/Rechner | https://www.wuerzburg.de/media/www.wuerzburg.de/org/med_516999/583625_mietspiegel_2025_digital.pdf |
| Fürth | BY | 132.036 | qualifiziert | frei | Speicherverbot | https://www.fuerth.de/fileadmin/redaktion/02-Bauen-Mobilitaet/02-Dokumente-Allgemein/Mietspiegel-Stadt-Fuerth-2025.pdf |
| Ulm | BW | 129.882 | qualifiziert | frei | Regression/Rechner | https://nu.neu-ulm.de/buerger-service/leben-in-neu-ulm/bauen-und-wohnen/mietspiegel |
| Göttingen | NI | 127.259 | einfach | frei | Regression/Rechner | https://www.goettingen.de/mietspiegel |
| Reutlingen | BW | 118.852 | qualifiziert | frei | Regression/Rechner | https://www.reutlingen.de/de/Leben/Bauen-Wohnen/Mietspiegel/Mietspiegel-2025 |
| Bremerhaven | HB | 118.610 | einfach | frei | nicht geerntet | https://ivd.net/wp-content/uploads/2025/04/Mietspiegel-2025-2026.pdf |
| Erlangen | BY | 115.928 | qualifiziert | frei | Speicherverbot | https://erlangen.de/uwao-api/faila/files/bypath/Dokumente/Statistik/Mietspiegel/er_mietspiegel_2025.pdf |
| Remscheid | NW | 113.828 | qualifiziert | frei | Speicherverbot | https://www.remscheid.de/vv/produkte/2.50/146380100000023192.php.media/46313/MSP-Stadt-Remscheid-2024-Broschuere.pdf |
| Koblenz | RP | 113.378 | qualifiziert | frei | Speicherverbot | https://www.koblenz.de/downloads/aemter-und-eigenbetriebe/statistikstelle/bauen-und-wohnen/mietspiegel/mietspiegel-koblenz-2025-2026.pdf?cid=3fj7 |
| Salzgitter | NI | 104.970 | einfach | frei | nicht geerntet | https://www.salzgitter.de/rathaus/mietspiegel/Mietspiegel.php |
| Kaiserslautern | RP | 100.426 | qualifiziert | frei | nicht geerntet | https://www.kaiserslautern.de/mb/themen/statistik/pdf/mietspiegel2026.pdf |
| Hildesheim | NI | 98.510 | einfach | frei | nicht geerntet | https://www.stadt-hildesheim.de/wirtschaft-bauen/stadtplanung-und-stadtentwicklung/stadtentwicklung/mietspiegel/ |
| Flensburg | SH | 96.326 | qualifiziert | frei | Regression/Rechner | https://www.flensburg.de/loadDocument.phtml?ObjSvrID=2306&ObjID=18065&ObjLa=1&Ext=PDF |
| Esslingen am Neckar | BW | 96.182 | qualifiziert | frei | Regression/Rechner | https://www.esslingen.de/mietspiegel |
| Ludwigsburg | BW | 92.858 | qualifiziert | frei | Regression/Rechner | https://www.ludwigsburg.de/site/Ludwigsburg-Internet-2020/get/params_E-383413171/24168309/Dokumentation_Mietspiegel_Ludwigsburg_2025.pdf |
| Villingen-Schwenningen | BW | 89.756 | qualifiziert | frei | nicht geerntet | https://www.villingen-schwenningen.de/bauen-wohnen/stadtplanung/wohnungswesen/ |
| Ratingen | NW | 89.368 | einfach | frei | nicht geerntet | https://www.mieterverein-duesseldorf.de/fileadmin/user_upload/redaktion/duesseldorf/Mietspiegel/Mietspiegel-Ratingen-08-2026.pdf |
| Zwickau | SN | 87.410 | einfach | frei | nicht geerntet | https://www.zwickau.de/media/downloads/02_D2/05_ewo/Mietspiegel-2025_Web.pdf |
| Konstanz | BW | 86.919 | qualifiziert | ? | Regression/Rechner | https://www.konstanz.de/site/Konstanz/get/params_E-2040053820_Dattachment/729933/Methodenbericht%20zum%20Gemeinsamen%20Mietspiegel%20Konstanz-Allensbach-Reichenau%202025.pdf |
| Worms | RP | 86.753 | qualifiziert | frei | Regression/Rechner | https://www.worms.de/neu-de-wAssets/docs/buerger-unterstuetzen/mietspiegel/Mietspiegel_2026.pdf |
| Delmenhorst | NI | 81.406 | qualifiziert | frei | Regression/Rechner | https://www.delmenhorst.de/leben/bauen/mietspiegel.php |
| Rheine | NW | 77.209 | qualifiziert | frei | Regression/Rechner | https://www.rheine.de/rathaus-service/verwaltung/bw_/Mietspiegel/index.html?detID=2321 |
| Gladbeck | NW | 75.499 | qualifiziert | frei | nicht geerntet | https://www.gladbeck.de/Leben_Wohnen/Bauen_Wohnen/Mietspiegel.asp |
| Dessau-Roßlau | ST | 75.402 | qualifiziert | frei | nicht geerntet | https://www.dessau-rosslau.de/fileadmin/Verwaltungsportal_Dessau-Rosslau/Soziales_Bildung/Soziale_Hilfen/Sozialhilfe/neu_ab_13.11.2023Patz/2025-12-Mietspiegelbroschuere-2026.pdf |
| Arnsberg | NW | 74.879 | qualifiziert | frei | Regression/Rechner | https://www.arnsberg.de/wohnen-leben/planen-bauen/stadtplanung/wohnflaechenentwicklung/mietspiegel |
| Brandenburg an der Havel | BB | 74.113 | qualifiziert | frei | nicht geerntet | https://www.stadt-brandenburg.de/fileadmin/pdf/12/Statistik/Mietspiegel_2026_Broschuere.pdf |
| Castrop-Rauxel | NW | 73.282 | einfach | frei | Regression/Rechner | https://www.castrop-rauxel.de/sites/default/files/2025-04/Mietspiegel%20und%20Dokumentation%202025.pdf |
| Aschaffenburg | BY | 73.091 | qualifiziert | frei | Regression/Rechner | https://www.aschaffenburg.de/loadDocument.phtml?FID=4173.3006.1&Ext=PDF |
| Landshut | BY | 71.863 | qualifiziert | ? | Regression/Rechner | https://landshut.de/news/bauenentwicklung/neuer-mietspiegel-ab-sofort-erhaeltlich |
| Aalen | BW | 67.621 | qualifiziert | frei | Regression/Rechner | https://www.aalen.de/broschuere-qualifizierter-mietspiegel-aalen-essingen-2025.201264.25.htm |
| Neuwied | RP | 67.083 | qualifiziert | frei | Regression/Rechner | https://www.neuwied.de/fileadmin/4_Dokumente/004_Konzepte/Mietspiegel/Mietspiegel_Neuwied.pdf |
| Celle | NI | 66.834 | qualifiziert | frei | Regression/Rechner | https://portal.celle.de/dienstleistungen/-/egov-bis-detail/dokument/98770/download |
| Grevenbroich | NW | 65.983 | unklar | kostenpflichtig | nicht geerntet | https://grevenbroich.de/rathaus-buergerservice/dienstleistungen-a-z/dienstleistung/mietspiegel |
| Plauen | SN | 65.599 | qualifiziert | frei | Regression/Rechner | https://www.plauen.de/loadDocument.phtml?FID=3317.10802.1&Ext=PDF |
| Fulda | HE | 65.434 | qualifiziert | frei | Regression/Rechner | https://www.fulda.de/d67/15_Buergerbuero/Statistik/Statistik/Mietspiegel/Mietspiegelbroschuere_Fulda_2026-2027.pdf |
| Schwäbisch Gmünd | BW | 64.416 | qualifiziert | frei | Regression/Rechner | https://www.schwaebisch-gmuend.de/qualifizierter-mietspiegel.html |
| Offenburg | BW | 62.993 | qualifiziert | frei | Regression/Rechner | https://www.offenburg.de/de/leben-in-offenburg/buergerservice/qualifizierter-mietspiegel-offenburg-2026/ |
| Friedrichshafen | BW | 62.796 | qualifiziert | frei | Regression/Rechner | https://www.friedrichshafen.de/fileadmin/user_upload/images_fn/SBW_Downloads/Mietspiegel_Friedrichshafen_2026.pdf |
| Neu-Ulm | BY | 62.641 | qualifiziert | frei | Regression/Rechner | https://nu.neu-ulm.de/buerger-service/leben-in-neu-ulm/bauen-und-wohnen/mietspiegel |
| Sindelfingen | BW | 61.422 | qualifiziert | frei | Regression/Rechner | https://www.sindelfingen.de/mietspiegel |
| Herten | NW | 60.941 | unklar | frei | nicht geerntet | https://www.herten.de/fileadmin/user_upload/citkoBuerger/Sozialamt/Mietspiegel_2025_2027.pdf |
| Wesel | NW | 60.785 | einfach | frei | Regression/Rechner | https://www.wesel.de/system/files/2025-02/Mietspiegel%20Wesel%202025.pdf |
| Göppingen | BW | 58.937 | qualifiziert | frei | Regression/Rechner | https://www.goeppingen.de/site/Goeppingen-Internet-2021/get/documents_E1128222419/Goeppingen/Goeppingen_Anleitungen/Mietspiegel/Qualifizierter%20Mietspiegel%202025.pdf |
| Hameln | NI | 58.244 | einfach | frei | nicht geerntet | https://www.hameln.de/fileadmin/media/Dokumente/Abt._41_Stadtentwicklung_und_Planung/Mietspiegel/Mietspiegelbroschuere_Stadt_Hameln_2025.pdf |
| Stolberg (Rhld.) | NW | 57.684 | unklar | frei | nicht geerntet | https://www.stolberg.de/Mietspiegel-2026.pdf |
| Waiblingen | BW | 57.313 | qualifiziert | frei | Regression/Rechner | https://www.waiblingen.de/mietspiegel |
| Nordhorn | NI | 56.973 | qualifiziert | frei | nicht geerntet | https://www.nordhorn.de/portal/seiten/mietspiegel-900000788-26710.html |
| Baden-Baden | BW | 56.881 | einfach | frei | Regression/Rechner | https://www.baden-baden.de/buerger-und-service/serviceportal/dienstleistungen/mietspiegelauskunft |
| Greifswald | MV | 56.092 | qualifiziert | frei | Regression/Rechner | https://www.greifswald.de/de/.galleries/dokumente/Pressestelle-Dokumente/2026-04-14-BV-V_08_0261-Mietspiegelbroschuere-Greifswald-2026.pdf |
| Hilden | NW | 55.157 | einfach | frei | Regression/Rechner | https://www.hilden.de/de/stadt-rathaus/buergerservice/wichtige-anlaufstellen/mietspiegel/einfacher-mietspiegel-stadt-hilden-2026.pdf?cid=h2j |
| Stralsund | MV | 54.094 | qualifiziert | frei | Regression/Rechner | https://service.stralsund.de/dienstleistungen/-/egov-bis-detail/dienstleistung/23498/show |
| Bad Salzuflen | NW | 53.958 | qualifiziert | frei | nicht geerntet | https://www.stadt-bad-salzuflen.de/wirtschaft-und-mobilitaet/wirtschaftsstandort/online-mietspiegelrechner |
| Passau | BY | 53.039 | qualifiziert | frei | Regression/Rechner | https://www.passau.de/bauen-umwelt/bauen-wohnen/mietspiegel/ |
| Neustadt an der Weinstraße | RP | 52.945 | einfach | frei | nicht geerntet | https://www.neustadt.eu/Planen-Bauen-Wohnen/Wohnen-Mieten/Mietspiegel/ |
| Böblingen | BW | 51.483 | qualifiziert | frei | Regression/Rechner | https://www.boeblingen.de/mietspiegel |
| Lörrach | BW | 51.349 | keiner | ? | nicht geerntet | https://www.loerrach.de/de/Stadt-Buerger/Rathaus-Buergerservice/buergerbuero/Dienstleistungen-A-Z/Dienstleistung?view=publish&item=service&id=942 |
| Gummersbach | NW | 51.290 | einfach | online_rechner | Regression/Rechner | https://rio.obk.de/omix/omix.php |
| Lahr/Schwarzwald | BW | 50.775 | unklar | ? | nicht geerntet | https://www.lahr.de/50-000-einwohner-marke-geknackt.226347.htm |
| Ravensburg | BW | 50.628 | qualifiziert | frei | Regression/Rechner | https://www.ravensburg.de/rv-wAssets/pdf/buergerservice-verwaltung/Mietspiegel-RV_2026_Einzelseiten.pdf |
| Heidenheim an der Brenz | BW | 50.618 | unklar | ? | nicht geerntet | https://www.heidenheim.de/site/Heidenheim/get/params_E-1908627137_Dattachment/833730/Integriertes%20Stadtentwicklungskonzept.pdf |
| Gronau (Westf.) | NW | 50.547 | unklar | ? | nicht geerntet |  |

## Mit Wertedatei, aber gesperrt (Rechtevorbehalt)

Nutzung nur nach Klärung der Rechte beim Herausgeber (Anfrage-Vorlage wie bei den Ämtern).

- Frankfurt am Main (HE, 756.021)
- Leipzig (SN, 611.850)
- Hagen (NW, 190.384)
- Solingen (NW, 165.626)
- Neuss (NW, 154.317)
- Regensburg (BY, 151.389)
- Heilbronn (BW, 131.986)
- Recklinghausen (NW, 115.344)
- Bergisch Gladbach (NW, 111.361)
- Cottbus/Chóśebuz (BB, 95.123)
- Minden (NW, 84.013)
- Velbert (NW, 82.463)
- Viersen (NW, 78.373)
- Dorsten (NW, 75.277)
- Detmold (NW, 74.278)
- Kerpen (NW, 66.585)
- Dormagen (NW, 63.799)
- Hürth (NW, 62.160)
- Bergheim (NW, 61.611)
- Meerbusch (NW, 57.078)
- Pulheim (NW, 56.150)
- Wolfenbüttel (NI, 52.604)
- Frechen (NW, 52.309)
- Rastatt (BW, 50.741)

## Aufwand der Ernte (Schätzung)

- normal erntbare Tabellen-Mietspiegel: 20 bis 40 Minuten je Stück mit Prüfbeispiel, also bei rund 25 Stück 2 bis 4 Arbeitstage
- Regressions-Mietspiegel (z. B. München, Stuttgart, Nürnberg): eigene Rechenform `regression` im Register nötig (Basismiete × Faktoren), einmalig 1 Tag, dann je Stadt 1 bis 2 Stunden
- Speicherverbot: nicht erntbar. Weg nur über schriftliche Genehmigung des Herausgebers
- gesperrte Dateien: kein Ernteaufwand, nur Rechteklärung (Mails an Herausgeber)

Lizenz: Die meisten Mietspiegel sind amtliche Werke ohne ausdrückliche Lizenz. § 5 UrhG (amtliche Werke) greift nur bei Veröffentlichung im amtlichen Interesse; bei Verbands-Mietspiegeln (Haus & Grund, Mieterverein) gilt Urheberrecht. Je Datei wird deshalb wie bisher `freigabe` geführt.

## Ernte E1 (30.11.2026): Ergebnis für die 25 „nicht geerntet“

Gemessen am Dokument und am Verzeichnisfeld `werte_nutzung`. Die Spalte „nicht geerntet“ oben hatte das Speicherverbot nicht berücksichtigt: 18 der Städte sind im Verzeichnis schon als `verboten` geführt, die meisten mit wörtlichem Speicherverbot im Dokument.

| Stadt | Ergebnis | Grund (Seite, Wortlaut gekürzt) |
|---|---|---|
| Herten | **geerntet, frei** (`werte/05562020.json`) | kein Rechtevorbehalt; Tabelle S. 1, Häuser S. 1 (EFH bis 10 %, DHH/REH bis 5 %) |
| Stolberg (Rhld.) | **geerntet, frei** (`werte/05334032.json`) | kein Rechtevorbehalt; Tabelle S. 1 (nur Spannen, Mitte = DealPilot-Rechnung), Eigenheime bis 15 % S. 3 |
| Köln | nicht geerntet | Verzeichnis `verboten`; Impressum „Nachdruck und/oder Wiedergabe im Internet … nur mit vorheriger Zustimmung“ |
| Düsseldorf | nicht geerntet | `verboten`; „urheberrechtlich geschützt, Abdruck verboten“ |
| Ratingen | nicht geerntet | `verboten`; „Urheberrechtlich geschützt, Abdruck verboten“ |
| Wiesbaden | nicht geerntet | `verboten`; „Nachdruck verboten“ |
| Duisburg | nicht geerntet | Speicherverbot: „Vervielfältigung … und Speicherung in elektronische Systeme nur mit ausdrücklicher Genehmigung“ |
| Salzgitter | nicht geerntet | Speicherverbot, gleicher Wortlaut |
| Hildesheim | nicht geerntet | „Vervielfältigungen nur mit schriftlicher Genehmigung … Als Vervielfältigung gelten … Speicherung“ |
| Villingen-Schwenningen | nicht geerntet | Speicherverbot („Speicherung in elektronischen Systemen nur mit ausdrücklicher Genehmigung“) |
| Neustadt an der Weinstraße | nicht geerntet | Speicherverbot |
| Bremerhaven | nicht geerntet | „Als Vervielfältigung gelten z. B. … Speicherung auf Datenträger“ |
| Kaiserslautern | nicht geerntet | Speicherverbot (S. 17); dazu Punkte-Mietspiegel |
| Zwickau | nicht geerntet | Speicherverbot |
| Dessau-Roßlau | nicht geerntet | Speicherverbot (S. 46) |
| Brandenburg an der Havel | nicht geerntet | „für gewerbliche Zwecke … in elektronische Systeme einzuspeichern“ nur mit Genehmigung |
| Hameln | nicht geerntet | Speicherverbot |
| Nordhorn | nicht geerntet | `verboten` im Verzeichnis; Broschüre ohne lesbare Textschicht |
| Bad Salzuflen | nicht geerntet | `verboten`; nur Online-Rechner |
| Gladbeck | nicht geerntet | aktuelles Dokument nicht auffindbar (Stadtseite nur per Skript, Suche ohne amtlichen Treffer) |
| Grevenbroich | nicht geerntet | kostenpflichtig, nur im Bürgerbüro |
| Lörrach | nicht geerntet | Verzeichnis `keiner` |
| Lahr/Schwarzwald | nicht geerntet | Verzeichnis `unklar`, kein Mietspiegel belegt |

**Zusätzlich abgedeckt:** rund 118.600 Einwohner (Herten 60.941, Stolberg 57.684).
**Weg für die übrigen:** schriftliche Genehmigung je Herausgeber (Mustertext liegt vor, Versand macht Marcel).
**Hauszuschlag neu abgeleitet** (zwei neue Familien mit eigenem Hausansatz): EFH 10,6 → 9,9 % (n 22), DHH 10,5 → 9,9 % (n 21), RH 10,0 → 9,6 % (n 20), ZFH wie EFH.
