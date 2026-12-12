# Detailgrad Einsteiger, Fortgeschritten, Experte: Prüfung der Feldaufteilung

Stand 12.12.2026. Reine Prüfung, nichts am Code geändert.
Auftrag Marcel: „schau bitte auch mal ob die aufteilung der felder für einsteiger, fortgeschrittene und experten gut gewählt ist.“

## Kurz gesagt

Die Aufteilung trägt im Großen. Ein Einsteiger sieht Kaufpreis, Nebenkosten, Miete, Leerstand, Eigenkapital, Zins, Tilgung, Hausgeld, Grundsteuer und sein Einkommen, also alles, was Cashflow, DSCR und Score im ersten Jahr bewegt. Pflichtfelder werden nie ausgeblendet. Es gibt aber drei Stellen, an denen das Ergebnis still kippt, weil eine Vorgabe greift, die man in dieser Stufe nicht sieht. Die wichtigste: Wer als Fortgeschrittener ein Tilgungsaussetzungsdarlehen wählt, kann den Bausparvertrag nicht eintragen. Der Score springt dann am Beispiel von 45 auf 70 Punkte, von „Schwach“ auf „Gut“.

## So wirkt die Zuordnung (gemessen am Code)

| Frage | Antwort | Stelle |
|---|---|---|
| Wer blendet aus? | `frontend/js/detailgrad.js` schreibt `data-dp-dg="2"` oder `"3"` an Karten und Feldhüllen, `frontend/css/style.css` blendet mit `display:none !important` aus, was über der Stufe liegt | detailgrad.js `markierenReiter()`, style.css um Zeile 40948 |
| Gilt sie je Reiter? | Ja, neun Reiter: Objekt, Investition, Miete, Finanzierung, Bewirtschaftung, Steuer, Pilot-Analyse, Bewertung, Deal-Aktion | `REITER` in detailgrad.js |
| Was steht nicht in der Liste? | Gilt als Experte. Eine Karte erscheint so früh wie ihr frühestes Feld | detailgrad.js Kopf |
| Gilt sie je Objekt oder je Nutzer? | Je Nutzer (seit v3077), gesetzt in der Ersteinrichtung oder unter Einstellungen › Mein Profil, auch über den Connector | onboarding.js `sDetailgrad`, `DpDetailgrad.vorgabeSetzen` |
| Rechnet ein ausgeblendetes Feld weiter? | Ja. Ausblenden ist nur Anzeige, der Wert bleibt und rechnet. Vorgaben aus Einstellungen und BWK-Profil werden auch in ausgeblendete Felder geschrieben | detailgrad.js Kopf, bwk-profil.js ohne Detailgrad-Abfrage |
| Pflichtfelder? | Nie ausgeblendet. Ein Pflichtfeld der Stufe (objekt-reiter.js `pflichtFuer`, je Objektart) wird auf seine Stufe heruntergezogen | detailgrad.js `pflichtStufe` (v3720) |
| Import? | Exposé und Unterlagen füllen nur sichtbare Felder, Ausnahme Miteigentumsanteil | detailgrad.js `importErlaubt`, `RECHENPFLICHT` |
| Quick-Check? | Gilt dort nicht. `quickcheck-app.html` lädt detailgrad.js nicht, der Quick-Check zeigt immer seine eigenen Felder. Die Übernahme ins Objekt schreibt unabhängig vom Detailgrad | quickcheck-app.html, quick-check.js |
| Investment-PDF? | Nennt die Stufe und listet ausgeblendete Felder mit Vorgabe und deren Herkunft | detailgrad.js `annahmen()` |

Der Einsteiger wird in der Ersteinrichtung gewarnt: „Der Rest rechnet mit deinen Standardwerten.“ Das stimmt, aber bei den drei Punkten unten sieht er weder die Zahl noch kann er sie ändern.

## Messung am echten Kern

Gerechnet mit `DealKpis.compute()` und `DealScore.computeFromKpis()` aus `frontend/js`, ohne Browser. Zwei erfundene Beispiele, je 80 % finanziert, Zins 3,8 %, Grenzsteuer 42 %:
ETW 80 m², Kaufpreis 220.000 €, Kaltmiete 780 €/Monat, Hausgeld nicht umlagefähig 950 €/Jahr.
EFH 120 m², Kaufpreis 300.000 €, Kaltmiete 1.150 €/Monat, Verwaltung 367 €/Jahr.

| Was passiert, ohne dass man es sieht | Cashflow vor Steuer / Monat | Cashflow nach Steuer / Monat | DSCR | Score |
|---|---:|---:|---:|---:|
| EFH, Instandhaltung 0 € gegen Vorgabe 1.728 €/Jahr (14,40 €/m², ImmoWertV Anlage 3) | −41 → −185 | −6 → −150 | 0,97 → 0,84 | 54 → 33 |
| ETW, eigene Rücklage 0 € gegen Vorgabe 480 €/Jahr | −150 → −190 | −74 → −114 | 0,82 → 0,78 | 35 → 31 |
| ETW, Tilgungsaussetzung ohne Bausparrate gegen mit 200 €/Monat | +144 → −57 | +219 → +19 | 1,26 → 0,93 | 70 → 45 |
| ETW, Gebäudeanteil Vorgabe 80 % gegen 60 % | gleich | −74 → −108 | gleich | gleich |
| EFH, Gebäudeanteil Vorgabe 80 % gegen 65 % | gleich | −150 → −185 | gleich | gleich |

Der DealPilot Score rechnet mit dem Cashflow vor Steuer, deshalb bewegt der Gebäudeanteil ihn nicht. Der Investor Deal Score nimmt seit v4760 die EK-Rendite nach Steuer und wird davon berührt (dort nicht nachgemessen).

## Die Vorschläge, wichtigste zuerst

| Nr | Feld | heute | Vorschlag | Grund | Wirkung auf das Ergebnis, gemessen |
|---|---|---|---|---|---|
| 1 | Bausparvertrag (9 Felder, Karte `#bspar_card`: Sparrate, Bausparsumme, Zinsen, Zuteilung) | Experte | Fortgeschritten | Die Darlehensart mit „Tilgungsaussetzungsdarlehen“ ist ab Fortgeschritten wählbar. Die Wahl setzt die Tilgung auf 0 und blendet die Bausparkarte ein, die Detailgrad-Regel blendet sie mit `!important` wieder aus. Die Sparrate bleibt 0 | ETW: Cashflow +201 €/Monat zu gut, DSCR 1,26 statt 0,93, Score 70 statt 45 (Gut statt Schwach). Am Code abgeleitet, im Browser noch nachzumessen |
| 2 | Eigene Instandhaltungsrücklage `eigen_r` | Fortgeschritten | Einsteiger | Das BWK-Profil schreibt beim Haus die Instandhaltung nach Anlage 3 still ins Feld. Beim Haus ist das der größte Kostenposten. Der Einsteiger sieht nur die Summe „BWK Gesamt“, nicht die Zeile, und kann sie nicht anpassen | EFH 120 m²: −144 €/Monat, Score 54 statt 33 (Solide oder Kritisch hängt allein an diesem Feld). ETW: −40 €/Monat, Score −4 |
| 3 | Gebäudeanteil am Kaufpreis `geb_ant` | Fortgeschritten | Einsteiger, mit dem Verweis auf den BMF-Rechner | Vorgabe 80 % steht im Feld. In Städten liegt der Gebäudeanteil oft bei 60 bis 70 %. Der Einsteiger sieht zvE, Grenzsteuersatz und den Steuerverlauf, aber nicht die AfA-Grundlage, aus der sie entstehen | Cashflow nach Steuer ETW −34 €/Monat, EFH −35 €/Monat. AfA 3.882 → 2.911 €/Jahr. Score vor Steuer unverändert |
| 4 | Kostensteigerung `kostenstg` | Fortgeschritten | Einsteiger, neben Mietsteigerung | Mietsteigerung (Vorgabe 3,0 %) steht beim Einsteiger, die Kostensteigerung (Vorgabe 1,0 %) nicht. Die Prognose steigt dann einseitig | Nur Jahre 2 ff. (Steuerverlauf, Projektion). Jahr 1 und Score unverändert, nicht gemessen |
| 5 | Mietvertrag Staffel und Index (8 Felder: nächste Staffel, Erhöhung je Staffel, Art, Abstand, offene Staffeln, VPI Basis, VPI aktuell, Monat) | Experte, ohne Entscheidung (seit 18.11. dazugekommen) | Fortgeschritten | Die Vertragsart (Staffel, Index) ist ab Fortgeschritten wählbar, ihre Werte aber nicht. Ein Widerspruch in derselben Karte | Kein Einfluss auf Jahr 1 und Score. Wirkt auf Mieterhöhung, Kündigungsverzicht-Vorschlag und Potenzial, nicht gemessen |
| 6 | Darlehen I: Auszahlungsdatum, Vertragsnummer, Vertragsdatum (`d1_auszahl`, `d1_vertrag`, `d1_vertragsdatum`) | Experte | Fortgeschritten | Bei Darlehen II stehen dieselben drei Felder ab Fortgeschritten. Das Hauptdarlehen hat weniger Felder als das Zusatzdarlehen | Auszahlungsdatum wirkt auf das erste Steuerjahr (anteilige Zinsen) und den Bereitstellungszins, nicht gemessen |
| 7 | Kalkulatorischer Mietausfall € `mietausfall` (Reiter Bewirtschaftung) | Einsteiger | Fortgeschritten oder nur Anzeige | Seit v3238 ist er der Leerstand in Euro und zählt nicht mehr selbst. Der Einsteiger sieht dieselbe Größe zweimal (Leerstand % im Reiter Miete, Mietausfall € hier) | Keine, das Feld rechnet nicht mehr eigenständig |
| 8 | Umlagefähige Kosten / Monat `umlagef` (Reiter Miete) | Einsteiger | Fortgeschritten | Spiegel des umlagefähigen Hausgelds aus dem Reiter Bewirtschaftung, rechnet nur die Warmmiete in der Anzeige. Beim Einsteiger zwei Eingabestellen für dieselbe Zahl | Keine auf Cashflow, DSCR, Score (durchlaufender Posten) |
| 9 | Ausstattung (Altfeld) `ausst` | Einsteiger | aus der Liste streichen | Das Feld ist fest mit `display:none` versteckt und durch die Standardstufe ersetzt. Es zählt trotzdem als eines der 48 Einsteiger-Felder | Keine |
| 10 | Wert nach Sanierung `wert_soll` | Experte | Fortgeschritten | Sanierung im Detail ist ab Fortgeschritten. Bei einer mitfinanzierten Sanierung ab 15 % des Kaufpreises bewertet der Investor Deal Score den LTV nach Sanierung, ohne diesen Wert die LTC | Nicht gemessen |
| 11 | Exitstrategie `exitstr` | Experte | Fortgeschritten | Gehört zum Investoralltag, Exit-Faktor und Betrachtungsjahre stehen schon in Fortgeschritten | Keine Rechnung, nur Pilot-Analyse und PDF |
| 12 | 42 Felder, die seit dem 18.11. ohne Entscheidung zu Experte gefallen sind | Experte durch Rückfall | einmal je Feld entscheiden, danach Soll im Prüfer setzen | Der Prüfer `tools/detailgrad-pruefen.mjs` ist rot: Experte 351 statt Soll 326. Darunter die Felder aus 5, die tilgungsfreie Anlaufzeit, Auszahlungskurs, Bereitstellungszins, Bankstand im Bestand, Denkmal-AfA, Vollgeschosse, Gemarkung | Siehe Einzelzeilen. Bankstand im Bestand rechnet nicht (v3992 „nur Angabe“) |

### Was so bleiben soll (geprüft, passt)

- Experte für Wertermittlung (Stufe-3-Block: BGF, NHK-Typ, Liegenschaftszins, Sachwertfaktor, Bodenwertanpassung, Außenanlagen, Bauteile), Sonder-AfA § 7b, Denkmal-AfA, Halter und Überführung, Kaufpreisaufteilungskosten, Eigentumsanteile, Disagio und Bereitstellungszins, Kostenpositionen I bis IV, Inventar im Detail. Das sind Profi-Felder.
- Fortgeschritten für Gewerke und Modernisierung, Sanierung (FESH), Mietvertrag, zweites Darlehen, Anschlusszins, BWK im Prozentmodus, Lage-Merkmale des Investor Deal Score, AfA-Satz. Leere Lage-Merkmale fallen aus der Wertung heraus, sie verzerren den Score nicht.
- Veranlagung und Kirchensteuer stehen in Experte, kommen aber aus Ersteinrichtung und Investmentprofil. Der Einsteiger rechnet damit richtig.
- Doppelte Feld-ids oder Zuordnungen auf nicht vorhandene Felder: keine (Prüfer).
- Pflichtfeld ausgeblendet: keins. Beim unbebauten Grundstück wird die Grundstücksfläche seit v3720 in Einsteiger gezeigt.

### Nebenbefund außerhalb des Detailgrads

Beim Darlehen II gibt es für ein Tilgungsaussetzungsdarlehen keine Sparrate. Die Tilgung wird auf 0 gesetzt, aber nichts tritt an ihre Stelle, auch nicht in Experte (calc.js Darlehen II). Das ist derselbe Effekt wie in Vorschlag 1, aber eine Rechenlücke, keine Frage der Stufe.

## Zahlen je Stufe

Gezählt mit `tools/detailgrad-pruefen.mjs` an index.html (sichtbare Felder kumuliert, Experte = alle Felder).

| Reiter | heute Einst. | heute Fortg. | heute Experte | Vorschlag Einst. | Vorschlag Fortg. | Vorschlag Experte |
|---|---:|---:|---:|---:|---:|---:|
| Objekt | 22 | 65 | 118 | 21 | 66 | 118 |
| Investition | 8 | 29 | 43 | 8 | 29 | 43 |
| Miete | 6 | 24 | 52 | 6 | 32 | 52 |
| Finanzierung | 5 | 26 | 59 | 5 | 38 | 59 |
| Bewirtschaftung | 4 | 10 | 19 | 4 | 10 | 19 |
| Steuer | 2 | 5 | 36 | 3 | 5 | 36 |
| Pilot-Analyse | 1 | 1 | 24 | 1 | 1 | 24 |
| **Summe** | **48** | **160** | **351** | **48** | **181** | **351** |

Der Einsteiger bleibt bei 48 Feldern, tauscht aber zwei Doppelungen und ein Altfeld gegen die drei Felder, die das Ergebnis heute unsichtbar bewegen. Fortgeschritten wächst um 21 Felder, fast alle aus Karten, die er heute schon halb sieht (Bausparvertrag zur Tilgungsaussetzung, Staffel und Index zur Vertragsart, Darlehen I wie Darlehen II).

## Was nach einer Entscheidung zu tun ist

1. `design/Vorschläge/arbeitsbereich-detailgrad-zuordnung.json` ändern, `node tools/detailgrad-pruefen.mjs --schreiben`, Soll im Prüfer setzen.
2. Vorschlag 1 im Browser auf Staging nachmessen (Fortgeschritten, Darlehensart Tilgungsaussetzung: ist `#bspar_card` sichtbar?).
3. Texte in Ersteinrichtung und Einstellungen nachziehen („rund 50“ bleibt, „rund 155“ wird „rund 180“).
4. Cache-Buster für `js/data/detailgrad-zuordnung.js` in index.html hochziehen.
