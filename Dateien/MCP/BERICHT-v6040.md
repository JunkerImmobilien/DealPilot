# v6040 · so_sagen und knappe Fassung für Sprache (Hub, Alexa)

Stand 04.12.2026 · Staging und Produktion

## Befund (Makler-Hub, 04.12.2026)

Siri: „Wie viele Objekte im Bestand?“ scheiterte. Der content-Text von `objekte_liste` hatte 12.952 Zeichen, der von
`portfolio_lesen` 41.831. Der Hub kürzte, die Zählung fiel weg, das Modell rief erneut auf. Der Hub hat seine Seite
verbessert (0.34.6) und wünschte sich knappere Listen bzw. ein Feld `so_sagen`.

## Was gebaut ist

| Teil | Datei | was |
|---|---|---|
| so_sagen und Zählung | `backend/src/services/mcp/soSagen.js` (neu) | `ergaenzen(name, erg)`: 1 bis 3 sprechbare Sätze mit den Kernzahlen für die 12 Werkzeuge der Sprach-Kurzliste und jede Rückfrage, `anzahl` und `anzahl_je_status` bei Listen. Nur aus den Feldern des Ergebnisses, keine zweite Rechnung, keine Datenbank. `kurz(name, erg)`: knappe Textfassung, höchstens 3.000 Zeichen |
| alle Kanäle | `backend/src/services/mcpWerkzeuge.js` | `aufrufen` setzt `so_sagen` nach jedem Aufruf (Claude, Hub, Alexa gleich) |
| Hub und Alexa | `backend/src/services/mcpKanal.js` | `content[0].text` = `so_sagen` vorn, danach die wichtigsten Felder als JSON, Listen mit id, Nummer, Anschrift, Status, Score (Cashflow, wo geliefert). Passt nicht alles, so viele Einträge wie passen, Rest als `<liste>_weitere` mit `vollstaendig_in: "structuredContent"`. `naechster_aufruf` bleibt unverändert. Volles Ergebnis in `structuredContent`. Markdown-Fassung geht hier nicht mehr mit |
| Alexa | `backend/src/services/alexaSkill.js` | die KI bekommt die knappe Fassung mit `so_sagen` vorn, Sprachregel „so_sagen als Antwort übernehmen“, ohne KI-Text wird `so_sagen` gesprochen, nach dem Ja spricht Alexa `so_sagen` direkt (kein zweiter KI-Lauf) |
| Vertrag | `Dateien/Makler-Hub/Hub-nach-DealPilot.md` Abschnitt 3a | `so_sagen`, `anzahl`, `anzahl_je_status`, knappe Fassung |

Im Claude-Connector (`/mcp`) bleibt der Text wie bisher, nur `so_sagen` und `anzahl_je_status` kommen dazu
(Prüfer: alle Objekte, alle Felder, Hinweis gleich, ein content-Eintrag).

## so_sagen je Werkzeug (erfundene Zahlen, aus dem Prüfer)

| Werkzeug | so_sagen |
|---|---|
| objekte_liste | Du hast 12 Objekte, 9 im Bestand und 3 in Prüfung. Den besten Deal-Score hat Musterweg 12, 12345 Beispielstadt mit 61. |
| portfolio_lesen | Du hast 12 Objekte angelegt, davon 9 im Bestand. Der Cashflow nach Steuer im Bestand liegt bei 14.250 Euro im Jahr. Die Kaltmiete beträgt 98.400 Euro im Jahr, die Restschuld 1.840.000 Euro. |
| objekte_rangliste | Nach Investor Deal Score liegt Musterweg 3 in Beispielstadt vorn mit 82. Danach folgen Andere Gasse 1 in Beispielstadt mit 74 und Testallee 5 in Musterdorf. |
| objekt_kennzahlen | Musterweg 3, 12345 Beispielstadt hat einen DealPilot-Score von 68, Stufe Solide. Der Investor Deal Score ist 71. Der Cashflow nach Steuer liegt bei 122 Euro im Monat. |
| objekt_schnellblick | Musterweg 3, 12345 Beispielstadt hat einen Deal-Score von 64, Stufe Solide. Die Bruttomietrendite ist 6,27 Prozent, der Kaufpreisfaktor 16,0-fach. Der Cashflow liegt bei minus 85 Euro im Monat vor Steuer. |
| cashflow_hebel_portfolio | Dein Bestand bringt nach Steuer 14.250 Euro im Jahr, der Kapitaldienst liegt bei 96.000 Euro im Jahr. Am meisten kostet Andere Gasse 1 mit minus 2.400 Euro im Jahr. Der erste Hebel dort ist Tilgung von 3 auf 2 Prozent mit 1.800 Euro im Jahr. |
| steuer_checkliste | Für die Steuer 2026 hast du 9 Objekte im Bestand, 2 mit Lücken, 3 teilweise fertig, 4 vollständig. Am meisten fehlt bei Musterweg 3, 12345 Beispielstadt, 3 Punkte. |
| mietspiegel | Beispielstadt: es gibt einen qualifizierten Mietspiegel. Die ortsübliche Vergleichsmiete liegt bei 8,20 Euro je Quadratmeter, rund 558 Euro im Monat. |
| hilfe_suchen | Laut Hilfe unter Objekte: Ein neues Objekt legst du über das Plus in der Seitenleiste an. Danach führt dich die Datenaufnahme Schritt für Schritt. |
| objekt_anlegen | Ich habe das Objekt Musterweg 3 in Beispielstadt in DealPilot angelegt. 2 von 7 Blöcken sind ausgefüllt. (Rückfrage davor: die Frage selbst) |
| marktbericht_preis | Marktpreisindikation für Musterweg 3, 12345 Beispielstadt. Das verbraucht 1 Abruf aus deinem Kontingent (noch 4 frei). Soll ich sie abrufen? |
| marktbericht_abrufen | Marktpreisindikation für Musterweg 3, 12345 Beispielstadt ist fertig. Der Marktwert liegt bei etwa 186.000 Euro, Spanne 171.000 Euro bis 199.000 Euro. Das ist eine Indikation, kein Gutachten. |

## Zeichenlängen im Hub-Kanal (content-Text)

| Messung | Werkzeug | vorher | nachher |
|---|---|---:|---:|
| Prüfer, erfundene Daten | objekte_liste (40 Objekte) | 20.988 | 2.986 |
| Prüfer, erfundene Daten | portfolio_lesen (27 im Bestand) | 49.243 | 2.978 |
| Staging, Konto mit 52 Objekten | objekte_liste | 28.079 | 2.923 |
| Staging | portfolio_lesen | 72.737 | 2.829 |
| Staging | objekte_rangliste | 6.841 | 2.856 |
| Staging | cashflow_hebel_portfolio | 7.995 | 2.684 |
| Staging | steuer_checkliste | 56.903 | 2.893 |
| Staging | hilfe_suchen | 4.660 | 2.315 |
| Prod, nur lesend, Konto mit 24 Objekten | objekte_liste | 13.181 | 2.983 |
| Prod, nur lesend | portfolio_lesen | 42.054 | 2.703 |

Jeder knappe Text war gültiges JSON nach der so_sagen-Zeile (v6040a: vorher stand `cashflow_hebel_portfolio` auf Staging
mit genau 3.000 Zeichen am harten Schnitt, jetzt wird die längste Liste gekürzt und vor dem Schnitt schmaler gefasst).

## Prüfer

| Prüfer | neu | Ergebnis |
|---|---|---|
| `hub-dp-pruefen.mjs` | G: objekte_liste unter 3.500 Zeichen, so_sagen mit Anzahl je Status vorn, structuredContent voll, knappe Liste mit Rest als Zahl, portfolio_lesen, Gegenprobe, Rückfrage mit Token unverändert | 65 grün, `--live` Staging 67 grün |
| `alexa-pruefen.mjs` | E2: KI bekommt knappe Fassung, Sprachregel, so_sagen ohne KI-Text, nach dem Ja ohne zweiten KI-Lauf | 64 grün |
| `mcp-pruefen.mjs` | Claude-Kanal: echtes objekte_liste mit so_sagen und Zählung, sonst unverändert | 152 grün, `--live` 220 grün |
| `mcp-werkzeuge-pruefen.mjs` | B2: so_sagen für alle 12 Werkzeuge gegen Sollsatz, 1 bis 3 Sätze, ohne – ; € % m², Eingabe unverändert, Gegenprobe | 83 grün, `--live` 107 grün |
| `mcp-bestaetigung-pruefen.mjs` | E2: jede schreibende Rückfrage mit so_sagen ohne Token, Preisansage ohne „Antworte Ja oder Nein“ | 64 grün, `--live` 86 grün |

Dazu grün: mcp-schwaerzen, mcp-visuell, mcp-mietspiegel, mcp-dokumente, mcp-integrationen, mcp-jahresabschluss,
vorschau-pruefen (im Prod-Arbeitsbaum).

## Commits und Rollout

| | Staging | Produktion (cherry-pick auf origin/main) |
|---|---|---|
| v6040 | `eebe6f59e` | `169977001` |
| v6040a | `36f142e3f` | `3d2d5c7ca` |

- Staging: `git pull --ff-only`, `docker compose -f docker-compose.prod.yml up -d --build backend`, healthy, RestartCount 0.
- Produktion: eigene Arbeitskopie von origin/main, nur die zwei v6040-Commits (kein v6030, start-wahl, qc-fix), keine
  Konflikte, Prüfer dort grün, `push origin HEAD:main`. Auf 157.90.117.167: Sicherung
  `/root/backups/haupt-20261204-0702-v6040.sql.gz` (7,4 MB, Kopf „PostgreSQL database dump“, 121 Tabellen),
  `git pull --ff-only` auf `3d2d5c7ca`, Backend neu gebaut, healthy, RestartCount 0. `POST /api/v1/hub/mcp` ohne Signatur
  auf beiden Prod-Adressen 401 `{"error":"signatur"}`. Arbeitskopie entfernt.

## Rest und Hinweise

- **Zwei Bestandszahlen:** `objekte_liste` zählt den Status am Objekt (Staging 22 im Bestand), `portfolio_lesen` den
  Portfolio-Stand, den die App zuletzt geschrieben hat (Staging 21). Das war schon vorher so (Stand-Satz im Ergebnis);
  für „wie viele im Bestand“ ist `objekte_liste` die aktuelle Zahl.
- `naechster_aufruf` mit dem Einmal-Token steht weiter im content-Text (unverändert, damit nichts beim Hub bricht). Laut
  Vertrag soll der Token nicht an das Sprachmodell des Hubs gehen. Liest der Hub ihn aus `structuredContent`, kann er in
  einem nächsten Schritt aus dem Text heraus.
- Die Markdown-Fassung (`mietspiegel`, Ansichten) geht über Hub und Alexa nicht mehr mit. Will der Hub sie für Telegram,
  käme sie als eigenes Feld zurück.
- Auf Staging ist `DP_HUB_SECRET` nicht gesetzt (503), der Hub-Weg selbst wurde dort deshalb nur ohne Signatur geprüft,
  der Kanal im Container direkt.
