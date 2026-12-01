'use strict';
/*
 * v5630 · Abmelden vom Newsletter ohne Anmeldung (signierter Link aus jeder Newsletter-Mail).
 *
 *   GET  /api/v1/public/newsletter/abmelden?u=<id>&t=<sig>   Seite mit EINEM Knopf „Abmelden“
 *   POST /api/v1/public/newsletter/abmelden?u=<id>&t=<sig>   meldet ab (auch One-Click nach RFC 8058)
 *   GET  …?vorschau=1                                          Hinweisseite für die Testmail im Admin
 *
 * Bewusst KEIN Abmelden schon beim GET: Virenscanner und Link-Vorschauen der
 * Mailprogramme rufen Links ab, ohne dass jemand klickt. Ein GET, der abmeldet,
 * würde Einwilligungen still löschen. Der Knopf auf der Seite ist der eine Klick,
 * das Mailprogramm selbst nutzt den POST über List-Unsubscribe-Post.
 */
const express = require('express');
const router = express.Router();
const newsletter = require('../services/newsletterService');

function _esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function seite(titel, inhalt) {
  return '<!doctype html><html lang="de"><head><meta charset="utf-8">'
    + '<meta name="viewport" content="width=device-width, initial-scale=1">'
    + '<meta name="robots" content="noindex">'
    + '<title>' + _esc(titel) + ' · DealPilot</title>'
    + '<style>body{margin:0;background:#FDFCFA;color:#141414;font:16px/1.55 Inter,system-ui,-apple-system,Segoe UI,Arial,sans-serif}'
    + '.k{max-width:520px;margin:12vh auto;padding:28px 26px;background:#fff;border:1px solid #E6DFCE;border-radius:16px}'
    + 'h1{font:700 26px/1.15 "Space Grotesk",Inter,Arial,sans-serif;margin:0 0 10px;letter-spacing:-.01em}'
    + 'p{margin:.5em 0;color:#3a3630}'
    + 'button{font:600 16px Inter,Arial,sans-serif;background:#050505;color:#E8CC7A;border:0;border-radius:11px;padding:13px 24px;cursor:pointer;margin-top:12px}'
    + 'a{color:#8d7430}.m{font-size:13px;color:#8a8473;margin-top:18px}</style></head>'
    + '<body><div class="k">' + inhalt + '</div></body></html>';
}

function _params(req) {
  const u = String((req.query && req.query.u) || '');
  const t = String((req.query && req.query.t) || '');
  return { u, t, ok: /^[0-9a-f-]{36}$/i.test(u) && newsletter.pruefeSignatur(u, t) };
}

router.get('/abmelden', (req, res) => {
  res.set('Cache-Control', 'no-store');
  if (req.query && req.query.vorschau) {
    return res.send(seite('Testmail', '<h1>Das ist eine Testmail</h1>'
      + '<p>In der echten Mail führt dieser Link jeden Empfänger zu seiner eigenen Abmeldung.</p>'));
  }
  const p = _params(req);
  if (!p.ok) {
    return res.status(400).send(seite('Link ungültig', '<h1>Der Link ist ungültig</h1>'
      + '<p>Melde dich in der App an und schalte die E-Mails unter Einstellungen ab, oder schreib uns an info@dealpilot.immo.</p>'));
  }
  res.send(seite('Abmelden', '<h1>Keine E-Mails mehr mit Neuigkeiten und Angeboten?</h1>'
    + '<p>Mit dem Knopf meldest du dich ab. Mails zu deinem Konto, etwa zur Anmeldung oder zu deinem Abo, bekommst du weiter.</p>'
    + '<form method="post" action="?u=' + encodeURIComponent(p.u) + '&amp;t=' + encodeURIComponent(p.t) + '">'
    + '<button type="submit">Abmelden</button></form>'));
});

router.post('/abmelden', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const p = _params(req);
  if (!p.ok) return res.status(400).send(seite('Link ungültig', '<h1>Der Link ist ungültig</h1>'));
  try {
    const oneClick = String(((req.body || {})['List-Unsubscribe']) || '') === 'One-Click';
    await newsletter.setzen({ userId: p.u, an: false, quelle: oneClick ? 'list_unsubscribe' : 'abmeldelink',
      userAgent: req.headers['user-agent'] });
    res.send(seite('Abgemeldet', '<h1>Du bist abgemeldet</h1>'
      + '<p>Du bekommst keine E-Mails mit Neuigkeiten und Angeboten mehr. Mails zu deinem Konto kommen weiter.</p>'
      + '<p class="m">Anders überlegt? In der App unter Einstellungen kannst du die E-Mails wieder einschalten.</p>'));
  } catch (e) {
    console.error('[newsletter] Abmelden fehlgeschlagen:', e.message);
    res.status(500).send(seite('Fehler', '<h1>Das hat nicht geklappt</h1>'
      + '<p>Bitte versuch es noch einmal oder schreib uns an info@dealpilot.immo.</p>'));
  }
});

module.exports = router;
