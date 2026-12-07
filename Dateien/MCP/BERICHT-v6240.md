# Bericht v6240 · Geführte Eingabe mit Ansicht, Mietleiter und Mieterhöhung, ImmoMetrica mit Kontingent-Deckel

Stand 06.12.2026, nur Staging (`app.staging.dealpilot.immo/mcp`). Commits `682972c34` (v6240) und `6fa40583a` (v6240a) auf `staging`.
Haupt-DB Staging vorher gesichert: `/root/backups/haupt-20261206-1433-v6240.sql.gz` (66 MB, Kopf „PostgreSQL database dump“).
Migration 148 läuft (schema_migrations 148), Backend gebaut, healthy, `SERVER_VERSION` 6240, `/mcp` ohne Token 401.

Marcel 06.12.2026: „Haben wir die geführte Eingabe auch über den MCP abgebildet? Gerne auch visuell. Auch Mietpotenzial und
Mieterhöhung muss rein. Wichtig ist auch, dass wir ImmoMetrica abfragen können, aber auf die 600 Abrufe der Schnittstelle achten.“

## 1 · Gemessen vorher

| Thema | App | Connector bis v6230 |
|---|---|---|
| Geführte Eingabe | Datenaufnahme › „Geführte Eingabe“ (voice-import.js `_gefuehrt`, ETAPPEN/RFRAGEN), für den Server abgeleitet in `fuehrungService` (frontend-konstanten.json) | `objekt_gefuehrt` seit v6080, nur Text, keine Ansicht |
| Mietpotenzial | `potenzial.js` modell (Browser), Kern `mietpotenzial-kern.js` (gespiegelt) | nur lesend: `potenzial_lesen`, `portfolio_potenzial` (gespeicherter Stand) |
| Mieterhöhung | Liste `_erhoehungen` bzw. `erhoehungen` je Wohnung (`mieterhoehungen.js`, Datum in der Zukunft = geplant) | nichts |
| Mieterhöhungsverlangen (Brief) | **gibt es in der App nicht** (keine Vorlage, kein Dokument) | nichts |
| ImmoMetrica | Import, Wächter, Abgleich (Job aus) | `immometrica_treffer` rief Ergebnisseiten **ohne Rückfrage** ab, `immometrica_uebernehmen` suchte bis zu **vier Seiten** an jeder Rückfrage vorbei |

## 2 · Neu

**Ansicht `ui://dealpilot/eingabe-v6240.html`** (eine Datei für drei Arten, `services/mcp/eingabe.js`, `ui/eingabe.html`, jede auch als Text):

- **Geführte Eingabe** (`objekt_gefuehrt`): Fortschrittsbalken, alle Schritte der App als Chips (erledigt grün, Pflicht offen rot,
  aktueller Schritt gold), „Fehlt noch (Pflicht)“, Formular des aktuellen Schritts mit Auswahlwerten und Einheiten (Weiter,
  Überspringen), Kennzahlen mit Score-Stufe aus `ScoreTier` (dieselbe Kette wie die Objektkarte). „Speichern“ sendet den
  `naechster_aufruf` von DealPilot erst nach dem Klick. Nach dem Anlegen lädt die Ansicht das neue Objekt mit id.
- **Mietleiter** (`mieterhoehung_berechnen`): je Wohnung drei Balken heute → zulässig → Ziel, Termin „verlangbar ab, wirksam ab“,
  Grundlage, Knopf „Erhöhung auf … eintragen“ (über die Rückfrage).
- **ImmoMetrica** (`immometrica_angebote`, `immometrica_kontingent`): Kontingent-Balken mit 95-Prozent-Marke und Anteil des
  Connectors, Rückfrage „Abrufen?“, Angebote mit Inserat-Link und „In DealPilot prüfen“.

**Neue Werkzeuge**

| Werkzeug | Stufe | Recht | was |
|---|---|---|---|
| `mieterhoehung_berechnen` | lesen | mcp_lesen | Kern `zulaessig` (Kappung aus der Landesverordnung, Vergleichsmiete aus Mietspiegel-Route bzw. eigener Angabe, Sperrfrist aus der letzten Erhöhung, Vertragsart), Ziel: eigene Zielmiete über `zielmieteBremse` mit `ist_qm` (v6210, nie unter Ist), sonst `zielmieteVorschlag` (Maximum bei Neuvermietung, nie unter zulässig), Summen, Stand der App daneben |
| `mieterhoehung_eintragen` | schreiben | mcp_schreiben | Eintrag in die Liste der App (Form von `eintragAus`), § 558 höchstens zulässig und frühestens wirksam, Rückfrage alt und neu, Einmal-Token, Versionsbindung. Nie in `_erhoehungen_geplant` (gehört ViVi) |
| `immometrica_angebote` | schreiben (nur für die Rückfrage) | mcp_lesen (`mcpRechte.LESEN_MIT_RUECKFRAGE`) | Angebote einer Suche, Einzelinserat aus dem Cache |
| `immometrica_kontingent` | lesen | mcp_lesen | Stand, Grenze, Anteil des Connectors, Schalter, Cache, ohne Abruf |
| `immometrica_abruf_automatik` | schreiben | mcp_schreiben | Schalter am Konto `dp_imo_mcp_auto` (wie die Marktpreisindikation in `browser_vorgaben`) |

Werkzeuge in tools/list jetzt 101 (vorher 96).

## 3 · Kontingent-Regel ImmoMetrica

- **Gezählt wird bei ImmoMetrica**, nicht bei uns: jedes eindeutige Angebot je Monat (Support 04.11.2026). Wir lesen die Köpfe
  `X-Limit`, `X-Limit-Used` jeder Antwort und merken sie **je Konto** (`immometrica_kontingent`, Migration 148), für App
  (Routen results und aenderungen), Abgleich (`immometrica_abruf`, wie bisher) und Connector. `stand()` nimmt den jüngsten des Monats.
- **Cache 24 Stunden**: gleiche Suche, Seite und `neuer_als_id` kommt aus `mcp_immometrica_cache`, kein Abruf, nichts gebucht.
- **Deckel**: Connector höchstens **20 Prozent** des Monatskontingents (600 → 120), **nie über 95 Prozent** gesamt (570).
  Geprüft mit dem schlechtesten Fall der Seite (bis zu 50 neue Angebote, weniger, wenn die Suche weniger Treffer hat).
  Genau an der Grenze (570) ist zu. Bei Sperre geht der Cache weiter.
- **Rückfrage** vor jedem Abruf: „Der Abruf kann bis zu 50 neue Angebote auf das ImmoMetrica-Kontingent zählen. Stand 158 von 600
  genutzt. Über DealPilot für Claude und ChatGPT in diesem Monat 12 von höchstens 120.“ Erst mit `naechster_aufruf` (Einmal-Token)
  wird abgerufen. Mit dem Schalter am Konto ohne Rückfrage, die Deckel bleiben.
- **Buchung** danach: gezählt = genutzt nachher minus vorher (Zählerkopf), ohne Kopf die Zahl der gelieferten Angebote.
- `immometrica_treffer` mit `suche_id` holt nur noch Cache bzw. mit Schalter, sonst Hinweis auf `immometrica_angebote`.
  `immometrica_uebernehmen` nur aus dem Cache (kein eigener Abruf mehr). Suchliste 15 Minuten je Konto im Speicher (kostet kein
  Kontingent, aber zwei Anfragen).
- Zugangsdaten nur aus den App-Einstellungen (`providerCredentialsService`). Nach außen keine Portalnamen, auch nicht in der Notiz
  der Übernahme-Vorschau (war bis hier „Quelle: ImmoScout24 …“, jetzt „Inserat: <Link>“).

## 4 · Nachweis

| Prüfer | Ergebnis |
|---|---|
| `mcp-mieterhoehung-pruefen.mjs` (neu) | 44 Punkte ohne DB, **68 mit `--live --imo-live`** im Staging-Container |
| `mcp-immometrica-pruefen.mjs` Abschnitt G (neu) | 68: knapp unter (519+50), genau bis 570, 521+50 gesperrt, 570 gesperrt, Connector 70+50 ja, 71+50 nein, 120 nein, Cache-Treffer zählt nicht, Rückfrage mit Token, Buchung 159−158 = 1, Token zweimal kein zweiter Abruf, 25 h später neue Rückfrage, Übernahme nur aus Cache, Gegenprobe ohne Deckel ruft ab |
| `mcp-gefuehrt-pruefen.mjs` Abschnitt I (neu) | 49 |
| mcp-bestaetigung 76, mcp-werkzeuge 83, mcp-pruefen 162, mcp-visuell 175, mcp-akquise 124, mcp-chatgpt 17, immometrica-regeln 50, alle übrigen mcp-Prüfer | grün |
| mietpotenzial-pruefen 325/325, vorschau-pruefen, buster-ebenen, immometrica-flow, ki-deckel (keine KI beteiligt) | grün |
| mcp-pipeline (sprung.js Buster v6150), mcp-quickcheck (quickcheck-app.html lädt qc-auswertung.js) | je 1 ROT, **schon auf origin/staging vor v6240 rot** (gemessen im Basis-Worktree), nicht angefasst |

**Live auf Staging** (über `mcpRpc.bearbeiten`, derselbe Weg wie `/mcp`, Testkonto @mcp-eingabe-pruefer.dealpilot.test, abgeräumt):
- tools/list 101, vier Werkzeuge mit Ansicht, `resources/read` liefert die Ansicht (29.711 Zeichen), `initialize` 6240.
- geführte Eingabe mit erfundenen Werten (Musterweg 7, Bielefeld, ETW 75 m², 210.000 €, 600 €): Score 14 Kritisch aus den echten
  Kernen, EINE Rückfrage, nach dem Ja angelegt.
- Mietleiter am selben Objekt: Kappungsgrenze 15 % (Mieterschutzverordnung NRW), Vergleichsmiete 9,09 €/m² aus dem Mietspiegel
  (oberer Spannenwert), zulässig **681,75 €**, verlangbar ab 03/2027 (letzte Erhöhung 03/2026), wirksam ab 06/2027, Ziel 750 €.
  Eintrag mit Token: `_erhoehungen` mit Datum 2027-06-01, Art 558.
- **ImmoMetrica echt: genau 3 HTTP-Abrufe** (Wurzel, searches/, eine Ergebnisseite mit `neuer_als_id` weit oben = 0 neue Angebote,
  nichts gezählt), danach dieselbe Abfrage aus dem Cache ohne Abruf.

## 5 · Befund für Marcel

**Das ImmoMetrica-Monatskontingent des Staging-Kontos steht heute (06.12.) auf 600 von 600** (Zählerkopf der echten Antwort,
jetzt gemerkt). Am 11.11. waren es 158. Wer es verbraucht hat, lässt sich rückwirkend nicht sagen: die App-Routen haben den Stand bis
v6240 nicht je Konto gespeichert, der Abgleich-Job ist aus (keine Zeile in `immometrica_abruf`). Ab jetzt sperrt der Connector bis
Monatsende, der Cache geht weiter. Ob derselbe Schlüssel auch auf Prod liegt, ist nicht geprüft (Prod nicht angefasst).

## 6 · Nicht gebaut, bewusst

- **Mieterhöhungsverlangen als Brief**: die App kann es nicht. Der Connector nennt Termin, Betrag und Grundlage, schreibt aber keinen
  Brief (Rechtstext). Wenn gewünscht: eigene Entscheidung, dann erst in der App.
- Abruf neuer Suchen anlegen (`createSearch`) über den Connector: nicht im Auftrag.

## 7 · Abnahme für Marcel (Staging, Claude oder ChatGPT mit dem Staging-Connector)

1. „Lass uns ein neues Objekt zusammen erfassen.“ → Ansicht mit Fortschritt und Formular, Schritt für Schritt, am Ende EINE Rückfrage
   zum Speichern, danach Kennzahlen mit Score.
2. „Wie viel Miete darf ich bei Objekt <Nr> erhöhen?“ → Mietleiter je Wohnung. Knopf „Erhöhung eintragen“ → Rückfrage → in der App im
   Reiter Miete unter Mieterhöhungen (Datum in der Zukunft: geplant).
3. „Wie viel ImmoMetrica-Kontingent habe ich noch?“ → Ansicht Kontingent (heute 600 von 600, gesperrt bis Monatsende).
4. „Zeig mir die Treffer meiner Suche“ → zuerst die Rückfrage mit dem Verbrauch, ab Januar dann Abruf nach „Abrufen“.
5. Entscheidung: Deckel 20 Prozent für Claude und ChatGPT so lassen? Schalter „ohne Rückfrage“ nur auf Wunsch (Vorgabe: fragen).
