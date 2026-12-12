'use strict';
/* ══ v3024 · DIE BEWERTUNGS-VORGABEN GEHÖREN ANS KONTO, NICHT AN DEN BROWSER ══

   Marcel am 28.10.2026 zum Demo-Konto: „das sollten wir alles so setzen,
   dass es passt und beide Konten Prod wie Staging gleich sind. Es muss
   halt zum Storytelling passen."

   GEMESSEN am 28.10.2026: das Demo-Konto rechnet auf Staging mit der
   Vorlage „Lage-Fokus" (dp_dealscore2_preset = lage, DS-Gewichte
   20/22/14/14/30) - alle 17 gespeicherten Demo-Scores sind damit
   bitgleich nachgerechnet. Derselbe Browser hatte auf Prod „custom" mit
   30/25/15/15/15. Wer dort ein Demo-Objekt öffnet, sieht die
   Westerfeldstr. 140 mit 85 „Sehr gut" statt 77 „Gut" - und speichert
   die 85 beim nächsten Speichern in die Datenbank.

   Ursache: Vorlage, Gewichte, Anlegerprofil-Set und Investmentprofil
   liegen nur im localStorage. localStorage gehört dem BROWSER, nicht dem
   Nutzer: zwei Konten im selben Browser teilen sich die Vorgaben, ein
   Konto auf zwei Rechnern hat zwei verschiedene.

   WAS DIESES MODUL TUT (user_settings `browser_vorgaben`):
     · Laden: der Server gewinnt, aber nie gegen leer (userSettings.js).
       Weicht der Server vom Browser ab, werden die Schlüssel gesetzt und
       die Seite EINMAL je Sitzung und Konto neu geladen - die Scores sind
       zu diesem Zeitpunkt schon mit den alten Gewichten gerechnet.
     · Leerer Server: der Browserstand wird hochgeschrieben - aber nur,
       wenn er diesem Konto gehört (dp_vorgaben_nutzer). Gehört er einem
       anderen Konto, wird er beiseitegelegt (dp_vorgaben_ablage_<id>) und
       dieses Konto startet mit den Vorgaben der App (Standard).
     · Schreiben: jede Änderung an einem der Schlüssel geht (gebündelt)
       an den Server. Abgefangen an Storage.prototype.setItem/removeItem,
       damit keine der Stellen, die die Vorgaben setzen (dealscore.js,
       dealscore2.js, standardwerte-karten.js, investment-profile.js,
       onboarding.js), einzeln verdrahtet werden muss.

   Ohne Anmeldung, ohne API oder bei Fehlern passiert nichts - der Browser
   rechnet dann wie bisher mit seinem eigenen Stand. */
(function () {
  if (window.DpVorgabenSync) return;

  var SCHLUESSEL = 'browser_vorgaben';
  var KEYS = [
    'dp_dealscore2_preset',   /* Bewertungsprofil (dealscore2.js) */
    'dp_dealscore2_config',   /* eigene DS2-Gewichte bei „custom" */
    'dp_dealscore_weights',   /* DealPilot-Score-Gewichte (dealscore.js) */
    'dp_dealscore_eigen',     /* v2191 · eigene DS-Regler aktiv */
    'dp_std_set',             /* Anlegerprofil-Set (standardwerte-karten.js) */
    'dp_investment_profile',  /* Investmentprofil inkl. Co-Pilot-Strategie */
    'dp_score_ansicht',       /* v3076 · Bewertung als ein Score oder zwei (nur Anzeige) */
    'dp_wert_anker',          /* v4300 · Objektwert aus dem Marktbericht: massgebend | mpi_mit | mpi_ohne (calc.js) */
    'dp_miete_neu_faktor',    /* v3845 · Neuvermietung ohne Mietpreisbremse 110/115/120 % (miete-regel.js) */
    'dp_qc_mpi_auto',        /* start-wahl-2 · Marktpreisindikation im Quick-Check vorausgewählt (fehlt = an, '0' = aus) */
    'dp_akquise_mpi_auto',    /* v6130 · Marktpreisindikation bei Akquise-Exposés automatisch abrufen (fehlt = aus, '1' = an), liest mcp/akquise.js am Server */
    'dp_detailgrad_zuletzt'   /* v6550 · Detailgrad Einsteiger 1, Fortgeschritten 2, Experte 3 (detailgrad.js), setzt auch der Connector (mcp/einrichtung.js) */
  ];
  /* ══ v6550 · NACHZUG: Schluessel, die erst spaeter ans Konto kamen ══════
     Marcel 07.12.2026: „die einrichtung soll über den mcp gehen … und auch welche stufe man abruft. Ob man Einsteiger,
     fortgeschritten oder Experte ist.“ Bis v6540 lag der Detailgrad NUR im Browser. Ein Konto, das schon Vorgaben am Server
     hat, kennt ihn dort noch nicht. Ohne Nachzug gewaenne der Server mit „fehlt“, setzen() loeschte den Browserwert, und ein
     Experte stuende nach dem Neuladen als Einsteiger da. Deshalb: fehlt ein Nachzug-Schluessel am Server, bleibt der Wert des
     Browsers und geht hoch. Nie ueberschrieben, nur ergaenzt. */
  var NACHZUG = ['dp_detailgrad_zuletzt'];
  var LS_NUTZER = 'dp_vorgaben_nutzer';
  var SS_NEU = 'dp_vorgaben_neu_';

  var _set = Storage.prototype.setItem, _rem = Storage.prototype.removeItem;
  var uid = null, bereit = false, timer = null, zuletzt = null, aktiv = false;

  function ls() { try { return window.localStorage; } catch (e) { return null; } }
  function stand() {
    var s = ls(), o = {};
    if (!s) return o;
    KEYS.forEach(function (k) { var v = s.getItem(k); if (v != null) o[k] = v; });
    return o;
  }
  function gleich(a, b) {
    return KEYS.every(function (k) { return (a[k] == null ? null : String(a[k])) === (b[k] == null ? null : String(b[k])); });
  }
  function setzen(o) {
    var s = ls(); if (!s) return;
    KEYS.forEach(function (k) {
      if (o[k] == null) _rem.call(s, k); else _set.call(s, k, String(o[k]));
    });
  }
  function hoch(o) {
    if (!uid) return;
    var wert = { keys: o, nutzer: uid, stand: new Date().toISOString() };
    zuletzt = o;
    try { Auth.apiCall('/user-settings/' + SCHLUESSEL, { method: 'PUT', body: { wert: wert } }).catch(function () {}); } catch (e) {}
  }
  function vorgemerkt() {
    if (!bereit) return;
    clearTimeout(timer);
    timer = setTimeout(function () {
      var o = stand();
      if (zuletzt && gleich(o, zuletzt)) return;
      hoch(o);
    }, 1200);
  }

  /* Abfangen: nur localStorage, nur die Schlüssel oben, erst nach dem Laden. */
  Storage.prototype.setItem = function (k, v) {
    _set.call(this, k, v);
    try { if (bereit && this === ls() && KEYS.indexOf(String(k)) >= 0) vorgemerkt(); } catch (e) {}
  };
  Storage.prototype.removeItem = function (k) {
    _rem.call(this, k);
    try { if (bereit && this === ls() && KEYS.indexOf(String(k)) >= 0) vorgemerkt(); } catch (e) {}
  };

  /* ══ v3292 · VOM HUB ANGELEGT: ZUSAMMENFUEHREN STATT ERSETZEN ══════════
     Der Makler-Hub (PUT /api/v1/flow/profil, services/flowProfil.js) kann browser_vorgaben fuer ein
     Konto anlegen, das noch keine hat - dann steht dort NUR das Investmentprofil mit dem Flow-Block,
     markiert mit `flow_angelegt: { felder }`. Der Zweig „Server gewinnt" unten haette mit
     setzen(server) jeden lokalen Schluessel entfernt, der auf dem Server fehlt (Bewertungsvorlage,
     DS-Gewichte, Anlegerprofil-Set), und das lokale Investmentprofil ersetzt.
     Deshalb hier: die lokalen Vorgaben bleiben, vom Server kommen nur der Flow-Block und die Felder,
     die der Hub gesetzt hat (felder). Danach wird der vollstaendige Satz hochgeschrieben - die Marke
     faellt damit weg, und ab da gilt wieder „Server gewinnt". */
  function _jp(t) { try { var o = JSON.parse(t); return (o && typeof o === 'object') ? o : null; } catch (e) { return null; } }
  function zusammenfuehren(wert, lokal) {
    var keys = (wert && wert.keys) || {};
    var felder = (wert && wert.flow_angelegt && Array.isArray(wert.flow_angelegt.felder)) ? wert.flow_angelegt.felder : [];
    var o = {};
    /* v6550 · was der Connector gesetzt hat (mcp_gesetzt, z. B. Anlegerprofil oder Detailgrad aus Claude), gewinnt auch hier */
    var mcp = (wert && wert.mcp_gesetzt && typeof wert.mcp_gesetzt === 'object') ? wert.mcp_gesetzt : {};
    KEYS.forEach(function (k) {
      if (keys[k] != null && mcp[k] && String(mcp[k].wert) === String(keys[k])) o[k] = keys[k];
      else if (lokal && lokal[k] != null) o[k] = lokal[k];
      else if (keys[k] != null) o[k] = keys[k];
    });
    var sIp = _jp(keys.dp_investment_profile) || {};
    var lIp = lokal && lokal.dp_investment_profile != null ? _jp(lokal.dp_investment_profile) : null;
    if (lIp) {
      felder.forEach(function (f) { if (f in sIp) lIp[f] = sIp[f]; else delete lIp[f]; });
      if (sIp.flow) lIp.flow = sIp.flow;
      o.dp_investment_profile = JSON.stringify(lIp);
    }
    return o;
  }
  /* Der eigene Browserstand dieses Kontos: lokal, wenn er ihm gehoert, sonst seine Ablage (wie bei leerem Server). */
  function eigenerStand(s, lokal, besitzer) {
    if (!besitzer || besitzer === uid) return lokal;
    try { _set.call(s, 'dp_vorgaben_ablage_' + besitzer, JSON.stringify(lokal)); } catch (e) {}
    var ablage = s.getItem('dp_vorgaben_ablage_' + uid);
    if (ablage == null) { ablage = s.getItem('dp_vorgaben_ablage_ohne'); if (ablage != null) _rem.call(s, 'dp_vorgaben_ablage_ohne'); }
    return _jp(ablage || '{}') || {};
  }

  /* v6550 · Detailgrad sofort anwenden, wenn kein Neuladen mehr kommt (einmal je Sitzung schon geschehen) */
  function detailgradAnwenden(alt, neu) {
    var a = parseInt(alt, 10) || null, n = parseInt(neu, 10) || null;
    if (!n || a === n) return;
    try {
      if (window.DpDetailgrad && typeof DpDetailgrad.anwenden === 'function') DpDetailgrad.anwenden();
      window.dispatchEvent(new CustomEvent('dp:detailgrad', { detail: { stufe: n, alt: a || 1 } }));
    } catch (e) {}
  }
  function neuLaden() {
    try {
      var ss = window.sessionStorage;
      if (ss.getItem(SS_NEU + uid)) return false;   /* einmal je Sitzung und Konto - nie eine Schleife */
      ss.setItem(SS_NEU + uid, '1');
    } catch (e) { return false; }
    try { location.reload(); } catch (e) {}
    return true;
  }

  function start() {
    try {
      if (!window.Auth || !Auth.isApiMode || !Auth.isApiMode()) return;
      var sess = Auth.getSession && Auth.getSession();
      if (!sess || !sess.userId) return;
      if (aktiv && String(sess.userId) === uid) return;   /* Kontowechsel ohne Neuladen: neu beginnen */
      uid = String(sess.userId);
    } catch (e) { return; }
    aktiv = true; bereit = false; zuletzt = null;
    var s = ls(); if (!s) return;
    Auth.apiCall('/user-settings/' + SCHLUESSEL).then(function (r) {
      var lokal = stand();
      var besitzer = s.getItem(LS_NUTZER);
      var server = (r && r.wert && typeof r.wert === 'object' && r.wert.keys && typeof r.wert.keys === 'object') ? r.wert.keys : null;
      if (server && r.wert.flow_angelegt) {   /* v3292 · vom Hub angelegt: zusammenfuehren */
        var eigen0 = eigenerStand(s, lokal, besitzer);
        var zus = zusammenfuehren(r.wert, eigen0);
        _set.call(s, LS_NUTZER, uid);
        bereit = true;
        hoch(zus);
        if (!gleich(zus, lokal)) { setzen(zus); if (!neuLaden()) detailgradAnwenden(lokal.dp_detailgrad_zuletzt, zus.dp_detailgrad_zuletzt); }
        return;
      }
      if (server) {
        /* v6550 · Nachzug: fehlt der Schluessel am Server, bleibt der Browserwert und geht hoch */
        var nach = {};
        NACHZUG.forEach(function (k) { if (server[k] == null && lokal[k] != null) nach[k] = lokal[k]; });
        var mitNach = Object.keys(nach).length > 0;
        if (mitNach) { var srv = {}; Object.keys(server).forEach(function (k) { srv[k] = server[k]; }); Object.keys(nach).forEach(function (k) { srv[k] = nach[k]; }); server = srv; }
        /* Der bisherige Browserstand wird beiseitegelegt, bevor der Server ihn ersetzt -
           ohne bekannten Besitzer (erster Lauf nach v3024) unter „ohne": er gehört dann
           dem ersten Konto mit leerem Server, das hier angemeldet wird. */
        if (besitzer !== uid && Object.keys(lokal).length && !gleich(server, lokal)) {
          try { _set.call(s, 'dp_vorgaben_ablage_' + (besitzer || 'ohne'), JSON.stringify(lokal)); } catch (e) {}
        }
        _set.call(s, LS_NUTZER, uid);
        zuletzt = server;
        bereit = true;
        if (mitNach) hoch(server);   /* v6550 · den Browserwert ans Konto, die uebrigen Schluessel wie am Server */
        if (!gleich(server, lokal)) { setzen(server); if (!neuLaden()) detailgradAnwenden(lokal.dp_detailgrad_zuletzt, server.dp_detailgrad_zuletzt); }
        return;
      }
      /* Server leer */
      if (!besitzer || besitzer === uid) {
        _set.call(s, LS_NUTZER, uid);
        bereit = true;
        hoch(lokal);
        return;
      }
      /* Der Browserstand gehört einem anderen Konto: beiseitelegen, eigene Ablage zurückholen oder Standard. */
      try { _set.call(s, 'dp_vorgaben_ablage_' + besitzer, JSON.stringify(lokal)); } catch (e) {}
      var eigen = {}, ablage = s.getItem('dp_vorgaben_ablage_' + uid);
      if (ablage == null) { ablage = s.getItem('dp_vorgaben_ablage_ohne'); if (ablage != null) _rem.call(s, 'dp_vorgaben_ablage_ohne'); }
      try { eigen = JSON.parse(ablage || '{}') || {}; } catch (e) { eigen = {}; }
      _set.call(s, LS_NUTZER, uid);
      bereit = true;
      if (!gleich(eigen, lokal)) { setzen(eigen); hoch(eigen); neuLaden(); }
      else hoch(eigen);
    }).catch(function () { /* kein Server - der Browser rechnet wie bisher */ });
  }

  /* ══ v7610 · NACHZIEHEN OHNE NEULADEN ═══════════════════════════════════════
     Marcel 12.12.2026, Ersteinrichtung ueber Claude oder ChatGPT: der Assistent speichert am Konto (services/mcp/einrichtung.js
     einrichtung_speichern), der Kunde kommt in das offene Einrichtungsfenster zurueck. start() laeuft je Konto nur einmal, bis
     hier sagte der Connector deshalb „DealPilot einmal neu laden“. nachziehen() holt den Blob neu und wendet ihn an wie start()
     im Zweig „Server gewinnt“: was der Connector gesetzt hat (mcp_gesetzt), gewinnt, ein vom Hub angelegter Blob wird
     zusammengefuehrt. Nie ein Neuladen, nie eine Schleife. Gibt { geaendert, wert } zurueck, wert = der Blob vom Server
     (onboarding.js liest daraus mcp_gesetzt und stand). Ohne Konto oder vor start() ruft es start() und liefert null. */
  function nachziehen() {
    var s = ls();
    if (!s || !window.Auth || typeof Auth.apiCall !== 'function') return Promise.resolve({ geaendert: false, wert: null });
    var sess = null;
    try { sess = Auth.getSession && Auth.getSession(); } catch (e) { sess = null; }
    if (!sess || !sess.userId) return Promise.resolve({ geaendert: false, wert: null });
    if (!aktiv || String(sess.userId) !== uid) { try { start(); } catch (e) {} }
    var fuer = String(sess.userId);
    return Auth.apiCall('/user-settings/' + SCHLUESSEL).then(function (r) {
      var wert = (r && r.wert && typeof r.wert === 'object') ? r.wert : null;
      if (uid !== fuer || !wert || !wert.keys || typeof wert.keys !== 'object') return { geaendert: false, wert: wert };
      var lokal = stand();
      var ziel = wert.flow_angelegt ? zusammenfuehren(wert, lokal) : (function () {
        var o = {};
        KEYS.forEach(function (k) { if (wert.keys[k] != null) o[k] = wert.keys[k]; else if (NACHZUG.indexOf(k) >= 0 && lokal[k] != null) o[k] = lokal[k]; });
        return o;
      })();
      clearTimeout(timer);   /* ein noch wartendes Hochladen des alten Browserstands darf den Server nicht zurueckdrehen */
      zuletzt = ziel;
      bereit = true;
      _set.call(s, LS_NUTZER, uid);
      if (gleich(ziel, lokal)) return { geaendert: false, wert: wert };
      setzen(ziel);
      detailgradAnwenden(lokal.dp_detailgrad_zuletzt, ziel.dp_detailgrad_zuletzt);
      try { window.dispatchEvent(new CustomEvent('dp:vorgaben-nachgezogen', { detail: { quelle: 'konto' } })); } catch (e) {}
      return { geaendert: true, wert: wert };
    }, function () { return { geaendert: false, wert: null }; });
  }

  window.DpVorgabenSync = { start: start, nachziehen: nachziehen /* v7610 */, KEYS: KEYS, NACHZUG: NACHZUG /* v6550 */, stand: stand, zusammenfuehren: zusammenfuehren /* v3292 */ };
  try { start(); } catch (e) {}
  /* Nach einer Anmeldung ohne Neuladen (Login-Fenster) kommt der Plan nach. */
  window.addEventListener('dp:plan-ready', function () { try { start(); } catch (e) {} });
})();
