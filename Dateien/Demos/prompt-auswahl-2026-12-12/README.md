# Demo · Start › „Mit Claude oder ChatGPT prüfen“ (12.12.2026)

Nur Demo (Demo-first), kein App-Code angefasst. Öffnen: `index.html` im Browser.
Parameter: `?s=ja` / `?s=nein` (Verbindungsstatus), `?fenster=1..8` (Auswahlfenster offen), `?auf=1..8` (Frage aufgeklappt).
Bilder neu erzeugen: `sh render.sh` (eigener Headless-Chrome mit eigenem Profil, stört keine andere Sitzung).
Handy 390 px läuft über `handy-rahmen.html`, weil Headless-Chrome nie schmaler als 500 px rendert (gemessen: `innerWidth` 500 bei `--window-size=390,844`).

## Was sie zeigt

- Unter „Start“ eine Galerie mit 8 fertigen Fragen. Jede Karte: Titel, eine Zeile Nutzen, Frage zum Aufklappen, Knöpfe Claude / ChatGPT / Kopieren.
- Klick auf die Karte öffnet ein Auswahlfenster (In Claude öffnen, In ChatGPT öffnen, Kopieren). Schließen nur über × oder Esc, nicht per Klick daneben.
- Öffnen: `https://claude.ai/new?q=<encodeURIComponent(frage)>` bzw. `https://chatgpt.com/?q=<…>`, neuer Tab, der Nutzer schickt selbst ab.
- Statuszeile darüber in zwei Zuständen: verbunden (grün, je Assistent eine Pille) und nicht verbunden (rot, „Jetzt verbinden“ plus „So verbindest du DealPilot“ in 3 Schritten, Text aus `frontend/landing/claude-chatgpt.html` Z. 234 ff., Link auf die Landingseite).
- Interne Notiz (gelb gestrichelt, kein Kundentext): eingebettetes Claude-/ChatGPT-Fenster geht nicht, weil beide Seiten das Einrahmen sperren.

Bilder: `desktop-verbunden.png`, `desktop-nicht-verbunden.png`, `desktop-auswahl-offen.png`, `desktop-verbunden-lang.png` (1440 breit, Frage 1 aufgeklappt), `handy-verbunden.png`, `handy-nicht-verbunden.png`, `handy-auswahl-offen.png` (390×844).

## Welche Werkzeuge jede Frage braucht (geprüft im Code, Stand Staging-Zweig)

| # | Frage | Werkzeuge (Datei:Zeile der Definition unter `backend/src/services/`) |
|---|---|---|
| 1 | Objekt mit allen Unterlagen prüfen | `unterlagen_hochladen` mcp/dokumente.js:1220 · `einlesen_stand` mcp/dokumente.js:1230 · `akquise_expose` (mit `einlesen_vorgang`) mcp/akquise.js:856 · `quickcheck_auswertung` mcp/quickcheck.js:796 · `score_detail` mcp/visuell.js:681 · `einlesen_uebernehmen` mcp/dokumente.js:1236 (Objekt anlegen, nach Ja) · `mietspiegel` mcp/mietspiegel.js:505 · `mietpotenzial_objekt` mcp/mietpotenzial.js:306 · `potenzial_lesen` agentWerkzeuge.js:4365 · `marktbericht_preis` agentWerkzeuge.js:4697 → `marktbericht_abrufen` agentWerkzeuge.js:4725 (Ertragswert nach ImmoWertV, Stufe 3, kostet Kontingent) · `dokument_lesen` mcpWerkzeuge.js:735 (Risiken aus Unterlagen, nur mit Freigabe) · `bank_uebersicht` agentWerkzeuge.js:4340 |
| 2 | Wie steht mein Portfolio? | `portfolio_lesen` agentWerkzeuge.js:4493 · `objekte_rangliste` agentWerkzeuge.js:4534 · `portfolio_todos` agentWerkzeuge.js:4456 |
| 3 | Wo steckt Mietpotenzial im Bestand? | `mietpotenzial_portfolio` mcp/mietpotenzial.js:316 · `mietspiegel` mcp/mietspiegel.js:505 |
| 4 | Mieterhöhung für eine Wohnung vorbereiten | `objekte_liste` agentWerkzeuge.js:4328 · `mietspiegel` mcp/mietspiegel.js:505 · `mieterhoehung_berechnen` mcp/mieterhoehung.js:377 · `mieterhoehung_schreiben` mcp/mieterhoehungSchreiben.js:184 (schreibend, nach Ja) |
| 5 | Cashflow-Hebel im Portfolio | `cashflow_hebel_portfolio` agentWerkzeuge.js:4573 · `cashflow_hebel` agentWerkzeuge.js:4585 |
| 6 | Exposé in 2 Minuten grob einschätzen | `unterlagen_hochladen` mcp/dokumente.js:1220 · `expose_text_einlesen` mcp/dokumente.js:1249 · `akquise_expose` mcp/akquise.js:856 · `quickcheck_auswertung` mcp/quickcheck.js:796 |
| 7 | Steuer im laufenden Jahr | `objekte_liste` agentWerkzeuge.js:4328 · `steuer_je_jahr` mcpWerkzeuge.js:708 (Vorjahr bis nächstes Jahr) · `steuer_checkliste` mcpWerkzeuge.js:750 · `objekt_steuer` mcp/strategie.js:551 |
| 8 | Rangliste meiner Objekte | `objekte_rangliste` agentWerkzeuge.js:4534 · `objekte_vergleich` mcp/visuell.js:675 · `score_detail` mcp/visuell.js:681 |

Frage 1 verspricht bewusst KEINE Aufteilung: der Connector kann sie heute nicht anstoßen. Sie nennt nur „Wertreserven und den Ertragswert nach ImmoWertV“ und verlangt, dass der Preis vorher genannt und das Objekt erst nach Ja angelegt wird (der Marktbericht braucht ein Objekt, mcp/akquise.js:665).

## Offene Fragen an Marcel

1. **Platz:** eigene Kachelreihe auf „Start“ oder ein eigener Punkt in der Seitenleiste? Bei 8 Karten nimmt die Galerie auf „Start“ rund eine Bildschirmhöhe ein.
2. **Statuszeile:** Woher „verbunden“? Vorschlag: aus den OAuth-Zugängen unter Einstellungen › Konto („Mit Claude verbunden“). Getrennt nach Claude und ChatGPT zeigen, oder nur „verbunden“?
3. **Ohne Verbindung:** Knöpfe trotzdem aktiv lassen (die Frage läuft dann ins Leere, der Assistent kennt die Objekte nicht) oder Claude/ChatGPT erst nach Verbindung freigeben und nur „Kopieren“ anbieten?
4. **Frage 1:** Ziel „6 Prozent brutto“ fest im Text oder aus den Einstellungen des Nutzers (Zielrendite) einsetzen?
5. **Frage 4:** Platzhalter „[Adresse oder Objektnummer]“ stehen lassen, oder je Objekt eine Variante aus dem Objektmenü heraus („In Claude prüfen“ direkt am Objekt, Adresse schon eingesetzt)?
6. **Frage 7:** „in diesem Jahr“ oder die Jahreszahl einsetzen (2026)? `steuer_je_jahr` deckt Vorjahr bis nächstes Jahr.
7. **Vorschau-Funktion?** Soll die Galerie erst hinter `DpVorschau` (nur Testkonten) laufen, bis der Connector auf Prod für alle freigeschaltet ist?
8. **Whitelabel:** Bei Partner-Mandanten die Galerie zeigen? Der Connector trägt die Marke DealPilot, nicht die des Partners.
