#!/usr/bin/env node
/* tools/dealcheck-pauschale-pruefen.mjs · dealcheck-pauschale-1 (03.12.2026)
   Prüft die Vorgabe „nicht umlagefähig“ des Deal-Checks der Landing (frontend/landing/dp2-dealcheck.js) am ECHTEN Modul
   frontend/js/bwk-profil.js (DealPilotBwkProfil.nulVorgabe → vorschlag), ohne Browser.
   Sollwerte kommen aus den Tabellen selbst, nicht aus diesem Skript:
     Häuser   Anlage 3 ImmoWertV zum Jahr, marktbericht/backend/src/lib/immowertv.js BWK_JAHRE (neuestes Jahr):
              Verwaltung verw_we je Wohnung bzw. je Wohngebäude bei Ein- und Zweifamilienhäusern, Instandhaltung inst_qm je m²
     ETW      Startwerte der Bewirtschaftung je Objektart (bwk-profil.js STANDARD.etw): Hausgeld je m², Anteil nicht
              umlagefähig, eigene Rücklage je m²
   Fälle: ETW / EFH / MFH, klein / groß, alt / neu (Baujahr wirkt in keiner der Tabellen, das wird geprüft und gemeldet),
   MFH mit und ohne Zahl der Wohnungen (dann aus der Fläche angenommen, mindestens 3).
   Dazu: Deal-Check ruft nulVorgabe und rechnet keine eigene Zahl, Kundentext ohne „–“ und „;“, Buster gleich.
   RC=0 sauber. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';

const W = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let rot = 0, gruen = 0;
function ok(bed, text) { if (bed) gruen++; else { rot++; console.log('ROT  ' + text); } }

/* ── echtes Modul laden (Browser-Hülle ohne Konto, ohne Speicher: wie auf der Landing) ── */
const doc = {
  readyState: 'complete', head: { appendChild() {} },
  getElementById() { return null; }, addEventListener() {}, createElement() { return { style: {} }; }
};
const ctx = { console, Math, Number, String, Array, Object, Date, JSON, isFinite, parseFloat, parseInt, setTimeout() {}, clearTimeout() {},
  document: doc, localStorage: { getItem() { return null; }, setItem() {} }, addEventListener() {} };
ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(W, 'frontend/js/bwk-profil.js'), 'utf8'), ctx, { filename: 'bwk-profil.js' });
const BP = ctx.DealPilotBwkProfil;
ok(BP && typeof BP.nulVorgabe === 'function', 'DealPilotBwkProfil.nulVorgabe vorhanden');

/* ── Tabelle Anlage 3 (neuestes Jahr) ── */
const { BWK_JAHRE } = await import(pathToFileURL(path.join(W, 'marktbericht/backend/src/lib/immowertv.js')).href);
const jahr = Math.max(...Object.keys(BWK_JAHRE).map(Number));
const T = BWK_JAHRE[jahr];
const S = BP.STANDARD;
ok(S.efh.verw === T.verw_we && S.mfh.verw === T.verw_we, `Verwaltung je Wohnung ${S.efh.verw} = Anlage 3 ${jahr} ${T.verw_we}`);
ok(S.efh.inst_qm === T.inst_qm && S.mfh.inst_qm === T.inst_qm, `Instandhaltung ${S.efh.inst_qm} €/m² = Anlage 3 ${jahr} ${T.inst_qm}`);
ok(S.etw.verw === T.verw_etw, `Verwaltung je ETW ${S.etw.verw} = Anlage 3 ${jahr} ${T.verw_etw}`);

const r = (x) => Math.round(x);
const haus = (wfl, we) => r(T.verw_we * we) + r(T.inst_qm * wfl);
const etw = (wfl) => r(S.etw.hg_qm * wfl * 12 * S.etw.nul_pct / 100) + r(S.etw.ruecklage_qm * wfl * 12);
const weAus = (wfl) => Math.max(3, Math.round(wfl / BP.WE_QM_ANNAHME));

const FAELLE = [
  ['ETW klein, alt',   { objart: 'ETW', wfl: 40,  baujahr: 1962 }, etw(40), null],
  ['ETW mittel, alt',  { objart: 'ETW', wfl: 75,  baujahr: 1975 }, etw(75), null],
  ['ETW groß, neu',    { objart: 'ETW', wfl: 140, baujahr: 2021 }, etw(140), null],
  ['EFH klein, alt',   { objart: 'EFH', wfl: 90,  baujahr: 1958 }, haus(90, 1), null],
  ['EFH groß, neu',    { objart: 'EFH', wfl: 220, baujahr: 2019 }, haus(220, 1), null],
  ['MFH 6 WE angegeben, alt', { objart: 'MFH', wfl: 450, einheiten: 6, baujahr: 1965 }, haus(450, 6), 6],
  ['MFH ohne WE (450 m²)',    { objart: 'MFH', wfl: 450, baujahr: 1965 }, haus(450, weAus(450)), weAus(450)],
  ['MFH klein ohne WE (150 m²), mindestens 3', { objart: 'MFH', wfl: 150, baujahr: 1990 }, haus(150, 3), 3],
  ['MFH groß ohne WE (1.200 m²), neu',          { objart: 'MFH', wfl: 1200, baujahr: 2018 }, haus(1200, weAus(1200)), weAus(1200)],
  ['MFH 12 WE angegeben, groß', { objart: 'MFH', wfl: 900, einheiten: 12, baujahr: 1972 }, haus(900, 12), 12],
  ['MFH mit 2 WE = ZFH, Verwaltung einmal (Anlage 3 I.1)', { objart: 'MFH', wfl: 160, einheiten: 2 }, haus(160, 1), 2]
];
const zeilen = [];
for (const [name, e, soll, we] of FAELLE) {
  const v = BP.nulVorgabe(e);
  ok(v && v.jahr === soll, `${name}: ${v && v.jahr} € im Jahr, Soll ${soll}`);
  if (we != null) ok(v && v.einheiten === we && v.einheiten_abgeleitet === (e.einheiten == null), `${name}: ${v && v.einheiten} Wohnungen${v && v.einheiten_abgeleitet ? ' angenommen' : ''}`);
  if (v) zeilen.push(`  ${name.padEnd(48)} ${String(v.jahr).padStart(6)} €/Jahr  ${String(Math.round(v.monat)).padStart(5)} €/Monat${v.einheiten ? '  ' + v.einheiten + ' WE' + (v.einheiten_abgeleitet ? ' (angenommen)' : '') : ''}`);
}
ok(BP.nulVorgabe({ objart: 'MFH', wfl: 450, einheiten: '' }).einheiten_abgeleitet === true, 'MFH leeres Feld Wohnungen → angenommen');

/* Baujahr: keine Tabelle hängt daran, nulVorgabe darf es nicht still verwenden */
for (const art of ['ETW', 'EFH', 'MFH']) {
  const a = BP.nulVorgabe({ objart: art, wfl: 300, baujahr: 1950 }), b = BP.nulVorgabe({ objart: art, wfl: 300, baujahr: 2024 });
  ok(a.jahr === b.jahr, `${art}: Baujahr ändert die Vorgabe nicht (keine Tabelle mit Baujahrbezug)`);
}
/* Abwesenheit */
ok(BP.nulVorgabe({ objart: '', wfl: 75 }) === null, 'ohne Objektart keine Vorgabe');
ok(BP.nulVorgabe({ objart: 'ETW', wfl: null }) === null, 'ohne Wohnfläche keine Vorgabe');
ok(BP.nulVorgabe({ objart: 'ETW', wfl: 10 }) === null, 'Wohnfläche unter 15 m² keine Vorgabe');
ok(BP.nulVorgabe({ objart: 'MFH', wfl: 0 }) === null, 'MFH ohne Fläche keine Vorgabe');

/* ── Deal-Check: ruft das Modul, rechnet nichts selbst ── */
const dc = fs.readFileSync(path.join(W, 'frontend/landing/dp2-dealcheck.js'), 'utf8');
const a = dc.indexOf('function bwkVorschlag'), e = dc.indexOf('/* ── Rechnen');
const block = dc.slice(a, e);
ok(a > 0 && e > a, 'Block der Vorgabe im Deal-Check gefunden');
ok(/BP\.nulVorgabe\(/.test(block), 'Deal-Check ruft DealPilotBwkProfil.nulVorgabe');
ok(!/\b(367|439|14[.,]4|4[.,]00|0[.,]5|70)\b/.test(block), 'Deal-Check führt keinen eigenen Tabellenwert');
ok(/data-dc-auto/.test(block) && /isTrusted/.test(block), 'Vorgabe nur in leere oder selbst gesetzte Felder, eigene Eingabe nimmt die Markierung');
const texte = [...block.matchAll(/'([^'\n]{12,})'/g)].map((m) => m[1]).filter((t) => /[a-zäöüß]{3,} [a-zäöüß]/i.test(t) && !/[{}$]|F\.|\(\)|=>/.test(t));   /* nur Text, kein Code zwischen zwei Strings */
const schlecht = texte.filter((t) => /–|;/.test(t));
ok(schlecht.length === 0, 'Kundentext ohne „–“ und „;“' + (schlecht.length ? ': ' + schlecht.join(' | ') : ''));

/* ── Buster: bwk-profil.js gleich in App und Landing-Lader ── */
const idx = fs.readFileSync(path.join(W, 'frontend/index.html'), 'utf8').match(/js\/bwk-profil\.js\?v=([\w.-]+)/);
const lad = fs.readFileSync(path.join(W, 'frontend/landing/dealcheck-laden.js'), 'utf8').match(/js\/bwk-profil\.js\?v=([\w.-]+)/);
ok(idx && lad && idx[1] === lad[1], `Buster bwk-profil.js gleich (App ${idx && idx[1]}, Landing ${lad && lad[1]})`);

console.log(`Anlage 3 Stand ${jahr}: Verwaltung ${T.verw_we} € je Wohnung, ETW ${T.verw_etw} €, Instandhaltung ${String(T.inst_qm).replace('.', ',')} €/m²`);
console.log(`ETW-Startwerte: Hausgeld ${S.etw.hg_qm} €/m², davon ${S.etw.nul_pct} % nicht umlagefähig, eigene Rücklage ${S.etw.ruecklage_qm} €/m²; MFH ohne Zahl: rund ${BP.WE_QM_ANNAHME} m² je Wohnung`);
console.log(zeilen.join('\n'));
console.log(`${rot ? 'ROT' : 'SAUBER'} · ${gruen} grün, ${rot} rot`);
process.exit(rot ? 1 : 0);
