/* ════════════════════════════════════════════════════════════════════
 * voice-import.js — v504-voice (Label-Fix + Weiss-Restyle) (ersetzt v501/v502)
 * Sprachaufzeichnung als vollwertige Quelle im Aktionen-Bereich.
 *
 * FLOW:
 *   Checkbox "Sprachaufzeichnung" frei mit Expose/Marktbericht/AVM
 *   kombinierbar. "Abrufen" -> runSelected fuehrt Quellen in fester
 *   Reihenfolge aus: voice -> import -> pricehubble -> sprengnetter.
 *   Quelle voice oeffnet DIESES Modal (oabi-Optik wie der PDF-Import):
 *     - Aufnahme startet sofort (Status + Timer oben)
 *     - Live-Textbox: gesprochener Text erscheint waehrend des Sprechens
 *       (Web Speech API als Vorschau; Browser ohne Web Speech: Pegel +
 *       Hinweis). MASSGEBLICH ist immer die Audio-Aufnahme am Backend.
 *     - Recorder-Buttons: Pause / Fortsetzen / Stopp
 *     - "Weiter \u2014 auswerten" -> Audio + Laufzeit-Feldkatalog an
 *       POST /api/v1/ai/extract-voice
 *   Ergebnis laeuft ueber die ECHTE Import-Mechanik (ObjectActions._voice
 *   Bridge, v503-voice-bridge): renderMergedTable (gleiche Tabelle/Optik
 *   wie Expose/Marktbericht, an-/abwaehlbar) + applyMerged (gleicher
 *   Schreibweg inkl. Selects, Sterne via StarRating, QC-Bucket-Logik).
 *
 * FELD-KATALOG: zur Laufzeit aus window.FIELDS + DOM (alle Tabs). Selects
 * liefern echte Optionen mit -> KI brueckt "Zustand ist gut" auf den
 * passenden Optionswert. rate_* werden als Sterne (1-5) behandelt.
 * ════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  /* v1428: Whitelabel-Gold fuer Canvas und SVG-Attribute - dort wirkt kein var().
     Ohne Whitelabel liefert _wlc() das Literal zurueck (Muster aus dashboard.js). */
  function _wlc(h) {
    try {
      var v = getComputedStyle(document.documentElement).getPropertyValue('--wl-' + h.slice(1).toLowerCase());
      v = (v || '').trim();
      if (/^#[0-9a-f]{6}$/i.test(v)) return v;
    } catch (e) {}
    return h;
  }
  function _hexA(h, a) {
    return 'rgba(' + parseInt(h.substr(1, 2), 16) + ',' + parseInt(h.substr(3, 2), 16) + ',' + parseInt(h.substr(5, 2), 16) + ',' + a + ')';
  }
  if (window.VoiceImport) return;

  var TOKEN_KEY = 'ji_token';
  /* v1259 · Sprechdauer 2 -> 4 Minuten. Marcels Auftrag vom 08.09.2026.
     Die 120 s standen seit v512 als "Kostenkontrolle" da. Gemessen kostet
     die Transkription 0,003 $/Minute (gpt-4o-mini-transcribe) — zwei
     Minuten mehr sind ein halber Cent. Der teure Teil ist die Extraktion,
     und die haengt am Feldkatalog, nicht an der Laenge des Diktats.
     Das Backend-Limit liegt bei 26 MB Base64 (~10 Minuten Opus), 4 Minuten
     bleiben also weit darunter. */
  var MAX_SEC = 240;
  var API_TIMEOUT = 180000;

  var st = {
    stream: null, rec: null, chunks: [], mime: '',
    speech: null, finalText: '',
    timer: null, elapsed: 0, lastTick: 0,
    running: false, paused: false, stopped: false,
    analyser: null, audioCtx: null
  };
  var _doneFired = false;
  /* v1293: Was vor dem Sprechlauf lief (Pre-Flight-Kette), und ob die
     Marktbewertung dort mit angehakt war. */
  var _vorlauf = [], _mbGewollt = false, _mbGeholt = false, _vorlaufFelder = null;
  var _qcTarget = false;  /* v506-qc-items: Quick-Check-Kontext */
  /* v507-stream: Live-Transkription per WebSocket (ueberall lauffaehig, auch App) */
  var sx = { ws: null, ctx: null, src: null, proc: null, on: false, finalText: '', delta: '' };
  var _catalog = [];  /* fuer Chip-Wolke + finale Markierung */
  /* v513: Live-KI-Zwischenauswertung (event-gesteuert, hart begrenzt) */
  var qm = { calls: 0, max: 6, lastLen: 0, inflight: false, timer: null, kostenCent: 0 };  /* v1259: kostenCent */

  /* v1259 · Schalter fuer die Kostenanzeige. `?kosten=1` schaltet ein und
     merkt es sich, `?kosten=0` aus. Ein Kunde soll die Zahl nicht sehen —
     fuer ihn ist die Auswertung im Plan enthalten, eine Cent-Angabe wuerde
     ihn nur fragen lassen, was sie ihm abzieht. */
  function _kostenZeigen() {
    try {
      var p = new URLSearchParams(location.search).get('kosten');
      if (p === '1') { localStorage.setItem('dp_voice_kosten', '1'); return true; }
      if (p === '0') { localStorage.removeItem('dp_voice_kosten'); return false; }
      return localStorage.getItem('dp_voice_kosten') === '1';
    } catch (e) { return false; }
  }

  function $(id) { return document.getElementById(id); }

  /* ── Semantik-Hinweise (Bedeutung/Einheit; Select-Optionen kommen aus dem DOM) ── */
  var HINTS = {
    str: 'Strasse', hnr: 'Hausnummer', plz: 'Postleitzahl', ort: 'Ort',
    objart: 'Objektart', wfl: 'Wohnfläche in m2', gsfl: 'Grundstücksfläche in m2',
    baujahr: 'Baujahr', kaufdat: 'Kaufdatum', wirtschaftlicher_uebergang: 'Wirtschaftlicher Übergang (Datum)',
    kuerzel: 'Objekt-Kuerzel/Spitzname', ausst: 'Ausstattungsbeschreibung',
    thesis: 'Investment-These', risiken: 'Risiken', notizen: 'Sonstige Bemerkungen/Notizen',
    bankval: 'Bankbewertung in Euro', svwert: 'Marktwert/Verkehrswert in Euro',
    makrolage: 'Makrolage (Stadt/Region, Wirtschaft, Infrastruktur)',
    mikrolage: 'Mikrolage (Viertel, Strasse, Umfeld)',
    /* v2159 · N62.11 */
    lageklasse: 'Lageklasse des Investors: A (Toplage, beste Lage), B (solide, mittlere Lage) oder C (Randlage, einfache Lage). Nur setzen, wenn ausdrücklich A-, B- oder C-Lage gesagt wird',
    vermstand: 'Vermietungsstand', exitstr: 'Exit-Strategie',
    kp: 'Kaufpreis in Euro', makler_p: 'Maklerprovision in Prozent', notar_p: 'Notarkosten in Prozent',
    gba_p: 'Grundbuchamt in Prozent', gest_p: 'Grunderwerbsteuer in Prozent',
    san: 'Sanierungskosten in Euro',
    /* ── v1262 · moebl ist die SUMME, nicht ein Posten ──────────────────────
       Gemessen am 08.09.2026 mit einem Testdiktat: „Die Kueche wird fuer
       8.000 Euro mitgekauft, die uebrige Moeblierung kostet 3.000 Euro."
       Die KI setzte inv_kueche=8000 UND moebl=3000 — beides fuer sich
       plausibel. Im Formular stand danach moebl=8.000.

       Der Grund liegt nicht in der Auswertung: inventar-sync.js macht
       `moebl` zur Summe der inv_*-Felder und sperrt es, sobald EIN
       Detailfeld gefuellt ist (V291, „Inventar-Detail-Box ist Single Source
       of Truth"). Der diktierte moebl-Wert wird also von der Summe
       ueberschrieben — die 3.000 Euro waren weg, und weil in `moebl` danach
       der Kuechenbetrag stand, sah es aus, als sei die Kueche falsch
       gelandet.

       Die Auswertung darf `moebl` deshalb nur noch fuellen, wenn EIN
       Gesamtbetrag ohne Einzelposten genannt wird. Der Hinweis sagt das —
       er landet ueber buildFullCatalog im Prompt. Die zweite Haelfte steht
       als Regel 14 im Backend-Prompt; ein Hinweis allein wird gern
       ueberlesen, wenn zwei Felder fast gleich heissen. */
    moebl: 'GESAMTSUMME Inventar (Küche + Möbel + Geräte). NUR nutzen, wenn EIN Gesamtbetrag genannt wird. Werden Einzelposten genannt, stattdessen inv_kueche / inv_moebel / inv_geraete fuellen und dieses Feld WEGLASSEN',
    inv_kueche: 'Küche als Einzelposten in Euro', inv_moebel: 'Moebel/Einrichtung als Einzelposten in Euro (ohne Küche)',
    inv_geraete: 'Investition Geräte in Euro', inv_pv: 'Investition Photovoltaik in Euro',
    inv_stellplatz: 'Investition Stellplatz in Euro', inv_sonst: 'Investition Sonstiges in Euro',
    brw: 'Bodenrichtwert in Euro pro m2', mea: 'Miteigentumsanteil',
    mietstg: 'Mietsteigerung in Prozent pro Jahr', wertstg: 'Wertsteigerung in Prozent pro Jahr',
    kostenstg: 'Kostensteigerung in Prozent pro Jahr', leerstand: 'Leerstand in Prozent',
    btj: 'Betrachtungszeitraum in Jahren', exit_bmy: 'Exit-Mietmultiplikator',
    nkm: 'Nettokaltmiete in Euro pro Monat',
    ze: 'Zusatzeinnahmen in Euro pro Monat \u2014 SUMME aller Posten (z.B. Küchenmiete, Stellplatz, Garage)',
    ze_stp: 'Stellplatz-/Garagenmiete in Euro pro Monat (Einzelposten)',
    ze_kueche: 'Küchenmiete in Euro pro Monat (Einzelposten)',
    ze_sonst: 'Sonstige Zusatzeinnahmen in Euro pro Monat (Einzelposten)',
    umlagef: 'Umlagefähige Nebenkosten in Euro pro Monat',
    afa_satz: 'AfA-Satz in Prozent', geb_ant: 'Gebäudeanteil in Prozent',
    zve: 'Zu versteuerndes Einkommen in Euro pro Jahr', grenz: 'Grenzsteuersatz in Prozent',
    ek: 'Eigenkapital in Euro', d1: 'Darlehen 1 Summe in Euro', d1z: 'Darlehen 1 Sollzins in Prozent',
    d1t: 'Darlehen 1 anfängliche Tilgung in Prozent', d1_bindj: 'Darlehen 1 Zinsbindung in Jahren',
    d1_type: 'Darlehen 1 Typ', d1_auszahl: 'Darlehen 1 Auszahlungsdatum',
    anschl_z: 'Anschlusszins in Prozent', anschl_t: 'Anschlusstilgung in Prozent',
    d2: 'Darlehen 2 Summe in Euro', d2z: 'Darlehen 2 Sollzins in Prozent',
    d2t: 'Darlehen 2 Tilgung in Prozent', d2_bindj: 'Darlehen 2 Zinsbindung in Jahren',
    bspar_sum: 'Bausparsumme in Euro', bspar_rate: 'Bauspar-Sparrate in Euro pro Monat',
    bspar_zins: 'Bauspar-Guthabenzins in Prozent', bspar_zuteil: 'Bauspar-Zuteilung',
    bspar_dar_z: 'Bauspardarlehen Zins in Prozent', bspar_dar_t: 'Bauspardarlehen Tilgung in Prozent',
    /* v1617 · STANDEN HIER BIS ZUM 26.09.2026 ALS "pro Monat".
       Im Formular tragen alle sechs "/ Jahr", und calc.js summiert sie
       als Jahreswerte (Z. 1288 f.). Der KI eine andere Einheit zu
       nennen als dem Rechenkern ist ein Faktor 12, den niemand sieht. */
    hg_ul: 'Hausgeld-Anteil, der auf den Mieter UMLEGBAR ist, in Euro pro Jahr',
    hg_nul: 'Hausgeld-Anteil, der NICHT umlegbar ist, in Euro pro Jahr',
    grundsteuer: 'Grundsteuer in Euro pro Jahr', ul_sonst: 'Sonstige umlagefähige Kosten in Euro pro Jahr',
    weg_r: 'WEG-Ruecklage in Euro pro Jahr', eigen_r: 'Eigene Rücklage in Euro pro Jahr',
    /* v3029-import · Das Feld #mietausfall ist „Kalkulat. Mietausfall / Jahr" in EURO. Hier stand
       „in Prozent" - diktierte „2 Prozent" landeten als 2 €/Jahr (Soll bei 800 € Miete: 192 €). */
    mietausfall: 'Kalkulatorischer Mietausfall in Euro pro Jahr (NICHT Prozent). Nennt der Nutzer einen Prozentsatz, rechne ihn mit der Nettokaltmiete × 12 in Euro um; ohne bekannte Miete leer lassen', nul_sonst: 'Sonstige nicht umlagefähige Kosten in Euro pro Jahr',
    bwk_ul_pct: 'Bewirtschaftungskosten umlagefähig in Prozent', bwk_nul_pct: 'Bewirtschaftungskosten nicht umlagefähig in Prozent',
    bwk_kp_pct: 'Bewirtschaftungskosten in Prozent vom Kaufpreis',
    mietspiegel: 'Mietspiegel in Euro pro m2', me_soll: 'Soll-Miete in Euro pro m2',
    me_anz: 'Anzahl Mieterhöhungen', me_int: 'Intervall Mieterhöhung in Jahren', me_pct: 'Mieterhöhung in Prozent',
    /* v2430 · Mieterhoehung und Zielbild (freiwillig) */
    zb_soll_qm: 'Soll-Miete nach normaler Mieterhöhung, der Mieter bleibt, in Euro pro m2 (nur wenn genannt)',
    zb_ziel_qm: 'Zielmiete nach Umbau oder Neuvermietung in Euro pro m2 (nur wenn genannt)',
    zb_vgl_qm: 'Ortsübliche Vergleichsmiete laut Mietspiegel in Euro pro m2',
    zb_soll_ab: 'Ab wann die Soll-Miete erreichbar ist, als JJJJ-MM',
    zb_ziel_wann: 'Wann das Zielbild erreicht wird, kurzer Text (z. B. bei Mieterwechsel)',
    ds2_zustand: 'Zustand des Objekts/der Wohnung', ds2_energie: 'Energieeffizienz/Energieklasse',
    ds2_mietausfall: 'Mietausfall-Risiko', ds2_marktmiete: 'Marktmiete in Euro pro m2',
    ds2_bevoelkerung: 'Bevölkerungsentwicklung am Standort', ds2_nachfrage: 'Nachfrage-Indikator am Standort',
    ds2_marktfaktor: 'Marktfaktor', ds2_wertsteigerung: 'Wertsteigerungs-Erwartung', ds2_entwicklung: 'Entwicklung der Lage',
    rate_kueche: 'Zustand Küche (Sterne 1-5)', rate_bad: 'Zustand Bad (Sterne 1-5)',
    rate_boden: 'Zustand Boden (Sterne 1-5)', rate_fenster: 'Zustand Fenster (Sterne 1-5)',
    qual_kueche: 'Qualitaet Kueche', qual_bad: 'Qualitaet Bad', qual_boden: 'Qualitaet Boden', qual_fenster: 'Qualitaet Fenster',
    zimmer: 'Anzahl Zimmer', bad_anz: 'Anzahl Baeder', etage: 'Etage', etagen_ges: 'Etagen gesamt',
    einheiten: 'Anzahl Wohneinheiten', garagen: 'Anzahl Garagen/TG-Stellplaetze',
    stellpl_aussen: 'Anzahl Aussenstellplaetze', balkon_flae: 'Balkon-/Terrassenflaeche in m2',
    modernis: 'Modernisierungen/Sanierungsjahr'
  };
  var FALLBACK_IDS = Object.keys(HINTS);

  /* ── eigene Zusatz-Styles (oabi-Basis kommt aus object-actions #oab-style) ── */
  function injectCss() {
    if ($('vi-style')) return;
    var s = document.createElement('style');
    s.id = 'vi-style';
    s.textContent = [
      /* v974-voice-orbit: Sprachaufzeichnung als Mikro-Orbit, theme-aware */
      '.oabi-ov.vi-mode{--vi-surface:#0a0a0a;--vi-card:#151412;--vi-text:#FDFCFA;--vi-muted:#A89F8E;--vi-line:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 22%, transparent);--vi-track:#1c1a16;--vi-accent:var(--wl-c9a84c, #C9A84C);--vi-donebd:rgba(63,165,108,.7);--vi-donebg:rgba(63,165,108,.14);--vi-donetx:#c9f0d8}',
      'body[data-dp-skin="hell"] .oabi-ov.vi-mode{--vi-surface:#FDFCFA;--vi-card:#FFFFFF;--vi-text:#1e1a12;--vi-muted:#8a8272;--vi-line:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 40%, transparent);--vi-track:#ECE4D2;--vi-accent:#9a7a24;--vi-donebd:rgba(63,165,108,.6);--vi-donebg:rgba(63,165,108,.14);--vi-donetx:#1c6b41}',
      '.oabi-ov.vi-mode .oabi-modal{background:var(--vi-surface)}',
      /* v2218g · Marcel 14.10.2026: „die geführte Eingabe wird sehr klein dargestellt,
         nimmt nicht den gesamten Bildschirm ein auf kleinen Displays." GEMESSEN 390 px:
         Fenster 352 x 686 mit Rand, der Verlauf 168 px hoch. Am Handy jetzt randlos
         über die ganze Höhe (dvh: die Adressleiste zählt nicht mit). */
      '@media (max-width:640px){html body .oabi-ov.vi-mode{padding:0 !important;align-items:stretch !important;justify-content:stretch !important}'
        + 'html body .oabi-ov.vi-mode .oabi-modal{width:100% !important;max-width:none !important;height:100vh !important;height:100dvh !important;max-height:none !important;margin:0 !important;border-radius:0 !important;border:0 !important}}',

      /* ═══ v1300c · Der freie Weg wird geteilt ═══════════════════════════
         Marcels Vorgabe: „wenn ich frei erzähle, dass wir dort dann auch
         einmal, was schon steht, dass wir das dort halt auch einmal
         auflisten."

         DIESE REGELN STANDEN IN `_rfStil()` — GEMESSEN: das Style-Tag
         `vi-rf-stil` existiert im freien Weg GAR NICHT, es wird nur für den
         geführten Dialog eingehängt. `.vi-frei-buehne` stand deshalb auf
         `display:block` statt Grid, und die Spalte lief über die volle
         Breite. Dieselbe Sorte wie der falsche Anker in `v1296b`: eine
         Regel am Ort, den der Code nie erreicht.

         Sie gehören hierher, in `vi-style` — der Block wird bei JEDEM
         Öffnen gesetzt, für beide Wege.

         `min-width:0` am linken Kind ist Pflicht: ein Grid-Kind schrumpft
         sonst nicht unter seinen Inhalt, und der Orbit drückt die Spalte
         aus dem Bild. */
      /* ═══ v1301 · Die Aufnahme ist so breit wie der geführte Dialog ══════
         Marcels Vorgabe vom 11.09.2026: „bei der Sprachaufzeichnung darf
         das Modal schon breiter sein, also so breit wie bei dem anderen
         Sprechlauf auch."

         GEMESSEN: die Breitenregel `width:min(1240px,100%)` steht in
         `_rfStil()` — im Block `vi-rf-stil`, den NUR der geführte Dialog
         einhängt. Der freie Weg blieb deshalb bei der Basisregel aus
         `vi-style`: 760 px. Dieselbe Ursache wie bei der geteilten Ansicht
         eine Version zuvor, nur an einer anderen Eigenschaft.

         Die Breite hängt am Zustand, nicht am Fenster: `vi-breit` wird
         gesetzt, sobald die Aufnahme läuft. Die Wahlseite davor („Wie
         möchtest du das Objekt aufnehmen?") bleibt schmal — zwei Karten
         nebeneinander brauchen keine 1360 px, und ein Dialog, der beim
         Klick die Breite wechselt, wirkt unruhig. */
      '.oabi-ov.vi-mode.vi-breit .oabi-modal{width:min(1360px,100%);max-height:97vh}',
      '@media(max-width:1400px){.oabi-ov.vi-mode.vi-breit .oabi-modal{width:min(1180px,100%)}}',
      '@media(max-width:1200px){.oabi-ov.vi-mode.vi-breit .oabi-modal{width:min(960px,100%)}}',
      '.vi-frei-buehne{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:18px;align-items:start}',
      '.vi-frei-buehne > #vi-rec{min-width:0}',
      '.oabi-ov.vi-mode #vi-frei-stand{min-height:0;max-height:min(62vh,560px);',
      '  border:1px solid var(--vi-line);border-radius:12px;background:var(--vi-card);',
      '  display:flex;flex-direction:column;overflow:hidden;color:var(--vi-text)}',
      '.oabi-ov.vi-mode #vi-frei-stand .vi-rf-stand-kopf{display:flex;align-items:center;',
      '  justify-content:space-between;gap:8px;padding:10px 13px 9px;flex:0 0 auto;',
      '  border-bottom:1px solid var(--vi-line);',
      '  font:700 9.5px/1 "JetBrains Mono",ui-monospace,monospace;letter-spacing:.12em;',
      '  text-transform:uppercase;color:var(--vi-accent)}',
      '.oabi-ov.vi-mode #vi-frei-stand .vi-rf-stand-body{flex:1 1 auto;min-height:0;',
      '  overflow-y:auto;padding:7px 11px 11px}',
      '.oabi-ov.vi-mode #vi-frei-stand .vi-rf-gr{display:flex;align-items:center;gap:7px;',
      '  margin:9px 0 4px;font:700 9px/1 "JetBrains Mono",ui-monospace,monospace;',
      '  letter-spacing:.1em;text-transform:uppercase;color:var(--vi-muted)}',
      '.oabi-ov.vi-mode #vi-frei-stand .vi-rf-gr-n{flex:1;min-width:0}',
      '.oabi-ov.vi-mode #vi-frei-stand .vi-rf-st{display:flex;align-items:baseline;gap:7px;',
      '  padding:3px 0;font:400 11.5px/1.4 Inter,system-ui,sans-serif;color:var(--vi-text)}',
      '.oabi-ov.vi-mode #vi-frei-stand .vi-rf-st.ok{color:var(--vi-donetx)}',
      '.oabi-ov.vi-mode #vi-frei-stand .vi-rf-st-z{flex:0 0 auto;width:11px;opacity:.7}',
      '.oabi-ov.vi-mode #vi-frei-stand .vi-rf-st-n{flex:1;min-width:0}',
      '.oabi-ov.vi-mode #vi-frei-stand .vi-rf-st-v{flex:0 0 auto;max-width:52%;text-align:right;',
      '  font-family:"JetBrains Mono",ui-monospace,monospace;font-size:10.5px;',
      '  color:var(--vi-accent);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      /* Unter 900 px trägt die Breite keine zwei Spalten. Die Liste wandert
         nach UNTEN, nicht nach oben: beim freien Erzählen ist das Mikrofon
         das Hauptelement — anders als im geführten Weg. */
      '@media(max-width:900px){.vi-frei-buehne{grid-template-columns:1fr}',
      '  .oabi-ov.vi-mode #vi-frei-stand{max-height:210px}}',

      '.oabi-ov.vi-mode .oabi-head h3{color:var(--vi-text)}',
      '.oabi-ov.vi-mode .oabi-sub{color:var(--vi-muted)}',
      '.oabi-ov.vi-mode .oabi-foot{background:var(--vi-surface);border-top:1px solid var(--vi-line)}',
      '.oabi-ov.vi-mode .oabi-btn{border-radius:10px}',
      /* Recorder-Status (kompakt) */
      '.oabi-ov.vi-mode .vi-status{display:flex;align-items:center;gap:9px;margin:2px 0 8px;font:600 12.5px/1 "Inter",system-ui,sans-serif;color:var(--vi-muted)}',
      '.vi-dot{width:9px;height:9px;border-radius:50%;background:#D9685F;animation:viPulse 1.2s infinite;flex:none}',
      '.vi-status.paused .vi-dot{animation:none;background:#E5A847}',
      '.vi-status.stopped .vi-dot{animation:none;background:#3FA56C}',
      '.vi-time{font-variant-numeric:tabular-nums;color:var(--vi-accent)}',
      '@keyframes viPulse{0%,100%{box-shadow:0 0 0 0 rgba(217,104,95,.45)}50%{box-shadow:0 0 0 7px rgba(217,104,95,0)}}',
      /* Kategorie-Zeile */
      '.vi-catline{text-align:center;font:600 12px/1.3 "JetBrains Mono",monospace;letter-spacing:.18em;color:var(--vi-accent);margin:4px 0 2px}',
      '.vi-catline b{letter-spacing:.16em;font-size:15px}',   /* v1274: der Zaehler ist die Hauptzahl im Fenster */
      '.vi-catsub{display:block;font-size:10.5px;letter-spacing:.08em;color:var(--vi-muted);margin-top:3px}',
      /* Orbit-Buehne */
      '.vi-orbit{position:relative;width:100%;max-width:480px;height:446px;margin:2px auto 0}',
      '.vi-rings{position:absolute;inset:0;display:grid;place-items:center;pointer-events:none}',
      '.vi-rings i{position:absolute;width:150px;height:150px;border-radius:50%;border:1.5px solid var(--vi-line);animation:viRing 2.6s ease-out infinite}',
      '.vi-rings i:nth-child(2){animation-delay:.9s}.vi-rings i:nth-child(3){animation-delay:1.8s}',
      '@keyframes viRing{0%{transform:scale(.8);opacity:.5}100%{transform:scale(2.4);opacity:0}}',
      '.vi-status.stopped ~ .vi-orbit .vi-rings i{animation:none;opacity:.25}',
      '.vi-mic{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:110px;height:110px;border-radius:50%;background:linear-gradient(110deg,var(--wl-e8cc7a, #E8CC7A),var(--wl-c9a84c, #C9A84C) 55%,var(--wl-b8932f, #b8932f));display:grid;place-items:center;box-shadow:0 14px 40px color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 35%, transparent),inset 0 0 0 1px rgba(255,255,255,.25);z-index:3}',
      '.vi-mic svg{width:40px;height:40px}',
      /* Chips im Orbit (absolut positioniert per JS) */
      '.oabi-ov.vi-mode .vi-chips{position:absolute;inset:0;margin:0;max-height:none;overflow:visible;display:block}',
      /* v1169-VFENSTER: ausgeblendet wird ueber display:none, nicht ueber
         Sichtbarkeit — ein `visibility:hidden`-Chip haelt seinen Platz und
         die Wolke bliebe genauso gross. */
      '.vi-chip.vi-aus,.vi-chip.vi-weg{display:none}',
      /* Das erkannte Wort bekommt einen kurzen Abgang, damit das Verschwinden
         als Bestaetigung gelesen wird und nicht als Fehler. */
      '.vi-chip.on{animation:viAb 2s ease forwards}',   /* v1274: so lang wie CHIP_NACHLEUCHTEN */
      '@keyframes viAb{0%,72%{opacity:1;transform:none}100%{opacity:0;transform:translateY(-6px) scale(.94)}}',   /* v1274: 72 % von 2 s = 1,44 s voll sichtbar */
      /* v975-voice-nachzug: coolere, immer lesbare Chips */
      '.oabi-ov.vi-mode .vi-chip{position:absolute;width:auto;max-width:134px;transform:translate(-50%,-50%);background:linear-gradient(180deg,#413b32,#332e27);border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 42%, transparent);border-radius:12px;padding:6px 9px;text-align:left;white-space:nowrap;font:600 10.5px/1.2 "JetBrains Mono",monospace;color:#fff;opacity:.94;box-shadow:0 4px 13px rgba(0,0,0,.2);transition:all .3s ease;z-index:2}',
      '.oabi-ov.vi-darkbg .vi-chip{background:linear-gradient(180deg,#1b1a17,#121110);border-color:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 30%, transparent);box-shadow:0 4px 13px rgba(0,0,0,.5)}',
      '.oabi-ov.vi-mode .vi-chip .vi-ck{display:inline-block;color:#3FA56C;font-weight:700;opacity:0;margin-right:3px}',
      '.oabi-ov.vi-mode .vi-chip.on,.oabi-ov.vi-mode .vi-chip.pre{opacity:1;border-color:#2f8f5c;background:linear-gradient(180deg,#37a06a,#2f8f5c);color:#fff;box-shadow:0 6px 18px rgba(47,143,92,.45);transform:translate(-50%,-50%) scale(1.06)}',
      '.oabi-ov.vi-mode .vi-chip.on .vi-ck,.oabi-ov.vi-mode .vi-chip.pre .vi-ck{color:#fff}',
      '.oabi-ov.vi-mode .vi-chip.on .vi-ck,.oabi-ov.vi-mode .vi-chip.pre .vi-ck{opacity:1}',
      /* v1272: Auf- und Abtritt beim Weiterdrehen. Ohne sie taeuschten die
         Pillen einen Sprung vor - sie waren einfach woanders. Die Klassen
         sitzen ABSICHTLICH auf .oabi-ov.vi-mode .vi-chip.X (0,4,0): die
         Grundregel darueber ist 0,3,0 und wuerde sonst gewinnen. */
      '.oabi-ov.vi-mode .vi-chip.vi-fort{animation:viFort .28s ease forwards;pointer-events:none}',
      '.oabi-ov.vi-mode .vi-chip.vi-ein{animation:viEin .38s ease both}',
      '@keyframes viFort{to{opacity:0;transform:translate(-50%,-50%) scale(.72)}}',
      '@keyframes viEin{from{opacity:0;transform:translate(-50%,-50%) scale(.72)}to{opacity:.94;transform:translate(-50%,-50%)}}',
      /* Hoert-zu Zeile + Punkte */
      '.vi-listen{text-align:center;font:600 11px/1 "JetBrains Mono",monospace;letter-spacing:.24em;text-transform:uppercase;color:var(--vi-muted);margin:6px 0 14px}',
      '.vi-dots{display:inline-flex;gap:3px;margin-left:6px}',
      '.vi-dots i{width:4px;height:4px;border-radius:50%;background:var(--vi-accent);animation:viBlink 1.4s infinite}',
      '.vi-dots i:nth-child(2){animation-delay:.2s}.vi-dots i:nth-child(3){animation-delay:.4s}',
      '@keyframes viBlink{0%,60%,100%{opacity:.25}30%{opacity:1}}',
      /* Fortschrittsbalken (statt Tachos) */
      '.vi-prog{max-width:440px;margin:0 auto 4px}',
      '.vi-prog-row{display:flex;justify-content:space-between;font:600 11px/1 "JetBrains Mono",monospace;letter-spacing:.06em;color:var(--vi-muted);margin-bottom:6px}',
      '.vi-prog-row b{color:var(--vi-accent)}',
      '#vi-prog-pct{color:var(--vi-accent)}',
      '.vi-track{height:9px;border-radius:99px;background:var(--vi-track);overflow:hidden;border:1px solid var(--vi-line)}',
      '#vi-fill{display:block;height:100%;width:0;border-radius:99px;background:linear-gradient(110deg,var(--wl-e8cc7a, #E8CC7A),var(--wl-c9a84c, #C9A84C) 55%,var(--wl-b8932f, #b8932f));transition:width .4s ease}',
      '.vi-nkhint{max-width:440px;margin:8px auto 0;font-size:10.5px;color:var(--vi-muted);text-align:center;line-height:1.4;font-style:italic}',
      /* Transkript einklappbar (Default zu) */
      '.oabi-ov.vi-mode .vi-transcript{max-width:520px;margin:12px auto 2px;border-top:1px solid var(--vi-line);padding-top:8px}',
      '.oabi-ov.vi-mode .vi-transcript>summary{cursor:pointer;font:600 11.5px/1 "JetBrains Mono",monospace;letter-spacing:.08em;color:var(--wl-b8932f, #b8932f);text-decoration:underline;list-style:none;text-align:center}',
      '.oabi-ov.vi-mode .vi-transcript>summary::-webkit-details-marker{display:none}',
      '#vi-level{height:6px;border-radius:3px;background:var(--vi-track);overflow:hidden;margin:8px 0}',
      '#vi-level i{display:block;height:100%;width:0%;background:linear-gradient(90deg,var(--wl-c9a84c, #C9A84C),var(--wl-e8cc7a, #E8CC7A));transition:width .08s linear}',
      '.oabi-ov.vi-mode #vi-live{width:100%;min-height:90px;max-height:200px;resize:vertical;border:1px solid #e2ddd2;border-radius:8px;padding:9px 11px;font:13px/1.5 "Inter",system-ui,sans-serif;color:#2A2727;background:#faf7f0}',
      '.oabi-ov.vi-mode #vi-live:focus{outline:none;border-color:var(--wl-c9a84c, #C9A84C);background:#fff}',
      '.oabi-ov.vi-darkbg #vi-live{color:#FDFCFA;background:#151412;border-color:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 25%, transparent)}',
      '.oabi-ov.vi-mode #vi-live:focus{outline:none;border-color:var(--vi-accent)}',
      '.vi-livehint{font-size:10.5px;color:var(--vi-muted);margin:4px 0 0}',
      /* Recorder-Knoepfe */
      '.vi-recbtns{display:flex;gap:8px;justify-content:center;margin:12px 0 2px}',
      '.oabi-ov.vi-mode .vi-rbtn{display:inline-flex;align-items:center;gap:6px;padding:8px 15px;border:1px solid #cdbf9a;border-radius:10px;background:#fff;font:600 12px/1 "Inter",system-ui,sans-serif;cursor:pointer;color:#2A2727}',
      '.oabi-ov.vi-darkbg .vi-rbtn{background:#1b1a17;border-color:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 35%, transparent);color:#FDFCFA}',
      '.oabi-ov.vi-mode .vi-rbtn:hover{border-color:var(--vi-accent);color:var(--vi-accent)}',
      '.vi-rbtn[disabled]{opacity:.45;cursor:not-allowed}',
      '.vi-rbtn svg{flex:none}',
      '#vi-toast{position:fixed;left:50%;bottom:28px;transform:translateX(-50%);background:#161310;color:var(--wl-e8cc7a, #E8CC7A);padding:10px 18px;border-radius:999px;border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 50%, transparent);font-size:13px;font-weight:600;z-index:99999;box-shadow:0 8px 24px rgba(0,0,0,.4)}',
      /* Modal groesser + Footer sichtbar (Body scrollt) */
      '.oabi-ov.vi-mode .oabi-modal{width:min(760px,100%);max-height:94vh;overflow:hidden;display:flex;flex-direction:column}',
      '.oabi-ov.vi-mode .oabi-body{flex:1 1 auto;min-height:0;overflow:auto}',
      '.oabi-ov.vi-mode .oabi-foot{flex:none}'
    ].join('\n');
    document.head.appendChild(s);
  }

  /* ── SVGs (Recorder-Symbole, Stroke-Stil, NIE Emoji) ──────────────── */
  function micSvg(sz, col) {
    return '<svg width="' + sz + '" height="' + sz + '" viewBox="0 0 24 24" fill="none" stroke="' + (col || 'currentColor') + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/></svg>';
  }
  function pauseSvg() { return '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><line x1="9" y1="5" x2="9" y2="19"/><line x1="15" y1="5" x2="15" y2="19"/></svg>'; }
  function playSvg() { return '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><polygon points="7 4 19 12 7 20 7 4"/></svg>'; }
  function stopSvg() { return '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="1.5"/></svg>'; }
  function checkSvg() { return '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>'; }
  function escH(x) { return String(x == null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  /* Checkbox-Label im qc7-src-Format (von object-actions render() eingebunden) */
  function srcLabel() {
    return '<label class="qc7-src" data-src="voice" title="Objekt frei einsprechen — im Plan enthalten">' +
      '<input type="checkbox" value="voice">' +
      '<span class="qc7-box">' + checkSvg() + '</span>' +
      '<span class="qc7-ic">' + micSvg(14) + '</span> Sprachaufzeichnung</label>';
  }

  /* ── Feld-Katalog (window.FIELDS + DOM, alle Tabs) ────────────────── */
  function labelFor(id, el) {
    /* v504-label-fix: NIE den Placeholder nehmen — die App nutzt Musterwerte
       ("Musterstadt", "12345", "z.B. 1") als Placeholder. Reihenfolge:
       echtes label[for] -> HINTS-Map -> title -> id. */
    try {
      var l = document.querySelector('label[for="' + id + '"]');
      if (l && l.textContent && l.textContent.trim()) return l.textContent.trim().replace(/\s+/g, ' ').slice(0, 80);
    } catch (e) {}
    if (HINTS[id]) return HINTS[id];
    /* v1862a · DealPilot-Felder tragen ihr <label> als Geschwister in .f, ohne
       for= — gemessen standen „bgf", „standardstufe", „nutzungsart" nackt in
       der Übernahme-Tabelle. */
    try {
      var f = el && el.closest ? el.closest('.f') : null;
      var fl = f ? f.querySelector('label') : null;
      if (fl && fl.textContent && fl.textContent.trim()) return fl.textContent.replace(/\s+/g, ' ').replace(/\s*ℹ.*$/, '').trim().slice(0, 80);
    } catch (e) {}
    if (el && el.title && el.title.trim()) return el.title.trim().slice(0, 80);
    return id;
  }

  function buildCatalog() {
    /* v510: nur kuratierte Whitelist (statt aller 123 FIELDS). DOM liefert
       weiterhin kind/Optionen fuer Selects. */
    var cat = [];
    WL.forEach(function (w) {
      var id = w.id;
      if (_qcTarget && QC_IDS.indexOf(id) < 0) return;  /* v517: QC nur QC-Felder */
      var el = $(id);
      if (!el) {
        /* Sterne o.ae. haben kein klassisches Feld — hier nicht in WL, also skip */
        return;
      }
      var tag = el.tagName;
      if (tag !== 'INPUT' && tag !== 'SELECT' && tag !== 'TEXTAREA') return;
      if (el.type === 'checkbox' || el.type === 'hidden') return;
      var entry = { id: id, label: w.label, g: w.g };
      if (w.frage) entry.frage = w.frage;  /* v1259: Freitextfelder werden gefragt, nicht beschriftet */
      if (w.noc) entry.noc = 1;  /* v514: nicht als Chip zeigen/zaehlen, aber beim Auswerten fuellbar */
      if (HINTS[id]) entry.hint = HINTS[id];
      if (tag === 'SELECT') {
        entry.kind = 'select';
        entry.options = [];
        for (var i = 0; i < el.options.length; i++) {
          var o = el.options[i];
          if (o.value === '') continue;
          entry.options.push({ v: String(o.value).slice(0, 60), t: String(o.text || '').trim().slice(0, 60) });
        }
        if (!entry.options.length) return;
      } else {
        entry.kind = (el.type === 'date') ? 'date' : (el.type === 'number' ? 'num' : 'text');
      }
      cat.push(entry);
    });
    /* QC-Einzelposten (virtuell) zusaetzlich */
    if (_qcTarget) {
      WL_VIRT.forEach(function (w) {
        cat.push({ id: w.id, kind: 'num', label: w.label, g: w.g, hint: 'Nur den Einzelposten; Summe gehört zusätzlich in ze' });
      });
    }
    return cat;
  }
  /* v519: VOLLER Feld-Katalog fuer die AUSWERTUNG (alle window.FIELDS) -> auch
     Felder ausserhalb der Chip-Whitelist werden gefuellt, wenn man sie nennt
     (z.B. bank_inst "Volksbank", d1_type "Annuitaetendarlehen", Bauspar-Felder,
     Investment-These, Risiken ...). Die Chip-Wolke bleibt kuratiert (buildCatalog).
     Nur Objekt-Modus; im Quick Check bleibt es bei den QC-Feldern. */
  /* ── v1231 · Der Sanierungsbedarf war nie diktierbar ────────────────────
     Gemessen am 04.09.2026: von 235 Formularfeldern kennt die Auswertung 203,
     und die groesste Luecke ist EIN Block — die acht Gewerke im Reiter
     Investition, Karte „Sanierung". „Das Dach muss neu, fuenfzehntausend"
     ist genau das, was man vor Ort sagt, und es traf bis hierher nichts.

     Sie stehen bewusst NICHT in window.FIELDS: die Kachelwerte werden gar
     nicht gespeichert (im Datensatz steht nur `san`, die Summe). Der Block
     ist ein Rechner mit Richtwerten aus dem HTML — anhaken, Betrag anpassen,
     „In Sanierungskosten uebernehmen" druecken. Wer die Kacheln in FIELDS
     aufnaehme, baute einen zweiten Speicherweg fuer Werte, die keiner sein
     sollen (dieselbe Falle, vor der WM_FIELDS in storage.js warnt).

     Deshalb: nur in den AUSWERTUNGS-Katalog, nicht in die Speicherliste.
     Was danach mit der Summe passiert, entscheidet applyMerged(). */
  var SAN_GEWERKE = [
    ['f', 'Fenster'], ['e', 'Elektrik'], ['s', 'Sanitär'], ['h', 'Heizung'],
    ['d', 'Dach/Fassade'], ['b', 'Bäder'], ['k', 'Küche'], ['o', 'Sonstiges']
  ];
  function sanKatalog() {
    var out = [];
    SAN_GEWERKE.forEach(function (g) {
      out.push({ id: 'fesh_' + g[0], kind: 'bool',
                 label: 'Sanierungsbedarf ' + g[1],
                 hint: 'true, wenn ' + g[1] + ' saniert werden muss' });
      out.push({ id: 'fesh_' + g[0] + '_cost', kind: 'num',
                 label: 'Sanierungskosten ' + g[1] + ' (€)',
                 hint: 'geschätzte Kosten für ' + g[1] + ', nur wenn eine Zahl genannt wird' });
    });
    return out;
  }
  function buildFullCatalog() {
    var ids = (window.FIELDS && window.FIELDS.length) ? window.FIELDS.slice() : [];
    var cat = [], seen = {};
    ids.forEach(function (id) {
      if (seen[id]) return; seen[id] = 1;
      if (/^_/.test(id) || /^ai_/.test(id)) return;  /* interne/KI-Felder raus */
      var el = $(id);
      if (!el) return;
      var tag = el.tagName;
      if (tag !== 'INPUT' && tag !== 'SELECT' && tag !== 'TEXTAREA') return;
      if (el.type === 'hidden') return;
      var wl = WL_MAP[id];
      var entry = { id: id, label: wl ? wl.label : labelFor(id, el) };
      if (HINTS[id]) entry.hint = HINTS[id];
      /* v1168-VBOOL: Checkboxen waren hier ausgeschlossen — „alle Felder"
         schloss sie aber ein. Sie brauchen den ganzen Weg: 'bool' in der
         Katalog-Whitelist des Backends (sonst faellt es still auf 'text'),
         eine eigene Prompt-Zeile, eine Normalisierung, und in
         object-actions.js einen eigenen Zweig in applyMerged() — setInput()
         schreibt in .value und laesst ein Haekchen unberuehrt.
         Nur die AUSWERTUNG; die Chip-Wolke (buildCatalog) bleibt kuratiert. */
      if (el.type === 'checkbox') {
        cat.push({ id: id, kind: 'bool', label: entry.label, hint: entry.hint });
        return;
      }
      if (tag === 'SELECT') {
        entry.kind = 'select';
        entry.options = [];
        for (var i = 0; i < el.options.length; i++) {
          var o = el.options[i];
          if (o.value === '') continue;
          entry.options.push({ v: String(o.value).slice(0, 60), t: String(o.text || '').trim().slice(0, 60) });
        }
        if (!entry.options.length) return;
      } else {
        entry.kind = (el.type === 'date') ? 'date' : (el.type === 'number' ? 'num' : 'text');
      }
      cat.push(entry);
    });
    /* v1231: die Sanierungs-Gewerke kommen aus sanKatalog(), nicht aus FIELDS
       — und nur, wenn sie im DOM stehen. Sonst meldete der Katalog Felder,
       die es auf dieser Seite gar nicht gibt, und das Modell ordnete ins
       Leere zu. */
    sanKatalog().forEach(function (e) { if ($(e.id)) cat.push(e); });
    /* v2430 · me_modus ist ein VERSTECKTES Feld und fiel deshalb oben heraus -
       ansprechbar war der Modus der Mietentwicklung nie. Die Uebernahme setzt
       ihn ueber MietEntwicklung.setMode (object-actions.js _wertSchreiben). */
    if ($('me_modus')) cat.push({ id: 'me_modus', kind: 'select', label: 'Modus der Mietentwicklung',
      options: [{ v: 'prog', t: 'Prognose (Steigerung pro Jahr)' }, { v: 'detail', t: 'Detail (Erhöhungs-Treppe)' }, { v: 'einheiten', t: 'Aus Wohnungen (je Mietvertrag)' }] });
    /* v2430 · beim MFH: die Wohnungen samt Soll-Miete und Zielmiete. Bis hier
       kannte die Spracheingabe `_dpMfh` gar nicht - Einheiten gingen nur von
       Hand im Fenster. DpPotenzial.wohnungenAusText() uebernimmt sie. */
    try {
      if (window.DpMfhEinheiten && DpMfhEinheiten.artMitEinheiten && DpMfhEinheiten.artMitEinheiten()) {
        cat.push({ id: 'mfh_wohnungen', kind: 'text', label: 'Wohnungen des Mehrfamilienhauses',
          hint: 'Eine Zeile je genannter Wohnung im Format: Nr | Lage | Wohnfläche m2 | Ist-Kaltmiete Euro pro Monat (oder leer) | '
            + 'Soll-Miete Euro pro Monat nach normaler Erhöhung (Mieter bleibt) | Zielmiete Euro pro m2 nach Umbau | letzte Mieterhöhung (MM/JJJJ). '
            + 'Fehlendes leer lassen, nichts erfinden.' });
      }
    } catch (e) {}
    /* v1313 · Erbbaurecht. Die Checkbox steht NICHT in window.FIELDS - dort
       laufen nur die vier Zahlen; ein Haekchen geht ueber _erbpacht einen
       eigenen Speicherweg. Damit die KI „das ist Erbpacht“ trotzdem zuordnen
       kann, kommt der Eintrag von Hand dazu - wie die Sanierungs-Gewerke.
       kind 'bool' ist der Weg, den _wertSchreiben() in object-actions.js
       versteht: er setzt das Haekchen und feuert change, sonst bliebe die
       Rechenkette stehen. */
    /* v2218h · Marcel 14.10.2026: „schauen, ob alle neuen Felder auch
       reingesprochen werden können." GEMESSEN: 259 von 267 Formularfeldern im
       Katalog; die echten Lücken waren die Kaufnebenkosten in EURO (nur die
       Prozente standen in FIELDS) und die Schalter der Finanzierung. Die
       Euro-Felder rechnen ihre Prozente selbst nach (syncCosts, oninput). */
    [['makler_e', 'Maklerprovision in Euro'], ['notar_e', 'Notarkosten in Euro'], ['gba_e', 'Grundbuchkosten in Euro'],
     ['gest_e', 'Grunderwerbsteuer in Euro'], ['ji_e', 'Sonstige Kaufnebenkosten in Euro (Gutachter, Anfahrt)']].forEach(function (x) {
      if ($(x[0])) cat.push({ id: x[0], kind: 'num', label: x[1], hint: 'Nur, wenn ein Eurobetrag genannt wird - Prozentangaben gehören ins Prozentfeld.' });
    });
    [['d2_enable', 'Zweites Darlehen vorhanden', 'Setzen, wenn ein zweites Darlehen (z. B. KfW, Nachrang) genannt wird.'],
     ['d1_anschl_enable', 'Eigene Anschlussfinanzierung für Darlehen 1', 'Nur, wenn ausdrücklich Konditionen für die Zeit nach der Zinsbindung genannt werden.'],
     ['d2_anschl_enable', 'Eigene Anschlussfinanzierung für Darlehen 2', 'Nur, wenn ausdrücklich Konditionen für die Zeit nach der Zinsbindung von Darlehen 2 genannt werden.'],
     ['ek_ist_nk', 'Eigenkapital deckt genau die Kaufnebenkosten', 'Setzen, wenn gesagt wird, das Eigenkapital entspreche den Nebenkosten.'],
     ['erb_wert_ist_erb', 'Verkehrswert ist bereits der Wert mit Erbbaurecht', 'Nur bei Erbbaurecht, wenn der genannte Wert das Erbbaurecht schon berücksichtigt.']].forEach(function (x) {
      if ($(x[0])) cat.push({ id: x[0], kind: 'bool', label: x[1], hint: x[2] });
    });
    if ($("erbpacht")) cat.push({ id: 'erbpacht', kind: 'bool', label: 'Erbbaurecht / Erbpacht',
      hint: 'Das Grundstück gehört nicht mit, es wird gegen Erbbauzins überlassen. Nur setzen, wenn ausdrücklich von Erbbaurecht, Erbpacht oder Erbbauzins die Rede ist.' });
    return cat;
  }
  function catalogEntry(catalog, id) {
    for (var i = 0; i < catalog.length; i++) { if (catalog[i].id === id) return catalog[i]; }
    return null;
  }

  /* ── Modal oeffnen (wird aus runSelected awaited, wie der Import) ──── */
  /* ═══════════════════════════════════════════════════════════════════
     v1293e · DAS MIKROFON LIEF NACH DEM ABBRECHEN WEITER
     ═══════════════════════════════════════════════════════════════════
     Beim Durchgehen der Quellen-Kombinationen gemessen — mit einem
     synthetischen Audiostrom, damit der Recorder echt laeuft:

       vor  „Abbrechen":  recState recording · phase spricht · chunks 5
       nach „Abbrechen":  recState recording · phase spricht · chunks 8

     Der Recorder lief weiter, die Stuecke wuchsen, und `_rf` stand noch
     komplett da. Im Browser bleibt damit das Aufnahme-Symbol an —
     **jemand hat den Dialog beendet, und sein Mikrofon horcht weiter.**

     Das ist kein Schoenheitsfehler. Ein laufendes Mikrofon, von dem der
     Nutzer glaubt, es sei aus, ist ein Vertrauensbruch.

     URSACHE: der Abbrechen-Knopf rief `stopAll()` — das ist die Aufnahme
     des FREIEN Weges — und `done()`. Der Freisprech-Strom des DIALOGS
     (`_fs`) hat damit nichts zu tun und blieb unberuehrt. Beim zweiten
     Weg hinaus, `OA.apply()`, ist es dasselbe: dort schliesst ein
     anderes Modul das Fenster und weiss von `_fs` gar nichts.

     ZWEI RIEGEL, weil einer nicht reicht:

       1. `_viAufraeumen()` — eine Stelle, die alles abraeumt, gerufen von
          jedem bekannten Weg hinaus.
       2. EIN BEOBACHTER auf dem Overlay. Verschwindet es auf IRGENDEINEM
          Weg — Abbrechen, X, Uebernehmen, ein fremdes Modul, ein Fehler
          mittendrin —, raeumt er auf. Ein Mikrofon darf nicht davon
          abhaengen, dass jemand an eine Codezeile gedacht hat. */
  function _viAufraeumen(grund) {
    try { _fsStopHoeren(); } catch (e) {}
    try { _fsAus(); } catch (e) {}
    try { stopAll(); } catch (e) {}
    _rf = null;
    _vorlauf = []; _vorlaufFelder = null; _mbGewollt = false;
    /* `_mbGeholt` NICHT hier zuruecksetzen — es wird nach dem Schliessen
       noch gelesen (die Kette fragt ueber `done`, ob der Abruf lief).
       Geloescht wird es am ANFANG des naechsten Dialogs (v1293c). */
    try { if (_viWache) { _viWache.disconnect(); _viWache = null; } } catch (e) {}
    try { console.log('[voice] aufgeraeumt (' + (grund || '?') + ')'); } catch (e) {}
  }

  var _viWache = null;
  function _viWacheStarten() {
    try {
      if (_viWache) { _viWache.disconnect(); _viWache = null; }
      if (typeof MutationObserver !== 'function') return;
      _viWache = new MutationObserver(function () {
        if (!document.getElementById('oabi-ov')) _viAufraeumen('Overlay verschwunden');
      });
      _viWache.observe(document.body, { childList: true });
    } catch (e) {}
  }

  function open(onDone, opts) {
    injectCss();
    var OA = window.ObjectActions && window.ObjectActions._voice;
    if (!OA) { toast('Sprachmodul nicht bereit \u2014 Seite neu laden'); if (typeof onDone === 'function') onDone(); return; }
    /* ═══ v1310 · HIER brach die Kette ab ═════════════════════════════════
       Marcels Befund: „die Kombination Exposé, Marktbericht und der
       Sprechlauf funktionieren nicht. Er bricht dann ab."

       Diese Zeile war der Abbruch. Sie sollte verhindern, dass zwei
       Sprechläufe übereinander liegen — und das ist richtig. Nur prüft sie
       auf `#oabi-ov`, und diese ID gehört **auch dem Import-Fenster**
       (`openCombinedImport`). Steht das noch im DOM, steigt der Sprechlauf
       sofort wieder aus und meldet „fertig", ohne je gelaufen zu sein. Die
       Kette geht dann zum nächsten Schritt weiter, als wäre nichts
       gewesen.

       Wer den Sprechlauf EINZELN öffnet, hat kein zweites Fenster —
       deshalb fiel es nie auf. Erst die Kette bringt beide zusammen.

       Jetzt hält nur noch ein LAUFENDER SPRECHLAUF (`.vi-mode`) ihn auf.
       Ein fremdes Fenster mit derselben ID wird abgeräumt, nicht
       respektiert: die Kette hat es gerade geschlossen, sein Rest im DOM
       ist ein Überbleibsel, kein Anspruch. */
    var _offen = $('oabi-ov');
    if (_offen && _offen.classList.contains('vi-mode')) {
      if (typeof onDone === 'function') onDone();
      return;
    }
    if (_offen) {
      try { console.log('[voice-import] fremdes oabi-ov abgeraeumt (Kette)'); } catch (e) {}
      _offen.remove();
    }

    _doneFired = false;
    var done = function (payload) {
      if (_doneFired) return; _doneFired = true;
      /* v1293: Der Aufrufer (die Pre-Flight-Kette) muss erfahren, ob die
         Marktbewertung hier schon gelaufen ist — sonst startet er sie ein
         zweites Mal, und zweimal abrufen heisst zweimal bezahlen. */
      var p = payload || {};
      try { p.marktGeholt = !!_mbGeholt; } catch (e) {}
      try { if (typeof onDone === 'function') onDone(p); } catch (e) {}
    };
    _qcTarget = !!(opts && opts.target === 'qc');  /* v506-qc-items */
    /* v1293: Was vor dem Sprechlauf lief, und ob die Marktbewertung auf
       der Pre-Flight-Karte mit angehakt war. */
    _vorlauf = (opts && Array.isArray(opts.vorlauf)) ? opts.vorlauf.slice() : [];
    _mbGewollt = !!(opts && opts.marktbewertung);
    _vorlaufFelder = (opts && Array.isArray(opts.vorlaufFelder)) ? opts.vorlaufFelder.slice() : null;
    /* v1293c: MODULVARIABLE — beim zweiten Oeffnen zuruecksetzen.
       Gemessen: der zweite Sprechlauf meldete "schon geholt", obwohl
       er selbst nichts geholt hatte; die Kette haette daraufhin ihren
       eigenen Abruf uebersprungen und der Nutzer stuende ohne
       Marktbewertung da. Ein Zustand, der einen Dialog ueberlebt, gehoert
       an dessen Anfang geloescht. */
    _mbGeholt = false;
    OA.reset();
    OA.setMode(!!(opts && opts.target === 'qc'), done);

    /* ═══ v1310 · Zwei Fenster, eine ID — daran brach die Kette ═══════════
       Marcels Befund vom 11.09.2026: „die Kombination Exposé, Marktbericht
       und der Sprechlauf funktionieren nicht. Er bricht dann ab."

       NACHGESTELLT und bestätigt: der Import (`openCombinedImport`) baut
       sein Overlay mit `id="oabi-ov"` — und der Sprechlauf benutzt
       DIESELBE ID. Steht das Import-Fenster beim Öffnen noch im DOM,
       liefert `getElementById('oabi-ov')` das ALTE Element. Der Sprechlauf
       baut sein Fenster zwar, findet darin aber nichts wieder: gemessen
       blieb `#vi-sk-frei` leer, die Startkarte erschien nie. Für den
       Nutzer sieht das aus wie ein Abbruch.

       Warum das lange gutging: wer den Sprechlauf einzeln öffnet, hat kein
       zweites Fenster. Erst die KETTE bringt beide zusammen — und dort
       schließt der Import erst, wenn sein `onDone` durch ist.

       Ein vorhandenes Fenster wird deshalb abgeräumt, bevor das eigene
       entsteht. Die Klasse bleibt (`.oabi-ov` trägt das gesamte CSS), die
       ID gehört aber immer dem Fenster, das gerade offen ist. */
    try {
      var _alt = document.getElementById('oabi-ov');
      if (_alt) {
        try { console.log('[voice-import] altes oabi-ov gefunden und abgeraeumt'); } catch (x) {}
        _alt.remove();
      }
    } catch (e) {}

    var ov = document.createElement('div');
    ov.className = 'oabi-ov vi-mode'; ov.id = 'oabi-ov';  /* v504-white: gescopter Restyle */
    ov.innerHTML =
      '<div class="oabi-modal">' +
        '<div class="oabi-head"><span style="color:var(--gold,#C9A84C)">' + micSvg(22) + '</span><h3>Sprachaufzeichnung</h3></div>' +
        '<div class="oabi-sub">Objekt frei einsprechen \u2014 Adresse, Kaufpreis, Fl\u00e4chen, Miete und Zusatzeinnahmen, Zustand, Lage, Bodenrichtwert, Annahmen, Bewirtschaftung, Finanzierung \u2014 und was du davon h\u00e4ltst: Risiken, deine These. Freie Formulierungen werden auf die passenden Felder gebr\u00fcckt. Bis zu 4 Minuten.</div>' +
        '<div class="oabi-body">' +
          /* v1300b: geteilte Ansicht \u2014 links das Mikrofon, rechts \u201ewas
             schon steht". Der Beh\u00e4lter ist ein Grid, das bei schmalem
             Fenster auf eine Spalte f\u00e4llt (CSS weiter unten). */
          '<div class="vi-frei-buehne">' +
          '<div id="vi-rec">' +
            '<div class="vi-status" id="vi-status"><span class="vi-dot"></span><span class="vi-time" id="vi-time">00:00</span><span id="vi-statetxt">Aufnahme l\u00e4uft \u2026</span></div>' +
            '<div class="vi-catline" id="vi-catline"></div>' +
            '<div class="vi-orbit" id="vi-orbit">' +
              '<div class="vi-rings"><i></i><i></i><i></i></div>' +
              '<div class="vi-mic" id="vi-mic">' + micSvg(40, '#1a1508') + '</div>' +
              '<div class="vi-chips" id="vi-chips"></div>' +
            '</div>' +
            '<div class="vi-listen" id="vi-listen"><span id="vi-listen-txt">H\u00f6rt zu</span><span class="vi-dots"><i></i><i></i><i></i></span></div>' +
            '<div class="vi-prog"><div class="vi-prog-row"><span id="vi-chips-count"></span><span id="vi-prog-pct"></span></div><div class="vi-track"><i id="vi-fill"></i></div></div>' +
            '<div class="vi-nkhint" id="vi-nkhint"></div>' +
            '<details class="vi-transcript">' +
              '<summary>Mitschrift anzeigen / bearbeiten</summary>' +
              '<div id="vi-level"><i></i></div>' +
              '<textarea id="vi-live" placeholder="Gesprochener Text erscheint hier \u2026 (editierbar)"></textarea>' +
              '<div class="vi-livehint" id="vi-livehint">Live-Mitschrift \u2014 ausgewertet wird beim Klick auf Weiter die Audio-Aufnahme.</div>' +
            '</details>' +
            '<div class="vi-recbtns">' +
              '<button type="button" class="vi-rbtn" id="vi-pause">' + pauseSvg() + ' Pause</button>' +
              '<button type="button" class="vi-rbtn" id="vi-stop">' + stopSvg() + ' Stopp</button>' +
            '</div>' +
          '</div>' +
          /* v1300b: dieselbe Spalte wie im geführten Weg, gefüllt aus dem
             Formular und dem, was die laufende Auswertung erkannt hat. */
          '<div class="vi-rf-stand" id="vi-frei-stand"></div>' +
          '</div>' +
          '<div id="oabi-result"></div>' +
        '</div>' +
        '<div class="oabi-foot">' +
          '<button type="button" class="oabi-btn" id="oabi-cancel">Abbrechen</button>' +
          '<button type="button" class="oabi-btn primary" id="vi-next">Weiter \u2014 auswerten</button>' +
          '<button type="button" class="oabi-btn primary" id="oabi-apply" disabled style="display:none">' + checkSvg() + ' Ausgew\u00e4hlte \u00fcbernehmen</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(ov);

    $('oabi-cancel').addEventListener('click', function () {
      _viAufraeumen('Abbrechen');   /* v1293e: samt Mikrofon */
      var x = $('oabi-ov'); if (x) x.remove();
      OA.setMode(false, null);
      done();
    });
    $('vi-pause').addEventListener('click', togglePause);
    $('vi-stop').addEventListener('click', stopRecordingKeep);
    $('vi-next').addEventListener('click', function () { evaluate(OA); });
    $('oabi-apply').addEventListener('click', function () {
      /* ═══ v1267 · Warnen, bevor ein GEFÜLLTES Objekt überschrieben wird ═══
         Am 08.09.2026 selbst hineingelaufen: Objekt 2026-001 war geöffnet,
         ein Sprechlauf-Test lief, und mit dem Übernehmen-Knopf wurden
         17 Felder eines fremden Datensatzes überschrieben — Adresse,
         Wohnfläche, Baujahr, Kaufpreis, Miete. Die Zeile darunter (v514)
         speichert anschliessend SOFORT und ohne Rückfrage; damit war der
         alte Stand weg, bevor irgendetwas auffiel.

         Das ist keine Ungeschicklichkeit, sondern eine Falle im Ablauf:
         Wer ein Objekt offen hat und eine Aufnahme macht, will fast immer
         DIESES Objekt ergänzen — aber eben nicht seine Stammdaten
         überschreiben. Und es gibt keinen Rückweg: die Objekt-Historie
         speichert nur Metadaten, ein Rückgängig gibt es nicht.

         Gewarnt wird NUR, wenn wirklich etwas auf dem Spiel steht: das
         Objekt trägt bereits Kerndaten UND die Übernahme würde mindestens
         eines davon ändern. Bei einem leeren Objekt — dem Normalfall nach
         „Objekt anlegen" — kommt keine Frage. */
      /* Gelesen wird die gerenderte Tabelle, nicht `_merged` — das ist
         modul-intern in object-actions.js, und die Bridge gibt es nicht
         heraus (sie kennt nur reset/setMode/addRow/render/apply). Der
         angezeigte Wert reicht: er ist genau das, was der Nutzer gleich
         übernimmt. Nur ANGEHAKTE Zeilen zählen — abgewählte ändern nichts. */
      var _kern = ['str', 'hnr', 'plz', 'ort', 'wfl', 'baujahr', 'kp', 'nkm'];
      var _kollision = [];
      try {
        var _ovT = $('oabi-ov');
        _kern.forEach(function (id) {
          var el = document.getElementById(id);
          var alt = el ? String(el.value || '').trim() : '';
          if (!alt) return;                       /* leer: nichts zu verlieren */
          var cb = _ovT && _ovT.querySelector('.oabi-tbl input[type="checkbox"][data-id="' + id + '"]');
          if (!cb || !cb.checked) return;         /* wird gar nicht übernommen */
          var zeile = cb.closest('tr');
          /* v1267b: NICHT die letzte Zelle — die traegt die Quelle
             („Sprachaufzeichnung"). Im Browser gemessen ist die Reihenfolge
             Haken · Label · WERT · Quelle(.src). Also die Zelle vor `.src`,
             mit der vorletzten als Rueckfall, falls die Klasse mal fehlt. */
          var kommt = '';
          if (zeile) {
            var srcTd = zeile.querySelector('td.src');
            var wertTd = srcTd ? srcTd.previousElementSibling : null;
            if (!wertTd) {
              var alle = zeile.querySelectorAll('td');
              wertTd = alle.length >= 2 ? alle[alle.length - 2] : null;
            }
            kommt = wertTd ? String(wertTd.textContent || '').trim() : '';
          }
          /* Ziffern vergleichen, damit „200.000" und „200000" nicht als
             Änderung durchgehen — sonst warnt es bei jeder Formatierung. */
          var nurZiffern = function (s) { return s.replace(/[^0-9a-zA-ZäöüÄÖÜß]/g, '').toLowerCase(); };
          if (kommt && nurZiffern(kommt) !== nurZiffern(alt)) {
            _kollision.push(labelFor(id) + ': ' + alt + ' → ' + kommt);
          }
        });
      } catch (e) { _kollision = []; }

      if (_kollision.length) {
        var frage = 'Dieses Objekt hat bereits Stammdaten. Die Übernahme ändert:\n\n  ' +
          _kollision.slice(0, 8).join('\n  ') +
          (_kollision.length > 8 ? '\n  … und ' + (_kollision.length - 8) + ' weitere' : '') +
          '\n\nDas lässt sich nicht rückgängig machen. Wirklich überschreiben?';
        /* confirm() blockiert und ist hier genau richtig: es geht um einen
           Datenverlust, der sonst unbemerkt bliebe. */
        if (!window.confirm(frage)) return;
      }

      OA.apply();  /* applyMerged: schreibt, schliesst, fired done */
      /* v514: nach Sprach-Uebernahme das Objekt einmal speichern (nur Objekt-Kontext) */
      if (!_qcTarget) {
        try { if (typeof window.saveObj === 'function') Promise.resolve(window.saveObj({ silent: true })); } catch (e) {}
      }
    });

    _viWacheStarten();  /* v1293e: raeumt auf, egal wer das Fenster schliesst */
    /* ══ v1742 · DIREKT IN DEN GEFÜHRTEN WEG ══
       Marcel am 01.10.2026: die Strecke „Frag mich durch" soll als eigener
       Knopf in die Datenaufnahme-Karte, unter dem Namen „Geführte Eingabe".

       Wer dort darauf geklickt hat, hat die Frage der Startkarte bereits
       beantwortet. Sie trotzdem zu zeigen hiesse, zweimal dasselbe zu
       fragen — und beim zweiten Mal mit anderen Worten.

       Der geführte Weg selbst bleibt unverändert: derselbe Fragen-Ablauf,
       dieselben Regeln (tippen oder sprechen, „Weiss ich nicht" beendet
       eine Frage, „Fertig" springt zur Tabelle). */
    /* v2218h · Marcel 14.10.2026: „Unter Sprache kommt noch ein Modal mit
       Freisprechen und Geführt. Das haben wir so nicht mehr - der Schritt kann
       raus, es wird direkt zum Freisprechen geführt." Die geführte Eingabe hat
       seit v1742 eine eigene Kachel; die Wahl hier fragte zum zweiten Mal.
       `_startkarte()` hat damit keinen Aufrufer mehr (grep, 14.10.2026) -
       beim nächsten Anfassen der Datei entfernen. */
    if (opts && opts.gefuehrt) { _gefuehrt(OA); }
    else { startRecording(); }
  }

  /* ═══════════════════════════════════════════════════════════════════
     v1275 · DIE WAHL BEIM ÖFFNEN — frei erzählen oder durchfragen lassen
     ═══════════════════════════════════════════════════════════════════
     Marcels Entscheidung zur Demo (design/Vorschlaege/sprechlauf-dialog-*):
     „das kann man auswaehlen ob co pilot oder frei sprechen." Das ist
     Variante C aus dem Konzept.

     Bis v1274 startete die Aufnahme sofort beim Oeffnen. Wer nicht weiss,
     was DealPilot hoeren will, stand damit vor einem laufenden Mikrofon -
     der unfreundlichste Moment der ganzen App.

     Jetzt steht davor eine Frage mit zwei Antworten:

       Ich erzaehle frei   -> alles wie bisher (Aufnahme, Orbit, Auswertung,
                              danach die Rueckfragen aus v1273)
       Frag mich durch     -> derselbe Fragen-Ablauf, nur von Anfang an und
                              ueber ALLE Bloecke statt nur ueber die Luecken

     Der geführte Weg braucht KEINE neue Maschinerie: er ist der
     Rueckfragen-Zustand aus v1273 mit `alle = true`. Deshalb gelten dort
     auch dieselben Regeln - tippen oder sprechen, „Weiss ich nicht"
     beendet eine Frage, „Fertig" springt jederzeit zur Tabelle.

     Kein Modus wird gemerkt: die Wahl faellt bei jedem Oeffnen neu. Ein
     gemerkter Modus waere genau dann falsch, wenn er am meisten stoert -
     beim naechsten Objekt, das anders liegt als das letzte. */
  function _startkarteStil() {
    if ($('vi-sk-stil')) return;
    var s = document.createElement('style');
    s.id = 'vi-sk-stil';
    s.textContent = [
      '#vi-start{padding:6px 2px 2px}',
      '.vi-sk-frage{font:600 19px/1.35 "Space Grotesk",system-ui,sans-serif;margin:0 0 4px}',
      '.vi-sk-sub{font:400 13.5px/1.5 Inter,system-ui,sans-serif;opacity:.75;margin:0 0 18px}',
      '.vi-sk-wahl{display:grid;grid-template-columns:1fr 1fr;gap:12px}',
      '@media(max-width:620px){.vi-sk-wahl{grid-template-columns:1fr}}',
      '.vi-sk-btn{text-align:left;cursor:pointer;border-radius:14px;padding:16px 18px;',
      '  border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 38%, transparent);',
      '  background:var(--wl-fbf8f2, #FBF8F2);color:inherit;transition:background .16s ease, box-shadow .16s ease}',   /* v1290c: heller Grund */
      '.vi-sk-btn:hover{background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 12%, transparent);',
      '  box-shadow:0 0 0 3px color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 14%, transparent)}',
      '.vi-sk-btn .t{display:block;font:700 14.5px/1.2 "Space Grotesk",system-ui,sans-serif;',
      '  color:var(--wl-c9a84c, #C9A84C);margin-bottom:6px}',
      '.vi-sk-btn .u{display:block;font:400 12.5px/1.45 Inter,system-ui,sans-serif;opacity:.72}',
      '.vi-sk-btn .z{display:block;margin-top:9px;font:600 10px/1 "JetBrains Mono",ui-monospace,monospace;',
      '  letter-spacing:.1em;text-transform:uppercase;opacity:.5}'
    ].join('');
    document.head.appendChild(s);
  }

  /* ═══ v1302 · Die Spalte geht MIT der Aufnahme ══════════════════════════
     Marcels Befund vom 11.09.2026: „da siehst du ein merkwürdiges Feld
     rechts in schwarz, und wenn ich Eingaben gemacht habe und auf
     Übernehmen klicke, dann ist das Eingabefenster weg."

     Beides derselbe Fehler, und er ist meiner aus `v1300b`. Die neue
     Spalte „Was schon steht" hängt in `.vi-frei-buehne`, einem Grid mit
     zwei Spalten. An DREI Stellen wird `vi-rec` auf `display:none`
     gesetzt — beim Start der Startkarte, beim Aufbau des geführten
     Dialogs und nach der Auswertung.

     Die Spalte blieb dabei stehen: ein leerer, fast schwarzer Kasten
     (`--vi-card` auf `--vi-surface`) an der rechten Seite. Und weil das
     Grid weiter zwei Spalten aufspannte, bekam der nachfolgende Inhalt
     nur noch die linke — das „Eingabefenster weg".

     `_recAus()` räumt jetzt beides zusammen ab. Wer das Aufnahmefenster
     versteckt, versteckt seine Spalte mit; die Bühne fällt auf eine
     Spalte zurück, damit das, was danach kommt, die volle Breite hat. */
  function _recAus() {
    var rec = $('vi-rec'); if (rec) rec.style.display = 'none';
    var st = $('vi-frei-stand'); if (st) st.style.display = 'none';
    var b = document.querySelector('.vi-frei-buehne');
    if (b) b.style.display = 'block';
  }

  /* Das Gegenstück. Beide gehören zusammen: `''` statt eines festen Wertes,
     damit wieder gilt, was im Stylesheet steht — die Bühne ist dort ein
     Grid, und auf schmalen Geräten eine einzelne Spalte. Ein hier
     hartgesetztes `grid` würde die Media-Query aushebeln. */
  function _recAn() {
    var rec = $('vi-rec'); if (rec) rec.style.display = '';
    var st = $('vi-frei-stand'); if (st) st.style.display = '';
    var b = document.querySelector('.vi-frei-buehne');
    if (b) b.style.display = '';
  }

  function _startkarte(OA) {
    _startkarteStil();
    _recAus();
    var nx = $('vi-next'); if (nx) nx.style.display = 'none';
    var body = document.querySelector('.oabi-ov.vi-mode .oabi-body');
    if (!body) { startRecording(); return; }   /* im Zweifel wie bisher */
    /* v1275b: Der Kopftext beschreibt bis hierher NUR das freie Einsprechen
       („Bis zu 4 Minuten"). Vor der Wahl waere das eine halbe Auskunft -
       also neutral, und nach der Wahl der Text, der zum Weg passt. */
    var sub = document.querySelector('.oabi-ov.vi-mode .oabi-sub');
    var subOriginal = sub ? sub.textContent : '';
    if (sub) sub.textContent = 'Zwei Wege, dasselbe Ziel: sprich frei über das Objekt, ' +
      'oder lass dich Frage für Frage durchführen.';
    var h = document.createElement('div');
    h.id = 'vi-start';
    h.innerHTML =
      '<div class="vi-sk-frage">Wie möchtest du das Objekt aufnehmen?</div>' +
      '<div class="vi-sk-sub">Beide Wege enden gleich — in der Übernahme-Tabelle, ' +
        'in der du jede Zeile noch abwählen kannst.</div>' +
      '<div class="vi-sk-wahl">' +
        '<button type="button" class="vi-sk-btn" id="vi-sk-frei">' +
          '<span class="t">Ich erzähle frei</span>' +
          '<span class="u">Sprich einfach los — Adresse, Preis, Miete, Zustand, was dir einfällt. ' +
            'Danach frage ich nach, was für die Rechnung noch fehlt.</span>' +
          '<span class="z">Bis zu 4 Minuten · schnellster Weg</span>' +
        '</button>' +
        '<button type="button" class="vi-sk-btn" id="vi-sk-fuehr">' +
          '<span class="t">Frag mich durch</span>' +
          '<span class="u">Ich frage der Reihe nach — Preis, Miete, Fläche, Adresse und den Rest. ' +
            'Antworten kannst du tippen oder sprechen.</span>' +
          '<span class="z">Frage für Frage · nichts vergessen</span>' +
        '</button>' +
      '</div>';
    body.insertBefore(h, body.firstChild);
    $('vi-sk-frei').addEventListener('click', function () {
      h.remove();
      if (sub) sub.textContent = subOriginal;   /* v1275b: wieder der Text zum freien Weg */
      /* v1302: `_recAus()` hat beim Zeigen der Startkarte auch die Spalte
         und das Grid abgeräumt — beides muss hier zurück. Ein Ausblenden
         ohne passendes Einblenden ist keine halbe Lösung, sondern eine
         neue Falle: gemessen war nach diesem Klick die ganze Aufnahme
         unsichtbar. */
      _recAn();
      if (nx) nx.style.display = '';
      startRecording();
    });
    $('vi-sk-fuehr').addEventListener('click', function () {
      h.remove();
      _gefuehrt(OA);
    });
  }

  /* Der geführte Weg: derselbe Fragen-Ablauf wie die Rückfragen, nur über
     ALLE Blöcke und ohne Aufnahme davor. */
  function _gefuehrt(OA) {
    /* v1290: Der Kopf sagt jetzt, welcher Weg laeuft. Bis hierher stand
       ueber dem gefuehrten Dialog „FREI EINSPRECHEN · Sprachaufzeichnung"
       — der Titel des ANDEREN Weges (design/mockups/sprechlauf2.png). */
    _rfKopfSetzen('CO-PILOT · GEFÜHRTE AUFNAHME', 'Objekt aufnehmen',
      'Ich frage der Reihe nach und rechne unterwegs mit. Antworten kannst du sprechen oder tippen — ' +
      '„Weiß ich nicht" überspringt, „Fertig" bringt dich jederzeit zur Übersicht.');
    var catalog = _qcTarget ? buildCatalog() : buildFullCatalog();
    rueckfragen(OA, { transcript: '', fields: {}, unsicher: [] }, catalog, true);  }

  /* === v3073 · DER TON KOMMT AUS DEM DETAILGRAD ======================
     Bis v3072 fragte der Co-Pilot beim ersten geführten Lauf nach der
     Erfahrung („Erste Immobilie · Schon ein paar gemacht · Profi", v1115,
     Merker dp_rf_erfahrung) und setzte damit den Ton. Marcel 02.11.2026:
     „Dann müssen wir in der geführten Eingabe auch nicht mehr fragen, wo
     er steht, weil wir das ja dann anhand der drei Stufen wissen."

     Der Detailgrad des Objekts (js/detailgrad.js) sagt es jetzt:
       Einsteiger      -> Lernmodus  (Wozu-Satz an jeder Frage)
       Fortgeschritten -> Normal
       Experte         -> Investor-Modus (knapp)
     Der Ton-Knopf und „erklär mir das" bleiben; wer unterwegs umstellt,
     behält das für diesen Lauf. Die Frage, ihre drei Aktionen und ihr
     Merker sind ausgebaut. */
  function _rfTonAusDetailgrad() {
    var s = 1;
    try { s = window.DpDetailgrad ? DpDetailgrad.stufe() : 2; } catch (e) { s = 2; }
    _rfModusSetzen(s >= 3 ? 'profi' : (s === 2 ? 'normal' : 'lernen'), true);
    try { localStorage.removeItem('dp_rf_erfahrung'); } catch (e) {}   /* der alte Merker der Frage */
  }

  /* v2050 - die gemerkte Ansage HOLEN und dabei verbrauchen. Wer sie
     angehaengt hat, bekommt sie kein zweites Mal: sonst stuende sie
     beim Neuling zweimal da, und genau das war der Befund. */
  function _rfAnsageHolen() {
    if (!_rf || !_rf.ansage) return '';
    var t = _rf.ansage; _rf.ansage = ''; return t;
  }

  /* Die Ansage als eigene Blase - fuer den, der die Tonfrage nicht
     bekommt, weil er sie schon einmal beantwortet hat. */
  function _rfAnsage() {
    var t = _rfAnsageHolen();
    if (t) _rfBlase('co', t);
  }

  /* === v1115-WERK - ERKLAERUNG AUF ABRUF, AN JEDER FRAGE ==============
     Marcels Ansage: "Bei jedem Punkt kann man dann auch sagen: Erklaere
     mir das oder Erklaerung abgeben, oder man hat so ein Infofenster, wo
     dann eine Erklaerung kommt, wenn man die anklickt - also so ein
     bisschen interaktiver wird und auch fuer Leute, die keine Ahnung
     haben, dass es erklaert wird."

     Der Lernmodus zeigt den Wozu-Satz seit v1378 von selbst. Was fehlte,
     war der Weg dorthin fuer alle anderen: ein Knopf an der Frage, der
     dieselbe Erklaerung auf Verlangen zeigt - ohne den Ton umzustellen.

     Was hier NICHT passiert: eine neue Erklaerung erfinden. Es ist
     derselbe Text, den der Lernmodus zeigt, plus die Auskunft des
     Co-Piloten, wenn jemand mehr wissen will. */
  /* v2052 - `gesagt` ist der Satz, den der Nutzer wirklich benutzt hat.
     Ueber den Chip bleibt es bei der Vorgabe; getippt oder gesprochen
     steht jetzt im Verlauf, was gesagt wurde. Ein Verlauf, der die
     eigenen Worte ersetzt, ist keiner. */
  function _rfErklaerZeigen(gesagt) {
    if (!_rf) return;
    var e = _rf.offen && _rf.offen[_rf.i];
    if (!e) return;
    var w = _rfWozu(e);
    var name = _rfFeldName((e.ids && e.ids[0]) || '') || e.frage;
    _rfBlase('ich', escH(String(gesagt || '').trim()) || 'Erklär mir das.');
    if (w) {
      _rfBlase('co', '<b>' + escH(name) + '</b>' +
        '<div class="vi-rf-wozu" style="margin-top:6px">' + escH(w) + '</div>' +
        '<div style="margin-top:8px;opacity:.8">Reicht dir das nicht, frag einfach weiter — ' +
        'zum Beispiel <b>"wie wirkt sich das auf den Score aus"</b>.</div>');
    } else {
      /* Kein hinterlegter Satz: dann antwortet der Co-Pilot selbst, über
         denselben Weg wie bei jeder freien Frage — statt zu schweigen oder
         hier eine zweite Erklärquelle aufzumachen. */
      try {
        _rfFrageBeantworten('Was bedeutet "' + name + '" bei einer Immobilien-Investition, '
          + 'und wozu brauchst du die Angabe? Kurz und in einfachen Worten.');
        return;   /* die Antwort zeichnet selbst weiter */
      } catch (ex) {
        _rfBlase('co', 'Dazu habe ich gerade keine Erklärung — frag mich ruhig direkt.');
      }
    }
    _rfDranZeichnen();
  }


  /* ── Aufnahme + Live-Vorschau ─────────────────────────────────────── */
  function pickMime() {
    var cands = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
    if (!window.MediaRecorder || !MediaRecorder.isTypeSupported) return '';
    for (var i = 0; i < cands.length; i++) { if (MediaRecorder.isTypeSupported(cands[i])) return cands[i]; }
    return '';
  }

  function startRecording() {
    st.chunks = []; st.elapsed = 0; st.finalText = '';
    st.running = false; st.paused = false; st.stopped = false;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) {
      setState('stopped', 'Aufnahme wird von diesem Browser nicht unterst\u00fctzt');
      var nx = $('vi-next'); if (nx) nx.disabled = true;
      return;
    }
    navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } })
      .then(function (stream) {
        st.stream = stream;
        st.mime = pickMime() || 'audio/webm';
        /* v535-singleconsumer: MediaRecorder NICHT mehr direkt am Mic (Dual-Consumer ->
           Browser "muted" einen Zweig -> Live-PCM peak=0). Recorder wird in startStream
           aus dem AudioContext-Graphen gespeist (genau ein Mic-Consumer). */
        st.running = true;
        st.lastTick = Date.now();
        st.timer = setInterval(tick, 300);
        _catalog = buildCatalog();
        buildChips();
        /* v1300b: die Spalte steht von Anfang an da — mit dem, was aus dem
           Formular schon bekannt ist. Erst dadurch sieht man beim Sprechen,
           was noch fehlt, statt es am Ende zu erfahren. */
        _viFrei = {};
        /* v1301: ab jetzt breit — die Aufnahme trägt zwei Spalten. */
        try { document.querySelector('.oabi-ov.vi-mode').classList.add('vi-breit'); } catch (e) {}
        /* v1300c: zweimal — sofort und im nächsten Bild. Beim Messen blieb
           die Spalte leer, obwohl die Funktion fehlerfrei läuft: zu diesem
           Zeitpunkt ist `vi-frei-stand` je nach Startweg noch nicht im DOM.
           Ein `try/catch` verschluckt das lautlos, deshalb der zweite
           Anlauf statt einer stillen Niederlage. */
        try { _freiStandZeichnen(); } catch (e) {}
        setTimeout(function () { try { _freiStandZeichnen(); } catch (e) {} }, 0);
        startStream(stream);  /* v507: Streaming statt Web Speech */
        setState('rec', 'Aufnahme l\u00e4uft \u2026');
      })
      .catch(function (err) {
        setState('stopped', 'Mikrofon-Zugriff fehlgeschlagen: ' + ((err && err.name) || err));
        var nx = $('vi-next'); if (nx) nx.disabled = true;
      });
  }

  function setState(mode, txt) {
    var s = $('vi-status'); if (!s) return;
    s.classList.toggle('paused', mode === 'paused');
    s.classList.toggle('stopped', mode === 'stopped');
    var t = $('vi-statetxt'); if (t) t.textContent = txt;
  }

  function tick() {
    if (!$('oabi-ov')) { stopAll(); return; }  /* Modal anderweitig geschlossen */
    if (st.running && !st.paused) {
      var now = Date.now();
      st.elapsed += (now - st.lastTick) / 1000;
      st.lastTick = now;
      if (st.elapsed >= MAX_SEC) { stopRecordingKeep(); setState('stopped', '4-Minuten-Limit erreicht \u2014 jetzt auswerten'); }
    } else {
      st.lastTick = Date.now();
    }
    var tEl = $('vi-time');
    if (tEl) { var sec = Math.min(Math.floor(st.elapsed), MAX_SEC); var m = Math.floor(sec / 60), r = sec % 60; tEl.textContent = (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r; }
  }

  function startLevelMeter(stream) {
    try {
      st.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      var src = st.audioCtx.createMediaStreamSource(stream);
      st.analyser = st.audioCtx.createAnalyser();
      st.analyser.fftSize = 512;
      src.connect(st.analyser);
      var data = new Uint8Array(st.analyser.frequencyBinCount);
      (function loop() {
        if (!st.analyser || !$('vi-level')) return;
        st.analyser.getByteTimeDomainData(data);
        var sum = 0;
        for (var i = 0; i < data.length; i += 4) { var d = (data[i] - 128) / 128; sum += d * d; }
        var rms = Math.sqrt(sum / (data.length / 4));
        var bar = document.querySelector('#vi-level i');
        if (bar) bar.style.width = (st.paused || st.stopped ? 0 : Math.min(100, Math.round(rms * 380))) + '%';
        requestAnimationFrame(loop);
      })();
    } catch (e) {}
  }

  /* v507: Live-Streaming an /api/v1/ai/voice-stream -> OpenAI Realtime.
     Liefert den Live-Text in JEDEM Browser + speist die Chip-Wolke. Parallel
     laeuft MediaRecorder weiter (Audio-Blob fuer die finale Auswertung). */
    function startStream(stream) {
    /* v536-livechunks: Web-Audio liefert auf manchen Geraeten Stille -> Realtime-WS
       unbrauchbar (peak=0). Live-Mitschrift kommt jetzt aus dem MediaRecorder-Pfad
       (hat nachweislich Ton): Recorder laeuft DIREKT am Mic; alle ~5s wird der
       bisherige Mitschnitt via POST /transcribe-chunk transkribiert und angezeigt.
       Die finale, exakte Auswertung bleibt unveraendert (collectBlob -> extract-voice). */
    try { st.rec = st.mime ? new MediaRecorder(stream, { mimeType: st.mime }) : new MediaRecorder(stream); }
    catch (e) { try { st.rec = new MediaRecorder(stream); } catch (e2) { st.rec = null; } }
    if (st.rec) {
      st.rec.ondataavailable = function (ev) { if (ev.data && ev.data.size) st.chunks.push(ev.data); };
      try { st.rec.start(1000); } catch (e) {}
    }
    sx.finalText = ''; sx.delta = '';
    /* v537-qmreset: quickMatch-State je Aufnahme zuruecksetzen (Greening + Cap) */
    qm.calls = 0; qm.lastLen = 0; qm.inflight = false; qm.kostenCent = 0;  /* v1259: auch die Rechnung */
    if (qm.timer) { clearTimeout(qm.timer); qm.timer = null; }
    if (typeof qm.max !== 'number') qm.max = 60;
    if (sx.liveTimer) { clearInterval(sx.liveTimer); sx.liveTimer = null; }
    sx.liveBusy = false; sx.liveLastLen = 0;
    sx.liveTimer = setInterval(function () {
      if (st.paused || st.stopped || sx.liveBusy) return;
      if (!st.chunks || !st.chunks.length || st.chunks.length === sx.liveLastLen) return;
      sx.liveLastLen = st.chunks.length; sx.liveBusy = true;
      var blob; try { blob = new Blob(st.chunks, { type: st.mime || 'audio/webm' }); } catch (e) { sx.liveBusy = false; return; }
      if (!blob || blob.size < 1200) { sx.liveBusy = false; return; }
      var r = new FileReader();
      r.onloadend = function () {
        var b64 = String(r.result || '').split(',')[1] || '';
        if (!b64) { sx.liveBusy = false; return; }
        var tok = ''; try { tok = localStorage.getItem(TOKEN_KEY) || ''; } catch (e) {}
        fetch('/api/v1/ai/transcribe-chunk', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + tok },
          body: JSON.stringify({ audio: b64, mime: st.mime || 'audio/webm' })
        }).then(function (res) { return res.json().catch(function () { return {}; }); })
          .then(function (data) {
            var t = (data && data.text) || '';
            if (t) { sx.finalText = t; sx.delta = ''; try { renderLive(); } catch (e) {} try { scheduleQuickMatch(); } catch (e) {} }
            sx.liveBusy = false;
          }).catch(function () { sx.liveBusy = false; });
      };
      r.onerror = function () { sx.liveBusy = false; };
      r.readAsDataURL(blob);
    }, 5000);
  }

  function renderLive() {
    var ta = $('vi-live');
    if (ta) { ta.value = (sx.finalText + (sx.delta ? ' ' + sx.delta : '')).trim(); ta.scrollTop = ta.scrollHeight; }
    updateChipsFromText((sx.finalText + ' ' + sx.delta).toLowerCase());
  }

  function stopStream() {
    sx.on = false;
    try { if (sx.ws && sx.ws.readyState <= 1) sx.ws.close(); } catch (e) {}
    sx.ws = null;
    try { if (sx.proc) sx.proc.disconnect(); } catch (e) {}
    try { if (sx.src) sx.src.disconnect(); } catch (e) {}
    try { if (sx.ctx) sx.ctx.close(); } catch (e) {}
    sx.proc = null; sx.src = null; sx.ctx = null;
  }

  /* Float32 -> Int16 PCM mit Resampling auf 24 kHz */
  function downsamplePcm16(buf, fromRate, toRate) {
    if (fromRate === toRate) { var o = new Int16Array(buf.length); for (var i=0;i<buf.length;i++){var s2=Math.max(-1,Math.min(1,buf[i]));o[i]=s2<0?s2*0x8000:s2*0x7FFF;} return o; }
    var ratio = fromRate / toRate, n = Math.floor(buf.length / ratio), out = new Int16Array(n), pos = 0;
    for (var k=0;k<n;k++){ var nx=Math.round((k+1)*ratio), sum=0, c=0; for(var j=pos;j<nx&&j<buf.length;j++){sum+=buf[j];c++;} var v=c?sum/c:0; v=Math.max(-1,Math.min(1,v)); out[k]=v<0?v*0x8000:v*0x7FFF; pos=nx; }
    return out;
  }

  /* ── Chip-Wolke: "beantwortet?" -> gruen ───────────────────────── */
  /* v510: Kuratierte Whitelist der EINSPRECHBAREN Felder mit Klartext-Labels +
     Gruppen. Interne/kryptische Felder (_*, ai_*, kp1..kp4l, d2_az, bspar_*,
     me_*, rate_*, ji_p, kuerzel, thesis, exitstr, bankval ...) sind bewusst NICHT
     dabei. Reihenfolge = Anzeigereihenfolge; DS2/Markt kommt ans Ende. */
  /* v979-voice-merge: 5 -> 3 Kategorien; Kauf(1)+Finanzierung(3)+Lage(4) zusammengelegt */
  /* v1259 · Zwei Gruppen dazu. Gemessen am 08.09.2026: die Liste hatte fuenf
     Eintraege, aber WL kannte laengst ein `g:5` (Nachfrage, Bevoelkerung,
     Marktmiete, Miet-/Wertsteigerung, Mietausfallwagnis). Beide Schleifen
     laufen `gi < WL_GROUPS.length` — Gruppe 5 wurde also NIE gerendert. Das
     fiel nie auf, weil alle sechs `noc:1` tragen und ohnehin nicht als Chip
     erscheinen. Meine drei neuen Frage-Pillen hatten dasselbe g:5 und waren
     damit unsichtbar: 28 Chips statt 31, im Browser gezaehlt.
     Jetzt heisst 5 'Markt' (was es immer war) und die Einschaetzung bekommt
     eine eigene Gruppe 6. */
  var WL_GROUPS = ['Stammdaten', 'Kauf & Nebenkosten', 'Miete', 'Finanzierung',
                   'Lage & Bewertung', 'Markt', 'Einschätzung'];
  var WL = [
    /* v977-voice-layout: Reihenfolge Objektart->Adresse->Flaechen; Aussenstellpl./Etage/Garagen ohne Chip; Kaufdatum/Uebergang -> Kauf */
    { id:'objart',     g:0, label:'Objektart',           kw:['eigentumswohnung','mehrfamilien','einfamilien','wohnung','haus','etw','mfh','efh','reihenhaus'] },
    { id:'str',        g:0, label:'Straße',             kw:['strasse','str'] },
    { id:'hnr',        g:0, label:'Hausnummer',          kw:['hausnummer','nummer'] },
    { id:'plz',        g:0, label:'PLZ',                 kw:['postleitzahl','plz'] },
    { id:'ort',        g:0, label:'Ort',                 kw:['ort','stadt','gemeinde'] },
    { id:'wfl',        g:0, label:'Wohnfläche',         kw:['wohnflaeche','quadratmeter','qm','quadrat'] },
    { id:'zimmer',     g:0, label:'Zimmer',              kw:['zimmer'] },
    { id:'baujahr',    g:0, label:'Baujahr',             kw:['baujahr','gebaut','errichtet'] },
    { id:'etage',      g:0, noc:1, label:'Etage',               kw:['etage','stock','geschoss','obergeschoss'] },
    { id:'stellpl_aussen', g:0, noc:1, label:'Außenstellplätze', kw:['stellplatz','aussenstellplatz','parkplatz'] },
    { id:'garagen',    g:0, noc:1, label:'Garagen',             kw:['garage','tiefgarage'] },
    { id:'kaufdat',    g:1, label:'Kaufdatum',           kw:['kaufdatum','gekauft','erworben'] },
    { id:'wirtschaftlicher_uebergang', g:1, label:'Wirtsch. Übergang', kw:['wirtschaftlicher uebergang','nutzen lasten','nutzen und lasten','lastenwechsel','besitzuebergang','uebergang'] },

    { id:'kp',         g:1, label:'Kaufpreis',           kw:['kaufpreis','kostet','preis','kaufsumme'] },
    { id:'makler_p',   g:1, noc:1, label:'Maklerprovision %',   kw:['makler','maklerprovision','courtage'] },
    { id:'notar_p',    g:1, noc:1, label:'Notarkosten %',       kw:['notar','notarkosten'] },
    { id:'gba_p',      g:1, noc:1, label:'Grundbuch %',         kw:['grundbuch'] },
    { id:'gest_p',     g:1, noc:1, label:'Grunderwerbsteuer %', kw:['grunderwerbsteuer','grunderwerb'] },
    { id:'san',        g:1, label:'Sanierungskosten',    kw:['sanierung','sanierungskosten','renovierung'] },
    { id:'moebl',      g:1, frage:'Was wird mitverkauft?', label:'Möblierung', kw:['moeblierung','inventar','einrichtung'] },

    { id:'nkm',        g:2, label:'Kaltmiete',           kw:['kaltmiete','miete','nettokaltmiete','grundmiete'] },
    { id:'ze',         g:2, label:'Zusatzeinnahmen',     kw:['zusatzeinnahmen','zusatz'] },
    /* v1617 · "Hausgeld" und "davon nicht umlagef." lasen sich wie
       eine Summe und ihr Teil. Es sind aber ZWEI Teile derselben
       Summe - Marcel hat sie deshalb zu Recht fuer doppelt gehalten. */
    { id:'hg_ul',      g:2, label:'Hausgeld umlagefähig', kw:['hausgeld','umlagefaehig'] },
    { id:'hg_nul',     g:2, label:'Hausgeld nicht umlagefähig', kw:['nicht umlagefaehig','nicht umlagefahig'] },
    { id:'grundsteuer',g:2, noc:1, label:'Grundsteuer',         kw:['grundsteuer'] },

    { id:'ek',         g:3, label:'Eigenkapital',        kw:['eigenkapital','eigenmittel'] },
    { id:'d1z',        g:3, label:'Zinssatz',            kw:['zins','zinssatz','sollzins'] },
    { id:'d1t',        g:3, label:'Tilgung',             kw:['tilgung','anfangstilgung'] },
    { id:'d1_bindj',   g:3, label:'Zinsbindung (J.)',    kw:['zinsbindung','bindung','sollzinsbindung'] },

    { id:'brw',        g:4, label:'Bodenrichtwert',      kw:['bodenrichtwert'] },
    { id:'mea',        g:4, label:'Miteigentumsanteil',  kw:['miteigentumsanteil','mea'] },
    { id:'gsfl',       g:4, label:'Grundstücksfläche', kw:['grundstueck','grundstuecksflaeche'] },
    /* v1313 · Erbbaurecht. Die Checkbox selbst laeuft ueber den bool-Zweig
       weiter unten (Chips koennen keine Haekchen), diese beiden Zahlen sind
       gewoehnliche Felder und gehoeren in die Wolke - ohne sie kann man den
       Abschlag nicht rechnen. */
    { id:'erbbauzins',  g:4, label:'Erbbauzins (€/Jahr)',  kw:['erbbauzins','erbpachtzins','pachtzins'] },
    { id:'erb_restlz',  g:4, label:'Restlaufzeit Erbbaurecht', kw:['restlaufzeit','laeuft noch','vertrag laeuft'] },
    { id:'makrolage',  g:4, frage:'Wie ist die Region?',  label:'Makrolage', kw:['makrolage','makro','region'] },
    { id:'mikrolage',  g:4, frage:'Wie ist die Straße?', label:'Mikrolage', kw:['mikrolage','mikro','viertel','umfeld'] },
    { id:'ds2_zustand',g:4, frage:'In welchem Zustand?',  label:'Zustand',   kw:['zustand'] },
    { id:'ds2_energie',g:4, label:'Energieklasse',       kw:['energie','energieklasse','effizienz'] },
    { id:'lageklasse', g:4, label:'Lageklasse',          kw:['lageklasse','a-lage','b-lage','c-lage','toplage'] },  /* v2159 */

    { id:'ds2_nachfrage',    g:5, noc:1, label:'Nachfrage',           kw:['nachfrage'] },
    { id:'ds2_bevoelkerung', g:5, noc:1, label:'Bevölkerung',        kw:['bevoelkerung','einwohner'] },
    { id:'ds2_marktmiete',   g:5, noc:1, label:'Marktmiete',          kw:['marktmiete'] },
    { id:'mietstg',          g:5, noc:1, label:'Mietsteigerung %',    kw:['mietsteigerung'] },
    { id:'wertstg',          g:5, noc:1, label:'Wertsteigerung %',    kw:['wertsteigerung'] },
    { id:'ds2_mietausfall',  g:5, noc:1, label:'Mietausfallwagnis',   kw:['mietausfall','mietausfallwagnis'] },

    /* ── v1259 · Die drei Freitextfelder, gefragt statt beschriftet ────────
       Marcels Auftrag vom 08.09.2026: „Felder wie bekannte Risiken,
       Investitionsthese — das sind ja keine Schlagwoerter, sondern
       vielleicht Fragen: Gibt es Risiken? Welche Moeblierung wird
       mitverkauft?"

       Der Unterschied ist nicht kosmetisch. „Risiken" als Pille sagt einem
       Sprechenden nicht, was er tun soll — „Gibt es Risiken?" schon. Bei
       Zahlenfeldern bleibt es beim Schlagwort: „Kaufpreis" ist als Pille
       kuerzer und genauso klar wie „Was kostet es?".

       Diese drei standen bisher in KEINEM Chip. Ausgewertet wurden sie
       schon (der volle Katalog aus v519 kennt sie), aber niemand wurde
       aufgefordert, sie zu sagen — deshalb blieben sie fast immer leer. */
    { id:'thesis',  g:6, frage:'Warum dieses Objekt?', label:'Investment-These',
      kw:['these','investmentthese','strategie','warum'] },
    { id:'risiken', g:6, frage:'Gibt es Risiken?',     label:'Risiken',
      kw:['risiko','risiken','gefahr','problem','schwachstelle'] },
    { id:'notizen', g:6, frage:'Sonst noch etwas?',    label:'Notizen',
      kw:['notiz','anmerkung','bemerkung','uebrigens'] }
  ];
  var WL_MAP = {}; WL.forEach(function (w) { WL_MAP[w.id] = w; });
  /* v517: Quick-Check-Felder (= Keys aus object-actions OBJ2QC + ze_*). Im QC
     zeigt die Chip-Wolke NUR diese; Objekt-Modus = volle WL (zwei Sessions). */
  var QC_IDS = ['str','hnr','plz','ort','wfl','baujahr','zimmer','objart','kp','nkm',
    'hg_ul','ek','ds2_energie','stellpl_aussen','d1z','d1t','ze_stp','ze_kueche','ze_sonst',
    'lageklasse'];  /* v2159 · N62.11: diktierte Lage ueberschreibt die Vorgabe im Quick-Check */

  /* v521: Kurz-Erklaerungen fuer Tooltips (Maus ueber Chip). Fallback = Label. */
  var EXPLAIN = {
    plz:'Postleitzahl des Objekts', ort:'Stadt / Gemeinde', str:'Strassenname',
    hnr:'Hausnummer', objart:'Art des Objekts (z.B. Eigentumswohnung, Mehrfamilienhaus)',
    wfl:'Wohnfläche in m\u00b2', baujahr:'Baujahr des Gebäudes',
    kaufdat:'Datum des Kaufvertrags (Beurkundung)',
    wirtschaftlicher_uebergang:'Nutzen-/Lastenwechsel: ab wann Mieten & Kosten dir zufliessen \u2014 oft nach dem Kaufdatum',
    zimmer:'Anzahl Zimmer', etage:'Etage / Geschoss',
    stellpl_aussen:'Anzahl Aussenstellplaetze', garagen:'Anzahl Garagen / Tiefgaragen',
    kp:'Kaufpreis in Euro', san:'Geplante Sanierungs-/Renovierungskosten in Euro',
    moebl:'Was wird mitverkauft? Küche, Möbel, Geräte — Wert in Euro',
    nkm:'Netto-Kaltmiete (ohne Nebenkosten)', ze:'Zusatzeinnahmen pro Monat (Stellplatz, Küche \u2026) \u2014 Summe',
    hg_ul:'Hausgeld-Anteil, der auf den Mieter UMLEGBAR ist',
    hg_nul:'Hausgeld-Anteil, der NICHT umlegbar ist (trägt der Eigentümer)',
    grundsteuer:'Grundsteuer pro Jahr',
    ek:'Eingesetztes Eigenkapital in Euro', d1z:'Sollzinssatz des Darlehens in %',
    d1t:'Anfängliche Tilgung in %', d1_bindj:'Zinsbindung in Jahren',
    brw:'Bodenrichtwert pro m\u00b2', mea:'Miteigentumsanteil in %',
    gsfl:'Grundstücksfläche in m\u00b2',
    makrolage:'Lage im Grossen (Stadt / Region / Wirtschaft)',
    mikrolage:'Lage im Kleinen (Viertel / Strasse / Umfeld)',
    ds2_zustand:'Zustand der Wohnung', ds2_energie:'Energieeffizienzklasse',
    ze_stp:'Stellplatzmiete pro Monat', ze_kueche:'Kuechen-/Inventarmiete pro Monat',
    ze_sonst:'Sonstige Zusatzeinnahmen pro Monat',
    /* v1259 — bei den Frage-Pillen erklaert der Tooltip, WAS gemeint ist */
    thesis:'Warum lohnt sich dieses Objekt? Deine Investment-These in einem Satz',
    risiken:'Was könnte schiefgehen? Sanierungsstau, Mieter, Lage, Recht …',
    notizen:'Alles, was sonst noch wichtig ist und kein eigenes Feld hat'
  };
  /* QC-Einzelposten (virtuell) — Gruppe Miete */
  var WL_VIRT = [
    { id:'ze_stp',    g:2, label:'Stellplatzmiete', kw:['stellplatz','garage','parkplatz','tiefgarage'] },
    { id:'ze_kueche', g:2, label:'Küchenmiete',    kw:['kueche','kuche'] },
    { id:'ze_sonst',  g:2, label:'Sonstige Einnahmen', kw:['sonstige einnahmen','sonstiges'] }
  ];

  /* Pflichtfelder fuer die Tacho-Anzeige (je Kontext). Sub-Array = EINE
     Anforderung, erfuellt wenn IRGENDEINE der ids markiert ist. */
  var REQ_QC  = [['kp'], ['wfl'], ['nkm'], ['plz', 'ort']];
  var REQ_OBJ = [['kp'], ['wfl'], ['nkm'], ['baujahr'], ['plz', 'ort']];

  function _de(x){ return String(x||'').toLowerCase().replace(/\u00e4/g,'ae').replace(/\u00f6/g,'oe').replace(/\u00fc/g,'ue').replace(/\u00df/g,'ss'); }
  function chipMeta(id){ return WL_MAP[id] || null; }
  function chipKeywords(entry) {
    var meta = WL_MAP[entry.id];
    var kw = (meta && meta.kw) ? meta.kw.slice() : [];
    var lbl = (meta && meta.label) || entry.label || '';
    _de(lbl).split(/[^a-z0-9]+/).forEach(function (w) { if (w.length >= 4) kw.push(w); });
    return kw;
  }
  function fieldHasValue(id) {
    try { var el = document.getElementById(id); if (el && String(el.value || '').trim() !== '') return true; } catch (e) {}
    return false;
  }
  function buildChips() {
    var host = $('vi-chips'); if (!host) return;
    /* v975-voice-nachzug: echte Body-Helligkeit messen (nicht Skin raten) */
    setTimeout(function(){ try{ var ov=document.querySelector('.oabi-ov.vi-mode'); if(!ov) return;
      var m=ov.querySelector('.oabi-modal')||ov; var bg=getComputedStyle(m).backgroundColor;
      var c=/(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(bg||'');
      if(c){ var lum=0.299*+c[1]+0.587*+c[2]+0.114*+c[3]; ov.classList.toggle('vi-darkbg', lum<128); } }catch(e){} }, 60);
    _slots = [];  /* v1259: Plaetze fuer den neuen Aufbau leeren */
    /* v1272: Standzeiten und Endauswertungs-Merker gehoeren dazu - sonst
       traegt der zweite Sprechlauf die Uhren des ersten. */
    _bis = []; _final = 0;
    if (_tick) { clearTimeout(_tick); _tick = null; }
    var byGroup = {};
    _catalog.forEach(function (e) {
      if (e.noc) return;  /* NK-Einzelfelder/Markt nicht als Chip */
      var g0 = (typeof e.g === 'number') ? e.g : 0;
      var g = g0;  /* v998-groups: Original-Zuordnung (v979-Remap zurueckgebaut) */
      (byGroup[g] = byGroup[g] || []).push(e);
    });
    var html = '';
    for (var gi = 0; gi < WL_GROUPS.length; gi++) {
      var items = byGroup[gi]; if (!items || !items.length) continue;
      html += items.map(function (e) {
        /* v1259: Fragen gewinnen. `split('(')` darf hier nicht laufen \u2014 eine
           Frage traegt keine Klammer, ein Label wie \u201eZinsbindung (J.)" schon.
           Und Fragen duerfen ein paar Zeichen laenger sein: "Was wird
           mitverkauft?" hat 21, die alte Grenze haette es angeschnitten. */
        var short = e.frage ? e.frage.trim() : (e.label || e.id).split('(')[0].trim();
        var grenze = e.frage ? 26 : 22;
        if (short.length > grenze) short = short.slice(0, grenze - 1) + '\u2026';
        return '<span class="vi-chip" data-cid="' + escH(e.id) + '" data-g="' + gi + '" title="' + escH(EXPLAIN[e.id] || e.label || e.id) + '"><span class="vi-ck">\u2713</span>' + escH(short) + '</span>';
      }).join('');
    }
    host.innerHTML = html;
    var nk = $('vi-nkhint');
    if (nk) nk.textContent = _qcTarget ? '' : 'Kaufnebenkosten (Makler/Notar/Grundbuch/Grunderwerbsteuer) werden automatisch gef\u00fcllt, wenn du sie nennst.';
    updateChipsCount();
    chipOrbit();   /* v1259 */
  }
  /* ═══ v1169-VFENSTER · Immer nur ein Fenster von Stichwoertern ══════════
     Bisher standen ALLE Chips gleichzeitig da (je nach Modus 30+). Wer
     spricht, sucht darin sein naechstes Stichwort — die Wolke wurde mit
     jedem erkannten Feld nur bunter, nicht kuerzer.

     Jetzt: hoechstens FENSTER Stichwoerter sichtbar. Ein erkanntes bleibt
     noch kurz gruen stehen (damit man die Bestaetigung SIEHT), verschwindet
     dann, und von hinten rueckt eins nach.

     Bewusst nur die SICHTBARKEIT: alle Chips bleiben im DOM. updateChipsFromText,
     markChipsFinal und die Gruppen-Navigation suchen per Selektor
     `.vi-chip[data-cid=...]` — wer hier Elemente entfernt, bricht drei
     Stellen still. Und der Fortschrittszaehler zaehlt weiter ALLE, nicht die
     sichtbaren; sonst staende dort dauernd „9". */
  /* v1274 · Marcels Vorgabe vom 09.09.2026: „die sachen die gesagt wurden
     sollen gruen werden und nach 2 sekunden dann verschwinden."
     Vorher 900 ms. Das war die Zeit einer Bestaetigung, die man sieht, wenn
     man hinsieht - nicht die Zeit einer Bestaetigung, die man BEMERKT,
     waehrend man spricht und woandershin schaut. */
  var CHIP_NACHLEUCHTEN = 2000;   /* ms, in denen das erkannte Wort gruen stehen bleibt */

  /* ═══ v1259 · EIN Orbit, keine Etappen ═════════════════════════════════
     Marcels Auftrag vom 08.09.2026: „Toll waere, wenn wir einfach die
     Sprachaufzeichnung haben und um dem Sprechsymbol erscheinen einfach
     Punkte, die wir noch nicht gesagt haben, und die, die gruen sind, die
     verschwinden dann einfach automatisch."

     WAS WEG IST: die fuenf Kategorien. Bis v1258 zeigte der Orbit immer nur
     EINE Gruppe (refreshGroupProgress blendete alle anderen per
     style.display aus) und sprang weiter, sobald sie voll war. Wer beim
     Sprechen den Kaufpreis nachschob, waehrend der Orbit schon bei
     „Finanzierung" stand, sah seine Bestaetigung nicht — sie lag in einer
     ausgeblendeten Gruppe.

     WAS BLEIBT: das Fenster. Nicht 35 Pillen gleichzeitig, sondern SLOT_N
     Plaetze. Neu daran ist, dass es PLAETZE sind und keine Positionen:
     jeder Platz hat eine feste Koordinate, ein Chip belegt ihn, und erst
     wenn es gruen war und verschwindet, rueckt das naechste GENAU DORT
     nach. Wuerde ich stattdessen bei jedem Nachruecken neu im Kreis
     verteilen, huepfte bei jedem erkannten Wort die ganze Wolke.

     Reihenfolge = DOM-Reihenfolge = die WL-Liste, also weiterhin
     Stammdaten zuerst. Die Gruppen leben in WL weiter (die Auswertungs-
     Karten am Ende nutzen sie), sie steuern nur die Anzeige nicht mehr.

     Alle Chips bleiben im DOM — updateChipsFromText, markChipsFinal und
     markChipsByIds suchen per `.vi-chip[data-cid=...]`. Wer hier Elemente
     entfernt, bricht drei Stellen still. */
  var SLOT_N = 8;
  var _slots = [];   /* Platz-Index -> Chip-id ('' = frei) */

  /* ═══ v1272 · Der Orbit wartet nicht mehr auf eine Antwort ══════════════
     Marcels Punkt 3: "Pillen unterschiedlich lang einblenden - nicht jeder
     Punkt wird gesagt, der Orbit darf nicht auf eine Antwort warten."

     Bis v1271 wurde ein Platz NUR frei, wenn sein Stichwort erkannt wurde.
     Wer ueber Denkmalschutz nichts sagt, bekam die Pille bis zum Ende der
     Aufnahme angezeigt - und die restlichen rund 27 Stichwoerter dahinter
     nie zu sehen. Der Kranz stand still und wartete auf etwas, das nie kam.

     Jetzt hat jeder Platz eine STANDZEIT. Laeuft sie ab und wartet noch
     etwas, rueckt das naechste nach; das Verdraengte geht ans Ende der
     Schlange und kommt spaeter wieder. So dreht der Kranz einmal durch
     alles, was noch offen ist.

     Die Standzeiten sind BEWUSST verschieden (6,5 s + 0,8 s je Platz + bis
     1,5 s Streuung, also rund 6,5 bis 15 s): waeren sie gleich, wechselte
     der ganze Kranz im Gleichtakt und das Auge haette nichts mehr, woran es
     sich festhaelt. Genau das meint "unterschiedlich lang".

     Drei Dinge bleiben, wie sie waren:
     - Gedreht wird NUR waehrend der Aufnahme (nicht pausiert, nicht
       gestoppt) und nur, wenn ueberhaupt jemand wartet. Ein Kranz, in dem
       alles Platz hat, steht still.
     - Erkanntes leuchtet gruen nach und verschwindet dann (v1259).
     - Alle Chips bleiben im DOM; nur die Sichtbarkeit wandert. */
  var STAND_MIN = 6500, STAND_STUFE = 800, STAND_STREU = 1500, ROT_ABGANG = 280;
  var _bis = [];      /* Platz-Index -> Zeitpunkt, ab dem der Platz raeumen darf */
  var _tick = null;   /* Uhr, die den Ablauf prueft */
  var _final = 0;     /* 1 ab der Endauswertung: dann nicht mehr drehen */

  function _standzeit(i) {
    return STAND_MIN + i * STAND_STUFE + Math.round(Math.random() * STAND_STREU);
  }

  function _laeuft() { return !!(st.running && !st.paused && !st.stopped); }

  function _tickPlan(wartende) {
    if (_tick) { clearTimeout(_tick); _tick = null; }
    if (_final || !wartende || !_laeuft() || !$('vi-chips')) return;
    _tick = setTimeout(chipOrbit, 600);
  }

  function _slotPos(i, n) {
    var R = 168, ang = (-90 + i * 360 / n) * Math.PI / 180;
    return { l: 'calc(50% + ' + Math.round(R * Math.cos(ang)) + 'px)',
             t: 'calc(50% + ' + Math.round(R * Math.sin(ang)) + 'px)' };
  }

  function chipOrbit() {
    if (_tick) { clearTimeout(_tick); _tick = null; }
    var host = $('vi-chips'); if (!host) return;
    var chips = Array.prototype.slice.call(host.querySelectorAll('.vi-chip'));
    if (!chips.length) return;
    var jetzt = Date.now();
    var byId = {};
    chips.forEach(function (c) { byId[c.getAttribute('data-cid')] = c; });

    /* 1) Erkannt: kurz gruen stehen lassen, dann raeumen. _weg verhindert,
          dass bei jedem Neuaufruf ein zweiter Timer auf dasselbe Chip laeuft. */
    chips.forEach(function (c) {
      if (!c.classList.contains('on') || c._weg) return;
      c._weg = 1;
      setTimeout(function () { c.classList.add('vi-weg'); chipOrbit(); }, CHIP_NACHLEUCHTEN);
    });

    var platz = {};
    _slots.forEach(function (id, i) { if (id) platz[id] = i; });

    /* 1b) v1272: erkannt, aber gerade nicht im Kranz -> Platz verschaffen.
           Sonst bliebe die Bestaetigung unsichtbar, und genau die ist der
           Sinn der Sache. In der Endauswertung nicht: dort kommen 17 auf
           einmal, das waere ein Flackern statt einer Rueckmeldung. */
    if (!_final) {
      chips.forEach(function (c) {
        var id = c.getAttribute('data-cid');
        if (!c.classList.contains('on') || c.classList.contains('vi-weg') || platz[id] !== undefined) return;
        var j = -1, aelt = Infinity;
        for (var q = 0; q < SLOT_N; q++) {
          if (!_slots[q]) { j = q; break; }
          var cq = byId[_slots[q]];
          if (cq && cq.classList.contains('on')) continue;   /* andere Bestaetigung nicht verdraengen */
          if ((_bis[q] || 0) < aelt) { aelt = _bis[q] || 0; j = q; }
        }
        if (j < 0) return;
        if (_slots[j]) {
          var alt = byId[_slots[j]];
          if (alt) { alt.classList.add('vi-aus'); alt.classList.remove('vi-ein'); alt._zuletzt = jetzt; }
          delete platz[_slots[j]];
        }
        _slots[j] = id; _bis[j] = jetzt + CHIP_NACHLEUCHTEN + 400; platz[id] = j;
      });
    }

    /* 2) Plaetze freigeben, deren Chip abgeraeumt ist */
    for (var i = 0; i < SLOT_N; i++) {
      var c0 = _slots[i] ? byId[_slots[i]] : null;
      if (!c0 || c0.classList.contains('vi-weg')) {
        if (_slots[i]) delete platz[_slots[i]];
        _slots[i] = ''; _bis[i] = 0;
      }
    }

    /* 3) Wer wartet? Alles, was offen ist und gerade keinen Platz hat. */
    var wartend = chips.filter(function (c) {
      return platz[c.getAttribute('data-cid')] === undefined &&
             !c.classList.contains('vi-weg') && !c.classList.contains('on') && !c._fort;
    });

    /* 3b) v1272: abgelaufene Plaetze weiterdrehen - aber nur, wenn jemand
           wartet. Ohne Wartende waere das Ausblenden ein reiner Verlust. */
    if (!_final && _laeuft() && wartend.length) {
      for (var r = 0; r < SLOT_N; r++) {
        if (!_slots[r] || !_bis[r] || _bis[r] > jetzt) continue;
        var cr = byId[_slots[r]];
        if (!cr || cr.classList.contains('on') || cr._fort) continue;
        _bis[r] = jetzt + 60000;   /* nicht ein zweites Mal ausloesen */
        (function (chip, idx) {
          chip._fort = 1;
          chip.classList.add('vi-fort');
          setTimeout(function () {
            chip._fort = 0;
            chip.classList.remove('vi-fort');
            chip.classList.remove('vi-ein');
            chip.classList.add('vi-aus');
            chip._zuletzt = Date.now();
            if (_slots[idx] === chip.getAttribute('data-cid')) { _slots[idx] = ''; _bis[idx] = 0; }
            chipOrbit();
          }, ROT_ABGANG);
        })(cr, r);
      }
    }

    /* 4) Freie Plaetze nachbesetzen. Wer schon steht, BLEIBT stehen.
          Reihenfolge: wer noch nie dran war zuerst, dann der am laengsten
          Verdraengte - so dreht der Kranz durch ALLE offenen Angaben, statt
          zwischen denselben zwei zu pendeln. */
    wartend.sort(function (a, b) { return (a._zuletzt || 0) - (b._zuletzt || 0); });
    var neu = 0;
    for (var k = 0; k < SLOT_N && wartend.length; k++) {
      if (_slots[k]) continue;
      var c1 = wartend.shift();
      var id1 = c1.getAttribute('data-cid');
      _slots[k] = id1; _bis[k] = jetzt + _standzeit(k); platz[id1] = k;
      var p1 = _slotPos(k, SLOT_N);
      c1.style.left = p1.l; c1.style.top = p1.t;
      c1.classList.remove('vi-aus'); c1.classList.remove('vi-fort');
      /* Auftritt neu anstossen: Klasse weg, Reflow, Klasse hin. */
      c1.classList.remove('vi-ein');
      void c1.offsetWidth;
      c1.style.animationDelay = (neu * 70) + 'ms';
      c1.classList.add('vi-ein');
      neu++;
    }

    /* 5) Anzeigen - nur wer einen Platz hat, und zwar auf seinem Platz.
          Sichtbarkeit ueber die Klasse, nicht ueber style.display: bis v1258
          setzte refreshGroupProgress hier inline, und ein inline 'none'
          schlaegt jede spaetere CSS-Regel. */
    chips.forEach(function (c) {
      var idx = platz[c.getAttribute('data-cid')];
      if (idx === undefined) { c.classList.add('vi-aus'); return; }
      c.classList.remove('vi-aus');
      var p = _slotPos(idx, SLOT_N);
      c.style.left = p.l; c.style.top = p.t;
    });

    /* 6) v1274b: beide Zähler aus EINER Funktion — siehe _zaehlerZeichnen. */
    _zaehlerZeichnen();

    /* 7) v1272: Uhr weiterstellen, solange gesprochen wird und jemand wartet. */
    _tickPlan(wartend.length > 0);
  }

  function updateChipsFromText(txt) {
    if (!txt) return;
    var t = _de(txt);
    var host = $('vi-chips'); if (!host) return;
    /* v510: ein paar kontextuelle Muster (Live = grobe Vorschau; exakt beim Auswerten) */
    var hasPlz = /(^|\D)\d{5}(\D|$)/.test(txt);
    /* v512: Hausnummer = 'strasse <zahl>'; Ort = Wort direkt nach 5-stelliger PLZ */
    var hasHnr = /stra(ss|\u00df)e?\.?\s+\d{1,4}/i.test(txt) || /\bnummer\s+\d{1,4}/i.test(txt) || /\bhausnummer\b/i.test(txt);
    var mOrt = txt.match(/\b\d{5}\s+([A-Z\u00c4\u00d6\u00dc][a-z\u00e4\u00f6\u00fc\u00df-]{2,})/);
    var hasOrt = !!mOrt;
    _catalog.forEach(function (e) {
      var chip = host.querySelector('.vi-chip[data-cid="' + e.id + '"]');
      if (!chip || chip.classList.contains('on')) return;
      if (e.id === 'plz' && hasPlz) { chip.classList.add('on'); return; }
      if (e.id === 'hnr' && hasHnr) { chip.classList.add('on'); return; }
      if (e.id === 'ort' && hasOrt) { chip.classList.add('on'); return; }
      var kws = chipKeywords(e);
      for (var i = 0; i < kws.length; i++) { if (kws[i] && t.indexOf(_de(kws[i])) >= 0) { chip.classList.add('on'); break; } }
    });
    updateChipsCount();
    chipOrbit();   /* v1259 */
  }
  function markChipsFinal(fields) {
    /* v1272: ab hier nicht mehr drehen - die Auswertung markiert alle Felder
       auf einmal, ein rotierender Kranz waere dabei nur Unruhe. */
    _final = 1;
    if (_tick) { clearTimeout(_tick); _tick = null; }
    var host = $('vi-chips'); if (!host) return;
    /* v1300b: dieselben Werte füllen die Spalte „Was schon steht". Sie
       lebt neben dem Orbit und beantwortet, was die Chips nicht können:
       nicht „was wurde gerade erkannt", sondern „was steht insgesamt und
       was fehlt noch". */
    if (!_viFrei) _viFrei = {};
    Object.keys(fields || {}).forEach(function (id) {
      if (fields[id] != null && String(fields[id]).trim() !== '') _viFrei[id] = fields[id];
      var chip = host.querySelector('.vi-chip[data-cid="' + id + '"]');
      if (chip) chip.classList.add('on');
    });
    try { _freiStandZeichnen(); } catch (e) {}
    updateChipsCount();
    chipOrbit();   /* v1259 */
  }
  /* ═══ v1274b · EINE Zahl, eine Quelle ═══════════════════════════════
     Im Fenster standen zwei Zaehler mit zwei Rechenwegen: die Kopfzeile
     ueber dem Orbit (aus chipOrbit) und die Leiste darunter (aus
     updateChipsCount). Gemessen am 09.09.2026 zeigten sie gleichzeitig
     „10 VON 31" und „5 / 31 Felder" - dieselbe Sache, zwei Zahlen.

     Zwei Zaehler koennen nur so lange stimmen, wie beide bei jeder
     Aenderung laufen. Einer davon lief nicht. Jetzt zaehlt eine Funktion,
     und beide Anzeigen lesen von ihr. */
  function _zaehlerZeichnen() {
    var host = $('vi-chips'); if (!host) return;
    var tot = host.querySelectorAll('.vi-chip').length;
    var on  = host.querySelectorAll('.vi-chip.on,.vi-chip.pre').length;
    var offen = tot - on;

    /* Kopfzeile ueber dem Orbit - der Blick WAEHREND des Sprechens.
       Marcels Vorgabe: „ein Zaehler mit maximal anzahl und wieviel wir
       schon haben". Bis v1273 stand hier die Gegenrichtung („NOCH OFFEN"),
       die sagt nicht, wie weit man ist, sondern wie weit man noch nicht
       ist. Wer spricht, will das Wachsen sehen. */
    var cl = $('vi-catline');
    if (cl) {
      cl.innerHTML = (tot > 0 && on >= tot)
        ? '<b>ALLES ERKANNT</b><span class="vi-catsub">' + tot + ' von ' + tot + '</span>'
        : '<b>' + on + ' VON ' + tot + '</b><span class="vi-catsub">Angaben erkannt · noch ' +
          offen + ' offen</span>';
    }

    /* Leiste darunter - der Blick DANACH. */
    var c = $('vi-chips-count'); if (c) c.innerHTML = '<b>' + on + '</b> / ' + tot + ' Felder';
    var pct = tot ? Math.round(on / tot * 100) : 0;
    var fill = $('vi-fill'); if (fill) fill.style.width = pct + '%';
    var pc = $('vi-prog-pct'); if (pc) pc.textContent = pct + ' %';
    var lt = $('vi-listen-txt'); if (lt) lt.textContent = (tot && on >= tot) ? 'Alle Felder erkannt' : 'Hört zu';
  }

    function updateChipsCount() {
    _zaehlerZeichnen();   /* v1274b */
    chipOrbit();   /* v1259 */
  }
    function _chipMarked(id) {
    var host = $('vi-chips'); if (!host) return false;
    var chip = host.querySelector('.vi-chip[data-cid="' + id + '"]');
    return !!(chip && (chip.classList.contains('on') || chip.classList.contains('pre')));
  }
  /* v510: Tacho — Pflichtfelder erfuellt? (je Kontext) */
  /* ── v514: Glow-Instrument-Gauges (DealPilot-Aviation-Stil) ───────── */
  var _UID = 0;
  function _arcPts(cx, cy, r, t0, t1, n) {
    var p = [];
    for (var i = 0; i <= n; i++) { var t = t0 + (t1 - t0) * i / n, w = Math.PI * (1 - t); p.push((cx + r * Math.cos(w)).toFixed(1) + ',' + (cy - r * Math.sin(w)).toFixed(1)); }
    return p.join(' ');
  }
  /* v1428: zur Renderzeit, damit ein spaeter gesetztes Whitelabel greift */
  function _zd() { return [['#B86250', '#FF8E72', 0, 0.5], [_wlc('#C9A84C'), '#FFE49A', 0.5, 0.7], ['#3FA56C', '#74FFB8', 0.7, 1]]; }
  function _glow(p) { return p >= 70 ? '#56E89A' : p >= 50 ? '#F2CF6C' : '#FF6E54'; }
  function _gaugeMain(score) {
    var id = ++_UID, cx = 110, cy = 104, r = 84, sw = 12, t = Math.max(0, Math.min(1, score / 100)), g = _glow(score);
    var grads = _zd().map(function (z, i) { return '<linearGradient id="zg' + id + '_' + i + '" x1="0" x2="1"><stop offset="0" stop-color="' + z[0] + '"/><stop offset="1" stop-color="' + z[1] + '"/></linearGradient>'; }).join('');
    var arcs = _zd().map(function (z, i) { return '<polyline points="' + _arcPts(cx, cy, r, z[2], z[3], 18) + '" fill="none" stroke="url(#zg' + id + '_' + i + ')" stroke-width="' + sw + '" filter="url(#gl' + id + ')"/>'; }).join('');
    var ticks = ''; for (var k = 0; k <= 10; k++) { var w0 = Math.PI * (1 - k / 10), r1 = r - sw / 2 - 3, r2 = r - sw / 2 - (k % 5 === 0 ? 10 : 6); ticks += '<line x1="' + (cx + r1 * Math.cos(w0)).toFixed(1) + '" y1="' + (cy - r1 * Math.sin(w0)).toFixed(1) + '" x2="' + (cx + r2 * Math.cos(w0)).toFixed(1) + '" y2="' + (cy - r2 * Math.sin(w0)).toFixed(1) + '" stroke="#54545e" stroke-width="' + (k % 5 === 0 ? 1.6 : 1) + '"/>'; }
    var w = Math.PI * (1 - t), nx = cx + (r - 11) * Math.cos(w), ny = cy - (r - 11) * Math.sin(w);
    return '<svg viewBox="0 0 220 122" style="width:100%;max-width:168px;display:block;overflow:visible">' +
      '<defs>' + grads + '<filter id="gl' + id + '" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>' +
      '<filter id="ng' + id + '"><feGaussianBlur stdDeviation="2.2"/></filter></defs>' +
      ticks + arcs +
      '<line x1="' + cx + '" y1="' + cy + '" x2="' + nx.toFixed(1) + '" y2="' + ny.toFixed(1) + '" stroke="' + g + '" stroke-width="3.6" stroke-linecap="round" filter="url(#ng' + id + ')" opacity=".8"/>' +
      '<line x1="' + cx + '" y1="' + cy + '" x2="' + nx.toFixed(1) + '" y2="' + ny.toFixed(1) + '" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="5.5" fill="' + g + '" filter="url(#ng' + id + ')"/><circle cx="' + cx + '" cy="' + cy + '" r="4.5" fill="#fff"/><circle cx="' + cx + '" cy="' + cy + '" r="2" fill="#0a0a0c"/>' +
      '<text x="' + cx + '" y="' + (cy - 16) + '" text-anchor="middle" fill="#fff" font-family="Space Grotesk" font-weight="700" font-size="28" style="filter:drop-shadow(0 0 9px ' + g + '88)">' + Math.round(score) + '%</text>' +
      '</svg>';
  }
  function _gaugeMini(score) {
    var id = ++_UID, cx = 70, cy = 62, r = 50, sw = 8.5, t = Math.max(0, Math.min(1, score / 100)), g = _glow(score);
    var grads = _zd().map(function (z, i) { return '<linearGradient id="mg' + id + '_' + i + '" x1="0" x2="1"><stop offset="0" stop-color="' + z[0] + '"/><stop offset="1" stop-color="' + z[1] + '"/></linearGradient>'; }).join('');
    var arcs = _zd().map(function (z, i) { return '<polyline points="' + _arcPts(cx, cy, r, z[2], z[3], 14) + '" fill="none" stroke="url(#mg' + id + '_' + i + ')" stroke-width="' + sw + '" filter="url(#ml' + id + ')"/>'; }).join('');
    var w = Math.PI * (1 - t), nx = cx + (r - 8) * Math.cos(w), ny = cy - (r - 8) * Math.sin(w);
    return '<svg viewBox="0 0 140 76" style="width:100%;max-width:108px;overflow:visible">' +
      '<defs>' + grads + '<filter id="ml' + id + '" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>' +
      arcs +
      '<line x1="' + cx + '" y1="' + cy + '" x2="' + nx.toFixed(1) + '" y2="' + ny.toFixed(1) + '" stroke="#fff" stroke-width="1.8" stroke-linecap="round" style="filter:drop-shadow(0 0 3px ' + g + ')"/>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="3.4" fill="#fff"/>' +
      '<text x="' + cx + '" y="' + (cy - 5) + '" text-anchor="middle" fill="' + g + '" font-family="Space Grotesk" font-weight="700" font-size="20" style="filter:drop-shadow(0 0 6px ' + g + '88)">' + Math.round(score) + '</text></svg>';
  }
  /* leichte, langsame Goldpartikel im Karten-Hintergrund (Pure-Obsidian-Feeling) */
  function _startParts(canvas) {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var ctx = canvas.getContext('2d'), dots = [], DPR = Math.min(2, window.devicePixelRatio || 1);
    function size() { var r = canvas.getBoundingClientRect(); canvas.width = Math.max(1, r.width * DPR); canvas.height = Math.max(1, r.height * DPR); }
    size();
    var N = 14;  /* v525: dezenter */
    for (var i = 0; i < N; i++) dots.push({ x: Math.random(), y: Math.random(), r: (Math.random() * 1.2 + 0.4) * DPR, s: Math.random() * 0.10 + 0.02, a: Math.random() * 0.32 + 0.10, c: Math.random() < 0.7 });  /* v525: dezenter */
    function frame() {
      if (!canvas.isConnected) return;  /* Modal zu -> Schleife endet */
      var W = canvas.width, H = canvas.height;
      ctx.clearRect(0, 0, W, H);
      var gold = _wlc('#C9A84C');  /* v1428: einmal je Bild, nicht je Punkt */
      for (var j = 0; j < dots.length; j++) {
        var d = dots[j]; d.y -= d.s / 100; if (d.y < -0.02) { d.y = 1.02; d.x = Math.random(); }
        var px = d.x * W, py = d.y * H;
        ctx.beginPath(); ctx.arc(px, py, d.r, 0, 6.283);
        ctx.fillStyle = d.c ? _hexA(gold, d.a.toFixed(2)) : 'rgba(120,255,184,' + d.a.toFixed(2) + ')';
        ctx.shadowBlur = 3 * DPR; ctx.shadowColor = d.c ? gold : '#3FA56C';  /* v525: weniger Glow */
        ctx.fill();
      }
      requestAnimationFrame(frame);
    }
    window.addEventListener('resize', size);
    requestAnimationFrame(frame);
  }
  function renderGauge() {
    var host = $('vi-gauge'); if (!host) return;
    /* Shell (dunkle Karte + Partikel-Canvas + Body) einmalig bauen */
    if (!host.querySelector('.vi-dark-body')) {
      host.innerHTML = '<canvas class="vi-parts"></canvas><div class="vi-dark-body"></div>';
      var cv = host.querySelector('.vi-parts');
      try { _startParts(cv); } catch (e) {}
    }
    var body = host.querySelector('.vi-dark-body');
    var req = _qcTarget ? REQ_QC : REQ_OBJ;
    var met = 0;
    req.forEach(function (alt) { if (alt.some(function (id) { return _chipMarked(id); })) met++; });
    var tot = req.length, pct = tot ? Math.round(met / tot * 100) : 0;
    var status = pct >= 100 ? 'Bereit zur Auswertung' : pct >= 50 ? 'Fast komplett' : 'Pflichtfelder offen';
    /* Bereiche: gesamt/erledigt + bis zu 2 fehlende (noc-Felder zaehlen NICHT) */
    var grpTot = {}, grpOn = {}, grpMiss = {};
    _catalog.forEach(function (e) {
      if (e.noc) return;
      var g = (typeof e.g === 'number') ? e.g : 0;
      grpTot[g] = (grpTot[g] || 0) + 1;
      if (_chipMarked(e.id)) grpOn[g] = (grpOn[g] || 0) + 1;
      else (grpMiss[g] = grpMiss[g] || []).push(e.label);
    });
    function groupBlock(gi) {
      if (!grpTot[gi]) return '';
      var gp = Math.round((grpOn[gi] || 0) / grpTot[gi] * 100);
      var miss = (grpMiss[gi] || []).slice(0, 2);
      var sugg = miss.length
        ? '<div class="vi-grp-sugg">' + miss.map(function (l) { return '<span>' + escH(l) + '</span>'; }).join('') + '</div>'
        : '<div class="vi-grp-sugg vi-grp-ok">\u2713 komplett</div>';
      return '<div class="vi-grpcard">' + sugg + _gaugeMini(gp) +
        '<div class="vi-grp-name">' + escH((WL_GROUPS[gi] || '').split(' ')[0]) + '</div></div>';
    }
    var blocks = '';
    for (var gi = 0; gi < WL_GROUPS.length; gi++) blocks += groupBlock(gi);
    body.innerHTML =
      '<div class="vi-gauge-row">' + _gaugeMain(pct) +
        '<div><div class="vg-status" style="color:' + _glow(pct) + '">' + status + '</div>' +
        '<div class="vg-txt">Pflichtfelder ' + met + ' / ' + tot + (_qcTarget ? ' (Quick Check)' : ' (Objekt)') + '</div></div>' +
      '</div>' +
      '<div class="vi-grpcards">' + blocks + '</div>';
  }

  /* ── v513: Live-KI-Zwischenauswertung ─────────────────────────────
     Event-gesteuert (nach abgeschlossenem Sprachsegment), debounced,
     hart auf qm.max Calls/Aufnahme begrenzt. Faerbt Chips EXAKT aus dem
     Kontext (Strasse/Hausnummer ohne Schluesselwort). KEIN Kerosin. */
  function scheduleQuickMatch() {
    if (qm.calls >= qm.max) return;
    if (qm.timer) clearTimeout(qm.timer);
    qm.timer = setTimeout(runQuickMatch, 600);  /* v996: schneller gruen */
  }
  function runQuickMatch() {
    if (qm.inflight || qm.calls >= qm.max) return;
    var txt = (sx.finalText || '').trim();
    if (txt.length < 8 || txt.length === qm.lastLen) return;  /* nichts Neues */
    qm.inflight = true; qm.calls++; qm.lastLen = txt.length;
    var tok = ''; try { tok = localStorage.getItem(TOKEN_KEY) || ''; } catch (e) {}
    var cat = _catalog.map(function (e) { return { id: e.id, label: e.label }; });
    fetch('/api/v1/ai/voice-quickmatch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + tok },
      body: JSON.stringify({ transcript: txt, catalog: cat })
    }).then(function (r) { return r.ok ? r.json() : { ids: [] }; })
      .then(function (d) {
        markChipsByIds((d && d.ids) || []);
        /* v1259: die Live-Hilfe laeuft bis zu sechsmal je Aufnahme und kostet
           jedes Mal — ohne sie zaehlte die Rechnung nur die Haelfte. */
        try { if (d && d.kosten && d.kosten.eur_cent) qm.kostenCent += d.kosten.eur_cent; } catch (e) {}
      })
      .catch(function () {})
      .then(function () { qm.inflight = false; });
  }
  function markChipsByIds(ids) {
    var host = $('vi-chips'); if (!host || !ids || !ids.length) return;
    ids.forEach(function (id) {
      var chip = host.querySelector('.vi-chip[data-cid="' + id + '"]');
      if (chip) chip.classList.add('on');
    });
    updateChipsCount();
    chipOrbit();   /* v1259 */
  }


  function togglePause() {
    if (!st.running || st.stopped) return;
    var btn = $('vi-pause');
    if (!st.paused) {
      st.paused = true;
      try { if (st.rec && st.rec.state === 'recording') st.rec.pause(); } catch (e) {}
      sx.on = false;  /* v507: Stream pausieren */
      setState('paused', 'Pausiert \u2014 Fortsetzen oder auswerten');
      if (btn) btn.innerHTML = playSvg() + ' Fortsetzen';
    } else {
      st.paused = false;
      st.lastTick = Date.now();
      try { if (st.rec && st.rec.state === 'paused') st.rec.resume(); } catch (e) {}
      sx.on = true;  /* v507: Stream fortsetzen */
      setState('rec', 'Aufnahme l\u00e4uft \u2026');
      if (btn) btn.innerHTML = pauseSvg() + ' Pause';
    }
  }

  function stopRecordingKeep() {
    if (st.stopped) return;
    st.stopped = true; st.running = false;
    stopStream();
    try { if (st.rec && st.rec.state !== 'inactive') st.rec.stop(); } catch (e) {}
    if (st.stream) { try { st.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {} }
    setState('stopped', 'Aufnahme beendet \u2014 jetzt auswerten');
    var p = $('vi-pause'); if (p) p.disabled = true;
    var sp = $('vi-stop'); if (sp) sp.disabled = true;
  }

  function stopAll() {
    if (sx.liveTimer) { clearInterval(sx.liveTimer); sx.liveTimer = null; }  /* v536-stopclean */
    if (st.timer) { clearInterval(st.timer); st.timer = null; }
    stopStream();
    try { if (st.rec && st.rec.state !== 'inactive') st.rec.stop(); } catch (e) {}
    if (st.stream) { try { st.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {} st.stream = null; }
    try { if (st.audioCtx) st.audioCtx.close(); } catch (e) {}
    st.audioCtx = null; st.analyser = null;
    st.running = false; st.paused = false;
  }

  function collectBlob() {
    return new Promise(function (resolve) {
      if (st.rec && st.rec.state !== 'inactive') {
        st.rec.onstop = function () { resolve(new Blob(st.chunks, { type: st.mime })); };
        try { st.rec.stop(); } catch (e) { resolve(new Blob(st.chunks, { type: st.mime })); }
      } else {
        resolve(st.chunks.length ? new Blob(st.chunks, { type: st.mime }) : null);
      }
    });
  }
  function blobToB64(blob) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(String(r.result).split(',')[1] || ''); };
      r.onerror = function () { reject(new Error('Audio konnte nicht gelesen werden')); };
      r.readAsDataURL(blob);
    });
  }

  /* ── Auswertung: Audio + Katalog -> Backend -> Import-Tabelle ─────── */
  function evaluate(OA) {
    var nx = $('vi-next'); if (nx) { nx.disabled = true; nx.textContent = 'Auswertung l\u00e4uft \u2026'; }
    /* v519: Objekt-Modus wertet den VOLLEN Feldkatalog aus (alles Gesagte fuellen);
       QC bleibt auf seine Felder beschraenkt. */
    var catalog = _qcTarget ? buildCatalog() : buildFullCatalog();
    stopRecordingKeep();
    if (st.timer) { clearInterval(st.timer); st.timer = null; }
    collectBlob().then(function (blob) {
      stopAll();
      if (!blob || blob.size < 2000) {
        toast('Aufnahme zu kurz \u2014 keine Auswertung');
        if (nx) { nx.disabled = false; nx.textContent = 'Weiter \u2014 auswerten'; }
        return;
      }
      return blobToB64(blob)
        .then(function (b64) { return post(b64, blob.type || st.mime, catalog); })
        .then(function (data) {
          try { console.log('[voice-import] Transkript:', data && data.transcript); } catch (e) {}
          rueckfragen(OA, data, catalog);   /* v1273: erst nachfragen, dann Tabelle */
        });
    }).catch(function (err) {
      if (err && err.needs_credits) {
        toast('Spracheingabe gerade nicht verfügbar');
        try { if (typeof window.showSettings === 'function') window.showSettings('plan'); } catch (e) {}
      } else {
        toast('Sprachauswertung fehlgeschlagen: ' + ((err && err.message) || err));
      }
      if (nx) { nx.disabled = false; nx.textContent = 'Weiter \u2014 auswerten'; }
    });
  }

  function post(audioB64, mime, catalog) {
    var ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    var to = ctrl ? setTimeout(function () { ctrl.abort(); }, API_TIMEOUT) : null;
    var headers = { 'Content-Type': 'application/json' };
    try { var tok = localStorage.getItem(TOKEN_KEY); if (tok) headers['Authorization'] = 'Bearer ' + tok; } catch (e) {}
    return fetch('/api/v1/ai/extract-voice', {
      method: 'POST', headers: headers,
      body: JSON.stringify({ audio: audioB64, mime: mime, catalog: catalog, dauer_s: Math.round(st.elapsed || 0) }),   /* v2956 · fuer das Co-Pilot-Tageslimit */
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (res) {
      if (to) clearTimeout(to);
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok) {
          var err = new Error((data && (data.message || data.error)) || ('HTTP ' + res.status));
          err.needs_credits = !!(data && data.needs_credits);
          throw err;
        }
        return data;
      });
    }, function (err) {
      if (to) clearTimeout(to);
      throw (err && err.name === 'AbortError') ? new Error('Zeit\u00fcberschreitung (180 s)') : err;
    });
  }
  /* ═══════════════════════════════════════════════════════════════════
     v1276 · FREISPRECHEN — das Mikrofon bleibt an
     ═══════════════════════════════════════════════════════════════════
     Marcels Befund nach dem ersten Durchlauf: „Man muss jedes Mal auf
     Sprechen klicken und dann fragt er wieder nach. Das wäre irgendwie
     toll, wenn man das einfach bestehen lässt und dann die Frage
     automatisch weitergeht."

     Er hat recht: ein Gespräch, in dem man vor jeder Antwort einen Knopf
     drückt, ist kein Gespräch. Es ist ein Formular mit Umweg.

     Jetzt läuft das Mikrofon durch. Je Frage wird ein Abschnitt
     aufgenommen; das Ende erkennt eine Pegelmessung, kein Klick:

       1. Grundrauschen messen (die ersten 500 ms nach der Frage).
          Schwelle = Rauschen x 2,5, mindestens 0,012. Eine feste Schwelle
          taugt nicht - ein Laptoplüfter ist lauter als ein stiller Raum.
       2. Warten, bis jemand SPRICHT (Pegel über Schwelle, 180 ms lang).
       3. Danach warten, bis er FERTIG ist (Pegel unter Schwelle,
          1600 ms lang, seit v1290). Kuerzer waere falsch: zwischen
          „vierhundert" und „neunzig" liegt eine Pause — und zwischen
          „das Objekt steht in" und „Huellhorst" auch.
       4. Abschnitt auswerten, Ergebnis zeigen, nächste Frage - von selbst.

     WARUM setInterval UND NICHT requestAnimationFrame: rAF steht still,
     sobald der Tab in den Hintergrund geht. Wer beim Sprechen kurz ins
     Exposé schaut, würde sonst mitten im Satz nicht mehr gehört.

     WER LIEBER TIPPT, tippt: das Eingabefeld bleibt, und sobald jemand
     hineinschreibt, hört die Automatik für diese Frage auf zu lauschen.
     Der Schalter oben rechts hält sie ganz an.

     EIN Stream, EIN MediaRecorder für den ganzen Dialog - nicht je Frage
     neu. Jede getUserMedia-Anfrage ist eine Zäsur (Berechtigung, Anlauf,
     verlorene erste Silbe). */
  /* ═══════════════════════════════════════════════════════════════════
     v1290 · DAS FREISPRECHEN, NEU GEBAUT
     ═══════════════════════════════════════════════════════════════════
     Marcels Durchlauf am 10.09.2026 (design/mockups/sprechlauf2.png und
     sprechlauf3.png), drei Befunde in einer Kette:

       1. „Bei der ersten Frage hat er nur die Hälfte aufgenommen."
          Im Bild: „Oh, das Objekt steht in…" — mitten im Satz abgeschnitten.
       2. „Dann wollte ich es nochmal sagen. Er hat mir aber gar nicht mehr
          zugehört."
       3. „Transkription fehlgeschlagen (HTTP 400): Audio file might be
          corrupted or unsupported"

     ── URSACHE 1: DER RINGPUFFER WARF DEN CONTAINER-HEADER WEG ──────────

     `rec.start(500)` liefert Zeitscheiben. **Das erste Stück ist der
     WebM-Header** (EBML, Segment-Info, Track-Definition); alle weiteren
     sind Cluster — reine Fortsetzungen, die für sich genommen keine Datei
     ergeben.

     `_fsRingBegrenzen()` hielt die Größe mit `chunks.slice(-max)` in
     Schranken. Das schneidet die ÄLTESTEN Stücke ab — also nach 40
     Sekunden Lauschen genau den Header. Was danach zusammengesetzt wurde,
     war ein Haufen Cluster ohne Container: **„Audio file might be
     corrupted or unsupported"**, wörtlich.

     Der Riegel aus v1285 war richtig gedacht und an genau einer Stelle
     falsch: der Kopf ist kein Ballast, er ist die Datei.

     ── URSACHE 2: `_fsHoeren()` LEERTE DEN PUFFER MITTEN IM STROM ───────

     14 Stellen im Code rufen `_fsHoeren()` auf. Jede setzte `chunks = []`
     und startete den Recorder, falls er inaktiv war. Kamen zwei Aufrufe
     kurz hintereinander — nach einer Rückfrage, nach einer beantworteten
     Zwischenfrage, nach einem Abruf —, wurde der Puffer geleert, WÄHREND
     der Recorder lief. Der Header war damit weg, obwohl der Ring gar nicht
     gegriffen hatte. Zweiter Weg in denselben Fehler.

     ── URSACHE 3: 1,1 SEKUNDEN SIND KEINE DENKPAUSE ────────────────────

     v1286 hat die Stillepause von 1,4 auf 1,1 s gesenkt, um Zeit zu
     sparen. Bei „Oh, das Objekt steht in… ähm…" ist das zu wenig. Der
     Satz ging weg, bevor er zu Ende war.

     ── DIE NEUE MECHANIK ───────────────────────────────────────────────

     DER RECORDER LÄUFT DURCH. Einmal gestartet, bis der Dialog endet. Kein
     stop/start-Zyklus mehr — jeder davon ist eine Gelegenheit, den Header
     zu verlieren.

       _fs.kopf     das erste Stück, für immer aufgehoben
       _fs.chunks   der laufende Abschnitt (Ring, ohne den Kopf)

     Ein Abschnitt wird mit `requestData()` geschnitten, nicht mit `stop()`.
     Der Blob ist `[kopf].concat(chunks)` — immer eine vollständige Datei.

     DAMIT KOMMT DER NACHSCHLAG GESCHENKT. Weil das Mikrofon nach dem
     Absenden weiterläuft, kann man einfach weiterreden. Genau das ist
     Marcels Wunsch: „notfalls auch, dass man es einfach nochmal sagen
     kann, sodass er da direkt mithört."

     UND EIN ANGEFANGENER SATZ WIRD NICHT AUSGEWERTET, sondern gemerkt.
     Endet das Transkript offen („… steht in", „… und", „… bei"), fragt der
     Co-Pilot nicht nach, sondern sagt „ich höre weiter zu" und hängt den
     nächsten Abschnitt an. Zwei Hälften ergeben einen Satz. */

  var _fs = {
    an: true,        /* Freisprechen eingeschaltet? */
    stream: null, ctx: null, analyser: null, daten: null,
    rec: null,
    kopf: null,      /* v1290: das erste Stueck = Container-Header, NIE wegwerfen */
    chunks: [], uhr: null,
    phase: '',       /* 'ruhe' | 'rauschen' | 'warte' | 'spricht' | 'aus' */
    rausch: 0, schwelle: 0.012, t0: 0, tSprach: 0, tStill: 0, aufnahme: false,
    sprechMs: 0,     /* v1290: wie lange wirklich gesprochen wurde */
    rest: '',        /* v1290: ein angefangener Satz, der auf seine Fortsetzung wartet */
    laeuft: 0,       /* v1290: eine Auswertung ist unterwegs */
    pause: false     /* v1381: angehalten - das Mikrofon hoert NICHT mit */
  };

  /* v1290: 1,6 s statt 1,1 s. Marcels „Oh, das Objekt steht in… ähm…" ist
     eine Denkpause, kein Satzende. Die 0,5 s, die v1286 gespart hat,
     kosten einen halben Satz — das ist der schlechteste Tausch von allen.
     FS_MIN_SPRECH_MS: was kuerzer ist als ein Wort, wird nicht gesendet;
     ein Huesteln erzeugt sonst einen Aufruf und eine Fehlermeldung. */
  var FS_MIN_SCHWELLE = 0.012, FS_SPRACHE_MS = 160, FS_STILLE_MS = 1600,
      FS_RAUSCH_MS = 400, FS_GEDULD_MS = 30000, FS_MAX_MS = 25000,
      FS_MIN_SPRECH_MS = 350;
  var FS_SCHEIBE_MS = 500;      /* Länge eines Stücks */
  var FS_RING_MS = 40000;       /* so weit reicht der Puffer zurück */
  var FS_MAX_BYTES = 8 * 1024 * 1024;   /* was größer ist, geht nicht raus */

  /* Der Ring gilt fuer die CLUSTER, nie fuer den Kopf. */
  function _fsRingBegrenzen() {
    var max = Math.ceil(FS_RING_MS / FS_SCHEIBE_MS);
    if (_fs.chunks.length > max) _fs.chunks = _fs.chunks.slice(-max);
  }

  function _fsPegel() {
    if (!_fs.analyser || !_fs.daten) return 0;
    _fs.analyser.getByteTimeDomainData(_fs.daten);
    var summe = 0;
    for (var i = 0; i < _fs.daten.length; i++) {
      var v = (_fs.daten[i] - 128) / 128;
      summe += v * v;
    }
    return Math.sqrt(summe / _fs.daten.length);
  }

  /* ═══════════════════════════════════════════════════════════════════
     v1121-WWACH · DER WIEDERANLAUF-WÄCHTER
     ═══════════════════════════════════════════════════════════════════
     Marcels Befund vom 14.09.2026: „dass er manchmal einfach abgebrochen
     hat und hat nicht mehr aufgenommen. Ich musste dann händisch
     eingreifen und das eingeben."

     GEMESSEN, warum das passieren MUSS: `_fsHoeren(true)` steht an
     dreissig Stellen im Ablauf — hinter jeder Antwort, jeder Auskunft,
     jedem Abruf, jedem Fehlerzweig. Jede dieser Stellen ist eine
     Gelegenheit, es zu vergessen, und `_rfVorabErkennen` allein hat ein
     Dutzend Zweige, die mit `return true` enden. Vergisst einer den
     Wiederanlauf, hört der Co-Pilot still auf zuzuhören. Nichts
     widerspricht: das Mikrofon-Symbol bleibt, der Dialog steht, nur es
     passiert nichts mehr.

     EIN WÄCHTER STATT DREISSIG EINZELSTELLEN. Alle drei Sekunden wird
     geprüft: Freisprechen an, Strom da, Dialog offen, keine Auswertung
     unterwegs — und trotzdem keine Phase aktiv? Dann hat jemand den
     Wiederanlauf vergessen, und der Wächter holt ihn nach.

     Er ERSETZT die bestehenden Aufrufe nicht, er sichert sie ab: wo
     `_fsHoeren` schon läuft, tut der Wächter nichts (die Funktion prüft
     die Phase selbst). `aus` heisst „bewusst beendet" und bleibt
     unangetastet — sonst würde er das Schliessen des Dialogs bekämpfen. */
  var FS_WAECHTER_MS = 3000;

  function _fsWaechterAn() {
    if (_fs.waechter) return;
    _fs.waechter = setInterval(function () {
      try {
        if (!_rf || !_fs.an || !_fs.stream) return;
        /* v1381: WICHTIG. Ohne diese Zeile hebt der Waechter jede Pause
           nach spaetestens drei Sekunden wieder auf — und zwar still.
           Der Knopf saehe aus, als haette er gewirkt. */
        if (_fs.pause) return;
        if (_fs.laeuft > 0) return;                      /* Auswertung unterwegs */
        /* v1440: ein angehaltener Audio-Kontext liefert Pegel 0 - die Phase
           bleibt 'warte' und fiel unten durch das "alles in Ordnung". */
        if (_fs.ctx && _fs.ctx.state === 'suspended') { try { _fs.ctx.resume(); } catch (eR) {} }
        if (_fs.phase === 'rauschen' || _fs.phase === 'warte'
            || _fs.phase === 'spricht') return;          /* alles in Ordnung */
        if (_fs.phase === 'aus') return;                 /* bewusst beendet */
        _fsHoeren(true);
      } catch (e) { /* ein Waechter, der wirft, waere schlimmer als keiner */ }
    }, FS_WAECHTER_MS);
  }

  function _fsWaechterAus() {
    if (_fs.waechter) { clearInterval(_fs.waechter); _fs.waechter = null; }
  }

  function _fsAus() {
    try { if (_fs.uhr) { clearInterval(_fs.uhr); _fs.uhr = null; } } catch (e) {}
    try { if (_fs.rec && _fs.rec.state === 'recording') { _fs.rec.onstop = null; _fs.rec.stop(); } } catch (e) {}
    try { (_fs.stream ? _fs.stream.getTracks() : []).forEach(function (t) { t.stop(); }); } catch (e) {}
    try { if (_fs.ctx && _fs.ctx.state !== 'closed') _fs.ctx.close(); } catch (e) {}
    _fs.stream = null; _fs.ctx = null; _fs.analyser = null; _fs.rec = null;
    _fs.kopf = null; _fs.chunks = []; _fs.rest = ''; _fs.laeuft = 0;
    _fs.phase = 'aus'; _fs.aufnahme = false;
    /* v1381: Ein abgerissener Strom ist nicht angehalten, sondern aus.
       Bliebe die Pause stehen, waere das Freisprechen nach dem naechsten
       Einschalten taub — mit einem Knopf, der „Weiter" anbietet und auf
       einen Recorder zeigt, den es nicht mehr gibt. */
    _fs.pause = false;
    try { _fsPauseKnopf(); } catch (e) {}
    _fsWaechterAus();   /* v1121-WWACH */
  }

  /* Einmal öffnen, für den ganzen Dialog — und einmal starten. */
  function _fsStart() {
    if (!_fs.an) return Promise.resolve(false);
    if (_fs.stream) return Promise.resolve(true);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) {
      return Promise.resolve(false);
    }
    return navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      _fs.stream = stream;
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        _fs.ctx = new AC();
        /* v1440 · Auf iOS/Android startet der Kontext oft 'suspended', weil er
           im getUserMedia-Versprechen entsteht, nicht im Tipp. Dann liest der
           Pegel 0, und der Sprechlauf wartet ewig auf Sprache. */
        try { if (_fs.ctx.state === 'suspended') _fs.ctx.resume(); } catch (eR) {}
        var src = _fs.ctx.createMediaStreamSource(stream);
        _fs.analyser = _fs.ctx.createAnalyser();
        _fs.analyser.fftSize = 1024;
        _fs.daten = new Uint8Array(_fs.analyser.fftSize);
        src.connect(_fs.analyser);
      } catch (e) { _fs.analyser = null; }
      var mime = (MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported('audio/webm;codecs=opus'))
        ? 'audio/webm;codecs=opus'
        : ((MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported('audio/webm')) ? 'audio/webm' : '');
      _fs.rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      _fs.kopf = null; _fs.chunks = [];
      _fs.rec.ondataavailable = function (ev) {
        if (!ev.data || !ev.data.size) return;
        /* v1290: Das ERSTE Stueck ist der Container-Header. Es wandert
           nicht in den Ring, sondern in `kopf` — und bleibt dort, solange
           der Recorder laeuft. Ohne ihn ist jeder Blob ein Fragment. */
        if (!_fs.kopf) { _fs.kopf = ev.data; return; }
        _fs.chunks.push(ev.data);
        _fsRingBegrenzen();
      };
      try { _fs.rec.start(FS_SCHEIBE_MS); _fs.aufnahme = true; } catch (e) { return false; }
      _fsWaechterAn();   /* v1121-WWACH: ab jetzt passt jemand auf. */
      return true;
    }).catch(function () { return false; });
  }

  /* Für EINE Frage zuhören. Endet von selbst - durch Stille oder Geduld.
     v1290: Der Recorder LAEUFT WEITER; hier beginnt nur ein neuer
     Abschnitt. Wird waehrend eines laufenden Abschnitts noch einmal
     gerufen (14 Aufrufstellen im Code), passiert nichts — sonst ginge
     mitten im Satz der Puffer verloren. */
  function _fsHoeren(neu) {
    if (!_fs.an || !_fs.stream || !_fs.rec) return;
    /* v2204 · N63.9: auf kleinen Bildschirmen nur, solange gedrueckt wird */
    if (_fsPtt() && !_fs.halten) { _fsPttRuhe(); return; }
    if (_fs.pause) return;   /* v1381: angehalten heisst angehalten */
    if (!neu && (_fs.phase === 'warte' || _fs.phase === 'spricht' || _fs.phase === 'rauschen')) return;
    if (_fs.uhr) { clearInterval(_fs.uhr); _fs.uhr = null; }
    _fs.chunks = [];                 /* der KOPF bleibt */
    _fs.phase = 'rauschen'; _fs.rausch = 0; _fs.t0 = Date.now();
    _fs.tSprach = 0; _fs.tStill = 0; _fs.sprechMs = 0;
    var proben = 0, summe = 0;
    /* Sollte der Recorder wider Erwarten stehen, wieder anwerfen — dann
       liefert er auch einen frischen Kopf. */
    try {
      if (_fs.rec.state === 'inactive') { _fs.kopf = null; _fs.rec.start(FS_SCHEIBE_MS); _fs.aufnahme = true; }
    } catch (e) { return; }
    _fsMikroKasten(true,
      _fs.rest ? 'Ich höre weiter zu — sag den Rest.' : 'Ich höre zu — sprich einfach los.',
      _fs.rest ? 'Deinen Satzanfang habe ich mir gemerkt.' : 'Ich merke selbst, wenn du fertig bist.');

    _fs.uhr = setInterval(function () {
      if (!_rf || !_fs.an || _fs.pause) { return; }   /* v1381 */
      var p = _fsPegel(), jetzt = Date.now(), seit = jetzt - _fs.t0;
      _fsPegelZeigen(p);   /* v1277: der Ausschlag beantwortet "hoert er mich?" */
      /* v1119-WPULS: der Rahmen der Leiste faerbt sich gruen, solange
         aufgenommen wird. Marcels Befund: "ob er gerade am Aufnehmen ist,
         das kommt nicht richtig hervor." */
      try { _rfZustandSetzen(null); } catch (xz) {}

      if (_fs.phase === 'rauschen') {
        summe += p; proben++;
        if (seit >= FS_RAUSCH_MS) {
          _fs.rausch = proben ? summe / proben : 0;
          _fs.schwelle = Math.max(FS_MIN_SCHWELLE, _fs.rausch * 2.5);
          _fs.phase = 'warte';
        }
        return;
      }

      if (_fs.phase === 'warte') {
        if (p > _fs.schwelle) {
          if (!_fs.tSprach) _fs.tSprach = jetzt;
          if (jetzt - _fs.tSprach >= FS_SPRACHE_MS) { _fs.phase = 'spricht'; _fs.tStill = 0;
            _fsMikroKasten(true, 'Ich höre dich …', 'Sprich in Ruhe zu Ende — ich warte auf die Pause.'); }
        } else { _fs.tSprach = 0; }
        /* Geduld: wer nicht spricht, wird nicht gedrängt - aber irgendwann
           soll der Hinweis kommen, dass Tippen auch geht. */
        if (seit > FS_GEDULD_MS) {
          _fsHinweis('Ich höre nichts — du kannst auch tippen.');
          _fs.t0 = jetzt;   /* Uhr zurückstellen, weiter lauschen */
        }
        return;
      }

      if (_fs.phase === 'spricht') {
        if (p <= _fs.schwelle) {
          if (!_fs.tStill) _fs.tStill = jetzt;
          if (jetzt - _fs.tStill >= FS_STILLE_MS) { _fsAbschnittFertig(); return; }
        } else { _fs.tStill = 0; _fs.sprechMs += 80; }
        /* Notbremse: eine Antwort auf eine gezielte Frage ist kurz. */
        if (jetzt - _fs.t0 > FS_MAX_MS) { _fsAbschnittFertig(); }
      }
    }, 80);
  }

  /* ═══════════════════════════════════════════════════════
     v2204 · N63.9 · HALTEN ZUM SPRECHEN AUF KLEINEN BILDSCHIRMEN
     ═══════════════════════════════════════════════════════
     Marcel, 13.10.2026: „den Lautsprecher [= das Mikrofon] … so darstellen
     wie bei WhatsApp … dass man dann den Lautsprecher halten muss. Dann
     koennen wir uns dieses ganze Kaestchen ‚Ich höre nichts, du kannst auch
     tippen' und das Anhalten sparen." Gemeint: die geführte Eingabe auf dem
     Handy / kleinen Bildschirmen (Messkabine). Am Schreibtisch bleibt das
     automatische Zuhören.

     Unter 769 px ist der ganze Mikrofonkasten eine Halte-Flaeche. Gebaut auf
     der Pause-Mechanik aus v1381: in Ruhe steht `_fs.pause` — damit hoert
     weder `_fsHoeren` (30 Aufrufstellen) noch der Waechter (v1121) von
     selbst zu. Druecken hebt die Pause auf und beginnt einen Abschnitt,
     Loslassen schliesst ihn ueber `_fsAbschnittFertig` ab (dieselbe
     Auswertung wie beim Freisprechen); deren `_fsHoeren(true)` fuehrt
     zurueck in die Ruhe. Die Sprechzeit ist die Haltezeit — eine
     Pegel-Erkennung braucht es nicht, wer haelt, spricht. */
  function _fsPtt() {
    try { return window.matchMedia('(max-width: 768px)').matches; } catch (e) { return false; }
  }
  function _fsPttRuhe() {
    if (_fs.uhr) { clearInterval(_fs.uhr); _fs.uhr = null; }
    _fs.phase = '';
    _fs.pause = true;
    try { if (_fs.rec && _fs.rec.state === 'recording') _fs.rec.pause(); } catch (e) {}
    try { (_fs.stream ? _fs.stream.getAudioTracks() : []).forEach(function (t) { t.enabled = false; }); } catch (e) {}
    try { _fsPegelZeigen(0); } catch (e) {}
    try { _rfZustandSetzen(null); } catch (e) {}
    var k = $('vi-rf-mikro'); if (k) { k.classList.remove('taub'); k.classList.remove('halt'); k.classList.remove('haelt'); }
    _fsHinweis(_fs.rest ? 'Halte noch einmal gedrückt und sag den Rest.' : 'Halte gedrückt und sprich.');
    var sub = $('vi-rf-mikro-sub'); if (sub) sub.textContent = 'Loslassen schickt ab — oder tipp unten.';
    var inp = $('vi-rf-in'); if (inp && _fsPtt()) inp.placeholder = inp.getAttribute('data-ph') || inp.placeholder;
  }
  function _fsPttDruck(ev) {
    if (!_fsPtt() || !_fs.an || !_rf) return;
    try { if (ev) ev.preventDefault(); } catch (e) {}
    _fs.halten = true;
    var los = function () {
      if (!_fs.halten || !_fs.rec) return;
      _fs.pause = false;
      try { (_fs.stream ? _fs.stream.getAudioTracks() : []).forEach(function (t) { t.enabled = true; }); } catch (e) {}
      try {
        if (_fs.rec.state === 'paused') _fs.rec.resume();
        else if (_fs.rec.state === 'inactive') { _fs.kopf = null; _fs.rec.start(FS_SCHEIBE_MS); _fs.aufnahme = true; }
      } catch (e) {}
      try { if (_fs.ctx && _fs.ctx.state === 'suspended') _fs.ctx.resume(); } catch (e) {}
      _fs.chunks = [];
      _fs.phase = 'spricht'; _fs.t0 = Date.now(); _fs.tPtt = _fs.t0; _fs.sprechMs = 0;
      var k = $('vi-rf-mikro'); if (k) k.classList.add('haelt');
      var inp = $('vi-rf-in');
      if (inp) { if (!inp.getAttribute('data-ph')) inp.setAttribute('data-ph', inp.placeholder); inp.placeholder = '● Ich höre dich … loslassen zum Senden'; }
      _fsHinweis('Ich höre dich …');
      var sub = $('vi-rf-mikro-sub'); if (sub) sub.textContent = 'Loslassen, wenn du fertig bist.';
      if (_fs.uhr) clearInterval(_fs.uhr);
      _fs.uhr = setInterval(function () {
        try { _fsPegelZeigen(_fsPegel()); _rfZustandSetzen(null); } catch (e) {}
        if (Date.now() - _fs.t0 > FS_MAX_MS) _fsPttLos();   /* Notbremse wie beim Freisprechen */
      }, 80);
    };
    if (_fs.stream) los();
    else _fsStart().then(function (ok) { if (ok) los(); else _fs.halten = false; });
  }
  function _fsPttLos() {
    if (!_fs.halten) return;
    _fs.halten = false;
    var k = $('vi-rf-mikro'); if (k) k.classList.remove('haelt');
    if (_fs.phase !== 'spricht') { _fsPttRuhe(); return; }
    _fs.sprechMs = Date.now() - (_fs.tPtt || Date.now());
    _fsAbschnittFertig();   /* wertet aus; ihr _fsHoeren(true) fuehrt in die Ruhe */
    if (!_fs.rec || _fs.rec.state !== 'recording') _fsPttRuhe();
  }
  /* Einmal je Dialog: Klasse + Halte-Handler am Mikrofonkasten. */
  function _fsPttEinrichten() {
    var k = $('vi-rf-mikro'); if (!k) return;
    if (!document.getElementById('vi-ptt-css')) {
      var st = document.createElement('style'); st.id = 'vi-ptt-css';
      st.textContent = '@media (max-width:768px){'
        + '#vi-rf-mikro.ptt{cursor:pointer;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;touch-action:none;min-height:56px}'
        + '#vi-rf-mikro.ptt .vi-rf-halt{display:none !important}'
        + '#vi-rf-mikro.ptt .vi-rf-mikro-icon{display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;border-radius:50%;'
        +   'background:linear-gradient(110deg,var(--wl-e8cc7a, #E8CC7A),var(--wl-c9a84c, #C9A84C) 55%,var(--wl-b8932f, #b8932f));flex:0 0 auto;transition:transform .15s}'
        + '#vi-rf-mikro.ptt.haelt .vi-rf-mikro-icon{transform:scale(1.18);background:#3FA56C;box-shadow:0 0 0 6px rgba(63,165,108,.25)}'
        + '#vi-rf-mikro.ptt.haelt{border-color:#3FA56C !important}'
        /* v2218b · Marcel 14.10.2026: „oberhalb der Eingabe ein großer Mikrofon-
           Button mit Text ‚halte gedrückt …' - der kann weg. Der Aufnahmebutton
           bitte so wie bei Telegram oder WhatsApp neben Senden. Es ist vollkommen
           klar, dass man darauf halten muss." Der Kasten bleibt im DOM (Pegel und
           Hinweise schreiben hinein), ist am Handy aber unsichtbar. */
        + '#vi-rf-mikro.ptt{display:none !important}'
        + '#vi-rf-ptt{display:inline-flex;align-items:center;justify-content:center;flex:0 0 44px;width:44px;height:44px;border:0;border-radius:50%;margin-left:6px;'
        +   'background:linear-gradient(110deg,var(--wl-e8cc7a, #E8CC7A),var(--wl-c9a84c, #C9A84C) 55%,var(--wl-b8932f, #b8932f));color:#1a1407;cursor:pointer;'
        +   'user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;touch-action:none;transition:transform .15s,box-shadow .15s}'
        + '#vi-rf-ptt svg{width:20px;height:20px;pointer-events:none}'
        /* wie bei WhatsApp: Senden als runder Pfeil, das Eingabefeld bekommt den Platz
           (gemessen 390 px: mit „Übernehmen“ als Text blieben dem Feld 134 px) */
        + '#vi-rf-ok{flex:0 0 44px;width:44px;height:44px;min-width:0;padding:0;border-radius:50%;font-size:0 !important;display:inline-flex;align-items:center;justify-content:center}'
        + '#vi-rf-ok::before{content:"➤";font-size:18px;line-height:1}'
        + '#vi-rf-in{flex:1 1 auto;min-width:0}'
        + '#vi-rf-ptt.haelt{transform:scale(1.25);background:#3FA56C;color:#fff;box-shadow:0 0 0 7px rgba(63,165,108,.25)}'
        + '}'
        + '@media (min-width:769px){#vi-rf-ptt{display:none}}';
      document.head.appendChild(st);
    }
    k.classList.toggle('ptt', _fsPtt());
    /* v2218b · der Halte-Knopf neben „Übernehmen" */
    var _ok = $('vi-rf-ok'); if (_ok && !_ok.getAttribute('aria-label')) _ok.setAttribute('aria-label', 'Übernehmen');
    var b = $('vi-rf-ptt');
    if (!b) {
      var ok = $('vi-rf-ok');
      if (ok && ok.parentNode) {
        b = document.createElement('button');
        b.type = 'button'; b.id = 'vi-rf-ptt';
        b.setAttribute('aria-label', 'Zum Sprechen gedrückt halten'); b.title = 'Zum Sprechen gedrückt halten';
        b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
        ok.parentNode.insertBefore(b, ok.nextSibling);
      }
    }
    if (!b || b._ptt) return;
    b._ptt = 1;
    b.addEventListener('pointerdown', function (ev) {
      if (!_fsPtt()) return;
      try { b.setPointerCapture(ev.pointerId); } catch (e) {}
      b.classList.add('haelt');
      _fsPttDruck(ev);
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) {
      b.addEventListener(n, function () { b.classList.remove('haelt'); if (_fsPtt()) _fsPttLos(); });
    });
    b.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });
    if (_fsPtt() && _fs.stream) _fsPttRuhe();
  }
  function _fsStopHoeren() {
    if (_fs.uhr) { clearInterval(_fs.uhr); _fs.uhr = null; }
    _fs.phase = '';
    /* v1290: Der Recorder wird NICHT gestoppt — er laeuft durch, und der
       Kopf bleibt gueltig. Nur der laufende Abschnitt wird verworfen. */
    _fs.chunks = [];
    /* v1119-WPULS: das Gruen geht mit dem Zuhoeren aus. Ohne diese Zeile
       bliebe der Rahmen gruen, weil das Intervall nicht mehr laeuft. */
    try { _rfZustandSetzen(null); } catch (xz) {}
  }

  /* ═══════════════════════════════════════════════════════════════════
     v1381 · ANHALTEN — das Mikrofon wartet, der Dialog bleibt stehen
     ═══════════════════════════════════════════════════════════════════
     Marcels Wunsch: „beim micro irgendwo die möglichkeit geben die auto
     tracking ob man was sagt auszuschalten oder zu halten? … es kann ja
     sein das ich kurz gestört werde dann möchte ich vlt den prozess
     unterbrechen und in ein paar minuten wieder was sagen."

     WARUM DER VORHANDENE SCHALTER DAS NICHT KONNTE: die Checkbox
     „Freisprechen" oben in der Kopfzeile ruft `_fsAus()` — und das
     REISST ALLES AB: Stream gestoppt, AudioContext geschlossen,
     Recorder weg, `_fs.kopf` auf null, und `_fs.rest` (der gemerkte
     Satzanfang) ebenfalls. Wer sie wieder einschaltet, beginnt mit einem
     neuen `getUserMedia`. Das ist ein Ausschalter, keine Pause.

     UND DER EIGENTLICHE SCHADEN IST NICHT DIE ZEIT. Wer gestört wird und
     nichts drückt, dessen Mikrofon läuft weiter — was der Störer sagt,
     landet im Transkript und wird als Antwort auf die offene Frage
     ausgewertet. Eine falsche Zahl im Objekt ist teurer als eine
     verlorene Minute.

     DIE MECHANIK. Zwei Riegel, weil einer nicht reicht:

       `rec.pause()`        schneidet nichts mehr mit — und behält dabei
                            den Container-Header. Genau darauf baut die
                            v1290-Mechanik (`_fs.kopf`): nach `resume()`
                            ist der Blob weiter eine vollständige Datei.
       `track.enabled=false` schaltet das Signal selbst stumm. Ohne das
                            liefe die Pegelmessung weiter und der Ausschlag
                            würde anzeigen, dass zugehört wird.

     Der Strom bleibt offen, der Dialogzustand bleibt, `_fs.rest` bleibt.
     Nach dem Weiter geht es an derselben Frage weiter — kein neuer
     Berechtigungsdialog, kein verlorener Satzanfang.

     DREI STELLEN MUSSTEN MIT, sonst hebt sich die Pause von selbst auf:
     `_fsHoeren` (30 Aufrufstellen im Ablauf), die Uhr darin, und vor
     allem der Wiederanlauf-Wächter aus v1121 — der hätte nach drei
     Sekunden wieder angeworfen, und der Knopf hätte ausgesehen, als
     hätte er gewirkt. */
  function _fsAngehalten() { return !!_fs.pause; }

  function _fsPause() {
    if (_fs.pause) return;
    _fs.pause = true;
    _fsStopHoeren();
    try { if (_fs.rec && _fs.rec.state === 'recording') _fs.rec.pause(); } catch (e) {}
    try { (_fs.stream ? _fs.stream.getAudioTracks() : []).forEach(function (t) { t.enabled = false; }); } catch (e) {}
    try { _fsPegelZeigen(0); } catch (e) {}
    _fsMikroKasten(false, 'Angehalten — ich höre gerade nicht zu.',
      _fs.rest ? 'Dein Satzanfang ist gemerkt. Nimm dir Zeit.'
               : 'Nimm dir Zeit. Mit „Weiter" geht es an derselben Frage weiter.');
    _fsPauseKnopf();
  }

  function _fsWeiter() {
    if (!_fs.pause) return;
    _fs.pause = false;
    try { (_fs.stream ? _fs.stream.getAudioTracks() : []).forEach(function (t) { t.enabled = true; }); } catch (e) {}
    try { if (_fs.rec && _fs.rec.state === 'paused') _fs.rec.resume(); } catch (e) {}
    _fsPauseKnopf();
    /* Der Recorder hat waehrend der Pause nichts geschrieben; der laufende
       Abschnitt beginnt deshalb hier neu — der Kopf gilt weiter. */
    _fsHoeren(true);
  }

  function _fsPauseUm() { if (_fs.pause) _fsWeiter(); else _fsPause(); }

  /* Der Knopf sagt, was er TUT, nicht wo er steht. */
  function _fsPauseKnopf() {
    var b = $('vi-rf-halt');
    if (!b) return;
    var p = !!_fs.pause;
    b.textContent = p ? '▶  Weiter' : '❚❚  Anhalten';
    b.setAttribute('title', p ? 'Wieder zuhören' : 'Mikrofon anhalten — der Dialog bleibt stehen');
    b.classList.toggle('an', p);
    var k = $('vi-rf-mikro');
    if (k) {
      k.classList.toggle('halt', p);
      /* „taub" heisst „Freisprechen ist aus" und blendet den Kasten ab.
         Angehalten ist etwas anderes — der Kasten wartet, er ist nicht
         weg. _fsMikroKasten(false, …) setzt taub; hier wird es fuer den
         Pausenfall wieder abgenommen. */
      if (p) k.classList.remove('taub');
    }
  }

  /* Spricht der Nutzer gerade? Dann darf die naechste Frage warten. */
  function _fsSprichtGerade() { return _fs.an && !_fs.pause && (_fs.phase === 'spricht'); }

  /* v1290 · Endet der Satz offen, ist er nicht zu Ende.
     „Oh, das Objekt steht in" — da kommt noch was. Ein Co-Pilot, der
     darauf mit „daraus konnte ich nichts entnehmen" antwortet, hat recht
     und hilft trotzdem nicht. */
  var FS_OFFEN_ENDE = new RegExp(
    '\\b(' +
    'in|im|an|am|auf|bei|beim|von|vom|zu|zum|zur|mit|nach|ueber|über|unter|fuer|für|' +
    'und|oder|aber|dass|weil|wenn|also|dann|noch|etwa|circa|ca|rund|' +
    'der|die|das|den|dem|des|ein|eine|einen|einem|einer|' +
    'ist|sind|war|waren|hat|habe|haben|wird|werden|steht|liegt|kostet|betraegt|beträgt|' +
    'ungefaehr|ungefähr|so|ganz|sehr|mehr|weniger|etwas' +
    ')\\s*$', 'i');
  function _fsOffenesEnde(t) {
    var s = String(t || '').trim().replace(/[.,;!?…]+$/, '').trim();
    if (!s) return false;
    if (s.split(/\s+/).length < 2) return false;   /* ein Wort ist eine Antwort */
    return FS_OFFEN_ENDE.test(s);
  }

  function _fsAbschnittFertig() {
    if (_fs.uhr) { clearInterval(_fs.uhr); _fs.uhr = null; }
    _fs.phase = '';
    if (!_fs.rec || _fs.rec.state !== 'recording') return;
    /* v1290: Was kuerzer ist als ein Wort, war ein Geraeusch. Kein Aufruf,
       keine Fehlermeldung, einfach weiter zuhoeren. */
    if (_fs.sprechMs < FS_MIN_SPRECH_MS) { _fsHoeren(true); return; }
    var eintrag = _rf && _rf.offen[_rf.i];
    /* v2956 · gesprochene Sekunden fuer das Co-Pilot-Tageslimit (routes/ai.js extract-voice);
       jetzt merken - _fsHoeren() stellt die Uhr gleich zurueck */
    var _dauerS = Math.round((_fs.sprechMs || 0) / 1000);

    /* v1290: Geschnitten wird mit requestData(), NICHT mit stop(). Der
       Recorder laeuft weiter — damit bleibt der Kopf gueltig und der
       Nutzer kann sofort nachschieben. */
    var fertig = function () {
      var stuecke = _fs.kopf ? [_fs.kopf].concat(_fs.chunks) : _fs.chunks.slice();
      var blob = new Blob(stuecke, { type: (_fs.rec && _fs.rec.mimeType) || 'audio/webm' });
      _fs.chunks = [];
      /* Sofort wieder lauschen: wer nachschieben will, soll nicht warten. */
      _fsHoeren(true);
      if (!_rf || !eintrag || _rf.offen[_rf.i] !== eintrag) return;
      if (blob && blob.size > FS_MAX_BYTES) {
        try { console.warn('[voice] Abschnitt zu gross:', blob.size, 'Bytes - verworfen'); } catch (e) {}
        _rfBlase('co', 'Das war zu lang für eine Antwort — sag es bitte kürzer.');
        return;
      }
      if (!blob || blob.size < 1200) {   /* nichts Verwertbares im Puffer */
        try { console.warn('[voice] Abschnitt zu klein:', blob && blob.size); } catch (e) {}
        return;
      }
      _fs.laeuft++;
      _rfMelden('', true);
      blobToB64(blob).then(function (b64) {
        return Auth.apiCall('/ai/extract-voice', {
          method: 'POST',
          body: { audio: b64, mime: blob.type, catalog: _rfKatalog(eintrag, _rf.catalog), kontext: _rfKontext(), dauer_s: _dauerS }
        });
      }).then(function (r) {
        _fs.laeuft--;
        if (!_rf || _rf.offen[_rf.i] !== eintrag) {
          /* v1440: die Frage ist weiter - die Antwort gehoert zur alten. Bisher
             blieb dabei das "einen Moment ..." stehen und der halbe Satz der
             alten Frage haengte sich an die naechste Antwort. */
          _fs.rest = '';
          if (_fs.laeuft === 0) { try { _rfDenkt(false); } catch (eD) {} }
          return;
        }
        var txt = (r && r.transcript) ? String(r.transcript).trim() : '';
        /* v1290: Der gemerkte Satzanfang wird vorangestellt. */
        if (_fs.rest) { txt = (_fs.rest + ' ' + txt).replace(/\s+/g, ' ').trim(); _fs.rest = ''; }
        if (txt) {
          try { console.log('[voice-import] Freisprech-Antwort:', txt); } catch (x) {}
          _rfDenkt(false);
          /* ═══ v1306 · Warten hat eine Grenze ═══════════════════════════
             Marcels Bild `design/mockups/sanierung.png`: zweimal
             hintereinander nur „Ich höre weiter zu — sag den Rest." Der
             Satz endete jedes Mal so, dass `_fsOffenesEnde` ihn für
             angefangen hielt — und es gab keine Obergrenze. Wer in diese
             Schleife gerät, kommt allein nicht mehr heraus: jeder
             Nachschlag verlängert den Satz und endet wieder offen.

             Zweimal warten ist Geduld, dreimal ist Sturheit. Nach dem
             zweiten Nachschub wird ausgewertet, wie der Satz auch endet —
             im Zweifel versteht das Modell einen Satz zu viel, und das
             ist allemal besser, als den Sprecher hängen zu lassen. */
          if (_fsOffenesEnde(txt) && (_fs.warten || 0) < 2) {
            _fs.warten = (_fs.warten || 0) + 1;
            _fs.rest = txt;
            _rfBlase('ich', escH(txt) + ' <span style="opacity:.5">…</span>');
            _rfBlase('co', '<span style="opacity:.75">Ich höre weiter zu — sag den Rest.</span>');
            _fsHoeren(true);
            return;
          }
          _fs.warten = 0;
          if (_rfVorabErkennen(txt, true)) return;
          _rfBlase('ich', escH(txt));   /* v1276c: was verstanden wurde, steht da */
        }
        _rfUebernehmen(r && r.fields, true, txt);
      }).catch(function (err) {
        _fs.laeuft--;
        _rfDenkt(false);
        _rfBlase('co', _fsFehlerText(err));
        _fsHoeren(true);
      });
    };
    try {
      _fs.rec.onstop = null;
      var einmal = false;
      var alt = _fs.rec.ondataavailable;
      _fs.rec.ondataavailable = function (ev) {
        alt(ev);
        if (einmal) return;
        einmal = true;
        _fs.rec.ondataavailable = alt;
        setTimeout(fertig, 0);
      };
      _fs.rec.requestData();
    } catch (e) { fertig(); }
  }

  /* v1290 · Eine rohe API-Antwort gehoert nicht in einen Chat.
     Im Bild sprechlauf3.png steht woertlich:
       „Transkription fehlgeschlagen (HTTP 400): { "error": { "message":
        "Audio file might be corrupted or unsupported", "type":
        "invalid_request_error", "param": "file", ... } }"
     Das ist ein Protokolleintrag, keine Auskunft. Der Nutzer erfaehrt
     daraus nicht, was er tun soll — und dass er es einfach nochmal sagen
     kann, steht nirgends. Die Einzelheiten bleiben in der Konsole. */
  function _fsFehlerText(err) {
    var roh = (err && (err.message || err.error)) || '';
    try { console.warn('[voice] Freisprechen:', roh, err); } catch (e) {}
    if (/corrupt|unsupported|invalid_value|invalid_request/i.test(roh)) {
      return 'Die Aufnahme kam nicht sauber an — <b>sag es einfach nochmal</b>, ich höre schon zu.';
    }
    if (/timeout|nicht erreichbar|network/i.test(roh)) {
      return 'Die Verbindung hat gehakt — <b>sag es nochmal</b>, ich höre zu.';
    }
    if (/413|zu lang|zu gross|zu groß/i.test(roh)) {
      return 'Das war zu lang für eine Antwort — sag es bitte kürzer.';
    }
    return 'Das habe ich nicht verstanden — <b>sag es nochmal</b> oder tippe es.';
  }


  /* Was verstanden wurde, sichtbar machen - eine Antwort, die stumm
     verschwindet, lässt einen ratlos zurück. */
  function _fsGesagt(text) {
    var e = $('vi-rf-gesagt');
    if (e) e.textContent = '„' + String(text).slice(0, 160) + '"';
  }
  /* v1277 · Der Pegel, der sich bewegt.
     „Hoert er mich?" ist die einzige Frage, die ein Sprecher wirklich hat.
     Ein Ausschlag beantwortet sie ohne ein Wort - deutlicher als jeder
     Hinweistext, den man beim Sprechen ohnehin nicht liest.
     Acht Balken, in der Mitte am hoechsten, wie es ein Pegel eben tut. */
  function _fsPegelZeigen(p) {
    var host = $('vi-rf-pegel'); if (!host) return;
    var balken = host.children, n = balken.length;
    var voll = Math.max(0, Math.min(1, p / Math.max(0.06, _fs.schwelle * 6)));
    for (var i = 0; i < n; i++) {
      var mitte = 1 - Math.abs((i - (n - 1) / 2)) / ((n - 1) / 2);   /* 0 aussen, 1 mittig */
      var h = 3 + Math.round(voll * (5 + mitte * 18));
      balken[i].style.height = h + 'px';
      balken[i].style.opacity = (0.3 + voll * 0.7).toFixed(2);
    }
    var kasten = $('vi-rf-mikro');
    if (kasten) kasten.classList.toggle('hoert', p > _fs.schwelle);
  }

  function _fsMikroKasten(an, text, unter) {
    var k = $('vi-rf-mikro');
    if (k) k.classList.toggle('taub', !an);
    if (text) _fsHinweis(text);
    var s = $('vi-rf-mikro-sub');
    if (s && unter !== undefined) s.textContent = unter;
  }

  function _fsHinweis(text) {
    var e = $('vi-rf-lausch');
    if (e) e.textContent = text;
  }

  /* ═══════════════════════════════════════════════════════════════════
     v1276 · DER DIALOG — Chat-Verlauf, Freisprechen, alle Felder
     ═══════════════════════════════════════════════════════════════════
     Marcels drei Befunde nach dem ersten Durchlauf:

     1. „Man muss jedes Mal auf Sprechen klicken." Ein Gespräch, in dem man
        vor jeder Antwort einen Knopf drückt, ist kein Gespräch - es ist
        ein Formular mit Umweg. Das Mikrofon bleibt jetzt an; das Ende
        einer Antwort erkennt eine Pegelmessung, kein Klick.
     2. „Kannst du Variante A umsetzen aus der Demo." Die Demo zeigte einen
        CHAT-Verlauf mit Blasen, die Umsetzung war eine Fragekarte, die
        sich selbst überschreibt. Jetzt bleibt stehen, was gesagt wurde -
        beim Freisprechen ist genau das der Beweis, dass richtig verstanden
        wurde.
     3. „Wir haben irgendwie auch nur acht Felder drin." Stimmt. Jetzt
        18 Blöcke über alle 31 Katalogfelder (siehe RFRAGEN).

     Der Ablauf ist in beiden Wegen derselbe: nach dem freien Diktat als
     Lückenfüller (höchstens drei Fragen, nach `rang` sortiert), im
  /* ═══ v1280 · Weniger Fragen, mehr Zusammenhang ════════════════════════
     Marcels Wunsch: „ich würde mir wünschen, dass dieser Co-Pilot, der die
     Fragen stellt, ein paar mehr Sachen zusammennimmt … zum Beispiel Zins,
  /* ═══ v1286 · Zwei, drei Stichwörter auf einmal ════════════════════════
     Marcels Wunsch: „Baujahr und Kaufpreis, sowas könnte man jetzt auch
     zusammen abfragen, sodass man immer so zwei, drei Keywords gleichzeitig
     abfragt."

     Aus 13 Blöcken werden 10. Zusammengelegt wird, was man in EINEM Satz
     sagt: „Baujahr 1965, kostet 200.000" ist ein Satz, keine zwei Fragen.
     Objektart wandert zur Größe („Was für ein Objekt, wie groß?").

     ZWEI ORDNUNGEN, ein Grund: der geführte Weg fragt in der Reihenfolge,
     in der ein Mensch erzählt. Die Rückfragen nach einem freien Diktat
     sortieren nach `rang` — dort zählt das Gewicht für die Rechnung, weil
     nur drei Fragen gestellt werden. */
  /* ═══════════════════════════════════════════════════════════════════
     v1288 · DIE ETAPPEN — aus einer Fragenliste wird ein Sprechlauf
     ═══════════════════════════════════════════════════════════════════
     Marcels Plan vom 10.09.2026: „Im Sprachlauf könnte erst mal sein, dass
     wir die Standardfelder abfragen, dass wir dann einen Deal-Score
     bekommen und einen Deal-Score 2 … dass wir im Deal-Score schon mal
     sagen: okay, wohin geht die Reise, lohnt sich das, lohnt sich das
     nicht."

     Bis v1287 war der Dialog EINE flache Liste: elf Fragen, danach die
     Tabelle. Wer bei Frage 7 war, wusste nicht, wozu die Fragen 1-6 gut
     waren — es gab kein Zwischenergebnis, nur ein Ende.

     JETZT: fünf Etappen mit einem Halt dazwischen. Jeder Halt ist ein
     Ergebnis, das ohne die nächste Etappe schon etwas wert ist:

       1 Basis          Adresse, Objekt, Preis, Miete
       2 Geld           Finanzierung, Kaufnebenkosten   -> DEAL SCORE
       3 Lage & Zustand Lage, Zustand, Grundstück       -> DEAL SCORE 2
       4 Feinschliff    Bewirtschaftung, Entwicklung, Steuer
       5 Deine Sicht    These, Risiken
       6 Feinheiten     alle übrigen Felder (nur auf Wunsch)

     WARUM DIE REIHENFOLGE SO IST: der Deal Score braucht Kaufpreis,
     Miete, Nebenkosten und Finanzierung — mehr nicht. Das ist genau
     Etappe 1 + 2. Der Deal Score 2 braucht zusätzlich Lage, Zustand und
     Energie — Etappe 3. Alles danach verfeinert, entscheidet aber nichts
     mehr. Wer nach Etappe 2 abbricht, hat trotzdem eine Antwort auf
     „lohnt sich das".

     `et` ist die Etappe, `rang` bleibt das Gewicht für die Rechnung.
     ZWEI ORDNUNGEN, ein Grund (seit v1286): der geführte Weg fragt nach
     Etappe und Erzähl-Logik, die Rückfragen nach einem freien Diktat
     sortieren nach `rang` — dort zählt das Gewicht, weil nur drei Fragen
     gestellt werden. */
  var ETAPPEN = [
    { nr: 1, name: 'Basis',          ziel: 'Objekt, Preis und Miete' },
    { nr: 2, name: 'Geld',           ziel: 'Finanzierung und Kaufnebenkosten' },
    { nr: 3, name: 'Lage & Zustand', ziel: 'wo es steht und wie es dasteht' },
    { nr: 4, name: 'Feinschliff',    ziel: 'Bewirtschaftung, Entwicklung, Steuer' },
    { nr: 5, name: 'Deine Sicht',    ziel: 'These und Risiken' },
    { nr: 6, name: 'Feinheiten',     ziel: 'alle übrigen Felder' },
    /* ═══ v1386 · DIE WERTERMITTLUNGS-SCHLEIFE ═══════════════════════════
       Marcels Wunsch: „wenn wir die Pro-Version haben, koennten wir auch
       nachfragen: Moechtest du vielleicht auch eine Wertermittlung haben?
       … eine Wertermittlung nach ImmoWertV und dann koennen wir uns die
       Daten dann auch holen, fragen dann auch in unseren Tabellen die
       Gutachterausschuesse ab … das waere dann nochmal ein Extra, also
       eine extra Schleife."

       GEMESSEN, warum es eine EIGENE Etappe braucht und kein Anhaengsel:
       Das Sachwertverfahren nach ImmoWertV braucht zwei Angaben, die im
       Formular stehen und die der Sprechlauf NIE gefragt hat —
       `standardstufe` (Gebaeudestandard nach Anlage 4) und
       `garagen_bgf_qm`. CrossCheckService liest beide (Z. 208 f., 239).
       Ohne sie rechnet das Verfahren am Standard vorbei oder gar nicht.

       Sie stehen deshalb NICHT in den Feinheiten: wer keine Wertermittlung
       will, soll nicht nach dem Gebaeudestandard nach Anlage 4 gefragt
       werden. Wer sie will, bekommt dafuer eine eigene, angekuendigte
       Runde — und am Ende den amtlichen Sachwertfaktor seines
       Gutachterausschusses aus unserem Register. */
    { nr: 7, name: 'Wertermittlung', ziel: 'Sachwertverfahren nach ImmoWertV', extra: true },
    /* v1608 · Eigene Etappe aus demselben Grund wie die Wertermittlung:
       wer keine kuerzere Restnutzungsdauer nachweisen will, soll nicht
       nach dem Zustand seiner Leitungssysteme gefragt werden. Wer sie
       will, bekommt dafuer eine angekuendigte Runde - und am Ende die
       Abschreibung, die ihm zusteht. */
    { nr: 8, name: 'Restnutzungsdauer', ziel: 'Modernisierungsgrad nach Anlage 2', extra: true }
  ];

  var RFRAGEN = [
    /* ── Etappe 1 · Basis ─────────────────────────────────────────────
       Was jede Rechnung braucht. Ohne diese vier Blöcke gibt es keinen
       Score, keine Marktpreisindikation und keinen Bodenrichtwert. */
    { et: 1, ids: ['plz', 'ort', 'str', 'hnr'],     rang: 5,
      frage: 'Wo steht das Objekt? Straße, Hausnummer, PLZ und Ort.' },
    /* v1437: 'einheiten' ist Kandidat — gefragt nur, wo die Art sie
       verlangt (MFH). 'zimmer' nur, wo es passt. Den Text baut _rfNachArt. */
    /* v1606 · 'etagen_ges' kam dazu. objektart-felder.js fuehrt es bei
       MFH, EFH, ZFH, DHH, RH und ETW unter `passt` - gefragt wurde es
       trotzdem nie, weil es in keinem Katalogeintrag stand. Der
       Restnutzungsdauer-Assistent braucht es (Schritt 1, Vollgeschosse);
       beim Demo-Mehrfamilienhaus stand dort am 24.09.2026 eine 1 statt
       einer 3, und ich musste sie von Hand nachtragen.

       _rfNachArt filtert es fuer Buero, Hotel und Garage selbst wieder
       heraus - die Maschinerie dafuer gibt es, sie bekam nur nie den
       Kandidaten. */
    { et: 1, ids: ['objart', 'wfl', 'zimmer', 'einheiten', 'etagen_ges'], rang: 3, nachArt: 1,
      frage: 'Was für ein Objekt ist es, und wie groß? Art, Wohnfläche, Zimmer.' },
    { et: 1, ids: ['baujahr', 'kp'],                rang: 1,
      frage: 'Baujahr und Kaufpreis?' },
    { et: 1, ids: ['nkm', 'ze'],                    rang: 2,
      frage: 'Was kommt monatlich rein? Kaltmiete und Zusatzeinnahmen wie Stellplatz.' },

    /* ── Etappe 2 · Geld ──────────────────────────────────────────────
       v1288: Die Kaufnebenkosten sind NEU im Dialog. Marcels Wort:
       „natürlich musst du auch Nebenkosten, natürlich musst du
       nachfragen. Wir können auch die Standards nehmen, da kann auch
       erst mal nach den Einstellungen fragen. Ansonsten kann man aber
       auch sagen 10 Prozent vom Kaufpreis oder Sonstiges."
       Bis v1287 rechnete der Zwischenstand still mit einer Vorbelegung,
       die niemand bestätigt hat — genau der Fehler aus v1273c, nur eine
       Etage tiefer. */
    { et: 2, ids: ['ek', 'd1z', 'd1t', 'd1_bindj'], rang: 4, vorbelegt: 1, profil: 'finanzierung',
      frage: 'Wie finanzierst du? Eigenkapital, Zinssatz, Tilgung und Zinsbindung.' },
    { et: 2, ids: ['makler_p', 'notar_p', 'gba_p', 'gest_p'], rang: 6, vorbelegt: 1, profil: 'nebenkosten',
      frage: 'Die Kaufnebenkosten — Makler, Notar, Grundbuch und Grunderwerbsteuer, jeweils in Prozent vom Kaufpreis.' },

    /* ── Etappe 3 · Lage & Zustand ────────────────────────────────────
       Was der Deal Score 2 zusätzlich braucht. `skalen` heisst: die
       Stufen stehen IN der Frage — wir bewerten danach, also soll der
       Nutzer sie kennen, statt Freitext zu raten (v1288, Backlog-Punkt 2).
       `abruf` heisst: das kann der Co-Pilot selbst holen. */
    /* v2159 · N62.11 — die Lageklasse. Steht eine Standardklasse im Profil,
       wird sie ANGEBOTEN (profil: 'lage'), nie still genommen. */
    { et: 3, ids: ['lageklasse'],                   rang: 12, skalen: 1, profil: 'lage',
      frage: 'In welcher Lageklasse siehst du das Objekt — A, B oder C?' },
    { et: 3, ids: ['makrolage', 'mikrolage'],       rang: 12, skalen: 1, abruf: 'lage',
      frage: 'Wie schätzt du die Lage ein — erst die Region, dann die Straße?' },
    { et: 3, ids: ['ds2_zustand', 'ds2_energie'],   rang: 12, skalen: 1, nachArt: 1,
      frage: 'Wie ist der Zustand der Wohnung, und was steht im Energieausweis?' },
    { et: 3, ids: ['san', 'moebl'],                 rang: 9,
      frage: 'Muss etwas saniert werden, und wird etwas mitverkauft — Küche, Möbel?' },
    { et: 3, ids: ['brw', 'gsfl', 'mea'],           rang: 11, abruf: 'brw', nachArt: 1,
      frage: 'Was weißt du zum Grundstück — Bodenrichtwert, Fläche, Miteigentumsanteil? Und: ist das Grundstück Erbbaurecht?',
      /* v1313 · Marcel: „den brauchst du nicht abfragen wenn man den
         abrufen kann. nur wenn man ihn nicht abruft." Der Bodenrichtwert
         ist die einzige Zahl im ganzen Lauf, die amtlich UND gratis zu
         holen ist. Danach zu fragen ist verschenkte Zeit — und die Antwort
         waere obendrein schlechter als der Abruf. Fläche und
         Miteigentumsanteil bleiben offen, die weiß nur der Nutzer. */
      frageWennAbruf: 'Wie groß ist das Grundstück, und wie hoch ist dein Miteigentumsanteil? Den Bodenrichtwert hole ich gleich amtlich. Und: ist das Grundstück Erbbaurecht?' },
    /* v1313 · Nur wenn Erbbaurecht bejaht wurde. An einem normalen Objekt
       waere das eine Frage ins Leere; an einem Erbbaurechts-Objekt sind es
       die beiden Zahlen, ohne die sich kein Abschlag rechnen laesst — und
       der bewegt schnell 15 bis 30 Prozent des Werts. */
    { et: 3, ids: ['erbbauzins', 'erb_restlz'],     rang: 10, nurWenn: 'erbpacht',
      frage: 'Zum Erbbaurecht brauche ich noch zwei Zahlen: wie hoch ist der Erbbauzins im Jahr, und wie lange läuft der Vertrag noch?' },

    /* ── Etappe 4 · Feinschliff ───────────────────────────────────────
       Verfeinert die Rechnung, entscheidet aber nichts mehr. */
    { et: 4, ids: ['hg_ul', 'hg_nul'],              rang: 8, vorbelegt: 1, profil: 'bewirtschaftung', nachArt: 1,
      /* v1617 · FRAGTE BIS HIERHER NACH DER SUMME ("das Hausgeld pro
         Jahr") und legte sie in `hg_ul` ab - dem Feld fuer den
         umlagefaehigen TEIL. calc.js addiert danach `hg_nul` dazu, der
         nicht umlagefaehige Anteil zaehlte also doppelt. Jetzt werden
         die beiden Teile getrennt gefragt. */
      frage: 'Wie teilt sich das Hausgeld im Jahr auf — welcher Teil ist auf den Mieter umlegbar, und welcher trägst du selbst?' },
    { et: 4, ids: ['mietstg', 'wertstg', 'leerstand'], rang: 14, vorbelegt: 1, profil: 'langfrist',
      frage: 'Womit rechnest du langfristig — Mietsteigerung, Wertsteigerung und Leerstand in Prozent?' },
    /* v1609 · Das Mietausfall-Risiko fehlte im Katalog, obwohl der
       Investor Deal Score es als eigenen KPI fuehrt (`mietausfall`,
       Kategorie Risiko). Gemessen am 25.09.2026: der Score kam auf
       11 von 24 KPIs, und dies war einer der leeren.

       `skalen: 1` gibt ihm Klick-Knoepfe - das Feld ist eine Auswahl
       mit fuenf Stufen, niemand soll "erhoeht" abtippen muessen. */
    { et: 4, ids: ['ds2_mietausfall'], rang: 13, skalen: 1,
      frage: 'Wie schätzt du das Mietausfall-Risiko ein? Bei mehreren Einheiten '
           + 'verteilt es sich — bei einer trifft ein Auszug voll.' },
    { et: 4, ids: ['ds2_bevoelkerung', 'ds2_nachfrage', 'ds2_wertsteigerung', 'ds2_entwicklung'],
      rang: 15, skalen: 1,
      frage: 'Wie entwickelt sich der Ort — Bevölkerung, Nachfrage, Wertsteigerung, Entwicklungsmöglichkeiten?' },
    /* v2430 · MIETERHOEHUNG UND ZIELBILD - freiwillig („kann, nicht muss“).
       `nurArt` trennt Objekt (ETW/EFH) und Wohnungsliste (MFH). */
    { et: 4, ids: ['zb_soll_qm', 'zb_ziel_qm', 'zb_ziel_wann'], rang: 15, nurArt: 'einzel',
      frage: 'Freiwillig: Siehst du Mietpotenzial? Was zahlt der Mieter nach einer normalen Mieterhöhung (Euro je m²), was wäre nach Umbau oder Neuvermietung drin, und wann? „Weiß ich nicht“ geht auch.' },
    /* v3720 · `dgIds`: mfh_wohnungen ist kein Formularfeld - ohne Feld galt der Block in JEDEM
       Detailgrad als sichtbar, Einsteiger und Fortgeschritten wurden nach Soll- und Zielmiete je
       Wohnung gefragt. Die Karte „Mieterhöhung und Zielbild“ ist seit v3710 Experte (Reiter Miete);
       der Block folgt ihrem Haken zb_aktiv, wie der Einzelblock darüber seinen zb_-Feldern. */
    { et: 4, ids: ['mfh_wohnungen'], dgIds: ['zb_aktiv'], rang: 15, nurArt: 'mfh',
      frage: 'Freiwillig, je Wohnung: Nummer oder Lage, Fläche, Ist-Kaltmiete, Soll-Miete nach normaler Erhöhung, Zielmiete nach Umbau (Euro je m²) und wann zuletzt erhöht wurde. „Weiß ich nicht“ geht auch.' },
    { et: 4, ids: ['kaufdat', 'wirtschaftlicher_uebergang'], rang: 10,
      frage: 'Wann wird gekauft, und ab wann gehören dir Mieten und Kosten?' },
    /* v1377b (C5): Das zu versteuernde Einkommen stand zwar in der
       Feldbeschreibung fuer das Extraktionsmodell, aber in keinem Block -
       es wurde nie gefragt. Jetzt ist es der zweite Weg zum Steuersatz:
       eines von beiden genuegt (`eins`). */
    { et: 4, ids: ['afa_satz', 'geb_ant', 'grenz', 'zve'], eins: ['grenz', 'zve'],
      rang: 16, vorbelegt: 1, profil: 'steuer',
      frage: 'Zur Steuer — AfA-Satz, Gebäudeanteil und dein Grenzsteuersatz. ' +
             'Wenn du den Satz nicht im Kopf hast: sag mir dein zu versteuerndes ' +
             'Einkommen, dann rechne ich ihn aus.' },


    /* ── Etappe 5 · Deine Sicht ───────────────────────────────────── */
    { et: 5, ids: ['thesis', 'risiken', 'notizen'], rang: 13,
      frage: 'Warum lohnt sich das Objekt für dich, was könnte schiefgehen, und was ist sonst wichtig?' }
  ];

  /* ═══ v1386 · DIE FRAGEN DER WERTERMITTLUNGS-SCHLEIFE ══════════════════
     Sie stehen BEWUSST NICHT in RFRAGEN. Dort wuerde `_rfLuecken` sie als
     gewoehnliche Luecken zaehlen und jedem stellen — auch dem, der nur
     wissen will, ob sich der Kauf rechnet. Der Gebaeudestandard nach
     Anlage 4 ImmoWertV ist keine Frage fuer den schnellen Weg.

     Angehaengt werden sie erst, wenn jemand die Schleife ausdruecklich
     will (`_rfWertStarten`) — dieselbe Technik wie bei den Feinheiten
     (`_rfTiefeStarten`, v1282). */
  var RFRAGEN_WERT = [
    { et: 7, ids: ['standardstufe'], rang: 4, wert: 1,
      frage: 'Wie ist das Gebäude ausgestattet? Die Normalherstellungskosten 2010 kennen '
           + 'fünf Standardstufen: 1 sehr einfach, 2 einfach, 3 Standard, 4 gehoben, '
           + '5 stark gehoben. Es geht um die Qualität der Ausstattung — nicht um den '
           + 'Zustand, der steckt im Modernisierungsgrad. Zur Orientierung: 2 heißt einfache '
           + 'Fenster, Einzelöfen oder alte Heizung, ein schlichtes Bad. 3 heißt Isolierglas, '
           + 'Zentralheizung, Bad mit Fliesen, Wanne oder Dusche. 4 heißt Dreifachglas, '
           + 'Fußbodenheizung, zweites Bad oder Gäste-WC, Parkett. Im Zweifel ist es die 3.' },  /* v3279 */
    { et: 7, ids: ['gsfl', 'brw'], rang: 3, wert: 1,
      frage: 'Wie groß ist das Grundstück, und welcher Bodenrichtwert gilt? '
           + 'Den Bodenrichtwert hole ich dir auch ab.' },
    { et: 7, ids: ['garagen', 'stellpl_aussen', 'garagen_bgf_qm'], rang: 8, wert: 1,
      frage: 'Wie viele Garagen und Stellplätze gehören dazu? Wenn du die Grundfläche '
           + 'der Garagen kennst, nimm sie mit — sie geht in den Sachwert ein.' },
    { et: 7, ids: ['modernis'], rang: 5, wert: 1,
      frage: 'Was wurde am Gebäude modernisiert? Daraus ergibt sich die Restnutzungsdauer '
           + 'nach Anlage 2 ImmoWertV.' }
  ];

  /* ═══ v1862 · DIE EINGABETIEFE IM GEFÜHRTEN WEG ═══════════════════════
     Gemessen am 04.10.2026: der Reiter Objekt kennt seit v1854 drei
     Eingabetiefen (Einfach / Mittel / Ausgiebig = Stufe 1/2/3), und die
     Pflichtstaffel dazu steht in objekt-reiter.js (pflichtFuer). Die
     geführte Eingabe kannte sie NICHT: sie fragte ihre 18 Blöcke, dann
     „vier weitere Fragen" einer eigenen Wertermittlungs-Schleife — und
     danach meldete der Pre-Flight-Schritt „Stufe 3: Angaben fehlen —
     siehe Reiter Objekt". BGF, NHK-Typ, Nutzungsart, Miteigentumsanteil,
     Standardstufe: kein Block fragte sie.

     Die Blöcke hier sind KEINE zweite Pflichtliste. Welche Felder die
     Stufe braucht, sagt allein pflichtFuer(); hier steht nur, WIE man
     danach fragt. Ein Feld, das dort nicht steht, wird hier nicht gefragt
     — und ein Feld, das dort steht und hier keinen Block hat, fällt
     später im Reiter Objekt als rot auf (Wächter, kein Ersatz). */
  var RFRAGEN_STUFE = [
    { et: 7, ids: ['standardstufe'], rang: 1, stufe: 2, skalen: 1,
      frage: 'Wie ist das Gebäude ausgestattet? Die Normalherstellungskosten 2010 kennen '
           + 'fünf Standardstufen: 1 sehr einfach, 2 einfach, 3 Standard, 4 gehoben, '
           + '5 stark gehoben. Es geht um die Qualität der Ausstattung — nicht um den '
           + 'Zustand, der steckt im Modernisierungsgrad. Zur Orientierung: 2 heißt einfache '
           + 'Fenster, Einzelöfen oder alte Heizung, ein schlichtes Bad. 3 heißt Isolierglas, '
           + 'Zentralheizung, Bad mit Fliesen, Wanne oder Dusche. 4 heißt Dreifachglas, '
           + 'Fußbodenheizung, zweites Bad oder Gäste-WC, Parkett. Im Zweifel ist es die 3.' },  /* v3279 */
    { et: 7, ids: ['etage'], rang: 2, stufe: 2,
      frage: 'In welchem Stockwerk liegt die Wohnung? Erdgeschoss ist 0.' },
    { et: 7, ids: ['nutzungsart'], rang: 3, stufe: 3, skalen: 1,
      frage: 'Wird das Objekt vermietet oder selbst genutzt? '
           + 'Davon hängt ab, wie der Ertragswert gerechnet wird.' },
    { et: 7, ids: ['gsfl', 'brw'], rang: 4, stufe: 3,
      frage: 'Wie groß ist das Grundstück, und welcher Bodenrichtwert gilt? '
           + 'Den Bodenrichtwert hole ich dir auch ab.' },
    { et: 7, ids: ['mea'], rang: 5, stufe: 3,
      frage: 'Wie hoch ist der Miteigentumsanteil der Wohnung in Prozent — zum Beispiel 8,7? '
           + 'Ohne ihn gibt es keinen Bodenwert.' },
    { et: 7, ids: ['bgf'], rang: 6, stufe: 3,
      frage: 'Wie groß ist die Bruttogrundfläche in Quadratmetern? Der Sachwert rechnet '
           + 'damit — bei Wohnungen nicht mit der Wohnfläche.' },
    { et: 7, ids: ['nhk_haus', 'nhk_geschosse', 'nhk_dach'], rang: 7, stufe: 3, skalen: 1,
      frage: 'Für die Normalherstellungskosten: Welche Hausform, wie viele Geschosse, '
           + 'und wie ist das Dach ausgeführt?' },
    { et: 7, ids: ['garagen_bgf_qm', 'garagen_stufe'], rang: 8, stufe: 3,
      frage: 'Zu den Garagen: Grundfläche in Quadratmetern und Standardstufe?' }
  ];
  function _rfZiel() {
    try {
      var R = window.DealPilotObjektReiter;
      var z = window.DpDetailgrad ? DpDetailgrad.stufe() : 1;   /* v3073: Detailgrad = Stufe */
      return (z >= 1 && z <= 3) ? z : 1;
    } catch (e) { return 1; }
  }
  /* Die Blöcke, die für Stufe z noch offen sind — Art und Garagen aus dem
     Gespräch, nicht aus dem Formular (dort stehen sie erst nach der
     Übernahme). `ausser`: Felder, die ein anderer Block schon fragt. */
  function _rfStufeBloecke(z, ausser) {
    var R = window.DealPilotObjektReiter;
    if (!R || typeof R.pflichtFuer !== 'function' || !_rf) return [];
    var fields = _rf.data.fields || {};
    var pflicht;
    try { pflicht = R.pflichtFuer(z, _rfArt(fields), _rfFeld('garagen')); } catch (e) { return []; }
    var da = {}; (ausser || []).forEach(function (id) { da[id] = 1; });
    var out = [];
    RFRAGEN_STUFE.forEach(function (e) {
      if (e.stufe > z) return;
      var ids = e.ids.filter(function (id) { return pflicht.indexOf(id) >= 0 && !da[id]; });
      if (!ids.length) return;
      var k = {}; Object.keys(e).forEach(function (s) { k[s] = e[s]; });
      k.ids = ids;
      if (!_rfFehlt(k, fields)) return;
      ids.forEach(function (id) { da[id] = 1; });
      out.push(k);
    });
    return out;
  }
  function _rfStufeStarten() {
    if (!_rf || _rf.stufeAn) return false;
    var z = _rfZiel();
    if (z < 2) return false;
    var neu = _rfStufeBloecke(z);
    if (!neu.length) return false;
    _rf.stufeAn = 1;
    _rfBlase('co', '<b>Detailgrad ' + (z >= 3 ? 'Experte' : 'Fortgeschritten') + '.</b><br>'
      + '<span style="opacity:.8">Dafür brauche ich noch ' + neu.length
      + (neu.length === 1 ? ' Angabe' : ' Angaben') + ' — '
      + (z >= 3 ? 'ohne sie rechnet der Sach- und Ertragswert nicht zu Ende.'
                : 'sie gehören zur erweiterten Marktpreisindikation.') + '</span>');
    _rfKatalogErgaenzen(neu);
    _rf.offen = _rf.offen.concat(_rfAufKatalog(neu, _rf.catalog));
    _rfStandZeichnen();
    _rfFrage();
    return true;
  }
  /* EIN Sammler für jeden Abruf aus dem Dialog: das ganze Formular (wie
     die Karte, DealPilotMB.inputs — mit den 50 Feldern der Wertermittlung),
     darüber das, was in diesem Gespräch gesagt wurde. Vorher hatten
     Marktpreisindikation und Wertermittlung je eine eigene Handliste,
     und BGF, Standardstufe, NHK-Typ reisten nie mit. */
  function _rfObjektVoll(basis) {
    var obj = {};
    try { if (window.DealPilotMB && typeof DealPilotMB.inputs === 'function') obj = DealPilotMB.inputs() || {}; } catch (e) { obj = {}; }
    Object.keys(basis || {}).forEach(function (k) {
      var v = basis[k]; if (v !== null && v !== undefined && v !== '') obj[k] = v;
    });
    var f = (_rf && _rf.data && _rf.data.fields) || {};
    Object.keys(f).forEach(function (k) {
      var v = f[k];
      if (v === null || v === undefined || v === '' || /^_/.test(k)) return;
      obj[k] = v;
    });
    if (obj.objart && !obj.objektart) obj.objektart = obj.objart;
    try {
      var OA = window.DealPilotObjektart, art = String(obj.objart || '').toUpperCase();
      if (OA && OA.passt) Object.keys(obj).forEach(function (id) { if (OA.passt(art, id) === false) delete obj[id]; });
    } catch (e) {}
    return obj;
  }
  /* Die Wertermittlungs-Schleife bucht die Stufe, die sie verspricht:
     Sach- und Ertragswert gibt es nur in Stufe 3 (wev). Bis v1861 stand
     hier wert_stufe 2 — versprochen Stufe 3, geliefert „nicht im Umfang". */
  function _rfWertStufe() { var kg = _rfKontingent(); return (kg && kg.wev > 0) ? 3 : 2; }

  /* ═══ v1608 · DIE RESTNUTZUNGSDAUER-STRECKE ═════════════════════════
     Marcel: "wir koennen ja fragen ob die rnd strecke abgefragt werden
     soll. wenn ja werden die fragen gestellt. am besten auch wieder mit
     pillen zum klicken oder per sprache der kunde muss ja wissen was er
     sagen muss"

     WARUM SIE SICH LOHNT: Die Restnutzungsdauer steuert die
     Abschreibung. Am Demo-Mehrfamilienhaus waren das 30.552 EUR im
     Jahr - der Unterschied zwischen dem pauschalen Regelfall (50 Jahre,
     2 %) und der nachgewiesenen Dauer (14 Jahre, 7,14 %).

     WARUM ZWEI FRAGEN UND NICHT EINE: acht Auswahlfelder in einer Frage
     ergeben auf dem Telefon eine Wand aus Knoepfen. Geteilt wird nach
     der Sache, nicht nach der Zahl - erst die Huelle (Dach, Fenster,
     Daemmung: zusammen 10 der 20 Punkte), dann Technik und Innenausbau.

     `skalen: 1` ist der Schalter fuer die Klick-Knoepfe: _rfSkalen baut
     sie aus den <option>s der echten Felder. Sprechen geht weiter - wer
     "vor zehn Jahren" sagt, wird verstanden wie bisher. Und sind alle
     Felder einer Frage gewaehlt, laeuft der Lauf von selbst weiter. */
  var RFRAGEN_RND = [
    { et: 8, ids: ['mod_dach', 'mod_fenster', 'mod_aussenwand'], rang: 5, rnd: 1, skalen: 1,
      frage: 'Fangen wir mit der Hülle an: Wann wurden Dach, Fenster und die '
           + 'Wärmedämmung der Außenwände zuletzt erneuert? Wenn nie, sag ruhig nie — '
           + 'das ist auch eine Antwort.' },
    { et: 8, ids: ['mod_heizung', 'mod_leitungen', 'mod_baeder', 'mod_innenausbau', 'mod_grundriss'],
      rang: 6, rnd: 1, skalen: 1,
      frage: 'Und innen: Heizung, Leitungen, Bäder, Innenausbau — und ob der Grundriss '
           + 'wesentlich geändert wurde.' }
  ];

  /* ═══════════════════════════════════════════════════════════════════
     v1378 (C2) · WOZU DIE ANGABE GEBRAUCHT WIRD
     ═══════════════════════════════════════════════════════════════════
     Der Lernmodus zeigt diesen Satz unter jeder Frage. Er beantwortet
     nicht "was soll ich eintragen" - das steht in der Frage -, sondern
     "warum will er das wissen".

     DER UNTERSCHIED ZU EINEM HILFETEXT: hier steht, was die Angabe in
     DIESER Software bewirkt - welche Kennzahl sie traegt, welche Rechnung
     ohne sie nicht laeuft. Eine Lexikondefinition kann jeder nachschlagen;
     dass ohne das nicht umlagefaehige Hausgeld der Cashflow zu gut
     aussieht, steht nirgends sonst.

     Der Schluessel ist die ERSTE Feld-Id des Blocks. Bloecke ohne Eintrag
     zeigen im Lernmodus einfach nichts - besser als ein Fuellsatz. */
  var RF_WOZU = {
    plz: 'Die Adresse ist der Schlüssel zu allem Amtlichen: Bodenrichtwert aus BORIS, ' +
         'Grunderwerbsteuersatz des Landes, Miet- und Kaufpreisniveau der Lage. ' +
         'Ohne Hausnummer trifft der Bodenrichtwert nur das Ortszentrum.',
    objart: 'Die Wohnfläche ist der Nenner fast jeder Vergleichszahl — Preis je m², ' +
            'Miete je m², Sachwert. Die Objektart entscheidet, welche Verfahren ' +
            'überhaupt rechnen: eine Eigentumswohnung ohne Miteigentumsanteil ' +
            'bekommt keinen eigenen Bodenwert.',
    baujahr: 'Das Baujahr steuert die AfA (2, 2,5 oder bei Fertigstellung ab 2023 3 Prozent), die Restnutzungsdauer ' +
             'im Sachwert und die Erwartung an Zustand und Energie. Der Kaufpreis ist ' +
             'die Basis der Kaufnebenkosten und der Nenner jeder Rendite.',
    nkm: 'Die Kaltmiete trägt die Mietrendite, den Cashflow und über den DSCR die ' +
         'Frage, ob sich das Objekt selbst trägt. Zusatzeinnahmen wie Stellplätze ' +
         'zählen mit — sie gehören zum Rohertrag, auch wenn sie klein wirken.',
    ek: 'Eigenkapital und Zins entscheiden über den Hebel: dieselbe Wohnung ist mit ' +
        '20 Prozent Eigenkapital eine andere Investition als mit 40. Die Zinsbindung ' +
        'sagt, wie lange die Rechnung sicher ist — danach beginnt das ' +
        'Zinsänderungsrisiko.',
    makler_p: 'Die Kaufnebenkosten sind echtes Geld, das nie in der Immobilie landet. ' +
              'Sie erhöhen die Investition, nicht den Wert — deshalb drücken sie jede ' +
              'Rendite. Die Grunderwerbsteuer ist Landesrecht und liegt zwischen ' +
              '3,5 und 6,5 Prozent.',
    makrolage: 'Die Lage geht in den Investor Deal Score ein und ist das, was sich ' +
               'später NICHT ändern lässt. Region und Straße getrennt, weil beides ' +
               'auseinanderfallen kann: gute Stadt, laute Straße.',
    ds2_zustand: 'Zustand und Energieausweis sagen, was an Investitionen noch kommt. ' +
                 'Eine Heizung von 1995 ist keine Sanierung von heute, aber eine von ' +
                 'übermorgen — und die Energieklasse wirkt auf Mieterwartung und ' +
                 'Wiederverkauf.',
    san: 'Geplante Sanierungen gehören in die Investitionssumme, nicht in die ' +
         'laufenden Kosten — sonst sieht der Cashflow im ersten Jahr zu schlecht und ' +
         'die Rendite zu gut aus. Mitverkauftes Inventar kann die ' +
         'Bemessungsgrundlage der Grunderwerbsteuer senken.',
    brw: 'Der Bodenrichtwert trennt Grund und Gebäude. Das ist zweimal wichtig: für ' +
         'den Sachwert und für den Gebäudeanteil, denn nur der Gebäudeteil wird ' +
         'abgeschrieben. Den Wert hole ich amtlich aus BORIS, wenn du willst.',
    erbbauzins: 'Beim Erbbaurecht kaufst du das Gebäude, nicht den Boden. Der ' +
                'Erbbauzins läuft wie eine zweite Miete mit, und die Restlaufzeit ' +
                'entscheidet, ob eine Bank überhaupt finanziert.',
    hg_ul: 'Nur der NICHT umlagefähige Teil des Hausgelds trifft dich — der Rest geht ' +
           'an den Mieter weiter. Wer das Hausgeld komplett als Kosten rechnet, macht ' +
           'sein Objekt schlechter, als es ist; wer es ganz weglässt, besser.',
    mietstg: 'Diese drei Prozentsätze bestimmen die Prognose über die Haltedauer. Sie ' +
             'sind Annahmen, keine Tatsachen — deshalb siehst du in der Übersicht, ' +
             'mit welchen gerechnet wurde. Leerstand ist der ehrlichste Posten: er ' +
             'kommt, die Frage ist nur wann.',
    ds2_bevoelkerung: 'Das ist die Zukunft des Ortes, nicht des Objekts: zieht die ' +
                      'Bevölkerung hin oder weg, ist die Nachfrage da, kommt ' +
                      'Entwicklung. Vier Einschätzungen für den Investor Deal Score, ' +
                      'die ich dir auch aus einer Marktpreisindikation holen kann.',
    kaufdat: 'Das Kaufdatum startet die AfA und die Spekulationsfrist von zehn Jahren. ' +
             'Der wirtschaftliche Übergang ist der Tag, ab dem dir Mieten und Kosten ' +
             'gehören — er liegt oft Wochen nach der Beurkundung.',
    afa_satz: 'Die Steuer entscheidet über den Cashflow nach Steuern, und der ist der, ' +
              'der auf deinem Konto ankommt. Der Gebäudeanteil ist die ' +
              'Bemessungsgrundlage der AfA — Grund und Boden wird nicht abgeschrieben. ' +
              'Der Grenzsteuersatz sagt, was der nächste Euro kostet, nicht der ' +
              'Durchschnitt.',
    thesis: 'Das rechnet nichts — und ist trotzdem das Wichtigste. In zwei Jahren ' +
            'weißt du nicht mehr, warum dieses Objekt und kein anderes. Die Risiken ' +
            'aufzuschreiben schützt außerdem davor, sie später wegzurechnen.'
  };

  function _rfWozu(e) {
    if (!e || !e.ids || !e.ids.length) return '';
    return RF_WOZU[e.ids[0]] || '';
  }

  var RF_MAX = 3;

  var _rf = null;   /* { offen:[], i:0, data:{}, catalog:[], OA:{}, alle:bool } */

  function _rfFehlt(eintrag, fields) {
    /* ═══ v1313 · Ein Block, der an einer Bedingung haengt ═════════════
       `nurWenn` nennt die Id einer Checkbox. Steht sie nicht, gibt es
       nichts zu fragen — der Erbbauzins ist keine Luecke an einem
       Objekt ohne Erbbaurecht, sondern eine sinnlose Frage.

       Gelesen wird BEIDES: das Haekchen im Formular und das, was im
       laufenden Gespraech gesagt wurde. Waehrend des Sprechlaufs steht
       der Wert noch in `fields`; ins Formular kommt er erst mit der
       Uebernahme am Ende. Nur das Formular zu lesen hiesse: die
       Nachfrage kommt eine Runde zu spaet oder gar nicht. */
    /* v2430 · `nurArt`: 'mfh' nur bei Objektarten mit Einheiten, 'einzel' sonst. */
    if (eintrag.nurArt) {
      var _mit = false;
      try { _mit = !!(window.DpMfhEinheiten && DpMfhEinheiten.artMitEinheiten && DpMfhEinheiten.artMitEinheiten(_rfArt(fields) || undefined)); } catch (eA) {}
      if ((eintrag.nurArt === 'mfh') !== _mit) return false;
    }
    if (eintrag.nurWenn) {
      var _cbEl = document.getElementById(eintrag.nurWenn);
      var _gesagt = fields ? fields[eintrag.nurWenn] : undefined;
      var _an = (_cbEl && _cbEl.checked) || _gesagt === true || _gesagt === 'true' || _gesagt === 1;
      if (!_an) return false;
    }
    for (var i = 0; i < eintrag.ids.length; i++) {
      var id = eintrag.ids[i];
      var gesagt = !!(fields && (id in fields) && fields[id] !== '' && fields[id] != null);
      /* v1273c · VORBELEGTE Felder zaehlen NICHT als Angabe.
         Gemessen am 09.09.2026: die Lueckenpruefung meldete nichts offen,
         obwohl weder Zins noch Tilgung gesagt worden waren - beide standen
         als Wert im Formular, gesetzt vom Investmentprofil (V63.76). Nach
         der urspruenglichen Regel „was im Formular steht, ist keine Luecke"
         galten sie als beantwortet, und die Rechnung haette stillschweigend
         mit einer Vorbelegung gerechnet, die niemand bestaetigt hat. */
      var da = eintrag.vorbelegt ? gesagt : (gesagt || fieldHasValue(id));
      /* ═══ v1377b (C5) · Zwei Wege zur selben Zahl ══════════════════════
         `eins` nennt Felder, von denen EINES genuegt. Gebraucht wird das
         beim Steuersatz: wer seinen Grenzsteuersatz kennt, nennt ihn; wer
         ihn nicht kennt, nennt sein zu versteuerndes Einkommen, und der
         Co-Pilot rechnet. Beides zu verlangen waere, nach derselben Zahl
         zweimal zu fragen. */
      if (!da && eintrag.eins && eintrag.eins.indexOf(id) >= 0) {
        for (var j = 0; j < eintrag.eins.length; j++) {
          var aid = eintrag.eins[j];
          if (aid === id) continue;
          var ag = !!(fields && (aid in fields) && fields[aid] !== '' && fields[aid] != null);
          if (eintrag.vorbelegt ? ag : (ag || fieldHasValue(aid))) { da = true; break; }
        }
      }
      if (!da) return true;   /* eine Luecke im Block genuegt */

    }
    return false;
  }

  /* v1276: Bei nur drei Fragen entscheidet die Reihenfolge, ob die
     wichtigste dabei ist. Deshalb hier nach `rang` (Gewicht fuer die
     Rechnung), nicht nach Listenreihenfolge (Erzaehl-Logik). */
  /* ═══ v1313 · Eine Frage, die den Abruf kennt ════════════════════════
     Ein Block wird ZUGESCHNITTEN, nicht gestrichen: der Bodenrichtwert
     faellt aus der Frage, Fläche und Miteigentumsanteil bleiben stehen.
     Den Block ganz zu streichen waere falsch — die beiden anderen Werte
     kann niemand abrufen.

     Der Zuschnitt passiert VOR der Lueckenpruefung. Danach waere es zu
     spaet: `_rfFehlt` haette `brw` schon als Luecke gezaehlt und den
     Block auch dann gestellt, wenn sonst nichts fehlt.

     Kopie statt Aenderung am Original — RFRAGEN ist eine Konstante, die
     ueber den ganzen Lauf gelesen wird. Wer sie in Ort aendert, aendert
     sie fuer jeden folgenden Durchgang mit. */
  function _rfZuschnitt(e) {
    if (e.abruf === 'brw' && e.frageWennAbruf && _rfBrwMoeglich()) {
      var k = {}; for (var s in e) { if (Object.prototype.hasOwnProperty.call(e, s)) k[s] = e[s]; }
      k._orig = e._orig || e;   /* v1437 */
      k.ids = e.ids.filter(function (id) { return id !== 'brw'; });
      k.frage = e.frageWennAbruf;
      return k;
    }
    return e;
  }

  /* ═══ v1437 · Backlog v22 Punkt 16 — DIE FRAGEN RICHTEN SICH NACH DER ART ══
     Gemessen: der Sprechlauf hatte KEINE Typlogik. Einem Mehrfamilienhaus
     wurden die Zimmer abgefragt (und an Sprengnetter geschickt), jedem Haus
     der Miteigentumsanteil — der in calc.js den Grundstuecksanteil kuerzt —,
     und die Wohneinheiten, die das MFH zwingend braucht, nie.

     Die Regel kommt aus objektart-felder.js (DealPilotObjektart.passt) —
     derselben Tabelle, die im Objekt-Tab Felder ein- und ausblendet. Keine
     dritte Typlogik.

     Die Art wird aus dem GESPRAECH gelesen (fields.objart), sonst aus dem
     Formular. Ist sie noch unbekannt, faellt jedes typabhaengige Feld aus
     dem Block und wird in der naechsten Runde gefragt, sobald die Art steht —
     lieber einmal mehr fragen als einem MFH seine Zimmer abverlangen.

     Kopie statt Aenderung (wie _rfZuschnitt); _orig zeigt aufs Original,
     damit der Block ueberall als derselbe erkannt wird. */
  function _rfArt(fields) {
    var a = fields && fields.objart;
    if (!a) { var e = document.getElementById('objart'); a = e ? e.value : ''; }
    a = String(a || '').trim().toUpperCase();
    var OA = window.DealPilotObjektart;
    return (OA && OA._arten && OA._arten[a]) ? a : '';
  }
  function _rfNachArt(e, fields) {
    if (!e.nachArt) return e;
    var OA = window.DealPilotObjektart;
    if (!OA || typeof OA.passt !== 'function') return e;
    var art = _rfArt(fields);
    var k = {}; for (var s in e) { if (Object.prototype.hasOwnProperty.call(e, s)) k[s] = e[s]; }
    k._orig = e._orig || e;
    k.ids = e.ids.filter(function (id) {
      /* v2364 · Die Frage nennt die Wohnfläche IMMER („Art und Wohnfläche"),
         also gehört sie auch ohne bekannte Art in den Katalog. Gemessen am
         17.10.2026 an einem neuen Objekt: „Eigentumswohnung, 100 Quadratmeter"
         - der Katalog trug nur `objart`, die 100 m² fielen still weg, und am
         Ende stand „Was ich nicht weiß: Wohnfläche". */
      if (id === 'wfl' && !art) return true;
      if (id === 'einheiten') return !!art && OA.pflicht(art, id);   /* nur wo verlangt */
      return OA.passt(art, id) === true;
    });
    var hat = function (id) { return k.ids.indexOf(id) >= 0; };
    var wohnung = (art === 'ETW');
    if (hat('objart')) {
      var teile = ['Art', /^(BUERO|GESCH|HOTEL|GEW|GAR)$/.test(art) ? 'Fläche' : 'Wohnfläche'];
      if (hat('zimmer')) teile.push('Zimmer');
      if (hat('einheiten')) teile.push('Zahl der Wohneinheiten');
      /* v1606 · Die Vollgeschosse gehoeren in die Frage, sonst steht das
         Feld im Katalog und wird trotzdem nicht erfragt. */
      if (hat('etagen_ges')) teile.push('Vollgeschosse');
      k.frage = 'Was für ein Objekt ist es, und wie groß? ' + teile.slice(0, -1).join(', ') + ' und ' + teile[teile.length - 1] + '.';
    }
    if (hat('ds2_zustand')) {
      k.frage = 'Wie ist der Zustand ' + (wohnung ? 'der Wohnung' : (art ? 'des Gebäudes' : 'des Objekts'))
        + ', und was steht im Energieausweis?';
    }
    if (hat('gsfl') && !hat('mea')) {
      k.frage = hat('brw')
        ? 'Was weißt du zum Grundstück — Bodenrichtwert und Fläche? Und: ist das Grundstück Erbbaurecht?'
        : 'Wie groß ist das Grundstück? Den Bodenrichtwert hole ich gleich amtlich. Und: ist das Grundstück Erbbaurecht?';
    }
    if (hat('hg_ul') && art && !wohnung) {
      k.frage = 'Wie hoch sind die laufenden Bewirtschaftungskosten pro Jahr, und wie viel davon ist nicht umlagefähig?';
    }
    return k.ids.length ? k : null;
  }
  /* ══ v3073 · DIE GEFÜHRTE EINGABE FRAGT NUR DEN DETAILGRAD ══════════
     Marcel 02.11.2026: „Passt sich die geführte Eingabe auf die
     Eingabetiefe an?" Jetzt ja: ein Block wird nur gefragt, wenn eines
     seiner Felder im gewählten Detailgrad (Einsteiger · Fortgeschritten ·
     Experte, js/detailgrad.js) sichtbar ist. KEINE zweite Liste — es zählt
     dieselbe Markierung, die das Formular ausblendet (DpDetailgrad.ebene).
     Ein ausgeblendetes Feld rechnet mit seiner Vorgabe, danach zu fragen
     hiesse, die Stufe zu übergehen. Ein Feld, das nicht im Formular steht,
     wird weiter gefragt (keine Aussage = kein Ausschluss). */
  function _rfImDetailgrad(ids) {
    var D = window.DpDetailgrad;
    if (!D || !ids || !ids.length) return true;
    var s = D.stufe(), kennt = false;
    for (var i = 0; i < ids.length; i++) {
      var el = document.getElementById(ids[i]);
      if (!el) continue;
      kennt = true;
      if (D.ebene(el) <= s) return true;
    }
    return !kennt;
  }
  /* ══ v3720 · EIN BLOCK FRAGT NUR, WAS IM DETAILGRAD SICHTBAR IST ═════════
     Marcel 18.11.2026: „Geht das in der geführten Eingabe auf?" Gemessen an einem
     neuen Objekt in Einsteiger: ein Block wurde gefragt, sobald EINES seiner Felder
     sichtbar war - und fragte dann auch nach den übrigen. „Zur Steuer — AfA-Satz,
     Gebäudeanteil und dein Grenzsteuersatz" (AfA-Satz, Gebäudeanteil ab Fortgeschritten),
     „ab wann gehören dir Mieten und Kosten" (wirtschaftlicher Übergang: Experte),
     „Küche, Möbel" (ab Fortgeschritten), beim Grundstück „Fläche, Miteigentumsanteil"
     (ab Fortgeschritten) und „Erbbaurecht" (Experte), in Fortgeschritten „Warum lohnt
     sich das Objekt, was könnte schiefgehen" (These, Risiken: Experte). Die Antwort
     landete in Feldern, die der Nutzer danach nicht sieht.
     Jetzt: der Block behält nur die sichtbaren Felder; wo sich dadurch die Frage
     ändert, steht hier der Satz dazu (Schlüssel = erstes Feld des Originalblocks).
     Ohne sichtbares Feld bleibt der Block unverändert - _rfImDetailgrad lässt ihn fallen. */
  var RF_DG_FRAGE = {
    san: function () { return 'Muss etwas saniert werden? Wenn ja, mit welchen Kosten rechnest du?'; },
    kaufdat: function () { return 'Wann wird gekauft?'; },
    afa_satz: function (hat) {
      if (hat('afa_satz') || hat('geb_ant')) return null;
      return hat('zve')
        ? 'Zur Steuer — wie hoch ist dein Grenzsteuersatz? Wenn du ihn nicht im Kopf hast: sag mir dein zu versteuerndes Einkommen, dann rechne ich ihn aus.'
        : 'Zur Steuer — wie hoch ist dein Grenzsteuersatz?';
    },
    brw: function (hat) {
      if (hat('gsfl') || hat('mea')) return null;   /* _rfNachArt formuliert */
      return 'Kennst du den Bodenrichtwert? Ich kann ihn auch amtlich abholen.';
    },
    thesis: function () { return 'Was ist dir an diesem Objekt sonst noch wichtig?'; }
  };
  /* v3740 · Marcel 18.11.2026: was die Marktpreisindikation mitbringt, wird nur in Felder
     des gewählten Detailgrads übernommen - dieselbe Regel wie beim Import von Dokumenten
     (detailgrad.js importErlaubt, v3236). Gemessen 18.11.: in Einsteiger landete die
     Marktmiete (ds2_marktmiete, ab Fortgeschritten) unsichtbar im Objekt. Die Zahl bleibt
     im Gespräch (_rf.markt.mietSqm) und steht in der Auswertung der Indikation; ins Feld
     kommt sie erst, wenn der Nutzer die Stufe hebt und neu abruft. */
  function _rfMarktErlaubt(id) {
    var D = window.DpDetailgrad;
    if (!D || typeof D.importErlaubt !== 'function') return true;
    try { return D.importErlaubt(id); } catch (e) { return true; }
  }
  function _rfFeldImDg(id) {
    var D = window.DpDetailgrad, el = document.getElementById(id);
    if (!D || !el) return true;
    try { return D.ebene(el) <= D.stufe(); } catch (e) { return true; }
  }
  function _rfNachDetailgrad(e) {
    if (!e || !window.DpDetailgrad || e.dgIds) return e;
    var vis = e.ids.filter(_rfFeldImDg);
    if (!vis.length || vis.length === e.ids.length) return e;
    var k = {}; for (var s in e) { if (Object.prototype.hasOwnProperty.call(e, s)) k[s] = e[s]; }
    k._orig = e._orig || e;
    k.ids = vis;
    if (e.eins) k.eins = e.eins.filter(function (id) { return vis.indexOf(id) >= 0; });
    if (k.eins && !k.eins.length) delete k.eins;
    var f = RF_DG_FRAGE[(k._orig.ids || e.ids)[0]];
    var t = f ? f(function (id) { return vis.indexOf(id) >= 0; }) : null;
    if (t) { k.frage = t; delete k.frageWennAbruf; }
    return k;
  }
  /* Erbbaurecht (#erbpacht) ist Experte: darunter fragt kein Satz mehr danach -
     die Folgefrage (Erbbauzins, Restlaufzeit) fiele ohnehin weg. */
  function _rfOhneErbbau(e) {
    if (!e || !e.frage || _rfFeldImDg('erbpacht')) return e;
    var t = String(e.frage).replace(/ Und: ist das Grundstück Erbbaurecht\?/, '');
    if (t === e.frage) return e;
    var k = {}; for (var s in e) { if (Object.prototype.hasOwnProperty.call(e, s)) k[s] = e[s]; }
    k._orig = e._orig || e; k.frage = t;
    return k;
  }
  function _rfZugeschnitten(fields) {
    return RFRAGEN.map(_rfZuschnitt)
      .map(_rfNachDetailgrad)                                   /* v3720 */
      .map(function (e) { return _rfNachArt(e, fields); })
      .filter(Boolean)
      .filter(function (e) { return _rfImDetailgrad(e.dgIds || e.ids); })   /* v3073 · v3720 dgIds */
      .map(_rfOhneErbbau);                                      /* v3720 */
  }

  function _rfLuecken(fields) {
    var offen = _rfZugeschnitten(fields).filter(function (e) { return _rfFehlt(e, fields); });
    offen.sort(function (a, b) { return (a.rang || 99) - (b.rang || 99); });
    return offen.slice(0, RF_MAX);
  }

  /* Was steht gerade im Formular? Fuer den „Passt so"-Knopf. */
  function _rfVorschlag(eintrag) {
    if (!eintrag.vorbelegt) return null;
    var el = document.getElementById(eintrag.ids[0]);
    var v = el ? String(el.value || '').trim() : '';
    return v || null;
  }

  /* ═══ v1309 · Die Bankbewertung kennt fast niemand ══════════════════════
     Marcels Befund vom 11.09.2026: „bei den erweiterten Daten fragt er
     nach der Bankeinschätzung. Die können wir in der Regel nicht angeben.
     Da würde ich einfach eine Frage formulieren: Ist das bekannt oder
     nicht? Oder sollen wir erst mal den Marktwert annehmen aus der
     Indikation?"

     Er hat recht: eine Bankbewertung hat man erst NACH dem Gespräch mit
     der Bank — beim Aufnehmen eines Objekts also so gut wie nie. Eine
     Frage danach ist eine Frage ins Leere, und sie steht mitten in einer
     Strecke, die sonst zügig läuft.

     Liegt eine Marktpreisindikation vor, gibt es eine bessere Antwort als
     „weiß ich nicht": ihren Marktwert. Er ist nicht dasselbe wie eine
     Bankbewertung — Banken rechnen vorsichtiger —, aber er ist die
     belastbarste Zahl, die zu diesem Zeitpunkt existiert.

     Deshalb steht er als VORSCHLAG daneben, mit dem Hinweis, was er ist.
     Wer die Bankbewertung kennt, sagt sie; wer nicht, nimmt den Marktwert
     oder überspringt. */
  function _rfMarktwertVorschlag(eintrag) {
    if (!eintrag || !eintrag.ids) return null;
    if (eintrag.ids.indexOf('bankval') < 0) return null;
    var el = document.getElementById('bankval');
    if (el && String(el.value || '').trim() !== '') return null;   /* steht schon */
    var mw = (_rf && _rf.markt && _rf.markt.mw != null) ? _rf.markt.mw : null;
    if (mw == null) {
      var sv = _rfNum(_rfFeld('svwert'));
      if (sv != null && sv > 0) mw = sv;
    }
    if (mw == null || !(mw > 0)) return null;
    return { wert: String(Math.round(mw)), text: _euroKurz(mw) };
  }

  /* v1288 · Zahlen aus dem Investmentprofil, tolerant gelesen.
     `P.get` liefert den eigenen Wert oder die Vorgabe aus
     DealPilotConfig.investmentProfileDefaults. Was dort nicht als Zahl
     ankommt, wird hier zu null — NICHT zu 0. `Number(null)` ist 0 und
     besteht `Number.isFinite`; ein Nebenkostensatz von 0 % saehe aus wie
     eine Angabe und waere eine Luecke (FALLEN.md). */
  function _profilZahl(schluessel) {
    try {
      var P = window.DealPilotInvestmentProfile;
      if (!P || typeof P.get !== 'function') return null;
      var v = P.get(schluessel);
      if (v === null || v === undefined || v === '') return null;
      var n = parseFloat(String(v).replace(',', '.'));
      return isFinite(n) ? n : null;
    } catch (e) { return null; }
  }

  /* Eine deutsche Zahl aus einem Feld- oder Sprachwert. Gibt null zurueck,
     wenn nichts dasteht — nie 0. */
  function _rfNum(v) {
    if (v === undefined || v === null) return null;
    var s = String(v).trim();
    if (!s) return null;
    s = s.replace(/[^\d,.\-]/g, '');
    if (!s || s === '-' || s === '.' || s === ',') return null;
    if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    var n = parseFloat(s);
    return isFinite(n) ? n : null;
  }

  /* Ein Feldwert aus dem Gespraech, sonst aus dem Formular. */
  function _rfFeld(id) {
    var v = (_rf && _rf.data && _rf.data.fields) ? _rf.data.fields[id] : undefined;
    if (v === undefined || v === null || v === '') {
      var el = document.getElementById(id);
      v = el ? String(el.value || '').trim() : '';
    }
    return (v === '' || v === null || v === undefined) ? null : v;
  }

  function _rfKp() { return _rfNum(_rfFeld('kp')); }

  function _euroKurz(n) {
    if (n == null || !isFinite(n)) return '–';
    try { return new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 }).format(Math.round(n)) + ' €'; }
    catch (e) { return Math.round(n) + ' €'; }
  }

  /* ═══ v1280/v1288 · „Oder soll ich die aus deinen Einstellungen nehmen?"
     Marcels Wunsch war zuerst die Finanzierung, mit v1288 kommen die
     Kaufnebenkosten, die Bewirtschaftung und die Steuer dazu:

       „Also natuerlich musst du auch Nebenkosten, natuerlich musst du
        nachfragen. Wir koennen auch die Standards nehmen, da kann auch
        erst mal nach den Einstellungen fragen. Ansonsten kann man aber
        auch sagen 10 Prozent vom Kaufpreis oder Sonstiges."

     Die Werte liegen laengst bereit:
       DealPilotInvestmentProfile.get('tilgung_default' | 'zinsbindung_default'
         | 'ek_quote_default' | 'notar_grundbuch' | 'maklerkosten'
         | 'bwk_ul_pct_default' | 'bwk_anteil_default' | 'grenzsteuersatz')
       DealPilotInvestmentProfile.getZins()  — der EFFEKTIVE Zins: eigener
         Wert, sonst der indikative Pfandbrief-Satz zur eingestellten
         Zinsbindung samt Marge (window.dpGetIndicativeZins)
       DealPilotGrest.forPlz(plz)            — der AMTLICHE Satz des
         Bundeslands zur Postleitzahl, ohne Netz und ohne Kosten

     Der Unterschied zu v1273c ist wichtig: dort ging es um Werte, die schon
     IM FELD stehen. Hier geht es um Werte, die in den EINSTELLUNGEN stehen
     und noch nirgends eingetragen sind. Beides wird angeboten, nie
     stillschweigend genommen — der Knopf sagt, was er eintraegt.

     Das Eigenkapital kommt aus der EK-Quote mal Kaufpreis: eine Quote ohne
     Kaufpreis ist keine Zahl, deshalb erscheint es nur, wenn der Kaufpreis
     schon steht. Dasselbe gilt fuer die Nebenkosten in Euro. */
  function _rfProfilVorschlag(eintrag) {
    if (!eintrag || !eintrag.profil) return null;
    if (eintrag.profil === 'lage') {   /* v2159 · eigener Speicher, nicht das Investmentprofil */
      try {
        var LP = window.DealPilotLageProfil;
        var k = (LP && LP.standard) ? LP.standard() : null;
        if (!k) return null;
        return { werte: { lageklasse: k }, text: (LP.ETIKETT[k] ? LP.ETIKETT[k].name : k + '-Lage') + ' (dein Standard)' };
      } catch (e) { return null; }
    }
    var P = window.DealPilotInvestmentProfile;
    if (!P || typeof P.get !== 'function') return null;
    try {
      if (eintrag.profil === 'finanzierung')    return _pvFinanzierung(P);
      if (eintrag.profil === 'nebenkosten')     return _pvNebenkosten();
      if (eintrag.profil === 'bewirtschaftung') return _pvBewirtschaftung();
      if (eintrag.profil === 'steuer')          return _pvSteuer();
      if (eintrag.profil === 'langfrist')      return _pvLangfrist();   /* v1328 */
    } catch (e) { return null; }
    return null;
  }

  function _pvFinanzierung(P) {
    var w = {}, teile = [];
    var zins = (typeof P.getZins === 'function') ? P.getZins() : null;
    if (typeof zins === 'number' && isFinite(zins) && zins > 0) {
      w.d1z = String(zins).replace('.', ',');
      teile.push(w.d1z + ' % Zins');
    }
    var tilg = _profilZahl('tilgung_default');
    if (tilg != null) { w.d1t = String(tilg).replace('.', ','); teile.push(w.d1t + ' % Tilgung'); }
    var bind = _profilZahl('zinsbindung_default');
    if (bind != null) { w.d1_bindj = String(bind); teile.push(bind + ' Jahre fest'); }
    var qu = _profilZahl('ek_quote_default'), kp = _rfKp();
    if (qu != null && kp != null && kp > 0) {
      w.ek = String(Math.round(kp * qu / 100));
      teile.push(qu + ' % Eigenkapital');
    }
    if (!teile.length) return null;
    return { werte: w, text: teile.join(' · ') };
  }

  /* Die Grunderwerbsteuer kommt NICHT aus dem Profil, sondern aus der
     Postleitzahl: sie ist Landesrecht, kein Geschmack. Steht keine PLZ,
     bleibt das Feld offen statt auf einer 6,5-%-Vorbelegung zu sitzen,
     die in acht Bundeslaendern falsch ist. */
  function _pvNebenkosten() {
    var w = {}, teile = [];
    var mak = _profilZahl('maklerkosten');
    if (mak != null) { w.makler_p = String(mak).replace('.', ','); teile.push(w.makler_p + ' % Makler'); }
    /* notar_grundbuch ist EIN Satz fuer beides. Aufgeteilt wird nach der
       Vorbelegung des Formulars: 0,5 % Grundbuchamt, der Rest Notar. */
    /* v2261: getrennte Saetze aus den Einstellungen (notar_pct + grundbuch_pct) */
    var _np = _profilZahl('notar_pct'), _gp = _profilZahl('grundbuch_pct');
    var ng = (_np != null || _gp != null) ? ((_np || 0) + (_gp || 0)) : _profilZahl('notar_grundbuch');
    if (ng != null) {
      var gba = (_gp != null) ? _gp : Math.min(0.5, ng), notar = Math.round((ng - gba) * 100) / 100;
      w.gba_p = String(gba).replace('.', ',');
      w.notar_p = String(notar).replace('.', ',');
      teile.push(w.notar_p + ' % Notar', w.gba_p + ' % Grundbuch');
    }
    var g = _rfGrest();
    if (g) { w.gest_p = String(g.rate).replace('.', ','); teile.push(w.gest_p + ' % Grunderwerbsteuer (' + g.name + ')'); }
    if (!teile.length) return null;
    var kp = _rfKp(), summe = 0;
    Object.keys(w).forEach(function (id) { summe += (_rfNum(w[id]) || 0); });
    var text = teile.join(' · ');
    if (kp != null && kp > 0 && summe > 0) {
      text += ' — zusammen ' + _euroKurz(kp * summe / 100) +
              ' (' + String(Math.round(summe * 100) / 100).replace('.', ',') + ' %)';
    }
    return { werte: w, text: text };
  }

  /* Der amtliche Grunderwerbsteuersatz zur Postleitzahl. Ohne Netz,
     ohne Kosten, ohne KI — DealPilotGrest fuehrt die 16 Saetze (V226). */
  function _rfGrest() {
    try {
      var plz = _rfFeld('plz');
      if (!plz) return null;
      plz = String(plz).trim();
      if (!/^\d{5}$/.test(plz)) return null;
      if (!window.DealPilotGrest || typeof window.DealPilotGrest.forPlz !== 'function') return null;
      return window.DealPilotGrest.forPlz(plz);
    } catch (e) { return null; }
  }

  /* Hausgeld als Quote der Jahres-Kaltmiete — so steht es in den
     Einstellungen (bwk_ul_pct_default / bwk_anteil_default, % der NKM).
     Ohne Miete keine Zahl. */
  function _pvBewirtschaftung() {
    var nkm = _rfNum(_rfFeld('nkm'));
    if (nkm == null || nkm <= 0) return null;
    var ul = _profilZahl('bwk_ul_pct_default'), nul = _profilZahl('bwk_anteil_default');
    var w = {}, teile = [];
    if (ul != null)  { w.hg_ul  = String(Math.round(nkm * 12 * ul / 100));  teile.push(_euroKurz(_rfNum(w.hg_ul)) + ' umlagefähig'); }
    if (nul != null) { w.hg_nul = String(Math.round(nkm * 12 * nul / 100)); teile.push(_euroKurz(_rfNum(w.hg_nul)) + ' nicht umlagefähig'); }
    if (!teile.length) return null;
    return { werte: w, text: teile.join(' · ') + ' pro Jahr (' + (ul || 0) + ' / ' + (nul || 0) + ' % der Kaltmiete)' };
  }

  /* v1328 · Mietsteigerung, Wertsteigerung, Leerstand.
     Marcel im Durchlauf: "moechte ich aus den Einstellungen uebernehmen
     oder die Standards uebernehmen" - und der Co-Pilot konnte nicht, weil
     fuer diese drei Werte gar nichts hinterlegt war. Jetzt stehen sie in
     investmentProfileDefaults (1,5 / 1,5 / 2 Prozent), bewusst vorsichtig
     und ausdruecklich als Annahme benannt - keine Prognose. */
  function _pvLangfrist() {
    var w = {}, teile = [];
    var ms = _profilZahl('mietsteigerung_pct');
    var ws = _profilZahl('wertsteigerung_pct');
    var ls = _profilZahl('leerstand_pct');
    if (ms != null) { w.mietstg = String(ms).replace('.', ','); teile.push(w.mietstg + ' % Mietsteigerung'); }
    if (ws != null) { w.wertstg = String(ws).replace('.', ','); teile.push(w.wertstg + ' % Wertsteigerung'); }
    if (ls != null) { w.leerstand = String(ls).replace('.', ','); teile.push(w.leerstand + ' % Leerstand'); }
    if (!teile.length) return null;
    return { werte: w, text: teile.join(' · ') + ' pro Jahr' };
  }

  function _pvSteuer() {
    var w = {}, teile = [];
    var gr = _profilZahl('grenzsteuersatz');
    if (gr != null) { w.grenz = String(gr).replace('.', ','); teile.push(w.grenz + ' % Grenzsteuersatz'); }
    /* AfA-Satz nach Fertigstellung (= Baujahr), § 7 Abs. 4 Satz 1 Nr. 2 EStG:
       Buchst. a nach 2022 3 %, Buchst. b 1925-2022 2 %, Buchst. c vor 1925 2,5 %.
       Das ist Gesetz, keine Einstellung — deshalb wird es nur dann
       vorgeschlagen, wenn das Baujahr auch wirklich bekannt ist.
       v3006: bis v3005 fehlten die 3 % (ein Neubau 2024 bekam 2 %), und die
       Werte standen mit Komma ('2,5'), das Auswahlfeld fuehrt '2.0'/'2.5'/'3.0'
       - getroffen wurde nur ueber den Optionstext. Jetzt der Optionswert. */
    var bj = _rfNum(_rfFeld('baujahr'));
    if (bj != null && bj > 1500 && bj < 2200) {
      var _lin = (window.Afa && Afa.linearNachFertigstellung) ? Afa.linearNachFertigstellung(bj)
        : (bj > 2022 ? { wert: '3.0' } : bj < 1925 ? { wert: '2.5' } : { wert: '2.0' });
      w.afa_satz = _lin.wert;
      teile.push(w.afa_satz.replace('.', ',') + ' % AfA (Baujahr ' + bj + ')');
    }
    if (!teile.length) return null;
    return { werte: w, text: teile.join(' · ') };
  }

  /* Derselbe Wert, nur lesbar. "3.5" ist eine Zahl aus einem Eingabefeld,
     "3,5 %" ist eine Angabe. */
  function _rfLesbar(wert, eintrag) {
    var v = String(wert).replace('.', ',');
    var kat = (_rf && _rf.catalog || []).filter(function (c) { return c.id === eintrag.ids[0]; })[0];
    if (kat && /%/.test(kat.label || '') && !/%/.test(v)) v += ' %';
    return v;
  }

  /* Mini-Katalog: nur die gefragten Felder. Das ist der halbe
     Kostenvorteil - der volle Katalog traegt ueber 6000 Token. */
  /* ═══ v1288b · Der Co-Pilot bekommt seinen Kontext in KLARTEXT ════════
     Gemessen am 10.09.2026: auf die Frage „Warum ist der Cashflow so
     negativ?" antwortete er unter anderem „fuer eine saubere Erklaerung
     fehlt mir aber noch der Zinssatz, die Tilgung" — beides stand seit
     zwei Fragen im Gespraech (4,09 % und 1 %).

     Die Werte WAREN im Kontext, aber als `d1z = 4,09` und `d1t = 1`.
     Das sind unsere internen Feldnamen, keine Sprache. Ein Modell, das
     „d1z" nicht als Zinssatz erkennt, haelt den Zinssatz fuer unbekannt —
     und benennt die Luecke dann korrekt, nur eben faelschlich.

     ZWEI KONTEXTE, ZWEI ZWECKE, und der Unterschied ist wichtig:

       `_rfKontext()`      geht an /ai/extract-text. Dort MUESSEN es die
                           Feld-ids sein: der Prompt rechnet mit ihnen
                           („10 Prozent vom Kaufpreis" bei kp=200000).
                           Bleibt unveraendert.
       `_rfKontextKlar()`  geht an /ai/copilot-frage. Dort spricht jemand
                           mit einem Menschen. Bezeichnung statt id, dazu
                           die abgeleiteten Groessen, die im Formular gar
                           nicht stehen: Score, Cashflow, Rendite, DSCR,
                           Marktwert — genau die Zahlen, nach denen
                           gefragt wird.

     Erfunden wird dabei nichts: alles kommt aus derselben Rechnung, die
     auch die Score-Karte zeigt. Was sich nicht rechnen laesst, fehlt. */
  /* ═══ v1315 · Der Kontext war eine Liste von sechzehn Feldern ═══════
     Hier standen bis zum 11.09.2026 sechzehn feste Ids. Nicht dabei:
     Hausnummer, Objektart, Zinsbindung, Nebenkostensätze, Lage, Zustand,
     Sanierung — und vor allem die Information, WOHER ein Wert kam.

     Marcels Befund: „er muss mehr verstehen und du könntest ihm ja den
     kontext mitgeben, der ist ja da." Genau so ist es — der Stand liegt
     in `_rf.data.fields` und im Formular, er wurde nur nicht mitgegeben.

     Jetzt geht ALLES mit, was einen Wert hat. Die Grenze zieht das
     Backend (`_zusatzAusKontext` schneidet bei 40 Zeilen); wir sortieren
     deshalb so, dass das Wichtige vorn steht: erst was zur laufenden
     Frage gehört, dann der Rest.

     Die Herkunft steht dabei: ein Wert aus dem Exposé darf überschrieben
     werden, ein amtlich abgerufener Bodenrichtwert nicht stillschweigend. */
  var KONTEXT_VORN = ['str', 'hnr', 'plz', 'ort', 'objart', 'wfl', 'zimmer', 'baujahr',
                      'kp', 'nkm', 'ze', 'ek', 'd1z', 'd1t', 'd1_bindj', 'gsfl', 'brw', 'mea'];

  function _rfKontext() {
    var k = {};
    try {
      var f = (_rf && _rf.data && _rf.data.fields) || {};
      var q = (_rf && _rf.quelle) || {};
      var dran = ((_rf && _rf.offen && _rf.offen[_rf.i]) || {}).ids || [];

      /* Reihenfolge: die Felder der laufenden Frage, dann die wichtigen
         Stammdaten, dann alles Übrige. */
      var reihe = [];
      var gesehen = {};
      function anhaengen(id) { if (!gesehen[id]) { gesehen[id] = 1; reihe.push(id); } }
      dran.forEach(anhaengen);
      KONTEXT_VORN.forEach(anhaengen);
      Object.keys(f).forEach(anhaengen);
      ((_rf && _rf.catalog) || []).forEach(function (c) { anhaengen(c.id); });

      reihe.forEach(function (id) {
        if (id.charAt(0) === '_') return;
        var v = f[id];
        var herkunft = q[id] || null;
        if (v === undefined || v === '' || v === null) {
          var el = document.getElementById(id);
          if (!el) return;
          if (el.type === 'checkbox') { v = el.checked ? 'ja' : ''; }
          else { v = String(el.value || '').trim(); }
          if (v !== '') herkunft = herkunft || 'steht im Formular';
        }
        if (v === '' || v === null || v === undefined) return;
        k[id] = String(v).slice(0, 60) + (herkunft ? '  [' + herkunft + ']' : '');
      });
    } catch (e) {}
    return Object.keys(k).length ? k : null;
  }

  /* Alles, was gerade bekannt ist — mit Namen, die ein Mensch versteht. */
  var KLAR_NAME = {
    plz: 'Postleitzahl', ort: 'Ort', str: 'Straße', hnr: 'Hausnummer',
    objart: 'Objektart', wfl: 'Wohnfläche (m²)', zimmer: 'Zimmer', baujahr: 'Baujahr',
    kp: 'Kaufpreis (€)', nkm: 'Nettokaltmiete (€/Monat)', ze: 'Zusatzeinnahmen (€/Monat)',
    ek: 'Eigenkapital (€)', d1z: 'Sollzins (% p.a.)', d1t: 'Anfangstilgung (% p.a.)',
    d1_bindj: 'Zinsbindung (Jahre)',
    makler_p: 'Maklerprovision (%)', notar_p: 'Notarkosten (%)',
    gba_p: 'Grundbuchamt (%)', gest_p: 'Grunderwerbsteuer (%)', ji_p: 'Sonstige Kaufnebenkosten (%)',
    hg_ul: 'Hausgeld umlagefähig (€/Jahr)', hg_nul: 'Hausgeld nicht umlagefähig (€/Jahr)',
    brw: 'Bodenrichtwert (€/m²)', gsfl: 'Grundstücksfläche (m²)', mea: 'Miteigentumsanteil',
    san: 'Sanierungskosten (€)', moebl: 'Möblierung (€)',
    makrolage: 'Makrolage', mikrolage: 'Mikrolage', ds2_zustand: 'Zustand',
    ds2_energie: 'Energieklasse', ds2_marktmiete: 'Marktmiete (€/m²)',
    ds2_bevoelkerung: 'Bevölkerungsentwicklung', ds2_nachfrage: 'Nachfrage',
    ds2_wertsteigerung: 'Wertsteigerungserwartung', ds2_entwicklung: 'Entwicklungsmöglichkeiten',
    mietstg: 'Mietsteigerung (% p.a.)', wertstg: 'Wertsteigerung (% p.a.)',
    leerstand: 'Leerstand (%)', afa_satz: 'AfA-Satz (%)', geb_ant: 'Gebäudeanteil (%)',
    grenz: 'Grenzsteuersatz (%)', svwert: 'Marktwert / Verkehrswert (€)',
    kaufdat: 'Kaufdatum', wirtschaftlicher_uebergang: 'Wirtschaftlicher Übergang',
    thesis: 'Investitionsthese', risiken: 'Bekannte Risiken', notizen: 'Notizen'
  };

  function _rfKontextKlar() {
    var k = {};
    try {
      var f = (_rf && _rf.data && _rf.data.fields) || {};
      Object.keys(f).forEach(function (id) {
        var v = f[id];
        if (v === '' || v === null || v === undefined) return;
        var name = KLAR_NAME[id];
        if (!name) {
          var kat = (_rf.catalog || []).filter(function (c) { return c.id === id; })[0];
          name = kat ? String(kat.label) : id;
        }
        var q = (_rf.quelle || {})[id];
        k[name] = String(v) + (q ? '  [Quelle: ' + q + ']' : '');
      });
      /* Die abgeleiteten Groessen — sie stehen in keinem Feld, aber genau
         nach ihnen wird gefragt. Dieselbe Rechnung wie auf der Karte. */
      var Z = null;
      try { Z = _rfKennzahlen(); } catch (e) {}
      if (Z && Z.K) {
        var K = Z.K;
        k['Gesamtinvestition (€)']       = Math.round(Z.gi);
        k['Kaufnebenkosten (€)']         = Math.round(Z.nkEur) + ' (' + _pz(Z.nk.pct) + ' %, ' + Z.nk.quelle + ')';
        k['Darlehen (€)']                = Math.round(Z.d1) + ' (angenommen: Gesamtinvestition minus Eigenkapital)';
        if (K.cf_m   != null) k['Cashflow vor Steuer (€/Monat)'] = Math.round(K.cf_m);
        if (K.cf_ns_m!= null) k['Cashflow nach Steuer (€/Monat)'] = Math.round(K.cf_ns_m);
        if (K.bmy    != null) k['Bruttomietrendite (%)'] = Math.round(K.bmy * 100) / 100;
        if (K.nmy    != null) k['Nettomietrendite (%)']  = Math.round(K.nmy * 100) / 100;
        if (K.fak    != null) k['Kaufpreisfaktor']       = Math.round(K.fak * 10) / 10;
        if (K.ltv    != null) k['LTV (%)']               = Math.round(K.ltv * 10) / 10;
        if (K.dscr   != null) k['DSCR']                  = Math.round(K.dscr * 100) / 100;
        if (K.rate_j != null) k['Kapitaldienst (€/Jahr)'] = Math.round(K.rate_j);
        if (K.bwk    != null) k['Bewirtschaftungskosten (€/Jahr)'] = Math.round(K.bwk);
      }
      try {
        var s1 = _rfScore1();
        if (s1) k['Deal Score (0-100)'] = s1.S.score + ' — ' + _stufe(s1.S.score).kamel;
        var s2 = _rfScore2();
        if (s2) k['Investor Deal Score 2.0 (0-100)'] = Math.round(s2.R.score) + ' — ' + _stufe(s2.R.score).kamel;
      } catch (e) {}
      if (_rf && _rf.markt && _rf.markt.mw != null) {
        k['Marktpreisindikation Marktwert (€)'] = Math.round(_rf.markt.mw);
        if (_rf.markt.sqm) k['Marktpreisindikation (€/m²)'] = Math.round(_rf.markt.sqm);
      }
      /* ═══ v1323 · Der Marktkontext gehört auch in den Chat ═══════════
         Marcels Vorgabe: „wichtig wäre auch dass dem Co-Pilot und der
         Analyse diese Daten zur Bewertung zur Verfügung stehen."

         Wer mitten im Sprechlauf fragt „ist das ein guter Preis?", soll
         die Antwort gegen echte Marktaggregate bekommen — vermietet gegen
         frei, Energieklassen-Spreizung, Angebotsrendite —, nicht nur gegen
         die eigenen Eingaben.

         Gelesen wird aus `_mb_state`: dort liegt der letzte Bericht, auch
         wenn die Karte gerade nicht offen ist. */
      try {
        var _mbRoh = document.getElementById('_mb_state');
        var _mbSt = _mbRoh && _mbRoh.value ? JSON.parse(_mbRoh.value) : null;
        var _c = _mbSt && _mbSt.card ? _mbSt.card : null;
        var _mk = _c && _c.marktkontext;
        if (_mk) {
          if (_mk.vermietung) {
            k['Markt: Kaufpreisniveau vermietet vs. frei (€/m² Kaufangebote, keine Miete)'] =
              Math.round(_mk.vermietung.vermietet_median_sqm) + ' gegen ' +
              Math.round(_mk.vermietung.frei_median_sqm) + ' — ' +
              _mk.vermietung.abschlag_pct.toFixed(1).replace('.', ',') + ' %  [echte Angebote im Umkreis]';
          }
          if (_mk.energie) {
            k['Markt: Kaufpreis-Spreizung nach Energieklassen'] =
              'A–C ' + Math.round(_mk.energie.gut_median_sqm) + ' €/m², F–H ' +
              Math.round(_mk.energie.schlecht_median_sqm) + ' €/m² — ' +
              _mk.energie.spreizung_pct.toFixed(1).replace('.', ',') + ' %  [echte Angebote im Umkreis]';
          }
          if (_mk.rendite) {
            k['Markt: Angebotsrendite am Ort (%)'] =
              String(_mk.rendite.median_pct).replace('.', ',') +
              ' (Q25 ' + String(_mk.rendite.q25_pct).replace('.', ',') +
              ', Q75 ' + String(_mk.rendite.q75_pct).replace('.', ',') + ')  [echte Angebote im Umkreis]';
          }
          if (_mk.segment === 'gewerbe' && _mk.kauf) {
            k['Markt: Gewerbe ' + (_mk.klasse || '')] =
              Math.round(_mk.kauf.klasse_median_sqm || 0) + ' €/m² in der eigenen Klasse, ' +
              Math.round(_mk.kauf.markt_median_sqm || 0) + ' €/m² im Gewerbemarkt  [echte Angebote]';
          }
        }
        var _eb = _c && _c.erbbaurecht;
        if (_eb && _eb.ok) {
          k['Erbbaurecht: Abschlag'] =
            Math.round(_eb.abschlag) + ' € · ' + _eb.abschlagPct.toFixed(1).replace('.', ',') +
            ' %  [§ 50 ImmoWertV, bereits in Wertpuffer und Score eingerechnet]';
        }
      } catch (e) {}
    } catch (e) {}
    return Object.keys(k).length ? k : null;
  }

  /* ═══ v1299 · Hören, was gesagt wird — nicht nur, was gefragt war ══════
     Marcels Gesamtziel vom 11.09.2026: „der sollte das schon verstehen, was
     ich ihm sage, auch wenn es nicht zu der Frage passt. Dann sollte er
     nicht immer eine Standardfrage nehmen, sondern gucken, was kann er
     damit machen, um dann in der App das Passende damit zu gestalten."

     Bis hierher ging an die Auswertung NUR der Katalog der aktuellen Frage.
     Wer bei der Miete das Baujahr mitnennt, dessen Angabe fiel durch —
     nicht weil das Modell sie nicht erkannt hätte, sondern weil sie in der
     Liste der erlaubten Felder gar nicht vorkam. Danach stand da „nichts
     gefunden, was hierher passt", und der Nutzer sagte es beim nächsten
     Mal noch einmal.

     WARUM NICHT EINFACH ALLES: mit 192 Feldern im Katalog fängt ein Modell
     an zu raten — es findet für jedes Wort irgendein Feld. Genau davor
     schützte die enge Liste, und dieser Schutz bleibt richtig.

     Der Mittelweg ist die REICHWEITE: gefragte Felder zuerst, dann die
     der nächsten Blöcke, gedeckelt. Was in den nächsten Fragen ohnehin
     drankommt, darf jetzt schon gehört werden; was weit weg liegt, nicht.
     Ein früh gesagtes Baujahr landet damit im Feld, und die Frage danach
     entfällt — `_rfOffeneBloecke` überspringt, was schon steht.

     Die Reihenfolge zählt: das Backend liest die Liste von oben, und was
     zuerst steht, gewinnt bei Mehrdeutigkeit. Die gefragten Felder stehen
     deshalb vorn. */
  var RF_REICHWEITE = 24;   /* Felder insgesamt, inkl. der gefragten */

  function _rfKatalog(eintrag, catalog) {
    var alle = catalog || [];
    var ids  = eintrag.ids || [];
    var dran = alle.filter(function (c) { return ids.indexOf(c.id) >= 0; });
    if (!_rf || !_rf.offen) return dran;

    /* Die Felder der noch offenen Blöcke, in ihrer Reihenfolge — das ist
       die Strecke, die ohnehin vor uns liegt. */
    var kommt = [], gesehen = {};
    ids.forEach(function (id) { gesehen[id] = 1; });
    for (var i = _rf.i + 1; i < _rf.offen.length && dran.length + kommt.length < RF_REICHWEITE; i++) {
      var b = _rf.offen[i];
      (b && b.ids || []).forEach(function (id) {
        if (gesehen[id]) return;
        gesehen[id] = 1;
        var c = alle.filter(function (x) { return x.id === id; })[0];
        if (c && dran.length + kommt.length < RF_REICHWEITE) kommt.push(c);
      });
    }
    return dran.concat(kommt);
  }

  function _rfStil() {
    if ($('vi-rf-stil')) return;
    var s = document.createElement('style');
    s.id = 'vi-rf-stil';
    s.textContent = [
      '#vi-frage{padding:2px 2px 0}',
      '.vi-rf-kopfzeile{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px}',
      '.vi-rf-kopf{font:700 10.5px/1 "JetBrains Mono",ui-monospace,monospace;letter-spacing:.12em;',
      '  text-transform:uppercase;color:var(--wl-c9a84c, #C9A84C)}',
      /* ═══ v1119-WFORT · Der Kopf traegt jetzt drei Dinge ════════════════
         Etappe, Frage x von y und einen Balken. Er bleibt EINE Zeile: der
         Balken sitzt in der Grundlinie, nicht darunter. */
      '.vi-rf-kopf{display:flex;align-items:center;gap:10px;flex-wrap:nowrap;min-width:0}',
      '.vi-kopf-txt{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.vi-kopf-zahl{flex:0 0 auto;font-weight:600;opacity:.62;letter-spacing:.06em}',
      '.vi-kopf-bar{flex:0 0 60px;height:4px;border-radius:99px;',
      '  background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 22%, transparent);overflow:hidden}',
      '.vi-kopf-bar i{display:block;height:100%;border-radius:99px;',
      '  background:linear-gradient(90deg, var(--wl-e8cc7a, #E8CC7A), var(--wl-c9a84c, #C9A84C));',
      '  transition:width .45s cubic-bezier(.22,.8,.3,1)}',
      '.vi-rf-schalter{display:flex;align-items:center;gap:14px;flex-wrap:wrap}',
      /* v2049 - der Fertig-Knopf in der Kopfzeile: ruhig, rechts, und
         er verdeckt nichts. Kein Gold - er ist ein Ausgang, keine
         Empfehlung. */
      '.vi-rf-fertig{border:1px solid rgba(168,162,153,.30);background:none;',
      '  color:#A8A299;border-radius:7px;padding:5px 11px;cursor:pointer;',
      '  font:500 11.5px/1 Inter,system-ui,sans-serif;white-space:nowrap}',
      '.vi-rf-fertig:hover{color:#E8E3D8;border-color:rgba(168,162,153,.55)}',
      '.vi-rf-fs{display:flex;align-items:center;gap:7px;cursor:pointer;',
      '  font:600 10.5px/1 "JetBrains Mono",ui-monospace,monospace;letter-spacing:.06em;opacity:.75}',
      '.vi-rf-fs input{accent-color:var(--wl-c9a84c, #C9A84C)}',
      /* Der Verlauf. Feste Hoehe, damit das Fenster beim Wachsen nicht springt. */
      /* v1281: zwei Spalten - links der Verlauf, rechts der Stand. Unter
         720 px untereinander; die Spalte wandert dann NACH OBEN, weil sie
         dort die Frage einordnet, statt sie zu verdecken. */
      /* v1283: Marcels Punkt „das Modal ist sehr klein". 740 px waren fuer
         EINE Spalte gedacht; seit v1281 stehen zwei nebeneinander, und der
         rechten blieben 196 px - genug fuer einen Oberbegriff, zu wenig
         fuer die Werte. Jetzt 1080 px, die Spalte bekommt 300. Nur im
         Sprechlauf-Modus: die anderen Dialoge sind schmal richtig. */
      /* v1286: Marcels Befund "das Modal ist generell ein bisschen klein" -
         auch nach v1283. Jetzt 1240 px breit und bis 94 vh hoch; die Spalte
         bekommt 330, der Verlauf 410 px. Damit passen 11 Bloecke ohne
         Scrollen ins Bild. */
      /* ═══ v1290 · Das Modal atmet mit dem Fenster ═════════════════════
         Feste 410 px fuer Verlauf und Spalte waren der Grund, warum von
         16 Bloecken nur 11 zu sehen waren (gemessen: Inhalt 644 px). Jetzt
         wachsen beide mit der Fensterhoehe und bleiben gleich hoch. */
      '.oabi-ov.vi-mode .oabi-modal{width:min(1240px,100%);max-height:94vh}',
      '@media(max-width:1280px){.oabi-ov.vi-mode .oabi-modal{width:min(1000px,100%)}}',
      '@media(max-width:1040px){.oabi-ov.vi-mode .oabi-modal{width:min(860px,100%)}}',
      /* v1300: Marcels zweiter Weg — „oder wir machen das Modal noch ein
         bisschen größer". Im geführten Dialog von 94 auf 97 vh; bei 987 px
         Fensterhöhe sind das 30 px mehr, die direkt in die Bühne fließen.
         Weiter als 97 wäre falsch: das Modal braucht sichtbaren Rand, sonst
         sieht es aus wie eine eigene Seite und der Weg zurück fehlt. */
      '.oabi-ov.vi-mode.vi-dialog .oabi-modal{max-height:97vh;width:min(1360px,100%)}',


      /* ═══ v1290 · DIE ÜBERSICHTSSPALTE ════════════════════════════════
         EINE Regel je Klasse. Vorher standen zwei `.vi-rf-st`-Regeln im
         selben Stylesheet (`display:block` und `display:flex`); bei
         gleicher Spezifitaet gewinnt die spaetere, und damit stand der
         Blockname NEBEN den Werten statt darueber. Der Kaskaden-Walker
         hat es gezeigt, `matches()` haette es verschwiegen. */
      '.vi-rf-stand{border:1px solid rgba(42,39,39,.14);border-radius:12px;',
      '  padding:0;background:var(--wl-fbf8f2, #FBF8F2);display:flex;flex-direction:column;',
      '  height:min(58vh,560px);overflow:hidden}',
      '.vi-rf-stand-kopf{display:flex;align-items:center;justify-content:space-between;gap:8px;',
      '  padding:10px 13px 9px;flex:0 0 auto;',
      '  border-bottom:1px solid rgba(42,39,39,.13);',
      '  font:700 9.5px/1 "JetBrains Mono",ui-monospace,monospace;letter-spacing:.12em;',
      '  text-transform:uppercase;color:var(--wl-c9a84c, #C9A84C);opacity:.9}',
      '.vi-rf-stand-kopf b{letter-spacing:.04em;opacity:.85}',
      /* Flex-Kind in einem overflow-Container schrumpft, statt zu scrollen
         (FALLEN.md) — deshalb min-height:0 und flex:1 1 auto. */
      '.vi-rf-stand-body{flex:1 1 auto;min-height:0;overflow-y:auto;padding:7px 11px 11px}',

      /* Die Etappen-Ueberschrift in der Spalte. */
      '.vi-rf-gr{display:flex;align-items:center;gap:7px;margin:11px 0 4px;',
      '  font:700 9px/1 "JetBrains Mono",ui-monospace,monospace;letter-spacing:.1em;',
      '  text-transform:uppercase;opacity:.68}',
      '.vi-rf-gr:first-child{margin-top:1px}',
      '.vi-rf-gr-nr{width:14px;height:14px;flex:0 0 14px;border-radius:50%;display:flex;',
      '  align-items:center;justify-content:center;background:rgba(42,39,39,.09);font-size:8px}',
      '.vi-rf-gr-n{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.vi-rf-gr-z{opacity:.7}',

      /* Eine Zeile je Block: Zeichen · Name · Werte kompakt. */
      '.vi-rf-st{display:block;padding:0;opacity:.62;',
      '  font:400 12px/1.3 Inter,system-ui,sans-serif}',
      '.vi-rf-st-k{display:flex;align-items:baseline;gap:6px;padding:3px 0;border-radius:6px}',
      '.vi-rf-st.hatwerte .vi-rf-st-k{cursor:pointer}',
      '.vi-rf-st.hatwerte:hover .vi-rf-st-k{background:rgba(42,39,39,.055)}',
      '.vi-rf-st .z{width:10px;flex:0 0 10px;text-align:center;',
      '  font:600 10px/1.35 "JetBrains Mono",ui-monospace,monospace}',
      '.vi-rf-st .n{flex:0 0 auto;max-width:47%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.vi-rf-st .v{flex:1 1 auto;min-width:0;text-align:right;overflow:hidden;',
      '  text-overflow:ellipsis;white-space:nowrap;',
      '  font:600 11px/1.35 "JetBrains Mono",ui-monospace,monospace;color:#3FA56C}',
      '.vi-rf-st .v.vorbelegt{color:#8A837F;font-weight:400}',
      '.vi-rf-st.ok{opacity:1} .vi-rf-st.ok .z{color:#3FA56C}',
      '.vi-rf-st.vor{opacity:.78} .vi-rf-st.vor .z{color:#8A837F}',
      '.vi-rf-st.weg{opacity:.4} .vi-rf-st.weg .z{color:#B8625C}',
      /* ═══ v1384 · DAS GEFRAGTE FELD MUSS MAN SEHEN ══════════════════
         Marcels Wunsch: „mehr animation immer das feld was gefragt ist
         nach unten und farblich gekennzeichnet. das muss schlau sein und
         interaktiv."

         Bisher trug die aktive Zeile NUR Textfarbe und Fettschrift — in
         einer Spalte mit zwanzig Zeilen, von denen die erledigten
         ebenfalls voll deckend sind (`.ok{opacity:1}`), ist das zu wenig
         Unterschied. Jetzt bekommt sie eine FLAECHE mit goldenem Balken
         links, und beim Wechsel laeuft ein kurzes Aufleuchten, damit das
         Auge dem Sprung folgen kann. */
      '.vi-rf-st.dran{opacity:1;font-weight:600}',
      '.vi-rf-st.dran .vi-rf-st-k{position:relative;padding:5px 8px 5px 10px;',
      '  background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 13%, transparent);',
      '  box-shadow:inset 3px 0 0 0 var(--wl-c9a84c, #C9A84C);',
      '  transition:background .18s ease}',
      '.vi-rf-st.dran .z{color:var(--wl-c9a84c, #C9A84C)}',
      '.vi-rf-st.dran .n{color:var(--wl-e8cc7a, #E8CC7A)}',
      /* Das Aufleuchten haengt an einer Klasse, die JS kurz setzt — nicht
         an `.dran` selbst. Sonst liefe es bei jedem Neuzeichnen der
         Spalte erneut, und die passiert bei jeder Antwort mehrfach. */
      '.vi-rf-st.dran.frisch .vi-rf-st-k{animation:viRfDran .9s ease-out}',
      '@keyframes viRfDran{',
      '  0%{background:color-mix(in srgb, var(--wl-e8cc7a, #E8CC7A) 52%, transparent);',
      '     box-shadow:inset 3px 0 0 0 var(--wl-e8cc7a, #E8CC7A), 0 0 0 4px color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 22%, transparent)}',
      '  100%{background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 13%, transparent);',
      '     box-shadow:inset 3px 0 0 0 var(--wl-c9a84c, #C9A84C), 0 0 0 0 transparent}}',
      /* Wer die Reihenfolge selbst bestimmen will, klickt eine offene
         Zeile an. Das ist der „interaktiv"-Teil des Wunsches. */
      '.vi-rf-st.springbar .vi-rf-st-k{cursor:pointer}',
      '.vi-rf-st.springbar:hover .vi-rf-st-k{',
      '  background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 9%, transparent);',
      '  box-shadow:inset 3px 0 0 0 color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 45%, transparent)}',
      '@media (prefers-reduced-motion: reduce){',
      '  .vi-rf-st.dran.frisch .vi-rf-st-k{animation:none}}',
      /* Die Einzelwerte: erst beim Klick, dann sauber im Raster. */
      '.vi-rf-st-w{display:none}',
      '.vi-rf-st.auf .vi-rf-st-w{display:grid;grid-template-columns:minmax(0,1fr) auto;',
      '  gap:1px 10px;align-items:baseline;margin:2px 0 6px 16px;',
      '  padding:5px 8px;border-radius:7px;background:rgba(42,39,39,.055)}',
      '.vi-rf-st-w span{display:contents}',
      '.vi-rf-st-w i{font-style:normal;opacity:.6;font:400 10.5px/1.5 Inter,system-ui,sans-serif;',
      '  white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.vi-rf-st-w b{font:600 11px/1.5 "JetBrains Mono",ui-monospace,monospace;color:#3FA56C;',
      '  text-align:right;white-space:nowrap}',
      '.vi-rf-st-w b.vorbelegt{color:#8A837F;font-weight:400}',

      /* ═══ v1290b · Das Modal scrollt nicht mehr ═══════════════════════
         Gemessen: Buehne 560 + Band 24 + Kopfzeile 33 + Mikro 59 +
         Eingabe 43 + Knoepfe 33 = 752 px in einem Body von 699. Man
         musste scrollen, um das Mikrofon zu sehen — bei einem Dialog,
         dessen ganzer Sinn das Mikrofon ist.
         Jetzt bestimmt der PLATZ die Hoehe des Verlaufs, nicht eine feste
         Zahl: alles ausser der Buehne ist `flex:0 0 auto`, die Buehne
         nimmt den Rest. `min-height:0` ist dabei Pflicht — ein Flex-Kind
         schrumpft sonst nicht unter seinen Inhalt (FALLEN.md). */
      '.oabi-ov.vi-mode.vi-dialog .oabi-body{display:flex;flex-direction:column;overflow:hidden}',
      '.oabi-ov.vi-mode.vi-dialog #vi-frage{display:flex;flex-direction:column;flex:1 1 auto;min-height:0}',
      '.oabi-ov.vi-mode.vi-dialog .vi-rf-kopfzeile,',
      '.oabi-ov.vi-mode.vi-dialog #vi-rf-band,',
      '.oabi-ov.vi-mode.vi-dialog .vi-rf-dran,',
      '.oabi-ov.vi-mode.vi-dialog .vi-rf-mikro,',
      '.oabi-ov.vi-mode.vi-dialog .vi-rf-zeile,',
      '.oabi-ov.vi-mode.vi-dialog .vi-rf-neben{flex:0 0 auto}',
      '.oabi-ov.vi-mode.vi-dialog .vi-rf-buehne{flex:1 1 auto;min-height:0}',
      '.oabi-ov.vi-mode.vi-dialog .vi-rf-chat,',
      '.oabi-ov.vi-mode.vi-dialog .vi-rf-stand{height:100%;min-height:180px}',
      /* v2379 · TEXT UEBER TEXT im Modul-25-Video (Marcel 19.10.2026). GEMESSEN bei
         653 px Fensterhoehe: die Buehne schrumpft auf 193 px, ihre Rasterzeile blieb
         aber „auto" = 220 px (min-height 180 + Inhalt) - Chat und „Was schon steht"
         ragten 27 px aus der Buehne in Mikrofonzeile und Leiste. Die Zeile nimmt jetzt
         genau die Buehnenhoehe, beide Spalten scrollen in sich. */
      '.oabi-ov.vi-mode.vi-dialog .vi-rf-buehne{grid-template-rows:minmax(0,1fr)}',
      '.oabi-ov.vi-mode.vi-dialog .vi-rf-buehne > .vi-rf-chat,',
      '.oabi-ov.vi-mode.vi-dialog .vi-rf-buehne > .vi-rf-stand{min-height:0}',
      /* ═══ v1303 · Tablet: die Liste war breiter als das Gespräch ═════════
         Marcels Vorgabe vom 11.09.2026: „wichtig ist auch, dass beide
         Sprachaufzeichnungen für Tablet und Handy funktionieren."

         GEMESSEN im gleich-Origin-iframe bei 767 px (Tablet hochkant):
         der Umbruch stand bei 720 px und griff deshalb NICHT. Ergebnis
         zweispaltig — Gespräch **330 px**, Liste **340 px**. Die
         Nebenspalte war breiter als die Hauptsache.

         Der Umbruch liegt jetzt bei 900 px, genau wie beim freien Weg
         (`.vi-frei-buehne`). Zwei Wege mit demselben Problem sollen
         denselben Schwellenwert haben — sonst bricht das eine Fenster um
         und das andere nicht, auf demselben Gerät.

         Dazwischen, zwischen 900 und 1100 px, wird die Liste schmaler
         statt zu verschwinden: 340 px sind für einen 1000-px-Dialog zu
         viel, aber die Spalte ganz zu opfern wäre zu früh. */
      '.vi-rf-buehne{display:grid;grid-template-columns:1fr 340px;gap:16px;align-items:stretch}',
      '@media(max-width:1100px){.vi-rf-buehne{grid-template-columns:1fr 270px;gap:12px}}',
      '@media(max-width:900px){.vi-rf-buehne{grid-template-columns:1fr;gap:12px}',
      '  .vi-rf-stand{order:-1}',
      '  .oabi-ov.vi-mode.vi-dialog .vi-rf-stand{height:auto;max-height:150px}}',
      '.vi-rf-chat{height:min(58vh,560px);overflow-y:auto;display:flex;flex-direction:column;gap:11px;',
      '  padding:2px 4px 2px 2px}',
      '.vi-rf-blase{max-width:82%;padding:11px 14px;border-radius:14px;font-size:14px;line-height:1.45;',
      '  animation:viRfAuf .3s ease both}',
      '@keyframes viRfAuf{from{opacity:0;transform:translateY(7px)}to{opacity:1;transform:none}}',
      '.vi-rf-co{align-self:flex-start;background:var(--wl-fffdf7, #FFFDF7);border-top-left-radius:5px;',
      '  border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 26%, transparent)}',

      /* ═══ v1306 · Die Frage, die GERADE gilt ═══════════════════════════
         Marcels Vorgabe: „das wäre gut, dass man sieht, dass man das
         nochmal visualisiert, was gerade aktuell ist … vielleicht einfach
         den Hintergrund farblich anders darstellen oder ein bisschen
         aufleuchten lassen, den Rahmen aufscheinen lassen."

         Im Verlauf sehen alle Co-Pilot-Blasen gleich aus — die Frage von
         vor drei Antworten so wie die, die gerade offen ist. Wer nach
         einer längeren Auskunft zurückkommt, sucht.

         Die aktuelle Frage bekommt deshalb einen goldenen Rand und einen
         kurzen Puls. `animation` läuft EINMAL, nicht dauernd: ein Rahmen,
         der pulsiert, solange man tippt, ist Unruhe, kein Hinweis. */
      '.vi-rf-blase.vi-rf-dran-blase{border-color:var(--wl-c9a84c, #C9A84C);',
      '  box-shadow:0 0 0 1px color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 45%, transparent),',
      '  0 3px 16px -6px color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 60%, transparent);',
      '  animation:viDranAuf .9s ease-out 1}',
      '@keyframes viDranAuf{',
      '  0%{box-shadow:0 0 0 0 color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 70%, transparent)}',
      '  55%{box-shadow:0 0 0 5px color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 22%, transparent)}',
      '  100%{box-shadow:0 0 0 1px color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 45%, transparent),',
      '       0 3px 16px -6px color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 60%, transparent)}}',
      '@media (prefers-reduced-motion: reduce){.vi-rf-blase.vi-rf-dran-blase{animation:none}}',
      '.vi-rf-ich{align-self:flex-end;border-top-right-radius:5px;',
      '  background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 14%, transparent);',
      '  border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 30%, transparent)}',
      '.vi-rf-wer{font:700 9px/1 "JetBrains Mono",ui-monospace,monospace;letter-spacing:.12em;',
      '  text-transform:uppercase;margin-bottom:6px;opacity:.65}',
      '.vi-rf-co .vi-rf-wer{color:var(--wl-c9a84c, #C9A84C);opacity:.85}',
      '.vi-rf-ich .vi-rf-wer{text-align:right}',
      '.vi-rf-treffer{margin-top:8px;padding-top:8px;border-top:1px dashed rgba(42,39,39,.16);',
      '  font:600 11.5px/1.5 "JetBrains Mono",ui-monospace,monospace;color:#3FA56C}',
      '.vi-rf-zaehler{font:600 10.5px/1 "JetBrains Mono",monospace;opacity:.5;margin-top:7px}',
      /* v1359: der Unterschied zwischen zwei gleich klingenden Feldern.
         Kein Fehlerton - es ist kein Fehler, sondern eine Klarstellung. */
      '.vi-rf-unterschied{margin-top:9px;padding:8px 11px;border-radius:8px;' +
        'background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 9%, transparent);border-left:2px solid var(--wl-c9a84c,#C9A84C);' +
        'font-size:12px;line-height:1.5;opacity:.9}',


      /* ═══ v1299 · Die Pillen mit den Schlagwörtern ═══════════════════════
         Marcels Vorgabe: „hinter den Fragen noch Pillen mit den
         Schlagwörtern, die gefragt sind."

         SIE WAREN IN v1298 SCHON DA — ohne eine einzige CSS-Regel. Im
         Browser stand deshalb „PLZOrtStraßeHausnummer" als ein Wort.
         Genau die Falle, die ich am selben Tag in FALLEN.md geschrieben
         habe: eine Existenzprüfung ist keine Abnahme. Vier `.vi-rf-pille`
         im DOM heißt nicht, dass man vier Pillen sieht. */
      /* v1619 · Der feste Fragestreifen ueber dem Verlauf. Er ist die
         AUFGABE, nicht die Chronik - deshalb ruhig, aber deutlich. */
      '.vi-rf-frage{margin:0 2px 10px;padding:11px 14px;border-radius:12px;',
      'background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 9%, transparent);',
      'border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 30%, transparent);',
      'flex:0 0 auto}',
      '.vi-rf-frage-txt{font-size:14.5px;line-height:1.45;font-weight:600}',
      '.vi-rf-frage .vi-rf-offen{background:transparent;border:0;padding:6px 0 0;margin:0}',
      '@media(max-width:600px){.vi-rf-frage{margin:0 2px 7px;padding:9px 11px}',
      '  .vi-rf-frage-txt{font-size:13.5px}}',
      '.vi-rf-pillen{display:flex;flex-wrap:wrap;gap:5px;margin-top:9px}',
      /* v1616 · Die Ablesehilfe: was noch offen ist, mit Beispiel. Sie
         steht UNTER den Pillen und ist ruhiger als sie - die Pillen
         zeigen den Stand, diese Zeile sagt, was zu tun ist. */
      '.vi-rf-offen{display:flex;flex-direction:column;gap:3px;margin-top:8px;',
      'padding:8px 10px;border-radius:9px;font-size:12px;line-height:1.45;',
      'background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 7%, transparent);border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 22%, transparent)}',
      '.vi-rf-offen-feld{display:block}',
      '.vi-rf-offen-feld b{font-weight:600}',
      '.vi-rf-bsp{opacity:.72}',
      '.vi-rf-pille{display:inline-flex;align-items:center;gap:4px;',
      '  padding:3px 9px;border-radius:99px;white-space:nowrap;',
      '  font:600 11px/1.35 Inter,system-ui,sans-serif;',
      '  border:1px solid rgba(42,39,39,.20);color:rgba(42,39,39,.78);',
      '  background:rgba(42,39,39,.035)}',
      /* Was schon steht, ist gruen und abgehakt — Statusfarben bleiben in
         jeder Marke gleich (CLAUDE.md), deshalb kein --wl-Token. */
      '.vi-rf-pille.da{border-color:rgba(63,165,108,.45);color:#2f7d51;',
      '  background:rgba(63,165,108,.10)}',
      '.vi-rf-pille.da i{font-style:normal;font-size:10px;line-height:1}',

      /* ═══ v1299 · Mehr Platz für Gespräch und Liste ══════════════════════
         Marcels Befund: „das kann man alles ein bisschen kleiner machen,
         dass das Feld, wo die Ein- und Ausgaben gemacht werden, ein
         bisschen größer zu sehen ist."

         GEMESSEN im laufenden Dialog (Fenster 987 px hoch):

           Modal gesamt      929
             Markenleiste     60
             Kopf mit Titel  101
             Körper          699  ← davon Bühne nur 367
             Fußleiste        66

         Es fehlt nicht an Platz — er wird oben und unten verbraucht. Der
         Kopf trägt bei JEDEM Durchlauf denselben Erklärtext, den man
         einmal liest; die Bühne darunter trägt das Gespräch.

         Alles hier gilt NUR im Sprechlauf-Dialog (`.vi-mode.vi-dialog`),
         damit andere Modale mit derselben Hülle unberührt bleiben. */
      '.oabi-ov.vi-mode.vi-dialog .bdg-brand{padding-top:8px;padding-bottom:8px}',
      '.oabi-ov.vi-mode.vi-dialog .bdg-hero{padding:9px 22px 8px}',
      '.oabi-ov.vi-mode.vi-dialog .oabi-head h3{font-size:17px;margin:1px 0 0}',
      /* NACHGEMESSEN: der Erklärsatz ist `.oabi-sub`, kein `<p>` — eine
         Regel auf `p` traf hier gar nichts, und `.bdg-hero` wuchs dabei
         von 101 auf 120 px, statt zu schrumpfen.

         Er verschwindet jetzt ganz, und zwar NUR im geführten Dialog: was
         er sagt („ich frage der Reihe nach, ‚Weiß ich nicht‘ überspringt,
         ‚Fertig‘ bringt dich zur Übersicht"), steht zwei Zeilen weiter
         unten in der ersten Co-Pilot-Blase UND auf den Knöpfen selbst.
         Dreimal derselbe Hinweis kostet 38 px an der Stelle, an der
         Marcel mehr sehen will. */
      '.oabi-ov.vi-mode.vi-dialog .oabi-sub{display:none}',
      '.oabi-ov.vi-mode.vi-dialog .oabi-foot{padding-top:9px;padding-bottom:9px}',
      /* Der Mikrofon-Streifen: flacher, ohne an Treffsicherheit zu verlieren.
         Die Fläche zum Klicken bleibt über 40 px hoch. */
      /* ═══ v1300 · Der untere Rand, so flach wie möglich ═════════════════
         Marcels Vorgabe: „genauso wie da drunter ‚Ich höre weiter zu‘ und
         allem und auch, ja, wenn man tippen möchte … dass man das alles ein
         bisschen flacher macht, dass dieses Visualisierungsfenster, wo der
         Co-Pilot antwortet, dass das größer ist."

         GEMESSEN vorher: Mikro 53 + Tippzeile 43 + Nebenknöpfe 33 = 129 px
         plus Abstände. Alles davon ist Bedienung, die man kennt, sobald man
         sie einmal gesehen hat.

         Die Klickflächen bleiben über 36 px hoch — flacher wäre auf dem
         Handy nicht mehr sicher zu treffen. */
      '.oabi-ov.vi-mode.vi-dialog .vi-rf-mikro{margin:6px 2px 6px;padding:6px 12px;gap:10px}',
      '.oabi-ov.vi-mode.vi-dialog .vi-rf-zeile input{padding:8px 13px;font-size:13.5px}',
      '.oabi-ov.vi-mode.vi-dialog .vi-rf-neben{margin-top:6px;gap:6px}',
      '.oabi-ov.vi-mode.vi-dialog .vi-rf-neben button{padding:5px 11px;font-size:11.5px}',

      /* ═══ v1299 · Die Liste soll man am Stück sehen ═════════════════════
         Marcels Vorgabe: „dass man die Liste auf einer Seite auf jeden Fall
         komplett sehen kann."

         NACHGEMESSEN: `.vi-rf-stand-body` scrollt längst (`overflow-y:auto`,
         Zeile 2606) — erreichbar war also alles. Der Eindruck entstand
         anders: die Liste endete mitten in „Etappe 4", und eine Liste, die
         ohne Kante abbricht, sieht aus wie eine, die etwas verschweigt.

         Zwei Dinge helfen, nicht eins: mehr Höhe (kommt aus dem
         kompakteren Kopf oben) und eine sichtbare UNTERKANTE, die sagt
         „hier geht es weiter". Der Verlauf steht am Rahmen, nicht am
         scrollenden Inhalt — sonst scrollt er mit und verschwindet.

         `position:relative` am Rahmen ist Pflicht, sonst hängt das
         Pseudoelement am nächsten positionierten Vorfahren — irgendwo
         weit oben im Modal. */
      '.oabi-ov.vi-mode.vi-dialog .vi-rf-stand{min-height:220px;position:relative}',
      '.oabi-ov.vi-mode.vi-dialog .vi-rf-stand::after{content:"";position:absolute;',
      '  left:1px;right:1px;bottom:1px;height:26px;pointer-events:none;border-radius:0 0 11px 11px;',
      '  background:linear-gradient(to top, var(--wl-fbf8f2, #FBF8F2) 22%, transparent)}',
      '.vi-rf-vorschlag{margin-top:9px;padding:8px 11px;border-radius:9px;font:400 12.5px/1.45 Inter,system-ui,sans-serif;',
      '  background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 10%, transparent);',
      '  border:1px dashed color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 30%, transparent)}',
      '.vi-rf-vorschlag b{color:var(--wl-e8cc7a, #E8CC7A)}',
      '.vi-rf-denkt{align-self:flex-start;opacity:.55;font-size:13px;padding:2px}',
      '.vi-rf-denkt i{display:inline-block;width:5px;height:5px;border-radius:50%;',
      '  background:var(--wl-c9a84c, #C9A84C);margin-right:3px;animation:viRfPp 1.1s infinite}',
      '.vi-rf-denkt i:nth-child(2){animation-delay:.18s}.vi-rf-denkt i:nth-child(3){animation-delay:.36s}',
      '@keyframes viRfPp{0%,60%,100%{opacity:.25}30%{opacity:1}}',
      /* Fuss: Lauschzeile und Eingabe */
      /* ═══ v1277 · Sprechen ist der Hauptweg, Tippen der Nebenweg ═══════
         Marcels Frage: „koennte man das jetzt so machen dass man direkt
         sprechen kann anstatt tippen?" - Es GING schon, aber es sah nicht
         so aus: der Cursor sprang ins Tippfeld, und dass das Mikrofon
         laeuft, stand als graue Zeile in 12 px darunter. Wer ein blinkendes
         Textfeld sieht, tippt.

         Jetzt steht die Mikrofon-Anzeige gross und mittig ueber der
         Eingabe, mit einem Pegel, der sich BEWEGT, wenn man spricht. Ein
         Ausschlag, den man sieht, beantwortet die Frage „hoert er mich?"
         ohne ein Wort. Das Tippfeld rueckt darunter und heisst nur noch
         „... oder tippen". Und der Fokus springt nicht mehr hinein. */
      /* ═══ v1619 · DER BALKEN NIMMT SICH ZURUECK ══════════════════════
         Marcels Befund: „man sieht unten immer einen grossen Balken mit
         dem Mikrofon und dann noch eine Beschreibung … und dadurch wird
         das Anzeigefenster recht klein."

         Der Kasten trug ZWEI Textzeilen: „Ich hoere zu" und darunter
         „Ich merke selbst, wenn du fertig bist." Die zweite ist eine
         einmalige Erklaerung, die dauerhaft Platz kostet. Sie steht
         jetzt NEBEN der ersten und faellt auf kleinen Schirmen ganz weg -
         wer zehnmal gesprochen hat, braucht sie nicht mehr.

         Dazu schmalere Polsterung und Abstaende. Zusammen sind das rund
         30 Pixel, die der Verlauf bekommt. */
      '.vi-rf-mikro .vi-rf-mikro-txt{display:flex;align-items:baseline;gap:8px;',
      '  flex-wrap:wrap;min-width:0}',
      '.vi-rf-mikro .vi-rf-mikro-txt small{opacity:.62;font-size:11.5px}',
      '@media(max-width:820px){.vi-rf-mikro .vi-rf-mikro-txt small{display:none}}',
      '.vi-rf-mikro{display:flex;align-items:center;gap:12px;margin:9px 2px 8px;padding:8px 13px;',
      '  border-radius:12px;border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 30%, transparent);',
      '  background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 7%, transparent);transition:border-color .2s ease}',
      '.vi-rf-mikro.hoert{border-color:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 70%, transparent)}',
      '.vi-rf-mikro.taub{opacity:.55}',
      /* ═══ v1381 · Anhalten ═══════════════════════════════════════════
         Der angehaltene Kasten muss sich vom tauben unterscheiden: „taub"
         heisst „Freisprechen ist aus", „halt" heisst „ich warte auf dich".
         Deshalb keine weitere Abblendung, sondern ein ruhiger, neutraler
         Rahmen — und der Puls des Mikrofonsymbols steht still.
         Der Knopf traegt Gold nur im Ruhezustand; angehalten wird er
         gefuellt, damit „Weiter" der naechste sichtbare Schritt ist. */
      '.vi-rf-mikro.halt{border-style:dashed;',
      '  border-color:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 34%, transparent);',
      '  background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 3%, transparent)}',
      '.vi-rf-mikro.halt .vi-rf-mikro-icon{animation:none;filter:grayscale(.75);opacity:.7}',
      '.vi-rf-halt{flex:0 0 auto;cursor:pointer;white-space:nowrap;',
      '  font:600 12px/1 var(--font-mono, JetBrains Mono,ui-monospace, monospace);letter-spacing:.02em;',
      '  padding:7px 11px;border-radius:9px;transition:background .15s ease,border-color .15s ease;',
      '  border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 42%, transparent);',
      '  background:transparent;color:var(--wl-c9a84c, #C9A84C)}',
      '.vi-rf-halt:hover{background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 14%, transparent);',
      '  border-color:var(--wl-c9a84c, #C9A84C)}',
      '.vi-rf-halt.an{background:var(--wl-c9a84c, #C9A84C);border-color:var(--wl-c9a84c, #C9A84C);color:#100e08}',
      '.vi-rf-halt.an:hover{background:var(--wl-e8cc7a, #E8CC7A)}',
      '.vi-rf-halt:focus-visible{outline:2px solid var(--wl-e8cc7a, #E8CC7A);outline-offset:2px}',
      '.vi-rf-mikro-icon{width:30px;height:30px;border-radius:50%;flex:0 0 30px;display:flex;',
      '  align-items:center;justify-content:center;font-size:15px;',
      '  background:linear-gradient(160deg, var(--wl-e8cc7a, #E8CC7A), var(--wl-c9a84c, #C9A84C));color:#100e08}',
      '.vi-rf-mikro.hoert .vi-rf-mikro-icon{animation:viRfPuls 1.4s ease-in-out infinite}',
      '@keyframes viRfPuls{0%,100%{box-shadow:0 0 0 0 color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 45%, transparent)}',
      '  60%{box-shadow:0 0 0 9px transparent}}',
      '.vi-rf-mikro-txt{flex:1;min-width:0;font:600 13px/1.35 Inter,system-ui,sans-serif}',
      '.vi-rf-mikro-txt small{display:block;font:400 11.5px/1.3 Inter,system-ui,sans-serif;opacity:.6;margin-top:2px}',
      /* Der Pegel: acht Balken, die der Lautstaerke folgen. */
      '.vi-rf-pegel{display:flex;align-items:flex-end;gap:3px;height:26px;flex:0 0 auto}',
      '.vi-rf-pegel i{width:3px;height:3px;border-radius:2px;background:var(--wl-c9a84c, #C9A84C);',
      '  opacity:.35;transition:height .09s linear, opacity .09s linear}',
      '.vi-rf-lausch{min-height:16px;margin:10px 2px 6px;font:400 12px/1.3 Inter,system-ui,sans-serif;',
      '  opacity:.6;display:flex;align-items:center;gap:7px}',
      '.vi-rf-welle{display:inline-flex;align-items:flex-end;gap:2px;height:12px}',
      '.vi-rf-welle i{width:2px;background:var(--wl-c9a84c, #C9A84C);border-radius:1px;height:3px;',
      '  animation:viRfW .9s ease-in-out infinite}',
      '.vi-rf-welle i:nth-child(2){animation-delay:.15s}.vi-rf-welle i:nth-child(3){animation-delay:.3s}',
      '.vi-rf-welle i:nth-child(4){animation-delay:.45s}',
      '@keyframes viRfW{0%,100%{height:3px}50%{height:12px}}',
      '.vi-rf-zeile{display:flex;gap:8px;align-items:stretch}',
      '.vi-rf-zeile input{flex:1;min-width:0;border-radius:11px;padding:11px 14px;',
      '  border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 40%, transparent);',
      '  background:#fff;color:inherit;font:400 14.5px Inter,system-ui,sans-serif}',
      '.vi-rf-zeile input:focus{outline:none;border-color:var(--wl-c9a84c, #C9A84C)}',
      '.vi-rf-btn{border-radius:11px;padding:0 15px;cursor:pointer;white-space:nowrap;',
      '  border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 40%, transparent);',
      '  background:transparent;color:var(--wl-c9a84c, #C9A84C);',
      '  font:600 12px "JetBrains Mono",ui-monospace,monospace}',
      '.vi-rf-btn:hover{background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 12%, transparent)}',
      '.vi-rf-neben{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap}',
      '.vi-rf-neben button{background:rgba(42,39,39,.04);border:1px solid rgba(42,39,39,.16);',
      '  color:inherit;opacity:.75;border-radius:9px;padding:7px 12px;cursor:pointer;',
      '  font:400 12.5px Inter,system-ui,sans-serif}',
      '.vi-rf-neben button:hover{opacity:1}',
      /* ═══ v1291 · Die Aktionsleiste ═══════════════════════════════════
         Marcels Befund: Angebote in einer Chatblase wandern mit dem
         Verlauf aus dem Bild, und dann weiss niemand, dass noch etwas
         offen ist. Diese Leiste steht fest zwischen Verlauf und Mikrofon.
         Sie traegt IMMER die aktuelle Frage und, wenn es welche gibt, die
         Angebote — an EINEM Ort, gold umrandet, nicht zu uebersehen. */
      '.vi-rf-dran{margin:12px 2px 2px;border-radius:12px;overflow:hidden;',
      '  border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 34%, transparent);',
      '  background:var(--wl-fffdf7, #FFFDF7)}',
      /* ═══ v1119-WPULS · WO ER GERADE STEHT, LEUCHTET ════════════════════
         Marcels Befund vom 14.09.2026: „vielleicht dass der Rahmen um den
         Co-Pilot einmal so blinkt, wo er gerade steht … vielleicht auch
         einfach die Box, den Rahmen, dass der ein bisschen leuchtet oder
         ein bisschen blinkt, wo er ist, und die Box dahinter vielleicht
         auch eine andere Farbe."

         Die Leiste sagt seit v1291, WAS offen ist. Sie sagte nicht, DASS
         etwas offen ist — ein ruhiger goldener Rahmen sieht aus wie jeder
         andere Kasten auf der Seite.

         DREI ZUSTÄNDE, drei Bilder:
           data-zustand="frage"   ruhig gold, eine Frage wartet
           data-zustand="angebot" pulsierender Rahmen, eine Entscheidung
           data-zustand="hoert"   grüner Schein, das Mikrofon nimmt auf

         Der Puls läuft drei Runden und hält dann an — ein Rahmen, der
         ewig blinkt, wird nach einer Minute übersehen und nervt bis
         dahin. `prefers-reduced-motion` schaltet ihn ganz ab. */
      '@keyframes viPuls{0%{box-shadow:0 0 0 0 color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 55%, transparent)}',
      '  70%{box-shadow:0 0 0 7px color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 0%, transparent)}',
      '  100%{box-shadow:0 0 0 0 color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 0%, transparent)}}',
      '@keyframes viHoert{0%,100%{box-shadow:0 0 0 0 rgba(63,165,108,.5)}',
      '  60%{box-shadow:0 0 0 6px rgba(63,165,108,0)}}',
      '.vi-rf-dran[data-zustand="angebot"]{animation:viPuls 1.6s ease-out 3;',
      '  border-color:var(--wl-c9a84c, #C9A84C)}',
      '.vi-rf-dran[data-zustand="angebot"] .vi-dran-a{',
      '  background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 17%, transparent)}',
      '.vi-rf-dran[data-zustand="angebot"] .vi-dran-lbl{color:var(--wl-b8932f, #b8932f);font-size:10px}',
      /* v1119c-WZWEI: die Aufnahme laeuft ueber OUTLINE, der Puls ueber
         box-shadow — so koennen beide gleichzeitig zu sehen sein. Vorher
         gewann das Zuhoeren immer, und weil das Mikrofon im
         Freisprechmodus dauernd laeuft, sah man den Puls nie. */
      '.vi-rf-dran[data-hoert="1"]{outline:2px solid #3FA56C;outline-offset:2px}',
      '.vi-rf-dran[data-hoert="1"] .vi-dran-f i{color:#3FA56C;animation:viHoert 1.9s ease-out infinite;',
      '  border-radius:50%}',
      /* Der Nein-Knopf steht neben den Abrufen, sieht aber nicht aus wie
         einer: ein Angebot und seine Ablehnung duerfen nicht gleich
         aussehen, sonst klickt man daneben. */
      '.vi-dran-btn.nein{background:transparent;color:var(--vi-muted, #6b6257);',
      '  border:1px dashed rgba(42,39,39,.26);box-shadow:none;font-weight:600}',
      '.vi-dran-btn.nein:hover:not(:disabled){background:rgba(42,39,39,.05);transform:none;',
      '  box-shadow:none;color:#2A2727}',
      '.vi-dran-btn.nein b{font-size:13px;opacity:.7}',
      '@media (prefers-reduced-motion:reduce){',
      '  .vi-rf-dran[data-zustand="angebot"],.vi-rf-dran[data-hoert="1"] .vi-dran-f i{animation:none}',
      '  .vi-kopf-bar i{transition:none}}',
      /* v1300: flacher. Die Zeile mit der Frage trug 9 px oben und unten
         und eine Zeilenhöhe von 1.45 — zusammen fast 40 px für einen Satz. */
      '.vi-dran-f{display:flex;gap:8px;align-items:baseline;padding:6px 13px;',
      '  font:400 12px/1.35 Inter,system-ui,sans-serif}',
      '.vi-dran-f i{font-style:normal;color:var(--wl-c9a84c, #C9A84C);font-weight:700}',
      '.vi-dran-f span{flex:1;min-width:0}',
      '.vi-dran-f b{font-weight:700}',
      /* Die Knopfreihe liegt jetzt in EINER Zeile mit ihrer Beschriftung —
         das spart die 7 px Abstand darunter und eine ganze Textzeile. */
      '.vi-dran-a{display:flex;align-items:center;flex-wrap:wrap;gap:6px;',
      '  padding:6px 13px 6px;border-top:1px dashed rgba(42,39,39,.14);',
      '  background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 9%, transparent)}',
      '.vi-dran-lbl{flex:0 0 auto;margin:0 3px 0 0;',
      '  font:700 9px/1 "JetBrains Mono",ui-monospace,monospace;letter-spacing:.11em;',
      '  text-transform:uppercase;color:var(--wl-b8932f, #b8932f)}',
      '.vi-dran-btn{display:inline-flex;align-items:center;gap:7px;margin:0;',
      '  border-radius:10px;padding:8px 14px;cursor:pointer;',
      '  border:1px solid var(--wl-c9a84c, #C9A84C);',
      '  background:linear-gradient(160deg, var(--wl-e8cc7a, #E8CC7A), var(--wl-c9a84c, #C9A84C));',
      '  color:#221c08;font:700 12.5px Inter,system-ui,sans-serif;',
      '  box-shadow:0 1px 3px rgba(42,39,39,.14);transition:transform .12s ease, box-shadow .12s ease}',
      '.vi-dran-btn:hover:not(:disabled){transform:translateY(-1px);box-shadow:0 3px 9px rgba(42,39,39,.2)}',
      '.vi-dran-btn:disabled,.vi-dran-btn.laeuft{opacity:.5;cursor:default;transform:none}',
      '.vi-dran-btn b{font-size:14px;line-height:1}',
      '.vi-dran-btn i{font-style:normal;font-size:10px;font-weight:600;padding:2px 7px;',
      '  border-radius:99px;background:rgba(42,39,39,.14)}',
      /* v1300: EINE Zeile, die dem Zeiger folgt — nicht mehr eine je Knopf.
         Zwei Zeilen Höhe sind der Deckel: was länger ist, wird abgeschnitten
         statt die Leiste wachsen zu lassen. Der volle Text steht im
         `title` des Knopfes. */
      '.vi-dran-t{margin:0;padding:5px 13px 7px;font:400 11.5px/1.4 Inter,system-ui,sans-serif;',
      '  opacity:.72;background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 9%, transparent);',
      '  display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}',
      /* Die Begruendungen der Lage-Recherche. */
      '.vi-lg-t{margin:7px 0 0;font:400 11.5px/1.55 Inter,system-ui,sans-serif;opacity:.85}',
      '.vi-lg-t b{display:block;font:700 9.5px/1 "JetBrains Mono",ui-monospace,monospace;',
      '  letter-spacing:.09em;text-transform:uppercase;color:var(--wl-b8932f, #b8932f);margin-bottom:3px}',
      '.vi-adr{display:inline-block;padding:3px 10px;border-radius:8px;',
      '  background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 16%, transparent);',
      '  font:700 13.5px/1.35 "JetBrains Mono",ui-monospace,monospace}',
      /* ═══ v1288 · Das Etappenband ══════════════════════════════════════
         Steht ueber dem Verlauf und beantwortet die Frage, die ein
         Fragezaehler nicht beantwortet: nicht „die wievielte Frage",
         sondern „wovon handelt das hier gerade und was kommt danach". */
      /* ═══ v1290 · Das Etappenband als Weg, nicht als Etikettenreihe ═══
         Verbindungslinie, runder Punkt, Fortschritt je Etappe. Erst die
         Linie macht aus einer Reihe von Namen einen Weg, auf dem man
         sieht, wie weit man ist. */
      '#vi-rf-band{margin:0 2px 14px}',
      '.vi-et-band{display:flex;align-items:flex-start;gap:0;flex-wrap:wrap}',
      '.vi-et{display:flex;align-items:center;gap:8px;flex:1 1 auto;min-width:0;opacity:.52}',
      '.vi-et-linie{flex:1 1 auto;min-width:12px;height:2px;border-radius:2px;',
      '  background:rgba(42,39,39,.15);margin:0 4px}',
      '.vi-et.fertig .vi-et-linie,.vi-et.jetzt .vi-et-linie{background:var(--wl-c9a84c, #C9A84C);opacity:.55}',
      '.vi-et-punkt{width:22px;height:22px;flex:0 0 22px;border-radius:50%;display:flex;',
      '  align-items:center;justify-content:center;background:rgba(42,39,39,.07);',
      '  border:1px solid rgba(42,39,39,.18);',
      '  font:700 10px/1 "JetBrains Mono",ui-monospace,monospace}',
      '.vi-et-txt{display:flex;flex-direction:column;gap:2px;min-width:0}',
      '.vi-et-txt b{font:600 11px/1.2 Inter,system-ui,sans-serif;white-space:nowrap;',
      '  overflow:hidden;text-overflow:ellipsis}',
      '.vi-et-txt small{font:600 9px/1 "JetBrains Mono",ui-monospace,monospace;opacity:.6}',
      '.vi-et.fertig{opacity:.9}',
      '.vi-et.fertig .vi-et-punkt{background:#3FA56C;border-color:#3FA56C;color:#08130c}',
      '.vi-et.jetzt{opacity:1}',
      '.vi-et.jetzt .vi-et-punkt{border-color:var(--wl-c9a84c, #C9A84C);color:#100e08;',
      '  background:linear-gradient(160deg, var(--wl-e8cc7a, #E8CC7A), var(--wl-c9a84c, #C9A84C));',
      '  box-shadow:0 0 0 3px color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 18%, transparent)}',
      '.vi-et.jetzt .vi-et-txt b{color:var(--wl-e8cc7a, #E8CC7A)}',
      '@media(max-width:820px){.vi-et-txt small{display:none}}',
      /* ═══ v1288 · Die Score-Karte im Verlauf ══════════════════════════
         Sie sitzt IN einer Co-Pilot-Blase, deshalb kein eigener Rahmen um
         das Ganze, sondern eine abgesetzte Flaeche darin. */
      /* v1299: Volle Breite für Blasen, die eine Score-Karte tragen —
         siehe `_rfBlase`. Die Zahl darf nicht eingerückt sitzen. */
      '.vi-rf-blase.vi-rf-karte{max-width:100%;width:100%}',
      '.vi-sc{margin:11px -4px 2px;padding:14px 15px;border-radius:12px;',
      '  background:var(--wl-fbf6e9, #FBF6E9);border:1px solid rgba(42,39,39,.20);',
      /* Ein Hauch Schatten hebt die Karte aus der Blase heraus. Ohne ihn
         steht Creme auf Creme und die Kante verschwindet — genau das
         „schlecht sehen" aus Marcels Rückmeldung. */
      '  box-shadow:0 2px 10px -4px rgba(27,24,21,.22)}',
      '.vi-sc-kopf{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:2px}',
      '.vi-sc-titel{font:700 9.5px/1 "JetBrains Mono",ui-monospace,monospace;letter-spacing:.12em;',
      '  text-transform:uppercase;color:var(--wl-c9a84c, #C9A84C);opacity:.9}',
      '.vi-sc-pille{border:1px solid;border-radius:99px;padding:3px 9px;',
      '  font:700 9.5px/1 "JetBrains Mono",ui-monospace,monospace;letter-spacing:.1em}',
      /* ═══ v1292 · Die grosse Zahl ══════════════════════════════════════
         Sie zaehlt hoch, sie leuchtet, und darunter faehrt ein Balken aus.
         Das Leuchten haengt an der STUFE: ab 85 kraeftig, ab 70
         zurueckhaltend, darunter gar nicht — ein schwacher Deal, der
         leuchtet, waere eine Luege in Lichtform. */
      '.vi-sc-zahl{display:flex;align-items:baseline;gap:7px;flex-wrap:wrap;',
      '  font:700 40px/1.05 "Space Grotesk",system-ui,sans-serif;margin:6px 0 8px}',
      '.vi-sc-zahl-n{font-variant-numeric:tabular-nums;letter-spacing:-.02em}',
      '.vi-sc-zahl small{font:600 12px/1 "JetBrains Mono",ui-monospace,monospace;opacity:.4}',
      '.vi-sc-zahl em{font-style:normal;margin-left:auto;font:700 11px/1 "JetBrains Mono",ui-monospace,monospace;',
      '  letter-spacing:.1em;text-transform:uppercase;opacity:.55;align-self:center}',
      '.vi-sc-zahl.gut .vi-sc-zahl-n{text-shadow:0 0 14px color-mix(in srgb, currentColor 45%, transparent)}',
      '.vi-sc-zahl.top .vi-sc-zahl-n{text-shadow:0 0 10px color-mix(in srgb, currentColor 60%, transparent),',
      '  0 0 28px color-mix(in srgb, currentColor 40%, transparent);animation:viScGlanz 2.6s ease-in-out infinite}',
      '@keyframes viScGlanz{0%,100%{filter:brightness(1)}50%{filter:brightness(1.18)}}',
      '@media (prefers-reduced-motion: reduce){.vi-sc-zahl.top .vi-sc-zahl-n{animation:none}}',
      '.vi-sc-bar{height:5px;border-radius:99px;background:rgba(42,39,39,.09);overflow:hidden;margin:0 0 12px}',
      '.vi-sc-bar i{display:block;height:100%;width:0;border-radius:99px;',
      '  transition:width 1.1s cubic-bezier(.22,.9,.3,1)}',
      /* Das Fazit in einem Satz — das erste, was man liest. */
      '.vi-sc-fazit{margin:0 0 11px;padding:9px 12px;border-radius:9px;',
      '  font:400 13px/1.5 Inter,system-ui,sans-serif;',
      '  background:rgba(42,39,39,.05);border-left:3px solid rgba(42,39,39,.2)}',
      '.vi-sc-fazit.top{background:rgba(63,165,108,.13);border-left-color:#3FA56C}',
      '.vi-sc-fazit.gut{background:rgba(63,165,108,.08);border-left-color:#3FA56C}',
      '.vi-sc-fazit.schwach{background:rgba(184,98,92,.1);border-left-color:#B8625C}',
      /* Break-even */
      '.vi-sc-be{margin-top:11px;padding:9px 12px;border-radius:9px;',
      '  background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 10%, transparent);',
      '  font:400 12.5px/1.55 Inter,system-ui,sans-serif}',
      '.vi-sc-be>b{display:inline-block;margin-right:7px;',
      '  font:700 9.5px/1 "JetBrains Mono",ui-monospace,monospace;letter-spacing:.1em;',
      '  text-transform:uppercase;color:var(--wl-b8932f, #b8932f)}',
      '.vi-sc-be small{display:block;margin-top:6px;font-size:10.5px;line-height:1.5;opacity:.62}',
      /* Mietpotenzial */
      '.vi-sc-mp{margin-top:11px;padding:10px 12px;border-radius:9px;',
      '  font:400 12.5px/1.6 Inter,system-ui,sans-serif}',
      '.vi-sc-mp.plus{background:rgba(63,165,108,.1);border:1px solid rgba(63,165,108,.28)}',
      '.vi-sc-mp.minus{background:rgba(184,98,92,.09);border:1px solid rgba(184,98,92,.28)}',
      '.vi-sc-mp>b:first-child{display:block;margin-bottom:4px;',
      '  font:700 9.5px/1 "JetBrains Mono",ui-monospace,monospace;letter-spacing:.1em;text-transform:uppercase}',
      /* v1295 · Wie viel vom Potenzial wirklich erreichbar ist. */
      '.vi-mp-teil{margin-top:10px;padding-top:9px;border-top:1px dashed rgba(42,39,39,.18)}',
      '.vi-mp-z{display:flex;align-items:baseline;justify-content:space-between;gap:10px;',
      '  padding:3px 0;font:400 12.5px/1.5 Inter,system-ui,sans-serif}',
      '.vi-mp-z i{font-style:normal;opacity:.72}',
      '.vi-mp-z b{font:700 13px/1.4 "JetBrains Mono",ui-monospace,monospace;white-space:nowrap}',
      '.vi-mp-teil small{display:block;margin-top:7px;font-size:11px;line-height:1.55;opacity:.68}',
      '.vi-sc-mp.plus>b:first-child{color:#2F7D51}.vi-sc-mp.minus>b:first-child{color:#9E4A45}',
      /* Die Hebel */
      '.vi-sc-hebel{margin-top:12px;padding-top:10px;border-top:1px dashed rgba(42,39,39,.16)}',
      '.vi-sc-hebel>b{display:block;margin-bottom:8px;',
      '  font:700 9.5px/1 "JetBrains Mono",ui-monospace,monospace;letter-spacing:.1em;',
      '  text-transform:uppercase;color:var(--wl-b8932f, #b8932f)}',
      '.vi-sc-hebel>small{display:block;margin-top:8px;font-size:10.5px;opacity:.55}',
      '.vi-hb{display:flex;align-items:flex-start;gap:10px;padding:6px 0;',
      '  border-bottom:1px solid rgba(42,39,39,.06)}',
      '.vi-hb:last-of-type{border-bottom:none}',
      '.vi-hb-p{flex:0 0 auto;min-width:34px;text-align:center;padding:3px 7px;border-radius:7px;',
      '  background:rgba(63,165,108,.16);color:#2F7D51;',
      '  font:700 12px/1.25 "JetBrains Mono",ui-monospace,monospace}',
      '.vi-hb-t{flex:1;min-width:0;font:400 12.5px/1.45 Inter,system-ui,sans-serif}',
      '.vi-hb-t small{display:block;margin-top:2px;font-size:11px;opacity:.62}',
      '.vi-hb-z{flex:0 0 auto;align-self:center;font:700 12px/1 "JetBrains Mono",ui-monospace,monospace;',
      '  opacity:.5}',
      '.vi-sc-gitter{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:2px 16px}',
      '@media(max-width:560px){.vi-sc-gitter{grid-template-columns:1fr}}',
      '.vi-sc-z{display:flex;align-items:baseline;justify-content:space-between;gap:8px;',
      '  padding:3px 0;border-bottom:1px solid rgba(42,39,39,.08)}',
      '.vi-sc-z i{font-style:normal;opacity:.6;font:400 11.5px/1.4 Inter,system-ui,sans-serif}',
      '.vi-sc-z b{font:600 12px/1.4 "JetBrains Mono",ui-monospace,monospace;white-space:nowrap}',
      '.vi-sc-z.gut b{color:#3FA56C} .vi-sc-z.schlecht b{color:#B8625C}',
      '.vi-sc-text{margin-top:10px;font:400 12.5px/1.5 Inter,system-ui,sans-serif;opacity:.9}',
      '.vi-sc-annahmen{margin-top:9px;padding-top:8px;border-top:1px dashed rgba(42,39,39,.16);',
      '  font:400 11px/1.5 Inter,system-ui,sans-serif;opacity:.72}',
      '.vi-sc-annahmen b{opacity:.9}',
      '.vi-sc-weiter{margin-top:10px;font:400 12.5px/1.45 Inter,system-ui,sans-serif;opacity:.8}',
      /* v1378 (C2): Der Wozu-Satz ist Erklaerung, kein Inhalt - er steht
         abgesetzt und leiser als die Frage, damit er sie nicht ueberlagert. */
      '.vi-rf-wozu{margin:9px 0 2px;padding:8px 11px;border-radius:8px;',
      '  border-left:3px solid var(--wl-c9a84c,#C9A84C);',
      '  background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 7%, transparent);',
      '  font:400 12px/1.5 Inter,system-ui,sans-serif;opacity:.88}',
      '.vi-rf-wozu b{font:600 9.5px/1 "JetBrains Mono",ui-monospace,monospace;',
      '  text-transform:uppercase;letter-spacing:.05em;opacity:.6;margin-right:6px}',
      /* Der Tonknopf traegt den Zustand als Farbe mit - ein Schalter, dem
         man nicht ansieht, wo er steht, wird zweimal gedrueckt. */
      '#vi-rf-ton[data-ton="lernen"]{border-color:var(--wl-c9a84c,#C9A84C);',
      '  color:var(--wl-c9a84c,#C9A84C)}',
      '#vi-rf-ton[data-ton="profi"]{border-color:#3FA56C;color:#3FA56C}',

      /* v1376 (C7): zwei Werte nebeneinander. Beide gleich gross, beide mit
         ihrer Herkunft - keiner sieht wichtiger aus als der andere, denn
         welcher stimmt, weiss nur der Nutzer. Gold fuer den abgerufenen
         Wert waere schon eine Empfehlung. */
      '.vi-rf-knf{margin-top:10px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}',
      '@media(max-width:560px){.vi-rf-knf{grid-template-columns:1fr}}',

      /* ═══ v1605 · DER GEFUEHRTE LAUF AUF DEM HANDY ═══════════════════
         Marcel: "auch da kann man auf dem Handy aktuell nicht wirklich
         was sehen. Ich meine den Frag mich durch."

         Gemessen am 25.09.2026 im gleich-Origin-iframe bei 390 px:

           .oabi-body   Hoehe 575, Inhalt braucht 815, overflow-y hidden
           #vi-frage    Hoehe 547, Inhalt braucht 807, overflow-y visible
           #vi-rf-dran  337 px - ueber die HAELFTE des Koerpers
           alle Kinder  flex:0 0 auto

         Weil alles 0 0 auto ist und der Koerper hidden, wird der Inhalt
         NICHT abgeschnitten - er quillt heraus und legt sich auf die
         Geschwister. Nachgewiesen: fuenf echte Ueberlappungen, u. a.
         "Erklaer mir das" ueber dem Etappenband, das Mikrofon-Symbol
         ueber "Geld" und "0/2" ueber "Anhalten".

         Das ist dieselbe Falle wie in FALLEN.md, nur spiegelverkehrt:
         dort schrumpfen Flex-Kinder statt zu scrollen, hier scrollt
         nichts, weil keiner schrumpfen darf.

         DIE ANTWORT IST DIE CHAT-SPALTE, die Marcel selbst
         vorgeschlagen hat. Ein Telefon hat keinen Platz fuer fuenf
         Dinge nebeneinander - Etappenband, Merkliste, Frage, Antworten
         und Aufnahme. Ein Chat hat immer nur EINE Spalte: der Verlauf
         scrollt, die Eingabe steht unten fest. Genau das wird hier
         gebaut - ohne neue Maschinerie, nur mit Stil. */
      /* ═══ v2056 · NICHT NUR SCHMAL, AUCH FLACH ════════════════════════

         GEMESSEN in der Messkabine bei 767x497 und 667x375 (Handy im
         Querformat, kleines Tablet): die gefuehrte Eingabe war dort
         KOMPLETT unbedienbar - 0 von 3 Chips erreichbar, Eingabefeld und
         Uebernehmen ebenfalls nicht.

         Die Ursache ist die Falle aus CLAUDE.md, wortwoertlich: ein
         Flex-Kind in einem overflow-Container schrumpft, statt zu
         scrollen. Die Buehne (.vi-rf-buehne) fiel auf HOEHE 0, waehrend ihr Grid
         (grid-template-rows: 220px 180px) mit overflow:visible darueber
         hinausquoll - die Merkliste lag damit auf der Eingabezeile.

         Das Handy-Layout haette genau das verhindert (dort ist die Buehne
         eine Flex-Spalte, kein Grid). Es hing nur an der BREITE - und ein
         Handy im Querformat ist 667 bis 932 px breit.

         Die zweite Bedingung (max-height:560px) fasst alle flachen Faelle:
           667x375, 844x390, 932x430  Handys quer
           767x497                    kleines Tablet
           ein klein gezogenes Fenster am Schreibtisch

         Ein Schwellenwert auf EINER Achse beschreibt kein Geraet - er
         beschreibt eine Haltung des Geraets. */
      /* ═══ v2059 · AUCH 601-900 px BRAUCHT DAS HANDY-LAYOUT ════════════
         GEMESSEN bei 767x757 (iPad hochkant): nur 1 von 3 Chips
         erreichbar. Dieselbe Ursache wie bei 767x497 vor v2056 - die
         Buehne ist dort ein Grid mit grid-template-rows: 220px 180px
         (= 400 px) in einem 208 px hohen Kasten, bei overflow:visible.
         Der Inhalt quillt heraus: die Merkliste lag bei 203..423, der
         Chat bei 435..615, die Chip-Leiste bei 423..552 - alles
         uebereinander.

         v2056 hat nur die FLACHEN Faelle gefangen. Der Fehler haengt
         aber an der BREITE: bis 900 px ist die zweispaltige Buehne zu
         eng. Das stand schon im Code - Z. 3971 macht sie dort bereits
         einspaltig. Ich folge dieser Entscheidung, statt eine zweite
         danebenzustellen.

         Ein iPad hochkant bekommt damit das Handy-Layout. Das ist
         Absicht: 1 von 3 erreichbaren Knoepfen ist keine Bedienbarkeit,
         und eine andere Anordnung ist erlaubt, wenn sie bedienbar ist. */
      '@media(max-width:900px),(max-height:560px){',
      /* 1 · Der Verlauf scrollt, statt zu quellen. min-height:0 ist
             Pflicht: ohne sie ignoriert ein Flex-Kind das overflow. */
      '  .oabi-ov.vi-mode .oabi-body{overflow-y:auto;-webkit-overflow-scrolling:touch}',
      '  .oabi-ov.vi-mode #vi-frage{overflow-y:auto;min-height:0;flex:1 1 auto}',
      /* ═══ 2 · DAS GESPRAECH BEKOMMT DEN PLATZ ═══════════════════════
         v1606 · Den Chat gibt es hier laengst - #vi-rf-chat mit Co- und
         Du-Blasen. Er wurde nur erdrueckt. Gemessen am 25.09.2026 bei
         390 px:

             #vi-rf-chat     Hoehe 180, Inhalt braucht 577
             .vi-rf-buehne   Hoehe   0, Inhalt braucht 412
             #vi-rf-dran     Hoehe 237

         Die Buehne steht auf flex:1 1 auto - aber es war kein freier
         Platz mehr da, den sie haette nehmen koennen: Kopfzeile, Band,
         Frage, Aufnahme, Uebernehmen und die Nebenknoepfe hatten die
         Hoehe schon aufgebraucht. Also schrumpfte sie auf null, und ihr
         Inhalt quoll ueber die Aufnahme (Chat bei 485, Aufnahme bei
         500 - sie lagen uebereinander).

         Die Nebensache bekam 237 Pixel, das Gespraech 180 von 577.
         Genau das ist "man sieht nichts".

         Jetzt ist die Ordnung die eines Messengers:
             Kopfzeile + Band   oben, schmal
             GESPRAECH          nimmt den ganzen Rest, scrollt
             aktuelle Frage     darunter, gedeckelt
             Nebenknoepfe
             Aufnahme + Uebernehmen   unten festgeklebt          */
      '  .oabi-ov.vi-mode #vi-frage{display:flex;flex-direction:column}',
      /* v1606b · HIER STAND .oabi-ov.vi-mode - ZWEI Klassen, und die
         Regel verlor. Der Kaskaden-Walker zeigte, wogegen:

             .oabi-ov.vi-mode.vi-dialog .vi-rf-buehne{min-height:0}

         DREI Klassen am Vorfahren schlagen zwei, und eine Media-Query
         erhoeht die Spezifitaet NICHT. Die Buehne blieb deshalb auf
         Hoehe 0, obwohl min-height:38vh danebenstand und `order:3` aus
         derselben Regelgruppe sichtbar ankam.

         Genau der Fall aus CLAUDE.md: lieber Spezifitaet erhoehen als
         auf Ladereihenfolge bauen - und welche Regel gewinnt, sagt nur
         der Walker, nicht matches(). */
      /* v1606c · height:100% reichte nicht: die Buehne hat min-height,
         keine height - Prozent loest dagegen auf `auto` auf, also blieb
         der Chat 577 px hoch in einem 265-px-Behaelter und quoll weiter.

         Jetzt ist die Buehne selbst eine Flex-Spalte und der Chat ihr
         einziges Kind mit flex:1 1 0 und min-height:0. Damit bekommt er
         GENAU die Hoehe der Buehne und scrollt in sich - und
         _rfAnsEnde() scrollt weiterhin das richtige Element ans Ende,
         was bei einem Scroller weiter oben nicht mehr stimmen wuerde. */
      /* ═══ v2055 · DIE BUEHNE DARF SCHRUMPFEN ═══════════════════════
         Hier stand `flex:1 1 auto` mit `min-height:38vh`. Das heisst:
         sie gibt nichts ab. GEMESSEN auf 390 px summierten sich die
         Mindesthoehen auf 659 px bei 510 verfuegbaren - der Container
         scrollte, und dadurch KLEBTEN Mikrofonkasten und Eingabezeile
         ueber der Chip-Leiste. Alle drei Chips der Tonfrage waren
         unerreichbar, und der Lauf wartet auf genau diese Antwort.

         `flex:1 1 0` mit kleiner fester Untergrenze: sie nimmt, was
         uebrig ist, statt den Rest zu verdraengen. Der Chat darin hat
         laengst `flex:1 1 0;min-height:0` und scrollt in sich - es
         geht also nichts verloren.

         Das ist die Falle aus CLAUDE.md in der anderen Richtung: dort
         schrumpfen Flex-Kinder, statt zu scrollen. Hier schrumpfte
         eines NICHT und verdraengte die Bedienung aus dem Bild. */
      /* v2055a - 110px waren ZU WENIG. Gemessen nach v2055 auf 390x757:
         der Chat fiel von 288 auf 66 px bei 1019 px Inhalt - die Chips
         waren frei, dafuer das Gespraech erdrueckt. Eine Korrektur, die
         an anderer Stelle einen neuen Schaden anrichtet, ist keine.

         28vh statt einer festen Zahl: es waechst mit dem Geraet (757 ->
         212, 664 -> 186, 568 -> 159) statt nur auf einem zu passen.

         Mehr als 110 geht nur, WEIL die Chip-Leiste seit v2055 klebt:
         laeuft die Summe jetzt ueber, legt sie sich ueber das Gespraech,
         statt dahinter zu verschwinden. Das Sicherheitsnetz erlaubt die
         groessere Buehne - ohne es waere 28vh wieder der alte Fehler. */
      '  .oabi-ov.vi-mode.vi-dialog .vi-rf-buehne{flex:1 1 0;min-height:28vh;',
      '    display:flex;flex-direction:column}',
      '  .oabi-ov.vi-mode.vi-dialog #vi-rf-chat{flex:1 1 0;min-height:0;height:auto;',
      '    max-height:none;overflow-y:auto;-webkit-overflow-scrolling:touch}',
      /* v1606d · DIE MERKLISTE WAR DER EIGENTLICHE PLATZFRESSER.
         Gemessen: #vi-rf-stand nahm 220 der 265 Pixel der Buehne - fuer
         das Gespraech blieben 33. Das ist der Grund, warum man "nichts
         sieht": die Checkliste verdraengt das Gespraech, nicht die
         Frage und nicht die Aufnahme.

         Auf dem Telefon ist sie Nachschlagewerk, kein Gespraech. Sie
         zeigt nur noch ihren Kopf ("Was schon steht 0 / 16") und klappt
         auf Antippen auf. Damit gehen 189 Pixel zurueck an den Chat. */
      /* min-height:0 ist hier das Entscheidende. Es gibt bereits
         .oabi-ov.vi-mode.vi-dialog .vi-rf-stand{min-height:220px}.
         Beim ersten Anlauf habe ich nur `height` ueberschrieben - der
         Koerper war dann ausgeblendet (0 px), die HUELLE blieb aber bei
         220 und das Gespraech weiter bei 33. Eine halb ueberschriebene
         Groesse ist keine Groesse. */
      '  .oabi-ov.vi-mode.vi-dialog #vi-rf-stand{flex:0 0 auto;min-height:0;height:auto}',
      '  .oabi-ov.vi-mode.vi-dialog #vi-rf-stand .vi-rf-stand-body{display:none}',
      '  .oabi-ov.vi-mode.vi-dialog #vi-rf-stand.auf .vi-rf-stand-body{display:block;',
      '    max-height:30vh;overflow-y:auto}',
      '  .oabi-ov.vi-mode.vi-dialog #vi-rf-stand .vi-rf-stand-kopf{cursor:pointer;',
      '    -webkit-tap-highlight-color:transparent}',
      '  .oabi-ov.vi-mode.vi-dialog #vi-rf-stand .vi-rf-stand-kopf::after{content:"▾";',
      '    margin-left:8px;opacity:.55;display:inline-block;transition:transform .2s}',
      '  .oabi-ov.vi-mode.vi-dialog #vi-rf-stand.auf .vi-rf-stand-kopf::after{',
      '    transform:rotate(180deg)}',
      /* Die aktuelle Frage ist die juengste Wortmeldung, nicht die halbe
         Anzeige. Sie steht direkt ueber der Eingabe und scrollt in sich. */
      /* ═══ v2055 · DIE CHIP-LEISTE KLEBT MIT ═══════════════════════
         Sie stand als EINZIGE der drei Bedienschichten im Fluss,
         waehrend Mikrofonkasten (bottom:44) und Eingabezeile
         (bottom:0) darueber klebten. Sobald der Container scrollte,
         verschwand sie dahinter - GEMESSEN: alle drei Chips der
         Tonfrage unerreichbar.

         `bottom:130px` ist Mikro (86) + Zeile (44). Damit sitzt sie
         immer UEBER den beiden, nie darunter.

         Der eigene Grund ist Pflicht, nicht Geschmack: ein klebendes
         Element ohne Hintergrund laesst das Gespraech durchscheinen.
         `z-index:4` haelt die Reihenfolge der drei Schichten -
         darunter das Gespraech, darueber Mikro (5) und Zeile (6). */
      /* v2055b - 26vh reichten auf dem kleinsten Geraet nicht. GEMESSEN
         auf 320x565: die Leiste brauchte 217 px und bekam 145, der Chip
         'Profi' lag ausserhalb und war nur durch Scrollen in einer
         147-px-Leiste erreichbar - ohne jeden Hinweis darauf.

         flex-wrap ist gesetzt, half aber nicht: die drei Chips sind
         148 + 190 + 85 px breit, und bei ~270 px nutzbarer Breite passen
         keine zwei davon nebeneinander. Also braucht die Leiste Hoehe.

         min(230px, 40vh) - der Deckel ist so wichtig wie die Untergrenze:
         ohne ihn erschlaegt die klebende Leiste auf grossen Geraeten das
         Gespraech. 565 -> 226 (217 noetig), 757 -> 230. */
      '  .oabi-ov.vi-mode #vi-rf-dran{max-height:min(230px,40vh);overflow-y:auto;min-height:0;flex:0 0 auto;',
      '    position:sticky;bottom:130px;z-index:4;background:var(--cr,#FDFCFA)}',
      /* Reihenfolge per order - ohne das DOM anzufassen. */
      '  .oabi-ov.vi-mode .vi-rf-kopfzeile{order:1}',
      '  .oabi-ov.vi-mode #vi-rf-band{order:2}',
      '  .oabi-ov.vi-mode .vi-rf-buehne{order:3}',
      '  .oabi-ov.vi-mode #vi-rf-dran{order:4}',
      '  .oabi-ov.vi-mode #vi-rf-neben{order:5;flex:0 0 auto}',
      '  .oabi-ov.vi-mode #vi-rf-mikro{order:6}',
      '  .oabi-ov.vi-mode .vi-rf-zeile{order:7}',
      /* 3 · Aufnahme und Uebernehmen kleben unten, zweizeilig wie die
             Eingabeleiste eines Messengers. Der Versatz von 44 px ist
             die Hoehe der Uebernehmen-Zeile darunter. */
      '  .oabi-ov.vi-mode #vi-rf-mikro{position:sticky;bottom:44px;z-index:5;flex:0 0 auto;',
      '    background:var(--cr,#FDFCFA);box-shadow:0 -8px 18px -10px rgba(0,0,0,.35)}',
      '  .oabi-ov.vi-mode .vi-rf-zeile{position:sticky;bottom:0;z-index:6;flex:0 0 auto;',
      '    background:var(--cr,#FDFCFA)}',
      /* 4 · Das Etappenband bricht nicht mehr uebereinander. */
      '  .oabi-ov.vi-mode #vi-rf-band{flex-wrap:wrap;row-gap:6px;height:auto;min-height:0}',
      '  .oabi-ov.vi-mode .vi-rf-gr{flex-wrap:wrap;row-gap:4px}',
      '  .oabi-ov.vi-mode .vi-rf-gr-n{flex:1 1 100%;white-space:normal;overflow:visible}',
      /* 5 · Die Kopfzeile mit den zwei Schaltern darf umbrechen. */
      '  .oabi-ov.vi-mode .vi-rf-kopfzeile{flex-wrap:wrap;row-gap:6px;height:auto}',
      /* 6 · Die Aufnahmezeile stand auf nowrap: Symbol 30 + Text + Pegel
             45 + Knopf 102 bei 296 px Breite. Fuer den Text blieben
             GANZE 63 PIXEL - er brach nach jedem zweiten Wort um und
             wurde 149 px hoch. Gemessen am 25.09.2026.
             Jetzt wie in einem Messenger: die Ansage nimmt die erste
             Zeile ganz, darunter Symbol, Pegel und Knopf nebeneinander. */
      '  .oabi-ov.vi-mode .vi-rf-mikro{flex-wrap:wrap;row-gap:8px}',
      '  .oabi-ov.vi-mode .vi-rf-mikro-txt{flex:1 1 100%;order:-1}',
      '  .oabi-ov.vi-mode .vi-rf-halt{margin-left:auto}',
      '}',
      /* ═══ v2057 · BREIT UND FLACH IST NICHT SCHMAL ═════════════════════
         v2056 hat den Handy-Block auf flache Fenster ausgeweitet, damit
         das Querformat ueberhaupt bedienbar wird. Das war richtig fuer die
         HOEHEN-Regeln (klebende Bedienleiste, kompakte Buehne) - aber es
         hat die BREITEN-Regeln mitgenommen, und die sind bei 667 px
         Breite falsch.

         GEMESSEN bei 666x373, gleich nach v2056:
           Chip-Leiste 574 px breit, die drei Chips zusammen 424 px -
           sie passen locker nebeneinander, standen aber in zwei Zeilen.
           Grund: der Vorspann "Damit ich den richtigen Ton treffe:"
           belegt 231 px in DERSELBEN Zeile; 231 + 424 = 655 > 574.
           Der Mikrofonkasten brach ebenso zweizeilig um (82 statt 40 px),
           obwohl 666 px Breite da sind.

         Zusammen waren das 129 + 82 = 211 px Bedienung in einem 145 px
         hohen Scrollport - und sticky kann nicht mehr Platz schaffen,
         als der Port hat. Deshalb blieben die Chips verdeckt.

         Hier wird nur zurueckgenommen, was an der BREITE haengt:
           · der Vorspann bekommt eine eigene Zeile, die Chips eine
           · der Mikrofonkasten bleibt einzeilig

         Ich habe zwei verschiedene Anliegen in eine Media-Query gesteckt
         (schmal UND flach). Dieser Gegenblock trennt sie wieder, statt
         v2056 zurueckzudrehen - der Nutzen dort ist gemessen: 767x497
         ging von 0 auf 3 erreichbare Chips. */
      /* v2059 - der Gegenblock gilt jetzt fuer BEIDE Wege in den
         Handy-Block hinein: breit-und-flach wie bisher, und neu auch
         601-900 px bei normaler Hoehe. Sonst braechen dort Chips und
         Mikrofonkasten um, obwohl die Breite reicht. */
      '@media(min-width:601px) and (max-width:900px),(min-width:601px) and (max-height:560px){',
      '  .oabi-ov.vi-mode .vi-dran-lbl{flex:1 1 100%}',
      '  .oabi-ov.vi-mode .vi-dran-a{row-gap:4px}',
      '  .oabi-ov.vi-mode .vi-rf-mikro{flex-wrap:nowrap;row-gap:0}',
      '  .oabi-ov.vi-mode .vi-rf-mikro-txt{flex:1 1 auto;order:0}',
      '}',
      /* ═══ v2058 · SEHR FLACH: DIE ENTSCHEIDUNG SCHLAEGT DEN PEGEL ══════
         GEMESSEN bei 666x373 nach v2057: die drei Chips standen jetzt in
         EINER Zeile und der Mikrofonkasten war auf 54 px - trotzdem
         blieben sie verdeckt.

         Die Rechnung geht dort nicht auf, und zwar grundsaetzlich:

           Scrollport            145 px
           Chip-Leiste            97
           Mikrofonkasten         54
           Eingabezeile           40
                                 ---
           Bedienung zusammen    191 px

         Und `sticky` schafft keinen Platz: es haelt ein Element an
         seiner Flussposition fest, es hebt es nicht darueber hinaus.
         `#vi-rf-dran` wollte mit bottom:130 auf Oberkante 61 - der Port
         beginnt aber erst bei 143. Also klemmte es bei 157..254, und
         der Mikrofonkasten (189..244) lag davor.

         Wenn drei Schichten nicht nebeneinander passen, muss eine davor.
         Die Chip-Leiste bekommt deshalb denselben Versatz wie der
         Mikrofonkasten (bottom:44) und legt sich mit z-index:7 darueber.

         Das ist eine Entscheidung ueber Vorrang, keine Platzierung:
         solange eine Frage offen ist, ist die ANTWORT wichtiger als der
         Aussteuerungspegel. Der Kasten kommt zurueck, sobald die Leiste
         leer ist - sie wird dann ausgeblendet.

         Die Eingabezeile (248..288) bleibt frei: die Chip-Leiste endet
         bei 244. Sie wird also nicht verdeckt, nur der Pegel. */
      '@media(max-height:420px){',
      '  .oabi-ov.vi-mode #vi-rf-dran{bottom:44px;z-index:7}',
      '}',
      '.vi-rf-knf-z{padding:8px 10px;border:1px solid rgba(42,39,39,.16);border-radius:8px;',
      '  background:rgba(42,39,39,.03)}',
      '.vi-rf-knf-z span{display:block;opacity:.55;text-transform:uppercase;letter-spacing:.04em;',
      '  font:600 9.5px/1.3 "JetBrains Mono",ui-monospace,monospace}',
      '.vi-rf-knf-z b{display:block;margin-top:3px;',
      '  font:700 16px/1.2 "JetBrains Mono",ui-monospace,monospace}',
      '.vi-rf-knf-z i{display:block;margin-top:3px;font-style:normal;opacity:.6;',
      '  font:400 10.5px/1.35 Inter,system-ui,sans-serif}',

      /* v1290: der Fliesstext der vollen Stufe — eingeklappt, damit er die
         Karte nicht sprengt, aber vorhanden. Wer dafuer bezahlt, soll ihn
         auch sehen koennen. */
      '.vi-sc-mehr{margin-top:11px;border-top:1px dashed rgba(42,39,39,.16);padding-top:9px}',
      '.vi-sc-mehr summary{cursor:pointer;font:600 10px/1 "JetBrains Mono",ui-monospace,monospace;',
      '  letter-spacing:.1em;text-transform:uppercase;color:var(--wl-c9a84c, #C9A84C);opacity:.9}',
      '.vi-sc-mehr p{margin:9px 0 0;font:400 12px/1.6 Inter,system-ui,sans-serif;opacity:.82;',
      '  max-height:220px;overflow-y:auto}',
      /* Die Stufen einer Auswahl, in der Frage genannt (Backlog-Punkt 2). */
      /* ═══ v1307 · Die Stufen als Knöpfe ═══════════════════════════════
         Der Grund ist die Co-Pilot-Blase (`--wl-fffdf7`, hell) — gemessen,
         nicht angenommen. Schrift also dunkel; die gewählte Stufe kehrt
         das um und trägt Gold. */
      '.vi-rf-bericht{margin-top:8px;padding:9px 11px;border-radius:9px;display:flex;flex-direction:column;gap:3px;background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 10%, transparent);border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 28%, transparent)}',
      '.vi-rf-bericht .vi-rf-st{display:flex;justify-content:space-between;gap:10px;font:400 12.5px/1.45 Inter,system-ui,sans-serif}',
      '.vi-rf-bericht .vi-rf-st-v{font:700 12px/1.45 "JetBrains Mono",ui-monospace,monospace;color:var(--wl-b8932f, #b8932f);white-space:nowrap}',
      '.vi-rf-wahlen{margin-top:10px;display:flex;flex-direction:column;gap:8px}',
      '.vi-rf-wahl{display:flex;flex-direction:column;gap:4px}',
      '.vi-rf-wahl-n{font:700 9.5px/1 "JetBrains Mono",ui-monospace,monospace;',
      '  letter-spacing:.1em;text-transform:uppercase;color:var(--wl-b8932f, #b8932f);opacity:.85}',
      '.vi-rf-wahl-o{display:flex;flex-wrap:wrap;gap:5px}',
      '.vi-rf-wahl-b{padding:5px 11px;border-radius:99px;cursor:pointer;white-space:nowrap;',
      '  border:1px solid rgba(42,39,39,.22);background:rgba(255,255,255,.6);color:#2A2727;',
      '  font:500 12px Inter,system-ui,sans-serif;transition:background .12s ease,border-color .12s ease}',
      '.vi-rf-wahl-b:hover{border-color:var(--wl-c9a84c, #C9A84C);',
      '  background:var(--wl-c9a84c, rgba(201,168,76,.14))}',
      '.vi-rf-wahl-b.an{border-color:var(--wl-c9a84c, #C9A84C);font-weight:700;color:#221c08;',
      '  background:linear-gradient(160deg, var(--wl-e8cc7a, #E8CC7A), var(--wl-c9a84c, #C9A84C))}',
      /* In einer alten Blase sind die Knöpfe Verlauf, kein Bedienfeld —
         der Klick wird ohnehin abgewiesen, das Aussehen sagt es vorher. */
      '.vi-rf-blase:not(.vi-rf-dran-blase) .vi-rf-wahl-b{opacity:.5;cursor:default}',
      '.vi-rf-blase:not(.vi-rf-dran-blase) .vi-rf-wahl-b:hover{border-color:rgba(42,39,39,.22);',
      '  background:rgba(255,255,255,.6)}',

      '.vi-rf-skala{margin-top:9px;padding:8px 11px;border-radius:9px;',
      '  font:400 12px/1.55 Inter,system-ui,sans-serif;',
      '  background:rgba(42,39,39,.04);border:1px solid rgba(42,39,39,.12)}',
      '.vi-rf-skala b{font:700 9.5px/1 "JetBrains Mono",ui-monospace,monospace;letter-spacing:.1em;',
      '  text-transform:uppercase;color:var(--wl-c9a84c, #C9A84C);opacity:.85}',
      '.vi-rf-skala i{font-style:normal;font-weight:600;opacity:.85}',
      /* ═══ v1288 · Das Abruf-Angebot in der Frage ═════════════════════
         Kein Modal, kein zweiter Dialog: der Knopf steht dort, wo die
         Frage steht. Wer ihn nicht braucht, redet einfach weiter. */
      '.vi-rf-abruf{margin-top:10px;padding:9px 11px;border-radius:9px;',
      '  font:400 12.5px/1.5 Inter,system-ui,sans-serif;',
      '  background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 9%, transparent);',
      '  border:1px dashed color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 34%, transparent)}',
      '.vi-rf-abruf.laeuft{border-style:solid;opacity:.75}',
      '.vi-rf-abruf small{display:block;margin-top:6px;opacity:.55;font-size:11px}',
      '.vi-rf-abruf-btn{display:inline-flex;align-items:center;gap:7px;margin:8px 8px 0 0;',
      '  border-radius:9px;padding:7px 13px;cursor:pointer;',
      '  border:1px solid var(--wl-c9a84c, #C9A84C);background:transparent;',
      '  color:var(--wl-c9a84c, #C9A84C);font:600 12px "JetBrains Mono",ui-monospace,monospace}',
      '.vi-rf-abruf-btn:hover:not(:disabled){background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 16%, transparent)}',
      '.vi-rf-abruf-btn:disabled{opacity:.45;cursor:default}',
      '.vi-rf-abruf-btn i{font-style:normal;font-size:10px;opacity:.7;',
      '  padding:2px 6px;border-radius:99px;background:rgba(42,39,39,.08)}',
      /* Der Knopf zur Tabelle am Abschluss traegt Gewicht — er beendet den
         Sprechlauf, waehrend „Weiss ich nicht" nur eine Frage beendet. */
      '#vi-rf-zur-tabelle{border-color:var(--wl-c9a84c, #C9A84C) !important;',
      '  color:var(--wl-e8cc7a, #E8CC7A) !important;opacity:1 !important;',
      '  background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 14%, transparent) !important;',
      '  font-weight:600 !important}'
    ].join('');
    document.head.appendChild(s);

    /* v1606d · Der Aufklapper fuer die Merkliste auf dem Telefon.
       Delegiert und genau EINMAL gebunden: die Liste wird bei jeder
       Antwort neu gezeichnet, ein Listener am Element selbst waere
       danach weg. Der Schalter haengt deshalb am Dokument und sucht
       sich sein Ziel ueber closest().

       Die Klasse liegt am BEHAELTER, nicht am Kopf - so steuert das CSS
       Kopf und Koerper darueber, und der Zustand ueberlebt ein
       Neuzeichnen des Koerpers. */
    document.addEventListener('click', function (ev) {
      var kopf = ev.target && ev.target.closest && ev.target.closest('.vi-rf-stand-kopf');
      if (!kopf) return;
      var box = kopf.closest('#vi-rf-stand');
      if (box) box.classList.toggle('auf');
    });
  }

  /* ═══ v1304 · `vi-frage` gehört DIREKT in den Körper ════════════════════
     Marcels Befund vom 11.09.2026 (Bild `design/mockups/sp2.png`): „nach
     Eingabe der Adresse per Sprache kann ich unten nicht auswählen, man
     kann auch nicht runter scrollen."

     Im Bild ist die Aktionsleiste angeschnitten, und Mikrofonzeile,
     Eingabefeld und Knöpfe fehlen ganz — das Modal ist höher als das
     Fenster, und nichts davon scrollt.

     URSACHE, und sie ist meine aus `v1300b`: hier stand

         rec.parentNode.insertBefore(h, rec.nextSibling)

     — der geführte Dialog wurde als GESCHWISTER von `vi-rec` eingehängt.
     Bis `v1300b` war dessen Elternteil `oabi-body`; seit ich
     `.vi-frei-buehne` um `vi-rec` gelegt habe, ist es die Bühne. Der ganze
     Dialog landete also IN meinem Behälter für den freien Weg.

     Damit riss die Flex-Kette, die ihn scrollen lässt:

         .vi-dialog .oabi-body{display:flex;flex-direction:column;overflow:hidden}
         .vi-dialog #vi-frage{flex:1 1 auto;min-height:0}

     Beide setzen voraus, dass `#vi-frage` ein DIREKTES Kind von
     `.oabi-body` ist. Eine Ebene dazwischen, und der Chat wächst
     unbegrenzt, statt seine Höhe vom Körper zu bekommen — das Modal wird
     zu hoch, und unten fällt heraus, was nicht mehr hineinpasst.

     `insertBefore` an einem Geschwister ist bequem, macht die Einhängung
     aber von einer Struktur abhängig, die jemand später ändert. Deshalb
     jetzt AUSDRÜCKLICH am Körper. */
  function _rfHost() {
    var h = $('vi-frage');
    if (!h) {
      _rfStil();
      h = document.createElement('div');
      h.id = 'vi-frage';
      h.style.display = 'none';
      var body = document.querySelector('.oabi-ov.vi-mode .oabi-body');
      if (body) {
        /* Hinter die Bühne des freien Wegs, falls es sie gibt — sonst ans
           Ende. In beiden Fällen als direktes Kind. */
        var buehne = body.querySelector(':scope > .vi-frei-buehne');
        if (buehne) body.insertBefore(h, buehne.nextSibling);
        else body.appendChild(h);
      } else {
        var rec = $('vi-rec');
        if (rec && rec.parentNode) rec.parentNode.insertBefore(h, rec.nextSibling);
      }
    }
    return h;
  }

  /* ═══ v1300 · Der Verlauf muss WIRKLICH unten stehen ════════════════════
     Marcels Befund vom 11.09.2026: „das Feld, wo jetzt die Ausgaben
     drinne stehen, das muss immer ganz nach unten gescrollt werden. Das
     ist mir aufgefallen, dass das manchmal nicht so ist."

     „Manchmal" ist der Hinweis auf die Ursache. `scrollTop = scrollHeight`
     direkt nach `appendChild` misst die Höhe in DEM Moment — und in dem
     Moment stimmt sie oft noch nicht:

       · die Einblend-Animation startet mit `translateY(7px)`,
       · Schriften können noch nachladen und Zeilen umbrechen,
       · eine Score-Karte wächst, während ihre Balken ausfahren,
       · Bilder und `<details>` ändern die Höhe nach dem Einhängen.

     Deshalb wird jetzt DREIMAL ans Ende gefahren: sofort, im nächsten
     Bild (nach Layout), und noch einmal nach 260 ms — da ist auch die
     Karten-Animation durch. Das ist billiger als ein ResizeObserver und
     deckt alle vier Fälle ab.

     WER SELBST HOCHGESCROLLT HAT, WIRD NICHT ZURÜCKGERISSEN. Wer im
     Verlauf nach oben liest, während eine Antwort eintrifft, soll dort
     bleiben — sonst springt ihm die Ansicht mitten im Lesen weg. */
  function _rfAnsEnde(chat, erzwingen) {
    if (!chat) return;
    /* ═══ v1618 · IMMER MITLAUFEN ══════════════════════════════════════
       Marcels Vorgabe vom 26.09.2026: „die Anzeige der Werte und der
       Chat muss immer nach unten gescrollt sein."

       Bis hierher galt eine Schonfrist: wer weiter als 120 px vom Ende
       weg war, wurde nicht nachgezogen. Das ist die uebliche Regel für
       einen LESBAREN Verlauf — hier ist es aber ein GESPRAECH, in dem
       die naechste Frage unten steht. Wer einmal hochgescrollt hat, sah
       die Frage danach nicht mehr und wartete auf etwas, das laengst da
       war.

       Die Score-Karte bleibt ausgenommen: sie wird weiterhin an den
       OBEREN Rand gezogen (v1306), damit die grosse Zahl im Bild ist
       und nicht ueberlesen wird. Das war Marcels frueherer Befund und
       widerspricht diesem nicht — er betrifft die Karte, nicht den
       laufenden Verlauf. */
    if (_rf && _rf.haltBlase && !erzwingen) return;
    var tu = function () { chat.scrollTop = chat.scrollHeight; };
    tu();
    if (window.requestAnimationFrame) requestAnimationFrame(tu);
    setTimeout(tu, 260);
  }

  /* ── Der Verlauf ─────────────────────────────────────────────────── */
  function _rfBlase(wer, html, treffer) {
    var chat = $('vi-rf-chat'); if (!chat) return null;
    var d = document.createElement('div');
    d.className = 'vi-rf-blase ' + (wer === 'co' ? 'vi-rf-co' : 'vi-rf-ich');
    d.innerHTML = '<div class="vi-rf-wer">' + (wer === 'co' ? 'Co-Pilot' : 'Du') + '</div>' + html +
      (treffer ? '<div class="vi-rf-treffer">✓ ' + treffer + '</div>' : '');
    chat.appendChild(d);
    /* Eine neue Blase ist immer gewollt sichtbar — auch wenn der Nutzer
       gerade oben liest, denn er hat sie selbst ausgeloest.

       v1306b: AUSSER nach einem Halt. Dort steht eine Score-Karte, die
       gelesen werden soll; die Frage darunter darf den Blick nicht
       wegziehen. Der Merker fällt beim ersten eigenen Beitrag. */
    if (_rf && _rf.haltBlase && wer === 'ich') _rf.haltBlase = null;
    _rfAnsEnde(chat, !(_rf && _rf.haltBlase));
    /* ═══ v1299 · Eine Score-Karte ist keine Sprechblase ═════════════════
       Marcels Befund: „Dann ist das irgendwie ein bisschen komisch
       eingerückt. Also man kann den Deal Score und den Investor Deal Score
       schlecht sehen."

       Die Ursache steht in `.vi-rf-blase{max-width:82%}` — richtig für
       Gesprochenes, das links steht und rechts Luft lässt. Eine Karte mit
       Zahl, Balken und Kennzahlen ist aber kein Redebeitrag: sie verliert
       bei 82 % Breite fast ein Fünftel, und die grosse Zahl sitzt dann
       eingerückt statt am Rand.

       Trägt die Blase eine Karte, bekommt sie die volle Breite. */
    try {
      if (d.querySelector('.vi-sc')) d.classList.add('vi-rf-karte');
      if (d.querySelector(".vi-sc-zahl-n,.vi-sc-bar")) _rfKarteBeleben(d);
    } catch (e) {}
    return d;
  }

  function _rfDenkt(an) {
    var chat = $('vi-rf-chat'); if (!chat) return;
    var alt = chat.querySelector('.vi-rf-denkt');
    if (!an) { if (alt) alt.remove(); return; }
    if (alt) return;
    var d = document.createElement('div');
    d.className = 'vi-rf-denkt';
    d.innerHTML = '<i></i><i></i><i></i> einen Moment …';
    chat.appendChild(d);
    _rfAnsEnde(chat);
  }

  function _rfMelden(text, warte) {
    _rfDenkt(!!warte);
    if (!warte && text) _fsHinweis(text);
  }

  /* ── Aufbau der Ansicht (einmal je Dialog) ───────────────────────── */
  /* ═══════════════════════════════════════════════════════════════════
     v1283 · SCHNELLER, BREITER, SCHLAUER
     ═══════════════════════════════════════════════════════════════════
     Marcels Befund nach dem ersten echten Sprechlauf, fünf Punkte:

     1. „Das Modal ist sehr klein." → 740 auf 1080 px. Zwei Spalten
        brauchen Platz; bei 740 px blieben der Spalte 196 px, und darin
        passte nur ein Oberbegriff.

     2. „Da steht nur die Oberbegriffe und gar nicht das, was ich gesagt
        habe." → Die Spalte zeigt jetzt die WERTE, Feld für Feld, grün mit
        Haken. Sie ist damit nicht mehr ein Inhaltsverzeichnis, sondern das
        Protokoll.

     3. „Bei Sanierung und Inventar habe ich gesagt: Haben wir nicht. Das
        hat er nicht erkannt." → Verneinungen werden jetzt VOR dem KI-Aufruf
        erkannt: „haben wir nicht", „gibt es nicht", „kommt nicht in Frage",
        „brauchen wir nicht", „nichts", „weiter", „überspringen", „passt",
        „nein". Das spart nicht nur den Fehler, sondern auch den Aufruf —
        eine Verneinung braucht keine Auswertung.

     4. „Bei den Zinssätzen sollte man sagen können: übernimm die aus den
        Einstellungen." → Auch das wird vor dem Aufruf erkannt, wenn ein
        Vorschlag offen steht.

     5. „Wir brauchen dazwischen nicht mehr 'erkannt wurde das und das in
        Grün'." → Die Bestätigungsblase entfällt. Was erkannt wurde, steht
        in der Spalte; die nächste Frage kommt sofort statt nach 650 ms.

     ALLE VIER ERKENNUNGEN LAUFEN OHNE KI. Das ist der eigentliche
     Geschwindigkeitsgewinn: eine Verneinung, die früher 2 Sekunden und
     0,1 Cent gekostet hat, kostet jetzt nichts und dauert nichts. */
  var RF_NEIN = /^(nein|nee|ne|nichts|kein[es]?|keine[rs]?|gibt('s| es)? (hier )?(nicht|keine)|haben wir (nicht|keine)|hab(e)? ich (nicht|keine)|brauchen wir (nicht|keine)|kommt nicht in frage|entf(ä|ae)llt|weiter|(ü|ue)berspringen|(ü|ue)berspring|weiss nicht|wei(ß|ss) ich nicht|keine ahnung|passt so|passt|unbekannt|k\.?a\.?)\b[\s.!]*$/i;

  /* ═══ v2052 · „ERKLAER MIR DAS" IST KEINE FREIE FRAGE ════════════════

     GEMESSEN auf Staging: bei der Frage nach der ADRESSE antwortete der
     Co-Pilot auf „erklaer mir das" mit einer Erklaerung des DSCR.

     `_rfErklaerZeigen()` macht es richtig - es nimmt den Wozu-Satz der
     laufenden Frage. Gerufen wurde es aber nur ueber den CHIP (Z. 7239).
     Der getippte Satz fiel durch bis `_rfIstFrage` und ging als freie
     Frage an die KI, die ohne Feldbezug raten musste.

     Und genau diesen Satz empfiehlt der Co-Pilot dreimal selbst
     (Z. 994, 1094, 1100). Eine Anleitung, die das Programm selbst gibt,
     ist ein Versprechen - hier war sie eine Falle.

     ENG GEFASST, UND DAS IST DER PUNKT: nur Saetze OHNE eigenes Thema.
     „Erklaer mir den DSCR" geht weiter an die KI - dort NENNT jemand ein
     Thema, und die Feld-Erklaerung waere die falsche Antwort. Das Muster
     endet auf `$`: wer weiterredet, meint etwas anderes. */
  var RF_ERKLAER = new RegExp(
    '^\\s*(?:(?:kannst du|k(?:\u00f6|oe)nntest du|bitte|und|ja)\\s+)*' +
    '(?:' +
      'erkl(?:\u00e4|ae)r(?:e|st)?(?:\\s+mir)?(?:\\s+(?:das|es|die\\s+frage|bitte|mal))*' +
      '|erkl(?:\u00e4|ae)rung(?:\\s+bitte)?' +
      '|was\\s+(?:hei(?:\u00df|ss)t|bedeutet|soll)\\s+(?:das|es)' +
      '|warum\\s+fragst\\s+du\\s+(?:das|danach|mich\\s+das)' +
      '|wozu\\s+(?:brauchst\\s+du\\s+)?(?:das|die\\s+angabe|den)' +
      '|was\\s+meinst\\s+du\\s+damit' +
      '|(?:das\\s+)?versteh(?:e)?\\s+ich\\s+nicht' +
    ')\\s*[?.!,]*$', 'i');

  /* ═══ v1288b · Eine Verneinung darf auch ein SATZ sein ═════════════════
     Gemessen am 10.09.2026 im Sprechlauf. Auf „Muss etwas saniert werden,
     und wird etwas mitverkauft?" die Antwort:

       „Nichts zu sanieren, nichts wird mitverkauft"

     Ergebnis: ein KI-Aufruf, zwei Sekunden, und „Daraus konnte ich nichts
     entnehmen." Zwei Verneinungen auf eine Doppelfrage — die natuerlichste
     Antwort, die es auf diese Frage gibt.

     `RF_NEIN` verlangt, dass die Verneinung den GANZEN Text ausmacht. Das
     ist die richtige Vorsicht (v1283): „nichts unter 300.000" darf nicht
     als Verneinung durchgehen, sonst geht eine Angabe verloren. Aber der
     Satz oben besteht aus ZWEI Teilen, und jeder einzelne ist eine
     Verneinung.

     Also: an Komma, „und", „auch" und Punkt trennen, und nur dann
     verneinen, wenn JEDER Teil fuer sich eine Verneinung ist. Ein einziger
     Teil mit Inhalt — „nichts zu sanieren, Kueche bleibt drin" — und der
     ganze Satz geht wie bisher an die Auswertung.

     Die Ergaenzungen im Muster sind genau die Wendungen, die auf eine
     Doppelfrage passen: „nichts zu sanieren", „nichts wird mitverkauft",
     „nichts davon", „ist nichts", „alles in Ordnung", „alles gut". */
  var RF_NEIN_TEIL = new RegExp(
    '^(ist |war |wird |wurde |sind |es |da |dazu |davon |hier )*' +
    '(nichts|keine[rsn]?|kein|nein|nee|ne)' +
    '( (zu|weiter|davon|dabei|dazu|drin|dran|mit)?[a-zäöüß]*)*' +
    '( (zu )?(sanieren|machen|tun|erneuern|renovieren))?' +
    '( (wird|werden|ist|sind|war|waren)?( (mit)?(verkauft|uebernommen|übernommen|geplant|noetig|nötig|vorhanden|bekannt))?)*' +
    '[\\s.!]*$', 'i');
  var RF_ALLES_GUT = /^(alles (in ordnung|gut|ok|okay|klar|frisch|neu|saniert))[\s.!]*$/i;

  /* ═══ v1358 · DIE VERNEINUNG STEHT NICHT IMMER VORNE ═══════════════
     Marcels Screenshot vom 12.09.2026 (design/mockups/fehler 4.png). Auf
     die Frage nach Investment-These, Risiken und Notizen die Antwort:

       „Investmentthese habe ich keine."

     Ergebnis: „Ich habe … verstanden, aber nichts gefunden, was hierher
     passt. Sag es einfach nochmal." Zwei Saetze vorher hatte derselbe
     Co-Pilot dieselbe Verneinung fuer zwei ANDERE Felder akzeptiert.

     Der Grund: `RF_NEIN` verlangt, dass die Verneinung den GANZEN Text
     ausmacht, und `RF_NEIN_TEIL` prueft Satzteile, die MIT der Verneinung
     beginnen. Beides passt nicht auf „Thema zuerst, Verneinung danach" -
     und genau so spricht man Deutsch: „Balkon haben wir keinen",
     „Garage gibt es nicht", „Investmentthese habe ich keine."

     WARUM DAS SICHER IST: es genuegt nicht, dass der Satz auf eine
     Verneinung endet. Er muss ausserdem das GEFRAGTE Thema nennen - die
     Stichworte stehen ohnehin im Katalog (`kw`) und im Label. „Nichts
     unter 300.000" bleibt damit weiter keine Verneinung, und ein Satz
     ueber ein anderes Feld faellt nicht faelschlich in diesen Zweig.

     Der Satz darf auch kurz sein - laenger als zwoelf Woerter wird er
     nicht geprueft, dieselbe Vorsicht wie bei `_rfIstVerneinung`. */
  var RF_NEIN_HINTEN = new RegExp(
    '(hab(e)?\\s+ich|haben\\s+wir|gibt\\s+es|ist|sind|war(en)?|steht|stehen|brauche?\\s+ich|brauchen\\s+wir)' +
    '\\s+(keine[rsn]?|kein|nichts|nicht(\\s+vorhanden|\\s+bekannt|\\s+n(ö|oe)tig)?)' +
    '[\\s.!]*$', 'i');

  function _rfThemaVerneint(text, e) {
    var t = String(text || '').trim();
    if (!t || !e || !e.ids || !e.ids.length) return false;
    if (t.split(/\s+/).length > 12) return false;
    if (!RF_NEIN_HINTEN.test(t)) return false;

    /* Nennt der Satz das, wonach gerade gefragt ist? */
    var klein = t.toLowerCase().replace(/[^a-zäöüß0-9\s-]/g, ' ');
    for (var i = 0; i < e.ids.length; i++) {
      /* v1359c: (_rf && _rf.catalog) statt _rf.catalog - der Pruefhaken aus
         v1359b ruft die Funktion OHNE laufenden Sprechlauf auf, und dann
         ist _rf null. Im Betrieb kam das nie vor, aber ein Pruefhaken,
         der wirft, ist keiner. */
      var kat = ((_rf && _rf.catalog) || []).filter(function (c) { return c.id === e.ids[i]; })[0];
      if (!kat) continue;
      var woerter = (kat.kw || []).slice();
      if (kat.label) {
        String(kat.label).toLowerCase().split(/[^a-zäöüß0-9]+/).forEach(function (w) {
          if (w && w.length >= 4) woerter.push(w);
        });
      }
      for (var k = 0; k < woerter.length; k++) {
        var w = String(woerter[k]).toLowerCase();
        if (w.length >= 4 && klein.indexOf(w) >= 0) return true;
      }
    }
    return false;
  }

  function _rfIstVerneinung(text) {

    var t = String(text || '').trim();
    if (!t) return false;
    if (RF_NEIN.test(t)) return true;
    /* Nur kurze Antworten: ein langer Satz mit einer Verneinung darin ist
       fast immer eine Angabe mit Einschraenkung, keine Absage. */
    if (t.split(/\s+/).length > 12) return false;
    var teile = t.split(/\s*(?:,|;|\bund\b|\bauch\b|\.|\/)\s*/i)
                 .map(function (s) { return s.trim(); })
                 .filter(function (s) { return s.length > 0; });
    if (teile.length < 2) return false;
    for (var i = 0; i < teile.length; i++) {
      if (!RF_NEIN.test(teile[i]) && !RF_NEIN_TEIL.test(teile[i]) && !RF_ALLES_GUT.test(teile[i])) return false;
    }
    return true;
  }

  /* ═══ v1286 · Ein Satz, zwei Anliegen ══════════════════════════════════
     Marcels Bild (design/mockups/sprechlauf.png). Er sagt:

       „Ich finanziere über die Sparkasse und du kannst es aus den
        Einstellungen übernehmen. Eigenkapital sind 10% vom Kaufpreis."

     Antwort: „Daraus konnte ich nichts entnehmen." Zwei Fehler auf einmal:

     1. Das Muster für die Profil-Übernahme verlangte die Wörter in FESTER
        Reihenfolge — erst „übernimm", dann „Einstellungen". Marcel sagt es
        andersherum („aus den Einstellungen übernehmen"), also griff es
        nicht. Jetzt zählt nur, dass BEIDE Teile vorkommen: eine
        Übernahme-Absicht und ein Wort für die Quelle. In welcher Folge,
        ist Sache des Sprechers.

     2. Selbst wenn es gegriffen hätte, wäre der zweite Satzteil verloren
        gewesen — die Übernahme sprang sofort zur nächsten Frage. Ein Satz
        kann aber zwei Anliegen tragen. Jetzt wird erst das Profil
        eingetragen und DANACH derselbe Satz ausgewertet; was ausdrücklich
        gesagt wurde, gewinnt gegen die Vorbelegung. „Eigenkapital sind
        10 % vom Kaufpreis" überschreibt also die 20 % aus den
        Einstellungen — und wird mit dem bekannten Kaufpreis gerechnet. */
  /* ═══ v1298 · „oder kann genauso bleiben" ══════════════════════════════
     Marcels Befund vom 11.09.2026 zu den Kaufnebenkosten: „das kannst du
     aus den Einstellungen übernehmen oder kann genauso bleiben. Das hat er
     überhaupt gar nicht verstanden."

     Der Satz trägt DREI Signale, und keines davon war vollständig erfasst:

     1. „aus den Einstellungen übernehmen" — das griff seit v1286, ABER nur
        wenn für diese Frage überhaupt ein Vorschlag vorliegt. Liefert
        `_pvNebenkosten()` nichts (kein Maklersatz im Profil, keine PLZ für
        die Grunderwerbsteuer), war `profilVorschlag` null und die Funktion
        stieg in Zeile eins aus. Der Nutzer bekam „nichts entnehmen" zu
        hören, obwohl er klar und richtig gesprochen hatte.
     2. „kann genauso bleiben" — eine Zustimmung zur VORBELEGUNG, die im
        Feld steht. Sie stand in keinem Muster.
     3. Das „oder" dazwischen: er nennt zwei Wege und überlässt die Wahl.
        Beide enden am selben Punkt — nimm, was du hast, frag mich nicht.

     `_rfWillProfil` erkennt jetzt alle drei. Ob am Ende etwas zu übernehmen
     IST, entscheidet der Aufrufer — und sagt es, wenn nicht. Eine Absicht
     nicht zu erkennen ist ein Fehler; sie zu erkennen und ehrlich zu
     melden, dass nichts hinterlegt ist, ist eine Auskunft. */
  function _rfWillProfil(text) {
    var t = String(text || '');
    if (!_rf) return false;
    /* Kurzform: „ja", „passt", „ok" - allein stehend. Nur sinnvoll, wenn
       tatsaechlich ein Vorschlag danebensteht, auf den sie sich beziehen. */
    if (_rf.profilVorschlag &&
        /^(ja|jo|jup|okay|ok|passt|gerne|gern|klar|mach das|einverstanden)\b[\s.!,]*$/i.test(t.trim())) return true;
    var quelle = /(einstellung|profil|vorgabe|standard|vorschlag|voreinstellung)/i.test(t);
    var wille  = /(übernimm|uebernimm|übernehmen|uebernehmen|nimm|nehmen|verwende|benutz|kannst du|kannst es|kannst die|hol|zieh)/i.test(t);
    if (quelle && wille) return true;
    /* „kann genauso bleiben", „lass es so", „so lassen", „bleibt wie es ist" */
    if (/\b(genauso|so)\s+(bleiben|lassen)\b/i.test(t)) return true;
    if (/\b(l(a|ä)ss?t?|lassen)\s+(es|das|die|den)?\s*(einfach\s+)?so\b/i.test(t)) return true;
    if (/\bbleibt?\s+(so|wie es ist|wies ist)\b/i.test(t)) return true;
    return false;
  }

  /* Profil eintragen, ohne die Frage abzuschliessen - der Satz kann noch
     mehr enthalten. Gibt zurueck, was eingetragen wurde. */

  /* v1288b · Werte aus den Einstellungen tragen IHRE Herkunft.
     Gemessen am 10.09.2026 im Sprechlauf: Zinssatz, Tilgung, Zinsbindung,
     Eigenkapital und alle vier Nebenkostensaetze standen in der
     Uebernahme-Tabelle unter „Sprachaufzeichnung" — gesprochen hatte
     davon niemand ein Wort. Es war ein Knopfdruck auf „Einstellungen
     uebernehmen". Derselbe Fehler wie bei einem abgerufenen Wert, nur
     eine Quelle weiter: was nicht gesagt wurde, darf nicht so aussehen. */
  function _rfProfilWerte(pv, herkunft) {
    if (!pv || !pv.werte || !_rf) return;
    if (!_rf.quelle) _rf.quelle = {};
    Object.keys(pv.werte).forEach(function (id) {
      _rf.data.fields[id] = pv.werte[id];
      _rf.quelle[id] = herkunft || 'Deine Einstellungen';
    });
  }
  function _rfProfilEintragen() {
    var pv = _rf && _rf.profilVorschlag;
    if (!pv || !pv.werte) return null;
    _rfProfilWerte(pv);
    _rf.profilVorschlag = null;
    var pb = $('vi-rf-passt'); if (pb) pb.style.display = 'none';
    return pv;
  }
  /* Was steht zu diesem Block — aus dem Gespräch ODER aus dem Formular?
     v1283d: auch das Formular zählt. Wer den Kaufpreis vorher eingetippt
     hat, bekommt ihn nicht mehr gefragt — dann darf er in der Übersicht
     aber auch nicht FEHLEN. Eine Liste, die „was schon steht" heißt und
     ausgerechnet das Eingetippte verschweigt, ist keine Übersicht. */
  /* v2368 · „Was schon steht" zeigte „1800 · 1200" ohne Einheit (Befund aus
     der Modul-25-Aufnahme). Die Einheit steht im Klarnamen (KLAR_NAME) oder im
     Katalog-Label in Klammern; nur an reine Zahlen gehaengt. */
  function _rfMitEinheit(id, label, anzeige) {
    try {
      if (!/^-?[0-9]+(,[0-9]+)?$/.test(anzeige)) return anzeige;
      var quelle = (typeof KLAR_NAME !== 'undefined' && KLAR_NAME[id]) || label || '';
      var k = /\(([^)]*)\)\s*$/.exec(quelle); if (!k) return anzeige;
      var e = k[1];
      if (/€/.test(e)) {
        var n = Number(anzeige.replace(',', '.'));
        var t = (Math.abs(n) >= 1000 && Math.round(n) === n) ? n.toLocaleString('de-DE') : anzeige;
        return t + ' ' + e;
      }
      if (/%/.test(e)) return anzeige + ' %';
      if (/m²/.test(e)) return anzeige + ' m²';
    } catch (x) {}
    return anzeige;
  }
  function _rfWerteZuBlock(e) {
    var out = [];
    (e.ids || []).forEach(function (id) {
      var v = _rf && _rf.data && _rf.data.fields ? _rf.data.fields[id] : null;
      var ausFormular = false;
      var ausVorlauf = false;
      if (v === undefined || v === null || v === '') {
        var el = document.getElementById(id);
        v = el ? String(el.value || '').trim() : '';
        ausFormular = true;
        /* ═══ v1331 · Ein Wert aus dem Expose ist keine Vorbelegung ══════
           Marcels Befund: "der hat jetzt daten uebernommen. die sind aber
           nicht gruen gekennzeichnet in der box was schon steht."

           GEMESSEN: `_echt()` faerbt einen Block nur gruen, wenn ein Wert
           NICHT aus dem Formular kommt. Das ist fuer VORBELEGUNGEN richtig -
           ein Zinssatz von 3,5 Prozent aus dem Investmentprofil ist keine
           Angabe zu diesem Objekt, und wer ihn gruen sieht, haelt eine Frage
           fuer beantwortet, die niemand gestellt hat (v1273c).

           Ein Wert aus dem EXPOSE ist etwas anderes. Er steht zwar auch im
           Formular - aber er stammt aus einer Quelle zu genau diesem Objekt,
           nicht aus einer Voreinstellung. `_vorlaufFelder` fuehrt seit v1293
           genau diese Liste. */
        if (_vorlaufFelder && _vorlaufFelder.indexOf(id) >= 0) ausVorlauf = true;
      }
      if (v === '' || v === null || v === undefined) return;
      var kat = (_rf.catalog || []).filter(function (c) { return c.id === id; })[0];
      var name = kat ? String(kat.label).replace(/\s*\(.*?\)\s*$/, '') : id;
      /* v1284: Zahlen lesbar - "3.5" ist ein Feldwert, "3,5" eine Angabe. */
      var anzeige = String(v);
      if (anzeige.indexOf(",") < 0 && /^-?[0-9]+\.[0-9]+$/.test(anzeige)) anzeige = anzeige.replace(".", ",");
      anzeige = _rfMitEinheit(id, kat && kat.label, anzeige);   /* v2368 */
      out.push({ n: name, v: anzeige, f: ausFormular && !ausVorlauf, vorlauf: ausVorlauf });
    });
    return out;
  }

  /* ═══════════════════════════════════════════════════════════════════
     v1290 · DIE ÜBERSICHTSSPALTE, NEU
     ═══════════════════════════════════════════════════════════════════
     Marcels Befund zu design/mockups/sprechlauf2.png: „Ich finde, dass es
     unübersichtlich ist. Wir sollten das deutlich übersichtlicher machen,
     was schon steht. Da stehen schon irgendwelche Werte drin. Man kann
     nicht alles sehen direkt."

     Zwei Ursachen, beide gemessen.

     ── 1. EIN KASKADEN-KONFLIKT, den nur der Walker zeigt ───────────────

     `.vi-rf-st` stand ZWEIMAL im selben Stylesheet:

         .vi-rf-st { display: block; padding: 6px 0 }        (v1286)
         .vi-rf-st { display: flex; gap: 7px; ... }          (aelter, spaeter notiert)

     **Bei gleicher Spezifitaet gewinnt die spaetere Regel** (CLAUDE.md) —
     also `flex`. Damit standen Blockname und Werte NEBENEINANDER statt
     untereinander, und die Werte wurden in eine 64 px schmale Spalte
     gequetscht, waehrend rechts daneben 250 px leer blieben. Genau das
     Bild, das Marcel geschickt hat.

     Die v1286-Regel „die Werte fluchten" war damit seit ihrer Einfuehrung
     wirkungslos. `element.matches()` haette beide Regeln gefunden und
     nichts darueber gesagt, welche gewinnt.

     ── 2. NUR 11 VON 16 ZEILEN WAREN SICHTBAR ──────────────────────────

     Gemessen: Spalte 410 px hoch, Inhalt 644 px. Fuenf Bloecke standen
     unter dem Rand. Eine Uebersicht, die man scrollen muss, um sie zu
     ueberblicken, ist keine.

     ── DIE NEUE SPALTE ─────────────────────────────────────────────────

     EINE ZEILE JE BLOCK, gruppiert nach ETAPPE. Die Werte stehen kompakt
     in derselben Zeile — nicht als Liste darunter, sondern als eine
     Zusammenfassung, die der Klick aufklappt. Damit passen alle Bloecke
     samt Etappenkoepfen ins Bild, und die Struktur des Sprechlaufs ist
     auf einen Blick da: wo war ich, wo bin ich, was kommt.

     Je Etappe steht rechts, wie viel davon beantwortet ist. Das ist der
     Fortschritt, den ein blosser Gesamtzaehler verschweigt. */

  /* Kompakte Fassung der Werte eines Blocks: „ETW · 100 m² · 3". */
  function _rfWerteKurz(werte) {
    return werte.map(function (w) { return w.v; }).join(' · ');
  }

  /* ═══ v1300b · „Was schon steht" auch beim freien Erzählen ══════════════
     Marcels Vorgabe vom 11.09.2026: „das können wir ja natürlich auch für
     den normalen Sprachabruf machen. Also wenn ich frei erzähle, dass wir
     dort dann auch einmal, was schon steht, dass wir das dort halt auch
     einmal auflisten."

     Der geführte Weg hat die Spalte seit `v1290`. Der freie hatte nur die
     Chips im Orbit — sie zeigen, was GERADE erkannt wurde, aber nicht, was
     insgesamt steht und was noch fehlt. Wer vier Minuten frei spricht, weiß
     am Ende nicht, ob er das Baujahr genannt hat.

     WARUM EINE EIGENE FUNKTION UND KEIN AUFRUF VON `_rfStandZeichnen`:
     die hängt an `_rf` — an Blockreihenfolge, aktuellem Index,
     übersprungenen Fragen. Nichts davon gibt es beim freien Erzählen. Was
     beide teilen, ist die DARSTELLUNG (dieselben CSS-Klassen) und die
     Gliederung nach Etappen; die Quelle ist eine andere.

     `_viFrei` sammelt, was die laufende Auswertung erkannt hat. Steht
     nichts darin, gilt das Formular — dieselbe Regel wie im geführten
     Weg. */
  var _viFrei = null;

  function _freiWerte(e) {
    var out = [];
    (e.ids || []).forEach(function (id) {
      var v = (_viFrei && _viFrei[id] != null && String(_viFrei[id]).trim() !== '')
        ? _viFrei[id] : null;
      var ausFormular = false;
      if (v == null) {
        var el = document.getElementById(id);
        v = el ? String(el.value || '').trim() : '';
        ausFormular = true;
      }
      if (v === '' || v == null) return;
      var el2 = document.getElementById(id);
      var name = id;
      try {
        var lab = el2 && el2.closest ? el2.closest('.fg,.form-group,label') : null;
        var l = lab ? lab.querySelector('label') : null;
        if (l) name = String(l.textContent || id).replace(/\s*\(.*?\)\s*$/, '').replace(/\*/g, '').trim();
      } catch (x) {}
      var anzeige = String(v);
      if (anzeige.indexOf(',') < 0 && /^-?[0-9]+\.[0-9]+$/.test(anzeige)) anzeige = anzeige.replace('.', ',');
      out.push({ n: name, v: anzeige, f: ausFormular });
    });
    return out;
  }

  function _freiStandZeichnen() {
    var host = $('vi-frei-stand'); if (!host) return;
    var gruppen = [], nachNr = {}, fertigN = 0, gesamtN = 0;
    RFRAGEN.forEach(function (e) {
      var werte = _freiWerte(e);
      /* Erledigt heisst: wenigstens ein Wert, der NICHT aus dem Formular
         kommt — also etwas, das in diesem Lauf gesprochen wurde. */
      var erledigt = werte.some(function (w) { return !w.f; });
      gesamtN++;
      if (erledigt) fertigN++;
      var nr = e.et || 0;
      if (!nachNr[nr]) { nachNr[nr] = { nr: nr, name: _etName(nr), zeilen: [], fertig: 0 }; gruppen.push(nachNr[nr]); }
      if (erledigt) nachNr[nr].fertig++;
      nachNr[nr].zeilen.push({ e: e, werte: werte, erledigt: erledigt });
    });

    var html = gruppen.map(function (g) {
      var kopf = g.nr
        ? '<div class="vi-rf-gr"><span class="vi-rf-gr-nr">' + g.nr + '</span>' +
          '<span class="vi-rf-gr-n">' + escH(g.name) + '</span>' +
          '<span class="vi-rf-gr-z">' + g.fertig + '/' + g.zeilen.length + '</span></div>'
        : '';
      return kopf + g.zeilen.map(function (z) {
        var zeichen = z.erledigt ? '✓' : (z.werte.length ? '◦' : '·');
        var wert = z.werte.length
          ? '<span class="vi-rf-st-v">' + escH(z.werte.map(function (w) { return w.v; }).join(' · ')) + '</span>'
          : '';
        return '<div class="vi-rf-st' + (z.erledigt ? ' ok' : '') + '">' +
               '<span class="vi-rf-st-z">' + zeichen + '</span>' +
               '<span class="vi-rf-st-n">' + escH(_rfKurzname(z.e)) + '</span>' + wert + '</div>';
      }).join('');
    }).join('');

    host.innerHTML =
      '<div class="vi-rf-stand-kopf">Was schon steht' +
        '<b>' + fertigN + ' / ' + gesamtN + '</b></div>' +
      '<div class="vi-rf-stand-body">' + html + '</div>';

    /* v1618 · Auch die Werteliste laeuft mit. Sie waechst nach unten, und
       das zuletzt Gesagte steht am Ende - genau das will man sehen, wenn
       man gerade geantwortet hat. Bis hierher blieb sie oben stehen und
       man musste selbst nachfassen. */
    try {
      var koerper = host.querySelector('.vi-rf-stand-body');
      if (koerper) koerper.scrollTop = koerper.scrollHeight;
    } catch (e) {}
  }

  function _rfStandZeichnen() {
    var host = $('vi-rf-stand'); if (!host || !_rf) return;
    /* v1283d: ALLE Blöcke, nicht nur die offenen. */
    var alle = _rf.offen.slice();
    var drin = {};
    _rf.offen.forEach(function (e) { drin[(e._orig || e).ids.join(',')] = 1; });   /* v1437: zugeschnittene Kopien zaehlen als ihr Original */
    var vorher = [];
    RFRAGEN.forEach(function (e) {
      if (drin[e.ids.join(',')]) return;
      if (_rfWerteZuBlock(e).length) vorher.push(e);
    });
    alle = vorher.concat(alle);
    var offenAb = vorher.length;

    /* Ein Block gilt als erledigt, wenn wenigstens EIN Wert nicht aus dem
       Formular kommt (`w.f` markiert die Formularherkunft, v1283d/v1288b). */
    function _echt(werte) {
      for (var i = 0; i < werte.length; i++) { if (!werte[i].f) return true; }
      return false;
    }

    /* Nach Etappe gruppieren; was keine trägt (freier Weg), kommt in eine
       namenlose Gruppe — dann sieht die Spalte aus wie bisher. */
    var gruppen = [], nachNr = {};
    var fertigN = 0, gesamtN = alle.length;
    alle.forEach(function (e, idx) {
      var werte = _rfWerteZuBlock(e);
      var i = idx - offenAb;
      var erledigt = _echt(werte);
      if (erledigt) fertigN++;
      var nr = e.et || 0;
      if (!nachNr[nr]) { nachNr[nr] = { nr: nr, name: _etName(nr), zeilen: [], fertig: 0 }; gruppen.push(nachNr[nr]); }
      if (erledigt) nachNr[nr].fertig++;
      nachNr[nr].zeilen.push({ e: e, werte: werte, i: i, erledigt: erledigt });
    });

    var html = gruppen.map(function (g) {
      var kopf = g.nr
        ? '<div class="vi-rf-gr"><span class="vi-rf-gr-nr">' + g.nr + '</span>' +
          '<span class="vi-rf-gr-n">' + escH(g.name) + '</span>' +
          '<span class="vi-rf-gr-z">' + g.fertig + '/' + g.zeilen.length + '</span></div>'
        : '';
      return kopf + g.zeilen.map(function (z) {
        var e = z.e, werte = z.werte, i = z.i;
        var dran = (i === _rf.i) && !z.erledigt;
        var uebersprungen = !!(_rf.weg && i >= 0 && _rf.weg[i]);
        var zeichen = z.erledigt ? '✓'
                    : (uebersprungen ? '–'
                    : (dran ? '▸' : (werte.length ? '◦' : '·')));
        var klasse = z.erledigt ? 'ok'
                   : (uebersprungen ? 'weg'
                   : (dran ? 'dran' : (werte.length ? 'vor' : '')));
        var kurz = werte.length ? _rfWerteKurz(werte) : '';
        var detail = werte.length
          ? '<div class="vi-rf-st-w">' + werte.map(function (w) {
              return '<span><i>' + escH(w.n) + '</i><b' + (w.f ? ' class="vorbelegt"' : '') + '>' +
                     escH(w.v) + '</b></span>';
            }).join('') + '</div>'
          : '';
        /* v1384: anspringbar ist nur, was NOCH offen ist und nicht gerade
           dran. `i` ist der Index in _rf.offen; die Bloecke vor der Liste
           (bereits gefuellt, aus dem Formular) tragen negative Indizes und
           sind damit von selbst ausgeschlossen. */
        var springbar = (i >= 0) && !z.erledigt && !dran && !uebersprungen;
        return '<div class="vi-rf-st ' + klasse + (werte.length ? ' hatwerte' : '') +
               (springbar ? ' springbar' : '') + '" data-i="' + i + '"' +
               (springbar ? ' title="Diesen Block jetzt beantworten"'
                          : (werte.length ? ' title="' + escH(kurz) + '"' : '')) + '>' +
               '<div class="vi-rf-st-k">' +
                 '<span class="z">' + zeichen + '</span>' +
                 '<span class="n">' + escH(_rfKurzname(e)) + '</span>' +
                 (kurz ? '<span class="v' + (z.erledigt ? '' : ' vorbelegt') + '">' + escH(kurz) + '</span>' : '') +
               '</div>' + detail + '</div>';
      }).join('');
    }).join('');

    host.innerHTML =
      '<div class="vi-rf-stand-kopf">Was schon steht' +
        '<b>' + fertigN + ' / ' + gesamtN + '</b></div>' +
      '<div class="vi-rf-stand-body">' + html + '</div>';

    /* Ein Klick klappt die Einzelwerte auf — die Zusammenfassung in der
       Zeile reicht zum Ueberblicken, nicht zum Nachpruefen. */
    [].slice.call(host.querySelectorAll('.vi-rf-st.hatwerte')).forEach(function (z) {
      z.addEventListener('click', function () { z.classList.toggle('auf'); });
    });
    /* ═══ v1384 · DEM SPRUNG FOLGEN KOENNEN ════════════════════════════
       Zwei Dinge, die vorher fehlten:

       1. `block:'nearest'` scrollt so wenig wie moeglich — die Zeile
          landet am Rand des sichtbaren Bereichs und ist formal sichtbar.
          `block:'center'` stellt sie in die Mitte, dorthin, wo das Auge
          ohnehin hinsieht. Und `behavior:'smooth'` macht den Weg
          nachvollziehbar: ein Sprung ohne Bewegung sieht aus wie ein
          Neuaufbau der Liste.
       2. Das Aufleuchten. Es haengt an einer eigenen Klasse, die nur
          gesetzt wird, wenn sich das GEFRAGTE FELD wirklich geaendert
          hat — `_rfStandZeichnen()` laeuft bei jeder Antwort mehrfach,
          und eine Animation, die dabei jedes Mal neu startet, flackert
          statt zu fuehren. */
    try {
      var dranEl = host.querySelector('.vi-rf-st.dran');
      if (dranEl) {
        var _schl = (_rf.offen[_rf.i] && _rf.offen[_rf.i].ids)
                    ? _rf.offen[_rf.i].ids.join(',') : String(_rf.i);
        if (_rf._dranZuletzt !== _schl) {
          _rf._dranZuletzt = _schl;
          dranEl.classList.add('frisch');
          setTimeout(function () {
            try { dranEl.classList.remove('frisch'); } catch (e) {}
          }, 950);
        }
        var _sanft = true;
        try {
          _sanft = !window.matchMedia
                 || !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        } catch (e) {}
        dranEl.scrollIntoView({ block: 'center',
                                behavior: _sanft ? 'smooth' : 'auto' });
      }
    } catch (ex) {}

    /* ═══ v1384 · „das muss schlau sein und interaktiv" ═════════════════
       Wer eine noch offene Zeile anklickt, springt dorthin. Bisher
       bestimmte allein der Co-Pilot die Reihenfolge; wer die Zahl zu
       Block 7 gerade zur Hand hatte, musste trotzdem 4, 5 und 6 abwarten
       oder ueberspringen.

       NUR NACH VORN UND NUR AUF OFFENES: ein erledigter Block wuerde beim
       Anspringen seine eigene Frage noch einmal stellen, und der laufende
       ist schon dran. Beides waere Verwirrung statt Abkuerzung. */
    [].slice.call(host.querySelectorAll('.vi-rf-st.springbar')).forEach(function (z) {
      z.addEventListener('click', function (ev) {
        /* Der Auf-/Zuklapp-Klick der Werte hat Vorrang — sonst koennte man
           die Einzelwerte eines Blocks gar nicht mehr ansehen. */
        if (z.classList.contains('hatwerte') && ev.target.closest('.vi-rf-st-w')) return;
        var ziel = parseInt(z.getAttribute('data-i'), 10);
        if (!isFinite(ziel) || ziel < 0 || ziel === _rf.i) return;
        try { _fsStopHoeren(); } catch (e) {}
        _rf.i = ziel;
        _rfStandZeichnen();
        try { _rfFrage(); } catch (e) {}
      });
    });
  }

  /* Aus „Wie finanzierst du? Eigenkapital, Zinssatz, …" wird „Finanzierung".
     Die ganze Frage passt nicht in eine 210 px breite Spalte, und eine
     abgeschnittene Frage ist schlechter als ein kurzer Name. */
  var RF_KURZ = {
    plz: 'Adresse', objart: 'Objekt & Größe', baujahr: 'Baujahr & Kaufpreis',
    san: 'Sanierung & Inventar', nkm: 'Mieteinnahmen', hg_ul: 'Hausgeld',
    ek: 'Finanzierung', kaufdat: 'Kauf & Übergang', brw: 'Grundstück',
    makrolage: 'Lage', thesis: 'Deine Einschätzung',
    /* v1288 · die neuen Blöcke */
    makler_p: 'Kaufnebenkosten', ds2_zustand: 'Zustand & Energie',
    mietstg: 'Entwicklung', ds2_bevoelkerung: 'Markt & Potenzial',
    afa_satz: 'Steuer'
  };
  function _rfKurzname(e) {
    /* v1282: Die Feinheiten-Bloecke tragen ihren Bereich, nicht die halbe
       Frage. "Objekt: Kuerzel, Wertsteigerung, Anzahl Etagen" passt nicht
       in 196 px - "Objekt · Detail" schon, und mehr braucht die Spalte
       nicht: welche Felder es sind, steht in der Frage selbst. */
    if (e.tiefe && e.bereich) return e.bereich;
    if (e.kurz) return e.kurz;   /* v2364 · Nachfrage nach der Art (_rfArtNachziehen) */
    /* v2395 · Beim Haus (MFH, EFH ...) heisst der Block nicht „Hausgeld" - gefragt
       werden dort die Bewirtschaftungskosten (Befund Modul-25-Aufnahme). */
    if (e.ids.indexOf('hg_ul') >= 0) {
      try { if (!/etw|wohnung/i.test(String(_rfFeld('objart') || ''))) return 'Bewirtschaftung'; } catch (x) {}
    }
    for (var i = 0; i < e.ids.length; i++) { if (RF_KURZ[e.ids[i]]) return RF_KURZ[e.ids[i]]; }
    return String(e.frage).split(/[?,–—]/)[0].slice(0, 22);
  }

  /* ═══════════════════════════════════════════════════════════════════
     v1288 · DIE HALTE — was nach jeder Etappe herauskommt
     ═══════════════════════════════════════════════════════════════════
     Marcel: „dass wir im Deal-Score schon mal sagen: okay, wohin geht die
     Reise, lohnt sich das, lohnt sich das nicht."

     DIE ENTSCHEIDENDE REGEL: gerechnet wird aus dem GESPRAECH, nicht aus
     dem Formular. `DealScore.compute()` und `_buildDeal2FromState()` lesen
     beide aus dem DOM — sie sind hier unbrauchbar, denn im Sprechlauf
     steht noch nichts im Formular. Wuerden wir die Werte vorher
     hineinschreiben, um rechnen zu koennen, waere die Uebernahme-Tabelle
     am Ende sinnlos und der Schutz aus v1267 (Warnung vor dem
     Ueberschreiben) umgangen. Also: die REINEN Rechenkerne benutzen —
     `DealKpis.compute(i)` und `DealScore.computeFromKpis(k)` nehmen beide
     ein einfaches Objekt entgegen und fassen kein DOM an.

     Fuer den Deal Score 2 gibt es keinen solchen reinen Weg: sein
     Datenmodell ist ein eigenes (`kaufpreis`, `dscr`, `zustand`, `lage` …).
     Deshalb wird es hier gebaut — aus denselben KPIs plus den Lage- und
     Zustandsfeldern des Gespraechs. `DealScore2.compute(deal)` selbst
     bleibt unberuehrt; es ist der Rechenkern, und Rechenkerne werden nie
     dupliziert (CLAUDE.md).

     WAS ANGENOMMEN WIRD, STEHT DA. Jede Karte fuehrt ihre Annahmen mit:
     welcher Nebenkostensatz, woher der kommt, und dass das Darlehen als
     „Gesamtinvestition minus Eigenkapital" gerechnet ist. Eine Zahl ohne
     Herkunft ist im Sprechlauf dasselbe Problem wie im Marktbericht. */

  /* Die Stufen der Objektkarte (js/dashboard.js:390) — dieselben Worte,
     dieselben Schwellen. Versalien auf der Pille, Kamelschrift im Text. */
  function _stufe(score) {
    var s = Number(score);
    if (!isFinite(s)) return { wort: '–', kamel: '–', farbe: '#7A7370' };
    if (s >= 85) return { wort: 'SEHR GUT',  kamel: 'Sehr gut',  farbe: '#3FA56C' };   /* v1863 */
    if (s >= 70) return { wort: 'GUT',       kamel: 'Gut',       farbe: '#3FA56C' };
    if (s >= 50) return { wort: 'SOLIDE',    kamel: 'Solide',    farbe: 'var(--wl-b8932f, #b8932f)' };   /* v1290c: auf hellem Grund traegt das helle Gold nicht */
    if (s >= 35) return { wort: 'SCHWACH',   kamel: 'Schwach',   farbe: '#B8625C' };
    return          { wort: 'KRITISCH',  kamel: 'Kritisch',  farbe: '#D8564C' };
  }

  /* ── Die Kaufnebenkosten, die der Rechnung zugrunde liegen ──────────
     Drei Quellen in dieser Reihenfolge, und die Karte sagt, welche es war:
       1. gesagt      — der Nutzer hat die Saetze genannt
       2. Einstellung — Investmentprofil + amtlicher GrESt-Satz zur PLZ
       3. Pauschale   — 10 % vom Kaufpreis, Marcels ausdrueckliche Vorgabe
                        („Ansonsten kann man aber auch sagen 10 Prozent
                         vom Kaufpreis oder Sonstiges") */
  var NK_IDS = ['makler_p', 'notar_p', 'gba_p', 'gest_p', 'ji_p'];
  function _rfNkAnnahme() {
    var summe = 0, gesagt = 0, ausProfil = 0;
    NK_IDS.forEach(function (id) {
      var v = (_rf && _rf.data && _rf.data.fields) ? _rf.data.fields[id] : undefined;
      var n = _rfNum(v);
      if (n == null) return;
      summe += n; gesagt++;
      /* v1288b: WOHER der Wert kommt, steht in `_rf.quelle`. Ohne diese
         Unterscheidung meldete die Karte „von dir genannt" an Saetzen,
         die aus einem Knopfdruck auf „Einstellungen uebernehmen" kamen —
         gemessen am 10.09.2026: 12,27 %, kein Wort davon gesprochen. */
      var q = (_rf && _rf.quelle) ? _rf.quelle[id] : null;
      if (q) ausProfil++;
    });
    if (gesagt) {
      var alleAusProfil = (ausProfil === gesagt);
      return { pct: summe, quelle: alleAusProfil ? 'profil' : 'gesagt',
               text: 'Kaufnebenkosten ' + _pz(summe) + ' % — ' +
                     (alleAusProfil ? 'aus deinen Einstellungen übernommen' : 'von dir genannt') };
    }

    var pv = null;
    try { pv = _pvNebenkosten(); } catch (e) { pv = null; }
    if (pv && pv.werte) {
      var s2 = 0;
      Object.keys(pv.werte).forEach(function (id) { s2 += (_rfNum(pv.werte[id]) || 0); });
      if (s2 > 0) {
        var g = _rfGrest();
        return { pct: s2, quelle: 'profil',
                 text: 'Kaufnebenkosten ' + _pz(s2) + ' % — aus deinen Einstellungen' +
                       (g ? ', Grunderwerbsteuer ' + _pz(g.rate) + ' % für ' + g.name : '') };
      }
    }
    return { pct: 10, quelle: 'pauschal', text: 'Kaufnebenkosten 10 % pauschal — angenommen, nicht gesagt' };
  }

  function _pz(n) { return String(Math.round(n * 100) / 100).replace('.', ','); }

  /* ═══ v1895 · BEWIRTSCHAFTUNG POSTEN FUER POSTEN ═══════════════════
     Marcels Entscheidung vom 06.10.2026: „ne a und dann text hinter wenn
     pauschal" — Variante (a) heisst: was der Nutzer nennt, gilt; was er
     NICHT nennt, bleibt pauschal, statt auf null zu fallen.

     HIER STAND BIS v1894 „alles oder nichts":

         var bwkQuelle = (ul || nul) ? 'gesagt' : 'profil';
         if (!ul && !nul) { ...Pauschalquoten... }

     Die Pauschale griff also nur, wenn BEIDE Seiten leer waren. Der
     Sprechlauf fragt aber genau `hg_ul`/`hg_nul` ab (RFRAGEN, Etappe 4)
     und sonst keinen einzigen der sieben Posten. Wer sein Hausgeld nennt
     — der Normalfall bei einer ETW — verlor damit das kalkulatorische
     Mietausfallwagnis, die eigene Ruecklage und die Sonderverwaltung
     stillschweigend auf 0.

     GEMESSEN an den echten Rechenkernen (DealKpis + Dscr, 180.000 EUR /
     940 EUR Kaltmiete / 36.000 EUR EK / 3,8 % / 1,5 %):

       nichts gesagt        -> nul 1.805    cf n.St.  1.065 EUR/J
       nur hg_ul 2.880 gesagt -> nul     0  cf n.St.  2.140 EUR/J

     1.075 EUR im Jahr, und zwar nach OBEN: wer den umlagefaehigen Teil
     seines Hausgelds nennt, stand danach ohne jede Eigentuemerkosten da.

     ── WAS DECKT WELCHER POSTEN (fachliche Begruendung der Weiche) ──
     Das Hausgeld einer WEG deckt ueber `hg_nul` die VERWALTERGEBUEHR und
     die INSTANDHALTUNGSRUECKLAGE ab — deshalb fuehrt das Formular die
     WEG-Ruecklage ausdruecklich als Info-Feld, das NICHT mitsummiert wird
     (index.html:2918, calc.js:1346). Es deckt NICHT:

       · das MIETAUSFALLWAGNIS — eine kalkulatorische Position nach
         Anlage 3 ImmoWertV. Sie steckt in keiner Hausgeldabrechnung,
         weil ihr keine Zahlung gegenuebersteht. Also wird sie immer
         pauschal angesetzt, wenn der Nutzer sie nicht nennt.
       · die SONDERVERWALTUNG (`nul_sonst`) und die EIGENE Ruecklage
         (`eigen_r`) — beides freiwillige Zusatzpositionen OBERHALB des
         Hausgelds. Pauschal anzusetzen hiesse einen SEV-Vertrag bzw.
         eine Spar-Entscheidung zu behaupten, die es nicht geben muss.
         Sie bleiben 0 — ihr Platzhalter im Formular ist ebenfalls 0.

     ── DOPPELZAEHLUNG: WARUM DIE QUOTE EIN DECKEL IST, KEIN AUFSCHLAG ──
     `bwk_anteil_default` (16 %) ist eine SUMMENQUOTE fuer die ganze nicht
     umlagefaehige Seite — der Einstellungsdialog sagt es wortgleich:
     „Verwaltung, Ruecklagen" (investment-profile.js:212). Wuerde das
     Wagnis mit seinem eigenen Satz (`mietausfall_pct`, 1 %) ZUSAETZLICH
     obendrauf kommen, rechnete ein Objekt ohne jede Angabe plötzlich mit
     17 % statt 16 % — jede bestehende Kalkulation haette sich verschoben.
     Deshalb: das Wagnis wird aus der Quote HERAUSGERECHNET, der Rest geht
     an `hg_nul`. Ohne jede Angabe steht die Summe damit auf den Cent da,
     wo sie vor v1895 stand.

     ── DIE GRUNDSTEUER BEWEGT DEN CASHFLOW NICHT ──
     Gemessen: 336 EUR Grundsteuer zusaetzlich eingetragen aenderten
     cf n.St. um 0 EUR. Sie laeuft als UMLAGEFAEHIG (§ 2 Nr. 1 BetrKV)
     und ist damit ein durchlaufender Posten — `DealKpis` rechnet
     `bwk_cf = bwk_nul` (deal-kpis.js:83). Sie bewegt nur die
     Anzeige-Summe. Einen eigenen Pauschalsatz hat sie nicht; sie steckt
     im umlagefaehigen Rest.

     Rueckgabe: { ul, nul, quelle, posten: [...] }, wobei jeder Posten
     `quelle` 'gesagt' | 'pauschal' | 'nicht_angesetzt' traegt und die
     pauschalen einen fertigen Klartext-Vermerk (`vermerk`) fuer die
     Anzeige — Marcels „Text hinter". */
  var BWK_POSTEN = [
    { id: 'hg_ul',       seite: 'ul',  label: 'Hausgeld, umlagefähiger Teil',
      rest: 1 },
    { id: 'grundsteuer', seite: 'ul',  label: 'Grundsteuer' },
    { id: 'ul_sonst',    seite: 'ul',  label: 'Sonstiges umlagefähig' },
    { id: 'hg_nul',      seite: 'nul', label: 'Hausgeld, dein eigener Teil',
      rest: 1 },
    { id: 'eigen_r',     seite: 'nul', label: 'Eigene Instandhaltungsrücklage' },
    { id: 'mietausfall', seite: 'nul', label: 'Kalkulatorischer Mietausfall',
      satz: 'mietausfall_pct' },
    { id: 'nul_sonst',   seite: 'nul', label: 'Sonderverwaltung' }
  ];

  function _rfBwkPosten(nkmMonat) {
    /* Einheit am Anzeigecode ausgelesen, nicht angenommen: `nkm` ist die
       MONATS-Nettokaltmiete (index.html fuehrt das Feld als „Nettokaltmiete
       / Monat", calc.js rechnet durchgaengig `nkm*12`). Die Quoten in den
       Einstellungen stehen auf der JAHRES-Kaltmiete. */
    var nkm = (nkmMonat == null) ? _rfNum(_rfFeld('nkm')) : nkmMonat;
    var nkmJ = (nkm != null && nkm > 0) ? nkm * 12 : 0;

    var qUl  = _profilZahl('bwk_ul_pct_default');
    var qNul = _profilZahl('bwk_anteil_default');

    var posten = [], gesagt = 0, pauschal = 0;
    var deckel = { ul: (qUl  != null && nkmJ > 0) ? nkmJ * qUl  / 100 : null,
                   nul: (qNul != null && nkmJ > 0) ? nkmJ * qNul / 100 : null };
    var genannt = { ul: 0, nul: 0 }, vorab = { ul: 0, nul: 0 };
    var restPosten = {};

    /* Erster Durchgang: ABWESENHEIT pruefen, nicht Zahlenwert.
       `_rfNum` gibt null zurueck, wenn nichts dasteht — nie 0. „Nicht
       angegeben" und „angegeben als 0" bleiben damit zwei verschiedene
       Dinge, und wer bewusst eine 0 eintraegt, bekommt keine Pauschale
       darueber. (Ein `|| 0`-Fallback wie vor v1895 kann das nicht
       unterscheiden: `Number(null)` ist 0 und besteht `isFinite`.) */
    BWK_POSTEN.forEach(function (p) {
      var n = _rfNum(_rfFeld(p.id));
      if (n != null) {
        posten.push({ id: p.id, label: p.label, seite: p.seite,
                      betrag: n, quelle: 'gesagt' });
        genannt[p.seite] += n;
        gesagt++;
        return;
      }
      if (p.rest) { restPosten[p.seite] = p; return; }   /* Rest kommt zuletzt */
      /* Ein Posten mit EIGENEM Satz in den Einstellungen wird pauschal
         angesetzt — unabhaengig davon, was sonst gesagt wurde. Das
         Mietausfallwagnis ist genau dieser Fall. */
      if (p.satz) {
        var s = _profilZahl(p.satz);
        if (s != null && s > 0 && nkmJ > 0) {
          var b = nkmJ * s / 100;
          posten.push({ id: p.id, label: p.label, seite: p.seite, betrag: b,
                        quelle: 'pauschal', satz: s,
                        vermerk: _bwkVermerk(p.label, b, s) });
          vorab[p.seite] += b;
          pauschal++;
          return;
        }
      }
      /* Alles andere: ausdruecklich NICHT angesetzt, mit Begruendung —
         kein stilles 0, aber auch keine erfundene Zahl. */
      posten.push({ id: p.id, label: p.label, seite: p.seite, betrag: 0,
                    quelle: 'nicht_angesetzt' });
    });

    /* Zweiter Durchgang: der Rest-Posten je Seite traegt, was die
       Summenquote noch nicht abgedeckt hat. */
    ['ul', 'nul'].forEach(function (seite) {
      var p = restPosten[seite];
      if (!p) return;
      var d = deckel[seite];
      if (d == null) {
        posten.push({ id: p.id, label: p.label, seite: seite, betrag: 0,
                      quelle: 'nicht_angesetzt' });
        return;
      }
      var b = Math.max(0, d - genannt[seite] - vorab[seite]);
      if (b <= 0) {
        posten.push({ id: p.id, label: p.label, seite: seite, betrag: 0,
                      quelle: 'nicht_angesetzt' });
        return;
      }
      var satz = nkmJ > 0 ? Math.round(b / nkmJ * 1000) / 10 : null;
      posten.push({ id: p.id, label: p.label, seite: seite, betrag: b,
                    quelle: 'pauschal', satz: satz,
                    vermerk: _bwkVermerk(p.label, b, satz) });
      pauschal++;
    });

    var ul = 0, nul = 0;
    posten.forEach(function (p) { if (p.seite === 'ul') ul += p.betrag; else nul += p.betrag; });
    /* ── v1898 · DAS WAGNIS GEHOERT NICHT IN DIE WERBUNGSKOSTEN ────────
     * Marcel am 06.10.2026: „das Mietausfallrisiko, das darf nicht mit in
     * die Werbungskosten." § 9 Abs. 1 Satz 1 EStG verlangt eine
     * Aufwendung; ein kalkulatorisches Wagnis (§ 19 Abs. 2 Nr. 4
     * ImmoWertV) wird nie gezahlt. Im Cashflow bleibt es (`nul`), fuer
     * die Steuerzeile wird `nul_st` mitgegeben. */
    var _maw = 0;
    posten.forEach(function (p) { if (p.id === 'mietausfall') _maw += p.betrag; });

    return {
      ul: ul, nul: nul, nul_st: nul - _maw, mietausfall: _maw, posten: posten,
      pauschale: posten.filter(function (p) { return p.quelle === 'pauschal'; }),
      quelle: pauschal ? (gesagt ? 'gemischt' : 'profil') : 'gesagt'
    };
  }

  /* Marcels „Text hinter" — ein Satz, den ein Kunde versteht. Kein
     „pauschal (Profil)": das sagt dem Nicht-Techniker nichts darueber,
     dass er die Zahl selbst ersetzen kann. */
  function _bwkVermerk(label, betrag, satz) {
    var s = (satz != null && isFinite(satz))
      ? (' — ' + String(Math.round(satz * 10) / 10).replace('.', ',') + ' % deiner Jahresmiete')
      : '';
    return 'Diese Zahl habe ich geschätzt' + s +
           ', weil du dazu nichts gesagt hast. Trag deinen eigenen Wert ein, dann rechne ich damit.';
  }

  /* Eine Zeile fuer die Score-Karte: „X und Y habe ich geschaetzt". */
  function _bwkVermerkZeile(B) {
    if (!B || !B.pauschale || !B.pauschale.length) return '';
    var teile = B.pauschale.map(function (p) {
      return p.label + ' ' + _euroKurz(p.betrag);
    });
    return 'Geschätzt, weil du dazu nichts gesagt hast: ' + teile.join(' · ');
  }

  /* ── Die Kennzahlen aus dem Gespraech ───────────────────────────────
     Gibt null zurueck, wenn Kaufpreis oder Miete fehlen. Kein halber
     Score: „Wo die Quelle endet, endet die Rechnung." */
  function _rfKennzahlen() {
    if (!window.DealKpis || typeof window.DealKpis.compute !== 'function') return null;
    var kp  = _rfNum(_rfFeld('kp'));
    var nkm = _rfNum(_rfFeld('nkm'));
    if (kp == null || kp <= 0 || nkm == null || nkm <= 0) return null;

    var nk = _rfNkAnnahme();
    var nkEur = kp * nk.pct / 100;
    var san   = _rfNum(_rfFeld('san')) || 0;
    var moebl = _rfNum(_rfFeld('moebl')) || 0;
    var ze    = _rfNum(_rfFeld('ze')) || 0;
    /* v3029-rechnen: Inventar steckt im Kaufpreis (v2261, DealKpis gi = kp + nk + san) - bis v3028
       kam moebl hier noch einmal dazu, und das Darlehen d1 = gi - ek war um den Moebelbetrag zu hoch. */
    var gi    = kp + nkEur + san;

    /* Eigenkapital: gesagt, sonst aus der EK-Quote der Einstellungen. */
    var ek = _rfNum(_rfFeld('ek')), ekQuelle = 'gesagt';
    if (ek == null) {
      var q = _profilZahl('ek_quote_default');
      if (q != null) { ek = kp * q / 100; ekQuelle = 'profil'; }
      else { ek = 0; ekQuelle = 'null'; }
    }
    /* Das Darlehen wird im Sprechlauf nicht gefragt — dort geht es um
       Eigenkapital. Also die Gegenrechnung: was nicht Eigenkapital ist,
       ist finanziert. Das steht als Annahme auf der Karte. */
    var d1 = Math.max(0, gi - ek);
    var d1z = _rfNum(_rfFeld('d1z'));
    var d1t = _rfNum(_rfFeld('d1t'));
    var zinsQuelle = 'gesagt';
    if (d1z == null) {
      try {
        var P = window.DealPilotInvestmentProfile;
        var z = (P && typeof P.getZins === 'function') ? P.getZins() : null;
        if (typeof z === 'number' && isFinite(z) && z > 0) { d1z = z; zinsQuelle = 'profil'; }
      } catch (e) {}
    }
    if (d1t == null) { d1t = _profilZahl('tilgung_default'); if (d1t != null) zinsQuelle = (zinsQuelle === 'gesagt' ? 'gemischt' : zinsQuelle); }

    /* Bewirtschaftung — POSTEN FUER POSTEN (v1895, siehe _rfBwkPosten). */
    var _B = _rfBwkPosten(nkm);
    var ul  = _B.ul;
    var nul = _B.nul;
    var bwkQuelle = _B.quelle;

    var afaSatz = _rfNum(_rfFeld('afa_satz'));
    var gebAnt  = _rfNum(_rfFeld('geb_ant'));
    var afa = 0;
    if (afaSatz != null && gebAnt != null) afa = gi * gebAnt / 100 * afaSatz / 100;

    var K = window.DealKpis.compute({
      kp: kp, nk: nkEur, san: san, moebl: moebl,
      nkm: nkm, ze: ze,
      bwk_ul: ul, bwk_nul: nul, bwk_nul_st: _B.nul_st,   /* v1898 */
      leerstand_pct: _rfNum(_rfFeld('leerstand')) || 0,   /* v3030: wie calc.js */
      d1: d1, d1z: d1z || 0, d1t: d1t || 0,
      ek: ek, afa: afa, grenz: _rfNum(_rfFeld('grenz')) || 0
    });

    /* Wertpuffer: nur, wenn es einen Verkehrswert GIBT. Ohne
       Marktpreisindikation gibt es keinen — dann ist der Puffer 0 und
       nicht etwa „unbekannt gleich gut" (calc.js:1506 macht es genauso). */
    var svw = _rfNum(_rfFeld('svwert'));
    if (svw == null && _rf && _rf.markt && _rf.markt.mw) svw = _rf.markt.mw;
    var wp = (svw != null && svw > 0) ? (svw - kp) : 0;

    return {
      K: K, kp: kp, nkm: nkm, ze: ze, gi: gi, ek: ek, d1: d1,
      d1z: d1z, d1t: d1t, nk: nk, nkEur: nkEur, wp: wp, svw: svw,
      quellen: { ek: ekQuelle, zins: zinsQuelle, bwk: bwkQuelle },
      bwk: _B                      /* v1895: die Posten samt Vermerken */
    };
  }

  /* ── Deal Score (Stufe 1) ─────────────────────────────────────────── */
  function _rfScore1() {
    var Z = _rfKennzahlen();
    if (!Z || !window.DealScore || typeof window.DealScore.computeFromKpis !== 'function') return null;
    var S = window.DealScore.computeFromKpis({
      kp: Z.kp, cf_m: Z.K.cf_m || 0, nmy: Z.K.nmy || 0, ltv: Z.K.ltv || 0,
      dscr: Z.K.dscr || 0, wp_kpi: Z.wp, mstg: _rfNum(_rfFeld('mietstg')) || 1.5,
      /* v2141: ohne Darlehen entfallen LTV und DSCR im Score. */
      darlehen: (Z.K.d_total != null && isFinite(Z.K.d_total)) ? Z.K.d_total : null
    });
    return { S: S, Z: Z };
  }

  /* ── Deal Score 2 (Stufe 2) ───────────────────────────────────────── */
  var _ML_MAP = { sehr_gut: 'sehr_gut', gut: 'gut', durchschnittlich: 'mittel',
                  schwach: 'einfach', sehr_schwach: 'problematisch' };
  function _rfScore2() {
    var Z = _rfKennzahlen();
    if (!Z || !window.DealScore2 || typeof window.DealScore2.compute !== 'function') return null;
    var K = Z.K, wfl = _rfNum(_rfFeld('wfl'));
    var deal = {};
    deal.bruttorendite = K.bmy;
    deal.nettorendite  = K.nmy;
    deal.cashflowMonatlich = K.cf_m;
    /* v4760: wie dealscore2-ui - EK-Rendite Stufe 2 aus DpEkRendite (nach Steuer, mit Tilgung) */
    var _e2 = (Z.ek > 0 && window.DpEkRendite && K.cf_op != null && K.cf_ns != null)
      ? DpEkRendite.rechne({ cf_op: K.cf_op, steuer: K.cf_op - K.cf_ns, tilg: K.tilg_j || 0, bspar: K.bspar_y || 0, ek: Z.ek }) : null;
    deal.cashOnCash = (_e2 && _e2.k2 != null && isFinite(_e2.k2)) ? _e2.k2
                    : (Z.ek > 0 && K.cf_ns != null) ? (K.cf_ns / Z.ek) * 100
                    : (K.cf_ns > 0 ? 999 : (K.cf_ns < 0 ? -50 : 0));
    deal.dscr = K.dscr;
    deal.ltv  = K.ltv;
    deal.zinsSatz = Z.d1z;
    deal.tilgung  = Z.d1t;
    deal.eigenkapitalQuote = (Z.gi > 0) ? (Z.ek / Z.gi) * 100 : null;
    deal.leerstandPct = _rfNum(_rfFeld('leerstand'));
    if (K.bwk_nul > 0 && Z.nkm > 0) deal.instandhaltungPctNkm = (K.bwk_nul * 0.35) / (Z.nkm * 12) * 100;
    deal.zustand       = _rfFeld('ds2_zustand') || null;
    deal.energieKlasse = _rfFeld('ds2_energie') || null;
    deal.mietausfallRisiko = _rfFeld('ds2_mietausfall') || null;
    if (wfl != null && wfl > 0 && Z.nkm > 0) deal.istMieteEurQm = Z.nkm / wfl;   /* v3279 · ohne Zuschläge, wie dealscore2-ui.js */
    deal.marktmieteEurQm = _rfNum(_rfFeld('ds2_marktmiete'));
    /* v3740a · der Rückfall auf die Indikation nur, wo das Feld im Detailgrad sichtbar ist - sonst zeigte der
       Zwischenstand in Einsteiger einen anderen Investor Deal Score als die App nach dem Speichern */
    if (deal.marktmieteEurQm == null && _rf && _rf.markt && _rf.markt.mietSqm && _rfMarktErlaubt('ds2_marktmiete')) deal.marktmieteEurQm = _rf.markt.mietSqm;
    deal.mietwachstumPct = _rfNum(_rfFeld('mietstg'));
    deal.bevoelkerung = _rfFeld('ds2_bevoelkerung') || null;
    deal.nachfrage    = _rfFeld('ds2_nachfrage') || null;
    deal.mikrolage    = _ML_MAP[_rfFeld('mikrolage')] || null;
    if (Z.kp > 0 && Z.nkm > 0) deal.eigenerFaktor = Z.kp / (Z.nkm * 12);
    deal.marktFaktor = _rfNum(_rfFeld('ds2_marktfaktor'));
    deal.wertsteigerung = _rfFeld('ds2_wertsteigerung') || null;
    deal.entwicklungsmoeglichkeiten = _rfFeld('ds2_entwicklung') || null;
    /* v1609 · `qualitaetSterne` wurde nie gesetzt - der KPI
       "Qualitaet & Zustand" blieb deshalb IMMER leer, egal was der
       Nutzer angab. Das Formular fuehrt vier Sternebewertungen
       (Kueche, Bad, Boden, Fenster); der Score will EINE Zahl von 1
       bis 5. Gemittelt wird nur ueber die, die wirklich bewertet
       wurden - ein nicht vergebener Stern ist keine Null, sondern
       keine Angabe. */
    var _st = ['qual_kueche', 'qual_bad', 'qual_boden', 'qual_fenster']
      .map(function (id) { return _rfNum(_rfFeld(id)); })
      .filter(function (v) { return v != null && v > 0; });
    if (_st.length) {
      deal.qualitaetSterne =
        Math.round((_st.reduce(function (a, b) { return a + b; }, 0) / _st.length) * 10) / 10;
    }
    var R = window.DealScore2.compute(deal);
    return { R: R, Z: Z, deal: deal };
  }

  /* ═══════════════════════════════════════════════════════════════════
     v1292 · AUS ZAHLEN WIRD EINE ENTSCHEIDUNG
     ═══════════════════════════════════════════════════════════════════
     Marcels Auftrag: „Mach da einfach was richtig Geiles, dass man, wenn
     man da durchgeführt wird, direkt eine Kaufentscheidung treffen kann."

     Ein Score allein trifft keine Entscheidung. Was fehlt, sind drei
     Dinge, und alle drei lassen sich RECHNEN — keins davon ist geraten:

       1. WANN LOHNT ES SICH?      Break-even.
       2. WAS IST NOCH DRIN?       Mietpotenzial gegen die Marktmiete.
       3. WAS MUESSTE SICH AENDERN? Die Hebel, mit ihrer Wirkung in Punkten.

     ── 1. BREAK-EVEN ───────────────────────────────────────────────────
     `IrrEngine.breakEven(cfReihe, ek)` ist ein reiner Rechenkern — er
     nimmt eine Zahlungsreihe und gibt drei Jahre zurueck: wann der
     Cashflow positiv wird, wann die Summe positiv wird, wann das
     Eigenkapital zurueck ist. Denselben, den die Kennzahlen-Kachel nutzt.

     Die REIHE muss der Sprechlauf bauen, und dabei ist er ehrlich: er
     rechnet mit Mietsteigerung und Kostensteigerung, aber ohne
     Tilgungsverlauf, Steuerwirkung und Anschlussfinanzierung — die
     braeuchten Angaben, die im Gespraech nicht alle fallen. Das steht
     als Annahme auf der Karte. Eine Naeherung, die sich als solche zeigt,
     ist brauchbar; eine, die sich als Rechnung ausgibt, nicht.

     ── 2. MIETPOTENZIAL ────────────────────────────────────────────────
     Marcel: „mit der Marktpreisindikation holen wir uns ja auch gleich
     passend die Marktmieten mit rein. Dass wir das einmal abgleichen,
     dann auch Mietpotenzial angeben und vielleicht auch eine Steigerung."

     Die Marktmiete kommt aus der Marktpreisindikation (`rent.median_per_sqm`),
     die Ist-Miete aus dem Gespraech. Die Luecke dazwischen ist das
     Potenzial — in Euro je Monat und im Jahr.

     UND DANN WIRD ES MIETRECHT, nicht Rechnen. Marcels Punkt: „je nachdem,
     was du vorhast, die Wohnung ist ja vermietet, was das fuer ein
     Mietvertrag ist … wenn's ein Indexmietvertrag ist, dann kannst du
     halt keine Renovierungsmassnahmen geltend machen … ansonsten
     koenntest du vielleicht nach drei Jahren erhoehen. Vielleicht schaut
     man dann in der Region auch, ob's da eine Kappungsgrenze ist."

     Was hier steht, ist BEWUSST allgemein gehalten und als Hinweis
     gekennzeichnet — es ist keine Rechtsberatung, und die Kappungsgrenze
     haengt an einer Verordnung des jeweiligen Landes, die wir nicht
     fuehren. Der Co-Pilot sagt, WAS zu pruefen ist, und rechnet, WAS es
     brachte. Das Pruefen bleibt beim Nutzer.

     ── 3. DIE HEBEL ────────────────────────────────────────────────────
     Marcel: „wenn das und das, die und die Werte sind nicht so gut, wenn
     du die und die steigern koenntest, dann waere es super."

     Das laesst sich BEWEISEN statt behaupten: `DealScore2.compute(deal)`
     ist rein. Also wird der Deal einmal mit einer realistischen Aenderung
     nachgerechnet und die Differenz gezeigt — „Kaufpreis 5 % tiefer:
     Score +7". Keine Faustregel, kein Gefuehl: dieselbe Rechnung, ein
     Wert anders.

     Gezeigt werden nur Hebel, die wirklich etwas bewegen (>= 2 Punkte),
     hoechstens vier, der staerkste zuerst. */

  /* Die Zahlungsreihe fuer den Break-even. Bewusst schlicht und benannt. */
  function _rfCfReihe(Z, jahre) {
    if (!Z || !Z.K) return null;
    jahre = jahre || 15;
    var mietStg = (_rfNum(_rfFeld('mietstg')) || 1.5) / 100;
    var kostStg = (_rfNum(_rfFeld('kostenstg')) || 2.0) / 100;
    var K = Z.K;
    var mieteJ = K.nkm_j || 0;
    var bwkJ   = K.bwk_cf || 0;
    var rateJ  = K.rate_j || 0;
    var reihe = [];
    for (var i = 0; i < jahre; i++) {
      var m = mieteJ * Math.pow(1 + mietStg, i);
      var b = bwkJ   * Math.pow(1 + kostStg, i);
      reihe.push(m - b - rateJ);
    }
    return reihe;
  }

  function _rfBreakEven(Z) {
    try {
      if (!window.IrrEngine || typeof window.IrrEngine.breakEven !== 'function') return null;
      var reihe = _rfCfReihe(Z, 20);
      if (!reihe) return null;
      var be = window.IrrEngine.breakEven(reihe, Z.ek || 0);
      return { cf: be.cf, kum: be.kum, kumEk: be.kumEk, reihe: reihe };
    } catch (e) { return null; }
  }

  /* ── Mietpotenzial ───────────────────────────────────────────────── */
  function _rfMietPotenzial(Z) {
    var wfl = _rfNum(_rfFeld('wfl'));
    if (!Z || !wfl || wfl <= 0) return null;
    var ist = (Z.nkm || 0) / wfl;
    var markt = _rfNum(_rfFeld('ds2_marktmiete'));
    if (markt == null && _rf && _rf.markt && _rf.markt.mietSqm != null) markt = _rf.markt.mietSqm;
    if (markt == null || markt <= 0) return null;
    var diffQm = markt - ist;
    var diffMon = diffQm * wfl;
    return {
      ist: ist, markt: markt, diffQm: diffQm, diffMon: diffMon,
      diffJahr: diffMon * 12,
      pct: ist > 0 ? (diffQm / ist * 100) : null,
      /* v1292b: WOHER die Marktmiete kommt, steht in _rf.quelle — nicht
         daran, ob das Feld gefuellt ist. Die Marktpreisindikation FUELLT
         es ja; die alte Pruefung meldete deshalb „deine Angabe" an einem
         Wert, den der Co-Pilot selbst geholt hatte. */
      quelle: (_rf && _rf.quelle && _rf.quelle['ds2_marktmiete']) || 'deine Angabe'
    };
  }

  /* ═══ v1295 · Wie viel davon ist WIRKLICH erreichbar ═══════════════════
     Marcels Punkt: „Vielleicht schaut man dann in der Region auch, ob's da
     eine Kappungsgrenze ist und ob man dann schon oben liegt und ob man da
     noch erhoehen koennte."

     Das Mietpotenzial allein beantwortet das nicht. 292 € im Monat klingen
     nach 292 € — im laufenden Vertrag sind es aber hoechstens, was die
     KAPPUNGSGRENZE zulaesst: +20 % in drei Jahren, in Gebieten mit
     angespanntem Wohnungsmarkt +15 %, und in beiden Faellen nie ueber die
     ortsuebliche Vergleichsmiete hinaus.

     Also wird die Luecke GETEILT:

       im Vertrag erreichbar  = min(Marktmiete, Ist x 1,20) - Ist
       erst bei Neuvermietung = der Rest

     GERECHNET WIRD MIT 20 %, nicht mit 15. Ob ein Ort als angespannt gilt,
     steht in einer Verordnung des jeweiligen Landes, die wir nicht fuehren
     — und die 15 % zu unterstellen, wo sie vielleicht nicht gelten, waere
     eine erfundene Einschraenkung. Der Hinweis steht daneben: wer in einem
     solchen Gebiet kauft, rechnet mit 15.

     DIE MARKTMIETE IST DIE GRENZE, nicht ein Wunsch: liegt die Ist-Miete
     schon nahe am Markt, ist die Kappungsgrenze gar nicht das Hindernis —
     dann steht da „du liegst schon fast oben", und das ist die ehrlichere
     Auskunft als eine Prozentzahl. */
  function _rfMietSpielraum(P) {
    if (!P || !P.ist || !P.markt || P.diffMon <= 0) return null;
    var wfl = _rfNum(_rfFeld('wfl'));
    if (!wfl || wfl <= 0) return null;
    var istMon    = P.ist * wfl;
    var marktMon  = P.markt * wfl;
    var kappMon   = istMon * 1.20;              /* Kappungsgrenze, Regelfall */
    var kapp15Mon = istMon * 1.15;              /* angespannter Markt */
    var imVertrag   = Math.max(0, Math.min(marktMon, kappMon) - istMon);
    var imVertrag15 = Math.max(0, Math.min(marktMon, kapp15Mon) - istMon);
    var rest        = Math.max(0, marktMon - istMon - imVertrag);
    return {
      istMon: istMon, marktMon: marktMon,
      imVertrag: imVertrag, imVertrag15: imVertrag15, rest: rest,
      /* Bremst die Kappungsgrenze, oder ist der Markt schon fast erreicht? */
      gebremst: kappMon < marktMon,
      ausgereizt: (marktMon - istMon) / istMon < 0.05
    };
  }

  /* Was mit dem Potenzial anzufangen ist — Mietrecht in Stichworten,
     ausdruecklich als Hinweis, nicht als Beratung. */
  function _rfMietWege(P) {
    if (!P || P.diffMon <= 20) return '';
    var S = _rfMietSpielraum(P);
    var kopf = '';
    if (S) {
      kopf = '<div class="vi-mp-teil">' +
        (S.gebremst
          ? '<div class="vi-mp-z"><i>Im laufenden Vertrag</i><b>bis ' + _euroKurz(S.imVertrag) + '/Mon</b></div>' +
            '<div class="vi-mp-z"><i>Erst bei Neuvermietung</i><b>' + _euroKurz(S.rest) + '/Mon</b></div>' +
            '<small>Die <b>Kappungsgrenze</b> deckelt die Anhebung auf 20 % in drei Jahren — und nie über ' +
            'die ortsübliche Vergleichsmiete hinaus. In Gebieten mit angespanntem Wohnungsmarkt sind es ' +
            'nur 15 %, dann wären es <b>' + _euroKurz(S.imVertrag15) + '/Mon</b>. Ob dein Ort dazugehört, ' +
            'steht in der Verordnung deines Bundeslandes.</small>'
          : '<div class="vi-mp-z"><i>Im laufenden Vertrag erreichbar</i><b>' + _euroKurz(S.imVertrag) + '/Mon</b></div>' +
            '<small>Die Kappungsgrenze (20 % in drei Jahren) bremst hier <b>nicht</b> — der Abstand zur ' +
            'ortsüblichen Vergleichsmiete ist kleiner als das, was sie zuließe. Die Miete ist die Grenze, ' +
            'nicht das Gesetz.</small>') +
        '</div>';
    }
    var wege = [];
    wege.push('<b>Bei Neuvermietung</b> ist der Sprung sofort möglich — dort begrenzt nur eine ' +
              'etwaige Mietpreisbremse, nicht die Kappungsgrenze.');
    wege.push('<b>Im laufenden Vertrag</b> geht eine Anhebung zur ortsüblichen Vergleichsmiete ' +
              'frühestens 15 Monate nach der letzten Änderung, und die <b>Kappungsgrenze</b> ' +
              'deckelt sie auf 20 % in drei Jahren — in Gebieten mit angespanntem Wohnungsmarkt ' +
              'auf 15 %. Ob dein Ort dazugehört, steht in der Verordnung deines Bundeslandes.');
    wege.push('<b>Index- oder Staffelmietvertrag?</b> Dann gilt die Vereinbarung statt der ' +
              'Vergleichsmiete — und bei einem Indexmietvertrag lässt sich eine Modernisierung ' +
              '<b>nicht</b> zusätzlich umlegen. Das ändert die Rechnung für eine Sanierung.');
    wege.push('<b>Nach einer Modernisierung</b> sind bis zu 8 % der Kosten jährlich umlegbar, ' +
              'gedeckelt auf 3 €/m² in sechs Jahren (bei Mieten unter 7 €/m²: 2 €).');
    return kopf +
           '<details class="vi-sc-mehr"><summary>Wie du da hinkommst</summary>' +
           wege.map(function (w) { return '<div class="vi-lg-t">' + w + '</div>'; }).join('') +
           '<div class="vi-lg-t" style="opacity:.6">Das sind Anhaltspunkte, keine Rechtsberatung — ' +
           'welcher Weg offensteht, hängt an deinem Mietvertrag und am Ort.</div>' +
           '</details>';
  }

  /* ── Die Hebel: gerechnet, nicht geraten ─────────────────────────────
     v1292b · IN STUFEN, nicht mit einem festen Schritt.

     Gemessen am Testobjekt (200.000 € bei 490 € Miete, Score 53): ein
     Kaufpreis 5 % tiefer aenderte den Score um **null Punkte**. Kein
     Fehler — bei einem so schwachen Objekt liegen die Renditekennzahlen
     am unteren Anschlag, und dort ist die Interpolation flach. Vom Boden
     faellt man nicht tiefer, aber man steigt auch nicht leicht auf.

     Ergebnis war eine LEERE Hebel-Liste — ausgerechnet dort, wo man sie
     am dringendsten braucht. Ein Ratgeber, der bei einem schlechten Deal
     schweigt, ist kein Ratgeber.

     Jetzt wird je Hebel eine STAFFEL probiert und der KLEINSTE Schritt
     gezeigt, der wirklich etwas bewegt. „Kaufpreis 15 % tiefer: +6" sagt
     mehr als Schweigen — und es ist dieselbe Rechnung, nur ehrlicher
     dosiert.

     Und die Miete bekommt einen eigenen Zielwert: liegt eine Marktmiete
     vor, wird auf sie gerechnet statt auf einen Prozentsatz. „Miete auf
     Marktniveau (782 €): +9" ist ein Satz, mit dem man etwas anfangen
     kann. Damit hängen Mietpotenzial und Hebel an derselben Zahl. */
  function _rfHebelProben() {
    var kp = _rfNum(_rfFeld('kp')), nkm = _rfNum(_rfFeld('nkm'));
    var ek = _rfNum(_rfFeld('ek')) || 0, d1z = _rfNum(_rfFeld('d1z')), d1t = _rfNum(_rfFeld('d1t'));
    var wfl = _rfNum(_rfFeld('wfl'));
    var P = null; try { P = _rfMietPotenzial(_rfKennzahlen()); } catch (e) {}
    var proben = [];

    if (kp > 0) proben.push({ id: 'kp', wie: 'Verhandeln — der stärkste Hebel, den du selbst in der Hand hast.',
      stufen: [0.05, 0.10, 0.15, 0.20].map(function (q) {
        return { wert: Math.round(kp * (1 - q)),
                 txt: 'Kaufpreis <b>' + Math.round(q * 100) + ' % tiefer</b> (' + _euroKurz(kp * (1 - q)) + ')' };
      }) });

    if (nkm > 0) {
      var mietStufen = [];
      /* Der Marktwert zuerst: er ist kein Wunsch, sondern eine Zahl. */
      if (P && P.diffMon > 20 && wfl > 0) {
        mietStufen.push({ wert: Math.round(P.markt * wfl),
          txt: 'Miete auf <b>Marktniveau</b> (' + _euroKurz(P.markt * wfl) + '/Mon)' });
      }
      [0.10, 0.20, 0.30].forEach(function (q) {
        mietStufen.push({ wert: Math.round(nkm * (1 + q)),
          txt: 'Miete <b>' + Math.round(q * 100) + ' % höher</b> (' + _euroKurz(nkm * (1 + q)) + '/Mon)' });
      });
      proben.push({ id: 'nkm', stufen: mietStufen,
        wie: 'Über Neuvermietung, Anhebung zur Vergleichsmiete oder Modernisierung.' });
    }

    if (kp > 0) proben.push({ id: 'ek', wie: 'Senkt LTV und Kapitaldienst — wirkt auf Finanzierung und Risiko zugleich.',
      stufen: [0.10, 0.20, 0.30].map(function (q) {
        return { wert: Math.round(ek + kp * q),
                 txt: '<b>' + Math.round(q * 100) + ' % mehr Eigenkapital</b> (' + _euroKurz(ek + kp * q) + ')' };
      }) });

    if (d1z > 0) proben.push({ id: 'd1z', wie: 'Mehrere Banken anfragen, Eigenkapital oder Sicherheiten nachlegen.',
      stufen: [0.5, 1.0].filter(function (s) { return d1z - s > 0.3; }).map(function (s) {
        return { wert: String(Math.round((d1z - s) * 100) / 100).replace('.', ','),
                 txt: 'Zins <b>' + _pz(s) + ' Punkt' + (s === 1 ? '' : 'e') + ' tiefer</b> (' + _pz(d1z - s) + ' %)' };
      }) });

    if (d1t > 0) proben.push({ id: 'd1t', wie: 'Kostet Cashflow, bringt Entschuldung — der Score wägt beides ab.',
      stufen: [1, 2].map(function (s) {
        return { wert: String(Math.round((d1t + s) * 100) / 100).replace('.', ','),
                 txt: 'Tilgung <b>' + _pz(s) + ' Punkt' + (s === 1 ? '' : 'e') + ' höher</b> (' + _pz(d1t + s) + ' %)' };
      }) });

    return proben.filter(function (p) { return p.stufen && p.stufen.length; });
  }

  function _rfHebel() {
    var basis = _rfScore2();
    if (!basis || !basis.R) return [];
    var b = Math.round(basis.R.score);
    var raus = [];
    _rfHebelProben().forEach(function (p) {
      var alt = _rf.data.fields[p.id];
      var treffer = null;
      for (var i = 0; i < p.stufen.length; i++) {
        var s = p.stufen[i];
        _rf.data.fields[p.id] = String(s.wert);
        var neu = null;
        try { var r = _rfScore2(); neu = r ? Math.round(r.R.score) : null; } catch (e) {}
        if (neu != null && (neu - b) >= 2) { treffer = { txt: s.txt, plus: neu - b, ziel: neu }; break; }
      }
      if (alt === undefined) delete _rf.data.fields[p.id]; else _rf.data.fields[p.id] = alt;
      if (treffer) { treffer.wie = p.wie; raus.push(treffer); }
    });
    raus.sort(function (x, y) { return y.plus - x.plus; });
    return raus.slice(0, 4);
  }

  /* ── Die Karten ───────────────────────────────────────────────────── */
  function _zeile(name, wert, ton) {
    return '<span class="vi-sc-z' + (ton ? ' ' + ton : '') + '"><i>' + escH(name) + '</i><b>' + escH(wert) + '</b></span>';
  }
  function _pctTxt(n, d) {
    if (n == null || !isFinite(n)) return '–';
    return String(Math.round(n * Math.pow(10, d || 1)) / Math.pow(10, d || 1)).replace('.', ',') + ' %';
  }

  /* ═══ v1292 · Die Zahl zaehlt hoch, und ein Top-Deal leuchtet ══════════
     Marcels Wunsch: „Deal Score und Deal Score zwei muss richtig geil son
     bisschen animiert werden mit den Zahlen, vielleicht der Deal Score
     etwas leuchtend oder so."

     Die Animation laeuft ueber `requestAnimationFrame` — aber NUR, wenn
     der Reiter sichtbar ist: im verborgenen Tab feuert rAF nie, und die
     Zahl bliebe auf 0 stehen (FALLEN.md). Deshalb prueft `_zahlAnimieren`
     `document.visibilityState` und setzt sonst sofort den Endwert.

     Das Leuchten haengt an der STUFE, nicht am Geschmack: ab 85 (TOP) ein
     kraeftiger Schein, ab 70 (GUT) ein zurueckhaltender. Darunter gar
     keiner — ein schwacher Deal, der leuchtet, waere eine Luege in
     Lichtform. */
  function _zahlAnimieren(el, ziel, dauer) {
    if (!el) return;
    var end = Number(ziel) || 0;
    try {
      if (document.visibilityState === 'hidden') { el.textContent = String(end); return; }
    } catch (e) {}
    var t0 = null, ms = dauer || 1100;
    function schritt(t) {
      if (t0 === null) t0 = t;
      var p = Math.min(1, (t - t0) / ms);
      /* Weich auslaufend — die letzten Punkte sollen "ankommen", nicht
         durchrauschen. */
      var e = 1 - Math.pow(1 - p, 3);
      el.textContent = String(Math.round(end * e));
      if (p < 1) requestAnimationFrame(schritt);
      else el.textContent = String(end);
    }
    try { requestAnimationFrame(schritt); } catch (e) { el.textContent = String(end); }
  }

  /* Nach dem Einfuegen einer Karte: Zahlen animieren, Balken fuellen. */
  function _rfKarteBeleben(wurzel) {
    if (!wurzel) return;
    [].slice.call(wurzel.querySelectorAll('.vi-sc-zahl-n[data-ziel]')).forEach(function (el) {
      _zahlAnimieren(el, parseInt(el.getAttribute('data-ziel'), 10) || 0);
    });
    [].slice.call(wurzel.querySelectorAll('.vi-sc-bar i[data-w]')).forEach(function (b, i) {
      setTimeout(function () { b.style.width = b.getAttribute('data-w') + '%'; }, 90 + i * 70);
    });
  }

  /* Der Kopf einer Score-Karte: grosse Zahl, Stufe, Leuchten. */
  function _scoreKopf(titel, score, st, unter) {
    var glanz = score >= 85 ? ' top' : (score >= 70 ? ' gut' : '');
    return '<div class="vi-sc-kopf"><span class="vi-sc-titel">' + escH(titel) + '</span>' +
      '<span class="vi-sc-pille" style="color:' + st.farbe + ';border-color:' + st.farbe + '">' + st.wort + '</span></div>' +
      '<div class="vi-sc-zahl' + glanz + '" style="color:' + st.farbe + '">' +
        '<span class="vi-sc-zahl-n" data-ziel="' + Math.round(score) + '">0</span>' +
        '<small>/ 100</small>' +
        (unter ? '<em>' + escH(unter) + '</em>' : '') +
      '</div>' +
      '<div class="vi-sc-bar"><i data-w="' + Math.max(0, Math.min(100, Math.round(score))) +
        '" style="background:' + st.farbe + '"></i></div>';
  }

  function _rfScore1Karte() {
    var r = _rfScore1();
    if (!r) return null;
    var S = r.S, Z = r.Z, K = Z.K, st = _stufe(S.score);
    var cf = K.cf_m || 0;
    var annahmen = [Z.nk.text];
    if (Z.quellen.ek === 'profil')   annahmen.push('Eigenkapital aus deiner Standard-Quote');
    if (Z.quellen.zins !== 'gesagt') annahmen.push('Zins und Tilgung aus deinen Einstellungen');
    /* v1895 · Bis hierher stand hier ein pauschales „Bewirtschaftung als
       Quote der Kaltmiete" — und zwar nur, wenn ALLE sieben Posten leer
       waren. Jetzt wird jeder geschaetzte Posten mit Namen und Betrag
       genannt, auch wenn der Nutzer sein Hausgeld selbst gesagt hat. */
    var bwkZeile = _bwkVermerkZeile(Z.bwk);
    annahmen.push('Darlehen = Gesamtinvestition minus Eigenkapital');

    /* v1292: Break-even — „ab wann lohnt es sich" ist die Frage, die ein
       Score allein nicht beantwortet. */
    var be = _rfBreakEven(Z), beZeile = '';
    if (be) {
      var teile = [];
      if (be.cf)    teile.push('Cashflow ab Jahr <b>' + be.cf + '</b>');
      else          teile.push('Cashflow bleibt in 20 Jahren negativ');
      if (be.kum)   teile.push('Summe im Plus ab Jahr <b>' + be.kum + '</b>');
      if (be.kumEk) teile.push('Eigenkapital zurück in Jahr <b>' + be.kumEk + '</b>');
      beZeile = '<div class="vi-sc-be"><b>Break-even</b> ' + teile.join(' · ') +
        '<small>Gerechnet mit ' + _pctTxt(_rfNum(_rfFeld('mietstg')) || 1.5) + ' Mietsteigerung und ' +
        _pctTxt(_rfNum(_rfFeld('kostenstg')) || 2.0) + ' Kostensteigerung, ohne Tilgungsverlauf, ' +
        'Steuerwirkung und Anschlussfinanzierung — die kommen in der vollen Rechnung dazu.</small></div>';
    }

    return '<div class="vi-sc">' +
      _scoreKopf('Deal Score · Zwischenstand', S.score, st, S.label) +
      '<div class="vi-sc-gitter">' +
        _zeile('Cashflow', _euroKurz(cf) + '/Mon', cf >= 0 ? 'gut' : 'schlecht') +
        _zeile('Nettomietrendite', _pctTxt(K.nmy, 2)) +
        _zeile('Faktor', K.fak != null ? String(Math.round(K.fak * 10) / 10).replace('.', ',') : '–') +
        _zeile('LTV', _pctTxt(K.ltv, 1)) +
        _zeile('DSCR', K.dscr != null ? String(Math.round(K.dscr * 100) / 100).replace('.', ',') : '–',
               (K.dscr || 0) >= 1.1 ? 'gut' : 'schlecht') +
        _zeile('Gesamtinvestition', _euroKurz(Z.gi)) +
      '</div>' + beZeile +
      '<div class="vi-sc-text">' + escH(S.interpretation || '') + '</div>' +
      '<div class="vi-sc-annahmen"><b>Gerechnet mit:</b> ' + escH(annahmen.join(' · ')) +
        (bwkZeile ? '<div class="vi-rf-zaehler" style="margin-top:6px">' + escH(bwkZeile) + '</div>' : '') +
      '</div>' +
    '</div>';
  }

  function _rfScore2Karte() {
    var r = _rfScore2();
    if (!r) return null;
    var R = r.R, Z = r.Z, st = _stufe(R.score);
    var cats = R.categories || {};
    var namen = { rendite: 'Rendite', finanzierung: 'Finanzierung', risiko: 'Risiko', lage: 'Lage', upside: 'Upside' };
    /* ═══ v1121-WKPI · SO WIE IM TAB BEWERTUNGEN ═══════════════════════
       Marcels Befund vom 14.09.2026: „da wäre es ja auch irgendwie cool,
       wenn wir tatsächlich den Investor-Deal-Score und den
       Investor-Deal-Score 2 anzeigen, auch mit den KPIs, die dahinter
       stehen. Also ungefähr so, wie wir ihn im Tab Bewertungen haben."

       GEMESSEN, was der Tab zeigt und der Sprechlauf nicht: das GEWICHT
       der Kategorie, die Zahl der belegten KENNZAHLEN je Kategorie und
       die Listen der Stärken und Schwächen. Der Sprechlauf zeigte nur
       „Rendite 72 / 100" — eine Zahl ohne das, woraus sie entsteht.

       Das Gewicht steht in `configUsed.weights`, die Kennzahlen je
       Kategorie in `availableKpis`/`totalKpis`, Stärken und Schwächen in
       `positives`/`negatives`. Alles liegt schon im Ergebnis; es wurde
       nur nicht gelesen. */
    var gew = (R.configUsed && R.configUsed.weights) || {};
    var gitter = Object.keys(namen).map(function (k) {
      var c = cats[k];
      if (!c) return '';
      var s = Math.round(c.score || 0);
      var zusatz = [];
      if (gew[k]) zusatz.push(gew[k] + ' %');
      if (c.totalKpis) zusatz.push(c.availableKpis + '/' + c.totalKpis + ' Kennz.');
      var bez = namen[k] + (zusatz.length ? ' (' + zusatz.join(' · ') + ')' : '');
      return _zeile(bez, s + ' / 100', s >= 70 ? 'gut' : (s < 50 ? 'schlecht' : ''));
    }).join('');

    /* Stärken und Schwächen — im Tab stehen sie als Listen, hier in je
       einer Zeile. Was der Score gut findet und was nicht, ist die
       eigentliche Auskunft; die Zahl allein sagt nur, wie es ausging. */
    var stTxt = '';
    try {
      var pos = (R.positives || []).slice(0, 4).map(function (p) {
        return escH(p.name) + ' <span style="opacity:.6">' + Math.round(p.points) + '</span>'; });
      var neg = (R.negatives || []).slice(0, 4).map(function (p) {
        return escH(p.name) + ' <span style="opacity:.6">' + Math.round(p.points) + '</span>'; });
      if (pos.length || neg.length) {
        stTxt = '<div class="vi-sc-annahmen" style="margin-top:8px">'
          + (pos.length ? '<b>Stark:</b> ' + pos.join(' · ') : '')
          + (pos.length && neg.length ? '<br>' : '')
          + (neg.length ? '<b>Schwach:</b> ' + neg.join(' · ') : '')
          + '</div>';
      }
    } catch (e) {}
    var vollst = '';
    try {
      var av = 0, ge = 0;
      Object.keys(cats).forEach(function (k) { av += (cats[k].availableKpis || 0); ge += (cats[k].totalKpis || 0); });
      if (ge) vollst = av + ' von ' + ge + ' Kennzahlen belegt';
    } catch (e) {}

    /* v1292 · Mietpotenzial gegen die Marktmiete. */
    var P = _rfMietPotenzial(Z), mp = '';
    if (P && Math.abs(P.diffMon) >= 15) {
      var hoch = P.diffMon > 0;
      mp = '<div class="vi-sc-mp' + (hoch ? ' plus' : ' minus') + '">' +
        '<b>' + (hoch ? 'Mietpotenzial' : 'Über Marktniveau') + '</b> ' +
        'Du liegst bei <b>' + escH(String(Math.round(P.ist * 100) / 100).replace('.', ',')) + ' €/m²</b>, ' +
        'der Markt bei <b>' + escH(String(Math.round(P.markt * 100) / 100).replace('.', ',')) + ' €/m²</b>' +
        ' <span style="opacity:.6">(' + escH(P.quelle) + ')</span>. ' +
        (hoch
          ? 'Das sind <b>' + _euroKurz(P.diffMon) + ' im Monat</b> oder ' + _euroKurz(P.diffJahr) +
            ' im Jahr, die noch nicht in der Rechnung stehen.'
          : 'Die Miete liegt <b>' + _euroKurz(-P.diffMon) + '/Mon über</b> dem Marktniveau — ' +
            'bei einem Mieterwechsel könnte sie sinken. Das ist ein Risiko, kein Potenzial.') +
        (hoch ? _rfMietWege(P) : '') +
      '</div>';
    }

    /* v1292 · Die Hebel — gerechnet, nicht geraten. */
    var hebel = [], hb = '';
    try { hebel = _rfHebel(); } catch (e) {}
    if (hebel.length) {
      hb = '<div class="vi-sc-hebel"><b>Was den Score hebt</b>' +
        hebel.map(function (h) {
          return '<div class="vi-hb"><span class="vi-hb-p">+' + h.plus + '</span>' +
                 '<span class="vi-hb-t">' + h.txt + '<small>' + escH(h.wie) + '</small></span>' +
                 '<span class="vi-hb-z">' + h.ziel + '</span></div>';
        }).join('') +
        '<small>Jede Zeile ist nachgerechnet: derselbe Score, ein Wert geändert.</small></div>';
    }

    var fazit = R.score >= 85
      ? '<div class="vi-sc-fazit top">Das ist ein <b>Top-Deal</b> — die Zahlen tragen sich selbst.</div>'
      : (R.score >= 70
        ? '<div class="vi-sc-fazit gut">Ein <b>guter Deal</b>. Mit den Hebeln unten wird mehr daraus.</div>'
        : (R.score >= 50
          ? '<div class="vi-sc-fazit">Ein <b>solider Deal</b> — er trägt, aber er verzeiht wenig. Sieh dir die Hebel an.</div>'
          : '<div class="vi-sc-fazit schwach">So wie er dasteht, rechnet er sich <b>nicht</b>. Die Hebel zeigen, was fehlt.</div>'));

    return '<div class="vi-sc">' +
      _scoreKopf('Investor Deal Score 2.0', R.score, st, st.kamel) +
      fazit +
      '<div class="vi-sc-gitter">' + gitter + '</div>' + stTxt + mp + hb +
      (R.explanation ? '<div class="vi-sc-text">' + escH(String(R.explanation).replace(/\s+/g, ' ').slice(0, 420)) + '</div>' : '') +
      (vollst ? '<div class="vi-sc-annahmen"><b>Datenlage:</b> ' + escH(vollst) +
                ' — was fehlt, zählt nicht gegen dich, es zählt gar nicht.</div>' : '') +
    '</div>';
  }

  /* ── Der Halt zwischen zwei Etappen ─────────────────────────────────
     Kommt NIE ungefragt in den Weg: laesst sich der Score nicht rechnen,
     faellt der Halt aus und der Dialog geht weiter, als haette es ihn nie
     gegeben. Ein Halt, der „leider keine Daten" sagt, ist ein Umweg. */
  function _rfHalt(nachEtappe) {
    if (!_rf) return false;
    if (!_rf.halte) _rf.halte = {};
    if (_rf.halte[nachEtappe]) return false;

    /* ═══ v1618 · FRUEHER, UND NICHT NUR EINER ═════════════════════════
       Marcels Vorgabe vom 26.09.2026: „man muss relativ schnell das erste
       Ergebnis bekommen — Dealscore, dann schnell den Dealscore2, dann
       die Erweiterungen wie RND, Marktwert."

       ZWEI BEFUNDE, beide gemessen:

       1. DER DEAL SCORE KAM ZU SPAET. Er erschien nach Etappe 3, also
          nach ELF Fragen. Gebraucht hat er nie mehr als Etappe 2 —
          `_rfScore1` will Kaufpreis, Miete, Eigenkapital, Zins und
          Tilgung, und die stehen nach SECHS Fragen. Fuenf Fragen lang
          gab es also ein Ergebnis, das niemand zu sehen bekam.

       2. PRO HALT GAB ES NUR EINE KARTE. Das `if (!karte && …)` liess
          den zweiten Score liegen, sobald der erste an derselben Stelle
          faellig war — genau Marcels Frage „wird auch IMMER der Dealscore
          UND der Investor Dealscore angezeigt?". Antwort war: nein.
          Jetzt koennen beide an einem Halt stehen, in ihrer Reihenfolge. */
    var karten = [], satz = '';
    if (nachEtappe >= 2 && !_rf.halte.s1) {
      var k1 = _rfScore1Karte();
      if (k1) {
        _rf.halte.s1 = 1;
        karten.push(k1);
        satz = 'Das reicht schon für eine erste Antwort auf <b>„lohnt sich das?"</b>';
      }
    }
    if (nachEtappe >= 4 && !_rf.halte.s2) {
      var k2 = _rfScore2Karte();
      if (k2) {
        _rf.halte.s2 = 1;
        karten.push(k2);
        satz = karten.length > 1
          ? 'Beide Scores stehen jetzt — der <b>Deal Score</b> rechnet, der <b>Investor Deal Score</b> ordnet ein.'
          : 'Mit Lage und Zustand wird aus der Rechnung eine <b>Einschätzung</b> — das ist derselbe Score, den du in der Pilotanalyse siehst.';
      }
    }
    if (!karten.length) return false;
    var karte = karten.join('');
    _rf.halte[nachEtappe] = 1;
    var b = _rfBlase('co', satz + karte +
      '<div class="vi-sc-weiter"><i>▸</i> Weiter geht es mit <b>' + escH(_etName(nachEtappe)) + '</b> — ' +
      escH(_etZiel(nachEtappe)) + '.</div>');

    /* ═══ v1306 · Die Score-Karte muss man SEHEN ════════════════════════
       Marcels Befund (design/mockups/dealscore2.png): „der hat jetzt ganz
       runtergescrollt … man weiß gar nicht genau, mache ich jetzt einfach
       weiter? Man könnte das vielleicht überlesen."

       Im Bild ist genau das passiert: von der Karte ist nur das Ende zu
       sehen, die grosse Zahl steht oben ausserhalb des Bildes, und
       darunter läuft schon die nächste Frage.

       Ursache ist `_rfAnsEnde` — richtig für ein Gespräch, falsch für
       einen Zwischenstand. Eine Antwort will man unten sehen, eine Karte
       von OBEN: dort steht die Zahl, um die es geht.

       Deshalb wird hier der KARTENANFANG in den Blick geholt, nicht das
       Ende des Verlaufs. Und weil die nächste Frage unmittelbar folgt und
       den Blick sonst weiterzieht, geschieht das erst im nächsten Bild —
       nach ihr. Wer weiterlesen will, scrollt; wer nur den Score wollte,
       hat ihn vor sich. */
    /* v1306b — NACHGEMESSEN, und der erste Versuch reichte nicht: hier
       stand ein Scroll auf den Kartenanfang mit 320 ms Verzögerung. Die
       nächste Frage kommt aber erst nach dem KI-Aufruf, also SEKUNDEN
       später — und ihr `_rfAnsEnde(chat, true)` zog den Blick wieder ans
       Ende. Gemessen: Karte bei −222 px, also oberhalb des sichtbaren
       Bereichs.

       Deshalb merkt sich der Halt seine Blase. Solange sie gilt, erzwingt
       KEINE neue Blase mehr den Sprung ans Ende; der Blick bleibt auf der
       Karte, darunter steht „Weiter geht es mit …". Wer weiterlesen will,
       scrollt — und sobald er das tut oder antwortet, ist der Merker weg
       und der Verlauf verhält sich wieder wie immer. */
    _rf.haltBlase = b || null;
    if (b) {
      var hin = function () {
        try {
          var chat = $('vi-rf-chat'); if (!chat) return;
          /* v1306d: NICHT `offsetTop` — das zählt ab dem nächsten
             positionierten Vorfahren, und der ist hier nicht der Chat.
             Gemessen landete die Karte dadurch bei 17 px statt bei 232,
             also oberhalb des sichtbaren Bereichs.

             Der Abstand zwischen zwei Rechtecken plus der aktuelle
             Scrollstand ist unabhängig davon, wo `position` gesetzt ist. */
          var ab = b.getBoundingClientRect().top - chat.getBoundingClientRect().top;
          chat.scrollTop = Math.max(0, chat.scrollTop + ab - 8);
        } catch (e) {}
      };
      if (window.requestAnimationFrame) requestAnimationFrame(hin);
      setTimeout(hin, 320);   /* nach der Zähl-Animation der Karte */
    }
    return true;
  }

  function _etName(nr) { for (var i = 0; i < ETAPPEN.length; i++) if (ETAPPEN[i].nr === nr) return ETAPPEN[i].name; return ''; }
  function _etZiel(nr) { for (var i = 0; i < ETAPPEN.length; i++) if (ETAPPEN[i].nr === nr) return ETAPPEN[i].ziel; return ''; }

  /* ═══════════════════════════════════════════════════════════════════
     v1290 · DER KOPF SAGT, WO MAN IST
     ═══════════════════════════════════════════════════════════════════
     Im Bild sprechlauf2.png steht ueber dem gefuehrten Dialog „FREI
     EINSPRECHEN · Sprachaufzeichnung". Das ist der Titel des ANDEREN
     Weges — der Nutzer hat gerade „Frag mich durch" gewaehlt. Ein Kopf,
     der den falschen Modus nennt, ist schlimmer als keiner.

     Der Kicker kommt aus modal-boarding-skin.js und wird dort einmal beim
     Oeffnen aus dem <h3> abgeleitet. Statt jenes Modul umzubauen (es
     bedient fuenf andere Dialoge mit), wird der Text hier gesetzt, wenn
     die Wahl gefallen ist. */
  function _rfKopfSetzen(kick, titel, unter) {
    try {
      var k = document.querySelector('.oabi-ov.vi-mode .bdg-kick');
      if (k && kick) k.textContent = kick;
      var h = document.querySelector('.oabi-ov.vi-mode .oabi-head h3');
      if (h && titel) h.textContent = titel;
      var s = document.querySelector('.oabi-ov.vi-mode .oabi-sub');
      if (s && unter) s.textContent = unter;
    } catch (e) {}
  }

  /* ── Das Etappenband ────────────────────────────────────────────────
     Gezeigt werden nur Etappen, die auch wirklich Fragen haben. Im freien
     Weg sind das oft nur zwei — dann steht da auch nur zwei. Ein Band mit
     sechs Punkten, von denen vier nie kommen, waere ein Versprechen.

     v1290: Mit Verbindungslinie und Fortschritt je Etappe. Ein Band ohne
     Linie ist eine Reihe von Etiketten; erst die Linie macht daraus einen
     Weg, auf dem man sieht, wie weit man ist. */
  function _rfBandZeichnen() {
    var host = $('vi-rf-band'); if (!host || !_rf) return;
    var da = {}, fertig = {}, gesamt = {};
    _rf.offen.forEach(function (e, i) {
      if (!e.et) return;
      da[e.et] = 1;
      gesamt[e.et] = (gesamt[e.et] || 0) + 1;
      var w = _rfWerteZuBlock(e);
      var echt = w.some(function (x) { return !x.f; });
      if (echt) fertig[e.et] = (fertig[e.et] || 0) + 1;
    });
    var akt = (_rf.offen[_rf.i] && _rf.offen[_rf.i].et) || 0;
    var liste = ETAPPEN.filter(function (E) { return da[E.nr]; });
    if (liste.length < 2) { host.innerHTML = ''; host.style.display = 'none';
      /* v1119-WFORT: der Kopf traegt den Fortschritt auch OHNE Etappenband -
         sonst haette ein kurzer Lauf gar keine Standanzeige. */
      _rfKopfZeichnen(akt, liste); return; }
    host.style.display = '';
    var eigen = 0;
    liste.forEach(function (E) { if (E.nr === akt) eigen = 1; });
    host.innerHTML =
      '<div class="vi-et-band">' +
      liste.map(function (E, i) {
        var durch = E.nr < akt, jetzt = E.nr === akt;
        var zu = durch ? 'fertig' : (jetzt ? 'jetzt' : '');
        var f = fertig[E.nr] || 0, g = gesamt[E.nr] || 0;
        return '<span class="vi-et ' + zu + '">' +
          (i ? '<i class="vi-et-linie"></i>' : '') +
          '<span class="vi-et-punkt">' + (durch ? '✓' : E.nr) + '</span>' +
          '<span class="vi-et-txt"><b>' + escH(E.name) + '</b>' +
          '<small>' + f + ' / ' + g + '</small></span>' +
          '</span>';
      }).join('') + '</div>';
    /* ═══ v1119-WFORT · WO STEHST DU GERADE — in einer Zeile ════════════
       Marcels Befund vom 14.09.2026: „stehen dort als erstes: Ich führe
       dich durch mit 16 Fragen und allem, und danach: Wo stehst du
       gerade? Das kann man irgendwie verbinden und halt auch immer
       visualisieren."

       Die Zahl stand bisher NUR klein unter der Frage („Frage 4 von 16")
       und war damit dort, wo man sie erst findet, wenn man schon
       weitergelesen hat. Die Etappe stand oben, die Zahl unten — zwei
       Auskünfte über dieselbe Sache an zwei Orten.

       Jetzt trägt der Kopf beides und einen Balken dazu: Etappe, Frage x
       von y, und wie weit der Lauf ist. Der Balken ist die eigentliche
       Antwort — eine Zahl muss man lesen, eine Länge sieht man. */
    _rfKopfZeichnen(akt, liste);
  }

  function _rfKopfZeichnen(akt, liste) {
    if (!_rf) return;
    liste = liste || [];
    var kopf = document.querySelector('.oabi-ov.vi-mode .vi-rf-kopf');
    if (kopf) {
      var _ges = _rf.offen.length || 0;
      var _nr  = Math.min(_rf.i + 1, _ges);
      var _pct = _ges ? Math.round((_rf.i / _ges) * 100) : 0;
      kopf.innerHTML =
        '<span class="vi-kopf-txt">' + escH(akt
          ? (akt > liste.length ? 'Zusatz · ' + _etName(akt)   /* v1862a: „Etappe 7 von 6" war die Wertermittlung */
                                : 'Etappe ' + akt + ' von ' + liste.length + ' · ' + _etName(akt))
          : (_rf.alle ? 'Der Co-Pilot fragt' : 'Noch offen')) + '</span>' +
        (_ges ? '<span class="vi-kopf-zahl">Frage ' + _nr + ' / ' + _ges + '</span>' +
                '<span class="vi-kopf-bar"><i style="width:' + _pct + '%"></i></span>' : '');
      kopf.title = akt ? _etZiel(akt) : '';
    }
  }


  /* ── Die Skalen in der Frage nennen (Backlog-Punkt 2) ───────────────
     Wir bewerten nach diesen Stufen — also soll der Nutzer sie hoeren,
     statt Freitext zu raten, den die Auswertung dann irgendwie zuordnet.
     Gelesen wird das `<select>` im DOM, nicht eine zweite Liste: eine
     Zweitliste veraltet beim ersten neuen Eintrag, und niemand merkt es. */
  /* ═══ v1298 · Pillen mit den Schlagwörtern ═════════════════════════════
     Marcels Vorgabe vom 11.09.2026: „Vielleicht wäre es auch gut, wenn wir
     hinter den Fragen noch Pillen machen mit den Schlagwörtern, die gefragt
     sind. Dann kann man das noch besser verstehen."

     Eine Frage wie „Was kommt monatlich rein? Kaltmiete und Zusatzeinnahmen
     wie Stellplatz." nennt zwei Felder im Fließtext. Wer schnell hört, hört
     eins. Die Pillen zeigen ohne Lesen, WIE VIELE Angaben erwartet werden —
     und welche davon schon stehen.

     GEFÜLLTE FELDER BEKOMMEN EINEN HAKEN. Das ist der eigentliche Gewinn:
     bei einem Block, aus dem das Exposé schon die Hälfte geliefert hat,
     sieht man sofort, was noch fehlt, statt die Antwort zu wiederholen. */
  /* ═══ v1309 · Ein Feldname ist nie eine Feld-ID ═════════════════════════
     Marcels Bild `design/mockups/weiter.png`: die Pillen zeigten
     `eq_heating`, `eq_windows`, `eq_floor`, `eq_guest_wc` — *„das ist
     etwas kryptisch"*. Die Frage darüber nannte die richtigen Namen
     („Heizung, Verglasung, Bodenbelag, Gäste-WC?"), die Pillen nicht.

     Ursache: die Feinheiten-Felder stehen nicht in der kuratierten
     Whitelist `WL`, also findet `_rf.catalog` kein Label — und der
     Rückfall war `id`. Eine interne Kennung als Beschriftung ist nie
     richtig; sie steht dem Nutzer gegenüber für nichts.

     Der Name steht im Formular, im `<label>` neben dem Feld. Diese
     Auflösung gilt jetzt für ALLE Stellen, die einen Feldnamen brauchen —
     Pillen, „noch offen", Übernahme-Meldungen. */

  /* ═══ v1616 · JEDES FELD SAGT SELBST, WIE ES HEISST ═══════════════════
     Marcels Befund vom 26.09.2026: "teilweise stehen in den Pillen
     irgendwelche kryptischen Variablennamen. Also man weiss gar nicht,
     was man eintippen soll."

     URSACHE, gemessen: `_rfFeldName` holte die Beschriftung aus dem
     FORMULAR — `el.closest('.f,.form-group,.fg')` und darin ein
     `<label>`. Bei 19 der 64 Felder gibt es das so nicht, und dann fiel
     die Funktion am Ende auf `return id` zurueck. Auf der Pille stand
     dann `ds2_mietausfall` statt "Mietausfallrisiko".

     Der Sprechlauf holt seine Woerter jetzt NICHT mehr aus dem Formular.
     Er bringt sie mit. Eine Anzeige, die von der Bauform einer anderen
     Ansicht abhaengt, bricht beim naechsten Umbau wieder — und man sieht
     es ihr nicht an.

     Zweite Spalte ist die ANTWORTHILFE: was der Nutzer sagen kann. Ohne
     sie weiss man bei "Standardstufe" oder "Grenzsteuersatz" nicht, ob
     eine Zahl, ein Wort oder ein Prozentsatz erwartet wird. */
  var RFELD = {
    /* Etappe 1 · Basis */
    plz:            ['PLZ',                    '32120'],
    ort:            ['Ort',                    'Hiddenhausen'],
    str:            ['Strasse',                'Loehner Strasse'],
    hnr:            ['Hausnummer',              '278'],
    objart:         ['Objektart',               'Mehrfamilienhaus, Eigentumswohnung, Reihenhaus …'],
    wfl:            ['Wohnflaeche',             '233 Quadratmeter'],
    zimmer:         ['Zimmer',                  '4,5'],
    einheiten:      ['Wohneinheiten',           '6'],
    etagen_ges:     ['Vollgeschosse',           '3'],
    baujahr:        ['Baujahr',                 '1964'],
    kp:             ['Kaufpreis',               '743.000 Euro'],
    /* Etappe 2 · Ertrag und Finanzierung */
    nkm:            ['Kaltmiete im Monat',      '2.400 Euro'],
    ze:             ['Zusatzeinnahmen im Monat', '120 Euro Stellplatz'],
    ek:             ['Eigenkapital',            '150.000 Euro'],
    d1z:            ['Sollzins',                '3,6 Prozent'],
    d1t:            ['Anfangstilgung',          '2 Prozent'],
    d1_bindj:       ['Zinsbindung',             '10 Jahre'],
    makler_p:       ['Maklercourtage',          '3,57 Prozent'],
    notar_p:        ['Notarkosten',             '1,5 Prozent'],
    gba_p:          ['Grundbuchkosten',         '0,5 Prozent'],
    gest_p:         ['Grunderwerbsteuer',       '6,5 Prozent'],
    /* Etappe 3 · Lage und Zustand */
    makrolage:      ['Lage der Region',         'gut, mittel, schwach'],
    mikrolage:      ['Lage der Strasse',        'gut, mittel, schwach'],
    ds2_zustand:    ['Gebaeudezustand',         'gepflegt, normal, renovierungsbeduerftig'],
    ds2_energie:    ['Energieklasse',           'C, oder 95 Kilowattstunden'],
    san:            ['Sanierungsbedarf',        'Bad und Heizung, rund 40.000 Euro'],
    moebl:          ['Mitverkauft',             'Einbaukueche'],
    /* Etappe 4 · Grundstueck */
    brw:            ['Bodenrichtwert',          '280 Euro je Quadratmeter'],
    gsfl:           ['Grundstuecksflaeche',     '620 Quadratmeter'],
    mea:            ['Miteigentumsanteil',      '87 von 1000'],
    erbbauzins:     ['Erbbauzins im Jahr',      '1.800 Euro'],
    erb_restlz:     ['Restlaufzeit Erbbaurecht', '62 Jahre'],
    hg_ul:          ['Hausgeld, umlegbarer Teil',     '1.400 Euro im Jahr'],
    hg_nul:         ['Hausgeld, dein eigener Teil',   '1.540 Euro im Jahr'],
    /* Etappe 5 · Annahmen */
    mietstg:        ['Mietsteigerung im Jahr',  '2 Prozent'],
    wertstg:        ['Wertsteigerung im Jahr',  '1,5 Prozent'],
    leerstand:      ['Leerstandsquote',         '3 Prozent'],
    ds2_mietausfall: ['Mietausfallrisiko',      'gering, mittel, hoch'],
    ds2_bevoelkerung: ['Bevoelkerung',          'wachsend, stabil, fallend'],
    ds2_nachfrage:  ['Nachfrage',               'hoch, normal, schwach'],
    ds2_wertsteigerung: ['Wertentwicklung am Ort', 'steigend, stabil, fallend'],
    ds2_entwicklung: ['Entwicklungsmoeglichkeiten', 'Ausbau, Anbau, Teilung — oder keine'],
    /* Etappe 6 · Kauf und Steuer */
    kaufdat:        ['Kaufdatum',               'Maerz 2026'],
    wirtschaftlicher_uebergang: ['Übergang von Mieten und Kosten', '1. Mai 2026'],
    afa_satz:       ['AfA-Satz',                '2 Prozent'],
    geb_ant:        ['Gebaeudeanteil',          '75 Prozent'],
    grenz:          ['Grenzsteuersatz',         '42 Prozent'],
    zve:            ['zu versteuerndes Einkommen', '85.000 Euro'],
    /* Etappe 7 · Einordnung */
    thesis:         ['Warum dieses Objekt',     'Lage und Mietsteigerungspotenzial'],
    risiken:        ['Risiken',                 'Sanierungsstau im Dach'],
    notizen:        ['Notizen',                 'frei'],
    /* Wertermittlung */
    standardstufe:  ['Ausstattungsstufe',       '1 bis 5 — 3 ist normal'],
    garagen:        ['Garagen',                 '2'],
    stellpl_aussen: ['Stellplätze im Freien',  '4'],
    garagen_bgf_qm: ['Grundfläche der Garagen', '36 Quadratmeter'],
    modernis:       ['Modernisierungen',        'Dach 2015, Fenster 2018'],
    /* Restnutzungsdauer */
    mod_dach:       ['Dach',                    '2015, oder nicht gemacht'],
    mod_fenster:    ['Fenster',                 '2018, oder nicht gemacht'],
    mod_aussenwand: ['Außenwände und Dämmung', '2015, oder nicht gemacht'],
    mod_heizung:    ['Heizung',                 '2020, oder nicht gemacht'],
    mod_leitungen:  ['Leitungen',               'nicht gemacht'],
    mod_baeder:     ['Baeder',                  '2019, oder nicht gemacht'],
    mod_innenausbau: ['Innenausbau',            'nicht gemacht'],
    mod_grundriss:  ['Grundriss',               'unveraendert, oder 2019 geöffnet'],
  };

  /** Die Antworthilfe zu einem Feld — was der Nutzer sagen kann. */
  function _rfFeldHilfe(id) {
    var e = RFELD[id];
    return e && e[1] ? e[1] : null;
  }

  function _rfFeldName(id) {
    /* v1616 · DIE EIGENE TABELLE ZUERST. Sie ist die einzige Quelle, die
       nicht davon abhaengt, wie eine andere Ansicht gerade gebaut ist. */
    if (RFELD[id] && RFELD[id][0]) return RFELD[id][0];
    var c = (_rf && _rf.catalog || []).filter(function (x) { return x.id === id; })[0];
    if (c && c.label) return String(c.label).replace(/\s*\(.*?\)\s*$/, '').trim();
    try {
      var el = document.getElementById(id);
      var box = el && el.closest ? el.closest('.f,.form-group,.fg') : null;
      var lab = box ? box.querySelector('label') : null;
      if (lab) {
        /* Der Hilfe-Knopf im Label trägt eigenen Text — er gehört nicht
           in den Namen. `cloneNode` lässt das Original unberührt. */
        var k = lab.cloneNode(true);
        [].slice.call(k.querySelectorAll('button,.dp-tip')).forEach(function (b) { b.remove(); });
        var t = String(k.textContent || '').replace(/\s+/g, ' ').replace(/\*/g, '').trim();
        t = t.replace(/\s*\(.*?\)\s*$/, '').trim();
        if (t) return t;
      }
    } catch (e) {}
    return id;
  }

  /* ═══ v1359 · ZWEI DINGE, DIE GLEICH HEISSEN ══════════════════════════
     Marcels Screenshot vom 12.09.2026 (design/mockups/fehler3.png). Er
     antwortet „1,5 % Wertsteigerung, 2 % Mietsteigerung und 0 %
     Leerstand" — und die NAECHSTE Frage fragt wieder nach
     „Wertsteigerung".

     GEMESSEN: das ist keine Doppelfrage. Es sind zwei verschiedene
     Felder, die fast gleich heissen:

       wertstg             „Wertsteigerung %"          — die Zahl in der
                                                          Prognoserechnung
       ds2_wertsteigerung  „Wertsteigerungs-Erwartung" — sehr hoch … keines,
                                                          fuer den Score

     Der Code ist also richtig, und trotzdem hat Marcel recht: die zwei
     Fragen stehen direkt hintereinander (Rang 14 und 15), und die zweite
     benutzt dasselbe Wort fuer etwas anderes. Wer das liest, denkt, er
     habe gerade geantwortet.

     Ein Fehler, der keiner ist, bleibt trotzdem ein Fehler — er kostet
     Vertrauen in jede weitere Frage. Also sagt der Co-Pilot den
     Unterschied, und zwar NUR dann, wenn die Zahl schon steht. Wer sie
     nicht genannt hat, braucht die Erklaerung nicht. */
  function _rfDoppeldeutig(e) {
    if (!e || !e.ids || e.ids.indexOf('ds2_wertsteigerung') < 0) return '';
    var zahl = _rf && _rf.data && _rf.data.fields ? _rf.data.fields['wertstg'] : null;
    if (zahl == null || String(zahl).trim() === '') {
      var el = document.getElementById('wertstg');
      zahl = el ? el.value : null;
    }
    if (zahl == null || String(zahl).trim() === '') return '';
    return '<div class="vi-rf-unterschied">Die <b>' +
      escH(String(zahl).replace('.', ',')) + ' %</b> aus deiner Prognose habe ich. ' +
      'Hier geht es um etwas anderes: wie du die <b>Lage</b> einsch\u00e4tzt \u2014 ' +
      'das flie\u00dft in den Score ein, nicht in die Rechnung.</div>';
  }

  /* ═══ v1616 · WAS GENAU NOCH FEHLT — UND WIE MAN ES SAGT ═══════════════
     Marcels Befund vom 26.09.2026, zwei Saetze, eine Ursache:
     „teilweise sind das doppelte Abfragen, die vorher schon kamen" und
     „man weiss nicht immer ganz genau, was man dann sagen soll".

     GEMESSEN: ein Frageblock wird nur uebersprungen, wenn ALLE seine
     Felder stehen (`alleDa`). Sind zwei von drei beantwortet, kommt die
     ganze Frage noch einmal — im Wortlaut samt dem, was laengst gesagt
     wurde. Das IST keine Doppelfrage, es fuehlt sich aber genau so an,
     und der Unterschied hilft niemandem.

     Deshalb steht unter der Frage jetzt, was WIRKLICH offen ist, mit
     einem Beispiel dahinter. Die Frage bleibt wie sie ist — sie ist der
     Satz, den der Co-Pilot spricht; diese Zeile ist die Ablesehilfe. */
  function _rfAntwortHilfe(eintrag) {
    if (!eintrag || !eintrag.ids || !eintrag.ids.length) return '';
    var offen = eintrag.ids.filter(function (id) {
      var v = _rf && _rf.data && _rf.data.fields ? _rf.data.fields[id] : null;
      if (v != null && String(v).trim() !== '') return false;
      var w = _rfFeld(id);
      return !(w != null && String(w).trim() !== '');
    });
    if (!offen.length) return '';
    /* Bei Auswahlfeldern stehen die Knoepfe darunter - dort waere ein
       Beispiel doppelt gemoppelt. */
    var mitBeispiel = !eintrag.skalen;
    var teile = offen.map(function (id) {
      var h = mitBeispiel ? _rfFeldHilfe(id) : null;
      return '<span class="vi-rf-offen-feld"><b>' + escH(_rfFeldName(id)) + '</b>'
           + (h ? ' <span class="vi-rf-bsp">z. B. ' + escH(h) + '</span>' : '')
           + '</span>';
    });
    return '<div class="vi-rf-offen">' + teile.join('') + '</div>';
  }

  function _rfPillen(eintrag) {

    if (!eintrag || !eintrag.ids || !eintrag.ids.length) return '';
    var teile = (eintrag.ids).map(function (id) {
      /* Klammerzusätze raus — „Wohnfläche (m²)" wird zu „Wohnfläche".
         Auf einer Pille zählt das Wort, nicht die Einheit. */
      var name = _rfFeldName(id);
      var da = _rf && _rf.data && _rf.data.fields &&
               _rf.data.fields[id] != null && String(_rf.data.fields[id]).trim() !== '';
      if (!da) { var v = _rfFeld(id); da = (v != null && String(v).trim() !== ''); }
      return '<span class="vi-rf-pille' + (da ? ' da' : '') + '">' +
             (da ? '<i>✓</i>' : '') + escH(name) + '</span>';
    });
    return '<div class="vi-rf-pillen">' + teile.join('') + '</div>';
  }

  /* ═══ v1307 · Die Stufen sind Knöpfe, kein Vorlesetext ══════════════════
     Marcels Vorgabe vom 11.09.2026 (design/mockups/entwicklung.png): „zum
     Beispiel leicht fallend, dann könnte man es anklicken, und wenn man
     alles angeklickt hat, dann läuft es automatisch weiter. Das könnte man
     bei allen Sachen machen, wo man so Auswahlfelder hat."

     Bis hierher standen die Stufen als Fließtext: „Bevölkerung Stark
     wachsend · Wachsend · Stabil · Leicht fallend · Stark fallend". Wer
     antworten wollte, musste eine davon ABSCHREIBEN oder aussprechen — und
     bei vier Feldern in einer Frage wird daraus ein Vortrag.

     Jetzt ist jede Stufe ein Knopf. Sprechen geht weiter, das ist kein
     Entweder-oder: wer „leicht fallend" sagt, wird verstanden wie bisher.

     SIND ALLE FELDER DER FRAGE GEWÄHLT, GEHT ES VON SELBST WEITER. Das ist
     Marcels eigentlicher Punkt — vier Klicks und keine fünfte Handlung. */
  function _rfSkalen(eintrag) {
    if (!eintrag || !eintrag.skalen) return '';
    var bloecke = [];
    (eintrag.ids || []).forEach(function (id) {
      var el = document.getElementById(id);
      if (!el || el.tagName !== 'SELECT') return;
      var opts = [].slice.call(el.options || [])
        .filter(function (o) { return String(o.value || '') !== ''; })
        .filter(function (o) { return String(o.text || '').trim().charAt(0) !== '–'; });
      if (!opts.length || opts.length > 12) return;
      var kat = (_rf && _rf.catalog || []).filter(function (c) { return c.id === id; })[0];
      var name = kat ? String(kat.label).replace(/\s*\(.*?\)\s*$/, '') : id;
      /* Was schon steht, ist vorgewählt — auch wenn es aus dem Marktbericht
         oder dem Exposé kam. Der Knopf zeigt dann, was gilt. */
      var jetzt = (_rf && _rf.data && _rf.data.fields && _rf.data.fields[id] != null)
        ? String(_rf.data.fields[id]) : String(el.value || '');
      bloecke.push(
        '<div class="vi-rf-wahl" data-feld="' + escH(id) + '">' +
          '<span class="vi-rf-wahl-n">' + escH(name) + '</span>' +
          '<span class="vi-rf-wahl-o">' +
            opts.map(function (o) {
              var v = String(o.value);
              return '<button type="button" class="vi-rf-wahl-b' + (v === jetzt ? ' an' : '') + '"' +
                     ' data-feld="' + escH(id) + '" data-wert="' + escH(v) + '">' +
                     escH(String(o.text).replace(/\s+/g, ' ').trim()) + '</button>';
            }).join('') +
          '</span>' +
        '</div>');
    });
    if (!bloecke.length) return '';
    return '<div class="vi-rf-wahlen">' + bloecke.join('') + '</div>';
  }

  /* Ein Klick auf eine Stufe. EIN Zuhörer am Verlauf statt einer je Knopf:
     die Blasen entstehen laufend neu, und ein Zuhörer an einem Knopf, den
     es nicht mehr gibt, hält nur Speicher fest. */
  function _rfWahlBinden() {
    var chat = $('vi-rf-chat');
    if (!chat || chat.__wahlGebunden) return;
    chat.__wahlGebunden = 1;
    chat.addEventListener('click', function (ev) {
      var b = ev.target.closest && ev.target.closest('.vi-rf-wahl-b');
      if (!b || !_rf) return;
      ev.preventDefault();
      var id = b.getAttribute('data-feld');
      var wert = b.getAttribute('data-wert');
      var blase = b.closest('.vi-rf-blase');
      /* Nur die Frage, die gerade gilt — eine alte Blase ist Verlauf, kein
         Bedienfeld. Sonst ändert ein Klick weit oben stillschweigend einen
         Wert, den der Nutzer längst hinter sich hat. */
      if (!blase || !blase.classList.contains('vi-rf-dran-blase')) return;

      _rfSetzen(id, wert, 'Ausgewählt');
      [].slice.call(blase.querySelectorAll('.vi-rf-wahl-b[data-feld="' + id + '"]'))
        .forEach(function (x) { x.classList.toggle('an', x === b); });
      _rfStandZeichnen();

      /* Alle Felder dieser Frage beisammen? Dann weiter — ohne dass noch
         ein Knopf gedrückt werden muss. */
      var e = _rf.offen[_rf.i];
      if (!e || !e.ids) return;
      var fehlt = e.ids.filter(function (fid) {
        var v = _rf.data.fields[fid];
        if (v != null && String(v).trim() !== '') return false;
        var el = document.getElementById(fid);
        return !(el && String(el.value || '').trim() !== '');
      });
      if (fehlt.length) {
        _rfPillenAuffrischen(blase, e);
        return;
      }
      _fsStopHoeren();
      _rfBlase('ich', 'Ausgewählt: ' + escH(_rfFelderNamen(e.ids)));
      _rfWeiterGleich();
    });
  }

  /* Nach einem Klick stimmen die Pillen nicht mehr — das eben gewählte Feld
     trägt jetzt einen Haken. Sie neu zu zeichnen ist billiger und ehrlicher,
     als sie stehenzulassen. */
  function _rfPillenAuffrischen(blase, e) {
    try {
      var p = blase.querySelector('.vi-rf-pillen');
      if (p) p.outerHTML = _rfPillen(e);
    } catch (x) {}
  }

  /* ═══════════════════════════════════════════════════════════════════
     v1288 · ABRUFEN STATT FRAGEN
     ═══════════════════════════════════════════════════════════════════
     Marcel: „Makro-, Mikrolage. Ich meine, das koennen wir abdecken und
     abfragen ueber unsere Schnittstelle und auch den Bodenrichtwert, dass
     diese Sachen erfragt werden."

     Wir haben die Quellen laengst — sie standen nur nie im Gespraech:

       Bodenrichtwert   DealPilotBrw.borisHolen()   amtlich, 0,4-0,5 s, gratis
       Grunderwerbsteuer DealPilotGrest.forPlz()    Landesrecht, ohne Netz
       Lage & Marktwert  /marktbericht/reports/from-dealpilot

     DIE HERKUNFTSREGEL GILT HIER DOPPELT. Sobald der Co-Pilot selbst Daten
     beschafft, darf in der Uebernahme-Tabelle nicht „Sprachaufzeichnung"
     an einer Zahl stehen, die niemand ausgesprochen hat. Deshalb fuehrt
     `_rf.quelle` je Feld die Herkunft mit, und `showResults` zeigt sie
     statt der Pauschale.

     UND: ein Ja genuegt. Kein Modal, kein zweiter Dialog — der Knopf steht
     in der Frage, „ja" tut es auch gesprochen. */

  /* ═══════════════════════════════════════════════════════════════════
     v1291 · DIE AKTIONSLEISTE — was jetzt dran ist, steht UNTEN
     ═══════════════════════════════════════════════════════════════════
     Marcels Befund: „ab und zu haben wir sowas wie Bodenrichtwert abholen
     und solche Sachen und erweiterte Marktpreisindikation. Die stehen dann
     meistens darunter und dann weiß man nicht, dass man jetzt weitermachen
     soll."

     Er hat recht, und die Ursache ist der Ort. Ein Angebot, das IN einer
     Chatblase steht, wandert mit dem Verlauf nach oben und ist zwei
     Antworten später aus dem Bild. Der Nutzer sieht unten das Mikrofon,
     hört „ich höre zu" — und weiss nicht, dass oben noch eine
     Entscheidung offen liegt.

     JETZT: eine feste Leiste zwischen Verlauf und Mikrofon. Dort steht
       - was gerade GEFRAGT ist (immer, in einer Zeile), und
       - was gerade ANGEBOTEN wird (Knöpfe, wenn es welche gibt).
     Sie scrollt nicht mit. Was dort steht, ist offen; was verschwindet,
     ist erledigt.

     EIN ORT FÜR ALLE ENTSCHEIDUNGEN: Bodenrichtwert, Lage-Recherche,
     Marktpreisindikation, ihre Vertiefung, die Feinheiten-Frage und der
     Weg zur Übersicht. Vorher lagen die an vier verschiedenen Stellen —
     mal in der Blase, mal unter den Nebenknöpfen. */

  /* Eine Aktion anmelden. Gleiche `art` ersetzt die vorige — ein Angebot
     gibt es nie zweimal. */
  function _rfAktion(art, txt, knopf, extra) {
    if (!_rf) return;
    if (!_rf.aktionen) _rf.aktionen = [];
    _rf.aktionen = _rf.aktionen.filter(function (a) { return a.art !== art; });
    _rf.aktionen.push(Object.assign({ art: art, txt: txt, knopf: knopf }, extra || {}));
    _rfDranZeichnen();
  }
  function _rfAktionWeg(art) {
    if (!_rf || !_rf.aktionen) return;
    var vorher = _rf.aktionen.length;
    _rf.aktionen = _rf.aktionen.filter(function (a) { return a.art !== art; });
    if (vorher !== _rf.aktionen.length) _rfDranZeichnen();
  }
  function _rfAktionenLeeren() {
    if (!_rf) return;
    _rf.aktionen = [];
    _rfDranZeichnen();
  }

  var AKT_ICON = {
    brw: '📍', lage: '🌍', markt: '📊', markt2: '📈',
    erklaer: '💡',   /* v1115 · v3073: erf_neu/erf_mittel/erf_profi ausgebaut (Ton aus dem Detailgrad) */
    tiefe: '＋', tabelle: '✓', adresse: '📮',
    knf_neu: '⇄', knf_alt: '✓',  /* v1376 (C7) */
    nachfass: '↻'                 /* v1377 (C5) */
  };


  /* ═══ v1119-WPULS · Der Zustand der Leiste, an EINER Stelle ═══════════
     Aufgerufen aus `_rfDranZeichnen` (wenn sich der Inhalt aendert) UND
     aus dem Pegel-Intervall (wenn sich die Phase aendert). Der zuletzt
     gewuenschte Grundzustand wird gemerkt, damit das Intervall ihn nach
     dem Zuhoeren wiederherstellen kann, ohne die Leiste neu zu bauen.

     Das Attribut wird nur GESETZT, wenn es sich aendert - sonst startet
     die Animation bei jedem Durchlauf von vorn und blinkt endlos. */
  var _rfGrundZustand = '';
  function _rfZustandSetzen(grund) {
    if (grund != null) _rfGrundZustand = grund;
    var host = $('vi-rf-dran'); if (!host) return;
    /* v1119c-WZWEI · ZWEI SIGNALE, NICHT EINES.

       GEMESSEN im Browser: der Zustand "hoert" ueberschrieb "angebot",
       und weil im Freisprechmodus das Mikrofon DAUERND laeuft, war der
       Angebots-Puls nie zu sehen. Zwei verschiedene Auskuenfte in einem
       Attribut — eine davon gewinnt immer, und es war die falsche.

       Jetzt trennen sie sich: data-zustand sagt, was ANSTEHT (Frage oder
       Entscheidung), data-hoert sagt, ob gerade AUFGENOMMEN wird. Sie
       nutzen verschiedene CSS-Eigenschaften — Puls ueber box-shadow,
       Aufnahme ueber outline — und stoeren sich deshalb nicht. */
    var z = _rfGrundZustand;
    if (host.getAttribute('data-zustand') !== z) host.setAttribute('data-zustand', z);
    var h = (_fs && _fs.an && /^(rauschen|warte|spricht)$/.test(_fs.phase || '')) ? '1' : '';
    if (host.getAttribute('data-hoert') !== h) {
      if (h) host.setAttribute('data-hoert', h); else host.removeAttribute('data-hoert');
    }
  }

  function _rfDranZeichnen() {
    var host = $('vi-rf-dran'); if (!host || !_rf) return;
    var e = _rf.offen[_rf.i];
    /* v1376d (C7): Ein Widerspruch steht VORNE. GEMESSEN im Durchlauf:
       nach einem Fragewechsel standen die Markt-Knoepfe zuerst und der
       Vorspann "Zwei Werte widersprechen sich" davor - er sagte damit
       etwas Falsches ueber die Knoepfe, die daneben lagen. */
    var akt = (_rf.aktionen || []).slice().sort(function (a, b) {
      return (b.art.indexOf('knf_') === 0 ? 1 : 0) - (a.art.indexOf('knf_') === 0 ? 1 : 0);
    });
    /* v2369 · Die Abrufe (Markt, erweitert, Bodenrichtwert, Lage) stehen als
       Auswahl IM CHAT, nicht in der Leiste darunter. Marcel zum Modul-25-Video:
       die Anzeige „Soll ich das jetzt fuer dich abrufen?" ist im Weg, der
       Investor Deal Score war nicht zu sehen - „als Auswahl ohne KI-Icons …
       und es ist danach weg. Dann haben wir mehr Platz fuer den Chat." */
    var _holAkt = akt.filter(function (a) { return a.art === 'markt' || a.art === 'markt2' || a.art === 'brw' || a.art === 'lage'; });
    try { _rfAbrufImChat(_holAkt); } catch (x) {}
    /* v2378 · „Erklär mir das" steht an der Frage im Chat, nicht in der Leiste. */
    akt = akt.filter(function (a) { return _holAkt.indexOf(a) < 0 && a.art !== 'erklaer'; });

    /* Die Frage steht immer da — auch ohne Angebot. Wer nach einer langen
       Auskunft wieder hinsieht, muss nicht nach oben scrollen, um zu
       wissen, was gerade gefragt war. */
    var frage = '';
    if (_rf.nachfassOffen) {
      /* v1377: Hier steht keine Feldfrage an - die Leiste wuerde sonst die
         letzte beantwortete Frage zeigen, als waere sie noch offen. */
      frage = '<b>Übersprungen</b> — willst du die offenen Fragen noch nachtragen?';
    } else if (_rf.abschlussOffen) {
      frage = '<b>Fertig</b> — deine Werte warten in der Übersicht. Fragen darfst du mich weiter.';

    } else if (_rf.adresseFrage) {
      frage = '<b>Stimmt die Adresse?</b> Sag „ja" — oder nenn sie mir noch einmal.';
    }
    /* ═══ v2049 · DIE DRITTE KOPIE DERSELBEN FRAGE ══════════════════

       Hier stand die Zeile mit dem Kurznamen und der Frage. GEMESSEN:
       der Fragetext stand damit DREIMAL gleichzeitig auf dem Schirm -
       als Blase im Verlauf (Z. 9176, dort mit Pillen und Skalen), im
       festen Streifen darueber (`_rfFrageAnheften`, v1619) und hier
       darunter.

       Marcel: es ist total ueberladen, und: dass man das wirklich
       eher im Chatverlauf hat.

       Diese Kopie geht, nicht eine der anderen: die Blase IST der
       Verlauf, und der Streifen traegt die Begruendung aus v1619 -
       wer sich etwas erklaeren laesst, scrollt die Blase aus dem Bild.
       Beides erfuellt, was diese Zeile auch tat; sie war die Kopie
       ohne eigenen Zweck. Und sie war die teure: Z. 4443 hat
       `#vi-rf-dran` auf dem Handy mit 337 px gemessen, ueber die
       HAELFTE des Koerpers.

       Die vier anderen Zweige oben bleiben - das sind ZUSTAENDE
       (uebersprungen, fertig, Adressfrage), keine Wiederholung einer
       Frage, die woanders steht. */
    if (!frage && !akt.length) { host.style.display = 'none'; host.innerHTML = ''; return; }
    host.style.display = '';
    /* ═══ v1119-WPULS · Der Zustand steht am Rahmen ══════════════════════
       Drei Lagen, drei Bilder. „angebot" schlaegt „frage": wo etwas zu
       entscheiden ist, gehoert die Aufmerksamkeit hin. Das Attribut wird
       nur GESETZT, wenn es sich aendert — sonst startet die Animation bei
       jedem Neuzeichnen von vorn und blinkt endlos. */
    /* v1119b: Ein blosser Erklaer-Knopf ist KEINE offene Entscheidung -
       er steht an jeder Frage. Wuerde er pulsen, pulste die Leiste
       dauernd, und der Puls saegte genau das nicht mehr, wofuer er da
       ist. GEMESSEN im Browser: bei Frage 1 stand nur der Erklaer-Knopf an, und
       der Rahmen pulsierte trotzdem. */
    var _zuEnt = akt.filter(function (a) { return a.art !== 'erklaer'; }).length;
    _rfZustandSetzen(_zuEnt ? 'angebot' : (frage || akt.length ? 'frage' : ''));
    host.innerHTML =
      (frage ? '<div class="vi-dran-f"><i>▸</i><span>' + frage + '</span></div>' : '') +
      (akt.length
        ? '<div class="vi-dran-a">' +
          /* v1376 (C7): Bei einem Widerspruch wird nicht geholt, sondern
             entschieden. Der alte Vorspann haette in die Irre gefuehrt. */
          (function () {
            var knf  = akt.filter(function (a) { return a.art.indexOf('knf_') === 0; }).length;
            /* v1377: "holen" waere beim Nachtragen falsch - das tut der Nutzer. */
            var nf   = akt.filter(function (a) { return a.art === 'nachfass'; }).length;
            /* ═══ v1119b-WLBL · DIE ZEILE MUSS ZU DEN KNOEPFEN PASSEN ══════
               GEMESSEN im Browser, gleich nach v1119: ueber dem Knopf
               „Erklär mir das" stand „Soll ich das jetzt fuer dich
               abrufen?" — und ueber den drei Erfahrungsstufen des Einstiegs
               ebenfalls. Beides ist kein Abruf.

               Der alte Text („Ich kann das fuer dich holen:") war dort
               genauso falsch, nur unauffaelliger. Eine Frage faellt auf,
               wenn sie nicht passt — das ist besser, aber nur, wenn sie
               dann auch passt.

               Gezaehlt wird deshalb, was WIRKLICH geholt wird. */
            var hol  = akt.filter(function (a) {
              return a.art === 'markt' || a.art === 'markt2'
                  || a.art === 'brw' || a.art === 'lage';
            }).length;
            var rest = akt.length - knf - nf;
            return '<span class="vi-dran-lbl">' +
              (knf && rest ? 'Eine Entscheidung steht offen — und ich kann etwas holen:'
               : knf       ? 'Zwei Werte widersprechen sich — welcher gilt?'
               : nf        ? 'Offen geblieben:'
               /* v1119-WEIN2 · EINE Zeile statt zweier. Marcels Befund vom
                  14.09.2026: „für mich stehen dort zu viele Doppelinformationen.
                  Es steht da einmal: Wo geht's jetzt weiter? und er fragt
                  gleichzeitig: Das kann ich für dich holen." Die Frage steht
                  schon in der Zeile darüber — hier gehört hin, was ENTSCHIEDEN
                  werden soll, und zwar als Frage, die man mit Ja oder
                  Überspringen beantwortet. */
               : hol       ? 'Soll ich das jetzt für dich abrufen?'
               /* Alles Uebrige ist ein Angebot, kein Abruf: die Erklaerung,
                  die Adressbestaetigung, der Vorschlag aus einer Auskunft. */
                           : 'Auf Wunsch:') + '</span>';
          })() +

          /* ═══ v1300 · EINE Erklärzeile statt einer je Knopf ══════════════
             Marcels Befund vom 11.09.2026: „der Balken für Marktindikation,
             erweiterte Marktindikation und Lage recherchieren ist recht
             breit. Vielleicht können wir das ein bisschen flacher machen."

             Hier stand `akt.map(...)` — für JEDE Aktion ein eigener
             Absatz. Bei drei Angeboten also drei Textblöcke untereinander,
             dauerhaft sichtbar, zusammen über 70 px. Sie erklären etwas,
             das man einmal liest und danach nie wieder braucht.

             Die Texte gehen nicht verloren: sie stehen jetzt in EINER
             Zeile, die zeigt, was zum gerade berührten Knopf gehört. Ohne
             Berührung steht dort der Text der ersten Aktion. Drei Absätze
             werden so zu einer Zeile — und beim Überfahren sagt sie mehr
             als vorher, weil sie zum Knopf gehört, auf den man zeigt. */
          akt.map(function (a, i) {
            return '<button type="button" class="vi-dran-btn" data-akt="' + escH(a.art) + '"' +
                   ' data-i="' + i + '"' +
                   (a.hinweis ? ' title="' + escH(a.hinweis) + '"' : '') + '>' +
                   '<b>' + (AKT_ICON[a.art] || '›') + '</b>' + escH(a.knopf) +
                   (a.frei != null ? '<i>' + escH(String(a.frei)) + ' frei</i>' : '') +
                   '</button>';
          }).join('') +
          /* ═══ v1119-WSKIP · „Nein, überspringen" gehört daneben ══════════
             Marcels Befund: „man kann's anklicken, man kann auch sagen:
             Nee, überspringen." Bisher gab es nur den Weg durch das
             Angebot — wer nichts abrufen wollte, musste weiterreden und
             das Angebot blieb stehen. Ein Angebot ohne sichtbares Nein
             ist eine Aufforderung. */
          (function () {
            var holbar = akt.filter(function (a) {
              return a.art === 'markt' || a.art === 'markt2'
                  || a.art === 'brw' || a.art === 'lage';
            }).length;
            /* v2204 · N63.7 · Marcel: „Erklär mir das … würde ich gerne auch
               wegxen können … ‚Nicht mehr anzeigen'". × blendet es für diese
               Frage aus, „Nicht mehr anzeigen“ merkt es sich im Konto. */
            var erkl = akt.some(function (a) { return a.art === 'erklaer'; });
            var wegHtml = erkl
              ? '<button type="button" class="vi-dran-btn nein" data-akt="erklaer_weg" title="Für diese Frage ausblenden" aria-label="Ausblenden"><b>×</b></button>'
                + '<button type="button" class="vi-dran-btn nein" data-akt="erklaer_nie" title="Ich biete die Erklärung nicht mehr an. Fragen kannst du trotzdem jederzeit — oder in den Einstellungen wieder einschalten.">Nicht mehr anzeigen</button>'
              : '';
            if (!holbar) return wegHtml;
            return wegHtml + '<button type="button" class="vi-dran-btn nein" data-akt="ueberspringen"' +
                   ' title="Ich frage im Lauf nicht noch einmal danach — holen kannst du es später jederzeit.">' +
                   '<b>×</b>Nein, überspringen</button>';
          })() +
          '</div>' +
          (function () {
            var mit = akt.filter(function (a) { return a.txt; });
            if (!mit.length) return '';
            return '<div class="vi-dran-t" data-dran-t>' + mit[0].txt + '</div>';
          })()
        : '');
    var tz = host.querySelector('[data-dran-t]');
    [].slice.call(host.querySelectorAll('.vi-dran-btn')).forEach(function (b) {
      b.addEventListener('click', function () { _rfAktionKlick(b.getAttribute('data-akt'), b); });
      /* Die Zeile folgt dem Zeiger — auch der Tastatur, damit sie nicht
         nur mit Maus erreichbar ist. */
      if (!tz) return;
      var i = parseInt(b.getAttribute('data-i'), 10);
      var zeig = function () { if (akt[i] && akt[i].txt) tz.innerHTML = akt[i].txt; };
      b.addEventListener('mouseenter', zeig);
      b.addEventListener('focus', zeig);
    });
  }
  /* v2378 · Klickweg der Erklaer-Knoepfe in der Frageblase - EIN Zuhoerer am
     Dokument, nur fuer die aktuelle Frage (alte Blasen sind Verlauf). */
  var _rfErklGebunden = false;
  function _rfErklKlickBinden() {
    if (!document.getElementById('vi-rf-erkl-css')) {
      var st = document.createElement('style'); st.id = 'vi-rf-erkl-css';
      st.textContent = '.vi-rf-erkl{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}'
        + '.vi-rf-erkl-b{padding:4px 10px;border-radius:99px;cursor:pointer;border:1px solid rgba(42,39,39,.22);'
        + 'background:rgba(255,255,255,.7);color:#2A2727;font:500 12px Inter,system-ui,sans-serif}'
        + '.vi-rf-erkl-b:hover{border-color:var(--wl-c9a84c, #C9A84C)}'
        + '.vi-rf-erkl-b.leise{border-color:transparent;background:transparent;color:#6b6257}'
        + '.vi-rf-blase:not(.vi-rf-dran-blase) .vi-rf-erkl{display:none}';
      document.head.appendChild(st);
    }
    if (_rfErklGebunden) return;
    _rfErklGebunden = true;
    document.addEventListener('click', function (ev) {
      var b = ev.target && ev.target.closest ? ev.target.closest('[data-erkl]') : null;
      if (!b) return;
      var blase = b.closest('.vi-rf-blase');
      if (blase && !blase.classList.contains('vi-rf-dran-blase')) return;
      var reihe = b.closest('.vi-rf-erkl'); if (reihe) reihe.remove();
      _rfAktionKlick(b.getAttribute('data-erkl'), null);
    });
  }

  /* v2369 · Das Abruf-Angebot als Auswahl im Chat. EINE Blase je Angebot;
     aendert sich die Auswahl, wird sie an Ort und Stelle neu beschriftet
     (kein Springen), ist nichts mehr offen, verschwindet sie ganz. */
  function _rfAbrufImChat(hol) {
    var chat = $('vi-rf-chat'); if (!chat) return;
    var alt = chat.querySelector('.vi-rf-abruf');
    if (!hol || !hol.length) { if (alt) alt.remove(); return; }
    if (!document.getElementById('vi-rf-abruf-css')) {
      var st = document.createElement('style'); st.id = 'vi-rf-abruf-css';
      st.textContent = [
        '.vi-rf-abruf .vi-rf-abruf-o{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}',
        '.vi-rf-abruf-b{padding:6px 12px;border-radius:99px;cursor:pointer;white-space:nowrap;',
        '  border:1px solid var(--wl-c9a84c, #C9A84C);background:rgba(255,255,255,.7);color:#2A2727;',
        '  font:600 12.5px Inter,system-ui,sans-serif;transition:background .12s ease}',
        '.vi-rf-abruf-b:hover{background:var(--wl-c9a84c, rgba(201,168,76,.18))}',
        '.vi-rf-abruf-b.nein{border-color:rgba(42,39,39,.22);font-weight:500;color:#6b6257}',
        '.vi-rf-abruf-b i{font-style:normal;opacity:.6;margin-left:5px;font-weight:400}',
        '.vi-rf-abruf-t{margin-top:6px;font-size:12px;opacity:.75}'
      ].join('');
      document.head.appendChild(st);
    }
    var sig = hol.map(function (a) { return a.art + ':' + (a.frei == null ? '' : a.frei); }).join('|');
    /* Nach einer Wahl ist die Auswahl weg - auch wenn ein zweiter Abruf
       noch offen steht. Er kommt erst wieder, wenn sich das Angebot aendert. */
    if (_rf && _rf.abrufWeg === sig) { if (alt) alt.remove(); return; }
    var d = alt;
    if (!d) {
      d = document.createElement('div');
      d.className = 'vi-rf-blase vi-rf-co vi-rf-abruf';
      chat.appendChild(d);
    } else if (d.getAttribute('data-sig') === sig) return;
    d.setAttribute('data-sig', sig);
    var txt = hol.filter(function (a) { return a.txt; })[0];
    d.innerHTML = '<div class="vi-rf-wer">Co-Pilot</div>Soll ich das für dich abrufen?' +
      '<div class="vi-rf-abruf-o">' +
      hol.map(function (a) {
        return '<button type="button" class="vi-rf-abruf-b" data-akt="' + escH(a.art) + '"' +
          (a.hinweis ? ' title="' + escH(a.hinweis) + '"' : '') + '>' + escH(a.knopf) +
          (a.frei != null ? '<i>' + escH(String(a.frei)) + ' frei</i>' : '') + '</button>';
      }).join('') +
      '<button type="button" class="vi-rf-abruf-b nein" data-akt="ueberspringen">Nein, überspringen</button>' +
      '</div>' + (txt ? '<div class="vi-rf-abruf-t">' + txt.txt + '</div>' : '');
    [].slice.call(d.querySelectorAll('.vi-rf-abruf-b')).forEach(function (b) {
      b.addEventListener('click', function () {
        var art = b.getAttribute('data-akt');
        d.remove();
        if (_rf) _rf.abrufWeg = hol.filter(function (a) { return a.art !== art; })
          .map(function (a) { return a.art + ':' + (a.frei == null ? '' : a.frei); }).join('|');
        _rfAktionKlick(art, null);
      });
    });
    if (!alt) _rfAnsEnde(chat, true);
  }

  /* EIN Klickweg für alle Angebote. Vorher hatte jedes seinen eigenen —
     und der des Markt-Angebots vergass, den Dialog fortzusetzen (v1290).

     v1291b: Eine `art` OHNE Zweig fiel hier still durch — der Knopf war
     danach weg, und nichts geschah. Gemessen an genau dem Fall: der
     Adress-Knopf hatte keinen Handler, der Dialog stand. Ein stiller
     Ausfall in einem Verteiler ist der teuerste, den es gibt; deshalb
     protestiert er jetzt, statt zu schweigen. */
  function _rfAktionKlick(art, knopf) {
    if (!_rf || !art) return;
    if (knopf) { knopf.disabled = true; knopf.classList.add('laeuft'); }
    var a = (_rf.aktionen || []).filter(function (x) { return x.art === art; })[0] || {};
    _rfAktionWeg(art);
    /* ═══ v1119-WSKIP · Überspringen räumt ALLE Abrufe weg ═══════════════
       Nicht nur den einen, auf den geklickt wurde: wer „nein" sagt, meint
       das Angebot, nicht eine Zeile davon. Die Frage darunter bleibt
       offen — übersprungen ist der ABRUF, nicht die Angabe. */
    if (art === 'ueberspringen') {
      ['markt', 'markt2', 'brw', 'lage'].forEach(_rfAktionWeg);
      _rfBlase('ich', 'Nein, überspringen.');
      _rfBlase('co', 'Alles klar — ich hole nichts. '
        + 'Du kannst es später jederzeit im Objekt nachholen.');
      _rfDranZeichnen();
      if (_fs.an && _fs.stream) _fsHoeren(true);
      return;
    }
    /* v1115-WERK: die Erklaerung auf Abruf. */
    if (art === 'erklaer') { _rfErklaerZeigen(); return; }
    /* v2204 · N63.7 */
    if (art === 'erklaer_weg') { _rfAktionWeg('erklaer'); _rfDranZeichnen(); return; }
    if (art === 'erklaer_nie') {
      try { if (window.DpHinweise) DpHinweise.setze('erklaer', true); } catch (x) {}
      _rfAktionWeg('erklaer');
      _rfBlase('co', 'Alles klar — ich biete die Erklärung nicht mehr an. '
        + 'Frag einfach „Erklär mir das“, wenn du sie doch brauchst; einschalten kannst du sie unter Einstellungen → Darstellung.');
      _rfDranZeichnen();
      return;
    }
    if (art === 'adresse') {
      _rf.adresseFrage = 0;
      _rfBlase('ich', 'Ja, stimmt.');
      _rfWeiter();
      return;
    }
    if (art === 'zentrum')  { _rfBlase('ich', 'Nimm das Ortszentrum.'); _rfZentrumNehmen(); return; }
    /* v1325: der Vorschlag aus der eigenen Auskunft. */
    if (art === 'auskunft') {
      var av = _rf.auskunftVorschlag;
      _rf.auskunftVorschlag = null;
      _rfAktionWeg('auskunft');
      if (!av || !av.werte) return;
      var gesetztA = [];
      Object.keys(av.werte).forEach(function (id) {
        if (_rfSetzen(id, av.werte[id], 'aus der Auskunft des Co-Piloten')) gesetztA.push(_rfFeldName(id));
      });
      _rfBlase('ich', 'Ja, uebernimm das.');
      if (gesetztA.length) {
        _rfBlase('co', '...<b>' + escH(gesetztA.join(', ')) + '</b> steht - mit Herkunft, nicht als deine Angabe.');
        _rfStandZeichnen();
      }
      var eA = _rf.offen[_rf.i];
      if (eA && !_rfFehlt(eA, _rf.data.fields)) setTimeout(_rfWeiter, 400);
      else _rfDranZeichnen();
      return;
    }
    /* ═══ v1376 (C7) · der Widerspruch wird entschieden ═══════════════ */
    if (art === 'knf_neu' || art === 'knf_alt') {
      var kf = _rf.konfliktOffen;
      _rf.konfliktOffen = null;
      _rfAktionWeg('knf_neu'); _rfAktionWeg('knf_alt');
      if (!kf) return;
      if (art === 'knf_neu') {
        _rf.data.fields[kf.id] = kf.neu;
        if (!_rf.quelle) _rf.quelle = {};
        _rf.quelle[kf.id] = kf.quelleNeu;
        _rfBlase('ich', 'Nimm den abgerufenen Wert.');
        _rfBlase('co', 'Übernommen: <b>' + escH(_rfKonfliktWert(kf.id, kf.neu)) + '</b>. ' +
          'In der Übersicht steht dazu <span style="opacity:.7">' + escH(kf.quelleNeu) + '</span> — ' +
          'nicht deine Angabe.');
      } else {
        _rfBlase('ich', 'Meine Angabe gilt.');
        _rfBlase('co', 'Gut — es bleibt bei <b>' + escH(_rfKonfliktWert(kf.id, kf.alt)) + '</b>. ' +
          'Der abgerufene Wert (' + escH(_rfKonfliktWert(kf.id, kf.neu)) + ') wird nicht verwendet.');
      }
      _rfStandZeichnen();
      /* Der naechste Widerspruch, falls einer wartet - sonst zurueck zur
         Frage, die vor dem Abruf offen war. */
      if (!_rfKonfliktZeigen()) { _rfFrageNochmal(); }
      if (_fs.an && _fs.stream) _fsHoeren(true);
      return;
    }
    /* v1377 (C5) */
    if (art === 'nachfass') { _rfBlase('ich', 'Ja, die trage ich nach.'); _rfNachfassStarten(); return; }
    if (art === 'tabelle')  { _rfZurTabelle(); return; }
    /* v3073: die Aktion 'wert' (Frage „Ja, Wertermittlung") ist ausgebaut - die Stufe ist der Detailgrad */
    if (art === 'rnd')      { _rfBlase('ich', 'Ja, ermittle die Restnutzungsdauer.'); _rfRndStarten(); return; }


    if (art === 'tiefe')    { _rf.tiefeOffen = 0; _rfBlase('ich', 'Ja, lass uns weitermachen.'); _rfTiefeStarten(); return; }
    if (art === 'brw')      { _rfBlase('ich', 'Hol den Bodenrichtwert.'); _rfBrwHolen(); return; }
    if (art === 'lage')     { _rfBlase('ich', 'Recherchier die Lage.'); _rfLageRecherche(); return; }
    if (art === 'markt' || art === 'markt2') {
      var st = a.stufe || (art === 'markt2' ? 2 : 1);
      _rfBlase('ich', st >= 2 ? 'Nimm die erweiterte.' : 'Ja, hol sie.');
      var wartete = _rf.wartetAufMarkt;
      _rfMarktWaehlen(st);
      if (wartete) _rfNachAngebot();
      return;
    }
    try { console.error('[voice] Aktion ohne Zweig:', art); } catch (e) {}
    _rfBlase('co', '<span style="opacity:.6">Das hat nicht funktioniert — sag es mir bitte selbst.</span>');
    if (_fs.an && _fs.stream) _fsHoeren(true);
  }

  /* Gesprochen oder getippt: „ja" gilt fuer die OBERSTE offene Aktion.
     Steht mehr als eine zur Wahl, wird nachgefragt statt geraten — eine
     falsch verstandene Zusage kostet ein Kontingent. */
  /* ═══ v1309 · Einen Abruf sagt man mitten im Satz ═══════════════════════
     Marcels Befund vom 11.09.2026 (`design/mockups/weiter.png`): „wenn ich
     sage Bodenrichtwert abrufen, das macht er irgendwie nicht. Also dass
     wir da nicht unbedingt klicken müssen, sondern dass wir das auch per
     Sprache auslesen können."

     Im Bild steht in der Übersicht bei Grundstück der Wert
     **„Ja, hol den Bodenrichtwert ab."** — der Satz wurde als ANTWORT
     eingetragen statt als Befehl erkannt.

     Die Ursache ist die Form der bisherigen Prüfungen:
       · `RF_JA` verlangt, dass der Satz MIT dem Ja ENDET → „Ja, hol den
         Bodenrichtwert ab" hat sechs Wörter zu viel.
       · das Muster `/^(hol|nimm|mach|…)/` verlangt das Verb am ANFANG →
         der Satz beginnt mit „Ja".
       · `_istZustimmung` sieht „hol", „Bodenrichtwert" — keine
         Zustimmungswörter, also false.

     Der Satz fiel durch alles und ging an die Feldauswertung. Dort war er
     ein Text wie jeder andere.

     `_istAbrufWunsch` sucht deshalb NICHT am Satzanfang, sondern nach zwei
     Dingen IRGENDWO: einem Abruf-Verb und einer Sache, die man abrufen
     kann. Beides zusammen ist ein Befehl, egal wie der Satz anfängt. */
  var RF_ABRUF_VERB = /\b(hol|hole|holen|holst|abruf|abrufen|ruf|rufe|abzurufen|besorg|besorge|zieh|ziehe|nimm|nehmen|mach|mache|starte|frag|frage)\b/i;
  var RF_ABRUF_SACHE = /\b(bodenrichtwert|boris|richtwert|lage|makrolage|mikrolage|umgebung|marktpreisindikation|indikation|marktbewertung|marktwert|marktbericht|erweiterte)\b/i;

  function _istAbrufWunsch(text) {
    var t = String(text || '');
    if (!_rf || !(_rf.aktionen || []).length) return false;
    /* v1324: Ein Fragezeichen allein macht aus einer Bitte keine Frage.
       Marcels Befund (Bild "fehler 1"): "Erweiterte
       Marktpreisindikationen abrufen?" wurde hier ausgeschlossen und ging
       an den Auskunfts-Weg - der Co-Pilot erklaerte, was er koennte, statt
       es zu tun.

       Was eine echte Frage von einer hoeflichen Bitte trennt, ist das
       FRAGEWORT am Anfang, nicht das Zeichen am Ende. "Was ist der
       Bodenrichtwert?" will Auskunft. "Bodenrichtwert abrufen?" will den
       Abruf. Die Zeile unten faengt den ersten Fall weiterhin ab. */
    if (/^(was|wie|warum|wieso|wozu|welche|welcher|wann|wo)\b/i.test(t.trim())) return false;
    return RF_ABRUF_VERB.test(t) && RF_ABRUF_SACHE.test(t);
  }

  /* ═══════════════════════════════════════════════════════════════════
     v1327 · EIN SATZ KANN EINEN BEFEHL UND ANGABEN TRAGEN
     ═══════════════════════════════════════════════════════════════════
     Im durchgehenden Lauf zweimal gemessen — und beide Male ging
     dieselbe Sorte Angabe verloren:

       „Bodenrichtwert 300, Grundstück 1000 m², Miteigentumsanteil 20 %"
         -> BORIS-Abruf lief, die beiden anderen Zahlen fielen weg
       „Nimm die erweiterte Marktpreisindikation. Baujahr 1975,
        Kaufpreis 300.000"
         -> Indikation vorgemerkt, Baujahr und Kaufpreis fielen weg

     Der Grund ist in beiden Fällen derselbe: eine Aktion wird erkannt,
     ausgeführt, und der Code steigt mit `return true` aus. Was im selben
     Satz noch stand, sieht danach niemand mehr.

     Bei der Profil-Übernahme gibt es das richtige Verhalten schon seit
     v1286: „Ist der Satz damit erschöpft, sind wir fertig. Trägt er noch
     mehr, wird das Profil eingetragen UND der Satz danach ausgewertet."
     Genau das fehlte den Abrufen.

     Wer spricht, trennt nicht in Befehle und Angaben. „Nimm die
     erweiterte, Baujahr 1975" ist EIN Gedanke. */
  function _rfRestNachAktion(text) {
    if (!_rf) return;
    var t = String(text || '');
    /* v1358 · EINE NULL IST EINE ANGABE.
       Marcels Screenshot vom 12.09.2026 (design/mockups/fehler 2.png):

         „Kannst du auch aus den Einstellungen übernehmen.
          Keine Maklerprovision."

       Die Übernahme lief, die Ausnahme fiel weg — und der Co-Pilot fragte
       zurück, ihm fehle „die genaue Höhe der verbleibenden
       Kaufnebenkosten". Die standen im selben Atemzug in den
       Einstellungen, die er gerade übernommen hatte.

       Der Grund stand hier: der Rest wurde nur weitergereicht, wenn er
       eine ZIFFER trug. „Keine Maklerprovision" trägt keine — und ist
       trotzdem eine Angabe, nämlich null Prozent. Wer „keine" sagt, hat
       geantwortet, nicht geschwiegen.

       Durchgelassen wird deshalb jetzt auch ein Rest ohne Ziffer, wenn er
       eine Verneinung MIT Gegenstand trägt („keine Maklerprovision",
       „ohne Makler"). Eine blanke Verneinung ohne Gegenstand bleibt
       draußen — die ist im Zweifel die Antwort auf den Befehl selbst und
       hat in der Feldauswertung nichts verloren. */
    var RF_NULLANGABE = /\b(keine?[rsn]?|ohne|null)\s+[a-zäöüß]{4,}/i;
    if (!/\d/.test(t) && !RF_NULLANGABE.test(t)) return;

    /* Der Befehlsteil wird entfernt, damit die Auswertung nicht darüber
       stolpert. Was übrig bleibt, muss noch eine Zahl tragen. */
    var rest = t
      .replace(/\b(nimm|hol|hole|holen|mach|mache|starte|ruf|rufe|abrufen|besorge?|zieh|ziehe)\b/gi, ' ')
      .replace(/\b(die|den|das|der|mir|mal|bitte|auch|doch)\b/gi, ' ')
      .replace(/\b(erweiterte|erweiterten|einfache|vertiefte|volle)\b/gi, ' ')
      .replace(/\b(marktpreisindikation|marktbewertung|marktwert|indikation|bodenrichtwert|boris|lage|makrolage|mikrolage)\w*/gi, ' ')
      .replace(/\s{2,}/g, ' ').trim();
    if ((!/\d/.test(rest) && !RF_NULLANGABE.test(rest)) || rest.length < 4) return;

    try { _rfAuswerten(rest, false); } catch (e) {}
  }

  /* ═══════════════════════════════════════════════════════════════════
     v1318 · Welchen Abruf meint dieser Satz?
     ═══════════════════════════════════════════════════════════════════
     Rein: ein Satz und die Liste der Abrufe, die gerade offenstehen.
     Raus: die eine gemeinte Art, oder null.

     Warum eine eigene Funktion: die Zuordnung stand als Filter mitten in
     `_rfAktionJa`, zwischen DOM-Ausgaben. Damit war sie nur messbar, indem
     man einen ganzen Sprechlauf startet. Hier ist sie prüfbar.

     DER FEHLER, DEN SIE BEHEBT: wer „erweiterte Marktpreisindikation"
     sagte, traf `markt` (wegen „markt") UND `markt2` (wegen „erweitert").
     Zwei Treffer sind kein Treffer — der alte Code verlangte genau einen,
     also fragte der Co-Pilot zurück, welches denn. Bei genau dem Satz, der
     die Antwort schon enthielt.

     RANGFOLGE STATT MENGE: das spezifischere Wort gewinnt. „Erweitert"
     kommt nur in einem der beiden Namen vor, „Markt" in beiden. */
  var RF_ABRUF_SPEZ = [
    { art: 'markt2', wort: /\b(erweitert\w*|vertieft\w*|voll\w*|gro(ss|ß)\w*|plus|zweite|ausf(ü|ue)hrlich\w*)\b/i },
    { art: 'markt',  wort: /\b(einfach\w*|klein\w*|erste|normal\w*|schnell\w*|kurz\w*)\b/i },
    { art: 'brw',    wort: /\b(bodenrichtwert\w*|boris|richtwert)\b/i },
    { art: 'lage',   wort: /\b(lage|makrolage|mikrolage|umgebung|region|stadtteil|viertel)\b/i }
  ];

  function _abrufAusText(text, arten) {
    var t = String(text || '');
    if (!t || !arten || !arten.length) return null;
    for (var i = 0; i < RF_ABRUF_SPEZ.length; i++) {
      var s = RF_ABRUF_SPEZ[i];
      if (arten.indexOf(s.art) < 0) continue;   /* steht gar nicht zur Wahl */
      if (s.wort.test(t)) return s.art;
    }
    return null;
  }

  function _rfAktionJa(text) {
    var akt = (_rf && _rf.aktionen) || [];
    if (!akt.length) return false;

    /* v1376b (C7): Die Entscheidung selbst steht in `_rfKonfliktAntwort` -
       sie wird an ZWEI Stellen gebraucht. Hier gilt sie auch bei einem
       blanken "ja": wer zustimmt, ohne zu sagen wozu, wird gefragt. */
    if (_rf.konfliktOffen) return _rfKonfliktAntwort(text, true);

    if (akt.length > 1) {
      /* „hol den bodenrichtwert" / „die lage" — wer die Aktion NENNT,
         bekommt sie; sonst fragt der Co-Pilot einmal nach. */
      /* ═══ v1318 · „Erweiterte Marktpreisindikation" traf BEIDE ══════════
         Marcels Befund: „zeigt er an, dass man auswählen kann, was er holen
         kann: Marktpreisindikation, erweiterte Marktpreisindikation, und
         ich möchte einfach das auch per Sprache sagen können. Das macht er
         gerade nicht."

         GEMESSEN am Muster: wer „erweiterte Marktpreisindikation" sagt,
         trifft `markt` (wegen „markt") UND `markt2` (wegen „erweitert").
         Zwei Treffer sind kein Treffer — `treffer.length === 1` schlägt
         fehl, und der Co-Pilot fragt zurück, welches denn. Bei genau dem
         Satz, der die Antwort schon enthielt.

         Die Lösung ist eine RANGFOLGE statt einer Menge: das spezifischere
         Wort gewinnt. „Erweitert" ist spezifisch — es kommt nur in einem
         der beiden Namen vor. „Markt" ist allgemein und steht in beiden. */
      var _sp = _abrufAusText(text, akt.map(function (a) { return a.art; }));
      if (_sp) { _rfBlase('ich', escH(text)); _rfAktionKlick(_sp); return true; }
      var t = _de(text);
      var treffer = akt.filter(function (a) {
        return t.indexOf(_de(a.knopf.split(' ')[0])) >= 0 ||
               (a.art === 'brw' && /bodenrichtwert|boris/.test(t)) ||
               (a.art === 'lage' && /lage|umgebung|region|stadtteil/.test(t)) ||
               (a.art === 'markt' && /markt|indikation|preis/.test(t)) ||
               (a.art === 'markt2' && /erweitert|voll|gross|gr(oe|ö)ss/.test(t));
      });
      if (treffer.length === 1) { _rfBlase('ich', escH(text)); _rfAktionKlick(treffer[0].art); return true; }
      /* ═══ v1310d · Wer etwas nennt, das hier nicht ansteht ══════════════
         GEMESSEN im Durchlauf: bei offenem Markt-Angebot gesagt „Ja, hol
         den Bodenrichtwert ab." — der Co-Pilot antwortete „Beides kann ich
         holen: Marktpreisindikation oder Erweiterte". Der Bodenrichtwert
         stand dort gar nicht zur Wahl; die Frage ging an der Antwort
         vorbei und wiederholte sich beim nächsten Versuch.

         Wer eine Sache BEIM NAMEN nennt, die gerade nicht offensteht, soll
         das hören — nicht eine Auswahl, in der sie fehlt. */
      var genannt = null;
      if (/bodenrichtwert|boris|richtwert/i.test(text)) genannt = 'den Bodenrichtwert';
      else if (/\blage\b|makrolage|mikrolage/i.test(text)) genannt = 'die Lage';
      if (genannt && !treffer.length) {
        _rfBlase('ich', escH(text));
        _rfBlase('co', 'Hier steht ' + escH(genannt) + ' gerade nicht an — ' +
          'ich frage danach, wenn wir beim Grundstück sind. ' +
          'Offen ist jetzt: ' + akt.map(function (a) { return '<b>' + escH(a.knopf) + '</b>'; }).join(' oder ') + '.');
        return true;
      }
      _rfBlase('ich', escH(text));
      _rfBlase('co', 'Beides kann ich holen — sag mir welches: ' +
        akt.map(function (a) { return '<b>' + escH(a.knopf) + '</b>'; }).join(' oder ') + '.');
      return true;
    }
    _rfBlase('ich', escH(text));
    _rfAktionKlick(akt[0].art);
    return true;
  }

  /* ═══════════════════════════════════════════════════════════════════
     v1376 (C7) · EIN WIDERSPRUCH WIRD GEFRAGT, NICHT WEGGEWORFEN
     ═══════════════════════════════════════════════════════════════════
     Hier stand nur `return false`. Wer den Bodenrichtwert selbst genannt
     hatte, behielt seinen — richtig so, eine Nutzerangabe wird nicht
     ueberschrieben.

     Falsch war, was danach geschah: NICHTS. Der amtliche Abruf lief, die
     Blase darunter zeigte "340 €/m² — amtlicher Bodenrichtwert", und der
     Wert ging in kein Feld. Der Nutzer sah eine Zahl und durfte annehmen,
     sie gelte. Gerechnet wurde mit seinen 300.

     Das ist die teuerste Art von Fehler: nichts widerspricht. Kein Rot,
     keine Meldung, nur eine Zahl, die nirgends ankam.

     JETZT: Weicht der abgerufene Wert von der Angabe ab, wird gefragt.
     Beide Zahlen stehen nebeneinander, beide Herkuenfte sind benannt,
     und der Nutzer entscheidet. Stimmen sie ueberein, passiert weiterhin
     nichts — eine Bestaetigung ist keine Frage wert.

     GEFRAGT WIRD NUR BEI ABRUFEN (`opt.konflikt`). Wenn der Nutzer selbst
     etwas auswaehlt oder bestaetigt, ist das keine fremde Quelle, die
     widerspricht, sondern seine eigene Hand. */

  /* Zwei Werte sind derselbe, wenn sie dieselbe Zahl meinen: "300" und
     "300,00" sind kein Widerspruch. Was keine Zahl ist, wird als Text
     verglichen, ohne Rand und ohne Gross-/Kleinschreibung. */
  /* Deutsche Schreibweise: Punkt trennt Tausender, Komma die Nachkomma-
     stellen. "1.200,50" ist eintausendzweihundert Komma fuenfzig - nicht
     1,2. Wer das verwechselt, vergleicht 1200 mit 1,2 und sieht einen
     Widerspruch, wo keiner ist. */
  function _rfZahl(v) {
    if (v === null || v === undefined) return null;
    var t = String(v).trim().replace(/[^\d.,\-]/g, '');
    if (!t) return null;
    if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) t = t.replace(/\./g, '');
    t = t.replace(',', '.');
    var n = parseFloat(t);
    return isFinite(n) ? n : null;
  }

  function _rfGleicherWert(a, b) {
    var za = _rfZahl(a), zb = _rfZahl(b);

    if (za != null && zb != null) return Math.abs(za - zb) < 0.005;
    return String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
  }

  /* Ein Wert plus seine Herkunft. Ueberschreibt NICHT, was gesagt wurde:
     wer den Bodenrichtwert selbst genannt hat, behaelt seinen. */
  function _rfSetzen(id, wert, quelle, opt) {
    if (!_rf || wert === null || wert === undefined || wert === '') return false;
    if (!_rf.data.fields) _rf.data.fields = {};
    var alt = _rf.data.fields[id];
    if (alt !== undefined && alt !== null && alt !== '') {
      if (opt && opt.konflikt && !_rfGleicherWert(alt, wert)) {
        if (!_rf.konflikte) _rf.konflikte = [];
        /* Zu einem Feld nur EIN offener Widerspruch. Ein zweiter Abruf
           derselben Zahl soll nicht zweimal dieselbe Frage stellen. */
        var schonDa = _rf.konflikte.filter(function (k) { return k.id === id; })[0];
        if (!schonDa) {
          _rf.konflikte.push({
            id: id, alt: alt, neu: wert,
            quelleAlt: (_rf.quelle && _rf.quelle[id]) || 'deine Angabe',
            quelleNeu: quelle || 'Abruf'
          });
        }
      }
      return false;
    }

    _rf.data.fields[id] = wert;
    if (!_rf.quelle) _rf.quelle = {};
    if (quelle) _rf.quelle[id] = quelle;
    /* v1121-WFRUEH: steht damit alles fuer die erweiterte Indikation?
       Dann laeuft sie ab jetzt nebenher statt erst am Ende. */
    try { _rfMarkt2Pruefen(); } catch (e) {}
    try { _rfDarlehenAbleiten(); } catch (e) {}
    /* v1608 · Sobald alle acht Bauteile stehen, faellt die Punktzahl von
       selbst. Der Nutzer soll nicht noch einen Knopf druecken muessen,
       um zu erfahren, was seine Antworten ergeben haben. Die Sperre
       verhindert, dass die Meldung bei jedem weiteren Feld erneut
       kommt. */
    try {
      if (id.indexOf('mod_') === 0 && id !== 'mod_punkte' && !_rf.modGerechnet) {
        var voll = ['dach', 'fenster', 'leitungen', 'heizung', 'aussenwand',
                    'baeder', 'innenausbau', 'grundriss']
          .every(function (k) { return !!_rfFeld('mod_' + k); });
        if (voll) { _rf.modGerechnet = 1; _rfModPunkte(); }
      }
    } catch (e) {}
    return true;
  }

  /* ═══ v1607 · DAS DARLEHEN WURDE NIE GEFRAGT UND NIE GERECHNET ═══════
     Gemessen am 25.09.2026 am Demo-Mehrfamilienhaus: Feld `d1` geleert,
     neu gerechnet — DSCR fiel auf 0,00, der Beleihungsauslauf auf 0,0 %.
     Die ganze Finanzierungsseite bricht weg.

     Etappe 2 fragt Eigenkapital, Zins, Tilgung und Zinsbindung — aber
     NICHT den Darlehensbetrag. Abgeleitet wurde er auch nirgends. Wer
     den Lauf brav zu Ende geht, bekommt am Schluss einen Investor Deal
     Score, dessen Finanzierungsblock auf null steht. Beim Anlegen des
     Demo-Objekts musste ich die Zahl von Hand nachtragen.

     Danach FRAGEN waere die dumme Loesung: der Lauf kennt Kaufpreis,
     Eigenkapital und die vier Nebenkostensaetze. Er rechnet es aus und
     sagt, dass er es getan hat — die Quelle steht als `abgeleitet` am
     Feld, also erscheint es nicht als eigene Angabe des Nutzers.

     Was der Nutzer selbst eingibt, bleibt unangetastet: _rfSetzen
     schreibt nie ueber einen vorhandenen Wert. */
  function _rfDarlehenAbleiten() {
    if (!_rf || !_rf.data || !_rf.data.fields) return;
    var F = _rf.data.fields;
    if (F.d1 !== undefined && F.d1 !== null && F.d1 !== '') return;   /* selbst gesetzt */
    var zahl = function (v) {
      if (v === undefined || v === null || v === '') return null;
      var n = (typeof window.parseDe === 'function') ? window.parseDe(v) : parseFloat(v);
      return isFinite(n) ? n : null;
    };
    var kp = zahl(F.kp), ek = zahl(F.ek);
    if (!kp || kp <= 0 || ek === null || ek < 0) return;
    /* Die Nebenkosten zaehlen mit - finanziert wird der GESAMTaufwand,
       nicht der Kaufpreis. Fehlt ein Satz, gilt er als null; das ist
       keine Erfindung, sondern die Angabe, die vorliegt. */
    var nk = ['makler_p', 'notar_p', 'gba_p', 'gest_p'].reduce(function (s, id) {
      return s + (zahl(F[id]) || 0);
    }, 0);
    var gesamt = kp * (1 + nk / 100);
    var d1 = Math.round(gesamt - ek);
    if (d1 <= 0) return;            /* voll aus Eigenkapital - kein Darlehen */
    F.d1 = String(d1);
    _rf.quelle = _rf.quelle || {};
    _rf.quelle.d1 = 'abgeleitet aus Kaufpreis, Nebenkosten und Eigenkapital';
  }

  /* ═══════════════════════════════════════════════════════════════════
     v1376 (C7) · DIE WIDERSPRUCHSFRAGE
     ═══════════════════════════════════════════════════════════════════
     Sie stellt IMMER nur einen Widerspruch auf einmal. Zwei Fragen mit je
     zwei Knoepfen nebeneinander waeren vier Knoepfe, von denen zwei zur
     falschen Zahl gehoeren — und "ja" waere nicht mehr eindeutig.

     Gefragt wird, nachdem der Abruf seine Blase geschrieben hat: der
     Nutzer sieht erst, was gefunden wurde, dann die Frage dazu. */

  /* Fuer die Anzeige: Lagen sind Zahlen im Feld, aber Woerter im Text. */
  function _rfKonfliktWert(id, wert) {
    if (id === 'makrolage' || id === 'mikrolage') {
      var w = _lageWort(wert);
      if (w && w !== '–') return w;
    }
    return String(wert);
  }

  /* ═══ v1376b (C7) · Die Antwort auf einen Widerspruch ════════════════
     GEMESSEN am ersten Anlauf: der Einbau sass zu tief. "Nein, bleib bei
     meiner Angabe" erreichte ihn nie - der Satz wurde vorher schon als
     Antwort auf die laufende Frage gedeutet, und der Widerspruch blieb
     offen stehen. Er SAH richtig aus, weil der Wert ohnehin der alte war.

     Deshalb steht die Pruefung jetzt ganz vorn, gleich hinter der
     Adress-Rueckfrage. Aber nur fuer EINDEUTIGE Saetze:

     `auchUnklar = false` (frueher Weg): nur wenn der Satz sagt, WELCHER
     Wert gilt. Sonst faellt er durch und bleibt eine normale Antwort.
     `auchUnklar = true` (nach einem "ja"): dann wird nachgefragt, statt
     zu raten.

     EINE NACKTE ZAHL ENTSCHEIDET NICHT. Wer auf die Frage nach dem
     Kaufpreis "215000" sagt, beantwortet die Frage - nicht den
     Widerspruch. Erst "215000 stimmt" oder "nimm 215000" ist eine
     Entscheidung. */
  function _rfKonfliktAntwort(text, auchUnklar) {
    if (!_rf || !_rf.konfliktOffen) return false;
    var kf = _rf.konfliktOffen;
    var tk = _de(text);
    var zahlNeu = _rfZahl(kf.neu), zahlAlt = _rfZahl(kf.alt);

    /* Nur mit einem Wort, das die Zahl als Entscheidung ausweist. */
    var mitWort = /stimmt|gilt|nimm|nehmen|passt|richtig|genau|bleibt|es sind|sind es/.test(tk);
    var gz = mitWort ? _rfZahl((String(text).match(/-?[\d.]+(?:,\d+)?/) || [])[0]) : null;

    var willNeu = /amtlich|boris|abgerufen|abruf|offiziell|neuen? wert|uebernimm|ubernimm|indikation|recherche|gutachter/.test(tk) ||
                  (gz != null && zahlNeu != null && Math.abs(gz - zahlNeu) < 0.005);
    var willAlt = /meine|meiner|bleib|behalt|behalte|dabei bleiben|eigenen? wert|hab ich gesagt|stimmt so|richtig so/.test(tk) ||
                  (gz != null && zahlAlt != null && Math.abs(gz - zahlAlt) < 0.005);

    if (willNeu && !willAlt) { _rfBlase('ich', escH(text)); _rfAktionKlick('knf_neu'); return true; }
    if (willAlt && !willNeu) { _rfBlase('ich', escH(text)); _rfAktionKlick('knf_alt'); return true; }
    if (!auchUnklar) return false;   /* kein Konfliktsatz - normal weiter */

    /* Unklar: nachfragen statt raten. Eine falsch uebernommene Zahl
       rechnet still weiter; eine Rueckfrage kostet einen Satz. */
    _rfBlase('ich', escH(text));
    _rfBlase('co', 'Welcher Wert soll gelten — <b>' + escH(_rfKonfliktWert(kf.id, kf.alt)) +
      '</b> (deine Angabe) oder <b>' + escH(_rfKonfliktWert(kf.id, kf.neu)) +
      '</b> (' + escH(kf.quelleNeu) + ')? Sag die Zahl mit einem "stimmt" dahinter ' +
      'oder tipp auf einen der Knöpfe.');
    if (_fs.an && _fs.stream) _fsHoeren(true);
    return true;
  }

  function _rfKonfliktZeigen() {

    if (!_rf || !_rf.konflikte || !_rf.konflikte.length) return false;
    if (_rf.konfliktOffen) return true;          /* einer reicht */
    var k = _rf.konflikte.shift();
    _rf.konfliktOffen = k;

    var name = _rfFeldName(k.id) || k.id;
    _rfBlase('co',
      '<b>Da widersprechen sich zwei Angaben.</b>' +
      '<div class="vi-rf-knf">' +
        '<div class="vi-rf-knf-z"><span>' + escH(name) + ' — von dir</span>' +
          '<b>' + escH(_rfKonfliktWert(k.id, k.alt)) + '</b>' +
          '<i>' + escH(k.quelleAlt) + '</i></div>' +
        '<div class="vi-rf-knf-z"><span>' + escH(name) + ' — abgerufen</span>' +
          '<b>' + escH(_rfKonfliktWert(k.id, k.neu)) + '</b>' +
          '<i>' + escH(k.quelleNeu) + '</i></div>' +
      '</div>' +
      '<div class="vi-rf-zaehler">Ich rechne mit dem, den du wählst — und die Herkunft ' +
        'steht danach in der Übersicht.</div>');

    _rfAktion('knf_neu', 'Der abgerufene Wert ersetzt deine Angabe. Die Herkunft wird mitgefuehrt.',
              _rfKonfliktWert(k.id, k.neu) + ' übernehmen');
    _rfAktion('knf_alt', 'Deine Angabe bleibt stehen. Der abgerufene Wert wird verworfen.',
              'Bei ' + _rfKonfliktWert(k.id, k.alt) + ' bleiben');
    return true;
  }

  /* ── Die Angebote zu einer Frage ──────────────────────────────────

     v1291: Sie erscheinen nicht mehr IN der Frageblase, sondern in der
     Aktionsleiste unten. Was hier passiert, ist deshalb nur noch
     anmelden — das Zeichnen macht `_rfDranZeichnen`. */
  function _rfAbrufAngebot(eintrag) {
    if (!eintrag || !_rf) return '';
    if (!eintrag.abruf) return '';
    if (_rf.abrufGetan && _rf.abrufGetan[eintrag.abruf]) return '';
    if (eintrag.abruf === 'brw') {
      if (!_rfBrwMoeglich()) return '';
      _rfAktion('brw', 'Amtlich aus BORIS, mit Stichtag und Zone — kostet nichts.',
                'Bodenrichtwert holen');
      _rf.abrufOffen = 'brw';
      return '';
    }
    if (eintrag.abruf === 'lage') {
      if (_rf.markt) {
        _rfAktion('lage', 'Aus der Marktpreisindikation liegen Makro- und Mikrolage vor.',
                  'Lagewerte übernehmen');
      } else if (_rfLageMoeglich()) {
        /* v1609 · Hier stand "... Wertsteigerung und Entwicklung". Die
           Entwicklungsmoeglichkeiten kann keine Marktabfrage liefern:
           sie fragen, ob sich am OBJEKT etwas machen laesst - Dachausbau,
           Teilung, Nachverdichtung. Das steht in keiner Statistik.
           Versprochen wird jetzt, was wirklich kommt. */
        _rfAktion('lage', 'Ich recherchiere Makrolage, Mikrolage, Bevölkerungsentwicklung, ' +
                  'Nachfrage und Wertsteigerung — mit Quellenangabe. ' +
                  'Die Entwicklungsmöglichkeiten bleiben deine Einschätzung.',
                  'Lage recherchieren');
      } else return '';
      _rf.abrufOffen = 'lage';
      return '';
    }
    return '';
  }

  /* ═══ v1310 · Die Vertiefung dort anbieten, wo sie hilft ════════════════
     Marcels Befund vom 11.09.2026: „Ist mir ganz klar aufgefallen bei
     Bevölkerungsentwicklungen. Ich hatte erst eine Marktbewertung
     abgerufen. Dort könnte er auch fragen nach einer erweiterten
     Marktbewertung, so die abzurufen. Und dort haben wir doch die ganzen
     Felder. Die kannst du dann ja automatisch ausfüllen."

     Das Angebot zur Vertiefung gab es schon — aber erst NACH Etappe 4
     (`_rfMarktStufe2Faellig`). Die Entwicklungsfrage steht MITTEN in
     Etappe 4. Wer sie beantwortet, hat vier Felder von Hand ausgefüllt,
     die zwei Fragen später von selbst gekommen wären.

     Das Angebot gehört an die Frage, deren Arbeit es abnimmt. Angeboten
     wird nur, wenn Stufe 1 schon lief (sonst wäre es ein anderer Kauf),
     Stufe 2 noch nicht, und Kontingent da ist. */
  /* ═══════════════════════════════════════════════════════════════════
     v1324 · DIE ORT-FRAGE WARTET AUF DIE MARKTBEWERTUNG
     ═══════════════════════════════════════════════════════════════════
     Marcels Befund (Bilder „fehler 3" und „fehler 4"): er wird nach
     Bevölkerung, Nachfrage, Wertsteigerung und Entwicklung gefragt, tippt
     sich durch vier Auswahlreihen — und DANACH kommt die erweiterte
     Marktpreisindikation und bringt genau diese Werte mit. Auf Bild 4 ist
     es zu sehen: „Markt & Potenzial  stabil · stark · niedrig · eine…"
     steht gefüllt da, darunter erscheint die Indikation mit Makrolage
     „Durchschnittlich", Mikrolage „Sehr gut", Preistrend „+4,3 % p.a.".

     Seine Vorgabe: „Es muss halt so sein, dass die erweiterte
     Marktpreisindikation alle Werte, die dafür brauchen, am Anfang
     abgefragt werden, dass man dann erst die erweiterte
     Marktwertindikation abruft, diese Werte bekommt und dann auf
     Grundlage dessen diese Werte hier ausfüllt."

     GENAU DAS GEHT JETZT — und es geht ohne neue Abfragen, weil die
     Reihenfolge schon stimmt: Fläche, Baujahr, Zustand, Energieausweis,
     Bodenrichtwert und Lagebewertung stehen nach Etappe 3 alle. Die
     Ort-Frage ist Frage 11 in Etappe 4. Wenn wir sie erreichen, ist die
     Indikation abrufbereit — sie wurde nur bis zum ENDE der Etappe
     zurückgestellt, und das ist eine Frage zu spät.

     Ist eine Indikation vorgemerkt, wird sie deshalb HIER gestartet und
     die Frage so lange zurückgestellt. Kommt sie an, füllt
     `_rfMarktInsFormular` die vier Felder, und gefragt wird nur noch,
     was sie nicht beantwortet hat.

     OHNE VORMERKUNG ändert sich nichts: wer keine Indikation will, wird
     gefragt wie bisher. */
  function _rfOrtBrauchtMarkt(eintrag) {
    if (!_rf || !eintrag || !eintrag.ids) return false;
    if (_rf.ortWartet) return false;              /* laeuft schon */
    if (_rf.markt2) return false;                 /* Stufe 2 ist schon da */
    var ENTW = ['ds2_bevoelkerung', 'ds2_nachfrage', 'ds2_wertsteigerung', 'ds2_entwicklung'];
    if (!eintrag.ids.some(function (id) { return ENTW.indexOf(id) >= 0; })) return false;
    /* Vorgemerkt heisst: der Nutzer hat die erweiterte gewollt und sie
       wurde auf spaeter geschoben. Genau dieses Spaeter ist jetzt. */
    return !!(_rf.marktGewollt && _rf.marktStufe >= 2 && !_rf.marktPlusGetan);
  }

  /* Die vier Werte aus einer fertigen Marktbewertung ins Gespraech
     uebernehmen. Gibt die Zahl der gesetzten Felder zurueck.

     ÜBERSCHRIEBEN WIRD NICHTS, was der Nutzer selbst gesagt hat - aber
     eine blosse Vorbelegung im Formular zaehlt hier nicht als Angabe:
     die Indikation ist gemessen, die Vorbelegung geraten. */
  function _rfMarktInsFormular(M) {
    if (!_rf || !M) return 0;
    var gesetzt = [];
    function stufeLage(sc) {
      if (sc == null) return null;
      var s = sc > 10 ? sc / 10 : sc;
      return s >= 8 ? 'sehr_gut' : s >= 6 ? 'gut' : s >= 4 ? 'durchschnittlich' : s >= 2 ? 'schwach' : 'sehr_schwach';
    }
    function stufeWert(p) {
      if (p == null) return null;
      return p >= 3 ? 'sehr_hoch' : p >= 2 ? 'hoch' : p >= 1 ? 'mittel' : p > 0 ? 'niedrig' : 'keines';
    }
    function stufeBev(p) {
      if (p == null) return null;
      return p >= 1 ? 'stark_wachsend' : p >= 0.3 ? 'wachsend' : p >= -0.3 ? 'stabil'
           : p >= -1 ? 'leicht_fallend' : 'stark_fallend';
    }
    function stufeNachfrage(tage) {
      if (tage == null) return null;
      return tage <= 30 ? 'sehr_stark' : tage <= 60 ? 'stark' : tage <= 120 ? 'mittel'
           : tage <= 200 ? 'schwach' : 'sehr_schwach';
    }
    function setz(id, wert, woher) {
      if (!wert) return;
      if (!_rfMarktErlaubt(id)) return;   /* v3740 · Import-Regel v3236 */
      var da = _rf.data.fields[id];
      if (da != null && String(da).trim() !== '') return;   /* selbst gesagt gewinnt */
      _rf.data.fields[id] = wert;
      if (!_rf.quelle) _rf.quelle = {};
      _rf.quelle[id] = woher;
      gesetzt.push(id);
    }
    setz('makrolage', stufeLage(M.makroRaw != null ? M.makroRaw : M.makro), 'erweiterte Marktpreisindikation');
    setz('mikrolage', stufeLage(M.microRaw != null ? M.microRaw : M.mikro), 'erweiterte Marktpreisindikation');
    setz('ds2_wertsteigerung', stufeWert(M.trendRaw), 'erweiterte Marktpreisindikation');
    setz('ds2_bevoelkerung', stufeBev(M.bevRaw), 'amtliche Bevoelkerungsstatistik');
    setz('ds2_nachfrage', stufeNachfrage(M.tageRaw), 'Angebotsdauer im Umkreis');

    /* ═══ v1609 · ZWEI WEITERE, DIE DIE INDIKATION SCHON MITBRINGT ══════
       Marcel: "Die Sachen kannst du aber ja aus der Schnittstelle
       herauslesen. Die werden ja vom Marktbericht quasi zurueckgegeben.
       Also koenntest du die automatisch befuellen."

       Stimmt - und zwei blieben liegen, obwohl die Zahlen da waren:

       MARKTMIETE: M.mietSqm ist der Median der Angebotsmieten je m2.
       _rfScore2 hat ihn bisher nur INTERN als Rueckfall benutzt; das
       FELD blieb leer, also fehlte er im gespeicherten Objekt und in
       jeder spaeteren Rechnung. Jetzt steht er im Feld.

       MARKTFAKTOR: der marktuebliche Kaufpreisfaktor. Er ist keine
       eigene Auskunft der Schnittstelle, sondern faellt aus zwei
       Zahlen, die sie liefert - Angebotspreis je m2 geteilt durch die
       Jahresmiete je m2. Genau das rechnet auch der Score, wenn er
       "Faktor vs. Markt" vergleicht. Abgeleitet, nicht erfunden: die
       Herkunft steht am Feld.

       BEIDE NUR, WENN BEIDE ZAHLEN DA SIND. Ein Faktor aus einem
       geschaetzten Nenner waere eine erfundene Zahl mit Nachkommastelle. */
    if (M.mietSqm != null && M.mietSqm > 0) {
      setz('ds2_marktmiete', String(Math.round(M.mietSqm * 100) / 100),
           'Median der Angebotsmieten im Umkreis');
      if (M.sqm != null && M.sqm > 0) {
        setz('ds2_marktfaktor', String(Math.round((M.sqm / (M.mietSqm * 12)) * 10) / 10),
             'abgeleitet: Angebotspreis je m² zu Jahresmiete je m²');
      }
    }
    if (gesetzt.length) _rfStandZeichnen();
    return gesetzt.length;
  }

  function _rfVertiefungHier(eintrag) {
    if (!_rf || !eintrag || !eintrag.ids) return;
    if (_rf.markt2 || _rf.marktPlusGefragt || _rf.marktPlusHier) return;
    if (!_rf.markt) return;                      /* Stufe 1 lief noch nicht */
    var ENTW = ['ds2_bevoelkerung', 'ds2_nachfrage', 'ds2_wertsteigerung', 'ds2_entwicklung'];
    var trifft = eintrag.ids.some(function (id) { return ENTW.indexOf(id) >= 0; });
    if (!trifft) return;
    var kg = _rfKontingent();
    if (!kg || !kg.mpi_plus) return;
    /* v1609 · HIER FEHLTE DIE PRUEFUNG. Angeboten - und damit abgerechnet -
       wurde die erweiterte Stufe, sobald eine Entwicklungsfrage kam. Ob
       ihre Eingaben ueberhaupt vorlagen, hat niemand gefragt. Marcels
       Befund: "Der hatte aber glaube ich noch gar nicht alle Werte fuer
       die erweiterte Marktpreisindikation."

       _rfMarkt2Bereit() verlangt Ort, Wohnflaeche, Baujahr UND die
       beiden, die den Unterschied zur einfachen Stufe ausmachen:
       Zustand und Bodenrichtwert. Ohne sie rechnet die erweiterte Stufe
       auf derselben Grundlage wie die einfache - der Kunde zahlt eine
       Differenz fuer nichts.

       Das Angebot faellt nicht weg, es kommt nur spaeter: beide Wege
       werden nach jeder Uebernahme erneut geprueft. */
    if (!_rfMarkt2Bereit()) return;
    _rf.marktPlusHier = 1;
    _rfAktion('markt2',
      'Sie liefert Bevölkerung, Nachfrage, Wertsteigerung und die amtliche Lage mit — ' +
      'du musst sie dann nicht schätzen. Die erste Stufe ist schon bezahlt, es kostet die Differenz.',
      'Erweiterte Marktpreisindikation holen', { frei: kg.mpi_plus, stufe: 2 });
    _rf.abrufOffen = 'markt2';
  }

  function _rfBrwMoeglich() {
    try {
      var plz = _rfFeld('plz');
      if (!plz || !/^\d{5}$/.test(String(plz).trim())) return false;
      var B = window.DealPilotBrw;
      if (!B || typeof B.borisHolen !== 'function') return false;
      if (typeof B.verfuegbarFuerPlz === 'function' && !B.verfuegbarFuerPlz(String(plz).trim())) return false;
      return true;
    } catch (e) { return false; }
  }

  function _rfLageMoeglich() {
    var plz = _rfFeld('plz'), ort = _rfFeld('ort');
    return !!(plz || ort);
  }

  /* ═══════════════════════════════════════════════════════════════════
     v1291 · DIE LAGE RECHERCHIEREN — sechs Dimensionen auf einmal
     ═══════════════════════════════════════════════════════════════════
     Marcels Wunsch: „er soll auch micro und makrolage einzeln abrufen
     können … vielleicht auch Bevölkerungsentwicklung. Das kann er
     einerseits über unsere Schnittstelle Marktbewertung machen, aber auch
     über KI aus dem Netz."

     BEIDES GIBT ES SCHON, und sie ergaenzen sich:

       Marktpreisindikation   Makro und Mikro als SCORE (0-100), aus
                              Marktdaten gerechnet. Kostet ein Kontingent.
       /ai/lage               SECHS Dimensionen mit Quelle und Begruendung,
                              recherchiert. Kostet einen KI-Aufruf.

     `/ai/lage` liefert genau die Enum-Werte, die unsere Felder fuehren —
     im Browser Feld fuer Feld gegengeprueft, alle sechs stimmen ueberein:

       makro          -> makrolage           sehr_gut … sehr_schwach
       mikro          -> mikrolage           sehr_gut … sehr_schwach
       bevoelkerung   -> ds2_bevoelkerung    stark_wachsend … stark_fallend
       nachfrage      -> ds2_nachfrage       sehr_stark … sehr_schwach
       wertsteigerung -> ds2_wertsteigerung  sehr_hoch … keines
       entwicklung    -> ds2_entwicklung     mehrere … keine

     Das sind SECHS Felder des Deal Score 2 aus einem Aufruf — und mit
     Quellenangabe, also mit einer Herkunft, die den Namen verdient.

     WAS NICHT UEBERSCHRIEBEN WIRD: was der Nutzer selbst gesagt hat.
     `_rfSetzen` laesst bestehende Werte stehen; die Recherche fuellt nur
     Luecken. Wer die Lage selbst einschaetzt, behaelt seine Einschaetzung. */
  var LAGE_ZIEL = {
    makro: 'makrolage', mikro: 'mikrolage', bevoelkerung: 'ds2_bevoelkerung',
    nachfrage: 'ds2_nachfrage', wertsteigerung: 'ds2_wertsteigerung',
    entwicklung: 'ds2_entwicklung'
  };
  var LAGE_NAME = {
    makro: 'Makrolage', mikro: 'Mikrolage', bevoelkerung: 'Bevölkerung',
    nachfrage: 'Nachfrage', wertsteigerung: 'Wertsteigerung', entwicklung: 'Entwicklung'
  };

  function _rfLageRecherche() {
    if (!_rf) return;
    if (!_rf.abrufGetan) _rf.abrufGetan = {};
    _rf.abrufGetan.lage = 1;
    _rf.abrufOffen = null;
    /* Liegen die Werte schon aus der Marktpreisindikation vor, wird nichts
       nachgeholt — zwei Quellen fuer dieselbe Zahl ist eine zu viel. */
    if (_rf.markt) return _rfLageUebernehmen();

    var adr = [ _rfFeld('str'), _rfFeld('hnr') ].filter(Boolean).join(' ');
    var ortT = [ _rfFeld('plz'), _rfFeld('ort') ].filter(Boolean).join(' ');
    _rfBlase('co', '<span style="opacity:.75">Ich sehe mir die Lage an — Region, Stadtteil, ' +
      'Bevölkerung, Nachfrage. Das dauert einen Moment.</span>');
    _rfMelden('', true);
    return Auth.apiCall('/ai/lage', {
      method: 'POST', timeout: 150000,
      body: {
        adresse: [adr, ortT].filter(Boolean).join(', '),
        str: _rfFeld('str') || '', hnr: _rfFeld('hnr') || '',
        plz: _rfFeld('plz') || '', ort: _rfFeld('ort') || '',
        kaufpreis: _rfNum(_rfFeld('kp')),
        wohnflaeche: _rfNum(_rfFeld('wfl')),
        nettokaltmiete: _rfNum(_rfFeld('nkm'))
      }
    }).then(function (r) {
      _rfDenkt(false);
      if (!r || !r.success) throw new Error((r && r.error) || 'Keine Daten zurückgekommen');
      _rf.lage = r;
      var Q = 'Lage-Recherche';
      var zeilen = [], quellen = [], gesetzt = [];
      Object.keys(LAGE_ZIEL).forEach(function (k) {
        var d = r[k];
        if (!d || !d.value) return;
        var feld = LAGE_ZIEL[k];
        var wort = _optionText(feld, d.value) || d.label || d.value;
        zeilen.push(_zeile(LAGE_NAME[k], wort,
                    (d.score != null && d.score >= 70) ? 'gut' : ((d.score != null && d.score < 40) ? 'schlecht' : '')));
        if (_rfSetzen(feld, d.value, Q + (d.source && d.source.label ? ' · ' + d.source.label : ''), { konflikt: true })) gesetzt.push(LAGE_NAME[k]);
        if (d.source && d.source.label && quellen.indexOf(d.source.label) < 0) quellen.push(d.source.label);
      });
      if (!zeilen.length) throw new Error('Die Recherche kam ohne verwertbare Angaben zurück');
      /* Die Begruendungen: kurz, aber DA. Wer eine Lagebewertung
         uebernimmt, soll lesen koennen, worauf sie beruht. */
      var texte = Object.keys(LAGE_ZIEL).map(function (k) {
        var d = r[k];
        if (!d || !d.text) return '';
        return '<div class="vi-lg-t"><b>' + escH(LAGE_NAME[k]) + '</b> ' + escH(String(d.text).slice(0, 260)) + '</div>';
      }).filter(Boolean).join('');
      _rfBlase('co', '<b>Die Lage-Recherche ist da.</b>' +
        '<div class="vi-sc"><div class="vi-sc-kopf"><span class="vi-sc-titel">Lage · recherchiert</span></div>' +
        '<div class="vi-sc-gitter">' + zeilen.join('') + '</div>' +
        (texte ? '<details class="vi-sc-mehr"><summary>Woran das liegt</summary>' + texte + '</details>' : '') +
        (gesetzt.length
          ? '<div class="vi-sc-annahmen"><b>Übernommen:</b> ' + escH(gesetzt.join(', ')) +
            (quellen.length ? ' · <b>Quellen:</b> ' + escH(quellen.slice(0, 4).join(', ')) : '') +
            '</div>'
          : '<div class="vi-sc-annahmen">Deine eigenen Angaben bleiben stehen — ich habe nur ergänzt, was fehlte.</div>') +
        '</div>');
      _rfStandZeichnen();
      /* v1376 (C7): Die Zeile darueber sagt "Deine eigenen Angaben bleiben
         stehen". Das stimmt - aber es verschweigt, WO sie der Recherche
         widersprechen. Genau das wird jetzt gefragt. */
      _rfKonfliktZeigen();
      _rfLageWeiter();

    }).catch(function (err) {
      _rfDenkt(false);
      var m = (err && err.data && err.data.error) || (err && err.message) || '';
      try { console.warn('[voice] Lage-Recherche:', m, err); } catch (e) {}
      _rfBlase('co', 'Die Lage-Recherche hat nicht geklappt' +
        (m ? ' (' + escH(String(m).slice(0, 100)) + ')' : '') +
        ' — sag mir einfach, wie du die Lage einschätzt.');
      if (_fs.an && _fs.stream) _fsHoeren(true);
    });
  }

  /* Der Klartext einer Auswahl — aus dem <select>, nicht aus einer
     zweiten Liste. */
  function _optionText(feldId, wert) {
    try {
      var el = document.getElementById(feldId);
      if (!el || el.tagName !== 'SELECT') return null;
      for (var i = 0; i < el.options.length; i++) {
        if (String(el.options[i].value) === String(wert)) return String(el.options[i].text).trim();
      }
    } catch (e) {}
    return null;
  }

  /* Ist die Frage damit beantwortet, geht es weiter. */
  function _rfLageWeiter() {
    try {
      var e = _rf.offen[_rf.i];
      if (e && !_rfFehlt(e, _rf.data.fields)) {
        _rfBlase('co', '<span style="opacity:.7">Damit habe ich die Lage — weiter.</span>');
        return setTimeout(_rfWeiter, 500);
      }
    } catch (ex) {}
    if (_fs.an && _fs.stream) _fsHoeren(true);
  }
  function _rfBrwHolen() {
    /* v2374 · mit Hausnummer - ohne sie traf die Geokodierung „Fürth" im Saarland (bodenrichtwert.js) */
    var adr = { plz: _rfFeld('plz'), ort: _rfFeld('ort'), str: _rfFeld('str'), hnr: _rfFeld('hnr') };
    _rfMelden('', true);
    return Promise.resolve(window.DealPilotBrw.borisHolen(adr)).then(function (r) {
      _rfDenkt(false);
      /* v2370 · Gebuehrenpflichtig: der Wert existiert, der Ausschuss gibt ihn nur
         gegen Gebuehr heraus - Link zum Portal statt "nichts geliefert". */
      if (r && r.grund === 'gebuehr') {
        _rfBlase('co', 'Der Bodenrichtwert liegt vor' + (r.zone ? ' (Zone ' + escH(String(r.zone)) + ')' : '') +
          ', wird hier aber <b>nur gegen Gebühr</b> herausgegeben. ' +
          '<a href="' + escH(r.link) + '" target="_blank" rel="noopener">Dort abrufen →</a> — ' +
          'sag mir den Wert, wenn du ihn hast, sonst überspringen wir ihn.');
        if (_fs.an && _fs.stream) _fsHoeren(true);
        return;
      }
      if (!r || !r.ok) {
        _rfBlase('co', 'Der amtliche Abruf hat nichts geliefert' +
          (r && r.fehler ? ' (' + escH(r.fehler) + ')' : '') +
          ' — sag mir den Bodenrichtwert, wenn du ihn kennst, sonst überspringen wir ihn.');
        if (_fs.an && _fs.stream) _fsHoeren(true);
        return;
      }
      /* v1308: Ohne Straße traf der Abruf das Ortszentrum — das gehört in
         die Herkunft, sonst sieht die Zahl später aus wie ein Wert zur
         genauen Anschrift. */
      var herkunft = 'BORIS' + (r.stichtag ? ' ' + r.stichtag : '') + (r.zone ? ' · Zone ' + r.zone : '') +
                     ((_rf && _rf.zentrum) ? ' · Ortszentrum (Näherung)' : '');
      _rfSetzen('brw', String(r.wert).replace('.', ','), herkunft, { konflikt: true });
      _rfBlase('co', '<b>' + escH(Number(r.wert).toLocaleString('de-DE')) + ' €/m²</b> — amtlicher Bodenrichtwert. ' +   /* v2395: Tausenderpunkt */
        '<span style="opacity:.7">' + escH(herkunft) + '</span>' +
        '<div class="vi-rf-zaehler">Herkunft steht in der Übersicht — nicht „Sprachaufzeichnung".</div>');
      _rfStandZeichnen();
      /* v1376 (C7): Widerspricht der amtliche Wert dem gesagten, wird
         gefragt - und die Frage tritt an die Stelle der Rueckkehr. */
      if (!_rfKonfliktZeigen()) _rfFrageNochmal();     /* v1306 */
      if (_fs.an && _fs.stream) _fsHoeren(true);

    }).catch(function (e) {
      _rfDenkt(false);
      _rfBlase('co', 'Der Abruf ist fehlgeschlagen — sag mir den Bodenrichtwert einfach selbst.');
      if (_fs.an && _fs.stream) _fsHoeren(true);
    });
  }

  /* ═══ v1306 · Nach einem Abruf steht die Frage wieder da ════════════════
     Marcels Vorgabe (design/mockups/fragen.png): „die Frage vom Co-Piloten
     danach, die muss darunter gestellt werden."

     Im Bild hat „Hol den Bodenrichtwert" sauber funktioniert — der Wert
     kam, 90 €/m² aus BORIS. Danach stand aber nur noch der Wert da. Die
     Frage („Was weisst du zum Grundstueck?") war nach oben weggerutscht,
     und was als Naechstes zu tun ist, stand nur klein in der Leiste.

     Ein Abruf beantwortet EINEN Teil der Frage. Solange andere Felder
     desselben Blocks offen sind, gehoert die Frage wieder hin — mit den
     Pillen, die zeigen, was jetzt noch fehlt.

     Steht nichts mehr offen, wird NICHT wiederholt: dann ist der Block
     fertig, und die Frage noch einmal zu stellen waere eine Aufforderung
     zu etwas, das es nicht mehr gibt. */
  /* Genau EINE Blase trägt die Hervorhebung — die Frage, die gerade gilt.
     Die vorige verliert sie, sonst leuchtet nach zehn Fragen der halbe
     Verlauf und die Auszeichnung sagt nichts mehr. */
  /** v1619 · Die laufende Frage oben festhalten.
   *
   *  Sie steht bewusst ZWEIMAL da: als Blase im Verlauf (dort gehoert sie
   *  hin, der Verlauf soll vollstaendig sein) und fest oben. Doppelt ist
   *  hier richtig - die Blase ist die Chronik, dieser Streifen ist die
   *  Aufgabe. Wer sich etwas erklaeren laesst, verliert die Aufgabe sonst
   *  aus dem Bild. */
  function _rfFrageAnheften(e) {
    var host = $('vi-rf-frage');
    if (!host) return;
    /* v2050a - `_rfFrageAnheften(null)` raeumt nur ab. Der Merker
       unten darf hier nicht gesetzt werden: abgeraeumt ist nicht
       dasselbe wie gefragt. */
    if (!e || !e.frage) { host.style.display = 'none'; host.innerHTML = '';
      _rfStreifenAugeAus();   /* v2051 - kein Auge auf einer Frage, die es nicht mehr gibt */
      return; }
    /* ═══ v2050a · AB HIER WURDE GEFRAGT ════════════════════════════
       Der Merker sitzt hier, weil das die GEMEINSAME Stelle beider
       Frage-Blasen ist - `_rfFrage` und `_rfFrageNochmal` rufen beide
       direkt davor. An einer der beiden haette er die andere
       verfehlt. Gelesen wird er in `_rfModusSetzen`. */
    if (_rf) _rf.gefragt = 1;
    host.innerHTML =
      /* v2049 - nur der Fragetext. `_rfAntwortHilfe(e)` stand hier UND
         in der Blase (Z. 9176, dort zusammen mit `_rfPillen` und
         `_rfSkalen`). Dieser Streifen ist die AUFGABE in einem Satz;
         die Hilfe gehoert dorthin, wo auch die Pillen stehen. */
      '<div class="vi-rf-frage-txt">' + escH(e.frage) + '</div>';
    host.style.display = '';
  }

  /* ═══ v2051 · DER STREIFEN ERSCHEINT ERST, WENN DIE FRAGE WEG IST ══

     GEMESSEN im Bild nach v2050a: die Frage stand zweimal - oben im
     festen Streifen und darunter als Blase.

     Zwei richtige Forderungen widersprachen sich:
       v1619  die Frage muss bleiben, wenn sie aus dem Bild scrollt
       N60.15 dieselbe Frage zweimal ist eine Kopie zu viel

     Der alte Kommentar hat den Widerspruch gesehen und eine Seite zur
     Regel erklaert („Doppelt ist hier richtig"). Richtig ist es aber
     nur, SOLANGE die eine nicht zu sehen ist - und genau das stand
     nicht da.

     Also wird es gemessen statt entschieden: der Streifen zeigt sich,
     wenn die Frage-Blase NICHT im Bild ist. Kein Schaetzen am
     Scrollstand, sondern ein `IntersectionObserver` mit dem Chat als
     Bezugsrahmen.

     OHNE `IntersectionObserver` bleibt der Streifen dauerhaft stehen -
     also das Verhalten von v1619. Ein fehlendes Messgeraet darf die
     Aufgabe nicht verschwinden lassen; die Doppelung ist das
     harmlosere der beiden Versagen. */
  var _rfStreifenAuge = null;

  function _rfStreifenZeigen(ja) {
    var f = $('vi-rf-frage'); if (!f) return;
    /* Nur anfassen, wenn wirklich etwas drinsteht - sonst macht der
       Beobachter einen leeren Streifen sichtbar. */
    if (ja && f.innerHTML) f.style.display = '';
    else if (!ja) f.style.display = 'none';
  }

  function _rfStreifenAugeAus() {
    try { if (_rfStreifenAuge) _rfStreifenAuge.disconnect(); } catch (e) {}
    _rfStreifenAuge = null;
  }

  function _rfStreifenBeobachten(blase) {
    _rfStreifenAugeAus();
    var chat = $('vi-rf-chat');
    if (!blase || !chat || typeof IntersectionObserver !== 'function') {
      _rfStreifenZeigen(true);   /* Rueckfall: wie v1619 */
      return;
    }
    /* Die Blase ist gerade entstanden und steht unten im Bild -
       deshalb faengt der Streifen versteckt an. Der Beobachter
       korrigiert das beim ersten Lauf ohnehin selbst. */
    _rfStreifenZeigen(false);
    try {
      _rfStreifenAuge = new IntersectionObserver(function (eintraege) {
        var e = eintraege[eintraege.length - 1];
        if (!e) return;
        _rfStreifenZeigen(!e.isIntersecting);
      }, { root: chat, threshold: 0.3 });
      _rfStreifenAuge.observe(blase);
    } catch (ex) { _rfStreifenZeigen(true); }
  }

  function _rfDranBlase(b) {
    try {
      var chat = $('vi-rf-chat');
      if (chat) [].slice.call(chat.querySelectorAll('.vi-rf-dran-blase'))
        .forEach(function (x) { x.classList.remove('vi-rf-dran-blase'); });
      if (b) b.classList.add('vi-rf-dran-blase');
    } catch (e) {}
    /* v2051 - hier, nicht in `_rfFrageAnheften`: das laeuft VOR dem
       `_rfBlase` (Z. 9257 und 8220), die Blase gibt es dort noch gar
       nicht. Diese Stelle kennt beides. */
    _rfStreifenBeobachten(b);
    return b;
  }

  function _rfFrageNochmal() {
    if (!_rf) return;
    var e = _rf.offen[_rf.i];
    if (!e || !e.ids) return;
    var fehlt = e.ids.filter(function (id) {
      var v = _rf.data.fields[id];
      if (v != null && String(v).trim() !== '') return false;
      var el = document.getElementById(id);
      return !(el && String(el.value || '').trim() !== '');
    });
    if (!fehlt.length) return;
    /* v1378 (C2): GEMESSEN beim Umschalten - hier fehlte der Wozu-Satz.
       Der Schalter wirkte, der Knopf zeigte "Lernmodus", die KI-Antworten
       waren laenger - nur an der offenen FRAGE sah man nichts davon. Eine
       Einstellung, deren Wirkung man an der Stelle nicht sieht, an der man
       sie erwartet, gilt als kaputt, auch wenn sie greift. */
    _rfFrageAnheften(e);   /* v1619 · oben festhalten, nicht nur im Verlauf */
    _rfDranBlase(_rfBlase('co', escH(e.frage) + _rfDoppeldeutig(e) +
      (function () {
        if (_rfModus() !== 'lernen') return '';
        var w = _rfWozu(e);
        return w ? '<div class="vi-rf-wozu"><b>Wozu?</b> ' + escH(w) + '</div>' : '';
      })() +
      _rfPillen(e) +
      '<div class="vi-rf-zaehler">Noch offen: ' + escH(_rfFelderNamen(fehlt)) + '</div>'));

    _rfDranZeichnen();
  }

  /* ═══════════════════════════════════════════════════════════════════
     v1288 · DIE MARKTPREISINDIKATION LAEUFT IM HINTERGRUND
     ═══════════════════════════════════════════════════════════════════
     Marcels Kern-Idee: „Vorher aber auch eine Marktpreisindikation, die man
     vorher auswaehlen kann … Je nachdem, welchen Plan man hat, wird das
     angeboten oder auch nicht. Vor allen Dingen auch wenn man da noch
     Kontingent zur Verfuegung hat, wird es einmal abgerufen: wir haben noch
     so und so viel frei."

     DREI REGELN:

     1. GEFRAGT WIRD FRUEH, GESTARTET WIRD NACH DER BASIS. Der Abruf
        braucht Adresse, Flaeche, Baujahr und Kaufpreis — das ist Etappe 1.
        Gefragt wird trotzdem gleich nach der Adresse, damit die Entscheidung
        gefallen ist, bevor es losgeht.

     2. DER ABLAUF WARTET NIE. Der Abruf laeuft neben dem Gespraech.
        Kommt nichts zurueck, merkt es niemand ausser im Protokoll; kommt
        etwas, ist es ein Gewinn mitten im Satz.

     3. OHNE KONTINGENT KEIN ANGEBOT. Wer nichts frei hat, bekommt keinen
        Knopf, der ihn zu einer Bezahlschranke fuehrt — er wird ganz normal
        gefragt. Ein Angebot, das man nicht annehmen kann, ist Werbung. */
  /* ═══════════════════════════════════════════════════════════════════
     v1290 · DIE STUFEN HOLEN SICH ZU IHRER ZEIT
     ═══════════════════════════════════════════════════════════════════
     Marcels Frage: „funktionieren die Abrufe, je nach Plan die
     Marktpreisindikation oder die erweiterte? Je nachdem wie es abgestuft
     ist, müssen bis dahin ja die richtigen Fragen gestellt worden sein."

     GEMESSEN am 10.09.2026, im Container statt im Repo (der Repo-Stand
     fuehrte auf eine falsche Faehrte — `fast` steht dort scheinbar neben
     `overrides`, tatsaechlich schickt der laufende Code es DARIN, und der
     Microservice reicht `overrides` durch):

       Stufe 1  `fast: true`      -> `ai_mode=schnell`, 850 ms.
                Nur Marktwert und Miete samt Spanne. KI-Bericht,
                Preishistorie und Makro-Statistik werden UEBERSPRUNGEN.
       Stufe 2  `wert_stufe: 2`   -> voller Bericht: KI-Text,
                Preishistorie, amtliche Makrolage.

     Die Stufen funktionieren also. ABER Marcels Schluss stimmt trotzdem —
     der volle Bericht liest deutlich mehr aus dem Objekt, und im
     Sprechlauf entsteht das erst spaeter:

       address, property_type, living_area, rooms, build_year   Etappe 1
       purchase_price, monthly_net_rent                         Etappe 1
       condition   (ds2_zustand)                                Etappe 3
       energy_class (ds2_energie)                               Etappe 3
       land_value_manual (brw)                                  Etappe 3
       mikrolage / makrolage / ds2_bevoelkerung / ds2_nachfrage
         / ds2_entwicklung / ds2_wertsteigerung  (assessment)   Etappe 3+4

     Und `condition` faellt ohne Angabe auf **'gepflegt'** zurueck — eine
     stille Annahme, die in einen bezahlten Bericht einfliesst.

     DESHALB: jede Stufe startet dort, wo ihre Angaben stehen.

       Stufe 1  Ende Etappe 1 — sie braucht nicht mehr.
       Stufe 2  Ende Etappe 4 — dann sind Zustand, Energieausweis,
                Bodenrichtwert und die ganze Lagebewertung da.

     Wer Stufe 1 gezogen hat, wird am Ende von Etappe 4 noch einmal
     gefragt: dann ist alles beisammen, und der Server rechnet die
     Vertiefung als DIFFERENZ ab (v1154), nicht als zweiten vollen Abruf. */
  function _rfKontingent() {
    try {
      var A = window.AiCredits;
      if (!A || typeof A.getStatus !== 'function') return null;
      var s = A.getStatus();
      if (!s || !s.arten) return null;
      function rest(k) {
        var a = s.arten[k];
        if (!a) return 0;
        var r = (a.rest != null) ? a.rest : null;
        return (r == null) ? 0 : r;
      }
      return { plan: s.plan || null, mpi: rest('mpi'), mpi_plus: rest('mpi_plus'), wev: rest('wev') };   /* v1862: wev dazu */
    } catch (e) { return null; }
  }

  function _rfMarktAnbieten() {
    if (!_rf || _rf.marktGefragt) return;
    var plz = _rfFeld('plz'), ort = _rfFeld('ort');
    if (!plz && !ort) return;                 /* ohne Adresse kein Abruf */
    var kg = _rfKontingent();
    if (!kg) {
      /* v1293d: Kein Kontingentstand — ein technischer Ausfall, keine
         Plan-Auskunft. Gemessen mit abgelaufenem Token (HTTP 401): der
         Abruf scheiterte einmal, `marktGefragt` wurde gesetzt, und damit
         gab es im GANZEN Dialog kein Angebot mehr — auch nachdem die
         Anmeldung wieder stand.
         Jetzt wird NICHT gemerkt, dass gefragt wurde: einmal wird der
         Stand nachgeladen und danach erneut angeboten. Klappt auch das
         nicht, bleibt es still — eine Fehlermeldung ueber ein Angebot,
         das niemand angefordert hat, ist reine Beunruhigung. */
      if (!_rf.kontingentVersuch) {
        _rf.kontingentVersuch = 1;
        try {
          if (window.AiCredits && typeof window.AiCredits.refresh === 'function') {
            Promise.resolve(window.AiCredits.refresh(true)).then(function () {
              if (_rf && !_rf.marktGefragt) { try { _rfMarktAnbieten(); } catch (e) {} }
            }).catch(function () {});
          }
        } catch (e) {}
      }
      return;                                 /* KEIN marktGefragt = 1 */
    }
    if (!kg.mpi && !kg.mpi_plus) {
      /* Einmal sagen, nicht draengen. Danach laeuft der Dialog normal
         weiter und fragt die Werte, statt sie zu holen. Ein Angebot, das
         man nicht annehmen kann, ist Werbung. */
      if (!_rf.marktGesagt) {
        _rf.marktGesagt = 1;
        _rfBlase('co', '<span style="opacity:.75">Eine Marktpreisindikation ist in deinem Plan gerade nicht frei — ' +
          'ich frage die Werte stattdessen ab. Nachkaufen kannst du sie jederzeit im Marktbericht.</span>');
      }
      _rf.marktGefragt = 1;
      return;
    }
    /* v1862 · Die Stufe ist schon gewählt — sie ist keine Frage mehr.
       v3073: die Stufe ist der Detailgrad des Objekts (js/detailgrad.js).
       Experte: die Wertermittlung nach ImmoWertV am Ende enthält die
       Marktpreisindikation, ein zweiter Abruf vorher kostete doppelt.
       Fortgeschritten: die erweiterte, wie gewählt. Einsteiger: das
       Angebot der Marktpreisindikation (Stufe 1) — ohne „Welche Stufe?". */
    var _z = _rfZiel();
    if (_z >= 3 && kg.wev > 0) {
      _rf.marktGefragt = 1;
      _rfBlase('co', '<span style="opacity:.8">Dein Detailgrad ist <b>Experte</b>: '
        + 'die Wertermittlung nach ImmoWertV hole ich am Ende — mit Marktpreisindikation, '
        + 'Boden-, Ertrags- und Sachwert. Vorher frage ich, was sie braucht.</span>');
      return;
    }
    if (_z >= 2 && kg.mpi_plus > 0) {
      _rf.marktGefragt = 1;
      _rfBlase('co', '<span style="opacity:.8">Dein Detailgrad ist <b>Fortgeschritten</b> — '
        + 'ich hole die <b>erweiterte Marktpreisindikation</b>, sobald Zustand, Energieausweis '
        + 'und Lage stehen.</span>');
      _rfMarktWaehlen(2);
      return;
    }
    _rf.marktGefragt = 1;
    _rf.abrufOffen = 'markt';
    /* v1291: Die Angebote stehen in der Aktionsleiste unten, nicht in der
       Blase — dort wandern sie mit dem Verlauf aus dem Bild.
       v1293: Wurde die Marktbewertung auf der Pre-Flight-Karte MIT
       angehakt, ist sie hier keine Frage mehr, sondern eine Wahl: der
       Nutzer hat sie schon gewollt, offen ist nur noch die Stufe. Und
       laeuft sie hier, faellt sie nach dem Sprechlauf aus — sonst
       kostete sie zweimal. */
    _rfBlase('co', (_mbGewollt
        ? 'Du hast die <b>Marktbewertung</b> mit ausgewählt — ich hole sie hier gleich mit, ' +
          'dann landen ihre Werte in derselben Übersicht wie alles andere. ' +
          (_z >= 2 ? '<b>Welche Stufe?</b>' : 'Zu deinem Detailgrad <b>Einsteiger</b> gehört die <b>Marktpreisindikation</b> (Stufe 1).')
        : 'Für diese Adresse kann ich eine <b>Marktpreisindikation</b> holen — ' +
          'Kaufpreisniveau, <b>Marktmiete</b> und die Lagebewertung. ') +
      ' Sie läuft im Hintergrund; wir machen solange weiter.');
    /* v1306: Die Leistungen heissen, wie sie heissen. „Einfach" und
       „Erweitert" waren Kurzformen fuer die Stufenwahl — auf einem Knopf,
       der neben „Lage recherchieren" steht, sagen sie nichts. Marcels
       Vorgabe: „ich habe zum Beispiel die erweiterte Marktpreisindikation,
       so sollte die auch heissen. Du nennst die nur erweiterte." */
    if (kg.mpi) _rfAktion('markt',
      'Kaufpreisniveau, Marktmiete, Makro- und Mikrolage — läuft gleich im Hintergrund.',
      'Marktpreisindikation', { frei: kg.mpi, stufe: 1 });
    if (kg.mpi_plus && _z >= 2) _rfAktion('markt2',   /* v3073: Einsteiger = Stufe 1, keine Stufenwahl */
      'Zusätzlich Preishistorie, amtliche Makrolage und eine Einordnung im Fließtext. ' +
      'Sie liest auch Zustand, Energieausweis, Bodenrichtwert und deine Lagebewertung — ' +
      'die kommen erst in den nächsten Etappen, deshalb hole ich sie am Ende von Etappe 4.',
      'Erweiterte Marktpreisindikation', { frei: kg.mpi_plus, stufe: 2 });
  }

  function _rfMarktWaehlen(stufe) {
    if (!_rf) return;
    _rf.marktStufe = stufe;
    _rf.marktGewollt = 1;
    var chat = $('vi-rf-chat');
    if (chat) [].slice.call(chat.querySelectorAll('.vi-rf-abruf-btn[data-markt]'))
      .forEach(function (b) { b.disabled = true; });

    /* ═══ v1298 · Die Wahl schliesst BEIDE Angebote ══════════════════════
       Marcels Befund vom 11.09.2026: „mir ist aufgefallen, dass er das
       Modal mit ‚Ich kann das für dich holen, Marktpreisindikation‘ und so
       offen lässt, obwohl ich erweiterte Marktpreisindikation angeklickt
       habe. Und das könnte er dann zuklappen, weil man braucht es ja nicht
       mehr."

       Er hat recht, und die Ursache stand eine Ebene hoeher: beim
       Frageuebergang werden alle Angebote abgeraeumt AUSSER `markt` und
       `markt2` (v1291) — die sollten den ganzen Dialog ueberdauern, weil
       sie nicht zu einer einzelnen Frage gehoeren.

       Richtig ist das, SOLANGE NICHTS GEWAEHLT WURDE. Sobald eine Stufe
       steht, ist die Frage beantwortet; beide Knoepfe daneben sind dann
       nur noch Angebote fuer eine Entscheidung, die schon gefallen ist.
       Die Ausnahme galt zu lange, nicht zu breit. */
    _rfAktionWeg('markt');
    _rfAktionWeg('markt2');
    _rfDranZeichnen();
    if (stufe >= 2) {
      _rfBlase('co', '<span style="opacity:.8">Gemerkt. Die erweiterte hole ich am Ende von ' +
        '<b>Etappe 4</b> — dann kennt sie Zustand, Energieausweis, Bodenrichtwert und deine ' +
        'Lagebewertung. Vorher gerechnet wäre sie schlechter, als sie sein kann.<br>' +
        /* v1119-WMB: Marcel — „Es wird ja ein Marktbericht erzeugt. Dann kann
           man noch sagen: Den Marktbericht hänge ich dir hinten später im
           Objekt an.“ Wer das vorher weiss, sucht ihn nachher nicht. */
        'Den <b>Marktbericht</b> dazu hänge ich dir am Objekt an — du findest ihn ' +
        'später unter den Berichten, auch ohne dass du jetzt etwas tun musst.</span>');
      return;
    }
    /* Stehen Flaeche, Baujahr und Kaufpreis schon, geht es sofort los —
       sonst wartet der Start auf das Ende von Etappe 1. */
    if (_rfMarktBereit()) _rfMarktStarten();
    else _rfBlase('co', '<span style="opacity:.75">Merke ich mir — ich starte sie, sobald ich Fläche, ' +
                        'Baujahr und Kaufpreis habe.</span>');
  }

  function _rfMarktBereit() {
    return !!(_rfFeld('plz') || _rfFeld('ort')) && _rfNum(_rfFeld('wfl')) != null;
  }

  /* ═══════════════════════════════════════════════════════════════════
     v1121-WFRUEH · DIE ERWEITERTE LÄUFT, SOBALD SIE KANN
     ═══════════════════════════════════════════════════════════════════
     Marcels Befund vom 14.09.2026: „ich frage am Anfang die erweiterte
     Marktpreisindikation ab, und dann könnte er den Bericht ja schon
     automatisch nebenbei beziehen. Das macht er dann erst irgendwie am
     Schluss, dass er sagt: ach ja, das dauert jetzt länger. Das kann ja
     schon parallel laufen."

     Er hat recht, und die Ursache ist ein FESTER Zeitpunkt statt einer
     Bedingung: bisher startete Stufe 2 am Ende von Etappe 4, weil dort
     erfahrungsgemäss alles beisammen ist. Wer die Angaben früher nennt —
     im Freitext, aus dem Profil, aus einem gelesenen Marktbericht —,
     wartet trotzdem bis zum Etappenende.

     WARUM NICHT EINFACH SOFORT: die erweiterte Indikation liest Zustand,
     Energieausweis, Bodenrichtwert und die Lagebewertung. Ohne sie
     rechnet sie am Durchschnitt und liefert dasselbe wie die einfache.
     Früher starten heisst deshalb nicht „sofort", sondern „in dem
     Moment, in dem die letzte nötige Angabe steht".

     Geprüft wird nach jeder Übernahme. Fehlt etwas, bleibt es beim
     bisherigen Weg: Ende Etappe 4, dann mit dem, was da ist. */
  function _rfMarkt2Bereit() {
    if (!_rf) return false;
    if (!(_rfFeld('plz') || _rfFeld('ort'))) return false;
    if (_rfNum(_rfFeld('wfl')) == null) return false;
    if (_rfNum(_rfFeld('baujahr')) == null) return false;
    /* Die beiden, die den Unterschied zur einfachen Stufe ausmachen. */
    if (!_rfFeld('ds2_zustand')) return false;
    if (_rfNum(_rfFeld('brw')) == null) return false;
    return true;
  }

  /* Nach jeder Übernahme aufgerufen. Tut nichts, solange etwas fehlt —
     und genau einmal etwas, wenn alles steht. */
  function _rfMarkt2Pruefen() {
    if (!_rf) return;
    if (!_rf.marktGewollt || (_rf.marktStufe || 0) < 2) return;
    if (_rf.markt2 || _rf.marktLaeuft || _rf.marktPlusGetan) return;
    if (!_rfMarkt2Bereit()) return;
    _rf.marktPlusGetan = 1;
    _rfBlase('co', '<span style="opacity:.85">Alles beisammen, was die <b>erweiterte '
      + 'Marktpreisindikation</b> braucht — ich starte sie <b>jetzt</b> statt erst am Ende. '
      + 'Sie rechnet neben deinen Antworten weiter; wenn wir unten ankommen, liegt sie da.</span>');
    _rfMarktStarten(2);
  }

  /* Nach Etappe 4: alles da, was der volle Bericht liest. Wer Stufe 1
     gezogen hat, bekommt hier das Angebot zur Vertiefung — der Server
     rechnet sie als Differenz ab, nicht als zweiten vollen Abruf. */
  function _rfMarktStufe2Faellig() {
    if (!_rf || _rf.marktPlusGetan) return;
    if (_rf.marktStufe >= 2 && _rf.marktGewollt && !_rf.markt2) {
      _rf.marktPlusGetan = 1;
      _rfMarktStarten(2);
      return;
    }
    /* Stufe 1 lief schon: einmal die Vertiefung anbieten. */
    if (_rf.markt && !_rf.markt2 && !_rf.marktPlusGefragt) {
      var kg = _rfKontingent();
      if (!kg || !kg.mpi_plus) return;
      /* v1609 · Auch hier fehlte die Pruefung - und der Satz darunter
         behauptet woertlich "Jetzt haette ich alles beisammen ...
         Zustand, Energieausweis, Bodenrichtwert". Er wurde gesagt, ohne
         dass es jemand nachgesehen hat. Eine Behauptung, die Geld
         kostet, gehoert geprueft, bevor sie faellt. */
      if (!_rfMarkt2Bereit()) return;
      _rf.marktPlusGefragt = 1;
      _rf.abrufOffen = 'markt2';
      _rfBlase('co', 'Jetzt hätte ich alles beisammen für die <b>erweiterte Marktpreisindikation</b> — ' +
        'Zustand, Energieausweis, Bodenrichtwert und deine Lagebewertung. Sie bringt zusätzlich ' +
        'die Preishistorie, die amtliche Makrolage und eine Einordnung im Fließtext.');
      _rfAktion('markt2', 'Die Vertiefung kostet nur die Differenz — die erste Stufe ist schon bezahlt.',
                'Erweiterte holen', { frei: kg.mpi_plus, stufe: 2 });
    }
  }

  function _rfMarktStarten(stufeErzwungen) {
    if (!_rf) return;
    var stufe = stufeErzwungen || _rf.marktStufe || 1;
    if (stufe < 2 && (_rf.marktLaeuft || _rf.markt)) return;
    if (stufe >= 2 && (_rf.marktLaeuft || _rf.markt2)) return;
    if (!_rf.marktGewollt) return;
    _rf.marktLaeuft = stufe;
    var obj = {
      plz: _rfFeld('plz') || '', ort: _rfFeld('ort') || '',
      str: _rfFeld('str') || '', hnr: _rfFeld('hnr') || '',
      objart: _rfFeld('objart') || '', objektart: _rfFeld('objart') || '',
      wfl: _rfNum(_rfFeld('wfl')), zimmer: _rfNum(_rfFeld('zimmer')),
      baujahr: _rfNum(_rfFeld('baujahr')), kp: _rfNum(_rfFeld('kp')),
      nkm: _rfNum(_rfFeld('nkm'))
    };
    /* v1290: Was der VOLLE Bericht zusaetzlich liest, geht nur bei Stufe 2
       mit — bei Stufe 1 wird es ohnehin nicht ausgewertet, und ein Feld,
       das nichts bewirkt, gehoert nicht in den Aufruf. */
    if (stufe >= 2) {
      /* v1325 · DIE AUSSTATTUNG FEHLTE. Marcels Verdacht: "dort haben wir
         ja deutlich mehr Moeglichkeiten, weil wir die Qualitaet und alles
         der Wohnung auch mit uebergeben. Kann das sein, dass du das
         ueberhaupt gar nicht beruecksichtigt hast?" - er hatte recht.

         GEMESSEN: DealPilotObjectMapper im Marktbericht liest neun
         eq_*-Felder (heating, windows, floor_covering, bath, guest_wc,
         store_room, exterior_walls, roof, elevator) und die
         Qualitaetssterne. Der Sprechlauf schickte KEINES davon - die
         Gegenseite konnte sie also gar nicht bekommen.

         Damit lieferte die erweiterte Indikation im Sprechlauf dasselbe
         wie die einfache: ohne Ausstattung rechnet sie am Durchschnitt,
         obwohl die Daten im Formular stehen. */
      ['ds2_zustand', 'ds2_energie', 'brw', 'etage', 'mikrolage', 'makrolage',
       'ds2_bevoelkerung', 'ds2_nachfrage', 'ds2_entwicklung', 'ds2_wertsteigerung',
       'ds2_mietausfall', 'ds2_marktmiete', 'ausst', 'vermstand', 'gsfl', 'mea',
       'eq_heating', 'eq_windows', 'eq_floor', 'eq_bath', 'eq_guest_wc',
       'eq_store_room', 'eq_walls', 'eq_roof', 'eq_elevator',
       'rate_kueche', 'rate_bad', 'rate_boden', 'rate_fenster',
       'qual_kueche', 'qual_bad', 'qual_boden', 'qual_fenster',
       'modernis', 'einheiten', 'balkon_flae', 'garagen', 'stellpl_aussen'
      ].forEach(function (id) {
        var v = _rfFeld(id);
        if (v !== null && v !== undefined && v !== '') obj[id] = v;
      });
    }
    /* v1437 · Was zur Objektart nicht passt, geht nicht mit - dieselbe Tabelle
       wie Fragen und Objekt-Tab (zimmer beim MFH, mea beim Haus ...). */
    try {
      var _oa = window.DealPilotObjektart, _art = String(obj.objart || '').toUpperCase();
      if (_oa && _oa.passt) Object.keys(obj).forEach(function (id) { if (_oa.passt(_art, id) === false) delete obj[id]; });
    } catch (e) {}
    /* v1862 · ab Stufe 2 das ganze Objekt (Formular + Gesagtes), wie die Karte */
    if (stufe >= 2) obj = _rfObjektVoll(obj);
    var koerper = (stufe >= 2) ? { wert_stufe: 2, object: obj } : { fast: true, object: obj };
    try { koerper.external_ref = window._currentObjKey || null; } catch (e) {}
    _rfBlase('co', '<span style="opacity:.75">' +
      (stufe >= 2 ? 'Die erweiterte Marktpreisindikation läuft — sie rechnet länger, weil sie ' +
                    'Preishistorie und Makrolage mitnimmt. '
                  : 'Die Marktpreisindikation läuft — ich melde mich, sobald sie da ist. ') +
      'Weiter im Text:</span>');
    /* Auth.apiCall geht durch den zentralen 401-Handler; nacktes fetch
       wuerde ihn umgehen (FALLEN.md). 90 s statt der 15 s Vorgabe: der
       Marktbericht rechnet, und ein Zeitueberlauf saehe hier aus wie ein
       Fehler, waere aber Ungeduld. */
    Auth.apiCall('/marktbericht/reports/from-dealpilot',
                 { method: 'POST', body: koerper, timeout: (stufe >= 2 ? 180000 : 90000) })
      .then(function (d) { if (_rf) _rfMarktFertig(d, stufe); })
      .catch(function (err) { if (_rf) _rfMarktFehler(err, stufe); });
  }

  function _rfMarktFehler(err, stufe) {
    _rf.marktLaeuft = 0;
    var d = (err && err.data) || {};
    var m = d.message || d.error || (err && err.message) || '';
    try { console.warn('[voice] Marktpreisindikation fehlgeschlagen:', m, err); } catch (e) {}
    var was = (stufe >= 2) ? 'erweiterte Marktpreisindikation' : 'Marktpreisindikation';
    /* Leise. Der Ablauf darf nie auf einen Abruf warten — und er darf auch
       nicht von einem gescheiterten Abruf gestoert werden. Ein fehlendes
       Kontingent wird trotzdem BENANNT: es ist kein Fehler, sondern eine
       Auskunft, und der Nutzer soll wissen, warum nichts kam. */
    if (d.error === 'kein_kontingent') {
      _rfBlase('co', '<span style="opacity:.7">Für die ' + escH(was) + ' ist dein Kontingent ' +
        'aufgebraucht — es wurde nichts abgebucht. Ich frage die Werte stattdessen ab.</span>');
      return;
    }
    _rfBlase('co', '<span style="opacity:.6">Die ' + escH(was) + ' kam nicht durch' +
      (m ? ' (' + escH(String(m).slice(0, 120)) + ')' : '') +
      ' — es wurde nichts abgebucht. Wir machen ohne sie weiter.</span>');
  }

  /* ═══ v1307 · Den Marktbericht LESEN, nicht nur abrufen ═════════════════
     Marcels Vorgabe vom 11.09.2026: „diese Sachen wie Entwicklung, also
     Bevölkerung, Nachfrage, Wertsteigerung, Entwicklungsmöglichkeiten, das
     kriegen wir ja bei der erweiterten Marktpreisindikation ausgewertet im
     Marktbericht. Also du kannst den kompletten Marktbericht dann auch
     auswerten und auch die Sachen übernehmen."

     Bis hierher wurden vier Werte übernommen — Makrolage, Mikrolage,
     Marktmiete, Marktwert. Der Fließtext daneben stand nur in einem
     Aufklapper. Darin steht aber genau das, was drei Etappen später
     GEFRAGT wird: wie sich Bevölkerung, Nachfrage und Preise entwickeln.

     Wer für die erweiterte Stufe bezahlt und dieselbe Frage danach noch
     einmal beantworten muss, hat sie zweimal beantwortet.

     WARUM ALS VORSCHLAG UND NICHT STILL GESETZT: es ist eine Auslegung.
     Ein Bericht sagt „die Einwohnerzahl wächst leicht" — welche der fünf
     Stufen das ist, entscheidet der Leser. Marcels eigene Vorgabe:
     „sollen wir die auch so übernehmen? Und dann kann man das per Sprache
     oder per Text bestätigen." Also fragen, nicht setzen. */
  function _rfBerichtLesen(M, quelle) {
    if (!_rf || !M || !M.text) return;
    if (_rf.berichtGelesen) return;          /* einmal je Lauf */
    _rf.berichtGelesen = 1;

    var FELDER = ['ds2_bevoelkerung', 'ds2_nachfrage', 'ds2_wertsteigerung', 'ds2_entwicklung'];
    /* Nur fragen, was noch offen ist — was der Nutzer schon gesagt hat,
       gewinnt gegen einen Bericht. */
    var offen = FELDER.filter(function (id) {
      var v = _rf.data.fields[id];
      if (v != null && String(v).trim() !== '') return false;
      var el = document.getElementById(id);
      return !(el && String(el.value || '').trim() !== '');
    });
    if (!offen.length) return _melde(false);

    var kat = (_rf.catalog || []).filter(function (c) { return offen.indexOf(c.id) >= 0; });
    if (!kat.length) return _melde(false);

    var txt = String(M.text).replace(/[#*_>`]/g, ' ').replace(/\s+/g, ' ').trim();
    if (txt.length < 80) return;

    Auth.apiCall('/ai/extract-text', {
      method: 'POST',
      body: { text: txt.slice(0, 3800), catalog: kat, kontext: _rfKontext() }
    }).then(function (r) {
      var f = (r && r.fields) || {};
      var treffer = Object.keys(f).filter(function (id) {
        return offen.indexOf(id) >= 0 && f[id] != null && String(f[id]).trim() !== '';
      });
      if (!treffer.length) return;
      _rf.berichtVorschlag = { werte: {}, quelle: quelle || 'Marktbericht' };
      var zeilen = treffer.map(function (id) {
        _rf.berichtVorschlag.werte[id] = f[id];
        var c = (_rf.catalog || []).filter(function (x) { return x.id === id; })[0];
        var name = c ? String(c.label).replace(/\s*\(.*?\)\s*$/, '') : id;
        return '<div class="vi-rf-st"><span class="vi-rf-st-n">' + escH(name) + '</span>' +
               '<span class="vi-rf-st-v">' + escH(_rfLesbarId(id, f[id])) + '</span></div>';
      });
      _rfDranBlase(_rfBlase('co',
        'Aus der <b>' + escH(quelle || 'Marktpreisindikation') + '</b> habe ich zur Entwicklung ' +
        'das hier entnommen:' +
        '<div class="vi-rf-bericht">' + zeilen.join('') + '</div>' +
        '<div style="margin-top:8px">Soll ich das so übernehmen? Sag <b>ja</b> — oder nenn mir, ' +
        'was anders ist.</div>'));
      _rf.berichtOffen = 1;
      _rfDranZeichnen();
      if (_fs.an && _fs.stream) _fsHoeren(true);
    }).catch(function () { /* Ein Vorschlag, der nicht kommt, fehlt niemandem. */ });
  }

  /* Der lesbare Text zu einem Auswahlwert — „leicht_fallend" ist ein
     Schlüssel, „Leicht fallend" die Antwort. */
  function _rfLesbarId(id, wert) {
    try {
      var el = document.getElementById(id);
      if (el && el.tagName === 'SELECT') {
        for (var i = 0; i < el.options.length; i++) {
          if (String(el.options[i].value) === String(wert)) return String(el.options[i].text).trim();
        }
      }
    } catch (e) {}
    return String(wert);
  }

  /* Die Antwort auf den Bericht-Vorschlag. Steht vor der normalen
     Auswertung, weil „ja" hier etwas anderes heißt als bei einer Frage. */
  function _rfBerichtAntwort(t, ausSprache) {
    if (!_rf || !_rf.berichtOffen || !_rf.berichtVorschlag) return false;
    if (RF_JA.test(t) || _istZustimmung(t)) {
      var w = _rf.berichtVorschlag.werte, q = _rf.berichtVorschlag.quelle;
      var namen = [];
      Object.keys(w).forEach(function (id) {
        if (_rfSetzen(id, w[id], q)) {
          var c = (_rf.catalog || []).filter(function (x) { return x.id === id; })[0];
          namen.push((c ? c.label : id) + ' = ' + _rfLesbarId(id, w[id]));
        }
      });
      _rf.berichtOffen = 0; _rf.berichtVorschlag = null;
      _rfBlase('ich', escH(t));
      _rfBlase('co', 'Übernommen — in der Übersicht mit Herkunft „' + escH(q) + '". ' +
        'Ändern kannst du das in der Tabelle jederzeit.');
      _rfStandZeichnen();
      /* Ist die Entwicklungsfrage damit erledigt, überspringt sie der
         Dialog von selbst — `_rfOffeneBloecke` prüft die Felder. */
      return true;
    }
    if (RF_NEIN_ANGEBOT.test(t) || _istAblehnung(t)) {
      _rf.berichtOffen = 0; _rf.berichtVorschlag = null;
      _rfBlase('ich', escH(t));
      _rfBlase('co', '<span style="opacity:.75">Gut — dann frage ich die Werte ganz normal ab.</span>');
      return true;
    }
    /* Alles andere ist eine Korrektur: der Vorschlag fällt, der Satz geht
       durch die normale Auswertung. */
    _rf.berichtOffen = 0; _rf.berichtVorschlag = null;
    return false;
  }

  function _rfMarktFertig(d, stufe) {
    stufe = stufe || 1;
    _rf.marktLaeuft = 0;
    var was = (stufe >= 2) ? 'Erweiterte Marktpreisindikation' : 'Marktpreisindikation';
    if (!d || d.no_data) {
      _rfBlase('co', '<span style="opacity:.6">Für diese Adresse liegen keine Marktdaten vor — ' +
                     'es wurde nichts abgebucht.</span>');
      return;
    }
    var p = d.data || d;
    var mv = (p.valuation && p.valuation.market_value) || {};
    var rent = p.rent || {};
    var wfl = _rfNum(_rfFeld('wfl'));
    var M = {
      stufe: stufe,
      mw: (mv.estimated != null) ? mv.estimated : null,
      low: mv.low != null ? mv.low : null, high: mv.high != null ? mv.high : null,
      sqm: (mv.basis_median_sqm != null) ? mv.basis_median_sqm
           : ((mv.estimated != null && wfl) ? Math.round(mv.estimated / wfl) : null),
      mikroRaw: (p.micro && p.micro.score != null) ? p.micro.score : null,
      makroRaw: (p.macro && p.macro.score != null) ? p.macro.score : null,
      mietSqm: (rent.median_per_sqm != null) ? rent.median_per_sqm
               : (((p.valuation && p.valuation.inputs) || {}).market_rent_sqm != null
                  ? p.valuation.inputs.market_rent_sqm : null),
      trend: (p.price_trend_pct != null) ? p.price_trend_pct : null,
      konfidenz: mv.confidence_label || null,
      /* v1324: die beiden Felder aus v1316 kamen im Sprechlauf nicht an -
         M wurde gebaut, bevor es sie gab. Ohne sie kann
         _rfMarktInsFormular Bevoelkerung und Nachfrage nicht setzen. */
      bevRaw: (p.bevoelkerung_trend_pct != null) ? p.bevoelkerung_trend_pct : null,
      tageRaw: (p.days_on_market != null) ? p.days_on_market
               : ((p.market_dynamics && p.market_dynamics.days_on_market != null) ? p.market_dynamics.days_on_market : null),
      /* v1862a · im Bericht ist marktkontext ein OBJEKT (vermietung, energie …) —
         als Zeile stand „[object Object]". Nur Text wird gezeigt. */
      marktkontext: (typeof p.marktkontext === 'string') ? p.marktkontext : null,
      erbbaurecht: p.erbbaurecht || null,
      trendRaw: (p.price_trend_pct != null) ? p.price_trend_pct : null,
      /* v1290: nur die volle Stufe liefert Fliesstext und Historie. */
      text: (p.report_md && !/Schnell-Modus/.test(String(p.report_md))) ? String(p.report_md) : null
    };
    _rf.markt = M;
    if (stufe >= 2) _rf.markt2 = M;
    _mbGeholt = true;   /* v1293: die Pre-Flight-Kette ueberspringt den eigenen Abruf */
    /* v1862 · … und die Karte „DealPilot-Marktbewertung" zeigt, was hier geholt
       wurde. Gemessen: bezahlt, Kette übersprungen, Karte leer. */
    try { if (window.DealPilotMB && typeof DealPilotMB.uebernehmen === 'function') DealPilotMB.uebernehmen(d); } catch (e) {}

    /* Die Lagestufen: 0-100 vom Marktbericht auf die fuenf Stufen des
       Formulars. Die Grenzen sind dieselben wie in dealpilot-mb.js
       (_v746lbl, Skala 0-10): >=8 sehr gut, >=6 gut, >=4 durchschnittlich,
       >=2 schwach, darunter sehr schwach. EINE Umrechnung, nicht zwei. */
    M.makro = _lageStufe(M.makroRaw);
    M.mikro = _lageStufe(M.mikroRaw);

    var zeilen = [];
    if (M.mw != null) zeilen.push(_zeile('Marktwert', _euroKurz(M.mw) + (M.sqm ? ' · ' + _euroKurz(M.sqm) + '/m²' : '')));
    var kp = _rfNum(_rfFeld('kp'));
    if (M.mw != null && kp != null && kp > 0) {
      var abw = (kp - M.mw) / M.mw * 100;
      zeilen.push(_zeile('Dein Preis', (abw >= 0 ? '+' : '') + _pctTxt(abw, 1) + (abw <= 0 ? ' darunter' : ' darüber'),
                         abw <= 0 ? 'gut' : 'schlecht'));
    }
    if (M.mietSqm != null) zeilen.push(_zeile('Mietniveau', String(Math.round(M.mietSqm * 100) / 100).replace('.', ',') + ' €/m²'));
    if (M.makro) zeilen.push(_zeile('Makrolage', _lageWort(M.makro)));
    if (M.mikro) zeilen.push(_zeile('Mikrolage', _lageWort(M.mikro)));
    if (M.trend != null) zeilen.push(_zeile('Preistrend', (M.trend >= 0 ? '+' : '') + _pctTxt(M.trend, 1) + ' p.a.'));

    var Q = (stufe >= 2) ? 'Marktpreisindikation (erweitert)' : 'Marktpreisindikation';
    var eingetragen = [];
    var KNF = { konflikt: true };   /* v1376 (C7) */
    if (M.makro && _rfSetzen('makrolage', M.makro, Q, KNF)) eingetragen.push('Makrolage');
    if (M.mikro && _rfSetzen('mikrolage', M.mikro, Q, KNF)) eingetragen.push('Mikrolage');
    /* v3740 · Marktmiete nur, wo das Feld im Detailgrad sichtbar ist (ab Fortgeschritten) */
    if (M.mietSqm != null && _rfMarktErlaubt('ds2_marktmiete') && _rfSetzen('ds2_marktmiete', String(Math.round(M.mietSqm * 100) / 100).replace('.', ','), Q, KNF)) eingetragen.push('Marktmiete');
    if (M.mw != null && _rfSetzen('svwert', String(Math.round(M.mw)), Q, KNF)) eingetragen.push('Marktwert');


    /* v1290: Wer fuer die volle Stufe bezahlt, bekommt auch zu sehen, was
       sie mehr kann. Ein Fliesstext, der nur in der Antwort steht und
       nirgends erscheint, ist bezahlte Unsichtbarkeit.

       ═══ v1385 · UND DER GANZE BERICHT, NICHT NUR 1400 ZEICHEN ═════════
       Marcels Wunsch: „wenn ich die erweiterte Marktpreisindikation haben
       moechte, dann moechte ich gerne das Gleiche haben wie unter
       Marktbericht … das komplette PDF, was da rauskommt."

       GEMESSEN: Der Sprechlauf ruft laengst DENSELBEN Endpunkt wie der
       Marktbericht-Tab (`/marktbericht/reports/from-dealpilot`,
       `wert_stufe: 2`) und bekommt DIESELBE Antwort — mit Fliesstext,
       Zensus, Bevoelkerungsentwicklung, allem. Er zeigte davon sechs
       Kennzahlen und 1400 Zeichen Text.

       Der Rest war nicht weg, nur unsichtbar. Jetzt:
         · der Fliesstext vollstaendig (aufklappbar, mit Absaetzen)
         · die Zusatzwerte, die der Bericht sonst noch fuehrt
         · und ein Knopf, der den vollen Marktbericht oeffnet — dort
           liegt auch das PDF. */
    var text = '';
    if (M.text) {
      var roh = String(M.text);
      /* Markdown-Ueberschriften und Listenzeichen weg, Absaetze behalten:
         ein Fliesstext ohne Absaetze ist eine Wand. */
      var abs = roh.replace(/^[#>\s]*#+\s*/gm, '')
                   .replace(/[*_`]/g, '')
                   .split(/\n{2,}/)
                   .map(function (p) { return p.replace(/\s+/g, ' ').trim(); })
                   .filter(function (p) { return p.length > 1; });
      if (abs.length) {
        text = '<details class="vi-sc-mehr"><summary>Einordnung im Fließtext</summary>'
             + abs.map(function (p) { return '<p>' + escH(p) + '</p>'; }).join('')
             + '</details>';
      }
    }

    /* Die Zusatzwerte des Berichts — sie standen schon in M, wurden aber
       nirgends gezeigt. */
    var extra = [];
    if (M.bevRaw != null) {
      extra.push(_zeile('Bevölkerung', (M.bevRaw >= 0 ? '+' : '') + _pctTxt(M.bevRaw, 1) + ' Trend'));
    }
    if (M.tageRaw != null) extra.push(_zeile('Vermarktungsdauer', Math.round(M.tageRaw) + ' Tage'));
    if (M.marktkontext) {
      var mk = String(M.marktkontext).replace(/\s+/g, ' ').trim();
      if (mk) extra.push(_zeile('Marktkontext', mk.slice(0, 90)));
    }
    if (extra.length) zeilen = zeilen.concat(extra);

    /* Der Weg zum vollen Bericht. Nur bei Stufe 2 — die einfache
       Indikation erzeugt keinen. */
    var zumBericht = '';
    if (stufe >= 2) {
      zumBericht =
        '<div class="vi-sc-annahmen" style="margin-top:8px">'
      + '<b>Der vollständige Marktbericht ist erstellt.</b> Er führt zusätzlich '
      + 'Zensusdaten, Bevölkerungs- und Preisentwicklung, Vergleichsobjekte und die '
      + 'ausformulierte Einordnung. Als PDF liegt er in Deal-Aktion unter „Marktberichte“. '
      /* v3253 · Marcel 09.11.2026: kein Absprung mehr in die Marktbericht-Ansicht, nur das PDF */
      + '<button type="button" class="vi-rf-abruf-btn" id="vi-rf-zum-mb" '
      + 'style="margin-top:6px">PDF abrufen</button>'
      + '</div>';
    }

    _rfBlase('co', '<b>Die ' + escH(was) + ' ist da.</b>' +
      '<div class="vi-sc"><div class="vi-sc-kopf"><span class="vi-sc-titel">' + escH(was) +
        (M.konfidenz ? ' · ' + escH(M.konfidenz) : '') + '</span></div>' +
      '<div class="vi-sc-gitter">' + zeilen.join('') + '</div>' + text +
      (eingetragen.length
        ? '<div class="vi-sc-annahmen"><b>Übernommen:</b> ' + escH(eingetragen.join(', ')) +
          ' — in der Übersicht mit Herkunft „' + escH(Q) + '", nicht als etwas, das du gesagt hast.</div>'
        : '') +
      zumBericht +
      '</div>');

    /* v1385: Der Knopf oeffnet den Marktbericht. Er wird NACH _rfBlase
       gebunden, weil die Blase das Markup erst dort einhaengt.
       Der Dialog wird dabei geschlossen — zwei Vollbildansichten
       uebereinander waeren ein Ratespiel, welche gerade gilt. */
    try {
      var _zmb = $('vi-rf-zum-mb');
      if (_zmb) _zmb.addEventListener('click', function () {
        /* DIE NAMEN SIND GEMESSEN, NICHT GERATEN. Der erste Entwurf rief
           `closeVoiceImport()` und `openMarktbericht()` — beide gibt es
           nicht. Richtig heissen sie `openMarktberichtView` (global aus
           marktbericht-view.js:214), und zum Schliessen gibt es keine
           Funktion: der Abbrechen-Knopf macht es inline (Z. 680 ff.).
           Ein Knopf, der auf einen falschen Namen zeigt, wirft im
           try/catch nicht einmal einen sichtbaren Fehler — er tut
           einfach nichts. */
        try { _fsStopHoeren(); } catch (e) {}
        try { _fsAus(); } catch (e) {}
        /* Vorher speichern: der Bericht liest die Objektfelder, und was
           im Sprechlauf gerade erfragt wurde, soll darin stehen. */
        try { if (typeof window.dpTabSwitchSave === 'function') window.dpTabSwitchSave(); } catch (e) {}
        try { _viAufraeumen('Marktbericht'); } catch (e) {}
        try { var _ovx = $('oabi-ov'); if (_ovx) _ovx.remove(); } catch (e) {}
        try { if (window.OA && typeof OA.setMode === 'function') OA.setMode(false, null); } catch (e) {}
        setTimeout(function () {
          try {
            /* v3253 · statt openMarktberichtView: Berichtsliste in Deal-Aktion */
            if (typeof window.dpMbBerichteZeigen === 'function') window.dpMbBerichteZeigen();
            else if (typeof toast === 'function') toast('Den Bericht findest du in Deal-Aktion unter „Marktberichte“.');
          } catch (e) {}
        }, 160);
      });
    } catch (e) {}
    _rfStandZeichnen();
    /* v1376 (C7): Widerspricht ein abgerufener Wert dem, was gesagt wurde,
       steht die Frage jetzt in der Leiste. Sie ueberlebt den Fragewechsel
       (siehe _rfWeiter), der Dialog laeuft also normal weiter - nur die
       Entscheidung bleibt sichtbar offen, statt still zu verschwinden. */
    _rfKonfliktZeigen();
    /* v1307: Der Bericht trägt mehr als Marktwert und Lage — er sagt auch,

       wie sich der Ort entwickelt. Das wird jetzt gelesen. */
    _rfBerichtLesen(M, Q);
    /* ═══ v1324 · Die wartende Ort-Frage aufloesen ══════════════════════
       Wenn `_rfFrage` die Frage zurueckgestellt hat, um erst die
       Indikation zu holen, wird hier weitergemacht: die Werte gehen ins
       Gespraech, und gefragt wird nur noch, was uebrig bleibt.

       `_rfMarktInsFormular` nimmt auch die Felder mit, die `_rfSetzen`
       oben nicht kennt - Bevoelkerung aus dem Trend, Nachfrage aus der
       Angebotsdauer, Wertsteigerung aus dem Preistrend. */
    if (_rf.ortWartet) {
      _rf.ortWartet = 0;
      var _n = 0;
      try { _n = _rfMarktInsFormular(M); } catch (ex) {}
      var _e2 = _rf.offen[_rf.i];
      var _restOffen = _e2 ? _rfFehlt(_e2, _rf.data.fields) : false;
      if (_n) {
        var _namen = ['Makrolage', 'Mikrolage', 'Bevoelkerung', 'Nachfrage', 'Wertsteigerung'];
        _rfBlase('co', '...Daraus habe ich <b>' + _n + ' Angabe' + (_n === 1 ? '' : 'n') +
          '</b> übernommen — mit Herkunft, nicht als deine Schätzung.' +
          (_restOffen ? ' Was jetzt noch fehlt, frage ich gleich.' : ''));
      }
      if (!_restOffen) {
        _rfBlase('co', '<span style="opacity:.7">Damit ist der Ort beschrieben — weiter.</span>');
        setTimeout(_rfWeiter, 500);
      } else {
        setTimeout(_rfFrage, 500);
      }
      return;
    }
    /* v1288: Steht die Lage-Frage gerade an, ist sie damit beantwortet. */
    try {
      var e = _rf.offen[_rf.i];
      if (e && e.abruf === 'lage' && !_rfFehlt(e, _rf.data.fields)) {
        _rfBlase('co', '<span style="opacity:.7">Die Lage habe ich damit — weiter.</span>');
        setTimeout(_rfWeiter, 400);
      }
    } catch (ex) {}
  }

  function _lageStufe(raw) {
    if (raw == null || !isFinite(raw)) return null;
    var s = raw / 10;
    if (s >= 8) return 'sehr_gut';
    if (s >= 6) return 'gut';
    if (s >= 4) return 'durchschnittlich';
    if (s >= 2) return 'schwach';
    return 'sehr_schwach';
  }
  var _LAGE_WORT = { sehr_gut: 'Sehr gut', gut: 'Gut', durchschnittlich: 'Durchschnittlich',
                     schwach: 'Schwach', sehr_schwach: 'Sehr schwach' };
  function _lageWort(k) { return _LAGE_WORT[k] || '–'; }

  function _rfLageUebernehmen() {
    var M = _rf && _rf.markt;
    if (!M) return;
    var Q = 'Marktpreisindikation';
    var n = [];
    if (M.makro && _rfSetzen('makrolage', M.makro, Q)) n.push('Makrolage ' + _lageWort(M.makro));
    if (M.mikro && _rfSetzen('mikrolage', M.mikro, Q)) n.push('Mikrolage ' + _lageWort(M.mikro));
    _rfBlase('co', n.length
      ? 'Übernommen: <b>' + escH(n.join(' · ')) + '</b> — Herkunft ' + escH(Q) + '.'
      : 'Die Lagewerte standen schon — ich lasse sie, wie du sie gesagt hast.');
    _rfStandZeichnen();
    setTimeout(_rfWeiter, 300);
  }

  function _rfAufbau() {
    var h = _rfHost();
    h.innerHTML =
      '<div class="vi-rf-kopfzeile">' +
        '<span class="vi-rf-kopf">' + (_rf.alle ? 'Der Co-Pilot fragt' : 'Noch offen') + '</span>' +
        '<span class="vi-rf-schalter">' +
          /* ═══ v2049 · DER SCHALTER GEHT, DAS ZUHOEREN BLEIBT ═════════
             Marcel: „das Freisprechen, das kann raus."

             Das EINGABEFELD bleibt, nur versteckt: `#vi-rf-fs` wird an
             zwei Stellen gelesen - Z. 9090 bindet den Wechsel, Z. 11588
             schaltet es im Quick-Check ab. Ein entferntes Element haette
             dort zwei Abstuerze ergeben.

             Ein Schalter, den niemand mehr sieht, aber jeder Leser noch
             findet, ist sicherer als ein entferntes Element. */
          '<input type="checkbox" id="vi-rf-fs" checked hidden>' +
          /* ═══ v2053 · „ALLE FELDER“ GEHT, DER WEG DAHIN BLEIBT ═══════

             Hier stand ein Schalter, der mit `_rfTiefeStarten()` alle
             Feinheiten auf einen Schlag an die Liste haengte.

             Marcel: „Es gibt immer nur alle Felder und es ist total
             ueberladen. ... Also alles auf einmal. Der Kunde weiss ja
             gar nicht, was er machen soll. Das muss also Stueck fuer
             Stueck kommen.“

             STUECK FUER STUECK IST SCHON GEBAUT: am Ende der
             Pflichtstrecke fragt der Co-Pilot nacheinander nach den
             Feinheiten (`_rfTiefeAnbieten`, Z. 10214), der Eingabetiefe
             (`_rfStufeStarten`, v1862) und der Wertermittlung (v1386).
             Dazu der Chip `tiefe` in der Aktionsleiste (Z. 7335). Der
             Schalter war die Abkuerzung fuer den, der den Weg schon
             kennt - er stand aber da, wo der Neuling zuerst hinsieht.

             v1311 hatte ihn im Quick-Check schon ausgeblendet, mit
             genau diesem Satz: „Ein Schalter, der den schnellen Weg in
             den langen verwandelt, nimmt ihm seinen Zweck.“ Das gilt
             jetzt ueberall, und damit faellt auch die `_qcTarget`-
             Unterscheidung - es gibt nichts mehr zu unterscheiden.

             Anders als `#vi-rf-fs` (v2049) darf das Element ganz weg:
             es hatte GENAU EINEN Leser, und der faellt mit. */
          /* v2049 - „Fertig" zieht aus der Fusszeile hierher. Er faellt
             NICHT weg: ohne ihn kaeme man aus dem Lauf nur noch ueber
             Abbrechen heraus, und das ist etwas anderes - es verwirft. */
          '<button type="button" id="vi-rf-ende" class="vi-rf-fertig">Fertig \u2014 zur \u00dcbersicht</button>' +
        '</span>' +
      '</div>' +
      /* v1288: das Etappenband - wo im Sprechlauf stehen wir gerade. */
      '<div id="vi-rf-band" style="display:none"></div>' +
      /* v1281: Verlauf und Stand nebeneinander - der Chat zeigt was WAR,
         die Spalte zeigt was IST. */
      /* ═══ v1619 · DIE FRAGE BLEIBT STEHEN ═══════════════════════════
         Marcels Befund vom 26.09.2026: „auch wenn ich mir was erklaeren
         lasse, dann ist die eigentliche Frage weg, diese Pille in dem
         Chat. Und man weiss nicht immer ganz genau, was man dann sagen
         soll."

         Die Frage stand bisher NUR als Blase im Verlauf. Sobald etwas
         danach kam - eine Erklaerung, eine Rueckfrage, ein Zwischenstand -
         schob sie sich nach oben aus dem Bild. Der Nutzer sah dann eine
         Antwort und wusste nicht mehr, worauf.

         Sie steht jetzt zusaetzlich fest ueber dem Verlauf, mit dem, was
         noch offen ist. Sie scrollt nicht mit und verschwindet erst,
         wenn die Frage beantwortet ist. */
      '<div class="vi-rf-frage" id="vi-rf-frage" style="display:none"></div>' +
      '<div class="vi-rf-buehne">' +
        '<div class="vi-rf-chat" id="vi-rf-chat"></div>' +
        '<div class="vi-rf-stand" id="vi-rf-stand"></div>' +
      '</div>' +
      /* v1291: Die Aktionsleiste — was jetzt dran ist und was der Co-Pilot
         anbietet. Fest zwischen Verlauf und Mikrofon, scrollt nicht mit. */
      '<div class="vi-rf-dran" id="vi-rf-dran" style="display:none"></div>' +
      /* v1277: Sprechen ist der Hauptweg — er steht auch so da. */
      '<div class="vi-rf-mikro" id="vi-rf-mikro">' +
        '<span class="vi-rf-mikro-icon">🎤</span>' +
        '<span class="vi-rf-mikro-txt"><span id="vi-rf-lausch">Ich höre zu — sprich einfach los.</span>' +
          '<small id="vi-rf-mikro-sub">Ich merke selbst, wenn du fertig bist.</small></span>' +
        '<span class="vi-rf-pegel" id="vi-rf-pegel">' +
          '<i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span>' +
        /* v1381: Der Halt-Knopf steht IM Mikrofonkasten, nicht oben bei
           den Schaltern. Wer spricht, schaut hierher — auf den Pegel und
           den Satz „Ich höre zu". Ein Knopf in der Kopfzeile wäre da, wo
           gerade niemand hinsieht. */
        '<button type="button" class="vi-rf-halt" id="vi-rf-halt">❚❚  Anhalten</button>' +
      '</div>' +
      '<div class="vi-rf-zeile">' +
        '<input id="vi-rf-in" placeholder="… oder tippen — du darfst mich auch etwas fragen" autocomplete="off">' +
        '<button type="button" class="vi-rf-btn" id="vi-rf-ok">Übernehmen</button>' +
      '</div>' +
      '<div class="vi-rf-neben" id="vi-rf-neben">' +
        /* ═══ v2049 · DIE FUSSZEILE TRAEGT NUR NOCH ANTWORTEN ════════
           Marcel: „da ganz unten steht auch noch weiss ich nicht,
           normal, fertig zur Uebersicht. Ich glaube, das braucht man
           auch nicht."

           „Weiss ich nicht" war der DRITTE Weg zu derselben Handlung.
           GEMESSEN an `RF_NEIN` (Z. 4855): weiter, ueberspringen,
           weiss nicht, weiss ich nicht, keine Ahnung sind alle
           gefasst - gesprochen wie getippt. Ueberspringen bleibt also
           erreichbar, nur nicht mehr als Knopf.

           Der gewonnene Platz geht an die Felder und den Verlauf. */
        /* v1378 (C2): Der Ton steht bei den Nebenknoepfen, nicht in der
           Aktionsleiste. Dort stehen ENTSCHEIDUNGEN, die verschwinden,
           wenn sie getroffen sind - der Ton ist eine Dauereinstellung. */
        /* v2049 - der Ton bleibt umschaltbar, aber nicht als Dauerknopf
           in der Fusszeile. `_rfTonKnopf()` und `_rfModusWeiter()`
           lesen das Element weiter, deshalb bleibt es - versteckt. */
        '<button type="button" id="vi-rf-ton" hidden></button>' +

        '<button type="button" id="vi-rf-passt" style="display:none"></button>' +
        /* v2049 - steht jetzt in der Kopfzeile. */
      '</div>' +
      '<div id="vi-rf-gesagt" style="display:none"></div>';
    h.style.display = '';
    /* v1290b: Der Dialog-Modus schaltet das Flex-Layout ein — der Verlauf
       nimmt den Platz, der uebrig ist, statt einer festen Hoehe. */
    try { var _ov = $('oabi-ov'); if (_ov) _ov.classList.add('vi-dialog'); } catch (e) {}

    var inp = $('vi-rf-in');
    inp.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); _rfSenden(); } });
    /* Wer tippt, will nicht gleichzeitig belauscht werden. */
    inp.addEventListener('input', function () { if (inp.value.trim()) _fsStopHoeren(); });
    $('vi-rf-ok').addEventListener('click', _rfSenden);
    /* v1381 · Anhalten und Weiter. */
    $('vi-rf-halt').addEventListener('click', function () { _fsPauseUm(); });
    /* v3016e · Klick auf den Mikrofonkasten schaltet das Zuhören ein, solange es aus ist */
    var _mk = $('vi-rf-mikro');
    if (_mk) _mk.addEventListener('click', function (ev) {
      if (_fs.an || _fsPtt()) return;
      if (ev && ev.target && ev.target.closest && ev.target.closest('#vi-rf-halt')) return;
      var s1 = $('vi-rf-fs'); if (!s1) return;
      s1.disabled = false; s1.checked = true;
      try { s1.dispatchEvent(new Event('change')); } catch (e) {}
    });
    _fsPauseKnopf();
    _fsPttEinrichten();   /* v2204 · N63.9 */
    /* v2049 - `#vi-rf-nix` gibt es nicht mehr; ein nacktes $() darauf
       waere ein Absturz beim Aufbau. Ueberspringen laeuft ueber die
       Sprache (`RF_NEIN`, Z. 4855) und `_rf.aktionen`. */
    /* v1378 (C2) */
    $('vi-rf-ton').addEventListener('click', function () { _rfModusWeiter(); });
    _rfTonKnopf();

    $('vi-rf-ende').addEventListener('click', function () { _rfFertig(true); });   /* v1282: ausdruecklich beendet - nicht nach den Feinheiten fragen */
    $('vi-rf-passt').addEventListener('click', function () {
      var e = _rf.offen[_rf.i];
      _fsStopHoeren();
      /* v1280: Zwei Faelle hinter demselben Knopf, und der Unterschied ist
         wichtig. `profilVorschlag` traegt Werte aus den EINSTELLUNGEN, die
         noch nirgends stehen - da kommen mehrere Felder auf einmal.
         `_rfVorschlag` traegt einen Wert, der schon IM FELD steht (v1273c).
         Beides wird angeboten, nie stillschweigend genommen. */
      var pv = _rf.profilVorschlag;
      if (pv && pv.werte) {
        var namen = [];
        _rfProfilWerte(pv);   /* v1288b: samt Herkunft */
        Object.keys(pv.werte).forEach(function (id) {
          var kat = _rf.catalog.filter(function (c) { return c.id === id; })[0];
          namen.push((kat ? kat.label : id) + ' = ' + pv.werte[id]);
        });
        /* v1283b: Wer den Wunsch selbst gesagt hat, hat seine Blase schon -
           sonst steht sein Satz zweimal da, einmal in eigenen Worten und
           einmal in unseren. */
        if (!_rf.stummeUebernahme) _rfBlase('ich', 'Nimm die aus meinen Einstellungen.');
        _rfBlase('co', 'Übernommen — in der Tabelle kannst du sie noch ändern.');
        _rf.stummeUebernahme = 0;
        _rf.profilVorschlag = null;
        _rfStandZeichnen();   /* v1283b: der Haken sofort */
        return _rfWeiter();
      }
      var v = _rfVorschlag(e);
      if (v) {
        _rf.data.fields[e.ids[0]] = v;
        /* v1288b: Ein Wert, der schon im Formular stand, ist keine Aussage
           des Nutzers — er hat ihn nur bestaetigt. */
        if (!_rf.quelle) _rf.quelle = {};
        _rf.quelle[e.ids[0]] = 'Vorbelegung, von dir bestätigt';
        if (!_rf.stummeUebernahme) _rfBlase('ich', 'Passt so.');
        _rf.stummeUebernahme = 0;
      }
      _rfWeiter();
    });
    /* v2053 - der Horcher auf „Alle Felder“ faellt mit dem Schalter.
       `_rf.tiefeAn` und `_rf.tiefeGefragt` BLEIBEN: der Angebotsweg am
       Ende der Pflichtstrecke fuehrt sie weiter. */
    $('vi-rf-fs').addEventListener('change', function () {
      _fs.an = this.checked;
      /* v1381: Ein Halt-Knopf ohne Freisprechen hat nichts anzuhalten.
         _fsAus() setzt die Pause selbst zurueck; hier geht nur die
         Sichtbarkeit mit. */
      var hb = $('vi-rf-halt');
      if (hb) hb.style.display = _fs.an ? '' : 'none';
      if (_fs.an) { _fsStart().then(function (ok) { if (ok) _fsHoeren(true); else _fsMikroKasten(false, 'Mikrofon nicht verfügbar', 'Bitte tippen.'); }); }
      else { _fsStopHoeren(); _fsAus(); _fsMikroKasten(false, 'Freisprechen ist aus', 'Tippe deine Antworten.'); }
    });
  }

  /* ── Eine Frage stellen ──────────────────────────────────────────── */
  function _rfFrage() {
    if (_rf.i >= _rf.offen.length) return _rfFertig();
    var e = _rf.offen[_rf.i];
    /* ═══ v1324 · Erst die Indikation, dann die Frage ═══════════════════
       Steht die erweiterte Marktpreisindikation vorgemerkt und wären wir
       jetzt bei der Ort-Frage, wird sie HIER geholt statt am Ende der
       Etappe. Alles, was sie braucht, steht nach Etappe 3 — Fläche,
       Baujahr, Zustand, Energieausweis, Bodenrichtwert, Lagebewertung.

       Die Frage wartet so lange. Kommt die Indikation an, füllt
       `_rfMarktInsFormular` die Felder, und gefragt wird nur noch, was
       offen blieb. Marcels Vorgabe wortwörtlich: erst abrufen, „dann auf
       Grundlage dessen diese Werte hier ausfüllen". */
    if (_rfOrtBrauchtMarkt(e)) {
      _rf.ortWartet = 1;
      _rf.marktPlusGetan = 1;
      _rfBlase('co', 'Bevor ich dich raten lasse: die <b>erweiterte Marktpreisindikation</b> '
        + 'bringt Bevölkerung, Nachfrage, Wertsteigerung und Lage mit. Alles, was sie dafür '
        + 'braucht, steht jetzt — ich hole sie, dann füllen wir damit auf.');
      try { _rfMarktStarten(2); } catch (ex) { _rf.ortWartet = 0; }
      return;   /* die Frage kommt nach dem Abruf */
    }

    /* v1288: Was inzwischen VON SELBST hereingekommen ist — der amtliche
       Bodenrichtwert, die Lagewerte aus der Marktpreisindikation — wird
       nicht noch einmal gefragt. Ein Co-Pilot, der nach etwas fragt, das
       er gerade selbst geholt hat, wirkt nicht schlau, sondern taub.
       Geprueft wird nur, was IN DIESEM Gespraech zusammengekommen ist;
       das Formular zaehlt hier nicht mit (das hat schon `_rfFehlt` beim
       Zusammenstellen der Liste getan). */
    var alleDa = (e.ids || []).length > 0 && (e.ids || []).every(function (id) {
      var v = _rf.data.fields[id];
      return v !== undefined && v !== null && v !== '';
    });
    /* v1309b: NACH EINEM RÜCKSPRUNG WIRD IMMER GEFRAGT. Gemessen: „zurück"
       meldete „Zurück zu Mieteinnahmen." — und stellte dann wieder die
       Finanzierungsfrage, weil der Mietblock ja gefüllt war.

       Wer zurückspringt, will genau das ändern, was dort steht. Ihn
       weiterzuschicken, weil es schon ausgefüllt ist, macht den Sprung
       wirkungslos. Das Flag gilt für EINE Frage und fällt hier. */
    var zurueck = !!_rf.zurueckSprung;
    _rf.zurueckSprung = 0;
    if (alleDa && !zurueck) { _rfStandZeichnen(); return _rfWeiter(); }
    /* v1288: Ein Angebot gilt nur fuer die Frage, in der es steht. Sonst
       nimmt die naechste Frage ein "ja" entgegen, das dem alten Knopf galt. */
    _rf.abrufOffen = null;
    _rf.nachgehakt = 0;   /* v1290: Nachhaken gilt nur fuer die Frage, in der es passiert ist */
    /* v1291: Angebote gelten fuer IHRE Frage. Was bleibt, ist der
       Marktabruf — der laeuft ueber den ganzen Dialog. */
    /* v1376 (C7): Ein Widerspruch gehoert zum FELD, nicht zur Frage. Wuerde
       er hier mit weggeraeumt, waere er genau das, was er nicht mehr sein
       soll: still verschwunden. Er bleibt stehen, bis jemand entscheidet. */
    (_rf.aktionen || []).slice().forEach(function (a) {
      if (a.art !== 'markt' && a.art !== 'markt2' && a.art.indexOf('knf_') !== 0) _rfAktionWeg(a.art);
    });

    /* v1280: Der Vorschlag aus den Einstellungen steht IN der Frage - nicht
       als stiller Knopf daneben. Wer gefragt wird, soll sehen, was der
       Co-Pilot vorhat, bevor er ja sagt. */
    var pv = _rfProfilVorschlag(e);
    /* v1288: Bei einer Auswahl stehen die STUFEN in der Frage. Wir bewerten
       danach - also soll der Nutzer sie hoeren, statt Freitext zu raten. */
    _rfFrageAnheften(e);   /* v1619 · oben festhalten, nicht nur im Verlauf */
    _rfDranBlase(_rfBlase('co', escH(e.frage) + _rfDoppeldeutig(e) +
      /* v1378 (C2): Im Lernmodus steht unter der Frage, WOZU die Angabe
         gebraucht wird. Vor den Pillen, damit der Grund vor der Auswahl
         kommt - wer weiss, worum es geht, waehlt anders. */
      (function () {
        if (_rfModus() !== 'lernen') return '';
        var w = _rfWozu(e);
        return w ? '<div class="vi-rf-wozu"><b>Wozu?</b> ' + escH(w) + '</div>' : '';
      })() +
      _rfPillen(e) + _rfAntwortHilfe(e) + _rfSkalen(e) +

      (pv ? '<div class="vi-rf-vorschlag">Aus deinen Einstellungen hätte ich: <b>' +
            escH(pv.text) + '</b></div>' : '') +
      /* v1309: Die Bankbewertung kennt beim Aufnehmen fast niemand — der
         Marktwert aus der Indikation ist die beste Zahl, die es zu diesem
         Zeitpunkt gibt. Als Angebot, nicht als Behauptung. */
      (function () {
        var mv = _rfMarktwertVorschlag(e);
        if (!mv) return '';
        _rf.mwVorschlag = mv;
        return '<div class="vi-rf-vorschlag">Kennst du sie nicht, nehme ich den ' +
          '<b>Marktwert aus der Indikation: ' + escH(mv.text) + '</b>. ' +
          '<span style="opacity:.75">Banken rechnen meist vorsichtiger — ' +
          'sag einfach <b>ja</b>, oder nenn mir deine Zahl.</span></div>';
      })() +
      (function(){ try { _rfVertiefungHier(e); } catch(x){} return ''; })() +
      /* v1115-WERK: der Weg zur Erklaerung steht AN der Frage, nicht nur
         im Ton. Im Lernmodus steht sie ohnehin schon darunter - dort
         waere der Knopf eine Dopplung. */
      (function () {
        if (_rfModus() === 'lernen') return '';
        if (!_rfWozu(e)) return '';
        /* v2204 · N63.7: „Nicht mehr anzeigen“ gilt dauerhaft (js/hinweise.js) */
        if (window.DpHinweise && DpHinweise.aus('erklaer')) return '';
        try { _rfAktion('erklaer',
          'Was die Angabe bedeutet und wozu DealPilot sie braucht.',
          'Erklär mir das'); } catch (x) {}
        /* v2378 · Marcel: „das Erklär mir das kannst du im Chatverlauf fragen".
           Steht jetzt AN der Frage im Chat (Textknoepfe), nicht in der Leiste. */
        _rfErklKlickBinden();
        return '<div class="vi-rf-erkl"><button type="button" class="vi-rf-erkl-b" data-erkl="erklaer">Erklär mir das</button>'
          + '<button type="button" class="vi-rf-erkl-b leise" data-erkl="erklaer_nie" title="Ich biete die Erklärung nicht mehr an — fragen kannst du trotzdem jederzeit.">Nicht mehr anzeigen</button></div>';
      })() +
      _rfAbrufAngebot(e) +
      '<div class="vi-rf-zaehler">Frage ' + (_rf.i + 1) + ' von ' + _rf.offen.length +
        (e.et ? ' · Etappe ' + e.et + ' · ' + escH(_etName(e.et)) : '') + '</div>'));
    _rf.profilVorschlag = pv;
    _rfStandZeichnen();   /* v1281 */
    _rfBandZeichnen();    /* v1288 */
    _rfDranZeichnen();    /* v1291: die Aktionsleiste unten */
    _rfWahlBinden();      /* v1307: die Stufen-Knoepfe */

    var v = _rfVorschlag(e), pb = $('vi-rf-passt');
    if (pb) {
      if (pv) { pb.textContent = 'Einstellungen übernehmen'; pb.style.display = ''; }
      else if (v) { pb.textContent = 'Passt so (' + _rfLesbar(v, e) + ')'; pb.style.display = ''; }
      else { pb.style.display = 'none'; }
    }
    var inp = $('vi-rf-in');
    /* v1277: KEIN Fokus ins Tippfeld - wer einen blinkenden Cursor sieht,
       tippt. Gesprochen wird trotzdem gehoert; wer tippen will, klickt. */
    if (inp) { inp.value = ''; inp.disabled = false; }
    if (_fs.an && _fs.stream) _fsHoeren(true);
  }

  /* ═══ v1288 · Der Uebergang zwischen zwei Etappen ═════════════════════
     Wechselt die Etappe, kann ein HALT dazwischen stehen: eine Karte mit
     dem Score, der aus dem bisher Gesagten schon rechenbar ist. Der Halt
     stellt keine Frage - er wird gezeigt, und die naechste Frage kommt
     unmittelbar danach. Wer nichts wissen will, ueberliest ihn.

     Der Dialog darf dabei NIE stehenbleiben: `_rfHalt` gibt false zurueck,
     wenn sich nichts rechnen laesst, und dann geht es weiter, als haette
     es den Halt nie gegeben. */
  /* ═══ v2364 · STEHT DIE ART, WIRD DIE RESTLISTE NEU ZUGESCHNITTEN ═════
     `rueckfragen()` schneidet die Bloecke EINMAL zu, beim Start. An einem
     neuen Objekt ist die Art dann noch unbekannt, und `_rfNachArt` laesst
     jedes typabhaengige Feld weg - mit dem Versprechen im Kommentar, es
     werde „in der naechsten Runde gefragt, sobald die Art steht". Diese
     Runde gab es nicht. Gemessen am 17.10.2026 (ETW, neues Objekt):
     Zimmer und Vollgeschosse wurden nie gefragt, der Grundstuecksblock
     fragte nur den Bodenrichtwert (kein Miteigentumsanteil), und die
     Zustandsfrage sagte „des Objekts" statt „der Wohnung".

     Jetzt, sobald die Art im Gespraech steht: die noch offenen Bloecke
     werden aus ihrem Original neu zugeschnitten (an ihrem Platz, die
     Spalte „Was schon steht" erkennt sie ueber `_orig` wieder), und was
     dem schon beantworteten Objektblock jetzt fehlt (MFH: Wohneinheiten,
     sonst Zimmer, Vollgeschosse), kommt als EINE Nachfrage direkt dran.
     Einmal je Art. */
  function _rfArtNachziehen() {
    if (!_rf || !_rf.offen) return;
    var f = _rf.data.fields || {};
    var art = _rfArt(f);
    if (!art || _rf.artZugeschnitten === art) return;
    _rf.artZugeschnitten = art;
    var gesagt = function (id) { var v = f[id]; return v !== undefined && v !== null && v !== ''; };
    var nach = [];
    for (var j = 0; j < _rf.i && j < _rf.offen.length; j++) {
      var b = _rf.offen[j], o = b && (b._orig || b);
      if (!o || !o.nachArt || o.ids.indexOf('objart') < 0) continue;
      var k = _rfNachArt(_rfNachDetailgrad(_rfZuschnitt(o)), f);
      if (!k) continue;
      /* v3720 · nur, was im Detailgrad sichtbar ist (gemessen 18.11.: Einsteiger, ETW -
         „Und noch zum Objekt: Zimmer und Vollgeschosse?", Vollgeschosse ab Fortgeschritten) */
      var rest = k.ids.filter(function (id) { return id !== 'objart' && !gesagt(id) && !fieldHasValue(id) && _rfFeldImDg(id); });
      if (!rest.length) continue;
      var NAME = { wfl: /^(BUERO|GESCH|HOTEL|GEW|GAR)$/.test(art) ? 'Fläche' : 'Wohnfläche', zimmer: 'Zimmer',
                   einheiten: 'Zahl der Wohneinheiten', etagen_ges: 'Vollgeschosse' };
      var teile = rest.map(function (id) { return NAME[id] || _rfFeldName(id); });
      var liste = teile.length > 1 ? teile.slice(0, -1).join(', ') + ' und ' + teile[teile.length - 1] : teile[0];
      nach.push({ et: o.et, ids: rest, rang: o.rang, kurz: 'Größe & Details',
                  frage: 'Und noch zum Objekt: ' + liste + '?' });
    }
    var weiter = _rf.offen.slice(_rf.i).map(function (b) {
      var o = b && (b._orig || b);
      if (!o || !o.nachArt) return b;
      var k = _rfNachArt(_rfNachDetailgrad(_rfZuschnitt(o)), f);   /* v3720 */
      return (k && _rfImDetailgrad(k.dgIds || k.ids)) ? _rfOhneErbbau(k) : null;
    }).filter(Boolean);
    var neu = nach.concat(weiter);
    _rfKatalogErgaenzen(neu);
    _rf.offen = _rf.offen.slice(0, _rf.i).concat(_rfAufKatalog(neu, _rf.catalog));
  }

  function _rfWeiter() {
    _fsStopHoeren();
    var vorher = _rf.offen[_rf.i];
    _rf.i++;
    try { _rfArtNachziehen(); } catch (exA) { try { console.warn('[voice] Art nachziehen', exA); } catch (e3) {} }
    if (_rf.i >= _rf.offen.length) return _rfFertig();
    /* v1288: Direkt nach der Adresse faellt die Entscheidung ueber die
       Marktpreisindikation — dort weiss der Abruf genug ueber das WO, und
       die Entscheidung steht, bevor irgendetwas laeuft. Gefragt wird
       einmal; wer ablehnt, wird nicht wieder gefragt. */
    /* v1291b: Der Dialog HAELT HIER NICHT MEHR AN. Das Angebot steht in
       der Aktionsleiste und bleibt dort sichtbar, bis es angenommen oder
       eine Frage weiter ist — genau dafuer ist die Leiste da. Vorher
       wartete der Ablauf auf eine Entscheidung, und wer sie nicht traf,
       sass fest. Jetzt laeuft er weiter, und das Angebot laeuft mit. */
    if (vorher && vorher.ids && vorher.ids.indexOf('plz') >= 0 && !_rf.marktGefragt) {
      try { _rfMarktAnbieten(); } catch (ex) { try { console.warn('[voice] Marktangebot', ex); } catch (e2) {} }
    }
    var jetzt = _rf.offen[_rf.i];
    if (vorher && jetzt && vorher.et && jetzt.et && jetzt.et > vorher.et) {
      /* Ende der Basis: jetzt kennt der Abruf Flaeche, Baujahr und Preis. */
      /* v1290: jede Stufe startet dort, wo ihre Angaben stehen. */
      if (vorher.et === 1) { try { _rfMarktStarten(1); } catch (ex) {} }
      if (vorher.et === 4) { try { _rfMarktStufe2Faellig(); } catch (ex) {} }
      try { _rfHalt(jetzt.et); } catch (ex) { try { console.warn('[voice] Halt uebersprungen', ex); } catch (e2) {} }
    }
    _rfFrage();
  }

  /* Zuhoeren, ohne eine neue Frage zu stellen — fuer die Momente, in denen
     ein Angebot offen steht und nur ein Ja oder Nein fehlt. */
  function _rfLauschen() {
    var inp = $('vi-rf-in'); if (inp) { inp.value = ''; inp.disabled = false; }
    var pb = $('vi-rf-passt'); if (pb) pb.style.display = 'none';
    if (_fs.an && _fs.stream) _fsHoeren(true);
  }

  /* Nach einer Entscheidung ueber ein Angebot geht es dort weiter, wo der
     Ablauf stand — samt Etappenwechsel, falls einer faellig war. */
  function _rfNachAngebot() {
    _rf.wartetAufMarkt = 0;
    var jetzt = _rf.offen[_rf.i];
    if (!jetzt) { _rfFertig(); return true; }
    var vorher = (_rf.i > 0) ? _rf.offen[_rf.i - 1] : null;
    if (vorher && vorher.et && jetzt.et && jetzt.et > vorher.et) {
      /* v1290: jede Stufe startet dort, wo ihre Angaben stehen. */
      if (vorher.et === 1) { try { _rfMarktStarten(1); } catch (ex) {} }
      if (vorher.et === 4) { try { _rfMarktStufe2Faellig(); } catch (ex) {} }
      try { _rfHalt(jetzt.et); } catch (ex) {}
    }
    _rfFrage();
    return true;
  }

  /* ═══ v1309 · Zurück zur vorigen Frage ══════════════════════════════════
     Marcels Wunsch vom 11.09.2026: „Wünschen würde ich mir zudem, dass wir
     auch sagen können: Ich möchte überspringen oder weiter oder ich möchte
     auch eine Frage zurückspringen, dass er dann an diese Stelle wieder
     zurückgeht."

     Überspringen gab es, zurück nicht. Wer sich verspricht oder merkt,
     dass die vorige Antwort falsch war, musste bis zur Übersicht am Ende
     durchhalten.

     Gesprungen wird auf den letzten Block, der TATSÄCHLICH gefragt wurde —
     übersprungene und automatisch gefüllte zählen mit, denn sie standen
     ja im Verlauf. Was dort schon eingetragen war, bleibt stehen und wird
     als Vorschlag angeboten; wer etwas anderes sagt, überschreibt es. */
  function _rfZurueck(n) {
    if (!_rf) return false;
    n = Math.max(1, parseInt(n, 10) || 1);
    var ziel = _rf.i - n;
    if (ziel < 0) ziel = 0;
    if (ziel === _rf.i) {
      _rfBlase('co', '<span style="opacity:.75">Wir sind schon bei der ersten Frage.</span>');
      return true;
    }
    _fsStopHoeren();
    _rf.i = ziel;
    /* Ein übersprungener Block gilt wieder als offen — sonst springt der
       Dialog gleich weiter, und der Sprung wäre wirkungslos. */
    if (_rf.weg) delete _rf.weg[ziel];
    _rf.nachgehakt = 0;
    _rf.abrufOffen = null;
    _rf.zurueckSprung = 1;   /* v1309b: diese Frage wird gestellt, auch wenn sie steht */
    var e = _rf.offen[ziel];
    _rfBlase('co', '<span style="opacity:.8">Zurück zu <b>' +
      escH(_rfKurzname(e)) + '</b>.</span>');
    _rfStandZeichnen();
    _rfFrage();
    return true;
  }

  function _rfUeberspringen(stumm) {
    _fsStopHoeren();
    /* v1283: Beim Ueberspringen keine zwei Blasen mehr. Wer „haben wir
       nicht" gesagt hat, hat seine Blase schon; eine Quittung darauf ist
       eine Zeile, die niemand liest. Die Spalte merkt sich den Strich. */
    if (!stumm) _rfBlase('ich', 'Weiß ich nicht.');
    if (!_rf.weg) _rf.weg = {};
    _rf.weg[_rf.i] = 1;
    _rfStandZeichnen();
    _rfWeiter();
  }

  /* ═══════════════════════════════════════════════════════════════════
     v1282 · DIE FEINHEITEN — der Co-Pilot fragt auch den Rest ab
     ═══════════════════════════════════════════════════════════════════
     Marcels Wunsch: „können wir das auch mit dem Sprechlauf so
     weiterentwickeln, dass er auch alle anderen Felder entgegennimmt, wenn
     man das will? Du hast ja alles vorbereitet dafür."

     Stimmt - vorbereitet war es. Die 13 festen Blöcke decken 31 Felder ab;
     `window.FIELDS` führt aber **204**, davon rund 145 frei ausfüllbar
     (gemessen am 10.09.2026: s0 Objekt 72 · s3 Finanzierung 25 · s4
     Bewirtschaftung 17 · s1 Investition 14 · s2 Miete 13 · Steuer 4).

     WARUM NICHT EINFACH ALLES FRAGEN: 145 Fragen sind kein Gespräch, das
     ist ein Fragebogen. Die 13 Blöcke bleiben der Weg; die Feinheiten
     kommen NACH ihnen und nur, wenn jemand sie will.

     Zwei Wege dorthin:
       - Am Ende der Pflichtstrecke fragt der Co-Pilot einmal nach.
       - Wer es gleich weiss, schaltet oben „Alles fragen" ein.

     GEBILDET werden die Blöcke aus dem DOM, nicht aus einer zweiten Liste:
     Abschnitt (.sec) gibt das Thema, das Label gibt den Namen, je vier
     Felder eine Frage. Eine gepflegte Zweitliste von 145 Feldern würde
     beim ersten neuen Feld veralten - und niemand würde es merken.

     WAS NICHT GEFRAGT WIRD: berechnete Felder (readonly), gesperrte,
     versteckte, bereits gefüllte und die 31 aus der Pflichtstrecke. Wer
     schon geantwortet hat, wird nicht zweimal gefragt. */
  /* ═══════════════════════════════════════════════════════════════════
     v1289 · DIE FEINHEITEN NACH THEMA, NICHT NACH REIHENFOLGE
     ═══════════════════════════════════════════════════════════════════
     Der letzte offene Punkt aus Marcels Plan vom 10.09.2026.

     Bis v1288b entstanden die Feinheiten stumpf: vier Felder je Frage, in
     der Reihenfolge des Formulars, gruppiert nur nach ABSCHNITT. Das ergab
     Fragen wie

       „Objekt: Kuerzel, Bankbewertung, Bevoelkerungsentwicklung,
        Nachfrage-Indikatoren?"

     Vier Dinge, die inhaltlich nichts miteinander zu tun haben — eine
     Frage, die man nicht in einem Satz beantworten kann.

     DER ANKER IST DIE KARTEN-UEBERSCHRIFT, gemessen am 10.09.2026 im
     Browser: `.ct` sitzt in `.card`, und `.card` traegt die `.f`-Felder.
     37 solche Ueberschriften gibt es in den sechs Abschnitten, und sie
     sind bereits das, was wir suchen — echte Themen:

       Objektdaten · Qualitaet & Zustand · Lage- & Markt-Indikatoren ·
       Grund & Boden · Kaufpreis & Nebenkosten · Sanierung · Inventar ·
       Mietstruktur · Mietpreis-Analyse · Mietentwicklung · Persoenliche
       Steuer · Darlehen I · Bauspardarlehen · Umlagefaehige Kosten ·
       Nicht umlagefaehige Kosten · Detailpositionen

     WARUM AUS DEM DOM UND NICHT AUS EINER LISTE: das war der Vorbehalt aus
     v1282, und er gilt weiter. Eine gepflegte Zweitliste von 145 Feldern
     veraltet beim ersten neuen Feld, und niemand merkt es. Die
     Ueberschrift steht ohnehin da, sie wird nur bisher nicht gelesen.

     WO KEINE UEBERSCHRIFT IST, greift wie bisher der Abschnittsname. Das
     ist kein Rueckschritt, sondern der Rueckfall — und er faellt auf,
     weil der Block dann den Bereichsnamen traegt statt eines Themas.

     DIE UEBERSCHRIFT MUSS GESAEUBERT WERDEN. `.ct` enthaelt neben dem
     Titel oft einen Knopf oder eine Live-Marke: gemessen ergaben
     `textContent` die Titel „Sanierung Sanierungsbedarf einschaetzen" und
     „Markt-Kontext (EZB & Geldmarkt) Live · ECB E…". Gelesen werden
     deshalb nur die DIREKTEN Textknoten. */
  var TIEFE_SEC = {
    s0: 'Objekt', s1: 'Kaufpreis & Nebenkosten', s2: 'Miete & Entwicklung',
    s3: 'Finanzierung', 's3-tax': 'Steuer', s4: 'Bewirtschaftung'
  };
  var TIEFE_PRO_FRAGE = 4;

  /* Der Titel steht in der `.ct` — aber nicht allein.
     GEMESSEN am 10.09.2026 an der Inventar-Karte, Kind fuer Kind:

       TEXT ""  ·  SPAN.ct-ico  ·  SPAN (der Titel)  ·  LABEL (ein Schalter)

     Die direkten TEXTKNOTEN sind leer — der Titel steckt in einem <span>.
     Der erste Versuch (nur direkte Textknoten lesen, sonst
     firstElementChild) lieferte deshalb nichts und fiel auf den
     Abschnittsnamen zurueck: „Kaufpreis & Nebenkosten — Kueche, Moebel,
     Geraete, PV-Anlage?" statt „Inventar — …".

     Jetzt andersherum: den ganzen Text nehmen und das entfernen, was
     KEIN Titel ist — Knopf, Schalter, Symbol, Live-Marke, Eingabefeld.
     Gegengeprueft an allen 21 Karten mit Feldern; jede traegt danach
     einen sauberen Namen (Objektdaten · Qualitaet & Zustand · Grund &
     Boden · Inventar · Sanierung · Mietstruktur · Persoenliche Steuer ·
     Darlehen I – Hauptdarlehen · Umlagefaehige Kosten / Jahr · …). */
  var CT_KEIN_TITEL = 'button,a,label,svg,input,select,textarea,.btn,.ct-ico,.live,.chip,.badge,.pill';
  function _kartenTitel(karte) {
    if (!karte) return '';
    var ct = karte.querySelector('.ct');
    if (!ct) return '';
    var t = '';
    try {
      var k = ct.cloneNode(true);
      [].slice.call(k.querySelectorAll(CT_KEIN_TITEL)).forEach(function (x) { x.remove(); });
      t = String(k.textContent || '');
    } catch (e) { t = String(ct.textContent || ''); }
    t = t.replace(/\s+/g, ' ').trim().replace(/[·:\-–—]+$/, '').trim();
    if (t.length > 38) t = t.slice(0, 38).replace(/\s+\S*$/, '') + '…';
    return t;
  }

  /* ═══ v1289b · Was der Sprechlauf NICHT fragt ══════════════════════════
     Gemessen im ersten Durchlauf: 93 Felder in 29 Fragen — davon **37 in
     zehn Fragen allein aus der Karte „Wertermittlung (Marktbericht)"**.
     Das sind Saetze wie „Aussenwaende · 23 %", „Standardstufe (NHK 2010)",
     „Modernisierungsgrad (Anlage 2)", „Liegenschaftszinssatz".

     DAS IST EINE EIGENE STRECKE, und sie gehoert nicht ins Diktat.
     CLAUDE.md ist dort eindeutig: jeder Parameter traegt einen
     Modellvermerk, jede Zahl ihre Herkunft (Stufe A–E, Ausschuss), und
     „kein Verfahren rechnet halb". Ein gesprochener Wert kaeme in der
     Uebernahme-Tabelle als „Sprachaufzeichnung" an — eine Herkunft, die
     nach § 10 ImmoWertV keine ist. Wer die Wertermittlung fuellen will,
     tut das im Marktbericht, wo die Vermerke mitlaufen.

     Dazu die Ueberfuehrungsfelder (`ueberf_*`, `verkehrswert_ueberf`,
     `gesellschafterdarlehen`): sie gehoeren zum Ueberfuehrungs-Wizard
     einer Gesellschaft, nicht zur Aufnahme eines Objekts.

     Ausgeschlossen wird ueber den KARTENTITEL, nicht ueber Feld-ids: die
     Karte ist die Einheit, die der Nutzer sieht, und eine neue Zeile
     darin faellt damit automatisch mit heraus. Bei den
     Ueberfuehrungsfeldern geht es umgekehrt — sie stehen mitten in
     „Objektdaten", also bleibt nur die id. */
  var TIEFE_NICHT_KARTE = /^(Wertermittlung \(Marktbericht\))/i;
  var TIEFE_NICHT_ID = /^(ueberf_|_ueberf|verkehrswert_ueberf|gesellschafterdarlehen|obj_herkunft|halter)/;

  function _rfTiefeBloecke() {
    var schon = {};
    RFRAGEN.forEach(function (e) { e.ids.forEach(function (id) { schon[id] = 1; }); });
    /* v1289: gesammelt wird je KARTE, die Reihenfolge der Abschnitte
       bleibt die des Formulars — dort ist sie eine Erzaehl-Logik. */
    var proKarte = {}, folge = [];
    (window.FIELDS || []).forEach(function (id) {
      if (schon[id]) return;
      if (TIEFE_NICHT_ID.test(id)) return;                    /* v1289b */
      /* v1437: auch die Feinheiten fragen nur, was zur Objektart passt (etage beim Haus etc.) */
      if (window.DealPilotObjektart && DealPilotObjektart.passt && DealPilotObjektart.passt(_rfArt(null), id) === false) return;
      var el = document.getElementById(id);
      if (!el) return;
      if (el.readOnly || el.disabled || el.type === 'hidden') return;
      if (String(el.value || '').trim() !== '') return;      /* steht schon */
      if (!_rfImDetailgrad([id])) return;                     /* v3073: über dem Detailgrad - rechnet mit Vorgabe */
      var sec = el.closest('.sec');
      var k = sec ? sec.id : '';
      if (!TIEFE_SEC[k]) return;                              /* nur bekannte Bereiche */
      var f = el.closest('.f');
      var lab = f && f.querySelector('label');
      var name = lab ? lab.textContent.replace(/\s+/g, ' ').replace(/\s*ℹ.*$/, '').trim() : id;
      if (!name || name.length > 42) return;                  /* ohne Namen keine Frage */
      var karte = el.closest('.card');
      var titel = _kartenTitel(karte);
      if (titel && TIEFE_NICHT_KARTE.test(titel)) return;      /* v1289b */
      if (!titel) titel = TIEFE_SEC[k];
      var schluessel = k + ' ' + titel;
      if (!proKarte[schluessel]) {
        proKarte[schluessel] = { sec: k, titel: titel, felder: [] };
        folge.push(schluessel);
      }
      proKarte[schluessel].felder.push({ id: id, label: name });
    });

    /* Die Abschnitts-Reihenfolge aus TIEFE_SEC gewinnt, innerhalb bleibt
       die Reihenfolge der Karten im Formular. */
    var secFolge = Object.keys(TIEFE_SEC);
    folge.sort(function (a, b) {
      return secFolge.indexOf(proKarte[a].sec) - secFolge.indexOf(proKarte[b].sec);
    });

    var bloecke = [];
    folge.forEach(function (schluessel) {
      var K = proKarte[schluessel];
      var teile = Math.ceil(K.felder.length / TIEFE_PRO_FRAGE);
      for (var i = 0, nr = 1; i < K.felder.length; i += TIEFE_PRO_FRAGE, nr++) {
        var teil = K.felder.slice(i, i + TIEFE_PRO_FRAGE);
        /* Der Bereich steht VOR der Frage, nicht als Doppelpunkt-Praefix:
           „Inventar — Kueche, Moebel, Geraete?" liest sich wie eine Frage,
           „Inventar: Kueche, Moebel, Geraete?" wie eine Tabellenzeile. */
        var zusatz = (teile > 1) ? ' (' + nr + ' von ' + teile + ')' : '';
        bloecke.push({
          ids: teil.map(function (x) { return x.id; }),
          tiefe: 1, et: 6,   /* v1288: die Feinheiten sind eine eigene Etappe */
          bereich: K.titel + zusatz,
          frage: K.titel + zusatz + ' — ' +
                 teil.map(function (x) { return x.label; }).join(', ') + '?'
        });
      }
    });
    return bloecke;
  }

  /* Der Katalog muss die Felder auch KENNEN - sonst hat die Auswertung
     kein Fach, in das sie den Wert legen kann. */
  function _rfKatalogErgaenzen(bloecke) {
    var da = {};
    (_rf.catalog || []).forEach(function (e) { da[e.id] = 1; });
    bloecke.forEach(function (b) {
      b.ids.forEach(function (id) {
        if (da[id]) return;
        var el = document.getElementById(id);
        if (!el) return;
        var f = el.closest('.f');
        var lab = f && f.querySelector('label');
        var eintrag = {
          id: id,
          label: lab ? lab.textContent.replace(/\s+/g, ' ').replace(/\s*ℹ.*$/, '').trim() : id,
          kind: (el.tagName === 'SELECT') ? 'select' : (el.tagName === 'TEXTAREA' ? 'input' : 'input')
        };
        if (eintrag.kind === 'select') {
          eintrag.options = [].slice.call(el.options || []).slice(0, 40).map(function (o) {
            return { v: o.value, t: o.text };
          }).filter(function (o) { return o.v !== ''; });
        }
        _rf.catalog.push(eintrag);
        da[id] = 1;
      });
    });
  }

  /* Nach der Pflichtstrecke: einmal fragen, nicht einfach weitermachen. */
  function _rfTiefeAnbieten() {
    var bloecke = _rfTiefeBloecke();
    if (!bloecke.length) return false;
    var felder = bloecke.reduce(function (n, b) { return n + b.ids.length; }, 0);
    _rf.tiefeBloecke = bloecke;
    _rfBlase('co', 'Das Wichtigste steht. Willst du die Feinheiten auch noch durchgehen? ' +
      'Das sind <b>' + felder + ' weitere Angaben</b> in ' + bloecke.length + ' Fragen — ' +
      'Kaufnebenkosten, Bewirtschaftung, Steuer, Entwicklung. ' +
      '<span style="opacity:.7">Du kannst jederzeit „Fertig" sagen.</span>');
    /* v1291: Auch diese Frage steht jetzt in der Aktionsleiste unten —
       ein Angebot, das man erst suchen muss, ist keins (Marcels Befund).
       Damit entfaellt auch die Sackgasse aus v1287: die Leiste gibt es
       immer, sie ist Teil des Aufbaus. */
    _rfAktion('tiefe', bloecke.length + ' weitere Fragen · ' + felder + ' Angaben.',
              'Ja, weiter ins Detail');
    /* v1287: „ja" darf man auch SAGEN oder tippen - nicht nur klicken. */
    _rf.tiefeOffen = 1;
    var pb = $('vi-rf-passt'); if (pb) pb.style.display = 'none';
    var inp = $('vi-rf-in'); if (inp) { inp.disabled = false; }
    if (_fs.an && _fs.stream) _fsHoeren(true);
    return true;
  }

  function _rfTiefeStarten() {
    var bloecke = _rf.tiefeBloecke || _rfTiefeBloecke();
    if (!bloecke.length) return _rfFertig();
    _rfKatalogErgaenzen(bloecke);
    _rf.offen = _rf.offen.concat(_rfAufKatalog(bloecke, _rf.catalog));   /* v1293g */
    _rf.tiefeAn = 1;
    _rf.tiefeBloecke = null;
    _rfStandZeichnen();
    _rfFrage();
  }

  /* ═══════════════════════════════════════════════════════════════════
     v1386 · DIE WERTERMITTLUNG NACH ImmoWertV — eine eigene Schleife
     ═══════════════════════════════════════════════════════════════════
     Marcel: „Moechtest du vielleicht auch eine Wertermittlung haben? …
     dann koennen wir uns die Daten dann auch holen, fragen dann auch in
     unseren Tabellen die Gutachterausschuesse ab."

     Das schliesst zwei Dinge zusammen, die bisher nebeneinander lagen:
     den Sprechlauf und das Sachwertfaktor-Register (355 Saetze, 71
     Ausschuesse, 13 Laender). Der Kunde sagt vier Antworten, und am Ende
     steht der amtliche Faktor SEINES Gutachterausschusses — mit Stufe,
     Ausschussnamen und Modellvermerk.

     WARUM PRO: Der Abruf geht gegen den Marktbericht-Dienst und rechnet
     ein vollstaendiges Sachwertverfahren. Das ist dieselbe Leistung wie
     die erweiterte Marktpreisindikation, nicht der schnelle Ueberschlag.

     WO DIE GRENZE LIEGT, und sie wird ausgesprochen: Ohne Treffer im
     Register gibt es keinen Faktor — und dann auch keinen erfundenen.
     Der Kunde bekommt den zustaendigen Ausschuss und den Weg zu seiner
     Quelle (CLAUDE.md: „Wo kein Wert vorliegt, bekommt der Kunde den Weg
     dorthin"). */
  /* DER SCHLUESSEL IST GEMESSEN, NICHT GERATEN. Der erste Entwurf fragte
     `Plan.has('marktbericht_voll')` — den Schluessel gibt es nicht, und
     CLAUDE.md sagt, was dann passiert: „Unbekannter Feature-Schluessel =
     fuer jeden false, auch fuer Pro." Das Angebot waere niemandem je
     erschienen, und zwar lautlos.

     Der Sprechlauf prueft die erweiterte Indikation ueber das KONTINGENT
     (`_rfKontingent`, Z. 7211) — `mpi_plus` ist der Topf, aus dem der
     volle Bericht bezahlt wird. Die Wertermittlung rechnet dasselbe
     Verfahren und nimmt denselben Topf. */
  function _rfWertVerfuegbar() {
    var kg = _rfKontingent();
    /* Kein Kontingentstand heisst NICHT „kein Pro" — es heisst, dass die
       Auskunft gerade nicht zu haben ist (v1293d). Dann lieber nichts
       anbieten als etwas Falsches behaupten. */
    if (!kg) return false;
    return (kg.wev > 0);   /* v1862: die Schleife bucht Stufe 3, also zählt das wev-Kontingent */
  }

  /* Das Angebot — einmal, am Ende, und nur wenn es etwas zu holen gibt. */
  function _rfWertAnbieten() {
    if (!_rf || _rf.wertAn || _rf.wertGefragt) return false;
    if (!_rf.alle) return false;                 /* nur im gefuehrten Weg */
    if (!_rfFeld('plz') || !_rfFeld('wfl')) return false;
    _rf.wertGefragt = 1;
    if (!_rfWertVerfuegbar()) {
      /* Kein Pro: das Angebot trotzdem NENNEN, aber als das, was es ist.
         Eine Funktion, die es gibt und die niemand erwaehnt, ist fuer den
         Kunden keine. */
      _rfBlase('co',
        '<span style="opacity:.8">Mit <b>Pro</b> könnte ich hier noch eine '
      + '<b>Wertermittlung nach ImmoWertV</b> anschließen: vier weitere Fragen, '
      + 'dann hole ich den amtlichen <b>Sachwertfaktor deines Gutachterausschusses</b> '
      + 'und rechne das Sachwertverfahren durch.</span>');
      return false;
    }
    /* v1862 · Detailgrad Experte heißt Stufe 3 — das ist die Wahl,
       nicht erst eine Frage. Die Fragen dazu sind oben schon gestellt. */
    if (_rfZiel() >= 3) {
      _rfBlase('co', '<span style="opacity:.8">Dein Detailgrad ist <b>Experte</b> — '
        + 'die Wertermittlung nach ImmoWertV (Stufe 3) gehört dazu, ich starte sie.</span>');
      _rfWertStarten();
      return true;
    }
    /* v3073 · Marcel 02.11.2026: „Dann müssen wir in der geführten Eingabe
       auch nicht mehr fragen, wo er steht, weil wir das ja dann anhand der
       drei Stufen wissen." Die Wertermittlung (Stufe 3) gibt es nur im
       Detailgrad Experte — hier steht dazu ein Satz, keine Frage. Die
       frühere Aktion „Ja, Wertermittlung" ist ausgebaut. */
    _rfBlase('co', '<span style="opacity:.8">Die <b>Wertermittlung nach ImmoWertV</b> (Stufe 3) gehört zum '
      + 'Detailgrad <b>Experte</b> — umschalten kannst du in den Einstellungen unter Mein Profil. Ich bleibe bei deinem Detailgrad.</span>');
    return false;
  }

  function _rfWertStarten() {
    if (!_rf || _rf.wertAn) return;
    _rf.wertAn = 1;
    /* v1862 · dazu die Pflicht der Stufe 3 (BGF, NHK-Typ, Nutzungsart, MEA …),
       ohne Doppelfrage zu den vier Blöcken hier; gesagt zählt wie eingetragen. */
    var neu = RFRAGEN_WERT.filter(function (e) { return _rfFehlt(e, _rf.data.fields); });
    var _schon = []; neu.forEach(function (e) { _schon = _schon.concat(e.ids); });
    neu = neu.concat(_rfStufeBloecke(3, _schon));
    _rfBlase('co',
      '<b>Wertermittlung nach ImmoWertV.</b><br>'
    + '<span style="opacity:.8">' + (neu.length
        ? 'Ich brauche noch ' + neu.length + (neu.length === 1 ? ' Angabe' : ' Angaben') + '. '
        : 'Alles Nötige steht schon. ')
    + 'Danach frage ich unser Register nach dem Sachwertfaktor, den dein '
    + 'Gutachterausschuss abgeleitet hat — kein Durchschnitt, kein Nachbarkreis.</span>');
    if (!neu.length) return _rfWertAbrufen();
    _rfKatalogErgaenzen(neu);
    _rf.offen = _rf.offen.concat(_rfAufKatalog(neu, _rf.catalog));
    _rfStandZeichnen();
    _rfFrage();
  }

  /* ═══ v1608 · DIE RESTNUTZUNGSDAUER-STRECKE ═════════════════════════
     Gebaut wie die Wertermittlung: erst ein Angebot in der Leiste, dann
     - auf Ja - zwei Fragen mit Klick-Knoepfen. Die Technik dafuer gibt
     es vollstaendig; sie bekam nur nie einen zweiten Nutzer. */
  function _rfRndAnbieten() {
    if (!_rf || _rf.rndAn || _rf.rndGefragt) return false;
    if (!_rf.alle) return false;                  /* nur im gefuehrten Weg */
    /* Ohne Baujahr ist die Frage sinnlos: die Restnutzungsdauer wird aus
       Alter und Modernisierungsgrad gebildet. Kein Baujahr, kein Alter. */
    if (!_rfFeld('baujahr')) return false;
    /* v3740 · Marcel 18.11.2026: die Strecke erst ab Fortgeschritten anbieten. Ihre
       Antworten landen in den Modernisierungsfeldern (mod_*, Reiter Objekt › Gewerke),
       und die sind ab Fortgeschritten - in Einsteiger wären es unsichtbare Angaben. */
    if (!_rfFeldImDg('mod_dach')) return false;
    _rf.rndGefragt = 1;
    _rfAktion('rnd',
      'Soll ich die Restnutzungsdauer ermitteln? Acht kurze Fragen zum '
        + 'Modernisierungsgrad — daraus wird deine Abschreibung.',
      'Ja, Restnutzungsdauer');
    return true;
  }

  function _rfRndStarten() {
    if (!_rf || _rf.rndAn) return;
    _rf.rndAn = 1;
    _rfAktionWeg('rnd');
    var neu = RFRAGEN_RND.filter(function (e) { return _rfFehlt(e); });
    _rfBlase('co',
      '<b>Restnutzungsdauer nach Anlage 2 ImmoWertV.</b><br>'
    + '<span style="opacity:.8">Acht Bauteile, höchstens 20 Punkte. Je mehr '
    + 'modernisiert wurde, desto länger die Restnutzungsdauer — und je '
    + 'KÜRZER sie ist, desto höher deine jährliche Abschreibung. '
    + 'Du kannst tippen, klicken oder sprechen.</span>');
    if (!neu.length) { _rfModPunkte(); return; }
    _rfKatalogErgaenzen(neu);
    _rf.offen = _rf.offen.concat(_rfAufKatalog(neu, _rf.catalog));
    _rfStandZeichnen();
    _rfFrage();
  }

  /* Aus den acht Antworten die Punktzahl - mit der Funktion des
     Assistenten, nicht mit einer Kopie. Eine zweite Umsetzung derselben
     Vorschrift laeuft frueher oder spaeter auseinander, und diese Zahl
     steuert die Abschreibung. */
  function _rfModPunkte() {
    var W = window.DealPilotRND_Wizard;
    if (!W || typeof W.modPunkte !== 'function') return null;
    var mod = {};
    ['dach', 'fenster', 'leitungen', 'heizung', 'aussenwand',
     'baeder', 'innenausbau', 'grundriss'].forEach(function (k) {
      var v = _rfFeld('mod_' + k);
      if (v) mod[k] = String(v);
    });
    var p = W.modPunkte(mod);
    if (!p || typeof p.total !== 'number') return null;
    _rfSetzen('mod_punkte', String(p.total), 'aus deinen Angaben nach Anlage 2');
    var grad = p.total <= 1 ? 'nicht modernisiert'
      : p.total <= 5 ? 'kleine Modernisierungen'
      : p.total <= 10 ? 'mittlerer Modernisierungsgrad'
      : p.total <= 17 ? 'überwiegend modernisiert' : 'umfassend modernisiert';
    _rfBlase('co',
      '<b>' + p.total + ' von 20 Punkten — ' + escH(grad) + '.</b><br>'
    + '<span style="opacity:.8">Damit steht der Modernisierungsgrad im Objekt. '
    + 'Die genaue Restnutzungsdauer rechnet der Assistent im Steuer-Bereich '
    + 'daraus aus — er übernimmt deine Angaben.</span>');
    return p.total;
  }

  /* Der Abruf. Derselbe Endpunkt wie die erweiterte Indikation — er
     traegt das Sachwertverfahren bereits in sich (CrossCheckService);
     was ihm bisher fehlte, waren Standardstufe und Garagenflaeche. */
  function _rfWertAbrufen() {
    if (!_rf || _rf.wertLaeuft) return;
    _rf.wertLaeuft = 1;
    var obj = {};
    ['plz', 'ort', 'str', 'hnr', 'objart', 'wfl', 'zimmer', 'baujahr', 'kp',
     'gsfl', 'brw', 'mea', 'etage', 'standardstufe', 'modernis', 'garagen',
     'stellpl_aussen', 'garagen_bgf_qm', 'ds2_zustand', 'ds2_energie'
    ].forEach(function (id) {
      var v = _rfFeld(id);
      if (v !== null && v !== undefined && v !== '') obj[id] = v;
    });
    /* v1862 · das ganze Objekt dazu (BGF, NHK-Typ, Nutzungsart, Gewerke …)
       und die Stufe, die die Schleife verspricht: 3, wenn das Kontingent
       sie hergibt — sonst ehrlich die erweiterte Indikation. */
    obj = _rfObjektVoll(obj);
    var _ws = _rfWertStufe();
    _rf.wertStufe = _ws;
    /* v1603 · Hier stand "Die Wertermittlung läuft — ich frage den
       Gutachterausschuss deines Gebiets ab und rechne das
       Sachwertverfahren." Abgerechnet wird aber wert_stufe 2, die
       erweiterte Marktpreisindikation, und die rechnet seit v1435
       genau das NICHT mehr. Versprochen wurde damit das Stufe-3-Produkt
       zum Stufe-2-Preis - und geliefert wurde nichts.

       Ob der Sprechlauf kuenftig Stufe 3 buchen soll, ist eine
       Preisentscheidung und gehoert Marcel. Bis dahin sagt der Satz,
       was wirklich passiert. */
    _rfBlase('co', '<span style="opacity:.75">' + (_ws >= 3
      ? 'Die <b>Wertermittlung nach ImmoWertV</b> läuft — Marktpreisindikation, Bodenwert, '
        + 'Ertrags- und Sachwert mit dem Sachwertfaktor deines Gutachterausschusses.'
      : 'Die erweiterte Marktpreisindikation läuft — ich hole Lage, Mieten und '
        + 'Vergleichswerte zu deiner Adresse. Sach- und Ertragswert gehören zur Stufe 3, '
        + 'die dein Kontingent gerade nicht hergibt.') + '</span>');
    Auth.apiCall('/marktbericht/reports/from-dealpilot',
                 { method: 'POST',
                   body: { wert_stufe: _ws, wertermittlung: true, object: obj,
                           external_ref: (window._currentObjKey || null) },
                   timeout: 180000 })
      .then(function (d) {
        if (_rf) _rfWertFertig(d);
        /* v1862a · Dialog schon zu: der Bericht gehört trotzdem auf die Karte */
        else { _mbGeholt = true; try { if (window.DealPilotMB && DealPilotMB.uebernehmen) DealPilotMB.uebernehmen(d); } catch (e) {} }
      })
      .catch(function (err) { if (_rf) _rfWertFehler(err); });
  }

  function _rfWertFehler(err) {
    _rf.wertLaeuft = 0;
    var m = (err && err.data && err.data.error) || (err && err.message) || '';
    _rfBlase('co', '<span style="opacity:.6">Die Wertermittlung hat nicht geklappt'
      + (m ? ': ' + escH(String(m).slice(0, 120)) : '') + '. Es wurde nichts abgebucht.</span>');
    if (_fs.an && _fs.stream) _fsHoeren(true);
    /* v1862a · lief die Wertermittlung von selbst (Eingabetiefe Ausgiebig),
       geht der Dialog nach dem Fehler weiter — sonst stünde er still. */
    if (_rf && _rf.wertAuto) { _rf.wertAn = 2; try { _rfFertig(); } catch (e) {} }
  }

  /* v1862a · Hülle: nach dem Ergebnis läuft der Dialog weiter (Feinheiten,
     Nachfassen, Abschluss), wenn die Wertermittlung von selbst gestartet
     war. Vorher stand sie am Ende der Strecke und brauchte kein Danach. */
  function _rfWertFertig(d) {
    try { _rfWertFertigKern(d); }
    catch (e) { try { console.warn('[voice] Wertermittlung anzeigen', e); } catch (e2) {} }
    if (_rf && _rf.wertAuto && _rf.wertAn === 2) { try { _rfFertig(); } catch (e) {} }
  }
  function _rfWertFertigKern(d) {
    _rf.wertLaeuft = 0;
    /* v1862 · Der Bericht trägt auch die Marktpreisindikation: ist sie in
       diesem Gespräch noch nicht geholt, werden Lage, Marktmiete und
       Marktwert jetzt daraus übernommen (ein Abruf, alle Werte) — und die
       Karte „DealPilot-Marktbewertung" zeigt ihn. */
    if (d && !d.no_data && !_rf.markt2) {
      try { _rfMarktFertig(d, _rf.wertStufe || 2); } catch (e) { try { console.warn('[voice] Wert→Markt', e); } catch (e2) {} }
    } else {
      try { if (window.DealPilotMB && typeof DealPilotMB.uebernehmen === 'function') DealPilotMB.uebernehmen(d); } catch (e) {}
    }
    _mbGeholt = true;
    var p = (d && (d.data || d)) || {};
    var cc = p.crosscheck || p.cross_check || p.sachwert || {};
    var gaa = p.gutachterausschuss || cc.gutachterausschuss || {};
    var zeilen = [];

    /* v1862a · DIE ECHTE FORM DES BERICHTS — gemessen an Bericht 159 (Staging,
       Stufe 3): cross_check.sachwert ist ein OBJEKT {value_eur, vorlaeufig,
       marktangepasst, bezeichnung, sachwertfaktor, sachwertfaktor_hinweis,
       sachwertfaktor_ausschuss, restnutzungsdauer_jahre,
       gesamtnutzungsdauer_jahre, bodenwert_eur}, cross_check.bodenwert.wert,
       cross_check.ertragswert {value_eur}, cross_check.ertragswert_kern.lzs.pct.
       Bis hierher las der Dialog flache Zahlen (cc.sachwert, cc.bodenwert) —
       _euroKurz(Objekt) ergab „–", und die Wertermittlung stand als
       „Sachwert – · Bodenwert –" da. Die flachen Schlüssel bleiben Rückfall. */
    var SW = (cc.sachwert && typeof cc.sachwert === 'object') ? cc.sachwert : {};
    var EW = (cc.ertragswert && typeof cc.ertragswert === 'object') ? cc.ertragswert : {};
    var BW = (cc.bodenwert && typeof cc.bodenwert === 'object') ? cc.bodenwert : {};
    var LZ = (cc.ertragswert_kern && cc.ertragswert_kern.lzs) || {};
    if (!gaa.ausschuss && !gaa.gaa_name && SW.sachwertfaktor_ausschuss) {
      gaa = { ausschuss: SW.sachwertfaktor_ausschuss, stichtag: SW.sachwertfaktor_stichtag || null,
              fundstelle: SW.sachwertfaktor_quelle_url || null, wert: SW.sachwertfaktor, stufe: null };
    }
    var swf = (gaa.wert != null) ? gaa.wert
            : (SW.sachwertfaktor != null ? SW.sachwertfaktor
            : (typeof cc.sachwertfaktor === 'number' ? cc.sachwertfaktor : null));
    var sw  = (SW.value_eur != null) ? SW.value_eur
            : (typeof cc.sachwert === 'number' ? cc.sachwert
            : (cc.marktangepasster_sachwert != null ? cc.marktangepasster_sachwert : null));
    var bw  = (BW.wert != null) ? BW.wert
            : (SW.bodenwert_eur != null ? SW.bodenwert_eur
            : (typeof cc.bodenwert === 'number' ? cc.bodenwert : null));
    var rnd = (SW.restnutzungsdauer_jahre != null) ? SW.restnutzungsdauer_jahre
            : (cc.rnd_jahre != null ? cc.rnd_jahre : null);
    var gnd = SW.gesamtnutzungsdauer_jahre || null;

    if (bw != null) zeilen.push(_zeile('Bodenwert', _euroKurz(bw)));
    if (sw != null) {
      var swName = SW.bezeichnung ? (String(SW.bezeichnung).charAt(0).toUpperCase() + String(SW.bezeichnung).slice(1))
                 : (SW.marktangepasst === false ? 'Vorläufiger Sachwert' : 'Sachwert (marktangepasst)');
      zeilen.push(_zeile(escH(swName), _euroKurz(sw)));
    } else if (cc.vorlaeufiger_sachwert != null) {
      zeilen.push(_zeile('Vorläufiger Sachwert', _euroKurz(cc.vorlaeufiger_sachwert)));
    }
    if (swf != null) {
      zeilen.push(_zeile('Sachwertfaktor', String(swf).replace('.', ',')
        + (gaa.stufe ? ' · Stufe ' + escH(gaa.stufe) : '')));
    } else if (SW.sachwertfaktor_hinweis || SW.hinweis_kurz) {
      zeilen.push(_zeile('Sachwertfaktor', 'nicht abgeleitet'));   /* Begründung unten, nicht in der Zeile */
    }
    if (rnd != null) zeilen.push(_zeile('Restnutzungsdauer', Math.round(rnd) + ' Jahre' + (gnd ? ' von ' + gnd : '')));
    if (EW.value_eur != null) {
      zeilen.push(_zeile('Ertragswert', _euroKurz(EW.value_eur)
        + (LZ.pct != null ? ' · Liegenschaftszins ' + String(LZ.pct).replace('.', ',') + ' %' : '')));
    }

    /* DER AUSSCHUSS GEHOERT DAZU. Eine amtliche Zahl ohne ihre Herkunft
       ist im Gutachten wertlos — und der Modellvermerk ist Pflicht
       (§ 10 ImmoWertV). */
    var herkunft = '';
    if (gaa.ausschuss || gaa.gaa_name) {
      herkunft = '<div class="vi-sc-annahmen"><b>Herkunft:</b> '
        + escH(String(gaa.ausschuss || gaa.gaa_name))
        + (gaa.stichtag ? ' · Stichtag ' + escH(gaa.stichtag) : '')
        + (gaa.fundstelle ? '<br><span style="opacity:.75">' + escH(String(gaa.fundstelle).slice(0, 220)) + '</span>' : '')
        + '</div>';
    }
    /* v1862b · warum kein Sachwertfaktor: als Absatz, nicht in der Zeile
       (gemessen: der Satz lief über die Spalte hinaus) */
    if (swf == null && (SW.sachwertfaktor_hinweis || SW.hinweis_kurz)) {
      herkunft += '<div class="vi-sc-annahmen"><b>Sachwertfaktor:</b> '
        + escH(String(SW.sachwertfaktor_hinweis || SW.hinweis_kurz).slice(0, 320)) + '</div>';
    }

    if (!zeilen.length) {
      /* v1603 · ZWEI GRUENDE, DIE NICHTS MITEINANDER ZU TUN HABEN.
         Hier stand immer "Für dieses Gebiet liegt kein Sachwertfaktor
         vor" - auch dann, wenn es sehr wohl einen gibt und nur die
         Stufe nicht gebucht war. Der Satz widersprach sich selbst:
         "kein Sachwertfaktor vor. Grund: Boden-, Ertrags- und Sachwert
         gehören zur Wertermittlung nach ImmoWertV (Stufe 3)."

         Das ist derselbe Fehler wie eine erfundene Zahl, nur in Worten:
         eine Begruendung behaupten, die nicht stimmt. Wer das liest,
         sucht den Fehler bei seinem Gutachterausschuss statt bei
         seinem Tarif. */
      if (cc && cc.nicht_im_umfang) {
        _rfBlase('co', '<b>Der Sachwert gehört zur Wertermittlung nach ImmoWertV.</b>'
          + '<div class="vi-sc"><div class="vi-sc-annahmen">'
          + 'Diese Auswertung ist eine erweiterte Marktpreisindikation — '
          + 'Boden-, Ertrags- und Sachwert sind darin nicht enthalten. '
          + 'Ob für dein Gebiet ein Sachwertfaktor vorliegt, ist damit '
          + 'nicht gesagt; geprüft wurde es hier gar nicht.'
          + '</div></div>');
        _rf.wertAn = 2;
        if (_fs.an && _fs.stream) _fsHoeren(true);
        return;
      }
      /* KEIN WERT IST AUCH EINE ANTWORT — aber nur mit dem Weg dorthin. */
      var grund = gaa.grund || cc.grund || null;
      _rfBlase('co', '<b>Für dieses Gebiet liegt kein Sachwertfaktor vor.</b>'
        + '<div class="vi-sc"><div class="vi-sc-annahmen">'
        + (grund ? 'Grund: ' + escH(String(grund)) + '. ' : '')
        + (gaa.ausschuss || gaa.stelle
            ? 'Zuständig ist <b>' + escH(String(gaa.ausschuss || gaa.stelle)) + '</b>. '
            : '')
        + (gaa.url ? 'Die Quelle liegt hier: ' + escH(String(gaa.url)) + ' '
                   : '')
        + 'Erfunden wird hier nichts — ohne abgeleiteten Faktor rechnet das '
        + 'Sachwertverfahren nicht zu Ende.'
        + '</div></div>');
      _rf.wertAn = 2;
      if (_fs.an && _fs.stream) _fsHoeren(true);
      return;
    }

    _rfBlase('co', '<b>Die Wertermittlung ist da.</b>'
      + '<div class="vi-sc"><div class="vi-sc-kopf"><span class="vi-sc-titel">'
      + 'Sachwertverfahren nach ImmoWertV</span></div>'
      + '<div class="vi-sc-gitter">' + zeilen.join('') + '</div>'
      + herkunft
      + '</div>');
    _rf.wertAn = 2;
    _rfStandZeichnen();
    if (_fs.an && _fs.stream) _fsHoeren(true);
  }

  /* ═══ v1288 · Der Abschluss ═══════════════════════════════════════════
     Vor der Tabelle steht die Antwort auf die Frage, mit der Marcel den
     ganzen Umbau begonnen hat: „wohin geht die Reise, lohnt sich das,
     lohnt sich das nicht." Beide Scores nebeneinander, mit dem, was der
     Score NICHT weiss.

     Er kommt auch dann, wenn der Nutzer „Fertig" gedrueckt hat — wer
     abbricht, hat trotzdem ein Recht auf das Ergebnis dessen, was er
     schon gesagt hat. Was er nicht bekommt, ist eine weitere FRAGE;
     deshalb steht hier nur ein Knopf und keine Rueckfrage.

     Laesst sich nichts rechnen (kein Kaufpreis, keine Miete), faellt der
     Abschluss aus und es geht direkt zur Tabelle. Ein Fazit, das „keine
     Daten" sagt, ist ein Umweg. */
  function _rfFertig(erzwungen) {
    /* v1619 · Ist nichts mehr zu beantworten, verschwindet auch der feste
       Fragestreifen. Eine Aufgabe, die keine mehr ist, soll nicht
       stehenbleiben. */
    _rfFrageAnheften(null);
    /* v1386: Laeuft die Wertermittlungs-Schleife und sind ihre Fragen
       beantwortet, wird JETZT abgerufen — vor allem anderen. Sie ist der
       Grund, warum der Nutzer noch hier ist. `wertAn === 1` heisst
       „gestartet, noch kein Ergebnis"; 2 heisst fertig. */
    if (_rf && _rf.wertAn === 1 && !_rf.wertLaeuft) {
      /* v1862a · offen heißt: noch nicht GESTELLT. Eine übersprungene Frage
         („Weiß ich nicht") hielt den Abruf sonst für immer auf — Garagen und
         Modernisierung sind keine Pflicht, und was der Rechenkern braucht,
         benennt er selbst. */
      var nochOffen = _rf.offen.slice(_rf.i).some(function (e) { return e.wert || e.stufe; });
      if (!nochOffen) { _rfWertAbrufen(); return; }
    }
    /* v1862 · Die Eingabetiefe (Reiter Objekt / Pre-Flight-Pillen) VOR den
       Feinheiten: was die gewählte Stufe braucht, ist Pflicht, nicht Kür. */
    if (!erzwungen && _rf && _rf.alle && !_rf.stufeGefragt) {
      _rf.stufeGefragt = 1;
      if (_rfStufeStarten()) return;
    }
    /* v1862a · Eingabetiefe Ausgiebig: die Wertermittlung startet, SOBALD
       ihre Pflicht steht — nicht erst hinter dem Feinheiten-Angebot. Gemessen:
       dessen „Zur Übersicht" springt direkt zur Tabelle, das Angebot am Ende
       war damit für die meisten unerreichbar. */
    if (_rf && _rf.alle && !_rf.wertGefragt && !_rf.wertAn && _rfZiel() >= 3
        && _rfWertVerfuegbar() && !_rfStufeBloecke(3).length) {
      _rf.wertGefragt = 1; _rf.wertAuto = 1;
      _rfBlase('co', '<span style="opacity:.8">Alles da, was die <b>Wertermittlung nach ImmoWertV</b> '
        + 'braucht — ich starte sie jetzt. Sie gehört zu deinem Detailgrad <b>Experte</b>.</span>');
      _rfWertStarten();
      return;
    }
    /* v1282: Ist die Pflichtstrecke durch, wird EINMAL nach den Feinheiten
       gefragt - aber nur im gefuehrten Weg und nur, wenn der Nutzer nicht
       selbst „Fertig" gedrueckt hat. Wer abbricht, will abbrechen. */
    if (!erzwungen && _rf && _rf.alle && !_rf.tiefeAn && !_rf.tiefeGefragt) {
      _rf.tiefeGefragt = 1;
      if (_rfTiefeAnbieten()) return;   /* v1287: nur wenn der Knopf wirklich steht */
    }
    /* v1377 (C5): Was uebersprungen wurde, wird EINMAL angeboten - vor
       dem Abschluss, denn danach ist der Weg zur Tabelle offen und
       niemand kehrt freiwillig um. Nicht bei "Fertig" gedrueckt: wer
       abbricht, will abbrechen. */
    if (!erzwungen && _rf && !_rf.nachfassGefragt && !_rf.nachfassLauf) {
      if (_rfNachfassAnbieten()) return;
    }
    /* v1386: Die Wertermittlung ist das LETZTE Angebot vor dem Abschluss.
       Sie steht hinter dem Nachfassen, weil sie auf vollstaendige Angaben
       aufbaut — ein Sachwert aus halb gefuellten Feldern waere genau die
       Zahl, die man nicht liefern darf. Und sie haelt den Dialog NICHT
       an: `_rfWertAnbieten` legt das Angebot in die Leiste, wo es offen
       stehen bleibt, waehrend der Abschluss laeuft. Wer es nicht will,
       merkt nichts davon. */
    if (!erzwungen && _rf && !_rf.wertGefragt) {
      try { _rfWertAnbieten(); } catch (e) {}
    }
    /* v1608 · Dasselbe fuer die Restnutzungsdauer. Sie steht VOR der
       Wertermittlung in der Leiste, weil sie jedem nuetzt - auch ohne
       Pro-Abo - und weil sie die Abschreibung bewegt: am
       Demo-Mehrfamilienhaus 30.552 EUR im Jahr. */
    if (!erzwungen && _rf && !_rf.rndGefragt) {
      try { _rfRndAnbieten(); } catch (e) {}
    }
    if (_rf && !_rf.abschlussGezeigt) {
      _rf.abschlussGezeigt = 1;
      if (_rfAbschluss()) return;       /* wartet auf „Zur Übersicht" */
    }

    _rfZurTabelle();
  }

  function _rfZurTabelle() {
    if (!_rf) return;
    _fsStopHoeren(); _fsAus();
    var h = $('vi-frage'); if (h) h.style.display = 'none';
    try { var _ov = $('oabi-ov'); if (_ov) _ov.classList.remove('vi-dialog'); } catch (e) {}   /* v1290b: die Tabelle scrollt wieder normal */
    /* v1288: Die Herkunft je Feld geht mit in die Tabelle. Ohne sie stuende
       dort „Sprachaufzeichnung" an Zahlen, die der Co-Pilot selbst geholt
       hat — und genau das war der Vorbehalt im Backlog. */
    /* ═══ v1895 · Die pauschal angesetzten Posten gehen MIT ════════════
       Sonst rechnete der Sprechlauf-Score mit 1.805 EUR Eigentuemerkosten
       und der Tab Kennzahlen danach mit 0 — dieselbe Wohnung, zwei
       Zahlen, und niemand koennte sagen, welche gilt. `_rfSetzen`
       ueberschreibt nichts, was gesagt wurde, und jeder Posten nimmt
       seinen Klartext-Vermerk als Herkunft mit: der landet ueber
       `_herkunftMerken` in `_dp_herkunft` und von dort in der
       Pilot-Analyse (ui.js:783) und im Formular (bwk-vermerk.js).

       Die Posten erscheinen damit in der Uebernahme-Tabelle und sind dort
       abwaehlbar — eine Schaetzung, die sich nicht abwaehlen laesst, waere
       keine Schaetzung, sondern eine Ansage. */
    try {
      var _bwkP = _rfBwkPosten();
      (_bwkP.pauschale || []).forEach(function (p) {
        _rfSetzen(p.id, String(Math.round(p.betrag)), p.vermerk);
      });
    } catch (e) {}
    if (_rf.quelle) _rf.data.quellen = _rf.quelle;
    /* ═══ v1311 · Die Herkunft überlebt den Dialog ═════════════════════
       Marcels Vorgabe: „dass all das was wir ausgearbeitet haben auch
       nach dem Speichern im Tab Pilot-Analyse zur Verfügung steht und der
       Co-Pilot dieses Wissen dann mitnimmt."

       Bis hierher ging `_rf.quelle` nur an die Übernahme-Tabelle — mit
       dem Schließen war es weg. Für die Pilot-Analyse ist es aber der
       Unterschied zwischen „der Bodenrichtwert liegt bei 90 €" und „der
       Bodenrichtwert ist amtlich belegt, Stichtag 01.01.2026, Zone 167".

       Geschrieben wird ERGÄNZEND: ein zweiter Sprechlauf am selben Objekt
       überschreibt nicht, was der erste belegt hat. Und nur für Felder,
       die auch übernommen werden — eine Herkunft ohne Wert ist eine
       Behauptung über ein leeres Feld. */
    try { _herkunftMerken(_rf.quelle, _rf.data && _rf.data.fields); } catch (e) {}
    /* v2395 · getippte wie gesprochene Antworten heissen in der Uebersicht nach
       ihrem Weg - nicht pauschal „Sprachaufzeichnung" */
    try { if (_rf.data) _rf.data._weg = 'gefuehrt'; } catch (e) {}
    showResults(_rf.OA, _rf.data, _rf.catalog);
    _rf = null;
  }

  function _herkunftMerken(quellen, felder) {
    if (!quellen) return;
    var el = document.getElementById('_dp_herkunft');
    if (!el) return;
    var alt = {};
    try { alt = JSON.parse(el.value || '{}') || {}; } catch (e) { alt = {}; }
    var n = 0;
    Object.keys(quellen).forEach(function (id) {
      if (id.charAt(0) === '_') return;               /* interne Merker */
      if (felder && !(id in felder)) return;           /* kein Wert, keine Herkunft */
      alt[id] = String(quellen[id]).slice(0, 120);
      n++;
    });
    if (!n) return;
    el.value = JSON.stringify(alt);
    try { el.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {}
    try { console.log('[voice-import] Herkunft gemerkt:', n, 'Felder'); } catch (e) {}
  }

  /* ═══════════════════════════════════════════════════════════════════
     v1377 (C5) · WAS UEBERSPRUNGEN WURDE, KOMMT NOCH EINMAL
     ═══════════════════════════════════════════════════════════════════
     Marcels Anforderung: ueberspringen erlauben UND spaeter darauf
     zurueckkommen. Das Ueberspringen gab es laengst - `_rf.weg[i] = 1`.
     Das Zurueckkommen nicht: der Eintrag wurde ausschliesslich als "–" in
     der Standspalte gezeichnet und danach nie wieder gelesen.

     Eine uebersprungene Frage ist aber keine beantwortete. Wer mitten im
     Gespraech "weiss ich nicht" sagt, meint meistens "jetzt nicht" - er
     hat die Nebenkostenabrechnung im anderen Fenster, den Steuerbescheid
     im Ordner. Am Ende weiss er es oft.

     WICHTIG: es ist ein ANGEBOT, keine zweite Pflichtrunde. Wer wieder
     ueberspringt, ueberspringt endgueltig - dieselbe Frage ein drittes
     Mal zu stellen waere Schikane.

     WAS NICHT NOCHMAL GEFRAGT WIRD: was inzwischen doch einen Wert hat.
     Ein Abruf kann die Luecke laengst geschlossen haben; dann ist die
     Frage erledigt, auch wenn sie damals uebersprungen wurde. */
  function _rfNachfassListe() {
    if (!_rf || !_rf.weg) return [];
    var raus = [];
    Object.keys(_rf.weg).forEach(function (k) {
      var i = parseInt(k, 10);
      var e = _rf.offen[i];
      if (!e) return;
      if (!_rfFehlt(e, _rf.data.fields)) return;   /* inzwischen gefuellt */
      raus.push(e);
    });
    return raus;
  }

  function _rfNachfassAnbieten() {
    var liste = _rfNachfassListe();
    if (!liste.length) return false;
    _rf.nachfassGefragt = 1;
    _rf.nachfassListe = liste;

    var namen = liste.slice(0, 4).map(function (e) { return _rfKurzname(e); });
    _rfBlase('co',
      '<b>' + liste.length + ' Frage' + (liste.length === 1 ? '' : 'n') + ' ' +
      (liste.length === 1 ? 'ist' : 'sind') + ' offen geblieben.</b> ' +
      escH(namen.join(', ')) + (liste.length > 4 ? ' und ' + (liste.length - 4) + ' weitere' : '') +
      '.<div class="vi-rf-zaehler">Sag „ja", wenn du sie jetzt nachtragen willst — ' +
      'sonst geht es zur Übersicht. Was offen bleibt, zählt im Score weder ' +
      'für dich noch gegen dich.</div>');
    _rf.nachfassOffen = 1;
    _rfAktion('nachfass', 'Nur die übersprungenen Fragen, keine neuen.',
              liste.length + (liste.length === 1 ? ' Frage' : ' Fragen') + ' nachtragen');
    var inpN = $('vi-rf-in'); if (inpN) inpN.disabled = false;
    if (_fs.an && _fs.stream) _fsHoeren(true);
    return true;
  }

  /* Die zweite Runde nutzt dieselbe Mechanik wie die erste - `offen` wird
     neu gesetzt, `i` auf null. Eine eigene Schleife danebenzubauen hiesse,
     jede spaetere Aenderung an zwei Stellen zu pflegen. */
  function _rfNachfassStarten() {
    var liste = _rf.nachfassListe || _rfNachfassListe();
    _rf.nachfassOffen = 0;
    _rfAktionWeg('nachfass');
    if (!liste.length) { _rfFertig(true); return; }
    _rf.nachfassLauf = 1;
    _rf.offen = liste;
    _rf.i = 0;
    _rf.weg = {};              /* der zweite Strich ist endgueltig */
    _rfBlase('co', '<span style="opacity:.75">Gut — die ' + liste.length +
      (liste.length === 1 ? ' Frage' : ' Fragen') + ' noch einmal. Überspringen ' +
      'gilt diesmal endgültig.</span>');
    _rfStandZeichnen();
    setTimeout(_rfFrage, 500);
  }

  function _rfAbschluss() {

    var k1 = null, k2 = null;
    try { k1 = _rfScore1Karte(); } catch (e) {}
    try { k2 = _rfScore2Karte(); } catch (e) {}
    if (!k1 && !k2) return false;

    /* Was der Score NICHT weiss. Die Luecken werden benannt, nicht
       weggerechnet — ein Score aus halben Daten ist kein besserer Score,
       er sieht nur so aus. */
    var fehlt = [];
    var pruef = [
      ['kp', 'Kaufpreis'], ['nkm', 'Kaltmiete'], ['wfl', 'Wohnfläche'],
      ['ek', 'Eigenkapital'], ['d1z', 'Zinssatz'], ['hg_nul', 'Hausgeld nicht umlagefähig'],
      ['makrolage', 'Makrolage'], ['mikrolage', 'Mikrolage'],
      ['ds2_zustand', 'Zustand'], ['ds2_energie', 'Energieausweis'],
      ['ds2_bevoelkerung', 'Bevölkerungsentwicklung'], ['ds2_nachfrage', 'Nachfrage']
    ];
    pruef.forEach(function (p) { if (_rfFeld(p[0]) == null) fehlt.push(p[1]); });

    var nk = null;
    try { nk = _rfNkAnnahme(); } catch (e) {}

    /* ═══ v1121-WMBEIN · WAS AUS DEM MARKTBERICHT KAM, STEHT HIER ══════
       Marcels Befund vom 14.09.2026: „wenn wir dann unten angekommen
       sind, haben wir das schon. Dann kann man sagen: Hier, der
       Marktbericht ist da, wir lassen die und die Sachen jetzt alle mit
       einfliessen."

       Die Herkunft steht je Feld im Zustand des Laufs — hier wird sie
       einmal zusammengefasst, damit am Ende sichtbar ist, WAS der Bericht
       beigesteuert hat. Ohne diese Zeile sieht der Nutzer nur Zahlen und
       weiss nicht, welche davon er selbst gesagt hat und welche der
       Co-Pilot geholt hat. */
    var ausBericht = [];
    try {
      Object.keys(_rf.quelle || {}).forEach(function (id) {
        var q = String(_rf.quelle[id] || '');
        if (/markt|indikation|bericht/i.test(q)) {
          var n = _rfFeldName(id);
          if (n && ausBericht.indexOf(n) < 0) ausBericht.push(n);
        }
      });
    } catch (e) {}
    var berichtZeile = ausBericht.length
      ? '<div class="vi-sc-annahmen" style="margin-top:10px">'
        + '<b>Aus der Marktpreisindikation ist eingeflossen:</b> '
        + escH(ausBericht.slice(0, 10).join(', '))
        + (ausBericht.length > 10 ? ' und ' + (ausBericht.length - 10) + ' weitere' : '')
        + '. In der Übersicht steht an jeder Zeile, woher sie kommt.</div>'
      : '';

    /* v3279 · GETRENNTER SCORE (Marcel 10.11.2026: „geht die geführte Eingabe darauf ein?“).
       Ist in den Einstellungen „Zwei Scores“ gewählt (dp_score_ansicht), zeigt der Abschluss
       dieselbe Aufteilung wie die App: Investment-Score (das Objekt), Finanzierungs-Score
       (trägt die geplante Finanzierung) und Gesamturteil mit Empfehlung. Gerechnet wird nichts
       neu, es ist R.investment / R.finanzierung / R.gesamt aus DealScore2.compute(). */
    var zweiKarte = '';
    try {
      var _zw = 'zwei';   /* v4800 · immer zwei Scores */
      var _s2 = (_zw === 'zwei') ? _rfScore2() : null;
      var _R = _s2 && _s2.R;
      if (_R && _R.investment && _R.finanzierung && _R.gesamt) {
        var _zl = function (t, o, u) {
          return '<div style="display:flex;justify-content:space-between;gap:10px;padding:3px 0"><span>' + t
            + (u ? '<br><span style="opacity:.7;font-size:11.5px">' + u + '</span>' : '') + '</span><b>'
            + o.score + ' / 100 · ' + escH(o.stufe || '') + '</b></div>';
        };
        var _em = _R.gesamt.empfehlung || {};
        var _nurFin = _em.fehlt && _em.fehlt.length === 1 && _em.fehlt[0] === 'Finanzierung';
        zweiKarte = '<div class="vi-sc-annahmen" style="margin-top:12px"><b>Getrennt bewertet</b> (so ist es in deinen Einstellungen gewählt):'
          + _zl('Investment-Score', _R.investment, 'das Objekt selbst: Rendite, Zustand, Lage, Potenzial')
          + _zl('Finanzierungs-Score', _R.finanzierung, _R.finanzierung.barkauf
              ? 'Barkauf, die Finanzierung gilt als erfüllt'
              : 'trägt deine geplante Finanzierung: Kapitaldienst, Beleihung, Cashflow')
          + _zl('Gesamturteil', _R.gesamt, '')
          + '<div style="margin-top:4px">Empfehlung: <b>' + escH(_em.text || '') + '</b>'
          + (_em.fehlt && _em.fehlt.length ? ' · noch nicht erfüllt: ' + escH(_em.fehlt.join(' und ')) : '')
          + '</div>'
          + (_nurFin ? '<div style="margin-top:4px">Das Objekt passt. Gedreht wird an der Finanzierung: mehr Eigenkapital, ein anderer Zins oder eine andere Tilgung.</div>' : '')
          + '</div>';
      }
    } catch (e) { zweiKarte = ''; }

    _rfBlase('co',
      '<b>Das ist der Stand.</b> Beide Scores rechnen mit dem, was du gesagt hast — ' +
      'nichts davon steht schon im Objekt; das entscheidest du gleich in der Übersicht.' +
      berichtZeile +
      (k1 || '') + (k2 || '') + zweiKarte +
      (fehlt.length
        ? '<div class="vi-sc-annahmen" style="margin-top:12px"><b>Was ich nicht weiß:</b> ' +
          escH(fehlt.slice(0, 8).join(', ')) +
          (fehlt.length > 8 ? ' und ' + (fehlt.length - 8) + ' weitere' : '') +
          '. Diese Kennzahlen zählen im Score gar nicht mit — weder für dich noch gegen dich.</div>'
        : '') +
      (nk && nk.quelle === 'pauschal'
        ? '<div class="vi-sc-annahmen"><b>Achtung:</b> die Kaufnebenkosten sind mit 10 % pauschal ' +
          'angenommen. Sag mir die echten Sätze, und die Rechnung stimmt.</div>'
        : ''));

    /* v1291: Der Weg zur Tabelle steht in der Aktionsleiste — dort, wo
       alle Entscheidungen stehen, und nicht zwischen den Nebenknöpfen. */
    _rf.abschlussOffen = 1;
    _rfAktion('tabelle', 'Nichts davon steht schon im Objekt — in der Übersicht wählst du Zeile für Zeile.',
              'Zur Übersicht — Werte übernehmen');
    var inp = $('vi-rf-in'); if (inp) inp.disabled = false;
    if (_fs.an && _fs.stream) _fsHoeren(true);
    return true;
  }
  /* Antwort verarbeiten - egal ob getippt oder gesprochen. */
  /* v2364 · siehe _rfUebernehmen: ein unveraendert zurueckgegebener
     Formularwert, der im Gespraech noch nicht steht */
  function _rfEchoAusFormular(id, v) {
    var f = _rf && _rf.data && _rf.data.fields;
    if (f && f[id] !== undefined && f[id] !== null && f[id] !== '') return false;
    var el = document.getElementById(id);
    if (!el || el.type === 'checkbox') return false;
    var w = String(el.value || '').trim();
    if (!w) return false;
    var s = String(v).trim();
    var zahlig = /^[-\d\s.,%€]+$/;
    if (zahlig.test(s) && zahlig.test(w)) {
      var a = _rfNum(s), b = _rfNum(w);
      return a !== null && b !== null && Math.abs(a - b) < 1e-9;
    }
    return s.toLowerCase() === w.toLowerCase();
  }

  /* v2364 · Zahlenfeld (inputmode decimal/numeric oder type=number) */
  function _rfZahlenfeld(id) {
    var el = document.getElementById(id);
    if (!el) return false;
    var im = String(el.getAttribute('inputmode') || '');
    return im === 'decimal' || im === 'numeric' || el.type === 'number';
  }
  /* v2364 · steht die Zahl v in der Antwort? Deutsche und englische
     Schreibweise (189.000 · 3,9 · 3.9), ohne Text keine Pruefung moeglich. */
  function _rfZahlImText(v, txt) {
    var s = String(txt || '');
    if (!s) return true;
    var ziel = _rfNum(String(v));
    if (ziel === null || ziel === undefined || !isFinite(ziel)) return false;
    var m = s.match(/\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?/g) || [];
    return m.some(function (z) {
      var a = _rfNum(z), b = Number(String(z).replace(',', '.'));
      return (a !== null && Math.abs(a - ziel) < 1e-9) || (isFinite(b) && Math.abs(b - ziel) < 1e-9);
    });
  }
  /* v2364 · steht das Wort v in der Antwort? Kurze Codes (D, B, ETW) als
     ganzes Wort, laengere ueber ihren Stamm (erste fuenf Buchstaben). */
  function _rfWortImText(v, txt) {
    var s = String(txt || '').toLowerCase();
    if (!s) return true;
    var w = String(v == null ? '' : v).toLowerCase().trim();
    if (!w || w === 'true' || w === 'false') return false;
    if (w.length <= 3) return new RegExp('(^|[^a-zäöüß])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^a-zäöüß])').test(s);
    return s.indexOf(w.slice(0, 5)) >= 0;
  }
  function _rfUebernehmen(neu, ausSprache, txt) {
    _rfDenkt(false);
    var e = _rf.offen[_rf.i];
    if (!e) return;
    var namen = [], teil = [], extra = [];
    Object.keys(neu || {}).forEach(function (id) {
      var v = neu[id];
      if (v === '' || v == null) return;
      /* ═══ v1299 · Was nebenbei gesagt wurde, wird BEHALTEN ═════════════
         Hier stand `if (e.ids.indexOf(id) < 0) return;` — „nur was gefragt
         war". Zusammen mit dem engen Katalog hiess das: wer bei der Miete
         das Baujahr mitnennt, sagt es zweimal.

         Jetzt reicht `_rfKatalog` die Felder der naechsten Bloecke mit
         (RF_REICHWEITE), und was davon zurueckkommt, wird eingetragen
         statt verworfen. Die Frage selbst gilt weiter erst als
         beantwortet, wenn IHRE Felder stehen — `teil` prueft unveraendert
         nur `e.ids`. Nebenbei Gesagtes beschleunigt also, es ueberspringt
         nichts. */
      var gefragt = e.ids.indexOf(id) >= 0;
      /* v1862a · Zahlenfelder (inputmode decimal/numeric) bekommen eine Zahl:
         gemessen landete „2. Stock" wörtlich im Feld Etage — der Katalog
         kennt nur type=number als Zahl, DealPilot nutzt type=text. Das
         erste Zahlwort zählt, deutsches Format bleibt (150.000 · 4,35). */
      try {
        var _el = document.getElementById(id);
        var _im = _el ? String(_el.getAttribute('inputmode') || '') : '';
        if (_el && (_im === 'decimal' || _im === 'numeric' || _el.type === 'number')
            && typeof v === 'string' && /[A-Za-zÄÖÜäöüß]/.test(v)) {
          var _m = v.match(/-?\d{1,3}(?:\.\d{3})+(?:,\d+)?|-?\d+(?:[.,]\d+)?/);
          if (_m) v = _m[0];
        }
      } catch (e2) {}
      /* ═══ v2364 · EIN ECHO DES FORMULARS IST KEINE ANTWORT ═════════
         `_rfKontext()` schickt alles mit, was im Formular steht, markiert
         mit „[steht im Formular]". Gemessen am 17.10.2026: auf die
         Adressfrage kamen Zins, Tilgung, Zinsbindung und alle vier
         Nebenkostensaetze zurueck - unveraendert die Vorbelegung. Hier
         galten sie damit als GESAGT: Etappe 2 stand auf 2/2, die Frage nach
         den Kaufnebenkosten fiel weg, der Zwischenstand schrieb „von dir
         genannt", und die Tabelle am Ende fuehrte sie als Sprachaufnahme.
         Genau das, was v1273c verhindern sollte, nur ueber den Umweg Modell.

         Verworfen wird nur, was NICHT gefragt war, im Gespraech noch nicht
         steht und denselben Wert hat wie das Formular. Dabei geht nichts
         verloren: der Wert steht ja schon im Feld. */
      if (!gefragt && _rfEchoAusFormular(id, v)) return;
      /* ═══ v2364 · EINE UNGEFRAGTE ZAHL MUSS GESAGT SEIN ════════════
         Gemessen am 17.10.2026: auf „Zustand mittel, Energieklasse D" kam
         ungefragt `san = "mittel"` zurueck (Sanierungskosten, ein Zahlenfeld),
         in einem anderen Lauf Grundstueck, Hausgeld und Sanierung als 0 -
         die Fragen danach fielen weg, weil sie schon „beantwortet" waren.
         Nebenbei Gesagtes (v1299) bleibt erlaubt, aber nur, wenn die Zahl
         wirklich in der Antwort steht. Fuer die GEFRAGTEN Felder gilt das
         nicht - „nichts zu sanieren" ist dort eine echte 0. */
      if (!gefragt && _rfZahlenfeld(id) && !_rfZahlImText(v, txt)) return;
      /* Dasselbe fuer Auswahlwerte: auf „Zustand mittel, Energieklasse D"
         kamen ungefragt Bevoelkerung „stabil", Nachfrage „mittel",
         Entwicklung „begrenzt" - nichts davon war gesagt. */
      if (!gefragt && !_rfZahlenfeld(id) && !_rfWortImText(v, txt)) return;
      /* ═══ v2054 · WAS SCHON SO DASTAND, IST KEINE NACHRICHT ════════

         GEMESSEN im Pruefläufer: nach jeder Antwort meldete der
         Co-Pilot „Das nehme ich gleich mit: Zinssatz = 3.5 · Tilgung =
         1.5 · Notarkosten % = 2.2 ..." - dieselben Einstellungswerte,
         die schon beim ersten Mal uebernommen worden waren. Die Liste
         wuchs mit jeder Antwort, statt zu schrumpfen.

         „Das nehme ich mit" ist eine Nachricht ueber eine AENDERUNG.
         Wo sich nichts aendert, ist sie keine Nachricht, sondern Laerm.

         `namen` bleibt unberuehrt: die GESTELLTE Frage gilt als
         beantwortet, auch wenn der Wert derselbe war. */
      var _alt = _rf.data.fields[id];
      var _gleich = (_alt != null && _alt !== '' &&
                     String(_alt).trim() === String(v).trim());
      _rf.data.fields[id] = v;
      /* v2054 - die Adresse gilt wieder als unbestaetigt, wenn sie sich
         WIRKLICH geaendert hat. `_rfAdresseAntwort` setzte den Merker
         frueher bei jeder beliebigen Antwort zurueck - deshalb kam die
         Bestaetigung nach „165 Quadratmeter" wortgleich noch einmal.
         Hier liegt die Antwort schon vor, dort war es eine Vermutung. */
      if (!_gleich && (id === 'str' || id === 'hnr' || id === 'plz' || id === 'ort')) {
        _rf.adresseGeprueft = 0;
      }
      var kat = _rf.catalog.filter(function (c) { return c.id === id; })[0];
      var name = (kat ? kat.label : id) + ' = ' + v;
      if (gefragt) namen.push(name); else if (!_gleich) extra.push(name);
    });
    /* ═══ v1377b (C5) · Aus dem Einkommen wird der Steuersatz ══════════
       Wer sein zu versteuerndes Einkommen nennt, hat den Grenzsteuersatz
       damit gesagt - er weiss es nur nicht. Ihn danach noch einmal zu
       fragen waere, nach derselben Zahl zweimal zu fragen.

       Gerechnet wird ueber `Tax.calcGrenzsteuersatz` - dieselbe Quelle wie
       im Formular und in der Prognose. Eine zweite Rechnung hier waere die
       vierte Kopie desselben Tarifs (siehe FALLEN 150).

       Der Satz wird NICHT ueberschrieben, wenn er schon steht: wer beides
       nennt, meint seinen eigenen Satz. */
    try {
      var _zv = _rfNum(_rf.data.fields.zve);
      if (_zv != null && _zv > 0 && window.Tax && Tax.calcGrenzsteuersatz &&
          !_rf.zveGerechnet) {
        var _gs = (Tax.grenzsatzGesamt ? Tax.grenzsatzGesamt(_zv, new Date().getFullYear()) : Tax.calcGrenzsteuersatz(_zv, new Date().getFullYear()));   /* v2891: inkl. Soli/KiSt */
        if (_gs != null && isFinite(_gs) && _gs > 0) {
          _rf.zveGerechnet = 1;
          var _gsTxt = String(Math.round(_gs * 1000) / 10).replace('.', ',');
          var _neu = _rfSetzen('grenz', _gsTxt, 'aus deinem zu versteuernden Einkommen berechnet');
          _rfBlase('co', 'Bei <b>' + escH(_euroKurz(_zv)) +
            '</b> zu versteuerndem Einkommen liegt dein Grenzsteuersatz bei ' +
            '<b>' + escH(_gsTxt) + ' %</b>' +
            (_neu ? ' — damit rechne ich.' : ' — du hast aber einen eigenen Satz genannt, der gilt.') +
            '<div class="vi-rf-zaehler">§ 32a EStG, Tarif ' + new Date().getFullYear() +
            '. Ohne Soli und Kirchensteuer.</div>');
          _rfStandZeichnen();
        }
      }
    } catch (_e) {}

    /* Nebenbei Gesagtes allein traegt die Frage nicht — aber es soll auch
       nicht stillschweigend verschwinden. Wer es sagt, sieht, dass es
       angekommen ist. */

    if (extra.length) {
      _rfBlase('co', '<span style="opacity:.85">Das nehme ich gleich mit: <b>' +
        escH(extra.join(' · ')) + '</b></span>');
      _rfStandZeichnen();
    }
    if (!namen.length && extra.length) {
      /* Die Frage steht noch offen, aber der Satz war nicht umsonst. */
      var fehlt = (e.ids || []).filter(function (id) {
        var w = _rf.data.fields[id];
        return w === undefined || w === null || w === '';
      });
      if (!fehlt.length) { _rfStandZeichnen(); return _rfWeiterGleich(); }
      _rfBlase('co', 'Hier fehlt mir noch: <b>' + escH(_rfFelderNamen(fehlt)) + '</b>.');
      if (ausSprache && _fs.an) _fsHoeren(true);
      return;
    }
    if (!namen.length) {
      /* v1286: Wurde vorher schon das Profil eingetragen, ist die Frage
         beantwortet - dann ist "nichts entnommen" falsch und verwirrend.
         Der Satz trug eben nur die Zusage und sonst nichts Zaehlbares. */
      if (_rf.profilSchonDrin) {
        _rf.profilSchonDrin = 0;
        _rfBlase('co', 'Übernommen — in der Tabelle kannst du sie noch ändern.');
        _rfStandZeichnen();
        return _rfWeiterGleich();
      }
      /* v1290: Wer nichts entnehmen konnte, sagt WAS er gehoert hat und
         WAS er sucht. „Daraus konnte ich nichts entnehmen" laesst einen
         raten, ob das Mikrofon, das Verstaendnis oder die Frage schuld
         war. Und der Hinweis, dass man es einfach nochmal sagen kann,
         gehoert dazu — das Mikrofon laeuft ja weiter. */
      _rfBlase('co', (txt
          ? 'Ich habe „' + escH(String(txt).slice(0, 90)) + '" verstanden, aber nichts gefunden, was hierher passt.'
          : 'Da war nichts zu verstehen.') +
        '<div style="margin-top:7px">Gesucht ist: <b>' + escH(_rfWasGesucht(e)) + '</b>.</div>' +
        '<div style="margin-top:5px;opacity:.75">Sag es einfach nochmal — ich höre schon zu.</div>');
      if (ausSprache && _fs.an) _fsHoeren(true);
      return;
    }
    _rf.profilSchonDrin = 0;
    /* v1290: Wurde nur EIN TEIL des Blocks verstanden, wird nicht
       weitergesprungen — sonst geht die andere Haelfte verloren, und genau
       das ist Marcel passiert („er hat nur die Haelfte aufgenommen").
       Gefragt wird gezielt nach dem Rest. */
    (e.ids || []).forEach(function (id) {
      var v = _rf.data.fields[id];
      if (v === undefined || v === null || v === '') teil.push(id);
    });
    _rfStandZeichnen();
    if (ausSprache && teil.length && teil.length < (e.ids || []).length && !_rf.nachgehakt) {
      _rf.nachgehakt = 1;
      _rfBlase('co', 'Das habe ich. Fehlt noch: <b>' + escH(_rfFelderNamen(teil)) + '</b>.');
      if (_fs.an) _fsHoeren(true);
      return;
    }
    /* v1291: Die Adresse wird bestaetigt, bevor Bodenrichtwert, Marktdaten
       und Lage darauf aufbauen. Die einzige Rueckfrage im ganzen Dialog. */
    if (e.ids && e.ids.indexOf("plz") >= 0 && _rfAdresseBestaetigen()) return;
    _rf.nachgehakt = 0;
    _rfWeiterGleich();
  }

  /* ═══════════════════════════════════════════════════════════════════
     v1291 · DIE ADRESSE WIRD BESTÄTIGT, BEVOR ETWAS DARAUF AUFBAUT
     ═══════════════════════════════════════════════════════════════════
     Marcels Wunsch: „die Adresse sollte man nochmal bestätigen und eine
     Rückfrage stellen."

     Und er hat den wunden Punkt getroffen. Ein Strassenname ist das, was
     eine Transkription am haeufigsten verfehlt — „Hermannstrasse" wird zu
     „Hermann Strasse", „Herrmannstrasse", „Hermanns Trasse". Bei einer
     Zahl faellt das auf; bei einem Namen nicht.

     UND AN DER ADRESSE HAENGT ALLES, was danach kommt: der amtliche
     Bodenrichtwert (Geokodierung), die Marktpreisindikation
     (Adress-Treffer), die Lage-Recherche, die Grunderwerbsteuer. Eine
     falsch verstandene Strasse macht aus vier richtigen Abrufen vier
     falsche — und keiner davon meldet einen Fehler, denn die Nachbarstadt
     hat auch Marktdaten.

     Deshalb ist das hier die EINZIGE Stelle im ganzen Dialog, an der
     zurueckgefragt wird. Ueberall sonst gilt „lieber weiter als
     nachhaken"; hier ist es umgekehrt. */
  /* ═══ v1308 · Das Ortszentrum als Näherung ══════════════════════════════
     Ohne Straße gibt es keinen Bodenrichtwert, keine Marktdaten und keine
     Lage — alle drei hängen an einer Adresse. Mit dem Ortszentrum gibt es
     sie wieder, und zwar richtig für alles, was ohnehin für den Ort gilt.

     WAS EINGETRAGEN WIRD, IST EINE NÄHERUNG UND SAGT DAS AUCH. Die
     Herkunft heißt „Ortszentrum (Näherung)" — nicht „Sprachaufzeichnung",
     nicht „amtlich". Wer später in die Übersicht sieht, erkennt, worauf
     die Zahlen beruhen.

     Die Straße bleibt LEER. Ein erfundener Straßenname stünde im
     Bankexport und im PDF; „Ortsmitte" wäre eine Behauptung über eine
     Anschrift, die es so nicht gibt. Gefüllt wird nur, was stimmt. */
  function _rfZentrumNehmen() {
    if (!_rf) return;
    var ort = _rfFeld('ort'), plz = _rfFeld('plz');
    if (!ort) return;
    _rf.zentrum = 1;
    _rf.adresseFrage = 0;
    _rfAktionWeg('zentrum');
    _rfAktionWeg('adresse');
    if (!_rf.quelle) _rf.quelle = {};
    _rf.quelle.__zentrum = 'Ortszentrum (Näherung)';
    _rfBlase('co',
      'Gut — ich rechne mit dem <b>Ortszentrum von ' + escH(ort) + '</b>' +
      (plz ? ' (' + escH(plz) + ')' : '') + '.' +
      '<div style="margin-top:7px;opacity:.8">Bodenrichtwert, Marktdaten und Makrolage gelten für ' +
      'den Ort und stimmen damit. <b>Die Mikrolage ist eine Näherung</b> — sie hängt an der Straße. ' +
      'Sobald du die Adresse hast, kannst du sie in der Tabelle nachtragen.</div>' +
      '<div class="vi-rf-zaehler">Herkunft in der Übersicht: „Ortszentrum (Näherung)".</div>');
    _rfStandZeichnen();
    _rfWeiter();
  }

  function _rfAdresseBestaetigen() {
    if (!_rf || _rf.adresseGeprueft) return false;
    var str = _rfFeld('str'), hnr = _rfFeld('hnr'), plz = _rfFeld('plz'), ort = _rfFeld('ort');
    if (!str && !ort) return false;
    _rf.adresseGeprueft = 1;
    _rf.adresseFrage = 1;
    var zeile = [ [str, hnr].filter(Boolean).join(' '), [plz, ort].filter(Boolean).join(' ') ]
                .filter(Boolean).join(', ');
    var fehlt = [];
    if (!str) fehlt.push('Straße');
    if (!hnr) fehlt.push('Hausnummer');
    if (!plz) fehlt.push('Postleitzahl');
    if (!ort) fehlt.push('Ort');
    var g = _rfGrest();
    _rfBlase('co',
      'Ich habe verstanden: <b class="vi-adr">' + escH(zeile) + '</b>' +
      (g ? '<div class="vi-rf-zaehler">' + escH(g.name) + ' · Grunderwerbsteuer ' +
           escH(_pz(g.rate)) + ' %</div>' : '') +
      (fehlt.length
        ? '<div style="margin-top:8px">Mir fehlt noch: <b>' + escH(fehlt.join(', ')) + '</b>. ' +
          'Sag sie mir einfach' +
          /* ═══ v1308 · Ohne Straße geht es auch — mit dem Ortszentrum ═══
             Marcels Vorgabe vom 11.09.2026: „da fehlt manchmal zum Beispiel
             die Straße. Und da könnten wir auch den Vorschlag machen, wenn
             die Straße fehlt, ob wir vielleicht einfach das Zentrum dann
             annehmen. Und dann holt sie dir einfach automatisch das
             Zentrum, wenn du einen Ort hast."

             Der Fall kommt aus ImmoMetrica und aus manchen Exposés: Ort und
             Postleitzahl stehen, die Straße nicht. Bisher hiess das
             „passt so, weiter" — und damit KEIN Bodenrichtwert, KEINE
             Marktdaten, KEINE Lage, denn alle drei hängen an einer Adresse.

             Das Ortszentrum ist dafür eine brauchbare Näherung: Makrolage
             und Marktniveau gelten für den Ort, nicht für die Hausnummer.
             Nur die MIKROlage wird damit ungenau — deshalb steht das
             ausdrücklich dabei, und die Herkunft trägt es mit. */
          ((!str && ort)
            ? ' — oder ich nehme das <b>Ortszentrum von ' + escH(ort) + '</b> als Näherung.'
            : ' — oder „passt so", wenn du sie nicht hast.') +
          '</div>'
        : '<div style="margin-top:8px"><b>Stimmt das so?</b> Sag „ja" — oder sag mir die Adresse ' +
          'nochmal, wenn ich etwas falsch verstanden habe. ' +
          '<span style="opacity:.7">Daran hängen der Bodenrichtwert, die Marktdaten und die Lage.</span></div>'));
    /* v1308: Fehlt die Strasse, ist das Zentrum das bessere Angebot als ein
       blosses „weiter" — es macht die Abrufe überhaupt erst möglich. */
    if (!str && ort) {
      _rfAktion('zentrum',
        'Makrolage und Marktniveau gelten für den Ort. Nur die Mikrolage wird ungenau — ' +
        'sie steht dann als Näherung in der Übersicht.',
        'Ortszentrum ' + ort + ' nehmen');
    }
    _rfAktion('adresse', 'Danach hole ich Bodenrichtwert, Marktdaten und Lage zu genau dieser Adresse.',
              fehlt.length ? 'Passt so, weiter' : 'Ja, stimmt');
    if (_fs.an && _fs.stream) _fsHoeren(true);
    return true;
  }

  /* Die Antwort auf die Adress-Rueckfrage. „ja" geht weiter, alles andere
     wird als NEUE Adresse gelesen — wer korrigiert, sagt die Adresse noch
     einmal, nicht das Wort „nein". */
  function _rfAdresseAntwort(t, ausSprache) {
    if (!_rf || !_rf.adresseFrage) return false;
    /* v1308: „nimm das Zentrum" muss gesprochen genauso gehen wie geklickt.
       Die Prüfung steht VOR der Zustimmung: „ja, nimm die Ortsmitte" trägt
       beides, und gemeint ist das Zentrum. */
    if (/(ortszentrum|ortsmitte|stadtmitte|zentrum|ortskern|stadtkern|mitte des orts)/i.test(t) &&
        !_rfFeld('str') && _rfFeld('ort')) {
      _rfBlase('ich', escH(t));
      _rfZentrumNehmen();
      return true;
    }
    /* v1305: `_istZustimmung` statt eines Musters, das auf ein einzelnes
       Wort endet — gesprochen sagt niemand nur „ja". */
    if (RF_JA.test(t) || _istZustimmung(t)) {
      _rf.adresseFrage = 0;
      _rfAktionWeg('adresse');
      _rfBlase('ich', escH(t));
      _rfWeiter();
      return true;
    }
    /* v1305: dasselbe für die Ablehnung. „nein stimmt nicht", „nein das
       ist falsch" — auch hier endet der Satz selten beim „nein". */
    if (RF_NEIN_ANGEBOT.test(t) || _istAblehnung(t) ||
        /^(nein|falsch|nicht ganz|so nicht)\b[\s.!,]*$/i.test(t)) {
      _rfBlase('ich', escH(t));
      _rfBlase('co', 'Dann sag mir die Adresse bitte noch einmal — Straße, Hausnummer, Postleitzahl und Ort.');
      /* Die alten Werte raus: sonst mischt sich die falsche Strasse mit
         der neuen Hausnummer. */
      ['str', 'hnr', 'plz', 'ort'].forEach(function (id) { delete _rf.data.fields[id]; });
      _rf.adresseFrage = 0; _rf.adresseGeprueft = 0;
      _rfAktionWeg('adresse');
      _rfStandZeichnen();
      if (ausSprache && _fs.an) _fsHoeren(true);
      return true;
    }
    /* Alles andere ist eine Korrektur — sie geht durch die normale
       Auswertung und ueberschreibt, was dort steht.

       ═══ v2054 · NUR `adresseFrage` FAELLT HIER ═══════════════════
       Hier stand auch `_rf.adresseGeprueft = 0`. Gemeint war: wer die
       Adresse korrigiert, soll die neue bestaetigen. Richtig gedacht -
       nur ist „165 Quadratmeter“ keine Adresskorrektur, und an DIESER
       Stelle ist noch nicht bekannt, was der Satz wirklich enthielt.

       GEMESSEN: die Bestaetigung kam danach wortgleich noch einmal.

       Der Merker faellt jetzt in der Uebernahme-Schleife, und nur
       wenn eines der vier Adressfelder einen ANDEREN Wert bekommt. */
    _rf.adresseFrage = 0;
    _rfAktionWeg('adresse');
    return false;
  }

  /* v1290: Nicht weitergehen, solange jemand redet. Der Recorder laeuft
     durch — wer nachschiebt, soll noch zur GLEICHEN Frage gehoert werden.
     Ohne das landet der Nachschlag bei der naechsten. */
  function _rfWeiterGleich() {
    var versuche = 0;
    (function warte() {
      if (!_rf) return;
      if ((_fsSprichtGerade() || _fs.laeuft > 0) && versuche++ < 40) {
        return setTimeout(warte, 150);
      }
      _rfWeiter();
    })();
  }

  /* Die Namen der Felder eines Blocks, lesbar. */
  function _rfFelderNamen(ids) {
    return (ids || []).map(_rfFeldName).join(', ');
  }
  function _rfWasGesucht(e) { return _rfFelderNamen(e && e.ids); }

  /* ═══ v1281 · Wenn der Nutzer selbst fragt ═════════════════════════════
     Marcels Wunsch: „dann wäre es cool, wenn man ihm vielleicht auch
     einfach Fragen stellen könnte … und dass er darauf dann antwortet zu
     dem Kontext, den er bis dahin hat."

     Der Dialog hat bis hierher nur ZUGEHOERT. Alles, was hereinkam, war
     eine Antwort auf seine Frage. Jetzt muss er unterscheiden: „490 Euro"
     ist eine Antwort, „ist das viel für die Lage?" ist eine Frage.

     Die Unterscheidung ist absichtlich VORSICHTIG: erkannt wird nur, was
     deutlich nach Frage aussieht - Fragezeichen oder ein Fragewort am
     Anfang. Im Zweifel gilt es als Antwort, denn eine falsch als Frage
     verstandene Angabe geht verloren, eine falsch als Angabe verstandene
     Frage steht wenigstens in der Tabelle und faellt auf.

     „Wie hoch ist die Miete?" waere ein Grenzfall - aber wer im Dialog
     nach seiner eigenen Miete fragt, will tatsaechlich eine Auskunft. */
  /* ═══════════════════════════════════════════════════════════════════
     v1324 · EINE HÖFLICHE ANWEISUNG IST KEINE FRAGE
     ═══════════════════════════════════════════════════════════════════
     Marcels Befund (Bild „fehler 2"): er sagt „Kannst du auch aus den
     Einstellungen übernehmen. Keine Maklerprovision." — und der Co-Pilot
     hält einen Vortrag darüber, dass er das könne, übernimmt aber nichts
     und kehrt zur Frage zurück.

     GEMESSEN, warum: `_rfIstFrage` steht in der Prüfkette VOR
     `_rfWillProfil`, und `RF_FRAGEWORT` enthält „kannst du". Der Satz
     wird damit zur Wissensfrage und geht an `/ai/copilot-frage` — eine
     Route, die auskunft gibt und nichts eintragen KANN.

     Dasselbe beim Abruf (Bild „fehler 1"): „Erweiterte
     Marktpreisindikationen abrufen?" endet mit einem Fragezeichen, und
     `_istAbrufWunsch` schliesst Fragezeichen ausdrücklich aus.

     DIE UNTERSCHEIDUNG, die gefehlt hat: Deutsche Höflichkeit kleidet
     Anweisungen in Fragen. „Kannst du das übernehmen?" will keine
     Auskunft über Fähigkeiten, sondern die Handlung. Wer wirklich fragt,
     fragt nach dem WARUM, WIE VIEL oder OB ES SICH LOHNT — nicht nach
     dem OB DU KANNST.

     Die Prüfung steht deshalb VOR `_rfIstFrage` und fängt genau die
     Sätze ab, die eine Handlung verlangen, die wir ausführen können:
     Einstellungen übernehmen, einen Abruf starten, einen Wert setzen. */
  function _istHoeflicheAnweisung(text) {
    var t = String(text || '').trim();
    if (!t) return false;

    /* Es muss etwas geben, das wir TUN können. Ohne erkennbare Handlung
       ist es eine normale Frage und gehört zum Co-Piloten. */
    var handlung = _rfWillProfil(t) || _istAbrufWunsch(t);
    if (!handlung) return false;

    /* Eine echte Wissensfrage bleibt eine. „Warum sind die
       Kaufnebenkosten so hoch?" enthält kein „übernimm", fällt also
       schon oben durch — aber „Was steht in den Einstellungen?" träfe
       `_rfWillProfil` (Quelle + „steht"), und das wäre falsch. */
    if (/^(was|warum|wieso|weshalb|wie ?viel|wie hoch|woher|wo steht)\b/i.test(t)) return false;

    return true;
  }

  var RF_FRAGEWORT = /^(was|wie|wieso|warum|weshalb|wer|wo|wann|welche[rsn]?|kannst du|kannst|koenntest|könntest|erklaer|erklär|rechne|zeig|sag mir|ist das|macht das|lohnt|passt das|waere|wäre|soll ich|hab ich|habe ich)\b/i;

  /* ═══ v1119-WBIT · EIN BEFEHL IST AUCH EINE FRAGE ═══════════════════
     Marcels Befund vom 14.09.2026: „ich hab die Postleitzahl vergessen
     und hab dann gesagt: Hol mir die Postleitzahl. Das hat er nicht
     verstanden. Erst wo ich gesagt hab: Kannst du mir einmal die
     Postleitzahl von Herford besorgen? Dann hat er's gemacht."

     GEMESSEN, warum: „Hol mir die Postleitzahl" hat kein Fragezeichen und
     kein Fragewort — also keine Frage. „hol" ist zwar ein Abrufverb, aber
     „Postleitzahl" steht nicht in RF_ABRUF_SACHE (dort stehen nur die
     Dinge, die DealPilot selbst abruft). Der Satz fiel durch beide Netze
     und wurde als ANTWORT auf die offene Frage gelesen.

     Ein Imperativ am Satzanfang ist im Deutschen dasselbe wie eine Frage
     mit „kannst du" — nur kürzer. Er wird hier genauso behandelt.

     WARUM DAS SICHER IST: geprüft wird nur der SATZANFANG. Eine Angabe
     fängt nie mit „hol" oder „such" an; „300 Euro" und „Baujahr 1975"
     bleiben Antworten. Und die Abrufpfade laufen VORHER — „hol die
     erweiterte Marktpreisindikation" bleibt ein Abruf, kein Gespräch. */
  var RF_BITTE = /^(bitte\s+)?(hol|hole|besorg|besorge|such|suche|finde|find|nenn|nenne|gib\s+mir|sag\s+mir|zeig\s+mir|ermittle|recherchier\w*|prüf|pruef|schau\s+(mal\s+)?nach)\b/i;

  function _rfIstFrage(text) {
    var t = String(text || '').trim();
    if (!t) return false;
    if (/\?\s*$/.test(t)) return true;
    /* v1119-WBIT: „Hol mir die Postleitzahl von Herford" */
    if (RF_BITTE.test(t) && t.split(/\s+/).length >= 3) return true;
    if (RF_FRAGEWORT.test(t) && t.split(/\s+/).length >= 3) return true;
    return false;
  }

  /* ═══════════════════════════════════════════════════════════════════
     v1325 · EINE AUSKUNFT, DIE EINE LÜCKE FÜLLT, WIRD ANGEBOTEN
     ═══════════════════════════════════════════════════════════════════
     Marcels Ziel: „dass der Co-Pilot auf andere Fragen eingeht, auch wenn
     ich Adressen nenne oder nach einer Postleitzahl frage und der Rest
     schon genannt ist, dass er den anderen Teil schon übernimmt und sagt:
     Gut, soll ich dann die Postleitzahl dafür übernehmen?"

     Bisher endete jede Auskunft gleich: Antwort, dann „Zurück zur Frage".
     Wer fragt „Wie ist die Postleitzahl von Herford?", bekommt vier
     Postleitzahlen und darf sie danach selbst abtippen — obwohl Ort und
     Straße längst dastehen und der Co-Pilot die Antwort gerade selbst
     gegeben hat.

     Was hier passiert: nach der Auskunft wird geprüft, ob in der Antwort
     ein Wert für ein Feld steckt, das GERADE OFFEN ist. Wenn ja, wird er
     ANGEBOTEN — nicht gesetzt. Eine Auskunft ist keine Angabe des
     Nutzers, und vier Postleitzahlen für einen Ort sind kein Beleg für
     eine bestimmte Adresse.

     Die Grenze ist wichtig: angeboten wird nur, was der Nutzer mit einem
     Wort annehmen kann, und nur wenn die Antwort GENAU EINEN Kandidaten
     enthält. Bei „32049, 32051, 32052 und 32053" fragt der Co-Pilot
     lieber, welche es ist, als eine davon zu raten. */
  function _rfAuskunftNutzen(antwort, fertig) {
    var _melde = function (ja) { try { if (typeof fertig === 'function') fertig(!!ja); } catch (e) {} };
    if (!_rf || !antwort) return _melde(false);
    var e = _rf.offen[_rf.i];
    if (!e || !e.ids || !e.ids.length) return _melde(false);

    /* Nur Felder, die jetzt gefragt sind UND noch leer. */
    var offen = e.ids.filter(function (id) {
      var v = _rf.data.fields[id];
      if (v != null && String(v).trim() !== '') return false;
      var el = document.getElementById(id);
      return !(el && String(el.value || '').trim() !== '');
    });
    if (!offen.length) return;

    var kat = (_rf.catalog || []).filter(function (c) { return offen.indexOf(c.id) >= 0; });
    if (!kat.length) return;

    var txt = String(antwort).replace(/\s+/g, ' ').trim();
    if (txt.length < 12) return _melde(false);

    Auth.apiCall('/ai/extract-text', {
      method: 'POST',
      body: { text: txt.slice(0, 1200), catalog: kat, kontext: _rfKontext() }
    }).then(function (r) {
      if (!_rf) return _melde(false);
      var f = (r && r.fields) || {};
      var treffer = Object.keys(f).filter(function (id) {
        return offen.indexOf(id) >= 0 && f[id] != null && String(f[id]).trim() !== '';
      });
      if (!treffer.length) return _melde(false);

      _rf.auskunftVorschlag = { werte: {} };
      var teile = treffer.map(function (id) {
        _rf.auskunftVorschlag.werte[id] = f[id];
        return '<b>' + escH(_rfFeldName(id)) + ': ' + escH(String(f[id])) + '</b>';
      });
      _rfBlase('co', '...Soll ich ' + teile.join(' und ') + ' so übernehmen? '
        + '<span style="opacity:.75">Sag <b>ja</b> — oder nenn mir den richtigen Wert.</span>');
      _rfAktion('auskunft', 'Aus meiner eigenen Antwort — du kannst sie jederzeit überschreiben.',
                'Übernehmen');
      _melde(true);
    }).catch(function () { _melde(false); });
  }

  /* ═══════════════════════════════════════════════════════════════════
     v1378 (C2) · ZWEI BEGLEITTOENE
     ═══════════════════════════════════════════════════════════════════
     Marcels Anforderung: ein LERNMODUS, der erklaert, wozu eine Angabe
     gebraucht wird, und ein INVESTOR-MODUS, der knapp bleibt - jederzeit
     umschaltbar.

     Der Ton aendert ZWEI Dinge und sonst nichts:
       1. die Laenge und Tiefe der KI-Auskunft (Parameter `modus`),
       2. ob unter einer Frage steht, WOZU sie gestellt wird (`wozu`).

     WAS ER NICHT AENDERT: welche Fragen kommen, welche Werte gelten, was
     gerechnet wird. Ein Modus, der den Inhalt aendert, waere kein Ton
     mehr, sondern eine zweite Anwendung.

     Er wird GEMERKT - wer einmal auf knapp gestellt hat, will nicht bei
     jedem Objekt neu umschalten. Der Aufnahmeweg ("frei erzaehlen" gegen
     "frag mich durch") wird bewusst nicht gemerkt (v1275); das ist eine
     Entscheidung fuer DIESES Objekt. Der Ton ist eine ueber die Person. */
  var MODUS_KEY = 'dp_rf_modus';
  var MODUS_NAME = { lernen: 'Lernmodus', normal: 'Normal', profi: 'Investor-Modus' };
  var MODUS_FOLGE = ['lernen', 'normal', 'profi'];

  function _rfModus() {
    if (_rf && _rf.modus) return _rf.modus;
    var m = null;
    try { m = localStorage.getItem(MODUS_KEY); } catch (e) {}
    return (m === 'lernen' || m === 'profi') ? m : 'normal';
  }

  function _rfModusSetzen(m, stumm) {
    if (MODUS_FOLGE.indexOf(m) < 0) m = 'normal';
    if (_rf) _rf.modus = m;
    try { localStorage.setItem(MODUS_KEY, m); } catch (e) {}
    if (!stumm) {
      _rfBlase('co', '<span style="opacity:.8">Ton: <b>' + escH(MODUS_NAME[m]) + '</b> — ' +
        escH(m === 'lernen'
          ? 'ich sage jetzt bei jeder Frage dazu, wozu die Angabe gebraucht wird, und erkläre ausführlicher.'
          : m === 'profi'
          ? 'ich halte mich kurz: Zahl und Folge, ohne Begriffserklärung.'
          : 'normale Länge, ohne Zusatzerklärungen.') + '</span>');
    }
    _rfTonKnopf();
    _rfDranZeichnen();
    /* Die offene Frage kommt mit dem neuen Ton wieder - sonst wirkt der
       Wechsel erst bei der naechsten Frage, und das sieht nach nichts aus.

       ═══ v2050a · NUR, WENN SCHON GEFRAGT WURDE ═══════════════════
       GEMESSEN am Verlauf: beim Einstieg stand die erste Frage
       zweimal da, und die erste Kopie kam VOR der Antwort des
       Nutzers - `_rfErfahrungGewaehlt` ruft `_rfModusSetzen`, und das
       stellte hier eine Frage, die noch gar nicht an der Reihe war.
       Danach stellte der regulaere Ablauf sie noch einmal.

       `abschlussOffen`/`nachfassOffen` fassen den Fall nicht: am
       Anfang ist beides falsch und `_rf.i` ist 0, genau wie bei der
       ersten Frage. Aus dem Zustand allein ist nicht ablesbar, ob
       schon gefragt WURDE - deshalb der Merker aus
       `_rfFrageAnheften`.

       Der Satz oben bleibt richtig: wer MITTEN im Lauf den Ton
       wechselt, bekommt seine offene Frage weiter neu. */
    if (_rf && _rf.gefragt && !_rf.abschlussOffen && !_rf.nachfassOffen) _rfFrageNochmal();

  }


  /* Der Knopf sagt, was gerade gilt - nicht, was er tut. Ein Schalter, der
     "Lernmodus" heisst, waehrend der Lernmodus laeuft, ist mehrdeutig; einer,
     der den Zustand zeigt, ist es nicht. Was der Klick tut, steht im title. */
  function _rfTonKnopf() {
    var b = $('vi-rf-ton'); if (!b) return;
    var m = _rfModus();
    b.textContent = (m === 'lernen' ? '🎓 ' : m === 'profi' ? '⚡ ' : '○ ') + MODUS_NAME[m];
    b.setAttribute('data-ton', m);
  }

  function _rfModusWeiter() {

    var i = MODUS_FOLGE.indexOf(_rfModus());
    _rfModusSetzen(MODUS_FOLGE[(i + 1) % MODUS_FOLGE.length]);
  }

  function _rfFrageBeantworten(text) {

    _rfBlase('ich', escH(text));
    _rfMelden('', true);
    return Auth.apiCall('/ai/copilot-frage', {
      method: 'POST',
      body: { frage: text, kontext: _rfKontextKlar() || _rfKontext(), modus: _rfModus() }
    }).then(function (r) {
      _rfDenkt(false);
      _rfBlase('co', escH((r && r.antwort) || 'Dazu weiß ich gerade nichts.'));
      /* Nach der Auskunft geht es weiter, wo es aufgehoert hat - die Frage,
         die offen war, ist immer noch offen. */
      var e = _rf.offen[_rf.i];
      /* v1325b: Erst pruefen, ob die eigene Antwort die offene Frage schon
         beantwortet - dann ist "Zurueck zur Frage" die falsche Zeile. Sie
         kommt nur, wenn KEIN Vorschlag zustande kam; sonst setzt
         _rfAuskunftNutzen selbst den naechsten Satz. Gemessen: vorher stand
         "Zurueck zur Frage" ueber dem Angebot, und der Nutzer las zuerst
         die Aufforderung und dann erst die Abkuerzung. */
      try {
        _rfAuskunftNutzen((r && r.antwort) || '', function (hatVorschlag) {
          if (!hatVorschlag && e) {
            _rfBlase('co', '<span style="opacity:.7">Zurück zur Frage:</span> ' + escH(e.frage));
          }
        });
      } catch (ex) {
        if (e) _rfBlase('co', '<span style="opacity:.7">Zurück zur Frage:</span> ' + escH(e.frage));
      }
      if (_fs.an && _fs.stream) _fsHoeren(true);
    }).catch(function (err) {
      _rfDenkt(false);
      _rfBlase('co', escH((err && err.message) || 'Das konnte ich gerade nicht beantworten.'));
      if (_fs.an && _fs.stream) _fsHoeren(true);
    });
  }

  /* v1288 · Ein Angebot annehmen darf man auch SAGEN. Erkannt wird nur
     eine klare, alleinstehende Zusage — „ja, hol den mal" ja, „ja, der
     Bodenrichtwert liegt bei 320" nein. Im Zweifel gilt der Satz als
     Angabe: eine falsch als Zusage verstandene Zahl waere verloren, ein
     nicht erkanntes Ja kostet nur einen Klick. */
  var RF_JA = /^(ja|jo|jup|klar|gerne|gern|okay|ok|mach(\s+(das|mal))?|los|bitte|hol(\s+(sie|ihn|das|den|mal))?|holen|unbedingt|auf jeden fall|ja bitte|ja gerne|ja klar)\b[\s.!,]*$/i;
  var RF_NEIN_ANGEBOT = /^(nein|nee|ne|danke|nein danke|kein bedarf|brauch(e)? ich nicht|lass mal|lass(en)? wir|sp(ä|ae)ter|nicht n(ö|oe)tig|ohne)\b[\s.!,]*$/i;

  /* ═══ v1305 · „ja stimmt" ist auch ein Ja ═══════════════════════════════
     Marcels Befund vom 11.09.2026: „dann hab ich die Adresse diktiert, er
     fragt ‚Stimmt das so?‘, ich sage ‚ja stimmt‘ — und er fängt wieder an,
     nach der Adresse zu fragen. Die Bestätigung muss auch per Sprache
     gehen."

     `RF_JA` verlangt, dass der Satz MIT dem Ja ENDET (`\b[\s.!,]*$`).
     „ja stimmt" hat ein Wort zu viel; das zweite Muster verlangte
     „stimmt" am ANFANG. Der Satz fiel durch beide, galt damit als
     Korrektur, ging an die Auswertung — und die fand in „ja stimmt" keine
     Adresse. Also kam die Frage noch einmal.

     GESPROCHEN SAGT NIEMAND NUR „JA". Man sagt „ja stimmt", „ja genau so",
     „passt so", „jo, richtig". Ein Muster, das auf ein einzelnes Wort
     endet, ist für getippte Antworten gebaut, nicht für gesprochene.

     `_istZustimmung` prüft deshalb, ob der Satz AUSSCHLIESSLICH aus
     Zustimmungswörtern besteht — in beliebiger Zahl und Folge.

     DIE GRENZE IST WICHTIG: „ja, aber die Hausnummer ist zwölf" darf KEINE
     Bestätigung sein. Deshalb steigt die Prüfung bei jedem Wort aus, das
     nicht in der Liste steht — und Ziffern stehen nie darin. Ein „aber"
     ebenso wenig. Wer einschränkt, bestätigt nicht. */
  var RF_ZU_WORT = /^(ja|jo|jup|jawohl|yep|yes|genau|stimmt|stimmts|richtig|korrekt|passt|passt?e|perfekt|super|prima|gut|klar|sicher|absolut|exakt|so|das|es|ist|war|alles|voll|total|sehr|schon|damit|einverstanden|bestaetigt|best(ä|ae)tigt|ok|okay|okey|joa|mhm|hm|aha|eben)$/i;

  /* Das Gegenstück. Wer „nein, stimmt nicht" sagt, lehnt ab — auch wenn
     „nicht" darin steht, das die Zustimmung ausschliesst. Deshalb eine
     eigene Wortliste statt einer Verneinung der ersten.

     Ziffern beenden auch hier die Prüfung: „nein, Hausnummer zwölf" ist
     eine Korrektur mit Inhalt und gehört an die Auswertung, nicht in die
     Schleife „sag es noch einmal". */
  var RF_AB_WORT = /^(nein|nee|ne|n(ö|oe)|falsch|nicht|nichts|stimmt|so|das|es|ist|war|leider|garnicht|gar|quatsch|unsinn|bl(ö|oe)dsinn|daneben|vertan|versprochen|ganz)$/i;

  function _istAblehnung(text) {
    var t = String(text || '').trim();
    if (!t) return false;
    if (/\d/.test(t)) return false;
    var worte = t.toLowerCase().replace(/[.,!?;:„“"']/g, ' ').split(/\s+/).filter(Boolean);
    if (!worte.length || worte.length > 6) return false;
    var kern = 0;
    for (var i = 0; i < worte.length; i++) {
      if (!RF_AB_WORT.test(worte[i])) return false;
      if (/^(nein|nee|ne|n(ö|oe)|falsch|quatsch|unsinn|bl(ö|oe)dsinn|daneben)$/i.test(worte[i])) kern++;
    }
    return kern > 0;
  }

  function _istZustimmung(text) {
    var t = String(text || '').trim();
    if (!t) return false;
    if (/\d/.test(t)) return false;              /* Zahlen = Korrektur */
    if (/\b(aber|jedoch|allerdings|nur|au(ss|ß)er|nicht|kein)\b/i.test(t)) return false;
    var worte = t.toLowerCase().replace(/[.,!?;:„“"']/g, ' ').split(/\s+/).filter(Boolean);
    if (!worte.length || worte.length > 6) return false;
    /* Mindestens EIN echtes Zustimmungswort — „so ist das" allein wäre
       sonst eine Bestätigung, obwohl darin keine steht. */
    var kern = 0;
    for (var i = 0; i < worte.length; i++) {
      if (!RF_ZU_WORT.test(worte[i])) return false;
      if (/^(ja|jo|jup|jawohl|yep|yes|genau|stimmt|stimmts|richtig|korrekt|passt|perfekt|einverstanden|ok|okay|okey|exakt|absolut)$/i.test(worte[i])) kern++;
    }
    return kern > 0;
  }

  function _rfVorabErkennen(text, ausSprache) {
    var t = String(text || '').trim();
    if (!t) return true;

    /* v1291: Die Adress-Rueckfrage hat Vorrang vor allem anderen. */
    if (_rf.adresseFrage && _rfAdresseAntwort(t, ausSprache)) return true;
    /* v1376b (C7): Ein offener Widerspruch steht VOR der Feldauswertung -
       aber nur fuer Saetze, die ihn eindeutig beantworten. Alles andere
       faellt durch und bleibt eine normale Antwort auf die Frage. */
    if (_rf.konfliktOffen && _rfKonfliktAntwort(t, false)) return true;
    /* v1307: Der Bericht-Vorschlag ebenso - "ja" heisst dort etwas
       anderes als bei einer Feldfrage. */

    if (_rf.berichtOffen && _rfBerichtAntwort(t, ausSprache)) return true;
    /* v1309: "ja" auf den Marktwert-Vorschlag zur Bankbewertung. */
    if (_rf.mwVorschlag && (RF_JA.test(t) || _istZustimmung(t))) {
      var mv = _rf.mwVorschlag; _rf.mwVorschlag = null;
      _rfBlase('ich', escH(t));
      /* v3003a · nie mehr als Bankbewertung: die Marktpreisindikation geht als Marktwert mit Herkunft
         „Marktpreisindikation“ an svwert - und nur, wenn dort noch nichts steht (wertangabe.js) */
      var _svAlt = (_rf.data.fields || {}).svwert;
      if (_svAlt === undefined || _svAlt === null || _svAlt === '') {
        _rfSetzen('svwert', mv.wert, 'Marktpreisindikation (als Näherung)');
        _rfSetzen('svw_herkunft', 'indikation', 'Marktpreisindikation');
      }
      _rfBlase('co', 'Übernommen: <b>' + escH(mv.text) + '</b> — als Marktwert mit der Herkunft ' +
        '„Marktpreisindikation“, nicht als Bankbewertung.');
      _rfStandZeichnen();
      _rfWeiterGleich();
      return true;
    }
    /* v1291: Steht ein Angebot in der Aktionsleiste, ist „ja" die Antwort
       darauf. EIN Weg fuer alle Angebote — vorher hatte jedes seinen
       eigenen, und einer davon vergass die Fortsetzung (v1290). Wer die
       Aktion beim Namen nennt („hol den Bodenrichtwert"), bekommt sie
       auch dann, wenn mehrere offenstehen. */
    /* v1305: auch hier ein gesprochenes „ja gerne, mach das" statt nur „ja". */
    /* ═══ v1119-WSKIP · „Nee, überspringen" ist die zweite Antwort ══════
       Zum Angebot gehören zwei Antworten, nicht eine. Bisher gab es nur
       den Ja-Weg; ein „nein danke" fiel durch und wurde als Antwort auf
       die Feldfrage gelesen — bei „Bodenrichtwert?" hätte das beinahe
       „kein Bodenrichtwert" bedeutet.

       Die Prüfung steht VOR dem Ja-Weg und greift nur, wenn ein ABRUF
       offensteht: bei einem Widerspruch (knf_) ist „nein" keine Antwort,
       und beim Nachtragen auch nicht. */
    if ((_rf.aktionen || []).some(function (a) {
          return a.art === 'markt' || a.art === 'markt2'
              || a.art === 'brw' || a.art === 'lage';
        })
        && !_rf.konfliktOffen
        /* v2368 · Steht zugleich das Feinheiten-Angebot offen, meint
           „Nein, das reicht" / „fertig" DIESES - gemessen in der
           Modul-25-Aufnahme landete es beim Markt-Angebot. */
        && !(_rf.tiefeOffen && /(reicht|fertig|passt so|genug)/i.test(t))
        && /^(nein|nee|ne|nö|noe|nicht n(ö|oe)tig|lass (das|es)|brauch(e)? ich nicht|(ü|ue)berspring\w*|sp(ä|ae)ter)\b/i.test(t)) {
      _rfAktionKlick('ueberspringen');
      return true;
    }
    if ((_rf.aktionen || []).length && (RF_JA.test(t) || _istZustimmung(t))) {
      /* v1327: was der Satz SONST noch trug, geht nicht verloren. */
      if (_rfAktionJa(t)) { _rfRestNachAktion(t); return true; }
    }
    /* v1309: „Ja, hol den Bodenrichtwert ab" — Verb und Sache stehen
       mitten im Satz, nicht am Anfang und nicht am Ende. Steht die Quelle
       drin („aus den Einstellungen"), ist es keiner. */
    if (_istAbrufWunsch(t) && !/(einstellung|profil|vorgabe|voreinstellung)/i.test(t)) {
      /* v1327: was der Satz SONST noch trug, geht nicht verloren. */
      if (_rfAktionJa(t)) { _rfRestNachAktion(t); return true; }
    }
    /* v1306: „nimm" ist zweideutig. „Nimm den Bodenrichtwert" meint einen
       Abruf, „nimm die aus den Einstellungen" die Profil-Übernahme —
       GEMESSEN im Durchlauf: der zweite Satz landete hier und der Co-Pilot
       fragte, welchen Abruf er holen soll.

       Wo eine Quelle genannt wird, ist es kein Abruf-Befehl. Die Prüfung
       auf die Übernahme-Absicht steht weiter unten und bekommt den Satz
       jetzt zu sehen. */
    /* ═══ v1326 · "Bodenrichtwert 300" ist eine ANGABE ════════════════
       Im Durchlauf gemessen: "Bodenrichtwert 300, Grundstueck 1000
       Quadratmeter, Miteigentumsanteil 20 Prozent" loeste den BORIS-Abruf
       aus - weil der Satz mit dem Wort "bodenrichtwert" BEGINNT. Der
       amtliche Wert kam (190 EUR/m2), und die beiden anderen Zahlen des
       Satzes fielen unter den Tisch: "Noch offen: Grundstuecksflaeche,
       Miteigentumsanteil."

       Ein Schlagwort am Satzanfang ist kein Befehl, wenn eine ZAHL
       dahinter steht. "Bodenrichtwert" allein will den Abruf,
       "Bodenrichtwert 300" nennt ihn. */
    if ((_rf.aktionen || []).length > 1 &&
        !/(einstellung|profil|vorgabe|voreinstellung|standard)/i.test(t) &&
        !/^\s*(?:hol|nimm|mach|recherchier\w*|bodenrichtwert|die lage|marktpreis\w*)\W{0,3}\d/i.test(t) &&
        /^(hol|nimm|mach|recherchier|bodenrichtwert|die lage|marktpreis)/i.test(t)) {
      /* v1327: was der Satz SONST noch trug, geht nicht verloren. */
      if (_rfAktionJa(t)) { _rfRestNachAktion(t); return true; }
    }
    /* v1291b: „nein danke" raeumt die Angebote weg, ohne die Frage zu
       ueberspringen. Wer ein Angebot ablehnt, will nicht die Frage
       ueberspringen — er will nur den Abruf nicht. */
    if ((_rf.aktionen || []).length && (RF_NEIN_ANGEBOT.test(t) || _istAblehnung(t))) {
      /* v1376 (C7): Steht ein Widerspruch offen, ist "nein" keine Absage an
         ein Angebot, sondern eine Entscheidung: es bleibt bei der eigenen
         Angabe. Alles stumm wegzuraeumen waere hier das Schlimmste - der
         Nutzer haette nie erfahren, wie es ausging. */
      if (_rf.konfliktOffen) { _rfBlase('ich', escH(t)); _rfAktionKlick('knf_alt'); return true; }
      _rf.abrufOffen = null;
      (_rf.aktionen || []).slice().forEach(function (a) { _rfAktionWeg(a.art); });

      _rfBlase('ich', escH(t));
      _rfBlase('co', '<span style="opacity:.7">Alles klar — dann frage ich die Werte ganz normal ab.</span>');
      if (ausSprache && _fs.an) _fsHoeren(true);
      return true;
    }
    /* v1288: Am Abschluss steht keine Feldfrage mehr offen. Eine Zusage
       fuehrt zur Tabelle, alles andere ist eine FRAGE — dort will niemand
       mehr Werte nennen, dort will man wissen, was die Zahlen bedeuten.
       Genau das war Marcels Wunsch: „dass man aber auch andere Sachen
       fragen kann dann zu der Wohnung." */
    if (_rf.abschlussOffen) {
      if (RF_JA.test(t) || _istZustimmung(t) ||
          /^(weiter|(ü|ue)bersicht|zur (tabelle|(ü|ue)bersicht)|fertig|passt|(ü|ue)bernehmen)\b[\s.!,]*$/i.test(t)) {
        _rfBlase('ich', escH(t));
        _rfZurTabelle();
        return true;
      }
      _rfFrageBeantworten(t);
      return true;
    }



    /* ═══ v1377 (C5) · Das Nachfass-Angebot ═══════════════════════════
       "Ja" fuehrt in die zweite Runde, "nein" zum Abschluss. Ohne den
       Nein-Weg haette der Nutzer an einem Angebot gehangen, das nur einen
       Knopf hat - und "nein danke" haette die Knoepfe geraeumt, ohne
       irgendwohin zu fuehren. */
    if (_rf.nachfassOffen) {
      if (RF_JA.test(t) || _istZustimmung(t) ||
          /^(ja|klar|gerne|gern|okay|ok|mach|los|nachtragen|weiter)\b/i.test(t)) {
        _rfBlase('ich', escH(t));
        _rfNachfassStarten();
        return true;
      }
      if (RF_NEIN.test(t) || _istAblehnung(t) ||
          /^(nein|nee|reicht|fertig|passt so|das reicht|(ü|ue)bersicht|lass)\b/i.test(t)) {
        _rf.nachfassOffen = 0;
        _rfAktionWeg('nachfass');
        _rfBlase('ich', escH(t));
        _rfBlase('co', '<span style="opacity:.7">Alles klar — was offen bleibt, zählt im ' +
          'Score weder für dich noch gegen dich.</span>');
        _rfFertig(true);
        return true;
      }
    }

    /* v1287: Steht die Feinheiten-Frage offen, ist „ja" die Antwort darauf -
       nicht eine Angabe zu einem Feld. Auch gesprochen. */

    if (_rf.tiefeOffen) {
      if (/^(ja|jo|klar|gerne|gern|okay|ok|mach|weiter ins detail|los)\b/i.test(t)) {
        _rf.tiefeOffen = 0;
        var jb = $('vi-rf-tiefe-ja'); if (jb) jb.remove();
        _rfBlase('ich', escH(t));
        _rfTiefeStarten();
        return true;
      }
      if (RF_NEIN.test(t) || /^(nein|nee|reicht|fertig|passt so|das reicht)\b/i.test(t)) {
        _rf.tiefeOffen = 0;
        _rfBlase('ich', escH(t));
        _rfFertig(true);
        return true;
      }
    }

    /* ═══ v1378 (C2) · Den Ton sagt man, statt ihn zu suchen ═══════════
       "Erklär mir das genauer" ist die natuerlichere Bitte als ein Knopf
       in der Nebenleiste. Eng gefasst: nur kurze Saetze, die aus nichts
       anderem bestehen - "erklaer mir den Zustand der Wohnung" ist eine
       Frage zum Objekt, kein Moduswechsel. */
    if (t.split(/\s+/).length <= 6) {
      if (/^(?:kannst du |bitte |jetzt )?(?:etwas |mehr |bitte )?(?:ausf(ü|ue)hrlicher|genauer erkl(ä|ae)ren|mehr erkl(ä|ae)ren|lernmodus|lern-?modus|erkl(ä|ae)rmodus)\b[\s.!,]*$/i.test(t)) {
        _rfBlase('ich', escH(t)); _rfModusSetzen('lernen'); return true;
      }
      if (/^(?:bitte |jetzt )?(?:k(ü|ue)rzer|kurz fassen|knapper|knapp halten|investor-?modus|profi-?modus|schneller durch)\b[\s.!,]*$/i.test(t)) {
        _rfBlase('ich', escH(t)); _rfModusSetzen('profi'); return true;
      }
      if (/^(?:bitte |wieder )?(?:normal|normaler ton|standard|wie vorher)\b[\s.!,]*$/i.test(t)) {
        _rfBlase('ich', escH(t)); _rfModusSetzen('normal'); return true;
      }
    }

    /* ═══ v1309 · Navigation per Sprache ══════════════════════════════════

       Marcels Wunsch: „Ich möchte überspringen oder weiter oder ich möchte
       auch eine Frage zurückspringen."

       Steht VOR der Feldauswertung: „zurück" ist ein Befehl, kein Wert.
       Und eng gefasst — nur kurze Sätze, die AUS NICHTS ANDEREM bestehen.
       „Zurück zur Hauptstraße" wäre sonst ein Sprung statt einer Adresse. */
    if (t.split(/\s+/).length <= 5) {
      var zurueck = t.match(/^\s*(?:(?:geh|gehe|spring|springe|ich m(ö|oe)chte|kannst du)\s+)?(?:eine?\s+)?(?:frage\s+)?zur(ü|ue)ck(?:\s+(?:zur|zum)\s+(?:letzten|vorigen|vorherigen)\s+frage)?\s*[.!,]*$/i);
      if (zurueck) { _rfBlase('ich', escH(t)); _rfZurueck(1); return true; }
      if (/^\s*(?:zwei|2)\s+fragen?\s+zur(ü|ue)ck\s*[.!,]*$/i.test(t)) {
        _rfBlase('ich', escH(t)); _rfZurueck(2); return true;
      }
      /* „weiter" und „überspringen" meinen dasselbe: diese Frage ohne
         Antwort lassen. `_rfUeberspringen` setzt den Strich in der
         Übersicht — so bleibt nachvollziehbar, was offen blieb. */
      if (/^\s*(?:weiter|(ü|ue)berspringen|(ü|ue)berspring|(ü|ue)bersprich|n(ä|ae)chste\s+frage|skip|lass\s+(?:das|die|den)\s+aus)\s*[.!,]*$/i.test(t)) {
        _rfBlase('ich', escH(t));
        _rfUeberspringen(true);
        return true;
      }
    }

    /* v1324: Eine hoefliche Anweisung geht VOR die Fragepruefung.
       "Kannst du aus den Einstellungen uebernehmen" will keine Auskunft
       ueber Faehigkeiten, sondern die Handlung. Faellt sie hier durch,
       landet sie bei /ai/copilot-frage - einer Route, die Auskunft gibt
       und nichts eintragen KANN. */
    var _hoeflich = _istHoeflicheAnweisung(t);
    if (_hoeflich && _istAbrufWunsch(t) && (_rf.aktionen || []).length) {
      /* v1327: was der Satz SONST noch trug, geht nicht verloren. */
      if (_rfAktionJa(t)) { _rfRestNachAktion(t); return true; }
    }
    /* ═══ v2052 · ERST DIE FELD-ERKLAERUNG, DANN DIE FREIE FRAGE ══════
       Steht VOR `_rfIstFrage`: „erklaer mir das" IST eine Frage, und
       ohne diese Zeile faengt der freie Weg sie ab und raet ein Thema.
       Gemessen: bei der Adressfrage kam eine DSCR-Erklaerung. */
    if (RF_ERKLAER.test(t) && _rf.offen && _rf.offen[_rf.i]) {
      _rfErklaerZeigen(t);
      return true;
    }
    /* 1. Frage? Dann beantworten statt eintragen. */
    if (!_hoeflich && _rfIstFrage(t)) { _rfFrageBeantworten(t); return true; }

    /* 2. Verneinung: „haben wir nicht", „kommt nicht in Frage", „weiter".
          v1358: auch „Investmentthese habe ich keine" - Thema vorne,
          Verneinung hinten. Das zweite Muster verlangt zusaetzlich, dass
          der Satz das gefragte Thema nennt. */
    if (_rfIstVerneinung(t) ||
        _rfThemaVerneint(t, (_rf.offen || [])[_rf.i])) {   /* v1288b: auch satzweise */

      _rfBlase('ich', escH(t));
      _rfUeberspringen(true);
      return true;
    }

    /* 3. v1286 · „… aus den Einstellungen übernehmen" — in beliebiger
       Wortstellung. Ist der Satz damit erschöpft (kurze Zusage), sind wir
       fertig. Trägt er noch mehr („Eigenkapital sind 10 % vom Kaufpreis"),
       wird das Profil eingetragen UND der Satz danach ausgewertet: was
       ausdrücklich gesagt wurde, gewinnt gegen die Vorbelegung. */
    if (_rfWillProfil(t)) {
      var pv = _rfProfilEintragen();
      _rfBlase('ich', escH(t));
      /* v1298: Kein Vorschlag da? Dann steht vielleicht eine VORBELEGUNG im
         Feld — „kann genauso bleiben" meint genau die. Und wenn auch die
         fehlt, wird das gesagt, statt so zu tun, als sei etwas passiert.
         Vorher lief beides in denselben Satz „Übernommen", auch wenn
         nichts übernommen wurde. */
      if (!pv) {
        var e0 = _rf.offen[_rf.i];
        var vb = e0 ? _rfVorschlag(e0) : null;
        if (vb) {
          _rf.data.fields[e0.ids[0]] = vb;
          if (!_rf.quelle) _rf.quelle = {};
          _rf.quelle[e0.ids[0]] = 'Vorbelegung, von dir bestätigt';
          _rfBlase('co', 'Bleibt bei <b>' + escH(_rfLesbar(vb, e0)) + '</b> — in der Tabelle kannst du das noch ändern.');
        } else {
          _rfBlase('co', 'Dazu ist in deinen Einstellungen nichts hinterlegt, und im Feld steht auch ' +
            'noch nichts. Sag mir einen Wert, oder sag <b>überspringen</b> — dann lasse ich es offen.');
          _rfDranZeichnen();
          return true;   /* NICHT weitergehen: die Frage ist unbeantwortet */
        }
        _rfStandZeichnen();
        _rfWeiter();
        return true;
      }
      var nurZusage = t.split(/\s+/).length <= 8;
      if (nurZusage) {
        _rfBlase('co', 'Übernommen — in der Tabelle kannst du sie noch ändern.');
        _rfStandZeichnen();
        _rfWeiter();
        return true;
      }
      /* Weiter im Text: derselbe Satz geht zusätzlich an die Auswertung. */
      _rf.profilSchonDrin = 1;
      _rfMelden('', true);
      _rfAuswerten(t, ausSprache);
      return true;
    }
    return false;
  }

  /* v1286: Ein Weg für beide Eingaben - getippt und gesprochen laufen
     seit jeher durch dieselbe Auswertung, aber an zwei Stellen im Code.
     Zwei Stellen heisst zwei Verhaltensweisen, sobald eine sich aendert. */
  /* ═══════════════════════════════════════════════════════════════════
     v1315 · „DIE ADRESSE PASST SO" — EINE BESTÄTIGUNG GILT FÜR ALLES,
             WAS ZUM BEGRIFF GEHÖRT
     ═══════════════════════════════════════════════════════════════════
     Marcels Befund vom 11.09.2026: „der sprechlauf sollte auch so schlau
     sein zu verstehen dass wenn ich frage ob die plz so ist und er ja
     sagt dass er straße und hausnummer und ort auch übernimmt wenn ich
     sage dass die adresse so passt. … das ist kein schlauer Agent."

     Er hat recht, und der Grund ist gemessen: an die Auswertung ging
     `_rfKontext()` — eine feste Liste von SECHZEHN Feld-Ids, ohne
     Hausnummer, ohne Objektart, ohne die Information, was davon woher
     kam. Dazu der Katalog des gerade offenen Blocks. Ein Modell, das
     einen Zettel mit 16 Zahlen bekommt, KANN nicht wissen, dass „die
     Adresse passt" vier Felder freigibt, von denen drei nicht auf dem
     Zettel stehen.

     Zwei Dinge ändern das:

     1. Der Kontext wird vollständig (siehe `_rfKontext`) — alles, was
        bekannt ist, mit Feld-Id und Herkunft.

     2. Diese Funktion hier. Sie läuft VOR der Auswertung durch das
        Modell und fängt den Fall ab, in dem jemand einen BEGRIFF
        bestätigt statt einen Wert zu nennen. Der Begriff wird auf seine
        Felder abgebildet; was im Formular oder aus dem Import schon
        dasteht, gilt damit als gesagt.

     WARUM IM CODE UND NICHT IM PROMPT: eine Bestätigung darf nichts
     erfinden. Sie übernimmt ausschliesslich Werte, die bereits
     dastehen — aus dem Formular, aus dem Exposé, aus einem Abruf. Ein
     Modell, das „die Adresse stimmt" liest, könnte eine plausible
     Hausnummer ergänzen. Diese Funktion kann das nicht. */

  var RF_GRUPPEN = [
    { wort: /\b(adresse|anschrift|lage des objekts|wohnort)\b/i,
      ids: ['str', 'hnr', 'plz', 'ort'], name: 'Adresse' },
    { wort: /\b(objektdaten|eckdaten|die daten|grunddaten|das objekt)\b/i,
      ids: ['objart', 'wfl', 'zimmer', 'baujahr', 'etage'], name: 'Objektdaten' },
    { wort: /\b(finanzierung|darlehen|kredit|konditionen)\b/i,
      ids: ['ek', 'd1z', 'd1t', 'd1_bindj'], name: 'Finanzierung' },
    { wort: /\b(kaufnebenkosten|nebenkosten|erwerbsnebenkosten)\b/i,
      ids: ['makler_p', 'notar_p', 'gba_p', 'gest_p'], name: 'Kaufnebenkosten' },
    { wort: /\b(miete|mieteinnahmen|einnahmen)\b/i,
      ids: ['nkm', 'ze'], name: 'Mieteinnahmen' },
    { wort: /\b(hausgeld|bewirtschaftung)\b/i,
      ids: ['hg_ul', 'hg_nul'], name: 'Hausgeld' },
    { wort: /\b(grundst(ü|ue)ck|boden)\b/i,
      ids: ['brw', 'gsfl', 'mea'], name: 'Grundstück' },
    { wort: /\b(lage|umgebung)\b/i,
      ids: ['makrolage', 'mikrolage'], name: 'Lage' }
  ];

  /* Steht zu dieser Id schon ein Wert — im Gespräch oder im Formular? */
  function _rfWertDa(id) {
    var f = (_rf && _rf.data && _rf.data.fields) || {};
    if (f[id] !== undefined && f[id] !== null && f[id] !== '') return f[id];
    var el = document.getElementById(id);
    if (!el) return null;
    if (el.type === 'checkbox') return el.checked ? true : null;
    var v = String(el.value || '').trim();
    return v || null;
  }

  /**
   * _rfBestaetigungUebertragen(text) -> false | Anzahl übernommener Felder
   *
   * Gibt false zurück, wenn der Satz keine Bestätigung ist oder nichts zu
   * übernehmen war — dann läuft die normale Auswertung wie bisher.
   */
  function _rfBestaetigungUebertragen(text) {
    if (!_rf) return false;
    var t = String(text || '').trim();
    if (!t) return false;

    /* Nur eine reine Bestätigung. Steht eine Zahl im Satz, ist es eine
       Korrektur — „ja, 450" bestätigt nichts, es setzt 450. */
    if (/\d/.test(t)) return false;

    /* Welche Gruppe ist gemeint? Ohne Begriff bleibt es der aktuelle
       Block — dafür gibt es den Weg weiter unten. */
    var gruppe = null;
    for (var g = 0; g < RF_GRUPPEN.length; g++) {
      if (RF_GRUPPEN[g].wort.test(t)) { gruppe = RF_GRUPPEN[g]; break; }
    }

    /* Ist das überhaupt eine Zustimmung? „passt", „stimmt so", „ja genau".
       `_istZustimmung` verlangt, dass der GANZE Satz aus Zustimmungswörtern
       besteht — „die Adresse passt so" tut das nicht, weil „Adresse"
       darin vorkommt. Steht ein Gruppenbegriff im Satz, prüfen wir
       deshalb den Rest. */
    var pruef = gruppe ? t.replace(gruppe.wort, ' ') : t;
    pruef = pruef.replace(/\b(die|der|das|den|dem|des|so|ist|sind|war|waren|alles|damit|dann|auch|noch|schon|bleibt|bleiben|steht|stehen)\b/gi, ' ');
    if (!_istZustimmung(pruef)) return false;

    var ids = gruppe ? gruppe.ids : ((_rf.offen[_rf.i] || {}).ids || []);
    if (!ids.length) return false;

    var uebernommen = [];
    ids.forEach(function (id) {
      var f = _rf.data.fields || {};
      if (f[id] !== undefined && f[id] !== null && f[id] !== '') return;  /* schon gesagt */
      var w = _rfWertDa(id);
      if (w === null) return;
      _rfSetzen(id, w, 'bestätigt');
      uebernommen.push(id);
    });

    if (!uebernommen.length) return false;

    var namen = uebernommen.map(function (id) { return _rfFeldName(id); });
    _rfBlase('co', '...Gut — <b>' + escH(namen.join(', ')) + '</b> ' +
      (uebernommen.length === 1 ? 'übernehme ich so' : 'übernehme ich so') + '.');
    _rfStandZeichnen();
    return uebernommen.length;
  }

  function _rfAuswerten(text, ausSprache) {
    var e = _rf.offen[_rf.i];
    if (!e) return;   /* v1288: nach dem letzten Block gibt es nichts mehr einzuordnen */
    /* v1315: Erst die Bestaetigung. Sie uebernimmt nur, was schon
       dasteht - das Modell koennte hier eine Hausnummer erfinden. */
    if (_rfBestaetigungUebertragen(text)) { _rfWeiter(); return; }
    /* v1862a · Eine nackte Zahl auf eine Frage mit genau EINEM offenen
       Zahlenfeld braucht kein Modell. Gemessen: „50" auf den Miteigentums-
       anteil kam zweimal als „Da war nichts zu verstehen" zurück, erst
       „Miteigentumsanteil 50 Prozent" ging durch. */
    try {
      var _mz = text.match(/^\s*(-?\d{1,3}(?:\.\d{3})+(?:,\d+)?|-?\d+(?:[.,]\d+)?)\s*(%|prozent|euro|€|eur|m²|m2|qm|quadratmeter|jahre?|stück|stueck)?\.?\s*$/i);
      if (_mz) {
        var _offen = (e.ids || []).filter(function (id) {
          var w = _rf.data.fields[id];
          if (!(w === undefined || w === null || w === '')) return false;
          var k = catalogEntry(_rf.catalog, id);
          return !k || (k.kind !== 'select' && k.kind !== 'bool' && k.kind !== 'date');
        });
        if (_offen.length === 1) {
          var _f = {}; _f[_offen[0]] = _mz[1];
          _rfUebernehmen(_f, ausSprache, text);   /* v2364: Text fuer die Zahlpruefung */
          return;
        }
      }
    } catch (_ez) {}
    return Auth.apiCall('/ai/extract-text', {
      method: 'POST',
      body: { text: text, catalog: _rfKatalog(e, _rf.catalog), kontext: _rfKontext() }
    }).then(function (r) {
      var inp = $('vi-rf-in'); if (inp) inp.disabled = false;
      _rfUebernehmen(r && r.fields, ausSprache, text);   /* v2364 */
    }).catch(function (err) {
      var inp = $('vi-rf-in'); if (inp) inp.disabled = false;
      _rfDenkt(false);
      _rfBlase('co', '⚠ ' + escH((err && err.message) || 'Das hat gerade nicht geklappt.'));
    });
  }

  function _rfSenden() {
    var inp = $('vi-rf-in'); if (!inp) return;
    var text = String(inp.value || '').trim();
    if (!text) return;
    _fsStopHoeren();
    inp.value = '';
    if (_rfVorabErkennen(text, false)) return;
    inp.disabled = true;
    _rfBlase('ich', escH(text));
    _rfMelden('', true);
    _rfAuswerten(text, false);
  }

  /* ═══════════════════════════════════════════════════════════════════
     v1293 · DER SPRECHLAUF WEISS, WAS VORHER LIEF
     ═══════════════════════════════════════════════════════════════════
     Marcels Auftrag: die Daten aus Exposé und Marktbericht sollen im
     Sprechlauf „mit integriert" werden, und gefragt wird „nur noch, was
     uns fehlt".

     DAS ÜBERSPRINGEN GAB ES SCHON — `rueckfragen(..., alle)` filtert mit
     `_rfFehlt`, und das prueft neben dem Gespraech auch das Formular.
     Wer ein Exposé eingelesen hat, wird nach dem Kaufpreis nicht mehr
     gefragt. WAS FEHLTE, war zweierlei:

       1. Der Co-Pilot SAGTE es nicht. Er begann bei „16 Fragen in 5
          Etappen", obwohl neun davon schon beantwortet waren. Wer gerade
          ein Exposé hochgeladen hat und dann dieselbe Begruessung
          bekommt wie beim leeren Objekt, glaubt, der Import sei
          verpufft.
       2. Die Uebersichtsspalte nannte die Werte „VORBELEGT" — dasselbe
          Wort wie fuer eine Formular-Vorgabe aus `index.html`. Ein Wert
          aus dem Exposé ist aber etwas ganz anderes als eine Vorgabe:
          er ist eine ANGABE, nur eben keine gesprochene.

     Beides haengt an derselben Kleinigkeit: der Sprechlauf wusste nicht,
     dass vor ihm etwas lief. Jetzt bekommt er es gesagt.

     GEZAEHLT wird nur, was die KETTE als neu meldet — siehe unten. */
  /* v1293f: Die Namen der Quellen. Standen bis v1293c ueber
     _rfVorbefuellt und sind beim Umbau mit dem Kommentarblock
     verschwunden — ein ReferenceError, den `node --check` nicht findet
     und der den ganzen gefuehrten Weg lahmlegte, sobald die Kette lief.
     „Vertraege prueft nur ein echter Lauf" (CLAUDE.md). */
  var VORLAUF_NAME = { import: 'Exposé / Marktbericht', immometrica: 'ImmoMetrica',
                       voice: 'Sprachaufzeichnung' };
  /* v1293d: OHNE die Liste der Kette gibt es KEINEN Vorlauf-Satz.
     Gemessen an einem frisch angelegten Objekt: „61 Angaben stehen schon
     im Objekt" — bei leerem Formular. Gezaehlt wurden die Vorgaben aus
     `index.html` (Notar 2,20 %, Grunderwerbsteuer 6,50 %, die acht
     Sanierungsgewerke, die Bauspar-Saetze …).

     Es ist derselbe Fehler wie in v1293b, nur im anderen Zweig: dort hat
     ihn die Kette behoben, hier fiel er auf „alles im Formular" zurueck.
     Der Rueckfall ist damit erledigt — nur wer sagen kann, WOHER die
     Werte kommen, sagt ueberhaupt etwas. Wer den Sprechlauf direkt
     oeffnet, bekommt keinen Satz, und das ist richtig: er weiss ja
     selbst, was in seinem Objekt steht. */
  /* ═══ v1308 · Was aus Exposé und Marktbericht kam, zum Nachsehen ════════
     Marcels Vorgabe: „dann holst du dir nur noch die Bestätigung, ob das
     richtig ist mit der Adresse und ob die Sachen so übernommen werden
     sollen."

     Die Werte STEHEN bereits im Formular — sie kommen aus dem Import, nicht
     aus diesem Dialog. Hier geht es nicht ums Eintragen, sondern ums
     Hinsehen: ein Exposé kann die Wohnfläche falsch führen, und dann
     rechnet der ganze Lauf mit einer falschen Zahl.

     Deshalb eine Liste und zwei Wege: „passt" führt weiter, ein
     ausgesprochener Wert korrigiert. Keine Rückfrage, die den Dialog
     anhält — wer nichts sagt, hat zugestimmt, und die erste Frage kommt
     ohnehin gleich danach. */
  function _rfVorlaufKarte(quelle) {
    if (!_rf || !_rf.vorbefuellt) return;
    var ids = Object.keys(_rf.vorbefuellt);
    if (!ids.length) return;

    /* Die wichtigsten zuerst — wer prüft, prüft Fläche und Preis, nicht den
       Grundbuchsatz. Der Rest steht im Aufklapper. */
    var WICHTIG = ['str', 'hnr', 'plz', 'ort', 'objart', 'wfl', 'zimmer', 'baujahr',
                   'kp', 'nkm', 'ze', 'hausgeld'];
    var vorn = [], hinten = [];
    ids.forEach(function (id) { (WICHTIG.indexOf(id) >= 0 ? vorn : hinten).push(id); });
    vorn.sort(function (a, b) { return WICHTIG.indexOf(a) - WICHTIG.indexOf(b); });

    function zeile(id) {
      var c = (_rf.catalog || []).filter(function (x) { return x.id === id; })[0];
      var name = c ? String(c.label).replace(/\s*\(.*?\)\s*$/, '') : id;
      return '<div class="vi-rf-st"><span class="vi-rf-st-n">' + escH(name) + '</span>' +
             '<span class="vi-rf-st-v">' + escH(_rfLesbarId(id, _rf.vorbefuellt[id])) + '</span></div>';
    }

    _rfBlase('co',
      'Das habe ich <b>aus ' + escH(quelle || 'den Quellen') + '</b> übernommen:' +
      '<div class="vi-rf-bericht">' + vorn.map(zeile).join('') + '</div>' +
      (hinten.length
        ? '<details class="vi-sc-mehr"><summary>' + hinten.length + ' weitere</summary>' +
          '<div class="vi-rf-bericht">' + hinten.map(zeile).join('') + '</div></details>'
        : '') +
      '<div style="margin-top:8px;opacity:.8">Stimmt etwas nicht, sag es einfach — ' +
      'sonst rechne ich damit weiter. In der Übersicht kannst du jede Zeile ändern.</div>');
  }

  function _rfVorbefuellt(catalog) {
    var out = {};
    if (!_vorlaufFelder) return out;
    var nurDiese = {};
    _vorlaufFelder.forEach(function (id) { nurDiese[id] = 1; });
    (catalog || []).forEach(function (e) {
      if (!nurDiese[e.id]) return;
      var el = document.getElementById(e.id);
      if (!el) return;
      var v = String(el.value || '').trim();
      if (v !== '') out[e.id] = v;
    });
    return out;
  }
  /* ═══ v1293g · Nur fragen, was auch ankommen kann ═══════════════════
     Gemessen im Quick-Check-Ziel (`target: 'qc'`): der Katalog fuehrt
     dort **19** Felder, der Dialog stellte aber **13 Fragen — neun davon
     zu Feldern, die es im QC-Katalog gar nicht gibt**: Kaufnebenkosten,
     Lage, Sanierung, Grundstueck, Entwicklung, Steuer, These.

     Das ist nicht nur unnuetz, es ist ein harter Fehler. `_rfKatalog()`
     filtert die Frage auf die Katalogfelder — bei diesen Bloecken bleibt
     ein LEERES Array, und das Backend antwortet darauf mit

         HTTP 400 · „Feld-Katalog fehlt oder ist leer."

     Neun Fragen, von denen jede Antwort in einer Fehlermeldung endet.

     Jetzt werden die Bloecke vor dem Start am Katalog gemessen: was kein
     einziges Feld darin hat, wird nicht gefragt. Bloecke, von denen nur
     ein TEIL im Katalog steht, bleiben — dort kommt wenigstens etwas an,
     und der Rest faellt beim Uebernehmen ohnehin weg.

     Der Objekt-Weg ist davon nicht betroffen: `buildFullCatalog()` kennt
     alle Felder, also aendert der Filter dort nichts. Gegengeprueft. */
  function _rfAufKatalog(bloecke, catalog) {
    var da = {};
    (catalog || []).forEach(function (c) { da[c.id] = 1; });
    var raus = [];
    (bloecke || []).forEach(function (e) {
      var ids = (e.ids || []).filter(function (id) { return da[id]; });
      if (!ids.length) return;
      if (ids.length === (e.ids || []).length) { raus.push(e); return; }
      var kopie = {}; Object.keys(e).forEach(function (k) { kopie[k] = e[k]; });
      kopie.ids = ids;
      raus.push(kopie);
    });
    return raus;
  }

  /* Einstieg: nach der Auswertung (Lücken) oder von Anfang an (geführt). */
  function rueckfragen(OA, data, catalog, alle) {
    var fields = (data && data.fields) || {};
    /* v2229 · ERST auf den Katalog kürzen, DANN prüfen, was fehlt. Bis hier
       wurde geprüft und danach gekürzt: im Quick-Check gibt es keine
       Zinsbindung (d1_bindj), also galt der Finanzierungsblock dort IMMER
       als Lücke - und der Co-Pilot fragte Eigenkapital, Zins und Tilgung
       nach, auch wenn sie gesprochen waren. v1293g bleibt: was der Katalog
       nicht kennt, wird nicht gefragt - und zählt jetzt auch nicht als fehlend. */
    var luecken = _rfAufKatalog(_rfZugeschnitten(fields), catalog)
      .filter(function (e) { return _rfFehlt(e, fields); });   /* v1437: alle */
    if (!alle) {
      luecken.sort(function (a, b) { return (a.rang || 99) - (b.rang || 99); });
      luecken = luecken.slice(0, RF_MAX);
    }
    if (!luecken.length) return showResults(OA, data, catalog);   /* nichts offen */
    _rf = { offen: luecken, i: 0, data: data, catalog: catalog, OA: OA, alle: !!alle,
            quelle: {}, halte: {}, abrufGetan: {} };   /* v1288 */
    if (!_rf.data.fields) _rf.data.fields = {};
    _recAus();   /* v1302: Aufnahmefenster UND seine Spalte */
    var nx = $('vi-next'); if (nx) nx.style.display = 'none';
    _rfAufbau();

    var gefunden = Object.keys(_rf.data.fields).length;
    /* v1293: Was schon im Formular steht, wird beim Start gezaehlt — und
       gesagt. Wer gerade ein Exposé eingelesen hat und dann dieselbe
       Begruessung bekommt wie beim leeren Objekt, glaubt, der Import sei
       verpufft. */
    _rf.vorbefuellt = _rfVorbefuellt(catalog);
    _rf.vorlauf = _vorlauf.slice();
    var vorN = Object.keys(_rf.vorbefuellt).length;
    var vorQuelle = _vorlauf.filter(function (q) { return q !== 'voice'; })
                            .map(function (q) { return VORLAUF_NAME[q] || q; }).join(' und ');
    var vorTxt = '';
    if (vorN && vorQuelle) {
      vorTxt = 'Aus <b>' + escH(vorQuelle) + '</b> stehen schon <b>' + vorN + ' Angaben</b> — ' +
               'die frage ich nicht noch einmal. ';
    } else if (vorN) {
      vorTxt = '<b>' + vorN + ' Angaben</b> waren schon da — die frage ich nicht noch einmal. ';
    }
    /* v1308: Und sie werden GEZEIGT. Marcels Vorgabe vom 11.09.2026: „Dann
       sagt er: Ich habe schon einige Werte aus dem Marktbericht oder aus
       dem Exposé gelesen, und dann holst du dir nur noch die Bestätigung,
       ob das richtig ist mit der Adresse und ob die Sachen so übernommen
       werden sollen."

       Eine Zahl allein („9 Angaben") ist keine Grundlage für ein Ja. Wer
       bestätigen soll, muss sehen, WAS er bestätigt — ein Exposé kann die
       Wohnfläche falsch führen, und dann rechnet der ganze Lauf mit einer
       falschen Zahl weiter. Die Liste steht unten, nach der Begrüßung. */
    if (vorN) _rf.vorlaufZeigen = 1;

    /* v1288: Der geführte Weg sagt jetzt, WOHIN er führt — nicht nur, wie
       viele Fragen kommen. Eine Zahl allein ist eine Zumutung, ein Ziel
       ist eine Einladung. */
    var etDa = {};
    luecken.forEach(function (e) { if (e.et) etDa[e.et] = 1; });
    var etTxt = ETAPPEN.filter(function (E) { return etDa[E.nr]; })
                       .map(function (E) { return E.name; }).join(' · ');
    /* ═══ v2050 · DIE ANSAGE IST EINE ANTWORT, KEINE DURCHSAGE ══════

       Sie stand hier als erste Blase - noch vor der Begruessung, und
       GEMESSEN fuellten die beiden zusammen 224 von 239 px Chathoehe,
       bevor eine Frage gestellt war.

       Marcel: immer nur eine Message vom Co-Piloten und dann eine
       Antwort dazu.

       Sie wird jetzt gemerkt und spaeter verbraucht: beim Neuling
       haengt `_rfErfahrungGewaehlt` sie an seine Bestaetigung (eine
       Blase statt zwei), seit v3073 (keine Tonfrage mehr) blaest `_rfAnsage` sie
       einzeln vor der ersten Frage. */
    _rf.ansage = (alle
      ? vorTxt + 'Ich führe dich durch — <b>' + luecken.length + '</b> ' +
        (luecken.length === 1 ? 'Frage' : 'Fragen') + ' in ' +
        Object.keys(etDa).length + ' Etappen: <b>' + escH(etTxt) + '</b>. ' +
        'Nach der Finanzierung siehst du deinen <b>Deal Score</b>, nach Lage und Zustand den ' +
        '<b>Investor Deal Score 2.0</b>. ' +
        'Sprich einfach los — was du nicht weißt, überspringen wir, und fragen darfst du mich jederzeit.'
      : 'Ich habe <b>' + gefunden + ' Angaben</b> aus deiner Aufnahme gelesen. ' + vorTxt +
        (luecken.length === 1 ? 'Für die Rechnung fehlt mir noch eine.'
                              : 'Für die Rechnung fehlen mir noch ' + luecken.length + '.'));

    /* v1308: Die übernommenen Werte zum Nachsehen — vor der ersten Frage.
       v2050: und NACH der Begruessung, nicht davor - sonst bestaetigt
       der Nutzer eine Werteliste, bevor der Co-Pilot sich vorgestellt
       hat. Der Quellenname wird dafuer mitgemerkt. */
    _rf.vorlaufQuelle = vorQuelle;

    /* v3016e · Marcel 28.10.2026: „bei der geführten Eingabe soll nicht direkt aufgenommen
       werden. erst per klick". Bis hier holte das Öffnen sofort das Mikrofon und hörte zu.
       Jetzt bleibt es bei der GEFÜHRTEN Eingabe aus, bis der Mikrofonkasten geklickt wird
       (dieselbe Kette wie der Schalter #vi-rf-fs). Am Handy gilt weiter „halten zum
       Sprechen" - das IST ein Klick; das Mikrofon kommt dort erst beim ersten Drücken.
       Der Weg nach einer freien Aufnahme (alle = false) bleibt, wie er war. */
    var _mikroGleich = !alle;
    _fs.an = _mikroGleich || _fsPtt();
    /* Das Kontingent wird MIT dem Mikrofon geladen, nicht danach: das
       Angebot für die Marktpreisindikation braucht die Zahl, und ein
       Angebot, das zu spät kommt, kommt gar nicht. */
    var kg = Promise.resolve(null);
    try {
      if (window.AiCredits && typeof window.AiCredits.refresh === 'function') {
        kg = Promise.resolve(window.AiCredits.refresh()).catch(function () { return null; });
      }
    } catch (e) {}
    Promise.all([_mikroGleich ? _fsStart() : Promise.resolve(true), kg]).then(function (r) {
      if (!_rf) return;
      if (!_mikroGleich && !_fsPtt()) {
        var s0 = $('vi-rf-fs'); if (s0) s0.checked = false;
        var hb0 = $('vi-rf-halt'); if (hb0) hb0.style.display = 'none';
        _fsMikroKasten(false, 'Mikrofon ist aus — klick hier, um zu sprechen.', 'Oder tippe deine Antwort unten ein.');
      }
      if (!r[0]) {
        var s = $('vi-rf-fs'); if (s) { s.checked = false; s.disabled = true; }
        _fs.an = false;
        _fsMikroKasten(false, 'Mikrofon nicht verfügbar', 'Tippe deine Antworten — oder gib das Mikrofon im Browser frei und öffne neu.');
      }
      /* ═══ v2050 · ALLES ERST NACH DER BEGRUESSUNG ═══════════════

         Marktangebot und Vorlaufkarte standen hier VOR dem Einstieg.
         Mit Adresse und Vorlauf stapelten sich damit bis zu vier
         unbeantwortete Blasen, und der Nutzer antwortete auf die
         unterste - auf die Tonfrage, die als letzte kam.

         Jetzt laeuft es der Reihe nach: vorstellen, Ton waehlen,
         Ansage, uebernommene Werte, Marktangebot, erste Frage. Jeder
         Schritt wartet auf den vorigen.

         v1288 bleibt erfuellt: die Entscheidung ueber die
         Marktpreisindikation faellt weiter VOR der ersten Frage, nur
         nicht mehr vor der Begruessung. */
      var _losgehts = function () {
        if (!_rf) return;
        _rfAnsage();   /* v3073: die Ansage steht immer als eigene Blase vor der ersten Frage */
        /* v1308: die uebernommenen Werte zum Nachsehen. */
        if (_rf.vorlaufZeigen) {
          try { _rfVorlaufKarte(_rf.vorlaufQuelle); } catch (ex) {}
        }
        if (!_rf.marktGefragt && (_rfFeld('plz') || _rfFeld('ort'))) {
          try { _rfMarktAnbieten(); } catch (ex) { try { console.warn('[voice] Marktangebot', ex); } catch (e2) {} }
          _rfBandZeichnen();   /* v1291b: kein Anhalten mehr — das Angebot steht in der Leiste */
        }
        _rfFrage();
      };
      /* v3073: keine Erfahrungsfrage mehr - der Ton folgt dem Detailgrad */
      if (alle) _rfTonAusDetailgrad();
      _losgehts();
    });
  }

  /* Ergebnisse in die ECHTE Import-Tabelle (gleiche Optik, gleicher Schreibweg) */
  function showResults(OA, data, catalog) {
    var fields = (data && data.fields) || {};
    var unsicher = (data && data.unsicher) || [];
    var S = (data && data._weg === 'gefuehrt') ? 'Geführte Eingabe' : 'Sprachaufzeichnung';   /* v2395 */
    /* v1288: Was der Co-Pilot SELBST geholt hat, traegt seine eigene
       Herkunft — BORIS mit Stichtag, Marktpreisindikation, Einstellungen.
       Eine abgerufene Zahl als „Sprachaufzeichnung" auszuweisen waere
       falsch: niemand hat sie ausgesprochen. Genau das war der Vorbehalt
       im Backlog zu „abrufen statt fragen". */
    var QUELLEN = (data && data.quellen) || {};
    var _q = function (id) { return QUELLEN[id] || S; };

    OA.reset();  /* _merged leeren (Mode/done bleiben gesetzt) */
    markChipsFinal(fields);  /* v507: erkannte Felder gruen */
    catalog.forEach(function (entry) {
      var id = entry.id;
      if (!(id in fields)) return;
      var v = fields[id];
      var uns = unsicher.indexOf(id) !== -1;
      var mark = uns ? ' \u26A0' : '';
      if (/^rate_/.test(id)) {
        var n = parseInt(v, 10);
        if (n >= 1 && n <= 5) OA.addRow(id, entry.label, n + ' \u2605' + mark, n, _q(id), 'star');
        return;
      }
      if (entry.kind === 'select') {
        var opt = null;
        for (var i = 0; i < (entry.options || []).length; i++) { if (entry.options[i].v === String(v)) { opt = entry.options[i]; break; } }
        OA.addRow(id, entry.label, (opt ? opt.t : String(v)) + mark, v, _q(id), 'select');
        return;
      }
      /* v1168-VBOOL: Der Server laesst nur JA-Antworten durch, hier kommt
         also nie ein false an. Angezeigt wird trotzdem Klartext — „true" in
         einer Import-Tabelle liest niemand gern. */
      if (entry.kind === 'bool') {
        OA.addRow(id, entry.label, 'Ja' + mark, true, _q(id), 'bool');
        return;
      }
      var raw = v, disp = String(v);
      if (typeof v === 'number' && !Number.isInteger(v)) { raw = String(v).replace('.', ','); disp = raw; }
      OA.addRow(id, entry.label, disp + mark, raw, _q(id), 'input');
    });

    /* Aufnahme-Panel weg, Tabelle rein, Footer umschalten.
       v1302: samt der Spalte 'Was schon steht' - sonst bleibt sie als
       schwarzer Kasten neben der Uebernahme-Tabelle stehen. */
    _recAus();
    var nx = $('vi-next'); if (nx) nx.style.display = 'none';
    var ap = $('oabi-apply'); if (ap) ap.style.display = '';
    OA.render();  /* renderMergedTable -> #oabi-result, aktiviert oabi-apply */

    /* ── v1259 · Was hat diese Aufnahme gekostet? ────────────────────────
       Marcels Frage vom 08.09.2026. Die Zahlen kommen vom Backend, das sie
       aus den `usage`-Angaben jeder OpenAI-Antwort einsammelt; die
       Live-Hilfe waehrend des Sprechens ist eingerechnet (qm.kostenCent).

       NICHT fuer jeden sichtbar: fuer einen Kunden ist die Auswertung im
       Plan enthalten, eine Cent-Angabe wuerde ihn nur fragen lassen, was
       sie ihm abzieht. Anzeigen mit `?kosten=1` an der Adresse (merkt sich
       das Fenster), abschalten mit `?kosten=0`. In der Browser-Konsole und
       im Server-Log steht sie immer. */
    try {
      var k = data && data.kosten;
      if (k) {
        var centGesamt = (k.eur_cent || 0) + (qm.kostenCent || 0);
        console.log('[voice-import] Kosten: ' + centGesamt.toFixed(2) + ' ct' +
          (k.vollstaendig ? '' : ' (ohne Preis: ' + (k.ohne_preis || []).join(', ') + ')'),
          { auswertung: k, liveHilfe_ct: qm.kostenCent, laeufe: qm.calls });
        if (_kostenZeigen()) {
          var kh = $('oabi-result');
          if (kh) {
            var zeilen = (k.posten || []).map(function (p) {
              return '<div style="display:flex;justify-content:space-between;gap:12px">' +
                '<span>' + escH(p.schritt) + ' <span style="opacity:.6">' + escH(p.modell || '') + '</span></span>' +
                '<span>' + (p.ein || 0) + ' ein' +
                (p.einCached ? ' (davon ' + p.einCached + ' aus dem Zwischenspeicher)' : '') +
                ' / ' + (p.aus || 0) + ' aus' +
                (p.bepreist ? '' : ' <b>· kein Preis hinterlegt</b>') + '</span></div>';
            }).join('');
            if (qm.calls) {
              zeilen += '<div style="display:flex;justify-content:space-between;gap:12px">' +
                '<span>Live-Hilfe während des Sprechens</span><span>' + qm.calls + ' Laufe' + '</span></div>';
            }
            var kd = document.createElement('details');
            kd.style.cssText = 'margin:10px 0 4px;font-size:12px;color:#7A7370';
            /* v1259e: tokenisiert. Der Gold-Audit hat diese Zeile gefangen,
               eine Stunde nachdem seine Basislinie gebaut war — ich hatte das
               #9a7f33 aus der Zeile darunter kopiert. Genau dafuer ist er da. */
            kd.innerHTML = '<summary style="cursor:pointer;font-weight:600;color:var(--wl-9a7f33, #9a7f33)">Kosten dieser Aufnahme: ' +
              centGesamt.toFixed(2).replace('.', ',') + ' Cent' +
              (k.vollstaendig ? '' : ' (unvollständig)') + '</summary>' +
              '<div style="margin:8px 0 0;line-height:1.7;background:color-mix(in srgb, var(--wl-e5a847, #e5a847) 8%, transparent);border:1px solid color-mix(in srgb, var(--wl-e5a847, #e5a847) 30%, transparent);border-radius:8px;padding:10px">' +
              zeilen +
              (k.vollstaendig ? '' :
                '<div style="margin-top:8px"><b>Nicht bepreist:</b> ' + escH((k.ohne_preis || []).join(', ')) +
                ' — die Tokenzahlen sind gemessen, der Listenpreis dieser Modelle ist nicht hinterlegt.</div>') +
              '<div style="margin-top:8px;opacity:.7">Kurs 1&nbsp;USD = ' + String(k.kurs).replace('.', ',') + '&nbsp;EUR</div>' +
              '</div>';
            kh.appendChild(kd);
          }
        }
      }
    } catch (e) {}

    var host = $('oabi-result');
    if (host && data && data.transcript) {
      var det = document.createElement('details');
      det.className = 'vi-trans';
      det.style.cssText = 'margin:10px 0 4px;font-size:12px;color:#7A7370';
      det.innerHTML = '<summary style="cursor:pointer;font-weight:600;color:var(--wl-9a7f33, #9a7f33)">Transkript anzeigen</summary><p style="margin:8px 0 0;line-height:1.5;background:color-mix(in srgb, var(--wl-e5a847, #e5a847) 8%, transparent);border:1px solid color-mix(in srgb, var(--wl-e5a847, #e5a847) 30%, transparent);border-radius:8px;padding:10px">' + escH(data.transcript) + '</p>';
      host.appendChild(det);
    }
  }

  function toast(msg) {
    try { if (typeof window.toast === 'function') { window.toast(msg); return; } } catch (e) {}
    var old = $('vi-toast'); if (old) old.remove();
    var d = document.createElement('div'); d.id = 'vi-toast'; d.textContent = msg;
    document.body.appendChild(d);
    setTimeout(function () { var x = $('vi-toast'); if (x) x.remove(); }, 4500);
  }

  injectCss();
  /* v1259 · `_orbit` ist ein Pruef-Haken, kein Bedienweg. Das Nachruecken der
     Pillen laesst sich sonst nur durch echtes Sprechen ausloesen — im
     automatisierten Browser gibt es kein Mikrofon, und damit bliebe die
     Kernmechanik des Umbaus unbeweisbar. Mit dem Haken kann man einen Chip
     auf `on` setzen und zusehen, ob der Platz frei wird und der naechste
     genau dort nachrueckt. Vorbild: window._dpDispSkin. */
  /* v1259/v1273/v1288 · Pruefhaken, keine Bedienwege. Ohne sie liesse sich
     der Sprechlauf nur mit echtem Sprechen erreichen — und echtes Sprechen
     laesst sich nicht automatisiert nachmessen. `_kennzahlen`, `_score1`
     und `_score2` rechnen aus dem laufenden Gespraech; `_etappen` und
     `_fragen` geben die Struktur heraus, damit die Zuordnung Feld ->
     Etappe pruefbar ist, ohne sie ein zweites Mal aufzuschreiben. */
  window.VoiceImport = { srcLabel: srcLabel, open: open, _orbit: chipOrbit,
                         _rueckfragen: rueckfragen, _luecken: _rfLuecken,
                         _text: updateChipsFromText,   /* v1274: Live-Weg pruefbar */
                         _gefuehrt: _gefuehrt,         /* v1275 */
                         _etappen: ETAPPEN,            /* v1288 */
                         _fragen: RFRAGEN,
                         _kennzahlen: _rfKennzahlen,
                         _score1: _rfScore1, _score2: _rfScore2,
                         _nkAnnahme: _rfNkAnnahme,
                         /* v1895: die Bewirtschaftung posten-weise -
                            von aussen nicht messbar, wenn sie nicht
                            heraussieht. */
                         _bwkPosten: _rfBwkPosten,
                         _bwkVermerkZeile: _bwkVermerkZeile,
                         _hebel: _rfHebel,             /* v1292b */
                         _breakEven: function () { return _rfBreakEven(_rfKennzahlen()); },
                         _mietPotenzial: function () { return _rfMietPotenzial(_rfKennzahlen()); },
                         _score2Karte: _rfScore2Karte,
                         _kontingent: _rfKontingent,
                         _verneinung: _rfIstVerneinung,  /* v1288b */
                         /* v1359: der zweite Weg gehoert auch heraus -
                            sonst ist er von aussen nicht messbar. */
                         _themaVerneint: _rfThemaVerneint,
                         _kontextKlar: _rfKontextKlar,
                         /* v1315: Pruefhaken - der Kontext und die
                            Bestaetigungs-Uebertragung sind von aussen
                            nicht messbar, wenn sie nicht heraussehen. */
                         _kontext: _rfKontext,
                         _abruf: _abrufAusText,   /* v1318 */
                         _rest: _rfRestNachAktion,   /* v1327 */
                         _bestaetigung: _rfBestaetigungUebertragen,
                         _offenesEnde: _fsOffenesEnde,   /* v1290 */
                         _fsStand: function () { return { phase: _fs.phase, kopf: !!_fs.kopf,
                             chunks: _fs.chunks.length, rest: _fs.rest, laeuft: _fs.laeuft,
                             recState: _fs.rec ? _fs.rec.state : null }; },
                         /* v1376 (C7): Der Widerspruch ist von aussen nicht
                            messbar, wenn er nicht heraussieht. Wer pruefen
                            will, ob eine abweichende Zahl wirklich gefragt
                            wird, braucht genau diese drei. */
                         _setzen: _rfSetzen,
                         /* v1377 (C5) */
                         _nachfassListe: _rfNachfassListe,
                         /* v1378 (C2) */
                         _modus: _rfModus,
                         _modusSetzen: _rfModusSetzen,
                         _wozu: _rfWozu,

                         _nachfassAnbieten: _rfNachfassAnbieten,
                         _ueberspringen: _rfUeberspringen,

                         _konfliktZeigen: _rfKonfliktZeigen,
                         _gleicherWert: _rfGleicherWert,
                         _zahl: _rfZahl,
                         _stand: function () { return _rf; } };

})();
