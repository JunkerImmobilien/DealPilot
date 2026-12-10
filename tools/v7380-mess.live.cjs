'use strict';
/* tools/v7380-mess.live.cjs · v7380 — NUR STAGING, läuft IM Backend-Container (docker exec -i -w /app dealpilot-backend node - auf|ab).
   Nachweis v7380 (Wiederholung v7370): Testkonto @v7380-pruefer.dealpilot.test (is_test_user, kein Login), Kopie der Lindenallee
   (Staging 2026-1198) und ein frisch übernommener Quick-Check (MFH Herford, erfunden, 420 m², 2.400 €). Je Objekt: Mietleiter
   (mieterhoehung.rechnen, Satz bei Neuvermietung), zielbild_festlegen (Rückfrage, dann Ja über naechster_aufruf).
   Ausgabe JSON in einer Zeile „ERGEBNIS …“, das Kurz-Token geht nur in /tmp/v7380-tok.json im Container.
   „ab“ löscht das Testkonto (userService.deleteUser). Schreibt nie in fremde Konten, nie auf Produktion. */
const fs = require('fs');
const { query } = require('./src/db/pool');
const jwt = require('./src/utils/jwt');
const MODUS = process.argv[2] || 'auf';
const EMAIL = 'mess@v7380-pruefer.dealpilot.test';
if (!/staging/i.test(String(process.env.APP_URL || '') + ' ' + String(process.env.FRONTEND_URL || ''))) { console.log('ABBRUCH nur Staging'); process.exit(2); }

(async () => {
  let u = (await query('SELECT id, email, name FROM users WHERE email = $1', [EMAIL])).rows[0];
  if (MODUS === 'ab') {
    if (u) await require('./src/services/userService').deleteUser(u.id);
    const rest = (await query('SELECT count(*)::int AS n FROM users WHERE email = $1', [EMAIL])).rows[0].n;
    console.log('ABGERAEUMT ' + (u ? 'ja' : 'war nicht da') + ', Konten übrig ' + rest);
    process.exit(0);
  }
  if (!u) u = (await query("INSERT INTO users (email, password_hash, name, is_test_user, email_verified_at) VALUES ($1, 'pruefer-kein-login', 'v7380 Pruefer', true, now()) RETURNING id, email, name", [EMAIL])).rows[0];
  await require('./src/services/planService').setUserPlanManual(u.id, 'pro', 'yearly', 2);
  await query('DELETE FROM objects WHERE user_id = $1', [u.id]);   /* nur das Testkonto, je Lauf frisch */
  const W = require('./src/services/mcpWerkzeuge');
  const zug = { user_id: u.id, zugang_id: 0, kanal: 'mcp', zustand: {} };
  const BASIS = 'https://app.staging.dealpilot.immo';
  const ruf = async (n, a) => { const r = await W.aufrufen(zug, n, a, BASIS); return r && r.ergebnis; };
  const ja = async (n, a) => { const e1 = await ruf(n, a); const na = e1 && e1.naechster_aufruf; if (!na) return { e1 }; return { e1, e2: await ruf(na.name || n, na.arguments) }; };
  const out = { user: u.id };

  /* Lindenallee-Kopie */
  const L = (await query("SELECT data FROM objects WHERE seq_no = '2026-1198' AND data::jsonb->>'str' ILIKE 'Lindenallee%' LIMIT 1")).rows[0];
  if (!L) { console.log('ABBRUCH Lindenallee 2026-1198 nicht gefunden'); process.exit(3); }
  const d = typeof L.data === 'string' ? JSON.parse(L.data) : L.data;
  const objS = require('./src/services/objectService');
  const lo = await objS.create(u.id, { data: d, aiAnalysis: null, photos: [] });
  const mh = await require('./src/services/mcp/mieterhoehung').rechnen({ userId: u.id }, lo.id);
  out.linde = { id: lo.id, ds2_marktmiete: d.ds2_marktmiete, leiter: (mh.zeilen || []).map((z) => ({ nr: z.nr, status: z.status, wfl: z.wfl_m2, ist: z.ist_monat, ziel_qm: z.ziel && z.ziel.qm, ziel_herkunft: z.ziel && z.ziel.herkunft, zul: z.zulaessig && z.zulaessig.monat })) };
  const zl = await ja('zielbild_festlegen', { id: lo.id });
  out.linde.festlegen = zl.e2 ? { ok: zl.e2.ok, summe: zl.e2.summe, hinweis: zl.e2.ok ? undefined : zl.e2.hinweis } : { frage: zl.e1 && (zl.e1.hinweis || zl.e1.bestaetigungsfrage) };
  const vs = zl.e1 && zl.e1.vorschau && (zl.e1.vorschau.wohnungen ? zl.e1.vorschau : (zl.e1.vorschau.ergebnis && zl.e1.vorschau.ergebnis.vorschau) || zl.e1.vorschau);
  out.linde.e1_keys = zl.e1 ? Object.keys(zl.e1).join(',') + ' / ' + (zl.e1.vorschau ? Object.keys(zl.e1.vorschau).join(',') : '') : null;
  out.linde.vorschau = vs && vs.wohnungen ? vs.wohnungen.map((w) => ({ nr: w.nr, ist: w.ist_monat, soll: w.neu.soll_monat, soll_zeitpunkt: w.neu.soll_zeitpunkt || null, ziel_qm: w.neu.ziel_qm, ziel: w.neu.ziel_monat, her_ziel: w.herkunft && w.herkunft.ziel })) : null;
  out.linde.sanierung = vs && vs.sanierung ? vs.sanierung : null;
  /* v7380 · Befund Videodreh: objekt_zielbild nach dem Festlegen (Soll und Zielbild aus den Feldern, zulässig nie unter Ist) */
  const oz = await ruf('objekt_zielbild', { id: lo.id });
  out.linde.objekt_zielbild = oz ? { miete: oz.miete, festgelegt_summe: oz.festgelegt && oz.festgelegt.summe, sanierung: oz.sanierung || null,
    wohnungen: oz.festgelegt ? oz.festgelegt.wohnungen.map((w) => ({ nr: w.nr, ist: w.ist_monat, soll: w.soll_monat, ziel: w.ziel_monat })) : null } : null;
  const mh2 = await require('./src/services/mcp/mieterhoehung').rechnen({ userId: u.id }, lo.id);
  out.linde.leiter_nach = (mh2.zeilen || []).map((z) => ({ nr: z.nr, ist: z.ist_monat, zul: z.zulaessig && z.zulaessig.monat, zeitpunkt: z.zulaessig && z.zulaessig.zeitpunkt ? z.zulaessig.zeitpunkt.text : null, ziel: z.ziel && z.ziel.monat, neu: z.ziel && z.ziel.neu_monat }));

  /* frisch übernommener Quick-Check (erfunden) */
  const qa = { kaufpreis: 520000, nettokaltmiete_monat: 2400, wohnflaeche: 420, plz: '32052', ort: 'Herford', objektart: 'MFH', baujahr: 1972 };
  const qe = await ruf('quickcheck_auswertung', qa);
  const ua = Object.assign({}, (qe && qe.uebernehmen_argumente) || qa);
  Object.keys(ua).forEach((k) => { if (['einheiten', 'zustand'].includes(k)) delete ua[k]; });
  const qu = await ja('quickcheck_uebernehmen', ua);
  const qid = qu.e2 && (qu.e2.id || (qu.e2.objekt && qu.e2.objekt.id));
  out.qc = { id: qid || null, uebernommen: !!qid, hinweis: qid ? undefined : JSON.stringify(qu.e2 || qu.e1).slice(0, 400) };
  if (qid) {
    const zq = await ja('zielbild_festlegen', { id: qid });
    out.qc.festlegen = zq.e2 ? { ok: zq.e2.ok, summe: zq.e2.summe, hinweis: zq.e2.ok ? undefined : zq.e2.hinweis } : { frage: zq.e1 && (zq.e1.hinweis || zq.e1.bestaetigungsfrage) };
  }
  fs.writeFileSync('/tmp/v7380-tok.json', JSON.stringify({ id: u.id, email: u.email, name: u.name, role: 'user', t: jwt.signKurz({ userId: u.id, email: u.email, name: u.name }, '30m') }));
  console.log('ERGEBNIS ' + JSON.stringify(out));
  process.exit(0);
})().catch((e) => { console.log('FEHLER ' + (e && e.stack || e)); process.exit(1); });
