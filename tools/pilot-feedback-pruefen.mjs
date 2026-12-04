#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════════
   tools/pilot-feedback-pruefen.mjs — pilot-eins-1 · Support und Feedback aus dem Piloten landen in der bisherigen Ablage

   Marcel 06.12.2026: „Support-Tickets wie immer ins Ticket-System und melden, wenn was dort ist. Und auch Feedback über den
   Pilot, mit den Fragen und allem und den Bewertungen.“

   Der Pilot bettet das VORHANDENE Formular ein (feedback-modal.js), es sendet wie bisher an POST /api/v1/feedback
   (backend/src/routes/feedback.js). Dieser Prüfer läuft NUR auf Staging, im Container dealpilot-backend, gegen die echte
   Route und die echte Datenbank:
     · legt ein Testkonto @pilot-pruefer.dealpilot.test an und meldet sich mit einem echten Token an
     · Problem melden (type support, Kategorie, Text, ein Bild, Diagnose) → eine Zeile in support_tickets mit user_id,
       ticket_messages mit dem Text, ticket_attachments mit dem Bild, KI-Einstufung angestoßen (ohne echten KI-Aufruf)
     · Feedback (type feedback, Gesamtwertung, acht Kriterien, Text) → eine Zeile in feedback_entries mit Wertung und Kriterien
     · die Meldung an Marcel löst aus: mailerService.sendMail an SUPPORT_MAIL_TO bzw. FEEDBACK_MAIL_TO mit Betreff
       „[DealPilot Support]“ bzw. „[DealPilot Feedback]“ (abgefangen, NICHT versendet), Bestätigung an die Testadresse
     · räumt alles ab (Tickets, Nachrichten, Anhänge samt Dateien, Feedback, Testkonto) und prüft, dass nichts übrig ist
   Aufruf:  node tools/pilot-feedback-pruefen.mjs --live      RC=0 sauber
   ═══════════════════════════════════════════════════════════════════════ */
import { spawnSync } from 'node:child_process';

if (!process.argv.includes('--live')) { console.log('Nur mit --live (Staging, Container dealpilot-backend).'); process.exit(2); }
const server = (process.argv.find((a) => a.startsWith('--server=')) || '--server=root@116.203.214.11').slice(9);
if (server !== 'root@116.203.214.11') { console.log('ROT: --live nur gegen Staging (116.203.214.11)'); process.exit(1); }

const code = String.raw`
const express = require('express');
const fs = require('fs');
const pool = require('./src/db/pool');
const jwt = require('./src/utils/jwt');
const mailer = require('./src/services/mailerService');
const einstufung = require('./src/services/supportEinstufung');
let n = 0, fehler = 0;
const ok = (b, t) => { n++; if (!b) fehler++; console.log((b ? '  ok  ' : '  ROT ') + t); };
const mails = [], bestaet = [], eingestuft = [];
mailer.sendMail = async (o) => { mails.push(o); return { dryRun: true }; };
mailer.sendConfirmation = async (to, c) => { bestaet.push({ to, c }); return { dryRun: true }; };
einstufung.einstufenImHintergrund = (id) => { eingestuft.push(id); };
(async () => {
  const email = 'pilot-' + Date.now() + '@pilot-pruefer.dealpilot.test';
  let uid = null, server = null;
  try {
    uid = (await pool.query("INSERT INTO users (email, password_hash, name) VALUES ($1, 'x', 'Pilot Prüfer') RETURNING id", [email])).rows[0].id;
    const token = jwt.sign({ userId: uid, email });
    const app = express();
    app.use('/api/v1/feedback', require('./src/routes/feedback'));
    server = app.listen(0);
    const port = server.address().port;
    const url = 'http://127.0.0.1:' + port + '/api/v1/feedback';
    const diag = JSON.stringify({ user_email: email, url: '/', version: 'pilot-eins-1', quelle: 'Pilot' });
    /* 1x1-PNG als Bildanhang */
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

    console.log('1  Problem melden');
    const fd = new FormData();
    fd.append('type', 'support'); fd.append('category', 'bug');
    fd.append('message', 'Pilot-Prüfer: Der PDF-Export funktioniert nicht'); fd.append('contact_email', email);
    fd.append('diagnostics', diag); fd.append('overall_rating', '0'); fd.append('criteria', '{}');
    fd.append('screenshots', new Blob([png], { type: 'image/png' }), 'bild.png');
    const r1 = await fetch(url, { method: 'POST', headers: { Authorization: 'Bearer ' + token }, body: fd });
    const j1 = await r1.json().catch(() => ({}));
    ok(r1.status === 200 && j1.success === true && j1.type === 'support', 'POST /api/v1/feedback (support) → 200 ' + JSON.stringify(j1));
    const t = (await pool.query('SELECT id, user_id, contact_email, category, subject, diagnose FROM support_tickets WHERE contact_email = $1', [email])).rows;
    ok(t.length === 1 && t[0].user_id === uid, 'eine Zeile in support_tickets, am Testkonto (user_id)');
    const tid = t[0] && t[0].id;
    const m = tid ? (await pool.query("SELECT body FROM ticket_messages WHERE ticket_id = $1 AND sender = 'user'", [tid])).rows : [];
    ok(m.length === 1 && /PDF-Export funktioniert nicht/.test(m[0].body), 'ticket_messages trägt den Text der Meldung');
    const a = tid ? (await pool.query('SELECT id, path, mime FROM ticket_attachments WHERE ticket_id = $1', [tid])).rows : [];
    ok(a.length === 1 && /^image\//.test(a[0].mime), 'ticket_attachments trägt das Bild (' + (a[0] ? a[0].mime : 'keins') + ')');
    ok(eingestuft.indexOf(tid) >= 0, 'KI-Einstufung für das Ticket angestoßen (Fehler-Backlog), hier ohne echten KI-Aufruf');
    const ms = mails.find((x) => /^\[DealPilot Support\]/.test(x.subject));
    ok(!!ms && ms.to === (process.env.SUPPORT_MAIL_TO || 'support@dealpilot.immo') && /PDF-Export/.test(ms.text || '') && (ms.attachments || []).some((x) => /png|bild/.test(x.filename || x.contentType || '')),
      'Meldung an Marcel löst aus: Mail an ' + (ms ? ms.to : '?') + ', Betreff „' + (ms ? ms.subject : '') + '“, mit Bild (abgefangen, nicht versendet)');
    ok(bestaet.some((b) => b.to === email && b.c.kind === 'support'), 'Bestätigung an den Absender ausgelöst (Testadresse, abgefangen)');

    console.log('2  Feedback geben');
    const crit = { ux: 5, workflow: 4, onboarding: 3, kpis: 5, score: 4, pdf: 2, ai: 3, performance: 5 };
    const fd2 = new FormData();
    fd2.append('type', 'feedback'); fd2.append('overall_rating', '4'); fd2.append('criteria', JSON.stringify(crit));
    fd2.append('message', 'Pilot-Prüfer: Feedback aus dem Piloten'); fd2.append('contact_email', email); fd2.append('diagnostics', diag);
    const r2 = await fetch(url, { method: 'POST', headers: { Authorization: 'Bearer ' + token }, body: fd2 });
    const j2 = await r2.json().catch(() => ({}));
    ok(r2.status === 200 && j2.type === 'feedback', 'POST /api/v1/feedback (feedback) → 200');
    const f = (await pool.query('SELECT id, user_id, overall_rating, criteria, message FROM feedback_entries WHERE contact_email = $1', [email])).rows;
    const kr = f[0] && (typeof f[0].criteria === 'string' ? JSON.parse(f[0].criteria) : f[0].criteria);
    ok(f.length === 1 && f[0].user_id === uid && Number(f[0].overall_rating) === 4, 'eine Zeile in feedback_entries mit Gesamtwertung 4 am Testkonto');
    ok(!!kr && Object.keys(crit).every((k) => Number(kr[k]) === crit[k]), 'alle acht Kriterien-Bewertungen gespeichert ' + JSON.stringify(kr));
    ok((await pool.query('SELECT count(*)::int AS n FROM support_tickets WHERE contact_email = $1', [email])).rows[0].n === 1, 'Feedback legt kein Ticket an');
    const mf = mails.find((x) => /^\[DealPilot Feedback\] 4/.test(x.subject));
    ok(!!mf && mf.to === (process.env.FEEDBACK_MAIL_TO || 'info@dealpilot.immo'), 'Meldung an Marcel löst aus: Mail an ' + (mf ? mf.to : '?') + ', Betreff „' + (mf ? mf.subject : '') + '“ (abgefangen)');
  } catch (e) { ok(false, 'Fehler: ' + (e && e.stack || e)); }
  finally {
    console.log('3  Abräumen');
    try {
      const ids = (await pool.query('SELECT id FROM support_tickets WHERE contact_email = $1', [email])).rows.map((x) => x.id);
      for (const id of ids) {
        const at = (await pool.query('SELECT path FROM ticket_attachments WHERE ticket_id = $1', [id])).rows;
        at.forEach((x) => { try { if (x.path) fs.unlinkSync(x.path); } catch (e) {} });
        await pool.query('DELETE FROM ticket_attachments WHERE ticket_id = $1', [id]);
        await pool.query('DELETE FROM ticket_messages WHERE ticket_id = $1', [id]);
        await pool.query('DELETE FROM support_tickets WHERE id = $1', [id]);
      }
      await pool.query('DELETE FROM feedback_entries WHERE contact_email = $1', [email]);
      if (uid) await pool.query('DELETE FROM users WHERE id = $1', [uid]);
      const rest = (await pool.query('SELECT (SELECT count(*) FROM support_tickets WHERE contact_email = $1) + (SELECT count(*) FROM feedback_entries WHERE contact_email = $1) + (SELECT count(*) FROM users WHERE email = $1) AS n', [email])).rows[0].n;
      ok(Number(rest) === 0, 'Testkonto, Ticket, Nachricht, Anhang und Feedback abgeräumt');
    } catch (e) { ok(false, 'Abräumen: ' + e.message); }
    if (server) server.close();
    console.log('\n' + (fehler ? 'ROT  ' + fehler + ' von ' + n : 'sauber  ' + n + ' Punkte'));
    process.exit(fehler ? 1 : 0);
  }
})();
`;
const r = spawnSync('ssh', [server, 'docker exec -i -w /app dealpilot-backend node -'], { input: code, encoding: 'utf8', timeout: 180000 });
process.stdout.write((r.stdout || '').split('\n').filter((z) => !/^\[mailer|^\[feedback/.test(z)).join('\n'));
if (r.stderr) process.stderr.write(r.stderr.split('\n').filter((z) => z && !/ExperimentalWarning|DeprecationWarning/.test(z)).slice(0, 10).join('\n') + '\n');
process.exit(r.status == null ? 1 : r.status);
