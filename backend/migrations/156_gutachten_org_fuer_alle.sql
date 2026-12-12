-- 156_gutachten_org_fuer_alle.sql  ·  v7640 gutachten-frei-1
--
-- Marcel 12.12.2026: „wir sollten dann prod ausrollen das es passt … bitte einrichten und mit staging abgleichen“.
-- Die Werbung zum Restnutzungsdauer-Gutachten mit gutachten.org ist veröffentlicht, also bekommen alle angemeldeten
-- Konten die Knöpfe „Ersteinschätzung“ und „Gutachten beauftragen“ samt Routen (Vorschau gutachten_org, v3540).
-- Weg wie mcp (145) und ki_eigener_schluessel (151): Schalter „für alle“, im Admin › Vorschau ohne Rollout
-- zurücknehmbar. Gleich auf Staging und Prod. Idempotent.
INSERT INTO vorschau_freigaben (schluessel, fuer_alle, geaendert_von, geaendert_am)
VALUES ('gutachten_org', TRUE, 'migration 156 (Marcel 12.12.2026)', NOW())
ON CONFLICT (schluessel) DO UPDATE SET fuer_alle = TRUE, geaendert_von = EXCLUDED.geaendert_von, geaendert_am = NOW();
