-- 030_markt_kennzahl_angebote.sql — v5320g2 · Marktkennzahlen je Kreis nach Angeboten statt nach Abrufen (30.11.2026)
-- Marcel 30.11.2026: „bei geomap abruf auch vergleichmieten und vergleichsobjekte … da hätten wir zu jedem abruf
-- gleich mehrere werte und könnten schneller einen wert bilden“. Jede Messzeile steht für n Angebote. Belastbar
-- jetzt ab 30 Angeboten (nach dem Entdoppeln über Gemeinde, Größenklasse und Quartal) aus 5 verschiedenen Abrufen,
-- siehe services/MarktKennzahlService.js. Nur Zählspalten, keine Rohdaten. Noch NICHT in der Rechnung.
ALTER TABLE mb.markt_kennzahl_kreis ADD COLUMN IF NOT EXISTS n_angebote INT;   -- Angebote nach dem Entdoppeln
ALTER TABLE mb.markt_kennzahl_kreis ADD COLUMN IF NOT EXISTS abrufe INT;       -- verschiedene Abrufe
ALTER TABLE mb.markt_kennzahl_kreis ADD COLUMN IF NOT EXISTS gemeinden INT;    -- verschiedene Gemeinden
COMMENT ON TABLE mb.markt_kennzahl_kreis IS 'v5310g1/v5320g2 · Marktkennzahlen je Kreis aus eigenen Messungen je Abruf; belastbar ab 30 Angeboten aus 5 Abrufen; noch nicht in der Rechnung';
