/* dokumente-explorer.js · v6340 — Einstellungen › Dokumente als Explorer mit KI-Zuordnung

   Marcel 06.12.2026: „Unter Einstellungen › Dokumente wollten wir doch auch einen richtigen Explorer mit
   Ordnerstrukturen anzeigen und nicht so eine billige Ansicht. So wie unter Beleg und Unterlagen, wo man Ordner und
   Unterordner anlegen kann. Mit einem Feld, wo man Unterlagen reinziehen kann, und die KI soll automatisch zuordnen
   und Vorschläge machen. Immer bitte die personenbezogenen Daten schwärzen wie wir es immer machen und dann auswerten.“

   NICHTS NACHGEBAUT:
     · Optik: die Klassen und das CSS des Explorers im Objekt (ablage-explorer.js, DpAblageExplorer.css(), dpx-…)
     · Dateien: DpAblage (dateiablage.js) für Ablegen, Ansehen, ZIP, Löschen, Rückfrage (nie per Klick daneben)
     · Server: routes/dateien.js (Liste, PATCH ordner/name/objekt mit Besitzprüfung), neu nur /dateien/ordner
       (leere Ordner des Kontos, services/ablageOrdner.js) und /dateien/:id/vorschlag (services/ablageVorschlag.js)
   KI-Zuordnung: nach dem Hochladen schwärzt der SERVER die Personendaten (schwaerzen.js wie bei Unterlagen, dazu
   Anschriften), dann fragt er die KI nach Ordner und Dokumentart. Das Objekt findet der Server selbst (Anschrift im
   Text, ohne KI). Der Vorschlag steht nur da. Verschoben wird erst mit „Übernehmen“, mit den Werten, die der Nutzer
   stehen lässt oder ändert. Schließen bleibt beim Einstellungsfenster. */
(function () {
  'use strict';
  if (window.DpDokExplorer) return;

  var EINGANG = 'Eingang';
  var _host = null, _liste = [], _stand = null, _eigene = [], _ausDateien = [], _objekte = [], _ordner = EINGANG, _filter = '', _meldung = '', _rot = false, _laden = false, _baumOffen = false, _arbeit = 0;

  function el(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function mb(b) { b = Number(b) || 0; return b >= 1048576 ? (b / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; }
  function datum(d) { try { return new Date(d).toLocaleDateString('de-DE'); } catch (e) { return ''; } }
  function A() { return window.DpAblage || null; }
  function X() { return window.DpAblageExplorer || null; }
  function N(p) { var a = A(); return a && a.anzeige ? a.anzeige(p) : String(p == null ? '' : p).split('/').join(' › '); }
  function sauber(o) {
    if (X() && X().sauber) return X().sauber(o);
    return String(o || '').replace(/\\/g, '/').split('/').map(function (t) { return t.trim().replace(/[\u0000-\u001f<>:"|?*]/g, '').slice(0, 80); }).filter(function (t) { return t && t !== '.' && t !== '..'; }).slice(0, 8).join('/');
  }
  function api(p, o) { return Auth.apiCall(p, o); }
  function teilbaum(p, x) { x = String(x || ''); return x === p || x.indexOf(p + '/') === 0; }
  function objName(id) { var o = _objekte.filter(function (x) { return x.id === id; })[0]; return o ? o.name : 'Objekt'; }

  /* ── eigenes CSS (nur was der Objekt-Explorer nicht hat) ── */
  var CSS = ''
    + '#dpdx .dpx-ex{grid-template-columns:250px 1fr}'
    + '#dpdx .dpx-baum{max-height:58vh}'
    + '.dpdx-drop{border:2px dashed var(--wl-c9a84c,#C9A84C);border-radius:14px;background:#FFFCF4;padding:18px 16px;text-align:center;margin:0 0 14px;cursor:pointer;transition:background .15s,border-color .15s}'
    + '.dpdx-drop.an{background:#F6ECCF;border-color:var(--wl-c9a84c,#C9A84C)}'
    + '.dpdx-drop b{display:block;font:600 15px "Space Grotesk",Inter,system-ui,sans-serif;color:#1d1b17;margin-bottom:4px}'
    + '.dpdx-drop span{display:block;font-size:12.5px;color:#6E6656;line-height:1.45}'
    + '.dpdx-vs{border:1px solid var(--wl-c9a84c,#C9A84C);border-radius:12px;background:#fff;margin:0 0 14px;overflow:hidden}'
    + '.dpdx-vs h4{margin:0;padding:10px 12px;font:600 13.5px "Space Grotesk",Inter,system-ui,sans-serif;background:#FBF6E9;border-bottom:1px solid #F0E9D8}'
    + '.dpdx-v{padding:10px 12px;border-bottom:1px solid #F0E9D8;display:grid;gap:6px}'
    + '.dpdx-v:last-child{border-bottom:0}'
    + '.dpdx-v .kopf{display:flex;gap:8px;align-items:baseline;flex-wrap:wrap}.dpdx-v .kopf b{font-size:13px;overflow-wrap:anywhere}'
    + '.dpdx-v .kopf small{color:#7A7266;font-size:11.5px}'
    + '.dpdx-v .warum{font-size:12px;color:#5E5747}'
    + '.dpdx-v .felder{display:flex;gap:8px;flex-wrap:wrap;align-items:center}'
    + '.dpdx-v label{font-size:12px;color:#5E5747;display:flex;gap:4px;align-items:center;flex-wrap:wrap}'
    + '.dpdx-v input,.dpdx-v select,.dpdx-filter select,.dpdx-of select,.dpdx-of input{border:1px solid rgba(42,39,39,.25);border-radius:8px;padding:6px 8px;font:13px Inter,system-ui,sans-serif;background:#fff;color:#1d1b17;max-width:100%}'
    + '.dpdx-neu-mark{font:600 10px "JetBrains Mono",monospace;letter-spacing:.08em;text-transform:uppercase;color:var(--wl-b8932f,#b8932f)}'
    + '.dpdx-schutz{font-size:11.5px;color:#6E6656;margin:4px 0 0}'
    + '.dpdx-filter{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:0 0 10px;font-size:12.5px}'
    + '.dpdx-of{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:0 0 8px}'
    /* gemessen 06.12.2026 bei 1280 px: die Einstellungen setzen label als Block in Versalien und input/select auf 100 % Breite
       (Formular-Regeln des Einstellungsfensters). Im Explorer gelten die Maße des Objekt-Explorers. */
    + '#dpdx label{display:inline-flex!important;gap:4px;align-items:center;flex-wrap:wrap;text-transform:none!important;letter-spacing:0!important;font:12.5px Inter,system-ui,sans-serif!important;color:#5E5747!important;margin:0!important;width:auto!important}'
    + '#dpdx input[type=text],#dpdx input:not([type]),#dpdx select{width:auto!important;min-width:0;max-width:100%;height:auto!important;min-height:0!important;padding:6px 8px!important;font:13px Inter,system-ui,sans-serif!important;margin:0!important;box-sizing:border-box}'
    + '#dpdx input[type=checkbox]{width:auto!important;margin:0!important}'
    + '#dpdx .dpdx-v input[data-f=o]{width:260px!important}'
    + '.dpdx-baumknopf{display:none}'
    + '.dpx-z .vs{flex:1 1 100%;font-size:11.5px;color:var(--wl-b8932f,#b8932f)}'
    + '@media (max-width:700px){#dpdx .dpx-ex{grid-template-columns:1fr}#dpdx .dpx-baum{display:none}#dpdx .dpx-baum.offen{display:block;max-height:46vh}'
    + '.dpdx-baumknopf{display:inline-flex}#dpdx .dpx-sel{display:none}.dpdx-v .felder>label{flex:1 1 100%}#dpdx .dpdx-v .felder input,#dpdx .dpdx-v .felder select,#dpdx .dpdx-v input[data-f=o]{width:100%!important;flex:1 1 auto}}';
  function css() {
    if (X() && X().css) X().css();
    if (el('dpdx-css')) return;
    var s = document.createElement('style'); s.id = 'dpdx-css'; s.textContent = CSS; document.head.appendChild(s);
  }

  /* ── Daten ── */
  function gefiltert() {
    return _liste.filter(function (d) { return !_filter || (_filter === 'ohne' ? !d.object_id : d.object_id === _filter); });
  }
  function alleOrdner() {
    var s = {}, std = (A() && A().STANDARD) || [], bank = (X() && X().BANK) || ['Bank', 'Bank/Persönlich', 'Bank/Objekt'];
    [EINGANG].concat(std, bank, _eigene, _ausDateien).forEach(function (o) {
      o = sauber(o); if (!o) return;
      var t = o.split('/'); for (var i = 1; i <= t.length; i++) s[t.slice(0, i).join('/')] = 1;
    });
    var reihe = [EINGANG].concat(std, ['Bank']);
    return Object.keys(s).sort(function (a, b) {
      var ra = a.split('/')[0], rb = b.split('/')[0], ia = reihe.indexOf(ra), ib = reihe.indexOf(rb);
      if (ra !== rb) { if (ia < 0 && ib < 0) return ra.localeCompare(rb, 'de'); if (ia < 0) return 1; if (ib < 0) return -1; return ia - ib; }
      return a.localeCompare(b, 'de');
    });
  }
  function inOrdner(o) { return gefiltert().filter(function (d) { return String(d.ordner || 'Sonstiges') === o; }); }
  function unterhalb(o) { return gefiltert().filter(function (d) { return teilbaum(o, d.ordner || 'Sonstiges'); }); }
  function mitVorschlag() { return _liste.filter(function (d) { return d.meta && d.meta.vorschlag; }); }

  function laden() {
    if (!window.Auth || typeof Auth.apiCall !== 'function') return Promise.resolve();
    _laden = true;
    return Promise.all([
      api('/dateien').catch(function () { return null; }),
      A() ? A().stand(true) : Promise.resolve(null),
      api('/dateien/ordner').catch(function () { return null; }),
      api('/objects?limit=500').catch(function () { return null; })
    ]).then(function (r) {
      _laden = false;
      if (!r[0]) { _meldung = 'Ablage nicht erreichbar.'; _rot = true; }
      _liste = (r[0] && r[0].dateien) || []; _stand = r[1] || null;
      _eigene = (r[2] && r[2].eigene) || []; _ausDateien = (r[2] && r[2].aus_dateien) || [];
      _objekte = ((r[3] && (r[3].items || r[3].objects)) || []).map(function (o) { return { id: o.id, name: o.name || o.adresse || 'Objekt' }; });
    });
  }

  /* ── Zeichnen ── */
  function baumHtml(alle) {
    return alle.map(function (o) {
      var tiefe = o.split('/').length - 1, name = o.split('/').pop(), n = unterhalb(o).length;
      return '<button type="button" data-dpx-o="' + esc(o) + '" class="' + (o === _ordner ? 'an' : '') + '" style="padding-left:' + (8 + tiefe * 16) + 'px!important">'
        + '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" style="flex:0 0 auto;color:var(--wl-b8932f,#b8932f)"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>'
        + '<span>' + esc(N(name)) + '</span>' + (n ? '<small>' + n + '</small>' : '') + '</button>';
    }).join('');
  }
  function zeileHtml(d) {
    var v = d.meta && d.meta.vorschlag;
    return '<div class="dpx-z" draggable="true" data-dpx-id="' + esc(d.id) + '">'
      + '<span class="n"><b>' + esc(d.name) + '</b><small>' + mb(d.groesse) + ' · ' + esc(datum(d.created_at)) + (d.jahr ? ' · Jahr ' + esc(d.jahr) : '')
      + ' · ' + esc(d.object_id ? (d.objekt_name || objName(d.object_id)) : 'ohne Objekt') + (d.meta && d.meta.art ? ' · ' + esc(d.meta.art) : '') + '</small></span>'
      + '<button type="button" class="dpx-k klein" data-dpx-an="ansehen">Ansehen</button>'
      + '<button type="button" class="dpx-k klein" data-dpx-an="umbenennen">Umbenennen</button>'
      + '<button type="button" class="dpx-k klein" data-dpx-an="schieben">Verschieben</button>'
      + '<button type="button" class="dpx-k klein" data-dpx-an="ki">KI-Vorschlag</button>'
      + '<button type="button" class="dpx-k klein rot" data-dpx-an="loeschen">Löschen</button>'
      + (v ? '<span class="vs">Vorschlag offen: ' + esc(N(v.ordner)) + ' (oben bestätigen)</span>' : '') + '</div>';
  }
  function objOptionen(wahl) {
    return '<option value=""' + (!wahl ? ' selected' : '') + '>ohne Objekt</option>'
      + _objekte.map(function (o) { return '<option value="' + esc(o.id) + '"' + (o.id === wahl ? ' selected' : '') + '>' + esc(o.name) + '</option>'; }).join('');
  }
  function vorschlaegeHtml() {
    var l = mitVorschlag(); if (!l.length) return '';
    var alle = alleOrdner();
    return '<div class="dpdx-vs" id="dpdx-vs"><h4>Vorschläge der KI · ' + l.length + ' zu bestätigen</h4>' + l.map(function (d) {
      var v = d.meta.vorschlag, neu = alle.indexOf(v.ordner) < 0;
      return '<div class="dpdx-v" data-dpdx-v="' + esc(d.id) + '">'
        + '<div class="kopf"><b>' + esc(d.name) + '</b><small>liegt in ' + esc(N(d.ordner || 'Sonstiges')) + (v.quelle === 'ki' ? ' · Vorschlag der KI' : ' · Vorschlag nach Regeln') + (v.geschwaerzt ? ' · ' + esc(v.geschwaerzt) + ' Angaben geschwärzt' : '') + '</small></div>'
        + (v.begruendung || v.hinweis ? '<div class="warum">' + esc(v.begruendung || '') + (v.hinweis ? ' ' + esc(v.hinweis) : '') + '</div>' : '')
        + '<div class="felder">'
        + '<label>Ordner <input type="text" data-f="o" list="dpdx-ordnerliste" value="' + esc(v.ordner) + '" maxlength="160"></label>' + (neu ? '<span class="dpdx-neu-mark">neuer Ordner</span>' : '')
        + '<label>Objekt <select data-f="b">' + objOptionen(v.objekt && v.objekt.id ? v.objekt.id : (d.object_id || '')) + '</select></label>'
        + (v.art_wort ? '<label>Art <input type="text" data-f="a" value="' + esc(v.art_wort) + '" maxlength="40" style="width:170px"></label>' : '')
        + '</div><div class="felder"><button type="button" class="dpx-k g klein" data-dpdx-ok>Übernehmen</button><button type="button" class="dpx-k klein" data-dpdx-weg>Verwerfen</button></div></div>';
    }).join('') + '</div>';
  }
  function zeichnen() {
    if (!_host) return;
    var s = _stand, darf = !!(s && s.darf_ablegen && s.bereit !== false);
    var alle = alleOrdner();
    if (alle.indexOf(_ordner) < 0) _ordner = alle[0] || EINGANG;
    /* Eingang, Standardordner und Bank bleiben stehen (umbenennen, verschieben, löschen nur bei eigenen Ordnern) */
    var fest = [EINGANG].concat((A() && A().STANDARD) || [], (X() && X().BANK) || ['Bank', 'Bank/Persönlich', 'Bank/Objekt']);
    var dateien = inOrdner(_ordner), istStd = fest.indexOf(_ordner) >= 0;
    var h = '<div id="dpdx">';
    if (s && !s.darf_ablegen) h += '<p class="dpx-meld" style="background:#FBF6E9;border-left:3px solid var(--wl-c9a84c,#C9A84C);padding:8px 10px;border-radius:6px">Die Dokumentenablage gibt es ab dem Plan Starter. Vorhandene Dateien kannst du weiter ansehen und herunterladen.' + (s.loeschung_am ? ' Sie bleiben bis zum ' + esc(datum(s.loeschung_am)) + ' lesbar.' : '') + '</p>';
    if (s && s.bereit === false) h += '<p class="dpx-meld" style="color:#9E4943">Die Ablage ist auf dem Server gerade nicht eingerichtet. Bitte später noch einmal versuchen.</p>';
    if (darf) h += '<div class="dpdx-drop" id="dpdx-drop" role="button" tabindex="0" aria-label="Unterlagen hochladen"><b>Unterlagen hierher ziehen</b><span>oder klicken und auswählen. Mehrere Dateien, PDF und Bilder. Sie landen im Ordner Eingang und die KI schlägt Ordner, Dokumentart und Objekt vor. Verschoben wird erst, wenn du bestätigst.</span>'
      + '<span class="dpdx-schutz">Vor der Auswertung schwärzen wir Namen, Anschriften, Geburtsdaten, IBAN, Telefon und E-Mail.</span></div><input type="file" multiple id="dpdx-input" accept="application/pdf,image/jpeg,image/png,image/webp" style="display:none">';
    h += '<div class="dpx-meld" id="dpdx-meld" aria-live="polite" style="' + (_rot ? 'color:#9E4943' : '') + '">' + esc(_meldung) + '</div>';
    h += vorschlaegeHtml();
    h += '<div class="dpdx-filter"><label>Objekt <select id="dpdx-filter"><option value="">alle Objekte</option><option value="ohne"' + (_filter === 'ohne' ? ' selected' : '') + '>ohne Objekt</option>'
      + _objekte.map(function (o) { return '<option value="' + esc(o.id) + '"' + (o.id === _filter ? ' selected' : '') + '>' + esc(o.name) + '</option>'; }).join('') + '</select></label>'
      + '<button type="button" class="dpx-k dpdx-baumknopf" data-dpdx-baum aria-expanded="' + _baumOffen + '">' + (_baumOffen ? 'Ordner zuklappen' : 'Ordner anzeigen') + '</button></div>';
    h += '<div class="dpx-ex"><div class="dpx-baum' + (_baumOffen ? ' offen' : '') + '" id="dpdx-baum">' + baumHtml(alle) + '</div><div>'
      + '<div class="dpx-leiste">'
      + (darf ? '<button type="button" class="dpx-k g" data-dpdx-hoch>Hochladen</button><input type="file" multiple id="dpdx-input2" style="display:none">' : '')
      + (darf ? '<button type="button" class="dpx-k" data-dpdx-neu>＋ Neuer Ordner</button>' : '')
      + (!istStd ? '<button type="button" class="dpx-k" data-dpdx-umb>Umbenennen</button><button type="button" class="dpx-k" data-dpdx-oschieb>Verschieben</button>' : '')
      + (!istStd ? '<button type="button" class="dpx-k rot" data-dpdx-oweg>Ordner löschen</button>' : '')
      + (unterhalb(_ordner).length && A() && A().zipLaden ? '<button type="button" class="dpx-k" data-dpdx-zip>Herunterladen (ZIP)</button>' : '')
      + '</div>'
      + '<div class="dpdx-of" id="dpdx-of" style="display:none"></div>'
      + '<div class="dpx-pfad">Dokumente › ' + esc(N(_ordner)) + (_filter ? ' · ' + esc(_filter === 'ohne' ? 'ohne Objekt' : objName(_filter)) : '') + '</div>'
      + '<div class="dpx-dat" id="dpdx-dat">' + (dateien.length ? dateien.map(zeileHtml).join('') : '<div class="dpx-leer">' + (_laden ? 'Ablage wird geladen …' : 'In diesem Ordner liegt noch nichts.' + (darf ? ' Dateien hochladen oder aus einem anderen Ordner hierher ziehen.' : '')) + '</div>') + '</div>'
      + (s && s.grenze_bytes && A() && A().belegungHtml ? '<div style="margin-top:12px">' + A().belegungHtml(s, { ohneLink: true }) + '</div><div style="font-size:11.5px;color:#7A7266">Verschlüsselt auf unserem Server in Deutschland. Je Datei höchstens ' + mb(s.max_datei_bytes || 20971520) + '.</div>' : '')
      + '</div></div>'
      + '<datalist id="dpdx-ordnerliste">' + alle.map(function (o) { return '<option value="' + esc(o) + '">'; }).join('') + '</datalist></div>';
    _host.innerHTML = h;
  }
  function meldung(t, rot) { _meldung = t || ''; _rot = !!rot; var m = el('dpdx-meld'); if (m) { m.textContent = _meldung; m.style.color = rot ? '#9E4943' : ''; } }
  function neu() { return laden().then(zeichnen); }

  /* ── Hochladen ── */
  function hochladen(files, ordner, mitKi) {
    var a = A(); if (!a || !files.length) return;
    var objekt = _filter && _filter !== 'ohne' ? _filter : null;
    meldung(files.length === 1 ? 'Datei wird abgelegt …' : files.length + ' Dateien werden abgelegt …');
    var vorher = ordner === EINGANG && _eigene.indexOf(EINGANG) < 0 ? api('/dateien/ordner', { method: 'POST', body: { pfad: EINGANG } }).catch(function () {}) : Promise.resolve();
    return vorher.then(function () {
      var liste = files.map(function (f) { return { file: f, ordner: ordner, name: f.name, meta: { jahr: new Date().getFullYear() } }; });
      return a.ablegenAlle(liste, { ordner: ordner, quelle: 'upload', objekt: objekt });
    }).then(function (r) {
      var t = (r.ok ? r.ok + (r.ok === 1 ? ' Datei abgelegt' : ' Dateien abgelegt') : '') + (r.doppelt ? (r.ok ? ', ' : '') + r.doppelt + ' schon vorhanden' : '');
      meldung((t || 'Fertig.') + (r.fehler.length ? '. ' + r.fehler.join(' · ') : ''), !!r.fehler.length);
      _ordner = ordner;
      var ids = Object.keys(r.ids).map(function (k) { return r.ids[k]; });
      return neu().then(function () { if (mitKi && ids.length) return kiFuer(ids); });
    });
  }
  function kiFuer(ids) {
    var i = 0, n = ids.length; _arbeit++;
    function weiter() {
      if (i >= n) { _arbeit--; meldung(n === 1 ? 'Vorschlag liegt oben bereit. Bitte bestätigen oder ändern.' : n + ' Vorschläge liegen oben bereit. Bitte bestätigen oder ändern.'); return neu(); }
      var id = ids[i++];
      meldung('Schwärze und werte aus (' + i + ' von ' + n + ') …');
      return api('/dateien/' + id + '/vorschlag', { method: 'POST', body: {} }).then(weiter, function (e) { meldung((e && e.message) || 'Vorschlag ging nicht.', true); return weiter(); });
    }
    return weiter();
  }

  /* ── Ordner-Formular (anlegen, umbenennen, verschieben) ── */
  function ordnerForm(art) {
    var f = el('dpdx-of'); if (!f) return;
    var name = _ordner.split('/').pop(), eltern = _ordner.split('/').slice(0, -1).join('/');
    if (art === 'neu') f.innerHTML = '<input id="dpdx-of-name" placeholder="Name des Ordners" maxlength="80"><label style="font-size:12.5px"><input type="checkbox" id="dpdx-of-unter" checked> in „' + esc(N(name)) + '“</label><button type="button" class="dpx-k g" data-dpdx-of-ok="neu">Anlegen</button><button type="button" class="dpx-k" data-dpdx-of-ab>Abbrechen</button>';
    else if (art === 'umb') f.innerHTML = '<input id="dpdx-of-name" value="' + esc(name) + '" maxlength="80"><button type="button" class="dpx-k g" data-dpdx-of-ok="umb">Umbenennen</button><button type="button" class="dpx-k" data-dpdx-of-ab>Abbrechen</button>';
    else {
      var ziele = [''].concat(alleOrdner().filter(function (o) { return !teilbaum(_ordner, o) && o !== eltern; }));
      f.innerHTML = '<label style="font-size:12.5px">nach <select id="dpdx-of-ziel">' + ziele.map(function (o) { return '<option value="' + esc(o) + '">' + (o ? esc(N(o)) : 'oberste Ebene') + '</option>'; }).join('') + '</select></label><button type="button" class="dpx-k g" data-dpdx-of-ok="schieb">Verschieben</button><button type="button" class="dpx-k" data-dpdx-of-ab>Abbrechen</button>';
    }
    f.style.display = 'flex';
    var e = f.querySelector('input,select'); if (e) try { e.focus(); } catch (x) {}
  }
  function ordnerUmziehen(von, nach) {
    var n = _liste.filter(function (d) { return teilbaum(von, d.ordner); }).length;
    var go = function () {
      return api('/dateien/ordner', { method: 'PATCH', body: { von: von, nach: nach } }).then(function (r) {
        if (!r || r.error) { meldung((r && r.error) || 'Ging nicht.', true); return; }
        _ordner = r.pfad; meldung('Ordner jetzt „' + N(r.pfad) + '“' + (r.dateien ? ', ' + r.dateien + (r.dateien === 1 ? ' Datei' : ' Dateien') + ' mitgenommen.' : '.')); return neu();
      }, function (e) { meldung((e && e.message) || 'Ging nicht.', true); });
    };
    if (!n) return go();
    return A().bestaetigen('Ordner ändern?', 'Im Ordner liegen ' + n + (n === 1 ? ' Datei' : ' Dateien') + ' (alle Objekte). Sie ziehen mit nach „' + esc(N(nach)) + '“.', [{ wert: true, text: 'Ändern', haupt: true }, { wert: false, text: 'Abbrechen' }])
      .then(function (ja) { if (ja) return go(); });
  }
  function ordnerLoeschen() {
    var p = _ordner;
    api('/dateien/ordner?pfad=' + encodeURIComponent(p), { method: 'DELETE' }).then(function (r) {
      if (r && r.geloescht) { meldung('Leerer Ordner entfernt.'); _ordner = p.split('/').slice(0, -1).join('/') || EINGANG; return neu(); }
      return liste409(p, r);
    }, function (e) {
      /* Auth.apiCall wirft bei 409: Liste dann neu holen ist nicht nötig, sie steht in e.data, falls vorhanden */
      var d = e && (e.data || e.body || e.response);
      if (d && d.dateien) return liste409(p, d);
      var drin = _liste.filter(function (x) { return teilbaum(p, x.ordner); });
      if (drin.length) return liste409(p, { dateien: drin.map(function (x) { return { name: x.name, ordner: x.ordner, objekt_name: x.objekt_name }; }) });
      meldung((e && e.message) || 'Löschen ging nicht.', true);
    });
  }
  function liste409(p, r) {
    var l = (r && r.dateien) || [];
    var li = l.slice(0, 12).map(function (d) { return '<li>' + esc(d.name) + ' <span style="opacity:.65">(' + esc(N(d.ordner)) + (d.objekt_name ? ', ' + esc(d.objekt_name) : '') + ')</span></li>'; }).join('') + (l.length > 12 ? '<li>und ' + (l.length - 12) + ' weitere</li>' : '');
    return A().bestaetigen('Ordner mit ' + l.length + (l.length === 1 ? ' Datei' : ' Dateien') + ' löschen?', 'Einen Papierkorb gibt es nicht. Diese Dateien werden endgültig gelöscht:<ul style="margin:8px 0 0 18px;padding:0;max-height:200px;overflow:auto">' + li + '</ul>', [{ wert: true, text: 'Ordner und Dateien löschen', rot: true }, { wert: false, text: 'Abbrechen' }])
      .then(function (ja) {
        if (!ja) return;
        return api('/dateien/ordner?pfad=' + encodeURIComponent(p) + '&mitDateien=1', { method: 'DELETE' }).then(function (x) {
          meldung('Ordner gelöscht' + (x && x.dateien_geloescht ? ', ' + x.dateien_geloescht + (x.dateien_geloescht === 1 ? ' Datei' : ' Dateien') : '') + '.');
          _ordner = p.split('/').slice(0, -1).join('/') || EINGANG; return neu();
        }, function (e) { meldung((e && e.message) || 'Löschen ging nicht.', true); });
      });
  }
  function schieben(id, ordner, objekt) {
    var body = {}; if (ordner != null) body.ordner = ordner; if (objekt !== undefined) body.objekt = objekt;
    return api('/dateien/' + id, { method: 'PATCH', body: body }).then(function (z) {
      if (!z || z.error) { meldung((z && z.error) || 'Verschieben ging nicht.', true); return; }
      meldung('Datei verschoben nach „' + N(z.ordner || ordner) + '“.'); return neu();
    }, function (e) { meldung((e && e.message) || 'Verschieben ging nicht.', true); });
  }

  /* ── Ereignisse ── */
  function klick(e) {
    var t = e.target; if (!t || !t.closest) return;
    if (t.closest('#dpdx-drop')) { var i0 = el('dpdx-input'); if (i0) i0.click(); return; }
    var o = t.closest('[data-dpx-o]');
    if (o) { _ordner = o.getAttribute('data-dpx-o'); _meldung = ''; if (window.innerWidth <= 700) _baumOffen = false; zeichnen(); return; }
    if (t.closest('[data-dpdx-baum]')) { _baumOffen = !_baumOffen; zeichnen(); return; }
    if (t.closest('[data-dpdx-hoch]')) { var i2 = el('dpdx-input2'); if (i2) i2.click(); return; }
    if (t.closest('[data-dpdx-neu]')) { ordnerForm('neu'); return; }
    if (t.closest('[data-dpdx-umb]')) { ordnerForm('umb'); return; }
    if (t.closest('[data-dpdx-oschieb]')) { ordnerForm('schieb'); return; }
    if (t.closest('[data-dpdx-of-ab]')) { var f = el('dpdx-of'); if (f) f.style.display = 'none'; return; }
    var ok = t.closest('[data-dpdx-of-ok]');
    if (ok) {
      var art = ok.getAttribute('data-dpdx-of-ok');
      if (art === 'schieb') { var z0 = (el('dpdx-of-ziel') || {}).value || ''; ordnerUmziehen(_ordner, sauber((z0 ? z0 + '/' : '') + _ordner.split('/').pop())); return; }
      var name = sauber((el('dpdx-of-name') || {}).value || '').replace(/\//g, ' ');
      if (!name) { meldung('Bitte einen Namen eingeben.', true); return; }
      if (art === 'umb') { ordnerUmziehen(_ordner, sauber(_ordner.split('/').slice(0, -1).concat([name]).join('/'))); return; }
      var pfad = sauber(el('dpdx-of-unter') && el('dpdx-of-unter').checked ? _ordner + '/' + name : name);
      api('/dateien/ordner', { method: 'POST', body: { pfad: pfad } }).then(function (r) { _ordner = (r && r.pfad) || pfad; meldung('Ordner „' + N(_ordner) + '“ angelegt.'); return neu(); }, function (x) { meldung((x && x.message) || 'Anlegen ging nicht.', true); });
      return;
    }
    if (t.closest('[data-dpdx-oweg]')) { ordnerLoeschen(); return; }
    if (t.closest('[data-dpdx-zip]')) { A().zipLaden(unterhalb(_ordner), N(_ordner.split('/').pop()), meldung); return; }
    var v = t.closest('[data-dpdx-v]');
    if (v && t.closest('[data-dpdx-weg]')) { api('/dateien/' + v.getAttribute('data-dpdx-v') + '/vorschlag', { method: 'DELETE' }).then(function () { meldung('Vorschlag verworfen. Die Datei bleibt, wo sie ist.'); return neu(); }); return; }
    if (v && t.closest('[data-dpdx-ok]')) {
      var ord = sauber((v.querySelector('[data-f="o"]') || {}).value || ''), ob = (v.querySelector('[data-f="b"]') || {}).value || '', at = (v.querySelector('[data-f="a"]') || {}).value || '';
      if (!ord) { meldung('Bitte einen Ordner angeben.', true); return; }
      api('/dateien/' + v.getAttribute('data-dpdx-v') + '/vorschlag/annehmen', { method: 'POST', body: { ordner: ord, objekt: ob || null, art: at } }).then(function (z) {
        if (!z || z.error) { meldung((z && z.error) || 'Übernehmen ging nicht.', true); return; }
        _ordner = ord; meldung('Übernommen: „' + N(ord) + '“' + (ob ? ', ' + objName(ob) : '') + '.'); return neu();
      }, function (x) { meldung((x && x.message) || 'Übernehmen ging nicht.', true); });
      return;
    }
    var b = t.closest('[data-dpx-an]'); if (!b) return;
    var zr = b.closest('[data-dpx-id]'), id = zr && zr.getAttribute('data-dpx-id');
    var d = _liste.filter(function (x) { return x.id === id; })[0]; if (!d) return;
    var an = b.getAttribute('data-dpx-an');
    if (an === 'ansehen') { A().oeffnen(d.id, d.name); return; }
    if (an === 'ki') { kiFuer([d.id]); return; }
    if (an === 'loeschen') {
      A().bestaetigen('Datei löschen?', '„' + esc(d.name) + '“ wird endgültig aus der Ablage gelöscht. Das lässt sich nicht rückgängig machen.').then(function (ja) {
        if (ja) A().loeschenDatei(d.id).then(function (k) { meldung(k ? 'Datei gelöscht.' : 'Löschen ging nicht.', !k); return neu(); });
      });
      return;
    }
    var alt = zr.querySelector('.form'); if (alt) { alt.remove(); return; }
    var form = document.createElement('div'); form.className = 'form';
    if (an === 'umbenennen') {
      form.innerHTML = '<input type="text" value="' + esc(d.name) + '" maxlength="180" style="flex:1 1 220px"><button type="button" class="dpx-k g klein">Speichern</button>';
      form.querySelector('button').addEventListener('click', function () {
        var n2 = form.querySelector('input').value.trim(); if (!n2 || n2 === d.name) { form.remove(); return; }
        api('/dateien/' + d.id, { method: 'PATCH', body: { name: n2 } }).then(function (r) { meldung(r && !r.error ? 'Umbenannt.' : 'Umbenennen ging nicht.', !(r && !r.error)); return neu(); });
      });
    } else {
      form.innerHTML = '<label style="font-size:12.5px">Ordner <select data-f="o">' + alleOrdner().map(function (x) { return '<option value="' + esc(x) + '"' + (x === _ordner ? ' selected' : '') + '>' + esc(N(x)) + '</option>'; }).join('') + '</select></label>'
        + '<label style="font-size:12.5px">Objekt <select data-f="b">' + objOptionen(d.object_id || '') + '</select></label>'
        + '<button type="button" class="dpx-k g klein">Verschieben</button>';
      form.querySelector('button').addEventListener('click', function () {
        var ziel = form.querySelector('[data-f="o"]').value, obw = form.querySelector('[data-f="b"]').value || null;
        schieben(d.id, ziel, obw !== (d.object_id || null) ? obw : undefined);
      });
    }
    zr.appendChild(form);
  }
  function aenderung(e) {
    var t = e.target; if (!t) return;
    if (t.id === 'dpdx-filter') { _filter = t.value; _meldung = ''; zeichnen(); return; }
    if ((t.id === 'dpdx-input' || t.id === 'dpdx-input2') && t.files && t.files.length) {
      var f = Array.prototype.slice.call(t.files); t.value = '';
      if (t.id === 'dpdx-input') hochladen(f, EINGANG, true); else hochladen(f, _ordner, false);
    }
  }
  function hatDateien(e) { return e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') >= 0; }
  function anbinden(h) {
    if (h.getAttribute('data-dpdx')) return;
    h.setAttribute('data-dpdx', '1');
    h.addEventListener('click', klick);
    h.addEventListener('change', aenderung);
    h.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.id === 'dpdx-drop') { e.preventDefault(); var i = el('dpdx-input'); if (i) i.click(); } });
    h.addEventListener('dragstart', function (e) { var z = e.target.closest ? e.target.closest('[data-dpx-id]') : null; if (z && e.dataTransfer) { e.dataTransfer.setData('text/dpx-id', z.getAttribute('data-dpx-id')); e.dataTransfer.effectAllowed = 'move'; } });
    h.addEventListener('dragover', function (e) {
      var dz = e.target.closest ? e.target.closest('#dpdx-drop') : null;
      if (dz && hatDateien(e)) { e.preventDefault(); dz.classList.add('an'); return; }
      var b = e.target.closest ? e.target.closest('[data-dpx-o]') : null;
      if (b && e.dataTransfer && (Array.prototype.indexOf.call(e.dataTransfer.types || [], 'text/dpx-id') >= 0 || hatDateien(e))) { e.preventDefault(); b.classList.add('ziel'); }
    });
    h.addEventListener('dragleave', function (e) {
      var dz = e.target.closest ? e.target.closest('#dpdx-drop') : null; if (dz) dz.classList.remove('an');
      var b = e.target.closest ? e.target.closest('[data-dpx-o]') : null; if (b) b.classList.remove('ziel');
    });
    h.addEventListener('drop', function (e) {
      if (!e.dataTransfer) return;
      var dz = e.target.closest ? e.target.closest('#dpdx-drop') : null;
      if (dz) { e.preventDefault(); dz.classList.remove('an'); var fl = Array.prototype.slice.call(e.dataTransfer.files || []); if (fl.length) hochladen(fl, EINGANG, true); return; }
      var b = e.target.closest ? e.target.closest('[data-dpx-o]') : null; if (!b) return;
      e.preventDefault(); b.classList.remove('ziel');
      var id = e.dataTransfer.getData('text/dpx-id');
      if (id) { schieben(id, b.getAttribute('data-dpx-o'), undefined); return; }
      var f2 = Array.prototype.slice.call(e.dataTransfer.files || []); if (f2.length) hochladen(f2, b.getAttribute('data-dpx-o'), false);
    });
  }

  /** Einstellungen › Dokumente füllen (settings.js beim Reiterwechsel) */
  function einbauen(host) {
    _host = host || _host; if (!_host) return;
    css(); anbinden(_host);
    _laden = true; _meldung = _arbeit ? _meldung : ''; zeichnen();
    laden().then(zeichnen);
  }

  window.DpDokExplorer = { VERSION: 'v6340e', einbauen: einbauen, _alleOrdner: alleOrdner };
})();
