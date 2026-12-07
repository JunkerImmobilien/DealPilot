# ENTWURF · Datenschutzerklärung Abschnitt 6a mit ChatGPT (OpenAI)

**Stand 07.12.2026 · nicht veröffentlicht · keine Rechtsberatung.** Dieser Text ist ein Formulierungsvorschlag auf Grundlage des Codes und der öffentlich einsehbaren Seiten von OpenAI. Er ersetzt keine anwaltliche Prüfung. `frontend/datenschutz.html` ist **nicht** geändert. Einfügen erst nach Marcels Abnahme, mit neuer Fassungsnummer (Vorschlag 1.16) und neuem Datum in Kopf (Z. 95) und Fuß (Z. 573).

Auftrag: Marcel 07.12.2026 „ja“ zum Entwurf eines Absatzes zur Nutzung über ChatGPT. Vorlage: `Dateien/MCP/DATENSCHUTZ-ENTWURF.md` (Absatz „Verbindung mit ChatGPT“, chatgpt-1, 06.12.2026).

**Anrede:** Der Auftrag nennt die Du-Form. Gemessen nutzt die gesamte `datenschutz.html` und auch Abschnitt 6a die **Sie-Form** („Sie können Ihr DealPilot-Konto …“, Z. 225). Der Entwurf bleibt deshalb bei **Sie**, damit die Erklärung in sich einheitlich ist. Die Du-Fassung in `DATENSCHUTZ-ENTWURF.md` war nur der Arbeitsentwurf.

**Warum es eilt:** Der ChatGPT-Connector (chatgpt-1, Commit `c4a2bc495`) ist auf `origin/main` und damit auf Produktion (gemessen: `git merge-base --is-ancestor c4a2bc495 origin/main` = ja). Die App zeigt unter Start die Wahl „Claude oder ChatGPT“ (start-ki-1). Abschnitt 6a nennt aber nur Claude. Ein ChatGPT-Nutzer auf Prod findet seinen Datenfluss in der Erklärung heute nicht.

---

## 1 · Vorschlag: Vorher und Nachher

**Aufbau:** Ein gemeinsamer Abschnitt 6a für beide Anbieter statt 6a/6b. Begründung: Werkzeuge, Platzhalter, Bestätigung, Protokoll und Trennen sind im Code für beide Anbieter **derselbe** Weg (ein Server `/mcp`, `mcpZugang.js` Z. 104 bis 105: „Derselbe Server, dieselben Werkzeuge, dieselbe Schwärzung“). Getrennt ist nur, wer die Daten danach verarbeitet. Zwei Abschnitte würden sechs gleiche Absätze doppeln und auseinanderlaufen. Nur Absatz (2) wird je Anbieter geteilt.

Der Anker `id="claude"` bleibt (Link aus `frontend/landing/claude-chatgpt.html` Z. 332), dazu kommt `id="chatgpt"` am neuen Unterabsatz.

### Überschrift und Kasten

**Vorher**
> **6a. Verbindung mit Claude (Anthropic)**
>
> **Freiwillige Zusatzfunktion.** Sie können Ihr DealPilot-Konto auf eigenen Wunsch mit Claude verbinden, dem KI-Assistenten der Anthropic, PBC (548 Market Street, San Francisco, CA 94104, USA, in der EU vertreten durch Anthropic Ireland, Limited). Die Verbindung richten Sie selbst in Ihrem Claude-Konto ein und bestätigen sie in DealPilot ausdrücklich. Ohne diesen Schritt werden keine Daten an Claude übermittelt.

**Nachher**
> **6a. Verbindung mit Claude (Anthropic) und ChatGPT (OpenAI)**
>
> **Freiwillige Zusatzfunktion.** Sie können Ihr DealPilot-Konto auf eigenen Wunsch mit einem KI-Assistenten verbinden: mit Claude, dem Assistenten der Anthropic, PBC (548 Market Street, San Francisco, CA 94104, USA, in der EU vertreten durch Anthropic Ireland, Limited), oder mit ChatGPT, dem Assistenten der OpenAI (für Nutzer im Europäischen Wirtschaftsraum und in der Schweiz die OpenAI Ireland Limited, 1st Floor, The Liffey Trust Centre, 117-126 Sheriff Street Upper, Dublin 1, D01 YC43, Irland). Sie können auch beide verbinden. Die Verbindung richten Sie selbst in Ihrem Claude- bzw. ChatGPT-Konto ein und bestätigen sie in DealPilot ausdrücklich. Ohne diesen Schritt werden keine Daten an Claude oder ChatGPT übermittelt. Im Folgenden heißt der verbundene Assistent „KI-Assistent“.

### (1) Was der KI-Assistent abruft und tun kann

**Vorher**
> Solange die Verbindung besteht, ruft Claude auf Ihre Anfrage hin Daten aus Ihrem DealPilot-Konto ab: Objekte und ihre Angaben, Kennzahlen und Bewertungen, Steuerwerte, Dateinamen der Ablage und, wenn Sie es eigens erlauben, die beim Einlesen gespeicherten Inhalte Ihrer Belege und Unterlagen (siehe Absatz 4). Claude kann in Ihrem Auftrag Objekte anlegen, Angaben ändern und kostenpflichtige Berichte abrufen, Letzteres nur nach Ihrer ausdrücklichen Bestätigung. Daten in DealPilot lassen sich über diese Verbindung nicht löschen. Welche Funktionen Claude nutzen kann, richtet sich nach Ihrem DealPilot-Paket.

**Nachher**
> Solange die Verbindung besteht, ruft der KI-Assistent auf Ihre Anfrage hin Daten aus Ihrem DealPilot-Konto ab: Objekte und ihre Angaben einschließlich der Objektfotos für die Anzeige im Chat, Kennzahlen und Bewertungen, Steuerwerte, Dateinamen der Ablage und, wenn Sie es eigens erlauben, die beim Einlesen gespeicherten Inhalte Ihrer Belege und Unterlagen (siehe Absatz 4). Der KI-Assistent kann in Ihrem Auftrag Objekte anlegen, Angaben ändern und kostenpflichtige Berichte abrufen. Jede dieser Aktionen führt DealPilot erst aus, nachdem Sie sie im Chat ausdrücklich bestätigt haben. Daten in DealPilot lassen sich über diese Verbindung nicht löschen. Welche Funktionen der KI-Assistent nutzen kann, richtet sich nach Ihrem DealPilot-Paket und bei ChatGPT zusätzlich nach Ihrem ChatGPT-Tarif (in manchen Tarifen lässt OpenAI nur das Lesen zu).

### (2) Verarbeitung beim Anbieter des KI-Assistenten

**Vorher**
> **(2) Verarbeitung bei Anthropic**
> Die abgerufenen Daten verarbeitet Anthropic als eigener Anbieter unter Ihrem Claude-Konto und nach den dort vereinbarten Bedingungen und der Datenschutzerklärung von Anthropic. Darauf haben wir keinen Einfluss. Eine Übermittlung in die USA ist möglich. Bereits an Claude übermittelte Daten löschen Sie in Ihrem Claude-Konto.

**Nachher**
> **(2) Verarbeitung beim Anbieter des KI-Assistenten**
>
> **Claude.** Die abgerufenen Daten verarbeitet Anthropic als eigener Anbieter unter Ihrem Claude-Konto und nach den dort vereinbarten Bedingungen und der Datenschutzerklärung von Anthropic. Darauf haben wir keinen Einfluss. Eine Übermittlung in die USA ist möglich. Bereits an Claude übermittelte Daten löschen Sie in Ihrem Claude-Konto.
>
> <span id="chatgpt"></span>**ChatGPT.** Die abgerufenen Daten verarbeitet OpenAI als eigener Anbieter unter Ihrem ChatGPT-Konto, nach den dort vereinbarten Bedingungen, der Datenschutzerklärung von OpenAI und den Einstellungen Ihres Kontos. Darauf haben wir keinen Einfluss. Nach den Angaben von OpenAI kann OpenAI Inhalte, die ChatGPT aus verbundenen Anwendungen abruft, in privaten Tarifen zum Training seiner Modelle nutzen, wenn in Ihrem Konto die Einstellung zur Verbesserung des Modells eingeschaltet ist. In den Tarifen für Unternehmen und Bildung geschieht das nach Angaben von OpenAI standardmäßig nicht. ChatGPT kann sich abgerufene Inhalte außerdem in seiner Erinnerungsfunktion merken. Nutzen Sie ChatGPT über ein Konto Ihres Arbeitgebers oder Ihrer Organisation, gelten deren Vertrag mit OpenAI und deren Einstellungen, und die Verwalter dieses Kontos können die Unterhaltungen einsehen. OpenAI verarbeitet Daten auch auf Servern außerhalb des Europäischen Wirtschaftsraums, insbesondere in den USA. Bereits an ChatGPT übermittelte Daten löschen Sie in Ihrem ChatGPT-Konto. Die Datenschutzerklärung von OpenAI finden Sie unter <a href="https://openai.com/policies/eu-privacy-policy">openai.com/policies/eu-privacy-policy</a>.
>
> Diese Verbindung ist von der KI-Verarbeitung in Ziffer 6 zu unterscheiden. Dort setzen wir OpenAI als unseren Auftragsverarbeiter ein. Bei der Verbindung mit ChatGPT entscheiden Sie selbst, Ihre Daten an Ihr eigenes ChatGPT-Konto zu geben, und OpenAI verarbeitet sie dort in eigener Verantwortung.

### (3) Platzhalter statt personenbezogener Daten

**Vorher**
> Bevor Inhalte an Claude gehen, ersetzt DealPilot personenbezogene Daten Dritter durch Platzhalter (zum Beispiel [Name 1], [E-Mail 1], [Mieter 1]) … Dateien Ihrer Ablage gibt DealPilot über diese Verbindung nicht heraus. Die Ersetzung arbeitet mit festen Regeln und kann nicht jeden Namen erkennen, etwa einen Namen ohne Anrede in einem Dateinamen.

**Nachher** (nur „an Claude“ wird „an den KI-Assistenten“, sonst Wort für Wort gleich)
> Bevor Inhalte an den KI-Assistenten gehen, ersetzt DealPilot personenbezogene Daten Dritter durch Platzhalter (zum Beispiel [Name 1], [E-Mail 1], [Mieter 1]): Namen, Mailadressen, Telefonnummern, Bankverbindungen, Steuernummern, Geburtsdaten und Anschriften Dritter in Unterlagen, Objektdaten und Mails. Erst beim Ausführen in DealPilot bzw. im Hub werden die echten Angaben wieder eingesetzt. Die Zuordnung von Platzhalter und Klartext hält DealPilot nur im Arbeitsspeicher, je Nutzer und Verbindung, und löscht sie zwei Stunden nach dem letzten Abruf. Dateien Ihrer Ablage gibt DealPilot über diese Verbindung nicht heraus. Die Ersetzung arbeitet mit festen Regeln und kann nicht jeden Namen erkennen, etwa einen Namen ohne Anrede in einem Dateinamen.

### (4) Inhalte von Belegen und Unterlagen

**Vorher**
> … gibt DealPilot nur an Claude, wenn Sie das bei der Verbindung mit einem eigenen Häkchen erlauben. Es ist zunächst aus und lässt sich jederzeit unter Einstellungen › Konto › „Mit Claude verbunden“ ändern. Auch diese Inhalte gehen nur mit Platzhaltern an Claude. Die Dateien selbst und ihr vollständiger Text gehen nie an Claude.

**Nachher**
> Was DealPilot beim Einlesen Ihrer Belege, Rechnungen, Verträge und Unterlagen gespeichert hat (Posten, Beträge, Summen, Vertragsdaten, Auswertung), gibt DealPilot nur an den KI-Assistenten, wenn Sie das bei der Verbindung mit einem eigenen Häkchen erlauben. Das Häkchen gilt je Verbindung, also für Claude und ChatGPT getrennt. Es ist zunächst aus und lässt sich jederzeit unter Einstellungen › Konto › „Mit Claude verbunden“ ändern, wo auch Ihre Verbindungen mit ChatGPT stehen. Auch diese Inhalte gehen nur mit Platzhaltern an den KI-Assistenten. Die Dateien selbst und ihr vollständiger Text gehen nie an den KI-Assistenten.

### (5) Hub der Junker Solution

**Vorher / Nachher:** Im ersten Absatz „Anfragen von Claude“ → „Anfragen des KI-Assistenten“ und „gehen nur mit Platzhaltern an Claude“ → „gehen nur mit Platzhaltern an den KI-Assistenten“. Der Absatz „Assistent des Hubs“ bleibt unverändert (er betrifft OpenAI als Auftragsverarbeiter des Hubs, nicht ChatGPT).

### (6) Was wir speichern

**Vorher**
> Zur Verbindung speichern wir nur, welcher Client verbunden ist, wann er zuletzt zugegriffen hat und je Abruf das Werkzeug, die Uhrzeit und ob er gelang, ohne Inhalte. Zugangsschlüssel liegen nur als Prüfsumme vor. Für jede Verbindung speichern wir außerdem den Zeitpunkt, zu dem Sie die Details und Bestimmungen bestätigt haben, und ob Sie das Lesen von Belegen und Unterlagen erlaubt haben.

**Nachher**
> Zur Verbindung speichern wir nur, welcher Client verbunden ist und ob es sich um Claude oder ChatGPT handelt, wann er zuletzt zugegriffen hat und je Abruf das Werkzeug, die Uhrzeit und ob er gelang, ohne Inhalte. Zugangsschlüssel liegen nur als Prüfsumme vor. Für jede Verbindung speichern wir außerdem den Zeitpunkt, zu dem Sie die Details und Bestimmungen bestätigt haben, und ob Sie das Lesen von Belegen und Unterlagen erlaubt haben.

### (7) Rechtsgrundlage

**Vorher**
> Art. 6 Abs. 1 lit. a DSGVO (Einwilligung) bzw. Art. 6 Abs. 1 lit. b DSGVO (Durchführung des Nutzungsvertrags auf Ihren Wunsch).

**Nachher** (Vorschlag, Wahl durch Anwalt, siehe Teil 4)
> Rechtsgrundlage für die Übermittlung an den von Ihnen verbundenen KI-Assistenten ist Art. 6 Abs. 1 lit. b DSGVO (Durchführung des Nutzungsvertrags auf Ihren Wunsch). Soweit Inhalte Ihrer Belege und Unterlagen übermittelt werden, beruht das zusätzlich auf Ihrer Einwilligung durch das eigene Häkchen (Art. 6 Abs. 1 lit. a DSGVO). Für die Übermittlung in Drittländer durch den Anbieter des KI-Assistenten ist dieser verantwortlich. OpenAI stützt sich nach eigenen Angaben auf Angemessenheitsbeschlüsse und die Standardvertragsklauseln der EU-Kommission.

### (8) Trennen und Widerruf

**Vorher**
> Sie können die Verbindung jederzeit unter Einstellungen › Konto › „Mit Claude verbunden“ trennen. Danach sind alle Zugänge sofort ungültig. Die Rechtmäßigkeit der bis dahin erfolgten Verarbeitung bleibt unberührt. Fragen zum Datenschutz: info@dealpilot.immo.

**Nachher**
> Sie können jede Verbindung jederzeit unter Einstellungen › Konto › „Mit Claude verbunden“ trennen, eine Verbindung mit ChatGPT dort am Eintrag „ChatGPT“. Danach sind alle Zugänge dieser Verbindung sofort ungültig. In ChatGPT können Sie die Anwendung zusätzlich in den Einstellungen unter Plugins trennen. Das Trennen löscht keine Daten, die bereits an Claude oder ChatGPT übermittelt wurden. Diese löschen Sie in Ihrem Claude- bzw. ChatGPT-Konto. Die Rechtmäßigkeit der bis dahin erfolgten Verarbeitung bleibt unberührt. Fragen zum Datenschutz: info@dealpilot.immo.

**Prüfung Kundentext:** Alle Nachher-Absätze ohne Gedankenstrich „–“ und ohne Semikolon (geprüft per grep über die Zitatzeilen dieser Datei). Keine Datenquelle und kein Bewertungspartner genannt.

---

## 2 · Tatsachen, auf die sich die Sätze stützen

Gelesen am Zweig `origin/staging` (`0cde73268`), 07.12.2026. Zeilennummern gelten für diesen Stand.

| Satz im Entwurf | Tatsache | Fundstelle |
|---|---|---|
| Ein gemeinsamer Abschnitt | Ein Server für beide, dieselben Werkzeuge, dieselbe Schwärzung | `backend/src/services/mcpZugang.js` Z. 104 bis 107, `backend/src/routes/mcpServer.js` Z. 26 bis 28 |
| „ob es sich um Claude oder ChatGPT handelt“ | Anbieter wird an der Rückleitung erkannt (`chatgpt.com`, `chat.openai.com`), Verbindungsname beginnt mit „ChatGPT“ | `mcpZugang.js` Z. 108 bis 120 (`anbieterAusRueckleitung`, `zugangsName`), Z. 159 (INSERT `mcp_zugaenge`) |
| Bestätigung in DealPilot, Nachweis der Zustimmung, Häkchen je Verbindung | `dokumente_lesen` und `bestimmungen_am` werden je Zugang gesetzt | `mcpZugang.js` Z. 155 bis 163 |
| Zugangsschlüssel nur als Prüfsumme | Codes und Token werden als SHA-256 gespeichert | `mcpZugang.js` Z. 23, 166 bis 168, 181 bis 184 |
| Protokoll ohne Inhalte | `mcp_protokoll` hält user_id, zugang_id, werkzeug, ok, ms | `mcpZugang.js` Z. 279 |
| „zuletzt zugegriffen“ | `zuletzt_at` an Zugang und Client | `mcpZugang.js` Z. 205, 247 |
| Trennen macht alle Zugänge sofort ungültig | `revoked_at` am Zugang und an allen Token | `mcpZugang.js` Z. 272 bis 273 |
| Platzhalter, Typen | Name, Mieter, E-Mail, Telefon, IBAN, BIC, Konto, Steuer-ID, Steuernummer, Anschrift, Geburtsdatum | `backend/src/services/mcpSchwaerzen.js` Z. 8 bis 10, Z. 40 |
| Zuordnung nur im Arbeitsspeicher, zwei Stunden | `RUHE_MS = 2 h`, Map im Prozess, nie DB | `mcpSchwaerzen.js` Z. 11 bis 12, 45, 54 bis 58 |
| Rücktausch beim Ausführen, Schwärzung der Ausgabe, für jeden Zugang gleich | `zuruecktauschen` vor dem Aufruf, `struktur`/`textOderJson` auf die Ausgabe, ohne Unterscheidung des Anbieters | `backend/src/services/mcpRpc.js` Z. 228, 248 bis 252 |
| Regelgrenze (Name ohne Signal bleibt) | ausdrücklich im Kopf | `mcpSchwaerzen.js` Z. 29 bis 30 |
| Eigene Objektanschriften bleiben stehen | „BLEIBT, mit Absicht … die Anschriften der EIGENEN Objekte“ | `mcpSchwaerzen.js` Z. 24 bis 26 |
| Dateien der Ablage nicht heraus | `ablage_datei_link` gibt `link: null` und den Hinweis „Aus Datenschutzgründen …“ | `backend/src/services/mcpWerkzeuge.js` Z. 181 bis 192, 715 bis 716 |
| Objektfotos für die Anzeige im Chat (neu im Text) | `objekte_liste` legt Fotos in `_meta` der Antwort für die Ansicht | `mcpRpc.js` Z. 286 bis 290 |
| Jede schreibende oder kostende Aktion erst nach Bestätigung | Einmal-Token je Werkzeug und Argumenten, erster Aufruf führt nie aus, in allen Kanälen | `backend/src/services/mcp/bestaetigung.js` Z. 3 bis 20 |
| Löschen in DealPilot nicht möglich | Werkzeuge nur mit `stufe` lesen (51) und schreiben (22), kein Lösch-Werkzeug von DealPilot gefunden (grep nach `loesch`, `entfern`, `delete` in Werkzeugnamen) | `mcpWerkzeuge.js`, `backend/src/services/mcp/*.js` |
| Funktionen je Paket | Grenze über Plan-Merkmale `mcp_lesen`/`_schreiben`/`_pdf`, ab Investor | `frontend/js/mcp-apps.js` Z. 234 bis 243, `wissen/2026-12-07.md` Z. 161 bis 164 |
| ChatGPT-Tarif: manche nur lesen | In der App gesagt: „In privaten Tarifen (Plus, Pro) … meist nur lesen und rechnen“ | `mcp-apps.js` Z. 259 |
| „verarbeitet OpenAI nach den Bedingungen deines ChatGPT-Kontos“ | Bestehender Satz in der App (gptSchritte) | `mcp-apps.js` Z. 260 |
| Datenschutz kurz im Verbindungsfenster | `datenschutzKurz()` nennt nur Claude und Anthropic (auch im Rückfall), Quelle `tools/claude-pilot-tabelle.mjs` `DATENSCHUTZ` | `mcp-apps.js` Z. 219 bis 224, `tools/claude-pilot-tabelle.mjs` Z. 376 bis 381 |
| Trennen-Ort in DealPilot | Einstellungen › Konto, Feld „Mit Claude verbunden“, ChatGPT-Verbindungen dort gelistet | `mcp-apps.js` Z. 21 bis 22, 42 |
| Kein Auslesen von Standort oder Gerätedaten, die ChatGPT mitsenden kann | Kein Lesen von `params._meta` (etwa `openai/userLocation`) im Server, nur `openai/widgetDomain` wird gesetzt | grep `userLocation|_meta` in `mcpRpc.js`, `mcpServer.js`: nur Z. 154 bis 158 und 286 |
| Abgrenzung zu Ziffer 6 | Ziffer 6 beschreibt OpenAI als Auftragsverarbeiter mit DPA für die API. Der AVV gilt nur für die API | `frontend/datenschutz.html` Z. 191 bis 220, `wissen/2026-12-06.md` Z. 67 |
| ChatGPT-Connector ist auf Prod | Commit chatgpt-1 ist Vorfahre von `origin/main` | `git merge-base --is-ancestor c4a2bc495 origin/main` |

---

## 3 · OpenAI als Empfänger, Drittland, Rechtsgrundlage, Trennen (mit Quellen)

Abgerufen am **07.12.2026** per WebFetch. Zitate auf Englisch wie auf den Seiten.

**Wer ist OpenAI hier?**
- Für Nutzer im EWR und in der Schweiz ist Verantwortlicher die **OpenAI Ireland Limited**, „1st Floor, The Liffey Trust Centre, 117-126 Sheriff Street Upper, Dublin 1, D01 YC43, Ireland“, außerhalb davon die OpenAI OpCo, LLC in San Francisco. Datenschutzbeauftragter: dpo@openai.com. Quelle: OpenAI EU Privacy Policy, https://openai.com/policies/eu-privacy-policy/ , „Updated: August 24, 2026“.
- Dieselbe Erklärung gilt **nicht** für Inhalte, die OpenAI „on behalf of customers of our business offerings, such as our API“ verarbeitet. Bei Konten von Unternehmen können „the administrators of that account“ Konto und Inhalte einsehen. Daraus folgt der Satz zu Konten des Arbeitgebers. Ob ChatGPT Business, Enterprise und Edu darunter fallen, nennt die Seite nicht ausdrücklich (siehe offene Punkte).
- Für verbundene Anwendungen sagt OpenAI: „Data shared with apps is handled according to each app’s terms of service and privacy policies.“ Quelle: OpenAI-Hilfe „Apps in ChatGPT“ (Connectors), https://help.openai.com/en/articles/11487775-connectors-in-chatgpt , Seite zeigt nur „Updated: 3 days ago“, abgerufen 07.12.2026. Für den Weg DealPilot → ChatGPT heißt das: Was DealPilot empfängt und herausgibt, regelt **unsere** Erklärung. Was OpenAI mit dem Abgerufenen tut, regelt OpenAIs Erklärung und das Konto des Nutzers.
- **Rollenbild des Entwurfs:** Der Nutzer verbindet selbst und löst jeden Abruf durch seine Anfrage aus. DealPilot übermittelt auf seine Weisung an sein eigenes ChatGPT-Konto. OpenAI ist dort eigener Verantwortlicher (Privatkonto) bzw. Auftragsverarbeiter der Organisation des Nutzers (Unternehmenskonto). OpenAI ist **nicht** Auftragsverarbeiter von DealPilot. Das ist dasselbe Bild wie bei Anthropic in 6a (2) und wie in `wissen/2026-12-06.md` Z. 67 festgehalten.

**Training und Erinnerung** (Quelle: Hilfe „Apps in ChatGPT“, oben)
- Business, Enterprise, Edu: „OpenAI does not use information accessed from apps to train models by default.“
- Free, Plus, Go, Pro: „OpenAI may use information accessed from apps to train our models if your ‚Improve the model for everyone‘ setting is on.“
- „ChatGPT may remember relevant information accessed from the app“, außer die Anwendung schränkt das ein.
- Die EU Privacy Policy nennt die Wahl, ob Inhalte zum Training genutzt werden, unter den Datenkontrollen.

**Drittlandübermittlung**
- OpenAI verarbeitet Daten auf Servern „located outside of the EEA, Switzerland and the UK“ und stützt sich auf Angemessenheitsbeschlüsse bzw. „the Standard Contractual Clauses as approved by the European Commission“. Das Data Privacy Framework nennt die Seite nicht. Quelle: EU Privacy Policy, oben.
- Technisch kommen die Abrufe an `/mcp` von Servern von OpenAI, nicht vom Gerät des Nutzers. Der Entwurf sagt deshalb „insbesondere in den USA“ und verweist für die Garantien auf OpenAI.

**Rechtsgrundlage**
- Entwurf: Art. 6 Abs. 1 lit. b DSGVO für die Übermittlung, die der Nutzer im eigenen Vertrag mit DealPilot anstößt, plus lit. a für Beleg-Inhalte (eigenes Häkchen). Die heutige Fassung nennt „lit. a bzw. lit. b“ ohne Zuordnung. Personenbezogene Daten Dritter (Mieter, Verkäufer) gehen als Platzhalter hinaus, für die Fälle, die die Regeln nicht erkennen, bräuchte es eine eigene Grundlage (vermutlich lit. f). Das ist offen.

**Trennen und Widerruf**
- In DealPilot: Einstellungen › Konto, Eintrag „ChatGPT“, setzt `revoked_at` an Zugang und allen Token (`mcpZugang.js` Z. 272 bis 273).
- In ChatGPT: „Users can disconnect apps from Settings > Plugins“, bzw. der Admin des Arbeitsbereichs deaktiviert die Anwendung. Was mit bereits geteilten Daten nach dem Trennen geschieht, sagt die Hilfeseite nicht. Quelle: Hilfe „Apps in ChatGPT“, oben.

**Tarife** (Quelle: OpenAI-Hilfe „Developer mode, apps and full MCP connectors in ChatGPT (beta)“, https://help.openai.com/en/articles/12584461-developer-mode-apps-and-full-mcp-connectors-in-chatgpt-beta , „Updated: 4 days ago“, abgerufen 07.12.2026): eigene MCP-Verbindungen für Business und Enterprise/Edu im Web, dort auch schreibend. Pro nur „read/fetch“. Auf dem Handy nicht. Die Verantwortung für hinzugefügte Anwendungen liegt laut Seite beim Kunden („verify that apps are appropriate for your organization“).

**Vorgaben von OpenAI an Anwendungen** (Quelle: https://developers.openai.com/apps-sdk/app-submission-guidelines , ohne Datum, abgerufen 07.12.2026): eine veröffentlichte Datenschutzerklärung mit Kategorien und Zwecken ist Pflicht für eingereichte Anwendungen (4.1), Datensparsamkeit (4.2a), keine „Government identifiers“ und keine Zugangsdaten verarbeiten (4.2b). Gilt für eine Einreichung im Verzeichnis, nicht für den eigenen Connector im Developer Mode, ist aber ein Hinweis für später (Steuer-ID wird als Platzhalter ersetzt, Steuernummer ebenfalls).

---

## 4 · Offen, bitte anwaltlich prüfen

1. **Rollen.** Ist DealPilot bei der Übermittlung an ChatGPT Verantwortlicher, der an einen anderen Verantwortlichen (OpenAI) auf Weisung des Nutzers übermittelt, oder liegt eine gemeinsame Verantwortlichkeit (Art. 26 DSGVO) vor? Bei Unternehmenskonten ist OpenAI Auftragsverarbeiter der Organisation des Nutzers. Stimmt die Formulierung „verarbeitet OpenAI als eigener Anbieter“ für beide Fälle?
2. **Rechtsgrundlage.** lit. b allein, lit. a allein oder wie vorgeschlagen getrennt? Dazu die Daten Dritter (Mieter, Verkäufer, Absender von Mails), die die Platzhalter-Regeln nicht erkennen: reicht lit. f, und muss die Interessenabwägung genannt werden?
3. **Drittland.** Übermittelt DealPilot selbst in ein Drittland (die Abrufe kommen von OpenAI-Servern, OpenAI Ireland ist Vertragspartner des Nutzers), und braucht es dafür eine eigene Garantie oder Art. 49 Abs. 1 lit. a/b DSGVO? Oder genügt der Hinweis auf die SCC von OpenAI?
4. **Training und Erinnerung.** Darf und soll die Erklärung die Trainings- und Erinnerungsregeln von OpenAI wiedergeben (Stand ändert sich bei OpenAI ohne Ankündigung), oder nur darauf verweisen? Der Entwurf gibt sie mit „nach Angaben von OpenAI“ wieder.
5. **Unternehmenskonten.** Satz zu Arbeitgeber und Verwaltern stehen lassen oder streichen? Die EU Privacy Policy nennt ChatGPT Business, Enterprise und Edu nicht ausdrücklich als ausgenommen.
6. **Anschrift Ziffer 6.** Ziffer 6 nennt „OpenAI, L.L.C., 3180 18th Street, San Francisco“. Die aktuelle Erklärung von OpenAI nennt für Nutzer außerhalb des EWR „OpenAI OpCo, LLC“ und als EWR-Verantwortlichen OpenAI Ireland. Für die API (Auftragsverarbeitung) gilt der DPA, dort Vertragspartner gegen den abgeschlossenen DPA prüfen. Nicht Teil dieses Auftrags, aber aufgefallen.
7. **Objektfotos.** Fotos gehen in `_meta` an den Client (Claude und ChatGPT). Bisher nicht in 6a. Fotos können Personen oder Kennzeichen zeigen und werden nicht geschwärzt. Erwähnen wie im Entwurf, oder Fotos nur auf ausdrücklichen Wunsch ausgeben (Produktentscheidung)?
8. **PDF-Links.** `pdf_erstellen` gibt einen Download-Link für 15 Minuten (`mcpWerkzeuge.js` Z. 35 bis 39, 719). Das PDF enthält den vollen Inhalt im Klartext, etwa Halter oder Mieter. Wer den Link öffnet (Nutzer im Browser oder ChatGPT selbst), ist nicht festgelegt. Muss das in 6a stehen?
9. **Hub-Werkzeuge, die löschen.** Über die Verbindung sind auch Hub-Werkzeuge mit `destructiveHint` erreichbar (`mcpRpc.js` Z. 313 bis 320, etwa `loeschen_bestaetigen`), mit Einmal-Bestätigung. 6a (1) sagt „Daten in DealPilot lassen sich nicht löschen“, das stimmt für DealPilot. Im Hub-Absatz ergänzen, dass im Hub nach Bestätigung auch gelöscht werden kann?
10. **Einwilligungstext im Verbindungsfenster.** Der Text, den der Nutzer beim „Zugriff erlauben“ bestätigt, und `datenschutzKurz()` (`mcp-apps.js` Z. 219 bis 224, Quelle `tools/claude-pilot-tabelle.mjs` Z. 376 bis 381) nennen nur Claude und Anthropic, auch wenn ChatGPT verbindet. Für eine wirksame, informierte Zustimmung sollte dort der Anbieter je Verbindung stehen. Technisch klein (Anbieter ist bekannt), aber eine Änderung am ausgelieferten Text, also nicht Teil dieses Entwurfs.
11. **Bezeichnung in den Einstellungen.** Das Feld heißt „Mit Claude verbunden“, obwohl dort auch ChatGPT steht. Der Entwurf beschreibt den Ist-Zustand. Wird das Feld umbenannt (etwa „Verbundene KI-Assistenten“), muss 6a (4) und (8) mit.
12. **Schon in Betrieb.** Der ChatGPT-Weg ist auf Prod erreichbar, 6a nennt ihn nicht. Bis zur Abnahme entweder den Abschnitt zügig nachziehen oder die ChatGPT-Wahl unter Start auf Prod verbergen. Entscheidung Marcel.
13. **Nebenbefund:** `frontend/js/legal.js` Z. 63 verlinkt `datenschutz.html#openai`, die Seite hat aber nur `id="ki"`. Der Link landet oben auf der Seite.
