# Fachfragen DHH, ZFH, Einheiten (R7, Recherche 30.11.2026)

Auftrag Marcel 30.11.2026: „bitte recherchier das und setz es so um, dass es richtig ist“. Oben steht die Recherche (Phase 1), die Umsetzung (Phase 2, v5500r7, Prod 1.0.288) steht am Ende unter „Umsetzung R7“.

Abgerufen am 30.11.2026. Lokale Kopien liegen in `scratchpad/r7/`. gesetze-im-internet.de war nicht erreichbar, deshalb ist der Gesetzestext über buzer.de gelesen.

---

## 1. Herford: Gilt der Mietspiegel für Häuser?

**Ergebnis:** Der Herforder Mietspiegel schließt Häuser **nicht** aus. Die Registerregel `ausgeschlossen` ist falsch.
- Richtig ist für Ein- und Zweifamilienhäuser bzw. DHH als Ganzes `orientierung`.
- Wohnungen in einem Zweifamilienhaus sind „frei finanzierte Wohnungen“ im Sinne des Mietspiegels. Für sie gilt er unmittelbar.

**Zitate:**
- Herforder Mietspiegel für frei finanzierte Wohnungen, gültig ab 01.11.2025 (Stand 10/2025), S. 2, Abschnitt „Allgemeine Erläuterungen“: „Dabei wurden gemäß § 558 Abs. 2 BGB nur Mieten einbezogen, die in den letzten sechs Jahren neu vereinbart oder verändert wurden. Mietwerte für Einfamilienhäuser blieben unberücksichtigt. Es handelt sich um einen einfachen Mietspiegel nach § 558c BGB.“
  - Quelle: https://www.herford.de/loadDocument.phtml?FID=4041.465.1&Ext=PDF
  - Das ist eine Aussage über die **Datengrundlage**, kein Anwendungsausschluss. Zweifamilienhäuser, Doppel- und Reihenhäuser nennt der Text nicht.
  - Im Register steht „Seite 1“. Das Faltblatt hat zwei Seiten, der Satz steht auf der zweiten. Bitte berichtigen.
- BGH, Urteil vom 17.09.2008, VIII ZR 58/08 (Vorinstanz LG Krefeld 2 S 40/07): Ein Mieterhöhungsverlangen für ein **Einfamilienhaus** kann mit einem Mietspiegel begründet werden, der keine Angaben zu Einfamilienhäusern enthält. Das gilt jedenfalls dann, wenn die geforderte Miete in der Spanne für Wohnungen in Mehrfamilienhäusern liegt.
  - Wiedergegeben nach Sekundärquellen: IWW MK 05.01.2009, anwaltonline „Mietspiegel auch für Einfamilienhäuser“.
  - Den Volltext konnte ich nicht abrufen (Cloudflare-Sperre). ~~Ob der BGH ausdrücklich sagt, dass Häuser „regelmäßig“ teurer sind, ist nicht belegt.~~ **Korrektur D7 (4. Prüfbericht): belegt.** Tragender Satz des Urteils (IWW Quellenmaterial): „Denn die Miete für Einfamilienhäuser liegt im Regelfall über der Miete für Wohnungen in Mehrfamilienhäusern.“ Für ein Haus ist der Mietspiegelwert deshalb eher eine Untergrenze. Daraus folgt der abgeleitete Hauszuschlag (D7). Der BGH trennt nicht zwischen „nur Daten fehlen“ und „Wortlaut schließt aus“, diese Unterscheidung ist unser Maßstab (Sekundärquellen), nicht Inhalt des Urteils.
- Gegenansicht (Berliner Mieterverein): Schließt ein Mietspiegel Ein- und Zweifamilienhäuser **ausdrücklich** aus, taugt er dafür nicht. Herford schließt nicht ausdrücklich aus.

**Umsetzung (Phase 2):**
- `05758012.json`, Feld `haus`: `{ regel: 'orientierung', beleg: '<Zitat oben>', seite: '2' }`.
- Durch den Fix F-B aus D6 bleibt bei `orientierung` der pauschale Hauszuschlag des Haus-Checks erhalten.
- Wohnungen eines ZFH mit erfassten Einheiten rechnen direkt mit dem Mietspiegel, ohne Hauszuschlag.

**Erwartete Änderung:** Herford DHH 120 m², Bj 1985, 4 Punkte, Haus-Check. Bisher 8,10 €/m² auf Prod. Auf Staging nach D5 6,84 €/m², weil dort die Näherung statt des Mietspiegels rechnete. Neu wieder etwa 8,10 €/m² (Mietspiegel 7,04 × 1,15). Wird in Phase 2 nachgemessen.

---

## 2. Ersatzklasse für Häuser ab 180 m²

**Ergebnis:** Die heutige Regel (D3: Klasse 160–179 statt 180+) ist **nicht** belastbar. Sie streicht den echten Größeneffekt und setzt die Miete großer Häuser zu hoch an. Belastbar ist: **Das Niveau kommt aus der Gemeinde (Klasse 160–179), der Größeneffekt aus dem Kreis** (Verhältnis 180–199 bzw. 200+ zu 160–179), beides aus Zensus 2022.

**Gemessen** auf Staging, `mb.zensus_werte`, Tabelle 4000W-0009, nur lesend:
- **Kreise (400 mit Werten):** Das Verhältnis der Klasse 180–199 zu 160–179 liegt im Median bei 0,956, die mittleren 80 % liegen zwischen 0,877 und 1,035. Für die Klasse 200+ zu 160–179 liegt der Median bei 0,881. Der Größeneffekt ist also real und in den Kreisen stabil.
- **Gemeinden:** Die Abweichung des Gemeinde-Verhältnisses vom Kreis-Verhältnis streut breit und **in beide Richtungen**.
  - Klasse 180–199: 4.560 Gemeinden, Median 0,00, 5. bis 95. Perzentil −0,34 bis +0,52. In 1.333 Gemeinden liegt sie mehr als 0,10 darunter, in 1.305 mehr als 0,10 darüber.
  - Klasse 200+: 5.186 Gemeinden, ganz ähnlich.
  - Das ist das Bild kleiner Fallzahlen, also Rauschen. Für eine echte Marktbesonderheit spricht es nicht.
- **Fallzahlen:** Je Gemeinde und Größenklasse führt das Register keine. Importiert sind nur Miete und Leerstandsquote. Die Zensusdatenbank sperrt Kleinstzellen (Sperrzeichen), weitere Fallzahlen liegen uns nicht vor.
- **Bückeburg** (03257009): 160–179 = 5,04, 180–199 = 3,98, 200+ = 3,85. Im Kreis Schaumburg (03257): 160–179 = 4,52, 180–199 = 4,01, 200+ = 3,78, das ist ein Verhältnis von 0,887 bzw. 0,836.
- **Beleg für den Größeneffekt** aus einer amtlichen Quelle im Register: Der Herforder Mietspiegel fällt in jeder Baualtersreihe von der kleinsten zur größten Klasse. Bis 1960 zum Beispiel von 7,52 auf 6,32 €/m².

**Regel (Phase 2):** Gilt nur für ein Haus, das als **eine** Wohnung vermietet wird, ab 180 m².
- Wert = Gemeinde(160–179) × Kreis(Klasse der Fläche) / Kreis(160–179). Das Verhältnis ist auf höchstens 1,0 begrenzt.
- Fehlt eine dieser Zellen, gilt die echte Klasse der Gemeinde ohne Ersatz, mit dem Hinweis darauf.
- Hinweistext: „Haus mit X m² als eine Wohnung: Mietniveau aus der Zensus-Klasse 160 bis 179 m² der Gemeinde, Größeneffekt aus dem Kreis (Zensus 2022)“. **Korrektur D7:** genau gesagt nimmt die Regel die nächstkleinere Klasse MIT WERT unter 180 m² (meist 160 bis 179; fehlt sie, wie in 4.097 von 10.713 Gemeinden, 140 bis 159 oder kleiner), jeweils mit dem Kreisverhältnis dieser Klasse. Der Hinweis nennt die verwendete Klasse.
- Der Kreis ist die übergeordnete Ebene derselben Quelle und keine Nachbarregion. Er liefert nur das Verhältnis, nicht den Wert.
- Wohnungen in MFH und ETW bleiben unberührt.

**Erwartete Änderung:** Bückeburg, EFH 195 m² als eine Wohnung: Zensuswert 5,04 × 0,887 = 4,47 statt 5,04, also rund −11 % vor der Fortschreibung. Die heutige Anzeige von 5,19 €/m² sinkt auf etwa 4,6 €/m². Im Haus-Check (× 1,15) sind das etwa 5,3 statt 5,97 €/m². Ein ZFH mit 2 Wohnungen ist nicht betroffen, es rechnet je Wohnung.

---

## 3. Korrekturfaktor Zweifamilienhaus 1,05

**Ergebnis:**
- Der Faktor gilt nur für **freistehende** Zweifamilienhäuser, also NHK-Typ 1.xx. Doppel- und Reihenhäuser (2.xx, 3.xx) bekommen ihn **nicht**, auch nicht mit zwei Wohnungen.
- Ein freistehendes **Einfamilienhaus mit Einliegerwohnung** ist ein Zweifamilienhaus und bekommt ihn, sofern die Einliegerwohnung eine Wohnung im Rechtssinn ist. Das ist bei 2 erfassten Einheiten der Fall.

**Zitate:**
- **SW-RL** vom 05.09.2012, BAnz AT 18.10.2012 B1, Anlage 1 (NHK 2010), Tabelle der Typen 1.01 bis 3.33, S. 12 von 49.
  - Fußnote 3 zur Zeile „freistehende Einfamilienhäuser“: „Korrekturfaktor für freistehende Zweifamilienhäuser: 1,05“.
  - Die Zeilen „Doppel- und Reihenendhäuser“ und „Reihenmittelhäuser“ tragen diese Fußnote nicht.
  - Quelle: https://www.bundesanzeiger.de/pub/publication/RQVGjhAdgfhzFDSogLu/content/RQVGjhAdgfhzFDSogLu/BAnz%20AT%2018.10.2012%20B1.pdf
- **ImmoWertV 2021, Anlage 4**, übernimmt die NHK 2010. Den Tabellenteil konnte ich bei buzer.de nur als Bild sehen, die Fußnote ist dort also nicht als Text geprüft.
- **§ 181 Abs. 2 BewG** (Korrektur D7, vollständig): „Ein- und Zweifamilienhäuser sind Wohngrundstücke, die bis zu zwei Wohnungen enthalten und kein Wohnungseigentum sind.“ Satz 2: Die Eigenschaft bleibt bei Mitbenutzung zu gewerblichen Zwecken erhalten, wenn sie weniger als 50 % (Wohn- und Nutzfläche) ausmacht. **„Genau 2 Wohnungen = Zweifamilienhaus“ ist eine Folgerung daraus, kein Wortlaut.** Abs. 9 verlangt eine abgeschlossene Wohnung (Wohnfläche soll mindestens 20 m²), der Code prüft nur die Zahl der Einheiten. https://www.buzer.de/181_BewG.htm
- **§ 181 Abs. 9 BewG**, Begriff der Wohnung: „baulich getrennte, in sich abgeschlossene Wohneinheit … selbständigen Zugang … Küche, Bad oder Dusche, Toilette … Die Wohnfläche soll mindestens 20 Quadratmeter betragen.“
  - Die BFH-Rechtsprechung zu § 75 BewG a. F. sagt dasselbe: Eine abgeschlossene Einliegerwohnung ist eine Wohnung, siehe BFH 1990, 24,47 m².

**Umsetzung (Phase 2):**
- `nhk2010.js` `zfhKorrektur`: nur bei `nhk_typ` 1.xx. Heute gilt er bei 1.xx bis 3.xx, wenn die Objektart ZFH ist, und das ist zu weit.
- Ein Haus mit genau 2 Wohnungen (erfasste Einheiten bzw. `units` = 2, kein Wohnungseigentum) zählt als Zweifamilienhaus, egal ob es EFH, ZFH oder „mit Einliegerwohnung“ heißt.

**Erwartete Änderung:**
- Ein freistehendes EFH mit Einliegerwohnung bekommt +5 % auf die Herstellungskosten.
- Ein DHH oder ZFH in Doppel- bzw. Reihenbauweise verliert die 5 %, falls es sie bisher bekam.
- Prüfstein Löhner Str. 278 (ZFH, Gutachten mit 1,05) muss unverändert bleiben, sofern es ein Typ 1.xx ist. Das prüfe ich in Phase 2.

---

## 4. MFH mit 2 Wohnungen: Verwaltungskosten

**Ergebnis:** Ein Gebäude mit zwei Wohnungen, das kein Wohnungseigentum ist, ist ein Zweifamilienhaus, gleich wie der Nutzer es nennt. Die Verwaltungskosten fallen **einmal je Wohngebäude** an.

**Zitate:**
- **Anlage 3 ImmoWertV, I.1**: „298 Euro jährlich je Wohnung bzw. je Wohngebäude bei Ein- und Zweifamilienhäusern · 357 Euro jährlich je Eigentumswohnung“, Stand 01.01.2021, fortgeschrieben nach III. https://www.buzer.de/Anlage_3_ImmoWertV.htm
- **§ 181 Abs. 2 BewG**, siehe oben: bis zu zwei Wohnungen bedeutet Zweifamilienhaus.
- Die ImmoWertV selbst definiert das Zweifamilienhaus nicht. Ich lege den Begriff wie im BewG aus. Das ist die einzige gesetzliche Begriffsbestimmung.
- Ergänzend zur Abgrenzung: Die NHK 2010 führen Mehrfamilienhäuser als eigene Gebäudeart 4.1 bis 4.3 (SW-RL Anl. 1 S. 12).

**Umsetzung (Phase 2):** Die Regel „Haus mit bis zu 2 Wohnungen trägt die Verwaltung einmal“ (D4/D5) gilt auch für die Objektart MFH mit genau 2 Wohnungen, im Ertragswert und in der App-BWK (`verwEinheiten`). Ab 3 Wohnungen gilt der Satz je Wohnung.

**Erwartete Änderung:** Ein MFH mit 2 WE hat 367 € statt 734 € Verwaltung (Satz 2026), der Ertragswert steigt leicht. Die Zahl der betroffenen Prod-Berichte bzw. Objekte zähle ich in Phase 2.

---

## 5. Haus-Check-Freigabe

**Ergebnis:** Erst nach D6 (Doppelzählung) und nach Punkt 1 bis 3 neu messen. Die Fälle sind Bückeburg, Bielefeld, Herford, Bremen und Enger. Danach legt Marcel die Prod-Freigabe fest.

**Erwartung:**
- Herford und Bielefeld liegen wieder etwa auf dem alten Wert, weil der Mietspiegel als Orientierung zählt und der Hauszuschlag bleibt.
- Bückeburg EFH 195 liegt etwa bei 5,3 statt 4,72 auf Prod.

---

## Offen bzw. nicht belegt
- Den BGH-Volltext von VIII ZR 58/08 konnte ich nicht abrufen. Ich gebe die Aussage nach Sekundärquellen wieder.
- Die Mietspiegelverordnung (MsV 2022) und § 558d BGB habe ich nicht geprüft, weil gesetze-im-internet.de nicht erreichbar war. Für die Fragen oben hängt das Ergebnis nicht daran: Herford ist ein einfacher Mietspiegel nach § 558c BGB.
- Zensus: Fallzahlen je Größenklasse und Gemeinde liegen uns nicht vor. Die Regel in Punkt 2 kommt ohne sie aus.

---

## Umsetzung R7 (v5500r7, staging `3d7cc7d9b`, Prod 1.0.288)

| Punkt | Umgesetzt | Fundstelle |
|---|---|---|
| 1 Herford und Register | (Korrektur D7: es waren 25 Umstellungen in 27 Dateien, nicht 22) 22 Dateien von `ausgeschlossen` auf `orientierung` gesetzt (nur Erhebungsdaten fehlen). Löhne bleibt `ausgeschlossen`, aber nur für EFH/DHH/RH (`gilt_fuer`), für Wohnungen im ZFH gilt der Mietspiegel. Die App liest die Regel jetzt je Bauform (`haus_regel_je_typ`). Bremen hat einen echten Beleg. | Herford S. 2, Hiddenhausen S. 1, Löhne S. 1/2, Bremen S. 11 Tab. 4, BGH VIII ZR 58/08 |
| 2 Ersatzklasse ab 180 m² | Mietniveau aus der Klasse 160 bis 179 der Gemeinde × Größenverhältnis des Kreises (höchstens 1,0). Ohne Kreiszellen gilt die eigene Klasse der Gemeinde. | Messung `mb.zensus_werte` 4000W-0009 (siehe Nr. 2) |
| 3 ZFH-Faktor 1,05 | Nur NHK-Typ 1.xx (freistehend). Ein Haus mit genau 2 Wohnungen zählt als ZFH. | SW-RL Anl. 1 S. 12 Fn. 3, § 181 Abs. 2 und 9 BewG |
| 4 MFH mit 2 WE | Verwaltung einmal je Wohngebäude, im Ertragswert und in der App-BWK | Anlage 3 I.1 ImmoWertV, § 181 Abs. 2 BewG |

**Register nach Gemeinde.** Maßstab: ausgeschlossen nur, wo der Wortlaut die Anwendung ausschließt.
- **Neu `orientierung`, nur Erhebungsdaten fehlen:**
  - Wolfsburg, Lingen, Velbert, Dortmund
  - Bedburg, Bergheim, Brühl, Elsdorf, Erftstadt, Frechen, Kerpen, Pulheim, Wesseling
  - Euskirchen, Weilerswist
  - Bergisch Gladbach, Kürten, Odenthal, Overath, Rösrath
  - Bünde, Vlotho, Herford, Hiddenhausen
  - Deggendorf
- **Bleibt `ausgeschlossen`,** weil der Wortlaut die Anwendung ausschließt:
  - Region Hannover (18 Gemeinden, „ausgenommen“), Winsen, Dresden, Offenbach, Aachen, Bonn, Hagen, Bamberg, Schweinfurt
  - Löhne und Rödinghausen nur für Einfamilienhäuser („Keine Anwendung“)
- **Offen:** Warendorf hat im selben Dokument einen eigenen einfachen Mietspiegel für Einfamilienhäuser (S. 19, Kapitel 3). Er ist nicht geerntet, die Regel bleibt deshalb unverändert. Das ist ein Ernte-Auftrag.

**Haus-Check-Tabelle.** Gemessen am 30.11.2026 über `/market-stats/schnellcheck`. Prod ist der heutige Haus-Check ohne Objektart, Staging der Stand R7 mit Objektart. Die ersparte Miete ist die Vergleichsmiete × (1 + 15 %), außer der Mietspiegel hat schon eine eigene Haus-Regel.

| Fall | Prod heute | Staging R7 | Änderung |
|---|---|---|---|
| Bückeburg EFH 195 m², Bj 1975 | 4,10 → 4,71 | 4,60 → 5,29 (Näherung, Ersatz mit Kreisverhältnis) | +12,3 % |
| Bielefeld EFH 140 m², Bj 1990, 8 Punkte | 7,22 → 8,30 | 7,22 → 8,30 (Mietspiegel, Orientierung) | 0 % |
| Herford DHH 120 m², Bj 1985, 4 Punkte | 7,04 → 8,10 | 7,04 → 8,10 (Mietspiegel, Orientierung) | 0 % |
| Bremen EFH 120 m², Bj 1975, mit und ohne Zustand | 5,85 → 6,73 | 5,33 → 5,33 (Mietspiegel −8,9 %, kein Pauschalzuschlag) | −20,8 % |
| Enger EFH 120 m², Bj 1975, 4 Punkte | 5,92 → 6,81 | 5,92 → 6,81 | 0 % |

**Bremen ist richtig angewandt.** Der qualifizierte Mietspiegel 2026 führt in Tabelle 4 auf S. 11 „Freistehendes Ein- und Zweifamilienhaus − 8,9 %“. Der Hauseffekt steckt dort also schon im Mietspiegel und ist negativ. Ein pauschaler Zuschlag von +15 % obendrauf widerspräche dem qualifizierten Mietspiegel. Eine DHH fällt nicht unter „freistehend“ und rechnet ohne Abschlag.

**Bestandsobjekte auf Prod, nur lesend gezählt:**
- Es gibt kein MFH mit 2 WE, also keine Änderung bei der Verwaltung.
- Kein ZFH, DHH oder RH hat den Faktor 1,05 neu bekommen oder verloren. Die beiden ZFH in Hiddenhausen haben Hausform 1 und bleiben bei 1,05.
- Kein Haus wird ab 180 m² als eine Wohnung gerechnet.
- **Betroffen sind die zwei ZFH in Hiddenhausen** (233 m², 2 Einheiten). Die Vergleichsmiete der App kommt jetzt aus dem Mietspiegel statt aus der Näherung: Mittelwert 5,89 statt 5,95 €/m², oberer Wert 6,96 statt 6,35 €/m².
- Gespeicherte Berichte ändern sich nicht. Die neuen Regeln gelten für neue Abrufe.
- Der Haus-Check auf Prod schickt keine Objektart und ist unverändert (Bückeburg 4,10). Er wartet auf Marcels Freigabe (`tools/dhh-pruefen-offen.json`, R2 bis 14.12.).

## Nachtrag D8 (30.11.2026)
- **Hausansatz der Näherung:** EFH, DHH und RH als eine Wohnung bekommen in der Näherung einen gemessenen Hausansatz (EFH +11,4 %, DHH/RH +9,3 %), auch bei Ausschluss des Mietspiegels, ohne Mietspiegel und am Ende seiner Tabelle. ZFH nicht (seine Wohnungen stecken wie Wohnungen gleicher Größe in den Daten).
- **Ende der Tabelle:** endet die WOHNFLÄCHE des Mietspiegels vor dem Objekt, rechnet die Näherung mit dem Hinweis „Mietspiegel endet bei X m², DealPilot-Näherung“. Ein Baujahr außerhalb bleibt ohne Wert (v3266).
- **Haus-Check:** ohne Vergleichsmiete keine feste Zahl mehr (vorher 7,87 €/m² aus Bielefeld), „mit Hauszuschlag“ nur, wenn einer angewandt wurde.
- **Kreis Gütersloh:** Mietwohnungen aus Ein- und Zweifamilienhäusern einbezogen → gilt, kein Zuschlag. „Keine Angabe“ beim ZFH: kein Zuschlag. Bei EFH/DHH/RH bleibt der Hausansatz, weil der Wohnungswert solcher Mietspiegel gemessen auf Höhe der Näherung liegt (Median −4 bis +4 %), also wie ein Wohnungswert.

## Nachtrag D9 (30.11.2026, Prüfbericht D8)
- **Ende der Tabelle, Option B (umgesetzt):** endet der Mietspiegel vor dem Objekt (Wohnfläche über dem letzten Wert, unter dem ersten Wert oder Baujahr außerhalb), gibt es KEINEN Wert. Route, Wertkern, App und Haus-Check zeigen den Weg dorthin: „Mietspiegel endet bei X m². Für größere Flächen gibt es dort keinen amtlichen Wert. Genauer wird es mit Vergleichswohnungen oder einem Gutachten.“ (unter dem Anfang: „beginnt bei“). Grund: Wo die Quelle endet, endet die Rechnung; die frei gerechnete Näherung sprang an der Grenze gemessen um −22 bis +66 % (Bremen 140 → 141 m²: 5,24 → 8,57 €/m²), ihre Genauigkeit ist über 90 m² nicht gemessen. Der Bericht nimmt dann die übrige Ankerkette (amtliche Übersicht, Zensus, Angebot) und vermerkt das Ende am Anker.
- **Option C (nicht gebaut, zur Entscheidung):** Anschluss an den letzten Tabellenwert, Mietspiegel(Ende) × Näherung(Fläche) / Näherung(Ende), ausgewiesen als Stufe N „fortgeschrieben aus dem letzten Tabellenwert“. Bremen EFH 160 m² ergäbe rund 5,22 €/m² (Mietspiegel bei 140 m²: 5,24). Stetig, behält Niveau und Haus-Regel des Ortes.
- **Eine Zahl für den Hauseffekt:** Hauszuschlag nur aus FREIEN Mietspiegeln (Rechtevorbehalt v3260 ausgeschlossen): EFH +10,6 % (20 Familien, 47 Dokumente), DHH +10,5 % (19), RH +10,0 % (19), ZFH wie EFH (6 eigene Familien). Dieselbe Zahl gilt auf den Mietspiegel (Orientierung, keine Angabe) und als Hausansatz auf die Näherung (Ausschluss, kein Mietspiegel). Die eigene Messung gegen die Näherung (11,4 %) zerlegt sich in diesen Hauseffekt plus die Ortsabweichung einer Teilmenge und bleibt nur zur Information. Ab 180 m² ist der Abstand gemessen größer (rund 37 %, 7 Familien), zu dünn belegt, angesetzt ist derselbe Wert; der Hinweis sagt das.
- **ZFH und Häuser mit zwei Wohnungen:** je Wohnung derselbe Ansatz auf jedem Weg (Orientierung, keine Angabe, Näherung), Wert „wie Einfamilienhaus“, solange unter 10 Familien einen eigenen ZFH-Wert führen (heute 6, Median der eigenen Werte rund +8 %). Kein Ansatz nur bei `gilt` (der Mietspiegel enthält die Wohnungen in Ein- und Zweifamilienhäusern).
- **Register:** Gütersloh-Stadt `gilt` (PDF-S. 9 Nr. 5.1). Für 8 Kreis-Gemeinden (Halle, Harsewinkel, Herzebrock-Clarholz, Rheda-Wiedenbrück, Schloß Holte-Stukenbrock, Steinhagen, Verl, Werther) ist das eigene Dokument nicht gefunden, der Beleg sagt das offen (Wortlaut der Kreisvorlage). Warendorf: der eigene EFH-Mietspiegel (Kapitel 3, S. 19 bis 22: Basistabelle 71 bis 200 m² in drei Klassen, vier Baualtersklassen, Modernisierung +1,13 €/m² ab 9 Punkten, Lagezonen) ist NICHT geerntet; er braucht eine eigene Haus-Tabelle im Register (eigenes Paket).
