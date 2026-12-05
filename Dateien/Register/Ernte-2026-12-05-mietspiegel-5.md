# Mietspiegel-Ernte 05.12.2026, Runde 5

Dauerauftrag Marcel 05.12.2026. Vorgänger: `Ernte-2026-12-05-mietspiegel.md`, `-2.md`, `-3.md`, `-4.md`. Zweig von `origin/staging`.
Nur Dateien. Kein Prod, kein Chrome, keine Datenbank geschrieben, keine Cookie- oder Bot-Sperre umgangen (403/401 und Bot-Prüfungen
sind als offen vermerkt). Serverzugriffe, alle nur lesend auf Staging: `SELECT` auf `mb.zensus_werte` (Magdeburg, 26 neue Raster-Gemeinden),
`SELECT` auf `mb.makro_werte` (Einwohner der Gemeinden, Kennzahl `bevoelkerung_gemeinde`, Stand 31.12.2025) und
`mietspiegel-naeherung-ableiten.mjs --holen`. Alle Ableitungen und Prüfer mit `MIETMODELL_KAL=E:/DealPilot/repo/Dateien/Mietspiegel-Kalibrierung/raster`.
`zensus-ergaenzen.mjs` und `sv-aktualisieren.mjs` nicht benutzt (schreiben in den Hauptarbeitsbaum), dieselbe Logik per Skript im Worktree.

## 1 · Magdeburg

- Zensuszeile (23 Zeilen) per `SELECT` in `naeherung-zensus-gesperrt.json`, Raster von `raster-wartet-zensus/` nach `raster/` (Ordner leer).
- Eintrag in `naeherung-speicherverbot.json` (Gruppe a, Speicherverbot S. 6): **q 0,985** (18 Felder, 0,89–1,08).
- **Lesart zur Prüfung:** Das Raster rechnet ohne Merkmale die Basis × Baualter (1965/60 m²: 5,28 €). Magdeburgs Basis ist eine Zuschlagsbasis
  (48 Merkmale ± €/m²), eine typische Wohnung mit Balkon usw. liegt höher (Berechnungsbeispiel 8,77 €). q 0,985 liegt deshalb unter dem
  typischen Verhältnis (sonst 1,05–1,25). Wenn Marcel das so sieht wie bei München (Grundpreis): `kalibrierung_merkmale` im Raster setzen
  (z. B. Balkon, Zentralheizung) oder `kalibrierung: false`. Nicht entschieden, nicht geändert.

## 2 · Systematische Suche 20.000–50.000 Einwohner

Gemeindeliste: `mb.makro_werte` (Staging, lesend), weil lokal keine Gemeindeliste mit Einwohnern liegt (nur Kreisebene `zensus2022_kreise.csv`).
In NW, NI, BW, BY, HE stehen 387 Gemeinden zwischen 20.000 und 50.000 Einwohnern; **282 ohne Verzeichnissatz oder mit abgelaufener Ausgabe**.
Alle 282 sind recherchiert (sechs Teillisten parallel) und stehen jetzt im Verzeichnis (421 → 699 Sätze; 278 neu, 3 ersetzt, Radolfzell bleibt).

| Land | Orte | qualifiziert | einfach | keiner | unklar | Wertedateien | Raster |
|---|---:|---:|---:|---:|---:|---:|---:|
| NW | 82 | 6 | 26 | 5 | 45 | 11 | 9 |
| NI | 56 | 1 | 5 | 5 | 45 | 3 | 1 |
| BW | 69 | 23 | 14 | 8 | 24 | 5 | 17 (2 zurückgestellt) |
| BY | 40 | 5 | 0 | 7 | 28 | 0 | 4 |
| HE | 35 | 0 | 0 | 7 | 28 | 0 | 0 |

**Einschränkung:** Das gemeinsame Websuch-Kontingent der Sitzung war nach rund einem Viertel aufgebraucht. Danach wurde nur noch auf den
Gemeindeseiten selbst gesucht. `unklar` heißt deshalb oft „nicht gefunden“, nicht „gibt es nicht“. Für 170 `unklar`-Sätze ist eine
Nachsuche mit frischem Kontingent sinnvoll (Liste: `art: unklar`, `quelle_geprueft_am: 2026-12-05`).

### Wertedateien (19, alle frei, Gemeinde bzw. Kreis/GAA als Herausgeber)

| AGS | Gemeinde | Form | Besonderheit |
|---|---|---|---|
| 05154012 | Geldern | tabelle | Vorlage `kreis-kleve` |
| 05154032 | Kevelaer | tabelle | Vorlage `kreis-kleve`, am Seitenbild abgelesen |
| 05370004 | Erkelenz | tabelle | Mitte der Spanne, Haus +5 % (Mitte von bis 10 %) |
| 05974040 | Soest | tabelle | Mitte der Spanne, Hausregel, Vorlage `kreis-soest` |
| 05566040 | Lengerich | regression | qualifiziert, Anwendungsbeispiel S. 13 (6,71) |
| 05562016 | Haltern am See | tabelle | Hausregel, Ausgabe bis 31.01.2027 |
| 05570028 | Oelde | tabelle | Mitte der Spanne, Stadt plant keinen Nachfolger |
| 05766044 | Lemgo | tabelle | Häuser zur Orientierung |
| 05562008 | Datteln | tabelle | Hausregel, Vorlage `kreis-recklinghausen-ostvest` |
| 05562036 | Waltrop | tabelle | Hausregel, Vorlage `kreis-recklinghausen-ostvest` |
| 05562028 | Oer-Erkenschwick | tabelle | Mitte der Spanne, Haus Orientierung (siehe Prüfer) |
| 03459024 | Melle | tabelle | Vorlage `kreis-osnabrueck` |
| 03459033 | Wallenhorst | tabelle | Vorlage `kreis-osnabrueck` |
| 03352062 | Geestland | tabelle | Kreis-Mietspiegel Cuxhaven (Herausgeber Verbände, vom Landkreis bestätigt, ohne Vorbehalt), wie die schon freien Dateien Cuxhaven/Otterndorf. **Bitte bestätigen**, ob das unter „Verband nie“ fällt; dann alle drei herausnehmen |
| 08116077 | Filderstadt | regression | Anwendungsbeispiel S. 14, Vorlage `kreis-filder` |
| 08116078 | Leinfelden-Echterdingen | regression | Vorlage `kreis-filder` |
| 08327050 | Tuttlingen | tabelle | qualifiziert, 200 Zellen, fünf Zeilen am Seitenbild korrigiert |
| 08415050 | Metzingen | regression | Anwendungsbeispiel S. 13 |
| 08426021 | Biberach an der Riß | tabelle | Ausstattungszuschläge nur teilweise (im `hinweis`) |

Mietspiegel nur mit Spanne tragen `mittel_herkunft: spannenmitte` (jetzt 42 Dateien).

### Raster (gitignored, nie git)

Neu 26 + 3 ersetzt + Magdeburg (siehe Abschnitt scp). Gruppe a: Kreis Olpe (Attendorn, Lennestadt, Olpe), Lage, LK Esslingen (Kirchheim,
Nürtingen 2026), Eislingen, Kornwestheim, Fellbach, Schorndorf, Winnenden, Eppingen (Zellen nach dem Rechenweg des Dokuments berechnet),
Öhringen, Nagold, Müllheim, Albstadt, Tettnang, Leutkirch, Karlsfeld, Roth, Sonthofen, Neumarkt 2026, Buxtehude 2026.
Gruppe c: Kreis Viersen (Kempen, Nettetal, Tönisvorst, Willich), Beckum, Crailsheim. Quotienten 0,97–1,25.
Ersetzte alte Raster liegen in `Dateien/Mietspiegel-Kalibrierung/raster-alt-2026-12-05/`.
**Zurückgestellt** (in `raster-veraltet/`, nicht in der Kalibrierung): Singen (Stand 2024, seit 28.02.2026 ausgelaufen), Freudenstadt (2022).
`naeherung-speicherverbot.json`: Buxtehude, Nürtingen, Neumarkt auf die neue Ausgabe nachgezogen (q 1,103 → 1,175, 1,129 → 1,165, 1,13 → 1,178).

### Ohne Werte (nur Verzeichnissatz)

- Verband (b): Wermelskirchen (RIB, verboten), Voerde, Mechernich, Herzogenrath (abgelaufen), Gevelsberg/Ennepetal/Schwelm (Vergleichsmietentabelle der Vereine).
- Punkte-Mietspiegel mit Rechtevorbehalt der Stadt (gleiche Vorlage `kreis-stein-rechenschema`): Leonberg, Ditzingen, Vaihingen/Enz,
  Bietigheim-Bissingen, Remseck, Weinstadt, Geislingen, Calw, Pfullingen, Mössingen. Rottweil (Punkte, frei) ebenfalls nicht abgebildet.
- Nur Online-Rechner: Kreis Oberberg (Lindlar, Radevormwald, Wiehl, Wipperfürth), Garmisch-Partenkirchen (Speicherverbot, Kreis-GmbH).
- Stützpunkt-Raster: Norden (wie Emden/Aurich, braucht Form `stuetzpunkte`).
- Ehingen, Weingarten (Basis nur nach Fläche, kein Raster), Schramberg und Siegburg (PDF nicht abrufbar), Hückelhoven (PDF 403, nicht umgangen).

**Neues Verzeichnisfeld `werte_ohne_datei`** (README, Prüfer `mietspiegel-verzeichnis-pruefen`): Ein `vorbehalt`-Satz ohne Wertedatei
(Raster lokal, Verband, Punkte-Form) trägt den Grund dort; der Beleg braucht dann ein Zitat mit Seite wie bei `verboten`. 15 Sätze.

## 3 · Vorlagen (`haus.vorlage`)

Neu gesetzt: `kreis-kleve` (Geldern, Kevelaer), `kreis-soest` (Soest und nachgezogen Werl), `kreis-recklinghausen-ostvest` (Datteln, Waltrop),
`kreis-osnabrueck` (Melle, Wallenhorst), `kreis-cuxhaven` (Geestland und nachgezogen Cuxhaven, Otterndorf), `kreis-steinfurt-gaa` (Lengerich),
`kreis-filder` (Filderstadt, Leinfelden-Echterdingen). Nur im Verzeichnis-Hinweis (ohne Wertedatei): `kreis-viersen`, `kreis-olpe`,
`kreis-oberberg`, `kreis-esslingen-gua`, `kreis-fellbach-ema`, `kreis-roth`, `kreis-oberallgaeu`, `kreis-garmisch-partenkirchen`.

## Ableitungen (Reihenfolge nach CLAUDE.md)

| Werkzeug | Runde 4 | Runde 5 |
|---|---|---|
| `mietspiegel-naeherung-ableiten --holen` | 8,6 %, Faktor 1,121, n 212 | 8,7 % (klassen_faktor), **Faktor 1,119, n 231**, Spanne oben ×1,139, unten ×0,868 |
| `mietmodell-regional-ableiten` s (Felder / Norm) | 6,31 / 5,26 % (326 Städte) | **6,25 / 4,86 %** (372 Städte, 141 gesperrt, 115 Speicherverbot; 10 Kreise, 19 Regionen) |
| dto., Bundesfaktor a | 6,64 / 5,36 % | 6,60 / 5,20 % |
| `mietmodell-form-ableiten` | beta 0,5 + Klasse, k 0,9889 | **beta 0,6**, 48 Klassenpaare, k 0,9889 (372 Städte, 254 Familien) |
| `hauszuschlag-ableiten` | EFH 8,9 %, DHH 9,3 %, RH 8,9 % (25 Familien) | **EFH 8,6 %, DHH 8,9 %, RH 8,3 %, alle 8,8 % (30 Familien)** |
| dto., ZFH | wie EFH (7 Familien) | **eigener Wert 6,1 % (10 Familien)**, die Mindestzahl der Ableitung ist erreicht |
| `mietspiegel-arbeitsliste` | fertig 235, offen 4 | fertig 254, offen 33, unklar 176, gesperrt 53, verboten 128 |

## Prüfer

| Prüfer | RC |
|---|---|
| `mietspiegel-werte-pruefen` (307 Dateien, 30.081 Felder, 914 Prüfbeispiele, 42 Mitte der Spanne), `mietspiegel-verzeichnis-pruefen` (699 Sätze) | 0 |
| `mietspiegel-naeherung-ableiten`, `mietmodell-regional-ableiten`, `mietmodell-form-ableiten`, `hauszuschlag-ableiten` je `--pruefen` | 0 |
| `mietmodell-pruefen` | 0, nach Tausch des Beispielorts in E/F: Biberbach (09772121) liegt seit Sonthofen in einer Region mit 4 Mietspiegeln (Schwaben), jetzt Bad Bocklet (Unterfranken, keine Gruppe) |
| `mietanker-pruefen` | 0, nach Sollwert-Nachzug N/Z (Form beta 0,6: Näherung 6,08 → 6,09, Oberwert 6,94, Band 4,87/7,31, Maximum 7,31) |
| `mcp-mietspiegel-pruefen`, `mcp-miettabelle-pruefen`, `mietrecht-spiegel-pruefen`, `mietpotenzial-pruefen`, `wertermittlung-pruefen`, `objekt-mapper-pruefen`, `haus-regel-massstab` | 0 |
| `dhh-pruefen` | 1, nur Altbefund G (2), I (1). Neu grün: K2 Oer-Erkenschwick (Beleg ohne den Zechenhaus-Satz, der als Ausschluss gelesen wurde; gilt_fuer efh/dhh/rh) und L (ZFH mit eigenem Wert ab 10 Familien zugelassen) |
| `miete-zusatz-pruefen` | 1, Altbefund Teil A wie Runde 1–4 |

Die Anwendungsbeispiele der Raster wurden am echten `werte.js` gerechnet: Buxtehude, Karlsfeld, Neumarkt, Roth, Sonthofen stimmen;
die übrigen Raster haben kein Anwendungsbeispiel im Dokument (Tabellenzellen bei 1960/60 bis 2010/90 m² plausibel).

## Raster für die Server (scp)

Nach `marktbericht/backend/daten-lokal/mietspiegel-gesperrt/` auf Staging und Prod, dann `up -d --build mb-backend`:

- neu: 15003000 (Magdeburg), 05166012, 05166016, 05166028, 05166036, 05570008, 05766040, 05966004, 05966020, 05966024,
  08116033, 08117019, 08118046, 08119020, 08119067, 08119085, 08125026, 08126066, 08127014, 08235046, 08315074,
  08417079, 08435057, 08436055, 09174126, 09576143, 09780139
- ersetzt (neue Ausgabe): 03359010 (Buxtehude 2026), 08116049 (Nürtingen 2026), 09373147 (Neumarkt 2026)
- Puchheim 09179145 (Runde 3) laut Backlog weiter offen.

## Offen für Marcel

1. Geestland, Cuxhaven, Otterndorf: Verbands-Kreismietspiegel ohne Vorbehalt, vom Landkreis bestätigt. Frei lassen oder unter „Verband nie“?
2. Magdeburg: Basis als Kalibrierpunkt (q 0,985) oder mit typischen Merkmalen bzw. `kalibrierung: false`?
3. ZFH-Hauszuschlag ist mit 10 Familien jetzt eigenständig (6,1 % statt wie EFH 8,9 %). Gewollte Folge der Ableitungsregel, wirkt in allen Gemeinden ohne eigene Hausregel.
4. Nachsuche der 170 `unklar` mit frischem Suchkontingent; Hückelhoven, Siegburg, Schramberg im Browser prüfen.
