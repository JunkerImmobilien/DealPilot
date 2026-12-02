# Dokumentenablage und Datenschutz · Befund und Vorschlag (02.12.2026, v5660)

Marcel fragte am 02.12.2026: „Da bitte auch nochmal prüfen, ob wir mit dem Datenschutz und allem, ob wir das auch speichern dürfen. Ob wir da sauber sind.“
Das hier ist keine Rechtsberatung. Es ist ein Abgleich zwischen Code und Erklärung. Die Rechtstexte sind **nicht** geändert.

## Was gespeichert wird (gemessen am Code)

| Punkt | Stand | Fundstelle |
|---|---|---|
| Ort | Dateisystem des Servers (`/app/uploads/dateien/<nutzer>/<datei>`, Laufwerk `backend_uploads`), Hetzner, Deutschland | `backend/src/services/dateiAblage.js` Kopf, `BASIS` |
| Verschlüsselung | AES-256-GCM je Datei. Ohne Schlüssel wird nichts gespeichert (fail closed). | `dateiAblage.js` `_schreiben`, `_schluessel` |
| Zugriff | nur der eigene Nutzer (`user_id`). Ein anderes Objekt lässt sich nur zuordnen, wenn es zum selben Konto gehört (`_objektGehoert`). | `dateiAblage.js` `aendern` |
| Grenze | je Plan, Free ohne Ablage, Datei höchstens 20 MB | `GRENZE_JE_PLAN`, `MAX_DATEI` |
| Löschung | durch den Nutzer (Datei, Ordner, Jahr). Beim Wechsel auf einen Plan ohne Ablage 90 Tage Frist mit Mail, danach Löschung. Beim Löschen des Kontos `kontoLeeren`. | `loeschen`, `fristLauf`, `fristMail`, `kontoLeeren` |
| Neu mit v5660 | nur die Oberfläche (Reiter Ablage). Eigene Ordner sind Namen im Objekt (`_ablage_ordner`). Keine neuen Datenarten, keine neuen Empfänger. Die Cloud ist nur ein Platzhalter „bald“ ohne Funktion. | `frontend/js/ablage-explorer.js` |

## Was die Datenschutzerklärung heute sagt (`frontend/datenschutz.html`, Stand 1. Dezember 2026)

- Bei den Daten der App steht „Hochgeladene Bilder/Dokumente“, Speicherort „PostgreSQL-Datenbank, gehostet bei Hetzner Online GmbH in Deutschland“, Rechtsgrundlage Art. 6 Abs. 1 lit. b DSGVO. Die **Rechtsgrundlage passt**, weil die Ablage Teil des Vertrags ist.
- Zum Auslesen von Belegen steht dort, dass Unterlagen personenbezogene Daten Dritter enthalten können und dass Scans auf eigenen Servern per Texterkennung gelesen werden.

## Lücken (klar benennbar)

1. **Speicherort ungenau:** Die Dateien der Ablage liegen nicht in der Datenbank, sondern verschlüsselt im Dateisystem desselben Servers. Das ist derselbe Anbieter und derselbe Ort, aber die Erklärung sagt etwas anderes.
2. **Keine Speicherdauer für die Ablage:** Es fehlt der Satz zu Löschung durch den Nutzer, zur 90-Tage-Frist nach Planwechsel und zur Löschung mit dem Konto.
3. **Daten Dritter:** Gemeint sind z. B. Mieter in Mietverträgen und Verkäufer im Kaufvertrag. Das steht nur beim Auslesen, nicht bei der dauerhaften Ablage. Für Partner mit Kundenobjekten gilt das umso mehr (AVV, siehe Memory „AVV erst bei echtem Partner“).
4. **Sicherungen:** Ob das Laufwerk `backend_uploads` in den Hetzner-Sicherungen liegt und wie lange gelöschte Dateien dort noch stehen, ist in der Erklärung nicht beschrieben. Auf dem Server prüfen, bevor es in den Text kommt.

## Vorschlag für einen Absatz (Marcel entscheidet, nicht eingebaut)

> **Dokumentenablage.** Wenn Sie Unterlagen in der Ablage aufbewahren (z. B. Mietverträge, Kaufvertrag, Rechnungen, Bankunterlagen), speichern wir die Dateien verschlüsselt (AES-256) auf unseren Servern bei der Hetzner Online GmbH in Deutschland. Zugriff haben nur Sie. Die Dateien können personenbezogene Daten Dritter enthalten, etwa von Mietern oder Verkäufern. Sie dürfen solche Unterlagen nur ablegen, wenn Sie dazu berechtigt sind. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO. Sie können Dateien, Ordner oder ganze Jahre jederzeit selbst löschen. Wechseln Sie auf einen Tarif ohne Ablage, informieren wir Sie per E-Mail und löschen die Dateien nach 90 Tagen. Mit der Löschung Ihres Kontos werden alle Dateien gelöscht.

Kommt später eine echte Cloud-Verbindung dazu (Google Drive, OneDrive, Dropbox), braucht sie einen eigenen Absatz: Empfänger, Übermittlung in Drittländer, Anmeldung beim Anbieter. Die braucht es erst, wenn die Funktion gebaut wird.
