'use strict';
/* ═══════════════════════════════════════════════════
   DEALPILOT – settings.js
   Eigener Settings-Bereich für:
   - Persönliche Daten (Name, Firma, Steuernummer)
   - Kontaktdaten (Adresse, Telefon, E-Mail) für PDF-Footer
   - Eigenes Logo für PDFs
   - API-Key (OpenAI für KI-Analyse)
   - Deal-Score-Parameter (Gewichtung)
═══════════════════════════════════════════════════ */

var Settings = (function() {

  var STORAGE_KEY = 'dp_user_settings';

  var DEFAULTS = {
    user_name: '', user_company: '', user_role: '', user_steuernummer: '', user_uid: '',
    pdf_address: '', pdf_plz: '', pdf_city: '', pdf_phone: '', pdf_email: '', pdf_website: '',
    // V193: Pro-Anfrage-Routing — leere Werte = Junker-Defaults nutzen
    branding_email_bank: '', branding_email_fb: '', branding_email_expert: '', branding_email_consult: '',
    branding_bank_name: '', branding_calendly_url: '', branding_consult_price: '',
    pdf_logo_b64: '',
    openai_api_key: '',
    openai_model: 'gpt-4o-mini',
    // V51: KI-Determinismus + Stil
    ai_temperature: 0,
    ai_seed: 42,
    ai_tone: 'sachlich-professionell',
    ai_risk_bias: 'neutral',
    ai_length: 'detailliert',
    // V63.21: KI-Prompt-Qualitätseinstellungen (Tab "KI" — V22-Spec)
    ai_detail_level: 'mittel',           // kurz / mittel / ausführlich
    ai_tonality: 'sachlich',             // sachlich / beratend / kritisch
    ai_focus_areas: ['Lage', 'Mietmarkt', 'Risiken'],  // Multi-Select
    ai_custom_instructions: '',          // max 500 Zeichen
    // V63.72: UI-Anzeige-Optionen
    show_workflow_bar: true               // Workflow-Bar unter den Tabs ein/aus
  };

  function get() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return Object.assign({}, DEFAULTS, JSON.parse(raw));
    } catch(e) {}
    return Object.assign({}, DEFAULTS);
  }

  function save(s) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  }

  function reset() {
    localStorage.removeItem(STORAGE_KEY);
  }

  return { get: get, save: save, reset: reset, DEFAULTS: DEFAULTS };
})();

// V26: Modul-globaler Draft-State für die Settings-Form. Hält ungespeicherte
// Änderungen über Tab-Wechsel/Re-Renders, damit der User keine Eingaben verliert.
//   _draft = null     → kein Modal offen
//   _draft = {...}    → Modal offen, ggf. mit Änderungen vs. Settings.get()
window._SetDraft = window._SetDraft || { current: null, dirty: false };

function _setIsDirty() {
  if (!window._SetDraft.current) return false;
  var saved = Settings.get();
  var d = window._SetDraft.current;
  for (var k in d) {
    if (!d.hasOwnProperty(k)) continue;
    var a = d[k], b = saved[k];
    /* v1110: Arrays INHALTLICH vergleichen. Vorher stand hier nur
       d[k] !== saved[k] — bei einem Array vergleicht das die Referenz, und
       die kann nie gleich sein, weil _setCollectFormIntoDraft() das Feld
       ai_focus_areas bei JEDEM Aufruf neu aus den Checkboxen aufbaut.

       GEMESSEN: Einstellungen oeffnen, EINEN Tab wechseln, nichts anfassen
       -> dirty=true, und genau ein Feld weicht ab: ai_focus_areas mit
       ["Lage","Mietmarkt","Risiken"] gegen ["Lage","Mietmarkt","Risiken"].
       Inhaltlich identisch, als Referenz verschieden.

       Folge fuer jeden Nutzer: Einstellungen oeffnen, durch die Abschnitte
       klicken, schliessen — und es kommt "Du hast ungespeicherte
       Aenderungen. Trotzdem schliessen?", obwohl nichts geaendert wurde.
       Das war auch der vermeintliche "Browser-Freeze" aus dem Backlog: der
       confirm()-Dialog blockiert den Prueflauf, bis das CDP-Zeitlimit
       greift (gemessen 74 und 84 Sekunden). Kein Freeze, ein Dialog. */
    if (Array.isArray(a) || Array.isArray(b)) {
      if (JSON.stringify(a || []) !== JSON.stringify(b || [])) return true;
      continue;
    }
    if (a !== b) return true;
  }
  return false;
}

/**
 * V26: Liest alle aktuell sichtbaren (und unsichtbaren via display:none)
 * Form-Inputs und merged sie in den Draft. Wird vor Tab-Wechseln und vor
 * Re-Renders aufgerufen, damit nichts verloren geht.
 */
function _setCollectFormIntoDraft() {
  if (!window._SetDraft.current) return;
  var d = window._SetDraft.current;
  var fields = [
    ['user_name','set_user_name'], ['user_role','set_user_role'], ['user_company','set_user_company'],
    ['user_steuernummer','set_user_steuernummer'], ['user_uid','set_user_uid'],
    ['pdf_address','set_pdf_address'], ['pdf_plz','set_pdf_plz'], ['pdf_city','set_pdf_city'],
    ['pdf_phone','set_pdf_phone'], ['pdf_email','set_pdf_email'], ['pdf_website','set_pdf_website'],
    // V193: Pro-Anfrage-Routing Mappings
    ['branding_email_bank','set_branding_email_bank'], ['branding_email_fb','set_branding_email_fb'],
    ['branding_email_expert','set_branding_email_expert'], ['branding_email_consult','set_branding_email_consult'],
    ['branding_bank_name','set_branding_bank_name'], ['branding_calendly_url','set_branding_calendly_url'],
    ['branding_consult_price','set_branding_consult_price'],
    ['openai_api_key','set_openai_api_key'], ['openai_model','set_openai_model'],
    // V51 — KI-Determinismus + Stil
    ['ai_temperature','set_ai_temperature'], ['ai_seed','set_ai_seed'],
    ['ai_tone','set_ai_tone'], ['ai_risk_bias','set_ai_risk_bias'], ['ai_length','set_ai_length'],
    // V63.21 — KI-Prompt-Qualität
    ['ai_detail_level','set_ai_detail_level'], ['ai_tonality','set_ai_tonality'],
    ['ai_custom_instructions','set_ai_custom_instructions']
  ];
  fields.forEach(function(f) {
    var el = document.getElementById(f[1]);
    if (el != null) d[f[0]] = el.value;
  });
  // V63.21: Multi-Select Fokus-Schwerpunkte (Checkbox-Gruppe)
  var focusBoxes = document.querySelectorAll('input[name="set_ai_focus"]:checked');
  if (focusBoxes && focusBoxes.length >= 0) {
    d.ai_focus_areas = Array.prototype.slice.call(focusBoxes).map(function(b) { return b.value; });
  }
  // V63.72: Workflow-Bar-Toggle (Checkbox)
  var wfEl = document.getElementById('set_show_workflow_bar');
  if (wfEl) d.show_workflow_bar = !!wfEl.checked;
  window._SetDraft.dirty = _setIsDirty();
  _setUpdateDirtyHint();
}

function _setUpdateDirtyHint() {
  var hint = document.getElementById('settings-dirty-hint');
  if (hint) hint.style.display = window._SetDraft.dirty ? 'inline-flex' : 'none';
}

// ═══════════════════════════════════════════════════
// UI: Settings-Modal
// ═══════════════════════════════════════════════════
function showSettings(initialTab) {
  // V26: Wenn das Modal bereits offen ist und wir nur den Tab wechseln wollen,
  // den Draft NICHT re-initialisieren — sonst gehen ungespeicherte Eingaben verloren.
  var existing = document.getElementById('settings-modal');
  var modalAlreadyOpen = !!existing;
  if (existing) {
    _setCollectFormIntoDraft();
    existing.remove();
  }

  var s = Settings.get();

  // V26: Draft anlegen (falls noch nicht vorhanden) — sonst auf bestehendem Draft aufbauen
  if (!window._SetDraft.current) {
    window._SetDraft.current = Object.assign({}, s);
    window._SetDraft.dirty = false;
  }
  var draft = window._SetDraft.current;

  // Was im Form angezeigt wird = Draft (kann ungespeicherte Änderungen enthalten)
  var view = Object.assign({}, s, draft);

  var dsW = (typeof DealScore !== 'undefined') ? DealScore.getWeights() : { cashflow: 30, rendite: 25, ltv: 15, risiko: 15, potenzial: 15 };

  var modal = document.createElement('div');
  modal.id = 'settings-modal';
  modal.className = 'global-view-overlay';
  modal.innerHTML =
    '<div class="global-view-modal settings-modal set-modal-v2 set-modal-cream">' +  /* v819-settings-topband */
      '<div class="dp-modal-topband">' +'<div class="dp-mtb-brand"><span class="dp-mtb-logo">Deal<span class="dp-mtb-logo-g">Pilot</span></span><!--v821-logo-branding--><span class="dp-mtb-tag">EINSTELLUNGEN</span>' +'<button type="button" class="set-modal-close dp-band-close" onclick="closeSettings()" aria-label="Schließen" title="Schließen (ESC)">' +'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>' +'</button>' +'</div>' +'<div class="dp-mtb-hero dp-mtb-hero-titled"><div class="dp-mtb-h-title" id="set-band-title">Account &amp; Sicherheit</div><div class="dp-mtb-h-sub" id="set-band-sub">Login-Daten, Passwort und Zwei-Faktor-Absicherung.</div></div>' +'</div>' + /* v843-x-in-band */
      // V87: Cream-Classic Split-Layout — Sidebar links (Header + Tabs + User-Foot),
      // Content rechts (Pane mit Header + Save-Row als Grid-Footer).
      '<aside class="modal-side">' +
        '<div class="ms-h">' +
          '<div class="ms-title">' +
            '<span class="ic"><svg width="18" height="18"><use href="#i-settings"/></svg></span>' +
            '<span class="gold">Einstellungen</span>' +
          '</div>' +
          '<div class="ms-sub">Account, KI, Deal Score-Gewichtung</div>' +
        '</div>' +

      '<div class="settings-tabs ms-tabs">' +  /* v823-settings-nav */
        '<button class="help-sidebar-item st-tab ms-tab active" data-tab="account" onclick="_swSet(this)">' +
          '<div class="help-sidebar-item-row"><span class="help-sidebar-item-icon"><svg width="16" height="16" viewBox="0 0 24 24"><use href="#i-user"/></svg></span>' +
            '<span class="help-sidebar-item-title">Account &amp; Sicherheit</span></div>' +
          '<span class="help-sidebar-item-desc">Login, Passwort, Zwei-Faktor</span>' +
        '</button>' +
        '<button class="help-sidebar-item st-tab ms-tab" data-tab="contact" onclick="_swSet(this)">' +
          '<div class="help-sidebar-item-row"><span class="help-sidebar-item-icon"><svg width="16" height="16" viewBox="0 0 24 24"><use href="#i-pin"/></svg></span>' +
            '<span class="help-sidebar-item-title">Kontakt &amp; Logo</span></div>' +
          '<span class="help-sidebar-item-desc">PDF-Ersteller, Firmenlogo</span>' +
        '</button>' +
        /* v3235 · Marcel 09.11.2026: „Unter Einstellungen können wir zudem den Co-Pilot (KI)
           rausnehmen, dürfen aber nicht vergessen, dass wir den noch haben.“ Der Reiter ist nur
           AUSGEBLENDET (Backlog-Punkt v3235): Pane, Felder set_ai_* und Speichern bleiben, die
           gespeicherten Vorgaben (Länge, Ton, Fokus, eigene Anweisungen, eigenes Wissen) gelten
           weiter; Strategie und Risikoneigung hebt einstellungen-schlank.js nach „Mein Profil“.
           Wieder einblenden: das style-Attribut unten entfernen. (inline !important, weil
           style.css .st-tab mit display:flex !important setzt.) */
        '<button class="help-sidebar-item st-tab ms-tab" data-tab="api" onclick="_swSet(this)" style="display:none !important" aria-hidden="true" tabindex="-1">' +
          '<div class="help-sidebar-item-row"><span class="help-sidebar-item-icon"><svg width="16" height="16" viewBox="0 0 24 24"><use href="#i-brain"/></svg></span>' +
            '<span class="help-sidebar-item-title">Co-Pilot (KI)</span></div>' +
          '<span class="help-sidebar-item-desc">Tonalit&auml;t, Fokus, Instruktionen</span>' +
        '</button>' +
        '<button class="help-sidebar-item st-tab ms-tab" data-tab="dealscore" onclick="_swSet(this)">' +
          '<div class="help-sidebar-item-row"><span class="help-sidebar-item-icon"><svg width="16" height="16" viewBox="0 0 24 24"><use href="#i-bar"/></svg></span>' +
            '<span class="help-sidebar-item-title">Deal Score</span></div>' +
          '<span class="help-sidebar-item-desc">Gewichtung, Schwellenwerte</span>' +
        '</button>' +
        /* === v1355 - AUS EINEM REITER WERDEN ZWEI ======================
           Gemessen vor der Teilung: „Profil & Anzeige" war 3.933 Zeichen,
           14 Bloecke, 3.038 Pixel - der mit Abstand groesste Reiter. Der
           Name sagte das Problem selbst: Profil UND Anzeige.

           Die Bloecke zerfallen sauber in zwei Haelften:

             Standardwerte  Finanzierung - Bewirtschaftung - Mindest-
                            Schwellen - Steuer - Standort & Nebenkosten
                            => fliessen in JEDE Kalkulation ein

             Darstellung    Anzeige-Optionen - Aussehen - Markt-Daten -
                            Investor Deal Score beim Oeffnen - Quick-
                            boarding - Bilder - Tooltip-Hilfe -
                            Marktbericht-Design - Darstellung
                            => aendern KEINE Zahl

           Marcel hat der Teilung am 13.09.2026 ausdruecklich zugestimmt,
           nachdem ihm die Messung vorlag. Es geht nichts verloren, nur
           die Sortierung aendert sich. */
        '<button class="help-sidebar-item st-tab ms-tab" data-tab="standardwerte" onclick="_swSet(this)">' +
          '<div class="help-sidebar-item-row"><span class="help-sidebar-item-icon"><svg width="16" height="16" viewBox="0 0 24 24"><use href="#i-target"/></svg></span>' +
            '<span class="help-sidebar-item-title">Standardwerte</span></div>' +
          '<span class="help-sidebar-item-desc">Finanzierung, Bewirtschaftung, Steuer</span>' +
        '</button>' +
        '<button class="help-sidebar-item st-tab ms-tab" data-tab="darstellung" onclick="_swSet(this)">' +
          '<div class="help-sidebar-item-row"><span class="help-sidebar-item-icon"><svg width="16" height="16" viewBox="0 0 24 24"><use href="#i-eye"/></svg></span>' +
            '<span class="help-sidebar-item-title">Darstellung</span></div>' +
          '<span class="help-sidebar-item-desc">Sichtbarkeit, Farben, Hinweise</span>' +
        '</button>' +

        '<button class="help-sidebar-item st-tab ms-tab" data-tab="datenraum" onclick="_swSet(this)">' +
          '<div class="help-sidebar-item-row"><span class="help-sidebar-item-icon"><svg width="16" height="16" viewBox="0 0 24 24"><use href="#i-share"/></svg></span>' +
            '<span class="help-sidebar-item-title">Datenraum</span></div>' +
          '<span class="help-sidebar-item-desc">Freigaben, Zugriffe</span>' +
        '</button>' +
        /* v1355: der Reiter „Externe Anbieter" ist weg. Er trug 380
           Zeichen und vier Bedienelemente fuer EINEN Anbieter. API-Zugaenge
           sind Zugangsdaten und stehen jetzt dort, wo Passwort und
           Zwei-Faktor stehen: unter Account & Sicherheit. Der Inhalt ist
           unveraendert, nur sein Platz nicht mehr ein eigener Reiter. */

        /* v4910 · Dokumente (Marcel 25.11.2026: „Einstellungen, dass die da reinkommen, das verwalten können und da auch die
           Belege in den Ordnern sehen“): Belegung, Objekt › Ordner › Jahr, Ansehen, Verschieben, Löschen (dateiablage.js). */
        '<button class="help-sidebar-item st-tab ms-tab" data-tab="dokumente" onclick="_swSet(this)">' +
          '<div class="help-sidebar-item-row"><span class="help-sidebar-item-icon"><svg width="16" height="16" viewBox="0 0 24 24"><use href="#i-file-text"/></svg></span>' +
            '<span class="help-sidebar-item-title">Dokumente</span></div>' +
          '<span class="help-sidebar-item-desc">Ablage, Ordner, Speicher</span>' +
        '</button>' +
        /* v6220 · KI-Anbieter (eigener KI-Schluessel, js/ki-schluessel.js). Vorschau ki_eigener_schluessel:
           der Knopf ist ueber data-vorschau aus, bis DpKiSchluessel.knopfZeigen ihn freigibt. */
        '<button class="help-sidebar-item st-tab ms-tab" data-tab="ki_anbieter" data-vorschau="ki_eigener_schluessel" onclick="_swSet(this)">' +
          '<div class="help-sidebar-item-row"><span class="help-sidebar-item-icon"><svg width="16" height="16" viewBox="0 0 24 24"><use href="#i-brain"/></svg></span>' +
            '<span class="help-sidebar-item-title">KI-Anbieter</span></div>' +
          '<span class="help-sidebar-item-desc">Eigener Schl&uuml;ssel, Kosten</span>' +
        '</button>' +
        '<button class="help-sidebar-item st-tab ms-tab" data-tab="mandanten" onclick="_swSet(this)">' +
          '<div class="help-sidebar-item-row"><span class="help-sidebar-item-icon"><svg width="16" height="16" viewBox="0 0 24 24"><use href="#i-home"/></svg></span>' +
            '<span class="help-sidebar-item-title">Mandanten</span></div>' +
          '<span class="help-sidebar-item-desc">Steuerregime, Buchhaltung</span>' +
        '</button>' +
        '<button class="help-sidebar-item st-tab ms-tab" data-tab="plan" onclick="_swSet(this)">' +
          '<div class="help-sidebar-item-row"><span class="help-sidebar-item-icon"><svg width="16" height="16" viewBox="0 0 24 24"><use href="#i-star"/></svg></span>' +
            '<span class="help-sidebar-item-title">Plan</span></div>' +
          '<span class="help-sidebar-item-desc">Abo, Kontingent, Abrechnung</span>' +
        '</button>' +
        /* v839-info-removed: Info-Tab-Button entfernt */
        '<button class="help-sidebar-item st-tab ms-tab" data-tab="rechtliches" onclick="_swSet(this)">' +
          '<div class="help-sidebar-item-row"><span class="help-sidebar-item-icon"><svg width="16" height="16" viewBox="0 0 24 24"><use href="#i-book"/></svg></span>' +
            '<span class="help-sidebar-item-title">Rechtliches</span></div>' +
          '<span class="help-sidebar-item-desc">Impressum, Datenschutz, AGB</span>' +
        '</button>' +
        '<button class="help-sidebar-item st-tab ms-tab" data-tab="help" onclick="closeSettings(); if(typeof showHelp===\'function\') showHelp();">' +
          '<div class="help-sidebar-item-row"><span class="help-sidebar-item-icon"><svg width="16" height="16" viewBox="0 0 24 24"><use href="#i-help"/></svg></span>' +
            '<span class="help-sidebar-item-title">Hilfe</span></div>' +
          '<span class="help-sidebar-item-desc">Begriffe, FAQ, Praxis-Wissen</span>' +
        '</button>' +
      '</div>' +

      // V87: User-Foot in der Sidebar (Avatar + Name + E-Mail + Plan-Pille)
      '<div class="ms-foot">' +
        '<div class="av">' + _esc(((view.user_name || _getCurrentUserEmail() || 'U').charAt(0).toUpperCase())) + '</div>' +
        '<div>' +
          '<div class="nm">' + _esc(view.user_name || 'User') + '</div>' +
          '<div class="ml">' + _esc(_getCurrentUserEmail() || '') + '</div>' +
          '<span class="pl"><span class="ic"><svg width="8" height="8"><use href="#i-star"/></svg></span>' + _esc(_getCurrentPlanLabel() || 'Free') + '</span>' +
        '</div>' +
      '</div>' +
      '</aside>' +

      // V87: Content-Container rechts (Pane oben, Save-Row als Grid-Footer)
      '<div class="set-modal-content">' +
        /* v843-x-in-band: X-Button ins schwarze Band verschoben (siehe topband) */
        '<div class="pane-wrap">' +

      // Tab 1: Account (V63.21: umbenannt von "Personal" + Passwort + Logout + Plan-Anzeige)
      '<div class="st-pane active" data-pane="account">' +
        '<p class="hint">Account-Daten und Anmeldeinformationen. Diese Daten erscheinen auf deinen PDF-Exporten als Ersteller.</p>' +

        // Account-Info Block
        '<h3 class="set-section-h">Account-Info</h3>' +
        '<div class="g2">' +
          '<div class="f"><label>Name</label><input id="set_user_name" type="text" value="' + _esc(view.user_name) + '" placeholder="Max Mustermann"></div>' +
          '<div class="f"><label>E-Mail (Login)</label>' +'<div class="set-email-row" style="display:flex;gap:8px;align-items:center">' +'<input id="set_user_email_readonly" type="email" value="' + _esc(_getCurrentUserEmail()) + '" readonly style="opacity:0.7;cursor:not-allowed;flex:1">' +'<button type="button" class="btn btn-sm btn-ghost" onclick="_changeEmail()" title="E-Mail-Adresse ändern">Ändern</button>' +'</div>' +'<div id="set-email-msg" class="account-pw-msg" style="margin-top:6px"></div>' +  /* v796-email-change-btn */
          ((typeof Auth !== 'undefined' && Auth.isApiMode && Auth.isApiMode()) ?
            '<button type="button" class="btn btn-sm btn-ghost" style="margin-top:6px" onclick="if(window._dpEmailChangeToggle)_dpEmailChangeToggle()">E-Mail \u00e4ndern</button>' +
            '<div id="dp-email-change-box" style="display:none;margin-top:8px;padding:12px;border:1px solid #E6DFCE;border-radius:10px;background:#fffdf9">' +
              '<div class="f"><label>Neue E-Mail</label><input id="dp-ec-new" type="email" placeholder="neu@beispiel.de" autocomplete="off"></div>' +
              '<div class="f"><label>Aktuelles Passwort</label><input id="dp-ec-pw" type="password" autocomplete="current-password"></div>' +
              '<button type="button" class="btn btn-sm" onclick="if(window._dpEmailChangeSubmit)_dpEmailChangeSubmit()">Best\u00e4tigungslink senden</button>' +
              '<div id="dp-ec-msg" style="margin-top:8px;line-height:1.4"></div>' +
            '</div>' : '') +
          '</div>' +
        '</div>' +
        '<div class="g2">' +
          '<div class="f"><label>Rolle / Funktion</label><input id="set_user_role" type="text" value="' + _esc(view.user_role) + '" placeholder="Investor, Geschäftsführer"></div>' +
          '<div class="f"><label>Firma</label><input id="set_user_company" type="text" value="' + _esc(view.user_company) + '" placeholder="z.B. Mustermann GmbH"></div>' +
        '</div>' +
        '<div class="g2">' +
          '<div class="f"><label>Steuernummer</label><input id="set_user_steuernummer" type="text" value="' + _esc(view.user_steuernummer) + '" placeholder="DE123/456/7890"></div>' +
          '<div class="f"><label>USt-IdNr.</label><input id="set_user_uid" type="text" value="' + _esc(view.user_uid) + '" placeholder="DE123456789"></div>' +
        '</div>' +

        // v810: Plan-Anzeige entfernt (eigener Plan-Reiter links). Anker fuer das API-Panel:
        '<div id="dp-apikey-host"></div>' +
        /* v5630 · Schalter „E-Mails mit Neuigkeiten und Angeboten“ (js/newsletter-schalter.js) */
        ((typeof Auth !== 'undefined' && Auth.isApiMode && Auth.isApiMode()) ? '<div id="dp-newsletter-host"></div>' : '') +
        // Passwort ändern Block (nur API-Mode)
        (typeof Auth !== 'undefined' && Auth.isApiMode && Auth.isApiMode() ?
          '<hr class="dvd">' +
          '<h3 class="set-section-h">Passwort ändern</h3>' +
          '<div class="g3">' +
            '<div class="f"><label>Aktuelles Passwort</label><input id="set_pwd_old" type="password" autocomplete="current-password"></div>' +
            '<div class="f"><label>Neues Passwort <small style="opacity:.55;font-weight:400">(mind. 10 Zeichen)</small></label><input id="set_pwd_new" type="password" autocomplete="new-password"></div>' +
            '<div class="f"><label>Bestätigen</label><input id="set_pwd_new2" type="password" autocomplete="new-password"></div>' +
          '</div>' +
          '<div class="account-pw-actions">' +
            '<button type="button" class="btn btn-sm" onclick="_changePassword()">Passwort ändern</button>' +
            '<button type="button" class="btn btn-sm btn-ghost" onclick="_resetPasswordEmail()" title="Passwort zurücksetzen per E-Mail">Vergessen?</button>' +
            '<span id="account-pw-msg" class="account-pw-msg"></span>' +
          '</div>'
        : '') +
      // V275.1-2fa-fix: 2FA-Sektion VOR Danger-Zone
      (typeof Auth !== 'undefined' && Auth.isApiMode && Auth.isApiMode() ?
        '<hr class="dvd">' +
        '<h3 class="set-section-h">Zwei-Faktor-Authentifizierung (2FA)</h3>' +
        '<p class="hint">Schütze deinen Account mit Zwei-Faktor-Authentifizierung. Du brauchst eine Authenticator-App (Google Authenticator, Authy, 1Password, Microsoft Authenticator).</p>' +
        '<div id="sec-2fa-host"><div class="sec-2fa-loading" style="padding:14px;color:var(--muted)">Lade 2FA-Status...</div></div>'
      : '') +



        // Logout-Button (nur API-Mode)
        (typeof Auth !== 'undefined' && Auth.isApiMode && Auth.isApiMode() ?
          /* v837-logout-removed: Abmelden-Button + fuehrende Trennlinie entfernt (Marcel-Wunsch) */
          // V63.76: Danger-Zone — Account-Löschung
          '<hr class="dvd">' +
          '<h3 class="set-section-h" style="color:var(--red,#B8625C)">Account löschen</h3>' +
          '<div class="danger-zone">' +
            '<div class="danger-text">' +
              '<strong>Achtung:</strong> Wenn du deinen Account löschst, werden ' +
              '<u>alle deine Objekte, Steuer-Records und Einstellungen</u> ' +
              'unwiderruflich gelöscht. Eine Wiederherstellung ist nicht möglich.' +
            '</div>' +
            '<button type="button" class="btn-delete-account" onclick="_deleteAccount()">' + (window.Icons && Icons.trash ? Icons.trash({size:14}) : '') + ' Account endgültig löschen</button>' +
          '</div>'
        : '') +

        /* v1355: die API-Zugaenge externer Anbieter stehen jetzt hier, im
           Account-Pane. Sie sind Zugangsdaten wie Passwort und Zwei-Faktor
           auch - ein eigener Reiter fuer einen einzigen Anbieter war ein
           Reiter zu viel. Befuellt wird der Host weiterhin lazy, jetzt
           beim Wechsel auf „account" statt auf „anbieter". */
        '<hr class="dvd">' +
        '<div id="anbieter-host"></div>' +
'</div>' +
      // V275-2fa-final: Security-Pane entfernt - sec-2fa-host jetzt im Account-Pane


      // Tab 2: Contact & Logo
      '<div class="st-pane" data-pane="contact" style="display:none">' +
        '<p class="hint">Diese Kontaktdaten + Logo erscheinen im PDF-Footer und auf Track-Records.</p>' +

        // V63.21: Plan-Hinweis-Box (welche Felder werden in welchem Plan auf PDFs übernommen)
        (function() {
          var planKey = 'free';
          try {
            if (window.DealPilotConfig && DealPilotConfig.pricing) {
              planKey = DealPilotConfig.pricing.currentKey() || 'free';
            }
          } catch(e) {}
          /* v4030 · Marcel 23.11.2026 (Prod, als Partner angemeldet): „steht dort oben Free Plan“. 'partner' fehlte in der
             Liste und fiel auf free zurueck. Dazu Strich-Symbole statt Emoji (das Schloss wirkte nicht professionell). */
          var SYM_SCHLOSS = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
          var SYM_HAKEN = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
          var planMsgs = {
            free: { cls: 'plan-hint-free', icon: SYM_SCHLOSS, title: 'Free-Plan', text: 'Kein eigenes Branding auf PDFs. Es erscheinen das DealPilot-Logo und ein Wasserzeichen.' },
            starter: { cls: 'plan-hint-starter', icon: SYM_HAKEN, title: 'Starter-Plan', text: 'Name, E-Mail und Telefon stehen auf den PDFs. Logo, Adresse und Website nicht.' },
            investor: { cls: 'plan-hint-investor', icon: SYM_HAKEN, title: 'Investor-Plan', text: 'Vollständiges Branding mit Logo, Adresse und Website.' },
            pro: { cls: 'plan-hint-pro', icon: SYM_HAKEN, title: 'Pro-Plan', text: 'Vollständiges Branding mit Logo, Adresse und Website, dazu erweiterte PDF-Funktionen.' },
            partner: { cls: 'plan-hint-pro', icon: SYM_HAKEN, title: 'Partner-Plan', text: 'Vollständiges Branding mit Logo, Adresse und Website auf allen PDFs, dazu deine Marke für deine Kunden.' }
          };
          var msg = planMsgs[planKey] || planMsgs.free;
          /* v4030 · oeffnet jemand die Einstellungen, bevor das Abo geladen ist, stand dort „Free“ bis zum naechsten Oeffnen */
          if (!window._dpPlanHinweisHorcht) {
            window._dpPlanHinweisHorcht = true;
            window.addEventListener('dp:plan-ready', function () {
              try {
                var k = (window.DealPilotConfig && DealPilotConfig.pricing && DealPilotConfig.pricing.currentKey()) || 'free';
                var m = planMsgs[k] || planMsgs.free;
                Array.prototype.forEach.call(document.querySelectorAll('.plan-hint-box[data-plan]'), function (box) {
                  if (box.getAttribute('data-plan') === k) return;
                  box.className = 'plan-hint-box ' + m.cls; box.setAttribute('data-plan', k);
                  box.innerHTML = '<span class="plan-hint-icon">' + m.icon + '</span><div class="plan-hint-content"><strong>' + m.title + '</strong>: ' + m.text + '</div>';
                });
              } catch (e) {}
            });
          }
          return '<div class="plan-hint-box ' + msg.cls + '" data-plan="' + (planMsgs[planKey] ? planKey : 'free') + '">' +
                   '<span class="plan-hint-icon">' + msg.icon + '</span>' +
                   '<div class="plan-hint-content">' +
                     '<strong>' + msg.title + '</strong>: ' + msg.text +
                   '</div>' +
                 '</div>';
        })() +

        '<div class="f"><label>Straße + Hausnummer</label><input id="set_pdf_address" type="text" value="' + _esc(view.pdf_address) + '" placeholder="z.B. Musterstraße 12"></div>' +
        '<div class="g2">' +
          '<div class="f"><label>PLZ</label><input id="set_pdf_plz" type="text" value="' + _esc(view.pdf_plz) + '" placeholder="12345"></div>' +
          '<div class="f"><label>Ort</label><input id="set_pdf_city" type="text" value="' + _esc(view.pdf_city) + '" placeholder="z.B. Musterstadt"></div>' +
        '</div>' +
        '<div class="g2">' +
          '<div class="f"><label>Telefon</label><input id="set_pdf_phone" type="text" value="' + _esc(view.pdf_phone) + '" placeholder="+49 151 ..."></div>' +
          '<div class="f"><label>E-Mail</label><input id="set_pdf_email" type="email" value="' + _esc(view.pdf_email) + '" placeholder="info@firma.de"></div>' +
        '</div>' +
        '<div class="f"><label>Webseite</label><input id="set_pdf_website" type="text" value="' + _esc(view.pdf_website) + '" placeholder="www.firma.de"></div>' +

        // V193: Anfrage-Routing Sektion (nur Pro sichtbar — wird per JS ein-/ausgeblendet)
        '<div class="branding-routing-section" id="branding-routing-section" data-v193="1" style="display:none">' +
          '<hr class="dvd"><h3 class="set-section-h"><svg width="16" height="16" viewBox="0 0 24 24" style="vertical-align:-2px;margin-right:6px" aria-hidden="true"><use href="#i-send"/></svg>Anfrage-Routing <span style="color:rgba(42,39,39,0.55);font-weight:400">— wer empfängt die Anfragen aus dem Deal-Aktion-Tab</span></h3>' +
          '<p class="hint">Lass ein Feld leer um die zentrale E-Mail oben zu nutzen. Pro-Funktion: deine Anfragen werden direkt an deine Geschäftsadresse geleitet statt an Junker Immobilien.</p>' +
          '<div class="g2">' +
            '<div class="f"><label>Firmenname Finanzierungspartner</label><input id="set_branding_bank_name" type="text" value="' + _esc(view.branding_bank_name) + '" placeholder="z.B. Müller Finanzberatung"><span class="hint">Erscheint im Submit-Button "An [Name] senden"</span></div>' +
            '<div class="f"><label>Bank-Anfrage E-Mail</label><input id="set_branding_email_bank" type="email" value="' + _esc(view.branding_email_bank) + '" placeholder="leer = zentrale E-Mail oben"></div>' +
          '</div>' +
          '<div class="g2">' +
            '<div class="f"><label>Finanzierungsbestätigung E-Mail</label><input id="set_branding_email_fb" type="email" value="' + _esc(view.branding_email_fb) + '" placeholder="leer = wie Bank-Anfrage"></div>' +
            '<div class="f"><label>Gutachten/Expertise E-Mail</label><input id="set_branding_email_expert" type="email" value="' + _esc(view.branding_email_expert) + '" placeholder="leer = zentrale E-Mail"></div>' +
          '</div>' +
          '<div class="g2">' +
            '<div class="f"><label>Beratungs-Anfrage E-Mail</label><input id="set_branding_email_consult" type="email" value="' + _esc(view.branding_email_consult) + '" placeholder="leer = zentrale E-Mail"></div>' +
            '<div class="f"><label>60-Min-Beratungspreis (€)</label><input id="set_branding_consult_price" type="number" value="' + _esc(view.branding_consult_price) + '" placeholder="leer = 89 €"></div>' +
          '</div>' +
          '<div class="f"><label>Calendly-URL für Termine</label><input id="set_branding_calendly_url" type="url" value="' + _esc(view.branding_calendly_url) + '" placeholder="https://calendly.com/deine-firma/kennenlernen — leer = Junker-Calendly"></div>' +
        '</div>' +

        '<hr class="dvd"><h3 class="set-section-h">Eigenes Logo für PDFs</h3>' +
        // V63.5: Hartes Feature-Gating — Logo-Upload nur bei custom_logo-Feature
        (function() {
          var hasCustomLogo = window.DealPilotConfig && DealPilotConfig.pricing &&
                              DealPilotConfig.pricing.hasFeature &&
                              DealPilotConfig.pricing.hasFeature('custom_logo');
          if (!hasCustomLogo) {
            return '<div class="feature-gate-card">' +
                     '<div class="feature-gate-icon">🔒</div>' +
                     '<div class="feature-gate-text">' +
                       '<strong>Eigenes Logo nur in Investor / Pro</strong><br>' +
                       'In den Plänen Free und Starter wird das DealPilot-Logo verwendet. ' +
                       'Upgrade auf Investor oder Pro um dein eigenes Logo zu hinterlegen.' +
                     '</div>' +
                     '<button class="btn btn-gold btn-sm" type="button" onclick="closeSettings();openPricingModal()">Upgrade</button>' +
                   '</div>';
          }
          return '<p class="hint">Wird im PDF-Header verwendet. Empfohlen: PNG, 300×100 px.</p>' +
            '<div class="set-logo-row">' +
              '<div class="set-logo-preview">' +
                (view.pdf_logo_b64 ? '<img src="' + view.pdf_logo_b64 + '" alt="Logo">' : '<span class="set-logo-empty">Kein Logo gesetzt</span>') +
              '</div>' +
              '<div>' +
                '<label class="btn-outline" style="cursor:pointer;display:inline-flex;align-items:center;gap:6px">' + (window.Icons && Icons.upload ? Icons.upload({size:14}) : '') + ' Logo hochladen<input type="file" id="set_logo_file" accept="image/*" onchange="_uploadLogo(this)" style="display:none"></label>' +
                (view.pdf_logo_b64 ? '<button class="btn-ghost" onclick="_removeLogo()" style="margin-left:6px;display:inline-flex;align-items:center;gap:6px">' + (window.Icons && Icons.trash ? Icons.trash({size:14}) : '') + ' Entfernen</button>' : '') +
              '</div>' +
            '</div>';
        })() +
      '</div>' +

      // Tab 3: KI — V63.22: Nur Prompt-Qualität (User-Wunsch: API-Key kommt vom Server,
      // User soll da nichts einstellen können). Determinismus + alte Stil-Settings entfernt.
      '<div class="st-pane" data-pane="api" style="display:none">' +
        // V63.86: KI-Credits-Übersicht oben in der KI-Pane
        '<p class="hint">Diese Einstellungen werden allen Pilot-Analysen (KI-Lage, Quick-Check, Investor Deal Score AI) angehängt.</p>' +

        '<h3 class="set-section-h">Prompt-Qualität</h3>' +

        '<div class="g2">' +
          '<div class="f">' +
            '<label>Detailgrad</label>' +
            '<select id="set_ai_detail_level">' +
              [['kurz','kurz (Stichpunkte)'], ['mittel','mittel (1–2 Sätze pro Punkt)'], ['ausfuehrlich','ausführlich (mit Begründung)']].map(function(o) {
                return '<option value="' + o[0] + '"' + (view.ai_detail_level === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
              }).join('') +
            '</select>' +
          '</div>' +
          '<div class="f">' +
            '<label>Tonalität</label>' +
            '<select id="set_ai_tonality">' +
              [['sachlich','sachlich (neutral)'], ['beratend','beratend (Empfehlungen)'], ['kritisch','kritisch (Risiken zuerst)']].map(function(o) {
                return '<option value="' + o[0] + '"' + (view.ai_tonality === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
              }).join('') +
            '</select>' +
          '</div>' +
        '</div>' +

        '<div class="f">' +
          '<label>Fokus-Schwerpunkte (Mehrfachauswahl)</label>' +
          '<div class="ai-focus-checks">' +
            ['Lage','Mietmarkt','Risiken','Sanierung','Steuern','Exit-Strategie'].map(function(f) {
              var checked = (Array.isArray(view.ai_focus_areas) && view.ai_focus_areas.indexOf(f) >= 0) ? ' checked' : '';
              return '<label class="ai-focus-check"><input type="checkbox" name="set_ai_focus" value="' + f + '"' + checked + '> ' + f + '</label>';
            }).join('') +
          '</div>' +
        '</div>' +

        '<div class="f">' +
          '<label>Eigene Anweisungen <span class="f-hint">(max. 500 Zeichen — wird allen Prompts angehängt)</span></label>' +
          '<textarea id="set_ai_custom_instructions" rows="3" maxlength="500" placeholder="z.B. \'z.B. Berücksichtige meinen lokalen Markt und meine Investment-Strategie.\'">' + _esc(view.ai_custom_instructions || '') + '</textarea>' +
        '</div>' +

        /* ══ v2020 · EIGENES WISSEN ════════════════════════════════

           Marcel: „ist das irgendwo zugaenglich, diese Datei? Dass man
           da auch was noch zuschreiben koennte."

           NICHT dasselbe wie „Eigene Anweisungen" darueber:
             Eigene Anweisungen -> WIE die KI antworten soll
             Eigenes Wissen     -> WAS sie ueber das Produkt weiss
           Das erste ist eine Vorliebe und liegt lokal. Das zweite ist
           eine Quelle, liegt am Server und erreicht auch den
           Telegram-Bot. Beides in ein Feld zu legen hiesse, eine
           Vorliebe zur Quelle zu erklaeren. */
        '<h3 class="set-section-h" style="margin-top:24px">Eigenes Wissen f\u00fcr alle Piloten</h3>' +
        '<p class="hint" style="margin-top:-6px;margin-bottom:10px">Was hier steht, bekommen die ' +
          '<b>Pilot-Analyse</b>, der <b>Portfolio-Pilot</b> und der <b>Telegram-Bot</b> ' +
          'als eigenen Block mitgeliefert \u2014 zus\u00e4tzlich zum gepflegten Projektwissen. ' +
          'Widerspricht es dem Projektwissen, gilt das Projektwissen, und die KI sagt es dir. ' +
          '<b>Keine Zahlen, die sich \u00e4ndern</b> (Preise, Kontingente, Kennzahlen) \u2014 die holt ' +
          'die KI aus der echten Quelle, sonst steht hier irgendwann die falsche.</p>' +
        '<div class="f">' +
          '<textarea id="set_eigenes_wissen" rows="8" maxlength="20000" ' +
            'placeholder="z.\u202fB.: Junker Solution ist ein Einzelunternehmen (Kleinunternehmer \u00a7 19 UStG), keine UG. \u2014 DESAG-geprüft hei\u00dft: \u2026"></textarea>' +
          '<div style="display:flex;align-items:center;gap:10px;margin-top:8px">' +
            '<button type="button" class="btn" id="set_wissen_save">Wissen speichern</button>' +
            '<span id="set_wissen_status" class="hint" style="margin:0"></span>' +
          '</div>' +
        '</div>' +

        // V63.96: Standard-Analyseparameter aus dem Profile-Tab hierher verschoben (Marcels Wunsch).
        // V63.99 BUG-FIX: get() benötigt einen Key. Vorher hieß es DealPilotInvestmentProfile.get()
        // ohne Argument → undefined. Das warf TypeError beim Zugriff auf .ai_strat und
        // verhinderte das gesamte Settings-Modal-Render. Jetzt direkt einzelne Keys abfragen.
        '<h3 class="set-section-h" style="margin-top:24px">Standard-Analyseparameter</h3>' +
        '<p class="hint" style="margin-top:-6px;margin-bottom:14px">Diese Werte fließen in jeden Pilot-Analyse-Prompt ein und gelten für alle Objekte.</p>' +   /* v3022: „pro Objekt im KI-Tab überschreibbar" stimmte nicht — es gibt kein solches Feld am Objekt, ui.js liest nur das Profil */
        (function() {
          var ipApi = (window.DealPilotInvestmentProfile && DealPilotInvestmentProfile.get) ? DealPilotInvestmentProfile : null;
          var aiStrat = (ipApi ? ipApi.get('ai_strat') : null) || 'Buy & Hold (Langfristig halten)';
          var aiVerk  = (ipApi ? ipApi.get('ai_verk')  : null) || 'Mittel (normale Situation)';
          var aiRisk  = (ipApi ? ipApi.get('ai_risk')  : null) || 'Moderat (ausgewogen)';
          var aiMarkt = (ipApi ? ipApi.get('ai_markt') : null) || 'Ausgeglichen (stabil)';
          function opts(arr, sel) {
            /* v3022: Ein gespeicherter Text, der nicht in der Liste steht, wird als
               eigene Option gezeigt. Gemessen: das Einrichtungsfenster schreibt
               ai_risk = "Konservativ (sicherheitsorientiert)" bzw. "Chancenorientiert
               (höheres Risiko)" (onboarding.js GRENZEN) — beide fehlten hier, der
               Browser zeigte die ERSTE Option, und jedes Speichern der Einstellungen
               schrieb still "Konservativ (Sicherheit ist wichtigst)" zurück. */
            if (sel && arr.indexOf(sel) < 0) arr = arr.concat([sel]);
            return arr.map(function(o){
              return '<option' + (o === sel ? ' selected' : '') + '>' + o + '</option>';
            }).join('');
          }
          return '<div class="g2">' +
            '<div class="f">' +
              '<label>Investitionsstrategie</label>' +
              '<select id="set_ai_strat">' + opts(['Buy & Hold (Langfristig halten)','Value-Add (Aufwertung & halten)','Cash-Flow-Fokus (maximaler CF)','Wertsteigerungs-Fokus'], aiStrat) + '</select>' +
            '</div>' +
            '<div class="f">' +
              '<label>Verkäuferbereitschaft</label>' +
              '<select id="set_ai_verk">' + opts(['Hoch (dringender Verkauf, Zeitdruck)','Mittel (normale Situation)','Niedrig (gut situiert, kein Druck)'], aiVerk) + '</select>' +
            '</div>' +
            '<div class="f">' +
              '<label>Eigene Risikotoleranz</label>' +
              '<select id="set_ai_risk">' + opts(['Konservativ (Sicherheit ist wichtigst)','Moderat (ausgewogen)','Aggressiv (hohe Rendite ist wichtig)'], aiRisk) + '</select>' +
            '</div>' +
            '<div class="f">' +
              '<label>Aktuelle Marktphase</label>' +
              '<select id="set_ai_markt">' + opts(['Käufermarkt (Preise fallen)','Ausgeglichen (stabil)','Verkäufermarkt (Preise steigen)'], aiMarkt) + '</select>' +
            '</div>' +
          '</div>';
        })() +

        '<div class="f">' +
          // V63.78: Vorlagen kategorisiert mit Multi-Select-Checkboxes
          '<div class="ai-suggestions">' +
            '<div class="ai-sugg-head">' +
              'Vorlagen nach Kategorie — wähle aus, was dir wichtig ist' +
              '<button type="button" class="ai-sugg-apply" onclick="_aiSuggApplySelected()">' +
                (window.Icons && Icons.check ? Icons.check({size:13}) : '') + ' Auswahl übernehmen' +
              '</button>' +
            '</div>' +
            // 4 Kategorien als zusammenklappbare Sektionen
            (function() {
              var cats = [
                { k: 'kpi', icon: 'barChart', label: 'Kennzahlen-Fokus', items: [
                  'Bewerte meine Kaufentscheidung anhand meines persönlichen Investmentprofils (Mindest-DSCR, Max-LTV, Mindest-Cashflow).',
                  'Beziehe alle DealPilot-Kennzahlen (DSCR, LTV, Cashflow vor/nach Steuer, Bruttorendite) explizit in deine Begründung ein.',
                  'Berücksichtige den Investor-DealScore: gewichte Cashflow, Rendite und Risiko gemäß meiner Settings.'
                ]},
                { k: 'lage', icon: 'compass', label: 'Lage & Markt', items: [
                  'Lege besonderen Fokus auf Lage, Mikrolage und langfristiges Mietsteigerungspotenzial.',
                  'Berücksichtige meinen lokalen Markt (Region NRW/OWL) und vergleichbare Mietspiegel.',
                  'Vergleiche das Objekt mit aktuellen Marktmieten der gleichen Lage und Baujahr-Klasse.'
                ]},
                { k: 'risiko', icon: 'alert', label: 'Risiko & Konservativität', items: [
                  'Beziehe Zinsbindungs-Risiko und Zinsänderungsszenario nach Auslauf der Sollzinsbindung mit ein.',
                  'Bewerte konservativ — gehe von 5 % Mietausfall und höheren Bewirtschaftungskosten als Standard aus.',
                  'Stelle Worst-Case- und Best-Case-Szenarien gegenüber.'
                ]},
                { k: 'bank', icon: 'building', label: 'Bank & Finanzierung', items: [
                  'Erkläre Bankargumente in Profi-Sprache — als ob du der Verhandler beim Finanzierungsgespräch wärst.',
                  'Identifiziere die wichtigsten Argumente, mit denen die Bank überzeugt wird.',
                  'Bewerte ob die Finanzierungsstruktur tragfähig ist und schlage Optimierungen vor.'
                ]}
              ];
              return cats.map(function(c) {
                var iconHtml = (window.Icons && Icons[c.icon]) ? Icons[c.icon]({size:14}) : '';
                return '<div class="ai-sugg-cat">' +
                  '<div class="ai-sugg-cat-head">' +
                    '<span class="ai-sugg-cat-icon">' + iconHtml + '</span>' +
                    '<span>' + c.label + '</span>' +
                  '</div>' +
                  '<div class="ai-sugg-cat-items">' +
                    c.items.map(function(t, i) {
                      var id = 'ai-sugg-' + c.k + '-' + i;
                      var dataAttr = ' data-text="' + _esc(t).replace(/"/g, '&quot;') + '"';
                      return '<label class="ai-sugg-item" for="' + id + '">' +
                        '<input type="checkbox" id="' + id + '" class="ai-sugg-cb"' + dataAttr + '>' +
                        '<span>' + _esc(t) + '</span>' +
                      '</label>';
                    }).join('') +
                  '</div>' +
                '</div>';
              }).join('');
            })() +
          '</div>' +
        '</div>' +

      '</div>' +

      // Tab 4: DealScore
      '<div class="st-pane" data-pane="dealscore" style="display:none">' +

        /* v1351 - DER KOMMENTAR HIER WAR FALSCH, UND ZWAR SEIT V112.
           Er sagte: "DS1 + DS2 schliessen sich gegenseitig aus". Das
           stimmt seit V112 nicht mehr - und der Code tat auch damals
           schon etwas anderes. Marcel am 13.09.2026, woertlich:

             "der dealscore ist ja aus dem Quickcheck oder der einfachen
              Bewertung wenn du den Starter-Plan hast. Sobald du den
              Investor-Plan hast und die passenden Felder ausgefuellt hast,
              kannst du den DS2 also Investor Deal Score ZUSAETZLICH sehen."

           GEMESSEN in config.js, und es passt zu Marcels Beschreibung:
             Free     deal_score_basic true · deal_score_v2 'demo'
             Starter  deal_score_basic true · deal_score_v2 false
             Investor beide true
             Pro      beide true

           Es ist also eine ERGAENZUNG, kein Ausschluss. Ein Kommentar,
           der das Gegenteil dessen behauptet, was der Code tut, ist
           schlimmer als keiner: wer ihn liest, baut auf einer falschen
           Annahme weiter. */
        // ───── DEALPILOT SCORE (klassisch) — nur wenn deal_score_basic aktiv ─────
        ((window.DealPilotConfig && DealPilotConfig.pricing &&
          DealPilotConfig.pricing.hasFeature('deal_score_basic'))
        ? (
        '<div class="ds-pane-section">' +
          '<div class="ds-pane-header">' +
            '<div class="ds-pane-icon-wrap ds-pane-icon-classic">' + (window.Icons && Icons.barChart ? Icons.barChart({size:18}) : '') + '</div>' +
            '<div>' +
              '<h3 class="ds-pane-title">DealPilot Score (Quick-Check)</h3>' +
              '<p class="ds-pane-sub">5 Hauptfaktoren · IMMER sichtbar · entspricht dem Quick-Check Score</p>' +
            '</div>' +
          '</div>' +
          '<div class="ds-settings-grid">' +
            ['cashflow','rendite','ltv','risiko','potenzial'].map(function(k) {
              var labels = {
                cashflow: 'Cashflow',
                rendite:  'Rendite (Nettomietrendite)',
                ltv:      'Beleihung (LTV)',
                risiko:   'Risiko (DSCR)',
                potenzial:'Potenzial (Wertpuffer & Mietsteigerung)'   /* v2202: der Kern rechnet Wertpuffer + Mietsteigerung (dealscore.js _scorePotenzial), nicht den Faktor */
              };
              return '<div class="ds-setting-row">' +
                '<label>' + labels[k] + '</label>' +
                '<div class="ds-setting-input">' +
                  '<input id="set-ds-' + k + '" type="range" min="0" max="60" value="' + dsW[k] + '" oninput="_updateSetDsLabel(this)">' +
                  '<span class="ds-w-val" id="set-ds-' + k + '-val">' + dsW[k] + '%</span>' +
                '</div>' +
              '</div>';
            }).join('') +
          '</div>' +
          '<div class="ds-sum-row"><span>Summe der Gewichtungen:</span><span id="set-ds-sum">100%</span></div>' +
          '<div class="ds-pane-actions">' +
            '<button class="btn btn-outline btn-sm" onclick="_resetDsWeights()">↺ Standard wiederherstellen</button>' +
          '</div>' +
        '</div>'
        ) : '') +

        // ───── INVESTOR DEAL SCORE (DS2) — nur wenn deal_score_v2 aktiv ─────
        ((window.DealPilotConfig && DealPilotConfig.pricing &&
          DealPilotConfig.pricing.hasFeature('deal_score_v2'))
        ? (
        '<div class="ds-pane-section ds-pane-section-investor">' +
          '<div class="ds-pane-header">' +
            '<div class="ds-pane-icon-wrap ds-pane-icon-investor">' +
              '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>' +
            '</div>' +
            '<div>' +
              '<h3 class="ds-pane-title">Investor Deal Score</h3>' +
              '<p class="ds-pane-sub">Erweiterter Score mit 24 KPIs · ab 70% KPI-Vollständigkeit sichtbar · Investor/Pro-Plan</p>' +
            '</div>' +
          '</div>' +
          /* v4800 · Marcel 25.11.2026: der Investor Deal Score wird immer in zwei Scores gezeigt,
             die Wahl „Bewertung als“ ist entfallen (Code bis v4790 im Verlauf). */
          // V63.21: INLINE-Konfiguration (statt Modal-über-Modal — User-Wunsch V22)
          '<div id="ds2-settings-body-inline" class="ds2-settings-body-inline">' +
            '<p class="hint">Lade Investor Deal Score Konfiguration...</p>' +
          '</div>' +
          '<div class="ds-pane-actions">' +
            '<button class="btn btn-ghost btn-sm" type="button" onclick="ds2ResetConfigFromSettings()">' +
              '↺ Auf Standard zurücksetzen' +
            '</button>' +
          '</div>' +
        '</div>'
        ) : '') +

      '</div>' +

      // V63.57: Daten-Tab entfernt — Import/Export jetzt direkt aus der Sidebar

      // V63.5: Plan-Tab raus aus Settings — V234.1: wieder reingenommen mit eigenem Status-Header-Pane
      // V234.2: Plan-Pane Container wieder hinzugefügt (V63.5-Cleanup hatte ihn entfernt)
      '<div class="st-pane" data-pane="plan" style="display:none">' +
        _renderPlanPane() +
      '</div>' +

      /* v839-info-removed: Info-Pane + Kommentar entfernt */

      // V142: Tab Rechtliches — Impressum + Datenschutz dauerhaft ausgeklappt
      '<div class="st-pane" data-pane="rechtliches" style="display:none">' +
        _renderRechtlichesPane() +
      '</div>' +

      // V63.78: "Profil & Anzeige" — vereint Investmentprofil + Anzeige-Toggles
      '<div class="st-pane" data-pane="mandanten" style="display:none">' +
        '<div id="mand-settings-host"><!-- mand v803: lazy --></div>' +
      '</div>' +

      '<div class="st-pane" data-pane="ki_anbieter" style="display:none">' +
        '<h2 class="set-section-h2">KI-Anbieter</h2>' +
        '<div id="st-ki-anbieter-host"><!-- v6220 · DpKiSchluessel.einbauen füllt beim Tab-Wechsel --></div>' +
      '</div>' +
      '<div class="st-pane" data-pane="dokumente" style="display:none">' +
        '<h2 class="set-section-h2">Dokumente</h2>' +
        '<div id="st-dokumente-host"><!-- v6340 · DpDokExplorer.einbauen füllt beim Tab-Wechsel --></div>' +
      '</div>' +
      '<div class="st-pane" data-pane="datenraum" style="display:none">' +
        '<h2 class="set-section-h2">Datenraum</h2>' +
        '<div id="dr-settings-host"><!-- wird beim Tab-Wechsel befüllt --></div>' +
      '</div>' +

      /* v1355: PANE EINS - was Zahlen aendert. */
      '<div class="st-pane" data-pane="standardwerte" style="display:none">' +
        '<div id="ip-pane-host"><!-- wird beim Tab-Wechsel von DealPilotInvestmentProfile.renderPaneHtml() befüllt --></div>' +
        /* v4300 · Marcel 24.11.2026: welcher Wert aus dem Marktbericht maßgebend ist (Anker der Wertentwicklung in Pilot-Analyse,
           Bewertung, Vermögen). Merker dp_wert_anker, am Konto über vorgaben-sync.js; calc.js liest ihn. */
        (function () {
          var a = 'massgebend'; try { a = localStorage.getItem('dp_wert_anker') || 'massgebend'; } catch (e) {}
          function opt(w, t, s2) {
            return '<label style="display:flex;gap:10px;align-items:flex-start;padding:5px 0;cursor:pointer;font-size:13px;line-height:1.4">' +
              '<input type="radio" name="set-wert-anker" value="' + w + '"' + (a === w ? ' checked' : '') +
              ' onchange="try{localStorage.setItem(\'dp_wert_anker\',this.value);if(typeof calc===\'function\')calc();}catch(e){}" style="margin-top:3px;accent-color:var(--wl-c9a84c, #C9A84C)">' +
              '<span><b>' + t + '</b>' + (s2 ? '<br><span style="opacity:.72;font-size:12px">' + s2 + '</span>' : '') + '</span></label>';
          }
          return '<div class="set-wert-anker" data-vorschau="grafiken_neu" role="radiogroup" aria-label="Wert aus dem Marktbericht" style="margin:16px 0;padding:12px 14px;border:1px solid var(--border, #e6dfcf);border-radius:12px">' +
            '<div style="font-weight:600;font-size:13px;margin-bottom:2px">Objektwert aus dem Marktbericht</div>' +
            '<div style="opacity:.72;font-size:12px;margin-bottom:6px">Von diesem Wert gehen Wertentwicklung, Vermögen und Grafiken aus. Ein Gutachten oder eine Bankbewertung im Reiter Objekt geht immer vor. Es gilt immer der letzte Bericht.</div>' +
            opt('massgebend', 'Maßgebendes Verfahren', 'Der Wert des führenden Verfahrens im Bericht (Ertrags-, Sach- oder Vergleichswert).') +
            opt('mpi_mit', 'Marktpreisindikation nach Abschlag', 'Angebotspreise vergleichbarer Objekte, abzüglich des Abschlags auf Angebotspreise.') +
            opt('mpi_ohne', 'Marktpreisindikation ohne Abschlag', 'Das Angebotsniveau, wie es im Markt ausgeschrieben ist.') +
          '</div>';
        })() +
      '</div>' +

      /* v1355: PANE ZWEI - was nur die Ansicht aendert. Der Schnitt liegt
         genau hier: alles ab „Anzeige-Optionen" beruehrt keine Rechnung
         mehr. Die Trennlinie, die vorher die beiden Haelften im selben
         Reiter trennte, ist damit ueberfluessig geworden. */
      '<div class="st-pane" data-pane="darstellung" style="display:none">' +
        '<h2 class="set-section-h2">Anzeige-Optionen</h2>' +

        '<p class="hint">Steuere, welche UI-Elemente in der App angezeigt werden.</p>' +
        /* v4250 · Marcel 23.11.2026: „die Grafiken einmal in hell darstellen … vielleicht später einstellbar in den Einstellungen“.
           Nur ein Anzeige-Merker (dp_grafik_stil), wirkt sofort, kein Speichern nötig. Gilt für die neuen Grafiken. */
        (function () {
          var a = 'hell'; try { a = (window.DpGrafikenPremium && window.DpGrafikenPremium.stilWahl) ? window.DpGrafikenPremium.stilWahl() : (localStorage.getItem('dp_grafik_stil') || 'hell'); } catch (e) {}
          function opt(w, t, s2) {
            return '<label style="display:flex;gap:10px;align-items:flex-start;padding:5px 0;cursor:pointer;font-size:13px;line-height:1.4">' +
              '<input type="radio" name="set-grafik-stil" value="' + w + '"' + (a === w ? ' checked' : '') +
              ' onchange="try{window.DpGrafikenPremium&&window.DpGrafikenPremium.stil(this.value)}catch(e){}" style="margin-top:3px;accent-color:var(--wl-c9a84c, #C9A84C)">' +
              '<span><b>' + t + '</b>' + (s2 ? '<br><span style="opacity:.72;font-size:12px">' + s2 + '</span>' : '') + '</span></label>';
          }
          return '<div class="set-grafik-stil" role="radiogroup" aria-label="Grafiken" style="margin:4px 0 16px;padding:12px 14px;border:1px solid var(--border, #e6dfcf);border-radius:12px">' +
            '<div style="font-weight:600;font-size:13px;margin-bottom:6px">Grafiken</div>' +
            opt('hell', 'Hell', 'Weiße Karten wie im Reiter Bewertung.') +
            opt('dunkel', 'Dunkel', 'Obsidian-Karten mit heller Schrift.') +
            opt('app', 'Wie die App', 'Dunkel nur, wenn die App dunkel ist.') +
          '</div>';
        })() +
        /* v4260 · Marcel 23.11.2026: „in den Einstellungen gewisse Charts ausblenden … erstmal mit einem Grundsetup“. Öffnet das
           Cockpit mit dem Panel „Ansicht anpassen“ (grafiken-portfolio.js, gespeichert in user_settings cockpit_ansicht). */
        '<div class="set-cockpit-ansicht" data-vorschau="grafiken_neu" style="margin:-6px 0 16px;padding:12px 14px;border:1px solid var(--border, #e6dfcf);border-radius:12px;display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;justify-content:space-between">' +
          '<span style="font-size:13px;line-height:1.4"><b>Portfolio-Cockpit: Grafiken auswählen</b><br><span style="opacity:.72;font-size:12px">Welche Grafiken das Cockpit zeigt. Das Grundsetup lässt sich jederzeit wiederherstellen.</span></span>' +
          '<button type="button" class="btn btn-outline btn-sm" onclick="try{window._dpCockpitAnsicht&&window._dpCockpitAnsicht()}catch(e){}">Grafiken auswählen</button>' +
        '</div>' +
        /* v4320 · Marcel 24.11.2026: im Reiter Bewertung „gewisse Sachen ausschalten“. Öffnet dort „Ansicht anpassen“
           (bewertung-ansicht.js, gespeichert in user_settings bewertung_ansicht). */
        '<div class="set-bewertung-ansicht" data-vorschau="grafiken_neu" style="margin:-6px 0 16px;padding:12px 14px;border:1px solid var(--border, #e6dfcf);border-radius:12px;display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;justify-content:space-between">' +
          '<span style="font-size:13px;line-height:1.4"><b>Reiter Bewertung: Blöcke auswählen</b><br><span style="opacity:.72;font-size:12px">Welche Karten der Reiter Bewertung zeigt. Score und Kennzahlen bleiben immer.</span></span>' +
          '<button type="button" class="btn btn-outline btn-sm" onclick="try{window._dpBewertungAnsicht&&window._dpBewertungAnsicht()}catch(e){}">Blöcke auswählen</button>' +
        '</div>' +
        /* ── v1162-PROFIL · Hell und Dunkel als zwei Profile ────────────────
           Marcels Vorgabe (Backlog Punkt 5): „DealPilot wird im dunklen Modus
           ausgeliefert. Daneben ein heller Modus, umschaltbar mit einem Griff."
           Ort: hier, unter Profil & Anzeige — so ausdruecklich gewuenscht.

           Die HELLE Fassung ist `design/mockups/hell.png` und damit die
           Vorlage `kanzlei` — NICHT `panel`, wie die Textvorgabe zuerst sagte.
           Am CSS gegengeprueft: warme helle Kopfleiste (--uv-chrome #FBFAF7),
           warme Flaeche, weisse Karten, Serifenschrift. Panel ist kuehl mit
           Blaustich und im Bild nirgends.

           Der Chrome-Skin bleibt in BEIDEN Profilen aus: im Bild sind die
           Reiter golden, nicht die Tinte aus v1158 — und die haengt an
           body.dp-chrome-hell. Der helle Modus ist eine Vorlage, kein Skin.
           Weil dp_chrome_hell also nie auf 1 geht, entfaellt die Falle, dass
           _dpDispSkin die Vorlage loescht, wenn sie der Helligkeit
           widerspricht.

           Der Schalter erfindet nichts: er setzt dieselben Werte, die das
           Darstellungs-Panel auch setzt, und laesst sie von dessen eigener
           API anwenden. Wer es einzeln will, geht wie bisher ins Panel. */
        '<hr class="dvd">' +
        '<h3 class="set-section-h">Aussehen</h3>' +
        /* ── v1697 · DIE LAYOUTS STEHEN HIER, NICHT HINTER EINEM KNOPF ──
           Marcel dreimal: „die Layouts sollten direkt unter Einstellungen
           → Darstellung und dann unter Aussehen waehlbar sein."

           Sie standen im Darstellungs-Panel, das erst ueber „Darstellung
           oeffnen" erscheint — eine Klickebene zu tief. Der Abschnitt
           hier heisst bereits „Aussehen"; er ist der Ort, den Marcel
           beschreibt.

           Die Liste kommt aus `DealPilotLayout.layouts`, nicht aus einer
           zweiten Pflege: eine hier gefuehrte Liste waere beim naechsten
           Layout schon falsch. Der Wahlknopf ruft `setze()` — denselben
           Weg wie das Panel, damit es nicht zwei Zustaende gibt.

           Die Reihenfolge ist Absicht: erst WO die Dinge liegen, dann
           WIE hell es ist, dann alles Einzelne hinter „Darstellung
           oeffnen". Von grob nach fein.                               */
        '<div id="dp-layout-wahl-host" style="margin-bottom:12px"></div>' +
        /* v1715: die Objektkarten-Wahl direkt unter der Layout-Wahl.
           Marcel: "bitte arbeite unter Darstellung auch den wechsel der
           Karten ein." Die Reihenfolge ist Absicht: erst WO die Dinge
           liegen, dann WIE die Objektkarten darin aussehen. */
        '<div id="dp-objkarte-wahl-host" style="margin-bottom:12px"></div>' +
        /* v1936: die Datenaufnahme-Wahl direkt unter der Objektkarten-Wahl.
           Marcel am 07.10.2026: "dass wir das dann auch direkt unter den
           Einstellungen packen, dass man das auswaehlen kann." Sie stand bis
           dahin NUR im Darstellungs-Panel, also hinter einem zweiten Klick,
           waehrend Aufbau und Objektkarten hier offen liegen.

           Die Reihenfolge setzt die Kette fort: erst WO die Dinge liegen,
           dann WIE die Objektkarten aussehen, dann WIE die Karte im Objekt
           aussieht. Von der Flaeche zum Einzelnen. Der Block im Panel bleibt
           - derselbe Schalter an einem feineren Ort, beide lesen denselben
           Merker. */
        /* v3235 · Marcel 09.11.2026: „Karte im Objekt ganz raus, es wird nur Button [= Bütten]
           immer angezeigt.“ Der Host #dp-kartenstil-wahl-host ist weg; karten-stil.js setzt
           die Datenaufnahme-Karte fest auf „buetten“. */
        /* ── v1719 · DER WEG INS PANEL STEHT BEI DEM, WAS ER FEINER MACHT
           Marcel: „Darstellung oeffnen moechte ich bitte auch in den
           Einstellungen weiter oben bei der Layout auswahl haben."

           v1706 hatte den Knopf aus diesem Block genommen und nur den
           unten stehen lassen. Das war die halbe Bewegung: oben wird
           GROB gewaehlt (Layout, Objektkarten), das Feine liegt im
           Panel — der Weg dorthin gehoert also hierher, nicht ans Ende
           einer langen Seite. Der untere Abschnitt faellt dafuer weg,
           damit es bei EINEM Weg bleibt.

           GESPERRT AB PLAN: Marcel: „Erst ab Pro ist das Darstellung
           oeffnen moeglich." Gemessen an der laufenden App, dass genau
           das schon im Datenmodell steht:

             free (fehlt) · starter (fehlt) · investor (fehlt)
             pro  true    · partner true       <- features.theme_palette

           Der Schluessel wird also nicht erfunden, sondern der
           vorhandene benutzt — ein neuer waere fuer JEDEN false
           (auch fuer Pro) und haette die Funktion still abgeschaltet.
           Geprueft wird mit `Plan.full()`, nicht `Plan.can()`: gemessen
           gibt `can('theme_palette')` auch im Partner-Plan false,
           `full()` und `mode()` sagen beide 'full'. */
        /* v2178 · Marcel am 13.10.2026: "Unter Anzeigeoptionen bitte
           Darstellung oeffnen entfernen. Steht nur fuer Partner zur
           Verfuegung." Partner erreichen das Panel ueber ihr Portal
           (reseller-portal.js). Hier stand bis v2177 der Knopf, frei ab Pro. */
        '' +
        '<div style="padding:12px 14px;background:#FAF9F4;border-radius:8px;border:1px solid rgba(201,168,76,0.25)">' +
          /* v1706: HIER STAND DIE WAHL OBSIDIAN / HELL UND DER KNOPF
             DARSTELLUNG OEFFNEN.

             Marcel: "unter Einstellungen, Darstellung hast du immer noch
             die Auswahl zwischen Obsidian und Hell. Die kannst du
             rausnehmen. Ich moechte aber, dass wir das zuruecksetzen. Das
             darf gerne bleiben. Und das Darstellung oeffnen darf oben
             unter dem Aussehen darf das raus."

             Die Layout-Wahl darueber (#dp-layout-wahl-host) bleibt - sie
             ist das, was hier wirklich entschieden wird. Das Feine steht
             weiter im Darstellungs-Panel; erreichbar bleibt es ueber den
             Knopf weiter unten in den Einstellungen.

             > Zwei Wege zum selben Panel in einer Ansicht sind keine
             > Bequemlichkeit, sondern eine Frage, die sich der Nutzer
             > stellen muss: ob es derselbe ist. */
          /* ── v1698 · ZURUECKSETZEN ──────────────────────────────────
             Marcel: „auch sollte es dort die Moeglichkeit geben, die
             Einstellungen zurueckzusetzen."

             Drei Achsen auf einmal, weil sie zusammen den Eindruck
             machen: Seitenaufteilung, Darstellung (Vorlage, Karten,
             Form, Schrift) und die Marke. Einzeln zurueckzusetzen
             hiesse, dreimal an drei Orten zu suchen.

             `setze('')` raeumt Attribute, Merker und Schienen ab;
             `DealPilotWhitelabel.reset()` nimmt Partnerfarbe und -logo
             zurueck. Beides sind die vorhandenen Wege, kein zweiter. */
          '<div style="margin-top:9px;display:flex;align-items:center;justify-content:space-between;gap:10px">' +
            '<span style="font-size:11.5px;color:var(--muted,#5F5E5A)">Alles auf den Auslieferungszustand — Aufteilung, Darstellung und Marke</span>' +
            '<button type="button" class="btn btn-sm btn-ghost" onclick="_dpAussehenZuruecksetzen()">Zurücksetzen</button>' +
          '</div>' +
        '</div>' +
        /* === V213 collapse-toggle profilanzeige START === */
        /* v3032 · Marcel 29.10.2026: „Markt-Daten-Cards standardmäßig zugeklappt kann auch raus“.
           Die Karten klappen weiter an ihrem eigenen Pfeil; die Vorgabe bleibt zugeklappt. */
        /* v875: Investor-Deal-Score-Leiste Default beim Objekt-Oeffnen */
        /* v3032 · Marcel 29.10.2026: nur bei Darstellung „DealPilot“ - die Score-Leiste gibt es nur dort */
        /* v3235 · Marcel 09.11.2026: „Score-Leiste standard minimiert kann raus unter Darstellung.“
           Der Abschnitt ist aus (false statt der Theme-Pruefung). Die Leiste startet immer
           aufgeklappt (dpsh-score-hero.js ignoriert dp_dpsh_min seit v3235) und klappt weiter am
           eigenen Pfeil. */
        (false ? (
        '<hr class="dvd">' +
        '<h3 class="set-section-h">Investor Deal Score beim Öffnen</h3>' +
        '<div style="padding:12px 14px;background:#FAF9F4;border-radius:8px;border:1px solid rgba(201,168,76,0.25)">' +
          '<label style="display:flex;align-items:flex-start;gap:10px;cursor:pointer;">' +
            '<input type="checkbox" id="set_dpsh_min"' + (function(){try{return localStorage.getItem('dp_dpsh_min')==='1'?' checked':'';}catch(e){return '';}})() + ' style="margin-top:3px;flex-shrink:0;cursor:pointer;" onchange="window._dpshMinToggle(this)">' +
            '<span>' +
              '<span style="display:block;color:var(--ch,#2A2727);font-weight:500">Score-Leiste standardmäßig minimiert</span>' +
              '<span style="display:block;color:var(--muted,#5F5E5A);margin-top:2px;line-height:1.5;font-weight:400">Beim Öffnen eines Objekts startet die Investor-Deal-Score-Leiste kompakt — aufklappen jederzeit per Klick. (Wird auf diesem Gerät gespeichert.)</span>' +
            '</span>' +
          '</label>' +
        '</div>' +
        '') : '') +   /* v3032: Ende Investor-Deal-Score-Abschnitt */
        /* v3032 · „Quickboarding Auto-Übernahme“ entfernt (Marcel 29.10.2026: es gibt nur noch eine
           AVM-Quelle, DealPilot). quickcheck-app.html nimmt immer den Konsens = DealPilot. */
        /* start-wahl-2 · Marcel 04.12.2026: „Bei der Datenaufnahme im Quick-Check die Marktpreisbewertung vorlegen, dass sie automatisch
           angeschaltet ist und mit abgerufen wird. Das müssen wir in den Einstellungen so machen, dass man das auch schalten kann.“
           Merker dp_qc_mpi_auto (fehlt = an, '0' = aus), am Konto über vorgaben-sync.js. quickcheck-app.html wählt die Kachel
           DealPilot (Marktpreisindikation) dann vor, mit Hinweis auf den Verbrauch und das Restkontingent. Abgerufen wird erst mit „Abrufen“. */
        '<hr class="dvd">' +
        '<h3 class="set-section-h">Quick-Check</h3>' +
        '<div style="padding:12px 14px;background:#FAF9F4;border-radius:8px;border:1px solid color-mix(in srgb,var(--wl-c9a84c,#C9A84C) 25%,transparent)">' +
          '<label style="display:flex;align-items:flex-start;gap:10px;cursor:pointer;">' +
            '<input type="checkbox" id="set_qc_mpi_auto"' + (function(){try{return localStorage.getItem('dp_qc_mpi_auto')==='0'?'':' checked';}catch(e){return ' checked';}})() + ' style="margin-top:3px;flex-shrink:0;cursor:pointer;" onchange="window._dpQcMpiAuto(this)">' +
            '<span>' +
              '<span style="display:block;color:var(--ch,#2A2727);font-weight:500">Marktpreisindikation im Quick-Check automatisch abrufen</span>' +
              '<span style="display:block;color:var(--muted,#5F5E5A);margin-top:2px;line-height:1.5;font-weight:400">In der Datenaufnahme ist die Marktpreisindikation dann schon ausgewählt und wird mit „Abrufen“ geholt. Das kostet 1 Marktpreisindikation aus deinem Kontingent, der Quick-Check zeigt das vorher an. Ist dein Kontingent leer, bleibt sie abgewählt.</span>' +
            '</span>' +
          '</label>' +
          /* v6130 · Marcel 04.12.2026: „Im DealPiloten muss eine Einstellung rein, dass er die Marktpreisindikation automatisch abrufen kann.“
             Merker dp_akquise_mpi_auto (fehlt = aus, '1' = an), am Konto über vorgaben-sync.js, gelesen von backend/src/services/mcp/akquise.js
             (der Makler-Hub ruft ohne Browser). Die Einstellung ist die Zustimmung zum Abruf, vermerkt am Vorgang und in der Kostenfreigabe. */
          '<label style="display:flex;align-items:flex-start;gap:10px;cursor:pointer;margin-top:12px;">' +
            '<input type="checkbox" id="set_akquise_mpi_auto"' + (function(){try{return localStorage.getItem('dp_akquise_mpi_auto')==='1'?' checked':'';}catch(e){return '';}})() + ' style="margin-top:3px;flex-shrink:0;cursor:pointer;" onchange="window._dpAkquiseMpiAuto(this)">' +
            '<span>' +
              '<span style="display:block;color:var(--ch,#2A2727);font-weight:500">Marktpreisindikation bei Akquise-Exposés automatisch abrufen</span>' +
              '<span style="display:block;color:var(--muted,#5F5E5A);margin-top:2px;line-height:1.5;font-weight:400">Liest der Co-Pilot ein Exposé aus der Akquise (Makler-Hub oder Claude), holt er die Marktpreisindikation gleich mit, damit Urteil und Kaufpreisofferte den Markt kennen. Das kostet 1 Marktpreisindikation aus deinem Kontingent je Anschrift, ein zweites Exposé zur selben Anschrift ruft nicht erneut ab. Ohne Kontingent wird nichts abgerufen. Steht die Marktpreisindikation in deinen Freigaben auf „nie“, gilt das weiter.</span>' +
            '</span>' +
          '</label>' +
        '</div>' +
        /* v4030 · Marcel 23.11.2026: „Bilder in Sicherung & Netzwerk, Objektfotos einbeziehen kann komplett raus. Wir nehmen
           immer die Objektfotos mit, wenn wir sie haben.“ Schalter entfernt, storage.js und deal-action-boarding.js nehmen sie immer mit. */
        /* === V213 collapse-toggle profilanzeige END === */
        /* === V228 tooltip-mode-toggle START === */
        '<hr class="dvd">' +
        '<h3 class="set-section-h">Tooltip-Hilfe</h3>' +
        '<p class="hint" style="margin-bottom:10px">In der App siehst du an vielen Stellen kleine i-Icons mit Erklärungen zu Fachbegriffen, Formeln und Best Practices. Hier kannst du den Detailgrad einstellen.</p>' +
        '<div class="dp-tt-mode-toggle">' +
          '<button type="button" class="dp-tt-mode-btn' + (_v228TipMode()==='off'?' active':'') + '" data-tt-mode="off" onclick="DpTip.setMode(\'off\'); _v228RefreshTipButtons();">' +
            'Aus' +
            '<span class="dp-tt-mode-btn-label">Keine Tooltips</span>' +
          '</button>' +
          '<button type="button" class="dp-tt-mode-btn' + (_v228TipMode()==='pro'?' active':'') + '" data-tt-mode="pro" onclick="DpTip.setMode(\'pro\'); _v228RefreshTipButtons();">' +
            'Profi' +
            '<span class="dp-tt-mode-btn-label">Nur wichtige</span>' +
          '</button>' +
          '<button type="button" class="dp-tt-mode-btn' + (_v228TipMode()==='beginner'?' active':'') + '" data-tt-mode="beginner" onclick="DpTip.setMode(\'beginner\'); _v228RefreshTipButtons();">' +
            'Anfänger' +
            '<span class="dp-tt-mode-btn-label">Alle anzeigen</span>' +
          '</button>' +
        '</div>' +
        '<p class="hint" style="margin-top:8px;color:var(--muted)">Anfänger-Modus zeigt alle Tooltips (Default). Profi-Modus blendet Anfänger-Erklärungen aus, behält aber kritische Hinweise (§ 7b, 15%-Regel etc.). Aus = komplett aus.</p>' +
        /* === V228 tooltip-mode-toggle END === */
        /* v2189: wo der Pilot wartet — die Knöpfe baut pilot-tower.js selbst,
           damit die Liste der Orte an EINER Stelle steht. */
        ((window.DealPilotPilot && typeof window.DealPilotPilot.einstellungenHtml === 'function') ? window.DealPilotPilot.einstellungenHtml() : '') +
        /* v3032 · „Marktbericht-Design“ entfernt (Marcel 29.10.2026). Der Schalter wirkte seit v895e
           nicht mehr: marktbericht-view.js mbTheme() gibt immer 'light' zurueck. */
        /* v2900: PDF-Export - Vorauswahl der Fassung und Pilot-Analyse; den
           Abschnitt baut pdf-wahl.js selbst (eine Liste der Fassungen). */
        /* v3235 · Marcel 09.11.2026: „PDF-Export-Einstellungen können auch raus.“ Der Abschnitt
           wird nicht mehr eingebaut (einstellungenHtml bleibt in pdf-wahl.js). Damit niemand in
           einem nicht mehr aenderbaren Zustand haengt, setzt pdf-wahl.js „ohne Rueckfrage“ fest
           auf aus und das Dokument-Design fest auf „Einheitlich“ (neu). */
        /* v3218 · W-12b: Erinnerung vor Mieterhöhung (Mail, Standard aus) - Abschnitt aus erinnerung-mieterhoehung.js */
        ((window.DealPilotErinnerung && typeof window.DealPilotErinnerung.einstellungenHtml === 'function') ? window.DealPilotErinnerung.einstellungenHtml() : '') +
        /* v1719: der zweite Knopf DARSTELLUNG OEFFNEN stand hier. Er ist
           nach oben zur Layout-Wahl gewandert (siehe dort). Zwei Wege zum
           selben Panel in einer Ansicht sind keine Bequemlichkeit, sondern
           eine Frage, die sich der Nutzer stellen muss: ob es derselbe
           ist. (Dieselbe Begruendung stand schon in v1706.) */
      '</div>' +
      '</div>' +    // pane-wrap Ende
      '<div class="settings-footer save-row">' +
        '<div class="save-info">' +
          /* v3063 · Marcel 02.11.2026: „es soll automatisch gespeichert werden". Bis hier stand
             „Auto-Save aktiv" UND ein Speichern-Knopf - und Textfelder landeten nur im Entwurf. */
          '<span id="settings-dirty-hint" class="settings-dirty-hint" style="display:none">● ungespeicherte Änderungen</span>' +
          '<span class="save-info-text" id="set-autosave-status">Änderungen werden automatisch gespeichert</span>' +
        '</div>' +
        '<div class="btns">' +
          '<button class="btn btn-gold" onclick="closeSettings()">Schließen</button>' +
        '</div>' +
      '</div>' +
      '</div>' +    // set-modal-content Ende
    '</div>';
  document.body.appendChild(modal);
  /* v6220 · Reiter KI-Anbieter nur mit Freigabe (Vorschau ki_eigener_schluessel) */
  try { if (window.DpKiSchluessel && window.DpVorschau) window.DpVorschau.frei('ki_eigener_schluessel').then(function (f) { if (f) window.DpKiSchluessel.knopfZeigen(modal.querySelector('.st-tab[data-tab="ki_anbieter"]')); }); } catch (e) {}
  /* v795-2fa-direct: 2FA-Status sofort rendern (nicht erst nach Tab-Wechsel). */
  setTimeout(function(){ try { if (typeof _renderTwoFactor === 'function') _renderTwoFactor(); } catch(e){} }, 60);

  // V108: Backdrop-Klick + ESC-Taste schließen das Settings-Modal
  //       Marcel-Wunsch: schließbar ohne extra "Abbrechen" zu drücken
  /* v825-no-outclick: Backdrop-Klick-Handler entfernt. Settings schliesst NUR ueber das X
     (oder ESC). Klick neben das Modal tut bewusst nichts. */
  // ESC-Handler — wird beim Schließen wieder entfernt (in closeSettings)
  window._setEscHandler = function(e) {
    if (e.key === 'Escape' || e.keyCode === 27) {
      closeSettings();
    }
  };
  document.addEventListener('keydown', window._setEscHandler);

  // V26: oninput an alle Form-Inputs binden, damit Draft live updated wird
  modal.querySelectorAll('input, select, textarea').forEach(function(el) {
    if (el.type === 'file') return;        // Files separat behandelt
    el.addEventListener('input', _setOnInput);
    el.addEventListener('change', _setOnInput);
  });
  /* v3063 · Auto-Save: ein Lauscher am Modal (auch für Felder, die erst beim Reiterwechsel
     gebaut werden). Datei- und Passwortfelder nicht; Bereiche mit data-kein-autosave auch nicht. */
  modal.addEventListener('change', function (ev) {
    var t = ev.target;
    if (!t || t.type === 'file' || t.type === 'password') return;
    if (t.closest && t.closest('[data-kein-autosave]')) return;
    _setAutoSpeichern();
  }, true);

  // V26: Tab-Initialwahl
  if (initialTab) {
    var btn = modal.querySelector('.st-tab[data-tab="' + initialTab + '"]');
    if (btn) _swSet(btn);
  }

  setTimeout(_updateSetDsSum, 100);
  _setUpdateDirtyHint();

  // V63.57/V63.74: SVG-Icons in Settings-Tabs + Header rendern
  if (window.Icons) {
    document.querySelectorAll('.st-tab-ico[data-icon], .set-head-icon[data-icon]').forEach(function(el) {
      if (el.querySelector('svg')) return;
      var key = el.getAttribute('data-icon');
      var size = el.classList.contains('set-head-icon') ? 22 : 14;
      if (Icons[key]) el.innerHTML = Icons[key]({ size: size });
    });
  }

  // V63.26: Plan-Anzeige asynchron aktualisieren — Sub.getCurrent() ist async,
  // beim ersten Render zeigt _getCurrentPlanLabel() ggf. nur den localStorage-Override
  // bzw. 'Free'. Sobald die echte Subscription geladen ist, Label refreshen.
  setTimeout(function() {
    if (typeof Sub !== 'undefined' && typeof Sub.getCurrent === 'function') {
      Sub.getCurrent().then(function(sub) {
        var labelEl = document.getElementById('account-plan-name');
        if (labelEl && sub) {
          // V63.27/28: Sub.getCurrent() returns Objekt {plan_id, plan_name, ...}
          var planKey = (sub.plan_id || '').toLowerCase();
          var map = { free: 'Free', starter: 'Starter', investor: 'Investor', pro: 'Pro' };
          // Bevorzugt: Mapping aus map[planKey] (saubere deutsche Labels), nicht plan_name
          labelEl.textContent = map[planKey] || (planKey ? (planKey.charAt(0).toUpperCase() + planKey.slice(1)) : 'Free');
        }
      }).catch(function(){});
    } else {
      // Fallback: noch mal lokal lesen falls beim ersten Render zu früh
      var labelEl2 = document.getElementById('account-plan-name');
      if (labelEl2) labelEl2.textContent = _getCurrentPlanLabel();
    }
  }, 150);
}

function _esc(v) { return (v || '').toString().replace(/"/g, '&quot;'); }

// V63.21: Account-Helpers — User-Email aus Session
function _getCurrentUserEmail() {
  try {
    var session = JSON.parse(localStorage.getItem('ji_session') || '{}');
    if (session && session.email) return session.email;
  } catch(e) {}
  return '—';
}

function _getCurrentPlanLabel() {
  try {
    if (typeof DealPilotConfig !== 'undefined' && DealPilotConfig.pricing) {
      var key = DealPilotConfig.pricing.currentKey() || 'free';
      var plan = DealPilotConfig.pricing.get ? DealPilotConfig.pricing.get(key) : null;
      if (plan && plan.label) return plan.label;
      // Fallback Mapping
      var map = { free: 'Free', starter: 'Starter', investor: 'Investor', pro: 'Pro' };
      return map[key] || key;
    }
  } catch(e) {}
  return 'Free';
}

// V63.82: Meta-Info-Zeile unter dem Plan-Namen (Objekte, KI-Credits)
function _getCurrentPlanMeta() {
  try {
    if (typeof Plan === 'undefined') return '';
    var objLimit = Plan.limit('objects');
    var aiLimit  = Plan.limit('ai_credits');
    var parts = [];
    if (objLimit > 0)        parts.push(objLimit + ' Objekt' + (objLimit === 1 ? '' : 'e'));
    else if (objLimit < 0)   parts.push('unbegrenzte Objekte');
    if (aiLimit > 0)         parts.push(aiLimit + ' Bewertungen / Monat');
    else if (aiLimit === 1)  parts.push('1 Pilot-Analyse');
    return _esc(parts.join(' · '));
  } catch(e) { return ''; }
}

// V63.21: Passwort ändern (API-Mode)
async function _changePassword() {
  var msgEl = document.getElementById('account-pw-msg');
  function _msg(text, isError) {
    if (msgEl) {
      msgEl.textContent = text;
      msgEl.className = 'account-pw-msg' + (isError ? ' err' : ' ok');
    }
  }
  var oldPwd = document.getElementById('set_pwd_old').value;
  var newPwd = document.getElementById('set_pwd_new').value;
  var newPwd2 = document.getElementById('set_pwd_new2').value;
  if (!oldPwd) { _msg('Aktuelles Passwort fehlt', true); return; }
  if (!newPwd) { _msg('Neues Passwort fehlt', true); return; }
  if (newPwd.length < 10) { _msg('Neues Passwort muss mindestens 10 Zeichen haben', true); return; }
  if (newPwd !== newPwd2) { _msg('Neues Passwort und Bestätigung stimmen nicht überein', true); return; }
  try {
    // V63.22 Fix: Backend-Schema erwartet camelCase oldPassword / newPassword (NICHT snake_case)
    await Auth.apiCall('/auth/change-password', {
      method: 'POST',
      body: { oldPassword: oldPwd, newPassword: newPwd }
    });
    _msg('✓ Passwort geändert', false);
    document.getElementById('set_pwd_old').value = '';
    document.getElementById('set_pwd_new').value = '';
    document.getElementById('set_pwd_new2').value = '';
  } catch(e) {
    var em = e.message || 'Unbekannt';
    // Bei "Validation failed" oder "Invalid input" → spezifischere Hinweise
    if (/validation|invalid input/i.test(em)) {
      _msg('Ungültige Eingabe — Passwort prüfen (mind. 10 Zeichen, max 128)', true);
    } else if (/incorrect|wrong|invalid/i.test(em)) {
      _msg('Aktuelles Passwort ist falsch', true);
    } else {
      _msg('Fehler: ' + em, true);
    }
  }
}

// v796-email-change-btn: E-Mail-Adresse aendern (Verify-Mail an neue Adresse)
async function _changeEmail() {
  var msgEl = document.getElementById('set-email-msg');
  function _msg(text, isError) {
    if (msgEl) { msgEl.textContent = text; msgEl.className = 'account-pw-msg' + (isError ? ' err' : ' ok'); }
  }
  var current = (typeof _getCurrentUserEmail === 'function') ? _getCurrentUserEmail() : '';
  var neu = window.prompt('Neue E-Mail-Adresse eingeben:\n\nDu erhältst eine Bestätigungs-Mail an die neue Adresse. Erst nach Klick auf den Link wird die Adresse aktiv.', current && current !== '\u2014' ? current : '');
  if (neu == null) return;
  neu = (neu || '').trim();
  if (!neu || !/^[^@]+@[^@]+\.[^@]+$/.test(neu)) { _msg('Bitte eine gültige E-Mail-Adresse eingeben.', true); return; }
  if (neu.toLowerCase() === (current || '').toLowerCase()) { _msg('Das ist bereits deine aktuelle Adresse.', true); return; }
  try {
    await Auth.apiCall('/auth/change-email', { method: 'POST', body: { newEmail: neu } });
    _msg('✓ Bestätigungs-Mail an ' + neu + ' gesendet. Bitte Postfach prüfen und den Link klicken.', false);
  } catch (e) {
    var em = e.message || 'Unbekannt';
    if (/bereits|exists|verwendet/i.test(em)) _msg('Diese E-Mail-Adresse wird bereits verwendet.', true);
    else if (/ungültig|invalid/i.test(em)) _msg('Ungültige E-Mail-Adresse.', true);
    else _msg('Fehler: ' + em, true);
  }
}
window._changeEmail = _changeEmail;

window._changePassword = _changePassword;

async function _resetPasswordEmail() {
  var email = _getCurrentUserEmail();
  if (!email || email === '—') return;
  if (!confirm('Soll ein Passwort-Reset-Link an ' + email + ' gesendet werden?')) return;
  try {
    await Auth.apiCall('/auth/request-password-reset', {
      method: 'POST',
      body: { email: email }
    });
    alert('Reset-Link wurde an ' + email + ' gesendet (falls die Adresse registriert ist).');
  } catch(e) {
    alert('Fehler: ' + (e.message || 'Unbekannt'));
  }
}
window._resetPasswordEmail = _resetPasswordEmail;

function _doLogout() {
  if (!confirm('Wirklich abmelden?')) return;
  try {
    if (typeof Auth !== 'undefined' && Auth.logout) Auth.logout();
    localStorage.removeItem('ji_token');
    localStorage.removeItem('ji_session');
    location.reload();
  } catch(e) {
    location.reload();
  }
}
window._doLogout = _doLogout;

function _swSet(btn) {
  // V192: Pro-Hinweis im Kontakt-Tab anzeigen wenn Plan != Pro
  try {
    var tab = btn && btn.getAttribute ? btn.getAttribute('data-tab') : null;
    if (tab === 'contact') setTimeout(_v192ShowProHintIfNeeded, 30);
  } catch(e){}
  // V26: Vor Tab-Wechsel aktuellen Form-Stand in Draft übernehmen
  _setCollectFormIntoDraft();
  var pane = btn.dataset.tab;
  document.querySelectorAll('.st-tab').forEach(function(t) { t.classList.toggle('active', t === btn); });
  /* v818-swset-hero: durchlaufendes Gold-Band oben auf den aktiven Tab setzen. */
  try {
    var _tab = btn && btn.getAttribute('data-tab');
    var _SOH = {
      account:['Account & Sicherheit','Login-Daten, Passwort, Zwei-Faktor und externe Zug\u00e4nge.'],
      contact:['Kontakt & Logo','Kontaktdaten und Logo f\u00fcr den Bankexport.'],
      api:['KI','Analyse-Tonalit\u00e4t, Fokus und Instruktionen f\u00fcr alle Pilot-Analysen.'],
      dealscore:['Deal Score','Gewichtung der Score-Kategorien und Schwellenwerte.'],
      standardwerte:['Standardwerte','Vorgaben, die in jede Kalkulation einfliessen.'],
      darstellung:['Darstellung','Was angezeigt wird und wie es aussieht.'],

      datenraum:['Datenraum','Geteilte Objekte und Portfolio-P\u00e4sse.'],
      dokumente:['Dokumente','Ordner, Unterordner und Unterlagen aller Objekte. Die KI schlägt die Ablage vor.'],
      ki_anbieter:['KI-Anbieter','Dein eigener Schlüssel bei einem KI-Anbieter.'],
      mandanten:['Mandanten','Gesellschaften, Halter und Steuerregime verwalten.'],
      plan:['Plan','Dein aktueller Tarif und dein Bewertungs-Kontingent.'],
      info:['Info','Version, Changelog und Systemstatus.'],
      rechtliches:['Rechtliches','Impressum, Datenschutz und AGB.'],
      help:['Hilfe','Interaktive Tour, FAQ und Support.']
    };
    var _e = _SOH[_tab];
    if (_e) {
      /* v819-swset-band: Titel im echten dp-modal-topband setzen. */
      var _t = document.getElementById('set-band-title'), _sub = document.getElementById('set-band-sub');
      if (_t) _t.textContent = _e[0];
      if (_sub) _sub.textContent = _e[1];
    }
  } catch (e) {}
  /* v4910 · Dokumente: Verwaltung beim Öffnen frisch laden */
  /* v6220 · KI-Anbieter: Stand beim Öffnen frisch laden (Vorschau ki_eigener_schluessel) */
  if (pane === 'ki_anbieter') { try { var _kh = document.getElementById('st-ki-anbieter-host'); if (_kh && window.DpKiSchluessel && window.DpVorschau) window.DpVorschau.frei('ki_eigener_schluessel').then(function (f) { if (f) window.DpKiSchluessel.einbauen(_kh); }); } catch (e) {} }
  /* v6340 · Explorer mit Ordnern und KI-Zuordnung (dokumente-explorer.js), sonst die bisherige Liste */
  if (pane === 'dokumente') { try { var _dh = document.getElementById('st-dokumente-host'); if (_dh && window.DpDokExplorer) window.DpDokExplorer.einbauen(_dh); else if (_dh && window.DpAblage && window.DpAblage.verwaltung) window.DpAblage.verwaltung(_dh); } catch (e) {} }
  document.querySelectorAll('.st-pane').forEach(function(p) {
    var show = p.dataset.pane === pane;
    p.classList.toggle('active', show);
    p.style.display = show ? '' : 'none';
  });
  // V63.2: Modal breiter machen wenn Plan-Tab aktiv ist
  var modal = document.querySelector('.settings-modal');
  if (modal) {
    if (pane === 'plan') modal.classList.add('is-plan-tab');
    else modal.classList.remove('is-plan-tab');
  }
  // V63.21: Bei Wechsel auf DealScore-Tab das DS2-Inline-Form rendern
  if (pane === 'dealscore' && typeof _ds2FillSettingsForm === 'function') {
    setTimeout(_ds2FillSettingsForm, 30);
  }
  /* V63.86: Credits-Box rendern.
     v1182: 'plan' kam dazu. #set-ai-credits-host wird seit v611-kerosin im
     PLAN-Reiter gebaut (settings.js:1766/1783) — der Fueller hier hing aber
     weiter allein am alten KI-Reiter. Der Kasten entstand also, und niemand
     befuellte ihn: im Plan-Reiter stand dauerhaft "Lädt…".
     Gemessen 31.08. auf Staging, mit einem Partner-Konto.
     Beide Reiter bleiben zulaessig — welcher den Kasten baut, hat sich schon
     einmal geaendert, und ein Fueller, der nur einen Ort kennt, faellt beim
     naechsten Umzug wieder still aus. */
  if ((pane === 'api' || pane === 'plan') && window.AiCredits) {
    /* Erst der Reiter, dann wir. Beim Plan-Reiter wird das Markup mit
       #set-ai-credits-host NACH diesem Punkt eingesetzt — ohne die Verzoegerung
       greift der Lookup ins Leere und das frische "Lädt…" bleibt stehen.
       Der DealScore-Reiter zwei Zweige weiter oben macht es aus demselben
       Grund genauso. Gemessen: refresh() liefert sauber, renderSettingsBox()
       fuellt sofort — es fehlte nur der richtige Moment. */
    setTimeout(function () {
      var creditsHost = document.getElementById('set-ai-credits-host');
      if (!creditsHost) return;
      window.AiCredits.refresh(true).then(function () {
        /* Host neu holen: der Reiter kann zwischenzeitlich neu gezeichnet
           haben, dann zeigt die alte Referenz auf ein abgehaengtes Element. */
        var host = document.getElementById('set-ai-credits-host') || creditsHost;
        window.AiCredits.renderSettingsBox(host);
      })['catch'](function (e) {
        /* Ohne catch endet jeder Fehlschlag wieder unsichtbar in "Lädt…" —
           genau die Sackgasse, die v1182b beseitigt hat. */
        console.warn('[v1182c] Kerosin-Kasten: refresh fehlgeschlagen', e);
        var host = document.getElementById('set-ai-credits-host');
        if (host) host.innerHTML = '<div class="hint">Kontingent gerade nicht abrufbar.</div>';
      });
    }, 40);
  }
  // V63.76: Bei Wechsel auf Investmentprofil-Tab das Pane lazy rendern
  // V63.78: vereinter Tab "Profil & Anzeige" — beide Panes initialisieren
  // V63.80: Sicherheit-Pane — 2FA-Status laden + UI rendern
  if (pane === 'security') {
    if (typeof _renderTwoFactor === 'function') _renderTwoFactor();
  }
  /* v655, seit v1355 im Account-Pane: die Anbieter-Keys lazy rendern.
     Der Host steht nicht mehr in einem eigenen Reiter, also haengt der
     Aufruf jetzt an „account". */
  if (pane === 'account' && window.DealPilotProviderKeys) {

    var apHost = document.getElementById('anbieter-host');
    if (apHost) { apHost.innerHTML = window.DealPilotProviderKeys.renderPane(); window.DealPilotProviderKeys.afterRender(); }
  }


  // mand v803: Mandanten-Pane lazy rendern
  if (pane === 'mandanten') {
    if (window.DealPilotMandanten) {
      var mandHost = document.getElementById('mand-settings-host');
      if (mandHost) mandHost.innerHTML = window.DealPilotMandanten.renderSettingsTab();
    }
    /* v841-zve-inline-call: echte Steuerzeitraeume-Verwaltung INLINE in den Privat-Mandanten. */
    try {
      if (window.DealPilotTaxPeriods && typeof window.DealPilotTaxPeriods.renderInline === 'function') {
        var _tph = document.getElementById('mand-tax-periods-host');
        if (_tph) window.DealPilotTaxPeriods.renderInline(_tph);
      }
    } catch (e) { console.warn('[v841-zve-inline] renderInline:', e.message); }
  }

  // v2020: Eigenes Wissen - eigener Pane-Zweig, wie der Datenraum darunter.
  if (pane === 'api') {
  /* v2020 - das eigene Wissen vom Server holen und den Knopf verdrahten.
     Gespeichert wird auf Knopfdruck, nicht beim Tippen: ein Block, der
     sich bei jedem Zeichen in den Prompt aller drei Piloten schiebt,
     waere unheimlich. */
  (function () {
    var w = document.getElementById('set_eigenes_wissen');
    var knopf = document.getElementById('set_wissen_save');
    var stat = document.getElementById('set_wissen_status');
    if (!w || !knopf) return;
    function sagen(t, farbe) { if (stat) { stat.textContent = t; stat.style.color = farbe || ''; } }
    Auth.apiCall('/user-settings/eigenes_wissen').then(function (r) {
      var v = r && r.wert;
      if (v && typeof v.text === 'string') {
        w.value = v.text;
        if (r.updated_at) sagen('zuletzt gespeichert am ' + new Date(r.updated_at).toLocaleDateString('de-DE'));
      }
    }).catch(function () { sagen('konnte nicht geladen werden', 'var(--red,#B8625C)'); });
    knopf.addEventListener('click', function () {
      knopf.disabled = true; sagen('speichere \u2026');
      Auth.apiCall('/user-settings/eigenes_wissen', { method: 'PUT',
        body: { wert: { text: String(w.value || '').slice(0, 20000) } } })
        .then(function () {
          sagen('\u2713 gespeichert \u2014 die Piloten lesen es ab sofort', '#3FA56C');
        })
        .catch(function (e) {
          var m = (e && e.status === 413) ? 'zu lang' : 'nicht gespeichert';
          sagen('\u2717 ' + m, 'var(--red,#B8625C)');
        })
        .then(function () { knopf.disabled = false; });
    });
  })();
  }

  // V140: Datenraum-Pane lazy rendern
  if (pane === 'datenraum') {
    if (window.DealPilotDatenraum) {
      var drHost = document.getElementById('dr-settings-host');
      if (drHost) drHost.innerHTML = window.DealPilotDatenraum.renderSettingsTab();
    }
  }

  /* V63.78, seit v1355 zwei Reiter: die Initialisierung bedient beide.
     Sie ist durchgehend defensiv (jeder Griff prueft erst, ob es sein
     Ziel gibt), deshalb schadet der Doppelaufruf nichts - und eine
     aufgeteilte Initialisierung waere die naechste Doppelliste. */
  if (pane === 'standardwerte' || pane === 'darstellung') {

    if (window.DealPilotInvestmentProfile) {
      var host = document.getElementById('ip-pane-host');
      if (host) host.innerHTML = window.DealPilotInvestmentProfile.renderPaneHtml();
      try { if (window.DealPilotInvestmentProfile && DealPilotInvestmentProfile.wireMarketRate) DealPilotInvestmentProfile.wireMarketRate(); } catch(e){}
      /* v1957: dieselbe Stelle, dieselbe Vorsicht - jeder Griff prueft
         erst, ob es sein Ziel gibt. */
      try { if (DealPilotInvestmentProfile.wireLageProfil) DealPilotInvestmentProfile.wireLageProfil(); } catch (e) {}
      try { if (window.DealPilotBwkProfil && !window._bwkpVerdrahtet) { window._bwkpVerdrahtet = true; DealPilotBwkProfil.verdrahten(document); } } catch (e) {}   /* v2184 */
      /* v2206 · N63.5: Karten-Übersicht über das fertig verdrahtete Formular legen */
      try { if (window.DpStandardKarten) DpStandardKarten.aufbauen(host); } catch (e) {}
      try { if (window.DpMieteRegel) DpMieteRegel.einhaengen(host); } catch (e) {}   /* v3845 · Neuvermietung ohne Mietpreisbremse */
    }
    var sel = document.getElementById('set_startup_view');
    if (sel) {
      try {
        var current = localStorage.getItem('dp_startup_view') || 'dashboard';
        sel.value = current;
      } catch (e) {}
    }
    /* v1167: Profil-Schalter markieren. Bisher hing markieren() nur am
       Klick auf ein Profil — wer das Pane oeffnete, sah zwei ungedrueckte
       Knoepfe, obwohl einer galt. Die Funktion steht weiter unten in
       derselben Datei und ist beim Oeffnen laengst definiert. */
    try { if (typeof window._dpProfilMarkieren === 'function') window._dpProfilMarkieren(); } catch (e) {}
    /* v4260 · Vorschau-Eintraege (data-vorschau) im frisch gebauten Fenster sichtbar machen */
    try { if (window.DpVorschau && window.DpVorschau.markieren) window.DpVorschau.markieren(); } catch (e) {}
    /* v452: Theme-Switch aktiv markieren */
    try {
      var _dpTh = localStorage.getItem('dp_theme') || 'light';
      var _dpSw = document.getElementById('dp-theme-switch');
      if (_dpSw) _dpSw.querySelectorAll('button').forEach(function(b){
        b.classList.toggle('active', b.getAttribute('data-th') === _dpTh);
      });
    } catch (e2) {}
    // V257-08 → V259-11: zvE-Editor durch Hinweis ersetzt
    try {
      if (window.DealPilotZvE) {
        // Override renderHistoryEditor mit Hinweis-Stub
        window.DealPilotZvE.renderHistoryEditor = function() {
          return '<div style="margin-top:22px;padding:14px 16px;background:rgba(201,168,76,0.06);border:1px solid rgba(201,168,76,0.22);border-radius:10px">' +
            '<div style="font-weight:600;color:var(--ch,#2A2727);margin-bottom:4px;font-size:15px">Zu versteuerndes Einkommen (zvE)</div>' +
            '<div style="color:var(--muted,#7A7370);margin-bottom:8px">Die zvE-Verwaltung ist jetzt verlaufsbasiert mit Steuerzeitraeumen. Du findest sie im Steuer-Tab.</div>' +
            '<button type="button" onclick="if(window.DealPilotTaxPeriods)DealPilotTaxPeriods.openModal()" style="padding:10px 16px;background:#fff;color:var(--ch,#2A2727);border:1.5px solid rgba(201,168,76,0.30);border-radius:8px;font-weight:500;cursor:pointer">Steuerzeitraeume verwalten →</button>' +
            '</div>';
        };
      }
      /* v839-zve-move: zvE-Hinweis nicht mehr in Profil&Anzeige - jetzt in Mandanten (siehe unten) */
    } catch (e) {
      console.warn('[V257-08] zvE-Editor-Inject fehlgeschlagen:', e.message);
    }
    // V257-06: Hintergrund-Toggle einfuegen
    try {
      if (false && window.DealPilotBgMode) { /* v606-bg-off: Hintergrund entfernt */
        var ipHost = document.getElementById('ip-pane-host');
        var bgHost = document.getElementById('dp-bg-toggle-host');
        if (!bgHost && ipHost && ipHost.parentNode) {
          bgHost = document.createElement('div');
          bgHost.id = 'dp-bg-toggle-host';
          ipHost.parentNode.insertBefore(bgHost, ipHost.nextSibling);
        }
        if (bgHost) bgHost.innerHTML = window.DealPilotBgMode.renderToggle();
      }
    } catch (e) {
      console.warn('[V257-06] BgMode-Toggle-Inject fehlgeschlagen:', e.message);
    }
  }
  _setUpdateDirtyHint();
}

/**
 * V26: Wird von Form-Inputs bei jedem Keystroke aufgerufen, um Draft live zu aktualisieren.
 */
function _setOnInput() {
  _setCollectFormIntoDraft();
}

function closeSettings() {
  /* v3063 · Schließen speichert (auch einen offenen Mandanten) statt zu fragen. */
  clearTimeout(_setAutoTimer);
  if (document.getElementById('settings-modal')) {
    try { _saveSettings({ leise: true, mitMandanten: true }); } catch (e) { console.warn('[settings close-save]', e); }
  }
  var m = document.getElementById('settings-modal');
  if (m) m.remove();
  window._SetDraft.current = null;
  window._SetDraft.dirty = false;
  // V108: ESC-Handler entfernen damit nicht alle Schließen-Tasten kumulieren
  if (window._setEscHandler) {
    document.removeEventListener('keydown', window._setEscHandler);
    window._setEscHandler = null;
  }
  /* v842-editing-reset: Mandanten-Bearbeitungsmodus zuruecksetzen, damit beim naechsten
     Oeffnen die Uebersicht erscheint (nicht das Formular). */
  try {
    if (window.DealPilotMandanten && typeof window.DealPilotMandanten.uiCancel === 'function') {
      window.DealPilotMandanten.uiCancel();
    }
  } catch (e) {}
}

function _uploadLogo(input) {
  // V63.5: Hartes Feature-Gate als Server-side-Backup
  if (window.DealPilotConfig && DealPilotConfig.pricing && DealPilotConfig.pricing.hasFeature &&
      !DealPilotConfig.pricing.hasFeature('custom_logo')) {
    if (typeof toast === 'function') toast('🔒 Eigenes Logo nur in Investor/Pro-Plan');
    if (input) input.value = '';
    return;
  }
  var f = input.files[0];
  if (!f) return;
  if (f.size > 1024 * 1024) {
    alert('Bild zu groß (max. 1 MB)');
    return;
  }
  // V26: Form-Werte in Draft sichern bevor wir Logo speichern
  _setCollectFormIntoDraft();
  var reader = new FileReader();
  reader.onload = function(e) {
    var s = Settings.get();
    s.pdf_logo_b64 = e.target.result;
    Settings.save(s);
    // Draft auch updaten, damit beim Re-Render das neue Logo angezeigt wird
    if (window._SetDraft.current) window._SetDraft.current.pdf_logo_b64 = e.target.result;
    showSettings('contact');
  };
  reader.readAsDataURL(f);
}

function _removeLogo() {
  _setCollectFormIntoDraft();
  var s = Settings.get();
  s.pdf_logo_b64 = '';
  Settings.save(s);
  if (window._SetDraft.current) window._SetDraft.current.pdf_logo_b64 = '';
  showSettings('contact');
}

async function _testApi() {
  var key = document.getElementById('set_openai_api_key').value.trim();
  var status = document.getElementById('api-test-status');
  if (!key) {
    status.innerHTML = '<span style="color:var(--red)">⚠ Bitte erst Key eingeben</span>';
    return;
  }
  status.innerHTML = '<span style="color:var(--muted)">⏳ Teste Verbindung...</span>';
  try {
    var resp = await fetch('https://api.openai.com/v1/models', {
      headers: { 'Authorization': 'Bearer ' + key }
    });
    if (resp.ok) {
      status.innerHTML = '<span style="color:var(--green)">✓ Verbindung erfolgreich</span>';
    } else {
      status.innerHTML = '<span style="color:var(--red)">✗ Fehler: ' + resp.status + ' ' + resp.statusText + '</span>';
    }
  } catch (e) {
    status.innerHTML = '<span style="color:var(--red)">✗ ' + e.message + '</span>';
  }
}

function _updateSetDsLabel(input) {
  var lbl = document.getElementById(input.id + '-val');
  if (lbl) lbl.textContent = input.value + '%';
  _updateSetDsSum();
  // V26: DS-Slider zählt auch als ungespeicherte Änderung
  if (window._SetDraft) { window._SetDraft.dirty = true; _setUpdateDirtyHint(); }
}

function _updateSetDsSum() {
  var sum = 0;
  ['cashflow','rendite','ltv','risiko','potenzial'].forEach(function(k) {
    var inp = document.getElementById('set-ds-' + k);
    if (inp) sum += parseInt(inp.value) || 0;
  });
  var sumEl = document.getElementById('set-ds-sum');
  if (sumEl) {
    sumEl.textContent = sum + '%';
    sumEl.style.color = Math.abs(sum - 100) < 0.5 ? 'var(--green)' : 'var(--red)';
  }
}

function _resetDsWeights() {
  if (typeof DealScore === 'undefined') return;
  var d = DealScore.getDefaults();
  ['cashflow','rendite','ltv','risiko','potenzial'].forEach(function(k) {
    var inp = document.getElementById('set-ds-' + k);
    if (inp) {
      inp.value = d[k];
      _updateSetDsLabel(inp);
    }
  });
}

/* v3063 · AUTOMATISCH SPEICHERN. Gespeichert wird beim Verlassen eines Feldes (change), nicht bei
   jedem Tastendruck: ein geleertes Profilfeld fällt seit v3055 auf die Vorgabe zurück, und ein
   halb getipptes Feld soll das nicht auslösen. Still heißt: keine Meldung je Feld (toast wird für
   den Lauf stummgeschaltet), kein alert bei Gewichten ≠ 100 %, und KEIN Mandanten-Editor -
   dessen uiSave() springt in die Übersicht zurück und würde einen aus dem Formular werfen. Den
   Mandanten nimmt erst das Schließen mit (oder sein eigener Knopf „Übernehmen"). */
var _setAutoTimer = null;
function _setAutoStatus(txt, farbe) {
  var el = document.getElementById('set-autosave-status');
  if (el) { el.textContent = txt; el.style.color = farbe || ''; }
}
function _setAutoSpeichern() {
  clearTimeout(_setAutoTimer);
  _setAutoStatus('wird gespeichert …');
  _setAutoTimer = setTimeout(function () {
    try { _saveSettings({ leise: true }); } catch (e) { console.warn('[settings auto]', e); _setAutoStatus('nicht gespeichert — bitte erneut ändern', '#B8625C'); }
  }, 500);
}

function _saveSettings(opt) {
  opt = opt || {};
  var _leise = !!opt.leise;
  var _toastOrig = window.toast, _hinweis = '';
  if (_leise) window.toast = function () {};
  try {
  // V26: Sicherstellen, dass aktuelle Form-Werte im Draft sind, bevor wir speichern
  _setCollectFormIntoDraft();

  var s = Settings.get();
  var d = (window._SetDraft && window._SetDraft.current) || {};

  // Werte aus Draft übernehmen (covers alle Tabs, auch wenn aktueller Tab woanders ist)
  ['user_name','user_role','user_company','user_steuernummer','user_uid',
   'pdf_address','pdf_plz','pdf_city','pdf_phone','pdf_email','pdf_website',
   'openai_api_key','openai_model','pdf_logo_b64',
   // V51 KI
   'ai_temperature','ai_seed','ai_tone','ai_risk_bias','ai_length',
   // V63.21 KI Prompt-Qualität
   'ai_detail_level','ai_tonality','ai_custom_instructions',
   // V63.72 UI
   'show_workflow_bar'
  ].forEach(function(k) {
    if (d[k] != null) s[k] = d[k];
  });
  // V63.21: ai_focus_areas ist Array, nicht aus Form-Field sondern aus Draft direkt
  if (Array.isArray(d.ai_focus_areas)) s.ai_focus_areas = d.ai_focus_areas;

  Settings.save(s);

  // V63.96: Standard-Analyseparameter (set_ai_strat etc.) jetzt im KI-Tab.
  // V63.99 BUG-FIX: load() statt get() — get() braucht einen Key.
  (function() {
    var aiStratEl = document.getElementById('set_ai_strat');
    var aiVerkEl  = document.getElementById('set_ai_verk');
    var aiRiskEl  = document.getElementById('set_ai_risk');
    var aiMarktEl = document.getElementById('set_ai_markt');
    if (aiStratEl && window.DealPilotInvestmentProfile) {
      try {
        var ip = (DealPilotInvestmentProfile.load && DealPilotInvestmentProfile.load()) || {};
        ip.ai_strat = aiStratEl.value;
        if (aiVerkEl)  ip.ai_verk  = aiVerkEl.value;
        if (aiRiskEl)  ip.ai_risk  = aiRiskEl.value;
        if (aiMarktEl) ip.ai_markt = aiMarktEl.value;
        if (DealPilotInvestmentProfile.save) {
          DealPilotInvestmentProfile.save(ip);
        } else {
          try { localStorage.setItem('dp_investment_profile', JSON.stringify(ip)); } catch(e) {}
        }
      } catch (e) { console.warn('[settings] AI-Standardparameter persist:', e); }
    }
  })();

  // V63.72: Workflow-Bar-Sichtbarkeit sofort anwenden
  if (typeof applyWorkflowBarVisibility === 'function') {
    try { applyWorkflowBarVisibility(); } catch(e) { console.warn('[wf-bar]', e); }
  }

  // V63.21: Wenn DS2-Inline-Form sichtbar ist, auch DS2-Config speichern
  if (document.getElementById('ds2-settings-body-inline') && typeof ds2SaveConfig === 'function') {
    try { ds2SaveConfig(); } catch(e) { console.warn('[DS2 inline save]', e); }
  }

  /* v4800 · Speichern der Wahl „Bewertung als“ entfallen, immer zwei Scores. */

  // Save dealscore weights
  if (typeof DealScore !== 'undefined') {
    var w = {};
    ['cashflow','rendite','ltv','risiko','potenzial'].forEach(function(k) {
      var inp = document.getElementById('set-ds-' + k);
      if (inp) w[k] = parseInt(inp.value) || 0;
    });
    if (Object.keys(w).length === 5) {
      try { DealScore.setWeights(w); }
      catch (e) { if (_leise) _hinweis = 'Deal-Score-Gewichte: ' + e.message; else { alert(e.message); return; } }
    }
  }

  // V60: Completeness-Threshold persistieren
  var compInp = document.getElementById('set-ds-completeness');
  if (compInp) {
    var compVal = parseInt(compInp.value) / 100;
    s.completeness_threshold = compVal;
    Settings.save(s);
    if (window.DealPilotConfig) {
      window.DealPilotConfig.completenessThreshold = compVal;
    }
    // Sofort neu rendern
    if (typeof renderDealScore2 === 'function') {
      try { renderDealScore2(); } catch(e) {}
    }
    if (typeof updHeaderBadges === 'function') {
      try { updHeaderBadges(); } catch(e) {}
    }
  }

  // V63.90: Investmentprofil (inkl. KI-Analyse-Standard-Parameter) mit speichern.
  // Wenn der User auf dem Tab "Profil & Anzeige" war, sind die ip_*-Felder im DOM —
  // wir delegieren an die zuständige Save-Funktion. saveFromForm filtert leere Felder.
  if (window.DealPilotInvestmentProfile && typeof window.DealPilotInvestmentProfile.saveFromForm === 'function') {
    try {
      // Nur wenn die ip-Felder existieren (Pane wurde mindestens einmal geöffnet)
      if (document.getElementById('ip_tilgung_default') || document.getElementById('ip_ai_strat')) {
        window.DealPilotInvestmentProfile.saveFromForm();
      }
    } catch (e) { console.warn('[settings] InvestmentProfile-Save fehlgeschlagen:', e); }
  }

  // v818-global-save-mand: Mandanten-Editor (Steuerregime/Buchhaltung) mitspeichern, wenn offen.
  // v3063: nicht beim stillen Speichern je Feld (uiSave springt in die Übersicht), nur beim Schließen.
  // (Der zweite, gleichlautende Block v819 war eine Doppelung und ist entfernt.)
  if ((!_leise || opt.mitMandanten) && window.DealPilotMandanten && typeof window.DealPilotMandanten.uiSaveIfOpen === 'function') {
    try { window.DealPilotMandanten.uiSaveIfOpen(); } catch (e) { console.warn('[settings] Mandanten-Save fehlgeschlagen:', e); }
  }

  // Draft = aktueller Stand, also nicht mehr dirty
  window._SetDraft.current = Object.assign({}, s);
  window._SetDraft.dirty = false;
  _setUpdateDirtyHint();

  if (!_leise && typeof toast === 'function') toast('✓ Einstellungen gespeichert');
  if (typeof renderDealScore === 'function') renderDealScore();
  var _uhr = new Date().toTimeString().slice(0, 5);
  if (_hinweis) _setAutoStatus(_hinweis + ' — der Rest ist gespeichert (' + _uhr + ')', '#B8625C');
  else _setAutoStatus('✓ Alles gespeichert · ' + _uhr, '#3FA56C');
  } finally { if (_leise) window.toast = _toastOrig; }
}

window.Settings = Settings;
// V192: Pro-Hinweis-Banner im Kontakt-Tab anzeigen wenn nicht Pro-Plan
function _v192ShowProHintIfNeeded() {
  try {
    var pane = document.querySelector('.st-pane[data-pane="contact"]');
    if (!pane) return;
    
    // Bestehenden Hint entfernen
    var existing = pane.querySelector('.v192-pro-hint');
    if (existing) existing.parentNode.removeChild(existing);
    
    // Plan checken
    var isPro = false;
    try {
      /* v1081-planfamilie: war === 'pro' und sperrte den Partner aus */
      var _p = window.DealPilotConfig && window.DealPilotConfig.pricing;
      if (_p && typeof _p.isProOrAbove === 'function') {
        isPro = _p.isProOrAbove();
      } else if (_p && _p.currentKey) {
        var _k = _p.currentKey(); isPro = (_k === 'pro' || _k === 'partner');
      }
    } catch(e){}
    
    if (isPro) {
      // Pro-User: Routing-Section sichtbar machen
      var rs = document.getElementById('branding-routing-section');
      if (rs) rs.style.display = '';
      return; // keinen Hint
    }
    // Nicht-Pro: Routing-Section verstecken (default ist style="display:none")
    var rs2 = document.getElementById('branding-routing-section');
    if (rs2) rs2.style.display = 'none';
    
    // Hint einfügen ganz oben in der Pane
    /* v3018c · ab custom_logo (Investor) stehen Absender und Logo im PDF (config.js branding.fuerPdf) */
    var _pdfAbs = false;
    try { _pdfAbs = !!(window.DealPilotConfig && DealPilotConfig.pricing && DealPilotConfig.pricing.hasFeature('custom_logo')); } catch (e) {}
    var hint = document.createElement('div');
    hint.className = 'v192-pro-hint';
    hint.style.cssText = 'background:linear-gradient(135deg,rgba(201,168,76,0.12),rgba(201,168,76,0.05));border:1px solid rgba(201,168,76,0.40);border-radius:10px;padding:14px 18px;margin-bottom:16px;display:flex;align-items:center;gap:14px';
    hint.innerHTML = 
      '<div style="display:flex;align-items:center"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#C9A84C" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#i-star"/></svg></div>' + /* v838-sparkle-svg */
      '<div style="flex:1">' +
      '<div style="font-weight:600;color:#9a7f33;margin-bottom:2px;font-size:15px">' + (_pdfAbs ? 'Eigenes Branding außerhalb der PDFs ab Pro' : 'Eigenes Branding ab Investor (PDF) bzw. Pro') + '</div>' +
      '<div style="font-size:12px;color:rgba(42,39,39,0.7);line-height:1.4">' + (_pdfAbs
        ? 'Deine Firmen- und Kontaktdaten und dein Logo stehen in deinen <strong>PDF-Exports</strong>. Im <strong>Deal-Aktion-Banner</strong> und auf den <strong>Anfrage-Karten</strong> erscheinen sie ab dem Pro-Plan.'
        : 'Ab dem Investor-Plan stehen deine Firmen- und Kontaktdaten und dein Logo in deinen <strong>PDF-Exports</strong>, ab Pro auch im <strong>Deal-Aktion-Banner</strong> und auf den <strong>Anfrage-Karten</strong>. Bis dahin tragen deine PDFs keinen Absender.') + '</div>' +
      '</div>' +
      '<button type="button" onclick="closeSettings(); if(typeof openPricingModal===\'function\') openPricingModal();" style="background:#C9A84C;color:#2A2727;border:none;padding:8px 14px;border-radius:6px;font-weight:600;cursor:pointer;font-size:12px;white-space:nowrap">Pro ansehen</button>';
    pane.insertBefore(hint, pane.firstChild);
  } catch(e) { console.warn('[v192] pro-hint:', e); }
}
window._v192ShowProHintIfNeeded = _v192ShowProHintIfNeeded;

// V228.3 HOTFIX: Helper-Funktionen für Tooltip-Toggle in Profil-&-Anzeige
function _v228TipMode() {
  try {
    if (window.DpTip && typeof DpTip.getMode === 'function') return DpTip.getMode();
  } catch (e) {}
  return 'beginner';
}
function _v228RefreshTipButtons() {
  var mode = _v228TipMode();
  document.querySelectorAll('.dp-tt-mode-btn').forEach(function (btn) {
    var btnMode = btn.getAttribute('data-tt-mode') || '';
    if (btnMode === mode) btn.classList.add('active');
    else btn.classList.remove('active');
  });
}
window._v228TipMode = _v228TipMode;
window._v228RefreshTipButtons = _v228RefreshTipButtons;

window.showSettings = showSettings;
window.closeSettings = closeSettings;
/* v842-open-taxperiods: aus dem Steuer-Tab -> Einstellungen -> Mandanten -> privaten Mandanten
   bearbeiten (dort ist die INLINE-Steuerzeitraeume-Verwaltung, v841/v841b). */
window._v842OpenTaxPeriods = function() {
  try {
    if (typeof showSettings === "function") showSettings("mandanten");
    var tries = 0;
    var iv = setInterval(function() {
      tries++;
      var host = document.getElementById("mand-settings-host");
      if (host && window.DealPilotMandanten && typeof window.DealPilotMandanten.uiEdit === "function") {
        clearInterval(iv);
        try { window.DealPilotMandanten.uiEdit("privat"); } catch (e) { console.warn("[v842] uiEdit:", e.message); }
      } else if (tries > 40) {
        clearInterval(iv);
      }
    }, 50);
  } catch (e) { console.warn("[v842] OpenTaxPeriods:", e.message); }
};
window._swSet = _swSet;

// V63.76: KI-Anweisungs-Vorschlag in Textarea einfügen
function _aiSuggInsert(text) {
  var ta = document.getElementById('set_ai_custom_instructions');
  if (!ta) return;
  var current = (ta.value || '').trim();
  // Verhindern dass exakt derselbe Text mehrfach drin ist
  if (current.indexOf(text) >= 0) {
    if (typeof toast === 'function') toast('Vorlage ist bereits eingefügt');
    return;
  }
  ta.value = current ? current + '\n' + text : text;
  // Falls über Maxlength → trunc
  if (ta.maxLength && ta.value.length > ta.maxLength) {
    ta.value = ta.value.substring(0, ta.maxLength);
    if (typeof toast === 'function') toast('Auf 500 Zeichen gekürzt');
  }
  ta.dispatchEvent(new Event('input', { bubbles: true }));
  ta.focus();
}
window._aiSuggInsert = _aiSuggInsert;

// V63.78: Mehrere Vorlagen auf einmal aus den Checkboxen anwenden
function _aiSuggApplySelected() {
  var ta = document.getElementById('set_ai_custom_instructions');
  if (!ta) return;
  var checked = document.querySelectorAll('.ai-sugg-cb:checked');
  if (!checked.length) {
    if (typeof toast === 'function') toast('Bitte Vorlagen mit Häkchen markieren');
    return;
  }
  var current = (ta.value || '').trim();
  var added = 0;
  checked.forEach(function(cb) {
    var text = cb.getAttribute('data-text');
    if (!text) return;
    if (current.indexOf(text) >= 0) return;        // schon drin
    current = current ? current + '\n' + text : text;
    added++;
  });
  if (ta.maxLength && current.length > ta.maxLength) {
    current = current.substring(0, ta.maxLength);
    if (typeof toast === 'function') toast('Auf 500 Zeichen gekürzt');
  }
  ta.value = current;
  ta.dispatchEvent(new Event('input', { bubbles: true }));
  // Checkboxen abhaken (bleiben aber sichtbar)
  checked.forEach(function(cb) { cb.checked = false; });
  if (typeof toast === 'function') {
    toast(added ? '✓ ' + added + ' Vorlage' + (added===1?'':'n') + ' übernommen' : 'Bereits eingefügt');
  }
}
window._aiSuggApplySelected = _aiSuggApplySelected;

// V63.76: Account-Löschung — 2-stufige Bestätigung, dann Backend-Call
function _deleteAccount() {
  // Stufe 1: einfache Bestätigung
  var ok1 = confirm(
    'Möchtest du deinen Account WIRKLICH endgültig löschen?\n\n' +
    'Es werden gelöscht:\n' +
    '  • Alle deine Objekte\n' +
    '  • Alle Steuer-Records\n' +
    '  • Alle persönlichen Einstellungen\n' +
    '  • Dein Login\n\n' +
    'Eine Wiederherstellung ist nicht möglich.'
  );
  if (!ok1) return;

  // Stufe 2: Confirm-String tippen lassen
  var typed = prompt(
    'Zur finalen Bestätigung tippe bitte: LÖSCHEN\n\n' +
    '(Genau dieses Wort, in Großbuchstaben.)'
  );
  if (typed !== 'LÖSCHEN' && typed !== 'LOESCHEN') {
    if (typed !== null) alert('Falsches Bestätigungswort. Vorgang abgebrochen.');
    return;
  }

  // Token holen
  var token = null;
  try { token = localStorage.getItem('ji_token'); } catch (e) {}
  if (!token) {
    alert('Du bist nicht angemeldet.');
    return;
  }

  fetch('/api/v1/auth/me', {
    method: 'DELETE',
    headers: {
      'Authorization': 'Bearer ' + token,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ confirm: 'DELETE_MY_ACCOUNT' })
  })
    .then(function(r) {
      if (!r.ok) return r.json().then(function(j) { throw new Error(j.error || ('HTTP ' + r.status)); });
      return r.json();
    })
    .then(function() {
      alert('Dein Account wurde gelöscht. Du wirst abgemeldet.');
      // Local-Storage clearen + Hard-Reload zur Login-Seite
      try {
        localStorage.removeItem('ji_token');
        localStorage.removeItem('ji_session');
      } catch (e) {}
      window.location.href = '/';
    })
    .catch(function(e) {
      alert('Account-Löschung fehlgeschlagen: ' + (e.message || 'unbekannter Fehler'));
    });
}
window._deleteAccount = _deleteAccount;

// V63.77: Startup-View speichern (User-Preference)
function _setStartupView(value) {
  try {
    localStorage.setItem('dp_startup_view', value);
    if (typeof toast === 'function') toast('✓ Start-Ansicht gespeichert');
  } catch (e) {}
}
window._setStartupView = _setStartupView;
window._setOnInput = _setOnInput;
window._uploadLogo = _uploadLogo;
window._removeLogo = _removeLogo;
window._testApi = _testApi;
window._updateSetDsLabel = _updateSetDsLabel;

// V60: Completeness-Threshold Slider Live-Update
function _updateCompletenessLabel(input) {
  var val = parseInt(input.value);
  var lbl = document.getElementById('set-ds-completeness-val');
  if (lbl) lbl.textContent = val + '%';
}
window._updateCompletenessLabel = _updateCompletenessLabel;
window._resetDsWeights = _resetDsWeights;
window._saveSettings = _saveSettings;



// V234.1: Status-Header für Plan-Pane — zeigt aktuellen Plan + Aktions-Buttons
function _v234_1RenderPlanStatusHeader() {
  var planKey = 'free';
  var planName = 'Free';
  var planPrice = '0 € / Monat';
  var planMeta = '10 KI-Credits einmalig · 1 Objekt';
  var isPaid = false;

  try {
    if (typeof DealPilotConfig !== 'undefined' && DealPilotConfig.pricing) {
      planKey = DealPilotConfig.pricing.currentKey() || 'free';
      var plan = DealPilotConfig.pricing.plans && DealPilotConfig.pricing.plans[planKey];
      if (plan) {
        /* v1182: DIESER BLOCK HAT NIE ETWAS GEFUNDEN.
           Er las plan.name / plan.priceMonthly / plan.maxObjects — die Plaene
           in config.js fuehren aber label / price_monthly_eur / limits.objects.
           Kein einziger Plan hatte je einen dieser drei Schluessel, auch nicht
           der in reseller-portal.js:612 geklonte 'partner'. Folge: JEDER
           zahlende Kunde sah die Vorbelegung darueber, also
           "0 € / Monat · 10 KI-Credits einmalig · 1 Objekt".
           Der Planname sah nur richtig aus, weil er auf den grossgeschriebenen
           Schluessel zurueckfaellt — das hat den Rest gedeckt.
           Gemessen 31.08. auf Staging: Partner zeigte "0 € / Monat", waehrend
           Stripe 99,00 € abrechnete.
           Beide Schreibweisen werden gelesen, damit ein spaeterer Umbau der
           Konfiguration das hier nicht wieder still abschaltet. */
        planName = plan.label || plan.name ||
                   planKey.charAt(0).toUpperCase() + planKey.slice(1);
        isPaid = (planKey !== 'free');

        var lim = plan.limits || {};
        var preis   = (plan.price_monthly_eur != null) ? plan.price_monthly_eur
                                                       : plan.priceMonthly;
        var objekte = (lim.objects != null) ? lim.objects : plan.maxObjects;

        /* Erst auf Abwesenheit pruefen, dann rechnen — 0 ist ein gueltiger
           Preis und besteht Number.isFinite. */
        if (preis != null && preis > 0) {
          planPrice = String(preis).replace('.', ',') + ' € / Monat';
        }

        var metaParts = [];
        /* v1176: gezaehlt werden Bewertungen, nicht mehr Liter. Die Karte
           daneben im selben Reiter sagt bereits "5 Bewertungen / Monat" —
           zwei Waehrungen auf einem Schirm waren der Ausgangsbefund. */
        var kg = plan.kontingent;
        if (kg && (kg.mpi || kg.mpi_plus || kg.wev)) {
          metaParts.push((kg.mpi || 0) + ' Bewertungen / Monat');
        } else if (lim.ai_credits) {
          metaParts.push(lim.ai_credits + ' Bewertungen / Monat');
        }
        if (objekte === Infinity || objekte === -1) {
          metaParts.push('Unbegrenzte Objekte');
        } else if (objekte) {
          metaParts.push(objekte + ' Objekte');
        }
        /* v2955a · auch zahlende Kunden sehen ihr Co-Pilot-Tageslimit (config.js limits.copilot_tag) */
        if (lim.copilot_tag > 0) metaParts.push(lim.copilot_tag + ' Co-Pilot-Fragen am Tag');
        if (metaParts.length) planMeta = metaParts.join(' · ');
      }
    }
  } catch (e) {
    console.warn('[v234.1] Plan-Header-Render-Fehler:', e);
  }

  var iconMap = { free: 'i-spark', starter: 'i-rocket', investor: 'i-trend', pro: 'i-star' };
  var icoId = iconMap[planKey] || 'i-star';

  var html =
    '<div class="v234-status-header v234-status-' + (isPaid ? 'paid' : 'free') + '">' +
      '<div class="v234-status-row">' +
        '<div class="v234-status-icon">' +
          '<svg width="32" height="32"><use href="#' + icoId + '"/></svg>' +
        '</div>' +
        '<div class="v234-status-text">' +
          '<div class="v234-status-label">DEIN AKTUELLER PLAN</div>' +
          '<div class="v234-status-name">' + planName + '</div>' +
          '<div class="v234-status-meta">' + planPrice + (isPaid ? ' · ' + planMeta : '') + '</div>' +
        '</div>' +
      '</div>';

  /* v3642 · Plan ohne Stripe-Abo (manuell freigeschaltet): Hinweis statt Knoepfe, die nur scheitern */
  var _ohneStripe = isPaid && typeof Sub !== 'undefined' && Sub.ueberStripe && !Sub.ueberStripe();
  if (_ohneStripe) {
    html += '<div class="v234-status-actions"><div style="font:400 12.5px/1.5 Inter;color:#6B6356">Dein Plan ist ohne Zahlung freigeschaltet. Es gibt deshalb kein Abo, das du verwalten oder kündigen kannst.</div></div>';
  } else if (isPaid) {
    html +=
      '<div class="v234-status-actions">' +
        '<button class="v234-btn v234-btn-primary" onclick="if(typeof Sub!==\'undefined\'&&Sub.openPortal)Sub.openPortal();return false">' +
          '<span class="v234-btn-icon"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px" aria-hidden="true"><use href="#i-settings"/></svg></span> Abo verwalten' + /* v838-wrench-svg */
        '</button>' +
        /* v3610 · Partner-Plan: Kuendigen mit den Folgen fuer die Kunden (partner-plan-kauf.js), statt Plan wechseln */
        (planKey === 'partner'
          ? '<button class="v234-btn v234-btn-secondary" onclick="if(window.DpPartnerPlan)DpPartnerPlan.kuendigenDialog();return false">Partner-Plan kündigen</button>'
          : '<button class="v234-btn v234-btn-secondary" onclick="closeSettings();if(typeof openPricingModal===\'function\')openPricingModal();return false">' +
              'Plan wechseln →' +
            '</button>') +
      '</div>' +
      '<div class="v234-status-hint">' +
        '<strong>Im Stripe-Kundenportal:</strong> Plan ändern, Abo kündigen, Zahlungsmethode anpassen, Rechnungen herunterladen.' +
      '</div>';
  } else {
    html +=
      '<div class="v234-status-hint v234-status-hint-free">' +
        '<strong>Aktiviere einen bezahlten Plan</strong> für mehr KI-Credits, unbegrenzte Objekte und Premium-Features. Wähle unten den passenden Plan.' +
      '</div>';
  }

  html += '</div>';
  return html;
}
window._v234_1RenderPlanStatusHeader = _v234_1RenderPlanStatusHeader;

/* ═══ v1296d · Der Kaufblock stand im TOTEN Zweig ════════════════════════
   GEMESSEN am 11.09.2026: `_renderPlanPane()` kehrt bei jedem bezahlten
   Plan nach vier Zeilen zurueck —

       if (_v234_1CurrentPlan !== 'free') { return … Kontingent … }

   — und der Nachkauf samt Einzelkauf stand HINTER diesem Return. Ergebnis:

     · zahlender Kunde  -> frueher Return, sieht den Kaufblock NIE
     · Free-Kunde       -> sieht ihn, darf aber nicht kaufen
                           (`/credits/checkout` antwortet `upgrade_required`)

   Der Block wurde also genau denen gezeigt, die ihn nicht nutzen duerfen,
   und genau denen verborgen, fuer die er gebaut ist. Gemessen im DOM:
   `.plan-credits-section` 0 Treffer, `.plan-einzel-row` 0 Treffer.

   ICH HABE IHN BEI v1294 „SICHTBAR GEMACHT" — aus einer Bedingung
   herausgeloest, die ihn verbarg, und dabei in einem Zweig gelassen, der
   nie laeuft. Von einer Falle in die naechste, und beide Male habe ich
   gemeldet, es sei erledigt, ohne den Bedienweg abzugehen.

   Jetzt liegt er in einer eigenen Funktion und wird aus BEIDEN Zweigen
   gerufen. `planKey` kommt vom Aufrufer, weil die beiden Zweige den Plan
   unterschiedlich ermitteln. */
function _kaufBlockHtml(planKey) {
  if (!window.DealPilotConfig || !DealPilotConfig.pricing) return '';
  var P = DealPilotConfig.pricing;
  var h = '';

  /* Der Waehler wohnt in `pricing-modal.js` und wird ueber
     `window.DealPilotMenge` geliehen — zwei Kopien desselben Bausteins
     laufen sonst auseinander, wie die Nachkauf-Zahlen es bis v1294 taten.
     Fehlt der Export, gibt es KEINEN Waehler statt eines kaputten: der
     Knopf traegt dann `data-menge="1"` und kauft eine. */
  function waehler(id, cent) {
    var M = window.DealPilotMenge;
    if (!M || typeof M.html !== 'function') return '';
    if (typeof M.binden === 'function') M.binden();
    return M.html(id, cent);
  }

  /* v1297: Paketname und Inhalt kommen aus derselben Quelle wie im
     Preis-Modal. Fehlt der Export, faellt die Karte auf das zurueck, was
     sie vorher zeigte — die Zahlenreihe. Kein Absturz, nur weniger schoen. */
  function _paketName(planKey) {
    var M = window.DealPilotMenge;
    return (M && typeof M.paket === 'function') ? M.paket(planKey)
                                                : { name: 'Bewertungspaket', flug: '', claim: '' };
  }
  function _paketInhalt(kont, menge) {
    var M = window.DealPilotMenge;
    if (!M || typeof M.zeilen !== 'function') {
      return kont.mpi + ' · ' + (kont.mpi_plus || 0) + ' · ' + (kont.wev || 0);
    }
    return M.zeilen(kont, menge).map(function (z) { return z.zahl + ' ' + z.text; }).join(' · ');
  }
  var eur = function (v) { return v.toFixed(2).replace('.', ',') + ' €'; };

  /* ═══ v1297 · ALLE DREI Pakete, nicht nur das eigene ═══════════════════
     Marcels Vorgabe: „Vielleicht bieten wir einfach dort drei Pakete an,
     die man kaufen kann, aber nenn sie besser."

     Hier stand bis eben nur EINE Karte — die zum eigenen Plan. Das war
     eine Einschraenkung, die es im Backend nie gab: `_checkoutBewertung`
     prueft nur „nicht free", nie den Plan. Ein Starter-Kunde durfte die
     Langstrecke also immer schon kaufen, sah sie bloss nirgends.

     Das eigene Paket steht vorn und ist hervorgehoben — wer nachkauft,
     kauft meistens seine Menge noch einmal. Eine Vorauswahl, keine
     Bindung. */
  var PAKET_PLAENE = ['starter', 'investor', 'pro'];
  var pakete = (typeof P.nachkaufFuer === 'function')
    ? PAKET_PLAENE.map(function (pk) {
        var n = P.nachkaufFuer(pk);
        return n ? { pk: pk, n: n, eigen: pk === planKey } : null;
      }).filter(Boolean)
    : [];
  /* KEINE Umsortierung. Erst stand hier das eigene Paket vorn — im Browser
     ergab das die Reihenfolge Langstrecke · Kurzstrecke · Mittelstrecke,
     und drei Pakete, deren Groesse hin und her springt, liest niemand als
     Staffel. Die natuerliche Ordnung klein → gross traegt die Aussage; das
     eigene wird durch die Pille „Dein Plan" hervorgehoben, nicht durch die
     Position. */

  if (pakete.length) {
    h += '<section class="plan-credits-section dp-pa-karte">' +
      '<div class="dp-pa-eti">Nachkaufen</div>' +
      '<h3 class="plan-credits-title">Mehr Bewertungen</h3>' +
      '<p class="plan-credits-desc">Für jeden Plan kaufbar. Zugekauftes verfällt nie und wird erst ' +
        'verbraucht, wenn dein Monatskontingent leer ist.</p>' +
      '<div class="plan-paket-grid">';
    pakete.forEach(function (x) {
      var b = _paketName(x.pk);
      /* `pm-menge-wrap` an der KARTE, nicht an der Knopfzeile: der Waehler
         sucht Preisfeld, Inhalt und Kaufknopf in diesem Behaelter.
         `data-plan` sagt ihm, welches Paket er neu rechnen soll. */
      h += '<div class="plan-credit-card pm-menge-wrap' + (x.eigen ? ' plan-credit-highlight' : '') +
             '" data-plan="' + x.pk + '">' +
        (x.eigen ? '<span class="plan-credit-best">Dein Plan</span>' : '') +
        '<div class="plan-credit-flug">' + b.flug + '</div>' +
        '<div class="plan-credit-num">' + b.name + '</div>' +
        '<div class="plan-credit-sub" data-inhalt>' + _paketInhalt(x.n.kontingent, 1) + '</div>' +
        '<div class="plan-credit-claim">' + b.claim + '</div>' +
        '<div class="plan-credit-price" data-summe>' + eur(x.n.preis_eur) + '</div>' +
        '<div class="plan-menge-zeile">' +
          waehler('nk-' + x.n.key, Math.round(x.n.preis_eur * 100)) +
          '<button class="btn btn-outline btn-sm" data-pack-id="' + x.n.key + '" data-menge="1" ' +
            'onclick="_buyCreditPack(\'' + x.n.key + '\', this)">Kaufen</button>' +
        '</div>' +
      '</div>';
    });
    h += '</div></section>';
  }

  /* v1294: Der Einzelkauf funktioniert seit v1183, wurde aber nie
     angeboten — er stand INNERHALB von `if (creditPacks.length > 0)`, und
     `creditPacks` ist seit v1246 leer. */
  var einzeln = P.einzelkauf || [];
  if (einzeln.length > 0) {
    h += '<details class="plan-credits-section plan-einzel-section dp-pa-karte">' +
      '<summary><span><span class="dp-pa-eti">Einzeln kaufen</span>' +
      '<span class="plan-credits-title">Genau die eine, die gerade fehlt</span></span><span class="dp-pa-pf">›</span></summary>' +
      '<p class="plan-credits-desc">Einzeln kostet mehr als im Paket, dafür zahlst du nur, ' +
        'was du brauchst. Auch das verfällt nie.</p>' +
      '<div class="plan-einzel-grid">';
    einzeln.forEach(function (e) {
      /* Rechts der GESAMTPREIS, darunter klein der Stueckpreis — sonst
         weiss bei Menge 5 niemand mehr, was eine einzelne kostet. */
      var preis = eur(e.price_eur);
      h += '<div class="plan-einzel-row pm-menge-wrap">' +
        '<span class="plan-einzel-l">' + e.label + '</span>' +
        waehler('ez-' + e.key, Math.round(e.price_eur * 100)) +
        '<span class="plan-einzel-p"><b data-summe>' + preis + '</b>' +
          '<small>' + preis + ' je Stück</small></span>' +
        '<button class="btn btn-outline btn-sm" data-pack-id="' + e.key + '" data-menge="1" ' +
          'onclick="_buyCreditPack(\'' + e.key + '\', this)">Kaufen</button>' +
      '</div>';
    });
    h += '</div></details>';
  }
  return h;
}

function _renderPlanPane() {

  // V234.1: Status-Header oben anzeigen — bei bezahltem Plan reicht das
  var _v234_1Header = '';
  var _v234_1CurrentPlan = 'free';
  try {
    if (typeof _v234_1RenderPlanStatusHeader === 'function') {
      _v234_1Header = _v234_1RenderPlanStatusHeader();
    }
    if (typeof DealPilotConfig !== 'undefined' && DealPilotConfig.pricing && typeof DealPilotConfig.pricing.currentKey === 'function') {
      _v234_1CurrentPlan = DealPilotConfig.pricing.currentKey() || 'free';
    }
  } catch (e) {}

  /* Bei bezahltem Plan: Status-Header statt Plan-Karten — wer schon zahlt,
     braucht keine Verkaufsseite.

     v1296d: DER KAUFBLOCK GEHOERT TROTZDEM HIERHIN. Er stand bis heute
     hinter diesem Return und war damit fuer jeden zahlenden Kunden
     unerreichbar — also fuer genau die Gruppe, die als einzige nachkaufen
     DARF (`/credits/checkout` weist Free mit `upgrade_required` ab).
     Gemessen im DOM: `.plan-credits-section` 0 Treffer bei Plan „pro". */
  /* v3063 · VARIANTE A (Marcel 02.11.2026: „a"; Entwurf design/Vorschläge/einstellungen-einfach-demo.html).
     Vorher: Kontingent, Plan-Karte, Pakete in Serifenschrift, Einzelkauf - drei Formen, drei Schriften.
     Jetzt: EINE Kartenform; zuerst „Dein Plan" mit dem Kontingent darin, dann Nachkaufen, dann
     „Einzeln kaufen" zugeklappt. Die Bausteine (Daten, Preise, Kauf-Knöpfe) bleiben dieselben. */
  if (_v234_1CurrentPlan !== 'free') {
    return '<div class="dp-pa">' +
             '<section class="dp-pa-karte dp-pa-plan">' + _v234_1Header +
               '<div class="dp-pa-kont"><div class="dp-pa-eti">Kontingent</div>' +
               '<div id="set-ai-credits-host"><div class="hint">Lädt…</div></div></div>' +
             '</section>' +
             _kaufBlockHtml(_v234_1CurrentPlan) + /* v611-kerosin-paid · v1296d */
           '</div>';
  }

  // Free-User: Status-Header + bisherige Plan-Card-Logik (siehe unten)
  // Wir prependieren den Header an das HTML — der Rest läuft normal durch.

  if (!window.DealPilotConfig || !DealPilotConfig.pricing) {
    return '<p class="hint">Pricing-Konfiguration nicht geladen.</p>';
  }
  var plans = DealPilotConfig.pricing.plans;
  var current = DealPilotConfig.pricing.currentKey();
  var allowSwitch = DealPilotConfig.dev.flags.SHOW_PLAN_SWITCHER || DealPilotConfig.dev.isDev();

  var billingCycle = window._planBillingCycle || 'monthly';   // 'monthly' | 'yearly'
  /* v1183: die Pakete kommen aus `bewertungsPakete`, nicht mehr aus den
     Liter-Paketen. `aiCreditPackages` bleibt als Rueckfall stehen, damit
     eine alte config.js die Kacheln nicht ganz verschwinden laesst. */
  var creditPacks = DealPilotConfig.pricing.bewertungsPakete ||
                    DealPilotConfig.pricing.aiCreditPackages || [];
  var einzelkauf  = DealPilotConfig.pricing.einzelkauf || [];
  var yearlyBonus = DealPilotConfig.pricing.yearlyBonus || {};

  var html = '<h3 class="set-section-h">Dein Kontingent</h3><div id="set-ai-credits-host"><div class="hint">Lädt…</div></div><hr class="dvd">'; /* v611-kerosin */
  if (plans[current]) {
    html += '<p class="hint">Aktueller Plan: <strong>' + plans[current].label + '</strong>';
    if (DealPilotConfig.dev.isDev()) html += ' <span class="dev-badge">DEV</span>';
    html += '</p>';
  }

  // V63.1: Toggle Monatlich/Jährlich
  html += '<div class="plan-billing-toggle">' +
    '<button class="plan-toggle-btn ' + (billingCycle === 'monthly' ? 'active' : '') + '" ' +
            'onclick="_setBillingCycle(\'monthly\')" type="button">Monatlich</button>' +
    '<button class="plan-toggle-btn ' + (billingCycle === 'yearly' ? 'active' : '') + '" ' +
            'onclick="_setBillingCycle(\'yearly\')" type="button">' +
      'Jährlich · <span class="plan-toggle-bonus">1 Monat gratis</span>' +  /* v1246 · landing-preise-2: „+ Bonus“ raus, es gibt keinen */
    '</button>' +
  '</div>';

  /* landing-preise-2 · Hier stand „2 Monate gratis · 50 Bewertungen einmalig obendrauf · Preisgarantie 24 Monate“
     (Rueckfall auf 2 und die stillgelegten Bonus-KI-Credits aus YEARLY_BONUS). Nichts davon gibt der Server: der
     Jahrespreis ist 11 Monatsbeitraege (config.js v1246), mehr nicht. Dazu der Rabatt im ersten Jahr fuer Investor
     (js/erstjahr-rabatt.js), nur wenn das Backend ihn fuer dieses Konto meldet (Sub-Cache erstjahr_rabatt). */
  if (billingCycle === 'yearly') {
    var _erst = window.DpErstjahr, _ej = !!(window.Sub && typeof Sub.erstjahrRabatt === "function" && Sub.erstjahrRabatt());
    html += '<div class="plan-yearly-bonus-banner">' +
      '<strong>Jährlich:</strong> 1 Monat gratis, der Jahrespreis ist 11 Monatsbeiträge.' +
      ((_erst && _ej) ? ' <strong>Investor:</strong> ' + _erst.text() + '.' : '') +
    '</div>';
  }
  /* landing-preise-3 · Investor monatlich: 12 Monate zum ersten Preis (js/erstjahr-rabatt.js MONAT), nur wenn das Backend
     ihn fuer dieses Konto meldet (Sub-Cache erstjahr_rabatt_monat). Bei „jaehrlich“ bleibt alles wie landing-preise-2. */
  var _M = window.DpErstjahr && window.DpErstjahr.MONAT,
      _ejm = !!(_M && window.Sub && typeof Sub.erstjahrRabattMonat === "function" && Sub.erstjahrRabattMonat());
  if (billingCycle === 'monthly' && _ejm) {
    html += '<div class="plan-yearly-bonus-banner"><strong>Investor monatlich:</strong> ' + _M.text() + '.</div>';
  }

  html += '<div class="plan-grid plan-grid-v63">';
  ['free','starter','investor','pro'].forEach(function(key) {
    var p = plans[key];
    if (!p) return;     // Defensiv falls Plan-Key nicht existiert
    var isCurrent = key === current;
    var price = billingCycle === 'monthly' ? p.price_monthly_eur : (p.price_yearly_eur ? Math.round(p.price_yearly_eur / 12) : p.price_monthly_eur);
    var priceLabel = price === 0 ? 'Free' : price + ' €/Mo';
    var subPriceLabel = '';
    if (billingCycle === 'yearly' && p.price_yearly_eur > 0) {
      subPriceLabel = '<span class="plan-price-sub">' + p.price_yearly_eur + ' € / Jahr</span>';
    }
    /* landing-preise-3 · gross der Preis der ersten 12 Monate, darunter der Regelpreis echt durchgestrichen
       (Vorleser: „regulär …“) und die Notiz. landing-preise-3a: in der Preiszeile selbst brach er um (gemessen 1280). */
    if (billingCycle === 'monthly' && _ejm && key === _M.PLAN && Math.abs(p.price_monthly_eur - _M.MONATSPREIS) < 0.005) {
      priceLabel = DpErstjahr.eur(_M.ERSTER_PREIS) + ' €/Mo';
      subPriceLabel = '<span class="plan-price-sub"><del class="plan-price-alt" style="margin-right:8px;position:relative;display:inline-block;text-decoration:none;font-size:12.5px;font-weight:600"><span style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)">regulär </span>' +
        DpErstjahr.eur(_M.MONATSPREIS) + ' €<span aria-hidden="true" style="position:absolute;left:-2px;right:-2px;top:50%;height:2.5px;margin-top:-1.25px;background:#D8564C;border-radius:2px;transform:rotate(-12deg);pointer-events:none;forced-color-adjust:none"></span></del>' + _M.notiz() + '</span>';
    }

    var bestseller = p.highlight ? '<span class="plan-bestseller">Beliebtestes Paket</span>' : '';   /* landing-preise-2 */

    html += '<div class="plan-card' + (isCurrent ? ' plan-current' : '') + (p.highlight ? ' plan-highlight' : '') + '">';
    html += bestseller;
    html += '<div class="plan-card-head">' +
              '<strong>' + p.label + '</strong>' +
              /* landing-preise-2 · ein Name je Paket, keine Zweitbezeichnung (tagline) mehr */
              '<div class="plan-price-row">' +
                '<span class="plan-price">' + priceLabel + '</span>' +
                subPriceLabel +
              '</div>' +
            '</div>';

    var l = p.limits || {};
    var f = p.features || {};
    html += '<ul class="plan-features">';

    // Objekte
    html += '<li><strong>' + (l.objects === -1 ? 'Unbegrenzt' : l.objects) + '</strong> Objekt' + (l.objects === 1 ? '' : 'e') + '</li>';
    /* landing-preise-2 · Hier stand „ai_credits × 2 Pilot-Anfragen / Monat“, ai_credits ist seit v1183 stillgelegt.
       Jetzt die Bewertungen im Monat aus dem Kontingent, wie auf den Karten der Landing. */
    var _k = p.kontingent || {}, _kn = (_k.mpi || 0) + (_k.mpi_plus || 0) + (_k.wev || 0);
    if (_kn > 0) html += '<li><strong>' + _kn + '</strong> Bewertung' + (_kn === 1 ? '' : 'en') + ' im Monat' + (_k.wev ? ', davon ' + _k.wev + ' Wertermittlungen nach ImmoWertV' : '') + '</li>';
    /* v2955 · Co-Pilot-Tageslimit je Plan (config.js limits.copilot_tag) */
    if (l.copilot_tag > 0) html += '<li><strong>' + l.copilot_tag + '</strong> Co-Pilot-Fragen am Tag <small>(Spracheingabe: je angefangene 2 Minuten eine)</small></li>';
    // Wasserzeichen
    html += '<li>PDF ' + (l.watermark ? '<em>mit Wasserzeichen</em>' : '<strong>ohne Wasserzeichen</strong>') + '</li>';
    /* v1246 · Hier stand „Max. 3 Speicherungen". Marcel: „Da kann ich mir
       gerade gar nichts mehr darunter vorstellen." Gemessen am 07.09.2026:
       kein einziger Prüfcode liest `max_saves`. Der Wert steht in
       config.js, wurde hier angezeigt und auf den Preiskarten genannt —
       durchgesetzt hat er nie etwas. Ein Limit, das nichts begrenzt, ist
       kein Leistungsmerkmal, sondern eine Behauptung.
       Der Wert bleibt in config.js stehen (reseller-portal.js:610 setzt
       ihn), wird aber nicht mehr als Versprechen ausgegeben. */

    // Features (nur die echten Goodies anzeigen) — keine Emojis mehr (wirkt billig)
    var featLabels = {
      deal_score_v2:              'Deal Score 2.0 (24 KPIs)',
      deal_score_basic:           'Deal Score Basic (5 Faktoren)',
      bank_pdf_a3:                'Bank-PDF A3-Format',
      track_record_pdf:           'Track-Record-PDF',
      track_record_custom_cover:  'Custom Track-Record-Cover',
      werbungskosten_pdf:         'Werbungskosten-PDF (Finanzamt)',
      steuer_modul:               'Steuer-Modul (voll)',
      custom_logo:                'Eigenes Logo',
      live_market_rates:          'Live-Marktzinsen',
      premium_pdf_layouts:        'Premium-PDF-Layouts',
      api_access:                 'API-Zugang',
      priority_support:           'Priorisierter Support',
      investment_thesis_ai:       'Investment-Thesis (KI)'
    };
    Object.keys(featLabels).forEach(function(featKey) {
      if (f[featKey]) {
        html += '<li>' + featLabels[featKey] + '</li>';
      }
    });
    html += '</ul>';

    // V180: Stripe-Checkout aktiviert für ALLE (kein allowSwitch-Demo-Switch mehr).
    // Free bleibt deaktiviert (Downgrade läuft separat per Mail).
    if (isCurrent) {
      html += '<button class="btn btn-outline btn-sm" disabled>✓ Aktueller Plan</button>';
    } else if (key === 'free') {
      html += '<button class="btn btn-outline btn-sm" disabled title="Downgrade per Mail: info@dealpilot.immo">Downgrade auf Anfrage</button>';
    } else {
      html += '<button class="btn btn-gold btn-sm" onclick="_startStripeCheckout(\'' + key + '\')">' +
              (billingCycle === 'yearly' ? 'Jährlich abonnieren' : 'Monatlich abonnieren') + '</button>';
    }
    html += '</div>';
  });
  html += '</div>';

  /* ── v1246 · Nachkauf: dieselbe Menge, ein Viertel des Monatsbeitrags ──
     Marcels Vorgabe vom 07.09.2026 ersetzt die vier Bewertungs-Pakete.
     Die Zahlen werden aus dem eigenen Plan abgeleitet (config.js
     nachkaufFuer), damit Preisseite und Einstellungen nicht auseinander
     laufen.

     v1246c: Der Kaufknopf ist da. Die drei Preise (dp_nachkauf_starter,
     _investor, _pro) sind in der Stripe-Sandbox angelegt und tragen die
     Metadaten, aus denen der Webhook gutschreibt (dp_kind=bewertung_paket
     plus mpi/mpi_plus/wev). Im LIVE-Konto fehlen sie noch — dort laeuft
     der Knopf in eine 404 des Katalogs, bis sie angelegt sind.

     v1296d: Der Block steht jetzt in `_kaufBlockHtml()` und wird aus
     BEIDEN Zweigen gerufen — hier fuer Free, oben fuer den bezahlten
     Plan. Vorher stand er nur hier, also nur im Zweig derer, die gar
     nicht kaufen duerfen. */
  html += _kaufBlockHtml(current);

  // V180: Stripe-Hinweis entfernt — Stripe ist jetzt der einzige Flow.
  // V234.1: Status-Header vor das Free-HTML prependen
  return _v234_1Header + html;
}

// V63.1: Toggle für Monatlich/Jährlich
function _setBillingCycle(cycle) {
  window._planBillingCycle = cycle;
  // Plan-Pane neu rendern
  var pane = document.getElementById('st-pane-plan');
  if (pane) pane.innerHTML = _renderPlanPane();
}
window._setBillingCycle = _setBillingCycle;

// V63.1: Credit-Pack kaufen (Demo — nur Toast)
// V224: Echter Stripe-Checkout (vorher V197-Toast-Stub).
// Identische Logik wie _buyCreditPackDirect in pricing-modal.js.
async function _buyCreditPack(packKey, el) {
  /* v1296: die gewaehlte Menge haengt am Knopf (der Waehler schreibt sie
     dorthin). Ein Aufruf ohne `el` — es gibt noch aeltere Knoepfe ohne
     Waehler — bedeutet eine. */
  var _menge = Math.max(1, parseInt(el && el.dataset && el.dataset.menge, 10) || 1);

  /* v1184: Der Tuersteher suchte nur in `aiCreditPackages` — der Liter-
     Liste, die v1183 stillgelegt hat. Die Knoepfe darueber schicken seit
     v1176 aber `paket_kurz` und `mpi`, also fiel JEDER Kaufversuch hier
     heraus, ohne dass je ein Netzwerkaufruf entstand. Gemessen, nicht
     vermutet: die Kacheln lesen `bewertungsPakete`, der Streifen darunter
     `einzelkauf` — genau diese beiden Listen fehlten.

     `pack` wird danach nicht mehr gebraucht; der Server loest den SKU ueber
     den Stripe-lookup_key selbst auf. Die Suche ist nur dazu da, einen
     Tippfehler im Aufruf zu fangen, bevor er zu einer 400 wird. */
  var p = (DealPilotConfig.pricing || {});
  /* v1246: Der Nachkauf steht in keiner der drei Listen — er wird je Plan
     abgeleitet. Ohne diese Zeile faellt jeder Nachkauf-Klick hier heraus,
     genau wie v1184 es schon einmal fuer die Pakete beschrieben hat. */
  var nachkauf = [];
  if (typeof p.nachkaufFuer === 'function') {
    ['starter', 'investor', 'pro'].forEach(function (k) {
      var n = p.nachkaufFuer(k);
      if (n) nachkauf.push(n);
    });
  }
  var packs = (p.bewertungsPakete || [])
    .concat(nachkauf)
    .concat(p.einzelkauf || [])
    .concat(p.aiCreditPackages || []);
  var pack = packs.find(function(x){ return x.key === packKey; });
  if (!pack) {
    if (typeof toast === 'function') toast('❌ Credit-Pack nicht gefunden');
    return;
  }

  // Button-State (event.target falls vorhanden, sonst kein Loading-State)
  var btn = (typeof event !== 'undefined' && event && event.target) ? event.target : null;
  var origText = btn ? btn.textContent : '';
  /* v2933 · Widerrufsverzicht (§ 356 Abs. 5 BGB) vor dem Checkout. Der
     Knopf ist oben schon gegriffen - nach dem await gilt event nicht mehr. */
  var _wv = (window.DpWiderruf && typeof DpWiderruf.einholen === 'function') ? await DpWiderruf.einholen('Kontingent kaufen') : null;
  if (!_wv) return;
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Wird gestartet…';
  }

  try {
    var token = localStorage.getItem('ji_token') || '';
    var apiBase = (window.JI_API_BASE || '/api/v1');
    var r = await fetch(apiBase + '/credits/checkout', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + token
      },
      body: JSON.stringify({ pack_id: packKey, menge: _menge, widerruf_verzicht: true, widerruf_version: _wv.widerruf_version })
    });
    var data = null;
    try { data = await r.json(); } catch (e) {}

    if (r.ok && data && data.url) {
      // Erfolgreich — redirect zu Stripe Checkout
      window.location.href = data.url;
      return;
    }

    // Fehler-Pfad: Button zurücksetzen
    if (btn) {
      btn.disabled = false;
      btn.textContent = origText;
    }

    // Spezialfall: Free-User → upgrade_required
    if (r.status === 403 && data && data.error === 'upgrade_required') {
      var msg = data.message || 'Credits können nur ab dem Starter-Plan zugebucht werden. Bitte upgrade dein Abo.';
      if (typeof toast === 'function') toast('⚠ ' + msg);
      else alert(msg);
      return;
    }

    // Sonstiger Fehler
    var errMsg = (data && (data.message || data.error)) || 'Checkout konnte nicht gestartet werden';
    if (typeof toast === 'function') toast('❌ ' + errMsg);
    else alert('Fehler: ' + errMsg);
  } catch (err) {
    if (btn) {
      btn.disabled = false;
      btn.textContent = origText;
    }
    console.error('[_buyCreditPack] error:', err);
    if (typeof toast === 'function') toast('❌ Netzwerkfehler: ' + err.message);
    else alert('Netzwerkfehler: ' + err.message);
  }
}

// V179: Stripe-Checkout-Wrapper. Liest aktuellen billingCycle aus window-Variable.
async function _startStripeCheckout(planKey) {
  var cycle = window._planBillingCycle || 'monthly';
  console.log('[stripe-checkout] starting:', planKey, cycle);

  if (typeof Sub === 'undefined' || typeof Sub.startCheckout !== 'function') {
    if (typeof toast === 'function') toast('❌ Stripe-Modul nicht geladen');
    return;
  }

  // Button im DOM während Request deaktivieren
  var btn = event && event.target;
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Wird geladen…';
  }

  try {
    await Sub.startCheckout(planKey, cycle);
    // Erfolg: Browser redirected zu Stripe — falls wir hier ankommen, ist was schiefgelaufen
  } catch (e) {
    console.error('[stripe-checkout] error:', e);
    var msg = e && e.message ? e.message : 'Stripe-Checkout fehlgeschlagen';
    if (msg.indexOf('not yet available') >= 0 || msg.indexOf('503') >= 0) {
      msg = 'Dieser Plan kann aktuell nicht online abonniert werden. Bitte info@dealpilot.immo kontaktieren.';
    }
    if (typeof toast === 'function') toast('❌ ' + msg);
    if (btn) {
      btn.disabled = false;
      btn.textContent = (cycle === 'yearly' ? 'Jährlich abonnieren' : 'Monatlich abonnieren');
    }
  }
}
window._startStripeCheckout = _startStripeCheckout;

window._buyCreditPack = _buyCreditPack;

function _switchPlan(key) {
  DealPilotConfig.pricing.setOverride(key);
  // V63.92: Im API-Mode auch Backend-Subscription updaten (Demo-Endpoint).
  // V203 BUGFIX: Auth.apiCall macht selbst JSON.stringify auf options.body.
  // Vorher wurde HIER schon stringified → Backend bekam einen JSON-encoded String
  // statt eines Objects → Pfad hing potenziell.
  if (typeof Auth !== 'undefined' && Auth.isApiMode && Auth.isApiMode()) {
    try {
      // V203: AbortController mit Timeout — verhindert Endlos-Hänger
      var ctrl = new AbortController();
      var timeoutId = setTimeout(function() { ctrl.abort(); }, 8000);

      Auth.apiCall('/subscription/demo-change-plan', {
        method: 'POST',
        body: { planId: key },     // V203: kein JSON.stringify mehr (apiCall macht das selbst)
        signal: ctrl.signal
      }).then(function(resp) {
        clearTimeout(timeoutId);
        // Credits-Pill sofort aktualisieren mit dem neuen Status
        if (window.AiCredits && resp && resp.credits) {
          try { window.AiCredits.render(resp.credits); } catch(e) {}
        }
        var settingsBox = document.getElementById('ai-credits-settings-host');
        if (settingsBox && window.AiCredits && window.AiCredits.renderSettingsBox) {
          try { window.AiCredits.renderSettingsBox(settingsBox); } catch(e) {}
        }
      }).catch(function(e) {
        clearTimeout(timeoutId);
        console.warn('[plan-switch] Backend-Sync fehlgeschlagen (lokaler Override greift trotzdem):', e.message);
      });
    } catch (e) {
      console.warn('[plan-switch] Backend-Sync Exception:', e);
    }
  }
  if (typeof toast === 'function') toast('✓ Plan auf "' + DealPilotConfig.pricing.get(key).label + '" gewechselt');
  // V203: Sub-Cache invalidieren BEVOR Modal neu gerendert wird, sonst zeigt Modal
  // den alten Plan
  if (typeof Sub !== 'undefined' && typeof Sub.invalidateCache === 'function') {
    Sub.invalidateCache();
  }
  // Refresh the modal pane
  var btn = document.querySelector('.st-tab[data-tab="plan"]');
  if (btn) {
    showSettings();
    setTimeout(function() { _swSet(document.querySelector('.st-tab[data-tab="plan"]')); }, 50);
  }
  // V63.2: Sidebar-Plan-Pill nach Plan-Wechsel aktualisieren
  setTimeout(function() {
    if (typeof renderSubscriptionBadge === 'function') {
      renderSubscriptionBadge();
    } else if (typeof window.renderSubscriptionBadge === 'function') {
      window.renderSubscriptionBadge();
    }
    var pill = document.querySelector('.sb-user-plan-pill');
    if (pill) {
      var p = DealPilotConfig.pricing.get(key);
      if (p) {
        pill.textContent = p.label.toUpperCase();
        pill.className = 'sb-user-plan-pill plan-' + key;
      }
    }
  }, 100);
  if (window.AiCredits && typeof window.AiCredits.refresh === 'function') {
    setTimeout(function(){ try { window.AiCredits.refresh(); } catch(e) {} }, 350);
  }
  // V203: Plan-Visibility neu anwenden (Free-Demo vs. paid)
  if (window.DealPilotPlanVisibility && typeof window.DealPilotPlanVisibility.apply === 'function') {
    try { window.DealPilotPlanVisibility.apply(); } catch(e) {}
  }
  // Feature-Gate Engine triggern
  if (typeof applyFeatureGates === 'function') {
    applyFeatureGates();
  } else if (typeof window.applyFeatureGates === 'function') {
    window.applyFeatureGates();
  }
  // Header neu rendern (Feature-Gating)
  if (typeof updHeaderBadges === 'function') updHeaderBadges();
  // V203: DS2-Card neu rendern (im Free-Demo soll sie sichtbar bleiben)
  if (typeof renderDealScore2 === 'function') {
    try { renderDealScore2(); } catch(e) {}
  }
  if (typeof Paywall !== 'undefined' && Paywall.renderUsageBadge) Paywall.renderUsageBadge();
}
window._renderPlanPane = _renderPlanPane;
window._switchPlan = _switchPlan;

// V40: DS2-Reset aus Settings-Modal heraus
function ds2ResetConfigFromSettings() {
  if (!confirm('Investor Deal Score 2.0 — Gewichtungen + Schwellen auf Standard zurücksetzen?')) return;
  if (window.DealScore2 && typeof window.DealScore2.resetConfig === 'function') {
    window.DealScore2.resetConfig();
    if (typeof toast === 'function') toast('✓ DS2-Konfiguration zurückgesetzt.');
    if (typeof renderDealScore2 === 'function') {
      try { renderDealScore2(); } catch(e) {}
    }
  }
}
window.ds2ResetConfigFromSettings = ds2ResetConfigFromSettings;

/* ═══════════════════════════════════════════════════════════════
   V51: Info-Tab — Version, Plan, Diagnose, Links, Lizenz
   ═══════════════════════════════════════════════════════════════ */
function _renderInfoPane() {
  var ver = (window.DealPilotVersion && DealPilotVersion.label) || 'V63.57';
  var build = (window.DealPilotVersion && DealPilotVersion.build) || '2026-05-02';
  var channel = (window.DealPilotVersion && DealPilotVersion.channel) || 'stable';

  // Plan
  var planLabel = '—';
  try {
    if (window.DealPilotConfig && DealPilotConfig.pricing) {
      var p = DealPilotConfig.pricing.current();
      planLabel = (p && p.label) ? p.label : '—';
    }
  } catch(e) {}

  // Browser/OS-Erkennung (rudimentär — reicht für Diagnose)
  var ua = (navigator.userAgent || '');
  var browser = /Edg\//.test(ua) ? 'Edge' :
                /Chrome\//.test(ua) ? 'Chrome' :
                /Firefox\//.test(ua) ? 'Firefox' :
                /Safari\//.test(ua) ? 'Safari' : 'Unbekannt';
  var os = /Windows/.test(ua) ? 'Windows' :
           /Mac OS X|Macintosh/.test(ua) ? 'macOS' :
           /Android/.test(ua) ? 'Android' :
           /iPhone|iPad|iOS/.test(ua) ? 'iOS' :
           /Linux/.test(ua) ? 'Linux' : 'Unbekannt';

  // Objekt-Anzahl (best effort)
  var objCount = '—';
  try {
    if (window.AllObjects && typeof AllObjects.list === 'function') {
      var l = AllObjects.list();
      if (l && l.length != null) objCount = String(l.length);
    } else {
      // Local-Mode-Fallback
      var locKeys = Object.keys(localStorage).filter(function(k) { return k.indexOf('ji_calc_objs:') === 0; });
      if (locKeys.length) objCount = String(locKeys.length);
    }
  } catch(e) {}

  // API-Key gesetzt?
  var hasKey = false;
  try {
    var s = JSON.parse(localStorage.getItem('dp_user_settings') || '{}');
    hasKey = !!(s.openai_api_key || s.openaiApiKey);
  } catch(e) {}

  // Diagnose-Text
  var diag = [
    '── DealPilot Diagnose ──',
    'Version:      ' + ver + ' (' + build + ', ' + channel + ')',
    'Plan:         ' + planLabel,
    'Objekte:      ' + objCount,
    'Browser:      ' + browser,
    'Betriebssyst: ' + os,
    'Bildschirm:   ' + window.innerWidth + ' × ' + window.innerHeight + ' px',
    'Sprache:      ' + (navigator.language || '—'),
    'API-Key:      ' + (hasKey ? '✓ gesetzt' : '— nicht gesetzt'),
    'Zeitstempel:  ' + new Date().toISOString(),
    '',
    'User-Agent: ' + ua
  ].join('\n');

  return (
    '<p class="hint">Versions-Info, Diagnose und Hilfreiches. Den Diagnose-Block kannst du kopieren oder als Datei laden, falls du Support kontaktierst.</p>' +

    '<div class="info-grid">' +
      '<div class="info-card"><div class="info-label">Version</div><div class="info-val">' + _esc(ver) + '</div><div class="info-sub">Build ' + _esc(build) + '</div></div>' +
      '<div class="info-card"><div class="info-label">Plan</div><div class="info-val">' + _esc(planLabel) + '</div><div class="info-sub">aktiv</div></div>' +
      '<div class="info-card"><div class="info-label">Objekte</div><div class="info-val">' + _esc(objCount) + '</div><div class="info-sub">gespeichert</div></div>' +
      '<div class="info-card"><div class="info-label">Umgebung</div><div class="info-val">' + _esc(browser) + '</div><div class="info-sub">' + _esc(os) + ' · ' + window.innerWidth + ' × ' + window.innerHeight + '</div></div>' +
    '</div>' +

    // V142: Schnellzugriff zum neuen Rechtliches-Tab (Impressum + Datenschutz dort)
    /* v838b-info-tab: Impressum-Button entfernt (eigener Rechtliches-Reiter) */

    '<div class="info-section">' +
      '<div class="info-section-title"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-right:6px" aria-hidden="true"><path d="M12 3v18"/><path d="M5 7h14"/><path d="m5 7-3 6h6z"/><path d="m19 7-3 6h6z"/><path d="M8 21h8"/></svg>Lizenz &amp; Hinweise</div>' +
      '<div class="info-license">' +
        '<strong>DealPilot ' + _esc(ver) + '</strong> — Investmentanalyse für deutsche Wohnimmobilien.<br>' +
        'Steuerberechnungen sind Schätzungen nach §6 StBerG und ersetzen keine Steuerberatung. ' +
        'Berechnungen ohne Gewähr.' +
      '</div>' +
    '</div>' +

    '<div class="info-section">' +
      '<div class="info-section-title"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-right:6px" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>Diagnose-Info (für Support)</div>' +
      '<textarea class="info-textarea" id="info-diag" readonly>' + _esc(diag) + '</textarea>' +
      '<div class="info-actions">' +
        '<button class="btn btn-outline btn-sm" type="button" onclick="_copyDiag()"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-right:6px" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>Kopieren</button>' +
        '<button class="btn btn-ghost btn-sm" type="button" onclick="_downloadDiag()"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-right:6px" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>Als Datei</button>' +
      '</div>' +
    '</div>'
  );
}

// V142: Rechtliches-Pane mit Impressum + Datenschutz dauerhaft ausgeklappt
// V272.1b-rechtl-cleanup: Consent-Status-Helper (synchron, kein Observer)
function _dpGetConsentStatusHTML() {
  try {
    var stored = localStorage.getItem('dp_legal_accepted');
    if (!stored) {
      return 'Du bist Bestandsnutzer — die rechtlichen Hinweise wurden als akzeptiert markiert (Legacy).';
    }
    var data = JSON.parse(stored);
    if (data.version === 'legacy-v0') {
      return '<strong>Bestandsnutzer:</strong> Als Legacy akzeptiert markiert (kein expliziter Consent erforderlich).';
    }
    if (data.accepted_at) {
      var dt = new Date(data.accepted_at).toLocaleString('de-DE');
      return '<strong>Akzeptiert:</strong> Version ' + data.version + ' am ' + dt;
    }
    return 'Status: ' + (data.version || 'unbekannt');
  } catch(e) {
    return 'Status nicht ermittelbar.';
  }
}

function _renderRechtlichesPane() {
  return (
    '<h2 class="set-section-h2">Rechtliches</h2>' +
    '<p class="hint" style="margin:-4px 0 18px 0;color:var(--muted)">Impressum nach § 5 TMG und Datenschutzerklärung gemäß DSGVO.</p>' +

    // Impressum
    '<div class="info-section" id="info-section-imp">' +
      '<div class="info-section-title" style="font-weight:600;font-size:15px;margin-bottom:8px"><svg width="16" height="16" viewBox="0 0 24 24" style="vertical-align:-2px;margin-right:6px" aria-hidden="true"><use href="#i-file-text"/></svg>Impressum</div>' +
      '<div class="info-legal-text">' +
        '<h4>Angaben gemäß § 5 TMG</h4>' +
        '<p>Junker Immobilien<br>' +
        'Inhaber: Marcel Junker<br>' +
        'Hermannstraße 9<br>' +
        '32609 Hüllhorst<br>' +
        'Deutschland</p>' +

        '<h4>Kontakt</h4>' +
        '<p>Telefon: +49 151 29820057<br>' +
        'E-Mail: info@dealpilot.immo<br>' +
        'Website: www.junker-immobilien.io</p>' +

        '<h4>Umsatzsteuer</h4>' +
        '<p>Gemäß § 19 UStG (Kleinunternehmerregelung) wird keine Umsatzsteuer berechnet und ausgewiesen.</p>' +

        '<h4>Inhaltlich Verantwortlicher gemäß § 18 Abs. 2 MStV</h4>' +
        '<p>Marcel Junker, Hermannstraße 9, 32609 Hüllhorst, Deutschland</p>' +

        '<h4>Streitschlichtung</h4>' +
        '<p>Wir sind nicht verpflichtet und nicht bereit, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.</p>' +

        '<h4>Haftung für Inhalte</h4>' +
        '<p>Als Diensteanbieter sind wir gemäß § 7 Abs. 1 TMG für eigene Inhalte auf diesen Seiten nach den allgemeinen Gesetzen verantwortlich. Nach §§ 8 bis 10 TMG sind wir als Diensteanbieter jedoch nicht verpflichtet, übermittelte oder gespeicherte fremde Informationen zu überwachen oder nach Umständen zu forschen, die auf eine rechtswidrige Tätigkeit hinweisen. Verpflichtungen zur Entfernung oder Sperrung der Nutzung von Informationen nach den allgemeinen Gesetzen bleiben hiervon unberührt. Eine Haftung ist jedoch erst ab dem Zeitpunkt der Kenntnis einer konkreten Rechtsverletzung möglich. Bei Bekanntwerden entsprechender Rechtsverletzungen werden diese Inhalte umgehend entfernt.</p>' +

        '<h4>Haftung für Links</h4>' +
        '<p>Unser Angebot enthält Links zu externen Websites Dritter, auf deren Inhalte wir keinen Einfluss haben. Deshalb können wir für diese fremden Inhalte keine Gewähr übernehmen. Für die Inhalte der verlinkten Seiten ist stets der jeweilige Anbieter oder Betreiber verantwortlich. Die verlinkten Seiten wurden zum Zeitpunkt der Verlinkung auf mögliche Rechtsverstöße überprüft. Rechtswidrige Inhalte waren zu diesem Zeitpunkt nicht erkennbar. Eine dauerhafte inhaltliche Kontrolle ist jedoch ohne konkrete Anhaltspunkte einer Rechtsverletzung nicht zumutbar. Bei Bekanntwerden von Rechtsverletzungen werden derartige Links umgehend entfernt.</p>' +

        '<h4>Urheberrecht</h4>' +
        '<p>Die durch die Seitenbetreiber erstellten Inhalte und Werke auf diesen Seiten unterliegen dem deutschen Urheberrecht. Die Vervielfältigung, Bearbeitung, Verbreitung und jede Art der Verwertung außerhalb der Grenzen des Urheberrechts bedürfen der schriftlichen Zustimmung des jeweiligen Autors bzw. Erstellers. Downloads und Kopien dieser Seite sind nur für den privaten, nicht kommerziellen Gebrauch gestattet. Soweit Inhalte nicht vom Betreiber erstellt wurden, werden die Urheberrechte Dritter beachtet und entsprechend gekennzeichnet. Bei Bekanntwerden von Rechtsverletzungen werden derartige Inhalte umgehend entfernt.</p>' +

        '<h4>Hinweis</h4>' +
        '<p>Mit Unterstützung von Funck-IT – IT-Dienstleistungen aus Oberhausen.</p>' +
      '</div>' +
    '</div>' +

    // Datenschutz
    '<div class="info-section" id="info-section-ds" style="margin-top:24px">' +
      '<div class="info-section-title" style="font-weight:600;font-size:15px;margin-bottom:8px"><svg width="16" height="16" viewBox="0 0 24 24" style="vertical-align:-2px;margin-right:6px" aria-hidden="true"><use href="#i-shield"/></svg>Datenschutzerklärung</div>' +
      '<div class="info-legal-text">' +
        '<h4>1. Verantwortlicher</h4>' +
        '<p>Junker Immobilien, Inhaber: Marcel Junker, Hermannstraße 9, 32609 Hüllhorst, Deutschland<br>' +
        'Telefon: +49 151 29820057, E-Mail: info@dealpilot.immo</p>' +

        '<h4>2. Allgemeine Hinweise zur Datenverarbeitung</h4>' +
        '<p>Wir verarbeiten personenbezogene Daten ausschließlich im Rahmen der geltenden Datenschutzgesetze (insbesondere DSGVO). Personenbezogene Daten sind alle Informationen, mit denen Sie persönlich identifiziert werden können.</p>' +

        '<h4>3. Datenverarbeitung bei Nutzung der App / Website</h4>' +
        '<p><strong>a) Zugriffsdaten (Server-Logfiles):</strong> IP-Adresse, Datum/Uhrzeit, Endgerät/Betriebssystem, Browsertyp, aufgerufene Seiten/Features. Rechtsgrundlage: Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse).<br>' +
        '<strong>b) Kontaktaufnahme:</strong> Bei E-Mail/Telefon werden Ihre Angaben zur Bearbeitung der Anfrage gespeichert. Rechtsgrundlage: Art. 6 Abs. 1 lit. b DSGVO.</p>' +

        '<h4>4. Nutzung in der App</h4>' +
        '<p>Verarbeitet werden ggf.: Nutzerkonto-Daten (Name, E-Mail), gespeicherte Favoriten / Immobilienanfragen, technische Geräteinformationen — zur Bereitstellung der App-Funktionen.</p>' +

        '<h4>5. Zahlungsabwicklung durch Stripe</h4>' +
        '<p>Für Zahlungen verwenden wir Stripe. Verarbeitet werden Zahlungsinformationen (Kreditkartendaten, Bankverbindungen), Rechnungsadresse (Name, Adresse, E-Mail) sowie Transaktionsdaten (Betrag, Transaktions-ID). Stripe speichert diese Daten auf eigenen Servern. Rechtsgrundlage: Art. 6 Abs. 1 lit. b und f DSGVO. Stripe kann Daten in Drittländer (z. B. USA) übermitteln und stellt die Einhaltung der DSGVO sicher. Details: Stripe-Datenschutzrichtlinie.</p>' +

        '<h4>6. Cookies / Tracking</h4>' +
        '<p>Cookies werden nur zur technischen Funktionalität oder nach Einwilligung (Art. 6 Abs. 1 lit. a DSGVO) eingesetzt.</p>' +

        '<h4>7. Weitergabe von Daten</h4>' +
        '<p>Nur wenn gesetzlich erlaubt, zur Vertragserfüllung oder mit ausdrücklicher Einwilligung.</p>' +

        '<h4>8. Speicherdauer</h4>' +
        '<p>Daten werden nur so lange gespeichert, wie es für den Zweck erforderlich ist oder gesetzliche Aufbewahrungspflichten bestehen.</p>' +

        '<h4>9. Ihre Rechte</h4>' +
        '<p>Auskunft (Art. 15), Berichtigung (Art. 16), Löschung (Art. 17), Einschränkung (Art. 18), Datenübertragbarkeit (Art. 20), Widerspruch (Art. 21) DSGVO.</p>' +

        '<h4>10. Widerruf einer Einwilligung</h4>' +
        '<p>Eine erteilte Einwilligung kann jederzeit mit Wirkung für die Zukunft widerrufen werden.</p>' +

        '<h4>11. Datensicherheit</h4>' +
        '<p>Wir verwenden technische und organisatorische Sicherheitsmaßnahmen gegen Manipulation, Verlust oder unbefugten Zugriff.</p>' +

        '<h4>Auftragsverarbeiter und Empfänger</h4>' +
        '<p>Wir setzen folgende Dienstleister ein, die personenbezogene Daten in unserem Auftrag verarbeiten:</p>' +
        '<div style="overflow-x:auto;margin:12px 0;">' +
          '<table style="width:100%;border-collapse:collapse;font-size:13px;">' +
            '<thead><tr style="background:#fafafa;">' +
              '<th style="padding:8px;border-bottom:1px solid #ECE7DC;text-align:left;">Dienstleister</th>' +
              '<th style="padding:8px;border-bottom:1px solid #ECE7DC;text-align:left;">Zweck</th>' +
              '<th style="padding:8px;border-bottom:1px solid #ECE7DC;text-align:left;">Sitz</th>' +
            '</tr></thead>' +
            '<tbody>' +
              '<tr><td style="padding:8px;border-bottom:1px solid #ECE7DC;"><b>Hetzner Online GmbH</b></td><td style="padding:8px;border-bottom:1px solid #ECE7DC;">Hosting (Server &amp; DB)</td><td style="padding:8px;border-bottom:1px solid #ECE7DC;">Deutschland</td></tr>' +
              '<tr><td style="padding:8px;border-bottom:1px solid #ECE7DC;"><b>Stripe Payments Europe Ltd.</b></td><td style="padding:8px;border-bottom:1px solid #ECE7DC;">Zahlungsabwicklung</td><td style="padding:8px;border-bottom:1px solid #ECE7DC;">Irland</td></tr>' +
              '<tr><td style="padding:8px;border-bottom:1px solid #ECE7DC;"><b>OpenAI Ireland Ltd.</b></td><td style="padding:8px;border-bottom:1px solid #ECE7DC;">KI-Lage-Analyse (auf Anfrage)</td><td style="padding:8px;border-bottom:1px solid #ECE7DC;">Irland</td></tr>' +
              '<tr><td style="padding:8px;border-bottom:1px solid #ECE7DC;"><b>Alfahosting GmbH</b></td><td style="padding:8px;border-bottom:1px solid #ECE7DC;">SMTP / Transaktionsmails</td><td style="padding:8px;border-bottom:1px solid #ECE7DC;">Deutschland</td></tr>' +
              '<tr><td style="padding:8px;"><b>Nominatim/OpenStreetMap</b></td><td style="padding:8px;">Adress-Vervollständigung</td><td style="padding:8px;">EU</td></tr>' +
            '</tbody>' +
          '</table>' +
        '</div>' +
        '<p><b>Zahlungsdaten</b> werden ausschließlich auf PCI-DSS-zertifizierten Servern von Stripe verarbeitet. Wir selbst speichern keine Kreditkarten- oder Bankdaten.</p>' +
        '<p><b>KI-Analysen:</b> Bei Nutzung der KI-Lage-Analyse werden vom Nutzer eingegebene Adress- und Objektdaten an OpenAI Ireland Ltd. (Sitz EU) übermittelt — nur auf aktive Auslösung. Keine personenbezogenen Daten Dritter (Mieter, Eigentümer) werden übermittelt.</p>' +

        '<h4>Beschwerderecht bei der Aufsichtsbehörde</h4>' +
        '<p>Sie haben das Recht auf Beschwerde bei einer Datenschutz-Aufsichtsbehörde. Zuständig:</p>' +
        '<p><b>Landesbeauftragte für Datenschutz und Informationsfreiheit Nordrhein-Westfalen</b><br>' +
        'Kavalleriestraße 2-4, 40213 Düsseldorf<br>' +
        '<a href="https://www.ldi.nrw.de" target="_blank" rel="noopener">www.ldi.nrw.de</a></p>' +

        '<h4>12. Änderungen dieser Datenschutzerklärung</h4>' +
        '<p>Anpassungen behalten wir uns bei Bedarf vor, um stets den aktuellen rechtlichen Anforderungen zu entsprechen.</p>' +

        '<h4>Hinweis zu externen Links und Drittanbietern</h4>' +
        '<p>Unsere App enthält Links zu externen Seiten. Diese Datenschutzerklärung gilt nicht für die verlinkten Seiten — bitte dort die jeweilige Datenschutzerklärung lesen.</p>' +
      '</div>' +
    '</div>'
   +

    // V272.1b-rechtl-cleanup: AGB + Nutzungshinweise + Consent-Status
    '<div class="info-section" id="info-section-agb" style="margin-top:24px">' +
      '<div class="info-section-title" style="font-weight:600;font-size:15px;margin-bottom:8px"><svg width="16" height="16" viewBox="0 0 24 24" style="vertical-align:-2px;margin-right:6px" aria-hidden="true"><use href="#i-book"/></svg>Allgemeine Geschäftsbedingungen</div>' +
      '<div class="info-legal-text">' +
        '<p>Unsere vollständigen AGB regeln den Vertrag zwischen dir und Junker Immobilien. Sie enthalten Regelungen zu Leistungen, Preisen (Kleinunternehmer nach § 19 UStG), Vertragslaufzeit, Widerrufsrecht für Verbraucher (§ 355/356 BGB), Haftung und Gerichtsstand.</p>' +
        '<p><a href="/agb.html" target="_blank" style="color:#C9A84C;text-decoration:underline">Vollständige AGB öffnen (Version 1.0 · Stand 24.05.2026) →</a></p>' +
      '</div>' +
    '</div>' +

    '<div class="info-section" id="info-section-hinweise" style="margin-top:24px">' +
      '<div class="info-section-title" style="font-weight:600;font-size:15px;margin-bottom:8px"><svg width="16" height="16" viewBox="0 0 24 24" style="vertical-align:-2px;margin-right:6px" aria-hidden="true"><use href="#i-book"/></svg>Nutzungshinweise / Disclaimer</div>' +
      '<div class="info-legal-text">' +
        '<p><strong>DealPilot ist ein Werkzeug zur Modell-Berechnung von Immobilien-Investments. Es leistet KEINE Steuer-, Rechts-, Finanz- oder Anlageberatung im Sinne des RDG, StBerG oder WpHG.</strong></p>' +
        '<p>Die ausgegebenen Werte sind Modell-Berechnungen, keine verbindlichen Empfehlungen. Vor jeder Entscheidung mit steuerlicher, rechtlicher oder finanzieller Tragweite ist zwingend ein Steuerberater, Rechtsanwalt oder Notar zu konsultieren.</p>' +
        '<p>KI-Inhalte werden über OpenAI generiert und können Fehler enthalten — jede KI-Aussage durch qualifizierten Berater verifizieren lassen.</p>' +
        '<p><a href="#" onclick="if(window.DealPilotLegal){DealPilotLegal.showInfo();return false;}" style="color:#C9A84C;text-decoration:underline">Vollständige Hinweise mit 12 Sections anzeigen (Version 1.1) →</a></p>' +
      '</div>' +
    '</div>' +

    '<div class="info-section" id="info-section-consent" style="margin-top:24px">' +
      '<div class="info-section-title" style="font-weight:600;font-size:15px;margin-bottom:8px"><svg width="16" height="16" viewBox="0 0 24 24" style="vertical-align:-2px;margin-right:6px" aria-hidden="true"><use href="#i-file-text"/></svg>Deine Zustimmung</div>' +
      '<div class="info-legal-text">' +
        '<p>' + _dpGetConsentStatusHTML() + '</p>' +
        '<p style="font-size:12px;color:#888;margin-top:8px">Bei Fragen wende dich an <a href="mailto:info@dealpilot.immo" style="color:#C9A84C">info@dealpilot.immo</a>.</p>' +
      '</div>' +
    '</div>'
  );
}


function _copyDiag() {
  var ta = document.getElementById('info-diag');
  if (!ta) return;
  ta.select();
  try {
    document.execCommand('copy');
    if (typeof toast === 'function') toast('✓ Diagnose kopiert');
  } catch(e) {
    if (typeof toast === 'function') toast('⚠ Kopieren fehlgeschlagen');
  }
  if (window.getSelection) window.getSelection().removeAllRanges();
}

function _downloadDiag() {
  var ta = document.getElementById('info-diag');
  if (!ta) return;
  var blob = new Blob([ta.value], { type: 'text/plain' });
  var url = URL.createObjectURL(blob);
  var a = document.createElement('a');
  a.href = url;
  a.download = 'dealpilot-diagnose.txt';
  document.body.appendChild(a);
  a.click();
  setTimeout(function() { URL.revokeObjectURL(url); a.remove(); }, 100);
}

window._renderInfoPane = _renderInfoPane;
window._copyDiag = _copyDiag;
window._downloadDiag = _downloadDiag;

// ═══════════════════════════════════════════════════════════════
// V63.21 — CSV-Komplettexport aller Objekte
// Format: Semikolon-getrennt, UTF-8 mit BOM (Excel-DE-kompatibel)
// Filename: DealPilot_Objekte_Export_<YYYY-MM-DD>.csv
// ═══════════════════════════════════════════════════════════════
async function _exportAllCSV() {
  if (typeof Plan !== 'undefined' && Plan.can && !Plan.can('export_csv')) { /* v495-gate */
    if (typeof toast === 'function') toast('Rohdatenexport (CSV/XLSX) ist im Pro-Plan enthalten.');
    else alert('Rohdatenexport (CSV/XLSX) ist im Pro-Plan enthalten.');
    return;
  }
  if (typeof getAllObjectsData !== 'function') {
    alert('Export nicht verfügbar (getAllObjectsData fehlt)');
    return;
  }

  function _csv(v) {
    if (v == null || v === undefined) return '';
    var s = String(v);
    // Semikolon, Anführungszeichen, Zeilenumbruch → quotieren
    if (/[;"\r\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  function _num(v) {
    if (v == null || v === '' || isNaN(v)) return '';
    // Deutsche Zahlen-Formatierung mit Komma als Dezimaltrennzeichen
    return String(v).replace('.', ',');
  }

  function _date(v) {
    if (!v) return '';
    try {
      var d = new Date(v);
      if (isNaN(d.getTime())) return v;
      return d.toLocaleDateString('de-DE');
    } catch(e) { return v; }
  }

  try {
    var btn = document.querySelector('button[onclick="_exportAllCSV()"]');
    if (btn) { btn.disabled = true; btn.textContent = 'Lade Objekte...'; }

    var objs = await getAllObjectsData();
    if (!objs || !objs.length) {
      alert('Keine Objekte zum Exportieren gefunden.');
      if (btn) { btn.disabled = false; btn.textContent = 'CSV-Export starten'; }
      return;
    }

    // Header
    var headers = [
      'Lfd_Nr', 'Bezeichnung', 'Strasse', 'PLZ', 'Ort',
      'Kaufpreis', 'KNK', 'Sanierung', 'Eigenkapital', 'Wohnflaeche_qm',
      'Miete_NKM_Monat', 'Miete_NKM_Jahr',
      'Cashflow_Monat', 'Cashflow_Jahr',
      'EK_Rendite_pct', 'Brutto_Mietrendite_pct', 'Netto_Mietrendite_pct',
      'DSCR', 'LTV_pct',
      'Deal_Score_klassisch', 'Investor_Deal_Score',
      'Status', 'Erstellt_am', 'Geaendert_am'
    ];

    var rows = [headers.map(_csv).join(';')];

    objs.forEach(function(o, idx) {
      var d = o.data || {};
      var k = o.kpis || {};
      var addr = d._addr || {};

      var ds_classic = (typeof DealScore !== 'undefined' && DealScore.compute) ?
                        Math.round((DealScore.compute(d).score || 0)) : '';
      var ds2 = (typeof DealScore2 !== 'undefined' && DealScore2.compute && typeof window._buildDeal2FromState === 'function') ?
                  '' : ''; // DS2 braucht Live-State, nicht aus rohen Daten

      var row = [
        d._seq_no || (idx + 1),
        o.name || 'Unbenannt',
        addr.street || '',
        addr.plz || '',
        addr.city || '',
        _num(d.kp || k.kp),
        _num(d.knk || k.knk),
        _num(d.san || k.san),
        _num(d.ek || k.ek),
        _num(d.wfl || k.wfl),
        _num(d.nkm || k.nkm),
        _num((d.nkm || k.nkm || 0) * 12),
        _num(k.cf_m || (k.cf_ns ? k.cf_ns / 12 : '')),
        _num(k.cf_ns),
        _num(k.ek_rend || k.ekr),
        _num(k.bmy || k.bmr),
        _num(k.nmy || k.nmr),
        _num(k.dscr),
        _num(k.ltv),
        ds_classic,
        ds2,
        d._status || 'aktiv',
        _date(o.created_at || d._created_at),
        _date(o.updated_at || d._updated_at)
      ];
      rows.push(row.map(_csv).join(';'));
    });

    // UTF-8 BOM + CSV-Content
    var bom = '\ufeff';
    var csv = bom + rows.join('\r\n');
    var blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    var url = URL.createObjectURL(blob);

    var today = new Date();
    var yyyy = today.getFullYear();
    var mm = String(today.getMonth() + 1).padStart(2, '0');
    var dd = String(today.getDate()).padStart(2, '0');
    var fname = 'DealPilot_Objekte_Export_' + yyyy + '-' + mm + '-' + dd + '.csv';

    var a = document.createElement('a');
    a.href = url;
    a.download = fname;
    document.body.appendChild(a);
    a.click();
    setTimeout(function() {
      URL.revokeObjectURL(url);
      a.remove();
    }, 200);

    if (typeof toast === 'function') toast('✓ ' + objs.length + ' Objekte als CSV exportiert');
    if (btn) { btn.disabled = false; btn.textContent = 'CSV-Export starten'; }
  } catch(e) {
    console.error('[CSV-Export V63.21]', e);
    alert('CSV-Export fehlgeschlagen: ' + (e.message || 'Unbekannt'));
    var btn2 = document.querySelector('button[onclick="_exportAllCSV()"]');
    if (btn2) { btn2.disabled = false; btn2.textContent = 'CSV-Export starten'; }
  }
}
window._exportAllCSV = _exportAllCSV;

// V63.22: Info-Tab Schnellzugriff — öffnet Impressum/Datenschutz und scrollt hin
function _openInfoLegal(which) {
  var sectionId = which === 'imp' ? 'info-section-imp' : 'info-section-ds';
  var section = document.getElementById(sectionId);
  if (!section) return;
  var title = section.querySelector('.info-section-title-collapsible');
  var content = title ? title.nextElementSibling : null;
  if (title && !title.classList.contains('open')) {
    title.classList.add('open');
    if (content) content.style.display = 'block';
  }
  // Scrollen
  setTimeout(function() {
    section.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, 50);
}
window._openInfoLegal = _openInfoLegal;

// V63.72: Workflow-Bar ein/ausblenden basierend auf Settings
// V76: Workflow-Bar wird IMMER ausgeblendet — Steps + Status sind in die Tab-Bar gewandert.
//      Setting-Toggle ist aus den Einstellungen entfernt; Funktion bleibt als No-Op-Stub
//      damit Aufrufer (ui.js) nicht crashen.
function applyWorkflowBarVisibility() {
  var bar = document.querySelector('.tabs-workflow-bar');
  if (bar) bar.style.display = 'none';
}
window.applyWorkflowBarVisibility = applyWorkflowBarVisibility;

// Beim Page-Load anwenden
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', applyWorkflowBarVisibility);
} else {
  applyWorkflowBarVisibility();
}

// ─────────────────────────────────────────────────────────────
// V63.80: 2FA-Sicherheit-Tab UI
// ─────────────────────────────────────────────────────────────
async function _renderTwoFactor() {
  var host = document.getElementById('sec-2fa-host');
  if (!host) return;

  // Im Local-Mode (kein API) → Hinweis
  if (typeof Auth === 'undefined' || !Auth.isApiMode || !Auth.isApiMode()) {
    host.innerHTML = '<div class="sec-2fa-empty">' +
      '<p>2FA ist nur im Server-Modus verfügbar (eingeloggter Account).</p>' +
      '<p class="muted" style="font-size:12px;margin-top:8px">Im lokalen Demo-Modus kein Login-Schutz nötig.</p>' +
    '</div>';
    return;
  }

  host.innerHTML = '<div class="sec-2fa-loading">Lade Status…</div>';

  try {
    var status = await _api2faStatus();
    if (status.enabled) {
      _render2faActive(host, status);
    } else {
      _render2faInactive(host);
    }
  } catch (e) {
    host.innerHTML = '<div class="sec-2fa-error">Status konnte nicht geladen werden: ' +
      _esc(e.message || 'Server-Fehler') + '</div>';
  }
}
window._renderTwoFactor = _renderTwoFactor;

function _render2faInactive(host) {
  host.innerHTML =
    '<div class="sec-2fa-card sec-2fa-inactive">' +
      '<div class="sec-2fa-row">' +
        '<div class="sec-2fa-icon-wrap">' + (window.Icons && Icons.shield ? Icons.shield({size:24}) : '🛡') + '</div>' +
        '<div class="sec-2fa-text">' +
          '<div class="sec-2fa-title">Zwei-Faktor-Authentifizierung ist NICHT aktiv</div>' +
          '<div class="sec-2fa-sub">Aktiviere 2FA, um deinen Account zusätzlich zum Passwort mit einem 6-stelligen Code aus deiner Authenticator-App zu schützen.</div>' +
        '</div>' +
      '</div>' +
      '<div class="sec-2fa-actions">' +
        '<button class="btn btn-gold" onclick="_2faStartSetup()">' +
          (window.Icons && Icons.shieldCheck ? Icons.shieldCheck({size:14}) : '') +
          ' 2FA jetzt aktivieren' +
        '</button>' +
      '</div>' +
    '</div>';
}

function _render2faActive(host, status) {
  var setupDate = status.setupAt ? new Date(status.setupAt).toLocaleDateString('de-DE') : '—';
  var codesLeft = status.recoveryCodesRemaining != null ? status.recoveryCodesRemaining : '?';
  var lowCodes = status.recoveryCodesRemaining != null && status.recoveryCodesRemaining <= 2;

  host.innerHTML =
    '<div class="sec-2fa-card sec-2fa-active">' +
      '<div class="sec-2fa-row">' +
        '<div class="sec-2fa-icon-wrap sec-2fa-icon-ok">' +
          (window.Icons && Icons.shieldCheck ? Icons.shieldCheck({size:24}) : '✓') +
        '</div>' +
        '<div class="sec-2fa-text">' +
          '<div class="sec-2fa-title">2FA ist aktiv</div>' +
          '<div class="sec-2fa-sub">Aktiviert am ' + setupDate + ' · ' +
            '<span class="' + (lowCodes ? 'sec-2fa-warn' : '') + '">' +
            codesLeft + ' ungenutzte Recovery-Codes' +
            '</span>' +
          '</div>' +
        '</div>' +
      '</div>' +
      (lowCodes ? '<div class="sec-2fa-warn-banner">⚠ Du hast nur noch ' + codesLeft + ' Recovery-Codes übrig. Generiere neue, bevor du den Zugang verlierst.</div>' : '') +
      '<div class="sec-2fa-actions">' +
        '<button class="btn btn-outline" onclick="_2faRegenerateCodes()">' +
          (window.Icons && Icons.refresh ? Icons.refresh({size:13}) : '') + ' Recovery-Codes neu generieren' +
        '</button>' +
        '<button class="btn btn-danger" onclick="_2faStartDisable()">' +
          (window.Icons && Icons.x ? Icons.x({size:13}) : '') + ' 2FA deaktivieren' +
        '</button>' +
      '</div>' +
    '</div>';
}

// ─────── Setup-Flow ───────
async function _2faStartSetup() {
  var host = document.getElementById('sec-2fa-host');
  if (!host) return;
  host.innerHTML = '<div class="sec-2fa-loading">Generiere QR-Code…</div>';

  try {
    var res = await _api2faSetup();
    host.innerHTML =
      '<div class="sec-2fa-card sec-2fa-setup">' +
        '<div class="sec-2fa-step-h">Schritt 1 von 2 — Authenticator-App einrichten</div>' +
        '<p class="sec-2fa-instructions">Scanne diesen QR-Code mit deiner Authenticator-App (Google Authenticator, Authy, 1Password, Microsoft Authenticator).</p>' +
        '<div class="sec-2fa-qr-wrap">' +
          '<img src="' + _esc(res.qrDataUrl) + '" alt="2FA QR-Code" class="sec-2fa-qr" />' +
        '</div>' +
        '<details class="sec-2fa-manual">' +
          '<summary>Kein QR-Scanner? Code manuell eingeben</summary>' +
          '<div class="sec-2fa-secret-box">' +
            '<code>' + _esc(res.secret) + '</code>' +
            '<button type="button" class="btn-mini" onclick="_2faCopySecret(this, \'' + _esc(res.secret) + '\')">Kopieren</button>' +
          '</div>' +
          '<div class="sec-2fa-issuer-hint">Issuer: DealPilot · Typ: Time-based (TOTP) · Algorithmus: SHA-1 · Stellen: 6</div>' +
        '</details>' +
        '<div class="sec-2fa-step-h" style="margin-top:24px">Schritt 2 von 2 — Code zur Bestätigung eingeben</div>' +
        '<p class="sec-2fa-instructions">Gib den 6-stelligen Code aus deiner App ein, um die Aktivierung abzuschließen.</p>' +
        '<div class="sec-2fa-code-row">' +
          '<input type="text" id="sec-2fa-confirm-code" maxlength="6" inputmode="numeric" pattern="[0-9]*" placeholder="000000" autocomplete="one-time-code" />' +
          '<button class="btn btn-gold" onclick="_2faConfirmSetup()">Bestätigen &amp; aktivieren</button>' +
        '</div>' +
        '<div class="sec-2fa-actions" style="margin-top:16px">' +
          '<button class="btn btn-outline" onclick="_renderTwoFactor()">Abbrechen</button>' +
        '</div>' +
      '</div>';
    setTimeout(function() {
      var inp = document.getElementById('sec-2fa-confirm-code');
      if (inp) inp.focus();
    }, 60);
  } catch (e) {
    host.innerHTML = '<div class="sec-2fa-error">Setup fehlgeschlagen: ' + _esc(e.message || 'Server-Fehler') + '</div>';
  }
}
window._2faStartSetup = _2faStartSetup;

async function _2faConfirmSetup() {
  var inp = document.getElementById('sec-2fa-confirm-code');
  if (!inp) return;
  var code = (inp.value || '').replace(/\s/g, '');
  if (!/^\d{6}$/.test(code)) {
    if (typeof toast === 'function') toast('Bitte 6-stelligen Code eingeben');
    inp.focus();
    return;
  }

  try {
    var res = await _api2faConfirm(code);
    if (res.success && res.recoveryCodes) {
      _render2faRecoveryCodes(res.recoveryCodes, /*isFirstSetup*/true);
    } else {
      if (typeof toast === 'function') toast('Aktivierung fehlgeschlagen');
    }
  } catch (e) {
    if (typeof toast === 'function') toast('✗ ' + (e.message || 'Code ungültig'));
    inp.value = '';
    inp.focus();
  }
}
window._2faConfirmSetup = _2faConfirmSetup;

function _render2faRecoveryCodes(codes, isFirstSetup) {
  var host = document.getElementById('sec-2fa-host');
  if (!host) return;
  var codesText = codes.join('\n');
  host.innerHTML =
    '<div class="sec-2fa-card sec-2fa-recovery">' +
      '<div class="sec-2fa-step-h">' +
        (isFirstSetup ? '✓ 2FA aktiviert — Speichere deine Recovery-Codes' : 'Neue Recovery-Codes') +
      '</div>' +
      '<div class="sec-2fa-recovery-warn">' +
        '<strong>Wichtig:</strong> Diese Codes werden NUR EINMAL angezeigt. Speichere sie an einem sicheren Ort (Passwort-Manager, ausgedruckt im Tresor). ' +
        'Mit jedem dieser Codes kannst du dich einmalig anmelden, falls du den Zugriff auf deine Authenticator-App verlierst.' +
      '</div>' +
      '<div class="sec-2fa-recovery-codes">' +
        '<textarea id="sec-2fa-recovery-text" readonly rows="4">' + _esc(codesText) + '</textarea>' +
        '<div class="sec-2fa-recovery-actions">' +
          '<button class="btn btn-gold" onclick="_2faCopyCodes()">' +
            (window.Icons && Icons.copy ? Icons.copy({size:13}) : '') + ' Alle Codes kopieren' +
          '</button>' +
          '<button class="btn btn-outline" onclick="_2faSelectCodes()">Alles markieren</button>' +
        '</div>' +
      '</div>' +
      '<label class="sec-2fa-confirm-saved">' +
        '<input type="checkbox" id="sec-2fa-saved-cb" /> ' +
        'Ich habe die Codes sicher gespeichert' +
      '</label>' +
      '<div class="sec-2fa-actions">' +
        '<button class="btn btn-primary" id="sec-2fa-done-btn" disabled onclick="_renderTwoFactor()">Fertig</button>' +
      '</div>' +
    '</div>';
  // Done-Button erst aktivieren wenn Checkbox gesetzt
  setTimeout(function() {
    var cb = document.getElementById('sec-2fa-saved-cb');
    var btn = document.getElementById('sec-2fa-done-btn');
    if (cb && btn) {
      cb.addEventListener('change', function() { btn.disabled = !cb.checked; });
    }
  }, 60);
}

function _2faCopyCodes() {
  var ta = document.getElementById('sec-2fa-recovery-text');
  if (!ta) return;
  ta.select(); ta.setSelectionRange(0, 99999);
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(ta.value).then(function() {
        if (typeof toast === 'function') toast('✓ Codes in Zwischenablage kopiert');
      });
    } else {
      document.execCommand('copy');
      if (typeof toast === 'function') toast('✓ Codes kopiert');
    }
  } catch (e) {
    if (typeof toast === 'function') toast('Kopieren fehlgeschlagen — bitte manuell markieren');
  }
}
window._2faCopyCodes = _2faCopyCodes;

function _2faSelectCodes() {
  var ta = document.getElementById('sec-2fa-recovery-text');
  if (ta) { ta.focus(); ta.select(); ta.setSelectionRange(0, 99999); }
}
window._2faSelectCodes = _2faSelectCodes;

function _2faCopySecret(btn, secret) {
  try {
    navigator.clipboard.writeText(secret);
    btn.textContent = '✓ kopiert';
    setTimeout(function() { btn.textContent = 'Kopieren'; }, 1500);
  } catch (e) {}
}
window._2faCopySecret = _2faCopySecret;

// ─────── Disable-Flow ───────
function _2faStartDisable() {
  var host = document.getElementById('sec-2fa-host');
  if (!host) return;
  host.innerHTML =
    '<div class="sec-2fa-card sec-2fa-disable">' +
      '<div class="sec-2fa-step-h" style="color:#E47A7A">2FA deaktivieren</div>' +
      '<p class="sec-2fa-instructions">Zur Bestätigung benötigen wir deinen aktuellen 6-stelligen Code aus der Authenticator-App.</p>' +
      '<div class="sec-2fa-code-row">' +
        '<input type="text" id="sec-2fa-disable-code" maxlength="6" inputmode="numeric" pattern="[0-9]*" placeholder="000000" autocomplete="one-time-code" />' +
        '<button class="btn btn-danger" onclick="_2faConfirmDisable()">2FA deaktivieren</button>' +
      '</div>' +
      '<div class="sec-2fa-actions" style="margin-top:16px">' +
        '<button class="btn btn-outline" onclick="_renderTwoFactor()">Abbrechen</button>' +
      '</div>' +
    '</div>';
  setTimeout(function() {
    var inp = document.getElementById('sec-2fa-disable-code');
    if (inp) inp.focus();
  }, 60);
}
window._2faStartDisable = _2faStartDisable;

async function _2faConfirmDisable() {
  var inp = document.getElementById('sec-2fa-disable-code');
  if (!inp) return;
  var code = (inp.value || '').replace(/\s/g, '');
  if (!/^\d{6}$/.test(code)) {
    if (typeof toast === 'function') toast('Bitte 6-stelligen Code eingeben');
    return;
  }
  try {
    await _api2faDisable(code);
    if (typeof toast === 'function') toast('✓ 2FA deaktiviert');
    _renderTwoFactor();
  } catch (e) {
    if (typeof toast === 'function') toast('✗ ' + (e.message || 'Code ungültig'));
    inp.value = '';
    inp.focus();
  }
}
window._2faConfirmDisable = _2faConfirmDisable;

// ─────── Recovery-Codes neu generieren ───────
async function _2faRegenerateCodes() {
  // Mini-Modal in der Karte: Code eingeben + bestätigen
  var host = document.getElementById('sec-2fa-host');
  if (!host) return;
  var prev = host.innerHTML;
  host.innerHTML =
    '<div class="sec-2fa-card sec-2fa-disable">' +
      '<div class="sec-2fa-step-h">Recovery-Codes neu generieren</div>' +
      '<p class="sec-2fa-instructions">Zur Bestätigung den aktuellen 6-stelligen Code aus deiner Authenticator-App eingeben. Die alten Codes werden ungültig.</p>' +
      '<div class="sec-2fa-code-row">' +
        '<input type="text" id="sec-2fa-regen-code" maxlength="6" inputmode="numeric" pattern="[0-9]*" placeholder="000000" autocomplete="one-time-code" />' +
        '<button class="btn btn-gold" onclick="_2faDoRegenerate()">Neue Codes generieren</button>' +
      '</div>' +
      '<div class="sec-2fa-actions" style="margin-top:16px">' +
        '<button class="btn btn-outline" onclick="_renderTwoFactor()">Abbrechen</button>' +
      '</div>' +
    '</div>';
  setTimeout(function() {
    var inp = document.getElementById('sec-2fa-regen-code');
    if (inp) inp.focus();
  }, 60);
}
window._2faRegenerateCodes = _2faRegenerateCodes;

async function _2faDoRegenerate() {
  var inp = document.getElementById('sec-2fa-regen-code');
  if (!inp) return;
  var code = (inp.value || '').replace(/\s/g, '');
  if (!/^\d{6}$/.test(code)) {
    if (typeof toast === 'function') toast('Bitte 6-stelligen Code eingeben');
    return;
  }
  try {
    var res = await _api2faRegenerateCodes(code);
    if (res.recoveryCodes) {
      _render2faRecoveryCodes(res.recoveryCodes, /*isFirstSetup*/false);
    }
  } catch (e) {
    if (typeof toast === 'function') toast('✗ ' + (e.message || 'Code ungültig'));
    inp.value = '';
    inp.focus();
  }
}
window._2faDoRegenerate = _2faDoRegenerate;

// ─────── API-Wrapper ───────
// V63.81: nutzt denselben API-Base wie Auth.apiCall — meta-tag oder window.JI_API_BASE
function _api2faBase() {
  var token = localStorage.getItem('ji_token');
  if (!token) throw new Error('Nicht eingeloggt');
  var base = window.JI_API_BASE;
  if (!base) {
    var meta = document.querySelector('meta[name="ji-api-base"]');
    if (meta && meta.content) base = meta.content;
  }
  if (!base) throw new Error('API-Base nicht konfiguriert');
  return { base: base, token: token };
}

async function _api2faStatus() {
  var c = _api2faBase();
  var r = await fetch(c.base + '/auth/2fa/status', {
    headers: { 'Authorization': 'Bearer ' + c.token }
  });
  if (!r.ok) {
    var j = {};
    try { j = await r.json(); } catch (e) {}
    throw new Error(j.error || ('Status ' + r.status));
  }
  return r.json();
}
async function _api2faSetup() {
  var c = _api2faBase();
  var r = await fetch(c.base + '/auth/2fa/setup', {
    method: 'POST',
    headers: { 'Authorization': 'Bearer ' + c.token, 'Content-Type': 'application/json' },
    body: '{}'
  });
  var j = await r.json();
  if (!r.ok) throw new Error(j.error || 'Setup-Anfrage fehlgeschlagen');
  return j;
}
async function _api2faConfirm(code) {
  var c = _api2faBase();
  var r = await fetch(c.base + '/auth/2fa/confirm', {
    method: 'POST',
    headers: { 'Authorization': 'Bearer ' + c.token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ code: code })
  });
  var j = await r.json();
  if (!r.ok) throw new Error(j.error || 'Bestätigung fehlgeschlagen');
  return j;
}
async function _api2faDisable(code) {
  var c = _api2faBase();
  var r = await fetch(c.base + '/auth/2fa/disable', {
    method: 'POST',
    headers: { 'Authorization': 'Bearer ' + c.token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ code: code })
  });
  var j = await r.json();
  if (!r.ok) throw new Error(j.error || 'Deaktivierung fehlgeschlagen');
  return j;
}
async function _api2faRegenerateCodes(code) {
  var c = _api2faBase();
  var r = await fetch(c.base + '/auth/2fa/regenerate-codes', {
    method: 'POST',
    headers: { 'Authorization': 'Bearer ' + c.token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ code: code })
  });
  var j = await r.json();
  if (!r.ok) throw new Error(j.error || 'Regenerierung fehlgeschlagen');
  return j;
}

/* v836-removed-v212: toter V212-Collapse-Toggle-Block entfernt (renderV212CollapseToggle nie aufgerufen; aktive Version = V213) */

/* === V213 collapse-toggle helpers (global) START === */
function _v213IsChecked() {
  try {
    var s = JSON.parse(localStorage.getItem('dp_user_settings') || '{}');
    return (typeof s.collapseMarketCards === 'boolean') ? s.collapseMarketCards : true;
  } catch(e) { return true; }
}
function _v213OnToggleChange(cb) {
  try {
    var s = JSON.parse(localStorage.getItem('dp_user_settings') || '{}');
    s.collapseMarketCards = cb.checked;
    localStorage.setItem('dp_user_settings', JSON.stringify(s));
    if (window.CollapsibleCards && window.CollapsibleCards.applyDefaultFromSettings) {
      window.CollapsibleCards.applyDefaultFromSettings(cb.checked);
    }
  } catch(e) {}
}
function _v213ResetCards() {
  if (window.CollapsibleCards && window.CollapsibleCards.resetAllOverrides) {
    window.CollapsibleCards.resetAllOverrides();
  }
}
/* === V213 collapse-toggle helpers (global) END === */


// ═══════════════════════════════════════════════════════════════════
// V257-06 BgMode — Hintergrund-Modus (Weiss/Creme, Default: Weiss)
// ═══════════════════════════════════════════════════════════════════
(function() {
  function getMode() {
    try {
      var s = JSON.parse(localStorage.getItem('dp_user_settings') || '{}');
      return s.bg_mode || 'white';
    } catch(e) { return 'white'; }
  }
  function setMode(mode) {
    if (['white','cream'].indexOf(mode) === -1) return;
    var s = {};
    try { s = JSON.parse(localStorage.getItem('dp_user_settings') || '{}'); } catch(e) {}
    s.bg_mode = mode;
    localStorage.setItem('dp_user_settings', JSON.stringify(s));
    document.documentElement.setAttribute('data-bg', mode);
    document.querySelectorAll('.dp-bg-option').forEach(function(el) {
      el.classList.toggle('active', el.getAttribute('data-bg') === mode);
    });
    if (typeof toast === 'function') {
      toast('Hintergrund: ' + (mode === 'white' ? 'Weiss' : 'Creme'));
    }
  }
  function renderToggleHtml() {
    var modes = [
      { key: 'white', label: 'Weiss (Standard)' },
      { key: 'cream', label: 'Creme' }
    ];
    var current = getMode();
    return '<div class="dp-bg-toggle-wrap">' +
      '<div class="dp-bg-toggle-title">Hintergrund</div>' +
      '<div class="dp-bg-toggle-desc">Wähle das visuelle Theme der App.</div>' +
      '<div class="dp-bg-toggle">' +
      modes.map(function(m) {
        return '<div class="dp-bg-option' + (m.key === current ? ' active' : '') + '" ' +
               'data-bg="' + m.key + '" ' +
               'onclick="DealPilotBgMode.set(\'' + m.key + '\')">' +
               '<span class="dp-bg-option-preview"></span>' +
               '<span>' + m.label + '</span>' +
               '</div>';
      }).join('') +
      '</div></div>';
  }
  window.DealPilotBgMode = {
    get: getMode,
    set: setMode,
    renderToggle: renderToggleHtml
  };
  document.documentElement.setAttribute('data-bg', getMode());
})();

/* V275.1-2fa-fix: Robuster 2FA-Render-Trigger mit Polling und Error-Display */
(function() {
  'use strict';
  var pollHandle = null;
  var pollCount = 0;
  var renderAttempted = false;

  function _doRender() {
    var host = document.getElementById('sec-2fa-host');
    if (!host) return false;
    if (typeof window._renderTwoFactor !== 'function') return false;
    // Schon gerendert? (nicht mehr im Loading-State)
    var loading = host.querySelector('.sec-2fa-loading');
    if (!loading && host.innerHTML.trim()) return true;

    renderAttempted = true;
    Promise.resolve(window._renderTwoFactor()).then(function() {
      // Verify: nach Render sollte Loading weg sein, sonst Fehler anzeigen
      setTimeout(function() {
        var h = document.getElementById('sec-2fa-host');
        if (!h) return;
        var stillLoading = h.querySelector('.sec-2fa-loading');
        if (stillLoading) {
          // Render hat nichts gemacht - zeige Diagnose-Info
          h.innerHTML =
            '<div style="padding:14px;border:1px solid #e0c060;background:#fff8e0;border-radius:8px">' +
              '<strong>2FA-Status konnte nicht geladen werden.</strong><br>' +
              '<span style="color:var(--muted);font-size:13px">Bitte Seite neu laden (Strg+F5) und erneut versuchen. Falls das Problem weiter besteht, melde dich beim Support.</span>' +
              '<div style="margin-top:10px"><button class="btn btn-sm btn-outline" onclick="window._renderTwoFactor && window._renderTwoFactor()">Erneut versuchen</button></div>' +
            '</div>';
        }
      }, 800);
    }).catch(function(err) {
      var h = document.getElementById('sec-2fa-host');
      if (h) {
        h.innerHTML =
          '<div style="padding:14px;border:1px solid #B8625C;background:#fef0ef;border-radius:8px;color:#8B3A33">' +
            '<strong>2FA-Fehler:</strong> ' + (err && err.message ? err.message : 'Unbekannter Fehler') +
            '<div style="margin-top:10px"><button class="btn btn-sm btn-outline" onclick="window._renderTwoFactor && window._renderTwoFactor()">Erneut versuchen</button></div>' +
          '</div>';
      }
      console.error('[V275.1-2fa] Render-Fehler:', err);
    });
    return true;
  }

  function _startPolling() {
    pollCount = 0;
    renderAttempted = false;
    if (pollHandle) clearInterval(pollHandle);
    pollHandle = setInterval(function() {
      pollCount++;
      if (_doRender() || pollCount > 30) {
        clearInterval(pollHandle);
        pollHandle = null;
      }
    }, 200);
  }

  document.addEventListener('click', function(e) {
    var t = e.target;
    if (!t || !t.closest) return;
    if (t.closest('[onclick*="openSettings"]')) {
      _startPolling();
    }
    if (t.closest('.st-tab[data-tab="account"]')) {
      _startPolling();
    }
  }, true);

  // Auch beim Window-Load (falls Modal direkt sichtbar ist)
  if (document.readyState === 'complete') {
    setTimeout(_startPolling, 500);
  } else {
    window.addEventListener('load', function() {
      setTimeout(_startPolling, 500);
    });
  }
})();



/* v648-mb-theme: Marktbericht Hell/Dunkel (localStorage dp_mb_theme) */
function _mbThemePref(){ try{ var t=localStorage.getItem('dp_mb_theme'); if(t==='dark'||t==='light') return t; }catch(e){} return 'light'; }
function _applyMbThemeBtns(t){ var sw=document.getElementById('mb-theme-switch'); if(sw){ sw.querySelectorAll('button').forEach(function(b){ b.classList.toggle('active', b.getAttribute('data-mbth')===t); }); } }
function _setMbTheme(t){ if(t!=='dark') t='light'; try{ localStorage.setItem('dp_mb_theme', t); }catch(e){} _applyMbThemeBtns(t); if(typeof toast==='function') toast('Marktbericht-Design gespeichert \u2014 beim n\u00e4chsten \u00d6ffnen aktiv'); }
function _setMbThemeLight(){ _setMbTheme('light'); }
function _setMbThemeDark(){ _setMbTheme('dark'); }
try{ window._mbThemePref=_mbThemePref; window._setMbTheme=_setMbTheme; window._setMbThemeLight=_setMbThemeLight; window._setMbThemeDark=_setMbThemeDark; }catch(e){}
/* v835-inline-cleanup */
/* v837-emoji-svg: Section-Emojis durch SVG ersetzt (6 Stellen) */
/* v838-copilot-label: KI-Tab -> Co-Pilot (KI) */
/* v838b-info-tab: Impressum-Button raus + Emojis -> SVG */


/* v875-dpsh-toggle: Anzeige-Praeferenz sofort anwenden + lokal speichern */
window._qbAvmSrcSet = function (sel) { try { localStorage.setItem('dp_qb_avm_src', (sel && sel.value) || 'konsens'); } catch (e) {} }; /* v893e-src */
window._exportPhotosToggle = function (cb) { /* v893r-exportphotos */
  try { localStorage.setItem('dp_export_photos', cb.checked ? '1' : '0'); } catch (e) {}
};
/* start-wahl-2 · Schalter Marktpreisindikation im Quick-Check (dp_qc_mpi_auto, am Konto über vorgaben-sync.js) */
window._dpQcMpiAuto = function (cb) { try { localStorage.setItem('dp_qc_mpi_auto', cb && cb.checked ? '1' : '0'); } catch (e) {} };
/* v6130 · Schalter Marktpreisindikation bei Akquise-Exposés (dp_akquise_mpi_auto, Vorgabe aus, am Konto über vorgaben-sync.js) */
window._dpAkquiseMpiAuto = function (cb) { try { localStorage.setItem('dp_akquise_mpi_auto', cb && cb.checked ? '1' : '0'); } catch (e) {} };
window._dpshMinToggle = function (cb) { /* v893o-nostub: nur sauberer Collapse wie der manuelle Chevron */
  try { localStorage.setItem('dp_dpsh_min', cb.checked ? '1' : '0'); } catch (e) {}
  try {
    var card = document.getElementById('kpi-eval-card');
    if (card) card.classList.toggle('dpsh-collapsed', !!cb.checked);
  } catch (e) {}
};

/* === v922-display-handlers === */
(function(){
  function LS(k,v){ try{ if(v===undefined) return localStorage.getItem(k); localStorage.setItem(k,v); }catch(e){ return null; } }
  function RM(k){ try{ localStorage.removeItem(k); }catch(e){} }
  var FONTS={ inter:"'Inter',system-ui,sans-serif", grotesk:"'Space Grotesk','Inter',sans-serif",
    serif:"'Cormorant Garamond',Georgia,serif", poppins:"'Poppins','Inter',sans-serif",
    nunito:"'Nunito','Inter',sans-serif", georgia:"Georgia,'Times New Roman',serif",
    system:"system-ui,-apple-system,'Segoe UI',Roboto,sans-serif" };
  var D={ card:'#F6F2E9', hdr:'#EAE4D6', side:'#EAE4D6', text:'#1A1A1A' };

  function _ci(fn,val){ return '<input type="color" value="'+val+'" onchange="'+fn+'(this.value)" style="width:46px;height:32px;border:1px solid var(--border,#E0DBD3);border-radius:8px;background:none;cursor:pointer;vertical-align:middle;margin-left:4px">'; }
  function _row(id,arr,fn,attr){ return '<div class="dp-swatch-row" id="'+id+'">'+arr.map(function(h){return '<button type="button" class="dp-swatch" '+attr+'="'+h+'" style="background:'+h+'" onclick="'+fn+'(\''+h+'\')"></button>';}).join('')+'</div>'; }

  window._dpBrandBlock=function(free){
    var o='';
    o+='<hr class="dvd"><h3 class="set-section-h">Akzentfarbe</h3>';
    o+=_row('dp-accent-sw',['#C9A84C','#2F6FED','#3FA56C','#B8625C','#7C5CBF','#1A1A1A'],'_dpDispAccent','data-acc');
    o+='<div style="margin-top:9px">'+(free?('<label class="hint" style="margin:0">Eigene Farbe:</label>'+_ci('_dpDispAccent','#C9A84C')):'<span class="hint">\uD83D\uDD12 Freie Farbwahl im Pro-/Partner-Plan.</span>')+'</div>';
    o+='<hr class="dvd"><h3 class="set-section-h">Karten-Farbe <span class="hint" style="font-weight:400">(Hell)</span></h3>';
    o+=_row('dp-card-sw',['#F6F2E9','#FBF8F0','#FFFFFF','#F1EBDD','#EFEADE','#F6F6F4'],'_dpDispCard','data-card');
    if(free) o+='<div style="margin-top:9px"><label class="hint" style="margin:0">Eigene Farbe:</label>'+_ci('_dpDispCard','#F6F2E9')+'</div>';
    if(free){
      o+='<hr class="dvd"><h3 class="set-section-h">Header-Hintergrund <span class="hint" style="font-weight:400">(Hell)</span></h3>';
      o+=_row('dp-hdr-sw',['#EAE4D6','#F1ECE0','#E4DED0','#FFFFFF','#2A2727','#111111'],'_dpDispHeader','data-hdr');
      o+='<div style="margin-top:9px"><label class="hint" style="margin:0">Eigene Farbe:</label>'+_ci('_dpDispHeader','#EAE4D6')+'</div>';
      o+='<hr class="dvd"><h3 class="set-section-h">Men\u00fc-Hintergrund <span class="hint" style="font-weight:400">(Hell)</span></h3>';
      o+=_row('dp-side-sw',['#EAE4D6','#F1ECE0','#E4DED0','#FFFFFF','#2A2727','#111111'],'_dpDispSide','data-side');
      o+='<div style="margin-top:9px"><label class="hint" style="margin:0">Eigene Farbe:</label>'+_ci('_dpDispSide','#EAE4D6')+'</div>';
      o+='<hr class="dvd"><h3 class="set-section-h">Textfarbe <span class="hint" style="font-weight:400">(Hell)</span></h3>';
      o+=_row('dp-text-sw',['#1A1A1A','#2A2727','#3A3A3A','#5F5C55','#FFFFFF'],'_dpDispText','data-text');
      o+='<div style="margin-top:9px"><label class="hint" style="margin:0">Eigene Farbe:</label>'+_ci('_dpDispText','#1A1A1A')+'</div>';
    } else {
      o+='<hr class="dvd"><p class="hint">\uD83D\uDD12 Header-/Men\u00fc-/Textfarbe &amp; volles Branding im <strong>Pro</strong>- oder <strong>Partner</strong>-Plan.</p>';
    }
    return o;
  };

  window._dpDispSkin=function(s){ var hell=(s==='hell'); document.body.classList.toggle('dp-chrome-hell',hell); LS('dp_chrome_hell',hell?'1':'0'); _swapLogo(hell); _dpDispRefresh(); };
  window._dpDispAccent=function(h){ try{ if(window.DealPilotConfig&&DealPilotConfig.branding&&DealPilotConfig.branding.setTheme) DealPilotConfig.branding.setTheme({accent:h}); }catch(e){} LS('dp_accent_ui',h); _dpDispRefresh(); };
  window._dpDispCard=function(h){ document.body.style.setProperty('--dp-card',h); LS('dp_card_ui',h); _dpDispRefresh(); };
  window._dpDispHeader=function(h){ document.body.style.setProperty('--dp-header-bg',h); LS('dp_hdr_ui',h); _dpDispRefresh(); };
  window._dpDispSide=function(h){ document.body.style.setProperty('--dp-side-bg',h); LS('dp_side_ui',h); _dpDispRefresh(); };
  window._dpDispText=function(h){ document.body.style.setProperty('--dp-text',h); LS('dp_text_ui',h); _dpDispRefresh(); };
  window._dpDispFont=function(f){ document.body.style.setProperty('--dp-font',FONTS[f]||FONTS.inter); LS('dp_font_ui',f); _dpDispRefresh(); };
  window._dpDispSize=function(z){ document.documentElement.style.setProperty('--dp-zoom',z); LS('dp_zoom_ui',z); _dpDispRefresh(); };
  window._dpDispReset=function(){
    ['dp_chrome_hell','dp_accent_ui','dp_card_ui','dp_hdr_ui','dp_side_ui','dp_text_ui','dp_font_ui','dp_zoom_ui'].forEach(RM);
    document.body.classList.remove('dp-chrome-hell'); _swapLogo(false);
    ['--dp-card','--dp-header-bg','--dp-side-bg','--dp-text','--dp-font'].forEach(function(v){document.body.style.removeProperty(v);});
    document.documentElement.style.removeProperty('--dp-zoom');
    try{ if(window.DealPilotConfig&&DealPilotConfig.branding) DealPilotConfig.branding.setTheme({accent:'#C9A84C'}); }catch(e){}
    _dpDispRefresh(); try{ if(typeof toast==='function') toast('Darstellung zur\u00fcckgesetzt'); }catch(e){}
  };
  function _swapLogo(hell){ try{ var l=document.querySelector('.app-logo-simple-sidebar'); if(!l)return; if(!l.getAttribute('data-logo-dark')) l.setAttribute('data-logo-dark',l.getAttribute('src')||''); l.setAttribute('src','assets/dealpilot-wortmarke.png'); /* v1079-LOGO: kein Tausch mehr noetig */ }catch(e){} }
  function _mark(sel,attr,val){ var w=document.querySelector(sel); if(!w)return; w.querySelectorAll('button').forEach(function(b){ b.classList.toggle('active', b.getAttribute(attr)===String(val)); }); }
  function _msw(sel,attr,val){ var w=document.querySelector(sel); if(!w)return; w.querySelectorAll('.dp-swatch').forEach(function(b){ b.classList.toggle('active',(b.getAttribute(attr)||'').toLowerCase()===String(val||'').toLowerCase()); }); }
  window._dpDispRefresh=function(){ try{
    _mark('#dp-skin-switch','data-dpskin', document.body.classList.contains('dp-chrome-hell')?'hell':'obsidian');
    _mark('#dp-font-switch','data-font', LS('dp_font_ui')||'inter');
    _mark('#dp-size-switch','data-size', LS('dp_zoom_ui')||'1');
    _msw('#dp-accent-sw','data-acc', LS('dp_accent_ui'));
    _msw('#dp-card-sw','data-card', LS('dp_card_ui')||D.card);
    _msw('#dp-hdr-sw','data-hdr', LS('dp_hdr_ui')||D.hdr);
    _msw('#dp-side-sw','data-side', LS('dp_side_ui')||D.side);
    _msw('#dp-text-sw','data-text', LS('dp_text_ui')||D.text);
  }catch(e){} };
  function boot(){ try{
    if(LS('dp_chrome_hell')==='1'){ document.body.classList.add('dp-chrome-hell'); _swapLogo(true); }
    var m={dp_card_ui:'--dp-card',dp_hdr_ui:'--dp-header-bg',dp_side_ui:'--dp-side-bg',dp_text_ui:'--dp-text'};
    Object.keys(m).forEach(function(k){ var v=LS(k); if(v) document.body.style.setProperty(m[k],v); });
    var f=LS('dp_font_ui'); if(f) document.body.style.setProperty('--dp-font',FONTS[f]||FONTS.inter);
    var z=LS('dp_zoom_ui'); if(z) document.documentElement.style.setProperty('--dp-zoom',z);
    var a=LS('dp_accent_ui'); if(a){ try{ if(window.DealPilotConfig&&DealPilotConfig.branding) DealPilotConfig.branding.setTheme({accent:a}); }catch(e){} }
  }catch(e){} }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',boot); else boot();
  try{ document.addEventListener('click',function(e){ var t=e.target.closest&&e.target.closest('[data-tab="darstellung"]'); if(t) setTimeout(window._dpDispRefresh,60); }); }catch(e){}
})();
/* === /v922-display-handlers === */

/* === v924-toolbar === */
(function(){
  function LS(k,v){ try{ if(v===undefined) return localStorage.getItem(k); localStorage.setItem(k,v); }catch(e){ return null; } }
  function lum(hex){ try{ var h=hex.replace('#',''); if(h.length===3)h=h.replace(/(.)/g,'$1$1'); var r=parseInt(h.substr(0,2),16),g=parseInt(h.substr(2,2),16),b=parseInt(h.substr(4,2),16); return (0.299*r+0.587*g+0.114*b)/255; }catch(e){ return 1; } }
  function _swapLogoByHeader(hdr){ try{ var l=document.querySelector('.app-logo-simple-sidebar'); if(!l)return;
      if(!l.getAttribute('data-logo-dark')) l.setAttribute('data-logo-dark', l.getAttribute('src')||'');
      var dark=(lum(hdr||'#EAE4D6')<0.5);
      l.setAttribute('src', 'assets/dealpilot-wortmarke.png'); /* v1079-LOGO */ }catch(e){} }
  window._dpDispHeader=function(h){ document.body.style.setProperty('--dp-header-bg',h); LS('dp_hdr_ui',h); _swapLogoByHeader(h); };
  window._dpDispSide  =function(h){ document.body.style.setProperty('--dp-side-bg',h);   LS('dp_side_ui',h); };
  window._dpDispKpi   =function(h){ document.body.style.setProperty('--dp-kpi-card',h);  LS('dp_kpi_ui',h); };
  window._dpDispObj   =function(h){ document.body.style.setProperty('--dp-obj-card',h);  LS('dp_obj_ui',h); };
  window._dpDispHero  =function(h){ document.body.style.setProperty('--dp-hero-card',h); LS('dp_hero_ui',h); };
  window._dpDispHdr=function(m){ var c=(m==='compact'); document.body.classList.toggle('dp-hdr-compact',c); LS('dp_hdr_compact',c?'1':'0');
    try{ document.querySelectorAll('#dp-hdr-sz [data-hs]').forEach(function(b){b.classList.toggle('active',b.getAttribute('data-hs')===m);}); }catch(e){} };

  function ci(fn,ls,def,label){ return '<label class="dp-tb-row"><span>'+label+'</span><input type="color" value="'+(LS(ls)||def)+'" oninput="'+fn+'(this.value)"></label>'; }
  function panelHtml(){
    var free=false; try{var k=DealPilotConfig.pricing.currentKey(); free=(k==='pro'||k==='partner');}catch(e){}
    var h='';
    h+=(window._dpResBlock?_dpResBlock():''); /*W20-reshook: Umschalter "Mich / Meine Mandanten",
        nur fuer Partner. Gleiches Muster wie _dpLogoBlock (v927) — das Panel bleibt
        unangetastet, der Anbau kommt von aussen. */
    h+='<div class="dp-tb-sec"><b>Modus</b><div class="dp-tt-mode-toggle"><button class="dp-tt-mode-btn" onclick="_dpDispSkin(\'obsidian\')">Dunkel</button><button class="dp-tt-mode-btn" onclick="_dpDispSkin(\'hell\')">Hell</button></div></div>';
    h+='<div class="dp-tb-sec"><b>Header-H\u00f6he</b><div class="dp-tt-mode-toggle" id="dp-hdr-sz"><button class="dp-tt-mode-btn" data-hs="compact" onclick="_dpDispHdr(\'compact\')">Kompakt</button><button class="dp-tt-mode-btn" data-hs="normal" onclick="_dpDispHdr(\'normal\')">Normal</button></div></div>';
    h+='<div class="dp-tb-sec"><b>Chrome (Hell)</b>';
    h+=ci('_dpDispHeader','dp_hdr_ui','#EAE4D6','Header + Logo');
    h+=ci('_dpDispSide','dp_side_ui','#EAE4D6','Men\u00fc + Band');
    h+=ci('_dpDispText','dp_text_ui','#1A1A1A','Text');
    h+='</div>';
    h+='<div class="dp-tb-sec"><b>Karten</b>';
    h+=ci('_dpDispHero','dp_hero_ui','#C9A84C','Score (Gold)');
    h+=ci('_dpDispKpi','dp_kpi_ui','#F6F2E9','KPI oben');
    h+=ci('_dpDispObj','dp_obj_ui','#F6F2E9','Objektkarten');
    h+='</div>';
    if(free){ h+='<div class="dp-tb-sec"><b>Akzent</b>'+ci('_dpDispAccent','dp_accent_ui','#C9A84C','Akzentfarbe')+'</div>'; }
    h+='<div class="dp-tb-sec"><b>Schrift</b><div class="dp-tt-mode-toggle" style="flex-wrap:wrap"><button class="dp-tt-mode-btn" onclick="_dpDispFont(\'inter\')">Inter</button><button class="dp-tt-mode-btn" onclick="_dpDispFont(\'grotesk\')">Grotesk</button><button class="dp-tt-mode-btn" onclick="_dpDispFont(\'serif\')">Serif</button><button class="dp-tt-mode-btn" onclick="_dpDispFont(\'system\')">System</button></div>';
    h+='<div class="dp-tt-mode-toggle" style="margin-top:6px"><button class="dp-tt-mode-btn" onclick="_dpDispSize(\'0.92\')">A-</button><button class="dp-tt-mode-btn" onclick="_dpDispSize(\'1\')">A</button><button class="dp-tt-mode-btn" onclick="_dpDispSize(\'1.08\')">A+</button></div></div>';
    h+=(window._dpLogoBlock?_dpLogoBlock():''); /*v927-logo-inject*/
    h+=(window._dpResSave?_dpResSave():''); /*W20-reshook*/
    h+='<div class="dp-tb-sec"><button class="btn btn-sm btn-ghost" style="width:100%" onclick="_dpDispReset()">Zur\u00fccksetzen</button></div>';
    return h;
  }
  function ce(t,c,html){var e=document.createElement(t);if(c)e.className=c;if(html!=null)e.innerHTML=html;return e;}
  /* v1100: fuehrt jetzt zum neuen Panel. Das alte wird nicht mehr gebaut,
     ein Aufruf liefe sonst ins Leere. Rueckfall auf das alte Verhalten,
     falls ui-varianten.js einmal nicht geladen ist. */
  window._dpOpenToolbar=function(){
    try{ if(window.DealPilotUiVarianten && DealPilotUiVarianten.open){ DealPilotUiVarianten.open(); return; } }catch(e){}
    var p=document.getElementById('dp-tb-panel'); if(p){ p.classList.add('open'); }
  };
  function build(){
    if(document.getElementById('dp-tb-fab')) return;
    var fab=ce('button','dp-tb-fab'); fab.id='dp-tb-fab'; fab.title='Darstellung';
    fab.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="13.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="10.5" r="2.5"/><circle cx="8.5" cy="7.5" r="2.5"/><circle cx="6.5" cy="12.5" r="2.5"/><path d="M12 2a10 10 0 1 0 0 20c1.1 0 2-.9 2-2 0-.5-.2-1-.5-1.3-.3-.4-.5-.8-.5-1.2 0-1.1.9-2 2-2h2.3A4.2 4.2 0 0 0 22 11.5 10 10 0 0 0 12 2z"/></svg>';
    var panel=ce('div','dp-tb'); panel.id='dp-tb-panel';
    panel.appendChild(ce('div','dp-tb-h','Darstellung <button id="dp-tb-x">\u2715</button>'));
    var b=ce('div','dp-tb-b'); b.innerHTML=panelHtml(); panel.appendChild(b);
    /*W20-reshook: panelHtml() ist modul-lokal — der Reseller-Modus braucht einen
      sauberen Neuaufbau, statt am DOM herumzuflicken. */
    window.panelHtmlRebuild=function(){ try{ b.innerHTML=panelHtml();
      if(window._dpDispRefresh) _dpDispRefresh(); }catch(e){} };
    document.body.appendChild(fab); document.body.appendChild(panel);
    fab.onclick=function(){ panel.classList.toggle('open'); };
    panel.querySelector('#dp-tb-x').onclick=function(){ panel.classList.remove('open'); };
  }
  /* ── v1100 · Das alte Panel wird nicht mehr gebaut ──────────────────────
     Backlog Punkt 1, letzter Schritt. Der Abschnitt "Marke" steht seit
     v1098 im neuen Panel und ist geprueft; damit gibt es keinen Grund
     mehr fuer zwei Wege zur selben Einstellung.

     ENTFERNT wird NUR der Aufbau: der schwebende Knopf #dp-tb-fab und der
     Rumpf #dp-tb-panel. Alles andere in dieser Datei bleibt, denn das neue
     Panel BENUTZT es — _dpDispHeader/-Side/-Text/-Hero/-Kpi/-Obj,
     _dpDispFont, _dpDispSize, _dpDispReset, _dpLogoBlock und die
     Logo-Handler. panelHtml() bleibt ebenfalls stehen: sie ist der Bauplan,
     aus dem _dpLogoBlock und _dpResBlock stammen, und wird von
     panelHtmlRebuild noch referenziert.

     Was dadurch woanders passiert, nachgesehen statt angenommen:
       * darstellung-reseller.js repaint() (:107) sucht zuerst
         "#dp-tb-panel .dp-tb-b". Findet es das nicht, faellt es auf den
         zweiten Zweig und zeichnet #dp-res-sec / #dp-res-save einzeln neu
         — und genau diese IDs liefert _dpResBlock() auch im NEUEN Panel.
         Der Pfad trifft also weiterhin.
       * _dpOpenFromSettings (der Knopf in den Einstellungen) zeigt seit
         v1082 ohnehin auf das neue Panel (ui-varianten.js).
       * _dpOpenToolbar wird unten auf das neue Panel umgebogen, damit ein
         alter Aufruf nicht ins Leere laeuft. */
  window.__dpAltesPanelAus = true;
  /* Boot: gespeicherte Karten-/Chrome-Farben anwenden */
  try{
    var m={dp_kpi_ui:'--dp-kpi-card',dp_obj_ui:'--dp-obj-card',dp_hero_ui:'--dp-hero-card'};
    Object.keys(m).forEach(function(k){var v=LS(k); if(v) document.body.style.setProperty(m[k],v);});
    if(LS('dp_hdr_compact')==='1') document.body.classList.add('dp-hdr-compact');
    var hv=LS('dp_hdr_ui'); if(hv) _swapLogoByHeader(hv);
  }catch(e){}
})();
/* === /v924-toolbar === */

/* === v926-headertext === */
(function(){
  function lum(hex){ try{ var h=(hex||'').trim().replace('#',''); if(h.length===3)h=h.replace(/(.)/g,'$1$1'); if(h.length<6)return 1; var r=parseInt(h.substr(0,2),16),g=parseInt(h.substr(2,2),16),b=parseInt(h.substr(4,2),16); return (0.299*r+0.587*g+0.114*b)/255; }catch(e){return 1;} }
  function applyHdrText(hdr){ var dark=(lum(hdr)<0.5); document.body.style.setProperty('--dp-header-text', dark?'#f3ead0':'#1a1a1a'); }
  // Header-Setter erweitern: Text + Logo per Luminanz
  var _oldH = window._dpDispHeader;
  window._dpDispHeader=function(h){ if(_oldH) _oldH(h); else { document.body.style.setProperty('--dp-header-bg',h); try{localStorage.setItem('dp_hdr_ui',h);}catch(e){} } applyHdrText(h); };
  // Boot: gespeicherten Header-Text setzen (Default = schwarzer Header)
  try{
    var hv=localStorage.getItem('dp_hdr_ui') || '#0a0a0a';
    applyHdrText(hv);
  }catch(e){}
})();
/* === /v926-headertext === */

/* === v927-logo === */
(function(){
  function LS(k,v){ try{ if(v===undefined) return localStorage.getItem(k); localStorage.setItem(k,v);}catch(e){return null;} }
  window._dpDispLogoFile=function(inp){ try{ var f=inp&&inp.files&&inp.files[0]; if(!f) return; var r=new FileReader();
    r.onload=function(){ var d=r.result; LS('dp_logo_ui', d); var l=document.querySelector('.app-logo-simple-sidebar');
      if(l){ if(!l.getAttribute('data-logo-orig')) l.setAttribute('data-logo-orig', l.getAttribute('src')||''); l.setAttribute('src', d); } };
    r.readAsDataURL(f); }catch(e){} };
  window._dpDispLogoSize=function(v){ document.body.style.setProperty('--dp-logo-w', v+'%'); LS('dp_logo_w', v); };
  window._dpDispLogoAlign=function(a){ document.body.style.setProperty('--dp-logo-align', a); LS('dp_logo_align', a);
    try{ document.querySelectorAll('#dp-logo-align [data-la]').forEach(function(b){b.classList.toggle('active',b.getAttribute('data-la')===a);}); }catch(e){} };
  window._dpDispLogoReset=function(){ ['dp_logo_ui','dp_logo_w','dp_logo_align'].forEach(function(k){try{localStorage.removeItem(k);}catch(e){}});
    document.body.style.removeProperty('--dp-logo-w'); document.body.style.removeProperty('--dp-logo-align');
    var l=document.querySelector('.app-logo-simple-sidebar'); if(l){ var o=l.getAttribute('data-logo-orig'); if(o) l.setAttribute('src', o); } };
  /* HTML-Block fuer die Toolbar (Pro/Partner) */
  window._dpLogoBlock=function(){
    var free=false; try{var k=DealPilotConfig.pricing.currentKey(); free=(k==='pro'||k==='partner');}catch(e){}
    if(!free) return '<div class="dp-tb-sec"><b>Eigenes Logo</b><div class="hint">\uD83D\uDD12 Im Pro-/Partner-Plan</div></div>';
    var w=LS('dp_logo_w')||'100';
    return '<div class="dp-tb-sec"><b>Eigenes Logo</b>'
      +'<label class="dp-tb-row" style="cursor:pointer"><span>Datei w\u00e4hlen</span><input type="file" accept="image/*" onchange="_dpDispLogoFile(this)" style="width:130px;font-size:11px"></label>'
      +'<label class="dp-tb-row"><span>Gr\u00f6\u00dfe</span><input type="range" min="40" max="100" value="'+w+'" oninput="_dpDispLogoSize(this.value)" style="width:120px"></label>'
      +'<div class="dp-tb-row"><span>Ausrichtung</span><div class="dp-tt-mode-toggle" id="dp-logo-align" style="flex:0 0 auto">'
        +'<button class="dp-tt-mode-btn" data-la="left" onclick="_dpDispLogoAlign(\'left\')" style="padding:5px 8px">L</button>'
        +'<button class="dp-tt-mode-btn" data-la="center" onclick="_dpDispLogoAlign(\'center\')" style="padding:5px 8px">M</button>'
        +'<button class="dp-tt-mode-btn" data-la="right" onclick="_dpDispLogoAlign(\'right\')" style="padding:5px 8px">R</button></div></div>'
      +'<button class="btn btn-sm btn-ghost" style="width:100%;margin-top:6px" onclick="_dpDispLogoReset()">Logo zur\u00fccksetzen</button></div>';
  };
  /* Boot */
  try{ var d=LS('dp_logo_ui'); if(d){ var l=document.querySelector('.app-logo-simple-sidebar'); if(l){ if(!l.getAttribute('data-logo-orig')) l.setAttribute('data-logo-orig', l.getAttribute('src')||''); l.setAttribute('src', d);} }
    var w=LS('dp_logo_w'); if(w) document.body.style.setProperty('--dp-logo-w', w+'%');
    var a=LS('dp_logo_align'); if(a) document.body.style.setProperty('--dp-logo-align', a);
  }catch(e){}
})();
/* === /v927-logo === */

/* === v928-logo-unlock === */
(function(){
  function plan(){ try{ return DealPilotConfig.pricing.currentKey(); }catch(e){ return ''; } }
  function isFree(){ var k=plan(); return (k==='pro'||k==='partner'); }
  /* Logo-Block ohne Render-Zeit-Sperre (Timing) -> immer sichtbar; Sperre erst bei der Aktion */
  window._dpLogoBlock=function(){
    var w=''; try{ w=localStorage.getItem('dp_logo_w')||'100'; }catch(e){ w='100'; }
    return '<div class="dp-tb-sec"><b>Eigenes Logo</b>'
      +'<label class="dp-tb-row" style="cursor:pointer"><span>Datei w\u00e4hlen</span><input type="file" accept="image/*" onchange="_dpDispLogoFile(this)" style="width:130px;font-size:11px"></label>'
      +'<label class="dp-tb-row"><span>Gr\u00f6\u00dfe</span><input type="range" min="40" max="100" value="'+w+'" oninput="_dpDispLogoSize(this.value)" style="width:120px"></label>'
      +'<div class="dp-tb-row"><span>Ausrichtung</span><div class="dp-tt-mode-toggle" id="dp-logo-align" style="flex:0 0 auto">'
        +'<button class="dp-tt-mode-btn" data-la="left" onclick="_dpDispLogoAlign(\'left\')" style="padding:5px 8px">L</button>'
        +'<button class="dp-tt-mode-btn" data-la="center" onclick="_dpDispLogoAlign(\'center\')" style="padding:5px 8px">M</button>'
        +'<button class="dp-tt-mode-btn" data-la="right" onclick="_dpDispLogoAlign(\'right\')" style="padding:5px 8px">R</button></div></div>'
      +'<button class="btn btn-sm btn-ghost" style="width:100%;margin-top:6px" onclick="_dpDispLogoReset()">Logo zur\u00fccksetzen</button></div>';
  };
  /* Upload gated bei der Aktion (statt beim Rendern) */
  var _oldFile=window._dpDispLogoFile;
  window._dpDispLogoFile=function(inp){ if(!isFree()){ try{ if(typeof toast==='function') toast('Eigenes Logo nur im Pro-/Partner-Plan'); }catch(e){} return; } if(_oldFile) _oldFile(inp); };
  /* Panel-Body beim Oeffnen neu aufbauen, damit der Plan-Status frisch ist */
  try{
    document.addEventListener('click', function(e){
      var fab=e.target && (e.target.id==='dp-tb-fab' || (e.target.closest && e.target.closest('#dp-tb-fab')));
      if(!fab) return;
      setTimeout(function(){
        var b=document.querySelector('#dp-tb-panel .dp-tb-b'), host=document.querySelector('#dp-tb-panel');
        if(b && host && host.classList.contains('open')){
          var sec=b.querySelector('.dp-tb-sec:last-child'); // Logo-Block ggf. aktualisieren
        }
      }, 10);
    }, true);
  }catch(e){}
})();
/* === /v928-logo-unlock === */

/* === v931-consolidate === */
(function(){
  function LS(k,v){ try{ if(v===undefined) return localStorage.getItem(k); localStorage.setItem(k,v);}catch(e){return null;} }
  function hdrText(h){ try{ var x=(h||'').replace('#',''); if(x.length===3)x=x.replace(/(.)/g,'$1$1'); if(x.length<6)return; var r=parseInt(x.substr(0,2),16),g=parseInt(x.substr(2,2),16),b=parseInt(x.substr(4,2),16); var L=(0.299*r+0.587*g+0.114*b)/255; document.body.style.setProperty('--dp-header-text', L<0.5?'#f3ead0':'#1a1a1a'); }catch(e){} }
  /* Header-Farbe: KEIN Logo-Tausch mehr (behaelt Custom/dunkles Logo); nur Text per Luminanz */
  window._dpDispHeader=function(h){ document.body.style.setProperty('--dp-header-bg',h); LS('dp_hdr_ui',h); hdrText(h); };
  /* Hell/Dunkel: KEIN Logo-Tausch; Kompakt ist immer an in Hell */
  window._dpDispSkin=function(v){ var hell=(v==='hell'); document.body.classList.toggle('dp-chrome-hell',hell); document.body.classList.toggle('dp-hdr-compact',hell); LS('dp_chrome_hell',hell?'1':'0'); if(window._dpDispRefresh)_dpDispRefresh(); };
  /* Aus den Einstellungen oeffnen: Einstellungen zu, Toolbar auf */
  window._dpOpenFromSettings=function(){ try{ if(typeof closeSettings==='function') closeSettings(); }catch(e){} setTimeout(function(){ if(window._dpOpenToolbar) _dpOpenToolbar(); }, 140); };
  /* Boot: korrektes Logo (custom oder dunkles Original), Kompakt in Hell, kein helles Logo */
  function fixLogo(){ try{ var l=document.querySelector('.app-logo-simple-sidebar'); if(!l) return;
    var custom=LS('dp_logo_ui');
    if(custom){ l.setAttribute('src',custom); }
    else { var o=l.getAttribute('data-logo-dark')||l.getAttribute('data-logo-orig'); if(o) l.setAttribute('src',o); }
  }catch(e){} }
  function boot(){ try{ if(LS('dp_chrome_hell')==='1'){ document.body.classList.add('dp-chrome-hell'); document.body.classList.add('dp-hdr-compact'); } fixLogo(); }catch(e){} }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',function(){ setTimeout(boot,220); }); else setTimeout(boot,220);
})();
/* === /v931-consolidate === */

/* === v932-logo2 === */
(function(){
  function LS(k,v){ try{ if(v===undefined) return localStorage.getItem(k); localStorage.setItem(k,v);}catch(e){return null;} }
  var JUST={left:'flex-start',center:'center',right:'flex-end'};
  /* Ausrichtung per Flexbox (text-align wirkte nicht) */
  window._dpDispLogoAlign=function(a){ document.body.style.setProperty('--dp-logo-justify', JUST[a]||'center'); LS('dp_logo_align',a);
    try{ document.querySelectorAll('#dp-logo-align [data-la]').forEach(function(b){b.classList.toggle('active',b.getAttribute('data-la')===a);}); }catch(e){} };
  /* Groesse: breiterer Bereich, wirkt auf Logo -> Box-Hoehe passt sich an */
  window._dpDispLogoSize=function(v){ document.body.style.setProperty('--dp-logo-w', v+'%'); LS('dp_logo_w', v); };
  /* Logo-Block mit groesserem Bereich (40-160) */
  window._dpLogoBlock=function(){
    var w=''; try{ w=LS('dp_logo_w')||'100'; }catch(e){ w='100'; }
    return '<div class="dp-tb-sec"><b>Eigenes Logo</b>'
      +'<label class="dp-tb-row" style="cursor:pointer"><span>Datei w\u00e4hlen</span><input type="file" accept="image/*" onchange="_dpDispLogoFile(this)" style="width:130px;font-size:11px"></label>'
      +'<label class="dp-tb-row"><span>Gr\u00f6\u00dfe</span><input type="range" min="40" max="160" value="'+w+'" oninput="_dpDispLogoSize(this.value)" style="width:120px"></label>'
      +'<div class="dp-tb-row"><span>Ausrichtung</span><div class="dp-tt-mode-toggle" id="dp-logo-align" style="flex:0 0 auto">'
        +'<button class="dp-tt-mode-btn" data-la="left" onclick="_dpDispLogoAlign(\'left\')" style="padding:5px 8px">L</button>'
        +'<button class="dp-tt-mode-btn" data-la="center" onclick="_dpDispLogoAlign(\'center\')" style="padding:5px 8px">M</button>'
        +'<button class="dp-tt-mode-btn" data-la="right" onclick="_dpDispLogoAlign(\'right\')" style="padding:5px 8px">R</button></div></div>'
      +'<button class="btn btn-sm btn-ghost" style="width:100%;margin-top:6px" onclick="_dpDispLogoReset()">Logo zur\u00fccksetzen</button></div>';
  };
  /* Boot: Ausrichtung aus Speicher */
  try{ var a=LS('dp_logo_align'); if(a) document.body.style.setProperty('--dp-logo-justify', JUST[a]||'center');
       var w=LS('dp_logo_w'); if(w) document.body.style.setProperty('--dp-logo-w', w+'%'); }catch(e){}
})();
/* === /v932-logo2 === */

/* === v937-flush-stable === */
(function(){
  var locked=190, raf=null;
  function collapsed(){ try{ return document.body.classList.contains('hdr-collapsed'); }catch(e){ return false; } }
  function measure(){ var h=document.querySelector('header.hdr'); var t=document.querySelector('nav.tabs'); if(!h) return 0; return h.offsetHeight + (t?t.offsetHeight:0); } /* offsetHeight = scroll-unabhaengig */
  function apply(px){ document.documentElement.style.setProperty('--dp-hdr-h', px+'px'); }
  function sync(){ try{
    if(collapsed()){ apply(locked); return; }         /* minimiert -> letzte Hoehe halten */
    var px=measure(); if(px>80 && px<500){ locked=px; apply(px); }
  }catch(e){} }
  function schedule(){ if(raf) return; raf=requestAnimationFrame(function(){ raf=null; sync(); }); } /* entprellt */
  function start(){ apply(locked); sync(); [200,600,1200].forEach(function(t){ setTimeout(sync,t); });
    try{
      window.addEventListener('resize', schedule);   /* KEIN scroll/click-Listener -> kein Flackern */
      var h=document.querySelector('header.hdr'); if(h && window.ResizeObserver){ new ResizeObserver(schedule).observe(h); }
      if(window.MutationObserver){ new MutationObserver(function(){ setTimeout(sync,140); }).observe(document.body,{attributes:true,attributeFilter:['class']}); } /* Auf-/Zuklappen */
    }catch(e){}
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',start); else start();
  window._dpFlushNow=sync;
})();
/* === /v937-flush-stable === */

/* === v1162-profil: Hell und Dunkel als zwei Profile ===================
   Ein Griff fuer die meisten, das Panel fuer den Rest. Siehe den Kommentar
   am Schalter im Pane „Profil & Anzeige".

   WAS DAS PROFIL SETZT
     Obsidian  ui_theme=''         ui_cards=''  dp_chrome_hell=0
     Hell      ui_theme='kanzlei'  ui_cards=''  dp_chrome_hell=0

   Beides sind die Wege, die das Darstellungs-Panel auch nutzt — derselbe
   Schluessel dp_user_settings, dieselbe anwenden()-Kette. Kein zweites
   Zustandsmodell, keine eigene Speicherung: sonst laufen zwei Wahrheiten
   ueber dasselbe auseinander (im Marktbericht dreimal passiert).

   Die Reihenfolge ist Absicht: erst speichern, dann die vorhandene API
   anwenden lassen. Ein setAttribute von aussen wuerde skinNachziehen()
   ueberspringen — der Klick im Panel tut das nicht, und dieser hier auch
   nicht. */
(function () {
  'use strict';
  var LSK = 'dp_user_settings';
  var PROFILWERTE = 'dp_profil_werte';   /* v1167: je Profil eigene Schalter */
  var HELL_VORLAGE = 'kanzlei';   /* aus design/mockups/hell.png, am CSS geprueft */

  function laden() { try { return JSON.parse(localStorage.getItem(LSK) || '{}') || {}; } catch (e) { return {}; } }

  /* ── v1698 · Zuruecksetzen ──────────────────────────────────────────
     Drei Achsen auf einmal. Jede ueber IHREN vorhandenen Weg, keiner
     nachgebaut:
       Aufteilung  ->  DealPilotLayout.setze('')   (raeumt selbst ab)
       Darstellung ->  die Ablage dieses Moduls leeren + anwenden lassen
       Marke       ->  DealPilotWhitelabel.reset()

     Mit Rueckfrage, weil es mehr wegnimmt, als der Knopf verspricht:
     wer nur die Farbe zuruecksetzen wollte, verliert auch sein Layout. */
  window._dpAussehenZuruecksetzen = function () {
    var frage = 'Aufteilung, Darstellung und Marke auf den '
              + 'Auslieferungszustand zurücksetzen?';
    if (!window.confirm(frage)) return;
    /* v2216c · Marcel 14.10.2026: „der Auslieferungszustand ist immer Aktenmappe
       mit Boardkarte." Hier stand setze('') - der Knopf führte in die
       DealPilot-Ansicht, nicht in den Auslieferungszustand. */
    try { if (window.DealPilotLayout && window.DealPilotLayout.setze) window.DealPilotLayout.setze('v1b'); } catch (e) {}
    try { localStorage.removeItem('dp_layout_gewaehlt'); localStorage.removeItem('dp_objkarte_stil'); } catch (e) {}
    try { if (window.DealPilotObjektkarte && window.DealPilotObjektkarte.setze) window.DealPilotObjektkarte.setze('bordkarte'); } catch (e) {}
    /* v1699b: `dp_chrome_hell` MIT abraeumen. Ohne ihn blieb die
       Oberflaeche hell, auch nachdem v1699 den Zwang aus den Layouts
       genommen hat — der Merker ueberlebt und stellt sie beim naechsten
       Start wieder hell. Gemessen: `dp_chrome_hell: "1"` stand noch da,
       obwohl nichts mehr danach fragte.

       Und `dp_karten_variante`/`dp_layout_variante`, weil sonst der
       Kartenstil einer abgeraeumten Aufteilung weiterlebt — genau der
       Fehler, der „Heute" schon einmal hell gelassen hat. */
    try {
      localStorage.removeItem(LSK);
      localStorage.removeItem('dp_chrome_hell');
      localStorage.removeItem('dp_karten_variante');
      localStorage.removeItem('dp_layout_variante');
      localStorage.removeItem('dp_layout_seiten');
    } catch (e) {}
    try { if (document.body) document.body.classList.remove('dp-chrome-hell'); } catch (e) {}
    try { if (typeof window._dpDispSkin === 'function') window._dpDispSkin('obsidian'); } catch (e) {}
    try { if (window.DealPilotUiVarianten && window.DealPilotUiVarianten.apply) window.DealPilotUiVarianten.apply(); } catch (e) {}
    try { if (window.DealPilotWhitelabel && window.DealPilotWhitelabel.reset) window.DealPilotWhitelabel.reset(); } catch (e) {}
    try { if (typeof window._dpProfilMarkieren === 'function') window._dpProfilMarkieren(); } catch (e) {}
    if (typeof window.toast === 'function') window.toast('Aussehen zurückgesetzt.');
  };

  window._dpProfilAktiv = function () {
    var s = laden();
    return (s.ui_theme === HELL_VORLAGE) ? 'hell' : (s.ui_theme ? null : 'obsidian');
    /* null heisst: eine andere Vorlage ist aktiv — dann ist KEIN Profil
       markiert. Das ist ehrlicher als eines zu behaupten: wer im Panel
       „Konsole" gewaehlt hat, ist in keinem der zwei Profile. */
  };

  function markieren() {
    var a = window._dpProfilAktiv();
    var knoepfe = document.querySelectorAll('#dp-profil-wahl .dp-profil');
    Array.prototype.forEach.call(knoepfe, function (b) {
      var an = (b.getAttribute('data-profil') === a);
      b.style.borderColor = an ? 'var(--wl-c9a84c, #C9A84C)' : 'rgba(0,0,0,.12)';
      b.style.boxShadow = an ? '0 0 0 2px rgba(201,168,76,.30)' : 'none';
      b.setAttribute('aria-pressed', an ? 'true' : 'false');
    });
  }
  window._dpProfilMarkieren = markieren;

  window._dpProfil = function (p) {
    var hell = (p === 'hell');

    /* ── v1162b · DIE REIHENFOLGE IST DER GANZE PUNKT ─────────────────────
       Erster Anlauf hatte sie falsch: erst Vorlage setzen, dann den
       Chrome-Skin abschalten. Gemessen: nach dem Klick auf „Hell" stand
       `data-ui-theme` LEER statt auf `kanzlei`.

       Ursache ist die Falle aus FALLEN.md Punkt 6, vor der ich im eigenen
       Entwurf gewarnt hatte: `_dpDispSkin` ruft `vorlageNachziehen()`, und
       steht die aktive Vorlage der neuen Helligkeit entgegen, setzt es
       `dp_user_settings.ui_theme` auf ''. Es hat also genau die Vorlage
       gelöscht, die eine Zeile vorher gesetzt worden war.

       Deshalb: ZUERST den Skin abschalten (er darf löschen, was er will —
       danach kommt unser Wert), DANN die Vorlage speichern und anwenden. */

    /* 1 · Chrome-Skin aus, über seinen eigenen Weg (wegen des Nachlaufs
           für Logo und Refresh). Nur wenn er wirklich läuft. */
    try {
      if (document.body.classList.contains('dp-chrome-hell') && typeof window._dpDispSkin === 'function') {
        window._dpDispSkin('obsidian');
      }
      localStorage.setItem('dp_chrome_hell', '0');   /* in BEIDEN Profilen aus */
    } catch (e) {}

    /* 2 · Erst jetzt der Zustand des Profils.

       v1167: Bisher wurde `ui_cards` hart auf '' gesetzt. Wer „Wallet" oder
       „Stapel" eingestellt hatte, verlor das beim Umschalten — und beim
       Zurueckschalten kam es nicht wieder. Marcels Vorgabe nennt fuer das
       helle Profil Standard-Karten, das war also nicht falsch, aber groeber
       als noetig.

       Jetzt merkt sich jedes Profil seine eigenen Darstellungsschalter.
       NUR die drei Schalter — `ui_accent` und `ui_obsidian` sind Markenfarben
       und gelten in beiden Profilen; wer sein Gold setzt, will es nicht nur
       im Dunkeln. */
    try {
      var s = laden();
      var eigen = {};
      try { eigen = JSON.parse(localStorage.getItem(PROFILWERTE) || '{}') || {}; } catch (e2) {}

      /* (a) Stand des VERLASSENEN Profils sichern — aber nur, wenn wirklich
             eines aktiv war. Bei einer dritten Vorlage gehoert der Stand zu
             keinem der zwei und wuerde sonst einem davon untergeschoben. */
      var vorher = window._dpProfilAktiv();
      if (vorher) {
        eigen[vorher] = { ui_cards: s.ui_cards || '', ui_surface: s.ui_surface || '', ui_form: s.ui_form || '' };
      }

      /* (b) Das neue Profil setzen und seinen gemerkten Stand zurueckholen.
             Beim ersten Mal gibt es keinen — dann gilt Marcels Vorgabe:
             Objektkarten „Standard". */
      var neu = eigen[p] || { ui_cards: '', ui_surface: '', ui_form: s.ui_form || '' };
      s.ui_theme   = hell ? HELL_VORLAGE : '';
      s.ui_cards   = neu.ui_cards || '';
      s.ui_surface = neu.ui_surface || '';
      if (neu.ui_form) s.ui_form = neu.ui_form;

      localStorage.setItem(PROFILWERTE, JSON.stringify(eigen));
      localStorage.setItem(LSK, JSON.stringify(s));
    } catch (e) {}

    /* 3 · Anwenden über die vorhandene API, nicht per setAttribute. */
    try { if (window.DealPilotUiVarianten && DealPilotUiVarianten.apply) DealPilotUiVarianten.apply(); } catch (e) {}
    markieren();
  };

  /* Beim Oeffnen des Panes markieren — der Tab rendert lazy. */
  try {
    document.addEventListener('click', function (e) {
      var t = e.target && e.target.closest && e.target.closest('[data-tab="darstellung"]');
      if (t) setTimeout(markieren, 60);
    }, true);
  } catch (e) {}
})();
/* === /v1162-profil === */

/* === v938-textcolors === */
(function(){
  function LS(k,v){ try{ if(v===undefined) return localStorage.getItem(k); localStorage.setItem(k,v);}catch(e){return null;} }
  function ci(fn,ls,def,label){ var v; try{ v=LS(ls)||def; }catch(e){ v=def; }
    return '<label class="dp-tb-row"><span>'+label+'</span><input type="color" value="'+v+'" oninput="'+fn+'(this.value)"></label>'; }
  /* v1155-TABTEXT · Marcels Befund: „Regler Tab-Texte wirkt nicht."
     Gemessen: der Regler setzte --dp-tab-text zuverlaessig, aber gelesen
     wurde es nur von zwei Regeln, die an `body.dp-chrome-hell` haengen —
     im Obsidian-Modus also von niemandem. Dazu kam der Kaskaden-Befund:
     ELF Regeln in style.css setzen `color: var(--gold …)` auf die Tabs,
     ZEHN davon mit !important. Ein Token allein verliert dagegen immer.
     (Mein grep fand sie zuerst nicht — sie stehen in Kommalisten. Nur der
     Kaskaden-Blick im Browser zeigte sie.)

     Deshalb ein SCHALTER statt eines Spezifitaetskampfs an elf Stellen:
     body.dp-tabtext-an wird nur gesetzt, wenn wirklich ein Wert vorliegt.
     Die zugehoerige Regel steht in css/style.css (v1155-TABTEXT) mit
     hoeherer Spezifitaet als die stoerkste Gegenregel und !important.
     Ohne Nutzerwert bleibt alles bitgenau wie vorher — kein Attribut,
     keine Klasse, dieselbe Goldregel wie immer. */
  function _tabTextAn(h){ try{ document.body.classList.toggle('dp-tabtext-an', !!h); }catch(e){} }

  /* ── v1157-TABTEXT · Der Sweeper verwarf den Nutzerwert ────────────────
     v1155 machte den Regler wirksam, aber nur bis zum naechsten
     Akzentwechsel. Die Kette ist jetzt zu Ende gemessen:

       whitelabel-override.js `sweepInline()` laeuft ueber ALLE `[style]`-
       Elemente — der <body> ist einer davon, denn dort standen unsere
       Custom Properties. Jede Aenderung merkt es sich in `_touchedAttr`
       mit dem ORIGINALWERT. Bei einem Akzentwechsel ruft `apply()` (Z. 483)
       `reset()`, und `reset()` spielt genau diese Originale per
       `setAttribute` zurueck. Alles, was NACH dem ersten Sweep in den
       Body-Inline-Stil geschrieben wurde, ist damit weg.

     Deshalb schreibt der Regler nicht mehr an `body.style`, sondern in ein
     eigenes <style>-Element. Der Sweeper fasst fremde Stylesheets nur
     LESEND an (er sammelt Gold-Literale und schreibt umgefaerbte Kopien in
     sein eigenes Overlay) — er kann sie nicht zuruecksetzen.

     v1157b · EIGENE FEHLANNAHME, im Pruefstand widerlegt. Hier stand, der
     Sweeper faerbe den Standardwert #C9A84C in diesem Sheet wie jedes andere
     Gold-Literal mit, der Tab-Text folge dann dem Akzent. **Er tut es
     nicht.** Gemessen: bei Akzent #0F6E6E und Reglerwert #C9A84C blieb der
     Tab-Text rgb(201,168,76), also Gold. `_collect()` sammelt Farbwerte aus
     Regeln, aber keine Custom-Property-DEFINITIONEN (`--x: #hex`).

     Das Verhalten ist trotzdem richtig, nur anders begruendet: wer im Regler
     Gold waehlt, bekommt Gold — auch unter einem anderen Akzent. Der Regler
     ist eine Nutzerentscheidung, keine Ableitung. Wer den Akzent folgen
     lassen will, laesst den Regler unberuehrt: dann greift die Klasse
     `dp-tabtext-an` nicht und die alten Gold-Regeln gelten wie immer.

     Der alte Body-Inline-Wert wird beim Setzen ENTFERNT: er liegt naeher am
     Element als `:root` und wuerde sonst gewinnen. */
  function _tabTextCss(h){
    try{
      var id='dp-textfein-css', st=document.getElementById(id);
      if(!st){ st=document.createElement('style'); st.id=id; document.head.appendChild(st); }
      st.textContent = h ? (':root{--dp-tab-text:'+h+'}') : '';
    }catch(e){}
  }
  window._dpDispTabText=function(h){
    try{ document.body.style.removeProperty('--dp-tab-text'); }catch(e){}
    _tabTextCss(h); _tabTextAn(h); LS('dp_tabtext_ui',h);
  };
  window._dpDispObjText=function(h){ document.body.style.setProperty('--dp-obj-text',h); LS('dp_objtext_ui',h); };
  /* Extra-Farbregler in die Toolbar einhaengen (vor dem Logo-Block) */
  var _oldLogo=window._dpLogoBlock;
  window._dpLogoBlock=function(){
    var extra='<div class="dp-tb-sec"><b>Text-Feintuning</b>'
      + ci('_dpDispTabText','dp_tabtext_ui','#C9A84C','Tab-Texte')
      + ci('_dpDispObjText','dp_objtext_ui','#1A1A1A','Objektkarten')
      + '</div>';
    return extra + (_oldLogo?_oldLogo():'');
  };
  /* v1082-uv: Die Partner-Schranke ist von hier auf die FARBSEKTION im Panel
     gewandert (ui-varianten.js, gateSetzen()). Grund steht im Backlog Punkt 6:
     lag die ganze Darstellung dahinter, waeren Vorlagenwahl und Kartenmodus
     ploetzlich Partner-Funktionen \u2014 das sind sie nicht, das ist Bequemlichkeit.
     Jetzt gilt: Vorlagen waehlen darf jeder, Farben aendern erst ab Partner,
     und die Farbsektion bleibt dabei SICHTBAR und ausgegraut.
     Der Wrapper wurde nicht entfernt, sondern entschaerft \u2014 ein Anker, eine
     Bedingung, nur an einer anderen Stelle. ui-varianten.js laedt nach dieser
     Datei und setzt _dpOpenFromSettings auf das neue Panel. */
  var _oldOpen=window._dpOpenFromSettings;
  window._dpOpenFromSettings=function(){
    if(_oldOpen) _oldOpen();
  };
  /* Boot */
  try{ var t=LS('dp_tabtext_ui'); if(t){ _tabTextCss(t); _tabTextAn(t); }   /* v1157: eigenes Sheet */
       /* Der Objektkarten-Regler steht bewusst noch auf dem alten Weg: er ist
          nicht als defekt gemeldet, und dieselbe Umstellung waere eine zweite
          Baustelle. Er trifft aber dieselbe Falle — als Punkt vermerkt. */
       var o=LS('dp_objtext_ui'); if(o) document.body.style.setProperty('--dp-obj-text',o); }catch(e){}
})();
/* === /v938-textcolors === */

/* === v646-logo-rahmen ==============================================
   Backlog Punkt 1: "In jeder Fassung sitzt das passende Logo."

   BEFUND: settings.js:3309 (v931) ueberschreibt _dpDispSkin aus 3104 und
   laesst den Logo-Tausch bewusst weg ("KEIN Logo-Tausch mehr"). Mit dem
   alten Logo war das vertretbar. Das neue Rahmen-Logo hat aber WEISSE
   "Deal"-Buchstaben auf transparentem Grund - auf hellem Untergrund ist
   die halbe Wortmarke unsichtbar. Der Tausch muss also zurueck.

   Statt an Klassen zu raten wird die tatsaechliche Hintergrundfarbe
   hinter dem Logo gemessen (getComputedStyle, Elternkette hoch bis zur
   ersten deckenden Farbe). Damit greift es auch bei frei gewaehlter
   Kopfleistenfarbe aus der Darstellungs-Toolbar, nicht nur bei
   .dp-chrome-hell / data-dp-skin.

   Eigenes Logo (dp_logo_ui) und Partner-Logo (whitelabel-override.js)
   werden NICHT angefasst - erkennbar daran, dass die src dann nicht auf
   dealpilot-logo-rahmen zeigt.
   =================================================================== */
(function(){
  var DARK  = 'assets/dealpilot-wortmarke.png';   /* v1079-LOGO: eine Datei, Kasten aus CSS */       /* weisse Wortmarke -> dunkler Grund */
  var LIGHT = 'assets/dealpilot-wortmarke.png';   /* v1079-LOGO */  /* dunkle Wortmarke -> heller Grund  */

  function lumOf(el){
    var guard = 0;
    while (el && el !== document.documentElement && guard++ < 12){
      var c = '';
      try { c = getComputedStyle(el).backgroundColor || ''; } catch(e){}
      var m = c.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,/\s]+([\d.%]+))?\s*\)/);
      if (m){
        var a = m[4] === undefined ? 1 : (String(m[4]).indexOf('%') > -1 ? parseFloat(m[4])/100 : parseFloat(m[4]));
        if (a > 0.5) return (0.299*(+m[1]) + 0.587*(+m[2]) + 0.114*(+m[3])) / 255;
      }
      el = el.parentElement;
    }
    return 0; /* nichts Deckendes gefunden -> Obsidian annehmen */
  }

  var busy = false;
  function sync(){
    if (busy) return;
    try{
      var l = document.querySelector('.app-logo-simple-sidebar');
      if (!l) return;
      var src = l.getAttribute('src') || '';
      /* Fremdes Logo (eigenes Upload / Whitelabel) bleibt unangetastet */
      if (src.indexOf('dealpilot-logo-rahmen') < 0 && src.indexOf('dealpilot-wortmarke') < 0) return;   /* v1079-LOGO */
      /* Damit config.js applyTheme() und v931 fixLogo() den richtigen
         Ruecksprungwert haben, statt versehentlich das helle festzuhalten */
      l.setAttribute('data-logo-dark', DARK);
      var want = (lumOf(l.parentElement || l) >= 0.5) ? LIGHT : DARK;
      if (src !== want){ busy = true; l.setAttribute('src', want); busy = false; }
    }catch(e){ busy = false; }
  }
  window._dpLogoSync = sync;

  /* An alle Umschalter haengen, ohne deren Verhalten zu aendern */
  ['_dpDispSkin','_dpDispHeader','_dpDispReset','_dpDispLogoReset'].forEach(function(fn){
    var old = window[fn];
    if (typeof old !== 'function') return;
    window[fn] = function(){ var r = old.apply(this, arguments); setTimeout(sync, 0); return r; };
  });

  /* v931 fixLogo() laeuft bei DOMContentLoaded+220ms und setzt hart auf
     data-logo-dark zurueck; config.js applyTheme() schreibt ebenfalls.
     Deshalb ein Beobachter auf src statt eines Einmal-Laufs. */
  function boot(){
    sync();
    setTimeout(sync, 400);
    setTimeout(sync, 1800);   /* nach dem 1600-ms-Timer aus config.js */
    try{
      var l = document.querySelector('.app-logo-simple-sidebar');
      if (l) new MutationObserver(function(){ if(!busy) sync(); })
              .observe(l, { attributes:true, attributeFilter:['src'] });
      if (document.body) new MutationObserver(function(){ if(!busy) sync(); })
              .observe(document.body, { attributes:true, attributeFilter:['class','data-dp-skin','style'] });
    }catch(e){}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
/* === /v646-logo-rahmen === */
