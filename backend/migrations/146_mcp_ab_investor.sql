-- 146_mcp_ab_investor.sql  ·  mcp-investor-1
--
-- Marcel 04.12.2026: „erst ab investor, business und enterprise nein“. DealPilot für Claude (Connector) gibt es ab dem
-- Paket Investor. Die Rechte hängen weiter allein an den Plan-Merkmalen mcp_lesen, mcp_schreiben, mcp_pdf
-- (Migration 140, services/mcpRechte.js). Starter verliert sie, Business und Enterprise bekommen sie ausdrücklich
-- false (vorher fehlend, das hieß schon nein, jetzt steht die Entscheidung je Plan in der Datenbank). Investor, Pro und
-- Partner bleiben true, Free bleibt false. Ein Starter-Konto mit bestehender Verbindung behält sie: Claude sieht danach
-- nur Hilfe und Pakete, jeder DealPilot-Aufruf antwortet mit dem Hinweis aufs Paket (mcpRechte.TEXT_GESPERRT).
-- Pläne werden NICHT entfernt. Idempotent (jsonb ||).
UPDATE plans SET features = COALESCE(features, '{}'::jsonb) || '{"mcp_lesen": false, "mcp_schreiben": false, "mcp_pdf": false}'::jsonb
 WHERE id IN ('starter', 'business', 'enterprise', 'free');
UPDATE plans SET features = COALESCE(features, '{}'::jsonb) || '{"mcp_lesen": true, "mcp_schreiben": true, "mcp_pdf": true}'::jsonb
 WHERE id IN ('investor', 'pro', 'partner');

-- Marcel 04.12.2026: „ja das ist ein Testkunde, also kann raus“. Business und Enterprise sind seit v1161 (13.08.2026)
-- unsichtbar und werden in planService/config.js/subscription.js auf free gemappt. Hier nur festgeschrieben: inaktiv und
-- nicht gelistet. NICHT gelöscht, subscriptions.plan_id zeigt per Fremdschlüssel darauf (ein Testabo, bleibt unverändert).
UPDATE plans SET is_active = FALSE, is_listed = FALSE WHERE id IN ('business', 'enterprise');
