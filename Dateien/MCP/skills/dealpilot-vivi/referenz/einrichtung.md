# Verbindungen prüfen und einrichten

Werkzeuge mit Namen in `code` gehören zum Connector DealPilot. Links in die App liefert immer das Werkzeug (`link` in `integrationen_status` bzw. `integration_einrichten`), sie sind an das Konto gebunden. Nimm sie von dort, bau keine Links selbst.

## Prüfen (einmal je Chat)

| Was | Wie erkennen | Ergebnis |
|---|---|---|
| Connector DealPilot im Chat | Werkzeuge wie `objekte_liste`, `integrationen_status` | fehlt → nur die Anleitung „DealPilot verbinden“, nicht weiterrechnen |
| Connector ViVi im Chat | Werkzeuge, die der Connector ViVi anbietet (Name des Connectors ViVi) | fehlt → Anleitung „ViVi in Claude bzw. ChatGPT hinzufügen“ |
| ViVi im DealPilot-Konto | `integrationen_status`, Eintrag `vivi` | `verbunden`, `nicht_verbunden`, `fehlerhaft` oder `nicht_im_paket` |
| Objekt mit ViVi verknüpft | Antwort von `vivi_einheiten` bzw. `vivi_belege` (`nicht_verknuepft`) | nicht verknüpft → Hinweis auf die ViVi-Leiste im Objekt |
| Makler-Hub im Konto | `integrationen_status`, Eintrag `makler_hub` (`details.im_paket`, `details.verknuepft`) | nur ansprechen, wenn im Paket oder `hub_` Werkzeuge da sind |
| Hub-Werkzeuge im Chat | Werkzeuge mit Vorsilbe `hub_` außer `hub_linien` und `hub_linien_setzen` | verknüpft, aber keine da → Connector neu laden |
| Linie Makler | `hub_linien` (aktiv, im Paket, abgewählt) | abgewählt → kann mit `hub_linien_setzen` nach Ja zurück |

`integrationen_status` liest nur und testet nicht. Einen echten Test (ViVi antwortet, Hub liefert Werkzeuge) macht `integration_einrichten` mit `art`.

## So schlägst du vor

Einmal je Chat, am Ende der ersten Antwort, als kurzer Block „Noch nicht verbunden“ mit höchstens drei Punkten, je Punkt ein Satz Nutzen und der Weg. Beispiel:

> **Noch nicht verbunden:** ViVi ist in deinem DealPilot-Konto noch nicht verbunden. Damit kämen der Abgleich deiner Mieten und Belege und die Buchungen für Nebenkosten und Anlage V dazu. Soll ich dich durchführen? (Link zum Eintragen des Tokens: …)

Sagt der Nutzer nein oder später, im selben Chat nicht wieder ansprechen.

## Anleitung: DealPilot in Claude verbinden (Pflicht)

1. Claude am Rechner öffnen (claude.ai oder die Claude-App), **Einstellungen › Connectors** (in manchen Oberflächen „Konnektoren“).
2. **Eigenen Connector hinzufügen**, Name `DealPilot`, Adresse `https://app.dealpilot.immo/mcp`, hinzufügen und **Verbinden**.
3. Es öffnet sich DealPilot: anmelden und zustimmen. Für Nebenkosten und Belege das Häkchen „Claude darf Inhalte meiner Belege und Unterlagen lesen“ setzen (nachträglich in DealPilot unter Einstellungen › Konto › „Mit Claude verbunden“).
4. Im Chat über das Werkzeug-Symbol prüfen, dass DealPilot eingeschaltet ist.

In ChatGPT: chatgpt.com im Browser am Rechner, links **Plugins**, **Plus**, **Add custom MCP server** (fehlt der Eintrag: Einstellungen › Apps › Erweiterte Einstellungen › Developer Mode einschalten, dann **App erstellen**). Name `DealPilot`, Adresse wie oben, Anmeldung **OAuth**, in DealPilot zustimmen. In privaten ChatGPT-Tarifen lassen sich eigene Connectoren meist nur lesend nutzen.

## Anleitung: ViVi in DealPilot verbinden (Konto)

Gilt für die `vivi_*` Werkzeuge von DealPilot und für den Abgleich in der App. Ab dem Paket Investor.

1. In ViVi unter **Einstellungen › Integrationen › API-Zugang** einen API-Token beantragen.
2. In DealPilot unter **Einstellungen › Konto › ViVi** eintragen. Den Link dorthin liefert `integrationen_status` (Eintrag `vivi`, Feld `link`). Der Token wird verschlüsselt gespeichert und **nie in den Chat geschrieben**.
3. Mit `integration_einrichten` (`art` `vivi`) prüfen: DealPilot fragt bei ViVi an und meldet das Ergebnis.
4. Je Objekt in DealPilot im **Reiter Objekt über die ViVi-Leiste** mit dem Objekt in ViVi verknüpfen. Erst dann liefern `vivi_einheiten`, `vivi_belege`, `vivi_darlehen`, `vivi_vorgaenge` und `vivi_handwerker` Werte für dieses Objekt.

Was dazukommt: Kosten je Kostenart und Summen je Zeile der Anlage V laut ViVi, Mietverhältnisse mit Vorauszahlungen und letzter Erhöhung, Darlehen laut Tilgungsplan, offene Vorgänge und Handwerkerrechnungen. Buchen kann diese Anbindung nicht, sie liest nur.

## Anleitung: Connector ViVi in Claude bzw. ChatGPT hinzufügen (Chat)

Gilt für Mietzahlungen je Monat, das Mieterkonto und **jedes Buchen, Anlegen und Ändern in ViVi**.

1. In Claude **Einstellungen › Connectors › Eigenen Connector hinzufügen**, Name `ViVi`, Adresse `https://mcp.vivi-immo.de/mcp`, hinzufügen, verbinden und bei ViVi **Erlauben**.
2. Die Verbindung im **Hauptkonto** von ViVi einrichten. In ViVi steht die Anleitung unter Einstellungen › Integrationen › „MCP-Verbindung“.
3. In ChatGPT derselbe Weg wie bei DealPilot (Add custom MCP server), Adresse von ViVi.

Ohne diesen Connector liest Claude ViVi nur über DealPilot (Schritt oben), dann fehlen Mietzahlungen je Monat, das Mieterkonto und das Buchen.

## Buchen in ViVi

Nur über den Connector ViVi, nur auf ausdrücklichen Wunsch, nur für Objekte, die in DealPilot mit ViVi verknüpft sind:

1. Vorschau: was, Betrag, Konto bzw. Kostenart, Objekt, Datum.
2. Auf das ausdrückliche Ja warten.
3. Genau diese Buchung mit dem Werkzeug des Connectors ViVi ausführen, das Ergebnis zeigen.

Fehlt der Connector ViVi: nicht buchen, den Weg oben nennen. Nie über den Browser oder die Bildschirmsteuerung buchen. Die `vivi_*` Werkzeuge von DealPilot buchen nie.

## Anleitung: Makler-Hub verbinden

Nur, wenn das Paket den Makler-Hub enthält (`integrationen_status`, `makler_hub`, `details.im_paket`). Sonst den Hub nicht anbieten. Fragt der Nutzer selbst, den `naechster_schritt` des Werkzeugs nennen, ohne Preise.

1. Den Hub über den `link` aus `integrationen_status` öffnen.
2. Dort **„Mit DealPilot anmelden“** wählen, mit genau diesem DealPilot-Konto (Inhaberkonto), in DealPilot zustimmen.
3. Mit `integration_einrichten` (`art` `makler_hub`) prüfen. DealPilot ruft die Werkzeugliste des Hubs ab.
4. Danach den Connector DealPilot in Claude einmal neu laden bzw. einen neuen Chat beginnen. Die `hub_` Werkzeuge erscheinen spätestens nach fünf Minuten.
5. `hub_linien` zeigt die Linien. Die Makler-Werkzeuge gibt es nur mit der Linie Makler.

Trennen nur auf ausdrücklichen Wunsch mit `integration_trennen` (`art` `makler_hub`), zweistufig mit Rückfrage. Neu verbinden geht jederzeit.

## Makler-Hub einrichten (im Hub, nur Firmen-Admins)

Bietet der Connector die Einrichtungswerkzeuge des Hubs an (`hub_einrichtung_start` und weitere `hub_einrichtung_` Werkzeuge), führst du so hindurch:

1. `hub_einrichtung_start` bzw. `hub_einrichtung_stand` für den Stand und die offenen Schritte.
2. Je Schritt `hub_einrichtung_weiter`, Auswahl mit `hub_einrichtung_auswahl` erst nach Rückfrage und Ja (DealPilot fragt einmal, dann genau den `naechster_aufruf`).
3. Geheime Angaben (Passwörter, Schlüssel von Diensten) nie im Chat: `hub_einrichtung_zugang` liefert einen sicheren Link (30 Minuten, einmal), den der Nutzer selbst öffnet und dort eintippt.
4. Ändert ein Schritt bestehende Einstellungen, legt der Hub ein Vorhaben an: zeigen, Ja abwarten, dann `hub_vorhaben_bestaetigen` mit dem `naechster_aufruf`.

Fehlen diese Werkzeuge, ist der Hub dafür noch nicht freigeschaltet bzw. der Nutzer kein Firmen-Admin. Dann auf die Einrichtung im Hub selbst verweisen (Link aus `integrationen_status`).
