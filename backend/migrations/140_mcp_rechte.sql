-- 140_mcp_rechte.sql  ·  v5900 · DealPilot für Claude: Rechte je Werkzeuggruppe als Plan-Merkmal
--
-- Marcel 03.12.2026: „prüfen, wer welches Paket gekauft hat … es kann sein, dass man nur den DealPiloten hat oder nur
-- den Maklerhub, oder beides.“ Die DealPilot-Werkzeuge des Connectors hängen deshalb an Plan-Merkmalen, nie an
-- Plannamen (services/mcpRechte.js). Die Hub-Werkzeuge entscheidet allein der Hub (services/mcpHub.js).
--
--   mcp_lesen      Objekte, Kennzahlen, Portfolio, Steuer, Ablage, Schnellcheck, Was-wäre-wenn, Co-Pilot,
--                  dazu die kostenpflichtigen Abrufe (Marktbericht über das Kontingent wie bisher)
--   mcp_schreiben  Objekt anlegen, Felder ändern, Vorgaben setzen
--   mcp_pdf        PDFs erzeugen
--
-- Jedes bezahlte DealPilot-Paket (Starter, Investor, Pro, Partner) bekommt alle drei - so viel konnte jedes Paket bis
-- v5890 über den Connector auch. Free hat kein DealPilot-Produkt im Sinne des Connectors (ein Konto nur mit Hub läuft
-- auf Free) und bekommt nur Hilfe und Pakete. Die Testphase läuft als Pro und ist dabei. Ausdrücklich false statt
-- fehlend, damit die Entscheidung je Plan in der Datenbank steht. Ändern = diese Merkmale je Plan umstellen.
UPDATE plans SET features = COALESCE(features, '{}'::jsonb) || '{"mcp_lesen": true, "mcp_schreiben": true, "mcp_pdf": true}'::jsonb
 WHERE id IN ('starter', 'investor', 'pro', 'partner');
UPDATE plans SET features = COALESCE(features, '{}'::jsonb) || '{"mcp_lesen": false, "mcp_schreiben": false, "mcp_pdf": false}'::jsonb
 WHERE id IN ('free');
