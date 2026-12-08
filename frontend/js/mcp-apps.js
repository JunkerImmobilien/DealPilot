/* mcp-apps.js — v5860 · DealPilot für Claude: Einstellungen › Konto › „Mit Claude verbunden“
 * v5930 · je Verbindung das Häkchen „Claude darf Inhalte meiner Belege und Unterlagen lesen“ (PATCH /mcp-zugaenge/:id),
 *         Vorgabe aus, Marcel 03.12.2026.
 * chatgpt-1 · 06.12.2026: dieselbe Adresse auch für ChatGPT (Abschnitt „Mit ChatGPT verbinden“, Anleitung im Fenster).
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
  /* chatgpt-1 · Anbieter einer Verbindung am gespeicherten Namen (Backend setzt bei ChatGPT „ChatGPT“ davor, mcpZugang.zugangsName) */
  function anbieterVon(n) { n = String(n || ''); return /alexa/i.test(n) ? 'Alexa' : (/chatgpt|openai/i.test(n) ? 'ChatGPT' : 'Claude'); }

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
      + '<div style="margin:0 0 10px"><button type="button" class="btn btn-ghost" id="dp-mcp-anleitung">Anleitung Schritt für Schritt</button></div>'
      + '<div id="dp-mcp-liste" style="font-size:13px;color:var(--muted)">Lade …</div></div>'
      /* chatgpt-1 · Marcel 06.12.2026: derselbe Connector auch für ChatGPT (eine Adresse, ein Server) */
      + '<div class="f" id="dp-mcp-chatgpt" style="margin-top:14px"><label>Mit ChatGPT verbinden</label>'
      + '<div style="font-size:13px;line-height:1.55;color:var(--muted)">Dieselbe Adresse funktioniert auch in ChatGPT im Browser. Dort unter '
      + 'Plugins das Plus wählen, dann „Add custom MCP server“, Adresse eintragen, Anmeldung OAuth, verbinden und hier zustimmen. '
      + 'Je nach ChatGPT-Tarif kann ChatGPT nur lesen oder auch anlegen und ändern.</div>'
      + '<div style="margin:8px 0 0"><button type="button" class="btn btn-ghost" id="dp-mcp-anleitung-gpt">Anleitung für ChatGPT</button></div></div>'
      /* v6270 · Skill DealPilot und ViVi zum Herunterladen */
      + '<div class="f" id="dp-mcp-skill" style="margin-top:14px"><label>Skill für Abrechnungen mit ViVi</label>'
      + '<div style="font-size:13px;line-height:1.55;color:var(--muted)">Claude nutzt DealPilot und ViVi zusammen: Nebenkosten prüfen, Anlage V vorbereiten, Mieteingänge, Jahresabschluss. '
      + 'Herunterladen und in Claude unter Einstellungen › Fähigkeiten › Skills hochladen.</div>'
      + '<div style="margin:8px 0 0;display:flex;gap:8px;flex-wrap:wrap"><a class="btn btn-ghost" href="' + SKILL_ZIP + '" download="dealpilot-vivi-skill.zip">Skill herunterladen</a>'
      + '<button type="button" class="btn btn-ghost" id="dp-mcp-skill-anleitung">So fügst du ihn hinzu</button></div></div>'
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
    host.querySelector('#dp-mcp-anleitung').addEventListener('click', function () { if (typeof window.closeSettings === 'function') window.closeSettings(); anleitung(); });   /* start-verbinden-1 */
    host.querySelector('#dp-mcp-anleitung-gpt').addEventListener('click', function () { if (typeof window.closeSettings === 'function') window.closeSettings(); anleitung('chatgpt'); });   /* chatgpt-1 */
    host.querySelector('#dp-mcp-skill-anleitung').addEventListener('click', function () { if (typeof window.closeSettings === 'function') window.closeSettings(); anleitung('skill'); });   /* v6270 */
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
          + '<span>' + anbieterVon(x.client_name) + ' darf Inhalte meiner Belege und Unterlagen lesen. Personenbezogene Daten werden dabei durch Platzhalter ersetzt.</span></label></div>'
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
      if (window.toast) window.toast(c.checked ? '✓ Diese Verbindung darf Inhalte deiner Belege und Unterlagen lesen' : '✓ Inhalte deiner Belege und Unterlagen bleiben bei DealPilot');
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

  /* start-verbinden-1 · Marcel 04.12.2026: „Wir müssen unseren Kunden die MCP-Verbindung zur Verfügung stellen, dass sie
     sich selbst mit dem MCP-Server verbinden können.“ Fenster „DealPilot mit Claude verbinden“ (Absprung von der
     Startseite, startbereich.js): Stand der Verbindung aus /mcp-zugaenge, die fünf Schritte aus Dateien/MCP/ANLEITUNG.md
     mit Adresse und Kopierknopf, was Claude kann (Liste aus dem Hilfe-Thema 'claude', keine zweite Fassung), Datenschutz
     kurz mit Link, Trennen als Sprung nach Einstellungen › Konto › „Mit Claude verbunden“ (dort mit zwei Klicks).
     claude-pilot-1 (Marcel 04.12.2026): Abschnitt zu Sprachassistenten entfernt, „Was Claude kann“ ist jetzt der Pilot-Chat. Nur mit Vorschau 'mcp' (DpVorschau.frei), sonst öffnet sich nichts.
     Gestaltung wie das Fenster „Was hast du vor?“ (start-wahl-2): Obsidian-Leiste, Goldkopf, helle Fläche, Gold nur
     über Whitelabel-Tokens. Schließen nur per ×, Esc oder „Fertig“, nie per Klick daneben. */
  var AL_CSS = '.dpcv-ov{position:fixed;inset:0;z-index:2147482400;display:grid;place-items:center;padding:16px;background:rgba(5,5,5,.62);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);overflow:auto}'
    + '.dpcv-k{width:min(680px,100%);max-height:calc(100vh - 32px);background:#FDFCFA;border-radius:16px;color:#2A2727;box-shadow:0 30px 80px rgba(0,0,0,.45);overflow:hidden;font-family:Inter,system-ui,sans-serif;display:flex;flex-direction:column}'
    + '.dpcv-brand{display:flex;align-items:center;gap:12px;background:#070707;padding:13px 18px 13px 22px;flex:0 0 auto}'
    + '.dpcv-brand .logo{display:block;height:20px;width:auto}'   /* v6400 · DealPilot-Logo (Wortmarke) statt Text */
    + '.dpcv-brand .logo b{color:var(--wl-e8cc7a,#E8CC7A);font-weight:700}'
    + '.dpcv-brand .tag{margin-left:auto;font:700 10px "JetBrains Mono",monospace;letter-spacing:2px;color:var(--wl-c9a84c,#C9A84C)}'
    + '.dpcv-x{position:relative;width:32px;height:32px;border-radius:9px;background:#17130d;border:1.5px solid var(--wl-e8cc7a,#E8CC7A);color:var(--wl-e8cc7a,#E8CC7A);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0!important;min-height:0!important;flex:0 0 auto;font:600 18px/1 Inter,sans-serif}'
    + '.dpcv-x:hover{background:var(--wl-c9a84c,#C9A84C);color:#1a1508}'
    + '.dpcv-hero{background:linear-gradient(110deg,var(--wl-e8cc7a,#E8CC7A),var(--wl-c9a84c,#C9A84C) 60%,var(--wl-b8932f,#b8932f));padding:16px 22px 14px;flex:0 0 auto}'
    + '.dpcv-kick{font:700 11px "JetBrains Mono",monospace;letter-spacing:3px;color:#5a4a14;margin-bottom:5px;text-transform:uppercase}'
    + '.dpcv-hero h3{margin:0;font:700 22px/1.2 "Space Grotesk",Inter,system-ui,sans-serif;color:#1a1407}'
    + '.dpcv-hero p{margin:5px 0 0;font-size:13px;line-height:1.45;color:#3a2e08}'
    + '.dpcv-body{padding:14px 22px 8px;overflow:auto;flex:1 1 auto;min-height:0}'
    + '.dpcv-stand{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:6px 10px;border:1.5px solid #E5DECF;border-radius:12px;background:#fff;padding:11px 14px;font-size:13px;color:#2A2727}'
    + '.dpcv-stand .pkt{width:10px;height:10px;border-radius:50%;background:#CFC7B6;flex:0 0 auto}'
    + '.dpcv-stand.an .pkt{background:#3FA56C;box-shadow:0 0 0 3px rgba(63,165,108,.18)}'
    + '.dpcv-stand b{font-weight:600}'
    + '.dpcv-paket{margin-top:8px;display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:6px 12px;border:1.5px solid var(--wl-c9a84c,#C9A84C);border-radius:12px;background:#FBF6E9;padding:10px 14px;font-size:13px;line-height:1.45;color:#2A2727}'
    + '@media(max-width:560px){.dpcv-paket{grid-template-columns:1fr}.dpcv-paket .dpcv-link{justify-self:start}}'
    + '.dpcv-stand .rechts{justify-self:end}'
    + '.dpcv-link{border:0;background:transparent;padding:0;font:inherit;font-size:12.5px;color:#2A2727;text-decoration:underline;text-decoration-color:var(--wl-c9a84c,#C9A84C);text-underline-offset:3px;cursor:pointer;min-height:0}'
    + '.dpcv-wahl{display:flex;gap:8px;margin-top:12px}.dpcv-wahl button{flex:1;padding:9px 12px;border-radius:10px;border:1px solid rgba(5,5,5,.35);background:rgba(255,255,255,.35);color:#050505;font:600 13px Inter,system-ui,sans-serif;cursor:pointer}.dpcv-wahl button:hover,.dpcv-wahl button.an{background:#050505;border-color:#050505;color:var(--wl-e8cc7a,#E8CC7A)}'
    + '.dpcv-h{margin:18px 0 8px;font:600 10.5px "JetBrains Mono",monospace;letter-spacing:.12em;text-transform:uppercase;color:#7A7266}'
    + '.dpcv-schritte{list-style:none;margin:0;padding:0;counter-reset:s}'
    + '.dpcv-schritte li{position:relative;padding:0 0 12px 38px;font-size:13.5px;line-height:1.5;color:#2A2727;counter-increment:s}'
    + '.dpcv-schritte li::before{content:counter(s);position:absolute;left:0;top:0;width:26px;height:26px;border-radius:50%;background:#0a0a0a;color:var(--wl-e8cc7a,#E8CC7A);font:700 12px "JetBrains Mono",monospace;display:flex;align-items:center;justify-content:center}'
    + '.dpcv-schritte li::after{content:"";position:absolute;left:12.5px;top:28px;bottom:2px;width:1.5px;background:#E5DECF}'
    + '.dpcv-schritte li:last-child::after{display:none}'
    + '.dpcv-adr{display:flex;gap:8px;align-items:center;margin:7px 0 2px}'
    + '.dpcv-adr code{flex:1;min-width:0;padding:9px 11px;border-radius:9px;background:#F4EFE4;border:1px solid #E5DECF;font:500 12.5px "JetBrains Mono",monospace;color:#1d1b1b;word-break:break-all}'
    + '.dpcv-kopie{border:0;border-radius:9px;padding:9px 14px;font:600 13px Inter,system-ui,sans-serif;cursor:pointer;background:#0a0a0a;color:var(--wl-e8cc7a,#E8CC7A);white-space:nowrap;min-height:0;flex:0 0 auto}'
    + '.dpcv-kopie:hover{background:#1a1a1a}'
    + '.dpcv-kann{list-style:none;margin:0;padding:0;display:grid;gap:7px}'
    + '.dpcv-kann li{border:1px solid #EFE9DC;border-left:3px solid var(--wl-c9a84c,#C9A84C);border-radius:10px;background:#fff;padding:8px 11px;font-size:12.5px;line-height:1.5;color:#4A443B}'
    + '.dpcv-kann li strong{color:#1d1b1b;font-weight:600}'
    + '.dpcv-box{border:1px solid #EFE9DC;border-radius:12px;background:#FBF6E9;padding:11px 14px;font-size:12.5px;line-height:1.55;color:#4A443B}'
    + '.dpcv-box a{color:#2A2727;text-decoration:underline;text-decoration-color:var(--wl-c9a84c,#C9A84C);text-underline-offset:3px}'
    + '.dpcv-fuss{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 22px 18px;border-top:1px solid #EFE9DC;background:#FDFCFA;flex:0 0 auto}'
    + '.dpcv-fuss span{font-size:12px;color:#6B6356}'
    + '.dpcv-los{border:0;border-radius:10px;padding:11px 22px;font:600 14px Inter,system-ui,sans-serif;cursor:pointer;background:#0a0a0a;color:var(--wl-e8cc7a,#E8CC7A);min-height:0;flex:0 0 auto}'
    + '@media (max-width:560px){.dpcv-ov{padding:8px;place-items:start center}.dpcv-k{max-height:calc(100vh - 16px)}.dpcv-brand{padding:11px 12px 11px 16px}.dpcv-brand .tag{display:none}.dpcv-x{margin-left:auto}'
    + '.dpcv-hero{padding:14px 16px 12px}.dpcv-hero h3{font-size:19px}.dpcv-body{padding:12px 16px 6px}.dpcv-adr{flex-direction:column;align-items:stretch}.dpcv-fuss{padding:12px 16px 14px}.dpcv-fuss span{display:none}.dpcv-los{width:100%}.dpcv-stand{grid-template-columns:auto minmax(0,1fr)}.dpcv-stand .rechts{grid-column:2;justify-self:start}}';

  /* „Was Claude kann“ aus dem Hilfe-Thema 'claude' (help.js), Abschnitt 'Was Claude mit DealPilot kann': nur die
     Aufzählungspunkte. Der Text gehört der App (kein Fremdinhalt), <strong> bleibt. Fehlt die Hilfe, ein Verweis. */
  function kannListe() {
    try {
      var T = window.DealPilotHilfe && DealPilotHilfe.alleThemen ? DealPilotHilfe.alleThemen() : [];
      var t = T.filter(function (x) { return x.id === 'claude'; })[0];
      var s = t && t.sections.filter(function (x) { return /kann/i.test(x.h); })[0];
      if (!s) return '';
      return s.body.split('\n').filter(function (z) { return /^•/.test(z); }).map(function (z) {
        return '<li>' + z.replace(/^•\s*/, '') + '</li>';
      }).join('');
    } catch (e) { return ''; }
  }

  /* claude-pilot-1 · Datenschutz kurz aus der Wissensbasis (tools/claude-pilot-tabelle.mjs DATENSCHUTZ), sonst der bisherige Satz */
  /* v6400 · Befund Datenschutz-Entwurf 07.12.2026: der Satz nannte auch bei ChatGPT nur Claude und Anthropic. Jetzt je Anbieter:
     'claude' → Claude (Anthropic), 'chatgpt' → ChatGPT (OpenAI), 'beide' (Fenster mit Wahl) → beide. Grundlage bleibt die Wissensbasis
     (tools/claude-pilot-tabelle.mjs DATENSCHUTZ, für Claude geschrieben), umgeschrieben wird nur der Name des Assistenten und des Anbieters. */
  function datenschutzFuer(t, ziel) {
    t = String(t || '');
    if (ziel === 'chatgpt') return t.replace(/Anthropic als Anbieter von Claude/g, 'OpenAI als Anbieter von ChatGPT').replace(/Claude-Kontos/g, 'ChatGPT-Kontos')
      .replace(/Anthropic/g, 'OpenAI').replace(/Claude/g, 'ChatGPT');
    if (ziel === 'beide') return t.replace(/Was Claude abfragt, verarbeitet Anthropic als Anbieter von Claude nach den Bedingungen deines Claude-Kontos\./g,
      'Was der Assistent abfragt, verarbeitet sein Anbieter nach den Bedingungen deines Kontos dort: bei Claude Anthropic, bei ChatGPT OpenAI.')
      .replace(/kein Zugang von Claude/g, 'kein Zugang des Assistenten').replace(/an Claude/g, 'an den Assistenten (Claude oder ChatGPT)')
      .replace(/fragt Claude dich/g, 'fragt der Assistent dich').replace(/kann Claude nichts/g, 'kann er nichts');
    return t;
  }
  function datenschutzKurz(ziel) {
    var d = (window.DpPilotWissen && window.DpPilotWissen.datenschutz) || (window.DpClaudePilotWissen && window.DpClaudePilotWissen.datenschutz);   /* pilot-eins-1 */
    if (d && d.length) return d.map(function (x) { return esc(datenschutzFuer(x, ziel)); }).join(' ');
    return esc(datenschutzFuer('Namen, Mailadressen, Telefonnummern und Bankdaten Dritter gehen nur als Platzhalter wie [Name 1] an Claude. '
      + 'Bevor Claude etwas anlegt oder ändert, fragt Claude dich. Löschen kann Claude nichts. Trennen geht jederzeit unter Einstellungen › Konto. '
      + 'Was Claude abfragt, verarbeitet Anthropic als Anbieter von Claude nach den Bedingungen deines Claude-Kontos.', ziel));
  }

  function zuEinstellung() {
    try {
      sessionStorage.setItem('dp_sprung', JSON.stringify({ zu: 'einstellungen', tab: 'account', feld: HOST_ID }));
      if (window.DpSprung && DpSprung.ausfuehren) { DpSprung.ausfuehren(); return; }
    } catch (e) {}
    if (typeof window.showSettings === 'function') window.showSettings('account');
  }

  /* mcp-frei-1 (Marcel 04.12.2026) · DealPilot für Claude ist für alle frei, die Rechte hängen am Plan-Merkmal mcp_lesen
     (Migration 140, seit mcp-investor-1 Migration 146: Investor, Pro, Partner, nicht Starter). Ohne das Merkmal stehen in Claude nur Hilfe und
     Pakete bereit, das sagt der Hinweis vor dem Einrichten. Ohne gelesenen Plan kein Hinweis (nie raten). */
  function paketHinweis() {
    var f = null;
    try { f = (window.DealPilotPlanReady && window.DealPilotPlanReady.features) || (window.Sub && Sub.getCachedFeatures && Sub.getCachedFeatures()) || null; } catch (e) { f = null; }
    if (!f || f.mcp_lesen === true) return '';
    return '<div class="dpcv-paket"><span>Dein Paket enthält DealPilot für Claude noch nicht. Verbinden kannst du trotzdem, Claude findet dann aber nur Hilfe und Pakete. Objekte lesen, rechnen und anlegen kann Claude ab dem Paket Investor.</span>'
      + '<button type="button" class="dpcv-link" data-pakete>Pakete ansehen</button></div>';
  }

  /* chatgpt-1 · Marcel 06.12.2026 („können wir das auch mit OpenAI bzw. ChatGPT machen? … dann setz es um“). Schritte nach
     help.openai.com „Developer mode and MCP apps in ChatGPT“ (Stand 06.12.2026): nur im Browser, Plugins › Plus › „Add custom MCP
     server“, Pro nur lesen, Business und Enterprise/Edu auch schreiben (dort legen Admins und Inhaber an). Dateien/MCP/ANLEITUNG-CHATGPT.md */
  function gptSchritte(offen) {
    return '<details id="dpcv-gpt" class="dpcv-gpt"' + (offen ? ' open' : '') + ' style="margin-top:6px">'
      + '<summary class="dpcv-h" style="cursor:pointer;list-style:revert">So verbindest du ChatGPT</summary>'
      + '<ol class="dpcv-schritte" style="margin-top:8px">'
      + '<li>Öffne <b>chatgpt.com</b> im Browser am Rechner. In der ChatGPT-App geht das Einrichten nicht.</li>'
      + '<li>Geh links auf <b>Plugins</b>, klick auf das <b>Plus</b> und wähle <b>Add custom MCP server</b>. Fehlt der Eintrag, schalte unter Einstellungen › Apps › Erweiterte Einstellungen den <b>Developer Mode</b> ein und wähle dort <b>App erstellen</b>.</li>'
      + '<li>Trag als Name <b>DealPilot</b> ein und als Server-Adresse:'
      + '<div class="dpcv-adr"><code>' + esc(adresse()) + '</code><button type="button" class="dpcv-kopie" data-kopie>Adresse kopieren</button></div></li>'
      + '<li>Wähle als Anmeldung <b>OAuth</b>, bestätige den Hinweis und leg das Plugin an. DealPilot öffnet sich mit der Frage, ob ChatGPT sich verbinden darf.</li>'
      + '<li>Lies die Details, setz das Häkchen und klick auf <b>Zugriff erlauben</b>. Danach im Chat über das Plus <b>DealPilot</b> auswählen.</li>'
      + '</ol>'
      + '<div class="dpcv-box">In privaten Tarifen (Plus, Pro) lässt OpenAI eigene Connectoren meist nur lesen und rechnen. Anlegen und Ändern geht mit ChatGPT Business, Enterprise und Edu, dort richten Admins oder Inhaber den Connector ein. '
      + 'Was ChatGPT abfragt, verarbeitet OpenAI nach den Bedingungen deines ChatGPT-Kontos. Namen und Kontaktdaten Dritter gehen auch hier nur als Platzhalter hinaus.</div>'
      + '</details>';
  }

  /* v6270 · Skill „DealPilot und ViVi“ (Marcel 06.12.2026: „einen Skill bauen, der unseren MCP und den von ViVi nimmt … unter
     Verbindungen bzw. MCP angeben, mit Anleitung“). Quelle Dateien/MCP/skills/dealpilot-vivi, ZIP aus tools/skill-zip-bauen.mjs,
     Anleitung Dateien/MCP/ANLEITUNG-SKILL-VIVI.md. In ChatGPT gibt es keine Skills, dort derselbe Ablauf als Prompt „Abrechnung mit ViVi“. */
  var SKILL_ZIP = 'downloads/dealpilot-vivi-skill.zip?v=v6580';   /* v6580 · Skill mit Erklärung, Einstieg, allen Funktionen, Prüfung der Verbindungen zu Beginn und Makler-Hub · v6460a · Skill um mietpotenzial_objekt und mietpotenzial_portfolio · v6450 · Skill um marktzinsen, objekt_zielbild, objekt_steuer und Hochrechnung · v6430 · Skill um Buchhaltung mit ViVi und Hilfe und Fachfragen · v6420 · Skill um objekt_termine, objekt_verkauf, objekt_versicherungen, objekt_energie ergänzt */
  function skillSchritte() {
    return '<details id="dpcv-skill" class="dpcv-gpt" style="margin-top:6px">'
      + '<summary class="dpcv-h" style="cursor:pointer;list-style:revert">Skill für Abrechnungen mit ViVi</summary>'
      + '<p style="margin:8px 0 6px;font-size:13px;line-height:1.55;color:#4A443B">Mit diesem Skill nutzt Claude DealPilot und ViVi zusammen: Nebenkostenabrechnung prüfen, Anlage V vorbereiten, Mieteingänge gegen Soll, Mieterhöhungsspielraum und Jahresabschluss je Objekt. Claude liest und rechnet, geändert wird nur nach deinem Ja.</p>'
      + '<ol class="dpcv-schritte">'
      + '<li>Verbinde zuerst DealPilot wie oben. Empfohlen: auch den Connector von ViVi, Name <b>ViVi</b>, Adresse <code>https://mcp.vivi-immo.de/mcp</code>. Ohne ihn liest Claude ViVi über DealPilot, dann fehlen nur die Mietzahlungen je Monat.</li>'
      + '<li><a href="' + SKILL_ZIP + '" download="dealpilot-vivi-skill.zip" id="dpcv-skill-zip" style="color:#2A2727;text-decoration:underline;text-decoration-color:var(--wl-c9a84c,#C9A84C);text-underline-offset:3px"><b>Skill herunterladen</b></a> (ZIP-Datei, nicht entpacken).</li>'
      + '<li>In Claude <b>Einstellungen › Fähigkeiten</b> öffnen. Ist <b>Code-Ausführung und Dateierstellung</b> aus, einschalten.</li>'
      + '<li>Unter <b>Skills</b> auf <b>Skill hochladen</b> klicken und die ZIP-Datei wählen. Der Skill heißt danach <b>dealpilot-vivi</b> und ist eingeschaltet.</li>'
      + '<li>Im Chat einfach fragen, zum Beispiel „Prüf meine Nebenkostenabrechnung 2025 für die Lindenallee“.</li>'
      + '</ol>'
      + '<div class="dpcv-box">Skills gibt es je nach Claude-Tarif. In ChatGPT gibt es keine Skills, dort wählst du im Chat den Ablauf <b>Abrechnung mit ViVi</b> von DealPilot. Keine Steuer- und keine Rechtsberatung.</div>'
      + '</details>';
  }

  function anleitung(ziel) {
    var frei = window.DpVorschau && window.DpVorschau.frei ? window.DpVorschau.frei('mcp') : Promise.resolve(false);
    return frei.then(function (ok) {
      if (!ok) return false;
      if (!document.getElementById('dpcv-css')) { var st = document.createElement('style'); st.id = 'dpcv-css'; st.textContent = AL_CSS; document.head.appendChild(st); }
      var alt = document.getElementById('dpcv'); if (alt) alt.remove();
      /* pilot-eins-1 · Marcel 06.12.2026: „man muss innerhalb des Modals zweimal scrollen … das muss kompakter … bitte hell“.
         Statt des dunklen Chats (claude-pilot.js, eigener Scrollbereich) derselbe EINE Pilot wie unten rechts (pilot-eins.js),
         hell, mit Rubrik Claude vorgewählt: die Gruppen als zugeklappte Liste, je höchstens sechs Fragen, eine Antwort offen.
         Er hat KEINEN eigenen Scrollbereich, es scrollt nur der Rumpf des Fensters. Die Liste aus der Hilfe nur als Rückfall. */
      var pilot = !!(window.DpPilot && window.DpPilotWissen);
      var beide = ziel === 'beide', wer = beide ? 'Claude oder ChatGPT' : (ziel === 'chatgpt' ? 'ChatGPT' : 'Claude');   /* start-ki-1 */
      var kann = pilot ? '' : kannListe();
      var ov = document.createElement('div'); ov.id = 'dpcv'; ov.className = 'dpcv-ov';
      ov.innerHTML = '<div class="dpcv-k" role="dialog" aria-modal="true" aria-labelledby="dpcv-t">'
        + '<div class="dpcv-brand"><img class="logo" src="/assets/dealpilot-wortmarke.svg" alt="DealPilot" height="20"><span class="tag">VERBINDEN</span>'
        + '<button type="button" class="dpcv-x" data-zu aria-label="Schließen">×</button></div>'
        + '<div class="dpcv-hero"><div class="dpcv-kick">Connector · einmal einrichten</div><h3 id="dpcv-t">DealPilot mit ' + wer + ' verbinden</h3>'
        + '<p>Danach fragst du ' + wer + ' in ganz normalen Sätzen nach deinen Objekten, Kennzahlen und PDFs. ' + (beide ? 'Beide rechnen' : wer + ' rechnet') + ' mit denselben Rechenkernen wie die App.</p>'
        + (beide ? '<div class="dpcv-wahl" role="group" aria-label="Wo willst du DealPilot nutzen?"><button type="button" data-wahl="claude">Claude</button><button type="button" data-wahl="chatgpt">ChatGPT</button></div>' : '')
        + '</div>'   /* v6250 · Start › Mit ChatGPT verbinden · start-ki-1 · eine Kachel, Wahl im Fenster */
        + '<div class="dpcv-body">'
        + '<div class="dpcv-stand" id="dpcv-stand"><span class="pkt"></span><span>Stand der Verbindung wird geladen …</span></div>'
        + paketHinweis()   /* mcp-frei-1 */
        + '<div class="dpcv-h" id="dpcv-claude">So verbindest du Claude</div>'
        + '<ol class="dpcv-schritte">'
        + '<li>Öffne Claude am Rechner (claude.ai oder die Claude-App) und dort <b>Einstellungen › Connectors</b>.</li>'
        + '<li>Wähle <b>Eigenen Connector hinzufügen</b>.</li>'
        + '<li>Trag als Name <b>DealPilot</b> ein und als Adresse:'
        + '<div class="dpcv-adr"><code id="dpcv-adr">' + esc(adresse()) + '</code><button type="button" class="dpcv-kopie" data-kopie>Adresse kopieren</button></div></li>'
        + '<li>Klick auf <b>Verbinden</b>. DealPilot öffnet sich mit der Frage, ob Claude sich verbinden darf. Bist du nicht angemeldet, meldest du dich dort an, danach geht es von allein weiter.</li>'
        + '<li>Lies die Details, setz das Häkchen und klick auf <b>Zugriff erlauben</b>. Du bist zurück in Claude, der Connector gilt dann auch in der Claude-App auf dem Handy.</li>'
        + '</ol>'
        + gptSchritte(ziel === 'chatgpt')   /* chatgpt-1 */
        + skillSchritte()   /* v6270 */
        + '<div class="dpcv-h">Was Claude mit DealPilot kann</div>'
        + (pilot ? '<div id="dpcv-pilot"></div>' : (kann ? '<ul class="dpcv-kann">' + kann + '</ul>' : ''))
        + '<div class="dpcv-h">Datenschutz kurz</div>'
        + '<div class="dpcv-box">' + datenschutzKurz(beide ? 'beide' : (ziel === 'chatgpt' ? 'chatgpt' : 'claude')) + ' '
        + '<a href="https://dealpilot.immo/datenschutz.html" target="_blank" rel="noopener">Datenschutzerklärung</a> · '
        + '<button type="button" class="dpcv-link" data-hilfe>Mehr in der Hilfe</button></div>'
        + '</div>'
        + '<div class="dpcv-fuss"><span>Trennen geht jederzeit unter Einstellungen › Konto.</span><button type="button" class="dpcv-los" data-zu>Fertig</button></div>'
        + '</div>';
      document.body.appendChild(ov);
      if (ziel === 'chatgpt') { try { var g = ov.querySelector('#dpcv-gpt'); if (g) setTimeout(function () { g.scrollIntoView({ block: 'start' }); }, 60); } catch (x) {} }
      if (beide) {   /* start-ki-1 · Wahl Claude oder ChatGPT: springt zum Abschnitt, ChatGPT klappt auf */
        ov.querySelectorAll('[data-wahl]').forEach(function (b) { b.addEventListener('click', function () {
          ov.querySelectorAll('[data-wahl]').forEach(function (x) { x.classList.toggle('an', x === b); });
          var g = ov.querySelector('#dpcv-gpt'), z = b.getAttribute('data-wahl') === 'chatgpt' ? g : ov.querySelector('#dpcv-claude');
          if (g && z === g) g.open = true;
          if (z) try { z.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (x) {}
        }); });
      }
      if (ziel === 'skill') { try { var sk = ov.querySelector('#dpcv-skill'); if (sk) { sk.open = true; setTimeout(function () { sk.scrollIntoView({ block: 'start' }); }, 60); } } catch (x) {} }   /* v6270 */
      if (pilot) {
        try {
          DpPilot.mount(ov.querySelector('#dpcv-pilot'), { nurRubrik: 'claude', kompakt: true, onSprung: function (z) { if (z && z.video == null && !z.url) zu(); } });
        } catch (x) {}
      }
      function escTaste(e) { if (e.key === 'Escape' && document.getElementById('dpcv') === ov) { e.stopPropagation(); zu(); } }
      function zu() { ov.remove(); document.removeEventListener('keydown', escTaste, true); }
      document.addEventListener('keydown', escTaste, true);
      ov.addEventListener('click', function (e) {
        var t = e.target;
        if (t.closest('[data-zu]')) { zu(); return; }
        if (t.closest('[data-kopie]')) {
          try { navigator.clipboard.writeText(adresse()); t.closest('[data-kopie]').textContent = 'Kopiert ✓'; if (window.toast) window.toast('✓ Adresse kopiert'); } catch (x) {}
          return;
        }
        if (t.closest('[data-pakete]')) { zu(); if (typeof window.openPricingModal === 'function') window.openPricingModal(); return; }   /* mcp-frei-1 */
        if (t.closest('[data-hilfe]')) { zu(); if (window.DealPilotHilfe && DealPilotHilfe.oeffne) DealPilotHilfe.oeffne('claude'); return; }
        if (t.closest('[data-trennen]') || t.closest('[data-einst]')) { zu(); zuEinstellung(); }
      });
      api('').then(function (r) {
        var z = (r && r.zugaenge) || [], box = ov.querySelector('#dpcv-stand');
        if (!box) return;
        if (!z.length) { box.innerHTML = '<span class="pkt"></span><span><b>Noch nicht verbunden.</b> Folge den Schritten unten.</span>'; return; }
        var neu = z.slice().sort(function (a, b) { return String(b.created_at || '').localeCompare(String(a.created_at || '')); })[0];
        box.classList.add('an');
        box.innerHTML = '<span class="pkt"></span><span><b>Verbunden</b>' + (z.length > 1 ? ' (' + z.length + ' Verbindungen)' : '') + ', seit ' + esc(datum(neu.created_at)) + ', zuletzt genutzt ' + esc(datum(neu.zuletzt_at)) + '</span>'
          + '<span class="rechts"><button type="button" class="dpcv-link" data-trennen>Verwalten oder trennen</button></span>';
      }).catch(function () {
        var box = ov.querySelector('#dpcv-stand');
        if (box) box.innerHTML = '<span class="pkt"></span><span>Stand gerade nicht lesbar. </span><span class="rechts"><button type="button" class="dpcv-link" data-einst>In den Einstellungen ansehen</button></span>';
      });
      return true;
    });
  }

  window.DpMcpApps = { mount: mount, anleitung: anleitung, anbieterVon: anbieterVon, datenschutzKurz: datenschutzKurz, skillZip: SKILL_ZIP, VIVI_MCP: 'https://mcp.vivi-immo.de/mcp' };   /* v6280 · Verbindungen im Start liest Download und Adresse von hier */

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
