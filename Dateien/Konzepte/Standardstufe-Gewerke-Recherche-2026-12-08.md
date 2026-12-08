# Standardstufe und Gewerke im Sachwert: Recherche zu vier Fachfragen

Stand 08.12.2026 · gewerke-praxis-1 · umgesetzt in **v6720** (Staging, nicht Prod)
Auftrag Marcel 08.12.2026: „Zu Frage 1: Das recherchier mal, wie das in der Gutachtenpraxis gemacht wird, und setz das dann so um. Auch bei 2, das musst du genau anschauen, wie das in der ImmoWertV oder ImmoWertA gemacht wird … Bei Aufteilung gemischt: macht es Sinn, dort die Anteile anzugeben? Und warum? Und bei 4 würde ich auch gerne wissen warum.“

Intern. Nach außen keine Anbieter- oder Literaturnamen (CLAUDE.md, Anbieter-Neutralität).

---

## Die Quellen (amtlich zuerst, alle selbst gelesen)

| Kürzel | Quelle | Fundstelle | Link |
|---|---|---|---|
| **ImmoWertV** | Immobilienwertermittlungsverordnung 2021, Anlage 4 (NHK 2010) | Abschnitt I Nr. 1 Abs. 2 (Zuordnung „aufgrund seiner Standardmerkmale“, „alle wertrelevanten Standardmerkmale … sachverständig einzustufen“); II Nr. 2 (Kennwerte 4.1 bis 4.3 nur Stufe 3, 4, 5); III Nr. 1 (EFH mit Wägungsanteilen, Stufe 1 bis 5); III Nr. 2 (MFH, nur Stufe 3 bis 5, ohne Wägungsanteile) | https://www.gesetze-im-internet.de/immowertv_2022/anlage_4.html |
| **ImmoWertA** | ImmoWertV-Anwendungshinweise, hier in der Fassung ImmoWertA-Hessen (übernimmt den Bundestext und ergänzt; der Teil „Zu Anlage 4“ ist derselbe, den `tools/wertermittlung-faelle.json` als Quelle des 880-Beispiels führt) | Zu Anlage 4, **IV.(III).3** (S. 72: Einordnung nach Stand der Technik, Stufen 1 und 2 nur bei 1.01 bis 3.33, sonst Abschlag), **IV.(III).4/5** (S. 73: beispielhaft, nicht alle Merkmale müssen zutreffen, Bezugsjahr 2010; Buchst. a Jahreszahlen = Wärmeschutzanforderungen; Buchst. b Abschlag; Beispiel Kostenkennwert mit Mehrfachnennung), **S. 74** Rechnung 880 €/m² BGF | https://hvbg.hessen.de/sites/hvbg.hessen.de/files/2024-02/20240221_immowerta-hessen-bf.pdf |
| **SW-RL** | Sachwertrichtlinie 2012, BAnz AT 18.10.2012 B1 | Nr. **4.1.1.2** Abs. 1 bis 3 (Gebäudestandard); **Anlage 2** Vorbemerkung zu Tabelle 1 (S. 20 ff.), Tabelle 2 (MFH), Anwendungsbeispiel | https://www.bundesanzeiger.de/pub/publication/RQVGjhAdgfhzFDSogLu/content/RQVGjhAdgfhzFDSogLu/BAnz%20AT%2018.10.2012%20B1.pdf |
| **BewG 24** | Bewertungsgesetz Anlage 24 (Regelherstellungskosten, steuerlich) | Teil II Nr. 4 (MFH 4.1 bis 4.3 mit Stufe 1 bis 5: 650/720/825/985/1.190 …); Teil III „Beschreibung der Gebäudestandards“ mit EINER Tabelle für 1.01 bis 3.33 UND 4.1 bis 5.1, mit Wägungsanteilen | https://www.gesetze-im-internet.de/bewg/anlage_24.html |
| **GA Bielefeld** | Sachwertmodell Bielefeld, Modell zur Ableitung von Sachwertfaktoren (Stand 17.12.2014) | Gebäudestandard (S. 7–8: „Gebäudestandard zweckmäßigerweise auch als Kennzahl … in der Kaufpreissammlung speichern“); Anlage 2 Anwendungsbeispiel (S. 14–15: **Gebäudestandardkennzahl 3 + (880 − 835)/(1005 − 835) = 3,3**); S. 6: zweites Bad im ZFH hebt nicht, Anlage 2 „je Wohneinheit“ | https://www.gars.nrw/images/user/GA_Bielefeld/Sachwertmodell_Bielefeld.pdf |
| **OGA BB** | Oberer Gutachterausschuss Brandenburg, Vergleichsfaktoren 2024 | S. 5–6: Orientierungshilfe Standardstufe („Stufe 4: … Modernisierungen ab ca. 2005“) und Zuordnung der gewogenen Kennzahl zur Ganzzahl (2,6 bis 3,5 = 3; 3,6 bis 4,5 = 4) | https://gutachterausschuss.brandenburg.de/sixcms/media.php/9/VF_2024_OGA.pdf |

**Nicht eingesehen** (kein freier Zugang in dieser Sitzung): die Kommentarliteratur zur ImmoWertV (Kleiber u. a.) und die Arbeitshilfen privater Bewertungsverlage. Dazu steht hier deshalb **keine Aussage**. Rechtsprechung, die eine der vier Fragen entscheidet, habe ich nicht gefunden. Nicht gefunden heißt nicht: gibt es nicht.

---

## Frage 1 · Neun Gewerke selbst eingeschätzt, die gewogene Stufe weicht stark von der eingetragenen ab (3,29 gegen 4)

**Ergebnis der Recherche.**
- Der Kostenkennwert entsteht **je Gewerk**: „Nach sachverständiger Würdigung werden den in Anlage 4 Tabelle III. 1 angegebenen Standardmerkmalen die zutreffenden Standardstufen zugeordnet“, dann je Gewerk Anteil × Wägungsanteil × Kennwert, Summe = Kostenkennwert (ImmoWertA zu Anlage 4, IV.(III).5 mit Beispiel S. 73–74; wortgleich SW-RL Anlage 2). Eine Gesamtstufe kommt in diesem Rechenweg **nicht als Eingabe** vor.
- Die Gesamtstufe ist das **Ergebnis**: die Gutachterausschüsse führen sie als „Gebäudestandardkennzahl“, rückgerechnet aus dem gewogenen Kennwert (GA Bielefeld, Anlage 2: 3 + (880 − 835)/(1005 − 835) = 3,3) und speichern sie so in der Kaufpreissammlung. Für Modelle mit ganzzahligen Stufen wird die Kennzahl zugeordnet: 2,6 bis 3,5 = Stufe 3 (OGA BB 2024, S. 6).
- „Alle wertrelevanten Standardmerkmale eines Objektes … sind sachverständig einzustufen“ (SW-RL 4.1.1.2 Abs. 3; ImmoWertV Anlage 4 I Nr. 1 Abs. 2). Die Einstufung je Gewerk IST diese Einstufung.

**Entscheidung.** Sind alle neun Gewerke eigene Angaben, rechnet der Sachwert mit den Gewerken, auch gegen eine eingetragene Gesamtstufe (das war schon so). **Neu:** Weicht die eingetragene Stufe um mehr als eine halbe Stufe ab (also läge sie nach der Ganzzahl-Zuordnung in einer anderen Stufe), steht das als **Widerspruch in den Angaben** im Rechenweg, mit beiden Zahlen und der Bitte, Gewerke oder Stufe zu prüfen. Die Gesamtstufe wird NICHT still überstimmt und NICHT still ignoriert.

Ist auch nur ein Gewerk bloß abgeleitet, gilt weiter die eingetragene Stufe (v6590): eine Ableitung ist keine sachverständige Einstufung.

**Gebaut (v6720).** `nhk2010.js sachwert()`: `standardstufe_widerspruch { eingetragen, gewogen, differenz, massgeblich: 'gewogen', quelle }` und Hinweis „Widerspruch in den Angaben: eingetragen ist Standardstufe 4, die neun selbst eingeschätzten Gewerke ergeben gewogen 3,29 (−0,71 Stufen). Gerechnet wird wie in der Gutachtenpraxis mit den Gewerken (ImmoWertA zu Anlage 4, IV.(III).5). Bitte die Gewerke oder die Standardstufe prüfen.“ CrossCheck reicht das Feld in den Bericht. Prüfer B-GEW11 (Gegenproben: Abstand 0,29, ohne Stufe, ein Gewerk abgeleitet), B-GEW13 (Kette `compute`).

**Offen für Marcel.** Den Widerspruch auch im Reiter Objekt neben der Standardstufe zeigen (heute nur im Bericht und im v6640-Übernahmefenster mit beiden Zahlen)?

---

## Frage 2 · Ableitung leerer Gewerke ohne Baujahr

**Ergebnis der Recherche.**
- „Die in der Tabelle angegebenen Jahreszahlen beziehen sich auf die im jeweiligen Zeitraum gültigen Wärmeschutzanforderungen; in Bezug auf das konkrete Bewertungsobjekt ist zu prüfen, ob von diesen Wärmeschutzanforderungen abgewichen wird“ (ImmoWertA IV.(III).5 Buchst. a; SW-RL Anlage 2 Vorbemerkung; gleichlautend BewG 24 Teil III). Die Jahreszahl ist also das **Jahr, aus dem das Bauteil stammt** (Baujahr oder Jahr der Modernisierung), nicht ein Alter.
- „Die Einordnung … ist insbesondere abhängig vom Stand der technischen Entwicklung … Dafür sind die Qualität der verwandten Materialien und der Bauausführung, die energetischen Eigenschaften … von Bedeutung“ (ImmoWertA IV.(III).3; SW-RL 4.1.1.2 Abs. 2).
- „Eine Mehrfachnennung ist möglich, wenn die verwendeten Bauteile Merkmale mehrerer Standardstufen aufweisen“ (ImmoWertA IV.(III).5) und „Es müssen nicht alle aufgeführten Merkmale zutreffen“ (IV.(III).4).
- Praxis der Ausschüsse: OGA BB ordnet „Stufe 3: … Modernisierungen ab ca. 1995“, „Stufe 4: … Modernisierungen ab ca. 2005“ (VF 2024, S. 5).

**Entscheidung und Regeln (nur wo der Text eine Jahreszahl nennt).** „Sicher“ = aus Baujahr und der Modernisierungsklasse des Gewerks (Reiter Objekt, Spalte „modernisiert“) eindeutig; ein Bauteil ist nie älter als das Gebäude. Unklar bleibt es beim Bisherigen.

| Angabe | Bauteiljahr | Stufe | Anlage 4 III Nr. 1 |
|---|---|---|---|
| Außenwände gedämmt | sicher nach ca. 2005 | **3 und 4 = 3,5** | Stufe 3 Mauerwerk/Edelputz/WDVS (nach ca. 1995), Stufe 4 „Wärmedämmung (nach ca. 2005)“ |
| Außenwände gedämmt | sicher vor ca. 1995 | **2** | „nicht zeitgemäßer Wärmeschutz (vor ca. 1995)“ |
| Außenwände nicht gedämmt | Baujahr vor ca. 1980 | **1 und 2 = 1,5** | Stufe 1 „kein oder deutlich nicht zeitgemäßer Wärmeschutz (vor ca. 1980)“, Mauerwerk meist Stufe 2 |
| Dach (Pfannen, Metall) | sicher nach ca. 2005 | **3 und 4 = 3,5** | Stufe 4 „Aufsparrendämmung, überdurchschnittliche Dämmung (nach ca. 2005)“ |
| Dach (Pfannen, Metall) | sicher vor ca. 1995 | **2** | „nicht zeitgemäße Dachdämmung (vor ca. 1995)“ |
| Zweifach-/Isolierverglasung | sicher nach / vor ca. 1995 | **3 / 2** | „Zweifachverglasung (nach ca. 1995)“ / „(vor ca. 1995)“ |
| Fußbodenheizung | Baujahr vor ca. 1995 | **2**, Erzeuger danach erneuert **3** | Stufe 2 „… Fußbodenheizung (vor ca. 1995)“, sonst Stufe 4 |
| Zentralheizung | – | bleibt 3 | keine Jahreszahl; ob „elektronisch gesteuert, NT oder Brennwert“, sagt das Formular nicht |
| Energieträger Fernwärme | – | hebt nur noch auf **3** (vorher 4) | Fernheizung steht nur in Stufe 2 und 3 |
| Wärmepumpe | – | 5 (unverändert) | Stufe 5 „Wärmepumpe“ |
| Pellets | – | 4 (unverändert, sachverständig) | nicht beschrieben; IV.(III).4: „sachverständig zu berücksichtigen“ |

Jede Verschiebung steht als Hinweis im Bericht („… (Baujahr 2007, nie modernisiert): Stufe 3,5 statt 3. Anlage 4 ImmoWertV, Jahreszahlen nach ImmoWertA IV.(III).5 a.“), bleibt Stufe D (abgeleitet), und **die eigene Angabe schlägt sie** (unverändert `zusammenfuehren`).

**Gebaut (v6720).** EIN Kern `marktbericht/backend/src/lib/ausstattung_stufen.js` (`ableiten(eq, kontext)`, `bauteilJahre()`), gerufen vom Bericht (ReportOrchestrator mit `build_year` und `mod_bauteile` aus dem Mapper) und vom Vorschlag im Reiter Objekt (`/ausstattung/vorschlag` mit `kontext`, objekt-reiter.js schickt Baujahr und „modernisiert“ und holt den Vorschlag bei Änderung neu). Prüfer B-GEW12 (acht Fälle mit Gegenproben), B-GEW13 (Mapper echt, Aufrufe).

**Offen für Marcel.** (a) Schieferdach steht in der Ableitung auf 4; Anlage 4 nennt Schiefer nur in Stufe 5 („hochwertige Eindeckung z. B. aus Schiefer“), Faserzement-Schindeln (Kunstschiefer) in Stufe 3. Das Formular unterscheidet Natur- und Kunstschiefer nicht. Lassen, 5, oder ein eigener Wert „Kunstschiefer“? (b) Pellets 4 belassen? (c) Zentralheizung nach Kesselart (Brennwert ja/nein) als eigenes Feld?

---

## Frage 3 · „Gemischt“: Anteile angeben, und warum?

**Ergebnis der Recherche.** Ja, und das amtliche Beispiel tut es selbst: **Heizung 0,6 auf Stufe 3 und 0,4 auf Stufe 4** (ImmoWertA zu Anlage 4, Beispiel S. 73–74; SW-RL Anlage 2; GA Bielefeld S. 14). Die übrigen Mischungen dort sind 0,5/0,5 (Dach, Innenwände, Fußböden, sonstige Technik). Die Anteile sind kein Selbstzweck: der Text begründet die Mehrfachnennung mit dem Bestand („wenn die verwendeten Bauteile Merkmale mehrerer Standardstufen aufweisen, z. B. im Bereich Fußboden: 50 % Teppichbelag und 50 % Parkett“).

**Warum es fachlich Sinn ergibt.**
1. Der Wägungsanteil ist ein Kostenanteil. Liegt in 70 % der Fläche Laminat und in 30 % Parkett, ist die Hälfte-Hälfte-Teilung schlicht falsch.
2. Das Select kennt nur halbe Stufen. 60/40 (Stufe 3,4) oder 70/30 (3,3) lassen sich dort nicht abbilden; das amtliche Beispiel selbst ginge ohne Anteile nicht.
3. Bei nicht benachbarten Stufen (2 und 4) ist der Kennwert nicht linear: das Mittel der Kennwerte ist ein anderer als der Kennwert der mittleren Stufe.

Gemessen am Kern: das amtliche Beispiel mit Heizung 60/40 ergibt **880 €/m² BGF**; dieselben Angaben mit Heizung gleichmäßig 50/50 ergeben **882** (B-GEW10).

**Entscheidung.** Umgesetzt, weil der amtliche Text es klar trägt. Gleichmäßig bleibt die Vorgabe beim Ankreuzen; die Prozente lassen sich danach je Stufe ändern (bei zwei Stufen geht der Rest automatisch an die andere).

**Gebaut (v6720).** `#ausst_anteile` nimmt neben `{ fussboeden: [3, 4] }` (gleichmäßig) auch `{ heizung: { "3": 60, "4": 40 } }`. Kern `nhk2010.anteileGewichte()` (Prozent oder Bruch, normiert, Mittel muss zur Stufe im Select passen), Mapper `anteileAus()`, Tafel mit Prozentfeld je angekreuzter Stufe und Rechnung („60 % Stufe 3 · 40 % Stufe 4 (= 3 + 2 von 5 Wägungsanteilen) …“), Marke „gemischt 3 (60 %) + 4 (40 %)“ am Gewerk-Namen.

---

## Frage 4 · Mehrfamilienhäuser: nur Stufe 3 bis 5, keine Wägungsanteile, warum?

**Ergebnis der Recherche.**
- **Warum nur 3 bis 5:** „Bei den freistehenden Ein- und Zweifamilienhäusern, Doppelhäusern und Reihenhäusern (Gebäudearten Nummer 1.01 bis 3.33) enthalten die NHK 2010 zwei weitere Standardstufen (1 und 2) mit Kostenkennwerten für Gebäude, deren Standardmerkmale zwar nicht mehr zeitgemäß sind, aber dennoch eine zweckentsprechende Nutzung des Gebäudes erlauben. **Bei den übrigen Gebäudearten ist bei nicht mehr zeitgemäßen Standardmerkmalen ein entsprechender Abschlag sachverständig vorzunehmen.**“ (ImmoWertA IV.(III).3; SW-RL 4.1.1.2 Abs. 2; dazu IV.(III).5 Buchst. b). Die Kennwerttabelle 4.1 bis 4.3 führt entsprechend nur Stufe 3, 4, 5 (ImmoWertV Anlage 4 II Nr. 2). Die Stufen 1 und 2 sind also nicht „vergessen“, sondern durch den Abschlag ersetzt.
- **Warum keine Wägungsanteile:** Die Verordnung gibt sie nur in III Nr. 1 (Häuser). Für MFH, Büro usw. steht nur die Merkmalstabelle. Eine Begründung im Verordnungstext gibt es nicht.
- **Was der Gesetzgeber an anderer Stelle tut:** Im **Steuerrecht** (BewG Anlage 24) stehen MFH 4.1 bis 4.3 **mit Stufe 1 bis 5** (4.1: 650 / 720 / 825 / 985 / 1.190 €/m²), und Teil III beschreibt 1.01 bis 3.33 und 4.1 bis 5.1 in **einer** Tabelle **mit denselben Wägungsanteilen** (23/15/11/11/11/5/9/9/6). Die Stufen 1 und 2 dort sind nachgerechnet im Verhältnis des EFH 1.01 gebildet (650/825 = 0,79; 655/835 = 0,78). Das ist Steuerbewertung, nicht Verkehrswert (§ 194 BauGB); für die Wertermittlung nach ImmoWertV ist es eine Orientierung, kein Modell.
- **Praxis:** MFH werden für den Verkehrswert in der Regel im Ertragswert bewertet, der Sachwert dient dort der Plausibilisierung (allgemeine Bewertungspraxis, hier nicht gesondert belegt; ob unser Register MFH-Sachwertfaktoren mit gewogener Stufe führt, ist nicht gemessen). Die MFH-Tabelle III Nr. 2 betont eigene Merkmale: „Schallschutz oder Aufzugsanlagen in Mehrfamilienhäusern“ (ImmoWertA IV.(III).3), Bäder „je Wohneinheit“, „Personenaufzugsanlagen“ ab Stufe 4.

**Entscheidung (eindeutiger Teil umgesetzt).** Eigene MFH-Texte (Wortlaut III Nr. 2), bei MFH/WGH nur Stufe 3 bis 5 in der Tafel, Hinweis auf den Abschlag. **Nicht umgesetzt:** eine Gewichtung für MFH. Die Verordnung gibt keine Anteile; die BewG-Anteile zu übernehmen wäre eine Übertragung, die der Verkehrswert-Text nicht deckt (dieselbe Begründung, die `anlage2.js` seit v1074 führt).

**Gebaut (v6720).** `gebaeudestandard-anlage4.js`: `g.mfh` je Gewerk (3 Texte), `quelleMfh`, `hinweisMfh`. Tafel: Titel „Mehrfamilienhaus“ statt Wägungsanteil, Decken als „Deckenkonstruktion“, Stufe 1 und 2 ausgeblendet, Hinweis bei eingetragener Stufe unter 3. Prüfer gewerke-tipps-pruefen D.

**Vorschlag für später (Marcel entscheidet).** (a) Für MFH die Standardstufe im Reiter Objekt auf 3 bis 5 begrenzen und eine eingetragene 1 oder 2 als „Abschlag nötig“ anzeigen, statt still keinen Kennwert zu finden. (b) Optional eine „DealPilot-Orientierung“ für MFH mit den BewG-Anteilen, ausdrücklich als Orientierung gekennzeichnet, nie als amtliche Gewichtung.

---

## Werte an den Prüfobjekten (Staging, Nur-Wert-Lauf, nichts gespeichert)

| Objekt | vorher | nachher | Grund |
|---|---|---|---|
| **Habighorst 17 (2026-1132)**, EFH Bj 2007, Stufe 4 eingetragen, 4 Gewerke eigen | NHK 1.215 €/m² (Stufe 4) | **1.215 €/m², unverändert** | 5 Gewerke nur abgeleitet → eingetragene 4 gilt. Die Ableitung zeigt jetzt Außenwände 3,5 und Dach 3,5 statt 3 (Bj 2007, „Wärmedämmung (nach ca. 2005)“). |
| Habighorst ohne eingetragene Stufe (nur zur Begründung) | gewogen 3,29 → 1.074 €/m² | gewogen **3,48 → 1.114 €/m²** | dieselben 3,5 bei Außenwänden und Dach |
| **Hermannstr. 9 (2026-001)**, ETW Bj 1962, alle neun Gewerke eigen, Stufe 4 eingetragen | gewogen 3,53 → 811 €/m² | **811 €/m², unverändert, kein Widerspruch** | Abstand 0,47 liegt innerhalb einer halben Stufe |

## Prüfer

- `tools/wertermittlung-pruefen.mjs` RC 0, neu **B-GEW10** (ImmoWertA-Beispiel 880 mit Anteilen, Gegenprobe 882, Bruch = Prozent, unpassende Anteile), **B-GEW11** (Widerspruch, drei Gegenproben), **B-GEW12** (Jahresregeln, Gegenproben ohne Baujahr und mit unklarem Jahr, Fernwärme, Wärmepumpe), **B-GEW13** (Mapper echt, Aufrufe, Kette `compute`).
- `tools/gewerke-tipps-pruefen.mjs` 36/36, neu **D** (kein ⓘ, Überfahren nur mit Tipps an, Klick auf den Namen, Handy-Beschriftung, Select ohne Klick-Tafel, Anteile, MFH).
- `tools/gewerke-praxis-browser.mjs` (headless, Staging, Habighorst, Schreibzugriffe abgewiesen) RC 0, Bilder `Dateien/Demos/gewerke-praxis-2026-12-08/`.
