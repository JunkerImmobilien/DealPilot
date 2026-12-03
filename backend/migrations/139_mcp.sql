-- 139_mcp.sql  ·  v5860 · DealPilot für Claude (MCP-Connector)
--
-- Marcel 03.12.2026: „Können wir so etwas für den DealPiloten auch einrichten, dass wir einen MCP-Server haben
-- und man direkt auf Aktionen und Fragen von Claude zugreifen kann … Objekte anlegen und Schnellbewertungen …
-- dann setz das um, wenn es geht, mit allem, was geht: auch PDF etc.“
--
-- OAuth 2.1 (PKCE, Dynamic Client Registration) für eigene Connectors in claude.ai, wie der Makler-Hub.
-- Jedes Geheimnis (Code, Zugangs- und Erneuerungs-Token) steht NUR als SHA-256 in der Datenbank.
--
-- mcp_clients     von claude.ai (oder einem anderen MCP-Client) selbst registriert (RFC 7591), ohne Geheimnis
-- mcp_anfragen    eine laufende Anmeldung: von /oauth2/authorize bis zur Zustimmung (10 Minuten)
-- mcp_codes       der Autorisierungscode nach der Zustimmung (5 Minuten, einmal)
-- mcp_zugaenge    die Verbindung Nutzer ↔ Client („Verbundene Apps“ in den Einstellungen), widerrufbar;
--                 zustand = was der Agent zwischen zwei Aufrufen wissen muss (letzte Liste, letztes Objekt,
--                 Preisansage) - wie der Dialogzustand des Telegram-Bots
-- mcp_tokens      Zugangs- (1 h) und Erneuerungs-Token (60 Tage, rotierend)
-- mcp_protokoll   je Werkzeugaufruf: wer, welches Werkzeug, wann, ok, Dauer - OHNE Inhalte

CREATE TABLE IF NOT EXISTS mcp_clients (
  client_id      TEXT PRIMARY KEY,
  name           TEXT NULL,
  redirect_uris  JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  zuletzt_at     TIMESTAMPTZ NULL
);

CREATE TABLE IF NOT EXISTS mcp_anfragen (
  id              TEXT PRIMARY KEY,
  client_id       TEXT NOT NULL REFERENCES mcp_clients(client_id) ON DELETE CASCADE,
  redirect_uri    TEXT NOT NULL,
  code_challenge  TEXT NOT NULL,
  state           TEXT NULL,
  scope           TEXT NULL,
  resource        TEXT NULL,
  status          TEXT NOT NULL DEFAULT 'offen',   -- offen | erlaubt | abgelehnt
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at      TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS mcp_zugaenge (
  id            BIGSERIAL PRIMARY KEY,
  user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  client_id     TEXT NOT NULL REFERENCES mcp_clients(client_id) ON DELETE CASCADE,
  client_name   TEXT NULL,
  zustand       JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  zuletzt_at    TIMESTAMPTZ NULL,
  revoked_at    TIMESTAMPTZ NULL
);
CREATE INDEX IF NOT EXISTS mcp_zugaenge_nutzer ON mcp_zugaenge (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS mcp_codes (
  code_hash       TEXT PRIMARY KEY,
  zugang_id       BIGINT NOT NULL REFERENCES mcp_zugaenge(id) ON DELETE CASCADE,
  client_id       TEXT NOT NULL,
  redirect_uri    TEXT NOT NULL,
  code_challenge  TEXT NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at      TIMESTAMPTZ NOT NULL,
  used_at         TIMESTAMPTZ NULL
);

CREATE TABLE IF NOT EXISTS mcp_tokens (
  token_hash   TEXT PRIMARY KEY,
  zugang_id    BIGINT NOT NULL REFERENCES mcp_zugaenge(id) ON DELETE CASCADE,
  art          TEXT NOT NULL,                  -- access | refresh
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at   TIMESTAMPTZ NOT NULL,
  revoked_at   TIMESTAMPTZ NULL
);
CREATE INDEX IF NOT EXISTS mcp_tokens_zugang ON mcp_tokens (zugang_id);

CREATE TABLE IF NOT EXISTS mcp_protokoll (
  id          BIGSERIAL PRIMARY KEY,
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  zugang_id   BIGINT NULL,
  werkzeug    TEXT NOT NULL,
  ok          BOOLEAN NOT NULL DEFAULT TRUE,
  ms          INTEGER NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS mcp_protokoll_nutzer ON mcp_protokoll (user_id, created_at DESC);
