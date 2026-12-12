#!/usr/bin/env node
/* tools/prompt-auswahl-pruefen.mjs · v7590 · Start › „Mit Claude oder ChatGPT prüfen“ (frontend/js/prompt-auswahl.js)

   Ohne Browser, die echte Datei im vm. Geprüft wird:
     A  acht Fragen, dazu die Objekt-Frage, jede mit Titel, Nutzen, Werkzeugen und Text
     B  Kundentext ohne „–“ und „;“ (alle Fragen in allen Varianten, Block und Fenster in allen Zuständen)
     C  jedes Werkzeug aus der README der Demo (Dateien/Demos/prompt-auswahl-2026-12-12/README.md) und aus der Datei
        gibt es im Backend (name: '<werkzeug>' unter backend/src/services), README und Datei führen dieselben je Frage
     D  Adressen claude.ai/new?q= und chatgpt.com/?q=: Hin und zurück ergibt dieselbe Frage, auch mit Sonderzeichen
     E  Zielrendite aus den Einstellungen (Standardklasse der Lageklassen), sonst Rückfall 6 Prozent
     F  ohne Verbindung führen Claude und ChatGPT zum Verbinden (kein Link), mit Verbindung je Assistent ein Link,
        Stand nicht lesbar: Links; verbinden() nimmt das Fenster der App nur, wenn der Connector frei ist
     G  Whitelabel: die Marke des Mandanten statt DealPilot im Kundentext
     H  Gold nur als var(--wl-<hex>, #<hex>), kein rgba-Gold
     I  Einbindung: index.html lädt die Datei mit Buster vor startbereich.js, der Start setzt den Block ohne Vorschau-Sperre,
        das Fenster schließt nur per × oder Esc
   Danach Gegenproben: je ein Fehler in einer Kopie der Quelle, der Prüfer muss rot werden.
   RC 0 = sauber, RC 1 = rot. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lesen = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const DATEI = 'frontend/js/prompt-auswahl.js';
const README = 'Dateien/Demos/prompt-auswahl-2026-12-12/README.md';

/* Werkzeuge des Backends: name: '<x>' in allen .js unter backend/src/services */
function werkzeugeBackend() {
  const set = new Set();
  (function lauf(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) lauf(p);
      else if (e.name.endsWith('.js')) for (const m of fs.readFileSync(p, 'utf8').matchAll(/\bname:\s*'([a-z][a-z0-9_]*)'/g)) set.add(m[1]);
    }
  })(path.join(ROOT, 'backend/src/services'));
  return set;
}
/* README-Tabelle: je Zeile | n | Frage | `werkzeug` datei.js:zeile … ; Parameter in Klammern (mit `x`) zählen nicht */
function werkzeugeReadme(t) {
  const je = {};
  for (const z of t.split('\n')) {
    const m = /^\|\s*(\d)\s*\|[^|]*\|(.*)\|\s*$/.exec(z); if (!m) continue;
    const zelle = m[2].replace(/\(mit `[^`]*`\)/g, '');
    je[+m[1]] = [...zelle.matchAll(/`([a-z][a-z0-9_]*)`\s+[\w/]+\.js:\d+/g)].map((x) => x[1]);
  }
  return je;
}
const BACKEND = werkzeugeBackend();
const README_W = fs.existsSync(path.join(ROOT, README)) ? werkzeugeReadme(lesen(README)) : null;

function text(html) {
  return String(html).replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<code>[\s\S]*?<\/code>/g, ' ').replace(/<[^>]+>/g, ' ')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
}

function laden(quelle, extra) {
  const geoeffnet = [];
  const ctx = { location: { origin: 'https://app.dealpilot.immo' }, open: (u) => { geoeffnet.push(u); }, console, Promise, ...(extra || {}) };
  vm.createContext(ctx);
  vm.runInContext(quelle, ctx, { filename: DATEI });
  return { ctx, P: ctx.DpPromptAuswahl, geoeffnet };
}

async function pruefe(quelle, still) {
  const rot = [];
  const ok = (b, t) => { if (!b) rot.push(t); else if (!still) console.log('  ok  ' + t); };
  let L;
  try { L = laden(quelle); } catch (e) { rot.push('Datei laedt nicht im vm: ' + e.message); return rot; }
  const { ctx, P } = L;
  ok(!!P, 'window.DpPromptAuswahl vorhanden');
  if (!P) return rot;

  /* A */
  ok(Array.isArray(P.FRAGEN) && P.FRAGEN.length === 8, 'A  acht Fragen (' + (P.FRAGEN || []).length + ')');
  const ids = new Set((P.FRAGEN || []).map((f) => f.id));
  ok(ids.size === 8, 'A  acht verschiedene ids');
  for (const f of [...P.FRAGEN, P.OBJEKT_FRAGE]) {
    ok(f && f.t && f.k && Array.isArray(f.werkzeuge) && f.werkzeuge.length && typeof f.zeilen === 'function' && P.text(f).length > 40, 'A  ' + (f && f.id) + ': Titel, Nutzen, Werkzeuge, Text');
  }

  /* E · Zielrendite */
  ctx.DealPilotLageProfil = undefined;
  let z = P.zielrendite();
  ok(z.wert === 6 && z.rueckfall === true, 'E  ohne Lageprofil: Rückfall 6 Prozent');
  ok(P.text(P.FRAGEN[0]).includes('Zielkaufpreis für 6 Prozent brutto'), 'E  Frage 1 ohne Einstellung: „6 Prozent brutto“');
  const lp = (std, werte) => ({ standard: () => std, zielBmr: (k) => (werte[k] === undefined ? null : werte[k]) });
  ctx.DealPilotLageProfil = lp('A', { A: 3.5, B: 5, C: 7 });
  z = P.zielrendite();
  ok(z.wert === 3.5 && z.klasse === 'A' && !z.rueckfall, 'E  Standardklasse A: 3,5 aus den Einstellungen');
  ok(P.text(P.FRAGEN[0]).includes('Zielkaufpreis für 3,5 Prozent brutto'), 'E  Frage 1 setzt „3,5 Prozent brutto“ ein');
  ok(P.text(P.OBJEKT_FRAGE, P.zusammenhang({ objekt: { adresse: 'Musterweg 1, 12345 Musterstadt', nr: '2026-007' } })).includes('3,5 Prozent brutto'), 'E  Objekt-Frage setzt dieselbe Zielrendite ein');
  ctx.DealPilotLageProfil = lp('C', { C: 7.25 });
  ok(P.text(P.FRAGEN[0]).includes('7,25 Prozent brutto'), 'E  7,25 mit Komma');
  ctx.DealPilotLageProfil = lp(null, { A: 3.5, B: 5, C: 7 });
  ok(P.zielrendite().wert === 6 && P.zielrendite().rueckfall, 'E  keine Standardklasse: Rückfall 6');
  ctx.DealPilotLageProfil = lp('B', { B: null });
  ok(P.zielrendite().wert === 6, 'E  Klasse ohne Zahl: Rückfall 6');
  ctx.DealPilotLageProfil = lp('B', { B: 0 });
  ok(P.zielrendite().wert === 6, 'E  Zahl 0 zählt nicht: Rückfall 6');
  ctx.DealPilotLageProfil = { standard: () => { throw new Error('kaputt'); }, zielBmr: () => 5 };
  ok(P.zielrendite().wert === 6, 'E  Fehler im Lageprofil: Rückfall 6');
  ok(P.ZIEL_RUECKFALL === 6, 'E  ZIEL_RUECKFALL = 6 (wie qc-heuristik.js)');
  const qch = fs.existsSync(path.join(ROOT, 'frontend/js/qc-heuristik.js')) ? lesen('frontend/js/qc-heuristik.js') : '';
  ok(/ZIEL_BMR_RUECKFALL\s*=\s*6\b/.test(qch), 'E  qc-heuristik.js rechnet mit demselben Rückfall 6');

  /* Varianten aller Fragen für B und D */
  const varianten = [];
  for (const lpv of [undefined, lp('A', { A: 3.5 }), lp('C', { C: 7 })]) {
    ctx.DealPilotLageProfil = lpv;
    for (const f of P.FRAGEN) varianten.push(P.text(f));
    for (const o of [null, { adresse: 'Musterweg 1, 12345 Musterstadt', nr: '2026-007' }, { adresse: '', nr: '2026-007' }, { adresse: 'Musterweg 1', nr: '' }]) {
      varianten.push(P.text(P.OBJEKT_FRAGE, P.zusammenhang({ objekt: o })));
    }
  }
  ok(varianten.every((t) => !/\[object|undefined|null|NaN/.test(t)), 'B  keine Lücken (undefined, null, NaN) in den Fragen');
  const objt = P.text(P.OBJEKT_FRAGE, P.zusammenhang({ objekt: { adresse: 'Musterweg 1, 12345 Musterstadt', nr: '2026-007' } }));
  ok(objt.includes('Musterweg 1, 12345 Musterstadt') && objt.includes('Objektnummer 2026-007'), 'A  Objekt-Frage trägt Anschrift und Objektnummer');
  ok(!/hochladen/i.test(objt) && /abgelegt/.test(objt), 'A  Objekt-Frage: kein Link zum Hochladen, liest die abgelegten Unterlagen');
  ok(/Aufteilung in Eigentumswohnungen/.test(P.text(P.FRAGEN[0])) && /Aufteilung in Eigentumswohnungen/.test(objt) && /nach meinem Ja/.test(objt), 'A  Frage 1 und Objekt-Frage nennen die Aufteilung mit Ja-Vorbehalt (v7570)');

  /* D · Adressen */
  const sonder = 'Test § 558 BGB „Zitat“ "x" & y = 1 + 2 # Anker ? frage / 50 % ü\nzweite Zeile';
  for (const p of [...varianten, sonder]) {
    const c = new URL(P.urlClaude(p)), g = new URL(P.urlGpt(p));
    const roh = (u) => decodeURIComponent(u.slice(u.indexOf('?q=') + 3));
    if (!(c.host === 'claude.ai' && c.pathname === '/new' && c.searchParams.get('q') === p && roh(P.urlClaude(p)) === p
      && g.host === 'chatgpt.com' && g.pathname === '/' && g.searchParams.get('q') === p && roh(P.urlGpt(p)) === p && !c.hash && !g.hash)) {
      ok(false, 'D  Hin und zurück stimmt nicht für: ' + p.slice(0, 50)); break;
    }
  }
  ok(true, 'D  ' + (varianten.length + 1) + ' Fragen hin und zurück gleich (claude.ai/new?q=, chatgpt.com/?q=, mit Sonderzeichen)');
  ok(Math.max(...varianten.map((p) => P.urlClaude(p).length)) < 4000, 'D  längste Adresse unter 4.000 Zeichen (' + Math.max(...varianten.map((p) => P.urlClaude(p).length)) + ')');

  /* F · Verbindung */
  const leer = P.standAus([]);
  ok(leer.stand === 'nein' && !leer.claude && !leer.chatgpt, 'F  keine Zugänge = nicht verbunden');
  const nurC = P.standAus([{ client_name: 'Claude', created_at: '2026-12-03T10:00:00Z', dokumente_lesen: true }, { client_name: 'Alexa Deal Pilot' }]);
  ok(nurC.stand === 'ja' && nurC.claude && !nurC.chatgpt && nurC.dokumente, 'F  Claude verbunden, Alexa zählt nicht als ChatGPT');
  const nurG = P.standAus([{ client_name: 'ChatGPT DealPilot', created_at: '2026-12-05T10:00:00Z' }]);
  ok(nurG.chatgpt && !nurG.claude && !nurG.dokumente, 'F  ChatGPT am Namen erkannt');
  ctx.DealPilotLageProfil = undefined;
  const hN = P.blockHtml(leer);
  ok(!/claude\.ai\/new|chatgpt\.com\/\?q/.test(hN), 'F  nicht verbunden: kein Link zu claude.ai oder chatgpt.com');
  ok((hN.match(/data-pa="verbinden"/g) || []).length === 17 && /Jetzt verbinden/.test(hN), 'F  nicht verbunden: 16 Knöpfe plus „Jetzt verbinden“ führen zum Verbinden');
  ok((hN.match(/data-pa="kopie"/g) || []).length === 8, 'F  Kopieren bleibt in allen acht Karten');
  ok(/So verbindest du/.test(hN) && /\/mcp<\/code>/.test(hN), 'F  nicht verbunden: drei Schritte mit der Adresse des Connectors');
  const hC = P.blockHtml(nurC);
  ok((hC.match(/href="https:\/\/claude\.ai\/new\?q=/g) || []).length === 8 && !/chatgpt\.com\/\?q/.test(hC) && (hC.match(/data-wer="chatgpt"/g) || []).length === 9, 'F  nur Claude verbunden: 8 Claude-Links, ChatGPT führt zum Verbinden');
  ok(/seit 03\.12\.2026/.test(text(hC)) && /Unterlagen lesen erlaubt/.test(text(hC)), 'F  Status nennt „seit“ und die Freigabe der Unterlagen');
  const beide = P.standAus([{ client_name: 'Claude' }, { client_name: 'ChatGPT' }]);
  const hB = P.blockHtml(beide);
  ok((hB.match(/target="_blank" rel="noopener"/g) || []).length === 16 && !/data-pa="verbinden"/.test(hB), 'F  beide verbunden: 16 Links mit target _blank und rel noopener');
  const unb = { stand: 'unbekannt', claude: false, chatgpt: false, frei: true };
  ok((P.blockHtml(unb).match(/href="https:\/\/(claude\.ai|chatgpt\.com)/g) || []).length === 16, 'F  Stand nicht lesbar: Knöpfe bleiben Links');
  ok(!/data-pa="verbinden"/.test(P.fensterHtml(P.FRAGEN[0], 'x', 'Frage 01', beide)) && /data-wer="claude"/.test(P.fensterHtml(P.FRAGEN[0], 'x', 'Frage 01', leer)), 'F  Fenster: verbunden Links, sonst Verbinden');
  /* verbinden(): Connector nicht frei → Landingseite, frei → Fenster der App */
  const L2 = laden(quelle);
  L2.P.standSetzen({ stand: 'nein', frei: false });
  const w1 = L2.P.verbinden('claude');
  ok(w1 === 'landing' && L2.geoeffnet[0] === L2.P.LANDING && /claude-chatgpt\.html$/.test(L2.P.LANDING), 'F  Connector nicht frei: Anleitung der Landingseite');
  let gerufen = null;
  L2.ctx.DpMcpApps = { anleitung: (z) => { gerufen = z === undefined ? 'claude' : z; return Promise.resolve(true); } };
  L2.P.standSetzen({ stand: 'nein', frei: true });
  const w2 = L2.P.verbinden('chatgpt');
  ok(w2 === 'app' && gerufen === 'chatgpt', 'F  Connector frei: Fenster der App (DpMcpApps.anleitung) mit ChatGPT');
  L2.P.verbinden('beide');
  ok(gerufen === 'beide', 'F  „Jetzt verbinden“ öffnet die Wahl Claude oder ChatGPT');

  /* G · Whitelabel */
  ctx.DealPilotWhitelabel = { isActive: () => true, label: () => 'Muster Immobilien' };
  const wl = [P.blockHtml(leer), P.blockHtml(nurC), P.fensterHtml(P.FRAGEN[0], P.text(P.FRAGEN[0]), 'Frage 01', leer), P.fensterHtml(P.OBJEKT_FRAGE, 'x', 'Objekt', nurG)].map(text).join(' ');
  ok(P.marke() === 'Muster Immobilien' && /Muster Immobilien ist noch nicht verbunden/.test(wl) && /Muster Immobilien ist verbunden/.test(wl), 'G  Mandant: Marke im Status und in den Schritten');
  ok(!/DealPilot/.test(wl), 'G  Mandant: kein „DealPilot“ im Kundentext');
  ok(!/DealPilot/i.test(varianten.join(' ')), 'G  die Fragen selbst nennen keine Marke');
  ctx.DealPilotWhitelabel = { isActive: () => false, label: () => 'Muster Immobilien' };
  ok(P.marke() === 'DealPilot', 'G  Whitelabel nicht aktiv: DealPilot');
  ctx.DealPilotWhitelabel = undefined;
  ok(P.marke() === 'DealPilot', 'G  ohne Whitelabel: DealPilot');

  /* B · Kundentext ohne „–“ und „;“ */
  const kunde = [...varianten, ...P.FRAGEN.map((f) => f.t + ' ' + f.k), P.OBJEKT_FRAGE.t, P.OBJEKT_FRAGE.k,
    ...[leer, nurC, nurG, beide, unb, { stand: 'laedt' }].map((s) => text(P.blockHtml(s))),
    ...[leer, nurC, beide].map((s) => text(P.fensterHtml(P.OBJEKT_FRAGE, '', 'Objekt 2026-007', s)))].join('\n');
  ok(!/[–;]/.test(kunde), 'B  kein „–“ und kein „;“ im Kundentext' + (/[–;]/.test(kunde) ? ' (Fund: ' + kunde.split('\n').filter((l) => /[–;]/.test(l))[0].slice(0, 80) + ')' : ''));
  ok(!/Sprengnetter|PriceHubble|ImmobilienScout|Immowelt/i.test(kunde), 'B  keine Datenquelle im Kundentext');
  ok(!/\d+(,\d+)?\s*€|Euro\b/.test(kunde), 'B  kein Preis im Kundentext');
  const srcTexte = [...quelle.matchAll(/title="([^"]*)"|aria-label="([^"]*)"|toast\('([^']*)'\)/g)].map((m) => m[1] || m[2] || m[3] || '').join(' ');
  ok(!/[–;]/.test(srcTexte), 'B  Titel, aria-label und Meldungen ohne „–“ und „;“');

  /* C · Werkzeuge */
  const alle = new Set([...P.FRAGEN.flatMap((f) => f.werkzeuge), ...P.OBJEKT_FRAGE.werkzeuge]);
  const fehlt = [...alle].filter((w) => !BACKEND.has(w));
  ok(BACKEND.size > 100 && !fehlt.length, 'C  ' + alle.size + ' Werkzeuge der Datei gibt es im Backend' + (fehlt.length ? ' (fehlt: ' + fehlt.join(', ') + ')' : ''));
  if (README_W) {
    const rw = Object.values(README_W).flat();
    const rf = [...new Set(rw)].filter((w) => !BACKEND.has(w));
    ok(Object.keys(README_W).length === 8 && rw.length > 20 && !rf.length, 'C  ' + new Set(rw).size + ' Werkzeuge der README gibt es im Backend' + (rf.length ? ' (fehlt: ' + rf.join(', ') + ')' : ''));
    const ab = [];
    for (let i = 1; i <= 8; i++) {
      const a = [...new Set(README_W[i] || [])].sort().join(','), b = [...new Set((P.FRAGEN[i - 1] || {}).werkzeuge || [])].sort().join(',');
      if (a !== b) ab.push(i);
    }
    ok(!ab.length, 'C  README und Datei führen je Frage dieselben Werkzeuge' + (ab.length ? ' (Fragen ' + ab.join(', ') + ')' : ''));
  } else ok(false, 'C  README der Demo fehlt: ' + README);

  /* H · Gold */
  const gold = [...quelle.matchAll(/#(c9a84c|e8cc7a|b8932f)\b/gi)];
  const lose = gold.filter((m) => {
    const vor = quelle.slice(Math.max(0, m.index - 20), m.index);
    return !new RegExp('var\\(--wl-' + m[1].toLowerCase() + ',\\s*$').test(vor.toLowerCase());
  });
  ok(gold.length > 10 && !lose.length, 'H  ' + gold.length + ' Gold-Literale, alle als var(--wl-<hex>, #<hex>)' + (lose.length ? ' (lose: ' + lose.length + ')' : ''));
  ok(!/rgba?\(\s*(201\s*,\s*168\s*,\s*76|232\s*,\s*204\s*,\s*122|184\s*,\s*147\s*,\s*47)/.test(quelle), 'H  kein rgba-Gold');

  /* I · Einbindung */
  const idx = lesen('frontend/index.html'), sb = lesen('frontend/js/startbereich.js');
  const iP = idx.indexOf('<script src="js/prompt-auswahl.js?v='), iS = idx.indexOf('<script src="js/startbereich.js?v=');
  ok(iP > 0 && iS > iP, 'I  index.html lädt prompt-auswahl.js mit Buster vor startbereich.js');
  ok(/id="dps-prompts"/.test(sb) && /DpPromptAuswahl\.einsetzen\(el\('dps-prompts'\)\)/.test(sb), 'I  Start setzt den Block in #dps-prompts');
  const zeile = sb.split('\n').find((l) => l.includes('DpPromptAuswahl.einsetzen')) || '';
  ok(!/DpVorschau/.test(zeile) && !/DpVorschau\.frei\('(?!mcp')/.test(quelle), 'I  keine Vorschau-Sperre für den Block (nur der Stand fragt die Vorschau mcp des Connectors)');
  ok(/e\.key === 'Escape'/.test(quelle) && /data-pa="zu"/.test(quelle) && !/e\.target === ov/.test(quelle), 'I  Fenster schließt nur per × oder Esc');
  ok(/header\.hdr \.hdr-actions-v61/.test(quelle) && /In Claude prüfen/.test(quelle), 'I  Knopf „In Claude prüfen“ im Kopf des Objekts');
  ok(/@media \(max-width:640px\)\{\.dppa-raster\{grid-template-columns:minmax\(0,1fr\)/.test(quelle), 'I  390 px: die Karten stehen untereinander');
  return rot;
}

const QUELLE = lesen(DATEI);
console.log('prompt-auswahl-pruefen · ' + DATEI);
const rot = await pruefe(QUELLE, false);
for (const r of rot) console.log('  ROT ' + r);

/* Gegenproben: je ein Fehler, der Prüfer muss rot werden */
const GEGEN = [
  ['Gedankenstrich in Frage 2', (t) => t.replace('Wie steht mein Portfolio? Zeig', 'Wie steht mein Portfolio – Zeig')],
  ['Semikolon in Frage 5', (t) => t.replace('Ändere nichts, ich will', 'Ändere nichts; ich will')],
  ['Gold ohne Token', (t) => t.replace('var(--wl-c9a84c,#C9A84C)', '#C9A84C')],
  ['rgba-Gold', (t) => t.replace('rgba(5,5,5,.07)', 'rgba(201,168,76,.2)')],
  ['ohne Verbindung trotzdem Link', (t) => t.replace("return s.stand === 'unbekannt' || s.stand === 'laedt' || s[wer] === true;", 'return true;')],
  ['Rückfall 7 statt 6', (t) => t.replace('var ZIEL_RUECKFALL = 6;', 'var ZIEL_RUECKFALL = 7;')],
  ['Zielrendite fest', (t) => t.replace("'Sag mir den Zielkaufpreis für ' + zahl(c.ziel.wert) + ' Prozent", "'Sag mir den Zielkaufpreis für ' + 6 + ' Prozent")],
  ['Whitelabel-Marke ignoriert', (t) => t.replace("if (l && (typeof wl.isActive !== 'function' || wl.isActive())) return l;", '')],
  ['erfundenes Werkzeug', (t) => t.replace("werkzeuge: ['cashflow_hebel_portfolio', 'cashflow_hebel']", "werkzeuge: ['cashflow_hebel_portfolio', 'cashflow_zauber']")],
  ['Adresse ohne encodeURIComponent', (t) => t.replace("return 'https://claude.ai/new?q=' + encodeURIComponent(p);", "return 'https://claude.ai/new?q=' + p;")],
  ['Fenster schließt per Klick daneben', (t) => t.replace("if (a === 'zu') fensterZu();", "if (a === 'zu' || e.target === ov) fensterZu();")],
  ['Aufteilung fehlt', (t) => t.replace(/var ZUSATZ_AUFTEILUNG = '[^']*';/, 'var ZUSATZ_AUFTEILUNG = null;')]
];
let gegenRot = 0;
for (const [name, f] of GEGEN) {
  const neu = f(QUELLE);
  if (neu === QUELLE) { console.log('  ROT Gegenprobe greift nicht (Anker fehlt): ' + name); gegenRot++; continue; }
  const r = await pruefe(neu, true);
  if (r.length) console.log('  ok  Gegenprobe ' + name + ' wird rot (' + r[0].slice(0, 70) + ')');
  else { console.log('  ROT Gegenprobe ' + name + ' bleibt grün'); gegenRot++; }
}

const n = rot.length + gegenRot;
console.log(n ? 'ROT · ' + n + ' Befund(e)' : 'GRÜN · alle Punkte und ' + GEGEN.length + ' Gegenproben');
process.exit(n ? 1 : 0);
