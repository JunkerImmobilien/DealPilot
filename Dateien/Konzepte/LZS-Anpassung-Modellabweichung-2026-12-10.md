# Liegenschaftszins anpassen, wenn das Objekt vom Modell abweicht

Fachrecherche vom 10.12.2026. Anlass: Marcels Frage *„recherchier das mal ob das
richtig ist wenn wir das machen. wenn das so ist ja“*. Fall: MFH im Kreis Herford,
Ertragswert 940.000 € (1.815 €/m², Rohertragsfaktor 20,3) gegen Kauffälle mit
Rohertragsfaktor rund 15,8 und Vergleichsangebote von 1.354 bis 1.406 €/m².

Es wurde nichts am Code geändert. Die Rechnungen laufen am echten Kern
(`ErtragswertService.ertragswert`, `immowertv.barwertfaktor`), Skript im Scratchpad
(`lzsanp/herford.mjs`, Muster `mb709/ew.mjs`).

---

## 1 · Kurzantwort

**Ja. Die Anpassung ist nicht nur erlaubt, sie ist der Regelfall der Verordnung.**
§ 33 ImmoWertV sagt nicht „kann“, sondern „ist … zu prüfen und bei etwaigen
Abweichungen … anzupassen“. Ein Satz, der aus Kauffällen mit Ø 31 Jahren
Restnutzungsdauer abgeleitet ist, passt nicht ohne Weiteres auf ein Haus mit
52,6 Jahren.

**Aber nur unter Bedingungen**, und genau die entscheiden, ob DealPilot das
automatisch tun darf:

1. **Der Weg muss belegt sein.** § 9 Abs. 1 Satz 3 nennt drei Wege:
   Umrechnungskoeffizienten, marktübliche Zu- oder Abschläge, „in anderer
   geeigneter Weise“. ImmoWertA ergänzt: auch durch geeignete statistische
   Methoden. Ein frei gegriffener Zuschlag ist keiner dieser Wege.
2. **Modellkonformität bleibt Pflicht** (§ 10, ImmoWertA zu § 33). Die
   Anpassung darf das Ableitungsmodell (hier AGVGA NRW, GND 80, RND nach
   Anlage 2, marktübliche Miete) nicht verlassen.
3. **Keine Doppelberücksichtigung** (ImmoWertA 9.(1)): Restnutzungsdauer und
   Miete hängen zusammen, ein jüngeres Haus hat die höhere Miete. Beide getrennt
   zu verschieben, zählt denselben Effekt zweimal.
4. **Was sich nicht sachgerecht über den Zins anpassen lässt, gehört in die
   besonderen objektspezifischen Grundstücksmerkmale** (ImmoWertA zu § 33,
   § 8 Abs. 3), nicht in einen erfundenen Zins.
5. **Fehlen geeignete Daten, darf geschätzt werden, die Grundlage ist zu
   dokumentieren** (§ 9 Abs. 3). Für eine Software heißt das: die Schätzung
   ist eine DealPilot-Ableitung und muss so heißen.

**Richtung im Fall:** Für Mehrfamilienhäuser zeigen alle amtlichen Funktionen im
Register dieselbe Richtung: **längere Restnutzungsdauer, höherer
Liegenschaftszins.** Der amtliche 2,8 % ist für dieses Objekt also zu niedrig,
der Ertragswert zu hoch. Die Größenordnung aus zwei unabhängigen Messungen:
**rund +0,3 bis +0,5 Prozentpunkte** für +21,6 Jahre. Das ergibt **rund 3,2 %
und einen Ertragswert um 855.000 €** statt 940.000 €.

---

## 2 · Rechtsrahmen mit Wortlaut

Quelle Verordnung: gesetze-im-internet.de/immowertv_2022 (gelesen 10.12.2026).
Quelle Anwendungshinweise: ImmoWertA-Hessen (inhaltsgleich mit den
Muster-Anwendungshinweisen des Bundes, von der Fachkommission Städtebau am
20.09.2023 zur Kenntnis genommen), PDF
https://hvbg.hessen.de/sites/hvbg.hessen.de/files/2024-02/20240221_immowerta-hessen-bf.pdf
Seitenzahlen unten sind die dieses PDFs.

### § 33 ImmoWertV (objektspezifisch angepasster Liegenschaftszinssatz)

> „Zur Ermittlung des objektspezifisch angepassten Liegenschaftszinssatzes ist der
> nach § 21 Absatz 2 ermittelte Liegenschaftszinssatz auf seine Eignung im Sinne
> des § 9 Absatz 1 Satz 1 zu prüfen und bei etwaigen Abweichungen nach Maßgabe
> des § 9 Absatz 1 Satz 2 und 3 an die Gegebenheiten des Wertermittlungsobjekts
> anzupassen.“

§ 34 Abs. 1 ImmoWertV (Barwertfaktor, Wortlaut über buzer.de): Barwertfaktoren
„auf der Grundlage der Restnutzungsdauer und des objektspezifisch angepassten
Liegenschaftszinssatzes“. Der angepasste Zins ist also der, mit dem gerechnet wird.

### § 9 Abs. 1 ImmoWertV (Eignung und Anpassung)

- Satz 1: Daten sind geeignet, wenn sie hinsichtlich Aktualität und
  Repräsentativität den Grundstücksmarkt zutreffend abbilden.
- Satz 2: Abweichungen der allgemeinen Wertverhältnisse über Indexreihen oder
  in anderer geeigneter Weise an den Stichtag anpassen.
- **Satz 3:** „Wertbeeinflussende Abweichungen der Grundstücksmerkmale des
  Wertermittlungsobjekts sind durch geeignete Umrechnungskoeffizienten, durch
  eine Anpassung mittels marktüblicher Zu- oder Abschläge oder in anderer
  geeigneter Weise zu berücksichtigen.“ (Satzanfang am Portal gegengelesen, der
  Rest der Aufzählung als Inhaltsangabe des Portals bestätigt.)
- Abs. 3: Stehen keine geeigneten Daten zur Verfügung, können sie oder die
  Werteinflüsse sachverständig geschätzt werden, **die Grundlagen der Schätzung
  sind zu dokumentieren.**

### § 10 ImmoWertV (Modellkonformität)

Abs. 1: Bei Anwendung sonstiger für die Wertermittlung erforderlicher Daten
„sind dieselben Modelle und Modellansätze zu verwenden“, die der Ermittlung
zugrunde lagen, unter Beachtung der Modellbeschreibung nach § 12 Abs. 6.

### § 21 Abs. 2 ImmoWertV

Liegenschaftszinssätze sind Kapitalisierungszinssätze, mit denen Verkehrswerte
„im Durchschnitt marktüblich verzinst werden“ (so auch wörtlich im
Grundstücksmarktbericht 2026 Kreis Coesfeld, S. 73). **Durchschnitt** ist das
Stichwort: der Satz gilt für das Durchschnittsobjekt der Stichprobe.

### ImmoWertA

| Stelle | Inhalt | Seite |
|---|---|---|
| **zu § 33** | „Zur Sicherstellung der Modellkonformität sind bei der Wertermittlung das bei der Ermittlung des Liegenschaftszinssatzes (§ 21 Absatz 2) verwendete Ableitungsmodell und die zugrunde gelegten Modellansätze zu beachten (vgl. § 10 Absatz 1).“ | 34 |
| **zu § 33** | „Erhebliche Abweichungen der wertbeeinflussenden Grundstücksmerkmale, die nicht sachgerecht über eine Anpassung des Liegenschaftszinssatzes oder anderweitig berücksichtigt werden können, sind in der Regel als besondere objektspezifische Grundstücksmerkmale zu berücksichtigen (vgl. § 8 Absatz 3 Satz 1).“ | 34 |
| **zu § 33** | Der angepasste Zins nur auf die Wertanteile, die auch der Ableitung zugrunde lagen; andere Wertanteile als boG. | 34 |
| **9.(1)** | Gliederung: Eignung (Satz 1), Anpassung an Wertverhältnisse (Satz 2), Anpassung an abweichende Grundstücksmerkmale (Satz 3); § 33 ausdrücklich unter den Anwendungsfällen. Eignung nur prüfbar, wenn eine Modellbeschreibung vorliegt. | 18 |
| **9.(1)** | „Bei starken Abweichungen … der Grundstücksmerkmale ist zu prüfen, ob eine Anpassung noch sachgerecht ist.“ | 19 |
| **9.(1)** | „Die Berücksichtigung von wertbeeinflussenden Unterschieden kann auch durch geeignete statistische Methoden erfolgen.“ | 20 |
| **9.(1)** | „Werden mehrere Anpassungen erforderlich, sind eventuelle Abhängigkeiten zwischen den unterschiedlichen Einflussgrößen zu beachten; eine Doppelberücksichtigung ist auszuschließen.“ | 20 |
| **8.(3).1** | Einordnung als boG kommt in Betracht, „wenn das Merkmal erheblich von den zugrunde gelegten Modellen oder Modellansätzen abweicht.“ | 16 |
| **zu § 10** | Modellkonformität im Ertragswert „insbesondere hinsichtlich der Verwendung von Liegenschaftszinssätzen und der ihnen zugrundeliegenden Modellansätze“. | 21 |
| **Anhang A.II** | Muster-Modellbeschreibung: der Liegenschaftszins kann als **Funktion der Restnutzungsdauer** veröffentlicht werden (Beispiel `11,398 − 1,896 × ln(RND) − …`); aus signifikanten Einflüssen „können auch Umrechnungskoeffizienten abgeleitet werden“. | 77–78 |

**Wörtlich zur Restnutzungsdauer, Miete oder Objektgröße sagen weder
Verordnung noch ImmoWertA etwas Bestimmtes.** Es gibt keine Schwelle („ab x Jahren
außerhalb des Modells“) und keine Zahl je Jahr. Die ImmoWertA nennt die
Restnutzungsdauer nur im Anhang als Beispiel einer Einflussgröße.
**Vorsicht beim Anhang-Beispiel:** dort FÄLLT der Zins mit der Restnutzungsdauer
(„um x %-Punkte niedriger, wenn die Restnutzungsdauer sich … verlängert“). Das
ist ein Formatmuster mit Platzhaltern, keine Marktaussage, belegt aber: die
Richtung ist eine Frage der örtlichen Auswertung, nicht der Verordnung.

### Was daraus folgt

| Weg | rechtlich | für DealPilot |
|---|---|---|
| (a) Funktion/Umrechnung des Ausschusses selbst | § 9 Abs. 1 S. 3 „Umrechnungskoeffizienten“, ImmoWertA Anhang A | **läuft seit v3009** (`lib/lzs_anpassung.js`, „A, angepasst“) |
| (b) sachverständige Zu-/Abschläge | § 9 Abs. 1 S. 3 „marktübliche Zu- oder Abschläge“, Abs. 3 Schätzung mit Dokumentation | nur als **eigene Angabe** des Nutzers, oder als gekennzeichnete DealPilot-Ableitung (Stufe N), nie als „amtlich“ |
| (c) innerhalb Spanne/Standardabweichung | nicht ausdrücklich geregelt; die Streuung ist Teil der Veröffentlichung (AGVGA, ImmoWertA A.II „Vertrauensintervall“) | **als Deckel** jeder DealPilot-Anpassung geeignet |
| (d) Plausibilisierung über Rohertragsfaktor/Vergleichswert | § 6 Abs. 4 ImmoWertV (Würdigung der Aussagefähigkeit der Ergebnisse) | **läuft teilweise** (Modellprüfung, K7), als Gegenprobe ausbauen |
| (e) boG | ImmoWertA zu § 33 und 8.(3).1, wenn über den Zins nicht sachgerecht | für die RND **nicht passend**: die RND ist ein allgemeines Merkmal und geht über den Barwertfaktor bereits ein. boG nur für echte Sonderfälle (Leerstand, Instandhaltungsstau) |

---

## 3 · Fachliteratur und Praxis

**Gelesen und belegt:**

- **Grundstücksmarktbericht 2026 Kreis Coesfeld** (NRW, AGVGA-Modell wie
  Herford), https://www.kreis-coesfeld.de/media/default/62-Vermessung-Kataster/Downloads/MB_2026.pdf
  - S. 73: „Die Höhe des Liegenschaftszinssatzes ist u.a. von folgenden Faktoren
    abhängig: Restnutzungsdauer der Gebäude, Rohertrag, Höhe der
    Bewirtschaftungskosten, Lage des Grundstücks“.
  - S. 74 (Ein-/Zweifamilienhäuser): „Je länger die Restnutzungsdauer der
    Gebäude, desto höher ist der Liegenschaftszinssatz.“
  - S. 75: veröffentlicht zu jedem Satz Mittel **und Standardabweichung** der
    Kennzahlen, auch der RND (MFH: Ø 42 J., Std.-Abw. 14 J.). Damit lässt sich
    „wie weit draußen“ in Standardabweichungen messen. Herford führt im Register
    nur die Streuung des Zinses (1,0), nicht die der RND.
- **ImmoWertA Anhang A.II** (oben): Ausschüsse dürfen und sollen Abhängigkeiten
  als Funktion oder Umrechnungskoeffizient veröffentlichen.
- **Modellbeschreibung Sachsen-Anhalt** (Geodatenportal, liegzinss_tze_rohertragfaktoren_modellbeschreibung.pdf):
  Ergebnisse sind nur marktgerecht, „wenn sie in dem Modell Verwendung finden, in
  dem sie abgeleitet worden sind“.

**Nicht eingesehen, nur als Hinweis:** Kleiber, *Verkehrswertermittlung von
Grundstücken* (Kommentierung zu § 33 und zur Ableitung des Liegenschaftszinses),
GuG-Aufsätze zur RND-Abhängigkeit, ein Aufsatz „Die Bedeutung von
Restnutzungsdauer und Objektgröße für die Höhe des Liegenschaftszinssatzes“ (ÖStZ
2014/969, Österreich), das AGVGA-NRW-Modell zur Ableitung (Originaltext nicht
gefunden). **Daraus wird hier nichts zitiert.** Wer es braucht: Marcel hat als
Sachverständiger vermutlich Zugriff auf den Kleiber; die Stelle wäre die
Kommentierung zu § 33 ImmoWertV.

**Nicht neu geprüft:** der „hessische Leitfaden II“ mit ±20 % Miete, auf den sich
`lib/modellpruefung.js` beruft.

### Amtliche RND-Abhängigkeit im Register (Stand Repo 10.12.2026)

Gezählt über alle `lib/register/*.json`, nur `kennzahl = liegenschaftszinssatz`
(5.764 Sätze):

| Art | Sätze | Ausschüsse | Länder | nutzt DealPilot? |
|---|---:|---:|---|---|
| Formel mit RND-Achse (`baender_1d`, `stufen_1d`, `log_1d`, `matrix_kategorial`, `verzweigt`, `baender_kategorial`) | 79 | 7 (NI-Landesmodell MFH, Wiesbaden, Böblingen, Schwarzwald-Baar-Südwest, Horb, Heilbronn, ein weiterer BW) | NI, HE, BW | **ja**, Funktion rechnet objektspezifisch (`swf_modelle.js`), Etikett „A, angepasst“ |
| RND-Bänder als eigener Zweig (`…_rnd21_35`) | 32 | 2 (Dresden, Leipzig) | SN | **ja**, über die Zweigwahl (`zweigwahl.js`, rnd_von/rnd_bis) |
| Regressionsformel mit 1/RND (`formelwerk`) | 1 | Sachsen-Anhalt (MFH) | ST | ja als Formelwerk, gültig nur RND 23 bis 49 |
| Umrechnungskoeffizient RND als Korrektur (`korrekturen`, Einheit Faktor) | 18 | 1 (Aurich, Gewerbe) | NI | **ja**, `lzs_anpassung.js` (v3009) |
| RND nur als Tabelle/Text (`nach_rnd` Segeberg, Altersfaktor Hamburg im Formelwerk) | einzelne | 2 | SH, HH | Hamburg ja (Formelwerk), Segeberg-Tabelle **nein** (Satz ohne Formel) |
| **NRW (Herford und 70 weitere): Konstante, keine RND-Funktion** | ~200 MFH-Sätze | 70+ | NW | nichts anzupassen, nur Ø RND im Modellansatz |

**Richtung je Teilmarkt:**

| Teilmarkt | Befund (amtlich) | Richtung |
|---|---|---|
| **MFH** | NI-Landesmodell (796 Gemeinden, Median 31 → 52,6 J.: 3,56 → 3,82 %), Sachsen-Anhalt (2,77 → 4,37 % bis RND 49), Dresden offene Bauweise (21–35 J.: 1,39 %, 36–55 J.: 2,78 %), Leipzig Altbau (25–34 J.: 1,4 %, ab 35 J.: 2,4 %), Wiesbaden (20–29 J.: 2,5 %, ab 30 J.: 3,0 %) | **einheitlich steigend** |
| EFH/ZFH | Coesfeld steigend (Text), Schwarzwald-Baar fallend (`−1,503 ln RND`), Segeberg fallend (3,08 % bei 10 J. → 2,70 % bei 60 J.) | **uneinheitlich** |
| ETW | Böblingen steigend, Horb fallend | **uneinheitlich** |
| Gewerbe | Aurich fallend (Faktor 1,14 bei 20 J. → 0,84 bei 50 J.) | fallend |

**Größenordnung für MFH (das ist der Kern der Antwort):**

1. **NI-Landesmodell** (eine Regression je Gemeinde, gleicher Bodenrichtwert):
   Median Faktor 1,094 für 31 → 52,6 Jahre, Spanne über die Gemeinden 0,84 bis
   1,37. Auf 2,8 % angewandt: **3,06 %**.
2. **NRW-Querschnitt** (eigene Messung, AGVGA-Modell wie Herford): 195 amtliche
   MFH-Sätze 2023–2025 mit Ø RND und Zins. Steigung **+0,020 pp je Jahr Ø RND
   (95 %: ±0,016)**, je Jahrgang 0,019 bis 0,029, R² nur 0,02 bis 0,07. Für
   +21,6 Jahre: **+0,41 bis +0,48 pp → 3,21 bis 3,28 %.**
   Ehrlich: das ist ein Vergleich ZWISCHEN Ausschüssen (Region und RND
   vermischt), die Ausschuss-Mittel reichen nur von 15 bis 51 Jahren, das
   Objekt liegt mit 52,6 knapp darüber. Die Mietsteigung im selben Querschnitt
   ist negativ und deshalb unbrauchbar (Regionseffekt).
3. **Ostdeutsche Funktionen** (Dresden, Leipzig, Sachsen-Anhalt) zeigen einen
   deutlich stärkeren Effekt (Faktor 1,6 bis 2,0), bei kleinen Fallzahlen in den
   oberen Bändern (Dresden 36–55 J.: n = 14) und anderem Markt.

Die zwei unabhängigen, westdeutschen und modellnahen Messungen liegen zusammen:
**+0,3 bis +0,5 pp.**

---

## 4 · Der Herford-Fall am echten Kern

Eingaben wie Bericht 709: MFH, Bj 1996, 518 m², 8 WE, Rohertrag 46.308 €/Jahr
(7,45 €/m²), BWK 29,7 %, Bodenwert 205.402 €, GND 80, RND 52,6.
Satz: Gutachterausschuss Kreis und Stadt Herford, MFH, Berichtsjahr 2025,
**2,8 %, Streuung 1,0, n = 113, Ø RND 31, Ø Miete 5,80 €/m², Ø Kaufpreis
1.100 €/m², Ø Objektgröße 499 m², BWK 29,7 %, Stufe A**
(`lzs-swf-2026-nachernte.json`, Quelle BORIS-NRW GMDNRW_CSV.zip, dl-de/zero-2-0).

| # | Ansatz | LZS | Barwertfaktor | Ertragswert | €/m² | Rohertragsfaktor |
|---|---|---:|---:|---:|---:|---:|
| 1 | amtlich, unangepasst (heute) | 2,80 % | 27,36 | **940.000** | 1.815 | 20,3 |
| 2 | Kontrolle: derselbe Satz bei Ø RND 31 | 2,80 % | 20,54 | 755.000 | 1.458 | 16,3 |
| 3 | relativ wie NI-Landesmodell (×1,094) | 3,06 % | 25,97 | 885.000 | 1.708 | 19,1 |
| 4 | **NRW-Querschnitt +0,44 pp** | **3,24 %** | 25,10 | **855.000** | 1.651 | 18,5 |
| 5 | +0,5 Standardabweichung | 3,30 % | 24,81 | 845.000 | 1.631 | 18,2 |
| 6 | +1 Standardabweichung (Rand der Spanne) | 3,80 % | 22,62 | 765.000 | 1.477 | 16,5 |
| 7 | relativ wie Sachsen-Anhalt (×1,58) | 4,42 % | 20,30 | 680.000 | 1.313 | 14,7 |

Rückwärts gerechnet, welcher Zins andere Maßstäbe trifft:

| Ziel | Ertragswert | nötiger LZS |
|---|---:|---:|
| Angebote unten 1.354 €/m² | 701.372 | 4,26 % |
| Angebote oben 1.406 €/m² | 728.308 | 4,07 % |
| Rohertragsfaktor 15,8 der Kauffälle | 731.666 | 4,03 % |

**Lesart:**

- Zeile 2 zeigt, dass der Kern modellkonform rechnet: mit der Ø RND der
  Stichprobe kommt bei 7,45 €/m² 1.458 €/m² heraus, auf die Ø Miete 5,80
  umgerechnet rund 1.135 €/m², also das Ø Kaufpreisniveau 1.100. **Die gesamte
  Lücke 755.000 → 940.000 € entsteht durch die längere Restnutzungsdauer**, die
  der Barwertfaktor voll durchreicht (20,54 → 27,36), während der Markt sie laut
  allen MFH-Funktionen nur teilweise bezahlt.
- Die belegbare Anpassung (Zeile 3 bis 5) holt davon **55.000 bis 95.000 €**
  zurück. Ergebnis um **855.000 €**.
- Die Angebote (Zeile 7 rückwärts) verlangen über 4 %, also mehr als eine
  Standardabweichung über dem Satz. **Dem darf der Zins nicht hinterherlaufen**:
  die Angebote sind überwiegend ältere Häuser mit niedrigerer Miete, und ein Zins
  außerhalb der Streuung ist nicht mehr „angepasst“, sondern ersetzt. Der Abstand
  gehört als Gegenprobe in den Bericht, nicht in den Zins.
- Der Rohertragsfaktor 15,8 der Kauffälle gilt für das Ø-Objekt (31 J.). Ein
  Objekt mit 52,6 J. darf höher liegen. Er ist deshalb Plausibilisierung, kein
  Sollwert.

---

## 5 · Empfehlung für DealPilot

### Methode „RND-Anpassung, Stufe N“ (Vorschlag)

**Was:** Weicht die RND des Objekts erheblich von der Ø RND des verwendeten
Satzes ab und führt der Ausschuss selbst **keine** RND-Funktion, wird der Zins
um eine DealPilot-Steigung je Jahr verschoben:

```
LZS_angepasst = LZS_amtlich + s × (RND_Objekt − RND_Ø Satz)
```

- `s` je Teilmarkt aus den amtlichen Sätzen gelernt, wie die LZS-Formel
  (`formeln-nachlernen.mjs`): Querschnitt der Sätze mit Ø RND (NRW, rund 200 MFH)
  und, wo vorhanden, die Funktionen der Ausschüsse (NI-Landesmodell). Heute
  gemessen: **s ≈ 0,02 pp je Jahr für MFH.**
- **Nur MFH** (und ggf. Dreifamilienhaus/gemischt nach eigener Messung). Für
  EFH/ZFH/ETW ist die Richtung amtlich uneinheitlich, dort **keine Anpassung**,
  nur der bestehende Hinweis.
- **Auslöser:** dieselbe Schwelle wie K7 und Modellprüfung (Abweichung > 20
  Jahre), oder besser > 1 Std.-Abw. der RND, wo der Ausschuss sie führt
  (Coesfeld-Muster). Darunter keine Anpassung: das ist Streuung des Satzes.
- **Deckel: höchstens ±1 Streuung des Satzes** (Herford 1,0 pp). Darüber wird
  nicht weiter angepasst, sondern gemeldet: „Objekt liegt außerhalb dessen, was
  der Satz trägt“.
- **Nie extrapolieren** über die Spanne, aus der `s` gelernt ist (Ø RND der
  Sätze 15 bis 51 J.). Herford mit 52,6 liegt am Rand; Vorschlag: Abweichung auf
  den Lernbereich kappen und dies nennen.
- **Keine zweite Anpassung über die Miete** (ImmoWertA 9.(1),
  Doppelberücksichtigung). Die Mietabweichung bleibt Hinweis in der
  Modellprüfung.
- **Vorrang:** eigene Angabe > Funktion des Ausschusses (A, angepasst) >
  RND-Anpassung N > unangepasst mit Hinweis. Wo der Ausschuss eine RND-Funktion
  oder RND-Bänder führt, greift N nie.
- **Aktivierung nur mit Gegenprobe** wie bei der LZS-Formel: Leave-one-Ausschuss
  über die NRW-MFH-Sätze, Fehler des Kaufpreises (aus Ø Miete, Ø RND, Ø BWK) mit
  und ohne Anpassung. N geht nur an, wo gemessen genauer.

### Kennzeichnung im Bericht

Rechenweg:
> Liegenschaftszinssatz des Gutachterausschusses Kreis Herford 2,8 % (amtlich,
> Kauffälle mit Ø 31 Jahren Restnutzungsdauer) → an die Restnutzungsdauer
> dieses Objekts (52,6 Jahre) angepasst **3,2 %** (DealPilot-Anpassung, Stufe N,
> abgeleitet aus amtlichen Liegenschaftszinssätzen für Mehrfamilienhäuser;
> innerhalb der Streuung des Ausschusses von ±1,0 Prozentpunkten).
> Deine eigene Angabe ist genauer.

- Der amtliche Wert bleibt sichtbar, die Anpassung steht daneben (wie „A,
  angepasst“, aber Etikett **„N, DealPilot-Anpassung“**, nie „amtlich“).
- Belastbarkeit wie Stufe N (−25 bei der LZS-Formel) oder kleiner, weil der
  Ausgangswert amtlich bleibt. Vorschlag: −10, statt heute −8 je abweichendem
  Merkmal ohne Wertänderung.
- Gegenprobe im Bericht: Rohertragsfaktor des Objekts gegen den der Kauffälle,
  Ertragswert je m² gegen Angebote, mit dem Satz, dass ein jüngeres Objekt höher
  liegen darf.

### Grenzen

- Die Steigung ist schwach belegt (R² unter 0,1 im Querschnitt). Sie taugt für
  die **Richtung und eine vorsichtige Größe**, nicht für eine Feinabstimmung.
- Kein Ersatz für die Würdigung eines Sachverständigen: ein Gutachter darf mit
  Begründung weiter gehen (bis Zeile 6), DealPilot nicht.
- Wo der Ausschuss keine Ø RND veröffentlicht, gibt es nichts zu messen, also
  keine Anpassung (heute „nicht prüfbar“).
- Die RND des Objekts selbst ist geschätzt (Anlage 2, Modernisierungspunkte).
  Ein Fehler dort wirkt doppelt: im Barwertfaktor und in der Anpassung. Bei
  „RND ohne Punkte“ die Anpassung nur mit Hinweis.

### Alternative ohne neue Stufe (Variante B)

Wert bleibt amtlich unangepasst (940.000 €), der Bericht zeigt aber zusätzlich
die **Spanne aus der Streuung des Satzes** (2,8 % → 940.000 €, 3,8 % →
765.000 €) und den Satz „Bei dieser Restnutzungsdauer liegt der Zins nach allen
amtlichen Funktionen für Mehrfamilienhäuser eher höher, der Ertragswert eher am
unteren Teil der Spanne.“ Das bleibt ganz amtlich, ist aber für den Kunden die
schwächere Zahl: 940.000 € steht als Wert da.

---

## 6 · Offene Entscheidungen für Marcel

1. **Verhältnis zur Entscheidung vom 27.10.2026** (v3010: DealPilot-Merkmalskatalog
   zum Zins gestrichen, *„ImmoWertA kennt diesen Weg nicht“*). Der damalige
   Katalog hatte frei gesetzte Gewichte. Der Vorschlag hier ist anders: eine aus
   amtlichen Sätzen gemessene Steigung, gedeckelt durch die Streuung, gekennzeichnet
   als Stufe N. Rechtsgrundlage: § 9 Abs. 1 S. 3 „in anderer geeigneter Weise“,
   ImmoWertA 9.(1) „geeignete statistische Methoden“, § 9 Abs. 3 mit
   Dokumentation. **Gilt die Streichung auch dafür, oder ist das der erlaubte
   Weg?**
2. **Variante A (Stufe N, Wert ändert sich, Herford ≈ 855.000 €) oder Variante B
   (Wert bleibt 940.000 €, Spanne und Hinweis)?**
3. **Nur MFH** oder auch Dreifamilienhaus und gemischt genutzt (nach eigener
   Messung)? EFH/ZFH/ETW bleiben nach der Datenlage ohne Anpassung.
4. **Auslöser:** 20 Jahre wie K7, oder 1 Standardabweichung der RND, wo der
   Ausschuss sie veröffentlicht?
5. **Deckel:** ±1 Streuung des Satzes, oder enger (±0,5)?
6. **Miete:** bleibt sie wie vorgeschlagen nur Hinweis (wegen
   Doppelberücksichtigung), oder soll bei Mietabweichung OHNE RND-Abweichung eine
   eigene Anpassung kommen? (Berlin veröffentlicht den Zins als Funktion der
   Objektkaltmiete, steigend; für NRW gibt es keine belastbare Messung.)
7. **Kleiber/GuG:** Marcel als Sachverständiger kennt die Kommentierung. Deckt
   sie die Richtung „längere RND, höherer Zins“ bei MFH und eine Anpassung
   innerhalb der Streuung? Falls ja, bitte Fundstelle, dann kommt sie in den
   Kopf des Kerns.
8. **Herford-Bericht 2026 selbst** einsehen: führt der Ausschuss eine
   Standardabweichung der RND oder einen Satz zur RND-Abhängigkeit (wie
   Coesfeld)? Dann wäre er die bessere Quelle als der Querschnitt.

---

## 7 · Fundstellen

- ImmoWertV 2021: https://www.gesetze-im-internet.de/immowertv_2022/__9.html,
  `__10.html`, `__33.html` (gelesen 10.12.2026)
- ImmoWertA-Hessen (Muster-Anwendungshinweise des Bundes, FK Städtebau
  20.09.2023): https://hvbg.hessen.de/sites/hvbg.hessen.de/files/2024-02/20240221_immowerta-hessen-bf.pdf,
  S. 16 (8.(3).1), 18–20 (9.(1)), 21 (zu § 10), 34 (zu § 33), 77–78 (Anhang A.II)
- Grundstücksmarktbericht 2026 Kreis Coesfeld, S. 73–75
- Grundstücksmarktbericht 2026 Kreis Paderborn, S. 38–40 (MFH 1,7 ± 0,9 %, keine
  Anwendungshinweise zur RND): https://www.kreis-paderborn.de/gutachterausschuss/Produkte/Grundstucksmarktbericht/GMB_32100_2026.pdf
- Modellbeschreibung Sachsen-Anhalt: https://geodatenportal.sachsen-anhalt.de/gfds/datei/anzeigen/id/466708,501/liegzinss_tze_rohertragfaktoren_modellbeschreibung.pdf
- Register (Repo): `lzs-ni-mfh-landesmodell-2026.json` (GAG NI, S. 11),
  `lzs-st-th-sh-ni-2025.json` (Sachsen-Anhalt MFH S. 2; Aurich S. 42–44),
  `dresden.json` (S. 87, 90), `leipzig.json`, `laender2.json` (Wiesbaden),
  `ernte-sh-20261122.json` (Segeberg S. 85), `lzs-swf-2026-nachernte.json`
  (Herford MFH 2025)
- Code: `lib/modellpruefung.js` (Hinweis, ändert keinen Wert),
  `services/ValuationService.js` K7, `lib/lzs_anpassung.js` (v3009, § 33 nur mit
  Funktion desselben Satzes), `lib/zweigwahl.js` (RND-Bänder)
- Frühere Entscheidung: `wissen/2026-10-27.md` Abschnitt 2,
  `claude/projektanweisung-hauptapp.md` Journal v3009/v3010
