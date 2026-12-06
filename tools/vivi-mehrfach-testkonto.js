'use strict';
/**
 * tools/vivi-mehrfach-testkonto.js · v6330 — NUR STAGING, laeuft IM Backend-Container:
 *   docker cp tools/vivi-mehrfach-testkonto.js dealpilot-backend:/app/vivi-mehrfach-testkonto.js
 *   docker exec dealpilot-backend node /app/vivi-mehrfach-testkonto.js            (anlegen, idempotent)
 *   docker exec dealpilot-backend node /app/vivi-mehrfach-testkonto.js --abraeumen
 *
 * Eigenes Testkonto, um die Objektliste unter Einstellungen › ViVi zu messen (v6330, Mehrfachauswahl), ohne
 * Marcels Konto zu oeffnen (das Staging-Konto info@ ist mit seinem echten ViVi verbunden):
 *   vivi-mehrfach@vivi-mehrfach.dealpilot.test   Plan pro (manuell, 1 Tag)
 *   ein ERFUNDENER Token (kein ViVi-Konto). Er erreicht ViVi nie mit Erfolg; im Browser werden Probe, Vorschau
 *   und Anlegen ohnehin nachgestellt (Request-Abfang im eigenen Headless-Chrome).
 *   fuenf erfundene gewonnene Objekte (Musterstrasse 1 bis 5, 12345 Musterstadt) in fuenf Zustaenden:
 *     1 nicht verknuepft · 2 nicht verknuepft · 3 verknuepft (fertig) · 4 unterbrochen · 5 in ViVi geloescht
 * Kein Passwort: Ausgabe ist ein Kurz-Token (2 h) in /tmp/vivi-mehrfach-token.txt, nie auf der Konsole.
 */
const fs = require('fs');
const crypto = require('crypto');
const { query } = require('./src/db/pool');
const userService = require('./src/services/userService');
const planService = require('./src/services/planService');
const objectService = require('./src/services/objectService');
const creds = require('./src/services/providerCredentialsService');
const jwt = require('./src/utils/jwt');

if (!/staging/i.test(process.env.APP_URL || process.env.FRONTEND_URL || '')) {
  console.error('ABBRUCH: nur auf Staging (APP_URL enthaelt kein „staging“).'); process.exit(2);
}
const EMAIL = 'vivi-mehrfach@vivi-mehrfach.dealpilot.test';
const ZUSTAND = [null, null, 'fertig', 'abgebrochen', 'geloescht'];
(async () => {
  let u = (await query('SELECT id FROM users WHERE email = $1', [EMAIL])).rows[0];
  if (process.argv.includes('--abraeumen')) {
    if (!u) { console.log('kein Konto'); process.exit(0); }
    await query('DELETE FROM vivi_verknuepfung WHERE user_id = $1', [u.id]);
    await query('DELETE FROM objects WHERE user_id = $1', [u.id]);
    try { await creds.remove(u.id, 'vivi'); } catch (e) { /* schon weg */ }
    await query('DELETE FROM users WHERE id = $1', [u.id]);
    console.log('abgeraeumt'); process.exit(0);
  }
  if (!u) u = await userService.createUser({ email: EMAIL, plainPassword: crypto.randomBytes(12).toString('base64url'), name: 'ViVi-Mehrfach (Test)', newsletter: false });
  await query('UPDATE users SET email_verified_at = COALESCE(email_verified_at, now()) WHERE id = $1', [u.id]);
  await planService.setUserPlanManual(u.id, 'pro', 'monthly', 1);
  await creds.setCredential(u.id, 'vivi', 'erfunden-' + crypto.randomBytes(12).toString('hex'));
  const ids = [];
  for (let i = 1; i <= 5; i++) {
    let o = (await query("SELECT id FROM objects WHERE user_id = $1 AND data->>'str' = 'Musterstrasse' AND data->>'hnr' = $2", [u.id, String(i)])).rows[0];
    if (!o) o = await objectService.create(u.id, { data: {
      str: 'Musterstrasse', hnr: String(i), plz: '12345', ort: 'Musterstadt', objart: 'ETW', wfl: String(60 + i * 10), baujahr: '1995',
      kp: String(200000 + i * 10000), kaufdat: '2025-03-01', nkm: '700', _deal_won: true, kuerzel: 'MS' + i
    }, aiAnalysis: null, photos: [] });
    ids.push(o.id);
    await query('DELETE FROM vivi_verknuepfung WHERE object_id = $1', [o.id]);
    const z = ZUSTAND[i - 1];
    if (z) await query(`INSERT INTO vivi_verknuepfung (object_id, user_id, vivi_objekt_id, herkunft, anlage_status, letzter_abruf, letzter_fehler)
      VALUES ($1, $2, $3, 'angelegt', $4, now(), $5)`, [o.id, u.id, z === 'fertig' ? 'erfunden-' + i : null, z, z === 'geloescht' ? 'Dieses Objekt gibt es in ViVi nicht mehr.' : null]);
  }
  fs.writeFileSync('/tmp/vivi-mehrfach-token.txt', jwt.signKurz({ userId: u.id, email: EMAIL }, '2h'));
  fs.writeFileSync('/tmp/vivi-mehrfach-objekte.json', JSON.stringify(ids));
  console.log('Konto angelegt, ' + ids.length + ' Objekte');
  process.exit(0);
})().catch((e) => { console.error(e.message); process.exit(1); });
