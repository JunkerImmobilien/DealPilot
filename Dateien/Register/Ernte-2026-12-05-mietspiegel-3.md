# Mietspiegel-Ernte 05.12.2026, Runde 3

Dauerauftrag Marcel 05.12.2026. Vorgänger: `Ernte-2026-12-05-mietspiegel.md`, `…-mietspiegel-2.md`. Nur Dateien, kein Prod, kein Chrome.
Einziger Serverzugriff: zwei `SELECT` auf `mb.zensus_werte` (Staging, lesend) und `mietspiegel-naeherung-ableiten.mjs --holen` (lesend).
Alle Ableitungen und Prüfer mit `MIETMODELL_KAL=E:/DealPilot/repo/Dateien/Mietspiegel-Kalibrierung/raster`.

## 1 · Zensus Puchheim und Ludwigsfelde

- `--holen` hat `naeherung-zensus.json` neu von Staging gelesen: 229 → 234 Gemeinden (Ludwigsfelde, dazu Goch, Kalkar, Straelen, Porta Westfalica aus dieser Runde).
- Puchheim (09179145), Pforzheim (08231000) und Rees (05154044) sind gesperrt und stehen deshalb in `naeherung-zensus-gesperrt.json` (116 → 119), gelesen per `SELECT … from mb.zensus_werte where ebene='gemeinde' and kennzahl='nettokaltmiete_qm'`, je 23 Zeilen.
- Puchheim-Raster von `raster-wartet-zensus/` nach `raster/` verschoben (Raster-Ordner jetzt 88 Dateien, `raster-wartet-zensus/` leer). Puchheim steht nicht in `naeherung-speicherverbot.json` (wie Passau), `sv-aktualisieren` war deshalb nicht nötig.
- Ludwigsfelde geht jetzt in die Kalibrierung ein (Näherung n 207 → 208, mit dieser Runde 211).

Fallen: `tools/mietmodell-kalibrierung/zensus-ergaenzen.mjs` und `sv-aktualisieren.mjs` schreiben fest in `E:/DealPilot/repo/…` (Hauptarbeitsbaum), nicht in den Worktree. Im Worktree nicht benutzen, die Zeilen per kleinem Skript in die Worktree-Datei schreiben.
Der Ordner `raster/` ist gitignored und liegt nur im Hauptarbeitsbaum, darum die Umgebungsvariable.

## 2 · Pforzheim: geerntet, ohne Kern-Erweiterung

Der Vorgänger schrieb „Punkte-Mietspiegel (Kern rechnet Punkte nicht)“. **Das stimmt so nicht, und ich nehme es ausdrücklich zurück:** die Punkte
wirken über Tabelle 4 (Modernisierungsindex 0–13,5 × Ausstattungsindex 0–15 → Zuschlag €/m²), und **Tabelle 4 ist exakt additiv**. Jedes der
744 Felder ist auf den Cent `round(0,025271 × Modernisierungspunkte + 0,02788 × Ausstattungspunkte)` (zulässig a 0,025264–0,025277,
b 0,027871–0,027893, Mitte gewählt; Abstand zur nächsten Rundungsgrenze 0,0004 Cent). Damit passt der Mietspiegel in die bestehende Form `tabelle`:

- Grundmiete Tabelle 1 und 6: 20–150 m² je vollem m² × neun Baualtersklassen = 1.179 Felder. Gelesen mit xpdf `-table`, gegen die Wortlage von
  Poppler `-bbox` Zeile für Zeile verglichen (zwei Gruppierungen, zusammen alle 131 Zeilen, 0 Abweichungen). Die `-layout`-Fassung vertauscht in
  67–84 m² die letzte Spalte (Falle).
- Jedes Merkmal der Tabellen 2 und 3 trägt Punkte × Zuschlag je Punkt als €/m², ungerundet; der Kern rundet erst die Summe, weil die Grundmiete
  ganze Cent hat, trifft das jedes Feld der Tabelle 4. **Nachgewiesen am echten Kern:** alle 744 Felder bei zwei Baujahren über Merkmal-Teilmengen
  plus 62 Neubaufälle, 1.550 von 1.550 richtig.
- „Ab 2000 erbaut gilt als voll modernisiert (10,5 Punkte)“: ein Zuschlag mit `wfl_klassen` (eine Klasse ohne Grenzen) und `bedingung baujahr_von 2000`,
  so greift er ohne Haken. Die fünf Einzelmaßnahmen nur bis Baujahr 1999, Fußbodenheizung (3 Punkte) für jedes Baujahr.
- Tabelle 5: Einbauküche +0,80 €, schlechte Parkplatzsituation −0,28 €.
- Anwendungsbeispiel S. 5–6 (68 m², 1992, 7/9 Punkte, Küche, Parkplatz) = 9,36 € auf den Cent; sechs weitere Prüfbeispiele.
- Rechte: „Der Mietspiegel ist in allen Teilen urheberrechtlich geschützt.“ (Impressum) — Rechtevorbehalt ohne Speicherverbot → `freigabe: gesperrt`,
  `rechte_gruppe: a`, wie Heidelberg. Verzeichnis `werte_nutzung: vorbehalt`.
- Grenzen: keine Spanne im Dokument (nur Mittelwert). Ohne Angaben = Grundmiete mit 0 Punkten, der untere Rand (im Beispiel liegen 0,95 € darauf).
  Wohnfläche kaufmännisch auf volle m² (DealPilot-Lesart). Unter 20 und über 150 m² rät das Dokument zur nächsten Zeile, DealPilot rechnet dort nicht.
  „umfassend_modernisiert_seit_2000“ und die Einzelmaßnahmen dürfen nicht zusammen angehakt werden (der Kern kennt in `tabelle` kein `ausser_merkmale`).

**Eine Kern-Erweiterung ist für Pforzheim nicht nötig.** Für die übrigen Punkte-Mietspiegel (Magdeburg, Schweinfurt, Gera, Siegen) vor jeder
Erweiterung zuerst prüfen, ob ihre Punkte-Tabelle ebenso additiv ist.

## 3 · Tote Werte-Links

| Gemeinde | vorher | jetzt |
|---|---|---|
| Wilhelmshaven | `…/PDF/Amtliche_Dokumente/61/2025_12_01__Mietspiegelbroschuere_WHV2026.pdf` → 404 (neue Stadtseite) | Stadtseite `https://www.wilhelmshaven.de/portal/seiten/mietspiegel-wilhelmshaven-2026-900000010-40900.html` mit Download „Mietspiegel Wilhelmshaven 2026“. Gleiche Ausgabe (2026, erstellt 02.12.2025): Anwendungsbeispiel 5,57 + 0,85 = 6,42 € und Basiszeile 30 m² = 7,47 € im neuen PDF wiedergefunden. Link auf die Seite, weil der Download-Link ein langer Schlüssel ist |
| Schwerin | `…/Grundstuecksmarkt/Mietspiegel-2026-2027.pdf` → 404 | schwerin.de ist seit Ende 2026 eine verkleinerte Seite ohne Dokumente: auch `/gutachterausschuss`, die alte Mietspiegel-Seite und die Pressemitteilung liefern 404. Link jetzt auf die Archivkopie des amtlichen PDF (Wayback, 03.09.2026, gleiche Ausgabe 2026/2027: Titel, Beschluss 18.12.2025, wirksam 01.01.2026, Anwendungsbeispiel 8,45 €). Amtliche Adresse als `url_alt` dabei. Backlog: neue Stadtadresse nachtragen |

Ausgaben unverändert (Wilhelmshaven 2026, Schwerin 2026/2027), beide noch gültig.

## 4 · Die 12 „unklaren“ Orte

| Gemeinde | Ergebnis | Ausgabe | Gruppe | Wertedatei |
|---|---|---|---|---|
| Goch | einfach | Stand 01.07.2023 (einzige veröffentlichte) | c, frei | ja (Bauart Kleve) |
| Kalkar | einfach | Stand 01.01.2024 | c, frei | ja (Feld C/Gruppe V 9,95 > B/V 9,65 laut Druckbild, wörtlich) |
| Rees | einfach | Stand 01.11.2025 | c, Rechtevorbehalt | ja, `freigabe: gesperrt` |
| Straelen | einfach | Stand 01.02.2025 | c, frei | ja (Tabelle ist ein Bild, am Druckbild abgelesen) |
| Porta Westfalica | einfach (Dokumentation der Stadt: „einfache Mietspiegel … gemäß § 558c BGB“) | **neu: gültig ab 01.06.2025** (Fortschreibung der Erhebung 2023, +2,2 %) auf der Stadtseite | c, frei | ja, Baujahr × sechs Ortsteilgruppen, unten/mittel/oben; ohne Ortsteil kein Wert |
| Werl | einfach | gültig ab 01.08.2026 | c, frei | **nein**: nur Spannen ohne Mittelwert (Frage an Marcel im Backlog) |
| Lahr, Heidenheim, Gronau | unklar | – | – | Websuche 05.12.: weiter keine Aussage der Stadt, nur Portale |
| Grevenbroich | unklar | – | – | Stadtseite ohne lesbaren Inhalt, kein Dokument |
| Hüllhorst | unklar | – | – | keine Pflichtgemeinde, unverändert |
| Oranienburg | unklar | Mietspiegel 2017, nicht mehr qualifiziert | – | Stadtseite unverändert |

**Begründung „einfach“ für Goch, Kalkar, Rees, Straelen, Werl:** die Dokumente nennen weder § 558c noch § 558d; Herausgeberin ist jeweils die
Stadt, erstellt mit Vermieter- und Mieterverband. Das erfüllt die Begriffsbestimmung des § 558c Abs. 1 BGB, eine Anerkennung als qualifiziert fehlt.
Das folgt den Vorgängern Kleve, Stolberg und Herten. Wer die engere Regel („nur bei Selbstbezeichnung“) will, setzt die fünf zurück auf `unklar`
und nimmt die vier Wertedateien heraus. **Unklar: 12 → 6.**

## Ableitungen (Reihenfolge nach CLAUDE.md)

| Werkzeug | Runde 2 | Runde 3 |
|---|---|---|
| `mietspiegel-naeherung-ableiten --holen` | 8,5 % (Normwohnung 6,3 %), Faktor 1,122, n 207, Marktmiete Gemeinde 0,25 / Kreis 0,25 | 8,6 %, Faktor 1,121, n 211, **Marktmiete Gemeinde 0 / Kreis 0,25** (8,6 → 8,5 %) |
| dto., Spanne | oben ×1,139, unten ×0,866 | unverändert |
| `mietmodell-regional-ableiten` s (Felder / Norm) | 6,36 / 5,25 % | 6,30 / 5,27 % (325 Städte, 114 gesperrt, 88 Speicherverbot) |
| dto., Bundesfaktor a | 6,65 / 5,25 % | 6,64 / 5,35 % |
| `mietmodell-form-ableiten` | beta 0,6 + Klasse (dicht 6,98, Standard 6,24 %) | **beta 0,5 + Klasse**, 48 Klassenpaare, k 0,9881 (dicht 6,94, Standard 6,28 %) |
| `hauszuschlag-ableiten` | EFH/ZFH 9,3 %, DHH 9,6 %, alle Familien 9,2 % | **EFH/ZFH 11,3 %, DHH/RH 10 %, alle Familien 10 %** (27 Familien) |

**Lesart Hauszuschlag:** Goch, Kalkar und Straelen bringen drei neue „Familien“ (eigener Host), alle mit derselben Kreis-Kleve-Vorlage
(freistehendes EFH +20 %, sonst +12,5 %). Das hebt den bundesweiten Median, der in allen Gemeinden ohne eigene Hausregel wirkt, um 2 Punkte.
Rechnerisch richtig nach der Regel des Werkzeugs, inhaltlich zählt dieselbe Vorlage mehrfach. **Frage an Marcel:** Familien der Kreis-Kleve-Bauart
als eine zählen? (Werkzeug-Änderung, hier nicht gemacht.)

**Lesart Näherung:** die neuen Kleve-Städte und Pforzheim (Grundmiete = unterer Rand) ändern Faktor und Form nur in der dritten Stelle; der Wegfall
der Gemeinde-Marktmiete in der Beimischung ist die Regel des Werkzeugs (bringt auf dem neuen Prüfsatz nichts mehr). `mietanker-pruefen` N/Z dadurch
um einen Cent verschoben (6,10 → 6,09, Oberwert 6,95 → 6,94, Band 4,88/7,32 → 4,87/7,31), Sollwerte nachgezogen.

## Prüfer

| Prüfer | RC |
|---|---|
| `mietspiegel-werte-pruefen` (287 Dateien, 29.014 Felder, 848 Prüfbeispiele), `mietspiegel-verzeichnis-pruefen` | 0 |
| `mietspiegel-naeherung-ableiten --pruefen`, `mietmodell-regional-ableiten --pruefen` | 0 |
| `mietmodell-pruefen` (A–M, mit `MIETMODELL_KAL`, 88 Raster) | 0 |
| `mietanker-pruefen` | 0 (nach Sollwert-Nachzug N/Z, siehe oben) |
| `mcp-mietspiegel-pruefen`, `mcp-miettabelle-pruefen`, `mietrecht-spiegel-pruefen` | 0 |
| `mietpotenzial-pruefen`, `wertermittlung-pruefen`, `objekt-mapper-pruefen` | 0 |
| `dhh-pruefen` | 1, nur Altbefund G (2), I (1), wie Runde 1 und 2 |
| `miete-zusatz-pruefen` | 1, Altbefund 16 rot in Teil A, wie Runde 1 und 2 |
| Tabelle 4 Pforzheim über den echten Kern (Skript im Scratchpad) | 1.550 / 1.550 |

## Neue Raster für die Server (scp)

- `09179145.json` (Puchheim, Gruppe a) nach `marktbericht/backend/daten-lokal/mietspiegel-gesperrt/` auf Staging und Prod, dann `up -d --build mb-backend`.
  Pforzheim und Rees brauchen kein scp: ihre Wertedateien liegen im Repo (`freigabe: gesperrt`).
