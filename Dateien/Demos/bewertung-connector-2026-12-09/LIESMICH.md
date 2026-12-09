# Bewertung und Quick-Check im Connector (v7220, v7230, v7240), 09.12.2026

Nur Staging. Neue Optik, deshalb Abnahme durch Marcel vor Prod.

## Bilder

| Datei | zeigt |
|---|---|
| `bewertung-nur-adresse-1280.png`, `-390.png`, `-390-dunkel.png` | `wohnung_bewerten` mit nur der Adresse (Niederwall 23, Bielefeld), echte Antwort von Staging: Karte, Kaufpreise je Baujahrsklasse, Mietspiegel-Spanne der Gemeinde, Stufen mit dem, was fehlt |
| `bewertung-mit-angaben-*.png` | dieselbe Adresse mit ETW, 70 m², Baujahr 1975: Vergleichsmiete 6,18 / 7,27 / 8,43 €/m², Aufbau, Investor-Ansatz 8,43 bzw. 9,27 €/m², Stufe 1 abrufbar |
| `bewertung-quickcheck-*.png` | v7230: dieselbe Wohnung mit Kaufpreis, Miete, Hausgeld und Wunschmiete: Quick-Check wie in der App, Zielkaufpreise, Kaufpreis für den Ziel-Cashflow, Mietvergleich mit Einordnung, gemessene Lage |
| `vorher-qc-annahmen-*.png` | Eingabemaske „Annahmen ändern“ bis v7230: eine lange Liste mit 25 Feldern, am Handy über drei Bildschirme |
| `nachher-qc-annahmen-*.png` | v7240: Reiter Pflicht · Lage · Objekt · Miete · Finanzierung · Unterlagen, Pflichtangaben zuerst, „?“ je Feld öffnet die Erklärung, Knopf „Neu rechnen“ klebt unten |
| `vorher-qc-gefuehrt-*.png` | der geführte Quick-Check (sechs Schritte), unverändert, passte schon aufs Handy |

Alle Bilder headless (Chrome, eigenes Profil) in einem nachgebauten Host-Rahmen. Querscrollen bei 390 px: keines.

## Offene Entscheidungen für Marcel

1. Kartenstil der Lagekarte (dunkle Karte mit goldenen Straßen) so lassen?
2. Nur mit der Adresse gibt es bewusst keinen Euro-Marktwert, nur die amtlichen Gemeindemittel je m². Richtig so?
3. Der Marktdurchschnitt der Angebotsmieten kommt nur mit Stufe 1 (kostet Kontingent). Oder soll er kostenlos in die Übersicht?
4. Optik der neuen Eingabemaske abnehmen, dann Prod.
