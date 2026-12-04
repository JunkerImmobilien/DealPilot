# v6130 · Akquise-Exposé: Quick-Check wie die App, Zielkaufpreis, Verhandlungsspanne, Kaufpreisofferte, Marktpreisindikation per Einstellung

Stand 04.12.2026. Commits `69cd7ce09` (v6130) und `94f6e46fc` (v6130a), Staging: `git pull --ff-only`, Backend neu gebaut. **Prod nicht angefasst.**

Marcel über den Makler-Hub (04.12.2026): „Wäre super, wenn er das dann automatisch berechnen kann und vielleicht auch, wenn wir verhandeln
sollen, eine Kaufpreisofferte und allem auch vorschlägt.“ Zusatz: „Im DealPiloten muss eine Einstellung rein, dass er die
Marktpreisindikation automatisch abrufen kann … In der Aufgabe will ich das Gesamturteil sehen und einen Absprung … Daraus will ich die E-Mail
mit der Kaufpreisofferte und weitere Schritte auslösen.“ Dazu der Befund aus dem Prod-Test (Exposé ohne Kaltmiete, Hub kürzt Felder über 300 Zeichen).

## 1 · Was geändert ist

| Datei | Änderung |
|---|---|
| `backend/src/services/mcp/offerte.js` (neu) | `verhandlung()`: Urteil, Zielkaufpreis Stufe 1 und 2, Verhandlungsspanne, Offerte mit Begründung und Schreiben, `offerte_grund`. `schreiben()` (Brief an den Makler), `satz()` (so_sagen). Rechnet nichts: alle Zahlen aus `QcAuswertung` |
| `backend/src/services/mcp/akquise.js` | Quick-Check über `quickcheck_auswertung` statt `schnellcheck` (Z. ~334 bis 345), neuer Parameter `angaben`, Felder `urteil`, `zielkaufpreis`, `verhandlungsspanne`, `offerte`, `offerte_grund`, `preis_passt`, `marktpreisindikation`, `gesamturteil`, `links`, `fehlende_angaben` (kurz), `fehlende_felder`, `fragen`, `dublette_kurz`, `miete_annahme`; `marktAkquise()` (Z. ~454), `gesamturteil()` (Z. ~524), Schalter `mieteAnnehmen` (Z. 52), Einstellung `dp_akquise_mpi_auto` (Deps `einstellung`) |
| `backend/src/services/mcp/quickcheck.js` | `karteAusBericht()` (Z. 162, Schnappschuss der Marktbewertung wie `mapCard()` in `dealpilot-mb-qc.js`), `marktwertAusKarte()` (Z. 186, wie `_qcUrteil` der App), `mietspiegelZu()` (Z. 201, herausgelöst, eine Stelle), `vergleichsmiete()` (Z. 219), drittes Argument `opt` (`markt`, `bestand`, `mieteAngenommen`), Parameter `akquise_vorgang`, Ausgabe `verhandlung` und `marktpreisindikation` (Z. ~420), so_sagen mit Offerte, Text-Rückfall mit Offerte |
| `backend/src/services/mcp/soSagen.js` | `akquise_expose`: Score, Zielkaufpreis, Spanne, Offerte; fehlende Angaben ausdrücklich („Für den Quick-Check fehlen die Kaltmiete und die Bewirtschaftung.“), höchstens 300 Zeichen |
| `backend/src/services/mcp/immometrica.js` | nimmt `schnellcheckArgs` (die alte Funktion, unverändert) |
| `backend/src/services/agentWerkzeuge.js` | exportiert `_freiAus` (Pflichtangaben der Marktpreisindikation ohne Objekt) |
| `frontend/js/settings.js` | Einstellungen › Darstellung › Quick-Check: „Marktpreisindikation bei Akquise-Exposés automatisch abrufen“ (`set_akquise_mpi_auto`, Vorgabe aus), `window._dpAkquiseMpiAuto` |
| `frontend/js/vorgaben-sync.js` | Schlüssel `dp_akquise_mpi_auto` am Konto (`user_settings` `browser_vorgaben`), damit der Hub ohne Browser liest |
| `tools/mcp-akquise-pruefen.mjs`, `.live.cjs` | Abschnitt I, Live-Teil (siehe 5) |
| `Dateien/Makler-Hub/Hub-nach-DealPilot.md` | Abschnitt 9a (Eingabe `angaben`, Antwortfelder) und 9e (Schritte 6 bis 8) |

**Offen, nicht von mir zu machen:** Die Cache-Buster von `settings.js` und `vorgaben-sync.js` in `frontend/index.html` (Z. 4167, 4222, heute `start-wahl-2`)
müssen auf `v6130`. `index.html` gehört gerade dem Strang laden-1/start-verbinden, die Änderung wurde mir verwehrt. Bis dahin erscheint der neue
Schalter im Browser erst nach hartem Neuladen. Der Server liest die Einstellung unabhängig davon.

## 2 · Rechnung: derselbe Weg wie die App

`akquise_expose` ruft `quickcheck.quickcheck_auswertung` mit den Eckdaten des Exposés (Kaufpreis, Kaltmiete, Wohnfläche, PLZ, Ort, Straße,
Objektart, Baujahr, Einheiten, Hausgeld und Käuferprovision laut Exposé) plus den `angaben` des Nutzers. Damit gelten die Pflichtangaben des
Quick-Checks: der nicht umlagefähige Anteil steht fast nie im Exposé, dann kommt eine kurze Rückfrage statt einer Annahme.

Gemessen (Prüfer I): Muster-Exposé MFH 420.000 € mit den Werten der App-Messung „MFH Herford, Mietpotenzial“ → Score 50 == `quickcheck_auswertung`
== App-Messung (v6090), Urteil „Kauf möglich. Verhandeln nötig“, Zielkaufpreis 408.000 € == Karte, deren Grenze greift. Absage-Fall (ETW 180.000 €)
Score 22 == App.

**`schnellcheck` bleibt wie er ist.** Begründung: er rechnet mit weniger Pflicht (ohne Wohnfläche, PLZ, Hausgeld), seine Ausgabe (`kennzahlen`,
`quickcheck { score, stufe, zielpreis }`) lesen `immometrica_treffer`, `quickcheck_uebernehmen`/`quickcheck_zuordnen` (visuell.js), `objekt_gefuehrt`
und der Telegram-Bot über `objektRechnung`. Umstellen hieße dort neue Rückfragen und andere Feldnamen. Wer Zahlen wie in der App will, nimmt
`quickcheck_auswertung`; `akquise_expose` tut das jetzt selbst.

## 3 · Offerte: wann und wie

| Fall | Ergebnis |
|---|---|
| Zielkaufpreis < Kaufpreis und Urteil VERHANDELN, KRITISCH, NICHT KAUFEN oder PRUEFEN mit Nachlass | `offerte` |
| Kaufpreis ≤ Zielkaufpreis | keine, `preis_passt: true`, „Preis passt“ |
| KAUFEN | keine (Kern: Kauf zum Angebotspreis gerechtfertigt) |
| PASS („Finger weg“) | keine: „auch starkes Verhandeln rettet die Rechnung nicht“, Zielkaufpreis wird genannt |
| Objekt im Bestand (Dublette mit Status im Bestand, E1) | „Halten und optimieren“, kein Zielkaufpreis, keine Offerte |
| Pflichtangabe fehlt | keine, Grund nennt die Angaben |

**Offerten-Text:** Die App hat **keinen festen Baustein**. Ihr Offertenschreiben (`offerte_mail`) schreibt die KI der Pilot-Analyse je gespeichertem
Objekt (openaiService.js, kostet Kontingent). Für das Exposé ohne Objekt ist es deshalb ein fester Text ohne KI nach den verbindlichen
OFFERTE-LEITLINIEN derselben Stelle (Brief, nie über dem Kaufpreis, nicht mit LTV argumentieren, keine Datenquellen), dazu ohne „–“ und „;“.
Die Begründung (Stichpunkte für den Nutzer) nimmt die Worte der Karte: greifende Grenze, rote Prüfsteine, Dagegen, Stufe 2.

**PDF:** `pdf_erstellen` kennt keine Offerten-Art. `naechste_aufrufe` enthält deshalb kein `offerte_pdf`, sondern `mail_entwurf` (hub-seitig).

## 4 · Marktpreisindikation per Einstellung

Reihenfolge in `marktAkquise()`: (1) frühere Akquise derselben Anschrift (Schlüssel Straße, PLZ, Art, Fläche, Baujahr) → `wiederverwendet`, nichts
verbraucht; (2) Dublette: Bericht des vorhandenen Objekts → `aus_objekt`; (3) unvollständige Anschrift → `angaben_fehlen`; (4) Einstellung aus →
`aus`; (5) `kostenFreigabe.anfrage` (Stufe 1, Kanal mcp): Kontingent leer → Hinweis, Freigabe „nie“ → kein Abruf; sonst `freigeben(…, 'einstellung_akquise')`
(Vermerk in `kosten_freigaben.freigabe`) und `telegramMarktService.abrufenFrei` mit dem Token, derselbe Weg wie `marktpreis_ohne_objekt_abrufen`.
Am Vorgang steht `ergebnis.akquise.mpi` mit Bericht, Zeitpunkt, Zustimmungstext und Karte. Die Karte fließt wie in der App ein: Marktspanne
(Prüfstein Preis), bereinigter Marktwert im Urteil und als dritte Grenze des Zielkaufpreises, Marktmiete in der Mietkette, Marktwert im Score.
`quickcheck_auswertung` mit `akquise_vorgang` rechnet in Claude mit derselben Karte.

Muster mit Marktspanne 360.000 bis 420.000 € (Mitte 390.000 €): Zielkaufpreis 390.000 € (Grenze Marktwert), Score 50, Urteil „Kauf möglich. Verhandeln nötig“.

Nicht übernommen aus der Browser-Karte: Zensus-Leerstand und Makrolage als Dafür/Dagegen werden übernommen, die Bewertungspartner-Mitte (`mitte`) und der
Abschlagssatz aus den Browser-Einstellungen (ohne Abschlag im Bericht gilt der Satz des Kerns) nicht.

## 5 · Befund Prod 04.12. (Exposé ohne Kaltmiete)

- `fehlende_angaben` jetzt kurze Bezeichnungen (`["Kaltmiete", "nicht umlagefähiger Anteil"]`), dazu `fehlende_felder`, `fragen` (≤ 80 Zeichen), `dublette_kurz`.
- `so_sagen`: „Das Exposé für Musterweg 5, 32052 Herford ist eingelesen. Für den Quick-Check fehlen die Kaltmiete und die Bewirtschaftung. Soll ich es als
  Objekt anlegen oder eine Marktpreisindikation holen?“ (192 Zeichen). Mit Offerte 271 Zeichen. Über 300 wird gekürzt.
- **Mietannahme vorbereitet, AUS:** fehlt nur die Miete und ist `AKQUISE_MIETE_ANNEHMEN=1` gesetzt, rechnet der Quick-Check mit der ortsüblichen
  Vergleichsmiete aus derselben Mietspiegel-Anfrage wie der Quick-Check (Mitte der Spanne, `vglAusMs`), erste Annahme „Miete angenommen:
  ortsübliche Vergleichsmiete 6,12 Euro je Quadratmeter (Mitte der Spanne, …), 398 Euro im Monat“, Offerte mit `miete_angenommen: true`, Schreiben
  spricht von „ortsüblicher Jahresnettokaltmiete“. Ausgeschaltet: `miete_annahme { angenommen: false, schalter: "akquise_miete_annehmen" }`.
  **Entscheidung Marcel offen.** Einschalten = Umgebungsvariable im Backend, Neustart.

## 6 · Beispiel (erfundenes Exposé)

Exposé: Mehrfamilienhaus, Musterweg 7, 32052 Herford, 420.000 €, 420 m², Baujahr 1965, Kaltmiete 2.400 €/Monat, Bewirtschaftung 280 €/Monat;
Angaben: nicht umlagefähig 80 %, Zins 4,76 %, Tilgung 1,5 %, Lageklasse B, Zustand gut, 6 Einheiten.

```
urteil            VERHANDELN · „Kauf möglich. Verhandeln nötig“
zielkaufpreis     stufe1 408.000 € (greift: Cashflow null vor Steuern), stufe2 420.000 € (zulässige Miete in 3 Jahren)
verhandlungsspanne 12.000 € · 2,9 %
offerte.preis     408.000 €, spanne_von_bis 408.000 bis 420.000 €
so_sagen          … Score 50, Solide. Zielkaufpreis 408.000 Euro, also 12.000 Euro unter dem Angebot. Ich schlage eine Offerte über 408.000 Euro vor.
                  Soll ich die Offerte als Mail an den Makler vorbereiten oder es als Objekt anlegen?
```

offerte.text:

```
Sehr geehrte Damen und Herren,

vielen Dank für die Zusendung des Exposés zum Mehrfamilienhaus Musterweg 7, 32052 Herford. Ich habe das Angebot geprüft und bin am Erwerb interessiert.

Auf Grundlage der vorliegenden Angaben biete ich für das Mehrfamilienhaus einen Kaufpreis von 408.000 Euro. Der aufgerufene Preis liegt bei 420.000 Euro.

Zum aufgerufenen Preis decken die Mieteinnahmen die laufenden Kosten und die Finanzierung nicht.

Das Angebot ist unverbindlich und steht unter dem Vorbehalt einer Besichtigung, der Prüfung der Unterlagen und der Finanzierungszusage.

Über eine Rückmeldung und einen Termin zur Besichtigung freue ich mich.

Mit freundlichen Grüßen
[Ihr Name]
```

## 7 · Feldschema für den Hub (Kurzfassung, vollständig in Hub-nach-DealPilot.md 9a/9e)

`urteil { verdict, wort, begruendung, verhandeln, ampel }` · `zielkaufpreis { stufe1 { betrag, greift, grenze, text }, stufe2 { betrag, titel, text } | null, grenzen[], hinweis }`
· `verhandlungsspanne { eur, pct }` · `offerte { preis, nachlass_eur, nachlass_pct, spanne_von_bis?, begruendung[], betreff, text, platzhalter, unverbindlich, miete_angenommen? } | null`
· `offerte_grund` · `preis_passt` · `marktpreisindikation { status, hinweis, spanne?, report_id?, zustimmung? }` · `gesamturteil { urteil, verdict, score, stufe, ampel, marktspanne, saetze[] }`
· `links { app, ansicht { werkzeug, arguments, hinweis } }` · `fehlende_angaben[]` (kurz), `fehlende_felder[]`, `fragen[]`, `dublette_kurz`, `miete_annahme`
· `naechste_aufrufe[]` mit `akquise_anlegen`, `mail_entwurf` (seite hub, kein DealPilot-Werkzeug), `marktpreis_ohne_objekt` (ohne Marktspanne), `quickcheck_auswertung`.

## 8 · Prüfer

| Prüfer | Ergebnis |
|---|---|
| `mcp-akquise-pruefen` | 103 von 103 (neu Abschnitt I: Zahlen == QcAuswertung, Score == App-Messung, Offerte bei überteuertem Muster, keine bei passendem Preis, Absage, Bestand, fehlenden Angaben; Schreiben ohne „–“/„;“/Finanzierungskennzahl/Datenquelle; Einstellung aus = kein Abruf, an = genau ein Abruf mit Freigabe `einstellung_akquise`, zweiter Aufruf kein Abruf, kein Kontingent = Hinweis, „nie“ = kein Abruf, Dublette nimmt Bericht des Objekts; fehlende Angaben kurz, so_sagen ≤ 300; Mietannahme aus/an; Gegenprobe) |
| `mcp-akquise-pruefen --live` (Staging) | 134 von 134. Genau **ein** echter Abruf (Bericht 696, Spanne 138.000 bis 156.000 bis 167.000 €), der zweite Aufruf derselben Anschrift „wiederverwendet“, Testkonten abgeräumt |
| `mcp-quickcheck-pruefen` | 62 von 62, `--live` 75 von 75 |
| `mcp-visuell-pruefen` | 98 von 98, `--live` 125 von 125 |
| `mcp-werkzeuge` (83), `mcp-bestaetigung` (67), `hub-dp` (68), `mcp-pruefen` (152), `mcp-immometrica` (30), `mcp-gefuehrt` (37), `mcp-schwaerzen` (69), `mcp-dokumente` (71) | sauber |
| `rechenkerne-spiegeln --pruefen`, `score-ketten-pruefen` (216) | sauber (kein Kern geändert) |
| `buster-ebenen-pruefen` | nicht grün zu machen ohne index.html (siehe 1) |
