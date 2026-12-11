#!/usr/bin/env node
/* tools/homepage-evalion-pruefen.mjs · hp-evalion-1 (11.12.2026)
   Durchreiche Homepage -> Ersteinschaetzung (services/homepageEvalion.js) am echten Dienst, ohne Netz und ohne DB
   (Tabelle und Partner nachgebaut). Prueft die sechs Sperren, die Inhaltspruefung (400 ohne Weiterreichen),
   die unveraenderte Antwort des Partners und dass das Protokoll keine Personendaten enthaelt.
     node tools/homepage-evalion-pruefen.mjs           RC 0 = alles gruen
     node tools/homepage-evalion-pruefen.mjs --live    zusaetzlich gegen Staging: ohne Unterschrift 401, {} 400
                                                      (Unterschrift im Container mit dem dortigen Schluessel, kein Weiterreichen) */
import { createRequire } from 'module';
import { execFileSync } from 'child_process';
import crypto from 'crypto';
const require = createRequire(import.meta.url);
const D = require('../backend/src/services/homepageEvalion.js');

let gruen = 0, rot = 0;
const ok = (b, t) => { if (b) gruen++; else { rot++; console.log('ROT  ' + t); } };

const SECRET = 'x'.repeat(48), KEY = 'hp-test-1';
function setzeUmgebung(ips) {
  process.env.HOMEPAGE_EVALION_KEY_ID = KEY; process.env.HOMEPAGE_EVALION_SECRET = SECRET;
  if (ips) process.env.HOMEPAGE_EVALION_IPS = ips; else delete process.env.HOMEPAGE_EVALION_IPS;
}
function fakeDb() {
  const zeilen = [];
  return { zeilen, query: async (sql, p) => {
    if (/^SELECT COUNT/.test(sql)) return { rows: [{ n: zeilen.filter((z) => z.key_id === p[0]).length }] };
    if (/^INSERT/.test(sql)) { if (zeilen.some((z) => z.sig === p[1])) return { rows: [] }; zeilen.push({ id: zeilen.length + 1, key_id: p[0], sig: p[1], idem: p[2] }); return { rows: [{ id: zeilen.length }] }; }
    if (/^UPDATE/.test(sql)) { const z = zeilen.find((x) => x.id === p[0]); if (z) Object.assign(z, { status: p[1], nr: p[2] }); return { rows: [] }; }
    throw new Error('unbekannt ' + sql);
  } };
}
const JETZT = 1765440000;
function anfrage(objekt, o) {
  o = o || {};
  const roh = Buffer.from(typeof objekt === 'string' ? objekt : JSON.stringify(objekt), 'utf8');
  const ts = String(o.ts != null ? o.ts : JETZT);
  const sha = crypto.createHash('sha256').update(roh).digest('hex');
  const sig = crypto.createHmac('sha256', o.secret || SECRET).update(['POST', D.PFAD, ts, sha].join('\n')).digest('base64');
  const headers = { 'X-Evalion-Key-Id': o.key || KEY, 'X-Evalion-Timestamp': ts, 'X-Evalion-Content-SHA256': sha, 'X-Evalion-Signature': o.sig || sig };
  if (o.ohneKopf) delete headers['X-Evalion-Signature'];
  return { body: o.anderer ? Buffer.from(o.anderer, 'utf8') : roh, headers, originalUrl: D.PFAD, ip: o.ip || '203.0.113.7' };
}
let nr = 0;
const GUT = () => ({ idempotencyKey: 'jb-' + (++nr),
  requester: { title: 'company', companyName: 'Junker Solution', firstName: 'Max', lastName: 'Muster', email: 'max@example.invalid', phoneNumber: '0000000', address: { streetName: 'Musterweg', streetNumber: '1', postalCode: '00000', city: 'Musterstadt', country: 'DE' } },
  property: { type: 'apartment', streetName: 'Beispielstr.', streetNumber: '2', postalCode: '00000', city: 'Musterstadt', country: 'DE' },
  requestDetails: { constructionYear: 1970, modernizations: {}, renovation: {} } });
const ANTWORT = (d) => ({ status: 201, body: { status: 'success', data: { idempotencyKey: d.idempotencyKey, evalionRequestId: '00000000-0000-4000-8000-000000000001', evalionRequestNumber: 'RUL-1', duplicate: false, customerEmailWillBeSentByEvalion: true, result: { lowerBoundRUL: 30, upperBoundRUL: 35, annualDepreciation: 3.33 } } } });

const log = []; const alt = { log: console.log, warn: console.warn };
console.log = (...a) => log.push(a.join(' ')); console.warn = (...a) => log.push(a.join(' '));
const run = async (req, o) => D.bearbeiten(req, Object.assign({ jetztS: JETZT }, o));

try {
  /* 1 nicht eingerichtet */
  delete process.env.HOMEPAGE_EVALION_KEY_ID; delete process.env.HOMEPAGE_EVALION_SECRET;
  let r = await run(anfrage(GUT()), { db: fakeDb(), weiter: ANTWORT });
  ok(r.status === 503 && r.body.code === 'processing_failed', 'ohne Schluessel 503');
  process.env.HOMEPAGE_EVALION_KEY_ID = KEY; process.env.HOMEPAGE_EVALION_SECRET = 'kurz';
  r = await run(anfrage(GUT()), { db: fakeDb(), weiter: ANTWORT });
  ok(r.status === 503, 'Secret unter 32 Zeichen gilt als nicht eingerichtet');

  setzeUmgebung();
  /* 2 gut: Antwort unveraendert */
  let db = fakeDb(), gerufen = 0;
  const weiter = async (d) => { gerufen++; return ANTWORT(d); };
  const g = GUT();
  r = await run(anfrage(g), { db, weiter });
  ok(r.status === 201 && JSON.stringify(r.body) === JSON.stringify(ANTWORT(g).body), 'gute Anfrage: 201 und Rumpf des Partners unveraendert');
  ok(r.body.data.customerEmailWillBeSentByEvalion === true, 'customerEmailWillBeSentByEvalion kommt durch');
  ok(db.zeilen.length === 1 && db.zeilen[0].nr === 'RUL-1' && db.zeilen[0].status === 201, 'Protokollzeile mit Nummer und Status');

  /* 3 {} -> 400 ohne Weiterreichen */
  gerufen = 0;
  r = await run(anfrage({}), { db: fakeDb(), weiter });
  ok(r.status === 400 && r.body.code === 'validation_failed' && r.body.status === 'error' && gerufen === 0, '{} -> 400 validation_failed, nicht weitergereicht');
  ok(Array.isArray(r.body.errors) && r.body.errors.some((e) => e.path === 'idempotencyKey'), '{} nennt die Felder');
  r = await run(anfrage('kein json'), { db: fakeDb(), weiter });
  ok(r.status === 400 && gerufen === 0, 'kein JSON -> 400');
  const privat = GUT(); privat.requester.title = 'mr'; delete privat.requester.companyName;
  r = await run(anfrage(privat), { db: fakeDb(), weiter });
  ok(r.status === 400 && gerufen === 0, 'Anfragender nicht Junker Solution -> 400');
  const fremd = GUT(); fremd.extra = 1;
  r = await run(anfrage(fremd), { db: fakeDb(), weiter });
  ok(r.status === 400 && r.body.errors.some((e) => e.path === 'extra'), 'unbekanntes Feld oben -> 400');
  /* hp-evalion-2 · Vertrag 1.2.0: automaticRequestEmails darf die Homepage mitschicken, nur als boolean */
  const mailAus = GUT(); mailAus.automaticRequestEmails = false; let gesehen = null;
  r = await run(anfrage(mailAus), { db: fakeDb(), weiter: async (d) => { gesehen = d; return ANTWORT(d); } });
  ok(r.status === 201 && gesehen && gesehen.automaticRequestEmails === false, 'automaticRequestEmails:false wird angenommen und weitergereicht');
  const mailText = GUT(); mailText.automaticRequestEmails = 'nein';
  r = await run(anfrage(mailText), { db: fakeDb(), weiter });
  ok(r.status === 400 && r.body.errors.some((e) => e.path === 'automaticRequestEmails'), 'automaticRequestEmails als Text -> 400');
  const jahr = GUT(); jahr.requestDetails.constructionYear = '1970';
  r = await run(anfrage(jahr), { db: fakeDb(), weiter });
  ok(r.status === 400, 'Baujahr als Text -> 400');

  /* 4 Unterschrift */
  const a401 = async (req, t) => { gerufen = 0; const x = await run(req, { db: fakeDb(), weiter }); ok(x.status === 401 && x.body.code === 'authentication_failed' && gerufen === 0, t); };
  await a401(anfrage(GUT(), { key: 'anderer' }), 'falsche Key-ID -> 401');
  await a401(anfrage(GUT(), { secret: 'y'.repeat(48) }), 'falsches Secret -> 401');
  await a401(anfrage(GUT(), { ohneKopf: true }), 'ohne Unterschrift -> 401');
  await a401(anfrage(GUT(), { anderer: JSON.stringify(GUT()) }), 'Rumpf nach dem Unterschreiben geaendert -> 401');
  await a401(anfrage(GUT(), { ts: JETZT - 301 }), 'Zeitstempel 301 s alt -> 401');
  await a401(anfrage(GUT(), { ts: JETZT + 301 }), 'Zeitstempel 301 s voraus -> 401');
  await a401(anfrage({}, { key: 'anderer' }), 'falscher Schluessel mit {} -> 401 vor 400');
  r = await run(anfrage(GUT(), { ts: JETZT - 299 }), { db: fakeDb(), weiter });
  ok(r.status === 201, 'Gegenprobe: Zeitstempel 299 s alt -> angenommen');

  /* 5 Wiederholung */
  db = fakeDb(); const w = anfrage(GUT());
  r = await run(w, { db, weiter }); const r2 = await run(w, { db, weiter });
  ok(r.status === 201 && r2.status === 401, 'dieselbe Anfrage zweimal: zweite 401');

  /* 6 Adressen */
  setzeUmgebung('198.51.100.5, 198.51.100.6');
  await a401(anfrage(GUT(), { ip: '203.0.113.7' }), 'fremde Adresse -> 401');
  r = await run(anfrage(GUT(), { ip: '::ffff:198.51.100.6' }), { db: fakeDb(), weiter });
  ok(r.status === 201, 'Gegenprobe: erlaubte Adresse (auch ::ffff:) -> angenommen');
  setzeUmgebung();

  /* 7 30 je Stunde */
  db = fakeDb(); let letzte;
  for (let i = 0; i < 31; i++) letzte = await run(anfrage(GUT()), { db, weiter });
  ok(db.zeilen.length === 30 && letzte.status === 429 && letzte.body.code === 'rate_limited', '31. Anfrage der Stunde -> 429');

  /* 8 Antworten des Partners unveraendert */
  const fest = (status, body) => async () => ({ status, body });
  for (const [st, code] of [[409, 'duplicate_submission'], [400, 'validation_failed'], [500, 'processing_failed'], [200, null]]) {
    const b = code ? { status: 'error', code, message: 'vom Partner' } : { status: 'success', data: { evalionRequestNumber: 'RUL-2', duplicate: true } };
    r = await run(anfrage(GUT()), { db: fakeDb(), weiter: fest(st, b) });
    ok(r.status === st && JSON.stringify(r.body) === JSON.stringify(b), 'Partner ' + st + ' kommt unveraendert zurueck');
  }
  r = await run(anfrage(GUT()), { db: fakeDb(), weiter: fest(0, { code: 'netzfehler' }) });
  ok(r.status === 502 && r.body.code === 'processing_failed', 'Partner nicht erreichbar -> 502');

  /* 9 Protokoll ohne Personendaten */
  const alles = log.join('\n');
  ok(!/Muster|example\.invalid|0000000|Beispielstr/.test(alles), 'Protokoll ohne Name, Mail, Telefon, Anschrift');
  ok(/idem=jb-\d+ nr=RUL-1 status=201/.test(alles), 'Protokoll mit idempotencyKey, Nummer, Status');

  /* 10 Einbau: vor express.json, Route und Migration */
  const fs = require('fs');
  const idx = fs.readFileSync(new URL('../backend/src/index.js', import.meta.url), 'utf8');
  const a = idx.indexOf("require('./routes/homepageEvalion')"), b = idx.indexOf('app.use(express.json(');
  ok(a > 0 && b > 0 && a < b, 'Route steht vor express.json');
  ok(idx.indexOf("'/api/v1/remaining-useful-life/initial-assessment-requests'") > 0, 'Pfad wie im Vertrag');
  ok(/signatur_sha/.test(fs.readFileSync(new URL('../backend/migrations/153_homepage_evalion.sql', import.meta.url), 'utf8')), 'Migration 153 vorhanden');
} finally { console.log = alt.log; console.warn = alt.warn; }

if (process.argv.includes('--live')) {
  const H = 'root@116.203.214.11';
  const skript = `
const c=require('crypto');const p='/api/v1/remaining-useful-life/initial-assessment-requests';
const k=process.env.HOMEPAGE_EVALION_KEY_ID,s=process.env.HOMEPAGE_EVALION_SECRET;
async function f(roh,sign){const ts=String(Math.floor(Date.now()/1000));const sha=c.createHash('sha256').update(roh).digest('hex');
const h={'Content-Type':'application/json'};if(sign){h['X-Evalion-Key-Id']=k;h['X-Evalion-Timestamp']=ts;h['X-Evalion-Content-SHA256']=sha;
h['X-Evalion-Signature']=c.createHmac('sha256',s).update(['POST',p,ts,sha].join('\\n')).digest('base64');}
const r=await fetch('http://localhost:'+(process.env.PORT||3000)+p,{method:'POST',headers:h,body:roh});const j=await r.json().catch(()=>null);return r.status+' '+(j&&j.code);}
(async()=>{console.log('OHNE '+await f('{}',false));console.log('LEER '+await f('{}',true));console.log('IPS '+(process.env.HOMEPAGE_EVALION_IPS?'gesetzt':'leer'));})();`;
  let aus = '';
  try { aus = execFileSync('ssh', [H, 'docker exec -i dealpilot-backend node -'], { input: skript, encoding: 'utf8', timeout: 60000 }); } catch (e) { aus = String(e.stdout || '') + String(e.message); }
  ok(/OHNE 401 authentication_failed/.test(aus), 'Staging: ohne Unterschrift 401 (' + aus.trim().split('\n')[0] + ')');
  /* Mit Adressliste wird auch der Aufruf aus dem Container (127.0.0.1) abgewiesen: dann ist 401 das Richtige. */
  if (/IPS gesetzt/.test(aus)) ok(/LEER 401 authentication_failed/.test(aus), 'Staging mit Adressliste: {} aus dem Container trotz Unterschrift 401 (' + (aus.trim().split('\n')[1] || '') + ')');
  else ok(/LEER 400 validation_failed/.test(aus), 'Staging: {} mit Unterschrift 400 (' + (aus.trim().split('\n')[1] || '') + ')');
}

console.log((rot ? 'ROT' : 'GRUEN') + ' homepage-evalion: ' + gruen + ' gruen, ' + rot + ' rot');
process.exit(rot ? 1 : 0);
