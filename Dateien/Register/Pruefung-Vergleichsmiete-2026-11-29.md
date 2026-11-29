# Prüfung: Machen wir die ortsübliche Vergleichsmiete richtig?

Stand 29.11.2026 · R1 · nur gelesen, kein Code geändert. Gelesen am Code auf `origin/staging`:
- `marktbericht/backend/src/lib/mietspiegel/` (naeherung.json v3266, README, verzeichnis)
- `marktbericht/backend/src/lib/mietanker.js` (v3343)
- `frontend/js/mietpotenzial-kern.js`, `miete-regel.js` (v3845)

Recherche: Gesetzestext und Sekundärquellen. **Die BGH-Volltexte sind nicht einzeln gelesen**, die Leitsätze stammen aus Kommentaren. Das ist keine Rechtsberatung. Vor einer Aussage nach außen gehören die Punkte 4, 5 und 7 anwaltlich gegengeprüft.

## Kurzergebnis

| # | Punkt | Bewertung |
|---|---|---|
| 1 | Rangfolge der Quellen | **richtig** |
| 2 | Näherung aus Zensus 2022 | **vertretbar mit Kennzeichnung** (Methode besser als vermutet) |
| 3 | Modernisierungszuschlag | **vertretbar, aber zu schmal belegt** |
| 4 | Oberer Wert für die Bestandsmiete | **vertretbar nur mit Bedingung**. Es gibt zwei Regeln im Code, die sich widersprechen |
| 5 | Neuvermietung ×1,10 und ×1,20 | ×1,10 richtig, wenn der Bezug stimmt. **×1,20 auf den Oberwert ist zu offensiv formuliert** |
| 6 | Stellplatz, Küche, Möblierung, Wohnfläche | **richtig** |
| 7 | Mietwucher (§ 5 WiStG, § 291 StGB) | **Texte falsch**: „rechtliche Grenze“ und „rechtlich unbedenklich“ stimmen so nicht |

---

## 1 · Rangfolge der Quellen

**Was wir tun:** Zuerst die eigene Eingabe. Danach der Mietspiegel der Gemeinde, qualifiziert (§ 558d) oder einfach (§ 558c), mit Stand und Hinweis „veraltet“, wenn die Zweijahresfrist überschritten ist. Erst ohne verwendbaren Mietspiegel die DealPilot-Näherung, als „ca.“ gekennzeichnet. Die Näherung steht nie neben freien Werten. Ohne Mietspiegel nennt die App die Wege nach § 558a Abs. 2 und 4 (drei Vergleichswohnungen, Gutachten, Mietspiegel einer vergleichbaren Gemeinde).

**Gesetz und Praxis:**
- **§ 558 Abs. 2 BGB:** Die Vergleichsmiete bilden die üblichen Entgelte der letzten **sechs Jahre** (seit 01.01.2020).
- **§ 558a Abs. 2 BGB:** Begründungsmittel sind Mietspiegel, Mietdatenbank, Gutachten und drei Vergleichswohnungen.
- **§ 558a Abs. 3 BGB:** Gibt es einen qualifizierten Mietspiegel, muss das Erhöhungsverlangen seine Werte nennen.
- **§ 558d Abs. 3 BGB:** Nur der qualifizierte Mietspiegel trägt die gesetzliche Vermutung, und nur, wenn die Fristen nach Abs. 2 eingehalten sind (Anpassung nach 2 Jahren, Neuerstellung nach 4).
- **Einfacher Mietspiegel:** hat nach der BGH-Rechtsprechung Indizwirkung.
- **Mietspiegelreform:** MsRG vom 10.08.2021, BGBl. I S. 3515, und MsV vom 28.10.2021. Seit 01.07.2022 müssen Gemeinden ab 50.000 Einwohnern einen Mietspiegel haben.
- **Eine Näherung ist kein Begründungsmittel nach § 558a.** Für ein Erhöhungsverlangen taugt sie nicht, für eine Investitionsrechnung schon.

**Bewertung:** richtig. Die Fristen und Kennzeichnungen im Code (README Abschnitt „Rechtsgrundlage“) stimmen mit dem Wortlaut überein.

**Vorschlag:** Wo die Näherung greift, einen Satz in Bericht und Tab Miete ergänzen: „Für ein Mieterhöhungsverlangen reicht diese Schätzung nicht. Dafür drei Vergleichswohnungen, ein Gutachten oder der Mietspiegel einer vergleichbaren Gemeinde.“ Der Hinweis steht heute nur im Fall „kein Mietspiegel“, nicht ausdrücklich bei der Näherung.

## 2 · Näherung aus Zensus 2022

**Was wir tun.** Hier stimmt die Annahme im Auftrag nicht.
- **Der Faktor 1,123 ist keine VPI-Fortschreibung.** Er ist kalibriert: der Median der Quotienten Mietspiegel-Mittelwert zu Zensus-Bestandsmiete. Dafür sind 202 freie Mietspiegel mit 3.619 Rasterpunkten eingegangen, nach Baujahr und Größenklasse.
- **Güte**, gemessen per Leave-one-Stadt-out: mittlere Abweichung 8,4 %, 68 % der Punkte liegen innerhalb von ±10 %. Bei der Normwohnung (1975, 70 m²) sind es 6,4 % und 79 %.
- **Spanne:** oben ×1,132, unten ×0,871, beides Median der freien Mietspiegel.
- **Marktmiete:** Die amtliche Marktmiete geht mit 25 % ein und verbessert die Güte nur gering, von 8,5 auf 8,4 %.
- **VPI zum Vergleich:** Gerechnet ist auch eine reine VPI-Fortschreibung mit Faktor 1,09 bis 09/2026. Sie war schlechter (8,8 %).
- **Mietspiegel mit Speicherverbot** gehen nie in die Kalibrierung ein.

**Gesetz und Praxis:**
- Der Zensus 2022 misst die **Bestandsmieten aller laufenden Mietverhältnisse** zum 15.05.2022, auch sehr alte Verträge. Die Angaben kamen von den Eigentümern, Nettokaltmiete ohne Nebenkosten. Das ist **keine** Vergleichsmiete nach § 558 Abs. 2, denn dort zählen nur Entgelte, die in den letzten sechs Jahren vereinbart oder geändert wurden. Bundesweit liegt der Zensus-Wert bei 7,34 €/m² ([Destatis](https://www.destatis.de/DE/Themen/Gesellschaft-Umwelt/Wohnen/_inhalt.html)). Mietspiegel liegen erfahrungsgemäß darüber.
- Ein reiner VPI-Aufschlag könnte diesen Unterschied deshalb nicht schließen. **Die Kalibrierung an echten Mietspiegeln ist genau die richtige Korrektur**: Sie bildet den Unterschied zwischen Bestandsmiete und Sechsjahres-Vergleichsmiete und die Zeit seit 2022 gemeinsam ab.

**Bewertung:** Vertretbar mit Kennzeichnung, methodisch sauber. Drei Schwächen:
1. Die Kalibrierung stützt sich zu **119 von 202 Städten auf West bzw. NRW**. Süd und Ost sind dünn belegt (10 und 11 Städte), dort ist die Abweichung höher (Süd 10,8 %).
2. **Der Faktor ist bundesweit einheitlich.** Je Marktlage wurde ein Faktor gerechnet, aber verworfen, weil er nicht besser war.
3. Eine Mietspiegel-Stadt fließt mit ihrem eigenen Stand ein, die Stände reichen von 2024 bis 2026. Ein Zeitbezug je Stand fehlt.

**Vorschlag:**
- Die Güte je Region im Tooltip zeigen. Heute steht dort ein einheitlicher Satz. Besser zum Beispiel „Abweichung zu Mietspiegeln im Mittel rund 8 %, in Süddeutschland rund 11 %“.
- Bei jeder Ernte neu kalibrieren, mit gezielt mehr Süd- und Ost-Städten.
- In `naeherung.json` den Text „Fortschreibung“ nirgends verwenden, er ist missverständlich.

## 3 · Modernisierungszuschlag

**Was wir tun:** Nur bei der Näherung. Ab 14 Punkten nach Anlage 2 ImmoWertV gibt es **+21,7 %**, ab 6 Punkten **+5,1 %**. Das ist der Median der Zuschläge aus 15 bzw. 8 Mietspiegeln, jeweils auf die Normwohnung bezogen. Im Leave-one-Dokument-out-Test sinkt die Abweichung damit von 20 auf 4 Prozentpunkte. Wo ein echter Mietspiegel gilt, gibt es keinen Zuschlag. Dort entscheidet die Einordnung in die Spanne, und es wird nicht doppelt gezählt.

**Gesetz und Praxis:**
- Mietspiegel behandeln die Modernisierung unterschiedlich:
  - als Zu- oder Abschläge, z. B. die Kreise Herford und Unna
  - als **Verschiebung in eine jüngere Baualtersklasse**, nur bei umfassender, neubaugleicher Modernisierung
  - über Ausstattungspunkte
- Die Rechtsprechung ist bei der Verschiebung streng. Einzelne Maßnahmen reichen nicht. Neue Fenster und ein Bad machen aus einem Altbau keinen Neubau ([LG Berlin 63 S 71/25 bei Haufe](https://www.haufe.de/immobilien/wohnungswirtschaft/baualtersklasse-nach-modernisierung-und-sanierung_260_602254.html), [BMGEV](https://bmgev.de/mietrecht/urteile/mieterhoehung-und-baualtersklasse-nach-modernisierung)).
- Die Punkte nach Anlage 2 ImmoWertV sind ein **Bewertungs**-Maßstab für die Restnutzungsdauer, kein mietrechtlicher. Die Übertragung ist eine DealPilot-Setzung.

**Bewertung:** Vertretbar als Näherung mit Kennzeichnung. Aber **alle 15 Belege für die 21,7 % kommen aus zwei Kreisen in NRW** (Herford und Unna), die 5,1 % sogar nur aus dem Kreis Unna. Damit ist der Wert regional nicht repräsentativ. +21,7 % ist im Vergleich hoch, Herford allein liegt bei 13 bis 18 %.

**Vorschlag:**
- Bis mehr Belege aus anderen Ländern vorliegen, die Stufe ab 14 Punkten **vorsichtiger** ansetzen, z. B. mit dem Median ohne die Unna-Häufung (Herford rund 17 %).
- Alternativ den Zuschlag nur in NRW anwenden und sonst mit Hinweis.
- Im Text „ca.“ und „abgeleitet aus Mietspiegeln mit Modernisierungszuschlag“ nennen.
- Bei der nächsten Ernte gezielt Zuschläge aus Süd- und Ost-Mietspiegeln sammeln.

## 4 · Oberer Wert der Spanne für die Bestandsmiete

**Was wir tun. Zwei Regeln widersprechen sich:**
- **`mietpotenzial-kern.js` `mietspiegelWert()`:** Die Vorgabe ist **immer `oben`** (Marcel 09.11.2026). Dazu kommt der Hinweis, der Oberwert trage nur, wenn Ausstattung und Merkmale ihn rechtfertigen. Damit rechnet die zulässige Miete nach § 558 im Tab Miete und im Quick-Check.
- **`mietanker.js` `einordnung()`:** Den Oberwert gibt es **nur mit mindestens zwei positiven Merkmalgruppen** und keiner negativen, sonst gilt der Mittelwert. `zielMaximum()` setzt beim Bestand trotzdem den Oberwert an, nennt dann aber die Bedingung und den sicheren Wert.

**Gesetz und Praxis:**
- Die ortsübliche Vergleichsmiete ist eine **Spanne**. Maßgeblich ist die **Einzelvergleichsmiete der konkreten Wohnung**. Das kann ein Punkt oder eine engere Bandbreite innerhalb der Spanne sein (BGH VIII ZR 110/04).
- Ist die Einzelvergleichsmiete eine Bandbreite, **darf der Vermieter bis zu deren Oberwert** erhöhen (BGH VIII ZR 30/09; bestätigt zu VIII ZR 227/10). Das ist aber der Oberwert der *Einzel*-Bandbreite, nicht automatisch der Oberwert des Mietspiegelfelds.
- Das Gericht ordnet die Wohnung nach ihren Merkmalen ein, gegebenenfalls mit Sachverständigem (BGH VIII ZR 346/10, VIII ZR 82/18). Lässt sich die Lage nicht genauer bestimmen, kann der **Mittelwert** angemessen sein (BGH VIII ZR 22/20, VIII ZR 123/20).
- Formell genügt es, wenn das Erhöhungsverlangen den Mietspiegel nennt. Materiell trägt den Oberwert nur eine Wohnung, die ihn rechtfertigt.

Quellen: [Berliner Mieterverein, BGH-Übersicht](https://www.berliner-mieterverein.de/recht/bgh/mieterhoehung.htm), [vhw zu VIII ZR 30/09](https://www.vhw.de/fileadmin/user_upload/10_dokumente/kommentierungen/Kommentierungen2009_Beyer/6._Kommentierung_VIII_ZR_30-09.pdf), [vhw zu VIII ZR 22/20](https://www.vhw.de/fileadmin/user_upload/10_dokumente/kommentierungen/Kommentierungen2021_Beyer/272._Kommentierunt_22-20__Mieterhoehg_orts.uebl._Vergleichsmiete.pdf), [VIII ZR 346/10](https://www.anwalt24.de/urteile/bgh/2012-02-29/viii-zr-346_10), [VIII ZR 82/18](https://urteile-gesetze.de/rechtsprechung/viii-zr-82-18).

**Bewertung:** Als **Investorensicht vertretbar, wenn es als Maximum mit Bedingung gekennzeichnet ist**. So macht es `zielMaximum()`. **Nicht vertretbar** ist der Oberwert als stille Vorgabe der „zulässigen Miete nach drei Jahren“, wie in `mietspiegelWert()`, ohne Prüfung der Merkmale. Der Hinweis steht zwar dabei, die Zahl selbst ist aber das Maximum. Zwei Stellen mit verschiedener Regel sind dieselbe Falle wie damals bei den Score-Wörtern.

**Vorschlag:**
- Eine Regel für beide Stellen, die Einordnung aus `mietanker.js`.
- „Zulässig nach drei Jahren“ rechnet mit dem **eingeordneten** Wert, ohne Merkmale also mit dem Mittelwert.
- Den Oberwert zeigt die App daneben als „Maximum, wenn Ausstattung, Lage und Zustand ihn tragen“.
- Damit bleibt die Investorensicht sichtbar, und die Zahl, die als „zulässig“ beschriftet ist, ist auch die, die vor Gericht wahrscheinlich hält.
- **Das ist eine Produktentscheidung für Marcel**, weil sie seine Vorgabe vom 09.11. ändert.

## 5 · Neuvermietung ×1,10 und ×1,20

**Was wir tun (`mietanker.js` `zielMaximum`):**
- **Mit Mietpreisbremse:** Oberwert × 1,10. Gilt die Bremse nur „bitte prüfen“, rechnet die App vorsichtig wie mit Bremse.
- **Ohne Bremse:** Oberwert × 1,20, wählbar 1,10 oder 1,15.
- **Ausnahmen:** Vormiete (§ 556e) und umfassende Modernisierung (§ 556f Satz 2) heben die Grenze, wenn eingetragen. Bei Erstbezug nach dem 01.10.2014 gilt die Bremse nicht (§ 556f Satz 1).
- Daneben stehen der „sichere Wert“ (Mittelwert × Faktor) und die Bedingung für den Oberwert.
- **Kappungsgrenze:** 15 % nach Landesverordnung, sonst 20 %, je Gemeinde aus `kappungsgrenzen.json`.

**Gesetz und Praxis:**
- **§ 556d Abs. 1 BGB:** Bei Mietbeginn höchstens **10 % über der ortsüblichen Vergleichsmiete** in Gebieten der Landesverordnung. Maßstab ist die Einzelvergleichsmiete der Wohnung, nicht der Oberwert der Spanne. Oberwert × 1,10 ist also nur richtig, wenn die Wohnung am Oberwert einzuordnen ist. Sonst gilt Mittelwert × 1,10.
- Die Ausnahmen §§ 556e und 556f sind richtig abgebildet.
- **Die Mietpreisbremse ist bis 31.12.2029 verlängert.** Der Bundestag hat das im Juni 2025 beschlossen, der Bundesrat am 11.07.2025 gebilligt ([Bundesregierung](https://www.bundesregierung.de/breg-de/schwerpunkte/wirksam-regieren/verlaengerung-mietpreisbremse-2350648), [Haufe](https://www.haufe.de/immobilien/wirtschaft-politik/gesetzentwurf-mietpreisbremse-wird-nachgebessert_84342_472902.html)). Die Länder müssen ihre Verordnungen dafür neu erlassen, Berlin zum Beispiel bis Ende 2029. Die BGBl.-Fundstelle habe ich nicht nachgeschlagen.
- **Kappungsgrenze § 558 Abs. 3 BGB:** 20 % in drei Jahren, 15 % in Gebieten der Landesverordnung. Die Datei je Gemeinde ist richtig angelegt.
- **Ohne Bremse ist die Miete bei Neuvermietung frei vereinbar.** Die Grenzen setzen dann nur § 5 WiStG und § 138 BGB bzw. § 291 StGB, siehe Punkt 7.

**Bewertung:** Mit Bremse richtig, wenn die Bedingung zum Oberwert angezeigt wird. Das tut `zielMaximum()`, deshalb vertretbar mit Kennzeichnung. Ohne Bremse rechnerisch vertretbar als Investorenannahme. Die **Begründung „rechtliche Grenze § 5 WiStG“ ist aber falsch angeknüpft**, siehe 7. Außerdem ergibt Oberwert × 1,20 bei der Näherung rund Mittel × 1,37 (1,14 × 1,20). Das liegt deutlich über 120 % der Einzelvergleichsmiete, wenn die Wohnung nur am Mittelwert einzuordnen ist.

**Vorschlag:**
- Ohne Bremse den Faktor auf den **eingeordneten** Wert anwenden, wie in Punkt 4. Den Oberwert-Fall nur mit Bedingung zeigen.
- Den Satz ändern, etwa in „Ohne Mietpreisbremse ist die Miete frei vereinbar. DealPilot rechnet mit 120 % der Vergleichsmiete als Annahme. Darüber prüfen, ob die Miete nach § 5 WiStG überhöht sein kann.“
- Die Landesverordnungen nach 2025 jährlich prüfen. Den Termin führt das Jahreswerte-Register schon (Kappung und Bremse).

## 6 · Stellplatz, Küche, Möblierung, Wohnfläche

**Was wir tun:** Der Vergleich in €/m² und der Ertragswert-Ansatz nehmen nur die Wohnungs-Nettokaltmiete (Memory „Wohnungsmiete ohne Zusatz“, 17.11.2026). Der Stellplatz wird je Stück geführt. Die Einbauküche ist ein Merkmal der Wohnung, nur ein gesondert vereinbarter Küchen- oder Möblierungszuschlag wird herausgerechnet. Bei einheitlichem Vertrag rechnet die Kappung auf die Gesamtmiete, bei einem getrennten Garagenvertrag gilt § 558 für die Garage nicht.

**Gesetz und Praxis:**
- So machen es auch die Methodenberichte großer Mietspiegel, etwa Hamburg 2025 und Berlin 2024.
- Bei der Fläche gilt für § 558 die **tatsächliche Wohnfläche**, nicht die vereinbarte (BGH VIII ZR 266/14, 18.11.2015). Mietspiegel rechnen in der Regel nach WoFlV.
- Möblierung: Die Reform (BT-Drs. 21/6807) war am 17.11.2026 noch nicht beschlossen.

**Bewertung:** richtig.

**Vorschlag:**
- Ein Satz am Feld Wohnfläche: „tatsächliche Wohnfläche nach Wohnflächenverordnung“.
- Den Stand der Möblierungsreform jährlich prüfen.

## 7 · Mietwucher: § 5 WiStG und § 291 StGB

**Was wir tun:** Die Vorgabe ohne Bremse ist 120 %. Kundentext in `miete-regel.js`: „Das ist die rechtliche Grenze (§ 5 WiStG).“ und „Rechtlich unbedenklich sind bis 120 % (§ 5 WiStG).“ Im Kopf von `mietanker.js` steht es richtig: „darüber Bußgeldrisiko nur bei Ausnutzung eines geringen Angebots“.

**Gesetz und Praxis:**
- **§ 5 Abs. 2 WiStG:** Unangemessen hoch ist eine Miete, die die üblichen Entgelte **um mehr als 20 % übersteigt** und **infolge Ausnutzung eines geringen Angebots** vereinbart wurde. Die Folge ist ein Bußgeld und zivilrechtlich die Teilnichtigkeit nach § 134 BGB.
- Die Hürde „Ausnutzen“ ist in der Praxis hoch, der Mieter trägt die Beweislast (BGH VIII ZR 190/03). Deshalb greift die Vorschrift selten.
- Vergleichsmaßstab ist die Vergleichsmiete der Gemeinde, **nicht ohne Weiteres der Oberwert** der Spanne (LG Berlin 65 S 270/98, [Haufe-Kommentar](https://www.haufe.de/id/kommentar/ueberhoehte-miete-HI1233054.html), [Berliner Mieterverein](https://www.berliner-mieterverein.de/recht/infoblaetter/info-21-mietpreisueberhoehung-nach-%C2%A75-wirtschaftsstrafgesetz-wenn-sie-zuviel-miete-zahlen.htm)).
- **§ 291 StGB (Wucher):** auffälliges Missverhältnis, in der Praxis ab etwa 50 % über der Vergleichsmiete, und Ausbeutung einer Zwangslage. Bei 20 % weit entfernt.
- **Reform offen:** Der Bundesrat hat einen Entwurf eingebracht, der das Merkmal „Ausnutzen“ entschärfen bzw. streichen soll (BT-Drs. 21/1397, [hib 375/2025](https://www.bundestag.de/presse/hib/kurzmeldungen-1106880)), die Linke einen eigenen (BT-Drs. 21/134). Die Koalition will eine Expertengruppe Mietrecht einsetzen. Ein Beschluss ist nicht belegt. **Wird das Merkmal gestrichen, ist jede Miete über 120 % der Vergleichsmiete bußgeldbewehrt**, und dann zählt genau, auf welche Vergleichsmiete sich die 120 % beziehen.

**Bewertung:** Die Texte sind **falsch bzw. zu stark**. 120 % ist keine „rechtliche Grenze“, sondern die Schwelle eines der beiden Merkmale. „Rechtlich unbedenklich“ ist eine Zusicherung, die wir nicht geben dürfen, ähnlich dem verbotenen „rechtssicher“. Rechnerisch kommt die App mit Oberwert × 1,20 bei einer am Mittelwert einzuordnenden Wohnung auf etwa **137 % der Vergleichsmiete**. Das liegt über der 20-%-Schwelle. Ein Bußgeld droht nur bei Mangellage und Ausnutzen. In Gemeinden ohne Bremse ist eine Mangellage seltener, aber nicht ausgeschlossen.

**Vorschlag:**
- Kundentext ohne Zusicherung, nur Punkt und Komma: „Ohne Mietpreisbremse ist die Miete frei vereinbar. Liegt sie mehr als 20 % über der ortsüblichen Vergleichsmiete und herrscht Wohnungsmangel, kann sie nach § 5 WiStG überhöht sein. DealPilot rechnet mit 120 % der Vergleichsmiete der Wohnung.“
- Den Faktor 1,20 auf den **eingeordneten** Wert anwenden, nicht auf den Oberwert ohne Merkmale.
- Das Reformverfahren zu § 5 WiStG ins Jahreswerte-Register aufnehmen.

---

## Entscheidungen für Marcel

1. **Punkt 4:** „Zulässig nach drei Jahren“ rechnet mit dem eingeordneten Wert, ohne Merkmale also mit dem Mittelwert, und der Oberwert steht daneben als Maximum mit Bedingung. Oder es bleibt der Oberwert als Vorgabe (09.11.2026)?
2. **Punkte 5 und 7:** Die 120 % ohne Bremse gelten auf den eingeordneten Wert statt auf den Oberwert, dazu die neuen Texte ohne „rechtliche Grenze“ und ohne „unbedenklich“.
3. **Punkt 3:** Den Modernisierungszuschlag ab 14 Punkten bis zu mehr Belegen auf etwa 17 % senken oder nur in NRW anwenden?

---

## Prompt für Perplexity (Zweitmeinung)

> Ich prüfe die Methodik einer Software, die für Wohnungen in Deutschland die ortsübliche Vergleichsmiete und die erzielbare Miete schätzt. Bitte beurteile jeden Punkt fachlich und rechtlich, mit Fundstellen (Gesetz, BGH-Urteile mit Aktenzeichen, amtliche Quellen) und dem Rechtsstand 2026. Sag zu jedem Punkt klar: richtig, vertretbar mit Kennzeichnung oder falsch, und warum.
>
> 1. **Rangfolge:** Gibt es einen Mietspiegel der Gemeinde, nimmt die Software dessen Werte, unterschieden nach qualifiziertem (§ 558d BGB) und einfachem Mietspiegel (§ 558c BGB), und markiert ihn als veraltet, wenn die Anpassungsfrist überschritten ist. Ohne Mietspiegel nutzt sie eine eigene Schätzung und weist auf die Begründungsmittel nach § 558a Abs. 2 und 4 BGB hin. Ist diese Rangfolge richtig?
> 2. **Schätzung ohne Mietspiegel:** Grundlage ist die durchschnittliche Nettokaltmiete aller bestehenden Mietverhältnisse aus dem Zensus 2022 (Stichtag 15.05.2022) je Gemeinde, nach Baujahr und Wohnungsgröße. Sie wird mit einem Faktor von 1,123 multipliziert. Der Faktor ist der Median des Verhältnisses Mietspiegel-Mittelwert zu Zensus-Wert über rund 200 Städte mit Mietspiegel. Die Spanne wird mit ×1,132 (oben) und ×0,871 (unten) gebildet. Ist es methodisch vertretbar, Zensus-Bestandsmieten so in eine Näherung der ortsüblichen Vergleichsmiete nach § 558 Abs. 2 BGB (Sechsjahreszeitraum) umzurechnen? Welche Verzerrungen sind zu erwarten?
> 3. **Modernisierung:** Bei überwiegend modernisierten Gebäuden (ab 14 Modernisierungspunkten nach Anlage 2 ImmoWertV) schlägt die Schätzung 21,7 % auf, bei mittlerer Modernisierung (ab 6 Punkten) 5,1 %. Die Werte stammen aus Zuschlägen einiger Mietspiegel. Wie hoch sind Modernisierungszuschläge in deutschen Mietspiegeln typischerweise, und ist die Übertragung der Punkte aus der ImmoWertV sachgerecht?
> 4. **Bestandsmiete:** Für die zulässige Mieterhöhung nach § 558 BGB setzt die Software standardmäßig den oberen Wert der Mietspiegelspanne an, mit dem Hinweis, dass er nur trägt, wenn Ausstattung, Lage und Zustand ihn rechtfertigen. Ist das zulässig? Bitte mit Bezug auf die BGH-Rechtsprechung zur Einzelvergleichsmiete innerhalb der Spanne (z. B. VIII ZR 110/04, VIII ZR 30/09, VIII ZR 346/10, VIII ZR 82/18, VIII ZR 22/20).
> 5. **Neuvermietung:** Mit Mietpreisbremse rechnet die Software mit Oberwert × 1,10, ohne Bremse mit Oberwert × 1,20, und berücksichtigt die Ausnahmen der §§ 556e und 556f BGB. Ist der Bezug auf den Oberwert bei § 556d BGB richtig, oder muss es die Einzelvergleichsmiete der Wohnung sein? Wie ist der Stand der Mietpreisbremse (Verlängerung bis 2029, Landesverordnungen) und der Kappungsgrenze (15 bzw. 20 %)?
> 6. **Abgrenzung:** Stellplätze werden getrennt geführt. Eine Einbauküche gilt als Ausstattungsmerkmal, nur ein gesondert vereinbarter Möblierungszuschlag wird herausgerechnet. Maßgeblich ist die tatsächliche Wohnfläche. Ist das richtig?
> 7. **Mietpreisüberhöhung:** Die Software sagt ohne Mietpreisbremse: „120 % der Vergleichsmiete sind die rechtliche Grenze nach § 5 WiStG und rechtlich unbedenklich.“ Ist diese Aussage korrekt? Wie ist der Vergleichsmaßstab bei § 5 WiStG (Mittelwert oder Oberwert der Spanne), welche Rolle spielt das Merkmal „Ausnutzung eines geringen Angebots“, wie ist der Stand der Reformvorschläge (u. a. Bundesrat, BT-Drs. 21/1397), und wo liegt die Grenze zum Wucher nach § 291 StGB?
>
> Bitte zum Schluss eine Liste, was an dieser Methodik konkret geändert werden sollte.

## Quellen
- [Bundesregierung: Mietpreisbremse verlängert](https://www.bundesregierung.de/breg-de/schwerpunkte/wirksam-regieren/verlaengerung-mietpreisbremse-2350648)
- [Haufe: Mietpreisbremse bis Ende 2029](https://www.haufe.de/immobilien/wirtschaft-politik/gesetzentwurf-mietpreisbremse-wird-nachgebessert_84342_472902.html)
- [Bundestag: Anhörung Mietpreisbremse, Juni 2025](https://www.bundestag.de/dokumente/textarchiv/2025/kw26-pa-recht-mietpreisbremse-1086914)
- [Haufe-Kommentar: Überhöhte Miete](https://www.haufe.de/id/kommentar/ueberhoehte-miete-HI1233054.html)
- [Berliner Mieterverein: Infoblatt § 5 WiStG](https://www.berliner-mieterverein.de/recht/infoblaetter/info-21-mietpreisueberhoehung-nach-%C2%A75-wirtschaftsstrafgesetz-wenn-sie-zuviel-miete-zahlen.htm)
- [buzer: § 5 WiStG](https://www.buzer.de/5_WiStG.htm)
- [BT-Drs. 21/1397 (Bundesrat, Mietwucher)](https://dserver.bundestag.de/btd/21/013/2101397.pdf) · [hib 375/2025](https://www.bundestag.de/presse/hib/kurzmeldungen-1106880) · [BT-Drs. 21/134](https://dserver.bundestag.de/btd/21/001/2100134.pdf)
- [Berliner Mieterverein: BGH zur Mieterhöhung](https://www.berliner-mieterverein.de/recht/bgh/mieterhoehung.htm)
- [vhw: VIII ZR 30/09](https://www.vhw.de/fileadmin/user_upload/10_dokumente/kommentierungen/Kommentierungen2009_Beyer/6._Kommentierung_VIII_ZR_30-09.pdf) · [vhw: VIII ZR 227/10](https://www.vhw.de/fileadmin/user_upload/10_dokumente/kommentierungen/Kommentierungen2011_Beyer/32._Kommentierung_VIII_ZR_227-10.pdf) · [vhw: VIII ZR 22/20](https://www.vhw.de/fileadmin/user_upload/10_dokumente/kommentierungen/Kommentierungen2021_Beyer/272._Kommentierunt_22-20__Mieterhoehg_orts.uebl._Vergleichsmiete.pdf)
- [BGH VIII ZR 346/10](https://www.anwalt24.de/urteile/bgh/2012-02-29/viii-zr-346_10) · [BGH VIII ZR 82/18](https://urteile-gesetze.de/rechtsprechung/viii-zr-82-18)
- [Destatis: Wohnen, Zensus 2022](https://www.destatis.de/DE/Themen/Gesellschaft-Umwelt/Wohnen/_inhalt.html)
- [Haufe: Baualtersklasse nach Modernisierung](https://www.haufe.de/immobilien/wohnungswirtschaft/baualtersklasse-nach-modernisierung-und-sanierung_260_602254.html) · [BMGEV: Baualtersklasse nach Modernisierung](https://bmgev.de/mietrecht/urteile/mieterhoehung-und-baualtersklasse-nach-modernisierung)

## Nachtrag 29.11.2026 · Abgleich mit Perplexity und zwei Recherchen, Umsetzung M1

Perplexity lag in einigen Punkten falsch, die Primärquellen sagen:
- **§ 5 WiStG:** Der Vergleichszeitraum beträgt 6 Jahre, nicht 4.
- **§ 558 Abs. 1 S. 3 und Abs. 3 S. 1:** Die §§ 559 bis 560 zählen bei der Kappung NICHT mit.
- **Wucher bei Wohnraum:** ab etwa 50 % über der Vergleichsmiete, nicht ab dem Doppelten.
- **§ 558a Abs. 3:** Die Mitteilung gilt nur bei einem fristgerechten qualifizierten Mietspiegel, nicht „immer“.
- **VIII ZR 30/09** ist vom 21.10.2009. **VIII ZR 110/04** verwirft die Auffassung, ein Wert innerhalb der Spanne genüge.

Bestätigt wurden:
- Maßstab ist die Einzelvergleichsmiete der Wohnung.
- Die Mietpreisbremse gilt bis 31.12.2029.
- BW hat neue Verordnungen ab 01.01.2027.
- Mietrecht II und BT-Drs. 21/1397 sind nicht in Kraft.
- Die Klassen der Anlage 2 sind 0–1, 2–5, 6–10, 11–17 und 18–20.

Umsetzung und offene Entscheidungen: siehe `wissen/2026-11-29.md`, Abschnitt M1.
