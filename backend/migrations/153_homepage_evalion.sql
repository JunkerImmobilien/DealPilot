-- 153_homepage_evalion.sql  ·  hp-evalion-1 · Durchreiche der Homepage an die Ersteinschätzung des Gutachterpartners
--
-- Marcel 11.12.2026 („Ja, bauen“, „ja mach“): Die Homepage (Junker Immobilien) schickt Anfragen nach Vertrag 0.2.0
-- an DealPilot, DealPilot unterschreibt sie mit dem eigenen Partnerschlüssel neu und reicht sie weiter.
-- Je angenommener Anfrage eine Zeile. Sie dient drei Zwecken:
--   1. Jede Unterschrift nur einmal (signatur_sha eindeutig), auch über einen Neustart hinweg.
--   2. Höchstens 30 Anfragen je Schlüssel und Stunde (Zählung über created_at).
--   3. Protokoll ohne Inhalt: nur idempotencyKey, Nummer des Partners, Status, Dauer. Kein Name, keine Anschrift.
-- Gelesen und geschrieben nur von services/homepageEvalion.js. Idempotent.

CREATE TABLE IF NOT EXISTS homepage_evalion_anfragen (
  id              BIGSERIAL PRIMARY KEY,
  key_id          TEXT        NOT NULL,
  signatur_sha    TEXT        NOT NULL,
  idempotency_key TEXT        NULL,
  evalion_nr      TEXT        NULL,
  status          INTEGER     NULL,
  dauer_ms        INTEGER     NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS homepage_evalion_signatur ON homepage_evalion_anfragen (signatur_sha);
CREATE INDEX IF NOT EXISTS homepage_evalion_schluessel_zeit ON homepage_evalion_anfragen (key_id, created_at);
