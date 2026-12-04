'use strict';
/**
 * mandant-branding.js — Whitelabel für Mandanten (Paket 13)
 * Beim Login eines MANDANTEN (reseller_client) wird das Branding seines
 * Resellers geladen und angewandt:
 *   - App-Menü: zentrale Gold-Variablen (--gold*) auf die Akzentfarbe
 *   - PDFs: DealPilotConfig.branding.get() um Firma + Logo erweitern
 * v3301: auch der PARTNER selbst (Owner/Teammitglied, kein Admin) bekommt seine
 * Marke - Backend liefert rolle 'partner'. Beim Partner gilt nur die MARKE
 * (Farben, Logo, Name, PDFs, Tab-Titel); seine Darstellung "fuer mich" bleibt
 * seine, die Vorgabe fuer Mandanten (brand_display) wird bei ihm NICHT angewandt.
 * Normale User und Admins sind nicht betroffen (Backend liefert dann null).
 */
(function () {
  var _b = null;

  // Farb-Helfer (analog config.js v901)
  function _rgb(h) { h = (h || '').replace('#', ''); if (h.length === 3) h = h.split('').map(function (c) { return c + c; }).join(''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
  function _hex(r, g, b) { function c(x) { x = Math.max(0, Math.min(255, Math.round(x))); return ('0' + x.toString(16)).slice(-2); } return '#' + c(r) + c(g) + c(b); }
  function _lighten(h, p) { var a = _rgb(h); return _hex(a[0] + (255 - a[0]) * p / 100, a[1] + (255 - a[1]) * p / 100, a[2] + (255 - a[2]) * p / 100); }
  function _darken(h, p) { var a = _rgb(h); return _hex(a[0] * (1 - p / 100), a[1] * (1 - p / 100), a[2] * (1 - p / 100)); }
  function _ok(h) { return /^#[0-9a-fA-F]{6}$/.test(h || ''); }
  function _esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  // Menü-Schriftzug "DealPilot" für Whitelabel-Mandanten durch Reseller-Name/Logo ersetzen (defensiv)
  function replaceWordmark() {
    if (!_b) return;
    var label = _b.brand_name || '';
    var logo = _b.brand_logo_b64 || '';
    if (!label && !logo) return;
    /* W16-selectors: '.sidebar-logo' gab es nie — die Sidebar-Wortmarke heisst
       '.app-logo-simple-sidebar'. Deshalb blieb dort ewig das DealPilot-Logo
       stehen, obwohl branding.get() das Reseller-Logo korrekt lieferte.
       (Der Sweeper in whitelabel-override.js faengt es zusaetzlich ab — das ist
       die Notbremse, hier ist die Ursache.) */
    var sels = ['.dp-wordmark', '.sb-logo', '.hdr-brand', '.hdr-logo', '.sidebar-logo',
                '.app-logo-simple-sidebar', '.brand-logo', '[class*="wordmark"]'];
    sels.forEach(function (sel) {
      var nodes; try { nodes = document.querySelectorAll(sel); } catch (e) { return; }
      Array.prototype.forEach.call(nodes, function (el) {
        if (el.getAttribute('data-mb-brand')) return;
        var t = (el.textContent || '').replace(/\s/g, '').toLowerCase();
        // nur ersetzen, wenn es wirklich der DealPilot-Schriftzug ist (Text) oder ein Bild-Logo trägt
        if (t.indexOf('dealpilot') === -1 && !el.querySelector('img')) return;
        el.setAttribute('data-mb-brand', '1');
        if (logo) el.innerHTML = '<img src="' + logo + '" alt="' + _esc(label) + '" style="max-height:26px;max-width:150px;vertical-align:middle">';
        else el.textContent = label;
      });
    });
  }

  function applyAccent() {
    if (!_b || !_ok(_b.brand_accent)) return;
    var acc = _b.brand_accent;
    var hi = _ok(_b.brand_accent_hi) ? _b.brand_accent_hi : _lighten(acc, 22);
    var lo = _ok(_b.brand_accent_lo) ? _b.brand_accent_lo : _darken(acc, 16);
    /* W6-override: die zentralen Tokens reichen nicht — 25+ Module haben ihr Gold
       fest verdrahtet (object-actions 54x, dpsh-score-hero 37x, deal-action 29x ...).
       Die Override-Ebene fegt CSSOM + Inline-Styles + SVG-Attribute nach. */
    try {
      if (window.DealPilotWhitelabel && window.DealPilotWhitelabel.apply({
        accent: acc, accentHi: hi, accentLo: lo, obsidian: _b.brand_obsidian,
        /* W11-passname: Name+Logo mitgeben -> der Sweeper ersetzt ALLE zehn
           Wortmarken-Varianten (.fb-bb-logo, .mf-logo, .dpmb-logo, .dpx-logo,
           .rp-logo, .dp-mtb-brand ...), die replaceWordmark() nie erwischt hat. */
        name: _b.brand_name || '', logo: _b.brand_logo_b64 || '',
        /* v3299 · Logo-Kontrast: fertige Varianten je Grund */
        logoDunkel: _b.brand_logo_auf_dunkel || '', logoHell: _b.brand_logo_auf_hell || '',
        logoGroesse: _b.brand_logo_groesse == null ? 100 : _b.brand_logo_groesse,   /* v3630 */
        logoAusrichtung: _b.brand_logo_ausrichtung || 'links'   /* v3630e */
      })) return;   // Override hat die Tokens schon gesetzt
    } catch (e) {}
    var r = document.documentElement.style;
    r.setProperty('--gold', acc);
    r.setProperty('--gold-hi', hi);
    r.setProperty('--gold-lo', lo);
    r.setProperty('--gold-l', _lighten(acc, 28));
    r.setProperty('--gold-2', hi);
    r.setProperty('--gold-3', lo);
    r.setProperty('--gold-bg', _lighten(acc, 82));
  }

  function overrideBranding() {
    try {
      var DPC = window.DealPilotConfig;
      if (!DPC || !DPC.branding || typeof DPC.branding.get !== 'function') return false;
      if (DPC.branding._mandantWrapped) return true;
      DPC.branding._mandantWrapped = true;
      var orig = DPC.branding.get;
      DPC.branding.get = function () {
        var b = orig.apply(this, arguments) || {};
        if (_b) {
          /* W1a-allfields: config.js liefert fuer Free/Starter/Investor HART die Junker-Defaults
             (nur Pro bekommt Custom). Der Mandant ist aber per Reseller-Vertrag Whitelabel,
             nicht per eigenem Plan -> hier ALLE Felder ueberschreiben, sonst steht ein fremder
             Firmenname ueber der Junker-Adresse im PDF-Footer. */
          if (_b.brand_name) { b.company = _b.brand_name; b.product_name = _b.brand_name; }
          if (_b.brand_company) b.company = _b.brand_company;   // Rechtsname schlaegt Markenname
          /* v3299 · PDFs: logo_b64 ist die Variante fuer HELLEN Grund (PDF-Bogen,
             Logo-Plakette) und immer ein PNG - jsPDF druckt kein SVG
             (addImage 'PNG' in try/catch, das Logo fehlte dann still).
             logo_b64_dunkel ist die Variante fuer Obsidian (Deckblatt und
             Kopfbalken des klassischen Investment-PDFs, Layout-Schiene). */
          if (_b.brand_logo_b64) b.logo_b64 = _b.brand_logo_auf_hell || _b.brand_logo_b64;
          if (_b.brand_logo_b64) b.logo_b64_dunkel = _b.brand_logo_auf_dunkel || _b.brand_logo_b64;
          /* v3630b · Logogroesse in den PDFs (pdf-logo.js box/kopf) */
          b.logo_pdf_skala = _b.brand_logo_pdf_groesse == null ? 1 : _b.brand_logo_pdf_groesse / 100;
          if (_b.brand_tagline) b.tagline = _b.brand_tagline;
          if (_b.brand_address) b.address = _b.brand_address;
          if (_b.brand_plz)     b.plz     = _b.brand_plz;
          if (_b.brand_city)    b.city    = _b.brand_city;
          if (_b.brand_phone)   b.phone   = _b.brand_phone;
          if (_b.brand_email)   b.email   = _b.brand_email;
          if (_b.brand_website) b.website = _b.brand_website;
          /* Akzent fuer die PDF-Engine (pdf.js liest window._dpPdfColors) */
          if (_b.brand_accent)    b.accent    = _b.brand_accent;
          if (_b.brand_accent_hi) b.accent_hi = _b.brand_accent_hi;
          if (_b.brand_accent_lo) b.accent_lo = _b.brand_accent_lo;
          /* Junker-Reste entfernen, die der Reseller NICHT gepflegt hat:
             lieber leer als fremde Adresse. name/role sind Personendaten -> raus. */
          if (_b.brand_address || _b.brand_city || _b.brand_phone || _b.brand_email) {
            if (!_b.brand_address) b.address = '';
            if (!_b.brand_plz)     b.plz     = '';
            if (!_b.brand_city)    b.city    = '';
            if (!_b.brand_phone)   b.phone   = '';
            if (!_b.brand_email)   b.email   = '';
            if (!_b.brand_website) b.website = '';
            b.name = ''; b.role = '';
          }
          b.is_custom = true;
        }
        return b;
      };
      return true;
    } catch (e) { return false; }
  }

  /* W1a-pdfaccent: Akzent in die jsPDF-Palette schieben (pdf.js exportiert sie als
     window._dpPdfSetAccent). Ohne das bleibt jedes Mandanten-PDF DealPilot-gold.
     Selbststartend mit Retry: _b wird erst von boot() asynchron gefuellt, und
     pdf.js kann spaeter geladen sein als dieses Modul. */
  function applyPdfAccent() {
    try {
      if (!_b || !_b.brand_accent) return false;
      if (typeof window._dpPdfSetAccent !== 'function') return false;
      window._dpPdfSetAccent(_b.brand_accent, _b.brand_accent_hi, _b.brand_accent_lo);
      /* W12-mandantlight: helles Deckblatt, wenn der Reseller es so will. */
      try { if (typeof window._dpPdfSetLight === 'function') window._dpPdfSetLight(!!_b.brand_pdf_light); } catch (e) {}
      return true;
    } catch (e) { return false; }
  }
  (function _pdfAccentPoll(n) {
    if (applyPdfAccent()) return;              // fertig
    if ((n || 0) > 20) return;                 // ~20s, dann aufgeben (kein Mandant / kein Akzent)
    setTimeout(function () { _pdfAccentPoll((n || 0) + 1); }, 1000);
  })(0);

  /* W20-mandantdisplay: Der Reseller stellt die Darstellung im Panel ein
     ("Meine Mandanten"), sie liegt als resellers.brand_display. Hier wird sie beim
     Mandanten angewandt — ueber DIESELBEN Handler, die auch das Panel benutzt.
     Kein zweiter Rendering-Pfad, keine Doppel-Wahrheit.
     WICHTIG: nur, wenn der Mandant NICHT selbst schon etwas eingestellt hat —
     seine eigene Wahl schlaegt die Vorgabe des Resellers. Sonst wuerde ihm bei
     jedem Login seine Einstellung weggenommen. */
  function applyResellerDisplay() {
    try {
      if (!_b) return;
      /* v3301 · Beim Partner selbst nicht: brand_display ist SEINE Vorgabe fuer
         die Mandanten. Ihm bei jedem Laden die eigene Darstellung damit zu
         ueberschreiben, hiesse, seine "fuer mich"-Wahl wegzunehmen
         (darstellung-reseller.js fotografiert sie beim Moduswechsel). */
      if (_b.rolle === 'partner') return;
      var d = _b.brand_display;
      if (typeof d === 'string') { try { d = JSON.parse(d); } catch (e) { return; } }
      if (!d || typeof d !== 'object' || !Object.keys(d).length) return;
      var MAP = {
        dp_chrome_hell: function (v) { c('_dpDispSkin', v === '1' ? 'hell' : 'obsidian'); },
        dp_hdr_compact: function (v) { c('_dpDispHdr', v === '1' ? 'compact' : 'normal'); },
        dp_hdr_ui: function (v) { c('_dpDispHeader', v); },
        dp_side_ui: function (v) { c('_dpDispSide', v); },
        dp_text_ui: function (v) { c('_dpDispText', v); },
        dp_hero_ui: function (v) { c('_dpDispHero', v); },
        dp_kpi_ui: function (v) { c('_dpDispKpi', v); },
        dp_obj_ui: function (v) { c('_dpDispObj', v); },
        dp_objtext_ui: function (v) { c('_dpDispObjText', v); },
        /* v1123 · Kartentexte gehoeren zur MARKE, nicht zum Komfort — sie
           stehen deshalb in MAP und gelten bei jedem Laden (Stufe keine
           und komfort), nicht nur einmal. */
        dp_herotext_ui: function (v) { c('_dpDispHeroText', v); },
        dp_kpitext_ui: function (v) { c('_dpDispKpiText', v); },
        dp_tabtext_ui: function (v) { c('_dpDispTabText', v); },
        dp_card_ui: function (v) { c('_dpDispCard', v); },
        dp_accent_ui: function (v) { c('_dpDispAccent', v); },
        dp_font_ui: function (v) { c('_dpDispFont', v); },
        dp_zoom_ui: function (v) { c('_dpDispSize', v); }
      };
      function c(fn, v) { try { if (typeof window[fn] === 'function' && v) window[fn](v); } catch (e) {} }

      /* ── v1111 · Marke und Komfort werden verschieden behandelt ─────────
         Bisher galt fuer ALLES: einmal setzen, danach gilt die Wahl des
         Mandanten (dp_wl_display_seen). Das macht die Marke des Partners zu
         einer blossen Voreinstellung — sie war nach der ersten eigenen
         Aenderung weg.

         Ab hier die Trennung aus design/Vorschlaege/partner-flow-darstellung.md,
         Weg A:

           MARKE   Farben, Logo, Schrift  -> gilt IMMER, bei jedem Laden.
                   Der Mandant kann sie nicht mehr aendern, der Abschnitt
                   ist im Panel gesperrt (ui-varianten.js, gateSetzen).
           KOMFORT Vorlage, Karten, Flaeche, Form -> nur beim ERSTEN Mal
                   als Voreinstellung. Danach gehoert die Entscheidung dem
                   Mandanten, denn das ist Bequemlichkeit, keine Marke.

         Genau deshalb bleibt dp_wl_display_seen erhalten — es steuert jetzt
         nur noch den Komfort-Teil. */
      var KOMFORT = {
        ui_theme:   function (v) { uvSetzen('ui_theme', v); },
        ui_cards:   function (v) { uvSetzen('ui_cards', v); },
        ui_surface: function (v) { uvSetzen('ui_surface', v); },
        ui_form:    function (v) { uvSetzen('ui_form', v); }
      };
      function uvSetzen(feld, v) {
        try {
          var s = JSON.parse(localStorage.getItem('dp_user_settings') || '{}') || {};
          s[feld] = (v === '-' || v === undefined || v === null) ? '' : String(v);
          localStorage.setItem('dp_user_settings', JSON.stringify(s));
          if (window.DealPilotUiVarianten && DealPilotUiVarianten.apply) DealPilotUiVarianten.apply();
        } catch (e) {}
      }

      /* ── v1122 · Weg B: drei Freiheitsstufen je Partner ─────────────────
         Bis v1111 galt Weg A fuer alle gleich. Jetzt entscheidet der
         Partner, und der kennt seine Mandanten: ein Steuerberater mit
         Kanzlei-CI waehlt "keine", ein Vertrieb mit vielen Endkunden
         "alles".

           keine    Marke UND Komfort bei JEDEM Laden
           komfort  Marke immer, Komfort einmal   <- Weg A, VOREINSTELLUNG
           alles    Marke nur einmal, danach frei

         Fehlt der Schluessel — jeder Partner, der vor v1122 gespeichert
         hat —, gilt 'komfort'. Damit aendert sich fuer bestehende Konten
         nichts, bis der Partner die Stufe bewusst setzt.

         'alles' benutzt bewusst DENSELBEN Merker dp_wl_display_seen wie
         der Komfort-Teil: "einmal als Voreinstellung" ist genau dieselbe
         Frage, nur auf die Marke angewandt. Ein zweiter Merker waere eine
         zweite Wahrheit ueber denselben Sachverhalt. */
      var frei = String(d.wl_freiheit || 'komfort');
      if (frei !== 'keine' && frei !== 'alles') frei = 'komfort';

      var seen = false;
      try { seen = localStorage.getItem('dp_wl_display_seen') === '1'; } catch (e) {}

      /* Die Marke: bei 'keine' und 'komfort' jedes Mal, bei 'alles' nur
         das erste Mal. */
      if (frei !== 'alles' || !seen) {
        Object.keys(d).forEach(function (k) { if (MAP[k] && d[k]) MAP[k](d[k]); });
      }

      /* Der Komfort: bei 'keine' jedes Mal, sonst nur das erste Mal. */
      if (frei === 'keine' || !seen) {
        Object.keys(d).forEach(function (k) { if (KOMFORT[k]) KOMFORT[k](d[k]); });
      }
      if (!seen) { try { localStorage.setItem('dp_wl_display_seen', '1'); } catch (e) {} }

      /* Damit das Panel dieselbe Stufe sieht, ohne den Branding-Satz
         erneut zu parsen (ui-varianten.js, gateSetzen). */
      try { localStorage.setItem('dp_wl_freiheit', frei); } catch (e) {}
      try { if (window._dpDispRefresh) _dpDispRefresh(); } catch (e) {}
    } catch (e) {}
  }
  (function _dispPoll(n) {
    try {
      if (_b && typeof window._dpDispHeader === 'function') { applyResellerDisplay(); return; }
    } catch (e) {}
    if ((n || 0) > 20) return;
    setTimeout(function () { _dispPoll((n || 0) + 1); }, 800);
  })(0);

  /* W25-fouc: laeuft SOFORT beim Script-Laden — vor jedem Netzwerk-Aufruf.
     Der gemerkte Stand vom letzten Mal wird angewandt; der Fetch korrigiert
     danach, falls der Reseller etwas geaendert hat. Beim Logout raeumt boot()
     den Cache weg (kein fremdes Branding fuer den naechsten Nutzer). */
  /* laden-1 · Die Vorab-Sperre aus dem <head> (index.html, data-wl-wartet / data-wl-logo-wartet) erst lösen, wenn die
     Marke steht UND die Layout-Schiene gebaut ist. layout-varianten.js baut .dpl-marke erst bei DOMContentLoaded; der
     MutationObserver der Marke tauscht das Logo dort erst nach 220 ms. Deshalb nach DOMContentLoaded einmal selbst
     nachziehen (resweep), dann im nächsten Frame freigeben. */
  function _wlFertigNachLayout() {
    var los = function () {
      setTimeout(function () {
        try { if (window.DealPilotWhitelabel && DealPilotWhitelabel.resweep) DealPilotWhitelabel.resweep(); } catch (e) {}
        var frei = function () { try { if (typeof window.__dpWlFertig === 'function') window.__dpWlFertig(); } catch (e) {} };
        try { requestAnimationFrame(frei); } catch (e) { frei(); }
      }, 0);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', los); else los();
  }
  (function _fromCache() {
    try {
      if (!localStorage.getItem('ji_token')) { localStorage.removeItem('dp_wl_cache'); return; }
      var raw = localStorage.getItem('dp_wl_cache'); if (!raw) return;
      var c = JSON.parse(raw); if (!c || !c.whitelabel_enabled) return;
      _b = c;
      var go = function () {
        if (!window.DealPilotWhitelabel) return setTimeout(go, 30);
        try {
          window.DealPilotWhitelabel.apply({
            accent: c.brand_accent, accentHi: c.brand_accent_hi, accentLo: c.brand_accent_lo,
            obsidian: c.brand_obsidian, name: c.brand_name, logo: c.brand_logo_b64,
            logoDunkel: c.brand_logo_auf_dunkel || '', logoHell: c.brand_logo_auf_hell || '',   /* v3299 */
            logoGroesse: c.brand_logo_groesse == null ? 100 : c.brand_logo_groesse,   /* v3630 */
            logoAusrichtung: c.brand_logo_ausrichtung || 'links'   /* v3630e */
          });
        } catch (e) {}
        _wlFertigNachLayout();
      };
      go();
    } catch (e) {}
  })();

  /* W37-plan-ready: boot() lief GENAU EINMAL, 700 ms nach dem Seitenladen.
     Beim Login gibt es da noch keinen Token -> return, fuer immer. Erst der
     Reload half. Vierter Fall der W3/W4/W7-Familie: reagiert, bevor die
     Daten da sind, und deutet den Fehlschlag still als "kein Mandant".
     _bootDone verhindert doppelte Fetches, wenn Timer und Ereignis beide
     zuenden. */
  var _bootDone = false;
  async function boot() {
    if (_bootDone) return;
    try { if (!localStorage.getItem('ji_token')) { localStorage.removeItem('dp_wl_cache'); return; } } catch (e) { return; }
    // Wrap früh installieren (liest _b dynamisch)
    if (!overrideBranding()) setTimeout(overrideBranding, 1000);
    var _hatteMerker = false;
    try { _hatteMerker = !!localStorage.getItem('dp_wl_cache'); } catch (e) {}
    try {
      var r = await Auth.apiCall('/reseller-invite/my-branding');
      _b = r && r.branding;
      /* v3630i · gemessen: Marke ausgeschaltet -> das erste Neuladen faerbte noch aus dem
         Merker (siehe unten, laeuft VOR dem Abruf), der Abruf lieferte null und loeschte nur
         den Merker. Die Marke blieb bis zum zweiten Neuladen stehen. Jetzt: Merker gab es,
         Marke gibt es nicht mehr -> einmal neu laden (gegen Schleifen mit Zeitstempel). */
      if (!_b && _hatteMerker) {
        try {
          localStorage.removeItem('dp_wl_cache');
          var _t = +sessionStorage.getItem('dp_wl_neu') || 0;
          if (Date.now() - _t > 20000) { sessionStorage.setItem('dp_wl_neu', String(Date.now())); location.reload(); return; }
        } catch (e) {}
      }
      /* W25-fouc: Branding merken, damit der naechste Login SOFORT faerbt statt
         erst nach dem Fetch. Ohne das sieht der Mandant ~1s DealPilot-Design und
         dann einen Umschlag — das wirkt wie ein Fehler, nicht wie seine Kanzlei. */
      try {
        if (_b) localStorage.setItem('dp_wl_cache', JSON.stringify(_b));
        else localStorage.removeItem('dp_wl_cache');
      } catch (e) {}
    } catch (e) { return; }
    _bootDone = true;   /* W37: erst NACH erfolgreichem Fetch sperren */
    if (!_b) return;
    /* v3299 · Branding vor v3299 gespeichert: die Varianten fehlen. Einmal im
       Browser nachrechnen (logo-kontrast.js), damit PDFs und Leiste sie
       trotzdem haben - gespeichert werden sie erst, wenn der Partner sein
       Portal oeffnet (reseller-portal.js). */
    try {
      if (_b.brand_logo_b64 && !(_b.brand_logo_auf_hell && _b.brand_logo_auf_dunkel) && window.DealPilotLogoKontrast) {
        var _vb = _b;
        await window.DealPilotLogoKontrast.varianten(_vb.brand_logo_b64, _vb.brand_logo_dark_b64 || null).then(function (v) {
          if (!_vb.brand_logo_auf_hell) _vb.brand_logo_auf_hell = v.auf_hell;
          if (!_vb.brand_logo_auf_dunkel) _vb.brand_logo_auf_dunkel = v.auf_dunkel;
        }, function () {});
      }
    } catch (e) {}
    /* W39-pdf-gold: _pdfAccentPoll gibt nach ~20s auf. Wer laenger am
       Login-Bildschirm steht — also jeder — bekam den Akzent NIE in die
       PDF-Palette, und das Bank-PDF blieb DealPilot-gold. Hier ist _b
       nachweislich da, also setzen wir ihn selbst. Fuenfter Fall der
       W3/W4/W7/W37-Familie: ein Timer, den man nie zuverlaessig gewinnt. */
    try { applyPdfAccent(); } catch (e) {}
    overrideBranding();
    applyAccent();
    replaceWordmark();
    // gegen den späten Theme-Boot (config.js setTimeout 1600) + Header-Render erneut anwenden
    setTimeout(function () { applyAccent(); replaceWordmark(); }, 1700);
    setTimeout(function () { applyAccent(); replaceWordmark(); }, 3200);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 700); });
  else setTimeout(boot, 700);

  /* W37-plan-ready: DER eigentliche Fix. Der 700-ms-Timer oben deckt nur den
     Reload ab (Token schon da). Nach einem frischen Login existiert der Token
     erst SPAETER — dafuer gibt es seit W17 den Vertrag, den reseller-portal.js
     (Z.927) laengst nutzt und der hier fehlte. subscription.js feuert ihn,
     sobald der Plan wirklich bekannt ist. Kein neuer Timer, keine Retry-
     Schleife — die gewinnt man nie zuverlaessig. */
  window.addEventListener('dp:plan-ready', function () { boot(); });
  /* War der Plan schon da, bevor dieses Modul geladen wurde? */
  if (window.DealPilotPlanReady) boot();

  /* v1111: Eine kleine API, damit das Darstellungs-Panel die Marke des
     Partners wiederherstellen kann. Sie wird beim "Zuruecksetzen" eines
     MANDANTEN gerufen — dort heisst Zuruecksetzen nicht
     "DealPilot-Standard", sondern "zurueck auf die Marke meines Partners".
     Bewusst nur diese eine Funktion nach aussen: applyResellerDisplay
     liest _b, das das Modul selbst gefuellt hat. */
  window.DealPilotMandantBranding = window.DealPilotMandantBranding || {};
  window.DealPilotMandantBranding.reapply = function () {
    try { applyResellerDisplay(); } catch (e) {}
    /* v3301 · Partner: Zuruecksetzen setzt den Akzent auf Gold - die Marke
       gleich wieder anlegen (beim Mandanten erledigt das brand_display). */
    try { if (_b && _b.rolle === 'partner') { applyAccent(); replaceWordmark(); } } catch (e) {}
  };
  /* v3630b · nach "Speichern" im Partner-Cockpit: die neuen Werte sofort in den
     Markensatz, damit das naechste PDF sie schon nimmt (Logogroesse, Deckblatt,
     Logo-Varianten) und nicht erst nach dem Neuladen. Nur fuer den Partner selbst. */
  window.DealPilotMandantBranding.merke = function (f) {
    try {
      if (!_b || _b.rolle !== 'partner' || !f) return false;
      Object.keys(f).forEach(function (k) { if (f[k] !== undefined) _b[k] = f[k]; });
      if (typeof window._dpPdfSetLight === 'function' && f.brand_pdf_light !== undefined) window._dpPdfSetLight(!!f.brand_pdf_light);
      return true;
    } catch (e) { return false; }
  };
  /* v3301 · 'mandant' | 'partner' | null - fuer das Partner-Portal */
  window.DealPilotMandantBranding.rolle = function () { return (_b && _b.rolle) || null; };
})();
