# Entwurf: neuer Abschnitt der Datenschutzerklärung (NICHT live, Marcel prüft)

Stand 03.12.2026, v5860, ergänzt v5900 (Hub-Weiterleitung, Platzhalter) und v5930 (Inhalte von Belegen und Unterlagen nur mit eigener Einwilligung, Nachweis der Zustimmung). Einfügen in `frontend/datenschutz.html` als eigener Abschnitt nach den KI-Funktionen, neue Fassungsnummer.

---

**Verbindung mit Claude (Anthropic)**

Du kannst dein DealPilot-Konto auf eigenen Wunsch mit Claude verbinden, dem KI-Assistenten der Anthropic, PBC (548 Market Street, San Francisco, CA 94104, USA, in der EU vertreten durch Anthropic Ireland, Limited). Die Verbindung richtest du selbst in deinem Claude-Konto ein und bestätigst sie in DealPilot ausdrücklich.

Solange die Verbindung besteht, ruft Claude auf deine Anfrage hin Daten aus deinem DealPilot-Konto ab: Objekte und ihre Angaben, Kennzahlen und Bewertungen, Steuerwerte, Dateinamen der Ablage und, wenn du es eigens erlaubst, die beim Einlesen gespeicherten Inhalte deiner Belege und Unterlagen (siehe unten). Claude kann in deinem Auftrag Objekte anlegen und Angaben ändern und kostenpflichtige Berichte abrufen, letzteres nur nach deiner ausdrücklichen Bestätigung. Löschen ist über diese Verbindung nicht möglich.

Die abgerufenen Daten verarbeitet Anthropic als eigener Anbieter unter deinem Claude-Konto und nach den dort vereinbarten Bedingungen und der Datenschutzerklärung von Anthropic. DealPilot hat darauf keinen Einfluss. Eine Übermittlung in die USA ist möglich.

Rechtsgrundlage ist deine Einwilligung (Art. 6 Abs. 1 lit. a DSGVO) bzw. die Durchführung des Nutzungsvertrags auf deinen Wunsch (Art. 6 Abs. 1 lit. b DSGVO). DealPilot speichert zur Verbindung nur, welcher Client verbunden ist, wann er zuletzt zugegriffen hat und je Abruf das Werkzeug, die Uhrzeit und ob er gelang, ohne Inhalte. Zugangsschlüssel liegen nur verschlüsselt (als Prüfsumme) vor.

**Platzhalter statt personenbezogener Daten.** Bevor Inhalte an Claude gehen, ersetzt DealPilot personenbezogene Daten Dritter durch Platzhalter (zum Beispiel [Name 1], [E-Mail 1], [Mieter 1]): Namen, Mailadressen, Telefonnummern, Bankverbindungen, Steuernummern, Geburtsdaten und Anschriften Dritter in Unterlagen, Objektdaten und Mails. Personenbezogene Daten werden vor der Übergabe an Claude durch Platzhalter ersetzt und erst beim Ausführen in DealPilot bzw. im Hub wieder eingesetzt. Die Zuordnung von Platzhalter und Klartext speichert DealPilot nur im Arbeitsspeicher, je Nutzer und Verbindung, und löscht sie zwei Stunden nach dem letzten Abruf. Dateien deiner Ablage gibt DealPilot über diese Verbindung nicht heraus. Die Ersetzung arbeitet mit festen Regeln und kann nicht jeden Namen erkennen, etwa einen Namen ohne Anrede in einem Dateinamen.

**Inhalte von Belegen und Unterlagen.** Was DealPilot beim Einlesen deiner Belege, Rechnungen, Verträge und Unterlagen gespeichert hat (Posten, Beträge, Summen, Vertragsdaten, Auswertung), gibt DealPilot nur an Claude, wenn du das bei der Verbindung mit einem eigenen Häkchen erlaubst. Es ist zunächst aus und lässt sich jederzeit unter Einstellungen › Konto › „Mit Claude verbunden“ ändern. Auch diese Inhalte gehen nur mit Platzhaltern an Claude. Die Dateien selbst und ihr vollständiger Text gehen nie an Claude.

**Nachweis der Zustimmung.** Für jede Verbindung speichert DealPilot den Zeitpunkt, zu dem du die Details und Bestimmungen bestätigt hast, und ob du das Lesen von Belegen und Unterlagen erlaubt hast.

**Hub.** Hast du zusätzlich einen Hub der Junker Solution gebucht (etwa den Makler-Hub) und mit deinem DealPilot-Konto verknüpft, leitet DealPilot Anfragen von Claude an die Werkzeuge des Hubs weiter (Termine, Aufgaben, Mails, Ablage deiner Firma). DealPilot übermittelt dabei deine Kontokennung und die Anfrage, der Hub antwortet mit den Daten, die dein Paket dort umfasst. Auch diese Antworten gehen nur mit Platzhaltern an Claude. Was der Hub verarbeitet, regelt seine eigene Datenschutzerklärung.

**Hub-Assistent (v6010, Entwurf).** Hast du deinen Makler-Hub mit DealPilot verknüpft, kann der Assistent des Hubs (etwa über Siri, Telegram oder WhatsApp) DealPilot-Werkzeuge in deinem Auftrag nutzen. Der Hub schickt dazu deine Kontokennung und die gewünschte Aktion an DealPilot, gesichert mit einer Signatur. DealPilot antwortet mit den Daten, die du in DealPilot hast, im Klartext. Der Hub verarbeitet die Antwort mit seinem KI-Assistenten, dabei gehen die Daten an OpenAI (OpenAI Ireland Ltd.) als Auftragsverarbeiter, wie bei unserem eigenen Telegram-Bot. Inhalte deiner Belege und Unterlagen gibt DealPilot auf diesem Weg nur heraus, wenn du in den Einstellungen unter Konto das Häkchen „Hub-Assistent darf Unterlagen-Inhalte lesen“ setzt (zunächst aus), und dann nur mit Platzhaltern für personenbezogene Daten. Änderungen und Abrufe, die Kontingent kosten, führt DealPilot erst nach deinem ausdrücklichen Ja aus. DealPilot protokolliert je Aufruf nur Konto, Werkzeug, Zeit und Erfolg, ohne Inhalte. Die Verknüpfung trennst du im Hub oder in DealPilot.

**DealPilot für Alexa (v6010, Entwurf).** Aktivierst du den Skill „Deal Pilot“ und verknüpfst ihn mit deinem DealPilot-Konto, verarbeitet Amazon (Amazon Europe Core S.à r.l., Luxemburg) deine Sprachaufnahme, wandelt sie in Text um und schickt diesen Text an DealPilot. Für die Aufnahmen und Transkripte bei Amazon gilt die Datenschutzerklärung von Amazon, dort löschst du sie auch. DealPilot beantwortet die Frage mit seinem KI-Assistenten, dabei gehen die Frage und die nötigen Daten aus deinem Konto an OpenAI als Auftragsverarbeiter. Die Antwort schickt DealPilot an Amazon zurück, Alexa liest sie vor und zeigt sie als Karte in deiner Alexa-App. Für die Verknüpfung speichert DealPilot einen Zugang mit dem Zeitpunkt deiner Zustimmung, die Zugangsschlüssel nur als Prüfsumme. Den Gesprächsverlauf einer Sitzung hält DealPilot höchstens zehn Minuten im Arbeitsspeicher. Änderungen und Abrufe, die Kontingent kosten, führt DealPilot erst nach deinem gesprochenen Ja aus. Inhalte von Belegen und Unterlagen nur mit eigenem Häkchen und mit Platzhaltern. Die Verknüpfung trennst du in der Alexa-App oder in DealPilot unter Einstellungen › Konto.

Fragen zum Datenschutz: info@dealpilot.immo.

Du kannst die Verbindung jederzeit unter Einstellungen › Konto › „Mit Claude verbunden“ trennen. Danach sind alle Zugänge sofort ungültig. Bereits an Claude übermittelte Daten löschst du in deinem Claude-Konto.

---

Offen für Marcel (v5930): Absatz Belege und Unterlagen und Nachweis prüfen. Ebenfalls offen: Hub-Absatz mit der Datenschutzerklärung des Hubs abgleichen (Verantwortlicher, Auftragsverarbeitung zwischen DealPilot und Hub), Satz zur Regelgrenze der Ersetzung bewusst stehen lassen oder kürzen. Außerdem: Anschrift und Vertretung von Anthropic gegen die aktuelle Datenschutzerklärung von Anthropic prüfen, Rechtsgrundlage wählen, Abschnittsnummer und Fassung setzen.

Offen für Marcel (v6010): Absätze Hub-Assistent und Alexa prüfen. Amazon als eigener Verantwortlicher für Sprachaufnahmen (Anschrift gegen die aktuelle Amazon-Datenschutzerklärung prüfen), OpenAI als Auftragsverarbeiter (AVV vorhanden wie beim Telegram-Bot), Rechtsgrundlage Art. 6 Abs. 1 lit. b DSGVO (Vertrag, auf Wunsch des Nutzers) vorschlagen.
