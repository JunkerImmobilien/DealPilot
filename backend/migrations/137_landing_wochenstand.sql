-- 137_landing_wochenstand.sql · landing-zaehlen-2 (30.11.2026)
-- Marcel 30.11.2026: Landing-Zaehlung auswerten und Entwicklung zeigen. Je abgeschlossene Woche (Montag) ein Stand
-- der Kennzahlen aus services/landingAuswertung.js (nur Summen und Anteile, keine Sitzung, keine Kennung).
CREATE TABLE IF NOT EXISTS landing_wochenstand (
  woche       date PRIMARY KEY,
  kennzahlen  jsonb NOT NULL DEFAULT '{}'::jsonb,
  erstellt_am timestamptz NOT NULL DEFAULT now()
);
