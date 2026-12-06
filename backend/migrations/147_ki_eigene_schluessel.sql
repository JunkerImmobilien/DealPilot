-- 147_ki_eigene_schluessel.sql  ·  v6220
--
-- EIGENER KI-SCHLUESSEL DES KUNDEN (Marcel 06.12.2026: Kunden sollen unter Einstellungen ihren eigenen
-- KI-Anbieter anbinden koennen, damit Pilot, Co-Pilot und Analysen ueber ihren Schluessel laufen).
--
-- Eine Zeile je Konto. Der Schluessel liegt NUR verschluesselt hier (AES-256-GCM, services/kiSchluessel.js,
-- Geheimnis KI_SCHLUESSEL_GEHEIMNIS aus .env). Format schluessel_enc: v1:iv:tag:ciphertext (base64).
--   endung        die letzten vier Zeichen fuer die Anzeige (••••1234), nie mehr
--   status        ungeprueft | ok | ungueltig | guthaben  (ungueltig/guthaben: Aufrufe brechen mit klarer
--                 Meldung ab, KEIN Rueckfall auf den Server-Schluessel)
--   anbieter      openai (anthropic als Folgeschritt vorgesehen)
-- Konto geloescht -> Zeile weg (ON DELETE CASCADE). Idempotent.

CREATE TABLE IF NOT EXISTS public.ki_eigene_schluessel (
    user_id         uuid PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
    anbieter        text NOT NULL DEFAULT 'openai' CHECK (anbieter IN ('openai', 'anthropic')),
    schluessel_enc  text NOT NULL,
    endung          text NOT NULL,
    status          text NOT NULL DEFAULT 'ungeprueft' CHECK (status IN ('ungeprueft', 'ok', 'ungueltig', 'guthaben')),
    status_text     text,
    geprueft_am     timestamptz,
    erstellt_am     timestamptz NOT NULL DEFAULT now(),
    geaendert_am    timestamptz NOT NULL DEFAULT now()
);
