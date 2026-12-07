#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════════
   tools/pilot-pruefen.mjs — pilot-eins-1 · Prüfer für den EINEN Piloten (erweitert tools/claude-pilot-pruefen.mjs)

   A  Wissensbasis: frontend/js/pilot-wissen.js aktuell (tools/pilot-wissen.mjs), Atlas-Abläufe und Videos der Zuordnung gibt es.
      KEIN Hilfe-Thema und KEIN Abschnitt geht verloren: Liste vorher (help.js HELP_TOPICS) gegen nachher (Einträge h-…),
      Überschrift und Text Zeichen für Zeichen gleich. Dazu alle Feld-Erklärungen (tooltip-content.js) und alle Claude-
      Fähigkeiten (claude-pilot-wissen.js). Abdeckung ALLER Werkzeuge über tools/claude-pilot-wissen.mjs (wie bisher).
   B  Eigene Kundentexte (TEXTE in pilot-eins.js, Tabelle, Schnellzugriffe, Rubrik „Felder erklärt“): kein „–“, kein „;“,
      keine Quellen- und Portalnamen, Du-Form. Übernommene Hilfetexte werden NICHT verändert, ihr Stand steht als Hinweis da.
   C  Suche ohne KI an der ECHTEN Datei (vm): 30 typische Fragen (Hilfe, Felder, Aktionen, Claude), zwei fremde finden nichts,
      die 24 Claude-Fragen aus claude-pilot-tabelle.mjs im Fenster „Mit Claude verbinden“ (Rubrik Claude), Support-Angebot bei
      „funktioniert nicht“, kein Aufruf von KI oder API im Piloten.
   D  Kein Aufruf ins Leere: help.js showHelp und DealPilotHilfe.oeffne, feedback-modal.js showFeedback, das Feld-Fragezeichen
      (tooltip-engine.js), F1 und die Brücke aus den iframes landen im Piloten (echte Dateien in einer vm, wo es ohne DOM geht),
      jede Aufrufstelle im Code wird gezählt. Fenster „Mit Claude verbinden“ mit DpPilot.mount, Rubrik Claude, kein eigener
      Scrollbereich. index.html lädt pilot-wissen.js und pilot-eins.js, claude-pilot*.js nicht mehr. Blase: EIN Scrollbereich,
      Blatt am Handy. Kein Schließen per Klick daneben im Feedback-Fenster.
      pilotprod-2: das alte Hilfe-Fenster ist weg (kein help-modal, helpAskAI, helpKiOben, _renderTopic, _buildHelpModal, kein
      Schalter dp_alte_hilfe, claude-pilot.js gelöscht, kein #dp-tower, keine .help-modal-Regel in style.css), pilot-tower.js als
      Brücke im iframe und als Ziel im Hauptfenster (rufen → DpPilot.f1) echt in einer vm.
   F  v6440 · EIN Suchkern (frontend/js/hilfe-suche-kern.js) für Pilot und Connector: die 20 Fragen aus tools/hilfe-fragen.mjs am
      Piloten (Antwort, Glossar, Videos mit Kapitel, Atlas, Sprung in den Reiter), Treffer für Treffer gleich services/hilfeSuche.js
      (mit und ohne Vorschau-Freigabe), Daten aus demselben Lauf (pilot-hilfe-daten.js = frontend-konstanten.json), Kern gespiegelt,
      Darstellung: Glossar-Karte, Lernvideos mit Kapitel-Sprung, Abläufe, Rubrik-Modus im Fenster „Mit Claude verbinden“ bleibt.
   E  Gegenprobe: Abschnitt fehlt → ROT, Semikolon → ROT, falsche Erwartung → ROT, Weiche aus showHelp entfernt → ROT,
      ein Rest des alten Fensters im Code → ROT.
   Aufruf:  node tools/pilot-pruefen.mjs      RC=0 sauber
   ═══════════════════════════════════════════════════════════════════════ */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { WURZEL, ZIEL, bauen, tabelle, hilfeThemen } from './pilot-wissen.mjs';

let n = 0, fehler = 0;
function ok(b, t) { n++; if (!b) fehler++; console.log((b ? '  ok  ' : '  ROT ') + t); return b; }
const lies = (p) => fs.readFileSync(path.join(WURZEL, p), 'utf8');
const info = (t) => console.log('  ··  ' + t);

/* ── A · Wissensbasis ── */
console.log('A  Wissensbasis');
const T = await tabelle();
const B = await bauen();
ok(B.rot.length === 0, 'Zuordnungen gültig (Atlas-Abläufe, Videos, Feld-Gruppen)' + (B.rot.length ? ': ' + B.rot.slice(0, 5).join(' | ') : ''));
const datei = fs.existsSync(ZIEL) ? fs.readFileSync(ZIEL, 'utf8').replace(/\r\n/g, '\n') : '';
ok(datei === B.text, 'frontend/js/pilot-wissen.js ist aktuell (sonst node tools/pilot-wissen.mjs)');
function ctxNeu(extra) { const c = Object.assign({ console: { log() {}, warn() {} }, innerWidth: 1280, setTimeout() {}, location: { search: '' } }, extra || {}); c.window = c; vm.createContext(c); return c; }
const cx = ctxNeu({ DpVorschau: { istFrei: () => true }, document: { readyState: 'complete', addEventListener() {}, getElementById: () => null }, addEventListener() {} });
vm.runInContext(datei, cx);
vm.runInContext(lies('frontend/js/pilot-hilfe-daten.js'), cx);
vm.runInContext(lies('frontend/js/hilfe-suche-kern.js'), cx);
vm.runInContext(lies('frontend/js/pilot-eins.js'), cx);
const W = cx.DpPilotWissen, P = cx.DpPilot;
ok(!!(W && P && P.suche && P.mount), 'Wissensbasis und Pilot laufen ohne Browser');

function verlorenListe(themen, wissen) {
  const E = {}; wissen.eintraege.forEach((e) => { E[e.id] = e; });
  const fehlt = [];
  themen.forEach((t) => {
    if (!wissen.rubriken.some((r) => r.id === t.id)) fehlt.push('Thema ' + t.id);
    t.sections.forEach((s, i) => {
      const e = E['h-' + t.id + '-' + i];
      if (!e || e.frage !== s.h || e.a !== s.body) fehlt.push(t.id + ' · ' + s.h);
      else if (!wissen.rubriken.some((r) => r.gruppen.some((g) => g.e.indexOf(e.id) >= 0))) fehlt.push(t.id + ' · ' + s.h + ' (in keiner Rubrik)');
    });
  });
  return fehlt;
}
const themen = hilfeThemen();
const vorher = themen.reduce((a, t) => a + t.sections.length, 0);
const verloren = verlorenListe(themen, W);
ok(verloren.length === 0, 'kein Hilfe-Thema geht verloren: vorher ' + themen.length + ' Themen / ' + vorher + ' Abschnitte, nachher '
  + W.eintraege.filter((e) => e.q === 'hilfe').length + ' Einträge, Text gleich' + (verloren.length ? ': ' + verloren.slice(0, 5).join(' | ') : ''));
console.log('       Themen: ' + themen.map((t) => t.id + ' ' + t.sections.length).join(', '));
const tipCtx = ctxNeu(); vm.runInContext(lies('frontend/js/tooltip-content.js'), tipCtx);
const tips = Object.keys(tipCtx.DpTooltips.content).filter((k) => tipCtx.DpTooltips.content[k] && tipCtx.DpTooltips.content[k].title);
const fFehlt = tips.filter((k) => !W.eintraege.some((e) => e.id === 'f-' + k && e.a === (tipCtx.DpTooltips.content[k].body || '')));
ok(fFehlt.length === 0, 'alle ' + tips.length + ' Feld-Erklärungen als Einträge (Rubrik „Felder erklärt“)' + (fFehlt.length ? ': ' + fFehlt.slice(0, 5).join(', ') : ''));
const cCtx = ctxNeu(); vm.runInContext(lies('frontend/js/claude-pilot-wissen.js'), cCtx);
const CL = cCtx.DpClaudePilotWissen;
const cFehlt = CL.liste.filter((x) => !W.eintraege.some((e) => e.id === 'c-' + x.id && e.a === x.antwort)).map((x) => x.id);
ok(cFehlt.length === 0, 'alle ' + CL.liste.length + ' Claude-Fähigkeiten als Einträge, alle ' + CL.rubriken.length + ' Claude-Rubriken als Gruppen'
  + (cFehlt.length ? ': ' + cFehlt.join(', ') : ''));
ok(CL.rubriken.every((r) => (W.rubriken.find((x) => x.id === 'claude') || { gruppen: [] }).gruppen.some((g) => g.id === r.id)), 'Rubrik Claude führt jede Claude-Rubrik als Gruppe (Sicherheit, Verbinden …)');
let cpRot = null;
try {
  const CP = await import('file:///' + path.join(WURZEL, 'tools', 'claude-pilot-wissen.mjs').replace(/\\/g, '/'));
  const cb = await CP.bauen();
  cpRot = cb.rot;
  ok(cb.rot.length === 0, 'Abdeckung aller Werkzeuge: ' + cb.zahlen.werkzeuge + ' Werkzeuge, ' + cb.zahlen.prompts + ' Abläufe (tools/claude-pilot-wissen.mjs)' + (cb.rot.length ? ': ' + cb.rot.slice(0, 4).join(' | ') : ''));
  ok(fs.readFileSync(CP.ZIEL, 'utf8').replace(/\r\n/g, '\n') === cb.text, 'claude-pilot-wissen.js aktuell (Quelle der Claude-Einträge)');
} catch (e) { ok(false, 'Werkzeugbestand nicht lesbar: ' + (e && e.message)); }
const zahl = W.stand;
info('Einträge ' + zahl.eintraege + ' (Hilfe ' + zahl.hilfeAbschnitte + ', Claude ' + zahl.claude + ', Felder ' + zahl.felder + ') + ' + zahl.aktionen + ' Schnellzugriffe in ' + zahl.rubriken + ' Rubriken');

/* ── B · Kundentext ── */
console.log('B  Kundentext');
const VERBOTEN = /sprengnetter|pricehubble|immobilienscout|immoscout|immowelt|immonet|kleinanzeigen|on-geo|geomap|realestatepilot|kerosin|\bliter\b|alexa|amazon/i;
function pruefeTexte(liste) {
  const f = [];
  liste.forEach(([wo, s]) => {
    s = String(s || '');
    if (/[–—]/.test(s)) f.push(wo + ': Gedankenstrich');
    if (/;/.test(s)) f.push(wo + ': Semikolon');
    if (VERBOTEN.test(s)) f.push(wo + ': verbotener Name „' + s.match(VERBOTEN)[0] + '“');
    if (/\b(Sie|Ihre?|Ihnen|Ihren)\b/.test(s.replace(/^Sie\b/, ''))) f.push(wo + ': Sie-Form');
  });
  return f;
}
const eigene = [];
Object.keys(P.TEXTE).forEach((k) => eigene.push(['TEXTE.' + k, P.TEXTE[k]]));
T.AKTIONEN.forEach((a) => eigene.push(['Aktion ' + a.id, a.t], ['Aktion ' + a.id, a.b]));
Object.keys(T.FELD_GRUPPEN).forEach((k) => eigene.push(['Feldgruppe ' + k, T.FELD_GRUPPEN[k]]));
Object.keys(T.RUBRIK_ZUSATZ).forEach((k) => { const a = T.RUBRIK_ZUSATZ[k].app; if (a) eigene.push(['App-Ziel ' + k, a.t]); });
W.rubriken.filter((r) => r.id === 'felder').forEach((r) => eigene.push(['Rubrik felder', r.titel], ['Rubrik felder', r.satz]));
(W.rubriken.find((r) => r.id === 'claude') || { gruppen: [] }).gruppen.forEach((g) => eigene.push(['Gruppe ' + g.id, g.titel], ['Gruppe ' + g.id, g.satz || '']));
W.eintraege.filter((e) => e.q === 'claude').forEach((e) => ['frage', 'a', 'sagen', 'kosten'].forEach((k) => { if (e[k]) eigene.push([e.id + '.' + k, e[k]]); }));
/* Kundentexte im Code des Blasen-Kopfs (Reiter) und des Einbettens */
const blase = lies('frontend/js/pilot-blase.js');
(blase.match(/data-modus="[a-z]+"[^>]*>([^<]+)</g) || []).forEach((m) => eigene.push(['Blase Reiter', m.replace(/^.*>/, '').replace(/<$/, '')]));
const tb = pruefeTexte(eigene);
ok(tb.length === 0, eigene.length + ' eigene Kundentexte ohne „–“, „;“, Quellen- und Portalnamen, Sie-Form' + (tb.length ? ': ' + tb.slice(0, 6).join(' | ') : ''));
const hilfeMit = W.eintraege.filter((e) => e.q !== 'claude' && /[–—;]/.test(String(e.a) + e.frage)).length;
info(hilfeMit + ' übernommene Hilfe- und Feldtexte enthalten „–“ oder „;“, unverändert aus help.js bzw. tooltip-content.js übernommen (Auftrag: nicht kürzen, nicht umschreiben)');

/* ── C · Suche ohne KI ── */
console.log('C  Suche an der echten Datei (ohne KI)');
const pq = lies('frontend/js/pilot-eins.js').replace(/\/\*[\s\S]*?\*\//g, '');
ok(!/apiCall|fetch\(|\/ai\/|XMLHttpRequest/.test(pq), 'Pilot ruft keine KI und keine API (die Wissenssuche kostet nichts), KI nur über opts.onKi (Co-Pilot der Blase)');
function passt(e, erw) { return !!e && erw.some((x) => x[0] === '@' ? e.frage.toLowerCase().indexOf(x.slice(1).toLowerCase()) >= 0 : x === e.id); }
/* v6440 · ohne Rubrik zählt, was der Pilot zeigt: die Antwort des Kerns (DpPilot.hilfe), wie hilfe_suchen im Connector */
function erste(q, opts) {
  if (opts && opts.rubrik) { const t = P.suche(q, 3, opts); return t[0] && t[0].e; }
  const r = P.hilfe(q), a = r && r.antwort;
  return a ? { id: a.id, frage: a.titel } : null;
}
function testeFragen(TF, TL, quiet, opts) {
  let rot = 0;
  TF.forEach((f) => {
    const e = erste(f.q, opts);
    const gut = passt(e, f.erwartet);
    if (!gut) rot++;
    if (!quiet) ok(gut, '„' + f.q + '“ → ' + (e ? e.id + ' ' + e.frage : 'nichts') + (gut ? '' : ' (erwartet ' + f.erwartet.join(' oder ') + ')'));
  });
  TL.forEach((q) => { const e = erste(q, opts); if (e) rot++; if (!quiet) ok(!e, '„' + q + '“ findet nichts' + (e ? ' (gefunden ' + e.id + ')' : '')); });
  return rot;
}
testeFragen(T.TESTFRAGEN, T.TESTFRAGEN_LEER, false);
ok(T.TESTFRAGEN.length >= 30, T.TESTFRAGEN.length + ' typische Fragen im Prüfsatz (mindestens 30, davon ' + T.TESTFRAGEN.filter((f) => f.erwartet.some((x) => /^h-|^@/.test(x))).length + ' mit Hilfe- oder Feld-Erwartung)');
const CT = await import('file:///' + path.join(WURZEL, 'tools', 'claude-pilot-tabelle.mjs').replace(/\\/g, '/'));
/* In der Rubrik Claude stehen jetzt auch die Hilfe-Abschnitte des Themas „DealPilot für Claude“. Wo einer davon genau dieselbe
   Frage beantwortet, gilt er als gleichwertig (Verbinden, Trennen, Datenschutz). */
const GLEICH = { verbinden_wie: ['h-claude-1'], trennen: ['h-claude-6'], platzhalter: ['h-claude-7'], wer_sieht: ['h-claude-7'], kosten: ['h-claude-5'] };
const cErw = (f) => f.erwartet.map((x) => 'c-' + x).concat(...f.erwartet.map((x) => GLEICH[x] || []));
const cRot = testeFragen(CT.TESTFRAGEN.map((f) => ({ q: f.q, erwartet: cErw(f) })), CT.TESTFRAGEN_LEER, true, { rubrik: 'claude' });
ok(cRot === 0, 'Fenster „Mit Claude verbinden“ (Rubrik Claude): ' + (CT.TESTFRAGEN.length - cRot) + ' von ' + CT.TESTFRAGEN.length + ' Claude-Fragen und beide fremden richtig');
if (cRot) CT.TESTFRAGEN.forEach((f) => { const t = P.suche(f.q, 3, { rubrik: 'claude' }); const e = t[0] && t[0].e; if (!e || cErw(f).indexOf(e.id) < 0) console.log('       „' + f.q + '“ → ' + (e ? e.id : 'nichts') + ' (erwartet ' + f.erwartet.join('/') + ')'); });
ok(P.klingtNachProblem('Der PDF-Export funktioniert nicht') && P.klingtNachProblem('Fehler beim Speichern') && !P.klingtNachProblem('Was ist der DSCR?'),
  '„funktioniert nicht“ und „Fehler“ bieten ein Support-Ticket an, eine Sachfrage nicht');
ok(/data-dpp-flow="support" data-dpp-text=/.test(lies('frontend/js/pilot-eins.js')) && /ticketAngebot\(q\)/.test(pq), 'Support-Angebot ist mit der Frage vorbelegt, gesendet wird erst im Formular');

/* ── D · Kein Aufruf ins Leere ── */
console.log('D  Aufrufer und Einbindung');
/* help.js echt laden, Pilot als Attrappe: jeder Weg muss im Piloten ankommen */
const anrufe = [];
const hc = ctxNeu({ document: { readyState: 'complete', getElementById: () => null, addEventListener() {}, createElement: () => ({ style: {} }), querySelectorAll: () => [], head: { appendChild() {} }, body: { classList: { add() {}, remove() {} } } },
  localStorage: { getItem: () => null, setItem() {} }, addEventListener() {}, DpPilot: { oeffnen: (o) => { anrufe.push(o); return true; } } });
vm.runInContext(lies('frontend/js/help.js'), hc);
hc.showHelp();
const steuer = themen.find((t) => t.id === 'steuer_tief');
hc.DealPilotHilfe.oeffne('steuer', steuer.sections[2].h);
hc.DealPilotHilfe.oeffne('claude');
ok(anrufe.length === 3 && anrufe[0].rubrik === 'ablaeufe' && anrufe[1].eintrag === 'h-steuer_tief-2' && anrufe[2].rubrik === 'claude',
  'help.js: showHelp() → Pilot (Einstieg), DealPilotHilfe.oeffne(Alias „steuer“, Abschnitt) → genau dieser Eintrag, oeffne(„claude“) → Rubrik ' + JSON.stringify(anrufe));
const fa = [];
const fc = ctxNeu({ document: { readyState: 'complete', getElementById: () => null, addEventListener() {}, removeEventListener() {}, createElement: () => ({ style: {}, classList: { add() {} }, addEventListener() {} }), querySelectorAll: () => [], body: { classList: { add() {}, remove() {} }, appendChild() {} }, head: { appendChild() {} } },
  navigator: { userAgent: 'x', language: 'de' }, screen: {}, DpPilot: { oeffnen: (o) => { fa.push(o); return true; } }, Event: function () {} });
vm.runInContext(lies('frontend/js/feedback-modal.js'), fc);
fc.showFeedback(); fc.showFeedback({ typ: 'support', text: 'geht nicht' });
ok(fa.length === 2 && fa[0].flow === 'feedback' && fa[1].flow === 'support' && fa[1].text === 'geht nicht', 'feedback-modal.js: showFeedback() → Pilot mit Ablauf Feedback, mit typ support → Ablauf Problem melden mit Text');
const fb = lies('frontend/js/feedback-modal.js');
ok(!/e\.target === modal\) closeFeedback/.test(fb), 'Feedback-Fenster schließt nicht mehr per Klick daneben (nur ×, Esc, Abbrechen)');
ok(/fetch\('\/api\/v1\/feedback'/.test(fb) && /_fbOpts\.host\.appendChild\(modal\)/.test(fb), 'im Piloten dasselbe Formular und derselbe Versand (POST /api/v1/feedback), keine zweite Ablage');
const te = lies('frontend/js/tooltip-engine.js');
ok(/DpPilot\.oeffnen\(\{ feld: \{ titel: t\.title[^)]*tip: id/.test(te) && /showPopup\(id, btn\);\s*\}/.test(te), 'Feld-Fragezeichen (tooltip-engine.js) → Pilot mit genau diesem Feld-Eintrag, sonst das kleine Fenster');
ok(/window\.addEventListener\('keydown'[\s\S]{0,400}F1[\s\S]{0,300}aktiv\(\)/.test(lies('frontend/js/pilot-eins.js')) && /P\.rufen = function \(von\)/.test(lies('frontend/js/pilot-eins.js')),
  'F1 und ? öffnen den Piloten (window, Einfangphase, vor dem Tower), die Brücke aus Quick-Check und Marktbericht auch');
ok(/DpPilot\.mount\(ov\.querySelector\('#dpcv-pilot'\), \{ nurRubrik: 'claude', kompakt: true/.test(lies('frontend/js/mcp-apps.js')) && !/DpClaudePilot\.mount/.test(lies('frontend/js/mcp-apps.js')),
  'Fenster „Mit Claude verbinden“: derselbe Pilot, Rubrik Claude vorgewählt, kompakt')
ok(!/\.dpp[^{]*\{[^}]*(overflow:auto|overflow-y:auto|max-height)/.test(lies('frontend/js/pilot-eins.js').replace(/\.dpp-schnell\{[^}]*\}/g, '')), 'der Pilot hat keinen eigenen Scrollbereich (im Fenster scrollt nur dessen Rumpf, in der Blase nur .dpb-wissen)');
ok(/\.dpb-wissen\{flex:1 1 auto;min-height:0;overflow:auto/.test(blase) && /height:min\(640px,calc\(100vh - 120px\)\)/.test(blase) && /html body #dp-blase,html body #dp-blase\.ohne-fab\{left:0 !important;right:0 !important;bottom:0 !important;width:auto !important;height:min\(86vh,calc\(100dvh - 48px\)\);border-radius:16px 16px 0 0/.test(blase),
  'Blase: EIN Scrollbereich, nie höher als der Bildschirm, am Handy ein Blatt von unten');
ok(!/window\.showHelp\(\)/.test(blase.replace(/if \(!angemeldet\(\)\) \{ try \{ if \(typeof window\.showHelp === 'function'\) window\.showHelp\(\); \} catch \(e\) \{\} return; \}/g, '')), 'Blase ruft showHelp nur noch ohne Anmeldung (dort öffnet sich nichts, pilotprod-2)');
const idx = lies('frontend/index.html');
const iW = idx.indexOf('js/pilot-wissen.js?v='), iD = idx.indexOf('js/pilot-hilfe-daten.js?v='), iK = idx.indexOf('js/hilfe-suche-kern.js?v='), iE = idx.indexOf('js/pilot-eins.js?v='), iB = idx.indexOf('js/pilot-blase.js?v=');
ok(iW > 0 && iD > iW && iK > iD && iE > iK && iB > iE, 'index.html lädt pilot-wissen.js, pilot-hilfe-daten.js, hilfe-suche-kern.js und pilot-eins.js vor pilot-blase.js');
ok(!/<script src="js\/claude-pilot(-wissen)?\.js/.test(idx), 'claude-pilot.js und claude-pilot-wissen.js werden nicht mehr geladen');
/* jede Aufrufstelle der alten Hilfe-Wege, gezählt */
const NAMEN = ['showHelp', 'DealPilotHilfe.oeffne', 'showFeedback', 'DealPilotPilot.rufen', 'helpAskAI', 'helpKiOben'];
const dateien = ['frontend/index.html'].concat(fs.readdirSync(path.join(WURZEL, 'frontend/js')).filter((f) => f.endsWith('.js')).map((f) => 'frontend/js/' + f));
const stellen = {};
dateien.forEach((d) => {
  const q = lies(d);
  NAMEN.forEach((nm) => {
    const re = new RegExp(nm.replace('.', '\\.') + '\\(', 'g');
    const c = (q.match(re) || []).length;
    if (c) (stellen[nm] = stellen[nm] || []).push(d.replace('frontend/', '') + ' ' + c);
  });
});
Object.keys(stellen).forEach((k) => console.log('       ' + k + ': ' + stellen[k].join(', ')));
const WEICHE = /function showHelp\(\) \{\s*_imPiloten\(\);\s*\}/;
ok(WEICHE.test(lies('frontend/js/help.js')) && /oeffne: function \(id, h\) \{\s*_imPiloten\(/.test(lies('frontend/js/help.js')),
  'alle Aufrufer von showHelp und DealPilotHilfe.oeffne laufen über die Weiche am Anfang (' + ((stellen.showHelp || []).length + (stellen['DealPilotHilfe.oeffne'] || []).length) + ' Dateien)');
ok(/function showFeedback\(opts\) \{[\s\S]{0,300}DpPilot\.oeffnen\(\{ flow:/.test(fb), 'alle Aufrufer von showFeedback laufen über die Weiche (' + (stellen.showFeedback || []).length + ' Dateien)');
/* pilotprod-2 · Reste des alten Hilfe-Fensters, des Towers und des Schalters im Code (ohne Kommentare) */
const ohneKomm = (q) => q.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/(^|[^:'"\\])\/\/[^\n]*/g, '$1');
const ALT = /helpAskAI|helpKiOben|_renderTopic|_buildHelpModal|_callHelpAI|_localFallback|hideHelp|help-modal|help-search-input|dp_alte_hilfe|altehilfe|DpClaudePilot\b|claude-pilot\.js|dp-tower|DealPilotFigur\.zustand\(pilot/;
function reste(liste) { const r = []; liste.forEach(([d, q]) => { const m = ohneKomm(q).match(ALT); if (m) r.push(d + ': ' + m[0]); }); return r; }
const codeListe = dateien.filter((d) => !/pilot-blase\.js|prozess-atlas\.js|messe-drehbuch\.js/.test(d)).map((d) => [d, lies(d)]);
const altReste = reste(codeListe);
ok(altReste.length === 0, 'altes Hilfe-Fenster, Tower und Schalter dp_alte_hilfe sind aus dem Code (' + codeListe.length + ' Dateien, ohne Kommentare)' + (altReste.length ? ': ' + altReste.slice(0, 6).join(' | ') : ''));
/* pilot-blase.js, prozess-atlas.js und messe-drehbuch.js fragen #dp-tower nur noch ab bzw. blenden ihn im Video aus (ins Leere, harmlos) */
ok(!fs.existsSync(path.join(WURZEL, 'frontend/js/claude-pilot.js')), 'claude-pilot.js ist gelöscht (claude-pilot-wissen.js bleibt Zwischenstufe des Erzeugers)');
const cssReste = (ohneKomm(lies('frontend/css/style.css')).match(/help-modal/g) || []).length;
ok(cssReste === 0, 'style.css hat keine .help-modal-Regel mehr (.help-sidebar-* bleibt, das nutzen Einstellungen und Portale)' + (cssReste ? ': ' + cssReste : ''));
/* pilot-tower.js echt: im iframe Brücke zum Elternfenster, im Hauptfenster rufen → DpPilot.f1 und fliegeNach */
const brueckeRufe = [];
const iframeCtx = ctxNeu({ document: { addEventListener() {} } }); iframeCtx.parent = { DealPilotPilot: { rufen: (v) => brueckeRufe.push(v) } };
vm.runInContext(lies('frontend/js/pilot-tower.js'), iframeCtx);
const f1Rufe = [];
const hauptCtx = ctxNeu({ document: { readyState: 'complete', addEventListener() {}, getElementById: () => null, createElement: () => ({}), head: { appendChild() {} } }, DpPilot: { f1: (v) => { f1Rufe.push(v); return true; } } });
vm.runInContext(lies('frontend/js/pilot-tower.js'), hauptCtx);
hauptCtx.DealPilotPilot.rufen({ titel: 'Kaufpreis', quelle: 'Quick-Check' });
ok(iframeCtx.DealPilotPilot && iframeCtx.DealPilotPilot.bruecke === true && f1Rufe.length === 1 && f1Rufe[0].titel === 'Kaufpreis'
  && typeof hauptCtx.DealPilotPilot.fliegeNach === 'function' && typeof hauptCtx.DealPilotPilot.einstellungenHtml === 'function',
  'pilot-tower.js: im iframe Brücke, im Hauptfenster rufen(von) → DpPilot.f1 (Feld aus Quick-Check), fliegeNach und Einstellungen bleiben');
const einst = ohneKomm(lies('frontend/js/pilot-tower.js')).match(/function einstellungenHtml\(\)[\s\S]*?\n  \}/);
ok(!!einst && !/Feld erklären|ganze Hilfe|Nur auf F1|data-pilot-ort/.test(einst[0]) && /Problem melden/.test(einst[0]), 'Einstellungen › Pilot nennt die Reiter Hilfe und Co-Pilot, nicht mehr „Feld erklären“ und „Hilfe öffnet die ganze Hilfe“');

/* ── F · v6440 · EIN Suchkern für Pilot und Connector ── */
console.log('F  Ein Suchkern: der Pilot sucht wie hilfe_suchen im Connector');
{
  const { createRequire } = await import('node:module');
  const req = createRequire(import.meta.url);
  const S = req(path.join(WURZEL, 'backend', 'src', 'services', 'hilfeSuche.js'));
  const HF = await import('file:///' + path.join(WURZEL, 'tools', 'hilfe-fragen.mjs').replace(/\\/g, '/'));
  const K = req(path.join(WURZEL, 'backend', 'src', 'generated', 'frontend-konstanten.json'));
  const D = cx.DpPilotHilfeDaten, HG = K.daten.hilfe_gesamt;
  ok(!!(cx.DpHilfeSuche && D && P.hilfe), 'Kern (hilfe-suche-kern.js) und Daten (pilot-hilfe-daten.js) im Piloten geladen, DpPilot.hilfe da');
  ok(JSON.stringify(D.atlas) === JSON.stringify(HG.atlas) && JSON.stringify(D.glossar) === JSON.stringify(HG.glossar) && JSON.stringify(D.videothek) === JSON.stringify(HG.videothek)
    && JSON.stringify(D.fragen) === JSON.stringify(K.daten.landing_fragen) && JSON.stringify(W.eintraege) === JSON.stringify(HG.pilot.eintraege),
    'dieselben Daten wie der Connector: Atlas ' + D.atlas.length + ', Glossar ' + D.glossar.length + ', Videos ' + D.videothek.length + ', Fragen der Website ' + D.fragen.length + ', Einträge ' + W.eintraege.length);
  const einz = (x) => x.replace(/\r\n/g, '\n');
  ok(einz(lies('frontend/js/hilfe-suche-kern.js')) === einz(lies('backend/src/generated/rechenkerne/hilfe-suche-kern.js')), 'Kern wörtlich ins Backend gespiegelt (tools/rechenkerne-spiegeln.mjs)');
  /* die 20 Fragen am Piloten (ohne Connector-Werkzeug, Sprung in den Reiter als Feld reiter) */
  const roh = (x) => JSON.parse(JSON.stringify(x));
  const erg = {};
  HF.FRAGEN.forEach((f) => {
    const e = roh(P.hilfe(f.q)); erg[f.q] = e;
    const g = HF.pruefeFrage(f, e, { ohneWerkzeug: true, ohneLink: true });
    ok(!g.length, '„' + f.q + '“ → ' + (e.antwort ? e.antwort.id + ' (' + e.antwort.quelle + ': ' + e.antwort.titel + ')' : 'nichts') + ((e.videos || []).length ? ', Video ' + e.videos[0].id + (e.videos[0].kapitel ? ' ab ' + e.videos[0].kapitel.t + ' s' : '') : '')
      + ((e.ablaeufe || []).length ? ', Atlas ' + e.ablaeufe[0].station : '') + (g.length ? '  FEHLT: ' + g.join(' | ') : ''));
  });
  ok(HF.FRAGEN.filter((f) => (erg[f.q].videos || []).length).length >= 15, 'mindestens 15 der 20 Fragen mit Lernvideo (' + HF.FRAGEN.filter((f) => (erg[f.q].videos || []).length).length + ')');
  ok(HF.FRAGEN.some((f) => (erg[f.q].videos || []).some((v) => v.kapitel && v.kapitel.t > 0)) && HF.FRAGEN.some((f) => (erg[f.q].ablaeufe || []).length),
    'Video-Kapitel-Sprung und Atlas-Sprung in den Ergebnissen');
  /* Gleichlauf Treffer für Treffer, mit und ohne Vorschau-Freigabe */
  const fragen = HF.FRAGEN.map((f) => f.q).concat(T.TESTFRAGEN.map((t) => t.q), T.TESTFRAGEN_LEER, ['Kappungsgrenze', 'Mietpreisbremse', 'Spekulationsfrist', 'Wie hoch sind die aktuellen Bauzinsen?']);
  for (const [name, frei] of [['mit Vorschau', () => true], ['ohne Vorschau', () => false]]) {
    cx.DpVorschau.istFrei = frei;
    const ab = fragen.filter((q) => JSON.stringify(HF.abdruck(roh(P.hilfe(q)))) !== JSON.stringify(HF.abdruck(S.suchen(q, { frei: frei }))));
    ok(!ab.length, name + ': ' + fragen.length + ' Fragen, Pilot und Connector gleich (Antwort, weitere Treffer, Glossar, Website, Videos mit Kapitel, Abläufe)' + (ab.length ? ': ' + ab.slice(0, 3).join(' | ') : ''));
  }
  cx.DpVorschau.istFrei = () => true;
  /* vorher nicht gefunden, jetzt mit Erklärung */
  const vorher = ['Was ist die Mietpreisbremse?', 'Wie funktioniert die Spekulationsfrist?', 'Wie funktioniert die Kappungsgrenze?'];
  ok(vorher.every((q) => { const a = P.hilfe(q).antwort; return a && /Mietpreisbremse|Spekulationsfrist|Zehnjahresfrist|Kappung|558/.test(a.titel + ' ' + a.text); }), 'Mietpreisbremse, Spekulationsfrist, Kappungsgrenze: Antwort mit dem Begriff (vorher nichts bzw. 15%-Grenze)');
  /* Darstellung in pilot-eins.js: die Bausteine der Antwort */
  const pe = lies('frontend/js/pilot-eins.js');
  ok(/var r = hilfe\(q\) \|\| \{\}/.test(pe) && /glossarKarte\(a\)/.test(pe) && /class="dpp-vid"[^\n]*zielAttr\(\{ video: v\.id, t: v\.kapitel \? v\.kapitel\.t : 0 \}\)/.test(pe)
    && /zielAttr\(\{ atlas: s\.ablauf_id, station: s\.station_id \}\)/.test(pe) && /'&t=' \+ Math\.round\(z\.t\)/.test(pe),
    'Darstellung: Glossar-Karte, Lernvideos mit Kapitel-Sprung (?v=&t=), Stationen im Prozess-Atlas, App-Sprung über den Eintrag (Feld, Reiter)');
  ok(/if \(nur\) \{\s*var t = suche\(q, 8, \{ rubrik: nur \}\)/.test(pe), 'Fenster „Mit Claude verbinden“ (kompakt, Rubrik Claude): weiter die Liste der Rubrik');
  ok(/data-dpp-flow="support" data-dpp-text=/.test(pe) && /if \(klingtNachProblem\(q\)\) h \+= ticketAngebot\(q\)/.test(pe), 'Support-Angebot bleibt in der Suche');
  /* Gegenprobe: ein Kern ohne Daten findet nichts, eine abweichende Erwartung wird rot */
  const leer = cx.DpHilfeSuche.erstelle(() => ({ gesamt: null, fragen: [] })).suchen('Was ist die Mietpreisbremse?', {});
  ok(leer.ok === false && !leer.antwort, 'Gegenprobe: ohne Daten keine erfundene Antwort');
  ok(HF.pruefeFrage(HF.FRAGEN[7], Object.assign({}, erg[HF.FRAGEN[7].q], { antwort: { id: 'h-falsch', titel: 'x', text: 'y' } }), { ohneWerkzeug: true, ohneLink: true }).length > 0, 'Gegenprobe: falsche Antwort wird rot');
}

/* ── E · Gegenprobe ── */
console.log('E  Gegenprobe');
const W2 = JSON.parse(JSON.stringify(W)); W2.eintraege = W2.eintraege.filter((e) => e.id !== 'h-glossar-3');
ok(verlorenListe(themen, W2).length === 1, 'ein Glossar-Abschnitt aus der Wissensbasis genommen → ROT');
const W3 = JSON.parse(JSON.stringify(W)); W3.eintraege.find((e) => e.id === 'h-faq-0').a += ' gekürzt';
ok(verlorenListe(themen, W3).length === 1, 'ein Hilfetext verändert → ROT');
ok(pruefeTexte([['x', 'Frag mich; dann suche ich']]).length === 1 && pruefeTexte([['x', 'Hilfe – Pilot']]).length === 1, 'Semikolon und Gedankenstrich → ROT');
ok(testeFragen([{ q: 'Was ist der DSCR?', erwartet: ['h-glossar-0'] }], [], true) === 1, 'falsche Erwartung → ROT');
const hcAlt = lies('frontend/js/help.js').replace(/(function showHelp\(\) \{\s*)_imPiloten\(\);/, '$1');
ok(!WEICHE.test(hcAlt), 'Weiche aus showHelp entfernt → ROT');
ok(reste([['x.js', "document.getElementById('help-modal')"], ['y.js', 'window.helpAskAI = helpAskAI;']]).length === 2 && reste([['z.js', '/* help-modal war hier */']]).length === 0,
  'ein Rest des alten Fensters im Code → ROT (im Kommentar nicht)');

console.log('\n' + (fehler ? 'ROT  ' + fehler + ' von ' + n : 'sauber  ' + n + ' Punkte'));
process.exit(fehler ? 1 : 0);
