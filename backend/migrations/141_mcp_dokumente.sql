-- 141_mcp_dokumente.sql  ·  v5930 · DealPilot für Claude: Inhalte von Belegen und Unterlagen nur mit eigenem Häkchen
--
-- Marcel 03.12.2026 („ja top dann so umsetzen“): Claude soll Rechnungen mit Posten und Summen sowie Verträge vollständig
-- durchgehen können, ohne personenbezogene Daten herauszugeben. Die Inhalte (Werkzeuge dokument_lesen, belege_liste und
-- objekt_unterlagen) gibt es nur, wenn der Nutzer das bei der Zustimmung ausdrücklich erlaubt hat. Vorgabe AUS, auch für
-- alle schon bestehenden Verbindungen. Nachträglich änderbar in Einstellungen › Konto › „Mit Claude verbunden“.
ALTER TABLE mcp_zugaenge ADD COLUMN IF NOT EXISTS dokumente_lesen BOOLEAN NOT NULL DEFAULT false;

-- Marcel 03.12.2026 (Zusatz): die Zustimmungsseite verlangt ein Pflicht-Häkchen „Ich habe die Details und Bestimmungen gelesen und
-- erlaube den Zugriff.“ Das Backend prüft es ebenfalls. Der Zeitpunkt der letzten Bestätigung steht am Zugang als Nachweis.
ALTER TABLE mcp_zugaenge ADD COLUMN IF NOT EXISTS bestimmungen_am TIMESTAMPTZ NULL;
