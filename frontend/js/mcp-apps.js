/* mcp-apps.js — v5860 · DealPilot für Claude: Einstellungen › Konto › „Mit Claude verbunden“
 * v5930 · je Verbindung das Häkchen „Claude darf Inhalte meiner Belege und Unterlagen lesen“ (PATCH /mcp-zugaenge/:id),
 *         Vorgabe aus, Marcel 03.12.2026.
 * Zeigt die Connector-Adresse (https://<app>/mcp) mit den drei Schritten für claude.ai und die verbundenen Apps
 * (/api/v1/mcp-zugaenge) mit „Trennen“. Vorschau-Funktion 'mcp': ohne Freigabe erscheint nichts
 * (DpVorschau.frei('mcp'), Backend sperrt zusätzlich mit 403). Hängt sich wie apikeys.js an showSettings. */
(function () {
  'use strict';
  if (window.DpMcpApps) return;
  var HOST_ID = 'dp-mcp-host';
  var _scharf = null;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function datum(ts) { if (!ts) return '—'; try { return new Date(ts).toLocaleDateString('de-DE'); } catch (e) { return '—'; } }
  function api(pfad, opts) {
    if (!(window.Auth && window.Auth.apiCall)) return Promise.reject(new Error('Auth fehlt'));
    return window.Auth.apiCall('/mcp-zugaenge' + (pfad || ''), opts || {});
  }
  function adresse() { return location.origin + '/mcp'; }

  function mount() {
    var frei = window.DpVorschau && window.DpVorschau.frei ? window.DpVorschau.frei('mcp') : Promise.resolve(false);
    frei.then(function (ok) {
      if (!ok) return;
      var pane = document.querySelector('.st-pane[data-pane="account"]');
      if (!pane) return;
      var host = document.getElementById(HOST_ID);
      if (!host) {
        host = document.createElement('div');
        host.id = HOST_ID; host.style.marginTop = '18px';
        var nach = document.getElementById('dp-apikey-host');
        if (nach) nach.insertAdjacentElement('afterend', host); else pane.appendChild(host);
      }
      render(host);
    }).catch(function () {});
  }

  function render(host) {
    host.innerHTML = '<div class="f"><label>Mit Claude verbunden</label>'
      + '<div style="font-size:13px;line-height:1.55;color:var(--muted)">In Claude (claude.ai oder die Claude-App) unter '
      + 'Einstellungen › Connectors › „Eigenen Connector hinzufügen“ diese Adresse eintragen, dann „Verbinden“ und hier zustimmen:</div>'
      + '<div style="display:flex;gap:8px;align-items:center;margin:8px 0 10px"><code id="dp-mcp-adr" style="flex:1;padding:8px 10px;border-radius:8px;'
      + 'background:rgba(127,127,127,.12);font-size:12.5px;word-break:break-all">' + esc(adresse()) + '</code>'
      + '<button type="button" class="btn btn-ghost" id="dp-mcp-kopie" style="white-space:nowrap">Kopieren</button></div>'
      + '<div id="dp-mcp-liste" style="font-size:13px;color:var(--muted)">Lade …</div></div>'
      /* v6010 · Hub-Assistent (Siri, Telegram, WhatsApp im Makler-Hub) nutzt DealPilot-Werkzeuge: eigener Schalter für Unterlagen-Inhalte, Vorgabe aus */
      + '<div class="f" id="dp-hubassist" style="margin-top:14px"><label>Hub-Assistent</label>'
      + '<div style="font-size:13px;line-height:1.55;color:var(--muted)">Ist dein Konto mit dem Makler-Hub verknüpft, kann dessen Assistent DealPilot-Werkzeuge nutzen. '
      + 'Änderungen und Abrufe, die Kontingent kosten, führt er erst nach deinem Ja aus.</div>'
      + '<label style="display:flex;gap:8px;align-items:flex-start;margin-top:6px;cursor:pointer;font-size:13px;color:var(--text)">'
      + '<input type="checkbox" id="dp-hubassist-dok" disabled style="margin-top:3px">'
      + '<span>Hub-Assistent darf Unterlagen-Inhalte lesen. Personenbezogene Daten werden dabei durch Platzhalter ersetzt.</span></label></div>';
    host.querySelector('#dp-mcp-kopie').addEventListener('click', function () {
      try { navigator.clipboard.writeText(adresse()); if (window.toast) window.toast('✓ Adresse kopiert'); } catch (e) {}
    });
    liste(host);
    hubAssistent(host);
  }

  function hubAssistent(host) {
    var c = host.querySelector('#dp-hubassist-dok');
    if (!c) return;
    window.Auth.apiCall('/user-settings/hub_assistent', {}).then(function (r) {
      c.checked = !!(r && r.wert && r.wert.unterlagen_lesen === true); c.disabled = false;
    }).catch(function () { c.disabled = false; });
    c.addEventListener('change', function () {
      var an = !!c.checked; c.disabled = true;
      window.Auth.apiCall('/user-settings/hub_assistent', { method: 'PUT', body: { wert: { unterlagen_lesen: an } } }).then(function () {
        c.disabled = false;
        if (window.toast) window.toast(an ? '✓ Der Hub-Assistent darf Inhalte deiner Belege und Unterlagen lesen' : '✓ Inhalte deiner Belege und Unterlagen bleiben bei DealPilot');
      }).catch(function (e) { c.disabled = false; c.checked = !an; if (window.toast) window.toast('⚠ ' + (e && e.message || e)); });
    });
  }

  function liste(host) {
    var box = host.querySelector('#dp-mcp-liste');
    api('').then(function (r) {
      var z = (r && r.zugaenge) || [];
      if (!z.length) { box.textContent = 'Noch keine Verbindung.'; return; }
      box.innerHTML = z.map(function (x) {
        return '<div style="display:flex;gap:10px;align-items:center;padding:8px 0;border-top:1px solid rgba(127,127,127,.18)">'
          + '<div style="flex:1"><b style="color:var(--text)">' + esc(x.client_name || 'Claude') + '</b><br>'
          + 'verbunden seit ' + esc(datum(x.created_at)) + ', zuletzt ' + esc(datum(x.zuletzt_at)) + ', ' + esc(x.aufrufe || 0) + ' Aufrufe'
          + '<label style="display:flex;gap:8px;align-items:flex-start;margin-top:6px;cursor:pointer;color:var(--text)">'
          + '<input type="checkbox" data-mcp-dok="' + esc(x.id) + '"' + (x.dokumente_lesen ? ' checked' : '') + ' style="margin-top:3px">'
          + '<span>' + (/alexa/i.test(x.client_name || '') ? 'Alexa' : 'Claude') + ' darf Inhalte meiner Belege und Unterlagen lesen. Personenbezogene Daten werden dabei durch Platzhalter ersetzt.</span></label></div>'
          + '<button type="button" class="btn btn-ghost" data-mcp-trennen="' + esc(x.id) + '">Trennen</button></div>';
      }).join('');
      Array.prototype.forEach.call(box.querySelectorAll('[data-mcp-dok]'), function (c) {
        c.addEventListener('change', function () { dokumente(c); });
      });
      Array.prototype.forEach.call(box.querySelectorAll('[data-mcp-trennen]'), function (b) {
        b.addEventListener('click', function () { trennen(b, host); });
      });
    }).catch(function (e) { box.textContent = 'Nicht lesbar: ' + (e && e.message || e); });
  }

  function dokumente(c) {
    var an = !!c.checked;
    c.disabled = true;
    api('/' + encodeURIComponent(c.getAttribute('data-mcp-dok')), { method: 'PATCH', body: { dokumente_lesen: an } }).then(function (r) {
      c.disabled = false; c.checked = !!(r && r.dokumente_lesen);
      if (window.toast) window.toast(c.checked ? '✓ Claude darf Inhalte deiner Belege und Unterlagen lesen' : '✓ Inhalte deiner Belege und Unterlagen bleiben bei DealPilot');
    }).catch(function (e) {
      c.disabled = false; c.checked = !an;
      if (window.toast) window.toast('⚠ ' + (e && e.message || e));
    });
  }

  /* zwei Klicks statt Bestätigungsfenster (wie apikeys.js) */
  function trennen(b, host) {
    var id = b.getAttribute('data-mcp-trennen');
    if (!_scharf || _scharf.id !== id || _scharf.bis < Date.now()) {
      _scharf = { id: id, bis: Date.now() + 4000 };
      b.textContent = 'Wirklich trennen?';
      return;
    }
    _scharf = null;
    api('/' + encodeURIComponent(id), { method: 'DELETE' }).then(function () {
      if (window.toast) window.toast('✓ Verbindung getrennt');
      liste(host);
    }).catch(function (e) { if (window.toast) window.toast('⚠ ' + (e && e.message || e)); });
  }

  function wire() {
    if (window._dpMcpWrapped || typeof window.showSettings !== 'function') return;
    window._dpMcpWrapped = true;
    var orig = window.showSettings;
    window.showSettings = function () { var r = orig.apply(this, arguments); setTimeout(mount, 200); return r; };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(wire, 400); });
  else setTimeout(wire, 400);

  window.DpMcpApps = { mount: mount };

  /* v6010 · Rücksprung zur Zustimmungsseite nach der Anmeldung im selben Tab (frontend/mcp-verbinden.html, Merker
     dp_mcp_zurueck, 15 Minuten). Nur auf /mcp-verbinden.html dieser Herkunft, keine fremde Adresse. */
  (function () {
    var m = null;
    try { m = JSON.parse(sessionStorage.getItem('dp_mcp_zurueck') || 'null'); } catch (e) { m = null; }
    if (!m || !m.u || Date.now() - (m.t || 0) > 15 * 60 * 1000 || String(m.u).indexOf('/mcp-verbinden.html') !== 0) {
      try { sessionStorage.removeItem('dp_mcp_zurueck'); } catch (e) {}
      return;
    }
    var i = setInterval(function () {
      var t = null; try { t = localStorage.getItem('ji_token'); } catch (e) {}
      if (!t && Date.now() - m.t < 15 * 60 * 1000) return;
      clearInterval(i);
      try { sessionStorage.removeItem('dp_mcp_zurueck'); } catch (e) {}
      if (t) location.replace(m.u);
    }, 800);
  })();
})();
