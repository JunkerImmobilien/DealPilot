#!/usr/bin/env node
/* tools/prompt-auswahl-pruefen.mjs · v7600 (v7590) · Start › „Mit Claude oder ChatGPT prüfen“ und Werkzeug fragen_auswahl

   Drei echte Dateien, ohne Browser und ohne Datenbank:
     frontend/js/prompt-fragen.js              die EINE Quelle der Fragen (window.DpPromptFragen)
     frontend/js/prompt-auswahl.js             Starttext, Karten als Streifen, Fenster, Knopf am Objekt
     backend/src/services/mcp/fragenAuswahl.js Werkzeug fragen_auswahl (Auswahlliste in Claude, nummerierte Liste ohne Ansicht)
   Geprüft wird:
     A  neun Fragen in Marcels Reihenfolge (Quick-Check vorne … Cashflow), dazu die Objekt-Frage, je Titel, Nutzen, Werkzeuge, Text
     B  Kundentext ohne „–“ und „;“ (alle Fragen in allen Varianten, Block, Fenster, Connector-Liste)
     C  jedes Werkzeug gibt es im Backend (name: '…' unter backend/src/services), die von Marcel genannten stehen an ihrer Frage
     D  Adressen claude.ai/new?q= und chatgpt.com/?q=: Hin und zurück gleich, auch mit Sonderzeichen
     E  Zielrendite aus den Einstellungen, sonst Rückfall 6 Prozent (wie qc-heuristik.js)
     F  ohne Verbindung führen Claude und ChatGPT zum Verbinden, mit Verbindung Links, Stand nicht lesbar: Links
     G  Whitelabel: Marke des Mandanten im Kundentext und im Starttext
     H  Gold nur als var(--wl-<hex>, #<hex>), kein rgba-Gold
     I  Einbindung: index.html lädt prompt-fragen.js, dann prompt-auswahl.js, dann startbereich.js, Fenster nur per × oder Esc
     J  Jahresabgleich: Auswahlfeld auf der Karte, Vorgabe Vorjahr, die letzten fünf Jahre, Jahr im Text, im Connector die Frage nach dem Jahr
     K  Streifen statt Raster: eine Reihe, overflow-x, scroll-snap, flex:0 0 auto, Pfeile am Rand aus, Handy eine Karte plus Stück
     L  EINE Quelle: Connector und App ergeben Frage für Frage denselben Text, generated/frontend-konstanten.json ist aktuell
     M  fragen_auswahl: registriert mit Ansicht, Liste nummeriert mit „Antworte mit der Nummer.“, mit object_id die Objekt-Frage vorne,
        Ansicht schickt den Wortlaut als Bitte (data-sag), dealpilot_start weist darauf hin, ein Starttext im Start
   Danach Gegenproben: je ein Fehler in einer Kopie, der Prüfer muss rot werden. RC 0 = sauber, RC 1 = rot. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lesen = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const DATEI = { pa: 'frontend/js/prompt-auswahl.js', pf: 'frontend/js/prompt-fragen.js', fa: 'backend/src/services/mcp/fragenAuswahl.js',
  ui: 'backend/src/services/mcp/ui/start.html', er: 'backend/src/services/mcp/einrichtung.js' };
/* v7670 · nach Gruppen, mit geführter Eingabe, Marktbericht-Stufe und ImmoMetrica (Marcel 12.12.2026) */
const REIHE = ['quickcheck', 'unterlagen', 'gefuehrt', 'marktbericht', 'immometrica', 'akquise', 'markt', 'portfolio', 'mietpotenzial', 'cashflow', 'sollist', 'jahresabgleich', 'steuer'];
const PFLICHT = { quickcheck: ['quickcheck_gefuehrt', 'quickcheck_auswertung', 'schnellcheck'], jahresabgleich: ['jahresabgleich_gefuehrt'], sollist: ['soll_ist_lesen'],
  steuer: ['objekt_steuer', 'steuer_je_jahr', 'steuer_checkliste'], markt: ['wohnung_bewerten', 'mietspiegel', 'marktmiete'] };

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
const BACKEND = werkzeugeBackend();

function text(html) {
  return String(html).replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<code>[\s\S]*?<\/code>/g, ' ').replace(/<[^>]+>/g, ' ')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
}

function laden(q, extra) {
  const geoeffnet = [];
  const ctx = { location: { origin: 'https://app.dealpilot.immo' }, open: (u) => { geoeffnet.push(u); }, console: { log() {}, warn() {} }, Promise, Date, ...(extra || {}) };
  vm.createContext(ctx);
  vm.runInContext(q.pf, ctx, { filename: DATEI.pf });
  vm.runInContext(q.pa, ctx, { filename: DATEI.pa });
  return { ctx, P: ctx.DpPromptAuswahl, Q: ctx.DpPromptFragen, geoeffnet };
}
/* fragenAuswahl.js als CommonJS mit eigenem require: die echten Abhängigkeiten bekommt es über _setzeDeps */
function ladeFA(quelle) {
  const m = { exports: {} };
  const req = (x) => { if (/objektRechnung$/.test(x)) return { zielBmrWieApp: (lage, k, vg) => { const s = lage.klassen && lage.klassen[k]; const z = s && 'ziel_bmr' in s ? s.ziel_bmr : (vg ? vg[k] : null); return { pct: z, quelle: s ? 'profil' : 'vorgabe' }; } }; if (/resellerBrandLookup$/.test(x)) return { brandForUser: async () => null }; throw new Error('require ' + x); };
  new Function('module', 'exports', 'require', quelle)(m, m.exports, req);
  return m.exports;
}
/* Daten wie tools/frontend-konstanten.mjs sie erntet */
function datenAus(Q) {
  return JSON.parse(JSON.stringify({ version: Q.VERSION, ziel_rueckfall: Q.ZIEL_RUECKFALL, start: Q.START, aufteilung: Q.AUFTEILUNG,
    jahre: Q.JAHRE, jahrzeile: Q.JAHRZEILE, wer: Q.WER, fragen: Q.FRAGEN, objekt: Q.OBJEKT,
    gruppen: Q.GRUPPEN, start_karte: Q.START_KARTE, sprache: Q.SPRACHE }));
}

async function pruefe(q, still) {
  const rot = [];
  const ok = (b, t) => { if (!b) rot.push(t); else if (!still) console.log('  ok  ' + t); };
  let L;
  try { L = laden(q); } catch (e) { rot.push('Dateien laden nicht im vm: ' + e.message); return rot; }
  const { ctx, P, Q } = L;
  ok(!!P && !!Q, 'window.DpPromptFragen und window.DpPromptAuswahl vorhanden');
  if (!P || !Q) return rot;
  const vorjahr = new Date().getFullYear() - 1;

  /* A */
  ok(Array.isArray(P.FRAGEN) && P.FRAGEN === Q.FRAGEN && P.OBJEKT_FRAGE === Q.OBJEKT, 'A  die App nimmt die Fragen aus prompt-fragen.js (dieselben Objekte)');
  ok(P.FRAGEN.map((f) => f.id).join(',') === REIHE.join(','), 'A  ' + REIHE.length + ' Fragen in Marcels Reihenfolge (' + P.FRAGEN.map((f) => f.id).join(', ') + ')');
  for (const f of [...P.FRAGEN, P.OBJEKT_FRAGE]) {
    ok(f && f.t && f.k && Array.isArray(f.werkzeuge) && f.werkzeuge.length && Array.isArray(f.zeilen) && P.text(f).length > 40, 'A  ' + (f && f.id) + ': Titel, Nutzen, Werkzeuge, Text');
  }
  ok(!P.FRAGEN.some((f) => /mieterhoehung|rangliste/.test(f.id)), 'A  Mieterhöhung und Rangliste fallen weg');
  ok(P.FRAGEN.filter((f) => /steuer/i.test(f.id + f.t)).length === 1, 'A  Steuer genau einmal');

  /* E · Zielrendite */
  ctx.DealPilotLageProfil = undefined;
  let z = P.zielrendite();
  ok(z.wert === 6 && z.rueckfall === true, 'E  ohne Lageprofil: Rückfall 6 Prozent');
  ok(P.text(P.FRAGEN[0]).includes('Zielkaufpreis für 6 Prozent brutto') && P.text(P.FRAGEN[1]).includes('Zielkaufpreis für 6 Prozent brutto'), 'E  Quick-Check und genaue Prüfung ohne Einstellung: „6 Prozent brutto“');
  const lp = (std, werte) => ({ standard: () => std, zielBmr: (k) => (werte[k] === undefined ? null : werte[k]) });
  ctx.DealPilotLageProfil = lp('A', { A: 3.5, B: 5, C: 7 });
  z = P.zielrendite();
  ok(z.wert === 3.5 && z.klasse === 'A' && !z.rueckfall, 'E  Standardklasse A: 3,5 aus den Einstellungen');
  ok(P.text(P.FRAGEN[0]).includes('Zielkaufpreis für 3,5 Prozent brutto') && P.text(P.FRAGEN[1]).includes('3,5 Prozent brutto'), 'E  beide Fragen setzen „3,5 Prozent brutto“ ein');
  ok(P.text(P.OBJEKT_FRAGE, P.zusammenhang({ objekt: { adresse: 'Musterweg 1, 12345 Musterstadt', nr: '2026-007' } })).includes('3,5 Prozent brutto'), 'E  Objekt-Frage setzt dieselbe Zielrendite ein');
  ctx.DealPilotLageProfil = lp('C', { C: 7.25 });
  ok(P.text(P.FRAGEN[0]).includes('7,25 Prozent brutto'), 'E  7,25 mit Komma');
  ctx.DealPilotLageProfil = lp(null, { A: 3.5 });
  ok(P.zielrendite().wert === 6 && P.zielrendite().rueckfall, 'E  keine Standardklasse: Rückfall 6');
  ctx.DealPilotLageProfil = lp('B', { B: 0 });
  ok(P.zielrendite().wert === 6, 'E  Zahl 0 zählt nicht: Rückfall 6');
  ctx.DealPilotLageProfil = { standard: () => { throw new Error('kaputt'); }, zielBmr: () => 5 };
  ok(P.zielrendite().wert === 6, 'E  Fehler im Lageprofil: Rückfall 6');
  const qch = lesen('frontend/js/qc-heuristik.js');
  ok(P.ZIEL_RUECKFALL === 6 && /ZIEL_BMR_RUECKFALL\s*=\s*6\b/.test(qch), 'E  ZIEL_RUECKFALL = 6, derselbe wie qc-heuristik.js');

  /* Varianten aller Fragen */
  const varianten = [];
  for (const lpv of [undefined, lp('A', { A: 3.5 }), lp('C', { C: 7 })]) {
    ctx.DealPilotLageProfil = lpv;
    for (const j of [null, vorjahr - 2]) {
      P.jahrSetzen(j);
      for (const f of P.FRAGEN) varianten.push(P.text(f));
    }
    for (const o of [null, { adresse: 'Musterweg 1, 12345 Musterstadt', nr: '2026-007' }, { adresse: '', nr: '2026-007' }, { adresse: 'Musterweg 1', nr: '' }]) {
      varianten.push(P.text(P.OBJEKT_FRAGE, P.zusammenhang({ objekt: o })));
    }
  }
  P.jahrSetzen(null);
  ok(varianten.every((t) => !/\[object|undefined|null|NaN|\{[a-z]+\}/.test(t)), 'B  keine Lücken (undefined, null, NaN, offener Platzhalter) in den Fragen');
  const objt = P.text(P.OBJEKT_FRAGE, P.zusammenhang({ objekt: { adresse: 'Musterweg 1, 12345 Musterstadt', nr: '2026-007' } }));
  ok(objt.includes('Musterweg 1, 12345 Musterstadt') && objt.includes('Objektnummer 2026-007'), 'A  Objekt-Frage trägt Anschrift und Objektnummer');
  ok(!/hochladen/i.test(objt) && /abgelegt/.test(objt), 'A  Objekt-Frage: kein Link zum Hochladen, liest die abgelegten Unterlagen');
  ok(/Aufteilung in Eigentumswohnungen/.test(P.text(P.FRAGEN[1])) && /Aufteilung in Eigentumswohnungen/.test(objt) && /nach meinem Ja/.test(objt), 'A  genaue Prüfung und Objekt-Frage nennen die Aufteilung mit Ja-Vorbehalt (v7570)');
  ok(/Kontingent kostet/.test(P.text(P.FRAGEN[1])) && /Preis genannt hast und ich Ja sage/.test(P.text(P.FRAGEN.find((f) => f.id === 'markt'))), 'A  Kontingent nur nach Preisansage und Ja (genaue Prüfung, Markt und Lage)');

  /* J · Jahresabgleich */
  const iJ = P.FRAGEN.findIndex((f) => f.id === 'jahresabgleich');
  const kJ = P.karteHtml(P.FRAGEN[iJ], iJ, { stand: 'nein' }, P.zusammenhang());
  const opts = [...kJ.matchAll(/<option value="(\d{4})"( selected)?>/g)];
  ok(new RegExp('data-pa-jahr="' + iJ + '"').test(kJ) && opts.length === 5 && opts.map((o) => +o[1]).join(',') === [0, 1, 2, 3, 4].map((x) => vorjahr - x).join(','), 'J  Karte Jahresabgleich mit Auswahlfeld, die letzten fünf Jahre (' + opts.map((o) => o[1]).join(', ') + ')');
  ok(opts.filter((o) => o[2]).map((o) => +o[1]).join() === String(vorjahr) && P.text(P.FRAGEN[iJ]).includes('Jahresabgleich für ' + vorjahr), 'J  Vorgabe ist das Vorjahr ' + vorjahr + ', im Text eingesetzt');
  P.jahrSetzen(vorjahr - 3);
  ok(P.text(P.FRAGEN[iJ]).includes('Jahresabgleich für ' + (vorjahr - 3)) && /selected>/.test(P.karteHtml(P.FRAGEN[iJ], iJ, { stand: 'nein' }, P.zusammenhang())), 'J  gewähltes Jahr ' + (vorjahr - 3) + ' steht im Text');
  P.jahrSetzen(vorjahr - 9);
  ok(P.text(P.FRAGEN[iJ]).includes('Jahresabgleich für ' + vorjahr), 'J  Jahr außerhalb der fünf: Vorjahr');
  P.jahrSetzen(null);
  ok(P.FRAGEN.filter((f) => f.jahr).length === 1 && (P.blockHtml({ stand: 'nein' }).match(/data-pa-jahr=/g) || []).length === 1, 'J  nur der Jahresabgleich hat ein Jahresfeld');
  const ohneJahr = Q.fuellen(P.FRAGEN[iJ], {});
  ok(/Frag mich zuerst nach dem Jahr/.test(ohneJahr) && ohneJahr.includes('Vorschlag ' + vorjahr) && ohneJahr.includes((vorjahr - 4) + ' bis ' + vorjahr), 'J  ohne Jahr (Connector) fragt der Text nach dem Jahr, Vorschlag ' + vorjahr);

  /* D · Adressen */
  const sonder = 'Test § 558 BGB „Zitat“ "x" & y = 1 + 2 # Anker ? frage / 50 % ü\nzweite Zeile';
  let dOk = true;
  for (const p of [...varianten, sonder, P.startText()]) {
    const c = new URL(P.urlClaude(p)), g = new URL(P.urlGpt(p));
    const roh = (u) => decodeURIComponent(u.slice(u.indexOf('?q=') + 3));
    if (!(c.host === 'claude.ai' && c.pathname === '/new' && c.searchParams.get('q') === p && roh(P.urlClaude(p)) === p
      && g.host === 'chatgpt.com' && g.pathname === '/' && g.searchParams.get('q') === p && roh(P.urlGpt(p)) === p && !c.hash && !g.hash)) { dOk = false; break; }
  }
  ok(dOk, 'D  ' + (varianten.length + 2) + ' Fragen hin und zurück gleich (claude.ai/new?q=, chatgpt.com/?q=, mit Sonderzeichen)');
  ok(Math.max(...varianten.map((p) => P.urlClaude(p).length)) < 4000, 'D  längste Adresse unter 4.000 Zeichen');

  /* F · Verbindung (9 Karten, dazu der Starttext) */
  const N = P.FRAGEN.length;
  const leer = P.standAus([]);
  ok(leer.stand === 'nein' && !leer.claude && !leer.chatgpt, 'F  keine Zugänge = nicht verbunden');
  const nurC = P.standAus([{ client_name: 'Claude', created_at: '2026-12-03T10:00:00Z', dokumente_lesen: true }, { client_name: 'Alexa Deal Pilot' }]);
  ok(nurC.stand === 'ja' && nurC.claude && !nurC.chatgpt && nurC.dokumente, 'F  Claude verbunden, Alexa zählt nicht als ChatGPT');
  ctx.DealPilotLageProfil = undefined;
  const hN = P.blockHtml(leer);
  ok(!/claude\.ai\/new|chatgpt\.com\/\?q/.test(hN), 'F  nicht verbunden: kein Link zu claude.ai oder chatgpt.com');
  ok((hN.match(/data-pa="verbinden"/g) || []).length === 2 * N + 2 + 1 && /Jetzt verbinden/.test(hN), 'F  nicht verbunden: Karten, Starttext und „Jetzt verbinden“ führen zum Verbinden');
  ok((hN.match(/data-pa="kopie"/g) || []).length === N && /data-pa="kopie-start"/.test(hN), 'F  Kopieren in allen Karten und am Starttext');
  ok(/So verbindest du/.test(hN) && /\/mcp<\/code>/.test(hN), 'F  nicht verbunden: drei Schritte mit der Adresse des Connectors');
  const hC = P.blockHtml(nurC);
  ok((hC.match(/href="https:\/\/claude\.ai\/new\?q=/g) || []).length === N + 1 && !/chatgpt\.com\/\?q/.test(hC), 'F  nur Claude verbunden: Claude-Links an Karten und Starttext, ChatGPT führt zum Verbinden');
  ok(/seit 03\.12\.2026/.test(text(hC)) && /Unterlagen lesen erlaubt/.test(text(hC)), 'F  Status nennt „seit“ und die Freigabe der Unterlagen');
  const beide = P.standAus([{ client_name: 'Claude' }, { client_name: 'ChatGPT' }]);
  const hB = P.blockHtml(beide);
  ok((hB.match(/target="_blank" rel="noopener"/g) || []).length === 2 * N + 2 && !/data-pa="verbinden"/.test(hB), 'F  beide verbunden: alle Knöpfe Links mit target _blank und rel noopener');
  ok(hB.includes('href="' + P.urlClaude(P.startText()).replace(/&/g, '&amp;') + '"'), 'F  der Starttext öffnet sich als Link in Claude');
  const unb = { stand: 'unbekannt', claude: false, chatgpt: false, frei: true };
  ok((P.blockHtml(unb).match(/href="https:\/\/(claude\.ai|chatgpt\.com)/g) || []).length === 2 * N + 2, 'F  Stand nicht lesbar: Knöpfe bleiben Links');
  const L2 = laden(q);
  L2.P.standSetzen({ stand: 'nein', frei: false });
  ok(L2.P.verbinden('claude') === 'landing' && L2.geoeffnet[0] === L2.P.LANDING, 'F  Connector nicht frei: Anleitung der Landingseite');
  let gerufen = null;
  L2.ctx.DpMcpApps = { anleitung: (zz) => { gerufen = zz === undefined ? 'claude' : zz; return Promise.resolve(true); } };
  L2.P.standSetzen({ stand: 'nein', frei: true });
  ok(L2.P.verbinden('chatgpt') === 'app' && gerufen === 'chatgpt', 'F  Connector frei: Fenster der App mit ChatGPT');

  /* G · Whitelabel */
  ctx.DealPilotWhitelabel = { isActive: () => true, label: () => 'Muster Immobilien' };
  const wl = [P.blockHtml(leer), P.blockHtml(nurC), P.fensterHtml(P.FRAGEN[0], P.text(P.FRAGEN[0]), 'Frage 01', leer)].map(text).join(' ');
  ok(/Muster Immobilien ist noch nicht verbunden/.test(wl) && P.startText() === 'Zeig mir, was ich mit Muster Immobilien fragen kann.', 'G  Mandant: Marke im Status und im Starttext');
  ok(!/DealPilot/.test(wl), 'G  Mandant: kein „DealPilot“ im Kundentext');
  ok(!/DealPilot/i.test(varianten.join(' ')), 'G  die Fragen selbst nennen keine Marke');
  ctx.DealPilotWhitelabel = undefined;
  ok(P.startText() === 'Zeig mir, was ich mit DealPilot fragen kann.', 'G  ohne Mandant: „Zeig mir, was ich mit DealPilot fragen kann.“');

  /* L · EINE Quelle: Connector und App gleich */
  let FA = null;
  try { FA = ladeFA(q.fa); } catch (e) { ok(false, 'L  fragenAuswahl.js lädt nicht: ' + e.message); }
  if (FA) {
    const D = datenAus(Q);
    const ab = [];
    for (const zz of [undefined, 3.5, 7.25]) for (const j of [undefined, vorjahr, vorjahr - 4, vorjahr - 7]) for (const o of [null, { adresse: 'Musterweg 1', nr: '12' }, { adresse: '', nr: '12' }]) {
      for (const f of [...Q.FRAGEN, Q.OBJEKT]) {
        const c = { ziel: zz, objekt: o, jahr: j };
        if (FA.fuellen(D, f, c) !== Q.fuellen(f, c)) ab.push(f.id);
      }
    }
    ok(!ab.length, 'L  Connector und App ergeben Frage für Frage denselben Text (' + (12 * 10) + ' Varianten)' + (ab.length ? ' (weicht ab: ' + [...new Set(ab)].join(', ') + ')' : ''));
    const gen = JSON.parse(lesen('backend/src/generated/frontend-konstanten.json')).daten.prompt_fragen;
    ok(gen && JSON.stringify(gen) === JSON.stringify(D), 'L  generated/frontend-konstanten.json trägt die Fragen von heute (sonst node tools/frontend-konstanten.mjs)');

    /* M · fragen_auswahl */
    FA._setzeDeps({ daten: () => D, profil: async () => ({ lage: { standard: 'A', klassen: { A: { ziel_bmr: 4 } } } }), lageVorgabe: () => ({ A: 3.5, B: 5, C: 7 }),
      query: async (sql, w) => (w[0] === '11111111-1111-4111-8111-111111111111' ? { rowCount: 1, rows: [{ id: w[0], seq_no: 7, data: { str: 'Musterweg', hnr: '1', plz: '12345', ort: 'Musterstadt' } }] } : { rowCount: 0, rows: [] }),
      jetzt: () => new Date() });
    const e1 = await FA.fragen_auswahl({ userId: 'u' }, {});
    const md1 = FA.markdown(e1);
    ok(e1.ok && e1.art === 'fragen' && e1.fragen.length === N && e1.fragen.map((f) => f.id).join(',') === REIHE.join(','), 'M  fragen_auswahl: ' + REIHE.length + ' Fragen in derselben Reihenfolge');
    ok(/Antworte mit der Nummer\./.test(md1) && e1.fragen.every((f, i) => md1.includes('\n' + (i + 1) + '. **' + f.titel + '**') || md1.includes((i + 1) + '. **' + f.titel + '**')), 'M  ohne Ansicht: nummerierte Liste mit „Antworte mit der Nummer.“');
    ok(e1.fragen[0].text.includes('4 Prozent brutto') && e1.zielrendite.prozent === 4, 'M  Zielrendite aus den Einstellungen des Kontos (Lageklasse A mit 4 Prozent)');
    ok(e1.fragen.find((f) => f.id === 'jahresabgleich').jahr_fragen === true && /Frag mich zuerst nach dem Jahr/.test(e1.fragen.find((f) => f.id === 'jahresabgleich').text), 'M  Jahresabgleich: der Assistent fragt nach dem Jahr');
    const e2 = await FA.fragen_auswahl({ userId: 'u' }, { object_id: '11111111-1111-4111-8111-111111111111' });
    ok(e2.fragen.length === N + 1 && e2.fragen[0].id === 'objekt' && /Musterweg 1, 12345 Musterstadt \(Objektnummer 7\)/.test(e2.fragen[0].text), 'M  mit object_id: „Dieses Objekt prüfen“ mit Anschrift und Nummer vorne');
    const e3 = await FA.fragen_auswahl({ userId: 'u' }, { object_id: '22222222-2222-4222-8222-222222222222' });
    ok(e3.fragen.length === N && /gibt es in deinem Konto nicht/.test(e3.hinweis), 'M  fremdes oder unbekanntes Objekt: keine Objekt-Frage, Hinweis');
    FA._setzeDeps({ daten: () => D, profil: async () => { throw new Error('x'); }, jetzt: () => new Date() });
    ok((await FA.fragen_auswahl({ userId: 'u' }, {})).zielrendite.prozent === 6, 'M  Einstellungen nicht lesbar: Rückfall 6');
    FA._setzeDeps(null);
    const kd = [md1, FA.markdown(e2), ...e2.fragen.map((f) => f.titel + ' ' + f.kurz + ' ' + f.text), e1.titel, e1.satz, FA.WERKZEUG.beschreibung].join('\n');
    ok(!/[–;]/.test(kd), 'B  Connector-Liste und Beschreibung ohne „–“ und „;“');
    ok(!/Sprengnetter|PriceHubble|ImmobilienScout|Immowelt/i.test(kd), 'B  keine Datenquelle im Connector');
  }
  const ui = lesen(DATEI.ui), er = lesen(DATEI.er);
  ok(/if \(a === 'fragen'\) return zeigeFragen\(e\)/.test(ui) && /role="listitem" data-sag="' \+ esc\(f\.text\)/.test(ui), 'M  Ansicht: Auswahlliste, ein Knopf schickt den Wortlaut als Bitte (data-sag → ui/message)');
  ok(/'fragen_auswahl'\]/.test(er) && /FA\.WERKZEUG/.test(er) && /fragen: true/.test(er) && /werkzeug: 'fragen_auswahl'/.test(er), 'M  registriert in einrichtung.js mit Ansicht, Art fragen, dealpilot_start weist darauf hin');

  /* N · v7670 Gruppen, Startkarte, was du brauchst, Kosten, Diktieren */
  {
    const gid = (Q.GRUPPEN || []).map((g) => g.id);
    ok(gid.join(',') === 'ankauf,bestand,jahr' && Q.FRAGEN.every((f) => gid.indexOf(f.g) >= 0 && f.b && f.kosten), 'N  jede Frage hat Gruppe, „Du brauchst“ und Kosten');
    ok(Q.START_KARTE === 'quickcheck' && Q.FRAGEN[0].id === 'quickcheck', 'N  Quick-Check ist die Startkarte');
    ok(['gefuehrt', 'marktbericht', 'immometrica'].every((i) => Q.FRAGEN.some((f) => f.id === i)), 'N  geführte Eingabe, welcher Marktbericht und ImmoMetrica sind da');
    ok(/drei Stufen in einfachen Worten/.test(Q.fuellen(Q.FRAGEN.find((f) => f.id === 'marktbericht'), {})) && /Preis genannt hast und ich Ja sage/.test(Q.fuellen(Q.FRAGEN.find((f) => f.id === 'marktbericht'), {})), 'N  Marktbericht: Stufen einfach erklärt, Abruf nur nach Preis und Ja');
    ok(/erst nach meinem Ja/.test(Q.fuellen(Q.FRAGEN.find((f) => f.id === 'immometrica'), {})) && /erst nach meinem Ja an/.test(Q.fuellen(Q.FRAGEN.find((f) => f.id === 'gefuehrt'), {})), 'N  ImmoMetrica und geführte Eingabe schreiben nur nach Ja');
    ok(/Mikrofon/.test(Q.SPRACHE || '') && /diktier/.test(Q.SPRACHE || '') && /data-sprache/.test(lesen(DATEI.ui)) && /dppa-sprache/.test(q.pa), 'N  Diktier-Hinweis in der Ansicht und in der App');
    const ga = [...Q.FRAGEN.map((f) => f.b + ' ' + f.kosten), ...Q.GRUPPEN.map((g) => g.t + ' ' + g.u), Q.SPRACHE].join('\n');
    ok(!/[–;]/.test(ga) && !/\d+(,\d+)?\s*€|Euro\b/.test(ga), 'N  Gruppen, Hinweise und Diktier-Satz ohne „–“, „;“ und ohne Preis');
  }

  /* B · Kundentext */
  const kunde = [...varianten, ...P.FRAGEN.map((f) => f.t + ' ' + f.k), P.OBJEKT_FRAGE.t, P.OBJEKT_FRAGE.k, P.startText(), Q.fuellen(P.FRAGEN[iJ], {}),
    ...[leer, nurC, beide, unb, { stand: 'laedt' }].map((s) => text(P.blockHtml(s))),
    ...[leer, nurC, beide].map((s) => text(P.fensterHtml(P.OBJEKT_FRAGE, '', 'Objekt 2026-007', s)))].join('\n');
  ok(!/[–;]/.test(kunde), 'B  kein „–“ und kein „;“ im Kundentext' + (/[–;]/.test(kunde) ? ' (Fund: ' + kunde.split('\n').filter((l) => /[–;]/.test(l))[0].slice(0, 80) + ')' : ''));
  ok(!/Sprengnetter|PriceHubble|ImmobilienScout|Immowelt/i.test(kunde), 'B  keine Datenquelle im Kundentext');
  ok(!/\d+(,\d+)?\s*€|Euro\b/.test(kunde), 'B  kein Preis im Kundentext');
  const srcTexte = [...q.pa.matchAll(/title="([^"]*)"|aria-label="([^"]*)"|toast\('([^']*)'\)/g)].map((m) => m[1] || m[2] || m[3] || '').join(' ');
  ok(!/[–;]/.test(srcTexte), 'B  Titel, aria-label und Meldungen ohne „–“ und „;“');

  /* C · Werkzeuge */
  const alle = new Set([...P.FRAGEN.flatMap((f) => f.werkzeuge), ...P.OBJEKT_FRAGE.werkzeuge]);
  const fehlt = [...alle].filter((w) => !BACKEND.has(w));
  ok(BACKEND.size > 100 && !fehlt.length, 'C  ' + alle.size + ' Werkzeuge der Fragen gibt es im Backend' + (fehlt.length ? ' (fehlt: ' + fehlt.join(', ') + ')' : ''));
  const pf = Object.entries(PFLICHT).filter(([id, ws]) => { const f = P.FRAGEN.find((x) => x.id === id); return !f || ws.some((w) => f.werkzeuge.indexOf(w) < 0); }).map(([id]) => id);
  ok(!pf.length, 'C  die von Marcel genannten Werkzeuge stehen an ihrer Frage' + (pf.length ? ' (fehlt bei: ' + pf.join(', ') + ')' : ''));
  ok(!alle.has('anlage_luecken'), 'C  anlage_luecken nicht bei der Steuer (das Werkzeug fragt Lücken im Objektentwurf, nicht Anlage V)');

  /* H · Gold */
  for (const [n, quelle] of [['prompt-auswahl.js', q.pa], ['start.html', ui]]) {
    const gold = [...quelle.matchAll(/#(c9a84c|e8cc7a|b8932f)\b/gi)];
    const lose = gold.filter((m) => {
      const vor = quelle.slice(Math.max(0, m.index - 20), m.index);
      return !new RegExp('var\\(--wl-' + m[1].toLowerCase() + ',\\s*$').test(vor.toLowerCase()) && !/--gold(-hi|-lo)?:\s*$/.test(vor) && !/\|\| '$/.test(vor);
    });
    ok(!lose.length, 'H  ' + n + ': ' + gold.length + ' Gold-Literale, alle als Token' + (lose.length ? ' (lose: ' + lose.length + ')' : ''));
  }
  ok(!/rgba?\(\s*(201\s*,\s*168\s*,\s*76|232\s*,\s*204\s*,\s*122|184\s*,\s*147\s*,\s*47)/.test(q.pa), 'H  kein rgba-Gold');

  /* I · Einbindung */
  const idx = lesen('frontend/index.html'), sb = lesen('frontend/js/startbereich.js');
  const iF = idx.indexOf('<script src="js/prompt-fragen.js?v='), iP = idx.indexOf('<script src="js/prompt-auswahl.js?v='), iS = idx.indexOf('<script src="js/startbereich.js?v=');
  ok(iF > 0 && iP > iF && iS > iP, 'I  index.html lädt prompt-fragen.js, dann prompt-auswahl.js, dann startbereich.js');
  ok(/id="dps-prompts"/.test(sb) && /DpPromptAuswahl\.einsetzen\(el\('dps-prompts'\)\)/.test(sb), 'I  Start setzt den Block in #dps-prompts');
  ok(/e\.key === 'Escape'/.test(q.pa) && /data-pa="zu"/.test(q.pa) && !/e\.target === ov/.test(q.pa), 'I  Fenster schließt nur per × oder Esc');
  ok(/header\.hdr \.hdr-actions-v61/.test(q.pa) && /In Claude prüfen/.test(q.pa), 'I  Knopf „In Claude prüfen“ im Kopf des Objekts');

  /* K · Streifen */
  ok(!/dppa-raster/.test(q.pa), 'K  kein Raster mehr (dppa-raster)');
  ok(/\.dppa-streifen\{display:flex;flex-wrap:nowrap;[^}]*overflow-x:auto;[^}]*scroll-snap-type:x mandatory/.test(q.pa), 'K  eine Reihe, overflow-x:auto, scroll-snap-type:x');
  ok(/\.dppa-streifen>\.dppa-karte\{flex:0 0 auto;[^}]*scroll-snap-align:start/.test(q.pa), 'K  Karten flex:0 0 auto (schrumpfen nicht), rasten ein');
  ok(/class="dppa-pfeil links" data-pa="zurueck"[^>]*disabled/.test(P.blockHtml(leer)) && /class="dppa-pfeil rechts" data-pa="vor"/.test(P.blockHtml(leer)), 'K  Pfeile links und rechts, links am Anfang aus');
  ok(/\.dppa-pfeil\[disabled\]\{opacity:0;pointer-events:none\}/.test(q.pa), 'K  Pfeil am Rand unsichtbar und ohne Klick');
  const pz = P.pfeilZustand;
  const zz = [pz(0, 2000, 800), pz(500, 2000, 800), pz(1200, 2000, 800), pz(0, 800, 800)];
  ok(!zz[0].links && zz[0].rechts && zz[1].links && zz[1].rechts && zz[2].links && !zz[2].rechts && !zz[3].links && !zz[3].rechts, 'K  Pfeile: Anfang nur rechts, Mitte beide, Ende nur links, ohne Überlauf keiner');
  ok(/@media \(max-width:640px\)\{[^']*\.dppa-streifen>\.dppa-karte\{width:calc\(100% - 56px\)\}\.dppa-pfeil\{display:none\}/.test(q.pa), 'K  Handy: wischen, eine Karte und ein Stück der nächsten, keine Pfeile');
  ok(/data-pa="kopie-start"/.test(P.blockHtml(leer)) && P.blockHtml(leer).indexOf('dppa-start') < P.blockHtml(leer).indexOf('dppa-streifen'), 'K  der eine Starttext steht über dem Streifen');
  return rot;
}

const QUELLE = { pa: lesen(DATEI.pa), pf: lesen(DATEI.pf), fa: lesen(DATEI.fa) };
console.log('prompt-auswahl-pruefen · ' + DATEI.pf + ', ' + DATEI.pa + ', ' + DATEI.fa);
const rot = await pruefe(QUELLE, false);
for (const r of rot) console.log('  ROT ' + r);

/* Gegenproben: je ein Fehler in einer Kopie, der Prüfer muss rot werden */
const GEGEN = [
  ['Gedankenstrich in Frage 7', 'pf', (t) => t.replace('Wie steht mein Portfolio? Zeig', 'Wie steht mein Portfolio – Zeig')],
  ['Semikolon in einer Frage', 'pf', (t) => t.replace('Wo liege ich hinter dem Plan, und woran liegt es?', 'Wo liege ich hinter dem Plan; woran liegt es?')],
  ['Gold ohne Token', 'pa', (t) => t.replace('var(--wl-c9a84c,#C9A84C)', '#C9A84C')],
  ['rgba-Gold', 'pa', (t) => t.replace('rgba(5,5,5,.07)', 'rgba(201,168,76,.2)')],
  ['ohne Verbindung trotzdem Link', 'pa', (t) => t.replace("return s.stand === 'unbekannt' || s.stand === 'laedt' || s[wer] === true;", 'return true;')],
  ['Rückfall 7 statt 6', 'pf', (t) => t.replace('ZIEL_RUECKFALL: 6,', 'ZIEL_RUECKFALL: 7,')],
  ['Zielrendite fest', 'pf', (t) => t.replace("'Gib mir Score, Urteil, den Zielkaufpreis für {ziel} Prozent", "'Gib mir Score, Urteil, den Zielkaufpreis für 6 Prozent")],
  ['Whitelabel-Marke ignoriert', 'pa', (t) => t.replace("if (l && (typeof wl.isActive !== 'function' || wl.isActive())) return l;", '')],
  ['erfundenes Werkzeug', 'pf', (t) => t.replace("werkzeuge: ['cashflow_hebel_portfolio', 'cashflow_hebel']", "werkzeuge: ['cashflow_hebel_portfolio', 'cashflow_zauber']")],
  ['Adresse ohne encodeURIComponent', 'pa', (t) => t.replace("return 'https://claude.ai/new?q=' + encodeURIComponent(p);", "return 'https://claude.ai/new?q=' + p;")],
  ['Fenster schließt per Klick daneben', 'pa', (t) => t.replace("if (a === 'zu') fensterZu();", "if (a === 'zu' || e.target === ov) fensterZu();")],
  ['Aufteilung fehlt', 'pf', (t) => t.replace(/AUFTEILUNG: '[^']*',/, "AUFTEILUNG: '',")],
  ['Reihenfolge: Quick-Check nicht vorne', 'pf', (t) => t.replace("{ id: 'quickcheck',", "{ id: 'qc_alt',")],
  ['Jahresabgleich ohne Vorjahr', 'pf', (t) => t.replace('getFullYear() - 1, l = []', 'getFullYear(), l = []')],
  ['Jahresfeld fehlt', 'pa', (t) => t.replace("var jahrFeld = f.jahr ?", 'var jahrFeld = false ?')],
  ['Raster statt Streifen', 'pa', (t) => t.replace('.dppa-streifen>.dppa-karte{flex:0 0 auto;', '.dppa-streifen>.dppa-karte{')],
  ['Pfeil am Rand aktiv', 'pa', (t) => t.replace('rechts: max > 2 && links < max - 2', 'rechts: true')],
  ['Connector füllt anders', 'fa', (t) => t.replace("if (D.aufteilung) raus.push(D.aufteilung); return;", 'return;')],
  ['Connector ohne Nummernhinweis', 'fa', (t) => t.replace("t.push('Antworte mit der Nummer.' + (e.sprache ? ' ' + e.sprache : ''));", '')],
  ['Steuer-Werkzeug fehlt', 'pf', (t) => t.replace("werkzeuge: ['objekte_liste', 'steuer_je_jahr', 'objekt_steuer', 'steuer_checkliste']", "werkzeuge: ['objekte_liste', 'steuer_je_jahr', 'objekt_steuer']")]
];
let gegenRot = 0;
for (const [name, wo, f] of GEGEN) {
  const neu = Object.assign({}, QUELLE, { [wo]: f(QUELLE[wo]) });
  if (neu[wo] === QUELLE[wo]) { console.log('  ROT Gegenprobe greift nicht (Anker fehlt): ' + name); gegenRot++; continue; }
  const r = await pruefe(neu, true);
  if (r.length) console.log('  ok  Gegenprobe ' + name + ' wird rot (' + r[0].slice(0, 70) + ')');
  else { console.log('  ROT Gegenprobe ' + name + ' bleibt grün'); gegenRot++; }
}

const n = rot.length + gegenRot;
console.log(n ? 'ROT · ' + n + ' Befund(e)' : 'GRÜN · alle Punkte und ' + GEGEN.length + ' Gegenproben');
process.exit(n ? 1 : 0);
