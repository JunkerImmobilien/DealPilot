'use strict';
/* W33-wl-token: Gold-Literale zeigen auf die Whitelabel-Ebene
   (var(--wl-<hex>, #<hex>)). Ohne Whitelabel greift der Fallback. */

/* ═══════════════════════════════════════════════════════════════
   DealPilot V160 — Deal-Aktion Tab (s8)

   Der 10. Tab. Zeigt 4 Aktions-Karten nach der Analyse:
     1. Bankanfrage             (Doc-Upload, KI-Vorprüfung, Versand)
     2. Finanzierungsbestätigung (kleinerer Doc-Set)
     3. Gutachten & Expertise   (Verkehrswert, RND, Sanierung)
     4. Beratung & Zweite Meinung (Schnell-Check + Termin via Stripe)

   Alle Anfragen werden:
     - an die in DealPilotConfig.dealAction.* hinterlegte E-Mail gesendet
     - mit Objektdaten (JSON) + PDF-Investmentanalyse + hochgeladenen
       Dokumenten als Attachments.
     - Submit: POST /api/deal-action/submit (FormData) → Fallback auf
       mailto: + Download-Bundle wenn Backend nicht erreichbar.

   Aktivierung: window.DealPilotDealAction.init() wird aus main.js gerufen.
═══════════════════════════════════════════════════════════════ */

window.DealPilotDealAction = (function() {

  // ───────────────────────── Helpers ─────────────────────────
  /* v5290f5 · Meldungen und Rückfragen im DealPilot-Design am Knopf (dp-bestaetigen.js) statt alert()/confirm() des Browsers.
     Rückfall auf den Browser nur, wenn das Modul fehlt. */
  function _daHinweis(t) { if (window.DpBestaetigen) return window.DpBestaetigen.hinweis(String(t)); window.alert(t); return Promise.resolve(); }
  function _daFrage(o) { if (window.DpBestaetigen) return window.DpBestaetigen.frage(o); return Promise.resolve(window.confirm(o.text)); }
  function $(id)        { return document.getElementById(id); }
  function val(id)      { var e = $(id); return e ? (e.value || '').trim() : ''; }
  function num(id)      {
    var v = val(id);
    if (!v) return 0;
    return (typeof parseDe === 'function') ? parseDe(v) : (parseFloat(v.replace(',', '.')) || 0);
  }
  function fmtEur(n)    { return (n || 0).toLocaleString('de-DE', {maximumFractionDigits: 0}) + ' €'; }
  function fmtNum(n,d)  { return (n || 0).toLocaleString('de-DE', {minimumFractionDigits: d||0, maximumFractionDigits: d||0}); }
  function esc(s)       { return String(s||'').replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }

  // V63.75: SVG-Icon-Helper (statt Emojis) — nutzt window.Icons aus icons.js
  function ico(name, size) {
    size = size || 18;
    if (window.Icons && typeof window.Icons[name] === 'function') {
      try { return window.Icons[name]({ size: size }); } catch (e) {}
    }
    return '';
  }

  function cfg() {
    var base = (window.DealPilotConfig && window.DealPilotConfig.dealAction) || {};
    // V193: Bei Pro-Plan User-Custom-Routing einblenden
    return _v193ApplyProOverride(base);
  }
  
  // V193: Pro-User-Override für cfg() — liest aus Settings.get()
  function _v193ApplyProOverride(base) {
    try {
      // Plan-Check
      var isPro = false;
      /* v1081-planfamilie: war === 'pro' und sperrte den Partner aus */
      var _p = window.DealPilotConfig && window.DealPilotConfig.pricing;
      if (_p && typeof _p.isProOrAbove === 'function') {
        isPro = _p.isProOrAbove();
      } else if (_p && typeof _p.currentKey === 'function') {
        var _k = _p.currentKey(); isPro = (_k === 'pro' || _k === 'partner');
      }
      if (!isPro) return base;
      
      // Settings holen
      var s = (typeof Settings !== 'undefined' && Settings.get) ? Settings.get() : {};
      
      // Deep-Clone von base damit wir nicht den Original-Config mutieren
      var c = JSON.parse(JSON.stringify(base));
      var defaultEmail = s.pdf_email || (c.brand && c.brand.centralEmail) || 'info@dealpilot.immo';
      
      // Brand-Name (für Submit-Buttons "An [Firma] senden")
      if (s.user_company) {
        if (!c.brand) c.brand = {};
        c.brand.name = s.user_company;
        c.brand.centralEmail = defaultEmail;
        if (s.pdf_website) c.brand.website = s.pdf_website;
      }
      
      // Bank-Partner Override
      if (!c.bankPartner) c.bankPartner = {};
      if (s.branding_bank_name) c.bankPartner.name = s.branding_bank_name;
      else if (s.user_company) c.bankPartner.name = s.user_company + ' — Finanzierung';
      
      if (s.branding_email_bank) {
        c.bankPartner.email = s.branding_email_bank;
      } else {
        c.bankPartner.email = defaultEmail;
      }
      
      if (s.branding_email_fb) {
        c.bankPartner.fbEmail = s.branding_email_fb;
      } else if (s.branding_email_bank) {
        c.bankPartner.fbEmail = s.branding_email_bank;
      } else {
        c.bankPartner.fbEmail = defaultEmail;
      }
      
      // Expert (Gutachten)
      if (!c.expert) c.expert = {};
      if (s.user_company) c.expert.name = s.user_company;
      if (s.branding_email_expert) c.expert.email = s.branding_email_expert;
      else c.expert.email = defaultEmail;
      
      // Consult (Beratung)
      if (!c.consult) c.consult = {};
      if (s.user_company) c.consult.name = s.user_company;
      if (s.branding_email_consult) c.consult.email = s.branding_email_consult;
      else c.consult.email = defaultEmail;
      if (s.branding_consult_price && !isNaN(parseFloat(s.branding_consult_price))) {
        c.consult.price60 = parseFloat(s.branding_consult_price);
      }
      
      // Calendly
      if (!c.calendly) c.calendly = {};
      if (s.branding_calendly_url) c.calendly.url = s.branding_calendly_url;
      
      return c;
    } catch(e) {
      console.warn('[v193] cfg-override failed:', e);
      return base;
    }
  }

  // V63.75: Brand-Empfänger / Webseite zentral abrufen
  function brand() {
    var c = cfg();
    return (c.brand) || { name: 'Junker Immobilien', website: 'https://www.junker-immobilien.io', centralEmail: 'info@dealpilot.immo' };
  }
  
  // V192: Helper für aktuellen Firmennamen (aus Branding) — fallback Junker
  function _brandCompany() {
    try {
      var b = (window.DealPilotConfig && window.DealPilotConfig.branding && window.DealPilotConfig.branding.get)
        ? window.DealPilotConfig.branding.get()
        : null;
      if (b && b.company) return b.company;
    } catch(e) {}
    return 'Junker Immobilien';
  }

  // V63.75: Aktueller Plan-Key (für bankExport-Anhang)
  function currentPlanKey() {
    try {
      if (window.DealPilotConfig && window.DealPilotConfig.pricing
          && typeof window.DealPilotConfig.pricing.currentKey === 'function') {
        return (window.DealPilotConfig.pricing.currentKey() || '').toLowerCase();
      }
    } catch (e) {}
    return 'free';
  }
  function planAllowsBankExport() {
    var c = cfg();
    var allowed = (c.bankExportPlans || []).map(function(p){ return String(p).toLowerCase(); });
    return allowed.indexOf(currentPlanKey()) >= 0;
  }

  // Sammelt alle relevanten Objektdaten für die Anfrage
  function collectObjectData() {
    var addrParts = [val('str'), val('hnr')].filter(Boolean).join(' ');
    var addrLine  = [val('plz'), val('ort')].filter(Boolean).join(' ');
    var fullAddr  = [addrParts, addrLine].filter(Boolean).join(', ');

    var kpiDscr = $('kpi-dscr'), kpiLtv = $('kpi-ltv');

    // V63.75: Finanzierungsdaten aus Tab "Finanzierung" extrahieren (best-effort)
    var zinsBdg = num('zinsbindung') || 0;
    var tilg    = num('tilgung')     || 0;
    var sollzins= num('sollzins')    || 0;
    var darlehen= 0;
    try {
      var kp = num('kp'), ek = num('ek');
      // FESH = optional, falls nicht da → grobe Schätzung 8%
      var fesh = num('fesh') || (kp * 0.08);
      darlehen = Math.max(0, kp + fesh - ek);
    } catch (e) {}

    return {
      meta: {
        version:    'DealPilot V63.75',
        timestamp:  new Date().toISOString(),
        kuerzel:    val('kuerzel') || ''
      },
      objekt: {
        adresse:     fullAddr,
        plz:         val('plz'),
        ort:         val('ort'),
        strasse:     val('str'),
        hausnummer:  val('hnr'),
        objektart:   val('objart'),
        wohnflaeche: num('wfl'),
        baujahr:     val('baujahr'),
        ausstattung: val('ausst'),
        kaufdatum:   val('kaufdat'),
        these:       val('thesis'),
        risiken:     val('risiken')
      },
      finanz: {
        kaufpreis:    num('kp'),
        eigenkapital: num('ek'),
        // V63.75: Finanzierungsdaten
        darlehen:     darlehen,
        sollzins:     sollzins,
        tilgung:      tilg,
        zinsbindung:  zinsBdg
      },
      kennzahlen: {
        dscr: kpiDscr ? kpiDscr.textContent : '—',
        ltv:  kpiLtv  ? kpiLtv.textContent  : '—'
      }
    };
  }

  // ────────────────────── V104: Deal-Won-Status ──────────────────────
  function isDealWon() {
    var el = document.getElementById('_deal_won_state');
    if (el) return el.value === 'true';
    return false;
  }
  function setDealWon(won, propagate) {
    // Wert in hidden Input und State persistieren
    var el = document.getElementById('_deal_won_state');
    if (el) el.value = won ? 'true' : 'false';
    var atEl = document.getElementById('_deal_won_at_state');
    var nowIso = new Date().toISOString();
    if (atEl) atEl.value = won ? nowIso : '';

    // UI-Update (Stern, Text, Badge)
    refreshDealWonUI();

    // Auto-save triggern damit der Won-Status sofort persistiert wird
    if (propagate !== false) {
      if (typeof saveObj === 'function') {
        try { saveObj(true); } catch(e) { console.warn('[V104] auto-save fail:', e); }
      }
    }
  }
  function refreshDealWonUI() {
    // V323-init-status: card-Check unschaedlich machen.
    // da-won-card existiert in der neuen Tile-UI nicht mehr — fruehzeitiges return
    // hat verhindert dass updateStatusUI fuer die Tiles aufgerufen wurde.
    var won = isDealWon();
    var card = document.getElementById('da-won-card');
    // (Won-Card-Code lebt nur wenn card existiert — Tile-Sync laeuft trotzdem)
    if (card) card.classList.toggle('da-won-active', won);
    var star = document.getElementById('da-won-star');
    if (star) star.innerHTML = won
      ? '<svg width="32" height="32" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>'
      : '<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>';
    var label = document.getElementById('da-won-label');
    if (label) label.textContent = won ? 'Zuschlag erhalten' : 'Noch kein Zuschlag';
    var sub = document.getElementById('da-won-sub');
    if (sub) sub.textContent = won
      ? 'Dieses Objekt erscheint im Track Record und Bankexport (Standard).'
      : 'Klicke auf den Stern wenn du den Zuschlag bekommen hast.';
    // Sidebar-Card neu rendern (zeigt das Won-Badge)
    if (typeof renderSaved === 'function') {
      try { renderSaved({_immediate: true}); } catch(e) {}
    }
    // V322-refresh-status-tiles + V323-init-status:
    // auch die 3-Tile-Statusanzeige synchronisieren. _deal_lost prio.
    try {
      var lostEl2 = document.getElementById('_deal_lost_state');
      var lost2 = lostEl2 ? (lostEl2.value === 'true') : false;
      // Fallback auf _currentObjData wenn Hidden-Input nicht gesetzt
      if (!lost2 && !won && window._currentObjData) {
        lost2 = !!window._currentObjData._deal_lost;
      }
      var status2 = lost2 ? 'lost' : (won ? 'won' : 'open');
      updateStatusUI(status2);
    } catch(e) {}
  }
  // ───────────────────── V138: RND-Empfehlung ────────────────────
  // Berechnet RND auf Basis der aktuellen Objekt-Eingaben und zeigt eine
  // Empfehlungs-Karte, wenn das Gutachten lohnend ist (Amortisation < 2 J.,
  // signifikante Steuer-Ersparnis).
  function renderRndRecommendation() {
    // Nur wenn RND-Module verfügbar
    if (typeof DealPilotRND === 'undefined' || !DealPilotRND.calcAll || !DealPilotRND.calcAfaVergleich) {
      return '';
    }

    // Aktuelle Objekt-Eingaben aus den Form-Feldern lesen
    var baujahr = num('input-baujahr');
    var kp = num('input-kp');
    var gebAntPct = num('input-geb-ant') || 75;
    var afaSatzPct = num('input-afa-satz') || 2;
    var kaufdatum = val('input-kaufdatum');
    var sanstand = num('input-sanstand') || 3;
    var objektTyp = val('input-objekt-typ') || 'mfh';

    // V139: Wenn Daten fehlen → Hinweis-Banner mit Sprung zum Objekt-Tab
    if (!baujahr || baujahr < 1800) {
      // KP da aber kein Baujahr → eindeutige Lücke
      if (kp && kp >= 50000) {
        return [
          '<div class="da-rnd-banner-info" style="margin:14px 0;background:#fff8e8;border:1px solid var(--wl-c9a84c, #C9A84C);border-radius:8px;padding:14px 18px;">',
          '  <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">',
          '    <div style="font-family:Cormorant Garamond,serif;font-size:16px;font-weight:600;color:#2A2727;">RND-Analyse möglich, Baujahr fehlt</div>',
          '    <button type="button" class="da-cta-mini" style="background:transparent;border:1px solid var(--wl-c9a84c, #C9A84C);color:var(--wl-c9a84c, #C9A84C);padding:5px 14px;border-radius:3px;font-size:12px;cursor:pointer;font-family:inherit" onclick="DealPilotDealAction.gotoObjektTab()">→ Objekt-Tab öffnen</button>',
          '  </div>',
          '  <div style="margin-top:6px;font-size:12px;color:#7A7370;line-height:1.5">',
          '    Mit Baujahr kann DealPilot prüfen, ob ein Restnutzungsdauer-Gutachten den AfA-Hebel erhöht, bei Objekten >40 J. oft sehr lohnend.',
          '  </div>',
          '</div>'
        ].join('');
      }
      return '';  // Daten unvollständig
    }

    if (!kp || kp < 50000) return '';

    var heute = new Date().getFullYear();
    var alter = heute - baujahr;
    if (alter < 15) return '';  // bei jungen Objekten lohnt RND-Gutachten i.d.R. nicht

    var gebAnteilEur = kp * (gebAntPct / 100);

    // RND-Berechnung
    var rndJahre = 0;
    try {
      var typId = (typeof DealPilotRND_GND !== 'undefined' && DealPilotRND_GND.suggestFromObjectType)
        ? DealPilotRND_GND.suggestFromObjectType(objektTyp) : 'mfh';
      var gnd = (typeof DealPilotRND_GND !== 'undefined' && DealPilotRND_GND.getDefault)
        ? DealPilotRND_GND.getDefault(typId) : 80;
      var gewerke = sanstand <= 2 ? { fenster: 'erneuert', dach: 'erneuert', heizung: 'erneuert' }   /* v2943: saniert = erneuert */
                  : sanstand === 3 ? { fenster: 'standard', dach: 'standard', heizung: 'standard' }
                  : { fenster: 'veraltet', dach: 'veraltet', heizung: 'veraltet' };

      /* ── v2075 · DIE ACHT FELDER SCHLAGEN DEN SANIERUNGSSTAND ──────────
         HIER STAND `modPoints: sanstand <= 2 ? 6 : (sanstand === 3 ? 3 : 0)`.
         Diese Ableitung kennt genau drei Werte - 6, 3 und 0 - und Anlage 2
         kennt 0 bis 20. Gemessen am 10.10.2026 bei GND 80 und Alter 50:
         ein voll modernisiertes Objekt bekam hier 6 Punkte und damit 36,83
         Jahre statt 56,00 - **19,17 Jahre zu wenig**.

         Dieser Block baut nur einen HINWEIS ("lohnt ein RND-Gutachten?"),
         also muss die Zahl nicht gutachterlich sein. Aber sie darf dem
         Wizard nicht WIDERSPRECHEN: wer hier 36 liest und im Wizard 56
         bekommt, traut keinem von beiden mehr.

         Darum: stehen die acht `mod_*`-Felder des Reiters Objekt gefuellt
         da, zaehlen sie - ueber dieselbe Kernfunktion wie ueberall sonst.
         Nur wenn dort nichts steht, bleibt `sanstand` der Rueckfall, und
         das ist dann auch ehrlich: eine Abschaetzung aus einem
         Sammelfeld. */
      var modPts = null;
      try {
        var modFelder = {}, modGefuellt = false;
        ['dach', 'fenster', 'leitungen', 'heizung', 'aussenwand',
         'baeder', 'innenausbau', 'grundriss'].forEach(function (k) {
          var e = document.getElementById('mod_' + k);
          var v = e ? String(e.value || '').trim() : '';
          modFelder[k] = v;
          if (v && v !== 'Keine/Nie') modGefuellt = true;
        });
        var gespeichert = parseInt((document.getElementById('mod_punkte') || {}).value, 10);
        if (!isNaN(gespeichert) && gespeichert > 0) modPts = Math.min(20, gespeichert);
        else if (modGefuellt && DealPilotRND.punkteAusMod) modPts = DealPilotRND.punkteAusMod(modFelder).total;
      } catch (e) { /* kein DOM-Zugriff -> Rueckfall unten */ }
      if (modPts == null) modPts = sanstand <= 2 ? 6 : (sanstand === 3 ? 3 : 0);

      var rndRes = DealPilotRND.calcAll({
        baujahr: baujahr,
        stichtag: heute + '-01-01',
        gnd: gnd,
        modPoints: modPts,
        gewerkeBewertung: gewerke
      });
      rndJahre = rndRes.final_rnd;
    } catch (e) {
      return '';
    }

    if (!rndJahre || rndJahre >= 45) return '';  // kein RND-Hebel

    // Vergleichs-Rechnung
    var grenz = (typeof Tax !== 'undefined' && Tax.calcGrenzsteuersatz)
      ? ((typeof window._dpZveFuerJahr === 'function' && Tax.grenzsatzGesamt) ? Tax.grenzsatzGesamt(window._dpZveFuerJahr().zve) : Tax.calcGrenzsteuersatz(60000)) : 0.42;
    var rndCmp;
    try {
      rndCmp = DealPilotRND.calcAfaVergleich({
        gebaeudeanteil: gebAnteilEur,
        rnd: rndJahre,
        grenzsteuersatz: grenz,
        standardAfaSatz: afaSatzPct / 100,
        gutachterkosten: 1000,
        abzinsung: 0.03,
        haltedauer: (window.State && State.btj > 0) ? State.btj : undefined,   /* v3402: Vorteil bis zum Verkauf (Betrachtungszeitraum) */
        verkaufSteuerpflichtig: (window.DealPilotMandanten && DealPilotMandanten.steuerParameter && DealPilotMandanten.steuerParameter()) ? true : undefined
      });
    } catch (e) { return ''; }

    if (!rndCmp || !rndCmp.valid) return '';
    var amortJahre = rndCmp.steuerersparnis_jahr > 0
      ? rndCmp.gutachterkosten / rndCmp.steuerersparnis_jahr : null;
    var afaSteigerungPct = rndCmp.afa_standard.satz_pct > 0
      ? ((rndCmp.afa_kurz.satz_pct / rndCmp.afa_standard.satz_pct) - 1) * 100 : 0;

    // Nur empfehlen wenn ROI klar positiv (Amortisation < 2 J.)
    if (rndCmp.ampel === 'rot' || (amortJahre && amortJahre > 2)) return '';

    var ampelColor = rndCmp.ampel === 'gruen' ? '#2A9A5A' : 'var(--wl-c9a84c, #C9A84C)';
    var ampelLabel = rndCmp.ampel === 'gruen' ? 'STARK EMPFOHLEN' : 'EMPFOHLEN';

    return [
      '<div class="da-rnd-banner" style="margin:14px 0;background:#FAF6E8;border:2px solid ' + ampelColor + ';border-radius:8px;padding:16px 20px;">',
      '  <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap">',
      '    <div style="flex-shrink:0;background:' + ampelColor + ';color:#fff;padding:4px 10px;border-radius:4px;font-size:10px;font-weight:700;letter-spacing:0.8px;">' + ampelLabel + '</div>',
      '    <div style="font-family:Cormorant Garamond,serif;font-size:18px;font-weight:600;color:#2A2727;">Restnutzungsdauer-Gutachten lohnt sich für dieses Objekt</div>',
      '  </div>',
      '  <div style="margin-top:12px;display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:14px;">',
      '    <div><div style="font-size:10px;font-weight:700;color:var(--wl-c9a84c, #C9A84C);letter-spacing:0.6px">AfA-STEIGERUNG</div><div style="font-family:Cormorant Garamond,serif;font-size:24px;font-weight:600;color:#2A2727;">+' + Math.round(afaSteigerungPct) + ' %</div></div>',
      '    <div><div style="font-size:10px;font-weight:700;color:var(--wl-c9a84c, #C9A84C);letter-spacing:0.6px">STEUER-ERSPARNIS/J</div><div style="font-family:Cormorant Garamond,serif;font-size:24px;font-weight:600;color:#2A2727;">' + fmtEur(rndCmp.steuerersparnis_jahr) + '</div></div>',
      '    <div><div style="font-size:10px;font-weight:700;color:var(--wl-c9a84c, #C9A84C);letter-spacing:0.6px">GUTACHTER-KOSTEN</div><div style="font-family:Cormorant Garamond,serif;font-size:24px;font-weight:600;color:#2A2727;">' + fmtEur(rndCmp.gutachterkosten) + '</div></div>',
      '    <div><div style="font-size:10px;font-weight:700;color:var(--wl-c9a84c, #C9A84C);letter-spacing:0.6px">AMORTISATION</div><div style="font-family:Cormorant Garamond,serif;font-size:24px;font-weight:600;color:#2A2727;">' + (amortJahre ? amortJahre.toFixed(1).replace('.', ',') + ' J.' : '–') + '</div></div>',
      '    <div><div style="font-size:10px;font-weight:700;color:var(--wl-c9a84c, #C9A84C);letter-spacing:0.6px">BARWERT GESAMT</div><div style="font-family:Cormorant Garamond,serif;font-size:24px;font-weight:600;color:#2A2727;">' + fmtEur(rndCmp.netto_vorteil) + '</div></div>',
      '  </div>',
      '  <div style="margin-top:14px;display:flex;gap:10px;flex-wrap:wrap;align-items:center">',
      '    <button type="button" class="da-cta" style="background:#2A2727;color:#fff;border:none;padding:10px 18px;border-radius:4px;font-size:13px;font-weight:600;cursor:pointer;font-family:inherit" onclick="DealPilotDealAction.openExpertWithRnd()">Gutachten direkt anfragen</button>',
      '    <span style="font-size:12px;color:#7A7370">Springt zur Anfrage-Maske mit RND-Gutachten vorausgewählt.</span>',
      '  </div>',
      '  <div style="margin-top:10px;font-size:11px;color:#7A7370;line-height:1.5">',
      '    <strong>Berechnungs­basis:</strong> §7 Abs. 4 Satz 2 EStG. Baujahr ' + baujahr + ' (Alter ' + alter + ' J.), berechnete RND ' + Math.round(rndJahre) + ' J., neuer AfA-Satz ' + rndCmp.afa_kurz.satz_pct.toFixed(2).replace('.', ',') + ' % statt Standard ' + rndCmp.afa_standard.satz_pct.toFixed(2).replace('.', ',') + ' %. Annahme Grenzsteuersatz ' + Math.round(grenz * 100) + ' %. Barwert der vorgezogenen AfA bis ' + (rndCmp.haltedauer_vorgabe ? 'zum Ende beider Abschreibungen' : 'zum Verkauf nach ' + rndCmp.haltedauer + ' Jahren') + (rndCmp.verkauf_steuerpflichtig ? ', abzüglich der Steuer auf die Mehr-AfA beim steuerpflichtigen Verkauf' : '') + ' (3 % Abzinsung).',
      '  </div>',
      '</div>'
    ].join('');
  }

  // ───────────────────── V139: KP-Aufteilung-Empfehlung ─────────
  // Zeigt einen Banner wenn die Kaufpreis-Aufteilung Grund/Boden vs. Gebäude
  // suboptimal ist. Erfordert: Kaufpreis, Gebäudeanteil, Bodenrichtwert
  // (oder Wohnfläche für Schätzung).
  function renderKpAufteilungBanner() {
    var kp = num('input-kp');
    var gebAntPct = num('input-geb-ant');
    var grenz_input = num('input-grenz');
    var bodenrichtwert = num('input-bodenrichtwert');  // optional
    var grundstueckGroesse = num('input-grundstueck-flaeche');  // optional

    // Voraussetzung: KP + Gebäudeanteil
    if (!kp || kp < 50000) return '';
    if (!gebAntPct) return '';

    // Wenn Gebäudeanteil bereits hoch ist (>=85%) → kein Hebel
    if (gebAntPct >= 85) return '';

    // Wenn Gebäudeanteil ungewöhnlich niedrig (<60%) → besonders relevant
    var ampelColor = gebAntPct < 65 ? '#C94C4C'
                    : gebAntPct < 75 ? 'var(--wl-c9a84c, #C9A84C)' : '#2A9A5A';
    var ampelLabel = gebAntPct < 65 ? 'DRINGEND PRÜFEN'
                    : gebAntPct < 75 ? 'OPTIMIERUNG MÖGLICH' : 'OK, KLEINE OPTIMIERUNG MÖGLICH';

    // Hebel-Berechnung
    var aktBasis = kp * gebAntPct / 100;
    var optBasis = kp * 85 / 100;
    var diffBasis = optBasis - aktBasis;
    var afaSatz = num('input-afa-satz') || 2;
    var mehrAfaJahr = diffBasis * afaSatz / 100;
    var grenz = grenz_input ? grenz_input / 100
              : (typeof Tax !== 'undefined' && Tax.calcGrenzsteuersatz)
                ? ((typeof window._dpZveFuerJahr === 'function' && Tax.grenzsatzGesamt) ? Tax.grenzsatzGesamt(window._dpZveFuerJahr().zve) : Tax.calcGrenzsteuersatz(60000)) : 0.42;
    var mehrSteuerJahr = mehrAfaJahr * grenz;
    var mehrSteuer50J = mehrSteuerJahr * 50;

    // Zu wenig Hebel? Banner ausblenden
    if (mehrSteuerJahr < 50) return '';

    // Daten-Verfügbarkeits-Check
    var datenStatus = '';
    var fehltSprung = '';
    if (!bodenrichtwert && !grundstueckGroesse) {
      datenStatus = '<div style="margin-top:10px;padding:10px 12px;background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 10%, transparent);border-radius:4px;font-size:12px;color:#7A7370;line-height:1.5">' +
        '<strong style="color:#2A2727">Hinweis:</strong> Für eine präzise Argumentation gegenüber dem Finanzamt fehlen Bodenrichtwert und Grundstücks­fläche. Diese im Objekt-Tab unter "Erweiterte Angaben" pflegen, dann kann auch eine konkrete BMF-konforme Aufteilung vorgeschlagen werden.';
      fehltSprung = '<button type="button" class="da-cta-mini" style="background:transparent;border:1px solid var(--wl-c9a84c, #C9A84C);color:var(--wl-c9a84c, #C9A84C);padding:4px 10px;margin-left:8px;border-radius:3px;font-size:11px;cursor:pointer" onclick="DealPilotDealAction.gotoObjektTab()">→ Objekt-Tab öffnen</button>';
      datenStatus = datenStatus.replace('</div>', fehltSprung + '</div>');
    }

    return [
      '<div class="da-kpa-banner" style="margin:14px 0;background:#FAF6E8;border:2px solid ' + ampelColor + ';border-radius:8px;padding:16px 20px;">',
      '  <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap">',
      '    <div style="flex-shrink:0;background:' + ampelColor + ';color:#fff;padding:4px 10px;border-radius:4px;font-size:10px;font-weight:700;letter-spacing:0.8px;">' + ampelLabel + '</div>',
      '    <div style="font-family:Cormorant Garamond,serif;font-size:18px;font-weight:600;color:#2A2727;">Kaufpreis-Aufteilung Grund/Boden vs. Gebäude</div>',
      '  </div>',
      '  <div style="margin-top:6px;font-size:13px;color:#7A7370;line-height:1.5">',
      '    Aktuell ' + gebAntPct + ' % Gebäudeanteil. Mit Bodenrichtwert-Argumentation oder Sachverständigen-Gutachten lässt sich i.d.R. <strong>85 %</strong> ansetzen, höherer Anteil = mehr AfA-Basis = weniger Steuer über die ganze Halte­dauer.',
      '  </div>',
      '  <div style="margin-top:12px;display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:14px;">',
      '    <div><div style="font-size:10px;font-weight:700;color:var(--wl-c9a84c, #C9A84C);letter-spacing:0.6px">DIFFERENZ AfA-BASIS</div><div style="font-family:Cormorant Garamond,serif;font-size:24px;font-weight:600;color:#2A2727;">' + fmtEur(diffBasis) + '</div></div>',
      '    <div><div style="font-size:10px;font-weight:700;color:var(--wl-c9a84c, #C9A84C);letter-spacing:0.6px">MEHR STEUER/JAHR</div><div style="font-family:Cormorant Garamond,serif;font-size:24px;font-weight:600;color:#2A2727;">' + fmtEur(mehrSteuerJahr) + '</div></div>',
      '    <div><div style="font-size:10px;font-weight:700;color:var(--wl-c9a84c, #C9A84C);letter-spacing:0.6px">ÜBER 50 JAHRE</div><div style="font-family:Cormorant Garamond,serif;font-size:24px;font-weight:600;color:#2A2727;">' + fmtEur(mehrSteuer50J) + '</div></div>',
      '    <div><div style="font-size:10px;font-weight:700;color:var(--wl-c9a84c, #C9A84C);letter-spacing:0.6px">GRENZSTEUER-ANNAHME</div><div style="font-family:Cormorant Garamond,serif;font-size:24px;font-weight:600;color:#2A2727;">' + Math.round(grenz * 100) + ' %</div></div>',
      '  </div>',
      '  <div style="margin-top:14px;display:flex;gap:10px;flex-wrap:wrap;align-items:center">',
      '    <button type="button" class="da-cta" style="background:#2A2727;color:#fff;border:none;padding:10px 18px;border-radius:4px;font-size:13px;font-weight:600;cursor:pointer;font-family:inherit" onclick="DealPilotDealAction.openExpertWithGutachten()">Gutachten zur Aufteilung anfragen</button>',
      '    <span style="font-size:12px;color:#7A7370">Verkehrswert-Gutachten mit getrennter Ausweisung Grund/Boden vs. Gebäude, argumentations-fest gegenüber Finanzamt.</span>',
      '  </div>',
      datenStatus,
      '  <div style="margin-top:10px;font-size:11px;color:#7A7370;line-height:1.5">',
      '    <strong>Rechtliche Basis:</strong> §6 Abs. 1 Nr. 1 EStG i.V.m. BMF-Aufteilungs-Hilfe. Standardmäßig 75/25 oder 80/20, mit Argumentation und Gutachten 85/15+ möglich. BFH-Urteil IX R 26/19: Aufteilung im Notarvertrag verbindlich, wenn nicht offensichtlich falsch.',
      '  </div>',
      '</div>'
    ].join('');
  }


  // V252-01: Bankgespräch-Vorbereiten-Card
  function renderBankgespraechCard() {
    return [
      '<div class="da-bank-card">',
      '  <div class="da-bank-head">',
      '    <div class="da-bank-title">Bankgespräch vorbereiten</div>',
      '    <div class="da-bank-sub">Alle Unterlagen griffbereit haben, das spart Termine und stärkt deine Verhandlungsposition.</div>',
      '  </div>',
      '  <div class="da-bank-cols">',
      '    <div class="da-bank-col">',
      '      <div class="da-bank-col-title">Persönliche Unterlagen</div>',
      '      <ul class="da-bank-list">',
      '        <li>Personalausweis / Reisepass (Kopie)</li>',
      '        <li>Letzte 3 Gehaltsabrechnungen</li>',
      '        <li>Steuerbescheide der letzten 2 Jahre</li>',
      '        <li>SCHUFA-Selbstauskunft (max. 3 Monate)</li>',
      '        <li>Vermögenswerte und Verbindlichkeiten</li>',
      '      </ul>',
      '    </div>',
      '    <div class="da-bank-col">',
      '      <div class="da-bank-col-title">Objekt-Unterlagen</div>',
      '      <ul class="da-bank-list">',
      '        <li>Exposé / Verkaufsanzeige</li>',
      '        <li>Aktueller Grundbuchauszug</li>',
      '        <li>Wohnflächenberechnung</li>',
      '        <li>Letzte Nebenkostenabrechnungen</li>',
      '        <li>Bei WEG: Teilungserklärung + Protokolle</li>',
      '      </ul>',
      '    </div>',
      '  </div>',
      '  <div class="da-bank-pdf-row">',
      '    <div class="da-bank-pdf-text">',
      '      <div class="da-bank-pdf-title">DealPilot Investment-PDF</div>',
      '      <div class="da-bank-pdf-desc">Kaufpreis, Finanzierungsstruktur, Cashflow, Rendite, Risiken, bank-fertig aufbereitet.</div>',
      '    </div>',
      '    <button type="button" class="da-bank-pdf-btn" onclick="if(typeof exportPDF===\'function\')exportPDF()">',
      '      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" style="margin-right:8px;vertical-align:-3px"><path d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z"/></svg>',
      '      Investment-PDF generieren',
      '    </button>',
      '  </div>',
      '</div>'
    ].join('');
  }

  function renderWonCard() {
    // V322-status-tiles: Drei grosse Icon-Tiles statt Buttons.
    // Icons ~64px, Active-Highlight mit Farb-Glow (gelb/gruen/rot).
    var icoOpen = '<svg viewBox="0 0 24 24" width="56" height="56" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9.879 7.519c1.171-1.025 3.071-1.025 4.242 0 1.172 1.025 1.172 2.687 0 3.712-.203.179-.43.326-.67.442-.745.361-1.45.999-1.45 1.827v.5"/><circle cx="12" cy="17" r="0.5" fill="currentColor"/></svg>';
    var icoWon = '<svg viewBox="0 0 24 24" width="56" height="56" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6.633 10.5c.806 0 1.533-.446 2.031-1.08a9.041 9.041 0 0 1 2.861-2.4c.723-.384 1.35-.956 1.653-1.715a4.498 4.498 0 0 0 .322-1.672V3a.75.75 0 0 1 .75-.75A2.25 2.25 0 0 1 16.5 4.5c0 1.152-.26 2.243-.723 3.218-.266.558.107 1.282.725 1.282h3.126c1.026 0 1.945.694 2.054 1.715.045.422.068.85.068 1.285a11.95 11.95 0 0 1-2.649 7.521c-.388.482-.987.729-1.605.729H13.48c-.483 0-.964-.078-1.423-.23l-3.114-1.04a4.501 4.501 0 0 0-1.423-.23H5.904M14.25 9h2.25M5.904 18.75c.083.205.173.405.27.602.197.4-.078.898-.523.898h-.908c-.889 0-1.713-.518-1.972-1.368a12 12 0 0 1-.521-3.507c0-1.553.295-3.036.831-4.398C3.387 10.203 4.167 9.75 5 9.75h1.053c.472 0 .745.556.5.96a8.958 8.958 0 0 0-1.302 4.665c0 1.194.232 2.333.654 3.375Z"/></svg>';
    var icoLost = '<svg viewBox="0 0 24 24" width="56" height="56" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M7.498 15.25H4.372c-1.026 0-1.945-.694-2.054-1.715a12.137 12.137 0 0 1-.068-1.285c0-2.848.992-5.464 2.649-7.521C5.287 4.247 5.886 4 6.504 4h4.016a4.5 4.5 0 0 1 1.423.23l3.114 1.04a4.5 4.5 0 0 0 1.423.23h1.294M7.498 15.25c.618 0 .991.724.725 1.282A7.471 7.471 0 0 0 7.5 19.75 2.25 2.25 0 0 0 9.75 22a.75.75 0 0 0 .75-.75v-.633c0-.573.11-1.14.322-1.672.304-.76.93-1.33 1.653-1.715a9.04 9.04 0 0 0 2.86-2.4c.498-.634 1.226-1.08 2.032-1.08h.384m-10.253 1.5H9.7m8.075-9.75c.01.05.027.1.05.148.593 1.2.925 2.55.925 3.977 0 1.487-.36 2.89-.999 4.125m.023-8.25c-.076-.365.183-.75.575-.75h.908c.889 0 1.713.518 1.972 1.368.339 1.11.521 2.287.521 3.507 0 1.553-.295 3.036-.831 4.398-.306.774-1.086 1.227-1.918 1.227h-1.053c-.472 0-.745-.556-.5-.96a8.95 8.95 0 0 0 .303-.54"/></svg>';
    return [
      '<div class="da-status-card" id="da-status-card">',
      '  <div class="da-status-head">',
      '    <div class="da-status-label" id="da-status-label">Status: In Pruefung</div>',
      '    <div class="da-status-sub" id="da-status-sub">Markiere den Deal als gewonnen oder verloren.</div>',
      '  </div>',
      '  <div class="da-status-tiles">',
      '    <div class="da-status-tile da-status-open active" data-status="open" role="button" tabindex="0" onclick="DealPilotDealAction.setStatus(\'open\')" onkeydown="if(event.key===\'Enter\'||event.key===\' \')DealPilotDealAction.setStatus(\'open\')">',
      '      <span class="da-stat-ico">' + icoOpen + '</span>',
      '      <span class="da-stat-lbl">Offen</span>',
      '    </div>',
      '    <div class="da-status-tile da-status-won" data-status="won" role="button" tabindex="0" onclick="DealPilotDealAction.setStatus(\'won\')" onkeydown="if(event.key===\'Enter\'||event.key===\' \')DealPilotDealAction.setStatus(\'won\')">',
      '      <span class="da-stat-ico">' + icoWon + '</span>',
      '      <span class="da-stat-lbl">Gewonnen</span>',
      '    </div>',
      '    <div class="da-status-tile da-status-lost" data-status="lost" role="button" tabindex="0" onclick="DealPilotDealAction.setStatus(\'lost\')" onkeydown="if(event.key===\'Enter\'||event.key===\' \')DealPilotDealAction.setStatus(\'lost\')">',
      '      <span class="da-stat-ico">' + icoLost + '</span>',
      '      <span class="da-stat-lbl">Verloren</span>',
      '    </div>',
      '  </div>',
      /* v2030a - hier STAND der Platz fuer die Ankauf-Frage, und das
         war falsch: `renderWonCard()` wird nicht mehr gerufen. Die
         sichtbaren Status-Kacheln baut `deal-action-boarding.js` in
         `statusTafel()`; dort sitzt der Platz jetzt. Eine zweite ID
         desselben Namens bleibt hier NICHT stehen - auch totes Markup
         wird irgendwann wieder lebendig. */
      '  <input type="hidden" id="_deal_won_state" value="false">',
      '  <input type="hidden" id="_deal_won_at_state" value="">',
      '  <input type="hidden" id="_deal_lost_state" value="false">',
      '</div>'
    ].join('');
  }

  // ────────────────────── Tab-Renderer ──────────────────────
  function renderTab() {
    var sec = $('s8');
    if (!sec) return;

    // V191: Junker-Banner statisch im HTML bewahren falls vorhanden
    var existingBanner = sec.querySelector('.junker-action-banner');
    var bannerHtml = existingBanner ? existingBanner.outerHTML : '';

    sec.innerHTML = bannerHtml + [
      // V191: Sec-Title unverändert
      '<h2 class="sec-title">Deal-Aktion</h2>',
      '<p class="sec-desc">Was möchtest du als Nächstes tun? Die Objektdaten werden automatisch übergeben.</p>',
      
      // V191: Banner-Sektion (Empfehlungen + KP-Aufteilung) ganz oben
      // V252-01: NEUE REIHENFOLGE — Deal-Status + Bankgespräch ZUERST
      // v852: Boarding-Cockpit (Startbahn-Readiness + Departure-Tafel + Exporte + Bordkarte + Netzwerk)
      (window.DealActionBoarding ? window.DealActionBoarding.buildTop() : (renderWonCard() + renderBankgespraechCard())),
      /* v3191 · Marcel 05.11.2026: die Überführung in eine Gesellschaft gibt es nur noch unter Einstellungen › Mandanten › Privat (Auswahlfenster mit den überführbaren Objekten) */
      
      // v854: Stage 1+2 entfernt - Bankanfrage/Beratung/Gutachten laufen ueber die Netzwerk-Karten
      // V252-01: STAGE 3 (Won-Card + Portfolio-Strategie-Banner) entfernt — Won ist jetzt oben
    ].join('');

    refreshProgressLabels();
    // v852: Boarding-Sektionen verdrahten (Netzwerk laden, Datenraum, Readiness)
    try { if (window.DealActionBoarding) window.DealActionBoarding.afterRender(); } catch(e){}
    try { if (window.DealPilotReadyCheck && window.DealPilotReadyCheck.refresh) window.DealPilotReadyCheck.refresh(); } catch(e){}
    // V104: Won-Status aus dem aktuell geladenen Objekt rekonstruieren und UI updaten
    try {
      var won = false;
      if (typeof window._currentObjData === 'object' && window._currentObjData) {
        won = !!window._currentObjData._deal_won;
      }
      var el = document.getElementById('_deal_won_state');
      if (el) el.value = won ? 'true' : 'false';
      refreshDealWonUI();
    } catch(e) {}
    
    // V192: Banner mit aktuellen Branding-Daten füllen
    try { _updateBanner(); } catch(e) { console.warn('[v192] banner update:', e); }
  }
  
  // V192: Banner dynamisch aus getBranding() befüllen
  function _updateBanner() {
    var b = (window.DealPilotConfig && window.DealPilotConfig.branding && window.DealPilotConfig.branding.get)
      ? window.DealPilotConfig.branding.get()
      : null;
    if (!b) return;
    
    var titleEl = document.getElementById('dp-banner-title');
    var subEl = document.getElementById('dp-banner-sub');
    var phoneEl = document.getElementById('dp-banner-phone');
    var emailEl = document.getElementById('dp-banner-email');
    
    if (titleEl) titleEl.textContent = (b.company || 'DealPilot') + ' · Dein Partner für die nächsten Schritte';
    if (subEl) subEl.textContent = 'Bankanfragen, Gutachten, Restnutzungsdauer, Sanierungskonzept, alles aus einer Hand.';
    if (phoneEl && b.phone) {
      phoneEl.textContent = '📞 ' + b.phone;
      phoneEl.setAttribute('href', 'tel:' + b.phone.replace(/[^+0-9]/g, ''));
    }
    if (emailEl && b.email) {
      emailEl.textContent = '✉ ' + b.email;
      emailEl.setAttribute('href', 'mailto:' + b.email);
    }
  }

  function renderCard(o) {
    // V256-01: Guard gegen undefined Card-Objekt (verhindert renderTab-Crash)
    if (!o || typeof o !== 'object') {
      console.warn('[V256-01] renderCard mit ungültigem Argument aufgerufen:', o);
      return '';
    }
    // V256-01: Defaults fuer Pflichtfelder
    o.id       = o.id       || 'da-card-unknown';
    o.icon     = o.icon     || '';
    o.title    = o.title    || '';
    o.subtitle = o.subtitle || '';
    o.desc     = o.desc     || '';
    o.status   = o.status   || '';
    o.cta      = o.cta      || 'Auswählen';
    o.onclick  = o.onclick  || '';
    var disabledClass = o.disabled ? ' da-card-disabled' : '';
    var btnClass = o.disabled ? 'btn btn-disabled da-card-cta' : 'btn btn-primary da-card-cta';
    var btnDisabledAttr = o.disabled ? ' disabled' : '';
    return [
      '<div class="da-card' + disabledClass + '" id="', o.id, '"',
        o.disabled ? ' style="opacity:0.55;cursor:not-allowed;filter:grayscale(0.4)"' : '',
      '>',
      '  <div class="da-card-icon">', o.icon, '</div>',
      '  <div class="da-card-title">', o.title, '</div>',
      '  <div class="da-card-sub">', o.subtitle, '</div>',
      '  <div class="da-card-desc">', o.desc, '</div>',
      '  <div class="da-card-status">', o.status, '</div>',
      '  <button class="' + btnClass + '"' + btnDisabledAttr + ' onclick="', o.onclick, '"',
        o.disabled ? ' style="background:#9C9893;cursor:not-allowed;border-color:#9C9893"' : '',
      '>', o.cta, o.disabled ? '' : ' →', '</button>',
      '</div>'
    ].join('');
  }

  function refreshProgressLabels() {
    var c = cfg();

    // Gesamt-Anzahl hochgeladener Dateien (über alle Doc-Slots)
    function totalFiles(store) {
      if (!store) return 0;
      var total = 0;
      Object.keys(store).forEach(function(k) {
        if (Array.isArray(store[k])) total += store[k].length;
      });
      return total;
    }

    function reqUploaded(docs, store) {
      return (docs || []).filter(function(d) {
        return d.required && store && store[d.id] && store[d.id].length;
      }).length;
    }

    var bankReq = (c.bankDocs || []).filter(function(d){return d.required;}).length;
    var fbReq   = (c.fbDocs   || []).filter(function(d){return d.required;}).length;

    var bankUploaded = totalFiles(window._daBankFiles);
    var fbUploaded   = totalFiles(window._daFbFiles);

    var bankReqOk = reqUploaded(c.bankDocs, window._daBankFiles);
    var fbReqOk   = reqUploaded(c.fbDocs,   window._daFbFiles);

    var bp = $('da-bank-progress'), fp = $('da-fb-progress');
    // V63.78: Zeigt echte Anzahl + Pflicht-Status, z.B. "5 Dateien · 2/2 Pflicht ✓"
    if (bp) {
      bp.textContent = bankUploaded + ' Datei' + (bankUploaded===1?'':'en')
                     + ' · ' + bankReqOk + '/' + bankReq + ' Pflicht'
                     + (bankReqOk >= bankReq ? ' ✓' : '');
    }
    if (fp) {
      fp.textContent = fbUploaded + ' Datei' + (fbUploaded===1?'':'en')
                     + ' · ' + fbReqOk + '/' + fbReq + ' Pflicht'
                     + (fbReqOk >= fbReq ? ' ✓' : '');
    }
  }

  // ──────────────────────── Modal-System ────────────────────────
  function openModal(opts) {
    closeModal();
    var ov = document.createElement('div');
    ov.className = 'da-modal-ov';
    ov.id = 'da-modal-ov';
    ov.onclick = function(e) { if (e.target === ov) closeModal(); };

    var box = document.createElement('div');
    box.className = 'da-modal';
    box.innerHTML = [
      '<div class="da-modal-head">',
      '  <h3>', esc(opts.title), '</h3>',
      '  <button class="da-modal-close" onclick="DealPilotDealAction.closeModal()" aria-label="Schließen">×</button>',
      '</div>',
      '<div class="da-modal-body">', opts.body || '', '</div>',
      '<div class="da-modal-foot" id="da-modal-foot">', opts.foot || '', '</div>'
    ].join('');

    ov.appendChild(box);
    document.body.appendChild(ov);
    document.body.style.overflow = 'hidden';
    if (typeof opts.onMount === 'function') opts.onMount();
  }
  function closeModal() {
    var m = $('da-modal-ov');
    if (m) m.remove();
    document.body.style.overflow = '';
  }

  // ───────────────────── Daten-Vorschau (Step 1) ─────────────────────
  function renderObjectPreview(d) {
    var rows = [
      kvRow('Adresse',     d.objekt.adresse || '—'),
      kvRow('Objektart',   d.objekt.objektart || '—'),
      kvRow('Wohnfläche',  d.objekt.wohnflaeche ? fmtNum(d.objekt.wohnflaeche, 0) + ' m²' : '—'),
      kvRow('Baujahr',     d.objekt.baujahr || '—'),
      kvRow('Kaufpreis',   fmtEur(d.finanz.kaufpreis)),
      kvRow('Eigenkapital', fmtEur(d.finanz.eigenkapital)),
      kvRow('DSCR',        d.kennzahlen.dscr),
      kvRow('LTV',         d.kennzahlen.ltv)
    ];
    // V63.75: Finanzierungsdaten zeigen, falls vorhanden
    if (d.finanz.darlehen > 0 || d.finanz.sollzins > 0) {
      rows.push(kvRow('Darlehen',    d.finanz.darlehen ? fmtEur(d.finanz.darlehen) : '—'));
      rows.push(kvRow('Sollzins',    d.finanz.sollzins ? fmtNum(d.finanz.sollzins, 2) + ' %' : '—'));
      rows.push(kvRow('Tilgung',     d.finanz.tilgung  ? fmtNum(d.finanz.tilgung, 2)  + ' %' : '—'));
      rows.push(kvRow('Zinsbindung', d.finanz.zinsbindung ? fmtNum(d.finanz.zinsbindung, 0) + ' Jahre' : '—'));
    }
    return [
      '<div class="da-preview">',
      '  <div class="da-prev-head">Objekt- & Finanzierungsdaten <span class="da-prev-sub">(werden mit der Anfrage übermittelt)</span></div>',
      '  <div class="da-prev-grid">',
      rows.join(''),
      '  </div>',
      // V63.75: Statt Modal zu schließen — Hinweistext mit Anker. Wenn der User
      // wirklich anpassen will, schließt er bewusst über den X-Button.
      '  <div class="da-prev-hint">Werte stimmen nicht? Schließe diesen Dialog (×) und passe sie in den Tabs an.</div>',
      '</div>'
    ].join('');
  }
  function kvRow(k, v) {
    return '<div class="da-prev-row"><span class="da-prev-k">' + esc(k) + '</span><span class="da-prev-v">' + esc(v) + '</span></div>';
  }

  // ───────────────────── BANKANFRAGE ─────────────────────
  window._daBankFiles = {};

  // V141: Datenraum-Panel-Helper
  // Zeigt im Bank/FB-Modal den persönlichen + objekt-spezifischen Cloud-Ordner
  function _renderDatenraumPanel(kind) {
    if (typeof window.DealPilotDatenraum === 'undefined') return '';
    // V143: Aktuelle Objekt-ID über zentrale Helper-Funktion
    var currentObjId = _resolveCurrentObjId();
    return window.DealPilotDatenraum.renderDealActionPanel(currentObjId, kind);
  }

  // V143: Helper zentral — Objekt-ID aus mehreren Quellen
  function _resolveCurrentObjId() {
    try {
      // v869: 0. window._currentObjKey — das echte App-Global fuers aktive Objekt
      if (typeof window._currentObjKey === 'string' && window._currentObjKey) return window._currentObjKey;
      // 1. window._currentObjData mit ID
      if (typeof window._currentObjData === 'object' && window._currentObjData) {
        if (window._currentObjData.id) return window._currentObjData.id;
        if (window._currentObjData._id) return window._currentObjData._id;
      }
      // 2. localStorage
      var fromStorage = localStorage.getItem('dp_current_object_id');
      if (fromStorage) return fromStorage;
      // 3. window.currentObjectId
      if (typeof window.currentObjectId === 'string' && window.currentObjectId) return window.currentObjectId;
    } catch (e) {}
    return null;
  }

  // V141: Quick-Access — Schnellzugriff auf persönlichen + Objekt-Ordner
  function _renderDatenraumQuickAccess() {
    if (typeof window.DealPilotDatenraum === 'undefined') return '';
    var DR = window.DealPilotDatenraum;
    var pers = DR.getPersoenlich();
    var currentObjId = _resolveCurrentObjId();
    var obj = currentObjId ? DR.getObjektOrdner(currentObjId) : null;

    var hasPers = !!(pers && pers.url);
    var hasObj = !!(obj && obj.url);

    if (!hasPers && !hasObj) {
      return [
        '<div class="da-dr-quick da-dr-quick-empty">',
        '  <div class="da-dr-quick-text">',
        '    <strong>Datenraum noch nicht verknüpft.</strong>',
        '    <span style="color:var(--muted)">Verbinde deinen persönlichen Cloud-Ordner und einen Ordner pro Objekt für Schnellzugriff und automatische Bank-Anfragen.</span>',
        '  </div>',
        '  <button type="button" class="btn btn-outline" onclick="DealPilotDealAction.openDatenraumSettings()">Datenraum einrichten</button>',
        '</div>'
      ].join('');
    }
    var html = ['<div class="da-dr-quick">'];
    html.push('  <div class="da-dr-quick-label">Datenraum:</div>');
    if (hasPers) {
      html.push('  <button type="button" class="da-dr-chip" onclick="DealPilotDatenraum.openPersoenlich()" title="' + (pers.url || '').replace(/"/g, '&quot;') + '">');
      html.push('    <span class="da-dr-chip-icon">P</span>');
      html.push('    <span>Persönlich</span>');
      html.push('  </button>');
    } else {
      html.push('  <button type="button" class="da-dr-chip da-dr-chip-empty" onclick="DealPilotDatenraum._editPers()">');
      html.push('    <span class="da-dr-chip-icon">+</span>');
      html.push('    <span>Persönlich verknüpfen</span>');
      html.push('  </button>');
    }
    if (hasObj) {
      html.push('  <button type="button" class="da-dr-chip" onclick="DealPilotDatenraum.openObjekt(\'' + currentObjId + '\')" title="' + (obj.url || '').replace(/"/g, '&quot;') + '">');
      html.push('    <span class="da-dr-chip-icon">O</span>');
      html.push('    <span>' + (obj.label || 'Objekt-Ordner').replace(/[<>]/g, '') + '</span>');
      html.push('  </button>');
    } else if (currentObjId) {
      html.push('  <button type="button" class="da-dr-chip da-dr-chip-empty" onclick="DealPilotDatenraum._editObj(\'' + currentObjId + '\')">');
      html.push('    <span class="da-dr-chip-icon">+</span>');
      html.push('    <span>Objekt-Ordner verknüpfen</span>');
      html.push('  </button>');
    }
    html.push('  <button type="button" class="da-dr-quick-edit" onclick="DealPilotDealAction.openDatenraumSettings()" title="Datenraum-Einstellungen">⚙</button>');
    html.push('</div>');
    return html.join('');
  }

  // V140: Externe API damit datenraum.js beim Speichern den Banner aktualisieren kann
  function refreshDatenraum() {
    var hostBank = document.getElementById('da-bank-datenraum-host');
    if (hostBank) hostBank.innerHTML = _renderDatenraumPanel('bank');
    var hostFb = document.getElementById('da-fb-datenraum-host');
    if (hostFb) hostFb.innerHTML = _renderDatenraumPanel('fb');
    // Auch Quick-Access-Bar aktualisieren wenn sichtbar
    var sec = document.getElementById('s8');
    if (sec && typeof renderTab === 'function') {
      var existingQuick = sec.querySelector('.da-dr-quick');
      if (existingQuick) {
        var newHtml = _renderDatenraumQuickAccess();
        var tmp = document.createElement('div');
        tmp.innerHTML = newHtml;
        if (tmp.firstElementChild) {
          existingQuick.replaceWith(tmp.firstElementChild);
        }
      }
    }
  }

  function openBank() {
    var data = collectObjectData();
    var docs = cfg().bankDocs || [];
    if (!data.objekt.adresse || !data.finanz.kaufpreis) {
      return _daHinweis('Bitte zuerst Adresse und Kaufpreis im Objekt-Tab erfassen.');
    }

    openModal({
      title: 'Bankanfrage stellen',
      body: [
        renderStepper(['Objekt', 'Dokumente', 'Versand']),
        '<div id="da-bank-step-1" class="da-step">',
          renderObjectPreview(data),
          '<div class="da-cmt"><label>Anmerkung an die Bank (optional)</label>',
          '<textarea id="da-bank-note" rows="3" placeholder="z.B. Wunschkonditionen, gewünschte Tilgung, Zinsbindung, besondere Hinweise..."></textarea></div>',
        '</div>',
        '<div id="da-bank-step-2" class="da-step" style="display:none">',
          // V140: Datenraum-Panel — zeigt verknüpften Cloud-Ordner + Pflicht-Doc-Status
          '<div id="da-bank-datenraum-host">' + _renderDatenraumPanel('bank') + '</div>',
          renderDocList(docs, 'bank'),
          '<div class="da-ai-info">',
          '  <strong>🤖 KI-Vorprüfung:</strong> Sobald alle Pflichtdokumente hochgeladen sind, werden sie automatisch auf Lesbarkeit, Vollständigkeit und Aktualität geprüft.',
          '</div>',
        '</div>',
        '<div id="da-bank-step-3" class="da-step" style="display:none">',
          '<div id="da-bank-aicheck" class="da-aicheck"></div>',
          '<div id="da-bank-summary" class="da-summary"></div>',
        '</div>'
      ].join(''),
      foot: footStep1('bank'),
      onMount: function() {
        bindFileInputs('bank');
      }
    });
  }

  function openFB() {
    var data = collectObjectData();
    var docs = cfg().fbDocs || [];
    if (!data.objekt.adresse || !data.finanz.kaufpreis) {
      return _daHinweis('Bitte zuerst Adresse und Kaufpreis im Objekt-Tab erfassen.');
    }

    openModal({
      title: 'Finanzierungsbestätigung anfragen',
      body: [
        renderStepper(['Objekt', 'Dokumente', 'Versand']),
        '<div id="da-fb-step-1" class="da-step">',
          renderObjectPreview(data),
          '<div class="da-cmt"><label>Anmerkung (optional)</label>',
          '<textarea id="da-fb-note" rows="3" placeholder="z.B. wofür die FB benötigt wird, gewünschtes Ausstellungsdatum..."></textarea></div>',
        '</div>',
        '<div id="da-fb-step-2" class="da-step" style="display:none">',
          // V140: Datenraum-Panel
          '<div id="da-fb-datenraum-host">' + _renderDatenraumPanel('fb') + '</div>',
          renderDocList(docs, 'fb'),
        '</div>',
        '<div id="da-fb-step-3" class="da-step" style="display:none">',
          '<div id="da-fb-summary" class="da-summary"></div>',
        '</div>'
      ].join(''),
      foot: footStep1('fb'),
      onMount: function() {
        bindFileInputs('fb');
      }
    });
  }

  function renderStepper(labels) {
    var html = '<div class="da-stepper">';
    for (var i = 0; i < labels.length; i++) {
      html += '<div class="da-step-pill' + (i === 0 ? ' active' : '') + '" data-step="' + (i+1) + '">';
      html += '<span class="da-step-num">' + (i+1) + '</span><span class="da-step-lbl">' + esc(labels[i]) + '</span>';
      html += '</div>';
      if (i < labels.length - 1) html += '<div class="da-step-sep"></div>';
    }
    html += '</div>';
    return html;
  }

  function renderDocList(docs, kind) {
    var html = '<div class="da-doclist">';
    docs.forEach(function(doc) {
      // V63.75: Selbstauskunft bekommt einen "Vorlage herunterladen"-Button
      var extraBtn = '';
      if (doc.id === 'selbstausk') {
        extraBtn = '<button type="button" class="btn btn-outline da-doc-tplbtn" ' +
                   'onclick="if(window.SelbstauskunftPDF) SelbstauskunftPDF.generate()">' +
                   ico('download', 14) + ' Vorlage' +
                   '</button>';
      }
      html += [
        '<div class="da-doc" data-doc="', doc.id, '">',
        '  <div class="da-doc-info">',
        '    <span class="da-doc-status" id="da-', kind, '-st-', doc.id, '">○</span>',
        '    <span class="da-doc-lbl">', esc(doc.label), doc.required ? ' <em class="da-doc-req">Pflicht</em>' : ' <em>(optional)</em>', '</span>',
        '  </div>',
        '  <div class="da-doc-actions">',
        extraBtn,
        '    <input type="file" id="da-', kind, '-file-', doc.id, '" multiple ',
        '           accept=".pdf,.png,.jpg,.jpeg" style="display:none">',
        '    <button class="btn btn-outline da-doc-btn" type="button" ',
        '            onclick="document.getElementById(\'da-', kind, '-file-', doc.id, '\').click()">' + ico('upload', 14) + ' Datei wählen</button>',
        '    <span class="da-doc-fname" id="da-', kind, '-fn-', doc.id, '"></span>',
        '  </div>',
        '</div>'
      ].join('');
    });
    html += '</div>';

    // V63.75: Plan-abhängiger Hinweis auf automatischen Bankexport-Anhang
    if (kind === 'bank' || kind === 'fb') {
      if (planAllowsBankExport()) {
        html += '<div class="da-bankexp-info da-bankexp-info-ok">' +
                ico('check', 14) + ' Dein Bankexport (Finanzierungsparameter) wird automatisch mitgesendet.' +
                '</div>';
      } else {
        html += '<div class="da-bankexp-info da-bankexp-info-upgrade">' +
                ico('info', 14) + ' Tipp: Mit Investor/Pro/Business wird zusätzlich der vollständige Bankexport mitgesendet.' +
                '</div>';
      }
    }
    return html;
  }

  function bindFileInputs(kind) {
    var docs = (kind === 'bank' ? cfg().bankDocs : cfg().fbDocs) || [];
    docs.forEach(function(doc) {
      var inp = $('da-' + kind + '-file-' + doc.id);
      if (!inp) return;
      inp.addEventListener('change', function() {
        if (!inp.files || !inp.files.length) return;

        // V63.77: Format-Validierung vor Annahme
        var validation = validateFiles(inp.files);
        if (validation.errors.length) {
          _daHinweis('Fehler bei den hochgeladenen Dateien:\n\n• ' + validation.errors.join('\n• '));
          inp.value = '';
          return;
        }

        var store = (kind === 'bank') ? window._daBankFiles : window._daFbFiles;
        store[doc.id] = Array.prototype.slice.call(inp.files);
        var st = $('da-' + kind + '-st-' + doc.id);
        var fn = $('da-' + kind + '-fn-' + doc.id);
        if (st) { st.textContent = '✓'; st.classList.add('ok'); }
        if (fn) {
          fn.textContent = inp.files.length === 1
            ? inp.files[0].name + ' (' + Math.round(inp.files[0].size/1024) + ' KB)'
            : (inp.files.length + ' Dateien');
        }
        refreshProgressLabels();
        validateStep2(kind);
      });
    });
  }

  // V63.77: Bankunterlagen-Validierung (Format + Größe)
  // Hinweis: Echte KI-Plausibilitätsprüfung ("ist das wirklich ein Personalausweis?")
  // ist bewusst NICHT enthalten (DSGVO + Kosten — wird in V63.78+ separat diskutiert).
  function validateFiles(fileList) {
    var ALLOWED_MIME = ['application/pdf', 'image/png', 'image/jpeg', 'image/jpg'];
    var ALLOWED_EXT  = ['.pdf', '.png', '.jpg', '.jpeg'];
    var MAX_SIZE     = 10 * 1024 * 1024;  // 10 MB

    var errors = [];
    Array.prototype.forEach.call(fileList, function(f) {
      var name = f.name || 'unbekannt';
      // Format
      var ext = name.toLowerCase().substring(name.lastIndexOf('.'));
      var typeOk = ALLOWED_MIME.indexOf(f.type) >= 0;
      var extOk  = ALLOWED_EXT.indexOf(ext) >= 0;
      if (!typeOk && !extOk) {
        errors.push('"' + name + '": nicht erlaubtes Format (' + (f.type || 'unbekannt') + '). Erlaubt: PDF, PNG, JPG.');
      }
      // Größe
      if (f.size > MAX_SIZE) {
        errors.push('"' + name + '": zu groß (' + Math.round(f.size/1024/1024 * 10)/10 + ' MB). Maximum: 10 MB.');
      }
      // Mindestgröße (verhindert versehentlich leere/defekte Files)
      if (f.size < 1024) {
        errors.push('"' + name + '": Datei scheint leer oder defekt (< 1 KB).');
      }
    });
    return { errors: errors, ok: errors.length === 0 };
  }

  function validateStep2(kind) {
    var docs = (kind === 'bank' ? cfg().bankDocs : cfg().fbDocs) || [];
    var store = (kind === 'bank') ? window._daBankFiles : window._daFbFiles;
    var allRequired = docs.filter(function(d){return d.required;}).every(function(d){
      return store[d.id] && store[d.id].length > 0;
    });
    var nextBtn = $('da-' + kind + '-next-2');
    if (nextBtn) {
      nextBtn.disabled = !allRequired;
      nextBtn.title = allRequired ? '' : 'Bitte alle Pflichtdokumente hochladen';
    }
  }

  function footStep1(kind) {
    return [
      '<button class="btn btn-outline" onclick="DealPilotDealAction.closeModal()">Abbrechen</button>',
      '<button class="btn btn-primary" onclick="DealPilotDealAction.gotoStep(\'', kind, '\',2)">Weiter zu Dokumenten →</button>'
    ].join('');
  }

  function gotoStep(kind, step) {
    // Steps anzeigen
    for (var i = 1; i <= 3; i++) {
      var el = $('da-' + kind + '-step-' + i);
      if (el) el.style.display = (i === step ? 'block' : 'none');
    }
    // Stepper-Pills aktualisieren
    document.querySelectorAll('.da-step-pill').forEach(function(p) {
      var n = parseInt(p.getAttribute('data-step'), 10);
      p.classList.toggle('active', n === step);
      p.classList.toggle('done', n < step);
    });
    // Footer aktualisieren
    var foot = $('da-modal-foot');
    if (!foot) return;

    if (step === 1) {
      foot.innerHTML = footStep1(kind);
    } else if (step === 2) {
      foot.innerHTML = [
        '<button class="btn btn-outline" onclick="DealPilotDealAction.gotoStep(\'', kind, '\',1)">← Zurück</button>',
        '<button class="btn btn-primary" id="da-', kind, '-next-2" disabled ',
        '        onclick="DealPilotDealAction.gotoStep(\'', kind, '\',3)">Weiter zur Vorprüfung →</button>'
      ].join('');
      validateStep2(kind);
    } else if (step === 3) {
      foot.innerHTML = [
        '<button class="btn btn-outline" onclick="DealPilotDealAction.gotoStep(\'', kind, '\',2)">← Zurück</button>',
        '<button class="btn btn-primary" id="da-', kind, '-send" ',
        '        onclick="DealPilotDealAction.submit(\'', kind, '\')">' + ico('upload', 14) + ' An ' + _brandCompany() + ' senden</button>'
      ].join('');
      runAICheck(kind);
    }
  }

  // ────────────────────── KI-Vorprüfung ──────────────────────
  function runAICheck(kind) {
    var box = $('da-' + kind + '-aicheck') || $('da-' + kind + '-summary');
    if (!box) return;

    var docs = (kind === 'bank' ? cfg().bankDocs : cfg().fbDocs) || [];
    var store = (kind === 'bank') ? window._daBankFiles : window._daFbFiles;

    var rows = docs.map(function(d) {
      var has = store[d.id] && store[d.id].length > 0;
      var icon, color, msg;
      if (has) {
        icon = '✓'; color = 'var(--green)';
        var f = store[d.id][0];
        var sizeKb = Math.round((f.size||0)/1024);
        msg = f.name + (store[d.id].length > 1 ? ' (+ ' + (store[d.id].length-1) + ')' : '') + ' · ' + sizeKb + ' KB';
      } else if (d.required) {
        icon = '✗'; color = 'var(--red)'; msg = 'Pflichtdokument fehlt';
      } else {
        icon = '–'; color = 'var(--muted)'; msg = 'optional, nicht hochgeladen';
      }
      return [
        '<div class="da-ai-row">',
        '  <span class="da-ai-icon" style="color:', color, '">', icon, '</span>',
        '  <span class="da-ai-doc">', esc(d.label), '</span>',
        '  <span class="da-ai-msg">', esc(msg), '</span>',
        '</div>'
      ].join('');
    }).join('');

    box.innerHTML = [
      '<div class="da-ai-head">📋 Zusammenfassung deiner Unterlagen</div>',
      '<div class="da-ai-list">', rows, '</div>',
      '<div class="da-ai-foot">Alles in Ordnung? Mit "Senden" geht das Paket raus.</div>'
    ].join('');

    // Bonus: optionaler echter KI-Check via openaiService (falls verfügbar)
    if (typeof window.dpOpenAIChat === 'function') {
      // OpenAI-Proxy ist da — wir können später eine echte Plausibilitätsprüfung anhängen
      // (z.B. Bildanalyse für "ist das wirklich ein Personalausweis?")
      // Bewusst noch nicht aktiv — würde Credits verbrauchen ohne klaren UX-Gewinn.
    }
  }

  // ────────────────────── Submit ──────────────────────
  function submit(kind) {
    var sendBtn = $('da-' + kind + '-send');
    if (sendBtn) { sendBtn.disabled = true; sendBtn.textContent = 'Sende…'; }

    var data = collectObjectData();
    var note = val('da-' + kind + '-note');
    var c    = cfg();
    var to   = (kind === 'bank') ? (c.bankPartner && c.bankPartner.email)
                                 : (c.bankPartner && (c.bankPartner.fbEmail || c.bankPartner.email));

    var subject = (kind === 'bank' ? 'Bankanfrage' : 'Finanzierungsbestätigung')
                + ' — ' + (data.objekt.adresse || 'Objekt');

    var bodyText = buildEmailBody(kind, data, note);
    var store = (kind === 'bank') ? window._daBankFiles : window._daFbFiles;

    // V63.75: PDF-Investmentanalyse generieren & anhängen (best-effort, non-blocking)
    attachInvestmentPdfAndSubmit(kind, store, function(filesWithPdf) {
      submitWithFallback({
        kind: kind,
        to: to,
        subject: subject,
        body: bodyText,
        data: data,
        files: filesWithPdf
      }, function(success, mode) {
        if (success) {
          showSuccess(kind, to, mode);
        } else {
          if (sendBtn) { sendBtn.disabled = false; sendBtn.textContent = ico('upload', 14) + ' An ' + _brandCompany() + ' senden'; }
          _daHinweis('Versand fehlgeschlagen. Bitte E-Mail-Programm prüfen oder später erneut versuchen.');
        }
      });
    });
  }

  // V63.75/76: Hängt PDF-Investmentanalyse + ggf. Bank-Präsentation an die Files-Map.
  // Bankexport (separates PDF) wird nur bei Bank/FB-Anfragen angehängt UND wenn
  // der Plan das erlaubt (config.dealAction.bankExportPlans).
  function attachInvestmentPdfAndSubmit(kind, originalFiles, cb) {
    var files = {};
    Object.keys(originalFiles || {}).forEach(function(k) { files[k] = originalFiles[k]; });

    // Schritt 1: Investment-PDF generieren
    function step1_addInvestmentPdf() {
      if (typeof window.exportPDFBlob !== 'function') {
        return step2_addBankPdf();
      }
      Promise.resolve()
        .then(function() { return window.exportPDFBlob(); })
        .then(function(result) {
          if (result && result.blob) {
            var pdfFile = new File([result.blob], result.filename, { type: 'application/pdf' });
            files['_investmentanalyse'] = [pdfFile];
          }
          step2_addBankPdf();
        })
        .catch(function(e) {
          console.warn('[deal-action] Investment-PDF-Anhang fehlgeschlagen:', e);
          step2_addBankPdf();
        });
    }

    // Schritt 2: Bank-PDF (nur bei bank/fb + erlaubter Plan)
    function step2_addBankPdf() {
      var attachBank = (kind === 'bank' || kind === 'fb') && planAllowsBankExport()
                       && typeof window.exportBankPdfBlob === 'function';
      if (!attachBank) return cb(files);

      Promise.resolve()
        .then(function() { return window.exportBankPdfBlob(); })
        .then(function(result) {
          if (result && result.blob) {
            var bankFile = new File([result.blob], result.filename, { type: 'application/pdf' });
            files['_bankexport'] = [bankFile];
          }
          cb(files);
        })
        .catch(function(e) {
          console.warn('[deal-action] Bank-PDF-Anhang fehlgeschlagen:', e);
          cb(files);
        });
    }

    step1_addInvestmentPdf();
  }

  function submitWithFallback(payload, cb) {
    var mode = (cfg().submitMode || 'auto');

    function doMailto() {
      // Fallback: mailto + Download-ZIP-Bundle für die Anhänge
      var url = 'mailto:' + encodeURIComponent(payload.to)
              + '?subject=' + encodeURIComponent(payload.subject)
              + '&body='    + encodeURIComponent(payload.body);

      // Anhänge können wir per mailto nicht setzen — wir bieten einen
      // Sammel-Download an, den der User dann manuell anhängt.
      offerBundleDownload(payload, function() {
        try { window.location.href = url; } catch(e) {}
        cb(true, 'mailto');
      });
    }

    function doBackend() {
      var fd = new FormData();
      fd.append('kind', payload.kind);
      fd.append('to',   payload.to);
      fd.append('subject', payload.subject);
      fd.append('body',    payload.body);
      fd.append('data',    JSON.stringify(payload.data));

      Object.keys(payload.files || {}).forEach(function(docId) {
        (payload.files[docId] || []).forEach(function(f, idx) {
          fd.append('docs[' + docId + '][' + idx + ']', f, f.name);
        });
      });

      var token = null; try { token = localStorage.getItem('ji_token'); } catch(e){}
      var headers = {};
      if (token) headers['Authorization'] = 'Bearer ' + token;

      fetch('/api/v1/deal-action/submit', { method: 'POST', headers: headers, body: fd })
        .then(function(r) {
          if (!r.ok) throw new Error('HTTP ' + r.status);
          return r.json();
        })
        .then(function() { cb(true, 'backend'); })
        .catch(function() {
          if (mode === 'auto') doMailto(); else cb(false, 'failed');
        });
    }

    if (mode === 'mailto') doMailto();
    else if (mode === 'backend') doBackend();
    else doBackend(); // 'auto'
  }

  // Erzeugt ein Download-Bundle (JSON + alle hochgeladenen Files in einer ZIP-ähnlichen
  // Sammelseite). Da wir keine ZIP-Bibliothek einziehen wollen, geben wir die JSON ab
  // und triggern Einzeldownloads via <a download> für jede Datei.
  function offerBundleDownload(payload, after) {
    // 1) JSON-Datei mit den Objektdaten
    var jsonStr = JSON.stringify(payload.data, null, 2);
    triggerDownload(jsonStr, 'application/json', 'DealPilot_Anfrage_' + (payload.data.objekt.ort || 'Objekt') + '.json');

    // 2) Hinweis-PDF/TXT
    triggerDownload(payload.body, 'text/plain;charset=utf-8',
      'DealPilot_Anfrage_' + (payload.data.objekt.ort || 'Objekt') + '_Begleittext.txt');

    if (typeof after === 'function') setTimeout(after, 300);
  }

  function triggerDownload(content, mime, filename) {
    var blob = new Blob([content], { type: mime });
    var url  = URL.createObjectURL(blob);
    var a    = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click();
    setTimeout(function(){ URL.revokeObjectURL(url); a.remove(); }, 100);
  }

  function buildEmailBody(kind, d, note) {
    var lines = [];
    var brand = (window.DealPilotConfig && window.DealPilotConfig.branding && window.DealPilotConfig.branding.get) ? window.DealPilotConfig.branding.get() : { firma:'Junker Immobilien' };
    var titel = ({
      bank:    'Bankanfrage',
      fb:      'Finanzierungsbestätigung',
      expert:  'Gutachten-/Expertise-Anfrage',
      consult: 'Beratungs-Anfrage'
    })[kind] || 'Anfrage';

    lines.push('Hallo,');
    lines.push('');
    lines.push('anbei eine ' + titel + ' aus DealPilot.');
    lines.push('');
    lines.push('── Objekt ──');
    lines.push('Adresse:      ' + (d.objekt.adresse || '—'));
    lines.push('Objektart:    ' + (d.objekt.objektart || '—'));
    lines.push('Wohnfläche:   ' + (d.objekt.wohnflaeche ? fmtNum(d.objekt.wohnflaeche, 0) + ' m²' : '—'));
    lines.push('Baujahr:      ' + (d.objekt.baujahr || '—'));
    lines.push('Ausstattung:  ' + (d.objekt.ausstattung || '—'));
    lines.push('');
    lines.push('── Finanz ──');
    lines.push('Kaufpreis:    ' + fmtEur(d.finanz.kaufpreis));
    lines.push('Eigenkapital: ' + fmtEur(d.finanz.eigenkapital));
    lines.push('DSCR:         ' + d.kennzahlen.dscr);
    lines.push('LTV:          ' + d.kennzahlen.ltv);
    if (note) {
      lines.push('');
      lines.push('── Anmerkung ──');
      lines.push(note);
    }

    // V141: Datenraum-Snippet bei Bank/FB-Anfragen — pro Objekt
    if ((kind === 'bank' || kind === 'fb') && typeof window.DealPilotDatenraum !== 'undefined') {
      try {
        var currentObjId = null;
        try { currentObjId = localStorage.getItem('dp_current_object_id'); } catch (e) {}
        var snippet = window.DealPilotDatenraum.buildBankSnippet(currentObjId, kind);
        if (snippet) {
          lines.push('');
          lines.push(snippet);
        }
      } catch (e) {
        console.warn('[deal-action] Datenraum-Snippet failed', e);
      }
    }

    lines.push('');
    lines.push('Die vollständigen Objektdaten (JSON) sowie ggf. hochgeladene Bankunterlagen sind angehängt.');
    lines.push('');
    lines.push('Beste Grüße');
    lines.push('— gesendet mit DealPilot');
    return lines.join('\n');
  }

  function showSuccess(kind, to, mode) {
    var dest = ({
      bank:    'Junker Immobilien',
      fb:      'Junker Immobilien',
      expert:  'Junker Immobilien',
      consult: 'Junker Immobilien'
    })[kind] || 'Junker Immobilien';

    var modeNote = (mode === 'mailto')
      ? 'Dein E-Mail-Programm wurde geöffnet. Bitte hänge die heruntergeladene JSON-Datei sowie deine Bankunterlagen an die E-Mail an, dann auf <em>Senden</em> klicken.'
      : 'Die Anfrage wurde erfolgreich an unseren Server übermittelt. Du bekommst gleich eine Bestätigungskopie per E-Mail.';

    var body = $('da-modal-ov') && document.querySelector('.da-modal-body');
    if (body) {
      body.innerHTML = [
        '<div class="da-ok">',
        '  <div class="da-ok-icon">✓</div>',
        '  <h3>Anfrage versendet</h3>',
        '  <p>Die Anfrage wurde an <strong>', esc(dest), '</strong> (', esc(to), ') vorbereitet.</p>',
        '  <p style="font-size:13px;color:var(--muted);margin-top:8px">', modeNote, '</p>',
        '</div>'
      ].join('');
    }
    var foot = $('da-modal-foot');
    if (foot) foot.innerHTML = '<button class="btn btn-primary" onclick="DealPilotDealAction.closeModal()">Schließen</button>';

    // Reset Files
    if (kind === 'bank') window._daBankFiles = {};
    if (kind === 'fb')   window._daFbFiles   = {};
    refreshProgressLabels();
  }

  // ───────────────────── GUTACHTEN / EXPERTISE ─────────────────────
  /* v3188 · opts.typ wählt die Leistung vor, opts.text füllt das Anliegen (BMF-Rechner Schritt 5: Kaufpreisaufteilung) */
  function openExpert(opts) {
    opts = (opts && typeof opts === 'object' && !opts.target) ? opts : {};
    var data = collectObjectData();
    if (!data.objekt.adresse) {
      return _daHinweis('Bitte zuerst Adresse im Objekt-Tab erfassen.');
    }

    openModal({
      title: 'Gutachten & Expertise anfragen',
      body: [
        renderObjectPreview(data),
        '<div class="da-cmt"><label>Welche Leistung benötigst du?</label>',
        '  <div class="da-opt-grid">',
        optRadio('expert-type', 'verkehrswert', ico('house', 16) + ' Verkehrswertgutachten', 'Marktwert nach §194 BauGB, gerichtsfest, für Bank/Erbschaft/Verkauf', opts.typ !== 'kaufpreisaufteilung'),
        optRadio('expert-type', 'kaufpreisaufteilung', ico('fileText', 16) + ' Kaufpreisaufteilung', 'Gutachten zur Aufteilung Grund und Boden / Gebäude fürs Finanzamt, die Berechnung aus dem BMF-Rechner geht als PDF mit', opts.typ === 'kaufpreisaufteilung'),
        optRadio('expert-type', 'rnd',          ico('refresh', 16) + ' Restnutzungsdauer-Gutachten', 'Wizard mit Einschätzung ob es sich lohnt, danach optional anfragen'),
        optRadio('expert-type', 'sanierung',    ico('shield', 16) + ' Sanierungskonzept', 'Konkrete Maßnahmen + Kostenplanung für Bestandsobjekt'),
        optRadio('expert-type', 'projektentw',  ico('building', 16) + ' Projektentwicklung', 'Mehrfamilienhaus / Aufstockung / Umbau, Begleitung A bis Z'),
        optRadio('expert-type', 'sonstiges',    ico('fileText', 16) + ' Etwas anderes', 'Beschreibe unten frei, was du brauchst'),
        '  </div>',
        '</div>',
        '<div class="da-cmt"><label>Was brauchst du genau?</label>',
        '  <textarea id="da-expert-msg" rows="4" placeholder="Beschreibe dein Anliegen, gewünschten Termin, besondere Hinweise..."></textarea>',
        '</div>',
        '<div class="da-cmt"><label>Fotos beifügen (optional)</label>',
        '  <input type="file" id="da-expert-photos" multiple accept="image/*" style="display:none" onchange="DealPilotDealAction._onPhotos(this,\'expert\')">',
        '  <button class="btn btn-outline" type="button" onclick="document.getElementById(\'da-expert-photos\').click()">' + ico('image', 14) + ' Fotos auswählen</button>',
        '  <span id="da-expert-photos-cnt" style="margin-left:10px;color:var(--muted);font-size:12px"></span>',
        '</div>'
      ].join(''),
      foot: [
        '<button class="btn btn-outline" onclick="DealPilotDealAction.closeModal()">Abbrechen</button>',
        '<button class="btn btn-primary" onclick="DealPilotDealAction.submitExpert()">' + ico('upload', 14) + ' Anfrage senden</button>'
      ].join('')
    });

    // V144: RND-Radio-Klick öffnet den Wizard direkt (statt nur Radio zu aktivieren)
    setTimeout(function() {
      try { if (opts.text) { var _ta = document.getElementById('da-expert-msg'); if (_ta && !_ta.value) _ta.value = opts.text; } } catch (_eT) {}
      var rndRadio = document.querySelector('input[name="expert-type"][value="rnd"]');
      if (rndRadio) {
        rndRadio.addEventListener('change', function(e) {
          if (this.checked) {
            // Modal schließen und Wizard starten
            closeModal();
            setTimeout(function() {
              openExpertWithRnd();
            }, 200);
          }
        });
      }
    }, 100);
  }

  function optRadio(name, val, label, hint, checked) {
    return [
      '<label class="da-opt">',
      '  <input type="radio" name="', name, '" value="', val, '"', (checked?' checked':''), '>',
      '  <div><div class="da-opt-lbl">', label, '</div><div class="da-opt-hint">', esc(hint), '</div></div>',
      '</label>'
    ].join('');
  }

  window._daPhotos = {};
  function _onPhotos(input, kind) {
    if (!input.files || !input.files.length) return;
    window._daPhotos[kind] = Array.prototype.slice.call(input.files);
    var cnt = $('da-' + kind + '-photos-cnt');
    if (cnt) cnt.textContent = input.files.length + ' Foto' + (input.files.length===1?'':'s') + ' ausgewählt';
  }

  function submitExpert() {
    var typeEl = document.querySelector('input[name="expert-type"]:checked');
    var typ    = typeEl ? typeEl.value : 'sonstiges';

    /* v1510: Hier stand die Weiche auf die ALTE Restnutzungsdauer-Oberflaeche
       (rnd-ui.js). Sie war seit V144 unerreichbar: ein change-Listener am
       Radio faengt die Auswahl "rnd" schon vorher ab und oeffnet den Wizard.
       Oberflaeche und Weiche sind jetzt ausgebaut - die Datei liegt unter
       docs/abgeloest/rnd-ui.js, falls jemand nachsehen will. */

    var msg    = val('da-expert-msg');
    var data   = collectObjectData();
    var c      = cfg();

    var labels = { kaufpreisaufteilung:'Gutachten Kaufpreisaufteilung', verkehrswert:'Verkehrswertgutachten', rnd:'Restnutzungsdauer-Gutachten', sanierung:'Sanierungskonzept', projektentw:'Projektentwicklung', sonstiges:'Sonstige Anfrage' };
    var subject = (labels[typ] || 'Gutachten-Anfrage') + ' — ' + (data.objekt.adresse || 'Objekt');

    var bodyText = buildEmailBody('expert', data, msg) + '\n\n── Anfragetyp ──\n' + (labels[typ] || typ);

    var photos = window._daPhotos.expert || [];
    var files = {};
    if (photos.length) files.fotos = photos;

    /* v3188 · Kaufpreisaufteilung: die Berechnung des BMF-Rechners als PDF anhängen (derselbe Druckweg wie die Ausgabe) */
    var _anhang = (typ === 'kaufpreisaufteilung') ? _kpaPdfDatei() : Promise.resolve(null);
    return _anhang.then(function (pdf) {
    if (pdf) files.kaufpreisaufteilung = [pdf];
    submitWithFallback({
      kind: 'expert',
      to: c.expert && c.expert.email,
      subject: subject,
      body: bodyText,
      data: data,
      files: files
    }, function(success, mode) {
      if (success) showSuccess('expert', c.expert.email, mode);
      else _daHinweis('Versand fehlgeschlagen.');
    });
    });
  }

  /* v3188 · Kaufpreisaufteilung als PDF-Datei für den Anhang - null, wenn es nicht geht (die Anfrage geht dann ohne) */
  function _kpaPdfDatei() {
    if (!window.DpDokumente) return Promise.resolve(null);
    return window.DpDokumente.dokument('kaufpreisaufteilung').then(function (html) {
      var d = new DOMParser().parseFromString(html, 'text/html'), fu = d.querySelector('.fuss');
      var fuss = fu ? [].map.call(fu.children, function (x) { return x.textContent; }) : [];
      var t = ''; try { t = localStorage.getItem('ji_token') || ''; } catch (e) {}
      var basis = (window.Auth && typeof Auth.getApiBase === 'function') ? Auth.getApiBase() : '/api/v1';
      return fetch(basis + '/rechenkerne/html-pdf', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, t ? { Authorization: 'Bearer ' + t } : {}),
        body: JSON.stringify({ html: html.replace('</style>', '.fuss{display:none}</style>'), titel: d.title || 'Kaufpreisaufteilung', fuss: fuss }) });
    }).then(function (r) { return (r && r.ok) ? r.blob() : null; }).then(function (b) {
      if (!b) return null;
      try { return new File([b], 'Kaufpreisaufteilung.pdf', { type: 'application/pdf' }); } catch (e) { b.name = 'Kaufpreisaufteilung.pdf'; return b; }
    }).catch(function () { return null; });
  }

  // V63.77: RND-Modul öffnen (Pro/Business). Free/Starter/Investor sehen Anfrage-Hinweis.
  // V63.78: Pro-Mode komplett überarbeitet — Headline + CTA + Auto-Import, kein PDF-Export sichtbar
  /* v1510 · Marcel 22.09.2026: "kannst du das alte Modul ausbauen ... wenn
     wir es einfach nicht brauchen, dann sollten wir es auch nicht abfragen."
     Hier standen openRND(), _hideRNDExtras(), _updateRNDHeadline(),
     _rndDealData() und submitRNDFromModule() - zusammen 221 Zeilen, die
     alle nur die alte Oberflaeche bedient haben und seit V144 nicht mehr
     erreichbar waren. Die beiden Helfer wurden ausschliesslich von openRND
     benutzt (nachgesehen: keine weiteren Aufrufer). */

  function submitRNDRequest() {
    var msg  = val('da-rnd-msg');
    var data = collectObjectData();
    var c    = cfg();
    var subject = 'Restnutzungsdauer-Gutachten — ' + (data.objekt.adresse || 'Objekt');
    var bodyText = buildEmailBody('expert', data, msg) +
                   '\n\n── Anfragetyp ──\nRestnutzungsdauer-Gutachten (manuell, Free/Starter/Investor)';
    submitWithFallback({
      kind: 'expert',
      to: c.expert && c.expert.email,
      subject: subject,
      body: bodyText,
      data: data,
      files: {}
    }, function(success, mode) {
      if (success) showSuccess('expert', c.expert.email, mode);
      else _daHinweis('Versand fehlgeschlagen.');
    });
  }

  // ───────────────────── BERATUNG / ZWEITE MEINUNG ─────────────────────
  function openConsult() {
    var data = collectObjectData();
    if (!data.objekt.adresse) {
      return _daHinweis('Bitte zuerst Adresse im Objekt-Tab erfassen.');
    }
    var c = cfg();
    var b = brand();
    var calUrl = (c.calendly && c.calendly.enabled && c.calendly.url) ? c.calendly.url : '';
    var calPrice = (c.calendly && c.calendly.priceLabel) || (c.consult.price60 ? fmtEur(c.consult.price60) + ' / Stunde' : '');

    var bookingHtml = calUrl
      ? '<a class="btn btn-primary" href="' + esc(calUrl) + '" target="_blank" rel="noopener">' +
          ico('calendar', 14) + ' Termin online buchen</a>' +
        '<div class="da-consult-cal-hint">Öffnet den Junker-Kalender in einem neuen Tab.</div>'
      : '<button class="btn btn-outline" onclick="DealPilotDealAction.bookSlot(60)">' +
          ico('calendar', 14) + ' Termin per E-Mail anfragen</button>';

    openModal({
      title: 'Beratung & Zweite Meinung',
      body: [
        '<div class="da-consult-grid">',
        '  <div class="da-consult-card">',
        '    <div class="da-consult-icon">' + ico('lightbulb', 24) + '</div>',
        '    <div class="da-consult-title">Schnell-Check</div>',
        '    <div class="da-consult-desc">Beschreibe dein Anliegen, lade Fotos hoch, Antwort per E-Mail innerhalb 1–2 Werktagen.</div>',
        '    <div class="da-consult-price">' + (c.consult.priceQuick === 0 ? 'Kostenlos bei Pro/Business' : fmtEur(c.consult.priceQuick)) + '</div>',
        '    <button class="btn btn-primary" onclick="DealPilotDealAction.openConsultQuick()">' + ico('mail', 14) + ' Anfrage stellen</button>',
        '  </div>',
        '  <div class="da-consult-card">',
        '    <div class="da-consult-icon">' + ico('calendar', 24) + '</div>',
        '    <div class="da-consult-title">Persönliches Gespräch</div>',
        '    <div class="da-consult-desc">Video oder Telefon, direkt im Kalender einen freien Slot wählen.</div>',
        '    <div class="da-consult-price">' + esc(calPrice) + '</div>',
        '    <div class="da-consult-options">',
              bookingHtml,
        '    </div>',
        '  </div>',
        '</div>',
        '<div class="da-consult-foot">',
        '  <a href="' + esc(b.website) + '" target="_blank" rel="noopener" class="da-consult-weblink">',
        ico('link', 13) + ' ' + esc(b.website.replace(/^https?:\/\//, '')),
        '  </a>',
        '</div>'
      ].join(''),
      foot: '<button class="btn btn-outline" onclick="DealPilotDealAction.closeModal()">Schließen</button>'
    });
  }

  function openConsultQuick() {
    var data = collectObjectData();
    var c = cfg();

    openModal({
      title: 'Schnell-Check anfragen',
      body: [
        renderObjectPreview(data),
        '<div class="da-cmt"><label>Was beschäftigt dich? *</label>',
        '  <textarea id="da-consult-msg" rows="5" placeholder="z.B. Unsicher wegen Lage / Sanierungsbedarf / Mietspiegel / Finanzierungsstruktur..."></textarea>',
        '</div>',
        '<div class="da-cmt"><label>Fotos (Innen/Außen, Risse, Schäden, alles was hilft)</label>',
        '  <input type="file" id="da-consult-photos" multiple accept="image/*" style="display:none" onchange="DealPilotDealAction._onPhotos(this,\'consult\')">',
        '  <button class="btn btn-outline" type="button" onclick="document.getElementById(\'da-consult-photos\').click()">' + ico('image', 14) + ' Fotos auswählen</button>',
        '  <span id="da-consult-photos-cnt" style="margin-left:10px;color:var(--muted);font-size:12px"></span>',
        '</div>'
      ].join(''),
      foot: [
        '<button class="btn btn-outline" onclick="DealPilotDealAction.openConsult()">← Zurück</button>',
        '<button class="btn btn-primary" onclick="DealPilotDealAction.submitConsultQuick()">' + ico('upload', 14) + ' Anfrage senden</button>'
      ].join('')
    });
  }

  function submitConsultQuick() {
    var msg  = val('da-consult-msg');
    if (!msg) return _daHinweis('Bitte beschreibe dein Anliegen.');

    var data = collectObjectData();
    var c    = cfg();
    var subject = 'Schnell-Check — ' + (data.objekt.adresse || 'Objekt');
    var bodyText = buildEmailBody('consult', data, msg);

    var photos = window._daPhotos.consult || [];
    var files = {};
    if (photos.length) files.fotos = photos;

    submitWithFallback({
      kind: 'consult',
      to: c.consult && c.consult.email,
      subject: subject,
      body: bodyText,
      data: data,
      files: files
    }, function(success, mode) {
      if (success) showSuccess('consult', c.consult.email, mode);
      else _daHinweis('Versand fehlgeschlagen.');
    });
  }

  function bookSlot(minutes) {
    var c = cfg();
    var price = (minutes === 30) ? c.consult.price30 : c.consult.price60;
    var data  = collectObjectData();

    // Stripe-Checkout vorbereitet — wenn Backend-Endpoint da, redirect.
    // Sonst: Termin-Anfrage per E-Mail.
    var token = null; try { token = localStorage.getItem('ji_token'); } catch(e){}

    fetch('/api/v1/checkout/consult', {
      method: 'POST',
      headers: Object.assign({'Content-Type':'application/json'}, token ? {'Authorization':'Bearer '+token} : {}),
      body: JSON.stringify({ minutes: minutes, objekt: data })
    })
      .then(function(r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function(j) {
        if (j && j.url) window.location.href = j.url;
        else throw new Error('No URL');
      })
      .catch(function() {
        // Fallback: per E-Mail anfragen
        return _daFrage({ titel: 'Online-Buchung noch nicht aktiviert',
          text: 'Möchtest du stattdessen einen ' + minutes + '-Min-Termin (' + fmtEur(price) + ') per E-Mail anfragen?', ja: 'Per E-Mail anfragen' }).then(function (ok) {
        if (!ok) return;

        var subject = 'Termin-Anfrage ' + minutes + ' Min — ' + (data.objekt.adresse || 'Objekt');
        var note    = 'Ich möchte einen ' + minutes + '-Minuten-Beratungstermin (' + fmtEur(price) + ') buchen.\n\n'
                    + 'Bitte schickt mir 2-3 Terminvorschläge.';
        var bodyText = buildEmailBody('consult', data, note);

        submitWithFallback({
          kind: 'consult',
          to: c.consult && c.consult.email,
          subject: subject,
          body: bodyText,
          data: data,
          files: {}
        }, function(success, mode) {
          if (success) showSuccess('consult', c.consult.email, mode);
          else _daHinweis('Versand fehlgeschlagen.');
        });
        });
      });
  }

  // ──────────────────────── Init / Public API ────────────────────────
  function init() {
    // Tab erst rendern wenn Section existiert
    if (!$('s8')) return;
    renderTab();

    // Bei Tab-Wechsel auf s8 Werte aktualisieren (DSCR/LTV könnten sich geändert haben)
    document.addEventListener('click', function(e) {
      var t = e.target.closest && e.target.closest('.tab');
      if (t) setTimeout(refreshTabIfActive, 80);
    });
  }

  function refreshTabIfActive() {
    var sec = $('s8');
    if (sec && sec.classList.contains('active')) {
      // Nur die Vorschau-Werte updaten, Karten-Struktur bleibt
      refreshProgressLabels();
    }
  }

  // V142: RND-Wizard öffnen (statt direkter Expert-Anfrage)
  // Der Wizard führt durch 8 Schritte (v3262: Sachverständiger raus), rechnet automatisch RND + AfA-Vergleich,
  // zeigt das Ergebnis mit "Lohnt sich"-Bewertung und bietet danach Optionen:
  //   - Vollständiges Gutachten anfragen (Expert-Maske)
  //   - PDF/DOCX direkt exportieren
  function openExpertWithRnd() {
    if (typeof window.DealPilotRND_Wizard === 'undefined' ||
        typeof window.DealPilotRND_Wizard.open !== 'function') {
      // Fallback wenn Wizard noch nicht geladen
      console.warn('[deal-action] RND-Wizard nicht verfügbar, falle zurück auf Expert-Maske');
      return openExpertFallbackRnd();
    }
    // Aktuelles Objekt als Prefill
    var prefill = _getRndPrefill();
    window.DealPilotRND_Wizard.open({
      prefill: prefill,
      onComplete: function(gutachtenState) {
        _showRndWizardResult(gutachtenState);
      }
    });
  }

  // V142: Liefert Prefill-Daten für den RND-Wizard aus dem aktuellen Objekt
  // V151: DOM-IDs korrigiert — Live-HTML nutzt 'str' nicht 'input-str' etc.
  // V154: objart-Kurz-Code wird auf Wizard-Langlabel gemappt, damit das
  //       Dropdown im Wizard die richtige Option vorauswählt.
  function _getRndPrefill() {
    var prefill = {};
    /* v1856 · Marcel: „Geben wir die jetzt nicht schon im Tab Objekt ein?
       Wenn wir das haben, können wir die dann mit übertragen." Die acht
       Modernisierungsangaben (mod_*, Anlage 2) und die Gewerke-Stufen
       (ausst_*, über denselben Rechenkern rnd-calc.mapDealPilotObject) reisen
       in den Wizard — Schritt 5 und 6 sind dann vorbelegt, nicht leer. Der
       Wizard mischt Objekte tief (buildInitialState), eine leere Angabe
       bleibt beim Standard. */
    try {
      var _mod = {}, _modMap = { dach: 'mod_dach', fenster: 'mod_fenster', leitungen: 'mod_leitungen', heizung: 'mod_heizung',
                                 aussenwand: 'mod_aussenwand', baeder: 'mod_baeder', innenausbau: 'mod_innenausbau', grundriss: 'mod_grundriss' };
      var _n = 0;
      Object.keys(_modMap).forEach(function (k) { var el = document.getElementById(_modMap[k]); var v = el ? String(el.value || '').trim() : ''; if (v) { _mod[k] = v; _n++; } });
      if (_n) prefill.mod = _mod;
      /* v1860 · Schritt 3 „Bauliche Anlagen" verlangt Bedachung, Fenster,
         Heizungsart (ohne sie geht „Weiter" nicht) — Marcel: „Bedachung,
         Fenster, Heizungsart, das haben wir ja alles." Übersetzt aus den
         Objektfeldern; wo das Objekt weniger weiß als der Wizard fragt
         (Dachform, Rahmen, Brennstoff), steht der häufigste Fall und der
         Nutzer sieht ihn vorbelegt — er ist ein Vorschlag, kein Befund. */
      var _g = function (id) { var el = document.getElementById(id); return el ? String(el.value || '').trim() : ''; };
      var _roof = _g('eq_roof'), _win = _g('eq_windows'), _heat = _g('eq_heating'), _nhkDach = _g('nhk_dach'), _bad = _g('bad_anz');
      var _bedachung = _roof === 'SCHIEFER' ? 'Schieferdach' : _roof === 'METALL' ? 'Metalldach (Zink/Kupfer)' : _roof === 'DACHPAPPE' ? 'Flachdach (Bitumen)'
        : _roof === 'DACHPFANNEN' ? (_nhkDach === '3' ? 'Flachdach (Bitumen)' : 'Satteldach mit Tonziegeln') : '';
      var _fenster = /^(EINFACH|KASTENFENSTER)$/.test(_win) ? 'einfach verglast' : /^(ZWEIFACHVERGLASUNG|ISOLIERVERGLASUNG)$/.test(_win) ? '2-fach Verglasung, Kunststoff'
        : /^(DREIFACHVERGLASUNG|SPEZIALVERGLASUNG|RAUMHOHE_VERGLASUNG)$/.test(_win) ? '3-fach Verglasung, Kunststoff' : '';
      var _heizung = _heat === 'ZENTRALHEIZUNG' ? 'Gas-Zentralheizung' : _heat === 'FUSSBODENHEIZUNG' ? 'Gas-Brennwertheizung' : '';
      if (_bedachung) prefill.bedachung = _bedachung;
      if (_fenster) prefill.fenster = _fenster;
      if (_heizung) prefill.heizungsart = _heizung;
      if (_bad) prefill.anzahl_baeder = _bad;
      /* Schritt 4 „Gebäudetechnik" verlangt Brennstoff und Warmwasser — beide
         folgen der Heizungsart (Gas-Zentral → Erdgas, zentral über Kessel);
         die Energieklasse heißt im Wizard `energieklasse`, nicht ds2_energie. */
      if (_heizung) { prefill.brennstoff = 'Erdgas'; prefill.warmwasser = 'zentral über Heizkessel'; }
      var _ek = _g('ds2_energie'); if (_ek) prefill.energieklasse = _ek;
      if (window.DealPilotRND && typeof DealPilotRND.mapDealPilotObject === 'function' && typeof collectData === 'function') {
        var _m = DealPilotRND.mapDealPilotObject(collectData());
        if (_m && _m.gewerkeBewertung) prefill.gewerke = _m.gewerkeBewertung;
      }
    } catch (e) { try { console.warn('[deal-action] RND-Vorbelegung aus dem Objekt:', e.message); } catch (_) {} }
    // Erst versuchen mit echten Live-IDs (V125+), Fallback mit input-Prefix
    var fieldMap = {
      // Wizard-Feld    : [Live-ID,        Fallback-ID]
      'baujahr':         ['baujahr',       'input-baujahr'],
      'wohnflaeche':     ['wfl',           'input-wfl'],
      'kp':              ['kp',            'input-kp'],
      'geb_ant':         ['geb_ant',       'input-geb-ant'],
      'str':             ['str',           'input-str'],
      'hnr':             ['hnr',           'input-hnr'],
      'plz':             ['plz',           'input-plz'],
      'ort':             ['ort',           'input-ort'],
      'kuerzel':         ['kuerzel',       'input-kuerzel'],
      'mea':             ['mea',           'input-mea'],
      'grenz':           ['grenz',         'input-grenz'],
      'afa_satz':        ['afa_satz',      'input-afa-satz'],
      'objart':          ['objart',        'input-objart'],  // Kurz-Code raw
      'ds2_energie':     ['ds2_energie',   'input-ds2-energie'],
      'ds2_zustand':     ['ds2_zustand',   'input-ds2-zustand']
    };
    /* v1503 · gemessen am 21.09.2026 an Rinteln: ds2_energie und ds2_zustand
       kamen als "- keine Angabe" und "- bitte waehlen" im Wizard an. Beide
       Felder sind LEERE Auswahllisten; `el.value` ist '', und der Rueckfall
       auf `el.textContent` liest dann den Text ALLER Optionen. Eine leere
       Liste wurde so zu einer Angabe - dieselbe Sorte Fehler wie die
       Vorbelegungen im BMF-Modal. Bei Eingabefeldern gilt nur der Wert. */
    Object.keys(fieldMap).forEach(function(wizField) {
      var ids = fieldMap[wizField];
      for (var i = 0; i < ids.length; i++) {
        var el = document.getElementById(ids[i]);
        if (!el) continue;
        var istFeld = /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName);
        var val = istFeld ? (el.value || '') : (el.value || el.textContent || '');
        val = String(val).trim();
        if (val) { prefill[wizField] = val; break; }
      }
    });

    // V154: Kurz-Code aus Objekt-Tab → Langlabel im Wizard-Dropdown
    // (Wizard zeigt "Eigentumswohnung", Backend speichert "ETW")
    var objartLabelMap = {
      'ETW':    'Eigentumswohnung',
      'EFH':    'Einfamilienhaus',
      'MFH':    'Mehrfamilienhaus',
      'DHH':    'Doppelhaushälfte',
      'RH':     'Reihenhaus',
      'BUERO':  'Bürogebäude',
      'GESCH':  'Geschäftshaus',
      'HOTEL':  'Hotel',
      'GEW':    'Gewerbe-/Industriegebäude',
      'Gewerbe':'Gewerbe-/Industriegebäude',  // V124-Legacy
      'GAR':    'Garage / Stellplatz',
      'GRST':   'Unbebautes Grundstück'   /* v2241 */
    };
    if (prefill.objart) {
      prefill.objekt_typ = objartLabelMap[prefill.objart] || prefill.objart;
    }

    // V151: Adresse + Objekt-Bezeichnung als Komposit-Feld
    if (prefill.str || prefill.hnr || prefill.plz || prefill.ort) {
      prefill.objekt_adresse =
        (prefill.str || '') + ' ' + (prefill.hnr || '') +
        ((prefill.plz || prefill.ort) ? ', ' + (prefill.plz || '') + ' ' + (prefill.ort || '') : '');
      prefill.objekt_adresse = prefill.objekt_adresse.trim().replace(/\s+/g, ' ');
    }
    /* v2257 · Hier stand `prefill.einheit = prefill.mea`. Gemessen am
       15.10.2026: der Miteigentumsanteil (12 %) erschien im Wizard als
       „Einheit / Bezeichnung: 12" - und ging so in die Gutachten-Anfrage.
       Das Objekt fuehrt keine Wohnungsbezeichnung; das Feld bleibt leer. */
    if (prefill.kuerzel) prefill.kuerzel_kurz = prefill.kuerzel;

    /* v1503 · Marcel: "schau, ob wir alle Felder schon vorbefuellen, die wir
       vorbefuellen koennen."
       Gemessen: Strasse, PLZ, Ort und E-Mail des Auftraggebers blieben LEER,
       obwohl sie in den Einstellungen stehen - nur unter anderen Namen. Hier
       wurde nach user_str/user_plz/user_ort/user_email gesucht, gespeichert
       sind sie als pdf_address/pdf_plz/pdf_city/pdf_email. Ein
       Namensraum-Irrtum, der still nichts findet.
       Zweite Quelle ist das Branding - dasselbe, aus dem die PDFs ihren
       Absender nehmen. Und wie dort gilt: steht im Namensfeld eine
       E-Mail-Adresse, ist das kein Name. */
    try {
      var settings = JSON.parse(localStorage.getItem('dp_user_settings') || '{}');
      var marke = {};
      try {
        if (window.DealPilotConfig && DealPilotConfig.branding &&
            typeof DealPilotConfig.branding.get === 'function') {
          marke = DealPilotConfig.branding.get() || {};
        }
      } catch(e2) {}
      function istMail(s){ return /\S+@\S+\.\S+/.test(String(s || '')); }
      function nimm(){
        for (var i = 0; i < arguments.length; i++) {
          var v = arguments[i];
          if (v != null && String(v).trim() !== '') return String(v).trim();
        }
        return '';
      }
      var name = nimm(settings.user_name, marke.name, marke.company);
      if (istMail(name)) name = nimm(settings.user_company, marke.company);
      var mail = nimm(settings.pdf_email, settings.user_email, marke.email,
                      istMail(settings.user_name) ? settings.user_name : '');
      var str  = nimm(settings.pdf_address, settings.user_str, marke.address);
      var plz  = nimm(settings.pdf_plz, settings.user_plz, marke.plz);
      var ort  = nimm(settings.pdf_city, settings.user_ort, marke.city);
      /* v1509 · Marcel: "am Schluss die E-Mail-Adresse, die haben wir ja
         meistens auch, dann koennen wir das auch uebernehmen."
         Schritt 8 des Wizards fragt Name, E-Mail und Erstellungsort des
         SACHVERSTAENDIGEN - bei Marcel ist das er selbst. Die Angaben stehen
         in denselben Einstellungen, aus denen der Absender der PDFs kommt. */
      if (name) prefill.sv_name = name;
      if (mail) prefill.sv_email = mail;
      if (ort)  prefill.erstellungsort = ort;
      if (name) prefill.auftraggeber_name    = name;
      if (mail) prefill.auftraggeber_email   = mail;
      if (str)  prefill.auftraggeber_strasse = str;
      if (plz)  prefill.auftraggeber_plz     = plz;
      if (ort)  prefill.auftraggeber_ort     = ort;
    } catch(e) {}
    // Stichtag = heute
    prefill.stichtag = new Date().toISOString().slice(0, 10);

    /* v1608 · Der Modernisierungsgrad aus dem Objekt in den Assistenten.
       Seit v1608 fragt der Sprechlauf die acht Bauteile nach Anlage 2
       und legt sie als Objektfelder ab (mod_dach, mod_fenster, ...).
       Ohne diese Zeilen fragt der Assistent dieselben acht Dinge gleich
       noch einmal - und der Nutzer haette zu Recht das Gefuehl, dass
       ihm niemand zuhoert.

       buildInitialState() fuehrt Objekte zusammen statt sie zu
       ersetzen, `mod` kommt also vollstaendig an. */
    try {
      var _mod = {};
      ['dach', 'fenster', 'leitungen', 'heizung', 'aussenwand',
       'baeder', 'innenausbau', 'grundriss'].forEach(function (k) {
        var el = document.getElementById('mod_' + k);
        var v = el && el.value ? String(el.value).trim() : '';
        if (v) _mod[k] = v;
      });
      if (Object.keys(_mod).length) prefill.mod = _mod;
    } catch (e) {}

    /* v1598b · Gebaeudeanteil und Grenzsteuersatz fuer den AfA-Vergleich.
       Ohne sie rechnete der Ergebnisschirm des Assistenten auf dem
       Rueckfallwert 200.000 EUR - bei einem Objekt fuer 743.000 EUR
       standen dort 4.000 EUR Standard-AfA statt 11.888 EUR.

       rnd-wizard.js hat dafuer eine eigene Funktion, prefillFromDealPilot(),
       die genau das richtig ausrechnet. Sie wird exportiert und von
       NIEMANDEM aufgerufen (gemessen am 24.09.2026: ein grep ueber
       frontend/js findet nur Definition und Export). Gefuettert wird der
       Assistent von hier - also gehoeren die beiden Werte hierher.

       Die Namen mit _dp davor sind die, die buildInitialState in den
       State durchreicht und computeAfaEstimate dort wieder abholt.

       Gerechnet wird mit parseDe - dem Parser, den calc.js fuer JEDES
       Feld benutzt. Ein eigener parseFloat haette den deutschen
       Tausenderpunkt als Dezimalpunkt gelesen: "743.000 €" wurde im
       Trockenlauf zu 743, der Gebaeudeanteil damit zu 557 EUR. */
    var _pd  = (typeof window.parseDe === 'function') ? window.parseDe : parseFloat;
    var _kp  = _pd(prefill.kp) || 0;
    var _ga  = _pd(prefill.geb_ant) || 80;
    var _grz = _pd(prefill.grenz) || 42;
    /* v2269 · Dieselbe Gebaeude-Basis wie der Reiter Steuer (calc.js gebAHK):
       (Kaufpreis - Inventar + Nebenkosten) x Gebaeudeanteil. Hier stand
       Kaufpreis x Gebaeudeanteil - mit Inventar, ohne Nebenkosten (Ravensberger
       Weg 38: 924.668 statt 919.448 EUR, Mehr-AfA +9.698 statt ~9.643). */
    var _inv = (typeof window.dpInventarSumme === 'function') ? window.dpInventarSumme() : (_pd(prefill.moebl) || 0);
    var _nkP = ['makler_p', 'notar_p', 'gba_p', 'gest_p', 'ji_p'].reduce(function (s, id) {
      var e = document.getElementById(id); return s + ((e && _pd(e.value)) || 0); }, 0);
    if (_kp > 0) prefill._dpGebaeudeanteil = (Math.max(0, _kp - _inv) + _kp * _nkP / 100) * _ga / 100;
    /* v3006c · dieselbe Rechnung wie calc.js: Kern DealKpis (GrESt ohne Inventar, Nebenkosten anteilig) */
    if (_kp > 0 && window.DealKpis && DealKpis.nebenkosten && DealKpis.gebaeudeAhk) {
      var _p5 = { kp: _kp, inventar: _inv };
      ['makler_p', 'notar_p', 'gba_p', 'gest_p', 'ji_p'].forEach(function (id) { var e = document.getElementById(id); _p5[id] = (e && _pd(e.value)) || 0; });
      var _nkE = DealKpis.nebenkosten(_p5);
      prefill._dpGebaeudeanteil = DealKpis.gebaeudeAhk({ kp: _kp, nk: _nkE.summe, nkNurImmo: _nkE.grest, nkAbzug: (window.State && State.gs_kosten_ak) || 0, gebAntPct: _ga, inventar: _inv }).gebAhk;
    }
    prefill._dpGrenzsteuersatz = _grz / 100;

    console.log('[RND-Wizard] Prefill ermittelt:', prefill);
    return prefill;
  }

  // V142: Zeigt nach Wizard-Abschluss das Ergebnis mit "Lohnt sich"-Bewertung
  function _showRndWizardResult(gutachtenState) {
    if (typeof window.DealPilotRND === 'undefined' || typeof window.DealPilotRND.calcAll !== 'function') {
      _daHinweis('RND-Modul nicht verfügbar.');
      return;
    }

    // Berechnung durchführen
    var calcInput = _buildCalcInputFromWizard(gutachtenState);
    var result;
    try {
      result = window.DealPilotRND.calcAll(calcInput);
    } catch (e) {
      console.error('[RND] Berechnung fehlgeschlagen:', e);
      _daHinweis('Berechnung fehlgeschlagen: ' + e.message);
      return;
    }

    // AfA-Vergleich
    var afa = null;
    try {
      var gebAnt = parseFloat(gutachtenState.geb_ant) || 80;
      var kp = parseFloat(gutachtenState.kp) || 0;
      var grenz = (parseFloat(gutachtenState.grenz) || 42) / 100;
      var standardAfa = (parseFloat(gutachtenState.afa_satz) || 2) / 100;
      if (kp > 0) {
        afa = window.DealPilotRND.calcAfaVergleich({
          gebaeudeanteil: kp * gebAnt / 100,
          rnd: result.final_rnd,
          grenzsteuersatz: grenz,
          standardAfaSatz: standardAfa,
          gutachterkosten: 1500,
          abzinsung: 0.03,
          haltedauer: (window.State && State.btj > 0) ? State.btj : undefined,   /* v3402: Vorteil bis zum Verkauf (Betrachtungszeitraum) */
          verkaufSteuerpflichtig: (window.DealPilotMandanten && DealPilotMandanten.steuerParameter && DealPilotMandanten.steuerParameter()) ? true : undefined
        });
      }
    } catch (e) { console.warn('[RND] AfA-Vergleich nicht möglich:', e); }

    // V150: GND und Alter im Result anreichern (waren vorher '?')
    try {
      var bj = parseInt(gutachtenState.baujahr, 10);
      if (bj && !result.alter) {
        var stichtagYear = gutachtenState.stichtag
          ? new Date(gutachtenState.stichtag).getFullYear()
          : new Date().getFullYear();
        result.alter = stichtagYear - bj;
      }
      if (!result.gnd) {
        if (typeof DealPilotRND_GND !== 'undefined' && DealPilotRND_GND.getDefault) {
          result.gnd = DealPilotRND_GND.getDefault(gutachtenState.objekt_typ) || 80;
        } else {
          result.gnd = 80; // v1426: Anlage 1 ImmoWertV, Wohngebaeude
        }
      }
    } catch (e) { console.warn('[RND] Result-Enrichment fehlgeschlagen:', e); }

    /* ═══ v2068 · DAS ERGEBNIS WIRD FESTGEHALTEN, NICHT NUR GEZEIGT ════
       Marcel, 10.10.2026: „sind alle rnd daten … mit drin? greift das
       auch bei der pilot analyse?"

       GEMESSEN am Export ueber 22 Objekte: `afa_rnd_jahre` war bei
       NULL davon belegt. Der Wizard liest `mod_*` und `ausst_*`, rechnet
       die Restnutzungsdauer nach Anlage 2 - und zeigte sie in einem
       Fenster, das man wegklickt. Danach war sie weg.

         > Eine Zahl, die nur im Fenster steht, ist fuer jeden anderen
         > Weg nicht vorhanden: nicht im Export, nicht im Piloten, nicht
         > im naechsten Jahr.

       WAS HIER NICHT PASSIERT: `afa_rnd_jahre` wird NICHT ueberschrieben.
       Das Feld ist eine Eingabe des Nutzers und kann eine andere Zahl
       tragen - etwa aus einem echten Gutachten. Der Wizard ist ein
       Vorschlag, und ein Vorschlag, der sich selbst einsetzt, ist keiner.

       Festgehalten wird das ERGEBNIS mit seiner Herkunft, nach dem
       Muster von `_mfh`: Fenster-Merker, den `storage.js` beim Speichern
       mitnimmt. */
    try {
      window._dpRnd = {
        rnd_jahre: result.final_rnd || null,
        gnd_jahre: result.gnd || null,
        alter_jahre: result.alter || null,
        punkte: (result.modernisierung && result.modernisierung.punkte) || null,
        verfahren: result.verfahren || 'Anlage 2 ImmoWertV',
        /* Der AfA-Vergleich, falls er gerechnet werden konnte. */
        afa_vorteil_eur: afa && afa.barwert_vorteil != null ? afa.barwert_vorteil : null,
        stand: new Date().toISOString().slice(0, 10)
      };
      if (typeof window.markDirty === 'function') window.markDirty();
    } catch (e) { try { console.warn('[RND] Ergebnis nicht gemerkt', e); } catch (x) {} }

    _renderRndResultModal(gutachtenState, result, afa);
  }

  function _buildCalcInputFromWizard(g) {
    // Mapping der Wizard-Felder auf calcAll-Input
    return {
      baujahr: parseInt(g.baujahr, 10) || 1980,
      stichtag: g.stichtag || new Date().toISOString().slice(0,10),
      gnd: g.gnd || null,  // wird aus GND-Tabelle ermittelt falls nicht gesetzt
      objekt_typ: g.objekt_typ,
      gewerkeBewertung: g.gewerkeBewertung || {},
      modPoints: g.modPoints || 0,
      schaeden: g.schaeden || []
    };
  }

  function _renderRndResultModal(state, result, afa) {
    // Lohnt-Sich-Bewertung
    var lohntStufe = 'unklar';
    var lohntText = '';
    var lohntFarbe = '#7A7370';
    if (afa) {
      if (afa.ampel === 'gruen') { lohntStufe = 'klar lohnenswert'; lohntFarbe = '#3FA56C'; }
      else if (afa.ampel === 'gelb') { lohntStufe = 'grenzwertig'; lohntFarbe = 'var(--wl-c9a84c, #C9A84C)'; }
      else { lohntStufe = 'nicht lohnenswert'; lohntFarbe = '#B8625C'; }
      lohntText = (afa.empfehlung || '');
    } else if (result.final_rnd && result.final_rnd <= 30) {
      lohntStufe = 'wahrscheinlich lohnenswert';
      lohntFarbe = '#3FA56C';
      lohntText = 'RND ' + result.final_rnd + ' Jahre, i.d.R. attraktiver AfA-Hebel.';
    } else {
      lohntStufe = 'eher nicht lohnenswert';
      lohntFarbe = 'var(--wl-c9a84c, #C9A84C)';
      lohntText = 'RND ' + (result.final_rnd || '?') + ' Jahre, kaum Steuerhebel.';
    }

    var fmtE = function(v) {
      if (typeof v !== 'number' || !isFinite(v)) return '–';
      return v.toLocaleString('de-DE', { maximumFractionDigits: 0 }) + ' €';
    };

    var modal = document.createElement('div');
    modal.id = 'rnd-result-modal';
    modal.className = 'da-modal-overlay';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.5);z-index:9998;display:flex;align-items:center;justify-content:center;padding:20px';

    var afaHtml = '';
    if (afa) {
      afaHtml = [
        '<div style="margin-top:20px;display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:14px">',
        '  <div><div style="font-size:10px;font-weight:700;color:var(--wl-c9a84c, #C9A84C);letter-spacing:0.6px">STANDARD-AfA</div><div style="font-family:Cormorant Garamond,serif;font-size:22px;font-weight:600;color:#2A2727">' + (afa.afa_standard.satz_pct || '–') + ' %</div><div style="font-size:12px;color:#7A7370">' + fmtE(afa.afa_standard.jahresbetrag) + '/Jahr</div></div>',
        '  <div><div style="font-size:10px;font-weight:700;color:var(--wl-c9a84c, #C9A84C);letter-spacing:0.6px">KURZ-AfA (RND)</div><div style="font-family:Cormorant Garamond,serif;font-size:22px;font-weight:600;color:#2A2727">' + (afa.afa_kurz.satz_pct || '–') + ' %</div><div style="font-size:12px;color:#7A7370">' + fmtE(afa.afa_kurz.jahresbetrag) + '/Jahr</div></div>',
        '  <div><div style="font-size:10px;font-weight:700;color:var(--wl-c9a84c, #C9A84C);letter-spacing:0.6px">MEHR STEUER/JAHR</div><div style="font-family:Cormorant Garamond,serif;font-size:22px;font-weight:600;color:#3FA56C">' + fmtE(afa.steuerersparnis_jahr) + '</div></div>',
        '  <div><div style="font-size:10px;font-weight:700;color:var(--wl-c9a84c, #C9A84C);letter-spacing:0.6px">NETTO-VORTEIL</div><div style="font-family:Cormorant Garamond,serif;font-size:22px;font-weight:600;color:#2A2727">' + fmtE(afa.netto_vorteil) + '</div><div style="font-size:12px;color:#7A7370">nach Gutachter-Kosten</div></div>',
        '</div>'
      ].join('');
    }

    modal.innerHTML = [
      '<div style="background:#fff;border-radius:8px;max-width:780px;width:100%;max-height:90vh;overflow-y:auto;padding:32px 36px;box-shadow:0 10px 40px rgba(0,0,0,0.2)">',
      '  <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:18px">',
      '    <div>',
      '      <div style="font-family:Cormorant Garamond,serif;font-size:26px;font-weight:600;color:#2A2727">RND-Analyse Ergebnis</div>',
      '      <div style="color:#7A7370;font-size:13px;margin-top:2px">' + (state.str || '') + ' ' + (state.hnr || '') + ', ' + (state.plz || '') + ' ' + (state.ort || '') + '</div>',
      '    </div>',
      '    <button onclick="document.getElementById(\'rnd-result-modal\').remove()" style="background:transparent;border:none;font-size:24px;cursor:pointer;color:#7A7370">×</button>',
      '  </div>',
      '  <div style="background:' + lohntFarbe + ';color:#fff;padding:14px 20px;border-radius:6px;margin-bottom:18px">',
      '    <div style="font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;opacity:0.9">Bewertung</div>',
      '    <div style="font-family:Cormorant Garamond,serif;font-size:24px;font-weight:600;margin-top:2px">' + lohntStufe.charAt(0).toUpperCase() + lohntStufe.slice(1) + '</div>',
      '    <div style="font-size:13px;margin-top:4px;opacity:0.95">' + lohntText + '</div>',
      '  </div>',
      '  <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:14px;margin-bottom:8px">',
      '    <div><div style="font-size:10px;font-weight:700;color:var(--wl-c9a84c, #C9A84C);letter-spacing:0.6px">RESTNUTZUNGSDAUER</div><div style="font-family:Cormorant Garamond,serif;font-size:32px;font-weight:600;color:#2A2727">' + (result.final_rnd || '?') + ' J.</div></div>',
      '    <div><div style="font-size:10px;font-weight:700;color:var(--wl-c9a84c, #C9A84C);letter-spacing:0.6px">GND</div><div style="font-family:Cormorant Garamond,serif;font-size:32px;font-weight:600;color:#2A2727">' + (result.gnd || '?') + ' J.</div></div>',
      '    <div><div style="font-size:10px;font-weight:700;color:var(--wl-c9a84c, #C9A84C);letter-spacing:0.6px">ALTER</div><div style="font-family:Cormorant Garamond,serif;font-size:32px;font-weight:600;color:#2A2727">' + (result.alter || '?') + ' J.</div></div>',
      '  </div>',
      afaHtml,
      '  <div style="margin-top:20px;padding:14px 18px;background:#FAF6E8;border-radius:4px;font-size:12px;color:#7A7370;line-height:1.5">',
      '    <strong style="color:#2A2727">Rechtliche Basis:</strong> §7 Abs. 4 Satz 2 EStG, BFH IX R 25/19 (28.07.2021). Eine kürzere RND als die Standard-50-J. ist anerkennungsfähig durch Sachverständigen-Gutachten.',
      '  </div>',
      '  <div style="margin-top:20px;display:flex;gap:10px;flex-wrap:wrap;justify-content:flex-end">',
      '    <button class="btn btn-outline" onclick="document.getElementById(\'rnd-result-modal\').remove()">Schließen</button>',
      '    <button class="btn btn-primary" onclick="DealPilotDealAction._rndOrderExpert()">Jetzt Anfrage senden →</button>',
      '  </div>',
      '</div>'
    ].join('');
    document.body.appendChild(modal);

    // State für Anfrage cachen
    window._lastRndResult = { state: state, result: result, afa: afa };
  }

  // ─── V149: Anfrage an Junker-Backend senden (statt PDF/DOCX-Export) ───
  function _rndOrderExpert() {
    var r = window._lastRndResult;
    if (!r) {
      _daHinweis('Keine Wizard-Daten zum Senden vorhanden.');
      return;
    }
    /* v1447 · Backlog v22 Punkt 22: Marcels Entscheidung - direkt an Gutachten.org.
       Der alte Weg (JSON an /rnd-request, Mail an Junker) bleibt nur als Rueckfall. */
    if (window.DpGutachtenOrg && typeof window.DpGutachtenOrg.anfragen === "function") return window.DpGutachtenOrg.anfragen(r);

    // Vollständiges JSON-Payload für späteren Import im RND-Modul
    var payload = {
      typ: 'rnd_gutachten_anfrage',
      version: 'V149',
      timestamp: new Date().toISOString(),
      wizard_state: r.state,         // Komplette Wizard-Eingaben
      wizard_result: r.result,        // Berechnete RND + Zwischenergebnisse
      wizard_afa: r.afa,              // AfA-Vergleich
      meta: {
        user_agent: navigator.userAgent,
        absender: (window.DealPilotConfig && window.DealPilotConfig.branding && window.DealPilotConfig.branding.get && window.DealPilotConfig.branding.get().user_email) || null
      }
    };

    // Bestätigungs-Modal mit Loading-State
    var oldModal = document.getElementById('rnd-result-modal');
    if (oldModal) oldModal.remove();

    var confirmModal = document.createElement('div');
    confirmModal.id = 'rnd-anfrage-modal';
    confirmModal.style.cssText = 'position:fixed;inset:0;background:rgba(42,39,39,0.65);z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px;backdrop-filter:blur(3px)';
    confirmModal.innerHTML =
      '<div style="background:#fff;border-radius:12px;max-width:520px;width:100%;padding:32px;text-align:center;border:1px solid var(--wl-c9a84c, #C9A84C);box-shadow:0 30px 80px rgba(0,0,0,0.5)">' +
      '  <div id="rnd-anfrage-spinner" style="width:48px;height:48px;border:4px solid #FAF6E8;border-top-color:var(--wl-c9a84c, #C9A84C);border-radius:50%;margin:0 auto 20px;animation:rnd-spin 0.8s linear infinite"></div>' +
      '  <h3 style="margin:0 0 8px;font-family:\'Cormorant Garamond\',serif;font-size:22px;color:#2A2727;font-weight:600">Anfrage wird gesendet…</h3>' +
      '  <p style="margin:0;font-size:13px;color:#7A7370;line-height:1.6">Die Wizard-Daten werden übermittelt für die Erstellung eines vollständigen RND-Gutachtens durch ' + _brandCompany() + '.</p>' +
      '  <style>@keyframes rnd-spin { to { transform: rotate(360deg) } }</style>' +
      '</div>';
    document.body.appendChild(confirmModal);

    // POST an Backend
    fetch('/api/v1/rnd-request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify(payload)
    }).then(function(resp) {
      return resp.ok ? resp.json() : Promise.reject(new Error('HTTP ' + resp.status));
    }).then(function(data) {
      _rndShowAnfrageSuccess(data && data.request_id);
    }).catch(function(err) {
      // Auch bei Fehler: JSON-Download als Fallback anbieten,
      // damit die Wizard-Eingaben nicht verloren gehen
      console.error('[RND] Anfrage-Submit fehlgeschlagen:', err);
      _rndShowAnfrageFallback(payload, err);
    });
  }

  function _rndShowAnfrageSuccess(requestId) {
    var modal = document.getElementById('rnd-anfrage-modal');
    if (!modal) return;
    modal.innerHTML =
      '<div style="background:#fff;border-radius:12px;max-width:520px;width:100%;padding:32px;text-align:center;border:1px solid #3FA56C;box-shadow:0 30px 80px rgba(0,0,0,0.5)">' +
      '  <div style="width:56px;height:56px;background:#3FA56C;border-radius:50%;margin:0 auto 18px;display:flex;align-items:center;justify-content:center;font-size:32px;color:#fff">✓</div>' +
      '  <h3 style="margin:0 0 12px;font-family:\'Cormorant Garamond\',serif;font-size:24px;color:#2A2727;font-weight:600">Anfrage erfolgreich übermittelt</h3>' +
      '  <p style="margin:0 0 20px;font-size:13px;color:#7A7370;line-height:1.6">Ihre RND-Gutachten-Anfrage wurde an ' + _brandCompany() + ' gesendet.' +
            (requestId ? ' Referenz-Nr.: <strong style="color:#2A2727">' + requestId + '</strong>' : '') +
      '    <br><br>Sie erhalten in Kürze eine Bestätigung per E-Mail.' +
      '  </p>' +
      '  <button class="btn btn-primary" onclick="document.getElementById(\'rnd-anfrage-modal\').remove()" style="padding:10px 28px">Schließen</button>' +
      '</div>';
  }

  function _rndShowAnfrageFallback(payload, err) {
    var modal = document.getElementById('rnd-anfrage-modal');
    if (!modal) return;

    // JSON-Download URL erzeugen (für Fallback "manuell senden")
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var filename = 'rnd-anfrage-' + new Date().toISOString().slice(0,10) + '.json';

    modal.innerHTML =
      '<div style="background:#fff;border-radius:12px;max-width:560px;width:100%;padding:32px;border:1px solid var(--wl-c9a84c, #C9A84C);box-shadow:0 30px 80px rgba(0,0,0,0.5)">' +
      '  <div style="width:56px;height:56px;background:#E8B84F;border-radius:50%;margin:0 auto 18px;display:flex;align-items:center;justify-content:center;font-size:32px;color:#fff">!</div>' +
      '  <h3 style="margin:0 0 12px;font-family:\'Cormorant Garamond\',serif;font-size:22px;color:#2A2727;font-weight:600;text-align:center">Server zurzeit nicht erreichbar</h3>' +
      '  <p style="margin:0 0 18px;font-size:13px;color:#7A7370;line-height:1.6;text-align:center">' +
      '    Die Anfrage konnte nicht direkt an ' + _brandCompany() + ' gesendet werden ' +
      '    <span style="color:#a04943">(' + (err && err.message ? err.message : 'Verbindungsfehler') + ')</span>.<br><br>' +
      '    <strong style="color:#2A2727">Alternative:</strong> Bitte laden Sie die Daten herunter und senden sie per E-Mail an ' +
      '    <a href="mailto:info@dealpilot.immo" style="color:var(--wl-c9a84c, #C9A84C);text-decoration:none;font-weight:600">info@dealpilot.immo</a>.' +
      '  </p>' +
      '  <div style="display:flex;gap:10px;justify-content:center">' +
      '    <button class="btn btn-outline" onclick="document.getElementById(\'rnd-anfrage-modal\').remove()">Abbrechen</button>' +
      '    <a class="btn btn-primary" href="' + url + '" download="' + filename + '" style="text-decoration:none;display:inline-flex;align-items:center;gap:6px;padding:10px 22px">📄 JSON herunterladen</a>' +
      '  </div>' +
      '</div>';
  }

  // Alter Fallback (V138-Verhalten — falls Wizard nicht da)
  // V142: Portfolio-Strategieanalyse öffnen (vorher Hidden-Gate via roten Punkt
  // in Settings → Info). Setzt Unlock-Flag und öffnet das Modul direkt.
  // V143: Öffnet Settings → Datenraum-Tab — funktioniert für mehrere
  // Tab-Switch-Mechanismen (V124, V141, V142)
  function openDatenraumSettings() {
    // V151: Funktion heißt showSettings(initialTab), nicht openSettings
    var opener = null;
    if (typeof window.showSettings === 'function')      opener = window.showSettings;
    else if (typeof showSettings === 'function')        opener = showSettings;
    else if (typeof window.openSettings === 'function') opener = window.openSettings;
    else if (typeof openSettings === 'function')        opener = openSettings;

    if (!opener) {
      _daHinweis('Settings konnten nicht geöffnet werden. Bitte Seite neu laden.');
      return;
    }
    // showSettings akzeptiert optional initialTab — direkt auf "datenraum" wechseln
    try {
      opener('datenraum');
    } catch (e) {
      opener();
      // Fallback: nach Render-Pause manuell wechseln
      setTimeout(function() {
        var tab = document.querySelector('.st-tab[data-tab="datenraum"]');
        if (tab) {
          if (typeof window._swSet === 'function')      window._swSet(tab);
          else if (typeof _swSet === 'function')        _swSet(tab);
          else                                          tab.click();
        }
      }, 150);
    }
  }

  function openPortfolioStrategy() {
    if (typeof window.psUnlockAndOpen === 'function') {
      window.psUnlockAndOpen();
    } else {
      // Fallback wenn das UI-Modul noch nicht geladen ist
      try { localStorage.setItem('dp_ps_unlocked', 'true'); } catch(e) {}
      _daHinweis('Portfolio-Strategiemodul wird geladen, bitte Seite neu laden.');
    }
  }

  function openExpertFallbackRnd() {
    if (typeof openExpert === 'function') {
      openExpert();
      setTimeout(function() {
        var rndRadio = document.querySelector('input[name="expert-type"][value="rnd"]');
        if (rndRadio) {
          rndRadio.checked = true;
          var ev = new Event('change', { bubbles: true });
          rndRadio.dispatchEvent(ev);
        }
      }, 200);
    }
  }

  // V139: Öffnet Expert-Maske und wählt direkt Verkehrswert-Gutachten vor
  // (für KP-Aufteilung Grund/Boden vs. Gebäude)
  function openExpertWithGutachten() {
    if (typeof openExpert === 'function') {
      openExpert();
      setTimeout(function() {
        var vwRadio = document.querySelector('input[name="expert-type"][value="verkehrswert"]');
        if (vwRadio) {
          vwRadio.checked = true;
          var ev = new Event('change', { bubbles: true });
          vwRadio.dispatchEvent(ev);
        }
        // Vorbelegen des Nachrichten-Felds mit der KP-Aufteilung-Anfrage
        setTimeout(function() {
          var msgField = document.querySelector('#da-expert-msg, textarea[id*="msg"]');
          if (msgField && !msgField.value) {
            msgField.value = 'Ich benötige ein Verkehrswert-Gutachten mit getrennter Ausweisung Grund und Boden vs. Gebäude, zur Optimierung der AfA-Bemessungsgrundlage gegenüber dem Finanzamt (§6 Abs. 1 Nr. 1 EStG, BFH IX R 26/19).';
          }
        }, 100);
      }, 200);
    }
  }

  // V139: Springt zum Objekt-Tab (s0) — dort sind alle Eingaben für RND/KP-Aufteilung
  function gotoObjektTab() {
    closeModal();
    if (typeof window.switchTab === 'function') {
      window.switchTab(0);
    } else {
      // Fallback: direkt das Tab-Element klicken
      var tabBtn = document.querySelector('[data-tab="0"], #tab-0, .tab-0');
      if (tabBtn) tabBtn.click();
    }
    // Wenn der Bodenrichtwert-Bereich hidden ist (z.B. ausgeklappt unter "Erweiterte Angaben"),
    // versuchen, ihn sichtbar zu machen
    setTimeout(function() {
      var bodenrichtwertField = document.getElementById('input-bodenrichtwert');
      if (bodenrichtwertField) {
        bodenrichtwertField.scrollIntoView({ behavior: 'smooth', block: 'center' });
        bodenrichtwertField.focus();
      } else {
        // Falls Feld nicht existiert, dem User Hinweis geben
        _daHinweis('Bodenrichtwert-Feld nicht gefunden. Bitte unter Objekt-Tab → Erweiterte Angaben → Bodenrichtwert pflegen.');
      }
    }, 300);
  }

  // ════════════════════════════════════════════════════════════════
  // V252-02b: Drei-Status (open / won / lost) — Wrapper um setDealWon
  // ════════════════════════════════════════════════════════════════
  function setStatus(status) {
    var validStatuses = ['open', 'won', 'lost'];
    if (validStatuses.indexOf(status) === -1) {
      console.warn('[V252-02b] Ungueltiger Status:', status);
      return;
    }
    console.log('[V252-02b] setStatus →', status);

    // 1) Lost-Flag in Hidden-Input + currentObjData pflegen (V248-03 Schema)
    var lostEl = document.getElementById('_deal_lost_state');
    if (lostEl) lostEl.value = (status === 'lost') ? 'true' : 'false';
    if (window._currentObjData) {
      window._currentObjData._deal_lost = (status === 'lost');
    }

    // 2) Won-Flag via existierende V104-Logik (setDealWon kümmert sich um Save + Sync)
    try {
      setDealWon(status === 'won', true);  // true = propagate (Sidebar refresh)
    } catch(e) {
      console.warn('[V252-02b] setDealWon-Aufruf fehlgeschlagen:', e.message);
    }

    // 3) UI-Update sofort
    try { updateStatusUI(status); } catch(e) {
      console.warn('[V252-02b] updateStatusUI fehlgeschlagen:', e.message);
    }

    // 4) Wenn Status="lost", müssen wir noch separat speichern (setDealWon
    //    speichert nur den Won-Flag; das Lost-Flag wird über collectData()
    //    via Hidden-Input mitgenommen, ABER nur wenn ein Save getriggert wird)
    if (status === 'lost' || status === 'open') {
      // V319-setstatus-save-fix: window.saveCurrentObject/autoSave existieren nicht.
      // Nutze saveObj() — gleicher Aufruf-Stil wie setDealWon V104.
      try {
        if (typeof saveObj === 'function') { saveObj(true); }
      } catch(e) { console.warn('[V319] save fail:', e); }
    }

    // 5) Sidebar-Refresh mit forceFresh damit Badge-State neu aus DB kommt
    try {
      if (typeof window.renderSaved === 'function') {
        window.renderSaved({forceFresh: true, _immediate: true});
      }
    } catch(e) {}

    // 6) Toast-Feedback
    try {
      if (typeof toast === 'function') {
        var label = status === 'won' ? 'Gewonnen ✓'
                  : status === 'lost' ? 'Verloren'
                  : 'Offen';
        toast('Status: ' + label);
      }
    } catch(e) {}
  }

  function updateStatusUI(status) {
    var label = document.getElementById('da-status-label');
    var sub   = document.getElementById('da-status-sub');
    if (label) {
      label.textContent = status === 'won'  ? 'Status: Gewonnen ✓'
                       : status === 'lost' ? 'Status: Verloren'
                                           : 'Status: In Prüfung';
    }
    if (sub) {
      sub.textContent = status === 'won'  ? 'Deal als gewonnen markiert.'
                     : status === 'lost' ? 'Deal als verloren markiert.'
                                         : 'Markiere den Deal als gewonnen oder verloren wenn der Zuschlag entschieden ist.';
    }
    /* v3187 · der Titel über der Status-Tafel sagt, wo der Deal steht (statt „Bereit zum Abflug“) */
    var _abt = document.getElementById('dab-abtitle');
    if (_abt) _abt.textContent = status === 'won' ? 'Gewonnen \u00b7 im Bestand' : status === 'lost' ? 'Verloren \u00b7 nicht zustande gekommen' : 'Abschluss offen';
    // V324-tile-selector: Active-Klassen auf den 3 Tiles (V322 hatte das
    // Markup auf .da-status-tile umgestellt, alter Selektor .da-status-btn
    // matchte nichts mehr).
    document.querySelectorAll('.da-status-tile').forEach(function(btn) {
      var s = btn.getAttribute('data-status');
      if (s === status) btn.classList.add('active');
      else btn.classList.remove('active');
    });
    /* v2030 - die Ankauf-Frage folgt dem Status. Sie erscheint bei
       `won`, und sie bleibt sichtbar, solange ein Stand da ist -
       sonst waere ein festgeschriebener Ankauf nach einem Klick auf
       „Offen" unauffindbar. */
    try {
      if (window.DealPilotAnkauf) DealPilotAnkauf.frageZeigen(status);
    } catch (e) { console.warn('[v2030] Ankauf-Frage:', e.message); }
  }

  return {
    init: init,
    openBank: openBank,
    openFB: openFB,
    openExpert: openExpert,
    openExpertWithRnd: openExpertWithRnd,
    /* v1501 · Marcel 21.09.2026: "bei dem Button Restnutzungsdauer berechnen
       gibt er automatisch eine Spanne an, das macht er im Tab Steuer nicht,
       dort kommt ein Modal. Hat er denn ueberhaupt alle Werte dafuer im
       BMF-Rechner?"
       Nein, hatte er nicht - und das war der Fehler. Der Knopf im BMF-Rechner
       nahm fehlende Modernisierungsangaben still als "veraltet" an und rechnete
       damit eine zu kurze Restnutzungsdauer. Damit beide Wege dieselbe
       Vorbefuellung benutzen statt zweier Listen, wird sie hier
       herausgegeben. */
    getRndPrefill: _getRndPrefill,
    /* v1502: auch die Umrechnung der Wizard-Antworten in die Eingaben des
       Rechenkerns wird herausgegeben - sonst baut der BMF-Rechner eine
       zweite Abbildung derselben Felder, und die beiden laufen
       auseinander, sobald eine Frage dazukommt. */
    buildRndCalcInput: _buildCalcInputFromWizard,
    openRndWizard: openExpertWithRnd,
    openPortfolioStrategy: openPortfolioStrategy,
    openDatenraumSettings: openDatenraumSettings,
    _rndOrderExpert: _rndOrderExpert,
    _rndShowAnfrageSuccess: _rndShowAnfrageSuccess,
    _rndShowAnfrageFallback: _rndShowAnfrageFallback,
    openExpertWithGutachten: openExpertWithGutachten,
    gotoObjektTab: gotoObjektTab,
    refreshDatenraum: refreshDatenraum,
    openConsult: openConsult,
    openConsultQuick: openConsultQuick,
    submitExpert: submitExpert,
    submitRNDRequest: submitRNDRequest,
    submitConsultQuick: submitConsultQuick,
    bookSlot: bookSlot,
    submit: submit,
    gotoStep: gotoStep,
    closeModal: closeModal,
    _onPhotos: _onPhotos,
    // V252-02b: Drei-Status
    setStatus: setStatus,
    refreshStatusUI: updateStatusUI,
    // V323-init-status: nach renderTab Status aus Daten ableiten + Tiles syncen
    initStatusSync: function() {
      try {
        var wonEl = document.getElementById('_deal_won_state');
        var lostEl = document.getElementById('_deal_lost_state');
        var won = wonEl && wonEl.value === 'true';
        var lost = lostEl && lostEl.value === 'true';
        // Fallback: aus _currentObjData wenn Hidden-Inputs noch 'false' sind
        if (!won && !lost && window._currentObjData) {
          won = !!window._currentObjData._deal_won;
          lost = !!window._currentObjData._deal_lost;
          // Inputs synchronisieren
          if (wonEl) wonEl.value = won ? 'true' : 'false';
          if (lostEl) lostEl.value = lost ? 'true' : 'false';
        }
        var status = lost ? 'lost' : (won ? 'won' : 'open');
        updateStatusUI(status);
      } catch(e) { console.warn('[V323-init-status]', e); }
    },
    // V104: Deal-Won-Status
    toggleWon: function() { setDealWon(!isDealWon(), true); },
    isWon: isDealWon,
    setWon: setDealWon,
    refreshWonUI: refreshDealWonUI,
    renderTab: renderTab
  };
})();
