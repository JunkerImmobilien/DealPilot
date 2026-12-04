-- 143_mcp_einlesen_fenster.sql  ·  v6030 · DealPilot für Claude: Hochladen direkt in der Ansicht im Chat
--
-- Marcel 04.12.2026: „haben wir die Möglichkeit, wenn wir die Dokumente hochladen und dieses Fenster aufgeht, dass die auch
-- dort hochgeladen werden bei uns?“ Die Ansicht (MCP App) läuft beim Host ohne DealPilot-Anmeldung. Sie bekommt deshalb einen
-- zweiten Schlüssel für DENSELBEN Vorgang (gleiche Frist, einmal nutzbar), gespeichert nur als SHA-256 (services/mcp/dokumente.js
-- fensterRouter). jahr: Unterlagen für den Jahresabschluss, die Originale gehen dann gleich in die Ablage des Objekts.
ALTER TABLE mcp_einlesen ADD COLUMN IF NOT EXISTS fenster_hash TEXT NULL;
ALTER TABLE mcp_einlesen ADD COLUMN IF NOT EXISTS jahr INTEGER NULL;
CREATE UNIQUE INDEX IF NOT EXISTS mcp_einlesen_fenster ON mcp_einlesen (fenster_hash) WHERE fenster_hash IS NOT NULL;
