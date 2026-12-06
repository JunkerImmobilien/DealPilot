/* ═══════════════════════════════════════════════════════════════════════
   check-weiter.js · dc-weiter-1 (06.12.2026)
   „In DealPilot weiter rechnen“ mit Registrierung bzw. Anmeldung IN der Karte, für Deal-Check (Zum Vermieten)
   und Haus-Check (Selbst nutzen), auf dealpilot.immo und eingebettet auf junker-immobilien.io.

   Marcel 06.12.2026: „Neben dem Button Kaufen soll dann ‚In DealPilot weiter rechnen‘ stehen, und mit Klick darauf
   wird in der Karte die Anmeldung bzw. Registrierung angezeigt. Ich möchte damit Kunden binden. Man soll auch wieder
   zurück zum Score kommen.“

   ABLAUF
   1. Deal-Check: der vorhandene Knopf #dcLos (dp2-dealcheck.js) öffnet jetzt die Anmeldung in der Karte. Sein href
      (App mit #dc=…) bleibt der Rückfall ohne Skript und für die Anmeldung mit zweitem Faktor, falls die scheitert.
      Haus-Check: neben „Haus-Check kaufen“ (#hcKaufen, haus-check-kauf.js) steht ein zweiter Knopf #hcWeiter.
   2. Die Rückseite der Karte bekommt .cw-auf: alles außer der Anmeldung ist ausgeblendet (nicht entfernt).
      „Zurück zum Ergebnis“ nimmt die Klasse weg, Score, Ring und Eingaben stehen unverändert da.
   3. Registrieren über POST /auth/register-with-verify, dieselben Pflichtfelder, dieselbe Zustimmung (AGB,
      Datenschutzerklärung, Nutzungshinweise, Wortlaut der App aus js/register-easter-egg.js), dasselbe Honigtopf-Feld,
      dieselbe Bremse (5 je Stunde). Anmelden über POST /auth/login, mit zweitem Faktor über /auth/2fa/verify-login.
      Keine zweite Registrierungslogik.
   4. Mit dem Token: POST /auth/weiter-uebergabe legt die Eingaben serverseitig ab (Code, 10 Minuten, einmal,
      routes/checkWeiter.js). Weiter mit app.dealpilot.immo/#weiter=<code>: auf dealpilot.immo im selben Tab, in der
      Einbettung als Link in einem neuen Tab (kein Cookie, kein Speicher im fremden Rahmen nötig, das Token liegt nur
      im Speicher dieser Seite). Die App löst den Code ein und legt das Objekt an (js/check-weiter-einloesen.js,
      js/dealcheck-uebernahme.js).
   Keine Zählung, kein Tracking, kein Pop-up.
   ═══════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (window.DpCheckWeiter) return;
  var host = location.hostname;
  var STAGING = /staging/.test(host);
  var APP = /^app\./.test(host) || host === 'localhost' ? location.origin : (STAGING ? 'https://app.staging.dealpilot.immo' : 'https://app.dealpilot.immo');
  var API = APP + '/api/v1';
  var EINGEBETTET = function () { return window._dpDcEinbettung === true; };
  var LEGAL_JS = APP + '/js/legal.js?v=v4810';   /* Buster wie frontend/index.html */

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function zahl(id) { var e = $(id); if (!e) return null; var v = String(e.value || '').trim(); if (!v) return null; var n = Number(v.replace(/\./g, '').replace(',', '.')); return isFinite(n) && n > 0 ? n : null; }
  function dez(id) { var e = $(id); if (!e) return null; var v = String(e.value || '').trim().replace(',', '.'); var n = parseFloat(v); return v && isFinite(n) ? n : null; }
  function quelle() { try { var q = sessionStorage.getItem('dp_quelle'); return q && /^[a-z0-9-]{1,20}$/.test(q) ? q : undefined; } catch (e) { return undefined; } }

  /* ── Stil (DealPilot, Gold nur über Whitelabel-Tokens) ─────────────── */
  var css = document.createElement('style');
  css.id = 'cw-css';
  css.textContent =
    '#dcErg.cw-auf>:not(.cw-panel),#egHinten.cw-auf>:not(.cw-panel){display:none!important}' +
    '#dcErg:not(.cw-auf)>.cw-panel,#egHinten:not(.cw-auf)>.cw-panel{display:none!important}' +
    '.cw-panel{box-sizing:border-box;width:100%;max-width:100%;padding:2px 0 4px;color:#F2EDE3;font:400 13px/1.5 Inter,system-ui,sans-serif;text-align:left}' +
    '.cw-panel *{box-sizing:border-box}' +
    '.cw-zur{display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:8px 14px;margin:0 0 12px;border-radius:10px;cursor:pointer;' +
      'border:1px solid color-mix(in srgb,var(--wl-c9a84c,#C9A84C) 55%,transparent);background:rgba(255,255,255,.04);color:#FDFCFA;font:600 13px Inter,system-ui,sans-serif}' +
    '.cw-zur:hover,.cw-zur:focus-visible{border-color:var(--wl-c9a84c,#C9A84C);outline:none}' +
    '.cw-eye{font:600 10px/1.2 "JetBrains Mono",monospace;letter-spacing:.14em;text-transform:uppercase;color:var(--wl-c9a84c,#C9A84C);margin:0 0 4px}' +
    '.cw-titel{font:600 18px/1.25 "Space Grotesk",Inter,sans-serif;color:#FDFCFA;margin:0 0 4px}' +
    '.cw-sub{margin:0 0 12px;color:rgba(236,230,214,.72);font-size:12.5px}' +
    '.cw-sub b{color:#FDFCFA;font-weight:600}' +
    '.cw-reiter{display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:4px;border-radius:11px;background:rgba(255,255,255,.05);margin:0 0 12px}' +
    '.cw-reiter button{appearance:none;border:0;border-radius:8px;padding:9px 6px;min-height:38px;cursor:pointer;background:transparent;color:rgba(236,230,214,.7);font:600 12.5px Inter,system-ui,sans-serif}' +
    '.cw-reiter button[aria-selected="true"]{background:color-mix(in srgb,var(--wl-c9a84c,#C9A84C) 16%,transparent);color:#FDFCFA;box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--wl-c9a84c,#C9A84C) 55%,transparent)}' +
    '.cw-f{display:block;margin:0 0 9px}' +
    '.cw-f>span{display:block;font:600 10.5px/1.3 "JetBrains Mono",monospace;letter-spacing:.08em;text-transform:uppercase;color:rgba(236,230,214,.62);margin:0 0 4px}' +
    '.cw-in{position:relative}' +
    '.cw-f input{width:100%;min-width:0;height:42px;padding:0 12px;border-radius:9px;border:1px solid rgba(242,237,227,.18);background:rgba(0,0,0,.35);color:#FDFCFA;font:500 15px Inter,system-ui,sans-serif}' +
    '.cw-f input:focus{outline:none;border-color:var(--wl-c9a84c,#C9A84C)}' +
    '.cw-f .cw-pw{padding-right:46px}' +
    '.cw-auge{position:absolute;right:4px;top:4px;width:36px;height:34px;border:0;background:transparent;color:rgba(236,230,214,.6);cursor:pointer;border-radius:7px}' +
    '.cw-auge[aria-pressed="true"]{color:var(--wl-c9a84c,#C9A84C)}' +
    '.cw-hp{position:absolute!important;left:-9999px!important;width:1px!important;height:1px!important;opacity:0!important}' +
    '.cw-ok{display:flex;gap:9px;align-items:flex-start;margin:4px 0 8px;font-size:12px;line-height:1.5;color:rgba(236,230,214,.82);cursor:pointer}' +
    '.cw-ok input{width:17px;height:17px;margin:1px 0 0;flex:0 0 17px;accent-color:var(--wl-c9a84c,#C9A84C)}' +
    '.cw-ok a,.cw-panel .cw-link{color:var(--wl-c9a84c,#C9A84C);text-decoration:underline;background:none;border:0;padding:0;font:inherit;cursor:pointer}' +
    '.cw-hinw{margin:0 0 10px;padding:10px 12px;border-radius:9px;background:rgba(255,255,255,.04);font-size:11.5px;line-height:1.5;color:rgba(236,230,214,.75);max-height:220px;overflow:auto}' +
    '.cw-hinw h5{margin:8px 0 2px;font:600 12px Inter,sans-serif;color:#FDFCFA}' +
    '.cw-los{display:flex;width:100%;align-items:center;justify-content:center;gap:8px;min-height:46px;margin:6px 0 0;padding:12px 16px;border:0;border-radius:11px;cursor:pointer;text-decoration:none;' +
      'background:linear-gradient(110deg,var(--wl-e8cc7a,#E8CC7A),var(--wl-c9a84c,#C9A84C) 55%,var(--wl-b8932f,#b8932f));color:#050505;font:700 14.5px "Space Grotesk",Inter,sans-serif;text-align:center}' +
    '.cw-los[disabled]{opacity:.45;cursor:not-allowed}' +
    '.cw-fehler{margin:8px 0 0;padding:9px 12px;border-radius:9px;border-left:3px solid #D8564C;background:rgba(216,86,76,.1);color:#F4C7C2;font-size:12.5px}' +
    '.cw-gut{margin:0 0 10px;padding:10px 12px;border-radius:9px;border-left:3px solid #3FA56C;background:rgba(63,165,108,.1);color:#DDF2E5;font-size:12.5px}' +
    '.cw-klein{margin:10px 0 0;font-size:11px;line-height:1.5;color:rgba(236,230,214,.55);text-align:center}' +
    '.cw-zeile{display:flex;justify-content:space-between;align-items:center;gap:10px;margin:2px 0 6px;font-size:12px}' +
    '.hc-kauf button#hcWeiter{background:transparent;color:#FDFCFA;border:1px solid color-mix(in srgb,var(--wl-c9a84c,#C9A84C) 70%,transparent)}' +
    '.hc-kauf button#hcWeiter:hover{border-color:var(--wl-c9a84c,#C9A84C)}' +
    '@media (max-width:420px){.cw-titel{font-size:16.5px}.hc-kauf button#hcKaufen,.hc-kauf button#hcWeiter{width:100%;margin-right:0}}';
  document.head.appendChild(css);

  /* ── Eingaben des Checks (nur Zahlen, PLZ, Ort, Objektart; Straße und Name nie) ─ */
  function datenDealCheck() {
    var a = $('dcLos'), d = {};
    var h = a ? String(a.getAttribute('href') || '') : '', i = h.indexOf('#');
    if (i >= 0) { try { new URLSearchParams(h.slice(i + 1)).forEach(function (v, k) { if (k !== 'dc' && k !== 'quelle') d[k] = v; }); } catch (e) {} }
    if (!d.kp) { var kp = zahl('dcKp'), nkm = zahl('dcNkm'); if (kp) d.kp = String(Math.round(kp)); if (nkm) d.nkm = String(Math.round(nkm)); }
    var art = ($('dcArt') || {}).value; if (/^(ETW|EFH|MFH)$/.test(art || '')) d.art = art;
    var bj = zahl('dcBj'); if (bj && bj >= 1500 && bj <= 2100) d.bj = String(Math.round(bj));
    var wfl = zahl('dcWfl'); if (wfl) d.wfl = String(Math.round(wfl));
    d.modus = 'vermieten';
    return d;
  }
  var ART = { efh: 'EFH', zfh: 'ZFH', dhh: 'DHH', rh: 'RH', etw: 'ETW', mfh: 'MFH' };
  function datenHausCheck() {
    var d = { modus: 'selbst' }, erg = $('egErg');
    var kp = zahl('egKp'); if (kp) d.kp = String(Math.round(kp));
    var wfl = zahl('egWfl'); if (wfl) d.wfl = String(Math.round(wfl));
    var bj = zahl('egBj'); if (bj && bj >= 1500 && bj <= 2100) d.bj = String(Math.round(bj));
    var plz = String(($('egPlz') || {}).value || '').trim(); if (/^\d{5}$/.test(plz)) d.plz = plz;
    var of = $('egOrtF'), ort = of && !of.hidden && $('egOrt') ? $('egOrt').value : ''; if (ort) d.ort = ort;
    var art = ART[($('egArt') || {}).value]; if (art) d.art = art;
    var txt = erg ? erg.textContent : '';
    /* Kaufnebenkosten und Zins so, wie die Karte sie gerechnet hat (haus-check-landing.js schreibt sie ins Ergebnis) */
    var nk = /Kaufnebenkosten[^(]*\(([\d,]+) %\)/.exec(txt); if (nk) d.nk = nk[1].replace(',', '.');
    var zf = /Zins ([\d,]+) % für (\d+) Jahre[^.]*?, ([\d,]+) % Tilgung/.exec(txt);
    if (zf) { d.zins = zf[1].replace(',', '.'); d.bind = zf[2]; d.tilg = zf[3].replace(',', '.'); }
    else { var b = Number(($('egBindung') || {}).value); if (b) d.bind = String(b); var t = dez('egTilg'); if (t != null) d.tilg = String(t); var z = dez('egZins'); if (z != null) d.zins = String(z); }
    /* Eigenkapital: eigene Angabe, sonst dieselbe Annahme wie die Karte (Darlehen 80 % des Kaufpreises, der Rest und die Nebenkosten) */
    var ek = zahl('egEk');
    if (!ek && kp) ek = kp * 0.2 + kp * (d.nk ? Number(d.nk) : 10) / 100;
    if (ek) d.ek = String(Math.round(ek));
    return d;
  }

  /* ── Panel ─────────────────────────────────────────────────────────── */
  var offen = null;   /* { huelle, panel, daten, ausloeser } */
  var ZUSTIMMUNG = 'Ich habe die <a href="/agb.html" target="_blank" rel="noopener">AGB</a>, die <a href="/datenschutz.html" target="_blank" rel="noopener">Datenschutzerklärung</a> und die '
    + '<button type="button" class="cw-link" data-cw="hinweise">Nutzungshinweise</button> gelesen und akzeptiere sie. Mir ist bewusst, dass DealPilot <strong>keine Beratung</strong> ist.';
  var NEWS = 'Ja, ich möchte Neuigkeiten, Tipps und Angebote von DealPilot per E-Mail erhalten. Abmelden geht jederzeit mit einem Klick. <em style="opacity:.8">(Freiwillig)</em>';
  var AUGE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" width="18" height="18" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="2.5"/></svg>';

  function panelHtml(art) {
    var was = art === 'haus' ? 'Haus-Check' : 'Deal-Check';
    return '<button type="button" class="cw-zur" data-cw="zurueck"><span aria-hidden="true">←</span> Zurück zum Ergebnis</button>'
      + '<p class="cw-eye">In DealPilot weiter rechnen</p>'
      + '<h3 class="cw-titel">Konto anlegen und den ' + was + ' mitnehmen</h3>'
      + '<p class="cw-sub">Deine Zahlen kommen als Objekt in dein Konto. Dort rechnest du Steuer, Finanzierung und Wert im Detail. <b>4 Wochen Pro kostenlos, ohne Zahlungsdaten.</b></p>'
      + '<div class="cw-reiter" role="tablist" aria-label="Registrieren oder anmelden">'
      +   '<button type="button" role="tab" aria-selected="true" data-cw-reiter="neu">Neu registrieren</button>'
      +   '<button type="button" role="tab" aria-selected="false" data-cw-reiter="konto">Ich habe ein Konto</button></div>'
      + '<form class="cw-form" data-cw-form="neu" novalidate autocomplete="on">'
      +   '<label class="cw-f"><span>Name</span><input name="name" autocomplete="name" maxlength="100" placeholder="Vor- und Nachname" required></label>'
      +   '<label class="cw-f"><span>E-Mail</span><input name="email" type="email" autocomplete="email" maxlength="200" placeholder="name@firma.de" required></label>'
      +   '<label class="cw-f"><span>Passwort</span><span class="cw-in"><input name="pass" class="cw-pw" type="password" autocomplete="new-password" minlength="10" maxlength="128" placeholder="Mindestens 10 Zeichen" required>'
      +     '<button type="button" class="cw-auge" data-cw="auge" aria-label="Passwort anzeigen" aria-pressed="false">' + AUGE + '</button></span></label>'
      +   '<input class="cw-hp" name="hp" tabindex="-1" autocomplete="off" aria-hidden="true">'
      +   '<label class="cw-ok"><input type="checkbox" name="ok"><span>' + ZUSTIMMUNG + '</span></label>'
      +   '<div class="cw-hinw" data-cw="hinwtext" hidden></div>'
      +   '<label class="cw-ok"><input type="checkbox" name="news"><span>' + NEWS + '</span></label>'
      +   '<button type="submit" class="cw-los" disabled>Konto erstellen und weiter rechnen <span aria-hidden="true">→</span></button>'
      +   '<div class="cw-fehler" data-cw="fehler" role="alert" hidden></div>'
      +   '<p class="cw-klein">Werbung nur mit deinem Häkchen. Keine Weitergabe. DSGVO-konform.</p>'
      + '</form>'
      + '<form class="cw-form" data-cw-form="konto" novalidate autocomplete="on" hidden>'
      +   '<label class="cw-f"><span>E-Mail</span><input name="email" type="email" autocomplete="username" maxlength="200" placeholder="name@firma.de" required></label>'
      +   '<label class="cw-f"><span>Passwort</span><span class="cw-in"><input name="pass" class="cw-pw" type="password" autocomplete="current-password" maxlength="128" required>'
      +     '<button type="button" class="cw-auge" data-cw="auge" aria-label="Passwort anzeigen" aria-pressed="false">' + AUGE + '</button></span></label>'
      +   '<label class="cw-f" data-cw="code" hidden><span>Code aus der Authenticator-App</span><input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="20" placeholder="6 Ziffern"></label>'
      +   '<button type="submit" class="cw-los">Anmelden und weiter rechnen <span aria-hidden="true">→</span></button>'
      +   '<div class="cw-fehler" data-cw="fehler" role="alert" hidden></div>'
      +   '<p class="cw-klein"><a class="cw-link" href="' + APP + '/" target="_blank" rel="noopener">Passwort vergessen?</a> Zurücksetzen geht in der App.</p>'
      + '</form>'
      + '<div class="cw-fertig" data-cw="fertig" hidden></div>';
  }

  function oeffnen(art, huelle, ausloeser) {
    if (!huelle) return;
    var daten = art === 'haus' ? datenHausCheck() : datenDealCheck();
    var panel = huelle.querySelector(':scope > .cw-panel');
    if (!panel) {
      panel = document.createElement('div'); panel.className = 'cw-panel'; panel.setAttribute('role', 'region'); panel.setAttribute('aria-label', 'In DealPilot weiter rechnen');
      panel.innerHTML = panelHtml(art);
      huelle.appendChild(panel);
      verdrahten(panel);
    }
    offen = { huelle: huelle, panel: panel, daten: daten, ausloeser: ausloeser };
    huelle.classList.add('cw-auf');
    try { var o = panel.getBoundingClientRect().top; if (o < 0 || o > (window.innerHeight || 800) - 120) panel.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (e) {}
    var f = panel.querySelector('form:not([hidden]) input:not(.cw-hp)'); if (f) setTimeout(function () { try { f.focus({ preventScroll: true }); } catch (e) {} }, 60);
  }
  function schliessen() {
    if (!offen) return;
    var o = offen; offen = null;
    o.huelle.classList.remove('cw-auf');
    if (o.ausloeser) { try { o.ausloeser.focus({ preventScroll: true }); } catch (e) {} }
    try { o.huelle.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) {}
  }

  function fehler(form, text) { var f = form.querySelector('[data-cw="fehler"]'); if (!f) return; f.textContent = text || ''; f.hidden = !text; }
  function knopf(form, an, text) { var b = form.querySelector('.cw-los'); if (!b) return; b.disabled = !an; if (text) b.innerHTML = text; }

  function verdrahten(panel) {
    var fNeu = panel.querySelector('[data-cw-form="neu"]'), fKonto = panel.querySelector('[data-cw-form="konto"]');
    var losNeu = fNeu.querySelector('.cw-los').innerHTML, losKonto = fKonto.querySelector('.cw-los').innerHTML;
    panel.addEventListener('click', function (ev) {
      var t = ev.target.closest('[data-cw],[data-cw-reiter]'); if (!t || !panel.contains(t)) return;
      var w = t.getAttribute('data-cw');
      if (w === 'zurueck') { schliessen(); return; }
      if (w === 'auge') {
        var inp = t.parentNode.querySelector('input'); var zeig = inp.type === 'password';
        inp.type = zeig ? 'text' : 'password'; t.setAttribute('aria-pressed', String(zeig)); t.setAttribute('aria-label', zeig ? 'Passwort verbergen' : 'Passwort anzeigen'); return;
      }
      if (w === 'hinweise') { ev.preventDefault(); hinweise(panel.querySelector('[data-cw="hinwtext"]')); return; }
      var r = t.getAttribute('data-cw-reiter');
      if (r) reiter(panel, r);
    });
    panel.addEventListener('keydown', function (ev) {
      var t = ev.target.closest('[data-cw-reiter]'); if (!t) return;
      if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') { ev.preventDefault(); var n = t.getAttribute('data-cw-reiter') === 'neu' ? 'konto' : 'neu'; reiter(panel, n); var b = panel.querySelector('[data-cw-reiter="' + n + '"]'); if (b) b.focus(); }
      if (ev.key === 'Escape') { /* Esc schliesst nichts in der Karte, nur der Knopf führt zurück */ }
    });
    var ok = fNeu.querySelector('input[name="ok"]');
    ok.addEventListener('change', function () { knopf(fNeu, ok.checked); });
    fNeu.addEventListener('submit', function (ev) { ev.preventDefault(); registrieren(fNeu, losNeu, panel); });
    fKonto.addEventListener('submit', function (ev) { ev.preventDefault(); anmelden(fKonto, losKonto, panel); });
  }
  function reiter(panel, r) {
    [].forEach.call(panel.querySelectorAll('[data-cw-reiter]'), function (b) { b.setAttribute('aria-selected', String(b.getAttribute('data-cw-reiter') === r)); });
    [].forEach.call(panel.querySelectorAll('[data-cw-form]'), function (f) { f.hidden = f.getAttribute('data-cw-form') !== r; });
    var f = panel.querySelector('[data-cw-form="' + r + '"] input:not(.cw-hp)'); if (f) try { f.focus({ preventScroll: true }); } catch (e) {}
  }
  /* Nutzungshinweise: derselbe Text wie in der App (js/legal.js, DealPilotLegal.TEXTS), in der Karte aufgeklappt statt Fenster */
  function hinweise(box) {
    if (!box) return;
    if (!box.hidden) { box.hidden = true; return; }
    function zeig() {
      var T = window.DealPilotLegal && DealPilotLegal.TEXTS;
      if (!T) { box.innerHTML = 'Die Nutzungshinweise stehen in den <a href="/agb.html" target="_blank" rel="noopener">AGB</a>.'; box.hidden = false; return; }
      box.innerHTML = '<h5>' + T.headline + '</h5><p>' + T.intro + '</p>' + (T.sections || []).map(function (s) { return '<h5>' + s.titel + '</h5><p>' + s.text + '</p>'; }).join('');
      box.hidden = false;
    }
    if (window.DealPilotLegal) { zeig(); return; }
    var s = document.createElement('script'); s.src = LEGAL_JS; s.onload = zeig; s.onerror = zeig; document.head.appendChild(s);
  }

  function post(pfad, body, token) {
    var h = { 'Content-Type': 'application/json' }; if (token) h.Authorization = 'Bearer ' + token;
    return fetch(API + pfad, { method: 'POST', headers: h, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { j._status = r.status; j._ok = r.ok; return j; }); });
  }
  function deutsch(j, rueck) {
    var e = j && j.error ? String(j.error) : '';
    if (j && j._status === 429) return 'Gerade zu viele Versuche. Bitte in einer Stunde noch einmal.';
    if (/Invalid email or password/i.test(e)) return 'E-Mail oder Passwort stimmen nicht.';
    if (/Too many/i.test(e)) return 'Gerade zu viele Versuche. Bitte später noch einmal.';
    return e || rueck;
  }

  function registrieren(form, losText, panel) {
    fehler(form, '');
    var v = function (n) { var e = form.querySelector('[name="' + n + '"]'); return e ? (e.type === 'checkbox' ? e.checked : String(e.value || '')) : ''; };
    if (!v('ok')) { fehler(form, 'Bitte AGB, Datenschutz und Nutzungshinweise akzeptieren.'); return; }
    var name = v('name').trim(), email = v('email').trim(), pass = v('pass');
    if (name.length < 2) { fehler(form, 'Bitte Namen eingeben.'); return; }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { fehler(form, 'Bitte eine gültige E-Mail-Adresse eingeben.'); return; }
    if (pass.length < 10) { fehler(form, 'Das Passwort braucht mindestens 10 Zeichen.'); return; }
    knopf(form, false, 'Konto wird angelegt …');
    post('/auth/register-with-verify', { name: name, email: email, password: pass, hp: v('hp'), newsletter: !!v('news'), quelle: quelle() })
      .then(function (j) {
        if (!j._ok) { knopf(form, true, losText); fehler(form, deutsch(j, 'Die Registrierung ging gerade nicht. Bitte noch einmal.')); return; }
        if (!j.token) {
          /* Bekannte Adresse: die Route antwortet absichtlich neutral (keine Auskunft, wer Kunde ist) */
          knopf(form, true, losText);
          reiter(panel, 'konto');
          var k = panel.querySelector('[data-cw-form="konto"]'); k.querySelector('[name="email"]').value = email;
          fehler(k, 'Falls es zu dieser E-Mail schon ein Konto gibt, melde dich hier an. Sonst kommt gleich eine Bestätigungs-Mail.');
          return;
        }
        weiter(j.token, form, panel, j.verifyGraceHours ? 'Konto angelegt. Bitte bestätige deine E-Mail innerhalb von ' + j.verifyGraceHours + ' Stunden, die Mail ist unterwegs.' : 'Konto angelegt.');
      }).catch(function () { knopf(form, true, losText); fehler(form, 'Keine Verbindung. Bitte noch einmal.'); });
  }
  var preAuth = null;
  function anmelden(form, losText, panel) {
    fehler(form, '');
    var email = String(form.querySelector('[name="email"]').value || '').trim(), pass = String(form.querySelector('[name="pass"]').value || '');
    var codeF = form.querySelector('[data-cw="code"]'), code = String(form.querySelector('[name="code"]').value || '').trim();
    if (preAuth && !codeF.hidden) {
      if (!code) { fehler(form, 'Bitte den Code eingeben.'); return; }
      knopf(form, false, 'Wird geprüft …');
      post('/auth/2fa/verify-login', { preAuthToken: preAuth, code: code }).then(function (j) {
        if (!j._ok || !j.token) { knopf(form, true, losText); fehler(form, deutsch(j, 'Der Code stimmt nicht.')); return; }
        preAuth = null; weiter(j.token, form, panel, 'Angemeldet.');
      }).catch(function () { knopf(form, true, losText); fehler(form, 'Keine Verbindung. Bitte noch einmal.'); });
      return;
    }
    if (!email || !pass) { fehler(form, 'Bitte E-Mail und Passwort eingeben.'); return; }
    knopf(form, false, 'Wird angemeldet …');
    post('/auth/login', { email: email, password: pass }).then(function (j) {
      if (j._ok && j.requires2fa && j.preAuthToken) {
        preAuth = j.preAuthToken; codeF.hidden = false; knopf(form, true, losText);
        try { form.querySelector('[name="code"]').focus(); } catch (e) {}
        return;
      }
      if (!j._ok || !j.token) { knopf(form, true, losText); fehler(form, deutsch(j, 'Die Anmeldung ging gerade nicht. Bitte noch einmal.')); return; }
      weiter(j.token, form, panel, 'Angemeldet.');
    }).catch(function () { knopf(form, true, losText); fehler(form, 'Keine Verbindung. Bitte noch einmal.'); });
  }

  /* Token -> Übergabe-Code -> App. Das Token bleibt nur im Speicher dieser Funktion. */
  function weiter(token, form, panel, satz) {
    knopf(form, false, 'Objekt wird vorbereitet …');
    var daten = (offen && offen.daten) || {};
    post('/auth/weiter-uebergabe', { daten: daten }, token).then(function (j) {
      var fertig = panel.querySelector('[data-cw="fertig"]');
      [].forEach.call(panel.querySelectorAll('[data-cw-form],.cw-reiter,.cw-sub'), function (x) { x.hidden = true; });
      if (!j._ok || !j.code) {
        fertig.innerHTML = '<div class="cw-gut">' + esc(satz) + '</div><p class="cw-sub" style="display:block">Die Zahlen konnten wir gerade nicht mitgeben. Öffne DealPilot und leg das Objekt dort an.</p>'
          + '<a class="cw-los" href="' + APP + '/" target="_blank" rel="noopener">DealPilot öffnen <span aria-hidden="true">→</span></a>';
        fertig.hidden = false; return;
      }
      var url = APP + '/#weiter=' + encodeURIComponent(j.code);
      if (EINGEBETTET()) {
        fertig.innerHTML = '<div class="cw-gut">' + esc(satz) + '</div>'
          + '<a class="cw-los" href="' + url + '" target="_blank" rel="noopener" data-cw="app">Objekt in DealPilot öffnen <span aria-hidden="true">→</span></a>'
          + '<p class="cw-klein">Öffnet DealPilot in einem neuen Tab. Der Link gilt 10 Minuten und nur einmal.</p>';
        fertig.hidden = false;
        var a = fertig.querySelector('[data-cw="app"]');
        a.addEventListener('click', function () { setTimeout(function () { a.outerHTML = '<p class="cw-sub" style="display:block">DealPilot ist im neuen Tab geöffnet.</p>'; }, 300); });
        return;
      }
      fertig.innerHTML = '<div class="cw-gut">' + esc(satz) + ' DealPilot öffnet sich mit deinem Objekt …</div>'
        + '<a class="cw-los" href="' + url + '">Falls nicht, hier weiter <span aria-hidden="true">→</span></a>';
      fertig.hidden = false;
      setTimeout(function () { location.href = url; }, 900);
    }).catch(function () { knopf(form, true, 'Noch einmal versuchen'); fehler(form, 'Keine Verbindung. Bitte noch einmal.'); });
  }

  /* ── Einhängen ─────────────────────────────────────────────────────── */
  /* Deal-Check: #dcLos. Eigener Hörer am Knopf, damit der Rückfall-Link nie losgeht, solange das Skript läuft. */
  function dealCheckHaken() {
    var a = $('dcLos'); if (!a || a._cw) return !!a;
    a._cw = true;
    a.innerHTML = 'In DealPilot weiter rechnen <span aria-hidden="true">→</span>';
    a.setAttribute('aria-expanded', 'false');
    a.addEventListener('click', function (ev) {
      if (ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.button === 1) return;   /* neuer Tab per Taste: der alte Weg */
      ev.preventDefault(); ev.stopPropagation();
      oeffnen('deal', $('dcErg'), a);
    });
    return true;
  }
  /* Haus-Check: zweiter Knopf neben „Haus-Check kaufen“ */
  function hausCheckHaken() {
    var k = $('hcKaufen'); if (!k || $('hcWeiter')) return;
    var b = document.createElement('button'); b.type = 'button'; b.id = 'hcWeiter';
    b.innerHTML = 'In DealPilot weiter rechnen <span aria-hidden="true">→</span>';
    b.addEventListener('click', function () { oeffnen('haus', $('egHinten'), b); });
    k.parentNode.insertBefore(b, k.nextSibling);
  }
  var n = 0;
  (function warte() { if (!dealCheckHaken() && n++ < 120) setTimeout(warte, 250); })();
  var mo = new MutationObserver(function () { dealCheckHaken(); hausCheckHaken(); });
  function beobachten() { if (document.body) { mo.observe(document.body, { childList: true, subtree: true }); hausCheckHaken(); } else document.addEventListener('DOMContentLoaded', beobachten); }
  beobachten();
  /* Neues Ergebnis (Deal-Check neu geprüft, Haus-Check neu gezeichnet): die Anmeldung schließt, das Ergebnis gilt */
  document.addEventListener('dp:dealcheck-ergebnis', function () { if (offen && offen.huelle.id === 'dcErg') schliessen(); });
  /* „Eingaben ändern“ dreht die Karte: die Anmeldung schließt mit */
  document.addEventListener('click', function (ev) { if (offen && ev.target.closest && ev.target.closest('#dkZur,#egZurueck')) schliessen(); }, true);

  window.DpCheckWeiter = { oeffnen: oeffnen, schliessen: schliessen, _daten: { deal: datenDealCheck, haus: datenHausCheck } };
})();
