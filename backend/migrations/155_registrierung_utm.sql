-- 155 · v7630 (Marcel 12.12.2026, „ja“): welche Kampagne zu einer fertigen Anmeldung gefuehrt hat.
-- Die Landing speichert nichts im Browser (Variante B, 30.11.2026). Die utm-Werte reisen nur ueber die Adresse
-- (frontend/landing/utm-weitergeben.js) bis in die App, die sie mit der Registrierung mitschickt.
-- Gespeichert werden NUR die fuenf utm-Werte und der Zeitpunkt, gekuerzt auf 80 Zeichen und auf ein sicheres
-- Zeichenset begrenzt (services/utmHerkunft.js). Keine IP, kein Geraet, kein weiterer Personenbezug.
-- Eine Zeile je Konto, faellt mit dem Konto (ON DELETE CASCADE). Idempotent.
CREATE TABLE IF NOT EXISTS registrierung_utm (
  user_id      UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  utm_source   VARCHAR(80),
  utm_medium   VARCHAR(80),
  utm_campaign VARCHAR(80),
  utm_term     VARCHAR(80),
  utm_content  VARCHAR(80),
  erfasst_am   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_registrierung_utm_erfasst ON registrierung_utm (erfasst_am);

-- Besuche je Motiv: die Landing-Zaehlung kannte nur utm_source und utm_campaign.
ALTER TABLE landing_events ADD COLUMN IF NOT EXISTS utm_medium  TEXT;
ALTER TABLE landing_events ADD COLUMN IF NOT EXISTS utm_content TEXT;
