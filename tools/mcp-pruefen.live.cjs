'use strict';
/* mcp-pruefen.live.cjs · v5860
   Läuft IM Container dealpilot-backend auf STAGING (tools/mcp-pruefen.mjs --live, per stdin).
   Echte Datenbank, echte Dienste, die öffentliche Adresse (Caddy -> Backend). Legt zwei Testkonten
   @mcp-pruefer.dealpilot.test (is_test_user, kein Login möglich) mit je einem Objekt an und räumt im
   finally alles ab (Konten, Clients, Zugänge, Token und Protokoll hängen per CASCADE daran).
   Die Zustimmung kommt über den echten Dienst (mcpZugang.erlauben) statt über die Seite in der App:
   die Seite braucht eine Sitzung, und Testkonten haben keine. Ausgabe je Punkt: "OK …" oder "ROT …". */
const crypto = require('crypto');
const { query } = require('/app/src/db/pool');
const Z = require('/app/src/services/mcpZugang');
const objectService = require('/app/src/services/objectService');

if (String(process.env.APP_URL || '').indexOf('staging') < 0) { console.log('ROT nicht Staging (APP_URL) - Abbruch'); console.log('ENDE'); process.exit(1); }
const BASIS = String(process.env.APP_URL).replace(/\/+$/, '');
const DOM = '@mcp-pruefer.dealpilot.test';
const RUECK = 'http://127.0.0.1:9/cb';
const ok = (b, t) => console.log((b ? 'OK ' : 'ROT ') + t);
const info = (t) => console.log('INFO ' + t);
const ids = { users: [], clients: [] };

async function nutzer(kurz, name) {
  const r = await query("INSERT INTO users (email, password_hash, name, is_test_user, email_verified_at) VALUES ($1, 'pruefer-kein-login', $2, true, now()) RETURNING id",
    [kurz + DOM, name]);
  ids.users.push(r.rows[0].id); return r.rows[0].id;
}
async function objekt(uid, str, kp, nkm) {
  const o = await objectService.create(uid, { data: { str: str, hnr: '7', plz: '32052', ort: 'Herford', objart: 'MFH', wfl: '420', kp: String(kp), nkm: String(nkm), baujahr: '1972' }, aiAnalysis: null, photos: [] });
  return o.id;
}
async function json(pfad, opts) {
  const r = await fetch(BASIS + pfad, opts || {});
  let j = null; const t = await r.text(); try { j = JSON.parse(t); } catch (e) { j = { _text: t.slice(0, 200) }; }
  return { status: r.status, j: j, h: r.headers };
}
function form(o) { return { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(o).toString() }; }
function pkce() { const v = crypto.randomBytes(48).toString('base64url'); return { v: v, c: crypto.createHash('sha256').update(v).digest('base64url') }; }
let rpcId = 0;
async function rpc(token, method, params) {
  return json('/mcp', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json', 'Accept': 'application/json, text/event-stream' },
    token ? { Authorization: 'Bearer ' + token } : {}), body: JSON.stringify({ jsonrpc: '2.0', id: ++rpcId, method: method, params: params || {} }) });
}
async function werkzeug(token, name, args) {
  const r = await rpc(token, 'tools/call', { name: name, arguments: args || {} });
  let erg = null; try { erg = JSON.parse(r.j.result.content[0].text); } catch (e) { erg = null; }
  return { status: r.status, isError: r.j && r.j.result && r.j.result.isError, erg: erg, roh: r.j };
}
async function anmelden(clientId) {
  const p = pkce();
  const a = await fetch(BASIS + '/oauth2/authorize?' + new URLSearchParams({ response_type: 'code', client_id: clientId, redirect_uri: RUECK,
    code_challenge: p.c, code_challenge_method: 'S256', state: 'st' + Date.now(), scope: 'dealpilot', resource: BASIS + '/mcp' }), { redirect: 'manual' });
  const loc = a.headers.get('location') || '';
  const m = /#a=([^&]+)/.exec(loc);
  return { status: a.status, loc: loc, anfrage: m ? decodeURIComponent(m[1]) : null, p: p };
}

(async () => {
  try {
    const u1 = await nutzer('a', 'MCP Prüfer A');
    const u2 = await nutzer('b', 'MCP Prüfer B');
    const o1 = await objekt(u1, 'Prüferweg', 480000, 3150);
    const o2 = await objekt(u2, 'Fremdstraße', 300000, 1900);
    info('Testkonten und Objekte angelegt');

    /* Entdeckung */
    const pr = await json('/.well-known/oauth-protected-resource/mcp');
    ok(pr.status === 200 && pr.j.resource === BASIS + '/mcp' && pr.j.authorization_servers[0] === BASIS, 'Ressourcen-Metadaten über die öffentliche Adresse');
    const as = await json('/.well-known/oauth-authorization-server');
    ok(as.status === 200 && as.j.token_endpoint === BASIS + '/oauth2/token' && as.j.code_challenge_methods_supported.indexOf('S256') >= 0, 'Autorisierungsserver-Metadaten (S256)');

    /* ohne Token */
    const oh = await rpc(null, 'initialize', { protocolVersion: '2025-06-18' });
    ok(oh.status === 401 && /resource_metadata=/.test(oh.h.get('www-authenticate') || ''), '/mcp ohne Token: 401 mit WWW-Authenticate');
    const fa = await rpc('dpm_' + crypto.randomBytes(32).toString('base64url'), 'initialize', {});
    ok(fa.status === 401, '/mcp mit erfundenem Token: 401');

    /* Registrierung */
    const bad = await json('/oauth2/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ client_name: 'x', redirect_uris: ['http://boese.example/cb'] }) });
    ok(bad.status === 400, 'Registrierung mit http-Rückleitung fremd: 400');
    const reg = await json('/oauth2/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ client_name: 'MCP-Prüfer', redirect_uris: [RUECK] }) });
    ok(reg.status === 201 && /^dpc_/.test(reg.j.client_id), 'Registrierung: 201 mit client_id');
    const clientId = reg.j.client_id; ids.clients.push(clientId);

    /* authorize */
    const falsch = await fetch(BASIS + '/oauth2/authorize?' + new URLSearchParams({ response_type: 'code', client_id: clientId, redirect_uri: 'https://anders.example/cb', code_challenge: 'x'.repeat(43), code_challenge_method: 'S256' }), { redirect: 'manual' });
    ok(falsch.status === 400, 'authorize mit nicht registrierter Rückleitung: 400, keine Weiterleitung');
    const ohnePkce = await fetch(BASIS + '/oauth2/authorize?' + new URLSearchParams({ response_type: 'code', client_id: clientId, redirect_uri: RUECK, state: 's1' }), { redirect: 'manual' });
    ok(ohnePkce.status === 302 && /error=invalid_request/.test(ohnePkce.headers.get('location') || '') && /state=s1/.test(ohnePkce.headers.get('location') || ''), 'authorize ohne PKCE: zurück mit invalid_request und state');
    const an = await anmelden(clientId);
    ok(an.status === 302 && an.loc.indexOf(BASIS + '/mcp-verbinden.html#a=') === 0 && !!an.anfrage, 'authorize: weiter zur Zustimmung in der App');
    const seite = await fetch(BASIS + '/mcp-verbinden.html');
    ok(seite.status === 200 && /mcp-zugaenge/.test(await seite.text()), 'Zustimmungsseite wird ausgeliefert');

    /* Zustimmung (Dienst) + Token mit falschem Verifier: Code ist danach verbraucht */
    const e1 = await Z.erlauben(u1, an.anfrage, { bestimmungen: true });
    const code1 = new URL(e1.weiter).searchParams.get('code');
    ok(e1.ok && /^dpcode_/.test(code1 || '') && new URL(e1.weiter).searchParams.get('state'), 'Zustimmung: Rückleitung mit Code und state');
    ok((await Z.erlauben(u1, an.anfrage, { bestimmungen: true })).ok === false, 'dieselbe Anfrage lässt sich nicht zweimal erlauben');
    const t1 = await json('/oauth2/token', form({ grant_type: 'authorization_code', code: code1, redirect_uri: RUECK, client_id: clientId, code_verifier: 'falsch' + an.p.v }));
    ok(t1.status === 400 && t1.j.error === 'invalid_grant', 'Token mit falschem code_verifier: invalid_grant');
    const t1b = await json('/oauth2/token', form({ grant_type: 'authorization_code', code: code1, redirect_uri: RUECK, client_id: clientId, code_verifier: an.p.v }));
    ok(t1b.status === 400, 'Code nach Fehlversuch verbraucht (einmal)');

    const an2 = await anmelden(clientId);
    const e2 = await Z.erlauben(u1, an2.anfrage, { bestimmungen: true });
    const code2 = new URL(e2.weiter).searchParams.get('code');
    const t2 = await json('/oauth2/token', form({ grant_type: 'authorization_code', code: code2, redirect_uri: RUECK, client_id: clientId, code_verifier: an2.p.v }));
    ok(t2.status === 200 && /^dpm_/.test(t2.j.access_token) && /^dpmr_/.test(t2.j.refresh_token) && t2.j.expires_in === 3600, 'Token: Zugang 1 h und Erneuerung');
    const t2b = await json('/oauth2/token', form({ grant_type: 'authorization_code', code: code2, redirect_uri: RUECK, client_id: clientId, code_verifier: an2.p.v }));
    ok(t2b.status === 400, 'derselbe Code ein zweites Mal: abgewiesen');
    const tok = t2.j.access_token;
    const gesp = await query('SELECT count(*)::int AS n FROM mcp_tokens WHERE token_hash = $1', [tok]);
    ok(gesp.rows[0].n === 0, 'Token steht nicht im Klartext in der Datenbank');

    /* Vorschau-Sperre */
    const v0 = await rpc(tok, 'initialize', { protocolVersion: '2025-06-18' });
    /* release-1207 · seit mcp-frei-1 (04.12.2026) ist DealPilot für Claude für alle Kunden frei, die Vorschau-Sperre gibt es nicht mehr */
    ok(v0.status === 200 && v0.j.result && !v0.j.error, 'ohne Vorschau-Freigabe: initialize 200 (frei seit mcp-frei-1)');
    await query("INSERT INTO user_zusaetze (user_id, zusatz, aktiv, geaendert_von) VALUES ($1, 'vorschau', true, 'mcp-pruefer')", [u1]);
    const ini = await rpc(tok, 'initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'pruefer', version: '1' } });
    ok(ini.status === 200 && ini.j.result && ini.j.result.serverInfo.name === 'DealPilot' && ini.j.result.serverInfo.title === 'DealPilot', 'mit Freigabe: initialize, Name und Titel DealPilot');
    { const si = (ini.j.result || {}).serverInfo || {}; const ic = si.icons || [];
      ok(si.websiteUrl === 'https://dealpilot.immo' && ic.length >= 2 && ic.every((i) => i.src.indexOf(BASIS + '/assets/dp-logo-quadrat') === 0 && /^image\/(png|svg\+xml)$/.test(i.mimeType)) && !ic.some((i) => /dp-pwa|dp-symbol/.test(i.src)), 'initialize: websiteUrl und Logo ' + ic.map((i) => i.src.replace(BASIS, '')).join(', '));
      for (const i of ic) { const r = await fetch(i.src); const b = Buffer.from(await r.arrayBuffer()); ok(r.status === 200 && (i.mimeType === 'image/svg+xml' ? /^<svg[\s\S]*DealPilot/.test(b.toString('utf8')) : b.slice(1, 4).toString() === 'PNG'), 'Logo erreichbar (PNG bzw. SVG): ' + i.src.replace(BASIS, '') + ' (' + b.length + ' Byte)'); }
      ok(/info@dealpilot\.immo/.test(ini.j.result.instructions) && /(DealPilot-Paket|ab dem Paket)/.test(ini.j.result.instructions), 'Instruktionen: Kontakt und (Free) Weg zum DealPilot-Paket'); }
    const tlFrei = await rpc(tok, 'tools/list');
    /* v6400 · ansicht_rueckmeldung ist nur für Ansichten sichtbar, das Modell sieht es nicht */
    const namenFrei = (tlFrei.j.result && tlFrei.j.result.tools || []).filter((t) => !(t._meta && t._meta.ui && Array.isArray(t._meta.ui.visibility) && t._meta.ui.visibility.indexOf('model') < 0)).map((t) => t.name).sort();
    const IMMER = Object.keys(require('/app/src/services/mcpRechte').IMMER).sort().join(',');   /* v5990 · dazu integrationen_status, integration_einrichten */
    ok(namenFrei.join(',') === IMMER, 'Free (mcp_lesen false): nur die Werkzeuge aus IMMER, kein hub_ (' + namenFrei.join(', ') + ')');
    const gesp2 = await werkzeug(tok, 'objekte_liste');
    ok(gesp2.isError === true || (gesp2.erg && gesp2.erg.gesperrt === 'paket'), 'Free: objekte_liste beim Aufruf gesperrt');
    await query("INSERT INTO plan_trials (user_id, granted_plan, expires_at) VALUES ($1, 'pro', NOW() + interval '1 day')", [u1]);
    info('Prüfkonto bekommt für den Rest des Laufs eine Pro-Testphase (plan_trials, wird mit dem Konto gelöscht)');
    const no = await fetch(BASIS + '/mcp', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok }, body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) });
    ok(no.status === 202, 'Hinweis notifications/initialized: 202 ohne Inhalt');
    const tl = await rpc(tok, 'tools/list');
    const namen = (tl.j.result && tl.j.result.tools || []).map((t) => t.name);
    ok(namen.length > 30 && namen.indexOf('schnellcheck') >= 0 && namen.indexOf('pdf_erstellen') >= 0 && !namen.some((x) => /loesch|delete/i.test(x)), 'tools/list (Pro): ' + namen.length + ' Werkzeuge, kein Löschen');
    ok(!namen.some((x) => /^hub_/.test(x) && IMMER.split(',').indexOf(x) < 0), 'tools/list ohne HUB_MCP_SECRET: kein hub_-Werkzeug außer den Linien aus IMMER (v6180)');   /* release-1207 */

    /* Werkzeuge am echten Kern */
    const li = await werkzeug(tok, 'objekte_liste');
    const liText = JSON.stringify(li.erg || {});
    ok(li.erg && liText.indexOf('Prüferweg') >= 0 && liText.indexOf('Fremdstraße') < 0, 'objekte_liste: eigenes Objekt ja, fremdes nein');
    const fr = await werkzeug(tok, 'objekt_lesen', { id: o2 });
    ok(fr.erg && JSON.stringify(fr.erg).indexOf('Fremdstraße') < 0 && (fr.erg.gefunden === false || fr.erg.ok === false || fr.erg.fehler || fr.erg.rueckfrage), 'objekt_lesen mit fremder id: nichts vom fremden Objekt');
    const scOhne = await werkzeug(tok, 'schnellcheck', { kaufpreis: 480000, nettokaltmiete_monat: 3150, plz: '32052', zins: 3.8, tilgung: 2 });
    ok(scOhne.erg && scOhne.erg.ok === true && scOhne.erg.quickcheck.score == null && /Bewirtschaftung/.test(scOhne.erg.hinweis), 'schnellcheck ohne Bewirtschaftung: Kennzahlen, aber kein Score und die Rückfrage (nichts angenommen)');
    const sc = await werkzeug(tok, 'schnellcheck', { kaufpreis: 480000, nettokaltmiete_monat: 3150, wohnflaeche: 420, plz: '32052', objektart: 'MFH', zins: 3.8, tilgung: 2, eigenkapital_quote: 20, bewirtschaftung_prozent_der_miete: 16 });
    ok(sc.erg && sc.erg.ok === true && sc.erg.kennzahlen && sc.erg.kennzahlen.bruttorendite > 0 && sc.erg.quickcheck && sc.erg.quickcheck.score != null, 'schnellcheck: Kennzahlen und Score (' + (sc.erg && sc.erg.quickcheck && sc.erg.quickcheck.score) + ' ' + (sc.erg && sc.erg.quickcheck && sc.erg.quickcheck.stufe) + ')');
    const sc0 = await werkzeug(tok, 'schnellcheck', { kaufpreis: 480000 });
    ok(sc0.erg && sc0.erg.ok === false, 'schnellcheck ohne Miete: nichts gerechnet');
    const vor = await query('SELECT version, data FROM objects WHERE id = $1', [o1]);
    const ww = await werkzeug(tok, 'was_waere_wenn', { id: o1, aenderungen: { kaufpreis: 420000 } });
    ok(ww.erg && ww.erg.ok === true && ww.erg.vorher.kennzahlen.kaufpreis === 480000 && ww.erg.nachher.kennzahlen.kaufpreis === 420000, 'was_waere_wenn: vorher 480.000, nachher 420.000');
    const nach = await query('SELECT version, data FROM objects WHERE id = $1', [o1]);
    ok(nach.rows[0].version === vor.rows[0].version && nach.rows[0].data.kp === vor.rows[0].data.kp, 'was_waere_wenn speichert nichts (Version und Kaufpreis gleich)');
    const wwf = await werkzeug(tok, 'was_waere_wenn', { id: o2, aenderungen: { kaufpreis: 1 } });
    ok(wwf.erg && wwf.erg.gefunden === false, 'was_waere_wenn mit fremdem Objekt: nicht gefunden');
    const st = await werkzeug(tok, 'steuer_je_jahr', { id: o1 });
    ok(st.erg && st.erg.ok === true, 'steuer_je_jahr: Antwort (' + (st.erg && st.erg.leer ? 'noch leer' : 'mit Werten') + ')');
    const ab = await werkzeug(tok, 'ablage_liste', {});
    ok(ab.erg && ab.erg.ok === true && ab.erg.anzahl === 0, 'ablage_liste: Testkonto ohne Dateien');

    /* v5930 · Belege und Unterlagen nur mit dem Häkchen, Steuer-Checkliste (erfundene Daten am Testobjekt) */
    const zg = (await Z.liste(u1))[0];
    const zr = await query('SELECT dokumente_lesen, bestimmungen_am FROM mcp_zugaenge WHERE id = $1', [zg.id]);
    ok(zr.rows[0].dokumente_lesen === false && !!zr.rows[0].bestimmungen_am, 'Zugang: Unterlagen-Häkchen Vorgabe aus, Zeitpunkt der Bestätigung gespeichert');
    const ohneB = await Z.erlauben(u1, 'gibt-es-nicht', {});
    ok(ohneB.ok === false && ohneB.status === 400, 'Zustimmung ohne Pflicht-Häkchen: 400');
    await query("UPDATE objects SET data = data || $2::jsonb WHERE id = $1", [o1, JSON.stringify({ _deal_won: true, kaufdat: '2023-06-01', geb_ant: '78,5', afa_satz: '2',
      _jahre: { 2025: { nkm_j: 36000, steuer_status: 'erklaert' } },
      _dok_eingang: { herkunft: {}, verlauf: [], buchungen: [
        { jahr: 2025, feld: 'erhaltungsaufwand', betrag: 950.5, datei: 'Rechnung-Heizung.pdf', position: 'Austausch Umwälzpumpe, Herr Erik Beispiel vor Ort', aussteller: 'Erik Beispiel', datum: '12.01.2025', kategorie: 'Erhaltungsaufwand / Reparatur' },
        { jahr: 2025, feld: 'erhaltungsaufwand', betrag: 239.5, datei: 'Rechnung-Heizung.pdf', position: 'Anfahrt und Material', aussteller: 'Erik Beispiel', datum: '12.01.2025', kategorie: 'Erhaltungsaufwand / Reparatur' }] } })]);
    const d0 = await werkzeug(tok, 'belege_liste', { id: o1 });
    ok(d0.isError === true && /Einstellungen › Konto/.test(JSON.stringify(d0.erg || {})), 'belege_liste mit Häkchen aus: abgewiesen mit Weg zum Einschalten');
    const u0 = await werkzeug(tok, 'objekt_unterlagen', { id: o1 });
    ok(u0.isError === true, 'objekt_unterlagen mit Häkchen aus: abgewiesen');
    ok((await Z.dokumenteSetzen(u2, zg.id, true)).ok === false, 'fremdes Konto kann das Häkchen nicht setzen');
    ok((await Z.dokumenteSetzen(u1, zg.id, true)).dokumente_lesen === true, 'Häkchen nachträglich eingeschaltet');
    const d1 = await werkzeug(tok, 'belege_liste', { id: o1, jahr: 2025 });
    const j1 = d1.erg && d1.erg.jahre && d1.erg.jahre[0];
    const t1t = JSON.stringify(d1.erg || {});
    ok(!d1.isError && j1 && j1.gesamtsumme_brutto_eur === 1190 && j1.belege[0].posten.length === 2, 'belege_liste mit Häkchen: Posten und Summe 1.190 €');
    ok(t1t.indexOf('Erik Beispiel') < 0 && /\[Name \d+\]/.test(t1t), 'belege_liste: Aussteller und Name im Posten als Platzhalter');
    const dl1 = await werkzeug(tok, 'dokument_lesen', { id: o1, dokument: 'Rechnung-Heizung.pdf' });
    ok(!dl1.isError && dl1.erg.rechnung && dl1.erg.rechnung.summe_brutto_eur === 1190 && dl1.erg.volltext === null, 'dokument_lesen: Rechnung mit Summe, ehrlich ohne Volltext');
    const fremdD = await werkzeug(tok, 'dokument_lesen', { id: o2 });
    ok(fremdD.erg && fremdD.erg.gefunden === false, 'dokument_lesen mit fremdem Objekt: nicht gefunden');
    const skl = await werkzeug(tok, 'steuer_checkliste', { jahr: 2025 });
    const so = skl.erg && skl.erg.objekte && skl.erg.objekte[0];
    ok(!skl.isError && skl.erg.anzahl === 1 && so && so.id === o1 && ['rot', 'gelb', 'gruen'].indexOf(so.ampel) >= 0 && so.punkte.some((p) => p.punkt === 'Mieteinnahmen' && p.stand === 'erledigt'),
      'steuer_checkliste 2025: ein Bestandsobjekt, Ampel ' + (so && so.ampel) + ', Miete erledigt');
    info('Checkliste: ' + (so ? so.punkte.map((p) => p.punkt + '=' + p.stand).join(', ') : '-'));
    await Z.dokumenteSetzen(u1, zg.id, false);
    const k0 = await werkzeug(tok, 'marktbericht_abrufen', { id: o1, stufe: 1 });
    ok(k0.erg && k0.erg.nicht_ausgefuehrt === true, 'marktbericht_abrufen ohne bestaetigt: nicht ausgeführt');
    const k1 = await werkzeug(tok, 'marktbericht_abrufen', { id: o1, stufe: 1, bestaetigt: true });
    ok(k1.erg && k1.erg.nicht_ausgefuehrt === true, 'marktbericht_abrufen mit bestaetigt, ohne Preisansage: nicht ausgeführt');
    const mb = await query("SELECT count(*)::int AS n FROM kosten_freigaben WHERE user_id = $1", [u1]);
    ok(mb.rows[0].n === 0, 'keine Kostenfreigabe entstanden');
    const pdfA = await werkzeug(tok, 'pdf_erstellen', { art: 'investment' });
    ok(pdfA.erg && pdfA.erg.ok === false, 'pdf_erstellen ohne Objekt-id: abgewiesen');
    const pdf = await werkzeug(tok, 'pdf_erstellen', { art: 'kurz', id: o1 });
    if (pdf.erg && pdf.erg.ok) {
      const d = await fetch(pdf.erg.link);
      const buf = Buffer.from(await d.arrayBuffer());
      ok(d.status === 200 && /pdf/.test(d.headers.get('content-type') || '') && buf.slice(0, 4).toString() === '%PDF', 'pdf_erstellen: Link liefert ein PDF (' + Math.round(buf.length / 1024) + ' KB, ' + pdf.erg.sekunden + ' s)');
    } else {
      info('pdf_erstellen am leeren Testobjekt: ' + JSON.stringify(pdf.erg || pdf.roh).slice(0, 200));
      ok(pdf.erg && pdf.erg.ok === false && pdf.erg.hinweis, 'pdf_erstellen: ehrliche Meldung statt PDF');
    }
    const tot = await fetch(BASIS + '/mcp/datei/' + crypto.randomBytes(32).toString('base64url'));
    ok(tot.status === 404, 'erfundener Download-Link: 404');
    const unb = await werkzeug(tok, 'objekt_loeschen', { id: o1 });
    ok(unb.isError === true, 'unbekanntes Werkzeug (objekt_loeschen): Fehler');
    const noch = await query('SELECT count(*)::int AS n FROM objects WHERE id = $1', [o1]);
    ok(noch.rows[0].n === 1, 'Objekt steht noch');

    /* Protokoll ohne Inhalte */
    const pk = await query('SELECT werkzeug, ok, ms FROM mcp_protokoll WHERE user_id = $1', [u1]);
    const spalten = await query("SELECT column_name FROM information_schema.columns WHERE table_name = 'mcp_protokoll'");
    ok(pk.rowCount >= 8 && spalten.rows.every((c) => ['id', 'user_id', 'zugang_id', 'werkzeug', 'ok', 'ms', 'created_at'].indexOf(c.column_name) >= 0), 'Protokoll: ' + pk.rowCount + ' Aufrufe, nur wer, Werkzeug, wann, ok, Dauer');

    /* Erneuern rotierend */
    const er = await json('/oauth2/token', form({ grant_type: 'refresh_token', refresh_token: t2.j.refresh_token, client_id: clientId }));
    ok(er.status === 200 && er.j.access_token && er.j.access_token !== tok, 'Erneuern: neues Paar');
    const er2 = await json('/oauth2/token', form({ grant_type: 'refresh_token', refresh_token: t2.j.refresh_token, client_id: clientId }));
    ok(er2.status === 400, 'alter Erneuerungs-Token gilt nicht mehr (rotierend)');
    ok((await rpc(tok, 'ping')).status === 401, 'alter Zugangs-Token nach Erneuern: 401');
    const tok2 = er.j.access_token;
    ok((await rpc(tok2, 'ping')).status === 200, 'neuer Zugangs-Token: ping 200');

    /* Trennen */
    const zl = await Z.liste(u1);
    ok(zl.length === 1 && zl[0].client_name === 'MCP-Prüfer', 'Verbundene Apps: eine Verbindung');
    ok((await Z.trennen(u2, zl[0].id)).ok === false, 'fremdes Konto kann die Verbindung nicht trennen');
    ok((await Z.trennen(u1, zl[0].id)).ok === true, 'Trennen');
    ok((await rpc(tok2, 'ping')).status === 401, 'nach dem Trennen: 401');
    const er3 = await json('/oauth2/token', form({ grant_type: 'refresh_token', refresh_token: er.j.refresh_token, client_id: clientId }));
    ok(er3.status === 400, 'nach dem Trennen: keine Erneuerung');
  } catch (e) {
    console.log('ROT Ausnahme: ' + String((e && e.stack) || e).slice(0, 400));
  } finally {
    try {
      if (ids.users.length) await query('DELETE FROM users WHERE id = ANY($1::uuid[])', [ids.users]);
      if (ids.clients.length) await query('DELETE FROM mcp_clients WHERE client_id = ANY($1::text[])', [ids.clients]);
      const rest = await query("SELECT count(*)::int AS n FROM users WHERE email LIKE $1", ['%' + DOM]);
      ok(rest.rows[0].n === 0, 'aufgeräumt: keine Testkonten mehr');
    } catch (e) { console.log('ROT Aufräumen: ' + e.message); }
    console.log('ENDE');
    process.exit(0);
  }
})();
