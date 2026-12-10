'use strict';
/**
 * tools/landing-beispiel-konto.js · landing-beispiele-1 (09.12.2026) — NUR STAGING, laeuft IM Backend-Container:
 *   docker cp tools/landing-beispiel-konto.js dealpilot-backend:/app/landing-beispiel-konto.js
 *   docker exec -e AEND='{"kp":"495000"}' dealpilot-backend node /app/landing-beispiel-konto.js
 *
 * Marcel 09.12.2026: auf der Landing den Westerfeldstr.-146-Bericht als Beispiel zeigen, „verändere ein paar Werte,
 * aber so, dass das Haus gut ist“, dazu ein Investment-PDF mit denselben Werten.
 *
 * Legt (idempotent) ein eigenes Konto an und KOPIERT das Demo-Objekt Westerfeldstr. 146 des Demo-Kontos dorthin,
 * als ANKAUF (nicht gewonnen), ohne Pilot-Analyse, ohne alte Berichtsverweise, mit den Fotos. Das Quellkonto und
 * das Quellobjekt werden nur GELESEN. Die veraenderten Werte kommen als JSON in AEND (Feld -> neuer Wert) und werden
 * bei jedem Lauf auf die Kopie gesetzt (Kopie wird aus der Quelle neu aufgebaut, also kein Aufaddieren).
 * Ausgabe: Konto-ID, Objekt-ID; Kurz-Token (2 h) nach /tmp/landing-beispiel-token.json im Container.
 * Gibt nie ein Passwort aus. Konto ohne Absender-Angaben, damit im PDF kein Name und keine Anschrift steht.
 */
const fs = require('fs');
const crypto = require('crypto');
const { query } = require('./src/db/pool');
const userService = require('./src/services/userService');
const planService = require('./src/services/planService');
const objectService = require('./src/services/objectService');
const objektFotos = require('./src/services/objektFotos');
const jwt = require('./src/utils/jwt');

if (!/staging/i.test(process.env.APP_URL || process.env.FRONTEND_URL || '')) {
  console.error('ABBRUCH: nur auf Staging (APP_URL enthaelt kein „staging“).'); process.exit(2);
}
const QUELL_OBJEKT = '2dc33474-9900-477e-b2d2-17618778d7a8';   /* Demo-Konto, Westerfeldstr. 146, 2026-1161 */
const EMAIL = 'beispiel@landing-beispiel.dealpilot.test';
const NAME = 'Beispielkonto Landing';
/* Bestand, Pilot-Analyse, alte Berichts- und Partnerverweise fallen weg: die Kopie ist ein Ankauf mit frischer Rechnung */
const WEG = /^(_deal_won.*|_deal_lost.*|_ankauf|_ankauf_ruhend|_jahre|_jahresstaende|_ai|_ai_.*|_thumb|_mb_state|_marktdaten|_dealpilot_score|_dp_herkunft|_ueberf_link|ueberf_.*|verkehrswert_ueberf|paket_.*|kunden_.*|_freigabe.*|partner_.*|_dok_eingang)$/;

/* landing-beispiele-3 (10.12.2026) · Marcel: „echter Beispielbericht, anonymisiert“. NUR_SETZEN=1 baut die Kopie NICHT neu auf
 * (sonst fielen _marktdaten/_mb_state und damit der Verweis auf den Stufe-3-Bericht weg), sondern setzt auf dem vorhandenen
 * Objekt nur:
 *   AEND   Felder wie oben (z. B. {"str":"Westerallee","_name":"Westerallee 146 Bielefeld"}). Aendert sich str, zieht der
 *          Lage-Cache (ai_lage_cache.str/address) mit, sonst fiele die gespeicherte Web-Recherche aus der Lage weg.
 *   FOTOS  Ordner im Container mit JPEG-Dateien, sortiert nach Namen, erstes Bild = Titelbild. Ersetzt alle Fotos.
 * Die Rechnung haengt nicht am Strassennamen: der Marktbericht rechnet aus den Koordinaten des Berichts. */
async function nurSetzen(aend) {
  const u = (await query('SELECT id FROM users WHERE email = $1', [EMAIL])).rows[0];
  const o = u && (await query(`SELECT id, data FROM objects WHERE user_id = $1 AND data->>'kuerzel' = 'BEISPIEL' ORDER BY created_at LIMIT 1`, [u.id])).rows[0];
  if (!o) { console.error('Beispielobjekt fehlt'); process.exit(1); }
  const d = o.data || {};
  const altStr = d.str;
  Object.keys(aend).forEach((k) => { d[k] = aend[k]; });
  if (aend.str && d.ai_lage_cache && typeof d.ai_lage_cache === 'object') {
    d.ai_lage_cache.str = aend.str;
    if (typeof d.ai_lage_cache.address === 'string' && altStr) d.ai_lage_cache.address = d.ai_lage_cache.address.split(altStr).join(aend.str);
  }
  await query('UPDATE objects SET data = $2, updated_at = now() WHERE id = $1', [o.id, JSON.stringify(d)]);
  /* Objektnummer: Spalte seq_no und data._obj_seq gehoeren zusammen (objectService), eindeutig je Konto.
     Das Beispielkonto hat nur dieses Objekt (10.12.2026: 2026-0001 statt der Nummer des Demo-Objekts). */
  if (aend._obj_seq) await query('UPDATE objects SET seq_no = $2 WHERE id = $1', [o.id, String(aend._obj_seq)]);
  if (process.env.FOTOS) {
    const dir = process.env.FOTOS;
    const liste = fs.readdirSync(dir).filter((f) => /\.jpe?g$/i.test(f)).sort()
      .map((f) => 'data:image/jpeg;base64,' + fs.readFileSync(dir + '/' + f).toString('base64'));
    if (!liste.length) { console.error('keine JPEG-Dateien in ' + dir); process.exit(1); }
    const neu = await objektFotos.zumSpeichern(u.id, o.id, liste, d);
    await query('UPDATE objects SET photos = $2, updated_at = now() WHERE id = $1', [o.id, JSON.stringify(neu)]);
    await objektFotos.aufraeumen(u.id, o.id).catch(() => {});
    console.log('Fotos gesetzt: ' + liste.length);
  }
  fs.writeFileSync('/tmp/landing-beispiel-token.json', JSON.stringify({ id: u.id, email: EMAIL, name: NAME, role: 'user',
    objekt: o.id, t: jwt.signKurz({ userId: u.id, email: EMAIL, name: NAME }, '2h') }));
  console.log('GESETZT OBJEKT ' + o.id + ' ' + JSON.stringify(aend));
  process.exit(0);
}

(async () => {
  let aend = {};
  try { aend = JSON.parse(process.env.AEND || '{}'); } catch (e) { console.error('AEND ist kein JSON'); process.exit(2); }
  if (process.env.NUR_SETZEN === '1') return nurSetzen(aend);

  let u = (await query('SELECT id FROM users WHERE email = $1', [EMAIL])).rows[0];
  if (!u) {
    u = await userService.createUser({ email: EMAIL, plainPassword: crypto.randomBytes(18).toString('base64url'), name: NAME, newsletter: false });
    console.log('Konto angelegt');
  }
  await query('UPDATE users SET email_verified_at = COALESCE(email_verified_at, now()) WHERE id = $1', [u.id]);
  await planService.setUserPlanManual(u.id, 'pro', 'yearly', 365);

  const src = (await query('SELECT user_id, data, photos FROM objects WHERE id = $1', [QUELL_OBJEKT])).rows[0];
  if (!src) { console.error('Quellobjekt fehlt'); process.exit(1); }
  const s = src.data || {};
  const d = {};
  Object.keys(s).forEach((k) => { if (!WEG.test(k)) d[k] = s[k]; });
  d.hnr = '146';
  d.kuerzel = 'BEISPIEL';
  d._name = 'Westerfeldstr. 146 Bielefeld';
  Object.keys(aend).forEach((k) => { d[k] = aend[k]; });

  /* Vorgaben des Demo-Kontos (Steuerzeitraeume, Score-/Lage-/BWK-Profil), damit die Rechnung dieselbe Grundlage hat */
  const tp = (await query('SELECT count(*)::int AS n FROM tax_periods WHERE user_id = $1', [u.id])).rows[0].n;
  if (!tp) {
    await query(`INSERT INTO tax_periods (user_id, valid_from, valid_to, zve, reason, note, splitting, kirchensteuer)
                 SELECT $1, valid_from, valid_to, zve, reason, note, splitting, kirchensteuer FROM tax_periods WHERE user_id = $2`, [u.id, src.user_id]);
  }
  for (const k of ['bwk_profil', 'browser_vorgaben', 'lage_profil']) {
    await query(`INSERT INTO user_settings (user_id, schluessel, wert) SELECT $1, schluessel, wert FROM user_settings WHERE user_id = $2 AND schluessel = $3
                 ON CONFLICT (user_id, schluessel) DO UPDATE SET wert = EXCLUDED.wert, updated_at = now()`, [u.id, src.user_id, k]);
  }

  let o = (await query(`SELECT id FROM objects WHERE user_id = $1 AND data->>'kuerzel' = 'BEISPIEL' ORDER BY created_at LIMIT 1`, [u.id])).rows[0];
  if (!o) {
    const fotos = await objektFotos.zumLesen(src.user_id, src.photos || []);
    o = await objectService.create(u.id, { data: d, aiAnalysis: null, photos: fotos || [] });
    console.log('Objekt angelegt');
  } else {
    await query('UPDATE objects SET data = $2, ai_analysis = NULL, updated_at = now() WHERE id = $1', [o.id, JSON.stringify(d)]);
    console.log('Objekt neu aufgebaut');
  }
  fs.writeFileSync('/tmp/landing-beispiel-token.json', JSON.stringify({ id: u.id, email: EMAIL, name: NAME, role: 'user',
    objekt: o.id, t: jwt.signKurz({ userId: u.id, email: EMAIL, name: NAME }, '2h') }));
  console.log('KONTO ' + u.id + ' OBJEKT ' + o.id + ' AEND ' + JSON.stringify(aend));
  process.exit(0);
})().catch((e) => { console.error('FEHLER', e.message); process.exit(1); });
