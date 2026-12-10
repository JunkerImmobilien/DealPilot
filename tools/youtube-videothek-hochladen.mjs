#!/usr/bin/env node
// youtube-videothek-hochladen.mjs · Videothek (frontend/landing/assets/videothek/videos.json) auf den
// YouTube-Kanal DealPilot (@dealpilotimmo, Google-Konto info@junker-immobilien.io) laden.
//
// Marcel 02.12.2026: „ja mach das mit dem script“. Plan:
//   Überblick + Basis   sofort öffentlich
//   Erweitert (spezial) privat mit Termin, Mo/Mi/Fr 17:00 Berlin, ab dem nächsten Termin
//   Für Partner         nicht gelistet (nur per Link), bis Marcel anders entscheidet
// Jede Kategorie eine Playlist. Titel/Tags aus `youtube`, Kapitel als Zeitmarken in der Beschreibung,
// Vorschaubild aus dem Poster der Videothek. Video-Datei mit Sprecher (datei_ton) von dealpilot.immo.
//
// Zugang: OAuth-Desktop-Client aus Google Cloud Projekt „DealPilot YouTube Upload“ (eng-empire-516504-p0).
// Die Client-Datei (client_secret_*.json) und das Token liegen NUR unter %USERPROFILE%\.dealpilot\ ,
// nie im Repo. Beim ersten Lauf wird client_secret_*.json aus dem Download-Ordner dorthin kopiert.
//
// Aufruf:
//   node tools/youtube-videothek-hochladen.mjs --trocken          Plan zeigen, nichts hochladen, keine Anmeldung
//   node tools/youtube-videothek-hochladen.mjs                    alles, was noch nicht hochgeladen ist
//   node tools/youtube-videothek-hochladen.mjs --max=3            höchstens 3 Videos in diesem Lauf
//   node tools/youtube-videothek-hochladen.mjs --nur=<id>[,<id>]  nur diese Videos (in dieser Reihenfolge)
//   node tools/youtube-videothek-hochladen.mjs --ersetzen=<id>[,<id>]   (yt-ersetzen-1, 06.12.2026)
//       schon hochgeladene Videos durch die neue Fassung aus videos.json ersetzen: neue Fassung hochladen
//       (gleiche Metadaten, gleicher Öffentlichkeits-Status bzw. gleicher Termin, gleiche Playlist-Position,
//       Vorschaubild), die alte auf „nicht gelistet“ setzen und in ihre Beschreibung oben den Link auf die
//       neue schreiben. NIE löschen. Im Stand steht danach die neue ID, die alte unter `ersetzt`.
//       --ersetzen=auto nimmt alle hochgeladenen, deren Datei im Stand (`datei`) nicht mehr die aus
//       videos.json ist. Ersetzungen laufen vor neuen Uploads; --max zählt beide zusammen.
//   node tools/youtube-videothek-hochladen.mjs --beschreibungen=<json> [--echt]   (yt-beschreibung-1, 10.12.2026)
//       Beschreibungen aus einer Datei wie Dateien/Social-Media/YouTube/beschreibungen-2026-12-10.json
//       ({ videos: { <youtube_id>: { slug, titel, beschreibung } } }) einspielen. Liest vorher videos.list und
//       zeigt je Video den Unterschied. OHNE --echt ist es immer ein Trockenlauf (schreibt nichts, braucht aber die
//       Anmeldung zum Lesen). Mit --echt: videos.update part=snippet, dabei bleiben Titel, Tags, Kategorie und
//       Sprache genau so, wie YouTube sie liefert, nur snippet.description wird ersetzt. 50 Einheiten je Video.
//       --ist=<json> (nur Test): die IST-Beschreibungen aus einer Datei statt von YouTube, keine Anmeldung, nie echt.
//       Gleiche Beschreibung = übersprungen. Neue Uploads und --ersetzen nehmen den Text aus BESCHREIBUNGEN_DATEI,
//       wenn dort einer für den slug steht (sonst wie bisher aus videos.json).
// Stand (welches Video welche YouTube-ID hat): Dateien/Social-Media/YouTube/upload-stand.json — doppelt
// hochladen ist damit ausgeschlossen, ein abgebrochener Lauf setzt beim nächsten Video fort.
// Bricht die Token-Erneuerung ab (Testmodus: Refresh-Token gilt etwa 7 Tage), öffnet das Werkzeug die
// Google-Anmeldung im Browser. --ohne-anmeldung bricht stattdessen mit Rückgabe 4 ab (für Läufe ohne Marcel).

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VIDEOS_JSON = path.join(REPO, 'frontend/landing/assets/videothek/videos.json');
const STAND = path.join(REPO, 'Dateien/Social-Media/YouTube/upload-stand.json');
const GEHEIM = path.join(os.homedir(), '.dealpilot');
const CLIENT = path.join(GEHEIM, 'youtube-client.json');
const TOKEN = path.join(GEHEIM, 'youtube-token.json');
const CACHE = path.join(os.tmpdir(), 'dealpilot-youtube');
const SITE = 'https://dealpilot.immo';
const SCOPES = ['https://www.googleapis.com/auth/youtube.upload', 'https://www.googleapis.com/auth/youtube'];
const TERMIN_TAGE = [1, 3, 5];       // Mo, Mi, Fr
const TERMIN_STUNDE = 17;            // 17:00 Europe/Berlin
const KAT_STATUS = { ueberblick: 'public', basis: 'public', spezial: 'termin', partner: 'unlisted' };
// Freigegebener Beschreibungs-Rahmen (yt-beschreibung-1): neue Uploads und Ersetzungen nehmen ihn je slug
const BESCHREIBUNGEN_DATEI = path.join(REPO, 'Dateien/Social-Media/YouTube/beschreibungen-2026-12-10.json');

const arg = Object.fromEntries(process.argv.slice(2).map(a => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? true]; }));
const TROCKEN = !!arg.trocken;

// ---------- Daten ----------
const vt = JSON.parse(fs.readFileSync(VIDEOS_JSON, 'utf8'));
const katName = Object.fromEntries(vt.kategorien.map(k => [k.id, k.name]));
const stand = fs.existsSync(STAND) ? JSON.parse(fs.readFileSync(STAND, 'utf8')) : { videos: {}, playlists: {} };
const speichern = () => { fs.mkdirSync(path.dirname(STAND), { recursive: true }); fs.writeFileSync(STAND, JSON.stringify(stand, null, 2) + '\n'); };

const rahmenNachSlug = fs.existsSync(BESCHREIBUNGEN_DATEI)
  ? Object.fromEntries(Object.values(JSON.parse(fs.readFileSync(BESCHREIBUNGEN_DATEI, 'utf8')).videos || {}).filter(x => x.slug && x.beschreibung).map(x => [x.slug, x.beschreibung]))
  : {};

const zeit = s => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };

function kapitelText(kap, dauer) {
  if (!Array.isArray(kap) || !kap.length) return '';
  const liste = kap.map(k => ({ t: +k.t || 0, titel: String(k.titel || '').trim() })).filter(k => k.titel).sort((a, b) => a.t - b.t);
  if (liste[0].t > 0) liste.unshift({ t: 0, titel: 'Einstieg' });
  // YouTube: mindestens 3 Kapitel, jedes mindestens 10 s. Zu kurze gehen im vorigen auf (yt-ersetzen-1),
  // statt dass die Kapitel ganz wegfallen.
  for (let i = 1; i < liste.length;) {
    if (liste[i].t - liste[i - 1].t < 10) liste.splice(i, 1); else i++;
  }
  while (liste.length > 1 && dauer && dauer - liste[liste.length - 1].t < 10) liste.pop();
  const ok = liste.length >= 3 && liste.every((k, i) => (i + 1 < liste.length ? liste[i + 1].t : (dauer || Infinity)) - k.t >= 10);
  return ok ? 'Kapitel\n' + liste.map(k => zeit(k.t) + ' ' + k.titel).join('\n') : '';
}

function metadaten(v) {
  const ton = !!v.datei_ton;
  const titel = ((v.youtube && v.youtube.titel) || ('DealPilot · ' + v.titel)).slice(0, 100);
  const teile = [
    v.unterzeile, v.nutzen,
    kapitelText(ton && v.kapitel_ton ? v.kapitel_ton : v.kapitel, ton && v.dauer_ton ? v.dauer_ton : v.dauer),
    'DealPilot kostenlos testen: ' + SITE + '/?utm_source=youtube&utm_campaign=videothek&utm_content=' + v.id,
    'Dieses Video in der DealPilot-Videothek: ' + SITE + '/videothek.html?v=' + encodeURIComponent(v.id),
    'Alle Videos mit Kapiteln: ' + SITE + '/videothek.html',
    'DealPilot ist eine Software von Junker Solution. Impressum: ' + SITE + '/impressum.html',
  ].filter(Boolean);
  let beschreibung = (rahmenNachSlug[v.id] || teile.join('\n\n')).replace(/[<>]/g, '');   // < > lehnt die API ab
  if (beschreibung.length > 4900) beschreibung = beschreibung.slice(0, 4900);
  const tags = ((v.youtube && v.youtube.tags) || ['DealPilot', 'Immobilien', 'Kapitalanlage']).slice(0, 15);
  return { titel, beschreibung, tags, datei: v.datei_ton || v.datei, poster: v.poster };
}

// nächster Termin ab jetzt, Europe/Berlin
function berlinOffsetMin(d) {
  const p = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Berlin', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(d);
  const g = t => +p.find(x => x.type === t).value;
  return (Date.UTC(g('year'), g('month') - 1, g('day'), g('hour'), g('minute')) - d.getTime()) / 60000;
}
function termine(anzahl, ab) {
  const out = []; const d = new Date(ab); d.setUTCHours(12, 0, 0, 0);
  while (out.length < anzahl) {
    d.setUTCDate(d.getUTCDate() + 1);
    if (!TERMIN_TAGE.includes(d.getUTCDay())) continue;
    const lokal = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), TERMIN_STUNDE, 0, 0);
    const t = new Date(lokal - berlinOffsetMin(new Date(lokal)) * 60000);
    out.push(t);
  }
  return out;
}

// Plan: alle Videos der Videothek in ihrer Reihenfolge
const alle = vt.videos.filter(v => !v.geplant && (v.datei || v.datei_ton));
const liste = s => (s && s !== true) ? String(s).split(',').map(x => x.trim()).filter(Boolean) : [];
const nurListe = liste(arg.nur);
for (const id of [...nurListe, ...liste(arg.ersetzen).filter(x => x !== 'auto')]) if (!alle.some(v => v.id === id)) { console.error('Unbekannte Video-ID: ' + id); process.exit(2); }
const offen = alle.filter(v => !stand.videos[v.id]?.youtube_id && (!nurListe.length || nurListe.includes(v.id)))
  .sort((a, b) => nurListe.length ? nurListe.indexOf(a.id) - nurListe.indexOf(b.id) : 0);
const letzterTermin = Object.values(stand.videos).map(x => x.publishAt).filter(Boolean).sort().pop();
const spezialOffen = offen.filter(v => KAT_STATUS[v.kategorie] === 'termin');
const terminListe = termine(spezialOffen.length, letzterTermin ? new Date(letzterTermin) : new Date());

// Ersetzen (yt-ersetzen-1): Status und Termin der alten Fassung übernehmen. Ein Termin, der schon vorbei
// ist, heißt: das Video ist inzwischen öffentlich, die neue Fassung geht sofort öffentlich.
const ersetzIds = arg.ersetzen === 'auto'
  ? alle.filter(v => stand.videos[v.id]?.youtube_id && stand.videos[v.id].datei && stand.videos[v.id].datei !== metadaten(v).datei).map(v => v.id)
  : liste(arg.ersetzen);
const ersetzPlan = ersetzIds.map(id => {
  const v = alle.find(x => x.id === id), alt = stand.videos[id];
  if (!alt?.youtube_id) { console.error('Nicht ersetzbar, noch nicht hochgeladen: ' + id + ' (normal hochladen mit --nur=' + id + ')'); process.exit(2); }
  const zukunft = alt.publishAt && new Date(alt.publishAt).getTime() > Date.now() + 15 * 60000;
  const modus = zukunft ? 'termin' : (alt.status === 'private' && alt.publishAt ? 'public' : alt.status || KAT_STATUS[v.kategorie] || 'unlisted');
  return { v, m: metadaten(v), modus, publishAt: zukunft ? alt.publishAt : null, ersetzt: alt };
});

const plan = [...ersetzPlan, ...offen.map(v => {
  const modus = KAT_STATUS[v.kategorie] || 'unlisted';
  const publishAt = modus === 'termin' ? terminListe[spezialOffen.indexOf(v)].toISOString() : null;
  return { v, m: metadaten(v), modus, publishAt };
})].slice(0, arg.max ? +arg.max : undefined);

// ---------- --beschreibungen=<json> (yt-beschreibung-1) ----------
// Zeilen-Unterschied (LCS), kurz genug für Beschreibungen mit < 100 Zeilen
function zeilenDiff(alt, neu) {
  const a = alt.split('\n'), b = neu.split('\n');
  const L = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out = []; let i = 0, j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) out.push('  - ' + a[i++]); else out.push('  + ' + b[j++]);
  }
  while (i < a.length) out.push('  - ' + a[i++]);
  while (j < b.length) out.push('  + ' + b[j++]);
  return out;
}

async function beschreibungenLauf() {
  const quelle = path.resolve(REPO, String(arg.beschreibungen));
  if (!fs.existsSync(quelle)) { console.error('Datei fehlt: ' + quelle); return 2; }
  const soll = JSON.parse(fs.readFileSync(quelle, 'utf8')).videos || {};
  const ECHT = !!arg.echt && !arg.trocken && !arg.ist;
  const ids = Object.keys(soll);
  // Prüfen, bevor irgendetwas gelesen wird: YouTube nimmt höchstens 5000 Bytes und kein < >
  const kaputt = ids.filter(id => typeof soll[id].beschreibung !== 'string' || !soll[id].beschreibung.trim() || Buffer.byteLength(soll[id].beschreibung, 'utf8') > 5000 || /[<>]/.test(soll[id].beschreibung));
  if (kaputt.length) { console.error('Unbrauchbare Beschreibung (leer, über 5000 Bytes oder < >): ' + kaputt.join(', ')); return 2; }
  console.log(`Beschreibungen aus ${path.relative(REPO, quelle)}: ${ids.length} Videos · ${ECHT ? 'ECHT, schreibt auf YouTube' : 'Trockenlauf, schreibt nichts'}`);

  // IST lesen: Testdatei oder videos.list (je 50 IDs ein Aufruf, 1 Einheit)
  let ist = {}, apiB = null;
  if (arg.ist) {
    const roh = JSON.parse(fs.readFileSync(path.resolve(REPO, String(arg.ist)), 'utf8'));
    for (const it of roh.items || []) ist[it.id] = it;
    console.log('IST aus Testdatei ' + arg.ist + ' (keine Anmeldung, nichts wird geschrieben)');
  } else {
    const c = clientLaden();
    let t = await tokenHolen(c);
    apiB = async (url, opt = {}) => {
      if (t.expires_at < Date.now() + 60000) t = await tokenHolen(c);
      const r = await fetch(url, { ...opt, headers: { authorization: 'Bearer ' + t.access_token, ...(opt.headers || {}) } });
      if (!r.ok) throw new Error(`${opt.method || 'GET'} ${url.split('?')[0]} → ${r.status} ${(await r.text()).slice(0, 400)}`);
      return r.status === 204 ? null : r.json();
    };
    const kn = (await apiB('https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true')).items?.[0];
    console.log('Angemeldet auf Kanal: ' + (kn ? kn.snippet.title + ' (' + (kn.snippet.customUrl || kn.id) + ')' : '—'));
    if (!kn || !/dealpilot/i.test(kn.snippet.title)) { console.error('Das ist nicht der Kanal DealPilot. Abbruch, nichts geändert.'); return 3; }
    for (let i = 0; i < ids.length; i += 50) {
      const r = await apiB('https://www.googleapis.com/youtube/v3/videos?part=snippet&id=' + ids.slice(i, i + 50).join(','));
      for (const it of r.items || []) ist[it.id] = it;
    }
  }

  let gleich = 0, neu = 0, fehlt = 0, geschrieben = 0, fehler = 0;
  for (const id of ids) {
    const s = soll[id], it = ist[id];
    console.log(`\n=== ${id} · ${s.slug || ''} · ${it?.snippet?.title || s.titel || ''}`);
    if (!it) { fehlt++; console.log('  nicht gefunden (falsche ID oder nicht auf diesem Kanal), übersprungen'); continue; }
    const sn = it.snippet;
    if (s.titel && s.titel !== sn.title) console.log('  Hinweis: Titel auf YouTube weicht von der Datei ab, bleibt unverändert: ' + sn.title);
    if ((sn.description || '') === s.beschreibung) { gleich++; console.log('  gleich, nichts zu tun'); continue; }
    neu++;
    for (const z of zeilenDiff(sn.description || '', s.beschreibung)) console.log(z);
    if (!ECHT) continue;
    // Nur die Beschreibung tauschen. videos.update ersetzt das ganze snippet: alles andere so zurückschicken,
    // wie YouTube es geliefert hat, sonst gehen Tags oder Sprache verloren.
    const body = { id, snippet: { title: sn.title, description: s.beschreibung, categoryId: sn.categoryId } };
    for (const k of ['tags', 'defaultLanguage', 'defaultAudioLanguage']) if (sn[k] !== undefined) body.snippet[k] = sn[k];
    try {
      await apiB('https://www.googleapis.com/youtube/v3/videos?part=snippet', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      geschrieben++; console.log('  geschrieben');
      const eintrag = Object.values(stand.videos).find(x => x.youtube_id === id);
      if (eintrag) { eintrag.beschreibung_am = new Date().toISOString(); eintrag.beschreibung_aus = path.relative(REPO, quelle).replace(/\\/g, '/'); speichern(); }
    } catch (e) {
      fehler++; console.error('  FEHLER: ' + e.message);
      if (/quota|rateLimit/i.test(e.message)) { console.error('Tageslimit erreicht. Morgen erneut starten, gleiche Beschreibungen werden übersprungen.'); break; }
    }
  }
  console.log(`\n${ids.length} Videos · gleich ${gleich} · zu ändern ${neu} · nicht gefunden ${fehlt}` + (ECHT ? ` · geschrieben ${geschrieben}${fehler ? ' · Fehler ' + fehler : ''}` : '\nTrockenlauf: nichts geändert. Echt mit --echt.'));
  return fehler ? 1 : 0;
}
if (arg.beschreibungen) process.exit(await beschreibungenLauf());

console.log(`Videothek: ${alle.length} Videos · schon auf YouTube: ${alle.filter(v => stand.videos[v.id]?.youtube_id).length} · zu ersetzen: ${ersetzPlan.length} · dieser Lauf: ${plan.length}`);
for (const p of plan) {
  const wann = p.publishAt ? 'Termin ' + new Date(p.publishAt).toLocaleString('de-DE', { timeZone: 'Europe/Berlin', weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : p.modus === 'public' ? 'sofort öffentlich' : 'nicht gelistet';
  console.log(`- ${p.ersetzt ? 'ERSETZT ' + p.ersetzt.youtube_id + ' (alt → nicht gelistet) · ' : ''}[${katName[p.v.kategorie] || p.v.kategorie}] ${p.m.titel} · ${wann}${p.m.beschreibung.includes('Kapitel\n') ? ' · Kapitel' : ''} · ${p.m.datei}`);
}
if (TROCKEN) { console.log('\n--trocken: nichts hochgeladen.'); process.exit(0); }
if (!plan.length && !arg.beschreibung) process.exit(0);

// ---------- Anmeldung ----------
function clientLaden() {
  if (!fs.existsSync(CLIENT)) {
    const dl = path.join(os.homedir(), 'Downloads');
    const f = fs.existsSync(dl) && fs.readdirSync(dl).filter(n => /^client_secret_.*\.json$/.test(n)).map(n => path.join(dl, n)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];
    if (!f) { console.error('Keine Client-Datei. In der Google Cloud beim OAuth-Client „JSON herunterladen“ klicken (landet im Download-Ordner).'); process.exit(2); }
    fs.mkdirSync(GEHEIM, { recursive: true });
    fs.copyFileSync(f, CLIENT);
    console.log('Client-Datei nach ' + CLIENT + ' übernommen.');
  }
  const j = JSON.parse(fs.readFileSync(CLIENT, 'utf8'));
  return j.installed || j.web;
}

async function tokenHolen(c) {
  if (fs.existsSync(TOKEN)) {
    const t = JSON.parse(fs.readFileSync(TOKEN, 'utf8'));
    if (t.expires_at > Date.now() + 60000) return t;
    if (t.refresh_token) {
      const r = await fetch(c.token_uri, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: c.client_id, client_secret: c.client_secret, refresh_token: t.refresh_token, grant_type: 'refresh_token' }) });
      if (r.ok) { const n = await r.json(); const neu = { ...t, ...n, expires_at: Date.now() + n.expires_in * 1000 }; fs.writeFileSync(TOKEN, JSON.stringify(neu)); return neu; }
    }
  }
  if (arg['ohne-anmeldung']) { console.error('Token abgelaufen, neue Google-Anmeldung nötig (Marcel: node tools/youtube-videothek-hochladen.mjs --max=1 selbst starten und im Browser bestätigen). Abbruch, nichts hochgeladen.'); process.exit(4); }
  // Anmeldung im Browser (Loopback)
  const verifier = crypto.randomBytes(48).toString('base64url');
  const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
  const state = crypto.randomBytes(16).toString('hex');
  const { code, redirect } = await new Promise((resolve, reject) => {
    const srv = http.createServer((req, res) => {
      const u = new URL(req.url, 'http://127.0.0.1');
      if (u.pathname !== '/') { res.end(); return; }
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end('<p style="font-family:sans-serif">DealPilot: Anmeldung erhalten. Du kannst dieses Fenster schließen.</p>');
      const port = srv.address().port;   // vor close() lesen, danach ist address() null
      srv.close();
      if (u.searchParams.get('state') !== state) return reject(new Error('state passt nicht'));
      if (u.searchParams.get('error')) return reject(new Error(u.searchParams.get('error')));
      resolve({ code: u.searchParams.get('code'), redirect: 'http://127.0.0.1:' + port });
    });
    srv.listen(0, '127.0.0.1', () => {
      const redirect = 'http://127.0.0.1:' + srv.address().port;
      const url = c.auth_uri + '?' + new URLSearchParams({ client_id: c.client_id, redirect_uri: redirect, response_type: 'code', scope: SCOPES.join(' '), access_type: 'offline', prompt: 'consent', state, code_challenge: challenge, code_challenge_method: 'S256', login_hint: 'info@junker-immobilien.io' });
      console.log('\nAnmeldung im Browser öffnet sich. Falls nicht, diese Adresse öffnen:\n' + url + '\n');
      spawn('cmd', ['/c', 'start', '""', url.replace(/&/g, '^&')], { stdio: 'ignore', detached: true, windowsVerbatimArguments: true }).unref();
    });
  });
  const r = await fetch(c.token_uri, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: c.client_id, client_secret: c.client_secret, code, code_verifier: verifier, redirect_uri: redirect, grant_type: 'authorization_code' }) });
  if (!r.ok) throw new Error('Token: ' + r.status + ' ' + await r.text());
  const t = await r.json(); t.expires_at = Date.now() + t.expires_in * 1000;
  fs.mkdirSync(GEHEIM, { recursive: true }); fs.writeFileSync(TOKEN, JSON.stringify(t));
  return t;
}

const client = clientLaden();
let tok = await tokenHolen(client);
async function api(url, opt = {}) {
  if (tok.expires_at < Date.now() + 60000) tok = await tokenHolen(client);
  const r = await fetch(url, { ...opt, headers: { authorization: 'Bearer ' + tok.access_token, ...(opt.headers || {}) } });
  if (!r.ok) throw new Error(`${opt.method || 'GET'} ${url.split('?')[0]} → ${r.status} ${(await r.text()).slice(0, 400)}`);
  return r.status === 204 ? null : r.json();
}

// Kanal prüfen: muss DealPilot sein
const kanal = await api('https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true');
const kn = kanal.items?.[0];
console.log('\nAngemeldet auf Kanal: ' + (kn ? kn.snippet.title + ' (' + (kn.snippet.customUrl || kn.id) + ')' : '—'));
if (!kn || !/dealpilot/i.test(kn.snippet.title)) { console.error('Das ist nicht der Kanal DealPilot. Abbruch, nichts hochgeladen. Token löschen: ' + TOKEN); process.exit(3); }
stand.kanal = kn.id;

// --beschreibung: Titel, Beschreibung und Tags der schon hochgeladenen Videos aus videos.json neu setzen
// (z. B. nach einer Textänderung oder einem neuen Link). Kostet 50 Einheiten je Video, kein Upload.
if (arg.beschreibung) {
  let n = 0;
  for (const v of alle) {
    const s = stand.videos[v.id]; if (!s?.youtube_id) continue;
    const m = metadaten(v);
    await api('https://www.googleapis.com/youtube/v3/videos?part=snippet', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: s.youtube_id, snippet: { title: m.titel, description: m.beschreibung, tags: m.tags, categoryId: '27', defaultLanguage: 'de', defaultAudioLanguage: 'de' } }) });
    n++; console.log('  aktualisiert: ' + m.titel);
  }
  console.log(`\n${n} Beschreibungen aktualisiert.`);
  process.exit(0);
}

async function playlist(kat) {
  if (stand.playlists[kat]) return stand.playlists[kat];
  const p = await api('https://www.googleapis.com/youtube/v3/playlists?part=snippet,status', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ snippet: { title: 'DealPilot · ' + (katName[kat] || kat), description: (vt.kategorien.find(k => k.id === kat) || {}).text || '', defaultLanguage: 'de' }, status: { privacyStatus: kat === 'partner' ? 'unlisted' : 'public' } }) });
  stand.playlists[kat] = p.id; speichern();
  return p.id;
}

async function datei(name) {
  fs.mkdirSync(CACHE, { recursive: true });
  const ziel = path.join(CACHE, name);
  if (!fs.existsSync(ziel)) {
    const r = await fetch(SITE + '/' + vt.basis_medien + name);
    if (!r.ok) throw new Error('Video fehlt auf dealpilot.immo: ' + name + ' (' + r.status + ')');
    fs.writeFileSync(ziel, Buffer.from(await r.arrayBuffer()));
  }
  return ziel;
}

async function vorschaubild(poster) {
  if (!poster) return null;
  const r = await fetch(SITE + '/' + vt.basis_bilder + poster);
  if (!r.ok) return null;
  const roh = path.join(CACHE, poster), jpg = roh.replace(/\.\w+$/, '-yt.jpg');
  fs.writeFileSync(roh, Buffer.from(await r.arrayBuffer()));
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', roh, '-vf', 'scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2:color=0x050505', '-q:v', '3', jpg]);
  return jpg;
}

let fehler = 0;
for (const p of plan) {
  const { v, m } = p;
  try {
    process.stdout.write(`\n${m.titel}\n  Datei … `);
    const f = await datei(m.datei);
    const groesse = fs.statSync(f).size;
    process.stdout.write((groesse / 1048576).toFixed(0) + ' MB · Upload … ');
    const status = p.modus === 'termin' ? { privacyStatus: 'private', publishAt: p.publishAt } : { privacyStatus: p.modus };
    const body = { snippet: { title: m.titel, description: m.beschreibung, tags: m.tags, categoryId: '27', defaultLanguage: 'de', defaultAudioLanguage: 'de' }, status: { ...status, selfDeclaredMadeForKids: false, embeddable: true } };
    if (tok.expires_at < Date.now() + 60000) tok = await tokenHolen(client);
    const start = await fetch('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status', { method: 'POST', headers: { authorization: 'Bearer ' + tok.access_token, 'content-type': 'application/json; charset=UTF-8', 'x-upload-content-type': 'video/mp4', 'x-upload-content-length': String(groesse) }, body: JSON.stringify(body) });
    if (!start.ok) throw new Error('Upload-Start ' + start.status + ' ' + (await start.text()).slice(0, 400));
    const ort = start.headers.get('location');
    const up = await fetch(ort, { method: 'PUT', headers: { 'content-type': 'video/mp4', 'content-length': String(groesse) }, body: fs.readFileSync(f) });
    if (!up.ok) throw new Error('Upload ' + up.status + ' ' + (await up.text()).slice(0, 400));
    const neu = await up.json();
    const alt = p.ersetzt;
    stand.videos[v.id] = { youtube_id: neu.id, titel: m.titel, kategorie: v.kategorie, status: status.privacyStatus, publishAt: p.publishAt, am: new Date().toISOString(), datei: m.datei };
    if (alt) {
      const { ersetzt: frueher = [], ...altOhne } = alt;
      stand.videos[v.id].ersetzt = [{ youtube_id: altOhne.youtube_id, datei: altOhne.datei || null, status_vorher: altOhne.status, publishAt_vorher: altOhne.publishAt || null, hochgeladen_am: altOhne.am, ersetzt_am: new Date().toISOString() }, ...frueher];
    }
    speichern();
    process.stdout.write('https://youtu.be/' + neu.id);
    try {
      const pl = alt?.playlist || await playlist(v.kategorie);
      // Ersetzen: an die Stelle der alten Fassung, die alte aus der Playlist nehmen (das Video selbst bleibt)
      let pos, altItem;
      if (alt) {
        const items = await api('https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&maxResults=50&playlistId=' + pl + '&videoId=' + alt.youtube_id);
        altItem = items.items?.[0]; if (altItem) pos = altItem.snippet.position;
      }
      await api('https://www.googleapis.com/youtube/v3/playlistItems?part=snippet', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ snippet: { playlistId: pl, resourceId: { kind: 'youtube#video', videoId: neu.id }, ...(pos != null ? { position: pos } : {}) } }) });
      stand.videos[v.id].playlist = pl; speichern();
      process.stdout.write(' · Playlist' + (pos != null ? ' Pos. ' + pos : ''));
      if (altItem) { await api('https://www.googleapis.com/youtube/v3/playlistItems?id=' + altItem.id, { method: 'DELETE' }); process.stdout.write(' · alte aus Playlist'); }
    } catch (e) { process.stdout.write(' · Playlist FEHLER: ' + e.message.slice(0, 160)); }
    if (alt) {
      // alte Fassung: nicht gelistet, Hinweis auf die neue oben in der Beschreibung. Nie löschen.
      try {
        const a = (await api('https://www.googleapis.com/youtube/v3/videos?part=snippet,status&id=' + alt.youtube_id)).items?.[0];
        if (!a) throw new Error('alte Fassung nicht gefunden');
        const st = { privacyStatus: 'unlisted', embeddable: a.status.embeddable, license: a.status.license, publicStatsViewable: a.status.publicStatsViewable, selfDeclaredMadeForKids: false };
        await api('https://www.googleapis.com/youtube/v3/videos?part=status', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: alt.youtube_id, status: st }) });
        stand.videos[v.id].ersetzt[0].status_jetzt = 'unlisted'; speichern();
        process.stdout.write(' · alte nicht gelistet');
        const hinweis = 'Neue Fassung dieses Videos: https://youtu.be/' + neu.id;
        if (!a.snippet.description.startsWith(hinweis)) {
          const sn = { title: a.snippet.title, description: (hinweis + '\n\n' + a.snippet.description).slice(0, 4900), tags: a.snippet.tags || [], categoryId: a.snippet.categoryId, defaultLanguage: a.snippet.defaultLanguage || 'de', defaultAudioLanguage: a.snippet.defaultAudioLanguage || 'de' };
          await api('https://www.googleapis.com/youtube/v3/videos?part=snippet', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: alt.youtube_id, snippet: sn }) });
          process.stdout.write(' · Link zur neuen');
        }
      } catch (e) { process.stdout.write(' · alte Fassung FEHLER: ' + e.message.slice(0, 160)); }
    }
    try {
      const jpg = await vorschaubild(m.poster);
      if (jpg) {
        await api('https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=' + neu.id, { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: fs.readFileSync(jpg) });
        stand.videos[v.id].vorschaubild = true; speichern();
        process.stdout.write(' · Vorschaubild');
      }
    } catch (e) { process.stdout.write(' · Vorschaubild FEHLER: ' + e.message.slice(0, 160)); }
  } catch (e) {
    fehler++;
    console.error('\n  FEHLER: ' + e.message);
    if (/quota|uploadLimitExceeded|rateLimit/i.test(e.message)) { console.error('Tageslimit erreicht. Morgen erneut starten, es geht beim nächsten Video weiter.'); break; }
  }
}
console.log(`\n\nFertig. ${Object.keys(stand.videos).length} von ${alle.length} Videos auf YouTube. Stand: ${path.relative(REPO, STAND)}${fehler ? ' · Fehler: ' + fehler : ''}`);
process.exit(fehler ? 1 : 0);
