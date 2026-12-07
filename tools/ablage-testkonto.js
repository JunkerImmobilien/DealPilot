'use strict';
/**
 * tools/ablage-testkonto.js · v6470/v6490 — NUR STAGING, läuft IM Backend-Container:
 *   docker cp tools/ablage-testkonto.js dealpilot-backend:/app/ablage-testkonto.js
 *   docker exec dealpilot-backend node /app/ablage-testkonto.js            anlegen (idempotent, Dateien neu)
 *   docker exec dealpilot-backend node /app/ablage-testkonto.js --loeschen Konto samt Objekten und Dateien weg
 *
 * Marcel 07.12.2026: „Ablage mit Ordnern … Ordnerstruktur, wo auch die Objekte angelegt sind, mit Unterordnern.“
 * Legt ein eigenes Testkonto an (nie ein Kundenkonto): ablage-test@ablage.dealpilot.test, Plan Starter (30 Tage),
 * fünf Objekte mit erfundenen Anschriften (drei im Bestand, eins im Ankauf, eins verloren, v6490 drei mit Vorschaubild) und erfundene PDFs in den Ordnern,
 * dazu zwei Dateien ohne Objekt. Ein Kurz-Token (2 h) für den eigenen Headless-Chrome liegt danach in
 * /tmp/ablage-token.json im Container (nicht im Repo, nicht in der Ausgabe). Gibt nie ein Passwort aus.
 */
const fs = require('fs');
const crypto = require('crypto');
const { query } = require('./src/db/pool');
const userService = require('./src/services/userService');
const planService = require('./src/services/planService');
const objectService = require('./src/services/objectService');
const ablage = require('./src/services/dateiAblage');
const jwt = require('./src/utils/jwt');

if (!/staging/i.test(process.env.APP_URL || process.env.FRONTEND_URL || '')) {
  console.error('ABBRUCH: nur auf Staging (APP_URL enthält kein „staging“).'); process.exit(2);
}
const EMAIL = 'ablage-test@ablage.dealpilot.test';

const OBJEKTE = [
  { str: 'Musterallee', hnr: '12', plz: '11111', ort: 'Musterstadt', won: true, dateien: [
    ['Mietverträge', 'Mietvertrag Whg 1 (Test).pdf', 2024], ['Mietverträge', 'Mietvertrag Whg 2 (Test).pdf', 2025],
    ['Belege', 'Handwerkerrechnung Dach (Test).pdf', 2025], ['Belege', 'Rechnung Heizung (Test).pdf', 2026],
    ['Finanzierung', 'Darlehensvertrag (Test).pdf', 2023], ['Steuer', 'Grundsteuerbescheid (Test).pdf', 2026],
    ['Mietverträge/Whg 3', 'Nachtrag Whg 3 (Test).pdf', 2026] ] },
  { str: 'Lindenweg', hnr: '5', plz: '22222', ort: 'Probedorf', won: true, dateien: [
    ['Mietverträge', 'Mietvertrag EG (Test).pdf', 2025], ['Protokolle', 'Protokoll Eigentümerversammlung (Test).pdf', 2026],
    ['Energieausweis', 'Energieausweis (Test).pdf', 2022] ] },
  { str: 'Beispielstraße', hnr: '3', plz: '33333', ort: 'Beispielhausen', won: false, dateien: [
    ['Exposé', 'Exposé Makler (Test).pdf', 2026], ['Kauf & Objekt', 'Grundbuchauszug (Test).pdf', 2026] ] },
  /* v6490 · Reihenfolge Bestand vor Ankauf vor Verloren: ein Bestandsobjekt mit höherer Nummer und ein verlorenes */
  { str: 'Ahornring', hnr: '7', plz: '44444', ort: 'Testheim', won: true, bild: '#7E9C8A', dateien: [
    ['Belege', 'Rechnung Fenster (Test).pdf', 2026] ] },
  { str: 'Kastanienweg', hnr: '9', plz: '55555', ort: 'Probeort', won: false, lost: true, dateien: [
    ['Exposé', 'Exposé alt (Test).pdf', 2025] ] }
];
OBJEKTE[0].bild = '#B48A5A'; OBJEKTE[1].bild = '#6F8FB0';
/* v6490 · erfundenes Vorschaubild (SVG, kein Foto) für das Objekt-Symbol im Explorer */
function bild(farbe) {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="110"><rect width="160" height="110" fill="#DCE6EE"/><rect y="80" width="160" height="30" fill="#9DB08A"/>'
    + '<rect x="45" y="45" width="70" height="45" fill="' + farbe + '"/><path d="M38 48 80 18l42 30z" fill="#5A4636"/><rect x="72" y="65" width="16" height="25" fill="#3B2F25"/>'
    + '<rect x="52" y="55" width="12" height="10" fill="#F4F1E8"/><rect x="96" y="55" width="12" height="10" fill="#F4F1E8"/></svg>';
  return 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');
}
const OHNE = [['Eingang', 'Unsortiert Scan (Test).pdf', 2026], ['Sonstiges', 'Versicherung allgemein (Test).pdf', 2025]];

function pdf(text) {
  const s = '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n'
    + '3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj\n'
    + '4 0 obj<</Length ' + (40 + text.length) + '>>stream\nBT /F1 18 Tf 60 760 Td (' + text.replace(/[()\\]/g, '') + ') Tj ET\nendstream endobj\n'
    + '5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n';
  return Buffer.from(s, 'latin1');
}

async function loeschen() {
  const u = (await query('SELECT id FROM users WHERE email = $1', [EMAIL])).rows[0];
  if (!u) { console.log('kein Testkonto da'); return; }
  const d = (await query('SELECT id FROM dateien WHERE user_id = $1 AND deleted_at IS NULL', [u.id])).rows;
  for (const r of d) await ablage.loeschen(u.id, r.id);
  await query('DELETE FROM dateien WHERE user_id = $1', [u.id]);
  await query('DELETE FROM objects WHERE user_id = $1', [u.id]);
  await query('DELETE FROM users WHERE id = $1', [u.id]);
  console.log('Testkonto gelöscht (' + d.length + ' Dateien)');
}

(async () => {
  if (process.argv.includes('--loeschen')) { await loeschen(); process.exit(0); }
  let u = (await query('SELECT id FROM users WHERE email = $1', [EMAIL])).rows[0];
  if (!u) {
    u = await userService.createUser({ email: EMAIL, plainPassword: crypto.randomBytes(18).toString('base64url'), name: 'Ablage Test', newsletter: false });
    console.log('Konto angelegt');
  }
  await query('UPDATE users SET email_verified_at = COALESCE(email_verified_at, now()) WHERE id = $1', [u.id]);
  await planService.setUserPlanManual(u.id, 'starter', 'monthly', 30);
  /* Dateien neu: alte weg, damit der Stand bei jedem Lauf gleich ist */
  for (const r of (await query('SELECT id FROM dateien WHERE user_id = $1 AND deleted_at IS NULL', [u.id])).rows) await ablage.loeschen(u.id, r.id);
  let n = 0;
  for (const o of OBJEKTE) {
    let da = (await query("SELECT id FROM objects WHERE user_id = $1 AND data->>'str' = $2 AND data->>'hnr' = $3", [u.id, o.str, o.hnr])).rows[0];
    const data = { str: o.str, hnr: o.hnr, plz: o.plz, ort: o.ort, objart: 'MFH', kp: '300000', wfl: '220', nkm: '1500', _deal_won: o.won, _deal_lost: !!o.lost };
    if (o.bild) data._thumb = bild(o.bild);
    if (!da) da = await objectService.create(u.id, { data, photos: [] });
    for (const [ordner, name, jahr] of o.dateien) { await ablage.ablegen(u.id, { puffer: pdf(name + ' erfundener Inhalt ' + n), name, mime: 'application/pdf', objectId: da.id, ordner, quelle: 'upload', meta: { jahr } }); n++; }
  }
  for (const [ordner, name, jahr] of OHNE) { await ablage.ablegen(u.id, { puffer: pdf(name + ' erfundener Inhalt ' + n), name, mime: 'application/pdf', objectId: null, ordner, quelle: 'upload', meta: { jahr } }); n++; }
  const t = jwt.signKurz({ userId: u.id, email: EMAIL, name: 'Ablage Test' }, '2h');
  fs.writeFileSync('/tmp/ablage-token.json', JSON.stringify({ id: u.id, email: EMAIL, name: 'Ablage Test', t }));
  console.log('Testkonto bereit · ' + OBJEKTE.length + ' Objekte · ' + n + ' Dateien · Token in /tmp/ablage-token.json');
  process.exit(0);
})().catch((e) => { console.error(e.message); process.exit(1); });
