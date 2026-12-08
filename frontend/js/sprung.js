/* sprung.js — v3682 · Absprung von außen an eine Stelle der App (Marcel 18.11.2026:
   „Absprünge reinmachen in die App, dass wir direkt dorthin springen an die Stellen“,
   zuerst für den Fahrplan der Steuerkanzlei).

   Adresse:  https://<App>/?zu=1&obj=<Objekt>&reiter=<Reiter>&feld=<Element-ID>
             https://<App>/?zu=einstellungen&tab=mandanten

   obj     UUID, Objektnummer (2026-003) oder ein Teil der Anschrift/des Namens
           („Bismarck“). Mehrdeutig → das zuletzt geänderte, mit Hinweis.
   reiter  objekt · investition · miete · finanzierung · bewirtschaftung · steuer ·
           pilot · bewertung · deal (oder die Abschnitts-ID s0 … s8, s3-tax)
   feld    ID eines Elements im Reiter. Es wird hingescrollt und kurz markiert.
           Unbekannt → nur der Reiter, mit Hinweis (nie still).
   stufe   1|2|3 setzt vorher den Detailgrad dieses Browsers (v3689).
   zu=einstellungen&tab=<data-tab> öffnet die Einstellungen auf dem Reiter
           (z. B. mandanten = Gesellschaften), mit &feld=<Element-ID> scrollt sie dorthin (v5990).
   zu=hilfe&thema=<id>&abschnitt=<Überschrift>   öffnet das Hilfe-Fenster an der Stelle (v5990).
   zu=atlas&thema=<Ablauf-ID>&station=<Station-ID>   öffnet den Prozess-Atlas an der Station (v6430, hilfe_suchen in Claude).
   zu=partner&tab=<Reiter>   öffnet das Partner-Cockpit an diesem Reiter (v6520, partner_cockpit in Claude).
   zu=datei&datei=<UUID>   eine Datei der Ablage (v6150, Werkzeug ablage_datei_oeffnen): Fenster mit „Ansehen oder herunterladen“
           und „In der Ablage bearbeiten“ (Explorer am Objekt bzw. Einstellungen › Dokumente). Nur eigene Dateien (Server prüft).
   jahr    JJJJ wählt im Jahresabgleich (Pilot-Analyse im Bestand) dieses Jahr, mit &fenster=jahresabschluss öffnet der
           Assistent „JJJJ fertig machen“ (v6210, Links aus dem Jahresabschluss in Claude).
   konto   12 Zeichen SHA-256 der Nutzer-ID (Links aus Claude): passt das angemeldete Konto nicht,
           wird nicht gesprungen, sondern ein Hinweis gezeigt (v5990).

   Ablauf: die Parameter werden beim Laden in sessionStorage gemerkt und aus der
   Adresse genommen (überleben so auch die Anmeldung). Ausgeführt wird nach
   dp:plan-ready, also wenn Konto und Objektliste stehen. Der Sprung lädt
   Objekte nur über loadSaved, die App rechnet wie bei einem Klick. */
(function () {
  'use strict';
  var KEY = 'dp_sprung';
  var REITER = { objekt: 's0', investition: 's1', miete: 's2', finanzierung: 's3', bewirtschaftung: 's4',
    steuer: 's3-tax', steuern: 's3-tax', pilot: 's5', 'pilot-analyse': 's5', bewertung: 's6', deal: 's8', 'deal-aktion': 's8' };

  function hinweis(t) { try { if (typeof window.toast === 'function') window.toast(t); } catch (e) {} }
  function norm(s) {
    s = String(s == null ? '' : s).toLowerCase();
    try { s = s.normalize('NFD').replace(/[̀-ͯ]/g, ''); } catch (e) {}
    return s.replace(/ß/g, 'ss').replace(/str(asse|\.)/g, 'str').replace(/[^a-z0-9]+/g, ' ').trim();
  }

  /* 1 · beim Laden merken und die Adresse aufräumen */
  try {
    var q = new URLSearchParams(location.search);
    if (q.has('zu')) {
      var s = {};
      ['zu', 'obj', 'reiter', 'feld', 'tab', 'stufe', 'fenster', 'mandant', 'thema', 'abschnitt', 'konto', 'datei', 'jahr', 'station'].forEach(function (k) { if (q.has(k)) { s[k] = q.get(k); q.delete(k); } });
      sessionStorage.setItem(KEY, JSON.stringify(s));
      var rest = q.toString();
      history.replaceState(history.state, '', location.pathname + (rest ? '?' + rest : '') + location.hash);
    }
  } catch (e) {}

  function warte(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  async function objektFinden(wert) {
    var resp = await window.Auth.apiCall('/objects?limit=500');
    var l = (resp && (resp.objects || resp.items || resp)) || [];
    if (!Array.isArray(l)) l = [];
    var w = String(wert).trim();
    var genau = l.filter(function (o) { return o.id === w || String(o.seq_no || '') === w; });
    if (genau.length) return { o: genau[0], n: 1 };
    var n = norm(w);
    var treffer = l.filter(function (o) { return norm(o.name || '').indexOf(n) >= 0; });
    treffer.sort(function (a, b) { return String(b.updated_at || '').localeCompare(String(a.updated_at || '')); });
    return { o: treffer[0] || null, n: treffer.length };
  }

  function feldZeigen(id) {
    var el = document.getElementById(id);
    if (!el) { hinweis('Die Stelle „' + id + '“ gibt es hier nicht, du bist im richtigen Reiter.'); return false; }
    if (el.offsetParent === null && getComputedStyle(el).position !== 'fixed') {
      /* gemessen 18.11.: Detailstufe 1 blendet ganze Karten aus (z. B. AfA im Reiter Steuer) - nie still ins Leere */
      var dg = (document.body.className.match(/dp-dg-(\d)/) || [])[1];
      hinweis(dg && +dg < 3 ? 'Die Stelle ist in deiner Detailstufe ausgeblendet. Oben im Reiter Objekt auf „Experte“ stellen, dann ist sie sichtbar.'
        : 'Die Stelle ist in dieser Ansicht gerade ausgeblendet.');
      return false;
    }
    /* eingeklappte Karten auf dem Weg öffnen */
    for (var p = el.parentElement; p; p = p.parentElement) { if (p.tagName === 'DETAILS' && !p.open) p.open = true; }
    try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { el.scrollIntoView(); }
    var alt = el.style.boxShadow, altT = el.style.transition;
    el.style.transition = 'box-shadow .3s';
    el.style.boxShadow = '0 0 0 3px var(--wl-c9a84c, #C9A84C)';
    setTimeout(function () { el.style.boxShadow = alt; el.style.transition = altT; }, 2800);
    return true;
  }

  /* v6150 · Datei der Ablage aus Claude bzw. dem Hub: erst ein Fenster (Klick = Nutzergeste, sonst blockt der Browser das neue Fenster) */
  async function dateiOeffnen(id) {
    var A = window.DpAblage;
    var r = null; try { r = await window.Auth.apiCall('/dateien'); } catch (e) { r = null; }
    var d = r && Array.isArray(r.dateien) ? r.dateien.filter(function (x) { return String(x.id) === id; })[0] : null;
    if (!d) { hinweis('Die Datei liegt nicht (mehr) in deiner Ablage.'); return; }
    if (!A || typeof A.bestaetigen !== 'function') { if (typeof window.showSettings === 'function') window.showSettings('dokumente'); return; }
    var wahl = await A.bestaetigen(d.name || 'Datei', 'Ordner ' + (A.anzeige ? A.anzeige(d.ordner || 'Sonstiges') : (d.ordner || 'Sonstiges')) + (d.objekt_name ? ', Objekt ' + d.objekt_name : ', noch ohne Objekt') + '.',
      [{ wert: 'ansehen', text: 'Ansehen oder herunterladen' }, { wert: 'verwalten', text: 'In der Ablage bearbeiten' }, { wert: false, text: 'Schließen' }]);
    if (wahl === 'ansehen') { try { await A.oeffnen(d.id, d.name); } catch (e) { hinweis('Die Datei ließ sich nicht öffnen.'); } return; }
    if (wahl !== 'verwalten') return;
    if (d.object_id && typeof window.loadSaved === 'function') {
      try { if (typeof window.setMainView === 'function') window.setMainView('single'); await window.loadSaved(d.object_id); await warte(600); } catch (e) {}
      if (window.DpAblageExplorer && window.DpAblageExplorer.oeffnen && window.DpAblageExplorer.oeffnen()) return;
    }
    if (typeof window.showSettings === 'function') window.showSettings('dokumente');
  }

  async function ausfuehren() {
    var s; try { s = JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (e) { s = null; }
    if (!s) return;
    sessionStorage.removeItem(KEY);
    try {
      /* v5990 · Links aus Claude (services/mcp/integrationen.js) tragen &konto=<12 Zeichen SHA-256 der Nutzer-ID>.
         Passt das angemeldete Konto nicht, nicht springen: sonst richtet jemand eine Integration im falschen Konto ein. */
      if (s.konto) {
        var se = window.Auth && Auth.getSession && Auth.getSession();
        var uid = se && se.userId ? String(se.userId) : '';
        var kurz = '';
        try {
          var dig = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(uid));
          kurz = Array.prototype.map.call(new Uint8Array(dig), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('').slice(0, 12);
        } catch (eK) { kurz = ''; }
        if (!uid || kurz !== String(s.konto).toLowerCase()) {
          hinweis('Dieser Link gehört zu einem anderen DealPilot-Konto. Bitte mit dem Konto anmelden, das mit Claude verbunden ist, und den Link erneut öffnen.');
          return;
        }
      }
      /* v5990 · &zu=hilfe&thema=<id>&abschnitt=<Überschrift>: das Hilfe-Fenster an dieser Stelle (Ressourcen aus Claude) */
      if (s.zu === 'datei' && s.datei) { await dateiOeffnen(String(s.datei)); return; }
      /* v6430 · &zu=atlas&thema=<Ablauf-ID>&station=<Station-ID>: der Prozess-Atlas an dieser Station (hilfe_suchen in Claude) */
      if (s.zu === 'atlas') {
        if (window.DealPilotAtlas && typeof DealPilotAtlas.oeffne === 'function') DealPilotAtlas.oeffne(s.thema || null, s.station || null);
        else hinweis('Der Prozess-Atlas ist gerade nicht geladen, lade die Seite bitte neu.');
        return;
      }
      /* v6520 · &zu=partner&tab=<Reiter>: das Partner-Cockpit an diesem Reiter (uebersicht, kunden, einladen, uebergeben, staende,
         aufgaben, meldungen, verwaltung), Links aus partner_cockpit und partner_kunde in Claude. Kunden heißen dort „Kunde n“, die
         echten Namen stehen nur hier in der App. */
      if (s.zu === 'partner') {
        if (window.DpPartnerKunden && typeof DpPartnerKunden.reiterWahl === 'function') DpPartnerKunden.reiterWahl(s.tab || 'uebersicht');
        else hinweis('Das Partner-Cockpit ist gerade nicht geladen, lade die Seite bitte neu.');
        return;
      }
      if (s.zu === 'hilfe') {
        if (window.DealPilotHilfe && typeof DealPilotHilfe.oeffne === 'function') DealPilotHilfe.oeffne(s.thema || 'ablaeufe', s.abschnitt || undefined);
        else if (typeof window.showHelp === 'function') window.showHelp();
        return;
      }
      /* v3689 · &stufe=1|2|3 setzt den Detailgrad dieses Browsers vor dem Sprung (Fahrplan Kanzlei:
         Experte, sonst blendet die App Karten aus). Seit v6550 liegt der Detailgrad (dp_detailgrad_zuletzt) auch am Konto
         (vorgaben-sync.js), ein Sprung mit &stufe= aendert ihn also fuer das Konto, nicht nur fuer diesen Browser. */
      if (/^[123]$/.test(String(s.stufe || '')) && window.DpDetailgrad && typeof DpDetailgrad.setzen === 'function') {
        try { DpDetailgrad.setzen(+s.stufe); } catch (eS) {}
      }
      if (s.zu === 'einstellungen') {
        if (typeof window.showSettings === 'function') window.showSettings(s.tab || undefined);
        /* v3703 · &fenster=jahresabschluss&mandant=<id>: oeffnet den Dialog der Gesellschaft; seit v3810 nur noch die Steuer-Mappe (keine Bilanz) */
        if (s.fenster === 'jahresabschluss' && s.mandant && window.DealPilotMandanten && typeof DealPilotMandanten.openJahresabschluss === 'function') {
          setTimeout(function () { try { DealPilotMandanten.openJahresabschluss(s.mandant); } catch (eJ) {} }, 800);
        }
        /* v5990 · &feld=<Element-ID> in den Einstellungen (z. B. pk-vivi-host, dp-telegram-host): die Karten hängen
           sich nach showSettings selbst ein, deshalb kurz warten und dann hinscrollen */
        if (s.feld) {
          await warte(1200);
          if (feldZeigen(s.feld)) {
            /* v5990a · gemessen 03.12.: die ViVi-Karte ist 2.341 px hoch, mittig gescrollt lag ihr Kopf 617 px über dem Rand */
            await warte(700);
            try { document.getElementById(s.feld).scrollIntoView({ block: 'start' }); } catch (eS) {}
          }
        }
        return;
      }
      if (s.obj) {
        var f = await objektFinden(s.obj);
        if (!f.o) { hinweis('Kein Objekt zu „' + s.obj + '“ gefunden.'); return; }
        if (f.n > 1) hinweis(f.n + ' Objekte passen zu „' + s.obj + '“, geöffnet ist ' + (f.o.name || f.o.seq_no) + '.');
        if (typeof window.setMainView === 'function') { try { window.setMainView('single'); } catch (e) {} }
        await window.loadSaved(f.o.id);
        await warte(600);
      }
      if (s.reiter) {
        var sec = REITER[norm(s.reiter).replace(/ /g, '-')] || s.reiter;
        if (typeof window._dpReiterZu !== 'function' || !window._dpReiterZu(sec)) hinweis('Den Reiter „' + s.reiter + '“ gibt es nicht.');
        await warte(500);
      }
      /* v6210 · &jahr=JJJJ (Links aus dem Jahresabschluss in Claude): im Jahresabgleich dieses Jahr wählen, mit
         &fenster=jahresabschluss den Assistenten „JJJJ fertig machen“ öffnen (nur vergangene Jahre, wie in der App) */
      if (s.obj && /^\d{4}$/.test(String(s.jahr || ''))) {
        var J = +s.jahr;
        try { if (window.DpJahresabgleich && typeof DpJahresabgleich.jahrWaehlen === 'function') DpJahresabgleich.jahrWaehlen(J); } catch (eJ) {}
        if (s.fenster === 'jahresabschluss' && window.DpJahresabschluss && typeof DpJahresabschluss.oeffnen === 'function') {
          await warte(400);
          try { DpJahresabschluss.oeffnen(J); } catch (eA) {}
        }
      }
      if (s.feld) feldZeigen(s.feld);
    } catch (e) { console.warn('[sprung]', e); hinweis('Der Absprung hat nicht geklappt: ' + (e && e.message || e)); }
  }

  var los = false;
  /* v3685a · gemessen 18.11.2026 nach Anmeldung per Link: dp:plan-ready kam, der Sprung lud das
     Objekt, und das Hochfahren der App (Liste, Startansicht) setzte danach wieder zurück -
     _currentObjKey war leer. Jetzt erst springen, wenn die Objektliste gezeichnet ist (höchstens 15 s),
     dann noch einen Moment Ruhe. */
  async function bereit() {
    var t0 = Date.now();
    while (Date.now() - t0 < 15000) {
      if (document.querySelector('.sb-card') && typeof window.loadSaved === 'function') break;
      await warte(300);
    }
    await warte(1500);
  }
  function start() { if (los) return; los = true; bereit().then(ausfuehren); }
  window.addEventListener('dp:plan-ready', start);
  /* Fallback, falls dp:plan-ready vor diesem Skript feuerte: einmal nachsehen, ob Konto und loadSaved stehen */
  window.addEventListener('load', function () {
    setTimeout(function () { if (!los && window.Auth && window.Auth.getSession && window.Auth.getSession() && typeof window.loadSaved === 'function') start(); }, 4000);
  });
  window.DpSprung = { ausfuehren: ausfuehren, objektFinden: objektFinden };
})();
