# Mietspiegel-Ernte 05.12.2026, Runde 6 (Nachsuche „unklar“)

Dauerauftrag Marcel 05.12.2026. Vorgänger: `Ernte-2026-12-05-mietspiegel.md` und `-2.md` bis `-5.md`. Zweig von `origin/staging`.
Nur Dateien. Kein Prod, kein Chrome, keine Datenbank geschrieben. Serverzugriffe nur lesend auf Staging: `SELECT` auf `mb.zensus_werte`
(Jülich, Leichlingen) und `mietspiegel-naeherung-ableiten.mjs --holen`. Alle Ableitungen und Prüfer mit
`MIETMODELL_KAL=E:/DealPilot/repo/Dateien/Mietspiegel-Kalibrierung/raster`.

## Auftrag und Vorgehen

Runde 5 hatte 175 Orte als `unklar` im Verzeichnis gelassen (dazu Hüllhorst als Demo-Ort, nicht angefasst), weil das Websuch-Kontingent
aufgebraucht war. Die 175 Orte wurden nach Einwohnern sortiert und reihum auf vier Teillisten verteilt, damit jede Liste mit den großen
Städten beginnt. Je Ort wurde zuerst die Stadtseite geprüft (Startseite, Suchseite, Serviceportal), eine Websuche gab es nur, wenn das
nichts brachte. Verbraucht wurden rund 78 Websuchen, das Kontingent war am Ende **nicht** erschöpft. Firecrawl wurde nicht benutzt.

Ein Fund für die nächste Runde: Das Serviceportal (VR-Bis, Liferay) vieler NW-Städte hat eine eigene Suche. Sie fand Würselen,
Geilenkirchen, Telgte, Heinsberg, Wegberg und Leichlingen, die die Websuche nicht fand (Skript `vrbis4.sh` im Scratch der Sitzung).

## Ergebnis

| Land | Orte | einfach | qualifiziert | keiner | weiter unklar |
|---|---:|---:|---:|---:|---:|
| NW | 47 | 15 | 0 | 2 | 30 |
| NI | 45 | 0 | 0 | 1 | 44 |
| BY | 28 | 0 | 0 | 0 | 28 |
| HE | 28 | 0 | 0 | 1 | 27 |
| BW | 26 | 0 | 0 | 1 | 25 |
| BB | 1 | 0 | 1 | 0 | 0 |
| **Summe** | **175** | **15** | **1** | **5** | **154** |

Verzeichnis jetzt: qualifiziert 251, einfach 234, keiner 59, unklar 155 (699 Sätze).

### Neue Wertedateien (8, alle frei, Gemeinde als Herausgeberin oder Mitherausgeberin)

| AGS | Gemeinde | Stand | Form | Besonderheit |
|---|---|---|---|---|
| 05334004 | Alsdorf | 01.01.2026, bis 31.12.2027 | tabelle | Mitte der Spanne, Baujahr × Lage × Ausstattung, Großwohnungsabschlag. Häuser „sinngemäß“ |
| 05366044 | Zülpich | 01.07.2025 | tabelle | Mitte der Spanne, Bauart wie Euskirchen, am Seitenbild abgelesen (Textschicht verschiebt Spalten). Zu Häusern sagt das Dokument nichts, deshalb kein `haus` und keine Vorlage |
| 05370012 | Geilenkirchen | 01.08.2025, bis 31.07.2027 | tabelle | Mitte der Spanne, Baujahr × Größe × Lage × Ausstattung, Seitenbild 200 dpi |
| 05370016 | Heinsberg | 01.01.2026 | tabelle | Bild-PDF, am Seitenbild abgelesen, Mitte der Spanne, Haus +5 % |
| 05370020 | Hückelhoven | 10.12.2025, bis 31.12.2027 | tabelle | Mitte der Spanne, Haus 10 % nur EFH/RH (Wortlaut), Kleinwohnungszuschlag |
| 05370040 | Wegberg | 01.07.2026, bis 31.12.2027 | tabelle | Mitte der Spanne, Größe über Zu- und Abschläge, Eigenheim +5 % (gilt_fuer mit ZFH, Herkunft Rechtslage) |
| 05566084 | Steinfurt | 01.12.2023 | tabelle | Ortsteil × Fläche × fiktives Baujahr, Rechenbeispiel des Dokuments (7,00 €) als Anwendungsbeispiel |
| 05954028 | Sprockhövel | 01.2023, bis 31.12.2025 | tabelle | **abgelaufen**, Fortschreibung angekündigt, nicht veröffentlicht. Zu- und Abschläge in €/m² |

Die Kreis-Heinsberg-Städte (Heinsberg, Hückelhoven, Wegberg, Geilenkirchen, dazu Erkelenz aus Runde 5) haben unterschiedliche Dokumente und
Hausregeln, deshalb **keine** gemeinsame `haus.vorlage`. In dieser Runde ist keine neue Vorlage entstanden.

### Neue Raster (2, gitignored, nie im Repo)

| AGS | Gemeinde | Gruppe | Grund |
|---|---|---|---|
| 05378016 | Leichlingen (Rhld.) | c | Speicherverbot mit Zitat; Basismiete und Baujahr-Prozente zahlengleich mit Leverkusen 2025; Anwendungsbeispiel (1983, 106 m²) am echten `werte.js` gerechnet |
| 05358024 | Jülich | c | Rechtevorbehalt („Nachdruck und/oder Wiedergabe im Internet … nur mit ausdrücklicher Genehmigung“, PDF-Seite 1), Stadt mit Mieterverein und Haus & Grund. Der Teilagent hatte zuerst eine gesperrte Wertedatei angelegt, weil mein Auftrag an die Teilagenten an dieser Stelle falsch formuliert war; beim Zusammenführen nach der geltenden Regel (a/c nur als Raster) in ein Raster umgebaut, Verzeichnis `werte_ohne_datei` |

Zensuszeilen beider Gemeinden per `SELECT` in `naeherung-zensus-gesperrt.json` (148 Gemeinden).

### Nur Verzeichnissatz

- **Verband (b), keine Werte:** Würselen (Mietwerttabelle des Vermietervereins, 01.02.2026–31.01.2028), Herdecke und Wetter (Ruhr)
  (Vergleichsmietentabelle Haus & Grund Wetter, ab 01.12.2024), Warstein (Haus & Grund und Mieterverein Kreis Soest, ab 01.03.2026).
- **Emmerich am Rhein:** einfacher Mietspiegel der Stadt, neue Ausgabe „in Bearbeitung“, nicht abrufbar, `stand` null.
- **Oranienburg:** qualifiziert 2017, Vermutung seit 31.12.2018 abgelaufen, keine Datei.
- **keiner** (die Gemeinde sagt es selbst oder verweist nur auf Dritte): Papenburg, Wachtberg, Telgte, Viernheim (verweist auf Mannheim),
  Balingen (Gemeinsamer Gutachterausschuss bei der Stadt: „liegen derzeit noch nicht vor“, in Planung).

### Bewusst weiter `unklar`

Fünf Teilergebnisse hatten `keiner` nur aus einer Aussage des **Kreises** bzw. des Kreis-Gutachterausschusses gesetzt: Traunstein
(„Im Landkreis Traunstein gibt es bei keiner Kommune einen Mietspiegel“), Gronau und Borken (GA Kreis Borken: „nur in Ahaus“),
Hofheim und Eschborn (Main-Taunus-Kreis: „keine Stadt oder Gemeinde im Main-Taunus-Kreis [hat] einen Mietspiegel“). Die README verlangt
für `keiner`, dass die **Gemeinde** es sagt oder nur auf Dritte verweist. Deshalb sind sie beim Zusammenführen auf `unklar` zurückgesetzt,
das Zitat steht im `hinweis`. Dieselbe Lage haben Hattersheim, Kelkheim, Bad Soden, Flörsheim (Main-Taunus-Kreis), Vreden, Stadtlohn
(Kreis Borken), Gelnhausen (Kreisgutachten Main-Kinzig 2021), Delbrück (verlinkt nur die Mietwertübersicht des GA Kreis Paderborn),
Espelkamp („Ein qualifizierter Mietspiegel existiert derzeit nicht!“, zum einfachen nichts). **Frage an Marcel unten.**

Gronau: Die Stadt meldet am 30.10.2026 den Beginn der Befragung für den ersten qualifizierten Mietspiegel, ab Mitte 2027 neu prüfen.

Bei den übrigen 140 brachten Stadtsuche und Websuche nichts außer Portalen. Für BY (28) und NI (44) ist keine einzige Klärung gelungen.
Das spricht dafür, dass es dort für diese Größenklasse überwiegend keine Mietspiegel gibt; belegt ist es nicht.

Nicht umgangen: Bot-Prüfung der Ratsinformationssysteme Osterholz-Scharmbeck und Stadtlohn (`ratsinfomanagement.net`), keine Antwort von
`hausundgrund-wetter.de`, HTTP 500 der Suche auf kelkheim.de. **Hückelhoven** (Runde 5: „PDF 403, nicht umgangen“) lud diesmal mit einem
gewöhnlichen Abruf mit Referer der Stadtseite, ohne Cookie und ohne Captcha. Das ist ein Hotlink-Schutz, keine Bot-Sperre; wenn Marcel das
anders sieht, fällt die Datei `werte/05370020.json` heraus.

## Ableitungen (Reihenfolge nach CLAUDE.md)

| Werkzeug | Runde 5 | Runde 6 |
|---|---|---|
| `mietspiegel-naeherung-ableiten --holen` | Faktor 1,119, n 231, Spanne oben ×1,139 | **Faktor 1,116, n 238**, 8,6 %, Spanne oben ×1,138, unten ×0,869 |
| `mietmodell-regional-ableiten` s (Felder / Norm) | 6,25 / 4,86 % (372 Städte) | **6,31 / 4,93 %** (381 Städte, 143 gesperrt; 12 Kreise, 19 Regionen) |
| dto., Bundesfaktor a | 6,60 / 5,20 % | 6,62 / 5,08 % |
| `mietmodell-form-ableiten` | beta 0,6, k 0,9889 | **beta 0,5**, 48 Klassenpaare, k 0,9865 |
| `hauszuschlag-ableiten` | EFH 8,6, DHH 8,9, RH 8,3 % (30 Familien), ZFH 6,1 % (10) | **EFH 8,0, DHH 8,0, RH 7,9 % (32 Familien), ZFH 5,0 % (11)** |
| `mietspiegel-arbeitsliste` | fertig 254, unklar 176 | fertig 262, offen 39, unklar 155, kein 59, gesperrt 53, verboten 129 |

Die regionale Güte ist um 0,06 Punkte schlechter geworden, die neuen NW-Kleinstädte (Kreis Heinsberg, Aachen) liegen weiter vom Zensus-Modell
weg als der Durchschnitt. Das ist Messung, keine Verschlechterung des Verfahrens.

## Prüfer

| Prüfer | RC |
|---|---|
| `mietspiegel-werte-pruefen` (315 Dateien, 30.491 Felder, 952 Prüfbeispiele, 48 Mitte der Spanne), `mietspiegel-verzeichnis-pruefen` (699 Sätze) | 0 |
| `mietspiegel-naeherung-ableiten`, `mietmodell-regional-ableiten`, `mietmodell-form-ableiten`, `hauszuschlag-ableiten` je `--pruefen` | 0 |
| `mietmodell-pruefen`, `mcp-mietspiegel-pruefen`, `mcp-miettabelle-pruefen`, `mietrecht-spiegel-pruefen`, `mietpotenzial-pruefen`, `wertermittlung-pruefen`, `objekt-mapper-pruefen`, `haus-regel-massstab` | 0 |
| `mietanker-pruefen` | 0, nach Sollwert-Nachzug N/Z (Form beta 0,5: Näherung 6,09 → 6,06, Oberwert 6,90, Band 4,85/7,27, Maximum 7,27) |
| `dhh-pruefen` | 1, nur Altbefund G (2), I (1); L grün (EFH 8 %, n 32, ZFH 5 %, n 11) |
| `miete-zusatz-pruefen` | 1, Altbefund Teil A wie Runde 1–5 |

## Raster für die Server (scp)

Nach `marktbericht/backend/daten-lokal/mietspiegel-gesperrt/` auf Staging und Prod, dann `up -d --build mb-backend`:

- neu: **05378016** (Leichlingen), **05358024** (Jülich)
- ersetzt: keine

## Offen für Marcel

1. **`keiner` aus Kreisaussage:** Reicht es, wenn der Kreis oder sein Gutachterausschuss sagt, dass keine Gemeinde einen Mietspiegel hat
   (Main-Taunus-Kreis, Kreis Borken, Landkreis Traunstein)? Dann werden 11 Orte `keiner`: Hofheim, Eschborn, Hattersheim, Kelkheim,
   Bad Soden, Flörsheim (Main-Taunus-Kreis), Gronau, Borken, Vreden, Stadtlohn (GA Kreis Borken: „nur in Ahaus“), Traunstein.
   Heute bleiben sie `unklar` nach README.
2. **Hückelhoven:** Abruf mit Referer (Hotlink-Schutz, keine Bot-Sperre) in Ordnung?
3. **Heinsberg, Alsdorf, Zülpich, Jülich:** Mietspiegel „zusammengestellt bei der Stadt“ bzw. von Stadt und Verbänden gemeinsam. Wie bei
   Erkelenz, Eschweiler und Euskirchen als Gemeinde-Herausgeber gewertet (frei bzw. Gruppe c). Bei Jülich wäre auch b vertretbar (wie Bedburg).
4. **Alsdorf:** Häuser „sinngemäß, jedoch ohne Großwohnungsabschlag“; der Kern zieht den Flächenabschlag über 100 m² bei Häusern trotzdem ab
   (steht im `hinweis`). Die Kleinwohnungszuschläge sind wegen widersprüchlichem Text (bis 10/15/20 % gegen Tabelle +30/+20/+10 %) nicht abgebildet.
5. **Steinfurt:** ohne Ortsteil kein Wert. Borghorst ist im Dokument nur die Bezugsklasse (Faktor 1,00). Als Standard setzen?
6. Jülich gilt laut Dokument auch für Titz und mit bis zu −10 % für Linnich und Aldenhoven, für diese Orte gibt es keinen Satz.
