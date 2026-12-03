# v5900 · DealPilot für Claude: Hub im selben Connector, Rechte je Paket, Platzhalter

Stand 03.12.2026. Staging ausgerollt (Commit `936868957`, Backend neu gebaut, Migration 140 angewendet). Prod nicht angefasst.

Marcel 03.12.2026: „einen MCP Hub für beides … erst ab Investor-Paket … dass die Dokumente erst personenbezogene Daten geschwärzt werden … über info@dealpilot.immo und mit dem DealPilot-Logo.“ Im Lauf des Tages ersetzt durch: „prüfen, wer welches Paket gekauft hat … nur den DealPiloten oder nur den Maklerhub, oder beides“. Die reine Investor-Sperre für den Hub ist damit nur noch ein abschaltbarer Schalter.

## Was gebaut ist

| Teil | Datei |
|---|---|
| Rechte je Plan-Merkmal `mcp_lesen`, `mcp_schreiben`, `mcp_pdf`, Hilfe und Pakete immer | `backend/src/services/mcpRechte.js` (`gruppe` Z. 24, `bereiche` Z. 33, `darf` Z. 40), `backend/migrations/140_mcp_rechte.sql` |
| Hub-Anbindung: Signatur, Liste je Nutzer 5 min, Ausfall 60 s, 8 s Zeitgrenze, Produktname vom Hub | `backend/src/services/mcpHub.js` (`signatur` Z. 38, `planErlaubt` Z. 58, `stand` Z. 84, `fuerListe` Z. 106, `aufrufen` Z. 132) |
| Zusammenführung je Aufruf: Rechte, Rücktausch, Weiterleitung, Pseudonymisierung, initialize mit Logo | `backend/src/services/mcpRpc.js` (`konto` Z. 59, `initialize` Z. 117, `tools/list` Z. 126, Rücktausch Z. 139, `eigenerAufruf` Z. 160, `hubAufruf` Z. 185) |
| Pseudonymisierung mit Rücktausch | `backend/src/services/mcpSchwaerzen.js` (`zuordnung` Z. 77, eigene Regeln Z. 179, Kennungsschutz Z. 208, `text` Z. 211, `struktur` Z. 266, `zuruecktauschen` Z. 315, `betroffen` Z. 347) |
| Ablage-Datei nicht mehr über Claude | `backend/src/services/mcpWerkzeuge.js` `ablage_datei_link` Z. 181 |
| Discovery mit Doku, Datenschutz, AGB, Fehlerseite mit Logo und Kontakt | `backend/src/routes/mcpServer.js` |
| Zustimmung: Liste nach Bereichen, Hub-Name, Platzhalter-Satz, Kontakt | `backend/src/routes/mcpZugaenge.js` (`darfListe` Z. 22), `frontend/mcp-verbinden.html` |
| Hilfe-Thema `claude`: Hub (nur Inhaberkonto), Platzhalter, Ablage | `frontend/js/help.js`, Buster `help.js?v=v5900` in `frontend/index.html` |
| Doku | `Dateien/MCP/ANLEITUNG.md`, `Dateien/MCP/DATENSCHUTZ-ENTWURF.md` (Entwurf, nicht live), Vorschau-Eintrag `mcp` |

## Rechte

**DealPilot-Werkzeuge** hängen an Plan-Merkmalen, nie an Plannamen. Migration 140: Starter, Investor, Pro, Partner bekommen alle drei Merkmale, Free keins (ein Konto nur mit Hub läuft auf Free). Die Testphase läuft als Pro und ist dabei, Admin hat alles. Free sieht `hilfe_suchen` und `pakete_und_preise`, sonst nichts, und ein Aufruf von `objekte_liste` wird abgewiesen. Gemessen auf Staging: `free false`, `starter/investor/pro/partner true`.

> Entscheidung zum Nachprüfen: Starter bekommt den Connector wie bisher (bis v5890 hatte jedes Paket alles). Wer das anders will, stellt die drei Merkmale je Plan in `plans.features` um, Code ändert sich dabei nicht.

**Hub-Werkzeuge** entscheidet allein der Hub. DealPilot fragt ihn je Nutzer (`tools/list`, 5 min zwischengespeichert, auch „nicht verknüpft“). 404 bedeutet „nicht verknüpft“, 401/503/Zeitüberschreitung bedeuten „Ausfall“ (60 s), in beiden Fällen bleiben die DealPilot-Werkzeuge unverändert. Eine lokale Prüfung von `hub_verbindungen` gibt es bewusst nicht: wer die Werkzeuge bekommt, weiß nur der Hub (Inhaberkonto, Linie, Abo, gesperrte Firma). Der Anzeigename kommt aus `produkt.name`, Rückfall „Hub“. Im Code steht kein „Makler-Hub“.

Bei jedem `tools/call` wird neu geprüft: der Plan frisch (`getEffectivePlan`), beim Hub ob das Werkzeug in der Liste des Kontos steht (bei Fehlen einmal frisch nachgefragt). Ein Abo-Wechsel im Hub wirkt nach spätestens 5 Minuten, einer in DealPilot sofort.

Schalter `MCP_HUB_MIN_PLAN` (z. B. `investor`): verlangt zusätzlich einen Mindestplan für die Hub-Werkzeuge. Vorgabe leer, also aus.

## Was ersetzt wird und was nicht

Grundlage sind die Regeln aus `services/schwaerzen.js` (v2210, Dokument-Import), hier nummeriert und umkehrbar gemacht. Dazu eigene Regeln für Mails und Kontaktdaten und Feldnamen.

| ersetzt | Beispiel (erfunden) | wird |
|---|---|---|
| Anrede + Name, Rolle + Name, „Hallo Vorname“, Grußzeile, Name vor Mailadresse | `Hallo Paula Muster,` | `Hallo [Name 1],` |
| Mieter aus Feldern (`mv_mieter`, `mieter`, Feldlisten) | `mv_mieter: "Erika Testfrau"` | `[Mieter 1]` |
| Personenfelder (von, an, absender, teilnehmer, eigentuemer, name bei Hub-Kontakten …) | `von: {name: "Paula Muster"}` | `[Name 1]` |
| E-Mail, Telefon (auch ohne „Tel.“), IBAN, BIC, Kontonummer, Steuer-ID, Steuernummer, Geburtsdatum | `+49 171 2345678`, `123/456/78901` | `[Telefon 2]`, `[Steuernummer 1]` |
| Straßenanschrift Dritter | `Ahornweg 12, 12345 Musterstadt` | `[Anschrift 1]` |

| bleibt | Beispiel |
|---|---|
| Beträge, Flächen, Baujahre, Vertragsdaten | `480.000 €`, `165 m²`, `Baujahr 1968`, `Vertrag vom 01.03.2024` |
| PLZ und Ort allein | `32609 Hüllhorst` |
| eigene Objektanschrift (aus den Objekten des Nutzers) | `Hermannstraße 9, 32609 Hüllhorst` |
| Stellplatz, Tiefgarage | `Stellplatz 2` |
| Kennungen, Links | `Entwurf-ID für entwurf_senden: n_8f3k2Lx9Q0`, UUIDs, `https://…` |

Stufe `MCP_SCHWAERZEN`: `alles` (Vorgabe, jede Ausgabe) oder `dokumente` (nur Datei-, Ablage-, Beleg- und Unterlagen-Inhalte, Mails, Termine und Mieternamen im Klartext).

**Rücktausch.** Vor jedem Werkzeugaufruf (DealPilot und Hub, lesend und schreibend) werden nummerierte Platzhalter in den Argumenten durch den Klartext ersetzt. Bleibt danach ein Platzhalter stehen (unbekannt, abgelaufen, oder ein Einbahn-Platzhalter wie `[Name]` aus der Unterlagen-Auswertung), wird der Aufruf mit `isError` abgewiesen und der Hub gar nicht gerufen. `entwurf_senden` bekommt beim Hub nur die Entwurfs-ID, deshalb prüft DealPilot die Argumente, der Hub prüft vor dem Senden Betreff, Text und Empfänger selbst (zweite Sicherung, Hub 0.33.4).

**Zuordnung** nur im Speicher des Backends, je Nutzer und Connector-Zugang, verfällt zwei Stunden nach dem letzten Zugriff und bei jedem Neustart. Nie in die Datenbank, nie ins Protokoll, nie an Claude. Andere Inhaltsarten des Hubs (Bilder, Dateien) gehen nicht an Claude.

**Grenze.** Regeln finden Muster, keine Menschen. Ein Name ohne Signal bleibt stehen, auch in einem Dateinamen der Ablage.

## Ablage-Link: gemessen und entschieden

Bis v5890 legte `ablage_datei_link` die Datei unter `GET /mcp/datei/:token` ab, 15 Minuten, ohne Anmeldung. Das ist ein Inhaber-Link: wer ihn hat, lädt die Datei, auch Claude selbst mit einem Abruf-Werkzeug. Ein Mietvertrag oder Kontoauszug ginge so ungeschwärzt an Anthropic, und PDF- oder Bild-Inhalte lassen sich auf dem Server nicht zuverlässig schwärzen. **Entscheidung:** das Werkzeug liefert nur noch Name, Ordner, Art, Jahr, Datum und den Weg in DealPilot (Fenster Unterlagen einlesen, Reiter Ablage). `pdf_erstellen` bleibt als Link: das sind die eigenen Auswertungen des Nutzers, keine Unterlagen Dritter.

## Logo und Kontakt

`initialize`: `serverInfo {name: "DealPilot", title: "DealPilot", version: "5900", websiteUrl: "https://dealpilot.immo", icons: [dp-pwa-192.png, dp-pwa-512.png]}` (Feld `icons` nach MCP 2025-11-25, die Version ist in die Liste aufgenommen). Instruktionen nennen die Bereiche des Kontos, den Weg zu einem fehlenden Bereich ohne Preise, die Platzhalter-Regel und info@dealpilot.immo. OAuth-Metadaten: `service_documentation`, `op_policy_uri`, `op_tos_uri` bzw. `resource_documentation`, `resource_policy_uri`, `resource_tos_uri` auf `dealpilot.immo/api.html`, `/datenschutz.html`, `/agb.html` (vorher zeigte die Doku auf ein nicht vorhandenes `/fuer-entwickler.html`). Zustimmungsseite mit dem quadratischen DealPilot-Logo (vorher das breite Rahmenlogo in 44 × 44 gestaucht).

## Nachweise

- `node tools/mcp-pruefen.mjs`: 88 Punkte grün, darunter gegen einen nachgebauten Hub auf 127.0.0.1: Signatur, 401, 404, 503, Zeitüberschreitung, Ausfall (DealPilot bleibt), Produktfeld und Linien, leere Liste, nur DealPilot, nur Hub, beides, keins, kleinere Linie, Abo-Wechsel nach Ablauf des Zwischenspeichers, Plan-Wechsel sofort, `MCP_HUB_MIN_PLAN`, `isError` bei nicht erlaubtem Werkzeug, Pseudonymisierung der Hub-Antwort, Rücktausch „Hallo [Name n]“ → „Hallo Paula Muster“ beim Hub, unbekannter und abgelaufener Platzhalter ohne Hub-Aufruf abgewiesen, Entwurf-ID `n_0521123456Xy` unverändert. Gegenprobe von Hand: Pseudonymisierung abgeschaltet → 3 Punkte rot.
- `node tools/mcp-schwaerzen-pruefen.mjs`: 61 Punkte grün (Ersetzen, Gegenproben, Rücktausch, Stufen, abgeschwächte Kopien des Moduls werden rot).
- `node tools/mcp-pruefen.mjs --live` gegen Staging: 145 Punkte grün, darunter initialize mit Name, Titel, websiteUrl und beiden Logos (abgerufen, PNG), Instruktionen mit Kontakt, Free nur `hilfe_suchen` und `pakete_und_preise`, `objekte_liste` bei Free gesperrt, mit Pro-Testphase alle Werkzeuge, ohne `HUB_MCP_SECRET` kein `hub_`. Testkonten danach 0.
- `vorschau-pruefen` SAUBER, `buster-ebenen-pruefen` SAUBER.
- Staging: Migration 140 angewendet, `HUB_MCP_SECRET` leer (wie festgelegt). Der echte Hub wurde nicht angesprochen.

Offen als Abnahmepunkt: die Zustimmungsseite mit Hub-Hinweis im Browser (braucht ein verknüpftes Konto mit Secret, also erst auf Prod) und der Ende-zu-Ende-Lauf mit dem echten Hub.

## Einrichtung für Marcel

1. Einen Wert für das Secret festlegen (mindestens 32 zufällige Zeichen) und im Makler-Hub als `HUB_MCP_SECRET` eintragen.
2. **Produktion:** in `/opt/dealpilot/.env` auf `157.90.117.167` die Zeile `HUB_MCP_SECRET=<derselbe Wert>` ergänzen. `MAKLERHUB_MCP_URL` nur setzen, wenn der Hub umzieht. **Staging bleibt ohne Secret.**
3. Backend neu erzeugen, damit die Umgebung ankommt: `docker compose -f docker-compose.prod.yml up -d --force-recreate backend` (nach dem Rollout von v5900, Migration 140 läuft dabei mit). Kontrolle ohne den Wert zu zeigen: `docker exec dealpilot-backend sh -c 'test -n "$HUB_MCP_SECRET" && echo gesetzt'`.
4. Im Makler-Hub mit dem Inhaberkonto „Mit DealPilot verknüpfen“ bzw. „Mit DealPilot anmelden“, falls noch nicht geschehen.
5. In Claude unter Einstellungen › Connectors DealPilot trennen und neu verbinden (oder einen neuen Chat öffnen). Danach erscheinen die `hub_`-Werkzeuge, und Claude nennt in den Instruktionen beide Bereiche.
6. Optional: `MCP_SCHWAERZEN=dokumente`, wenn Mails und Termine im Klartext an Claude gehen sollen, `MCP_HUB_MIN_PLAN=investor`, wenn die Hub-Werkzeuge doch an einen DealPilot-Mindestplan gebunden sein sollen.
