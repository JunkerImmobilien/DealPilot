'use strict';
/* ═══════════════════════════════════════════════════
   JUNKER IMMOBILIEN – main.js V5.2
   Initialisierung und Event-Binding
═══════════════════════════════════════════════════ */

/* ─── v1257 · setDefaults fragt das Investmentprofil ───────────────────
   Marcels Auftrag: „Mietausfall und BWK-Quote kannst du gerne in die
   Einstellungen packen."

   Beim Messen kam heraus, dass die Einstellungen, die es schon gab,
   NICHTS TATEN. Zwei Gründe, beide unabhängig voneinander tödlich:

   1. `applyToNewObject()` in investment-profile.js setzte Felder, die es
      nicht gibt: `tilgung` (heisst d1t), `zinsbindung` (d1_bindj),
      `grenzsteuersatz` (grenz), `notar_pct` (notar_p), `makler_pct`
      (makler_p). Von neun angesprochenen IDs existierten zwei.
   2. Selbst mit richtigen IDs wäre nichts passiert: `setIfEmpty()`
      schreibt nur in LEERE Felder — und setDefaults() hier hatte sie
      längst gefüllt.

   Der Beweis, am 07.09.2026 im Browser gefahren: Tilgung 3,7 %,
   Grenzsteuersatz 33,3 % und BWK 27 % ins Profil geschrieben, neues
   Objekt angelegt — heraus kamen d1t=1, grenz=40,45, BWK leer. Kein
   einziger Wert kam an.

   Jetzt ist DIESE Funktion die eine Stelle, an der die Vorgaben
   entstehen, und sie fragt zuerst das Profil. Die Rückfallwerte sind
   exakt die bisherigen — und die Profil-Vorgaben in config.js wurden an
   sie angeglichen. Wer nichts einstellt, bekommt also genau wie bisher.
   Erst wer etwas einträgt, merkt einen Unterschied. */
/* v1431: hiess bis hierher _dpProfil — derselbe Name wie der Hell/Dunkel-
   Schalter aus settings.js (window._dpProfil, v1162). Eine globale
   function-Deklaration ueberschreibt die window-Eigenschaft, und main.js
   laedt NACH settings.js: seit v1257 rief der Knopf "Hell" diese Funktion
   hier auf, las still einen Profilwert und schaltete nichts um.
   Backlog v22 Punkt 10. */
function _dpProfilWert(schluessel, rueckfall) {
  try {
    if (window.DealPilotInvestmentProfile &&
        typeof window.DealPilotInvestmentProfile.get === 'function') {
      var v = window.DealPilotInvestmentProfile.get(schluessel);
      if (v !== undefined && v !== null && v !== '' && !isNaN(parseFloat(v))) {
        return parseFloat(v);
      }
    }
  } catch (e) {}
  return rueckfall;
}

/* v2354 · NEBENKOSTEN AUS DEN EINSTELLUNGEN - auch fuer ein BESTEHENDES Objekt.
   Marcel 15.10.2026: „die Werte immer aus den Einstellungen und dem Set ziehen".
   Neue Objekte bekommen sie in setDefaults(). Ein gespeichertes Objekt traegt
   bewusst gesetzte Werte - die werden nie still ueberschrieben, sondern hier
   auf Knopfdruck, mit Anzeige vorher/nachher und „Rueckgaengig". Die
   Grunderwerbsteuer: ist die Automatik an (grest_auto), der Satz des Bundeslands
   aus der Postleitzahl, sonst der Satz des Profil-Bundeslands. */
/* v3088 · Notar und Grundbuch nach Gebuehrenordnung (gnotkg.js), wenn die Einstellung an ist und
   ein Kaufpreis dasteht. Darlehen: Feld d1, sonst der Kaufpreis (Grundschuld in voller Hoehe). */
function _dpNkGnotkg() {
  try {
    var IP = window.DealPilotInvestmentProfile, G = window.DealPilotGnotkg;
    if (!G || (IP && IP.get && IP.get('nk_gnotkg') === false)) return null;
    var kp = parseDe((el('kp') || {}).value || ''); if (!(kp > 0)) return null;
    var d = parseDe((el('d1') || {}).value || ''); if (!(d > 0)) d = kp;
    return { notar: G.notar(kp, d).pct, gb: G.grundbuch(kp, d).pct };
  } catch (e) { return null; }
}
/* Solange Notar und Grundbuch noch die selbst gesetzte Vorbelegung tragen (Merker data-gn-auto
   = derselbe Wert), wandern sie mit Kaufpreis und Darlehen mit. Wer einen eigenen Satz tippt,
   beendet das fuer dieses Feld. Laeuft in der Capture-Phase VOR calc() des Feldes. */
function _dpNkGnotkgNachziehen() {
  var gn = _dpNkGnotkg(); if (!gn) return;
  [['notar_p', gn.notar, 'notar'], ['gba_p', gn.gb, 'gba']].forEach(function (z) {
    var e = el(z[0]); if (!e || e.dataset.gnAuto == null || e.value !== e.dataset.gnAuto) return;
    var neu = String(z[1]).replace('.', ','); if (neu === e.value) return;
    e.value = neu; e.dataset.gnAuto = neu;
    try { if (typeof syncCostPct === 'function') syncCostPct(z[2]); } catch (x) {}
  });
}
document.addEventListener('input', function (ev) {
  var id = ev.target && ev.target.id; if (id === 'kp' || id === 'd1') _dpNkGnotkgNachziehen();
}, true);
function _dpNkZiel() {
  var gest = null;
  try {
    var IP = window.DealPilotInvestmentProfile, G = window.DealPilotGrest;
    var auto = !(IP && IP.get && IP.get('grest_auto') === false);
    var plz = (el('plz') && el('plz').value) || '';
    if (auto && G && G.forPlz && plz) { var r = G.forPlz(plz); if (r && isFinite(r.rate)) gest = r.rate; }
    if (gest == null) { var bl = IP && IP.get && IP.get('bundesland'); if (bl && G && G.rates && isFinite(G.rates[bl])) gest = G.rates[bl]; }
  } catch (e) {}
  var _gn = _dpNkGnotkg();   /* v3088 */
  return { notar_p: _gn ? _gn.notar : _dpProfilWert('notar_pct', 1.00), gba_p: _gn ? _gn.gb : _dpProfilWert('grundbuch_pct', 0.50),
           makler_p: _dpProfilWert('maklerkosten', 0), ji_p: _dpProfilWert('sonstige_nk_pct', 0),
           gest_p: gest != null ? gest : 6.50 };
}
window.dpNkAusEinstellungen = function () {
  var NAMEN = { makler_p: 'Makler', notar_p: 'Notar', gba_p: 'Grundbuch', gest_p: 'Grunderwerbsteuer', ji_p: 'Sonstige' };
  var ziel = _dpNkZiel(), vorher = {}, aenderung = [];
  var de = function (x) { return String(Math.round(Number(x) * 100) / 100).replace('.', ','); };
  Object.keys(NAMEN).forEach(function (id) {
    var e = el(id); if (!e) return;
    vorher[id] = e.value;
    var alt = parseDe(e.value), neu = ziel[id];
    if (Math.abs((alt || 0) - neu) > 1e-9) aenderung.push(NAMEN[id] + ' ' + (e.value === '' ? '–' : de(alt)) + ' → ' + de(neu) + ' %');
    e.value = de(neu);
    try { e.dispatchEvent(new Event('input', { bubbles: true })); } catch (x) {}
  });
  try { var _gm = el('nk_gn_modus'); if (_gm) _gm.value = _dpNkGnotkg() ? 'auto' : 'eigen'; } catch (x) {}   /* v5250f2 · Knopf: Notar und Grundbuch wieder nach GNotKG */
  try { if (typeof calc === 'function') calc(); } catch (x) {}
  var info = el('nk-aus-einst-info');
  if (!info) return;
  if (!aenderung.length) { info.textContent = 'Die Nebenkosten entsprechen schon deinen Einstellungen.'; return; }
  info.innerHTML = 'Übernommen: ' + aenderung.join(' · ')
    + ' <button type="button" class="btn btn-outline btn-sm" id="nk-rueckgaengig">Rückgängig</button>';
  var rb = el('nk-rueckgaengig');
  if (rb) rb.onclick = function () {
    Object.keys(vorher).forEach(function (id) { var e = el(id); if (!e) return; e.value = vorher[id];
      try { e.dispatchEvent(new Event('input', { bubbles: true })); } catch (x) {} });
    try { if (typeof calc === 'function') calc(); } catch (x) {}
    info.textContent = 'Zurückgenommen, die vorherigen Werte gelten wieder.';
  };
};

function setDefaults() {
  /* v2261 · Alle fuenf Erwerbsnebenkosten aus den Einstellungen (Marcel 15.10.2026:
     „die Werte immer aus den Einstellungen und dem Set ziehen"). Bis hier: Notar aus
     dem kombinierten „Notar & Grundbuch", Grundbuch 0,5 und Sonstige 1,5 fest, der
     Makler gar nicht. Die Grunderwerbsteuer: Satz des Bundeslands aus dem Profil;
     ist die Automatik an, setzt grest-plz-lookup.js ihn nach der Postleitzahl. */
  sv('notar_p',  _dpProfilWert('notar_pct', 1.00));   /* v3087 */
  /* v3088: Merker - die Vorbelegung darf mit dem Kaufpreis nach Gebuehrenordnung mitwandern */
  try { if (!(window.DealPilotInvestmentProfile && DealPilotInvestmentProfile.get('nk_gnotkg') === false)) { el('notar_p').dataset.gnAuto = el('notar_p').value; } else { delete el('notar_p').dataset.gnAuto; } } catch (e) {}
  sv('makler_p', _dpProfilWert('maklerkosten', 0));
  /* v1238 · Testbericht Block D: „Grundbuchamt mit 0,5 % vorbelegen — der
     Anwender kennt den Wert nicht."
     Gemessen am 04.09.2026: `gba_p` stand in dieser Liste als EINZIGE der
     fuenf Erwerbsnebenkosten NICHT drin. Das Feld trug nur einen
     Platzhalter „0,5" — der sieht aus wie ein Wert und zaehlt als nichts.
     Von 13 Objekten auf Staging hatten 8 gar keinen Wert, rechneten also
     mit 0 EUR Grundbuchamt.
     setDefaults() laeuft in newObj(), also gilt die Vorbelegung nur fuer
     NEUE Objekte. Bestehende behalten ihren gespeicherten Wert — ihre
     Zahlen verschieben sich nicht rueckwirkend. */
  sv('gba_p',   _dpProfilWert('grundbuch_pct', 0.50));
  try { sv('nk_gn_modus', (window.DealPilotInvestmentProfile && DealPilotInvestmentProfile.get('nk_gnotkg') === false) ? '' : 'auto'); } catch (e) {}   /* v5250f2 · neues Objekt: Notar und Grundbuch nach GNotKG */
  try { if (!(window.DealPilotInvestmentProfile && DealPilotInvestmentProfile.get('nk_gnotkg') === false)) { el('gba_p').dataset.gnAuto = el('gba_p').value; } else { delete el('gba_p').dataset.gnAuto; } } catch (e) {}
  sv('gest_p',  (function () {
    try {
      var bl = window.DealPilotInvestmentProfile && DealPilotInvestmentProfile.get('bundesland');
      var R = window.DealPilotGrest && DealPilotGrest.rates;
      if (bl && R && isFinite(R[bl])) return R[bl];
    } catch (e) {}
    return 6.50;
  })());
  sv('ji_p',    _dpProfilWert('sonstige_nk_pct', 0));   /* v3087: nur wenn selbst gesetzt */
  /* v2211 · Hier stand fest 3,50. Der indikative Satz (oder der eigene aus
     den Standardwerten) kam bei neuen Objekten nie an: applyToNewObject
     schreibt nur in LEERE Felder, und dieses war nie leer. */
  sv('d1z', (function () {
    try { var z = window.DealPilotInvestmentProfile && DealPilotInvestmentProfile.getZins && DealPilotInvestmentProfile.getZins();
      if (typeof z === 'number' && isFinite(z) && z > 0) return Math.round(z * 100) / 100; } catch (e) {}
    return 3.50; })());
  sv('d1t',     _dpProfilWert('tilgung_default', 1.00));
  sv('d1_bindj',_dpProfilWert('zinsbindung_default', 10));
  /* ══ v1899 · DIE PROJEKTION NIMMT MARCELS PAUSCHALEN ══════════════════
   *
   * Marcel am 06.10.2026: „zur Projektion, das musst du natuerlich so
   * machen, dass es zu meinen Einstellungen passt, dass wir es eintragen,
   * wenn wir dort Pauschalen haben."
   *
   * GEMESSEN am 06.10.2026: genau diese drei Werte standen hier HART und
   * widersprachen den Einstellungen, in denen sie seit v1328 gepflegt
   * werden (config.js:1019ff):
   *
   *     Feld         hart hier   Einstellung              Differenz
   *     mietstg          3,0 %   mietsteigerung_pct 1,5 %  doppelt so hoch
   *     wertstg          1,5 %   wertsteigerung_pct 1,5 %  gleich
   *     leerstand        0,0 %   leerstand_pct      2,0 %  gar nicht gefuehrt
   *
   * Die 3,0 % Mietsteigerung ueber 15 Jahre sind der Unterschied zwischen
   * +55 % und +25 % Miete am Ende der Projektion. Der Kommentar in
   * config.js nennt die 1,5 % ausdruecklich „bewusst VORSICHTIG und keine
   * Prognose" — eine Vorsicht, die nie ankam.
   *
   *   > Eine hinterlegte Angabe, die beim Anlegen nicht gezogen wird, ist
   *   > keine Einstellung. Sie ist eine Notiz, die niemand liest.
   *     (steht vier Zeilen weiter unten schon, fuer das zvE)
   *
   * `kostenstg` hat in den Einstellungen KEINE Entsprechung. Dort wird
   * deshalb nichts geraten und nichts umbenannt — der bisherige Wert
   * bleibt, und der offene Punkt steht im Bericht.
   *
   * Die Rueckfallwerte sind exakt die bisherigen. Wer nichts einstellt,
   * bekommt wie bisher 3,0 / 1,5 / 0,0. */
  sv('mietstg',   _dpProfilWert('mietsteigerung_pct', 3.0));
  sv('wertstg',   _dpProfilWert('wertsteigerung_pct', 1.5));
  sv('kostenstg', 1.0);   /* keine Einstellung dafuer — siehe Block oben */
  sv('leerstand', _dpProfilWert('leerstand_pct', 0.0));
  sv('exit_bmy', 5.0);
  sv('anschl_z', 5.0);
  sv('anschl_t', 1.0);
  sv('anschl_bj', 15);
  // zaer wird automatisch aus anschl_z - d1z berechnet
  sv('geb_ant',  80);
  sv('grenz',    _dpProfilWert('grenzsteuersatz', 40.45));
  /* ══ v1740d · DAS zvE AUS DEM STEUERZEITRAUM VORBELEGEN ══
     Marcel am 01.10.2026: „was macht es, wenn wir ein zvE unter Mandanten
     anlegen?"

     GEMESSEN — es machte für ein NEUES Objekt nichts:

       Steuerzeitraum 2026   zvE 68.000, DB-gebunden, exact
       gespeichertes Objekt  zvE 90.000 -> Grenzsatz 42,00, Feld gesperrt
       NEUES Objekt          zvE LEER   -> Grenzsatz 40,45 aus dem Profil

     Das System kannte die Zahl also und fragte trotzdem danach. Wer sie
     nicht jedes Mal von Hand nachträgt, rechnet jedes neue Objekt gegen
     einen pauschalen Satz statt gegen sein echtes Einkommen — und sieht
     dabei ein angehaktes „automatisch", das mangels zvE nichts tut.

     > Eine hinterlegte Angabe, die beim Anlegen nicht gezogen wird, ist
     > keine Einstellung. Sie ist eine Notiz, die niemand liest.

     Gezogen wird über denselben Weg, den der Steuer-Tab nutzt
     (`_getZveForDateWithFallback`), damit es nicht zwei Herkünfte gibt.
     Danach zieht `calc()` den Grenzsteuersatz über `_grenzAutoNachziehen`
     automatisch nach und sperrt das Feld. */
  (function () {
    try {
      var zveEl = document.getElementById('zve');
      if (!zveEl || String(zveEl.value).trim() !== '') return;   /* nie überschreiben */
      if (typeof window._getZveForDateWithFallback !== 'function') return;
      var t = window._getZveForDateWithFallback(new Date().toISOString().slice(0, 10));
      var wert = t && t.zve;
      if (!(wert > 0)) return;
      zveEl.value = String(wert);
      zveEl.dispatchEvent(new Event('input', { bubbles: true }));
      zveEl.dispatchEvent(new Event('change', { bubbles: true }));
    } catch (e) {}
  })();
  /* v1257 · Die Bewirtschaftungsquoten und der Mietausfall kommen jetzt
     ebenfalls aus dem Profil. Bisher standen 17 und 16 als `value=` fest
     im HTML — ein Wert, den man nur durch Überschreiben loswird, und der
     bei jedem neuen Objekt wiederkommt. Der Mietausfall hatte gar keine
     Vorgabe.
     Die Rückfallwerte sind exakt die bisherigen HTML-Werte. */
  sv('bwk_ul_pct',  _dpProfilWert('bwk_ul_pct_default', 17));
  sv('bwk_nul_pct', _dpProfilWert('bwk_anteil_default', 16));
  /* v2211 · Rechenweg der Bewirtschaftung fuer NEUE Objekte aus den Standardwerten
     (Euro je Objektart = 'detail', Standard; Prozent der NKM = 'percent'). */
  try {
    var _bm = window.DealPilotInvestmentProfile && DealPilotInvestmentProfile.get && DealPilotInvestmentProfile.get('bwk_modus_default');
    if (typeof switchBwkMode === 'function') switchBwkMode(_bm === 'percent' ? 'percent' : 'detail');
  } catch (e) {}
  /* Der kalkulatorische Mietausfall steht in EURO im Formular, das Profil
     führt ihn als Prozentsatz der Jahres-Nettokaltmiete. Ohne Miete gibt
     es nichts zu rechnen — dann bleibt das Feld leer, statt eine Null zu
     behaupten. */
  /* v3238 · Marcel 09.11.2026: der kalkulatorische Mietausfall wird jetzt IMMER aus
     dem Leerstand % (Reiter Miete, oben aus leerstand_pct vorbelegt) berechnet -
     calc.js, Block „MIETAUSFALL = LEERSTAND". Hier stand die Vorbelegung aus
     mietausfall_pct; sie zaehlte NEBEN dem Leerstand ein zweites Mal. */
  sv('btj', '15');
}

function loadExample() {
  // V157: Neutrale Beispielwerte — keine echten Stadt-/Straßen-Bezüge
  sv('kp',        200000);
  sv('ort',       'Musterstadt');
  sv('str',       'Musterstraße');
  sv('hnr',       '12');
  sv('plz',       '12345');
  sv('kuerzel',   'MS_MUS_12');
  sv('wfl',       80);
  sv('baujahr',   1995);
  sv('kaufdat',   '2024-12-23');
  sv('svwert',    250000);
  sv('svw_herkunft', 'bank');   /* v3003b · eine Wertangabe: Bankbewertung ist eine Herkunft, kein eigenes Feld */
  sv('nkm',       800);
  sv('ze',        50);
  sv('umlagef',   150);
  sv('ek',        20000);
  sv('d1',        200000);
  sv('hg_ul',     1200);
  sv('grundsteuer', 300);
  sv('hg_nul',    1500);
  sv('weg_r',     800);
  sv('zve',       50000);
  sv('mea',       5);
  sv('gsfl',      500);
  sv('brw',       200);
  sv('thesis',    'ETW unter Marktwert, sofortiger Wertpuffer 50.000 €. Positiver Cashflow nach Steuern. Buy & Hold.');
}

/**
 * V49: Wie loadExample, aber Werte sind nur Placeholder (grauer Hint im Feld).
 * Beim ersten Klick verschwindet der Hint, User tippt ein.
 * Wird bei "Neues Objekt anlegen" verwendet.
 *
 * V157: Adress-Beispiele auf neutrale Werte umgestellt — keine echten
 * Stadt-/Straßen-Bezüge mehr.
 */
function loadExamplePlaceholders() {
  var examples = {
    kp:          '200000',
    ort:         'Musterstadt',
    str:         'Musterstraße',
    hnr:         '12',
    plz:         '12345',
    kuerzel:     'MS_MUS_12',
    wfl:         '80',
    baujahr:     '1995',
    kaufdat:     '',
    svwert:      '250000',
    svw_herkunft: 'bank',
    nkm:         '800',
    ze:          '50',
    umlagef:     '150',
    ek:          '20000',
    d1:          '200000',
    hg_ul:       '1200',
    grundsteuer: '300',
    hg_nul:      '1500',
    weg_r:       '800',
    zve:         '50000',
    mea:         '5',
    gsfl:        '500',
    brw:         '200',
    thesis:      'z.B. ETW unter Marktwert, Buy & Hold-Strategie'
  };
  Object.keys(examples).forEach(function(id) {
    var e = document.getElementById(id);
    if (!e) return;
    e.value = '';
    e.placeholder = examples[id];
    // Goldener Hauch im Placeholder
    e.classList.add('dp-example-placeholder');
  });
}

document.addEventListener('DOMContentLoaded', function() {
  // Init Auth - if not logged in, show login modal
  if (typeof initAuth === 'function') {
    var loggedIn = initAuth();
    if (loggedIn && typeof renderSubscriptionBadge === 'function') {
      setTimeout(renderSubscriptionBadge, 300);
    }
    // V185: Bei eingeloggtem User Sub + Feature-Gates beim Init laden (für F5/Reload)
    if (loggedIn && typeof Sub !== 'undefined' && typeof Sub.getCurrent === 'function') {
      setTimeout(function() {
        Sub.getCurrent(true).catch(function(e) {
          console.warn('[main V185] Sub-Init fehlgeschlagen:', e);
        });
      }, 100);
    }
  }

  setDefaults();
  // V172: Frischer Start → leere Felder mit Placeholder (statt echte Werte einzufüllen).
  // Verhindert dass neu registrierte User scheinbar "vorausgefüllte" Objekte sehen.
  if (typeof loadExamplePlaceholders === 'function') {
    loadExamplePlaceholders();
  } else {
    loadExample();  // Fallback
  }

  // V36: Beim ersten Start sofort eine Preview-ID anzeigen,
  // wenn noch kein Objekt geladen ist
  if (!window._currentObjSeq && typeof ObjNumbering !== 'undefined' && ObjNumbering.peekNextLocal) {
    window._currentObjSeq = ObjNumbering.peekNextLocal();
    window._objSeqIsPreview = true;
    if (typeof updHeader === 'function') updHeader();
  }

  // OpenAI API-Key laden
  var savedKey = localStorage.getItem('ji_ak_oai');
  if (savedKey) {
    var keyInp = document.getElementById('api-key');
    if (keyInp) keyInp.value = savedKey;
    st('key-status', '✓ OpenAI API-Key gespeichert (nur lokal)');
  }

  // Drag & Drop
  var dz = document.getElementById('drop-zone') || document.getElementById('dz');
  if (dz) {
    dz.addEventListener('dragover', function(e) { e.preventDefault(); dz.classList.add('drag'); });
    dz.addEventListener('dragleave', function() { dz.classList.remove('drag'); });
    dz.addEventListener('drop', function(e) {
      e.preventDefault(); dz.classList.remove('drag');
      handleImgs(e.dataTransfer.files);
    });
  }

  // Tabs (nutzt switchTab aus ui.js, oder data-tab Attribut)
  document.querySelectorAll('.tab').forEach(function(tab, i) {
    tab.addEventListener('click', function() {
      var idx = parseInt(this.getAttribute('data-tab') || i || '0');
      if (typeof switchTab === 'function') switchTab(idx);
    });
  });

  // Header-Buttons
  var btnMap = {
    'btn-new':         newObj,
    'btn-csv':         exportCSV,
    'btn-pdf':         exportPDF,
    'btn-save':        saveObj,
    'btn-new2':        newObj,
    'btn-export-json': exportAllJSON,
    // Sidebar buttons
    'btn-save-sb':     saveObj,
    'btn-new-sb':      newObj,
    'sb-btn-export':   exportAllJSON
  };
  Object.keys(btnMap).forEach(function(id) {
    var e = document.getElementById(id);
    if (e) e.addEventListener('click', btnMap[id]);
  });

  // AI Button
  /* v950-guard: addEventListener ENTFERNT. #ai-btn traegt bereits
   * onclick="runAI()" (index.html:2410) — zwei Bindungen am selben Knopf
   * bedeuteten zwei Analysen und zwei Liter pro Klick.
   * Das onclick bleibt die Verdrahtung: es steht sichtbar am Element und wird
   * beim Lesen des HTML gefunden. Ein Listener 300 Zeilen entfernt nicht. */
  // var aiBtn = document.getElementById('ai-btn');
  // if (aiBtn) aiBtn.addEventListener('click', runAI);

  var btnIJ = document.getElementById('btn-import-json');
  var impFile = document.getElementById('imp-file');
  if (btnIJ && impFile) {
    btnIJ.addEventListener('click', function() { impFile.click(); });
    impFile.addEventListener('change', function() { importJSON(this); });
  }

  // Input-Events für Live-Berechnung
  var calcTriggers = ['kp','makler_p','notar_p','gba_p','gest_p','ji_p','san','moebl',
    'brw','mea','gsfl','nkm','ze','umlagef','afa_satz','geb_ant','zve','grenz',
    'ek','d1','d1z','d1t','d1_bindj','anschl_z','anschl_t','anschl_bj',
    'hg_ul','grundsteuer','ul_sonst','hg_nul','weg_r','eigen_r','mietausfall','nul_sonst',
    'kp1','kp2','kp3','kp4','mietstg','wertstg','kostenstg','leerstand','exit_bmy','btj',
    'svwert','bankval','wfl'];
  calcTriggers.forEach(function(id) {
    var e = document.getElementById(id);
    if (e) { e.addEventListener('input', calc); e.addEventListener('change', calc); }
  });

  // Header-Update
  ['str','hnr','ort','plz'].forEach(function(id) {
    var e = document.getElementById(id);
    if (e) e.addEventListener('input', updHeader);
  });


  // V22: Sidebar nicht mehr einklappbar — alte Settings cleanen
  var appWrap = document.querySelector('.app-wrap');
  if (appWrap) {
    appWrap.classList.remove('sb-collapsed');
    localStorage.removeItem('ji_sb_collapsed');
  }

  // V35: Mobile Sidebar Toggle (Off-Canvas <1024px)
  window.toggleMobileSidebar = function() {
    var aw = document.querySelector('.app-wrap');
    var bd = document.getElementById('sb-backdrop');
    var btn = document.getElementById('hdr-mobile-menu');
    if (!aw) return;
    var isOpen = aw.classList.toggle('sb-mobile-open');
    if (bd) bd.style.display = isOpen ? 'block' : 'none';
    if (btn) btn.classList.toggle('active', isOpen);
    // Body-Scroll blocken wenn Sidebar offen
    document.body.style.overflow = isOpen ? 'hidden' : '';
  };

  // Auf Resize: wenn auf Desktop zurück, Mobile-State zurücksetzen
  // v648: Schwelle 1024 -> 900. Ab 901px steht die Leiste als feste Spalte,
  // ein zurueckgebliebenes .sb-mobile-open haette dort den Backdrop stehen lassen.
  window.addEventListener('resize', function() {
    if (window.innerWidth > 900) {
      var aw = document.querySelector('.app-wrap');
      var bd = document.getElementById('sb-backdrop');
      if (aw && aw.classList.contains('sb-mobile-open')) {
        aw.classList.remove('sb-mobile-open');
        if (bd) bd.style.display = 'none';
        document.body.style.overflow = '';
        /* v1904a: derselbe Fehler wie in ui.js - der Knopf fuehrt den Zustand
           mit und muss mitgehen, sonst steht beim Zurueckwechseln aufs Handy
           ein X ueber einem geschlossenen Menue. */
        var hmb2 = document.getElementById('hdr-mobile-menu');
        if (hmb2) hmb2.classList.remove('active');
      }
    }
  });

  // Sidebar import button
  var sbBtnImport = document.getElementById('sb-btn-import');
  var sbImpFile = document.getElementById('sb-imp-file');
  if (sbBtnImport && sbImpFile) {
    sbBtnImport.addEventListener('click', function() { sbImpFile.click(); });
    sbImpFile.addEventListener('change', function() { importJSON(this); });
  }

  // Initial sidebar render
  if (typeof renderSaved === 'function') renderSaved();

  // Erste Berechnung
  calcNow();

  console.log('✓ Junker Immobilien Kalkulations-App V5.2 bereit');
});


// Wird von auth.js nach erfolgreichem Login aufgerufen
function onLoginSuccess(session) {
  // Update sidebar user display
  if (typeof updateUserDisplay === 'function') updateUserDisplay(session);
  // Show subscription badge in sidebar
  if (typeof renderSubscriptionBadge === 'function') {
    setTimeout(renderSubscriptionBadge, 200);
  }
  // Reload saved objects (user-specific now)
  if (typeof renderSaved === 'function') renderSaved();
  // Refresh portfolio summary
  if (typeof updateSidebarPortfolio === 'function') setTimeout(updateSidebarPortfolio, 600);

  // V49: Erstes Objekt automatisch laden (statt leeres Formular)
  setTimeout(function() {
    try {
      // Erste Card aus der Sidebar finden
      var firstCard = document.querySelector('.sb-list .sb-card[data-key]');
      if (firstCard && typeof loadSaved === 'function') {
        var key = firstCard.getAttribute('data-key');
        if (key) {
          loadSaved(key).catch(function(e) { console.warn('[V49] Auto-Load fail:', e); });
        }
      } else if (typeof calcNow === 'function') {
        // Kein Objekt vorhanden → leeres Formular bleibt + calc
        calcNow();
      }
    } catch (e) {
      console.warn('[V49] Auto-Load erstes Objekt fail:', e);
      if (typeof calcNow === 'function') calcNow();
    }
  }, 800);
}

// ═══════════════════════════════════════════════════════════════
// V187: Umlagefähige Kosten — bidirektionaler Sync zwischen
// Tab Miete (#umlagef, monatlich) und Tab Bewirtschaftung
// (#hg_ul + #grundsteuer + #ul_sonst + #kp1..4, jährlich)
// ═══════════════════════════════════════════════════════════════
(function() {
  'use strict';

  var _syncInProgress = false;  // Anti-Loop-Flag

  // Bewirtschaftungs-Felder die zur Summe beitragen
  var BWK_UL_FIELDS = ['hg_ul', 'grundsteuer', 'ul_sonst', 'kp1', 'kp2', 'kp3', 'kp4'];

  function _parseDe(s) {
    if (s == null) return 0;
    s = String(s).replace(/\./g, '').replace(',', '.').replace(/[^\d.\-]/g, '');
    return parseFloat(s) || 0;
  }

  function _getEl(id) { return document.getElementById(id); }

  function _bwkSum() {
    var sum = 0;
    BWK_UL_FIELDS.forEach(function(id) {
      var el = _getEl(id);
      if (el) sum += _parseDe(el.value);
    });
    return sum;
  }

  // Trigger: Miete → Bewirtschaftung
  // User ändert #umlagef (€/Monat) → schreibe (umlagef × 12) in #hg_ul
  // Setze andere UL-Felder NICHT zurück (User-Werte respektieren)
  // Wenn andere UL-Felder schon Werte haben: nur Differenz in hg_ul
  function _syncMieteToBwk() {
    if (_syncInProgress) return;
    _syncInProgress = true;
    try {
      var ufEl = _getEl('umlagef');
      if (!ufEl) return;
      var ufMonthly = _parseDe(ufEl.value);
      var ulYear = ufMonthly * 12;

      // Strategie: Wenn Bewirtschaftung leer ist (alle UL=0):
      //   Setze hg_ul = ulYear (User hat Miete-Wert eingegeben, Bewirt. ist neu)
      // Wenn Bewirtschaftung schon ausgefüllt:
      //   Anpassen so dass Summe = ulYear (skaliere hg_ul = ulYear - (sonstige))
      var hgUlEl = _getEl('hg_ul');
      if (!hgUlEl) return;

      var sonstige = 0;
      ['grundsteuer', 'ul_sonst', 'kp1', 'kp2', 'kp3', 'kp4'].forEach(function(id) {
        var el = _getEl(id);
        if (el) sonstige += _parseDe(el.value);
      });

      var newHgUl = Math.max(0, ulYear - sonstige);
      hgUlEl.value = Math.round(newHgUl);
    } finally {
      _syncInProgress = false;
    }
  }

  // Trigger: Bewirtschaftung → Miete
  // User ändert eines der UL-Felder → Summe / 12 in #umlagef
  function _syncBwkToMiete() {
    if (_syncInProgress) return;
    _syncInProgress = true;
    try {
      var ufEl = _getEl('umlagef');
      if (!ufEl) return;
      var sum = _bwkSum();
      var monthly = sum / 12;
      ufEl.value = monthly > 0 ? monthly.toFixed(2).replace('.', ',') : '';
    } finally {
      _syncInProgress = false;
    }
  }

  function _attachListeners() {
    var ufEl = _getEl('umlagef');
    if (ufEl) {
      ufEl.addEventListener('input', _syncMieteToBwk);
    }
    BWK_UL_FIELDS.forEach(function(id) {
      var el = _getEl(id);
      if (el) {
        el.addEventListener('input', _syncBwkToMiete);
      }
    });
    console.log('[umlagef-sync V187] Listeners attached: umlagef + ' + BWK_UL_FIELDS.length + ' BWK-Felder');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', _attachListeners);
  } else {
    setTimeout(_attachListeners, 100);
  }

  // Public API für QuickCheck-Übernahme
  window.DealPilotUmlagefSync = {
    fromYearly: function(ulYear) {
      _syncInProgress = true;
      try {
        var ufEl = _getEl('umlagef');
        if (ufEl) ufEl.value = (ulYear / 12).toFixed(2).replace('.', ',');
        var hgUl = _getEl('hg_ul');
        if (hgUl) hgUl.value = Math.round(ulYear);
      } finally {
        _syncInProgress = false;
      }
    },
    refresh: _syncBwkToMiete
  };
})();


// ═══════════════════════════════════════════════════════════════
// V187-h2: KI-Lage Cache-Hydration beim Object-Switch
// Wraps loadSaved() so that after loading data, KiLage gets hydrated.
// ═══════════════════════════════════════════════════════════════
(function() {
  'use strict';
  function _hookKiLage() {
    if (typeof window.loadSaved !== 'function') {
      setTimeout(_hookKiLage, 200);
      return;
    }
    if (window._kiLageHooked) return;
    var origLoadSaved = window.loadSaved;
    window.loadSaved = async function() {
      var result = await origLoadSaved.apply(this, arguments);
      try {
        var deal = window.currentDeal;
        if (deal && deal.ai_lage_cache) {
          // Hydrate mit cached result
          setTimeout(function() {
            if (window.KiLage && typeof window.KiLage.hydrate === 'function') {
              window.KiLage.hydrate(deal.ai_lage_cache);
            }
          }, 100);
        } else {
          // Object hat keinen Cache → leere Anzeige
          setTimeout(function() {
            if (window.KiLage && typeof window.KiLage.clearResult === 'function') {
              window.KiLage.clearResult();
            }
          }, 100);
        }
      } catch (e) { console.warn('[V187-h2] KiLage hydrate fail:', e); }
      return result;
    };
    window._kiLageHooked = true;
    console.log('[V187-h2] loadSaved gewrappt für KiLage-Cache');
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function() { setTimeout(_hookKiLage, 500); });
  } else {
    setTimeout(_hookKiLage, 500);
  }
})();
