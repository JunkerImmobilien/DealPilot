-- 142_mcp_einlesen.sql  ·  v5980 · DealPilot für Claude: Einlese-Vorgänge (services/mcp/dokumente.js)
--
-- Marcels Auftrag zum Ausbau des Claude-Connectors, Abschnitte 6 und 7: Unterlagen hochladen, auslesen, Übersicht,
-- Übernahme nach Freigabe, Originale in die Ablage. Ein Vorgang = ein Hochlade-Link (30 Minuten, einmal nutzbar, an Nutzer
-- und Verbindung gebunden) bzw. ein über Claude übergebener Exposé-Text.
--
-- Gespeichert wird NUR das Ergebnis der Auslese (Art je Datei, erkannte Felder mit Datei und Seite, Hinweise), nie der
-- Volltext und nie die Datei selbst (die liegt verschlüsselt in der Ablage, Tabelle dateien). Der Link steht nur als
-- SHA-256. Vorgänge werden nach 7 Tagen beim nächsten Anlegen gelöscht (die Dateien bleiben in der Ablage des Nutzers).
CREATE TABLE IF NOT EXISTS mcp_einlesen (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  zugang_id           BIGINT NULL REFERENCES mcp_zugaenge(id) ON DELETE SET NULL,
  token_hash          TEXT NOT NULL UNIQUE,
  ziel_objekt         UUID NULL REFERENCES objects(id) ON DELETE SET NULL,
  neu                 BOOLEAN NOT NULL DEFAULT true,
  link_bis            TIMESTAMPTZ NOT NULL,
  link_benutzt_am     TIMESTAMPTZ NULL,
  status              TEXT NOT NULL DEFAULT 'wartet',
  ergebnis            JSONB NOT NULL DEFAULT '{}'::jsonb,
  uebernommen_am      TIMESTAMPTZ NULL,
  uebernommen_objekt  UUID NULL REFERENCES objects(id) ON DELETE SET NULL,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS mcp_einlesen_nutzer ON mcp_einlesen (user_id, created_at DESC);
