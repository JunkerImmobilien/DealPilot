/* ════════════════════════════════════════════════════════════════════
   v6220 · EINSTELLUNGEN › KI-ANBIETER (eigener KI-Schlüssel des Kunden)

   Marcel 06.12.2026: Kunden binden ihren eigenen KI-Anbieter an, damit Pilot,
   Co-Pilot und Analysen über ihren Schlüssel laufen und nicht unsere Kosten erzeugen.

   Der Schlüssel geht EINMAL an den Server (PUT /ki-schluessel), wird dort geprüft und
   verschlüsselt gespeichert. Zurück kommt nur „••••1234“. Er steht nie im
   localStorage, nie im Entwurf der Einstellungen (kein Eintrag in
   _setCollectFormIntoDraft) und das Feld wird nach jedem Senden geleert.

   Vorschau-Funktion ki_eigener_schluessel: der Reiter erscheint nur nach
   DpVorschau.frei('ki_eigener_schluessel'), die Route antwortet sonst 403.
   Farben nur über Tokens (var(--gold), var(--green), var(--red), var(--muted)).
   ════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (window.DpKiSchluessel) return;

  var STATUS = {
    ok: ['Verbindung steht', 'var(--green, #3FA56C)'],
    ungeprueft: ['noch nicht geprüft', 'var(--muted, #888)'],
    ungueltig: ['abgelehnt, bitte neu eintragen', 'var(--red, #B8625C)'],
    guthaben: ['kein Guthaben beim Anbieter', 'var(--red, #B8625C)']
  };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function api(pfad, opt) { return Auth.apiCall('/ki-schluessel' + pfad, opt || {}); }

  function meldung(host, text, art) {
    var el = host.querySelector('[data-ks="meldung"]');
    if (!el) return;
    el.textContent = text || '';
    el.style.color = art === 'ok' ? 'var(--green, #3FA56C)' : art === 'fehler' ? 'var(--red, #B8625C)' : 'var(--muted, #888)';
  }

  function zeichnen(host, stand) {
    var s = stand && stand.schluessel;
    var st = s ? (STATUS[s.status] || [s.status, 'var(--muted, #888)']) : null;
    host.innerHTML =
      '<h3 class="set-section-h">Eigener KI-Zugang</h3>' +
      '<p class="ks-text">Hier hinterlegst du deinen eigenen Schlüssel bei einem KI-Anbieter. Pilot, Co-Pilot, Analysen und das Auslesen von Unterlagen laufen dann über dein Konto beim Anbieter. Die Kosten rechnet der Anbieter direkt mit dir ab, dein DealPilot-Kontingent wird dafür nicht belastet. Die Modelle wählt weiter DealPilot.</p>' +
      (s
        ? '<div class="ks-stand">' +
            '<div><b>OpenAI</b> <span class="ks-mono">' + esc(s.endung) + '</span></div>' +
            '<div>Status: <span style="color:' + st[1] + '">' + esc(st[0]) + '</span></div>' +
            (s.status_text && s.status !== 'ok' ? '<div class="ks-klein">' + esc(s.status_text) + '</div>' : '') +
            '<div class="ks-knoepfe">' +
              '<button type="button" class="btn btn-outline btn-sm" data-ks="gespeichert-testen">Verbindung testen</button>' +
              '<button type="button" class="btn btn-outline btn-sm" data-ks="entfernen">Schlüssel entfernen</button>' +
            '</div>' +
          '</div>'
        : '') +
      '<div class="ks-form">' +
        '<div class="f"><label for="ks-anbieter">Anbieter</label>' +
          '<select id="ks-anbieter"><option value="openai" selected>OpenAI</option><option value="anthropic" disabled>Anthropic (Claude) folgt</option></select></div>' +
        '<div class="f"><label for="ks-schluessel">' + (s ? 'Neuen Schlüssel eintragen' : 'Schlüssel') + '</label>' +
          '<input id="ks-schluessel" type="password" autocomplete="off" spellcheck="false" placeholder="sk-…" data-dp-nie-speichern="1"></div>' +
        '<div class="ks-knoepfe">' +
          '<button type="button" class="btn btn-outline btn-sm" data-ks="testen">Verbindung testen</button>' +
          '<button type="button" class="btn btn-gold btn-sm" data-ks="speichern"' + (stand && stand.eingerichtet === false ? ' disabled title="Speicher noch nicht eingerichtet"' : '') + '>Speichern</button>' +
        '</div>' +
        (stand && stand.eingerichtet === false ? '<div class="ks-klein">Der sichere Speicher ist auf diesem Server noch nicht eingerichtet. Testen geht schon, speichern noch nicht.</div>' : '') +
        '<div class="ks-meldung" data-ks="meldung" role="status" aria-live="polite"></div>' +
      '</div>' +
      '<h3 class="set-section-h">Gut zu wissen</h3>' +
      '<ul class="ks-liste">' +
        '<li>Den Schlüssel legst du bei OpenAI unter API keys an. Ein ChatGPT-Abo reicht dafür nicht, die API wird bei OpenAI getrennt abgerechnet.</li>' +
        '<li>DealPilot speichert den Schlüssel verschlüsselt und zeigt ihn nie wieder an, nur die letzten vier Zeichen.</li>' +
        '<li>Fällt dein Schlüssel aus, zum Beispiel weil das Guthaben leer ist, bekommst du eine Meldung. DealPilot springt dann nicht mit eigenem Zugang ein.</li>' +
        '<li>Datenschutz: Mit eigenem Schlüssel schickt DealPilot die Inhalte deiner KI-Anfragen, also Objektdaten, Fragen und Unterlagen, an deinen Anbieter. Dort gelten deine Vereinbarungen mit dem Anbieter.</li>' +
      '</ul>';
  }

  function eingabe(host) {
    var a = host.querySelector('#ks-anbieter'), k = host.querySelector('#ks-schluessel');
    return { anbieter: a ? a.value : 'openai', schluessel: k ? k.value.trim() : '' };
  }

  function laden(host) {
    return api('').then(function (st) { zeichnen(host, st); return st; })
      .catch(function (e) { host.innerHTML = '<p class="ks-text">Der KI-Anbieter kann gerade nicht geladen werden. ' + esc(e && e.message) + '</p>'; });
  }

  function verdrahten(host) {
    if (host._ksVerdrahtet) return;
    host._ksVerdrahtet = true;
    host.addEventListener('click', function (ev) {
      var b = ev.target && ev.target.closest ? ev.target.closest('[data-ks]') : null;
      if (!b || b.tagName !== 'BUTTON') return;
      var was = b.getAttribute('data-ks');
      var x = eingabe(host);
      if ((was === 'testen' || was === 'speichern') && !x.schluessel) { meldung(host, 'Bitte zuerst einen Schlüssel eintragen.', 'fehler'); return; }
      b.disabled = true;
      meldung(host, was === 'speichern' ? 'Wird geprüft und gespeichert …' : was === 'entfernen' ? 'Wird entfernt …' : 'Verbindung wird getestet …');
      var p;
      if (was === 'testen') p = api('/testen', { method: 'POST', body: x });
      else if (was === 'gespeichert-testen') p = api('/testen', { method: 'POST', body: {} });
      else if (was === 'speichern') p = api('', { method: 'PUT', body: x });
      else if (was === 'entfernen') p = api('', { method: 'DELETE' });
      else { b.disabled = false; return; }
      p.then(function (r) {
        if (was === 'testen') { b.disabled = false; meldung(host, r.text + (r.ok ? ' Mit Speichern übernimmst du ihn.' : ''), r.ok ? 'ok' : 'fehler'); return; }
        if (was === 'entfernen') { zeichnen(host, r.stand); meldung(host, 'Schlüssel entfernt. Die KI läuft wieder über DealPilot und dein Kontingent.', 'ok'); return; }
        if (was === 'speichern') { zeichnen(host, r.stand); meldung(host, 'Gespeichert. ' + (r.text || ''), r.status === 'ok' ? 'ok' : 'fehler'); return; }
        return laden(host).then(function () { meldung(host, r.text, r.ok ? 'ok' : 'fehler'); });
      }).catch(function (e) {
        b.disabled = false;
        meldung(host, (e && e.message) || 'Das hat nicht geklappt.', 'fehler');
      });
    });
  }

  /* Wird von settings.js beim Wechsel auf den Reiter gerufen */
  function einbauen(host) {
    if (!host) return Promise.resolve(false);
    return window.DpVorschau.frei('ki_eigener_schluessel').then(function (frei) {
      if (!frei) { host.innerHTML = ''; return false; }
      verdrahten(host);
      return laden(host).then(function () { return true; });
    });
  }

  /* Reiterknopf im Einstellungsfenster sichtbar machen (er trägt data-vorschau und ist sonst aus) */
  function knopfZeigen(btn) {
    if (!btn || !window.DpVorschau) return;
    window.DpVorschau.frei('ki_eigener_schluessel').then(function (frei) { btn.classList.toggle('dpv-frei', !!frei); });
  }

  try {
    var st = document.createElement('style');
    st.id = 'dp-ki-schluessel-stil';
    st.textContent =
      '.ks-text{margin:0 0 14px;line-height:1.55;color:var(--text,inherit)}' +
      '.ks-stand{border:1px solid var(--border,rgba(127,127,127,.3));border-left:3px solid var(--gold,#C9A84C);border-radius:8px;padding:12px 14px;margin:0 0 16px;display:flex;flex-direction:column;gap:6px}' +
      '.ks-mono{font-family:"JetBrains Mono",monospace;letter-spacing:.05em}' +
      '.ks-klein{font-size:12px;color:var(--muted,#888);line-height:1.45}' +
      '.ks-knoepfe{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px}' +
      '.ks-form{display:flex;flex-direction:column;gap:10px;max-width:520px}' +
      '.ks-form .f{display:flex;flex-direction:column;gap:4px}' +
      '.ks-form input,.ks-form select{width:100%;box-sizing:border-box;max-width:100%}' +
      '.ks-meldung{min-height:1.4em;font-size:13px;line-height:1.45}' +
      '.ks-liste{margin:0;padding-left:18px;line-height:1.55;font-size:13px}' +
      '.ks-liste li{margin-bottom:6px}' +
      /* Reiterknopf ohne Freigabe aus, auch gegen die Reiterregeln der Einstellungen (Spezifitaet 1,3,2) */
      'html body #settings-modal .st-tab[data-tab="ki_anbieter"]:not(.dpv-frei){display:none !important}';
    (document.head || document.documentElement).appendChild(st);
  } catch (e) {}

  window.DpKiSchluessel = { einbauen: einbauen, knopfZeigen: knopfZeigen };
})();
