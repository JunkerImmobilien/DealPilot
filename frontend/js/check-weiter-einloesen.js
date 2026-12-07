/* ═══════════════════════════════════════════════════════════════════════
   check-weiter-einloesen.js · dc-weiter-1 (06.12.2026)
   Gegenstück zu landing/check-weiter.js: Deal-Check oder Haus-Check, in der Karte registriert oder angemeldet,
   kommt mit #weiter=<code> in die App (Code serverseitig, 10 Minuten, einmal, routes/checkWeiter.js).

   Läuft SYNCHRON vor dealcheck-uebernahme.js, auth.js und register-easter-egg.js (die das Fragment leeren):
     1. Code aus dem Fragment nehmen, Fragment sofort aus der Adresszeile.
     2. POST /auth/weiter-einloesen -> frisches JWT desselben Nutzers + Eingaben des Checks.
     3. Sitzung anlegen wie register-easter-egg.js (ji_token, ji_session), Frist der Bestätigung merken.
     4. Die Eingaben als #dc=1&… setzen (dealcheck-uebernahme.js prüft sie mit seinen Grenzen) und neu laden.
        sessionStorage dp_weiter_auto sagt dealcheck-uebernahme.js, dass das Objekt OHNE Rückfrage angelegt wird:
        der Nutzer hat in der Karte „In DealPilot weiter rechnen“ gewählt. Ein Link mit #dc=… allein legt nie
        ohne Rückfrage an.
   Geht etwas schief, steht eine Meldung da und der normale Anmeldeweg bleibt offen. Kein Zustand ohne Ausgang.
   ═══════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var m = null;
  try { m = /^#(?:.*&)?weiter=([A-Za-z0-9_-]{40,60})(?:&|$)/.exec(String(location.hash || '')); } catch (e) { m = null; }
  if (!m) return;
  var code = m[1];
  try { history.replaceState(history.state, '', location.pathname + location.search); } catch (e) {}

  var hinweis = null;
  function zeige(text, fehler) {
    function tun() {
      if (!hinweis) {
        hinweis = document.createElement('div');
        hinweis.id = 'dpWeiterHinweis';
        hinweis.setAttribute('role', 'status');
        hinweis.style.cssText = 'position:fixed;left:50%;top:18px;transform:translateX(-50%);z-index:2147483000;'
          + 'width:min(460px,calc(100vw - 32px));box-sizing:border-box;background:#0E0D0B;color:#F2EDE3;border-radius:12px;'
          + 'border:1px solid var(--wl-c9a84c, #C9A84C);box-shadow:0 12px 40px rgba(0,0,0,.4);padding:14px 16px;font:14px/1.45 Inter,system-ui,sans-serif';
        document.body.appendChild(hinweis);
      }
      hinweis.style.borderColor = fehler ? '#D8564C' : 'var(--wl-c9a84c, #C9A84C)';
      hinweis.textContent = text;
      if (fehler) setTimeout(function () { if (hinweis && hinweis.parentNode) hinweis.parentNode.removeChild(hinweis); hinweis = null; }, 9000);
    }
    if (document.body) tun(); else document.addEventListener('DOMContentLoaded', tun);
  }
  zeige('Dein Objekt wird übernommen …');

  fetch('/api/v1/auth/weiter-einloesen', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: code }) })
    .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { j._ok = r.ok; return j; }); })
    .then(function (d) {
      if (!d._ok || !d.token || !d.user) { zeige((d && d.error) || 'Der Link ging nicht. Bitte melde dich an.', true); return; }
      try {
        localStorage.setItem('ji_token', d.token);
        localStorage.setItem('ji_session', JSON.stringify({
          userId: d.user.id, email: d.user.email, name: d.user.name, role: d.user.role, mode: 'api',
          createdAt: d.user.created_at || new Date().toISOString(),
          expires: Date.now() + 7 * 24 * 60 * 60 * 1000
        }));
        sessionStorage.removeItem('dp_auth_flow');
        if (d.verifyDeadline) sessionStorage.setItem('dp_weiter_frist', JSON.stringify({ bis: d.verifyDeadline, mail: d.user.email }));
        sessionStorage.setItem('dp_weiter_auto', '1');
      } catch (e) {}
      var p = new URLSearchParams();
      p.set('dc', '1');
      var w = d.daten || {};
      Object.keys(w).forEach(function (k) { p.set(k, w[k]); });
      try { history.replaceState(history.state, '', location.pathname + location.search + '#' + p.toString()); } catch (e) {}
      location.reload();
    })
    .catch(function () { zeige('Keine Verbindung. Bitte melde dich an, dein Konto ist angelegt.', true); });

  /* Frist der E-Mail-Bestätigung nach dem Neuladen zeigen (wie register-easter-egg.js beim Erfolg) */
})();
(function () {
  'use strict';
  var f = null;
  try { f = JSON.parse(sessionStorage.getItem('dp_weiter_frist') || 'null'); } catch (e) { f = null; }
  if (!f || !f.bis) return;
  window.addEventListener('load', function () {
    try { sessionStorage.removeItem('dp_weiter_frist'); } catch (e) {}
    try { if (window.DealPilotVerifyFrist) window.DealPilotVerifyFrist.start(f.bis, f.mail); } catch (e) {}
  });
})();
