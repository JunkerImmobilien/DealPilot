# Mietspiegel-Ernte 06.12.2026: „offen“ und „unklar“ (Auftrag 4) und die 10 größten Städte ohne Verzeichnis-Satz

Auftrag: `Dateien/Register/naechste-ernte-2026-12-05.md` Auftrag 4. 25 Orte geprüft (15 aus dem Verzeichnis, 10 neue).
Die Einwohner stammen aus dem Destatis-Gemeindeverzeichnis (Auszug GV vom 31.12.2024). Es wurden nur Dateien geändert, keine Datenbank und nichts auf Prod.

## Ergebnis in Zahlen

| | Anzahl | Orte |
|---|---:|---|
| neue Wertedatei, frei | 1 | Schwedt/Oder |
| neue Wertedatei mit Rechtevorbehalt (`freigabe: gesperrt`, Gruppe b, von der Stadt bestätigt) | 1 | Grevenbroich |
| neues Kalibrier-Raster | 0 | – |
| Art geklärt, aber keine Datei | 5 | Emden, Aurich, Gummersbach, Oranienburg, Homburg |
| „keiner“ mit Kreisaussage | 1 | Gronau (Westf.) |
| bleibt unklar | 17 | siehe unten |

Schon vorher erledigt, nur nachgesehen: **Pforzheim** (Wertedatei 05.12., gesperrt mit Vorbehalt) und **Werl 2026** (Wertedatei 05.12., frei, Spannenmitte).

Die regionale Ableitung und die Formableitung sind neu gelaufen (`MIETMODELL_KAL` = lokales Raster). **Ergebnis: inhaltlich unverändert.** Es kam kein neuer Kalibrierpunkt dazu, aus zwei Gründen:
- Schwedt hat im Dokument keine Standardlage und keine Standardausstattung. Ohne diese Angaben rechnet die Datei keinen Wert, also gibt es auch keinen Rasterpunkt.
- Grevenbroich ist ein Verbands-Mietspiegel (Gruppe b) und geht nie in die Kalibrierung ein.

Prüfer: `mietmodell-pruefen` SAUBER, `mietspiegel-verzeichnis-pruefen` RC 0. `mietspiegel-werte-pruefen` meldet RC 1, aber nur mit dem bekannten fremden Fehler `05566084.json`. Den gab es schon vor dieser Ernte, beide neuen Dateien sind grün.

## Je Ort

| Ort | AGS | EW | Ergebnis | Begründung / Beleg |
|---|---|---:|---|---|
| Schwedt/Oder | 12073532 | 33.730 | **Wertedatei frei** | Qualifiziert 2026, gültig 20.04.2026 bis 19.04.2028, Stichtag 31.10.2025, kein Rechtevorbehalt. Die Tabelle ist Baualter × Lage × vier Merkmale ohne Wohnflächenachse. Die Merkmale sind als eine Ausstattungsachse abgebildet (14 Kombinationen, 26 Felder, am Druckbild abgelesen, PDF-S. 8–9). Häuser sind ausgeschlossen (S. 4). Ohne Lage und Ausstattung rechnet die Datei keinen Wert, das Dokument nennt keinen Standard. |
| Grevenbroich | 05162008 | 65.983 | **Wertedatei gesperrt (Vorbehalt, Gruppe b)** | Die Stadt nennt im Bürgerportal (Dienstleistung 14907) „Der Mietspiegel für Grevenbroich“ von Haus und Grund Grevenbroich und dem Mieterbund Neuss, als Download oder für 3 € auf Papier. Damit ist er von der Gemeinde bestätigt. Einfach, Stand 01.01.2024. S. 1: „Eine Veröffentlichung … ohne Genehmigung der o.g. Vereine nicht gestattet“, ein Speicherverbot gibt es nicht. Tabelle S. 4 mit 9 Baujahren × 3 Lagen, Spanne und Mittelwert, Zu- und Abschläge, Haus +5 %. |
| Emden | 03402000 | 49.202 | Art geklärt (einfach, frei), **keine Datei** | Fortschreibung 2023, eine neuere gibt es nicht. Die Werte stehen an Stützpunkten (Baujahr 1955, 1965 …, Wohnfläche 40, 60 …) ohne Klassengrenzen und ohne Interpolationsregel. Dazu getrennte Tabellen für Genossenschaften und private Vermieter, die Lage hängt stetig am Bodenrichtwert. Der Kern kann das nicht abbilden, ohne dass wir Grenzen selbst setzen. |
| Aurich | 03452001 | 42.612 | Art geklärt (einfach, frei), **keine Datei** | Fassung 2022 (korrigiert 12.07.2023), eine neuere gibt es nicht. Gleiche Stützpunkt-Bauart wie Emden. |
| Gummersbach | 05374012 | 51.290 | nur Online-Rechner, **keine Datei** | Geprüft: OMIX des Oberbergischen Kreises, gars.nrw/obk (PDFs nur 1992–2015) und die Wohnungsmarktberichte 2025/2026. Stand 01.10.2025. Einen Methodenbericht gäbe es höchstens auf Anfrage beim Gutachterausschuss. |
| Oranienburg | 12065256 | 49.122 | qualifiziert 2017, abgelaufen, **keine Datei** | Die Stadtseite unverändert: „nicht mehr als qualifizierter Mietspiegel … anwendbar“. Eine neuere Fassung gibt es nicht. |
| Homburg (Saar) | 10045114 | 43.382 | **neu**: einfach (Kreis-Mietspiegel Saarpfalz-Kreis 2020), Vorbehalt, **keine Datei** | Laut homburg.de seit 09.12.2022 nicht mehr qualifiziert, nur noch Orientierungshilfe. Die Daten stammen aus 2017/18, eine Fassung 2026 ist angekündigt (Pressemitteilung 16.07.2025). Fünfdimensionale Punkte-Tabelle, Textschicht zerschossen, PDF verschlüsselt. |
| Gronau (Westf.) | 05554020 | 50.547 | **keiner** | Laut Grundstücksmarktbericht 2026 des Gutachterausschusses im Kreis Borken gibt es im Kreis nur in Ahaus einen Mietspiegel. Die Stadt schrieb am 30.10.2026 „erstmalig ein qualifizierter Mietspiegel“, in Arbeit, ohne Termin. |
| Lahr/Schwarzwald | 08317065 | 50.775 | unklar | Kein Mietspiegel gefunden. Im Jahresbericht 2025 des Gemeinsamen Gutachterausschusses Lahr steht auf S. 10 eine Mietübersicht (Fläche × Baualter, ganzes Ausschussgebiet, ohne Spannen). Sie ist kein Mietspiegel und ist nicht übernommen. |
| Heidenheim an der Brenz | 08135019 | 50.618 | unklar | Nur Portale gefunden. Eine amtliche Aussage fehlt. |
| Stade, Goslar | 03359038, 03153017 | 48.699, 47.454 | unklar | Nur Portale, die Suche der Städte liefert 404. |
| Bornheim | 05382012 | 47.890 | unklar | Nur der Ratsantrag vom 07.09.2022. Haus & Grund Bonn/Rhein-Sieg führt Bornheim nicht. |
| Bruchsal, Weinheim, Rottenburg a. N. | 08215009, 08226096, 08416036 | | unklar | Nichts Amtliches. Weinheim: gaa-nrnk.de hatte ein ungültiges Zertifikat und wurde nicht abgerufen. |
| Pinneberg (neu) | 01056039 | 44.865 | unklar | Auf pinneberg.de nichts außer Wohngeld. |
| Landau i. d. Pfalz (neu) | 07313000 | 48.209 | unklar | Die Stadtseite verweist nur aufs Landesportal. Laut Presse hat die SPD am 06.10.2025 einen qualifizierten Mietspiegel beantragt, die Entscheidung ist unbekannt. |
| Neunkirchen (Saar) (neu) | 10043114 | 47.344 | unklar | Weder Stadt noch Landkreis haben einen Mietspiegel. Eine ausdrückliche Aussage fehlt. |
| Kaufbeuren, Memmingen, Amberg (neu) | 09762000, 09764000, 09361000 | | unklar | Memmingen und Amberg haben nur KdU-Erhebungen (Grundsicherung), das sind keine Mietspiegel nach BGB und sie sind nicht verwendet. |
| Gotha, Lutherstadt Wittenberg, Bernau (neu) | 16067029, 15091375, 12060020 | | unklar | Weder Sitemap noch Suche führen einen Mietspiegel. Wittenberg: Die Kreis-Erhebung ist KdU. Bernau: Ein Antrag von 2019 nennt einen „(veralteten) einfachen Mietspiegel“. |

## Offen, nicht geraten (für Marcel)

1. **Emden und Aurich:** Beide Mietspiegel sind frei, aber als Stützpunkt-Raster gebaut. Wir hätten zwei Wege. Entweder bekommt der Kern eine Interpolation über Baujahr und Fläche, oder die Stützpunkte gelten als Klassenmitte, dann setzen wir die Grenzen selbst. Beides ist eine Entscheidung und wird nicht nebenbei gebaut. Beide Ausgaben sind außerdem überfällig.
2. **Homburg:** Ob der Kreis-Mietspiegel 2020 (nicht mehr qualifiziert, Daten 2017/18) trotzdem als gesperrte Datei mit `kalibrierung: false` angelegt werden soll, ist offen. Empfehlung: auf die Fassung 2026 warten.
3. **Gronau „keiner“:** Die Aussage stützt sich auf den Kreis-Gutachterausschuss („nur Ahaus“) und das Wort „erstmalig“ der Stadt. Marcels Regel „Kreisaussage reicht“ (06.12.) ist so angewandt. Wiedervorlage, sobald der neue qualifizierte Mietspiegel erscheint.
4. **Grevenbroich:** Die Größenabschläge über 100 und 140 m² gelten laut Dokument nur in Mehrfamilienhäusern, der Kern rechnet sie auf jede Fläche (wie bei Kaarst). Die Abschläge für Jüchen (−4 %) und Rommerskirchen (−6 %) sind nicht abgebildet. Die Ausgabe ist seit 01.01.2026 älter als zwei Jahre.
5. **Schwedt:** Der Kunde muss Lage und die vier Merkmale angeben, sonst kommt kein Wert. Das Dokument hat kein Anwendungsbeispiel, die drei Prüfbeispiele sind Tabellenzellen.
6. **17 × unklar:** Weiter kommt man nur über eine Anfrage an die Stadt oder über das Ratsinformationssystem. Das betrifft vor allem Lahr und Heidenheim, die mit über 50.000 Einwohnern einen Mietspiegel haben müssten. Ratsinfo Homburg war per DNS nicht erreichbar, gaa-nrnk.de (Weinheim) hatte ein ungültiges Zertifikat.
7. **Lahr:** Ob die Stadt die Mietübersicht des Gutachterausschusses künftig als einfachen Mietspiegel anerkennt, ist offen.
8. Für „gibt es nicht“ nimmt das Verzeichnis den Schlüssel `keiner`, nicht `kein`.

## Geänderte Dateien

- `marktbericht/backend/src/lib/mietspiegel/verzeichnis.json`: 15 Sätze fortgeschrieben (`quelle_geprueft_am` 2026-12-06, Hinweis „Nachgeprüft 06.12.2026“), 10 neue Sätze.
- `marktbericht/backend/src/lib/mietspiegel/werte/12073532.json` (Schwedt, frei) und `werte/05162008.json` (Grevenbroich, gesperrt, Gruppe b).
- `Dateien/Register/Mietspiegel-Arbeitsliste.md` neu erzeugt: 699 Gemeinden, verboten 129, fertig 263, gesperrt 54, offen 39, unklar 162, kein 60, nicht_frei 2.
- `naeherung-regional.json` und `naeherung-form.json`: neu abgeleitet, inhaltlich gleich, nicht committet.
- Es kam kein neues Raster hinzu, deshalb gab es keinen scp-Lauf.

## Runde 2 (07.12.2026, Marcel „weiter“)

Geprüft wurden 18 Orte: die acht NW-Orte, die auf staging als „OFFEN“ standen, und die nächsten zehn größten Gemeinden ohne Satz. Ins Verzeichnis gingen 10 Sätze, 7 davon neu. Neue Wertedateien gab es keine.

- **Eigener Fehler, zurückgenommen:** Die Arbeitsliste führte Beckum, Jülich, Willich, Nettetal und Kempen als „OFFEN“. Grund: Das Werkzeug `mietspiegel-arbeitsliste.mjs` kannte das Feld `werte_ohne_datei` nicht (zuerst hatte ich auf eine veraltete Liste getippt, das stimmt nicht). Dabei sind die fünf längst erledigt: als lokales Kalibrier-Raster (Gruppe c, Rechtevorbehalt, Regel aus Runde 5 „Gemeinde-Mietspiegel mit Vorbehalt nur als Raster“). Die Agenten hatten für Beckum, Jülich, Willich, Nettetal und Kempen gesperrte Wertedateien angelegt. **Alle fünf sind wieder gelöscht**, die Raster bleiben unverändert. Beim Kreis Viersen (Willich, Nettetal, Kempen) wurden alle Rasterzellen erneut am Seitenbild bestätigt. **Behoben:** Das Werkzeug führt diese Orte jetzt unter dem eigenen Status `ohne_datei` mit Grund. Damit sinkt „offen“ von 38 auf 12 echte, „ohne_datei“ zählt 32.
- Würselen und Voerde waren in Runde 7 schon erledigt. Beides sind Verbands-Mietspiegel, bestätigt von der Stadt, nicht vom Kreis. Offene Frage an Marcel: reicht die Bestätigung der Stadt?
- **Siegburg:** bleibt ohne Datei. Das PDF 2025 liefert auf der Stadtseite 404, der Mieterbund bietet nur einen Online-Rechner an. Gültig bis 31.12.2026, im Januar 2027 neu prüfen.
- **Königs Wusterhausen: keiner.** Der Gutachterausschuss im Landkreis Dahme-Spreewald schreibt in seiner Mietauswertung 2022–2024: „in keiner Stadt oder Gemeinde des Landkreises … ein geltender Mietspiegel“.
- **Coburg: keiner** (Stadtseite, wörtlich). **Eberswalde** hat einen einfachen Mietspiegel von 2016 ohne Rechtevorbehalt, eine Datei gibt es wegen des Alters nicht (Entscheidung aus Runde 7 beibehalten).
- **Ansbach:** Der Satz aus Runde 7 (`keiner`) bleibt unverändert. Der Agent schlug vor, ihn auf `unklar` herabzustufen, weil die Stadt nur sagt, ihre Angebotsliste sei „kein offizieller Mietspiegel“. Das ist eine Frage an Marcel und wurde nicht geändert.
- **Unklar:** Pirmasens (nur ein schlüssiges Konzept für die KdU), Völklingen (der Saarbrücker Mietspiegel gilt laut S. 5 nur für Saarbrücken), Nordhausen, Eisenach, Ilmenau (Ratsinfo in Wartung) und Freital.
