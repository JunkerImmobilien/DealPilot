# DealPilot für Alexa: Anleitung für Marcel

Stand 03.12.2026 · v6010. Der Skill heißt „Deal Pilot“. Du sagst zum Beispiel „Alexa, öffne Deal Pilot“ und dann
„wie läuft mein Portfolio“. Alexa schickt die Frage an DealPilot, DealPilot beantwortet sie mit derselben KI wie der
Telegram-Bot und denselben Werkzeugen wie der Claude-Connector (nach Paket). Änderungen und Abrufe, die Kontingent
kosten, führt DealPilot erst nach deinem gesprochenen Ja aus.

Was du brauchst: ein Amazon-Entwicklerkonto, etwa 30 Minuten, Zugriff auf `/opt/dealpilot/.env` auf dem Server.
Ich (Claude) habe keine Geheimnisse erzeugt oder eingetragen. Alle Werte unten setzt du selbst.

## 1. Amazon-Entwicklerkonto

1. https://developer.amazon.com/alexa/console/ask öffnen und mit dem Amazon-Konto anmelden, das den Skill besitzen
   soll (am besten ein Firmenkonto von Junker Solution, nicht das private).
2. Beim ersten Mal das Entwicklerprofil ausfüllen (Firma Junker Solution, Anschrift, Kontakt info@dealpilot.immo).

## 2. Skill anlegen

1. „Create Skill“ bzw. „Skill erstellen“.
2. Name: `DealPilot`. Primäre Sprache: **German (DE)**.
3. Typ: **Other** bzw. „Sonstiges“, Modell **Custom**, Hosting **Provision your own** (eigener Server).
4. Vorlage: **Start from Scratch**. Anlegen.

## 3. Interaktionsmodell hochladen

1. Links „Interaction Model“ › **JSON Editor**.
2. Den Inhalt von `Dateien/Alexa/interaktionsmodell-de-DE.json` hineinkopieren (oder die Datei hineinziehen),
   „Save Model“, dann **„Build Model“** und warten, bis „Build Successful“ erscheint.
3. Aufrufname ist `deal pilot` (zwei Wörter, klein, ohne Artikel, das erfüllt die Amazon-Regeln). Der Skill hat eine
   freie Frage (`FrageIntent` mit `AMAZON.SearchQuery`), „weiter“ für lange Antworten, Ja und Nein für Rückfragen und
   die Standard-Absichten Hilfe, Stopp, Abbrechen, Fallback.
4. Hinweis: Amazon erlaubt eine freie Frage nur mit einem Einleitungswort („wie …“, „zeig mir …“, „frage …“). Das
   Einleitungswort selbst kommt nicht bei DealPilot an („wie hoch ist mein Cashflow“ kommt als „hoch ist mein
   Cashflow“). Die KI kommt damit zurecht. Klappt eine Formulierung nicht, „frage“ davorsetzen.

## 4. Endpunkt

1. Links „Endpoint“ › **HTTPS**.
2. Default Region: `https://app.dealpilot.immo/api/v1/alexa`
3. Zertifikat: **„My development endpoint has a certificate from a trusted certificate authority“**.
4. Speichern. Oben steht die **Skill-ID** (`amzn1.ask.skill.…`), die brauchst du in Schritt 6.

Für einen Test auf Staging stattdessen `https://app.staging.dealpilot.immo/api/v1/alexa` eintragen (dann alle Werte
aus Schritt 6 auf Staging setzen, Staging-Adressen in Schritt 5).

## 5. Account Linking (Konto verknüpfen)

1. Links „Account Linking“, Schalter „Do you allow users to create an account or link to an existing account“ **an**.
2. „Allow users to enable the skill without account linking“: **an** lassen (dann hört man ohne Verknüpfung den Hinweis
   mit der Karte).
3. **Auth Code Grant** wählen und eintragen:

| Feld in der Konsole | Wert |
|---|---|
| Your Web Authorization URI | `https://app.dealpilot.immo/oauth2/authorize` |
| Access Token URI | `https://app.dealpilot.immo/oauth2/token` |
| Your Client ID | frei wählbar, zum Beispiel `dealpilot-alexa` |
| Your Secret | selbst erzeugen, mindestens 32 Zeichen, zum Beispiel auf dem Server mit `openssl rand -hex 32` |
| Your Authentication Scheme | **HTTP Basic (Recommended)** (Credentials in request body geht auch) |
| Scope | `dealpilot` |
| Domain List | `app.dealpilot.immo` und `dealpilot.immo` |
| Default Access Token Expiration Time | `3600` |

4. Unten stehen die **„Alexa Redirect URLs“** (drei Adressen, je Region eine, sie beginnen mit
   `https://pitangui.amazon.com/…`, `https://layla.amazon.com/…` und `https://alexa.amazon.co.jp/…`). Alle drei
   kopieren, sie gehören in Schritt 6.
5. Speichern.

DealPilot nimmt PKCE, wenn Alexa es schickt, verlangt es bei diesem Client aber nicht (er hat ein Geheimnis). Der
Zugangs-Token gilt eine Stunde, der Erneuerungs-Token 365 Tage (Amazon verlangt mindestens 180) und bleibt beim
Erneuern gültig, wie Amazon es vorschreibt.

## 6. Werte in `/opt/dealpilot/.env` (machst du selbst)

Auf dem Server (Produktion `157.90.117.167`, zum Testen Staging `116.203.214.11`) in `/opt/dealpilot/.env` ergänzen:

```
ALEXA_SKILL_ID=amzn1.ask.skill.<aus Schritt 4>
ALEXA_CLIENT_ID=<Client ID aus Schritt 5>
ALEXA_CLIENT_SECRET=<Secret aus Schritt 5>
ALEXA_REDIRECT_URIS=<die drei Redirect URLs aus Schritt 5, mit Komma getrennt, ohne Leerzeichen>
```

Optional `ALEXA_MODELL=<OpenAI-Modell>`, wenn Alexa ein schnelleres Modell als der Telegram-Bot nehmen soll (ohne
Eintrag dasselbe Modell). Steht ein `$` im Secret, in der `.env` als `$$` schreiben.

Danach das Backend neu erzeugen, damit die Werte ankommen:

```
cd /opt/dealpilot && docker compose -f docker-compose.prod.yml up -d --force-recreate backend
```

Kontrolle, ohne Werte zu zeigen:
`docker exec dealpilot-backend sh -c 'for v in ALEXA_SKILL_ID ALEXA_CLIENT_ID ALEXA_CLIENT_SECRET ALEXA_REDIRECT_URIS; do eval "test -n \"\$$v\"" && echo "$v gesetzt"; done'`

Auf Produktion erst, nachdem v6010 dort ausgerollt ist. Ohne `ALEXA_SKILL_ID` antwortet der Endpunkt mit 503 und
sonst ändert sich nichts.

**Freischaltung:** Der Skill hängt an der Vorschau-Funktion `mcp` (wie der Claude-Connector). Auf Produktion zuerst nur
Admin und Freigabeliste. Für andere Konten in Admin › Vorschau freigeben.

## 7. Testen

1. In der Konsole Reiter **„Test“**, oben „Skill testing is enabled in“ auf **Development** stellen.
2. In der Alexa-App auf dem Handy (mit demselben Amazon-Konto angemeldet): Mehr › Skills und Spiele › Deine Skills ›
   **Entwicklung** › DealPilot › **Aktivieren**. Es öffnet sich die DealPilot-Zustimmungsseite („Amazon Alexa möchte
   sich mit deinem DealPilot verbinden“), dort anmelden, das Pflicht-Häkchen setzen, „Zugriff erlauben“.
3. Im Test-Reiter tippen oder sprechen: „öffne deal pilot“, dann „wie läuft mein Portfolio“, „zeig mir meine
   Objekte“, „lege eine ETW in Bielefeld mit 68 Quadratmetern für 189.000 Euro an“ (Alexa fragt „Sag ja oder nein“).
4. Dauert eine Antwort länger als rund sechs Sekunden, sagt Alexa „Ich schaue noch nach, sag weiter“. „weiter“ holt
   die Antwort.
5. Die Verbindung erscheint in DealPilot unter Einstellungen › Konto › „Mit Claude verbunden“ als „Amazon Alexa“. Dort
   trennen und das Häkchen für Belege und Unterlagen setzen (Vorgabe aus).

## 8. Zertifizierung (Veröffentlichung)

1. Reiter **Distribution**: Kurz- und Langbeschreibung, drei Beispielsätze („Alexa, öffne Deal Pilot“, „Alexa, frage Deal
   Pilot wie läuft mein Portfolio“, „Alexa, frage Deal Pilot welches Objekt den besten Cashflow hat“), Symbole 108 und 512
   Pixel (aus `design/logo/`), Kategorie Business & Finance, Datenschutz `https://dealpilot.immo/datenschutz.html`,
   Nutzungsbedingungen `https://dealpilot.immo/agb.html`.
2. **Privacy & Compliance**: Käufe nein, personenbezogene Daten ja (Kontodaten über die Verknüpfung), Kinder nein,
   Werbung nein, Export-Konformität bestätigen.
3. **Testing Instructions** für die Prüfer bei Amazon: ein Testkonto in DealPilot mit Paket und Vorschau `mcp`, ein paar
   Testobjekte, Zugangsdaten nur dort hineinschreiben (nicht ins Repo).
4. Der Datenschutz-Abschnitt für Alexa steht als Entwurf in `Dateien/MCP/DATENSCHUTZ-ENTWURF.md`. Er muss vor der
   Einreichung geprüft und auf der Landing veröffentlicht sein.
5. „Submit for review“. Amazon prüft in der Regel einige Tage. Was Amazon an der Anfrageprüfung verlangt (Signatur,
   Zertifikat, 150 Sekunden), ist umgesetzt und mit `node tools/alexa-pruefen.mjs` geprüft.

## Was DealPilot dabei tut

- Jede Anfrage von Amazon wird geprüft: Zertifikatsadresse (https, s3.amazonaws.com, /echo.api/), Zertifikat gültig
  und für echo-api.amazon.com, Kette bis zu einer vertrauenswürdigen Wurzel, Signatur `Signature-256` über den Rumpf,
  Zeitstempel höchstens 150 Sekunden alt, Skill-ID gleich `ALEXA_SKILL_ID`. Sonst 400.
- Jede Frage zählt zum Tageslimit des Co-Piloten und läuft unter dem KI-Monatsdeckel.
- Hub-Werkzeuge (Makler-Hub) sind dabei, wenn dein Konto mit dem Hub verknüpft ist und der Hub sie liefert.
- Antworten stehen zusätzlich als Karte in der Alexa-App, dort auch Links (etwa zu PDFs, 15 Minuten gültig).
