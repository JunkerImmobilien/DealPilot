-- 029_markt_messung_kreis.sql — v5310g1 · Kaufpreise je Abruf und Marktkennzahlen je Kreis (30.11.2026)
-- Marcel 30.11.2026: „Bei den Quadratmeterpreisen und den ortsüblichen Mieten … bei jedem Kundenabruf dann
-- auswerten … und in die Datenbank schreiben“. Gleiche Regeln wie 028 (v5090): nur die Kennzahl, die der
-- Bericht ohnehin abruft, kein Zusatzabruf, keine Rohangebote, keine Adressen, keine Offer-IDs. Abrufe auf
-- Vorrat sind ausdrücklich NICHT gewollt (Marcel 30.11.2026). Noch NICHT in der Rechnung.

-- 1) Angebotskaufpreise je Abruf, gleich aufgebaut wie mb.angebot_miete_messung
CREATE TABLE IF NOT EXISTS mb.angebot_kauf_messung (
  id             BIGSERIAL PRIMARY KEY,
  jahr           INT  NOT NULL,
  monat          INT  NOT NULL,
  ags            TEXT,                      -- 8-stellig, sonst Kreis
  land           TEXT,                      -- erste zwei Stellen der AGS
  objektart      TEXT NOT NULL,             -- wohnung | haus | mfh
  wfl_klasse     TEXT,                      -- Zensus-Klasse der Wohnfläche (beim MFH die ganze Fläche)
  bj_klasse      TEXT,                      -- Zensus-Klasse des Baujahrs
  median_eur_qm  NUMERIC(10,2) NOT NULL,
  q25_eur_qm     NUMERIC(10,2),
  q75_eur_qm     NUMERIC(10,2),
  n              INT NOT NULL,
  radius_m       INT,
  gruppe         TEXT,                      -- Filterstufe der Suche (eng | mittel | weit …)
  zeitfenster_monate INT,
  erbbau         BOOLEAN,                   -- das ANGEFRAGTE Objekt steht im Erbbaurecht (die Angebote nicht unbedingt)
  quelle         TEXT NOT NULL DEFAULT 'geomap',
  erfasst_am     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS angebot_kauf_messung_ort ON mb.angebot_kauf_messung (land, ags, objektart, wfl_klasse);
COMMENT ON TABLE mb.angebot_kauf_messung IS 'v5310g1 · zusammengefasste Angebotskaufpreise je Abruf (Median, n), ohne Rohangebote; noch nicht in der Rechnung';

ALTER TABLE mb.angebot_miete_messung ADD COLUMN IF NOT EXISTS erbbau BOOLEAN;

-- 2) Auswertung je Kreis, Objektart und Größenklasse (monatlicher Takt, services/MarktKennzahlService.js)
CREATE TABLE IF NOT EXISTS mb.markt_kennzahl_kreis (
  id          BIGSERIAL PRIMARY KEY,
  kreis       TEXT NOT NULL,                -- erste fünf Stellen der AGS
  land        TEXT,
  objektart   TEXT NOT NULL,                -- wohnung | haus | mfh
  wfl_klasse  TEXT NOT NULL DEFAULT 'alle', -- Zensus-Klasse oder 'alle'
  kennzahl    TEXT NOT NULL,                -- kauf_median_qm | miete_median_qm | faktor_neuvermietung | angebot_abschlag_pct
  wert        NUMERIC(12,3),
  q25         NUMERIC(12,3),
  q75         NUMERIC(12,3),
  n           INT NOT NULL,                 -- verschiedene Messungen (gleiche Abrufe zählen einmal)
  n_zeilen    INT,                          -- Zeilen vor dem Entdoppeln
  von         DATE,
  bis         DATE,
  belastbar   BOOLEAN NOT NULL DEFAULT false,   -- ab 20 Messungen
  methode     TEXT,
  stand       TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (kreis, objektart, wfl_klasse, kennzahl)
);
COMMENT ON TABLE mb.markt_kennzahl_kreis IS 'v5310g1 · Marktkennzahlen je Kreis aus eigenen Messungen je Abruf; belastbar ab 20 Messungen; noch nicht in der Rechnung';
