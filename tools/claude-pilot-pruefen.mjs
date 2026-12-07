#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════════
   tools/claude-pilot-pruefen.mjs — claude-pilot-1 · Pilot im Fenster „DealPilot mit Claude verbinden“

   A  Abdeckung: jedes Werkzeug im Code (services/mcpWerkzeuge.liste() wie tools/list, Hub-Werkzeuge aus getrackten
      services/mcp/*.js mit eintrag() und AKTIONEN, geführte Abläufe aus prompts.js) hat einen Eintrag in der Wissensbasis
      oder eine begründete INTERN-Zeile, kein Eintrag nennt ein Werkzeug, das es nicht gibt, jede Rubrik hat Einträge,
      frontend/js/claude-pilot-wissen.js ist aktuell (tools/claude-pilot-wissen.mjs --pruefen).
   B  Kundentext: Wissensbasis, TEXTE des Piloten und das Fenster (mcp-apps.js anleitung): kein „–“, „—“, kein „;“,
      keine Datenquellen- oder Portalnamen, kein Alexa, kein Kerosin, Du-Form (kein „Sie“ als Anrede), kein Logo-Bild.
   C  Freitext ohne KI an der ECHTEN Suche (pilot-eins.js in einer vm, Rubrik Claude wie im Fenster, seit pilotprod-2;
      claude-pilot.js ist entfernt): 24 typische Fragen treffen als ersten Treffer den erwarteten Eintrag, zwei fremde Fragen
      finden nichts. Kein Aufruf von /ai/ in der Suche des Piloten.
   D  Fenster: Pilot statt Liste, Datenschutz aus der Wissensbasis mit Link, Alexa weg, Schließen nur per ×, Esc, Fertig.
      index.html lädt pilot-wissen.js und pilot-eins.js mit Buster (claude-pilot-wissen.js ist nur noch Zwischenstufe des Erzeugers).
   E  Gegenprobe: ein Werkzeug aus der Tabelle genommen → ROT, ein Semikolon im Text → ROT, eine Frage ohne Treffer → ROT.
   Aufruf:  node tools/claude-pilot-pruefen.mjs      RC=0 sauber
   ═══════════════════════════════════════════════════════════════════════ */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { WURZEL, ZIEL, bauen, tabelle } from './claude-pilot-wissen.mjs';

let n = 0, fehler = 0;
function ok(b, t) { n++; if (!b) fehler++; console.log((b ? '  ok  ' : '  ROT ') + t); return b; }
const lies = (p) => fs.readFileSync(path.join(WURZEL, p), 'utf8');

/* ── A · Abdeckung ── */
console.log('A  Abdeckung des Werkzeugbestands');
const T = await tabelle();
const B = await bauen();
ok(B.rot.length === 0, 'Wissensbasis deckt den Code ab (' + B.zahlen.werkzeuge + ' Werkzeuge, ' + B.zahlen.prompts + ' Abläufe, '
  + B.zahlen.eintraege + ' Einträge, ' + B.zahlen.intern + ' intern)' + (B.rot.length ? ': ' + B.rot.slice(0, 6).join(' | ') : ''));
const datei = fs.existsSync(ZIEL) ? fs.readFileSync(ZIEL, 'utf8').replace(/\r\n/g, '\n') : '';
ok(datei === B.text, 'frontend/js/claude-pilot-wissen.js ist aktuell (sonst node tools/claude-pilot-wissen.mjs)');

/* ── B · Kundentext ── */
console.log('B  Kundentext');
const ctx = { window: {}, console: { log() {}, warn() {} } };
ctx.window.window = ctx.window;
vm.createContext(ctx);
vm.runInContext(datei, ctx);
const W = ctx.window.DpClaudePilotWissen;
/* pilotprod-2 · der Pilot im Fenster ist pilot-eins.js mit pilot-wissen.js (claude-pilot.js ist entfernt) */
const pctx = { console: { log() {}, warn() {} }, innerWidth: 1280, setTimeout() {}, location: { search: '' }, DpVorschau: { istFrei: () => true },
  document: { readyState: 'complete', addEventListener() {}, getElementById: () => null }, addEventListener() {} };
pctx.window = pctx;
vm.createContext(pctx);
vm.runInContext(lies('frontend/js/pilot-wissen.js'), pctx);
/* v6440 · die Suche ist der gemeinsame Kern von Pilot und Connector (hilfe-suche-kern.js), die Daten dazu pilot-hilfe-daten.js */
vm.runInContext(lies('frontend/js/pilot-hilfe-daten.js'), pctx);
vm.runInContext(lies('frontend/js/hilfe-suche-kern.js'), pctx);
vm.runInContext(lies('frontend/js/pilot-eins.js'), pctx);
const P = pctx.DpPilot;
ok(!!(W && P && P.suche), 'Wissensbasis und Pilot laufen ohne Browser');
const appsQuelle = lies('frontend/js/mcp-apps.js');
const a0 = appsQuelle.indexOf('function anleitung('), a1 = appsQuelle.indexOf('window.DpMcpApps =');
const fenster = a0 > 0 && a1 > a0 ? appsQuelle.slice(a0, a1) : '';
ok(!!fenster, 'Fenster anleitung() in mcp-apps.js gefunden');
function fensterTexte(q) {
  const out = []; const re = /'((?:[^'\\]|\\.)*)'/g; let m;
  while ((m = re.exec(q))) out.push(m[1]);
  return out.map((s) => s.replace(/<[^>]*>/g, ' ').replace(/&[a-z]+;/g, ' ')).filter((s) => /[A-Za-zÄÖÜäöüß]{3}/.test(s));
}
const texte = [];
W.rubriken.forEach((r) => texte.push(['Rubrik ' + r.id, r.titel], ['Rubrik ' + r.id, r.satz]));
W.liste.forEach((e) => ['frage', 'antwort', 'sagen', 'kosten'].forEach((k) => { if (e[k]) texte.push([e.id + '.' + k, e[k]]); }));
W.datenschutz.forEach((s, i) => texte.push(['Datenschutz ' + (i + 1), s]));
Object.keys(P.TEXTE).forEach((k) => texte.push(['TEXTE.' + k, P.TEXTE[k]]));
fensterTexte(fenster).forEach((s) => texte.push(['Fenster', s]));
function pruefeTexte(liste) {
  const f = [];
  const VERBOTEN = /sprengnetter|pricehubble|immobilienscout|immoscout|immowelt|immonet|kleinanzeigen|on-geo|geomap|realestatepilot|kerosin|\bliter\b|alexa|amazon/i;
  liste.forEach(([wo, s]) => {
    if (/[–—]/.test(s)) f.push(wo + ': Gedankenstrich');
    if (/;/.test(s)) f.push(wo + ': Semikolon');
    if (VERBOTEN.test(s)) f.push(wo + ': verbotener Name „' + s.match(VERBOTEN)[0] + '“');
    if (/\b(Sie|Ihre?|Ihnen|Ihren)\b/.test(s.replace(/^Sie\b/, ''))) f.push(wo + ': Sie-Form');
  });
  return f;
}
const tf = pruefeTexte(texte);
ok(tf.length === 0, texte.length + ' Kundentexte ohne „–“, „;“, Quellen- und Portalnamen, Alexa, Sie-Form' + (tf.length ? ': ' + tf.slice(0, 6).join(' | ') : ''));
/* v6400 · das DealPilot-Logo (Wortmarke) steht im Kopf des Fensters, sonst kein Bild */
const ohneEigenesLogo = (fenster + lies('frontend/js/pilot-eins.js')).replace(/<img class="logo" src="\/assets\/dealpilot-wortmarke\.svg" alt="DealPilot" height="20">/g, '');
ok(!/<img|\.png|\.svg['"]|anthropic[^']*logo|claude[^']*logo/i.test(ohneEigenesLogo), 'kein Claude- oder Anthropic-Logo, nur das Wort (im Kopf nur das DealPilot-Logo)');
ok(W.liste.every((e) => e.antwort && e.frage && e.frage.endsWith('?')), 'jeder Eintrag hat Frage (mit ?) und Antwort');
ok(W.liste.filter((e) => e.werkzeuge.length).every((e) => e.sagen), 'jede Fähigkeit mit Werkzeug hat einen Beispielsatz für Claude');
ok(W.liste.filter((e) => e.kostet).every((e) => e.kosten), 'jede kostenpflichtige Fähigkeit nennt die Kosten (' + W.liste.filter((e) => e.kostet).map((e) => e.id).join(', ') + ')');
const hubFalsch = W.liste.filter((e) => e.werkzeuge.some((w) => /^hub_|^tagesplan$|^postfach$/.test(w)) && !e.hub).map((e) => e.id);
ok(hubFalsch.length === 0, 'Hub-Fähigkeiten tragen „Mit verknüpftem Makler-Hub“' + (hubFalsch.length ? ': ' + hubFalsch.join(', ') : ''));
ok(W.liste.filter((e) => e.hub).every((e) => /Makler-Hub/.test(e.antwort)), 'Hub-Antworten nennen den Makler-Hub im Text');

/* ── C · Freitext ohne KI ── */
console.log('C  Freitext an der echten Suche (ohne KI)');
const pilotQuelle = lies('frontend/js/pilot-eins.js').replace(/\r\n/g, '\n').replace(/\/\*[\s\S]*?\*\//g, '');
const sucheQuelle = (pilotQuelle.match(/function suche\([\s\S]*?\n  \}\n/) || [''])[0];
ok(!!sucheQuelle && !/apiCall|fetch\(|\/ai\/|XMLHttpRequest/.test(sucheQuelle), 'die Suche des Piloten ruft keine KI und keine API (keine Kosten für Neugierfragen)');
/* In der Rubrik Claude stehen auch die Hilfe-Abschnitte des Themas „DealPilot für Claude“ (wie tools/pilot-pruefen.mjs) */
const GLEICH = { verbinden_wie: ['h-claude-1'], trennen: ['h-claude-6'], platzhalter: ['h-claude-7'], wer_sieht: ['h-claude-7'], kosten: ['h-claude-5'] };
const cErw = (erw) => erw.map((x) => 'c-' + x).concat(...erw.map((x) => GLEICH[x] || []));
function testeFragen(TF, TL, quiet) {
  let rot = 0;
  TF.forEach((f) => {
    const t = P.suche(f.q, 3, { rubrik: 'claude' });
    const top = t[0] && t[0].e.id;
    const gut = !!top && cErw(f.erwartet).indexOf(top) >= 0;
    if (!gut) rot++;
    if (!quiet) ok(gut, '„' + f.q + '“ → ' + (top || 'nichts') + (gut ? '' : ' (erwartet ' + f.erwartet.join(' oder ') + ', dann ' + t.slice(1).map((x) => x.e.id).join(', ') + ')'));
  });
  TL.forEach((q) => { const t = P.suche(q, 3, { rubrik: 'claude' }); if (t.length) rot++; if (!quiet) ok(!t.length, '„' + q + '“ findet nichts' + (t.length ? ' (gefunden ' + t[0].e.id + ')' : '')); });
  return rot;
}
testeFragen(T.TESTFRAGEN, T.TESTFRAGEN_LEER, false);
ok(T.TESTFRAGEN.length >= 20, T.TESTFRAGEN.length + ' typische Fragen im Prüfsatz (mindestens 20)');

/* ── D · Fenster und Einbindung ── */
console.log('D  Fenster und Einbindung');
/* pilot-eins-1 · das Fenster nutzt seit 06.12.2026 den EINEN Piloten (pilot-eins.js, Rubrik Claude), geprüft von tools/pilot-pruefen.mjs */
ok(/DpPilot\.mount\(/.test(fenster), 'Fenster baut den Piloten ein (DpPilot.mount, seit pilot-eins-1)');
ok(!/alexa/i.test(fenster), 'Alexa-Abschnitt entfernt');
ok(/DpPilotWissen[\s\S]*datenschutz|DpClaudePilotWissen[\s\S]*datenschutz/.test(appsQuelle) && /dealpilot\.immo\/datenschutz\.html/.test(fenster), 'Datenschutz kurz aus der Wissensbasis, mit Link auf die Datenschutzerklärung');
ok(W.datenschutz.length >= 3 && W.datenschutz.length <= 4, 'Datenschutz kurz hat ' + W.datenschutz.length + ' Sätze (3 bis 4)');
const dsText = W.datenschutz.join(' ');
ok(/Platzhalter/.test(dsText) && /Ja/.test(dsText) && /Trennen/.test(dsText), 'Datenschutz nennt Platzhalter, Bestätigung und Trennen');
/* v6400 · Befund Datenschutz-Entwurf 07.12.2026: je Anbieter richtig (Claude/Anthropic, ChatGPT/OpenAI, im Fenster mit Wahl beide) */
{
  const q = appsQuelle.slice(appsQuelle.indexOf('function datenschutzFuer'), appsQuelle.indexOf('function datenschutzKurz'));
  const fuer = new Function(q + '; return datenschutzFuer;')();
  const c = W.datenschutz.map((x) => fuer(x, 'claude')).join(' '), g = W.datenschutz.map((x) => fuer(x, 'chatgpt')).join(' '), b = W.datenschutz.map((x) => fuer(x, 'beide')).join(' ');
  ok(/Anthropic/.test(c) && /Claude/.test(c) && !/OpenAI|ChatGPT/.test(c), 'Datenschutz für Claude: Claude und Anthropic');
  ok(/OpenAI/.test(g) && /ChatGPT/.test(g) && !/Anthropic|Claude/.test(g), 'Datenschutz für ChatGPT: ChatGPT und OpenAI, nirgends Claude oder Anthropic');
  ok(/Anthropic/.test(b) && /OpenAI/.test(b) && /Claude/.test(b) && /ChatGPT/.test(b), 'Datenschutz im Fenster mit Wahl: beide Anbieter');
  ok(/datenschutzKurz\(beide \? 'beide' : \(ziel === 'chatgpt' \? 'chatgpt' : 'claude'\)\)/.test(appsQuelle), 'Fenster wählt den Text nach dem Ziel (Claude, ChatGPT, beide)');
}
ok(!/e\.target\s*===\s*ov|target === ov/.test(fenster) && /'Escape'/.test(fenster) && /data-zu[^>]*>Fertig|Fertig<\/button>/.test(fenster), 'Schließen nur per ×, Esc oder Fertig (kein Klick daneben)');
const idx = lies('frontend/index.html');
const mW = idx.match(/<script src="js\/pilot-wissen\.js\?v=([^"]+)"/), mP = idx.match(/<script src="js\/pilot-eins\.js\?v=([^"]+)"/);
ok(/<script src="js\/pilot-hilfe-daten\.js\?v=[^"]+"><\/script><script src="js\/hilfe-suche-kern\.js\?v=[^"]+"><\/script><script src="js\/pilot-eins\.js/.test(idx), 'index.html lädt vor pilot-eins.js die Daten (pilot-hilfe-daten.js) und den Suchkern (hilfe-suche-kern.js), v6440');
ok(!!(mW && mP), 'index.html lädt pilot-wissen.js (mit den Claude-Einträgen) und pilot-eins.js mit Buster, seit pilot-eins-1' + (mW && mP ? ' (' + mW[1] + ', ' + mP[1] + ')' : ''));
const mA = idx.match(/<script src="js\/mcp-apps\.js\?v=([^"]+)"/);
/* v6180 · Hier stand „Buster enthält claude-pilot“. Seit mcp-frei-1 (eine spätere Änderung an mcp-apps.js mit eigenem Buster) war der Prüfer
   rot, obwohl der Buster neuer war. Gemeint war: nicht mehr der Stand VOR claude-pilot-1. Ob ein Buster älter ist als seine Datei, prüft
   tools/buster-ebenen-pruefen.mjs gegen git. */
ok(!!mA && ['start-verbinden-1', 'start-verbinden-1a'].indexOf(mA[1]) < 0, 'mcp-apps.js mit Buster nach claude-pilot-1 (' + (mA ? mA[1] : 'fehlt') + ')');

/* ── E · Gegenprobe ── */
console.log('E  Gegenprobe');
const ohne = Object.assign({}, T, { EINTRAEGE: T.EINTRAEGE.map((e) => e.id === 'pdf' ? Object.assign({}, e, { werkzeuge: [] }) : e) });
const g1 = await bauen(ohne);
ok(g1.rot.some((t) => /pdf_erstellen/.test(t)), 'pdf_erstellen aus der Tabelle genommen → ROT');
const mitFremd = Object.assign({}, T, { EINTRAEGE: T.EINTRAEGE.map((e) => e.id === 'pdf' ? Object.assign({}, e, { werkzeuge: e.werkzeuge.concat(['gibt_es_nicht']) }) : e) });
ok((await bauen(mitFremd)).rot.some((t) => /gibt_es_nicht/.test(t)), 'Werkzeug, das es im Code nicht gibt → ROT');
ok(pruefeTexte([['x', 'Claude liest; dann rechnet es']]).length === 1 && pruefeTexte([['x', 'Lesen – Rechnen']]).length === 1 && pruefeTexte([['x', 'Wie bei Alexa']]).length === 1,
  'Semikolon, Gedankenstrich und Alexa im Text → ROT');
ok(testeFragen([{ q: 'Wie wird das Wetter morgen?', erwartet: ['objekte'] }], [], true) === 1, 'Frage ohne passenden Eintrag → ROT');

console.log('\n' + (fehler ? 'ROT  ' + fehler + ' von ' + n : 'sauber  ' + n + ' Punkte'));
process.exit(fehler ? 1 : 0);
