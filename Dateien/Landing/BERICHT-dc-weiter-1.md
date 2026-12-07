# dc-weiter-1 · „In DealPilot weiter rechnen“ mit Anmeldung in der Karte (06.12.2026)

Auftrag Marcel (06.12.2026): Anmeldung bzw. Registrierung direkt nach Ergebnis und Score in der Karte, Knopf
„In DealPilot weiter rechnen“ neben „Kaufen“, zurück zum Score, auf dealpilot.immo und auf junker-immobilien.io.

Nur Staging. Prod und die Junker-Seite sind nicht angefasst.

## Befund vorher (gemessen)

- **Deal-Check:** im Ergebnis gibt es keinen Kaufen-Knopf. Dort stand schon `#dcLos` „In DealPilot weiterrechnen →“, ein Link
  auf `app.dealpilot.immo/?register=1#dc=…` (Zahlen im Fragment). Die App (`js/dealcheck-uebernahme.js`) merkt sie sich
  und zeigt nach der Anmeldung ein Band „Deal-Check übernehmen?“. Der Kaufen-Weg des Deal-Checks ist der Einzel-Check
  (3,99 €) auf der Vorderseite.
- **Haus-Check (Selbst nutzen):** im Ergebnis die Kaufbox `#hcKauf` mit „Haus-Check kaufen · 9,99 €“ (`haus-check-kauf.js`).
  Keinen Weg in die App, und die Übernahme der App kannte nur Objekte mit Kaltmiete.
- **Registrierung:** `POST /auth/register-with-verify` (Name, E-Mail, Passwort ab 10 Zeichen, Honigtopf `hp`, Newsletter,
  `quelle`), Bremse 5 je Stunde und IP, dazu `authLimiter` 20 je 15 Minuten für alles unter `/api/v1/auth`. Kein Captcha.
  Zugang sofort mit Token, Bestätigung der E-Mail binnen 6 Stunden. Bekannte Adresse: neutrale Antwort ohne Token.
  Anmeldung `POST /auth/login`, mit zweitem Faktor `/auth/2fa/verify-login`.
- **Einbettung:** `dealcheck-einbettung.html` im iframe auf junker-immobilien.io, Herkunft dealpilot.immo, CSP der Seite nur
  `frame-ancestors 'self' https://junker-immobilien.io https://www.… https://dev.…`, kein `connect-src`. Die Karte ruft die API
  schon heute per CORS an `app.dealpilot.immo` (Vorflug 204). Die App hält die Anmeldung in `localStorage` von
  app.dealpilot.immo (`ji_token`), nicht in einem Cookie. Im fremden Rahmen wäre dieser Speicher abgetrennt.

## Ablauf (gebaut)

1. Ergebnis Deal-Check: `#dcLos` heißt jetzt „In DealPilot weiter rechnen →“ und klappt **in der Karte** die Anmeldung auf.
   Ergebnis Haus-Check: neuer Knopf `#hcWeiter` direkt unter „Haus-Check kaufen“ in derselben Kaufbox.
2. Die Rückseite bekommt `.cw-auf`, alles außer der Anmeldung ist nur ausgeblendet. „← Zurück zum Ergebnis“ oben nimmt die
   Klasse weg, Score, Ring, Stufe und Eingaben stehen unverändert da (gemessen: 87 „Sehr gut“, 150.000, PLZ, Haus-Check 57).
   „Eingaben ändern“ und ein neues Ergebnis schließen die Anmeldung mit. Kein Fenster, nichts schließt per Klick daneben.
3. Reiter „Neu registrieren“ / „Ich habe ein Konto“. Registrieren über `register-with-verify` mit denselben Feldern,
   derselben Zustimmung (AGB, Datenschutzerklärung, Nutzungshinweise, „keine Beratung“, Wortlaut der App), Newsletter
   freiwillig, Honigtopf, Herkunft `quelle`. Die Nutzungshinweise klappen in der Karte auf (Text aus `js/legal.js` der App,
   keine Kopie). Anmelden über `/auth/login`, mit zweitem Faktor zusätzlich das Code-Feld. Keine zweite Registrierungslogik.
4. Mit dem Token legt `POST /auth/weiter-uebergabe` die Eingaben serverseitig ab (nur Zahlen, PLZ, Ort, Objektart, Modus,
   Weißliste und Zeichenprüfung). Antwort ist ein Code (32 Zufallsbytes, gespeichert nur als SHA-256, 10 Minuten, einmal).
5. Weiter mit `app.dealpilot.immo/#weiter=<code>`. Auf dealpilot.immo im selben Tab, in der Einbettung als Knopf
   „Objekt in DealPilot öffnen →“ in einem neuen Tab. In der URL steht nur der Code, im Fragment (geht an keinen Server).
6. App: `js/check-weiter-einloesen.js` (vor allen anderen Skripten) löst den Code ein (`POST /auth/weiter-einloesen`), legt die
   Sitzung an wie die Registrierung der App und lädt mit `#dc=1&…` neu. `js/dealcheck-uebernahme.js` legt das Objekt dann
   **ohne Rückfrage** über die vorhandene Kette an (newObj, Felder, calcNow, saveObj) und zeigt es. Ohne Rückfrage nur mit dem
   Merker aus dem Einlösen (Frist 10 Minuten), ein bloßer `#dc=`-Link fragt weiter nach. Haus-Check wird als selbst genutztes
   Objekt angelegt (`_nutzung` eigen, Nutzungsart „Selbst genutzt“), ohne Kaltmiete, mit Zins, Tilgung, Bindung, Nebenkosten
   und Eigenkapital so, wie die Karte gerechnet hat.
7. Bestätigung der E-Mail: die Frist der Registrierung (6 Stunden) läuft wie sonst, das Band dazu startet nach dem Einlösen.

## Einbettungs-Befund

- Die Anmeldung braucht im Rahmen **weder Cookie noch Speicher**: die Karte spricht die API per CORS mit `Authorization`
  an, das Token liegt nur im Speicher der Funktion. Drittanbieter-Cookies und abgetrennter Speicher spielen deshalb keine
  Rolle. Der Übergang in die App ist ein normaler Link mit `target=_blank` (Nutzerklick, kein Pop-up-Blocker), die App
  selbst läuft dann oben auf app.dealpilot.immo mit ihrem eigenen Speicher.
- Gemessen in einem Rahmen (358 px, Test-Elternseite staging.dealpilot.immo wie bei dc-3): `_dpDcEinbettung` an,
  Deal-Check 87, Anmeldung in der Karte 316 px breit, `scrollWidth` 358 (kein Querscrollen), Höhe kommt über `dp:hoehe`.
- Eine fremde Herkunft (localhost) lässt `frame-ancestors` nicht zu, deshalb kein Test von einer anderen Website. Da die
  Anmeldung keinen Speicher und kein Cookie braucht, ändert die fremde Herkunft am Ablauf nichts. Abnahmepunkt auf Prod:
  einmal auf junker-immobilien.io durchspielen.
- **Das Schnipsel auf junker-immobilien.io bleibt gleich.** Prüfen sollte Marcel nur, dass der iframe kein `sandbox`
  ohne `allow-popups` trägt (heute öffnet „Haus-Check kaufen“ dort auch schon einen neuen Tab, also passt es).

## Prüfungen

- `buster-ebenen-pruefen` SAUBER · `hauscheck-pruefen` 63 grün · `verkauf-schalter-pruefen` 32 grün ·
  `eigennutzer-pruefen` 101 grün · `landing-schema-pruefen` 209 Punkte sauber · `sitemap-lastmod` neu geschrieben ·
  `gold-audit` auf Staging RC 0 (nur Gold über `var(--wl-…)`).
- Backend auf Staging neu gebaut, Migration 149 angewandt, Sicherung vorher `/root/backups/haupt-20261206-1556-dcweiter.sql.gz` (66 MB).
- API vom Server aus: ohne Token 401, leere Daten 400, unbekannte Felder und `<b>` fallen weg, zweites Einlösen 410.

## Nachweis im Browser (Staging)

| Schritt | Ergebnis |
|---|---|
| Deal-Check Startseite 1280, PLZ 10115, „Deal prüfen“ | 87 „Sehr gut“, Knopf „In DealPilot weiter rechnen →“ |
| Klick auf den Knopf | Anmeldung in der Rückseite, alle anderen Teile ausgeblendet, Höhe 611 px, kein Fenster |
| Nutzungshinweise | klappen in der Karte auf, Text aus `js/legal.js` |
| „Zurück zum Ergebnis“ | 87 „Sehr gut“, Kaufpreis 150.000, PLZ 10115 unverändert, Anmeldung weg |
| Registrieren (Testkonto A, Adresse `@dc-weiter-pruefer.dealpilot.test`, geht nie über SMTP) | Konto angelegt, Weiterleitung in die App, angemeldet, Testphase Pro 28 Tage |
| erster Lauf | App fragte doch mit dem Band, weil ein neues Konto die Seite noch einmal lädt. Behoben in dc-weiter-1b (`auto_bis`) |
| Einbettung 358 px, „Ich habe ein Konto“, Konto A | „Angemeldet.“ und Knopf „Objekt in DealPilot öffnen →“ (`target=_blank`, nur `#weiter=<code>` in der Adresse) |
| Link geöffnet | App legt **ohne Rückfrage** „Deal-Check vom 06.12.“ an: 150.000, 950, EK 45.000, Zins 4,26, Tilgung 1,50, Bindung 10, PLZ 12345, ETW, 75 m², Bj 1975 (Musterwerte der Einbettung), genau 1 Objekt, Band der E-Mail-Frist läuft |
| Haus-Check 1280, 350.000, 130 m², Bj 1985, PLZ 33602, EFH | Score 57, „Haus-Check kaufen · 9,99 €“ und darunter „In DealPilot weiter rechnen →“ |
| Haus-Check Anmeldung und Zurück | Anmeldung in der Karte, zurück: Score 57, Kaufpreis 350.000 |
| Haus-Check in die App (Konto C, Code mit genau den Eingaben der Karte) | „Haus-Check vom 06.12.“, selbst genutzt, EFH, 350.000, EK 110.075 (Annahme der Karte), Darlehen 280.000, Zins 4,25, Tilgung 2,00, Bindung 10, 130 m², Bj 1985, 33602. Die App zeigt Haus-Score **57 Solide**, wie die Karte |
| 390 px Startseite | Anmeldung 293 px breit, `scrollWidth` 375 bei 390, kein Querscrollen |
| API | zweites Einlösen 410, ohne Token 401, leere Daten 400, fremde Felder fallen weg |

Messgrenzen: Die Registrierung des zweiten Kontos aus dem Browser lief in die Bremse (429, siehe unten). Konto C wurde
deshalb vom Server aus registriert (andere IP) und der Code dort mit genau den Daten erzeugt, die `DpCheckWeiter._daten.haus()`
in der Karte geliefert hatte. Das Fenster ließ sich nicht auf 390 px verkleinern, gemessen in Rahmen mit 358 und 390 px.
Testkonten A und C danach gelöscht (Übergaben und Objekte mit), B kam nie zustande.

## Bilder (Dateien/Landing/dc-weiter-1/)

- `01-dealcheck-anmeldung-in-karte-1280.png` Deal-Check, Anmeldung in der Karte
- `02-hauscheck-kaufen-und-weiter-1280.png` Haus-Check, Kaufen und darunter „In DealPilot weiter rechnen“
- `03-hauscheck-anmeldung-1280.jpg` Haus-Check, Anmeldung in der Karte
- `04-einbettung-358-und-startseite-390.jpg` Einbettung 358 px und Startseite 390 px
- `05-einbettung-358-angemeldet-link-neuer-tab.png` Einbettung nach der Anmeldung, Link in neuem Tab
- `06-app-dealcheck-objekt-angelegt.jpg` App mit dem angelegten Deal-Check-Objekt
- `07-app-hauscheck-selbst-genutzt-score-57.jpg` App mit dem Haus-Check-Objekt, Haus-Score 57

## Commits

`b90b309f8` dc-weiter-1, `1fac83454` dc-weiter-1a, `b9c81aee5` dc-weiter-1b, `dfa44306f` dc-weiter-1c (frontend-konstanten), dazu der Bericht.

## Abnahmeschritte für Marcel

1. staging.dealpilot.immo, Deal-Check prüfen, „In DealPilot weiter rechnen“, mit einer Testadresse registrieren, landet in der App beim Objekt.
2. Dasselbe unter „Selbst nutzen“ (Haus-Check), Knopf unter „Haus-Check kaufen“.
3. „Zurück zum Ergebnis“: Score und Eingaben stehen wie vorher.
4. Nach dem Prod-Rollout einmal auf junker-immobilien.io: Anmeldung in der Karte, „Objekt in DealPilot öffnen“ öffnet einen neuen Tab.

## Offen und Hinweise

- **authLimiter zählt auch `/auth/me`.** 20 Anfragen je 15 Minuten und IP für alles unter `/api/v1/auth`, die App fragt
  `/auth/me` beim Start und das Band der E-Mail-Frist alle 10 Sekunden (`verify-frist.js`, TAKT 10 s). Ein neues,
  unbestätigtes Konto mit offener App braucht die 20 also in gut 3 Minuten allein auf. Beim Test (ein Büro, mehrere Sitzungen) kam die
  Anmeldung in der Karte deshalb mehrmals mit 429. Die Karte sagt dann „Gerade zu viele Versuche“. Unverändert gelassen
  (Bremse nicht anfassen), aber prüfenswert: `/auth/me` aus dem strengen Zähler nehmen.
- Prod: nichts ausgerollt. Mit dem nächsten Rollout kommen Migration 149 und Backend-Neubau mit.
