/* tools/mcp-knoepfe-pruefen.mjs — v6400 · Knöpfe aller Ansichten, Jahresabschluss-Strecke, Belege nachreichen per Ziehen.

   Marcel 07.12.2026: „Wenn die Objektkacheln angezeigt werden und ich auf Steckbrief klicke oder auf Öffnen, macht er nichts.“
   Ursache (gemessen an ext-apps src/spec.types.ts und der Doku von Claude): ui/message verlangt content als LISTE von Blöcken, zehn der
   elf Ansichten schickten ein einzelnes Objekt. Der alte Prüfer nahm jede Form an. Hier spielt ein STRENGER Host die Regeln des SDK:
     ui/message     content muss eine Liste nicht leerer text-Blöcke sein (≤ 8000 Zeichen), sonst Fehler -32602
     ui/open-link   url muss https sein; Modus „ablehnen“ antwortet isError:true (Nutzer schließt das Fenster „Open external link“)
     tools/call     nur mit hostCapabilities.serverTools und nur für Werkzeuge mit „app“ in der Sichtbarkeit
   Abschnitte:
     A  ohne Browser: Inventur aller Knöpfe je Ansicht, jede nachricht() und jedes ui/open-link läuft über die Brücke (window.DPB),
        ansicht_rueckmeldung (Kürzel, Grenzen, nur app), Jahresabschluss-Strecke (jahr.strecke) mit erfundenen Daten
     B  Browser (Chrome headless, eigenes Profil, CSP wie _meta.ui.csp), strenger Host: Objekte (Steckbrief, Öffnen, Ablehnen mit
        Kopierhilfe, alter Host, Rückmeldung), Link als <a>, Jahresabschluss (fünf Schritte, Knopf je Schritt, Festschreiben nur als Bitte,
        Belege ziehen und hochladen an einen lokalen Nachbau des Fenster-Endpunkts), Portfolio-Dashboard; hell und dunkel, 720 und 390 px
     G  Gegenproben: Ansicht ohne Brücke scheitert am strengen Host, Strecke ohne Daten, Rückmeldung mit Unsinn
   Aufruf: node tools/mcp-knoepfe-pruefen.mjs [--ohne-browser] [--bilder=<ordner>]     RC=0 sauber
   --bilder legt Bildschirmfotos hell/dunkel ab (erfundene Daten). */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import Module, { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let n = 0, fehler = 0;
function ok(b, t) { n++; if (!b) fehler++; console.log((b ? '  ok  ' : '  ROT ') + t); return b; }

/* DB-Pool und fremde Pakete stummschalten (wie mcp-objekte-pruefen) */
const POOL = { query: async () => ({ rows: [], rowCount: 0 }) };
const origLoad = Module._load;
Module._load = function (req) {
  if (/[\\/]db[\\/]pool(\.js)?$/.test(req) || req === '../db/pool' || req === '../../db/pool') return POOL;
  if (!req.startsWith('.') && !req.startsWith('node:') && !Module.isBuiltin(req) && !path.isAbsolute(req)) {
    try { return origLoad.apply(this, arguments); } catch (e) {
      const leer = new Proxy(function () {}, { get: (t, k) => (k === 'then' ? undefined : leer), apply: () => leer, construct: () => leer });
      return leer;
    }
  }
  return origLoad.apply(this, arguments);
};
process.env.JWT_SECRET = process.env.JWT_SECRET || 'pruefer';
const B = (p) => path.join(WURZEL, 'backend', 'src', p);
const STIL = require(B('services/mcp/ansichtStil.js'));
const RM = require(B('services/mcp/rueckmeldung.js'));
const JAHR = require(B('services/mcp/jahr.js'));
const OB = require(B('services/mcp/objekte.js'));
const UI = path.join(WURZEL, 'backend', 'src', 'services', 'mcp', 'ui');

/* ── A · ohne Browser ── */
console.log('A  Inventur, Brücke, Rückmeldung, Strecke (ohne Browser)');
const ANSICHTEN = fs.readdirSync(UI).filter((f) => f.endsWith('.html')).sort();
ok(ANSICHTEN.length === 20 && ANSICHTEN.indexOf('unterlagen.html') >= 0 && ANSICHTEN.indexOf('bewertung.html') >= 0 && ANSICHTEN.indexOf('akquise.html') >= 0 && ANSICHTEN.indexOf('partner.html') >= 0 && ANSICHTEN.indexOf('hub.html') >= 0, 'zwanzig Ansichten in services/mcp/ui (v7390 unterlagen.html, v7220 bewertung.html, v7120 akquise.html, v6410 objektfragen.html, v6430 hilfe.html, v6450 strategie.html, v6460 mietpotenzial.html, v6520 partner.html, v6570 hub.html): ' + ANSICHTEN.join(', '));
const INVENTUR = [];
for (const f of ANSICHTEN) {
  const t = fs.readFileSync(path.join(UI, f), 'utf8');
  const knoepfe = new Set();
  (t.match(/<button[^>]*?data-([a-z-]+)/g) || []).forEach((m) => knoepfe.add(m.replace(/^.*data-/, '')));
  (t.match(/data-a="([a-z-]+)"/g) || []).forEach((m) => knoepfe.add('a=' + m.slice(8, -1)));
  const nachrichtUeberBruecke = /function nachricht\(text\) \{\s*if \(window\.DPB && typeof window\.DPB\.nachricht === 'function'\) return window\.DPB\.nachricht\(text\);/.test(t);
  const roheLinks = (t.match(/anfrage\('ui\/open-link'/g) || []).length, linksUeberBruecke = (t.match(/window\.DPB \? window\.DPB\.link\(/g) || []).length;
  const objektForm = (t.match(/content: \{ type: 'text'/g) || []).length;
  INVENTUR.push({ ansicht: f, knoepfe: Array.from(knoepfe).sort(), nachricht: nachrichtUeberBruecke, links: roheLinks + '/' + linksUeberBruecke, objektForm });
  ok(nachrichtUeberBruecke && roheLinks === linksUeberBruecke, f + ': nachricht() und ui/open-link über die Brücke (' + roheLinks + ' Links), Knöpfe: ' + Array.from(knoepfe).sort().join(' '));
}
const invArg = process.argv.find((x) => x.indexOf('--inventur=') === 0);
if (invArg) fs.writeFileSync(invArg.slice(11), JSON.stringify(INVENTUR, null, 1));
{
  const js = STIL.JS;
  ok(/content:\[\{type:"text",text:t\}\]/.test(js) && /falscheForm\(e\)\)return anfrage\("ui\/message",\{role:"user",content:\{type:"text"/.test(js), 'Brücke: ui/message zuerst als Liste, die alte Form nur nach „falsche Form“');
  ok(!/zeit[^;]*anfrage\("ui\/message"/.test(js) && /e\.code==="zeit"/.test(js), 'Brücke: nach Zeitüberschreitung kein zweites Senden, nur Kopierhilfe');
  ok(/ui\/open-link/.test(js) && /openExternal/.test(js) && /window\.open\(u,"_blank"\)/.test(js), 'Brücke: Link über ui/open-link, sonst openExternal, sonst window.open, sonst Kopierhilfe');
  ok(!/innerHTML/.test(js) && !/https?:\/\//.test(js) && !/claude|anthropic|openai\.com/i.test(js.replace(/window\.openai|"openai"|openai\.(sendFollowUpMessage|openExternal|callTool)/g, '')), 'Brücke: kein innerHTML, keine Adresse, keine Fremdmarke');
  ok(/\.slice\(0,7900\)/.test(js) && /\\u00ad\\u200b-\\u200d/.test(js), 'Brücke: Nachricht unter 8000 Zeichen, ohne unsichtbare Zeichen (Regeln von Claude)');
}
{
  ok(RM.EINTRAG.name === 'ansicht_rueckmeldung' && RM.EINTRAG._meta.ui.visibility.join() === 'app' && RM.EINTRAG.annotations.readOnlyHint === true && /Wann nehmen/.test(RM.EINTRAG.description), 'ansicht_rueckmeldung: nur für Ansichten, nur lesend, mit Wann nehmen');
  const z1 = RM.zeile({ ansicht: 'objekte', aktion: 'nachricht', ergebnis: 'ok', host: 'Claude AI' });
  ok(z1 && z1.werkzeug === 'ui:claude-ai:objekte:nachricht:ok' && z1.ok, 'Kürzel: ' + (z1 && z1.werkzeug));
  const z2 = RM.zeile({ ansicht: 'objekte', aktion: 'start', ergebnis: 'ok', host: 'claude-ai', faehig: 'openlinks,servertools,message,downloadfile' });
  ok(z2 && /:start:ok:dlmt$/.test(z2.werkzeug), 'Start: Fähigkeiten als Buchstaben (' + (z2 && z2.werkzeug) + ')');
  const z3 = RM.zeile({ ansicht: 'x'.repeat(300), aktion: 'link', ergebnis: 'abgelehnt<script>', host: 'h' });
  ok(z3 && z3.werkzeug.length <= 80 && !/[<>]/.test(z3.werkzeug) && z3.ok === false, 'Grenzen: höchstens 80 Zeichen, nur Kürzel, abgelehnt = nicht ok');
  ok(RM.zeile({ aktion: 'loeschen', ergebnis: 'ok' }) === null && RM.zeile({ aktion: 'link' }) === null, 'Gegenprobe: unbekannte Aktion oder ohne Ergebnis wird verworfen');
  const prot = [];
  const r = RM.aufruf(7, { user_id: 'u', zugang_id: 3 }, { aktion: 'link', ergebnis: 'ok', host: 'chatgpt', ansicht: 'objekte' }, (...a) => prot.push(a));
  ok(r.result.content[0].text === 'ok' && prot.length === 1 && prot[0][2] === 'ui:chatgpt:objekte:link:ok', 'aufruf: protokolliert genau ein Kürzel, quittiert ok');
}
/* Strecke mit erfundenen Daten */
const SCH = (miete, haus, steuer, fest) => [{ schritt: 'miete', name: 'Miete', stand: miete }, { schritt: 'wert', name: 'Wert', stand: 'in_der_app' },
  { schritt: 'haus', name: 'Haus & Belege', stand: haus }, { schritt: 'steuer', name: 'Steuer', stand: steuer }, { schritt: 'fest', name: 'Festschreiben', stand: fest }];
const ID = '0000000a-1111-4222-8333-444455556666';
const X = { ist_plan: { miete_ist: 14400, leer_monate: 0, restschuld_ist: null }, steuer: { stand: 'geplant', einnahmen: 15100, ergebnis_vv: -820 } };
const FEHLT = [{ unterlage: 'Hausgeldabrechnung' }, { unterlage: 'Grundsteuerbescheid' }];
{
  const S = JAHR.strecke(SCH('erledigt', 'teilweise', 'offen', 'offen'), X, FEHLT, 2025, 'Musterweg 3', ID);
  ok(S.schritte.length === 5 && S.schritte.map((s) => s.schritt).join() === 'miete,wert,haus,steuer,fest', 'Strecke: fünf Schritte in der Reihenfolge des Assistenten');
  ok(S.aktiv === 'wert' && S.schritte[0].fertig && S.schritte[0].naechster === null && !S.schritte[0].fehlt.length, 'aktiv = erster offener Schritt, erledigt ohne Knopf und ohne „fehlt“');
  const h = S.schritte[2];
  ok(h.fehlt.join() === 'Hausgeldabrechnung,Grundsteuerbescheid' && h.naechster.hochladen.id === ID && h.naechster.hochladen.jahr === 2025 && h.naechster.knopf === 'Belege nachreichen', 'Haus und Belege: fehlende Unterlagen, Knopf „Belege nachreichen“ mit id und Jahr');
  ok(S.schritte[3].fehlt.indexOf('Steuererklärung noch nicht abgegeben') >= 0 && /Steuer 2025/.test(S.schritte[3].naechster.nachricht), 'Steuer: was fehlt, Bitte für den Chat');
  const f = S.schritte[4];
  ok(f.naechster.knopf === 'Festschreiben anfragen' && !f.naechster.werkzeug && !f.naechster.hochladen && /frag mich/.test(f.naechster.nachricht) && f.fehlt.length === 3, 'Festschreiben: nur eine Bitte (kein Werkzeug), nennt die drei offenen Schritte');
  ok(S.schritte[0].fehlt.length === 0 && JAHR.strecke(SCH('offen', 'offen', 'offen', 'offen'), X, [], 2025, 'M', ID).schritte[0].fehlt.join() === 'Restschuld zum 31.12.2025', 'Miete: nur die wirklich fehlenden Werte (Restschuld), nichts geschätzt');
  const L = JAHR.strecke(SCH('offen', 'offen', 'offen', 'erst_nach_jahresende'), X, [], new Date().getFullYear(), 'M', ID);
  ok(L.laufendes_jahr === true && /nach dem 31\.12\./.test(L.schritte[4].fehlt[0]) && L.schritte[4].naechster.knopf === 'Was fehlt noch?', 'laufendes Jahr: Festschreiben erst nach dem 31.12., Knopf fragt nur nach');
  const leer = JAHR.strecke([], {}, [], 2025, 'M', ID);
  ok(leer.schritte.length === 0 && leer.aktiv === null, 'Gegenprobe: ohne Schritte keine Strecke, kein aktiver Schritt');
}
/* Dashboard des Portfolios (aus dem Portfolio-Stand, nichts gerechnet außer Monaten bis zum Ende der Zinsbindung) */
{
  OB._setzeHeute(() => new Date('2026-12-07T10:00:00Z'));
  const D = OB.dashboard({ objekte: [{ id: 'a', name: 'Musterweg 3', cashflow_nach_steuer_eur_jahr: 4200, darlehen_eur: 300000, restschuld_eur: 270000, zins_prozent: 3.6, zinsbindung_bis: '2027-06', investor_deal_score: 81 },
    { id: 'b', name: 'Am Markt 1', cashflow_nach_steuer_eur_jahr: -1800, darlehen_eur: 200000, restschuld_eur: 150000, zinsbindung_bis: '03/2034', investor_deal_score: 44 },
    { id: 'c', name: 'Bergweg 2', darlehen_eur: 100000, zinsbindung_bis: null, investor_deal_score: null }] });
  ok(D.cashflow.length === 2 && D.cashflow[1].nach_steuer === -1800, 'Dashboard: Cashflow je Objekt wie gespeichert (ohne Wert kein Balken)');
  ok(D.darlehen[0].name === 'Musterweg 3' && D.darlehen[0].monate_bis_ende === 6 && D.darlehen[0].lage === 'bald' && D.darlehen[1].bindung_bis === '03/2034' && D.darlehen[2].lage === 'offen' && D.bald_ende === 1, 'Dashboard: Zinsbindung sortiert, 6 Monate = bald, 03/2034 gelesen, ohne Datum offen');
  ok(D.verteilung.map((v) => v.versal + v.anzahl).join() === 'GUT1,SCHWACH1,OFFEN1', 'Dashboard: Score-Verteilung über die eine Kette (score-tiers), ohne Score als OFFEN');
}

/* ── B · Browser ── */
async function browser() {
  console.log('B  Browser, strenger Host (Regeln des SDK)');
  const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => fs.existsSync(p));
  if (!CHROME) return ok(false, 'Chrome nicht gefunden (mit --ohne-browser überspringen)');
  const ansicht = (f) => STIL.einbetten(fs.readFileSync(path.join(UI, f), 'utf8'));
  const LINK = 'https://app.staging.dealpilot.immo/?zu=1&obj=' + ID + '&reiter=objekt';
  const OBJ_SC = { art: 'objekte', ok: true, filter: { suche: 'Musterstadt' }, anzahl: 2, objekte: [
    { id: ID, nummer: 1, objektnummer: '2026-039', adresse: 'Musterweg 3, 12345 Musterstadt', objektart: 'MFH', status: 'bestand', status_text: 'Im Bestand', kaufpreis: 640000, wohnflaeche_m2: 420, baujahr: 1972,
      investor_deal_score: 74, ids: { versal: 'GUT', wort: 'Gut', farbe: 'green' }, dealscore: 68, ds: { versal: 'SOLIDE', wort: 'Solide', farbe: 'gold' }, link: LINK },
    { id: '0000000b-1111-4222-8333-444455556666', nummer: 2, objektnummer: '2026-040', adresse: 'Musterweg 5, 12345 Musterstadt', objektart: 'ETW', status: 'in_pruefung', status_text: 'In Prüfung', kaufpreis: 189000, wohnflaeche_m2: 68, baujahr: 1994,
      investor_deal_score: 58, ids: { versal: 'SOLIDE', wort: 'Solide', farbe: 'gold' }, dealscore: 55, ds: { versal: 'SOLIDE', wort: 'Solide', farbe: 'gold' }, link: LINK.replace('a-1111', 'b-1111') }] };
  const S = JAHR.strecke(SCH('erledigt', 'teilweise', 'offen', 'offen'), X, FEHLT, 2025, 'Musterweg 3', ID);
  const JA_SC = { ok: true, art: 'jahresabschluss', jahr: 2025, anzahl: 1, einzeln: true, objekte: [{ id: ID, bezeichnung: 'Musterweg 3', adresse: 'Musterweg 3, 12345 Musterstadt', objektnummer: '2026-039',
    schritte: SCH('erledigt', 'teilweise', 'offen', 'offen'), strecke: S, unterlagen_fehlen: FEHLT,
    abschluss: { steuer: { einnahmen: 15100, werbungskosten: 15920, ergebnis_vv: -820, steuerwirkung: 344, afa: 6200, schuldzinsen: 7400, stand: 'geplant' }, wasserfall: [{ art: 'start', name: 'Einnahmen', betrag: 15100 }, { art: 'minus', name: 'AfA', betrag: 6200 }, { art: 'minus', name: 'Finanzierungskosten', betrag: 7400 }, { art: 'minus', name: 'Bewirtschaftung und Nebenkosten', betrag: 2320 }, { art: 'ende', name: 'Ergebnis Anlage V', betrag: -820 }],
      ist_plan: { miete_plan: 14000, miete_ist: 14400, miete_abweichung: 400, leer_monate: 0, plan_vorhanden: true }, cashflow: { plan_vor_steuer: 2100, stand_vor_steuer: 2380, hinweis: '' }, kennzahlen: { dscr: 1.21, bruttorendite_pct: 6.4 },
      belege: { anzahl: 6, posten: 9 }, fortschritt: { erledigt: 1, von: 4 }, durchfuehren: [], sprung: { jahresabgleich: LINK } } }] };
  const PF_SC = OB.aufbereiten('portfolio_lesen', { vorhanden: true, stand: 'Stand 07.12.2026', so_sagen_anzahl: '4 Objekte im Bestand', daten: { portfolio_score: 71, anzahl_objekte: 4, objekte_im_payload: 4,
    vermoegensbilanz: { kaufpreissumme_eur: 1418000, gesamtinvestition_eur: 1552000, eigenkapital_eingesetzt_eur: 310000, restschuld_heute_eur: 1121000, miete_kalt_eur_jahr: 88200, kapitaldienst_eur_jahr: 61800, cashflow_vor_steuer_eur_jahr: 9100, cashflow_nach_steuer_eur_jahr: 11650, bruttomietrendite_prozent: 6.22, nettomietrendite_prozent: 4.7, dscr_portfolio: 1.27 },
    projektion: [{ jahr: 1, objektwert_eur: 1480000, restschuld_eur: 1096000 }, { jahr: 5, objektwert_eur: 1610000, restschuld_eur: 990000 }, { jahr: 10, objektwert_eur: 1790000, restschuld_eur: 840000 }],
    objekte: [['Musterweg 3', 'MFH', 4200, '2027-06', 74, 3.6], ['Musterweg 5', 'ETW', 2650, '2031-09', 58, 3.9], ['Musterweg 7', 'ETW', -1200, '2029-03', 41, 4.1], ['Musterweg 9', 'DHH', 6000, '2035-01', 86, 3.2]].map((x, i) => ({ id: '0000000' + (i + 1) + '-1111-4222-8333-444455556666', name: x[0], ort: 'Musterstadt', objektart: x[1],
      cashflow_nach_steuer_eur_jahr: x[2], darlehen_eur: 300000 - i * 40000, restschuld_eur: 270000 - i * 40000, zins_prozent: x[5], zinsbindung_bis: x[3], investor_deal_score: x[4], dealpilot_score: x[4] - 3, bruttomietrendite_prozent: 6 + i * 0.2, dscr: 1.1 + i * 0.1, wohnflaeche_qm: 80 + i * 30 })) } }, 'https://app.staging.dealpilot.immo');

  /* Nachbau des Fenster-Endpunkts (dokumente.fensterRouter): Schlüssel im Kopf, keine Anmeldedaten */
  const empfangen = [];
  let abfrage = 0;
  const FALL = { objekte: { f: 'objekte.html', sc: OBJ_SC }, jahr: { f: 'jahresabschluss.html', sc: JA_SC }, portfolio: { f: 'objekte.html', sc: PF_SC }, roh: { f: 'objekte.html', sc: OBJ_SC, roh: true },
    link: { html: STIL.einbetten('<!doctype html><html><head><title>DealPilot Eingabe</title><style>body{margin:0}</style></head><body><div class="marke"><i></i>DealPilot · Test</div><p><a id="a" href="' + LINK + '" target="_blank" rel="noopener">In DealPilot öffnen</a></p></body></html>'), sc: {} } };
  let web;
  const CSP = (basis) => "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self' " + basis + "; frame-src 'none'; object-src 'none'; base-uri 'self'";
  const HOST = (fall, thema, modus) => `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:${thema === 'dark' ? '#0b0b0a' : '#fff'}}iframe{display:block;width:100%;border:0;height:300px}</style></head><body>
<iframe id="f" sandbox="allow-scripts allow-same-origin allow-forms" src="/view/${fall}"></iframe><script>
const f=document.getElementById('f');window.__an=[];window.__fehler=[];window.__csp=[];const MODUS=${JSON.stringify(modus || 'gut')};
f.addEventListener('load',()=>{f.contentWindow.addEventListener('securitypolicyviolation',(e)=>window.__csp.push(e.violatedDirective+' '+e.blockedURI));f.contentWindow.addEventListener('error',(e)=>window.__fehler.push(String(e.message)));});
function antw(id,r){f.contentWindow.postMessage({jsonrpc:'2.0',id:id,result:r},'*')}function err(id,c,m){f.contentWindow.postMessage({jsonrpc:'2.0',id:id,error:{code:c,message:m}},'*')}
window.addEventListener('message',(ev)=>{const m=ev.data;if(!m||m.jsonrpc!=='2.0'||ev.source!==f.contentWindow)return;window.__an.push({method:m.method,params:m.params});
if(m.method==='ui/initialize')return antw(m.id,{protocolVersion:'2026-01-26',hostInfo:{name:'pruef-host',version:'1'},hostCapabilities:{openLinks:{},serverTools:{},message:{text:{}}},hostContext:{theme:'${thema}',displayMode:'inline'}});
if(m.method==='ui/message'){const c=m.params&&m.params.content;
  if(MODUS==='alt'){if(Array.isArray(c))return err(m.id,-32602,'Invalid params for ui/message');return antw(m.id,{});}
  if(!Array.isArray(c)||!c.length||c.some(b=>b.type!=='text'||!String(b.text||'').trim())||c.reduce((s,b)=>s+b.text.length,0)>8000)return err(m.id,-32602,'Invalid params for ui/message: expected array');
  return antw(m.id,MODUS==='ablehnen'?{isError:true}:{});}
if(m.method==='ui/open-link'){if(typeof(m.params&&m.params.url)!=='string'||!/^https:\\/\\//.test(m.params.url))return err(m.id,-32602,'Invalid URL');return antw(m.id,MODUS==='ablehnen'?{isError:true}:{});}
if(m.method==='tools/call'){const nm=m.params&&m.params.name;
  if(nm==='ansicht_rueckmeldung')return antw(m.id,{content:[{type:'text',text:'ok'}]});
  if(nm==='unterlagen_hochladen'&&!(m.params.arguments&&m.params.arguments.bestaetigt))return antw(m.id,{content:[{type:'text',text:'NICHTS ausgeführt.'},{type:'text',text:JSON.stringify({ok:false,nicht_ausgefuehrt:true,bestaetigung_noetig:true,naechster_aufruf:{name:'unterlagen_hochladen',arguments:Object.assign({},m.params.arguments,{bestaetigt:true})}})}],isError:true});
  if(nm==='unterlagen_hochladen')return antw(m.id,{content:[{type:'text',text:'{}'}],structuredContent:{ok:true,art:'hochladen',vorgang:'v-1',link:'${LINK}'},_meta:{'dealpilot/hochladen':{url:location.origin+'/fenster',schluessel:'K'.repeat(43),max_dateien:10,max_mb:20}}});
  return err(m.id,-32601,'tool not visible to app: '+nm);}
if(m.method==='ui/notifications/size-changed'){f.style.height=m.params.height+'px';return;}
if(m.method==='ui/notifications/initialized')f.contentWindow.postMessage({jsonrpc:'2.0',method:'ui/notifications/tool-result',params:{content:[],structuredContent:${JSON.stringify(FALL[fall].sc)}}},'*');});
</script></body></html>`;
  web = http.createServer((req, rs) => {
    const basis = 'http://127.0.0.1:' + web.address().port;
    const v = /^\/view\/([a-z]+)$/.exec(req.url);
    if (v && FALL[v[1]]) { const F = FALL[v[1]]; rs.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': CSP(basis) });
      return rs.end(F.html || (F.roh ? fs.readFileSync(path.join(UI, F.f), 'utf8') : ansicht(F.f))); }
    const h = /^\/host\/([a-z]+)\/(light|dark)(?:\/([a-z]+))?$/.exec(req.url);
    if (h && FALL[h[1]]) { rs.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return rs.end(HOST(h[1], h[2], h[3])); }
    if (req.url === '/fenster/dateien' && req.method === 'POST') {
      const teile = []; req.on('data', (c) => teile.push(c)); req.on('end', () => { const roh = Buffer.concat(teile).toString('latin1');
        empfangen.push({ schluessel: req.headers['x-dp-fenster'], cookie: req.headers.cookie || null, namen: (roh.match(/filename="([^"]+)"/g) || []).map((x) => x.slice(10, -1)), groesse: roh.length });
        rs.writeHead(202, { 'Content-Type': 'application/json' }); rs.end(JSON.stringify({ angenommen: (roh.match(/filename=/g) || []).length, status: 'liest', vorgang: 'v-1' })); });
      return;
    }
    if (req.url === '/fenster' && req.method === 'GET') { abfrage++; rs.writeHead(200, { 'Content-Type': 'application/json' });
      return rs.end(JSON.stringify(abfrage < 2 ? { status: 'liest', fortschritt: { fertig: 0, gesamt: 2 }, dateien: [] } : { status: 'fertig', fortschritt: { fertig: 2, gesamt: 2 },
        dateien: [{ nr: 1, name: 'hausgeld-2025.pdf', art: 'hausgeldabrechnung', ordner: 'Hausgeld/2025', ablage: 'abgelegt' }, { nr: 2, name: 'grundsteuer-2025.pdf', art: 'grundsteuerbescheid', ordner: 'Steuer/2025', ablage: 'abgelegt' }] })); }
    rs.writeHead(404); rs.end();
  });
  await new Promise((r) => web.listen(0, '127.0.0.1', r));
  const basis = 'http://127.0.0.1:' + web.address().port;
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'mk-chrome-'));
  const ch = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0', '--user-data-dir=' + profil, 'about:blank'], { stdio: 'ignore' });
  let port = null;
  for (let i = 0; i < 100 && !port; i++) { await new Promise((r) => setTimeout(r, 100)); try { port = fs.readFileSync(path.join(profil, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch (e) { /* */ } }
  if (!port) { ch.kill(); web.close(); return ok(false, 'Chrome startet nicht'); }
  const seiten = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
  const ws = new WebSocket(seiten.find((s) => s.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  let cid = 0; const warten = {}, ausnahmen = [];
  ws.addEventListener('message', (ev) => { const m = JSON.parse(ev.data); if (m.id && warten[m.id]) { warten[m.id](m); delete warten[m.id]; } if (m.method === 'Runtime.exceptionThrown') ausnahmen.push(m.params.exceptionDetails.text); });
  const cdp = (method, params) => new Promise((r) => { const id = ++cid; warten[id] = r; ws.send(JSON.stringify({ id, method, params: params || {} })); });
  await cdp('Runtime.enable'); await cdp('Page.enable');
  const js = async (a) => { const r = await cdp('Runtime.evaluate', { expression: a, awaitPromise: true, returnByValue: true }); return r.result && r.result.result ? r.result.result.value : undefined; };
  const D = "document.getElementById('f').contentDocument";
  const schlaf = (ms) => new Promise((r) => setTimeout(r, ms));
  async function bis(ausdruck, ms) { for (let i = 0; i < (ms || 4000) / 100; i++) { if (await js(ausdruck)) return true; await schlaf(100); } return false; }
  async function laden(fall, thema, breite, modus) {
    ausnahmen.length = 0;
    await cdp('Emulation.setDeviceMetricsOverride', { width: breite, height: 1100, deviceScaleFactor: 1, mobile: false });
    await cdp('Page.navigate', { url: basis + '/host/' + fall + '/' + thema + (modus ? '/' + modus : '') });
    await bis(`(()=>{try{const d=${D};return !!d.querySelector('.marke[data-dpwm]')&&!d.querySelector('#app>.leer:only-child')}catch(e){return false}})()`, 5000);
    await schlaf(300);
  }
  const an = async () => JSON.parse(await js('JSON.stringify(window.__an)') || '[]');
  const klick = (sel) => js(`(()=>{const e=${D}.querySelector(${JSON.stringify(sel)});if(!e)return false;e.click();return true})()`);
  const kasten = () => js(`(()=>{const h=${D}.getElementById('dpb-hinweis');if(!h||h.hidden)return null;const i=h.querySelector('input');return {text:h.textContent,kopie:i?i.value:null}})()`);
  const masse = () => js(`(()=>{const d=${D},r=d.documentElement;return {vw:r.clientWidth,sw:r.scrollWidth,csp:window.__csp,fehler:window.__fehler}})()`);
  const bilderArg = process.argv.find((x) => x.indexOf('--bilder=') === 0), bilder = bilderArg ? bilderArg.slice(9) : null;
  async function foto(name) {
    if (!bilder) return;
    fs.mkdirSync(bilder, { recursive: true });
    const h = await js(`Math.ceil(document.getElementById('f').getBoundingClientRect().height)`);
    const w = await js('document.documentElement.clientWidth');
    const r = await cdp('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: w, height: Math.min(h || 900, 4000), scale: 1 }, captureBeyondViewport: true });
    if (r.result && r.result.data) fs.writeFileSync(path.join(bilder, name + '.png'), Buffer.from(r.result.data, 'base64'));
  }
  try {
    /* B1 · Objekte: Steckbrief und Öffnen am strengen Host */
    await laden('objekte', 'light', 720);
    let a = await an();
    const ini = a.find((x) => x.method === 'ui/initialize');
    ok(ini && ini.params.appInfo && ini.params.appInfo.version === '6400' && !ini.params.clientInfo && ini.params.protocolVersion === '2026-01-26', 'ui/initialize nach Spezifikation (appInfo, appCapabilities, protocolVersion, ohne clientInfo)');
    await schlaf(300); a = await an();
    const start = a.find((x) => x.method === 'tools/call' && x.params.name === 'ansicht_rueckmeldung' && x.params.arguments.aktion === 'start');
    ok(start && start.params.arguments.host === 'pruef-host' && /openlinks/.test(start.params.arguments.faehig) && start.params.arguments.ansicht === 'objekte', 'Rückmeldung „start“ mit Host und Fähigkeiten (' + (start && JSON.stringify(start.params.arguments)) + ')');
    ok(await klick('[data-steck]'), 'Knopf „Steckbrief“ vorhanden');
    await schlaf(300); a = await an();
    const msg = a.filter((x) => x.method === 'ui/message');
    ok(msg.length === 1 && Array.isArray(msg[0].params.content) && msg[0].params.content[0].type === 'text' && /Steckbrief von Objekt 2026-039/.test(msg[0].params.content[0].text) && msg[0].params.role === 'user',
      'Steckbrief: EIN ui/message, content als Liste, vom strengen Host angenommen');
    let k = await kasten();
    ok(k && /An den Chat übergeben/.test(k.text) && k.kopie === null, 'Steckbrief: Hinweis in der Ansicht „An den Chat übergeben … Eingabefeld“');
    ok(a.some((x) => x.method === 'tools/call' && x.params.name === 'ansicht_rueckmeldung' && x.params.arguments.aktion === 'nachricht' && x.params.arguments.ergebnis === 'ok'), 'Rückmeldung „nachricht ok“');
    ok(await klick('[data-link]'), 'Knopf „In DealPilot öffnen“ vorhanden');
    await schlaf(300); a = await an();
    const ol = a.filter((x) => x.method === 'ui/open-link');
    ok(ol.length === 1 && ol[0].params.url === LINK, 'Öffnen: ui/open-link mit der App-Adresse des Objekts (' + (ol[0] && ol[0].params.url) + ')');
    await foto('objekte-knopf-hell');
    /* B2 · Chat lehnt ab: Kopierhilfe */
    await laden('objekte', 'light', 720, 'ablehnen');
    await klick('[data-link]'); await schlaf(300); k = await kasten();
    ok(k && k.kopie === LINK && /nicht geöffnet/.test(k.text), 'Link abgelehnt: Adresse zum Kopieren in der Ansicht');
    await klick('[data-steck]'); await schlaf(300); k = await kasten();
    ok(k && /Steckbrief von Objekt 2026-039/.test(k.kopie || '') && /nicht übernommen/.test(k.text), 'Nachricht abgelehnt: Satz zum Kopieren');
    await klick('[data-dpb="kopie"]'); await schlaf(200);
    ok(/Kopiert|Strg\+C/.test(await js(`${D}.querySelector('[data-dpb="kopie"]').textContent`)), 'Kopieren-Knopf reagiert');
    await foto('objekte-kopierhilfe-hell');
    /* B3 · alter Host (nimmt nur die Einzelform): zweiter Versuch in alter Form */
    await laden('objekte', 'light', 720, 'alt');
    await klick('[data-steck]'); await schlaf(400); a = await an();
    const alt = a.filter((x) => x.method === 'ui/message');
    ok(alt.length === 2 && Array.isArray(alt[0].params.content) && !Array.isArray(alt[1].params.content) && /An den Chat übergeben/.test((await kasten() || {}).text || ''), 'alter Host: erst Liste, nach -32602 einmal die Einzelform, dann angenommen');
    /* B4 · <a target=_blank> über die Brücke */
    await laden('link', 'light', 720);
    await klick('#a'); await schlaf(300); a = await an();
    ok(a.filter((x) => x.method === 'ui/open-link').length === 1 && a.find((x) => x.method === 'ui/open-link').params.url === LINK, 'Link als <a target=_blank>: läuft über ui/open-link (in der Sandbox öffnet ein Anker sonst nichts)');
    /* G1 · Gegenprobe: Ansicht ohne Brücke (Stand vor v6400) */
    await laden('roh', 'light', 720);
    await klick('[data-steck]'); await schlaf(400); a = await an();
    const g = a.filter((x) => x.method === 'ui/message');
    ok(g.length === 1 && !Array.isArray(g[0].params.content) && !(await kasten()), 'Gegenprobe: Ansicht ohne Brücke schickt die Einzelform, der strenge Host lehnt ab, nichts in der Ansicht (genau Marcels Befund)');

    /* B5 · Jahresabschluss-Strecke */
    for (const thema of ['light', 'dark']) for (const br of [720, 390]) {
      await laden('jahr', thema, br);
      const m = await js(`(()=>{const d=${D};const l=[...d.querySelectorAll('ol.strecke li')];return {n:l.length,aktiv:(d.querySelector('ol.strecke li.aktiv')||{getAttribute:()=>null}).getAttribute('data-st'),ok:d.querySelectorAll('ol.strecke li.ok').length,karte:(d.querySelector('[data-st-karte]')||{getAttribute:()=>null}).getAttribute('data-st-karte'),
        fehlt:[...d.querySelectorAll('.st-karte ul.fehlt li')].map(x=>x.textContent),knopf:(d.querySelector('.st-karte .knoepfe button')||{}).textContent,vw:d.documentElement.clientWidth,sw:d.documentElement.scrollWidth,csp:window.__csp,fehler:window.__fehler}})()`);
      const t = (thema === 'dark' ? 'dunkel' : 'hell') + ' ' + br + ' px';
      ok(m && m.n === 5 && m.aktiv === 'wert' && m.ok === 1 && m.karte === 'wert' && m.sw <= m.vw && !m.csp.length && !m.fehler.length && !ausnahmen.length,
        'Strecke ' + t + ': fünf Schritte, Miete erledigt, Wert aktiv und offen, kein Überlauf, keine CSP-Sperre' + (m ? ' (' + m.sw + '/' + m.vw + ')' : ''));
      await foto('jahresabschluss-strecke-' + (thema === 'dark' ? 'dunkel' : 'hell') + '-' + br);
    }
    await laden('jahr', 'light', 720);
    const proSchritt = [];
    for (const st of ['miete', 'wert', 'haus', 'steuer', 'fest']) {
      await klick(`ol.strecke li[data-st="${st}"]`); await schlaf(150);
      proSchritt.push(await js(`(()=>{const d=${D};const k=d.querySelector('[data-st-karte]');return k.dataset.stKarte+':'+[...k.querySelectorAll('.knoepfe button')].map(b=>b.textContent).join('|')})()`));
    }
    ok(proSchritt.join(' ') === 'miete: wert:Wert ansehen haus:Belege nachreichen|Im Chat steuer:Steuer im Chat prüfen fest:Festschreiben anfragen', 'Knopf je Schritt: ' + proSchritt.join(' '));
    await klick('ol.strecke li[data-st="fest"]'); await schlaf(150);
    await klick('.st-karte button[data-a="fuehren"]'); await schlaf(300); a = await an();
    ok(a.some((x) => x.method === 'ui/message' && /festschreiben\. Zeig mir vorher/.test(x.params.content[0].text)) && !a.some((x) => x.method === 'tools/call' && /festschreiben/.test(x.params.name)),
      'Festschreiben: nur eine Bitte an den Chat, nie jahresabschluss_festschreiben aus der Ansicht');
    /* B6 · Belege nachreichen: Ziehen, Hochladen, Stand */
    await klick('ol.strecke li[data-st="haus"]'); await schlaf(150);
    await klick('.st-karte button[data-a="hoch"]');
    ok(await bis(`!!${D}.querySelector('[data-a="hoch-ja"]')`, 3000) && !(await js(`!!${D}.getElementById('ja-drop')`)), 'Belege nachreichen: erst die Rückfrage des Bestätigungstors in der Ansicht, noch kein Feld');
    await klick('[data-a="hoch-ja"]');
    ok(await bis(`!!${D}.getElementById('ja-drop')`, 3000), 'nach „Ja, Belege hochladen“: Feld zum Hineinziehen erscheint');
    a = await an();
    const hc = a.filter((x) => x.method === 'tools/call' && x.params.name === 'unterlagen_hochladen');
    ok(hc.length === 2 && hc[0].params.arguments.id === ID && hc[0].params.arguments.jahr === 2025 && !hc[0].params.arguments.bestaetigt && hc[1].params.arguments.bestaetigt === true,
      'tools/call unterlagen_hochladen mit id und Jahr 2025, dann genau naechster_aufruf mit bestaetigt');
    await foto('jahresabschluss-belege-ziehen-hell');
    await js(`(()=>{const d=${D},w=document.getElementById('f').contentWindow,dt=new w.DataTransfer();
      dt.items.add(new w.File(['%PDF-1.4 erfunden'],'hausgeld-2025.pdf',{type:'application/pdf'}));dt.items.add(new w.File(['x'],'grundsteuer-2025.pdf',{type:'application/pdf'}));dt.items.add(new w.File(['MZ'],'tool.exe',{type:'application/x-msdownload'}));
      const z=d.getElementById('ja-drop');z.dispatchEvent(new w.DragEvent('dragover',{dataTransfer:dt,bubbles:true,cancelable:true}));z.dispatchEvent(new w.DragEvent('drop',{dataTransfer:dt,bubbles:true,cancelable:true}));return true})()`);
    await schlaf(200);
    const liste = await js(`[...${D}.querySelectorAll('#ja-liste li span:first-child')].map(x=>x.textContent).join(',')`);
    ok(liste === 'hausgeld-2025.pdf,grundsteuer-2025.pdf' && /tool\.exe/.test(await js(`${D}.getElementById('ja-hoch-stand').textContent`)), 'Ziehen: zwei PDF übernommen, .exe abgewiesen mit Hinweis');
    await klick('[data-a="hoch-los"]');
    ok(await bis(`/Fertig gelesen/.test(${D}.getElementById('ja-hoch-stand').textContent)`, 8000), 'Hochladen: 202, dann Stand bis „Fertig gelesen und im Objekt abgelegt“');
    ok(empfangen.length === 1 && empfangen[0].schluessel === 'K'.repeat(43) && empfangen[0].cookie === null && empfangen[0].namen.join() === 'hausgeld-2025.pdf,grundsteuer-2025.pdf',
      'Endpunkt bekam die zwei Dateien, Schlüssel im Kopf X-DP-Fenster, keine Anmeldedaten (Cookie)');
    ok(/abgelegt/.test(await js(`${D}.getElementById('ja-liste').textContent`)) && await js(`!!${D}.querySelector('#ja-hoch-stand button[data-a="fuehren"]')`), 'Ablage je Datei sichtbar, Knopf „Im Chat weitermachen“');
    await foto('jahresabschluss-belege-fertig-hell');
    /* B7 · Portfolio-Dashboard */
    for (const thema of ['light', 'dark']) for (const br of [720, 390]) {
      await laden('portfolio', thema, br);
      const m = await js(`(()=>{const d=${D};return {p:[...d.querySelectorAll('[data-panel]')].map(x=>x.dataset.panel).join(','),cf:d.querySelectorAll('.cf .bahn').length,dl:d.querySelectorAll('.panel .dl').length,bald:d.querySelectorAll('.dl.bald').length,
        v:d.querySelectorAll('.vert span').length,kpi:d.querySelectorAll('.kpi').length,vw:d.documentElement.clientWidth,sw:d.documentElement.scrollWidth,csp:window.__csp,fehler:window.__fehler}})()`);
      const t = (thema === 'dark' ? 'dunkel' : 'hell') + ' ' + br + ' px';
      ok(m && m.p === 'cashflow,verteilung,darlehen' && m.cf === 4 && m.dl === 4 && m.bald === 1 && m.v === 4 && m.kpi === 11 && m.sw <= m.vw && !m.csp.length && !m.fehler.length,
        'Portfolio-Dashboard ' + t + ': Kacheln, Cashflow je Objekt, Score-Verteilung, Darlehen und Zinsbindung (eine endet bald), kein Überlauf' + (m ? ' (' + m.p + ', ' + m.sw + '/' + m.vw + ')' : ''));
      await foto('portfolio-dashboard-' + (thema === 'dark' ? 'dunkel' : 'hell') + '-' + br);
    }
    /* Objekte hell und dunkel (Kopf mit Logo) */
    for (const thema of ['light', 'dark']) { await laden('objekte', thema, 720); const ms = await masse(); ok(ms.sw <= ms.vw && !ms.csp.length && !ms.fehler.length, 'Objekte ' + thema + ': kein Überlauf, keine Sperre'); await foto('objekte-' + (thema === 'dark' ? 'dunkel' : 'hell')); }
  } finally { ws.close(); ch.kill(); web.close(); }
}
if (!process.argv.includes('--ohne-browser')) await browser();

console.log(fehler ? '\nROT: ' + fehler + ' von ' + n + ' Punkten' : '\nsauber (RC=0), ' + n + ' Punkte');
process.exit(fehler ? 1 : 0);
