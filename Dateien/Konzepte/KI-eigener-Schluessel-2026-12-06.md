# Eigener KI-Schlüssel des Kunden (v6220, 06.12.2026)

Marcel 06.12.2026: Kunden sollen unter Einstellungen ihren eigenen KI-Anbieter anbinden können, damit
Pilot, Co-Pilot, Analysen usw. über ihren Schlüssel laufen und nicht unsere Kosten erzeugen.
Antworten Marcel (06.12.): erst bauen, Pläne später (nur Vorschau, Planlogik vorbereiten). Preise offen,
2 bis 3 Ideen in den Bericht, nichts an Stripe ändern. Fällt der Schlüssel aus: klare Meldung, KEIN Rückfall.

Stand: **Staging**, Commits `1642b09da` (v6220) und `ea8e2fa7b` (v6220a, frontend-konstanten). Nicht auf Prod.

## 1 · Befund (gemessen)

| Frage | Ergebnis |
|---|---|
| Wo wird KI gerufen? | 9 Aufrufstellen im Haupt-Backend + 1 im Marktbericht-Dienst (Liste in `tools/ki-deckel-pruefen.mjs`, Abschnitt E): `callOpenAI` und `_callOpenAIVision` (openaiService, darüber Deal-Analyse, Lage, Miete, Exposé, Dokumente, Belege, Einzel-Check, Flow-Offerte), `agentLauf._ruf` (Telegram-Agent, Hub, Flow), `voiceExtractService` 4× (Transkription, Auswertung, Live-Hilfe, Gegenprüfung), `routes/ai.js` Co-Pilot-Frage, `ws/voiceStream.js` Realtime, `marktbericht/backend` `ReportGenerationService` (eigener Dienst, eigener Schlüssel) |
| Woher kommt der Schlüssel? | Überall `config.openai.apiKey` (unser `.env`). Der Kundenschlüssel war nur als Ausweichweg gedacht: **`config.openai.apiKey \|\| opts.userApiKey`** in `callOpenAI`, Vision und Agent. Solange unserer gesetzt ist, griff ein Kundenschlüssel **nie**. Telegram und Agent-Werkzeuge reichen ausdrücklich `config.openai.apiKey` durch. |
| Gibt es ein Feld? | Ja, aus V26: `openai_api_key` in `dp_user_settings` (**localStorage**), Prüfknopf rief `api.openai.com/v1/models` direkt aus dem Browser. Der Reiter „Co-Pilot (KI)“ ist seit v3235 ausgeblendet, das Eingabefeld wird nirgends mehr gezeichnet. Sieben Module schicken den Wert noch als `userApiKey` im Anfragekörper mit, falls er im Browser liegt. |
| Wird ein Schlüssel gespeichert? | Serverseitig nirgends. Nur im Browser (Klartext im localStorage). `konto-stammdaten.js` nimmt ihn ausdrücklich vom Konto-Abgleich aus. |
| Deckel | `kiVerbrauch.vorAufruf({ eigenerSchluessel })` lässt eigene Schlüssel frei, die Spalte `ki_verbrauch.eigener_schluessel` gab es schon (Migration 103). Aber die Vorprüfung jeder KI-Route (`_kiPruefung` in routes/ai.js) ruft `vorAufruf({})` OHNE Angabe, ein Kunde mit eigenem Schlüssel wäre dort trotzdem am Deckel gescheitert. |

## 2 · Umsetzung

**Eine Stelle:** `backend/src/services/kiSchluessel.js` `aufloesen()` beantwortet für jeden Aufruf „mit welchem
Schlüssel wird bezahlt?“. Alle 9 Aufrufstellen rufen sie direkt vor dem Aufruf (der Prüfer verlangt das, eine neue
Stelle ohne sie ist ROT). Reihenfolge:

1. gespeicherter Schlüssel des Nutzers, nur wenn die Vorschau-Funktion `ki_eigener_schluessel` für ihn frei ist
2. unser Server-Schlüssel (wie bisher, mit Kontingent)
3. Browser-Schlüssel aus V26 (Altweg, unverändert, Feld nicht sichtbar)

Der Nutzer kommt aus dem Vorgang (`kiVerbrauch`, AsyncLocalStorage), also greift es auch für Telegram, Hub und
Flow, sobald der Nutzer dort zugeordnet ist (`setzeKontext`). Realtime bekommt ihn aus dem Token.

**Kein stiller Rückfall:** 401/403 (abgelehnt), 402 oder 429 `insufficient_quota` (Guthaben leer), 429 sonst
(zu viele Anfragen), Geheimnis gewechselt (nicht lesbar) → Fehler `KI_EIGENER_SCHLUESSEL`, HTTP **424** (bewusst
nicht 401, das würde den zentralen Abmelde-Handler auslösen). Abgelehnt und Guthaben werden am Schlüssel gemerkt,
danach kommt die Meldung sofort, ohne OpenAI zu rufen. „Verbindung testen“ in den Einstellungen setzt den Stand
wieder auf „ok“. Unser Schlüssel springt in keinem Fall ein.

**Deckel:** eigener Schlüssel = nie gesperrt, Verbrauch als `eigener_schluessel = true` (so trennt der Admin-Kostenbericht
schon heute). Auch `vorAufruf({})` der Routen fragt jetzt nach.

**Speicher:** Tabelle `ki_eigene_schluessel` (Migration **147**, eine Zeile je Konto), AES-256-GCM, Format
`v1:iv:tag:ciphertext`, Geheimnis **`KI_SCHLUESSEL_GEHEIMNIS`** (`.env`, mindestens 32 Zeichen). **Nicht gesetzt,
weder auf Staging noch auf Prod.** Ohne Geheimnis wird nichts gespeichert (503 „Speicher noch nicht eingerichtet“),
es gibt bewusst keinen Ersatz aus `JWT_SECRET`. Setzen (Marcel bzw. Hauptsitzung), z. B.
`openssl rand -base64 48` in `/opt/dealpilot/.env` als `KI_SCHLUESSEL_GEHEIMNIS=…`, dann
`docker compose -f docker-compose.prod.yml up -d --force-recreate backend`, Nachweis
`docker exec dealpilot-backend printenv KI_SCHLUESSEL_GEHEIMNIS | wc -c`. **Achtung:** wer das Geheimnis später
wechselt, macht alle gespeicherten Schlüssel unlesbar (Kunde bekommt „bitte neu eintragen“).
Der Browser sieht nur `••••1234`. Kein `console.*` im Dienst und in der Route, OpenAI-Rohtexte gehen nicht an den Kunden.

**Route** `/api/v1/ki-schluessel` (routes/kiSchluessel.js): `GET` Stand, `POST /testen` (kostenlos über
`GET /v1/models`, mit oder ohne gespeicherten Schlüssel), `PUT` prüfen und speichern (ungültig → 422, nichts
gespeichert), `DELETE` entfernen. Prüfbremse 10 Prüfungen je 10 Minuten je Konto.

**Oberfläche:** Einstellungen › **KI-Anbieter** (`js/ki-schluessel.js`, Reiter in `settings.js`): Anbieter wählen
(OpenAI, „Anthropic (Claude) folgt“ ausgegraut), Schlüssel als Passwortfeld, Verbindung testen, Speichern,
Entfernen, Stand mit Status, „Gut zu wissen“ mit Datenschutzhinweis. Der Schlüssel geht nie in den
Einstellungs-Entwurf oder den localStorage. Farben nur über Tokens (`--gold`, `--green`, `--red`, `--muted`),
Kundentext ohne „–“ und „;“.

**Freischaltung:** Vorschau-Funktion `ki_eigener_schluessel` (Admin, Freigabeliste), Route mit
`router.use(vorschau.sperre(…))`, Dienst fragt `vorschau.darf(…)` (ein gespeicherter Schlüssel ruht, solange
die Freigabe fehlt). **Planlogik vorbereitet:** die Freigabe hängt an genau einer Funktion
(`kiSchluessel.js` `darf()`), dort kommt später ein Plan-Merkmal `features.ki_eigener_schluessel` dazu.

**Nicht angeschlossen (Folgeschritt):** der KI-Marktbericht im mb-Dienst (`ReportGenerationService`, eigener
Container, eigener Schlüssel, läuft ohnehin nicht im Monatsdeckel). Dafür müsste der Haupt-Proxy den Schlüssel
pro Anfrage an den mb-Dienst weiterreichen. Ebenfalls offen: das Co-Pilot-**Tageslimit** (10/20/50/100 Fragen)
gilt weiter auch mit eigenem Schlüssel, siehe Entscheidungen.

## 3 · Prüfer und Nachweis

| Prüfer | Ergebnis |
|---|---|
| `tools/ki-deckel-pruefen.mjs` | GRÜN. Neu Abschnitt **F** (25 Punkte): kein Geheimnis → nichts gespeichert, AES-Rundweg, manipulierter Blob abgewiesen, Eingabeform, Speichern prüft kostenlos vorher, Anzeige nur ••••1234, Vorschau gesperrt → unser Schlüssel, **Vorrang** vor unserem und dem Browser-Schlüssel, `eigener_schluessel = true` trotz überschrittenem Deckel, `vorAufruf({})` sperrt nicht, **401 → 424 mit genau EINEM Aufruf (kein Rückfall)**, Meldung ohne Schlüsselteile und ohne OpenAI-Rohtext, Status gemerkt, danach kein Aufruf mehr, Guthaben, Ratengrenze, Geheimnis gewechselt, Entfernen, **Schlüssel in keiner Konsolenzeile**. Abschnitt E: jede der 9 Stellen ruft `kiSchluessel.aufloesen`. Gegenprobe: Fehlerzuordnung ausgebaut → 4× ROT. |
| `tools/vorschau-pruefen.mjs` | SAUBER, 10 Funktionen, Gegenprobe 23/23 rot (4 neue für v6220) |
| `tools/buster-ebenen-pruefen.mjs` | SAUBER (`settings.js?v=v6220`, neu `ki-schluessel.js?v=v6220`) |
| `node --check` | alle geänderten Dateien |
| `geheimnis-ausgabe`, `hub-linien`, `steuerzeichen`, `frontend-konstanten --pruefen` | grün |
| Staging | Backend neu gebaut, Migration 147 angewandt (`schema_migrations` 147, Tabelle leer), Geheimnis nicht gesetzt |
| Browser Staging (Admin-Konto) | Reiter sichtbar und frei, Titel „KI-Anbieter“. **`sk-test-ungueltig`** → echte Antwort von OpenAI: „OpenAI lehnt diesen Schlüssel ab. Bitte prüfen, ob er vollständig kopiert ist und noch gilt.“ Speichern → 503 „Speicher … noch nicht eingerichtet“. Freitext → Formfehler. Nichts im localStorage, `docker logs` 0 Treffer für den Testschlüssel. 1280 px: Inhalt 835 px breit. 390 px: 341 px, Eingabe 341 px, kein Querscrollen. |

Nicht testbar ohne Geheimnis: der echte 424-Weg mit gespeichertem Schlüssel (nur im Prüfer nachgebaut).
**Staging-Abnahmepunkt** nach dem Setzen des Geheimnisses: einen echten eigenen Schlüssel speichern, eine Analyse
laufen lassen, in `ki_verbrauch` muss die Zeile `eigener_schluessel = true` tragen.

## 4 · Entscheidungen für Marcel

1. **Pläne:** wer bekommt den Reiter? Heute nur Admin und Freigabeliste. Vorbereitet ist ein Plan-Merkmal.
2. **Rückfall:** umgesetzt wie entschieden (kein Rückfall). Offen nur: soll ein Kunde nach einem Ausfall auf
   Wunsch selbst „zurück auf DealPilot“ schalten können, ohne den Schlüssel zu löschen? Heute geht das nur über Entfernen.
3. **Tageslimit Co-Pilot und Sprache** mit eigenem Schlüssel aufheben? Heute gilt es weiter (es schützt auch vor
   Missbrauch unserer Server, nicht nur vor Kosten).
4. **KI-Marktbericht** (mb-Dienst) auch über den Kundenschlüssel? Eigener Umbau des Proxys.
5. **Anthropic als zweiter Anbieter:** nicht in diesem Paket. Die Aufrufstellen hängen an OpenAI-Eigenheiten
   (Responses-API mit `web_search_preview`, Funktionswerkzeuge im Agent, Bildlesen, Transkription und Realtime,
   die Anthropic gar nicht anbietet) und an unserer Modellwahl je Funktion. Saubere Lösung: eine Anbieterschicht für
   die Textwege (callOpenAI, Agent, Co-Pilot-Frage), Sprache bleibt OpenAI. Grob 2 bis 3 Tage plus Prüfstrecke
   je Funktion, weil die Antworten anders aussehen.
6. **Datenschutz:** Entwurf unten, Aufnahme in die Datenschutzerklärung erst, wenn die Funktion für Kunden freigegeben wird.

### Preisideen (nichts an Stripe oder an den Preisen geändert)

- **A · „Eigene KI“-Rabatt:** wer einen gültigen eigenen Schlüssel hinterlegt, zahlt je Paket einen festen
  Abschlag (Größenordnung unserer gemessenen KI-Kosten je Kunde, Bericht `Dateien/Architektur/KI-Kosten-je-Kunde-2026-11-12.md`,
  Deckel 3 bis 4 € im Monat). Einfach zu erklären, braucht aber eine Prüfung, dass der Schlüssel dauerhaft gültig bleibt.
- **B · Mehr Leistung statt Rabatt:** gleicher Preis, mit eigenem Schlüssel entfallen Monatsdeckel und
  Funktionsgrenzen (mehr Deal-Analysen, mehr Co-Pilot-Fragen). Kein Umbau an Stripe, nur Plan-Merkmal. Für uns
  risikolos, weil die Mehrnutzung der Kunde zahlt.
- **C · Eigene Paketvariante „ohne KI-Kosten“:** z. B. Investor „Eigene KI“ etwas günstiger als Investor, KI nur
  mit eigenem Schlüssel (ohne Schlüssel keine KI). Klarste Kostentrennung, aber ein Paket mehr in der Preisliste.

## 5 · Geht es auch über das Abo des Kunden (ChatGPT Plus, Claude Pro)?

**Anthropic (Claude Pro/Max): nein.** Anthropic erlaubt Drittanbietern ausdrücklich nicht, eine Claude.ai-Anmeldung
in die eigene App einzubauen oder Anfragen über Free-, Pro-, Max- oder Ultra-Zugänge der Nutzer zu leiten. Erlaubt ist
der eigene API-Schlüssel des Kunden, abgerechnet beim Schlüsselinhaber. Die Regel wurde im Februar 2026 noch einmal
klargestellt und wird durchgesetzt.
Quellen: [Claude Code Docs, Legal and compliance, Abschnitt „Authentication and credential use“](https://code.claude.com/docs/en/legal-and-compliance.md),
[The Register, 20.02.2026](https://www.theregister.com/2026/02/20/anthropic_clarifies_ban_third_party_claude_access),
[Anthropic Consumer Terms](https://www.anthropic.com/legal/consumer-terms).

**OpenAI (ChatGPT): grundsätzlich ja, aber nur als zugelassener Partner.** Seit „Sign in with ChatGPT“ (DevDay
29.09.2026) können Nutzer mit Go, Plus, Pro bzw. Business in **teilnehmenden** Apps ihr ChatGPT-Kontingent für
KI-Anfragen freigeben (OAuth, Anfragen über die Responses-API, je App ein Wochenlimit, Guthaben danach nur mit
ausdrücklicher Einstellung). Kommerzielle Apps brauchen eine Freigabe durch OpenAI („limited trial“, Interessenformular
„with or without token sharing“). Für DealPilot hieße das: bei OpenAI bewerben, dann ein zweiter Weg neben dem
API-Schlüssel (Anmeldung mit ChatGPT statt Schlüssel). Offen bei einer Bewerbung: welche Modelle über das Abo
verfügbar sind (unsere Modellwahl je Funktion), Websuche, Transkription, und Verfügbarkeit in der EU.
Quellen: [OpenAI Hilfe „Using your ChatGPT plan in other apps and sites“](https://help.openai.com/en/articles/20001542-using-your-chatgpt-plan-in-other-apps-and-sites),
[OpenAI Developers, Sign in with ChatGPT Quickstart](https://developers.openai.com/siwc/quickstart).

Der Hinweis im Reiter („Ein ChatGPT-Abo reicht dafür nicht“) stimmt für DealPilot heute, weil wir kein
teilnehmender Partner sind. Wird DealPilot zugelassen, ist er anzupassen.

## 6 · Datenschutzhinweis (Entwurf, noch nicht in der Datenschutzerklärung)

> **Eigener KI-Anbieter.** Wenn du in den Einstellungen einen eigenen Schlüssel eines KI-Anbieters hinterlegst
> (derzeit OpenAI), übermittelt DealPilot die Inhalte deiner KI-Anfragen mit diesem Schlüssel an deinen Anbieter.
> Das sind je nach Funktion Objektdaten, Kennzahlen, deine Fragen, Sprachaufnahmen und Inhalte hochgeladener
> Unterlagen. Mieternamen und Belegbilder werden wie sonst vorher entfernt bzw. geschwärzt. Die Verarbeitung beim
> Anbieter richtet sich nach deinem Vertrag mit dem Anbieter, für sie ist der Anbieter dir gegenüber verantwortlich.
> DealPilot speichert den Schlüssel verschlüsselt, zeigt ihn nie wieder an und nutzt ihn nur für deine eigenen
> Anfragen. Du kannst ihn jederzeit in den Einstellungen entfernen. Rechtsgrundlage ist die Erfüllung des Vertrags
> mit dir (Art. 6 Abs. 1 lit. b DSGVO).

Juristisch zu prüfen: ob DealPilot bei diesem Weg Auftragsverarbeiter des Kunden bleibt und ob die bestehende
Nennung von OpenAI als Unterauftragsverarbeiter dafür angepasst werden muss.
