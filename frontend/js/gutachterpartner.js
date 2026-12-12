/* ════════════════════════════════════════════════════════════════════
   v3580/v3590 · RESTNUTZUNGSDAUER BEI GUTACHTEN.ORG, BEAUFTRAGT UEBER JUNKER IMMOBILIEN
   v3590 (Marcel 16.11.2026): Anfragender beim Partner ist Junker Solution (Backend, GUTACHTEN_AUFTRAGGEBER_*);
   der Kunde gibt seine Rechnungsangaben nur mit Zustimmung; Bestellreiter mit Preis aus der Preisliste
   (services/gutachtenAuftrag.js, junker-immobilien.io/preise.html, Stand 16.11.2026), Rabattcode, Zubuchungen.
   (v3540 Bau, v3570 App-Fenster/Deutsch/Vorbelegung/Ergebnis sofort, v3580 Reiter wie der RND-Rechner)
   ════════════════════════════════════════════════════════════════════
   Reiter Steuer › AfA-Satz „Eigenen Satz / Restnutzungsdauer eingeben …“ ›
   Box mit den RND-Knoepfen (js/afa-eigen.js). Dort zwei Wege:
     „Ersteinschätzung (gutachten.org)“   kostenlos, Ergebnis sofort (Direct-API, Backend)
     „Gutachten beauftragen (gutachten.org)“  Entwurf, Unterlagen, gesondert abgerechnet, nur nach Bestaetigung
   v3580, Marcels Entscheidungen 16.11.2026:
     - Der Partner wird genannt, als Marke „gutachten.org“ (nicht der Firmenname im Code). Logo:
       img/partner/gutachten-org.svg = offizielles Logo von https://www.gutachten.org/brand/logo/gutachten-org-ink.svg
       (abgerufen 16.11.2026, unveraendert).
     - Jedes angemeldete Konto darf anfragen (Backend /status).
     - Unsere AfA = 100 ÷ RND ist die Hauptzahl; die AfA des Partners steht klein daneben.
     - Statt einer langen Seite Reiter — DIESELBEN Bausteine wie der RND-Rechner (rnd-wizard.js, v3258
       „Stil des Makler Hub“): .rnd-wiz-overlay.rnd-hub, .rnd-wiz-modal, .rnd-wiz-header, Schrittleiste
       .rnd-wiz-steps/.rnd-hub-schritt mit .rnd-hub-nr/.rnd-hub-kurz, Balken, .rnd-hub-karte, .rnd-wiz-field,
       .rnd-hub-chip, Fuss .rnd-wiz-footer.rnd-hub-nav mit Zurueck / Zaehler / Weiter. Offene Pflichtangaben je Reiter.
   ════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var A = function () { return window.DpGutachterAbbildung; };
  var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  var MARKE = 'gutachten.org';
  /* gp-logo-3 · Marcel 11.12.2026: „im modal oben … das aus der datei nehmen“: das Fachpartner-Banner aus der Vorlage von
     gutachten.org (Grau-Grün, wie der Knopf H) statt des Website-Logos. */
  var LOGO = 'img/partner/gutachten-org-fachpartner.svg?v=gp-logo-3';
  var _status = null, _statusLaeuft = null;
  var st = null;   /* Zustand des offenen Fensters */

  function el(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function N(t) { return esc(A().neutral(t)); }
  function api(pfad, opt) { return window.Auth.apiCall('/gutachterpartner' + pfad, Object.assign({ timeout: 60000 }, opt || {})); }
  function hatToken() { try { return !!(window.Auth && window.Auth.apiCall && localStorage.getItem('ji_token')); } catch (e) { return false; } }

  function status() {
    if (_status) return Promise.resolve(_status);
    if (_statusLaeuft) return _statusLaeuft;
    if (!hatToken()) return Promise.resolve({ freigeschaltet: false });
    _statusLaeuft = api('/status').then(function (s) { _status = s || { freigeschaltet: false }; return _status; })
      .catch(function () { return { freigeschaltet: false }; }).then(function (s) { _statusLaeuft = null; return s; });
    return _statusLaeuft;
  }

  /* gp-logo-2 · Stil des Partnerknopfs (Variante H), Statusfarben bleiben unberührt */
  var ZEICHEN = 'img/partner/gutachten-org-zeichen.svg?v=gp-logo-2';
  function knopfStil() {
    if (el('gp-knopf-stil')) return;
    var st = document.createElement('style'); st.id = 'gp-knopf-stil';
    st.textContent = ':is(#afa-eigen-box,#bmf-boden-gp,#bmf-boden-gp-kpa) button.gp-knopf{display:inline-flex!important;align-items:stretch!important;padding:0!important;border:0!important;border-radius:6px!important;overflow:hidden;cursor:pointer;background:#fff!important;box-shadow:inset 0 0 0 1px #cfd6d4!important;text-align:left;font-family:Inter,sans-serif;min-height:0!important;transition:transform .12s,box-shadow .12s}'
      + ':is(#afa-eigen-box,#bmf-boden-gp,#bmf-boden-gp-kpa) button.gp-knopf:hover:not(:disabled){transform:translateY(-1px);box-shadow:inset 0 0 0 1px #9fb0ad,0 3px 10px rgba(0,0,0,.12)!important}'
      + ':is(#afa-eigen-box,#bmf-boden-gp,#bmf-boden-gp-kpa) button.gp-knopf:disabled{opacity:.55;cursor:not-allowed}'
      + ':is(#afa-eigen-box,#bmf-boden-gp,#bmf-boden-gp-kpa) .gp-zeichen{width:38px;height:38px;flex:0 0 auto;display:block}:is(#afa-eigen-box,#bmf-boden-gp,#bmf-boden-gp-kpa) .gp-zeichen img{width:38px;height:38px;display:block}'
      + ':is(#afa-eigen-box,#bmf-boden-gp,#bmf-boden-gp-kpa) .gp-txt{display:flex;flex-direction:column;justify-content:center;padding:0 13px 0 10px;line-height:1.15;color:#40524F!important}'
      + ':is(#afa-eigen-box,#bmf-boden-gp,#bmf-boden-gp-kpa) .gp-txt b{font-size:12.5px;font-weight:700;color:#40524F!important}:is(#afa-eigen-box,#bmf-boden-gp,#bmf-boden-gp-kpa) .gp-txt span{font-size:12px;color:#40524F!important}';
    document.head.appendChild(st);
  }

  /* ── Knoepfe in die RND-Box (js/afa-eigen.js) ───────────────────── */
  function einbauen() {
    var reihe = document.querySelector('#afa-eigen-box .afa-rnd-knoepfe');
    if (!reihe) return false;
    return knoepfeIn(reihe, '');
  }
  /* v7530 · Marcel 12.12.2026: dieselben Knoepfe auch im BMF-Modal neben „Restnutzungsdauer berechnen“
     (js/bmf-bodenabschlag.js, Behaelter #bmf-boden-gp). endung haelt die IDs je Ort eindeutig. */
  /* v7540 · gruppe 'kpa': dieselben zwei Knoepfe fuer die Kaufpreisaufteilung (BMF-Fenster, Karte „Gutachten anfragen“),
     Arten kpa-lite (Ersteinschaetzung) und kpa (Gutachten). Ohne gruppe: Restnutzungsdauer wie bisher. */
  var KNOEPFE = { rnd: [['gp-lite', 'Ersteinschätzung anfragen', 'lite'], ['gp-voll', 'Gutachten beauftragen', 'voll']],
    kpa: [['gp-kpa-lite', 'Ersteinschätzung anfragen', 'kpa-lite'], ['gp-kpa', 'Gutachten beauftragen', 'kpa']] };
  function knoepfeIn(reihe, endung, gruppe) {
    if (!reihe) return false;
    endung = endung || '';
    var liste = KNOEPFE[gruppe === 'kpa' ? 'kpa' : 'rnd'], erster = liste[0][0];
    if (el(erster + endung)) return true;
    /* v3600 · Vorschau-Funktion 'gutachten_org' (js/vorschau.js, Liste backend/src/services/vorschau-funktionen.json):
       ohne Freigabe keine Knoepfe - die Routen antworten dann ohnehin 403. */
    if (!window.DpVorschau) return true;
    window.DpVorschau.frei('gutachten_org').then(function (frei) { return frei ? status() : null; }).then(function (s) {
      if (!s || !s.freigeschaltet || el(erster + endung)) return;
      var titel = s.konfiguriert ? '' : 'Die Anbindung an ' + MARKE + ' ist noch nicht eingerichtet.';
      /* gp-logo-2 · Marcel 11.12.2026: „vlt ist auch das eckige logo der button. mit anfrage und beauftragung“, aus der Demo
         „H ist super“. Der ganze Knopf ist das Partnerzeichen: links das Haus-Zeichen (Vorlage von gutachten.org, Grau-Grün),
         rechts „Gutachten.org“ und die Handlung. Eigene Klasse statt .btn (.sec button:not(…) setzt sonst Grund und Rand). */
      knopfStil();
      liste.forEach(function (k) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'btn-clean gp-knopf dpv-frei'; b.id = k[0] + endung; b.setAttribute('data-vorschau', 'gutachten_org');
        b.innerHTML = '<span class="gp-zeichen"><img src="' + ZEICHEN + '" alt=""></span><span class="gp-txt"><b>Gutachten.org</b><span>' + k[1] + '</span></span>';
        b.setAttribute('aria-label', k[1] + ' (' + MARKE + ')'); b.title = k[1] + ' über ' + MARKE;
        if (!s.konfiguriert) { b.disabled = true; b.title = titel; }
        b.onclick = function () { oeffnen(k[2]); };
        reihe.appendChild(b);
      });
    });
    return true;
  }
  /* v7540 · Steht der Weg zum Partner offen? Vorschau frei, Konto freigeschaltet UND Anbindung eingerichtet.
     Das BMF-Fenster faellt sonst auf die bisherige Anfrage an DealPilot zurueck (deal-action.js openExpert). */
  function verfuegbar() {
    if (!window.DpVorschau || !hatToken()) return Promise.resolve(false);
    return window.DpVorschau.frei('gutachten_org').then(function (frei) { return frei ? status() : null; })
      .then(function (s) { return !!(s && s.freigeschaltet && s.konfiguriert); }).catch(function () { return false; });
  }
  function istKpa(art) { return art === 'kpa-lite' || art === 'kpa'; }
  function start() { if (!einbauen()) setTimeout(start, 600); }
  window.addEventListener('dp:object-ready', function () { setTimeout(einbauen, 300); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  /* ── Daten aus dem Objekt und den Einstellungen ─────────────────── */
  function wert(id) { var e = el(id); return e ? String(e.value || '').trim() : ''; }
  var OBJEKT_FELDER = ['objart', 'str', 'hnr', 'plz', 'ort', 'baujahr', 'wfl', 'einheiten', 'nhk_geschosse', 'nhk_dach', 'eq_floor', 'eq_windows', 'eq_roof',
    'eq_heating', 'eq_bath', 'eq_guest_wc', 'bad_anz', 'balkon_flae', 'inv_pv', 'ds2_energie', 'kaufdat', 'eig_struktur'];
  function objektDaten() {
    var o = { mod: {} };
    OBJEKT_FELDER.forEach(function (k) { o[k] = wert(k); });
    ['dach', 'fenster', 'leitungen', 'heizung', 'aussenwand', 'baeder', 'innenausbau', 'grundriss'].forEach(function (k) { var v = wert('mod_' + k); if (v) o.mod[k] = v; });
    if (st && istKpa(st.art)) kpaDatenDazu(o);
    return o;
  }
  /* v7540 · Kaufpreisaufteilung: Kaufpreis, Miete, MEA, Grundstueck, Bodenrichtwert, Stellplaetze aus dem Objekt. Was das BMF-Fenster
     selbst rechnet (Kaufpreis und Nebenkosten aus Schritt Anschaffungskosten, Bodenrichtwert und Grundstueck aus der Arbeitshilfe),
     geht vor (window._dpKpaGutachtenWerte, js/bmf-bodenabschlag.js). Ein RND-Gutachten von gutachten.org zu diesem Objekt
     (versandt oder abgeschlossen) beantwortet die Frage nach einem vorhandenen Gutachten. */
  var KPA_FELDER = ['kp', 'nkm', 'mea', 'gsfl', 'brw', 'garagen', 'stellpl_aussen', 'stellplatz_miete_monat', 'inv_stellplatz'];
  function kpaDatenDazu(o) {
    KPA_FELDER.forEach(function (k) { o[k] = wert(k); });
    var b = null; try { b = typeof window._dpKpaGutachtenWerte === 'function' ? window._dpKpaGutachtenWerte() : null; } catch (e) {}
    if (b) ['kp', 'nk', 'gsfl', 'brw'].forEach(function (k) { if (b[k] != null && isFinite(b[k])) o[k] = String(b[k]); });
    var oid = objektId();
    if ((st.alleAnfragen || []).some(function (a) { return a.art === 'voll' && (!oid || a.objekt_id === oid) && /^(appraisalSent|closed)$/.test(a.status || ''); })) o.rnd_gutachten = 'partner';
    return o;
  }
  function nutzerDaten() {
    var s = {}; try { s = (window.Settings && window.Settings.get) ? window.Settings.get() : {}; } catch (e) {}
    var n = A().nameTeilen(s.user_name || ''), a = A().strasseTeilen(s.pdf_address || '');
    var sess = null; try { sess = window.Auth && Auth.getSession ? Auth.getSession() : null; } catch (e) {}
    var email = s.pdf_email || (sess && sess.email) || '';
    if (!n.nachname && sess && sess.name) n = A().nameTeilen(sess.name);
    return { vorname: n.vorname, nachname: n.nachname, email: email, telefon: s.pdf_phone || '', firma: s.user_company || '',
      str: a.str, hnr: a.hnr, plz: s.pdf_plz || '', ort: s.pdf_city || '' };
  }
  function objektId() { var k = window._currentObjKey; return k && UUID.test(String(k)) ? String(k) : null; }
  var MERK = 'dp_gp_anfragender';
  function merkenLesen() { try { return JSON.parse(localStorage.getItem(MERK) || '{}') || {}; } catch (e) { return {}; } }
  function merkenSchreiben(data) { try { if (data && data.requester) { var r = Object.assign({}, data.requester); delete r.acceptPrivacy; delete r.acceptTerms; localStorage.setItem(MERK, JSON.stringify({ requester: r })); } } catch (e) {} }

  /* ── Reiter: Gruppen der Definition -> Reiter (wie die Schritte des RND-Rechners) ── */
  var REITER = {
    lite: [
      /* v6900 · Revision 2026-12-01.2 fasst Objektart, Baujahr und Adresse in der Gruppe „property“ zusammen (gemessen 08.12.2026);
         ohne sie landete die Objektkarte im Reiter „Modernisierung“, und der Reiter „Objekt“ fiel weg */
      { kurz: 'Objekt', titel: 'Objekt und Adresse', gruppen: ['property', 'propertyType', 'constructionYear', 'propertyAddress'] },
      { kurz: 'Modernisierung', titel: 'Modernisierung und Kernsanierung', gruppen: ['modernizations', 'renovation'] },
      /* v3590: die anfragende Person beim Partner ist Junker Solution (Backend) - keine Felder fuer den Kunden */
      { kurz: 'Absenden', titel: 'Ersteinschätzung anfordern', gruppen: ['requester'], letzter: true }
    ],
    voll: [
      { kurz: 'Objekt', titel: 'Objekt, Stichtag und Objektdaten', gruppen: ['property', 'valuation', 'objectDetails'] },
      { kurz: 'Bauweise', titel: 'Bauweise, Ausstattung und Unterlagen', gruppen: ['construction', 'documents'] },   /* v6900: documents (Unterlagen, Foto) */
      { kurz: 'Modernisierung', titel: 'Modernisierungen', gruppen: ['modernizations'] },
      { kurz: 'Eigentümer', titel: 'Eigentümer', gruppen: ['owner'] },
      /* v3590: Bestellung bei Junker Immobilien (Preis, Kunde, Zustimmungen); die Vereinbarung beim Partner setzt das Backend */
      { kurz: 'Bestellung', titel: 'Bestellung und Preis', gruppen: ['agreement', 'requester'], letzter: true }   /* v6900: requester setzt das Backend */
    ],
    /* v7540 · Kaufpreisaufteilung (Formular purchase-price-allocation, Gruppen gemessen 12.12.2026); agreement und requester setzt das Backend */
    'kpa-lite': [
      { kurz: 'Objekt', titel: 'Objekt, Kaufpreis und Miete', gruppen: ['property', 'propertyDetails'] },
      { kurz: 'Grundstück', titel: 'Grundstück und Stellplätze', gruppen: ['plotDetails', 'additionalLandAreas', 'standardLandValueDeterminationRequested', 'parkingSpaces'] },
      { kurz: 'Modernisierung', titel: 'Modernisierung und Instandsetzung', gruppen: ['modernizations', 'repairAndInvestment'] },
      { kurz: 'Unterlagen', titel: 'Unterlagen und Eigentümer', gruppen: ['documents', 'owner'] },
      { kurz: 'Absenden', titel: 'Ersteinschätzung anfordern', gruppen: ['agreement', 'requester'], letzter: true }
    ],
    kpa: [
      { kurz: 'Objekt', titel: 'Objekt, Kaufpreis und Miete', gruppen: ['property', 'propertyDetails'] },
      { kurz: 'Grundstück', titel: 'Grundstück und Stellplätze', gruppen: ['plotDetails', 'additionalLandAreas', 'standardLandValueDeterminationRequested', 'parkingSpaces'] },
      { kurz: 'Modernisierung', titel: 'Modernisierung und Instandsetzung', gruppen: ['modernizations', 'repairAndInvestment'] },
      { kurz: 'Unterlagen', titel: 'Unterlagen und Eigentümer', gruppen: ['documents', 'owner'] },
      { kurz: 'Bestellung', titel: 'Bestellung', gruppen: ['agreement', 'requester'], letzter: true }
    ]
  };
  /* Gruppen, die keine Zuordnung haben (neue Gruppe des Partners), kommen in den vorletzten Reiter */
  function reiterBauen(art, gruppen) {
    var r = REITER[art].map(function (x) { return Object.assign({}, x, { liste: [] }); });
    gruppen.forEach(function (g) {
      var z = r.filter(function (x) { return x.gruppen.indexOf(g.id) >= 0; })[0] || r[Math.max(0, r.length - 2)];
      z.liste.push(g);
    });
    return r.filter(function (x) { return x.liste.length || x.letzter; });
  }

  /* ── Fenster in den Bausteinen des RND-Rechners ─────────────────── */
  function stilEinmal() {
    if (el('gp-stil')) return;
    var s = document.createElement('style'); s.id = 'gp-stil';
    s.textContent = [
      '#gp-overlay [hidden]{display:none !important}',
      /* v7540 · ueber dem BMF-Fenster (#bmfOverlay z-index 9999, bmf-modal.css): nicht auf die Reihenfolge im DOM verlassen */
      'html:not(#gp-nie) #gp-overlay.rnd-wiz-overlay{z-index:10010}',
      '#gp-overlay .gp-roh{margin:6px 0 0;padding:8px 10px;border-radius:8px;background:var(--hub-sunk,#EFEBE3);font:11.5px/1.45 "JetBrains Mono",monospace;white-space:pre-wrap;word-break:break-word;max-height:240px;overflow:auto}',
      /* v3989 · F24 Gesamt-Flow 22.11.2026: „Objektbeschreibung“ stand doppelt. Das versteckte Feld (Gewerbe, visibleWhen) trug [hidden],
         rnd-styles.css „html:not(#rnd-nie) .rnd-wiz-overlay.rnd-hub .rnd-wiz-field{display:flex !important}“ war spezifischer (1 ID + 3 Klassen schlagen 1 ID + 1 Attribut). */
      'html:not(#gp-nie) #gp-overlay .rnd-wiz-field[hidden]{display:none !important}',
      /* v6980 · Boarding-Rahmen: Markenleiste Obsidian, Gold-Kopf im Runway-Verlauf (wie modal-boarding-skin.js), Gold nur über var(--wl-…) */
      'html:not(#gp-nie) #gp-overlay .rnd-wiz-header.gp-kopf{display:block !important;flex:none;padding:0 !important;background:none !important;border:0 !important}',
      '#gp-overlay .gp-brand{background:#070707;padding:12px 22px;display:flex;align-items:center;gap:12px}',
      '#gp-overlay .gp-marke{font:700 17px "Space Grotesk","Inter",system-ui,sans-serif;color:#fff;letter-spacing:.3px}',
      '#gp-overlay .gp-marke b{color:var(--wl-e8cc7a, #E8CC7A);font-weight:700}',
      '#gp-overlay .gp-tag{margin-left:auto;font:700 10px "JetBrains Mono",monospace;letter-spacing:2px;color:var(--wl-c9a84c, #C9A84C)}',
      '#gp-overlay .gp-logo{display:inline-flex;align-items:center;background:none;border-radius:6px;padding:0;overflow:hidden}',
      '#gp-overlay .gp-logo img{height:34px;width:auto;display:block}',
      'html:not(#gp-nie) #gp-overlay .gp-brand .gp-x{position:relative;background:#17130d !important;border:1.5px solid var(--wl-e8cc7a, #E8CC7A) !important;color:var(--wl-e8cc7a, #E8CC7A) !important;box-shadow:0 2px 8px rgba(0,0,0,.45);cursor:pointer}',
      'html:not(#gp-nie) #gp-overlay .gp-brand .gp-x:hover{background:var(--wl-c9a84c, #C9A84C) !important;color:#1a1508 !important}',
      '#gp-overlay .gp-brand .gp-x::after{content:"";position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:max(100%,44px);height:max(100%,44px)}',
      '#gp-overlay .gp-hero{background:var(--hub-runway, linear-gradient(110deg, var(--wl-e8cc7a, #E8CC7A), var(--wl-c9a84c, #C9A84C) 55%, var(--wl-b8932f, #b8932f)));padding:14px 22px 14px}',
      '#gp-overlay .gp-kick{font:700 11px "JetBrains Mono",monospace;letter-spacing:3px;color:#4a3d10;margin-bottom:5px}',
      'html:not(#gp-nie) #gp-overlay .gp-hero .rnd-wiz-title h2{color:#1a1407 !important;font:700 21px/1.2 "Space Grotesk","Inter",system-ui,sans-serif !important;letter-spacing:0 !important;margin:0 !important}',
      'html:not(#gp-nie) #gp-overlay .gp-hero .rnd-wiz-sub{color:#3a2e08 !important;opacity:1 !important;font-size:13px !important;line-height:1.5;margin:3px 0 0 !important}',
      '@media (max-width:640px){#gp-overlay .gp-brand{padding:10px 14px;gap:10px}#gp-overlay .gp-tag{display:none}#gp-overlay .gp-logo{margin-left:auto}#gp-overlay .gp-hero{padding:12px 14px}#gp-overlay .gp-kick{font-size:10px;letter-spacing:1.5px}html:not(#gp-nie) #gp-overlay .gp-hero .rnd-wiz-title h2{font-size:18px !important}html:not(#gp-nie) #gp-overlay .gp-hero .rnd-wiz-sub{font-size:12px !important}}',
      /* v6980 · Zahlungsart */
      '#gp-overlay .gp-zahl-hinweis{margin:8px 0 0;padding:10px 12px;border-radius:9px;border:1px solid var(--hub-line,#E0DBD3);background:var(--hub-gold-bg,#FBF6E9);font-size:12.5px;line-height:1.5;color:var(--hub-ink,#1A1814)}',
      '#gp-overlay .gp-offen{display:inline-block;min-width:16px;padding:0 5px;margin-left:5px;border-radius:9px;background:#B8625C;color:#fff;font:600 10px/16px Inter,sans-serif;text-align:center}',
      '#gp-overlay .gp-offen.gp-ok{background:#3FA56C}',
      '#gp-overlay .gp-herk{font-size:11px;color:var(--hub-muted,#6B6660);margin-top:3px}',
      '#gp-overlay .rnd-wiz-field.gp-fehlt :is(input,select,textarea){border:1px dashed #B8625C !important}',
      '#gp-overlay .rnd-wiz-field.gp-fehlt .gp-wahl{outline:1px dashed #B8625C;outline-offset:3px;border-radius:8px}',
      '#gp-overlay .gp-fehlt-t{font-size:11px;color:#B8625C;margin-top:3px}',
      '#gp-overlay .gp-fehler{color:#B8625C;font-size:12px}',
      '#gp-overlay .gp-wahl{display:flex;flex-wrap:wrap;gap:6px}',
      '#gp-overlay .gp-erg{position:relative;border:1px solid var(--hub-line,#E0DBD3);border-radius:12px;background:var(--hub-gold-bg,#FBF6E9);padding:14px 16px 14px 19px;overflow:hidden}',
      '#gp-overlay .gp-erg::before{content:"";position:absolute;left:0;top:0;bottom:0;width:3px;background:var(--hub-runway)}',
      '#gp-overlay .gp-zahl{font-family:var(--hub-display);font-size:28px;font-weight:700;color:var(--hub-ink,#1A1814);line-height:1.1}',
      '#gp-overlay .gp-zeile{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;padding:8px 0;border-top:1px solid var(--hub-line-soft,#ECE7DE)}',
      '#gp-overlay .gp-kosten{display:block;padding:11px 13px;border:1px solid var(--hub-line,#E0DBD3);border-radius:10px;background:var(--hub-surface,#fff);font-size:13px;color:var(--hub-ink,#1A1814)}',
      '#gp-overlay .gp-kosten.gp-pflicht{border-color:#B8625C;background:rgba(184,98,92,.05)}',
      '#gp-overlay .gp-person{border:1px dashed var(--hub-line,#E0DBD3);border-radius:9px;padding:6px 10px;margin:6px 0}',
      '#gp-overlay .gp-knopf{border:1px solid var(--hub-line,#E0DBD3);background:var(--hub-surface,#fff);color:var(--hub-ink,#1A1814);border-radius:8px;padding:7px 12px;font:500 12.5px var(--hub-body);cursor:pointer}',
      '#gp-overlay .gp-knopf.gp-primaer{background:var(--hub-runway);border-color:transparent;color:#1a1508;font-weight:600}',
      '#gp-overlay .rnd-wiz-footer .gp-entwurf{margin-left:auto}',
      '#gp-overlay .gp-zahlung-offen{color:#B8625C;font-weight:600}'
    ].join('\n');
    document.head.appendChild(s);
  }

  function fenster(art) {
    schliessen();
    stilEinmal();
    var titel = art === 'lite' ? 'Ersteinschätzung der Restnutzungsdauer' : 'Restnutzungsdauer-Gutachten beauftragen';
    /* v7540 · Kaufpreisaufteilung */
    var kick = { lite: 'RESTNUTZUNGSDAUER · ERSTEINSCHÄTZUNG', 'kpa-lite': 'KAUFPREISAUFTEILUNG · ERSTEINSCHÄTZUNG', kpa: 'KAUFPREISAUFTEILUNG · GUTACHTEN' }[art] || 'RESTNUTZUNGSDAUER · GUTACHTEN';
    if (art === 'kpa-lite') titel = 'Ersteinschätzung zur Kaufpreisaufteilung';
    if (art === 'kpa') titel = 'Gutachten zur Kaufpreisaufteilung beauftragen';
    var o = document.createElement('div'); o.id = 'gp-overlay'; o.className = 'rnd-wiz-overlay rnd-hub';
    o.innerHTML = '<div class="rnd-wiz-modal" role="dialog" aria-modal="true" aria-label="' + esc(titel) + '">'
      /* v6980 · Boarding-Rahmen wie die übrigen DealPilot-Fenster (modal-boarding-skin.js, Berichtsliste v6690), Marcel 08.12.2026 */
      + '<div class="rnd-wiz-header gp-kopf"><div class="gp-brand"><span class="gp-marke">Deal<b>Pilot</b></span><span class="gp-tag">PRE-FLIGHT · BOARDING</span>'
      + '<span class="gp-logo"><img src="' + LOGO + '" alt="' + MARKE + '"></span><button type="button" class="rnd-wiz-close gp-x" id="gp-zu" aria-label="Schließen">&times;</button></div>'
      + '<div class="gp-hero"><div class="gp-kick">' + kick + '</div>'
      + '<div class="rnd-wiz-title"><h2 id="gp-titel">' + esc(titel) + '</h2><p class="rnd-wiz-sub" id="gp-sub">Gutachten durch ' + MARKE + '</p></div></div></div>'
      + '<div class="rnd-wiz-progress rnd-hub-leiste"><div class="rnd-wiz-steps rnd-hub-schritte" id="gp-schritte"></div>'
      + '<div class="rnd-hub-balken"><div class="rnd-wiz-progress-bar" id="gp-balken"></div></div></div>'
      + '<div class="rnd-wiz-body" id="gp-inhalt"><section class="rnd-hub-karte"><p class="gp-herk">Formular wird geladen …</p></section></div>'
      + '<div class="rnd-wiz-footer rnd-hub-nav">'
      + '<button type="button" class="rnd-wiz-btn rnd-wiz-btn-sec rnd-hub-zurueck" id="gp-zurueck">← Zurück</button>'
      + '<div class="rnd-wiz-counter" id="gp-zaehler"></div>'
      + '<button type="button" class="rnd-wiz-btn rnd-wiz-btn-sec gp-entwurf" id="gp-entwurf" hidden>Entwurf speichern</button>'
      + '<button type="button" class="rnd-wiz-btn rnd-wiz-btn-pri rnd-hub-weiter" id="gp-weiter">Weiter →</button>'
      + '</div></div>';
    document.body.appendChild(o);
    /* wie der RND-Rechner: ein Klick daneben schliesst NICHT (v1856), nur × oder Escape */
    o.addEventListener('click', function (e) { if (e.target === o) e.stopPropagation(); });
    el('gp-zu').onclick = schliessen;
    document.addEventListener('keydown', escZu);
    return el('gp-inhalt');
  }
  function escZu(e) { if (e.key === 'Escape' && el('gp-overlay')) schliessen(); }
  function schliessen() { var o = el('gp-overlay'); if (o) o.remove(); document.removeEventListener('keydown', escZu); if (st && st.takt) clearTimeout(st.takt); }

  /* v6980 · awaitingPayment steht nicht im Vertrag 0.2.0, gemessen 08.12.2026 an 26DP04230 (Vorkasse) */
  var STATUS_TEXT = { draft: 'Entwurf', received: 'eingegangen', initialAssessment: 'Ersteinschätzung liegt vor', ordered: 'beauftragt', awaitingPayment: 'Zahlung offen',
    appraisalInProgress: 'in Bearbeitung', appraisalSent: 'Gutachten versandt', underRevision: 'in Überarbeitung', closed: 'abgeschlossen' };
  /* v7090 · Zahlungsstand, den DealPilot beim Abruf gemerkt hat (Backend gutachtenAuftrag.zahlungMerken):
     offen, bezahlt mit dem Tag des ersten Abrufs nach der Zahlung, auf Rechnung. Kundentext ohne Gedankenstrich und Semikolon. */
  function zahlungText(a) {
    var z = a.zahlung_info || {};
    if (a.zahlung === 'offen') return a.status === 'awaitingPayment' ? '' : 'Zahlung offen';
    if (a.zahlung === 'bezahlt') return 'bezahlt' + (z.bezahlt_am ? ' (festgestellt am ' + datum(z.bezahlt_am) + ')' : '');
    if (a.zahlung === 'auf_rechnung') return 'auf Rechnung';
    return '';
  }
  function statText(a) {
    var z = zahlungText(a);
    return (STATUS_TEXT[a.status] || a.status || '') + (z ? ' · ' + z : '') + (a.umgebung === 'test' ? ' · Testumgebung' : '');
  }
  var HERK_TEXT = { objekt: 'aus dem Objekt', abgeleitet: 'aus dem Objekt abgeleitet, bitte prüfen', konto: 'aus deinen Einstellungen' };
  function datum(d) { try { return new Date(d).toLocaleDateString('de-DE'); } catch (e) { return ''; } }
  function zahl(n, d) { return Number(n).toLocaleString('de-DE', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
  /* Unsere AfA: 100 ÷ RND (Marcel 16.11.2026) — dieselbe Rechnung wie afa-eigen.js setzen() */
  function unsereAfa(rnd) { var n = Math.round(Number(rnd)); return n > 0 ? 100 / n : null; }
  /* v6900 · Partner-API 0.2.0 liefert keinen Mittelwert mehr: die Jahreszahl kommt aus dem Backend (rnd_jahre,
     Backend ergebnisNormal: alter Mittelwert oder Untergrenze der Spanne), alte Zeilen tragen finalAverageRUL */
  function rndJahre(r) { r = r || {}; var n = Number(r.rnd_jahre != null ? r.rnd_jahre : r.finalAverageRUL); return n > 0 ? n : null; }
  /* v6910 · Marcel 08.12.2026: RND = MITTE der Spanne (Backend ergebnisNormal, rnd_basis 'mitte', kaufmaennisch gerundet).
     Die AfA des Partners steht auf der UNTERGRENZE (annualDepreciation = 100 / lowerBoundRUL) und wird getrennt genannt. */
  function spanneText(r) {
    r = r || {};
    if (r.rnd_spanne_unten != null && r.rnd_spanne_oben != null) return zahl(r.rnd_spanne_unten) + ' bis ' + zahl(r.rnd_spanne_oben);
    return r.finalRangeRUL ? String(r.finalRangeRUL).replace(/\s*[-–]\s*/, ' bis ') : '';
  }
  function rndHerkunft(r) {
    r = r || {}; var sp = spanneText(r);
    if (r.rnd_basis === 'mitte') return 'Restnutzungsdauer, Mitte der Spanne ' + sp + ' Jahre';
    if (r.rnd_basis === 'untergrenze') return 'Restnutzungsdauer, untere Grenze der Spanne' + (sp ? ' (Spanne ' + sp + ' Jahre)' : '');
    return 'voraussichtliche Restnutzungsdauer' + (sp ? ' (Spanne ' + sp + ' Jahre)' : '');
  }
  /* Grundlage, die mit der RND in den Reiter Steuer geht (afa_eigen_grundlage) */
  function rndZusatz(r) { r = r || {}; return r.rnd_basis === 'mitte' ? 'Mitte der Spanne ' + spanneText(r) + ' Jahre' : (r.rnd_basis === 'untergrenze' ? 'untere Grenze der Spanne ' + spanneText(r) + ' Jahre' : ''); }
  /* AfA des Partners: rechnet er mit der Untergrenze, wird das ausdruecklich gesagt */
  function partnerAfaText(r, unsere) {
    r = r || {}; var partner = Number(r.annualDepreciation), unten = Number(r.rnd_spanne_unten);
    if (!(r.annualDepreciation != null && isFinite(partner) && partner > 0) || !unsere || Math.abs(partner - unsere) < 0.005) return '';
    if (unten > 0 && Math.abs(partner - 100 / unten) < 0.01) return MARKE + ' rechnet mit der Untergrenze: ' + zahl(partner, 2) + ' % (100 ÷ ' + zahl(unten) + ' Jahre)';
    return MARKE + ' nennt ' + zahl(partner, 2) + ' %';
  }

  function oeffnen(art, opt) {
    opt = opt || {};
    var inhalt = fenster(art);
    if (st && st.takt) clearTimeout(st.takt);
    st = { art: art, def: null, rid: null, gesendet: {}, unterlagen: [], reiter: 0, vorlage: opt.vorlage || null, ueber: (_status && _status.beauftragt_ueber) || 'Junker Immobilien' };
    var oid = objektId();
    Promise.all([
      api('/formular/' + art),
      api('/anfragen' + (oid ? '?objekt=' + oid : '')).catch(function () { return { anfragen: [] }; }),
      ((art === 'voll' || istKpa(art)) && oid) ? window.Auth.apiCall('/dateien?objekt=' + oid).catch(function () { return { dateien: [] }; }) : Promise.resolve({ dateien: [] }),
      art === 'voll' ? api('/preise').catch(function () { return {}; }) : Promise.resolve({})
    ]).then(function (r) {
      st.preisliste = (r[3] && r[3].preisliste) || null; if (r[3] && r[3].beauftragt_ueber) st.ueber = r[3].beauftragt_ueber;
      st.vorkasse = !!(r[3] && r[3].vorkasse_aktiv);   /* v6980 · Wahl der Zahlungsart nur mit Schalter auf dem Server */
      st.def = (r[0] && r[0].data) || null;
      st.unterlagen = (r[2] && r[2].dateien) || [];
      if (!st.def || !st.def.ui) { inhalt.innerHTML = '<section class="rnd-hub-karte"><p class="gp-fehler">Das Formular von ' + MARKE + ' ist gerade nicht lesbar.</p></section>'; return; }
      st.alleAnfragen = (r[1] && r[1].anfragen) || [];
      /* v7540 · je Fenster nur die eigene Sorte: Restnutzungsdauer (lite, voll) oder Kaufpreisaufteilung (kpa-lite, kpa) */
      zeichnen(inhalt, st.alleAnfragen.filter(function (a) { return (!oid || a.objekt_id === oid) && istKpa(a.art) === istKpa(art); }));
    }).catch(function (e) {
      inhalt.innerHTML = '<section class="rnd-hub-karte"><p class="gp-fehler">' + N((e && e.message) || 'Fehler') + '</p></section>';
    });
  }

  function listeHtml(liste) {
    if (!liste.length) return '';
    return '<section class="rnd-hub-karte" id="gp-liste"><h3 class="rnd-hub-h">Bisherige Anfragen zu diesem Objekt (' + liste.length + ')</h3>'
      + liste.map(function (a) {
        var r = istKpa(a.art) ? {} : (a.result || {});   /* v7540 · KPA: keine Restnutzungsdauer, Rückmeldung roh unter „Stand abrufen“ */
        return '<div class="gp-zeile" data-rid="' + esc(a.request_id) + '">'
          + '<span>' + esc(datum(a.created_at)) + ' · ' + (a.art === 'lite' || a.art === 'kpa-lite' ? 'Ersteinschätzung' : 'Gutachten') + (a.request_number ? ' · Nr. ' + esc(a.request_number) : '') + '</span>'
          + '<span class="gp-herk" data-gp="stat">' + esc(statText(a)) + '</span>'
          + (rndJahre(r) ? '<b>' + zahl(rndJahre(r)) + ' Jahre' + (r.rnd_basis === 'mitte' ? ' (Mitte ' + esc(spanneText(r)) + ')' : '') + ' · AfA ' + zahl(unsereAfa(rndJahre(r)), 2) + ' %</b>' : '')
          + '<span style="flex:1"></span>'
          + '<button type="button" class="gp-knopf" data-gp="stand">Stand abrufen</button>'
          + (rndJahre(r) ? '<button type="button" class="gp-knopf" data-gp="uebernehmen" data-rnd="' + esc(rndJahre(r)) + '" data-datum="' + esc(datum(a.created_at)) + '" data-zusatz="' + esc(rndZusatz(r)) + '">Als RND übernehmen</button>' : '')
          + '</div>';
      }).join('') + '</section>';
  }

  function optionenHtml(p, opts, leerText) {
    return (leerText ? '<option value="">' + esc(leerText) + '</option>' : '') + opts.map(function (o) { return '<option value="' + esc(o.value) + '">' + esc(A().optionText(p, o).text) + '</option>'; }).join('');
  }
  function personHtml(k, items) {
    var a = A(), props = (items && items.properties) || {};
    return '<div class="gp-person" data-person="' + k + '"><div class="rnd-wiz-grid rnd-hub-felder">' + Object.keys(props).map(function (u) {
      var e = props[u].enum, lab = a.UNTERFELD[u] || u;
      var ein = e ? '<select data-u="' + u + '">' + optionenHtml(u === 'title' ? 'owner.ownerDetailsData.title' : 'x.country', e.map(function (v) { return { value: v, label: v }; }), 'bitte wählen') + '</select>'
        : '<input type="' + (u === 'email' ? 'email' : u === 'phoneNumber' ? 'tel' : 'text') + '" data-u="' + u + '">';
      return '<div class="rnd-wiz-field"><label>' + esc(lab) + '</label>' + ein + '</div>';
    }).join('') + '</div></div>';
  }

  function feldHtml(f, i) {
    var a = A(), p = a.feldPfad(f), opts = a.optionen(f, st.def.schema), id = 'gp-f' + i;
    var unten = (f.helpText ? '<div class="gp-herk">' + N(f.helpText) + '</div>' : '') + '<div class="gp-herk" data-herk></div><div class="gp-fehlt-t" data-fehlt hidden>fehlt, bitte ergänzen</div><div class="gp-fehler"></div>';
    var ph = f.placeholder ? ' placeholder="' + N(f.placeholder) + '"' : '';
    var breit = /^(multiselect|textarea|array|radio)$/.test(f.inputType) ? ' rnd-wiz-col-2' : '';
    var eing;
    if (f.inputType === 'select' && opts.length) {
      eing = '<select id="' + id + '">' + optionenHtml(p, opts, 'bitte wählen') + '</select>';
    } else if ((f.inputType === 'radio' || f.inputType === 'multiselect') && opts.length) {
      var typ = f.inputType === 'radio' ? 'radio' : 'checkbox';
      eing = '<div id="' + id + '" class="gp-wahl rnd-hub-chips" data-wahl="' + typ + '">' + opts.map(function (o) {
        return '<label class="rnd-hub-chip"><input type="' + typ + '" name="' + id + '" value="' + esc(o.value) + '">' + esc(a.optionText(p, o).text) + '</label>'; }).join('') + '</div>';
    } else if (f.inputType === 'checkbox') {
      return '<div class="rnd-wiz-field rnd-wiz-col-2" data-i="' + i + '" data-pfad="' + esc(p) + '"><label class="rnd-wiz-checkbox"><input type="checkbox" id="' + id + '"> ' + N(f.label) + '</label>' + unten + '</div>';
    } else if (f.inputType === 'array') {
      var items = (a.schemaAn(st.def.schema, p) || {}).items;
      eing = '<div id="' + id + '" data-liste="1">' + personHtml(0, items) + '</div><button type="button" class="gp-knopf" data-gp="person" data-ziel="' + id + '" style="margin-top:4px;align-self:flex-start">weitere Person</button>';
    } else if (f.inputType === 'textarea') {
      eing = '<textarea id="' + id + '" rows="2"' + ph + '></textarea>';
    } else if (f.inputType === 'file') {
      eing = '<select id="' + id + '"><option value="">keine Unterlage</option>'
        + st.unterlagen.map(function (d) { return '<option value="' + esc(d.id) + '">' + esc((d.ordner ? d.ordner + ' / ' : '') + d.name) + '</option>'; }).join('')
        + '</select><input type="file" id="' + id + '-datei" style="margin-top:6px;font-size:12px"><div class="gp-herk">aus den Objektunterlagen wählen oder vom Gerät hochladen</div>';
    } else {
      var t = f.inputType === 'email' ? 'email' : f.inputType === 'phone' ? 'tel' : f.inputType === 'date' ? 'date' : 'text';
      eing = '<input id="' + id + '" type="' + t + '"' + (f.inputType === 'number' ? ' inputmode="decimal"' : '') + ph + '>';
    }
    return '<div class="rnd-wiz-field' + breit + '" data-i="' + i + '" data-pfad="' + esc(p) + '"><label for="' + id + '">' + N(f.label) + '</label>' + eing + unten + '</div>';
  }

  /* v3590 · diese Partnerfelder setzt das Backend (Junker Solution als Anfragender, Vereinbarung beim Gutachten) */
  function vomServer(p) { return /^requester\./.test(p) || ((st.art === 'voll' || istKpa(st.art)) && /^agreement\./.test(p)); }   /* v7540 · KPA: Vereinbarung (orderChoice) aus der Art */
  /* v7540 · Bestellart mit Kundenangaben und Bestätigungen: RND-Gutachten (voll) und Gutachten zur Kaufpreisaufteilung (kpa) */
  function mitBestellung() { return st.art === 'voll' || st.art === 'kpa'; }
  /* v6900 · versteckte Felder des Partners (Geokodierung: latitude, longitude, formattedAddress …, inputType „hidden“, hidden: true)
     erscheinen nicht als leere Eingabe. Gemessen 08.12.2026: sie standen als „Breitengrad“, „Längengrad“ … im Reiter Objekt. */
  function verdeckt(f) { return !!(f && (f.hidden === true || f.inputType === 'hidden')); }
  function ohneEingabe(f) { return vomServer(A().feldPfad(f)) || verdeckt(f); }

  /* ── v3590 · Bestellung bei Junker Immobilien (Preise aus GET /preise, gerechnet von POST /preis) ── */
  var KUNDE = [['firma', 'Firma (optional)', 'text'], ['vorname', 'Vorname', 'text'], ['nachname', 'Nachname', 'text'], ['strasse', 'Straße', 'text'], ['hnr', 'Hausnummer', 'text'],
    ['plz', 'Postleitzahl', 'text'], ['ort', 'Ort', 'text'], ['email', 'E-Mail-Adresse', 'email'], ['telefon', 'Telefon (optional)', 'tel']];
  var KUNDE_PFLICHT = { nachname: 1, strasse: 1, plz: 1, ort: 1, email: 1 };
  var MERK_KUNDE = 'dp_gp_kunde';
  function eurT(x) { return Number(x || 0).toLocaleString('de-DE', { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + ' €'; }
  function bestellungHtml() {
    var pl = st.preisliste || {}, b = pl.besichtigung || {}, ex = pl.express || {};
    var bes = ['keine', 'aussen', 'innen_aussen'].filter(function (k) { return b[k]; }).map(function (k) {
      return '<label class="rnd-hub-chip"><input type="radio" name="gp-bes" value="' + k + '"' + (k === 'aussen' ? ' checked' : '') + '>' + esc(b[k].text) + (b[k].betrag ? ' +' + eurT(b[k].betrag) : '') + (b[k].empfohlen ? ' · empfohlen' : '') + '</label>'; }).join('');
    return '<section class="rnd-hub-karte"><h3 class="rnd-hub-h">Leistung</h3>'
      + '<p class="gp-herk" style="margin:0 0 8px">Gutachten durch ' + MARKE + ', beauftragt über ' + esc(st.ueber || 'Junker Immobilien') + '. Bearbeitungszeit ' + esc(pl.bearbeitung || '') + '.</p>'
      + '<div class="rnd-wiz-grid rnd-hub-felder">'
      + '<div class="rnd-wiz-field rnd-wiz-col-2"><label>Besichtigung</label><div class="gp-wahl rnd-hub-chips" id="gp-bes">' + bes + '</div></div>'
      + '<div class="rnd-wiz-field rnd-wiz-col-2"><label class="rnd-wiz-checkbox"><input type="checkbox" id="gp-express"> ' + esc(ex.text || 'Expresszuschlag') + ' +' + eurT(ex.betrag) + ' (' + esc(ex.hinweis || '') + ')</label></div>'
      + '<div class="rnd-wiz-field"><label for="gp-code">Rabattcode</label><input type="text" id="gp-code" autocomplete="off"><div class="gp-herk" id="gp-code-t"></div></div>'
      + '</div></section>'
      + '<section class="rnd-hub-karte"><h3 class="rnd-hub-h">Preis</h3><div id="gp-preis" class="gp-herk">wird berechnet …</div></section>'
      + zahlartHtml()
      + '<section class="rnd-hub-karte"><h3 class="rnd-hub-h">Deine Angaben für die Rechnung</h3><div class="rnd-wiz-grid rnd-hub-felder">'
      + KUNDE.map(function (k) { return '<div class="rnd-wiz-field" data-kunde="' + k[0] + '"><label for="gp-k-' + k[0] + '">' + esc(k[1]) + '</label><input type="' + k[2] + '" id="gp-k-' + k[0] + '"><div class="gp-fehlt-t" data-fehlt hidden>fehlt, bitte ergänzen</div><div class="gp-fehler"></div></div>'; }).join('')
      + '</div></section>'
      + '<section class="rnd-hub-karte"><h3 class="rnd-hub-h">Bestätigen</h3>'
      + '<div class="rnd-wiz-field rnd-wiz-col-2" data-zust="daten"><label class="rnd-wiz-checkbox"><input type="checkbox" id="gp-z-daten"> Meine Angaben dürfen zur Beauftragung an Junker Solution und den beauftragten Gutachter übermittelt werden. '
      + '<a href="https://junker-immobilien.io/datenschutz.html" target="_blank" rel="noopener">Datenschutz</a></label><div class="gp-fehler"></div></div>'
      /* v7460 · Marcel 11.12.2026: „dann nimm die zeile raus widerrufsbelehrung“. Hier stand ein Häkchen mit Platzhalter, ein
         eigener Text liegt nicht vor (gutachten.org sperrt Abrufe, die Partner-API nennt keinen). Kommt der Text, Zeile zurück. */
      + '<div class="rnd-wiz-field rnd-wiz-col-2" data-zust="kosten"><label class="rnd-wiz-checkbox"><input type="checkbox" id="gp-z-kosten"> Ich beauftrage das Gutachten <b>kostenpflichtig</b><span> zum oben genannten Endpreis. ' + esc(pl.zahlung || '') + '</span></label><div class="gp-fehler"></div></div>'
      + '<p class="gp-herk" style="margin:6px 0 0">' + esc(pl.steuer || '') + ' ' + esc(pl.skonto_vorkasse || '') + '</p>';
  }
  /* v7540 · Bestellung Gutachten Kaufpreisaufteilung. Eine Preisliste gibt es dafür noch nicht (Preise entscheidet Marcel):
     kein Betrag, keine Zubuchungen, kein Rabattcode. Junker Immobilien nennt den Preis vor der Bearbeitung, erst dann geht der
     Auftrag an gutachten.org (Backend: nie automatisch abgesendet). Kundentext ohne Gedankenstrich und Semikolon. */
  function bestellungKpaHtml() {
    var ueber = esc(st.ueber || 'Junker Immobilien');
    return '<section class="rnd-hub-karte"><h3 class="rnd-hub-h">Leistung</h3>'
      + '<p class="gp-herk" style="margin:0 0 8px">Gutachten zur Kaufpreisaufteilung durch ' + MARKE + ', beauftragt über ' + ueber + '.</p>'
      + '<div id="gp-preis" class="gp-herk"><b>Preis auf Anfrage.</b> ' + ueber + ' nennt dir den Preis, bevor das Gutachten in Auftrag geht.</div></section>'
      + '<section class="rnd-hub-karte"><h3 class="rnd-hub-h">Deine Angaben für die Rechnung</h3><div class="rnd-wiz-grid rnd-hub-felder">'
      + KUNDE.map(function (k) { return '<div class="rnd-wiz-field" data-kunde="' + k[0] + '"><label for="gp-k-' + k[0] + '">' + esc(k[1]) + '</label><input type="' + k[2] + '" id="gp-k-' + k[0] + '"><div class="gp-fehlt-t" data-fehlt hidden>fehlt, bitte ergänzen</div><div class="gp-fehler"></div></div>'; }).join('')
      + '</div></section>'
      + '<section class="rnd-hub-karte"><h3 class="rnd-hub-h">Bestätigen</h3>'
      + '<div class="rnd-wiz-field rnd-wiz-col-2" data-zust="daten"><label class="rnd-wiz-checkbox"><input type="checkbox" id="gp-z-daten"> Meine Angaben dürfen zur Beauftragung an Junker Solution und den beauftragten Gutachter übermittelt werden. '
      + '<a href="https://junker-immobilien.io/datenschutz.html" target="_blank" rel="noopener">Datenschutz</a></label><div class="gp-fehler"></div></div>'
      + '<div class="rnd-wiz-field rnd-wiz-col-2" data-zust="kosten"><label class="rnd-wiz-checkbox"><input type="checkbox" id="gp-z-kosten"> Ich möchte das Gutachten zur Kaufpreisaufteilung beauftragen<span>. ' + ueber + ' nennt mir vorher den Preis.</span></label><div class="gp-fehler"></div></div>';
  }
  /* v6980 · Zahlungsart (Marcel 08.12.2026: „soll der Kunde dann auswählen können“). Vorgabe „Nach Erhalt“.
     Vorkasse läuft über gutachten.org: die Partner-API liefert keinen Zahlungslink (gemessen 26DP04230), der Partner
     schickt ihn per E-Mail an den Anfragenden, deshalb ist bei Vorkasse der Kunde der Anfragende. */
  var ZAHLART_HINWEIS = 'Bei Vorkasse beauftragst du direkt bei ' + MARKE + '. ' + MARKE + ' schickt dir den Zahlungslink per E-Mail an die Adresse unten, '
    + 'die Bearbeitung beginnt nach der Zahlung. Maßgeblich ist der Betrag im Zahlungslink von ' + MARKE + '. Bestellbestätigung und Erinnerungen kommen ebenfalls von ' + MARKE + '.';
  function zahlartHtml() {
    if (!st.vorkasse) return '';
    return '<section class="rnd-hub-karte"><h3 class="rnd-hub-h">Zahlungsart</h3><div class="gp-wahl rnd-hub-chips" id="gp-zahlart">'
      + '<label class="rnd-hub-chip"><input type="radio" name="gp-zahlart" value="nach_erhalt" checked>Nach Erhalt (Rechnung von ' + esc(st.ueber || 'Junker Immobilien') + ')</label>'
      + '<label class="rnd-hub-chip"><input type="radio" name="gp-zahlart" value="vorkasse">Vorkasse über ' + MARKE + '</label></div>'
      + '<p class="gp-zahl-hinweis" id="gp-zahlart-t" hidden>' + esc(ZAHLART_HINWEIS) + '</p></section>';
  }
  function zahlart() { var z = document.querySelector('#gp-zahlart input:checked'); return st.vorkasse && z && z.value === 'vorkasse' ? 'vorkasse' : 'nach_erhalt'; }
  function zahlartGeaendert() {
    var t = el('gp-zahlart-t'), v = zahlart() === 'vorkasse', pl = st.preisliste || {};
    if (t) t.hidden = !v;
    var k = document.querySelector('#gp-overlay [data-zust="kosten"] label');
    if (k) k.lastChild.textContent = v ? '. Die Zahlung erfolgt per Vorkasse direkt an ' + MARKE + ', maßgeblich ist der Betrag im Zahlungslink.' : ' zum oben genannten Endpreis. ' + (pl.zahlung || '');
    aktualisieren();
  }
  function kundePflicht(k) { return !!KUNDE_PFLICHT[k] || (zahlart() === 'vorkasse' && (k === 'hnr' || k === 'telefon')); }
  function kundeLesen() { var k = {}; KUNDE.forEach(function (x) { var e = el('gp-k-' + x[0]); if (e) k[x[0]] = String(e.value || '').trim(); }); return k; }
  function auswahlLesen() { var b = document.querySelector('#gp-bes input:checked'); return { besichtigung: b ? b.value : 'keine', express: !!(el('gp-express') && el('gp-express').checked), rabattcode: el('gp-code') ? el('gp-code').value.trim() : '', zahlart: zahlart() }; }
  function zustimmungenLesen() { var z = {}; ['daten', 'kosten'].forEach(function (k) { var e = el('gp-z-' + k); z[k] = !!(e && e.checked); }); return z; }
  var _preisTakt = null;
  function preisRechnen() {
    if (st.art !== 'voll' || !el('gp-preis')) return;
    clearTimeout(_preisTakt);
    _preisTakt = setTimeout(function () {
      var d = lesen(), od = d.objectDetails || {};
      api('/preis', { method: 'POST', body: Object.assign({ flaeche: od.propertyArea || od.propertyResidentialArea }, auswahlLesen()) }).then(function (p) {
        st.preis = p;
        var box = el('gp-preis'); if (!box) return;
        var ct = el('gp-code-t'); if (ct) { ct.textContent = p.code_text || (p.rabatt && p.rabatt.art === 'code' ? p.rabatt.text + ': −' + p.rabatt.pct + ' % auf das Honorar' : ''); ct.style.color = p.code_ungueltig ? '#B8625C' : ''; }
        if (p.fehler) { box.textContent = p.text; return; }
        box.innerHTML = '<table style="width:100%;border-collapse:collapse;font-size:13px">' + p.posten.map(function (x) { return '<tr><td style="padding:3px 0">' + esc(x.text) + '</td><td style="text-align:right">' + eurT(x.betrag) + '</td></tr>'; }).join('')
          + (p.rabatt ? '<tr><td style="padding:3px 0">' + esc(p.rabatt.text) + ' (−' + p.rabatt.pct + ' %)</td><td style="text-align:right">−' + eurT(p.rabatt.betrag) + '</td></tr>' : '')
          + '<tr><td style="padding:8px 0 0;border-top:1px solid var(--hub-line,#E0DBD3)"><b>Endpreis</b> (Wohn-/Nutzfläche ' + zahl(p.flaeche) + ' m²)</td><td style="text-align:right;padding-top:8px;border-top:1px solid var(--hub-line,#E0DBD3)"><span class="gp-zahl" style="font-size:22px">' + eurT(p.endpreis) + '</span></td></tr></table>'
          + ((st.preisliste || {}).vorlaeufig ? '<p class="gp-herk">Preise nach der Preisliste von Junker Immobilien (Stand ' + esc(((st.preisliste || {}).stand || '').split('-').reverse().join('.')) + ').</p>' : '')
          + (p.individuell_moeglich ? '<p class="gp-herk">' + esc((st.preisliste || {}).hinweis_individuell || '') + '</p>' : '')
          + (((st.preisliste || {}).mengenrabatt || []).length ? '<p class="gp-herk">Mengenrabatt bei mehreren Objekten in einem Auftrag: ' + st.preisliste.mengenrabatt.slice().reverse().map(function (m) { return 'ab ' + m.ab + ' → ' + m.pct + ' %'; }).join(', ')
            + ' (Beauftragung binnen zwei Wochen), bitte bei ' + esc(st.ueber || 'Junker Immobilien') + ' anfragen.</p>' : '');
      }).catch(function (e) { var box = el('gp-preis'); if (box) box.textContent = A().neutral(e.message); });
    }, 250);
  }

  function zeichnen(inhalt, liste) {
    var a = A(), alle = [];
    st.reiterListe = reiterBauen(st.art, a.felder(st.def));
    var html = '';
    st.reiterListe.forEach(function (r, ri) {
      html += '<div class="gp-reiter" data-reiter="' + ri + '"' + (ri ? ' hidden' : '') + '>';
      if (ri === 0) html += listeHtml(liste);
      r.liste.forEach(function (g) {
        if (!g.fields.some(function (f) { return !ohneEingabe(f); })) return;
        html += '<section class="rnd-hub-karte"><h3 class="rnd-hub-h">' + N(g.label) + '</h3>'
          + (g.description ? '<p class="gp-herk">' + N(g.description) + '</p>' : '') + '<div class="rnd-wiz-grid rnd-hub-felder">';
        g.fields.forEach(function (f) { if (ohneEingabe(f)) return; html += feldHtml(f, alle.length); alle.push(Object.assign(f, { _reiter: ri })); });
        html += '</div></section>';
      });
      if (r.letzter) {
        html += (st.art === 'lite'
          ? '<section class="rnd-hub-karte"><h3 class="rnd-hub-h">Ersteinschätzung</h3><div class="gp-kosten">Die Ersteinschätzung ist <b>kostenlos</b>. Sie wird über ' + esc(st.ueber || 'Junker Immobilien')
            + ' bei ' + MARKE + ' angefragt, das Ergebnis erscheint hier in wenigen Sekunden. Eine Ersteinschätzung ist kein Gutachten.</div>'
          /* v7540 · KPA: Ersteinschätzung laut Formular kostenfrei (orderChoice initialAssessment), Ergebnis nicht sofort (resultMode none) */
          : st.art === 'kpa-lite'
          ? '<section class="rnd-hub-karte"><h3 class="rnd-hub-h">Ersteinschätzung</h3><div class="gp-kosten">Die Ersteinschätzung zur Kaufpreisaufteilung ist <b>kostenlos</b>. Sie wird über ' + esc(st.ueber || 'Junker Immobilien')
            + ' bei ' + MARKE + ' angefragt. Das Ergebnis kommt nicht sofort, ' + esc(st.ueber || 'Junker Immobilien') + ' meldet sich bei dir. Den Stand siehst du hier unter „Stand abrufen“. Eine Ersteinschätzung ist kein Gutachten.</div>'
          : st.art === 'kpa' ? bestellungKpaHtml() : bestellungHtml())
          + '<div id="gp-allgemein" class="gp-fehler" style="margin-top:8px"></div><div id="gp-ergebnis" style="margin-top:10px"></div></section>';
      }
      html += '</div>';
    });
    inhalt.innerHTML = html;
    st.felder = alle;

    var vor = a.vorbelegenMitHerkunft(st.def, objektDaten(), nutzerDaten());
    st.herkunft = vor.herkunft;
    var vorl = st.vorlage || {};
    alle.forEach(function (f, i) {
      var p = a.feldPfad(f), w = a.holen(vor.data, p);
      /* v3590 · aus der Ersteinschaetzung uebernommen (dieselben Angaben, ggf. dort korrigiert) */
      var pv = p === 'construction.hasRenovations' ? 'renovation.hasRenovations' : p === 'construction.renovationsYearOfRenovations' ? 'renovation.year' : p === 'construction.renovationsExplainRenovations' ? 'renovation.description' : p;
      var wv = a.holen(vorl, pv);
      if (wv !== undefined && wv !== '' && !(typeof wv === 'object' && !Array.isArray(wv))) { w = wv; st.herkunft[p] = { quelle: 'Ersteinschätzung', art: 'konto' }; }
      if (w !== undefined) eingabeSetzen(f, i, w);
      var h = st.herkunft[p], box = document.querySelector('#gp-overlay [data-i="' + i + '"] [data-herk]');
      if (h && box) box.textContent = HERK_TEXT[h.art] || '';
    });
    inhalt.addEventListener('input', aktualisieren);
    inhalt.addEventListener('change', aktualisieren);
    inhalt.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-gp="person"]'); if (!b) return;
      var z = el(b.getAttribute('data-ziel')); var p = z && z.closest('[data-pfad]').getAttribute('data-pfad');
      var items = (A().schemaAn(st.def.schema, p) || {}).items; z.insertAdjacentHTML('beforeend', personHtml(z.children.length, items));
    });
    el('gp-zurueck').onclick = function () { reiterZeigen(st.reiter - 1); };
    el('gp-weiter').onclick = function () { if (st.reiter < st.reiterListe.length - 1) reiterZeigen(st.reiter + 1); else if (st.fertig) schliessen(); else senden(true); };
    var be = el('gp-entwurf'); be.hidden = !mitBestellung(); be.onclick = function () { senden(false); };
    inhalt.querySelectorAll('[data-gp="stand"]').forEach(function (b) { b.onclick = function () { standAbrufen(b.closest('.gp-zeile').getAttribute('data-rid'), b); }; });
    inhalt.querySelectorAll('[data-gp="uebernehmen"]').forEach(function (b) { b.onclick = function () { uebernehmen(b.getAttribute('data-rnd'), b.getAttribute('data-datum'), b.getAttribute('data-zusatz')); }; });
    if (mitBestellung()) {
      var nu = nutzerDaten(), mk = {};
      try { mk = JSON.parse(localStorage.getItem(MERK_KUNDE) || '{}') || {}; } catch (e) {}
      var vorK = { firma: nu.firma, vorname: nu.vorname, nachname: nu.nachname, strasse: nu.str, hnr: nu.hnr, plz: nu.plz, ort: nu.ort, email: nu.email, telefon: nu.telefon };
      KUNDE.forEach(function (k) { var e = el('gp-k-' + k[0]); if (e) e.value = mk[k[0]] || vorK[k[0]] || ''; });
      ['gp-bes', 'gp-express', 'gp-code'].forEach(function (id) { var e = el(id); if (e) { e.addEventListener('change', preisRechnen); e.addEventListener('input', preisRechnen); } });
      if (el('gp-zahlart')) el('gp-zahlart').addEventListener('change', zahlartGeaendert);
      if (st.art === 'voll') preisRechnen();
    }
    aktualisieren(); aktualisieren();
    reiterZeigen(0);
  }

  /* Schrittleiste wie rnd-wizard.js renderCurrentStep(): Nummer im Kreis + Kurzname, Balken, Zaehler.
     Anders als dort sind ALLE Reiter frei anklickbar (vorbelegt, nichts wird gerechnet). */
  function reiterZeigen(n) {
    var L = st.reiterListe, max = L.length - 1;
    st.reiter = Math.max(0, Math.min(max, n));
    document.querySelectorAll('#gp-overlay .gp-reiter').forEach(function (d) { d.hidden = +d.getAttribute('data-reiter') !== st.reiter; });
    var leiste = el('gp-schritte'); leiste.innerHTML = '';
    var offen = offeneJeReiter();
    L.forEach(function (r, ri) {
      var b = document.createElement('button'); b.type = 'button';
      b.className = 'rnd-wiz-step rnd-hub-schritt' + (ri === st.reiter ? ' active' : '') + (ri < st.reiter ? ' done' : '');
      b.innerHTML = '<span class="rnd-hub-nr">' + (ri + 1) + '</span><em class="rnd-hub-kurz">' + esc(r.kurz)
        + '<span class="gp-offen' + (offen[ri] ? '' : ' gp-ok') + '" data-offen="' + ri + '">' + (offen[ri] || '✓') + '</span></em>';
      b.title = r.titel + (offen[ri] ? ' · ' + offen[ri] + ' Pflichtangabe(n) offen' : ' · vollständig');
      if (ri === st.reiter) b.setAttribute('aria-current', 'step');
      b.onclick = function () { reiterZeigen(ri); };
      leiste.appendChild(b);
    });
    el('gp-balken').style.width = (max ? st.reiter / max * 100 : 100) + '%';
    el('gp-sub').textContent = 'Schritt ' + (st.reiter + 1) + ': ' + L[st.reiter].titel + ' · Gutachten durch ' + MARKE + ', beauftragt über ' + (st.ueber || 'Junker Immobilien');
    el('gp-zurueck').style.visibility = st.reiter > 0 ? 'visible' : 'hidden';
    /* v3581 · nach dem Ergebnis heisst der Knopf „Schließen“ — ein zweiter Klick legte sonst eine zweite Anfrage an */
    el('gp-weiter').textContent = st.reiter < max ? 'Weiter →' : (st.fertig ? 'Schließen' : (st.art === 'lite' || st.art === 'kpa-lite' ? 'Ersteinschätzung anfordern' : st.art === 'kpa' ? 'Beauftragung anfragen' : 'Kostenpflichtig beauftragen'));
    zaehlerSetzen(offen);
    var body = el('gp-inhalt'); if (body) body.scrollTop = 0;
  }
  function offeneJeReiter() {
    var o = (st.reiterListe || []).map(function () { return 0; });
    (st.felder || []).forEach(function (f, i) { var b = document.querySelector('#gp-overlay [data-i="' + i + '"]'); if (b && b.classList.contains('gp-fehlt')) o[f._reiter]++; });
    if (mitBestellung() && o.length) o[o.length - 1] += document.querySelectorAll('#gp-overlay [data-kunde].gp-fehlt, #gp-overlay [data-zust].gp-fehlt').length;
    return o;
  }
  function zaehlerSetzen(offen) {
    var summe = offen.reduce(function (s, x) { return s + x; }, 0);
    var z = el('gp-zaehler');
    if (z) z.textContent = 'Schritt ' + (st.reiter + 1) + ' von ' + st.reiterListe.length + ' · ' + (summe ? summe + ' Pflichtangabe' + (summe === 1 ? '' : 'n') + ' offen' : 'alle Pflichtangaben gefüllt');
    offen.forEach(function (n, ri) { var s = document.querySelector('#gp-overlay [data-offen="' + ri + '"]'); if (s) { s.textContent = n || '✓'; s.classList.toggle('gp-ok', !n); } });
  }

  function eingabeSetzen(f, i, w) {
    var id = 'gp-f' + i, e = el(id);
    if (!e) return;
    if (e.getAttribute('data-wahl')) { var arr = Array.isArray(w) ? w.map(String) : [String(w)]; e.querySelectorAll('input').forEach(function (c) { c.checked = arr.indexOf(c.value) >= 0; }); return; }
    if (f.inputType === 'checkbox') { e.checked = !!w; return; }
    if (f.inputType === 'array') return;
    e.value = String(w);
  }
  function eingabeLesen(f, i) {
    var id = 'gp-f' + i, e = el(id);
    if (!e) return undefined;
    if (e.getAttribute('data-wahl') === 'radio') { var r = e.querySelector('input:checked'); return r ? r.value : ''; }
    if (e.getAttribute('data-wahl') === 'checkbox') return Array.prototype.map.call(e.querySelectorAll('input:checked'), function (c) { return c.value; });
    if (f.inputType === 'checkbox') return !!e.checked;
    if (f.inputType === 'array') {
      var liste = [];
      e.querySelectorAll('[data-person]').forEach(function (z) {
        var o = {}, voll = false;
        z.querySelectorAll('[data-u]').forEach(function (x) { var v = String(x.value || '').trim(); if (v) { o[x.getAttribute('data-u')] = v; voll = true; } });
        if (voll) liste.push(o);
      });
      return liste.length ? liste : undefined;
    }
    return e.value;
  }
  function lesen() {
    var werte = {};
    st.felder.forEach(function (f, i) {
      if (f.inputType === 'file') return;
      var box = document.querySelector('#gp-overlay [data-i="' + i + '"]');
      if (box && box.hidden) return;
      var v = eingabeLesen(f, i), pf = A().feldPfad(f);
      /* v7540 · ein Pfad kann mehrfach vorkommen (Kaufpreisaufteilung: property.type je Kategorie eine Liste). Ein leeres Feld überschreibt kein gefülltes. */
      if (v === undefined) return;
      if ((v === '' || v === false) && werte[pf] !== undefined && werte[pf] !== '' && werte[pf] !== false) return;
      werte[pf] = v;
    });
    return A().sammeln(st.def, werte);
  }
  function aktualisieren() {
    if (!st || !st.felder) return;
    var data = lesen();
    st.felder.forEach(function (f, i) {
      var box = document.querySelector('#gp-overlay [data-i="' + i + '"]'); if (!box) return;
      box.hidden = !A().sichtbar(f, data);
      var p = A().feldPfad(f), w = A().holen(data, p);
      var leer = w === undefined || w === '' || w === false || (Array.isArray(w) && !w.length);
      var muss = !box.hidden && f.inputType !== 'file' && A().pflicht(st.def, p, data) && leer;
      box.classList.toggle('gp-fehlt', muss);
      var t = box.querySelector('[data-fehlt]'); if (t) { t.hidden = !muss; t.textContent = f.inputType === 'checkbox' ? 'bitte bestätigen' : 'fehlt, bitte ergänzen'; }
    });
    /* v3590 · Bestellung: Rechnungsangaben und Zustimmungen zaehlen im letzten Reiter */
    if (mitBestellung()) {
      KUNDE.forEach(function (k) { var box = document.querySelector('#gp-overlay [data-kunde="' + k[0] + '"]'); if (!box) return; var leer = !String((el('gp-k-' + k[0]) || {}).value || '').trim();
        var muss = kundePflicht(k[0]) && leer; box.classList.toggle('gp-fehlt', muss); var t = box.querySelector('[data-fehlt]'); if (t) t.hidden = !muss; });
      ['daten', 'kosten'].forEach(function (k) { var box = document.querySelector('#gp-overlay [data-zust="' + k + '"]'); if (box) box.classList.toggle('gp-fehlt', !(el('gp-z-' + k) || {}).checked); });
      if (st.art === 'voll') preisRechnen();
    }
    if (st.reiterListe && el('gp-zaehler')) zaehlerSetzen(offeneJeReiter());
  }

  function fehlerZeigen(e) {
    document.querySelectorAll('#gp-overlay .gp-fehler').forEach(function (d) { if (d.id !== 'gp-allgemein') d.textContent = ''; });
    var allg = el('gp-allgemein'); if (allg) allg.textContent = '';
    if (!e || !e.message) return;
    var d = (e && e.data) || {};
    var z = A().fehlerZuordnen(st.def, d.felder || []);
    var erstes = null;
    Object.keys(z.jeFeld).forEach(function (p) {
      st.felder.forEach(function (f, i) {
        if (A().feldPfad(f) !== p && f.id !== p) return;
        var box = document.querySelector('#gp-overlay [data-i="' + i + '"]');
        if (!box || box.hidden) return;
        box.querySelector('.gp-fehler').textContent = A().neutral(z.jeFeld[p].join(' · '));
        if (!erstes) erstes = { box: box, reiter: f._reiter };
      });
    });
    if (allg) allg.textContent = [A().neutral(e.message)].concat(z.allgemein.map(A().neutral)).join(' · ');
    /* Fehler am Feld: in seinen Reiter springen */
    if (erstes) { reiterZeigen(erstes.reiter); erstes.box.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  }

  function mitNull(alt, neu) {
    var out = JSON.parse(JSON.stringify(neu || {}));
    (function lauf(a, n, o) {
      Object.keys(a || {}).forEach(function (k) {
        if (n && Object.prototype.hasOwnProperty.call(n, k)) {
          if (a[k] && typeof a[k] === 'object' && !Array.isArray(a[k]) && n[k] && typeof n[k] === 'object') lauf(a[k], n[k], o[k]);
        } else o[k] = null;
      });
    })(alt, neu, out);
    return out;
  }

  function dateienHochladen() {
    var auftraege = [];
    st.felder.forEach(function (f, i) {
      if (f.inputType !== 'file') return;
      var box = document.querySelector('#gp-overlay [data-i="' + i + '"]'); if (box && box.hidden) return;
      var sel = el('gp-f' + i), inp = el('gp-f' + i + '-datei');
      var schl = f.id + '|' + (sel && sel.value) + '|' + (inp && inp.files && inp.files[0] ? inp.files[0].name + inp.files[0].size : '');
      if (st.hochgeladen && st.hochgeladen[schl]) return;
      if (inp && inp.files && inp.files[0]) {
        auftraege.push(function () {
          var fd = new FormData(); fd.append('datei', inp.files[0]); fd.append('fieldId', f.id);
          var basis = (typeof window.getApiBase === 'function') ? window.getApiBase() : '/api/v1';
          return fetch(basis + '/gutachterpartner/anfragen/' + encodeURIComponent(st.rid) + '/dateien',
            { method: 'POST', body: fd, headers: { Authorization: 'Bearer ' + localStorage.getItem('ji_token') } })
            .then(function (r) { return r.json().then(function (j) { if (!r.ok) { var e = new Error(j.error || 'Hochladen fehlgeschlagen'); e.data = j; throw e; } (st.hochgeladen = st.hochgeladen || {})[schl] = 1; }); });
        });
      } else if (sel && sel.value) {
        auftraege.push(function () {
          return api('/anfragen/' + encodeURIComponent(st.rid) + '/dateien', { method: 'POST', body: { datei_id: sel.value, fieldId: f.id } })
            .then(function () { (st.hochgeladen = st.hochgeladen || {})[schl] = 1; });
        });
      }
    });
    return auftraege.reduce(function (p, fn) { return p.then(fn); }, Promise.resolve());
  }

  /* v3590 · Gutachten: Entwurf und Auftrag ueber POST /auftraege (Preis, Kunde, Zustimmungen); Dateien nach dem Entwurf */
  function auftragSenden(beauftragen) {
    var knopf = el('gp-weiter'), ent = el('gp-entwurf');
    var z = zustimmungenLesen();
    if (beauftragen && !(z.daten && z.kosten)) { reiterZeigen(st.reiterListe.length - 1); fehlerZeigen({ message: 'Bitte unten die beiden Bestätigungen setzen.' }); return; }
    if (!z.daten) { reiterZeigen(st.reiterListe.length - 1); fehlerZeigen({ message: 'Ohne deine Zustimmung zur Übermittlung können wir den Auftrag nicht speichern.' }); return; }
    /* v3591 · gemessen: ein Auftrag mit 13 offenen Pflichtangaben ging als „bestellt“ durch - der Entwurf beim
       Partner nimmt Luecken an, das Absenden dort scheitert spaeter. Beauftragen erst, wenn alles gefuellt ist. */
    if (beauftragen) {
      var offen = offeneJeReiter(), erster = offen.findIndex(function (n) { return n > 0; });
      if (erster >= 0) { reiterZeigen(erster); fehlerZeigen(null); var al = el('gp-allgemein'); if (al) al.textContent = ''; 
        var zz = el('gp-zaehler'); if (zz) zz.textContent = 'Bitte zuerst alle Pflichtangaben füllen (' + offen.reduce(function (x, y) { return x + y; }, 0) + ' offen), „Entwurf speichern“ geht jederzeit.'; return; }
    }
    var data = lesen(), kunde = kundeLesen();
    try { localStorage.setItem(MERK_KUNDE, JSON.stringify(kunde)); } catch (e) {}
    [knopf, ent].forEach(function (b) { if (b) b.disabled = true; });
    var alt = knopf.textContent; knopf.textContent = beauftragen ? 'wird beauftragt …' : 'wird gespeichert …';
    var hatDateien = st.felder.some(function (f) { var s = el('gp-f' + st.felder.indexOf(f)), d = el('gp-f' + st.felder.indexOf(f) + '-datei'); return f.inputType === 'file' && ((s && s.value) || (d && d.files && d.files[0])); });
    /* v7540 · art kpa: Bestellung ohne Preis, das Backend gibt sie nie selbst an den Partner (Preis nennt Junker Immobilien vorher) */
    var body = function (b) { var x = { objekt_id: objektId(), data: data, kunde: kunde, auswahl: auswahlLesen(), zustimmungen: z, request_id: st.rid, beauftragen: b }; if (st.art === 'kpa') x.art = 'kpa'; return x; };
    var schritt1 = (hatDateien || !beauftragen) ? api('/auftraege', { method: 'POST', body: body(false) }) : null;
    var p = schritt1 ? schritt1.then(function (r) { st.rid = r.auftrag.request_id; return beauftragen ? dateienHochladen().then(function () { return api('/auftraege', { method: 'POST', body: body(true) }); }) : r; })
      : api('/auftraege', { method: 'POST', body: body(true) });
    p.then(function (r) {
      st.rid = r.auftrag.request_id;
      fehlerZeigen(null);
      var a = r.auftrag || {};
      if (a.status === 'beauftragt' || a.status === 'bestellt') st.fertig = true;
      reiterZeigen(st.reiterListe.length - 1);
      el('gp-ergebnis').innerHTML = '<div class="gp-erg"><div class="gp-herk" style="text-transform:uppercase;letter-spacing:1.4px;font-weight:600">' + ({ beauftragt: 'Beauftragt', bestellt: 'Bestellt' }[a.status] || 'Entwurf gespeichert')
        + (a.request_number ? ' · Nr. ' + esc(a.request_number) : '') + '</div><div class="gp-zahl" style="font-size:22px;margin:4px 0">' + (a.preis && a.preis.endpreis != null ? eurT(a.preis.endpreis) : 'Preis auf Anfrage') + '</div>'
        + '<p class="gp-herk" style="margin:0">' + (st.art === 'kpa' ? (a.status === 'bestellt' ? esc(st.ueber || 'Junker Immobilien') + ' hat deine Anfrage erhalten und nennt dir den Preis. Erst nach deiner Zusage geht das Gutachten an ' + MARKE + '.' : 'Du kannst den Entwurf später absenden.') : a.zahlart === 'vorkasse' && a.status === 'beauftragt' ? (a.zahlung === 'offen' ? '<span class="gp-zahlung-offen">Zahlung offen.</span> ' : '')
          + MARKE + ' schickt dir den Zahlungslink per E-Mail' + (a.zahlung_an ? ' an ' + esc(a.zahlung_an) : '') + '. Die Bearbeitung beginnt nach der Zahlung. Den Stand siehst du hier unter „Stand abrufen“.'
          : a.zahlart === 'vorkasse' && a.status === 'bestellt' ? 'Junker Immobilien hat deine Bestellung erhalten. Nach dem Absenden schickt dir ' + MARKE + ' den Zahlungslink per E-Mail.'
          : a.status === 'beauftragt' ? 'Der Auftrag ist bei ' + MARKE + ' eingegangen. Den Stand siehst du hier unter „Stand abrufen“. Die Rechnung kommt nach Erhalt des Gutachtens.' : a.status === 'bestellt' ? 'Junker Immobilien hat deine Bestellung erhalten und gibt sie an ' + MARKE + ' weiter. Die Rechnung kommt nach Erhalt des Gutachtens.' : 'Du kannst den Entwurf später beauftragen.') + '</p></div>';
      el('gp-ergebnis').scrollIntoView({ block: 'center', behavior: 'smooth' });
    }).catch(function (e) {
      if (e && e.data && e.data.request_id) st.rid = e.data.request_id;
      fehlerZeigen(e);
      (e && e.data && e.data.felder || []).forEach(function (x) {
        var m = /^kunde\.(\w+)$/.exec(x.path) || /^zustimmung\.(\w+)$/.exec(x.path);
        var box = m && document.querySelector('#gp-overlay [data-kunde="' + m[1] + '"], #gp-overlay [data-zust="' + m[1] + '"]');
        if (box) { box.querySelector('.gp-fehler').textContent = x.message; reiterZeigen(st.reiterListe.length - 1); }
      });
    }).then(function () { [knopf, ent].forEach(function (b) { if (b) b.disabled = false; }); knopf.textContent = st.fertig ? 'Schließen' : alt; });
  }

  function senden(absenden) {
    if (mitBestellung()) return auftragSenden(absenden);   /* v7540 · auch Gutachten Kaufpreisaufteilung (art kpa) */
    var knopf = el('gp-weiter'), ent = el('gp-entwurf');
    var data = lesen();
    [knopf, ent].forEach(function (b) { if (b) b.disabled = true; });
    var alt = knopf.textContent; knopf.textContent = st.art === 'lite' ? 'wird eingeschätzt …' : 'wird gesendet …';   /* kpa-lite: Ergebnis kommt später */
    var t0 = Date.now();
    var bestaetigt = st.art === 'voll' && !!(el('gp-kosten-ok') && el('gp-kosten-ok').checked);
    var hatDateien = st.felder.some(function (f) { return f.inputType === 'file'; });
    var p;
    if (!st.rid) {
      p = api('/anfragen', { method: 'POST', body: { art: st.art, objekt_id: objektId(), data: data, absenden: absenden && !hatDateien, kostenpflichtig_bestaetigt: bestaetigt } })
        .then(function (r) { st.rid = r.anfrage.request_id; st.gesendet = data; return r; });
    } else {
      p = api('/anfragen/' + encodeURIComponent(st.rid), { method: 'PATCH', body: { data: mitNull(st.gesendet, data) } })
        .then(function (r) { st.gesendet = data; return r; });
    }
    p.then(function (r) {
      if (!hatDateien && (!absenden || (r && r.anfrage && r.anfrage.status !== 'draft'))) return r;
      return dateienHochladen().then(function () {
        if (!absenden) return r;
        return api('/anfragen/' + encodeURIComponent(st.rid) + '/absenden', { method: 'POST', body: { kostenpflichtig_bestaetigt: bestaetigt } });
      });
    }).then(function (r) {
      fehlerZeigen(null);
      st.gesendet = data;
      ergebnisZeigen(r && r.anfrage, absenden, Date.now() - t0);
    }).catch(function (e) {
      if (e && e.data && e.data.request_id) st.rid = e.data.request_id;
      fehlerZeigen(e);
    }).then(function () { [knopf, ent].forEach(function (b) { if (b) b.disabled = false; }); knopf.textContent = st.fertig ? 'Schließen' : alt; });
  }

  /* Hauptzahl: unsere AfA (100 ÷ RND); die AfA von gutachten.org nur klein daneben (Marcel 16.11.2026) */
  function ergebnisKarte(a, ms) {
    var r = a.result || {}, jahre = rndJahre(r), unsere = unsereAfa(jahre);
    var partnerText = partnerAfaText(r, unsere);   /* v6910 */
    return '<div class="gp-erg"><div class="gp-herk" style="text-transform:uppercase;letter-spacing:1.4px;font-weight:600">Ersteinschätzung von ' + MARKE + (a.request_number ? ' · Nr. ' + esc(a.request_number) : '') + (a.umgebung === 'test' ? ' · Testumgebung' : '') + (ms ? ' · in ' + zahl(ms / 1000, 1) + ' s' : '') + '</div>'
      + '<div style="display:flex;gap:32px;flex-wrap:wrap;margin:6px 0 8px"><div><div class="gp-zahl">' + zahl(jahre) + ' Jahre</div><div class="gp-herk">' + esc(rndHerkunft(r)) + '</div></div>'
      + (unsere ? '<div><div class="gp-zahl">' + zahl(unsere, 2) + ' %</div><div class="gp-herk">jährliche AfA (100 ÷ ' + zahl(Math.round(jahre)) + ' Jahre)' + (partnerText ? '<br>' + esc(partnerText) : '') + '</div></div>' : '') + '</div>'
      + '<p class="gp-herk" style="margin:0 0 10px">Ersteinschätzung, kein Gutachten. Für einen eigenen AfA-Satz verlangt das Finanzamt ein Gutachten.</p>'
      + '<div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="gp-knopf" id="gp-uebernehmen">Als Restnutzungsdauer übernehmen</button>'
      + '<button type="button" class="gp-knopf gp-primaer" id="gp-zum-gutachten">Gutachten beauftragen →</button></div>'
      + '<p class="gp-herk" style="margin:8px 0 0">Das Gutachten erstellt ' + MARKE + ', beauftragt über ' + esc(st.ueber || 'Junker Immobilien') + '. Festpreis nach Wohnfläche, Preis vor dem Absenden.</p></div>';
  }
  function ergebnisZeigen(a, abgesendet, ms) {
    var box = el('gp-ergebnis'); if (!box || !a) return;
    if (abgesendet && a.status && a.status !== 'draft') st.fertig = true;
    reiterZeigen(st.reiterListe.length - 1);
    var r = a.result || {};
    /* v7540 · Ersteinschätzung Kaufpreisaufteilung: der Partner liefert kein Sofortergebnis (resultMode none). Was später zurückkommt,
       zeigt das Fenster ungedeutet (kein Feld erfunden). */
    if (st.art === 'kpa-lite') {
      box.innerHTML = '<div class="gp-erg"><div class="gp-herk" style="text-transform:uppercase;letter-spacing:1.4px;font-weight:600">' + (abgesendet ? 'Anfrage gestellt' : 'Entwurf gespeichert') + (a.request_number ? ' · Nr. ' + esc(a.request_number) : '') + (a.umgebung === 'test' ? ' · Testumgebung' : '') + '</div>'
        + '<p class="gp-herk" style="margin:4px 0 0">Stand: ' + esc(STATUS_TEXT[a.status] || a.status || '') + '. Die Ersteinschätzung zur Kaufpreisaufteilung erstellt ' + MARKE + '. ' + esc(st.ueber || 'Junker Immobilien') + ' meldet sich mit dem Ergebnis bei dir. Den Stand rufst du hier über „Stand abrufen“ ab.</p>'
        + rohHtml(a.result) + '</div>';
      box.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }
    if (st.art === 'lite') {
      if (rndJahre(r)) {
        box.innerHTML = ergebnisKarte(a, a.dauer_ms || ms);
        el('gp-uebernehmen').onclick = function () { uebernehmen(rndJahre(r), datum(a.updated_at || new Date()), rndZusatz(r)); };
        el('gp-zum-gutachten').onclick = function () { oeffnen('voll', { vorlage: st.gesendet || {} }); };
      } else {
        box.innerHTML = '<div class="gp-erg"><div class="gp-herk">Anfrage gestellt' + (a.request_number ? ' · Nr. ' + esc(a.request_number) : '') + '</div>'
          + '<div id="gp-warte">Die Ersteinschätzung liegt bei ' + MARKE + ' bereit und wird abgerufen …</div>'
          + '<button type="button" class="gp-knopf" id="gp-abrufen" style="margin-top:8px">Ergebnis abrufen</button></div>';
        var versuch = 0;
        var abrufen = function (vonHand) {
          api('/anfragen/' + encodeURIComponent(a.request_id || st.rid)).then(function (x) {
            var n = x.anfrage || {};
            if (rndJahre(n.result)) { ergebnisZeigen(n, true); return; }
            versuch++;
            if (!vonHand && versuch < 3) st.takt = setTimeout(function () { abrufen(false); }, 5000);
            else if (el('gp-warte')) el('gp-warte').textContent = 'Das Ergebnis ist noch nicht abrufbar (Stand: ' + (STATUS_TEXT[n.status] || n.status || '') + '). Bitte später „Ergebnis abrufen“, die Anfrage bleibt am Objekt gespeichert.';
          }).catch(function (e) { if (el('gp-warte')) el('gp-warte').textContent = A().neutral(e.message); });
        };
        el('gp-abrufen').onclick = function () { abrufen(true); };
        st.takt = setTimeout(function () { abrufen(false); }, 5000);
      }
      box.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }
    box.innerHTML = '<div class="gp-erg"><div class="gp-herk">' + (abgesendet ? 'Beauftragt' : 'Entwurf gespeichert') + (a.request_number ? ' · Nr. ' + esc(a.request_number) : '') + '</div>'
      + 'Stand: ' + esc(STATUS_TEXT[a.status] || a.status || '') + (a.umgebung === 'test' ? ' · Testumgebung' : '')
      + (a.attachments && a.attachments.length ? ' · ' + a.attachments.length + ' Unterlage(n)' : '') + '. Den Stand rufst du hier später über „Stand abrufen“ ab.</div>';
    box.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  /* v7540 · Rückmeldung des Partners zur Kaufpreisaufteilung: Format nicht festgelegt, deshalb ungedeutet als Liste (Schlüssel: Wert) */
  function rohHtml(res) {
    if (!res || typeof res !== 'object' || !Object.keys(res).length) return '';
    var zeilen = [];
    (function lauf(o, pre) { Object.keys(o).forEach(function (k) { var v = o[k], n = pre ? pre + '.' + k : k;
      if (v && typeof v === 'object' && !Array.isArray(v)) lauf(v, n); else zeilen.push(n + ': ' + (Array.isArray(v) ? JSON.stringify(v) : String(v))); }); })(res, '');
    return '<div class="gp-herk" style="margin-top:8px">Rückmeldung von ' + MARKE + ' (wie übermittelt)</div><div class="gp-roh">' + esc(zeilen.join('\n')) + '</div>';
  }
  function standAbrufen(rid, knopf) {
    if (knopf) { knopf.disabled = true; knopf.textContent = 'fragt ab …'; }
    api('/anfragen/' + encodeURIComponent(rid)).then(function (r) {
      var a = r.anfrage || {}, res = a.result || {};
      var zeile = knopf && knopf.closest('.gp-zeile');
      if (zeile) {
        var sp = zeile.querySelector('[data-gp="stat"]'); if (sp) sp.textContent = statText(a);
        if (istKpa(a.art)) { var alt = zeile.parentNode && zeile.parentNode.querySelector('[data-roh="' + rid + '"]'); if (alt) alt.remove(); var rh = rohHtml(res); if (rh) zeile.insertAdjacentHTML('afterend', '<div data-roh="' + esc(rid) + '">' + rh + '</div>'); }
        if (!istKpa(a.art) && rndJahre(res) && !zeile.querySelector('[data-gp="uebernehmen"]')) {
          var b = document.createElement('button'); b.type = 'button'; b.className = 'gp-knopf'; b.textContent = 'Als RND übernehmen';
          b.onclick = function () { uebernehmen(rndJahre(res), datum(a.updated_at), rndZusatz(res)); }; zeile.appendChild(b);
        }
      }
      if (knopf) knopf.textContent = 'aktuell';
    }).catch(function (e) { if (knopf) { knopf.textContent = 'Fehler'; knopf.title = A().neutral(e.message); } })
      .then(function () { if (knopf) knopf.disabled = false; });
  }

  /* Nur auf Klick: Ersteinschaetzung als eigene RND im Reiter Steuer (js/afa-eigen.js setzen(): 100 ÷ RND) */
  function uebernehmen(rnd, dat, zusatz) {
    var n = Math.round(Number(rnd));
    if (!(n >= 3 && n <= 200) || !window.DpAfaEigen || !DpAfaEigen.setzen) return;
    var ok = DpAfaEigen.setzen(n, 'Ersteinschätzung ' + MARKE + (dat ? ' vom ' + dat : '') + ' (' + (zusatz ? 'RND ' + n + ' Jahre, ' + zusatz + ', ' : '') + 'kein Gutachten)');   /* v6910 */
    if (ok) { schliessen(); if (typeof window.toast === 'function') window.toast('Restnutzungsdauer ' + n + ' Jahre übernommen. Für das Finanzamt braucht es ein Gutachten.'); }
  }

  window.DpGutachterpartner = { oeffnen: oeffnen, status: status, einbauen: einbauen, knoepfeIn: knoepfeIn, verfuegbar: verfuegbar, _mitNull: mitNull, _unsereAfa: unsereAfa, _rndJahre: rndJahre, _rndHerkunft: rndHerkunft, _partnerAfaText: partnerAfaText, _rndZusatz: rndZusatz, _zahlungText: zahlungText, _statText: statText, _REITER: REITER };
})();
