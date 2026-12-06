# DealPilot in ChatGPT verbinden (Abnahme für Marcel)

Stand 06.12.2026, Paket chatgpt-1. Derselbe Server wie für Claude, keine zweite Werkzeugschicht.

| | Adresse |
|---|---|
| Staging (zuerst testen) | `https://app.staging.dealpilot.immo/mcp` |
| Produktion (erst nach Abnahme ausgerollt) | `https://app.dealpilot.immo/mcp` |

## Was du brauchst

- **ChatGPT im Browser am Rechner** (chatgpt.com). Das Einrichten geht laut OpenAI nur im Web, nicht in der App.
- **Einen passenden ChatGPT-Tarif** (Stand OpenAI-Hilfe 06.12.2026, „Developer mode and MCP apps in ChatGPT“):
  - **Business, Enterprise, Edu:** voller Umfang, auch schreibende Werkzeuge (Objekt anlegen, Felder ändern, PDF). Anlegen dürfen dort nur **Admins und Inhaber** des Arbeitsbereichs (Recht „Create plugins with MCPs“ unter Arbeitsbereich-Einstellungen).
  - **Pro:** eigene MCP-Server nur mit Lese- und Abrufrechten. Lesen, rechnen, Hilfe gehen, Anlegen und Ändern nicht.
  - **Plus, Go, Free:** in der aktuellen Hilfe nicht genannt. Ältere Berichte (Okt. 2025) nannten Plus mit Developer Mode. Ausprobieren, sonst geht es mit Plus nicht.
- Dein DealPilot-Konto auf Staging (dein Admin-Konto genügt, die Vorschau „mcp“ ist für Admins frei).

## Schritte

1. chatgpt.com öffnen und anmelden.
2. **Neue Oberfläche:** links **Plugins** öffnen, auf das **Plus** klicken, **Add custom MCP server** wählen.
   **Ältere Oberfläche:** Einstellungen › **Apps** (bzw. „Apps & Connectors“) › **Erweiterte Einstellungen** › **Developer Mode** einschalten, Warnhinweis bestätigen, dann daneben **Create** bzw. **App erstellen**.
3. Name **DealPilot**, Beschreibung z. B. „Immobilien-Kennzahlen, Deal-Score und Bewertung aus meinem DealPilot-Konto“.
4. Unter **Connection** bzw. **MCP Server URL** die Adresse oben eintragen (Staging zuerst), **mit `/mcp` am Ende**.
5. **Authentication: OAuth**. Client-ID und Secret **leer lassen** (ChatGPT registriert sich selbst, Dynamic Client Registration).
6. Den Risikohinweis bestätigen („I understand and want to continue“) und **Create as a plugin** bzw. **Create**.
7. ChatGPT öffnet DealPilot: **„ChatGPT möchte sich mit deinem DealPilot verbinden“**. Falls nicht angemeldet, im neuen Tab anmelden, die Seite geht von selbst weiter. Details lesen, Häkchen setzen (Unterlagen-Inhalte nur, wenn du willst), **Zugriff erlauben**.
8. Zurück in ChatGPT: die Werkzeugliste erscheint. In einem **neuen Chat** über das **Plus** im Eingabefeld **DealPilot** auswählen (bzw. „Developer Mode“ und dann DealPilot).

## Was du prüfen solltest

| Prüfung | Erwartung |
|---|---|
| „Zeig mir meine Objekte“ | Liste aus DealPilot, ChatGPT fragt beim ersten Mal, ob es das Werkzeug nutzen darf |
| „Wie ist der Deal-Score von Objekt …?“ | Zahl und Stufe wörtlich (Sehr gut, Gut, Solide, Schwach, Kritisch), wenn möglich mit Ansicht (Karte im Chat) |
| „Mach einen Quick-Check: 300.000 €, 1.500 € Kaltmiete …“ | Quick-Check mit Ansicht. Wenn die Ansicht fehlt und nur Text kommt: notieren, kein Fehler im Ablauf |
| „Leg ein Objekt an …“ (nur Business/Enterprise/Edu) | ChatGPT fragt nach Bestätigung (Schreibaktion), danach fragt DealPilot noch einmal mit Vorschau. Erst nach deinem Ja wird angelegt |
| „Erstelle ein PDF“ | Link, 15 Minuten gültig |
| In DealPilot › Einstellungen › Konto | Verbindung heißt **„ChatGPT · DealPilot“** (oder „ChatGPT“), Trennen funktioniert, danach meldet ChatGPT „nicht angemeldet“ |

## Was ChatGPT anders macht als Claude

- **Doppelte Rückfrage bei Schreibaktionen:** ChatGPT fragt bei jedem Werkzeug ohne `readOnlyHint` selbst nach, DealPilot fragt zusätzlich mit Vorschau. So gewollt, nichts wird ohne dein Ja geschrieben.
- **Nur Web**, kein Einrichten in der App. Ob ein im Web verbundenes Plugin danach in der ChatGPT-App nutzbar ist, sagt OpenAI nicht eindeutig. Bitte einmal ausprobieren.
- **Werkzeugliste aktualisieren:** nach einem neuen Rollout im Plugin auf **Refresh** klicken, dann einen neuen Chat öffnen.
- **Instruktionen:** ChatGPT liest von den Server-Anweisungen verlässlich nur die ersten 512 Zeichen. Die Kernregeln stehen dort vorn.
- **Ansichten (Karten im Chat):** DealPilot liefert sie im offenen Format „MCP Apps“, das ChatGPT laut OpenAI ebenfalls darstellt. Unsere Ansichten sprechen zusätzlich `window.openai`. Ob jede Ansicht in ChatGPT gleich aussieht, ist der wichtigste Abnahmepunkt.

## Wenn etwas nicht geht

| Meldung | Ursache, Weg |
|---|---|
| „DealPilot für Claude und ChatGPT ist für dieses Konto noch nicht freigeschaltet“ | Vorschau „mcp“ für das Konto aus (auf Staging Admin nutzen) |
| ChatGPT zeigt „invalid_client“ | Plugin löschen und neu anlegen (neue Registrierung) |
| Keine Schreibwerkzeuge sichtbar oder nutzbar | Tarif Pro/Plus, siehe oben |
| Anmeldung startet nicht | Adresse ohne `/mcp` eingetragen |

Fragen und Rückmeldung an Claude mit Bildschirmfoto und Uhrzeit, das Protokoll (`mcp_protokoll`) zeigt dann Werkzeug und Zeit, ohne Inhalte.

Quellen: developers.openai.com/apps-sdk/build/auth, developers.openai.com/apps-sdk/mcp-apps-in-chatgpt, developers.openai.com/apps-sdk/deploy/connect-chatgpt, developers.openai.com/api/docs/guides/developer-mode, help.openai.com/en/articles/12584461 (alle abgerufen 06.12.2026).
