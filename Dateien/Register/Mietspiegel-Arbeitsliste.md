# Mietspiegel-Arbeitsliste

Erzeugt am 2026-12-07 mit `node tools/mietspiegel-arbeitsliste.mjs` aus `marktbericht/backend/src/lib/mietspiegel/verzeichnis.json` (alle Gemeinden ab 50.000 Einwohnern, Destatis 31.12.2024, dazu die Demo-Orte) und dem Ordner `werte/`.

**Gesamt:** 723 Gemeinden · verboten 130 · fertig 269 · unklar 147 · kein 75 · gesperrt 55 · offen 11 · ohne_datei 34 · nicht_frei 2

Status: **fertig** = Wertedatei frei nutzbar · **gesperrt** = Wertedatei mit Rechtevorbehalt (`freigabe: gesperrt`, nur Staging) · **verboten** = Speicherverbot im Dokument, nie eine Datei · **ohne_datei** = bewusst keine Wertedatei (Grund in `werte_ohne_datei`, z. B. Raster nur lokal) · **OFFEN** = zu ernten · **nicht_frei** = nur gegen Gebühr oder auf Anfrage · **unklar** = Art erst klären · **kein** = Gemeinde hat keinen.

## Regeln für die Erntenden

Vollständiges Format: `marktbericht/backend/src/lib/mietspiegel/README.md`, Abschnitte „Werte“, „Erweiterungen“,
„Speicherverbot“ und „Häuser“. Muster zum Abgucken: Tabelle `werte/16051000.json` (Erfurt), Tabelle mit Lage und
Zuschlägen `werte/05913000.json` (Dortmund), Regression `werte/14713000.json` (Leipzig), Regression mit Wohnlage je
Adresse `werte/13003000.json` (Rostock).

**1 · Zuerst die Rechte lesen (Impressum, letzte Seiten, Rückseite).**
- „Speicherung in elektronischen Systemen nur mit Genehmigung“ oder ähnlich → **keine Datei**. Im Verzeichnis
  `werte_nutzung: "verboten"`, `werte_nutzung_grund`, `werte_nutzung_beleg` mit wörtlichem Zitat „…“ und „Seite N“.
- Nur Rechtevorbehalt („Nachdruck nicht gestattet“, „urheberrechtlich geschützt“), kein Speicherverbot → Datei mit
  `"freigabe": "gesperrt"` und `freigabe_grund`, im Verzeichnis `werte_nutzung: "vorbehalt"`.
- Nichts davon → Datei frei, `quelle.lizenz` sagt genau das („kein Rechtevorbehalt, geprüft am …“).

**2 · Nur amtliche Quellen.** Stadt, Gutachterausschuss, Mitersteller-Verband (Haus und Grund, Mieterverein).
Nie ein Portal. Jede Zahl mit Seite. Keine Zahl erfinden, nie extrapolieren, nie ein Nachbarfeld.

**3 · Textschicht prüfen.** `pdftotext -layout` und das Druckbild (Seite rendern) vergleichen. Weichen die Zahlen
ab (Saarbrücken 2026!) oder ist es ein Bild-PDF: am Druckbild ablesen und das im `hinweis` sagen, sonst keine Datei.

**4 · Pflichtfelder im Kopf:** `ags` (8-stellig wie im Verzeichnis), `gemeinde`, `art` (qualifiziert | einfach),
`stand`, `erhebungsstichtag`, `gueltig_ab`, `gueltig_bis` (wo genannt, sonst null), `naechste_ausgabe` (wo
angekündigt), `quelle { url, dokument, seite, lizenz, abgerufen }`, `einheit: "eur_qm_nettokalt"`, `form`, `rundung`,
`hinweis` (Arbeitsnotiz: Geltungsbereich, Ausschlüsse, Besonderheiten), `haus` (siehe 7), `pruefbeispiele` (mind. 1).

**5 · Häufige Formen und wie sie abgebildet werden.**

| Form im Dokument | Abbildung |
|---|---|
| **Tabelle** Baualter × Wohnfläche (± Lage, Ausstattung) mit von/bis | `form: "tabelle"`, `tabelle.achsen` (baujahr, wfl, optional lage, ausstattung mit `standard: true`), `zellen` je Feld mit `unten`, `mittel`, `oben`, `seite`. Ohne Mittelwert im Dokument: Mitte der Spanne, im `hinweis` sagen |
| Tabelle nur Mittelwert + Spanne in % | Zellen nur `mittel`, `tabelle.spanne { unten_pct, oben_pct }` |
| Zu- und Abschläge (Balkon, Küche, Lage, Größe) | `tabelle.zuschlaege[]`: `merkmal`, `art` (pct oder eur_qm), `wert`, `beleg`; Größe über `wfl_klassen`, Baualter-Bedingung über `bedingung`; Spannen-Zuschläge als Mitte mit Beleg |
| **Regression** (Basismiete nach Fläche × Faktoren) | `form: "regression"`, `regression.basis` (`wfl_tabelle` oder `basis_eur_qm`), `faktoren[]` (`baujahr_klasse`, `wfl_kurve`, `lage`, `flag`, `auswahl`, `eingabe`), `spanne`, `geltung` |
| Wohnlage je Adresse als Betrag | Faktor `typ: "eingabe"` mit `von`/`bis` (Rostock) |
| **Punktesystem** (Modernisierung/Ausstattung in Punkten → Zuschlagstabelle) | `form: "punkte"`: Grundtabelle und Punktetabellen unter `punkte { …, beleg }` vollständig ablegen. Der Kern rechnet Punkte noch nicht (gibt null mit Hinweis), die Datei hält aber alles für den späteren Kern fest |
| Basis in 5-m²-Schritten mit Zwischenwerten (Darmstadt) | noch nicht rechenbar: als `regression` mit `basis.typ: "wfl_tabelle"` je Klasse ablegen und im `hinweis` die Interpolationsregel des Dokuments zitieren, Prüfbeispiel `erwartet: null` |
| nur Online-Rechner | Dokumentation/Methodenbericht mit Tabellen suchen, sonst keine Datei |

**6 · Prüfbeispiele.** Vorrang hat das Anwendungs- oder Lesebeispiel des Dokuments (`art: "anwendungsbeispiel"`),
sonst eine eindeutig ablesbare Tabellenzelle (`tabellenzelle`). Eine Grenze mit `erwartet: null` festhalten.

**7 · Häuser (`haus`).** Was sagt das Dokument zu Ein-, Zweifamilien-, Reihen- und Doppelhäusern?
`zuschlag` (mit `merkmal` aus den Zuschlägen, ggf. `{ efh, zfh, dhh, rh }`), `gilt`, `orientierung`,
`oberer_spannenwert` oder `ausgeschlossen` („gilt nur für Wohnungen in Mehrfamilienhäusern“). `gilt_fuer` begrenzt auf
Bauformen, `beleg` mit Seite. Sagt das Dokument nichts: Feld weglassen.

**8 · Danach immer:** `node tools/mietspiegel-werte-pruefen.mjs` (RC 0), `node tools/mietspiegel-verzeichnis-pruefen.mjs`
(RC 0), Verzeichnis-Satz nachziehen (`stand`, `gueltig_bis`, `quelle_geprueft_am`), am Ende einmal
`node tools/mietspiegel-naeherung-ableiten.mjs` und `node tools/mietspiegel-arbeitsliste.mjs`. Nur Dateien,
keine Datenbank, Prod nur nach Marcels OK. Jede Region schreibt nur ihre eigenen `werte/<ags>.json`; das
`verzeichnis.json` teilen sich alle: nur die eigenen Sätze ändern, Format (Einzug 1, CRLF) erhalten, vor dem
Commit neu von staging holen und mergen.

**9 · Gemeinden unter 50.000 Einwohnern** mit eigenem Mietspiegel stehen noch nicht im Verzeichnis. Wer einen findet
(z. B. Kreis-Mietspiegel), legt zuerst den Verzeichnis-Satz an (Felder siehe README), dann die Wertedatei.

**Hausregel und Bauformen (v5080, Marcel 26.11.2026 „recherchieren, was richtig ist“):** `haus.gilt_fuer` nach dem
Wortlaut des Dokuments, `gilt_fuer_herkunft: "wortlaut"`. Ist er unklar (nur „Einfamilienhaus“), gilt die Rechtslage:
ohne „freistehend“ umfasst das Einfamilienhaus auch Doppelhaushälfte und Reihenhaus (§ 181 Abs. 2 BewG, AG Hanau),
Zweifamilienhaus nur, wo genannt; dann `gilt_fuer_herkunft: "rechtslage"` mit `gilt_fuer_begruendung`.

## Region Nord (SH, HH, NI, HB, MV) · verboten 16, fertig 44, unklar 39, kein 15, gesperrt 1, offen 3, ohne_datei 2

### Schleswig-Holstein · 11 Gemeinden · verboten 3, fertig 4, unklar 1, kein 3

| Gemeinde | AGS | Einwohner | Art | Form | Zugang | gültig bis | Status | Link |
|---|---|---:|---|---|---|---|---|---|
| Kiel | 01002000 | 252.668 | qualifiziert | regression | frei | nächste 2027 | verboten (Speicherverbot) | [Quelle](https://www.kiel.de/de/kiel_zukunft/wohnen/_dokumente_mietspiegel/kieler_mietspiegel_2025.pdf) |
| Lübeck | 01003000 | 216.889 | qualifiziert | tabelle | frei |  | fertig | [Quelle](https://bekanntmachungen.luebeck.de/dokumente/d/1621/inline) |
| Flensburg | 01001000 | 96.326 | qualifiziert | regression | frei |  | verboten (Speicherverbot) | [Quelle](https://www.flensburg.de/loadDocument.phtml?ObjSvrID=2306&ObjID=18065&ObjLa=1&Ext=PDF) |
| Norderstedt | 01060063 | 82.844 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.norderstedt.de/media/custom/3224_521_1.PDF?1758182188) |
| Neumünster | 01004000 | 79.809 | einfach | tabelle | frei PDF kostenlos; gedruckt 3,50 € im Bürgerbüro (+1,80 € Porto) | 2028-06-01 | fertig | [Quelle](https://www.neumuenster.de/fileadmin/neumuenster.de/media/wirtschaft_und_bauen/wohnen/mietspiegel/Mietspiegel_Neumuenster_2026_PDF_Internetseite.pdf) |
| Elmshorn | 01056015 | 51.342 | qualifiziert | regression | frei | 2028-07-31 | fertig | [Quelle](https://www.elmshorn.de/media/custom/3302_15145_1.PDF?1782900522) |
| Pinneberg | 01056039 | 44.865 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Wedel | 01056050 | 34.912 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.wedel.de/rathaus-politik/dienstleistungen/was-erledige-ich-wo/vorgang/mietspiegel-erhalten-und-durchsehen-1379) |
| Reinbek | 01062060 | 28.274 | einfach | tabelle | frei |  | verboten (Speicherverbot) | [Quelle](https://www.reinbek.de/fileadmin/Gemeinde/Dateien/Buergerservice_und_Politik/Ortsrecht/Fachbereich_2/Mietspiegelbrosch%C3%BCre_Reinbek_2026.pdf) |
| Bad Oldesloe | 01062004 | 24.846 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.badoldesloe.de/Politik-und-Verwaltung/Verwaltung/Online-Dienste-und-Formulare/Mietspiegel.php?object=tx,2965.2&ModID=10&FID=2965.586.1) |
| Eckernförde | 01058043 | 21.563 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.eckernfoerde.de/Die-Stadt/Verwaltung/Ansprechpersonen-vor-Ort/index.php?FID=296.52.1&ModID=10&object=tx%7C2460.12) |

### Hamburg · 1 Gemeinden · fertig 1

| Gemeinde | AGS | Einwohner | Art | Form | Zugang | gültig bis | Status | Link |
|---|---|---:|---|---|---|---|---|---|
| Hamburg | 02000000 | 1.862.565 | qualifiziert | tabelle | frei | nächste 2027 | fertig | [Quelle](https://dokumente.hamburg.de/resource/blob/1125234/4c27733314ff7c3144a31415cea3924c/d-mietenspiegel-broschuere-2025-data.pdf) |

### Niedersachsen · 100 Gemeinden · fertig 35, verboten 9, gesperrt 1, offen 3, kein 12, unklar 38, ohne_datei 2

| Gemeinde | AGS | Einwohner | Art | Form | Zugang | gültig bis | Status | Link |
|---|---|---:|---|---|---|---|---|---|
| Hannover | 03241001 | 522.131 | qualifiziert | tabelle | frei |  | fertig | [Quelle](https://www.hannover.de/content/download/957295/file/31.20.05-2024004253%20-%20Mietspiegel%202025%20-%20Hannover-final.pdf) |
| Braunschweig | 03101000 | 252.962 | qualifiziert | regression | frei |  | verboten (Speicherverbot) | [Quelle](https://www.braunschweig.de/politik_verwaltung/politik/stadtrecht/2_07_Mietspiegel_Braunschweig_2025.pdf) |
| Oldenburg (Oldenburg) | 03403000 | 176.614 | qualifiziert | regression | frei 24,00 € gedruckte Broschüre, 21,00 € Dokumentation (digitale Broschüre kostenlos) |  | fertig | [Quelle](https://serviceportal.oldenburg.de/medien/dokumente/mietspielgelbroschuere_2025.pdf) |
| Osnabrück | 03404000 | 166.057 | einfach | tabelle | frei | nächste 2027-01 | fertig | [Quelle](https://www.osnabrueck.de/fileadmin/global/OSaktuell/Mietspiegel_2025_2026_online_gedreht.pdf) |
| Wolfsburg | 03103000 | 129.560 | qualifiziert | regression | frei | 2027-12-31 | fertig | [Quelle](https://statistik.stadt.wolfsburg.de/Informationsportal_15/Upload/Veroeffentlichungen/PDF/StadtWolfsburg_Mietspiegelbroschuere2026.pdf) |
| Göttingen | 03159016 | 127.259 | einfach | tabelle | frei |  | verboten (Speicherverbot) | [Quelle](https://www.goettingen.de/mietspiegel) |
| Salzgitter | 03102000 | 104.970 | einfach | tabelle | frei |  | verboten (Speicherverbot) | [Quelle](https://www.salzgitter.de/rathaus/mietspiegel/Mietspiegel.php) |
| Hildesheim | 03254021 | 98.510 | einfach | tabelle | frei | nächste 2026 | verboten (Speicherverbot) | [Quelle](https://www.stadt-hildesheim.de/wirtschaft-bauen/stadtplanung-und-stadtentwicklung/stadtentwicklung/mietspiegel/) |
| Delmenhorst | 03401000 | 81.406 | qualifiziert | regression | frei | 2027-12-31 | verboten (Speicherverbot) | [Quelle](https://www.delmenhorst.de/leben/bauen/mietspiegel.php) |
| Wilhelmshaven | 03405000 | 75.745 | qualifiziert | regression | frei |  | fertig | [Quelle](https://www.wilhelmshaven.de/portal/seiten/mietspiegel-wilhelmshaven-2026-900000010-40900.html) |
| Lüneburg | 03355022 | 74.785 | qualifiziert | regression | frei | 2028-01-31 | fertig | [Quelle](https://www.hansestadt-lueneburg.de/_Resources/Persistent/6/e/c/0/6ec077feddf0eb29a0e1aa5d8fe7d210414bb65a/Lu%CC%88neburg_2026_Mietspiegel_A4_Broschu%CC%88re.pdf) |
| Celle | 03351006 | 66.834 | qualifiziert | regression | frei |  | verboten (Speicherverbot) | [Quelle](https://portal.celle.de/dienstleistungen/-/egov-bis-detail/dokument/98770/download) |
| Garbsen | 03241005 | 59.903 | qualifiziert | tabelle | frei |  | fertig | [Quelle](https://www.hannover.de/content/download/644659/file/Mietspiegel_Garbsen_2025.pdf) |
| Hameln | 03252006 | 58.244 | einfach | tabelle | frei |  | verboten (Speicherverbot) | [Quelle](https://www.hameln.de/fileadmin/media/Dokumente/Abt._41_Stadtentwicklung_und_Planung/Mietspiegel/Mietspiegelbroschuere_Stadt_Hameln_2025.pdf) |
| Nordhorn | 03456015 | 56.973 | qualifiziert | tabelle | frei |  | verboten (Speicherverbot) | [Quelle](https://www.nordhorn.de/portal/seiten/mietspiegel-900000788-26710.html) |
| Lingen (Ems) | 03454032 | 56.498 | qualifiziert | regression | frei |  | fertig | [Quelle](https://www.lingen.de/pdf_files/mietspiegel-2026_14309_1.pdf) |
| Langenhagen | 03241010 | 54.142 | qualifiziert | tabelle | frei |  | fertig | [Quelle](https://www.hannover.de/content/download/542200/file/Mietspiegel_Langenhagen_2025.pdf) |
| Wolfenbüttel | 03158037 | 52.604 | qualifiziert | punkte | frei | 2027-12-31 | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://www.wolfenbuettel.de/Stadtleben/Planen-Bauen-und-Wohnen/Mietspiegel/) |
| Peine | 03157006 | 50.987 | qualifiziert | tabelle | frei | 2028-02-28 | fertig | [Quelle](https://www.peine.de/de-wAssets/docs/mediadaten_stadt/eigene_daten/Hochbau/Bauleitplaene-Stadtplanung/Laufende/Broschuere-Mietspiegel-2026-Fortschreibung_ohne_leere_Seite.pdf) |
| Cuxhaven | 03352011 | 49.697 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.hwg-cuxhaven.de/wp/wp-content/uploads/2026/02/Mietspiegel-Cuxhaven-u-Landkreis-Hochformat-ab-2026.pdf) |
| Emden | 03402000 | 49.202 | einfach | tabelle | frei |  | OFFEN | [Quelle](https://www.emden.de/fileadmin/media/stadtemden/PDF/FB_300/FD_361/Mietspiegel-Emden_Fortschreibung_2023.pdf) |
| Stade | 03359038 | 48.699 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.gag.niedersachsen.de/download/210963) |
| Goslar | 03153017 | 47.454 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Melle | 03459024 | 46.396 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.hausundgrund.de/verein/osnabrueck/sites/default/files/downloads/mietpreisspiegel-melle-2026-2027.pdf) |
| Neustadt am Rübenberge | 03241012 | 44.668 | qualifiziert | tabelle | frei |  | fertig | [Quelle](https://www.hannover.de/content/download/644661/file/Mietspiegel_Neustadt_am_Ruebenberge_2025.pdf) |
| Lehrte | 03241011 | 44.255 | qualifiziert | tabelle | frei |  | fertig | [Quelle](https://www.hannover.de/content/download/644660/file/Mietspiegel_Lehrte_2025.pdf) |
| Seevetal | 03353031 | 44.091 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Gifhorn | 03151009 | 42.816 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Aurich | 03452001 | 42.612 | einfach | tabelle | frei |  | OFFEN | [Quelle](http://www.aurich.de/fileadmin/user_upload/pdf-files/Mietspiegel_2022_-_korrigierte_Fassung_vom_12.07.2023.pdf) |
| Laatzen | 03241009 | 41.838 | qualifiziert | tabelle | frei |  | fertig | [Quelle](https://www.hannover.de/content/download/528890/file/Mietspiegel_Laatzen_2025.pdf) |
| Buchholz in der Nordheide | 03353005 | 41.737 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.buchholz.de/buergerservice/dienstleistungen/mietspiegel-154-0.html?myMedium=1&selected_kommune=20101) |
| Wunstorf | 03241021 | 41.211 | qualifiziert | tabelle | frei |  | fertig | [Quelle](https://www.hannover.de/content/download/542202/file/Mietspiegel_Wunstorf_2025.pdf) |
| Buxtehude | 03359010 | 41.103 | qualifiziert | regression | frei | 2028-11-30 | verboten (Speicherverbot) | [Quelle](https://www.buxtehude.de/downloads/datei/MzE0ODBjM2QzMjg4ZWMxOTBCLzZXa2xDNTY3aFJwZWQxMjJWV3AwWkk1MVJoMis4b1YrM0dJVkhZWkMrL0t3cmIwVzZVL252Y3I0RHdxVjg3OWpSS2kzZVBwTlFQOXVRTG5oRGUzc3ZjMHk4dkpORUthTk5JYk1XL2hCRElKcmp1Y3R4RVFaRVdpZFl4QlRn) |
| Papenburg | 03454041 | 36.972 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.papenburg.de/buergerservice/dienstleistungen/mietpreisspiegel) |
| Winsen (Luhe) | 03353040 | 36.961 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.winsen.de/downloads/datei/NzYzMzg2ZTQyM2RkMjRjZmNWUDkyK0NrR3g0QlovM2ZEa3hhOUsvYWNTejdqVkEyVDlDNnpXa3dJTEh6K2wzSFJPZy8rSXVCZkRGZWtIZU9aRzNxZWV4bUMxeU9UWSsxdDdoWXFYQjhZNjRGVlpHSE4yL2kzUEkwOGNGNDZxYit3K3lURS81ZUVLNndaQUJCTFRSaWlrMFVWU1ppNk91MlU1SGo0QT09) |
| Meppen | 03454035 | 36.930 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.meppen.de/buergerservice/dienstleistungen/mietspiegel-900000345-0.html?myMedium=1) |
| Cloppenburg | 03453004 | 36.535 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Seelze | 03241015 | 34.364 | qualifiziert | tabelle | frei |  | fertig | [Quelle](https://www.hannover.de/content/download/528888/file/Mietspiegel_Seelze_2025.pdf) |
| Leer (Ostfriesland) | 03457013 | 34.277 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Stuhr | 03251037 | 34.052 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Barsinghausen | 03241002 | 33.941 | qualifiziert | tabelle | frei |  | fertig | [Quelle](https://www.hannover.de/content/download/644658/file/Mietspiegel_Barsinghausen_2025.pdf) |
| Vechta | 03460009 | 33.768 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Achim | 03361001 | 32.913 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.achim.de/portal/seiten/wohnungsmarkt-902001994-20601.html) |
| Uelzen | 03360025 | 32.703 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Nienburg (Weser) | 03256022 | 32.644 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Ganderkesee | 03458005 | 31.564 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.ganderkesee.de/buergerservice/dienstleistungen/mietspiegel-900002720-25270.html?myMedium=1) |
| Geestland | 03352062 | 31.182 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.hwg-cuxhaven.de/wp/wp-content/uploads/2026/02/Mietspiegel-Cuxhaven-u-Landkreis-Hochformat-ab-2026.pdf) |
| Georgsmarienhütte | 03459019 | 31.074 | keiner | unbekannt |  | nächste 2027 | kein Mietspiegel | [Quelle](https://www.georgsmarienhuette.de/portal/seiten/mietspiegel-914001070-22600.html) |
| Burgdorf | 03241003 | 31.051 | qualifiziert | tabelle | frei |  | fertig | [Quelle](https://www.hannover.de/content/download/528889/file/Mietspiegel_Burgdorf_2025.pdf) |
| Weyhe | 03251047 | 31.004 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.weyhe.de/portal/seiten/weyhe-als-kommune-mit-angespanntem-wohnungsmarkt-900000429-21850.html) |
| Walsrode | 03358024 | 30.942 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Wedemark | 03241019 | 29.803 | qualifiziert | tabelle | frei |  | fertig | [Quelle](https://www.hannover.de/content/download/542201/file/Mietspiegel_Wedemark_2025.pdf) |
| Osterholz-Scharmbeck | 03356007 | 29.757 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.gag.niedersachsen.de/download/210963) |
| Bad Zwischenahn | 03451002 | 29.613 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Einbeck | 03155013 | 29.472 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.einbeck.de/buergerservice/dienstleistungen/mietpreisspiegel-900001169-30110.html?myMedium=1) |
| Springe | 03241017 | 28.669 | qualifiziert | tabelle | frei |  | fertig | [Quelle](https://www.hannover.de/content/download/651035/file/Mietspiegel_Springe_2025.pdf) |
| Lohne (Oldenburg) | 03460006 | 28.114 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Bramsche | 03459014 | 27.864 | einfach | tabelle | frei |  | OFFEN | [Quelle](https://www.bramsche.de/bauen-wirtschaft/bauen-wohnen/mietpreisspiegel/) |
| Verden (Aller) | 03361012 | 27.273 | einfach | unbekannt | auf_anfrage |  | ohne Datei: Verbands-Mietspiegel, nicht genutzt (Regel 07.12.2026: nur wenn Stadt oder Landkreis ihn v | [Quelle](https://www.gag.niedersachsen.de/download/210964) |
| Northeim | 03155011 | 27.174 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Nordenham | 03461007 | 25.759 | einfach | tabelle | frei |  | fertig | [Quelle](https://wesermarsch.de/wp-content/uploads/2024/07/Einfacher-Mietspiegel-2024.pdf) |
| Rinteln | 03257031 | 25.382 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Syke | 03251041 | 25.301 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Helmstedt | 03154028 | 25.048 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Norden | 03452019 | 24.978 | einfach | tabelle | frei |  | ohne Datei: keine Wertedatei: Baujahr und Wohnfläche sind Stützpunkte ohne Klassengrenzen wie Aurich u | [Quelle](https://www.norden.de/loadDocument.phtml?FID=3170.3723.1&Ext=PDF) |
| Varel | 03455026 | 24.635 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Haren (Ems) | 03454018 | 24.175 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Isernhagen | 03241008 | 24.074 | qualifiziert | tabelle | frei |  | fertig | [Quelle](https://www.hannover.de/content/download/541292/file/Mietspiegel_Isernhagen_2025.pdf) |
| Westerstede | 03451007 | 23.956 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Ronnenberg | 03241014 | 23.814 | qualifiziert | tabelle | frei |  | fertig | [Quelle](https://www.hannover.de/content/download/644662/file/Mietspiegel_Ronnenberg_2025.pdf) |
| Hann. Münden | 03152016 | 23.711 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Neu Wulmstorf | 03353026 | 23.552 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Sehnde | 03241016 | 23.431 | qualifiziert | tabelle | frei |  | fertig | [Quelle](https://www.hannover.de/content/download/528892/file/Mietspiegel_Sehnde_2025.pdf) |
| Hann. Münden | 03159017 | 23.367 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Moormerland | 03457014 | 23.357 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Walsrode | 03358022 | 23.262 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Rotenburg (Wümme) | 03357039 | 23.211 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.gag.niedersachsen.de/download/210963) |
| Helmstedt | 03154010 | 23.129 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Rastede | 03451005 | 22.936 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Friesoythe | 03453007 | 22.806 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Wallenhorst | 03459033 | 22.591 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.hausundgrund.de/verein/osnabrueck/sites/default/files/downloads/mietspiegel-wallenhorst-2025-2026.pdf) |
| Stadthagen | 03257035 | 22.556 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Soltau | 03358021 | 22.522 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Edewecht | 03451004 | 22.389 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Osterode am Harz | 03156011 | 22.130 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Ilsede | 03157009 | 21.525 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Osterode am Harz | 03159026 | 21.474 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Wildeshausen | 03458014 | 21.347 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Westoverledingen | 03457022 | 21.119 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Schortens | 03455015 | 21.001 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Duderstadt | 03152007 | 20.702 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Burgwedel | 03241004 | 20.379 | qualifiziert | tabelle | frei |  | fertig | [Quelle](https://www.hannover.de/content/download/542198/file/Mietspiegel_Burgwedel_2025.pdf) |
| Duderstadt | 03159010 | 20.173 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Lilienthal | 03356005 | 20.148 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.gag.niedersachsen.de/download/210963) |
| Uetze | 03241018 | 20.064 | qualifiziert | tabelle | frei |  | fertig | [Quelle](https://www.hannover.de/content/download/644663/file/Mietspiegel_Uetze_2025.pdf) |
| Hemmingen | 03241007 | 18.932 | qualifiziert | tabelle | frei |  | fertig | [Quelle](https://www.hannover.de/content/download/533041/file/Mietspiegel_Hemmingen_2025.pdf) |
| Gehrden | 03241006 | 15.301 | qualifiziert | tabelle | frei |  | fertig | [Quelle](https://www.hannover.de/content/download/544628/file/Mietspiegel_Gehrden_2025.pdf) |
| Pattensen | 03241013 | 14.666 | qualifiziert | tabelle | frei |  | fertig | [Quelle](https://www.hannover.de/content/download/528891/file/Mietspiegel_Pattensen_2025.pdf) |
| Wennigsen (Deister) | 03241020 | 14.251 | qualifiziert | tabelle | frei |  | fertig | [Quelle](https://www.hannover.de/content/download/528887/file/Mietspiegel_Wennigsen_2025.pdf) |
| Otterndorf | 03352046 | 7.515 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.hwg-cuxhaven.de/wp/wp-content/uploads/2026/02/Mietspiegel-Cuxhaven-u-Landkreis-Hochformat-ab-2026.pdf) |

### Bremen · 2 Gemeinden · fertig 1, verboten 1

| Gemeinde | AGS | Einwohner | Art | Form | Zugang | gültig bis | Status | Link |
|---|---|---:|---|---|---|---|---|---|
| Bremen | 04011000 | 586.271 | qualifiziert | regression | frei | 2027-12-31 | fertig | [Quelle](https://www.bab-bremen.de/sixcms/media.php/49/Broschuere_Mietspiegel_2026_Web.pdf) |
| Bremerhaven | 04012000 | 118.610 | einfach | tabelle | frei |  | verboten (Speicherverbot) | [Quelle](https://ivd.net/wp-content/uploads/2025/04/Mietspiegel-2025-2026.pdf) |

### Mecklenburg-Vorpommern · 6 Gemeinden · fertig 3, verboten 3

| Gemeinde | AGS | Einwohner | Art | Form | Zugang | gültig bis | Status | Link |
|---|---|---:|---|---|---|---|---|---|
| Rostock | 13003000 | 205.307 | qualifiziert | regression | frei | 2028-04-30 | fertig | [Quelle](https://rathaus.rostock.de/de/wirtschaft_verkehr/wohnen/mietspiegel/249767) |
| Schwerin | 13004000 | 98.308 | qualifiziert | tabelle | frei |  | fertig | [Quelle](https://web.archive.org/web/20260903061759/https://www.schwerin.de/export/sites/default/.galleries/Dokumente/Planen-Bauen/Grundstuecksmarkt/Mietspiegel-2026-2027.pdf) |
| Neubrandenburg | 13071107 | 60.344 | qualifiziert | tabelle | frei | 2027-06-30 | fertig | [Quelle](https://www.neubrandenburg.de/media/custom/3330_7534_1.PDF?1751262492) |
| Greifswald | 13075039 | 56.092 | qualifiziert | regression | frei | 2028-02-29 | verboten (Speicherverbot) | [Quelle](https://www.greifswald.de/de/.galleries/dokumente/Pressestelle-Dokumente/2026-04-14-BV-V_08_0261-Mietspiegelbroschuere-Greifswald-2026.pdf) |
| Stralsund | 13073088 | 54.094 | qualifiziert | tabelle | frei | 2027-12-31 | verboten (Speicherverbot) | [Quelle](https://service.stralsund.de/dienstleistungen/-/egov-bis-detail/dienstleistung/23498/show) |
| Wismar | 13074087 | 43.329 | qualifiziert | regression | frei | 2027-12-31 | verboten (Speicherverbot) | [Quelle](https://www.wismar.de/PDF/Mietspiegel_2026_2027.PDF?ObjSvrID=4176&ObjID=474&ObjLa=1&Ext=PDF&WTR=1&_ts=1765369849) |

## Region West (NW) · verboten 21, fertig 155, gesperrt 32, offen 7, kein 12, ohne_datei 17, nicht_frei 2, unklar 17

### Nordrhein-Westfalen · 263 Gemeinden · verboten 21, fertig 155, gesperrt 32, offen 7, kein 12, ohne_datei 17, nicht_frei 2, unklar 17

| Gemeinde | AGS | Einwohner | Art | Form | Zugang | gültig bis | Status | Link |
|---|---|---:|---|---|---|---|---|---|
| Köln | 05315000 | 1.024.621 | einfach | tabelle | frei gedruckt 4,00 € zzgl. Porto beim Mieterverein Köln |  | verboten (Speicherverbot) | [Quelle](https://www.rheinische-immobilienboerse.de/upload/Koeln_2025_1621.pdf) |
| Düsseldorf | 05111000 | 618.685 | einfach | tabelle | frei |  | verboten (Speicherverbot) | [Quelle](https://hausundgrundddf.de/wp-content/uploads/2026/08/Mietspiegel-Duesseldorf-08-2026_web_s.pdf) |
| Dortmund | 05913000 | 603.462 | qualifiziert | tabelle | frei | 2026-12-31 | fertig | [Quelle](https://www.dortmund.de/themen/wohnen/mietspiegel/) |
| Essen | 05113000 | 574.682 | qualifiziert | tabelle | frei | 2028-07-31 | verboten (Speicherverbot) | [Quelle](https://service.essen.de/detail/-/vr-bis-detail/dokument/7025891/download) |
| Duisburg | 05112000 | 502.270 | qualifiziert | tabelle | frei |  | verboten (Speicherverbot) | [Quelle](https://duisburg.de/microsites/wohnen-in-duisburg/wohnungsmarkt-in-zahlen/mietspiegel.php) |
| Bochum | 05911000 | 358.676 | qualifiziert | tabelle | frei | 2027-03-31 | fertig | [Quelle](https://www.bochum.de/C125830C0042AB74/vwContentByKey/W2DF7CV7419BOCMDE/$FILE/Mietspiegel_Bochum_2025_27.pdf) |
| Wuppertal | 05124000 | 358.193 | qualifiziert | tabelle | frei | 2028-11-30 | fertig | [Quelle](https://ris.wuppertal.de/getfile.asp?id=371638&type=do) |
| Bielefeld | 05711000 | 331.605 | qualifiziert | regression | frei | 2028-06-30 | fertig | [Quelle](https://www.bielefeld.de/mietspiegel) |
| Bonn | 05314000 | 323.336 | qualifiziert | regression | frei |  | fertig | [Quelle](https://bonn.de/themen-entdecken/soziales-gesellschaft/mietspiegel.php) |
| Münster | 05515000 | 308.258 | qualifiziert | regression | frei |  | verboten (Speicherverbot) | [Quelle](https://www.stadt-muenster.de/fileadmin/user_upload/stadt-muenster/64_wohnungsamt/pdf/Wohnraumfoerderung/Mietspiegel/2025/Mietspiegel_2025_WEB.pdf) |
| Gelsenkirchen | 05513000 | 267.930 | einfach | tabelle | frei | 2027-12-31 | fertig | [Quelle](https://www.gelsenkirchen.de/de/infrastruktur/bauen_und_wohnen/wohnungssuche/mietspiegel.aspx) |
| Mönchengladbach | 05116000 | 267.213 | einfach | regression | frei | nächste 2028 | fertig | [Quelle](https://www.moenchengladbach.de/fileadmin/user_upload/FB62/Mietspiegel/Mietspiegel_2026_Download.pdf) |
| Aachen | 05334002 | 262.670 | qualifiziert | regression | frei |  | fertig | [Quelle](https://serviceportal.aachen.de/suche/-/vr-bis-detail/dienstleistung/3218/show) |
| Krefeld | 05114000 | 231.406 | einfach | tabelle | frei | nächste 2027-08-01 | fertig | [Quelle](https://www.krefeld.de/fb62) |
| Oberhausen | 05119000 | 213.646 | qualifiziert | tabelle | frei |  | fertig | [Quelle](https://www.oberhausen.de/de/index/rathaus/verwaltung/stadtplanung-bauen-mobilitat-umwelt/geoinformation-und-kataster/grundstueckswertermittlung/grundstueckswertermittlung_material/mietspiegel_2025.pdf) |
| Hagen | 05914000 | 190.384 | qualifiziert | regression | frei 10,00 € gedruckt | 2027-09-30 | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://www.hagen.de/dateien/aus-dem-rathaus/fachbereiche-und-aemter/a-z/fachbereich-geoinformation-und-liegenschaftskataster/mietspiegel-2025-hagen.pdf) |
| Hamm | 05915000 | 179.968 | qualifiziert | regression | frei | nächste 2027 | fertig | [Quelle](https://www.hamm.de/fileadmin/user_upload/Medienarchiv_neu/Dokumente/Vermessungs-und-Katasteramt/Mietspiegel_2025_Hamm.pdf) |
| Mülheim an der Ruhr | 05117000 | 173.050 | qualifiziert | tabelle | frei | 2027-12-31 | fertig | [Quelle](https://cms.muelheim-ruhr.de/sites/default/files/2026-01/Mietspiegel-2026_.pdf) |
| Leverkusen | 05316000 | 168.581 | qualifiziert | tabelle | frei | 2027-11-30 | verboten (Speicherverbot) | [Quelle](https://www.leverkusen.de/stadt-entwickeln/planen-bauen/dokumente-planen-und-bauen/Mietspiegel-Leverkusen-2025-Broschuere_Fortschreibung.pdf) |
| Solingen | 05122000 | 165.626 | einfach | tabelle | frei |  | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://www.mieterbundrbl.de/wp-content/uploads/2025/01/Mietspiegel_2025.pdf) |
| Paderborn | 05774032 | 156.378 | qualifiziert | tabelle | frei |  | fertig | [Quelle](https://www.paderborn.de/wohnen-soziales/bauen-wohnen/mietspiegel.php.media/297832/Mietspiegel_25_Web.pdf) |
| Herne | 05916000 | 155.851 | qualifiziert | tabelle | frei | 2026-12-31 | fertig | [Quelle](https://herne.de/PDF/mietspiegel/mietspiegel.pdf) |
| Neuss | 05162024 | 154.317 | einfach | tabelle | frei |  | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://www.mieterverein-duesseldorf.de/fileadmin/user_upload/redaktion/duesseldorf-2025/Downloads/Mietspiegel/Mietspiegel_Neuss_2026.pdf) |
| Bottrop | 05512000 | 118.535 | einfach | punkte | frei | nächste 2027-01-01 | fertig | [Quelle](https://www.bottrop.de/downloads/wohnen/Mietspiegel-2025.pdf) |
| Recklinghausen | 05562032 | 115.344 | einfach | tabelle | frei gedruckt kostenlos im Bürgerbüro | 2027-12-31 | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://bso.gkd-re.de/bsointer320/redirect?mandant=320&netz=4&typ=2&id=11906) |
| Remscheid | 05120000 | 113.828 | qualifiziert | unbekannt | frei |  | verboten (Speicherverbot) | [Quelle](https://www.remscheid.de/vv/produkte/2.50/146380100000023192.php.media/46313/MSP-Stadt-Remscheid-2024-Broschuere.pdf) |
| Bergisch Gladbach | 05378004 | 111.361 | einfach | tabelle | frei Schutzgebühr 4,00 € für das gedruckte Exemplar; PDF frei abrufbar |  | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://www.rheinische-immobilienboerse.de/upload/2026_Mietspiegel_1661.pdf) |
| Siegen | 05970040 | 102.685 | einfach | punkte | frei |  | fertig | [Quelle](https://www.mieterbund-siegerland.de/images/download/mietspiegel/Mietspiegel_Altkreis_Siegen_2026.pdf) |
| Moers | 05170024 | 101.503 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.hausundgrund-moers.de/fileadmin/moers/media/downloads/Mietspiegel_Moers_2025_download.pdf) |
| Gütersloh | 05754008 | 100.479 | qualifiziert | tabelle | frei | nächste 2028 | fertig | [Quelle](https://www.guetersloh.de/de/rathaus/fachbereiche-und-einrichtungen/bauverwaltungsservice/mietspiegel.php) |
| Düren | 05358008 | 94.568 | qualifiziert | regression | frei | 2026-12-31 | fertig | [Quelle](https://www.dueren.de/leben-wohnen/bauen-wohnen/wohnen/mietspiegel) |
| Iserlohn | 05962024 | 91.811 | einfach | tabelle | frei |  | fertig | [Quelle](https://haus-und-grund-westfalen.de/sites/default/files/ckffiles/mietspiegel_hsk_mk.pdf) |
| Witten | 05954036 | 91.808 | qualifiziert | tabelle | frei | nächste 2027-07-01 | fertig | [Quelle](https://www.witten.de/medien/dokumente/mietspiegel_2025.pdf) |
| Ratingen | 05158028 | 89.368 | einfach | tabelle | frei |  | verboten (Speicherverbot) | [Quelle](https://www.mieterverein-duesseldorf.de/fileadmin/user_upload/redaktion/duesseldorf/Mietspiegel/Mietspiegel-Ratingen-08-2026.pdf) |
| Marl | 05562024 | 86.766 | einfach | tabelle | frei | 2028-03-31 | fertig | [Quelle](https://www.marl.de/fileadmin/user_upload/Dokumente/Amt_61/Mietspiegel_2026.pdf) |
| Lünen | 05978024 | 86.163 | qualifiziert | tabelle | frei |  | fertig | [Quelle](https://www.luenen.de/de-wAssets/docs/PDFs/antraege_wohnen/Mietspiegel-Luenen-2026-Broschuere.pdf) |
| Minden | 05770024 | 84.013 | qualifiziert | tabelle | frei | 2028-04-30 | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://www.minden.de/wirtschaft-mobilitaet-wohnen/wohnen-bauen/mietspiegel/) |
| Velbert | 05158032 | 82.463 | einfach | tabelle | frei gedruckt beim Mieterverein, Schutzgebühr 3,00 € (Angabe evtl. veraltet) |  | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://serviceportal.velbert.de/detail/-/vr-bis-detail/dokument/570630/download) |
| Viersen | 05166032 | 78.373 | einfach | tabelle | frei PDF frei; gedruckt 1,50 € Abholung, 3,00 € Versand |  | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://www.viersen.de/system/files/2025-01/Mietspiegel_2025_gueltig%20ab%2001.01.2025.pdf) |
| Rheine | 05566076 | 77.209 | qualifiziert | regression | frei gedruckt kostenlos (Rathausinformation, Geschäftsstelle Gutachterausschuss) | 2028-06-30 | fertig | [Quelle](https://www.rheine.de/rathaus-service/verwaltung/bw_/Mietspiegel/index.html?detID=2321) |
| Troisdorf | 05382068 | 75.901 | qualifiziert | regression | frei |  | fertig | [Quelle](https://www.troisdorf.de/de/rathaus-service/buergerservice/wohnungsamt/mietspiegel/) |
| Gladbeck | 05562014 | 75.499 | qualifiziert | tabelle | frei |  | verboten (Speicherverbot) | [Quelle](https://www.gladbeck.de/Leben_Wohnen/Bauen_Wohnen/Mietspiegel.asp) |
| Dorsten | 05562012 | 75.277 | einfach | tabelle | frei |  | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://www.dorsten.de/_Resources/Persistent/a/e/7/8/ae78abd0ae4e1507b519961960184be7e6e454e3/Dorsten_Mietspiegel_2025_150725.pdf) |
| Arnsberg | 05958004 | 74.879 | qualifiziert | tabelle | frei | nächste 2027 | verboten (Speicherverbot) | [Quelle](https://www.arnsberg.de/wohnen-leben/planen-bauen/stadtplanung/wohnflaechenentwicklung/mietspiegel) |
| Detmold | 05766020 | 74.278 | qualifiziert | regression | frei |  | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://serviceportal-detmold.de/detail/-/vr-bis-detail/dienstleistung/11822/show) |
| Castrop-Rauxel | 05562004 | 73.282 | einfach | regression | frei | nächste 2026 | verboten (Speicherverbot) | [Quelle](https://www.castrop-rauxel.de/sites/default/files/2025-04/Mietspiegel%20und%20Dokumentation%202025.pdf) |
| Bocholt | 05554008 | 73.257 | qualifiziert | tabelle | frei | 2027-12-31 | fertig | [Quelle](https://www.bocholt.de/mietspiegel) |
| Lüdenscheid | 05962032 | 71.212 | einfach | tabelle | frei |  | fertig | [Quelle](https://haus-und-grund-westfalen.de/sites/default/files/ckffiles/mietspiegel_hsk_mk.pdf) |
| Lippstadt | 05974028 | 68.739 | einfach | tabelle | frei gedruckt in der Bürgerberatung erhältlich |  | fertig | [Quelle](https://www.lippstadt.de/fileadmin/user_upload/Mietspiegel_2025.pdf) |
| Herford | 05758012 | 67.503 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.herford.de/mietspiegel) |
| Dinslaken | 05170008 | 66.993 | einfach | tabelle | frei | 2027-12-31 | fertig | [Quelle](https://www.dinslaken.de/system/files/2025-12/Mietspiegel%202026-2027.pdf) |
| Kerpen | 05362032 | 66.585 | einfach | tabelle | frei |  | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://www.rheinische-immobilienboerse.de/upload/2026_Kerpen_1751.pdf) |
| Grevenbroich | 05162008 | 65.983 | einfach | tabelle | frei |  | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://hausundgrund-grevenbroich.de/wp-content/uploads/2023/12/Mietspiegel-2024.pdf) |
| Dormagen | 05162004 | 63.799 | einfach | tabelle | frei |  | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://www.hausundgrundneuss.de/fileadmin/neuss/media/pdfs/Mietspiegel_Dormagen_2023.pdf) |
| Hürth | 05362028 | 62.160 | einfach | tabelle | frei |  | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://web.rheinische-immobilienboerse.de/upload/Huerth_2026_1736.pdf) |
| Bergheim | 05362008 | 61.611 | einfach | tabelle | frei |  | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://web.rheinische-immobilienboerse.de/upload/Bergheim_2026_1721.pdf) |
| Herten | 05562020 | 60.941 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.herten.de/fileadmin/user_upload/citkoBuerger/Sozialamt/Mietspiegel_2025_2027.pdf) |
| Wesel | 05170048 | 60.785 | einfach | regression | frei |  | verboten (Speicherverbot) | [Quelle](https://www.wesel.de/system/files/2025-02/Mietspiegel%20Wesel%202025.pdf) |
| Euskirchen | 05366016 | 60.021 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.euskirchen.de/fileadmin/user_upload/PDF/service/Mietspiegel_2026.pdf) |
| Langenfeld (Rheinland) | 05158020 | 59.975 | qualifiziert | tabelle | frei |  | fertig | [Quelle](https://service.langenfeld.de/detail/-/vr-bis-detail/dienstleistung/768900/show) |
| Unna | 05978036 | 58.333 | qualifiziert | tabelle | frei | 2027-12-31 | fertig | [Quelle](https://www.gars.nrw/images/user/GA_Kreis_Unna/Mietspiegel/Mietspiegel_2026_Unna.pdf) |
| Stolberg (Rhld.) | 05334032 | 57.684 | einfach | tabelle | frei | 2027-12-31 | fertig | [Quelle](https://www.stolberg.de/Mietspiegel-2026.pdf) |
| Eschweiler | 05334012 | 57.534 | einfach | tabelle | frei | 2027-12-31 | fertig | [Quelle](https://service.eschweiler.de/detail/-/vr-bis-detail/dokument/1735704/download) |
| Meerbusch | 05162022 | 57.078 | einfach | tabelle | frei |  | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://hausundgrundddf.de/wp-content/uploads/2025/06/MS-Meerbusch-07-2025-s.pdf) |
| Sankt Augustin | 05382056 | 56.521 | qualifiziert | regression | frei | 2027-12-31 | fertig | [Quelle](https://www.sankt-augustin.de/fortschreibung-des-qualifizierten-mietspiegels-liegt-vor/) |
| Pulheim | 05362036 | 56.150 | einfach | tabelle | frei | nächste 2026 | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://www.rheinische-immobilienboerse.de/upload/2026_Pulheim_1761.pdf) |
| Hilden | 05158016 | 55.157 | einfach | regression | frei | 2027-12-31 | verboten (Speicherverbot) | [Quelle](https://www.hilden.de/de/stadt-rathaus/buergerservice/wichtige-anlaufstellen/mietspiegel/einfacher-mietspiegel-stadt-hilden-2026.pdf?cid=h2j) |
| Bad Salzuflen | 05766008 | 53.958 | qualifiziert | tabelle | frei |  | verboten (Speicherverbot) | [Quelle](https://www.stadt-bad-salzuflen.de/wirtschaft-und-mobilitaet/wirtschaftsstandort/online-mietspiegelrechner) |
| Hattingen | 05954016 | 53.044 | qualifiziert | tabelle | frei | nächste 2027-06-01 | fertig | [Quelle](https://www.hattingen.de/stadt_hattingen/Rathaus/Fachbereiche/Soziales%20und%20Wohnen/Mietspiegel/mietspiegel_hattingen_2025.pdf) |
| Kleve | 05154036 | 53.028 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.kleve.de/system/files/2025-08/Mietspiegel%20Stadt%20Kleve%202025.pdf) |
| Ahlen | 05570004 | 52.666 | qualifiziert | tabelle | frei |  | fertig | [Quelle](https://serviceportal.ahlen.de/detail/-/vr-bis-detail/dienstleistung/111940/show) |
| Frechen | 05362024 | 52.309 | einfach | tabelle | frei |  | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://www.rheinische-immobilienboerse.de/upload/2026_Frechen_1771.pdf) |
| Menden (Sauerland) | 05962040 | 52.255 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.menden.de/fileadmin/user_upload/Leben_in_Menden/Mietspiegel/mietspiegel_hsk_mk_01.04.2026.pdf) |
| Ibbenbüren | 05566028 | 51.803 | qualifiziert | regression | frei |  | fertig | [Quelle](https://www.ibbenbueren.de/media/custom/3030_9012_1.PDF) |
| Gummersbach | 05374012 | 51.290 | einfach | online_rechner | online_rechner | nächste 2027-10-01 | OFFEN (nur Online-Rechner, Dokumentation suchen) | [Quelle](https://rio.obk.de/omix/omix.php) |
| Bad Oeynhausen | 05770004 | 50.620 | einfach | unbekannt | frei |  | fertig | [Quelle](https://www.badoeynhausen.de/rathaus-service-politik/stadtverwaltung/was-erledige-ich-wo/dienstleistungen-a-z/mietspiegel) |
| Gronau (Westf.) | 05554020 | 50.547 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.gronau.de/rathaus/news/2026/news-oktober-2026/mietspiegel-befragung-von-gronauer-vermietenden-beginnt/) |
| Willich | 05166036 | 49.374 | einfach | tabelle | frei |  | ohne Datei: Raster nur lokal (Kalibrierung und Einzelwert M8), Gruppe c, Runde 5: Gemeinde-Mietspiegel | [Quelle](https://www.stadt-willich.de/system/files/2025-02/Mietspiegel%202025_0.pdf) |
| Bergkamen | 05978004 | 49.143 | qualifiziert | tabelle | frei | 2027-12-31 | fertig | [Quelle](https://www.gars.nrw/images/user/GA_Kreis_Unna/Mietspiegel/Mietspiegel_2026_Bergkamen.pdf) |
| Alsdorf | 05334004 | 48.893 | einfach | tabelle | frei | 2027-12-31 | fertig | [Quelle](https://buergerportal.alsdorf.de/detail/-/vr-bis-detail/dokument/24243/download) |
| Erftstadt | 05362020 | 48.772 | einfach | tabelle | frei |  | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://www.rheinische-immobilienboerse.de/upload/2026_Erftstadt_1752.pdf) |
| Herzogenrath | 05334016 | 48.666 | einfach | unbekannt | auf_anfrage | 2025-09-30 | nicht frei (auf_anfrage) | [Quelle](https://www.herzogenrath.de/aktuelles/2023/oktober/neuausgabe-des-mietspiegels-fuer-die-stadt-herzogenrath/) |
| Hennef (Sieg) | 05382020 | 48.188 | qualifiziert | regression | frei | 2027-06-30 | verboten (Speicherverbot) | [Quelle](https://www.hausundgrund.de/verein/bonn-rhein-sieg/sites/default/files/downloads/hennef2025mietspiegelv9web.pdf) |
| Rheda-Wiedenbrück | 05754028 | 48.030 | qualifiziert | tabelle | frei | nächste 2028 | fertig | [Quelle](https://www.borgholzhausen.de/soziales-bildung-sport/soziale-angelegenheiten/wohnen/mietspiegel/mietspiegeldokumentation-2026.pdf?cid=3d7) |
| Dülmen | 05558016 | 47.989 | qualifiziert | tabelle | frei | 2028-11-30 | fertig | [Quelle](https://www.kreis-coesfeld.de/media/GAA/Downloads/Mietspiegel/Duelmen_2026.pdf) |
| Bornheim | 05382012 | 47.890 | unklar | unbekannt |  |  | unklar, erst Art klären | [Quelle](https://www.bornheim.de/suche?q=mietspiegel) |
| Soest | 05974040 | 47.752 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.soest.de/fileadmin/user_upload/Dokumente/Familie_und_Soziales/Mietspiegel_2026.pdf) |
| Bünde | 05758004 | 46.365 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.buende.de/PDF/Mietspiegel_ab_01_11_2025.PDF?ObjSvrID=608&ObjID=3461&ObjLa=1&Ext=PDF&WTR=1&_ts=1762332181) |
| Schwerte | 05978028 | 45.821 | einfach | tabelle | frei |  | fertig | [Quelle](https://haus-und-grund-westfalen.de/sites/default/files/ckffiles/mietspiegel_hsk_mk.pdf) |
| Brühl | 05362012 | 45.555 | einfach | tabelle | frei |  | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://www.rheinische-immobilienboerse.de/upload/Bru_hl_2026_1734.pdf) |
| Erkelenz | 05370004 | 45.239 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.erkelenz.de/leben-in-erkelenz/wohnen-und-eigenheim/mietspiegel-2024.pdf?cid=my4) |
| Monheim am Rhein | 05158026 | 43.716 | einfach | unbekannt | kostenpflichtig Schutzgebühr bei den Vereinen (Höhe nicht genannt) |  | ohne Datei: Verbands-Mietspiegel, nicht genutzt (Regel 07.12.2026: Verbands-Mietspiegel nur, wenn die  | [Quelle](https://e-pflicht.ulb.hhu.de/download/pdf/428301) |
| Erkrath | 05158004 | 43.555 | einfach | unbekannt | kostenpflichtig Schutzgebühr bei den Vereinen (Höhe nicht genannt) |  | ohne Datei: Verbands-Mietspiegel, nicht genutzt (Regel 07.12.2026: Verbands-Mietspiegel nur, wenn die  | [Quelle](https://e-pflicht.ulb.hhu.de/download/pdf/428301) |
| Kaarst | 05162016 | 43.295 | einfach | tabelle | frei Schutzgebühr 3,00 € für das gedruckte Exemplar; PDF frei abrufbar |  | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://www.hausundgrundneuss.de/fileadmin/neuss/media/pdfs/Mietspiegel_Kaarst_2023.pdf) |
| Borken | 05554012 | 43.170 | keiner | unbekannt |  |  | kein Mietspiegel |  |
| Heinsberg (Rhld.) | 05370016 | 43.116 | einfach | tabelle | frei |  | fertig | [Quelle](https://service.heinsberg.de/detail/-/vr-bis-detail/dienstleistung/7133/show) |
| Kamen | 05978020 | 42.319 | qualifiziert | tabelle | frei | 2027-12-31 | fertig | [Quelle](https://www.gars.nrw/images/user/GA_Kreis_Unna/Mietspiegel/Mietspiegel_2026_Kamen.pdf) |
| Siegburg | 05382060 | 42.204 | qualifiziert | unbekannt | frei | 2026-12-31 | OFFEN | [Quelle](https://siegburg.de/buergerservice-views/leistungen/NRW:entry:41989-VLR/mietspiegel/) |
| Nettetal | 05166016 | 41.711 | einfach | tabelle | frei |  | ohne Datei: Raster nur lokal (Kalibrierung und Einzelwert M8), Gruppe c, Runde 5: Gemeinde-Mietspiegel | [Quelle](https://www.nettetal.de/system/files/2026-11/mietspiegel_2025.pdf) |
| Hückelhoven | 05370020 | 41.148 | einfach | tabelle | frei | 2027-12-31 | fertig | [Quelle](https://www.hueckelhoven.de/dienstleistungen/mietspiegel/) |
| Löhne | 05758024 | 40.826 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.loehne.de/mietspiegel) |
| Königswinter | 05382024 | 40.458 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Würselen | 05334036 | 40.249 | einfach | tabelle | frei | 2028-01-31 | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://serviceportal.wuerselen.de/detail/-/vr-bis-detail/dokument/435677/download?_19_WAR_vrportlet_priv_r_p_action=vr-bis-detail-dienstleistung-show) |
| Ahaus | 05554004 | 40.183 | einfach | tabelle | frei |  | OFFEN | [Quelle](https://epflicht.ulb.uni-muenster.de/download/pdf/567359) |
| Lemgo | 05766044 | 39.959 | einfach | tabelle | frei |  | fertig | [Quelle](https://mieterbund-owl.de/wp-content/uploads/2025/10/Mietspiegel-Lemgo-2025.pdf) |
| Mettmann | 05158024 | 39.595 | einfach | unbekannt | kostenpflichtig Schutzgebühr bei den Vereinen (Höhe nicht genannt) |  | ohne Datei: Verbands-Mietspiegel, nicht genutzt (Regel 07.12.2026: Verbands-Mietspiegel nur, wenn die  | [Quelle](https://e-pflicht.ulb.hhu.de/download/pdf/428301) |
| Niederkassel | 05382044 | 38.357 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Coesfeld | 05558012 | 38.237 | qualifiziert | tabelle | frei | 2028-11-30 | fertig | [Quelle](https://www.kreis-coesfeld.de/media/GAA/Downloads/Mietspiegel/Coesfeld_2026.pdf) |
| Kamp-Lintfort | 05170020 | 38.217 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.hausundgrund-moers.de/fileadmin/moers/media/downloads/Mietspiegel_Kamp-Lintfort_2025_download.pdf) |
| Wesseling | 05362040 | 38.106 | einfach | tabelle | frei |  | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://www.rheinische-immobilienboerse.de/upload/2026_Wesseling_1772.pdf) |
| Greven | 05566012 | 38.080 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Haltern am See | 05562016 | 38.029 | einfach | tabelle | frei | 2026-10-31 | fertig | [Quelle](https://bso.gkd-re.de/bsointer160/redirect?mandant=160&netz=4&typ=2&id=5889) |
| Warendorf | 05570052 | 37.703 | qualifiziert | tabelle | frei | 2028-03-31 | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://www.warendorf.de/de/stadt/stadtverwaltung/satzungen-verordnungen/alphabetische-uebersicht/5-03-qualifizierter-mietspiegel-2026-31.03.2026.pdf?cid=i0g) |
| Beckum | 05570008 | 37.110 | einfach | tabelle | frei |  | ohne Datei: Raster nur lokal (Kalibrierung und Einzelwert M8), Gruppe c, Runde 5: Gemeinde-Mietspiegel | [Quelle](https://serviceportal.beckum.de/detail/-/vr-bis-detail/dokument/705903/download) |
| Porta Westfalica | 05770032 | 36.521 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.portawestfalica.de/rathaus/verwaltung/bauordnung-untere-denkmalbehoerde/links/mietspiegel-gueltig-ab-20230601.pdf?cid=dg1) |
| Emsdetten | 05566008 | 36.159 | qualifiziert | regression | frei |  | fertig | [Quelle](https://www.emsdetten.de/pdfs/bauen-wohnen-umwelt-verkehr/wohnen/fortschreibung-mietspiegel-emsdetten-2026.pdf?cid=1xod) |
| Voerde (Niederrhein) | 05170044 | 35.529 | einfach | tabelle | frei | 2027-12-31 | fertig | [Quelle](https://www.voerde.de/system/files/2026-01/Mietspiegel_2026-2027.pdf) |
| Jülich | 05358024 | 35.146 | einfach | tabelle | frei |  | ohne Datei: Raster lokal (Gruppe c: Stadt mit Mieterverein und Haus & Grund, Rechtevorbehalt), nicht i | [Quelle](https://www.juelich.de/lw_resource/datapool/systemfiles/elements/files/25dd6428-fd7e-11ef-ac3c-deadb24d5328/live/document/Mietspiegel2025.pdf) |
| Hemer | 05962016 | 35.005 | einfach | tabelle | frei |  | fertig | [Quelle](https://haus-und-grund-westfalen.de/sites/default/files/ckffiles/mietspiegel_hsk_mk.pdf) |
| Datteln | 05562008 | 34.972 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.datteln.de/sites/default/files/2023-01/Mietspiegel_Stadt_Datteln.pdf) |
| Geldern | 05154012 | 34.953 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.geldern.de/system/files/2026-02/mietspiegel_1.pdf) |
| Goch | 05154016 | 34.907 | einfach | tabelle | frei |  | fertig | [Quelle](https://goch.de/system/files/2023-06/Mietspiegel%202023.pdf) |
| Steinfurt | 05566084 | 34.822 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.steinfurt.de/Buerger/Planen-Bauen-Wohnen/Mietspiegel-Mietwertrechner.htm) |
| Lage | 05766040 | 34.818 | qualifiziert | tabelle | frei |  | verboten (Speicherverbot) | [Quelle](https://mieterbund-owl.de/wp-content/uploads/2026/10/Mietspiegel_Lage-2026-.pdf) |
| Korschenbroich | 05162020 | 34.600 | einfach | tabelle | frei Schutzgebühr 3,00 € für das gedruckte Exemplar; PDF frei abrufbar |  | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://www.hausundgrundneuss.de/fileadmin/neuss/media/pdfs/Mietspiegel_Korschenbroich_2023.pdf) |
| Wermelskirchen | 05378032 | 34.254 | einfach | tabelle | frei PDF frei; gedruckt 3,50 € Schutzgebühr |  | verboten (Speicherverbot) | [Quelle](https://www.rheinische-immobilienboerse.de/upload/Wermelskirchen_2025_1651.pdf) |
| Kempen | 05166012 | 33.897 | einfach | tabelle | frei |  | ohne Datei: Raster nur lokal (Kalibrierung und Einzelwert M8), Gruppe c, Runde 5: Gemeinde-Mietspiegel | [Quelle](https://www.kempen.de/system/files/2025-01/Mietspiegel%202025.pdf) |
| Delbrück | 05774020 | 32.140 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Emmerich am Rhein | 05154008 | 31.736 | einfach | unbekannt | auf_anfrage |  | nicht frei (auf_anfrage) | [Quelle](https://www.emmerich.de/stadt-rathaus/serviceportal/dienstleistungen-a-z/mietspiegel) |
| Oer-Erkenschwick | 05562028 | 31.499 | einfach | tabelle | frei | 2027-12-31 | fertig | [Quelle](https://www.oer-erkenschwick.de/sites/default/files/2026-02/Mietspiegel%202026.pdf) |
| Rheinberg | 05170032 | 31.172 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.hausundgrund-moers.de/fileadmin/moers/media/downloads/Mietspiegel_Rheinberg_2025_download.pdf) |
| Kreuztal | 05970024 | 30.905 | einfach | punkte | frei |  | fertig | [Quelle](https://www.mieterbund-siegerland.de/images/download/mietspiegel/Mietspiegel_Altkreis_Siegen_2026.pdf) |
| Lohmar | 05382028 | 30.904 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.lohmar.de/buergerservice-aktuelles-verwaltung-und-rat/info-service/anliegen/mietspiegel/) |
| Werne | 05978040 | 30.202 | qualifiziert | tabelle | frei | 2027-12-31 | fertig | [Quelle](https://www.gars.nrw/images/user/GA_Kreis_Unna/Mietspiegel/Mietspiegel_2026_Werne.pdf) |
| Rietberg | 05754032 | 30.055 | qualifiziert | tabelle | frei | nächste 2028 | fertig | [Quelle](https://www.rietberg.de/fileadmin/user_upload/LEBEN_IN_RIETBERG/Bauen_Wohnen/Mietspiegel_Rietberg_2026.pdf) |
| Haan | 05158008 | 29.973 | einfach | unbekannt | kostenpflichtig Schutzgebühr bei den Vereinen (Höhe nicht genannt) |  | ohne Datei: Verbands-Mietspiegel, nicht genutzt (Regel 07.12.2026: Verbands-Mietspiegel nur, wenn die  | [Quelle](https://e-pflicht.ulb.hhu.de/download/pdf/428301) |
| Oelde | 05570028 | 29.961 | einfach | tabelle | frei | 2026-12-31 | fertig | [Quelle](https://oelde.de/de/leben-in-oelde/wohnen/mietspiegel/mietspiegel-fuer-webseite-2025-2027.pdf?cid=2qh7) |
| Gevelsberg | 05954012 | 29.932 | einfach | tabelle | frei |  | ohne Datei: Verbands-Mietspiegel, nicht genutzt (Regel 07.12.2026: Verbands-Mietspiegel nur, wenn die  | [Quelle](https://breckerfeld.de/images/pdf_60/Mietspiegel_Gevelsberg__Ennepetal_und_Breckerfeld.pdf) |
| Meschede | 05958032 | 29.615 | einfach | tabelle | frei |  | fertig | [Quelle](https://haus-und-grund-westfalen.de/sites/default/files/ckffiles/mietspiegel_hsk_mk.pdf) |
| Werl | 05974052 | 29.600 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.werl.de/fileadmin/user_upload/Formulare/Mietspiegel_Werl_2026.pdf) |
| Tönisvorst | 05166028 | 29.296 | einfach | tabelle | frei |  | ohne Datei: Raster nur lokal (Kalibrierung und Einzelwert M8), Gruppe c, Runde 5: Gemeinde-Mietspiegel | [Quelle](https://www.toenisvorst.de/system/files/2025-01/Mietspiegel%202025.pdf) |
| Ennepetal | 05954008 | 29.266 | einfach | tabelle | frei |  | ohne Datei: Verbands-Mietspiegel, nicht genutzt (Regel 07.12.2026: Verbands-Mietspiegel nur, wenn die  | [Quelle](https://breckerfeld.de/images/pdf_60/Mietspiegel_Gevelsberg__Ennepetal_und_Breckerfeld.pdf) |
| Waltrop | 05562036 | 29.125 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.waltrop.de/node/3890) |
| Mechernich | 05366028 | 29.116 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.mechernich.de/fileadmin/user_upload/stadt-mechernich/rathaus-und-politik/formulare-und-broschueren/buergerservice-und-standesamt/buergerservice/Mietspiegel_2025.pdf) |
| Baesweiler | 05334008 | 29.038 | keiner | unbekannt |  |  | kein Mietspiegel |  |
| Rösrath | 05378028 | 28.709 | einfach | tabelle | frei Schutzgebühr 4,00 € für das gedruckte Exemplar; PDF frei abrufbar |  | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://www.rheinische-immobilienboerse.de/upload/2026_Mietspiegel_1661.pdf) |
| Geilenkirchen | 05370012 | 28.605 | einfach | tabelle | frei | 2027-07-31 | fertig | [Quelle](https://service.geilenkirchen.de/detail/-/vr-bis-detail/dokument/30150/download?_19_WAR_vrportlet_priv_r_p_action=vr-bis-detail-dienstleistung-show) |
| Kevelaer | 05154032 | 28.215 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.kevelaer.de/dokumente/bauen-umwelt/stadtplanung/mietspiegel2025.pdf) |
| Leichlingen (Rhld.) | 05378016 | 28.205 | einfach | regression | frei |  | verboten (Speicherverbot) | [Quelle](https://www.leichlingen.de/fileadmin/user_upload/Dokumente/50_Sozialamt/Mietspiegel_2026.pdf) |
| Wegberg | 05370040 | 28.001 | einfach | tabelle | frei | 2027-12-31 | fertig | [Quelle](https://service.wegberg.de/detail/-/vr-bis-detail/dienstleistung/9057/show) |
| Höxter | 05762020 | 27.908 | keiner | unbekannt | frei |  | kein Mietspiegel | [Quelle](https://www.hoexter.de/bildung-soziales/soziales-jugend/wohnungswesen/mietspiegel/) |
| Schwelm | 05954024 | 27.880 | einfach | tabelle | frei |  | ohne Datei: Verbands-Mietspiegel, nicht genutzt (Regel 07.12.2026: Verbands-Mietspiegel nur, wenn die  | [Quelle](https://breckerfeld.de/images/pdf_60/Mietspiegel_Gevelsberg__Ennepetal_und_Breckerfeld.pdf) |
| Sundern (Sauerland) | 05958044 | 27.654 | einfach | tabelle | frei |  | fertig | [Quelle](https://haus-und-grund-westfalen.de/sites/default/files/ckffiles/mietspiegel_hsk_mk.pdf) |
| Neukirchen-Vluyn | 05170028 | 27.140 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.hausundgrund-moers.de/fileadmin/moers/media/downloads/Mietspiegel_Neukirchen-Vluyn_2025_download.pdf) |
| Rheinbach | 05382048 | 27.012 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Hamminkeln | 05170012 | 26.839 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.hamminkeln.de/dienstleistungen/mietspiegel) |
| Lübbecke | 05770020 | 26.807 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Overath | 05378024 | 26.663 | einfach | tabelle | frei Schutzgebühr 4,00 € für das gedruckte Exemplar; PDF frei abrufbar |  | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://www.rheinische-immobilienboerse.de/upload/2026_Mietspiegel_1661.pdf) |
| Schloß Holte-Stukenbrock | 05754036 | 26.297 | qualifiziert | tabelle | frei | nächste 2028 | fertig | [Quelle](https://www.borgholzhausen.de/soziales-bildung-sport/soziale-angelegenheiten/wohnen/mietspiegel/mietspiegeldokumentation-2026.pdf?cid=3d7) |
| Selm | 05978032 | 25.969 | qualifiziert | tabelle | frei | 2027-12-31 | fertig | [Quelle](https://www.gars.nrw/images/user/GA_Kreis_Unna/Mietspiegel/Mietspiegel_2026_Selm.pdf) |
| Wetter (Ruhr) | 05954032 | 25.959 | einfach | tabelle | frei gedruckt bei den Vereinen gegen Gebühr, elektronisch kostenlos | 2028-11-30 | fertig | [Quelle](https://www.herdecke.de/buergerservice/dienstleistungen/mietspiegel-900000115-0.html) |
| Heiligenhaus | 05158012 | 25.844 | einfach | tabelle | kostenpflichtig Schutzgebühr 3 € (PDF beim Mieterverein abrufbar) |  | ohne Datei: Verbands-Mietspiegel, nicht genutzt (Regel 07.12.2026: Verbands-Mietspiegel nur, wenn die  | [Quelle](https://www.mieterverein-velbert.de/pdf/Mietspiegel_Heiligenhaus_2025.pdf) |
| Verl | 05754044 | 25.762 | qualifiziert | tabelle | frei | nächste 2028 | fertig | [Quelle](https://www.borgholzhausen.de/soziales-bildung-sport/soziale-angelegenheiten/wohnen/mietspiegel/mietspiegeldokumentation-2026.pdf?cid=3d7) |
| Harsewinkel | 05754016 | 25.523 | qualifiziert | tabelle | frei | nächste 2028 | fertig | [Quelle](https://www.borgholzhausen.de/soziales-bildung-sport/soziale-angelegenheiten/wohnen/mietspiegel/mietspiegeldokumentation-2026.pdf?cid=3d7) |
| Espelkamp | 05770008 | 25.486 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Brilon | 05958012 | 25.424 | einfach | tabelle | frei |  | fertig | [Quelle](https://haus-und-grund-westfalen.de/sites/default/files/ckffiles/mietspiegel_hsk_mk.pdf) |
| Petershagen | 05770028 | 25.340 | einfach | tabelle | frei |  | fertig | [Quelle](https://serviceportal.petershagen.de/detail/-/vr-bis-detail/dokument/37493/download) |
| Bedburg | 05362004 | 25.316 | einfach | tabelle | frei |  | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://www.rheinische-immobilienboerse.de/upload/Bedburg_2026_1732.pdf) |
| Salzkotten | 05774036 | 25.293 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Lüdinghausen | 05558024 | 25.265 | qualifiziert | tabelle | frei | 2028-11-30 | fertig | [Quelle](https://www.kreis-coesfeld.de/media/GAA/Downloads/Mietspiegel/Luedinghausen_2026.pdf) |
| Wiehl | 05374048 | 25.213 | einfach | online_rechner | online_rechner | nächste 2027-10-01 | OFFEN (nur Online-Rechner, Dokumentation suchen) | [Quelle](https://rio.obk.de/omix/omix.php) |
| Meckenheim | 05382032 | 24.936 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://meckenheim.de/B%C3%BCrgerdienste/Servicebereich/Dienstleistungen-A-Z/Mietspiegel.php?ModID=10&FID=3947.329.1) |
| Bad Honnef | 05382008 | 24.930 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Warstein | 05974044 | 24.857 | einfach | tabelle | frei |  | ohne Datei: Verbands-Mietspiegel, nicht genutzt (Regel 07.12.2026: Verbands-Mietspiegel nur, wenn die  | [Quelle](https://www.hausundgrund.de/verein/warstein/warsteiner-mietspiegel-20262027) |
| Schmallenberg | 05958040 | 24.711 | einfach | tabelle | frei |  | fertig | [Quelle](https://haus-und-grund-westfalen.de/sites/default/files/ckffiles/mietspiegel_hsk_mk.pdf) |
| Olpe | 05966024 | 24.518 | qualifiziert | regression | frei |  | verboten (Speicherverbot) | [Quelle](https://kreis-olpe.de/Themen/Bauen-Wohnen/Mietspiegel/) |
| Plettenberg | 05962052 | 24.429 | einfach | tabelle | frei |  | fertig | [Quelle](https://haus-und-grund-westfalen.de/sites/default/files/ckffiles/mietspiegel_hsk_mk.pdf) |
| Übach-Palenberg | 05370028 | 24.144 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Sprockhövel | 05954028 | 24.116 | einfach | tabelle | frei | 2025-12-31 | fertig | [Quelle](https://www.sprockhoevel.de/familien-und-soziales/wohnungswesen/mietspiegel-2023.pdf?cid=2ca) |
| Lennestadt | 05966020 | 24.025 | qualifiziert | regression | frei |  | verboten (Speicherverbot) | [Quelle](https://kreis-olpe.de/Themen/Bauen-Wohnen/Mietspiegel/) |
| Jüchen | 05162012 | 23.901 | einfach | tabelle | frei |  | ohne Datei: Verbands-Mietspiegel, nicht genutzt (Regel 07.12.2026: Verbands-Mietspiegel nur, wenn die  | [Quelle](https://hausundgrund-grevenbroich.de/wp-content/uploads/2023/12/Mietspiegel-2024.pdf) |
| Alfter | 05382004 | 23.766 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Attendorn | 05966004 | 23.376 | qualifiziert | regression | frei |  | verboten (Speicherverbot) | [Quelle](https://kreis-olpe.de/Themen/Bauen-Wohnen/Mietspiegel/) |
| Warburg | 05762036 | 23.210 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Vreden | 05554068 | 23.083 | keiner | unbekannt |  |  | kein Mietspiegel |  |
| Netphen | 05970032 | 23.080 | einfach | punkte | frei |  | fertig | [Quelle](https://www.mieterbund-siegerland.de/images/download/mietspiegel/Mietspiegel_Altkreis_Siegen_2026.pdf) |
| Herdecke | 05954020 | 22.704 | einfach | tabelle | frei gedruckt bei den Vereinen gegen Gebühr, elektronisch kostenlos | 2028-11-30 | fertig | [Quelle](https://www.herdecke.de/buergerservice/dienstleistungen/mietspiegel-900000115-0.html) |
| Lengerich | 05566040 | 22.591 | qualifiziert | regression | frei |  | fertig | [Quelle](https://www.lengerich.de/de/leben/bauen-und-wohnen/mietspiegel.php) |
| Rees | 05154044 | 21.913 | einfach | tabelle | frei Schutzgebühr 2,50 € |  | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://www.stadt-rees.de/bauen-wirtschaft/mietspiegel/mietspiegel-2025.pdf?cid=1qug) |
| Zülpich | 05366044 | 21.906 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.zuelpich.de/medien/downloads/aktuelles/Mietspiegel-2025.pdf) |
| Lindlar | 05374020 | 21.521 | einfach | online_rechner | online_rechner | nächste 2027-10-01 | OFFEN (nur Online-Rechner, Dokumentation suchen) | [Quelle](https://rio.obk.de/omix/omix.php) |
| Versmold | 05754048 | 21.513 | qualifiziert | tabelle | frei | nächste 2028 | fertig | [Quelle](https://www.versmold.de/de-wAssets/docs/unsere-stadt/bauen-und-wohnen/mietspiegel/Mietspiegel2026.pdf) |
| Wipperfürth | 05374052 | 21.480 | einfach | online_rechner | online_rechner | nächste 2027-10-01 | OFFEN (nur Online-Rechner, Dokumentation suchen) | [Quelle](https://rio.obk.de/omix/omix.php) |
| Radevormwald | 05374036 | 21.457 | einfach | online_rechner | online_rechner | nächste 2027-10-01 | OFFEN (nur Online-Rechner, Dokumentation suchen) | [Quelle](https://rio.obk.de/omix/omix.php) |
| Elsdorf | 05362016 | 21.424 | einfach | tabelle | frei |  | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://www.rheinische-immobilienboerse.de/upload/2026_Elsdorf_1741.pdf) |
| Halle (Westf.) | 05754012 | 21.393 | qualifiziert | tabelle | frei | nächste 2028 | fertig | [Quelle](https://www.borgholzhausen.de/soziales-bildung-sport/soziale-angelegenheiten/wohnen/mietspiegel/mietspiegeldokumentation-2026.pdf?cid=3d7) |
| Xanten | 05170052 | 21.179 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.hausundgrund-moers.de/fileadmin/moers/media/downloads/Mietspiegel_Xanten_2025_download.pdf) |
| Geseke | 05974020 | 20.930 | einfach | tabelle | frei gedruckt in der Bürgerberatung erhältlich |  | fertig | [Quelle](https://www.lippstadt.de/fileadmin/user_upload/Mietspiegel_2025.pdf) |
| Büren | 05774016 | 20.930 | keiner | unbekannt | frei |  | kein Mietspiegel | [Quelle](https://www.bueren.de/de/leben/ordnung-sicherheit/mietspiegel.php) |
| Stadtlohn | 05554056 | 20.856 | keiner | unbekannt |  |  | kein Mietspiegel |  |
| Senden | 05558044 | 20.844 | qualifiziert | tabelle | frei | 2028-11-30 | fertig | [Quelle](https://www.kreis-coesfeld.de/media/GAA/Downloads/Mietspiegel/Senden_2026.pdf) |
| Wülfrath | 05158036 | 20.704 | einfach | unbekannt | kostenpflichtig Schutzgebühr bei den Vereinen (Höhe nicht genannt) |  | ohne Datei: Verbands-Mietspiegel, nicht genutzt (Regel 07.12.2026: Verbands-Mietspiegel nur, wenn die  | [Quelle](https://e-pflicht.ulb.hhu.de/download/pdf/428301) |
| Enger | 05758008 | 20.688 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.enger.de/loadDocument.phtml?ObjSvrID=1470&ObjID=6005&ObjLa=1&Ext=PDF) |
| Fröndenberg/Ruhr | 05978012 | 20.504 | qualifiziert | tabelle | frei | 2027-12-31 | fertig | [Quelle](https://www.gars.nrw/images/user/GA_Kreis_Unna/Mietspiegel/Mietspiegel_2026_Fr%C3%B6ndenberg.pdf) |
| Ochtrup | 05566068 | 20.358 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Neunkirchen-Seelscheid | 05382040 | 20.321 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Steinhagen | 05754040 | 20.302 | qualifiziert | tabelle | frei | nächste 2028 | fertig | [Quelle](https://www.borgholzhausen.de/soziales-bildung-sport/soziale-angelegenheiten/wohnen/mietspiegel/mietspiegeldokumentation-2026.pdf?cid=3d7) |
| Wachtberg | 05382072 | 20.230 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.wachtberg.de/buergerservice-views/leistungen/NRW:entry:36118-VLR/mietspiegel/) |
| Nottuln | 05558032 | 20.205 | qualifiziert | tabelle | frei | 2028-11-30 | fertig | [Quelle](https://www.kreis-coesfeld.de/media/GAA/Downloads/Mietspiegel/Nottuln_2026.pdf) |
| Telgte | 05570044 | 20.128 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://serviceportal.telgte.de/detail/-/vr-bis-detail/dienstleistung/1321/show) |
| Hörstel | 05566016 | 20.101 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Wilnsdorf | 05970044 | 20.039 | einfach | punkte | frei |  | fertig | [Quelle](https://www.mieterbund-siegerland.de/images/download/mietspiegel/Mietspiegel_Altkreis_Siegen_2026.pdf) |
| Kürten | 05378012 | 20.033 | einfach | tabelle | frei Schutzgebühr 4,00 € für das gedruckte Exemplar; PDF frei abrufbar |  | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://www.rheinische-immobilienboerse.de/upload/2026_Mietspiegel_1661.pdf) |
| Meinerzhagen | 05962036 | 20.019 | einfach | tabelle | frei |  | fertig | [Quelle](https://haus-und-grund-westfalen.de/sites/default/files/ckffiles/mietspiegel_hsk_mk.pdf) |
| Hiddenhausen | 05758016 | 19.669 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.hiddenhausen.de/Wohnen/Mietspiegel/) |
| Marsberg | 05958024 | 19.555 | einfach | tabelle | frei |  | fertig | [Quelle](https://haus-und-grund-westfalen.de/sites/default/files/ckffiles/mietspiegel_hsk_mk.pdf) |
| Weilerswist | 05366040 | 18.980 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.euskirchen.de/fileadmin/user_upload/PDF/service/Mietspiegel_2026.pdf) |
| Vlotho | 05758036 | 18.335 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.vlotho.de/PDF/Mietspiegel_2023.PDF?ObjSvrID=3136&ObjID=5768&ObjLa=1&Ext=PDF&WTR=1&_ts=1701182331) |
| Bönen | 05978008 | 17.734 | qualifiziert | tabelle | frei | 2027-12-31 | fertig | [Quelle](https://www.gars.nrw/images/user/GA_Kreis_Unna/Mietspiegel/Mietspiegel_2026_B%C3%B6nen.pdf) |
| Werdohl | 05962060 | 17.618 | einfach | tabelle | frei |  | fertig | [Quelle](https://haus-und-grund-westfalen.de/sites/default/files/ckffiles/mietspiegel_hsk_mk.pdf) |
| Holzwickede | 05978016 | 17.596 | qualifiziert | tabelle | frei | 2027-12-31 | fertig | [Quelle](https://www.gars.nrw/images/user/GA_Kreis_Unna/Mietspiegel/Mietspiegel_2026_Holzwickede.pdf) |
| Freudenberg | 05970016 | 17.355 | einfach | punkte | frei |  | fertig | [Quelle](https://www.mieterbund-siegerland.de/images/download/mietspiegel/Mietspiegel_Altkreis_Siegen_2026.pdf) |
| Altena | 05962004 | 16.621 | einfach | tabelle | frei |  | fertig | [Quelle](https://haus-und-grund-westfalen.de/sites/default/files/ckffiles/mietspiegel_hsk_mk.pdf) |
| Straelen | 05154052 | 16.458 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.straelen.de/bauen-wirtschaft/bauen-wohnen/mietspiegel/20250130-mietspiegel-01.02.2025.pdf?cid=1lij) |
| Kierspe | 05962028 | 16.450 | einfach | tabelle | frei |  | fertig | [Quelle](https://haus-und-grund-westfalen.de/sites/default/files/ckffiles/mietspiegel_hsk_mk.pdf) |
| Herzebrock-Clarholz | 05754020 | 16.419 | qualifiziert | tabelle | frei | nächste 2028 | fertig | [Quelle](https://www.borgholzhausen.de/soziales-bildung-sport/soziale-angelegenheiten/wohnen/mietspiegel/mietspiegeldokumentation-2026.pdf?cid=3d7) |
| Halver | 05962012 | 16.322 | einfach | tabelle | frei |  | fertig | [Quelle](https://haus-und-grund-westfalen.de/sites/default/files/ckffiles/mietspiegel_hsk_mk.pdf) |
| Erwitte | 05974016 | 16.300 | einfach | tabelle | frei gedruckt in der Bürgerberatung erhältlich |  | fertig | [Quelle](https://www.lippstadt.de/fileadmin/user_upload/Mietspiegel_2025.pdf) |
| Ascheberg | 05558004 | 15.831 | qualifiziert | tabelle | frei | 2028-11-30 | fertig | [Quelle](https://www.kreis-coesfeld.de/media/GAA/Downloads/Mietspiegel/Ascheberg_2026.pdf) |
| Odenthal | 05378020 | 15.782 | einfach | tabelle | frei Schutzgebühr 4,00 € für das gedruckte Exemplar; PDF frei abrufbar |  | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://www.rheinische-immobilienboerse.de/upload/2026_Mietspiegel_1661.pdf) |
| Olsberg | 05958036 | 14.700 | einfach | tabelle | frei |  | fertig | [Quelle](https://haus-und-grund-westfalen.de/sites/default/files/ckffiles/mietspiegel_hsk_mk.pdf) |
| Burbach | 05970008 | 14.553 | einfach | punkte | frei |  | fertig | [Quelle](https://www.mieterbund-siegerland.de/images/download/mietspiegel/Mietspiegel_Altkreis_Siegen_2026.pdf) |
| Kalkar | 05154024 | 14.513 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.kalkar.de/system/files/2025-03/Mietspiegel%20Stadt%20Kalkar_2024.pdf) |
| Hilchenbach | 05970020 | 14.412 | einfach | punkte | frei |  | fertig | [Quelle](https://www.mieterbund-siegerland.de/images/download/mietspiegel/Mietspiegel_Altkreis_Siegen_2026.pdf) |
| Hüllhorst | 05770016 | 13.304 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Kerken | 05154028 | 13.186 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.hausundgrund-moers.de/fileadmin/moers/media/downloads/Mietspiegel_Kerken_2025_download.pdf) |
| Olfen | 05558036 | 13.175 | qualifiziert | tabelle | frei | 2028-11-30 | fertig | [Quelle](https://www.kreis-coesfeld.de/media/GAA/Downloads/Mietspiegel/Olfen_2026.pdf) |
| Winterberg | 05958048 | 13.168 | einfach | tabelle | frei |  | fertig | [Quelle](https://haus-und-grund-westfalen.de/sites/default/files/ckffiles/mietspiegel_hsk_mk.pdf) |
| Neunkirchen | 05970036 | 12.705 | einfach | punkte | frei |  | fertig | [Quelle](https://www.mieterbund-siegerland.de/images/download/mietspiegel/Mietspiegel_Altkreis_Siegen_2026.pdf) |
| Alpen | 05170004 | 12.515 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.hausundgrund-moers.de/fileadmin/moers/media/downloads/Mietspiegel_Alpen_2025_download.pdf) |
| Issum | 05154020 | 12.428 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.hausundgrund-moers.de/fileadmin/moers/media/downloads/Mietspiegel_Issum_2025_download.pdf) |
| Havixbeck | 05558020 | 12.357 | qualifiziert | tabelle | frei | 2028-11-30 | fertig | [Quelle](https://www.kreis-coesfeld.de/media/GAA/Downloads/Mietspiegel/Havixbeck_2026.pdf) |
| Billerbeck | 05558008 | 11.945 | qualifiziert | tabelle | frei | 2028-11-30 | fertig | [Quelle](https://www.kreis-coesfeld.de/media/GAA/Downloads/Mietspiegel/Billerbeck_2026.pdf) |
| Neuenrade | 05962048 | 11.621 | einfach | tabelle | frei |  | fertig | [Quelle](https://haus-und-grund-westfalen.de/sites/default/files/ckffiles/mietspiegel_hsk_mk.pdf) |
| Rosendahl | 05558040 | 11.249 | qualifiziert | tabelle | frei | 2028-11-30 | fertig | [Quelle](https://www.kreis-coesfeld.de/media/GAA/Downloads/Mietspiegel/Rosendahl_2026.pdf) |
| Balve | 05962008 | 11.240 | einfach | tabelle | frei |  | fertig | [Quelle](https://haus-und-grund-westfalen.de/sites/default/files/ckffiles/mietspiegel_hsk_mk.pdf) |
| Werther (Westf.) | 05754052 | 11.051 | qualifiziert | tabelle | frei | nächste 2028 | fertig | [Quelle](https://www.borgholzhausen.de/soziales-bildung-sport/soziale-angelegenheiten/wohnen/mietspiegel/mietspiegeldokumentation-2026.pdf?cid=3d7) |
| Nordkirchen | 05558028 | 10.762 | qualifiziert | tabelle | frei | 2028-11-30 | fertig | [Quelle](https://www.kreis-coesfeld.de/media/GAA/Downloads/Mietspiegel/Nordkirchen_2026.pdf) |
| Schalksmühle | 05962056 | 10.463 | einfach | tabelle | frei |  | fertig | [Quelle](https://haus-und-grund-westfalen.de/sites/default/files/ckffiles/mietspiegel_hsk_mk.pdf) |
| Anröchte | 05974004 | 10.304 | einfach | tabelle | frei gedruckt in der Bürgerberatung erhältlich |  | fertig | [Quelle](https://www.lippstadt.de/fileadmin/user_upload/Mietspiegel_2025.pdf) |
| Rüthen | 05974036 | 10.290 | einfach | tabelle | frei gedruckt in der Bürgerberatung erhältlich |  | fertig | [Quelle](https://www.lippstadt.de/fileadmin/user_upload/Mietspiegel_2025.pdf) |
| Bestwig | 05958008 | 10.147 | einfach | tabelle | frei |  | fertig | [Quelle](https://haus-und-grund-westfalen.de/sites/default/files/ckffiles/mietspiegel_hsk_mk.pdf) |
| Rödinghausen | 05758028 | 10.064 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.roedinghausen.de/loadDocument.phtml?ObjSvrID=3463&ObjID=1473&ObjLa=1&Ext=PDF) |
| Borgholzhausen | 05754004 | 8.847 | qualifiziert | tabelle | frei | nächste 2028 | fertig | [Quelle](https://www.borgholzhausen.de/soziales-bildung-sport/soziale-angelegenheiten/wohnen/mietspiegel/mietspiegel-borgholzhausen-2026.pdf?cid=3d4) |
| Eslohe (Sauerland) | 05958016 | 8.717 | einfach | tabelle | frei |  | fertig | [Quelle](https://haus-und-grund-westfalen.de/sites/default/files/ckffiles/mietspiegel_hsk_mk.pdf) |
| Sonsbeck | 05170040 | 8.688 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.hausundgrund-moers.de/fileadmin/moers/media/downloads/Mietspiegel_Sonsbeck_2025_download.pdf) |
| Langenberg | 05754024 | 8.311 | qualifiziert | tabelle | frei | nächste 2028 | fertig | [Quelle](https://www.langenberg.de/startseite/leben-in-langenberg/bauen-wohnen/mietspiegel/mietspiegel-langenberg-2026.pdf?cid=gon) |
| Wachtendonk | 05154060 | 8.217 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.hausundgrund-moers.de/fileadmin/moers/media/downloads/Mietspiegel_Wachtendonk_2025_download.pdf) |
| Medebach | 05958028 | 7.906 | einfach | tabelle | frei |  | fertig | [Quelle](https://haus-und-grund-westfalen.de/sites/default/files/ckffiles/mietspiegel_hsk_mk.pdf) |
| Herscheid | 05962020 | 6.821 | einfach | tabelle | frei |  | fertig | [Quelle](https://haus-und-grund-westfalen.de/sites/default/files/ckffiles/mietspiegel_hsk_mk.pdf) |
| Rheurdt | 05154048 | 6.450 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.hausundgrund-moers.de/fileadmin/moers/media/downloads/Mietspiegel_Rheurdt_2025_download.pdf) |
| Nachrodt-Wiblingwerde | 05962044 | 6.159 | einfach | tabelle | frei |  | fertig | [Quelle](https://haus-und-grund-westfalen.de/sites/default/files/ckffiles/mietspiegel_hsk_mk.pdf) |
| Hallenberg | 05958020 | 4.367 | einfach | tabelle | frei |  | fertig | [Quelle](https://haus-und-grund-westfalen.de/sites/default/files/ckffiles/mietspiegel_hsk_mk.pdf) |

## Region Mitte (HE, RP, SL) · gesperrt 1, verboten 10, fertig 29, kein 19, unklar 31, ohne_datei 2

### Hessen · 68 Gemeinden · gesperrt 1, verboten 2, fertig 22, kein 16, unklar 27

| Gemeinde | AGS | Einwohner | Art | Form | Zugang | gültig bis | Status | Link |
|---|---|---:|---|---|---|---|---|---|
| Frankfurt am Main | 06412000 | 756.021 | qualifiziert | regression | frei | 2028-05-31 | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://frankfurt.de/-/media/frankfurtde/service-und-rathaus/verwaltung/aemter-und-institutionen/amt-fuer-wohnungswesen/pdf/64_s1/64_s1_frankfurter_mietspiegel_2026.pdf?dmc=1) |
| Wiesbaden | 06414000 | 288.850 | einfach | tabelle | frei |  | verboten (Speicherverbot) | [Quelle](https://www.wiesbaden.de/medien/downloads/leben-wohnen/amt-66/Mietspiegel-01012025-neu.pdf) |
| Kassel | 06611000 | 197.230 | qualifiziert | tabelle | frei | 2027-12-31 | fertig | [Quelle](https://www.kassel.de/bauen-und-wohnen/Mietspiegel_Broschuere_2026.pdf) |
| Darmstadt | 06411000 | 167.029 | qualifiziert | tabelle | frei |  | fertig | [Quelle](https://www.darmstadt.de/fileadmin/Dateistruktur2024/03_STANDORT/08_Wohnort/Downloads/Mietspiegel_2026_WEB.pdf) |
| Offenbach am Main | 06413000 | 132.746 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.offenbach.de/vv/produkte/tsabus/mietspiegel_8975575.php.media/225732/Mietspiegel_2026.pdf) |
| Hanau | 06435014 | 97.956 | einfach | tabelle | frei | 2028-09-30 | fertig | [Quelle](https://www.hanau.de/mam/formulare/mietspiegel_hanau_2026.pdf) |
| Gießen | 06531005 | 89.179 | qualifiziert | regression | frei |  | fertig | [Quelle](https://www.giessen.de/media/custom/2874_15358_1.PDF) |
| Marburg | 06534014 | 73.544 | qualifiziert | regression | frei |  | fertig | [Quelle](https://www.marburg.de/medien/dokumente/mietspiegelbroschuere_marburg_2026.pdf) |
| Rüsselsheim am Main | 06433012 | 65.627 | qualifiziert | regression | frei |  | fertig | [Quelle](https://www.ruesselsheim.de/vv/produkte/lokale-leistungen/mietspiegel.php.media/21599/Mietspiegelbroschuere-Ruesselsheim-2025_1015.pdf) |
| Fulda | 06631009 | 65.434 | qualifiziert | tabelle | frei 3,00 € Druckexemplar im Bürgerbüro (PDF kostenlos) | 2027-12-31 | verboten (Speicherverbot) | [Quelle](https://www.fulda.de/d67/15_Buergerbuero/Statistik/Statistik/Mietspiegel/Mietspiegelbroschuere_Fulda_2026-2027.pdf) |
| Bad Homburg v. d. Höhe | 06434001 | 56.688 | qualifiziert | regression | frei |  | fertig | [Quelle](https://www.bad-homburg.de/leben/ueber-unsere-stadt/Mietspiegelbrosch%C3%BCre_Bad_Homburg_2026.pdf) |
| Wetzlar | 06532023 | 54.665 | qualifiziert | tabelle | frei 5,00 € Druckexemplar im Stadtbüro (PDF kostenlos) | 2028-05-31 | fertig | [Quelle](https://www.wetzlar.de/medien/bindata/aktuelleDateien/2026/Broschuere-Mietspiegel-Wetzlar-Fortschreibung-2026-Stand-01.06.2026.pdf) |
| Oberursel (Taunus) | 06434008 | 46.736 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.oberursel.de/de/leben-wohnen/wohnen-bauen/mietspiegel/) |
| Rodgau | 06438011 | 45.197 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.rodgau.de/de/buergerservice-views/leistungen/HES:entry:1720912-VLR/mietspiegel-erhalten-und-durchsehen/) |
| Dreieich | 06438002 | 41.965 | unklar | unbekannt |  |  | unklar, erst Art klären | [Quelle](https://www.dreieich.de/) |
| Bensheim | 06431002 | 40.848 | unklar | unbekannt |  |  | unklar, erst Art klären | [Quelle](https://bensheim.de/) |
| Hofheim am Taunus | 06436007 | 39.149 | unklar | unbekannt |  |  | unklar, erst Art klären | [Quelle](https://www.mtk.org/leistungen/8975575) |
| Maintal | 06435019 | 38.987 | einfach | tabelle | frei | 2028-09-30 | fertig | [Quelle](https://daten2.verwaltungsportal.de/dateien/seitengenerator/8f74b2a02acb46276bfde4edaf30666b99276/2026-09-22_Mietspiegel_Maintal_2026_NEU.pdf) |
| Langen (Hessen) | 06438006 | 38.785 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.langen.de/de/leistung-detail/leistung/37/zustaendigestelle/1/mietspiegel.html) |
| Neu-Isenburg | 06438009 | 38.236 | unklar | unbekannt |  |  | unklar, erst Art klären | [Quelle](https://www.neu-isenburg.de/) |
| Bad Vilbel | 06440003 | 35.961 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.bad-vilbel.de/buergerservice-views/leistungen/HES:entry:1462864-VLR/mietspiegel/) |
| Limburg a. d. Lahn | 06533009 | 35.938 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://limburg.de/index.php?FID=358.611.1&ModID=10&object=tx%2C3251.2) |
| Dietzenbach | 06438001 | 35.458 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.dietzenbach.de/Stadt-Rathaus/Service/Was-erledige-ich-wo-/Mietspiegel-erhalten-und-durchsehen.php?ModID=10&FID=1799.387.1&ort=1799.1) |
| Viernheim | 06431020 | 34.285 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.viernheim.de/rathaus-politik/buergerservice/anliegen-a-z.html?tx_civserv2_service_list%5Baction%5D=show&tx_civserv2_service_list%5Bcontroller%5D=Service&tx_civserv2_service_list%5Bservice%5D=191&cHash=61d2902e09dd745664e690b0e75a2e7b) |
| Bad Nauheim | 06440002 | 32.700 | unklar | unbekannt |  |  | unklar, erst Art klären | [Quelle](https://www.bad-nauheim.de/) |
| Lampertheim | 06431013 | 32.395 | unklar | unbekannt |  |  | unklar, erst Art klären | [Quelle](https://www.lampertheim.de/de/bauen-umwelt/planen-bauen/planen-bauen-mieten-kaufen.php) |
| Mörfelden-Walldorf | 06433008 | 31.638 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.moerfelden-walldorf.de/de/leben/soziales/wohnungsvermittlung/mietspiegel-und-mietpreisbremse/) |
| Bad Hersfeld | 06632002 | 30.632 | unklar | unbekannt |  |  | unklar, erst Art klären | [Quelle](https://www.bad-hersfeld.de/) |
| Friedberg (Hessen) | 06440008 | 30.448 | unklar | unbekannt |  |  | unklar, erst Art klären | [Quelle](https://www.friedberg-hessen.de/) |
| Taunusstein | 06439015 | 30.145 | einfach | tabelle | frei | nächste 2027 | fertig | [Quelle](https://www.idstein.de/umwelt-bauen/grundstuecke-hochbau/allgemeine-informationen/mietspiegel/mietspiegel-taunusstein-idstein-stand-2018-2022.pdf?cid=sdr) |
| Griesheim | 06432008 | 29.385 | unklar | unbekannt |  |  | unklar, erst Art klären | [Quelle](https://www.griesheim.de/) |
| Mühlheim am Main | 06438008 | 29.213 | unklar | unbekannt |  |  | unklar, erst Art klären | [Quelle](https://www.muehlheim.de/) |
| Rödermark | 06438012 | 28.869 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://roedermark.de/bauen-umwelt/flaechenmanagement.html) |
| Hattersheim am Main | 06436005 | 28.820 | unklar | unbekannt |  |  | unklar, erst Art klären | [Quelle](https://www.mtk.org/leistungen/8975575) |
| Kelkheim (Taunus) | 06436008 | 28.041 | unklar | unbekannt |  |  | unklar, erst Art klären | [Quelle](https://www.mtk.org/leistungen/8975575) |
| Heppenheim (Bergstraße) | 06431011 | 28.031 | unklar | unbekannt |  |  | unklar, erst Art klären | [Quelle](https://www.heppenheim.de/) |
| Baunatal | 06633003 | 27.768 | unklar | unbekannt |  |  | unklar, erst Art klären | [Quelle](https://www.baunatal.de/) |
| Butzbach | 06440005 | 27.181 | unklar | unbekannt |  |  | unklar, erst Art klären | [Quelle](https://www.butzbach.de/) |
| Weiterstadt | 06432023 | 26.583 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.weiterstadt.de/suche.php?pid=0&we_objectID=4608) |
| Friedrichsdorf | 06434002 | 26.054 | unklar | unbekannt |  |  | unklar, erst Art klären | [Quelle](https://www.friedrichsdorf.de/leistungsuebersicht/mietspiegel-erhalten-und-durchsehen-8975575) |
| Idstein | 06439008 | 25.736 | einfach | tabelle | frei | nächste 2027 | fertig | [Quelle](https://www.idstein.de/umwelt-bauen/grundstuecke-hochbau/allgemeine-informationen/mietspiegel/mietspiegel-taunusstein-idstein-stand-2018-2022.pdf?cid=sdr) |
| Pfungstadt | 06432018 | 25.475 | unklar | unbekannt |  |  | unklar, erst Art klären | [Quelle](https://www.pfungstadt.de/) |
| Groß-Gerau | 06433006 | 25.401 | unklar | unbekannt |  |  | unklar, erst Art klären | [Quelle](https://www.gross-gerau.de/) |
| Obertshausen | 06438010 | 25.316 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.obertshausen.de/de/service/mietspiegel) |
| Gelnhausen | 06435010 | 23.401 | unklar | unbekannt |  |  | unklar, erst Art klären | [Quelle](https://www.gelnhausen.de/buergerservice/leistungen/HES:entry:8975575:064350010010/mietspiegel-erhalten-und-durchsehen/) |
| Riedstadt | 06433011 | 23.274 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.riedstadt.de/fileadmin/www/media/dokumente/rathaus/Soziales/05_02_26_Sozialbericht_final_EM.PDF) |
| Bad Soden am Taunus | 06436001 | 23.096 | unklar | unbekannt |  |  | unklar, erst Art klären | [Quelle](https://www.mtk.org/leistungen/8975575) |
| Dillenburg | 06532006 | 22.895 | unklar | unbekannt |  |  | unklar, erst Art klären | [Quelle](https://www.dillenburg.de/) |
| Korbach | 06635015 | 22.789 | unklar | unbekannt |  |  | unklar, erst Art klären | [Quelle](https://www.korbach.de/) |
| Karben | 06440012 | 22.486 | unklar | unbekannt |  |  | unklar, erst Art klären | [Quelle](https://www.karben.de/) |
| Eschborn | 06436003 | 22.478 | unklar | unbekannt |  |  | unklar, erst Art klären | [Quelle](https://www.mtk.org/leistungen/8975575) |
| Büdingen | 06440004 | 22.068 | unklar | unbekannt |  |  | unklar, erst Art klären | [Quelle](https://www.buedingen.de/) |
| Stadtallendorf | 06534018 | 21.291 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://stadtallendorf.de/Leben/Bauen-Wohnen/Mietspiegel/) |
| Flörsheim am Main | 06436004 | 21.257 | unklar | unbekannt |  |  | unklar, erst Art klären | [Quelle](https://www.mtk.org/leistungen/8975575) |
| Seligenstadt | 06438013 | 21.225 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.seligenstadt.de/buergerservice-2/leistungen/HES:entry:1543/mietspiegel-erhalten-und-durchsehen/) |
| Groß-Umstadt | 06432010 | 21.171 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.gross-umstadt.de/stadtentwicklung-wirtschaft/bauen-wohnen/miet-bodenrichtwerte/) |
| Bruchköbel | 06435006 | 20.509 | einfach | tabelle | frei | 2028-09-30 | fertig | [Quelle](https://www.hanau.de/mam/formulare/mietspiegel_hanau_2026.pdf) |
| Herborn | 06532012 | 20.276 | unklar | unbekannt |  |  | unklar, erst Art klären | [Quelle](https://www.herborn.de/verwaltung/service/dienstleistungen-von-a-z/dienstleistung/mietspiegel-erhalten-und-durchsehen-8975575/) |
| Nidderau | 06435021 | 20.119 | einfach | tabelle | frei | 2028-09-30 | fertig | [Quelle](https://www.hanau.de/mam/formulare/mietspiegel_hanau_2026.pdf) |
| Kronberg im Taunus | 06434006 | 18.671 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.kronberg.de/planen-bauen-mobilitaet/informationen-fuer-bauherrn/mietspiegel/) |
| Erlensee | 06435007 | 15.907 | einfach | tabelle | frei | 2028-09-30 | fertig | [Quelle](https://www.hanau.de/mam/formulare/mietspiegel_hanau_2026.pdf) |
| Langenselbold | 06435017 | 14.440 | einfach | tabelle | frei | 2028-09-30 | fertig | [Quelle](https://www.hanau.de/mam/formulare/mietspiegel_hanau_2026.pdf) |
| Niedernhausen | 06439011 | 14.345 | einfach | tabelle | frei | nächste 2027 | fertig | [Quelle](https://www.idstein.de/umwelt-bauen/grundstuecke-hochbau/allgemeine-informationen/mietspiegel/mietspiegel-taunusstein-idstein-stand-2018-2022.pdf?cid=sdr) |
| Schöneck | 06435026 | 11.837 | einfach | tabelle | frei | 2028-09-30 | fertig | [Quelle](https://www.hanau.de/mam/formulare/mietspiegel_hanau_2026.pdf) |
| Bad Schwalbach | 06439002 | 11.532 | einfach | tabelle | frei | nächste 2027 | fertig | [Quelle](https://www.idstein.de/umwelt-bauen/grundstuecke-hochbau/allgemeine-informationen/mietspiegel/mietspiegel-taunusstein-idstein-stand-2018-2022.pdf?cid=sdr) |
| Rodenbach | 06435023 | 11.074 | einfach | tabelle | frei | 2028-09-30 | fertig | [Quelle](https://www.hanau.de/mam/formulare/mietspiegel_hanau_2026.pdf) |
| Nauheim | 06433009 | 10.496 | qualifiziert | regression | frei |  | fertig | [Quelle](https://www.nauheim.de/loadDocument.phtml?FID=3687.2665.1&Ext=PDF) |
| Großkrotzenburg | 06435011 | 7.284 | einfach | tabelle | frei | 2028-09-30 | fertig | [Quelle](https://www.hanau.de/mam/formulare/mietspiegel_hanau_2026.pdf) |

### Rheinland-Pfalz · 19 Gemeinden · fertig 6, verboten 8, unklar 2, kein 3

| Gemeinde | AGS | Einwohner | Art | Form | Zugang | gültig bis | Status | Link |
|---|---|---:|---|---|---|---|---|---|
| Mainz | 07315000 | 224.684 | qualifiziert | tabelle | frei online kostenlos, Druckfassung 3,50 € |  | fertig | [Quelle](https://www.mainz.de/en/vv/produkte/soziale_leistungen/mietspiegel-anfordern) |
| Ludwigshafen am Rhein | 07314000 | 177.222 | qualifiziert | regression | frei PDF frei; gedruckt Schutzgebühr 6,00 € | 2027-07-31 | verboten (Speicherverbot) | [Quelle](https://ludwigshafen.de/fileadmin/ludwigshafen/standort_mit_zukunft/Wohnen/Mietspiegel/mietspiegel_25.pdf) |
| Koblenz | 07111000 | 113.378 | qualifiziert | tabelle | frei | 2026-12-31 | verboten (Speicherverbot) | [Quelle](https://www.koblenz.de/downloads/aemter-und-eigenbetriebe/statistikstelle/bauen-und-wohnen/mietspiegel/mietspiegel-koblenz-2025-2026.pdf?cid=3fj7) |
| Trier | 07211000 | 104.342 | qualifiziert | tabelle | frei |  | fertig | [Quelle](https://www.trier.de/media/www.trier.de/org/med_3303/16961_mietspiegelbroschuere_trier_2026.pdf) |
| Kaiserslautern | 07312000 | 100.426 | qualifiziert | punkte | frei | 2028-10-31 | verboten (Speicherverbot) | [Quelle](https://www.kaiserslautern.de/mb/themen/statistik/pdf/mietspiegel2026.pdf) |
| Worms | 07319000 | 86.753 | qualifiziert | regression | frei |  | verboten (Speicherverbot) | [Quelle](https://www.worms.de/neu-de-wAssets/docs/buerger-unterstuetzen/mietspiegel/Mietspiegel_2026.pdf) |
| Neuwied | 07138045 | 67.083 | qualifiziert | punkte | frei | 2027-04-26 | verboten (Speicherverbot) | [Quelle](https://www.neuwied.de/fileadmin/4_Dokumente/004_Konzepte/Mietspiegel/Mietspiegel_Neuwied.pdf) |
| Bad Kreuznach | 07133006 | 54.168 | einfach | regression | frei |  | fertig | [Quelle](https://www.bad-kreuznach.de/buergerservice/wirtschaft-bauen-wohnen/grundstuecke-bauen-wohnen/mietspiegel/mietspiegel-2025.pdf?cid=278p) |
| Neustadt an der Weinstraße | 07316000 | 52.945 | einfach | tabelle | frei |  | verboten (Speicherverbot) | [Quelle](https://www.neustadt.eu/Planen-Bauen-Wohnen/Wohnen-Mieten/Mietspiegel/) |
| Speyer | 07318000 | 49.564 | qualifiziert | regression | frei |  | verboten (Speicherverbot) | [Quelle](https://www.speyer.de/de/standort/stadtentwicklung/mietspiegel/251211-mietspiegel-2026-broschuere.pdf?cid=4d0y) |
| Landau in der Pfalz | 07313000 | 48.209 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Frankenthal (Pfalz) | 07311000 | 48.140 | qualifiziert | regression | frei |  | fertig | [Quelle](https://www.frankenthal.de/stadt-frankenthal/de/wirtschaft/bauen-wohnen/mietspiegel/mietspiegelbroschuere-frankenthal-2026.pdf?cid=2qqa) |
| Pirmasens | 07317000 | 39.761 | unklar | unbekannt |  |  | unklar, erst Art klären | [Quelle](https://www.pirmasens.de/) |
| Ingelheim am Rhein | 07339030 | 35.016 | einfach | tabelle | frei |  | fertig | [Quelle](https://ingelheim.de/wohnen-umwelt/grundstuecke-und-immobilien/mietpreisspiegel/mietpreisspiegel-anpassung-2025.pdf?cid=ljj) |
| Zweibrücken | 07320000 | 33.323 | qualifiziert | regression | frei |  | verboten (Speicherverbot) | [Quelle](https://www.zweibruecken.de/de/verwaltung/aemter/stadtbauamt/mietspiegel/msp-stadt-zweibruecken-2026.pdf?cid=22bj) |
| Bingen am Rhein | 07339005 | 25.384 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.bingen.de/leben/wohnen-in-bingen/mietspiegel) |
| Schifferstadt | 07338025 | 21.387 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.schifferstadt.de/buergerservice/leistungen/RLP:entry:250350/mietspiegel-erhalten-und-durchsehen/) |
| Konz | 07235068 | 18.121 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.konz.de/de/buergerservice/leistungen/RLP:entry:247939/mietspiegel/) |
| Bitburg | 07232018 | 15.554 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://bitburg.de/buergerservice-views/leistungen/RLP:entry:199318253:072320018018:ANLR/mietspiegel) |

### Saarland · 5 Gemeinden · fertig 1, unklar 2, ohne_datei 2

| Gemeinde | AGS | Einwohner | Art | Form | Zugang | gültig bis | Status | Link |
|---|---|---:|---|---|---|---|---|---|
| Saarbrücken | 10041100 | 182.971 | qualifiziert | tabelle | frei |  | fertig | [Quelle](https://www.saarbruecken.de/media/download-6a7ac2f4d9bb1) |
| Neunkirchen (Saar) | 10043114 | 47.344 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Homburg | 10045114 | 43.382 | einfach | tabelle | frei | nächste 2026 | ohne Datei: keine Wertedatei: Stand 2020 (Daten 2017/18), seit 09.12.2022 nicht mehr qualifiziert, Neu | [Quelle](https://www.homburg.de/media/kkzfakrk/mietspiegel_2020.pdf) |
| Völklingen | 10041519 | 40.952 | unklar | unbekannt |  |  | unklar, erst Art klären | [Quelle](https://www.voelklingen.de/) |
| St. Ingbert | 10045117 | 35.453 | einfach | punkte | frei |  | ohne Datei: wie Homburg: Stand 2020 (Daten 2017/18), Punkte-Tabelle, Neuerstellung 2026 angekündigt; d | [Quelle](https://www.homburg.de/media/kkzfakrk/mietspiegel_2020.pdf) |

## Region Süd (BW, BY) · verboten 73, gesperrt 18, fertig 16, kein 23, unklar 53, ohne_datei 11

### Baden-Württemberg · 115 Gemeinden · verboten 50, gesperrt 13, fertig 6, kein 11, unklar 24, ohne_datei 11

| Gemeinde | AGS | Einwohner | Art | Form | Zugang | gültig bis | Status | Link |
|---|---|---:|---|---|---|---|---|---|
| Stuttgart | 08111000 | 612.663 | qualifiziert | regression | frei 7,00 € Broschüre (Schutzgebühr zzgl. Versand); PDF kostenlos | 2026-12-31 | verboten (Speicherverbot) | [Quelle](https://www.stuttgart.de/service/statistik-und-wahlen/mietspiegel/) |
| Mannheim | 08222000 | 318.035 | qualifiziert | regression | frei |  | verboten (Speicherverbot) | [Quelle](https://mannheim.de/sites/default/files/2024-12/Mannheimer_Mietspiegel_2025-2026.pdf) |
| Karlsruhe | 08212000 | 309.050 | qualifiziert | tabelle | frei 7,50 € zzgl. MwSt. Broschüre (Versand 1,80 €); PDF kostenlos | 2026-12-31 | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://web1.karlsruhe.de/service/Buergerdienste/leistung.php?id=6002637) |
| Freiburg im Breisgau | 08311000 | 237.460 | qualifiziert | regression | frei 7,50 € gedruckte Broschüre (bei Abholung); PDF und Online-Rechner kostenlos | 2026-12-31 | verboten (Speicherverbot) | [Quelle](https://www.freiburg.de/pb/229416.html) |
| Heidelberg | 08221000 | 155.756 | qualifiziert | tabelle | frei | 2027-09-30 | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://www.heidelberg.de/HD/Rathaus/Mietspiegel.html) |
| Pforzheim | 08231000 | 134.912 | qualifiziert | regression | frei |  | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://cdn.pforzheim-web.de/fileadmin/user_upload/statistik/Mietspiegel_2025_Stadt_Pforzheim.pdf) |
| Heilbronn | 08121000 | 131.986 | qualifiziert | tabelle | frei | 2028-07-31 | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://www.heilbronn.de/fileadmin/daten/stadtheilbronn/formulare/bauen_wohnen/wohnen/mietspiegel/2026-06-02-Mietspiegelbroschuere_HN_2026.pdf) |
| Ulm | 08421000 | 129.882 | qualifiziert | regression | frei | 2027-11-11 | verboten (Speicherverbot) | [Quelle](https://nu.neu-ulm.de/buerger-service/leben-in-neu-ulm/bauen-und-wohnen/mietspiegel) |
| Reutlingen | 08415061 | 118.852 | qualifiziert | regression | frei | 2027-01-31 | verboten (Speicherverbot) | [Quelle](https://www.reutlingen.de/de/Leben/Bauen-Wohnen/Mietspiegel/Mietspiegel-2025) |
| Esslingen am Neckar | 08116019 | 96.182 | qualifiziert | regression | frei 5,00 € Schutzgebühr Druckfassung; PDF kostenlos |  | verboten (Speicherverbot) | [Quelle](https://www.esslingen.de/mietspiegel) |
| Ludwigsburg | 08118048 | 92.858 | qualifiziert | regression | frei | 2027-07-31 | verboten (Speicherverbot) | [Quelle](https://www.ludwigsburg.de/site/Ludwigsburg-Internet-2020/get/params_E-383413171/24168309/Dokumentation_Mietspiegel_Ludwigsburg_2025.pdf) |
| Tübingen | 08416041 | 92.322 | qualifiziert | tabelle | frei 5,00 € Schutzgebühr Druckfassung (zzgl. Versand) | 2028-11-30 | fertig | [Quelle](https://www.tuebingen.de/mietspiegel) |
| Villingen-Schwenningen | 08326074 | 89.756 | qualifiziert | tabelle | frei | 2026-11-30 | verboten (Speicherverbot) | [Quelle](https://www.villingen-schwenningen.de/bauen-wohnen/stadtplanung/wohnungswesen/) |
| Konstanz | 08335043 | 86.919 | qualifiziert | regression |  | 2027-11-30 | verboten (Speicherverbot) | [Quelle](https://www.konstanz.de/site/Konstanz/get/params_E-2040053820_Dattachment/729933/Methodenbericht%20zum%20Gemeinsamen%20Mietspiegel%20Konstanz-Allensbach-Reichenau%202025.pdf) |
| Aalen | 08136088 | 67.621 | qualifiziert | regression | frei | 2027-07-31 | verboten (Speicherverbot) | [Quelle](https://www.aalen.de/broschuere-qualifizierter-mietspiegel-aalen-essingen-2025.201264.25.htm) |
| Schwäbisch Gmünd | 08136065 | 64.416 | qualifiziert | regression | frei | 2026-06-30 | verboten (Speicherverbot) | [Quelle](https://www.schwaebisch-gmuend.de/qualifizierter-mietspiegel.html) |
| Offenburg | 08317096 | 62.993 | qualifiziert | regression | frei |  | verboten (Speicherverbot) | [Quelle](https://www.offenburg.de/de/leben-in-offenburg/buergerservice/qualifizierter-mietspiegel-offenburg-2026/) |
| Friedrichshafen | 08435016 | 62.796 | qualifiziert | regression | frei | 2028-07-31 | verboten (Speicherverbot) | [Quelle](https://www.friedrichshafen.de/fileadmin/user_upload/images_fn/SBW_Downloads/Mietspiegel_Friedrichshafen_2026.pdf) |
| Sindelfingen | 08115045 | 61.422 | qualifiziert | regression | frei | nächste 2028 | verboten (Speicherverbot) | [Quelle](https://www.sindelfingen.de/mietspiegel) |
| Göppingen | 08117026 | 58.937 | qualifiziert | regression | frei | 2027-02-28 | verboten (Speicherverbot) | [Quelle](https://www.goeppingen.de/site/Goeppingen-Internet-2021/get/documents_E1128222419/Goeppingen/Goeppingen_Anleitungen/Mietspiegel/Qualifizierter%20Mietspiegel%202025.pdf) |
| Waiblingen | 08119079 | 57.313 | qualifiziert | regression | frei | 2027-01-31 | verboten (Speicherverbot) | [Quelle](https://www.waiblingen.de/mietspiegel) |
| Baden-Baden | 08211000 | 56.881 | einfach | regression | frei 10,00 € Broschüre, 12,00 € Dokumentation; PDF kostenlos |  | verboten (Speicherverbot) | [Quelle](https://www.baden-baden.de/buerger-und-service/serviceportal/dienstleistungen/mietspiegelauskunft) |
| Böblingen | 08115003 | 51.483 | qualifiziert | regression | frei | nächste 2028 | verboten (Speicherverbot) | [Quelle](https://www.boeblingen.de/mietspiegel) |
| Lörrach | 08336050 | 51.349 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.loerrach.de/de/Stadt-Buerger/Rathaus-Buergerservice/buergerbuero/Dienstleistungen-A-Z/Dienstleistung?view=publish&item=service&id=942) |
| Lahr/Schwarzwald | 08317065 | 50.775 | unklar | unbekannt |  |  | unklar, erst Art klären | [Quelle](https://www.lahr.de/50-000-einwohner-marke-geknackt.226347.htm) |
| Rastatt | 08216043 | 50.741 | qualifiziert | tabelle | frei Broschüre kostenlos im Bürgerbüro | 2026-12-31 | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://www.rastatt.de/mietspiegel) |
| Ravensburg | 08436064 | 50.628 | qualifiziert | regression | frei 7,50 € Ausdruck (Bürgeramt/Ortsverwaltungen); PDF kostenlos |  | verboten (Speicherverbot) | [Quelle](https://www.ravensburg.de/rv-wAssets/pdf/buergerservice-verwaltung/Mietspiegel-RV_2026_Einzelseiten.pdf) |
| Heidenheim an der Brenz | 08135019 | 50.618 | unklar | unbekannt |  |  | unklar, erst Art klären | [Quelle](https://www.heidenheim.de/site/Heidenheim/get/params_E-1908627137_Dattachment/833730/Integriertes%20Stadtentwicklungskonzept.pdf) |
| Leonberg | 08115028 | 49.514 | einfach | punkte | frei |  | ohne Datei: Raster lokal (Dateien/Mietspiegel-Kalibrierung/raster/08115028.json, nie git, auf Staging  | [Quelle](https://www.leonberg.de/loadDocument.phtml?FID=2691.16225.1&Ext=PDF) |
| Singen (Hohentwiel) | 08335075 | 48.089 | qualifiziert | regression | frei | 2026-02-28 | verboten (Speicherverbot) | [Quelle](https://www.singen.de/site/Singen/get/documents_E-899869562/singen/Singen_Dateien/Leben/Bauen/Mietspiegel/Qualifizierter_Mietspiegel_Singen_2024.pdf) |
| Bruchsal | 08215009 | 47.578 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Albstadt | 08417079 | 47.047 | qualifiziert | regression | frei | 2027-04-30 | verboten (Speicherverbot) | [Quelle](https://www.albstadt.de/uploads_new/Bauen_Wohnen/qulifizierter-mietspiegel-2024-2025.pdf) |
| Fellbach | 08119020 | 46.659 | qualifiziert | regression | frei | 2027-10-31 | verboten (Speicherverbot) | [Quelle](https://www.fellbach.de/ceasy/resource/?id=14062&download=1) |
| Filderstadt | 08116077 | 46.274 | qualifiziert | regression | frei |  | fertig | [Quelle](https://a.storyblok.com/f/330605/x/e3fc3147b4/mietspiegelfilderstadt_le-2026.pdf) |
| Weinheim | 08226096 | 45.919 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Rottenburg am Neckar | 08416036 | 45.579 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Bietigheim-Bissingen | 08118079 | 43.354 | einfach | punkte | frei |  | ohne Datei: Raster lokal (Dateien/Mietspiegel-Kalibrierung/raster/08118079.json, nie git, auf Staging  | [Quelle](https://www.bietigheim-bissingen.de/fileadmin/user_upload_stadtverwaltung/seitenstruktur/buergerservice-rathaus-politik/bauen-und-wohnen/wohnen-mietspiegel/Mietspiegel_2026.pdf) |
| Schwäbisch Hall | 08127076 | 42.705 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://buergerservice.schwaebischhall.de/kontakt-info/faq) |
| Kirchheim unter Teck | 08116033 | 42.382 | qualifiziert | regression | frei | 2028-11-30 | verboten (Speicherverbot) | [Quelle](https://www.gutachterausschuss-lkes.de/fileadmin/Dateien/Website/Dateien/Mietspiegel/Qualifizierter_Mietspiegel_2026_ZV_GuA_im_LKR_ES.pdf) |
| Schorndorf | 08119067 | 41.469 | qualifiziert | regression | frei | 2027-07-14 | verboten (Speicherverbot) | [Quelle](https://www.schorndorf.de/ceasy/resource/?id=25691&download=1) |
| Leinfelden-Echterdingen | 08116078 | 41.448 | qualifiziert | regression | frei |  | fertig | [Quelle](https://a.storyblok.com/f/330605/x/e3fc3147b4/mietspiegelfilderstadt_le-2026.pdf) |
| Nürtingen | 08116049 | 40.898 | qualifiziert | regression | frei | 2028-11-30 | verboten (Speicherverbot) | [Quelle](https://www.gutachterausschuss-lkes.de/fileadmin/Dateien/Website/Dateien/Mietspiegel/Qualifizierter_Mietspiegel_2026_ZV_GuA_im_LKR_ES.pdf) |
| Ostfildern | 08116080 | 39.794 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.ostfildern.de/leistung/Mietspiegel-service2859) |
| Kehl | 08317057 | 39.708 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Backnang | 08119008 | 38.818 | einfach | regression | frei |  | verboten (Speicherverbot) | [Quelle](https://www.backnang.de/site/Backnang-Internet/get/documents_E-2047438179/backnang/dictionaries/Service/mietspiegel/2025_Backnang-Mietspiegel.pdf) |
| Ettlingen | 08215017 | 38.578 | qualifiziert | regression | frei | 2028-12-31 | verboten (Speicherverbot) | [Quelle](https://www.ettlingen.de/site/Ettlingen-2021/get/documents_E2118361863/ettlingen/ettlingen/LV/Ettlingen_2025_Mietspiegelbrosch%C3%BCre.pdf) |
| Sinsheim | 08226085 | 37.105 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Tuttlingen | 08327050 | 37.093 | qualifiziert | tabelle | frei | 2028-07-27 | fertig | [Quelle](https://www.tuttlingen.de/ceasy/resource/?id=34333&download=1) |
| Crailsheim | 08127014 | 35.905 | einfach | regression | frei |  | verboten (Speicherverbot) | [Quelle](https://www.crailsheim.de/site/Crailsheim/get/documents_E93754893/crailsheim/Dateien_Crailsheim/Rubrik%20Rathaus/Stadtentwicklung/Mietspiegel/Brosch%C3%BCre_Mietspiegel.pdf) |
| Balingen | 08417002 | 35.744 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.balingen.de/gutachterausschuss) |
| Rheinfelden (Baden) | 08336069 | 34.788 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Biberach an der Riß | 08426021 | 34.275 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.biberach-riss.de/PDF/Mietspiegel_der_Stadt_Biberach.PDF?ObjSvrID=451&ObjID=258&ObjLa=1&Ext=PDF&WTR=1&_ts=1719552065) |
| Herrenberg | 08115021 | 34.167 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Kornwestheim | 08118046 | 34.149 | qualifiziert | regression | frei | 2027-07-31 | verboten (Speicherverbot) | [Quelle](https://www.kornwestheim.de/site/Kornwestheim_Internet/get/documents_E-509986324/kornwestheim/Kornwestheim_Mediathek/FB%208/250515_mietspiegel_2025_Entwurf_einzelseiten.pdf) |
| Weil am Rhein | 08336091 | 32.361 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Radolfzell am Bodensee | 08335063 | 31.734 | qualifiziert | regression | frei | 2026-05-17 | verboten (Speicherverbot) | [Quelle](https://www.radolfzell.de/resources/01%20Website/Unterseiten/04%20Wirtschaft%20und%20Bauen/Bauen%20%26%20Wohnen/Qualifizierter%20Mietspiegel/Qualifizierter%20Mietspiegel%20Radolfzell%202024.pdf) |
| Bretten | 08215007 | 30.312 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Winnenden | 08119085 | 29.844 | qualifiziert | regression | frei | 2027-10-31 | verboten (Speicherverbot) | [Quelle](https://www.winnenden.de/site/Winnenden-2025/get/params_E468423338/24507676/Stadt%20Winnenden_Mietspiegel_2025.pdf) |
| Emmendingen | 08316011 | 29.530 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Gaggenau | 08216015 | 29.394 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Vaihingen an der Enz | 08118073 | 28.558 | einfach | punkte | frei |  | ohne Datei: Raster lokal (Dateien/Mietspiegel-Kalibrierung/raster/08118073.json, nie git, auf Staging  | [Quelle](https://www.vaihingen.de/fileadmin/Dateien/Dateien/Mietspiegel/Mietspiegel_Vaihingen_2026.pdf) |
| Bühl | 08216007 | 28.433 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.buehl.de/de/Stadt-Buerger/Leben-in-Buehl/Bauen-und-Wohnen) |
| Wangen im Allgäu | 08436081 | 28.412 | qualifiziert | regression | frei | 2027-07-31 | verboten (Speicherverbot) | [Quelle](https://www.wangen.de/fileadmin/1_Wangen.de/2_B%C3%BCrger/1_Leben_in_Wangen/1_-_Bauen_und_Wohnen/Dokumentbibliothek/Wangen_2025_Mietspiegel_Fortschreibung.pdf) |
| Wiesloch | 08226098 | 27.911 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.wiesloch.de/bauen--stadtentwicklung/bauen/gutachterausschuss) |
| Geislingen an der Steige | 08117024 | 27.781 | einfach | punkte | frei |  | ohne Datei: Raster lokal (Dateien/Mietspiegel-Kalibrierung/raster/08117024.json, nie git, auf Staging  | [Quelle](https://www.geislingen.de/fileadmin/Dateien/Dateien/PDF-Dateien/Gutachterausschuss/2025/Mietspiegel_Geislingen_Steige_2025.pdf) |
| Ehingen (Donau) | 08425033 | 27.700 | qualifiziert | regression | frei |  | verboten (Speicherverbot) | [Quelle](https://www.ehingen.de/fileadmin/Dateien/Cross7/Vorseite/Services_BW/Burgerserviceportal/Wohnen_%26_Bauen/Themenubersicht/Mietspiegel/Mietspiegelbroschure_Ehingen_2026.pdf) |
| Weinstadt | 08119091 | 26.926 | einfach | punkte | frei |  | ohne Datei: Raster lokal (Dateien/Mietspiegel-Kalibrierung/raster/08119091.json, nie git, auf Staging  | [Quelle](https://www.weinstadt.de/ceasy/resource/?id=14683&download=1) |
| Achern | 08317001 | 26.873 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.achern.de/de/Rathaus/Buergerservice-A-Z/Lebenslagen/Lebenslage?view=publish&item=situation&id=443) |
| Leimen | 08226041 | 26.815 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Mühlacker | 08236040 | 26.793 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Neckarsulm | 08125065 | 26.431 | einfach | regression | frei |  | verboten (Speicherverbot) | [Quelle](https://www.neckarsulm.de/site/Neckarsulm-2022/get/params_E-1939337566_Dattachment/1707545/Mietspiegel_Neckarsulm%202026.pdf) |
| Remseck am Neckar | 08118081 | 26.089 | einfach | punkte | frei |  | ohne Datei: Raster lokal (Dateien/Mietspiegel-Kalibrierung/raster/08118081.json, nie git, auf Staging  | [Quelle](https://www.stadt-remseck.de/resources/01%20Website/Unterseiten/05%20Kultur%20%26%20Leben%20%26%20Wohnen/Bauen%26Wohnen/Wohnen%2C%20Mieten%20%26%20Vermieten/Mietspiegel_Remseck_am_Neckar_2026.pdf) |
| Öhringen | 08126066 | 25.871 | qualifiziert | regression | frei | 2028-11-30 | verboten (Speicherverbot) | [Quelle](https://www.oehringen.de/fileadmin/Dateien/Cross7/Startseite/Leben_%26_Wohnen/Gutachterausschuss/Mietspiegel_fur_Wohngebaude/Ohringen_Mietspiegel_2026_1.12.2026-1796110533.pdf) |
| Horb am Neckar | 08237040 | 25.687 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Stutensee | 08215109 | 25.422 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.stutensee.de/Immobilienangebote) |
| Waldshut-Tiengen | 08337126 | 25.084 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.waldshut-tiengen.de/fileadmin/Dateien/Bilder/Stadtverwaltung/Mietspiegel_WT.pdf) |
| Weingarten | 08436082 | 25.034 | qualifiziert | regression | frei |  | verboten (Speicherverbot) | [Quelle](https://www.stadt-weingarten.de/site/Weingarten-2023/get/documents_E-746417807/weingarten/Weingarten_Mediathek/Service%20%26%20Verwaltung/B%C3%BCrgerservice/Mietspiegel%202026%20Brosch%C3%BCre.pdf) |
| Rottweil | 08325049 | 25.001 | einfach | tabelle | frei | 2027-02 | ohne Datei: Verbands-Mietwerttabelle (Haus- und Grundeigentümerverein und Mieterverein Rottweil im Ein | [Quelle](https://www.rottweil.de/ceasy/serve/usage/main.php?view=publish&item=form&id=161) |
| Calw | 08235085 | 24.750 | einfach | punkte | frei |  | ohne Datei: Raster lokal (Dateien/Mietspiegel-Kalibrierung/raster/08235085.json, nie git, auf Staging  | [Quelle](https://www.gutachterausschuss-calw.de/wp-content/uploads/2026/06/Mietspiegel_Calw_2026.pdf) |
| Ellwangen (Jagst) | 08136019 | 24.589 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Freudenstadt | 08237028 | 24.537 | einfach | regression | frei |  | verboten (Speicherverbot) | [Quelle](https://www.freudenstadt.de/ceasy/resource/?id=9615&download=1) |
| Mosbach | 08225058 | 24.393 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.mosbach.de/stadt-und-verwaltung/stadtportraet/daten+_+fakten) |
| Leutkirch im Allgäu | 08436055 | 24.325 | qualifiziert | regression | frei | 2027-07-31 | verboten (Speicherverbot) | [Quelle](https://www.leutkirch.de/ceasy/resource/?id=35853&download=1) |
| Bad Mergentheim | 08128007 | 24.084 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Nagold | 08235046 | 23.813 | qualifiziert | regression | frei | 2027-07-31 | verboten (Speicherverbot) | [Quelle](https://www.nagold.de/ceasy/resource/?id=26966&download=1) |
| Metzingen | 08415050 | 23.305 | qualifiziert | regression | frei |  | fertig | [Quelle](https://www.metzingen.de/resources/01%20Website/Unterseiten/Wirtschaftsf%C3%B6rderung/Wohnen%20und%20Mieten/Mietspiegel%20Metzingen%202026.pdf) |
| Laupheim | 08426070 | 22.839 | qualifiziert | regression | frei | 2028-03-31 | verboten (Speicherverbot) | [Quelle](https://www.laupheim.de/fileadmin/Dateien/Dateien/Baudezernat/Mietspiegel/2026-05_Mietspiegel_Laupheim_2026.pdf) |
| Wertheim | 08128131 | 22.808 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Eppingen | 08125026 | 22.796 | qualifiziert | regression | frei | 2028-05-18 | verboten (Speicherverbot) | [Quelle](https://www.eppingen.de/fileadmin/Website/Dateien/Stadtentwicklung___Bauen/Gutachterausschuss/Mietspiegel_S%C3%BCdwestlicher_Landkreis_Heilbronn_03.06.2026.pdf) |
| Überlingen | 08435059 | 22.735 | qualifiziert | regression | frei | 2028-07-31 | verboten (Speicherverbot) | [Quelle](https://cms.ueberlingen.de/mediamanager/2026/07/berlingen-mietspiegel-2026-fortschreibung-endversion.pdf) |
| Bad Rappenau | 08125006 | 22.728 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.badrappenau.de/wirtschaft/bauen-und-wohnen/mietspiegel) |
| Ditzingen | 08118011 | 22.551 | einfach | punkte | frei |  | ohne Datei: Raster lokal (Dateien/Mietspiegel-Kalibrierung/raster/08118011.json, nie git, auf Staging  | [Quelle](https://www.ditzingen.de/fileadmin/Dateien/Cross7/Startseite/Leben_%26_Wohnen/Wohnen/Mietspiegel/Mietspiegel_Ditzingen_2026.pdf) |
| Waghäusel | 08215106 | 22.301 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Eislingen/Fils | 08117019 | 22.168 | qualifiziert | regression | frei | 2028-01-31 | verboten (Speicherverbot) | [Quelle](https://www.eislingen.de/ceasy/resource/?id=24942&download=1) |
| Schwetzingen | 08226084 | 21.767 | einfach | punkte | frei |  | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://www.hockenheim.de/site/Hockenheim/get/params_E639528925_Dattachment/1628441/Mietu%CC%88bersicht%20als%20Mietspiegel%20anerkannt.pdf) |
| Donaueschingen | 08326012 | 21.734 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Waldkirch | 08316056 | 21.725 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Mössingen | 08416025 | 21.658 | einfach | punkte | frei |  | ohne Datei: Raster lokal (Dateien/Mietspiegel-Kalibrierung/raster/08416025.json, nie git, auf Staging  | [Quelle](http://www.mietspiegel-moessingen.de/Mietspiegel_Moessingen_2025.pdf) |
| Hockenheim | 08226032 | 21.623 | einfach | punkte | frei |  | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://www.hockenheim.de/site/Hockenheim/get/params_E639528925_Dattachment/1628441/Mietu%CC%88bersicht%20als%20Mietspiegel%20anerkannt.pdf) |
| Bad Krozingen | 08315006 | 21.620 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Rheinstetten | 08215108 | 21.267 | einfach | regression | frei |  | verboten (Speicherverbot) | [Quelle](https://www.rheinstetten.de/site/Rheinstetten/get/params_E1004696904/1995458/mietspiegelbroschuere_rheinstetten_2022.pdf) |
| Bad Waldsee | 08436009 | 20.838 | qualifiziert | regression | frei | 2027-07-31 | verboten (Speicherverbot) | [Quelle](https://www.bad-waldsee.de/fileadmin/Dateien/Website/Dateien/Buerger/Bauen___Wohnen/2025-07-31_01_Bad_Waldsee_2025_Mietspiegel_V0__clean.pdf) |
| Tettnang | 08435057 | 20.522 | qualifiziert | regression | frei | 2028-07-31 | verboten (Speicherverbot) | [Quelle](https://www.tettnang.de/de/entwickeln/gutachterausschuss/mietpreisspiegel/tettnang-2026-mietspiegel.pdf?cid=15zj) |
| Schramberg | 08325053 | 20.415 | qualifiziert | regression | frei | 2028-05-31 | verboten (Speicherverbot) | [Quelle](https://www.hardt-online.de/fileadmin/Website/Dateien/Wohnen_und_Leben/Mietspiegel/Schramberg_2026_Mietspiegel_V7.pdf) |
| Müllheim im Markgräflerland | 08315074 | 20.241 | qualifiziert | regression | frei | 2027-12-31 | verboten (Speicherverbot) | [Quelle](https://www.muellheim.de/media/mietspiegel-stadt-muellheim-i-m-2025.pdf) |
| Schopfheim | 08336081 | 20.198 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Pfullingen | 08415059 | 20.032 | einfach | punkte | frei |  | ohne Datei: Raster lokal (Dateien/Mietspiegel-Kalibrierung/raster/08415059.json, nie git, auf Staging  | [Quelle](https://www.mietspiegel-pfullingen.de/Mietspiegel_Pfullingen_2025.pdf) |
| Eppelheim | 08226018 | 15.663 | einfach | punkte | frei |  | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://www.hockenheim.de/site/Hockenheim/get/params_E639528925_Dattachment/1628441/Mietu%CC%88bersicht%20als%20Mietspiegel%20anerkannt.pdf) |
| Brühl | 08226009 | 14.328 | einfach | punkte | frei |  | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://www.hockenheim.de/site/Hockenheim/get/params_E639528925_Dattachment/1628441/Mietu%CC%88bersicht%20als%20Mietspiegel%20anerkannt.pdf) |
| Ketsch | 08226037 | 13.117 | einfach | punkte | frei |  | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://www.hockenheim.de/site/Hockenheim/get/params_E639528925_Dattachment/1628441/Mietu%CC%88bersicht%20als%20Mietspiegel%20anerkannt.pdf) |
| Oftersheim | 08226062 | 12.272 | einfach | punkte | frei |  | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://www.hockenheim.de/site/Hockenheim/get/params_E639528925_Dattachment/1628441/Mietu%CC%88bersicht%20als%20Mietspiegel%20anerkannt.pdf) |
| Plankstadt | 08226063 | 10.644 | einfach | punkte | frei |  | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://www.hockenheim.de/site/Hockenheim/get/params_E639528925_Dattachment/1628441/Mietu%CC%88bersicht%20als%20Mietspiegel%20anerkannt.pdf) |
| Allensbach | 08335002 | 7.353 | qualifiziert | regression | frei 5,00 € Schutzgebühr Druckfassung | 2027-11-30 | verboten (Speicherverbot) | [Quelle](https://www.konstanz.de/site/Konstanz/get/params_E754801905_Dattachment/725454/Gemeinsamer%20Mietspiegel%20Konstanz%20Allensbach%20Reichenau%202025.pdf) |
| Altlußheim | 08226003 | 6.317 | einfach | punkte | frei |  | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://www.hockenheim.de/site/Hockenheim/get/params_E639528925_Dattachment/1628441/Mietu%CC%88bersicht%20als%20Mietspiegel%20anerkannt.pdf) |
| Reichenau | 08335066 | 5.189 | qualifiziert | regression | frei 5,00 € Schutzgebühr Druckfassung | 2027-11-30 | verboten (Speicherverbot) | [Quelle](https://www.konstanz.de/site/Konstanz/get/params_E754801905_Dattachment/725454/Gemeinsamer%20Mietspiegel%20Konstanz%20Allensbach%20Reichenau%202025.pdf) |

### Bayern · 79 Gemeinden · gesperrt 5, verboten 23, fertig 10, unklar 29, kein 12

| Gemeinde | AGS | Einwohner | Art | Form | Zugang | gültig bis | Status | Link |
|---|---|---:|---|---|---|---|---|---|
| München | 09162000 | 1.505.005 | qualifiziert | tabelle | frei Broschüre kostenlos | nächste 2027 | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://stadt.muenchen.de/infos/mietspiegel.html) |
| Nürnberg | 09564000 | 529.508 | qualifiziert | regression |  | 2028-07-31 | verboten (Speicherverbot) | [Quelle](https://www.nuernberg.de/imperia/md/wohnen/dokumente/20260729_nurnberg_2026_dokumentation_v5_clean.pdf) |
| Augsburg | 09761000 | 301.105 | qualifiziert | regression |  | 2027-11-30 | verboten (Speicherverbot) | [Quelle](https://www.augsburg.de/fileadmin/user_upload/buergerservice_rathaus/wohnen_bauen/mietspiegel/Augsburg_2025_Dokumentation_V6_inkl_Fragebogen.pdf) |
| Regensburg | 09362000 | 151.389 | qualifiziert | regression | frei |  | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://www.regensburg.de/fm/RBG_INTER1S_VM.a.253.de/r_upload/mietspiegel-2026.pdf) |
| Ingolstadt | 09161000 | 141.185 | qualifiziert | regression | frei | 2027-10-31 | verboten (Speicherverbot) | [Quelle](https://www.ingolstadt.de/mietspiegel) |
| Würzburg | 09663000 | 133.258 | qualifiziert | regression | frei Broschüre kostenfrei im Rathaus | 2027-08-31 | verboten (Speicherverbot) | [Quelle](https://www.wuerzburg.de/media/www.wuerzburg.de/org/med_516999/583625_mietspiegel_2025_digital.pdf) |
| Fürth | 09563000 | 132.036 | qualifiziert | regression | frei 3,00 € Schutzgebühr Druckexemplar (PDF kostenlos) |  | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://www.fuerth.de/fileadmin/redaktion/02-Bauen-Mobilitaet/02-Dokumente-Allgemein/Mietspiegel-Stadt-Fuerth-2025.pdf) |
| Erlangen | 09562000 | 115.928 | qualifiziert | regression | frei | nächste 2027 | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://erlangen.de/uwao-api/faila/files/bypath/Dokumente/Statistik/Mietspiegel/er_mietspiegel_2025.pdf) |
| Bamberg | 09461000 | 77.150 | qualifiziert | regression | frei | 2028-03-31 | fertig | [Quelle](https://www.stadt.bamberg.de/mietspiegel) |
| Aschaffenburg | 09661000 | 73.091 | qualifiziert | regression | frei |  | verboten (Speicherverbot) | [Quelle](https://www.aschaffenburg.de/loadDocument.phtml?FID=4173.3006.1&Ext=PDF) |
| Bayreuth | 09462000 | 72.940 | qualifiziert | regression | frei | 2028-04-30 | fertig | [Quelle](https://www.bayreuth.de/wp-content/uploads/2026/04/Bayreuther-Mietspiegelbroschuere-2026.pdf) |
| Landshut | 09261000 | 71.863 | qualifiziert | regression |  | 2027-02-28 | verboten (Speicherverbot) | [Quelle](https://landshut.de/news/bauenentwicklung/neuer-mietspiegel-ab-sofort-erhaeltlich) |
| Kempten (Allgäu) | 09763000 | 67.645 | qualifiziert | tabelle | frei | 2027-05-31 | fertig | [Quelle](https://kempten.de/file/Mietspiegelbrosch%c3%bcre%202025.pdf) |
| Rosenheim | 09163000 | 65.274 | qualifiziert | regression | frei |  | fertig | [Quelle](https://www.rosenheim.de/fileadmin/Buergerservice/Planen_und_Bauen/Mietspiegel/Mietspiegeldokumentation_Rosenheim_2025.pdf) |
| Neu-Ulm | 09775135 | 62.641 | qualifiziert | regression | frei | 2027-11-11 | verboten (Speicherverbot) | [Quelle](https://nu.neu-ulm.de/buerger-service/leben-in-neu-ulm/bauen-und-wohnen/mietspiegel) |
| Schweinfurt | 09662000 | 54.481 | einfach | tabelle | frei 5,00 € Schutzgebühr für Druckexemplar (PDF kostenlos) | nächste 2027-02-01 | fertig | [Quelle](https://www.schweinfurt.de/media/www.schweinfurt.de/org/med_6487/47489_mietspiegel_2025.pdf) |
| Passau | 09262000 | 53.039 | qualifiziert | regression | frei |  | verboten (Speicherverbot) | [Quelle](https://www.passau.de/bauen-umwelt/bauen-wohnen/mietspiegel/) |
| Straubing | 09263000 | 49.002 | qualifiziert | unbekannt | frei | 2028-03-31 | verboten (Speicherverbot) | [Quelle](https://www.straubing.de/media/www.straubing.de/org/med_1963/8520_straubing_2026_dokumentation_v6_clean_inkl_fragebogen.pdf) |
| Freising | 09178124 | 48.928 | qualifiziert | regression | frei | 2028-02-29 | verboten (Speicherverbot) | [Quelle](https://www.freising.de/media/user_upload/66_Wirtschaftsfoerderung_Liegenschaften/6610_pdf_Files/Mietspiegel/mietspiegel-stadt-freising-2026.pdf) |
| Dachau | 09174115 | 47.138 | qualifiziert | regression | frei | 2028-04-30 | verboten (Speicherverbot) | [Quelle](https://www.dachau.de/wp-content/uploads/2026/04/Mietspiegelbroschuere-Dachau-2026_Maerz.pdf) |
| Hof | 09464000 | 46.778 | qualifiziert | regression | frei |  | fertig | [Quelle](https://www.hof.de/fileadmin/user_upload/pdf/Soziales/stadt-hof-qualifizierter-mietspiegel-2026.pdf) |
| Kaufbeuren | 09762000 | 46.193 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Memmingen | 09764000 | 44.192 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Amberg | 09361000 | 42.553 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Weiden in der Oberpfalz | 09363000 | 42.453 | qualifiziert | unbekannt | frei |  | verboten (Speicherverbot) | [Quelle](https://www.weiden.de/fileadmin/user_upload/D_Wirtschaft-Planen-Bauen/D07_Stadtplanung/Gutachterauschuss/msp_broschuere.pdf) |
| Neumarkt in der Oberpfalz | 09373147 | 41.258 | qualifiziert | regression | frei |  | verboten (Speicherverbot) | [Quelle](https://www.neumarkt.de/media/14603/neumarkt_2026_mietspiegel_v2_clean.pdf) |
| Coburg | 09463000 | 41.064 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.coburg.de/vv/leistungen/dienstleistungen/Mieter-Informationen-ueber-Rechte-und-Hilfen.php) |
| Germering | 09179123 | 40.916 | qualifiziert | regression | frei |  | fertig | [Quelle](https://www.germering.de/germering/site.nsf/gfx/med_DOME-DVKB5B_2AABDE/$file/Mietspiegel_Germering%202026.pdf) |
| Schwabach | 09565000 | 40.835 | qualifiziert | regression | frei |  | verboten (Speicherverbot) | [Quelle](https://www.schwabach.de/images/referate/referat_4/downloads/Wohnbaufoerderung/Mietspiegel/2024/2024_Mietspiegel_Schwabach.pdf) |
| Ansbach | 09561000 | 40.742 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.ansbach.de/B%C3%BCrger/Bauen-Wohnen/Mietpreise-in-Ansbach-/) |
| Fürstenfeldbruck | 09179121 | 37.666 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Erding | 09177117 | 37.171 | qualifiziert | regression | frei |  | verboten (Speicherverbot) | [Quelle](https://www.erding.de/files/Erding/2024/Wirtschaft/pdfs/Mietspiegel%20Erding%202025.pdf) |
| Deggendorf | 09271119 | 35.044 | qualifiziert | regression | frei |  | fertig | [Quelle](https://service.deggendorf.de/formular-pdf/handreichung-qualifizierter-mietspiegel-stadt-deggendorf/) |
| Forchheim | 09474126 | 33.359 | keiner | unbekannt |  |  | kein Mietspiegel |  |
| Neuburg a. d. Donau | 09185149 | 30.039 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Friedberg | 09771130 | 29.980 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Schwandorf | 09376161 | 29.836 | keiner | unbekannt |  |  | kein Mietspiegel |  |
| Landsberg am Lech | 09181130 | 29.230 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Unterschleißheim | 09184149 | 28.193 | keiner | unbekannt |  |  | kein Mietspiegel |  |
| Garmisch-Partenkirchen | 09180117 | 28.088 | qualifiziert | online_rechner | online_rechner |  | verboten (Speicherverbot) | [Quelle](https://markt.gapa.de/wohnen-im-landkreis/) |
| Königsbrunn | 09772163 | 27.847 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Olching | 09179142 | 27.418 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Pfaffenhofen a.d.Ilm | 09186143 | 26.996 | qualifiziert | regression | frei | 2028-09-30 | verboten (Speicherverbot) | [Quelle](https://pfaffenhofen.de/dokumente/4640/PAF_mietspiegel_2026_DINA4_issuu-neu.pdf) |
| Unterhaching | 09184148 | 26.611 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Kulmbach | 09477128 | 26.511 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Zirndorf | 09573134 | 26.243 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.zirndorf.de/fileadmin/Dateien/01Website/Dateien/Mietspiegel/Zirndorfer_Mietspiegel_2024.pdf) |
| Lauf a.d.Pegnitz | 09574138 | 26.106 | einfach | tabelle | frei |  | verboten (Speicherverbot) | [Quelle](https://lauf.de/media/pdfs_downloads/finanzen_liegenschaften/mietenspiegel/mietenspiegel-2025.pdf?download=1) |
| Geretsried | 09173126 | 25.907 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Waldkraiburg | 09183148 | 25.851 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Lindau (Bodensee) | 09776116 | 25.702 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Roth | 09576143 | 25.473 | qualifiziert | regression | frei | 2027-06-30 | verboten (Speicherverbot) | [Quelle](https://www.stadt-roth.de/fileadmin/Website_2024/Dateien/Bauamt/20250708_Roth_2025_Mietspiegel_final.pdf) |
| Vaterstetten | 09175132 | 25.039 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Starnberg | 09188139 | 24.471 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.starnberg.de/buergerservice-verwaltung/was-erledige-ich-wo/leistungen/mietspiegel) |
| Herzogenaurach | 09572132 | 24.237 | qualifiziert | regression | frei |  | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://www.herzogenaurach.de/fileadmin/user_upload/Content/Planungsamt/Stadtentwicklung/Mietspiegel/Mietspiegelbroschuere_Herzogenaurach_Fortschreibung_2026.pdf) |
| Senden | 09775152 | 23.676 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Gersthofen | 09772147 | 23.409 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Weilheim i. OB | 09190157 | 23.406 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Bad Kissingen | 09672114 | 23.191 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Kitzingen | 09675141 | 23.028 | keiner | unbekannt |  |  | kein Mietspiegel |  |
| Neusäß | 09772184 | 23.026 | keiner | unbekannt |  |  | kein Mietspiegel |  |
| Haar | 09184123 | 22.934 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Ottobrunn | 09184136 | 22.729 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Mühldorf a. Inn | 09183128 | 22.624 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Aichach | 09771113 | 22.011 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Gauting | 09188120 | 21.684 | keiner | unbekannt |  |  | kein Mietspiegel |  |
| Sonthofen | 09780139 | 21.641 | qualifiziert | regression | frei | 2027-12-31 | verboten (Speicherverbot) | [Quelle](https://www.stadt-sonthofen.de/media/9402/mietspiegel_2026.pdf) |
| Karlsfeld | 09174126 | 21.425 | qualifiziert | regression | frei | 2028-03-31 | verboten (Speicherverbot) | [Quelle](https://www.karlsfeld.de/mietspiegelbroschuere-karlsfeld-2026) |
| Günzburg | 09774135 | 21.291 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Neufahrn bei Freising | 09178145 | 21.066 | keiner | unbekannt |  |  | kein Mietspiegel |  |
| Traunstein | 09189155 | 20.977 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.traunstein.com/assets/gutachterausschuss/auswertung_mieten_verkaufte_eigentumswohnungen.pdf) |
| Dingolfing | 09279112 | 20.890 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Puchheim | 09179145 | 20.858 | qualifiziert | regression | frei |  | verboten (Speicherverbot) | [Quelle](https://www.puchheim.de/puchheim/web.nsf/gfx/med_fdih-dcvbtm_2df0b3/$file/Mietspiegel%202024%20der%20Stadt%20Puchheim%20(g%C3%BCltig%20ab%201.%20Januar%202025).pdf) |
| Lichtenfels | 09478139 | 20.452 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Nördlingen | 09779194 | 20.442 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Traunreut | 09189154 | 20.381 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.traunstein.com/assets/gutachterausschuss/auswertung_mieten_verkaufte_eigentumswohnungen.pdf) |
| Moosburg an der Isar | 09178143 | 20.107 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Donauwörth | 09779131 | 20.024 | unklar | unbekannt |  |  | unklar, erst Art klären |  |
| Garching b. München | 09184119 | 17.656 | qualifiziert | tabelle | frei | 2028-11-30 | fertig | [Quelle](https://www.garching.de/Qualifizierter-Mietspiegel/_/Garching_2026_Mietspiegel_V10_clean.pdf) |
| Feucht | 09574123 | 13.714 | einfach | tabelle | frei |  | verboten (Speicherverbot) | [Quelle](https://www.feucht.de/fileadmin/Dateien/Dateien/Bauen_Wirtschaft_Umwelt/Mietspiegel/Feucht_2025_Mietspiegel_V2.pdf) |

## Region Ost (BE, BB, SN, ST, TH) · fertig 25, gesperrt 3, verboten 10, offen 1, kein 6, unklar 7, ohne_datei 2

### Berlin · 1 Gemeinden · fertig 1

| Gemeinde | AGS | Einwohner | Art | Form | Zugang | gültig bis | Status | Link |
|---|---|---:|---|---|---|---|---|---|
| Berlin | 11000000 | 3.685.265 | qualifiziert | tabelle | frei |  | fertig | [Quelle](https://www.berlin.de/sen/sbw/presse/pressemeldungen/pressemitteilung.1674998.php) |

### Brandenburg · 15 Gemeinden · fertig 8, gesperrt 1, verboten 1, offen 1, kein 2, unklar 1, ohne_datei 1

| Gemeinde | AGS | Einwohner | Art | Form | Zugang | gültig bis | Status | Link |
|---|---|---:|---|---|---|---|---|---|
| Potsdam | 12054000 | 184.754 | qualifiziert | tabelle | frei |  | fertig | [Quelle](https://www.potsdam.de/system/files/document/Mietspiegel_2026_A5_webdatei_neu.pdf) |
| Cottbus/Chóśebuz | 12052000 | 95.123 | qualifiziert | tabelle | frei | nächste 2026 | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://www.cottbus.de/verwaltung/gb-3/dz-3-1/fb-33-buergerservice/mietspiegel-2024-der-kreisfreien-stadt-cottbus-chosebuz/) |
| Brandenburg an der Havel | 12051000 | 74.113 | qualifiziert | tabelle | frei | 2028-06-29 | verboten (Speicherverbot) | [Quelle](https://www.stadt-brandenburg.de/fileadmin/pdf/12/Statistik/Mietspiegel_2026_Broschuere.pdf) |
| Frankfurt (Oder) | 12053000 | 57.107 | qualifiziert | tabelle | frei | 2028-01-31 | fertig | [Quelle](https://www.frankfurt-oder.de/Verwaltung-Stadtpolitik/Verwaltung/Stadtentwicklung/Wohnen-in-Frankfurt-Oder-/Mietspiegel/) |
| Oranienburg | 12065256 | 49.122 | qualifiziert | tabelle | frei |  | OFFEN | [Quelle](https://oranienburg.de/media/custom/2967_353_1.PDF?1524648103) |
| Falkensee | 12063080 | 45.720 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.falkensee.de/seite/552977/faq-h%C3%A4ufig-gestellte-fragen.html) |
| Bernau bei Berlin | 12060020 | 44.597 | unklar | unbekannt |  |  | unklar, erst Art klären | [Quelle](https://www.bernau.de/) |
| Eberswalde | 12060052 | 41.481 | einfach | tabelle | frei |  | ohne Datei: Stand 2016, seit Jahren nicht angepasst; Neuauflage in Prüfung | [Quelle](https://www.eberswalde.de/uploads/B%C3%BCrgerservice/Dienstleistungen/Mietspiegel_Eberswalde.pdf) |
| Königs Wusterhausen | 12061260 | 39.360 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://gutachterausschuss.brandenburg.de/sixcms/media.php/9/Mietauswertung_LDS_2022-2024.pdf) |
| Schwedt/Oder | 12073532 | 33.730 | qualifiziert | tabelle | frei | 2028-04-19 | fertig | [Quelle](https://www.schwedt.eu/media_fast/4/Mietspiegel_2026.pdf) |
| Ludwigsfelde | 12072240 | 29.514 | qualifiziert | tabelle | frei | 2028-11-14 | fertig | [Quelle](https://www.ludwigsfelde.de/wp-content/uploads/2026/11/Mietspiegel-2026.pdf) |
| Strausberg | 12064472 | 27.719 | qualifiziert | tabelle | frei | 2028-10-31 | fertig | [Quelle](https://www.stadt-strausberg.de/wp-content/uploads/2026/10/Angepasster-neunter-Mietspiegel_2026_final-1.pdf) |
| Teltow | 12069616 | 27.682 | qualifiziert | tabelle | frei |  | fertig | [Quelle](https://daten2.verwaltungsportal.de/dateien/seitengenerator/81095171b51384832e2face2346097f018268/Qualifizierter_Mietspiegel_Stadt_Teltow_2022.pdf) |
| Hennigsdorf | 12065136 | 26.677 | qualifiziert | tabelle | frei |  | fertig | [Quelle](https://www.hennigsdorf.de/media/custom/3590_5594_1.PDF) |
| Prenzlau | 12073452 | 18.928 | qualifiziert | tabelle | frei |  | fertig | [Quelle](https://www.prenzlau.eu/sixcms/media.php/54/Qualifizierter%20Prenzlauer%20Mietspiegel%202026%20Tabelle.pdf) |

### Sachsen · 18 Gemeinden · gesperrt 1, fertig 8, verboten 6, unklar 1, kein 2

| Gemeinde | AGS | Einwohner | Art | Form | Zugang | gültig bis | Status | Link |
|---|---|---:|---|---|---|---|---|---|
| Leipzig | 14713000 | 611.850 | qualifiziert | regression | frei Druckexemplar 5 € (Bürgerinformation); PDF und Online-Rechner kostenfrei | 2027-06-30 | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://www.leipzig.de/mietspiegel) |
| Dresden | 14612000 | 564.904 | qualifiziert | regression | frei PDF frei; Broschüre Schutzgebühr 2,00 € | 2026-12-31 | fertig | [Quelle](https://www.dresden.de/media/pdf/sozialamt/Mietspiegel_Dresden_2025.pdf) |
| Chemnitz | 14511000 | 245.618 | qualifiziert | regression | frei |  | verboten (Speicherverbot) | [Quelle](https://www.chemnitz.de/de/leben-in-chemnitz/lebenssituationen/bauen-und-wohnen/mietspiegel) |
| Zwickau | 14524330 | 87.410 | einfach | tabelle | frei |  | verboten (Speicherverbot) | [Quelle](https://www.zwickau.de/media/downloads/02_D2/05_ewo/Mietspiegel-2025_Web.pdf) |
| Plauen | 14523320 | 65.599 | qualifiziert | regression | frei |  | verboten (Speicherverbot) | [Quelle](https://www.plauen.de/loadDocument.phtml?FID=3317.10802.1&Ext=PDF) |
| Görlitz | 14626110 | 55.186 | qualifiziert | tabelle | frei |  | fertig | [Quelle](https://www.goerlitz.de/uploads/02-Buerger-Dokumente/Mietspiegelbroschuere_Goerlitz_2024.pdf) |
| Freiberg | 14522180 | 41.519 | qualifiziert | tabelle | frei | 2026-11-30 | verboten (Speicherverbot) | [Quelle](https://www.freiberg.de/fileadmin/Formulare_Markbl%C3%A4tter_Hinweise/Wohngeldbeh%C3%B6rde/Freiberg_2024_Mietspiegel.pdf) |
| Pirna | 14628270 | 40.128 | einfach | unbekannt | frei |  | verboten (Speicherverbot) | [Quelle](https://www.pirna.de/fileadmin/user_upload/5_Rathaus_Online/5.3_Dienstleistungen_A-Z/M/mietspiegel-pirna-wohnlage-kosten-wohnung-miete-hoehe-durchschnitt-2026.pdf) |
| Freital | 14628110 | 39.281 | unklar | unbekannt |  |  | unklar, erst Art klären | [Quelle](https://www.freital.de/?ffmod=suche&NavID=3303.1.1&such=Mietspiegel) |
| Bautzen | 14625020 | 37.566 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.bautzen.de/fileadmin/media/statistik_wahlen/8.-bautzener-mietspiegel.pdf) |
| Radebeul | 14627210 | 32.979 | einfach | tabelle | frei | 2027-12-30 | fertig | [Quelle](https://www.radebeul.de/radebeulmedia/Dokumente/Merk-und-Informationsblaetter/Mietspiegel/Wohnraummietspiegel-der-Grossen-Kreisstadt-Radebeul-2026.pdf) |
| Hoyerswerda | 14625240 | 30.759 | qualifiziert | regression | frei |  | verboten (Speicherverbot) | [Quelle](https://www.hoyerswerda.de/wp-content/uploads/2025/05/MietspiegelHoyerswerda2025-Broschuere25032025.pdf) |
| Riesa | 14627230 | 29.373 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.riesa.de/media/default/7_Formulare_Dokumente/Formularservice/Mietspiegel_2025.pdf) |
| Meißen | 14627140 | 28.753 | einfach | punkte | frei | 2027-06-30 | fertig | [Quelle](https://www.stadt-meissen.de/de/datei/anzeigen/id/41609,24/mietspiegel_fortgeschrieben_01_07_2025.pdf) |
| Grimma | 14729160 | 27.529 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.grimma.de/buergerservice/dienstleistungen/mietspiegel-900000526-0.html?myMedium=1) |
| Coswig | 14627010 | 20.479 | einfach | tabelle | frei | 2026-12-31 | fertig | [Quelle](https://www.coswig.de/de/mietspiegel.html?file=files%2Fcoswig%2Fstadtleben%2Fbauen_wohnen%2Fmietspiegel%2FMietspiegel_2025-26.pdf&cid=12439) |
| Reichenbach im Vogtland | 14523340 | 19.797 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.reichenbach-vogtland.de/stadt-buerger/stadtverwaltung/buergerservice-a-z/a-z-suche/m/mietspiegel/) |
| Annaberg-Buchholz | 14521020 | 18.815 | einfach | punkte | frei |  | fertig | [Quelle](https://www.annaberg-buchholz.de/stadtleben/planen_bauen_wohnen/Mietspiegel-Annaberg-Buchholz-2024.pdf) |

### Sachsen-Anhalt · 8 Gemeinden · verboten 3, unklar 1, kein 2, fertig 1, gesperrt 1

| Gemeinde | AGS | Einwohner | Art | Form | Zugang | gültig bis | Status | Link |
|---|---|---:|---|---|---|---|---|---|
| Magdeburg | 15003000 | 244.329 | qualifiziert | punkte | frei PDF frei; Broschüre Schutzgebühr 5 € | 2028-01-30 | verboten (Speicherverbot) | [Quelle](https://www.magdeburg.de/loadDocument.phtml?FID=698.19217.1&Ext=PDF) |
| Halle (Saale) | 15002000 | 226.767 | qualifiziert | regression | frei |  | verboten (Speicherverbot) | [Quelle](https://www.halle.de/fileadmin/Binaries/Publikationen/Stadtentwicklung/Mietspiegel/Mietspiegel_2026_2027_Broschuere_Korrektur.pdf) |
| Dessau-Roßlau | 15001000 | 75.402 | qualifiziert | tabelle | frei |  | verboten (Speicherverbot) | [Quelle](https://www.dessau-rosslau.de/fileadmin/Verwaltungsportal_Dessau-Rosslau/Soziales_Bildung/Soziale_Hilfen/Sozialhilfe/neu_ab_13.11.2023Patz/2025-12-Mietspiegelbroschuere-2026.pdf) |
| Lutherstadt Wittenberg | 15091375 | 45.249 | unklar | unbekannt |  |  | unklar, erst Art klären | [Quelle](https://www.wittenberg.de/) |
| Bitterfeld-Wolfen | 15082015 | 36.592 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://ratsinfo.bitterfeld-wolfen.de/getfile.asp?id=45231&type=do) |
| Merseburg | 15088220 | 34.392 | keiner | unbekannt |  |  | kein Mietspiegel | [Quelle](https://www.merseburg.de/de/aktuellesdetails/ob-mueller-bahr-wohnungsgipfel-in-merseburg-ist-geplant.html) |
| Naumburg (Saale) | 15084355 | 31.940 | qualifiziert | tabelle | frei | 2028-10-31 | fertig | [Quelle](https://www.naumburg.de/de/datei/anzeigen/id/109674,1164/fortschreibung_qualifizierter_mietspiegel_naumburg_+_bad_koesen_2026-2028.pdf) |
| Aschersleben | 15089015 | 25.647 | einfach | tabelle | frei | 2025-12-31 | Datei gesperrt (Rechtevorbehalt, nur Staging) | [Quelle](https://www.aschersleben.de/output/download.php?fid=3666.1137.1.PDF) |

### Thüringen · 12 Gemeinden · fertig 7, unklar 4, ohne_datei 1

| Gemeinde | AGS | Einwohner | Art | Form | Zugang | gültig bis | Status | Link |
|---|---|---:|---|---|---|---|---|---|
| Erfurt | 16051000 | 218.793 | einfach | tabelle | frei | 2027-06-30 | fertig | [Quelle](https://www.erfurt.de/mam/ef/service/mediathek/publikationen/2025/anlage_1_-_mietspiegel_2025.pdf) |
| Jena | 16053000 | 109.725 | einfach | tabelle | frei |  | fertig | [Quelle](https://service.jena.de/system/files/2026-09/Brosch%C3%BCre_2026_layout.pdf) |
| Gera | 16052000 | 95.608 | einfach | tabelle | frei |  | fertig | [Quelle](https://cms.gera.de/fileadmin/gera_de/Stadtverwaltung/3000/3100_Sozialamt/Dokumente/Dokumente/2026_Mietspiegel_Gera.pdf) |
| Weimar | 16055000 | 65.954 | einfach | tabelle | frei |  | fertig | [Quelle](https://stadt.weimar.de/datei/anzeigen/id/87907,48/20251231_mietspiegel_weimar_2025.pdf) |
| Gotha | 16067029 | 46.400 | unklar | unbekannt |  |  | unklar, erst Art klären | [Quelle](https://www.gotha.de/de/planen-bauen.html) |
| Nordhausen | 16062041 | 40.767 | unklar | unbekannt |  |  | unklar, erst Art klären | [Quelle](https://www.nordhausen.de/stadtratsinfo) |
| Eisenach | 16063105 | 40.747 | unklar | unbekannt |  |  | unklar, erst Art klären | [Quelle](https://www.eisenach.de/fileadmin/user_upload/Rathaus/Satzungen/Stadtrecht/Konzepte/Wohnungsmarktprognose.pdf) |
| Ilmenau | 16070029 | 38.834 | unklar | unbekannt |  |  | unklar, erst Art klären | [Quelle](https://www.ilmenau.de/de/suche/?search=Mietspiegel) |
| Suhl | 16054000 | 34.685 | einfach | tabelle | frei | 2027-12-31 | fertig | [Quelle](https://www.suhl.eu/_files/ugd/b4a114_6fe15c80d2e7451cb1cefd9c5257fd2b.pdf) |
| Altenburg | 16077001 | 31.093 | einfach | tabelle | frei | 2027-12-31 | ohne Datei: Raster lokal (Gruppe a: Stadt Herausgeberin, Rechtevorbehalt), nicht im Repo, Dateien/Miet | [Quelle](https://daten2.verwaltungsportal.de/dateien/seitengenerator/a0d633e23b179018d7369ddebd7a2c8f69729/Mietspiegel_2026_2027_II_1.pdf) |
| Saalfeld/Saale | 16073077 | 29.086 | einfach | regression | frei |  | fertig | [Quelle](https://www.saalfeld.de/files/19C94C37E9C/Ver%C3%B6ffentlichung%20Mietspiegel%202026.pdf) |
| Rudolstadt | 16073076 | 24.852 | einfach | tabelle | frei |  | fertig | [Quelle](https://www.rudolstadt.de/fileadmin/1_Leben/Bauen_Wohnen/Wohnungs-_Immobilienmarkt/Mietspiegel/Mietspiegel_120126.pdf) |

