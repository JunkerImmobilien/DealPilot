# v6100 · Entscheidungen E1 bis E5 aus dem Claude-Test Am Markt 9

Stand 04.12.2026. Freigabe Marcel: „alle so umsetzen“ (Vorschläge aus `claude-test-befunde-2026-12-04.md`).
Staging ausgerollt (Backend neu gebaut). Prod nicht angefasst.

## Was geändert ist

| | Stelle | Vorher | Nachher (Am Markt 9, 2026-1007, Bestand) |
|---|---|---|---|
| **E1** Kern | `frontend/js/qc-heuristik.js` `empfehlung()` mit `d.bestand`, `d.hebel` (gespiegelt) | NICHT KAUFEN, Zielpreis 126.000 € | HALTEN UND OPTIMIEREN, kein Zielkaufpreis, Hebel im Text |
| E1 Kern | `frontend/js/dealscore2.js` `_zweiScores` mit `deal.bestand` (gespiegelt) | „Kaufen“ / „Verhandeln“ | „Halten und optimieren“ (art `bestand`), Scores gleich (82/82) |
| E1 App | `dealscore2-ui.js` `_buildDeal2FromState` (deal.bestand aus `_dpPaIstBestand`), `dpsh-score-hero.js` (Pille, Satz), `quick-check.js`, `bestand-analyse.js` `DpBestand.hebel()`, `ui.js` (Pilot-Analyse aus der Ankaufzeit zeigt im Bestand „Halten und optimieren“, ihr Urteil im Hinweis) | drei Urteile | Pille „Halten und optimieren“, Satz „Im Bestand gibt es keine Kaufempfehlung und keinen Zielkaufpreis …“ |
| E1 Backend | `services/objektEinordnung.js` (neu: `istBestand`, `bestandHebel`), `objektRechnung.bewerten` (opt.bestand/hebel), `flowBerechnung.ergebnisBauen` | „Kaufpreis erfuellt alle Grenzen“ | `zielpreis` null, Grund „im Bestand kein Zielkaufpreis“, `bestand`, `hebel` |
| E1 Connector | `agentWerkzeuge.js` (`objekt_schnellblick`, `objekt_kennzahlen`, `pilot_analyse_lesen`), `mcp/visuell.js` (Steckbrief, score_detail) | Empfehlung leer bzw. Kaufurteil | `HALTEN UND OPTIMIEREN` mit drei Hebeln, Steckbrief „Halten und optimieren“, `zielpreis` null |
| **E2** | `objektEinordnung.lageAbgleich()`, in `objekt_kennzahlen`, `score_detail`, `objekt_steckbrief` (`lage_abgleich`) | eigene Eingabe ohne Bericht | Mikrolage gut ≠ Score 39, Bevölkerung stark wachsend ≠ −0,26 %/Jahr, Nachfrage mittel ≠ 325 Tage, Makro ✓, Wertsteigerung ✓ |
| **E3** | `dealscore2.js` `_cocName` (Name folgt `deal._cocStufe`: k2 „EK-Rendite nach Steuer“, coc „Cash-on-Cash vor Steuer“, coc_ns „Cash-on-Cash nach Steuer“, Vollfinanzierung), `dealscore2-ui.js` setzt die Stufe im Rückfall; Connector `ek_rendite` mit Definition je Größe | ein Name für vier Größen | gespeicherter Name „Cash-on-Cash“ 6,67 % wird als „vor Steuer“ erklärt, Ampel 6,67 %, Kachel-Stufen 1 bis 4 mit Definition |
| **E4** | Daten kamen mit v6050c (`zulaessige_miete`). v6100 ergänzt nur den Text des Steckbriefs | „Soll-Miete 840 €“ ohne Datum | „840 € … (gespeicherter Stand vom 03.11.2026)“ und Zeile „Zulässige Miete heute 715 € (6,06 €/m²)“ |
| **E5** | `objektEinordnung.steuerEinordnung()` (Mandanten aus `user_settings`), in `objekt_kennzahlen` und Steckbrief (`steuer`) | kein Grund genannt | „Demo Immobilien GmbH (seit 01.01.2026) … 15,825 % … nach Steuer gleich vor Steuer, weil das steuerliche Ergebnis ein Verlust ist: nichts erstattet, Verlustvortrag“ |

Ankauf unverändert: 2026-1040 im Connector NICHT KAUFEN mit Zielpreis 87.000 €, Investor Deal Score „Verhandeln“, in der App „Verhandeln“.

## Prüfer (alle RC=0)

score-ketten (216), rechenkerne-spiegeln --pruefen (eigene Kerne gleich), zwei-scores, zielurteil, flow-berechnen,
mietpotenzial (320), steuerjahr (43), mcp-visuell (97), mcp-werkzeuge (83), mcp-bestaetigung (67), mcp-pruefen (152),
buster-ebenen, **neu `tools/objekt-einordnung-pruefen.mjs` (33)**: Kern Bestand/Ankauf, 30 Demo-Objekte über ergebnisBauen
(Bestand ohne Zielpreis, Ankauf mit), Lage-Stufen gegen die echten Funktionen in dealpilot-mb.js an 1.365 Rasterpunkten
(Gegenprobe: eine verbogene Schwelle wird rot), Namen der EK-Rendite, Steuer. `mcp-quickcheck-pruefen` gibt es noch nicht.

## Nachgemessen

- Connector live im Staging-Container (`objekt_kennzahlen`, `objekt_steckbrief`, `score_detail`, `pilot_analyse_lesen`) an 2026-1007 und 2026-1040, Werte wie oben.
- App im eigenen Tab (saveObj und schreibende `/objects`-Aufrufe abgefangen, nichts gespeichert): 2026-1007 Pille „Halten und optimieren“,
  Hebel aus der App: Miete +108 € (700 auf 808 €, live), Zinsbindung endet 01.08.2034, Kosten 1.200 €. 2026-1040 „Verhandeln“.
  DB-Prüfsumme 2026-1007 vorher und nachher `c0193c54…`, 2026-1040 unverändert (updated_at 24.11.2026). Tab geschlossen.

## Offen, nur gemeldet

- Die Hebel im Connector nehmen die Miete aus dem **gespeicherten** Mietpotenzial (840 €, Stand 03.11. steht dabei), die App rechnet live 808 €.
  Erst nach einmal Speichern in der App sind beide gleich.
- Die Pilot-Analyse im Bestand-Modus sagt weiter ihr eigenes Wort (2026-1007: „Optimieren“, KI-Urteil aus Halten/Optimieren/Verkauf prüfen).
  „Urteil damals: PRÜFEN“ steht nur im Soll-Ist-Vergleich als Ankauf-Urteil. Soll das Briefing-Wort auch fest „Halten und optimieren“ heißen?
- Zinsbindung im Connector braucht `d1_auszahl` oder `kaufdat`. Die App nimmt zusätzlich den Nutzen-Lasten-Wechsel, daher fehlt am Testobjekt
  im Connector das Datum (Hinweis „eintragen“), in der App steht 01.08.2034.

## Commits

- `87c29e8d4` v6100: Entscheidungen E1 bis E5
- `7bddfc196` v6100a: alter Name „Cash-on-Cash“ mit Definition vor Steuer

## Nachtrag v6100c · Live-Prüfer

`mcp-visuell-pruefen --live` war nach v6100 an einem Punkt rot (123 von 124): „v6050 Steckbrief … im Bestand ohne Kaufempfehlung“.
Der Punkt erwartete `gesamtbewertung.empfehlung === null`, also die Regel aus v6050 (Empfehlung im Bestand leer). Diese Regel hat
Marcels Entscheidung E1 (04.12.2026, „alle so umsetzen“) abgelöst: im Bestand steht „Halten und optimieren“ mit den Hebeln.
**Der Code ist richtig, die Erwartung war veraltet.** Der Punkt prüft jetzt das neue Verhalten streng: Text „Halten und optimieren“,
Hebel vorhanden, kein Kaufwort, kein Zielpreis. Ergebnis: `--live` 124 von 124, offline 97 von 97, `objekt-einordnung-pruefen` 33 von 33.
