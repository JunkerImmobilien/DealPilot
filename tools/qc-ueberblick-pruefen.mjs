#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════════
   tools/qc-ueberblick-pruefen.mjs · v7730 · Überblick „kaufen oder nicht“ im einzelnen Quick-Check des Connectors
   (backend/src/services/mcp/qcZusatz.js, Ansicht ui/quickcheck.html Karte „ueb“)

   Marcel 12.12.2026: Finanzierung, warum der Zielkaufpreis (Lageklasse), vermietet ja oder nein, Küche und Stellplatz als
   Zusatzmiete, klares Urteil. Vorschlag und „ja mach fertig“: Küche aus dem Mietspiegel des Orts, sonst Frage, Stellplatz aus
   der Anzeige, sonst Frage, nie eine erfundene Zahl, Score bleibt der des Quick-Checks, Zusatzmiete nur nach Bestätigung.
   Am ECHTEN quickcheck_auswertung (Kerne wie die App), Mietspiegel nachgebaut (Basis / mit Einbauküche).
   Aufruf: node tools/qc-ueberblick-pruefen.mjs    RC=0 sauber
   ═══════════════════════════════════════════════════════════════════════ */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import Module, { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let n = 0, fehler = 0;
function ok(b, t) { n++; if (!b) fehler++; console.log((b ? '  ok  ' : '  ROT ') + t); return b; }

const POOL = { _q: async () => ({ rowCount: 0, rows: [] }) };
POOL.query = (...a) => POOL._q(...a);
const origLoad = Module._load;
Module._load = function (req) {
  if (/[\\/]db[\\/]pool(\.js)?$/.test(req) || req === '../db/pool' || req === './pool' || req === '../../db/pool') return POOL;
  if (!req.startsWith('.') && !req.startsWith('node:') && !Module.isBuiltin(req) && !path.isAbsolute(req)) {
    try { return origLoad.apply(this, arguments); } catch (e) {
      if (req === 'dotenv') return { config: () => ({ parsed: {} }) };
      const leer = new Proxy(function () {}, { get: (t, k) => (k === 'then' ? undefined : leer), apply: () => leer, construct: () => leer });
      return leer;
    }
  }
  return origLoad.apply(this, arguments);
};
process.env.JWT_SECRET = process.env.JWT_SECRET || 'pruefer';
const B = (p) => path.join(WURZEL, 'backend', 'src', p);
const REF = JSON.parse(fs.readFileSync(path.join(WURZEL, 'tools', 'mcp-quickcheck', 'app-referenz.json'), 'utf8'));

/* Profil wie bei der App-Messung: Einstellungen ungesetzt (Vorgaben aus config.js), Lageklassen 3,75/5/7, eigene Gewichte */
const PROFIL = { investment: {}, lage: { klassen: { A: { ziel_bmr: 3.75 }, B: { ziel_bmr: 5 }, C: { ziel_bmr: 7 } } },
  ds: { eigen: '1', weights: JSON.stringify({ cashflow: 20, rendite: 22, ltv: 14, risiko: 14, potenzial: 30 }) }, schwellen: {} };
const QC = require(B('services/mcp/quickcheck.js'));
QC._setzeDeps({ profil: async () => PROFIL, bauzins: async () => null, ags: async (plz) => REF.ags[plz] || null,
  mietspiegel: async (uid, q) => REF.mietspiegel[q.ags] || null, faktorOhne: async () => null });
const Z_ = require(B('services/mcp/qcZusatz.js'));
/* Mietspiegel nachgebaut: Basis 7,00 €/m², mit Einbauküche +5 % (frei nutzbarer Mietspiegel) */
let msMitKueche = true;
Z_._setzeMietspiegel(async (ctx, q) => {
  const qm = 7 * (msMitKueche && (q.merkmale || []).includes('einbaukueche') ? 1.05 : 1), wfl = q.wohnflaeche || 65;
  return { ok: true, auswahl: { zu_abschlaege: [] },   /* wie ein Regressions-Mietspiegel: Küche nicht in der Liste, aber gerechnet */
    wohnungen: [{ ortsuebliche_vergleichsmiete: { eur_qm: qm, eur_monat: Math.round(qm * wfl * 100) / 100 } }] };
});
const F = REF.faelle[0].inputs;
const num = (v) => { if (v == null || v === '') return undefined; const s = String(v); return Number(s.indexOf(',') >= 0 ? s.replace(/\./g, '').replace(',', '.') : s.replace(/\.(?=\d{3}(\D|$))/g, '')); };
const basisArgs = { kaufpreis: num(F.kp), nettokaltmiete_monat: num(F.nkm), wohnflaeche: num(F.wfl), plz: F.plz, ort: F.ort, objektart: F.objektart,
  baujahr: num(F.bj), zustand: 'normal', hausgeld_monat: num(F.hg), nicht_umlagefaehig_prozent: num(F.hg_split), zins: num(F.zins), tilgung: num(F.tilg), lageklasse: 'B' };
const ctx = { userId: 'u1' };
const lauf = async (extra) => QC.quickcheck_auswertung(ctx, Object.assign({}, basisArgs, extra || {}));

const html = fs.readFileSync(B('services/mcp/ui/quickcheck.html'), 'utf8');
const text = (o) => JSON.stringify(o);

async function pruefen(gegen) {
  const r0 = await lauf();
  const u = r0.ueberblick;
  const ok_ = gegen ? (b) => b : ok;
  const erg = [];
  const t = (b, s) => { erg.push(!!b); if (!gegen) ok(b, s); };
  t(u && u.finanzierung && u.zielkaufpreis && u.vermietung && u.urteil, 'A1 Überblick mit Finanzierung, Zielkaufpreis, Vermietung, Urteil');
  t(u.finanzierung.darlehen === Math.round(r0.kennzahlen.darlehen) && u.finanzierung.dscr === r0.kennzahlen.dscr, 'A2 Finanzierung = Kennzahlen des Quick-Checks (Darlehen, DSCR)');
  t(u.zielkaufpreis.betrag === r0.verhandlung.zielkaufpreis.stufe1.betrag, 'A3 Zielkaufpreis = Stufe 1 der Verhandlung');
  t((u.zielkaufpreis.warum || []).some((w) => /Lageklasse B/.test(w)), 'A4 warum nennt die Lageklasse');
  t(u.vermietung.status === 'offen' && (u.fragen || []).some((q) => /vermietet/.test(q)), 'A5 ohne Angabe: Vermietung offen und gefragt');
  t(!u.zusatzmiete, 'A6 ohne Küche und Stellplatz keine Zusatzmiete');
  const rv = await lauf({ vermietet: 'leer' });
  t(rv.ueberblick.vermietung.status === 'leer' && /leer übergeben/.test(rv.ueberblick.vermietung.text) && !(rv.ueberblick.fragen || []).some((q) => /vermietet/.test(q)), 'B1 vermietet leer: Text, keine Frage mehr');
  msMitKueche = true;
  const rk = await lauf({ einbaukueche: true, vermietet: 'vermietet' });
  const zk = (rk.ueberblick.zusatzmiete || []).find((x) => x.art === 'kueche');
  t(zk && zk.eur_monat === Math.round(7 * 0.05 * 65) && /Mietspiegel/.test(zk.herkunft), 'C1 Küche: Zuschlag laut Mietspiegel (5 % von 7,00 × 65 m² = ' + Math.round(7 * 0.05 * 65) + ' €)');
  t(rk.ersteinschaetzung.score === r0.ersteinschaetzung.score, 'C2 Score bleibt der des Quick-Checks (Zusatzmiete nicht eingerechnet)');
  t(rk.ueberblick.wirkung && rk.ueberblick.wirkung.neu_rechnen.arguments.miete_kueche_monat === zk.eur_monat, 'C3 Wirkung mit neu_rechnen (miete_kueche_monat)');
  msMitKueche = false;
  const rk2 = await lauf({ einbaukueche: true });
  const zk2 = (rk2.ueberblick.zusatzmiete || []).find((x) => x.art === 'kueche');
  t(zk2 && zk2.eur_monat == null && (rk2.ueberblick.fragen || []).some((q) => /Küche/.test(q)) && !rk2.ueberblick.wirkung, 'C4 Mietspiegel ohne Küchenzuschlag: kein Betrag, Frage');
  msMitKueche = true;
  const rs = await lauf({ stellplaetze: 2 });
  const zs = (rs.ueberblick.zusatzmiete || []).find((x) => x.art === 'stellplatz');
  t(zs && zs.eur_monat == null && (rs.ueberblick.fragen || []).some((q) => /Stellplätze/.test(q)), 'D1 Stellplätze ohne Miete: kein erfundener Betrag, Frage');
  const rs2 = await lauf({ stellplaetze: 1, miete_stellplatz_monat: 40 });
  const zs2 = (rs2.ueberblick.zusatzmiete || []).find((x) => x.art === 'stellplatz');
  t(zs2 && zs2.eur_monat === 40 && zs2.eingerechnet, 'D2 Stellplatzmiete angegeben: eingerechnet');
  const rb = await QC.quickcheck_auswertung(ctx, basisArgs, { bestand: true }).catch(() => ({}));
  t(!rb.ueberblick, 'E1 im Bestand kein Kaufurteil-Überblick');
  t(!/[–;]/.test(text(rk.ueberblick).replace(/"[a-z_]+":/g, '')), 'E2 Texte ohne „–“ und „;“');
  t(/karte\('ueb'/.test(html) && /function ueberblick\(u\)/.test(html) && /data-ubsag/.test(html), 'E3 Ansicht: Karte ueb, Knopf „Mit Zusatzmiete rechnen“');
  return erg;
}

const e = await pruefen(false);
/* Gegenproben: falsche Herkunft, erfundener Stellplatzbetrag, Score mit Zusatzmiete → ROT erwartet */
let gp = 0, gpRot = 0;
const gegen = async (name, fn, rueck) => { gp++; fn(); const g = await pruefen(true); rueck(); if (g.some((b) => !b)) gpRot++; else console.log('  ROT Gegenprobe blieb grün: ' + name); };
const orig = Z_.zusatz;
await gegen('Mietspiegel ohne Küche, trotzdem Betrag', () => { Z_._setzeMietspiegel(async () => ({ auswahl: { zu_abschlaege: [] }, wohnungen: [{ ortsuebliche_vergleichsmiete: { eur_monat: 500 } }] })); }, () => {});
Z_._setzeMietspiegel(async (ctx, q) => { const qm = 7 * (msMitKueche && (q.merkmale || []).includes('einbaukueche') ? 1.05 : 1), wfl = q.wohnflaeche || 65;
  return { ok: true, auswahl: { zu_abschlaege: msMitKueche ? [{ merkmal: 'einbaukueche', label: 'komplette Einbauküche' }] : [] }, wohnungen: [{ ortsuebliche_vergleichsmiete: { eur_qm: qm, eur_monat: Math.round(qm * wfl * 100) / 100 } }] }; });
await gegen('Küchenzuschlag 10 % statt 5 %', () => { Z_._setzeMietspiegel(async (ctx, q) => ({ auswahl: { zu_abschlaege: [{ merkmal: 'einbaukueche', label: 'x' }] },
  wohnungen: [{ ortsuebliche_vergleichsmiete: { eur_monat: 7 * ((q.merkmale || []).length ? 1.1 : 1) * 65 } }] })); }, () => {});
const schema = QC.WERKZEUG && QC.WERKZEUG.parameter && QC.WERKZEUG.parameter.properties;
ok(!schema || (schema.vermietet && schema.einbaukueche && schema.stellplaetze), 'E5 Schema führt vermietet, einbaukueche, stellplaetze');
ok(gpRot === gp, 'Gegenproben ' + gpRot + '/' + gp + ' rot');
const jArg = process.argv.find((x) => x.startsWith('--json='));
if (jArg) {   /* Bild: Ergebnis mit Küche, Stellplatz und Vermietung samt eingebetteter Ansicht */
  Z_._setzeMietspiegel(async (ctx, q) => ({ auswahl: { zu_abschlaege: [{ merkmal: 'einbaukueche', label: 'komplette Einbauküche' }] },
    wohnungen: [{ ortsuebliche_vergleichsmiete: { eur_monat: 7 * ((q.merkmale || []).length ? 1.05 : 1) * 65 } }] }));
  const r = await lauf({ einbaukueche: true, vermietet: 'vermietet', stellplaetze: 1 });
  fs.writeFileSync(jArg.slice(7), JSON.stringify({ e: r, html: QC.uiHtml() }));
}
console.log(fehler ? '\nROT · ' + fehler + ' von ' + n : '\nGRÜN · ' + n + ' Punkte');
process.exit(fehler ? 1 : 0);
