-- 136_vivi_geloescht.sql  ·  v5390t5 (30.11.2026)
--
-- Ein Objekt, das es in ViVi nicht mehr gibt (404 und nicht mehr in der Objektliste des Kontos), wird nicht mehr
-- stumm geloest, sondern bekommt den Status 'geloescht'. So sieht der Nutzer in der Deal-Aktion, warum die Verknuepfung
-- endet, und kann das Objekt neu uebertragen oder mit einem anderen ViVi-Objekt verknuepfen. Der Takt liest nur
-- 'fertig', eine geloeschte Verknuepfung schlaegt also nie wieder fehl. Idempotent.
ALTER TABLE public.vivi_verknuepfung DROP CONSTRAINT IF EXISTS vivi_verknuepfung_anlage_status_check;
ALTER TABLE public.vivi_verknuepfung ADD CONSTRAINT vivi_verknuepfung_anlage_status_check
  CHECK (anlage_status IN ('laeuft','fertig','abgebrochen','geloescht'));
