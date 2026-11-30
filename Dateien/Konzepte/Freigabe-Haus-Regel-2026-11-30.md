# Freigabeliste Haus-Regel und Haus-Check (D7 bis D10), Prod 1.0.292

Stand 30.11.2026, nach Marcels Freigabe „ja setz das alles um … durchziehen“. Zur Dokumentation, auf Prod lesend gezählt.

## Was sich ändert
- Hauszuschlag nur aus freien Mietspiegeln, je Familie (Stand nach E1): EFH 9,9 %, DHH 9,9 %, RH 9,6 %, ZFH wie EFH (6 eigene Familien, Median 7,35 %).
- Dieselbe Zahl als Hausansatz auf die DealPilot-Näherung (EFH, DHH, RH als eine Wohnung, ZFH je Wohnung), nicht bei `gilt`, nicht ab 3 Wohnungen.
- Mietspiegel endet vor dem Objekt: kein Wert, der Weg dorthin steht da. Im Wertkern springt keine Zensus- oder Näherungsstufe ein (amtliche Übersicht, Angebotsmiete als „Ersatz“ oder Ist-Miete bleiben erlaubt).
- Haus-Check: keine pauschalen 15 % mehr, Ortsauswahl bei mehrdeutiger PLZ, keine erfundenen Rückfälle (Bielefeld, Lage 51), ohne Miete kein Faktor 26.

## Bestandsobjekte auf Prod
| Objekt | Art | vorher | nachher |
|---|---|---|---|
| e121a8ea (Biberbach) | EFH 100 m², Bj 1966, ohne Mietspiegel | 6,37 €/m² | 7,00 €/m² (+9,9 %) |
| 3fbb754c, b19ec0ee (Hiddenhausen) | ZFH, 2 Einheiten, Regel gilt | 5,89 €/m² | 5,89 €/m² |
| d2168c6b (Bielefeld) | DHH, Bj 2026 außerhalb der Tabelle | kein Wert | kein Wert, Grund genannt |

Gespeicherte Berichte bleiben unverändert, die Regeln gelten für neue Abrufe.

## Haus-Check, ersparte Miete je m² (Prod gemessen nach 1.0.292)
| Fall | vorher (Prod, ohne Objektart, × 1,15) | jetzt |
|---|---|---|
| Bückeburg EFH 195 m², Bj 1975 | 4,71 | 5,06 |
| Herford DHH 120 m², Bj 1985, 4 Punkte | 8,10 | 7,74 |
| Bremen EFH 160 m² | fester Rückfall | kein Wert, „Mietspiegel endet bei 140 m²“ |
| PLZ 25767 EFH 200 m² | kein Wert (Ort unklar) | Ortsauswahl (9 Gemeinden), Arkebek 5,58 |
