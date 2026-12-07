-- 151_ki_schluessel_fuer_alle.sql  ·  v6380 ki-frei-1
--
-- Marcel 07.12.2026: „KI-Schlüssel erstmal für alle Pakete“. Der eigene KI-Schlüssel (Einstellungen › KI-Anbieter,
-- Vorschau ki_eigener_schluessel, v6220) wird für alle angemeldeten Konten freigegeben, gleich welches Paket.
-- Weg wie bei mcp (Migration 145) und grafiken_neu (Migration 129): der Schalter „für alle“ in vorschau_freigaben,
-- sichtbar und ohne Rollout zurücknehmbar im Admin › Vorschau. Kein Plan-Merkmal, kein Preis, keine Stripe-Änderung.
-- Idempotent.
INSERT INTO vorschau_freigaben (schluessel, fuer_alle, geaendert_von, geaendert_am)
VALUES ('ki_eigener_schluessel', TRUE, 'migration 151 (Marcel 07.12.2026)', NOW())
ON CONFLICT (schluessel) DO UPDATE SET fuer_alle = TRUE, geaendert_von = EXCLUDED.geaendert_von, geaendert_am = NOW();
