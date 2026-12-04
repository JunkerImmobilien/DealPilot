# pilot-eins-1 · EIN Pilot als einzige Hilfe, mit Support und Feedback

Stand 06.12.2026, nur Staging (116.203.214.11, `git pull --ff-only`). Commits `2b654155f` (piloteins-1), `f2eeef302` (piloteins-1a).
**Nicht auf Prod**, Marcel nimmt erst ab.

Marcel 06.12.2026: „Unter ‚Mit Claude verbinden‘ … zweimal scrollen … Mit Klick auf Sicherheit wird es auf einmal groß … bitte hell …
Pilot-Hilfe und den Pilot, den man mit F1 ruft, kombinieren … das gesamte Hilfe-Modal rausnehmen.“ Zusatz: „Auch Feedback und Support
kannst du über die Pilot-Hilfe steuern … Support-Tickets wie immer ins Ticket-System.“

## 1 · Gemessen vorher: Einstiege und Wissensquellen

| Einstieg | Datei:Zeile | öffnete | Wissen |
|---|---|---|---|
| Pilot unten rechts (Figur) | `pilot-blase.js:124` `bauen()` | Co-Pilot-Chat (KI, `/ai/copilot`), Knöpfe „Feld erklären · F1“ und „Hilfe“ | KI |
| Fragezeichen oben im Kopf | `index.html:997` → `DealPilotBlase.fragezeichen` | dasselbe Fenster | KI |
| Aktionen › System › „Hilfe (Pilot)“ (Handy) | `index.html:875` → `DealPilotBlase.ausMenue` | dasselbe Fenster | KI |
| F1 / ? | `pilot-tower.js:474` | Tower, **dunkel** `#141210`, fliegende Figur | Tooltips (112) + Hilfe-Abschnitte + Atlas-Stationen + 9 Aktionen, KI optional |
| Hilfe-Fenster | `help.js:1594` `showHelp`, `:1616` `DealPilotHilfe.oeffne` | Modal mit 19 Themen / 199 Abschnitten, eigene Suche, eigene KI (`helpAskAI` → `/help/ask`) | HELP_TOPICS |
| Aufrufer der Hilfe | `ui.js:3087/3316` (Aktion help), `settings.js:281` (Reiter Hilfe), `startbereich.js:554` (Kachel), `sprung.js:128` (`?zu=hilfe`), `mcp-apps.js:266/280`, `pilot-blase.js:150/304/320`, `pilot-tower.js` (Knöpfe) | Hilfe-Fenster | |
| Feld-„?“ | `tooltip-engine.js:249` (Touch), am Rechner Hover-Popup `feld-hilfe.js:71` | kleines Popup | tooltip-content.js (112) |
| Claude-Pilot im Verbinden-Fenster | `mcp-apps.js:255/266`, `claude-pilot.js` | **dunkler** Chat mit eigenem Scrollbereich (`max-height:360px`) im scrollenden Fenster = zwei Scrollbalken | claude-pilot-wissen.js (73 Einträge, 11 Rubriken) |
| Feedback & Support | `feedback-modal.js:105` `showFeedback`; Aufrufer `ui.js:3088/3317`, Knopf im Hilfe-Fenster `help.js:1029`; Menüpunkt `index.html:892` ist seit v1914 ausgeblendet | Fenster mit Feedback (5 Sterne + 8 Kriterien) und Support (Kategorie, Text, bis 5 Bilder, Objekt-JSON, Diagnose) | |

Überschneidung: Tower und Hilfe-Fenster durchsuchten dieselben 199 Hilfe-Abschnitte mit zwei Suchen, das Hilfe-Thema „DealPilot für
Claude“ (8 Abschnitte) und der Claude-Pilot (73) beschrieben dasselbe zweimal, zwei KI-Wege (Co-Pilot und `/help/ask`).

**Support und Feedback heute (gemessen):** `POST /api/v1/feedback` (`backend/src/routes/feedback.js:147`): Mail an `SUPPORT_MAIL_TO`
(sonst support@dealpilot.immo) bzw. `FEEDBACK_MAIL_TO` (`:211-223`), Bestätigung an den Absender (`:228`), dann `support_tickets` +
`ticket_messages` + `ticket_attachments` (`supportService.js:8/167`) mit KI-Einstufung im Hintergrund (`supportEinstufung.js:144`,
Fehler-Backlog) bzw. `feedback_entries` (`supportService.js:26`). **Die Meldung an Marcel ist die Mail** (auf Staging gehen Ticket
und Feedback an support@, gemessen). Einen Telegram- oder Admin-Push gibt es nicht, die Tickets stehen im Admin unter Support
(`routes/admin.js`). Nichts Neues gebaut, der Weg bleibt.

## 2 · Nachher: EIN Pilot

**Wissensbasis, eine Quelle mit Erzeuger:** `tools/pilot-wissen.mjs` + `tools/pilot-tabelle.mjs` → `frontend/js/pilot-wissen.js`
(`window.DpPilotWissen`, 294 KB). Texte unverändert aus ihren Quellen:

| Quelle | vorher | nachher |
|---|---|---|
| help.js HELP_TOPICS | 19 Themen, 199 Abschnitte | 19 Rubriken, 199 Einträge (`h-<thema>-<n>`), Text Zeichen für Zeichen gleich |
| claude-pilot-wissen.js | 73 Einträge, 11 Rubriken | in Rubrik „DealPilot für Claude“: Gruppe „Einrichten und Grundlagen“ (8 Hilfe-Abschnitte) + 11 Gruppen (73 Einträge `c-…`) |
| tooltip-content.js | 112 Feld-Texte | Rubrik „Felder erklärt“, 11 Gruppen nach Reiter (`f-<tip-id>`) |
| pilot-tower.js AKTIONEN | 9 | 10 Schnellzugriffe (+ Handbuch, Videothek) |
| **gesamt** | | **384 Einträge in 20 Rubriken** + Atlas-Stationen zur Laufzeit |

Je Hilfe-Thema hält die Tabelle den Ablauf im Prozess-Atlas, Videos der Videothek (`videos.json`, geprüft) und ein Ziel in der App.

**Komponente** `frontend/js/pilot-eins.js` (`DpPilot`, neu): hell (Weiß, Creme `#FBF6E9`, Gold nur `var(--wl-…)`/`color-mix`).
Oben Suchfeld (ohne KI, kostenlos, Verfahren aus claude-pilot.js, `suche()` Z. 114), darunter Schnellzugriffe (Prozess-Atlas öffnen,
Problem melden, Feedback geben, App-Tour, Videothek), dann die Rubriken als kompakte Zwei-Spalten-Liste. Eine Rubrik mit Gruppen zeigt
diese als Akkordeon, je Gruppe höchstens **6 Fragen** und „Weitere anzeigen (n)“, **immer nur eine Antwort offen**. Antworten mit
Absprüngen: „Im Prozess-Atlas zeigen: <Station>“ (Station zur Laufzeit aus `DealPilotAtlas.stationen()`), „In der App öffnen“,
„Zeig mir das Feld“, „Video ansehen“, „Frag den Co-Pilot (KI)“ (schwarz abgesetzt, Frage wird vorbelegt, gesendet erst mit Senden,
zählt aufs Tageslimit). Kein eigener Scrollbereich.

**Gehäuse** `pilot-blase.js`: Kopf mit zwei Reitern **Hilfe** | **Co-Pilot · KI** (Z. 150), statt „Feld erklären“ und „Hilfe“.
`DealPilotBlase.hilfe(opts)` Z. 282, `ki(q)` Z. 288. Figur, Kopf-Fragezeichen und Menü öffnen den zuletzt gewählten Reiter (zuerst
Hilfe), `auf()` ohne Angabe bleibt Co-Pilot (vivi-copilot.js, messe-drehbuch.js). EIN Scrollbereich `#dp-blase-wissen`, Höhe
`min(640px, 100vh - 120px)`, am Handy Blatt von unten (Z. 120, `html body` schlägt `#dp-blase.ohne-fab`, Fehler aus der eigenen
Messung, behoben in 1a).

**Weiche** `DpPilot.oeffnen()` (`pilot-eins.js:500`): offen nur angemeldet und ohne Schalter `dp_alte_hilfe`.
| alter Aufruf | jetzt | Stelle |
|---|---|---|
| `showHelp()` (alle 8 Aufrufer) | Pilot, Rubrik Einstieg | `help.js:1611` über `_imPiloten` Z. 1599 |
| `DealPilotHilfe.oeffne(id, h)` (mcp-apps, sprung `?zu=hilfe`, startbereich, pilot-tower) | Pilot, genau dieser Abschnitt offen (Aliase einstieg/steuer/faq_mehr) | `help.js:1640` |
| F1 / ? | Pilot mit Feldkarte (Feld markiert, „Zeig mir das Feld“) bzw. direkt dem Feld-Eintrag | `pilot-eins.js:541` am `window` in der Einfangphase, vor dem Tower |
| F1 im Quick-Check- und Marktbericht-iframe | Brücke `DealPilotPilot.rufen` umgelenkt | `pilot-eins.js` `brueckeAnschliessen` |
| Feld-„?“ (Touch) | Pilot, Rubrik „Felder erklärt“, dieser Eintrag offen | `tooltip-engine.js:259` |
| Feld-Hover (Rechner) | Popup bleibt, mit Zeile „F1 · mehr im Piloten“ | `feld-hilfe.js:82` |
| `showFeedback()` (Aktionen, Handy-Blatt) | Pilot mit Ablauf Feedback | `feedback-modal.js:112` |

`pilot-tower.js` ist **unverändert**: er ist die Brücke in `quickcheck-app.html` und `marktbericht-app/index.html` (gleicher Buster
auf drei Ebenen, Quick-Check-Fenster mit eigenem Buster in qc-bridge.js, „Nicht anfassen“). Sein Tower erscheint nur noch mit dem
Schalter.

**Support und Feedback im Piloten:** „Problem melden“ und „Feedback geben“ öffnen DASSELBE Formular (`showFeedback({host, typ,
text, onClose})`), eingebettet ohne Overlay (`_fbEinbettCss` Z. 360), gleiche Felder, 5 Sterne + 8 Kriterien, Kategorien, bis 5
Bilder, Objekt-JSON, Diagnose, gleicher Versand. Findet die Suche nichts oder klingt die Eingabe nach Problem („funktioniert nicht“,
„Fehler“, `klingtNachProblem` Z. 148): „Daraus ein Support-Ticket machen?“, das Formular steht dann auf Support mit der Frage
vorbelegt, gesendet wird erst mit „Anfrage senden“. Nebenbei: das Feedback-Fenster schloss per Klick daneben, das ist raus.

**Fenster „Mit Claude verbinden“** (`mcp-apps.js:233`): **eingebettet, nicht als Knopf.** Begründung: mit `nurRubrik:'claude'`,
zugeklappten Gruppen, höchstens 6 Fragen und einer offenen Antwort bleibt der Pilot kurz, und weil er keinen eigenen Scrollbereich
hat, scrollt nur der Rumpf des Fensters. Ein Knopf hätte das Fenster geschlossen und den Nutzer aus den Schritten gerissen. Die Suche
dort sucht nur in Claude. `claude-pilot.js` und `claude-pilot-wissen.js` werden nicht mehr geladen.

## 3 · Gemessen im Browser (Staging, eigener Tab, App im 1280- bzw. 390-px-Rahmen, nichts gespeichert, Tab geschlossen)

- 1280, Pilot über die Figur: Fenster 421 × 627, Reiter Hilfe, 20 Rubriken, Hintergrund rgb(255,255,255), **ein** Scrollbereich
  `dp-blase-wissen`.
- Rubrik Claude › Sicherheit: 12 Gruppen zugeklappt, Sicherheit offen mit 6 von 7 Fragen + „Weitere anzeigen (1)“, eine Antwort.
- Suche „Der PDF-Export funktioniert nicht“: Ticket-Angebot oben, Treffer darunter. Klick: Formular im Piloten (`position:static`),
  Support aktiv, Text vorbelegt, „Anfrage senden“, ein Scrollbereich. Nicht gesendet.
- `sbActionsAction('feedback')`: Pilot mit Feedback, 5 Sterne, 8 Kriterien. `showHelp()`: kein altes Fenster, Pilot auf „Einstieg,
  Abläufe & Pilot“. `DealPilotHilfe.oeffne('faq','Wie rufe ich den Piloten?')`: genau diese Antwort offen.
- Feld-„?“ `tab1.vermietungsstand`: Pilot, „Felder erklärt“, Eintrag offen, kein altes Popup. F1 im Feld Straße: Pilot mit Feldkarte,
  Feld markiert, Tower **nicht** offen.
- Absprung Atlas aus Steuer: „Im Prozess-Atlas zeigen: Anlage V und Steuer der Gesellschaft“ → Blase zu, Atlas „Das Steuerjahr“,
  Station 4 von 4.
- Verbinden-Fenster 1280: Karte 680 × 768, Sicherheit offen, **ein** Scrollbalken (`dpcv-body`), vorher zwei.
- 390: Blatt von unten (left 0, right 0, bottom 0, 390 breit), ein Scrollbereich, Eingabe 16 px, kein Überlauf der Seite (Chips sind
  eine wischbare Zeile). Verbinden-Fenster 374 × 764, ein Scrollbalken, nichts ragt über den Rand.

Bilder (nicht committet): `1280-pilot-start-hell.png`, `1280-rubrik-claude-sicherheit.png`, `1280-problem-melden-vorbelegt.png`,
`1280-f1-feld-strasse.png`, `1280-absprung-atlas-station.png`, `1280-verbinden-rubrik-sicherheit-ein-scrollbalken.png`,
`390-blatt-rubrik-claude-sicherheit.png`, `390-verbinden-sicherheit-ein-scrollbalken.png`.

## 4 · Prüfer

- `tools/pilot-pruefen.mjs` (neu, erweitert claude-pilot-pruefen): **sauber 67 Punkte.** A kein Hilfe-Thema verloren (vorher 19 / 199,
  nachher 199 Einträge, Text gleich, jede Zeile in einer Rubrik), 112 Felder, 73 Claude, alle 111 Werkzeuge und 9 Abläufe abgedeckt.
  B 322 eigene Texte ohne „–“, „;“, Sie, Quellennamen. Hinweis: 58 übernommene Hilfe- und Feldtexte enthalten „–“ oder „;“, bewusst
  unverändert (Auftrag „nicht kürzen“). C 30 typische Fragen richtig (u. a. DSCR, LTV, Steuerzeitraum, 15-%-Grenze, Grenzsteuersatz,
  Kontingent, Prozess-Atlas, App-Tour, Claude verbinden, Mieter, Löschen), 2 fremde finden nichts, 24 Claude-Fragen im Verbinden-Fenster,
  Ticket-Angebot, keine KI im Piloten. D jeder alte Weg landet im Piloten (help.js und feedback-modal.js echt in einer vm), Aufrufstellen
  gezählt (showHelp 8 Dateien, DealPilotHilfe.oeffne 4, showFeedback 3), `helpAskAI`/`helpKiOben` nur noch im alten Fenster.
  E Gegenprobe 5/5 rot.
- `tools/pilot-feedback-pruefen.mjs --live` (neu, nur Staging, im Container gegen die echte Route und DB): **sauber 13 Punkte.**
  Testkonto `@pilot-pruefer.dealpilot.test` mit echtem Token. Problem melden → `support_tickets` (am Konto), `ticket_messages`,
  `ticket_attachments` (Bild), Einstufung angestoßen, Mail an support@ mit Bild ausgelöst (abgefangen, nicht versendet), Bestätigung.
  Feedback → `feedback_entries` mit Wertung 4 und allen 8 Kriterien, kein Ticket, Mail ausgelöst. Danach alles abgeräumt (0 Reste).
- `claude-pilot-pruefen.mjs`: sauber 51 (Teil D auf den neuen Piloten umgestellt). `vorschau-pruefen`: SAUBER, 9 Funktionen,
  Gegenprobe 19/19. `prozess-atlas-pruefen`: die 2 Altfehler (deal/d3, zielbild/z6). `buster-ebenen-pruefen`: SAUBER.
  `gold-audit.py /opt/dealpilot/frontend` auf Staging: RC 1 nur wegen `js/calc.js 5 → 6` (nicht aus diesem Paket),
  `help.js` und `feedback-modal.js` liegen unter der Basislinie, die neuen Dateien haben keine Fundstelle.

## 5 · Nach der Abnahme entfernbar

- `help.js`: `_buildHelpModal`, `_renderTopic`, `_atlasBannerHtml`, `_handbuchBannerHtml`, `_kpiViz*`, Suche (`_onSearch`, `_norm`,
  `_SYN`, `_woerter`), KI (`helpAskAI`, `helpKiOben`, `_callHelpAI`, `_localFallback`), `hideHelp` und der Schalter `_imPiloten`.
  **HELP_TOPICS und `DealPilotHilfe.alleThemen/themen` bleiben** (Quelle für tools/pilot-wissen.mjs und den Backend-Spiegel
  tools/frontend-konstanten.mjs), ebenso `helpStartTour`.
- `modal-handy.js` Eintrag `help-modal`, CSS `.help-modal*`/`.help-sidebar*` in style.css.
- Backend-Route `/help/ask`, wenn sonst niemand sie nutzt (vorher prüfen).
- `claude-pilot.js` (nicht mehr geladen). `claude-pilot-wissen.js` bleibt als Zwischenstufe des Erzeugers.
- `pilot-tower.js`: Tower-Oberfläche, Figur `#dp-pilot`, Einstellungen „Ort“. Bleiben muss die Brücke oben (iframes) und `fliegeNach`
  (vom Piloten für App-Sprünge genutzt). Dann auch den Text in `einstellungenHtml` anpassen (nennt noch „Feld erklären“ und „Hilfe“),
  heute bewusst nicht angefasst wegen der drei Buster-Ebenen.
- Der Schalter `dp_alte_hilfe` / `?altehilfe` in `pilot-eins.js` `alteHilfe()`.

## 6 · Offen / Entscheidungen für Marcel

- Am Rechner gibt es kein sichtbares Feld-„?“ (die Knöpfe sind seit v1858 zugunsten der Hover-Hilfe ausgeblendet, nur Touch zeigt sie).
  Dort führt F1 bzw. die neue Zeile „F1 · mehr im Piloten“ im Hover-Fenster in den Piloten.
- Das eingebettete Formular übernimmt die Abschnittsnummern und Einzüge des großen Fensters, wirkt im schmalen Piloten etwas luftig.
- Die Videothek-Links gehen auf dealpilot.immo (wie die Startseite), auch bei Whitelabel-Mandanten.
- Am Handy sind die Reiter im Kopf 44 px hoch (App-Regel für Tippziele).
