# Demo · Ersteinrichtung mit Claude oder ChatGPT (12.12.2026)

Nur Demo (Demo-first), kein App-Code angefasst, nichts committet.
Marcel 12.12.2026: *„und für die promts für den mcp wäre eine ersteinrichtung in dealpilot auch gut. direkt wenn man sich angemeldet hat kommt ja ein modal wo man sachen eingibt. vlt dort auch direkt schon fragen einrichtung über MCP oder so und dann die einrichtung und den absprung und dann wird man halt durchgeführt“*

Öffnen: `index.html`. Zustände `?z=auswahl | verbinden | verbunden | zurueck | leer`, dazu `&ki=claude | chatgpt`. Unten links eine Demo-Leiste zum Umschalten (mit `&bild=1` ausgeblendet).
Bilder neu: `sh render.sh` (eigener Headless-Chrome mit eigenem Profil, kein Chrome der anderen Sitzung). Handy 390 px über `handy-rahmen.html` (Headless-Chrome rendert nie unter 500 px).

| Zustand | Desktop 1440×900 | Handy 390×844 |
|---|---|---|
| 1 Auswahl „Wie willst du einrichten?“ | `desktop-1-auswahl.png` | `handy-1-auswahl.png` |
| 2 Verbinden, nicht verbunden (Claude) | `desktop-2-verbinden-claude.png` | `handy-2-verbinden.png` |
| 2b Verbinden, Reiter ChatGPT (mit Tarifhinweis) | `desktop-2b-verbinden-chatgpt.png` | |
| 3 Verbunden und Absprung | `desktop-3-verbunden-absprung.png` | `handy-3-verbunden-absprung.png` |
| 4 Zurück mit Stand | `desktop-4-zurueck-stand.png` | `handy-4-zurueck-stand.png` |
| 5 Zurück, noch nichts angekommen | `desktop-5-noch-nichts.png` | |

Look und Maße des Fensters sind aus `onboarding.js _stil()` übernommen (Kasten 760 px, Creme, Runway-Kopf, Punkte, Schließen-Knopf 32/44 px, unter 900 px Vollbild). Schließen nur über × oder Esc.

## 1. Das echte Einrichtungsfenster heute

`frontend/js/onboarding.js` (v1740 ff., geladen in `frontend/index.html:4365`, Buster `v4810`). Daneben gibt es noch `js/erststart.js` (Karte „Du bist neu hier“, v1638, `index.html:4927`), die ist nicht das Modal.

- **Wann es kommt:** `_vielleichtZeigen()` Z. 1724, nach dem Laden und nach der Anmeldung über `pruefen()` Z. 1761 (gerufen aus `js/auth.js:498`). Bedingung `_faellig()` Z. 1715: nicht `istFertig()` (Z. 236, Merker `dp_onboarding_done_v1:<userId>`), kein Anmeldefenster offen, angemeldet. Wartet bis zu 6 s auf den Konto-Abgleich `DpKontoStammdaten` (der Server-Merker `onboarding_fertig` gewinnt, `konto-stammdaten.js:114–135`). `?setup=1` bzw. `?setup=neu` erzwingt es.
- **Schritte** (`SCHRITTE` Z. 892–900), jeder schreibt in vorhandene Speicher:

| # | Titel | Baut | Speichert in |
|---|---|---|---|
| 1 | Wie soll DealPilot aussehen? | `s1()` Z. 398 | `DealPilotLayout` / Kartenvariante (nur Gerät) |
| 2 | Deine Daten | `s2()` Z. 427 | `Settings.save()` (Name, Firma, Anschrift, Telefon, E-Mail; PLZ → Bundesland) |
| 3 | Dein Anlegerprofil, womit sollen wir rechnen? | `s3()` Z. 483 | `DealPilotInvestmentProfile` (Set Ausgewogen/Vorsichtig/Renditeorientiert oder Felder) |
| 4 | Steuer | `s4()` Z. 619 | Investmentprofil (Veranlagung, Kirchensteuer, Grenzsteuersatz) |
| 5 | Wie soll DealPilot bewerten? | `s5()` Z. 678 | Bewertungsprofil Deal Score, Lage-Klassen |
| 6 | Wie tief möchtest du einsteigen? | `sDetailgrad()` Z. 872 | `dp_detailgrad_zuletzt` (am Konto seit v6550) |
| 7 | Möchtest du Hilfe beim Start? | `s6()` Z. 809 | Pilot, Rundgang ja/nein |

- Aufbau `zeige()` Z. 980, Abschluss `_abschliessen()` Z. 1440 (Merker setzen, Rundgang oder leeres Objekt), Schließen = „später weiter“ (`_schliessen()` Z. 1434, merkt den Schritt).

## 2. Was der Connector für die Einrichtung schon kann (geprüft)

`backend/src/services/mcp/einrichtung.js` (v6550, Staging, Backlog-Punkt „v6550 Einrichtung komplett über den Connector“ = `BACKLOG.md:166`, FERTIG 08.12., nicht Prod):

- **`einrichtung_gefuehrt`** (Definition Z. 840, Funktion Z. 406, Stufe *lesen*): gleiche Schritte wie das Fenster (`SCHRITTE` Z. 136–152): Aussehen *(nur App, Link)*, Deine Daten (Name, Firma, Rolle, Anschrift, Telefon, E-Mail, Webseite, PLZ Wohnort), Anlegerprofil (Karten dp/vor/ren oder eigen mit Zins, Zinsbindung, Zinsstufe, Tilgung, EK, LTV, Mietausfall, Mindest-DSCR), Steuer, Bewertung, Detailgrad (mit Partner-Deckel), Hilfe *(nur App, Link)*, Verbindungen *(nur Stand und Link)*. Gibt je Schritt Karten bzw. Fragen mit Einheit und erlaubten Werten. Der Assistent muss **alle bisherigen Antworten** jedes Mal mitschicken, `ueberspringen` für ausgelassene Schritte. Schreibt nie.
- Sind alle Schritte durch, setzt es `abschliessen` (Z. 426) und holt die **eine Rückfrage** von `einrichtung_speichern` mit alt und neu, inklusive Zeile „Einrichtungsfenster der App: kommt beim nächsten Öffnen → erledigt“ (Z. 352–355).
- **`einrichtung_speichern`** (Definition Z. 853, Funktion Z. 508, Stufe *schreiben*, Tor mit Einmal-Token `bestaetigung.js:187`): schreibt `user_settings.browser_vorgaben` (Investmentprofil, `dp_std_set`, Preset, Detailgrad, Marke `mcp_gesetzt` mit Zeit je Schlüssel) und `user_settings.stammdaten` (Felder, `onboarding_fertig`), `schreiben()` Z. 362.
- **`dealpilot_start`** (Z. 531): drei Wege, Weg 1 „DealPilot einrichten“ → `einrichtung_gefuehrt`. Prompt `dealpilot_starten` in `services/mcp/prompts.js:88` (nur im MCP-Prompt-Menü des Clients, nicht per Link aufrufbar).

**Fenster gegen Connector:** inhaltlich deckungsgleich bis auf Aussehen und Rundgang (gehören zum Gerät, bleiben in der App) sowie Logo, Steuernummer, USt-ID (nur App). Der Connector kann zusätzlich Rolle und Webseite und erklärt jeden Wert im Gespräch. Das Fenster kann dafür die Lage-Klassen in Schritt 5 und den Grenzsteuersatz aus dem zvE schätzen.

## 3. Der neue Ablauf

1. **Auswahl** (neuer Schritt 0 „Weg“ vor „Aussehen“): Kacheln „Hier in DealPilot“ (bisher, weiter mit Schritt 1) und „Mit Claude oder ChatGPT“ (neu, Hinweis „ab Paket Investor“). Ohne Plan-Merkmal `mcp_lesen` wäre die Kachel gesperrt mit Satz statt Preis.
2. **Verbinden:** Reiter Claude / ChatGPT, je drei Schritte (Texte aus `frontend/landing/claude-chatgpt.html` Z. ~234 und `js/mcp-apps.js:264 ff.`), Adresse mit Kopieren, Link auf `claude-chatgpt.html`. Status rot „Noch nicht verbunden“ mit „Ich bin verbunden, prüfen“. Weiter erst nach Prüfung. Reiter ChatGPT mit Tarifhinweis.
3. **Verbunden und Absprung:** grüner Status (Anbieter, seit wann), Karte „Einrichtung in Claude starten“ mit der Bitte zum Lesen, Knopf öffnet `https://claude.ai/new?q=…` bzw. `https://chatgpt.com/?q=…` im neuen Tab (gleiches Muster wie `prompt-auswahl-2026-12-12`), Kopieren. Das Fenster bleibt offen. Nebenweg „Doch hier einrichten“.
4. **Zurück mit Stand:** „Fertig eingerichtet? Stand prüfen“ liest den Stand am Konto und zeigt je Schritt den Wert mit Herkunft „aus Claude · Uhrzeit“. Darunter die zwei Gerätesachen, die der Connector bewusst nicht setzt: Aussehen (drei Kacheln) und Rundgang ja/nein. Dann „Zur Startseite“ mit Vorschau auf die Fragen-Galerie (`Dateien/Demos/prompt-auswahl-2026-12-12`).
5. **Noch nichts angekommen:** gelber Hinweis, dass erst das Ja im Chat speichert, Zeilen „noch offen“, Wege zurück zum Chat oder „Hier einrichten“ (was der Connector schon gespeichert hat, ist dann vorbelegt).

## 4. Der Einrichtungs-Prompt (so im Demo-Knopf, 1.689 Zeichen als URL)

```
Richte bitte mein DealPilot ein. Ich habe mich gerade neu angemeldet.

So gehst du vor:
1. Ruf das DealPilot-Werkzeug einrichtung_gefuehrt ohne Antworten auf und zeig mir kurz, welche Schritte es gibt und was schon steht.
2. Stell mir immer nur den aktuellen Schritt, mit den Karten bzw. Fragen, Einheiten und erlaubten Werten, die das Werkzeug liefert. Erklär kurz, wofür der Wert gut ist. Schätz nichts und nimm keinen Wert an.
3. Nach jeder Antwort rufst du einrichtung_gefuehrt wieder auf, immer mit ALLEN meinen bisherigen Antworten. Sage ich „weiß ich nicht“ oder „später“, kommt der Schritt in ueberspringen.
4. Sind alle Schritte durch, zeig mir die Zusammenfassung mit alt und neu und frag mich, ob du speichern sollst. Erst nach meinem ausdrücklichen Ja sendest du genau den naechster_aufruf.
5. Aussehen, Rundgang, Logo, Steuernummer und alle Zugangsdaten mache ich in der App. Nenn mir dafür nur den Link, frag nie nach Passwörtern.
6. Zum Schluss sag mir, dass ich zurück in DealPilot auf „Stand prüfen“ klicken soll.

Findest du kein Werkzeug einrichtung_gefuehrt, sag mir, dass DealPilot in diesem Chat nicht verbunden ist, und hör dort auf.
```

Jeder Satz folgt dem echten Verhalten: `hinweis` von `einrichtung_gefuehrt` (Z. 501–505: „mit ALLEN bisherigen antworten … ueberspringen … Nie selbst einen Wert annehmen … Erst nach dem Ja genau naechster_aufruf senden“), Rückfrage mit alt und neu aus `einrichtung_speichern` (Z. 518–521), Aussehen/Rundgang/Logo nur in der App (Z. 505), Server-Regel „frag nie nach Tokens oder Passwörtern“.

## 5. Was technisch fehlt (für die echte Version)

1. **Verbindungsstatus:** vorhanden ist `GET /api/v1/mcp-zugaenge` (`routes/mcpZugaenge.js:124`, `services/mcpZugang.js:256`): Liste der nicht getrennten Zugänge mit `client_name`, `created_at`, `zuletzt_at`, `aufrufe`. Anbieter Claude/ChatGPT/Alexa leitet `mcp-apps.js:22 anbieterVon()` aus dem Namen ab. Das reicht für „verbunden mit Claude seit …“. **Ein anderer Agent baut für v7590 (Prompt-Galerie) eine Statusabfrage: dieselbe nehmen, nicht zweimal bauen.** Für „hat schon einmal gerufen“ taugt `aufrufe > 0`.
2. **Stand nach der Rückkehr:** lesbar über `GET /api/v1/user-settings/browser_vorgaben` (Schlüssel `dp_std_set`, `dp_dealscore2_preset`, `dp_detailgrad_zuletzt`, `dp_investment_profile`, Zeiten in `mcp_gesetzt` und `stand`) und `/user-settings/stammdaten` (`settings`, `onboarding_fertig`, `mcp_angelegt`). Auslösen beim Zurückkehren in den Tab (`visibilitychange`), kein Takt.
   Lücke: `mcp_gesetzt` führt nur die Schlüssel (Anlegerprofil, Preset, Detailgrad), nicht die Einzelwerte im Investmentprofil (Steuer, Zins). Für „aus Claude · Uhrzeit“ je Zeile reicht der gemeinsame `stand` des Blobs, oder `schreiben()` merkt auch die Investmentprofil-Felder in `mcp_gesetzt`.
3. **Werte in den Browser holen ohne Neuladen:** `DpVorgabenSync.start()` (`vorgaben-sync.js:169`) läuft je Konto nur einmal (`aktiv`). Es fehlt ein `nachziehen()`, das den Blob neu holt und `zusammenfuehren` anwendet, ebenso in `DpKontoStammdaten`. Sonst sagt der Connector-Hinweis „DealPilot einmal neu laden“, und das Fenster müsste die Seite neu laden.
4. **onboarding.js:** Schritt 0 „Weg“ vor `s1`, eigener Zweig mit drei Ansichten statt der sieben Schritte. `_abschliessen()` muss im KI-Zweig Aussehen und Rundgang aus Ansicht 4 nehmen. Der Merker `onboarding_fertig` vom Server darf das offene Fenster nicht schließen (heute wertet `_faellig()` ihn nur beim Öffnen aus, passt).
5. **Rechte:** `einrichtung_gefuehrt` braucht `mcp_lesen`, `einrichtung_speichern` braucht `mcp_schreiben` (`services/mcpRechte.js:20–45`). Beides haben laut `migrations/146_mcp_ab_investor.sql` nur `investor`, `pro`, `partner`, nicht `starter`/`free`. Die Kachel braucht deshalb den Plan (`DealPilotPlanReady.features.mcp_lesen`, wie `mcp-apps.js paketHinweis()`).
6. **ChatGPT:** In Plus/Pro lässt OpenAI eigene Connectoren nur lesen (`Dateien/MCP/ANLEITUNG-CHATGPT.md`, `mcp-apps.js:273`). Dann führt ChatGPT durch, aber `einrichtung_speichern` kommt nicht durch. Die Demo sagt das im Reiter ChatGPT und bietet in Ansicht 5 „Hier einrichten“.
7. Neue Versionsnummer, Buster von `onboarding.js` in `index.html` hochziehen, `feld-erklaerungen` nicht betroffen (keine Eingabefelder).

## 6. Offene Fragen an Marcel

1. **Reihenfolge:** Die Wahl als Schritt 0 vor „Aussehen“ (so in der Demo), oder erst Aussehen im Fenster wählen und danach die Wahl? Aussehen kann der Assistent nicht setzen, darum steht es in der Demo am Ende (Ansicht 4).
2. **Wer kein Investor-Paket hat** (Starter, Free, Testphase?): Kachel ausblenden, gesperrt mit Satz „ab Paket Investor“ zeigen, oder gar nicht anbieten? Wie steht es mit der Testphase, hat sie `mcp_lesen`?
3. **ChatGPT im privaten Tarif** kann nicht speichern. ChatGPT trotzdem als Weg anbieten (mit dem Hinweis), oder in der Ersteinrichtung nur Claude?
4. **Handy:** Verbinden geht laut Anleitung nur am Rechner. Auf dem Handy den KI-Weg ausblenden, oder zeigen mit „am Rechner verbinden, danach hier weiter“?
5. **„Weiter“ ohne geprüfte Verbindung** sperren (so in der Demo) oder erlauben, falls die Prüfung hakt?
6. **Ansicht „Zurück mit Stand“:** soll der Absprung sie automatisch zeigen, sobald der Tab wieder vorn ist und etwas angekommen ist, oder nur auf Klick „Stand prüfen“?
7. **Name im Kopf:** der Prompt nennt keine Werte vorab. Sollen bekannte Angaben aus der Registrierung (Name, E-Mail) im Prompt stehen, damit der Assistent sie nur bestätigen lässt? Datenschutzseitig gehen sie dann als Text an Anthropic bzw. OpenAI.
8. **Vorschau:** erst hinter `DpVorschau` (Testkonten), oder gleich für alle mit Investor-Paket?
