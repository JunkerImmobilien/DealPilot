#!/usr/bin/env node
/* feld-erklaerungen-pruefen.mjs — feld-erklaerungen-1 (v6730, 08.12.2026)
 *
 * Marcel 08.12.2026: „es müssen auch Erklärungen her für die anderen Felder, wenn
 * man mit der Maus drüberfährt. Zum Beispiel Erbbauzins und die Felder daneben
 * und darunter.“
 *
 * Misst an frontend/index.html (Baum aus tools/lib-html-baum.mjs, NICHT der
 * Browser) jedes Eingabefeld (input/select/textarea mit id, ohne hidden und
 * Knöpfe) der App-Reiter und stellt fest, ob die Hover-Hilfe (js/feld-hilfe.js)
 * dort eine Erklärung zeigt:
 *   tip      gepflegter Tooltip (.dp-tip[data-tip-id] im Feldkasten, Text in tooltip-content.js)
 *   als-tip  langer Text unter dem Feld, den js/feld-tipps.js ins ⓘ hebt (data-als-tip)
 *   erkl     Text in js/data/feld-erklaerungen.js (EINE Datendatei, dieses Paket)
 *   gewerk   Standardstufe je Gewerk, dort erklärt js/gewerke-tipps.js (Anlage 4)
 *   title    title-Attribut am Feld
 *   hint     Hinweiszeile im Feldkasten (.hint, .cf-hint, .dz-sub)
 *   —        nichts (nur Beschriftung, Platzhalter oder „Pflicht für Stufe …“)
 *
 * Prüft (RC 1 bei Rot):
 *   A  jedes Feld der Pflicht-Reiter (PFLICHT unten) hat eine Erklärung
 *   B  jeder Text in feld-erklaerungen.js: ohne „–“ und „;“, keine Quellennamen,
 *      keine Preise, Länge 40 bis 420 Zeichen, Du-Form (kein „Sie “), gehört zu
 *      einem Feld, das es gibt
 *   C  feld-hilfe.js liest die Datendatei, index.html lädt sie vor feld-hilfe.js
 *   G  Gegenprobe: je ein Text entfernt → A wird rot; ein Text mit „;“ → B rot
 *
 *   --tabelle=<datei.md>   schreibt die Abdeckungstabelle (je Feld) als Markdown
 *   --json                 Messung als JSON auf stdout
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { baum, alle, vorfahr } from './lib-html-baum.mjs';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FE = path.join(WURZEL, 'frontend');
const args = Object.fromEntries(process.argv.slice(2).map((a) => { const m = a.match(/^--([^=]+)(?:=(.*))?$/); return m ? [m[1], m[2] ?? true] : [a, true]; }));

export const REITER = [
  ['s0', 'Objekt'], ['s1', 'Kaufpreis & Investition'], ['s2', 'Miete'], ['s3-tax', 'Steuer-Details'],
  ['s3', 'Finanzierung'], ['s4', 'Bewirtschaftungskosten'], ['s5', 'Pilot-Analyse'], ['s6', 'Kennzahlen'],
];
/* Reiter, in denen JEDES Feld eine Erklärung tragen muss. Wächst mit jedem erledigten Reiter. */
export const PFLICHT = ['s0', 's1', 's2', 's3-tax', 's3', 's4'];   /* s5 (Haken der PDF-Auswahl) offen, Backlog */

const OHNE = new Set(['hidden', 'button', 'submit', 'reset', 'image', 'file']);
const istEingabe = (e) => ((e.tag === 'input' && !OHNE.has((e.attrs.type || 'text').toLowerCase())) || e.tag === 'select' || e.tag === 'textarea') && e.attrs.id;
const hatKlasse = (k) => (e) => e.klassen && e.klassen.includes(k);

function ladeJs(datei, ctx) {
  const src = fs.readFileSync(path.join(FE, datei), 'utf8');
  vm.runInNewContext(src, ctx, { filename: datei });
  return ctx;
}
export function ladeErklaerungen(quelle) {
  const ctx = { window: {}, console };
  if (quelle != null) vm.runInNewContext(quelle, ctx); else ladeJs('js/data/feld-erklaerungen.js', ctx);
  return (ctx.window.DpFeldErklaerungen && ctx.window.DpFeldErklaerungen.texte) || {};
}
function ladeTooltips() {
  const ctx = { window: {}, document: { readyState: 'complete', addEventListener() {}, querySelectorAll: () => [] }, console };
  try { ladeJs('js/tooltip-content.js', ctx); } catch (e) {}
  return (ctx.window.DpTooltips && ctx.window.DpTooltips.content) || {};
}

function labelText(src, f) {
  if (!f) return '';
  const lab = f.kinder.find((k) => k.tag === 'label') || alle(f, (k) => k.tag === 'label')[0];
  if (!lab) return '';
  const zeilen = src.split('\n');
  const stueck = zeilen.slice(lab.zeile - 1, lab.zeile + 3).join(' ');
  const m = stueck.match(/<label\b[^>]*>([\s\S]*?)<\/label>/i);
  if (!m) return '';
  return m[1].replace(/<button[\s\S]*?<\/button>/gi, '').replace(/<span class="(ds2-tag|oe-opt|dp-oa-[a-z]+)"[\s\S]*?<\/span>/gi, '')
    .replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/&[a-z]+;/g, '').replace(/\s+/g, ' ').replace(/\*/g, '').trim().slice(0, 70);
}

function hinweisText(src, k) {
  const zeile = src.split('\n')[k.zeile - 1] || '';
  const i = zeile.indexOf('class="' + (k.attrs.class || '') + '"');
  const m = i >= 0 ? zeile.slice(i).match(/^[^>]*>([^<]*)/) : null;
  return m ? m[1].trim() : '';
}

export function messen(erkl) {
  const src = fs.readFileSync(path.join(FE, 'index.html'), 'utf8');
  const wurzel = baum(src);
  const tips = ladeTooltips();
  const sek = alle(wurzel, (e) => e.tag === 'div' && e.klassen.includes('sec') && e.attrs.id);
  const zeilen = [];
  for (const [rid, rname] of REITER) {
    const s = sek.find((x) => x.attrs.id === rid); if (!s) continue;
    const gesehen = new Set();
    for (const el of alle(s, istEingabe)) {
      const id = el.attrs.id; if (gesehen.has(id)) continue; gesehen.add(id);
      const f = vorfahr(el, hatKlasse('f'));
      const art = [];
      /* feld-hilfe zeigt den Text des Feldkastens nur für sein ERSTES Feld; weitere Felder im selben Kasten brauchen eigene Hilfe */
      const erster = !!f && alle(f, istEingabe)[0] === el;
      if (f && erster) {
        const tip = alle(f, (k) => k.klassen.includes('dp-tip') && k.attrs['data-tip-id']).find((k) => tips[k.attrs['data-tip-id']]);
        if (tip) art.push('tip');
        if (alle(f, (k) => 'data-als-tip' in k.attrs && (k.attrs['data-als-tip'] === '')).length) art.push('als-tip');
      }
      if (erkl[id]) art.push('erkl');
      if (f && f.klassen.includes('dp-gt-zelle')) art.push('gewerk');
      if (/^ausst_/.test(id) && el.tag === 'select' && vorfahr(el, (e) => e.tag === 'table')) art.push('gewerk');
      if ((el.attrs.title || '').trim().length > 3) art.push('title');
      const lab = vorfahr(el, (e) => e.tag === 'label') || alle(s, (k) => k.tag === 'label' && k.attrs.for === id)[0] || (erster ? alle(f, (k) => k.tag === 'label')[0] : null);
      if (lab && (lab.attrs.title || '').trim().length > 20) art.push('label-title');
      /* Hinweiszeile zählt nur, wenn sie NICHT im Label steht und Text trägt (≥ 25 Zeichen) — „(optional · stabilisiert)“ ist keine Erklärung */
      if (f && erster && alle(f, (k) => ['hint', 'cf-hint', 'dz-sub'].some((c) => k.klassen.includes(c)) && !vorfahr(k, (e) => e.tag === 'label') && hinweisText(src, k).length >= 25).length) art.push('hint');
      zeilen.push({ reiter: rid, reitername: rname, id, tag: el.tag + (el.tag === 'input' ? ':' + (el.attrs.type || 'text') : ''), zeile: el.zeile,
        label: labelText(src, f) || (el.attrs.placeholder ? '(Platzhalter) ' + el.attrs.placeholder : ''), imF: !!f, art });
    }
  }
  return zeilen;
}
/* „vorher“ = was feld-hilfe ohne dieses Paket zeigte: alles außer erkl */
export const hatErklaerung = (z, mitErkl = true) => z.art.some((a) => a !== 'erkl' || mitErkl);

const STRICH = /[–—;]/;
const QUELLEN = /immobilienscout|immoscout|immowelt|sprengnetter|pricehubble|on-?geo|geomap|realestatepilot|empirica|immometrica|f\+b|value ag|bulwiengesa|boris-?nrw|destatis|zensus ?2022|statistische[sn]? bundesamt/i;
const PREIS = /\d\s?(€|euro)\b|(€|euro)\s?\d|\d,\d\d\s?€/i;

export function texteRegeln(erkl, felder) {
  const fehler = [];
  const ids = new Set(felder.map((z) => z.id));
  const tips = ladeTooltips();
  for (const [id, t] of Object.entries(erkl)) {
    if (!ids.has(id) && !(t && t.dynamisch)) fehler.push(`${id}: kein Feld mit dieser id in index.html`);
    if (t && t.tip) { if (!tips[t.tip] || !tips[t.tip].body) fehler.push(`${id}: Verweis auf Tooltip „${t.tip}“, den es in tooltip-content.js nicht gibt`); continue; }
    const s = typeof t === 'string' ? t : (t && t.text) || '';
    const titel = (t && t.titel) || '';
    const par = (t && t.par) || '';
    const alles = [s, titel, par].join(' ');
    if (STRICH.test(alles)) fehler.push(`${id}: „–“, „—“ oder „;“ im Text`);
    if (QUELLEN.test(alles)) fehler.push(`${id}: Datenquelle beim Namen (${alles.match(QUELLEN)[0]})`);
    if (PREIS.test(alles)) fehler.push(`${id}: Betrag in Euro im Text`);
    /* Anrede „Sie“ — „Sie gilt …“ am Satzanfang meint das Feld, nicht den Leser */
    if (/\b(Ihnen|Ihre[mnrs]?)\b|\bSie (haben|können|müssen|sollten|finden|tragen|wählen|setzen|geben)\b|[a-zäöüß,] Sie\b/.test(s)) fehler.push(`${id}: Sie-Form`);
    if (s.length < 40 || s.length > 420) fehler.push(`${id}: Länge ${s.length} (40 bis 420)`);
  }
  return fehler;
}

function verdrahtung() {
  const f = [];
  const fh = fs.readFileSync(path.join(FE, 'js/feld-hilfe.js'), 'utf8');
  if (!/DpFeldErklaerungen/.test(fh)) f.push('feld-hilfe.js liest window.DpFeldErklaerungen nicht');
  const html = fs.readFileSync(path.join(FE, 'index.html'), 'utf8');
  const a = html.indexOf('js/data/feld-erklaerungen.js'), b = html.indexOf('js/feld-hilfe.js');
  if (a < 0) f.push('index.html lädt js/data/feld-erklaerungen.js nicht');
  else if (b >= 0 && a > b) f.push('feld-erklaerungen.js steht nach feld-hilfe.js');
  return f;
}

function abdeckung(zeilen) {
  const je = {};
  for (const z of zeilen) {
    const r = (je[z.reiter] ||= { name: z.reitername, felder: 0, vorher: 0, nachher: 0 });
    r.felder++; if (hatErklaerung(z, false)) r.vorher++; if (hatErklaerung(z, true)) r.nachher++;
  }
  return je;
}

function tabelle(zeilen, erkl) {
  const je = abdeckung(zeilen);
  let md = '';
  md += '| Reiter | Felder | mit Erklärung vorher | nachher |\n|---|---:|---:|---:|\n';
  let F = 0, V = 0, N = 0;
  for (const [rid, r] of Object.entries(je)) { md += `| ${r.name} (\`${rid}\`) | ${r.felder} | ${r.vorher} | ${r.nachher} |\n`; F += r.felder; V += r.vorher; N += r.nachher; }
  md += `| **zusammen** | **${F}** | **${V}** | **${N}** |\n\n`;
  const pct = (x) => Math.round(x / F * 100);
  md = `# Feld-Erklärungen: Abdeckung je Reiter (${new Date().toISOString().slice(0, 10)}, feld-erklaerungen-1 v6730)

Marcel 08.12.2026: „es müssen auch Erklärungen her für die anderen Felder, wenn man mit der Maus drüberfährt. Zum Beispiel Erbbauzins und die Felder daneben und darunter.“

**Gemessen** mit \`node tools/feld-erklaerungen-pruefen.mjs --tabelle=<datei>\` an \`frontend/index.html\` (Baum aus \`tools/lib-html-baum.mjs\`, nicht der Browser). Gezählt wird jedes \`input\`, \`select\` und \`textarea\` mit \`id\` (ohne hidden, Knöpfe, Datei) in den Reitern ${REITER.map((r) => '`' + r[0] + '`').join(', ')}. Der Reiter Deal-Aktion (\`s8\`) baut \`deal-action.js\` erst im Browser, er ist hier nicht enthalten.

**vorher** heißt: die Hover-Hilfe (\`js/feld-hilfe.js\`) zeigte für genau dieses Feld eine Erklärung, nämlich \`tip\` (gepflegter Tooltip im Feldkasten, tooltip-content.js), \`als-tip\` (langer Text unter dem Feld, feld-tipps.js), \`gewerk\` (Standardstufe, gewerke-tipps.js), \`title\`, \`label-title\` oder \`hint\` (Hinweiszeile mit Text, nicht im Label). Nur Beschriftung, Platzhalter („Beispiel: 1.800“) oder „Pflicht für Stufe 3“ zählen nicht. Teilen sich mehrere Felder einen Feldkasten, zeigte feld-hilfe bisher für alle den Text des ersten Feldes, deshalb zählt der Kasten-Text nur beim ersten Feld. Felder außerhalb eines Feldkastens (Kacheln, Prognose-Zeilen, Haken) hatten bisher gar keine Hover-Hilfe.

**nachher** = zusätzlich die Datendatei \`frontend/js/data/feld-erklaerungen.js\` (eigener Text oder Verweis auf einen vorhandenen Tooltip).

Zusammen: **${F} Felder, vorher ${V} mit Erklärung (${pct(V)} %), nachher ${N} (${pct(N)} %).**

` + md;
  for (const [rid, r] of Object.entries(je)) {
    md += `### ${r.name} (\`${rid}\`)\n\n| Feld (id) | Art | Zeile | Beschriftung | vorher | nachher |\n|---|---|---:|---|---|---|\n`;
    for (const z of zeilen.filter((x) => x.reiter === rid)) {
      const vor = z.art.filter((a) => a !== 'erkl');
      md += `| \`${z.id}\` | ${z.tag} | ${z.zeile} | ${z.label.replace(/\|/g, '/')}${z.imF ? '' : ' (kein Feldkasten)'} | ${vor.length ? 'ja (' + vor.join(', ') + ')' : 'nein'} | ${hatErklaerung(z) ? 'ja' + (erkl[z.id] && !vor.length ? ' (neu)' : '') : 'nein'} |\n`;
    }
    md += '\n';
  }
  return md;
}

function pruefen(erkl, still) {
  const zeilen = messen(erkl);
  const rot = [];
  for (const z of zeilen) if (PFLICHT.includes(z.reiter) && !hatErklaerung(z)) rot.push(`A ${z.reiter} ${z.id} (Z. ${z.zeile}, ${z.label}) ohne Erklärung`);
  for (const f of texteRegeln(erkl, zeilen)) rot.push('B ' + f);
  if (!still) for (const f of verdrahtung()) rot.push('C ' + f);
  return { zeilen, rot };
}

const istHaupt = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (istHaupt) {
  let erkl = {};
  try { erkl = ladeErklaerungen(); } catch (e) { if (!args.json && !args.tabelle) console.log('Datendatei fehlt oder bricht: ' + e.message); }
  const { zeilen, rot } = pruefen(erkl);
  if (args.json) { process.stdout.write(JSON.stringify(zeilen, null, 1)); process.exit(0); }
  if (typeof args.tabelle === 'string') { fs.writeFileSync(path.resolve(args.tabelle), tabelle(zeilen, erkl)); console.log('Tabelle → ' + args.tabelle); }
  const je = abdeckung(zeilen);
  for (const [rid, r] of Object.entries(je)) console.log(`${(r.name + ' ').padEnd(26, '.')} ${String(r.felder).padStart(4)} Felder · vorher ${String(r.vorher).padStart(4)} · nachher ${String(r.nachher).padStart(4)}${PFLICHT.includes(rid) ? '  (Pflicht)' : ''}`);
  /* G · Gegenproben */
  const g = [];
  const pflichtMitErkl = zeilen.find((z) => PFLICHT.includes(z.reiter) && z.art.length === 1 && z.art[0] === 'erkl');
  if (pflichtMitErkl) {
    const ohne = { ...erkl }; delete ohne[pflichtMitErkl.id];
    const r = pruefen(ohne, true).rot.some((x) => x.startsWith('A ') && x.includes(' ' + pflichtMitErkl.id + ' '));
    g.push([`Text „${pflichtMitErkl.id}“ entfernt → A rot`, r]);
  } else g.push(['Gegenprobe A: kein Feld, das nur über die Datendatei erklärt ist', false]);
  const k = Object.keys(erkl)[0];
  if (k) {
    const mit = { ...erkl, [k]: { text: 'Ein Text mit Semikolon; und noch ein paar Worte dazu, damit er lang genug ist.' } };
    g.push(['„;“ im Text → B rot', pruefen(mit, true).rot.some((x) => x.startsWith('B ' + k + ':'))]);
    const q = { ...erkl, [k]: { text: 'Den Wert findest du bei ImmobilienScout, dort steht er für jede Stadt in der Übersicht.' } };
    g.push(['Quellenname im Text → B rot', pruefen(q, true).rot.some((x) => x.startsWith('B ' + k + ':'))]);
  }
  for (const [n, ok] of g) { console.log(`G ${ok ? 'grün' : 'ROT '} ${n}`); if (!ok) rot.push('G ' + n); }
  if (rot.length) { console.log(`\nROT (${rot.length}):`); for (const r of rot.slice(0, 40)) console.log('  ' + r); if (rot.length > 40) console.log(`  … und ${rot.length - 40} weitere`); process.exit(1); }
  console.log('\nRC=0 · alle Pflicht-Reiter erklärt, Texte sauber, Gegenproben rot wie erwartet');
}
