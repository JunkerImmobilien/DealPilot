'use strict';
/* ============================================================================
   v3008 · MERKMALE DES GUTACHTERAUSSCHUSSES FUER VERGLEICHSFAKTOREN
   ----------------------------------------------------------------------------
   Manche Ausschuesse beschliessen ihre Vergleichsfaktoren je KLASSE, die nur
   sie selbst vergeben - Konstanz z. B. je Wohnlage (Lageklasse der
   Bodenrichtwertkarte) und Ausstattungsklasse (eigener Merkmalskatalog).
   DealPilot rechnet sie nur mit diesen Klassen - nie aus der eigenen
   Lageeinschaetzung umgedeutet.

   Die Felder `vgf_wohnlage` und `vgf_ausstattung` (Reiter Objekt, Block
   Wertermittlung) erscheinen NUR, wenn der fuer das Objekt geltende
   Registersatz das Merkmal fuehrt. Gefragt wird die Leseroutine selbst
   (/marktbericht/register/probe, kennzahl vergleichsfaktor): sie meldet
   `merkmal_fehlt` mit Klassen, Wortlaut und Link des Ausschusses. Klassen
   und Hilfetexte kommen damit aus dem SATZ, nicht aus dieser Datei.

   Gespeichert wird im versteckten Feld (storage.js WM_FIELDS), das
   Auswahlfeld wird aus den Klassen gebaut - so geht ein gespeicherter Wert
   nicht verloren, wenn die Klassen erst nach dem Laden kommen.
   v5880 · Das Feld Wohnlage hat eine ZWEITE Quelle: die Zins-Auskunft
   (/marktbericht/wertparameter/zinssatz, gelesen von objekt-reiter.js und
   als dp:zins-abruf gemeldet). Staffelt der Ausschuss den Liegenschaftszins
   nach Lage (Frankfurt), liefert sie `wohnlage.stufen` ({wert, text}) und
   `wohnlage.noetig`. Der Wert reist als vgf_wohnlage und kommt im
   Marktbericht als ref.lage an (DealPilotObjectMapper). Fehlt die Lage, wird
   das Feld markiert, sonst bleibt es unaufdringlich.
   ============================================================================ */
(function (global) {
  var FELDER = ['vgf_wohnlage', 'vgf_ausstattung'];
  var _vgf = {};      /* feld -> Merkmal aus der Vergleichsfaktor-Probe */
  var _zins = null;   /* wohnlage aus der Zins-Auskunft (v5880) */
  var _agsLauf = {};
  var _letzt = '';
  var _timer = null;

  function $(id) { return document.getElementById(id); }
  function wert(id) { var e = $(id); return e ? String(e.value || '').trim() : ''; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function api(pfad, opt) {
    if (!global.Auth || typeof global.Auth.apiCall !== 'function') return Promise.resolve(null);
    return global.Auth.apiCall(pfad, opt || {}).catch(function () { return null; });
  }

  /* Die Gemeindekennzahl liefert derselbe Weg wie potenzial.js (Zinssatz-Auskunft, lesend). */
  function agsHolen(plz) {
    var p = global._dpPotenzial;
    if (p && p.plz === plz && p.ags) return Promise.resolve(String(p.ags));
    if (_agsLauf[plz]) return _agsLauf[plz];
    _agsLauf[plz] = api('/marktbericht/wertparameter/zinssatz', { method: 'POST',
      body: { object: { plz: plz, ort: wert('ort'), objart: wert('objart') } } })
      .then(function (r) { return r && r.ags ? String(r.ags) : null; });
    return _agsLauf[plz];
  }

  function objektartCode() {
    var a = wert('objart').toUpperCase();
    if (a === 'ETW') return 'etw';
    if (a === 'MFH') return 'mfh';
    if (a === 'DHH' || a === 'RH') return 'rhdhh';
    if (a === 'EFH' || a === 'ZFH') return 'ezfh';
    return a.toLowerCase();
  }

  function verstecken() {
    FELDER.forEach(function (f) { var w = $(f + '_feld'); if (w) w.style.display = 'none'; });
  }

  /* v5880 · beide Quellen zusammen: Klassen der Vergleichsfaktor-Probe und Lagestufen des Zinses */
  function darstellen() {
    verstecken();
    if (_vgf.vgf_ausstattung) zeigen(_vgf.vgf_ausstattung);
    var v = _vgf.vgf_wohnlage, z = _zins;
    if (!v && !z) return;
    var klassen = [];
    if (v && Array.isArray(v.klassen)) v.klassen.forEach(function (k) { klassen.push({ wert: String(k), text: String(k) }); });
    if (z) z.stufen.forEach(function (s) { if (!klassen.some(function (k) { return k.wert === s.wert; })) klassen.push(s); });
    var hilfe = [];
    if (z) hilfe.push(z.noetig
      ? 'Der amtliche Liegenschaftszins ist hier nach Wohnlage gestaffelt. Ohne Angabe rechnet der Bericht mit dem gesetzlichen Auffangwert.'
      : 'Der amtliche Liegenschaftszins ist hier nach Wohnlage gestaffelt, gerechnet wird mit der gewählten Stufe.');
    if (v && v.hilfe) hilfe.push(v.hilfe);
    zeigen({ feld: 'vgf_wohnlage', klassen: klassen, hilfe: hilfe.join(' '), url: v ? v.url : null, fehlt: !!(z && z.noetig) });
  }

  function zeigen(m) {
    var w = $(m.feld + '_feld'), sel = $(m.feld + '_wahl'), ver = $(m.feld), hl = $(m.feld + '_hilfe');
    if (!w || !sel || !ver) return;
    /* v5880 · Klassen als Text oder als {wert, text}; Platzhalter ohne Gedankenstrich (Kundentext) */
    var klassen = (Array.isArray(m.klassen) ? m.klassen : []).map(function (k) {
      return (k && typeof k === 'object') ? { wert: String(k.wert), text: String(k.text || k.wert) } : { wert: String(k), text: String(k) }; });
    var html = '<option value="">' + (m.feld === 'vgf_wohnlage' ? 'keine Angabe' : 'keine Angabe, dann kein Vergleichsfaktor') + '</option>';
    klassen.forEach(function (k) { html += '<option value="' + esc(k.wert) + '">' + esc(k.text) + '</option>'; });
    sel.innerHTML = html;
    sel.value = klassen.some(function (k) { return k.wert === ver.value; }) ? ver.value : '';
    if (hl) {
      hl.innerHTML = esc(m.hilfe || '') + (m.url ? ' <a href="' + esc(m.url) + '" target="_blank" rel="noopener">Merkmale nachlesen</a>' : '');
    }
    /* v5880 · nur wo die Angabe fehlt und gebraucht wird, faellt das Feld auf (Statusfarbe, nicht tokenisiert) */
    var fehlt = !!m.fehlt && !sel.value;
    sel.style.borderColor = fehlt ? '#B8625C' : '';
    sel.style.boxShadow = fehlt ? '0 0 0 2px rgba(184,98,92,.18)' : '';
    w.style.display = '';
  }

  /* gemarkung-1 · 07.12.2026 · Feld „Gemarkung“: Textfeld mit Vorschlagsliste (Gemarkungen der Zuordnung des
     Ausschusses). Es erscheint nur, wo der geltende Vergleichsfaktor an der Gemarkung haengt; markiert wird es
     nicht, weil der Bericht die Gemarkung meist selbst aus der Bodenrichtwertabfrage liest. */
  function gemarkungZeigen(m) {
    var w = $('gemarkung_eigen_feld'), dl = $('gemarkung_eigen_liste'), hl = $('gemarkung_eigen_hilfe');
    if (!w) return;
    if (!m && !wert('gemarkung_eigen')) { w.style.display = 'none'; return; }
    if (m && dl) dl.innerHTML = (Array.isArray(m.klassen) ? m.klassen : []).map(function (k) { return '<option value="' + esc(k) + '"></option>'; }).join('');
    if (hl) hl.innerHTML = m ? esc('Der Gutachterausschuss ordnet seinen Vergleichsfaktor hier nach Gemarkung zu. Leer lassen: der Bericht liest sie aus der Bodenrichtwertabfrage. Eintragen nur, wenn er sie nicht findet (Grundbuchauszug).')
      + (m.url ? ' <a href="' + esc(m.url) + '" target="_blank" rel="noopener">Zuordnung nachlesen</a>' : '') : '';
    w.style.display = '';
  }

  function pruefen() {
    var plz = wert('plz');
    var art = objektartCode();
    var bj = wert('baujahr');
    var gem = wert('gemarkung_eigen');
    var schl = [plz, art, bj, gem].join('|');
    if (!plz || !art) { _vgf = {}; darstellen(); _letzt = ''; return; }
    if (schl === _letzt) return;
    _letzt = schl;
    agsHolen(plz).then(function (ags) {
      if (!ags || _letzt !== schl) { if (!ags) { _vgf = {}; darstellen(); } return null; }
      return api('/marktbericht/register/probe?kennzahl=vergleichsfaktor&ags=' + encodeURIComponent(ags)
        + '&objektart=' + encodeURIComponent(art) + (bj ? '&baujahr=' + encodeURIComponent(bj) : '')
        + (gem ? '&gemarkung=' + encodeURIComponent(gem) : ''));
    }).then(function (r) {
      if (_letzt !== schl) return;
      var e = r && r.ergebnis;
      var fm = (e && Array.isArray(e.fehlende_merkmale)) ? e.fehlende_merkmale : [];
      _vgf = {};
      fm.forEach(function (m) { if (FELDER.indexOf(m.feld) >= 0) _vgf[m.feld] = m; });
      darstellen();
      /* gemarkung-1 · das Feld bleibt sichtbar, solange der Satz nach Gemarkung waehlt (auch mit Eintrag) */
      var gm = null;
      fm.forEach(function (m) { if (m.feld === 'gemarkung') gm = m; });
      if (!gm && e && (e.gemarkung_wahl || /^gemarkung_/.test(String(e.grund || '')))) gm = { klassen: [].concat.apply([], Object.keys(e.gemarkung_klassen || {}).map(function (k) { return e.gemarkung_klassen[k]; })).filter(function (k) { return !/^alle übrigen/.test(k); }), url: e.quelle_url || null };
      gemarkungZeigen(gm);
    });
  }

  function planen() { clearTimeout(_timer); _timer = setTimeout(pruefen, 400); }

  function verdrahten() {
    FELDER.forEach(function (f) {
      var sel = $(f + '_wahl'), ver = $(f);
      if (sel && ver && !sel._vgfDran) {
        sel._vgfDran = true;
        sel.addEventListener('change', function () {
          ver.value = sel.value;
          try { ver.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {}
          if (typeof global.calc === 'function') { try { global.calc(); } catch (e) {} }
        });
      }
    });
    ['plz', 'objart', 'baujahr', 'ort', 'gemarkung_eigen' /* gemarkung-1 */].forEach(function (id) {
      var el = $(id);
      if (el && !el._vgfDran) { el._vgfDran = true; el.addEventListener('change', planen); }
    });
  }

  global.addEventListener('dp:object-ready', function () { _letzt = ''; _zins = null; verdrahten(); planen(); });
  /* v5880 · Lagestufen des Zinses aus derselben Auskunft wie die Automatik-Leiste (kein zweiter Abruf) */
  global.addEventListener('dp:zins-abruf', function () {
    var a = global._dpZinsAbruf, wl = a && a.r && a.r.wohnlage;
    _zins = (wl && Array.isArray(wl.stufen) && wl.stufen.length) ? { noetig: !!wl.noetig, stufen: wl.stufen } : null;
    darstellen();
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { verdrahten(); planen(); });
  else { verdrahten(); planen(); }
  global.DpVgfMerkmale = { pruefen: function () { _letzt = ''; pruefen(); } };
})(window);
