/* dokumente-explorer.js · v6470 — EINE Ablage: Objekt › Ordner › Dateien (Einstellungen › Dokumente und Fenster „Ablage“)

   v6340 (06.12.2026), Marcel: „Unter Einstellungen › Dokumente wollten wir doch auch einen richtigen Explorer mit
   Ordnerstrukturen … Mit einem Feld, wo man Unterlagen reinziehen kann, und die KI soll automatisch zuordnen und
   Vorschläge machen. Immer bitte die personenbezogenen Daten schwärzen.“

   v6470 (07.12.2026), Marcel: „Ich hätte gern, wenn ich auf ‚Ablage mit Ordnern‘ klicke, dass ich in der Ablage die
   Ordnerstruktur habe, wo auch die Objekte angelegt sind, mit Unterordnern. Jetzt ist bei Mietverträge, Belege,
   Rechnungen, Finanzierung, Steuer überhaupt gar nichts drin … Und wenn ich dann in Dokumente reingehe, sollte das
   passen und stimmig sein.“
   Gemessen vorher: drei Ansichten mit drei Logiken. (1) Das Fenster „Ablage“ am Objekt (ablage-explorer.js) zeigte NUR
   das offene Objekt und stand auf „Belege“, auch wenn dort nichts lag. (2) Die alte Liste (DpAblage.verwaltung) gruppierte
   Objekt › Ordner › Jahr. (3) Dieser Explorer warf die Ordner aller Objekte zusammen („Mietverträge 4“ aus zwei Objekten).
   Jetzt: EIN Baum aus EINER Quelle (GET /dateien, GET /objects, GET /dateien/ordner), in allen drei Wegen derselbe:
     Dokumente
       Allgemein · ohne Objekt       Eingang, Bank, Steuer, Sonstiges, eigene Ordner, Ordner mit Dateien ohne Objekt
       2026-001 · Musterallee 12  [Bestand]
         Belege und Rechnungen, Mietverträge, … (Standardordner), eigene Ordner, Ordner aus den Dateien, Unterordner
   Rechts: Unterordner als Zeilen, dann die Dateien. Pfad oben anklickbar. Jahresfilter wirkt auf Baum und Liste.
   Das Fenster am Objekt (ablage-explorer.js) baut diesen Explorer ein, mit dem offenen Objekt vorgewählt.

   NICHTS NACHGEBAUT: Optik = CSS und Klassen des Objekt-Explorers (DpAblageExplorer.css(), dpx-…); Dateien = DpAblage
   (Ablegen, Ansehen, ZIP, Löschen, Rückfrage nie per Klick daneben); Server = routes/dateien.js. Ordner-Aktionen tragen
   das Objekt mit (services/ablageOrdner.js, Migration 152), damit „Mietverträge“ umbenennen nur DIESES Objekt trifft.
   KI-Zuordnung wie v6340: Server schwärzt, KI schlägt vor, verschoben wird erst mit „Übernehmen“.

   v6490 (07.12.2026), Marcel zu den vier Optikfragen „1–4 ja so machen“ und: „Die Objekte sollen auch im Explorer angezeigt
   werden, das ist optisch schöner … direkt inplace in dem Modal anzeigen, die Ordnerstruktur.“
     (1) leere Standardordner eingeklappt („n leere Ordner“) und ans Ende des Objekts, Ordner mit Dateien zuerst
     (2) „Allgemein · ohne Objekt“ ans Ende des Baums
     (3) Objekte erst Bestand, dann Ankauf, dann Verloren, je Gruppe nach Nummer
     (4) im Fenster am Objekt kein großes Ablagefeld (opt.fenster, der Reiter „Einlesen“ reicht)
     Objekte erscheinen als Ordner mit Vorschaubild (thumbnail aus GET /objects, sonst Haus-Symbol), Nummer, Anschrift und
     Status, in der Übersicht als Kacheln. Einstellungen › Dokumente zeigt genau diesen einen Explorer im Modal. */
(function () {
  'use strict';
  if (window.DpDokExplorer) return;

  var EINGANG = 'Eingang', OHNE = '-';
  var ALLGEMEIN = [EINGANG, 'Bank', 'Bank/Persönlich', 'Steuer', 'Sonstiges'];
  var _host = null, _opt = {}, _liste = [], _stand = null, _eigene = [], _objekte = [], _meldung = '', _rot = false, _laden = false, _baumOffen = false, _arbeit = 0;
  var _k = '', _p = '', _auf = {}, _jahr = '', _leerAuf = {};   /* gewählt: Objekt-Schlüssel (''=Übersicht, '-'=Allgemein, sonst ID) und Ordnerpfad */

  function el(id) { return _host ? _host.querySelector('#' + id) : null; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function mb(b) { b = Number(b) || 0; return b >= 1048576 ? (b / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; }
  function datum(d) { try { return new Date(d).toLocaleDateString('de-DE'); } catch (e) { return ''; } }
  function A() { return window.DpAblage || null; }
  function X() { return window.DpAblageExplorer || null; }
  function N(p) { var a = A(); return a && a.anzeige ? a.anzeige(p) : String(p == null ? '' : p).split('/').join(' › '); }
  function STD() { return (A() && A().STANDARD) || ['Belege', 'Mietverträge', 'Protokolle', 'Energieausweis', 'Exposé', 'Kauf & Objekt', 'Bewertung', 'Finanzierung', 'Steuer', 'Sonstiges']; }
  function sauber(o) {
    if (X() && X().sauber) return X().sauber(o);
    return String(o || '').replace(/\\/g, '/').split('/').map(function (t) { return t.trim().replace(/[\u0000-\u001f<>:"|?*]/g, '').slice(0, 80); }).filter(function (t) { return t && t !== '.' && t !== '..'; }).slice(0, 8).join('/');
  }
  function api(p, o) { return Auth.apiCall(p, o); }
  function teilbaum(p, x) { x = String(x || ''); return x === p || x.indexOf(p + '/') === 0; }
  function elternVon(p) { var t = String(p || '').split('/'); return t.slice(0, -1).join('/'); }
  function wohin(d) { return String(d.ordner || 'Sonstiges'); }
  function okey(d) { return d.object_id || OHNE; }
  function objBody(k) { return k === OHNE ? 'ohne' : k; }

  /* ── Modell: rein aus den Daten, ohne DOM (Prüfer: tools/ablage-ordner-pruefen.mjs) ──
     liste   = GET /dateien (alle Dateien des Kontos)      objekte = GET /objects (items)
     eigene  = GET /dateien/ordner eigene_objekt ([{objekt, pfad}])   lokal = { <objektId>: [Pfade aus _ablage_ordner] }
     Ergebnis: [{ k, name, nr, status, bild, ordner: [{ p, direkt: [Datei], alle: n, eigen, leer, std }] }].
     v6490: Objekte Bestand › Ankauf › Verloren › ohne Status, je Gruppe nach Nummer, Allgemein am Ende. Je Objekt die
     Ordner mit Dateien zuerst (Standardreihe), dann leere eigene, dann die leeren Standardordner (std: eingeklappt). */
  function ordnerListe(k, dateien, eig, std) {
    var s = {};
    (k === OHNE ? ALLGEMEIN : std).concat(eig).concat(dateien.map(wohin)).forEach(function (o) {
      o = sauber(o); if (!o) return;
      var t = o.split('/'); for (var i = 1; i <= t.length; i++) s[t.slice(0, i).join('/')] = 1;
    });
    var reihe = k === OHNE ? ALLGEMEIN.concat(std) : std.concat(['Bank']);
    return Object.keys(s).sort(function (a, b) {
      var ra = a.split('/')[0], rb = b.split('/')[0], ia = reihe.indexOf(ra), ib = reihe.indexOf(rb);
      if (ra !== rb) { if (ia < 0 && ib < 0) return ra.localeCompare(rb, 'de'); if (ia < 0) return 1; if (ib < 0) return -1; return ia - ib; }
      return a.localeCompare(b, 'de');
    });
  }
  var GRUPPE = { bestand: 0, ankauf: 1, verloren: 2 };
  function gruppe(n) { return n.status in GRUPPE ? GRUPPE[n.status] : 3; }
  /* Vorschaubild nur als Bild-Daten oder https-Adresse ohne Zeichen, die aus url('…') ausbrechen */
  function bildSauber(b) {
    b = String(b || '');
    if (/^data:image\/(png|jpe?g|webp|gif|svg\+xml);base64,[A-Za-z0-9+\/=]+$/.test(b)) return b;
    if (/^https:\/\/[^\s'"()<>\\]+$/.test(b)) return b;
    return '';
  }
  function modell(liste, objekte, eigene, lokal, std) {
    liste = liste || []; objekte = objekte || []; eigene = eigene || []; lokal = lokal || {}; std = std || STD();
    var allgemein = { k: OHNE, name: 'Allgemein', zusatz: 'ohne Objekt', nr: '', status: '', bild: '' }, knoten = [allgemein], bekannt = {};
    objekte.forEach(function (o) {
      if (!o || !o.id || bekannt[o.id]) return; bekannt[o.id] = 1;
      knoten.push({ k: o.id, name: o.name || [o.str, o.hnr].filter(Boolean).join(' ') || 'Objekt', nr: o.seq_no || '', status: o.deal_lost ? 'verloren' : o.deal_won ? 'bestand' : 'ankauf', bild: bildSauber(o.thumbnail) });
    });
    /* Dateien eines Objekts, das nicht in der Objektliste steht (z. B. Kundenobjekt): eigener Knoten statt verschwinden */
    liste.forEach(function (d) { if (d.object_id && !bekannt[d.object_id]) { bekannt[d.object_id] = 1; knoten.push({ k: d.object_id, name: d.objekt_name || 'Objekt', nr: '', status: '' }); } });
    /* v6490 · erst Bestand, dann Ankauf, dann Verloren, dann ohne Status (Kundenobjekt); je Gruppe Objekte mit Nummer zuerst,
       nach Nummer, ohne Nummer nach Name (gemessen: „~“ sortiert im Locale de VOR Ziffern). Allgemein steht am Ende. */
    var rest = knoten.slice(1).sort(function (a, b) { return gruppe(a) - gruppe(b) || (a.nr ? 0 : 1) - (b.nr ? 0 : 1) || String(a.nr).localeCompare(String(b.nr), 'de', { numeric: true }) || a.name.localeCompare(b.name, 'de'); });
    knoten = rest.concat([allgemein]);
    knoten.forEach(function (n) {
      var dat = liste.filter(function (d) { return okey(d) === n.k; });
      var eig = eigene.filter(function (e) { return (e.objekt || OHNE) === n.k; }).map(function (e) { return e.pfad; }).concat(lokal[n.k] || []);
      n.dateien = dat;
      var ord = ordnerListe(n.k, dat, eig, std).map(function (p) {
        return { p: p, direkt: dat.filter(function (d) { return wohin(d) === p; }), alle: dat.filter(function (d) { return teilbaum(p, wohin(d)); }).length, eigen: eig.indexOf(p) >= 0 };
      });
      /* v6490 · leer = der ganze Hauptordner (mit Unterordnern) ist leer. std = leerer Standardordner ohne eigene Unterordner,
         im Baum unter „n leere Ordner“ eingeklappt. Reihe: mit Dateien, leere eigene, leere Standardordner. */
      var wurzelAlle = {}; ord.forEach(function (o) { if (o.p.indexOf('/') < 0) wurzelAlle[o.p] = o.alle; });
      var stdR = n.k === OHNE ? ALLGEMEIN.concat(std) : std;
      ord.forEach(function (o) { var w = o.p.split('/')[0]; o.leer = !wurzelAlle[w]; o.std = o.leer && stdR.indexOf(w) >= 0 && !eig.some(function (e) { return teilbaum(w, e); }); });
      var rang = function (o) { return o.leer ? (o.std ? 2 : 1) : 0; };
      n.ordner = ord.map(function (o, i) { return { o: o, i: i }; }).sort(function (a, b) { return rang(a.o) - rang(b.o) || a.i - b.i; }).map(function (x) { return x.o; });
    });
    return knoten;
  }

  /* ── eigenes CSS (nur was der Objekt-Explorer nicht hat) ── */
  var CSS = ''
    + '#dpdx .dpx-ex{grid-template-columns:280px 1fr}'
    + '#dpdx .dpx-baum{max-height:62vh}'
    + '#dpdx .dpx-baum button.dpdx-ob{font-weight:600;margin-top:2px;align-items:flex-start}'
    /* gemessen 07.12.2026 bei 1280 px: „2026-001 Musterall…“ - die Anschrift brach ab. Objektzeilen umbrechen statt kürzen */
    + '#dpdx .dpx-baum button.dpdx-ob span{white-space:normal;line-height:1.3}#dpdx .dpx-baum button.dpdx-ob .dpdx-nr{display:block}'
    + '#dpdx .dpx-baum button.dpdx-ob i{font-style:normal;width:12px;flex:0 0 12px;color:#9A917B;font-size:11px;text-align:center}'
    + '#dpdx .dpx-baum button.leer span{color:#8A8271}'
    + '.dpdx-st{flex:0 0 auto;font:600 9.5px "JetBrains Mono",monospace;letter-spacing:.06em;text-transform:uppercase;border-radius:5px;padding:2px 5px;background:#F2E7C6;color:#6B5A26}'
    + '.dpdx-st.bestand{background:rgba(63,165,108,.14);color:#2D7A50}.dpdx-st.verloren{background:rgba(184,98,92,.13);color:#9E4943}'
    + '.dpdx-nr{flex:0 0 auto;font:500 11px "JetBrains Mono",monospace;color:#8A826F}'
    + '.dpdx-oz{cursor:pointer!important}.dpdx-oz .n b{display:flex;align-items:center;gap:7px}.dpdx-oz.leer .n b{color:#8A8271;font-weight:500}'
    + '.dpdx-oz.ziel{outline:2px dashed var(--wl-c9a84c,#C9A84C);outline-offset:-2px}'
    + '#dpdx .dpx-pfad .dpdx-kr{border:0;background:none;padding:0!important;margin:0;font:inherit;color:inherit;cursor:pointer;width:auto!important;min-height:0!important;box-shadow:none!important;text-transform:inherit;letter-spacing:inherit;display:inline}'
    + '#dpdx .dpx-pfad .dpdx-kr:hover{color:var(--wl-b8932f,#b8932f);text-decoration:underline}'
    + '.dpdx-drop{border:2px dashed var(--wl-c9a84c,#C9A84C);border-radius:14px;background:#FFFCF4;padding:16px;text-align:center;margin:0 0 14px;cursor:pointer;transition:background .15s,border-color .15s}'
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
    /* v6490 · Objekte als Ordner mit Vorschaubild: im Baum 34 px, in der Übersicht als Kacheln */
    + '.dpdx-th{flex:0 0 34px;width:34px;height:34px;border-radius:8px;background:#F6F1E4 center/cover no-repeat;border:1px solid rgba(42,39,39,.12);display:flex;align-items:center;justify-content:center;position:relative;overflow:hidden}'
    + '.dpdx-th::after{content:"";position:absolute;right:-1px;bottom:-1px;width:12px;height:9px;border-radius:3px 0 0 0;background:var(--wl-c9a84c,#C9A84C);opacity:.9}'
    + '.dpdx-th.allg::after{display:none}'
    /* gemessen 07.12.2026 bei 1440 px: „.dpx-baum button span{flex:1}“ des Objekt-Explorers zog das Bild in die Breite
       und kürzte die Anschrift auf „Mustera…“. Das Bild bleibt fest 34 px, der Text nimmt den Rest */
    + '#dpdx .dpx-baum button .dpdx-th{flex:0 0 34px;width:34px;min-width:34px;overflow:hidden;white-space:normal}'
    + '#dpdx .dpx-baum button.dpdx-ob{align-items:center!important;gap:8px}'
    + '#dpdx .dpx-baum button.dpdx-leer{font-size:12px;color:#7A7266;font-style:normal}#dpdx .dpx-baum button.dpdx-leer i{font-style:normal;width:12px;flex:0 0 12px;font-size:10px;text-align:center}'
    + '.dpdx-kacheln{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:12px}'
    + '.dpdx-kachel{border:1px solid rgba(42,39,39,.13);border-radius:12px;background:#fff;cursor:pointer;overflow:hidden;display:flex;flex-direction:column;text-align:left;padding:0;font:inherit;color:inherit;transition:border-color .15s,box-shadow .15s}'
    + '.dpdx-kachel:hover,.dpdx-kachel:focus-visible{border-color:var(--wl-c9a84c,#C9A84C);box-shadow:0 4px 14px rgba(0,0,0,.08)}'
    + '.dpdx-kachel.ziel{outline:2px dashed var(--wl-c9a84c,#C9A84C);outline-offset:-2px}'
    + '.dpdx-kb{height:92px;background:#F6F1E4 center/cover no-repeat;display:flex;align-items:center;justify-content:center;position:relative;border-bottom:1px solid rgba(42,39,39,.08)}'
    + '.dpdx-kb svg{width:34px!important;height:34px!important;opacity:.85}'
    + '.dpdx-kb .dpdx-st{position:absolute;left:8px;top:8px}'
    + '.dpdx-kt{padding:9px 11px 11px;display:grid;gap:2px}.dpdx-kt b{font:600 13.5px Inter,system-ui,sans-serif;line-height:1.3;color:#1d1b17;overflow-wrap:anywhere}'
    + '.dpdx-kt small{font-size:11.5px;color:#7A7266}'
    + '.dpdx-chips{display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:10px 2px 2px;font-size:12px;color:#7A7266}'
    + '.dpdx-chip{border:1px dashed rgba(42,39,39,.22);border-radius:999px;background:#fff;padding:3px 10px;font:12px Inter,system-ui,sans-serif;color:#5E5747;cursor:pointer}'
    + '.dpdx-chip:hover{border-color:var(--wl-c9a84c,#C9A84C);color:#1d1b17}'
    + '@media (max-width:700px){#dpdx .dpx-ex{grid-template-columns:1fr}#dpdx .dpx-baum{display:none}#dpdx .dpx-baum.offen{display:block;max-height:none}'
    /* v6490 · am Handy ist der aufgeklappte Baum die Liste: rechts nichts doppelt darunter */
    + '#dpdx .dpx-ex.baum-auf>div:last-child{display:none}.dpdx-kacheln{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.dpdx-kb{height:70px}'
    + '.dpdx-baumknopf{display:inline-flex}#dpdx .dpx-sel{display:none}.dpdx-v .felder>label{flex:1 1 100%}#dpdx .dpdx-v .felder input,#dpdx .dpdx-v .felder select,#dpdx .dpdx-v input[data-f=o]{width:100%!important;flex:1 1 auto}'
    + '#dpdx .dpx-leiste .dpx-k{flex:1 1 auto}}';
  function css() {
    if (X() && X().css) X().css();
    if (document.getElementById('dpdx-css')) return;
    var s = document.createElement('style'); s.id = 'dpdx-css'; s.textContent = CSS; document.head.appendChild(s);
  }

  /* ── Daten ── */
  function sichtbar(d) { return !_jahr || (_jahr === 'ohne' ? !d.jahr : String(d.jahr) === _jahr); }
  function lokal() {
    var o = {}, k = window._currentObjKey;
    try { if (k && X() && X().eigene) o[k] = X().eigene(); } catch (e) {}
    return o;
  }
  function M() { return modell(_liste.filter(sichtbar), _objekte, _eigene, lokal()); }
  function knotenVon(m, k) { return m.filter(function (n) { return n.k === k; })[0] || null; }
  function ordnerVon(n, p) { return n ? n.ordner.filter(function (o) { return o.p === p; })[0] || null : null; }
  function kinder(n, p) { return n ? n.ordner.filter(function (o) { return elternVon(o.p) === p; }) : []; }
  function fest(k, p) { return p === EINGANG || /^Bank(\/(Persönlich|Objekt))?$/.test(p) || (k === OHNE ? ALLGEMEIN.concat(STD()) : STD()).indexOf(p) >= 0; }
  function objName(k) { if (k === OHNE) return 'Allgemein'; var n = knotenVon(M(), k); return n ? (n.nr ? n.nr + ' · ' : '') + n.name : 'Objekt'; }
  function unterhalb(k, p) { return _liste.filter(function (d) { return sichtbar(d) && okey(d) === k && (!p || teilbaum(p, wohin(d))); }); }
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
      var o = r[2] || {};
      _eigene = o.eigene_objekt || (o.eigene || []).map(function (p) { return { objekt: null, pfad: p }; });
      _objekte = ((r[3] && (r[3].items || r[3].objects)) || []).map(function (x) { return { id: x.id, name: x.name || 'Objekt', seq_no: x.seq_no || '', deal_won: !!x.deal_won, deal_lost: !!x.deal_lost, thumbnail: x.thumbnail || '' }; });
    });
  }

  /* ── Zeichnen ── */
  var ICON_ORDNER = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" style="flex:0 0 auto;color:var(--wl-b8932f,#b8932f)"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>';
  var ICON_HAUS = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" style="flex:0 0 auto;color:var(--wl-b8932f,#b8932f)"><path d="M3 10.5 12 4l9 6.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/></svg>';
  var ICON_ABLAGE = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" style="flex:0 0 auto;color:var(--wl-b8932f,#b8932f)"><path d="M4 4h16v6H4zM4 14h16v6H4zM9 7h6M9 17h6"/></svg>';
  var STATUS = { bestand: 'Bestand', ankauf: 'Ankauf', verloren: 'Verloren' };
  /* v6490 · Objekt-Symbol: Vorschaubild des Objekts, sonst das Haus. bild ist durch bildSauber() geprüft */
  function thHtml(n) {
    if (n.k === OHNE) return '<span class="dpdx-th allg">' + ICON_ABLAGE + '</span>';
    return '<span class="dpdx-th"' + (n.bild ? ' style="background-image:url(\'' + esc(n.bild) + '\')"' : '') + '>' + (n.bild ? '' : ICON_HAUS) + '</span>';
  }
  function kachelHtml(n) {
    var bg = n.k !== OHNE && n.bild ? ' style="background-image:url(\'' + esc(n.bild) + '\')"' : '';
    return '<button type="button" class="dpdx-kachel" data-dpdx-k="' + esc(n.k) + '" data-dpdx-p="">'
      + '<span class="dpdx-kb"' + bg + '>' + (bg ? '' : (n.k === OHNE ? ICON_ABLAGE : ICON_HAUS)) + stHtml(n) + '</span>'
      + '<span class="dpdx-kt">' + (n.nr ? '<span class="dpdx-nr">' + esc(n.nr) + '</span>' : '') + '<b>' + esc(n.name) + (n.zusatz ? ' <small>· ' + esc(n.zusatz) + '</small>' : '') + '</b>'
      + '<small>' + (n.dateien.length ? anzahlText(n.dateien.length) : 'noch leer') + '</small></span></button>';
  }
  function stHtml(n) { return n.status ? '<em class="dpdx-st ' + n.status + '">' + STATUS[n.status] + '</em>' : ''; }
  function anzahlText(n) { return n + (n === 1 ? ' Datei' : ' Dateien'); }

  function baumHtml(m) {
    return m.map(function (n) {
      var offen = !!_auf[n.k] || _k === n.k, alle = n.dateien.length;
      var h = '<button type="button" class="dpdx-ob' + (_k === n.k && !_p ? ' an' : '') + '" data-dpdx-k="' + esc(n.k) + '" data-dpdx-p="" aria-expanded="' + offen + '">'
        + '<i>' + (offen ? '▾' : '▸') + '</i>' + thHtml(n)
        + '<span>' + (n.nr ? '<b class="dpdx-nr">' + esc(n.nr) + '</b> ' : '') + esc(n.name) + (n.zusatz ? ' <small>· ' + esc(n.zusatz) + '</small>' : '') + '</span>'
        + stHtml(n) + (alle ? '<small>' + alle + '</small>' : '') + '</button>';
      if (!offen) return h;
      var zeile = function (o) {
        var tiefe = o.p.split('/').length;
        return '<button type="button" data-dpdx-k="' + esc(n.k) + '" data-dpdx-p="' + esc(o.p) + '" class="' + (_k === n.k && _p === o.p ? 'an' : '') + (o.alle ? '' : ' leer') + '" style="padding-left:' + (10 + tiefe * 16) + 'px!important">'
          + ICON_ORDNER + '<span>' + esc(N(o.p.split('/').pop())) + '</span>' + (o.alle ? '<small>' + o.alle + '</small>' : '') + '</button>';
      };
      /* v6490 · leere Standardordner am Ende, eingeklappt; offen, wenn gewählt oder ein gewählter Ordner darin liegt */
      var voll = n.ordner.filter(function (o) { return !o.std; }), leer = n.ordner.filter(function (o) { return o.std; });
      h += voll.map(zeile).join('');
      if (leer.length) {
        var lw = leer.filter(function (o) { return o.p.indexOf('/') < 0; }).length;
        var la = !!_leerAuf[n.k] || (_k === n.k && leer.some(function (o) { return o.p === _p; }));
        h += '<button type="button" class="dpdx-leer" data-dpdx-leer="' + esc(n.k) + '" aria-expanded="' + la + '" style="padding-left:26px!important"><i>' + (la ? '▾' : '▸') + '</i><span>' + lw + (lw === 1 ? ' leerer Ordner' : ' leere Ordner') + '</span></button>';
        if (la) h += leer.map(zeile).join('');
      }
      return h;
    }).join('');
  }
  function zeileHtml(d) {
    var v = d.meta && d.meta.vorschlag;
    return '<div class="dpx-z" draggable="true" data-dpx-id="' + esc(d.id) + '">'
      + '<span class="n"><b>' + esc(d.name) + '</b><small>' + mb(d.groesse) + ' · ' + esc(datum(d.created_at)) + (d.jahr ? ' · Jahr ' + esc(d.jahr) : '')
      + (d.meta && d.meta.art ? ' · ' + esc(d.meta.art) : '') + '</small></span>'
      + '<button type="button" class="dpx-k klein" data-dpx-an="ansehen">Ansehen</button>'
      + '<button type="button" class="dpx-k klein" data-dpx-an="umbenennen">Umbenennen</button>'
      + '<button type="button" class="dpx-k klein" data-dpx-an="schieben">Verschieben</button>'
      + '<button type="button" class="dpx-k klein" data-dpx-an="ki">KI-Vorschlag</button>'
      + '<button type="button" class="dpx-k klein rot" data-dpx-an="loeschen">Löschen</button>'
      + (v ? '<span class="vs">Vorschlag offen: ' + esc(N(v.ordner)) + ' (oben bestätigen)</span>' : '') + '</div>';
  }
  /* Zeile für einen Unterordner oder ein Objekt (rechte Seite, klickbar, Ziel zum Ablegen) */
  function ordnerZeile(k, p, titel, n, zusatz, icon) {
    return '<div class="dpx-z dpdx-oz' + (n ? '' : ' leer') + '" role="button" tabindex="0" data-dpdx-k="' + esc(k) + '" data-dpdx-p="' + esc(p) + '">'
      + '<span class="n"><b>' + (icon || ICON_ORDNER) + '<span>' + titel + '</span></b><small>' + (n ? anzahlText(n) : 'leer') + (zusatz ? ' · ' + zusatz : '') + '</small></span></div>';
  }
  function objOptionen(wahl) {
    return '<option value=""' + (!wahl ? ' selected' : '') + '>Allgemein (ohne Objekt)</option>'
      + _objekte.map(function (o) { return '<option value="' + esc(o.id) + '"' + (o.id === wahl ? ' selected' : '') + '>' + esc((o.seq_no ? o.seq_no + ' · ' : '') + o.name) + '</option>'; }).join('');
  }
  function vorschlaegeHtml(m) {
    var l = mitVorschlag(); if (!l.length) return '';
    return '<div class="dpdx-vs" id="dpdx-vs"><h4>Vorschläge der KI · ' + l.length + ' zu bestätigen</h4>' + l.map(function (d) {
      var v = d.meta.vorschlag, ziel = v.objekt && v.objekt.id ? v.objekt.id : (d.object_id || ''), zn = knotenVon(m, ziel || OHNE);
      var neu = !ordnerVon(zn, v.ordner);
      return '<div class="dpdx-v" data-dpdx-v="' + esc(d.id) + '">'
        + '<div class="kopf"><b>' + esc(d.name) + '</b><small>liegt in ' + esc(objName(okey(d))) + ' › ' + esc(N(wohin(d))) + (v.quelle === 'ki' ? ' · Vorschlag der KI' : ' · Vorschlag nach Regeln') + (v.geschwaerzt ? ' · ' + esc(v.geschwaerzt) + ' Angaben geschwärzt' : '') + '</small></div>'
        + (v.begruendung || v.hinweis ? '<div class="warum">' + esc(v.begruendung || '') + (v.hinweis ? ' ' + esc(v.hinweis) : '') + '</div>' : '')
        + '<div class="felder">'
        + '<label>Objekt <select data-f="b">' + objOptionen(ziel) + '</select></label>'
        + '<label>Ordner <input type="text" data-f="o" list="dpdx-ordnerliste" value="' + esc(v.ordner) + '" maxlength="160"></label>' + (neu ? '<span class="dpdx-neu-mark">neuer Ordner</span>' : '')
        + (v.art_wort ? '<label>Art <input type="text" data-f="a" value="' + esc(v.art_wort) + '" maxlength="40" style="width:170px"></label>' : '')
        + '</div><div class="felder"><button type="button" class="dpx-k g klein" data-dpdx-ok>Übernehmen</button><button type="button" class="dpx-k klein" data-dpdx-weg>Verwerfen</button></div></div>';
    }).join('') + '</div>';
  }
  function pfadHtml() {
    var h = '<button type="button" class="dpdx-kr" data-dpdx-k="" data-dpdx-p="">Dokumente</button>';
    if (_k) {
      h += ' › <button type="button" class="dpdx-kr" data-dpdx-k="' + esc(_k) + '" data-dpdx-p="">' + esc(objName(_k)) + '</button>';
      var t = _p ? _p.split('/') : [];
      t.forEach(function (x, i) { var p = t.slice(0, i + 1).join('/'); h += ' › <button type="button" class="dpdx-kr" data-dpdx-k="' + esc(_k) + '" data-dpdx-p="' + esc(p) + '">' + esc(N(x)) + '</button>'; });
    }
    return h;
  }
  function inhaltHtml(m, darf) {
    if (!_k) {   /* v6490 · Übersicht: jedes Objekt als Ordner-Kachel mit Vorschaubild, Allgemein am Ende */
      return '<div class="dpdx-kacheln">' + m.map(kachelHtml).join('') + '</div>';
    }
    var n = knotenVon(m, _k), o = _p ? ordnerVon(n, _p) : null;
    var kz = kinder(n, _p), dat = o ? o.direkt : [];
    /* v6490 · leere Standardordner nicht als volle Zeilen, sondern klein am Ende */
    var kzVoll = kz.filter(function (x) { return !x.std; }), kzLeer = kz.filter(function (x) { return x.std; });
    var h = kzVoll.map(function (x) { return ordnerZeile(_k, x.p, esc(N(x.p.split('/').pop())), x.alle, ''); }).join('') + dat.map(zeileHtml).join('');
    if (kzLeer.length) h += '<div class="dpdx-chips"><span>Leere Ordner:</span>' + kzLeer.map(function (x) { return '<button type="button" class="dpdx-chip" data-dpdx-k="' + esc(_k) + '" data-dpdx-p="' + esc(x.p) + '">' + esc(N(x.p.split('/').pop())) + '</button>'; }).join('') + '</div>';
    if (!h) h = '<div class="dpx-leer">' + (_laden ? 'Ablage wird geladen …' : (_jahr ? 'Im gewählten Jahr liegt hier nichts.' : 'In diesem Ordner liegt noch nichts.') + (darf ? ' Dateien hochladen oder aus einem anderen Ordner hierher ziehen.' : '')) + '</div>';
    return h;
  }
  function jahrHtml() {
    var j = {}; _liste.forEach(function (d) { if (d.jahr) j[d.jahr] = 1; });
    var l = Object.keys(j).sort().reverse();
    return '<label>Jahr <select id="dpdx-jahr"><option value="">alle Jahre</option>' + l.map(function (x) { return '<option value="' + esc(x) + '"' + (_jahr === x ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('')
      + (_liste.some(function (d) { return !d.jahr; }) ? '<option value="ohne"' + (_jahr === 'ohne' ? ' selected' : '') + '>ohne Jahr</option>' : '') + '</select></label>';
  }
  function zeichnen() {
    if (!_host) return;
    var s = _stand, darf = !!(s && s.darf_ablegen && s.bereit !== false);
    var m = M();
    if (_k && !knotenVon(m, _k)) { _k = ''; _p = ''; }
    if (_k && _p && !ordnerVon(knotenVon(m, _k), _p)) _p = '';
    var istFest = !_p || fest(_k, _p), alleHier = _k ? unterhalb(_k, _p) : [];
    var h = '<div id="dpdx">';
    if (s && !s.darf_ablegen) h += '<p class="dpx-meld" style="background:#FBF6E9;border-left:3px solid var(--wl-c9a84c,#C9A84C);padding:8px 10px;border-radius:6px">Die Dokumentenablage gibt es ab dem Plan Starter. Vorhandene Dateien kannst du weiter ansehen und herunterladen.' + (s.loeschung_am ? ' Sie bleiben bis zum ' + esc(datum(s.loeschung_am)) + ' lesbar.' : '') + '</p>';
    if (s && s.bereit === false) h += '<p class="dpx-meld" style="color:#9E4943">Die Ablage ist auf dem Server gerade nicht eingerichtet. Bitte später noch einmal versuchen.</p>';
    if (darf && !_opt.fenster) h += '<div class="dpdx-drop" id="dpdx-drop" role="button" tabindex="0" aria-label="Unterlagen hochladen"><b>Unterlagen hierher ziehen</b><span>oder klicken und auswählen. Mehrere Dateien, PDF und Bilder. Sie landen im Ordner Eingang' + (_k && _k !== OHNE ? ' von ' + esc(objName(_k)) : '') + ' und die KI schlägt Ordner, Dokumentart und Objekt vor. Verschoben wird erst, wenn du bestätigst.</span>'
      + '<span class="dpdx-schutz">Vor der Auswertung schwärzen wir Namen, Anschriften, Geburtsdaten, IBAN, Telefon und E-Mail.</span></div><input type="file" multiple id="dpdx-input" accept="application/pdf,image/jpeg,image/png,image/webp" style="display:none">';
    h += '<div class="dpx-meld" id="dpdx-meld" aria-live="polite" style="' + (_rot ? 'color:#9E4943' : '') + '">' + esc(_meldung) + '</div>';
    h += vorschlaegeHtml(m);
    h += '<div class="dpdx-filter">' + jahrHtml()
      + '<button type="button" class="dpx-k dpdx-baumknopf" data-dpdx-baum aria-expanded="' + _baumOffen + '">' + (_baumOffen ? 'Ordner zuklappen' : 'Alle Ordner anzeigen') + '</button></div>';
    h += '<div class="dpx-ex' + (_baumOffen ? ' baum-auf' : '') + '"><div class="dpx-baum' + (_baumOffen ? ' offen' : '') + '" id="dpdx-baum">' + baumHtml(m) + '</div><div>'
      + '<div class="dpx-pfad">' + pfadHtml() + '</div>'
      + '<div class="dpx-leiste">'
      + (darf && _k && _p ? '<button type="button" class="dpx-k g" data-dpdx-hoch>Hochladen</button><input type="file" multiple id="dpdx-input2" style="display:none">' : '')
      + (darf && _k ? '<button type="button" class="dpx-k" data-dpdx-neu>＋ Neuer Ordner</button>' : '')
      + (_k && !istFest ? '<button type="button" class="dpx-k" data-dpdx-umb>Umbenennen</button><button type="button" class="dpx-k" data-dpdx-oschieb>Verschieben</button><button type="button" class="dpx-k rot" data-dpdx-oweg>Ordner löschen</button>' : '')
      + (alleHier.length && A() && A().zipLaden ? '<button type="button" class="dpx-k" data-dpdx-zip>Herunterladen (ZIP)</button>' : '')
      + '</div>'
      + '<div class="dpdx-of" id="dpdx-of" style="display:none"></div>'
      + '<div class="dpx-dat" id="dpdx-dat">' + inhaltHtml(m, darf) + '</div>'
      + (s && s.grenze_bytes && A() && A().belegungHtml ? '<div style="margin-top:12px">' + A().belegungHtml(s, { ohneLink: true }) + '</div><div style="font-size:11.5px;color:#7A7266">Verschlüsselt auf unserem Server in Deutschland. Je Datei höchstens ' + mb(s.max_datei_bytes || 20971520) + '.</div>' : '')
      + '</div></div>'
      + '<datalist id="dpdx-ordnerliste">' + (function () { var a = {}; m.forEach(function (n) { n.ordner.forEach(function (o) { a[o.p] = 1; }); }); return Object.keys(a).map(function (o) { return '<option value="' + esc(o) + '">'; }).join(''); })() + '</datalist></div>';
    _host.innerHTML = h;
  }
  function meldung(t, rot) { _meldung = t || ''; _rot = !!rot; var m = el('dpdx-meld'); if (m) { m.textContent = _meldung; m.style.color = rot ? '#9E4943' : ''; } }
  function neu() { return laden().then(zeichnen); }
  function waehle(k, p) {
    _k = k || ''; _p = p || ''; _meldung = '';
    if (_k) _auf[_k] = true;
    if (window.innerWidth <= 700) _baumOffen = false;
    zeichnen();
  }

  /* ── Hochladen (immer in Objekt und Ordner, die gewählt sind) ── */
  function hochladen(files, k, ordner, mitKi) {
    var a = A(); if (!a || !files.length) return;
    var objekt = k && k !== OHNE ? k : null;
    meldung(files.length === 1 ? 'Datei wird abgelegt …' : files.length + ' Dateien werden abgelegt …');
    var vorher = ordner === EINGANG && !objekt && !_eigene.some(function (e) { return !e.objekt && e.pfad === EINGANG; }) ? api('/dateien/ordner', { method: 'POST', body: { pfad: EINGANG } }).catch(function () {}) : Promise.resolve();
    return vorher.then(function () {
      var liste = files.map(function (f) { return { file: f, ordner: ordner, name: f.name, meta: { jahr: new Date().getFullYear() } }; });
      return a.ablegenAlle(liste, { ordner: ordner, quelle: 'upload', objekt: objekt });
    }).then(function (r) {
      var t = (r.ok ? r.ok + (r.ok === 1 ? ' Datei abgelegt' : ' Dateien abgelegt') : '') + (r.doppelt ? (r.ok ? ', ' : '') + r.doppelt + ' schon vorhanden' : '');
      meldung((t || 'Fertig.') + (r.fehler.length ? '. ' + r.fehler.join(' · ') : ''), !!r.fehler.length);
      _k = objekt || OHNE; _p = ordner; _auf[_k] = true;
      var ids = Object.keys(r.ids).map(function (x) { return r.ids[x]; });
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

  /* ── Ordner-Formular (anlegen, umbenennen, verschieben), immer im gewählten Objekt ── */
  function ordnerForm(art) {
    var f = el('dpdx-of'); if (!f) return;
    var name = _p.split('/').pop(), eltern = elternVon(_p);
    if (art === 'neu') f.innerHTML = '<input id="dpdx-of-name" placeholder="Name des Ordners" maxlength="80">' + (_p ? '<label style="font-size:12.5px"><input type="checkbox" id="dpdx-of-unter" checked> in „' + esc(N(name)) + '“</label>' : '') + '<button type="button" class="dpx-k g" data-dpdx-of-ok="neu">Anlegen</button><button type="button" class="dpx-k" data-dpdx-of-ab>Abbrechen</button>';
    else if (art === 'umb') f.innerHTML = '<input id="dpdx-of-name" value="' + esc(name) + '" maxlength="80"><button type="button" class="dpx-k g" data-dpdx-of-ok="umb">Umbenennen</button><button type="button" class="dpx-k" data-dpdx-of-ab>Abbrechen</button>';
    else {
      var n = knotenVon(M(), _k);
      var ziele = [''].concat((n ? n.ordner : []).map(function (o) { return o.p; }).filter(function (o) { return !teilbaum(_p, o) && o !== eltern; }));
      f.innerHTML = '<label style="font-size:12.5px">nach <select id="dpdx-of-ziel">' + ziele.map(function (o) { return '<option value="' + esc(o) + '">' + (o ? esc(N(o)) : 'oberste Ebene') + '</option>'; }).join('') + '</select></label><button type="button" class="dpx-k g" data-dpdx-of-ok="schieb">Verschieben</button><button type="button" class="dpx-k" data-dpdx-of-ab>Abbrechen</button>';
    }
    f.style.display = 'flex';
    var e = f.querySelector('input,select'); if (e) try { e.focus(); } catch (x) {}
  }
  function ordnerUmziehen(k, von, nach) {
    var n = unterhalb(k, von).length;
    var go = function () {
      return api('/dateien/ordner', { method: 'PATCH', body: { von: von, nach: nach, objekt: objBody(k) } }).then(function (r) {
        if (!r || r.error) { meldung((r && r.error) || 'Ging nicht.', true); return; }
        _p = r.pfad; meldung('Ordner jetzt „' + N(r.pfad) + '“' + (r.dateien ? ', ' + anzahlText(r.dateien) + ' mitgenommen.' : '.')); return neu();
      }, function (e) { meldung((e && e.message) || 'Ging nicht.', true); });
    };
    if (!n) return go();
    return A().bestaetigen('Ordner ändern?', 'Im Ordner liegen ' + anzahlText(n) + ' von ' + esc(objName(k)) + '. Sie ziehen mit nach „' + esc(N(nach)) + '“.', [{ wert: true, text: 'Ändern', haupt: true }, { wert: false, text: 'Abbrechen' }])
      .then(function (ja) { if (ja) return go(); });
  }
  function ordnerLoeschen() {
    var k = _k, p = _p, q = '/dateien/ordner?pfad=' + encodeURIComponent(p) + '&objekt=' + encodeURIComponent(objBody(k));
    api(q, { method: 'DELETE' }).then(function (r) {
      if (r && r.geloescht) { meldung('Leerer Ordner entfernt.'); _p = elternVon(p); return neu(); }
      return liste409(k, p, r);
    }, function (e) {
      var d = e && (e.data || e.body || e.response);
      if (d && d.dateien) return liste409(k, p, d);
      var drin = unterhalb(k, p);
      if (drin.length) return liste409(k, p, { dateien: drin.map(function (x) { return { name: x.name, ordner: x.ordner }; }) });
      meldung((e && e.message) || 'Löschen ging nicht.', true);
    });
  }
  function liste409(k, p, r) {
    var l = (r && r.dateien) || [];
    var li = l.slice(0, 12).map(function (d) { return '<li>' + esc(d.name) + ' <span style="opacity:.65">(' + esc(N(d.ordner)) + ')</span></li>'; }).join('') + (l.length > 12 ? '<li>und ' + (l.length - 12) + ' weitere</li>' : '');
    return A().bestaetigen('Ordner mit ' + anzahlText(l.length) + ' löschen?', 'Ordner „' + esc(N(p)) + '“ in ' + esc(objName(k)) + '. Einen Papierkorb gibt es nicht. Diese Dateien werden endgültig gelöscht:<ul style="margin:8px 0 0 18px;padding:0;max-height:200px;overflow:auto">' + li + '</ul>', [{ wert: true, text: 'Ordner und Dateien löschen', rot: true }, { wert: false, text: 'Abbrechen' }])
      .then(function (ja) {
        if (!ja) return;
        return api('/dateien/ordner?pfad=' + encodeURIComponent(p) + '&objekt=' + encodeURIComponent(objBody(k)) + '&mitDateien=1', { method: 'DELETE' }).then(function (x) {
          meldung('Ordner gelöscht' + (x && x.dateien_geloescht ? ', ' + anzahlText(x.dateien_geloescht) : '') + '.');
          _p = elternVon(p); return neu();
        }, function (e) { meldung((e && e.message) || 'Löschen ging nicht.', true); });
      });
  }
  /* objekt: undefined = bleibt, OHNE = ohne Objekt, sonst ID */
  function schieben(id, ordner, objekt) {
    var body = {}; if (ordner != null) body.ordner = ordner; if (objekt !== undefined) body.objekt = objekt === OHNE ? null : objekt;
    return api('/dateien/' + id, { method: 'PATCH', body: body }).then(function (z) {
      if (!z || z.error) { meldung((z && z.error) || 'Verschieben ging nicht.', true); return; }
      meldung('Datei verschoben nach „' + objName((z.object_id || (objekt !== undefined ? objekt : null)) || OHNE) + ' › ' + N(z.ordner || ordner) + '“.'); return neu();
    }, function (e) { meldung((e && e.message) || 'Verschieben ging nicht.', true); });
  }

  /* ── Ereignisse ── */
  function klick(e) {
    var t = e.target; if (!t || !t.closest) return;
    if (t.closest('#dpdx-drop')) { var i0 = el('dpdx-input'); if (i0) i0.click(); return; }
    if (t.closest('[data-dpdx-baum]')) { _baumOffen = !_baumOffen; zeichnen(); return; }
    var lz = t.closest('[data-dpdx-leer]');
    if (lz) { var lk = lz.getAttribute('data-dpdx-leer'); _leerAuf[lk] = lz.getAttribute('aria-expanded') !== 'true'; zeichnen(); return; }
    var w = t.closest('[data-dpdx-k]');
    if (w && !t.closest('[data-dpx-an]')) {
      var k = w.getAttribute('data-dpdx-k'), p = w.getAttribute('data-dpdx-p') || '';
      /* Objektzeile im Baum, die schon gewählt ist: auf- bzw. zuklappen */
      if (w.classList.contains('dpdx-ob') && _k === k && !_p) { _auf[k] = false; _k = ''; zeichnen(); return; }
      waehle(k, p); return;
    }
    if (t.closest('[data-dpdx-hoch]')) { var i2 = el('dpdx-input2'); if (i2) i2.click(); return; }
    if (t.closest('[data-dpdx-neu]')) { ordnerForm('neu'); return; }
    if (t.closest('[data-dpdx-umb]')) { ordnerForm('umb'); return; }
    if (t.closest('[data-dpdx-oschieb]')) { ordnerForm('schieb'); return; }
    if (t.closest('[data-dpdx-of-ab]')) { var f = el('dpdx-of'); if (f) f.style.display = 'none'; return; }
    var ok = t.closest('[data-dpdx-of-ok]');
    if (ok) {
      var art = ok.getAttribute('data-dpdx-of-ok');
      if (art === 'schieb') { var z0 = (el('dpdx-of-ziel') || {}).value || ''; ordnerUmziehen(_k, _p, sauber((z0 ? z0 + '/' : '') + _p.split('/').pop())); return; }
      var name = sauber((el('dpdx-of-name') || {}).value || '').replace(/\//g, ' ');
      if (!name) { meldung('Bitte einen Namen eingeben.', true); return; }
      if (art === 'umb') { ordnerUmziehen(_k, _p, sauber(elternVon(_p) ? elternVon(_p) + '/' + name : name)); return; }
      var pfad = sauber(_p && el('dpdx-of-unter') && el('dpdx-of-unter').checked ? _p + '/' + name : name), k2 = _k;
      api('/dateien/ordner', { method: 'POST', body: { pfad: pfad, objekt: objBody(k2) } }).then(function (r) { _p = (r && r.pfad) || pfad; meldung('Ordner „' + N(_p) + '“ in ' + objName(k2) + ' angelegt.'); return neu(); }, function (x) { meldung((x && x.message) || 'Anlegen ging nicht.', true); });
      return;
    }
    if (t.closest('[data-dpdx-oweg]')) { ordnerLoeschen(); return; }
    if (t.closest('[data-dpdx-zip]')) { A().zipLaden(unterhalb(_k, _p), (_p ? N(_p.split('/').pop()) : objName(_k)), meldung); return; }
    var v = t.closest('[data-dpdx-v]');
    if (v && t.closest('[data-dpdx-weg]')) { api('/dateien/' + v.getAttribute('data-dpdx-v') + '/vorschlag', { method: 'DELETE' }).then(function () { meldung('Vorschlag verworfen. Die Datei bleibt, wo sie ist.'); return neu(); }); return; }
    if (v && t.closest('[data-dpdx-ok]')) {
      var ord = sauber((v.querySelector('[data-f="o"]') || {}).value || ''), ob = (v.querySelector('[data-f="b"]') || {}).value || '', at = (v.querySelector('[data-f="a"]') || {}).value || '';
      if (!ord) { meldung('Bitte einen Ordner angeben.', true); return; }
      api('/dateien/' + v.getAttribute('data-dpdx-v') + '/vorschlag/annehmen', { method: 'POST', body: { ordner: ord, objekt: ob || null, art: at } }).then(function (z) {
        if (!z || z.error) { meldung((z && z.error) || 'Übernehmen ging nicht.', true); return; }
        _k = ob || OHNE; _p = ord; _auf[_k] = true; meldung('Übernommen: ' + objName(_k) + ' › „' + N(ord) + '“.'); return neu();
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
        if (ja) A().loeschenDatei(d.id).then(function (k3) { meldung(k3 ? 'Datei gelöscht.' : 'Löschen ging nicht.', !k3); return neu(); });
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
      /* Ziel: erst Objekt, dann Ordner DIESES Objekts */
      var optOrdner = function (k4) { var n4 = knotenVon(M(), k4 || OHNE); return (n4 ? n4.ordner : []).map(function (o) { return '<option value="' + esc(o.p) + '"' + (o.p === wohin(d) ? ' selected' : '') + '>' + esc(N(o.p)) + '</option>'; }).join(''); };
      form.innerHTML = '<label style="font-size:12.5px">Objekt <select data-f="b">' + objOptionen(d.object_id || '') + '</select></label>'
        + '<label style="font-size:12.5px">Ordner <select data-f="o">' + optOrdner(d.object_id) + '</select></label>'
        + '<button type="button" class="dpx-k g klein">Verschieben</button>';
      form.querySelector('[data-f="b"]').addEventListener('change', function (ev) { form.querySelector('[data-f="o"]').innerHTML = optOrdner(ev.target.value); });
      form.querySelector('button').addEventListener('click', function () {
        var ziel = form.querySelector('[data-f="o"]').value, obw = form.querySelector('[data-f="b"]').value || OHNE;
        schieben(d.id, ziel, obw !== okey(d) ? obw : undefined);
      });
    }
    zr.appendChild(form);
  }
  function aenderung(e) {
    var t = e.target; if (!t) return;
    if (t.id === 'dpdx-jahr') { _jahr = t.value; _meldung = ''; zeichnen(); return; }
    if ((t.id === 'dpdx-input' || t.id === 'dpdx-input2') && t.files && t.files.length) {
      var f = Array.prototype.slice.call(t.files); t.value = '';
      if (t.id === 'dpdx-input') hochladen(f, _k || OHNE, EINGANG, true); else hochladen(f, _k, _p, false);
    }
  }
  function hatDateien(e) { return e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') >= 0; }
  function anbinden(h) {
    if (h.getAttribute('data-dpdx')) return;
    h.setAttribute('data-dpdx', '1');
    h.addEventListener('click', klick);
    h.addEventListener('change', aenderung);
    h.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      if (e.target && e.target.id === 'dpdx-drop') { e.preventDefault(); var i = el('dpdx-input'); if (i) i.click(); return; }
      if (e.target && e.target.classList && e.target.classList.contains('dpdx-oz')) { e.preventDefault(); klick(e); }
    });
    h.addEventListener('dragstart', function (e) { var z = e.target.closest ? e.target.closest('[data-dpx-id]') : null; if (z && e.dataTransfer) { e.dataTransfer.setData('text/dpx-id', z.getAttribute('data-dpx-id')); e.dataTransfer.effectAllowed = 'move'; } });
    h.addEventListener('dragover', function (e) {
      var dz = e.target.closest ? e.target.closest('#dpdx-drop') : null;
      if (dz && hatDateien(e)) { e.preventDefault(); dz.classList.add('an'); return; }
      var b = e.target.closest ? e.target.closest('[data-dpdx-k]') : null;
      if (b && b.getAttribute('data-dpdx-k') && e.dataTransfer && (Array.prototype.indexOf.call(e.dataTransfer.types || [], 'text/dpx-id') >= 0 || hatDateien(e))) { e.preventDefault(); b.classList.add('ziel'); }
    });
    h.addEventListener('dragleave', function (e) {
      var dz = e.target.closest ? e.target.closest('#dpdx-drop') : null; if (dz) dz.classList.remove('an');
      var b = e.target.closest ? e.target.closest('[data-dpdx-k]') : null; if (b) b.classList.remove('ziel');
    });
    h.addEventListener('drop', function (e) {
      if (!e.dataTransfer) return;
      var dz = e.target.closest ? e.target.closest('#dpdx-drop') : null;
      if (dz) { e.preventDefault(); dz.classList.remove('an'); var fl = Array.prototype.slice.call(e.dataTransfer.files || []); if (fl.length) hochladen(fl, _k || OHNE, EINGANG, true); return; }
      var b = e.target.closest ? e.target.closest('[data-dpdx-k]') : null; if (!b || !b.getAttribute('data-dpdx-k')) return;
      e.preventDefault(); b.classList.remove('ziel');
      var k = b.getAttribute('data-dpdx-k'), p = b.getAttribute('data-dpdx-p') || '';
      var id = e.dataTransfer.getData('text/dpx-id');
      if (id) {
        var d = _liste.filter(function (x) { return x.id === id; })[0]; if (!d) return;
        schieben(id, p || wohin(d), k !== okey(d) ? k : undefined); return;
      }
      var f2 = Array.prototype.slice.call(e.dataTransfer.files || []); if (f2.length) hochladen(f2, k, p || EINGANG, !p);
    });
  }

  /** Einstellungen › Dokumente (settings.js) und Fenster „Ablage“ am Objekt (ablage-explorer.js).
      opt.objekt = dieses Objekt vorwählen, opt.fenster = ohne großes Ablagefeld (das Fenster hat „Einlesen“) */
  function einbauen(host, opt) {
    if (!host) host = _host; if (!host) return;
    /* nur EIN Explorer im Dokument: der vorige Platz wird geleert (gleiche IDs) */
    if (_host && _host !== host) { try { _host.innerHTML = ''; } catch (e) {} }
    _host = host; _opt = opt || {};
    if (_opt.objekt) { _k = _opt.objekt; _p = ''; _auf = {}; _auf[_k] = true; }   /* nur das vorgewählte Objekt aufgeklappt */
    css(); anbinden(_host);
    _laden = true; _meldung = _arbeit ? _meldung : ''; zeichnen();
    return laden().then(zeichnen);
  }

  window.DpDokExplorer = { VERSION: 'v6490a', einbauen: einbauen, modell: modell, waehle: function (k, p) { _auf[k] = true; waehle(k, p); } };
})();
