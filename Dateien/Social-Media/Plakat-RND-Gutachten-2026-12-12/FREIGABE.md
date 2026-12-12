# Freigabe · 12.12.2026 · Plakat Restnutzungsdauer-Gutachten mit gutachten.org

Prüfskript: 0 ROT, 74 GELB (paket.md 48, der Rest aus dieser FREIGABE.md selbst, interne Notiz ohne kunde-Blöcke). Alle GELB von zwei Mustern, begründet unten.
Kosten: keine. Kein Higgsfield-Credit verbraucht, das Hausfoto ist eine vorhandene KI-Probe aus Werbung v5 (nur gelesen und kopiert).
Partner: Partnervertrag mit gutachten.org vorhanden (Marcel 12.12.2026). gutachten.org nur noch unten in der Logozeile (Band grün-weiß, unverändert aus `quelle/partner-offiziell/`, „in Zusammenarbeit mit“).
Änderung 12.12. (Marcel): oben auf dem Foto steht jetzt das DealPilot-Rahmenlogo als Absender, die gutachten.org-Wabe ist raus. Schritte 01 02 03 größer gesetzt (A3 26/20 px statt 22/17, Feed 23/18 statt 20/16, Story 24/19 statt 21/17). Alle Formate neu gerendert, auch in 50 % angesehen.

| Nr | Plattform | Format | Datei | Überschrift | Marcel |
|----|-----------|--------|-------|-------------|--------|
| 1 | Instagram Feed | 1080×1350 | 01-rnd-gutachten-feed.png | „Dein Restnutzungsdauer-Gutachten. Direkt aus DealPilot.“ | [ ] ja  [ ] ändern: |
| 2 | Instagram Story | 1080×1920 | 03-rnd-gutachten-story.png | dieselbe | [ ] ja  [ ] ändern: |
| 3 | TikTok (Fotobeitrag) | 1080×1920 | 03-rnd-gutachten-story.png | dieselbe | [ ] ja  [ ] ändern: |
| 4 | YouTube (Community-Beitrag, Shorts nimmt kein Standbild) | 1080×1920 | 03-rnd-gutachten-story.png | dieselbe | [ ] ja  [ ] ändern: |
| 5 | LinkedIn Marcel (Profil) | 1200×627 | 02-rnd-gutachten-linkedin.png | dieselbe | [ ] ja  [ ] ändern: |
| 6 | LinkedIn Unternehmensseite DealPilot | teilt Nr. 5 | 02-rnd-gutachten-linkedin.png | dieselbe | [ ] ja  [ ] ändern: |
| 7 | Facebook Seite | 1080×1350 | 01-rnd-gutachten-feed.png | dieselbe | [ ] ja  [ ] ändern: |
| 8 | Plakat A3 hoch, Druck | 303×426 mm (A3 plus 3 mm Beschnitt), PDF | 04-rnd-gutachten-plakat-a3.pdf (Vorschau 04-…-vorschau.png) | dieselbe | [ ] ja  [ ] ändern: |

Captions je Plattform, Alt-Texte, Links mit UTM (`utm_campaign=rnd-gutachten`): `paket.md`.
Quelle zum Neurendern: `quelle/plakat.html` (`?f=a3|feed|story|li`), `sh quelle/render.sh`.

## Was im Bild steht und woher es kommt

- Rabatt: „Mit dem Code DEALPILOT5 sparst du 5 % auf das Gutachten.“ Kleingedruckt: auf das Honorar einschließlich Zubuchungen, nicht mit dem Mengenrabatt kombinierbar (der höhere gilt). So rechnet es `gutachtenPreise.js` / `gutachtenAuftrag.js preisBerechnen()`. Keine Preise im Bild.
- Ablauf in drei Schritten, so wie die App ihn heute hat: kostenlose Ersteinschätzung im Reiter Steuer (Ergebnis in Sekunden), Gutachten beauftragen mit vorbelegten Objektdaten, Stand in der App.
- App-Bild: echtes Fenster „Restnutzungsdauer-Gutachten beauftragen“, Staging, Admin-Demokonto, Objekt „Musterweg 98“ (Musteranschrift), aufgenommen mit `tools/gutachten-strecke-browser.mjs` (eigener Headless-Chrome, alle schreibenden Aufrufe abgewiesen, nichts gespeichert, nichts an den Partner gesendet). Der Bestellschritt mit Preis und Rechnungsangaben ist bewusst NICHT im Bild.
- Pflichtsätze im Bild und in jeder Caption: „Die Ersteinschätzung ist kein Gutachten.“ „Allgemeine Information, keine Steuerberatung.“ „Bild KI-erzeugt.“

## GELB begründet

- „Wort Gutachten“ (alle Zeilen): Hier ist ein echtes Gutachten gemeint, erstellt von gutachten.org, nicht eine Bewertung durch DealPilot. Die Abgrenzung steht im Bild („Die Ersteinschätzung ist kein Gutachten“, „Das Gutachten erstellt gutachten.org“).
- „Steuerthema, Satz vorhanden?“: Das Skript prüft je Zeile. Der Satz steht in jedem Bild und jeder Caption. Ohne ihn sind nur die Titelzeilen (TikTok, Shorts) und die Alt-Texte, die gehören zum selben Beitrag.

## KI-Kennzeichnung

Das Hausfoto ist KI-erzeugt (fotorealistisch, kein echtes Gebäude, keine Anschrift, keine Menschen). Beim Hochladen in jeder Plattform als KI-Inhalt markieren. „Bild KI-erzeugt“ steht im Bild und im Text.

## Braucht deine Entscheidung, bevor etwas rausgeht

1. **Die Funktion ist auf Prod noch Vorschau.** `gutachten_org` steht in `backend/src/services/vorschau-funktionen.json` nur für Admin und die Vorschau-Liste frei. Solange das so ist, sieht ein Kunde, der dem Plakat folgt, im Reiter Steuer keine Knöpfe. Erst „für alle“ freischalten (Admin › System › Vorschau bzw. Eintrag entfernen), dann posten. Ob du den Schalter schon gesetzt hast, konnte ich nicht prüfen (lesender Blick auf Prod wurde mir nicht erlaubt).
2. **Widerrufsbelehrung im Bestellschritt ist noch Platzhalter** (wissen/2026-12-11.md, v7450). Vor einer Werbung für das Beauftragen sollte der Text stehen.
3. **Beauftragung auf Prod scharf?** Schalter `GUTACHTEN_BEAUFTRAGUNG_AKTIV` auf Prod bitte bestätigen, sonst wird ein Auftrag nur als Entwurf angelegt.
4. **Zielseite:** `restnutzungsdauer-berechnen.html` erklärt die Restnutzungsdauer, nennt aber weder gutachten.org noch den Code. Passt das, oder soll ein Abschnitt dazu? Außerdem beschreibt `leistungsumfang.html` (Abschnitt Restnutzungsdauer) noch den alten Weg „DealPilot schickt nichts selbst an Dritte … über dein eigenes Mailprogramm“, das widerspricht dem Plakat.
5. **LinkedIn in Ich-Form:** Der Text ist ein Vorschlag in deinem Namen, ohne erfundenes Erlebnis. Bitte Wortlaut bestätigen oder ändern.
6. **gutachten.org markieren?** Handle des Partners auf Instagram und LinkedIn habe ich nicht eingesetzt. Wenn du ihn markieren willst, nenn mir die Konten.
7. Druck: PDF in RGB, Schrift als Vektor, Bilder eingebettet. Für die Druckerei ggf. nach CMYK wandeln lassen. Das App-Bild liegt mit rund 380 dpi, das Hausfoto mit rund 200 dpi im Druck.

## Wo soll veröffentlicht werden?

Vorschlag: alle. Ohne deine Antwort wird nirgends hochgeladen.

- [ ] Instagram Feed (@dealpilot.immo)
- [ ] Instagram Story (@dealpilot.immo)
- [ ] TikTok (@dealpilot.immo)
- [ ] YouTube (Community-Beitrag)
- [ ] LinkedIn Marcel (Profil)
- [ ] LinkedIn Unternehmensseite DealPilot
- [ ] Facebook Seite
- [ ] Plakat drucken
