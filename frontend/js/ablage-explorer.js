/* ablage-explorer.js · v5660 — Reiter „Ablage“ und „Speicherort“ im Fenster „Belege, Unterlagen und Rechnungen“

   Marcel 02.12.2026 (Auftragspaket, Punkte 5 und 6): „verwalten“ öffnete die Einstellungen HINTER dem Fenster, und
   „vielleicht tatsächlich mit unter dieses Modal … einen anderen Reiter, wo man dann die gesamte Ordnerablage hat,
   so ein bisschen wie in Windows, wo man dann auch neue Ordner anlegen kann“. Nach der Demo
   (Dateien/Demos/auftragspaket-2026-12-02/ablage.html): „das ist super. Also genau so kannst du das anlegen …
   Für die Bank und solche Sachen kannst du ja schon automatisch Ordner anlegen.“

   NICHTS DOPPELT. Server und Speicher gibt es seit v3162/v4860/v4910: routes/dateien.js, services/dateiAblage.js
   (AES-256-GCM, Grenze je Plan, Ordner als Pfad bis 8 Ebenen, PATCH ordner/name/objekt mit Besitzprüfung).
   Die Browser-Seite dateiablage.js (DpAblage) liefert Ablegen, Ansehen, Löschen samt Rückfrage, Belegung und die
   Standardordner. Diese Datei ist NUR die Oberfläche als Explorer:
     · Ordnerbaum links: die Standardordner (DpAblage.STANDARD) + „Bank“ mit „Persönlich“ und „Objekt“, dazu jeder
       Ordner, in dem Dateien liegen, und eigene leere Ordner (Feld _ablage_ordner am Objekt, JSON-Liste, storage.js)
     · Dateien rechts: Ansehen, Umbenennen, Verschieben (Ordner oder anderes Objekt), Löschen (mit Rückfrage);
       Ziehen einer Datei auf einen Ordner verschiebt sie
     · Hochladen in den gewählten Ordner, Belegung des Speichers
     · Reiter „Speicherort“: DealPilot-Server (aktiv); Cloud als vorbereiteter Platz „bald“, ohne Funktion
   Bestehende Dateien werden nur angezeigt, wie der Server sie eingeordnet hat; nichts wird umbenannt oder gelöscht.
   Schließen bleibt beim Fenster (×-Knopf „Schließen“, Esc), nie per Klick daneben. */
(function () {
  'use strict';
  if (window.DpAblageExplorer) return;

  var BANK = ['Bank', 'Bank/Persönlich', 'Bank/Objekt'];
  var FELD = '_ablage_ordner';
  var _liste = [], _stand = null, _ordner = '', _meldung = '', _laden = false;

  function el(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function mb(b) { b = Number(b) || 0; return b >= 1048576 ? (b / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; }
  function datum(d) { try { return new Date(d).toLocaleDateString('de-DE'); } catch (e) { return ''; } }
  function obj() { return window._currentObjKey || null; }
  function A() { return window.DpAblage || null; }
  /* v5680 · angezeigter Name (DpAblage.anzeige übersetzt alte Schlüssel wie „Belege“), Pfad mit › */
  function N(p) { var a = A(); return a && a.anzeige ? a.anzeige(p) : String(p == null ? '' : p).split('/').join(' › '); }
  function sauber(o) {   /* wie ordnerSauber im Server */
    return String(o || '').replace(/\\/g, '/').split('/').map(function (t) { return t.trim().replace(/[\u0000-\u001f<>:"|?*]/g, '').slice(0, 80); })
      .filter(function (t) { return t && t !== '.' && t !== '..'; }).slice(0, 8).join('/');
  }

  /* ── eigene leere Ordner am Objekt ── */
  function eigeneLesen() {
    var f = el(FELD), l = [];
    try { l = f && f.value ? JSON.parse(f.value) : []; } catch (e) { l = []; }
    return Array.isArray(l) ? l.map(sauber).filter(Boolean) : [];
  }
  function eigeneSchreiben(l) {
    var f = el(FELD); if (!f) return;
    f.value = JSON.stringify(l.filter(function (x, i) { return x && l.indexOf(x) === i; }));
    try { if (typeof window.saveObj === 'function') window.saveObj(true); } catch (e) {}
  }

  function alleOrdner() {
    var s = {};
    var std = (A() && A().STANDARD) || [];
    std.concat(BANK, eigeneLesen()).forEach(function (o) { if (o) s[o] = 1; });
    _liste.forEach(function (d) {
      var teile = String(d.ordner || 'Sonstiges').split('/');
      for (var i = 1; i <= teile.length; i++) s[teile.slice(0, i).join('/')] = 1;
    });
    var std2 = std.concat(['Bank']);
    return Object.keys(s).sort(function (a, b) {
      var ra = a.split('/')[0], rb = b.split('/')[0];
      var ia = std2.indexOf(ra), ib = std2.indexOf(rb);
      if (ra !== rb) { if (ia < 0 && ib < 0) return ra.localeCompare(rb, 'de'); if (ia < 0) return 1; if (ib < 0) return -1; return ia - ib; }
      return a.localeCompare(b, 'de');
    });
  }
  function inOrdner(o) { return _liste.filter(function (d) { return String(d.ordner || 'Sonstiges') === o; }); }
  function unterhalb(o) { return _liste.filter(function (d) { var x = String(d.ordner || 'Sonstiges'); return x === o || x.indexOf(o + '/') === 0; }); }

  var CSS = ''
    + '.dpx-reiter{display:flex;gap:2px;padding:0 20px;border-bottom:1px solid rgba(42,39,39,.12);margin-top:2px}'
    + '.dpx-reiter button{border:0;background:transparent;padding:10px 14px;font:600 13px Inter,system-ui,sans-serif;color:#8A8271;cursor:pointer;border-bottom:2px solid transparent;margin-bottom:-1px;min-height:0!important;box-shadow:none!important;width:auto!important}'
    + '.dpx-reiter button[aria-selected="true"]{color:var(--text,#1d1b17);border-bottom-color:var(--wl-c9a84c,#C9A84C)}'
    + '.dpx-p{padding:16px 20px 18px}'
    + '.dpx-ex{display:grid;grid-template-columns:240px 1fr;gap:16px;align-items:start}'
    + '.dpx-baum{background:#fff;border:1px solid rgba(42,39,39,.12);border-radius:12px;padding:8px;font-size:13.5px;max-height:52vh;overflow:auto}'
    + '.dpx-baum button{display:flex;width:100%!important;align-items:center;gap:6px;border:0;background:transparent;text-align:left;padding:6px 8px!important;border-radius:8px;cursor:pointer;font:inherit;color:inherit;min-height:0!important;box-shadow:none!important}'
    + '.dpx-baum button:hover{background:#F6F0E0}.dpx-baum button.an{background:#F2E7C6;font-weight:600}.dpx-baum button.ziel{outline:2px dashed var(--wl-c9a84c,#C9A84C);outline-offset:-2px}'
    + '.dpx-baum button span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
    + '.dpx-baum small{color:#9A917B;font-size:11.5px}'
    + '.dpx-leiste{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px}'
    + '.dpx-k{border:1px solid rgba(42,39,39,.22);background:#fff;border-radius:9px;padding:7px 12px!important;font:600 12.5px Inter,system-ui,sans-serif;cursor:pointer;color:#1d1b17;min-height:0!important;width:auto!important;box-shadow:none!important}'
    + '.dpx-k.g{background:linear-gradient(110deg,var(--wl-e8cc7a,#E8CC7A),var(--wl-c9a84c,#C9A84C) 55%,var(--wl-b8932f,#b8932f));border-color:transparent;color:#1a1712}'
    + '.dpx-k.rot{border-color:rgba(184,98,92,.55);color:#B8625C;background:transparent}'
    + '.dpx-k.klein{padding:4px 9px!important;font-size:11.5px}'
    + '.dpx-pfad{font:500 11.5px "JetBrains Mono",monospace;color:#8A826F;letter-spacing:.04em;margin:0 0 8px;text-transform:uppercase}'
    + '.dpx-dat{background:#fff;border:1px solid rgba(42,39,39,.12);border-radius:12px;overflow:hidden}'
    + '.dpx-z{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:9px 12px;border-bottom:1px solid #F0E9D8;cursor:grab}'
    + '.dpx-z:last-child{border-bottom:0}.dpx-z:hover{background:#FBF6E9}'
    + '.dpx-z .n{flex:1 1 220px;min-width:0;overflow-wrap:anywhere}.dpx-z .n b{font-weight:600;font-size:13px}.dpx-z .n small{display:block;color:#7A7266;font-size:11.5px}'
    + '.dpx-z .form{flex:1 1 100%;display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:4px}'
    + '.dpx-z select,.dpx-z input,.dpx-neu input{border:1px solid rgba(42,39,39,.25);border-radius:8px;padding:6px 8px;font:13px Inter,system-ui,sans-serif;background:#fff;color:#1d1b17;max-width:100%}'
    + '.dpx-leer{padding:18px 14px;color:#7A7266;font-size:13px}'
    + '.dpx-meld{font-size:12.5px;margin:0 0 8px;min-height:1em}'
    + '.dpx-neu{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:0 0 8px}'
    + '.dpx-wahl{display:grid;grid-template-columns:1fr 1fr;gap:14px}'
    + '.dpx-wk{border:2px solid rgba(42,39,39,.12);border-radius:14px;padding:16px;background:#fff}'
    + '.dpx-wk.an{border-color:var(--wl-c9a84c,#C9A84C);background:#FFFAF0}.dpx-wk.bald{opacity:.6}'
    + '.dpx-wk i{font:600 10px "JetBrains Mono",monospace;font-style:normal;letter-spacing:.12em;text-transform:uppercase;color:var(--wl-b8932f,#b8932f)}'
    + '.dpx-wk h4{margin:4px 0 6px;font:600 16px "Space Grotesk",system-ui,sans-serif}'
    + '.dpx-wk ul{margin:8px 0 0 18px;padding:0;font-size:13px;line-height:1.5;color:#4A4537}'
    + '.dpx-sel{display:none}'
    + '@media (max-width:700px){.dpx-ex{grid-template-columns:1fr}.dpx-baum{display:none}.dpx-sel{display:block;width:100%;margin:0 0 8px;border:1px solid rgba(42,39,39,.25);border-radius:9px;padding:8px;font:14px Inter,system-ui,sans-serif;background:#fff}.dpx-wahl{grid-template-columns:1fr}.dpx-p{padding:12px 12px 14px}.dpx-reiter{padding:0 10px}}';
  function css() { if (el('dpx-css')) return; var s = document.createElement('style'); s.id = 'dpx-css'; s.textContent = CSS; document.head.appendChild(s); }

  function baumHtml() {
    var alle = alleOrdner();
    return alle.map(function (o) {
      var tiefe = o.split('/').length - 1, name = o.split('/').pop(), n = unterhalb(o).length;
      return '<button type="button" data-dpx-o="' + esc(o) + '" class="' + (o === _ordner ? 'an' : '') + '" style="padding-left:' + (8 + tiefe * 16) + 'px!important">'
        + '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" style="flex:0 0 auto;color:var(--wl-b8932f,#b8932f)"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>'
        + '<span>' + esc(N(name)) + '</span>' + (n ? '<small>' + n + '</small>' : '') + '</button>';
    }).join('');
  }
  function objekteAuswahl() {
    var k = Array.prototype.slice.call(document.querySelectorAll('.sb-card[data-key]')), seen = {};
    return k.filter(function (c) { var x = c.getAttribute('data-key'); if (seen[x]) return false; seen[x] = 1; return true; }).map(function (c) {
      var a = c.querySelector('.sbc-address'); return { key: c.getAttribute('data-key'), text: (a && a.textContent.trim()) || c.getAttribute('data-tip') || 'Objekt' };
    });
  }
  function zeileHtml(d) {
    return '<div class="dpx-z" draggable="true" data-dpx-id="' + esc(d.id) + '">'
      + '<span class="n"><b>' + esc(d.name) + '</b><small>' + mb(d.groesse) + ' · ' + esc(datum(d.created_at)) + (d.jahr ? ' · Jahr ' + esc(d.jahr) : '') + '</small></span>'
      + '<button type="button" class="dpx-k klein" data-dpx-an="ansehen">Ansehen</button>'
      + '<button type="button" class="dpx-k klein" data-dpx-an="umbenennen">Umbenennen</button>'
      + '<button type="button" class="dpx-k klein" data-dpx-an="schieben">Verschieben</button>'
      + '<button type="button" class="dpx-k klein rot" data-dpx-an="loeschen">Löschen</button></div>';
  }
  /* v5760 · Funktionscheck 02.12.2026, Marcel: „Kann man ein ganzes Steuerjahr vom Server runterladen?“ Der Ordner
     (mit Unterordnern) als ZIP, wahlweise nur ein Jahr. Die Arbeit macht DpAblage.zipLaden (dateiablage.js). */
  function zipHtml() {
    var l = unterhalb(_ordner); if (!l.length || !A() || !A().zipLaden) return '';
    var jahre = []; l.forEach(function (d) { if (d.jahr && jahre.indexOf(String(d.jahr)) < 0) jahre.push(String(d.jahr)); });
    jahre.sort().reverse();
    return '<button type="button" class="dpx-k" data-dpx-zip>Herunterladen (ZIP)</button>'
      + (jahre.length ? '<select id="dpx-zip-jahr" aria-label="Jahr für den Download" style="width:auto!important;flex:0 0 auto;min-width:0;border:1px solid rgba(42,39,39,.25);border-radius:8px;padding:5px 6px;font:12.5px Inter,system-ui,sans-serif;background:#fff"><option value="">alle Jahre</option>'
        + jahre.map(function (j) { return '<option value="' + esc(j) + '">' + esc(j) + '</option>'; }).join('') + '</select>' : '');
  }
  function ablageHtml() {
    var s = _stand, darf = !!(s && s.darf_ablegen && s.bereit !== false);
    var h = '';
    if (s && !s.darf_ablegen) h += '<p class="dpx-meld" style="background:#FBF6E9;border-left:3px solid var(--wl-c9a84c,#C9A84C);padding:8px 10px;border-radius:6px">Die Dokumentenablage gibt es ab dem Plan Starter. Vorhandene Dateien kannst du weiter ansehen und herunterladen.</p>';
    if (s && s.bereit === false) h += '<p class="dpx-meld" style="color:#9E4943">Die Ablage ist auf dem Server gerade nicht eingerichtet. Bitte später noch einmal versuchen.</p>';
    var alle = alleOrdner();
    if (!_ordner || alle.indexOf(_ordner) < 0) _ordner = alle[0] || 'Sonstiges';
    var dateien = inOrdner(_ordner);
    h += '<div class="dpx-ex"><div class="dpx-baum" id="dpx-baum">' + baumHtml() + '</div><div>'
      + '<select class="dpx-sel" id="dpx-sel" aria-label="Ordner">' + alle.map(function (o) { return '<option value="' + esc(o) + '"' + (o === _ordner ? ' selected' : '') + '>' + esc(N(o)) + ' (' + unterhalb(o).length + ')</option>'; }).join('') + '</select>'
      + '<div class="dpx-leiste">'
      + (darf ? '<button type="button" class="dpx-k g" data-dpx-hoch>Hochladen</button><input type="file" multiple id="dpx-input" style="display:none">' : '')
      + (darf ? '<button type="button" class="dpx-k" data-dpx-neu>＋ Neuer Ordner</button>' : '')
      + (eigeneLesen().indexOf(_ordner) >= 0 && !unterhalb(_ordner).length ? '<button type="button" class="dpx-k rot" data-dpx-ordner-weg>Leeren Ordner entfernen</button>' : '')
      + zipHtml()
      + '</div>'
      + '<div class="dpx-neu" id="dpx-neu" style="display:none"><input id="dpx-neu-name" placeholder="Name des Ordners" maxlength="80"><label style="font-size:12.5px"><input type="checkbox" id="dpx-neu-unter" checked> in „' + esc(N(_ordner.split('/').pop())) + '“</label><button type="button" class="dpx-k g" data-dpx-neu-ok>Anlegen</button><button type="button" class="dpx-k" data-dpx-neu-ab>Abbrechen</button></div>'
      + '<div class="dpx-pfad">Ablage › ' + esc(N(_ordner)) + '</div>'
      + '<div class="dpx-meld" id="dpx-meld" aria-live="polite">' + esc(_meldung) + '</div>'
      + '<div class="dpx-dat" id="dpx-dat">' + (dateien.length ? dateien.map(zeileHtml).join('') : '<div class="dpx-leer">' + (_laden ? 'Ablage wird geladen …' : 'In diesem Ordner liegt noch nichts.' + (darf ? ' Dateien hochladen oder aus einem anderen Ordner hierher ziehen.' : '')) + '</div>') + '</div>'
      + (s && s.grenze_bytes && A() && A().belegungHtml ? '<div style="margin-top:12px">' + A().belegungHtml(s, { ohneLink: true }) + '</div><div style="font-size:11.5px;color:#7A7266">Verschlüsselt auf unserem Server in Deutschland. Je Datei höchstens ' + mb(s.max_datei_bytes || 20971520) + '.</div>' : '')
      + '</div></div>';
    return h;
  }
  function ortHtml() {
    return '<div class="dpx-wahl">'
      + '<div class="dpx-wk an"><i>Aktiv</i><h4>DealPilot-Ablage</h4><ul><li>verschlüsselt (AES-256) auf unserem Server in Deutschland</li><li>Speicher je Paket, die Belegung steht im Reiter Ablage</li><li>Ordner frei anlegen, Dateien verschieben und einem Objekt zuordnen</li></ul></div>'
      + '<div class="dpx-wk bald"><i>Bald</i><h4>Eigene Cloud</h4><ul><li>Google Drive, OneDrive oder Dropbox verbinden</li><li>Belege und Rechnungen landen dann zusätzlich in deiner Cloud</li><li>Bis dahin kannst du in der Deal-Aktion einen Datenraum-Link hinterlegen</li></ul></div>'
      + '</div>';
  }

  /* ── Daten ── */
  function laden() {
    var o = obj(); if (!o || !window.Auth || typeof Auth.apiCall !== 'function') { _liste = []; return Promise.resolve(); }
    _laden = true;
    return Promise.all([Auth.apiCall('/dateien?objekt=' + encodeURIComponent(o)), A() ? A().stand(true) : Promise.resolve(null)]).then(function (r) {
      _liste = (r[0] && r[0].dateien) || []; _stand = r[1] || null; _laden = false;
    }, function () { _laden = false; _meldung = 'Ablage nicht erreichbar.'; });
  }
  function patch(id, body) { return Auth.apiCall('/dateien/' + id, { method: 'PATCH', body: body }); }

  /* ── Fenster erweitern ── */
  function panel() { return el('dpx-panel'); }
  function zeichnen() {
    var p = panel(); if (!p) return;
    var w = p.getAttribute('data-reiter');
    if (w !== 'ort' && p.querySelector('#dpx-dok')) return;   /* v6470 · dort zeichnet DpDokExplorer */
    p.innerHTML = w === 'ort' ? ortHtml() : ablageHtml();
  }
  function reiter(w) {
    var ov = el('oabi-ov'); if (!ov) return;
    var m = ov.querySelector('.oabi-modal'); if (!m) return;
    Array.prototype.forEach.call(ov.querySelectorAll('.dpx-reiter button'), function (b) { b.setAttribute('aria-selected', String(b.getAttribute('data-dpx-r') === w)); });
    var p = panel();
    var rb = ov.querySelector('.dpx-reiter'), kopf = ov.querySelector('.oabi-head');
    Array.prototype.forEach.call(m.children, function (c) {
      if (c.classList.contains('oabi-head') || c.classList.contains('dpx-reiter') || c.id === 'dpx-panel' || c.classList.contains('bdg-brand')) return;   /* messkabine-1 · die Markenleiste traegt das Schliessen-Kreuz, sie blieb in Ablage und Speicherort weg */
      /* gemessen 02.12.2026: eine spätere Gestaltung (bdg-brand/bdg-hero) legt Kopf und Reiter in einen eigenen Rahmen */
      if ((kopf && c.contains(kopf)) || (rb && c.contains(rb))) return;
      if (c.classList.contains('oabi-foot')) {   /* im Explorer nur „Schließen“ */
        /* gemessen 390 px: mit visibility:hidden schob die Fußleiste „Schließen“ aus dem Bild (left −79 px). Deshalb display,
           der eigene Inline-Wert (oabi-orig-w wird vom Import selbst gesetzt) wird gemerkt und zurückgegeben. */
        Array.prototype.forEach.call(c.children, function (k) {
          if (k.id === 'oabi-cancel') return;
          if (w === 'ein') { if (k.hasAttribute('data-dpx-d')) { k.style.display = k.getAttribute('data-dpx-d'); k.removeAttribute('data-dpx-d'); } }
          else if (!k.hasAttribute('data-dpx-d')) { k.setAttribute('data-dpx-d', k.style.display || ''); k.style.display = 'none'; }
        });
        return;
      }
      c.style.display = w === 'ein' ? '' : 'none';
    });
    /* der Hinweissatz zum Einlesen gehört nur zum Reiter Einlesen */
    Array.prototype.forEach.call(m.querySelectorAll('.oabi-sub'), function (x) { if (!(p && p.contains(x))) x.style.display = w === 'ein' ? '' : 'none'; });
    if (!p) return;
    try { m.scrollTop = 0; } catch (e) {}
    if (w === 'ein') { p.style.display = 'none'; return; }
    p.style.display = ''; p.setAttribute('data-reiter', w);
    /* v6470 · Reiter Ablage = DER Explorer aus Einstellungen › Dokumente (dokumente-explorer.js), dieses Objekt vorgewählt.
       Marcel 07.12.2026: „Ordnerstruktur, wo auch die Objekte angelegt sind, mit Unterordnern … stimmig“. */
    if (w === 'ablage' && window.DpDokExplorer) { p.innerHTML = '<div id="dpx-dok"></div>'; window.DpDokExplorer.einbauen(p.firstChild, { objekt: obj(), fenster: true }); return; }
    if (w === 'ablage') { _meldung = ''; zeichnen(); laden().then(zeichnen); } else zeichnen();
  }
  function einbauen(ov) {
    if (!ov || ov.querySelector('.dpx-reiter') || !obj()) return;
    if (ov.getAttribute('data-ziel') === 'qc') return;   /* start-wahl-2 · im Quick-Check keine Ablage-Reiter (object-actions.js setzt data-ziel=qc) */
    var m = ov.querySelector('.oabi-modal'), kopf = ov.querySelector('.oabi-head'); if (!m || !kopf) return;
    css();
    var r = document.createElement('div'); r.className = 'dpx-reiter'; r.setAttribute('role', 'tablist');
    r.innerHTML = '<button type="button" role="tab" data-dpx-r="ein" aria-selected="true">Einlesen</button>'
      + '<button type="button" role="tab" data-dpx-r="ablage" aria-selected="false">Ablage</button>'
      + '<button type="button" role="tab" data-dpx-r="ort" aria-selected="false">Speicherort</button>';
    kopf.parentNode.insertBefore(r, kopf.nextSibling);
    var p = document.createElement('div'); p.id = 'dpx-panel'; p.className = 'dpx-p'; p.style.display = 'none';
    var fuss = m.querySelector('.oabi-foot'); m.insertBefore(p, fuss || null);
    r.addEventListener('click', function (e) { var b = e.target.closest ? e.target.closest('[data-dpx-r]') : null; if (b) reiter(b.getAttribute('data-dpx-r')); });
    /* v6470 · im eingebauten Dokumente-Explorer (#dpx-dok) handelt nur er */
    var inDok = function (e) { return !!(e.target && e.target.closest && e.target.closest('#dpx-dok')); };
    p.addEventListener('click', function (e) { if (!inDok(e)) klick(e); });
    p.addEventListener('change', function (e) { if (!inDok(e)) aenderung(e); });
    p.addEventListener('dragstart', function (e) { if (inDok(e)) return; var z = e.target.closest ? e.target.closest('[data-dpx-id]') : null; if (z && e.dataTransfer) { e.dataTransfer.setData('text/dpx-id', z.getAttribute('data-dpx-id')); e.dataTransfer.effectAllowed = 'move'; } });
    p.addEventListener('dragover', function (e) { if (inDok(e)) return; var b = e.target.closest ? e.target.closest('[data-dpx-o]') : null; if (b && e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'text/dpx-id') >= 0) { e.preventDefault(); b.classList.add('ziel'); } });
    p.addEventListener('dragleave', function (e) { if (inDok(e)) return; var b = e.target.closest ? e.target.closest('[data-dpx-o]') : null; if (b) b.classList.remove('ziel'); });
    p.addEventListener('drop', function (e) {
      if (inDok(e)) return;
      var b = e.target.closest ? e.target.closest('[data-dpx-o]') : null; if (!b || !e.dataTransfer) return;
      var id = e.dataTransfer.getData('text/dpx-id'); if (!id) return;
      e.preventDefault(); b.classList.remove('ziel');
      schieben(id, b.getAttribute('data-dpx-o'), undefined);
    });
  }

  function meldung(t, rot) { _meldung = t || ''; var m = el('dpx-meld'); if (m) { m.textContent = _meldung; m.style.color = rot ? '#9E4943' : ''; } }
  function schieben(id, ordner, objekt) {
    var body = {}; if (ordner != null) body.ordner = ordner; if (objekt !== undefined) body.objekt = objekt;
    return patch(id, body).then(function (z) {
      if (!z || z.error) { meldung((z && z.error) || 'Verschieben ging nicht.', true); return; }
      meldung(objekt !== undefined && objekt !== obj() ? 'Datei einem anderen Objekt zugeordnet.' : 'Datei verschoben nach „' + String(ordner).replace(/\//g, ' › ') + '“.');
      return laden().then(zeichnen);
    }, function (e) { meldung((e && e.message) || 'Verschieben ging nicht.', true); });
  }
  function aenderung(e) {
    var t = e.target;
    if (t && t.id === 'dpx-sel') { _ordner = t.value; _meldung = ''; zeichnen(); return; }
    if (t && t.id === 'dpx-input' && t.files && t.files.length && A()) {
      var dateien = Array.prototype.slice.call(t.files); t.value = '';
      meldung(dateien.length === 1 ? 'Datei wird abgelegt …' : dateien.length + ' Dateien werden abgelegt …');
      A().ablegenAlle(dateien.map(function (f) { return { file: f, ordner: _ordner }; }), { ordner: _ordner, quelle: 'upload' }).then(function (r) {
        var t2 = (r.ok ? r.ok + (r.ok === 1 ? ' Datei' : ' Dateien') + ' abgelegt' : '') + (r.doppelt ? (r.ok ? ', ' : '') + r.doppelt + ' schon vorhanden' : '');
        meldung((t2 || '') + (r.fehler.length ? (t2 ? '. ' : '') + r.fehler.join(' · ') : '') || 'Fertig.', !!r.fehler.length);
        laden().then(zeichnen);
      });
    }
  }
  function klick(e) {
    var t = e.target;
    var o = t.closest ? t.closest('[data-dpx-o]') : null;
    if (o) { _ordner = o.getAttribute('data-dpx-o'); _meldung = ''; zeichnen(); return; }
    if (t.closest('[data-dpx-zip]')) {   /* v5760 */
      var zj = (el('dpx-zip-jahr') || {}).value || '', zl = unterhalb(_ordner).filter(function (d) { return !zj || String(d.jahr) === zj; });
      A().zipLaden(zl, N(_ordner.split('/').pop()) + (zj ? ' ' + zj : ''), meldung); return;
    }
    if (t.closest('[data-dpx-hoch]')) { var i = el('dpx-input'); if (i) i.click(); return; }
    if (t.closest('[data-dpx-neu]')) { var n = el('dpx-neu'); if (n) { n.style.display = 'flex'; var f = el('dpx-neu-name'); if (f) f.focus(); } return; }
    if (t.closest('[data-dpx-neu-ab]')) { var n2 = el('dpx-neu'); if (n2) n2.style.display = 'none'; return; }
    if (t.closest('[data-dpx-neu-ok]')) {
      var name = sauber((el('dpx-neu-name') || {}).value || '').replace(/\//g, ' ');
      if (!name) { meldung('Bitte einen Namen eingeben.', true); return; }
      var unter = el('dpx-neu-unter') && el('dpx-neu-unter').checked;
      var pfad = sauber(unter ? _ordner + '/' + name : name);
      var l = eigeneLesen(); if (l.indexOf(pfad) < 0 && alleOrdner().indexOf(pfad) < 0) l.push(pfad);
      eigeneSchreiben(l); _ordner = pfad; meldung('Ordner „' + N(pfad) + '“ angelegt.'); zeichnen(); return;
    }
    if (t.closest('[data-dpx-ordner-weg]')) {
      eigeneSchreiben(eigeneLesen().filter(function (x) { return x !== _ordner; }));
      meldung('Leerer Ordner entfernt.'); _ordner = ''; zeichnen(); return;
    }
    var b = t.closest('[data-dpx-an]'); if (!b) return;
    var z = b.closest('[data-dpx-id]'), id = z && z.getAttribute('data-dpx-id');
    var d = _liste.filter(function (x) { return x.id === id; })[0]; if (!d) return;
    var an = b.getAttribute('data-dpx-an');
    if (an === 'ansehen') { if (A()) A().oeffnen(d.id, d.name); return; }
    if (an === 'loeschen') {
      if (!A()) return;
      A().bestaetigen('Datei löschen?', '„' + d.name + '“ wird endgültig aus der Ablage gelöscht. Das lässt sich nicht rückgängig machen.').then(function (ja) {
        if (!ja) return;
        A().loeschenDatei(d.id).then(function (ok) { meldung(ok ? 'Datei gelöscht.' : 'Löschen ging nicht.', !ok); laden().then(zeichnen); });
      });
      return;
    }
    var alt = z.querySelector('.form'); if (alt) { alt.remove(); return; }
    var form = document.createElement('div'); form.className = 'form';
    if (an === 'umbenennen') {
      form.innerHTML = '<input type="text" value="' + esc(d.name) + '" maxlength="180" style="flex:1 1 220px"><button type="button" class="dpx-k g klein">Speichern</button>';
      form.querySelector('button').addEventListener('click', function () {
        var neu = form.querySelector('input').value.trim(); if (!neu || neu === d.name) { form.remove(); return; }
        patch(d.id, { name: neu }).then(function (r) { meldung(r && !r.error ? 'Umbenannt.' : 'Umbenennen ging nicht.', !(r && !r.error)); laden().then(zeichnen); });
      });
    } else {
      var obs = objekteAuswahl();
      form.innerHTML = '<label style="font-size:12.5px">Ordner <select data-f="o">' + alleOrdner().map(function (x) { return '<option value="' + esc(x) + '"' + (x === _ordner ? ' selected' : '') + '>' + esc(N(x)) + '</option>'; }).join('') + '</select></label>'
        + (obs.length > 1 ? '<label style="font-size:12.5px">Objekt <select data-f="b">' + obs.map(function (x) { return '<option value="' + esc(x.key) + '"' + (x.key === obj() ? ' selected' : '') + '>' + esc(x.text) + '</option>'; }).join('') + '</select></label>' : '')
        + '<button type="button" class="dpx-k g klein">Verschieben</button>';
      form.querySelector('button').addEventListener('click', function () {
        var ziel = form.querySelector('[data-f="o"]').value, ob = form.querySelector('[data-f="b"]');
        schieben(d.id, ziel, ob && ob.value !== obj() ? ob.value : undefined);
      });
    }
    z.appendChild(form);
    var erstes = form.querySelector('input,select'); if (erstes) try { erstes.focus(); } catch (x) {}
  }

  /* „verwalten“ an der Belegung im Fenster führt in den Reiter Ablage statt in die Einstellungen */
  document.addEventListener('click', function (ev) {
    var a = ev.target && ev.target.closest ? ev.target.closest('#oabi-ov [data-ab-verwalten]') : null; if (!a) return;
    if (!el('oabi-ov').querySelector('.dpx-reiter')) return;
    ev.preventDefault(); ev.stopImmediatePropagation(); reiter('ablage');
  }, true);

  /* Fenster beobachten: object-actions.js baut #oabi-ov bei jedem Öffnen neu */
  var mo = new MutationObserver(function (liste) {
    for (var i = 0; i < liste.length; i++) {
      var n = liste[i].addedNodes;
      for (var j = 0; j < n.length; j++) if (n[j].id === 'oabi-ov') { var ov = n[j]; setTimeout(function () { einbauen(ov); }, 0); }
    }
  });
  function start() { if (document.body) mo.observe(document.body, { childList: true }); else setTimeout(start, 50); }
  start();

  /* start-wahl-2 · Marcel 04.12.2026: „Wenn ich auf Dokumente gehe, öffnet sich das noch unter Einstellungen. Hatten wir da
     nicht ein komplettes Modal gebaut mit Ordnerverwaltung?“ Gemessen: der einzige Weg von außen in Einstellungen › Dokumente ist
     „verwalten“ an der Belegung (dateiablage.js belegungHtml), etwa in der Karte „Meine Dokumente“ der Pilot-Analyse. Mit einem
     offenen Objekt öffnet er jetzt DIESES Fenster (Belege, Unterlagen und Rechnungen, DpEingang.oeffnen) direkt im Reiter
     Ablage. Ohne Objekt (Konto) bleibt es Einstellungen › Dokumente, dort stehen alle Objekte. Nichts neu gebaut. */
  function oeffnen() {
    if (!obj()) return false;
    var E = window.DpEingang, OA = window.ObjectActions;
    try {
      if (E && typeof E.oeffnen === 'function') E.oeffnen();
      else if (OA && typeof OA.openImport === 'function') OA.openImport(null, { eingang: true });
      else return false;
    } catch (e) { return false; }
    var t0 = Date.now();
    (function warte() {
      var ov = el('oabi-ov');
      if (ov && ov.querySelector('.dpx-reiter')) { reiter('ablage'); return; }
      if (ov && !ov.querySelector('.dpx-reiter')) { try { einbauen(ov); } catch (e) {} }
      if (Date.now() - t0 < 5000) setTimeout(warte, 80);
    })();
    return true;
  }

  /* v6340 · css, sauber und Anzeige für Einstellungen › Dokumente (dokumente-explorer.js): dieselbe Optik, nicht nachgebaut */
  window.DpAblageExplorer = { VERSION: 'v6470', reiter: reiter, einbauen: einbauen, oeffnen: oeffnen, css: css, sauber: sauber, anzeige: N, BANK: BANK, eigene: eigeneLesen };
})();
