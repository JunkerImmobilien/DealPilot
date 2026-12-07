# Quercheck und Messkabine · 02.12.2026 (Punkt 10 aus Marcels Auftragspaket)

Geprüft wurde alles, was am 02.12. geändert wurde: Landing auf Prod, App auf Prod und Staging, Prüfwerkzeuge.
Die Messkabine ist `app.staging.dealpilot.immo/messkabine.html` (iPhone 14 · 390 und Desktop · 1180).
Die Landing ist bei 390 px im same-origin-iframe gemessen, weil sich das Chrome-Fenster nicht verkleinern lässt.

| Prüfpunkt | Prod/Staging | Computer | 390 px | Ergebnis | Beleg |
|---|---|---|---|---|---|
| Prüfwerkzeuge: buster-ebenen, landing-kopf `--pruefen` (34), landing-schema Prod (39/248), sitemap-lastmod (0), eigennutzer (101/0), hauscheck (60/0), score-ketten (216), rechenkerne `--pruefen` (11), gold-audit Staging und Prod | beide | – | – | alle RC 0 | Konsole |
| Alle 39 Sitemap-Seiten: kein seitlicher Überlauf | Prod | – | ✓ | 39/39 sauber | iframe-Lauf |
| Burger auf/zu, Überblick 12 Einträge, keiner verdeckt | Prod | – | ✓ | 34/34 Menüseiten sauber | iframe-Lauf |
| Fuß: info@ und support@ als Text, 2 Kopierknöpfe, „Rechtliches“, kein mailto im Fuß | Prod | – | ✓ | 34/34 | iframe-Lauf |
| Seiten ohne Menü/Fuß: Rechtstexte (agb, impressum, datenschutz) | Prod | – | ✓ | eigenes Layout der App, so gewollt | – |
| **prozesskarte.html, prozesskarte-detail.html** | Prod | – | ✓ | **Sackgasse**: kein Menü, kein Fuß, kein einziger Link (auch nicht zum Impressum). Stammt nicht von heute (landing-seo-7) | `grep -c '<nav\|<footer'` = 0 |
| Deal-Check 32609 ohne/kernsaniert | Prod | ✓ | – | ca. 5,83 bis 6,59 € / ca. 6,65 bis 7,51 €, gleich App | Abruf + UI |
| **Deal-Check 90402 (Nürnberg, Mietspiegel-Einzelwert)** | Prod | ✓ | – | zeigte „9,29 bis 9,29 €“ → **auf Staging behoben**: „9,29 €“ | 93a8ee062 |
| Deal-Check 90402 kernsaniert | Prod | ✓ | – | bleibt 9,29: beim Mietspiegel-Einzelwert (M8) wirken Modernisierungspunkte nicht. Gleich in der App. Fachlich offen | Abruf `mod_punkte=14` |
| Haus-Check: Kaufbox ortsabhängig | Prod | ✓ | – | 32609 „auf Basis amtlicher Kennzahlen“, 90402 „Vorläufiger Wert … kein Verkehrswert“ | landing-haus-check-nuernberg-ergebnis.jpg |
| **Haus-Check: Leistbarkeit mit Vorbelegung** | Prod | ✓ | – | Netto 5.200, EK 100.000, Grundstück 600 stehen als Werte im Feld. Ergebnis „Wohnkosten 43 % vom Netto“ ohne Eingabe. Bekannt (Idee 1), Entscheidung bei Marcel | ebd. |
| App: Deal-Score-Block Seitenleiste, Westerfeldstr. 146 | Staging (Prod gleicher Code) | ✓ | Schublade | vollständig (scrollHeight = clientHeight 164). Er zeigt **bewusst nur** Gesamt, Investment und Finanzierung (seit v4800). „Nur bis Finanzierung 84/100“ ist also der ganze Block | app-westerfeld146-score-schiene-1180.jpg |
| **App: Score nach erneutem Öffnen** | Staging | ✓ | ✓ | dasselbe Objekt zeigte 69/64 (erster Aufruf, 390) und danach 67/61 (Desktop). Beim Öffnen wird gespeichert („Gespeichert vor 6 s“). Ursache nicht untersucht | Messwerte |
| App: Reiter Miete, „i“ neben „Mietpreis recherchieren“ | Staging + Prod (v5650c) | ✓ | ✓ | weg, Nachbarn nur „einklappen“. Keine KI-Abfrage ausgelöst | Messung |
| App: Belege-Fenster › verwalten | Staging + Prod (v5650) | ✓ | ✓ | Einstellungen z 10011 über dem Fenster (10001), oben treffbar. Nach dem Schließen ist das Belege-Fenster wieder oben | app-verwalten-einstellungen-oben-390.jpg |
| App: Objekt-Cockpit Musterweg 7 | Staging | ✓ | – | zwei Karten mit Knopf, sauber. „Pilot-Analyse starten“ steht doppelt (oben und in der Karte) | app-musterweg7-cockpit-1180.jpg |
| App: Nutzung „ändern“ und Fenster | Staging | ✓ | ✓ | Fenster im DealPilot-Design, Esc schließt. **Kontrast des Textlinks war 2,59 → auf Staging behoben** (Textfarbe, goldene Unterstreichung) | app-nutzung-aendern-390.jpg, 73b08c921, b59d4b206 |
| Messkabine sonst (alt, nicht von heute) | Staging | ✓ | ✓ | Kontrast: `ki-lage-tag` 2,29, `oe-genau-k` 2,9, `sb-user-plan-pill` 1,99. Dazu 1 nicht erreichbar (`ds2_zustand_mod_info` von `label.dp-required` geklippt bei 390) | Messwerte-Panel |

## Behoben (nur Staging)
- `73b08c921`, `b59d4b206` (v5650e/f): `frontend/js/eigennutzer-app.js:84`, Textlink „ändern“ in Textfarbe mit goldener Unterstreichung. Buster in `frontend/index.html`.
- `93a8ee062` (quercheck-1): `frontend/landing/dp2-dealcheck.js:570`, bei Oberwert = Mittel eine Zahl statt „X bis X €“. Buster in `dealcheck-laden.js` und den 10 Landing-Seiten, die ihn laden.
  Auf Prod geht das erst mit dem Ideen-Stand oder per eigenem Cherry-pick, weil `dp2-dealcheck.js` auf staging die Ideen-Demo enthält.

## Offen für Marcel
1. prozesskarte.html ohne Menü und Fuß (Sackgasse, kein Impressum-Link).
2. Modernisierung wirkt beim Mietspiegel-Einzelwert (Nürnberg u. a.) nicht.
3. Haus-Check rechnet Leistbarkeit mit vorbelegtem Netto (Idee 1).
4. Score-Schwankung beim erneuten Öffnen eines Objekts (69 → 67).
5. Seitenleiste zeigt absichtlich nur zwei Score-Teile. Soll sie alle fünf zeigen?
