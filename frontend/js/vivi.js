'use strict';
/* ═══ js/vivi.js — v3950 · ViVi-ANBINDUNG IM BROWSER (Pakete V1 bis V3) ═══════════════════════════════
 *
 * Bauplan Dateien/Architektur/ViVi-Anbindung-2026-11-22.md. Marcels Regeln vom 22.11.2026:
 *   · einmal anlegen: „In ViVi anlegen“ in Deal-Aktion und in den Einstellungen (v4400, vorher am Objekt), mit Vorschau
 *   · v6330: in den Einstellungen auch mehrere Objekte auf einmal (Auswahl, Aktion, Ausführen), nacheinander über
 *     denselben Weg wie die Einzelanlage (anlegenSenden), mit Bestätigung, Fortschritt, Ergebnis je Zeile und Anhalten
 *   · danach nur lesen: „Jetzt abgleichen“ holt die Werte aus ViVi, nichts geht zurueck
 *   · verknuepfte Felder sind ausgegraut (js/vivi-felder.js)
 *
 * Vorschau-Funktion 'vivi' (backend/src/services/vorschau-funktionen.json): alles hier laeuft erst nach
 * DpViviZugang.frei(). Das Backend sperrt /api/v1/vivi zusaetzlich (routes/vivi.js).
 *
 * Teile:
 *   verbindungKarte(host)   Einstellungen › Konto › Externe Anbieter: Token eintragen, Test-Abruf, Liste
 *   aktionen()              Stand und Knoepfe fuer Objekt-Cockpit › ViVi und Deal-Aktion (v4510, vorher Leiste im Reiter Objekt)
 *   Vorschau-Fenster        #vivi-ov: Werte, Hinweise, fehlende Angaben, Account, Bestaetigung
 * Kundentexte ohne Gedankenstrich und Semikolon, keine Datenquellennamen.
 * ═════════════════════════════════════════════════════════════════════════════════════════════════ */
(function () {
  if (window.DpVivi) return;
  var ABGLEICH_NACH_MS = 6 * 60 * 60 * 1000;   /* beim Oeffnen neu lesen, wenn der Stand aelter ist */
  var _frei = null, _verbunden = null, _stand = null, _key = null, _laeuft = false;
  var _anlegenLaeuft = false;   /* v3967 · kein zweites Anlegen, solange eines laeuft (Doppelklick, zweiter Knopf) */

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function api(pfad, opt) {
    if (!(window.Auth && typeof window.Auth.apiCall === 'function')) return Promise.reject(new Error('Nicht angemeldet'));
    return window.Auth.apiCall(pfad, opt || { method: 'GET' });
  }
  function meldung(t) { try { if (window.toast) window.toast(t); else console.log('[vivi] ' + t); } catch (e) {} }
  function frei() {
    /* v4350 · kein eigener Merker mehr: DpViviZugang merkt sich nur eine echte Plan-Antwort */
    _frei = (window.DpViviZugang)
      ? window.DpViviZugang.frei().catch(function () { return false; })
      : Promise.resolve(false);
    return _frei;
  }
  function verbindung(neu) {
    if (_verbunden && !neu) return _verbunden;
    _verbunden = api('/vivi/verbindung').then(function (r) { return !!(r && r.vivi && r.vivi.exists); }).catch(function () { return false; });
    return _verbunden;
  }
  function standText(iso) {
    if (!iso) return 'noch nicht gelesen';
    var d = new Date(iso); if (isNaN(d.getTime())) return '';
    var z = function (n) { return ('0' + n).slice(-2); };
    return 'Stand ' + z(d.getDate()) + '.' + z(d.getMonth() + 1) + '.' + d.getFullYear() + ', ' + z(d.getHours()) + ':' + z(d.getMinutes());
  }

  function stil() {
    if ($('vivi-stil')) return;
    var s = document.createElement('style'); s.id = 'vivi-stil';
    s.textContent = [
      '.vivi-leiste{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;margin:10px 0 14px;padding:9px 12px;border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 35%, transparent);border-radius:10px;font:400 12.5px/1.4 Inter,system-ui,sans-serif}',
      '.vivi-leiste .vivi-marke{font:600 11px/1 "JetBrains Mono",ui-monospace,monospace;letter-spacing:.08em;text-transform:uppercase}',
      '.vivi-leiste .vivi-text{flex:1 1 220px;min-width:0}',
      '.vivi-leiste .vivi-knoepfe{display:flex;flex-wrap:wrap;gap:6px}',
      /* v4400 · Marcel 24.11.2026: Fenster im DealPilot-Design wie „Belege einlesen“ (.oabi-ov, modal-boarding-skin.js
         legt Obsidian-Leiste und Gold-Kopf darüber, Farben aus den Whitelabel-Token). Kein Schließen per Klick daneben. */
      '#vivi-ov.oabi-ov{z-index:99998}',
      '#vivi-ov .oabi-modal{width:min(760px,100%);max-height:92vh}',
      '#vivi-ov .oabi-body{padding:14px 22px 16px;font:400 13px/1.5 Inter,system-ui,sans-serif;color:var(--ch, #2A2727)}',
      '#vivi-ov .oabi-body p{margin:0 0 10px}',
      '#vivi-ov .oabi-foot{flex:none;align-items:center}',
      '#vivi-ov .vivi-wahlliste{display:flex;flex-direction:column;gap:6px;margin:6px 0}',
      '#vivi-ov .vivi-wahlliste label.vivi-wahl{margin:0;padding:9px 11px;border:1px solid var(--border, #E7E2DC);border-radius:10px;cursor:pointer}',
      '#vivi-ov .vivi-wahlliste label.vivi-wahl:has(input:checked){border-color:var(--wl-c9a84c, #C9A84C);background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 7%, #fff)}',
      '@media (max-width:640px){#vivi-ov.oabi-ov{padding:0;align-items:stretch}#vivi-ov .oabi-modal{max-height:none;height:100%;width:100%;border-radius:0;border:0}#vivi-ov .oabi-body{padding:12px 14px}}',
      '.vivi-obj-liste{margin-top:10px;border:1px solid var(--border, #E7E2DC);border-radius:10px;overflow:hidden}',
      /* v6330 · Marcel 06.12.2026: eine Liste mit fester Spaltenordnung (Auswahl, Objekt, Status, Knöpfe) statt Knöpfen,
         die je Zustand anders hießen und anders standen. Bei 390 px stehen Status und Knöpfe unter dem Objekt. */
      '.vivi-obj-liste .vivi-obj{display:grid;grid-template-columns:22px minmax(0,1fr) 150px 260px;align-items:center;gap:6px 12px;padding:9px 12px;border-top:1px solid var(--border, #E7E2DC);font:400 12.5px/1.4 Inter,system-ui,sans-serif}',
      '.vivi-obj-liste .vivi-obj:first-child{border-top:0}',
      '.vivi-obj-liste .vivi-obj-wahl{display:flex;align-items:center;justify-content:center}',
      '.vivi-obj-liste .vivi-obj-wahl input{width:16px;height:16px;margin:0;accent-color:var(--wl-c9a84c, #C9A84C);cursor:pointer}',
      '.vivi-obj-liste .vivi-obj-wahl input:disabled{opacity:.3;cursor:default}',
      '.vivi-obj-liste .vivi-obj-adr{min-width:0}',
      '.vivi-obj-liste .vivi-obj-st{display:block;color:var(--muted, #7A7370);font-size:11.5px}',
      '.vivi-obj-liste .vivi-obj-erg{display:block;font-size:11.5px;font-weight:600}',
      '.vivi-obj-liste .vivi-obj-erg.ok{color:#3FA56C}.vivi-obj-liste .vivi-obj-erg.fehler{color:#B8625C}.vivi-obj-liste .vivi-obj-erg.offen{color:var(--muted, #7A7370)}',
      '.vivi-obj-liste .vivi-pille{justify-self:start;display:inline-block;padding:3px 9px;border-radius:999px;font:600 10.5px/1.3 "JetBrains Mono",ui-monospace,monospace;letter-spacing:.04em;white-space:nowrap;border:1px solid var(--border, #E7E2DC);color:var(--muted, #7A7370);background:#fff}',
      '.vivi-obj-liste .vivi-pille.verknuepft{color:#3FA56C;border-color:rgba(63,165,108,.45);background:rgba(63,165,108,.07)}',
      '.vivi-obj-liste .vivi-pille.unterbrochen,.vivi-obj-liste .vivi-pille.geloescht{color:#B8625C;border-color:rgba(184,98,92,.4);background:rgba(184,98,92,.06)}',
      '.vivi-obj-liste .vivi-obj-k{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-start}',
      '.vivi-obj-liste .vivi-obj-k .btn{white-space:nowrap}',
      '.vivi-mf-leiste{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;margin-top:10px;padding:8px 12px;border:1px solid var(--border, #E7E2DC);border-radius:10px;background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 5%, #fff);font:400 12.5px/1.4 Inter,system-ui,sans-serif}',
      '.vivi-mf-leiste label{display:flex !important;align-items:center;gap:7px;cursor:pointer;margin:0 !important;width:auto !important;flex:none}',
      '.vivi-mf-leiste label input{width:16px;height:16px;margin:0;accent-color:var(--wl-c9a84c, #C9A84C)}',
      '.vivi-mf-leiste select{border:1px solid var(--border, #E7E2DC);border-radius:8px;padding:6px 8px;font:inherit;background:#fff;color:var(--ch, #2A2727);width:auto !important;flex:0 1 240px;min-width:0;max-width:100%;margin:0 !important;-webkit-appearance:menulist !important;appearance:auto !important;cursor:pointer}',
      '.vivi-mf-leiste .vivi-mf-los{margin-left:auto;width:auto;flex:none}',
      '@media (max-width:640px){.vivi-obj-liste .vivi-obj{grid-template-columns:22px minmax(0,1fr)}.vivi-obj-liste .vivi-pille,.vivi-obj-liste .vivi-obj-k{grid-column:2}.vivi-mf-leiste .vivi-mf-los{margin-left:0;width:100%}.vivi-mf-leiste select{flex:1 1 160px}}',
      '#vivi-ov .vivi-mf-tab td:first-child{width:42%}',
      '#vivi-ov .vivi-mf-tab td.ok{color:#3FA56C;font-weight:600}#vivi-ov .vivi-mf-tab td.fehler{color:#B8625C;font-weight:600}#vivi-ov .vivi-mf-tab td.laeuft{color:var(--wl-b8932f, #b8932f);font-weight:600}',
      '.vivi-obj-liste .vivi-obj-k .btn-ghost{border:1px solid var(--border, #E7E2DC) !important;background:#fff !important;color:var(--ch, #2A2727) !important}',
      '#vivi-ov table{width:100%;border-collapse:collapse;margin:8px 0;font-size:12.5px}',
      '#vivi-ov td,#vivi-ov th{padding:5px 6px;border-bottom:1px solid rgba(42,39,39,.1);text-align:left;vertical-align:top}',
      '#vivi-ov th{font:600 10px/1.2 "JetBrains Mono",ui-monospace,monospace;letter-spacing:.08em;text-transform:uppercase;color:#7A7370}',
      '#vivi-ov .vivi-notiz{color:#7A7370;font-size:11.5px}',
      '#vivi-ov .vivi-fehlt{border-left:3px solid #B8625C;padding:6px 10px;margin:8px 0;background:rgba(184,98,92,.07)}',
      '#vivi-ov .vivi-hinw{border-left:3px solid var(--wl-c9a84c, #C9A84C);padding:6px 10px;margin:8px 0;background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 7%, transparent)}',
      '#vivi-ov .vivi-fuss{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;margin-top:12px}',
      '#vivi-ov label.vivi-wahl{display:flex;gap:8px;align-items:center;margin:6px 0}',
    ].join('');
    document.head.appendChild(s);
  }

  /* ── Einstellungen: Verbindung ───────────────────────────────────── */
  function verbindungKarte(host) {
    if (!host) return;
    frei().then(function (ok) {
      if (!ok) { host.innerHTML = window.DpViviZugang ? window.DpViviZugang.upgradeHtml() : ''; return; }   /* v4350 · Starter/Free: Hinweis statt nichts */
      stil();
      host.innerHTML = '<div id="pk-vivi" style="border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 30%, transparent);border-radius:12px;padding:14px 15px;margin-top:14px">' +
        '<div style="display:flex;align-items:center;gap:10px;margin-bottom:4px"><span style="font-weight:700;font-size:15px">ViVi</span>' +
        '<span id="pk-vivi-badge" style="margin-left:auto;font-size:11px;font-family:JetBrains Mono,ui-monospace,monospace;padding:3px 9px;border-radius:999px;border:1px solid #ddd;color:#888">…</span></div>' +
        '<p class="hint" style="margin:0 0 12px">Verwaltung deiner Objekte. DealPilot legt ein Objekt einmal in ViVi an und liest danach nur noch. Den API-Token beantragst du in ViVi unter Einstellungen, Integrationen, API-Zugang. Zum Anlegen braucht der Token Schreibrecht.</p>' +
        '<div id="pk-vivi-body"><p class="hint">Lade Status…</p></div></div>';
      karteLaden();
    });
  }
  function karteLaden() {
    var body = $('pk-vivi-body'), badge = $('pk-vivi-badge'); if (!body) return;
    verbindung(true);
    api('/vivi/verbindung').then(function (r) {
      var m = (r && r.vivi) || { exists: false };
      if (badge) { badge.textContent = m.exists ? 'Token gespeichert' : 'Nicht verbunden'; badge.style.color = m.exists ? '#3FA56C' : '#888'; }
      if (!m.exists) {
        body.innerHTML = '<label style="display:block;font-family:JetBrains Mono,ui-monospace,monospace;font-size:10px;letter-spacing:.1em;color:#888;text-transform:uppercase;margin-bottom:5px">API-Token</label>' +
          '<input id="pk-vivi-input" type="password" autocomplete="off" spellcheck="false" placeholder="Token aus ViVi" style="width:100%;border:1px solid #ddd;border-radius:8px;padding:10px 11px;font-family:JetBrains Mono,ui-monospace,monospace;font-size:13px">' +
          '<div style="margin-top:11px"><button type="button" class="btn btn-gold" id="pk-vivi-speichern">ViVi verbinden</button></div>' +
          '<p class="hint" style="margin-top:8px;font-size:11px">Der Token wird verschlüsselt gespeichert und nur für deine Anfragen an ViVi benutzt.</p>';
        $('pk-vivi-speichern').onclick = function () {
          var v = ($('pk-vivi-input').value || '').trim(); if (!v) { alert('Bitte den Token eintragen.'); return; }
          api('/vivi/verbindung', { method: 'PUT', body: { token: v } }).then(function () { return probe(true); }).catch(function (e) { alert((e && e.message) || 'Speichern fehlgeschlagen.'); karteLaden(); });
        };
        return;
      }
      body.innerHTML = '<input type="text" disabled value="' + esc('••••••••••••' + (m.hint || '')) + '" style="width:100%;border:1px solid #ddd;border-radius:8px;padding:10px 11px;font-family:JetBrains Mono,ui-monospace,monospace;font-size:13px;color:#777;background:#f4f3ee">' +
        '<div style="display:flex;gap:9px;flex-wrap:wrap;margin-top:11px">' +
          '<button type="button" class="btn btn-sm btn-ghost" id="pk-vivi-probe">Verbindung testen</button>' +
          '<button type="button" class="btn btn-sm" id="pk-vivi-loeschen" style="color:#B8625C;border:1px solid #e3c9c4;background:#fff">Token löschen</button></div>' +
        '<div id="pk-vivi-ergebnis" class="hint" style="margin-top:8px"></div><div id="pk-vivi-objekte" class="hint" style="margin-top:8px"></div>' +
        '<div id="pk-vivi-steuer"></div><div id="pk-vivi-import-host"></div>';   /* v4050 · Objekte aus ViVi uebernehmen (js/vivi-import.js) */   /* v4020 · Steuerjahre aus ViVi: aus, Vorschlag, automatisch, je Kategorie (js/vivi-steuer-abgleich.js, nicht bei Einsteiger) */
      try { if (window.DpViviSteuer) window.DpViviSteuer.einstellungKarte($('pk-vivi-steuer')); } catch (e) {}
      try { if (window.DpViviImport) window.DpViviImport.karte($('pk-vivi-import-host')); } catch (e) {}
      $('pk-vivi-probe').onclick = function () { probe(false); };
      $('pk-vivi-loeschen').onclick = function () {
        if (!confirm('ViVi-Token in DealPilot löschen? Verknüpfte Objekte bleiben verknüpft, werden aber nicht mehr gelesen.')) return;
        api('/vivi/verbindung', { method: 'DELETE' }).then(karteLaden).catch(function () { alert('Löschen fehlgeschlagen.'); });
      };
      objektListe();
    }).catch(function () { body.innerHTML = '<p class="hint">ViVi ist gerade nicht verfügbar.</p>'; });
  }

  /* v4400 · Marcel 24.11.2026: Anlegen und Verknüpfen auch hier, je Objekt. Gelistet werden deine gewonnenen bzw.
     Bestandsobjekte (wie Deal-Aktion: _deal_won oder Ankauf festgeschrieben) und alles, was schon verknüpft ist.
     Kundenstände eines Partners (kunde_ziel 'kunde') nie. */
  /* v6330 · Marcel 06.12.2026: „Bei den Objekten in den Einstellungen werden die aufgelistet und dahinter immer
     unterschiedlich ‚in ViVi anlegen‘. Das geht doch bestimmt auch mit einem Dropdown und Auswahl mit Mehrfachauswahl.“
     Gemessen vorher (1280 px): je Zustand ein anderer Knopf (In ViVi anlegen, Neu in ViVi anlegen, Fortsetzen, keiner),
     rechtsbündig in Gruppen verschiedener Breite, also an x = 514, 544 oder 687. Jetzt: feste Spalten Auswahl, Objekt,
     Status (Pille), Knöpfe. Oben die Aktionsleiste mit „Alle auswählen“, Aktion und „Ausführen (n)“.
     Die Mehrfachausführung nimmt denselben Weg wie die Einzelanlage (anlegenSenden, abgleichenSenden), nacheinander. */
  var _liste = [];          /* [{id, adr, art: anlegbar|verknuepft|laeuft, zustand}] der zuletzt gezeichneten Liste */
  var _ergebnis = {};       /* id -> {zustand: ok|fehler|offen, text} aus dem letzten Mehrfachlauf */
  var _mfAktion = 'anlegen';
  var MF_AKTIONEN = { anlegen: { text: 'In ViVi anlegen', art: 'anlegbar' }, abgleichen: { text: 'Mit ViVi abgleichen', art: 'verknuepft' } };
  function adresse(o) { return ([o.str, o.hnr].filter(Boolean).join(' ') + (o.ort ? ', ' + o.ort : '')) || o.name || ''; }
  function objektListe() {
    var ziel = $('pk-vivi-objekte'); if (!ziel) return;
    Promise.all([
      api('/vivi/objekte').then(function (r) { return (r && r.objekte) || []; }).catch(function () { return []; }),
      api('/objects').then(function (r) { return (r && (r.items || r.objects)) || []; }).catch(function () { return []; })
    ]).then(function (x) {
      var ziel2 = $('pk-vivi-objekte'); if (!ziel2) return;
      var V = {}; x[0].forEach(function (v) { V[String(v.object_id)] = v; });
      var L = x[1].filter(function (o) {
        if (o.kunde_ziel === 'kunde') return false;
        return V[String(o.id)] || o.deal_won === true || !!o.ankauf_stichtag || !!o.ankauf_kurz;
      });
      if (!L.length) { _liste = []; ziel2.innerHTML = '<p class="hint" style="margin:0">Noch kein Objekt im Bestand. Anlegen und Verknüpfen geht, sobald ein Objekt gewonnen ist.</p>'; return; }
      _liste = L.map(function (o) {
        var v = V[String(o.id)], z = v ? v.anlage_status : null, e = { id: String(o.id), kuerzel: o.kuerzel || o.seq_no || '', adr: adresse(o) };
        if (z === 'fertig') { e.art = 'verknuepft'; e.pille = 'Verknüpft'; e.st = standText(v.letzter_abruf) + (v.letzter_fehler ? ' · ' + v.letzter_fehler : ''); }
        else if (v && v.anlage_status === 'geloescht') {   /* v5390t5 · Pille „In ViVi gelöscht“, Knöpfe neu anlegen und Verknüpfen */ e.art = 'anlegbar'; e.pille = 'In ViVi gelöscht'; e.kl = 'geloescht'; e.st = 'Deine Werte bleiben in DealPilot. Neu anlegen oder verknüpfen.'; e.verkn = true; }
        else if (z === 'abgebrochen') { e.art = 'anlegbar'; e.pille = 'Unterbrochen'; e.kl = 'unterbrochen'; e.st = 'Anlegen setzt an der letzten Stelle fort.'; }
        else if (v) { e.art = 'laeuft'; e.pille = 'Läuft'; e.st = 'Übertragung läuft'; }
        else { e.art = 'anlegbar'; e.pille = 'Nicht verknüpft'; e.st = ''; e.verkn = true; }
        return e;
      });
      zeichneListe();
    });
  }
  function zeichneListe() {
    var ziel = $('pk-vivi-objekte'); if (!ziel) return;
    var art = MF_AKTIONEN[_mfAktion].art;
    var gewaehlt = {}; Array.prototype.forEach.call(ziel.querySelectorAll('input.vivi-mf-wahl:checked'), function (c) { gewaehlt[c.value] = true; });
    var opts = Object.keys(MF_AKTIONEN).map(function (k) { return '<option value="' + k + '"' + (k === _mfAktion ? ' selected' : '') + '>' + esc(MF_AKTIONEN[k].text) + '</option>'; }).join('');
    ziel.innerHTML = '<b>Deine Objekte im Bestand</b>' +
      '<div class="vivi-mf-leiste" role="toolbar" aria-label="Mehrere Objekte">' +
        '<label><input type="checkbox" class="vivi-mf-alle"> Alle auswählen</label>' +
        '<select class="vivi-mf-aktion" aria-label="Aktion">' + opts + '</select>' +
        '<button type="button" class="btn btn-sm btn-gold vivi-mf-los" disabled>Ausführen (0)</button>' +
      '</div>' +
      '<div class="vivi-obj-liste">' + _liste.map(function (e) {
        var passt = e.art === art, erg = _ergebnis[e.id];
        var k = '';
        if (e.art === 'anlegbar') k = '<button type="button" class="btn btn-sm btn-gold" data-vivi-obj="anlegen" data-id="' + esc(e.id) + '">In ViVi anlegen</button>' +
          (e.verkn ? '<button type="button" class="btn btn-sm btn-ghost" data-vivi-obj="zuordnen" data-id="' + esc(e.id) + '">Verknüpfen</button>' : '');
        return '<div class="vivi-obj" data-id="' + esc(e.id) + '" data-art="' + e.art + '">' +
          '<span class="vivi-obj-wahl"><input type="checkbox" class="vivi-mf-wahl" value="' + esc(e.id) + '" aria-label="' + esc(e.adr) + ' auswählen"' + (passt ? (gewaehlt[e.id] ? ' checked' : '') : ' disabled') + '></span>' +
          '<span class="vivi-obj-adr"><b>' + esc(e.kuerzel) + '</b> ' + esc(e.adr) +
            (e.st ? '<span class="vivi-obj-st">' + esc(e.st) + '</span>' : '') +
            (erg ? '<span class="vivi-obj-erg ' + erg.zustand + '">' + esc(erg.text) + '</span>' : '') + '</span>' +
          '<span class="vivi-pille ' + (e.kl || (e.art === 'verknuepft' ? 'verknuepft' : '')) + '">' + esc(e.pille) + '</span>' +
          '<span class="vivi-obj-k">' + k + '</span></div>';
      }).join('') + '</div>';
    mfZaehlen();
  }
  function mfGewaehlt() {
    var ziel = $('pk-vivi-objekte'); if (!ziel) return [];
    return Array.prototype.map.call(ziel.querySelectorAll('input.vivi-mf-wahl:checked:not(:disabled)'), function (c) { return c.value; });
  }
  function mfZaehlen() {
    var ziel = $('pk-vivi-objekte'); if (!ziel) return;
    var n = mfGewaehlt().length, frei0 = ziel.querySelectorAll('input.vivi-mf-wahl:not(:disabled)').length;
    var los = ziel.querySelector('.vivi-mf-los'); if (los) { los.textContent = 'Ausführen (' + n + ')'; los.disabled = !n || _anlegenLaeuft; }
    var alle = ziel.querySelector('.vivi-mf-alle');
    if (alle) { alle.disabled = !frei0; alle.checked = !!frei0 && n === frei0; alle.indeterminate = n > 0 && n < frei0; }
  }
  document.addEventListener('change', function (ev) {
    var t = ev.target; if (!t || !t.closest || !t.closest('#pk-vivi-objekte')) return;
    if (t.classList.contains('vivi-mf-aktion')) { _mfAktion = MF_AKTIONEN[t.value] ? t.value : 'anlegen'; zeichneListe(); return; }
    if (t.classList.contains('vivi-mf-alle')) { var an = t.checked; Array.prototype.forEach.call($('pk-vivi-objekte').querySelectorAll('input.vivi-mf-wahl:not(:disabled)'), function (c) { c.checked = an; }); }
    mfZaehlen();
  });
  document.addEventListener('click', function (ev) {
    var los = ev.target && ev.target.closest ? ev.target.closest('#pk-vivi-objekte .vivi-mf-los') : null;
    if (los) { ev.preventDefault(); if (!los.disabled) mehrfach(_mfAktion, mfGewaehlt()); return; }
    var b = ev.target && ev.target.closest ? ev.target.closest('#pk-vivi-objekte [data-vivi-obj]') : null;
    if (!b) return;
    ev.preventDefault();
    var id = b.getAttribute('data-id');
    if (b.getAttribute('data-vivi-obj') === 'anlegen') anlegen(id); else zuordnen(id);
  });

  /* ── Mehrfachlauf (v6330) ───────────────────────────────────────────
     Kern ohne Oberfläche, damit tools/vivi-pruefen.mjs (MF) ihn mit gestellter ViVi-Antwort prüft:
       ids        Objekt-IDs in Reihenfolge
       schritt    function (id) -> Promise, DERSELBE Weg wie die Einzelaktion (anlegenSenden bzw. abgleichenSenden)
       opt.melde  function (id, zustand, text), zustand: laeuft | ok | fehler | offen
       opt.gestoppt function () -> true, wenn angehalten wurde (vor dem nächsten Objekt geprüft, nie mitten in einem)
       opt.pause  ms zwischen zwei Objekten (Anfragebremse: ViVi 60 je Minute, eine Anlage braucht viele Anfragen)
       opt.warte  function (ms) -> Promise (Prüfer ersetzt die Uhr)
     Nacheinander, nie gleichzeitig. Meldet ViVi oder DealPilot die Bremse (429) oder fehlt die Verbindung (401, 403,
     428), endet die Runde: die übrigen Objekte bleiben unberührt und werden als „nicht gestartet“ gemeldet. */
  function mehrfachLauf(ids, schritt, opt) {
    opt = opt || {};
    var melde = opt.melde || function () {}, gestoppt = opt.gestoppt || function () { return false; };
    var pause = opt.pause == null ? 2000 : opt.pause;
    var warte = opt.warte || function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    var erg = { ok: [], fehler: [], offen: [], angehalten: false, bremse: false };
    var rest = function (ab, text) { for (var j = ab; j < ids.length; j++) { erg.offen.push(ids[j]); melde(ids[j], 'offen', text); } };
    var i = 0;
    function weiter() {
      if (i >= ids.length) return Promise.resolve(erg);
      if (gestoppt()) { erg.angehalten = true; rest(i, 'Nicht gestartet, du hast angehalten.'); return Promise.resolve(erg); }
      var id = ids[i];
      melde(id, 'laeuft', 'Läuft…');
      return Promise.resolve().then(function () { return schritt(id); }).then(function () {
        erg.ok.push(id); melde(id, 'ok', opt.okText || 'Erledigt');
        return true;
      }, function (e) {
        var st = e && e.status, code = e && e.code;
        erg.fehler.push(id); melde(id, 'fehler', 'Fehler: ' + ((e && e.message) || 'unbekannt'));
        if (st === 429 || code === 'bremse_429' || code === 'bremse_lokal') { erg.bremse = true; return false; }
        if (st === 401 || st === 403 || st === 428) return false;
        return true;
      }).then(function (fortsetzen) {
        i++;
        if (!fortsetzen) { rest(i, erg.bremse ? 'Nicht gestartet. ViVi bremst gerade die Anfragen, bitte in einer Minute erneut versuchen.' : 'Nicht gestartet.'); return erg; }
        if (i >= ids.length) return erg;
        return warte(pause).then(weiter);
      });
    }
    return weiter();
  }
  /* Der vorhandene Weg je Objekt. Die Einzelanlage (anlegen) und der Abgleich des offenen Objekts nehmen ihn auch. */
  function anlegenSenden(key, opt) {
    var b = {}; Object.keys(opt || {}).forEach(function (k) { b[k] = opt[k]; }); b.bestaetigt = true;
    return api('/vivi/objekt/' + encodeURIComponent(key) + '/anlegen', { method: 'POST', body: b, timeout: 240000 });
  }
  function abgleichenSenden(key) {
    return api('/vivi/objekt/' + encodeURIComponent(key) + '/abrufen', { method: 'POST', body: {}, timeout: 90000 });
  }

  /* Bestätigung mit der Liste, dann der Lauf mit Fortschritt je Objekt. Schließen nur über Knöpfe, × und Esc
     (Esc nicht, solange es läuft), nie per Klick daneben. */
  function mehrfach(aktion, ids) {
    var A = MF_AKTIONEN[aktion]; if (!A || !ids || !ids.length) return;
    if (_anlegenLaeuft) { meldung('Die Übernahme nach ViVi läuft schon.'); return; }
    var E = {}; _liste.forEach(function (e) { E[e.id] = e; });
    ids = ids.filter(function (id) { return E[id] && E[id].art === A.art; });
    if (!ids.length) return;
    frei().then(function (ok) {
      if (!ok) return;
      stil();
      var anl = aktion === 'anlegen';
      var ov = fenster(anl ? 'Mehrere Objekte in ViVi anlegen' : 'Mehrere Objekte mit ViVi abgleichen',
        anl ? 'Jedes Objekt geht einmal an ViVi, eines nach dem anderen. Danach liest DealPilot nur noch aus ViVi und schreibt nichts zurück.'
            : 'DealPilot holt für jedes Objekt den aktuellen Stand aus ViVi. Nach ViVi geht dabei nichts.', '<p>Lade…</p>');
      var zeile = function (id, text, kl) { return '<tr data-id="' + esc(id) + '"><td><b>' + esc(E[id].kuerzel) + '</b> ' + esc(E[id].adr) + '</td><td class="' + (kl || '') + '">' + esc(text) + '</td></tr>'; };
      var tabelle = function (Z) { return '<table class="vivi-mf-tab"><thead><tr><th>Objekt</th><th>Stand</th></tr></thead><tbody>' + Z.join('') + '</tbody></table>'; };
      var bereit = ids.slice(), vorab = {}, accounts = null, optionen = {};
      var bestaetigen = function () {
        var zz = ids.map(function (id) { return vorab[id] ? zeile(id, vorab[id], 'fehler') : zeile(id, anl ? 'Bereit' : 'Wird abgeglichen'); });
        var acc = (accounts && accounts.length > 1) ? '<label class="vivi-wahl">Bereich in ViVi <select id="vivi-account">' + accounts.map(function (a) {
          return '<option value="' + esc(a.id) + '"' + (a.is_default ? ' selected' : '') + '>' + esc(a.name) + (a.label ? ' (' + esc(a.label) + ')' : '') + '</option>'; }).join('') + '</select></label>' : '';
        var wahl = anl ? acc +
          '<label class="vivi-wahl"><input type="checkbox" id="vivi-platzhalter"' + (optionen.platzhalter_namen ? ' checked' : '') + '> Mieternamen durch Platzhalter ersetzen</label>' +
          '<label class="vivi-wahl"><input type="checkbox" id="vivi-muster"' + (optionen.muster_anschrift ? ' checked' : '') + '> Anschrift durch Musteranschrift ersetzen' + (optionen.testbetrieb ? ' (Testbetrieb)' : '') + '</label>' +
          '<label class="vivi-wahl">Miete fällig am <input type="number" id="vivi-faellig" min="1" max="31" value="3" style="width:64px"> des Monats</label>' : '';
        inhalt(ov,
          '<p>' + (anl ? (bereit.length === 1 ? 'Dieses Objekt wird in ViVi angelegt.' : 'Diese ' + bereit.length + ' Objekte werden nacheinander in ViVi angelegt.') + ' Verknüpfte Felder sind danach in DealPilot ausgegraut.'
                      : (bereit.length === 1 ? 'Dieses Objekt wird abgeglichen.' : 'Diese ' + bereit.length + ' Objekte werden nacheinander abgeglichen.')) + '</p>' +
          (bereit.length < ids.length ? '<div class="vivi-fehlt">' + (ids.length - bereit.length) + (ids.length - bereit.length === 1 ? ' Objekt wird übersprungen, weil Angaben fehlen.' : ' Objekte werden übersprungen, weil Angaben fehlen.') + ' Ergänze sie im Objekt und lege es danach an.</div>' : '') +
          tabelle(zz) + wahl +
          (anl && bereit.length > 2 ? '<div class="vivi-hinw">Ein Mehrfamilienhaus braucht bis zu zwei Minuten, weil ViVi alle Mieten ab Mietbeginn anlegt. Zwischen zwei Objekten wartet DealPilot kurz, damit ViVi nicht bremst.</div>' : ''),
          fk('vivi-abbrechen', 'Abbrechen') + (bereit.length ? fk('vivi-mf-start', anl ? 'Jetzt ' + bereit.length + ' in ViVi anlegen' : 'Jetzt ' + bereit.length + ' abgleichen', true) : ''));
        $('vivi-abbrechen').onclick = schliessen;
        var st = $('vivi-mf-start'); if (st) st.onclick = starten;
      };
      var starten = function () {
        if (_anlegenLaeuft) return;
        var pz = $('vivi-platzhalter'), ma = $('vivi-muster'), ft = $('vivi-faellig'), ac = $('vivi-account');
        var o = anl ? { platzhalter_namen: !!(pz && pz.checked), muster_anschrift: !!(ma && ma.checked), faellig_tag: ft ? Number(ft.value) || 3 : 3, account_id: ac && ac.value ? ac.value : null } : null;
        var halt = false;
        _anlegenLaeuft = true; mfZaehlen();
        var zz = ids.map(function (id) { return vorab[id] ? zeile(id, 'Übersprungen, ' + vorab[id], 'fehler') : zeile(id, 'Wartet'); });
        inhalt(ov, '<p id="vivi-mf-kopf">Läuft, 0 von ' + bereit.length + ' erledigt. Bitte das Fenster offen lassen.</p>' + tabelle(zz),
          fk('vivi-mf-halt', 'Anhalten'));
        $('vivi-mf-halt').onclick = function () { halt = true; this.disabled = true; this.textContent = 'Hält nach dem laufenden Objekt an'; };
        var fertigN = 0;
        var melde = function (id, zustand, text) {
          var td = ov.querySelector('tr[data-id="' + id + '"] td:last-child');
          if (td) { td.className = zustand; td.textContent = text; }
          if (zustand !== 'laeuft') {
            _ergebnis[id] = { zustand: zustand, text: (anl ? 'Letzter Lauf: ' : 'Letzter Abgleich: ') + text };
            if (zustand !== 'offen') fertigN++;
            var kopf = $('vivi-mf-kopf'); if (kopf) kopf.textContent = 'Läuft, ' + fertigN + ' von ' + bereit.length + ' erledigt. Bitte das Fenster offen lassen.';
          }
        };
        mehrfachLauf(bereit, function (id) {
          return anl ? anlegenSenden(id, o) : abgleichenSenden(id).then(function (r) { if (id === _key && window._currentObjKey === id) werteAnwenden(r); return r; });
        }, { melde: melde, gestoppt: function () { return halt; }, pause: anl ? 2000 : 1200, okText: anl ? 'In ViVi angelegt' : 'Abgeglichen' })
          .then(function (erg) {
            _anlegenLaeuft = false;
            var kopf = $('vivi-mf-kopf');
            if (kopf) {
              kopf.className = 'vivi-mf-fertig';
              kopf.textContent = (anl ? erg.ok.length + ' angelegt' : erg.ok.length + ' abgeglichen') +
                (erg.fehler.length ? ', ' + erg.fehler.length + ' mit Fehler' : '') + (erg.offen.length ? ', ' + erg.offen.length + ' nicht gestartet' : '') + '.' +
                (erg.bremse ? ' ViVi bremst gerade die Anfragen. Bitte in einer Minute die übrigen erneut starten.' : '');
            }
            var f = ov.querySelector('#vivi-fuss'); if (f) f.innerHTML = fk('vivi-abbrechen', 'Schließen');
            var s = $('vivi-abbrechen'); if (s) s.onclick = schliessen;
            if (anl && erg.ok.length) meldung(erg.ok.length === 1 ? 'Ein Objekt in ViVi angelegt' : erg.ok.length + ' Objekte in ViVi angelegt');
            try { if (window.DpBuchhaltung) window.DpBuchhaltung.zeigen(); } catch (x) {}
            objektListe();
            if (anl && _key && erg.ok.indexOf(String(_key)) >= 0) abgleichen(true);
          });
      };
      if (!anl) { bestaetigen(); return; }
      /* Vorschau je Objekt (schreibt nichts, fragt ViVi nicht): wo Angaben fehlen, wird das Objekt übersprungen */
      var vorschauen = ids.reduce(function (p, id) {
        return p.then(function () {
          return api('/vivi/objekt/' + encodeURIComponent(id) + '/vorschau', { method: 'POST', body: {} }).then(function (v) {
            if (v && v.optionen && optionen.platzhalter_namen === undefined) optionen = v.optionen;
            if (v && v.gesperrt) vorab[id] = 'schon mit ViVi verknüpft';
            else if (v && !v.ok) vorab[id] = 'es fehlen ' + (v.fehlt || []).map(function (f) { return f.text; }).join(', ');
          }).catch(function (e) { vorab[id] = (e && e.message) || 'Vorschau nicht möglich'; });
        });
      }, Promise.resolve());
      Promise.all([vorschauen, api('/vivi/verbindung/probe', { method: 'POST', body: {} }).then(function (r) { accounts = (r && r.accounts) || null; }).catch(function () { accounts = null; })])
        .then(function () { bereit = ids.filter(function (id) { return !vorab[id]; }); bestaetigen(); });
    });
  }
  function probe(nachSpeichern) {
    var ziel = $('pk-vivi-ergebnis');
    if (ziel) ziel.textContent = 'Frage ViVi…';
    return api('/vivi/verbindung/probe', { method: 'POST', body: {} }).then(function (r) {
      if (nachSpeichern) karteLaden();
      setTimeout(function () {
        var z = $('pk-vivi-ergebnis'); if (!z) return;
        var a = (r && r.accounts) || [];
        z.innerHTML = '<span style="color:#3FA56C">Verbunden.</span> ' + (a.length ? 'Bereiche in ViVi: ' + a.map(function (x) { return esc(x.name) + (x.label ? ' (' + esc(x.label) + ')' : ''); }).join(', ') : 'Keine Bereiche gemeldet.');
      }, nachSpeichern ? 400 : 0);
      meldung('ViVi verbunden');
      verbindung(true);
    }).catch(function (e) {
      if (nachSpeichern) karteLaden();
      setTimeout(function () { var z = $('pk-vivi-ergebnis'); if (z) z.innerHTML = '<span style="color:#B8625C">' + esc((e && e.message) || 'Test fehlgeschlagen') + '</span>'; }, nachSpeichern ? 400 : 0);
    });
  }

  /* ── Stand und Aktionen (v4510) ─────────────────────────────────────
     Marcel 24.11.2026: „Im Tab Objekt kann auf jeden Fall diese ViVi-Pille raus. Abgleich mit ViVi, jetzt abgleichen,
     alles selbst festlegen, Verknüpfung löschen. Das gehört nicht in diesen Tab.“ Bis v4400 stand die Leiste
     #vivi-leiste unter dem Kopf des Reiters Objekt (nur verknüpft). Seit v4510 gibt es sie dort nicht mehr. Stand und
     Aktionen stehen jetzt an zwei Stellen, beide aus aktionen():
       · Objekt-Cockpit › ViVi, Zeile unter dem Kopf (js/vivi-reiter.js)
       · Deal-Aktion unter Gewonnen (js/buchhaltung-verbinden.js, Anbieter-Feld aktionen)
     Die ausgegrauten Felder erklären sich weiter selbst (Schloss mit Hinweis, js/vivi-felder.js).
     Die Knöpfe tragen data-vivi in einem Behälter mit data-vivi-akt, der Klick-Griff unten fängt sie überall. */
  function aktionen(knopfKlasse) {
    var st = _stand || {};
    if (!_key || !st.verknuepft) return null;
    var k = knopfKlasse || 'btn btn-sm btn-ghost';
    var n = Object.keys(st.felder || {}).length;
    var punkte = [];
    punkte.push(standText(st.letzter_abruf));
    punkte.push(n ? n + ' Felder kommen aus ViVi und sind ausgegraut' : 'noch keine Werte gelesen');
    var ze = window.DpViviFelder && window.DpViviFelder.anzahlEigen ? window.DpViviFelder.anzahlEigen() : { alle: 0, eigen: 0 };
    if (ze.eigen) punkte.push(ze.eigen + ' davon legst du selbst fest');
    if (st.info && st.info.restschuld_heute && st.info.restschuld_heute.wert != null) punkte.push('Restschuld laut ViVi ' + Math.round(st.info.restschuld_heute.wert).toLocaleString('de-DE') + ' €' +
      (st.info.restschuld_heute.sondertilgung ? ' nach ' + Math.round(st.info.restschuld_heute.sondertilgung).toLocaleString('de-DE') + ' € Sondertilgung' : ''));
    if (st.letzter_fehler) punkte.push('Letzter Abruf: ' + st.letzter_fehler);
    var knoepfe = '<button type="button" class="' + k + '" data-vivi="abgleichen" title="Holt den aktuellen Stand aus ViVi. Nach ViVi geht dabei nichts.">Jetzt abgleichen</button>'
      + (ze.alle && ze.eigen < ze.alle ? '<button type="button" class="' + k + '" data-vivi="alle-selbst" title="Alle Werte aus ViVi in DealPilot selbst festlegen. Sie werden nicht nach ViVi übertragen.">Alle selbst festlegen</button>' : '')
      + (ze.eigen ? '<button type="button" class="' + k + '" data-vivi="alle-vivi" title="Alle eigenen Angaben verwerfen und die Werte aus ViVi übernehmen.">Alle aus ViVi übernehmen</button>' : '')
      + '<button type="button" class="' + k + '" data-vivi="loesen" title="In ViVi bleibt alles, wie es ist. Die Felder in DealPilot sind danach wieder frei.">Verknüpfung lösen</button>';
    return { punkte: punkte, knoepfe: knoepfe };
  }
  /* Neu zeichnen, wo Stand und Aktionen stehen. Die alte Leiste im Reiter Objekt wird nur noch abgeräumt. */
  var _zeichnenT = null;
  function leiste() {
    leisteWeg();
    clearTimeout(_zeichnenT);
    _zeichnenT = setTimeout(function () {
      try { if (window.DpViviReiter && window.DpViviReiter.mountAll) window.DpViviReiter.mountAll(); } catch (e) {}
      try { if (window.DpBuchhaltung) window.DpBuchhaltung.zeigen(); } catch (e) {}
      try { if (window.DealPilotCoPilotPillen && window.DealPilotCoPilotPillen.viviGruppe) window.DealPilotCoPilotPillen.viviGruppe(); } catch (e) {}
    }, 200);
  }
  function leisteWeg() { var l = $('vivi-leiste'); if (l) l.remove(); }

  /* v4020 · jeder neue Stand geht an js/vivi-steuer-abgleich.js (Steuerjahre, Jahresabgleich, automatisch) */
  function standMelden() { try { window.dispatchEvent(new CustomEvent('dp:vivi-stand', { detail: { key: _key, stand: _stand } })); } catch (e) {} }
  function werteAnwenden(r) {
    _stand = r || null;
    var geaendert = false;
    try { if (window.DpViviFelder) geaendert = window.DpViviFelder.setzen(_stand); } catch (e) { console.warn('[vivi] Felder:', e && e.message); }
    leiste();
    standMelden();
    if (geaendert && typeof window.saveObj === 'function') setTimeout(function () { try { if (window._currentObjKey === _key) window.saveObj(); } catch (e) {} }, 300);
  }
  function objektGeladen(key) {
    _key = key || null; _stand = null;
    if (!_key) { leisteWeg(); return; }
    frei().then(function (ok) {
      if (!ok || window._currentObjKey !== key) return;
      stil();
      return api('/vivi/objekt/' + encodeURIComponent(key) + '/werte').then(function (r) {
        if (window._currentObjKey !== key) return;
        if (r && r.verknuepft) {
          /* v4050 · importiertes Objekt: erst den Ankauf zum Kaufdatum festschreiben (Formular = Stand zum Kauf),
             dann die Werte von heute darueber (js/vivi-import.js) */
          var vor = (window.DpViviImport && r.herkunft === 'importiert') ? window.DpViviImport.vorAnwenden(key, r) : Promise.resolve(false);
          return vor.then(function (neuFest) {
            if (window._currentObjKey !== key) return;
            werteAnwenden(r);
            if (neuFest && typeof window.saveObj === 'function') setTimeout(function () { try { if (window._currentObjKey === key) window.saveObj(true); } catch (e) {} }, 500);
            var alt = !r.letzter_abruf || (Date.now() - new Date(r.letzter_abruf).getTime() > ABGLEICH_NACH_MS);
            if (alt) abgleichen(true);
          });
        }
        _stand = r;
        if (window.DpViviFelder) window.DpViviFelder.setzen(r);
        return verbindung().then(function (v) { if (v || (r && r.status)) leiste(); else leisteWeg(); });
      });
    }).catch(function () { leisteWeg(); });
  }

  function abgleichen(still) {
    if (!_key || _laeuft) return Promise.resolve();
    var key = _key; _laeuft = true;
    return frei().then(function (ok) {
      if (!ok) return;
      return abgleichenSenden(key).then(function (r) {   /* v6330 · derselbe Weg wie der Mehrfachabgleich */
        if (window._currentObjKey !== key) return;
        werteAnwenden(r);
        if (!still) meldung('Werte aus ViVi gelesen');
      }).catch(function (e) {
        /* v3996 · in ViVi geloescht: das Backend hat die Verknuepfung schon geloest. Sperren weg, Werte bleiben. */
        if (e && e.code === 'in_vivi_geloescht') {
          if (window._currentObjKey !== key) return;
          _stand = { verknuepft: false, status: 'geloescht' };   /* v5390t5 */
          try { if (window.DpViviFelder) window.DpViviFelder.setzen(_stand); } catch (x) {}
          leiste();
          meldung(e.message || 'Dieses Objekt gibt es in ViVi nicht mehr. Deine Werte bleiben in DealPilot.');
          if (typeof window.saveObj === 'function') setTimeout(function () { try { if (window._currentObjKey === key) window.saveObj(); } catch (x) {} }, 300);
          return;
        }
        if (!still) alert((e && e.message) || 'Abgleich fehlgeschlagen.');
        api('/vivi/objekt/' + encodeURIComponent(key) + '/werte').then(function (r) { if (window._currentObjKey === key) { _stand = r; leiste(); } }).catch(function () {});
      });
    }).then(function () { _laeuft = false; }, function () { _laeuft = false; });
  }

  /* ── Fenster ─────────────────────────────────────────────────────── */
  /* v4400 · Rahmen wie „Belege einlesen“: .oabi-ov mit Kopf (h3), Unterzeile, Inhalt und Fuß. modal-boarding-skin.js
     legt Obsidian-Leiste mit × und Gold-Kopf darüber (Whitelabel-Token). Das × klickt den ersten Nicht-Haupt-Knopf im Fuß
     (Abbrechen bzw. Schließen), solange eine Übertragung läuft, ist der gesperrt. Kein Schließen per Klick daneben. */
  function fenster(titel, sub, body) {
    schliessen();
    var ov = document.createElement('div'); ov.id = 'vivi-ov'; ov.className = 'oabi-ov';
    ov.innerHTML = '<div class="oabi-modal" role="dialog" aria-modal="true" aria-label="' + esc(titel) + '">' +
      '<div class="oabi-head"><h3>' + esc(titel) + '</h3></div><div class="oabi-sub">' + esc(sub || '') + '</div>' +
      '<div class="oabi-body vivi-karte">' + (body || '') + '</div><div class="oabi-foot" id="vivi-fuss"></div></div>';
    document.body.appendChild(ov);
    return ov;
  }
  function inhalt(ov, body, fuss) {
    var b = ov.querySelector('.vivi-karte'); if (b) b.innerHTML = body;
    var f = ov.querySelector('#vivi-fuss'); if (f) f.innerHTML = fuss || '';
  }
  function fk(id, text, haupt, aus) { return '<button type="button" class="oabi-btn' + (haupt ? ' primary' : '') + '" id="' + id + '"' + (aus ? ' disabled' : '') + '>' + text + '</button>'; }
  function schliessenKnopf(ov) { inhalt(ov, ov.querySelector('.vivi-karte').innerHTML, fk('vivi-abbrechen', 'Schließen')); $('vivi-abbrechen').onclick = schliessen; }
  function schliessen() { var o = $('vivi-ov'); if (o) o.remove(); }
  /* v6330b · gemessen auf Staging: Esc über dem ViVi-Fenster schloss auch die Einstellungen darunter (settings.js hört
     am document), mitten im Mehrfachlauf. Jetzt fängt das ViVi-Fenster Esc zuerst (window, Capture) und gibt es nicht
     weiter. Es schließt nur sich selbst und nur, wenn nichts läuft. */
  window.addEventListener('keydown', function (ev) {
    if (ev.key !== 'Escape' || !$('vivi-ov')) return;
    ev.stopPropagation();
    if (ev.key === 'Escape' && $('vivi-ov') && !_anlegenLaeuft) schliessen();
  }, true);

  /* v4400 · nach Anlegen oder Verknüpfen: Objekt offen → Werte lesen, sonst nur die Listen neu (Einstellungen, Deal-Aktion) */
  function nachher(key) {
    try { if (window.DpBuchhaltung) window.DpBuchhaltung.zeigen(); } catch (x) {}
    objektListe();
    if (key === _key) return abgleichen(true);
    return null;
  }

  /** In ViVi anlegen. k = Objekt-ID (aus den Einstellungen), ohne = das offene Objekt. */
  function anlegen(k) {
    var key = (typeof k === 'string' && k) ? k : _key;
    if (!key) { alert('Bitte das Objekt zuerst speichern.'); return; }
    if (_anlegenLaeuft) { meldung('Die Übernahme nach ViVi läuft schon.'); return; }
    frei().then(function (ok) {
      if (!ok) return;
      stil();
      var TITEL = 'In ViVi anlegen', SUB = 'Diese Werte gehen einmal an ViVi. Danach liest DealPilot nur noch aus ViVi und schreibt nichts zurück.';
      var ov = fenster(TITEL, SUB, '<p>Lade Vorschau…</p>');
      inhalt(ov, '<p>Lade Vorschau…</p>', fk('vivi-abbrechen', 'Abbrechen'));
      $('vivi-abbrechen').onclick = schliessen;
      var opt = function () {
        var pz = $('vivi-platzhalter'), ma = $('vivi-muster'), ft = $('vivi-faellig'), ac = $('vivi-account');
        return { platzhalter_namen: !!(pz && pz.checked), muster_anschrift: !!(ma && ma.checked), faellig_tag: ft ? Number(ft.value) || 3 : 3, account_id: ac && ac.value ? ac.value : null };
      };
      var zeichnen = function (v, accounts, o) {
        o = o || {};
        /* v3951 · die Vorgaben des Servers gelten, bis der Kunde umschaltet */
        if (v.optionen) { if (o.platzhalter_namen === undefined) o.platzhalter_namen = v.optionen.platzhalter_namen; if (o.muster_anschrift === undefined) o.muster_anschrift = v.optionen.muster_anschrift; }
        var zeilen = (v.vorschau || []).map(function (z) {
          return '<tr><td>' + esc(z.bereich) + '</td><td>' + esc(z.feld) + '</td><td>' + esc(z.wert) + (z.notiz ? '<div class="vivi-notiz">' + esc(z.notiz) + '</div>' : '') + '</td></tr>';
        }).join('');
        var fehlt = (v.fehlt || []).length ? '<div class="vivi-fehlt"><b>Diese Angaben braucht ViVi noch:</b><br>' + v.fehlt.map(function (f) { return esc(f.text); }).join('<br>') + '</div>' : '';
        var hinw = (v.hinweise || []).length ? '<div class="vivi-hinw">' + v.hinweise.map(esc).join('<br>') + '</div>' : '';
        var acc = (accounts && accounts.length > 1) ? '<label class="vivi-wahl">Bereich in ViVi <select id="vivi-account">' + accounts.map(function (a) {
          return '<option value="' + esc(a.id) + '"' + ((o.account_id ? String(o.account_id) === String(a.id) : a.is_default) ? ' selected' : '') + '>' + esc(a.name) + (a.label ? ' (' + esc(a.label) + ')' : '') + '</option>';
        }).join('') + '</select></label>' : '';
        /* v4400 · Marcel 24.11.2026: der Block „Was genau an ViVi geht“ zeigte die Rohdaten als Code. Raus, die Tabelle
           darüber nennt jeden Wert lesbar (Objekt, Einheiten, Mietverhältnisse, Darlehen). */
        inhalt(ov,
          '<p>Verknüpfte Felder sind danach in DealPilot ausgegraut.</p>' +
          fehlt + hinw +
          '<table><thead><tr><th>Bereich</th><th>Feld</th><th>Wert</th></tr></thead><tbody>' + zeilen + '</tbody></table>' +
          acc +
          '<label class="vivi-wahl"><input type="checkbox" id="vivi-platzhalter"' + (o.platzhalter_namen ? ' checked' : '') + '> Mieternamen durch Platzhalter ersetzen</label>' +
          '<label class="vivi-wahl"><input type="checkbox" id="vivi-muster"' + (o.muster_anschrift ? ' checked' : '') + '> Anschrift durch Musteranschrift ersetzen' + (v.optionen && v.optionen.testbetrieb ? ' (Testbetrieb)' : '') + '</label>' +
          '<label class="vivi-wahl">Miete fällig am <input type="number" id="vivi-faellig" min="1" max="31" value="' + esc(o.faellig_tag || 3) + '" style="width:64px"> des Monats</label>',
          fk('vivi-abbrechen', 'Abbrechen') +
          (v.gesperrt ? '<span class="hint">Schon mit ViVi verknüpft.</span>' : fk('vivi-los', 'Jetzt in ViVi anlegen', true, !v.ok)));
        $('vivi-abbrechen').onclick = schliessen;
        ['vivi-platzhalter', 'vivi-muster', 'vivi-faellig'].forEach(function (id) { var e = $(id); if (e) e.onchange = function () { neu(); }; });
        var los = $('vivi-los');
        if (los) los.onclick = function () {
          if (_anlegenLaeuft) return;
          /* v3967 · Wartehinweis: ViVi legt je Mietverhaeltnis alle Sollstellungen ab Mietbeginn an. Gemessen bis 113 s.
             Knopf und Fenster bleiben gesperrt, bis die Antwort da ist (auch × und Esc). */
          _anlegenLaeuft = true; leiste();
          los.disabled = true; los.textContent = 'Wird angelegt…';
          Array.prototype.forEach.call(ov.querySelectorAll('input, select, #vivi-abbrechen'), function (x) { x.disabled = true; });
          var n = (v.anzahl && v.anzahl.mietverhaeltnisse) || 0;
          var warte = document.createElement('div'); warte.className = 'vivi-hinw'; warte.id = 'vivi-warte';
          var t0 = Date.now();
          var zeichneWarte = function () {
            var s = Math.round((Date.now() - t0) / 1000);
            warte.textContent = 'Übertragung läuft, ' + s + ' s. ' + (n > 2 ? 'Bei einem Mehrfamilienhaus kann das bis zu zwei Minuten dauern, weil ViVi alle Mieten ab Mietbeginn anlegt. ' : 'Das dauert meist nur Sekunden. ') + 'Bitte das Fenster offen lassen.';
          };
          zeichneWarte();
          var body = ov.querySelector('.vivi-karte'); if (body) body.insertBefore(warte, body.firstChild);
          var uhr = setInterval(zeichneWarte, 1000);
          var fertig = function () { clearInterval(uhr); _anlegenLaeuft = false; };
          anlegenSenden(key, opt()).then(function () {   /* v6330 · derselbe Weg wie die Mehrfachanlage */
            fertig(); schliessen(); meldung('In ViVi angelegt');
            return nachher(key);
          }).catch(function (e) {
            fertig();
            alert((e && e.message) || 'Anlegen fehlgeschlagen.');
            schliessen();
            if (key === _key) api('/vivi/objekt/' + encodeURIComponent(key) + '/werte').then(function (r) { if (window._currentObjKey === key) { _stand = r; leiste(); } }).catch(function () {});
            objektListe();
          }).then(function () { try { if (window.DpBuchhaltung) window.DpBuchhaltung.zeigen(); } catch (x) {} });
        };
      };
      var accounts = null;
      var neu = function () {
        var o = $('vivi-platzhalter') ? opt() : {};
        api('/vivi/objekt/' + encodeURIComponent(key) + '/vorschau', { method: 'POST', body: o }).then(function (v) { zeichnen(v, accounts, o); })
          .catch(function (e) { inhalt(ov, '<p>' + esc((e && e.message) || 'Vorschau nicht möglich.') + '</p>'); schliessenKnopf(ov); });
      };
      api('/vivi/verbindung/probe', { method: 'POST', body: {} }).then(function (r) { accounts = (r && r.accounts) || null; }).catch(function () { accounts = null; }).then(neu);
    });
  }

  /** Mit einem Objekt verknüpfen, das es in ViVi schon gibt. k = Objekt-ID, ohne = das offene Objekt. */
  function zuordnen(k) {
    var key = (typeof k === 'string' && k) ? k : _key;
    if (!key) return;
    frei().then(function (ok) {
      if (!ok) return;
      stil();
      var TITEL = 'Mit ViVi-Objekt verknüpfen', SUB = 'Das Objekt gibt es schon in ViVi? Dann wähle es aus. Es wird nichts an ViVi geschickt, DealPilot liest danach die Werte.';
      var ov = fenster(TITEL, SUB, '<p>Lade deine Objekte aus ViVi…</p>');
      inhalt(ov, '<p>Lade deine Objekte aus ViVi…</p>', fk('vivi-abbrechen', 'Abbrechen'));
      $('vivi-abbrechen').onclick = schliessen;
      Promise.all([api('/vivi/projekte'), api('/vivi/objekte').catch(function () { return {}; })]).then(function (x) {
        var r = x[0];
        /* v4400 · ViVi-Objekte, die schon mit einem DealPilot-Objekt verknüpft sind, stehen unten und sind nicht wählbar */
        var belegt = {}; ((x[1] && x[1].objekte) || []).forEach(function (v) { if (v.vivi_objekt_id) belegt[String(v.vivi_objekt_id)] = [v.str, v.hnr].filter(Boolean).join(' '); });
        var L = ((r && r.projekte) || []).slice().sort(function (a, b) { return (belegt[String(a.id)] ? 1 : 0) - (belegt[String(b.id)] ? 1 : 0); });
        var frei0 = L.filter(function (p) { return !belegt[String(p.id)]; }).length;
        inhalt(ov,
          (L.length ? '<div class="vivi-wahlliste">' + L.map(function (p, i) {
            var b = belegt[String(p.id)];
            return '<label class="vivi-wahl"' + (b ? ' style="opacity:.55;cursor:default"' : '') + '><input type="radio" name="vivi-proj" value="' + esc(p.id) + '"' + (b ? ' disabled' : (i === 0 ? ' checked' : '')) + '> <span>' + esc([p.street, p.house_number].filter(Boolean).join(' ') + ', ' + [p.postal_code, p.city].filter(Boolean).join(' ')) + (b ? ' <span class="vivi-notiz">schon verknüpft mit ' + esc(b) + '</span>' : (p.name ? ' <span class="vivi-notiz">' + esc(p.name) + '</span>' : '')) + '</span></label>';
          }).join('') + '</div>' : '<p class="hint">In ViVi ist noch kein Objekt angelegt.</p>') +
          (L.length && !frei0 ? '<p class="hint">Alle Objekte in ViVi sind schon mit DealPilot verknüpft. Lege das Objekt neu in ViVi an.</p>' : ''),
          fk('vivi-abbrechen', 'Abbrechen') + (frei0 ? fk('vivi-los', 'Verknüpfen', true) : ''));
        $('vivi-abbrechen').onclick = schliessen;
        var los = $('vivi-los');
        if (los) los.onclick = function () {
          var w = ov.querySelector('input[name="vivi-proj"]:checked'); if (!w) return;
          los.disabled = true;
          api('/vivi/objekt/' + encodeURIComponent(key) + '/zuordnen', { method: 'POST', body: { vivi_objekt_id: w.value } })
            .then(function () { schliessen(); meldung('Mit ViVi verknüpft'); return nachher(key); })
            .catch(function (e) { alert((e && e.message) || 'Verknüpfen fehlgeschlagen.'); los.disabled = false; });
        };
      }).catch(function (e) { inhalt(ov, '<p>' + esc((e && e.message) || 'ViVi nicht erreichbar.') + '</p>'); schliessenKnopf(ov); });
    });
  }

  function loesen() {
    if (!_key) return;
    var key = _key;
    if (!confirm('Verknüpfung in DealPilot lösen? In ViVi bleibt alles, wie es ist. Die Felder sind danach wieder frei.')) return;
    frei().then(function (ok) {
      if (!ok) return;
      api('/vivi/objekt/' + encodeURIComponent(key) + '/verknuepfung', { method: 'DELETE' }).then(function () {
        _stand = { verknuepft: false, status: null };
        var geaendert = window.DpViviFelder ? window.DpViviFelder.setzen(_stand) : false;
        leiste(); meldung('Verknüpfung gelöst');
        try { if (window.DpBuchhaltung) window.DpBuchhaltung.zeigen(); } catch (x) {}   /* v4400 · Deal-Aktion bietet wieder Anlegen und Verknüpfen */
        objektListe();
        if (typeof window.saveObj === 'function') setTimeout(function () { try { if (window._currentObjKey === key) window.saveObj(); } catch (e) {} }, 300);
        return geaendert;
      }).catch(function (e) { alert((e && e.message) || 'Lösen fehlgeschlagen.'); });
    });
  }

  document.addEventListener('click', function (ev) {
    var b = ev.target && ev.target.closest ? ev.target.closest('[data-vivi-akt] [data-vivi]') : null;
    if (!b) return;
    ev.preventDefault();
    var was = b.getAttribute('data-vivi');
    if (was === 'anlegen') { if (b.disabled) return; anlegen(); }
    else if (was === 'zuordnen') zuordnen();
    else if (was === 'abgleichen') abgleichen(false);
    else if (was === 'reiter') { try { window.DpViviReiter.oeffnen(); } catch (e) {} }
    else if (was === 'loesen') loesen();
    else if (was === 'alle-selbst' || was === 'alle-vivi') alleSchloesser(was === 'alle-selbst');
  });
  function alleSchloesser(an) {
    if (!window.DpViviFelder || !window.DpViviFelder.alleSelbst) return;
    if (!confirm(an ? 'Alle Werte aus ViVi in DealPilot selbst festlegen? Sie bleiben, wie sie sind, werden aber nicht mehr aus ViVi aktualisiert und nicht nach ViVi übertragen.'
                    : 'Alle eigenen Angaben verwerfen und die Werte aus ViVi übernehmen?')) return;
    var key = _key;
    var g = window.DpViviFelder.alleSelbst(an);
    leiste();
    meldung(an ? 'Alle Werte selbst festgelegt' : 'Werte aus ViVi übernommen');
    if (g && typeof window.saveObj === 'function') setTimeout(function () { try { if (window._currentObjKey === key) window.saveObj(); } catch (e) {} }, 300);
  }
  window.addEventListener('dp:object-ready', function (ev) {
    var key = (ev && ev.detail && (ev.detail.key || ev.detail.id)) || window._currentObjKey || null;
    setTimeout(function () { objektGeladen(window._currentObjKey || key); }, 500);
  });

  /* v3967 · Statuswechsel (gewonnen, offen, verloren) aus js/buchhaltung-verbinden.js: Leiste neu zeichnen */
  window.addEventListener('dp:buchhaltung-status', function () { frei().then(function (ok) { if (ok && _key) leiste(); }); });

  /* v3996 · Marcel 23.11.2026: „Warum nur im Reiter Objekt?“ Die Felder liegen in Objekt, Investition, Miete und
     Finanzierung. Die Reiter werden aus den gelieferten Feldern gemessen (Feld im DOM → Abschnitt → Reiter der Leiste). */
  function reiterVon(felder) {
    var reihe = [], gesehen = {};
    Array.prototype.forEach.call(document.querySelectorAll('nav.tabs .tab[data-target-sec]'), function (b) { reihe.push(b.getAttribute('data-target-sec')); });
    Object.keys(felder || {}).forEach(function (id) {
      var sec = /^einheit\./.test(id) ? 's2' : null;
      if (!sec) { var el = $(id); var s = el && el.closest ? el.closest('.sec[id]') : null; sec = s ? s.id : null; }
      if (sec) gesehen[sec] = true;
    });
    return reihe.filter(function (s) { return gesehen[s]; }).map(function (s) {
      var b = document.querySelector('nav.tabs .tab[data-target-sec="' + s + '"] .tab-lbl'); return b ? b.textContent.trim() : null;
    }).filter(Boolean);
  }
  function reiterText(felder) {
    var r = reiterVon(felder);
    if (!r.length) return 'Die Werte kommen aus ViVi und sind ausgegraut.';
    var liste = r.length === 1 ? r[0] : r.slice(0, -1).join(', ') + ' und ' + r[r.length - 1];
    return 'Die Werte kommen aus ViVi und sind ' + (r.length === 1 ? 'im Reiter ' : 'in den Reitern ') + liste + ' ausgegraut.';
  }

  /* v3967 · Anbieter in der Schicht „Buchhaltung verbinden“ (js/buchhaltung-verbinden.js) */
  function anmelden() {
    if (!window.DpBuchhaltung) return;
    window.DpBuchhaltung.anbieter({
      id: 'vivi', name: 'ViVi', frei: frei,
      verbunden: function () { return verbindung(); },
      status: function (key) {
        if (_anlegenLaeuft && key === _key) return { laeuft: true, text: 'Die Übernahme nach ViVi läuft. Bei einem Mehrfamilienhaus kann das bis zu zwei Minuten dauern.' };
        return api('/vivi/objekt/' + encodeURIComponent(key) + '/werte').then(function (r) {
          if (r && r.verknuepft) return { verknuepft: true, text: 'In ViVi verwaltet. ' + standText(r.letzter_abruf) + '. ' + reiterText(r.felder) };
          if (r && r.status === 'laeuft') return { laeuft: true };
          if (r && r.status === 'abgebrochen') return { verknuepft: false, unterbrochen: true, text: '' };   /* v4400 */
          if (r && r.status === 'geloescht') return { verknuepft: false, geloescht: true, text: r.letzter_fehler || '' };   /* v5390t5 */
          return { verknuepft: false };
        });
      },
      uebernehmen: anlegen,
      verknuepfen: zuordnen,   /* v4400 · zweiter Knopf in Deal-Aktion */
      loesen: loesen,
      aktionen: function () { var a = aktionen(); return a ? '<span data-vivi-akt="1" class="buha-akt">' + a.knoepfe + '</span>' : ''; },   /* v4510 */
      /* v4040 · Deal-Aktion nach „gewonnen“: Absprung in den Abgleich */
      abgleich: function () { if (window.DpViviReiter && window.DpViviReiter.sichtbar()) return window.DpViviReiter.oeffnen(); return false; }
    });
  }
  if (window.DpBuchhaltung) anmelden(); else document.addEventListener('DOMContentLoaded', anmelden);

  window.DpVivi = { verbindungKarte: verbindungKarte, leiste: leiste, anlegen: anlegen, abgleichen: abgleichen, zuordnen: zuordnen, loesen: loesen, objektGeladen: objektGeladen,
    /* v4017 · der letzte Stand aus ViVi (felder, info: restschuld_heute, sondertilgungen) für den Jahresabgleich, nur lesen */
    stand: function () { return _stand && _stand.verknuepft ? _stand : null; },
    aktionen: aktionen,
    /* v6330 · Mehrfachauswahl in Einstellungen › ViVi; mehrfachLauf und anlegenSenden für tools/vivi-pruefen.mjs (MF) */
    mehrfach: mehrfach, mehrfachLauf: mehrfachLauf, anlegenSenden: anlegenSenden, abgleichenSenden: abgleichenSenden };
})();
