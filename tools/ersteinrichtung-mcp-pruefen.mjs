#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════
   ersteinrichtung-mcp-pruefen.mjs · v7610 · Ersteinrichtung mit Claude oder ChatGPT im Einrichtungsfenster

   Marcel 12.12.2026: „und für die promts für den mcp wäre eine ersteinrichtung in dealpilot auch gut … dann die
   einrichtung und den absprung und dann wird man halt durchgeführt“, zur Demo: „die ist gut. so machen … ja vor
   aussehen, kunden ohne investor ganz normales modal der einrichtung.“

   Prüft an den ECHTEN Dateien (frontend/js/onboarding.js, vorgaben-sync.js, konto-stammdaten.js, index.html):
     A  Schritt „Wie willst du einrichten?“ nur mit Plan-Merkmal mcp_lesen oder mcp_schreiben (streng true),
        unbekannter Plan = kein Schritt, zeige() setzt den Schritt aus _kiFrei()
     B  Reihenfolge: Weg vor Aussehen, danach die sieben Schritte unverändert
     C  Die Bitte nennt keine Werte des Kunden (Name, E-Mail, Anschrift), auch wenn sie im Browser stehen
     D  Kundentexte aller Ansichten (Claude und ChatGPT) ohne „–“ und „;“, Du-Form
     E  URLs: claude.ai/new?q= und chatgpt.com/?q=, Hin und Rück gleich (decodeURIComponent == Bitte)
     F  Kein eigener Statusabruf: kein /mcp-zugaenge, kein fetch in onboarding.js, Stand über DpPromptAuswahl.standLesen,
        Werte über DpVorgabenSync.nachziehen und DpKontoStammdaten.nachziehen
     G  ChatGPT-Satz wörtlich im Reiter ChatGPT, nicht bei Claude
     H  Handy: Hinweis „Verbinden geht am Rechner“
     I  Stand nach der Rückkehr (_kiStandZeilen): frisch gespeichert = angekommen mit Herkunft, alt oder leer = nicht
     J  Weiter beim Verbinden erst nach geprüfter Verbindung, „Doch hier einrichten“ immer, Esc schließt, Klick daneben nie
     K  nachziehen() ohne Neuladen (vorgaben-sync.js, konto-stammdaten.js) am echten Code mit nachgebautem Konto
     L  Buster v7610 in index.html, Gold nur als var(--wl-…)
   Dazu Gegenproben: je eine Manipulation an einer Kopie der Quelle muss ROT werden.
   RC 0 = sauber.
   ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════ */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lies = (p) => fs.readFileSync(path.join(WURZEL, p), 'utf8').replace(/\r\n/g, '\n');   /* Windows-Arbeitskopie mit CRLF */
const Q = {
  onb: lies('frontend/js/onboarding.js'),
  vs: lies('frontend/js/vorgaben-sync.js'),
  ks: lies('frontend/js/konto-stammdaten.js'),
  html: lies('frontend/index.html')
};

const CHATGPT_SATZ = 'In ChatGPT Plus und Pro kann der Assistent durch die Einrichtung führen, speichern geht dort nicht. Dann übernimmst du die Werte hier.';

/* ── Laufzeit: onboarding.js in einer nachgebauten Umgebung ─────────────────────────────────────────────────── */
class FakeStorage {
  constructor() { this._d = {}; }
  getItem(k) { return Object.prototype.hasOwnProperty.call(this._d, k) ? this._d[k] : null; }
  setItem(k, v) { this._d[k] = String(v); }
  removeItem(k) { delete this._d[k]; }
}
function umgebung(opt) {
  opt = opt || {};
  const ls = new FakeStorage();
  ls.setItem('dp_user_settings', JSON.stringify({ user_name: 'Erika Musterfrau', pdf_email: 'erika@example.invalid', pdf_address: 'Musterweg 7', pdf_city: 'Musterstadt' }));
  const doc = {
    readyState: 'complete', visibilityState: 'visible',
    addEventListener() {}, getElementById() { return null; }, querySelector() { return null; }, querySelectorAll() { return []; },
    createElement() { return { style: {}, setAttribute() {}, appendChild() {}, addEventListener() {} }; },
    head: { appendChild() {} }, body: { appendChild() {}, classList: { contains() { return false; } } }
  };
  const ctx = {
    console, Date, Math, JSON, encodeURIComponent, decodeURIComponent, parseInt, parseFloat, isFinite, Promise, Object, Array, String, Number,
    document: doc, localStorage: ls, sessionStorage: new FakeStorage(), Storage: FakeStorage,
    location: { origin: 'https://staging.example', search: '' }, navigator: {},
    matchMedia: () => ({ matches: !!opt.handy }),
    setTimeout: () => 0, clearTimeout: () => {}, CustomEvent: function () {}, addEventListener() {}, dispatchEvent() {}
  };
  ctx.window = ctx;
  if (opt.features !== undefined) ctx.DealPilotPlanReady = { features: opt.features };
  vm.createContext(ctx);
  return ctx;
}
function ladeOnb(quelle, opt) {
  const ctx = umgebung(opt);
  vm.runInContext(quelle, ctx, { filename: 'onboarding.js' });
  return ctx;
}

const text = (h) => String(h || '').replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();
const ANSICHTEN = ['wahl', 'verbinden', 'verbunden', 'zurueck', 'leer'];

/* ── Prüfungen als Funktionen über die Quellen, damit die Gegenproben dieselben Funktionen rufen ─────────────── */
function pruefen(q) {
  const fehler = [], gut = [];
  const ok = (b, t) => { (b ? gut : fehler).push(t); };
  let O, Oc;
  try { Oc = ladeOnb(q.onb, {}); O = Oc.DealPilotOnboarding; } catch (e) { fehler.push('onboarding.js lädt nicht: ' + e.message); return { fehler, gut }; }
  const K = O && O._ki;
  if (!K) { fehler.push('DealPilotOnboarding._ki fehlt'); return { fehler, gut }; }

  /* A · nur mit Plan-Merkmal */
  ok(K.frei({ mcp_lesen: true }) === true && K.frei({ mcp_schreiben: true }) === true, 'A Plan mit mcp_lesen oder mcp_schreiben: Weg-Schritt');
  ok(K.frei({}) === false && K.frei(null) === false && K.frei({ mcp_lesen: 'true', mcp_schreiben: 1 }) === false && K.frei({ mcp_lesen: false }) === false,
    'A Plan ohne Merkmal (Starter, Free, unbekannter Wert): kein Weg-Schritt');
  ok(K.frei() === false, 'A unbekannter Plan (DealPilotPlanReady fehlt): kein Weg-Schritt');
  try {
    const mit = ladeOnb(q.onb, { features: { mcp_lesen: true } }).DealPilotOnboarding._ki.frei();
    const ohne = ladeOnb(q.onb, { features: { plan: 'starter' } }).DealPilotOnboarding._ki.frei();
    ok(mit === true && ohne === false, 'A Merkmal aus DealPilotPlanReady.features gelesen');
  } catch (e) { ok(false, 'A Merkmal aus DealPilotPlanReady.features gelesen (' + e.message + ')'); }
  ok(/_mitWeg = _kiFrei\(\);/.test(q.onb) && /_imWeg = _mitWeg && !\(ab > 0\);/.test(q.onb), 'A zeige() setzt den Weg-Schritt nur aus _kiFrei()');
  ok(/if \(_imWeg\) return;/.test(q.onb), 'A ohne Weg bleibt _sichern() wie bisher (Weg-Schritt hat keine Felder)');
  ok(/DpVorschau\.frei\('mcp'\)/.test(q.onb) && /_imWeg = _mitWeg && !\(ab > 0\);\n\s*_kiVorschau\(\);/.test(q.onb) && /if \(ok \|\| !_mitWeg\) return;\n\s*_mitWeg = false;/.test(q.onb),
    'A zusätzlich Vorschau-Freigabe mcp (DpVorschau.frei): ohne Freigabe verschwindet der Weg');

  /* B · Reihenfolge */
  const mit = K.liste(true).map((x) => x.kurz), ohne = K.liste(false).map((x) => x.kurz);
  ok(mit.join() === 'Weg,Aussehen,Daten,Finanzierung,Steuer,Bewertung,Detailgrad,Hilfe', 'B mit Merkmal: Weg vor Aussehen (' + mit.join(' › ') + ')');
  ok(ohne.join() === 'Aussehen,Daten,Finanzierung,Steuer,Bewertung,Detailgrad,Hilfe', 'B ohne Merkmal: die sieben Schritte wie bisher');
  ok(K.liste(true)[0].titel === 'Wie willst du einrichten?', 'B Titel des Weg-Schritts');

  /* C · Bitte ohne Werte des Kunden */
  const bitte = K.BITTE;
  const verbunden = K.ansichtHtml('verbunden', 'claude', { stand: 'ja', claude: true });
  const href = (/data-ki-start href="([^"]+)"/.exec(verbunden) || [])[1] || '';
  const ausLink = decodeURIComponent((href.replace(/&amp;/g, '&').split('?q=')[1] || ''));
  const verboten = ['Erika', 'Musterfrau', 'erika@', '@', 'Musterweg', 'Musterstadt'];
  ok(verboten.every((v) => bitte.indexOf(v) < 0 && ausLink.indexOf(v) < 0), 'C Bitte und Link ohne Name, E-Mail und Anschrift (obwohl sie im Browser stehen)');
  ok(!/\{[a-z_]+\}/.test(bitte) && /einrichtung_gefuehrt/.test(bitte) && /naechster_aufruf/.test(bitte) && /ausdrücklichen Ja/.test(bitte) && /„Stand prüfen“/.test(bitte),
    'C Bitte folgt dem Werkzeug: einrichtung_gefuehrt, alle Antworten, naechster_aufruf erst nach dem Ja, zurück auf „Stand prüfen“');

  /* D · Kundentexte */
  const texte = [bitte];
  ['claude', 'chatgpt'].forEach((w) => ANSICHTEN.forEach((a) => {
    const stand = a === 'verbinden' ? { stand: 'nein', claude: false, chatgpt: false } : { stand: 'ja', claude: true, chatgpt: true };
    texte.push(text(K.ansichtHtml(a, w, stand, a === 'zurueck' ? K.standZeilen({ keys: { dp_std_set: 'dp' }, mcp_gesetzt: { dp_std_set: { wert: 'dp', am: new Date().toISOString() } } }, null, 0, w).zeilen : null)));
  }));
  Object.keys(K.ANSICHT).forEach((a) => { texte.push(K.ANSICHT[a].titel, K.ANSICHT[a].weiter, K.ANSICHT[a].links); });
  const strich = texte.filter((t) => /[–;]/.test(t));
  ok(strich.length === 0, 'D kein „–“ und kein „;“ in den Kundentexten (' + texte.length + ' Texte)' + (strich.length ? ': ' + strich[0].slice(0, 90) : ''));
  ok(!texte.some((t) => /\b(Sie|Ihnen|Ihr|Ihre)\b/.test(t)), 'D Du-Form');

  /* E · URL Hin und Rück */
  const uC = K.url('claude'), uG = K.url('chatgpt');
  ok(uC.indexOf('https://claude.ai/new?q=') === 0 && uG.indexOf('https://chatgpt.com/?q=') === 0, 'E Absprung claude.ai/new?q= und chatgpt.com/?q=');
  let rund = false; try { rund = decodeURIComponent(uC.split('?q=')[1]) === bitte && decodeURIComponent(uG.split('?q=')[1]) === bitte && ausLink === bitte; } catch (e) { rund = false; }
  ok(rund, 'E Hin und Rück gleich: der Link trägt genau die Bitte (' + uC.length + ' Zeichen)');
  const vbG = K.ansichtHtml('verbunden', 'chatgpt', { stand: 'ja', chatgpt: true });
  ok(/data-ki-start href="https:\/\/chatgpt\.com\/\?q=/.test(vbG) && /target="_blank" rel="noopener"/.test(vbG), 'E ChatGPT öffnet im neuen Tab');

  /* F · kein eigener Statusabruf */
  const code = q.onb.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');   /* Kommentare zählen nicht */
  ok(code.indexOf('/mcp-zugaenge') < 0 && !/\bfetch\(/.test(code) && !/apiCall\(/.test(code), 'F onboarding.js ruft keinen Endpunkt selbst (kein /mcp-zugaenge, fetch, apiCall)');
  ok(/DpPromptAuswahl;?[\s\S]{0,200}standLesen/.test(q.onb) && /V\.nachziehen\(\)/.test(q.onb) && /K\.nachziehen\(\)/.test(q.onb),
    'F Stand über DpPromptAuswahl.standLesen (v7590), Werte über DpVorgabenSync/DpKontoStammdaten.nachziehen');
  ok(/standLesen: standLesen/.test(lies('frontend/js/prompt-auswahl.js')), 'F prompt-auswahl.js gibt standLesen heraus');

  /* G · ChatGPT-Satz */
  const vG = K.ansichtHtml('verbinden', 'chatgpt', { stand: 'nein' }), vC = K.ansichtHtml('verbinden', 'claude', { stand: 'nein' });
  ok(vG.indexOf(CHATGPT_SATZ) >= 0 && vC.indexOf(CHATGPT_SATZ) < 0, 'G ChatGPT-Satz wörtlich im Reiter ChatGPT, nicht bei Claude');

  /* H · Handy */
  try {
    const H = ladeOnb(q.onb, { handy: true }).DealPilotOnboarding._ki;
    ok(/Verbinden geht am Rechner/.test(H.ansichtHtml('verbinden', 'claude', { stand: 'nein' })) && !/Verbinden geht am Rechner/.test(vC),
      'H Handy: Weg sichtbar mit „Verbinden geht am Rechner“, am Rechner ohne den Hinweis');
  } catch (e) { ok(false, 'H Handy (' + e.message + ')'); }

  /* I · Stand nach der Rückkehr */
  const jetzt = Date.now(), seit = jetzt - 60000;
  const frisch = new Date(jetzt).toISOString(), alt = new Date(jetzt - 86400000).toISOString();
  const bv = { stand: frisch, keys: { dp_std_set: 'vor', dp_dealscore2_preset: 'conservative', dp_detailgrad_zuletzt: '2',
    dp_investment_profile: JSON.stringify({ splitting: true, kirchensteuer: 9, grenzsteuersatz: 42 }) },
    mcp_gesetzt: { dp_std_set: { wert: 'vor', am: frisch }, dp_dealscore2_preset: { wert: 'conservative', am: frisch }, dp_detailgrad_zuletzt: { wert: '2', am: frisch } } };
  const sd = { settings: { user_name: 'Mustername', pdf_city: 'Musterstadt' }, onboarding_fertig: frisch, mcp_angelegt: { am: frisch, felder: ['user_name'] } };
  const e1 = K.standZeilen(bv, sd, seit, 'claude');
  const z1 = {}; e1.zeilen.forEach((r) => { z1[r.id] = r; });
  ok(e1.angekommen === true && e1.zeilen.map((r) => r.id).join() === 'daten,anlegerprofil,steuer,bewertung,detailgrad', 'I frisch gespeichert: angekommen, fünf Zeilen in der Reihenfolge des Connectors');
  ok(z1.anlegerprofil.wert === 'Vorsichtig' && z1.bewertung.wert === 'Vorsichtig' && z1.detailgrad.wert === 'Fortgeschritten'
    && z1.steuer.wert === 'Zusammenveranlagung · Kirchensteuer 9 % · Grenzsteuersatz 42 %' && z1.daten.wert === 'Mustername · Musterstadt',
    'I Werte lesbar: Anlegerprofil, Bewertung, Detailgrad, Steuer, Daten');
  ok(/^aus Claude · \d\d:\d\d$/.test(z1.anlegerprofil.herkunft) && /^aus Claude/.test(z1.daten.herkunft), 'I Herkunft „aus Claude · Uhrzeit“');
  const e2 = K.standZeilen({ stand: alt, keys: bv.keys, mcp_gesetzt: { dp_std_set: { wert: 'vor', am: alt } } }, { settings: sd.settings, onboarding_fertig: alt }, seit, 'chatgpt');
  ok(e2.angekommen === false && e2.zeilen.every((r) => r.herkunft === ''), 'I älterer Stand: nicht angekommen, keine Herkunft aus dem Chat');
  const e3 = K.standZeilen(null, null, seit, 'claude');
  ok(e3.angekommen === false && e3.zeilen.every((r) => r.wert === ''), 'I nichts am Konto: alles noch offen');
  ok(/noch offen/.test(K.ansichtHtml('leer', 'claude', { stand: 'ja', claude: true })), 'I Ansicht „Noch nichts angekommen“ zeigt die offenen Zeilen');

  /* J · Bedienung */
  ok(/el\('dpo-weiter'\)\.disabled = !!\(A && _ki\.ansicht === 'verbinden' && !_kiVerbunden\(\)\)/.test(q.onb) && /if \(!_kiVerbunden\(\)\) return;/.test(q.onb),
    'J Weiter beim Verbinden erst nach geprüfter Verbindung (Knopf gesperrt und im Ablauf)');
  ok(K.ANSICHT.verbinden.links === 'Doch hier einrichten' && K.ANSICHT.verbunden.links === 'Doch hier einrichten' && K.ANSICHT.leer.links === 'Doch hier einrichten'
    && /else _hierEinrichten\(\); return;/.test(q.onb), 'J „Doch hier einrichten“ in jeder Ansicht vor dem Stand, ohne Bedingung');
  ok(/Verbunden mit Claude/.test(K.ansichtHtml('verbinden', 'claude', { stand: 'ja', claude: true })) && /Noch nicht verbunden/.test(vC), 'J Status verbunden bzw. noch nicht verbunden');
  ok(/if \(ev\.target === _ov\) \{ ev\.preventDefault\(\); ev\.stopPropagation\(\); return; \}/.test(q.onb) && /ev\.key === 'Escape' && _ov/.test(q.onb),
    'J Klick daneben schließt nicht, Esc schließt wie ×');
  ok(/document\.addEventListener\('visibilitychange'/.test(q.onb) && !/setInterval\(/.test(q.onb), 'J Stand beim Zurückkehren in den Tab (visibilitychange), kein Takt');
  ok(/DpStartbereich\.oeffnen\(\)/.test(q.onb) && /_abschliessen\(true\)/.test(q.onb), 'J Ende des Chat-Wegs auf der Startseite');

  /* K · nachziehen ohne Neuladen: asynchron, in vollerLauf() */

  /* L · Buster und Gold */
  /* Buster mindestens v7610 (spätere Fassungen ziehen ihn hoch, v7670/v7690) */
  const busterAb = (f) => { const m = new RegExp('js/' + f.replace('.', '\\.') + '\\?v=v(\\d+)[a-z]?"').exec(q.html); return !!m && Number(m[1]) >= 7610; };
  ok(['onboarding.js', 'vorgaben-sync.js', 'konto-stammdaten.js', 'prompt-auswahl.js'].every(busterAb),
    'L Buster ab v7610 für onboarding, vorgaben-sync, konto-stammdaten, prompt-auswahl');
  /* M · v7690 · Einrichtung nicht erneut: ohne echte Antwort des Servers nie, von selbst nur neue Konten */
  ok(/K\.serverGeantwortet && !K\.serverGeantwortet\(\)\) return;/.test(q.onb) && /if \(!_neuesKonto\(\)\) return;/.test(q.onb)
    && /serverGeantwortet: function/.test(q.ks || '') , 'M v7690 Einrichtung nur nach Serverantwort und nur für neue Konten (Kollege musste sie erneut machen)');
  const block = (q.onb.split('v7610 · ERSTEINRICHTUNG MIT CLAUDE ODER CHATGPT')[1] || '').split('function _liste(')[0]
    + (q.onb.split("/* v7610 · Einrichtung mit Claude oder ChatGPT */")[1] || '').split('/* ══ v2096')[0];
  const roh = block.replace(/var\(--wl-[0-9a-f]{6},\s*#[0-9a-f]{6}\)/gi, '').match(/#(c9a84c|e8cc7a|b8932f)\b/gi) || [];
  ok(block.length > 2000 && roh.length === 0, 'L Gold im neuen Teil nur als var(--wl-…)');
  return { fehler, gut };
}

/* K · vorgaben-sync.js und konto-stammdaten.js am echten Code, Konto nachgebaut */
function nachziehenLauf(q) {
  const ls = new FakeStorage();
  const server = {
    browser_vorgaben: { keys: { dp_std_set: 'dp', dp_detailgrad_zuletzt: '1' }, nutzer: 'u1', stand: '2026-12-12T09:00:00Z' },
    stammdaten: { settings: { user_name: 'Alt Name' }, nutzer: 'u1' }
  };
  const puts = [];
  let reload = 0;
  const ctx = {
    console, JSON, Date, Object, Array, String, Promise, parseInt, setTimeout: () => 0, clearTimeout: () => {},
    Storage: FakeStorage, localStorage: ls, sessionStorage: new FakeStorage(),
    location: { reload() { reload++; } }, CustomEvent: function (n, d) { this.type = n; this.detail = d && d.detail; },
    addEventListener() {}, dispatchEvent() {},
    Auth: {
      isApiMode: () => true, getSession: () => ({ userId: 'u1' }),
      apiCall(url, o) {
        const k = url.split('/').pop();
        if (o && o.method === 'PUT') { puts.push(k); server[k] = JSON.parse(JSON.stringify(o.body.wert)); return Promise.resolve({ ok: true }); }
        return Promise.resolve({ wert: JSON.parse(JSON.stringify(server[k] || null)) });
      }
    }
  };
  ctx.window = ctx;
  ls.setItem('dp_vorgaben_nutzer', 'u1');
  ls.setItem('dp_stammdaten_nutzer', 'u1');
  ls.setItem('dp_std_set', 'dp'); ls.setItem('dp_detailgrad_zuletzt', '1');
  ls.setItem('dp_user_settings', JSON.stringify({ user_name: 'Alt Name', openai_api_key: 'sk-geheim' }));
  vm.createContext(ctx);
  vm.runInContext(q.vs, ctx, { filename: 'vorgaben-sync.js' });
  vm.runInContext(q.ks, ctx, { filename: 'konto-stammdaten.js' });
  const V = ctx.DpVorgabenSync, K = ctx.DpKontoStammdaten;
  if (!V || typeof V.nachziehen !== 'function' || !K || typeof K.nachziehen !== 'function') return { ok: false, text: 'nachziehen() fehlt in DpVorgabenSync oder DpKontoStammdaten' };
  return new Promise((res) => setImmediate(res)).then(() => {
    /* Der Connector speichert (einrichtung_speichern) */
    const am = new Date().toISOString();
    server.browser_vorgaben = { keys: { dp_std_set: 'vor', dp_detailgrad_zuletzt: '3', dp_dealscore2_preset: 'conservative' }, nutzer: 'u1', stand: am,
      mcp_gesetzt: { dp_std_set: { wert: 'vor', am }, dp_detailgrad_zuletzt: { wert: '3', am } } };
    server.stammdaten = { settings: { user_name: 'Neu Name', pdf_city: 'Musterstadt' }, nutzer: 'u1', onboarding_fertig: am, mcp_angelegt: { am, felder: ['user_name', 'pdf_city'] } };
    return Promise.all([V.nachziehen(), K.nachziehen()]);
  }).then((r) => {
    const st = JSON.parse(ls.getItem('dp_user_settings') || '{}');
    const werte = ls.getItem('dp_std_set') === 'vor' && ls.getItem('dp_detailgrad_zuletzt') === '3' && ls.getItem('dp_dealscore2_preset') === 'conservative';
    const daten = st.user_name === 'Neu Name' && st.pdf_city === 'Musterstadt' && st.openai_api_key === 'sk-geheim' && !!ls.getItem('dp_onboarding_done_v1:u1');
    const rueck = r[0] && r[0].geaendert === true && r[0].wert && r[0].wert.mcp_gesetzt && r[1] && r[1].geaendert === true && r[1].wert && r[1].wert.onboarding_fertig;
    const gut = werte && daten && rueck && reload === 0;
    return { ok: gut, text: 'nachziehen() übernimmt den Stand des Connectors ohne Neuladen (Vorgaben '
      + (werte ? 'ja' : 'NEIN') + ', Daten und Merker ' + (daten ? 'ja' : 'NEIN') + ', eigener Schlüssel bleibt lokal, Rückgabe '
      + (rueck ? 'ja' : 'NEIN') + ', Neuladen ' + reload + '×)' };
  });
}

/* ── Lauf ───────────────────────────────────────────────────────────────────────────────────────────────────── */
async function vollerLauf(q) {
  let r;
  try { r = pruefen(q); } catch (e) { return { fehler: ['Abbruch: ' + e.message], gut: [] }; }
  try { const k = await nachziehenLauf(q); (k.ok ? r.gut : r.fehler).push('K ' + k.text); } catch (e) { r.fehler.push('K nachziehen (' + e.message + ')'); }
  return r;
}

const haupt = await vollerLauf(Q);
haupt.gut.forEach((t) => console.log('  ok  ' + t));
haupt.fehler.forEach((t) => console.log('  ROT ' + t));

/* ── Gegenproben: je eine Manipulation an einer Kopie muss ROT werden ─────────────────────────────────────────── */
const ersetze = (s, a, b) => { if (s.indexOf(a) < 0) throw new Error('Anker fehlt: ' + a.slice(0, 50)); return s.replace(a, b); };
const GEGEN = [
  ['Weg-Schritt ohne Plan-Merkmal (zeige setzt immer)', (q) => ({ ...q, onb: ersetze(q.onb, '_mitWeg = _kiFrei();', '_mitWeg = true;') }), /^A zeige/],
  ['v7690 Einrichtung ohne Serverantwort', (q) => ({ ...q, onb: ersetze(q.onb, 'if (K && K.serverGeantwortet && !K.serverGeantwortet()) return;', '') }), /^M v7690/],
  ['_kiFrei lässt jeden Plan durch', (q) => ({ ...q, onb: ersetze(q.onb, 'f.mcp_lesen === true || f.mcp_schreiben === true', 'true') }), /^A Plan ohne Merkmal/],
  ['Vorschau-Freigabe nicht gefragt', (q) => ({ ...q, onb: ersetze(q.onb, '      if (ok || !_mitWeg) return;\n      _mitWeg = false;', '      if (ok || !_mitWeg) return;') }), /^A zusätzlich Vorschau/],
  ['Weg nach den Schritten', (q) => ({ ...q, onb: ersetze(q.onb, "return (mitWeg ? [{ titel: KI_ANSICHT.wahl.titel, kurz: 'Weg', weg: true }] : []).concat(SCHRITTE);", "return SCHRITTE.concat(mitWeg ? [{ titel: KI_ANSICHT.wahl.titel, kurz: 'Weg', weg: true }] : []);") }), /^B mit Merkmal/],
  ['Name aus dem Browser in der Bitte', (q) => ({ ...q, onb: ersetze(q.onb, "'Richte bitte mein DealPilot ein. Ich habe mich gerade neu angemeldet.',", "'Richte bitte mein DealPilot ein. Ich bin ' + (JSON.parse(localStorage.getItem('dp_user_settings') || '{}').user_name || '') + '.',") }), /^C Bitte und Link/],
  ['Gedankenstrich im Kundentext', (q) => ({ ...q, onb: ersetze(q.onb, "'<span class=\"dpo-k-zusatz\">Rund 5 Minuten</span>'", "'<span class=\"dpo-k-zusatz\">Rund 5 Minuten – kurz</span>'") }), /^D kein/],
  ['URL ohne saubere Kodierung', (q) => ({ ...q, onb: ersetze(q.onb, 'var b = encodeURIComponent(bitte == null ? KI_BITTE : bitte);', "var b = String(bitte == null ? KI_BITTE : bitte).replace(/ /g, '+');") }), /^E Hin und Rück/],
  ['eigener Statusabruf im Fenster', (q) => ({ ...q, onb: ersetze(q.onb, 'function _kiVerbindungPruefen() {', "function _kiVerbindungPruefen() { try { Auth.apiCall('/mcp-zugaenge'); } catch (e) {}") }), /^F onboarding\.js ruft/],
  ['ChatGPT-Satz fehlt', (q) => ({ ...q, onb: ersetze(q.onb, CHATGPT_SATZ, 'In ChatGPT geht das auch.') }), /^G /],
  ['Weiter ohne geprüfte Verbindung', (q) => ({ ...q, onb: ersetze(q.onb, 'if (!_kiVerbunden()) return;', '') }), /^J Weiter/],
  ['Gold hart im neuen Teil', (q) => ({ ...q, onb: ersetze(q.onb, "'.dpo-ki-ok{border:1px solid rgba(63,165,108,.45);", "'.dpo-ki-ok{color:#C9A84C;border:1px solid rgba(63,165,108,.45);") }), /^L Gold/],
  ['nachziehen lädt die Seite neu', (q) => ({ ...q, vs: ersetze(q.vs, '      setzen(ziel);\n      detailgradAnwenden(lokal.dp_detailgrad_zuletzt, ziel.dp_detailgrad_zuletzt);', '      setzen(ziel); location.reload();\n      detailgradAnwenden(lokal.dp_detailgrad_zuletzt, ziel.dp_detailgrad_zuletzt);') }), /^K /],
  ['nachziehen gibt den eigenen Schlüssel auf', (q) => ({ ...q, ks: ersetze(q.ks, "          GEHEIM.forEach(function (k) { if (lokal[k]) neu[k] = lokal[k]; });\n          if (server.logo_zu_gross", "          if (server.logo_zu_gross") }), /^K /]
];
let gegenRot = 0;
console.log('\n  Gegenproben (je eine Manipulation muss ROT werden)');
for (const [name, mach, erwartet] of GEGEN) {
  let rot = false, warum = '';
  try {
    const r = await vollerLauf(mach(Q));
    const treffer = r.fehler.filter((t) => erwartet.test(t));
    rot = treffer.length > 0; warum = treffer[0] || (r.fehler[0] || 'blieb grün');
  } catch (e) { rot = false; warum = 'Gegenprobe nicht anwendbar: ' + e.message; }
  if (rot) gegenRot++;
  console.log('  ' + (rot ? 'ok ' : 'ROT') + ' Gegenprobe: ' + name + (rot ? ' → ROT' : ' → ' + warum));
}

const sauber = haupt.fehler.length === 0 && gegenRot === GEGEN.length;
console.log('\n' + (sauber ? 'SAUBER' : 'ROT') + ' · ' + haupt.gut.length + ' Punkte grün, ' + haupt.fehler.length + ' rot, Gegenproben ' + gegenRot + '/' + GEGEN.length);
process.exit(sauber ? 0 : 1);
