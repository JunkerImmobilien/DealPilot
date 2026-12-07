# v6360 · Makler-Werkzeuge des Hubs im DealPilot-Connector

Stand 06.12.2026. Staging ausgerollt (Backend neu gebaut), **Prod nicht angefasst**. Der echte Hub, Dropbox Sign und echte Mails
wurden nie gerufen, es wurden keine Vorgänge angelegt. Grundlage: Makler-Hub 0.46.0 (`server/maklerwerkzeuge.js`,
`signaturanfrage.js`, `vorhaben.js`, im Hub-Repo gelesen, nicht geändert).

> Nummer: geplant war v6340. Die war beim Rebase schon vergeben (Dokumente-Explorer, `13f95db8a`), deshalb v6360.

## 1 · Messung vorher

| Frage | Befund |
|---|---|
| Wie reicht `mcpHub.js` durch? | Dynamisch: `tools/list` beim Hub je Konto (5 min Zwischenspeicher), Vorsilbe `hub_`, Rechte beim Hub. Schwärzung aller Hub-Ergebnisse (`mcpSchwaerzen`, Stufe „alles“). Tor mit Einmal-Token nur für `destructiveHint` bzw. `TOR_IMMER` (bisher nur `entwurf_senden`). |
| Woher kommt die Linie Makler? | `zusatzService.flowLinienHerkunft`: Plan-Merkmal `flow_linien` bzw. `makler_hub` ∪ Zusatz `flow`, minus Abwahl des Kunden (`hub_linien_setzen`). Der Hub übernimmt sie über `GET /hub/konto` (`paket.flow_linien`). |
| Liste fest oder dynamisch? | Dynamisch. Neue Hub-Werkzeuge erscheinen ohne Änderung bei DealPilot. |
| **Lücke im Hub 0.46.0** | `unterschrift_anfordern`, `unterschrift_status` und `vorhaben_bestaetigen` listet der Hub **ohne** Linienprüfung (`assistent.js` Z. 616 bis 618, außerhalb von `maklerwerkzeuge.werkzeuge()`). Ohne Eingriff hätte jedes Hub-Konto sie im Connector gesehen. |
| **Doppelte Rückfrage** | `vorhaben_bestaetigen` trägt `sendet` → `destructiveHint`. Ablauf vorher: Vorhaben (Frage 1) → Ja → `hub_vorhaben_bestaetigen` → DealPilot-Tor ohne Token (Frage 2). |

## 2 · Was gebaut ist

**Neues Modul `backend/src/services/mcp/makler.js`**, verdrahtet in `mcpRpc.js`.

- **Freischaltung:** 14 Namen (`vorgaenge`, `vorgang`, `interessenten`, `bewertungen`, `unterschrift_status`, `notiz_speichern`,
  `vorgang_anlegen`, `interessent_erfassen`, `interessent_verschieben`, `vorgang_aktion`, `bewertung_anstossen`,
  `unterschrift_anfordern`, `dokumente_entwerfen`, `vorhaben_bestaetigen`) stehen nur in `tools/list`, wenn die Linie `makler`
  wirksam ist, und jeder Aufruf prüft sie neu, **bevor** der Hub gerufen wird. Unabhängig davon, was der Hub listet.
- **Eine Rückfrage:** Trägt ein Hub-Ergebnis ein Vorhaben (`vh:…`), stellt DealPilot sofort das Einmal-Token für
  `hub_vorhaben_bestaetigen {id}` aus und hängt `naechster_aufruf` an (auch als Text, Claude liest `content`). Nach dem Ja geht
  genau dieser Aufruf ohne zweite Frage durch. Ohne Token, mit anderer id oder ein zweites Mal: nichts. Die Rückfrage des Tors
  zeigt dann den Text des Vorhabens. `vorhaben_bestaetigen` steht in `TOR_IMMER`, auch falls der Hub das Kennzeichen verliert.
  Gleiches Muster für `dokumente_entwerfen` → Token für `hub_entwurf_senden {id}`.
- **Unterschrift:** Argumente gehen unverändert durch (alle N Dokument-IDs). Das Vorhaben bekommt eine Vorschau
  (Zahl der Dokumente, Unterzeichner, Dropbox Sign). Höchstens 6 Unterzeichner und 20 Dokumente prüft der Hub.
- **Schwärzung:** wie alle Hub-Werkzeuge, dazu drei Ergänzungen in `mcpSchwaerzen.js`:
  `name` in Personenlisten (`interessenten`, `unterzeichner`, …) ist immer eine Person, auch ein einzelnes Wort, außer Firmen;
  `bekannteErsetzen()` ersetzt jeden schon zugeordneten Klartext auch in Fließtext und Freitextfeldern (der Hub schreibt
  „Nr. 3 EFH, Paula Muster“ ohne Signal); Personen aus schreibenden Argumenten (Vorgang anlegen, Interessent erfassen,
  Unterzeichner) und aus Titeln („Bewertungsanfrage von …“) werden vor der Antwort eingetragen.
  Objektanschriften Dritter erscheinen als `[Anschrift n]` (bestehende Regel, wie überall).
- **Ansicht `ui://dealpilot/makler-v6360.html`** (Claude und ChatGPT, `openai/outputTemplate`, `openai/widgetDomain`) an
  `hub_vorgaenge`, `hub_vorgang`, `hub_unterschrift_status`:
  Vorgangsliste mit Schritt und Status · Vorgang mit Eigentümer, nächsten Schritten, Dokumenten mit Unterschrift-Stand
  (holt `unterschrift_status {vorgang}` dazu), Interessenten in Board-Spalten, Notizen, Entwürfen · Unterschrift als Matrix
  Dokumente × Unterzeichner. **„Vollständig“ nur, wenn alle Unterzeichner unterschrieben haben** und der Hub die Anfrage als
  unterschrieben meldet. Meldet der Hub „unterschrieben“, obwohl einer fehlt, zeigt DealPilot „offen“ mit Hinweis.
  Knöpfe der Aktionen schicken nur eine Nachricht in den Chat (Ausführen geht immer über das Vorhaben).
- Anleitung (`initialize`) nennt die Linie Makler nur mit Linie. `SERVER_VERSION` 6360.

## 3 · Prüfer

| Prüfer | Ergebnis |
|---|---|
| `tools/mcp-makler-pruefen.mjs` (neu) | 94 grün (A Liste, B ohne Linie, C Vorhaben, D 4 Dokumente, E Ansichten, F Schwärzung, G Entwurf, H statisch, I Chrome) |
| `… --live` | 6 grün im Staging-Container: echtes Konto mit und eines ohne Linie makler (nur lesend), Hub im Prozess nachgebaut |
| `hub-linien-pruefen` | 35 grün, neu M: ohne Makler-Linie keine Makler-Werkzeuge (Plan, Abwahl, Zusatz), Gegenprobe rot |
| `mcp-bestaetigung-pruefen` | 79 grün, neu E3: `vorhaben_bestaetigen` immer durchs Tor, Token am Vorhaben gilt genau für `{id}` |
| `mcp-visuell-pruefen` | 176 grün, neu: drei Makler-Werkzeuge tragen die Ansicht, lesbar über `resources/read` |
| `flow-zugang`, `mcp-pruefen`, `mcp-werkzeuge`, `mcp-chatgpt`, `vorschau`, `mcp-schwaerzen`, `mcp-postfach`, `mcp-tagesplan`, `mcp-dokumente`, `hub-dp`, `mcp-integrationen`, `mcp-gefuehrt` | alle RC=0 |

Bilder (eigener Headless-Chrome, eigenes Profil, gestellte Daten): `Dateien/MCP/v6360/makler-{liste,vorgang,unterschrift}-{1280,390,390-dunkel}.png`.

## 4 · Grenzen, ehrlich

- **Staging hat kein `HUB_MCP_SECRET`** (bekannt seit v6140). Auf Staging erscheinen die Hub-Werkzeuge deshalb gar nicht, auch
  nicht mit Linie Makler. Gemessen wurde mit nachgebautem Hub (lokal und im Container). Die echte Abnahme braucht entweder ein
  Staging-Secret beim Hub oder Prod.
- Ein Name ohne Signal, der nur im Freitext einer Notiz steht und nirgends als Feld vorkam, bleibt stehen (Grenze der Regeln,
  wie bisher).
- Je Dropbox-Sign-Anfrage unterschreibt ein Unterzeichner alle Dokumente in einem Gang; die Matrix leitet die Zelle deshalb aus
  dem Stand des Unterzeichners ab. Liefert der Hub später einen Stand je Dokument und Unterzeichner, gehört er in `anfrageForm()`.

## 5 · Abnahme für Marcel

1. Prod-Rollout (stehende Freigabe) oder Staging-Secret beim Hub. Danach Claude bzw. ChatGPT neu laden.
2. Konto **mit** Linie Makler (Admin › Nutzer › Zusätze › Flow, Linie Makler, oder Plan mit `makler_hub`):
   „Zeig meine Vorgänge“ → Liste mit Schritt und Status. Vorgang antippen → Dokumente mit Unterschrift-Stand, Interessenten in Spalten.
3. „Lege einen Vorgang für Paula Muster an …“ → genau **eine** Frage (das Vorhaben), nach „ja“ angelegt, keine zweite Frage.
4. „Lass Dokumente A, B, C, D von zwei Personen unterschreiben“ (Dropbox Sign im Hub im Testmodus) → Vorhaben nennt 4 Dokumente
   und 2 Unterzeichner, nach „ja“ eine Anfrage. „Stand der Unterschriften“ → Matrix 4 × 2, „Offen, 0 von 2“, erst „Vollständig“,
   wenn beide unterschrieben haben.
5. Konto **ohne** Linie Makler (oder Linie abgewählt mit `hub_linien_setzen`): keines der Makler-Werkzeuge in der Liste, ein alter
   Chat mit `hub_vorgaenge` bekommt „gehört zur Linie Makler … nicht freigeschaltet“.
6. Namen im Chat erscheinen als `[Name 1]`, `[E-Mail 1]`, beim Ausführen setzt DealPilot den Klartext ein.

## 6 · Für den Hub (andere Sitzung)

`unterschrift_anfordern`, `unterschrift_status` und `vorhaben_bestaetigen` sollten im Hub selbst hinter `LI.hat('makler')` stehen
(heute `assistent.js` Z. 616 bis 618). DealPilot filtert sie bereits, für den Telegram- bzw. Sprachweg des Hubs gilt das nicht.

## 7 · Nachtrag v6360b · Unterschrift für alle Linien

Marcels Vorgabe nach Abstimmung mit dem Hub: Die Unterschrift gilt für ALLE Linien, denn Privat und Investor brauchen ebenso
unterschriebene Dokumente (Kaufangebote, Amtspapiere). Deshalb:

- `hub_unterschrift_anfordern`, `hub_unterschrift_status` und `hub_vorhaben_bestaetigen` erscheinen für jedes Konto mit Hub,
  ohne Prüfung der Linie Makler (`makler.LINIENFREI`, `makler.brauchtLinie()`). Einmal-Token, Tor und destructiveHint bleiben.
- Die übrigen 11 Makler-Werkzeuge bleiben hinter der Linie Makler (Liste und jeder Aufruf). Der Hub liefert sie ohne Linie ohnehin
  nicht, auch nicht für Telegram und Sprache. Abschnitt 6 (Bitte an den Hub) ist damit hinfällig.
- Die Matrix-Ansicht der Unterschrift läuft auch ohne Linie (ohne Absprung in die Vorgänge, weil `hub_vorgang` dann fehlt).
- Die Anleitung nennt ohne Linie die Unterschrift über Dropbox Sign mit dem Vorhaben-Ablauf.
- Prüfer: `mcp-makler-pruefen` 101 grün (ohne Linie genau diese 3, die 11 fehlen, Unterschrift mit Token und Matrix ohne Linie,
  Gegenprobe), `hub-linien-pruefen` 36 grün (M angepasst, Gegenprobe „Unterschrift wieder nur mit Linie Makler“ rot).
