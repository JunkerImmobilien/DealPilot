'use strict';

/* ──────────────────────────────────────────────────────
   Helpers
   ────────────────────────────────────────────────────── */
function parseDe(s){
  if(s==null) return 0;
  s = String(s).trim();
  if(!s) return 0;
  if(s.indexOf(',')>=0){ s = s.replace(/\./g,'').replace(',','.'); }
  var n = parseFloat(s);
  return isFinite(n) ? n : 0;
}
/* v5740 · Funktionscheck 02.12. Punkt 22: Die BMF-Arbeitshilfe fragt in Feld 22 (KPA G40) den „monatlichen
   Gesamtrohertrag (sog. Nettokaltmiete) incl. Stellplätze" (Vorlage März 2026). Übernommen wurde nur nkm, ohne
   die Stellplatzmiete der Zusätzlichen Einnahmen. Ungeteilt gilt der Betrag dort als Stellplatz (Regelfall wie
   im Marktbericht und in mfh-einheiten.js stellplatzNachziehen), aufgeteilt nur der Teil Stellplatz. Küche,
   Werbefläche und Sonstiges bleiben draußen: die Arbeitshilfe nennt nur die Stellplätze. */
function _bmfRohertragMonat(){
  var nkm = parseDe((document.getElementById('nkm') || {}).value);
  var Z = window.DpZeAufteilung, stp = 0;
  try {
    if (Z && Z.aufgeteilt && Z.aufgeteilt()) stp = (Z.teile && Z.teile().stp) || 0;
    else stp = parseDe((document.getElementById('ze') || {}).value);
  } catch (e) { stp = 0; }
  if (!(nkm > 0)) return { nkm: 0, stp: stp, summe: 0 };   /* ohne Wohnungsmiete bleibt das Feld Pflicht (Leerstand) */
  return { nkm: nkm, stp: stp, summe: Math.round((nkm + stp) * 100) / 100 };
}
window._bmfRohertragMonat = _bmfRohertragMonat;
function fmtEur(v, dec){
  if(v==null||!isFinite(v)) return '—';
  dec = dec==null ? 2 : dec;
  return new Intl.NumberFormat('de-DE',{minimumFractionDigits:dec,maximumFractionDigits:dec}).format(v) + ' €';
}
function fmtEurInt(v){ return fmtEur(v,0); }
function fmtPct(v, dec){
  if(v==null||!isFinite(v)) return '—';
  dec = dec==null ? 2 : dec;
  return new Intl.NumberFormat('de-DE',{minimumFractionDigits:dec,maximumFractionDigits:dec}).format(v) + ' %';
}
function $(id){ return document.getElementById(id); }
function setText(id,t){ var e=$(id); if(e) e.textContent = t; }
function toast(msg){
  // V289.2: nutze DealPilot's eigenes Toast-System
  if(typeof window.toast === 'function' && window.toast !== toast){
    window.toast(msg); return;
  }
  // Fallback: Eigenes Toast falls window.toast fehlt
  var t = $('toast'); if(!t){ console.log('[bmf]', msg); return; }
  t.textContent = msg; t.classList.add('show');
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(function(){ t.classList.remove('show'); }, 2400);
}


/* ──────────────────────────────────────────────────────
   Modal Steuerung — direkter Modus-Wechsel von der Card aus
   ────────────────────────────────────────────────────── */

// V289.2 PRODUCTION: Plan-Check via DealPilotConfig statt _SIMULATED_PLAN
/* W41-bmf-gate: Der EINFACHE Rechner fragte bisher nach 'bmf_advanced' —
   dem Pro-Extra. Der Toast sagte 'Investor-Plan', der Schluessel fragte nach
   Pro. Ein Kopierfehler, der Investor komplett ausgesperrt hat.
   Rechner = bmf_calc_export (Investor+) · Advanced = bmf_advanced (Pro+). */
function _hasBmfCalc(){
  try {
    if(window.DealPilotConfig && DealPilotConfig.pricing && typeof DealPilotConfig.pricing.hasFeature === 'function'){
      return DealPilotConfig.pricing.hasFeature('bmf_calc_export');
    }
  } catch(_) {}
  return false;
}
function _hasBmfAdvanced(){
  try {
    if(window.DealPilotConfig && DealPilotConfig.pricing && typeof DealPilotConfig.pricing.hasFeature === 'function'){
      return DealPilotConfig.pricing.hasFeature('bmf_advanced');
    }
  } catch(_) {}
  return false;
}
function _currentObjectId(){
  return (window.State && State.objectId) || window._currentObjectId
       || (/\/object\/([0-9a-f-]+)/i.exec(window.location.pathname) || [])[1] || null;
}
function _token(){
  if(window.Sub && typeof Sub.getToken === 'function') return Sub.getToken();
  return localStorage.getItem('ji_token') || localStorage.getItem('auth_token') || localStorage.getItem('token');
}
function _authHeaders(){
  var t = _token();
  var h = { 'Content-Type': 'application/json' };
  if(t) h['Authorization'] = 'Bearer ' + t;
  return h;
}

function openBMFFromMode(mode){
  // V289.2: Echter Plan-Check
  if(mode === 'advanced' && !_hasBmfAdvanced()){
    toast('🔒 Detaillierte Berechnung ist Teil des Pro-Plans');
    return;
  }
  if(mode === 'simple' && !_hasBmfCalc()){
    toast('🔒 BMF-Rechner ist Teil des Investor-Plans oder höher');
    return;
  }

  if(mode === 'simple'){
    // In der echten App: bestehender JS-BMF-Rechner (bmf-ui.js openBMFRechner)
    toast('Einfacher Modus, öffnet in der App den bestehenden BMF-Rechner');
    return;
  }

  // Detaillierter Modus: Werte aus Tab Investition lesen, dann Modal öffnen
  syncFromTabInvest();
  $('bmfOverlay').classList.add('open');
  document.body.style.overflow = 'hidden';
}

function _mockupCloseBMFModal_unused(){
  $('bmfOverlay').classList.remove('open');
  document.body.style.overflow = '';
}

/* ──────────────────────────────────────────────────────
   BIDIREKTIONALE SYNC Tab Investition ↔ BMF-Modal
   ────────────────────────────────────────────────────── */
function syncFromTabInvest(){
  // V289.2: Echte DealPilot-IDs → Modal-IDs mit .from-tab Markierung
  function _val(id){ var e = $(id); return e ? (e.value || '') : ''; }
  function _setField(id, val, isAuto){
    var e = $(id); if(!e) return;
    e.value = val;
    if(isAuto){
      e.classList.add('from-tab');
    }
  }
  function _formatEur(v){
    if(!v || !isFinite(v) || v === 0) return '';
    return new Intl.NumberFormat('de-DE', {minimumFractionDigits:2, maximumFractionDigits:2}).format(v);
  }

  // EUR-Felder aus Tab Investition (Nebenkosten)
  var eurPairs = [
    ['kp',       'ak_kp'],
    ['gest_e',   'ak_grest'],
    ['notar_e',  'ak_notar'],
    ['gba_e',    'ak_gba'],
    ['makler_e', 'ak_makler'],
    ['ji_e',     'ak_sonst'],   // ji_e ist 'Sonstige (€)' in Tab Investition
    ['san',      'ak_ahk']      // Sanierung als anschaffungsnahe HK
  ];
  /* v2257 · IMMER setzen, bei 0 leeren - wie die Eckdaten unten (V292.6.6).
     Gemessen am 15.10.2026: nach einem Objekt mit Nebenkosten (Sachsenstr.
     18: GrESt 11.700, Notar 3.960, Grundbuch 900, Sonstige 2.700) zeigte das
     Fenster beim naechsten Objekt OHNE Nebenkosten (Ravensberger Weg 38)
     dieselben Betraege, Anschaffungskosten 1.346.260 statt 1.327.000 €, und
     schickte sie an die Arbeitshilfe. */
  eurPairs.forEach(function(p){
    var v = parseDe(_val(p[0]));
    _setField(p[1], v > 0 ? _formatEur(v) : '', true);
  });

  // V292.6.6-pane2-force-fresh: Eckdaten aus Tab Objekt ERZWINGEN.
  // Vorher: Felder behielten HTML-Defaults (96,2 etc.) oder KI-Werte (brw 160)
  // wenn der Tab-Objekt-Wert 0 war. Jetzt: IMMER aus Tab Objekt setzen,
  // bei 0 leeren statt Default/KI-Wert behalten.
  /* v1488 · gemessen am 21.09.2026 an Rinteln (objart = MFH, 8 Einheiten):
     #bmf_art stand auf "Wohnungseigentum [WE]" - der ersten Option der Liste.
     Die Grundstuecksart wurde NIRGENDS aus dem Objekt gesetzt, sie blieb
     schlicht stehen. In der amtlichen Arbeitshilfe haengen daran die
     typisierten Herstellungskosten, die Bewirtschaftungskosten und die
     Miteigentumsrechnung - ein Mehrfamilienhaus als Eigentumswohnung
     gerechnet ergibt eine falsche Aufteilung, und nichts widerspricht.
     Die Liste der Arbeitshilfe kennt sieben Arten; abgebildet wird auf den
     Wortlaut der Vorlage, denn die Zelle ist dort eine Auswahlliste. */
  var _BMF_ART = {
    ETW:   'Wohnungseigentum [WE]',
    MFH:   'Mietwohngrundstücke (Mehrfamilienhäuser)',
    EFH:   'Ein- und Zweifamilienhäuser [EFH/ZFH]',
    ZFH:   'Ein- und Zweifamilienhäuser [EFH/ZFH]',
    DHH:   'Ein- und Zweifamilienhäuser [EFH/ZFH]',
    RH:    'Ein- und Zweifamilienhäuser [EFH/ZFH]',
    BUERO: 'Geschäftsgrundstücke, Bürogebäude',
    GESCH: 'Geschäftsgrundstücke, Geschäftshäuser',
    GEW:   'Geschäftsgrundstücke, Geschäftshäuser',
  };
  (function () {
    var sel = $('bmf_art'); if (!sel) return;
    var art = _BMF_ART[String(_val('objart') || '').toUpperCase()];
    if (!art) return;                       /* HOTEL, GAR, leer: nicht raten */
    var kennt = false;
    for (var i = 0; i < sel.options.length; i++) if (sel.options[i].value === art) kennt = true;
    if (!kennt) return;
    if (sel.value === art) return;
    sel.value = art;
    try { sel.dispatchEvent(new Event('change', { bubbles: true })); } catch (_) {}
  })();

  _setField('bmf_bj', _val('baujahr'), true);
  _setField('bmf_datum', _val('kaufdat'), true);
  // Wohnfläche mit Komma-Format — IMMER setzen (auch leeren bei 0)
  var wfl = parseDe(_val('wfl'));
  _setField('bmf_wfl', wfl > 0 ? wfl.toString().replace('.', ',') : '', true);
  // Grundstücksfläche — IMMER setzen
  var gsfl = parseDe(_val('gsfl'));
  _setField('bmf_gsfl', gsfl > 0 ? new Intl.NumberFormat('de-DE').format(gsfl) : '', true);
  // Bodenrichtwert — IMMER setzen (überschreibt stale KI-Wert)
  var brw = parseDe(_val('brw'));
  _setField('bmf_brw', brw > 0 ? brw.toString().replace('.', ',') : '', true);
  // MEA — IMMER setzen
  var mea = parseDe(_val('mea'));
  _setField('bmf_mea', mea > 0 ? mea.toString().replace('.', ',') : '', true);

  /* V300-miete-sync-readonly: bmf_miete aus nkm. Vorhanden -> readonly+Auto;
   * leer (Leerstand) -> editierbar + Pflichtfeld. */
  /* v1492 · Marcel 21.09.2026: "fuer mich sieht das aus, als ob das manchmal
     mit den Formatierungen nicht passt, der Felder."
     Gemessen an Rinteln: jedes Euro-Feld im Reiter 1 steht als "690.000,00",
     die Miete stand daneben als nacktes "4200". Zwei Schreibweisen fuer
     dieselbe Sorte Zahl im selben Fenster - das liest sich wie ein Fehler,
     auch wenn richtig gerechnet wird. Die Miete geht jetzt durch denselben
     Formatierer. */
  var _roh = _bmfRohertragMonat(), _nkm = _roh.summe;   /* v5740: inkl. Stellplätze (KPA G40) */
  var _mEl = $('bmf_miete');
  if (_mEl) {
    if (_nkm > 0) {
      _mEl.value = _formatEur(_nkm);   /* v1492: gleiches Format wie jedes andere Euro-Feld */
      _mEl.title = _roh.stp > 0 ? ('Nettokaltmiete ' + _formatEur(_roh.nkm) + ' € + Stellplätze ' + _formatEur(_roh.stp) + ' €') : '';
      _mEl.setAttribute('readonly', '');
      _mEl.setAttribute('data-auto', '');
      _mEl.classList.remove('dp-required-bmf');
      _mEl.removeAttribute('placeholder');
    } else {
      _mEl.value = '';
      _mEl.removeAttribute('readonly');
      _mEl.removeAttribute('data-auto');
      _mEl.classList.add('dp-required-bmf');
      _mEl.setAttribute('placeholder', 'Pflicht bei Leerstand');
    }
  }

  // Cascade
  if(typeof calcAk === 'function') setTimeout(calcAk, 50);

  // Auto-Trigger BMF wenn alle Pflichtfelder voll
  setTimeout(_maybeAutoTriggerBmf, 200);
}

/* ═══════════════════════════════════════════════════════════════════════
   v1382-BMFPFLICHT · DER RECHNER SAGT, WAS IHM FEHLT
   ═══════════════════════════════════════════════════════════════════════
   Marcels Befund: „den kann man aufmachen obwohl pflichtangaben fehlen."

   GEMESSEN, und es ist schlimmer als „das Fenster geht auf". Drei Befunde:

   1. `openBMFModal()` prueft NUR den Plan (`_hasBmfCalc()`), keine einzige
      Angabe.
   2. `runBmf()` prueft ebenfalls nichts — es schickt `0` fuer alles, was
      fehlt, an das Backend.
   3. Und das Backend rechnet damit durch. AM ECHTEN SERVICE GEMESSEN,
      Demo-Datensatz des Selbsttests, nur die Grundstuecksflaeche auf 0:

          mit Grundstuecksflaeche   Gebaeudeanteil  87,89 %
          OHNE (= 0)                Gebaeudeanteil 100,00 %

      Das ist kein Fehler, den man sieht. Es ist ein sauber aussehendes
      Ergebnis, das den Bodenwert auf null setzt — steuerlich der maximal
      guenstige Wert, und vor dem Finanzamt nicht haltbar.

   UND DIE ALTE LISTE WAR ZU KURZ. `required` fuehrte fuenf Felder;
   fachlich sind es acht (BMF-Arbeitshilfe Stand März 2026, dazu
   docs/kundendaten-checkliste.md, Abschnitt A2). Es fehlten ausgerechnet
   die GRUNDSTUECKSFLAECHE — die den Befund oben ausloest — und der
   MITEIGENTUMSANTEIL, ohne den bei einer Eigentumswohnung der Bodenwert
   nicht auf die Einheit umgelegt werden kann.

   Die Liste steht jetzt an EINER Stelle und wird von drei Seiten gelesen:
   dem Auto-Ausloeser, dem Hinweiskasten und `runBmf()`. */

/* Jede Angabe nennt ihr Feld im Modal, ihr Feld in der App und den Ort,
   an dem der Nutzer sie eintraegt — ein Hinweis, der nur „fehlt" sagt,
   schickt ihn suchen. */
var BMF_PFLICHT = [
  { id: 'ak_kp',     alt: 'kp',      name: 'Kaufpreis',            wo: 'Tab Investition' },
  /* `text`, weil ein Datum keine Zahl ist. Ohne das ginge die Pruefung
     ueber parseDe und traefe nur zufaellig: "2024-03-01" wird dabei zu
     2024 und besteht, "0000-00-00" waere 0 und fiele durch. Richtig ist
     hier die Frage, ob ueberhaupt etwas dasteht. */
  { id: 'bmf_datum', alt: 'kaufdat', name: 'Datum des Kaufvertrags', wo: 'Tab Objekt',
    art: 'text' },
  { id: 'bmf_bj',    alt: 'baujahr', name: 'Baujahr',              wo: 'Tab Objekt' },
  { id: 'bmf_wfl',   alt: 'wfl',     name: 'Wohn-/Nutzfläche',     wo: 'Tab Objekt' },
  { id: 'bmf_gsfl',  alt: 'gsfl',    name: 'Grundstücksfläche',    wo: 'Tab Objekt',
    warum: 'Ohne sie ist der Bodenwert null, der Rechner käme auf 100 % Gebäudeanteil.' },
  { id: 'bmf_brw',   alt: 'brw',     name: 'Bodenrichtwert',       wo: 'Tab Objekt',
    warum: 'Steht auch im Gutachterausschuss-Block dieses Fensters zum Übernehmen bereit.' },
  /* Nur bei Wohnungseigentum — die Pruefung haengt an der Grundstuecksart. */
  { id: 'bmf_mea',   alt: 'mea',     name: 'Miteigentumsanteil',   wo: 'Tab Objekt',
    nurWE: true,
    warum: 'Bei einer Eigentumswohnung wird der Bodenwert darüber auf die Einheit umgelegt.' }
];

/* Liest einen Wert aus dem Modalfeld, sonst aus dem App-Feld. Genau die
   Reihenfolge, die runBmf() selbst benutzt — sonst meldete der Kasten
   „fehlt", waehrend gerechnet wird, oder umgekehrt. */
function _bmfWert(e){
  function _raw(id){ var el = $(id); return el ? String(el.value || '').trim() : ''; }
  return _raw(e.id) || (e.alt ? _raw(e.alt) : '');
}

function _bmfIstWE(){
  var a = ($('bmf_art') || {}).value || '';
  return /wohnungseigentum|\[WE\]/i.test(a);
}

/* Die eine Wahrheit: was fehlt gerade? */
function _bmfFehlend(){
  var fehlt = [];
  for (var i = 0; i < BMF_PFLICHT.length; i++){
    var e = BMF_PFLICHT[i];
    if (e.nurWE && !_bmfIstWE()) continue;
    var v = _bmfWert(e);
    /* Eine 0 ist hier keine Angabe: weder ein Grundstueck von 0 m2 noch
       ein Bodenrichtwert von 0 EUR/m2 kommt vor, und parseDe('') ist
       ebenfalls 0. Beides muss dasselbe bedeuten — fehlt.
       Textfelder (das Datum) beantworten dagegen nur die Frage, ob
       ueberhaupt etwas dasteht. */
    if (e.art === 'text' ? !v : (!v || !(parseDe(v) > 0))) fehlt.push(e);
  }
  return fehlt;
}

/* Den Kasten zeichnen und die betroffenen Felder markieren. */
function _bmfPflichtZeichnen(){
  var box = $('bmfPflichtBox');
  if (!box) return [];
  var fehlt = _bmfFehlend();

  /* Markierung immer erst abraeumen — sonst bleibt sie an einem Feld
     stehen, das inzwischen gefuellt ist. */
  for (var j = 0; j < BMF_PFLICHT.length; j++){
    var el = $(BMF_PFLICHT[j].id);
    if (el) el.classList.remove('dp-required-bmf');
  }

  if (!fehlt.length){
    box.hidden = true; box.innerHTML = '';
    /* v1493: AUCH hier nachziehen. Vorher sprang die Funktion an dieser
       Stelle heraus, und die Sperre aus dem Zustand davor blieb stehen -
       gemessen: Baujahr nachgetragen, Reiter weiter zu. Ein Schloss, das
       sich nicht wieder oeffnet, ist schlimmer als keines. */
    try { _bmfTabsSperren(); } catch(e) {}
    return fehlt;
  }

  var zeilen = fehlt.map(function(e){
    var el = $(e.id);
    if (el) el.classList.add('dp-required-bmf');
    return '<li><b>' + e.name + '</b> <span class="bmfpf-wo">' + e.wo + '</span>'
         + (e.warum ? '<br><span class="bmfpf-warum">' + e.warum + '</span>' : '')
         + '</li>';
  }).join('');

  box.innerHTML =
    '<div class="bmfpf-kopf">Es fehlen ' + fehlt.length + ' Pflichtangabe'
      + (fehlt.length === 1 ? '' : 'n') + ' — solange wird nicht gerechnet.</div>'
    + '<ul class="bmfpf-liste">' + zeilen + '</ul>'
    + '<div class="bmfpf-fuss">Die BMF-Arbeitshilfe rechnet auch mit Lücken, sie setzt '
    + 'das Fehlende dann auf null. Dabei kommt eine Aufteilung heraus, die '
    + 'plausibel aussieht und vor dem Finanzamt nicht hält. Deshalb hält der '
    + 'Rechner hier an, statt eine Zahl zu liefern.</div>';
  box.hidden = false;
  try { _bmfTabsSperren(); } catch(e) {}   /* v1492 */
  return fehlt;
}

// V289.2: Auto-Berechnen wenn alle Pflichtfelder ausgefüllt
/* v1499: ... aber nur, wenn das Ergebnis auch jemand sieht. Vorher lief die
   Rechnung beim Oeffnen und nach jeder Eingabe - jedes Mal ein LibreOffice-
   Lauf von rund drei Sekunden, auch wenn der Nutzer nur die
   Anschaffungskosten eintippen wollte. Gerechnet wird jetzt, wenn ein Reiter
   das Ergebnis zeigt. `erzwingen` ist der ausdrueckliche Wunsch - etwa beim
   Wechsel auf Reiter 3 oder 4. */
function _bmfErgebnisSichtbar(){
  var aktiv = document.querySelector('.bmfmo-pane.active');
  return !!aktiv && _BMF_BRAUCHT_ERGEBNIS.indexOf(aktiv.id) >= 0;
}
function _maybeAutoTriggerBmf(erzwingen){
  if (!erzwingen && !_bmfErgebnisSichtbar()) return;
  /* v1382: derselbe Prueter wie fuer Kasten und Knopf. Die alte Liste
     stand hier als Literal und war zu kurz. */
  var fehlt = _bmfPflichtZeichnen();
  if (fehlt.length) {
    var h = $('bmfAutoHint');
    if (h) h.textContent = 'Angehalten — ' + fehlt.length + ' Pflichtangabe'
      + (fehlt.length === 1 ? '' : 'n') + ' fehlt' + (fehlt.length === 1 ? '' : 'en') + '.';
    return;
  }
  // Alle Pflichtfelder voll → runBmf() automatisch
  if(typeof runBmf === 'function'){
    runBmf();
  }
}

function syncToTabInvest(){
  // Beim "Übernehmen": #g15_geplant → Tab Investition #san_invest
  var g15 = parseDe(($('g15_geplant') || {}).value);
  var sanEl = $('san_invest');
  if(sanEl){
    sanEl.value = g15 > 0 ? g15.toFixed(0) : '';
    // Live-Update der Anzeige im Tab Investition
    if(typeof updateTabInvestSync === 'function') updateTabInvestSync();
  }
}

document.addEventListener('keydown', function(e){
  if(e.key === 'Escape' && $('bmfOverlay').classList.contains('open')){
    closeBMFModal();
  }
});

/* v1492 · Marcel: "man kann es ja oeffnen, kann dann sagen, wenn Daten
   fehlen und kann dann vielleicht nicht weiterklicken. Weil dafuer muessen ja
   alle Daten vorhanden sein."
   Vorher liess sich jeder Reiter oeffnen. Auf Reiter 3 und 4 stand dann
   entweder nichts oder - schlimmer - der Stand des zuletzt gerechneten
   Objekts: Zahlen, die aussehen wie die eigenen. Das Fenster geht weiter
   auf (man soll ja sehen, was fehlt), aber die Reiter, die ein Ergebnis
   zeigen, bleiben zu, bis es eines gibt. */
/* v1860 · Gemessen (Hermannstraße, sichtbarer Tab, 26 s): ein Klick auf den
   Reiter „BMF-Ergebnis" (p-bmf) löste KEINEN Rechenlauf aus — er stand
   nicht in dieser Liste, obwohl er das Ergebnis zeigt. Nur „Weiter →"
   erzwang ihn. Jetzt rechnet auch der direkte Klick. */
var _BMF_BRAUCHT_ERGEBNIS = ['p-bmf', 'p-afa', 'p-hebel'];

function _bmfTabsSperren(){
  var fehlt = (typeof _bmfFehlend === 'function') ? _bmfFehlend() : [];
  var zu = fehlt.length > 0;
  document.querySelectorAll('.bmfmo-tab').forEach(function(b){
    if (_BMF_BRAUCHT_ERGEBNIS.indexOf(b.dataset.pane) < 0) return;
    b.classList.toggle('bmfmo-tab-gesperrt', zu);
    b.setAttribute('aria-disabled', zu ? 'true' : 'false');
    b.title = zu
      ? 'Erst die Pflichtangaben ausfuellen - es fehlen noch ' + fehlt.length + '.'
      : '';
  });
  var weiter = document.getElementById('btnBmfNext');
  if (weiter) {
    var aktiv = document.querySelector('.bmfmo-pane.active');
    var zielGesperrt = zu && aktiv && _BMF_BRAUCHT_ERGEBNIS.indexOf(
      _BMF_PANE_ORDER[_BMF_PANE_ORDER.indexOf(aktiv.id) + 1]) >= 0;
    weiter.classList.toggle('bmfmo-tab-gesperrt', !!zielGesperrt);
  }
  return fehlt;
}

function switchPane(id){
  /* Sperre zuerst - erst danach wird irgendetwas umgeschaltet. */
  if (_BMF_BRAUCHT_ERGEBNIS.indexOf(id) >= 0) {
    var fehlt = (typeof _bmfFehlend === 'function') ? _bmfFehlend() : [];
    if (fehlt.length) {
      if (typeof _bmfPflichtZeichnen === 'function') _bmfPflichtZeichnen();
      var namen = fehlt.map(function(e){ return e.name; }).join(', ');
      if (typeof window.toast === 'function') {
        window.toast('Noch nicht so weit \u2014 es fehlt: ' + namen);
      }
      var box = document.getElementById('bmfPflichtBox');
      if (box && box.scrollIntoView) box.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
  }
  // V289.2.3: Klassen-Fix — beim Mockup-Rename wurden HTML-Klassen .mtab → .bmfmo-tab
  // umbenannt, aber diese JS-Selektoren nicht mit gefixt → Tabs ohne Funktion.
  document.querySelectorAll('.bmfmo-tab').forEach(function(b){
    b.classList.toggle('active', b.dataset.pane === id);
  });
  document.querySelectorAll('.bmfmo-pane').forEach(function(p){
    p.classList.toggle('active', p.id === id);
  });
  // V289.2.3: Footer-Navigation aktualisieren
  if(typeof _updateFooterNav === 'function') _updateFooterNav(id);
  /* v3047 · auch über „Weiter" erreicht rechnet der Bodenabschlag seine Seite (sonst nur beim Reiter-Klick) */
  if (id === 'p-boden') { try { if (window.DpBmfBodenabschlag && window.DpBmfBodenabschlag.rechnen) window.DpBmfBodenabschlag.rechnen(); } catch(e) {} }
  try { _bmfTabsSperren(); } catch(e) {}   /* v1492 */

  /* v1499: JETZT rechnen - der Reiter zeigt gleich ein Ergebnis. */
  if (_BMF_BRAUCHT_ERGEBNIS.indexOf(id) >= 0) {
    try { if (typeof window._v292Pipeline === 'function') window._v292Pipeline(); } catch(e) {}
    try { _maybeAutoTriggerBmf(true); } catch(e) {}
  }

  // V289.2.5: Pane-spezifische Render-Funktionen
  if(id === 'p-afa' && typeof _renderVergleich === 'function'){
    setTimeout(_renderVergleich, 30);
  }
  if(id === 'p-hebel'){
    if(typeof _syncSanierungViz === 'function') setTimeout(_syncSanierungViz, 30);
    if(typeof _renderKlauselText === 'function') setTimeout(_renderKlauselText, 30);
  }
  // Hebel-Tab: bei Aktivierung neu rendern (BMF-Werte könnten sich geändert haben)
  if(id === 'p-hebel'){
    updateInv();  // Triggert Cascade: Varianten, 15%, Risiko, Empfehlung, Klausel
  }
}


/* ──────────────────────────────────────────────────────
   Anschaffungskosten — Live-Summe
   ────────────────────────────────────────────────────── */
function calcAk(){
  var fields = ['ak_kp','ak_ahk','ak_grest','ak_notar','ak_gba','ak_makler','ak_ji',
                'ak_fahrt','ak_verpfl','ak_hotel',
                'ak_gutachten','ak_anwalt','ak_sonst'];
  var total = 0;
  fields.forEach(function(id){
    var el = $(id); if(!el) return;
    total += parseDe(el.value);
  });
  /* v3511 · Kosten der Kaufpreisaufteilung als Anschaffungsnebenkosten (Vorgabe) - die Summe traegt
     _bmfAhk (AfA-Varianten, 15-%-Grenze) und die PDF-Anlage */
  try { if (window.DpKpaKosten) total += DpKpaKosten().ank; } catch (e) {}
  /* v994-total: Leiste = AK(+HK), Rohwert ohne HK in dataset.raw fuer alle internen Leser */
  (function(){
    var _e = $('ak_total'); var _h = (typeof _bmfHk === 'function') ? _bmfHk() : 0;
    if(_e){ _e.dataset.raw = String(total); _e.textContent = '€ ' + fmtEur(total + _h, 2).replace(' €',''); }
    var _l = $('ak_total_label');
    if(_l) _l.textContent = (_h > 0) ? 'Anschaffungs- & Herstellungskosten insgesamt' : 'Anschaffungskosten insgesamt';
  })();
  setText('r_ak_show', fmtEur(total,2));
  /* v5710f · Funktionscheck 02.12.2026: die Karte „Anschaffungskosten (aus Schritt 1)“ zeigte 1.634.822 € (mit Sanierung und Inventar), Schritt 1 selbst 1.428.853 €. Sie zeigt jetzt dieselbe Zahl wie Schritt 1 (Immobilie ohne Inventar plus Nebenkosten). */
  try { setText('bmf_ak_ctx', fmtEur(_bmfAhk(100).gebAhk, 2)); } catch (e) { setText('bmf_ak_ctx', fmtEur(total,2)); }
  // AfA-Vorschau aktualisieren
  updateAfaPreview(total);
}

function calcFahrt(){
  var km = parseDe($('ak_fahrt_km').value);
  var satz = parseDe($('ak_fahrt_satz').value);
  if(km > 0 && satz > 0){
    var total = km * satz;
    $('ak_fahrt').value = fmtEur(total,2).replace(' €','').trim();
    calcAk();
  }
}


/* ──────────────────────────────────────────────────────
   Verfahrens-Toggle
   ────────────────────────────────────────────────────── */
var VERF_INFOS = {
  auto: '<strong>Automatik</strong>, BMF-Logik wählt das passende Verfahren: bekannter Vergleichsfaktor → Vergleichswert, sonst bekannte Miete → Ertragswert, sonst Sachwert.',
  ertrag: '<strong>Ertragswertverfahren</strong>, Standard für Renditeobjekte mit bekannter Miete. Wird vom Finanzamt anerkannt, wenn ein lokaler Liegenschaftszinssatz vorliegt.',
  sach: '<strong>Sachwertverfahren</strong>, Fallback für Eigennutzung (EFH/ZFH ohne Vermietung). Basiert auf Bodenwert + Gebäudesachwert nach BGF-Kostenkennwerten.',
  vergl: '<strong>Vergleichswertverfahren</strong>, Nur wenn lokaler Vergleichsfaktor des Gutachterausschusses vorliegt. Bei ETW oft am genauesten.'
};
function setVerf(v){
  document.querySelectorAll('.verf-btn').forEach(function(b){
    b.classList.toggle('active', b.dataset.verf === v);
  });
  $('verf-info').innerHTML = VERF_INFOS[v];
}


/* ──────────────────────────────────────────────────────
   BMF-Demos (gecachte Werte aus realem Roundtrip)
   ────────────────────────────────────────────────────── */
var DEMOS = {
  etw1998: {
    art:'Wohnungseigentum [WE]', datum:'2021-09-23', kp:'139.178,00', bj:1998, wfl:'118',
    gsfl:'2.393', brw:'130', mea:'7,10', miete:'753,00',
    result: { bodenwert:22087.39, sachwert:213483.39, ertragswert:182257.50, vergleichswert:0,
              verkehr:182257.50, geb_pct:87.89, kp_grund:16854.46, kp_geb:122323.54 }
  },
  real1: {
    art:'Wohnungseigentum [WE]', datum:'2021-09-23', kp:'91.656,00', bj:1998, wfl:'68',
    gsfl:'2.393', brw:'130', mea:'4,10', miete:'541,00',
    result: { bodenwert:12754.69, sachwert:123050.69, ertragswert:132884.96, vergleichswert:0,
              verkehr:132884.96, geb_pct:90.41, kp_grund:8789.81, kp_geb:82866.19 }
  },
  real2: {
    art:'Wohnungseigentum [WE]', datum:'2021-09-23', kp:'138.519,34', bj:1998, wfl:'118',
    gsfl:'2.393', brw:'130', mea:'7,10', miete:'935,00',
    result: { bodenwert:22087.39, sachwert:213483.39, ertragswert:236065.15, vergleichswert:0,
              verkehr:236065.15, geb_pct:90.65, kp_grund:12951.56, kp_geb:125567.78 }
  },
  real3: {
    art:'Wohnungseigentum [WE]', datum:'2024-12-18', kp:'186.936,47', bj:1994, wfl:'96,2',
    gsfl:'1.570', brw:'120', mea:'7,10', miete:'748,80',
    result: { bodenwert:13376.40, sachwert:151616.40, ertragswert:158696.68, vergleichswert:0,
              verkehr:158696.68, geb_pct:91.58, kp_grund:15740.05, kp_geb:171196.42 }
  }
};

function loadDemo(key){
  var d = DEMOS[key]; if(!d) return;
  $('bmf_art').value = d.art;
  $('bmf_datum').value = d.datum;
  $('bmf_bj').value = d.bj;
  $('bmf_wfl').value = d.wfl;
  $('bmf_gsfl').value = d.gsfl;
  $('bmf_brw').value = d.brw;
  $('bmf_mea').value = d.mea;
  $('bmf_miete').value = d.miete;
  // Reset modernisierungs-Selects
  ['bmf_mod_dach','bmf_mod_fenster','mod_leit','mod_heiz','mod_daemm','mod_bad','mod_innen','mod_grdr'].forEach(function(id){
    if($(id)) $(id).value = 'nein';
  });
  $('bmfResult').style.display = 'none';
  $('bmfStatus').className = 'banner info';
  $('bmfStatus').innerHTML = '<strong>Demo geladen:</strong> ' + key.toUpperCase() + ' — auf „Berechnen" tippen.';
  $('btnDl').disabled = true;
  toast('Demo ' + key + ' geladen');
}

function runBmf(){
  /* v3510 · OHNE FENSTER KEIN LAUF. Gemessen 16.11.2026 (Andersenweg, Fenster nie geladen, weil der Plan
     noch nicht da war): runBmf rechnete trotzdem - Grundstuecksart fiel auf „Wohnungseigentum [WE]",
     Miete 0, Ertragswert -42.676 EUR, Gebaeudeanteil 64,53 % statt 58,45 %, und das PDF druckte es.
     Grundstuecksart und Miete stehen NUR im Fenster; fehlt es, rechnet das Verfahren halb. */
  /* v7560 · document.getElementById statt $: der $-Ersatz aus V292.6.2 (Ende dieser Datei) liefert fuer jede
     fehlende ID ein Ersatzobjekt, `!$('bmf_art')` war damit nie wahr und die Sperre wirkungslos. Gemessen
     12.12.2026 mit tools/bmf-rechner-pruefen.mjs (F): ohne Fenster ging ein MFH weiter als ETW an die Arbeitshilfe. */
  if (!document.getElementById('bmf_art')) { try { console.warn('[bmf] runBmf ohne Fenster - kein Lauf'); } catch (e) {} return; }
  // V289.2: Echter Backend-Call statt Mock
  // V289.2.5 Issue #5/6: Lage aus echten DealPilot-Feldern (plz/ort/str/hnr) statt ak_plz/etc.
  //                       + _lastBmfInputs persistieren für XLSX-Download
  /* v1382-BMFPFLICHT · DER RIEGEL, AUF DEN ES ANKOMMT.
     Der Kasten oben ist die Auskunft; DIESE Zeile ist die Sperre. Ohne sie
     schickt jeder andere Aufrufer (Feld-Handler, Uebernehmen-Knoepfe des
     Gutachterausschuss-Blocks, ein spaeterer Zweig) weiter Nullen an das
     Backend — und bekommt 100 % Gebaeudeanteil zurueck, ohne dass etwas
     widerspricht. Kein Verfahren rechnet halb. */
  var _fehlt = (typeof _bmfPflichtZeichnen === 'function') ? _bmfPflichtZeichnen() : [];
  if (_fehlt.length) {
    var _h0 = $('bmfAutoHint');
    if (_h0) _h0.textContent = 'Angehalten, es fehlt: '
      + _fehlt.map(function(e){ return e.name; }).join(', ') + '.';
    var _r0 = $('bmfResult');
    if (_r0) _r0.style.display = 'none';
    var _b0 = $('btnBmf');
    if (_b0) _b0.disabled = false;
    return;
  }
  var btn = $('btnBmf');
  var hint = $('bmfAutoHint');
  if(btn){ btn.disabled = true; }
  if(hint){ hint.textContent = 'Berechnung läuft...'; }

  function _v(id){ var e = document.getElementById(id); return e ? (e.value || '').trim() : ''; }
  var inputs = {
    lage: (_v('str') + ' ' + _v('hnr')).trim() + ', ' + (_v('plz') + ' ' + _v('ort')).trim(),
    grundstuecksart: ($('bmf_art') || {}).value || 'Wohnungseigentum [WE]',
    /* v7560 · Gebäudeart nach NHK 2010 für Ein-/Zweifamilienhäuser (bmfService grundstuecksartVorlage: die
       Auswahlliste der Arbeitshilfe kennt „Ein- und Zweifamilienhäuser [EFH/ZFH]“ nicht, nur die Gebäudearten) */
    nhk_haus: _v('nhk_haus'), nhk_geschosse: _v('nhk_geschosse'), nhk_dach: _v('nhk_dach'),
    zfh: String(_v('objart')).toUpperCase() === 'ZFH',
    kaufdatum: ($('bmf_datum') || {}).value || _v('kaufdat') || '',
    /* V293-A-prognose-ak: BMF-Eingabe = PROGNOSE-AK (nicht Brutto-KP), gemaess Doku Phase 3->4.
     * Identische Formel wie Backend-Pipeline (phase2+phase3):
     *   immobilien_kp = kp_brutto - inventar ; prognose_ak = immobilien_kp + NK.
     * Macht _lastBmfResults-Quote == Pipeline-Quote (z.B. 90,53%). Betraege bleiben Phase-6. */
    kaufpreis: (function(){
      var kpBrutto = parseDe(($('ak_kp') || {}).value) || parseDe(_v('kp'));
      var invSum = (parseDe(_v('inv_kueche')) || 0) + (parseDe(_v('inv_moebel')) || 0)
                 + (parseDe(_v('inv_geraete')) || 0) + (parseDe(_v('inv_pv')) || 0)
                 + (parseDe(_v('inv_stellplatz')) || 0) + (parseDe(_v('inv_sonst')) || 0);
      /* v2267: Inventar nur in #moebl (Detailbox leer) - derselbe Rueckfall wie v2265
         in den Pipeline-Eingaben. Gemessen Ravensberger Weg 38: Schritt 3 und
         Bodenabschlag rechneten mit 1.240.000 statt 1.233.000 EUR. */
      if (!(invSum > 0)) invSum = parseDe(_v('moebl')) || 0;
      var immoKp = Math.max(0, kpBrutto - invSum);
      var nk = (parseDe(_v('gest_e')) || 0) + (parseDe(_v('notar_e')) || 0)
             + (parseDe(_v('gba_e')) || 0) + (parseDe(_v('makler_e')) || 0)
             /* v2260 · „Sonstige" (ji_e) stand hier UND kam unten als ak_sonst
                noch einmal an - syncFromTabInvest spiegelt ji_e nach ak_sonst.
                Gemessen am 15.10.2026, Ravensberger Weg 38: Sonstige 2.728 EUR,
                an die Arbeitshilfe gingen 1.245.456 statt 1.242.728 EUR. Der
                Betrag zaehlt jetzt EINMAL, ueber ak_sonst (dort im Fenster
                aenderbar); ji_e nur, wenn es das Feld nicht gibt. */
             + ($('ak_sonst') ? 0 : (parseDe(_v('ji_e')) || 0));
      /* v1478 · Marcel 21.09.2026: "warum ist die Fahrten nicht mit drin? das sind
         Fahrten die ja mit dem Kauf zusammenhaengen". Richtig — Fahrten zum Objekt
         und zum Notar, ein Wertgutachten zur Kaufentscheidung, Anwaltskosten des
         Erwerbs und sonstige Erwerbskosten sind ANSCHAFFUNGSNEBENKOSTEN. Sie
         gehoeren in die Summe, die die Arbeitshilfe aufteilt. Bis hierher kamen
         nur GrESt, Notar, Grundbuch, Makler und Vermittlung an.
         NICHT hier hinein gehoeren Kosten, die erst die AfA ermitteln
         (Honorar fuer die Kaufpreisaufteilung, Restnutzungsdauergutachten,
         Steuerberatung) — die sind sofort abziehbar und stehen im Reiter
         Bodenabschlag als eigener Posten. */
      var nkWeitere = (parseDe(_v('ak_fahrt')) || 0) + (parseDe(_v('ak_gutachten')) || 0)
                    + (parseDe(_v('ak_anwalt')) || 0) + (parseDe(_v('ak_sonst')) || 0);
      /* v3511 · Kosten der Kaufpreisaufteilung als Anschaffungsnebenkosten (Vorgabe, kpa-kosten.js) */
      var kpaAnk = window.DpKpaKosten ? DpKpaKosten().ank : 0;
      return immoKp + nk + nkWeitere + kpaAnk;
    })(),
    baujahr: parseInt(($('bmf_bj') || {}).value || _v('baujahr')) || 0,
    wohnflaeche: parseDe(($('bmf_wfl') || {}).value || _v('wfl')),
    grundstuecksgroesse: parseDe(($('bmf_gsfl') || {}).value || _v('gsfl')),
    bodenrichtwert: parseDe(($('bmf_brw') || {}).value || _v('brw')),
    /* hinterland-1 (v6670) · Hinterland als zweite Teilflaeche (KPA G20/K20, Ziffern 13/14 der Anleitung) */
    grundstuecksgroesse2: (function(){ var f = window.DpHinterland && DpHinterland.bmfFlaeche2(($('bmf_brw') || {}).value || _v('brw')); return f ? f.qm : ''; })(),
    bodenrichtwert2: (function(){ var f = window.DpHinterland && DpHinterland.bmfFlaeche2(($('bmf_brw') || {}).value || _v('brw')); return f ? f.eur_qm : ''; })(),
    /* V292.6.8-runbmf-mea: MEA aus bmf_mea (war hardcoded 0 → negativer Gebäudeanteil in Pane 3!) */
    mea_zaehler: (function(){
      var pct = parseDe(($('bmf_mea') || {}).value || _v('mea'));
      return pct > 0 ? Math.round(pct * 100) : 1000;
    })(),
    mea_nenner: (function(){
      var pct = parseDe(($('bmf_mea') || {}).value || _v('mea'));
      return pct > 0 ? 10000 : 1000;
    })(),
    /* v3345 · Garagen und Wohneinheiten gingen nie an die Arbeitshilfe (KPA G13, G42) - die Vorlage
       rechnete ein Mehrfamilienhaus ohne Verwaltungs-/Instandhaltungskosten je Einheit und ohne Garagen.
       Gemessen 12.11.2026 an einem MFH mit 6 WE und 6 Garagen: 60,27 % statt 57,61 % Gebaeudeanteil.
       Wohneinheiten nur bei MFH / gemischt genutzt (bei WE und EFH fuellt die Vorlage selbst). */
    garagen: (parseInt(_v('garagen'), 10) > 0) ? parseInt(_v('garagen'), 10) : '',
    wohneinheiten: (function(){
      var art = ($('bmf_art') || {}).value || '';
      var n = parseInt(_v('einheiten'), 10);
      return (/Mietwohngrundst|gemischt genutzt/.test(art) && !/^Teileigentum/.test(art) && n > 0) ? n : '';
    })(),
    miete_bekannt: ($('bmf_miete') && parseDe($('bmf_miete').value) > 0) ? 'Ja' : 'Nein',
    miete_monatlich: parseDe(($('bmf_miete') || {}).value),
    /* v974-bmf-wiring: LZ korrekt (war sachwertfaktor), SWF aus gaa_swf, Modernisierung + Vergleichsfaktor mitschicken */
    liegenschaftszinssatz: parseDe(($('bmf_lzs') || {}).value) || parseDe(($('gaa_lzs') || {}).value) || '',
    sachwertfaktor: (parseDe(($('gaa_swf') || {}).value) > 0 ? parseDe(($('gaa_swf') || {}).value) : 1),
    regionalfaktor: 1,
    vergleichsfaktor_vorhanden: (parseDe(($('bmf_vergl') || {}).value) > 0) ? 'Ja' : 'Nein',
    vergleichsfaktor: parseDe(($('bmf_vergl') || {}).value) || '',
    bezugsmassstab: 'Wohn- bzw. Nutzfl\u00e4che',
    mod_dach:          (($('bmf_mod_dach')  || {}).value) || 'nein',
    mod_fenster:       (($('bmf_mod_fenster')|| {}).value) || 'nein',
    mod_leitungen:     (($('mod_leit')  || {}).value) || 'nein',
    mod_heizung:       (($('mod_heiz')  || {}).value) || 'nein',
    mod_waermedaemmung:(($('mod_daemm') || {}).value) || 'nein',
    mod_baeder:        (($('mod_bad')   || {}).value) || 'nein',
    mod_innenausbau:   (($('mod_innen') || {}).value) || 'nein',
    mod_grundriss:     (($('mod_grdr')  || {}).value) || 'nein'
  };

  // V289.2.5 Issue #6: für späteren XLSX-Download
  window._lastBmfInputs = inputs;

  fetch('/api/v1/bmf/aufteilung', {
    method: 'POST',
    headers: _authHeaders(),
    body: JSON.stringify({ inputs: inputs, include_file: false })
  })
  .then(function(r){
    if(!r.ok){ return r.json().then(function(e){ throw new Error(e.error || 'HTTP ' + r.status); }); }
    return r.json();
  })
  .then(function(data){
    if(!data.ok || !data.results){
      throw new Error('Unerwartete Antwort vom Backend');
    }
    window._lastBmfResults = data.results;
    try { data.results._fuer = window._currentObjKey || null; } catch(e) {}   /* v3184: Ergebnis gehoert zu DIESEM Objekt (bmf-ausgabe.js) */
    try { data.results._vorlage = (data.meta && data.meta.template_version) || null; } catch(e) {}   /* v3481: Fassung der verwendeten Arbeitshilfe */
    renderBmfResult(data.results, null);
    if(hint){ hint.textContent = '✓ Berechnung aktualisiert (' + new Date().toLocaleTimeString('de-DE') + ')'; }
    // Persistenz
    _persistBmfState();
  })
  .catch(function(err){
    console.error('[bmf] runBmf failed:', err);
    if(hint){ hint.textContent = 'Fehler: ' + err.message; hint.style.color = 'var(--red,#B8625C)'; }
    toast('Fehler bei BMF-Berechnung: ' + err.message);
  })
  .finally(function(){
    if(btn){ btn.disabled = false; }
  });
}

function renderBmfResult(results, demoLabel){
  if(!results) return;
  function val(key){ var r = results[key]; return r && (typeof r.value !== 'undefined') ? r.value : null; }
  var afaBasis = val('kaufpreisanteil_gebaeude');
  var gebanteil = val('gebaeudeanteil_prozent');
  // updateAfaPreview falls vorhanden
  if(typeof updateAfaPreview === 'function'){
    updateAfaPreview(afaBasis || 0);
  }
  // Mockup-Helfer: setText auf div-IDs
  if(typeof setText === 'function'){
    setText('bmf_geb_anteil', gebanteil != null ? gebanteil.toFixed(2).replace('.', ',') + ' %' : '—');
    setText('bmf_afa_basis', afaBasis != null ? fmtEur(afaBasis, 2) : '—');
  }
  // PDF-Button aktivieren
  var pdfBtn = $('btnBmfPdf');
  if(pdfBtn) pdfBtn.disabled = false;
}

/* v3018d · Marcel 28.10.2026: „die Anlage zur Kaufpreisaufteilung sah gerade recht leer aus“.
   Gemessen: dieser ALTE Weg (pdf-anlage-bmf.js) las ak_str/ak_plz/ak_ort, die es nicht gibt -
   „Lage —“, Dateiname „BMF_Anlage_Finanzamt_____“. Seit v1860 nimmt das Fenster den genauen
   Export; drei Wege (bmf-wahl, Deal-Aktion, ReadyCheck) riefen noch diesen. Jetzt gibt es EINE
   Ausgabe: exportBmfPdf leitet weiter (fuer fremde Aufrufer), das Alte bleibt unter
   _exportBmfPdfAlt stehen, wird aber nirgends mehr gerufen. */
function exportBmfPdf(){
  if (typeof window.exportPDFKaufpreisaufteilung === 'function') return window.exportPDFKaufpreisaufteilung();
  if (typeof toast === 'function') toast('Kaufpreisaufteilung-PDF nicht geladen.');
}
function _exportBmfPdfAlt(){
  if(!window._lastBmfResults){
    toast('Bitte erst Berechnen lassen');
    return;
  }
  if(typeof window.generateBmfPdfAnlage !== 'function'){
    toast('PDF-Modul nicht geladen');
    return;
  }
  var state = {
    inputs: {
      lage: ($('ak_str') ? $('ak_str').value : '') + ', ' + ($('ak_plz') ? $('ak_plz').value : '') + ' ' + ($('ak_ort') ? $('ak_ort').value : ''),
      grundstuecksart: ($('bmf_art') || {}).value || '',
      kaufdatum: ($('bmf_datum') || {}).value || '',
      kaufpreis: parseDe(($('ak_kp') || {}).value),
      baujahr: parseInt(($('bmf_bj') || {}).value) || 0,
      wohnflaeche: parseDe(($('bmf_wfl') || {}).value),
      grundstuecksgroesse: parseDe(($('bmf_gsfl') || {}).value),
      bodenrichtwert: parseDe(($('bmf_brw') || {}).value),
      /* V306-pdf-anschaffung: vollstaendige AK-Aufstellung (Pane 1) fuers Finanzamt */
      anschaffung: {
        kp:        parseDe(($('ak_kp') || {}).value),
        ahk:       parseDe(($('ak_ahk') || {}).value),
        hk:        parseDe(($('bmf_hk') || {}).value),   /* v976-hk: Herstellungskosten 100% Gebaeude */
        grest:     parseDe(($('ak_grest') || {}).value),
        notar:     parseDe(($('ak_notar') || {}).value),
        gba:       parseDe(($('ak_gba') || {}).value),
        makler:    parseDe(($('ak_makler') || {}).value),
        ji:        parseDe(($('ak_ji') || {}).value),
        fahrt:     parseDe(($('ak_fahrt') || {}).value),
        verpfl:    parseDe(($('ak_verpfl') || {}).value),
        hotel:     parseDe(($('ak_hotel') || {}).value),
        gutachten: parseDe(($('ak_gutachten') || {}).value),
        anwalt:    parseDe(($('ak_anwalt') || {}).value),
        sonst:     (parseDe(($('ak_sonst') || {}).value) || parseDe((document.getElementById('ji_e') || {}).value)),  /* v990: Auto-Sync-Fallback */
        total:     (function(){ var e = $('ak_total'); var r = (e && e.dataset && e.dataset.raw) ? parseFloat(e.dataset.raw) : NaN; return isFinite(r) ? r : parseDe(((e || {}).textContent || '').replace(/[€\s.]/g, '').replace(',', '.')); })(),  /* v994 */
      }
    },
    results: window._lastBmfResults,
    gaa: window._lastGaa || null
  };
  window.generateBmfPdfAnlage(state);
}

function _mockupRenderBmfResult(r, demoLabel){
  setText('r_geb_pct', fmtPct(r.geb_pct));
  setText('r_grund_pct', fmtPct(100 - r.geb_pct));

  $('bar_grund').style.width = (100 - r.geb_pct).toFixed(2) + '%';
  $('bar_geb').style.width = r.geb_pct.toFixed(2) + '%';
  setText('leg_grund', fmtPct(100 - r.geb_pct));
  setText('leg_geb', fmtPct(r.geb_pct));

  // KP-Anteile auf die AKTUELLE AK-Summe rechnen (nicht nur den Notarpreis-KP)
  var akTotal = (function(){ var e = $('ak_total'); var r = (e && e.dataset && e.dataset.raw) ? parseFloat(e.dataset.raw) : NaN; return isFinite(r) ? r : (parseDe(e.textContent.replace('€','').trim()) || parseDe($('ak_kp').value)); })();  /* v994 */
  var kpGeb = akTotal * r.geb_pct / 100;
  var kpGrund = akTotal - kpGeb;
  setText('r_kp_grund', fmtEur(kpGrund,2));
  setText('r_kp_geb', fmtEur(kpGeb,2));
  setText('r_ak_show', fmtEur(akTotal,2));
  try { setText('bmf_ak_ctx', fmtEur(_bmfAhk(100).gebAhk, 2)); } catch (e) { setText('bmf_ak_ctx', fmtEur(akTotal,2)); }   /* v5710f */

  setText('r_bw', fmtEurInt(r.bodenwert));
  setText('r_sw', fmtEurInt(r.sachwert));
  setText('r_ew', fmtEurInt(r.ertragswert));
  setText('r_vw', fmtEurInt(r.verkehr));

  $('bmfResult').style.display = '';
  $('btnDl').disabled = false;

  var sb = $('bmfStatus');
  sb.className = 'banner ok';
  sb.innerHTML = '<strong>✓ Berechnung abgeschlossen.</strong> Quelle: BMF-Vorlage Stand März 2026, Ertragswertverfahren als maßgebend. ' +
    '<br><span style="font-size:11.5px;color:var(--muted);font-style:italic">Gebäudeanteil ' + fmtPct(r.geb_pct) + ', AfA-Basis ' + fmtEur(kpGeb,2) + '</span>';

  toast('BMF-Ergebnis: ' + fmtPct(r.geb_pct) + ' Gebäudeanteil');

  try { r._objKey = window._currentObjKey || null; } catch(e) {}   /* v1856: Ergebnis gehoert zu DIESEM Objekt */
  window._lastBmf = r;
  // AfA-Vorschau aktualisieren
  updateAfaPreview(akTotal);

  /* ── v1688 · DIE AUSGABEN GEHOEREN DAHIN, WO GERECHNET WURDE ───────
     Marcel: „wenn ich auf Kaufpreisaufteilung klicke, oeffnet sich das
     Modal. Dort soll aber bitte diese PDF-Anlage erstellen … und auch
     die BMF-XLSX, die standardmaessige, dass man die herunterladen kann
     und natuerlich dann auch Kaufpreisaufteilung als PDF."

     Beide Wege gibt es seit Langem — `exportBmfPdf()` und
     `downloadXlsx()`. **`downloadXlsx` hatte keinen einzigen Aufrufer**
     (gemessen mit `grep` ueber `frontend/js` und `index.html`): die
     Funktion war exportiert, getestet und fuer den Nutzer unerreichbar.
     Eine Ausgabe, die niemand starten kann, ist keine.

     Die Leiste erscheint ERST nach der Berechnung — vorher haette sie
     nichts auszugeben, und ein Knopf, der nur eine Fehlermeldung
     bringt, ist schlimmer als keiner.                                */
  try { bmfAusgabenZeigen(); } catch (e) {}
}

function bmfAusgabenZeigen(hostEl) {
  /* v3184 · Marcel 05.11.2026: die Ausgaben gehoeren in Schritt 5 („dass wir dort dann halt alle
     Exporte machen"), nicht unter das Ergebnis in Reiter 2. Die Leiste wird nicht mehr gebaut;
     die Wege selbst stehen in bmf-ausgabe.js (DpBmfAusgabe), Schritt 5 und Deal-Aktion rufen sie. */
  try { var altB = document.getElementById('bmf-ausgaben'); if (altB) altB.remove(); } catch (e) {}
  if (!hostEl || hostEl !== 'v1859') return;
  /* v1859: Host kann uebergeben werden — die v292-Schicht rendert Reiter 2
     selbst und verdeckt #bmfResult; der Block gehoert unter IHR Ergebnis. */
  var host = (hostEl && hostEl.nodeType === 1) ? hostEl : document.getElementById('bmfResult');
  if (!host) return;
  var alt = document.getElementById('bmf-ausgaben');
  if (alt) alt.remove();

  var box = document.createElement('div');
  box.id = 'bmf-ausgaben';
  box.className = 'bmf-ausgaben';
  box.innerHTML =
      '<div class="bmf-ausgaben-kopf">Ausgabe</div>'
    + '<div class="bmf-ausgaben-liste">'
    +   '<button type="button" class="bmf-ausg" data-was="pdf">'
    +     '<span class="bmf-ausg-l">Kaufpreisaufteilung als PDF</span>'
    +     '<span class="bmf-ausg-s">Anlage für die Steuererklärung</span></button>'
    +   '<button type="button" class="bmf-ausg" data-was="arbeitshilfe">'
    +     '<span class="bmf-ausg-l">BMF-Arbeitshilfe als PDF</span>'
    +     '<span class="bmf-ausg-s">Das ausgefüllte amtliche Formular</span></button>'
    +   '<button type="button" class="bmf-ausg" data-was="xlsx">'
    +     '<span class="bmf-ausg-l">BMF-Original als XLSX</span>'
    +     '<span class="bmf-ausg-s">Die amtliche Arbeitshilfe (Stand März 2026), ausgefüllt</span></button>'
    + '</div>';
  host.appendChild(box);

  box.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.bmf-ausg');
    if (!b) return;
    var was = b.getAttribute('data-was');
    try {
      if (was === 'pdf') {
        /* v1860 · Gemessen: dieser Knopf lief auf exportBmfPdf (pdf-anlage-bmf.js,
           „BMF_Anlage_Finanzamt_____" — die Adressfelder ak_str/ak_plz/ak_ort
           gibt es in der Vorlage nicht, 2 Seiten), der Knopf der letzten Seite
           auf exportPDFKaufpreisaufteilung (pdf-kaufpreisaufteilung.js, mit
           Adresse, Anschaffungskosten, 3 Seiten). Marcel: „die Kaufpreis-
           aufteilung als PDF, das ist das Genaue." Also EIN Export, der genaue. */
        if (typeof window.exportPDFKaufpreisaufteilung === 'function') return window.exportPDFKaufpreisaufteilung();
        if (typeof window.exportBmfPdf === 'function') return window.exportBmfPdf();
        if (typeof toast === 'function') toast('PDF-Ausgabe nicht geladen.');
      } else if (was === 'xlsx') {
        if (typeof window.downloadXlsx === 'function') return window.downloadXlsx();
        if (typeof toast === 'function') toast('XLSX-Ausgabe nicht geladen.');
      } else if (was === 'arbeitshilfe') {
        /* v1859 · dieselbe Ausgabe wie der Knopf im Reiter Bodenwert
           (bmf-bodenabschlag.js) — EIN Weg, kein Nachbau. Ist der Reiter
           noch nicht gerendert, wird er geholt und der Knopf danach gedrückt. */
        var k = document.getElementById('bmf-boden-arbeitshilfe');
        if (k) return k.click();
        if (typeof switchPane === 'function') switchPane('p-boden');
        setTimeout(function () { var k2 = document.getElementById('bmf-boden-arbeitshilfe'); if (k2) k2.click(); else if (typeof toast === 'function') toast('Arbeitshilfe-PDF: bitte erst Reiter „Bodenwert" öffnen.'); }, 700);
      }
    } catch (err) {
      if (typeof toast === 'function') toast('Ausgabe fehlgeschlagen.');
    }
  });
}
window.bmfAusgabenZeigen = bmfAusgabenZeigen;

function downloadXlsx(){
  /* V292.6.1-xlsx-flat: Variant-spezifischer Excel mit FLAT Backend-Format.
   *
   * Backend /bmf/aufteilung erwartet:
   *   { lage, grundstuecksart, kaufdatum, kaufpreis, baujahr, wohnflaeche, ... }
   * NICHT nested wie V292-Pipeline.
   *
   * Strategie: Wenn V292-State da, mappe NESTED → FLAT.
   * Sonst Fallback auf V289 _lastBmfInputs.
   */
  var inputs;
  var selectedVariant = (window._v292State && window._v292State.selectedVariant) || 'konservativ';

  if (window._v292State && window._v292State.lastInputs && window._v292State.lastInputs.phase1_inputs) {
    /* V292-Pfad: NESTED → FLAT mappen */
    var p1 = window._v292State.lastInputs.phase1_inputs;
    var obj = p1.objekt || {};
    var inv = p1.investition || {};
    var gaa = p1.gaa || {};
    var ren = p1.renovierung || {};

/* V292.6.5-xlsx-pane2-source: Helper für Pane-2-Lesen */
    function _v292_5_pane2(id) {
      var el = document.getElementById(id);
      if (!el || !el.value) return '';
      return String(el.value).trim();
    }
    function _v292_5_parseDe(s) {
      if (!s) return 0;
      var str = String(s).replace(/\./g, '').replace(',', '.');
      var n = parseFloat(str);
      return isFinite(n) ? n : 0;
    }
        inputs = {
      /* Pflichtfelder */
      /* V292.6.4-backend-keys: korrekte Backend-Keys aus bmfService.js INPUT_CELLS */
      lage: ((obj.plz || '') + ' ' + (obj.ort || '') + ', ' + (obj.str || '') + ' ' + (obj.hnr || '')).trim(),
      grundstuecksart: _v292_5_pane2('bmf_art') || obj.objart_bmf || 'Wohnungseigentum [WE]',
      /* v7560 · Gebäudeart nach NHK 2010 wie runBmf (bmfService grundstuecksartVorlage) */
      nhk_haus: ((document.getElementById('nhk_haus') || {}).value || ''),
      nhk_geschosse: ((document.getElementById('nhk_geschosse') || {}).value || ''),
      nhk_dach: ((document.getElementById('nhk_dach') || {}).value || ''),
      zfh: String((document.getElementById('objart') || {}).value || '').toUpperCase() === 'ZFH',
      kaufdatum: _v292_5_pane2('bmf_datum') || inv.kaufdat || '',
      /* V292.6.3-xlsx-kp-prognose: BMF Z.4 'Kaufpreis incl. Nebenkosten'
       * = Prognose-AK aus Pipeline = Brutto-KP + NK − Inventar */
      kaufpreis: (function(){
        var p3 = window._v292State && window._v292State.response && window._v292State.response.phase3_prognose_ak;
        if (p3 && p3.prognose_ak > 0) return Math.round(p3.prognose_ak);
        /* Fallback wenn Pipeline nicht da */
        var kp = inv.kp_brutto || 0;
        var inv_sum = (p1.inventar && (p1.inventar.kueche + p1.inventar.moebel + p1.inventar.geraete + p1.inventar.pv + p1.inventar.stellplatz + p1.inventar.sonstiges)) || 0;
        return Math.round(kp - inv_sum);
      })(),
      baujahr: parseInt(_v292_5_pane2('bmf_bj'), 10) || obj.baujahr || 0,
      wohnflaeche: _v292_5_parseDe(_v292_5_pane2('bmf_wfl')) || obj.wfl || 0,

      /* Optional — V292.6.2-xlsx-mea-fix: mea aus DOM lesen, nicht hardcoded */
      grundstuecksgroesse: _v292_5_parseDe(_v292_5_pane2('bmf_gsfl')) || obj.gsfl || 0,
      bodenrichtwert: _v292_5_parseDe(_v292_5_pane2('bmf_brw')) || (gaa.brw_user || obj.brw || 0),
      /* hinterland-1 (v6670) · Hinterland als zweite Teilflaeche (KPA G20/K20) */
      grundstuecksgroesse2: (function(){ var f = window.DpHinterland && DpHinterland.bmfFlaeche2(_v292_5_pane2('bmf_brw') || gaa.brw_user || obj.brw); return f ? f.qm : ''; })(),
      bodenrichtwert2: (function(){ var f = window.DpHinterland && DpHinterland.bmfFlaeche2(_v292_5_pane2('bmf_brw') || gaa.brw_user || obj.brw); return f ? f.eur_qm : ''; })(),
      /* V292.6.4-backend-keys: MEA als Zähler/Nenner (Backend braucht beide)
       * Tab Objekt hat mea als Prozent z.B. '7,06' → konvertieren zu 706/10000
       * Wenn 100 (kein WE) → 1000/1000 = 100% */
      mea_zaehler: (function(){
        /* V292.6.5: liest Pane 2 bmf_mea, fallback Tab Objekt #mea */
        var pct = _v292_5_parseDe(_v292_5_pane2('bmf_mea'));
        if (pct <= 0) {
          pct = _v292_5_parseDe((document.getElementById('mea') || {}).value);
        }
        if (pct <= 0) return 1000;
        return Math.round(pct * 100);
      })(),
      mea_nenner: (function(){
        var pct = _v292_5_parseDe(_v292_5_pane2('bmf_mea'));
        if (pct <= 0) {
          pct = _v292_5_parseDe((document.getElementById('mea') || {}).value);
        }
        if (pct <= 0) return 1000;
        return 10000;
      })(),
      /* V292.6.3-nkm-leerstand-fallback: Bei Leerstand Vergleichsmiete nutzen */
      /* V292.6.4-backend-keys: Backend braucht miete_monatlich + miete_bekannt
       * miete_bekannt: 'Ja' wenn Miete > 0, sonst 'Nein' */
      /* v3345 · dieselben zwei Felder wie runBmf - die XLSX muss rechnen wie die Anzeige */
      garagen: (parseInt((document.getElementById('garagen') || {}).value, 10) > 0) ? parseInt(document.getElementById('garagen').value, 10) : '',
      wohneinheiten: (function(){
        var art = _v292_5_pane2('bmf_art') || '';
        var n = parseInt((document.getElementById('einheiten') || {}).value, 10);
        return (/Mietwohngrundst|gemischt genutzt/.test(art) && !/^Teileigentum/.test(art) && n > 0) ? n : '';
      })(),
      miete_monatlich: (function(){
        /* V292.6.5: liest Pane 2 bmf_miete (Single Source of Truth) */
        var bmfMiete = _v292_5_parseDe(_v292_5_pane2('bmf_miete'));
        if (bmfMiete > 0) return Math.round(bmfMiete);
        return Math.round(_bmfRohertragMonat().summe);   /* v5740: inkl. Stellplätze */
      })(),
      miete_bekannt: (function(){
        var bmfMiete = _v292_5_parseDe(_v292_5_pane2('bmf_miete'));
        var nkmDom = _v292_5_parseDe((document.getElementById('nkm') || {}).value);
        return (bmfMiete > 0 || nkmDom > 0) ? 'Ja' : 'Nein';
      })(),
      liegenschaftszinssatz: (function(){
        /* V292.6.4: aus Pane 2 bmf_lzs (KI/User) */
        var lzs = parseFloat(String((document.getElementById('bmf_lzs') || {}).value || '0').replace(',', '.')) || 0;
        return lzs > 0 ? lzs : null;
      })(),
      sachwertfaktor: (function(){
        var swf = parseFloat(String((document.getElementById('bmf_swf') || {}).value || '0').replace(',', '.')) || 0;
        return swf > 0 ? swf : 1.0;
      })(),

      /* Variant-Hint für Filename */
      _variant: selectedVariant
    };
  } else if (window._lastBmfInputs) {
    inputs = window._lastBmfInputs;
  } else {
    toast('Bitte erst BMF-Berechnung durchführen');
    return;
  }

  toast('Excel wird generiert (Variante: ' + selectedVariant + ')...');

  fetch('/api/v1/bmf/aufteilung', {
    method: 'POST',
    headers: _authHeaders(),
    body: JSON.stringify({ inputs: inputs, include_file: true })
  })
  .then(function(r){
    if (!r.ok) {
      return r.json().then(function(err){
        console.error('[v292.6.1 xlsx] Backend-Error:', err);
        throw new Error(err.error || ('HTTP ' + r.status));
      });
    }
    return r.json();
  })
  .then(function(data){
    if(!data.ok || !data.file_base64){
      console.error('[v292.6.1 xlsx] Response ohne file_base64:', data);
      throw new Error('Backend lieferte kein File');
    }
    var bytes = atob(data.file_base64);
    var buf = new Uint8Array(bytes.length);
    for(var i = 0; i < bytes.length; i++){ buf[i] = bytes.charCodeAt(i); }
    var blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    var fname = data.file_name || ('BMF_Aufteilung_' + selectedVariant + '.xlsx');
    if (fname === 'BMF_Aufteilung.xlsx') {
      fname = 'BMF_Aufteilung_' + selectedVariant + '.xlsx';
    }
    a.href = url; a.download = fname;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast('Excel "' + fname + '" heruntergeladen');
  })
  .catch(function(err){ toast('Download-Fehler: ' + err.message); });
}


/* ──────────────────────────────────────────────────────
   AfA-Vorschau
   ────────────────────────────────────────────────────── */
function _bmfHk(){ try{ var v = parseDe((document.getElementById('bmf_hk')||{}).value); return (v > 0) ? v : 0; }catch(e){ return 0; } }  /* v988-hk-calc */

/* v2260 · Nebenkosten OHNE die Sanierung. ak_total (calcAk) zaehlt ak_ahk mit -
   dort steht die geplante Sanierung aus dem Reiter Investition. „AK-Summe minus
   Kaufpreis" war damit Nebenkosten PLUS Sanierung, und jede Stelle, die daraus
   den Gebaeudeanteil der Nebenkosten zog (15-%-Grenze, AfA der Varianten),
   rechnete die Sanierung anteilig ins Gebaeude. Gemessen am 15.10.2026,
   Ravensberger Weg 38: 87.000 EUR Sanierung standen als Nebenkosten in der
   Basis der 15-%-Grenze. */
function _bmfNkImmo(akTotal, bruttoKp){
  var san = parseDe((document.getElementById('ak_ahk') || {}).value) || 0;
  return Math.max(0, akTotal - bruttoKp - san);
}

/* ═══ v3006d · EINE RECHNUNG FUER DIE GEBAEUDE-AHK, AUCH IM BMF-FENSTER ════════
   Bis v3006c rechnete das Fenster eigen: Gebaeude = (Kaufpreis - Inventar der
   Fensterfelder) x Anteil, dazu ALLE Nebenkosten x Anteil (nkImmo). Gemessen mit
   10.000 EUR Inventar, nur in #moebl: das Fenster sah kein Inventar (die Felder
   inv_moebl/inv_pv/... sind leer) und kam auf 268.448 EUR, das Hauptformular auf
   260.002,40 EUR. Jetzt der Kern (DealKpis.gebaeudeAhk) mit denselben Eingaben wie
   calc.js: Inventar wie dort (max(inv_kueche, moebl)), Grunderwerbsteuer nur aufs
   Grundstueck, Nebenkosten anteilig aufs Inventar, Grundschuld (State.gs_kosten_ak)
   heraus. Nebenkosten = alles im Reiter 1 ausser Kaufpreis und Sanierung (wie
   _bmfNkImmo) - Fahrt, Gutachten, Anwalt gehen anteilig mit. */
function _bmfInventar(){
  var g = function(id){ var e = document.getElementById(id); return e ? (parseDe(e.value) || 0) : 0; };
  return Math.max(0, g('inv_kueche'), g('moebl'));
}
function _bmfAkTotalRaw(){
  var e = $('ak_total'); var r = (e && e.dataset && e.dataset.raw) ? parseFloat(e.dataset.raw) : NaN;
  return isFinite(r) ? r : parseDe(((e || {}).textContent || '').replace('€','').trim());
}
function _bmfAhk(gebPct){
  var kp = parseDe(($('ak_kp') || {}).value) || 0;
  /* Verpflegung und Uebernachtung sind Reisekosten, keine Anschaffungsnebenkosten (v1495,
     wie die Kaufpreisaufteilung) */
  var _rk = (parseDe(($('ak_verpfl') || {}).value) || 0) + (parseDe(($('ak_hotel') || {}).value) || 0);
  var nk = Math.max(0, _bmfNkImmo(_bmfAkTotalRaw(), kp) - _rk);
  var grest = parseDe(($('ak_grest') || {}).value) || 0;
  var gs = (window.State && State.gs_kosten_ak) || 0;
  if (window.DealKpis && DealKpis.gebaeudeAhk) {
    return DealKpis.gebaeudeAhk({ kp: kp, nk: nk, nkNurImmo: grest, nkAbzug: gs, gebAntPct: gebPct, inventar: _bmfInventar() });
  }
  var inv = _bmfInventar(), ko = Math.max(0, kp - inv);
  return { kpOhneInv: ko, gebKp: ko * gebPct / 100, nkGeb: nk * gebPct / 100, gebAhk: ko * gebPct / 100 + nk * gebPct / 100, nkImmo: nk, nkInv: 0, invAk: inv };
}
window._dpBmfAhk = _bmfAhk;

/* v2260 · Die 15-%-Grenze (§ 6 Abs. 1 Nr. 1a EStG) an EINER Stelle.
   Schwelle = 15 % der Anschaffungskosten des GEBAEUDES der gewaehlten Variante
   = Gebaeudeanteil x (Kaufpreis ohne Inventar + Nebenkosten), ohne Sanierung.
   Das ist dieselbe Rechnung wie im Reiter Investition (calc.js, gebAHK) und in
   der Pipeline (phase8_finale_ak.gebaeude_ak) - deshalb liest sie diese Zahl,
   statt eine dritte zu bilden. Nur ohne Pipeline-Ergebnis rechnet sie aus den
   Feldern des Fensters nach derselben Formel.
   Verglichen wird die Sanierung OHNE Umsatzsteuer (Gesetzeswortlaut; wie
   calc.js v1261): san_ust 'netto' -> wie eingetragen, sonst / 1,19.
   Gemessen am 15.10.2026, Ravensberger Weg 38, Optimiert (79,66 %): das Fenster
   zeigte 182.664 EUR (Demo-Gebaeudeanteil 91,58 % + Sanierung als Nebenkosten),
   richtig waren auf dieser Grundlage 148.160 EUR (mit der Modernisierung in
   der Pipeline, v2260: amtlich 74,82 %, Optimiert 79,86 % -> 148.532 EUR);
   verglichen wurden 87.000 brutto statt 73.109 netto. */
function _bmfG15(){
  var basis = null, quelle = '';
  /* v3006d · Basis immer aus dem Kern (DealKpis.gebaeudeAhk), wie das Hauptformular auf den
     Cent. Von der Pipeline kommt nur der Gebaeudeanteil der gewaehlten Variante; ihre
     gebaeude_ak (bis v3006c hier die Basis) kannte die Grundschuld nicht. */
  try {
    var st = window._v292State, r = st && st.response, sel = st && st.selectedVariant;
    if (r && r.ok && r.phase5_varianten && sel && r.phase5_varianten[sel]
        && isFinite(Number(r.phase5_varianten[sel].gebaeude_pct))) {
      basis = _bmfAhk(Number(r.phase5_varianten[sel].gebaeude_pct)).gebAhk;
      quelle = 'pipeline:' + sel;
    }
  } catch (e) {}
  if (basis == null) {
    var varianten = (typeof _varianten === 'function') ? _varianten() : [];
    var chosen = varianten.find(function(v){ return v.key === _varChoice; }) || varianten[0];
    if (chosen) {
      var e = $('ak_total');
      var akTotal = (e && e.dataset && e.dataset.raw) ? parseFloat(e.dataset.raw) : NaN;
      if (!isFinite(akTotal)) akTotal = parseDe(((e || {}).textContent || '').replace('€','').trim());
      basis = _bmfAhk(chosen.gebPct).gebAhk;   /* v3006d: Kern */
      quelle = 'fenster:' + chosen.key;
    }
  }
  var sanEl = document.getElementById('san');
  var brutto = sanEl ? (parseDe(sanEl.value) || 0) : (parseDe(($('g15_geplant') || {}).dataset.brutto) || 0);
  var ust = ((document.getElementById('san_ust') || {}).value) || 'brutto';
  var netto = (ust === 'netto') ? brutto : brutto / 1.19;
  var max = (basis != null) ? basis * 0.15 : 0;
  return { basis: basis, max: max, geplantBrutto: brutto, geplantNetto: netto,
           ust: ust, puffer: max - netto, quelle: quelle };
}
window._bmfG15 = _bmfG15;
function updateAfaPreview(ak_total){
  /* v1856 · Marcel: „dann bin ich auf AfA-Vorschau gegangen und dann hat er
     irgendwas Altes angezeigt für vier oder fünf Sekunden und hat dann
     umgeswitcht." Gemessen: `window._lastBmf` war das Ergebnis des VORIGEN
     Objekts (der Rechner braucht rund drei Sekunden), und `ak` fiel ohne
     Wert auf eine erfundene 94.224,83 zurück. Jetzt zählt ein Ergebnis nur,
     wenn es zu DIESEM Objekt gehört; ohne Ergebnis steht „wird berechnet",
     ohne Anschaffungskosten steht nichts. Notnagel gestrichen. */
  var r = window._lastBmf;
  /* Ein Ergebnis OHNE Objekt-Kennung ist ein fremdes: es stammt aus einer
     Zeit, in der die Kennung noch nicht mitgeschrieben wurde. */
  var _ok = r && (!window._currentObjKey || (r._objKey && String(r._objKey) === String(window._currentObjKey)));
  if (!_ok) r = null;
  var ak = ak_total != null ? ak_total : 0;
  var geb_pct = r ? r.geb_pct : null;
  if (!(ak > 0) || geb_pct == null) {
    ['afa_show_ak','afa_show_pct','afa_show_satz','afa_show_save','afa_show_save50','afa_basis','afa_jahr_big','afa_total'].forEach(function(id){ setText(id, geb_pct == null ? 'wird berechnet …' : '—'); });
    return;
  }
  var afa_satz = parseDe($('afa_satz').value) || 3.0;

  var afa_basis = ak * geb_pct / 100 + _bmfHk();  /* v988: HK 100% Gebaeude */
  var afa_jahr = afa_basis * afa_satz / 100;
  var grenz = 0.4045;
  var save = afa_jahr * grenz;
  var save50 = save * 50;

  setText('afa_show_ak', fmtEur(ak,2));
  setText('afa_show_pct', fmtPct(geb_pct));
  setText('afa_show_satz', fmtPct(afa_satz,1));
  setText('afa_show_save', fmtEur(save,0));
  setText('afa_show_save50', '~' + fmtEur(save50,0).replace(' €','').trim() + ' €');
  setText('afa_basis', fmtEurInt(afa_basis));
  setText('afa_jahr_big', fmtEur(afa_jahr,2));
  setText('afa_total', fmtEurInt(afa_jahr * 50));
  try{ _dpInjectTreeHk(); }catch(e){}  /* v990-fixes */
}
/* v990-fixes: HK-Zeile im Prognose-AK-Baum — DOM-Injektor, unabhaengig von der Renderstelle */
function _dpInjectTreeHk(){  /* v992-tree2 */
  var fin = document.querySelector('#bmfOverlay .v292-row-final');
  if(!fin || !fin.parentElement) return;
  var box = fin.parentElement;
  Array.prototype.slice.call(box.querySelectorAll('.v990-hk-row')).forEach(function(r){ r.remove(); });
  /* v993-cleanup: klassenlose Alt-Zeilen (v989) ebenfalls entfernen */
  Array.prototype.slice.call(box.querySelectorAll('.v292-row:not(.v292-row-final)')).forEach(function(r){
    if(r.textContent && r.textContent.indexOf('Herstellungskosten Geb') >= 0) r.remove();
  });
  var hk = _bmfHk();
  /* Basiswert der Endzeile merken (Re-Render ersetzt den Knoten -> dataset weg -> frisch parsen) */
  var base;  /* v994-total: gleiche Quelle wie die Leiste (sofort + steuerlich vollstaendig) */
  var _et = $('ak_total');
  if(_et && _et.dataset && _et.dataset.raw){ base = parseFloat(_et.dataset.raw); }
  else { var m = (fin.textContent || '').match(/([\d.]+)\s*\u20ac/); base = m ? parseFloat(m[1].replace(/\./g, '')) : 0; }
  /* HK-Zeile direkt unter '= Immobilien-KP' */
  if(hk > 0){
    var kpRow = null;
    Array.prototype.slice.call(box.children).forEach(function(r){
      if(!kpRow && r.textContent && r.textContent.indexOf('Immobilien-KP') >= 0) kpRow = r;
    });
    if(kpRow){
      var d = document.createElement('div');
      d.className = 'v292-row v990-hk-row';
      d.style.cssText = 'display:flex;justify-content:space-between;margin-top:2px;padding-top:4px;border-top:1px dashed var(--wl-c9a84c, #C9A84C)';
      d.innerHTML = '<span><b>+ Herstellungskosten Geb\u00e4ude</b> <span class="v292-arrow">\u00a7 255 II \u00b7 100 % Geb\u00e4ude</span></span><span><b>' + fmtEur(hk, 0) + '</b></span>';
      kpRow.insertAdjacentElement('afterend', d);
    }
  }
  /* v2269 · Die Endzeile „Basis fuer AfA" zeigte ak_total + HK = Kaufpreis MIT
     Inventar + Sanierung + Nebenkosten (Ravensberger Weg 38: 1.327.000 EUR unter
     „1.233.000 + Nebenkosten 0"). Richtig: Kaufpreis ohne Inventar + Nebenkosten;
     die Sanierung nur, wenn sie anschaffungsnah ist (netto ueber der 15-%-Grenze,
     _bmfG15) - darunter ist sie sofort abziehbarer Erhaltungsaufwand. HK aus
     dem eigenen Feld (§ 255 Abs. 2) bleiben. */
  try {
    var _kp0 = parseDe(($('ak_kp') || {}).value) || 0;
    /* v3006d · hier stand _bmfNkImmo() OHNE Argumente - NaN, also 0: die Endzeile zeigte
       die Basis ohne Nebenkosten. Jetzt der Kern: Kaufpreis ohne Inventar + Nebenkosten
       aufs Grundstueck (ohne den Inventaranteil, ohne Grundschuld). */
    var _k0 = _bmfAhk(50);
    var _inv0 = _kp0 - _k0.kpOhneInv;
    var _nk0 = _k0.nkImmo;
    var _san0 = parseDe(($('ak_ahk') || {}).value) || 0;
    var _g = (typeof window._bmfG15 === 'function') ? window._bmfG15() : null;
    /* v3705 · NIMMT v3704 ZURUECK (Marcel 18.11.2026): Der Baum zeigt die Anschaffungskosten, die auf Boden und Gebaeude
       AUFGETEILT werden - Kaufpreis ohne Inventar plus Nebenkosten. Anschaffungsnahe Herstellungskosten gehoeren nicht
       hinein: sie werden nicht aufgeteilt, sondern kommen zu 100 % auf die Gebaeude-AfA, und OB sie anschaffungsnah sind,
       haengt am Gebaeudeanteil der gewaehlten Variante (15 % der Gebaeude-AK). v3704 hatte sie mit dem Anteil des
       Objekts in die Endzeile gerechnet - falsch, sobald eine andere Variante gewaehlt wird. Die Einordnung je Variante
       steht jetzt in Schritt 3 (bmf-modal-v292.js, Zeilen „Sanierung“). */
    var _A = (typeof window._dpAnschaffungsnah === 'function') ? window._dpAnschaffungsnah() : null;
    if (_kp0 > 0) base = Math.max(0, _kp0 - _inv0) + (isFinite(_nk0) ? _nk0 : 0);
    Array.prototype.slice.call(box.querySelectorAll('.v3704-anah-row')).forEach(function (r) { r.remove(); });
    if (_san0 > 0) {
      var _r = document.createElement('div');
      _r.className = 'v292-row v3704-anah-row';
      _r.style.cssText = 'display:flex;justify-content:space-between;gap:10px;margin-top:2px;padding-top:4px;border-top:1px dashed var(--wl-c9a84c, #C9A84C)';
      _r.style.cssText = 'display:block;font-size:11.5px;line-height:1.45;color:var(--muted,#6B6356);margin:4px 0 2px';
      _r.innerHTML = 'Sanierung ' + fmtEur(_san0, 0) + ' (netto ' + fmtEur((_A ? _A.netto + (_A.fenster || 0) : _san0 / 1.19), 0) + ') steht <b>nicht</b> in dieser Summe: sie wird nicht auf Boden und Gebäude aufgeteilt. '
        + 'Liegt sie über 15 % der Gebäude-Anschaffungskosten, kommt sie zu 100 % auf die Gebäude-AfA (§ 6 Abs. 1 Nr. 1a EStG), sonst ist sie sofort abziehbar. '
        + 'Die Grenze hängt am Gebäudeanteil, deshalb steht die Einordnung je Variante in Schritt 3.';
      fin.insertAdjacentElement('afterend', _r);
    }
  } catch (e) {}
  var label = (hk > 0) ? '= Anschaffungs- & Herstellungskosten' : '= Anschaffungskosten';
  fin.innerHTML = '<span><b>' + label + '</b> <span class="v292-arrow">\u2192 Basis f\u00fcr Aufteilung und AfA</span></span><span class="v292-final-value"><b>' + fmtEur(base + hk, 0) + '</b></span>';
}
document.addEventListener('click', function(e){
  var t = e.target; if(t && t.closest && t.closest('.bmfmo-close-top')){ e.preventDefault(); try{ closeBMFModal(); }catch(_e){} }
}, true);  /* v990-fixes: X robust */
var _dpPipeT = null;  /* v992-tree2: alle AK-Eingaben -> Pipeline (debounced) -> Baum live */
document.addEventListener('input', function(e){
  var id = e.target && e.target.id;
  if(!id) return;
  if(id === 'bmf_hk' || id.indexOf('ak_') === 0){
    try{ if(typeof calcAk === 'function') calcAk(); }catch(_e){}
    try{ _dpInjectTreeHk(); }catch(_e){}
    if(_dpPipeT) clearTimeout(_dpPipeT);
    _dpPipeT = setTimeout(function(){
      /* v1499: die Pipeline fuettert Reiter 3 und 4. Wer im Reiter 1 tippt,
         loest damit keinen Backend-Lauf mehr aus; die Summenbox rechnet
         ohnehin lokal mit. */
      if (typeof _bmfErgebnisSichtbar === 'function' && !_bmfErgebnisSichtbar()) {
        try{ if(typeof window._v292SofortSumme === 'function') window._v292SofortSumme(); }catch(_e){}
        return;
      }
      try{ if(typeof window._v292Pipeline === 'function') window._v292Pipeline(); }catch(_e){}
    }, 400);
  }
});


/* ──────────────────────────────────────────────────────
   Übernehmen → in den Steuer-Tab
   ────────────────────────────────────────────────────── */
/* ──────────────────────────────────────────────────────
   V282 — AfA-Optimierung (Spec-konform)
   Schritte aus Spec:
     1. Inventar abziehen
     2. BMF-/Marktvergleich
     3. 3 Varianten (Konservativ/Moderat/Optimiert)
     4. Kaufvertrag-Ausgabe
     5. NK-Verteilung
     6. 15-%-Grenze
     7. Steuer-Vorteilsauswertung
     8. Risikoampel
     9. Empfehlung
     10. Disclaimer
   ────────────────────────────────────────────────────── */

var _varChoice = 'konservativ';   // Default: BMF-Standard

// ── 1) Inventar ──────────────────────────────────────────
function updateInv(){
  /* V292.3-v289-bugfixes: defensive Null-Checks + V291-Field-Mapping
   * Vorher: $('inv_moebl').value (gibts nicht; heißt 'inv_moebel')
   * Vorher: Crash wenn Element null
   * Jetzt: alle 6 V291-Felder, mit Null-Safe Pattern
   */
  function _safeVal(id){
    var el = document.getElementById(id);
    return (el && el.value) ? parseDe(el.value) : 0;
  }
  var k  = _safeVal('inv_kueche');
  var m  = _safeVal('inv_moebel') || _safeVal('inv_moebl'); /* V291 hat 'moebel', V289 Bug nutzte 'moebl' */
  var g  = _safeVal('inv_geraete');
  var p  = _safeVal('inv_pv');
  var sp = _safeVal('inv_stellplatz');
  var s  = _safeVal('inv_sonst');
  var total = k + m + g + p + sp + s;
  /* v2265 · Inventar, das nur in #moebl steht (Detailbox leer, „Legacy-Modus" von
     inventar-sync.js), kam im BMF-Fenster als 0 an. Gemessen am Ravensberger Weg 38
     (15.10.2026): moebl 7.000, Detailbox leer -> Pipeline rechnete mit 1.240.000 statt
     1.233.000 Immobilien-Kaufpreis, Gebaeude-AK 927.768 statt 922.531 EUR. Jetzt gilt
     #moebl als „Sonstiges", wenn die Detailbox nichts traegt. */
  if (!(total > 0)) { var _mw = _safeVal('moebl'); if (_mw > 0) total = _mw; }

  // Brutto-KP (laut Notarvertrag, aus ak_kp Tab oder Default)
  var bruttoKp = parseDe($('ak_kp').value) || 87569.13;

  setText('imm_brutto', fmtEur(bruttoKp,2));
  setText('imm_inv', '− ' + fmtEur(total,2));
  setText('imm_netto', fmtEur(bruttoKp - total,2));

  // Disclaimer-Text anpassen
  var txt = 'Aus Tab Investition übernommen: <strong>' + fmtEur(total,2) + '</strong> bewegliche Wirtschaftsgüter';
  var parts = [];
  if(k > 0) parts.push('Küche ' + fmtEur(k,0));
  if(m > 0) parts.push('Möbel ' + fmtEur(m,0));
  if(p > 0) parts.push('PV ' + fmtEur(p,0));
  if(s > 0) parts.push('Sonstiges ' + fmtEur(s,0));
  if(parts.length) txt += ' <span style="color:var(--muted);font-style:italic">(' + parts.join(', ') + ')</span>';
  txt += '. Diese werden separat über 10 Jahre abgeschrieben und nicht in die Grund/Boden/Gebäude-Aufteilung einbezogen.';
  $('invDisclaimerText').innerHTML = txt;

  // Plausibilitäts-Warnung: Inventar > 15 % vom Brutto-KP = auffällig
  var invQuote = bruttoKp > 0 ? (total / bruttoKp) * 100 : 0;
  var warnEl = $('invWarning');
  var warnText = $('invWarningText');
  if(invQuote > 15){
    warnEl.style.display = '';
    warnText.innerHTML = 'Inventaranteil von <strong>' + fmtPct(invQuote,1) + '</strong> ist ungewöhnlich hoch und kann vom Finanzamt hinterfragt werden. Empfohlen: Wertgutachten oder Einzelnachweise (Rechnungen, Kaufbelege) bereithalten.';
  } else if(invQuote > 8){
    /* V292.4-v289-bugs-5-6: defensive null-checks */
    if (warnEl) {
      warnEl.style.display = '';
      warnEl.className = 'banner gold';
      warnEl.style.marginTop = '10px';
      warnEl.style.marginBottom = '0';
      warnEl.style.fontSize = '11.5px';
    }
    if (warnText) {
      warnText.innerHTML = 'Inventaranteil <strong>' + fmtPct(invQuote,1) + '</strong>, erklärungsbedürftig, aber belegbar. Belege/Wertnachweise empfohlen.';
    }
  } else {
    if (warnEl) warnEl.style.display = 'none';
  }

  // Cascading-Render: 15% + Risiko + Klausel
  // V292.7: renderVarGrid() entfernt — Pane 4 rendert ausschliesslich via
  // Pipeline (_renderPane4, bmf-modal-v292.js Z.209/232). Behebt Doppel-Render-Flacker.
  updateG15();
  renderRiskGrid();
  renderEmpfehlung();
  renderKlausel();
}


// ── 2-3) Varianten (Konservativ / Moderat / Optimiert) ──
function _varianten(){
  var r = window._lastBmf;
  if(!r) return [];

  // Immobilien-KP = Brutto-KP − Inventar
  var bruttoKp = parseDe($('ak_kp').value) || 87569.13;
  /* v3006d · Inventar wie calc.js (max(inv_kueche, moebl)); hier standen vier Fensterfelder,
     darunter inv_moebl, das es nicht gibt (das Feld heisst inv_moebel) - Inventar nur in
     #moebl kam als 0 an. */
  var inv = _bmfInventar();
  var immoKp = Math.max(0, bruttoKp - inv);

  // BMF-Aufteilung
  var bmfGebPct = r.geb_pct;
  var bmfBodenPct = 100 - bmfGebPct;
  var bmfBodenEur = immoKp * bmfBodenPct / 100;
  var bmfGebEur = immoKp - bmfBodenEur;

  // Moderat: Bodenanteil × 0,90 (= −10 %) — geringfügige Abweichung, BFH-konform
  var modBodenEur = bmfBodenEur * 0.90;
  var modGebEur = immoKp - modBodenEur;
  var modGebPct = immoKp > 0 ? (modGebEur / immoKp) * 100 : 0;
  var modBodenPct = 100 - modGebPct;

  // Optimiert: Bodenanteil × 0,75 (= −25 %) — Plausibilitätsgrenze
  var optBodenEur = bmfBodenEur * 0.75;
  var optGebEur = immoKp - optBodenEur;
  var optGebPct = immoKp > 0 ? (optGebEur / immoKp) * 100 : 0;
  var optBodenPct = 100 - optGebPct;

  return [
    {
      key:'konservativ',
      stufe:'Variante 1',
      label:'Konservativ',
      sub:'Aufteilung exakt nach BMF',
      immoKp: immoKp,
      bodenPct: bmfBodenPct,
      gebPct: bmfGebPct,
      bodenEur: bmfBodenEur,
      gebEur: bmfGebEur,
      risk:'green',
      riskLabel:'Anerkannt, keine Begründung nötig'
    },
    {
      key:'moderat',
      stufe:'Variante 2',
      label:'Moderat',
      sub:'Bodenanteil −10 % · BFH-konform',
      immoKp: immoKp,
      bodenPct: modBodenPct,
      gebPct: modGebPct,
      bodenEur: modBodenEur,
      gebEur: modGebEur,
      risk:'green',
      riskLabel:'Geringfügige Abweichung (BFH IX R 12/14)'
    },
    {
      key:'optimiert',
      stufe:'Variante 3',
      label:'Optimiert',
      sub:'Bodenanteil −25 % · Begründung empfohlen',
      immoKp: immoKp,
      bodenPct: optBodenPct,
      gebPct: optGebPct,
      bodenEur: optBodenEur,
      gebEur: optGebEur,
      risk:'gold',
      riskLabel:'Begründung empfohlen (BFH IX R 26/19)'
    }
  ];
}


function renderVarGrid(){
  var grid = $('varGrid');
  if(!grid) return;
  var varianten = _varianten();
  if(varianten.length === 0){
    grid.innerHTML = '<div class="banner err">Bitte zuerst eine BMF-Berechnung durchführen (Pane „BMF-Aufteilung")</div>';
    return;
  }

  // AfA-Satz aus Steuer-Tab
  var afaSatz = parseDe($('afa_satz').value) || 2.0;

  // NK-Anteil pro Variante: Gebäude-NK = immobilienbezogene NK × Gebäudequote
  // (immobilienbezogene NK = AK-Total − Brutto-Kaufpreis, also nur die NK ohne KP)
  var akTotal = (function(){ var e = $('ak_total'); var r = (e && e.dataset && e.dataset.raw) ? parseFloat(e.dataset.raw) : NaN; return isFinite(r) ? r : (parseDe(e.textContent.replace('€','').trim()) || 94224.83); })() /* v994 */;
  var bruttoKp = parseDe($('ak_kp').value) || 87569.13;
  // BMF-Variante als Referenz für Delta
  var bmfAfa = _bmfAhk(varianten[0].gebPct).gebAhk * afaSatz/100;   /* v3006d: Kern */

  // V292.6.6-pane4-afa-split: Inventar-AfA berechnen (bewegliche WG, linear 10 J)
  var _invSumP4 = 0;
  ['inv_kueche','inv_moebel','inv_geraete','inv_pv','inv_stellplatz','inv_sonst'].forEach(function(id){
    var el = document.getElementById(id);
    if (el) _invSumP4 += parseDe(el.value) || 0;
  });
  var _moeblYearsP4 = parseInt((document.getElementById('moebl_tax_years') || {}).value, 10) || 10;
  var _invAfaP4 = _invSumP4 > 0 ? _invSumP4 / _moeblYearsP4 : 0;

  var html = '';
  varianten.forEach(function(va){
    var gebAk = _bmfAhk(va.gebPct).gebAhk + _bmfHk();  /* v988, v3006d: Kern */
    var afaJahr = gebAk * afaSatz/100;
    var delta = afaJahr - bmfAfa;
    var isActive = (va.key === _varChoice);

    html += '<button class="var-card' + (isActive ? ' active' : '') + '" onclick="chooseVar(\'' + va.key + '\')" type="button">' +
      '<div class="var-stufe">' + va.stufe + ' · ' + va.label + '</div>' +
      '<div class="var-h">' + va.sub + '</div>' +
      '<div class="var-pct-row"><span>Grund &amp; Boden</span><span class="v">' + fmtPct(va.bodenPct,1) + '</span></div>' +
      '<div class="var-pct-row"><span>Gebäude</span><span class="v">' + fmtPct(va.gebPct,1) + '</span></div>' +
      '<div class="var-divider"></div>' +
      '<div class="var-afa"><span>AfA / Jahr (Gebäude)</span><span class="v">' + fmtEur(afaJahr,0) + '</span></div>' +
      (_invAfaP4 > 0 ? '<div class="var-afa-inv" style="display:flex;justify-content:space-between;font-size:10.5px;color:var(--muted);margin-top:2px"><span>+ Inventar-AfA</span><span>' + fmtEur(_invAfaP4,0) + '</span></div>' +
        '<div class="var-afa-sum" style="display:flex;justify-content:space-between;font-size:11px;font-weight:600;color:var(--ch);margin-top:3px;padding-top:3px;border-top:1px dotted rgba(0,0,0,.12)"><span>Σ AfA / Jahr</span><span>' + fmtEur(afaJahr + _invAfaP4,0) + '</span></div>' : '') +
      (delta > 0 ? '<div class="var-delta">▲ +' + fmtEur(delta,0).replace('€','').trim() + ' €/J vs. BMF</div>'
                 : (delta < 0 ? '<div class="var-delta neg">▼ ' + fmtEur(delta,0) + '/J vs. BMF</div>'
                              : '<div class="var-delta neg">Basis-Variante</div>')) +
      '<div class="var-risk">' +
        '<span class="var-risk-dot ' + va.risk + '"></span>' +
        '<span class="var-risk-label">' + va.riskLabel + '</span>' +
      '</div>' +
    '</button>';
  });
  grid.innerHTML = html;
  renderVarImpact();
}


function chooseVar(key){
  _varChoice = key;
  renderVarGrid();
  updateG15();
  renderRiskGrid();
  renderEmpfehlung();
  renderKlausel();
}


function renderVarImpact(){
  // V3: Element wurde aus Pane 4 entfernt — graceful no-op
  var box = $('varImpact');
  if(!box) return;

  var varianten = _varianten();
  var chosen = varianten.find(function(v){ return v.key === _varChoice; }) || varianten[0];
  if(!chosen) return;
  var bmf = varianten[0];
  var afaSatz = parseDe($('afa_satz').value) || 2.0;
  var akTotal = (function(){ var e = $('ak_total'); var r = (e && e.dataset && e.dataset.raw) ? parseFloat(e.dataset.raw) : NaN; return isFinite(r) ? r : (parseDe(e.textContent.replace('€','').trim()) || 94224.83); })() /* v994 */;
  var bruttoKp = parseDe($('ak_kp').value) || 87569.13;
  var grenz = 0.4045;

  var _hk988 = _bmfHk();
  var gebAkChosen = _bmfAhk(chosen.gebPct).gebAhk + _hk988;   /* v3006d: Kern */
  var gebAkBmf = _bmfAhk(bmf.gebPct).gebAhk + _hk988;
  var afaChosen = gebAkChosen * afaSatz/100;
  var afaBmf = gebAkBmf * afaSatz/100;
  var deltaAfa = afaChosen - afaBmf;
  var deltaSpar = deltaAfa * grenz;
  /* v3006b · Kehrwert ohne Runden: ueber die ganze Nutzungsdauer wird genau die
     Mehr-AfA abgeschrieben, also deltaSpar x 100/Satz (3 %: x 33 1/3, nicht x 33). */
  var rndExakt = afaSatz > 0 ? 100 / afaSatz : 50;
  var rnd = (Math.abs(rndExakt - Math.round(rndExakt)) < 1e-9) ? String(Math.round(rndExakt))
    : (Math.abs(rndExakt - 100 / 3) < 1e-9 ? '33⅓' : rndExakt.toFixed(1).replace('.', ','));
  var deltaTotal = deltaSpar * rndExakt;

  var txtEl = $('varImpactText');
  if(!txtEl) return;
  if(chosen.key === 'konservativ'){
    txtEl.innerHTML = 'BMF-Standard-Aufteilung. Gebäude-AK: <strong>' +
      fmtEur(gebAkChosen,0) + '</strong>, jährliche AfA: <strong>' + fmtEur(afaChosen,0) + '</strong>.';
  } else {
    txtEl.innerHTML =
      'Gegenüber BMF: <strong style="color:var(--gold-d)">+' + fmtEur(deltaAfa,0) + ' AfA/Jahr</strong> · ' +
      'bei 40,45 % Grenzsteuer = <strong style="color:var(--green)">+' + fmtEur(deltaSpar,0) + '/J</strong> · ' +
      'kumuliert über ' + rnd + ' Jahre: <strong>~' + fmtEur(deltaTotal,0) + '</strong>.';
  }
}


// ── 6) 15-%-Grenze ─────────────────────────────────────
function updateG15(){
  /* v2260 · eine Quelle: _bmfG15() (Gebaeude-AK der gewaehlten Variante ohne
     Sanierung, Sanierung netto). Vorher eigene Rechnung mit dem Demo-
     Gebaeudeanteil aus _lastBmf und der Sanierung in den Nebenkosten. */
  var g = _bmfG15();
  if(g.basis == null) return;
  var gebAk = g.basis;
  var max15 = g.max;
  var geplant = g.geplantNetto;
  var puffer = g.puffer;
  var quote = max15 > 0 ? (geplant / max15) * 100 : 0;

  setText('g15_max', fmtEur(max15,2));
  setText('g15_basis', fmtEur(gebAk,2));
  var _gEl = $('g15_geplant');
  if (_gEl) {
    _gEl.value = fmtForInput(geplant, 2);
    _gEl.dataset.brutto = String(g.geplantBrutto);
    _gEl.title = (g.ust === 'netto')
      ? 'Sanierung aus Tab Investition (netto eingetragen)'
      : 'Sanierung aus Tab Investition: ' + fmtEur(g.geplantBrutto, 2) + ' brutto = ' + fmtEur(geplant, 2) + ' netto (÷ 1,19)';
  }

  // Puffer/Überschreitung
  var pufferEl = $('g15_puffer');
  var statusEl = $('g15_status');
  var barEl = $('g15_bar');

  if (pufferEl) pufferEl.textContent = fmtEur(Math.abs(puffer),2); /* V292.4-v289-bugs-5-6 */
  if(puffer >= max15 * 0.30){
    pufferEl.style.color = 'var(--green)';
    statusEl.textContent = 'Genug Puffer';
    statusEl.style.color = 'var(--green)';
    barEl.style.background = 'var(--green)';
  } else if(puffer >= 0){
    pufferEl.style.color = 'var(--gold-d)';
    statusEl.textContent = 'Knapp am Limit';
    statusEl.style.color = 'var(--gold-d)';
    barEl.style.background = 'var(--gold)';
  } else {
    pufferEl.style.color = 'var(--red)';
    pufferEl.textContent = '+ ' + fmtEur(Math.abs(puffer),2);
    statusEl.innerHTML = '<strong>Überschritten</strong>';
    statusEl.style.color = 'var(--red)';
    barEl.style.background = 'var(--red)';
  }
  barEl.style.width = Math.min(100, quote) + '%';

  // V3: Mock Tab Investition synchron halten (zeigt Max-Grenze)
  var maxEl = $('san_limit_max_invest');
  if(maxEl) maxEl.textContent = fmtEur(max15,2);
}


/* ──────────────────────────────────────────────────────
   V3: Mock Tab Investition Sync
   ────────────────────────────────────────────────────── */
function updateTabInvestSync(){
  // Wenn der User direkt im Tab Investition #san_invest tippt
  var sanInvest = parseDe(($('san_invest') || {}).value);
  var g15El = $('g15_geplant');
  var statusEl = $('san_invest_status');
  var statusTxt = $('san_invest_status_text');

  // Live in den BMF-Rechner spiegeln (falls Modal offen)
  if(g15El && sanInvest !== parseDe(g15El.value)){
    g15El.value = sanInvest > 0 ? sanInvest.toFixed(0) : '';
    if(typeof updateG15 === 'function') updateG15();
  }

  // Status-Banner
  if(statusEl && statusTxt){
    if(sanInvest === 0){
      statusEl.style.display = 'none';
    } else {
      // Max-Limit aus aktueller Variante
      var varianten = (typeof _varianten === 'function') ? _varianten() : [];
      var chosen = varianten.find(function(v){ return v.key === _varChoice; }) || varianten[0];
      if(chosen){
        var akTotal = (function(){ var e = $('ak_total'); var r = (e && e.dataset && e.dataset.raw) ? parseFloat(e.dataset.raw) : NaN; return isFinite(r) ? r : (parseDe(e.textContent.replace('€','').trim()) || 94224.83); })() /* v994 */;
        var bruttoKp = parseDe($('ak_kp').value) || 87569.13;
        var gebAk = _bmfAhk(chosen.gebPct).gebAhk;   /* v3006d: Kern */
        var max15 = gebAk * 0.15;
        statusEl.style.display = '';
        if(sanInvest > max15){
          statusEl.className = 'banner err';
          statusEl.style.marginTop = '10px';
          statusEl.style.fontSize = '11.5px';
          statusTxt.innerHTML = '<strong>15-%-Grenze überschritten</strong> · ' +
            fmtEur(sanInvest,0) + ' > ' + fmtEur(max15,0) + ' (Max). Renovierung wird zu AHK · 50-Jahre-AfA.';
        } else if(sanInvest > max15 * 0.80){
          statusEl.className = 'banner gold';
          statusEl.style.marginTop = '10px';
          statusEl.style.fontSize = '11.5px';
          statusTxt.innerHTML = '<strong>Knapp am Limit</strong> · ' +
            fmtEur(sanInvest,0) + ' von ' + fmtEur(max15,0) + ' (Max).';
        } else {
          statusEl.className = 'banner ok';
          statusEl.style.marginTop = '10px';
          statusEl.style.fontSize = '11.5px';
          statusTxt.innerHTML = '<strong>Im grünen Bereich</strong> · ' +
            fmtEur(sanInvest,0) + ' von ' + fmtEur(max15,0) + ' (Max). Voll absetzbar als Werbungskosten.';
        }
      }
    }
  }
}


// ── 8) Risikoampel (V3: aus Pane 4 entfernt, no-op wenn Elemente fehlen) ──
function renderRiskGrid(){
  // Schnell-Exit wenn Risiko-Grid nicht im DOM
  if(!$('risk_aufteilung')) return;

  var varianten = _varianten();
  var chosen = varianten.find(function(v){ return v.key === _varChoice; }) || varianten[0];
  if(!chosen) return;

  // 1) Vertragsaufteilung
  var aufDot = $('risk_aufteilung').querySelector('.risk-dot');
  var aufSub = $('risk_aufteilung').querySelector('.risk-sub');
  if(aufDot) aufDot.className = 'risk-dot ' + chosen.risk;
  if(aufSub) aufSub.textContent = chosen.riskLabel;

  // 2) Inventarwerte
  var inv = _bmfInventar();   /* v3006d: Inventar wie calc.js */
  var bruttoKp = parseDe($('ak_kp').value) || 87569.13;
  var invQuote = bruttoKp > 0 ? (inv / bruttoKp) * 100 : 0;
  if($('risk_inv')){
    var invDot = $('risk_inv').querySelector('.risk-dot');
    var invSub = $('risk_inv').querySelector('.risk-sub');
    if(invQuote > 15){
      if(invDot) invDot.className = 'risk-dot red';
      if(invSub) invSub.textContent = 'Sehr hoch · ' + fmtPct(invQuote,1);
    } else if(invQuote > 8){
      if(invDot) invDot.className = 'risk-dot gold';
      if(invSub) invSub.textContent = 'Erklärungsbedürftig · ' + fmtPct(invQuote,1);
    } else {
      if(invDot) invDot.className = 'risk-dot green';
      if(invSub) invSub.textContent = 'Plausibel · ' + fmtPct(invQuote,1) + ' vom Kaufpreis';
    }
  }

  // 3) 15-%-Grenze
  if($('risk_15')){
    var akTotal = (function(){ var e = $('ak_total'); var r = (e && e.dataset && e.dataset.raw) ? parseFloat(e.dataset.raw) : NaN; return isFinite(r) ? r : (parseDe(e.textContent.replace('€','').trim()) || 94224.83); })() /* v994 */;
    var gebAk = _bmfAhk(chosen.gebPct).gebAhk;   /* v3006d: Kern */
    var _g15r = _bmfG15();  /* v2260 · eine Quelle, Sanierung netto */
    if (_g15r.basis != null) gebAk = _g15r.basis;
    var max15 = gebAk * 0.15;
    var geplant = _g15r.geplantNetto;
    var quote = max15 > 0 ? (geplant / max15) * 100 : 0;
    var g15Dot = $('risk_15').querySelector('.risk-dot');
    var g15Sub = $('risk_15').querySelector('.risk-sub');
    if(geplant === 0){
      if(g15Dot) g15Dot.className = 'risk-dot green';
      if(g15Sub) g15Sub.textContent = 'Nicht aktiv (keine Renovierung)';
    } else if(quote > 100){
      if(g15Dot) g15Dot.className = 'risk-dot red';
      if(g15Sub) g15Sub.textContent = 'Überschritten · alles wird zu AHK';
    } else if(quote > 80){
      if(g15Dot) g15Dot.className = 'risk-dot gold';
      if(g15Sub) g15Sub.textContent = 'Knapp · ' + fmtPct(quote,0) + ' der Grenze';
    } else {
      if(g15Dot) g15Dot.className = 'risk-dot green';
      if(g15Sub) g15Sub.textContent = 'Eingehalten · ' + fmtPct(quote,0) + ' der Grenze';
    }
  }
}


// ── 9) Handlungsempfehlung (V3: aus Pane 4 entfernt, no-op wenn fehlt) ──
function renderEmpfehlung(){
  if(!$('empfText')) return;   // Pane 4 hat empfText nicht mehr → kein Render
  var varianten = _varianten();
  var chosen = varianten.find(function(v){ return v.key === _varChoice; }) || varianten[0];
  if(!chosen) return;
  var bruttoKp = parseDe($('ak_kp').value) || 87569.13;
  var inv = _bmfInventar();   /* v3006d: Inventar wie calc.js */
  var invQuote = bruttoKp > 0 ? (inv / bruttoKp) * 100 : 0;

  var mainHtml = '', listItems = [];

  if(chosen.key === 'konservativ'){
    mainHtml = '<p><strong>Konservative Variante:</strong> Aufteilung nach BMF übernehmen. Diese Variante ist vom Finanzamt anerkennungsfähig ohne weitere Begründung.</p>';
    listItems = [
      'Notarvertrag-Klausel siehe unten, direkt einfügbar.',
      'Keine zusätzlichen Nachweise erforderlich.',
      'Standardvariante für Erstkäufer und konservatives Reporting.'
    ];
  } else if(chosen.key === 'moderat'){
    mainHtml = '<p><strong>Moderate Variante:</strong> Bodenanteil reduziert um 10 % gegenüber BMF. Geringfügige Abweichung, vom Finanzamt nach BFH IX R 12/14 anerkennungsfähig ohne aufwändige Begründung.</p>';
    listItems = [
      'Notarvertrag-Klausel mit kurzem Begründungs-Zusatz einfügen.',
      'Modernisierungsstand kurz dokumentieren (Heizung, Fenster, Dach).',
      'Keine Gutachten zwingend, Belege als Vorsorge empfohlen.'
    ];
  } else if(chosen.key === 'optimiert'){
    mainHtml = '<p><strong>Optimierte Variante:</strong> Bodenanteil reduziert um 25 % gegenüber BMF. Plausibilitätsgrenze der Rechtsprechung, Begründung notwendig, aber vertretbar (BFH IX R 26/19).</p>';
    listItems = [
      'Notarvertrag-Klausel mit ausführlichem Begründungs-Zusatz einfügen.',
      'Modernisierungsstand detailliert dokumentieren (mit Belegen).',
      'Vergleichsverkäufe in der Lage als Anlage zur Steuererklärung sammeln.',
      'Vor Beurkundung: Steuerberater drüberschauen lassen.',
      'Optional: RND-Gutachten (§ 7 Abs. 4 Satz 2 EStG) zur Untermauerung.'
    ];
  }

  // Inventar-Empfehlungen ergänzen
  if(invQuote > 15){
    listItems.push('Inventaranteil ' + fmtPct(invQuote,1) + ' ist hoch, Wertgutachten + Einzelrechnungen vorbereiten.');
  } else if(invQuote > 8){
    listItems.push('Inventaranteil ' + fmtPct(invQuote,1) + ' ist erklärungsbedürftig, Kaufbelege beifügen.');
  }

  // 15-%-Grenze
  var akTotal = (function(){ var e = $('ak_total'); var r = (e && e.dataset && e.dataset.raw) ? parseFloat(e.dataset.raw) : NaN; return isFinite(r) ? r : (parseDe(e.textContent.replace('€','').trim()) || 94224.83); })() /* v994 */;
  var gebAk = _bmfAhk(chosen.gebPct).gebAhk;   /* v3006d: Kern */
  var _g15e = _bmfG15();  /* v2260 · eine Quelle, Sanierung netto */
  if (_g15e.basis != null) gebAk = _g15e.basis;
  var max15 = gebAk * 0.15;
  var geplant = _g15e.geplantNetto;
  if(geplant > max15){
    listItems.push('15-%-Grenze überschritten, geplante Renovierung wird zu AHK (keine sofortige Werbungskosten-Wirksamkeit).');
  } else if(geplant > max15 * 0.80 && geplant > 0){
    listItems.push('15-%-Grenze knapp, Renovierungen ggf. auf Jahr 4 verschieben.');
  }

  $('empfText').innerHTML = mainHtml;
  $('empfList').innerHTML = listItems.map(function(li){ return '<li>' + li + '</li>'; }).join('');
}


// ── 4) Notarvertrag-Klausel ────────────────────────────
function renderKlausel(){
  var varianten = _varianten();
  var chosen = varianten.find(function(v){ return v.key === _varChoice; }) || varianten[0];
  if(!chosen) return;

  // Klausel-Header-Label aktualisieren
  var klauselVarEl = $('klauselVar');
  if(klauselVarEl) klauselVarEl.textContent = chosen.label;

  var bruttoKp = parseDe($('ak_kp').value) || 87569.13;
  var inv = _bmfInventar();   /* v3006d: Inventar wie calc.js */
  var immoKp = Math.max(0, bruttoKp - inv);

  // Begründungs-Zusatz je nach Variante
  var begruendung = '';
  if(chosen.key === 'moderat'){
    begruendung = '\n\nDie Aufteilung berücksichtigt den modernisierungsbedingt höheren Gebäudewert (insbesondere Heizung, Fenster, Sanitär) und liegt im Rahmen der geringfügigen Abweichung von der BMF-Arbeitshilfe, die nach BFH-Urteil vom 16.09.2015 (IX R 12/14) anzuerkennen ist.';
  } else if(chosen.key === 'optimiert'){
    begruendung = '\n\nDie vertragliche Aufteilung folgt der wirtschaftlichen Werterelation der baulichen Anlagen unter Berücksichtigung wesentlicher Modernisierungen, der konkreten Lage sowie der erwartbaren Restnutzungsdauer. Die BMF-Arbeitshilfe stellt nach BFH-Urteil vom 21.07.2020 (IX R 26/19) keine bindende Rechtsnorm dar, sie ist lediglich Hilfsmittel der Finanzverwaltung.';
  }

  // Klausel-Aufbau gemäß Spec
  var html;
  if(inv > 0){
    html =
      '<strong>§ X &nbsp; Kaufpreisaufteilung</strong>\n\n' +
      'Die Vertragsparteien sind sich einig, dass sich der vereinbarte Gesamtkaufpreis in Höhe von ' +
      '<span class="num">' + fmtEur(bruttoKp,2) + '</span> wie folgt aufteilt:\n\n' +
      '<strong>(1)</strong> Auf das mit veräußerte <em>Inventar</em> (bewegliche Wirtschaftsgüter, insbesondere Einbauküche, Möblierung und Geräte) entfällt ein Anteil in Höhe von ' +
      '<span class="num">' + fmtEur(inv,2) + '</span>.\n\n' +
      '<strong>(2)</strong> Auf den verbleibenden Immobilien-Kaufpreis in Höhe von ' +
      '<span class="num">' + fmtEur(immoKp,2) + '</span> entfallen:\n\n' +
      '<strong>(2a)</strong> auf das <em>Gebäude</em> einschließlich sämtlicher wesentlicher Bestandteile ' +
      '<span class="num">' + fmtEur(chosen.gebEur,2) + '</span> (entspricht ' +
      '<span class="num">' + fmtPct(chosen.gebPct,2) + '</span> des Immobilien-Kaufpreises);\n\n' +
      '<strong>(2b)</strong> auf den <em>Grund und Boden</em> ' +
      '<span class="num">' + fmtEur(chosen.bodenEur,2) + '</span> (entspricht ' +
      '<span class="num">' + fmtPct(chosen.bodenPct,2) + '</span> des Immobilien-Kaufpreises).' +
      begruendung +
      '\n\nDie Parteien sind sich bewusst, dass diese Aufteilung die Grundlage für die Bemessung der Absetzung für Abnutzung nach § 7 Abs. 4 EStG bildet.';
  } else {
    html =
      '<strong>§ X &nbsp; Kaufpreisaufteilung</strong>\n\n' +
      'Die Vertragsparteien sind sich einig, dass sich der vereinbarte Gesamtkaufpreis in Höhe von ' +
      '<span class="num">' + fmtEur(bruttoKp,2) + '</span> wie folgt aufteilt:\n\n' +
      '<strong>(1)</strong> Auf das <em>Gebäude</em> einschließlich sämtlicher wesentlicher Bestandteile entfällt ein Anteil in Höhe von ' +
      '<span class="num">' + fmtEur(chosen.gebEur,2) + '</span> (entspricht ' +
      '<span class="num">' + fmtPct(chosen.gebPct,2) + '</span> des Kaufpreises).\n\n' +
      '<strong>(2)</strong> Auf den <em>Grund und Boden</em> entfällt ein Anteil in Höhe von ' +
      '<span class="num">' + fmtEur(chosen.bodenEur,2) + '</span> (entspricht ' +
      '<span class="num">' + fmtPct(chosen.bodenPct,2) + '</span> des Kaufpreises).' +
      begruendung +
      '\n\nDie Parteien sind sich bewusst, dass diese Aufteilung die Grundlage für die Bemessung der Absetzung für Abnutzung nach § 7 Abs. 4 EStG bildet.';
  }

  $('klauselText').innerHTML = html;
}


function copyKlausel(){
  // Plain-Text-Version generieren (ohne HTML-Tags)
  var html = $('klauselText').innerHTML;
  var tmp = document.createElement('div');
  tmp.innerHTML = html;
  var text = tmp.textContent || tmp.innerText || '';
  text = text.replace(/\n{3,}/g, '\n\n').trim();

  // In Zwischenablage kopieren
  try {
    if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(text);
    } else {
      // Fallback für ältere Browser
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position='fixed'; ta.style.opacity='0';
      document.body.appendChild(ta); ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    var btn = document.querySelector('.klausel-copy');
    btn.classList.add('copied');
    btn.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="20 6 9 17 4 12"/></svg>Kopiert';
    setTimeout(function(){
      btn.classList.remove('copied');
      btn.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>Kopieren';
    }, 2200);
    toast('✓ Notarvertrag-Klausel in Zwischenablage kopiert');
  } catch(e){
    toast('⚠ Kopieren fehlgeschlagen, bitte manuell markieren');
  }
}


/* ──────────────────────────────────────────────────────
   Übernehmen → in den Steuer-Tab
   ────────────────────────────────────────────────────── */
function _mockupApplyToTax_unused(){
  var r = window._lastBmf;
  if(!r){
    toast('Bitte zuerst eine BMF-Berechnung durchführen');
    switchPane('p-bmf');
    return;
  }

  // V3: Gebäudeanteil aus aktuell GEWÄHLTER Variante übernehmen (nicht BMF-Default)
  var varianten = _varianten();
  var chosen = varianten.find(function(v){ return v.key === _varChoice; }) || varianten[0];
  var gebPctOut = chosen ? chosen.gebPct : r.geb_pct;

  // 1) Gebäudeanteil setzen (mit Komma als Dezimaltrenner)
  $('geb_ant').value = gebPctOut.toFixed(2).replace('.', ',');

  // 2) AfA-Satz aus Baujahr ableiten + auf passende Option setzen
  var bj = parseInt($('bmf_bj').value) || 0;
  var afaSatz = defaultAfaSatzForBaujahr(bj);
  var sel = $('afa_satz');
  for (var i=0; i<sel.options.length; i++){
    if (Math.abs(parseFloat(sel.options[i].value) - afaSatz) < 0.05){
      sel.selectedIndex = i;
      break;
    }
  }

  // 3) V3: Sanierungs-Wert zurück in Tab Investition (#san_invest)
  syncToTabInvest();

  // 4) Modal schließen + Live-Berechnung im Steuer-Tab aktualisieren
  closeBMFModal();
  updateAfaCalc();

  var varLabel = chosen ? chosen.label : 'BMF';
  toast('✓ Übernommen: ' + varLabel + ' · ' + fmtPct(gebPctOut,1) + ' Gebäudeanteil · AfA ' + fmtPct(afaSatz,1));
}


/* ──────────────────────────────────────────────────────
   AfA-Satz aus Baujahr (§ 7 Abs. 4 EStG) — BUG-FIX
   In Production: anschJahr > 2022 statt baujahr > 2022 = falsch.
   ────────────────────────────────────────────────────── */
function defaultAfaSatzForBaujahr(bj){
  if(!bj || bj < 100) return 2.0;
  if(bj < 1925) return 2.5;           // § 7 Abs. 4 Nr. 2c EStG
  if(bj > 2022) return 3.0;           // § 7 Abs. 4 Nr. 2a EStG (Fertigstellung!)
  return 2.0;                         // § 7 Abs. 4 Nr. 2b EStG (Bestand 1925-2022)
}


/* ──────────────────────────────────────────────────────
   Live-Berechnung: AfA / Jahr in der AfA-Konfig-Card
   ────────────────────────────────────────────────────── */
function updateAfaCalc(){
  var r = window._lastBmf;
  // Wenn BMF gerechnet wurde, KP aus AK übernehmen, sonst Default-KP
  var akEl = $('ak_total');
  var ak = akEl ? parseDe(akEl.textContent.replace('€','').trim()) : 87569.13;
  if (!ak || !isFinite(ak)) ak = 87569.13;

  var gebPct = parseDe($('geb_ant').value) || 80;
  var afaSatz = parseDe($('afa_satz').value) || 2.0;

  var gebAnteil = ak * gebPct / 100;
  var afaJahr = gebAnteil * afaSatz / 100;

  setText('afa_jahr_calc', fmtEur(afaJahr,2));
  setText('afa_satz_show', fmtPct(afaSatz,1));
}


/* ──────────────────────────────────────────────────────
   Init
   ────────────────────────────────────────────────────── */
window.addEventListener('DOMContentLoaded', function(){
  // V282: Sachsenstr-Demo-Werte SOFORT vorab laden (synchron, vor allem anderen)
  // damit Pane 4 (AfA-Hebel) ohne manuelle BMF-Berechnung funktioniert
  /* v2262 · NICHT mehr vorab: das Demo-Ergebnis (Sachsenstr., 91,58 %) blieb hier
     als `_lastBmf` stehen und speiste Varianten-, Risiko- und Empfehlungsbloecke
     JEDES Objekts, bis ein eigener Lauf kam (gemessen am Ravensberger Weg 38,
     15.10.2026). Das Fenster rechnet beim Oeffnen selbst; bis dahin steht
     „wird berechnet". Die Demos bleiben ueber ihre Knoepfe erreichbar. */

  // AK-Summe rechnen (für Steuer-Tab + Modal)
  calcAk();
  setVerf('ertrag');

  // Default-AfA-Satz aus Baujahr (Bug-Fix sichtbar machen):
  // Sachsenstr BJ 1994 → 2,0 % (nicht 3,0 % wie aktuell in Production)
  var bj = parseInt($('bmf_bj').value) || 1994;
  var defSatz = defaultAfaSatzForBaujahr(bj);
  var sel = $('afa_satz');
  for(var i=0; i<sel.options.length; i++){
    if(Math.abs(parseFloat(sel.options[i].value) - defSatz) < 0.05){
      sel.selectedIndex = i;
      break;
    }
  }

  // Live-Berechnung initial
  updateAfaCalc();

  // Live-Berechnung wenn Gebäudeanteil oder AfA-Satz geändert wird
  ['afa_satz','geb_ant'].forEach(function(id){
    var el = $(id);
    if(el){
      el.addEventListener('input', updateAfaCalc);
      el.addEventListener('change', updateAfaCalc);
    }
  });

  // V282: BMF-Pane sichtbar rendern (für Tab 2)
  setTimeout(function(){
    if(window._lastBmf && typeof renderBmfResult === 'function'){
      renderBmfResult(window._lastBmf, 'real3');
    }
    // Pane 4 Cascade — die einzelne Funktionen direkt aufrufen
    if(typeof updateInv === 'function') updateInv();
  }, 50);

  // 15-%-Grenze: bei Änderung Risiko + Empfehlung neu rendern
  var g15El = $('g15_geplant');
  if(g15El){
    g15El.addEventListener('input', function(){
      updateG15();
      renderRiskGrid();
      renderEmpfehlung();
    });
  }
});


// ═══════════════════════════════════════════════════════════════
// V289.2 — Persistenz + KI-GAA + Modal-Steuerung
// ═══════════════════════════════════════════════════════════════
var _persistTimer = null;
function _persistBmfState(){
  /* V292.3-v289-bugfixes: No-Op
   * Original rief POST /api/v1/tax-snapshots/:id/bmf — Endpoint existiert nicht (404).
   * Persistenz erfolgt implizit über calc() + normaler Object-Save im Tab.
   */
  return;
}

function suggestGaaBmf(){
  var btn = $('btnGaaSuggest');
  if(btn){ btn.disabled = true; btn.textContent = 'KI fragt...'; }

  // V289.2.5 Issue #5: Adresse direkt aus Tab Objekt (das Modal hat keine ak_plz/ak_ort Felder)
  function _val(id){ var e = document.getElementById(id); return e ? (e.value || '').trim() : ''; }
  var payload = {
    plz: _val('plz'),
    ort: _val('ort'),
    str: _val('str'),
    hnr: _val('hnr'),
    baujahr: parseInt(_val('bmf_bj') || _val('baujahr')) || null,
    wohnflaeche: parseDe(_val('bmf_wfl') || _val('wfl')),
    grundstuecksart: ($('bmf_art') || {}).value || ''
  };

  // Vorab-Validierung: ohne PLZ + Ort macht's keinen Sinn
  if(!payload.plz || !payload.ort){
    toast('KI-Vorschlag braucht PLZ und Ort, bitte erst im Tab Objekt eintragen');
    if(btn){ btn.disabled = false; btn.textContent = 'KI-Vorschlag'; }
    return;
  }

  fetch('/api/v1/ai/bmf-gaa', {
    method: 'POST',
    headers: _authHeaders(),
    body: JSON.stringify(payload)
  })
  .then(function(r){
    if(r.status === 402){ throw new Error('credits'); }
    if(!r.ok){ return r.json().then(function(e){ throw new Error(e.error || 'HTTP ' + r.status); }); }
    return r.json();
  })
  .then(function(g){
    window._lastGaa = g;
    function fill(id, v){ var e = $(id); if(e && v != null) e.value = v; }
    fill('gaa_brw', g.brw);
    if(g.vergleichsmiete_range){
      fill('gaa_vm_low', g.vergleichsmiete_range.low);
      fill('gaa_vm_high', g.vergleichsmiete_range.high);
    }
    fill('gaa_lzs', g.liegenschaftszins);
    fill('gaa_swf', g.sachwertfaktor);

    // V289.3: Confidence-Badge sichtbar machen + farbcodiert
    var badge = $('gaa_confidence_badge');
    if(badge){
      var conf = g.confidence || '?';
      var colors = {
        'hoch':    {bg:'#EAF7F0', col:'#3FA56C', txt:'Hoch'},
        'mittel':  {bg:'#FAF5E8', col:'#9A7F33', txt:'Mittel'},
        'niedrig': {bg:'#FBF1F0', col:'#B8625C', txt:'Niedrig'}
      };
      var c = colors[conf] || colors.niedrig;
      badge.textContent = 'Confidence: ' + c.txt;
      badge.style.display = '';
      badge.style.background = c.bg;
      badge.style.color = c.col;
      badge.style.border = '1px solid ' + c.col;
    }
    // Reasoning anzeigen
    var rEl = $('gaa_reasoning');
    if(rEl && g.reasoning){
      rEl.textContent = '💡 ' + g.reasoning;
    }

    /* V292.6.1-ki-debug: Diagnose-Hook für Pkt 5 (Konfidenz niedrig Bug) */
    console.log('[v292.6 KI-GAA Response]', {
      confidence: g.confidence,
      brw: g.brw,
      vergleichsmiete_range: g.vergleichsmiete_range,
      liegenschaftszins: g.liegenschaftszins,
      sachwertfaktor: g.sachwertfaktor,
      reasoning_length: g.reasoning ? g.reasoning.length : 0,
      raw_keys: Object.keys(g || {})
    });
    
    /* V292.6.2-ki-confidence-display: 
     * Bei niedrig + alle null → erkläre warum keine Daten kamen */
    var confidenceLabel = g.confidence || 'unbekannt';
    var hasAnyValue = (g.brw != null && g.brw > 0) ||
                      (g.vergleichsmiete_range && (g.vergleichsmiete_range.low != null || g.vergleichsmiete_range.high != null)) ||
                      (g.liegenschaftszins != null && g.liegenschaftszins > 0) ||
                      (g.sachwertfaktor != null && g.sachwertfaktor > 0);
    
    if (confidenceLabel === 'hoch') confidenceLabel = 'Hoch ✓';
    else if (confidenceLabel === 'mittel') confidenceLabel = 'Mittel';
    else if (confidenceLabel === 'niedrig') confidenceLabel = 'Niedrig ⚠';
    
    if (!hasAnyValue) {
      toast('⚠ KI fand keine ausreichenden Daten für ' + ((document.getElementById('plz') || {}).value || 'diese Lage') + '. ' +
            'Bitte BRW manuell aus BORIS-NRW (boris.nrw.de) eintragen.');
    } else {
      toast('GAA-Werte von KI vorgeschlagen, Confidence: ' + confidenceLabel);
    }
    _persistBmfState();
  })
  .catch(function(err){
    if(err.message === 'credits'){ toast('Vorschlag gerade nicht verfügbar.'); } /* v1194: ai.js hat seit v1183 keinen 402 mehr — der Zweig bleibt als Netz, aber ohne Waehrungsnamen */
    else { toast('KI-Fehler: ' + err.message); }
  })
  .finally(function(){
    if(btn){ btn.disabled = false; btn.textContent = 'KI-Vorschlag'; }
  });
}

// V289.2.2: Modal-HTML lazy-loaden bevor wir öffnen
var _bmfModalLoading = false;
function _ensureModalLoaded(callback){
  var ov = document.getElementById('bmfOverlay');
  if(ov){ callback(true); return; }

  if(_bmfModalLoading){
    // Bereits am Laden — warte 100ms und probier nochmal
    setTimeout(function(){ _ensureModalLoaded(callback); }, 100);
    return;
  }

  _bmfModalLoading = true;
  console.log('[bmf-modal] Modal-HTML wird geladen...');

  /* v1859 · Marcel: „das lädt sehr lange". Gemessen 930 ms bis das Fenster
     offen ist — davon der Abruf der Vorlage mit `no-store` bei JEDEM
     ersten Öffnen. Der Buster in der URL macht den Cache sicher; der
     Browser darf die Vorlage behalten. */
  fetch('/js/bmf-modal-html.html?v=v5740')
    .then(function(r){
      if(!r.ok){ throw new Error('HTTP ' + r.status); }
      return r.text();
    })
    .then(function(html){
      var container = document.createElement('div');
      container.id = 'bmf-modal-container';
      container.innerHTML = html;
      document.body.appendChild(container);
      _bmfModalLoading = false;
      console.log('[bmf-modal] Modal-HTML im DOM. #bmfOverlay:', !!document.getElementById('bmfOverlay'));
      callback(true);
    })
    .catch(function(err){
      _bmfModalLoading = false;
      console.error('[bmf-modal] Modal-HTML konnte nicht geladen werden:', err);
      toast('Fehler: Modal-HTML konnte nicht geladen werden (' + err.message + ')');
      callback(false);
    });
}

/* v1871 · Modernisierungen aus dem Reiter Objekt (RND-Felder, Anlage 2) ins
   Modal: „Keine/Nie" und „> 20 Jahre" → nein · „10 - 20 Jahre" → teilweise ·
   „5 - 10 Jahre", „< 5 Jahre", „Kernsanierung" → ja. Leer bleibt leer (nein
   als Vorbelegung ist keine Aussage). Die Zusammenfassung sagt, was kam. */
function _bmfModVorbelegen(){
  var PAARE = [['mod_dach','bmf_mod_dach'],['mod_fenster','bmf_mod_fenster'],['mod_leitungen','mod_leit'],['mod_heizung','mod_heiz'],
               ['mod_aussenwand','mod_daemm'],['mod_baeder','mod_bad'],['mod_innenausbau','mod_innen'],['mod_grundriss','mod_grdr']];
  var n = 0;
  PAARE.forEach(function(p){
    var q = $(p[0]), z = $(p[1]); if(!q || !z || !z.closest('#bmfOverlay')) return;
    var v = String(q.value || '').trim(); if(!v) return;
    var ziel = /kernsan|< ?5|5 ?- ?10/i.test(v) ? 'ja' : /10 ?- ?20/i.test(v) ? 'teilweise' : 'nein';
    z.value = ziel; n++;
  });
  try {
    var sum = document.querySelector('#bmfOverlay details.fold summary');
    if(sum && !sum.querySelector('.bmf-mod-src')){
      var tag = document.createElement('span'); tag.className = 'bmf-mod-src';
      tag.style.cssText = 'margin-left:8px;font:500 10px/1 "JetBrains Mono",monospace;color:#5f5955';
      tag.textContent = n ? '· ' + n + ' von 8 aus dem Reiter Objekt übernommen' : '· im Reiter Objekt (Gewerke) noch nicht erfasst';
      sum.appendChild(tag);
    }
  } catch(e){}
  return n;
}

/* v1872 · DER STILLE VORLAUF. Marcel: „wenn man Pro hat und alle Werte da
   sind, dass wir das schon mal ausrechnen vorher und nicht jedes Mal nur beim
   Aufruf." Sechs Sekunden nach dem Laden eines Objekts, nur mit Pro
   (bmf_advanced), nur wenn keine Pflichtangabe fehlt, einmal je Objekt und
   Sitzung: die Vorlage wird unsichtbar geladen, aus dem Reiter Investition
   gefüllt und die Pipeline läuft. Der Server merkt sich das Ergebnis je
   Eingabe-Hash (bmf_cache) — beim Öffnen kommt es dann in Millisekunden.
   Läuft gerade ein Lauf, lässt der Server den Vorlauf aus (202). */
var _bmfVorgewaermt = {};
function _bmfVorwaermen(){
  try {
    if (!_hasBmfAdvanced()) return;
    var key = window._currentObjKey; if (!key || _bmfVorgewaermt[key]) return;
    /* document.getElementById, nicht $(): der v292-Wrapper liefert für ein fehlendes
       Element ein Platzhalter-Objekt — getBoundingClientRect warf, der Vorlauf
       starb still im try. Gemessen am 05.10.2026: Vorlauf lief nie. */
    var ov = document.getElementById('bmfOverlay');
    if (ov && ov.getBoundingClientRect && ov.getBoundingClientRect().height > 0) return;   /* offen → der Nutzer rechnet selbst */
    _ensureModalLoaded(function(ok){
      if (!ok) return;
      try { if (typeof syncFromTabInvest === 'function') syncFromTabInvest(); } catch(e) {}
      try { _bmfModVorbelegen(); } catch(e) {}
      var fehlt = (typeof _bmfFehlend === 'function') ? _bmfFehlend() : [];
      if (fehlt.length) return;
      if (window._currentObjKey !== key) return;
      _bmfVorgewaermt[key] = 1;
      window._bmfPrewarm = true;
      try { if (typeof window._v292Pipeline === 'function') window._v292Pipeline(); } catch(e) {}
      setTimeout(function(){ window._bmfPrewarm = false; }, 4000);
    });
  } catch(e) {}
}
window.addEventListener('dp:object-ready', function(){ setTimeout(_bmfVorwaermen, 6000); });

function openBMFModal(){
  /* v1493: nach dem Vorbefuellen den Reiterzustand setzen. Ohne das stand
     die Sperre aus dem Moment des Oeffnens, als die Felder noch leer waren. */
  setTimeout(function(){ try { _bmfPflichtZeichnen(); } catch(e) {} }, 350);
  // V289.2.1: Plan-Check defensiv beim Klick
  // W41-bmf-gate: hier stand der Advanced-Check — das Pro-Extra. Damit war der
  //               ganze Rechner Pro-only, obwohl die Landing (Z.2850) Investor
  //               'BMF-Rechner & Export' verspricht. Jetzt bmf_calc_export.
  if(!_hasBmfCalc()){
    toast('🔒 BMF-Rechner ist Teil des Investor-Plans oder höher');
    console.warn('[bmf-modal] bmf_calc_export nicht verfügbar, Plan unter Investor?');
    return;
  }

  // V289.2.2: Lazy-Load Modal-HTML falls noch nicht im DOM
  _ensureModalLoaded(function(ok){
    if(!ok) return;
    var ov = $('bmfOverlay');
    if(!ov){
      console.error('[bmf] bmfOverlay immer noch nicht im DOM nach Load');
      toast('Fehler: Modal-Container fehlt');
      return;
    }

    // Modal öffnen
    ov.classList.add('open');
    /* v1856 · Gemessen (Parkstr. 9, Staging): die AfA-Vorschau zeigte beim
       Oeffnen 780.000 EUR und nach fuenf Sekunden 423.618 EUR — das Fenster
       behaelt den DOM-Inhalt des VORIGEN Objekts, bis der neue Lauf
       (rund drei Sekunden) da ist. Ein fremdes Ergebnis wird deshalb beim
       Oeffnen verworfen, die Vorschau sagt „wird berechnet". */
    try {
      /* v2262: auch ein Ergebnis OHNE Objektkennung (Demo) ist fremd */
      if (window._lastBmf && window._currentObjKey
          && (!window._lastBmf._objKey || String(window._lastBmf._objKey) !== String(window._currentObjKey))) window._lastBmf = null;
      if (typeof updateAfaPreview === 'function') updateAfaPreview(null);
    } catch(e) {}

    // V289.2.3: Pane 1 als Start aktivieren + Footer initialisieren
    var _paneSetzen = function(){
      if(typeof switchPane === 'function'){
        switchPane('p-ak');
      } else if(typeof _updateFooterNav === 'function'){
        _updateFooterNav('p-ak');
      }
    };
    setTimeout(_paneSetzen, 10);
    /* v1856 · Marcel: „beim ersten Mal … die Tabelle am Anfang gar nicht
       aufgemacht" — beim allerersten Oeffnen kommt das Markup gerade erst
       aus dem Netz; steht nach 400 ms noch kein Reiter aktiv, noch einmal. */
    setTimeout(function(){ if(!document.querySelector('.bmfmo-pane.active')) _paneSetzen(); }, 400);

    // Auto-Sync beim Öffnen
    /* v1871 · Marcel: „diese Modernisierungsgeschichten für Dach und so, können
       wir das nicht aus dem Tab Objekt übernehmen?" Gemessen: die Felder
       `mod_dach`/`mod_fenster` gab es doppelt (Reiter Objekt UND Modal) — das
       Modal las die Objekt-Werte („Keine/Nie", „5 - 10 Jahre") und schickte sie
       roh, die anderen sechs standen auf „nein". Jetzt: eigene Ids im Modal
       (bmf_mod_*) und eine Vorbelegung aus dem Reiter Objekt mit Umschlüsselung
       der Zeiträume auf nein / teilweise / ja. */
    setTimeout(_bmfModVorbelegen, 120);
    if(typeof syncFromTabInvest === 'function'){
      setTimeout(syncFromTabInvest, 50);
    }

    /* v1382-BMFPFLICHT: Das Fenster geht weiter auf — Marcels Wunsch war
       „kenntlich machen", nicht „zusperren". Wer den Rechner oeffnet, um
       zu sehen, WAS er braucht, soll das koennen; er bekommt die Liste
       statt einer leeren Maske.
       Nach dem Sync gezeichnet, nicht davor: vorher sind die Felder noch
       leer, und der Kasten meldete alles als fehlend. */
    setTimeout(function(){
      try { _bmfPflichtZeichnen(); } catch(e){}
    }, 260);

    /* Und mitziehen, waehrend getippt wird — ein Kasten, der erst beim
       naechsten Oeffnen verschwindet, erzieht dazu, ihn zu uebersehen. */
    try {
      if (!ov.hasAttribute('data-pflicht-gebunden')) {
        ov.setAttribute('data-pflicht-gebunden', '1');
        ov.addEventListener('input', function(ev){
          var t = ev.target; if (!t || !t.id) return;
          for (var i = 0; i < BMF_PFLICHT.length; i++){
            if (BMF_PFLICHT[i].id === t.id || t.id === 'bmf_art'){
              clearTimeout(window._bmfPflichtTimer);
              window._bmfPflichtTimer = setTimeout(function(){
                try { _bmfPflichtZeichnen(); } catch(e){}
              }, 300);
              return;
            }
          }
        });
      }
    } catch(e){}

    // V312-dead-get-removed: GET /api/v1/tax-snapshots/:id/bmf entfernt
    // Endpoint existiert nicht (404), Block lief nie erfolgreich.
    // Siehe Kommentare Z.667 + Z.1428 derselben Datei (bekannt seit V292.2).
  });  // _ensureModalLoaded callback ende
}

function closeBMFModal(){
  var ov = $('bmfOverlay');
  if(ov) ov.classList.remove('open');
  _persistBmfState();
}

function applyToTax(){
  // V289.2.5 Issue #10: BMF-Ergebnisse in AfA-Konfig-Card schreiben
  //   - Gebäudeanteil → #geb_ant
  //   - AfA-Satz NICHT überschreiben (bleibt gesetzlich 2,0/3,0 %)
  //   - Auto-Badge ins Label
  //   - Hover-Tooltip "Aus BMF-Berechnung übernommen"
  var bmfApplied = _applyBmfToAfaConfig();

  // Bestehende Logik: Sanierung zurück ins Tab Investition (nur falls AHK > 0)
  var ahk = parseDe(($('ak_ahk') || {}).value);
  var sanField = $('san');
  if(sanField && ahk > 0 && ahk !== parseDe(sanField.value)){
    sanField.value = ahk.toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    if(typeof window.syncSanTaxOnSanInput === 'function') window.syncSanTaxOnSanInput();
  }

  // calc() neu triggern damit AfA-Vorschau + Gesamtberechnung aktualisiert wird
  if(typeof window.calc === 'function') window.calc();

  if(bmfApplied){
    toast('✓ BMF-Werte übernommen, Gebäudeanteil ' + (window._lastBmfResults.gebaeudeanteil_prozent.value.toFixed(1) + ' %').replace('.', ',') + ' im Steuermodul');
  } else {
    toast('Bitte erst Berechnung in Pane 2 durchführen');
    return;  // nicht schließen wenn nichts zu übernehmen
  }
  closeBMFModal();
}

// Export ins window
window.openBMFModal = openBMFModal;
window.openBMFFromMode = openBMFFromMode;
window.closeBMFModal = closeBMFModal;
window.applyToTax = applyToTax;
window.suggestGaaBmf = suggestGaaBmf;
window.exportBmfPdf = exportBmfPdf;
// V289.2.5: neue Funktionen
window.selectKlausel = selectKlausel;
window.copyKlausel = copyKlausel;
window.downloadXlsx = downloadXlsx;

// AfA-Card-Button initialisieren beim DOM-Load
function _initBmfAdvancedButton(){
  var btn = document.getElementById('btnBmfAdvanced');
  if(!btn) return;
  // V289.2.1: Button IMMER sichtbar (auch für Investor/Free).
  // Plan-Check passiert beim Klick (siehe openBMFModal).
  // Gründe:
  //  - DealPilotConfig.pricing.hasFeature lädt async — initial false trotz Pro-Plan
  //  - Investor-User sehen den Pro-Button als Upgrade-Anreiz (Konversion)
  //  - Click-Handler zeigt klaren Toast wenn nicht berechtigt
  btn.style.display = '';
  console.log('[bmf-modal] Button initialisiert, Plan-Check beim Klick');
}
document.addEventListener('DOMContentLoaded', _initBmfAdvancedButton);
if(document.readyState === 'complete' || document.readyState === 'interactive'){
  setTimeout(_initBmfAdvancedButton, 100);
}
// Sicherheits-Polling: falls Button später ins DOM kommt (z.B. nach Tab-Wechsel)
setTimeout(_initBmfAdvancedButton, 500);
setTimeout(_initBmfAdvancedButton, 1500);

// ─────────────────────────────────────────────────────────────────
// V289.2.3: Pane-Navigation Footer
// ─────────────────────────────────────────────────────────────────
/* v3047 · Marcel 29.10.2026: „wenn ich im Reiter Bodenabschlag auf Weiter klicke, kommt Schritt 1".
   Der Reiter wird von bmf-bodenabschlag.js eingehängt und stand hier nicht - indexOf = -1, die
   Fußzeile zeigte Schritt 1, „Weiter" sprang auf Index 0. Jetzt Schritt 5 von 5. */
var _BMF_PANE_ORDER = ['p-ak', 'p-bmf', 'p-afa', 'p-hebel', 'p-boden'];

function _currentPaneId(){
  var active = document.querySelector('.bmfmo-pane.active');
  return active ? active.id : 'p-ak';
}

function _updateFooterNav(paneId){
  paneId = paneId || _currentPaneId();
  var idx = _BMF_PANE_ORDER.indexOf(paneId);
  var isFirst = idx <= 0;
  var isLast = idx === _BMF_PANE_ORDER.length - 1;

  function _show(id, show){
    var el = document.getElementById(id);
    if(el) el.style.display = show ? '' : 'none';
  }

  // V292.5-back-robust: Zurück auf Pane 1 verlässlich verstecken
  // - paneId kann leer/null sein → resolveTo 'p-ak'
  // - Check beide: idx === 0 oder paneId === 'p-ak' oder leer
  var _pid = paneId || 'p-ak';
  var _backShow = (_pid !== 'p-ak') && !isFirst;
  _show('btnBmfBack', _backShow);
  // Zusätzlich harter visibility-Hide damit kein anderer Code es überschreiben kann
  var _backBtn = document.getElementById('btnBmfBack');
  if (_backBtn) {
    _backBtn.style.visibility = _backShow ? '' : 'hidden';
  }
  // Weiter: bis Pane 3
  _show('btnBmfNext', !isLast);
  // Übernehmen: auf der Auswahl (Schritt 4) und auf dem Bodenabschlag (Schritt 5) - v3047
  _show('btnBmfApply', isLast);   /* v3188 · Marcel: übernommen wird erst in Schritt 5 */
  _show('btnBmfPdf', false);   /* v1859: war derselbe Export wie „Kaufpreisaufteilung als PDF" — doppelt, bleibt aus */
  // Abbrechen: immer
  _show('btnBmfCancel', true);

  // Footer-Hint-Text je Pane
  var hint = document.getElementById('bmfmoFooterHint');
  if(hint){
    var hints = {
      'p-ak':    '<b>Schritt 1 / 5:</b> Anschaffungskosten, Brutto-KP, Inventar, Nebenkosten ergeben die Anschaffungskosten für die Aufteilung.',   /* messkabine-1 · interne Bezeichnung raus */
      'p-bmf':   '<b>Schritt 2 / 5:</b> BMF-Eckdaten + KI-GAA. Änderungen lösen automatisch eine neue Berechnung aus (500ms debounced).',
      'p-afa':   '<b>Schritt 3 / 5:</b> Vergleich: Amtlich, Konservativ, Optimiert und die umgekehrte Ertragswertmethode nach Jacoby, gewählt wird in Schritt 4.',
      'p-hebel': '<b>Schritt 4 / 5:</b> Welche Aufteilung soll gelten? Eine Zeile wählen, übernommen wird in Schritt 5 (Übersicht und Ausgabe).',   /* v3184 */
      'p-boden': '<b>Schritt 5 / 5:</b> Übersicht der Auswahl, Begründung und alle Ausgaben, Kaufpreisaufteilung, BMF-Arbeitshilfe, BMF-Original, Texte für Vertrag und Berater.'
    }; /* V292-footer-hints */
    hint.innerHTML = hints[paneId] || hints['p-ak'];
  }
}

function bmfPaneNext(){
  var _cur = _currentPaneId();
  /* V300-miete-pflicht-validierung: p-bmf nur verlassen, wenn eine Mietbasis da ist.
   * Miete (bmf_miete) ODER Marktmiete (ds2_marktmiete) — sonst rechnet das
   * Ertragswertverfahren nicht (AfA-Vorschau/Hebel blieben leer). */
  if (_cur === 'p-bmf') {
    var _m  = parseDe(($('bmf_miete') || {}).value);
    var _mm = parseDe((document.getElementById('ds2_marktmiete') || {}).value);
    if (!(_m > 0) && !(_mm > 0)) {
      if (typeof toast === 'function') {
        toast('Bitte erst die Nettokaltmiete eintragen, sie wird für das Ertragswertverfahren benötigt (bei Leerstand: Marktmiete im Tab Miete).');
      }
      var _mEl = $('bmf_miete');
      if (_mEl) { _mEl.classList.add('dp-required-bmf'); _mEl.focus(); }
      return; // Navigation blockieren
    }
  }
  var idx = _BMF_PANE_ORDER.indexOf(_cur);
  var nextIdx = Math.min(idx + 1, _BMF_PANE_ORDER.length - 1);
  switchPane(_BMF_PANE_ORDER[nextIdx]);
}

function bmfPaneBack(){
  var idx = _BMF_PANE_ORDER.indexOf(_currentPaneId());
  var prevIdx = Math.max(idx - 1, 0);
  switchPane(_BMF_PANE_ORDER[prevIdx]);
}

window.bmfPaneNext = bmfPaneNext;
window.bmfPaneBack = bmfPaneBack;

// ESC schließt
// ═════════════════════════════════════════════════════════════════
// V289.2.5: Issue #7,9,10,12 — Sync, Vergleich, Übernehmen
// ═════════════════════════════════════════════════════════════════

// Issue #7: Sanierung-Visualisierung in Pane 4 aus Tab Investition
function _syncSanierungViz(){
  function _v(id){ var e = document.getElementById(id); return e ? (e.value || '') : ''; }
  var san = parseDe(_v('san'));
  var moebl = parseDe(_v('moebl'));

  // Verteilung-Selects in Tab Investition haben keine festen IDs — wir suchen sie strukturell.
  // Aus Diagnose: 2 selects, erstes hat option "5 Jahre (Standard §82b)" → Sanierung
  //               zweites hat option "15 Jahre" → Möblierung
  /* V298-san-dist-from-id: Verteilungsjahre DIREKT aus Tab-Investition-IDs lesen
   * (robust statt fragiler select-Textsuche). san_tax_years / moebl_tax_years. */
  var sanDist = 5, moeblDist = 10;
  var _sanYrsEl = document.getElementById('san_tax_years');
  if(_sanYrsEl && parseInt(_sanYrsEl.value, 10) > 0) sanDist = parseInt(_sanYrsEl.value, 10);
  var _moeblYrsEl = document.getElementById('moebl_tax_years');
  if(_moeblYrsEl && parseInt(_moeblYrsEl.value, 10) > 0) moeblDist = parseInt(_moeblYrsEl.value, 10);
  /* Fallback: strukturelle Suche, falls IDs fehlen (Abwaertskompatibilitaet) */
  if(!_sanYrsEl || !_moeblYrsEl){
    var selects = document.querySelectorAll('#s5 select, #s_invest select, select');
    for(var i = 0; i < selects.length; i++){
      var s = selects[i];
      var optsText = Array.from(s.options || []).map(function(o){ return o.text; }).join('|');
      if(!_sanYrsEl && (/§82b/i.test(optsText) || /5 Jahre.*Standard/i.test(optsText))){
        sanDist = parseInt(s.value) || 5;
      } else if(!_moeblYrsEl && /15 Jahre/i.test(optsText) && /10 Jahre/i.test(optsText) && /Möbl|Inventar|gerin/i.test(optsText)){
        moeblDist = parseInt(s.value) || 10;
      }
    }
  }

  // g15_geplant befüllen mit san
  var g15 = $('g15_geplant');
  if(g15){
    /* v2260 · das Feld heisst „Geplant (3 Jahre, netto)" - es zeigt den
       Nettobetrag, gegen den die Grenze misst (brutto steht im title). */
    g15.value = san > 0 ? fmtForInput(_bmfG15().geplantNetto, 2) : '0,00';
  }

  // Verteilung anzeigen
  setText('san_dist_view', sanDist + ' Jahre');
  setText('moebl_dist_view', moebl > 0 ? moeblDist + ' Jahre' : '— Jahre');

  if(san > 0 && sanDist > 0){
    var wkPa = san / sanDist;
    setText('san_wk_pa', fmtEur(wkPa, 0));
    setText('san_wk_calc', fmtEur(san, 0) + ' ÷ ' + sanDist + ' Jahre');
  } else {
    setText('san_wk_pa', '— €');
    setText('san_wk_calc', 'Keine Sanierung im Tab Investition');
  }

  // Trigger Cascade (g15 puffer etc)
  if(typeof updateG15 === 'function') updateG15();
}

// Issue #9: 3-Spalten-Vergleich Standard 80/20 vs BMF
function _renderVergleich(){
  function _v(id){ var e = document.getElementById(id); return e ? (e.value || '') : ''; }
  var kp = parseDe(_v('ak_kp')) || parseDe(_v('kp'));
  var bmfPct = window._lastBmfResults && window._lastBmfResults.gebaeudeanteil_prozent
    && window._lastBmfResults.gebaeudeanteil_prozent.value;
  var afaSatz = parseFloat((($('afa_satz') || {}).value || '2').replace(',', '.')) || 2;
  if(!bmfPct){ bmfPct = 88; }  // Fallback

  // Standard 80/20
  var basis80 = kp * 0.80;
  var afa80 = basis80 * afaSatz / 100;
  var save80 = afa80 * 0.4045;  // ~40,45 % Grenzsteuersatz

  // BMF
  var basisBmf = kp * bmfPct / 100;
  var afaBmf = basisBmf * afaSatz / 100;
  var saveBmf = afaBmf * 0.4045;

  // Diff
  function diff(v1, v2, unit){
    var d = v2 - v1;
    var sign = d > 0 ? '+' : '';
    var clr = d > 0 ? 'var(--green,#3FA56C)' : (d < 0 ? 'var(--red,#B8625C)' : 'var(--muted)');
    if(unit === '€'){
      return '<span style="color:' + clr + '">' + sign + new Intl.NumberFormat('de-DE',{maximumFractionDigits:0}).format(d) + ' €</span>';
    } else if(unit === '%'){
      return '<span style="color:' + clr + '">' + sign + d.toFixed(2).replace('.', ',') + ' %-Pkt.</span>';
    }
    return d.toFixed(0);
  }

  setText('cmp_pct_std', '80,00 %');
  document.getElementById('cmp_pct_bmf').textContent = bmfPct.toFixed(2).replace('.', ',') + ' %';
  document.getElementById('cmp_pct_diff').innerHTML = diff(80, bmfPct, '%');

  setText('cmp_basis_std', fmtEur(basis80, 0));
  setText('cmp_basis_bmf', fmtEur(basisBmf, 0));
  document.getElementById('cmp_basis_diff').innerHTML = diff(basis80, basisBmf, '€');

  setText('cmp_afa_std', fmtEur(afa80, 0));
  setText('cmp_afa_bmf', fmtEur(afaBmf, 0));
  document.getElementById('cmp_afa_diff').innerHTML = diff(afa80, afaBmf, '€');

  setText('cmp_save_std', fmtEur(save80, 0));
  setText('cmp_save_bmf', fmtEur(saveBmf, 0));
  document.getElementById('cmp_save_diff').innerHTML = diff(save80, saveBmf, '€');

  // Empfehlung
  var diffEur = saveBmf - save80;
  var rec = '';
  if(diffEur > 200){
    rec = '<strong style="color:var(--green,#3FA56C)">✓ Empfehlung: BMF-Berechnung anwenden.</strong> Die BMF-Aufteilung bringt dir ~' + Math.round(diffEur) + ' € mehr Steuerersparnis pro Jahr (' + Math.round(diffEur * 50) + ' € über 50 J).';
  } else if(diffEur < -200){
    rec = '<strong style="color:var(--muted)">Hinweis: Standard 80/20 wäre günstiger.</strong> BMF rechnet ~' + Math.abs(Math.round(diffEur)) + ' € weniger AfA pro Jahr, selten der Fall, prüfe deine Eingaben.';
  } else {
    rec = '<strong style="color:var(--muted)">Hinweis:</strong> Beide Methoden liegen sehr nah beieinander (~' + Math.round(Math.abs(diffEur)) + ' € Diff). Standard 80/20 ist FA-freundlicher und einfacher.';
  }
  var recEl = document.getElementById('cmp_recommendation');
  if(recEl) recEl.innerHTML = rec;

  // Issue #12: Vergleichsbalken
  var gebPctRounded = Math.round(bmfPct);
  var grundPct = 100 - gebPctRounded;
  var barGeb = document.getElementById('cmp_bar_geb');
  var barGrund = document.getElementById('cmp_bar_grund');
  if(barGeb && barGrund){
    barGeb.style.width = gebPctRounded + '%';
    barGeb.textContent = 'Gebäude ' + gebPctRounded + ' %';
    barGrund.style.width = grundPct + '%';
    barGrund.textContent = 'Boden ' + grundPct + ' %';
  }
  setText('cmp_kp_eur', fmtEur(kp, 0));
  setText('cmp_geb_eur', fmtEur(basisBmf, 0));
  setText('cmp_grund_eur', fmtEur(kp - basisBmf, 0));
}

// Issue #8: 3 Notarvertrag-Klausel-Varianten
var _currentKlauselVariant = 'konservativ';
/* v2260 · Die Klausel folgt der GEWAEHLTEN Variante - Ueberschrift, Text und
   Betraege aus derselben Wahl. Gemessen am 15.10.2026, Ravensberger Weg 38:
   bei jeder Variante stand „Kaufpreisaufteilung (Konservativ — FA-freundlich)".
   Ursache: die Pipeline waehlt amtlich/konservativ/optimiert/aggressiv, die
   Texte kannten nur konservativ/moderat/aggressiv - „amtlich" und „optimiert"
   fielen auf den Konservativ-Text zurueck, die Betraege kamen aber aus der
   gewaehlten Variante. Dazu trug „konservativ" (Boden -15 %) den Satz „anhand
   der BMF-Arbeitshilfe ermittelt", der nur fuer die amtliche Aufteilung stimmt. */
var _KLAUSEL_VARIANTEN = [
  { key: 'amtlich',     name: 'Amtlich',     zusatz: 'BMF-Arbeitshilfe' },
  { key: 'konservativ', name: 'Konservativ', zusatz: 'Boden −15 %' },
  { key: 'optimiert',   name: 'Optimiert',   zusatz: 'Boden −20 %' },
  { key: 'aggressiv',   name: 'Aggressiv',   zusatz: 'Boden −25 %' }
];
function _klauselKnoepfeAufVier(){
  /* Die Knoepfe stammen aus dem v289-Geruest (konservativ/moderat/aggressiv).
     Mit Pipeline-Ergebnis zeigen sie die vier Varianten, die es tatsaechlich gibt. */
  var hatPipeline = !!(window._v292State && window._v292State.response && window._v292State.response.phase5_varianten);
  if (!hatPipeline) return;
  var alt = document.querySelector('[data-klausel]');
  var box = alt && alt.parentNode;
  if (!box || box.dataset.v2260 === '1') return;
  box.dataset.v2260 = '1';
  box.innerHTML = _KLAUSEL_VARIANTEN.map(function(v){
    return '<button class="bmfmo-verf-btn" data-klausel="' + v.key + '" onclick="selectKlausel(\'' + v.key + '\')" type="button">'
      + v.name + ' <span style="font-size:10px;color:var(--muted);margin-left:4px">' + v.zusatz + '</span></button>';
  }).join('');
}
function selectKlausel(variant){
  if (variant === 'moderat') variant = 'optimiert';   /* v289-Name -> Pipeline-Name */
  var st = window._v292State;
  /* Ein Klick auf einen Klausel-Knopf waehlt die Variante im ganzen Fenster -
     sonst stuende der Text einer Variante neben den Betraegen einer anderen.
     _v292SelectVariant ruft selectKlausel mit demselben Namen zurueck. */
  if (st && st.response && st.response.phase5_varianten && st.response.phase5_varianten[variant]
      && st.selectedVariant !== variant && typeof window._v292SelectVariant === 'function') {
    window._v292SelectVariant(variant);
    return;
  }
  _currentKlauselVariant = variant;
  _klauselKnoepfeAufVier();
  document.querySelectorAll('[data-klausel]').forEach(function(b){
    b.classList.toggle('active', b.dataset.klausel === variant);
  });
  setText('klauselVar', variant.charAt(0).toUpperCase() + variant.slice(1));
  _renderKlauselText();
}

function _renderKlauselText(){ /* V293-E-klausel-no-pct: Prozente entfernt, nur Euro */
  function _v(id){ var e = document.getElementById(id); return e ? (e.value || '') : ''; }
  /* V293c-klausel-variant-quote: Quote der GEWAEHLTEN Variante (Pane-4) aus der Pipeline.
   * Beträge = Quote × immoKp (Kaufpreis − Inventar, Phase 6). Aenderung bei Variantenwechsel. */
  var kp = parseDe(_v('ak_kp')) || parseDe(_v('kp'));
  /* Immobilien-KP (Phase 6): Kaufpreis minus Inventar — das wird im Vertrag aufgeteilt */
  var _invSum = (parseDe(_v('inv_kueche')) || 0) + (parseDe(_v('inv_moebel')) || 0)
              + (parseDe(_v('inv_geraete')) || 0) + (parseDe(_v('inv_pv')) || 0)
              + (parseDe(_v('inv_stellplatz')) || 0) + (parseDe(_v('inv_sonst')) || 0);
  var immoKp = Math.max(0, kp - _invSum);
  /* Variante aus Pane-4-Wahl; Namens-Mapping moderat->optimiert (Backend kennt nur konserv/optim/aggr) */
  var _selVar = (window._v292State && window._v292State.selectedVariant) || _currentKlauselVariant || 'konservativ';
  if (_selVar === 'moderat') _selVar = 'optimiert';
  /* Quote bevorzugt aus Pipeline-Variante, Fallback _lastBmfResults (konservativ) */
  var _p5 = window._v292State && window._v292State.response && window._v292State.response.phase5_varianten;
  var gebPctVar;
  /* v3051 · N85: in der Vergleichstafel (bmf-bodenabschlag.js) ist auch die umgekehrte
     Ertragswertmethode waehlbar - dann traegt die Klausel deren Quote und Herleitung. */
  var _jac = (window._dpBmfTafelWahl === 'jacoby' && window._v292State && window._v292State.response
    && window._v292State.response.phase4_bmf && window._v292State.response.phase4_bmf.jacoby) || null;
  if (_jac && !_jac.verfuegbar) _jac = null;
  if (_jac) {
    gebPctVar = Number(Number(_jac.gebaeudeanteil_prozent).toFixed(2));
  } else if (_p5 && _p5[_selVar] && typeof _p5[_selVar].gebaeude_pct === 'number') {
    gebPctVar = _p5[_selVar].gebaeude_pct;
  } else {
    gebPctVar = (window._lastBmfResults && window._lastBmfResults.gebaeudeanteil_prozent
      && window._lastBmfResults.gebaeudeanteil_prozent.value) || 0;
  }
  var bmfPct = gebPctVar;  /* fuer evtl. weitere Referenzen im Funktionskoerper */
  var basisGeb = immoKp * gebPctVar / 100;
  var basisGrund = immoKp - basisGeb;

  var addr = (_v('str') + ' ' + _v('hnr')).trim() + ', ' + (_v('plz') + ' ' + _v('ort')).trim();
  var datum = new Date().toLocaleDateString('de-DE');

  function _eur(v){ return new Intl.NumberFormat('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2}).format(v) + ' €'; }
  function _pct(v){ return v.toFixed(2).replace('.', ',') + ' %'; }

  /* v2260 · Ueberschrift der abweichenden Varianten aus ihrer Definition */
  var _kv = _KLAUSEL_VARIANTEN.filter(function(v){ return v.key === _selVar; })[0];
  var _kopfAbw = _kv ? (_kv.name + ' — ' + _kv.zusatz) : 'Moderat, empfohlen';
  var texts = {
    amtlich:
      '<p><strong>Kaufpreisaufteilung (Amtlich, nach BMF-Arbeitshilfe)</strong></p>' +
      '<p>Die Vertragsparteien teilen den Gesamtkaufpreis in Höhe von <strong>' + _eur(kp) + '</strong> ' +
      'für das Objekt <em>' + (addr || '[Objektadresse]') + '</em> wie folgt auf:</p>' +
      '<ul style="margin:8px 0;padding-left:22px"><li>Auf den Grund und Boden entfallen <strong>' + _eur(basisGrund) + '</strong>.</li>' +
      '<li>Auf das Gebäude entfallen <strong>' + _eur(basisGeb) + '</strong>.</li></ul>' +
      '<p>Die Aufteilung wurde anhand der BMF-Arbeitshilfe (Stand März 2026) ermittelt und gilt vorbehaltlich abweichender Feststellung durch das Finanzamt. Sie ist Grundlage für die Absetzung für Abnutzung (AfA) nach § 7 Abs. 4 EStG.</p>',

    moderat:
      '<p><strong>Kaufpreisaufteilung (' + _kopfAbw + ')</strong></p>' +
      '<p>Die Vertragsparteien sind sich darüber einig, dass sich der vereinbarte Gesamtkaufpreis in Höhe von <strong>' + _eur(kp) + '</strong> ' +
      'für das Objekt <em>' + (addr || '[Objektadresse]') + '</em> aus folgenden Komponenten zusammensetzt:</p>' +
      '<ul style="margin:8px 0;padding-left:22px"><li>Grund und Boden: <strong>' + _eur(basisGrund) + '</strong></li>' +
      '<li>Gebäudesubstanz (abnutzbares Wirtschaftsgut): <strong>' + _eur(basisGeb) + '</strong></li></ul>' +
      '<p>Die Aufteilung berücksichtigt den nach BMF-Arbeitshilfe (Stand März 2026) ermittelten Sachwertanteil unter Beachtung von Baujahr, Wohnfläche, Bodenrichtwert und Lage. ' +
      'Die Vertragsparteien sind übereingekommen, dass diese Aufteilung der wirtschaftlichen Wertverteilung entspricht und der steuerlichen Behandlung, insbesondere der AfA-Berechnung, zugrunde gelegt wird. ' +
      'Stand: ' + datum + '.</p>'
    /* v3686 · Pruefbericht 18.11.2026 P-11: die Klausel „Aggressiv“ („rechtsverbindlich“, „verbindlicher Charakter“,
       BFH-Zitat als Anerkennungsversprechen) gehoert in keinen Kaufvertrag. Die Variante ist seit v3184
       aus der Auswahl genommen, ihr Text stand noch hier. Wird sie doch gewaehlt, gilt der neutrale Text
       der abweichenden Aufteilung (unten: texts.aggressiv = texts.moderat). */
  };

  var el = document.getElementById('klauselText');
  /* v2260 · Text aus DERSELBEN Wahl wie die Betraege (_selVar). Konservativ und
     Optimiert weichen vom amtlichen Ergebnis ab - sie tragen den Text der
     abweichenden Aufteilung mit eigener Ueberschrift, nicht den amtlichen. */
  texts.konservativ = texts.moderat;
  texts.optimiert = texts.moderat;
  texts.aggressiv = texts.moderat;   /* v3686 */
  /* Ohne Pipeline-Variante sind die Betraege die amtlichen (Rueckfall oben) -
     dann auch der amtliche Text. */
  var _textKey = (_p5 && _p5[_selVar]) ? _selVar : 'amtlich';
  if (_jac) {
    _textKey = 'jacoby';
    texts.jacoby =
      '<p><strong>Kaufpreisaufteilung (umgekehrte Ertragswertmethode nach Jacoby)</strong></p>' +
      '<p>Die Vertragsparteien sind sich darüber einig, dass sich der vereinbarte Gesamtkaufpreis in Höhe von <strong>' + _eur(kp) + '</strong> ' +
      'für das Objekt <em>' + (addr || '[Objektadresse]') + '</em> aus folgenden Komponenten zusammensetzt:</p>' +
      '<ul style="margin:8px 0;padding-left:22px"><li>Grund und Boden: <strong>' + _eur(basisGrund) + '</strong></li>' +
      '<li>Gebäude inkl. wesentlicher Gebäudeteile: <strong>' + _eur(basisGeb) + '</strong></li></ul>' +
      '<p>Die Aufteilung folgt der umgekehrten Ertragswertmethode (BFH, Urteil vom 20.09.2022, IX R 12/21): ausgehend vom Kaufpreis und dem Bodenwert ' +
      'mit einem Liegenschaftszinssatz von ' + String(_jac.lzs_pct).replace('.', ',') + ' %' + (_jac.ausschuss ? ' (' + _jac.ausschuss + ')' : '') +
      ' und einer Restnutzungsdauer von ' + _jac.rnd_jahre + ' Jahren. Die Herleitung liegt bei. ' +
      'Die Vertragsparteien sind übereingekommen, dass diese Aufteilung der wirtschaftlichen Wertverteilung entspricht und der steuerlichen Behandlung, insbesondere der AfA-Berechnung, zugrunde gelegt wird. ' +
      'Stand: ' + datum + '.</p>';
  }
  if(el) el.innerHTML = texts[_textKey] || texts.amtlich;
}

function copyKlausel_unused_v292(){
  // V289.2.5: hier durch Mockup-Original (Z.1051) ersetzt — bessere Animation
  console.warn('Call to copyKlausel_unused, using Mockup-Original');
}

// Issue #10: Übernehmen schreibt Gebäudeanteil + AfA-Satz in AfA-Konfig-Card
//             + AUTO-Badge + Tooltip
function _applyBmfToAfaConfig(){
  var bmfPct = window._lastBmfResults && window._lastBmfResults.gebaeudeanteil_prozent
    && window._lastBmfResults.gebaeudeanteil_prozent.value;
  if(!bmfPct){ return false; }

  // Gebäudeanteil in #geb_ant überschreiben
  var gebEl = document.getElementById('geb_ant');
  if(gebEl){
    gebEl.value = bmfPct.toFixed(0);
    gebEl.classList.add('from-bmf');
    gebEl.setAttribute('title', 'Aus BMF-Berechnung übernommen · ' + bmfPct.toFixed(2) + ' %');
    gebEl.style.borderColor = 'var(--gold)';
    gebEl.style.background = 'var(--gold-bg)';

    // Auto-Badge ins Label hängen
    var lbl = gebEl.closest('.f') && gebEl.closest('.f').querySelector('label');
    if(lbl && !lbl.querySelector('.bmf-auto-badge')){
      var badge = document.createElement('span');
      badge.className = 'auto bmf-auto-badge';
      badge.title = 'Aus BMF-Berechnung übernommen';
      badge.style.cssText = 'margin-left:8px;font-size:9.5px;padding:2px 6px;background:var(--gold-bg);border:1px solid var(--gold);color:var(--gold-d);border-radius:99px;font-weight:600;letter-spacing:.05em';
      badge.textContent = '🤖 BMF';
      lbl.appendChild(badge);
    }
  }

  // AfA-Satz NICHT überschreiben — der bleibt gesetzlich (2,0 / 3,0 %)
  // Wir triggern aber calc() damit die Anzeige neu berechnet wird
  if(typeof window.calc === 'function') window.calc();

  return true;
}


// V289.2.5: ESC-Listener (Sicherheit — falls Mockup-Listener nicht greift)
document.addEventListener('keydown', function(e){
  if(e.key === 'Escape'){
    var ov = document.getElementById('bmfOverlay');
    if(ov && ov.classList.contains('open')) closeBMFModal();
  }
});

/* V292.1-auth-export: Export _authHeaders + _token für V292-Modul */
try {
  if (typeof _authHeaders === 'function') window.__bmfAuthHeaders = _authHeaders;
  if (typeof _token === 'function') window.__bmfToken = _token;
} catch(e) { console.warn('[bmf-modal] V292.1 auth-export:', e); }

/* V292.2-export-syncSan: Export für V292-Modul */
try {
  if (typeof _syncSanierungViz === 'function') window._syncSanierungViz = _syncSanierungViz;
  if (typeof updateG15 === 'function') window.__updateG15 = updateG15;
  if (typeof _renderKlauselText === 'function') window.__renderKlauselText = _renderKlauselText;
} catch(e) { console.warn('[bmf-modal] V292.2 sync-export:', e); }

/* V292.3-v289-bugfixes: Globaler Helper fmtForInput
 * V289 _syncSanierungViz nutzt fmtForInput aber Funktion war nie definiert.
 * Definition: wie fmtEur, aber ohne €-Symbol (für Input-Feld-Anzeige).
 */
if (typeof window.fmtForInput !== 'function') {
  window.fmtForInput = function(v, decimals){
    if (decimals == null) decimals = 2;
    if (typeof v !== 'number' || !isFinite(v)) return '0,00';
    return new Intl.NumberFormat('de-DE', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    }).format(v);
  };
}

/* V292.6.2-defensive-parsede:
 * Hartnäckiger Bug in _varianten Z.666 und ähnlichen Stellen:
 *   parseDe($('xxx').value) crasht wenn $('xxx') === null.
 * 
 * Statt jede einzelne Stelle defensive zu patchen, wrappen wir parseDe:
 * Wenn der Input null/undefined ist (was passiert wenn .value auf null gerufen wird,
 * weil $('xxx').value vorher schon crasht), fängt der globale Error-Handler ab.
 * 
 * Bessere Lösung: Override $() damit es bei missing Element ein
 * Pseudo-Object {value: ''} liefert — dann ist .value sicher.
 */
(function(){
  if (typeof $ === 'function' && !window.__v292_6_2_dollar_patched) {
    var _origDollar = $;
    window.$ = function(id) {
      var el = _origDollar(id);
      if (el) return el;
      /* Fallback: Pseudo-Element mit leerem value + harmlosen Methoden */
      return {
        value: '',
        textContent: '',
        innerHTML: '',
        style: {},
        classList: { add: function(){}, remove: function(){}, toggle: function(){}, contains: function(){return false;} },
        dataset: {},
        addEventListener: function(){},
        removeEventListener: function(){},
        dispatchEvent: function(){return false;},
        appendChild: function(){},
        getAttribute: function(){return null;},
        setAttribute: function(){},
        closest: function(){return null;},
        querySelector: function(){return null;},
        querySelectorAll: function(){return [];}
      };
    };
    window.__v292_6_2_dollar_patched = true;
    console.log('[v292.6.2] $ defensive wrapper installed, null-checks no longer crash');
  }
})();


/* V303-miete-toggle-fn: Miete-Auto-Umschalter (Checkbox bmf_miete_auto). */
function bmfMieteToggle(){
  var cb = document.getElementById('bmf_miete_auto');
  var el = document.getElementById('bmf_miete');
  var warn = document.getElementById('bmf_miete_warn');
  if(!cb || !el) return;
  if(cb.checked){
    // Auto: Wert aus nkm, readonly, Warnung aus
    var nkm = _bmfRohertragMonat().summe;   /* v5740: inkl. Stellplätze */
    el.value = nkm > 0 ? nkm.toString().replace('.', ',') : '';
    el.setAttribute('readonly','');
    el.setAttribute('data-auto','');
    el.classList.remove('dp-required-bmf');
    if(warn) warn.style.display = 'none';
  } else {
    // Manuell: editierbar, weiss, Warnung an
    el.removeAttribute('readonly');
    el.removeAttribute('data-auto');
    if(warn) warn.style.display = '';
    el.focus();
  }
  // Neuberechnung triggern
  if(typeof _maybeAutoTriggerBmf === 'function') setTimeout(_maybeAutoTriggerBmf, 50);
}
window.bmfMieteToggle = bmfMieteToggle;
