-- 145_mcp_fuer_alle.sql  ·  mcp-frei-1
--
-- Marcel 04.12.2026: „Der Datenschutzentwurf ist abgenommen.“ DealPilot für Claude (Vorschau mcp)
-- wird für alle Kunden freigegeben. Weg wie bei grafiken_neu (Migration 129): der vorgesehene
-- Schalter „für alle“ in vorschau_freigaben, sichtbar und ohne Rollout zurücknehmbar im
-- Admin › Vorschau. Die Rechtegrenze bleiben die Plan-Merkmale mcp_lesen, mcp_schreiben, mcp_pdf
-- (Migration 140: Starter, Investor, Pro, Partner ja, Free nein). Der Alexa-Skill hängt seit
-- mcp-frei-1 an der eigenen Vorschau alexa und bleibt gesperrt (nicht in der Datenschutzerklärung).
INSERT INTO vorschau_freigaben (schluessel, fuer_alle, geaendert_von, geaendert_am)
VALUES ('mcp', TRUE, 'migration 145 (Marcel 04.12.2026)', NOW())
ON CONFLICT (schluessel) DO UPDATE SET fuer_alle = TRUE, geaendert_von = EXCLUDED.geaendert_von, geaendert_am = NOW();
