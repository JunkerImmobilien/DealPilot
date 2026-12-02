-- 138 · landing-link-2 (Marcel 02.12.2026): Herkunft der Registrierung (z. B. "junker" fuer Besucher von junker-immobilien.io).
-- Nur eine kurze technische Kennung aus einer Weissliste (services/einzelcheck.js quelleSauber), kein Personenbezug.
ALTER TABLE users ADD COLUMN IF NOT EXISTS herkunft VARCHAR(20);
