# Erbbaurecht im Marktbericht: welcher Zins, welcher Bodenwert

Stand 30.11.2026, Paket v5320e3. Anlass sind Marcels Antworten zu den Bewertungsfragen aus H2 (Habighorst 17). Zum Kapitalisierungszins: „so wie es richtig ist“. Zum Bodenwert: „so wie es richtig ist, bitte recherchieren“.

## Fundstellen

- **ImmoWertV 2021 §§ 48 bis 52**, gesetze-im-internet.de/immowertv_2022, abgerufen am 30.11.2026.
- **ImmoWertA**, die Muster-Anwendungshinweise des BMWSB von 2023, gelesen in der hessischen Fassung vom 21.02.2024 (hvbg.hessen.de, `20240221_immowerta-hessen-bf.pdf`). Benutzt sind die Nummern 48.1 bis 52.4 und Anhang G („Beispielrechnungen zum Erbbaurecht und zum Erbbaugrundstück“, S. 118 bis 121).
- **vhw werkSTADT Nr. 64 (2023)**, „Kommunale Erbbaurechte“. Dort wird untersucht, ob sich der Erbbauzinssatz über den Liegenschaftszins des Volleigentums annähern lässt. Das stützt die Hilfsregel aus ImmoWertA 50.1 fachlich.

## Was die Verordnung vorgibt

- **§ 49 Abs. 1 Satz 2:** Der Wert des fiktiven Volleigentums ist der *marktangepasste* vorläufige Vergleichs-, Ertrags- oder Sachwert ohne besondere objektspezifische Grundstücksmerkmale. Der Ausgangswert ist also der Sachwert nach Sachwertfaktor bzw. der Ertragswert.
- **§ 50 Abs. 2:** Der finanzmathematische Wert ist die Summe aus
  1. dem Volleigentum **abzüglich des Bodenwerts des fiktiv unbelasteten Grundstücks** und
  2. der über die Restlaufzeit kapitalisierten Differenz aus angemessenem und erzielbarem Erbbauzins.

  Überdauert die Restnutzungsdauer die Restlaufzeit, wird zusätzlich der nicht zu entschädigende Gebäudeanteil abgezinst und abgezogen.
- **§ 50 Abs. 3:** Der angemessene Erbbauzins ist der Bodenwert mal dem angemessenen Erbbauzinssatz. Das ist der Satz bei Neubestellung „oder ein anderer geeigneter Zinssatz“.
- **§ 49 Abs. 2 Nr. 2:** Den Vergleichswert ergibt der finanzmathematische Wert mal einem objektspezifisch angepassten **Erbbaurechtsfaktor**. Alternativ nach Nr. 3: das Volleigentum mal einem Erbbaurechtskoeffizienten.

## Was die Anwendungshinweise dazu sagen

| Nummer | Inhalt |
|---|---|
| 50.1 | Ist kein angemessener Erbbauzinssatz feststellbar, kann hilfsweise ein geeigneter **Liegenschaftszinssatz** angesetzt werden. |
| 50.3 | Modellkonformität: kapitalisiert und abgezinst wird mit den Zinssätzen, die der Ableitung des Erbbaurechtsfaktors zugrunde lagen. |
| 50.(2).1 | Für die Kapitalisierung kommen der Liegenschaftszinssatz, der angemessene Erbbauzinssatz oder ein anderer geeigneter Zinssatz in Betracht. Die Wahl ist zu begründen. |
| 50.(2).3 | Der nicht zu entschädigende Gebäudeanteil ist der abgezinste Wert des fiktiven Volleigentums bei Vertragsablauf abzüglich des Bodenwerts. |
| 50.(2).5 | Abgezinst wird grundsätzlich mit dem marktüblichen Liegenschaftszinssatz des fiktiven Volleigentums. |

## Antworten

### 1 · Kapitalisierungszins
Bisher wurde mit § 193 Abs. 4 BewG gerechnet (EFH 2,5 %, ETW und MFH 3,5 %). **Das ist Steuerrecht.** § 193 BewG regelt die Bewertung für Erbschaft- und Schenkungsteuer, nicht den Verkehrswert nach § 194 BauGB. ImmoWertV und ImmoWertA nennen ihn nirgends.

**Richtig ist:**
- **Zins für Kapitalisierung und Abzinsung:**
  - Mit Erbbaurechtsfaktor gelten die Zinssätze seines Modells (50.3).
  - Ohne Faktor gilt der Liegenschaftszins des fiktiven Volleigentums, also der Zins, mit dem der Bericht den Ertragswert rechnet (50.(2).1 und 50.(2).5).
- **Angemessener Erbbauzinssatz:**
  - zuerst ein örtlicher Satz (Register, Kennzahl `erbbauzinssatz`) oder die eigene Angabe
  - fehlt beides, hilfsweise derselbe Liegenschaftszins (50.1)
- **Begründung der Wahl, wie 50.(2).1 sie verlangt:** Mit demselben Satz für Verzinsung und Kapitalisierung kann der Barwert der Bodenverzinsung den Bodenwert nicht übersteigen. Der Fall „Erbbaurecht über Volleigentum“ (siehe 4) entsteht dann nicht aus einem Zinsgefälle, das niemand begründen kann.
- **§ 193 BewG bleibt nur der Rückfall** für die App ohne Marktbericht, weil es dort keinen Liegenschaftszins gibt. Im Ergebnis steht er gekennzeichnet als „Näherung ohne Liegenschaftszins“.

### 2 · Angemessener Erbbauzinssatz ohne Veröffentlichung des Ausschusses
Die Rückfallregel ist ImmoWertA 50.1: hilfsweise ein geeigneter Liegenschaftszinssatz. Die bundesweite „Marktmitte 3,5 %“ war keine Fundstelle. Sie gilt jetzt nur noch dort, wo gar kein Liegenschaftszins vorliegt.

### 3 · Bodenwert roh oder mit Sachwertfaktor
**Roh**, also der Bodenwert des fiktiv unbelasteten Grundstücks nach § 40 ImmoWertV, mit Umrechnungskoeffizient, aber ohne Sachwertfaktor. Das ergibt sich aus zwei Stellen:
- Der Wortlaut von § 50 Abs. 2 Nr. 1 („Bodenwert des fiktiv unbelasteten Grundstücks“) unterscheidet bewusst zwischen dem *marktangepassten* Volleigentum (§ 49 Abs. 1 Satz 2) und dem Bodenwert.
- Das amtliche Beispiel in Anhang G rechnet 207 m² × 470 €/m² = 97.290 € und zieht den Betrag so vom Volleigentum (330.000 €) ab.

**Wo die Marktanpassung sitzt:**
- Sie steckt im Volleigentum, über den Sachwertfaktor bzw. den Liegenschaftszins.
- Für das Erbbaurecht selbst sitzt sie im **Erbbaurechtsfaktor** (§ 49 Abs. 2 Nr. 2). Im Beispiel sind das 0,70 bzw. 0,68.

**Sachwert- und Ertragswertverfahren** gehen gleich ein. Beide liefern das Volleigentum, der Bodenwert wird in beiden Fällen roh abgezogen.

Gebaut war das schon so (v5300h2, Bodenwert 91.598 € mit Umrechnungskoeffizient), es bleibt.

### 4 · Erbbaurecht über dem Volleigentum
Das tritt auf, wenn der angemessene Erbbauzinssatz deutlich über dem Kapitalisierungszins liegt und die Restlaufzeit lang ist. Bei Habighorst ergab H2 mit 3,5 % Erbbauzins und 1,8 % Liegenschaftszins 420.230 € gegenüber 417.656 €.

Selbst das amtliche Beispiel arbeitet mit 2,5 % zu 1,5 %. Das Ergebnis korrigiert dort aber der Erbbaurechtsfaktor von 0,70, der aus Kaufpreisen abgeleitet ist. Ohne Faktor ist ein solcher Wert kein Marktwert.

- Mit der Zinswahl aus 1 entsteht der Fall nur noch, wenn ein örtlicher Satz deutlich über dem Liegenschaftszins liegt.
- Dann sagt der Bericht ausdrücklich, dass der Wert ohne Erbbaurechtsfaktor kein Marktwert ist.
- Gekappt wird nicht. Eine Kappung wäre eine Zahl ohne Fundstelle.

### Ohne Erbbaurechtsfaktor
Für die meisten Orte liegt im Register kein Faktor vor. Erbbaurechtskoeffizienten gibt es bisher nur für Braunschweig-Wolfsburg. Der Bericht weist dann den finanzmathematischen Wert aus, mit dem Satz: „ohne Marktanpassung, weil für diesen Ort weder ein Erbbaurechtsfaktor noch ein Erbbaurechtskoeffizient des Gutachterausschusses vorliegt.“ Ein Faktor eines anderen Ausschusses wird nicht übernommen (§ 10 ImmoWertV, „kein Treffer heißt kein Wert“).

## Prüfmaßstab (`tools/wertermittlung-pruefen.mjs`)

| Fall | amtlich | Kern | Abweichung |
|---|---:|---:|---:|
| Anhang G Fall (1), finanzmathematisch | 254.402 € | 254.411 € | 9 € |
| Anhang G Fall (1), × 0,70 | 178.081 € | 178.088 € | 7 € |
| Anhang G Fall (2), Heimfall | 13.380 € | 13.380 € | 0 € |
| Anhang G Fall (2), finanzmathematisch | 232.173 € | 232.179 € | 6 € |
| Anhang G Fall (2), × 0,68 | 157.878 € | 157.882 € | 4 € |

Die Abweichung entsteht, weil das Beispiel den angemessenen Erbbauzins auf 2.432 € rundet (97.290 × 2,5 % = 2.432,25 €). Der Prüfer erlaubt deshalb 15 €.

## Habighorst 17 mit der neuen Zinswahl (Rechnung am Kern)

- **Volleigentum:** Sachwert 438.551 € (Bericht 627)
- **Bodenwert:** 91.598 €
- **Restlaufzeit:** 82 Jahre
- **Erbbauzins:** 1.000 € im Jahr
- **Liegenschaftszins:** 1,8 %, für Herford gibt es keinen örtlichen Erbbauzinssatz
- **Angemessener Erbbauzins:** 91.598 × 1,8 % = 1.649 € im Jahr
- **Differenz zum Vertrag:** 649 € im Jahr. Über 82 Jahre zu 1,8 % kapitalisiert sind das 27.696 €.
- **Heimfall:** keiner, weil die Restnutzungsdauer von 63 Jahren kürzer ist als die Restlaufzeit
- **Finanzmathematischer Wert:** 438.551 − 91.598 + 27.696 = **374.649 €**, Abschlag 14,6 %. Das liegt in der Marktspanne für lange Restlaufzeiten (5 bis 15 %).
- **Vorher (v5300h2):** Kapitalisierung mit 2,5 % nach § 193 BewG und 3,5 % Marktmitte ergaben 423.541 €, Abschlag 3,4 %.
