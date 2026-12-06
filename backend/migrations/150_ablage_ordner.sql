-- 150_ablage_ordner.sql  ·  v6340 · Einstellungen › Dokumente als Explorer
--
-- Marcel 06.12.2026: „Unter Einstellungen › Dokumente wollten wir doch auch einen richtigen Explorer mit
-- Ordnerstrukturen … wo man Ordner und Unterordner anlegen kann.“ Die Dateien kennen ihren Ordner schon
-- (dateien.ordner). Hier stehen nur die LEEREN bzw. selbst angelegten Ordner des Kontos (Pfad mit „/“,
-- höchstens 8 Ebenen, gesäubert wie dateiAblage.ordnerSauber). Keine Inhalte, keine Personendaten.
-- Gelesen und geschrieben nur von services/ablageOrdner.js, jede Abfrage mit user_id.

CREATE TABLE IF NOT EXISTS ablage_ordner (
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  pfad        TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, pfad)
);
