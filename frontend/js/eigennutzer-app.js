/* eigennutzer-app.js · v5180e1, v5200e2 (Vermieterfelder ausgeblendet) · EIGENNUTZER-MODUS AM OBJEKT (Vorschau „eigennutzer“, nur Admin und Freigabeliste)
   Marcel 29.11.2026, zweiter Anlauf nach v5150qq6: „Als Selbstnutzer brauche ich eine Bewertung und auch den Score,
   auch Finanzierung und KfW“, dazu der Haus-Bericht, nur genauer.

   Gegenüber der Demo v5120ii6 (eigennutzer-app-demo.js, ausgebaut in v5150qq6):
   - rechnet mit den ECHTEN Objektdaten: Darlehen, Zins, Tilgung, Zinsbindung, Restschuld und Anschluss aus dem
     Reiter Finanzierung (State.kpis, State.rs), Modernisierungspunkte, Energieklasse und Objektart aus dem Reiter Objekt
   - Wert aus dem gespeicherten Marktbericht des Objekts (POST /marktbericht/hauscheck-objekt, Stufe 3), sonst der
     Wertanker der App (State.wert_anker), nie ein erfundener Wert. „Verkehrswert“ nur bei vollständiger Stufe 3.
   - Förderung mit Bedingungsprüfung je Programm (DpFoerderung.passend) und Ratenwirkung mit dem KfW-Zins des Nutzers
   - die echten Eingabeabschnitte bleiben bedienbar: Haus zeigt den Reiter Objekt, Preis und Wert den Reiter Investition,
     Finanzierung den Reiter Finanzierung, jeweils unter der Auswertung
   - Haus-Bericht (PDF) aus den Objektdaten mit Förderung und Ratenwirkung, Druck im Browser
   RECHNET NICHTS SELBST außer Darstellung: Haus-Score, Leistbarkeit, Kaufen oder mieten aus js/eigennutzer-kern.js,
   Förderung aus js/foerderung.js. Nur die Ratenwirkung eines Förderkredits (Betrag × Zinsunterschied) steht hier.
   Datenschutz: Netto, Kinder und Haushaltseinkommen bleiben im Speicher dieser Seite, nie im Objekt, nie im Netz. */
(function () {
  'use strict';
  if (window.DpEigApp) return;
  var HOST_OK = /staging|localhost|127\.0\.0\.1/.test(location.hostname);
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  try { var q = new URLSearchParams(location.search).get('eigennutzer'); if (q === '1') lsSet('dp_demo_eigennutzer', '1'); if (q === '0') lsSet('dp_demo_eigennutzer', null); } catch (e) {}
  function los() {
    if (HOST_OK && lsGet('dp_demo_eigennutzer') === '1') { start(); return; }
    if (window.DpVorschau && typeof window.DpVorschau.frei === 'function') window.DpVorschau.frei('eigennutzer').then(function (an) { if (an) start(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(los, 600); }); else setTimeout(los, 600);

  function start() {
  if (window.DpEigApp) return;
  function $(id) { return document.getElementById(id); }
  function val(id) { var e = $(id); return e ? String(e.value == null ? '' : e.value).trim() : ''; }
  function num(v) { if (v == null || v === '') return null; var n = typeof v === 'number' ? v : Number(String(v).replace(/\s|€|%/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); return isFinite(n) ? n : null; }
  function feld(id) { return num(val(id)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function eur(n) { return n == null || !isFinite(n) ? '–' : (n < 0 ? '−' : '') + Math.round(Math.abs(n)).toLocaleString('de-DE') + ' €'; }
  function pz(n, d) { return n == null || !isFinite(n) ? '–' : n.toFixed(d == null ? 1 : d).replace('.', ',') + ' %'; }
  function kom(n, d) { return n == null || !isFinite(n) ? '–' : n.toFixed(d == null ? 1 : d).replace('.', ','); }
  function farbe(s) { return s == null ? '#8a826f' : s >= 70 ? '#3FA56C' : s >= 50 ? 'var(--wl-c9a84c,#C9A84C)' : '#B8625C'; }
  function stufe(s) { try { if (window.ScoreTier && ScoreTier.stufe) return ScoreTier.stufe(s); } catch (e) {} return { wort: s >= 85 ? 'Sehr gut' : s >= 70 ? 'Gut' : s >= 50 ? 'Solide' : s >= 35 ? 'Schwach' : 'Kritisch' }; }

  var REITER = [['ueberblick', 'Überblick', 'house'], ['haus', 'Haus', 'settings'], ['preis', 'Preis und Wert', 'coins'], ['lage', 'Lage und Markt', 'barChart'],
    ['fin', 'Finanzierung', 'bank'], ['kaufen', 'Kaufen oder mieten', 'euro'], ['foerder', 'Förderung', 'handshake'], ['unterlagen', 'Unterlagen', 'fileText']];
  /* echter Eingabeabschnitt unter der Auswertung */
  var SEC = { haus: 's0', preis: 's1', fin: 's3' };
  var wertLaeuft = false, aktiv = 'ueberblick', R = null, D = null, B = null, Bref = null, rechnetGerade = false, sig0 = '';
  /* nur im Speicher dieser Seite */
  var HH = { netto: null, kinder: null, hhe: null, erste: true, kfwZins: {} };

  var CSS = ''
    + 'body.eig-obj nav.tabs:not(.eig-tabs){display:none!important}'
    + 'body.eig-obj .sec{display:none!important}'
    /* qc-fix-1 · Marcel 04.12.2026: „unter dem Quick-Check fängt der Tab Objekt an“. Im Quick-Check-Modus (body.qc-standalone-active,
       ui.js enterQuickCheckMode) zeigt die App nur #s-quick. Reiterleiste, Auswertung und Eingabeabschnitt des Eigennutzers bleiben dort zu. */
    + 'body.eig-obj:not(.qc-standalone-active)[data-eig-sec="s0"] #s0,body.eig-obj:not(.qc-standalone-active)[data-eig-sec="s1"] #s1,body.eig-obj:not(.qc-standalone-active)[data-eig-sec="s3"] #s3{display:block!important}'
    + 'body.eig-obj #hdr-badges,body.eig-obj .dpl-teil-score,body.eig-obj #hdr-ziel-mini,body.eig-obj #ank-ansicht-host{display:none!important}'
    /* v5200e2 · Marcel 30.11.2026: „Blenden wir alle Felder aus, die unwichtig sind?“ Nur ausgeblendet, die Werte bleiben im Objekt.
       Vermietungsstand, wirtschaftlicher Übergang (AfA-Beginn), Lageklasse Ziel, Steuerteil der Sanierung (15-%-Grenze, Werbungskosten),
       Datenaufnahme-Zähler der Vermieter-Reiter, „Was für die Finanzierung spricht“ (DSCR, Reinertrag) und der DSCR-Hinweis der weiteren Darlehen. */
    + 'body.eig-obj #tabs-status-badge,body.eig-obj #s0 .f:has(> #vermstand),body.eig-obj #s0 .f:has(> #wirtschaftlicher_uebergang),body.eig-obj #s0 .f:has(> #lageklasse),'
    + 'body.eig-obj #oe-karte-lage .oe-ct-hint,body.eig-obj #s1 .f:has(> #san_ust),body.eig-obj #s1 .san-tax-options,body.eig-obj #san_limit_hint,body.eig-obj .eig-weg{display:none!important}'
    /* v5240f1 · Reste aus T2: Markt-Faktor, 15-%-Grenze (Steuer der Vermietung) und die Weiter-Leiste zum versteckten Reiter Miete */
    + 'body.eig-obj #s1 .f:has(> #qm_marktfaktor),body.eig-obj #san_15pct_details,body.eig-obj .sec .v235-tab-nav-footer{display:none!important}'
    /* Objektkarte links: selbst genutzte Objekte ohne DSCR, Cashflow, Bruttomietrendite und Investor-Score (Klasse aus storage.js) */
    + '.sb-card-eigen .sbc-mini-grid,.sb-card-eigen .sbc-score-overlay:not(.sbc-haus),.sb-card-eigen .sbc-ds2-hint,.sb-card-eigen .sbc-investor-ribbon{display:none!important}'
    /* v5270f4 · Marcel 30.11.2026 „alles wie vorgeschlagen“: Lagefelder, die nur der Investor-Score liest (Nachfrage,
       Wertsteigerungspotenzial, Entwicklungsmöglichkeiten), und die Marke DS2 aus. Inventar: statt Abschreibung der Hinweis
       zur Grunderwerbsteuer, Steuerverteilung des Inventars aus. Die Werte bleiben im Objekt. */
    + 'body.eig-obj .f:has(#ds2_nachfrage),body.eig-obj .f:has(> #ds2_wertsteigerung),body.eig-obj .f:has(> #ds2_entwicklung),body.eig-obj .ds2-tag,'
    + 'body.eig-obj #inv_hint_verm,body.eig-obj #inv_tax_optionen{display:none!important}'
    + '#inv_hint_eigen{display:none}body.eig-obj #inv_hint_eigen{display:block!important}'
    + '.eig-nur{display:none}body.eig-obj .eig-nur{display:inline!important}body.eig-obj .eig-aus{display:none!important}'
    /* v5420e5 · Marcel 30.11.2026: „das ‚selbst genutzt‘ muss nicht in der Objekt Kartei im menü stehen“. Hier stand
       das Etikett .sb-card-eigen .sbc-kp-row::after "Selbst genutzt". Sortieren und Filtern nach Nutzung bleiben (storage.js). */
    + 'nav.tabs.eig-tabs{display:none}body.eig-obj:not(.qc-standalone-active) nav.tabs.eig-tabs{display:flex!important;flex-wrap:wrap}'
    + '#eig-panel{display:none;padding:16px 0 8px}body.eig-obj:not(.qc-standalone-active) #eig-panel{display:block!important}'
    + '.eig-schalter{display:inline-flex;gap:2px;align-items:center;padding:3px;border-radius:999px;border:1px solid rgba(127,127,127,.3);background:rgba(127,127,127,.06)}'
    + '.eig-schalter span{font:600 10px "JetBrains Mono",monospace;letter-spacing:.08em;text-transform:uppercase;color:var(--muted,#8a826f);padding:0 8px 0 6px}'
    + '.eig-schalter button{border:0;background:transparent;border-radius:999px;padding:5px 12px;font:600 12px Inter,sans-serif;color:var(--text,#2a2727);cursor:pointer}nav.tabs .eig-schalter button:not(.an){color:#d9d2c3}'
    + '.eig-schalter button.an{background:var(--wl-c9a84c,#C9A84C);color:#1a1408}'
    + '.eig-schalter-zeile{display:flex;justify-content:flex-end;margin:0 0 10px}'
    + '.eig-nutz-anz{display:inline-flex;align-items:center;gap:8px;font-size:12.5px}'
    + '.eig-nutz-anz span{font:600 10px "JetBrains Mono",monospace;letter-spacing:.08em;text-transform:uppercase;color:var(--muted,#8a8478)}'
    + '.eig-nutz-anz b{font-weight:600;color:var(--text,#2a2727)}'
    + '#eig-schalter-objekt .eig-nutz-aendern{border:0!important;background:transparent!important;box-shadow:none!important;padding:0!important;min-height:0!important;width:auto!important;cursor:pointer;color:var(--text,#2A2727)!important;text-decoration:underline;text-decoration-color:var(--wl-b8932f,#b8932f)!important;text-underline-offset:2px!important;font:500 12px Inter,sans-serif!important}'
    + 'nav.eig-tabs .eig-schalter{margin-left:auto}'
    + '.eig-kopf{display:flex;gap:18px;align-items:center;flex-wrap:wrap;margin:0 0 14px}'
    + '.eig-kopf h2{margin:0;font:700 22px/1.2 "Space Grotesk",sans-serif}.eig-kopf p{margin:4px 0 0;color:var(--muted,#8a826f);font:400 13px Inter,sans-serif}'
    + '.eig-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px}'
    + '.eig-grid.zwei{grid-template-columns:repeat(auto-fit,minmax(320px,1fr))}'
    + '.eig-card{background:var(--surface,#fff);border:1px solid var(--border,rgba(0,0,0,.09));border-radius:14px;padding:14px 16px;min-width:0}'
    + '.eig-card h3{margin:0 0 8px;font:700 15px "Space Grotesk",sans-serif}'
    + '.eig-lbl{font:600 10px "JetBrains Mono",monospace;letter-spacing:.07em;text-transform:uppercase;color:var(--muted,#8a826f)}'
    + '.eig-wert{font:700 24px/1.15 "Space Grotesk",sans-serif;margin:3px 0}'
    + '.eig-card p,.eig-card li{font:400 13px/1.5 Inter,sans-serif;margin:4px 0}.eig-card ul{margin:4px 0;padding-left:18px}'
    + '.eig-bar{height:7px;border-radius:4px;background:rgba(127,127,127,.18);margin:7px 0}.eig-bar i{display:block;height:100%;border-radius:4px}'
    + '.eig-tab{width:100%;border-collapse:collapse;font:400 13px Inter,sans-serif}.eig-tab td{padding:5px 0;border-bottom:1px solid rgba(127,127,127,.15);vertical-align:top}'
    + '.eig-tab td.z{text-align:right;font-family:"JetBrains Mono",monospace;white-space:nowrap;padding-left:10px}.eig-tab tr.s td{font-weight:700;border-top:1px solid rgba(127,127,127,.5)}'
    + '.eig-tab small{display:block;color:var(--muted,#8a826f);font-size:11px}'
    + '.eig-pill{display:inline-block;padding:2px 9px;border-radius:999px;font:600 11px Inter,sans-serif}'
    + '.eig-pill.gruen{background:rgba(63,165,108,.14);color:#2f8a57}.eig-pill.gelb{background:color-mix(in srgb,var(--wl-c9a84c,#C9A84C) 18%,transparent);color:#8a6d1f}.eig-pill.rot{background:rgba(184,98,92,.15);color:#9c4a44}.eig-pill.grau{background:rgba(127,127,127,.15);color:#6b6560}'
    + '.eig-in{width:100%;margin:4px 0 8px;padding:8px 10px;border-radius:9px;border:1px solid rgba(127,127,127,.4);font:500 14px Inter,sans-serif;background:transparent;color:inherit;box-sizing:border-box}'
    + '.eig-card a{color:var(--wl-b8932f,#b8932f);text-decoration:none;font-weight:600}.eig-card a:hover{text-decoration:underline}'
    + '.eig-hinweis{font:400 11.5px/1.5 Inter,sans-serif;color:var(--muted,#8a826f);margin-top:8px}'
    + '.eig-btn{border:0;border-radius:999px;padding:9px 18px;font:600 13px Inter,sans-serif;cursor:pointer;background:var(--wl-c9a84c,#C9A84C);color:#1a1408}'
    + '.eig-btn.l{background:transparent;border:1px solid rgba(127,127,127,.45);color:inherit}'
    + '.eig-unter{margin:18px 0 4px;font:600 10px "JetBrains Mono",monospace;letter-spacing:.1em;text-transform:uppercase;color:var(--muted,#8a826f)}'
    + '@media(max-width:700px){body.eig-obj nav.tabs.eig-tabs{flex-wrap:nowrap!important;justify-content:flex-start!important;overflow-x:auto;padding-left:10px!important}'
    + 'nav.eig-tabs .tab{flex:0 0 auto!important;min-width:44px}nav.eig-tabs .eig-schalter{order:99;flex:0 0 auto;margin:0 10px 0 8px}'
    /* v5240f1 · unter 700 px eigene Zeile für den Schalter, statt rechts aus der scrollenden Reiterleiste zu ragen (T2, 390 px) */
    + 'body.eig-obj nav.tabs.eig-tabs{flex-wrap:wrap!important;overflow-x:visible!important;row-gap:4px}nav.eig-tabs .tab{flex:1 1 0!important;min-width:34px!important}'
    + 'nav.eig-tabs .eig-schalter{flex:0 0 auto!important;margin:2px auto 6px!important}'
    + '.eig-grid.zwei{grid-template-columns:1fr}.eig-wert{font-size:21px}}';

  /* ── Objektdaten ───────────────────────────────────────────────────── */
  function art() {
    var a = val('objart').toUpperCase();
    return { ETW: 'etw', EFH: 'efh', ZFH: 'zfh', DHH: 'dhh', RH: 'rh', MFH: 'mfh' }[a] || (a ? 'anders' : 'efh');
  }
  function zstufe(p) { return p == null ? null : p >= 17 ? 'kernsaniert' : p >= 11 ? 'ueberwiegend' : p >= 6 ? 'teilweise' : 'unsaniert'; }
  function fin() {
    var K = (window.State && State.kpis) || {};
    var d1 = num(K.d1) != null ? num(K.d1) : feld('d1'), z = num(K.d1z_pct) != null ? num(K.d1z_pct) : feld('d1z'), t = num(K.d1t_pct) != null ? num(K.d1t_pct) : feld('d1t');
    var rateJ = (num(K.zins_j) || 0) + (num(K.tilg_j) || 0);
    /* v5410h3 · mehrere Darlehen (Darlehen II, weitere): Summe als Darlehen, Zins und Tilgung nach Betrag gewichtet, damit
       Darlehen x (Zins + Tilgung) dieselbe Rate ergibt wie der Reiter Finanzierung (zins_j + tilg_j). Gemessen 2026-1132:
       Haus-Bericht mit 87.000 € und 337 € Rate statt 185.600 € und 773 €, Eigenkapital negativ. */
    var dSum = num(K.d_total), mehrere = false;
    if (dSum != null && d1 != null && dSum > d1 + 0.5) {
      mehrere = true;
      if (rateJ > 0 && num(K.zins_j) != null) { z = num(K.zins_j) / dSum * 100; t = num(K.tilg_j) / dSum * 100; }
      d1 = dSum;
    }
    /* v5440h5 · Stand laut Bank: die Rate im Bericht (Leistbarkeit, Kachel Rate) ist die Summe der Raten laut Bank
       (ohne eigene Rate die rechnerische). Tilgung so, dass Darlehen x (Zins + Tilgung) diese Rate ergibt. */
    try {
      var rb = 0, hatB = false;
      [['d1', true], ['d2', (function () { var c = $('d2_enable'); return !!(c && c.checked); })()]].forEach(function (p) {
        var b = p[1] && feld(p[0]) > 0 ? bankStandFeld(p[0]) : null;
        if (b) hatB = true;
        if (p[1] && feld(p[0]) > 0) rb += b && b.rate > 0 ? b.rate : feld(p[0]) * ((feld(p[0] + 'z') || 0) + (val(p[0] + '_type') === 'tilgungsaussetzung' ? 0 : (feld(p[0] + 't') || 0))) / 1200;
      });
      if (hatB && rb > 0 && d1 > 0 && z != null && !(num(K.d_total) > (feld('d1') || 0) + (feld('d2') || 0) + 0.5)) { t = rb * 1200 / d1 - z; rateJ = rb * 12; }
    } catch (x) {}
    return { d1: d1, mehrere: mehrere, zins: z, tilg: t, bindj: (window.State && State.bindj) || feld('d1_bindj') || 10, rate: rateJ > 0 ? rateJ / 12 : (d1 && z != null && t != null ? d1 * (z + t) / 1200 : null),
      rs: window.State && num(State.rs) != null ? num(State.rs) : null, rate_an: num(K.rate_an_m), anschl_z: feld('anschl_z'), ek: num(K.ek) != null ? num(K.ek) : feld('ek'), gi: num(K.gi) };
  }
  function eingabe() {
    var mp = feld('mod_punkte'), F = fin(), kp = feld('kp'), plz = val('plz');
    var e = { kp: kp, wfl: feld('wfl'), bj: feld('baujahr'), plz: plz, ort: val('ort') || null, objektart: art(), gsfl: feld('gsfl'), str: val('str'),   /* D10 · Ort fürs Auflösen mehrdeutiger PLZ */
      /* h7 · Keller und Dach aus dem NHK-Block (Reiter Objekt) für die Nachrüstpflichten im Bericht: 0/1 mit Keller, 2/3 ohne */
      keller: /^[01]$/.test(val('nhk_geschosse')) ? 'ja' : /^[23]$/.test(val('nhk_geschosse')) ? 'nein' : null, dach: val('nhk_dach') || null,
      zustand: { stufe: zstufe(mp), mod_punkte: mp, energieklasse: val('ds2_energie') || null }, energieklasse: val('ds2_energie') || null,
      sanierung: feld('san') || 0,
      netto: HH.netto, zins_eigen: F.zins, tilgung: F.tilg, bindung: F.bindj, zins_text: F.mehrere ? 'Mittel deiner Darlehen' : null };
    /* Darlehen des Objekts: Eigenkapital so ansetzen, dass der Kern dasselbe Darlehen rechnet wie der Reiter Finanzierung */
    try {
      var E = window.DpEigennutzerKern, gr = window.DealPilotGrest && DealPilotGrest.forPlz ? DealPilotGrest.forPlz(plz) : null;
      var grPct = gr && typeof gr === 'object' ? num(gr.rate != null ? gr.rate : gr.pct) : num(gr);
      if (grPct != null && grPct < 1) grPct = grPct * 100;
      if (grPct != null) e.grest_pct = grPct;
      /* v5240f1 · mit Sanierung (Feld san), wie die Gesamtinvestition im Reiter Investition */
      /* v5250f2 · Kaufnebenkosten des Objekts (Reiter Investition) an den Kern, keine zweite Rechnung */
      var _nkO = { grest: feld('gest_e') || 0, notar: feld('notar_e') || 0, grundbuch: feld('gba_e') || 0, makler: feld('makler_e') || 0, sonstige: feld('ji_e') || 0 };
      _nkO.summe = _nkO.grest + _nkO.notar + _nkO.grundbuch + _nkO.makler + _nkO.sonstige;
      _nkO.gnotkg = val('nk_gn_modus') === 'auto';
      if (window.State && num(State._akKpNk) != null && kp > 0 && Math.abs(num(State._akKpNk) - kp - _nkO.summe) < 5) _nkO.summe = num(State._akKpNk) - kp;
      if (_nkO.summe > 0) e.nebenkosten_eur = _nkO;
      /* v5410h3 · Kaufnebenkosten 0 € im Objekt sind eine Angabe, kein Fehlen (Kern rechnet sonst eigene dazu) */
      else if (window.State && num(State._akKpNk) != null && kp > 0 && Math.abs(num(State._akKpNk) - kp) < 5) { _nkO.summe = 0; _nkO.objekt = true; e.nebenkosten_eur = _nkO; }
      if (E && kp > 0 && F.d1 != null) {
        var nk = (_nkO.summe > 0 || _nkO.objekt) ? _nkO : E.nebenkosten(kp, F.d1, e.grest_pct, null);
        e.ek = Math.max(0, kp + nk.summe + e.sanierung - F.d1);
        /* v5440h6 · eingetragenes Eigenkapital (Reiter Finanzierung, Feld ek) hat Vorrang. Im Bestand mit Anschlussfinanzierung
           ist die heutige Darlehenssumme nicht die Kauffinanzierung: gemessen 2026-1132 rechnete der Bericht das Eigenkapital
           aus den Darlehen von heute zurück (Kaufseite falsch). Darlehen beim Kauf = Kosten minus Eigenkapital. Die Rate
           bleibt die echte Rate von heute (Leistbarkeit): Tilgung so, dass Darlehen beim Kauf x (Zins + Tilgung) diese Rate
           ergibt (Kern kaufEk). */
        if (typeof E.kaufEk === 'function') {
          var KE = E.kaufEk({ kosten: kp + nk.summe + e.sanierung, ek_abgeleitet: e.ek, ek_eingetragen: feld('ek'), rate_monat: F.rate, zins_pct: F.zins });
          if (KE.eingetragen) { e.ek = KE.ek; e.tilgung = KE.tilgung_pct; e.ek_eingetragen = true; }
        }
      }
      else e.ek = F.ek || 0;
    } catch (x) { e.ek = F.ek || 0; }
    return e;
  }
  function adresse() { return [(val('str') + ' ' + val('hnr')).trim(), (val('plz') + ' ' + val('ort')).trim()].filter(Boolean).join(', '); }

  /* ── Wert: gespeicherter Marktbericht des Objekts, sonst Wertanker der App ── */
  function wertHolen() {
    var ref = window._currentObjKey || null;
    if (!ref || !window.Auth || typeof Auth.apiCall !== 'function') return Promise.resolve(null);
    if (Bref === ref && B) return Promise.resolve(B);
    var F = fin(); wertLaeuft = true;
    return Auth.apiCall('/marktbericht/hauscheck-objekt', { method: 'POST', timeout: 90000, body: { ref: ref, darlehen: F.d1 || null, objektart: art() } })
      .then(function (b) { wertLaeuft = false; Bref = ref; B = b && b.verfuegbar ? b : { verfuegbar: false }; return B; }).catch(function () { wertLaeuft = false; return null; });
  }
  function wertInfo() {
    var W = B && B.verfuegbar && B.wert && B.wert.verfuegbar ? B.wert : null;
    if (W) {
      var vn = { sachwert: 'Sachwert', vergleichswert: 'Vergleichswert', ertragswert: 'Ertragswert' }[W.verfahren] || 'Wert';
      /* v5300h2 · im Erbbaurecht: der Wert des Rechts, Volleigentum daneben (backend routes/marktbericht.js) */
      var EB = W.erbbaurecht || null;
      var ebText = EB ? ', im Erbbaurecht' + (EB.vorlaeufig ? ' vorläufig' : '') + ' (Volleigentum ' + Math.round(EB.volleigentum).toLocaleString('de-DE') + ' €)' : '';
      return { betrag: W.betrag, name: (W.vollstaendig ? 'Verkehrswert' : 'Indikativer Wert (' + vn + ')') + (EB ? ' im Erbbaurecht' : ''), verfahren: vn, rechenweg: W.rechenweg || null, quelle: 'Marktbericht des Objekts, Stufe 3' + (B.stand ? ', Stand ' + String(B.stand).slice(0, 10).split('-').reverse().join('.') : '') + ebText, voll: !!W.vollstaendig, roh: W, erbbaurecht: EB };
    }
    var A = window.State && State.wert_anker;
    if (A && A.wert > 0) return { betrag: A.wert, name: (State.wert_basis_text || 'Wert aus dem Marktbericht').replace(/\s*\(.*$/, ''), verfahren: null, rechenweg: null, quelle: 'Marktbericht des Objekts', voll: false, roh: null };
    return null;
  }

  function rechnen() {
    if (rechnetGerade) return; var E = window.DpEigennutzerKern; if (!E) return;
    var e = eingabe();
    if (!(e.kp > 0 && e.wfl > 0 && e.bj > 1000)) { R = null; zeichnen(); return; }
    rechnetGerade = true;
    var mitWert = function () { var W = wertInfo(); var x = Object.assign({}, e, { wert: W ? { betrag: W.betrag } : null }); R = E.rechne(x, D); };
    /* erst ohne Warten auf den Marktbericht rechnen (der erste Abruf des Umfelds dauert), dann mit Wert nachziehen */
    E.daten(e.plz || '', e.bj, e.wfl, { mod_punkte: feld('mod_punkte'), objektart: e.objektart, ort: e.ort }).then(function (d) { D = d; mitWert(); })
      .catch(function () { R = null; }).then(function () { rechnetGerade = false; zeichnen(); hausScoreMerken();
        var vorher = B; wertHolen().then(function () { if (B !== vorher && D) { mitWert(); zeichnen(); hausScoreMerken(); } }); });
  }
  /* v5270f4 · Haus-Score ins Objekt (verstecktes Feld _haus_score, storage.js): die Objektkarte zeigt ihn statt des
     Investor-Scores, und die Sortierung nach Score nimmt ihn. Gespeichert wird nur, wenn er sich geändert hat. */
  function hausScore() { return R && R.ok && typeof R.gesamt === 'number' && isFinite(R.gesamt) ? Math.round(R.gesamt) : null; }
  function hausScoreMerken() {
    var f = $('_haus_score'), s = hausScore(); if (!f || s == null || !document.body.classList.contains('eig-obj')) return;
    if (String(f.value) === String(s)) return;
    f.value = String(s);
    clearTimeout(hausScoreMerken._t);
    hausScoreMerken._t = setTimeout(function () {
      try { if (typeof window.saveObj === 'function') window.saveObj(); } catch (e) {}
      try { if (typeof window.renderSaved === 'function') window.renderSaved(); } catch (e) {}
    }, 2500);
  }
  /* v5270f4 · Kontext für den Co-Piloten (copilot.js context()): nur Gelesenes, gerechnet wird nichts */
  function kontext() {
    var r = R && R.ok ? R : null, G = r && r.gruppen;
    var g = function (i) { return G && G[i] && G[i].s != null ? G[i].s : null; };
    return { modus: 'selbst_genutzt', haus_score: r ? r.gesamt : null, stufe: r ? stufe(r.gesamt).wort : null,
      preis_score: g(0), zustand_score: g(1), lage_score: g(2),
      leistbarkeit_quote_prozent: r && r.quote != null ? r.quote : null, leistbarkeit_ampel: r ? r.ampel || null : null,
      rate_monat_eur: r && r.rate != null ? Math.round(r.rate) : null, ersparte_miete_monat_eur: r && r.miete != null ? Math.round(r.miete) : null,
      kaufen_guenstiger_ab_jahr: r ? r.jahr || null : null,
      hinweis: 'Der Nutzer will selbst einziehen. Bewertet wird mit Haus-Score und Leistbarkeit, nicht mit Rendite.' };
  }

  /* ── Bausteine ─────────────────────────────────────────────────────── */
  /* D10 · 30.11.2026 · Prüfbericht D9 Befund 6: ohne Vergleichsmiete den Grund nennen (Mietspiegel endet, Ort unklar) */
  function mieteGrund(D, r) {
    var e = (r && r.miete_ende) || (D && D.mieteEnde) || null;
    if (e) return String(e);
    if ((r && r.ort_unklar) || (D && D.ortUnklar)) return 'Die Postleitzahl gehört zu mehreren Gemeinden, der Ort fehlt.';
    return 'Für diesen Ort und diese Größe liegt keine Vergleichsmiete vor.';
  }
  function karte(t, inner, cls) { return '<div class="eig-card' + (cls ? ' ' + cls : '') + '">' + (t ? '<h3>' + esc(t) + '</h3>' : '') + inner + '</div>'; }
  /* v5320e3 · ⓘ zum Begriff Erbbaurecht (tooltip-content.js tab1.erbbaurecht) */
  function erbTip(t) { return /Erbbaurecht/.test(String(t || '')) ? ' <span title="Erbbaurecht, umgangssprachlich Erbpacht. Das Grundstück gehört einem anderen, gezahlt wird ein jährlicher Erbbauzins." tabindex="0" style="cursor:help;opacity:.75" aria-label="Was ist das Erbbaurecht?">ⓘ</span>' : ''; }   /* title, weil die Hover-Hilfe nur an Feldkästen (.f) greift */
  function kz(l, w, sub) { return '<div class="eig-lbl">' + esc(l) + erbTip(l) + '</div><div class="eig-wert">' + w + '</div>' + (sub ? '<p>' + sub + '</p>' : ''); }
  function zeile(l, sub, w, s) { return '<tr' + (s ? ' class="s"' : '') + '><td>' + l + (sub ? '<small>' + sub + '</small>' : '') + '</td><td class="z">' + w + '</td></tr>'; }
  function ring(s) {
    var c = 2 * Math.PI * 34, f = Math.max(0, Math.min(100, s || 0)) / 100 * c;
    return '<svg width="96" height="96" viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="34" fill="none" stroke="rgba(127,127,127,.18)" stroke-width="7"/>'
      + '<circle cx="40" cy="40" r="34" fill="none" stroke="' + farbe(s) + '" stroke-width="7" stroke-linecap="round" stroke-dasharray="' + f.toFixed(1) + ' ' + c.toFixed(1) + '" transform="rotate(-90 40 40)"/>'
      + '<text x="40" y="47" text-anchor="middle" font-family="Space Grotesk,sans-serif" font-weight="700" font-size="22" fill="currentColor">' + (s == null ? '–' : s) + '</text></svg>';
  }
  function ampelPill(a) { return a ? '<span class="eig-pill ' + a + '">' + ({ gruen: 'gut tragbar', gelb: 'knapp', rot: 'zu hoch' })[a] + '</span>' : '<span class="eig-pill grau">Netto eintragen</span>'; }
  function balken(s) { return '<div class="eig-bar"><i style="width:' + Math.max(0, Math.min(100, s || 0)) + '%;background:' + farbe(s) + '"></i></div>'; }
  function kauflinie(reihe) {
    if (!reihe || reihe.length < 2) return '';
    var W = 560, H = 190, P = 34, max = 0, min = 0;
    reihe.forEach(function (p) { max = Math.max(max, p.kauf, p.mieten); min = Math.min(min, p.kauf, p.mieten); });
    var n = reihe.length - 1, sx = function (i) { return P + i / n * (W - P - 10); }, sy = function (v) { return H - 24 - (v - min) / ((max - min) || 1) * (H - 40); };
    var pfad = function (k) { return reihe.map(function (p, i) { return (i ? 'L' : 'M') + sx(i).toFixed(1) + ' ' + sy(p[k]).toFixed(1); }).join(' '); };
    var ticks = [0, 5, 10, 15, 20].filter(function (t) { return t <= n; }).map(function (t) { return '<text x="' + sx(t) + '" y="' + (H - 6) + '" font-size="10" text-anchor="middle" fill="currentColor" opacity=".6">' + t + ' J.</text>'; }).join('');
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" role="img" aria-label="Vermögen Kaufen gegen Mieten">'
      + '<line x1="' + P + '" x2="' + (W - 10) + '" y1="' + sy(0) + '" y2="' + sy(0) + '" stroke="rgba(127,127,127,.35)" stroke-dasharray="3 3"/>'
      + '<path d="' + pfad('kauf') + '" fill="none" stroke="var(--wl-c9a84c,#C9A84C)" stroke-width="3"/>'
      + '<path d="' + pfad('mieten') + '" fill="none" stroke="#7d8a99" stroke-width="2.5" stroke-dasharray="6 4"/>' + ticks
      + '<text x="' + (W - 12) + '" y="' + (sy(reihe[n].kauf) - 6) + '" font-size="11" text-anchor="end" fill="var(--wl-b8932f,#b8932f)" font-weight="700">Kaufen ' + eur(reihe[n].kauf) + '</text>'
      + '<text x="' + (W - 12) + '" y="' + (sy(reihe[n].mieten) + 15) + '" font-size="11" text-anchor="end" fill="#5d6a79" font-weight="700">Mieten und anlegen ' + eur(reihe[n].mieten) + '</text></svg>';
  }

  /* ── Förderung mit Bedingungsprüfung und Ratenwirkung ─────────────── */
  var KREDIT = { kfw124: 100000 };
  function foerderListe() {
    var FD = window.DpFoerderung, reg = window.DpFoerderregister; if (!FD || !reg) return { liste: [], nicht: [] };
    var e = eingabe(), F = fin();
    var res = FD.passend({ nutzung: 'eigen', kauf: true, baujahr: e.bj, energieklasse: e.energieklasse, kinder: HH.kinder, haushaltseinkommen: HH.hhe,
      einkommen_zve: HH.hhe, erste_immobilie: HH.erste, massnahmen: ['heizung', 'huelle'] }, reg);
    var drin = {}, liste = (res.liste || []).map(function (p) {
      drin[p.id] = 1;
      var teil = null, max = p.kredit_max || KREDIT[p.id] || null;
      if (p.art === 'kredit' && max && F.d1 > 0) teil = Math.min(max, F.d1);
      var zk = num(HH.kfwZins[p.id]), diff = teil && zk != null && F.zins != null && F.zins > zk ? teil * (F.zins - zk) / 1200 : null;
      return { id: p.id, name: p.name, art: p.art, betrag: p.betrag, warum: p.warum, url: p.url, pruefen: p.pruefen || [], status: (p.pruefen || []).length ? 'pruefen' : 'erfuellt', teil: teil, zins: zk, rate_diff: diff };
    });
    var nicht = [];
    var p308 = [].concat(reg.programme || [], reg.programme_eigen || []).filter(function (p) { return p.id === 'kfw308'; })[0];
    if (p308 && !drin.kfw308) {
      var gr = p308.einkommen_grenze ? p308.einkommen_grenze.basis + Math.max(0, (HH.kinder || 1) - 1) * (p308.einkommen_grenze.je_weiteres_kind || 0) : null;
      var grund = !(HH.kinder >= 1) ? 'nur für Familien mit mindestens einem Kind unter 18 (Kinder eintragen)'
        : HH.hhe != null && gr && HH.hhe > gr ? 'Haushaltseinkommen über der Grenze von ' + eur(gr)
        : e.energieklasse && !/^[FGH]$/.test(e.energieklasse) ? 'nur für Häuser mit Energieklasse F, G oder H, dieses hat ' + e.energieklasse : 'Bedingungen nicht erfüllt';
      nicht.push({ name: p308.name, grund: grund, url: p308.url });
    }
    nicht.push({ name: 'KfW 300 · Wohneigentum für Familien, Neubau', grund: 'nur für Neubau oder den Ersterwerb eines Neubaus' });
    return { liste: liste, nicht: nicht, stand: res.stand, hinweis: res.hinweis };
  }

  /* ── Inhalte je Reiter ─────────────────────────────────────────────── */
  function kopfZeile() {
    var a = adresse();
    return '<div class="eig-schalter-zeile"><span class="eig-lbl" style="margin-right:auto;align-self:center">Selbst genutzt · ' + esc((REITER.filter(function (r) { return r[0] === aktiv; })[0] || [0, ''])[1]) + (a ? ' · ' + esc(a) : '') + '</span></div>';
  }
  function fehlt() {
    var f = []; if (!(feld('kp') > 0)) f.push('Kaufpreis (Reiter Preis und Wert)'); if (!(feld('wfl') > 0)) f.push('Wohnfläche (Reiter Haus)'); if (!(feld('baujahr') > 1000)) f.push('Baujahr (Reiter Haus)');
    return f;
  }
  function inhalt(k) {
    var e = eingabe(), F = fin(), W = wertInfo();
    if (art() === 'mfh' || art() === 'anders') return karte('Für dieses Objekt passt der Modus nicht', '<p>' + esc(window.DpEigennutzerKern ? DpEigennutzerKern.MFH_HINWEIS : 'Der Eigennutzer-Modus gilt für Einfamilien-, Zweifamilien-, Doppel- und Reihenhaus und die Eigentumswohnung.') + '</p>');
    var f = fehlt();
    if (f.length && k !== 'haus' && k !== 'preis' && k !== 'fin') return karte('Noch zu wenig Angaben', '<p>Für die Auswertung fehlen: ' + esc(f.join(', ')) + '.</p>');
    if (!R && !f.length) return karte('', '<p>Wird gerechnet …</p>');
    var r = R && R.ok ? R : null, K = r && r.kern, G = r && r.gruppen;
    if (k === 'ueberblick') {
      var st = stufe(r.gesamt);
      return '<div class="eig-kopf">' + ring(r.gesamt) + '<div><div class="eig-lbl">Haus-Score</div><h2>Ist das Haus gut? ' + esc(st.wort) + '.</h2>'
        + '<p>Preis 35 %, Zustand 35 %, Lage 30 %. Ob es zu dir passt, zeigt die Leistbarkeit daneben.</p></div></div>'
        + '<div class="eig-grid">' + G.slice(0, 3).map(function (g) { return karte(g.k, '<div class="eig-wert" style="color:' + farbe(g.s) + '">' + (g.s == null ? '–' : g.s) + '<span style="font-size:13px;color:var(--muted,#8a826f)"> / 100</span></div>' + balken(g.s) + '<p>' + esc(g.t) + '</p>'); }).join('')
        + karte('Leistbarkeit', '<div class="eig-wert">' + (r.quote != null ? pz(r.quote, 0) : '–') + '</div>' + ampelPill(r.ampel) + '<p>' + (r.quote != null ? 'Rate und Wohnkosten vom Netto-Einkommen.' : 'Im Reiter Finanzierung das Netto eintragen.') + '</p>') + '</div>'
        + '<div class="eig-grid" style="margin-top:12px">'
        + karte('', kz(W ? W.name : 'Wert', W ? eur(W.betrag) : '–', W ? esc(W.quelle) : wertLaeuft ? 'Der Wert aus dem Marktbericht wird geholt …' : 'Im Reiter Haus den Marktbericht Stufe 3 abrufen.'))
        + karte('', F.d1 > 0 ? kz('Rate im Monat', eur(F.rate || r.rate), (F.mehrere ? 'im Mittel Zins ' : 'Zins ') + pz(F.zins, 2) + ', Tilgung ' + pz(F.tilg, 1) + ', ' + F.bindj + ' Jahre fest') : kz('Rate im Monat', 'keine', 'Kauf ohne Darlehen. Im Reiter Finanzierung lässt sich eines eintragen.'))
        + karte('', kz('Ersparte Miete', r.miete ? eur(r.miete) + ' <span style="font-size:13px">im Monat</span>' : 'keine', r.miete ? esc((D && D.quelle) || 'Vergleichsmiete') + ', Mittelwert' : esc(mieteGrund(D, r))))
        + karte('', kz('Kaufen oder mieten', r.jahr ? 'ab Jahr ' + r.jahr : 'nicht in 20 J.', r.jahr ? 'Ab dann ist Kaufen günstiger als Mieten und Anlegen.' : 'In 20 Jahren wird Kaufen hier nicht günstiger.')) + '</div>'
        + karte('Kurzurteil', '<ul>' + (K.urteil || []).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>', '')
        + '<div class="eig-card" style="margin-top:12px;display:flex;gap:14px;align-items:center;flex-wrap:wrap"><div style="flex:1;min-width:220px"><h3>Haus-Bericht als PDF</h3><p>Score, Wert nach ImmoWertV mit Rechenweg, Finanzierung, Förderung mit Ratenwirkung, Lage und Umfeld, Besichtigung und eine Seite für die Bank. Gedruckt wird im Browser, das Netto verlässt ihn nicht.</p><p class="eig-hinweis" id="eig_pdf_msg"></p></div><button type="button" class="eig-btn" id="eig_pdf">Haus-Bericht (PDF)</button></div>';
    }
    if (k === 'haus') {
      if (!r) return '<div class="eig-unter">Angaben zum Haus</div>';
      var Z = K.haus.gruppen.zustand, H = K.leistbarkeit.heizung || {}, mp = feld('mod_punkte');
      return '<div class="eig-grid">'
        + karte('Zustand', '<div class="eig-wert" style="color:' + farbe(Z.score) + '">' + Z.score + '<span style="font-size:13px;color:var(--muted,#8a826f)"> / 100</span></div>' + balken(Z.score)
          + '<p>Baujahr ' + e.bj + (mp != null ? ', ' + kom(mp, 0) + ' Modernisierungspunkte nach Anlage 2 ImmoWertV' : ', ohne Modernisierungspunkte') + '.</p><ul>' + Z.punkte.concat(Z.hinweise).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>')
        + karte('Energie und Heizung', kz('Heizkosten im Monat', eur(K.leistbarkeit.aufstellung && (K.leistbarkeit.aufstellung.filter(function (x) { return /Heiz/.test(x.l); })[0] || {}).eur),
            (H.kwh_qm ? kom(H.kwh_qm, 0) + ' kWh je m² und Jahr' : '') + (e.energieklasse ? ', Energieklasse ' + esc(e.energieklasse) : ', ohne Energieklasse') + '. ' + esc(H.herkunft || ''))
          + '<p class="eig-hinweis">Heizungen über 30 Jahre: Erneuerung einplanen. Eine Austauschpflicht gibt es seit dem 29.07.2026 nicht mehr (Gebäudemodernisierungsgesetz).</p>')
        + karte('Was genauer macht', '<ul><li>Modernisierungspunkte unten im Reiter Objekt eintragen</li><li>Energieklasse aus dem Ausweis wählen</li><li>Marktbericht Stufe 3 abrufen, dann rechnet der Wert nach ImmoWertV</li></ul>')
        + '</div><div class="eig-unter">Angaben zum Haus · Reiter Objekt</div>';
    }
    if (k === 'preis') {
      if (!r) return '<div class="eig-unter">Kaufpreis und Nebenkosten</div>';
      var NK = K.nebenkosten || {}, ab = K.haus.gruppen.preis && K.haus.gruppen.preis.abweichung_pct;
      var rw = W && W.rechenweg && W.rechenweg.length ? '<table class="eig-tab">' + W.rechenweg.slice(0, 12).map(function (z) {
          var w = typeof z.wert === 'number' ? eur(z.wert) : typeof z.faktor === 'number' ? '× ' + kom(z.faktor, 3) : '';
          return zeile(esc(z.pos || ''), z.detail ? esc(z.detail) : '', w);
        }).join('') + zeile('<b>' + esc(W.name) + '</b>' + erbTip(W.name), '', eur(W.betrag), 1) + '</table>' : '';
      return '<div class="eig-grid zwei">'
        + karte('Preis gegen Wert', W ? '<table class="eig-tab">' + zeile('Kaufpreis', e.wfl ? eur(e.kp / e.wfl) + ' je m²' : '', eur(e.kp)) + zeile(esc(W.name) + erbTip(W.name), esc(W.quelle), eur(W.betrag))
            + zeile(ab == null ? 'Abstand' : ab > 0 ? 'Du zahlst mehr als den Wert' : 'Du zahlst weniger als den Wert', '', ab == null ? '–' : pz(Math.abs(ab), 1), 1) + '</table>'
            + (W.voll ? '' : '<p class="eig-hinweis">Indikativ, kein Verkehrswert. Mit Marktbericht Stufe 3 und allen Pflichtangaben rechnet DealPilot den Wert nach ImmoWertV.</p>')
          : '<p>Für dieses Objekt liegt noch kein Marktbericht vor. Im Reiter Haus unter „Marktbericht abrufen“ Stufe 3 wählen. ' + (e.objektart === 'etw' ? 'Bei der Wohnung führt der Vergleichswert.' : 'Beim selbst genutzten Haus führt der Sachwert.') + '</p>')
        + karte('Kaufnebenkosten', '<table class="eig-tab">' + zeile('Grunderwerbsteuer', '', eur(NK.grest)) + zeile('Notar', '', eur(NK.notar)) + zeile('Grundbuch', '', eur(NK.grundbuch)) + zeile('Makler', 'Käuferanteil', eur(NK.makler)) + (NK.sonstige > 0 ? zeile('Sonstige', '', eur(NK.sonstige)) : '') + zeile('Summe', pz(NK.pct, 1) + ' vom Kaufpreis', eur(NK.summe), 1) + '</table>')
        + (rw ? karte((W.verfahren || 'Wert') + ' · Rechenweg', rw) : '')
        + karte('Preis gegen Miete', kz('Jahresmieten', kom(r.faktor, 1), 'So viele Jahre Miete zahlst du mit dem Kaufpreis, gemessen an der ersparten Miete. Üblich sind rund 22 bis 26.'))
        + '</div><div class="eig-unter">Kaufpreis und Kosten · Reiter Investition</div>';
    }
    if (k === 'lage') {
      var d = D || {}, U = B && B.umfeld;
      return '<div class="eig-grid">' + karte('', kz('Makrolage', (d.makro != null ? d.makro : '–') + ' <span style="font-size:13px">von 100</span>', esc(d.gebiet || '')))
        + karte('', kz('Leerstand', d.leer === 'gut' ? 'niedrig' : d.leer ? 'erhöht' : '–', 'am Ort'))
        + karte('', kz('Bevölkerung', d.bev != null ? (d.bev > 0 ? '+' : '') + kom(d.bev, 1) + ' %' : '–', 'Entwicklung je Jahr'))
        + karte('', kz('Lage im Score', G[2].s == null ? '–' : G[2].s, 'aus Makrolage, Leerstand und Bevölkerung')) + '</div>'
        + (function () {
          var RG = B && B.region, AO = B && B.am_ort, z = [];
          if (RG && RG.brw) z.push(zeile('Bodenrichtwert', RG.brw.stichtag ? 'Stichtag ' + RG.brw.stichtag.split('-').reverse().join('.') + (RG.brw.vor_qm ? ', davor ' + eur(RG.brw.vor_qm) + ' je m²' : '') : '', eur(RG.brw.qm) + ' je m²'));
          if (RG && RG.zensus && RG.zensus.gemeinde) { var g0 = RG.zensus.gemeinde; if (g0.leerstand_pct != null) z.push(zeile('Leerstand', esc(g0.name || '') + ', Zensus 2022', pz(g0.leerstand_pct, 1))); if (g0.eigentum_pct != null) z.push(zeile('Eigentumsquote', esc(g0.name || ''), pz(g0.eigentum_pct, 1))); }
          ((RG && RG.werte) || []).slice(0, 5).forEach(function (w) { z.push(zeile(esc(w.label), (w.gebiet ? esc(w.gebiet) : '') + (w.jahr ? ', ' + w.jahr : ''), (w.vorzeichen && w.wert > 0 ? '+' : '') + kom(w.wert, w.nachkomma != null ? w.nachkomma : 1) + ' ' + esc(w.einheit || ''))); });
          var m = [];
          if (AO && AO.wert) m.push(zeile('Marktpreisindikation', 'aus Angebotspreisen' + (AO.abschlag_pct ? ', nach ' + kom(AO.abschlag_pct, 0) + ' % Abschlag' : '') + ', kein Verkehrswert', eur(AO.wert)));
          if (AO && AO.kauf && AO.kauf.median) m.push(zeile('Angebotspreise am Ort', 'Median' + (AO.kauf.n ? ' aus ' + AO.kauf.n + ' Angeboten' : '') + ', aktueller Marktdurchschnitt', eur(AO.kauf.median) + ' je m²'));
          if (AO && AO.miete && AO.miete.median) m.push(zeile('Angebotsmieten am Ort', 'Median' + (AO.miete.n ? ' aus ' + AO.miete.n + ' Angeboten' : ''), kom(AO.miete.median, 2) + ' € je m²'));
          if (AO && AO.preis_trend_pct != null) m.push(zeile('Preisentwicklung', 'je Jahr', (AO.preis_trend_pct > 0 ? '+' : '') + pz(AO.preis_trend_pct, 1)));
          return (z.length || m.length) ? '<div class="eig-grid zwei" style="margin-top:12px">' + (z.length ? karte('Region', '<table class="eig-tab">' + z.join('') + '</table>') : '') + (m.length ? karte('Markt am Ort', '<table class="eig-tab">' + m.join('') + '</table>') : '') + '</div>' : '';
        })()
        + karte('Umfeld', U && U.ok ? '<table class="eig-tab">' + U.kategorien.filter(function (c) { return c.naechster; }).slice(0, 12).map(function (c) {
            return zeile(esc(c.label), esc(c.naechster.name || ''), (c.naechster.luftlinie_m >= 1000 ? kom(c.naechster.luftlinie_m / 1000, 1) + ' km' : c.naechster.luftlinie_m + ' m') + (c.naechster.fuss_min ? ' · ' + c.naechster.fuss_min + ' Min.' : ''));
          }).join('') + '</table><p class="eig-hinweis">' + esc(U.vermerk || '') + '</p>' : '<p>Das Umfeld (Supermarkt, Schule, Arzt, Bus und Bahn) kommt mit dem Marktbericht Stufe 3 des Objekts.</p>', '');
    }
    if (k === 'fin') {
      var L = K ? K.leistbarkeit : null;
      var rs = F.rs, ra = F.rate_an, az = F.anschl_z;
      var szen = rs > 0 && F.tilg != null ? [az || null, (F.zins || 0) + 1, (F.zins || 0) + 2].filter(function (z, i, a) { return z != null && a.indexOf(z) === i; }).map(function (z) { return zeile('Anschluss zu ' + pz(z, 2), '', eur(rs * (z + F.tilg) / 1200)); }).join('') : '';
      return '<div class="eig-grid zwei">'
        + karte('Darlehen und Rate', '<table class="eig-tab">' + zeile('Darlehen', F.mehrere ? 'alle Darlehen zusammen' : '', F.d1 > 0 ? eur(F.d1) : 'keines')
          + (F.d1 > 0 ? zeile('Zins', (F.mehrere ? 'Mittel, ' : '') + 'fest für ' + F.bindj + ' Jahre', pz(F.zins, 2)) + zeile('Tilgung', F.mehrere ? 'Mittel, anfänglich' : 'anfänglich', pz(F.tilg, 1)) + zeile('Rate im Monat', '', eur(F.rate), 1) + zeile('Restschuld nach ' + F.bindj + ' Jahren', '', eur(rs)) + szen : zeile('Rate im Monat', 'Kauf ohne Darlehen', 'keine', 1)) + '</table>'
          + (F.d1 == null ? '<p class="eig-hinweis">Unten im Reiter Finanzierung das Darlehen eintragen.</p>' : !(F.d1 > 0) ? '<p class="eig-hinweis">Ohne Darlehen gekauft. Für eine Finanzierung unten im Reiter Finanzierung das Darlehen eintragen.</p>' : ''))
        + karte('Leistbarkeit', '<label class="eig-lbl" for="eig_netto">Netto-Haushaltseinkommen im Monat</label><input id="eig_netto" class="eig-in" inputmode="decimal" placeholder="z. B. 5.200" value="' + (HH.netto != null ? esc(HH.netto.toLocaleString('de-DE')) : '') + '">'
          + (L ? '<p>' + (L.quote != null ? 'Rate und alle Wohnkosten liegen bei <b>' + pz(L.quote, 0) + '</b> vom Netto. ' + ampelPill(L.ampel) : 'Netto eintragen, dann rechnen wir die Belastung. Gut tragbar bis 40 %, knapp bis 50 %.') + '</p>'
            + '<table class="eig-tab">' + (L.aufstellung || []).map(function (x) { return zeile((x.teil ? '&nbsp;&nbsp;' : '') + esc(String(x.l).replace(/ \(.*\)$/, '')), x.herkunft ? esc(x.herkunft) : '', eur(x.eur), x.summe); }).join('') + '</table>' : '')
          + '<p class="eig-hinweis">Bleibt nur auf dieser Seite. Wird nicht gespeichert und nicht übertragen.</p>')
        + (B && B.belw && B.belw.verfuegbar && ((window.DealPilotConfig && DealPilotConfig.beleihungswert) || {}).imPdf !== false /* belw-aus-2 · Marcel 11.12.2026: BelWertV raus, bis der Kern nachgeprüft ist */ ? karte('Für die Bank', kz('Beleihungswert, indikativ', eur(B.belw.beleihungswert), 'nach § 4 Abs. 2 BelWertV für selbst genutztes Wohneigentum' + (B.belw.auslauf_pct != null ? ', Auslauf ' + pz(B.belw.auslauf_pct, 0) : '')) + (B.belw.hinweise || []).map(function (t) { return '<p class="eig-hinweis">' + esc(t) + '</p>'; }).join('')) : '')
        + '</div><div class="eig-unter">Darlehen · Reiter Finanzierung</div>';
    }
    if (k === 'kaufen') {
      var re = K.kaufen_mieten.reihe || [], j10 = re[10], j20 = re[20];
      return '<div class="eig-grid">' + karte('', kz('Ersparte Miete', r.miete ? eur(r.miete) + ' <span style="font-size:13px">im Monat</span>' : 'keine', r.miete ? esc((D && D.quelle) || 'Vergleichsmiete') + ', Mittelwert, ' + kom(K.miete.qm, 2) + ' € je m²' : esc(mieteGrund(D, r))))
        + karte('', kz('Nach 10 Jahren', j10 ? eur(j10.kaufen) : '–', j10 ? 'Mieten und Anlegen: ' + eur(j10.mieten) : ''))
        + karte('', kz('Nach 20 Jahren', j20 ? eur(j20.kaufen) : '–', j20 ? 'Mieten und Anlegen: ' + eur(j20.mieten) : ''))
        + karte('', kz('Kaufen lohnt', r.jahr ? 'ab Jahr ' + r.jahr : 'nicht in 20 J.', '')) + '</div>'
        + karte('Vermögen im Vergleich', kauflinie(re.map(function (p) { return { kauf: p.kaufen, mieten: p.mieten }; }))
          + '<p class="eig-hinweis">Annahmen: Wert +' + kom(K.kaufen_mieten.annahmen.wertsteigerung_pct, 1) + ' % und Miete +' + kom(K.kaufen_mieten.annahmen.mietsteigerung_pct, 1) + ' % im Jahr, Eigenkapital und Differenz angelegt zu ' + kom(K.kaufen_mieten.annahmen.anlagezins_pct, 1) + ' %.</p>', '');
    }
    if (k === 'foerder') {
      var FL = foerderListe();
      var form = '<div class="eig-grid" style="margin-bottom:12px">'
        + karte('', '<label class="eig-lbl" for="eig_kinder">Kinder unter 18</label><input id="eig_kinder" class="eig-in" inputmode="numeric" value="' + (HH.kinder != null ? HH.kinder : '') + '" placeholder="0">')
        + karte('', '<label class="eig-lbl" for="eig_hhe">Zu versteuerndes Haushaltseinkommen im Jahr</label><input id="eig_hhe" class="eig-in" inputmode="decimal" value="' + (HH.hhe != null ? esc(HH.hhe.toLocaleString('de-DE')) : '') + '" placeholder="z. B. 78.000">')
        + karte('', '<label class="eig-lbl"><input type="checkbox" id="eig_erste"' + (HH.erste ? ' checked' : '') + '> Erste eigene Wohnimmobilie</label><p class="eig-hinweis">Diese Angaben bleiben auf dieser Seite.</p>') + '</div>';
      var rows = FL.liste.map(function (p) {
        return '<tr><td><b>' + esc(p.name) + '</b><small>' + esc(p.warum || '') + '</small><small>' + esc(p.betrag || '') + '</small>'
          + (p.url ? '<small><a href="' + esc(p.url) + '" target="_blank" rel="noopener">Zum Programm</a></small>' : '') + '</td>'
          + '<td class="z" style="white-space:normal;min-width:150px">' + (p.status === 'erfuellt' ? '<span class="eig-pill gruen">erfüllt</span>' : '<span class="eig-pill gelb">prüfen</span><small>' + esc(p.pruefen.join(', ')) + '</small>')
          + (p.art === 'kredit' && p.teil ? '<small style="margin-top:6px">KfW-Zins laut Konditionen</small><input class="eig-in" data-kfw="' + esc(p.id) + '" inputmode="decimal" placeholder="z. B. 3,1" value="' + (HH.kfwZins[p.id] != null ? esc(String(HH.kfwZins[p.id]).replace('.', ',')) : '') + '" style="max-width:110px;margin-left:auto">'
            + (p.rate_diff ? '<small style="color:#2f8a57;font-weight:600">Mit ' + eur(p.teil) + ' davon: Rate −' + eur(p.rate_diff) + ' im Monat</small>' : '') : '')
          + '</td></tr>';
      }).join('');
      return form + karte('Programme für dich', FL.liste.length ? '<table class="eig-tab">' + rows + '</table>' : '<p>Für diese Angaben ist kein Programm hinterlegt.</p>')
        + (FL.nicht.length ? karte('Nicht passend', '<table class="eig-tab">' + FL.nicht.map(function (n) { return zeile(esc(n.name), esc(n.grund), '<span class="eig-pill rot">nein</span>'); }).join('') + '</table>') : '')
        + '<p class="eig-hinweis">' + esc(FL.hinweis || '') + ' Die Ratenwirkung rechnet den Förderkredit zum eingetragenen Zins statt zum Bankzins, bei gleicher Tilgung. Stand Förderregister ' + esc(FL.stand || '') + '. DealPilot vermittelt keine Förderung.</p>';
    }
    if (k === 'unterlagen') {
      var BS = window.DpBesichtigung;
      return karte('Risiken aus Objekt und Unterlagen', K ? '<ul>' + K.haus.gruppen.zustand.hinweise.concat(K.haus.gruppen.zustand.punkte).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' : '<p>–</p>')
        + '<div class="eig-unter">Besichtigung nach Baujahr und Unterlagen</div>'
        + (BS && BS.html ? '<div class="eig-card">' + BS.html() + '</div>' : karte('', '<p>Die Checkliste ist gerade nicht geladen.</p>'));
    }
    return '';
  }

  function zeichnen() {
    var p = $('eig-panel'); if (!p || !document.body.classList.contains('eig-obj')) return;
    var y = window.scrollY;
    p.innerHTML = kopfZeile() + inhalt(aktiv);
    document.body.setAttribute('data-eig-sec', SEC[aktiv] || '');
    var bs = document.querySelectorAll('nav.eig-tabs .tab');
    for (var i = 0; i < bs.length; i++) bs[i].classList.toggle('active', bs[i].getAttribute('data-eig') === aktiv);
    schalterZeigen();
    if (Math.abs(window.scrollY - y) > 2) window.scrollTo(0, y);
  }

  /* ── v5420h4 · Darlehen für den Bericht (Seite „Deine Darlehen“) ─────────
     Je Darlehen aus dem Reiter Finanzierung der Verlauf über den Kern DpDarlehenWeitere.verlauf (Bindung,
     danach Anschluss mit gleicher Rate). Anschlusszins: der am Darlehen eingetragene (Haken „eigene
     Anschlussfinanzierung“ und Zins), sonst der Bauzins von heute für die Beleihung am Ende der Bindung. */
  function monatAus(s) {
    var m = String(s || '').trim().match(/^(\d{1,2})[.\/](\d{4})$/); if (m) return { y: +m[2], m: +m[1] };
    m = String(s || '').trim().match(/^\d{1,2}\.(\d{1,2})\.(\d{4})$/); if (m) return { y: +m[2], m: +m[1] };   /* v5440h5 · TT.MM.JJJJ wie im Kontoauszug */
    m = String(s || '').trim().match(/^(\d{4})-(\d{1,2})/); return m ? { y: +m[1], m: +m[2] } : null;
  }
  /* v5440h5 · Stand laut Bank aus dem Reiter Finanzierung (Felder dN_bank_rs, dN_bank_am, dN_bank_rate,
     dN_bind_bis). Ohne Restschuld und Monat kein Stand: dann rechnet der Kern ab Auszahlung wie bisher. */
  function bankStandFeld(d) {
    var rs = feld(d + '_bank_rs'), am = monatAus(val(d + '_bank_am'));
    if (!(rs > 0) || !am) return null;
    return { rs: rs, am: am, rate: feld(d + '_bank_rate'), bind_bis: monatAus(val(d + '_bind_bis')) };
  }
  function darlehenAufstellung(wert) {
    var K = window.DpDarlehenWeitere; if (!K || typeof K.verlauf !== 'function') return null;
    var jetzt = new Date(), heute = { y: jetzt.getFullYear(), m: jetzt.getMonth() + 1 };
    var start1 = monatAus(val('d1_auszahl'));
    if (!start1) { try { start1 = monatAus(window.DealPilotAnteilig && DealPilotAnteilig.getFinanzierungStartDate ? DealPilotAnteilig.getFinanzierungStartDate() : ''); } catch (x) {} }
    var an = function (id) { var c = $(id); return !!(c && c.checked); };
    var roh = [];
    if (feld('d1') > 0) roh.push({ bez: 'Darlehen I', betrag: feld('d1'), zins: feld('d1z'), tilg: val('d1_type') === 'tilgungsaussetzung' ? 0 : feld('d1t'),
      art: val('d1_type') === 'tilgungsaussetzung' ? 'tilgungsaussetzung' : 'annuitaet', bindj: feld('d1_bindj') || 10, start: start1,
      anschl_zins: an('d1_anschl_enable') ? feld('anschl_z') : null, st_pct: feld('d1_st_pct'), bank: bankStandFeld('d1') });
    if (an('d2_enable') && feld('d2') > 0) roh.push({ bez: 'Darlehen II', betrag: feld('d2'), zins: feld('d2z'), tilg: val('d2_type') === 'tilgungsaussetzung' ? 0 : feld('d2t'),
      art: val('d2_type') === 'tilgungsaussetzung' ? 'tilgungsaussetzung' : 'annuitaet', bindj: feld('d2_bindj') || 10, start: monatAus(val('d2_auszahl')) || start1,
      anschl_zins: an('d2_anschl_enable') ? feld('d2_az') : null, st_pct: feld('d2_st_pct'), bank: bankStandFeld('d2') });
    try {
      K.lesen(val('darlehen_weitere')).forEach(function (x, i) {
        roh.push({ bez: K.name(x, i), betrag: x.betrag, zins: x.zins, tilg: x.tilg, art: x.art, bindj: x.bindj || 10,
          start: x.start_jahr ? { y: x.start_jahr, m: 1 } : start1 });
      });
    } catch (x) {}
    roh = roh.filter(function (x) { return x.start; });
    if (!roh.length) return null;
    /* Bauzins heute zur Beleihung am Ende der Bindung (Summe der Restschulden gegen den Wert), 10 Jahre */
    var vor = roh.map(function (x) { return K.verlauf(x, { heute: heute }); }).filter(Boolean);
    var rsB = vor.reduce(function (s, v) { return s + (v.rs_bindung || 0); }, 0);
    var ltv = wert > 0 ? rsB / wert * 100 : 80, mz = null;
    try { if (D && typeof D.zinsFn === 'function') mz = num(D.zinsFn(ltv, 10)); } catch (x) {}
    /* v5440h5b · Marcel 30.11.2026: „wir können doch auf unsere indikativen Zinsen zurückgreifen“. Der Anschluss nimmt
       den indikativen Zins der App (D.zinsFn, /market-rates/bauzins, Beleihungsstufe aus dem Auslauf) zu der
       Zinsbindung, die der Restlaufzeit ab Anschluss am nächsten liegt (bei Gleichstand die kürzere). Erst mit 10 Jahren
       rechnen, daraus die Restlaufzeit, dann einmal mit der gewählten Bindung nachrechnen. Der Kern bekommt nur den Zins. */
    var BIND = (D && D.zinsBindungen && D.zinsBindungen.length ? D.zinsBindungen : [5, 10, 15, 20]);
    var zinsZu = function (bj) { try { return D && typeof D.zinsFn === 'function' ? num(D.zinsFn(ltv, bj)) : null; } catch (x) { return null; } };
    var naechste = function (jahre) { var b = 10, d0 = Infinity; BIND.forEach(function (x) { var dd = Math.abs(x - jahre); if (dd < d0 - 1e-9) { d0 = dd; b = x; } }); return b; };
    var liste = roh.map(function (x) {
      var v = K.verlauf(x, { heute: heute, marktzins: mz });
      if (!v || !v.anschluss || v.anschluss.herkunft !== 'annahme' || !mz) return v;
      var bj = 10;
      if (v.schuldenfrei && v.anschluss_ab) bj = naechste((v.schuldenfrei.y * 12 + v.schuldenfrei.m - v.anschluss_ab.y * 12 - v.anschluss_ab.m + 1) / 12);
      var z2 = bj !== 10 ? zinsZu(bj) : mz;
      if (z2 && z2 !== mz) v = K.verlauf(x, { heute: heute, marktzins: z2 });
      if (v && v.anschluss) { v.anschluss.bindj = bj; v.anschluss.stand = D && D.zinsStand || null; }
      return v;
    }).filter(Boolean);
    return { liste: liste, heute_jahr: heute.y, heute_monat: heute.m, marktzins: mz, zins_stand: D && D.zinsStand || null, stand: String(heute.m).padStart(2, '0') + '/' + heute.y };
  }

  /* ── PDF ───────────────────────────────────────────────────────────── */
  function pdf() {
    var btn = $('eig_pdf'), msg = $('eig_pdf_msg');
    if (!window.DpHausCheckAblauf || !R || !R.ok) { if (msg) msg.textContent = 'Erst Kaufpreis, Wohnfläche und Baujahr eintragen.'; return; }
    btn.disabled = true; if (msg) msg.textContent = 'Der Bericht wird gebaut …';
    var e = eingabe(), FL = foerderListe();
    var W = wertInfo(); e.wert = W ? { betrag: W.betrag } : null;
    try { e.darlehen = darlehenAufstellung(W ? W.betrag : null); } catch (x) { e.darlehen = null; }   /* v5420h4 */
    var bericht = B && B.verfuegbar ? B : {};
    if (!bericht.wert && W) bericht = Object.assign({}, bericht, { wert: { verfuegbar: true, vollstaendig: false, betrag: W.betrag, verfahren: null } });
    DpHausCheckAblauf.html({ e: e, d: D || {}, bericht: bericht, adresse: adresse(),
      foerderung: FL.liste.map(function (p) { return { name: p.name, warum: p.warum, betrag: p.betrag, status: p.status, pruefen: p.pruefen, teil: p.teil, zins: p.zins, rate_diff: p.rate_diff }; }) })
      .then(function (x) { window.DpDokument.vorschau(x.html, 'Haus-Bericht'); if (msg) msg.textContent = W ? '' : 'Ohne Marktbericht Stufe 3 fehlt im Bericht der Wert nach ImmoWertV.'; })
      .catch(function (err) { if (msg) msg.textContent = (err && err.message) || 'Der Bericht ging gerade nicht.'; })
      .then(function () { btn.disabled = false; });
  }

  /* ── Umschalter und Leiste ─────────────────────────────────────────── */
  function schalterHtml() { return '<div class="eig-schalter" role="group" aria-label="Nutzung"><span>Nutzung</span><button type="button" data-n="vermieten">Vermieten</button><button type="button" data-n="eigen">Selbst nutzen</button></div>'; }
  function anzeigeHtml() { return '<div class="eig-nutz-anz"><span>Nutzung</span><b data-eig-nutz-wert>Vermieten</b><button type="button" class="eig-nutz-aendern">ändern</button></div>'; }
  function schalterZeigen() {
    var wz = document.querySelectorAll('[data-eig-nutz-wert]'); for (var j = 0; j < wz.length; j++) wz[j].textContent = val('_nutzung') === 'eigen' ? 'Selbst nutzen' : 'Vermieten';
    var eig = val('_nutzung') === 'eigen', bs = document.querySelectorAll('.eig-schalter button');
    for (var i = 0; i < bs.length; i++) bs[i].classList.toggle('an', (bs[i].getAttribute('data-n') === 'eigen') === eig);
  }
  /* v5270f4 · Nutzungsart im Reiter Haus folgt dem Modus (davon hängt der Zinssatz im Marktbericht ab) */
  function nutzungsartSetzen(eig) {
    var na = $('nutzungsart'); if (!na) return false;
    var soll = eig ? 'eigennutzung' : 'kapitalanlage';
    if (na.value === soll) return false;
    na.value = soll;
    try { na.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {}
    return true;
  }
  function nutzung(n) {
    var f = $('_nutzung'); if (!f) return;
    f.value = n === 'eigen' ? 'eigen' : '';
    nutzungsartSetzen(n === 'eigen');
    if (n === 'eigen') aktiv = 'ueberblick';
    anwenden();
    try { if (typeof window.saveObj === 'function') window.saveObj(); } catch (e) {}
  }
  function anwenden() {
    var eig = val('_nutzung') === 'eigen';
    document.body.classList.toggle('eig-obj', eig);
    if (!eig) document.body.removeAttribute('data-eig-sec');
    if (eig) nutzungsartSetzen(true);   /* v5270f4 · selbst genutzte Objekte aus der Zeit vor v5270f4 */
    schalterZeigen();
    if (eig) { R = null; zeichnen(); rechnen(); }
  }
  /* v5200e2 · Karten und Hinweise ohne eigene ID, die im Eigennutzer-Modus nichts sagen: per Überschrift gefunden, Klasse eig-weg wirkt nur unter body.eig-obj */
  function vermieterTeileMarkieren() {
    var s3 = $('s3'); if (!s3) return;
    [].forEach.call(s3.querySelectorAll('.card'), function (k) { var ct = k.querySelector('.ct'); if (ct && /Was für die Finanzierung spricht/i.test(ct.textContent)) k.classList.add('eig-weg'); });
    var dw = $('dw-card'), h = dw && dw.querySelector('.hint'); if (h && /DSCR/.test(h.textContent)) h.classList.add('eig-weg');
  }
  /* Satz im Deckungshinweis (calc.js schreibt ihn bei jeder Rechnung neu): im Eigennutzer-Modus ohne Rendite-Begründung */
  var EKR = ' — die EK-Rendite sähe zu gut aus.';
  function satzEntmieten() {
    var z = $('kd-zeile'); if (!z || !document.body.classList.contains('eig-obj')) return;
    for (var n = z.lastChild; n; n = n.previousSibling) if (n.nodeType === 3 && n.nodeValue.indexOf(EKR) >= 0) n.nodeValue = n.nodeValue.replace(EKR, '.');
  }
  function aufbau() {
    if ($('eig-panel')) return true;
    var nav = document.querySelector('nav.tabs'), s0 = $('s0');
    if (!nav || !s0) return false;
    var st = document.createElement('style'); st.id = 'eig-css'; st.textContent = CSS; document.head.appendChild(st);
    var en = document.createElement('nav'); en.className = 'tabs eig-tabs';
    en.innerHTML = REITER.map(function (r) { return '<button class="tab" type="button" data-eig="' + r[0] + '"><span class="tab-ico" data-ico="' + r[2] + '"></span><span class="tab-lbl">' + r[1] + '</span></button>'; }).join('') + schalterHtml();
    nav.parentNode.insertBefore(en, nav.nextSibling);
    /* Umschalter im Reiter Objekt, über dem Formular */
    /* v5650 · Marcel 02.12.2026: im Reiter Objekt keine zweite grosse Auswahl (gefragt wird beim Anlegen), nur Anzeige + „ändern“ */
    var z = document.createElement('div'); z.className = 'eig-schalter-zeile'; z.id = 'eig-schalter-objekt'; z.innerHTML = anzeigeHtml();
    var t = s0.querySelector('.sec-title'); if (t && t.parentNode) t.parentNode.insertBefore(z, t); else s0.insertBefore(z, s0.firstChild);
    var panel = document.createElement('div'); panel.id = 'eig-panel'; s0.parentNode.insertBefore(panel, s0);
    vermieterTeileMarkieren();
    try { if (typeof window.refreshDataIcos === 'function') window.refreshDataIcos(); } catch (e) {}   /* icons.js füllt data-ico */
    document.addEventListener('click', function (ev) {
      var tb = ev.target.closest && ev.target.closest('nav.eig-tabs .tab'); if (tb) { aktiv = tb.getAttribute('data-eig'); zeichnen(); return; }
      var b = ev.target.closest && ev.target.closest('.eig-schalter button'); if (b) { nutzung(b.getAttribute('data-n')); return; }
      if (ev.target.closest && ev.target.closest('.eig-nutz-aendern')) {
        var jetzt = val('_nutzung') === 'eigen' ? 'eigen' : 'vermieten';
        if (window.DpNutzungAnlegen && DpNutzungAnlegen.frage) DpNutzungAnlegen.frage(function (n) { if (n !== jetzt) nutzung(n); }, { titel: 'Nutzung ändern', frage: 'Wofür nutzt du das Objekt? Danach rechnet DealPilot mit der passenden Sicht.', eye: 'Objekt · Nutzung', aktuell: jetzt });
        else nutzung(jetzt === 'eigen' ? 'vermieten' : 'eigen');
        return;
      }
      if (ev.target && ev.target.id === 'eig_pdf') pdf();
    });
    document.addEventListener('change', function (ev) {
      var t = ev.target; if (!t || !document.body.classList.contains('eig-obj')) return;
      if (t.id === 'eig_netto') { HH.netto = num(t.value); rechnen(); return; }
      if (t.id === 'eig_kinder') { HH.kinder = num(t.value); zeichnen(); return; }
      if (t.id === 'eig_hhe') { HH.hhe = num(t.value); zeichnen(); return; }
      if (t.id === 'eig_erste') { HH.erste = !!t.checked; zeichnen(); return; }
      if (t.getAttribute && t.getAttribute('data-kfw')) { HH.kfwZins[t.getAttribute('data-kfw')] = num(t.value); zeichnen(); return; }
      /* Eingaben in den echten Abschnitten: neu rechnen, sobald die App gerechnet hat */
      if (t.closest && t.closest('#s0,#s1,#s3')) { clearTimeout(aufbau._t); aufbau._t = setTimeout(function () { Bref = null; rechnen(); }, 700); }
    });
    setInterval(function () {   /* Objektwechsel und Laden erkennen */
      satzEntmieten();
      var sig = (window._currentObjKey || '') + '|' + val('_nutzung') + '|' + val('kp') + '|' + val('wfl') + '|' + val('baujahr') + '|' + val('mod_punkte') + '|' + val('d1') + '|' + val('d1z');
      if (sig !== sig0) { var neuObj = sig.split('|')[0] !== sig0.split('|')[0]; sig0 = sig; if (neuObj) { B = null; Bref = null; HH.kfwZins = {}; } anwenden(); }
    }, 1000);
    anwenden();
    return true;
  }
  (function warte(n) { if (!aufbau() && n < 40) setTimeout(function () { warte(n + 1); }, 500); })(0);
  window.DpEigApp = { nutzung: nutzung, anwenden: anwenden, zeige: function (k) { aktiv = k; zeichnen(); }, hausScore: hausScore, kontext: kontext, version: 'v5270f4' };
  }
})();
