-- 152_ablage_ordner_objekt.sql  ·  v6470 · eine Ablage: Objekt › Ordner › Dateien
--
-- Marcel 07.12.2026: „Ich hätte gern, wenn ich auf ‚Ablage mit Ordnern‘ klicke, dass ich in der Ablage die
-- Ordnerstruktur habe, wo auch die Objekte angelegt sind, mit Unterordnern.“ Der Explorer zeigt jetzt je Objekt
-- einen eigenen Ordnerbaum (dateien.object_id + dateien.ordner). Leere, selbst angelegte Ordner gehören damit
-- ebenfalls zu einem Objekt oder zu „Allgemein“ (object_id NULL, wie bisher alle Zeilen).
-- Gelesen und geschrieben nur von services/ablageOrdner.js, jede Abfrage mit user_id. Idempotent.

ALTER TABLE ablage_ordner ADD COLUMN IF NOT EXISTS object_id UUID NULL REFERENCES objects(id) ON DELETE CASCADE;
ALTER TABLE ablage_ordner DROP CONSTRAINT IF EXISTS ablage_ordner_pkey;
CREATE UNIQUE INDEX IF NOT EXISTS ablage_ordner_eindeutig
  ON ablage_ordner (user_id, COALESCE(object_id, '00000000-0000-0000-0000-000000000000'::uuid), pfad);
