-- 149_check_weiter.sql  ·  dc-weiter-1 · Deal-Check und Haus-Check: „In DealPilot weiter rechnen“ mit Anmeldung in der Karte
--
-- Marcel 06.12.2026: Anmeldung bzw. Registrierung direkt nach dem Ergebnis in der Karte, auch eingebettet auf
-- junker-immobilien.io. Die Karte registriert über die bestehenden Routen und legt danach hier die Eingaben des
-- Checks ab (nur Zahlen, PLZ, Ort, Objektart). Die App löst den Code aus dem Fragment ein (routes/checkWeiter.js).
-- Gespeichert wird nur der SHA-256 des Codes, gültig 10 Minuten, genau einmal einlösbar. Abgelaufenes räumt die
-- Route beim nächsten Schreiben (älter als ein Tag).

CREATE TABLE IF NOT EXISTS check_weiter_uebergaben (
  code_hash      TEXT PRIMARY KEY,
  user_id        UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  daten          JSONB NOT NULL,
  erstellt_am    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  gueltig_bis    TIMESTAMPTZ NOT NULL,
  eingeloest_am  TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS check_weiter_uebergaben_gueltig ON check_weiter_uebergaben (gueltig_bis);
