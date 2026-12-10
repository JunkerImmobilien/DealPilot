'use strict';
/* W31-wl-token: Gold-Literale zeigen auf die Whitelabel-Ebene
   (var(--wl-<hex>, #<hex>)). Ohne Whitelabel greift der Fallback. */

/* ═══════════════════════════════════════════════════════════════════════════
   DealPilot v369 — Objekt-Tab Aktionsleiste

   ÄNDERUNGEN ggü. v367:
   - KOMBI-IMPORT FIX: Antwort-Shape { extracted:{…} } korrekt auspacken,
     echte Backend-Feldnamen (lage_einkaufen, verkehrswert, wertentwicklung_*…),
     + manueller Typ-Umschalter pro Datei (Auto/Exposé/Marktbericht).
   - AVM-CARD wie QuickCheck: Spanne unten–Ø–oben (gewählte gold), €/m²,
     ±% vs. Kaufpreis + Label, Marktmiete kalt — + "In Felder übernehmen" +
     minimierbar (Chevron).
   - Spanne-Segmented: gewählte Option sichtbar (gold, !important).
   - KI-Recherche aus der Leiste entfernt (eigene KI-Lage-Karte bleibt).
═══════════════════════════════════════════════════════════════════════════ */
(function () {
  var MOUNT_ID = 'obj-action-bar';
  var _span = 'mid';
  var _avm = {};
  var _avmHealth = null;
  /* v644-avm-soon: PriceHubble bleibt "coming soon", bis echter Client + Zugang da sind. */
  var PH_COMING_SOON = false; /* v741-ph-soon-off: folgt jetzt /health (Client live+ready) */
  /* v895h-avm-soon: Sprengnetter+PriceHubble als "Coming soon" ausgrauen (nicht auswaehlbar).
     Standard: auf Staging-Host AUS (SN/PH bleiben wie bisher), sonst AN. Manuell: window.DP_AVM_PREFLIGHT_SOON = true|false. */
  var AVM_PREFLIGHT_SOON = (typeof window !== 'undefined' && window.DP_AVM_PREFLIGHT_SOON != null)
    ? !!window.DP_AVM_PREFLIGHT_SOON
    : !/staging/i.test(String((typeof location !== 'undefined' && location.hostname) || ''));
  /* ═══ v1637 · DIE BEIDEN BEWERTUNGSPARTNER SIND UNSICHTBAR ═══════════
     Marcel: „wir lassen die Programmierung im Hintergrund, dass wir
     später die Buttons wieder einfügen können."

     Zugleich die Hausregel: **namentlich nie nach aussen**. Bis heute
     standen beide Namen als Logokacheln auf der Bordkarte und in zwei
     Hinweiszeilen darunter.

     EIN Schalter statt sechs Löschungen. Auf `true` gesetzt, ist alles
     wieder da - der Abrufweg (`avmFetch`, `_oabApplyExternal`, die
     Reihenfolge in `order`) wurde NICHT angefasst.

     > Ein auskommentierter Knopf ist eine Leiche. Ein Knopf hinter
     > einem benannten Schalter ist eine Entscheidung. */
  var PARTNER_AVM_SICHTBAR = (typeof window !== 'undefined' && window.DP_PARTNER_AVM != null)
    ? !!window.DP_PARTNER_AVM : false;

  function provComingSoon(p) {
    if ((p === 'pricehubble' || p === 'sprengnetter') && AVM_PREFLIGHT_SOON) return true; /* v895h-avm-soon */
    if (p === 'pricehubble' && PH_COMING_SOON) return true;
    try { return !!(_avmHealth && _avmHealth.providers && _avmHealth.providers[p] && _avmHealth.providers[p].coming_soon); } catch (e) { return false; }
  }
  var _collapsed = {};
  var _oabiDone = null;  /* v393: Kombi-Flow Completion */
  var _qcMode = false;            /* v418: Import aus dem Quick-Check */
  var _qcPendingMerged = {};      /* v418: Bucket B+C -> beim qc-save ins Objekt */
  var OBJ2QC = { str:'qc_str', hnr:'qc_hnr', plz:'qc_plz', ort:'qc_ort', wfl:'qc_wfl', baujahr:'qc_bj', zimmer:'qc_zimmer', objart:'qc_objektart', kp:'qc_kp', nkm:'qc_nkm', hg_ul:'qc_hg', ek:'qc_ek', ds2_energie:'qc_energieklasse', stellpl_aussen:'qc_stellplatz', lageklasse:'qc_lageklasse' /* v2159 */,
    /* v506-obj2qc: Finanzierung + Mieten-Einzelposten (Sprachaufzeichnung) */
    d1z:'qc_zins', d1t:'qc_tilg', ze_stp:'qc_nkm_stp', ze_kueche:'qc_nkm_kueche', ze_sonst:'qc_nkm_sonst',
    /* v3670 · die Teile der Zusatzeinnahmen im Objekt (js/ze-aufteilung.js) */
    ze_stp_monat:'qc_nkm_stp', ze_kueche_monat:'qc_nkm_kueche', ze_sonst_monat:'qc_nkm_sonst',
    /* v5600g · Käuferprovision aus dem Exposé: im Quick-Check fehlte die Zuordnung, er rechnete immer mit dem Profilsatz */
    makler_p:'qc_makler_import',
    /* v5600i · Wohneinheiten: ohne Zuordnung rechnete der Quick-Check die Verwaltung mit 1 Einheit (MFH Wolfenbüttel: 367 € statt 5 × 367 €) */
    einheiten:'qc_einheiten',
    /* v3339 · Stellplaetze/Garagen der Mieterliste (_merged.ze, v3029-import) gingen nur ans spaetere Objekt,
       der Quick-Check rechnete ohne sie: Am Quittengarten 12 zeigte dort 4.240 statt 4.480 EUR/Monat,
       DSCR 1,16 statt 1,21. Als Mieten-Einzelposten kommen sie in die Summe qc_nkm (mieteAddUp) und
       beim Speichern als ze zurueck ins Objekt (quick-check.js qcZusatz). */
    ze:'qc_nkm_sonst' };  /* v418: Bucket A */

  function $(id) { return document.getElementById(id); }
  function val(id) { var e = $(id); return e ? (e.value || '').trim() : ''; }
  function toast(m) { try { if (typeof window.toast === 'function') return window.toast(m); } catch (e) {} try { console.log('[obj-actions]', m); } catch (e) {} }
  function token() { try { return localStorage.getItem('ji_token') || ''; } catch (e) { return ''; } }
  function fmt0(n) { try { return new Intl.NumberFormat('de-DE').format(Math.round(n)); } catch (e) { return String(n); } }
  function escH(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function numDe(v) { if (v == null || v === '') return null; var n = parseFloat(String(v).replace(/[^\d.,-]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); return isNaN(n) ? null : n; }
  /* v3029-import · Hausgeld aus einem Exposé (Monat, Gesamtsumme) → die beiden Jahresfelder.
     Die Aufteilung ist eine VORGABE (22 % nicht umlagefähig - dieselbe wie qc_hg_split im
     Quick-Check) und steht so im Text; genauer wird es mit Wirtschaftsplan/Abrechnung.
     Auch pdf-import.js liest das hier, damit es keine zweite Regel gibt. */
  var HG_NUL_VORGABE_PCT = 22;
  window.dpHausgeldAusExpose = function (monat) {
    var m = numDe(monat); if (!(m > 0)) return null;
    var jahr = Math.round(m * 12), nul = Math.round(jahr * HG_NUL_VORGABE_PCT / 100), ul = jahr - nul;
    return { jahr: jahr, ul: ul, nul: nul, vorgabePct: HG_NUL_VORGABE_PCT,
      text: 'Exposé: Hausgeld ' + fmt0(m) + ' €/Monat = ' + fmt0(jahr) + ' €/Jahr, aufgeteilt nach Vorgabe ' + (100 - HG_NUL_VORGABE_PCT) + ' : ' + HG_NUL_VORGABE_PCT + ' (umlagefähig : nicht umlagefähig) - genauer mit Wirtschaftsplan oder Hausgeldabrechnung' };
  };

  var ICO = {
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
    building: '<rect x="4" y="2" width="16" height="20" rx="2" ry="2"/><path d="M9 22v-4h6v4"/><line x1="8" y1="6" x2="8" y2="6"/><line x1="12" y1="6" x2="12" y2="6"/><line x1="16" y1="6" x2="16" y2="6"/><line x1="8" y1="10" x2="8" y2="10"/><line x1="12" y1="10" x2="12" y2="10"/><line x1="16" y1="10" x2="16" y2="10"/><line x1="8" y1="14" x2="8" y2="14"/><line x1="12" y1="14" x2="12" y2="14"/><line x1="16" y1="14" x2="16" y2="14"/>',
    chart: '<path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
    zap: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    home: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
    chevron: '<polyline points="6 9 12 15 18 9"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
    doc: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/>',
    analyze: '<circle cx="10.5" cy="10.5" r="6.5"/><line x1="21" y1="21" x2="15.2" y2="15.2"/><line x1="8" y1="11.5" x2="8" y2="9.5"/><line x1="10.5" y1="11.5" x2="10.5" y2="7.5"/><line x1="13" y1="11.5" x2="13" y2="10"/>'
  };
  function svg(name, size, stroke) { var p = ICO[name] || ''; var s = size || 14; return '<svg xmlns="http://www.w3.org/2000/svg" width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="' + (stroke || 'currentColor') + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>'; }

  function mainInputs() { /* v438-num-fix + v726-inputs: vollumfaenglich an AVM */ return { plz: val('plz'), ort: val('ort'), str: val('str'), hnr: val('hnr'), objektart: val('objart'), wfl: numDe(val('wfl')), baujahr: numDe(val('baujahr')), kp: numDe(val('kp')), zimmer: numDe(val('zimmer')), etage: numDe(val('etage')), etagen_ges: numDe(val('etagen_ges')), garagen: numDe(val('garagen')), stellpl_aussen: numDe(val('stellpl_aussen')), modernis: numDe(val('modernis')), gsfl: numDe(val('gsfl')), ausst: val('ausst'), standardstufe: val('standardstufe') /* v4300 */, ds2_zustand: val('ds2_zustand'), balkon_flae: numDe(val('balkon_flae')), /* v727-eq-inputs */ eq_heating: val('eq_heating'), eq_windows: val('eq_windows'), eq_floor: val('eq_floor'), eq_bath: val('eq_bath'), eq_guest_wc: val('eq_guest_wc'), eq_store_room: val('eq_store_room'), eq_walls: val('eq_walls'), eq_roof: val('eq_roof'), eq_elevator: val('eq_elevator') }; }
  var REQUIRED = {
    pricehubble: [['plz', 'PLZ'], ['ort', 'Ort'], ['str', 'Straße'], ['hnr', 'Hausnummer'], ['objektart', 'Objektart'], ['wfl', 'Wohnfläche']],
    sprengnetter: [['plz', 'PLZ'], ['ort', 'Ort'], ['objektart', 'Objektart'], ['wfl', 'Wohnfläche']]
  };
  function missingFor(p) { var i = mainInputs(); return (REQUIRED[p] || []).filter(function (f) { return !i[f[0]] || String(i[f[0]]).trim() === ''; }).map(function (f) { return f[1]; }); }

  /* ── CSS (exakte QuickCheck-Klassen, scoped) ───────────────────── */
  function injectCss() {
    /* v600-reinject: veraltetes oab-style ersetzen statt blind behalten */
    var _old = $('oab-style');
    if (_old) {
      if (_old.textContent && _old.textContent.indexOf('E8CC7A') > -1) return;
      if (_old.parentNode) _old.parentNode.removeChild(_old);
    }
    var P = '#' + MOUNT_ID + ' ';
    var css = [
      /* v745e-css-unprefixed */
      '[data-v365-top]{display:none!important}',
      P + '.actions{display:flex;gap:10px;margin:0 0 14px;flex-wrap:wrap;align-items:center;padding:13px 16px;background:linear-gradient(180deg,#ffffff,#fdfbf6);border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 30%, transparent);border-radius:14px;box-shadow:0 1px 2px rgba(42,39,39,0.04),0 10px 24px -16px color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 55%, transparent)}',
      P + '.actions-label{font-size:10.5px;font-weight:700;color:var(--gold-3,#9a7f33);letter-spacing:.14em;text-transform:uppercase;margin-right:6px}',
      P + '.qc7-sources{display:inline-flex;flex-wrap:wrap;gap:8px;align-items:center}',
      P + ".qc7-src{display:inline-flex;align-items:center;gap:8px;padding:7px 13px;border:1px solid rgba(42,39,39,0.16);border-radius:11px;background:#fff;cursor:pointer;font:600 13px/1 'Inter',system-ui,sans-serif;color:var(--ch,#2A2727);transition:border-color .15s ease,background .15s ease,box-shadow .15s ease,transform .12s ease;user-select:none}",
      P + '.qc7-src:hover{border-color:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 60%, transparent);box-shadow:0 4px 12px -6px color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 45%, transparent);transform:translateY(-1px)}',
      P + '.dp-pf-tile[data-src="import"]{border-color:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 50%, transparent);box-shadow:0 2px 10px -5px color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 45%, transparent)}',
      P + '.qc7-src input{display:none}',
      P + '.qc7-src .qc7-box{width:18px;height:18px;flex-shrink:0;border:2px solid rgba(42,39,39,0.26);border-radius:6px;display:inline-flex;align-items:center;justify-content:center;transition:background .15s ease,border-color .15s ease}',
      P + '.qc7-src .qc7-box svg{width:12px;height:12px;opacity:0;transition:opacity .12s ease}',
      P + '.qc7-src.on{border-color:var(--gold,#C9A84C);background:linear-gradient(180deg,color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 16%, transparent),color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 6%, transparent));box-shadow:0 2px 8px -3px color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 45%, transparent)}',
      P + '.qc7-src.on .qc7-box{background:var(--gold,#C9A84C);border-color:var(--gold,#C9A84C)}',
      P + '.qc7-src.on .qc7-box svg{opacity:1}',
      P + '.qc7-src .qc7-ic{display:inline-flex;color:var(--gold-3,#9a7f33)}',
      P + ".oab-act{display:inline-flex;align-items:center;gap:8px;padding:7px 13px;border:1px solid rgba(42,39,39,0.16);border-radius:11px;background:#fff;cursor:pointer;font:600 13px/1 'Inter',system-ui,sans-serif;color:var(--ch,#2A2727);transition:border-color .15s ease,background .15s ease,box-shadow .15s ease,transform .12s ease}",
      P + '.oab-act:hover{border-color:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 60%, transparent);box-shadow:0 4px 12px -6px color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 45%, transparent);transform:translateY(-1px)}',
      P + '.oab-act .qc7-ic{display:inline-flex}',
      P + '#oab-run{margin-left:auto}',  /* v394: Abrufen rechts */
      P + '#oab-run.dp-pf-launch{background:linear-gradient(180deg,var(--wl-e8cc7a, #E8CC7A),var(--wl-c9a84c, #C9A84C));color:#1a1407;border:none;box-shadow:0 2px 6px -2px rgba(0,0,0,.30);transform:none}',  /* v599-gold */
      P + '#oab-run.dp-pf-launch:hover,#oab-run.dp-pf-launch:focus,#oab-run.dp-pf-launch:active{background:linear-gradient(180deg,var(--wl-e8cc7a, #E8CC7A),var(--wl-c9a84c, #C9A84C));color:#1a1407;border:none;box-shadow:0 2px 6px -2px rgba(0,0,0,.30);transform:none;filter:brightness(1.04);opacity:1}',  /* v599-gold */
      '#brw-ai-btn{display:none!important}',  /* v389: BRW-Schaetzen dauerhaft aus (ueberlebt Re-Render) */
      P + '.qc6-seg{display:inline-flex;border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 40%, transparent);border-radius:11px;overflow:hidden;background:rgba(248,246,241,0.7)}',
      P + ".qc6-seg button{appearance:none;border:0;background:transparent;padding:7px 14px;font:600 13px/1 'Inter',system-ui,sans-serif;color:var(--ch2,#6b6660);cursor:pointer;transition:background .18s ease,color .18s ease;white-space:nowrap}",
      P + '.qc6-seg button + button{border-left:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 25%, transparent)}',
      P + '.qc6-seg button:hover{color:var(--ch,#2A2727)}',
      P + '.qc6-seg button.sel{background:linear-gradient(180deg,var(--wl-d4b65a, #d4b65a),var(--wl-bd9c3f, #bd9c3f))!important;color:#fff!important;box-shadow:inset 0 1px 0 rgba(255,255,255,0.25)}',  /* sichtbar */
      P + '.avmx-spancol{display:flex;align-items:center}',
      P + '.avmx-spanbox{display:flex;flex-direction:column;gap:6px;align-items:flex-start;justify-content:center}',  /* v393: Spanne rechts neben Marktmiete */
      P + '.qc6-seg-wrap{display:inline-flex;align-items:center;gap:8px}',
      P + ".qc6-seg-lbl{font:600 12px/1 'Inter',system-ui,sans-serif;color:var(--ch2,#6b6660);letter-spacing:.02em}",
      P + ".qc6-run{display:inline-flex;align-items:center;gap:8px;padding:8px 16px;border:0;border-radius:11px;background:linear-gradient(180deg,var(--wl-d4b65a, #d4b65a),var(--wl-bd9c3f, #bd9c3f));color:#fff;font:700 13px/1 'Inter',system-ui,sans-serif;cursor:pointer;box-shadow:0 4px 14px -5px rgba(189,156,63,0.7);transition:transform .12s ease,box-shadow .15s ease,filter .15s ease}",
      P + '.qc6-run:hover{transform:translateY(-1px);box-shadow:0 8px 22px -6px rgba(189,156,63,0.85);filter:brightness(1.05)}',
      P + '.qc6-run .ico{display:inline-flex;align-items:center}',
      P + '.qc6-run .ico svg{width:16px;height:16px}',
      P + '.avmx-logo{height:24px;width:auto;max-width:175px;object-fit:contain;vertical-align:middle;margin-left:5px;background:#fff;border:1px solid rgba(42,39,39,0.10);border-radius:7px;padding:4px 11px;box-shadow:0 1px 2px rgba(42,39,39,0.06)}',
      P + ".oab-credit-hint{display:inline-flex;align-items:center;gap:8px;margin:-4px 2px 12px;padding:8px 12px;font:500 12px/1.3 'Inter',system-ui,sans-serif;color:var(--ch2,#6b6660);background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 8%, transparent);border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 22%, transparent);border-radius:9px}",
      P + '.oab-credit-hint b{color:var(--ch,#2A2727);font-weight:700}',
      P + '.oab-credit-dot{width:7px;height:7px;border-radius:50%;background:var(--gold,#C9A84C);flex-shrink:0;box-shadow:0 0 0 3px color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 18%, transparent)}',
      P + '.qc6-seg-wrap{display:inline-flex;align-items:center;gap:8px;margin-left:auto}',
      P + ".btn{display:inline-flex;align-items:center;gap:6px;padding:8px 14px;background:var(--white,#fff);border:1px solid var(--border,#E7E2DC);border-radius:6px;font:inherit;font-size:12.5px;font-weight:500;color:var(--ch,#2A2727);cursor:pointer;transition:all .15s;font-family:'Inter',sans-serif;position:relative}",
      P + '.btn.primary{background:linear-gradient(135deg,var(--gold,#C9A84C),var(--gold-d,#9a7f33));color:#fff;border-color:transparent}',
      P + '.btn.primary:hover{transform:translateY(-1px);box-shadow:0 4px 14px color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 40%, transparent)}',
      P + '.btn[disabled]{opacity:.45;cursor:not-allowed}',
      P + '.dp-pf-tile.dp-pf-soon-on{opacity:.5 !important;filter:grayscale(.35) !important;cursor:not-allowed !important}',
      P + '.dp-pf-tile.dp-pf-soon-on:hover{transform:none !important}',
      P + '.btn .ico{display:inline-flex;align-items:center}',
      P + '.oab-prog{margin:0 0 12px;font-size:12.5px;color:var(--muted,#7A7370)}',
      P + '.oab-results{display:grid;grid-template-columns:repeat(auto-fit,minmax(255px,1fr));gap:12px;margin:0 0 14px}', /* v751-grid */
      '.oab-history{margin:6px 0 16px}', /* v742-avm-history-css */
      '.oab-h-head{display:flex;align-items:center;justify-content:space-between;font:700 12px/1 "Space Grotesk",system-ui,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:var(--gold-3,#9a7f33);margin-bottom:7px}',
      '.oab-h-add{border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 45%, transparent);border-radius:8px;background:#fff;color:var(--gold-3,#9a7f33);font:600 11.5px/1 "Inter",system-ui,sans-serif;padding:5px 10px;cursor:pointer}',
      '.oab-h-add:hover{background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 8%, transparent)}',
      '.oab-h-tbl{width:100%;border-collapse:collapse;font:13px/1.4 "JetBrains Mono",ui-monospace,monospace}',
      '.oab-h-tbl th{font:700 10px/1 "Space Grotesk",system-ui,sans-serif;letter-spacing:.05em;text-transform:uppercase;color:var(--muted,#7A7370);text-align:left;padding:6px 8px;border-bottom:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 25%, transparent)}',
      '.oab-h-tbl td{padding:7px 8px;border-bottom:1px solid rgba(42,39,39,0.06);color:var(--ch,#2A2727)}',
      '.oab-h-tbl .r{text-align:right}',
      '.oab-h-del{border:0;background:none;color:var(--muted,#B8625C);font-size:15px;cursor:pointer;line-height:1;padding:0 4px}',
      '.oab-h-del:hover{color:#B8625C}',
      '.oab-h-empty{font:italic 12px/1.5 "Inter",system-ui,sans-serif;color:var(--muted,#7A7370);padding:6px 2px}', /* v745-hist-css: Tabelle aufgewertet */
      '.oab-history{background:#fff;border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 30%, transparent);border-radius:14px;padding:16px 18px;margin:6px 0 16px}',
      '.oab-h-title{font:700 13px/1 "Space Grotesk",system-ui,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:var(--ch,#2A2727)}',
      '.oab-h-head{margin-bottom:12px}',
      '.oab-h-date{font:12px/1 "JetBrains Mono",ui-monospace,monospace;color:var(--muted,#7A7370);white-space:nowrap}',
      '.oab-h-badge{display:inline-block;font:600 11px/1.3 "Inter",system-ui,sans-serif;padding:3px 9px;border-radius:999px;white-space:nowrap}',
      '.oab-h-badge-avm{background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 14%, transparent);color:var(--gold-3,#9a7f33)}',
      '.oab-h-badge-dp{background:rgba(42,39,39,0.92);color:var(--wl-e8cc7a, #E8CC7A)}',
      '.oab-h-badge-man{background:rgba(63,165,108,0.14);color:#2E7D4F}',
      '.oab-h-mw{font:700 14px/1.1 "JetBrains Mono",ui-monospace,monospace;color:var(--ch,#2A2727)}',
      '.oab-h-sub{display:block;font:11px/1.3 "JetBrains Mono",ui-monospace,monospace;color:var(--muted,#7A7370);margin-top:2px}',
      '.oab-h-span{font:12.5px/1.1 "JetBrains Mono",ui-monospace,monospace;color:var(--ch2,#6b6660);white-space:nowrap}',
      '.oab-h-tbl tbody tr{transition:background .12s}',
      '.oab-h-tbl tbody tr:hover{background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 5%, transparent)}', /* v745-hist-css: Modal Boarding-Look */
      '.v743-hist-ov{position:fixed;inset:0;background:rgba(5,5,5,0.55);display:flex;align-items:center;justify-content:center;z-index:9999}',
      '.v743-hist-dlg{background:#fff;border-radius:16px;width:min(460px,93vw);overflow:hidden;box-shadow:0 22px 60px rgba(5,5,5,0.4)}',
      '.v743-hist-brand{background:#070707;padding:13px 22px;display:flex;align-items:center;gap:12px}',
      '.v743-hist-brand .lg{font:700 16px/1 "Space Grotesk",system-ui,sans-serif;color:#fff;letter-spacing:.3px}',
      '.v743-hist-brand .lg b{color:var(--wl-e8cc7a, #E8CC7A)}',
      '.v743-hist-brand .tg{margin-left:auto;font:700 9.5px/1 "JetBrains Mono",monospace;letter-spacing:2px;color:var(--wl-c9a84c, #C9A84C)}',
      '.v743-hist-hero{background:linear-gradient(110deg,var(--wl-e8cc7a, #E8CC7A),var(--wl-c9a84c, #C9A84C) 60%,var(--wl-b8932f, #b8932f));padding:15px 22px}',
      '.v743-hist-hero .kick{font:700 10px/1 "JetBrains Mono",monospace;letter-spacing:2.5px;color:#5a4a14;margin-bottom:5px}',
      '.v743-hist-hero .h{font:700 19px/1.15 "Space Grotesk",system-ui,sans-serif;color:#1a1407;margin:0}',
      '.v743-hist-bd{padding:20px 22px;background:#fff}',
      '.v743-hist-f{margin-bottom:13px;display:flex;flex-direction:column;gap:5px}',
      '.v743-hist-f label{font:600 11px/1 "Space Grotesk",system-ui,sans-serif;letter-spacing:.04em;text-transform:uppercase;color:var(--gold-3,#9a7f33)}',
      '.v743-hist-f input{border:1px solid var(--border,#E7E2DC);border-radius:9px;padding:10px 12px;font:14px/1.3 "JetBrains Mono",ui-monospace,monospace;color:var(--ch,#2A2727)}',
      '.v743-hist-f input:focus{outline:none;border-color:var(--gold,#C9A84C);box-shadow:0 0 0 3px color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 15%, transparent)}',
      '.v743-hist-row{display:grid;grid-template-columns:1fr 1fr;gap:12px}',
      '.v743-hist-calc{font:12px/1.4 "Inter",system-ui,sans-serif;color:var(--gold-3,#9a7f33);background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 8%, transparent);border-radius:8px;padding:9px 12px;margin-bottom:18px}',
      '.v743-hist-act{display:flex;justify-content:flex-end;gap:10px}',
      '.v743-hist-cancel{border:1px solid var(--border,#E7E2DC);background:#fff;color:var(--ch2,#6b6660);border-radius:9px;padding:10px 16px;font:600 13px/1 "Inter",system-ui,sans-serif;cursor:pointer}',
      '.v743-hist-save{border:0;background:#0a0a0a;color:var(--wl-e8cc7a, #E8CC7A);border-radius:9px;padding:10px 20px;font:700 13px/1 "Inter",system-ui,sans-serif;cursor:pointer}',
      '.v743-hist-save:hover{background:#141414}',
      /* v747-logo-css: Provider-Logo in Badge + Tabellen-Schrift */
      '.oab-h-badge{display:inline-flex;align-items:center;gap:7px;font:600 12px/1.3 "Inter",system-ui,sans-serif;padding:3px 10px 3px 4px;border-radius:999px;white-space:nowrap;background:#fff;border:1px solid rgba(42,39,39,0.12)}',
      '.oab-h-logo{width:auto;height:18px;border-radius:4px;background:#fff;object-fit:contain;display:block}',
      '.oab-h-bname{font:600 12px/1.3 "Inter",system-ui,sans-serif;color:var(--ch,#2A2727)}',
      '.oab-h-badge-man{padding-left:10px}',
      '.oab-h-badge-man .oab-h-bname{color:#2E7D4F}',
      '.oab-h-tbl th{font:700 10px/1 "Space Grotesk",system-ui,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:var(--gold-3,#9a7f33);text-align:left;padding:7px 10px;border-bottom:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 25%, transparent)}',
      '.oab-h-tbl td{padding:9px 10px;border-bottom:1px solid rgba(42,39,39,0.06);vertical-align:middle}',
      '.oab-h-title{font:700 11.5px/1 "Inter",system-ui,sans-serif;letter-spacing:1.4px;text-transform:uppercase;color:var(--gold-3,#9a7f33)}',
      /* v747-font-align: Tabellen-Schrift wie ds2-ro (Standard-Font 12.5px, kein Monospace) */
      '.oab-h-tbl{width:100%;border-collapse:collapse;font:12.5px/1.4 "Inter",system-ui,sans-serif}',
      '.oab-h-tbl td{padding:9px 10px;border-bottom:1px solid rgba(42,39,39,0.06);vertical-align:middle;color:var(--ch,#2A2727)}',
      '.oab-h-date{font:500 12.5px/1.3 "Inter",system-ui,sans-serif;color:var(--ch,#2A2727);white-space:nowrap}',
      '.oab-h-mw{font:600 12.5px/1.2 "Inter",system-ui,sans-serif;color:var(--ch,#2A2727)}',
      '.oab-h-sub{display:block;font:400 11px/1.3 "Inter",system-ui,sans-serif;color:var(--muted,#7A7370);margin-top:2px}',
      '.oab-h-span{font:500 12.5px/1.2 "Inter",system-ui,sans-serif;color:var(--ch2,#6b6660);white-space:nowrap}', /* AVM-Card QuickCheck-Look */
      P + '.avmx{position:relative;background:linear-gradient(135deg,#FDFCF8 0%,var(--wl-faf5e8, #FAF5E8) 100%);border:1.5px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 45%, transparent);border-radius:14px;padding:0;overflow:hidden}',
      P + '.avmx.is-spr{background:linear-gradient(135deg,#FDFCF8 0%,var(--wl-f7efd8, #F7EFD8) 100%)}',
      P + '.avmx-head{display:flex;align-items:center;gap:10px;padding:9px 16px;border-bottom:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 18%, transparent)}',
      P + '.avmx-eye{font-size:10.5px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:var(--gold-3,#9a7f33)}',
      P + '.avmx-prov{font-size:15px;font-weight:700;color:var(--ch,#2A2727)}',
      P + '.avmx-conf{margin-left:auto;font-size:11px;font-weight:700;padding:3px 11px;border-radius:999px;background:rgba(63,165,108,0.15);color:#2E7D4F;text-transform:uppercase;letter-spacing:.04em}',
      P + '.avmx-min{margin-left:8px;width:26px;height:26px;border:1px solid var(--border,#E7E2DC);border-radius:7px;background:#fff;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;color:var(--ch2,#6b6660);transition:transform .2s}',
      P + '.avmx.collapsed .avmx-min svg{transform:rotate(180deg)}',
      P + '.avmx-body{padding:6px 16px 10px}',
      P + '.avmx.collapsed .avmx-body{display:none}',
      P + '.avmx-chip{display:inline-flex;gap:10px;flex-wrap:wrap;margin:4px 0 2px;padding:4px 10px;background:rgba(255,255,255,0.6);border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 25%, transparent);border-radius:7px;font-size:11.5px;color:var(--ch2,#6b6660)}',
      P + '.avmx-block{padding:12px 0;border-bottom:1px solid rgba(42,39,39,0.07)}',
      P + '.avmx-block:last-of-type{border-bottom:0}',
      P + '.avmx-bl-l{font-size:10px;font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:var(--gold-3,#9a7f33);display:flex;align-items:center;gap:5px;margin-bottom:3px}',
      P + ".avmx-big{font-family:'Cormorant Garamond',Georgia,serif;font-size:23px;font-weight:700;color:var(--ch,#2A2727);line-height:1;letter-spacing:-.01em}",
      P + '.avmx-cur{font-size:18px;font-weight:600;opacity:.7}',
      P + '.avmx-span{font-size:12px;color:var(--ch2,#6b6660);margin-left:8px}',
      P + '.avmx-span b{color:var(--gold-3,#9a7f33)}',
      P + '.avmx-sub{font-size:11.5px;color:var(--ch2,#6b6660);margin-top:3px}',
      P + '.avmx-foot{padding:10px 18px;border-top:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 18%, transparent);font-size:11px;color:var(--muted,#7A7370);text-align:center}',
      P + '.avmx-cols{display:grid;grid-template-columns:1fr 1px 1fr 1px auto;gap:16px;align-items:start;padding:2px 0 2px}',
      P + '.avmx-col{min-width:0}',
      P + '.avmx-div{background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 30%, transparent);width:1px;align-self:stretch}',
      P + '.avmx-actions{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:6px;padding-top:7px;border-top:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 18%, transparent)}',
      P + '.avmx-disc{font-size:10.5px;color:var(--muted,#7A7370)}',
      P + ".avmx-apply{display:inline-flex;align-items:center;gap:6px;padding:7px 13px;border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 50%, transparent);border-radius:10px;background:#fff;color:var(--gold-3,#9a7f33);font:600 12.5px/1 'Inter',system-ui,sans-serif;cursor:pointer;margin:0;transition:background .15s ease,border-color .15s ease}",
      P + '.avmx-apply:hover{background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 8%, transparent);border-color:var(--gold,#C9A84C)}',
      '.oabi-warn{margin:10px 0 4px;padding:9px 12px;background:rgba(229,168,71,0.12);border:1px solid rgba(229,168,71,0.5);border-radius:8px;font-size:12px;color:var(--wl-9c7223, #9C7223);line-height:1.45}',
      P + '.avmx-apply{margin:12px 0 2px}',
      /* combined import modal */
      '.oabi-ov{position:fixed;inset:0;background:rgba(20,18,16,0.55);z-index:10001;display:flex;align-items:center;justify-content:center;padding:18px}',
      /* v4470 · kombiniertes Fenster Einlesen + Belege je Jahr, Breite wie die Hilfe (1180 px) */
      '.oabi-ov.oabi-kombi .oabi-modal{width:min(1180px,100%);max-height:92vh}',
      /* GEMESSEN: der Boarding-Rahmen macht .oabi-modal zur Flex-Spalte mit overflow:hidden, gescrollt wird in .oabi-body.
         Das Raster braucht deshalb flex + min-height:0, jede Spalte scrollt für sich (sonst war alles unter 92vh abgeschnitten). */
      '.oabi-kombi-grid{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,7fr);grid-template-rows:minmax(0,1fr);gap:0;flex:1 1 auto;min-height:0}',
      '.oabi-kombi .oabi-spalte{min-width:0;min-height:0;overflow:auto;padding:4px 0 8px;display:flex;flex-direction:column}',
      '.oabi-kombi .oabi-spalte>.oabi-body{flex:0 0 auto;overflow:visible;min-height:auto}',
      '.oabi-kombi .oabi-spalte-jahre{border-left:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 25%, transparent);background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 3%, #fff)}',
      ".oabi-kombi .oabi-spalte-t{font:700 11px/1.3 'JetBrains Mono',monospace;letter-spacing:.08em;text-transform:uppercase;color:var(--wl-b8932f, #b8932f);padding:10px 20px 6px}",
      '.oabi-kombi #oabi-r-jahre{padding-top:0}',
      '.oabi-btn.warn{border-color:#B8625C;color:#B8625C}',
      '@media (max-width:899px){.oabi-kombi-grid{grid-template-columns:1fr;grid-template-rows:auto;overflow:auto}.oabi-kombi .oabi-spalte{overflow:visible}.oabi-kombi .oabi-spalte-jahre{border-left:0;border-top:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 25%, transparent)}}',
      ".oabi-modal{background:var(--surface,#F8F6F1);border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 35%, transparent);border-radius:16px;width:min(740px,100%);max-height:90vh;overflow:auto;box-shadow:0 24px 60px rgba(0,0,0,0.28);font-family:'Inter',system-ui,sans-serif}",
      '.oabi-head{display:flex;align-items:center;gap:12px;padding:18px 20px 8px}',
      '.oabi-head h3{margin:0;font-size:17px;color:var(--ch,#2A2727)}',
      '.oabi-sub{font-size:12px;color:var(--muted,#7A7370);padding:0 20px 6px}',
      /* v4080 · Reiter im Eingang: Einlesen | Belege je Jahr (unterlagen-eingang.js jahresInRahmen) */
      '.oabi-reiter{display:flex;gap:4px;padding:2px 20px 0;border-bottom:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 25%, transparent);margin-bottom:8px}',
      ".oabi-reiter button{border:0;background:transparent;padding:8px 12px 9px;font:600 13px/1.2 'Inter',system-ui,sans-serif;color:var(--muted,#7A7370);cursor:pointer;border-bottom:2px solid transparent;margin-bottom:-1px}",
      '.oabi-reiter button.on{color:var(--ch,#2A2727);border-bottom-color:var(--gold,#C9A84C)}',
      '.oabi-reiter button i{font-style:normal;font-weight:500;opacity:.7;margin-left:4px}',
      '.oabi-body{padding:8px 20px 20px}',
      '.oabi-drop{border:2px dashed color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 45%, transparent);border-radius:12px;padding:26px;text-align:center;background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 4%, transparent);cursor:pointer;color:var(--ch,#2A2727)}',
      '.oabi-drop.drag{background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 12%, transparent);border-color:var(--gold,#C9A84C)}',
      '.oabi-files{margin:12px 0;display:grid;gap:6px}',
      /* v5600f · Marcel 01.12.2026 (Laptop): 90vh liess unten nur wenige Pixel, die Taskleiste verdeckte den Fuss mit „Übernehmen“ */
      '#oabi-ov .oabi-modal{max-height:calc(100vh - 140px);max-height:calc(100dvh - 140px)}',
      '.oabi-file{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;font-size:12.5px;padding:6px 10px;background:#fff;border:1px solid var(--border,#E7E2DC);border-radius:8px}',
      /* v5600f · feste Spalten (Art 170 px, Status 200 px), damit Auswahl und Status in jeder Zeile untereinander stehen (Marcel, Bild 2.png) */
      '.oabi-file .nm{flex:1 1 0;min-width:140px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      /* v5600e · style.css setzt select{width:100%}: das Feld nahm die ganze Zeile, der Dateiname schrumpfte auf 0 px, Status und Ansehen liefen rechts aus dem Fenster (Marcel 01.12.2026, Bild einlesen.png) */
      ".oabi-file select{width:170px;flex:0 0 170px;max-width:170px;font:inherit;font-size:11.5px;padding:3px 6px;border:1px solid var(--border,#E7E2DC);border-radius:6px;background:#fff}",
      '.oabi-st{font-size:11px;color:var(--muted,#7A7370);flex:0 0 200px;width:200px;text-align:left;line-height:1.3}',
      '.oabi-einzeln{font:inherit;font-size:11px;padding:3px 8px;border:1px solid var(--border,#E7E2DC);border-radius:6px;background:#fff;color:var(--text,#2A2727);cursor:pointer;white-space:nowrap}',   /* v3093a */
      '.oabi-tbl{width:100%;border-collapse:collapse;margin-top:10px;font-size:13px}',
      '.oabi-tbl td{padding:7px 8px;border-bottom:1px solid rgba(42,39,39,0.07)}',
      '.oabi-tbl .src{font-size:10.5px;color:var(--wl-9a7f33, #9a7f33)}',
      '.oabi-span{display:inline-flex;margin-left:8px;border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 45%, transparent);border-radius:7px;overflow:hidden;vertical-align:middle}',
      ".oabi-spbtn{padding:2px 7px;border:0;border-right:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 30%, transparent);background:#fff;cursor:pointer;font:600 11px/1.4 'Inter',system-ui,sans-serif;color:var(--ch2,#6b6660)}",
      '.oabi-spbtn:last-child{border-right:0}',
      '.oabi-spbtn.on{background:var(--gold,#C9A84C);color:#fff}',
      '.oabi-addr{margin:10px 0 4px;padding:10px 12px;background:rgba(229,168,71,0.10);border:1px solid rgba(229,168,71,0.45);border-radius:8px}',
      '.oabi-addr-h{font-size:12px;font-weight:700;color:var(--wl-9c7223, #9C7223);margin-bottom:6px}',
      ".oabi-addr-opt{display:block;font-size:12.5px;color:var(--ch,#2A2727);padding:3px 0;cursor:pointer;font-family:'Inter',system-ui,sans-serif}",
      '.oabi-addr-opt .src{font-size:10.5px;color:var(--wl-9a7f33, #9a7f33)}',
      '.oabi-foot{display:flex;justify-content:flex-end;gap:8px;padding:14px 20px;border-top:1px solid rgba(42,39,39,0.08)}',
      /* messkabine-1 · bei 390 px schob „Original aufbewahren“ den Knopf „Schließen“ 80 px links aus dem Fenster (flex-end, nowrap): unter 640 px eigene Zeile */
      '@media (max-width:640px){.oabi-foot{flex-wrap:wrap}#oabi-orig-w{flex:1 1 100%;order:-1;margin-left:0!important;margin-right:0!important}}',
      '.oabi-btn{display:inline-flex;align-items:center;gap:6px;padding:8px 16px;border:1px solid var(--border,#E7E2DC);border-radius:8px;background:#fff;font:inherit;font-size:12.5px;font-weight:600;cursor:pointer;color:var(--ch,#2A2727)}',
      '.oabi-btn.primary{background:linear-gradient(135deg,var(--gold,#C9A84C),var(--gold-d,#9a7f33));color:#fff;border-color:transparent}',
      '.oabi-btn[disabled]{opacity:.5;cursor:not-allowed}',
      '.oab-missing-hl{outline:2px solid var(--wl-e5a847, #E5A847);border-radius:6px}',
      '.oab-note{font-size:11px;color:var(--muted,#7A7370);margin-top:2px}',
      '#ki-lage-min{width:28px;height:28px;border:1px solid var(--border,#E7E2DC);border-radius:7px;background:#fff;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;color:var(--ch2,#6b6660);margin-left:8px;vertical-align:middle;transition:transform .2s}',
      '#ki-lage-btn{margin-left:auto}',
      '.qc7-logo{height:16px;width:auto;max-width:120px;object-fit:contain;display:inline-block;vertical-align:middle;mix-blend-mode:multiply}',
      '#ki-lage-box.ki-lage-box{padding:10px 16px !important;margin-top:10px !important}',
      '#ki-lage-box .ki-lage-header{margin-bottom:4px !important}',
      '#ki-lage-box .ki-lage-empty{margin:0 !important;padding:2px 0 0 !important;font-size:12px !important;line-height:1.35 !important}',
      '#ki-lage-min.collapsed svg{transform:rotate(-90deg)}'
    ].join('\n');
    var st = document.createElement('style'); st.id = 'oab-style'; st.textContent = css; document.head.appendChild(st);
  }

  /* ── Leiste (ohne KI-Recherche) ────────────────────────────────── */
  function srcLabel(value, icoName, text, disabled) {
    return '<label class="qc7-src" data-src="' + value + '"' + (disabled ? ' title="Marktradar derzeit deaktiviert"' : '') + '>' +
      '<input type="checkbox" value="' + value + '"' + (disabled ? ' disabled' : '') + '>' +
      '<span class="qc7-box">' + svg('check', 12, '#fff') + '</span>' +
      '<span class="qc7-ic">' + svg(icoName, 14) + '</span> ' + text + '</label>';
  }
  function srcLabelImg(value, img, alt, disabled) {
    return '<label class="qc7-src" data-src="' + value + '"' + (disabled ? ' title="Marktradar derzeit deaktiviert"' : '') + '>' +
      '<input type="checkbox" value="' + value + '"' + (disabled ? ' disabled' : '') + '>' +
      '<span class="qc7-box">' + svg('check', 12, '#fff') + '</span>' +
      '<img class="qc7-logo" src="' + img + '" alt="' + alt + '" title="' + alt + '">' + '</label>';
  }
  function render() {
    var mount = $(MOUNT_ID); if (!mount) return;
    var avmOff = !(_avmHealth && _avmHealth.available);
    var _doc = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/></svg>';
    var _mic = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3"/></svg>';
    /* v1742 · Geführte Eingabe: eine Liste mit Haken — abgearbeitete Fragen.
       Bewusst KEIN Mikrofon und kein Sprechblasen-Symbol: beides würde
       wieder nach Sprache aussehen, und genau davon soll der Weg sich
       unterscheiden. */
    var _liste = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 6h10M10 12h10M10 18h7"/><path d="M3.5 6l1.4 1.4L7.6 4.7"/><path d="M3.5 12l1.4 1.4 2.7-2.7"/><circle cx="5" cy="18" r="1.1"/></svg>';
    /* v1278: Kette als Zeichen fuer den Inserat-Weg. */
    var _link = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>';
    // PRE-FLIGHT-Kachel mit verstecktem Checkbox-Input (Logik unveraendert) + LED an .on
    function pfTileLogo(value, inner, disabled, title, extraCls) {
      return '<label class="dp-pf-tile' + (disabled ? ' dp-pf-disabled' : '') + (extraCls ? ' ' + extraCls : '') + '" data-src="' + value + '"' + (title ? ' title="' + title + '"' : '') + '>' +
        '<input type="checkbox" value="' + value + '"' + (disabled ? ' disabled' : '') + ' style="display:none">' +
        inner + '<span class="dp-pf-led"></span></label>';
    }
    function pfTileTool(value, icoSvg, label, title) {
      return '<label class="dp-pf-tile tool" data-src="' + value + '"' + (title ? ' title="' + title + '"' : '') + '>' +
        '<input type="checkbox" value="' + value + '" style="display:none">' +
        '<span class="dp-pf-ic">' + icoSvg + '</span><span class="dp-pf-lbl">' + label + '</span>' +
        '<span class="dp-pf-led"></span></label>';
    }
    var _phInner = '<span class="dp-pf-logo"><img src="img/pricehubble.jpg" alt="PriceHubble"></span>';
    var _snInner = '<span class="dp-pf-logo"><img src="img/sprengnetter.jpg" alt="Sprengnetter"></span>';
    /* v1858 · Marcel: „oben direkt in der Pre-Flight-Karte unter DealPilot
       dann die Stufen auswählen können". Die drei Pillen sind dieselbe
       Stufe wie im Reiter Objekt — seit v3073 der Detailgrad
       (js/detailgrad.js; objekt-reiter.js rendert die Pillen). Der Abruf-Schritt nimmt die gewählte Stufe. */
    var _dpInner = '<span class="dp-pf-logo dp">Deal<b>Pilot</b></span><span class="dp-pf-stufen" id="oab-dp-stufen" title="Stufe der Marktbewertung · freigegeben bis zum Detailgrad (Einstellungen)"></span>';
      /* ══ v1954 · DER QR WIRD ERZEUGT, NICHT MITGESCHLEPPT ═══════════
         Marcel am 07.10.2026: "der QR-Code koennte auch schoener
         dargestellt werden. Der sieht irgendwie kuenstlich aus."

         GEMESSEN: das fest eingebaute SVG ist ein ECHTER, gueltiger QR -
         es traegt dieselben 431 Module wie ein frisch erzeugter. Der
         Unterschied ist die RUHEZONE: viewBox 37 statt 31, also Rand 4
         statt 1. Von 54 gerenderten Pixeln gehen damit rund 22 Prozent
         an weissen Rand, und der Code selbst wird winzig und flau.

         > Ich hatte zuerst gemeldet, es sei "gar kein QR, nur ein rect".
         > Das war ein MESSFEHLER: die Module stecken in einem <path>,
         > das eine <rect> ist der weisse Hintergrund. Zurueckgenommen.

         `window.DpQr` (js/dp-qr.js, v721) erzeugt ihn richtig und wird
         eine Zeile tiefer ohnehin schon benutzt, sobald ein geteilter
         Pass existiert (`_updateShareQr`). Dort steht `border:1` - jetzt
         steht es an beiden Stellen, sonst springt die Ruhezone beim
         Wechsel. Der fest eingebaute Code bleibt als Rueckfall: faellt
         `dp-qr.js` aus, ist ein Code mit grossem Rand besser als keiner. */
      var _qrZiel = 'https://dealpilot.junker-immobilien.io';
      var _qrSvgFest = '<svg class="dp-qr" viewBox="0 0 37 37" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges" aria-label="QR DealPilot"><rect width="37" height="37" fill="#fff"/><path d="M4 4h1v1h-1zM5 4h1v1h-1zM6 4h1v1h-1zM7 4h1v1h-1zM8 4h1v1h-1zM9 4h1v1h-1zM10 4h1v1h-1zM13 4h1v1h-1zM17 4h1v1h-1zM20 4h1v1h-1zM22 4h1v1h-1zM23 4h1v1h-1zM24 4h1v1h-1zM26 4h1v1h-1zM27 4h1v1h-1zM28 4h1v1h-1zM29 4h1v1h-1zM30 4h1v1h-1zM31 4h1v1h-1zM32 4h1v1h-1zM4 5h1v1h-1zM10 5h1v1h-1zM14 5h1v1h-1zM15 5h1v1h-1zM16 5h1v1h-1zM19 5h1v1h-1zM24 5h1v1h-1zM26 5h1v1h-1zM32 5h1v1h-1zM4 6h1v1h-1zM6 6h1v1h-1zM7 6h1v1h-1zM8 6h1v1h-1zM10 6h1v1h-1zM12 6h1v1h-1zM13 6h1v1h-1zM14 6h1v1h-1zM15 6h1v1h-1zM16 6h1v1h-1zM18 6h1v1h-1zM20 6h1v1h-1zM23 6h1v1h-1zM26 6h1v1h-1zM28 6h1v1h-1zM29 6h1v1h-1zM30 6h1v1h-1zM32 6h1v1h-1zM4 7h1v1h-1zM6 7h1v1h-1zM7 7h1v1h-1zM8 7h1v1h-1zM10 7h1v1h-1zM12 7h1v1h-1zM17 7h1v1h-1zM18 7h1v1h-1zM21 7h1v1h-1zM23 7h1v1h-1zM26 7h1v1h-1zM28 7h1v1h-1zM29 7h1v1h-1zM30 7h1v1h-1zM32 7h1v1h-1zM4 8h1v1h-1zM6 8h1v1h-1zM7 8h1v1h-1zM8 8h1v1h-1zM10 8h1v1h-1zM12 8h1v1h-1zM13 8h1v1h-1zM14 8h1v1h-1zM17 8h1v1h-1zM23 8h1v1h-1zM24 8h1v1h-1zM26 8h1v1h-1zM28 8h1v1h-1zM29 8h1v1h-1zM30 8h1v1h-1zM32 8h1v1h-1zM4 9h1v1h-1zM10 9h1v1h-1zM12 9h1v1h-1zM13 9h1v1h-1zM16 9h1v1h-1zM17 9h1v1h-1zM18 9h1v1h-1zM19 9h1v1h-1zM21 9h1v1h-1zM22 9h1v1h-1zM26 9h1v1h-1zM32 9h1v1h-1zM4 10h1v1h-1zM5 10h1v1h-1zM6 10h1v1h-1zM7 10h1v1h-1zM8 10h1v1h-1zM9 10h1v1h-1zM10 10h1v1h-1zM12 10h1v1h-1zM14 10h1v1h-1zM16 10h1v1h-1zM18 10h1v1h-1zM20 10h1v1h-1zM22 10h1v1h-1zM24 10h1v1h-1zM26 10h1v1h-1zM27 10h1v1h-1zM28 10h1v1h-1zM29 10h1v1h-1zM30 10h1v1h-1zM31 10h1v1h-1zM32 10h1v1h-1zM12 11h1v1h-1zM13 11h1v1h-1zM16 11h1v1h-1zM18 11h1v1h-1zM20 11h1v1h-1zM22 11h1v1h-1zM23 11h1v1h-1zM24 11h1v1h-1zM4 12h1v1h-1zM6 12h1v1h-1zM7 12h1v1h-1zM8 12h1v1h-1zM9 12h1v1h-1zM10 12h1v1h-1zM13 12h1v1h-1zM14 12h1v1h-1zM16 12h1v1h-1zM21 12h1v1h-1zM22 12h1v1h-1zM23 12h1v1h-1zM26 12h1v1h-1zM27 12h1v1h-1zM28 12h1v1h-1zM29 12h1v1h-1zM30 12h1v1h-1zM4 13h1v1h-1zM6 13h1v1h-1zM7 13h1v1h-1zM9 13h1v1h-1zM11 13h1v1h-1zM14 13h1v1h-1zM16 13h1v1h-1zM17 13h1v1h-1zM20 13h1v1h-1zM21 13h1v1h-1zM22 13h1v1h-1zM23 13h1v1h-1zM24 13h1v1h-1zM26 13h1v1h-1zM27 13h1v1h-1zM28 13h1v1h-1zM32 13h1v1h-1zM4 14h1v1h-1zM8 14h1v1h-1zM9 14h1v1h-1zM10 14h1v1h-1zM11 14h1v1h-1zM12 14h1v1h-1zM13 14h1v1h-1zM14 14h1v1h-1zM16 14h1v1h-1zM17 14h1v1h-1zM18 14h1v1h-1zM19 14h1v1h-1zM20 14h1v1h-1zM24 14h1v1h-1zM25 14h1v1h-1zM28 14h1v1h-1zM7 15h1v1h-1zM8 15h1v1h-1zM11 15h1v1h-1zM12 15h1v1h-1zM15 15h1v1h-1zM16 15h1v1h-1zM17 15h1v1h-1zM19 15h1v1h-1zM20 15h1v1h-1zM24 15h1v1h-1zM25 15h1v1h-1zM27 15h1v1h-1zM29 15h1v1h-1zM31 15h1v1h-1zM4 16h1v1h-1zM8 16h1v1h-1zM9 16h1v1h-1zM10 16h1v1h-1zM11 16h1v1h-1zM12 16h1v1h-1zM16 16h1v1h-1zM18 16h1v1h-1zM19 16h1v1h-1zM21 16h1v1h-1zM24 16h1v1h-1zM29 16h1v1h-1zM30 16h1v1h-1zM5 17h1v1h-1zM9 17h1v1h-1zM11 17h1v1h-1zM16 17h1v1h-1zM20 17h1v1h-1zM21 17h1v1h-1zM22 17h1v1h-1zM23 17h1v1h-1zM24 17h1v1h-1zM25 17h1v1h-1zM26 17h1v1h-1zM27 17h1v1h-1zM28 17h1v1h-1zM32 17h1v1h-1zM4 18h1v1h-1zM5 18h1v1h-1zM6 18h1v1h-1zM10 18h1v1h-1zM11 18h1v1h-1zM12 18h1v1h-1zM13 18h1v1h-1zM15 18h1v1h-1zM19 18h1v1h-1zM20 18h1v1h-1zM22 18h1v1h-1zM25 18h1v1h-1zM26 18h1v1h-1zM27 18h1v1h-1zM28 18h1v1h-1zM29 18h1v1h-1zM30 18h1v1h-1zM5 19h1v1h-1zM7 19h1v1h-1zM8 19h1v1h-1zM11 19h1v1h-1zM12 19h1v1h-1zM14 19h1v1h-1zM18 19h1v1h-1zM19 19h1v1h-1zM23 19h1v1h-1zM28 19h1v1h-1zM31 19h1v1h-1zM4 20h1v1h-1zM6 20h1v1h-1zM9 20h1v1h-1zM10 20h1v1h-1zM11 20h1v1h-1zM12 20h1v1h-1zM15 20h1v1h-1zM16 20h1v1h-1zM21 20h1v1h-1zM23 20h1v1h-1zM29 20h1v1h-1zM30 20h1v1h-1zM4 21h1v1h-1zM9 21h1v1h-1zM15 21h1v1h-1zM17 21h1v1h-1zM18 21h1v1h-1zM20 21h1v1h-1zM21 21h1v1h-1zM22 21h1v1h-1zM23 21h1v1h-1zM24 21h1v1h-1zM25 21h1v1h-1zM26 21h1v1h-1zM27 21h1v1h-1zM28 21h1v1h-1zM30 21h1v1h-1zM32 21h1v1h-1zM4 22h1v1h-1zM7 22h1v1h-1zM10 22h1v1h-1zM11 22h1v1h-1zM13 22h1v1h-1zM15 22h1v1h-1zM17 22h1v1h-1zM18 22h1v1h-1zM19 22h1v1h-1zM26 22h1v1h-1zM27 22h1v1h-1zM28 22h1v1h-1zM30 22h1v1h-1zM4 23h1v1h-1zM6 23h1v1h-1zM11 23h1v1h-1zM12 23h1v1h-1zM14 23h1v1h-1zM17 23h1v1h-1zM19 23h1v1h-1zM20 23h1v1h-1zM23 23h1v1h-1zM24 23h1v1h-1zM25 23h1v1h-1zM27 23h1v1h-1zM28 23h1v1h-1zM31 23h1v1h-1zM4 24h1v1h-1zM7 24h1v1h-1zM8 24h1v1h-1zM10 24h1v1h-1zM11 24h1v1h-1zM16 24h1v1h-1zM18 24h1v1h-1zM21 24h1v1h-1zM23 24h1v1h-1zM24 24h1v1h-1zM25 24h1v1h-1zM26 24h1v1h-1zM27 24h1v1h-1zM28 24h1v1h-1zM30 24h1v1h-1zM31 24h1v1h-1zM32 24h1v1h-1zM12 25h1v1h-1zM14 25h1v1h-1zM15 25h1v1h-1zM20 25h1v1h-1zM21 25h1v1h-1zM22 25h1v1h-1zM24 25h1v1h-1zM28 25h1v1h-1zM29 25h1v1h-1zM30 25h1v1h-1zM31 25h1v1h-1zM32 25h1v1h-1zM4 26h1v1h-1zM5 26h1v1h-1zM6 26h1v1h-1zM7 26h1v1h-1zM8 26h1v1h-1zM9 26h1v1h-1zM10 26h1v1h-1zM19 26h1v1h-1zM20 26h1v1h-1zM23 26h1v1h-1zM24 26h1v1h-1zM26 26h1v1h-1zM28 26h1v1h-1zM29 26h1v1h-1zM30 26h1v1h-1zM4 27h1v1h-1zM10 27h1v1h-1zM12 27h1v1h-1zM13 27h1v1h-1zM14 27h1v1h-1zM15 27h1v1h-1zM16 27h1v1h-1zM18 27h1v1h-1zM19 27h1v1h-1zM24 27h1v1h-1zM28 27h1v1h-1zM31 27h1v1h-1zM32 27h1v1h-1zM4 28h1v1h-1zM6 28h1v1h-1zM7 28h1v1h-1zM8 28h1v1h-1zM10 28h1v1h-1zM12 28h1v1h-1zM13 28h1v1h-1zM14 28h1v1h-1zM16 28h1v1h-1zM21 28h1v1h-1zM24 28h1v1h-1zM25 28h1v1h-1zM26 28h1v1h-1zM27 28h1v1h-1zM28 28h1v1h-1zM30 28h1v1h-1zM4 29h1v1h-1zM6 29h1v1h-1zM7 29h1v1h-1zM8 29h1v1h-1zM10 29h1v1h-1zM12 29h1v1h-1zM13 29h1v1h-1zM17 29h1v1h-1zM18 29h1v1h-1zM20 29h1v1h-1zM21 29h1v1h-1zM22 29h1v1h-1zM29 29h1v1h-1zM30 29h1v1h-1zM31 29h1v1h-1zM32 29h1v1h-1zM4 30h1v1h-1zM6 30h1v1h-1zM7 30h1v1h-1zM8 30h1v1h-1zM10 30h1v1h-1zM12 30h1v1h-1zM13 30h1v1h-1zM14 30h1v1h-1zM17 30h1v1h-1zM19 30h1v1h-1zM21 30h1v1h-1zM23 30h1v1h-1zM25 30h1v1h-1zM26 30h1v1h-1zM27 30h1v1h-1zM28 30h1v1h-1zM29 30h1v1h-1zM30 30h1v1h-1zM31 30h1v1h-1zM4 31h1v1h-1zM10 31h1v1h-1zM13 31h1v1h-1zM14 31h1v1h-1zM15 31h1v1h-1zM16 31h1v1h-1zM23 31h1v1h-1zM24 31h1v1h-1zM26 31h1v1h-1zM28 31h1v1h-1zM29 31h1v1h-1zM31 31h1v1h-1zM4 32h1v1h-1zM5 32h1v1h-1zM6 32h1v1h-1zM7 32h1v1h-1zM8 32h1v1h-1zM9 32h1v1h-1zM10 32h1v1h-1zM12 32h1v1h-1zM15 32h1v1h-1zM17 32h1v1h-1zM18 32h1v1h-1zM19 32h1v1h-1zM21 32h1v1h-1zM23 32h1v1h-1zM26 32h1v1h-1zM27 32h1v1h-1zM28 32h1v1h-1zM30 32h1v1h-1z" fill="#141210"/></svg>';
      var _qrSvg = (function () {
        try {
          if (window.DpQr && typeof window.DpQr.svg === 'function') {
            return window.DpQr.svg(_qrZiel, { ecc: 'M', border: 1 });
          }
        } catch (e) { /* Rueckfall unten */ }
        return _qrSvgFest;
      })();
    mount.innerHTML =
      '<div class="dp-pf-scroll"><div class="dp-pfbar" id="oab-bar">' +
        '<span class="dp-pf-stripe"></span>' +
        /* v1687: BEIDE Beschriftungen, eine je Zustand. Marcel wollte
           \u201eDatenaufnahme" fuer die neuen Ansichten und \u201ePRE-FLIGHT"
           zurueck, sobald \u201eHeute" gewaehlt ist (\u201edas muss wieder so
           sein wie vorher"). Auf Prod steht bis heute PRE-FLIGHT.
           Welche gilt, entscheidet das CSS am Kartenstil \u2014 so bleibt
           es eine Quelle und nicht zwei Staende derselben Karte. */
        '<div class="dp-pf-lead"><span class="bp">BOARDING PASS</span>'
          + '<span class="k"><span class="k-heute">PRE-FLIGHT</span>'
          + '<span class="k-neu">Datenaufnahme</span></span>'
          + '<span class="s">DealPilot \u00b7 Boarding</span></div><span class="dp-pf-perf"></span>' + /* v572-leadtext */
        '<div class="dp-pf-seg"><span class="dp-pf-grouplbl">Marktbewertung</span><div class="dp-pf-row">' +
          /* v752-order */ pfTileLogo('dealpilot', _dpInner, false, 'Marktpreisbewertung') +
          /* v1637 · unsichtbar, nicht geloescht - siehe PARTNER_AVM_SICHTBAR */
          (PARTNER_AVM_SICHTBAR ? (
          pfTileLogo('sprengnetter', _snInner, (avmOff || provComingSoon('sprengnetter')), provComingSoon('sprengnetter') ? 'Coming soon' : (avmOff ? 'Marktradar derzeit deaktiviert' : 'Sprengnetter'), provComingSoon('sprengnetter') ? 'dp-pf-soon-on' : '') + /* v895h-avm-soon */
          pfTileLogo('pricehubble', _phInner, (avmOff || provComingSoon('pricehubble')), provComingSoon('pricehubble') ? 'Coming soon' : (avmOff ? 'Marktradar derzeit deaktiviert' : 'PriceHubble'), provComingSoon('pricehubble') ? 'dp-pf-soon-on' : '')
          ) : '') +
        '</div></div>' +
        '<div class="dp-pf-sep"></div>' +
        /* v1687: dieselbe Zwei-Wege-Beschriftung wie in der Kopfzeile \u2014
           Prod sagt \u201eDaten einlesen", die neuen Ansichten \u201eDaten
           uebernehmen aus". */
        '<div class="dp-pf-seg"><span class="dp-pf-grouplbl">'
          + '<span class="k-heute">Daten einlesen</span>'
          + '<span class="k-neu">Daten \u00fcbernehmen aus</span></span><div class="dp-pf-row">' +
          /* v3016j · Marcel 28.10.2026: „Exposé/Marktbericht umbenennen in Exposé/Dokumente … auch der Tooltip" */
          pfTileTool('import', _doc, 'Expos\u00e9 / Dokumente', 'Exposé, Marktbericht und Unterlagen einlesen – Mieterliste, Mietvertrag, Grundbuch, Teilungserklärung, WEG-Protokolle, Energieausweis, auch Scans. Die Werte kommen zum Abgleich, Risiken und Investitionsthese werden vorgeschlagen, die WEG-Auswertung steht danach in der Pilot-Analyse.') +
          (window.VoiceImport ? pfTileTool('voice', _mic, 'Sprache', 'Objekt frei einsprechen — im Plan enthalten') : '') +
          /* v2217 · ImmoMetrica vor die geführte Eingabe: erst die Quellen, die der
             Riegel sperrt, dann die freien - der Freigeben-Knopf liegt mittig
             ueber den gesperrten und verdeckt keine freie. */
          '<label class="dp-pf-tile tool" data-src="immometrica" id="oab-imo-tile" title="Aus ImmoMetrica importieren"><input type="checkbox" value="immometrica" disabled style="display:none"><span class="dp-pf-ic"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 6h11M4 12h11M4 18h7"/><circle cx="19" cy="6" r="1.4"/><circle cx="19" cy="12" r="1.4"/></svg></span><span class="dp-pf-lbl">ImmoMetrica</span><span class="dp-pf-led"></span></label>' +
          /* ══ v1742 · GEFÜHRTE EINGABE ALS EIGENER WEG ══
             Marcel am 01.10.2026: „vielleicht setzen wir die unter Sprache
             ‚Frag mich durch'-Strecke mit als eigenen Auswahlbutton in die
             Datenaufnahme-Karte."

             Die Strecke gibt es seit v1275 — aber nur HINTER dem Knopf
             „Sprache", als zweite von zwei Startoptionen. Dabei kann man
             dort tippen; im Text steht ausdrücklich „Antworten kannst du
             tippen oder sprechen".

             > Eine Beschriftung, die eine Funktion falsch einordnet,
             > versteckt sie vor genau den Nutzern, für die sie gemacht ist.
             > Wer nicht sprechen will, klickt „Sprache" nie an — und landet
             > im Formular mit über 250 Feldern.

             Deshalb ein eigener Weg, und deshalb NICHT „Frag mich durch":
             der Name klänge wieder nach Sprache. „Geführte Eingabe" sagt,
             was sie vom Formular unterscheidet. */
          (window.VoiceImport ? pfTileTool('gefuehrt', _liste, 'Geführte Eingabe', 'Frage für Frage — tippen oder sprechen') : '') +
          /* v2217 · Marcel 14.10.2026: „kann man in der Datenaufnahme im Objekt
             zusätzlich Dokumente einlesen?" Der Dokument-Import (neun Arten)
             war nur über das Seitenmenü „Import" erreichbar. Er steht NICHT
             unter dem Riegel: er überschreibt nichts still, sondern zeigt je
             Feld „im Dokument / im Objekt" und lässt abweichende Werte
             abgewählt. */
          /* v2218h · die Kachel „Dokumente“ (v2217) ist wieder weg: Dokumente laufen über
             „Exposé / Marktbericht“ mit (Marcel 14.10.2026). */
        '</div></div>' +
        /* v3224 · Marcel 08.11.2026: Teilen raus. Der QR bleibt als Bild der Bordkarte (Link auf DealPilot),
           trägt aber die id #oab-pf-qr nicht mehr: an ihr hingen das Teilen-Modal (avm-section.js wireShareQr,
           Nicht-anfassen-Datei) und der Pass-QR (_updateShareQr unten) - beide greifen jetzt ins Leere. */
        '<a class="dp-pf-qr" href="https://dealpilot.junker-immobilien.io" target="_blank" rel="noopener" title="DealPilot \u00f6ffnen">' + _qrSvg + '<span class="dp-pf-scan">Scan \u203a</span></a>' + '<span class="dp-pf-rz">' + /* v3952: Strichcode hinter „Abrufen“ entfernt (Marcel 22.11.) */ '<button type="button" class="dp-pf-launch oab-act" id="oab-run">Abrufen</button>' + '</span>' +
      '</div></div>' +
      /* v1866 · Marcel: „Marktbericht abrufen unten, dann oben nochmal die
         Eingabetiefe … ein bisschen viel." Ein Ort: die Abruf-Box steht
         jetzt UNTER der Pre-Flight-Karte, gefüllt von objekt-reiter.js
         (stufen()), die Pillen oben wählen die Stufe. */
      /* v1867 · Marcel: die Box gehört doch unter „Objekt & Fotos", zusammen mit
         der Eingabetiefe — hier bleiben nur die Pillen an der Kachel. */
      '<div class="oab-credit-hint" id="oab-credit-hint" style="display:none"></div>' +
      (avmOff ? '<div class="oab-note" style="margin:-6px 0 12px">Die externe Marktbewertung ist derzeit deaktiviert \u2014 Import funktioniert.</div>' : '') +
      /* v1637 · Hier stand ein Hinweis, der die beiden Partner NAMENTLICH nannte. Er erschien nur zu den 'coming soon'-Kacheln, und die gibt es nicht mehr. */ '' +
      '<div class="oab-prog" id="oab-prog" style="display:none"></div>' +
      '<div class="oab-results" id="oab-results"></div>';
    // v570-pf: initial .on synchronisieren (DealPilot default aktiv) + LED-Kopplung sicherstellen
    try {
      mount.querySelectorAll('.dp-pf-tile').forEach(function (t) {
        var cb = t.querySelector('input[type=checkbox]');
        if (!cb) return;
        /* v770-no-default-dealpilot: keine Vorauswahl mehr */
        t.classList.toggle('on', cb.checked);
        if (!cb._v570bound) { cb._v570bound = 1; cb.addEventListener('change', function () { t.classList.toggle('on', cb.checked); try { updateCreditHint(); } catch (e) {} }); }
      });
    } catch (e) {}
    /* v570-pf: alter qc7-src-Listener ersetzt durch dp-pf-tile-Bind im Render */
    $('oab-run').addEventListener('click', _v754ConfirmRun); /* v754-confirm */
    /* v1866 · die Abruf-Box und die Stufen-Pillen werden von objekt-reiter.js gefüllt — nach jedem Neuaufbau */
    try { window.dispatchEvent(new CustomEvent('dp:preflight-rendered')); } catch (e) {}
    /* F1/qb-objqr: aktiver Shared-Pass fuers aktuelle Objekt -> echten QR in .dp-pf-qr rendern */
    function _updateShareQr(){
      var a = document.getElementById('oab-pf-qr'); if (!a) return;
      var objId = window._currentObjKey;
      if (!objId || !window.Auth || typeof window.Auth.apiCall !== 'function') return;
      window.Auth.apiCall('/passes', { method: 'GET' }).then(function (res) {
        var items = (res && res.items) || [], now = Date.now(), m = null;
        for (var i = 0; i < items.length; i++) { var p = items[i];
          if (p.object_id === objId && !p.revoked_at && new Date(p.expires_at).getTime() > now) { m = p; break; } }
        if (m && window.DpQr) {
          var url = location.origin + '/pass.html?c=' + encodeURIComponent(m.code);
          a.setAttribute('href', url); a.setAttribute('target', '_blank'); a.setAttribute('rel', 'noopener');
          a.setAttribute('title', 'Geteilter Pass ' + m.code);
          a.innerHTML = window.DpQr.svg(url, { ecc: 'M', border: 1 }) + '<span class="dp-pf-scan">Pass \u203a</span>';
          a.setAttribute('data-shared', '1');
        } else { a.removeAttribute('data-shared'); }
      }).catch(function () {});
    }
    function _startShareQrWatch(){
      if (window._oabShareQrWatch) return; window._oabShareQrWatch = 1;
      var last = window._currentObjKey;
      setInterval(function () { if (window._currentObjKey !== last) { last = window._currentObjKey; try { _updateShareQr(); } catch (e) {} } }, 1500);
    }
    window._oabRefreshShareQr = _updateShareQr;
    try { _updateShareQr(); _startShareQrWatch(); } catch (e) {}
    /* v656: ImmoMetrica-Tile gating + direkte Aktion */
    try {
      var _imoTile = mount.querySelector('[data-src="immometrica"]');
      if (_imoTile && !_imoTile._imoBound) {
        _imoTile._imoBound = 1;
        _imoTile.classList.add('dp-pf-disabled');
        _imoTile.setAttribute('title', 'ImmoMetrica: Zug\u00e4nge erforderlich \u2014 Einstellungen');
        if (window.ImmoMetricaImport) {
          window.ImmoMetricaImport.isReady(function (ok) {
            if (ok) { _imoTile.classList.remove('dp-pf-disabled'); var _ic = _imoTile.querySelector('input[type=checkbox]'); if (_ic) _ic.disabled = false; _imoTile.setAttribute('title', 'Aus ImmoMetrica importieren'); }
          });
        }
        _imoTile.addEventListener('click', function () {
          if (_imoTile.classList.contains('dp-pf-disabled')) { try { toast('ImmoMetrica: bitte Zugang in den Einstellungen speichern'); } catch (e) {} return; }
          /* v667: ImmoMetrica laeuft jetzt als Lampe + Abrufen-Schritt (kein Direkt-Open) */
        });
      }
    } catch (e) {}

    renderResults(); updateCreditHint();
  }
  function updateCreditHint() {
    var el = $('oab-credit-hint'); if (!el) return;
    var sel = selectedSources();
    /* ── v1194 · Der Hinweis rechnete noch in Kerosin ────────────────────
       Hier stand `{ voice: 1, pricehubble: 40, sprengnetter: 20, dealpilot: 2 }`
       und daraus wurde auf dem Schirm „20 L Sprengnetter". Das war ZWEIMAL
       falsch:

         · die Waehrung gibt es seit v1183 nicht mehr, und
         · die ZAHL stimmte auch nicht. `avm.js` zieht ueber `consumeAvm()`
           genau EINEN Marktwert-Abruf je Anbieter — `routes/avm.js:236`
           sagt `required: 1`, nicht 40 oder 20. Die 40/20 sind der alte
           Liter-Tarif aus `COST`, den der Server nur noch als `cost` im
           Antwortkoerper mitschleppt.

       `voice` steht gar nicht mehr in der Liste: `ai.js:514` bucht die
       Sprachauswertung ueber `logExtract` — der Kommentar dort sagt
       woertlich „v1183: im Plan enthalten", also cost 0. Fuer etwas
       Kostenloses ein Preisschild zu zeigen ist derselbe Fehler wie eine
       abgeschaffte Waehrung, nur andersherum.

       `dealpilot` kostet EINE Bewertung, aber welche Art (MPI / MPI+ / WEV)
       haengt an der erreichten Stufe und weiss nur der Server
       (`_faelligeStufeFuer`, routes/marktbericht.js:445). Deshalb steht hier
       „1 Bewertung" ohne Art — lieber unbestimmt als falsch bestimmt. */
    var KOSTET = {
      pricehubble:  '1 Marktwert-Abruf',
      sprengnetter: '1 Marktwert-Abruf',
      dealpilot:    '1 Bewertung'
    };
    var billed = sel.filter(function (s) { return KOSTET[s] != null; });
    if (!billed.length) { el.style.display = 'none'; el.innerHTML = ''; return; }
    var demo = !!(_avmHealth && _avmHealth.mode === 'stub');
    /* v1664 · Anbieter-Neutralitaet. v1194 hat hier die Waehrung
       aufgeraeumt und die Namen stehen lassen - CLAUDE.md sagt aber
       „Sprengnetter und PriceHubble nie namentlich nach aussen,
       unabhaengige Bewertungspartner". DealPilot ist die eigene Marke
       und darf stehen; ImmoMetrica duerfte es auch.

       > Eine Neutralitaetsregel, die nur fuer Werbetexte gilt, ist
       > keine. Sie gilt genau dort, wo der Kunde hinsieht - und das ist
       > der Kostenhinweis ueber dem Knopf. */
    var parts = billed.map(function (s) {
      var nm = s === 'dealpilot' ? 'DealPilot' : 'unabhängiger Bewertungspartner';
      return '<b>' + KOSTET[s] + '</b> (' + nm + ')';
    }).join(' + ');
    var txt = 'Beim <b>Abrufen</b> ' + (billed.length > 1 ? 'werden ' : 'wird ') + parts + ' aus deinem Kontingent verbraucht.';
    if (demo) txt += ' <span style="opacity:.75">Marktradar im Demo-Modus aktuell kostenlos.</span>';
    el.innerHTML = '<span class="oab-credit-dot"></span>' + txt;
    el.style.display = '';
  }
  /* v754-confirm: Abruf-Bestaetigung (DealPilot-Stil) bei Kerosin-Kosten + angedockter Kerosin-Strip */
  function _v754Style() {
    if (document.getElementById('v754-confirm-style')) return;
    var st = document.createElement('style'); st.id = 'v754-confirm-style';
    st.textContent =
      '#oab-credit-hint{margin:-8px 0 12px;padding:8px 16px;background:linear-gradient(120deg,var(--wl-fbf3df, #fbf3df),var(--wl-f6ead0, #f6ead0));border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 32%, transparent);border-top:none;border-radius:0 0 14px 14px;font:12.5px/1.45 "JetBrains Mono",monospace;color:#5f5236}' +
      '#oab-credit-hint .oab-credit-dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--wl-c9a84c, #C9A84C);margin-right:8px;vertical-align:middle}' +
      '.v754-ov{position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;background:rgba(8,7,5,.55);-webkit-backdrop-filter:blur(2px);backdrop-filter:blur(2px)}' +
      '.v754-modal{width:min(430px,92vw);background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 30px 80px -20px rgba(0,0,0,.6);font-family:Inter,system-ui,sans-serif}' +
      '.v754-hero{position:relative;overflow:hidden;background:linear-gradient(110deg,var(--wl-e8cc7a, #E8CC7A),var(--wl-c9a84c, #C9A84C) 60%,var(--wl-b8932f, #b8932f));padding:16px 20px}' +
      '.v754-hero::before{content:"";position:absolute;inset:0;background:repeating-linear-gradient(118deg,transparent 0 7px,rgba(44,36,16,.12) 7px 8px)}' +
      '.v754-hero .bp{position:relative;display:block;font:700 8px/1 "JetBrains Mono",monospace;letter-spacing:2px;color:#5c4a18;margin-bottom:6px}' +
      '.v754-hero h3{position:relative;margin:0;font:700 16px/1.2 "Space Grotesk",sans-serif;color:#2c2410}' +
      '.v754-body{padding:18px 20px;color:#3a352e;font-size:13.5px;line-height:1.55}' +
      '.v754-cost{margin:12px 0;padding:11px 13px;background:#faf6ec;border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 30%, transparent);border-radius:10px;font:13px/1.5 "JetBrains Mono",monospace;color:#1b1815}' +
      '.v754-cost b{color:var(--wl-9a7f33, #9a7f33)}' +
      '.v754-foot{display:flex;gap:10px;padding:0 20px 18px}' +
      '.v754-btn{flex:1;border:none;border-radius:10px;padding:11px 14px;font:700 13px/1 "Space Grotesk",sans-serif;cursor:pointer}' +
      '.v754-cancel{background:#f1ede4;color:#3a352e}' +
      '.v754-go{background:#0c0b09;color:var(--wl-e8cc7a, #E8CC7A)}';
    document.head.appendChild(st);
  }
  /* ── v1703 · DIE ABRUF-FRAGE WIRD NACH AUSSEN GEGEBEN ───────────────
     Marcel will die Marktpreis-Indikation auch aus dem Co-Piloten heraus
     anfordern koennen: „Kann man ja vorher sagen, dass das einen Abruf
     kosten wuerde."

     Genau diese Frage steht hier seit v754 - mit Bordkarten-Optik,
     Anbieter-Neutralitaet (v1664), der Einheit „Abruf" statt Liter und
     dem Merker „Nicht mehr fragen". Sie ein zweites Mal zu bauen hiesse,
     zwei Wortlaute fuer dieselbe Belastung zu fuehren - und genau daran
     ist v1664 schon einmal aufgefallen:

     > „Zwei Stellen, die dasselbe ankuendigen, und nur eine wurde
     > umgestellt."

     Deshalb wird der Bau des Modals hier herausgeloest und nach aussen
     gegeben. `_v754ConfirmRun()` unten ruft ihn genauso wie der
     Co-Pilot - eine Quelle, zwei Aufrufer.

     opts: { posten: [{n: <Anzahl>, was: '<Bezeichnung>'}], titel, frage,
             knopf, los: function(){}, merker: '<localStorage-Schluessel>' } */
  function abrufFrage(opts) {
    opts = opts || {};
    var los = typeof opts.los === 'function' ? opts.los : function () {};
    var merker = opts.merker || 'dp_skip_kerosin_confirm';
    try { if (localStorage.getItem(merker) === '1') { los(); return; } } catch (e) {}
    _v754Style();

    var posten = Array.isArray(opts.posten) ? opts.posten : [];
    if (!posten.length) { los(); return; }
    var parts = posten.map(function (p) {
      return '<b>' + (p.n != null ? p.n : 1) + '</b> ' + _esc(p.was || 'Abruf');
    }).join(' + ');

    var ov = document.createElement('div'); ov.className = 'v754-ov';
    ov.innerHTML =
      '<div class="v754-modal" role="dialog" aria-modal="true">' +
        '<div class="v754-hero"><span class="bp">BOARDING PASS · DEALPILOT</span><h3>'
          + _esc(opts.titel || 'Abruf bestätigen') + '</h3></div>' +
        '<div class="v754-body">' + _esc(opts.frage || 'Für diesen Abruf wird dein Kontingent belastet:') +
          '<div class="v754-cost">' + parts + '</div>' +
          'Möchtest du fortfahren?' +
          '<label style="display:flex;align-items:center;gap:7px;margin-top:12px;font-size:12.5px;color:#6b6660;cursor:pointer">' +
            '<input type="checkbox" id="v754-skip" style="accent-color:var(--wl-c9a84c, #C9A84C)"> Nicht mehr fragen' +
          '</label></div>' +
        '<div class="v754-foot">' +
          '<button type="button" class="v754-btn v754-cancel" id="v754-cancel">Abbrechen</button>' +
          '<button type="button" class="v754-btn v754-go" id="v754-go">' + _esc(opts.knopf || 'Abrufen') + '</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(ov);
    /* v1703: Abbruch meldet zurueck. Ein Aufrufer, der auf die Antwort
       wartet (der Co-Pilot tut das), haengt sonst ewig an einem
       Versprechen, das sich nie aufloest.

       > Eine Frage ohne Nein-Rueckweg ist keine Frage. */
    var beantwortet = false;
    var ab = typeof opts.ab === 'function' ? opts.ab : function () {};
    function close(genommen) {
      if (ov && ov.parentNode) ov.parentNode.removeChild(ov);
      document.removeEventListener('keydown', esc);
      if (!beantwortet) { beantwortet = true; if (!genommen) { try { ab(); } catch (e) {} } }
    }
    ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
    var c = document.getElementById('v754-cancel'); if (c) c.addEventListener('click', function () { close(); });
    var g = document.getElementById('v754-go'); if (g) g.addEventListener('click', function () {
      try { var sk = document.getElementById('v754-skip'); if (sk && sk.checked) localStorage.setItem(merker, '1'); } catch (e) {}
      close(true); try { los(); } catch (e) {} });
    var esc = function (e) { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', esc);
  }

  /* Kleiner Schutz fuer die Texte oben. Die Bezeichnungen kommen aus dem
     eigenen Code, aber eine Bezeichnung, die spaeter aus einer Antwort
     stammt, soll hier nicht als Markup landen. */
  function _esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function _v754ConfirmRun() {
    /* v782-skip-confirm: 'nicht mehr fragen' respektieren */
    try { if (localStorage.getItem('dp_skip_kerosin_confirm') === '1') { runSelected(); return; } } catch (e) {}
    _v754Style();
    var sel = []; try { sel = selectedSources(); } catch (e) {}
    /* v1259 · Die Sprachaufzeichnung fragt nicht mehr nach. Marcels Auftrag
       vom 08.09.2026: "dieses Modal kann ja weg, das muss auch nicht mehr
       gefragt werden."

       Es war ohnehin unwahr geworden: seit v1183 zieht /ai/extract-voice
       KEIN Kerosin mehr ab (ai.js:513 — "im Plan enthalten", der 402 gegen
       den Litertank ist dort ausgebaut). Das Modal kuendigte also eine
       Belastung an, die nicht stattfand, und stellte eine Ruecktrittsfrage
       zu einer Entscheidung, die nichts kostet.

       Der Eintrag wird ENTFERNT, nicht auf 0 gesetzt: die Zeile darunter
       filtert auf `KL[x] != null`, eine Null waere weiterhin "abrechenbar"
       und stuende mit "0 L" im Kasten. Wer nur die Sprachaufzeichnung
       waehlt, sieht jetzt gar kein Modal (costing ist leer -> direkt los).
       Fuer die AVM-Abrufe bleibt die Frage: die kosten wirklich. */
    /* ── v1664 · DAS MODAL RECHNETE WEITER IN LITERN ─────────────────────
       Marcel: „geh das auch im Tab Objekt noch mal durch."

       v1194 hat den HINWEIS unter der Leiste (`updateCreditHint`) von
       Litern auf Abrufe umgestellt - dieses Modal daneben nicht. Es zeigte
       weiter „40 L PriceHubble + 20 L Sprengnetter" und einen Knopf
       „Abrufen (60 L)".

       > Zwei Stellen, die dasselbe ankuendigen, und nur eine wurde
       > umgestellt: der Nutzer liest erst „1 Marktwert-Abruf" und
       > bestaetigt dann „60 L". Eine halbe Abschaffung ist schlimmer als
       > keine - sie sieht aus wie ein Rechenfehler.

       Die Zahlen bleiben als MENGE erhalten (ein Abruf je Anbieter,
       `routes/avm.js:236`), nur ohne Einheit und ohne Anbieternamen. */
    var KL = { pricehubble: 1, sprengnetter: 1, dealpilot: 1 };
    var demo = !!(typeof _avmHealth !== 'undefined' && _avmHealth && _avmHealth.mode === 'stub');
    var billed = sel.filter(function (x) { return KL[x] != null; });
    /* v1259: Im Demo-/Stub-Modus kostet kein AVM-Abruf etwas — und die
       Sprachaufzeichnung, die hier bis v1258 als einzige uebrig blieb,
       kostet jetzt nirgends mehr. Also faellt das Modal im Demo ganz weg. */
    var costing = demo ? [] : billed;
    if (!costing.length) { try { runSelected(); } catch (e) {} return; }
    /* v1664: Anbieter-Neutralitaet - CLAUDE.md sagt "Sprengnetter und
       PriceHubble nie namentlich nach aussen". DealPilot ist die eigene
       Marke und darf stehen. */
    var NM = { pricehubble: 'Marktwert-Abruf', sprengnetter: 'Marktwert-Abruf', dealpilot: 'Bewertung DealPilot' };
    /* v1703: der Bau steht jetzt einmal in abrufFrage(). Hier bleibt nur,
       WAS angekuendigt wird - die Posten. Der Wortlaut, die Optik und der
       Merker liegen damit an genau einer Stelle. */
    abrufFrage({
      posten: costing.map(function (x) { return { n: KL[x], was: NM[x] }; }),
      los: function () { try { runSelected(); } catch (e) {} }
    });
  }

  function selectedSources() { var out = [], m = $(MOUNT_ID); if (!m) return out; m.querySelectorAll('.dp-pf-tile input:checked').forEach(function (c) { out.push(c.value); }); return out; }
  function setProg(t) { var p = $('oab-prog'); if (p) { p.style.display = t ? '' : 'none'; p.textContent = t || ''; } }

  /* ═══════════════════════════════════════════════════════════════════
     v1293 · DIE KETTE — was sich auslesen laesst, wird zuerst ausgelesen
     ═══════════════════════════════════════════════════════════════════
     Marcels Auftrag: „Wenn da jemand Marktbewertung anklickt, aber auch
     Exposé/Marktbericht und Sprache, dann sollte auf jeden Fall als
     Erstes die Exposé- und Marktberichte eingelesen werden. Dann sollten
     wir die Daten, die wir daraus schon extrahieren, auch im Sprachlauf
     mit integrieren, wenn es sie schon gibt, und nur noch die Sachen
     nachfragen, die uns fehlen."

     Bis hierher lief `voice` ZUERST (v503, „voice-first"). Das war
     richtig, solange der Sprechlauf ein Diktat war: erst reden, dann
     Dokumente nachschieben. Seit v1288 ist er ein gefuehrter Dialog — und
     ein Dialog, der nach dem Kaufpreis fragt, waehrend er zwei Klicks
     spaeter im Exposé steht, ist kein guter Dialog.

     DIE NEUE ORDNUNG folgt dem Aufwand fuer den Menschen:

       1. import        Exposé/Marktbericht — Maschine liest, Mensch wartet
       2. immometrica   dasselbe aus dem Portal
       3. voice         der Mensch ergaenzt, was die Maschine nicht fand
       4. pricehubble / sprengnetter / dealpilot
                        Marktbewertung — braucht die Adresse, also zuletzt

     UND DIE MARKTBEWERTUNG WANDERT IN DEN SPRECHLAUF, wenn beide gewaehlt
     sind: dort kann der Nutzer die Stufe waehlen (einfach oder erweitert,
     je nach Plan und Kontingent), sie laeuft im Hintergrund weiter, und
     ihre Werte landen in derselben Uebernahme-Tabelle wie alles andere.
     Danach meldet der Sprechlauf zurueck, dass er sie erledigt hat —
     sonst liefe sie zweimal und kostete zweimal. */
  /* v1293b: Ein Schnappschuss der Formularwerte. Nur so laesst sich
     sagen, was der IMPORT gebracht hat — und nicht, was ohnehin schon
     dastand. Gemessen ohne ihn: „71 Angaben aus dem Exposé", obwohl der
     Import zehn Felder gefuellt hatte. Der Rest waren die Vorgaben aus
     `index.html` (Notar 2,20 %, Grunderwerbsteuer 6,50 %, Mietsteigerung
     3 % …). Eine Zahl, die der Nutzer nicht wiedererkennt, ist schlimmer
     als keine. */
  function _formularStand() {
    var out = {};
    try {
      (window.FIELDS || []).forEach(function (id) {
        var el = document.getElementById(id);
        if (!el || el.type === 'checkbox') return;
        var v = String(el.value || '').trim();
        if (v !== '') out[id] = v;
      });
    } catch (e) {}
    return out;
  }
  function _formularNeu(vorher) {
    var jetzt = _formularStand(), neu = [];
    Object.keys(jetzt).forEach(function (id) {
      if (vorher[id] !== jetzt[id]) neu.push(id);
    });
    return neu;
  }

  /* ══ v1995 · DER RIEGEL ════════════════════════════════════════════

     Marcel am 08.10.2026: „Wenn wir ein Objekt angelegt haben und im
     Objekt sind und das schon reingeladen ist, dann sollten wir diese
     Werte wie ImmoMetrica, auch Exposé, oder auch geführte
     Eingabe/Sprache ausgrauen … Das machen wir halt nur, wenn noch
     nichts drin steht."

     WORAN „SCHON REINGELADEN" ERKANNT WIRD - GEMESSEN, nicht gefuehlt.
     Die Gesamtzahl gefuellter Felder taugt NICHT: auch ohne Objekt sind
     64 Felder gefuellt (Vorgaben aus dem Investitionsprofil).

       ohne Objekt        64 Felder gesamt,  0 von 11 KERNfeldern
       Objekt 2026-1036   95 Felder gesamt, 10 von 11 KERNfeldern

     Die Schwelle steht bei DREI - weit genug von beiden Messwerten,
     dass weder ein frisches Objekt versehentlich sperrt noch ein halb
     gefuelltes durchrutscht.

     Gesperrt werden die QUELLEN, die Felder ueberschreiben koennen.
     `dealpilot` bleibt immer frei - das sind die Stufen, und der
     Marktbericht ist genau das, was Marcel ab hier noch will. */
  var RIEGEL_KERN = ['plz', 'ort', 'str', 'hnr', 'wfl', 'kp', 'baujahr', 'nkm', 'grd', 'objart', 'zimmer'];
  /* v2217 · „gefuehrt" ist NICHT mehr unter dem Riegel. Marcel 14.10.2026:
     „ist der Prozess rund, wenn man aus dem Quick-Check ein Objekt speichert
     - kann man dann in der Datenaufnahme die geführte Eingabe machen?"
     Gemessen: nein, nur über „Freigeben" - dabei fragt die geführte Eingabe
     ausschliesslich LUECKEN ab (voice-import.js rueckfragen: _rfFehlt, „die
     frage ich nicht noch einmal") und überschreibt nie. Der Riegel schützte
     dort nichts und sperrte genau den naechsten Schritt nach dem Quick-Check.
     Exposé, ImmoMetrica und freie Sprache bleiben gesperrt: sie koennen
     Felder überschreiben (Marcels Entscheidung vom 08.10.2026). */
  var RIEGEL_QUELLEN = ['import', 'immometrica', 'voice'];
  var RIEGEL_SCHWELLE = 3;
  var _riegelFrei = null;   /* Schluessel des Objekts, fuer das freigegeben wurde */

  function _riegelKernZahl() {
    var n = 0;
    for (var i = 0; i < RIEGEL_KERN.length; i++) {
      var e = document.getElementById(RIEGEL_KERN[i]);
      if (e && String(e.value || '').trim() !== '') n++;
    }
    return n;
  }
  function _riegelGreift() {
    var key = window._currentObjKey || null;
    if (_riegelFrei !== null && _riegelFrei === key) return false;   /* fuer dieses Objekt freigegeben */
    return _riegelKernZahl() >= RIEGEL_SCHWELLE;
  }

  /* Die Freigabe gilt fuer EIN Objekt und verfaellt beim Wechsel. Ein
     Umbau, der sich nicht abwaehlen laesst, ist kein Angebot, sondern
     eine Ansage. */
  function riegelFreigeben() {
    _riegelFrei = window._currentObjKey || null;
    riegelNachziehen();
    try { toast('Quellen freigegeben - sie können jetzt Felder überschreiben'); } catch (e) {}
  }
  window.DealPilotRiegel = {
    greift: _riegelGreift, kernZahl: _riegelKernZahl,
    freigeben: riegelFreigeben,
    nachziehen: function () { riegelNachziehen(); },
  };

  function riegelNachziehen() {
    var bar = document.querySelector('.dp-pfbar');
    if (!bar) return 0;
    var zu = _riegelGreift();
    var n = 0;
    RIEGEL_QUELLEN.forEach(function (src) {
      var tile = bar.querySelector('.dp-pf-tile[data-src="' + src + '"]');
      if (!tile) return;
      var box = tile.querySelector('input[type=checkbox]');
      /* Was von Haus aus gesperrt ist (z. B. ImmoMetrica ohne Schluessel),
         bleibt gesperrt - der Riegel merkt sich, was ER getan hat. */
      if (zu) {
        if (tile.getAttribute('data-riegel') === 'zu') return;
        tile.setAttribute('data-riegel', 'zu');
        tile.setAttribute('data-riegel-titel', tile.getAttribute('title') || '');
        tile.classList.add('dp-pf-riegel-zu');
        tile.setAttribute('title', 'Gesperrt: dieses Objekt ist schon gefüllt — diese Quelle würde Felder überschreiben. Über „Freigeben“ trotzdem einlesen.');
        if (box) { box.checked = false; box.disabled = true; }
        tile.classList.remove('on');
        n++;
      } else if (tile.getAttribute('data-riegel') === 'zu') {
        tile.removeAttribute('data-riegel');
        var alt = tile.getAttribute('data-riegel-titel');
        if (alt) tile.setAttribute('title', alt); else tile.removeAttribute('title');
        tile.removeAttribute('data-riegel-titel');
        tile.classList.remove('dp-pf-riegel-zu');
        if (box) box.disabled = false;
        n++;
      }
    });
    _riegelHinweis(bar, zu);
    return n;
  }

  /* Die Zeile sagt WARUM gesperrt ist und bietet den Ausweg an. Ohne sie
     waere der Riegel eine Sperre, die niemand erklaert. */
  /* v2178 · Marcel am 13.10.2026: „Kann man auf der Datenaufnahmekarte das
     ‚trotzdem freigeben' ueber die ‚Daten einlesen'-Funktionen abbilden und
     nur freigeben nennen? Dann wird die Karte naemlich nicht so verzerrt. Es
     soll trotzdem im Hintergrund ausgegraut sein."
     Bis v2177 haengte hier eine eigene Zeile unter den Quellen. Jetzt steht
     eine Kachel „Freigeben" IN der Reihe - ohne Checkbox, damit sie nie als
     Quelle mitzaehlt (selectedSources liest nur input:checked). Das Warum
     steht im Tooltip. */
  /* v2189 · Marcel am 13.10.2026 (Bild datenaufnahme.png): „den Freigabe-
     Knopf hast du dahinter gesetzt und der Abrufen-Button rutscht nach
     unten. Ich wollte, dass der Bereich ausgegraut wird und einfach
     darüber der Button Freigabe abgebildet wird. So wird nichts verzerrt."
     Die Kachel IN der Reihe (v2178) machte die Reihe breiter, sie brach
     um und schob „Abrufen" in die nächste Zeile. Jetzt liegt der Knopf
     absolut ÜBER den ausgegrauten Quellen - er nimmt keinen Platz im Fluss. */
  function _riegelHinweis(bar, zu) {
    var id = 'oab-riegel-hinweis';
    var alt = document.getElementById(id);
    if (!zu) {
      if (alt) { var r0 = alt.parentNode; alt.remove(); if (r0 && r0.classList) r0.classList.remove('dp-pf-riegel-row'); }
      return;
    }
    if (alt) return;
    var tile = bar.querySelector('.dp-pf-tile[data-src="import"]');
    var row = tile ? tile.closest('.dp-pf-row') : null;
    if (!row) return;
    row.classList.add('dp-pf-riegel-row');
    var b = document.createElement('button');
    b.type = 'button';
    b.id = id;
    b.className = 'dp-pf-freigeben-ueber';
    b.title = 'Die Quellen sind gesperrt, weil dieses Objekt schon gefüllt ist — ein neues Einlesen würde Felder überschreiben. Freigeben, um trotzdem einzulesen.';
    b.innerHTML = '<span class="dp-pf-ic"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.8-1.2"/></svg></span><span class="dp-pf-lbl">Freigeben</span>';
    b.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); riegelFreigeben(); });
    row.appendChild(b);
    /* v2217 · seit „Dokumente" (frei) in derselben Reihe steht, liegt der
       Knopf ueber der Mitte der GESPERRTEN Kacheln - nicht der Reihe. */
    try {
      var zuK = row.querySelectorAll('.dp-pf-riegel-zu');
      if (zuK.length) {
        var rr = row.getBoundingClientRect(), a0 = zuK[0].getBoundingClientRect(), a1 = zuK[zuK.length - 1].getBoundingClientRect();
        if (rr.width > 0) b.style.left = ((a0.left + a1.right) / 2 - rr.left) + 'px';
      }
    } catch (e) {}
  }

  /* Nachziehen, wenn sich etwas aendert: Objektwechsel, Formulareingabe,
     und einmal nach dem Bau der Leiste. Ohne Beobachter steht der Riegel
     nach dem ersten Klick auf ein anderes Objekt falsch. */
  (function _riegelHorcher() {
    var _letzter = null;
    function pruefe() {
      var k = window._currentObjKey || null;
      if (k !== _letzter) { _letzter = k; _riegelFrei = (_riegelFrei === k) ? k : null; }
      try { riegelNachziehen(); } catch (e) {}
    }
    document.addEventListener('input', function (e) {
      if (e.target && RIEGEL_KERN.indexOf(e.target.id) >= 0) pruefe();
    }, true);
    document.addEventListener('dp:objekt-geladen', pruefe);
    setInterval(pruefe, 1500);
  })();

  async function runSelected() {
    var srcs = selectedSources();
    if (!srcs.length) { toast('Bitte mindestens eine Quelle auswählen'); return; }
    /* v1293: Dokumente vor Sprache vor Marktbewertung (war: voice-first). */
    /* v1742 · „gefuehrt" steht neben „voice": beide fuellen dasselbe
       Formular, nur auf verschiedenen Wegen. Die Reihenfolge ist dieselbe
       Logik wie bisher — erst was Dokumente liefern, dann was der Nutzer
       selbst sagt, dann die Marktbewertung. */
    var order = ['import', 'immometrica', 'voice', 'gefuehrt', 'pricehubble', 'sprengnetter', 'dealpilot'];
    var ordered = order.filter(function (s) { return srcs.indexOf(s) !== -1; });
    var btn = $('oab-run'); if (btn) btn.disabled = true;
    /* Was vorher lief, weiss der naechste Schritt — der Sprechlauf sagt
       dann „ich habe X Angaben aus dem Exposé" statt bei null anzufangen. */
    var vorlauf = [], mbImSprechlauf = false;
    /* v1293b: Der Stand VOR der Kette — die Differenz sagt, was die
       automatischen Quellen wirklich gebracht haben. */
    var standVorher = _formularStand();
    for (var i = 0; i < ordered.length; i++) {
      var s = ordered[i];
      try {
        if (s === 'voice') {
          setProg('Sprachaufzeichnung …');
          /* v1858 · Marcel: „es geht nicht die Kombi Marktbewertung und geführte
             Eingabe … oder wir hätten einen Doppelabruf." Der Sprechlauf ruft
             KEINE Marktbewertung mehr selbst ab — das macht danach der eine
             DealPilot-Schritt unten, mit der gewählten Stufe. Ein Weg, ein Abruf. */
          var _mbGewaehlt = false;
          var _erg = await new Promise(function (res) {
            if (window.VoiceImport) {
              window.VoiceImport.open(res, { vorlauf: vorlauf.slice(), marktbewertung: _mbGewaehlt,
                                             vorlaufFelder: _formularNeu(standVorher) });
            } else res();
          });
          /* Hat der Sprechlauf die Marktbewertung selbst geholt, faellt sie
             hier aus — zweimal abrufen heisst zweimal bezahlen. */
          if (_erg && _erg.marktGeholt) mbImSprechlauf = true;
          vorlauf.push('voice');
        }
        /* v1742 · Derselbe Sprechlauf, nur ohne die Wahlkarte davor: wer die
           Kachel „Geführte Eingabe" angeklickt hat, hat sich schon
           entschieden. `vorlauf` und `vorlaufFelder` werden mitgegeben wie
           bei „Sprache", damit der geführte Weg weiss, was ein vorheriger
           Import bereits gefüllt hat — sonst fragt er danach noch einmal. */
        else if (s === 'gefuehrt') {
          setProg('Geführte Eingabe …');
          await new Promise(function (res) {
            if (window.VoiceImport) {
              window.VoiceImport.open(res, { gefuehrt: true, vorlauf: vorlauf.slice(),
                                             vorlaufFelder: _formularNeu(standVorher) });
            } else res();
          });
          vorlauf.push('gefuehrt');
        }
        else if (s === 'import') { setProg('Import …'); await new Promise(function (res) { openCombinedImport(res); }); vorlauf.push('import'); }
        else if (s === 'immometrica') { setProg('ImmoMetrica …'); await new Promise(function (res) { if (window.ImmoMetricaImport) window.ImmoMetricaImport.open(function (picked) { applyImmometrica(picked); res(); }, { target: 'obj', onClose: function () { res(); } }); else res(); }); vorlauf.push('immometrica'); }
        else if (s === 'pricehubble' || s === 'sprengnetter') { setProg((s === 'pricehubble' ? 'PriceHubble' : 'Sprengnetter') + ' …'); await avmFetch(s); }
        else if (s === 'dealpilot') {
          if (mbImSprechlauf) { try { console.log('[obj-actions] DealPilot-Marktbewertung lief schon im Sprechlauf'); } catch (e) {} continue; }
          /* v1858 · die gewählte Stufe (Eingabetiefe) — fehlen Pflichtfelder,
             zeigt der Reiter Objekt die Liste und es wird NICHT abgerufen. */
          var _R = window.DealPilotObjektReiter, _z = (_R && _R.mbWahl) ? _R.mbWahl() : (window.DpDetailgrad ? DpDetailgrad.stufe() : 1);   /* v3078: gewählte Marktbericht-Stufe */
          if (_R && typeof _R.fehltFuer === 'function' && _R.fehltFuer(_z).length) {
            setProg('Stufe ' + _z + ': Angaben fehlen — siehe Reiter Objekt');
            try { _R.stufeAbrufen(_z); } catch (e) {}
            continue;
          }
          setProg('DealPilot-Marktbewertung · Stufe ' + _z + ' …');
          try { if (window.DealPilotMB) await window.DealPilotMB.run({ stufe: _z }); } catch (e) {}
        }
      } catch (e) { try { console.warn('[obj-actions] step', s, e); } catch (_) {} }
    }
    setProg(''); if (btn) btn.disabled = false;
  }

  /* ════════════════════ AVM ══════════════════════════════════════ */
  function highlightMissing(p) {
    document.querySelectorAll('.oab-missing-hl').forEach(function (el) { el.classList.remove('oab-missing-hl'); });
    var inp = mainInputs(), first = null;
    (REQUIRED[p] || []).forEach(function (f) { if (!inp[f[0]]) { var el = $(f[0] === 'objektart' ? 'objart' : f[0]); if (el) { el.classList.add('oab-missing-hl'); if (!first) first = el; } } });
    if (first && first.scrollIntoView) first.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  function missingPairs(provider) {
    var i = mainInputs();
    return (REQUIRED[provider] || []).filter(function (f) { return !i[f[0]] || String(i[f[0]]).trim() === ''; });
  }
  function promptMissing(provider) {
    var pairs = missingPairs(provider);
    if (provider === 'sprengnetter') {  /* v393: Straße+Hausnummer immer abfragen, wenn fehlend */
      var _mi = mainInputs();
      [['str', 'Straße'], ['hnr', 'Hausnummer']].forEach(function (f) {
        if ((!_mi[f[0]] || String(_mi[f[0]]).trim() === '') && !pairs.some(function (p) { return p[0] === f[0]; })) pairs.push(f);
      });
    }
    if (!pairs.length) { avmFetch(provider); return; }
    /* v441-inline-missing: kein Modal mehr – Pflichtfelder inline rot markieren */
    try { document.querySelectorAll('.oab-missing-hl').forEach(function(el){ el.classList.remove('oab-missing-hl'); }); } catch (e) {}
    var _firstM441 = null;
    pairs.forEach(function (f) {
      var el = $(f[0] === 'objektart' ? 'objart' : f[0]);
      if (el) { el.classList.add('oab-missing-hl'); if (!_firstM441) _firstM441 = el; }
    });
    if (_firstM441 && _firstM441.scrollIntoView) _firstM441.scrollIntoView({ behavior: 'smooth', block: 'center' });
    toast('Bitte die markierten Pflichtfelder ausf\u00fcllen');
    return;

    var pName = provider === 'pricehubble' ? 'PriceHubble' : 'Sprengnetter';
    var ov = document.createElement('div'); ov.className = 'oabi-ov'; ov.id = 'oab-miss-ov';
    var rows = pairs.map(function (f) {
      var key = f[0], label = f[1];
      if (key === 'objektart') {
        var sel = document.getElementById('objart');
        var opts = sel ? sel.innerHTML : '<option value="">–</option>';
        return '<div class="f"><label>' + escH(label) + '</label><select data-mf="objart">' + opts + '</select></div>';
      }
      return '<div class="f"><label>' + escH(label) + '</label><input type="text" autocomplete="off" data-form-type="other" data-mf="' + key + '" value="' + escH(val(key) || '') + '"></div>'; /* v742-avm-persist: Browser-Adress-Popup weg */
    }).join('');
    ov.innerHTML =
      '<div class="oabi-modal" style="max-width:440px">' +
        '<div class="oabi-head"><span style="color:var(--gold,#C9A84C)">' + svg('analyze', 20) + '</span><h3>Fehlende Angaben — ' + pName + '</h3></div>' +
        '<div class="oabi-sub">Diese Pflichtfelder braucht der Abruf. Eintragen und „Weiter".</div>' +
        '<div class="oabi-body"><div class="g2">' + rows + '</div></div>' +
        '<div class="oabi-foot"><button type="button" class="oabi-btn" id="oab-miss-cancel">Abbrechen</button>' +
          '<button type="button" class="oabi-btn primary" id="oab-miss-go">Weiter</button></div>' +
      '</div>';
    document.body.appendChild(ov);
    var objSel = ov.querySelector('select[data-mf="objart"]');
    if (objSel) { var cur = document.getElementById('objart'); if (cur) objSel.value = cur.value; }
    function close() { var x = $('oab-miss-ov'); if (x) x.remove(); }
    $('oab-miss-cancel').addEventListener('click', close);
    $('oab-miss-go').addEventListener('click', function () {
      ov.querySelectorAll('[data-mf]').forEach(function (el) {
        var id = el.getAttribute('data-mf'), v = el.value;
        if (v != null && String(v).trim() !== '') setInput(id, v);
      });
      close();
      avmFetch(provider);
    });
  }
  async function avmFetch(provider) {
    var miss = missingFor(provider);
    if (miss.length) { promptMissing(provider); return; }
    try {
      var res = await fetch('/api/v1/avm/' + provider, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token() }, body: JSON.stringify({ inputs: mainInputs(), objectId: window._currentObjKey || null }) }); /* v742-avm-history-ui */
      var data = await res.json().catch(function () { return {}; });
      if (!res.ok) {
        /* v1194 · „Nicht genug Credits" war die abgeschaffte Waehrung, und
           `required` ist ohnehin immer 1. Der Server schickt in `error`
           bereits den fertigen deutschen Satz („Kein Marktwert-Abruf mehr
           frei.", routes/avm.js:233) — den zeigen, statt daneben einen
           zweiten zu bauen, der auseinanderlaufen kann. */
        if (data && data.needs_credits) toast('⚠ ' + (data.error || 'Kein Marktwert-Abruf mehr frei.'));
        else if (data && data.missing_fields) { promptMissing(provider); }
        else if (data && data.disabled) toast('Marktradar ist derzeit deaktiviert.');
        else toast('⚠ Marktradar-Abruf fehlgeschlagen' + (data && data.message ? ': ' + data.message : ''));
        return;
      }
      if (data && data.result) { _avm[data.result.provider] = data.result; renderResults(); /* v742-avm-persist: nur echte Live-Ergebnisse persistieren (kein Stub/live-unmapped) */ if (data.result.mode === 'live') { persistAvmState(); } toast('✓ ' + data.result.provider + (data.mode === 'stub' ? ' (Demo — kostenlos)' : ' (−1 Marktwert-Abruf)')); if (data.mode !== 'stub') { try { setTimeout(function(){ if (window.AiCredits && typeof window.AiCredits.refreshAvm === 'function') window.AiCredits.refreshAvm(); }, 400); } catch (e) {} } return data.result; }
    } catch (e) { toast('⚠ Netzwerkfehler beim Marktradar-Abruf'); }
  }

  /* ══════════════════════════════════════════════════════════════════
     v1703 · MARKTPREIS AUS DEM CO-PILOTEN
     ══════════════════════════════════════════════════════════════════
     Marcel: „es waere vielleicht auch cool, wenn wir aus dem Copiloten
     auch eine neue Anfrage machen koennten an unsere Schnittstelle, wie
     denn so die gaengigen Marktpreise oder Marktpreisindikationen sind.
     Kann man ja vorher sagen, dass das einen Abruf kosten wuerde."

     Hier wird KEIN zweiter Abrufweg gebaut. `avmFetch()` ist der Weg -
     mit Pflichtfeldpruefung, den Fehlertexten des Servers, Persistenz
     und Guthaben-Auffrischung. Der Co-Pilot bekommt nur eine Tuer
     dorthin.

     > Ein zweiter Abrufweg waere ein zweiter Ort, an dem die Einheit
     > „Abruf" spaeter falsch stehen kann - genau der Fehler, an dem
     > v1664 aufgefallen ist („zwei Stellen, die dasselbe ankuendigen,
     > und nur eine wurde umgestellt").

     Der Anbieter wird nicht erfragt: genommen wird der erste, fuer den
     die Pflichtfelder vollstaendig sind. Fehlt ueberall etwas, wird
     NICHT abgerufen und NICHTS belastet - die fehlenden Felder kommen
     als Text zurueck, damit der Chat sie benennen kann. */
  function marktpreisFuerCopilot() {
    return new Promise(function (fertig) {
      if (!(_avmHealth && _avmHealth.available)) {
        fertig({ ok: false, grund: 'aus',
                 text: 'Die Marktbewertung ist derzeit nicht verfügbar.' });
        return;
      }

      var kandidaten = ['sprengnetter', 'pricehubble'];
      var frei = kandidaten.filter(function (p) { return !provComingSoon(p) && !missingFor(p).length; });

      if (!frei.length) {
        /* Die kuerzeste Liste nennen - das ist der Weg mit dem wenigsten
           Aufwand fuer den Menschen. */
        var beste = kandidaten.filter(function (p) { return !provComingSoon(p); })
                              .map(function (p) { return missingFor(p); })
                              .sort(function (a, b) { return a.length - b.length; })[0] || [];
        fertig({ ok: false, grund: 'felder', fehlend: beste,
                 text: beste.length
                   ? 'Dafür fehlen noch Pflichtangaben: ' + beste.join(', ') + '.'
                   : 'Dafür fehlen noch Pflichtangaben.' });
        return;
      }

      var provider = frei[0];
      var demo = !!(_avmHealth && _avmHealth.mode === 'stub');

      function los() {
        Promise.resolve(avmFetch(provider)).then(function (r) {
          if (!r) { fertig({ ok: false, grund: 'abruf',
                             text: 'Der Abruf hat kein Ergebnis geliefert.' }); return; }
          fertig({ ok: true, demo: r.mode === 'stub', ergebnis: r });
        }, function () {
          fertig({ ok: false, grund: 'abruf', text: 'Der Abruf ist fehlgeschlagen.' });
        });
      }

      /* Im Demo-Modus kostet nichts - dann auch keine Frage. Genauso wie
         im Tab Objekt (v1259). */
      if (demo) { los(); return; }

      abrufFrage({
        titel: 'Marktpreis abrufen',
        frage: 'Für diese Marktpreis-Indikation wird dein Kontingent belastet:',
        posten: [{ n: 1, was: 'Marktwert-Abruf' }],
        knopf: 'Abrufen',
        /* Eigener Merker. Wer im Tab Objekt „nicht mehr fragen" gesetzt
           hat, hat das fuer die Quellenleiste getan, nicht fuer eine
           Frage im Chat - eine Zustimmung wandert nicht mit. */
        merker: 'dp_skip_abruf_copilot',
        los: los,
        ab: function () { fertig({ ok: false, grund: 'abgebrochen' }); }
      });
    });
  }

  function pickMW(r) { return _span === 'low' ? r.low : _span === 'high' ? r.high : r.marktwert; }
  function pickMM(r) { return _span === 'low' ? r.marktmieteLow : _span === 'high' ? r.marktmieteHigh : r.marktmieteCold; }
  function spanLabel() { return _span === 'low' ? 'Unten' : _span === 'high' ? 'Oben' : 'Durchschnitt'; }
  function spanRow(lo, mid, hi) {
    function piece(v, sel) { return sel ? '<b>' + fmt0(v) + ' €</b>' : fmt0(v) + ' €'; }
    return 'Spanne ' + piece(lo, _span === 'low') + ' · ' + piece(mid, _span === 'mid') + ' · ' + piece(hi, _span === 'high');
  }
  /* v742-avm-history-ui: Bewertungshistorie unter den Karten */
  function _v742FmtEur(n) { if (n == null) return '\u2013'; try { return Number(n).toLocaleString('de-DE') + ' \u20ac'; } catch (e) { return n + ' \u20ac'; } }
  function _v742FmtDate(s) { try { var d = new Date(s); return ('0'+d.getDate()).slice(-2)+'.'+('0'+(d.getMonth()+1)).slice(-2)+'.'+d.getFullYear(); } catch (e) { return ''; } }
  /* v747-prov-names: echte Anbieternamen (Marcel-Entscheidung) */
  function _v742ProvLabel(p) { var x = String(p||'').toLowerCase(); if (x==='pricehubble') return 'PriceHubble'; if (x==='sprengnetter') return 'Sprengnetter'; if (x==='dealpilot') return 'DealPilot'; if (x==='manuell') return 'Manuell'; return p; }
  function _v747ProvLogo(p) { var x = String(p||'').toLowerCase(); if (x==='pricehubble') return 'img/pricehubble.jpg'; if (x==='sprengnetter') return 'img/sprengnetter.jpg'; if (x==='dealpilot') return 'img/dealpilot-logo.png'; return null; }
  function _v747HistIcon() { return '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="M7 14l4-4 3 3 5-6"/></svg>'; }
  function _v742RenderHistory() {
    /* v743-hist-target + v745-hist-table + v747-hist-logo: Ziel Tab Bewertung (s6) */
    var box = document.getElementById('avm-history-host');
    if (!box) return;
    var objId = window._currentObjKey;
    if (!objId) { box.style.display = ''; box.innerHTML = '<div class="oab-h-head ct ct-pro"><span class="ct-ico">' + _v747HistIcon() + '</span><span class="oab-h-title">Bewertungshistorie</span></div><div class="oab-h-empty">Objekt speichern, um Bewertungen zu erfassen.</div>'; return; }
    if (!window.Auth || typeof window.Auth.apiCall !== 'function') return;
    /* v744-import-state: vorhandene Live-Bewertungen einmalig uebernehmen */
    if (!window._v744Imported) { window._v744Imported = {}; }
    if (!window._v744Imported[objId]) {
      window._v744Imported[objId] = true;
      var _liveResults = [];
      try { Object.keys(_avm).forEach(function (p) { if (_avm[p] && _avm[p].mode === 'live') _liveResults.push(_avm[p]); }); } catch (e) {}
      if (_liveResults.length) {
        window.Auth.apiCall('/avm/' + objId + '/history/import', { method: 'POST', body: { results: _liveResults } })
          .then(function (r) { if (r && r.written) { try { _v742RenderHistory(); } catch (e) {} } })
          .catch(function () {});
      }
    }
    function _v745k(n) { if (n == null) return null; var v = Number(n); if (v >= 1000) return (Math.round(v / 1000)).toLocaleString('de-DE') + 'k'; return v.toLocaleString('de-DE'); }
    function _v745badge(it) {
      var p = String(it.provider || '').toLowerCase();
      var cls = (p === 'manuell') ? 'man' : (p === 'dealpilot' ? 'dp' : 'avm');
      var name = _v742ProvLabel(it.provider);
      var logo = _v747ProvLogo(it.provider);
      var img = logo ? ('<img class="oab-h-logo" src="' + logo + '" alt="">') : '';
      return '<span class="oab-h-badge oab-h-badge-' + cls + '">' + img + '<span class="oab-h-bname">' + name + '</span></span>';
    }
    window.Auth.apiCall('/avm/' + objId + '/history', { method: 'GET' }).then(function (resp) {
      var items = (resp && resp.items) || [];
      /* v2841 · ohne Historie keine Karte: vorher stand hier eine leere Karte (42 px,
         gemessen an Westerfeldstr. 140). Der Knopf „+ Eintrag" erscheint mit dem ersten Eintrag. */
      if ((window._currentObjKey || null) !== objId) return;
      if (!items.length) { box.innerHTML = ''; box.style.display = 'none'; return; }
      box.style.display = '';
      var rows = items.map(function (it) {
        var sqm = it.eur_per_sqm ? ('<span class="oab-h-sub">' + Number(it.eur_per_sqm).toLocaleString('de-DE') + ' \u20ac/m\u00b2</span>') : '';
        var spanne = (it.low != null && it.high != null) ? (_v745k(it.low) + ' \u2013 ' + _v745k(it.high)) : '\u2013';
        var miete = it.marktmiete ? _v742FmtEur(it.marktmiete) : '\u2013';
        return '<tr>'
          + '<td class="oab-h-date">' + _v742FmtDate(it.created_at) + '</td>'
          + '<td>' + _v745badge(it) + '</td>'
          + '<td class="r"><span class="oab-h-mw">' + _v742FmtEur(it.marktwert) + '</span>' + sqm + '</td>'
          + '<td class="r oab-h-span">' + spanne + '</td>'
          + '<td class="r">' + miete + '</td>'
          + '<td class="r"><button type="button" class="oab-h-del" data-h-del="' + it.id + '" title="Eintrag löschen">\u00d7</button></td>'
          + '</tr>';
      }).join('');
      box.innerHTML = '<div class="oab-h-head ct ct-pro"><span class="ct-ico">' + _v747HistIcon() + '</span><span class="oab-h-title">Bewertungshistorie</span> <button type="button" class="oab-h-add" id="oab-h-add">+ Eintrag</button></div>'
        + (items.length ? '<table class="oab-h-tbl"><thead><tr><th>Datum</th><th>Quelle</th><th class="r">Marktwert</th><th class="r">Spanne</th><th class="r">Miete</th><th></th></tr></thead><tbody>' + rows + '</tbody></table>'
          : '<div class="oab-h-empty">Noch keine gespeicherten Bewertungen. Abrufe werden automatisch erfasst (max. 1 pro Anbieter und Tag).</div>');
      var addBtn = document.getElementById('oab-h-add');
      if (addBtn) addBtn.addEventListener('click', _v742AddManual);
      box.querySelectorAll('[data-h-del]').forEach(function (b) { b.addEventListener('click', function () { _v742DelEntry(b.getAttribute('data-h-del')); }); });
    }).catch(function () {});
  }
  function _v742AddManual() {
    var objId = window._currentObjKey; if (!objId) { try { toast('Bitte erst das Objekt speichern.'); } catch (e) {} return; }
    _v745HistModal();
  }
  /* v745-hist-modal: Eingabe-Dialog im Boarding-Look (Obsidian-Bar, Gold-Hero). */
  function _v745HistModal() {
    var objId = window._currentObjKey; if (!objId) return;
    var wfl = 0; try { wfl = numDe(val('wfl')) || 0; } catch (e) {}
    var old = document.getElementById('v743-hist-ov'); if (old) old.remove();
    var ov = document.createElement('div');
    ov.id = 'v743-hist-ov'; ov.className = 'v743-hist-ov';
    ov.innerHTML =
      '<div class="v743-hist-dlg" role="dialog" aria-modal="true">' +
        '<div class="v743-hist-brand"><span class="lg">Deal<b>Pilot</b></span><span class="tg">BEWERTUNG ERFASSEN</span></div>' +
        '<div class="v743-hist-hero"><div class="kick">HISTORIE</div><div class="h">Bewertung hinzuf\u00fcgen</div></div>' +
        '<div class="v743-hist-bd">' +
          '<div class="v743-hist-f"><label>Quelle</label>' +
            '<input type="text" id="v743-src" placeholder="z.B. Makler M\u00fcller, eigenes Gutachten" autocomplete="off"></div>' +
          '<div class="v743-hist-row">' +
            '<div class="v743-hist-f"><label>Marktwert (\u20ac)</label>' +
              '<input type="text" id="v743-mw" inputmode="numeric" placeholder="z.B. 250000" autocomplete="off"></div>' +
            '<div class="v743-hist-f"><label>Marktmiete kalt / Monat (\u20ac)</label>' +
              '<input type="text" id="v743-mm" inputmode="numeric" placeholder="optional" autocomplete="off"></div>' +
          '</div>' +
          '<div class="v743-hist-calc" id="v743-calc">' + (wfl ? ('Wohnfl\u00e4che ' + wfl + ' m\u00b2 \u2014 \u20ac/m\u00b2 wird automatisch berechnet') : 'Keine Wohnfl\u00e4che hinterlegt \u2014 \u20ac/m\u00b2 wird nicht berechnet') + '</div>' +
          '<div class="v743-hist-act">' +
            '<button type="button" class="v743-hist-cancel" id="v743-cancel">Abbrechen</button>' +
            '<button type="button" class="v743-hist-save" id="v743-save">Speichern</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(ov);
    var mwIn = document.getElementById('v743-mw');
    var calcEl = document.getElementById('v743-calc');
    function upd() {
      var mw = parseInt(String(mwIn.value).replace(/[^0-9]/g, ''), 10) || 0;
      if (wfl && mw) { calcEl.textContent = '\u20ac/m\u00b2: ' + Math.round(mw / wfl).toLocaleString('de-DE') + ' \u20ac (' + mw.toLocaleString('de-DE') + ' \u20ac / ' + wfl + ' m\u00b2)'; }
      else if (wfl) { calcEl.textContent = 'Wohnfl\u00e4che ' + wfl + ' m\u00b2 \u2014 \u20ac/m\u00b2 wird automatisch berechnet'; }
    }
    mwIn.addEventListener('input', upd);
    function close() { ov.remove(); }
    document.getElementById('v743-cancel').addEventListener('click', close);
    ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
    document.getElementById('v743-save').addEventListener('click', function () {
      var src = (document.getElementById('v743-src').value || '').trim();
      var mw = parseInt(String(mwIn.value).replace(/[^0-9]/g, ''), 10) || 0;
      var mm = parseInt(String(document.getElementById('v743-mm').value).replace(/[^0-9]/g, ''), 10) || 0;
      if (!mw) { try { toast('Bitte einen Marktwert eingeben.'); } catch (e) {} return; }
      var body = { sourceLabel: src || null, marktwert: mw };
      if (mm) body.marktmiete = mm;
      if (wfl && mw) body.eurPerSqm = Math.round(mw / wfl);
      window.Auth.apiCall('/avm/' + objId + '/history', { method: 'POST', body: body })
        .then(function () { try { toast('\u2713 Eintrag gespeichert'); } catch (e) {} close(); _v742RenderHistory(); })
        .catch(function () { try { toast('\u26a0 Speichern fehlgeschlagen'); } catch (e) {} });
    });
    try { document.getElementById('v743-src').focus(); } catch (e) {}
  }
  /* v745-hist-modal: Historie beim Oeffnen Tab Bewertung (s6) aktualisieren. */
  var _v745HookBound = false;
  function _v745BindTabHook() {
    if (_v745HookBound) return; _v745HookBound = true;
    document.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target.closest('.tab[data-target-sec="s6"]') : null;
      if (t) { setTimeout(function () { try { _v742RenderHistory(); } catch (e2) {} }, 60); }
    }, true);
    /* v2841 · beim Objektwechsel neu zeichnen (sonst stand die Historie des vorigen Objekts) */
    window.addEventListener('dp:object-ready', function () {
      var b = document.getElementById('avm-history-host'); if (b) { b.innerHTML = ''; b.style.display = 'none'; }
      setTimeout(function () { try { _v742RenderHistory(); } catch (e3) {} }, 200);
    });
  }
  /* v2841 · der Haken war seit v745 definiert, aber nirgends gebunden - die Karte
     „Bewertungshistorie" blieb dadurch immer leer (gemessen 22.10.2026). */
  try { _v745BindTabHook(); } catch (e) {}
  try { var _b0 = document.getElementById('avm-history-host'); if (_b0 && !_b0.innerHTML.trim()) _b0.style.display = 'none'; } catch (e) {}
  function _v742DelEntry(id) {
    var objId = window._currentObjKey; if (!objId || !id) return;
    window.Auth.apiCall('/avm/' + objId + '/history/' + id, { method: 'DELETE' })
      .then(function () { _v742RenderHistory(); }).catch(function () {});
  }
  function applyAvmHealth() {
    var m = $(MOUNT_ID); if (!m) return;
    var avmAvail = !!(_avmHealth && _avmHealth.available);
    ['pricehubble', 'sprengnetter'].forEach(function (p) {
      var lab = m.querySelector('.dp-pf-tile[data-src="' + p + '"]'); if (!lab) return;
      var soon = provComingSoon(p);
      var off = soon || !avmAvail;
      var cb = lab.querySelector('input'); if (cb) { cb.disabled = off; if (off) cb.checked = false; }
      lab.classList.toggle('dp-pf-soon-on', off);
      lab.classList.toggle('dp-pf-disabled', off); /* v727-tile-disabled: die echte Sperr-Klasse */
      if (off) lab.classList.remove('on');
      lab.style.opacity = '';
      if (soon) lab.setAttribute('title', 'Demnächst verfügbar');
      else if (!avmAvail) lab.setAttribute('title', 'Marktradar derzeit deaktiviert');
      else lab.removeAttribute('title');
    });
    var note = m.querySelector('.oab-note'); if (avmAvail && note) note.remove();
    try { updateCreditHint(); } catch (e) {}
  }
  function persistAvmState() {
    try {
      var el = document.getElementById('_avm_state');
      if (!el) return;
      el.value = JSON.stringify({ avm: _avm, collapsed: _collapsed });
      el.dispatchEvent(new Event('input', { bubbles: true }));  /* v392: -> Auto-Save persistiert ins JSONB */
    } catch (e) {}
  }
  function restoreAvmState() {
    var el = document.getElementById('_avm_state'), st = null;
    try { if (el && el.value) st = JSON.parse(el.value); } catch (e) {}
    _avm = (st && st.avm && typeof st.avm === 'object') ? st.avm : {};
    /* v742-avm-persist: alte Stub/live-unmapped-Staende rauswerfen (DEMO-Bug nach Wechsel) */
    Object.keys(_avm).forEach(function (p) {
      var m = _avm[p] && _avm[p].mode;
      if (m && m !== 'live') { delete _avm[p]; }
    });
    /* v787-avmx-collapsed: beim Laden IMMER minimiert (gespeicherten Offen-Zustand ignorieren). */
    _collapsed = {};
    var _restoredColl = (st && st.collapsed && typeof st.collapsed === 'object') ? st.collapsed : {};
    for (var _pk in _restoredColl) { if (Object.prototype.hasOwnProperty.call(_restoredColl, _pk)) _collapsed[_pk] = true; }
    /* v742-avm-persist: Karten beim Oeffnen default minimiert (nur wenn nicht explizit gesetzt) */
    Object.keys(_avm).forEach(function (p) {
      if (!(p in _collapsed)) { _collapsed[p] = true; }
    });
    renderResults();
  }
  function renderResults() { /* v752-avsec */
    var host = $('oab-results'); if (!host) return;
    try { window._oabAvm = _avm; } catch (e) {}
    if (window.AvmSection) {
      try { window.AvmSection.setExternal(_avm); } catch (e) {}
      window.AvmSection.render();
      return;
    }
    var provs = Object.keys(_avm).sort(function (a, b) { var o = { PriceHubble: 0, Sprengnetter: 1 }; return (o[a] == null ? 9 : o[a]) - (o[b] == null ? 9 : o[b]); });
    if (!provs.length) { host.innerHTML = ''; return; }
    host.innerHTML = provs.map(function (p) { return renderCard(_avm[p]); }).join('');
  }

  /* v752-avsec: Bruecken fuer den Section-Renderer (avm-section.js) */
  window._oabSetSpan = function (sp) { _span = (sp === 'med') ? 'mid' : sp; };
  window._oabApplyExternal = function (name) { if (_avm && _avm[name]) applyAvm(_avm[name]); };
  window._oabApplyConsensus = function (mw, mm) {
    var wfl = numDe(val('wfl')) || 0, ap = [];
    if (mw) { setInput('svwert', fmt0(mw)); try { markSvwertAvm(); } catch (e) {} ap.push('Verkehrswert'); }
    var mmSqm = (mm && wfl) ? (mm / wfl) : null;
    if (mmSqm) { setInput('ds2_marktmiete', mmSqm.toFixed(2).replace('.', ',')); ap.push('Marktmiete \u20ac/m\u00b2'); }
    try { if (typeof window.calc === 'function') window.calc(); } catch (e) {}
    try { if (typeof window.renderDealScore2 === 'function') window.renderDealScore2(); } catch (e) {}
    try { toast('\u2713 \u00d8 Konsens \u00fcbernommen (' + (ap.join(' + ') || 'Werte') + ')'); } catch (e) {}
  };

  function renderCard(r) { /* v751-avb */
    if (!document.getElementById('avb-style')) {
      var _avb = document.createElement('style'); _avb.id = 'avb-style';
      _avb.textContent = [
        '.avb{display:flex;flex-direction:column;border:1px solid var(--wl-ece2c8, #ece2c8);border-left:4px solid #0F73B8;border-radius:14px;overflow:hidden;background:#fff;box-shadow:0 6px 18px -13px rgba(110,82,18,.4)}',
        '.avb-head{display:flex;align-items:center;gap:9px;padding:0 14px;height:46px}',
        '.avb-mk{background:#fff;border-radius:7px;padding:3px 9px;display:inline-flex;align-items:center}',
        '.avb-mk img{height:16px;width:auto;display:block}',
        '.avb-eye{font:800 10px/1 "Space Grotesk",system-ui,sans-serif;letter-spacing:.1em;text-transform:uppercase;color:rgba(255,255,255,.92)}',
        '.avb-cf{margin-left:auto;font:700 10px/1 "JetBrains Mono",monospace;color:#fff;background:rgba(255,255,255,.18);border:1px solid rgba(255,255,255,.32);border-radius:999px;padding:4px 10px;white-space:nowrap}',
        '.avb-min{width:26px;height:26px;border:1px solid rgba(255,255,255,.4);border-radius:7px;background:rgba(255,255,255,.12);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;color:#fff;transition:transform .2s;flex:0 0 auto}',
        '.avb.collapsed .avb-min svg{transform:rotate(180deg)}',
        '.avb-perf{position:relative;height:0;border-top:1.5px dashed color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 55%, transparent);margin:0 12px}',
        '.avb-body{display:flex;flex-direction:column;flex:1;padding:12px 14px 0}',
        '.avb-mw{font-family:"Cormorant Garamond",Georgia,serif;font-size:26px;font-weight:700;line-height:1;color:#2A2727}',
        '.avb-sub{font:9.5px/1.4 "JetBrains Mono",monospace;margin-top:6px;color:#7A7370;min-height:14px}',
        '.avb-miete{font:10px/1.4 "JetBrains Mono",monospace;margin-top:7px;color:#7A7370;min-height:15px}',
        '.avb-miete b{color:#2A2727;font-size:12px}',
        '.avb-f3{display:flex;gap:7px;margin-top:11px}',
        '.avb-fi{flex:1;border:1px solid var(--wl-efe7d2, #efe7d2);border-radius:9px;padding:6px 8px;min-width:0;background:#fffdf8}',
        '.avb-fi .k{font:700 6.5px/1 "Space Grotesk",system-ui,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#a59c86}',
        '.avb-fi .v{font:700 11px/1.25 "JetBrains Mono",monospace;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
        '.avb-lage{margin-top:11px;min-height:26px;display:flex;align-items:center;gap:6px;flex-wrap:wrap}',
        '.avb-lchip{font:700 9.5px/1 "JetBrains Mono",monospace;padding:4px 9px;border-radius:999px;background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 14%, transparent);color:var(--wl-9a7f33, #9a7f33)}',
        '.avb-nolage{font:9px/1.3 "JetBrains Mono",monospace;color:#b3ab98}',
        '.avb-cmp{margin-top:11px;border:1px solid #e3ecf6;border-radius:10px;overflow:hidden}',
        '.avb-cmp summary{list-style:none;cursor:pointer;display:flex;align-items:center;gap:8px;padding:8px 11px;background:#f1f6fb;font:700 10.5px/1 "JetBrains Mono",monospace;color:#0F73B8}',
        '.avb-cmp summary::-webkit-details-marker{display:none}',
        '.avb-cmp summary .ch{margin-left:auto;transition:transform .2s}',
        '.avb-cmp[open] summary .ch{transform:rotate(180deg)}',
        '.avb-cmp table{width:100%;border-collapse:collapse;font:10px/1.3 "JetBrains Mono",monospace}',
        '.avb-cmp th{text-align:right;color:#8a9cc2;font:700 7.5px/1 "Space Grotesk",sans-serif;letter-spacing:.04em;text-transform:uppercase;padding:7px 8px;border-bottom:1px solid #eef3f9}',
        '.avb-cmp th:first-child{text-align:left}',
        '.avb-cmp td{text-align:right;padding:6px 8px;border-bottom:1px solid #f4f7fb;color:#3f4a5c}',
        '.avb-cmp td:first-child{text-align:left;font-weight:700;color:#23303f}',
        '.avb-spanrow{display:flex;align-items:center;gap:8px;margin-top:12px}',
        '.avb-spanlbl{font:600 11px/1 "Inter",system-ui,sans-serif;color:#6b6660}',
        '.avb-foot{display:flex;padding:11px 14px 4px}',
        '.avb-apply{margin-left:auto;display:inline-flex;align-items:center;gap:6px;border:none;border-radius:11px;padding:9px 14px;font:700 12px/1 "Inter",system-ui,sans-serif;color:#2c2410;cursor:pointer;background:linear-gradient(110deg,var(--wl-e8cc7a, #E8CC7A),var(--wl-c9a84c, #C9A84C) 60%,var(--wl-b8932f, #b8932f));box-shadow:inset 0 1px 0 rgba(255,255,255,.5),0 4px 13px -7px rgba(160,120,20,.55)}',
        '.avb.collapsed .avb-perf,.avb.collapsed .avb-body,.avb.collapsed .avb-foot,.avb.collapsed .avb-legal{display:none}',
        '.avb-legal{padding:7px 14px 12px;font:9px/1.3 "JetBrains Mono",monospace;color:#b3ab98;text-align:center}'
      ].join('');
      document.head.appendChild(_avb);
    }
    var prov = r.provider || '';
    var isSpr = (prov === 'Sprengnetter');
    var isPh = (prov === 'PriceHubble');
    var pri = isPh ? '#1F3A6E' : '#0F73B8';
    var wfl = numDe(val('wfl')) || 0, kp = numDe(val('kp')) || 0;
    var mw = pickMW(r), mm = pickMM(r);
    var mwSqm = wfl ? (mw / wfl) : (r.eurPerSqm || null);
    var mmSqm = (mm && wfl) ? (mm / wfl) : (r.marktmieteEurSqm || null);
    /* v1868 · Marcel: „als schmaleren Streifen" — eingeklappt ist der Standard,
       auch direkt nach dem Abruf; der Streifen trägt die Kennzahlen, der
       Pfeil holt die ganze Karte. */
    var coll = (prov in _collapsed) ? !!_collapsed[prov] : true;
    /* Feld 1 — Preis-Einordnung (fairpriceLabel hat Vorrang, sonst KP vs Marktwert) */
    var diff = (kp && mw) ? ((mw - kp) / kp * 100) : null;
    var pcLabel, pcCol;
    if (r.fairpriceLabel) { pcLabel = r.fairpriceLabel; }
    else if (diff == null) { pcLabel = '\u2013'; }
    else { pcLabel = diff <= -10 ? 'Sehr teuer' : diff <= -3 ? 'Teuer' : diff < 3 ? 'Marktgerecht' : diff < 10 ? 'G\u00fcnstig' : 'Sehr g\u00fcnstig'; }
    pcCol = diff == null ? '#7A7370' : (diff < -3 ? '#B8625C' : diff > 3 ? '#3FA56C' : 'var(--wl-9a7f33, #9a7f33)');
    /* Feld 2 — Genauigkeit (Sprengnetter standardError -> Ampel, sonst conf-Text) */
    var accLabel, accCol;
    if (isSpr && r.standardError != null) {
      var se = r.standardError;
      accLabel = (se < 0.15 ? 'Hoch' : se <= 0.30 ? 'Mittel' : 'Niedrig') + ' \u00b7 ' + se.toFixed(2).replace('.', ',');
      accCol = se < 0.15 ? '#3FA56C' : se <= 0.30 ? 'var(--wl-9a7f33, #9a7f33)' : '#B8625C';
    } else {
      var ct = String(r.conf || '').toLowerCase();
      accLabel = (r.conf && !/sprengnetter avm/i.test(r.conf)) ? r.conf : (r.conf ? 'AVM' : '\u2013');
      accCol = /hoch|gut|sehr/.test(ct) ? '#3FA56C' : /mittel/.test(ct) ? 'var(--wl-9a7f33, #9a7f33)' : '#7A7370';
    }
    /* Feld 3 — Bewertung (Sprengnetter score 0-100) */
    var scoreTxt = (isSpr && r.score != null) ? (Math.round(r.score) + ' / 100') : '\u2013';
    /* Lage — nur wenn Anbieter Score liefert (sonst Zeile reserviert) */
    var lageHtml;
    if (r.scoreMicro != null || r.scoreMacro != null) {
      var lp = [];
      if (r.scoreMicro != null) lp.push('<span class="avb-lchip">Mikro \u00b7 ' + escH(r.scoreMicro) + '</span>');
      if (r.scoreMacro != null) lp.push('<span class="avb-lchip">Makro \u00b7 ' + escH(r.scoreMacro) + '</span>');
      lageHtml = lp.join('');
    } else {
      lageHtml = '<span class="avb-nolage">\u2014 keine Lagebewertung von diesem Anbieter</span>';
    }
    /* Vergleichsobjekte (nur Sprengnetter, gratis im Abruf) */
    var cmpHtml = '';
    if (isSpr && Array.isArray(r.comparePrices) && r.comparePrices.length) {
      var rows = r.comparePrices.slice(0, 6).map(function (c) {
        var dist = (c.distance != null) ? (c.distance >= 1000 ? (c.distance / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(c.distance) + ' m') : '\u2013';
        var fl = (c.livingArea != null) ? (Math.round(c.livingArea) + ' m\u00b2') : '\u2013';
        var by = (c.constructionYear != null) ? c.constructionYear : '\u2013';
        var vv = (c.value != null) ? (fmt0(c.value) + ' \u20ac') : '\u2013';
        var sim = (c.similarity != null) ? (Math.round(c.similarity <= 1 ? c.similarity * 100 : c.similarity) + ' %') : '\u2013';
        return '<tr><td>' + dist + '</td><td>' + fl + '</td><td>' + by + '</td><td>' + vv + '</td><td>' + sim + '</td></tr>';
      }).join('');
      cmpHtml = '<details class="avb-cmp"><summary>Vergleichsobjekte (' + r.comparePrices.length + ') <span class="ch">\u25be</span></summary>' +
        '<table><tr><th>Distanz</th><th>Fl\u00e4che</th><th>Baujahr</th><th>Wert</th><th>\u00c4hnl.</th></tr>' + rows + '</table></details>';
    }
    var logo = isPh ? 'img/pricehubble.jpg' : (isSpr ? 'img/sprengnetter.jpg' : '');
    var head = '<div class="avb-head" style="background:' + pri + '">' +
      (logo ? '<span class="avb-mk"><img src="' + logo + '" alt="' + escH(prov) + '"></span>' : '<span class="avb-eye">' + escH(prov) + '</span>') +
      '<span class="avb-eye">Marktbewertung</span>' +
      '<span class="avb-cf">' + escH(accLabel) + '</span>' +
      '<button type="button" class="avb-min" data-min="' + escH(prov) + '" title="' + (coll ? 'Aufklappen' : 'Minimieren') + '">' + svg('chevron', 16) + '</button>' +
      '</div>';
    var spanSeg = '<span class="qc6-seg avb-seg">' +
      '<button type="button" data-span="low"' + (_span === 'low' ? ' class="sel"' : '') + '>Unten</button>' +
      '<button type="button" data-span="mid"' + (_span === 'mid' ? ' class="sel"' : '') + '>\u00d8</button>' +
      '<button type="button" data-span="high"' + (_span === 'high' ? ' class="sel"' : '') + '>Oben</button></span>';
    return '<div class="avb avb-' + (isPh ? 'ph' : isSpr ? 'spr' : 'x') + (coll ? ' collapsed' : '') + '" style="border-left-color:' + pri + '">' +
      head +
      /* v1868 · der Streifen: sichtbar nur eingeklappt (CSS), dieselben Zahlen wie die Karte */
      '<div class="avb-strip">' +
        '<b class="mw">' + fmt0(mw) + ' €</b>' +
        (mwSqm ? '<span class="muted">' + fmt0(mwSqm) + ' €/m²</span>' : '') +
        (diff != null ? '<span style="color:' + pcCol + '">' + (diff >= 0 ? '+' : '') + diff.toFixed(1) + ' %</span>' : '') +
        '<span>Miete <b>' + fmt0(mm) + ' €</b>' + (mmSqm ? ' <span class="muted">' + mmSqm.toFixed(2).replace('.', ',') + ' €/m²</span>' : '') + '</span>' +
        '<span style="color:' + pcCol + '">' + escH(pcLabel) + '</span>' +
        '<span class="muted">Genauigkeit ' + escH(accLabel) + '</span>' +
        '<button type="button" class="avb-apply" data-apply="' + escH(prov) + '">' + svg('download', 12, '#2c2410') + ' übernehmen (' + spanLabel() + ')</button>' +
      '</div>' +
      '<div class="avb-perf"></div>' +
      '<div class="avb-body">' +
        '<div class="avb-mw">' + fmt0(mw) + ' \u20ac</div>' +
        '<div class="avb-sub">' + (mwSqm ? fmt0(mwSqm) + ' \u20ac/m\u00b2' : '') + (diff != null ? ' \u00b7 <span style="color:' + pcCol + '">' + (diff >= 0 ? '+' : '') + diff.toFixed(1) + '% vs. Kaufpreis</span>' : '') + '</div>' +
        '<div class="avb-miete">Miete <b>' + fmt0(mm) + ' \u20ac</b>' + (mmSqm ? ' \u00b7 ' + mmSqm.toFixed(2).replace('.', ',') + ' \u20ac/m\u00b2 kalt' : '') + '</div>' +
        '<div class="avb-f3">' +
          '<div class="avb-fi"><div class="k">Einordnung</div><div class="v" style="color:' + pcCol + '">' + escH(pcLabel) + '</div></div>' +
          '<div class="avb-fi"><div class="k">Genauigkeit</div><div class="v" style="color:' + accCol + '">' + escH(accLabel) + '</div></div>' +
          '<div class="avb-fi"><div class="k">Bewertung</div><div class="v">' + escH(scoreTxt) + '</div></div>' +
        '</div>' +
        '<div class="avb-lage">' + lageHtml + '</div>' +
        cmpHtml +
        '<div class="avb-spanrow"><span class="avb-spanlbl">Spanne</span>' + spanSeg + '</div>' +
      '</div>' +
      '<div class="avb-foot">' +
        '<button type="button" class="avb-apply" data-apply="' + escH(prov) + '">' + svg('download', 13, '#2c2410') + ' In Felder \u00fcbernehmen (' + spanLabel() + ')</button>' +
      '</div>' +
      '<div class="avb-legal">Marktpreisindikation \u2014 kein Gutachten n. \u00a7 194 BauGB</div>' +
    '</div>';
  }
  function setSelIfEmpty(id, v) { var el = $(id); if (!el || !v || el.value) return; el.value = v; try { el.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {} }
  function setInput(id, v) { var el = $(id); if (!el || v == null || v === '') return; el.value = v; try { el.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {} }
  /* v1313: die Erbbau-Zeile ueber dem Ergebnisblock der Marktbewertung.
     Sie wird angelegt, wenn sie gebraucht wird, und verschwindet wieder,
     sobald das Erbbaurecht abgewaehlt ist - sonst bliebe sie an einem
     Volleigentums-Objekt stehen und behauptete etwas Falsches. */
  function _erbHinweisZeigen(html) {
    var id = 'oab-erb-hinweis';
    var alt = document.getElementById(id);
    if (!html) { if (alt) alt.remove(); return; }
    var host = document.getElementById('oab-results');
    if (!host || !host.parentNode) return;
    var box = alt;
    if (!box) {
      box = document.createElement('div');
      box.id = id;
      box.style.cssText = 'margin:8px 0;padding:8px 10px;border-radius:8px;font-size:12px;line-height:1.5;' +
        'border:1px solid var(--wl-c9a84c, #C9A84C);background:var(--gold-bg, rgba(201,168,76,.08))';
      host.parentNode.insertBefore(box, host);
    }
    box.innerHTML = html;
  }

  function applyAvm(r) {
    if (!r) return;
    var mw = pickMW(r), mm = pickMM(r), wfl = numDe(val('wfl')) || 0, _ap = [];
    if (mw) { setInput('svwert', fmt0(mw)); markSvwertAvm(); _ap.push('svwert'); }
    var mmSqm = (mm && wfl) ? (mm / wfl) : r.marktmieteEurSqm;
    if (mmSqm) { setInput('ds2_marktmiete', mmSqm.toFixed(2).replace('.', ',')); _ap.push('ds2_marktmiete'); }
    if (r.wertentwicklung != null) { var p = r.wertentwicklung; setSelIfEmpty('ds2_wertsteigerung', p >= 3 ? 'sehr_hoch' : p >= 2 ? 'hoch' : p >= 1 ? 'mittel' : p > 0 ? 'niedrig' : 'keines'); _ap.push('ds2_wertsteigerung'); }
    function lc(s) { return s >= 8 ? 'sehr_gut' : s >= 6 ? 'gut' : s >= 4 ? 'durchschnittlich' : s >= 2 ? 'schwach' : 'sehr_schwach'; }
    if (r.scoreMacro != null) { setSelIfEmpty('makrolage', lc(r.scoreMacro)); _ap.push('makrolage'); }
    if (r.scoreMicro != null) { setSelIfEmpty('mikrolage', lc(r.scoreMicro)); _ap.push('mikrolage'); }
    try { if (typeof window._v236MarkQcLoaded === 'function' && _ap.length) window._v236MarkQcLoaded(_ap); } catch (e) {}
    try { if (typeof window.calc === 'function') window.calc(); } catch (e) {}
    try { if (typeof window.renderDealScore2 === 'function') window.renderDealScore2(); } catch (e) {}
    /* ═══ v1313 · Erbbaurecht in der Marktbewertung ═══════════════════════
       Marcels Vorgabe: „ganz wichtig mit unter Marktbewertung mit einbauen."

       Kein Bewertungspartner nimmt das Erbbaurecht entgegen. Gemessen am
       11.09.2026 gegen die echte GeoMap-API (Guthaben 258,00 -> 257,90 EUR):
       leasehold, heritableBuildingRight, groundLease, erbbaurecht und
       erbpacht quittiert sie samt und sonders mit 400 „Unrecognized field",
       und der Detail-Abruf kennt keins der Woerter. Sprengnetter und
       PriceHubble bekommen den Parameter ebenfalls nicht uebergeben.

       Was hier also ankommt, ist IMMER ein Volleigentumswert - auch bei
       einem Erbbaurechts-Objekt. Der Wert wandert unveraendert nach
       #svwert (das ist richtig so: dort steht der Volleigentumswert, und
       calc() kuerzt ihn beim Rechnen). Was fehlte, war der Satz dazu -
       sonst liest jemand 320.000 und haelt das fuer den Wert SEINER
       Wohnung. */
    try {
      if (window.DealPilotErbbau && DealPilotErbbau.istAn()) {
        var _er = DealPilotErbbau.rechnen();
        var _txt = '<b>Erbbaurecht:</b> ' + r.provider + ' bewertet Volleigentum — das Grundstück ist hier nicht dabei. ';
        if (_er && _er.ok) {
          _txt += 'DealPilot rechnet nach § 50 ImmoWertV einen Abschlag von <b>' +
            Math.round(_er.abschlag).toLocaleString('de-DE') + ' € · ' +
            _er.abschlagPct.toFixed(1).replace('.', ',') + ' %</b> — der Verkehrswert im Formular bleibt der Volleigentumswert, ' +
            'Wertpuffer, Wertsteigerung und Deal Score rechnen aber mit dem gekürzten Wert.';
        } else {
          _txt += 'Für den Abschlag fehlen noch Angaben (Restlaufzeit, Bodenwert) — siehe Reiter Objekt, Grund &amp; Boden.';
        }
        _erbHinweisZeigen(_txt);
      } else {
        _erbHinweisZeigen(null);
      }
    } catch (e) {}
    toast('✓ ' + r.provider + '-Werte übernommen (' + spanLabel() + ')');
  }

  /* ════════════════ KOMBINIERTER IMPORT (OCR + volles Mapping) ════ */
  function ensurePdfJs() {
    return new Promise(function (resolve, reject) {
      if (window.pdfjsLib) { resolve(window.pdfjsLib); return; }
      var sc = document.createElement('script');
      sc.src = '/vendor/cdn/pdf.js/3.11.174/pdf.min.js';
      sc.onload = function () { try { window.pdfjsLib.GlobalWorkerOptions.workerSrc = '/vendor/cdn/pdf.js/3.11.174/pdf.worker.min.js'; } catch (e) {} resolve(window.pdfjsLib); };
      sc.onerror = function () { reject(new Error('pdf.js konnte nicht geladen werden')); };
      document.head.appendChild(sc);
    });
  }
  function ensureTesseract() {
    return new Promise(function (resolve, reject) {
      if (window.Tesseract) { resolve(); return; }
      var sc = document.createElement('script');
      sc.src = '/vendor/cdn/tesseract.js/5.0.5/tesseract.min.js';
      sc.onload = function () { window.Tesseract ? resolve() : reject(new Error('Tesseract n/a')); };
      sc.onerror = function () { reject(new Error('tesseract.js konnte nicht geladen werden')); };
      document.head.appendChild(sc);
    });
  }
  async function extractPdfTextRaw(file) {
    await ensurePdfJs();
    var ab = await file.arrayBuffer();
    var pdf = await window.pdfjsLib.getDocument({ data: ab }).promise;
    var parts = [];
    for (var i = 1; i <= pdf.numPages; i++) { var page = await pdf.getPage(i); var c = await page.getTextContent(); parts.push(c.items.map(function (it) { return it.str; }).join(' ')); }
    return parts.join('\n\n');
  }
  // OCR-Fallback (wie Original-Import): bis zu 6 Seiten, deutsch
  async function extractOCR(file, statusCb) {
    await ensurePdfJs(); await ensureTesseract();
    var ab = await file.arrayBuffer();
    var pdf = await window.pdfjsLib.getDocument({ data: ab }).promise;
    var maxPages = Math.min(pdf.numPages, 6);
    if (statusCb) statusCb('OCR-Engine lädt …');
    var worker = await window.Tesseract.createWorker('deu', 1, { workerPath: '/vendor/cdn/tesseract.js/5.0.5/worker.min.js', corePath: '/vendor/cdn/tesseract-core/5.0.0', langPath: '/vendor/cdn/tessdata/deu/4.0.0_best_int', /* v2932 */ logger: function (m) { if (m && m.status === 'recognizing text' && statusCb) statusCb('OCR ' + Math.round((m.progress || 0) * 100) + ' %'); } });
    var all = [];
    try {
      for (var i = 1; i <= maxPages; i++) {
        if (statusCb) statusCb('OCR Seite ' + i + '/' + maxPages);
        var page = await pdf.getPage(i);
        var vp = page.getViewport({ scale: 2.0 });
        var cv = document.createElement('canvas'); cv.width = vp.width; cv.height = vp.height;
        await page.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise;
        var res = await worker.recognize(cv);
        if (res && res.data && res.data.text) all.push(res.data.text);
      }
    } finally { try { await worker.terminate(); } catch (e) {} }
    return all.join('\n\n');
  }
  /* v3090 · Foto einer Unterlage: auf ~2200 px Breite bringen (gemessen: so liest die Texterkennung 99 % der
     Zahlen) und wie eine gescannte Seite über /ai/seiten-lesen lesen - nur Text geht an die KI. */
  function _istFoto(f) { return /^image\/(jpeg|png|webp)$/i.test(f.type || '') || /\.(jpe?g|png|webp)$/i.test(f.name || ''); }
  async function _fotoLesen(file, statusCb) {
    if (statusCb) statusCb('Foto wird gelesen …');
    var url = await new Promise(function (ok, nein) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = function () { nein(r.error); }; r.readAsDataURL(file); });
    var img = await new Promise(function (ok, nein) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { nein(new Error('Bild nicht lesbar')); }; i.src = url; });
    var s = Math.min(1, 2200 / Math.max(1, img.naturalWidth)), cv = document.createElement('canvas');
    if (img.naturalWidth < 1600) s = Math.min(2, 1600 / Math.max(1, img.naturalWidth));
    cv.width = Math.round(img.naturalWidth * s); cv.height = Math.round(img.naturalHeight * s);
    var cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(img, 0, 0, cv.width, cv.height);
    var r2 = await window.Auth.apiCall('/ai/seiten-lesen', { method: 'POST', body: { bilder: [cv.toDataURL('image/jpeg', 0.85)] } });
    if (!r2 || !r2.success) throw new Error((r2 && r2.error) || 'Foto konnte nicht gelesen werden.');
    file._dpScan = { seiten: 1, gelesen: 1, gekuerzt: false, foto: true };
    return String(r2.text || '');
  }
  async function extractTextFull(file, statusCb) {
    if (_istFoto(file)) {
      var ft = ''; try { ft = await _fotoLesen(file, statusCb); } catch (e) { ft = ''; }
      if (ft && window.DpUnterlagen && window.DpUnterlagen.istPersoenlich(ft)) { file._dpPersoenlich = true; return ''; }
      return ft;
    }
    var text = await extractPdfTextRaw(file);
    /* v3016 · Scans über die KI (unterlagen.js): gemessen 14 von 15 PDFs eines Objekts
       ohne Textschicht, bis 36 Seiten - Tesseract las hier höchstens 6. Tesseract bleibt
       der Rückfall, wenn der Weg nicht geht. */
    if ((!text || text.replace(/\s/g, '').length < 50) && window.DpUnterlagen) {
      try {
        var sc = await window.DpUnterlagen.seitenLesen(file, statusCb);
        if (sc.persoenlich) { file._dpPersoenlich = true; return ''; }
        file._dpScan = { seiten: sc.seiten, gelesen: sc.gelesen, gekuerzt: !!sc.gekuerzt };
        text = sc.text;
      } catch (e) { text = ''; }
    }
    if (text && window.DpUnterlagen && window.DpUnterlagen.istPersoenlich(text)) { file._dpPersoenlich = true; return ''; }
    if (!text || text.replace(/\s/g, '').length < 50) { try { text = await extractOCR(file, statusCb); } catch (e) { text = text || ''; } }
    /* v2218h · VOLLER Text zurück. GEMESSEN am RND-Gutachten Westerfeldstr.: 72.169
       Zeichen, „Punktrastermethode" stand erst hinter Zeichen 12.000 - die Erkennung
       der Dokumentart sah es nie. Gekürzt wird jetzt erst beim Senden (callExtract). */
    return (text || '');
  }
  function detectMarket(file, text) {
    var fn = (file && file.name || '').toLowerCase();
    if (/markt|verkehrswert|pricehubble|sprengnetter|gutachten|\bavm\b|bewertung|wertermittlung/.test(fn)) return true;
    if (/expose|exposé|immoscout|scout24|kleinanzeige/.test(fn)) return false;
    var t = (text || '').toLowerCase();
    var strong = ['pricehubble', 'price hubble', 'sprengnetter', 'marktwerteinschätzung', 'marktwert-einschätzung',
      'marktwertermittlung', 'wertermittlung', 'marktpreisindikation', 'bewertungsbericht', 'marktbericht',
      'immobilienbewertung', 'mcmakler', 'realbest'];
    if (strong.some(function (kw) { return t.indexOf(kw) >= 0; })) return true;
    // Schwächere Signale (inkl. Abkürzungen) — ab 2 Treffern = Marktbericht
    var weak = ['marktwert', 'mikrolage', 'makrolage', 'mikro ', 'makro ', 'wertentwicklung', 'wertentw',
      'bodenrichtwert', 'konfidenz', 'lagebewertung', 'marktmiete', '€/m²', 'eur/m²', 'preis pro m²',
      'spanne', 'prognose', 'wertsteigerung', 'bevölkerungsentwicklung', 'nachfrageindikator'];
    var hits = weak.reduce(function (n, kw) { return n + (t.indexOf(kw) >= 0 ? 1 : 0); }, 0);
    return hits >= 2;
  }
  async function callExtract(text, isMarket) {
    text = String(text || '').slice(0, 12000);   /* v2218h · wie bisher: 12.000 Zeichen an die KI */
    var res = await fetch('/api/v1/ai/' + (isMarket ? 'extract-market-data' : 'extract-expose'), { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token() }, body: JSON.stringify({ text: text }) });
    var j = await res.json().catch(function () { return {}; });
    /* v3349d · gemessen 13.11.2026: eine 429 („Zu viele Dokument-Auswertungen“) kam hier als leeres Ergebnis
       zurück, jede Datei stand als „Exposé · nichts gelesen“ da, ohne den Grund */
    if (!res.ok) { var _err = new Error((j && j.error) || ('Status ' + res.status)); _err.status = res.status; throw _err; }
    /* v3660a · Modernisierungen je Gewerk mit Beleg: NUR berechnen, nicht schreiben - sie stehen als eigene Zeilen
       mit Haken in der Uebernahme (Marcel 17.11.2026: „Wenn es aus dem Exposé kommt, kann ich ja den Haken rausnehmen") */
    if (!isMarket) { try { if (window.DpModUI && typeof window.DpModUI.ausExposeBerechnen === 'function' && j && j.extracted) { var _mz = window.DpModUI.ausExposeBerechnen(text, j.extracted); if (_mz) j.extracted._modernisierung = _mz; } } catch (e) {} }
    return (j && j.extracted) ? j.extracted : (j || {});
  }
  var LIMIT_TEXT = 'Stundenlimit der KI-Auswertung erreicht, in einer Stunde erneut einlesen';
  function _istLimit(e) { return !!e && (e.status === 429 || /zu viele|429|stunde warten/i.test(String(e.message || e.error || e))); }

  /* ── svwert-Label: §194 ↔ Marktpreisindikation (AVM) ── */
  function _firstTextNode(el) {
    if (!el) return null;
    for (var i = 0; i < el.childNodes.length; i++) { var n = el.childNodes[i]; if (n.nodeType === 3 && n.nodeValue && n.nodeValue.trim()) return n; }
    return null;
  }
  function markSvwertAvm() {  /* v396: Label-Wort + Hinweis */
    var sv = $('svwert'); if (!sv) return;
    var fld = sv.closest ? sv.closest('.f') : null;
    var hint = fld ? fld.querySelector('.cf-hint') : null;
    var lbl = fld ? fld.querySelector('label') : null;
    var tn = _firstTextNode(lbl);
    if (hint) {
      if (!hint._orig) hint._orig = hint.textContent;
      hint.textContent = '(Marktpreisindikation · AVM — kein Verkehrswert n. § 194 BauGB)';
      /* v2254: keine Anbieternamen nach aussen (CLAUDE.md Anbieter-Neutralitaet) */
      hint.title = 'Der übernommene Wert stammt aus einer Markteinschätzung unabhängiger Bewertungspartner, nicht aus einem Verkehrswertgutachten nach § 194 BauGB. Bei manueller Eingabe wird die Bezeichnung automatisch zurückgesetzt.';
      hint.style.color = 'var(--gold-3,#9a7f33)';
    }
    if (tn) { if (lbl._origTxt == null) lbl._origTxt = tn.nodeValue; tn.nodeValue = 'Marktpreis '; }
    if (lbl) lbl.style.color = 'var(--gold-3,#9a7f33)';
    if (!sv._avmResetBound) {
      sv._avmResetBound = true;
      sv.addEventListener('input', function _r() {
        try {
          if (hint && hint._orig) { hint.textContent = hint._orig; hint.removeAttribute('title'); hint.style.color = ''; }
          var t2 = _firstTextNode(lbl);
          if (t2 && lbl._origTxt != null) t2.nodeValue = lbl._origTxt;
          if (lbl) lbl.style.color = '';
        } catch (e) {}
        sv.removeEventListener('input', _r); sv._avmResetBound = false;
      });
    }
  }

  /* ── Helfer fürs Mapping ── */
  function setSelectSmart(id, val, emptyOnly) {
    var el = $(id); if (!el || val == null || val === '') return false;
    if (emptyOnly && el.value) return false;
    var raw = String(val).trim().toLowerCase();
    for (var i = 0; i < el.options.length; i++) {
      var o = el.options[i], ov = (o.value || '').toLowerCase(), ot = (o.text || '').toLowerCase();
      /* v2159 · Erst EXAKT, dann ungefaehr - und die leere Option nimmt nie ein
         Teilwort an. Bis hier griff der erste Teilwort-Treffer in Optionsreihen-
         folge: diktiertes "A" und "B" landeten auf "- keine Angabe -" ("Angabe"
         enthaelt beide Buchstaben), "schwach" auf "Sehr schwach". */
      if (ov === raw || ot === raw) { el.selectedIndex = i; try { el.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {} return true; }
    }
    for (var j = 0; j < el.options.length; j++) {
      var o2 = el.options[j], ov2 = (o2.value || '').toLowerCase(), ot2 = (o2.text || '').toLowerCase();
      if (!ov2) continue;
      if ((raw && ot2 && ot2.indexOf(raw) >= 0) || (raw && ot2 && raw.indexOf(ot2) >= 0)) { el.selectedIndex = j; try { el.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {} return true; }
    }
    return false;
  }
  var QUAL_SCALE = { 5: ['luxus', 'luxuri'], 4: ['gehoben', 'hochwertig'], 3: ['normal'], 2: ['standard'], 1: ['einfach', 'schlicht'] };
  var ZUST_SCALE = { 5: ['neu', 'kürzlich modernis', 'kuerzlich modernis', 'erstbezug', 'kernsaniert'], 4: ['gehobenes niveau', 'gehoben'], 3: ['gut in stand', 'gepflegt', 'gut'], 2: ['renovierungsbed'], 1: ['stark sanier', 'sanierungsbed'] };
  function starFromText(s, scale) { if (s == null) return 0; var t = String(s).trim().toLowerCase(); var ord = [5, 4, 3, 2, 1]; for (var i = 0; i < ord.length; i++) { var k = ord[i], a = scale[k]; if (a) { for (var j = 0; j < a.length; j++) { if (t.indexOf(a[j]) >= 0) return k; } } } return 0; }
  /* v2546b · Marcel 21.10.2026: „Wir haben ja keine Sterne." Die Vorschau
     zeigte „3 ★" - jetzt das Wort der Stufe, wie es der Zustand- bzw.
     Qualitaetsregler im Objekt fuehrt (star-rating.js LABELS/QUAL_LABELS). */
  var _STUFE_Q = { 1: 'Einfach', 2: 'Standard', 3: 'Normal', 4: 'Gehoben', 5: 'Luxus' };
  var _STUFE_Z = { 1: 'Stark sanierungsbedürftig', 2: 'Renovierungsbedürftig', 3: 'Gepflegt', 4: 'Modernisiert', 5: 'Neuwertig' };
  function _stufeWort(id, n) { var m = String(id).indexOf('qual_') === 0 ? _STUFE_Q : _STUFE_Z; return (m[n] || String(n)) + ' (Stufe ' + n + ' von 5)'; }
  function pretty(v) { return String(v == null ? '' : v).replace(/_/g, ' ').replace(/^./, function (c) { return c.toUpperCase(); }); }
  /* v3049 · Klartext der Option („Renovierungsbedürftig“ statt „Renovierungsbeduerftig“) */
  function _optWort(id, v) { var el = document.getElementById(id), o = el && el.querySelector('option[value="' + v + '"]'); return o ? o.textContent.trim() : pretty(v); }
  function lageAvg(d) { var sum = 0, c = 0; ['lage_einkaufen', 'lage_bildung', 'lage_gastronomie', 'lage_gesundheit', 'lage_freizeit'].forEach(function (k) { var n = numDe(d[k]); if (n != null) { sum += (n > 5 ? n / 2 : n); c++; } }); return c >= 3 ? (sum / c) : null; }
  function lageCat(avg) { return avg >= 4.5 ? 'sehr_gut' : avg >= 3.5 ? 'gut' : avg >= 2.5 ? 'durchschnittlich' : avg >= 1.5 ? 'schwach' : 'sehr_schwach'; }

  /* ── Merge (Zeilen mit kind: input|select|star) ── */
  var _merged = {};   // id -> { label, value(display), raw, source, kind, emptyOnly, range? }
  var _addrChoice = null;
  var _addrOkSig = null;   /* v3279 · bestätigte Dokument-Adresse (Signatur), siehe renderMergedTable */
  /* v2376 · Zahlen in der Uebernahme-Tabelle lesbar: „Kaltmiete 4321" stand ohne
     Einheit und ohne Tausenderpunkt (Marcel 19.10.2026: „das wird bei allen
     Uebergaben so sein"). EINE Stelle fuer alle Wege (Expose, Sprache, ImmoMetrica,
     gefuehrte Eingabe): die Einheit kommt aus dem Formularfeld selbst (.iw > .pfx/.sfx
     oder „(m²)"/„(%)" im Label). Nur reine Zahlen; Jahreszahlen und Zahlen ohne
     Einheit bleiben unberuehrt (kein Intl auf Baujahr). raw bleibt unveraendert. */
  function _anzeigeMitEinheit(id, display) {
    try {
      var t = String(display).trim();
      if (!/^-?\d+([.,]\d+)?$/.test(t)) return display;
      var el = document.getElementById(id); if (!el) return display;
      var iw = el.closest ? el.closest('.iw') : null, einheit = '';
      if (iw) {
        var u = iw.querySelector('.pfx,.sfx,.unit');
        if (u) einheit = String(u.textContent || '').trim();
      }
      if (!einheit) {
        var f = el.closest ? el.closest('.f,.fg,.form-group') : null, l = f ? f.querySelector('label') : null;
        var m = l ? /\((€[^)]*|%[^)]*|m²)\)/.exec(l.textContent || '') : null;
        if (m) einheit = m[1];
      }
      if (!einheit || !/€|%|m²/.test(einheit)) return display;
      var n = Number(t.indexOf(',') >= 0 ? t.replace(/\./g, '').replace(',', '.') : t);
      if (!isFinite(n)) return display;
      var nk = /€/.test(einheit) && Math.round(n) !== n ? 2 : 0;
      var z = n.toLocaleString('de-DE', { minimumFractionDigits: nk, maximumFractionDigits: /%/.test(einheit) ? 3 : 2 });
      return z + ' ' + einheit;
    } catch (e) { return display; }
  }
  function addRow(id, label, display, raw, source, kind, emptyOnly) {
    if (display == null || display === '' || raw == null || raw === '' || raw === 0 && kind === 'star') return;
    if ((kind || 'input') === 'input') display = _anzeigeMitEinheit(id, display);
    if (_merged[id] && _merged[id].source === 'Marktbericht' && source !== 'Marktbericht') return;
    _merged[id] = { label: label, value: display, raw: raw, source: source, kind: kind || 'input', emptyOnly: !!emptyOnly };
  }
  var DS2_ENUMS = {
    makrolage: ['sehr_schwach','schwach','durchschnittlich','gut','sehr_gut'],
    mikrolage: ['sehr_schwach','schwach','durchschnittlich','gut','sehr_gut'],
    ds2_bevoelkerung: ['stark_wachsend','wachsend','stabil','leicht_fallend','stark_fallend'],
    ds2_nachfrage: ['sehr_stark','stark','mittel','schwach','sehr_schwach'],
    ds2_wertsteigerung: ['sehr_hoch','hoch','mittel','niedrig','keines'],
    ds2_entwicklung: ['mehrere','eine_starke','begrenzt','kaum','keine'],
    ds2_zustand: ['neubau','gut','normal','renovierungsbeduerftig','stark_sanierungsbeduerftig']   /* v3049 */
  };
  function validEnum(id, v) { if (v == null) return null; var t = String(v).trim().toLowerCase().replace(/\s+/g,'_'); var a = DS2_ENUMS[id]; return (a && a.indexOf(t) >= 0) ? t : null; }
  /* v5430q1 · Marcel 30.11.2026: „die straße wird nicht ausgelesen“. Gemessen am Testexposé 1: fehlte
     die Straße im Text an die KI, schrieb sie den Stadtteil aus der Überschrift als „adresse“, und hier
     wurde er ungeprüft zur Straße („Bad Oeynhausen-Südstadt“ in qc_str). Eine Straße hat eine Hausnummer
     oder ein Straßenwort, sonst bleibt das Feld leer und der Nutzer trägt sie ein. Dieselbe Prüfung für
     Exposé und Marktbericht. */
  /* nur eindeutige Straßenwörter: „-feld“, „-berg“, „-hof“ enden auch Ortsnamen (Bielefeld-Sennestadt) */
  var _STRASSE_RE = /(stra(ss|ß)e|str\.|str$|weg|allee|gasse|platz|ring|damm|ufer|chaussee|pfad|steig|stieg|promenade)(\b|$)/i;
  function _adresseZeilen(adresse, S) {
    var s0 = String(adresse || '').split(',')[0].trim();
    if (!s0 || /^\d{5}\b/.test(s0)) return;                 // nur PLZ und Ort, keine Straße
    var m = s0.match(/^(.+?)\s+(\d+\w*)$/);
    if (m) { addRow('str', 'Straße', m[1], m[1], S, 'input'); addRow('hnr', 'Hausnummer', m[2], m[2], S, 'input'); return; }
    if (_STRASSE_RE.test(s0)) addRow('str', 'Straße', s0, s0, S, 'input');
  }
  function mergeMarket(d) {
    var S = 'Marktbericht';
    // Adresse → str/hnr + plz/ort
    if (d.adresse) _adresseZeilen(d.adresse, S);
    addRow('plz', 'PLZ', d.plz, d.plz, S, 'input'); addRow('ort', 'Ort', d.ort, d.ort, S, 'input');
    addRow('wfl', 'Wohnfläche', d.wohnflaeche, d.wohnflaeche, S, 'input'); addRow('baujahr', 'Baujahr', d.baujahr, d.baujahr, S, 'input');
    addRow('zimmer', 'Zimmer', d.zimmer, d.zimmer, S, 'input');
    if (d.objektart) addRow('objart', 'Objektart', d.objektart, d.objektart, S, 'select', false);
    if (d.verkehrswert) { addRow('svwert', 'Marktpreisindikation (AVM)', fmt0(d.verkehrswert) + ' €', d.verkehrswert, S, 'input'); attachRange('svwert', numDe(d.verkehrswert_min), numDe(d.verkehrswert), numDe(d.verkehrswert_max), 'eur'); }
    if (d.energie_label) addRow('ds2_energie', 'Energieklasse', String(d.energie_label).toUpperCase(), String(d.energie_label).toUpperCase(), S, 'select', false);
    // Marktmiete €/m²
    var mmq = numDe(d.marktmiete_qm), mmm = numDe(d.marktmiete_monat), wfl = numDe(d.wohnflaeche);
    var mm = (mmq != null) ? mmq : ((mmm != null && wfl) ? mmm / wfl : null);
    if (mm != null) { addRow('ds2_marktmiete', 'Marktmiete (€/m²)', mm.toFixed(2).replace('.', ',') + ' €/m²', mm.toFixed(2).replace('.', ','), S, 'input'); attachRange('ds2_marktmiete', numDe(d.marktmiete_qm_min), mm, numDe(d.marktmiete_qm_max), 'qm'); }
    // Makro-/Mikrolage: DIREKT aus Bericht (bevorzugt), sonst aus Lage-Sub-Scores ableiten
    var maD = validEnum('makrolage', d.makrolage), miD = validEnum('mikrolage', d.mikrolage);
    var la = lageAvg(d), laCat = (la != null) ? lageCat(la) : null;
    var maV = maD || laCat, miV = miD || laCat;
    if (maV) addRow('makrolage', 'Makrolage' + (maD ? '' : ' (aus Lage-Scores)'), pretty(maV), maV, S, 'select', true);
    if (miV) addRow('mikrolage', 'Mikrolage' + (miD ? '' : ' (aus Lage-Scores)'), pretty(miV), miV, S, 'select', true);
    /* v3016 · Marcel 28.10.2026: „Wenn wir einen Marktbericht haben mit Sterne-Bewertung soll das
       umgelegt werden auf unsere Felder und daneben … wie es umgelegt wird." */
    var _lh = _lageHerleitung(d, la, laCat);
    if (_merged.makrolage && !maD && _lh) _merged.makrolage.herleitung = _lh;
    if (_merged.mikrolage && !miD && _lh) _merged.mikrolage.herleitung = _lh;
    if (_merged.makrolage && maD) _merged.makrolage.herleitung = 'steht so im Bericht: „' + d.makrolage + '“';
    if (_merged.mikrolage && miD) _merged.mikrolage.herleitung = 'steht so im Bericht: „' + d.mikrolage + '“';
    // Wertsteigerung: direkt, sonst aus Prognose
    var wD = validEnum('ds2_wertsteigerung', d.wertsteigerung), pg = numDe(d.prognose_naechstes_jahr_pct);
    var wV = wD || ((pg != null) ? (pg >= 3 ? 'sehr_hoch' : pg >= 2 ? 'hoch' : pg >= 1 ? 'mittel' : pg > 0 ? 'niedrig' : 'keines') : null);
    if (wV) addRow('ds2_wertsteigerung', 'Wertsteigerung' + (wD ? '' : ' (aus Prognose)'), pretty(wV), wV, S, 'select', true);
    if (_merged.ds2_wertsteigerung && !wD && pg != null) _merged.ds2_wertsteigerung.herleitung = 'Prognose nächstes Jahr ' + String(pg).replace('.', ',') + ' % → ab 3 % sehr hoch · ab 2 % hoch · ab 1 % mittel · über 0 % niedrig';
    // Bevölkerungsentwicklung: direkt, sonst aus Wanderungssaldo
    var bD = validEnum('ds2_bevoelkerung', d.bevoelkerung_entwicklung), ws = numDe(d.wanderungssaldo);
    var bV = bD || ((ws != null) ? (ws >= 8 ? 'stark_wachsend' : ws >= 2 ? 'wachsend' : ws > -2 ? 'stabil' : ws > -8 ? 'leicht_fallend' : 'stark_fallend') : null);
    if (bV) addRow('ds2_bevoelkerung', 'Bevölkerungsentwicklung' + (bD ? '' : ' (aus Wanderungssaldo)'), pretty(bV), bV, S, 'select', true);
    if (_merged.ds2_bevoelkerung && !bD && ws != null) _merged.ds2_bevoelkerung.herleitung = 'Wanderungssaldo ' + String(ws).replace('.', ',') + ' → ab 8 stark wachsend · ab 2 wachsend · über −2 stabil · über −8 leicht fallend';
    // Nachfrage: direkt, sonst aus Tage am Markt
    var nD = validEnum('ds2_nachfrage', d.nachfrage), tg = numDe(d.markt_tage_auf_dem_markt);
    var nV = nD || ((tg != null) ? (tg <= 30 ? 'sehr_stark' : tg <= 60 ? 'stark' : tg <= 120 ? 'mittel' : tg <= 200 ? 'schwach' : 'sehr_schwach') : null);
    if (nV) addRow('ds2_nachfrage', 'Nachfrage' + (nD ? '' : ' (aus Tage am Markt)'), pretty(nV), nV, S, 'select', true);
    if (_merged.ds2_nachfrage && !nD && tg != null) _merged.ds2_nachfrage.herleitung = Math.round(tg) + ' Tage am Markt → bis 30 sehr stark · bis 60 stark · bis 120 mittel · bis 200 schwach';
    // Entwicklungsmöglichkeiten: nur direkt aus Bericht (keine Ableitungsquelle)
    var eD = validEnum('ds2_entwicklung', d.entwicklung);
    if (eD) addRow('ds2_entwicklung', 'Entwicklungsmöglichkeiten', pretty(eD), eD, S, 'select', true);
    /* v3049 · Marcel 30.10.2026: „alle 24 KPI" - Bausubstanz und Mietausfallrisiko bediente
       kein Import. Beide nur, wenn der Bericht sie nennt (der Prompt schaetzt sie nicht), und nur
       in leere Felder. Die Leerstand-Stufen sind die von lage_stufen.js (Marktbericht, Zensus). */
    var zD = validEnum('ds2_zustand', d.gebaeudezustand);
    if (zD) addRow('ds2_zustand', 'Bausubstanz', _optWort('ds2_zustand', zD), zD, S, 'select', true);
    if (_merged.ds2_zustand && zD) _merged.ds2_zustand.herleitung = 'steht so im Bericht: „' + d.gebaeudezustand + '“';
    var lq = numDe(d.leerstandsquote_pct);
    if (lq != null && lq >= 0 && lq < 100) {
      var maV = lq < 1.5 ? 'sehr_niedrig' : lq < 3 ? 'niedrig' : lq < 6 ? 'mittel' : lq < 9 ? 'erhoeht' : 'hoch';
      addRow('ds2_mietausfall', 'Mietausfallrisiko (aus Leerstand)', _optWort('ds2_mietausfall', maV), maV, S, 'select', true);
      if (_merged.ds2_mietausfall) _merged.ds2_mietausfall.herleitung = 'Leerstand ' + String(lq).replace('.', ',') + ' % → unter 1,5 % sehr niedrig · unter 3 % niedrig · unter 6 % mittel · unter 9 % erhöht · darüber hoch';
    }
    // Stammdaten
    addRow('bad_anz', 'Badezimmer', d.badezimmer, d.badezimmer, S, 'input'); addRow('etage', 'Etage', d.etage, d.etage, S, 'input');
    addRow('etagen_ges', 'Anzahl Etagen', d.etagen, d.etagen, S, 'input'); addRow('modernis', 'Modernisierungsjahr', d.modernisierungsjahr || d.sanierungsjahr, d.modernisierungsjahr || d.sanierungsjahr, S, 'input');
    addRow('garagen', 'Garagenplätze', d.garagen, d.garagen, S, 'input'); addRow('stellpl_aussen', 'Außenstellplätze', d.stellplatz_aussen, d.stellplatz_aussen, S, 'input');
    addRow('balkon_flae', 'Balkon/Terrasse (m²)', d.balkon_flaeche, d.balkon_flaeche, S, 'input');
    // Qualität → Sterne
    [['qual_kueche', 'Küche · Qualität', d.kueche_qualitaet], ['qual_bad', 'Bad · Qualität', d.bad_qualitaet], ['qual_boden', 'Boden · Qualität', d.boden_qualitaet], ['qual_fenster', 'Fenster · Qualität', d.fenster_qualitaet]].forEach(function (q) { var n = starFromText(q[2], QUAL_SCALE); if (n > 0) addRow(q[0], q[1], _stufeWort(q[0], n), n, S, 'star'); });
    /* v2549 · Marcel 21.10.2026: die Qualitätsangaben gehen auch auf die
       Gewerke-Standardstufen (Anlage 4 ImmoWertV) - dieselbe Skala 1-5.
       Nur in LEERE Felder (emptyOnly), eine eigene Stufe bleibt stehen. Die
       Küche hat kein Gewerk, der Zustand ist keine Standardstufe. */
    [['ausst_sanitaer', 'Bad / Sanitär · Standardstufe', d.bad_qualitaet], ['ausst_fussboeden', 'Fußböden · Standardstufe', d.boden_qualitaet], ['ausst_fenster', 'Fenster / Außentüren · Standardstufe', d.fenster_qualitaet]].forEach(function (q) { var n = starFromText(q[2], QUAL_SCALE); if (n > 0) addRow(q[0], q[1], 'Stufe ' + n + ' von 5 (aus der Qualitätsangabe)', String(n), S, 'select', true); });
    // Zustand → Sterne
    [['rate_kueche', 'Küche · Zustand', d.kueche_zustand], ['rate_bad', 'Bad · Zustand', d.bad_zustand], ['rate_boden', 'Boden · Zustand', d.boden_zustand], ['rate_fenster', 'Fenster · Zustand', d.fenster_zustand]].forEach(function (q) { var n = starFromText(q[2], ZUST_SCALE); if (n > 0) addRow(q[0], q[1], _stufeWort(q[0], n), n, S, 'star'); });
  }
  /* v3016 · die Rechnung der Lage-Scores als Satz: welche Noten, welcher Schnitt, welche Stufe */
  function _lageHerleitung(d, avg, cat) {
    if (avg == null) return '';
    var N = [['lage_einkaufen', 'Einkaufen'], ['lage_bildung', 'Bildung'], ['lage_gastronomie', 'Gastronomie'], ['lage_gesundheit', 'Gesundheit'], ['lage_freizeit', 'Freizeit']];
    var f1 = function (n) { return (Math.round(n * 10) / 10).toFixed(1).replace('.', ','); };
    var teile = N.map(function (p) { var n = numDe(d[p[0]]); return n == null ? null : p[1] + ' ' + f1(n > 5 ? n / 2 : n); }).filter(Boolean);
    var ger = numDe(d.lage_geraeusch);
    return 'Ø ' + f1(avg) + ' von 5 aus ' + teile.join(' · ') + (ger != null ? ' (Geräusch ' + f1(ger > 5 ? ger / 2 : ger) + ' zählt nicht mit)' : '')
      + ' → ' + pretty(cat) + '. Stufen: ab 4,5 sehr gut · ab 3,5 gut · ab 2,5 durchschnittlich · ab 1,5 schwach.';
  }
  function mergeExpose(d) {
    var S = 'Exposé';
    if (d.adresse) _adresseZeilen(d.adresse, S);
    addRow('plz', 'PLZ', d.plz, d.plz, S, 'input'); addRow('ort', 'Ort', d.ort, d.ort, S, 'input');
    addRow('wfl', 'Wohnfläche', d.wohnflaeche, d.wohnflaeche, S, 'input'); addRow('baujahr', 'Baujahr', d.baujahr, d.baujahr, S, 'input');
    addRow('zimmer', 'Zimmer', d.zimmer, d.zimmer, S, 'input');
    if (d.objektart) addRow('objart', 'Objektart', d.objektart, d.objektart, S, 'select', false);
    addRow('kp', 'Kaufpreis', d.kaufpreis ? fmt0(d.kaufpreis) + ' €' : null, d.kaufpreis, S, 'input');
    /* v3029-import · Die Jahresmiete-Prüfung (Faktor < 3 → ÷ 12) macht das Backend
       (openaiService.extractExpose) - hier steht nur ihr Hinweis an der Zeile. */
    var _nkmE = numDe(d.nettokaltmiete);
    addRow('nkm', 'Nettokaltmiete / Monat', _nkmE ? _nkmE.toLocaleString('de-DE', { maximumFractionDigits: 2 }) + ' €' : null, _nkmE, S, 'input');
    if (d.nettokaltmiete_hinweis && _merged.nkm && _merged.nkm.source === S) _merged.nkm.herleitung = String(d.nettokaltmiete_hinweis);
    /* v3670 · Stellplatz-, Kuechen- und sonstige Miete des Exposés (openaiService.extractExpose) gehen in die
       Zusatzeinnahmen und ihre Aufteilung, die Wohnungsmiete bleibt in nkm. Bis v3669 las das Exposé sie nicht. */
    (function () {
      var t = { stp: numDe(d.stellplatz_miete_monat) || 0, kueche: numDe(d.kueche_miete_monat) || 0, sonst: numDe(d.zusatz_miete_monat) || 0 };
      var sum = t.stp + t.kueche + t.sonst; if (!(sum > 0)) return;
      var _e2 = function (n) { return n.toLocaleString('de-DE', { maximumFractionDigits: 2 }) + ' €'; };
      var teile = [t.stp > 0 ? 'Stellplatz ' + _e2(t.stp) : '', t.kueche > 0 ? 'Küche ' + _e2(t.kueche) : '', t.sonst > 0 ? 'Sonstiges ' + _e2(t.sonst) : ''].filter(Boolean);
      if (_qcMode) {
        if (t.stp > 0) addRow('ze_stp_monat', 'Miete Stellplatz / Monat', _e2(t.stp), String(t.stp), S, 'input');
        if (t.kueche > 0) addRow('ze_kueche_monat', 'Miete Küche / Monat', _e2(t.kueche), String(t.kueche), S, 'input');
        if (t.sonst > 0) addRow('ze_sonst_monat', 'Sonstige Einnahmen / Monat', _e2(t.sonst), String(t.sonst), S, 'input');
        return;
      }
      addRow('ze', 'Zusätzliche Einnahmen / Monat (' + teile.join(', ') + ')', _e2(sum), String(Math.round(sum * 100) / 100), S, 'input');
      if (_merged.ze && _merged.ze.source === S) { _merged.ze.kind = 'ze_teile'; _merged.ze.teile = t; _merged.ze.herleitung = 'aus dem Exposé, aufgeteilt in ' + teile.join(', '); }
    })();
    /* v3029-import · Das Exposé nennt das Hausgeld je MONAT und als GESAMTSUMME. hg_ul ist
       „Hausgeld (umlagefähig) / Jahr" - bis v3028 stand das Monatsgeld dort (320 €/Monat →
       320 €/Jahr) und der nicht umlagefähige Teil fehlte ganz. Jetzt ×12 und aufgeteilt nach
       derselben Vorgabe wie der Quick-Check (22 % nicht umlagefähig), als Vorgabe benannt. */
    var _hg = window.dpHausgeldAusExpose ? window.dpHausgeldAusExpose(d.hausgeld) : null;
    if (_hg) {
      addRow('hg_ul', 'Hausgeld umlagefähig / Jahr', String(_hg.ul), String(_hg.ul), S, 'input');
      addRow('hg_nul', 'Hausgeld nicht umlagefähig / Jahr', String(_hg.nul), String(_hg.nul), S, 'input');
      ['hg_ul', 'hg_nul'].forEach(function (k) { if (_merged[k] && _merged[k].source === S) { _merged[k].herleitung = _hg.text; _merged[k].hgVorgabe = true; _merged[k].hgMonat = numDe(d.hausgeld); } });
    }
    addRow('ek', 'Eigenkapital', d.eigenkapital, d.eigenkapital, S, 'input');
    /* v3029-import · inst, verwaltung, nk_pct gab es als Felder nie - die Zeilen standen
       vorgehakt da und wurden still verworfen (aber als „übernommen" gezählt). Instandhaltung
       und Verwaltung stecken im Hausgeld; die Kaufnebenkosten setzt die App je Posten. Neu:
       Grundstücksfläche, Wohneinheiten, Käuferprovision, Marktmiete. */
    addRow('gsfl', 'Grundstücksfläche', d.grundstuecksflaeche, d.grundstuecksflaeche, S, 'input');
    addRow('einheiten', 'Wohneinheiten im Gebäude', d.wohneinheiten, d.wohneinheiten, S, 'input');
    if (d.kaeuferprovision_pct != null && d.kaeuferprovision_pct !== '') {
      var _mp = numDe(d.kaeuferprovision_pct);
      if (_mp != null && _mp >= 0 && _mp < 10) {
        addRow('makler_p', 'Maklerprovision Käufer (%)', _mp === 0 ? '0 % (provisionsfrei)' : String(_mp).replace('.', ',') + ' %', _mp, S, 'input');
        if (_merged.makler_p && _merged.makler_p.source === S) _merged.makler_p.herleitung = _mp === 0 ? 'Das Exposé nennt das Objekt provisionsfrei - ersetzt die Vorgabe aus deinen Einstellungen' : 'Käuferprovision laut Exposé';
      }
    }
    var _mmq = numDe(d.marktmiete_qm), _mmm = numDe(d.marktmiete_monat), _wflE = numDe(d.wohnflaeche);
    var _mm = (_mmq != null) ? _mmq : ((_mmm != null && _wflE) ? _mmm / _wflE : null);
    if (_mm != null && _mm > 0) addRow('ds2_marktmiete', 'Marktmiete (€/m²)', _mm.toFixed(2).replace('.', ',') + ' €/m²', _mm.toFixed(2).replace('.', ','), S, 'input');
    if (d.energieklasse) addRow('ds2_energie', 'Energieklasse', String(d.energieklasse).toUpperCase(), String(d.energieklasse).toUpperCase(), S, 'select', false);
    /* v3660a · Modernisierung (Anlage 2) und Zustand aus dem Exposé: zwei Zeilen mit Haken, standardmaessig an.
       Abgewaehlt = nichts uebernommen, die Restnutzungsdauer rechnet dann mit „mittel angenommen" (mit Hinweis). */
    try {
      var _mz2 = d._modernisierung, _DM = window.DpModernisierung;
      if (!_qcMode && _mz2 && _mz2.punkte != null && _DM) {
        addRow('mod_ableitung', 'Modernisierung (Anlage 2)', _mz2.grad + ' · ' + _mz2.punkte + ' Punkte', _mz2, S, 'modernisierung');
        if (_merged.mod_ableitung && _merged.mod_ableitung.source === S) _merged.mod_ableitung.herleitung = 'aus dem Exposé abgeleitet, ' + _mz2.belegt + ' von 8 Gewerken belegt'
          + (_mz2.belegt < 8 ? ', übrige mittel angenommen' : '') + ' · im Reiter Objekt je Gewerk einstellbar';
        var _zw = _DM.zustandAusPunkten(_mz2.punkte);
        if (!_merged.ds2_zustand) {
          addRow('ds2_zustand', 'Zustand', _optWort('ds2_zustand', _zw) || _zw, _zw, S, 'zustand_abgeleitet', true);
          if (_merged.ds2_zustand && _merged.ds2_zustand.source === S) _merged.ds2_zustand.herleitung = 'aus dem Exposé abgeleitet (' + _mz2.grad + ')';
        }
      }
    } catch (e) {}
    if (d.sanierungsjahr) addRow('modernis', 'Modernisierungsjahr', d.sanierungsjahr, d.sanierungsjahr, S, 'input');
    if (d.stellplatz) { var _sp = String(d.stellplatz).toLowerCase(); if (_sp.indexOf('kein') < 0) { if (/tiefgarage|garage|duplex/.test(_sp)) addRow('garagen', 'Garagenpl\u00e4tze', '1', '1', S, 'input'); else if (/stellplatz|stellpl\u00e4tz|au\u00dfen|aussen|parkplatz|carport|freiplatz/.test(_sp)) { /* v3349 \u00b7 \u201e8 Au\u00dfenstellpl\u00e4tze\u201c ergab bis hier 1 */ var _spN = parseInt((_sp.match(/(\d{1,3})/) || [])[1], 10); _spN = (_spN > 0 && _spN < 500) ? String(_spN) : '1'; addRow('stellpl_aussen', 'Au\u00dfenstellpl\u00e4tze', _spN, _spN, S, 'input'); } } }
  }

  var _files = [];   // { name, text, type, userType, cache, status, row, file }
  var _importPhotos = [];   // v402: aus Exposé-PDFs extrahierte Bilder (dataURLs, max 6)
  /* v656: ImmoMetrica-Felder ins Formular schreiben (nutzt setSelectSmart) */
  function applyImmometrica(p) {
    if (!p) return;
    var SELECTS = { objart: 1, vermstand: 1, ds2_energie: 1 };
    Object.keys(p).forEach(function (id) {
      if (id.charAt(0) === '_') {
        if (id.indexOf('_immometrica_') === 0) { var _mel = $(id); if (_mel) { _mel.value = (p[id] == null ? '' : p[id]); try { _mel.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {} } }
        return;
      }
      var v = p[id];
      if (v == null || v === '') return;
      var YEAR_FIELDS = { baujahr: 1 };
      if (YEAR_FIELDS[id]) { v = String(v).replace(/\D/g, ''); }
      if (id === 'notizen') {
        var nt = $('notizen'); if (nt) { nt.value = (nt.value ? nt.value + '\n\n' : '') + v; try { nt.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {} }
        return;
      }
      if (SELECTS[id]) { try { setSelectSmart(id, v, false); } catch (e) {} return; }
      var el = $(id); if (!el) return;
      el.value = v;
      try { el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {}
    });
    try { if (typeof calc === 'function') calc(); } catch (e) {}
    try { if (typeof dpUpdateAll === 'function') dpUpdateAll(); } catch (e) {}
    try { toast('ImmoMetrica-Daten \u00fcbernommen'); } catch (e) {}
  }

  /* v2236 · Marcel 14.10.2026: „die Wohnung liegt über 80 % über Markt".
     Gemessen: bei „Unterschiedliche Adressen" galt die Wahl nur für Straße,
     PLZ und Ort - Fläche (96 statt 73 m²), Baujahr (1994 statt 1983) und
     Zimmer kamen weiter aus dem Marktbericht der ANDEREN Wohnung und waren
     vorgehakt; die Marktbewertung rechnete die falsche Wohnung. Jetzt zählen
     nur Dokumente der gewählten Adresse (und solche ohne Adresse). */
  function _giltFuerWahl(f) {
    if (!_addrChoice || addressOptions().length < 2) return true;
    var a = _fileAddr(f); if (!a) return true;
    return (_norm(a.str) + '|' + _norm(a.plz) + '|' + _norm(a.ort)) === _addrChoice;
  }
  /* v4930 · Marcel 25.11.2026: Unterlage mit fremder Objektanschrift wird abgelehnt und geblockt (kein „trotzdem“),
     im Bestand werden aus Exposé, Marktbericht oder Gutachten keine Objektdaten übernommen. Gilt für jede Datei. */
  var _sperrHinweise = [];
  function _dateiSperren() {
    _sperrHinweise = [];
    var AP = window.DpAdressPruefung; if (!AP) return;
    var obj = _qcMode ? null : AP.objekt(), bestand = !_qcMode && AP.istBestand();
    _files.forEach(function (f) {
      f.fremd = null; f.bestandSperre = false;
      var d = f.cache && f.cache[f.type]; if (!d) return;
      var dokAdr = null, typ = f.type;
      if (typ === 'expose' || typ === 'market') { var fa = _fileAddr(f); dokAdr = fa ? { str: fa.str, hnr: fa.hnr, plz: fa.plz, ort: fa.ort } : null; }
      else if (typ === 'dokument' && d.success) { dokAdr = AP.ausAuslese(d.extracted); }   /* ein Gutachten bleibt im Bestand erlaubt: es liefert den maßgebenden Wert */
      if (obj && dokAdr) { var r = AP.pruefen(dokAdr, obj); if (r.urteil === 'anders') { f.fremd = r; _sperrHinweise.push({ name: f.name, text: AP.meldung(r), art: 'fremd' }); try { if (f.row) setStatus(f, 'andere Adresse · abgelehnt'); } catch (e) {} return; } }
      if (bestand && (typ === 'expose' || typ === 'market')) {
        f.bestandSperre = true;
        var w = typ === 'expose' ? 'ein Exposé' : 'ein Marktbericht';
        _sperrHinweise.push({ name: f.name, text: 'Das ist ' + w + '. Im Bestand werden daraus keine Objektdaten übernommen.', art: 'bestand' });
        try { if (f.row) setStatus(f, w.replace(/^ein /, '') + ' · im Bestand nicht übernommen'); } catch (e) {}
      }
    });
  }
  function _gesperrt(f) { return !!(f && (f.fremd || f.bestandSperre)); }
  function recompute() {
    _merged = {};
    _dateiSperren();
    _files.filter(function (f) { return f.type === 'expose' && f.cache.expose && !_gesperrt(f) && _giltFuerWahl(f); }).forEach(function (f) { mergeExpose(f.cache.expose); });
    _files.filter(function (f) { return f.type === 'market' && f.cache.market && !_gesperrt(f) && _giltFuerWahl(f); }).forEach(function (f) { mergeMarket(f.cache.market); });
    /* v2218h · amtliche Dokumente zuletzt: Grundbuch und Vertrag gehen vor dem Exposé */
    _vergleich = []; _importHinweise = []; _mvImport = [];   /* v3198 */
    /* v3029-import · Wirtschaftsplan/Abrechnung ZULETZT: sie brauchen Objektart und MEA, und
       die kommen oft aus demselben Paket (Exposé, Grundbuch). Bis v3028 las _hausgeldBasis das
       Formular - bei einem neuen Objekt war die Objektart leer, und der Gesamtplan der ganzen
       Gemeinschaft (z. B. 38.000 € umlagefähig) ging vorgehakt in EINE Wohnung. */
    var _dokFiles = _files.filter(function (f) { return f.type === 'dokument' && f.cache.dokument && f.cache.dokument.success && !_gesperrt(f); });
    /* v5710 · Funktionscheck 02.12.2026: mehrere Darlehensverträge. Die Tilgungsaussetzung (mit Bausparvertrag) geht in
       Darlehen I, jedes weitere Darlehen in Darlehen II (KfW dort schon seit v5250f2). Bis hier überschrieb das zweite
       Darlehen das erste in Darlehen I halb. */
    _darlehenPlan = { tad: false, d1: false };
    _dokFiles.forEach(function (f) { var a = f.cache.dokument; [a].concat(a.weitere || []).forEach(function (t) { var x = (t && t.extracted) || {}; if (t && t.typ === 'darlehensvertrag' && /tilgungsaussetz|endf/i.test(String(x.darlehensart || '')) && !/kfw/i.test(String(x.darlehensart || '') + ' ' + String(x.bank || ''))) _darlehenPlan.tad = true; }); });
    _dokFiles.forEach(function (f) { mergeDokument(f.cache.dokument, false); });
    /* v3993 · F22 Marcel 23.11.2026: mehrere Hausgeld-Unterlagen. Maßgeblich ist die jüngste Abrechnung, der
       Wirtschaftsplan nur zur Plausibilität (DokumentImport.hausgeldWahl). Bis hier gewann die zuletzt gelesene Datei. */
    _hgWahl = null;
    try {
      var _hgL = [];
      _dokFiles.forEach(function (f) { var a = f.cache.dokument; [a].concat(a.weitere || []).forEach(function (t) { if (t && t.typ === 'hausgeld') _hgL.push({ ext: t.extracted || {}, ref: t }); }); });
      if (_hgL.length > 1 && window.DokumentImport && typeof window.DokumentImport.hausgeldWahl === 'function') _hgWahl = window.DokumentImport.hausgeldWahl(_hgL, _kontext());
    } catch (_hgE) { _hgWahl = null; }
    _dokFiles.forEach(function (f) { mergeDokument(f.cache.dokument, true); });
    if (_hgWahl) _hgWahl.hinweise.forEach(function (h) { _importHinweise.push(h); });
    /* v3016g · gemessen am Demo-Set Lindenallee (MFH, alle Einheiten): das Wohnungsgrundbuch EINER
       Einheit setzte „Miteigentumsanteil 20,4 %“ - das Haus hätte dann als Anteil gerechnet.
       Beim Haus (MFH/WGH/ZFH/EFH) gilt kein MEA aus einem einzelnen Blatt. */
    var _art = String((_merged.objart && (_merged.objart.raw || _merged.objart.value)) || (_qcMode ? '' : (($('objart') || {}).value)) || '');   /* v3984 · F5: im Quick-Check nie die Objektart des vorher offenen Objekts */
    if (_merged.mea && /mfh|mehrfam|wgh|wohn.*gesch|zfh|zweifam|efh|einfam/i.test(_art)) delete _merged.mea;
    /* v3029-import · Ein Mietvertrag ist EINE Wohnung. Beim Haus mit mehreren Einheiten setzte er
       bis v3028 Objektmiete, Wohnfläche und Zimmer (MFH mit 8 WE → nkm 520 €, wfl 65 m²,
       vorgehakt). Dort gehört er in „Einheiten erfassen". */
    if (/mfh|mehrfam|wgh|wohn.*gesch|zfh|zweifam/i.test(_art)) {
      var _wegMv = ['nkm', 'wfl', 'zimmer', 'ze', 'ze_stp_monat', 'ze_kueche_monat' /* v3670 */].filter(function (k) { return _merged[k] && _merged[k].typ === 'mietvertrag'; });
      _wegMv.forEach(function (k) { delete _merged[k]; });
      if (_wegMv.length) _importHinweise.push('Der Mietvertrag gilt für EINE Einheit - Miete und Fläche des Hauses wurden daraus nicht gesetzt. Trag die Einheit unter „Einheiten erfassen" ein.');
    }
    _unterlagenZeilen();   /* v3016 */
    _hausgeldAbweichung();   /* v3979 */
    /* v3349 · der Quick-Check hat keine Einheitenliste: nennt keine Unterlage Wohnfläche oder Miete des
       ganzen Hauses, rechnet er mit den Summen der Einheiten (wie die Einsteiger-Stufe, _dgEinheitenSummen) */
    if (_qcMode) { try { _dgEinheitenSummen({ importErlaubt: function () { return false; } }); } catch (e) {} }
  }
  var _vergleich = [], _importHinweise = [];
  var _hgWahl = null;   /* v3993 · F22 */
  /* v3979 · F3 Gesamt-Flow 22.11.2026: „Exposé-Werte gewinnen still gegen Mieterliste, Teilungserklärung und
     Wirtschaftsplan". Die Unterlagen gingen zwar vor (amtliche Dokumente zuletzt), aber still - und beim Hausgeld
     ersetzte die nie vorgehakte Wirtschaftsplan-Zeile (v3088a) die vorgehakte Exposé-Zeile: das Feld blieb leer und
     der Quick-Check schätzte 76 m² × 5 € = 380 €. Jetzt:
       · ersetzt eine Unterlage einen ABWEICHENDEN Wert aus Exposé/Marktbericht, steht die Abweichung an der Zeile
         und als Hinweis über der Tabelle („Abweichung Wohnfläche: Exposé 76 m², Mietvertrag 74 m²")
       · war die Exposé-Zeile vorgehakt, übernimmt die belastbarere Unterlage den Haken (es wird nicht mehr
         überschrieben als vorher, nur mit der besseren Zahl). Eine ViVi-Abweichung bleibt nie vorgehakt. */
  function _rohGleich(a, b) {
    var x = numDe(a), y = numDe(b);
    if (x != null && y != null) return Math.abs(x - y) < 0.5;
    return String(a == null ? '' : a).trim().toLowerCase() === String(b == null ? '' : b).trim().toLowerCase();
  }
  function _abweichungMerken(feld, vorher, quelle) {
    var nm = _merged[feld];
    if (!nm || !vorher || vorher.typ || vorher.raw == null || vorher.raw === '' || nm.raw == null || nm.raw === '') return;
    if (_rohGleich(vorher.raw, nm.raw)) return;
    if (!vorher.nurAktiv && nm.nurAktiv && !nm.viviAbw) nm.nurAktiv = false;
    nm.abweichung = { quelle: vorher.source, wert: vorher.value };
    nm.herleitung = (nm.herleitung ? nm.herleitung + ' · ' : '') + 'Abweichung: ' + (vorher.source || 'Exposé') + ' nannte ' + vorher.value + ', es gilt ' + quelle;
    if (vorher.hgVorgabe) { nm.hgAbw = { monat: vorher.hgMonat, quelle: quelle }; return; }   /* Hausgeld: ein Satz für beide Zeilen, am Ende von recompute() */
    _importHinweise.push('Abweichung ' + (nm.label || feld) + ': ' + (vorher.source || 'Exposé') + ' ' + vorher.value + ', ' + quelle + ' ' + nm.value + '. Übernommen ist ' + quelle + '.');
  }
  /* v3982 · F11 Gesamt-Flow 22.11.2026: ein Mieterhöhungsverlangen wird eine Zeile „Mieterhöhung eintragen" (nie
     vorgehakt) mit der Kappungsprüfung aus dem Kern (DpMietpotenzial.zulaessig: Kappungsgrenze der Gemeinde, ohne
     Vergleichsmiete gerechnet unter der Annahme, dass sie mindestens so hoch liegt). Musterallee 12 WE 5: 510 → 625 €
     ab 01.08.2025 = +22,5 %, zulässig höchstens 612 € (20 %) - die Zeile sagt das. */
  function _isoAus(s) { var m = String(s || '').match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/); return m ? m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2) : (/^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) ? String(s) : null); }
  function _kappungPct() {
    try { var P = window.DpPotenzial, k = P && P.kappung ? P.kappung() : null; if (k && (k.pct === 15 || k.pct === 20)) return k; } catch (e) {}
    return { pct: 20, text: 'Kappungsgrenze 20 % in 3 Jahren (§ 558 Abs. 3 BGB), Gemeinde nicht geprüft.' };
  }
  function _mieterhoehungPruefung(x, kapp, K) {
    var alt = numDe(x.bisherige_miete_eur), neu = numDe(x.neue_miete_eur);
    if (!(alt > 0 && neu > 0)) return null;
    var art = /^(558|559|staffel|index|sonstig)$/.test(String(x.art || '')) ? String(x.art) : '558';
    var pct = Math.round((neu / alt - 1) * 1000) / 10, r = { alt: alt, neu: neu, art: art, plus_pct: pct, max: null, ueber: false, text: '' };
    if (art === '558' && K && typeof K.zulaessig === 'function') {
      var z = K.zulaessig({ ist: alt, wfl: numDe(x.wohnflaeche_m2), vgl_qm: numDe(x.vergleichsmiete_qm_eur), kappung_pct: kapp.pct, mv_art: '' });
      r.max = z && z.miete_monat > 0 ? z.miete_monat : null;
      r.ueber = r.max != null && neu > r.max + 0.5;
      r.text = r.ueber ? 'Über der Kappungsgrenze: ' + kapp.pct + ' % in 3 Jahren erlauben höchstens ' + fmt0(r.max) + ' € (§ 558 Abs. 3 BGB), verlangt sind ' + fmt0(neu) + ' € (+' + String(pct).replace('.', ',') + ' %). Ohne frühere Erhöhung in den drei Jahren davor gerechnet.'
        : 'Innerhalb der Kappungsgrenze ' + kapp.pct + ' % (höchstens ' + fmt0(r.max) + ' €).';
    }
    return r;
  }
  function _mieterhoehungZeile(t) {
    var x = t.extracted || {}, ab = _isoAus(x.wirksam_ab), kapp = _kappungPct();
    var r = _mieterhoehungPruefung(x, kapp, window.DpMietpotenzial);
    if (!r || !ab) { _importHinweise.push('Mieterhöhungsverlangen' + (x.einheit ? ' ' + x.einheit : '') + ' gelesen, aber ohne bisherige und neue Miete oder ohne Datum. Bitte die Erhöhung im Reiter Miete von Hand eintragen.'); return; }
    var key = 'erh:' + (x.einheit || '') + ':' + ab;
    _merged[key] = { nurAktiv: true, label: 'Mieterhöhung' + (x.einheit ? ' ' + x.einheit : ''), value: fmt0(r.alt) + ' → ' + fmt0(r.neu) + ' € ab ' + ab.split('-').reverse().join('.'),
      raw: String(r.neu), source: t.label || 'Mieterhöhungsverlangen', kind: 'erhoehung', erh: { einheit: x.einheit || null, datum: ab, art: r.art, von: r.alt, auf: r.neu, beleg: 'Mieterhöhungsverlangen' + (x.schreiben_datum ? ' vom ' + x.schreiben_datum : '') },
      herleitung: 'trägt die Erhöhung in die Liste der Mieterhöhungen ein (Reiter Miete' + (x.einheit ? ', Wohnung ' + x.einheit : '') + ')' + (r.text ? ' · ' + r.text : '') };
    if (r.ueber) _importHinweise.push('Mieterhöhung' + (x.einheit ? ' ' + x.einheit : '') + ': ' + r.text);
  }
  function _betriebskostenHinweis(t, ktx) {
    var x = t.extracted || {}, teile = [];
    if (numDe(x.umlagefaehig_eur) > 0) teile.push('umlagefähig ' + fmt0(numDe(x.umlagefaehig_eur)) + ' €');
    if (numDe(x.nicht_umlagefaehig_eur) > 0) teile.push('nicht umlagefähig ' + fmt0(numDe(x.nicht_umlagefaehig_eur)) + ' €');
    if (numDe(x.vorauszahlungen_eur) > 0) teile.push('Vorauszahlungen ' + fmt0(numDe(x.vorauszahlungen_eur)) + ' €');
    if (x.ergebnis_eur != null && numDe(x.ergebnis_eur) != null) teile.push((numDe(x.ergebnis_eur) >= 0 ? 'Nachzahlung ' : 'Guthaben ') + fmt0(Math.abs(numDe(x.ergebnis_eur))) + ' €');
    /* v5740 · Funktionscheck 02.12. Punkt 28: beim ganzen Haus (MFH, ZFH, WGH, Haus ohne Hausgeld) ist die Summe der
       umlagefähigen Kosten der Abrechnung genau das, was in der Bewirtschaftung „umlagefähig“ fehlt (hg_ul, von dort
       nach „Umlagefähige Kosten / Monat“ im Reiter Miete). Angeboten, nie vorgehakt (v3088a). Ein Wirtschaftsplan
       derselben Einfuhr hat Vorrang. Eine einzeln ausgewiesene Grundsteuer geht in ihr eigenes Feld, nicht doppelt. */
    var ul = numDe(x.umlagefaehig_eur), angeboten = false;
    var hausweit = x.umfang === 'haus' || (!x.umfang && !x.einheit);
    var art = (ktx && ktx.objart) || '';
    if (ul > 0 && hausweit && !/^ETW$/.test(art) && !_merged.hg_ul && document.getElementById('hg_ul')) {
      var gs = (Array.isArray(x.positionen) ? x.positionen : []).reduce(function (a, p) {
        return a + (p && /grundsteuer/i.test(String(p.bezeichnung || '')) && p.umlagefaehig !== false ? (numDe(p.betrag_eur) || 0) : 0);
      }, 0);
      gs = Math.round(gs);
      var gsFeld = numDe(($('grundsteuer') || {}).value) || 0;
      var gsTrennen = gs > 0 && gs < ul;
      var ohneGs = Math.round(gsTrennen ? ul - gs : ul);
      _merged.hg_ul = { nurAktiv: true, label: 'Umlagefähige Kosten / Jahr', value: fmt0(ohneGs) + ' € / Jahr', raw: String(ohneGs), source: t.label || 'Betriebskostenabrechnung',
        kind: 'input', einheit: '€ / Jahr', ort: 'Bewirtschaftung', typ: 'betriebskosten',
        herleitung: 'Betriebskostenabrechnung' + (x.jahr ? ' ' + x.jahr : '') + ', Summe umlagefähig ' + fmt0(ul) + ' €' + (gsTrennen ? ' ohne Grundsteuer ' + fmt0(gs) + ' € (eigenes Feld)' : (gsFeld > 0 ? '. Steht die Grundsteuer darin, bitte das Feld Grundsteuer prüfen, sonst zählt sie doppelt' : '')) };
      if (gsTrennen && !_merged.grundsteuer && $('grundsteuer'))
        _merged.grundsteuer = { nurAktiv: true, label: 'Grundsteuer / Jahr', value: fmt0(gs) + ' € / Jahr', raw: String(gs), source: t.label || 'Betriebskostenabrechnung',
          kind: 'input', einheit: '€ / Jahr', ort: 'Bewirtschaftung', typ: 'betriebskosten', herleitung: 'Betriebskostenabrechnung' + (x.jahr ? ' ' + x.jahr : '') + ', Position Grundsteuer' };
      angeboten = true;
    }
    _importHinweise.push('Betriebskostenabrechnung' + (x.jahr ? ' ' + x.jahr : '') + (x.einheit ? ' (' + x.einheit + ')' : '') + ' gelesen' + (teile.length ? ': ' + teile.join(', ') : '') + '.'
      + (angeboten ? ' Die umlagefähigen Kosten stehen zur Übernahme in die Bewirtschaftung bereit.' : ' Sie ändert keine Felder. Die Kosten des Jahres stehen im Reiter Steuer bzw. Bewirtschaftung.'));
  }
  function _hausgeldAbweichung() {
    var u = _merged.hg_ul, n = _merged.hg_nul, a = (u && u.hgAbw) || (n && n.hgAbw); if (!a) return;
    var mon = ((numDe(u && u.raw) || 0) + (numDe(n && n.raw) || 0)) / 12;
    if (a.monat > 0 && mon > 0 && Math.abs(a.monat - mon) >= 1)
      _importHinweise.push('Abweichung Hausgeld: Exposé ' + fmt0(a.monat) + ' €/Monat, ' + a.quelle + ' ' + fmt0(mon) + ' €/Monat. Übernommen ist ' + a.quelle + '.');
  }
  /* v3198 · Mietverträge, die in die Einheiten DIESES Imports gehören (neues Objekt oder Quick-Check) */
  var _mvImport = [];
  var _darlehenPlan = { tad: false, d1: false };   /* v5710 */
  /* v3029-import · Objektart und MEA für die Auslese: erst was gerade eingelesen wird, dann das Formular */
  function _artCode(s) {
    var t = String(s == null ? '' : s).trim(); if (!t) return '';
    if (/^[A-Z]{2,6}$/.test(t)) return t;
    var l = t.toLowerCase();
    if (/mehrfam|\bmfh\b/.test(l)) return 'MFH'; if (/zweifam|\bzfh\b/.test(l)) return 'ZFH';
    if (/wohn.*gesch|\bwgh\b/.test(l)) return 'WGH'; if (/einfam|\befh\b/.test(l)) return 'EFH';
    if (/doppel/.test(l)) return 'DHH'; if (/reihen/.test(l)) return 'RH';
    if (/eigentumswohnung|wohnung|\betw\b/.test(l)) return 'ETW';
    return t;
  }
  /* v3984 · F5 Gesamt-Flow 22.11.2026: im Quick-Check ist das Formular das des VORHER offenen Objekts (das Quick Boarding
     öffnet ohne newObj). Objektart, MEA und Eckdaten kamen von dort - die Auswertung einer Eigentumswohnung schrieb
     „Das Objekt wird als ganzes Gebäude erworben". Im Quick-Check zählt nur, was gerade eingelesen wird. */
  function _mergedRoh(k) { var m = _merged[k]; return m && m.raw != null && m.raw !== '' ? m.raw : ''; }
  function _kontext() {
    var art = _artCode((_merged.objart && (_merged.objart.raw || _merged.objart.value)) || (_qcMode ? '' : (($('objart') || {}).value)) || '');
    var meaRoh = _mergedRoh('mea') !== '' ? _mergedRoh('mea') : (_qcMode ? '' : (($('mea') || {}).value || ''));
    var mea = numDe(meaRoh);
    var k = { objart: art, mea: (mea > 0 && mea <= 100) ? mea : null };
    if (_qcMode) {
      k.eckdaten = { adresse: [_mergedRoh('str'), _mergedRoh('hnr'), _mergedRoh('plz'), _mergedRoh('ort')].join(' ').trim(), kaufpreis: _mergedRoh('kp'), wohnflaeche: _mergedRoh('wfl'),
        baujahr: _mergedRoh('baujahr'), nettokaltmiete_monat: _mergedRoh('nkm'), einheiten: _mergedRoh('einheiten'), hausgeld_ul_jahr: _mergedRoh('hg_ul'), hausgeld_nul_jahr: _mergedRoh('hg_nul') };
    }
    return k;
  }
  /* v3951 · Vertragswerte, die ViVi je Einheit fuehrt (Schluessel wie _mfh.einheiten[], vivi-felder.js EINHEIT_FELDER) */
  var _MV_VIVI_WORT = { ist: 'Kaltmiete', mv_beginn: 'Mietbeginn', mv_kaution: 'Kaution', nk_vorauszahlung: 'Nebenkosten', mv_befristet_bis: 'befristet bis' };
  function _mvViviWerte(mx) {
    mx = mx || {};
    return { ist: mx.kaltmiete_eur, mv_beginn: mx.mietbeginn, mv_kaution: mx.kaution_eur, nk_vorauszahlung: mx.nebenkosten_vorauszahlung_eur, mv_befristet_bis: mx.befristet_bis };
  }
  function mergeDokument(a, nurHausgeld) {
    var D = window.DokumentImport; if (!D) return;
    /* v3016 · ein PDF kann mehrere Dokumente tragen (a.weitere, z. B. Flurkarte + Energieausweis) */
    [a].concat(a.weitere || []).forEach(function (t) {
      if ((t.typ === 'hausgeld') !== !!nurHausgeld) return;   /* v3029-import: zwei Durchgänge */
      /* v3120 · Marcel 03.11.2026: neue Mietverträge im Bestand „mit einem Vorschlag, wohin der Mietvertrag
         zugeordnet wird und der zugehörige Mieter; kann er die Wohnung nicht zuordnen, ordnen wir selbst zu".
         Bis hier schrieb EIN Vertrag seine Kaltmiete in die Objektmiete (nkm) des ganzen Hauses. */
      /* v3198 · Marcel 05.11.2026 (Lindenallee 14 im Quick-Check): im Quick-Check entsteht ein NEUES Objekt - die
         Einheiten des gerade offenen Objekts sind dort fremd, und die Wahl im Prüffenster ist beim Speichern schon
         weg. Dann (und bei einem Objekt ohne Einheiten) wandert der Vertrag in die Einheiten dieses Imports. */
      if (t.typ === 'mietvertrag' && (_qcMode || !(window.DpEingang && window.DpEingang.einheiten()))) {
        _mvImport.push({ ext: t.extracted || {}, quelle: t.label || 'Mietvertrag' });
      }
      if (t.typ === 'mietvertrag' && !_qcMode && window.DpEingang && window.DpEingang.einheiten()) {
        var _mx = t.extracted || {}, _mv = window.DpEingang.mvVorschlag(_mx) || { i: -1, sicher: false, grund: '' };
        var _mvKey = 'mv:' + Object.keys(_merged).length;
        _merged[_mvKey] = { label: 'Mietvertrag → Einheit', value: window.DpEingang.mvText(_mx), raw: _mx, source: t.label || 'Mietvertrag',
          kind: 'mv_einheit', mv: _mv, nurAktiv: !_mv.sicher, herleitung: _mv.grund + ' · überschreibt Miete und Vertragsdaten der Einheit, Fläche/Zimmer nur wenn leer' };
        /* v3951 · Paket V5: die vorgeschlagene Einheit ist mit ViVi verknuepft und der Vertrag weicht ab */
        var _vD = (_mv.i >= 0 && window.DpViviFelder && window.DpViviFelder.einheitVergleich) ? window.DpViviFelder.einheitVergleich(_mv.i, _mvViviWerte(_mx)) : [];
        if (_vD.length) { var _mk = _mvKey; _merged[_mk].nurAktiv = true; _merged[_mk].viviAbw = { einheit: _vD, anzeige: _vD.map(function (x) { return (_MV_VIVI_WORT[x.k] || x.k) + ' ' + x.anzeige; }).join(', ') }; }
        return;
      }
      var ktx = _kontext();
      if (t.typ === 'darlehensvertrag') {   /* v5710 · Ziel des Darlehens: Tilgungsaussetzung → I, weiteres Darlehen → II */
        var _dx = t.extracted || {}, _dTad = /tilgungsaussetz|endf/i.test(String(_dx.darlehensart || '')), _dKfw = /kfw/i.test(String(_dx.darlehensart || '') + ' ' + String(_dx.bank || '') + ' ' + String(_dx.foerderprogramm || '')) || Number(_dx.tilgungszuschuss_pct) > 0;
        if (!_dKfw) {
          if (_dTad && !_darlehenPlan.d1) { ktx.darlehenZiel = 'd1'; _darlehenPlan.d1 = true; }
          else if (_darlehenPlan.d1 || (_darlehenPlan.tad && !_dTad)) ktx.darlehenZiel = 'd2';
          else { ktx.darlehenZiel = 'd1'; _darlehenPlan.d1 = true; }
        }
      }
      if (t.typ === 'mieterhoehung') { _mieterhoehungZeile(t); return; }   /* v3982 · F11 */
      if (t.typ === 'betriebskosten') { _betriebskostenHinweis(t, ktx); return; }
      var _hgNicht = t.typ === 'hausgeld' && _hgWahl && _hgWahl.gewaehlt && _hgWahl.gewaehlt !== t;   /* v3993 · F22: nicht die maßgebliche Unterlage */
      (D.abgleich(t.extracted || {}, t.typ, ktx) || []).forEach(function (z) {
        if (z.hinweis) { if (!_hgNicht) _importHinweise.push(z.hinweis); return; }
        if (_hgNicht) return;
        /* v3088a · Marcel 02.11.2026: Wirtschaftsplan/Abrechnung „immer erst mal auflisten und zum Übernehmen aktiv anstoßen“ - nie vorgehakt */
        /* v3349 · Marcel 13.11.2026 (Lindenallee 14 im QuickBoarding): im Quick-Check läuft ein Mietvertrag
           hier durch und überschrieb Fläche und Miete des Exposés (518 m² → 72 m², 3.660 → 545 €); die MFH-Regel
           in recompute() löschte sie danach - die Zeilen fehlten ganz. Ein Vertrag ist EINE Einheit: er
           überschreibt kein Objektfeld, das eine andere Unterlage schon gesetzt hat. */
        /* v3979 · F3 Gesamt-Flow 22.11.2026: bei einer Wohnung (ETW) oder einem Haus mit EINER Einheit IST der Vertrag das
           Objekt - dort schlug das Exposé (76 m², 660 €) still den Vertrag (74 m², 640 €). Die Sperre gilt jetzt nur noch
           beim Haus mit mehreren Einheiten, bei unbekannter Objektart und gegen eine andere Unterlage. */
        var _eineEinheit = /^(ETW|EFH|DHH|RH)$/.test(ktx.objart || '');
        if (t.typ === 'mietvertrag' && /^(nkm|wfl|zimmer|ze)$/.test(z.feld) && _merged[z.feld] && _merged[z.feld].typ !== 'mietvertrag' && !(_eineEinheit && !_merged[z.feld].typ)) return;
        /* v3352 · beim ganzen Haus (MFH/WGH/ZFH) IST der Gesamtplan der Gemeinschaft das Hausgeld des Objekts -
           dort vorgehakt. Bei ETW/Einzelwohnung bleibt es beim aktiven Anstoßen (v3088a). */
        var _ganzesHaus = /^(MFH|WGH|ZFH)$/.test(ktx.objart || '');
        var _vorher = _merged[z.feld];
        /* v5600h · Marcel 01.12.2026: der Energieausweis nennt „Anzahl der Wohnungen 5“, gelesen wurden 8 - und die 8
           ersetzten vorgehakt die 5 des Exposés. Eine abweichende Einheitenzahl wird angeboten, nie still übernommen. */
        var _einhStreit = z.feld === 'einheiten' && _vorher && _vorher.raw != null && numDe(_vorher.raw) > 0 && numDe(_vorher.raw) !== numDe(z.neu);
        if (_einhStreit) { _importHinweise.push((t.label || 'Eine Unterlage') + ' nennt ' + z.anzeige + ' Wohneinheiten, ' + (_vorher.source || 'das Exposé') + ' ' + _vorher.value + '. Übernommen bleibt ' + _vorher.value + ', bitte prüfen.'); return; }
        _merged[z.feld] = { nurAktiv: t.typ === 'hausgeld' && !_ganzesHaus, label: z.wort, value: z.anzeige, raw: z.neu, source: t.label || 'Dokument', kind: z.feld === 'ds2_energie' ? 'select' : 'input', herleitung: z.herleitung, einheit: z.einheit, ort: z.ort, typ: t.typ };
        _abweichungMerken(z.feld, _vorher, t.label || 'Unterlage');
        /* v3951 · Paket V5: Feld mit ViVi verknuepft. Weicht die Unterlage ab, nie vorgehakt, dritte Spalte „laut ViVi“ */
        if (z.status === 'vivi_abweichung') { _merged[z.feld].nurAktiv = true; _merged[z.feld].viviAbw = { anzeige: z.vivi, wert: z.viviWert, dokWert: z.neu, entschieden: z.viviEntschieden || null }; }
        else if (z.viviGleich) _merged[z.feld].viviGleich = { anzeige: z.vivi };
      });
      /* v3017 · Wirtschaftsplan/Abrechnung → Steuer-Reiter. Weicht der Vorschlag vom heutigen Wert ab,
         ist die Zeile nicht vorgehakt und zeigt den bisherigen Wert („erstmal drauf hinweisen") */
      /* v5920a · Belege führt ViVi: Hausgeld-Unterlagen buchen keine Steuerzahlen, einmal ein Hinweis */
      if (t.typ === 'hausgeld' && typeof D.hausgeldNurViVi === 'function' && D.hausgeldNurViVi() && D.hgViviHinweis && _importHinweise.indexOf(D.hgViviHinweis) < 0
        && typeof D.steuerVorschlaege === 'function' && D.steuerVorschlaege(t.extracted || {}, t.typ, ktx).length) _importHinweise.push(D.hgViviHinweis);
      if (typeof D.steuerVorschlaege === 'function' && typeof window.dpSteuerWert === 'function' && !(_hgWahl && _hgWahl.ohneSteuer.indexOf(t) >= 0)) {   /* v3993 · F22: zum Jahr liegt die Abrechnung vor */
        (typeof D.steuerVorschlaegeWirksam === 'function' ? D.steuerVorschlaegeWirksam : D.steuerVorschlaege)(t.extracted || {}, t.typ, ktx).forEach(function (s) {   /* v5920a */
          var w = window.dpSteuerWert(s.jahr, s.feld); if (w === null) return;
          _merged['steuer:' + s.jahr + ':' + s.feld] = { nurAktiv: true, label: 'Steuer ' + s.jahr + ' · ' + s.wort, value: fmt0(s.betrag) + ' € im Jahr ' + s.jahr, raw: String(s.betrag),
            ist: (w.eigen || w.wert) ? String(Math.round(w.wert)) : '', istEigen: !!w.eigen, source: t.label || 'Dokument', kind: 'steuer', jahr: s.jahr, feld: s.feld, herleitung: s.hinweis };
          var _sv = window.DpViviFelder && window.DpViviFelder.vergleich ? window.DpViviFelder.vergleich('steuer.' + s.jahr + '.' + s.feld, s.betrag) : null;   /* v3951 · V5, ab V4 */
          if (_sv && !_sv.gleich) _merged['steuer:' + s.jahr + ':' + s.feld].viviAbw = { anzeige: _sv.anzeige, wert: _sv.wert, dokWert: String(s.betrag), entschieden: _sv.entschieden, viviId: 'steuer.' + s.jahr + '.' + s.feld };
        });
      }
      /* v3092 · N100 · Sonderumlagen aus Wirtschaftsplan/Abrechnung oder Protokoll → Liste im Reiter
         Bewirtschaftung (sonderumlage.js). Nie vorgehakt (wie v3088a). Schlüssel Jahr + Betrag: dieselbe
         Umlage aus Protokoll UND Plan steht nur einmal da, der Plan (mit Fälligkeitstag) gewinnt. */
      if (typeof D.sonderumlagenAus === 'function' && window.DpSonderumlage) {
        D.sonderumlagenAus(t.extracted || {}, t.typ, ktx).forEach(function (s) {
          if (s.hinweis) { _importHinweise.push(s.hinweis); return; }
          /* v3211 · zwei gleich hohe Raten im selben Jahr (01.03. und 01.09.) sind ZWEI Umlagen: tragen
             beide einen Fälligkeitstag und weichen die Tage ab, bekommt die zweite einen eigenen Schlüssel */
          var key = 'su:' + s.jahr + ':' + s.betrag, alt = _merged[key];
          if (alt && alt.su && alt.su.faellig && s.faellig && alt.su.faellig !== s.faellig) { key += ':' + s.faellig; alt = _merged[key]; }
          if (alt && alt.su && alt.su.faellig && !s.faellig) return;
          _merged[key] = { nurAktiv: true, label: 'Sonderumlage · ' + s.zweck, value: fmt0(s.betrag) + ' € fällig ' + (s.faellig || s.jahr), raw: String(s.betrag),
            source: t.label || 'Dokument', kind: 'sonderumlage', su: s, ort: 'Bewirtschaftung',
            herleitung: s.wie + ' · Cashflow: einmalige Ausgabe im Fälligkeitsjahr · Steuer: Vorschlag mit Jahr der Verwendung und Art im Reiter Bewirtschaftung' };
        });
      }
      (D.vergleich(t.extracted || {}) || []).forEach(function (v) { _vergleich.push({ wort: v.wort, wert: v.wert, eigen: v.eigen, quelle: t.label || 'Dokument' }); });
    });
  }
  /* v3016 · alle erfolgreich gelesenen Unterlagen (ohne Exposé/Marktbericht) als Liste */
  function _unterlagenListe() {
    var aus = [];
    _dateiSperren();   /* v4930 · abgelehnte Unterlagen gehen nicht in die Auswertung (Risiken, Protokolle, Einheiten) */
    _files.forEach(function (f) {
      if (_gesperrt(f)) return;
      if (f.cache && f.cache.mietliste && f.cache.mietliste.success && f.type === 'expose') aus.push({ typ: 'mietaufstellung', label: 'Mieterliste (aus dem Exposé)', ausExpose: true, dateiname: f.name, extracted: f.cache.mietliste.extracted || {}, datum: (f.cache.mietliste.extracted || {}).stichtag || '' });
      var a = f.cache && f.cache.dokument; if (!a || !a.success) return;
      [a].concat(a.weitere || []).forEach(function (t) {
        var x = t.extracted || {};
        aus.push({ typ: t.typ, label: t.label, dateiname: f.name, extracted: x, datum: x.versammlungsdatum || x.urkunde_datum || x.stichtag || x.mietbeginn || '' });
      });
    });
    return aus;
  }
  var _auswertung = null, _auswertungLaeuft = false, _auswertungFehler = '';
  var _ergaenzen = false;   /* v3017 · Nachreichen aus der Pilot-Analyse: zusammenführen statt ersetzen */
  async function _unterlagenAuswerten() {
    var U = window.DpUnterlagen, liste = _unterlagenListe();
    if (!U || !liste.length) return;
    _auswertungLaeuft = true; _auswertungFehler = ''; renderMergedTable();
    /* v3029-import · Kaufumfang aus dem, was gerade eingelesen wird (Objektart, MEA) - nicht nur aus dem
       Formular, das bei einem neuen Objekt noch leer ist (sonst „ganzes Gebäude" für eine Wohnung) */
    /* v5710e · weniger Unterlagen als gespeichert (Einzelnes nachgereicht über „Unterlagen einlesen“): ergänzen statt ersetzen -
       bis hier ersetzten 2 PDF die Liste von 11 Unterlagen samt Auswertung (Funktionscheck 02.12.2026) */
    if (!_ergaenzen && !_qcMode) { try { var _gesp = ((U.laden && U.laden()) || {}).dokumente || []; if (_gesp.length > liste.length) _ergaenzen = true; } catch (e) {} }
    try { _auswertung = await U.auswerten(liste, { ergaenzen: _ergaenzen, kontext: _kontext() }); }   /* v3017 */
    catch (e) { _auswertung = null; _auswertungFehler = e.message || 'Auswertung fehlgeschlagen'; }
    _auswertungLaeuft = false;
    recompute(); renderMergedTable();
  }
  function _einheitenListe() {
    var U = window.DpUnterlagen; if (!U) return [];
    /* v3016m · gewinnt die Liste mit den meisten MIETANGABEN, dann die längste. Gemessen 28.10.:
       ein Exposé, das nur „Mietaufstellung anbei“ sagt, lieferte 8 Einheiten ohne Miete und
       verdrängte die echte Mietaufstellung (gleich lang, also nicht „mehr“). */
    var best = [], bestPunkte = -1;
    _unterlagenListe().forEach(function (t) {
      if (t.typ !== 'mietaufstellung' && t.typ !== 'teilungserklaerung') return;
      var l = U.einheitenAus(t.typ, t.extracted);
      if (!l.length) return;
      var miete = l.filter(function (e) { return numDe(e.ist) > 0 || e.status === 'leer'; }).length;   /* v3029-import: ist mit Komma */
      /* v3330 · eine eigene Mieterliste schlägt die „Mieterliste aus dem Exposé“. Gemessen 12.11.2026
         (Am Quittengarten 12): das Exposé sagte nur „Mieterliste liegt bei“ und „4 × 3 Zimmer, 4 × 2
         Zimmer“, die Lesung erfand daraus 8 Einheiten zu 530/500 € (Summe 4.120 statt 4.240 €). Beide
         Listen hatten 14 Zeilen mit Miete - Gleichstand, und das Exposé lag vorn. */
      var punkte = (t.typ === 'mietaufstellung' && !t.ausExpose ? 1e6 : 0) + miete * 1000 + l.length;
      if (punkte > bestPunkte) { best = l; bestPunkte = punkte; best._summeListe = numDe((t.extracted || {}).summe_kaltmiete_monat_eur); best._summeWfl = numDe((t.extracted || {}).summe_wfl_m2) /* v5600h */; best._eigeneListe = t.typ === 'mietaufstellung' && !t.ausExpose; best._quelle = t.label || 'Mieterliste'; }
    });
    return best;
  }
  function _unterlagenZeilen() {
    var U = window.DpUnterlagen; if (!U) return;   /* v3198 · auch im Quick-Check (bis hier fehlten dort Einheiten, Risiken, These, Auswertung) */
    var a = _auswertung;
    /* v5610f · Marcel 01.12.2026 („das muss 100 % passen“): beim erneuten Einlesen blieben die Risiken des LETZTEN Imports
       oben im Feld stehen (MFH Wolfenbüttel: „Kein Effizienzlabel“ trotz Klasse C) und die neuen kamen nur darunter. Der Block
       des letzten Imports (gespeicherte Auswertung) wird jetzt ersetzt, eigener Text bleibt. */
    var _altA = {}; try { _altA = ((U.laden && U.laden()) || {}).auswertung || {}; } catch (e) {}
    /* v5710e · Funktionscheck 02.12.2026: zwei PDF nachgereicht (Kaufvertrag, ein Mietvertrag) - die neue Auswertung kannte nur
       diese zwei, fand keine Risiken und ENTFERNTE die 7 Risiken der Erstauswertung aus 12 Unterlagen; die These wurde aus den zwei
       neu geschrieben („vollvermietet“ bei 2 Leerwohnungen). Ersetzt wird nur, wenn das neue Einlesen mindestens so viele
       Unterlagen kennt wie das gespeicherte; sonst kommen neue Risiken dazu und die These bleibt. */
    var _altN = 0; try { _altN = (((U.laden && U.laden()) || {}).dokumente || []).length; } catch (e) {}
    var _teil = _altN > 0 && _unterlagenListe().length < _altN;
    if (_teil) _altA = {};
    var _ohneAlt = function (txt, altBlock) { var t = String(txt || ''); if (altBlock && t.indexOf(altBlock) >= 0) t = t.split(altBlock).join(''); return t.replace(/(^|\n)Aus den Unterlagen:\s*(\n|$)/g, '$1').trim(); };
    if (a && a.risiken_text) {
      var istVoll = String(($('risiken') || {}).value || '').trim();
      var altR = String(_altA.risiken_text || '').trim(), ist = _ohneAlt(istVoll, altR);
      _merged.risiken = { label: 'Bekannte Risiken', value: a.risiken_text, raw: a.risiken_text, source: 'Unterlagen', kind: 'anhaengen', ersetzt: altR,
        herleitung: (altR && istVoll.indexOf(altR) >= 0 ? 'ersetzt die Risiken des letzten Einlesens' + (ist ? ', dein eigener Text bleibt' : '') : ist ? 'wird unter deinen eigenen Text gesetzt, nichts wird ersetzt' : (a.risiken || []).length + ' Risiken aus ' + _unterlagenListe().length + ' Unterlagen') };
    }
    /* v5610f · findet der neue Import keine belegten Risiken mehr, muss der alte Import-Block trotzdem weg */
    if (a && !a.risiken_text) {
      var _istV = String(($('risiken') || {}).value || '').trim(), _altR2 = String(_altA.risiken_text || '').trim();
      if (_altR2 && _istV.indexOf(_altR2) >= 0) _merged.risiken = { label: 'Bekannte Risiken', value: 'keine belegten Risiken in den Unterlagen', raw: '', source: 'Unterlagen', kind: 'anhaengen', ersetzt: _altR2,
        herleitung: 'entfernt die Risiken des letzten Einlesens' + (_ohneAlt(_istV, _altR2) ? ', dein eigener Text bleibt' : '') };
    }
    if (a && a.investitionsthese && !(_teil && String(($('thesis') || {}).value || '').trim())) _merged.thesis = { label: 'Investitionsthese', value: a.investitionsthese, raw: a.investitionsthese, source: 'Unterlagen', kind: 'anhaengen', ersetzt: String(_altA.investitionsthese || '').trim() };
    if (a) _merged._dok_auswertung = { label: 'Auswertung der Unterlagen', value: 'in der Pilot-Analyse, Reiter „Unterlagen & WEG“', raw: 1, source: 'Unterlagen', kind: 'merken' };
    var we = _einheitenListe();
    /* v3029-import · „Einheiten erfassen" nur beim Haus mit mehreren Einheiten. Bei einer Eigentums-
       wohnung (oder EFH/DHH/RH) listet die Teilungserklärung das ganze Haus; das Fenster setzte
       beim Übernehmen die Fläche ALLER Einheiten als Wohnfläche der einen Wohnung. */
    var _artU = _kontext().objart;
    if (we.length && /^(ETW|EFH|DHH|RH)$/.test(_artU)) {
      _importHinweise.push('Die Unterlagen listen ' + we.length + ' Einheiten des Hauses. Bei ' + (_artU === 'ETW' ? 'einer Eigentumswohnung' : 'diesem Objekt') + ' werden sie nicht als Einheiten übernommen - die Fläche der Wohnung steht in der Teilungserklärung bzw. im Aufteilungsplan.');
      we = [];
    }
    /* v3198 · Mietverträge desselben Imports in ihre Einheit schreiben (Vertragsart, Staffel, Kaution, Mieter) */
    var _mvRein = [], _mvOffen = [];
    if (we.length && _mvImport.length && window.DpEingang && window.DpEingang.mvFelder) {
      _mvImport.forEach(function (m) {
        var v = window.DpEingang.mvVorschlag(m.ext, we);
        if (v && v.i >= 0 && (v.sicher || we.length === 1)) {
          /* Der Vertrag nennt die Miete bei Vertragsbeginn (bei Staffel die erste Stufe), die Mieterliste die heutige -
             gemessen an Lindenallee 14: 3.660 → 3.595 €. Steht in der Liste eine Miete, gilt sie. */
          var _u = we[v.i], _istListe = numDe(_u.ist) > 0 ? _u.ist : null, _statusListe = _u.status;
          window.DpEingang.mvFelder(_u, m.ext, m.quelle);
          if (_istListe != null) { _u.ist = _istListe; _u.status = _statusListe; }
          _mvRein.push('Whg. ' + (_u.nr || (v.i + 1)));
        }
        else _mvOffen.push(m.quelle);
      });
      if (_mvOffen.length) _importHinweise.push(_mvOffen.length + ' Mietvertrag/-verträge ohne eindeutige Einheit (' + _mvOffen.join(', ') + ') - nach dem Übernehmen unter „Einheiten erfassen“ zuordnen.');
    }
    if (we.length && window.DpMfhEinheiten && typeof window.DpMfhEinheiten.vorbelegen === 'function') {
      var miete = we.reduce(function (s, e) { return s + (numDe(e.ist) || 0); }, 0);
      var stp = numDe(we.stellplatzMiete) || 0;
      var kue = numDe(we.kuecheMiete) || 0;   /* v3352 · Küchen- bzw. Möblierungsmiete der Liste */
      var son = numDe(we.sonstMiete) || 0;    /* v3671 · Keller u. a. (vorher als Stellplatz gezaehlt) */
      /* v3029-import · Abgleich mit der Summe, die die Liste selbst nennt (Wohnen/Gewerbe + Stellplätze) */
      var herl = 'öffnet nach dem Übernehmen das Fenster „Einheiten erfassen“ — dort prüfen und übernehmen' + (_mvRein.length ? ' · Mietverträge eingearbeitet: ' + _mvRein.join(', ') : '');
      var sl = we._summeListe;
      if (sl > 0) {
        var diff = Math.round((miete + stp + kue + son - sl) * 100) / 100;
        if (Math.abs(diff) >= 1 && kue > 0 && Math.abs(miete + stp - sl) < 1) diff = 0;   /* Liste summiert ohne Küchen */
        herl += Math.abs(diff) < 1 ? ' · Summe stimmt mit der Liste überein (' + fmt0(sl) + ' €/Monat)'
          : ' · ACHTUNG: Einheiten + Stellplätze ergeben ' + (miete + stp).toLocaleString('de-DE', { maximumFractionDigits: 2 }) + ' €/Monat, die Liste nennt ' + sl.toLocaleString('de-DE', { maximumFractionDigits: 2 }) + ' € - bitte im Fenster prüfen';
      }
      _merged.mfh_einheiten_liste = { label: 'Einheiten erfassen', value: we.length + ' Einheiten' + (miete ? ' · ' + miete.toLocaleString('de-DE', { maximumFractionDigits: 2 }) + ' €/Monat Ist-Miete' : ''), raw: we, source: 'Unterlagen', kind: 'einheiten', herleitung: herl,
        teilung: _unterlagenListe().some(function (t) { return t.typ === 'teilungserklaerung'; }) };   /* v4590 · Teilungserklärung gelesen = schon in Wohnungseigentum aufgeteilt */
      /* v3029-import · Stellplätze und Garagen der Mieterliste: bis v3028 fielen sie still heraus
         (z. B. 2 × 40 € fehlten in der Objektmiete). Sie gehören in die Zusatzeinnahmen. */
      /* v3349 · gemessen an Lindenallee 14: das Exposé nennt „3.660 € (Wohnungen) + 210 € (Stellplätze)“, die
         Auslese gab 3.870 € als Nettokaltmiete - mit den Stellplätzen der Mieterliste unten zählten sie doppelt
         (4.080 €). Ist die Objektmiete genau Wohnungen + Stellplätze der Liste, gilt die Summe der Wohnungen. */
      if (stp > 0 && miete > 0 && _merged.nkm && !_merged.nkm.dgSumme) {
        var _nkmAlt = numDe(_merged.nkm.raw);
        if (_nkmAlt > 0 && (Math.abs(_nkmAlt - (miete + stp)) < 1 || (kue > 0 && Math.abs(_nkmAlt - (miete + stp + kue)) < 1))) {
          var _nkmNeu = Math.round(miete * 100) / 100;
          _merged.nkm.raw = String(_nkmNeu);
          _merged.nkm.value = _nkmNeu.toLocaleString('de-DE', { maximumFractionDigits: 2 }) + ' €';
          _merged.nkm.herleitung = (_merged.nkm.source || 'Unterlage') + ' nannte ' + fmt0(_nkmAlt) + ' € inklusive Stellplätze - die ' + fmt0(stp) + ' € stehen unten als Zusatzeinnahme';
        }
      }
      /* v3979 · F3/F4 Gesamt-Flow 22.11.2026 (Musterallee 12): das Exposé nannte 2.890 € „alle vermietet" und 420 m², die
         Mieterliste 2.660 € Wohnungen + 90 € Stellplätze (WE 4 und G 3 leer) und 412 m². Im Quick-Check standen 2.890 €
         Grundmiete PLUS 90 € Stellplätze = 2.980 € (doppelt) und 420 m². Eine eigene Mieterliste ist belastbarer als das
         Exposé: ihre Summe der Wohnungen gilt als Objektmiete, ihre Fläche als Wohnfläche - mit Abweichungsmeldung. */
      if (we._eigeneListe && miete > 0 && _merged.nkm && !_merged.nkm.dgSumme && !_merged.nkm.typ && !_rohGleich(_merged.nkm.raw, miete)) {
        var _nkmVor = { source: _merged.nkm.source, value: _merged.nkm.value, raw: _merged.nkm.raw };
        var _mN = Math.round(miete * 100) / 100;
        _merged.nkm = { label: _merged.nkm.label || 'Nettokaltmiete / Monat', value: _mN.toLocaleString('de-DE', { maximumFractionDigits: 2 }) + ' €', raw: String(_mN), source: we._quelle, kind: 'input', typ: 'mietaufstellung',
          herleitung: 'Summe der Wohnungen laut ' + we._quelle + (stp > 0 ? ', die ' + fmt0(stp) + ' € Stellplätze stehen unten als Zusatzeinnahme' : '') };
        _abweichungMerken('nkm', _nkmVor, we._quelle);
      } else if (we._eigeneListe && miete > 0 && !_merged.nkm) {
        /* v7330a · Marcel 10.12.2026: lag nur die Mieterliste vor (etwa als Fließtext), blieb die Nettokaltmiete leer und der Quick-Check nahm
           die Vergleichsmiete an. Die Summe der Wohnungen der eigenen Liste ist dann die Objektmiete. */
        var _mN0 = Math.round(miete * 100) / 100;
        _merged.nkm = { label: 'Nettokaltmiete / Monat', value: _mN0.toLocaleString('de-DE', { maximumFractionDigits: 2 }) + ' €', raw: String(_mN0), source: we._quelle, kind: 'input', typ: 'mietaufstellung',
          herleitung: 'Summe der Wohnungen laut ' + we._quelle + (stp > 0 ? ', die ' + fmt0(stp) + ' € Stellplätze stehen unten als Zusatzeinnahme' : '') };
      }
      var _wflL = we.reduce(function (s, e) { return s + (numDe(e.wfl) || 0); }, 0);
      var _wflAlle = we.filter(function (e) { return !/stellpl|garage/i.test(String(e.nutzung || e.art || '')); }).every(function (e) { return numDe(e.wfl) > 0; });
      /* v5600h · Marcel 01.12.2026 (MFH Wolfenbüttel): die KI las in der Mieterliste die Spalte €/m² als Fläche
         (5,28 € → 52,8 m² statt 110 m², 7,92 € → 79,2 m²). Die Summe 290,8 m² ersetzte die richtigen 322 m² des Exposés.
         Nennt die Liste ihre eigene Flächensumme und passen die Einheiten nicht dazu (mehr als 1 %), wird nichts
         überschrieben, sondern gewarnt. */
      var _wflSL = numDe(we._summeWfl) || 0;
      var _wflPasst = !(_wflSL > 0 && _wflL > 0 && Math.abs(_wflL - _wflSL) > _wflSL * 0.01);
      if (!_wflPasst) _importHinweise.push('Die gelesenen Flächen der Einheiten (' + fmt0(_wflL) + ' m²) passen nicht zur Summe der Mieterliste (' + fmt0(_wflSL) + ' m²). Die Wohnfläche wurde nicht übernommen. Bitte die Flächen im Fenster „Einheiten erfassen“ prüfen.');
      if (we._eigeneListe && _wflPasst && _wflL > 0 && _wflAlle && _merged.wfl && !_merged.wfl.typ && !_rohGleich(_merged.wfl.raw, _wflL)) {
        var _wflVor = { source: _merged.wfl.source, value: _merged.wfl.value, raw: _merged.wfl.raw };
        var _wR = Math.round(_wflL * 100) / 100;
        _merged.wfl = { label: _merged.wfl.label || 'Wohnfläche', value: _anzeigeMitEinheit('wfl', _wR.toLocaleString('de-DE', { maximumFractionDigits: 2 })), raw: String(_wR), source: we._quelle, kind: 'input', typ: 'mietaufstellung',
          herleitung: 'Summe der Wohnflächen laut ' + we._quelle };
        _abweichungMerken('wfl', _wflVor, we._quelle);
      }
      /* v3352 · Marcel 13.11.2026: „die Stellplätze hast du unter Sonstiges geschrieben, da gibt es Felder für“.
         Im Quick-Check gehen sie in das Feld Stellplatz (qc_nkm_stp), Küchenmieten in Küche (qc_nkm_kueche); im
         Objekt gibt es nur ein Feld Zusatzeinnahmen (ze), dort die Summe. */
      var _de2 = function (n) { return n.toLocaleString('de-DE', { maximumFractionDigits: 2 }) + ' €'; }, _r2 = function (n) { return String(Math.round(n * 100) / 100); };
      var _stpText = (we.stellplatzAnzahl || 0) + ' Stellplätze' + (we.garagenAnzahl ? ' (davon ' + we.garagenAnzahl + ' Garagen)' : '') + ' aus der Mieterliste';
      /* v5600j · Marcel 01.12.2026: „Die Küche kann er erstmal drin stehen lassen … unter Anmerkung, dass man sagt, bitte nochmal
         prüfen“. Geht die Summe der Liste OHNE Küche auf, ist offen, ob die Küchenmiete in der Kaltmiete steckt. */
      var _kueHinweis = (kue > 0 && numDe(we._summeListe) > 0 && Math.abs(miete + stp + son - numDe(we._summeListe)) < 1)
        ? '. Bitte prüfen: Die Summe der Liste geht ohne Küche auf, die Küchenmiete kann in der Kaltmiete enthalten sein. Beim Makler nachfragen.' : '';
      if (kue > 0 && _kueHinweis) _importHinweise.push('Küchenmiete ' + _de2(kue) + ' aus der Mieterliste: Die Summe der Liste geht ohne Küche auf. Bitte prüfen, ob sie in der Kaltmiete enthalten ist (beim Makler nachfragen).');
      if (_qcMode) {
        if (stp > 0) _merged.ze_stp = { label: 'Miete Stellplätze / Monat', value: _de2(stp), raw: _r2(stp), source: 'Mieterliste', kind: 'input', herleitung: _stpText };
        if (kue > 0) _merged.ze_kueche = { label: 'Miete Küchen / Monat', value: _de2(kue), raw: _r2(kue), source: 'Mieterliste', kind: 'input', herleitung: (we.kuecheAnzahl || 0) + ' Einheiten mit Küchenmiete aus der Mieterliste' + _kueHinweis };
        if (son > 0) _merged.ze_sonst = { label: 'Sonstige Einnahmen / Monat', value: _de2(son), raw: _r2(son), source: 'Mieterliste', kind: 'input', herleitung: (we.sonstAnzahl || 0) + ' Keller u. a. aus der Mieterliste' };   /* v3671 */
      } else if (stp + kue + son > 0) {
        /* v3670 · im Objekt mit Aufteilung (ze_teile): Stellplatz und Kueche getrennt, ze = Summe · v3671: Keller unter Sonstiges */
        _merged.ze = { label: 'Zusätzliche Einnahmen / Monat (' + [stp > 0 ? 'Stellplätze' : '', kue > 0 ? 'Küchen' : '', son > 0 ? 'Sonstiges' : ''].filter(Boolean).join(', ') + ')', value: _de2(stp + kue + son), raw: _r2(stp + kue + son), source: 'Mieterliste', kind: 'ze_teile', teile: { stp: stp, kueche: kue, sonst: son },
          herleitung: [stp > 0 ? _stpText + ' ' + _de2(stp) : '', kue > 0 ? (we.kuecheAnzahl || 0) + ' Küchen ' + _de2(kue) + _kueHinweis : '', son > 0 ? (we.sonstAnzahl || 0) + ' Keller u. a. ' + _de2(son) : ''].filter(Boolean).join(' · ') };
      }
      /* v3671 · Marcel 17.11.2026 („ja los“): die ANZAHL der vermieteten Garagen und Stellplätze der Liste geht ins Objekt,
         damit der Marktbericht ihre Bewirtschaftungskosten je Stück ansetzt (Anlage 3 ImmoWertV). Gezählt sind nur vermietete
         Plätze mit Miete - ein Stellplatz ohne Miete bekommt keine Kosten (v2541). Im Quick-Check gibt es kein Feld dafür. */
      if (!_qcMode && stp > 0) {
        var _gar = we.garagenAnzahl || 0, _aus = Math.max(0, (we.stellplatzAnzahl || 0) - _gar);
        if (_gar > 0) addRow('garagen', 'Garagen (vermietet, Mieterliste)', String(_gar), String(_gar), 'Mieterliste', 'input');
        if (_aus > 0) addRow('stellpl_aussen', 'Außenstellplätze (vermietet, Mieterliste)', String(_aus), String(_aus), 'Mieterliste', 'input');
      }
    }
  }
  function _norm(x){ return String(x==null?'':x).trim().toLowerCase().replace(/\s+/g,' '); }
  function addressWarning() {
    var orte = {}, plzs = {}, adrs = {};
    _files.forEach(function (f) {
      var d = f.cache[f.type]; if (!d) return;
      if (d.ort) orte[_norm(d.ort)] = d.ort;
      if (d.plz) plzs[_norm(d.plz)] = d.plz;
      if (d.adresse) adrs[_norm(String(d.adresse).split(',')[0])] = d.adresse;
    });
    var msgs = [];
    var oK = Object.keys(orte); if (oK.length > 1) msgs.push('Orte: ' + oK.map(function(k){return orte[k];}).join(' vs. '));
    var pK = Object.keys(plzs); if (pK.length > 1) msgs.push('PLZ: ' + pK.map(function(k){return plzs[k];}).join(' vs. '));
    var aK = Object.keys(adrs); if (aK.length > 1) msgs.push('Straßen: ' + aK.map(function(k){return adrs[k];}).join(' vs. '));
    if (!msgs.length) return '';
    return '<div class="oabi-warn">\u26A0 <b>Unterschiedliche Adressen erkannt</b> — gehören die PDFs wirklich zum selben Objekt? (' + escH(msgs.join(' · ')) + ')</div>';
  }
  function fmtRange(v, fmt) { if (fmt === 'eur') return fmt0(v) + ' €'; if (fmt === 'qm') return v.toFixed(2).replace('.', ',') + ' €/m²'; return String(v); }
  function applySpan(it, sp) {
    if (!it.range) return; it.range.cur = sp; var v = it.range[sp];
    if (it.range.fmt === 'eur') { it.raw = v; it.value = fmt0(v) + ' €'; }
    else if (it.range.fmt === 'qm') { it.raw = v.toFixed(2).replace('.', ','); it.value = it.raw + ' €/m²'; }
    else { it.raw = v; it.value = String(v); }
  }
  function attachRange(id, minV, midV, maxV, fmt) {
    var it = _merged[id]; if (!it) return;
    if (minV == null || midV == null || maxV == null || !(minV < maxV)) return;
    it.range = { min: minV, mid: midV, max: maxV, cur: 'mid', fmt: fmt }; applySpan(it, 'mid');
  }
  function spanToggle(id, cur) {
    return '<span class="oabi-span">' + [['min', 'Unten'], ['mid', 'Ø'], ['max', 'Oben']].map(function (p) {
      return '<button type="button" class="oabi-spbtn' + (p[0] === cur ? ' on' : '') + '" data-id="' + escH(id) + '" data-sp="' + p[0] + '">' + p[1] + '</button>';
    }).join('') + '</span>';
  }
  /* Adress-Auswahl bei mehreren Objekten */
  function _fileAddr(f) {
    var d = f.cache[f.type]; if (!d) return null;
    var str = '', hnr = '';
    if (d.adresse) { var s0 = String(d.adresse).split(',')[0].trim(); var m = s0.match(/^(.+?)\s+(\d+\w*)$/); if (m) { str = m[1]; hnr = m[2]; } else str = s0; }
    if (!str && !d.plz && !d.ort) return null;
    return { str: str, hnr: hnr, plz: d.plz || '', ort: d.ort || '', source: (f.type === 'market' ? 'Marktbericht' : 'Exposé') };
  }
  function addressOptions() {
    var seen = {}, out = [];
    _files.forEach(function (f) { if (_gesperrt(f)) return; var a = _fileAddr(f); if (!a) return; var key = _norm(a.str) + '|' + _norm(a.plz) + '|' + _norm(a.ort); if (seen[key]) return; seen[key] = 1; a.key = key; a.label = (a.str + (a.hnr ? ' ' + a.hnr : '') + ', ' + a.plz + ' ' + a.ort).replace(/^,\s*|,\s*$/g, '').trim(); out.push(a); });
    return out;
  }
  /* v2217 · was steht im Objekt, und weicht es vom gelesenen Wert ab? */
  function _istText(id) {
    if (_merged[id] && _merged[id].kind === 'steuer') return _merged[id].ist || '';   /* v3017 */
    var el = document.getElementById(id); if (!el) return '';
    if (el.tagName === 'SELECT') { var o = el.selectedOptions && el.selectedOptions[0]; return el.value && o ? String(o.textContent || '').trim() : ''; }
    if (el.type === 'checkbox') return '';
    /* v5610f · eine 0 im Feld ist kein eigener Wert (Grundsteuer 0 € beim neuen Objekt): sonst kam der Bescheid mit
       882,79 € nur als nicht angehakte „Abweichung“ (bisher im Objekt: 0 €) */
    if (/^0([.,]0+)?$/.test(String(el.value || '').trim())) return '';
    return String(el.value || '').trim();
  }
  /* v3017a · der bisherige Wert in derselben Schreibweise wie der neue: „3313" → „3.313 €" */
  function _deDat(iso) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? m[3] + '.' + m[2] + '.' + m[1] : String(iso || ''); }   /* v3951 */
  function _bisherKopf(it) {
    if (it.kind === 'steuer') return 'bisher im Steuer-Reiter ' + it.jahr + (it.istEigen ? ' (deine Angabe)' : ' (Vorschlag der App)') + ': ';
    return 'bisher im Objekt' + (it.ort ? ' (' + it.ort + ')' : '') + ': ';
  }
  function _bisherText(it, ist) {
    var s = String(ist == null ? '' : ist).trim();
    /* v3988 · F23 Gesamt-Flow 22.11.2026: versteckte Felder mit JSON (Aufstellung des Hausgelds, hg_pos) erschienen roh in der Prüftabelle */
    if (/^[\[{]/.test(s)) { try { var j = JSON.parse(s), pl = Array.isArray(j) ? j : (j && Array.isArray(j.p) ? j.p : null);
      return pl ? pl.length + ' Positionen' + (j && j.jahr ? ' (' + (j.art || 'Wirtschaftsplan') + ' ' + j.jahr + ')' : '') : 'andere Aufstellung'; } catch (e) { return 'andere Aufstellung'; } }
    if (!/^-?\d+([.,]\d+)?$/.test(s)) return s;
    if (it.einheit) return fmt0(parseFloat(s.replace(',', '.'))) + ' ' + it.einheit;
    if (it.kind === 'steuer') return fmt0(parseFloat(s.replace(',', '.'))) + ' € im Jahr ' + it.jahr;
    var n = parseFloat(s.replace(',', '.')), neu = String(it.value || '');
    if (/€\s*$/.test(neu) && !/€\/m²/.test(neu)) return fmt0(n) + ' €';
    if (/m²\s*$/.test(neu)) return n.toLocaleString('de-DE', { maximumFractionDigits: 2 }) + ' m²';
    if (/%\s*$/.test(neu)) return n.toLocaleString('de-DE', { maximumFractionDigits: 2 }) + ' %';
    return s;
  }
  function _abweichungen(keys) {
    var out = {};
    keys.forEach(function (id) {
      var it = _merged[id]; if (!it || it.kind === 'bool' || it.kind === 'anhaengen' || it.kind === 'merken' || it.kind === 'einheiten' || it.kind === 'modernisierung') return;   /* v3016, v3660a */
      var ist = _istText(id); if (ist === '') return;
      /* v3029-import · Sterne: bis v3028 ganz ausgenommen - eine eigene Bewertung (z. B. Bad
         „Modernisiert") wurde vom Marktbericht vorgehakt überschrieben. 0 heißt unbewertet. */
      if (it.kind === 'star') { var _s = parseInt(ist, 10) || 0; if (_s > 0 && _s !== (parseInt(it.raw, 10) || 0)) out[id] = _stufeWort(id, _s); return; }
      /* v3029-import · Die Maklerprovision steht bei jedem neuen Objekt auf der Vorgabe aus den
         Einstellungen. Das ist keine eigene Angabe - ein „provisionsfrei" im Exposé ersetzt sie
         vorgehakt, statt als Abweichung liegen zu bleiben. */
      if (id === 'makler_p') {
        try { var _IPm = window.DealPilotInvestmentProfile, _dm = _IPm && _IPm.get ? parseFloat(String(_IPm.get('maklerkosten')).replace(',', '.')) : NaN;
          var _im = (typeof parseDe === 'function') ? parseDe(ist) : parseFloat(String(ist).replace(',', '.'));
          if (isFinite(_dm) && Math.abs(_im - _dm) < 0.005) return; } catch (e) {}
      }
      var el = document.getElementById(id);
      var neu = it.raw != null ? it.raw : it.value;
      /* Schreibweisen sind keine Abweichung: „Hermannstr" = „Hermannstraße",
         „Eigentumswohnung" = „Eigentumswohnung (ETW)" (gemessen 14.10.2026
         am Hüllhorst-Gutachten: zwei Fehlalarme von fünf). */
      var nt = function (x) { return String(x == null ? '' : x).toLowerCase().replace(/stra(ss|ß)e\b/g, 'str').replace(/str\./g, 'str').replace(/[^a-z0-9äöüß]/g, ''); };
      var gleichText = function (x, y) { x = nt(x); y = nt(y); return x === y || (x.length > 3 && y.length > 3 && (x.indexOf(y) === 0 || y.indexOf(x) === 0)); };
      if (el && el.tagName === 'SELECT') { if (String(el.value) === String(neu) || gleichText(ist, it.value) || gleichText(el.value, neu)) return; }
      else {
        var a = (typeof parseDe === 'function') ? parseDe(ist) : parseFloat(ist), b = (typeof parseDe === 'function') ? parseDe(neu) : parseFloat(neu);
        var zahl = /\d/.test(ist) && /^[\s\d.,%€+-]+$/.test(ist) && /^[\s\d.,%€+-]+$/.test(String(neu));
        if (zahl ? Math.abs(a - b) < 0.005 : gleichText(ist, neu)) return;
      }
      out[id] = ist;
    });
    return out;
  }
  /* v2223 · Fotogruppen je PDF: Herkunft (Dateiname + Adresse) und ob sie zur
     gewählten Adresse passt. Ohne Fotoliste je Datei (Mitschnitt, alter Weg)
     eine Gruppe aus _importPhotos wie bisher. */
  function _fotoGruppen(konflikt) {
    var g = [], _gesp = false;
    _files.forEach(function (f) {
      if (_gesperrt(f)) { if (f.photos && f.photos.length) _gesp = true; return; }   /* v4930 · Fotos einer abgelehnten Unterlage nie anbieten */
      if (!f.photos || !f.photos.length) return;
      var a = _fileAddr(f), key = a ? _norm(a.str) + '|' + _norm(a.plz) + '|' + _norm(a.ort) : '';
      var wo = f.name + (a && a.str ? ' (' + a.str + (a.hnr ? ' ' + a.hnr : '') + ')' : '');
      /* v5600f · Marcel 01.12.2026 (Bild 1.png): der ganze Dateiname stand in der Zeile. Kurz die Art, der Name als Tooltip */
      g.push({ fotos: f.photos, wo: wo, an: !konflikt || !key || key === _addrChoice,
        kurz: f.type === 'expose' ? 'dem Exposé' : f.type === 'market' ? 'dem Marktbericht' : 'der Unterlage', adr: a && a.str ? a.str + (a.hnr ? ' ' + a.hnr : '') : '' });
    });
    if (!g.length && !_gesp && _importPhotos && _importPhotos.length) g.push({ fotos: _importPhotos.slice(0, 6), wo: 'PDF', an: true });
    return g;
  }
  function _gewaehlteFotos(ov) {
    var g = _fotoGruppen(addressOptions().length > 1), out = [];
    ov.querySelectorAll('.oabi-tbl input[data-photos="1"]:checked').forEach(function (cb) {
      var i = parseInt(cb.getAttribute('data-fotogruppe') || '0', 10);
      if (g[i]) out = out.concat(g[i].fotos);
    });
    return out.slice(0, 6);
  }
  /* ══ v3236 · IMPORT NACH DETAILGRAD ═══════════════════════════════════
     Marcel 09.11.2026: „Wenn wir PDFs importieren, sollen dort nur die Felder der
     jeweiligen Stufe gefüllt werden. Nachträglich kann man die Stufe auf Experte
     stellen, und wenn ich dann dieselben Dokumente nochmal reinlade, sollen auch die
     neuen Felder gefüllt werden."
     GEMESSEN vorher: applyMerged schrieb jede angehakte Zeile, vorgehakt war alles
     außer Abweichungen (_abweichungen) und WEG-Zeilen (nurAktiv) — unabhängig davon,
     ob das Feld im gewählten Detailgrad überhaupt zu sehen war.
     JETZT: Zeilen, deren Feld im Detailgrad ausgeblendet ist, stehen nicht in der
     Übernahme-Tabelle (also auch nicht in applyMerged), sondern als Liste darunter.
     Beim erneuten Einlesen nach höherer Stufe erscheinen sie: leere Felder vorgehakt,
     abweichende wie bisher NICHT vorgehakt (nichts wird ungefragt überschrieben).
     Ausnahmen: Rechenpflicht (detailgrad.js RECHENPFLICHT) wird übernommen und sagt
     es; WEG-Zeilen (nurAktiv), Steuer, Sonderumlage und die Auswertung bleiben, weil
     sie ohnehin nur auf Haken geschrieben werden bzw. kein Formularfeld sind.
     Nur für Dokumente (_files) — ein Sprachdiktat ist eine ausdrückliche Angabe und
     bleibt ungefiltert; der Quick-Check (_qcMode) hat keinen Detailgrad.
     Einsteiger + Mehrfamilienhaus: „Einheiten erfassen" gibt es dort nicht. Statt der
     Einheitenliste kommen ihre Summen (Wohnfläche, Wohneinheiten, Ist-Kaltmiete) als
     einfache Zeilen — wo das Dokument sie nicht schon selbst nennt. */
  function _dgEinheitenSummen(DG) {
    var it = _merged.mfh_einheiten_liste;
    if (!it || !Array.isArray(it.raw) || !it.raw.length || DG.importErlaubt('mfh_einheiten_liste')) return;
    var we = it.raw, wfl = 0, miete = 0, src = it.source || 'Unterlagen';
    we.forEach(function (e) { wfl += numDe(e.wfl) || 0; miete += numDe(e.ist) || 0; });
    var de = function (n) { return (Math.round(n * 100) / 100).toLocaleString('de-DE', { maximumFractionDigits: 2 }); };
    if (!_merged.einheiten) { addRow('einheiten', 'Wohneinheiten (Summe der Einheitenliste)', String(we.length), String(we.length), src, 'input'); if (_merged.einheiten) _merged.einheiten.dgSumme = 1; }
    if (!_merged.wfl && wfl > 0) { addRow('wfl', 'Wohnfläche (Summe der Einheitenliste)', de(wfl), String(Math.round(wfl * 100) / 100), src, 'input'); if (_merged.wfl) _merged.wfl.dgSumme = 1; }
    if (!_merged.nkm && miete > 0) { addRow('nkm', 'Nettokaltmiete / Monat (Summe der Einheitenliste)', de(miete), String(Math.round(miete * 100) / 100), src, 'input'); if (_merged.nkm) _merged.nkm.dgSumme = 1; }
  }
  function _detailgradFiltern(keys) {
    var DG = window.DpDetailgrad, aus = [];
    if (!DG || typeof DG.importErlaubt !== 'function' || _qcMode || !_files.length) return { keys: keys, html: '' };
    try { if (typeof DG.anwenden === 'function') DG.anwenden(); } catch (e) {}   /* Marken frisch, bevor gefragt wird */
    var s = DG.stufe();
    _dgEinheitenSummen(DG);
    ['einheiten', 'wfl', 'nkm'].forEach(function (id) { if (_merged[id] && _merged[id].dgSumme && keys.indexOf(id) < 0) keys.push(id); });
    var ok = keys.filter(function (id) {
      var it = _merged[id]; if (!it) return true;
      var erlaubt;
      if (it.kind === 'mv_einheit') erlaubt = s >= 2;                          /* Mietvertrag → Einheit: Einheiten-Dialog */
      else if (it.kind === 'einheiten') erlaubt = DG.importErlaubt('mfh_einheiten_liste');
      else if (it.nurAktiv || it.kind === 'merken' || it.kind === 'steuer' || it.kind === 'sonderumlage') erlaubt = true;
      else erlaubt = DG.importErlaubt(id);
      if (!erlaubt) { aus.push(id); return false; }
      var L = DG.importEbene(id), pf = DG.rechenpflicht ? DG.rechenpflicht(id) : null;
      if (pf && L != null && L > s && !it.dgPflicht) {
        it.dgPflicht = 1;
        it.herleitung = (it.herleitung ? it.herleitung + ' · ' : '') + 'In ' + DG.NAMEN[s] + ' ausgeblendet, wird trotzdem übernommen: ' + pf + '.';
      }
      return true;
    });
    if (!aus.length) return { keys: ok, html: '' };
    var stufen = {};
    aus.forEach(function (id) { var L = DG.importEbene(id); stufen[L && L > s ? L : 3] = 1; });
    var ziel = stufen[2] ? DG.NAMEN[2] + (stufen[3] ? ' bzw. ' + DG.NAMEN[3] : '') : DG.NAMEN[3];
    var html = '<div class="oabi-dg" style="margin-top:10px;padding:9px 11px;border-radius:8px;border:1px dashed rgba(42,39,39,.25);font-size:12.5px">'
      + '<b>' + aus.length + (aus.length === 1 ? ' weiterer Wert erkannt' : ' weitere Werte erkannt') + ', nicht übernommen (Detailgrad ' + escH(DG.NAMEN[s]) + ').</b> '
      + (aus.length === 1 ? 'Er gehört' : 'Sie gehören') + ' zu Feldern, die erst ab ' + escH(ziel) + ' zu sehen sind. '
      + 'Stellst du den Detailgrad in den Einstellungen höher und liest dieselben Unterlagen erneut ein, werden diese Felder gefüllt, soweit sie noch leer sind.'
      + '<div style="margin-top:4px;color:#7A7370">' + aus.map(function (id) { var it = _merged[id]; return escH(it ? it.label : id); }).join(' · ') + '</div></div>';
    return { keys: ok, html: html };
  }
  function renderMergedTable() {
    var host = $('oabi-result'); if (!host) return;
    var ab = $('oabi-apply');
    // Adress-Auswahl: bei mehreren Objekten Radio anbieten; gewählte Adresse überschreibt str/hnr/plz/ort
    var addrHtml = '', addrOpts = addressOptions();
    if (addrOpts.length > 1) {
      if (!_addrChoice || !addrOpts.some(function (o) { return o.key === _addrChoice; })) {
        var pref = addrOpts.filter(function (o) { return o.source === 'Marktbericht'; })[0] || addrOpts[0];
        _addrChoice = pref.key;
      }
      /* v2236 · erst die Werte der gewählten Adresse, dann die Adresse darüber */
      recompute();
      var ch = addrOpts.filter(function (o) { return o.key === _addrChoice; })[0];
      if (ch) {
        if (ch.str) _merged['str'] = { label: 'Straße', value: ch.str, raw: ch.str, source: ch.source, kind: 'input' };
        if (ch.hnr) _merged['hnr'] = { label: 'Hausnummer', value: ch.hnr, raw: ch.hnr, source: ch.source, kind: 'input' };
        if (ch.plz) _merged['plz'] = { label: 'PLZ', value: ch.plz, raw: ch.plz, source: ch.source, kind: 'input' };
        if (ch.ort) _merged['ort'] = { label: 'Ort', value: ch.ort, raw: ch.ort, source: ch.source, kind: 'input' };
      }
      addrHtml = '<div class="oabi-addr"><div class="oabi-addr-h">\u26A0 Unterschiedliche Adressen erkannt. Welche gilt?</div>' +
        addrOpts.map(function (o) {
          return '<label class="oabi-addr-opt"><input type="radio" name="oabi-addr" value="' + escH(o.key) + '"' + (o.key === _addrChoice ? ' checked' : '') + '> ' + escH(o.label) + ' <span class="src">(' + escH(o.source) + ')</span></label>';
        }).join('') + '<div class="oabi-addr-hinweis" style="font-size:12px;margin-top:4px;opacity:.8">Übernommen werden nur Werte aus dem Dokument der gewählten Adresse.</div></div>';
    }
    /* v3029-import · eine Zeile ohne Zielfeld wird nicht angeboten (sie konnte nie ankommen) */
    var _SONDER = { steuer: 1, anhaengen: 1, merken: 1, einheiten: 1, mv_einheit: 1, sonderumlage: 1, erhoehung: 1 /* v3982 */ };   /* v3120 · v3972: sonderumlage fehlte - die Zeilen „Sonderumlage · …“ (Schlüssel su:Jahr:Betrag, kein Formularfeld) fielen still weg (Gesamtflow 22.11.2026, Protokoll mit beschlossener Dach-Sonderumlage) */
    var keys = Object.keys(_merged).filter(function (id) {
      var it = _merged[id]; if (!it || _SONDER[it.kind] || id === 'me_modus' || id === 'mfh_wohnungen' || (_qcMode && OBJ2QC[id])) return true;
      return !!document.getElementById(id);
    });
    var _dg = _detailgradFiltern(keys); keys = _dg.keys;   /* v3236 */
    var hasPhotos = !!(_importPhotos && _importPhotos.length);
    if (!keys.length && !hasPhotos) { host.innerHTML = (_sperrHinweise.length ? _sperrHinweise.map(function (h) { return '<div class="oabi-sperre" style="margin:8px 0;padding:10px 12px;border-radius:8px;border:1px solid ' + (h.art === 'fremd' ? '#B8625C' : '#d9a441') + ';background:' + (h.art === 'fremd' ? 'rgba(184,98,92,.10)' : 'rgba(217,164,65,.12)') + ';font-size:13px"><b>' + (h.art === 'fremd' ? '⛔ Abgelehnt: ' : '⚠ ') + escH(h.name || '') + '</b><div style="margin-top:3px">' + escH(h.text) + '</div></div>'; }).join('') : '') + '<p style="color:var(--muted,#7A7370);font-style:italic;margin-top:10px">Noch keine Werte erkannt.</p>' + _dg.html + (_importHinweise.length ? '<div class="oabi-hinw" style="font-size:12.5px;margin-top:6px">' + _importHinweise.map(escH).join('<br>') + '</div>' : ''); if (ab) ab.disabled = true; return; }
    var photoRow = '';
    if (hasPhotos) {
      /* v2223 · eine Zeile je PDF. Bei einem Adresskonflikt ist nur die Zeile
         der GEWÄHLTEN Adresse vorgehakt; Dateien ohne eigene Fotoliste (alter
         Weg) laufen als eine Zeile wie bisher. */
      var gruppen = _fotoGruppen(addrOpts.length > 1);
      photoRow = gruppen.map(function (g, gi) {
        var thumbs = g.fotos.map(function (src) { return '<img src="' + src + '" alt="" style="width:30px;height:30px;object-fit:cover;border-radius:4px;margin-right:3px;vertical-align:middle">'; }).join('');
        return '<tr' + (g.an ? '' : ' class="oabi-abw"') + '><td style="width:34px"><input type="checkbox" data-photos="1" data-fotogruppe="' + gi + '"' + (g.an ? ' checked' : '') + '></td><td>\uD83D\uDDBC Bilder</td><td title="' + escH(g.wo) + '"><b>' + g.fotos.length + ' Fotos</b> aus ' + escH(g.kurz || g.wo) + ', in Objektfotos \u00fcbernehmen' + (g.an ? '' : ' <i>(andere Adresse' + (g.adr ? ': ' + escH(g.adr) : '') + ')</i>') + ' ' + thumbs + '</td><td class="src">Expos\u00e9</td>';
      }).join('</tr>') + '</tr>';
    }
    /* v2217 · Marcel 14.10.2026: „Werden Abweichungen bei PDFs gemeldet?"
       Gemessen: nein - applyMerged schrieb jeden angehakten Wert, auch über
       einen anderen, schon eingetragenen. Jetzt steht je Zeile, was im Objekt
       steht; weicht es ab, ist die Zeile markiert und NICHT vorgehakt. */
    var abw = _qcMode ? {} : _abweichungen(keys);
    /* v3951 · Paket V5: Zeilen, die von ViVi abweichen, zaehlen nicht als „weicht vom Objekt ab“ (das Objekt traegt den
       ViVi-Wert), sie haben einen eigenen Kopf. Die Anschrift bleibt in der Adress-Rueckfrage. */
    var _viviKeys = _qcMode ? [] : keys.filter(function (id) { return _merged[id] && _merged[id].viviAbw; });
    _viviKeys.forEach(function (id) { if (!/^(str|hnr|plz|ort)$/.test(id)) delete abw[id]; });
    var _viviOffen = _viviKeys.filter(function (id) { return !_merged[id].viviAbw.entschieden; }).length;
    var _hatVivi = _viviKeys.length > 0 || keys.some(function (id) { return _merged[id] && _merged[id].viviGleich; });
    var nAbw = Object.keys(abw).length;
    /* v3279 · ANDERE ADRESSE ALS IM OBJEKT (Marcel 10.11.2026: „wenn die nicht passt und vom
       Objekt abweicht, dass man es direkt nennt und fragt“). Bis v3278 war nur die Adresszeile
       nicht vorgehakt, Kaufpreis, Fläche und Miete eines fremden Dokuments blieben vorgehakt.
       Jetzt: Rückfrage wie beim ImmoMetrica-Import, bis zur Antwort ist nichts angehakt und
       Übernehmen gesperrt. Die Antwort gilt für genau diese Dokument-Adresse. */
    var _ADR = ['str', 'hnr', 'plz', 'ort'];
    var _adrAbw = _qcMode ? [] : _ADR.filter(function (id) { return abw[id] !== undefined; });
    /* v4930 · Schreibweisen wie „Str.“/„Straße“ sind keine Abweichung; was wirklich widerspricht, ist oben schon geblockt */
    if (_adrAbw.length && window.DpAdressPruefung) { var _ap = {}, _ao = {}; _ADR.forEach(function (id) { _ap[id] = _merged[id] ? String(_merged[id].value) : _istText(id); _ao[id] = _istText(id); });
      if (window.DpAdressPruefung.pruefen(_ap, _ao).urteil !== 'anders') _adrAbw = []; }
    var _adrSig = _ADR.map(function (id) { return _merged[id] ? String(_merged[id].value) : ''; }).join('|');
    /* Dokumente (Kaufvertrag, Gutachten, Mietvertrag …) tragen ihre Anschrift im Ergebnis der
       Auslese, nicht als Zeile str/plz - dieselbe Rückfrage über DokumentImport.adresseAbweichung */
    var _dokAdr = [];
    if (!_qcMode && !window.DpAdressPruefung && window.DokumentImport && typeof window.DokumentImport.adresseAbweichung === 'function') {
      _files.forEach(function (f) {
        var d = f.cache && f.cache.dokument; if (!d || !d.success) return;
        var x = window.DokumentImport.adresseAbweichung(d.extracted); if (x) _dokAdr.push({ name: f.name, dok: x.dok });
      });
    }
    _adrSig += '|' + _dokAdr.map(function (x) { return x.dok; }).join('|');
    var _adrOffen = (_adrAbw.length > 0 || _dokAdr.length > 0) && _addrOkSig !== _adrSig;
    var _adrText = function (werte) { var w = werte; return ((w.str || '') + ' ' + (w.hnr || '')).trim() + (w.plz || w.ort ? ', ' + ((w.plz || '') + ' ' + (w.ort || '')).trim() : ''); };
    var _adrObj = {}, _adrDok = {};
    _ADR.forEach(function (id) { _adrObj[id] = _istText(id); _adrDok[id] = _merged[id] ? String(_merged[id].value) : _istText(id); });
    var adrFrage = _adrOffen
      ? '<div class="oabi-adr-frage" style="margin:8px 0;padding:10px 12px;border-radius:8px;border:1px solid #B8625C;background:rgba(184,98,92,.10);font-size:13px">'
        + '<b>\u26A0 Andere Adresse als im Objekt</b>'
        + '<div style="margin-top:4px">Im Objekt: <b>' + escH(_adrText(_adrObj)) + '</b>'
        + (_adrAbw.length ? '<br>Im Dokument: <b>' + escH(_adrText(_adrDok)) + '</b>' : '')
        + _dokAdr.map(function (x) { return '<br>In ' + escH(x.name) + ': <b>' + escH(x.dok) + '</b>'; }).join('') + '</div>'
        + '<div style="margin-top:6px">Die Unterlage gehört nicht zu diesem Objekt. Nicht übernommen. Lies sie im passenden Objekt ein.</div></div>'
      : ((_adrAbw.length || _dokAdr.length) ? '<div class="oabi-abw-kopf" style="margin:8px 0;padding:8px 10px;border-radius:8px;border:1px solid rgba(42,39,39,.2);font-size:12.5px">Du hast bestätigt, dass das Dokument zu diesem Objekt gehört. Die Adresszeilen übernimmst du nur, wenn du sie anhakst.</div>' : '');
    /* v4930 · geblockte Dateien rot und vor allem anderen */
    var sperrKopf = _sperrHinweise.length ? _sperrHinweise.map(function (h) { var rot = h.art === 'fremd';
      return '<div class="oabi-sperre" style="margin:8px 0;padding:10px 12px;border-radius:8px;border:1px solid ' + (rot ? '#B8625C' : '#d9a441') + ';background:' + (rot ? 'rgba(184,98,92,.10)' : 'rgba(217,164,65,.12)') + ';font-size:13px"><b>' + (rot ? '⛔ Abgelehnt: ' : '⚠ ') + escH(h.name || '') + '</b><div style="margin-top:3px">' + escH(h.text) + '</div></div>'; }).join('') : '';
    var abwKopf = nAbw ? '<div class="oabi-abw-kopf" style="margin:8px 0;padding:8px 10px;border-radius:8px;border:1px solid #d9a441;background:rgba(217,164,65,.12);font-size:12.5px">'
      + '<b>' + nAbw + (nAbw === 1 ? ' Wert weicht' : ' Werte weichen') + ' vom Objekt ab.</b> Diese Zeilen sind nicht vorgehakt. Hak sie an, wenn das Dokument recht hat.</div>' : '';
    /* v3088a · Hinweis, wenn Zeilen aus Wirtschaftsplan/Abrechnung bewusst nicht vorgehakt sind */
    var nAktiv = keys.filter(function (id) { return _merged[id] && _merged[id].nurAktiv && !_merged[id].viviAbw && abw[id] === undefined; }).length;
    if (_viviOffen) abwKopf += '<div class="oabi-abw-kopf oabi-vivi-kopf" style="margin:8px 0;padding:8px 10px;border-radius:8px;border:1px solid #d9a441;background:rgba(217,164,65,.12);font-size:12.5px">'
      + '<b>' + _viviOffen + (_viviOffen === 1 ? ' Wert weicht' : ' Werte weichen') + ' von ViVi ab.</b> Diese Felder sind mit ViVi verknüpft und nicht vorgehakt. '
      + 'Behalte den ViVi-Wert oder nimm den Wert aus der Unterlage. Er gilt dann nur in DealPilot, an ViVi geht nichts.</div>';
    if (nAktiv) abwKopf += '<div class="oabi-abw-kopf" style="margin:8px 0;padding:8px 10px;border-radius:8px;border:1px solid rgba(42,39,39,.2);font-size:12.5px"><b>' + nAktiv + (nAktiv === 1 ? ' Wert' : ' Werte') + ' aus WEG-Unterlagen</b> (Hausgeld, Steuer, Sonderumlage) stehen hier nur zur Ansicht. Hak an, was übernommen werden soll.</div>';
    /* v3120 · erkannte Rechnungen: an den Beleg-Leser (Werbungskosten je Jahr, jede Zeile bestätigen) */
    var _rech = _files.filter(function (f) { return f.type === 'rechnung' && f.file; });
    if (_rech.length) abwKopf += '<div class="oabi-abw-kopf" style="margin:8px 0;padding:8px 10px;border-radius:8px;border:1px solid var(--wl-c9a84c,#C9A84C);background:var(--gold-bg, rgba(201,168,76,.08));font-size:12.5px">'
      + '<b>' + _rech.length + (_rech.length === 1 ? ' Rechnung/Beleg' : ' Rechnungen/Belege') + ' erkannt</b> (' + _rech.map(function (f) { return escH(f.name); }).join(', ') + '). Sie öffnen sich im Prüffenster der Belege. Dort siehst du Bild, Positionen und wohin sie übernommen werden. '
      + '<button type="button" class="oabi-btn" id="oabi-belege" style="margin-left:6px">Prüffenster öffnen</button></div>';
    /* v3202 · Exposé mit mehreren einzeln bepreisten Objekten (Portfolio/Paket) - paket-import.js */
    var _pkF = window.DpPaket ? _files.filter(function (f) { return f.type === 'expose' && f.text && window.DpPaket.erkennen(f.text) > 1; })[0] : null;
    window._dpPaketText = _pkF ? _pkF.text : null;
    var _pkHtml = _pkF ? '<div class="oabi-paket" style="margin:0 0 10px;padding:10px 12px;border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 40%, transparent);border-left:3px solid var(--wl-c9a84c,#C9A84C);background:#FBF6E9;border-radius:2px;font-size:12.5px">'
      + '<b>Dieses Exposé bietet ' + window.DpPaket.erkennen(_pkF.text) + ' Objekte einzeln an.</b> Statt eines Objekts kannst du das Paket anlegen: jedes Haus als eigenes Objekt mit seinen Einheiten, verbunden über den Paketnamen. '
      + '<button type="button" id="oabi-paket" class="oabi-btn primary" style="margin-left:6px">Als Paket anlegen</button></div>' : '';
    var _viviKopfZeile = _hatVivi ? '<tr class="oabi-vivi-thead" style="font-size:11.5px;color:#7A7370"><td></td><td>Feld</td><td>laut Unterlage</td><td>laut ViVi</td><td>Quelle</td></tr>' : '';
    host.innerHTML = _pkHtml + sperrKopf + addrHtml + adrFrage + abwKopf + '<table class="oabi-tbl"><tbody>' + _viviKopfZeile + photoRow + keys.map(function (id) {
      var it = _merged[id];
      var valCell = it.range ? ('<b class="oabi-vnum">' + escH(it.value) + '</b>' + spanToggle(id, it.range.cur)) : ('<b>' + escH(it.value) + '</b>');
      if (abw[id] !== undefined) valCell += '<div class="oabi-bisher" style="font-size:11.5px;color:#b5651d;margin-top:2px">' + escH(_bisherKopf(it)) + escH(_bisherText(it, abw[id])) + '</div>';
      /* v3951 · Paket V5: Hinweis und die zwei Knoepfe. Sie setzen nur den Haken der Zeile: angehakt heisst „aus der Unterlage“ */
      if (it.viviAbw && !_qcMode) valCell += it.viviAbw.entschieden
        ? '<div class="oabi-vivi" style="font-size:11.5px;color:#7A7370;margin-top:2px">Am ' + escH(_deDat(it.viviAbw.entschieden.am)) + ' entschieden: ViVi-Wert behalten.</div>'
        : '<div class="oabi-vivi" style="font-size:11.5px;color:#b5651d;margin-top:2px">' + escH(window.DpViviFelder ? window.DpViviFelder.HINWEIS_ABWEICHUNG : '') + '</div>'
          + '<div class="oabi-vivi-wahl" style="margin-top:4px;display:flex;gap:6px;flex-wrap:wrap"><button type="button" class="oabi-btn on" data-vivi-wahl="vivi" data-id="' + escH(id) + '">ViVi-Wert behalten</button>'
          + '<button type="button" class="oabi-btn" data-vivi-wahl="unterlage" data-id="' + escH(id) + '">Wert aus der Unterlage nehmen</button></div>';
      var viviCell = !_hatVivi ? '' : '<td class="oabi-vivi-sp">' + (it.viviAbw ? '<b style="color:#b5651d">' + escH(it.viviAbw.anzeige) + '</b>' : it.viviGleich ? '<span style="color:#3FA56C">stimmt mit ViVi überein</span>' : '') + '</td>';
      if (it.kind === 'mv_einheit' && window.DpEingang) valCell += '<div style="margin-top:4px"><select data-mv="' + escH(id) + '" style="max-width:100%;font-size:12.5px">' + window.DpEingang.mvOptionen(it.mv && it.mv.i >= 0 ? it.mv.i : -1) + '</select></div>';   /* v3120 */
      if (it.herleitung) valCell += '<div class="oabi-herl" style="font-size:11.5px;color:#7A7370;margin-top:2px;line-height:1.35">' + escH(it.herleitung) + '</div>';
      if (it.kind === 'anhaengen' && String(it.value).length > 160) valCell = valCell.replace('<b>' + escH(it.value) + '</b>', '<div style="white-space:pre-wrap;font-size:12px;max-height:120px;overflow:auto">' + escH(it.value) + '</div>');
      return '<tr' + (abw[id] !== undefined ? ' class="oabi-abw" style="background:rgba(217,164,65,.10)"' : '') + '><td style="width:34px"><input type="checkbox" data-id="' + escH(id) + '"' + ((abw[id] !== undefined || it.nurAktiv) ? '' : ' checked') + '></td><td>' + escH(it.label) + '</td><td>' + valCell + '</td>' + viviCell + '<td class="src">' + escH(it.source) + (_qcMode ? (OBJ2QC[id] ? ' <span style="color:#2A8C5A;font-weight:600">\u2192 Quick-Check</span>' : ' <span style="color:var(--wl-9a7f33, #9a7f33);font-weight:600">\u2192 Vollobjekt</span>') : '') + '</td></tr>';
    }).join('') + '</tbody></table>'
      + _dg.html   /* v3236 · was der Detailgrad zurückhält */
      + (_vergleich.length ? '<div class="oabi-vgl" style="margin-top:10px;padding:9px 11px;border-radius:8px;border:1px dashed rgba(42,39,39,.25);font-size:12.5px">'
          + '<b>Ergebnis eines fremden Gutachtens, wird nicht übernommen.</b> DealPilot rechnet selbst. Die Zahl dient dem Abgleich.'
          + _vergleich.map(function (v) { return '<div style="margin-top:4px">' + escH(v.wort) + ': <b>' + escH(v.wert) + '</b>' + (v.eigen ? ' · DealPilot: ' + escH(v.eigen) : '') + ' <span class="src">(' + escH(v.quelle) + ')</span></div>'; }).join('')
          + '</div>' : '')
      /* v3029-import · was bewusst NICHT übernommen wurde, und warum */
      + (_importHinweise.length ? '<div class="oabi-hinw" style="margin-top:10px;padding:9px 11px;border-radius:8px;border:1px solid rgba(217,164,65,.6);background:rgba(217,164,65,.08);font-size:12.5px">'
          + _importHinweise.filter(function (h, i, a) { return a.indexOf(h) === i; }).map(function (h) { return '<div style="margin-top:2px">' + escH(h) + '</div>'; }).join('') + '</div>' : '');
    _reiterEinbauen(host);   /* v3016 */
    if (ab) ab.disabled = false;
    if (_adrOffen) {   /* v3279 · Rückfrage offen: nichts angehakt, Übernehmen gesperrt */
      host.querySelectorAll('.oabi-tbl input[type="checkbox"]').forEach(function (cb) { cb.checked = false; });
      if (ab) ab.disabled = true;
      var _aj = host.querySelector('#oabi-adr-ja'), _an = host.querySelector('#oabi-adr-nein');
      if (_aj) _aj.addEventListener('click', function () { _addrOkSig = _adrSig; renderMergedTable(); });
      if (_an) _an.addEventListener('click', function () { var c = $('oabi-cancel'); if (c) c.click(); });
    }
    /* v3951 · Paket V5: „ViVi-Wert behalten“ nimmt den Haken weg, „Wert aus der Unterlage nehmen“ setzt ihn */
    host.querySelectorAll('button[data-vivi-wahl]').forEach(function (b) {
      b.addEventListener('click', function () {
        var tr = b.closest('tr'), cb = tr && tr.querySelector('input[type="checkbox"]'); if (!cb) return;
        cb.checked = b.getAttribute('data-vivi-wahl') === 'unterlage';
        tr.querySelectorAll('button[data-vivi-wahl]').forEach(function (x) { x.classList.toggle('on', x === b); });
      });
    });
    host.querySelectorAll('.oabi-tbl input[type="checkbox"][data-id]').forEach(function (cb) {
      var it = _merged[cb.getAttribute('data-id')]; if (!it || !it.viviAbw) return;
      cb.addEventListener('change', function () { var tr = cb.closest('tr'); if (tr) tr.querySelectorAll('button[data-vivi-wahl]').forEach(function (x) { x.classList.toggle('on', (x.getAttribute('data-vivi-wahl') === 'unterlage') === cb.checked); }); });
    });
    /* v3120 · Einheit gewählt = Zeile angehakt; Rechnungen an den Beleg-Leser */
    host.querySelectorAll('select[data-mv]').forEach(function (sl) {
      sl.addEventListener('change', function () { var cb = sl.closest('tr') && sl.closest('tr').querySelector('input[type="checkbox"]'); if (cb) cb.checked = sl.value !== ''; });
    });
    var _bk = host.querySelector('#oabi-belege');
    if (_bk) _bk.addEventListener('click', function () { if (window.DpEingang) window.DpEingang.belegeAuslesen(_files.filter(function (f) { return f.type === 'rechnung' && f.file; }).map(function (f) { return f.file; })); });
    // Range-Toggle-Handler
    host.querySelectorAll('.oabi-spbtn').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-id'), sp = b.getAttribute('data-sp'), it = _merged[id]; if (!it || !it.range) return;
        applySpan(it, sp);
        var tr = b.closest('tr'); var nv = tr ? tr.querySelector('.oabi-vnum') : null; if (nv) nv.textContent = it.value;
        if (tr) tr.querySelectorAll('.oabi-spbtn').forEach(function (x) { x.classList.toggle('on', x === b); });
      });
    });
    // Adress-Radio-Handler
    host.querySelectorAll('input[name="oabi-addr"]').forEach(function (r) {
      r.addEventListener('change', function () { _addrChoice = r.value; renderMergedTable(); });
    });
  }
  /* v3016 · Marcel 28.10.2026: „in dem Modal wo die ausgelesenen Sachen stehen dann Reiter rein
     der unterschiedlichen Dokumente". Reiter 1 bleibt die Übernahme-Tabelle; je PDF ein Reiter
     mit allem, was gelesen wurde; dazu die Auswertung (Risiken, These, WEG). */
  var _reiter = 'ueb';
  function _reiterEinbauen(host) {
    var U = window.DpUnterlagen; if (!U || !_files.length) return;
    var reiter = [{ id: 'ueb', label: 'Übernahme' }], panels = {};
    _files.forEach(function (f, i) {
      var id = 'f' + i, d = f.cache && f.cache[f.type], h = '', n = 0;
      if (f.status === 'gesperrt') h = '<div class="dpu-gesperrt"><b>Nicht ausgelesen.</b> ' + escH(f.name) + ' enthält persönliche Unterlagen eines Mieters (z. B. Bescheide, Zahlungsbestätigungen). Sie gehören nicht zum Objekt; gelesen wurden nur die ersten zwei Seiten, um das zu erkennen.</div>';
      else if (f.type === 'dokument' && d && d.success) {
        [d].concat(d.weitere || []).forEach(function (t, k) { n += ((t.extracted || {}).risiken || []).length; h += (k ? '<hr style="border:0;border-top:1px solid rgba(42,39,39,.12);margin:12px 0">' : '') + '<div class="dpu-h" style="margin-top:0">' + escH(t.label || 'Dokument') + '</div>' + U.dokHtml(t.extracted || {}); });
      } else if (d && f.type !== 'dokument') h = U.dokHtml(d) + (f.cache.mietliste && f.cache.mietliste.success ? '<div class="dpu-h">Mieterliste im Exposé</div>' + U.dokHtml(f.cache.mietliste.extracted || {}) : '');
      else h = '<p class="dpu-hinweis">' + escH(f.status === 'reading' ? 'wird gelesen …' : ((d && d.error) || 'Aus dieser Datei kam nichts Verwertbares.')) + '</p>';
      if (f._scan) h = '<p class="dpu-hinweis">Scan: ' + f._scan.gelesen + ' von ' + f._scan.seiten + ' Seiten gelesen' + (f._scan.gekuerzt ? ' (gekürzt)' : '') + '.</p>' + h;
      var lab = f.status === 'gesperrt' ? 'Persönlich' : (f.type === 'dokument' ? (f.dokLabel || 'Dokument') : f.type === 'market' ? 'Marktbericht' : f.type === 'rechnung' ? 'Rechnung' : 'Exposé');   /* v4200 · B6: Rechnung hiess hier Exposé */
      reiter.push({ id: id, label: lab + ' · ' + f.name.replace(/\.pdf$/i, ''), n: n });
      panels[id] = h;
    });
    if (_auswertungLaeuft || _auswertung || _auswertungFehler) {
      reiter.push({ id: 'ausw', label: 'Auswertung', n: _auswertung ? (_auswertung.risiken || []).length : 0 });
      panels.ausw = _auswertungLaeuft ? '<p class="dpu-hinweis">Alle Unterlagen werden gemeinsam ausgewertet: Risiken, WEG, Investitionsthese …</p>'
        : _auswertungFehler ? '<p class="dpu-hinweis">Auswertung nicht möglich: ' + escH(_auswertungFehler) + '</p>' : U.auswertungHtml(_auswertung);
    }
    if (!reiter.some(function (r) { return r.id === _reiter; })) _reiter = 'ueb';
    U.stil();
    var leiste = '<div class="dpu-tabs" id="oabi-reiter">' + reiter.map(function (r) {
      return '<button type="button" class="dpu-tab' + (r.id === _reiter ? ' on' : '') + '" data-reiter="' + r.id + '" title="' + escH(r.label) + '">' + escH(r.label) + (r.n ? '<span class="dpu-n">' + r.n + '</span>' : '') + '</button>';
    }).join('') + '</div>';
    var ueb = document.createElement('div'); ueb.className = 'dpu-panel'; ueb.setAttribute('data-panel', 'ueb');
    while (host.firstChild) ueb.appendChild(host.firstChild);
    host.innerHTML = leiste; host.appendChild(ueb);
    Object.keys(panels).forEach(function (id) { var p = document.createElement('div'); p.className = 'dpu-panel'; p.setAttribute('data-panel', id); p.innerHTML = panels[id]; host.appendChild(p); });
    var zeigen = function () { host.querySelectorAll('.dpu-panel').forEach(function (p) { p.style.display = p.getAttribute('data-panel') === _reiter ? '' : 'none'; }); host.querySelectorAll('.dpu-tab').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-reiter') === _reiter); }); };
    host.querySelectorAll('.dpu-tab').forEach(function (b) { b.addEventListener('click', function () { _reiter = b.getAttribute('data-reiter'); zeigen(); }); });
    zeigen();
  }
  /* ═══════════════════════════════════════════════════════════════════
     v1317 · DIE FUNKTION, DIE ES NIE GAB
     ═══════════════════════════════════════════════════════════════════
     Marcels Befund, seit Wochen und in drei Sitzungen wiederholt: „wenn
     ich Exposé und Marktbericht auswähle und Sprache, dass er die Daten
     dann ausliest … aber er dann nicht weiter zum Sprechlauf geht."

     GEMESSEN am 11.09.2026 im Browser:

       Uncaught ReferenceError: _fireOabiDone is not defined

     `_fireOabiDone()` wird an ZWEI Stellen gerufen — beim Schliessen des
     Import-Fensters (Z. 1466) und beim Übernehmen der Werte (Z. 1620) —
     und war NIRGENDWO definiert. Ein `grep` über das ganze Frontend
     findet genau diese zwei Aufrufe und keine Definition.

     WAS DAS HEISST: der Import meldet der Kette nie „fertig". Die Zeile

       await new Promise(function (res) { openCombinedImport(res); });

     in `runSelected()` wird nie aufgelöst. Die Kette bleibt beim ersten
     Schritt stehen — für immer. Sprechlauf und Marktbewertung kommen nie
     dran.

     WARUM ES SO LANGE UNSICHTBAR WAR: das Overlay wird VOR dem Aufruf
     entfernt (`ov.remove(); _fireOabiDone();`). Der Nutzer sieht also,
     wie sein Import sauber schliesst und die Werte im Formular stehen.
     Dass danach nichts mehr passiert, sieht aus wie „fertig", nicht wie
     ein Absturz. Und wer den Import EINZELN öffnet, merkt es nie: dort
     wartet niemand auf den Rückruf.

     Der v1310-Fix (zwei Fenster, eine ID) war richtig und ist nicht
     umsonst — er hat einen ZWEITEN Abbruch behoben, der darunter lag.
     Dieser hier war der erste.

     `_oabiDone` wird VOR dem Aufruf geleert: ein zweiter Aufruf — etwa
     weil `close()` nach `applyMerged()` noch einmal durchläuft — darf die
     Kette nicht ein zweites Mal weiterschieben. */
  /* v3155 · Marcel 03.11.2026: „liest die Hotelrechnung nicht ein … er graut das aus und zeigt mir nichts an".
     Gemessen: der Eingang erkannte die Rechnung, gelesen wurde sie aber erst nach einem zweiten Knopf
     („Als Werbungskosten auslesen"). Jetzt öffnet sich das Prüffenster der Belege von selbst - mit den
     Rechnungen und den Dateien, aus denen der Eingang keinen Text bekam (Kassenbon-Fotos: dort Bild +
     Warnung). Waren es nur solche Dateien, schließt der Eingang dahinter. */
  function _belegeAutomatisch() {
    if (!_eingang || !window.DpEingang || typeof window.DpEingang.belegeAuslesen !== 'function') return;
    /* v3155a · gemessen: ein Kassenbon-Foto bekam im Browser Text aus der Texterkennung, lief als „Exposé"
       durch und lieferte keinen Wert - auch das gehört ins Prüffenster (Bild + Warnung), nicht in den Eingang */
    var kand = _files.filter(function (f) {
      if (!f.file || f._anBeleg || f.userType) return false;
      return f.type === 'rechnung' || f.status === 'err' || (f.status === 'ok' && (f.type === 'expose' || f.type === 'market') && !_hatWerte(f));
    });
    if (!kand.length) return;
    kand.forEach(function (f) { f._anBeleg = true; });
    var nurBelege = _files.every(function (f) { return f._anBeleg; });
    /* v4470 · im kombinierten Fenster bleibt der Eingang offen: das Prüffenster der Belege liegt darüber, danach zeigt
       die rechte Spalte die neuen Belege (Ereignis dp:belege-geaendert aus beleg-import.js) */
    if (nurBelege && !$('oabi-r-jahre')) { var ov = $('oabi-ov'); try { if (ov) ov.remove(); } catch (e) {} _fireOabiDone(); }
    window.DpEingang.belegeAuslesen(kand.map(function (f) { return f.file; }));
  }
  function _fireOabiDone(payload) {
    var done = _oabiDone;
    _oabiDone = null;
    if (typeof done !== 'function') return;
    try { done(payload || {}); } catch (e) {
      try { console.warn('[obj-actions] onDone warf:', e); } catch (_) {}
    }
  }

  var _eingang = false;   /* v3120 */
  function openCombinedImport(onDone, opts) {
    _oabiDone = (typeof onDone === 'function') ? onDone : null;
    _qcMode = !!(opts && opts.target === 'qc');  /* v418 */
    _ergaenzen = !!(opts && opts.ergaenzen) && !!(window.DpUnterlagen && window.DpUnterlagen.laden());   /* v3017 */
    /* v3971 · Gesamtflow 22.11.2026: im Bestand (Ankauf-Stand liegt vor) ersetzte jede neue Datenaufnahme die
       Auswertung - nach dem Einlesen der Unterlagen 2025 zeigte der Jahresabgleich 2024 „Protokoll fehlt ·
       Wirtschaftsplan fehlt · Abrechnung fehlt“, obwohl sie eingelesen waren. Im Bestand wird ergänzt. */
    try { if (!_ergaenzen && !(opts && opts.target === 'qc') && window.DealPilotAnkauf && DealPilotAnkauf.vorhanden && DealPilotAnkauf.vorhanden() && window.DpUnterlagen && window.DpUnterlagen.laden()) _ergaenzen = true; } catch (e) {}
    _eingang = !!(opts && opts.eingang);   /* v3120 · ein Eingang für Belege, Unterlagen, Rechnungen (unterlagen-eingang.js) */
    _auswertung = null;
    _qcPendingMerged = {};
    _merged = {}; _files = []; _importPhotos = [];
    /* v4080 · Marcel 23.11.2026: „Belege je Jahr“ im selben Fenster wie „Belege einlesen“, als eigener Reiter */
    var _ankaufE = _eingang && !!(opts && opts.ankauf);   /* v4530f · Ankauf: Unterlagen zuerst, Rechnungen nachrangig, ohne Belege je Jahr */
    var _jr = _eingang && !_ankaufE && window.DpEingang && typeof window.DpEingang.jahresInRahmen === 'function';
    /* v4470 · Marcel 24.11.2026: „das Einlesen und das Belege je Jahr alles kombinieren … ein breites Modal, ungefähr so
       breit wie die Hilfe“. Statt zweier Reiter EIN Fenster (1180 px wie #help-modal, gemessen): links Einlesen, rechts die
       Jahre mit Aufstellung nach Anlage V und der Liste der Belege. Am Handy untereinander. */
    /* v5760 · Funktionscheck 02.12.2026: ein zweites Öffnen legte ein zweites #oabi-ov mit derselben ID darüber,
       „Schließen“ traf dann nur eines (gemessen: drei gestapelte Fenster). Ein offenes Fenster wird vorher entfernt. */
    try { document.querySelectorAll('#oabi-ov').forEach(function (x) { x.remove(); }); } catch (e) {}
    var ov = document.createElement('div'); ov.className = 'oabi-ov' + (_jr ? ' oabi-kombi' : ''); ov.id = 'oabi-ov';
    /* start-wahl-2 · Marcel 04.12.2026: „Bei dem Quick-Check mit Unterlagen … bei Exposé brauchen wir da nicht das ‚Verwalten‘ unten.“
       Im Quick-Check gibt es noch kein Objekt, dessen Ablage man verwalten könnte (die Dateien wandern erst beim Speichern als
       Objekt hinein). Das Fenster trägt dort data-ziel=qc: die Belegung steht ohne „verwalten“, die Reiter Ablage und
       Speicherort (ablage-explorer.js) kommen nicht dazu. In der Objekt-Ablage bleibt alles wie es war. */
    if (_qcMode) ov.setAttribute('data-ziel', 'qc');
    ov.innerHTML =
      '<div class="oabi-modal">' +
        '<div class="oabi-head"><span style="color:var(--gold,#C9A84C)">' + svg('upload', 22) + '</span><h3>' + (_ankaufE ? 'Unterlagen einlesen' : _eingang ? 'Belege, Unterlagen & Rechnungen einlesen' : _ergaenzen ? 'Unterlagen nachreichen' : 'Unterlagen einlesen: PDF oder Foto, Exposé, Marktbericht, Dokumente') + '</h3></div>' +
        (_jr ? '<div class="oabi-kombi-grid"><div id="oabi-r-ein" class="oabi-spalte"><div class="oabi-spalte-t">Belege und Unterlagen einlesen</div>' : '') +
        /* v4530 · im Eingang (Belege, Unterlagen, Rechnungen) ein kurzer Satz statt zweier Absätze; die übrigen Wege unverändert */
        (_ankaufE ? '<div class="oabi-sub">Mietverträge, WEG-Protokolle, Wirtschaftsplan, Jahresabrechnung und Teilungserklärung als PDF oder Foto. Die Art jeder Datei wird erkannt und ist umstellbar.' + (_ergaenzen ? ' Die bisherige Auswertung bleibt, Neues wird ergänzt.' : '') + ' Rechnungen gehen auch, gebraucht werden sie meist erst nach dem Kauf.</div>' :
        _eingang ? '<div class="oabi-sub">PDFs oder Fotos anhängen. Die Art jeder Datei wird erkannt und ist umstellbar.' + (_ergaenzen ? ' Die bisherige Auswertung bleibt, Neues wird ergänzt.' : '') + ' Übernommen wird nur, was du auswählst.</div>' + (function () { try { return window.DpViviSteuer && window.DpViviSteuer.belegeHinweis ? window.DpViviSteuer.belegeHinweis() : ''; } catch (e) { return ''; } })() :   /* v5920 · Belege führt ViVi */
        (_ergaenzen ? '<div class="oabi-sub" style="border-left:3px solid var(--gold,#C9A84C);padding-left:9px">Die bisherige Auswertung bleibt die Grundlage. Gelesen werden nur die neuen PDFs, dann wird zusammengeführt. Vor der Übernahme siehst du, was sich in Risiken, These, Hausgeld und Steuer ändert.</div>' : '') +
        '<div class="oabi-sub">Mehrere PDFs oder Fotos (JPG, PNG) gleichzeitig anhängen. Der Typ wird automatisch erkannt (inkl. OCR bei Scan-/Grafik-PDFs) und ist pro Datei umstellbar. Alle Werte werden zusammengeführt (Marktbericht führt bei Konflikt).</div>') +
        '<div class="oabi-body">' +
          '<div class="oabi-drop" id="oabi-drop">📁 PDFs oder Fotos auswählen oder hierher ziehen<br><span style="font-size:11px;color:var(--muted,#7A7370)">mehrere Dateien möglich · max 100 MB je Datei</span>' +
            '<input type="file" id="oabi-input" accept="application/pdf,.pdf,image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" multiple style="display:none"></div>' +
          '<div class="oabi-files" id="oabi-files"></div><div id="oabi-result"></div>' +
          (_eingang ? '<div id="oabi-schon"></div>' : '') +   /* v4530 · „Bereits eingelesen“ (unterlagen-eingang.js schonHtml) */
        '</div>' +
        (_jr ? '</div><div class="oabi-spalte oabi-spalte-jahre"><div class="oabi-spalte-t">Belege je Jahr</div><div class="oabi-body" id="oabi-r-jahre"></div></div></div>' : '') +
        '<div class="oabi-foot"><button type="button" class="oabi-btn" id="oabi-cancel">Schließen</button>' +
          /* v4860 · Dokumentenablage: Häkchen „Original aufbewahren“ (nur mit Plan ab Starter sichtbar, Vorgabe an) */
          '<label id="oabi-orig-w" title="Die eingelesenen Dateien bleiben verschlüsselt in „Meine Dokumente“ dieses Objekts." style="display:none;align-items:center;gap:6px;font-size:12.5px;margin-right:auto;margin-left:10px;cursor:pointer"><input type="checkbox" id="oabi-orig"> Original aufbewahren</label>' +
          '<button type="button" class="oabi-btn primary" id="oabi-apply" disabled><span style="display:inline-flex">' + svg('download', 14, '#fff') + '</span> Ausgewählte übernehmen</button></div>' +
      '</div>';
    document.body.appendChild(ov);
    try { if (window.DpAblage) window.DpAblage.stand(true).then(function (s) { var w = document.getElementById('oabi-orig-w'), c = document.getElementById('oabi-orig'); if (w && c && s && s.darf_ablegen && s.bereit !== false) { w.style.display = 'inline-flex'; c.checked = true; } /* v4910 · Belegung der Ablage neben dem Häkchen */ if (w && s && s.grenze_bytes && window.DpAblage.belegungHtml && !w.querySelector('.dp-ab-belegung')) { var bz = document.createElement('span'); bz.style.marginLeft = '8px'; bz.innerHTML = window.DpAblage.belegungHtml(s, { zeile: true, ohneLink: _qcMode }); w.appendChild(bz); } }); } catch (e) {}
    /* v1330: auch hier darf nichts dazwischenkommen - das Fenster ist
       schon weg, wenn der Rueckruf faellt. */
    /* v4470 · kein Schließen per Klick daneben, × oben und Esc schließen; läuft noch ein Lesevorgang, fragt der erste
       Druck nach (Marcel 24.11.2026: nur über Schließen oder ×). */
    var _zuFrage = null;
    function close() {
      var laeuft = _files.some(function (f) { return f.status === 'reading'; });
      if (laeuft && !_zuFrage) {
        var kb = $('oabi-cancel');
        if (kb) { kb.textContent = 'Wirklich schließen? Es wird noch gelesen'; kb.classList.add('warn'); }
        _zuFrage = setTimeout(function () { _zuFrage = null; var k2 = $('oabi-cancel'); if (k2) { k2.textContent = 'Schließen'; k2.classList.remove('warn'); } }, 4000);
        return;
      }
      if (_zuFrage) { clearTimeout(_zuFrage); _zuFrage = null; }
      try { var x = $('oabi-ov'); if (x) x.remove(); } catch (e) {}
      document.removeEventListener('keydown', _escZu);
      window.removeEventListener('dp:belege-geaendert', _jahreNeu);
      _fireOabiDone();
    }
    function _escZu(e) { if (e.key === 'Escape' && !document.getElementById('beleg-import-ov') && !document.getElementById('dp-eg-vorschau') && !document.getElementById('dp-beleg-lupe')) close(); }
    function _schonNeu() { var s = $('oabi-schon'); if (s && window.DpEingang && typeof window.DpEingang.schonHtml === 'function') try { s.innerHTML = window.DpEingang.schonHtml(); } catch (e) {} }
    function _jahreNeu() { var b = $('oabi-r-jahre'); if (b && _jr) try { window.DpEingang.jahresInRahmen(b); } catch (e) {} _schonNeu(); }
    _schonNeu();
    document.addEventListener('keydown', _escZu);
    window.addEventListener('dp:belege-geaendert', _jahreNeu);
    $('oabi-cancel').addEventListener('click', close);
    /* × oben setzt modal-boarding-skin.js (klickt „Schließen“, also dieselbe Rückfrage) */
    var drop = $('oabi-drop'), input = $('oabi-input');
    drop.addEventListener('click', function () { input.click(); });
    drop.addEventListener('dragover', function (e) { e.preventDefault(); drop.classList.add('drag'); });
    drop.addEventListener('dragleave', function () { drop.classList.remove('drag'); });
    drop.addEventListener('drop', function (e) { e.preventDefault(); drop.classList.remove('drag'); if (e.dataTransfer.files) handleFiles(e.dataTransfer.files); });
    input.addEventListener('change', function (e) { if (e.target.files) handleFiles(e.target.files); });
    $('oabi-apply').addEventListener('click', applyMerged);
    if (_jr) {
      window.DpEingang.jahresInRahmen($('oabi-r-jahre'), opts && opts.jahr);
      /* am Handy stehen die Jahre unter dem Einlesen: kam der Aufruf für „Belege je Jahr“, dorthin rollen */
      if (opts && opts.reiter === 'jahre' && window.innerWidth < 900) setTimeout(function () { try { var s = ov.querySelector('.oabi-spalte-jahre'); if (s) s.scrollIntoView({ block: 'start' }); } catch (e) {} }, 60);
    }
  }
  function setStatus(f, txt) { var st = f.row.querySelector('.oabi-st'); if (st) st.textContent = txt; }
  function renderFileRow(f) {
    f.row.innerHTML =
      '<span class="nm">' + (f.status === 'ok' ? '✓ ' : f.status === 'gesperrt' ? '⛔ ' : f.status === 'err' ? '⚠ ' : '⏳ ') + escH(f.name) + '</span>' +
      '<select ' + (f.status === 'reading' ? 'disabled' : '') + '><option value="auto"' + (f.userType ? '' : ' selected') + '>Auto</option>' +
        '<option value="market"' + (f.userType === 'market' || (!f.userType && f.type === 'market') ? ' selected' : '') + '>Marktbericht</option>' +
        '<option value="expose"' + (f.userType === 'expose' || (!f.userType && f.type === 'expose') ? ' selected' : '') + '>Exposé</option>' +
        (window.DokumentImport ? '<option value="dokument"' + (f.userType === 'dokument' || (!f.userType && f.type === 'dokument') ? ' selected' : '') + '>' + (f.dokLabel ? escH(f.dokLabel) : 'Dokument (Mietvertrag, WEG-Protokoll, Grundbuch …)') + '</option>' : '') +
        (window.DpEingang ? '<option value="rechnung"' + (f.type === 'rechnung' ? ' selected' : '') + '>Rechnung / Beleg</option>' : '') + '</select>' +
      '<span class="oabi-st">' + (f.status === 'reading' ? 'lese …' : f.status === 'gesperrt' ? 'persönlich · nicht ausgelesen' : f.status === 'err' ? (f.fehler || 'kein Text') : (f.type === 'market' ? 'Marktbericht' : f.type === 'dokument' ? escH(f.dokLabel || 'Dokument') : f.type === 'rechnung' ? 'Rechnung · Werbungskosten' : 'Exposé')) + '</span>';
    /* v3154 · Prüfansicht je Datei (Bild links, gelesene Werte rechts) und Warnung, wenn nichts kam */
    if (f.status !== 'reading' && window.DpEingang && window.DpEingang.vorschau) {
      var _leer = f.status !== 'ok' || !_hatWerte(f);
      if (_leer && f.status === 'ok') {
        var _w = document.createElement('span'); _w.className = 'oabi-nichts';
        _w.setAttribute('style', 'color:#B8625C;font-weight:600;font-size:12px;margin-left:6px');
        _w.textContent = '⚠ nichts gelesen'; _w.title = 'Aus dieser Datei kam kein Wert. Typ umstellen, schärferes Bild verwenden oder von Hand eintragen.';
        f.row.appendChild(_w);
      }
      if (f.file) {
        var _ans = document.createElement('button'); _ans.type = 'button'; _ans.className = 'oabi-einzeln';
        _ans.textContent = 'Ansehen'; _ans.title = 'Datei und gelesene Werte nebeneinander';
        _ans.addEventListener('click', function () {
          if (f.type === 'rechnung' && window.DpEingang.belegeAuslesen) { window.DpEingang.belegeAuslesen(_files.filter(function (x) { return x.type === 'rechnung' && x.file; }).map(function (x) { return x.file; })); return; }   /* v3155 */
          window.DpEingang.vorschau({ titel: f.name, datei: f.file, werte: _werteAus(f),
            warnung: f.type === 'rechnung' ? 'Rechnung: die Beträge liest der Beleg-Leser („Belege auslesen"), dort mit eigener Prüfansicht.' : (_leer ? null : '') });
        });
        f.row.appendChild(_ans);
      }
    }
    /* v3093a · N106 · Foto-Gruppe wieder auflösen */
    if (f.fotos && f.fotos.length > 1 && f.seitenTexte && f.status !== 'reading') {
      var _tr = document.createElement('button'); _tr.type = 'button'; _tr.className = 'oabi-einzeln';
      _tr.textContent = 'einzeln auswerten'; _tr.title = 'Die Fotos sind verschiedene Unterlagen: jedes Foto als eigenes Dokument auswerten (ohne neuen Lese-Abruf).';
      _tr.addEventListener('click', function () { _fotoGruppeTrennen(f); });
      f.row.appendChild(_tr);
    }
    var sel = f.row.querySelector('select');
    if (sel) sel.addEventListener('change', function () { onTypeChange(f, sel.value); });
  }
  // Typklassifizierung: 'market' | 'expose' | 'unknown' (Stichwort-Vorfilter, Rest entscheidet der Inhalt)
  /* v2218h · amtliche Dokumente erkennen: nur EINDEUTIGE Begriffe, und nie in
     einem eigenen DealPilot-Bericht (der nennt Bodenrichtwert, Restnutzungsdauer
     und Paragraphen ebenfalls). Was hier nicht sicher ist, geht den alten Weg. */
  var DOK_LEIT = ['Bestandsverzeichnis', 'Abteilung III', 'Liegenschaftskataster', 'Auflassung', 'UR-Nr',
    'Eigentümerversammlung', 'Eigentuemerversammlung', 'Verkehrswertgutachten', 'Restnutzungsdauergutachten',
    'Gutachten zur Restnutzungsdauer', 'Nutzungsdauergutachten', 'Punktrastermethode', 'Kaufpreisaufteilung',
    'Grundstücksmarktbericht', 'Bodenrichtwertauskunft',
    /* v5610dk · steht in keinem Exposé */ 'Grundbesitzabgaben', 'Grundsteuerbescheid'];
  /* v3016 · neue Arten. Diese Wörter stehen auch in Exposés („Mietvertrag liegt vor",
     „Energieausweis: Bedarf") - sie zählen deshalb nur im Kopf (erste 800 Zeichen) oder
     im Dateinamen. Ein Exposé, das als Dokument gelesen wird, verliert seine Felder. */
  var DOK_KOPF = ['Energieausweis', 'Teilungserklärung', 'Teilungserklaerung', 'Gemeinschaftsordnung', 'Aufteilungsplan', 'Mietvertrag',
    'Wohnraummietvertrag', 'Mieterliste', 'Mietaufstellung', 'Mieterübersicht', 'Mietenliste', 'Einladung zur', 'Protokoll', 'Grundbuch', 'Flurkarte', 'Liegenschaftskarte',
    /* v3017 */ 'Wirtschaftsplan', 'Hausgeldabrechnung', 'Jahresabrechnung', 'Einzelabrechnung', 'Baulastenverzeichnis', 'Baulastenauskunft',
    /* v3982 · F11 */ 'Mieterhöhungsverlangen', 'Betriebskostenabrechnung', 'Nebenkostenabrechnung', 'Heizkostenabrechnung', 'Kostenvoranschlag', 'Angebot Nr', 'Darlehensvertrag',
    /* v5210t1 · Testobjekt MFH 30.11.2026: ein Kaufvertrag ohne „UR-Nr“/„Auflassung“ im Text (Auszug) lief als Marktbericht */ 'Kaufvertrag',
    /* v5250f2 · die KfW-Kreditzusage geht an den Dokument-Leser (Darlehen II) */ 'Kreditzusage', 'Darlehenszusage',
    /* v5610dk · Marcel 01.12.2026: liefen als „Art unklar“; nur im Kopf, Exposés nennen Grundriss und Modernisierungen im Text */ 'Wohnflächenberechnung', 'Berechnung der Wohnfläche', 'Modernisierungsmaßnahmen', 'Renovierungsmaßnahmen', 'Erhaltungsmaßnahmen', 'Grundriss'];
  var DOK_NAME = /grundsteuer|grundbesitz|wohnfl|modernisier|renovier|grundriss|grundbuch|\bgb\b|teilung|weg|etv|protokoll|energie|flur|kataster|mietvertrag|mieterliste|mietaufstellung|baulast|wirtschaftsplan|hausgeld|abrechnung|mieterh|betriebskost|nebenkost|angebot|kostenvoranschlag|darlehen|kaufvertrag|kreditzusage|kfw/i;   /* v5250f2: kreditzusage|kfw */   /* v3982: mieterh|betriebskost|nebenkost|angebot|kostenvoranschlag|darlehen */   /* v3017: wirtschaftsplan|hausgeld|abrechnung */
  function istDokument(text, name) {
    var t = String(text || '');
    /* v3120 · der Schutz gilt den eigenen DealPilot-Berichten. Steht ein eindeutiger Leitbegriff am Anfang
       (gemessen: „Wohnraummietvertrag … TESTDOKUMENT für DealPilot" der Lindenallee-Verträge lief als
       Marktbericht durch), ist es ein Dokument, auch wenn „DealPilot" darin vorkommt. */
    if (/dealpilot/i.test(t) && !DOK_LEIT.concat(DOK_KOPF).some(function (w) { return t.slice(0, 200).indexOf(w) >= 0; })) return false;   /* v3120b: Titel = erste 200 Zeichen, beide Listen */
    /* Ein Exposé nennt „Energieausweis“ oft in den Eckdaten - Kaufpreis plus Provision/Exposé heisst: Exposé.
       v3016k · VOR den Leitbegriffen: gemessen 28.10. las der Import das Exposé Lindenallee als
       Energieausweis, weil es „Protokolle der Eigentümerversammlungen“ als Unterlage nennt. */
    var expo = ['kaufpreis', 'provision', 'courtage', 'exposé', 'expose'].filter(function (w) { return t.toLowerCase().indexOf(w) >= 0; }).length;
    /* v3970 · Gesamtflow 22.11.2026: „01 Expose Musterweg 7.pdf“ lief als Dokument (Kaufvertrag), weil DOK_NAME
       „weg“ in „Musterweg“ fand. Steht „Exposé“ im Dateinamen, gewinnt das Exposé. */
    if (expo >= 2 && (!DOK_NAME.test(String(name || '')) || /expos[eé]/i.test(String(name || '')))) return false;
    if (DOK_LEIT.some(function (w) { return t.indexOf(w) >= 0; })) return true;
    var kopf = t.slice(0, 800);
    return DOK_KOPF.some(function (w) { return kopf.indexOf(w) >= 0; }) || DOK_NAME.test(String(name || ''));
  }
  function classifyType(file, text) {
    var fn = (file && file.name || '').toLowerCase();
    if (/markt|verkehrswert|pricehubble|sprengnetter|gutachten|\bavm\b|bewertung|wertermittlung/.test(fn)) return 'market';
    if (/expose|exposé|immoscout|scout24|kleinanzeige/.test(fn)) return 'expose';
    if (detectMarket({ name: '' }, text)) return 'market';
    var t = (text || '').toLowerCase();
    var marketHits = ['marktwert', 'mikrolage', 'makrolage', 'mikro ', 'makro ', 'wertentwicklung', 'bodenrichtwert', 'konfidenz', 'marktmiete', '€/m²', 'spanne', 'wertsteigerung'].reduce(function (n, kw) { return n + (t.indexOf(kw) >= 0 ? 1 : 0); }, 0);
    var exposeHits = ['kaufpreis', 'courtage', 'provision', 'maklerprovision', 'objektbeschreibung', 'besichtigung', 'immobilienscout', 'provisionsfrei'].reduce(function (n, kw) { return n + (t.indexOf(kw) >= 0 ? 1 : 0); }, 0);
    if (exposeHits >= 2 && marketHits === 0) return 'expose';
    /* v4200 · B5 (Musterhof 8, 23.11.2026): ein Grundsteuerbescheid ohne ein einziges Markt- oder Exposé-Merkmal lief als
       „Marktbericht“ durch, die KI füllte Makrolage, Nachfrage und Entwicklung, die im Bescheid nicht stehen. Ohne jedes
       Merkmal keine Vermutung mehr, sondern „Art wählen“. Nie Werte, die nicht im Dokument stehen. */
    if (marketHits === 0 && exposeHits === 0) return 'unklar';
    /* v5210t1 · Testobjekt MFH 30.11.2026: eine KfW-Kreditzusage („Bereitstellungsprovision“ = 1 Exposé-Treffer, 0 Markt-Treffer)
       lief über „erst Marktbericht versuchen“ als Marktbericht durch. Die KI füllte Makro-/Mikrolage, Nachfrage und eine
       Marktpreisindikation gleich dem Kaufpreis, vorgehakt. Ohne ein einziges Markt-Merkmal im Text gibt es keinen Marktbericht,
       und ein einzelnes Exposé-Wort reicht nicht für ein Exposé: dann „Art wählen“. */
    if (marketHits === 0 && exposeHits < 2) return 'unklar';
    return 'unknown';
  }
  // Marktbericht-typische Felder im Extraktionsergebnis? (valuation-spezifisch, in Exposés nicht vorhanden)
  function hasMarketSignals(d) {
    if (!d) return false;
    var keys = ['verkehrswert', 'preis_pro_qm', 'makrolage', 'mikrolage', 'lage_einkaufen', 'lage_bildung', 'lage_gastronomie', 'lage_gesundheit', 'lage_freizeit', 'marktmiete_qm', 'marktmiete_monat', 'wertentwicklung_1jahr_pct', 'wertentwicklung_3jahre_pct', 'bevoelkerung_entwicklung', 'nachfrage', 'wertsteigerung', 'entwicklung', 'wanderungssaldo', 'markt_tage_auf_dem_markt'];
    for (var i = 0; i < keys.length; i++) { var v = d[keys[i]]; if (v != null && v !== '') return true; }
    return false;
  }
  // Typ auflösen: bei klarem Befund direkt; bei 'unknown' erst Marktbericht versuchen und per Inhalt bestätigen, sonst Exposé.
  async function resolveType(f) {
    if (f.userType) { f.type = f.userType; await ensureExtract(f); return; }
    /* v3120 · Rechnungen und Belege gehen an den Beleg-Leser (beleg-import.js, Werbungskosten je Jahr) -
       bis hier liefen sie als „Marktbericht" und dann „Exposé" durch zwei KI-Abrufe ohne Ergebnis */
    if (window.DpEingang && window.DpEingang.istRechnung(f.text, f.name)) { f.type = 'rechnung'; await ensureExtract(f); return; }
    if (window.DokumentImport && istDokument(f.text, f.name)) {
      f.type = 'dokument'; await ensureExtract(f);
      if (f.cache.dokument && f.cache.dokument.success) return;
      if (f.limit) return;   /* v3349d · beim Stundenlimit nicht noch zwei weitere Abrufe versuchen */
      /* v3972 · Gesamtflow 22.11.2026: schlug die Auslese eines klar erkannten Dokuments fehl (Abbruch, Zeitüberschreitung),
         lief es weiter als Marktbericht bzw. Exposé - „Wirtschaftsplan 2026.pdf“ brachte erfundene Lage-Werte (Makro-/Mikrolage,
         Wertsteigerung), vorgehakt. Nur die Antwort „Art unklar“ nimmt noch den alten Weg. */
      if (f.status === 'gesperrt') return;   /* persönliche Unterlagen: erkannt, bewusst nicht ausgelesen */
      if (!(f.cache.dokument && f.cache.dokument.unklar)) {
        delete f.cache.dokument; f.status = 'err'; f.fehler = f.fehler || 'nicht gelesen, bitte die Art wählen oder erneut einlesen';
        renderFileRow(f); return;
      }
      delete f.cache.dokument;        /* unklar → der alte Weg */
      var _warDok = true;
    }
    var cls = classifyType({ name: f.name }, String(f.text || '').slice(0, 12000));   /* Einordnung wie bisher auf dem Anfang */
    if (cls === 'market' || cls === 'expose') { f.type = cls; await ensureExtract(f); return; }
    /* v3975 · Gesamtflow 22.11.2026: Betriebskostenabrechnung (MFH) und Mieterhöhungsverlangen sehen nach Unterlage aus
       (Dateiname/Kopf), die Art kennt der Import aber nicht („Art unklar“). Sie liefen als Marktbericht durch, und die KI
       füllte Makro-/Mikrolage, Marktmiete 7,92 €/m² (die Miete aus dem Mieterhöhungsschreiben) und Baujahr 1970 (die
       Baualtersklasse des Mietspiegels), teils vorgehakt. Dann keine Marktbericht-Suche, sondern „Art wählen“. */
    if (_warDok || cls === 'unklar') {
      f.type = _warDok ? 'dokument' : 'unklar'; f.status = 'err'; f.fehler = 'Art unklar, bitte die Art wählen'; renderFileRow(f); return;
    }
    setStatus(f, 'Typ prüfen…');
    f.type = 'market'; await ensureExtract(f);
    if (f.limit) return;
    if (f.cache.market && hasMarketSignals(f.cache.market)) return;   // bestätigt Marktbericht
    f.type = 'expose'; await ensureExtract(f);                        // sonst Exposé
  }
  async function ensureExtract(f) {
    if (f.cache[f.type]) return;
    if (f.type === 'rechnung') { f.cache.rechnung = { beleg: true }; f.status = 'ok'; renderFileRow(f); return; }   /* v3120 */
    f.status = 'reading'; renderFileRow(f);
    try {
      if (f.type === 'dokument') {
        var _a = await window.DokumentImport.lesenText(f.text, f.name);
        f.cache.dokument = _a; f.status = (_a && _a.success) ? 'ok' : (_a && _a.gesperrt) ? 'gesperrt' : 'err';
        if (_a && _a.success) f.dokLabel = _a.label || 'Dokument';
        if (_a && !_a.success && _a.error) f.fehler = _a.unklar ? 'Art unklar' : 'nicht gelesen';
        if (_a && !_a.success && _istLimit(_a)) { f.limit = true; f.fehler = LIMIT_TEXT; }
      } else {
        f.cache[f.type] = await callExtract(f.text, f.type === 'market'); f.status = 'ok';
        /* v3016b · ein MFH-Exposé trägt oft eine Mieterliste - das Exposé-Schema kennt keine
           Einheiten. Dann dieselbe Liste zusätzlich als Mieterliste lesen (für „Einheiten erfassen"). */
        if (f.type === 'expose' && !f.cache.mietliste && window.DokumentImport && /Mieterliste|Mietaufstellung|Mieterübersicht|Mietenliste/i.test(f.text)) {
          try { var _ml = await window.DokumentImport.lesenText(f.text, f.name, 'mietaufstellung'); if (_ml && _ml.success) f.cache.mietliste = _ml; } catch (e2) {}
        }
      }
    }
    catch (e) { f.status = 'err'; if (_istLimit(e)) { f.limit = true; f.fehler = LIMIT_TEXT; delete f.cache[f.type]; } }
    renderFileRow(f);
  }
  async function onTypeChange(f, v) {
    f.userType = (v === 'auto') ? null : v;
    await resolveType(f); recompute(); renderMergedTable();
    /* v4200 · B5: von Hand auf Rechnung / Beleg gestellt, dann liest der Beleg-Leser sie gleich aus. Vorher stand sie nur
       in der Liste, und der Betrag (Grundsteuer 640 €) kam nirgends an. */
    if (v === 'rechnung' && f.file && window.DpEingang && window.DpEingang.belegeAuslesen) { try { window.DpEingang.belegeAuslesen([f.file]); } catch (e) {} }
  }
  /* v3093a · N106 · mehrere Fotos = Seiten EINES Dokuments. Jede Seite einzeln lesen (wie bisher je
     Foto ein Abruf von /ai/seiten-lesen), Text merken, zusammen einordnen. Ist eine Seite persönlich,
     bleibt das ganze Dokument gesperrt - lieber eine Unterlage zu wenig als ein Ausweis an die KI. */
  var _SEITE = function (i, n) { return '\n\n--- Seite ' + (i + 1) + ' von ' + n + ' ---\n\n'; };
  async function _fotoGruppeLesen(f) {
    var n = f.fotos.length, texte = [], persoenlich = false;
    try {
      for (var i = 0; i < n; i++) {
        var foto = f.fotos[i];
        var t = await extractTextFull(foto, function (m) { setStatus(f, 'Seite ' + (i + 1) + '/' + n + ' · ' + m); });
        if (foto._dpPersoenlich) persoenlich = true;
        texte.push(t || '');
      }
      f.seitenTexte = texte;
      f._scan = { seiten: n, gelesen: n, gekuerzt: false, foto: true };
      if (persoenlich) { f.status = 'gesperrt'; f.type = 'dokument'; renderFileRow(f); return; }
      f.text = texte.map(function (t, k) { return (k ? _SEITE(k, n) : '') + t; }).join('');
      if (f.text.replace(/\s/g, '').length < 50) { f.status = 'err'; renderFileRow(f); return; }
      await resolveType(f);
    } catch (e) { f.status = 'err'; renderFileRow(f); }
  }
  /* „einzeln auswerten": die Gruppe in ein Dokument je Foto auflösen - mit den gemerkten Seitentexten,
     ohne neuen Lese-Abruf (die Einordnung je Seite läuft neu, wie bei jeder Datei). */
  async function _fotoGruppeTrennen(f) {
    var idx = _files.indexOf(f);
    if (idx < 0 || !f.fotos || !f.seitenTexte) return;
    var vor = f.row, einzel = [];
    f.fotos.forEach(function (foto, i) {
      var row = document.createElement('div'); row.className = 'oabi-file';
      vor.parentNode.insertBefore(row, vor.nextSibling); vor = row;
      var e = { name: foto.name, file: foto, text: f.seitenTexte[i] || '', type: 'expose', userType: null, cache: {}, status: 'reading', row: row,
        _scan: { seiten: 1, gelesen: 1, gekuerzt: false, foto: true } };
      einzel.push(e);
    });
    _files.splice.apply(_files, [idx, 1].concat(einzel));
    if (f.row && f.row.parentNode) f.row.parentNode.removeChild(f.row);
    einzel.forEach(renderFileRow);
    for (var k = 0; k < einzel.length; k++) {
      var e = einzel[k];
      try {
        if (e.file._dpPersoenlich) { e.status = 'gesperrt'; e.type = 'dokument'; renderFileRow(e); continue; }
        if (e.text.replace(/\s/g, '').length < 50) { e.status = 'err'; renderFileRow(e); continue; }
        await resolveType(e);
      } catch (err) { e.status = 'err'; renderFileRow(e); }
    }
    recompute(); renderMergedTable();
    _unterlagenAuswerten();
  }
  async function handleFiles(fileList) {
    /* v3090 · Marcel 02.11.2026: „könnte ich auch Bilder bei den PDFs import reingeben?“ - Fotos von Unterlagen
       (JPG, PNG, WebP) laufen wie eine gescannte Seite: Texterkennung und Schwärzen auf dem Server. */
    var files = Array.prototype.slice.call(fileList).filter(function (f) { return (/\.pdf$/i.test(f.name) || _istFoto(f)) && f.size <= 100 * 1024 * 1024; });
    if (!files.length) { toast('Bitte PDFs oder Fotos (JPG, PNG, max 100 MB) wählen.'); return; }
    /* v5240f1 · dieselbe Datei nicht zweimal in die Liste (T2): gleicher Name, gleiche Größe und gleiches Änderungsdatum,
       gegen die Liste und innerhalb der Auswahl. Foto-Gruppen zählen je Foto. */
    var _merk = function (f) { return f.name + '|' + f.size + '|' + (f.lastModified || 0); }, _da = {}, _doppelt = [];
    (_files || []).forEach(function (x) { (x.fotos || (x.file ? [x.file] : [])).forEach(function (d) { _da[_merk(d)] = 1; }); });
    files = files.filter(function (f) { var k = _merk(f); if (_da[k]) { _doppelt.push(f.name); return false; } _da[k] = 1; return true; });
    if (_doppelt.length) toast(_doppelt.length === 1 ? '„' + _doppelt[0] + '“ ist schon in der Liste und wird nicht noch einmal gelesen.' : _doppelt.length + ' Dateien sind schon in der Liste und werden nicht noch einmal gelesen.');
    if (!files.length) return;
    var filesHost = $('oabi-files');
    /* v3052 · Marcel 30.10.2026: „schneller auswerten bei bleibender Qualität". Bis v3051 lief jede
       Datei erst ganz durch (Text, dann KI), bevor die nächste begann - zehn Unterlagen mit je
       7-17 s Auslesung warteten aufeinander. Jetzt DREI Dateien gleichzeitig: dieselben Prompts,
       dasselbe Modell, dieselbe Zahl der Abrufe (die Bremse zählt Abrufe je Stunde, nicht
       gleichzeitige). Die Zeilen werden vorab in Upload-Reihenfolge angelegt, die Liste bleibt so. */
    /* v3093a · N106 · Marcel 02.11.2026 (Browsertest): mehrere Fotos DERSELBEN Unterlage wurden je Foto
       ein eigenes „Dokument" mit Bruchstück-Text. Jetzt gilt: zwei oder mehr gleichzeitig gewählte Fotos
       sind die Seiten EINES Dokuments (Reihenfolge der Auswahl). Gelesen wird weiter je Foto - dieselbe
       Zahl der Abrufe -, die Seitentexte werden gemerkt. „einzeln auswerten" in der Zeile hebt das auf,
       ohne neuen Lese-Abruf. PDFs bleiben je Datei ein Dokument. */
    var _fotoListe = files.filter(_istFoto);
    var _fotoGruppe = _fotoListe.length >= 2 ? _fotoListe : null;
    var neu = [];
    files.forEach(function (file) {
      if (_fotoGruppe && _istFoto(file) && file !== _fotoGruppe[0]) return;   /* steckt in der Gruppe */
      var row = document.createElement('div'); row.className = 'oabi-file'; filesHost.appendChild(row);
      var f = { name: file.name, file: file, text: '', type: 'expose', userType: null, cache: {}, status: 'reading', row: row };
      if (_fotoGruppe && file === _fotoGruppe[0]) {
        f.fotos = _fotoGruppe.slice();
        f.name = 'Foto-Unterlage · ' + f.fotos.length + ' Seiten (' + f.fotos.map(function (x) { return x.name; }).join(', ') + ')';
      }
      _files.push(f); renderFileRow(f);
      neu.push(f);
    });
    async function eineDatei(f) {
      var file = f.file;
      if (f.fotos) return _fotoGruppeLesen(f);
      try {
        f.text = await extractTextFull(file, function (m) { setStatus(f, m); });
        if (file._dpScan) f._scan = file._dpScan;
        if (file._dpPersoenlich) { f.status = 'gesperrt'; f.type = 'dokument'; renderFileRow(f); return; }   /* v3016 */
        if (!f.text || f.text.replace(/\s/g, '').length < 50) { f.status = 'err'; renderFileRow(f); return; }
        await resolveType(f);
      } catch (e) { f.status = 'err'; renderFileRow(f); }
    }
    /* v3350 · Marcel 13.11.2026: das KI-Limit VOR dem Einlesen prüfen, ein paar Abrufe über der Grenze sind
       erlaubt (Backend: /ai/kontingent/reservieren, Toleranz 10). Bedarf grob: rund 1,2 Abrufe je Datei (Einordnung
       und Auslese, beim Exposé mit Mieterliste ein dritter) plus 1 für die Gesamtauswertung. Reicht das
       Kontingent nicht, wird NICHTS gelesen - lieber eine klare Meldung als ein halb gelesenes Paket. */
    if (neu.length && window.Auth && typeof window.Auth.apiCall === 'function') {
      var _bedarf = Math.ceil(neu.length * 1.2) + 1, _k = null;   /* gemessen 13.11.: 13 Lindenallee-PDFs = 15 Abrufe */
      try { _k = await window.Auth.apiCall('/ai/kontingent/reservieren', { method: 'POST', body: { anzahl: _bedarf } }); } catch (e) { _k = null; }
      if (_k && _k.ok === false) {
        var _ab = _k.frei_ab ? new Date(_k.frei_ab).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) : null;
        var _txt = 'Für ' + neu.length + ' Unterlagen braucht DealPilot rund ' + _bedarf + ' KI-Auswertungen, in dieser Stunde sind noch ' + (_k.frei || 0) + ' frei' + (_ab ? ', die nächsten ab ' + _ab + ' Uhr' : '') + '. Nichts wurde gelesen. Weniger Dateien auf einmal wählen oder später erneut einlesen.';
        neu.forEach(function (f) { f.status = 'err'; f.limit = true; f.fehler = 'nicht gelesen, KI-Kontingent reicht nicht'; renderFileRow(f); });
        try { var _h = document.createElement('div'); _h.className = 'oabi-limit-hinweis'; _h.setAttribute('style', 'margin:8px 0;padding:9px 12px;border-radius:8px;background:rgba(184,98,92,.09);border:1px solid rgba(184,98,92,.35);color:#8a3f3a;font-size:13px'); _h.textContent = _txt; filesHost.parentNode.insertBefore(_h, filesHost); } catch (e) {}
        try { toast(_txt); } catch (e) {}
        return;
      }
      if (_k && _k.ueber > 0) { try { toast('KI-Kontingent: ' + _k.ueber + ' Auswertungen über der Stundengrenze, für dieses Paket freigegeben.'); } catch (e) {} }
    }
    var naechste = 0;
    async function arbeiter() { while (naechste < neu.length) { await eineDatei(neu[naechste++]); } }
    var GLEICHZEITIG = 3, laeufer = [];
    for (var w = 0; w < Math.min(GLEICHZEITIG, neu.length); w++) laeufer.push(arbeiter());
    await Promise.all(laeufer);
    recompute(); renderMergedTable();
    try { _belegeAutomatisch(); } catch (e) {}   /* v3155 */
    _unterlagenAuswerten();   /* v3016: Risiken, These, WEG aus allen Unterlagen */
    _extractImportPhotos();  /* v402: Exposé-Bilder asynchron nachladen */
  }
  async function _extractImportPhotos() {
    if (!window.PdfImport || typeof window.PdfImport.extractImages !== 'function') { _importPhotos = []; return; }
    var expFiles = _files.filter(function (f) { return f.type === 'expose' && f.file; });
    if (!expFiles.length) { if (_importPhotos.length) { _importPhotos = []; renderMergedTable(); } return; }
    var all = [];
    for (var i = 0; i < expFiles.length && all.length < 6; i++) {
      /* v2223 · je Datei merken: bei zwei PDFs zu zwei Objekten gehören die
         Fotos zur Adresse IHRES PDFs (Marcel 14.10.2026: „die Fotos des einen
         Objektes werden nicht richtig zugeordnet … da muss auch getrennt werden") */
      try { var imgs = await window.PdfImport.extractImages(expFiles[i].file); if (imgs && imgs.length) { expFiles[i].photos = imgs.slice(0, 6 - all.length); all = all.concat(expFiles[i].photos); } } catch (e) {}
    }
    _importPhotos = all.slice(0, 6);
    renderMergedTable();
  }
  /* v1214-VBOOL2 · EINE SCHREIBLOGIK FUER BEIDE WEGE.
   *
   * Gemessen am 03.09.2026: applyMerged() hatte seit v1168 einen bool-Zweig,
   * applyQcPending() NICHT — obwohl der Kommentar darueber "gleiche
   * Schreiblogik wie applyMerged" sagt. Sie WAR gleich, bis v1168 nur die
   * eine Stelle angefasst hat.
   *
   * Die Folge im Quick-Check-Weg: ein diktiertes Haekchen faellt auf
   * setInput() durch, das `el.value` schreibt und eine Checkbox unberuehrt
   * laesst — und wird trotzdem als uebernommen GEZAEHLT. Der Nutzer liest
   * "N Werte uebernommen" und hat ein leeres Haekchen. Wieder dasselbe
   * Muster wie im Marktbericht: gemeldet wird, was nicht passiert ist.
   *
   * Rueckgabe ist die ART des Schreibens, nicht true/false — der Aufrufer
   * braucht sie, um markSvwertAvm() weiterhin NUR im Textfall zu rufen.
   * null heisst: nichts geschrieben, also auch nicht zaehlen. */
  /* v3977 · Hausgeld je Dokument: nur Einzelplan/-abrechnung der Wohnung (Gesamtwerte der Gemeinschaft passen nicht zu weg.jahre). Ist = umlagefähig + nicht
     umlagefähig + Rücklage, wenn alle drei genannt sind (so rechnet die Abrechnung das Hausgeld), sonst kosten_jahr. */
  /* v4200 · B14 · Vorschläge je Dokument für den Jahresabschluss (Jahr, Feld, Betrag; Sonderumlagen als Anteil des Objekts).
     Ein Wirtschaftsplan, zu dessen Jahr die Abrechnung vorliegt, schlägt keine Steuer vor (v3993, _hgWahl.ohneSteuer). */
  /* v4530f · Aufstellung eines WEG-Protokolls aus dem Schema (dokumentSchemas.js weg_protokoll), nur gelesene Felder, gekürzt.
     Alte Auswertungen ohne „beschluesse“ nehmen beschluesse_wichtig (nur Text). Nichts wird erfunden. */
  function _protokollAufstellung(ex) {
    if (!ex || typeof ex !== 'object') return null;
    var n = function (v) { var z = Number(v); return v != null && v !== '' && isFinite(z) ? Math.round(z) : null; };
    var t = function (v, m) { v = v == null ? '' : String(v).trim(); return v ? v.slice(0, m || 220) : ''; };
    var L = function (a) { return Array.isArray(a) ? a : []; };
    var p = {
      datum: t(ex.versammlungsdatum, 20), verwalter: t(ex.verwalter, 120),
      ruecklage: n(ex.ruecklage_stand_eur != null ? ex.ruecklage_stand_eur : ex.instandhaltungsruecklage_eur), zufuehrung: n(ex.ruecklage_zufuehrung_jahr_eur),
      hausgeld_monat: n(ex.hausgeld_monatlich_eur),
      beschluesse: L(ex.beschluesse).filter(function (b) { return b && b.titel; }).slice(0, 40).map(function (b) {
        return { top: t(b.top, 12), titel: t(b.titel), ergebnis: t(b.ergebnis, 20), betrag: n(b.betrag_eur), frist: t(b.frist, 30) }; }),
      sonderumlagen: L(ex.sonderumlagen_geplant).filter(function (s) { return s && (s.beschreibung || s.betrag_eur); }).slice(0, 20).map(function (s) {
        return { titel: t(s.beschreibung), betrag: n(s.betrag_eur), anteil: n(s.betrag_einheit_eur), jahr: n(s.jahr), faellig: t(s.faellig, 20), status: t(s.status, 20) }; }),
      massnahmen: L(ex.geplante_sanierungen).filter(function (s) { return s && s.gewerk; }).slice(0, 20).map(function (s) {
        return { titel: t(s.gewerk), jahr: n(s.jahr), betrag: n(s.kosten_geschaetzt_eur), status: t(s.status, 20) }; }),
      maengel: L(ex.maengel).map(function (s) { return t(s); }).filter(Boolean).slice(0, 15),
      streit: L(ex.rechtsstreitigkeiten).map(function (s) { return t(s); }).filter(Boolean).slice(0, 10),
      rueckstaende: t(ex.hausgeldrueckstaende), verwalterwechsel: t(ex.verwalterwechsel)
    };
    if (!p.beschluesse.length) p.beschluesse = L(ex.beschluesse_wichtig).map(function (s) { return { titel: t(s), ergebnis: '', betrag: null, top: '', frist: '' }; }).filter(function (b) { return b.titel; }).slice(0, 30);
    var leer = !p.beschluesse.length && !p.sonderumlagen.length && !p.massnahmen.length && !p.maengel.length && !p.streit.length && p.ruecklage == null && !p.rueckstaende;
    return leer ? null : p;
  }
  function _vorschlaegeFuerDok(x) {
    var D = window.DokumentImport, aus = { steuer: [], su: [] }; if (!D || !x) return aus;
    var ex = x.extracted || {}, ktx = _kontext();
    var ohne = !!(_hgWahl && (_hgWahl.ohneSteuer || []).some(function (t) { return t && t.extracted === x.extracted; }));
    if (!ohne && typeof D.steuerVorschlaege === 'function') (D.steuerVorschlaege(ex, x.typ, ktx) || []).forEach(function (s) {
      if (s && s.jahr && s.feld && s.betrag > 0) aus.steuer.push({ jahr: s.jahr, feld: s.feld, wort: s.wort, betrag: Math.round(s.betrag) });
    });
    if (typeof D.sonderumlagenAus === 'function') (D.sonderumlagenAus(ex, x.typ, ktx) || []).forEach(function (s) {
      if (s && !s.hinweis && s.jahr && s.betrag > 0) aus.su.push({ jahr: s.jahr, betrag: Math.round(s.betrag), zweck: s.zweck || 'Sonderumlage', faellig: s.faellig || '', wie: s.wie || '', gesamt: s.gesamt || null });
    });
    return aus;
  }
  function _hgWerte(ex) {
    var t = (ex && ex.einzel) || null, n = function (v) { return typeof v === 'number' && isFinite(v) ? v : null; };
    var w = {};
    if (t) {
      if (ex.einzel && n(ex.einzel.hausgeld_monat_eur) != null) w.hausgeld_monat = n(ex.einzel.hausgeld_monat_eur);
      var u = n(t.umlagefaehig_jahr_eur), nu = n(t.nicht_umlagefaehig_jahr_eur), r = n(t.ruecklage_zufuehrung_jahr_eur);
      var k = (u != null && nu != null && r != null) ? Math.round((u + nu + r) * 100) / 100 : n(t.kosten_jahr_eur);
      if (k != null && k > 0) w.kosten_jahr = k;
    }
    if (ex && n(ex.abrechnungsergebnis_eur) != null) w.ergebnis = n(ex.abrechnungsergebnis_eur);
    if (ex && n(ex.ruecklage_stand_eur) != null) w.ruecklage_stand = n(ex.ruecklage_stand_eur);
    return Object.keys(w).length ? w : null;
  }
  /* v5610f · Kernfakten eines gelesenen Dokuments als kurze Sätze (Objektwissen, KI-Prompt). Nur, was im Dokument steht. */
  function _dokFakten(typ, ex) {
    ex = ex || {}; var F = [], z = function (v) { var n = numDe(v); return (n != null && isFinite(n)) ? n : null; };
    var eur = function (v) { var n = z(v); return n == null ? null : n.toLocaleString('de-DE', { maximumFractionDigits: 2 }) + ' €'; };
    var put = function (t) { if (t) F.push(t); };
    if (typ === 'energieausweis') {
      /* Ausweisart und Wohnungszahl bewusst NICHT: am Scan-Foto eines Ausweises (MFH Wolfenbüttel) kamen „Bedarf“ statt Verbrauch
         und 8 statt 5 Wohnungen. Als „belegte Fakten“ an die KI wären das falsche Gewissheiten; die Wohnungszahl steht in Liste/Exposé. */
      put(ex.energieeffizienzklasse ? 'Effizienzklasse ' + ex.energieeffizienzklasse : '');
      put(z(ex.endenergie_kwh_m2a) != null ? 'Endenergie ' + z(ex.endenergie_kwh_m2a) + ' kWh/(m²·a)' : '');
      put(ex.wesentlicher_energietraeger ? 'Energieträger ' + ex.wesentlicher_energietraeger : '');
      put(z(ex.baujahr_waermeerzeuger) ? 'Wärmeerzeuger Baujahr ' + z(ex.baujahr_waermeerzeuger) : '');
      put(ex.gueltig_bis ? 'gültig bis ' + ex.gueltig_bis : '');
    } else if (typ === 'grundsteuerbescheid') {
      put(eur(ex.grundsteuer_jahr_eur) ? 'Grundsteuer ' + eur(ex.grundsteuer_jahr_eur) + ' im Jahr' + (z(ex.jahr) ? ' (' + z(ex.jahr) + ')' : '') : '');
      put(z(ex.hebesatz_pct) ? 'Hebesatz ' + z(ex.hebesatz_pct) + ' %' : '');
      (Array.isArray(ex.gebuehren) ? ex.gebuehren : []).slice(0, 4).forEach(function (g) { put(g && g.bezeichnung && eur(g.jahr_eur) ? g.bezeichnung + ' ' + eur(g.jahr_eur) + ' im Jahr' : ''); });
      put(eur(ex.summe_jahr_eur) ? 'Summe Abgaben ' + eur(ex.summe_jahr_eur) + ' im Jahr (umlagefähig nach § 2 BetrKV)' : '');
    } else if (typ === 'modernisierungsliste') {
      (Array.isArray(ex.massnahmen) ? ex.massnahmen : []).slice(0, 14).forEach(function (m) {
        if (!m) return; put([m.jahr, m.massnahme || m.gewerk, eur(m.kosten_eur)].filter(Boolean).join(' · '));
      });
      put(eur(ex.summe_eur) ? 'Summe der Maßnahmen ' + eur(ex.summe_eur) : '');
    } else if (typ === 'wohnflaechenberechnung') {
      put(ex.grundlage ? 'Grundlage ' + ex.grundlage : '');
      (Array.isArray(ex.einheiten) ? ex.einheiten : []).slice(0, 12).forEach(function (e) { if (e && z(e.wfl_m2)) put((e.lage || 'Einheit') + ' ' + z(e.wfl_m2) + ' m²'); });
      put(z(ex.wohnflaeche_gesamt_m2) ? 'Wohnfläche gesamt ' + z(ex.wohnflaeche_gesamt_m2) + ' m²' : '');
    } else if (typ === 'grundriss') {
      put(z(ex.zimmer_gesamt) ? z(ex.zimmer_gesamt) + ' Zimmer laut Grundriss' : '');
    } else if (typ === 'mietaufstellung') {
      put(eur(ex.summe_kaltmiete_monat_eur) ? 'Kaltmiete laut Liste ' + eur(ex.summe_kaltmiete_monat_eur) + ' im Monat' : '');
      put(z(ex.summe_wfl_m2) ? 'Wohnfläche laut Liste ' + z(ex.summe_wfl_m2) + ' m²' : '');
    }
    return F.slice(0, 16);
  }
  function _wertSchreiben(id, it) {
    /* v3660a · Modernisierung und Zustand aus dem Exposé (modernisierung-ui.js schreibt mit Herkunft) */
    if (it.kind === 'modernisierung') return (window.DpModUI && window.DpModUI.uebernehmen(it.raw, false)) ? 'text' : null;
    if (it.kind === 'zustand_abgeleitet') return (window.DpModUI && window.DpModUI.zustandUebernehmen(it.raw, 'text')) ? 'select' : null;
    /* v3016 · Unterlagen */
    if (it.kind === 'anhaengen') {
      var ta = document.getElementById(id); if (!ta) return null;
      var alt = String(ta.value || '').trim(), neu = String(it.raw || '').trim();
      /* v5610f · Block des letzten Imports ersetzen statt stapeln */
      if (it.ersetzt && alt.indexOf(it.ersetzt) >= 0) alt = alt.split(it.ersetzt).join('').replace(/(^|\n)Aus den Unterlagen:\s*(\n|$)/g, '$1').trim();
      if (!neu || alt.indexOf(neu) >= 0) { if (alt !== String(ta.value || '').trim()) { ta.value = neu && alt.indexOf(neu) < 0 ? (alt ? alt + '\n\n' + neu : neu) : alt; try { ta.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {} return 'text'; } return null; }
      ta.value = alt ? alt + '\n\n' + (id === 'risiken' ? 'Aus den Unterlagen:\n' : '') + neu : neu;
      try { ta.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {}
      return 'text';
    }
    if (it.kind === 'steuer') {   /* v3017 · v3120: mit Quelle - unterlagen-eingang.js merkt die Herkunft */
      return (typeof window.dpSteuerSetzen === 'function' && window.dpSteuerSetzen(it.jahr, it.feld, it.raw, { quelle: it.source })) ? 'text' : null;
    }
    if (it.kind === 'mv_einheit') {   /* v3120 */
      var _sl = document.querySelector('#oabi-ov select[data-mv="' + id + '"]');
      if (!_sl || _sl.value === '' || !window.DpEingang) { _importHinweise.push('Mietvertrag nicht übernommen: keine Einheit gewählt.'); return null; }
      return window.DpEingang.mvUebernehmen(parseInt(_sl.value, 10), it.raw, it.source) ? 'text' : null;
    }
    /* v3670 · Zusatzeinnahmen mit Aufteilung: die Teile setzen, ze wird ihre Summe (js/ze-aufteilung.js).
       Ohne das Modul (anderes Dokument) bleibt es bei der Summe in ze. */
    if (it.kind === 'ze_teile') {
      if (window.DpZeAufteilung && it.teile && document.getElementById('ze_stp_monat')) { window.DpZeAufteilung.setzen(it.teile); return 'text'; }
      setInput('ze', String(it.raw)); return 'text';
    }
    if (it.kind === 'erhoehung') {   /* v3982 · F11: in die Liste der Mieterhöhungen (Objekt oder Wohnung) */
      var E = window.DpErhoehungen, er = it.erh || {}; if (!E || !E.eintragAus) return null;
      var neuE = E.eintragAus({ datum: er.datum, art: er.art, von: er.von, auf: er.auf, beleg: er.beleg }); if (!neuE.eintrag) return null;
      /* v4090 · festgeschriebenes Mietjahr: nicht übernehmen, Hinweis in der Liste */
      try { var yE = parseInt(String(er.datum || '').slice(0, 4), 10), JBf = window.DpJahresbuch; if (JBf && JBf.istFest && JBf.istFest(yE, 'miete')) { _importHinweise.push('Mieterhöhung ' + (er.datum || '') + ': Miete ' + yE + ' ist festgeschrieben, nicht übernommen.'); return null; } } catch (e) {}
      var M = window._dpMfh, nrN = function (s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '').replace(/^(we|whg|wohnung)/, ''); };
      if (M && Array.isArray(M.einheiten) && M.einheiten.length) {
        var iE = -1; M.einheiten.forEach(function (e, i) { if (iE < 0 && e && er.einheit && nrN(e.nr) === nrN(er.einheit)) iE = i; });
        if (iE < 0) { _importHinweise.push('Mieterhöhung ' + (er.einheit || '') + ': keine passende Wohnung gefunden, bitte im Fenster „Einheiten erfassen" eintragen.'); return null; }
        var eu = M.einheiten[iE]; eu.erhoehungen = (Array.isArray(eu.erhoehungen) ? eu.erhoehungen : []).filter(function (y) { return y && y.datum !== er.datum; }).concat([neuE.eintrag]);
        /* v5220t1a · Testobjekt MFH 30.11.2026: die eingelesene Erhöhung (WE 1: 610 → 665 € ab 01.06.2025) stand in der Liste,
           „Letzte Erhöhung“ der Wohnung blieb aber auf 01.03.2023 - Sperrfrist und Kappung rechneten mit dem alten Datum.
           Von Hand setzt die jüngste Erhöhung das Feld (mieterhoehungen.js einheitBinden), jetzt auch beim Einlesen.
           Die Ist-Miete bleibt wie von Hand: sie wird nicht still geändert, der Hinweis nennt den Weg. */
        try {
          var aE = E.ableiten ? E.ableiten(eu.erhoehungen) : null;
          if (aE && aE.letzte) eu.mv_letzte_erhoehung = aE.letzte;
          if (aE && aE.betrag != null) eu.mv_letzte_erhoehung_betrag = String(aE.betrag).replace('.', ',');
          var _istE = parseFloat(String(eu.ist == null ? '' : eu.ist).replace(',', '.')), _heuteE = new Date().toISOString().slice(0, 10);
          if (aE && aE.miete_zuletzt > 0 && neuE.eintrag.datum <= _heuteE && isFinite(_istE) && Math.abs(_istE - aE.miete_zuletzt) >= 0.5)
            _importHinweise.push('Wohnung ' + (eu.nr || (iE + 1)) + ': die Ist-Miete steht noch auf ' + _istE.toLocaleString('de-DE') + ' €, nach der Erhöhung gelten ' + aE.miete_zuletzt.toLocaleString('de-DE') + ' €. Im Fenster „Einheiten erfassen“ bei der Wohnung eintragen.');
        } catch (eA) {}
      } else {
        var dO = window._currentObjData; if (!dO) return null;
        dO._erhoehungen = (Array.isArray(dO._erhoehungen) ? dO._erhoehungen : []).filter(function (y) { return y && y.datum !== er.datum; }).concat([neuE.eintrag]);
      }
      try { if (E.objektMount) E.objektMount(); } catch (e) {}
      try { window.dispatchEvent(new Event('dp:erhoehungen')); } catch (e) {}
      return 'text';
    }
    if (it.kind === 'sonderumlage') {   /* v3092 · N100 */
      return (window.DpSonderumlage && window.DpSonderumlage.uebernehmen(it.su)) ? 'text' : null;
    }
    if (it.kind === 'merken') {
      if (!_auswertung || !window.DpUnterlagen) return null;
      /* v3430 · Wirtschaftsplan/Abrechnung (Art „hausgeld") tragen sonst weder Art noch Jahr - der Jahresabgleich braucht beides (hausverlauf.js wegJahre) */
      var neueDoks = _unterlagenListe().map(function (x) { var ex = x.extracted || {}, o = { typ: x.typ, label: x.label, datei: x.dateiname, datum: x.datum };
        if (ex.art && typeof ex.art === 'string') o.art = ex.art; if (typeof ex.jahr === 'number' && ex.jahr > 1950 && ex.jahr < 2100) o.jahr = ex.jahr;
        /* v3977 · F1: die Zahlen des Dokuments reisen mit - der Jahresabgleich ordnet sie dem Jahr DIESES Dokuments zu (hausverlauf.js wegJahre) */
        if (x.typ === 'hausgeld') { var _w = _hgWerte(ex); if (_w) o.werte = _w; }
        /* v4530f · WEG-Protokoll: die komplette Aufstellung reist mit dem Dokument (hausverlauf.js protokolleHtml) */
        if (x.typ === 'weg_protokoll') { try { var _pa = _protokollAufstellung(ex); if (_pa) o.protokoll = _pa; } catch (_e2) {} }
        /* v4200 · B14 (Musterhof 8, 23.11.2026): die Steuer- und Sonderumlage-Vorschläge einer Abrechnung oder eines Protokolls
           stehen in der Übernahme bewusst nicht vorgehakt (v3088a, Marcel: „aktiv anstoßen“). Wer sie nicht anhakte, verlor sie:
           Erhaltung 14.000 €, Sonderumlage 15.000 €, Verwaltung je Jahr kamen nie in der Anlage V an. Jetzt reisen sie mit dem
           Dokument, und der Jahresabschluss (Schritt Steuer) bietet an, was in der Anlage V noch fehlt. */
        try { var _sv = _vorschlaegeFuerDok(x); if (_sv.steuer.length) o.steuer = _sv.steuer; if (_sv.su.length) o.su = _sv.su; } catch (_e) {}
        /* v5610f · Marcel 01.12.2026: „welche Daten gehen an die KI … das muss im Objektwissen gespeichert werden“. Bis hier
           reiste je Dokument nur Art, Name und Datum - Wärmeerzeuger 2015, 79 kWh, Maßnahmen je Jahr, Grundsteuer gingen nach
           dem Import verloren. Jetzt die Kernfakten als kurze Sätze (Pilot-Analyse, Co-Pilot, Bot lesen sie). */
        try { var _fk = _dokFakten(x.typ, ex); if (_fk.length) o.fakten = _fk; } catch (_e3) {}
        return o; });
      /* v3017 · Nachreichen: die Liste der Unterlagen wächst, die Auswertung ist schon zusammengeführt */
      var alt = _ergaenzen ? (window.DpUnterlagen.laden() || {}) : {};
      var doks = (alt.dokumente || []).filter(function (x) { return !neueDoks.some(function (n) { return n.datei && n.datei === x.datei; }); }).concat(neueDoks);
      window.DpUnterlagen.merken({ stand: new Date().toISOString(), dokumente: doks, auswertung: _auswertung });
      return 'text';
    }
    if (it.kind === 'einheiten') {
      var liste = it.raw;
      /* v4590 · Marcel 24.11.2026 (Lindenallee 14): „wenn wir das als Objekt speichern, möchte ich nicht, dass die
         Informationen verloren gehen“. Beim Speichern aus dem Quick-Check öffnete sich das Fenster „Einheiten erfassen“
         erst NACH dem Speichern, vorbefüllt mit den 8 Wohnungen samt Mietverträgen. Ohne Klick auf „Übernehmen“ gingen
         sie verloren. In der Übergabe werden sie jetzt direkt übernommen (dieselbe Funktion wie der Knopf). */
      if (_qcUebergabe && window.DpMfhEinheiten && typeof window.DpMfhEinheiten.automatisch === 'function') {
        try { if (window.DpMfhEinheiten.automatisch(liste, { aufgeteilt: !!it.teilung })) return 'text'; } catch (e) { try { console.warn('[obj-actions] Einheiten automatisch:', e); } catch (_) {} }
      }
      setTimeout(function () { try { window.DpMfhEinheiten.vorbelegen(liste); } catch (e) {} }, 350);
      return 'text';
    }
    /* v2430 · zwei Felder ohne sichtbares Formularfeld (voice-import.js):
       der Modus der Mietentwicklung (verstecktes me_modus) und die
       Wohnungsliste des MFH (geht nach _dpMfh, nicht in ein Feld). */
    if (id === 'me_modus') {
      var ME = window.MietEntwicklung, mv = String(it.raw || '').trim();
      if (ME && typeof ME.setMode === 'function' && /^(prog|detail|einheiten)$/.test(mv)) { ME.setMode(mv); return 'select'; }
      return null;
    }
    if (id === 'mfh_wohnungen') {
      var PZ = window.DpPotenzial;
      return (PZ && typeof PZ.wohnungenAusText === 'function' && PZ.wohnungenAusText(it.raw) > 0) ? 'text' : null;
    }
    if (it.kind === 'star') {
      if (it.raw > 0 && window.StarRating && typeof StarRating.setRating === 'function') {
        StarRating.setRating(id, it.raw); return 'star';
      }
      return null;
    }
    if (it.kind === 'select') {
      return setSelectSmart(id, it.raw, it.emptyOnly) ? 'select' : null;
    }
    if (it.kind === 'bool') {
      /* `change` von Hand feuern: die Rechenkette haengt an Ereignissen, und
         ein per Skript gesetztes .checked feuert keins. */
      var el = document.getElementById(id);
      if (el && el.type === 'checkbox' && !el.checked) {
        el.checked = true;
        try { el.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {}
        return 'bool';
      }
      return null;
    }
    var _ziel = document.getElementById(id);
    if (!_ziel) return null;   /* v3029-import · ohne Feld nichts geschrieben - also auch nicht zählen */
    /* v5710 · Felder von Darlehen II (KfW-Zusage, zweiter Darlehensvertrag): Darlehen II einschalten, sonst rechnet
       calc() sie nicht - gemessen im Funktionscheck 02.12.2026, die Werte standen im ausgeblendeten Block */
    if (/^d2/.test(id) && id !== 'd2_enable') { var _d2cb = document.getElementById('d2_enable'); if (_d2cb && !_d2cb.checked) { _d2cb.checked = true; try { if (typeof window.toggleD2 === 'function') window.toggleD2(); } catch (e) {} } }
    setInput(id, (_ziel && _ziel.type === 'number') ? it.raw : _deZahl(it.raw));   /* v2256 */
    /* v5710 · Auswahlfelder (Art des Darlehens) hängen an onchange (Bausparkarte, Tilgung 0) */
    if (_ziel.tagName === 'SELECT') { try { _ziel.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {} }
    return 'text';
  }

  /* ══ v2256 · DEZIMALKOMMA BEI DER UEBERNAHME ═══════════════════════════
     Marcel am 15.10.2026: „bei der Übernahme gucken, dass Punkt und Komma
     mitgegeben werden, je nachdem, was wir verwenden."
     Die Quellen (Sprach-Auslese, KI, PDF) liefern Zahlen im JSON-Format:
     3.5 statt 3,5. Im Feld stand dann der Punkt - und bei DREI Nachkomma-
     stellen las parseDe (calc.js) ihn als Tausendertrenner: 3.125 % Zins
     wurde 3125. Hier wird auf das deutsche Format gebracht:
       Zahl (typeof number) mit Nachkommastellen -> Komma
       Text "3.5" / "8.02" (ein Punkt, 1-2 Nachkommastellen) -> Komma
     Ganze Zahlen, Tausenderpunkte ("1.250"), Daten und Text bleiben. */
  function _deZahl(v) {
    if (typeof v === 'number') {
      if (!isFinite(v)) return v;
      return Number.isInteger(v) ? String(v) : String(v).replace('.', ',');
    }
    if (typeof v === 'string' && /^-?\d+\.\d{1,2}$/.test(v.trim())) return v.trim().replace('.', ',');
    return v;
  }

  /* ═══ v1330 · DER RUECKRUF MUSS IMMER FEUERN ════════════════════════
     Marcels Befund, nach v1317 immer noch: "wenn ich oben im Pre-Flight
     einmal Marktbericht/Expose auswaehle und Sprache, dass erst die PDF
     Daten eingelesen werden und dann weiter mit Sprechlauf gearbeitet
     wird."

     v1317 hat _fireOabiDone ueberhaupt erst geschaffen - der Rueckruf
     existierte nicht. Gemessen und behoben. Was danach blieb: er steht
     am ENDE einer ungeschuetzten Schreibschleife.

       ov.querySelectorAll(...).forEach(function (cb) {
         var _art = _wertSchreiben(id, it);   <- kann werfen
       });
       ...
       ov.remove(); _fireOabiDone();          <- wird dann nie erreicht

     `_wertSchreiben` ruft setSelectSmart, StarRating.setRating und
     setInput - alles ohne Schutz. OHNE PDF laeuft die Schleife nullmal
     und alles ist gut; MIT einer PDF laeuft sie ueber jedes erkannte
     Feld, und ein einziges, das wirft, laesst die Kette stehen. Genau
     der Unterschied zwischen meiner Messung und Marcels Alltag.

     Jetzt liegt der ganze Rumpf in try/finally: was beim Schreiben
     schiefgeht, kostet dieses eine Feld - nicht den Rest des Ablaufs.
     Ein Rueckruf, an dem eine Kette haengt, gehoert in ein finally. */
  /* v3154 · die gelesenen Werte einer Datei als Liste [Wort, Wert] für die Prüfansicht */
  function _werteAus(f) {
    var c = f && f.cache && f.cache[f.type], out = [];
    if (!c || f.type === 'rechnung') return out;
    var lauf = function (o, tiefe) {
      Object.keys(o || {}).forEach(function (k) {
        if (out.length >= 60 || /^(success|error|diag|hinweis|gesperrt|unklar|_.*)$/.test(k)) return;
        var v = o[k];
        if (v == null || v === '' || v === false) return;
        if (typeof v === 'object') { if (!Array.isArray(v) && tiefe < 1) lauf(v, tiefe + 1); else if (Array.isArray(v) && v.length) out.push([k.replace(/_/g, ' '), v.length + ' Einträge']); return; }
        out.push([k.replace(/_/g, ' '), String(v).slice(0, 160)]);
      });
    };
    lauf(c, 0);
    return out;
  }
  /* v3154 · hat eine Datei überhaupt einen Wert geliefert? (Warnung „nichts gelesen" im Prüf-Fenster und im Verlauf) */
  function _hatWerte(f) {
    var c = f && f.cache && f.cache[f.type];
    if (!c) return false;
    if (f.type === 'rechnung') return true;            /* geht an den Beleg-Leser, der warnt selbst */
    if (f.type === 'dokument') return !!c.success;
    return Object.keys(c).some(function (k) {
      if (/^(success|error|diag|hinweis|_.*)$/.test(k)) return false;
      var v = c[k];
      if (v == null || v === '' || v === false) return false;
      if (Array.isArray(v)) return v.length > 0;
      if (typeof v === 'object') return Object.keys(v).length > 0;
      return true;
    });
  }
  /* v3951 · Paket V5. Angehakt = „Wert aus der Unterlage nehmen“: das Feld wird in DealPilot lokal festgelegt
     (eigene Angabe, Herkunft die Unterlage), genau wie mit dem Schloss in vivi-felder.js. Nicht angehakt = „ViVi-Wert
     behalten“, gemerkt je Feld, damit dieselbe Unterlage nicht wieder fragt. Nach ViVi geht in keinem Fall etwas. */
  function _viviEntscheiden(ov) {
    var F = window.DpViviFelder; if (!F || !F.lokalFestlegen) return;
    ov.querySelectorAll('.oabi-tbl input[type="checkbox"][data-id]').forEach(function (cb) {
      var id = cb.getAttribute('data-id'), it = _merged[id]; if (!it || !it.viviAbw) return;
      if (it.kind === 'mv_einheit') {
        if (!cb.checked) return;
        var sl = document.querySelector('#oabi-ov select[data-mv="' + id + '"]'), i = sl && sl.value !== '' ? parseInt(sl.value, 10) : -1;
        if (i >= 0) F.einheitVergleich(i, _mvViviWerte(it.raw)).forEach(function (x) { F.lokalFestlegen(x.id, x.dok, it.source); });
        return;
      }
      var vid = it.viviAbw.viviId || id;
      if (cb.checked) { F.lokalFestlegen(vid, it.raw, it.source); F.entscheiden(vid, { wahl: 'unterlage', dok: it.source, dok_wert: it.viviAbw.dokWert, vivi_wert: it.viviAbw.wert }); }
      else if (!it.viviAbw.entschieden) F.entscheiden(vid, { wahl: 'vivi', dok: it.source, dok_wert: it.viviAbw.dokWert, vivi_wert: it.viviAbw.wert });
    });
  }
  function applyMerged() {
    /* v4780 · Lindenallee 14 im Quick-Check (25.11.2026): gleich nach dem letzten Haken an den Dateien übernommen, lief die
       gemeinsame Auswertung (Risiken, WEG-Protokolle, These) noch. Sie fehlte danach ganz im Objekt, und die Pilot-Analyse
       startete nicht. Jetzt wartet „Ausgewählte übernehmen“ auf die Auswertung (höchstens 3 Minuten) und übernimmt dann. */
    if (_auswertungLaeuft) {
      var _ab = $('oabi-apply');
      if (_ab && !_ab._dpWartet) {
        _ab._dpWartet = true; _ab.disabled = true; var _txt = _ab.innerHTML; _ab.textContent = 'Auswertung läuft, übernimmt gleich …';
        var _t0 = Date.now();
        (function warte() {
          if (_auswertungLaeuft && Date.now() - _t0 < 180000) { setTimeout(warte, 500); return; }
          var b2 = $('oabi-apply') || _ab; b2._dpWartet = false; _ab._dpWartet = false; b2.disabled = false; if (b2 === _ab) b2.innerHTML = _txt;
          applyMerged();
        })();
      }
      return;
    }
    var ov = $('oabi-ov'); if (!ov) return;
    if (_qcMode) { return applyMergedQc(ov); }  /* v418 */
    var n = 0, _applied = [], _san = '', _folgen = '';
    var _E = window.DpEingang && window.DpEingang.txStart ? window.DpEingang : null;   /* v3154 · Änderungen merken für „Zurücknehmen" */
    if (_E) _E.txStart();
    try {
    _viviEntscheiden(ov);   /* v3951 · Paket V5: vor dem Schreiben, damit die Sperre den Wert nicht zuruecksetzt */
    ov.querySelectorAll('.oabi-tbl input[type="checkbox"]:checked').forEach(function (cb) {
      var id = cb.getAttribute('data-id'), it = _merged[id]; if (!it) return;
      var _vor = _E ? _E.feldStand(id) : null;
      var _art = _wertSchreiben(id, it);
      if (_art && _E) { try { _E.feldGeaendert(id, _vor, it); } catch (e) {} }
      if (_art) {
        if (_art === "text" && id === "svwert" && it.source === "Marktbericht") markSvwertAvm();
        n++; _applied.push(id);
      }
    });
    try {
      var _fw = _gewaehlteFotos(ov);   /* v2223: nur angehakte Gruppen */
      if (_fw.length && typeof window.dpSetImgs === 'function') {
        var photoObjs = _fw.map(function (src, i) { return { src: src, name: 'expose_' + (i + 1) + '.jpg' }; });
        window.dpSetImgs(photoObjs); n += photoObjs.length;
      }
    } catch (e) {}
    try { if (typeof window._v236MarkQcLoaded === 'function' && _applied.length) window._v236MarkQcLoaded(_applied); } catch (e) {}
    _san = _sanNachziehen(_applied);
    _folgen = window.dpImportFolgen ? window.dpImportFolgen(_applied) : '';   /* v3029-import */
    try { if (typeof window.calc === 'function') window.calc(); } catch (e) {}
    try { if (typeof window.renderDealScore2 === 'function') window.renderDealScore2(); } catch (e) {}
    /* v3120 · Verlauf im Reiter Unterlagen & WEG: was wann eingelesen und übernommen wurde */
    try {
      var _aend = _E ? _E.txEnde() : [];
      /* v3154 · Dateien, aus denen nichts kam (Fehler, gesperrt, kein Wert): im Verlauf als Warnung */
      var _ohne = _files.filter(function (f) { return f.status !== 'ok' || f.fremd || (f.type !== 'rechnung' && !_hatWerte(f)); }).map(function (f) { return f.name + (f.fremd ? ' (andere Adresse, abgelehnt)' : ''); });   /* v4930 */
      /* v3163 · Marcel 03.11.2026: „lesen wir die nur aus und verwerfen die später … dann haben wir die Mietverträge
         nicht auf unserem Server“ - die Originale werden NICHT abgelegt (v3162 rückgebaut), nur die gelesenen Werte. */
      var _orig = _ablageHaken() ? _files.filter(function (f) { return f.status === 'ok' && f.file && !f.fremd; }) : [];   /* v4930 · fremde Unterlage nie ablegen */   /* v4860 */
      if (window.DpEingang) window.DpEingang.protokoll({
        aenderungen: _aend, nicht_gelesen: _ohne, quelle: 'Eingang',
        dokumente: _files.filter(function (f) { return f.status === 'ok' && !f.fremd; }).map(function (f) { return { name: f.name, typ: f.type === 'dokument' ? (f.dokLabel || 'Dokument') : f.type === 'rechnung' ? 'Rechnung' : f.type === 'market' ? 'Marktbericht' : 'Exposé' }; }),
        uebernommen: _applied.map(function (id) { var x = _merged[id]; return x ? (x.label + ': ' + String(x.value).slice(0, 120)) : id; })
      });
      if (_orig.length) _originaleAblegen(_orig.map(function (f) { return { file: f.file, name: f.name, type: f.type, dokLabel: f.dokLabel }; }), 'eingang');   /* v4860 */
    } catch (e) {}
    } finally {
      /* v1330: kommt IMMER - auch wenn oben ein Feld geworfen hat. */
      try { ov.remove(); } catch (e) {}
      _fireOabiDone();
    }
    toast('✓ ' + n + ' Werte aus Import übernommen' + (_san ? ' · ' + _san : '') + (_folgen ? ' · ' + _folgen : ''));
  }

  /* ══ v3029-import · WAS EINE EINGABE VON HAND AUSLOEST, MUSS AUCH DER IMPORT AUSLOESEN ══
     Der Import schreibt per Skript und feuert nur „input". Drei Vorgaben hingen aber an
     echten Eingaben: Grunderwerbsteuer nach PLZ (grest-plz-lookup.js hört auf change/blur),
     Eigenkapital- und Mietausfall-Vorgabe (investment-profile.js nachziehen, nur bei
     isTrusted). Ein per Exposé angelegtes Objekt hatte so 0 € Eigenkapital, 0 € Mietausfall
     und die Grunderwerbsteuer des Profil-Bundeslands. Dazu der lineare AfA-Satz nach
     Baujahr (§ 7 Abs. 4 Satz 1 Nr. 2 EStG), den bisher nur die geführte Eingabe setzte.
     Alles nur in LEERE bzw. unveränderte Vorgabe-Felder; die Rückgabe nennt, was geschah.
     Auch pdf-import.js und mfh-einheiten.js rufen das. */
  window.dpImportFolgen = function (applied) {
    var teile = [], hat = function (id) { return (applied || []).indexOf(id) >= 0; };
    try {
      if (hat('plz')) { var pz = $('plz'); if (pz) pz.dispatchEvent(new Event('change', { bubbles: true })); }
    } catch (e) {}
    try {
      var IP = window.DealPilotInvestmentProfile;
      if (IP && typeof IP.nachziehen === 'function') {
        var g = [];
        if (hat('kp')) g = g.concat(IP.nachziehen('kp') || []);
        if (hat('nkm')) g = g.concat(IP.nachziehen('nkm') || []);
        if (g.indexOf('ek') >= 0) teile.push('Eigenkapital nach Vorgabe');
        if (g.indexOf('mietausfall') >= 0) teile.push('Mietausfall nach Vorgabe');
      }
    } catch (e) {}
    try { if (hat('baujahr')) { var a = window.dpAfaNachBaujahr && window.dpAfaNachBaujahr(); if (a) teile.push(a); } } catch (e) {}
    /* v3720 · Mieterhöhung und Zielbild (Reiter Miete) steht seit v3710 hinter dem Haken
       „Zielbild festlegen" (#zb_aktiv). Gemessen 18.11.2026: die geführte Eingabe (Experte)
       übernahm Soll-, Zielmiete und „wann" - der Haken blieb aus, #zb-inhalt verborgen, die
       Angaben rechneten unsichtbar. Beim Laden setzt potenzial.js zbSchalter() den Haken
       ohnehin, sobald etwas erfasst ist; ein Import tut jetzt dasselbe sofort. */
    try {
      var zbNeu = (applied || []).some(function (id) { return /^(zb_|ms_)/.test(String(id)) && id !== 'zb_aktiv'; });
      var zbCb = $('zb_aktiv');
      if (zbNeu && zbCb && !zbCb.checked) {
        zbCb.checked = true;
        zbCb.dispatchEvent(new Event('change', { bubbles: true }));
        teile.push('Zielbild eingeschaltet');
      }
    } catch (e) {}
    return teile.join(' · ');
  };
  /* Linearer AfA-Satz nach Fertigstellung (= Baujahr). Nur wenn der Satz nicht von Hand gewählt
     wurde und einer der drei linearen Regelsätze (oder leer) ist - degressiv/eigen bleibt. */
  window.dpAfaNachBaujahr = function () {
    var sel = $('afa_satz'), bj = parseInt(String(($('baujahr') || {}).value || '').replace(/\D/g, ''), 10);
    if (!sel || !bj || !window.Afa || typeof window.Afa.linearNachFertigstellung !== 'function') return '';
    if (sel.dataset.userEdited === '1') return '';
    if (['', '2.0', '2.5', '3.0'].indexOf(String(sel.value)) < 0) return '';
    var lin = window.Afa.linearNachFertigstellung(bj); if (!lin || lin.wert === sel.value) return '';
    sel.value = lin.wert;
    try { sel.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {}
    return 'AfA ' + lin.wert.replace('.', ',') + ' % (Baujahr ' + bj + ')';
  };
  /* Von Hand gewählter AfA-Satz bleibt stehen; ein von Hand geändertes Baujahr zieht ihn nach */
  document.addEventListener('change', function (ev) {
    var t = ev.target; if (!ev.isTrusted || !t) return;
    if (t.id === 'afa_satz') t.dataset.userEdited = '1';
    if (t.id === 'baujahr') { try { var r = window.dpAfaNachBaujahr(); if (r) toast(r + ' gesetzt'); } catch (e) {} }
  }, true);

  /* ── v1231 · Der diktierte Sanierungsbedarf muss ankommen ───────────────
     Die acht Gewerke (fesh_*) sind seit v1231 diktierbar, aber ihre Werte
     werden NICHT gespeichert — im Datensatz steht nur `san`, die Summe. Ein
     diktiertes „Dach fuenfzehntausend" waere also beim naechsten Laden weg,
     und bis dahin unsichtbar, weil der Block hinter einem Schalter liegt.

     Drei Dinge, in dieser Reihenfolge:
       1. Den Schalter „Sanierungsbedarf einschaetzen" aufmachen.
       2. updateFESH() rechnen lassen (die Summe steht sonst nicht).
       3. Die Summe nach `san` uebernehmen — aber NUR, wenn `san` leer ist.

     Punkt 3 ist die eigentliche Entscheidung. applyFESHToSanierung() ist im
     Haus ein AUSDRUECKLICHER Knopf; ihn hier still zu druecken wuerde einen
     von Hand getippten Betrag ueberschreiben. Steht dort schon etwas, bleibt
     es stehen und der Nutzer wird darauf hingewiesen. */
  function _sanNachziehen(applied) {
    try {
      var betroffen = (applied || []).filter(function (id) { return /^fesh_/.test(id); });
      if (!betroffen.length) return '';

      var tog = document.getElementById('sanbedarf_toggle');
      if (tog && !tog.checked) { tog.click(); }
      if (typeof window.updateFESH === 'function') { try { window.updateFESH(); } catch (e) {} }

      /* Ein Gewerk zaehlt nur mit Haekchen — genau wie im Knopf. Ohne
         Haekchen wuerde applyFESHToSanierung() eine Warnung tuten, die hier
         niemand erwartet. */
      var angehakt = ['f', 'e', 's', 'h', 'd', 'b', 'k', 'o'].some(function (a) {
        var cb = document.getElementById('fesh_' + a); return cb && cb.checked;
      });
      if (!angehakt) return 'Sanierungsbereiche gesetzt';

      /* v1227b-Lehre: die Summe wird NICHT nachgerechnet. applyFESHToSanierung()
         bildet sie bereits, und eine zweite Rechnung waere eine zweite
         Wahrheit. Gelesen wird hinterher, was im Feld steht. */
      var sanEl = document.getElementById('san');
      if (sanEl && String(sanEl.value || '').trim() !== '') {
        return 'Sanierungsbereiche erkannt — Sanierungskosten blieben unverändert';
      }
      if (typeof window.applyFESHToSanierung !== 'function') return 'Sanierungsbereiche gesetzt';
      window.applyFESHToSanierung();
      var neu = sanEl ? String(sanEl.value || '').trim() : '';
      return neu ? ('Sanierungskosten ' + neu + ' € übernommen') : 'Sanierungsbereiche gesetzt';
    } catch (e) { return ''; }
  }

  // v418: QC-Modus — angehakte Zeilen splitten. Bucket A (qc_-Feld) -> zurueck an
  // den iframe (qcData). Bucket B+C (kein qc_-Feld) -> _qcPendingMerged stashen +
  // pendingList melden (Anzeige im Save-Transfer-Modal). Schreibt NICHTS in Objektfelder.
  function applyMergedQc(ov) {
    var qcData = {}, pendingList = [];
    ov.querySelectorAll('.oabi-tbl input[type="checkbox"]:checked').forEach(function (cb) {
      var id = cb.getAttribute('data-id'); if (!id) return;
      var it = _merged[id]; if (!it) return;
      var q = OBJ2QC[id];
      if (q) { qcData[q] = it.raw; }
      else {
        _qcPendingMerged[id] = it;
        pendingList.push({ key: id, label: it.label, value: it.value, target: id, source: it.source });
      }
    });
    /* v3349 · Marcel 13.11.2026: „im Quickboarding nur mit den Werten rechnen, die wir brauchen, beim
       Speichern aber alle Werte behalten“. Bis hier fielen nicht angehakte Zeilen still weg - beim
       Lindenallee-Paket Hausgeld, WEG-Rücklage und die Steuerwerte aus dem Wirtschaftsplan (die sind
       nach v3088a nie vorgehakt). Jetzt gehen sie mit ins Speichern-Fenster, dort NICHT angehakt
       (aus: true) - übernommen werden sie weiterhin nur auf ausdrücklichen Haken. */
    ov.querySelectorAll('.oabi-tbl input[type="checkbox"]:not(:checked)').forEach(function (cb) {
      var id = cb.getAttribute('data-id'); if (!id) return;
      var it = _merged[id]; if (!it || _qcPendingMerged[id]) return;
      if (OBJ2QC[id] && !it.nurAktiv) return;   /* ein abgewähltes Quick-Check-Feld bleibt abgewählt; Hausgeld aus dem Wirtschaftsplan geht mit */
      var kopie = {}; Object.keys(it).forEach(function (k) { kopie[k] = it[k]; }); kopie._aus = true;
      _qcPendingMerged[id] = kopie;
      pendingList.push({ key: id, label: it.label, value: it.value, target: id, source: it.source, aus: true });
    });
    /* v5710 · Funktionscheck 02.12.2026: zwei Darlehen (Tilgungsaussetzung 250.000 € zu 3,95 % plus Annuität 900.000 € zu
       3,75 %/2 %). Der Quick-Check kennt EINEN Zins und EINE Tilgung und bekam die der Aussetzung (Tilgung 0). Jetzt das
       nach Summen gewogene Mittel; bei der Tilgungsaussetzung zählt die Bausparrate als Tilgung (Sparrate × 12 / Summe),
       sonst fehlte sie im Cashflow ganz. Das Objekt behält beide Darlehen einzeln. */
    try {
      var _s1 = _merged.d1 ? numDe(_merged.d1.raw) : null, _s2 = _merged.d2 ? numDe(_merged.d2.raw) : null;
      var _z1 = _merged.d1z ? numDe(_merged.d1z.raw) : null, _z2 = _merged.d2z ? numDe(_merged.d2z.raw) : null;
      if (_s1 > 0 && _s2 > 0 && _z1 != null && _z2 != null) {
        var _t1 = _merged.d1t ? (numDe(_merged.d1t.raw) || 0) : 0, _t2 = _merged.d2t ? (numDe(_merged.d2t.raw) || 0) : 0;
        var _sr = _merged.bspar_rate ? numDe(_merged.bspar_rate.raw) : null;
        if (_merged.d1_type && _merged.d1_type.raw === 'tilgungsaussetzung' && _sr > 0) _t1 = _sr * 12 / _s1 * 100;
        var _k2 = function (x) { return String(Math.round(x * 100) / 100).replace('.', ','); };
        qcData.qc_zins = _k2((_s1 * _z1 + _s2 * _z2) / (_s1 + _s2));
        qcData.qc_tilg = _k2((_s1 * _t1 + _s2 * _t2) / (_s1 + _s2));
        /* v5710c · gemessen: beim Speichern schrieb der Quick-Check sein Mittel (3,79 %) zurück nach Darlehen I (Zins 3,95 %).
           Zins und Tilgung von Darlehen I gehen deshalb als eigene Zeilen mit; sie kommen nach dem Quick-Check-Stand. */
        ['d1z', 'd1t'].forEach(function (k) { var it = _merged[k]; if (!it) return; _qcPendingMerged[k] = it; pendingList.push({ key: k, label: 'Darlehen I: ' + it.label, value: it.value, target: k, source: it.source }); });
      }
    } catch (_dE) {}
    /* v506-qc-derive: QC-spezifische Umrechnungen */
    try {
      // Hausgeld: qc_hg verlangt GESAMT (Label 'Hausgeld / Monat inkl. ...'),
      // Quelle liefert hg_ul/hg_nul getrennt -> Summe + Split-Prozent.
      var _hgU = _merged['hg_ul'], _hgN = _merged['hg_nul'];
      var _hgUOn = _hgU && ov.querySelector('.oabi-tbl input[data-id="hg_ul"]:checked');
      var _hgNOn = _hgN && ov.querySelector('.oabi-tbl input[data-id="hg_nul"]:checked');
      if (_hgUOn || _hgNOn) {
        var _u = _hgUOn ? (numDe(_hgU.raw) || 0) : 0;
        var _n = _hgNOn ? (numDe(_hgN.raw) || 0) : 0;
        /* v3029-import · hg_ul/hg_nul sind in _merged IMMER €/Jahr (wie ihr Formularfeld und
           wie die Sprach-KI sie liefert: voice-import.js HINTS „pro Jahr"), qc_hg ist €/Monat.
           Bis v3028 ging der Jahreswert ungeteilt ins Monatsfeld - diktierte 250 €/Monat
           standen dort als 3.000. Eine Vorgabe-Aufteilung (Exposé) überschreibt nicht den
           Split-Regler des Quick-Checks. */
        var _ges = (_u + _n) / 12;
        if (_ges > 0) {
          qcData['qc_hg'] = String(Math.round(_ges));
          var _hgVorg = (_hgU && _hgU.hgVorgabe) || (_hgN && _hgN.hgVorgabe);
          if (_n > 0 && !_hgVorg) qcData['qc_hg_split'] = String(Math.round(_n / (_u + _n) * 10000) / 100).replace('.', ',');   /* v3352a · v3985 F16: zwei Nachkommastellen (1.740/1.440 kam als 1.739/1.441 zurück) */
          delete _qcPendingMerged['hg_nul'];
          pendingList = pendingList.filter(function (x) { return x.key !== 'hg_nul'; });
        }
      }
      // Mieten: bei Einzelposten geht die Kaltmiete als GRUNDmiete rein,
      // qc_nkm summiert das iframe selbst (mieteAddUp im Result-Handler).
      if ((qcData['qc_nkm_stp'] != null || qcData['qc_nkm_kueche'] != null || qcData['qc_nkm_sonst'] != null) && qcData['qc_nkm'] != null) {
        qcData['qc_nkm_grund'] = qcData['qc_nkm'];
        delete qcData['qc_nkm'];
      }
    } catch (e) {}
    var photos = [];
    try {
      photos = _gewaehlteFotos(ov);   /* v2223: nur angehakte Gruppen */
    } catch (e) {}
    /* v4700 · Verlauf für Haus & Unterlagen: Dateien und die im Quick-Check angehakten Werte merken, damit
       applyQcPending beim Speichern als Objekt je Datei einen Eintrag schreibt. Bis v4690 blieb _dok_eingang
       bei einem Objekt aus dem Quick-Check leer (gemessen an Lindenallee 14, 13 Unterlagen, 0 Einträge). */
    try {
      var _qcItems = [];
      ov.querySelectorAll('.oabi-tbl input[type="checkbox"]:checked').forEach(function (cb) {
        var id = cb.getAttribute('data-id'), it = id && _merged[id];
        if (it && OBJ2QC[id]) _qcItems.push({ label: it.label, value: it.value, source: it.source });
      });
      _qcEingang = {
        dateien: _files.filter(function (f) { return f.status === 'ok'; }).map(function (f) { return { name: f.name, typ: _dateiTyp(f), art: f.type, file: f.file, dokLabel: f.dokLabel }; }),
        original: _ablageHaken(),   /* v4860 */
        nicht: _files.filter(function (f) { return f.status !== 'ok'; }).map(function (f) { return f.name; }),
        liste: _unterlagenListe().map(function (u) { return { label: u.label, datei: u.dateiname }; }),
        qcItems: _qcItems
      };
    } catch (e) { _qcEingang = null; }
    var done = _oabiDone; _oabiDone = null;
    ov.remove();
    /* v7330 · Mieterliste des Imports: nur zum Rechnen an den Quick-Check (Leerstand getrennt, Mietleiter im Backend), gespeichert
       wird sie wie bisher erst über „Einheiten erfassen“ im Objekt */
    var _einhQc = null;
    try { var _wl = _merged.mfh_einheiten_liste; if (_wl && Array.isArray(_wl.raw) && _wl.raw.length) _einhQc = _wl.raw.map(function (e) { var o = {}; ['nr', 'lage', 'art', 'wfl', 'ist', 'status', 'mv_art', 'mv_beginn', 'mv_letzte_erhoehung', 'mv_letzte_erhoehung_betrag', 'mv_naechste_anpassung'].forEach(function (k) { if (e && e[k] != null && e[k] !== '') o[k] = e[k]; }); return o; }); } catch (_eq) { _einhQc = null; }
    if (typeof done === 'function') { try { done({ qcData: qcData, pendingList: pendingList, photos: photos, einheiten: _einhQc }); } catch (e) {} }
  }
  var _qcEingang = null;
  /* v4860 · Dokumentenablage (Marcel 25.11.2026): Originale verschlüsselt ablegen und an den Verlauf hängen.
     Ohne gespeichertes Objekt wartet die Ablage bis zu 30 s auf die Objektkennung (Quick-Check-Übergabe speichert gleich danach). */
  function _ablageHaken() { var c = document.getElementById('oabi-orig'), w = document.getElementById('oabi-orig-w'); return !!(c && w && w.style.display !== 'none' && c.checked); }
  function _originaleAblegen(dateien, quelle) {
    if (!window.DpAblage || !dateien || !dateien.length) return;
    var t0 = Date.now();
    (function warte() {
      var o = window._currentObjKey;
      if (!o) { if (Date.now() - t0 < 30000) return setTimeout(warte, 1000); try { if (window.toast) window.toast('Originale nicht abgelegt: Objekt noch nicht gespeichert.'); } catch (e) {} return; }
      var liste = dateien.map(function (f) { return { file: f.file, name: f.name, ordner: window.DpAblage.ordnerFuer(f.type, f.dokLabel), meta: { art: f.dokLabel || f.type || '', jahr: (window.DpAblage.jahrAus ? window.DpAblage.jahrAus({ c: f.cache, d: f.data, r: f.result }) : null) || undefined } }; });
      window.DpAblage.ablegenAlle(liste, { quelle: quelle, objekt: o }).then(function (e) {
        try { if (window.DpEingang && window.DpEingang.dateienVerknuepfen) window.DpEingang.dateienVerknuepfen(e.ids); } catch (x) {}
        try { if (e.fehler.length && window.toast) window.toast('Nicht abgelegt: ' + e.fehler.join(', ')); } catch (x) {}
        try { window.DpAblage.fuellen(); } catch (x) {}
      });
    })();
  }
  function _dateiTyp(f) { return f.type === 'dokument' ? (f.dokLabel || 'Dokument') : f.type === 'rechnung' ? 'Rechnung' : f.type === 'market' ? 'Marktbericht' : 'Exposé'; }
  /* v4700 · Aus welcher Datei kam ein Wert? source ist das Etikett der Unterlage (t.label), „Exposé“/„Marktbericht“
     oder eine Sammelquelle („Unterlagen“). Sammelquellen haben keine Datei und bekommen eine eigene Zeile. */
  function _dateiFuer(src, E) {
    var s = String(src || '');
    var u = E.liste.filter(function (x) { return x.label === s; })[0]; if (u) return u.datei;
    var art = /^Mieterliste/.test(s) || s === 'Exposé' ? 'expose' : s === 'Marktbericht' ? 'market' : '';
    var d = art && E.dateien.filter(function (x) { return x.art === art; })[0];
    return d ? d.name : '';
  }
  /* v4700 · je gelesener Datei ein Verlaufseintrag (Art, Datum, übernommene Werte, Änderungen fürs Zurücknehmen) */
  function _qcVerlauf(proItem, E) {
    var D = window.DpEingang; if (!D || typeof D.protokoll !== 'function' || !E) return 0;
    var B = {}, reihe = [];
    function korb(k) { if (!B[k]) { B[k] = { w: [], a: [] }; reihe.push(k); } return B[k]; }
    E.dateien.forEach(function (d) { korb(d.name); });
    (E.qcItems || []).forEach(function (q) { korb(_dateiFuer(q.source, E)).w.push(q.label + ': ' + String(q.value).slice(0, 120)); });
    proItem.forEach(function (p) { var b = korb(_dateiFuer(p.it.source, E)); b.w.push(p.it.label + ': ' + String(p.it.value).slice(0, 120)); b.a = b.a.concat(p.aend || []); });
    var typ = {}; E.dateien.forEach(function (d) { typ[d.name] = d.typ; });
    var n = 0;
    reihe.forEach(function (k) {
      var b = B[k]; if (!k && !b.w.length && !b.a.length) return;
      D.protokoll({ quelle: 'Quick-Check', aenderungen: b.a, uebernommen: b.w, nicht_gelesen: [],
        dokumente: [k ? { name: k, typ: typ[k] || 'Dokument', inAuswertung: !b.w.length || undefined } : { name: 'alle Unterlagen zusammen', typ: 'Auswertung' }] }); n++;   /* inAuswertung: Inhalt steckt in der Unterlagen-Auswertung bzw. den Einheiten */
    });
    (E.nicht || []).forEach(function (nm) { D.protokoll({ quelle: 'Quick-Check', aenderungen: [], uebernommen: [], nicht_gelesen: [nm], dokumente: [] }); n++; });
    return n;
  }
  // v418: beim qc-save aufgerufen — Bucket B+C aus dem Stash ins frisch angelegte
  // Objekt schreiben (gleiche Schreiblogik wie applyMerged), gefiltert nach den im
  // Transfer-Modal angehakten Targets. Danach Stash leeren.
  var _qcUebergabe = false;   /* v4590 · true nur während applyQcPending (Speichern aus dem Quick-Check) */
  /* v4590 · nach der Übergabe aus dem Quick-Check die Pilot-Analyse einmal anstoßen, sobald das neue Objekt
     gespeichert ist (qc-bridge löst _qcTakeover nach dem finalen Speichern). Nur mit Unterlagen-Auswertung, damit
     ein Quick-Check ohne Unterlagen nicht ungefragt eine Analyse zieht. Nie doppelt (runAI hat einen Riegel). */
  function _pilotNachUebergabe() {
    var t0 = Date.now();
    (function warte() {
      if (Date.now() - t0 > 90000) return;
      if (window._qcTakeover || !window._currentObjKey) { setTimeout(warte, 700); return; }
      var key = window._currentObjKey;
      setTimeout(function () {
        if (window._currentObjKey !== key || window._aiAnalysis || window._aiRunning) return;
        var lauf = (typeof window.runAI === 'function') ? window.runAI : null;
        if (!lauf) return;
        try { if (typeof window.toast === 'function') window.toast('Pilot-Analyse wird mit den Unterlagen erstellt …'); } catch (e) {}
        try { lauf(); } catch (e) { try { console.warn('[obj-actions] Pilot-Analyse nach Übergabe:', e); } catch (_) {} }
      }, 1500);
    })();
  }
  function applyQcPending(targets) {
    var n = 0, applied = [];
    /* v4740 · die Auswertung der Unterlagen ist ein Gedächtnis, kein Wert zur Wahl: sie wandert IMMER mit,
       auch ohne Haken im Übernahme-Fenster (Marcel: nichts darf verloren gehen). Bis v4739 hing daran auch die
       automatische Pilot-Analyse und lief deshalb nur nach „Alle übernehmen“. */
    var _mitUnterlagen = !!_qcPendingMerged._dok_auswertung;
    _qcUebergabe = true;
    var _E = window.DpEingang && window.DpEingang.txStart ? window.DpEingang : null, _proItem = [];   /* v4700 */
    try {
    Object.keys(_qcPendingMerged).forEach(function (id) {
      var _immer = (id === '_dok_auswertung');   /* v4740 */
      if (targets && !targets[id] && !_immer) return;
      var it = _qcPendingMerged[id]; if (!it) return;
      if (!targets && it._aus && !_immer) return;   /* v3349 · ohne Auswahl nur, was im Import angehakt war */
      if (_E) _E.txStart();
      var _vor = _E ? _E.feldStand(id) : null;
      var _art2 = _wertSchreiben(id, it);
      if (_art2 && _E) { try { _E.feldGeaendert(id, _vor, it); } catch (e) {} }
      var _aend = _E ? _E.txEnde() : [];
      if (_art2) {
        if (_art2 === "text" && id === "svwert") { try { markSvwertAvm(); } catch (e) {} }
        n++; applied.push(id); _proItem.push({ it: it, aend: _aend });
      }
    });
    } finally { _qcUebergabe = false; }
    _qcPendingMerged = {};
    try { _qcVerlauf(_proItem, _qcEingang); } catch (e) { try { console.warn('[obj-actions] Verlauf nach Übergabe:', e); } catch (_) {} }
    try { if (_qcEingang && _qcEingang.original) _originaleAblegen(_qcEingang.dateien.filter(function (d) { return d.file; }).map(function (d) { return { file: d.file, name: d.name, type: d.art, dokLabel: d.dokLabel }; }), 'quickcheck'); } catch (e) {}   /* v4860 */
    _qcEingang = null;
    if (_mitUnterlagen && applied.indexOf('_dok_auswertung') >= 0) _pilotNachUebergabe();
    try { if (typeof window._v236MarkQcLoaded === 'function' && applied.length) window._v236MarkQcLoaded(applied); } catch (e) {}
    try { if (typeof window.calc === 'function') window.calc(); } catch (e) {}
    try { if (typeof window.renderDealScore2 === 'function') window.renderDealScore2(); } catch (e) {}
    return n;
  }
  /* ── KI-Lage-Karte minimierbar machen (ohne ki-lage.js zu aendern) ── */
  function syncObjExtra() {
    var ids = ['zimmer','bad_anz','etage','etagen_ges','modernis','garagen','stellpl_aussen','balkon_flae'];
    var tg = document.getElementById('obj-extra-toggle'), wrap = document.getElementById('obj-extra-wrap');
    if (tg && wrap) {
      var anyVal = ids.some(function (id) { var e = document.getElementById(id); return e && e.value != null && String(e.value).trim() !== ''; });
      if (!tg._dpAccWired) {  /* v396: Aufklapp-Header statt Checkbox */
        tg._dpAccWired = true;
        tg._dpSetOpen = function (open) {
          wrap.style.display = open ? '' : 'none';
          tg.setAttribute('aria-expanded', open ? 'true' : 'false');
          var ch = tg.querySelector('.obj-extra-chev'); if (ch) ch.style.transform = open ? 'rotate(90deg)' : '';
        };
        var _tog = function () { tg._dpSetOpen(wrap.style.display === 'none'); };
        tg.addEventListener('click', _tog);
        tg.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); _tog(); } });
      }
      if (typeof tg._dpSetOpen === 'function') tg._dpSetOpen(anyVal);  /* default zu, offen nur wenn Daten vorhanden */
    }
    var obj = document.getElementById('objart'), ew = document.getElementById('einheiten-wrap');
    if (obj && ew) {
      if (!obj._dpEinhWired) { obj._dpEinhWired = true; obj.addEventListener('change', function () { syncObjExtra(); }); }
      ew.style.display = (['MFH','GESCH','GEW','HOTEL'].indexOf(obj.value) >= 0) ? '' : 'none';
    }
  }
  function syncQzStars() {  /* v397: STERNE-Block einklappbar (Standard zu) */
    var tg = document.getElementById('qz-stars-toggle');
    var rows = document.getElementById('qz-stars-rows');
    if (!tg || !rows) return;
    var footer = rows.parentNode ? rows.parentNode.querySelector('.qz-footer') : null;
    var ids = ['rate_kueche','rate_bad','rate_boden','rate_fenster','qual_kueche','qual_bad','qual_boden','qual_fenster'];
    var anyRated = ids.some(function (id) { var e = document.getElementById(id); return e && parseFloat(e.value) > 0; });
    if (!tg._dpQzWired) {
      tg._dpQzWired = true;
      tg._dpQzSet = function (open) {
        rows.style.display = open ? '' : 'none';
        if (footer) footer.style.display = open ? '' : 'none';
        tg.setAttribute('aria-expanded', open ? 'true' : 'false');
        var ch = tg.querySelector('.qz-acc-chev'); if (ch) ch.style.transform = open ? 'rotate(90deg)' : '';
      };
      var _t = function () { tg._dpQzSet(rows.style.display === 'none'); };
      tg.addEventListener('click', _t);
      tg.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); _t(); } });
    }
    if (typeof tg._dpQzSet === 'function') tg._dpQzSet(anyRated);
  }
  function clearAvm() {  /* v398: AVM-Karte + svwert-Label vollstaendig zuruecksetzen (z.B. nach Loeschen) */
    _avm = {}; _collapsed = {};
    var el = document.getElementById('_avm_state'); if (el) el.value = '';
    try { renderResults(); } catch (e) {}
    try {
      var sv = $('svwert'); if (sv) {
        var fld = sv.closest ? sv.closest('.f') : null;
        var hint = fld ? fld.querySelector('.cf-hint') : null, lbl = fld ? fld.querySelector('label') : null;
        if (hint && hint._orig) { hint.textContent = hint._orig; hint.removeAttribute('title'); hint.style.color = ''; }
        var tn = _firstTextNode(lbl); if (tn && lbl && lbl._origTxt != null) tn.nodeValue = lbl._origTxt;
        if (lbl) lbl.style.color = '';
      }
    } catch (e) {}
  }
  function enhanceObjektdaten() {
    syncObjExtra(); syncQzStars();
    if (typeof window.loadData === 'function' && !window.loadData._dpObjWrap) {
      var _ld = window.loadData;
      window.loadData = function () { var r = _ld.apply(this, arguments); try { setTimeout(function(){ syncObjExtra(); syncQzStars(); restoreAvmState(); }, 0); } catch (e) {} return r; };
      window.loadData._dpObjWrap = true;
    }
    if (typeof window.newObj === 'function' && !window._dpObjNewWrap) {
      window._dpObjNewWrap = true;
      var _no = window.newObj;
      window.newObj = function () { var r = _no.apply(this, arguments); try { setTimeout(function(){ syncObjExtra(); syncQzStars(); _avm = {}; _collapsed = {}; var el = document.getElementById('_avm_state'); if (el) el.value = ''; if (window.AvmSection) { try { window.AvmSection.setExternal({}); window.AvmSection.clearDealpilot(); } catch (e) {} } /* v770-clear-avsec */ renderResults(); }, 0); } catch (e) {} return r; };
    }
  }
  function enhanceKiLage() {
    var btn = $('ki-lage-btn'); var body = $('ki-lage-body');
    if (!btn || !body || $('ki-lage-min')) return;
    var m = document.createElement('button');
    m.type = 'button'; m.id = 'ki-lage-min'; m.title = 'Aufklappen';
    m.innerHTML = svg('chevron', 16);
    function setOpen(open) { body.style.display = open ? '' : 'none'; m.classList.toggle('collapsed', !open); m.title = open ? 'Minimieren' : 'Aufklappen'; }
    m.addEventListener('click', function () { setOpen(body.style.display === 'none'); });
    // Buttons getauscht: Chevron NACH "Lage analysieren" (rechts außen)
    if (btn.nextSibling) btn.parentNode.insertBefore(m, btn.nextSibling); else btn.parentNode.appendChild(m);
    // Kompakt: leeren Platzhalter einklappen; beim Analysieren automatisch aufklappen
    var txt = (body.textContent || '').trim();
    if (txt.length < 140) setOpen(false);
    btn.addEventListener('click', function () { setOpen(true); });
  }

  /* ── Init ──────────────────────────────────────────────────────── */
  function init() {
    if (!$(MOUNT_ID)) return;
    injectCss(); render(); enhanceKiLage(); enhanceObjektdaten(); restoreAvmState();
    fetch('/api/v1/avm/health', { headers: { 'Authorization': 'Bearer ' + token() } }).then(function (r) { return r.json(); }).then(function (h) { _avmHealth = h || { available: false }; applyAvmHealth(); }).catch(function () { _avmHealth = { available: false }; applyAvmHealth(); }); /* v740-health-auth */
  }
  var _tries = 0;
  function autoInit() { if ($(MOUNT_ID)) { init(); return; } if (_tries++ < 40) setTimeout(autoInit, 250); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', autoInit); else setTimeout(autoInit, 0);
  window.addEventListener('load', autoInit);
  window.ObjectActions = { init: init, render: render,
    /* v1703: die Tuer fuer den Co-Piloten - eine Quelle fuer Frage und Abruf */
    abrufFrage: abrufFrage, marktpreisFuerCopilot: marktpreisFuerCopilot, openImport: openCombinedImport, enhanceKiLage: enhanceKiLage, syncObjExtra: syncObjExtra, clearAvm: clearAvm, applyQcPending: applyQcPending, getQcPending: function(){ return _qcPendingMerged; }, setQcPending: function(p){ _qcPendingMerged=(p&&typeof p==='object')?p:{}; }, clearQcPending: function(){ _qcPendingMerged={}; },
    /* v503-voice-bridge: Sprach-Ergebnisliste ueber die Import-Mechanik (gleiche Optik,
       gleicher Schreibweg inkl. Sterne + QC-Bucket-Logik). */
    _voice: {
      reset: function () { _merged = {}; _files = []; _importPhotos = []; _addrChoice = null; },
      setMode: function (qc, done) { _qcMode = !!qc; _qcPendingMerged = {}; _qcEingang = null; _oabiDone = (typeof done === 'function') ? done : null; },
      addRow: addRow,
      render: renderMergedTable,
      apply: applyMerged,
      /* v2222 · Mitschnitt und Wiedergabe für das Messe-Drehbuch: die echten
         Ausleseergebnisse (cache je PDF) einmal festhalten und später ohne
         erneuten KI-Aufruf wieder einsetzen. Danach läuft der echte Weg:
         recompute (Zusammenführen, Adresskonflikt, Spannen) und die Tabelle. */
      mitschnitt: function () {
        return { files: _files.map(function (f) { return { name: f.name, type: f.type, userType: f.userType, cache: f.cache }; }) };
      },
      wiedergabe: function (m) {
        var host = $('oabi-files'); if (!host || !m || !m.files) return false;
        m.files.forEach(function (x) {
          var row = document.createElement('div'); row.className = 'oabi-file'; host.appendChild(row);
          var f = { name: x.name, file: null, text: '', type: x.type, userType: x.userType || null, cache: JSON.parse(JSON.stringify(x.cache || {})), status: 'ok', row: row };
          _files.push(f); renderFileRow(f);
        });
        recompute(); renderMergedTable();
        return true;
      }
    } };
})();

/* v570-pf: PRE-FLIGHT Aktionsleiste (Markup), Logik/IDs/data-src/.on unveraendert */

/* ===== v619-boarding-mobile BEGIN ===== */
/* PRE-FLIGHT-Leiste auf schmalen Screens als Kompakt-Button + Bottom-Sheet. Logik/IDs/data-src unveraendert. */
(function () {
  'use strict';
  if (window._pfMobileInit) return; window._pfMobileInit = 1;
  var PLANE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12l20-9-9 20-2-9-9-2z"/></svg>';
  function enhance(bar) {
    if (!bar || bar._pfM) return;
    var sheet = bar.closest('.dp-pf-scroll'); if (!sheet) return;
    bar._pfM = 1;
    var host = sheet.parentNode; if (!host) return;
    var trig = document.createElement('button');
    trig.type = 'button'; trig.className = 'dp-pf-mtrigger';
    trig.innerHTML = '<span class="dp-pf-mt-ico">' + PLANE + '</span>' +
      '<span class="dp-pf-mt-txt"><b>Datenaufnahme</b><small>Quellen w\u00e4hlen</small></span>' +
      '<span class="dp-pf-mt-cnt"><b>0</b> aktiv</span><span class="dp-pf-mt-chev">\u25B8</span>';
    host.insertBefore(trig, sheet);
    var bd = document.createElement('div'); bd.className = 'dp-pf-mbackdrop';
    host.insertBefore(bd, sheet);
    var head = document.createElement('div'); head.className = 'dp-pf-msheet-head';
    head.innerHTML = '<span class="dp-pf-mgrip"></span>' +
      '<div class="dp-pf-mtitle"><b>Datenaufnahme</b><small>Datenquellen f\u00fcr diesen Abruf</small></div>' +
      '<button type="button" class="dp-pf-mclose" aria-label="Schlie\u00dfen">\u2715</button>';
    sheet.insertBefore(head, sheet.firstChild);
    function refresh() { var n = bar.querySelectorAll('.dp-pf-tile.on').length; var el = trig.querySelector('.dp-pf-mt-cnt b'); if (el) el.textContent = n; }
    function open() { document.body.classList.add('dp-pf-sheet-open'); sheet.classList.add('dp-pf-open'); bd.classList.add('show'); refresh(); }
    function close() { document.body.classList.remove('dp-pf-sheet-open'); sheet.classList.remove('dp-pf-open'); bd.classList.remove('show'); }
    trig.addEventListener('click', open);
    bd.addEventListener('click', close);
    var cl = head.querySelector('.dp-pf-mclose'); if (cl) cl.addEventListener('click', close);
    var run = bar.querySelector('#oab-run, .dp-pf-launch'); if (run) run.addEventListener('click', function () { setTimeout(close, 60); });
    sheet.addEventListener('change', refresh, true);
    sheet.addEventListener('click', function () { setTimeout(refresh, 0); }, true);
    refresh();
  }
  function scan() { var b = document.querySelectorAll('.dp-pfbar'); for (var i = 0; i < b.length; i++) enhance(b[i]); }
  if (document.readyState !== 'loading') scan(); else document.addEventListener('DOMContentLoaded', scan);
  try {
    /* ══ v1987 · DER RIEGEL LOESTE SICH NUR IM rAF ════════════════════

       Hier stand:

         if (window._pfScanQ) return; window._pfScanQ = 1;
         requestAnimationFrame(function(){ window._pfScanQ = 0; scan(); });

       Der Riegel wird VOR dem rAF gesetzt und NUR im Rueckruf geloest.
       Feuert das rAF nicht, bleibt er auf 1 - fuer die Lebensdauer der
       Seite. Der Beobachter laeuft dann noch und kehrt in der ersten
       Zeile immer um.

       GEMESSEN am 08.10.2026: _pfScanQ === 1, bar._pfM === undefined,
       null .dp-pf-mtrigger im DOM. Nach Hand-Entriegeln und einem
       DOM-Anstoss erschien der Ausloeser sofort (331x52).

       > Ohne Ausloeser steht das Blatt per translateY(110%) unter dem
       > Bildrand. Die GANZE Datenaufnahme ist dann auf dem Handy
       > unerreichbar - die Quellen und der Abruf-Knopf.

       rAF feuert nicht, wenn das Dokument verborgen ist. Auf einem
       echten Geraet heisst das: die Seite wird in einem
       HINTERGRUND-Tab geladen (geteilter Link, „in neuem Tab",
       Sparmodus). Wer dann nach vorn wechselt, findet die
       Datenaufnahme nicht - und nichts deutet darauf hin, warum.

       Das rAF BLEIBT: es buendelt die Mutationen, und genau dafuer ist
       es da. Daneben steht jetzt ein Timer als Notnagel. Wer zuerst
       kommt, raeumt den anderen ab - so laeuft scan() genau einmal je
       Buendel, auch ohne Einzelbilder. */
    var mo = new MutationObserver(function () {
      if (window._pfScanQ) return;
      window._pfScanQ = 1;
      var los = function () {
        if (!window._pfScanQ) return;
        window._pfScanQ = 0;
        scan();
      };
      var nagel = setTimeout(los, 120);
      requestAnimationFrame(function () { clearTimeout(nagel); los(); });
    });
    mo.observe(document.documentElement, { childList: true, subtree: true });
  } catch (e) {}
})();
/* ===== v619-boarding-mobile END ===== */
