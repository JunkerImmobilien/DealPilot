'use strict';
/* einheit5-bog.cjs (10.12.2026) · Werbefilm v3b, NUR STAGING, nur Testkonten (*.dealpilot.test), läuft IM Backend-Container.
   Marcel 10.12.2026 („ja“): leere Wohnung 5 des Testhauses Lindenallee 14 als besonderes objektspezifisches Grundstücksmerkmal
   (Leerstandsabzug wählen, 6 Monate bis zur Vermietung, 10.000 € Herrichtung). Der Connector hat für Einheitenfelder kein
   Schreibwerkzeug, deshalb derselbe Weg wie PUT /objects/:id (objectService.update, mit Version, Fotos und Analyse unverändert).
   Gibt den alten Stand von data vollständig aus (Sicherung). */
if (!/staging/i.test(process.env.APP_URL || process.env.FRONTEND_URL || '')) { console.error('ABBRUCH: nur Staging'); process.exit(2); }
const P = require('./src/db/pool');
const OS = require('./src/services/objectService');
(async () => {
  const email = process.env.KONTO, id = process.env.OBJEKT;
  if (!/\.dealpilot\.test$/.test(email || '')) throw new Error('nur Testkonten');
  const u = (await P.query('SELECT id FROM users WHERE email = $1', [email])).rows[0];
  const o = (await P.query('SELECT user_id, data, ai_analysis, photos, version FROM objects WHERE id = $1', [id])).rows[0];
  if (!u || !o || o.user_id !== u.id) throw new Error('Objekt gehört nicht zum Testkonto');
  const vorher = JSON.parse(JSON.stringify(o.data));
  const e = o.data._mfh.einheiten.find((x) => String(x.nr) === '5');
  if (!e || e.status !== 'leer') throw new Error('Wohnung 5 nicht leer');
  e.leer_abzug = true; e.leer_monate = '6'; e.herrichtung_eur = '10000';
  const r = await OS.update(u.id, id, { data: o.data, aiAnalysis: o.ai_analysis, photos: o.photos || [], expectedVersion: o.version });
  process.stdout.write(JSON.stringify({ ok: true, version: r && r.version, einheit5: e, vorher }));
  process.exit(0);
})().catch((x) => { console.error(String(x && x.stack || x)); process.exit(1); });
