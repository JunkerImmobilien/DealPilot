'use strict';
/* mcp-unterlagen-pruefen.live.cjs · v7250
   Läuft IM Container dealpilot-backend auf STAGING (per stdin: docker exec -i -w /app dealpilot-backend node - < tools/mcp-unterlagen-pruefen.live.cjs).
   Echter Hochlade-Weg (unterlagen_hochladen mit neu true, Hochlade-Route, echte Auslese mit KI), dann akquise_expose mit einlesen_vorgang:
   Risiken und Sonderumlagen aus ALLEN Dateien, Quick-Check nur aus den Eckdaten, gehaltene Werte bei quickcheck_uebernehmen und
   akquise_anlegen (nur Vorschau, nichts angelegt). Exposé und WEG-Protokoll sind ERFUNDEN und werden hier als PDF gebaut.
   Testkonto @mcp-unterlagen-pruefer.dealpilot.test, im finally abgeräumt. Ausgabe „OK …“, „ROT …“, „INFO …“, „JSON …“. */
const crypto = require('crypto');
const { query } = require('/app/src/db/pool');
const jwt = require('/app/src/utils/jwt');
const RPC = require('/app/src/services/mcpRpc');
const ablage = require('/app/src/services/dateiAblage');
if (String(process.env.APP_URL || '').indexOf('staging') < 0) { console.log('ROT nicht Staging (APP_URL) - Abbruch'); console.log('ENDE'); process.exit(1); }
const BASIS = String(process.env.APP_URL).replace(/\/+$/, '');
const DOM = '@mcp-unterlagen-pruefer.dealpilot.test';
const ok = (b, t) => console.log((b ? 'OK ' : 'ROT ') + t);
const info = (t) => console.log('INFO ' + t);
const ids = { users: [], clients: [] };
/* ── Minimales PDF aus Textzeilen (eine Liste je Seite), WinAnsi ── */
function pdf(seiten) {
  const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  const objs = [];
  const kids = seiten.map((_, i) => (4 + i * 2) + ' 0 R').join(' ');
  objs.push('<< /Type /Catalog /Pages 2 0 R >>');
  objs.push('<< /Type /Pages /Kids [' + kids + '] /Count ' + seiten.length + ' >>');
  objs.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  seiten.forEach((zeilen, i) => {
    const inhalt = 'BT /F1 11 Tf 14 TL 50 790 Td ' + zeilen.map((z) => '(' + esc(z) + ') Tj T*').join(' ') + ' ET';
    objs.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ' + (5 + i * 2) + ' 0 R >>');
    objs.push('<< /Length ' + Buffer.byteLength(inhalt, 'latin1') + ' >>\nstream\n' + inhalt + '\nendstream');
  });
  let out = '%PDF-1.4\n'; const off = [];
  objs.forEach((o, i) => { off.push(Buffer.byteLength(out, 'latin1')); out += (i + 1) + ' 0 obj\n' + o + '\nendobj\n'; });
  const x = Buffer.byteLength(out, 'latin1');
  out += 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n' + off.map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('');
  out += 'trailer\n<< /Size ' + (objs.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + x + '\n%%EOF\n';
  return Buffer.from(out, 'latin1');
}
const EXPOSE = pdf([
  ['Expose', 'Helle Eigentumswohnung im 1. Obergeschoss', 'Objektanschrift: Musterweg 7, 33602 Bielefeld', 'Objektart: Eigentumswohnung',
    'Kaufpreis: 189.000 EUR', 'Wohnflaeche: ca. 70 m2', 'Zimmer: 3', 'Baujahr: 1975'],
  ['Vermietung', 'Die Wohnung ist vermietet. Nettokaltmiete: 540 EUR monatlich.', 'Hausgeld: 260 EUR monatlich', 'Energieeffizienzklasse: E', 'Kaeuferprovision: 3,57 % inkl. MwSt.']
]);
const WEG = pdf([
  ['Protokoll der ordentlichen Eigentuemerversammlung 2026', 'WEG Musterweg 7, 33602 Bielefeld', 'Datum der Versammlung: 12.05.2026',
    'Anwesend: 9 von 12 Einheiten, 742/1000 Miteigentumsanteile', 'TOP 1: Genehmigung der Jahresabrechnung 2025. Beschluss: angenommen.',
    'TOP 2: Wirtschaftsplan 2026. Hausgeld je Einheit im Mittel 270 EUR monatlich. Beschluss: angenommen.',
    'TOP 3: Erhaltungsruecklage. Stand zum 31.12.2025: 38.000 EUR.'],
  ['TOP 4: Sanierung der Fassade und Austausch der Fenster im Jahr 2027.', 'Kosten laut Angebot: 180.000 EUR fuer die Gemeinschaft.',
    'Finanzierung ueber eine Sonderumlage, faellig zum 01.03.2027, Verteilung nach Miteigentumsanteilen.',
    'Auf die Wohnung Nr. 4 (1. OG, 83/1000) entfallen 14.940 EUR.', 'Beschluss: angenommen mit 9 Ja-Stimmen.',
    'TOP 5: Feuchtigkeit im Keller, Gutachten wird eingeholt. Kosten noch offen.']
]);
async function json(pfad, opts) {
  const r = await fetch(BASIS + pfad, opts || {});
  let j = null; const t = await r.text(); try { j = JSON.parse(t); } catch (e) { j = { _text: t.slice(0, 200) }; }
  return { status: r.status, j: j };
}
const auth = (uid) => ({ Authorization: 'Bearer ' + jwt.sign({ userId: uid }) });
let rid = 0;
async function werkzeug(z, name, args) {
  const r = await RPC.bearbeiten({ jsonrpc: '2.0', id: ++rid, method: 'tools/call', params: { name: name, arguments: args || {} } }, z, BASIS);
  let erg = null; try { erg = JSON.parse(r.result.content[r.result.content.length - 1].text); } catch (e) { erg = r.result && r.result.structuredContent; }
  return { isError: r.result && r.result.isError, erg: erg || {}, text: r.result && r.result.content && r.result.content[0].text };
}
const warte = (ms) => new Promise((ok2) => setTimeout(ok2, ms));

(async () => {
  try {
    const r = await query("INSERT INTO users (email, password_hash, name, is_test_user, email_verified_at) VALUES ($1, 'pruefer-kein-login', 'Unterlagen Prüfer', true, now()) RETURNING id", ['a' + DOM]);
    const u1 = r.rows[0].id; ids.users.push(u1);
    await query("INSERT INTO plan_trials (user_id, granted_plan, expires_at) VALUES ($1, 'pro', NOW() + interval '1 day')", [u1]);
    await query("INSERT INTO user_zusaetze (user_id, zusatz, aktiv, geaendert_von) VALUES ($1, 'vorschau', true, 'mcp-unterlagen-pruefer')", [u1]);
    const cid = 'dpc_pruefer_' + crypto.randomBytes(6).toString('hex'); ids.clients.push(cid);
    await query("INSERT INTO mcp_clients (client_id, name) VALUES ($1, 'Unterlagen-Prüfer')", [cid]);
    const zr = await query("INSERT INTO mcp_zugaenge (user_id, client_id, client_name, dokumente_lesen, bestimmungen_am) VALUES ($1, $2, 'Unterlagen-Prüfer', true, now()) RETURNING id", [u1, cid]);
    const z1 = { user_id: u1, zugang_id: zr.rows[0].id, role: 'user', zustand: {}, dokumente_lesen: true };

    const h0 = await werkzeug(z1, 'unterlagen_hochladen', { neu: true });
    const h = h0.erg.naechster_aufruf ? await werkzeug(z1, h0.erg.naechster_aufruf.name, h0.erg.naechster_aufruf.arguments) : h0;
    const token = h.erg && h.erg.link ? h.erg.link.split('#t=')[1] : null;
    ok(!!token, 'Hochlade-Link (neu true) nach der Rückfrage');
    const fd = new FormData();
    fd.append('dateien', new Blob([EXPOSE], { type: 'application/pdf' }), 'Expose-Musterweg-7.pdf');
    fd.append('dateien', new Blob([WEG], { type: 'application/pdf' }), 'WEG-Protokoll-2026.pdf');
    const p = await json('/api/v1/mcp-einlesen/' + token + '/dateien', { method: 'POST', headers: auth(u1), body: fd });
    ok(p.status === 202, 'Hochladen über die echte Route: ' + p.status);
    let st = null; const t0 = Date.now();
    for (let i = 0; i < 90; i++) { st = await json('/api/v1/mcp-einlesen/' + token, { headers: auth(u1) }); if (st.j.status === 'fertig' || st.j.status === 'fehler') break; await warte(2000); }
    ok(st.j.status === 'fertig', 'gelesen in ' + Math.round((Date.now() - t0) / 1000) + ' s: ' + (st.j.dateien || []).map((d) => d.art + (d.gelesen ? ' (' + d.felder + ' Werte)' : '')).join(', '));

    const ex = await werkzeug(z1, 'akquise_expose', { einlesen_vorgang: h.erg.vorgang, angaben: { nicht_umlagefaehig_prozent: 35, zins: 3.8 } });
    const e = ex.erg;
    info('akquise_expose ok=' + e.ok + ' vorgang=' + e.vorgang);
    ok((e.sonderumlagen || []).length >= 1, 'Sonderumlage aus dem WEG-Protokoll erkannt');
    ok(/2027/.test(e.chancen_und_risiken || ''), 'Text nennt die Sonderumlage 2027');
    ok((e.risiken || []).concat(e.sonderumlagen || []).some((x) => /Datei 2/.test(x.datei || '')), 'Hinweise auch aus Datei 2 (Risiko oder Sonderumlage, die KI nennt das Kellerrisiko nicht jedes Mal)');
    const qe = (e.quickcheck || {}).eingaben || {};
    ok(e.quickcheck && e.quickcheck.gerechnet && Number(qe.kaufpreis) === 189000 && Number(qe.nettokaltmiete_monat) === 540, 'Quick-Check rechnet mit den Eckdaten des Exposés (189.000 €, 540 €)');
    console.log('JSON ' + JSON.stringify({ chancen_und_risiken: e.chancen_und_risiken, sonderumlagen: e.sonderumlagen, risiken: e.risiken,
      quickcheck: e.quickcheck && { score: e.quickcheck.score, stufe: e.quickcheck.stufe, eingaben: qe, hausgeld_monat: qe.hausgeld_monat },
      weitere_angaben: (e.weitere_angaben || []).slice(0, 12) }));

    /* Übernahme: nur Vorschau, nichts angelegt */
    const qa = await werkzeug(z1, 'quickcheck_uebernehmen', Object.assign({ akquise_vorgang: e.vorgang }, { kaufpreis: qe.kaufpreis, nettokaltmiete_monat: qe.nettokaltmiete_monat,
      wohnflaeche: qe.wohnflaeche, plz: qe.plz, ort: qe.ort, objektart: qe.objektart, baujahr: qe.baujahr }));
    if (qa.erg.vorschau && qa.erg.vorschau.ergebnis) qa.erg = qa.erg.vorschau.ergebnis;   /* Rückfrage-Hülle der Bestätigung */
    ok((qa.erg.aus_unterlagen || []).length > 0, 'quickcheck_uebernehmen: Rückfrage mit ' + (qa.erg.aus_unterlagen || []).length + ' gehaltenen Werten');
    ok(qa.erg.felder && qa.erg.felder.kp === String(qe.kaufpreis), 'Kaufpreis bleibt der des Quick-Checks');
    const aa = await werkzeug(z1, 'akquise_anlegen', { vorgang: e.vorgang });
    if (aa.erg.vorschau && aa.erg.vorschau.ergebnis) aa.erg = Object.assign({ frage: aa.erg.frage }, aa.erg.vorschau.ergebnis);
    /* v7260 · Sonderumlage über die Kette der App ins Objekt (weg_su), alt/neu mit Fundstelle */
    const suQ = (qa.erg.sonderumlagen && qa.erg.sonderumlagen.neu) || [], suA = (aa.erg.sonderumlagen && aa.erg.sonderumlagen.neu) || [];
    ok(suQ.some((x) => x.betrag === 14940 && x.jahr === 2027 && /Datei 2/.test(x.fundstelle || '')), 'quickcheck_uebernehmen: Sonderumlage 14.940 € (2027) mit Fundstelle Datei 2 in der Rückfrage');
    ok(suA.some((x) => x.betrag === 14940 && x.jahr === 2027 && /Datei 2/.test(x.fundstelle || '')) && /Sonderumlage/.test(aa.erg.bestaetigungsfrage || aa.erg.frage || ''),
      'akquise_anlegen: Sonderumlage in der Vorschau und in der Frage');
    console.log('INFO Hausgeld-Hinweise: ' + JSON.stringify((aa.erg.hausgeld_hinweise || []).concat(qa.erg.hausgeld_hinweise || [])));
    console.log('JSON ' + JSON.stringify({ quickcheck_uebernehmen: { aus_unterlagen: qa.erg.aus_unterlagen, abweichend_in_unterlagen: qa.erg.abweichend_in_unterlagen, regel: qa.erg.regel, sonderumlagen: qa.erg.sonderumlagen },
      akquise_anlegen: { wuerde_schreiben: aa.erg.wuerde_schreiben, uebersprungen: aa.erg.uebersprungen, regel: aa.erg.regel_bei_widerspruch, sonderumlagen: aa.erg.sonderumlagen, frage: aa.erg.bestaetigungsfrage || aa.erg.frage } }));
    const n = await query('SELECT count(*)::int AS n FROM objects WHERE user_id = $1', [u1]);
    ok(n.rows[0].n === 0, 'nichts angelegt (nur Vorschauen)');
  } catch (err) { console.log('ROT Ausnahme: ' + (err && err.stack || err)); }
  finally {
    try {
      for (const u of ids.users) { try { await ablage.kontoLeeren(u); } catch (e) { /* */ } }
      if (ids.users.length) await query('DELETE FROM users WHERE id = ANY($1::uuid[])', [ids.users]);
      if (ids.clients.length) await query('DELETE FROM mcp_clients WHERE client_id = ANY($1::text[])', [ids.clients]);
      const rest = await query('SELECT count(*)::int AS n FROM users WHERE email LIKE $1', ['%' + DOM]);
      ok(rest.rows[0].n === 0, 'aufgeräumt');
    } catch (e) { console.log('ROT Aufräumen: ' + e.message); }
    console.log('ENDE');
    process.exit(0);
  }
})();
