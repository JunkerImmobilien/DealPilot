-- 148_mcp_immometrica_kontingent.sql  ·  v6240 · ImmoMetrica über DealPilot für Claude und ChatGPT mit Kontingent-Deckel
--
-- Marcel 06.12.2026: „Wichtig ist auch, dass wir ImmoMetrica abfragen können, aber auf die 600 Abrufe der Schnittstelle achten.“
-- Gezählt wird bei ImmoMetrica (Köpfe X-Limit, X-Limit-Used, X-Limit-Hidden jeder Antwort, services/immometricaService.js).
-- Hier steht nur, was DealPilot davon gesehen hat und was der Connector verbraucht hat (services/immometricaKontingent.js).
--
-- immometrica_kontingent      letzter Kopf je Konto (App, Connector). Der Abgleich schreibt weiter in immometrica_abruf.
-- mcp_immometrica_verbrauch   Connector-Verbrauch je Konto und Monat: gezählt = genutzt nachher minus vorher (sonst die
--                             Zahl der gelieferten Angebote). Deckel 20 Prozent des Monatskontingents, nie über 95 Prozent gesamt.
-- mcp_immometrica_cache       gleiche Abfrage innerhalb von 24 Stunden aus der eigenen Datenbank (kein neuer Abruf). Gespeichert
--                             wird die Antwortseite wie geliefert (Angebote ohne Kontaktdaten, die Search API liefert keine).
--                             Älter als 7 Tage wird beim nächsten Schreiben gelöscht.

CREATE TABLE IF NOT EXISTS immometrica_kontingent (
  user_id     UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  kontingent  JSONB NOT NULL,
  quelle      TEXT NOT NULL DEFAULT 'app',
  am          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS mcp_immometrica_verbrauch (
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  monat       TEXT NOT NULL,
  genutzt     INTEGER NOT NULL DEFAULT 0,
  abrufe      INTEGER NOT NULL DEFAULT 0,
  am          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, monat)
);

CREATE TABLE IF NOT EXISTS mcp_immometrica_cache (
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  schluessel  TEXT NOT NULL,
  suche_id    TEXT NOT NULL,
  antwort     JSONB NOT NULL,
  abgerufen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, schluessel)
);
CREATE INDEX IF NOT EXISTS mcp_immometrica_cache_suche ON mcp_immometrica_cache (user_id, suche_id, abgerufen_at DESC);
