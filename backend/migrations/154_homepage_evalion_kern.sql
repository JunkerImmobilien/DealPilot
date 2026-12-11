-- v7450 · Marcel 11.12.2026: jede Homepage-Anfrage durch den RND-Kern und abgleichen.
-- Objektangaben ohne Personendaten, Spanne des Partners, Ergebnis des Kerns.
ALTER TABLE homepage_evalion_anfragen ADD COLUMN IF NOT EXISTS eingaben JSONB NULL;
ALTER TABLE homepage_evalion_anfragen ADD COLUMN IF NOT EXISTS ergebnis JSONB NULL;
ALTER TABLE homepage_evalion_anfragen ADD COLUMN IF NOT EXISTS kern JSONB NULL;
