#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════════
   tools/mcp-mietspiegel-pruefen.mjs — v5960 · Claude-Connector, Werkzeug mietspiegel
   A  ohne Datenbank, an den ECHTEN Dateien: Werkzeug registriert (eine Zeile in mcpWerkzeuge.js), Regel (11) in den
      Server-Instruktionen (mcpRpc.js), structuredContent-Weg, marktmiete verweist auf mietspiegel, Beschreibung nennt
      Mietspiegel/Vergleichsmiete/Mieterhöhung/Kappung/Mietpreisbremse und „statt Websuche“, eigene Kundentexte ohne
      Gedankenstrich und Semikolon, M8 an nachgebauten Routen-Antworten (gesperrter Gemeinde-Mietspiegel: kein
      Tabellenfeld, kein Rechenweg, keine Zu-/Abschlagsbeträge; Verbands-Mietspiegel: kein Verbandsname, nicht
      ausgebbar). Gegenprobe: dieselbe M8-Prüfung gegen eine freie Antwort muss anschlagen.
   B  --live  NUR Staging, im Container dealpilot-backend (tools/mcp-mietspiegel-pruefen.live.cjs per stdin):
      Testkonto, OAuth, Nachstellung Marcels Fall (marktmiete ohne Mietspiegel), dann je Stadt Connector gegen
      App-Route Zahl für Zahl. Räumt ab.
   Aufruf:  node tools/mcp-mietspiegel-pruefen.mjs [--live]     RC=0 sauber
   ═══════════════════════════════════════════════════════════════════════ */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let n = 0, fehler = 0;
function ok(b, t) { n++; if (!b) fehler++; console.log((b ? '  ok  ' : '  ROT ') + t); return b; }
const lies = (p) => fs.readFileSync(path.join(WURZEL, p), 'utf8');

console.log('A  ohne Datenbank, echte Dateien');
const M = require(path.join(WURZEL, 'backend/src/services/mcp/mietspiegel.js'));
const w = M.WERKZEUGE.find((x) => x.name === 'mietspiegel');
ok(!!w && w.stufe === 'lesen' && typeof w.fn === 'function', 'Werkzeug mietspiegel, Stufe lesen');
['Mietspiegel', 'VERGLEICHSMIETE', 'Mieterhöhung', 'Kappungsgrenze', 'Mietpreisbremse', 'Websuche', 'Näherung'].forEach((s) =>
  ok(w && w.beschreibung.indexOf(s) >= 0, 'Beschreibung nennt ' + s));
const mw = lies('backend/src/services/mcpWerkzeuge.js');
ok((mw.match(/require\('\.\/mcp\/mietspiegel'\)\.WERKZEUGE/g) || []).length === 1, 'mcpWerkzeuge.js: genau eine Registrierungszeile');
const rpc = lies('backend/src/services/mcpRpc.js');
ok(/\(11\) Mietspiegel[^']*immer zuerst das Werkzeug mietspiegel, keine Websuche als Wert/.test(rpc) && /Miete aus dem Netz nennst du höchstens als Vergleich/.test(rpc), 'mcpRpc.js: Regel (11) in den Instruktionen (v6450: Netz nie als Wert, nur als Vergleich)');
ok(/structuredContent: roh/.test(rpc) && /_darstellung\.markdown/.test(rpc), 'mcpRpc.js: Markdown, JSON und structuredContent');
/* v7400 · Investor-Regel: in Regel (11), in der Beschreibung und im Hinweis des Werkzeugs (Marcel 10.12.2026) */
{ const IM = require(path.join(WURZEL, 'backend/src/services/mcp/strategie.js')).INVESTOR_MIETE;
  ok(/Miete aus dem Netz nennst du höchstens als Vergleich[^\n]*\n\s*\+ require\('\.\/mcp\/strategie'\)\.INVESTOR_MIETE/.test(rpc), 'v7400 mcpRpc.js: INVESTOR_MIETE direkt in Regel (11)');
  /* v7410 · Maximum = Oberwert × Faktor, Schnitt und Spanne aus der genauesten Quelle, kein Abschlag bei der Neuvermietung */
  ok(w && w.beschreibung.indexOf(IM) >= 0 && /Oberwert × Faktor/.test(w.beschreibung) && /genauesten Quelle/.test(IM) && !/Abschlag/.test(w.beschreibung), 'v7410 Beschreibung mietspiegel: Investor-Regel, Maximum Oberwert × Faktor, Schnitt und Spanne aus der genauesten Quelle, kein Abschlag');
  const SG = require(path.join(WURZEL, 'backend/src/services/mcp/strategie.js'));
  ok(!/durchsetzbar|eher der Mittelwert/i.test(SG.HOCHRECHNUNG) && /120 % des Oberwerts/.test(SG.HOCHRECHNUNG) && /Oberwert plus 10 %/.test(SG.HOCHRECHNUNG) && !/Abschlag/.test(SG.HOCHRECHNUNG) && !/Rechnung mit dem Mittelwert steht daneben/.test(SG.HOCHRECHNUNG), 'v7410 HOCHRECHNUNG: Neuvermietung 120 % des Oberwerts bzw. plus 10 %, kein Abschlag, Mittelwert keine Empfehlung'); }
const aw = lies('backend/src/services/agentWerkzeuge.js');
ok(/NICHT fuer Mietspiegel[\s\S]{0,200}Werkzeug mietspiegel/.test(aw), 'marktmiete verweist auf mietspiegel');
const mb = lies('backend/src/routes/marktbericht.js');
ok(/router\.get\('\/mietspiegel', authenticate[\s\S]{0,120}mietspiegelHolen\(req\.user\.id, req\.query\)/.test(mb), 'App-Route und Connector rufen dieselbe Funktion mietspiegelHolen');

/* eigene Kundentexte: Zeichenketten des Moduls ohne – und ; (Kommentare und Code ausgenommen) */
const quelle = lies('backend/src/services/mcp/mietspiegel.js').replace(/\/\*[\s\S]*?\*\//g, '');
const texte = (quelle.match(/'(?:[^'\\\n]|\\.){12,}'/g) || []).filter((s) => / /.test(s) && !/[{}=()]|L\.push/.test(s));
const schlecht = texte.filter((s) => /[–;]/.test(s));
ok(!schlecht.length, 'eigene Kundentexte ohne Gedankenstrich und Semikolon (' + texte.length + ' Texte)' + (schlecht.length ? ': ' + schlecht.slice(0, 2).join(' | ') : ''));
ok(!/ImmobilienScout|Immowelt|GeoMap|PriceHubble|Sprengnetter/i.test(quelle), 'keine Portal- oder Anbieternamen');

/* M8 an nachgebauten Routen-Antworten (Felder wie GET /mietspiegel) */
const basis = { ags: '06412000', gemeinde: 'Musterstadt', art: 'qualifiziert', gefunden: true, url: 'https://example.invalid/ms.pdf', ersteller: 'Stadt Musterstadt',
  werte_verfuegbar: true, auswahl: { lage: [], lage_gebiet: [], ausstattung: [], merkmale: [{ merkmal: 'balkon', label: 'Balkon', art: 'eur', wert: null }] },
  werte: { mittel: 9.61, unten: 8.07, oben: 11.15, zelle: 'Feld X', rechnung: 'Basis 9,02 · Lage +0,59', seite: '11', dokument: 'Dok', url: 'https://example.invalid/d.pdf', hinweise: [] },
  vergleich_wohnung: { quelle: 'mietspiegel', qm: 9.61, unten: 8.07, mittel: 9.61, oben: 11.15, etikett: 'E', herkunft: 'H' }, wfl_wohnung: 70 };
function m8Verletzt(s) {
  const k = M._mietspiegelKopf(s), wo = M._wohnung(s, 70);
  const md = M._md({ anfrage: { ags: s.ags }, mietspiegel: k, wohnungen: [wo], fehlende_angaben: [], einschraenkungen: [] });
  return wo.mietspiegel_feld.feld != null || /9,02/.test(md) || /9,02/.test(JSON.stringify(wo)) || !!k.dokument;
}
const einzel = Object.assign({}, basis, { werte_einzelwert: true });
ok(!m8Verletzt(einzel), 'gesperrter Gemeinde-Mietspiegel: nur der eine Wert, kein Tabellenfeld, kein Rechenweg mit Beträgen');
ok(M._wohnung(einzel, 70).ortsuebliche_vergleichsmiete.eur_monat === 672.7, 'Miete je Monat = 9,61 × 70 = 672,70');
ok(m8Verletzt(basis), 'Gegenprobe: dieselbe Prüfung schlägt bei einem freien Mietspiegel an');
const verband = Object.assign({}, basis, { werte_gesperrt: true, werte_verfuegbar: false, ersteller: 'Mieterverein X e.V., Haus- und Grundeigentümerverein X e.V.', werte: null,
  vergleich_wohnung: { quelle: 'naeherung', qm: 6.78, unten: 5.92, mittel: 6.78, oben: 7.66, ca: true }, naeherung: { qm: 6.78, text: 'DealPilot-Näherung' } });
const kv = M._mietspiegelKopf(verband);
ok(kv.werte_in_dealpilot === 'nicht_ausgebbar' && !/Verein X/.test(JSON.stringify(kv)) && M._wohnung(verband, 70).stufe === 'naeherung_n', 'Verbands-Mietspiegel: nicht ausgebbar, kein Verbandsname, Stufe N');
const keiner = { ags: '05770016', gemeinde: 'Musterdorf', art: 'unklar', gefunden: true, werte_verfuegbar: false,
  vergleich_wohnung: { quelle: 'naeherung', qm: 5.83, unten: 5.09, mittel: 5.83, oben: 6.59, ca: true }, naeherung: { qm: 5.83 }, wfl_wohnung: 70 };
ok(M._mietspiegelKopf(keiner).vorhanden === false && M._wohnung(keiner, 70).stufe === 'naeherung_n', 'ohne Mietspiegel: vorhanden false, Stufe N');
ok(Object.keys(M.BEGRIFFE).length === 6, 'sechs getrennte Begriffe (Vergleichsmiete, Mietspiegel, Angebotsmiete, Ist-Miete, potenzielle Miete, Näherung)');

/* ── B · --live ── */
if (process.argv.includes('--live')) {
  const server = (process.argv.find((a) => a.startsWith('--server=')) || '--server=root@116.203.214.11').slice(9);
  if (server !== 'root@116.203.214.11') { ok(false, '--live nur gegen Staging (116.203.214.11)'); }
  else {
    console.log('B  Staging, echte Datenbank und öffentliche Adresse (Testkonto wird abgeräumt)');
    const code = lies('tools/mcp-mietspiegel-pruefen.live.cjs');
    const r = spawnSync('ssh', [server, 'docker exec -i -w /app dealpilot-backend node -'], { input: code, encoding: 'utf8', timeout: 300000 });
    const zeilen = String(r.stdout || '').split('\n').filter((l) => /^(OK|ROT|INFO) /.test(l));
    if (!zeilen.length) ok(false, 'kein Ergebnis aus dem Container: ' + String(r.stderr || r.stdout).trim().slice(0, 400));
    for (const l of zeilen) {
      if (l.startsWith('INFO ')) { console.log('  ..  ' + l.slice(5)); continue; }
      ok(l.startsWith('OK '), l.slice(l.indexOf(' ') + 1));
    }
    if (!/^ENDE/m.test(String(r.stdout || ''))) ok(false, 'Live-Lauf nicht bis zum Ende: ' + String(r.stderr || '').trim().slice(0, 400));
  }
}

console.log(fehler ? '\nROT: ' + fehler + ' von ' + n + ' Punkten' : '\nsauber (RC=0), ' + n + ' Punkte');
process.exit(fehler ? 1 : 0);
