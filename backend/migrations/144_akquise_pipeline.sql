-- 144_akquise_pipeline.sql  ·  v6150 · Akquise-Pipeline und ImmoMetrica-Wächter (services/mcp/pipeline.js, services/mcp/waechter.js)
--
-- Marcel 04.12.2026: „Dass wir das alles fremd steuern können“ über den Claude-Connector. Ein Akquise-Fall läuft
--   treffer → angeschrieben → expose_erhalten → geprueft → entschieden (anlegen | verwerfen)
-- Quelle: ImmoMetrica-Angebot (Wächter oder Hand), Exposé aus dem Postfach (akquise_expose) oder manuell.
--
-- Gespeichert werden NUR Eckdaten (Titel, Anschrift, Preis, Fläche, Miete, Rendite, Score, Urteil) und Verknüpfungen
-- (Inserats-Id, Link zum Inserat, Einlese-Vorgang, Objekt, Aufgabe und Mail-Entwurf im Hub). Keine Kontaktdaten,
-- keine Dateien, kein Volltext. Der Einlese-Vorgang (mcp_einlesen) wird nach 7 Tagen gelöscht, deshalb kein
-- Fremdschlüssel darauf, die nötigen Zahlen stehen in daten.
--
-- akquise_waechter: je Suchauftrag schaltbar, Ziel (höchster Preis, Mindestrendite, Preissenkung ab x Prozent).
-- Ausgewertet im vorhandenen ImmoMetrica-Takt (services/immometricaFlow.js, takt('immometricaFlow')).

CREATE TABLE IF NOT EXISTS akquise_pipeline (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status          TEXT NOT NULL DEFAULT 'treffer',
  entscheidung    TEXT NULL,
  quelle          TEXT NOT NULL DEFAULT 'manuell',
  titel           TEXT NULL,
  adresse         TEXT NULL,
  adresse_schluessel TEXT NULL,
  kaufpreis       NUMERIC(14,2) NULL,
  kaufpreis_vorher NUMERIC(14,2) NULL,
  kaltmiete_monat NUMERIC(12,2) NULL,
  wohnflaeche     NUMERIC(10,2) NULL,
  bruttorendite   NUMERIC(6,2) NULL,
  score           NUMERIC(5,1) NULL,
  stufe           TEXT NULL,
  urteil          TEXT NULL,
  immometrica_id  TEXT NULL,
  suche_id        TEXT NULL,
  inserat_link    TEXT NULL,
  expose_vorgang  UUID NULL,
  vorgang_ref     TEXT NULL,
  objekt_id       UUID NULL REFERENCES objects(id) ON DELETE SET NULL,
  hub_aufgabe_id  TEXT NULL,
  hub_entwurf_id  TEXT NULL,
  ereignisse      JSONB NOT NULL DEFAULT '[]'::jsonb,
  daten           JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT akquise_pipeline_status CHECK (status IN ('treffer', 'angeschrieben', 'expose_erhalten', 'geprueft', 'entschieden')),
  CONSTRAINT akquise_pipeline_entscheidung CHECK (entscheidung IS NULL OR entscheidung IN ('anlegen', 'verwerfen')),
  CONSTRAINT akquise_pipeline_quelle CHECK (quelle IN ('immometrica', 'expose', 'manuell'))
);
CREATE INDEX IF NOT EXISTS akquise_pipeline_nutzer ON akquise_pipeline (user_id, status, updated_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS akquise_pipeline_angebot ON akquise_pipeline (user_id, immometrica_id) WHERE immometrica_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS akquise_waechter (
  user_id          UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  suche_id         TEXT NOT NULL,
  name             TEXT NULL,
  aktiv            BOOLEAN NOT NULL DEFAULT false,
  max_preis        NUMERIC(14,2) NULL,
  min_rendite      NUMERIC(6,2) NULL,
  preissenkung_pct NUMERIC(6,2) NULL,
  mail_entwurf     BOOLEAN NOT NULL DEFAULT false,
  geaendert_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  letzte_auswertung_at TIMESTAMPTZ NULL,
  PRIMARY KEY (user_id, suche_id)
);

-- v6150 · Marktpreisindikation des Quick-Checks im Connector (Einstellung dp_qc_mpi_auto ausdrücklich an): je Anschrift einmal
CREATE TABLE IF NOT EXISTS mcp_mpi_merker (
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  schluessel  TEXT NOT NULL,
  mpi         JSONB NOT NULL,
  abgerufen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, schluessel)
);
