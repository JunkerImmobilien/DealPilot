/* v5320e3 · Begriff Erbbaurecht als Tooltip (Marcel 30.11.2026) */
var ERB_TIP = "Erbbaurecht, umgangssprachlich Erbpacht. Das Grundstück gehört einem anderen, gezahlt wird ein jährlicher Erbbauzins.";
/* W40-pdf-svg: Whitelabel-Farbe als Hex zur Laufzeit. Ein Hex ist ueberall
   gueltig — in SVG-Praesentationsattributen, in CSS, in Leaflet. var() ist es
   nicht. Genau daran ist W36 hier gescheitert. */
if (!window._wlc) {
  window._wlc = function (h) {
    try {
      var v = getComputedStyle(document.documentElement).getPropertyValue('--wl-' + h.slice(1).toLowerCase());
      v = (v || '').trim();
      if (/^#[0-9a-f]{6}$/i.test(v)) return v;
    } catch (e) {}
    return h;
  };
}
if (!window._wlrgbaH) {
  window._wlrgbaH = function (h, a) {
    var c = window._wlc(h);
    return 'rgba(' + parseInt(c.substr(1, 2), 16) + ',' + parseInt(c.substr(3, 2), 16) + ',' + parseInt(c.substr(5, 2), 16) + ',' + a + ')';
  };
}
/* W40-pdf-svg: jsPDF kennt kein CSS — dort stehen RGB-Tripel. Im Hauptdokument
   liefert pdf.js seine Palette (W1) und _dpPdfSetAccent() mutiert C.GOLD in
   place. Im Marktbericht-iframe gibt es pdf.js nicht — dort faellt die Funktion
   auf --wl-c9a84c zurueck, das die Bruecke aus W36 setzt.
   Ohne Whitelabel: [201,168,76], also unveraendert. */
if (!window._pdfGold) {
  window._pdfGold = function () {
    try {
      var c = window._dpPdfColors;
      if (c && c.GOLD && c.GOLD.length === 3) return [c.GOLD[0], c.GOLD[1], c.GOLD[2]];
    } catch (e) {}
    try {
      var v = (getComputedStyle(document.documentElement).getPropertyValue('--wl-c9a84c') || '').trim();
      if (/^#[0-9a-f]{6}$/i.test(v)) {
        return [parseInt(v.substr(1, 2), 16), parseInt(v.substr(3, 2), 16), parseInt(v.substr(5, 2), 16)];
      }
    } catch (e) {}
    return [201, 168, 76];
  };
}
/* W36-wl-token: Whitelabel-Farbe zur Laufzeit.
   Canvas und SVG-Praesentationsattribute verstehen kein var().
   _wlrgbaH(hex, alpha) ist neu: die Partikel brauchen auch var(--wl-e8c766, #E8C766) als rgba,
   nicht nur das Basisgold. Eigener Guard, damit es sich neben dem schon
   ausgelieferten _wlrgba(alpha) installiert. */
if (!window._wlc) {
  window._wlc = function (h) {
    try {
      var v = getComputedStyle(document.documentElement).getPropertyValue('--wl-' + h.slice(1).toLowerCase());
      v = (v || '').trim();
      if (/^#[0-9a-f]{6}$/i.test(v)) return v;
    } catch (e) {}
    return h;
  };
}
if (!window._wlrgbaH) {
  window._wlrgbaH = function (h, a) {
    var c = window._wlc(h);
    return 'rgba(' + parseInt(c.substr(1, 2), 16) + ',' + parseInt(c.substr(3, 2), 16) + ',' + parseInt(c.substr(5, 2), 16) + ',' + a + ')';
  };
}
// app.js — Dashboard-Logik (Vanilla JS, kein Build-Step; passt zu DealPilot).
const API = '/api/v1/marktbericht';

/* v945-scroll
 * ──────────────────────────────────────────────────────────────────────────
 * window.scrollTo() ist hier ZWEIMAL wirkungslos:
 *   1. `window` ist das iframe-Dokument. marktbericht-view.js:93 setzt
 *      fr.style.height auf die volle Inhaltshoehe -> das iframe hat gar keine
 *      Scrollleiste, scrollTop bleibt 0.
 *   2. Selbst im Elterndokument wuerde es nichts tun: html/body haben dort
 *      overflow:hidden. Der echte Scroll-Container ist .main-col (V236).
 * Deshalb reden wir mit der Elternseite — same-origin, direkter Aufruf;
 * postMessage als zweites Netz (Muster: 'mbv-close', app.js unten).
 * Standalone (ohne iframe) bleibt window.scrollTo als letzter Rueckfall.
 */
function _mbScrollTop() {
  try {
    if (window.parent && window.parent !== window && typeof window.parent._v236ScrollTop === 'function') {
      window.parent._v236ScrollTop();
      return;
    }
  } catch (e) {}
  try { if (window.parent && window.parent !== window) { parent.postMessage({ type: 'mbv-scrolltop' }, '*'); return; } } catch (e) {}
  try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) {}
}
let map, marker, compLayer, chart;

const $ = (id) => document.getElementById(id);
const fmt = (n, s = '') => (n == null || isNaN(n) ? '–' : new Intl.NumberFormat('de-DE').format(n) + s);
/* v2162 · Die Zensus-Zeilen an EINER Stelle - Web-Karten und PDF lesen
   dieselbe Liste. Bis v2161 standen drei Kreiswerte ohne das Wort "Kreis"
   da; seit der Datenbank gibt es die Gemeinde und die Werte passend zu
   Baujahr und Groesse. Kein Treffer heisst kein Wert: fehlt die Gemeinde
   (gesperrt oder PLZ nicht eindeutig), steht nur der Kreis da. */
function _zensusZeilen(z) {
  if (!z || !z.available) return [];
  const de = (n, dec) => new Intl.NumberFormat('de-DE', { minimumFractionDigits: dec, maximumFractionDigits: dec }).format(n);
  const out = [];
  const g = z.gemeinde, k = z.kreis;
  const kn = (k && k.name) || z.kreis_name || 'Kreis';
  /* v3043 · Mieten fortgeschrieben (Index der Nettokaltmieten zum Stichtag, ReportOrchestrator);
     Leerstand und Eigentümerquote bleiben beim 15.05.2022 - für sie gibt es keine Fortschreibung. */
  const _zFort = z.fortschreibung && z.fortschreibung.faktor > 0 ? z.fortschreibung : null;
  const _zBez = _zFort ? String(_zFort.bezug || '').replace(/^(d{4})-(d{2}).*/, '$2/$1') : '';
  const _zM = (qm) => de(_zFort ? qm * _zFort.faktor : qm, 2) + ' €/m²';
  const _zQ = (zus) => '(' + (zus ? zus + ', ' : '') + 'Zensus 2022' + (_zFort ? ', fortgeschrieben auf ' + _zBez : '') + ')';
  if (g && g.nettokaltmiete_qm != null) out.push(['Ø Nettokaltmiete Gemeinde ' + g.name + ' ' + _zQ(''), _zM(g.nettokaltmiete_qm)]);
  /* kreisfreie Stadt: Gemeinde = Kreis -> nur eine Zeile */
  if (z.nettokaltmiete_qm != null && !(g && g.name === kn && g.nettokaltmiete_qm === z.nettokaltmiete_qm))
    out.push(['Ø Nettokaltmiete Kreis ' + kn + ' ' + _zQ(''), _zM(z.nettokaltmiete_qm)]);
  for (const [feld, wort] of [['miete_baujahr', 'Baujahr'], ['miete_flaeche', 'Größe']]) {
    const a = g && g[feld] && g[feld].wert != null ? [g[feld], 'Gemeinde'] : (k && k[feld] && k[feld].wert != null ? [k[feld], 'Kreis'] : null);
    if (a) out.push(['Ø Nettokaltmiete ' + wort + ' ' + a[0].klasse + ' ' + _zQ(a[1]), _zM(a[0].wert)]);
  }
  const lb = g && g.leerstandsquote != null ? [g, 'Gemeinde'] : [k || z, 'Kreis'];
  if (lb[0].leerstandsquote != null) out.push(['Leerstandsquote ' + lb[1] + ' (Zensus 2022)', de(lb[0].leerstandsquote, 1) + ' %']);
  if (lb[0].leerstandsquote_marktaktiv != null) out.push(['davon marktaktiv, Geschosswohnungen (' + lb[1] + ')', de(lb[0].leerstandsquote_marktaktiv, 1) + ' %']);
  const lang = lb[0].leerstandsdauer && lb[0].leerstandsdauer.find((x) => /12 Monaten/.test(x.text));
  if (lang && lang.anteil_pct != null) out.push(['Leere Wohnungen seit über 12 Monaten (' + lb[1] + ')', de(lang.anteil_pct, 1) + ' %']);
  if (z.eigentuemerquote != null) out.push(['Eigentümerquote Kreis (Zensus 2022)', de(z.eigentuemerquote, 1) + ' %']);
  return out;
}

// Health
fetch(API + '/health').then(r => r.json()).then(h => {
  $('healthPill').textContent = h.db ? 'Bereit' : 'Eingeschränkt'; /* v564-chips-progress */
  renderChips(h);
}).catch(() => { $('healthPill').textContent = 'Backend nicht erreichbar'; });

function renderChips(h) {
  /* v564-chips-progress: Anbieter-Chips bewusst ausgeblendet (keine Quellen-Offenlegung). */
  var el = $('srcChips'); if (el) el.innerHTML = '';
}

$('goBtn').addEventListener('click', generate);
// Replay: gespeicherten Bericht laden (keine API-Kosten) – fürs Weiterentwickeln/Designen.
$('replayBtn').addEventListener('click', async () => {
  const btn = $('replayBtn');
  $('errBox').classList.add('hide');
  btn.disabled = true; btn.textContent = '↺ lade…';
  try {
    const res = await fetch(API + '/reports/replay');
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Kein gespeicherter Bericht');
    render(data);
  } catch (err) {
    $('errBox').textContent = '✗ ' + err.message; $('errBox').classList.remove('hide');
  } finally {
    btn.disabled = false; btn.textContent = '↺ Letzten Bericht laden (gratis, Demo)';
  }
});

/* v942-mbrep
 * ──────────────────────────────────────────────────────────────────────────
 * EINE Quelle fuer den Objektbezug. Bis v941 gab es zwei, die nichts
 * voneinander wussten: app.js las nur ?ref aus der URL, mb-objektwahl.js warf
 * die gewaehlte id weg. Ergebnis: ueber das Dropdown erzeugte Berichte hatten
 * gar keinen Objektbezug.
 */
/* v951-checkup
 * ──────────────────────────────────────────────────────────────────────────
 * Plausibilitaet der Eingaben. Die Leiste "Genauigkeit" (app.js:2584) zaehlt
 * bereits, was FEHLT — hier geht es darum, ob das Vorhandene zueinander passt.
 *
 * Real auf Prod: Kaltmiete 1.800 EUR auf 100 m² = 18,00 EUR/m², Marktmiete laut
 * Bericht 6,86 EUR/m². Faktor 2,6. Der Bericht wurde klaglos erzeugt — 5 L fuer
 * eine Zahl, die vermutlich ein Tippfehler war.
 *
 * Die Grenzen sind bewusst WEIT. Ein Checkup, der bei jedem zweiten Objekt
 * anschlaegt, wird weggeklickt und ist damit schlechter als keiner. Er soll das
 * Grobe fangen: vertauschte Felder, Tippfehler, Warmmiete statt Kaltmiete.
 * Nichts blockiert — der Nutzer entscheidet, er sieht nur was er tut.
 */
function _mbCheckup() {
  var n = function (id) { var e = $(id); if (!e) return null; var v = parseFloat(String(e.value).replace(/\./g, '').replace(',', '.')); return isFinite(v) && v > 0 ? v : null; };
  var s = function (id) { var e = $(id); return e ? String(e.value || '').trim() : ''; };
  var W = [], jetzt = new Date().getFullYear();

  var wfl = n('area'), bj = n('year'), zi = n('rooms'), kp = n('price'), miete = n('rent');
  var mod = n('modyear'), plot = n('plot'), etage = $('floor') ? parseFloat($('floor').value) : null;
  var pt = s('ptype');
  var istHaus = /EFH|DHH|RH|MFH|ZFH/i.test(pt);

  if (bj && (bj < 1700 || bj > jetzt + 2))
    W.push('Baujahr ' + bj + ' — bitte prüfen.');
  if (bj && mod && mod < bj)
    W.push('Modernisierung ' + mod + ' liegt vor dem Baujahr ' + bj + '.');
  if (mod && mod > jetzt + 1)
    W.push('Modernisierungsjahr ' + mod + ' liegt in der Zukunft.');
  if (wfl && (wfl < 15 || wfl > 600))
    W.push('Wohnfläche ' + wfl + ' m² — bitte prüfen.');
  if (wfl && zi) {
    var qz = wfl / zi;
    if (qz < 10) W.push('Nur ' + qz.toFixed(0) + ' m² je Zimmer (' + wfl + ' m² auf ' + zi + ' Zimmer) — bitte prüfen.');
    if (qz > 80) W.push(qz.toFixed(0) + ' m² je Zimmer (' + wfl + ' m² auf ' + zi + ' Zimmer) — bitte prüfen.');
  }
  if (wfl && miete) {
    var qm = miete / wfl;
    if (qm < 2) W.push('Kaltmiete ' + qm.toFixed(2).replace('.', ',') + ' €/m² — ungewöhnlich niedrig. Ist das die Monatsmiete?');
    if (qm > 30) W.push('Kaltmiete ' + qm.toFixed(2).replace('.', ',') + ' €/m² — ungewöhnlich hoch. Warmmiete oder Jahresmiete eingetragen?');
  }
  if (wfl && kp) {
    var qk = kp / wfl;
    if (qk < 300) W.push('Kaufpreis ' + Math.round(qk).toLocaleString('de-DE') + ' €/m² — ungewöhnlich niedrig.');
    if (qk > 20000) W.push('Kaufpreis ' + Math.round(qk).toLocaleString('de-DE') + ' €/m² — ungewöhnlich hoch.');
  }
  if (kp && miete) {
    var fak = kp / (miete * 12);
    if (fak < 8) W.push('Kaufpreisfaktor ' + fak.toFixed(1).replace('.', ',') + ' — sehr niedrig. Kaufpreis und Miete vertauscht?');
    if (fak > 60) W.push('Kaufpreisfaktor ' + fak.toFixed(1).replace('.', ',') + ' — sehr hoch. Ist die Miete monatlich?');
  }
  if (!istHaus && plot)
    W.push('Grundstücksfläche bei einer Wohnung. Sie fließt nur bei Häusern in die Bewertung ein.');
  if (istHaus && plot && wfl && plot < wfl * 0.5)
    W.push('Grundstück (' + plot + ' m²) kleiner als die halbe Wohnfläche (' + wfl + ' m²) — bitte prüfen.');
  if (istHaus && etage > 0)
    W.push('Etage bei einem Haus angegeben — wird ignoriert.');
  if (etage > 30)
    W.push('Etage ' + etage + ' — bitte prüfen.');

  return W;
}

function _mbRef() {
  if (window._mbwRef) return String(window._mbwRef);
  try { return new URLSearchParams(location.search).get('ref') || null; } catch (e) { return null; }
}

/* ═══ v1187 · Kaufangebot statt Sackgasse ══════════════════════════════
   Wird gerufen, wenn der Server mit 402 antwortet: die faellige
   Bewertungsart ist aufgebraucht. Der Nutzer soll genau die eine
   nachkaufen koennen, die ihm fehlt — Marcels Vorgabe aus v1176: „der
   Knopf, an dem gerade eine Bewertung fehlt, verkauft genau diese eine."

   DIE PREISE KOMMEN AUS `/credits/bewertungen`, also aus Stripe. Diese
   Seite laedt `config.js` nicht, und ein zweiter Satz Preise im Quelltext
   waere die fuenfte Kopie derselben Zahlen. Ist der Katalog nicht
   erreichbar, wird ohne Betrag angeboten — ein Kauf ohne Preisangabe ist
   besser als eine Sackgasse, und der Betrag steht im Stripe-Fenster
   ohnehin noch einmal. */
var _ART_NAME = {
  mpi:      'Marktpreisindikation',
  mpi_plus: 'erweiterte Marktpreisindikation',
  wev:      'Wertermittlung nach ImmoWertV'
};

function _euroText(cent) {
  if (typeof cent !== 'number' || !isFinite(cent)) return '';
  return (cent / 100).toFixed(2).replace('.', ',') + ' €';
}

async function _zeigeKaufAngebot(d) {
  var art  = (d && d.art) || '';
  var name = _ART_NAME[art] || 'Bewertung';
  var box  = $('errBox');
  if (!box) return;

  var preis = '';
  try {
    var kr = await fetch('/api/v1/credits/bewertungen', { headers: _mbAuth() });
    if (kr.ok) {
      var kat = await kr.json();
      var e = kat && kat.katalog && kat.katalog[art];
      if (e) preis = _euroText(e.amount_cents);
    }
  } catch (e) { /* ohne Betrag anbieten, siehe oben */ }

  box.innerHTML =
    '<div style="font-weight:600;margin-bottom:6px;">' +
      '⚠ Keine ' + name + ' mehr frei.' +
    '</div>' +
    '<div style="font-size:13px;line-height:1.5;margin-bottom:10px;">' +
      'Dein Monatskontingent für diese Bewertungsart ist aufgebraucht. ' +
      'Du kannst genau diese eine nachkaufen — sie verfällt nicht.' +
    '</div>' +
    '<button type="button" id="mbKaufBtn" data-art="' + art + '" ' +
      'style="cursor:pointer;border:0;border-radius:9px;padding:10px 16px;font-weight:700;' +
      'background:linear-gradient(110deg,var(--wl-e8cc7a,#E8CC7A),var(--wl-c9a84c,#C9A84C) 55%,var(--wl-b8932f,#b8932f));color:#221a06;">' +
      'Eine ' + name + ' kaufen' + (preis ? ' · ' + preis : '') +
    '</button>' +
    '<div style="font-size:11.5px;opacity:.75;margin-top:8px;">' +
      'Günstiger im Paket: im Cockpit unter „Plan“.' +
    '</div>';
  box.classList.remove('hide');

  var btn = document.getElementById('mbKaufBtn');
  if (btn) btn.addEventListener('click', function () { _kaufeEinzeln(art, btn); });
}

async function _kaufeEinzeln(art, btn) {
  var alt = btn ? btn.textContent : '';
  if (btn) { btn.disabled = true; btn.textContent = 'Wird gestartet…'; }
  try {
    var r = await fetch('/api/v1/credits/checkout', {
      method: 'POST',
      headers: Object.assign({ 'Content-Type': 'application/json' }, _mbAuth()),
      body: JSON.stringify({ pack_id: art })
    });
    var d = null;
    try { d = await r.json(); } catch (e) {}
    if (r.ok && d && d.url) {
      /* Diese Seite laeuft in der Haupt-App im iframe. Eine Weiterleitung
         auf `window.location` wuerde Stripe IN den Rahmen laden — dort
         verweigert Stripe die Anzeige. Also immer das oberste Fenster. */
      try { (window.top || window).location.href = d.url; }
      catch (e) { window.location.href = d.url; }
      return;
    }
    if (btn) { btn.disabled = false; btn.textContent = alt; }
    var msg = (d && (d.message || d.error)) || 'Kauf konnte nicht gestartet werden';
    if (r.status === 403) msg = 'Bewertungen können ab dem Starter-Plan dazugekauft werden.';
    alert(msg);
  } catch (e) {
    if (btn) { btn.disabled = false; btn.textContent = alt; }
    alert('Netzwerkfehler: ' + e.message);
  }
}

async function generate() {
  /* ── v1202 · Die gewaehlte Tiefe muss vollstaendig sein ──────────────────
     Loest die ETW-Sonderregel aus v1201 ab, die nur den Miteigentumsanteil
     kannte. Seit die Stufe wieder GEWAEHLT wird (v1202), gilt allgemein:
     wer Stufe N bestellt, muss die Angaben der Stufen 1..N beisammen haben.
     Der Miteigentumsanteil ist darin nur einer von mehreren — bei einer ETW
     steht er seit v1201 in bedarf1().

     Marcels Vorgabe dahinter, woertlich: „der Miteigentumsanteil muss
     ausgefuellt werden als Pflichtwert, sonst kann man es nicht ausfuehren."
     Das gilt jetzt fuer jede Pflichtangabe der gewaehlten Tiefe.

     WELCHE das sind, weiss mb-stufen.js und niemand sonst — `offenFuer()`
     gibt sie heraus. Hier steht bewusst KEINE eigene Liste; das waere die
     Doppelliste, an der der Marktbericht schon sechsmal gescheitert ist.

     KEIN alert(). Ein natives Fenster blockiert den ganzen Renderer — die
     Meldung geht in `errBox`, dieselbe Flaeche wie das v1187-Kaufangebot. */
  try {
    var _st = window.DealPilotMbStufen;
    var _offen = (_st && typeof _st.offenFuer === 'function') ? _st.offenFuer() : null;
    if (_offen && _offen.length) {
      var _tiefe = (_st && typeof _st.gewaehlt === 'function') ? _st.gewaehlt() : null;
      var _name = { 1: 'Marktpreisindikation', 2: 'Erweiterte Marktpreisindikation',
                    3: 'Wertermittlung nach ImmoWertV' }[_tiefe] || 'die gewählte Tiefe';
      var _box = document.getElementById('errBox');
      if (_box) {
        _box.innerHTML =
          '<div style="font-weight:600;margin-bottom:6px;">⚠ Angaben fehlen für '
            + _name + '</div>'
          + '<div style="font-size:13px;line-height:1.55;">'
          + 'Es fehlt noch: <b>' + _offen.join(', ') + '</b>.<br><br>'
          + 'Die fehlenden Felder sind im Formular gold markiert. Du kannst auch eine '
          + 'geringere Tiefe wählen. Dann werden weniger Angaben gebraucht.'
          + '</div>';
        _box.classList.remove('hide');
        try { _box.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
      }
      /* Ins erste fehlende Feld springen, damit der Weg kurz ist. */
      try {
        var _erstes = document.querySelector('.mbst-fehltfeld input, .mbst-fehltfeld select, .mbst-fehltfeld-solo');
        if (_erstes) { _erstes.scrollIntoView({ behavior: 'smooth', block: 'center' }); _erstes.focus(); }
      } catch (e) {}
      return;
    }
  } catch (e) { /* im Zweifel nicht blockieren */ }

  /* v951-checkup: Der Kostenhinweis war schon da — die Pruefung kommt hinein,
   * nicht daneben. Zwei Dialoge hintereinander klickt niemand, er klickt sie weg.
   * Sind die Zahlen sauber, bleibt der Dialog exakt wie vorher. */
  var _w = [];
  try { _w = _mbCheckup(); } catch (e) { try { console.warn('[v951] Checkup:', e.message); } catch (x) {} }
  /* v1125-stufenpreis: Der Dialog nannte FEST "5 L" — bei Stufe 1 zu viel,
     bei Stufe 3 zu wenig (12 L). Seit v1125 bucht das Backend drei echte
     Preise; hier steht jetzt derselbe Wert, der dort berechnet wird.
     Die Ermaessigung beim Vertiefen kennt nur der Server (die bezahlte
     Stufe kommt aus dem Kerosin-Log, nie aus dem Browser) — deshalb wird
     sie als Moeglichkeit genannt, nicht als Zahl behauptet. */
  /* v1187: Der Dialog nannte „5 L Kerosin". Die Waehrung gibt es seit
     v1183 nicht mehr, und seit dem Prod-Rollout vom 31.08. stand hier das
     Einzige, was dem Kunden noch Liter versprach — ausgerechnet im
     Kostenhinweis, den er bestaetigen muss.

     ZWEITER FEHLER IM SELBEN TEXT, und der war teurer: „wird nur die
     Differenz abgebucht" stimmt nicht mehr. GEMESSEN in
     routes/marktbericht.js:100 — `_faelligeStufe()` gibt entweder 0
     zurueck (schon bezahlt, kostet nichts) oder die VOLLE Stufe. Eine
     Differenz gibt es nicht mehr; wer von Stufe 1 auf 3 vertieft, zahlt
     eine ganze Wertermittlung. Ein Preisversprechen, das der Server nicht
     einloest, gehoert sofort weg. */
  var _STUFENNAME = {
    1: '1 Marktpreisindikation',
    2: '1 erweiterte Marktpreisindikation',
    3: '1 Wertermittlung nach ImmoWertV'
  };
  var _st = 2;
  try { _st = parseInt(window.Wertermittlung.payload().wert_stufe, 10) || 2; } catch (e) {}
  if (!(_st >= 1 && _st <= 3)) _st = 2;
  var _msg = 'Marktbericht jetzt erstellen?\n\nKosten: ' + _STUFENNAME[_st]
           + ' – nur wenn ein Marktwert ermittelt wird. Liegen keine '
           + 'Marktdaten vor, wird nichts abgebucht.'
           + '\n\nWurde für dieses Objekt schon dieselbe oder eine höhere '
           + 'Stufe erstellt, kostet der Bericht nichts.';
  if (_w.length) {
    _msg = '\u26a0 ' + _w.length + (_w.length === 1 ? ' Angabe sieht' : ' Angaben sehen') + ' ungew\u00f6hnlich aus:\n\n'
         + _w.map(function (x, i) { return (i + 1) + '. ' + x; }).join('\n')
         + '\n\n\u2014\n\n' + _msg
         + '\n\nDer Bericht rechnet mit dem, was hier steht.';
  }
  /* v647-cost: Kostenhinweis vor dem kostenpflichtigen Abruf */
  if (!window.confirm(_msg)) return; /* v654-cost-text */
  _mbScrollTop(); /* v945-scroll: war ein No-Op im iframe (v569-appbeh) */
  const btn = $('goBtn');
  $('errBox').classList.add('hide');
  const _sig = $('loadSignal'); if (_sig) _sig.classList.add('hide');
  btn.style.boxShadow = '';
  btn.disabled = true;
  btn.innerHTML = '<span class="spin"></span> erstelle…';

  const body = {
    /* v1211-plausi · DIE WARNUNG MUSS MIT.
     * Gemessen am Bericht 83 (03.09.2026): _mbCheckup() erkannte "Kaltmiete
     * 1,00 EUR/m2 — ungewoehnlich niedrig", zeigte es im Dialog — und danach
     * war der Befund weg. Das Modell bekam monthly_net_rent: 100 ohne jeden
     * Vorbehalt und schrieb daraus: "mit einem geschaetzten Wert von 195.000
     * Euro, was bei einer monatlichen Kaltmiete von 100 Euro eine
     * ueberschaubare Nettojahresrendite ermoeglicht". 0,6 % brutto, als
     * Bewertung ausgegeben.
     * Die Pruefung war da, sie hat funktioniert, und niemand hat ihr zugehoert.
     * `undefined` statt `[]`, damit ein sauberer Datensatz den Payload nicht
     * mit einem leeren Feld belastet. */
    plausibilitaet: (Array.isArray(_w) && _w.length) ? _w : undefined,
    external_ref: (function(){ return _mbRef() || undefined; })(), /* v942-mbrep: Dropdown schlaegt URL */
    object_label: (function(){ return window._mbwLabel || undefined; })(),
    address: $('address').value,
    property_type: $('ptype').value,
    usage_type: $('usage').value,
    living_area: parseFloat($('area').value) || null,
    rooms: parseFloat($('rooms').value) || null,
    build_year: parseInt($('year').value) || null,
    floor: parseInt($('floor').value),
    condition: $('cond').value,
    quality: $('quality') ? $('quality').value : null,
    modernization: $('modern') ? $('modern').value : null,
    modernization_year: $('modyear') ? (parseInt($('modyear').value) || null) : null,
    energy_class: $('energy').value,
    bathrooms: $('baths') ? (parseFloat($('baths').value) || null) : null,
    balcony_area: $('balcony') ? (parseFloat($('balcony').value) || null) : null,
    garden_area: $('garden') ? (parseFloat($('garden').value) || null) : null,
    plot_area: $('plot') ? (parseFloat($('plot').value) || null) : null,
    /* WUI10-2 · Wertermittlung. Die Felder erzeugt wertermittlung.js dynamisch je
       gewaehlter Stufe; alle Zugriffe sind deshalb null-sicher. */
    ...(window.Wertermittlung ? window.Wertermittlung.payload() : {}),
    /* WBRW-1 · Manueller Bodenrichtwert. Der Orchestrator liest
       land_value_manual seit jeher — nur gefragt hat ihn niemand. */
    land_value_manual: $('brwManuell') ? (parseFloat($('brwManuell').value) || null) : null,
    land_value_stichtag: $('brwStichtag') ? ($('brwStichtag').value || null) : null,
    units: $('units') ? (parseInt($('units').value, 10) || null) : null,
    elevator: $('elevator') ? $('elevator').checked : false,
    garages: $('garages') ? (parseFloat($('garages').value) || null) : null,
    outdoor_parking: $('outdoor') ? (parseFloat($('outdoor').value) || null) : null,
    purchase_price: parseFloat($('price').value) || null,
    monthly_net_rent: parseFloat($('rent').value) || null,
    fast: $('fastMode') ? $('fastMode').checked : false,
    /* v736-mb-eq: 8 Ausstattungsfelder -> Keys wie DealPilotObjectMapper (v727) */
    heating: $('eq_heating') ? ($('eq_heating').value || null) : null,
    windows: $('eq_windows') ? ($('eq_windows').value || null) : null,
    floor_covering: $('eq_floor') ? ($('eq_floor').value || null) : null,
    bath: $('eq_bath') ? ($('eq_bath').value || null) : null,
    guest_wc: $('eq_guest_wc') ? ($('eq_guest_wc').value || null) : null,
    store_room: $('eq_store_room') ? ($('eq_store_room').value || null) : null,
    exterior_walls: $('eq_walls') ? ($('eq_walls').value || null) : null,
    roof: $('eq_roof') ? ($('eq_roof').value || null) : null,
  };

  const prog = $('genProgress');
  const steps = [];
  const pushStep = (msg) => {
    steps.push(msg);
    if (!prog) return;
    prog.classList.remove('hide');
    var bar = document.getElementById('genProgBar');
    if (bar) { /* v570-prog: sanfte, monotone Kurve (kein Sprung) */
      var _frac = steps.length / EXPECTED_STEPS;
      var _pct = Math.round((1 - Math.pow(1 - Math.min(1, _frac), 1.7)) * 92) + 4;
      var _cur = parseFloat(bar.style.width) || 0;
      bar.style.width = Math.max(_cur, Math.min(96, _pct)) + '%'; }
    var stepsBox = document.getElementById('genProgSteps') || prog;
    stepsBox.innerHTML = steps.slice(-6).map((s, i, arr) => {
      const isLast = i === arr.length - 1;
      const mark = isLast
        ? '<span class="spin" style="width:11px;height:11px;"></span>'
        : '<span style="color:#3FA56C;">✓</span>';
      const col = isLast ? window._wlc('#C9A84C') : '#7a7a83';
      return `<div style="font-size:12px;color:${col};padding:2px 0;display:flex;gap:7px;align-items:center;">${mark}<span>${s}</span></div>`;
    }).join('');
  };
  // v564-chips-progress: Progress in den Ergebnis-Bereich schieben + Progressbar.
  if (prog) {
    try {
      var rb = $('resultBody'), ph = $('placeholder');
      if (ph) ph.classList.add('hide');
      if (rb) { rb.classList.remove('hide'); if (prog.parentNode !== rb) rb.insertBefore(prog, rb.firstChild); }
    } catch (e) {}
    prog.classList.remove('hide');
    prog.innerHTML = '<div style="height:8px;background:#16161b;border-radius:999px;overflow:hidden;margin-bottom:12px;box-shadow:inset 0 1px 3px rgba(0,0,0,.4);"><div id="genProgBar" style="height:100%;width:4%;background:linear-gradient(90deg,var(--wl-bd9a3e, #bd9a3e),var(--wl-c9a84c, #C9A84C) 50%,var(--wl-e8cc7a, #E8CC7A));border-radius:999px;transition:width .65s cubic-bezier(.22,.61,.36,1);box-shadow:0 0 10px color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 55%, transparent);"></div></div><div id="genProgSteps"></div>';
  }
  var EXPECTED_STEPS = 14;

  try {
    const res = await fetch(API + '/reports/generate-stream', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    // Fallback auf den klassischen (nicht-streamenden) Endpoint, falls Stream nicht verfuegbar.
    /* v1187 · Der Einzelkauf am gesperrten Knopf — letzter Schritt des
       Preismodells v1176 (Backlog Punkt 1, Schritt 5).

       Bis hierher endete ein leeres Kontingent in der Fehlerzeile:
       „✗ Keine Wertermittlung nach ImmoWertV mehr frei." Punkt. Der
       Nutzer stand vor einem fertig ausgefuellten Formular und hatte
       keinen Weg weiter — genau die Sackgasse, die v1183c schon einmal
       beim Nachkauf-Knopf hatte.

       Die 402 wird DIREKT behandelt, nicht ueber den Rueckfall darunter:
       der wuerde denselben Abruf ein zweites Mal schicken, nur um
       denselben Fehler zu bekommen. */
    if (res.status === 402) {
      var _d402 = {};
      try { _d402 = await res.json(); } catch (e) {}
      await _zeigeKaufAngebot(_d402);
      return;
    }
    if (!res.ok || !res.body || !res.body.getReader) {
      const r2 = await fetch(API + '/reports/generate', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
      const d2 = await r2.json();
      if (!r2.ok) throw new Error(d2.error || 'Fehler');
      render(d2);
      return;
    }

    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = '', done = null, errMsg = null;
    for (;;) {
      const { value, done: rd } = await reader.read();
      if (rd) break;
      buf += dec.decode(value, { stream: true });
      let nl;
      while ((nl = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, nl).trim();
        buf = buf.slice(nl + 1);
        if (!line) continue;
        let ev; try { ev = JSON.parse(line); } catch { continue; }
        if (ev.type === 'step') pushStep(ev.msg);
        else if (ev.type === 'done') done = ev.result;
        else if (ev.type === 'error') errMsg = ev.error;
      }
    }
    if (errMsg) throw new Error(errMsg);
    if (!done) throw new Error('Kein Ergebnis erhalten');
    render(done);
  } catch (e) {
    $('errBox').textContent = '✗ ' + e.message;
    $('errBox').classList.remove('hide');
  } finally {
    if (prog) { prog.classList.add('hide'); prog.innerHTML = ''; }
    btn.disabled = false;
    btn.textContent = 'Marktbericht erstellen';
    /* v3037 · Marcel 29.10.2026: „ob die Kontingente auch passend abgebucht werden oben in der
       Anzeige". Abgebucht wurde richtig, aber nach einem Abruf hier stiess niemand die Pille der
       Haupt-App an - sie zeigte bis zum Neuladen den alten Stand. Jetzt: eigene Stufenliste neu
       laden und der App Bescheid geben (marktbericht-view.js -> AiCredits.refresh). */
    try { if (window.DealPilotMbStufen && DealPilotMbStufen.restHolen) DealPilotMbStufen.restHolen(); } catch (e) {}
    try { if (window.parent && window.parent !== window) parent.postMessage({ type: 'mbv-kontingent' }, '*'); } catch (e) {}
  }
}


// Formular aus einer geladenen Ausgabe befuellen (alle Felder, inkl. Erweiterte Angaben)
function fillFormFromOut(d) {
  const rf = (d && d.ref) || {};
  const set = (id, v) => {
    const el = document.getElementById(id);
    if (!el || v == null || v === '') return false;
    if (el.type === 'checkbox') { el.checked = !!v; }
    else if (el.tagName === 'SELECT') {
      const has = [...el.options].some((o) => String(o.value) === String(v));
      if (!has) return false; el.value = String(v);
    } else { el.value = v; }
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  };
  set('address', (d.address && d.address.formatted) || rf.address);
  set('ptype', rf.property_type); set('usage', rf.usage);
  set('area', rf.living_area); set('rooms', rf.rooms);
  set('year', rf.build_year); set('floor', rf.floor);
  set('rent', rf.monthly_net_rent); set('price', rf.purchase_price);
  let adv = 0;
  ['cond|condition', 'energy|energy_class', 'quality|quality', 'modern|modernization',
   'modyear|modernization_year', 'baths|bathrooms', 'balcony|balcony_area', 'garden|garden_area',
   'plot|plot_area', 'units|units', 'garages|garages', 'outdoor|outdoor_spaces', 'elevator|elevator']
    .forEach((pair) => {
      const [id, key] = pair.split('|');
      if (set(id, rf[key] != null ? rf[key] : rf[key.replace('_spaces', '_parking')])) adv++;
    });
  // Erweiterte Angaben aufklappen, wenn dort etwas befuellt wurde
  if (adv > 0) {
    const box = document.getElementById('precBox'), caret = document.getElementById('precCaret');
    if (box && box.style.display === 'none') { box.style.display = ''; if (caret) caret.textContent = '\u25be'; }
  }
}

/* WERG27-2 · Bodenwert und Wertverfahren am Bildschirm.
 * Jedes Verfahren mit einer eingeklappten Erklaerung — wer Vergleichswert
 * und Ertragswert nebeneinander sieht und 45 % Abstand liest, haelt sonst
 * einen davon fuer falsch. */
function _wvErklaerung(art) {
  var t = {
    /* v2660 · die Angebotszahl ist eine Marktpreisindikation, kein Vergleichswert nach § 24 */
    vergleich: 'Die Marktpreisindikation fragt: was verlangen Anbieter gerade für ähnliche '
      + 'Objekte? Grundlage sind Angebote im Umkreis, zugeschnitten auf '
      + 'Wohnfläche, Baujahr, Zustand und Erstbezug. Sie bildet den Markt ab — mit allem, '
      + 'was er gerade einpreist. Ein Vergleichswert nach § 24 ImmoWertV ist sie nicht: '
      + 'dafür verlangt § 25 tatsächlich gezahlte Kaufpreise.',
    irw: 'Der Vergleichswert nach § 24 ImmoWertV geht vom Immobilienrichtwert des '
      + 'Gutachterausschusses aus — einem Durchschnittspreis je m² Wohnfläche, abgeleitet aus '
      + 'tatsächlich gezahlten Kaufpreisen der Lage, bezogen auf ein typisches Normobjekt. '
      + 'Weicht das Objekt davon ab (Baujahr, Größe, Ausstattung …), wird der Richtwert '
      + 'ausschließlich mit den Umrechnungskoeffizienten desselben Ausschusses angepasst. '
      + 'Fehlt eine Angabe, die der Ausschuss umrechnet, wird kein Wert ausgewiesen.',
    ertrag: 'Das Ertragswertverfahren fragt: was wirft die Immobilie ab? Von der '
      + 'marktüblich erzielbaren Miete werden die Bewirtschaftungskosten abgezogen, der '
      + 'Bodenwert wird verzinst abgesetzt, und was das Gebäude übrig lässt, wird über '
      + 'die Restnutzungsdauer kapitalisiert. Es ist das Verfahren für Kapitalanlagen. '
      + 'Weil es nur den laufenden Ertrag abbildet und keine Wertsteigerung, liegt es bei '
      + 'Neubauten in Wachstumsregionen regelmäßig unter dem Vergleichswert — zwanzig '
      + 'bis vierzig Prozent Abstand sind dort normal.',
    sach: 'Das Sachwertverfahren fragt: was kostet es, das Gebäude neu zu errichten, '
      + 'abzüglich Alterswertminderung, zuzüglich Bodenwert? Es ist das Verfahren für '
      + 'selbstgenutzte Ein- und Zweifamilienhäuser, wo Vergleichsfälle fehlen. Bei '
      + 'Wohnungseigentum wird es kaum verwendet: die Herstellungskosten beziehen sich auf '
      + 'das ganze Gebäude, nicht auf eine Einheit.',
  };
  return t[art] || '';
}

/* WKIV-2 · Zweitmeinung Zeile fuer Zeile. Nicht das Endergebnis allein —
 * zwei Wege koennen sich auf dieselbe Zahl zubewegen und trotzdem beide
 * falsch liegen. Auffaellig ab 10 % Abweichung je Zwischengroesse. */
function _renderGegenrechnung(d) {
  var g = d.ki_gegenrechnung;
  var wrap = document.getElementById('resultBody');
  if (!wrap) return;
  var alt = document.getElementById('kig-box');
  if (alt) alt.remove();
  if (!g) return;

  var box = document.createElement('div');
  box.id = 'kig-box';
  box.style.cssText = 'margin-top:22px;padding:13px 15px;border-radius:8px;'
    + 'border:1px solid rgba(128,128,128,.22)';

  if (!g.verfuegbar) {
    box.innerHTML = '<div style="font-size:12px;opacity:.7">Zweitmeinung nicht verf\u00fcgbar: '
      + (g.grund || '\u2013') + '</div>';
    wrap.appendChild(box); return;
  }

  var v = g.vergleich || {};
  var zeilen = (v.zeilen || []).map(function (z) {
    var abw = z.abweichung_pct;
    var farbe = z.auffaellig ? '#B8625C' : '#3FA56C';
    var f = function (n) {
      return n == null ? '\u2013'
        : (Math.abs(n) >= 1000 ? new Intl.NumberFormat('de-DE').format(Math.round(n)) : String(n).replace('.', ','));
    };
    return '<tr><td>' + z.pos + '</td><td style="text-align:right">' + f(z.unser) + '</td>'
      + '<td style="text-align:right;opacity:.8">' + f(z.ki) + '</td>'
      + '<td style="text-align:right;color:' + (abw == null ? 'inherit' : farbe) + '">'
      + (abw == null ? '\u2013' : (abw > 0 ? '+' : '') + String(abw).replace('.', ',') + ' %')
      + '</td></tr>';
  }).join('');

  box.innerHTML =
    '<div style="font-size:11px;letter-spacing:.05em;text-transform:uppercase;opacity:.6">'
    + 'Zweitmeinung \u00b7 unabh\u00e4ngig nachgerechnet</div>'
    + '<div style="font-size:11.5px;opacity:.75;margin:5px 0 10px">'
    + 'Ein Sprachmodell rechnet mit denselben Eingangsgr\u00f6\u00dfen unabh\u00e4ngig nach. '
    + 'Der Bericht rechnet unver\u00e4ndert mit der eigenen Engine \u2014 eine Abweichung '
    + 'ist ein Pr\u00fcfsignal, kein Schiedsspruch.</div>'
    + (zeilen ? ('<table class="data-table" style="font-size:12px"><thead><tr>'
        + '<th>Position</th><th style="text-align:right">DealPilot</th>'
        + '<th style="text-align:right">Zweitmeinung</th>'
        + '<th style="text-align:right">Abweichung</th></tr></thead><tbody>'
        + zeilen + '</tbody></table>') : '')
    + (v.urteil ? '<div style="font-size:11.5px;margin-top:9px;opacity:.85">' + v.urteil + '</div>' : '');
  wrap.appendChild(box);
}

/* v2367 · Zusatzzeile der Marktpreisindikation: Abschlag auf Angebotspreise und die
   amtliche Gegenprobe aus den Kauffaellen des Ausschusses (Rohertragsfaktor,
   Ø Kaufpreis). Ohne Daten: leer. */
function _mpZusatz(d) {
  var mv = (d.valuation && d.valuation.market_value) || {}, g = (d.valuation && d.valuation.amtliche_gegenprobe) || null;
  var de = function (n) { return Math.round(n).toLocaleString('de-DE') + ' €'; };
  var t = '';
  if (mv.angebot_abschlag && mv.angebot_abschlag.pct > 0) {
    /* v3041 · Marcel: „ich sehe beim Marktwert nicht, ob wir schon was abgezogen haben“ - der Wert vor Abschlag steht davor */
    t += '<br>' + (mv.angebot_abschlag.roh && mv.angebot_abschlag.roh.estimated ? 'aus ' + de(mv.angebot_abschlag.roh.estimated) + ' (Angebotsniveau) abzüglich ' : 'inkl. ')
      + String(mv.angebot_abschlag.pct).replace('.', ',') + ' % Abschlag auf Angebotspreise'
      + (/rtlich/.test(mv.angebot_abschlag.herkunft || '') ? ' (aus den Kauffällen des Gutachterausschusses)'
        : (/eigene/.test(mv.angebot_abschlag.herkunft || '') ? ' (dein Wert)'
          /* v3021 · jaehrlicher DealPilot-Marktdurchschnitt aus Ortsmessungen: Herkunft mit n und Jahr */
          : (/^DealPilot-Marktdurchschnitt/.test(mv.angebot_abschlag.herkunft || '') ? ' (' + mv.angebot_abschlag.herkunft + ')' : ' (Marktdurchschnitt)')));
  }
  if (g && (g.wert_rohertragsfaktor_eur || g.wert_kaufpreis_mittel_eur)) {
    var teile = [];
    if (g.wert_rohertragsfaktor_eur) teile.push('Rohertragsfaktor ' + String(g.rohertragsfaktor).replace('.', ',') + ' × ' + de(g.rohertrag_eur) + ' = ' + de(g.wert_rohertragsfaktor_eur));
    if (g.wert_kaufpreis_mittel_eur) teile.push('Ø Kaufpreis ' + de(g.kaufpreis_eur_qm_mittel).replace(' €', ' €/m²') + ' × Wohnfläche = ' + de(g.wert_kaufpreis_mittel_eur)
      + (g.kaufpreis_vertraege ? ' (' + g.kaufpreis_vertraege + ' Kauffälle' + (g.quelle_kennzahl === 'liegenschaftszinssatz' ? ' des Liegenschaftszinses' : '') + ')' : ''));   /* v3041 */
    t += '<br>Gegenprobe aus Kauffällen des Gutachterausschusses' + (g.datengrundlage_jahr ? ' (' + g.datengrundlage_jahr + ')' : '') + ': ' + teile.join(' · ');
  }
  return t;
}

/* v2542m · Marktpreise & Wertpotenzial · Verlauf
   Die Pilot-Analyse ruft "Marktpreise" ab (v2542) und speichert jeden Abruf je
   Objekt (mb.potenzial_abrufe, external_ref = window._currentObjKey der Haupt-App).
   Der Bericht zeigt den letzten Abruf und den Verlauf - in der Web-Ansicht UND
   im PDF, aus EINEM Modell (_mvModell), damit beide dasselbe sagen.
   Kennung: out.external_ref (frisch erzeugter Bericht, ReportOrchestrator gibt
   sie zurueck) > external_ref der Listenzeile (Bericht aus "Vorhandene
   Marktberichte", /reports/one liefert sie nicht mit) > _mbRef() (?ref bzw.
   Objektwahl). Ohne Kennung oder ohne Abrufe: kein Abschnitt.
   Keine Quellennamen nach aussen: "Angebote am Ort". */
var _mbRidRef = Object.create(null);   /* report_id -> external_ref aus der Berichtsliste */
var _MV_STUFEN = [['bestand', 'Bestand'], ['mieterhoehung', 'Mieterhöhung'], ['zielbild', 'Zielbild']];
function _mvZahl(n) { if (n == null || n === '') return null; var x = Number(n); return isFinite(x) ? x : null; }
function _mvNum(n, dez) {
  var x = _mvZahl(n); if (x == null) return null;
  dez = dez || 0;
  return x.toLocaleString('de-DE', { minimumFractionDigits: dez, maximumFractionDigits: dez });
}
function _mvEur(n) { var t = _mvNum(n, 0); return t == null ? '–' : t + ' €'; }
function _mvQm(m, dez) { var t = m ? _mvNum(m.median_qm, dez) : null; return t == null ? '–' : t + ' €/m²'; }
function _mvSpanne(a, b, dez, einheit) {
  var ta = _mvNum(a, dez), tb = _mvNum(b, dez);
  return (ta == null || tb == null) ? '–' : ta + ' – ' + tb + ' ' + einheit;
}
function _mvDatum(s) {
  var d = new Date(s);
  return isNaN(d.getTime()) ? '–' : d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
}
function _mvRef(out) {
  if (!out) return null;
  if (out.external_ref) return String(out.external_ref);
  var rid = out.report_id;
  if (rid != null && Object.prototype.hasOwnProperty.call(_mbRidRef, String(rid))) {
    return _mbRidRef[String(rid)] ? String(_mbRidRef[String(rid)]) : null;   /* Liste kennt den Bericht: ihre Antwort gilt, auch "ohne Objekt" */
  }
  return _mbRef();
}
/* Holt den Verlauf einmal je Bericht (gemerkt an out._mvVerlauf). Ein Fehler
   wird NICHT gemerkt - der PDF-Export versucht es dann noch einmal. */
async function _mvLaden(out) {
  if (!out) return null;
  if (out._mvVerlauf !== undefined) return out._mvVerlauf;
  var ref = _mvRef(out);
  if (!ref) { out._mvVerlauf = null; return null; }
  try {
    var r = await fetch(API + '/potenzial/markt/verlauf?external_ref=' + encodeURIComponent(ref), { headers: _mbAuth() });
    if (!r.ok) return null;
    var j = await r.json();
    var v = (j && Array.isArray(j.abrufe) && j.abrufe.length) ? j : null;
    out._mvVerlauf = v;
    return v;
  } catch (e) { return null; }
}
function _mvModell(v) {
  if (!v || !Array.isArray(v.abrufe) || !v.abrufe.length) return null;
  var neu = v.abrufe[0] || {}, dn = neu.daten || {}, mk = dn.markt || {}, st = dn.stufen || {};
  var markt = [];
  [['kauf_haus', 'Kauf Haus / Mehrfamilienhaus', 0], ['kauf_etw', 'Kauf Eigentumswohnung', 0], ['miete', 'Angebotsmiete (kalt)', 2]].forEach(function (z) {
    var m = mk[z[0]];
    if (!m || _mvZahl(m.median_qm) == null) return;
    var ang = [];
    if (_mvZahl(m.angebote) != null) ang.push(_mvNum(m.angebote, 0) + ' Angebote');
    if (_mvZahl(m.radius_km) != null) ang.push(_mvNum(m.radius_km, (Number(m.radius_km) % 1) ? 1 : 0) + ' km Umkreis');
    markt.push([z[1], _mvQm(m, z[2]), _mvSpanne(m.q25_qm, m.q75_qm, z[2], '€/m²'), ang.join(' · ') || '–']);
  });
  var mitEw = _MV_STUFEN.some(function (s) { return st[s[0]] && _mvZahl(st[s[0]].ertragswert) != null; });
  var stufen = [];
  _MV_STUFEN.forEach(function (s) {
    var x = st[s[0]];
    if (!x) return;
    var ew = _mvZahl(x.ertragswert), mpi = _mvZahl(x.mpi_angebote), rf = _mvZahl(x.rohertragsfaktor_x_miete);
    if (ew == null && mpi == null && rf == null) return;
    var sp = Array.isArray(x.mpi_spanne) ? x.mpi_spanne : [];
    var z = [s[1]];
    if (mitEw) z.push(_mvEur(ew));
    z.push(_mvEur(mpi), _mvSpanne(sp[0], sp[1], 0, '€'), _mvEur(rf));
    stufen.push(z);
  });
  var em = dn.etw_markt;
  if (em && _mvZahl(em.summe_bestand) != null) {
    var ze = ['Aufteilung in Eigentumswohnungen (Summe)'];
    if (mitEw) ze.push('–');
    ze.push(_mvEur(em.summe_bestand), _mvSpanne(em.summe_low, em.summe_high, 0, '€'), '–');
    stufen.push(ze);
  }
  var kopfStufen = ['Stufe'].concat(mitEw ? ['Ertragswert'] : []).concat(['Marktpreisindikation', 'Spanne', 'Rohertragsfaktor × Miete']);
  var verlauf = v.abrufe.map(function (a) {
    var d = (a && a.daten) || {}, m = d.markt || {}, b = (d.stufen || {}).bestand || {};
    return [_mvDatum(a && a.abgerufen_am), _mvQm(m.kauf_haus, 0), _mvQm(m.kauf_etw, 0), _mvQm(m.miete, 2), _mvEur(b.mpi_angebote)];
  });
  var e = v.einordnung || {};
  var satz = e.text || (v.abrufe.length === 1
    ? 'Erst ein Abruf – ab dem zweiten zeigt der Verlauf, wie sich Preise und Mieten entwickeln.' : '');
  var ab = _mvZahl(mk.abschlag_pct);
  var intro = 'Abrufe aus der Pilot-Analyse: Angebotspreise und Angebotsmieten am Ort (aktueller Marktdurchschnitt). '
    + 'Die Marktpreisindikation setzt einen Abschlag auf die Angebotspreise an'
    + (ab != null && ab > 0 ? ' (im letzten Abruf ' + _mvNum(ab, (ab % 1) ? 1 : 0) + ' %)' : '')
    + '. Sie ist eine Einordnung am Markt, keine Verkehrswertermittlung nach § 194 BauGB.';
  return {
    titel: 'Marktpreise & Wertpotenzial · Verlauf', intro: intro,
    datum: _mvDatum(neu.abgerufen_am), anzahl: v.abrufe.length,
    kopfMarkt: ['Markt am Ort', 'Median', 'Spanne (Q25–Q75)', 'Angebote · Umkreis'], markt: markt,
    kopfStufen: kopfStufen, stufen: stufen,
    kopfVerlauf: ['Abruf', 'Kauf Haus', 'Kauf ETW', 'Angebotsmiete', 'MPI Bestand'],
    verlauf: v.abrufe.length >= 2 ? verlauf : [], satz: satz
  };
}
function _mvHtml(Mo) {
  if (!Mo) return '';
  var esc = function (s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
  var tab = function (kopf, rows) {
    if (!rows.length) return '';
    /* v2543d · im Browser gesehen: die Tabelle war schmal, die Spalten klebten aneinander
       („2.164 €/m² 1.848 – 2.396 €/m²") - volle Breite, Abstand je Zelle, Trennlinien */
    var zelle = 'padding:6px 10px;border-bottom:1px solid rgba(128,128,128,.18);font-variant-numeric:tabular-nums;';
    return '<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:12px;margin-top:6px;min-width:520px"><thead><tr>'
      + kopf.map(function (k, i) { return '<th style="' + zelle + 'font-size:10.5px;letter-spacing:.04em;text-transform:uppercase;opacity:.7;font-weight:600;text-align:' + (i ? 'right' : 'left') + '">' + esc(k) + '</th>'; }).join('')
      + '</tr></thead><tbody>'
      + rows.map(function (r) {
        return '<tr>' + r.map(function (c, i) { return '<td style="' + zelle + 'text-align:' + (i ? 'right;white-space:nowrap' : 'left') + '">' + esc(c) + '</td>'; }).join('') + '</tr>';
      }).join('')
      + '</tbody></table></div>';
  };
  var unter = function (t) {
    return '<div style="font-size:12.5px;font-weight:600;margin:14px 0 2px">' + esc(t) + '</div>';
  };
  return '<div style="font-size:11px;letter-spacing:.05em;text-transform:uppercase;color:var(--wl-c9a84c, #C9A84C)">'
    + esc(Mo.titel) + '</div>'
    + '<div style="font-size:11.5px;opacity:.75;margin:5px 0 4px">' + esc(Mo.intro) + '</div>'
    + unter('Letzter Abruf · ' + Mo.datum)
    + tab(Mo.kopfMarkt, Mo.markt)
    + tab(Mo.kopfStufen, Mo.stufen)
    + unter('Verlauf · ' + Mo.anzahl + (Mo.anzahl === 1 ? ' Abruf' : ' Abrufe'))
    + tab(Mo.kopfVerlauf, Mo.verlauf)
    + (Mo.satz ? '<div style="font-size:11.5px;margin-top:9px;opacity:.85">' + esc(Mo.satz) + '</div>' : '');
}
async function _renderMarktVerlauf(out) {
  var alt = document.getElementById('mv-box');
  if (alt) alt.remove();
  var v = await _mvLaden(out);
  if (window._lastOut !== out) return;          /* inzwischen ein anderer Bericht geoeffnet */
  var Mo = _mvModell(v);
  var wrap = document.getElementById('resultBody');
  if (!Mo || !wrap) return;
  var alt2 = document.getElementById('mv-box');
  if (alt2) alt2.remove();
  var box = document.createElement('div');
  box.id = 'mv-box';
  box.style.cssText = 'margin-top:22px;padding:13px 15px;border-radius:8px;border:1px solid rgba(128,128,128,.22)';
  box.innerHTML = _mvHtml(Mo);
  wrap.appendChild(box);
}
/* v2660 · E7 · Rechenweg des Vergleichswerts (Kern lib/vergleichswert_irw.js) fuer Bildschirm
   und PDF: €/m²-Zeilen fertig formatiert, Faktoren dreistellig, Ergebnis fett. */
function _irwStaffel(rw) {
  if (!Array.isArray(rw) || !rw.length) return null;
  return rw.map(function (z) {
    var o = { pos: z.pos, detail: z.detail || null };
    if (z.faktor != null) o.faktor = Number(z.faktor).toLocaleString('de-DE', { minimumFractionDigits: 3, maximumFractionDigits: 3 }).replace(',', '.');
    /* v3015 · additive Verknuepfung: Zu-/Abschlag in Prozent des Richtwerts */
    else if (z.zuschlag_prozent != null) o.anzeige = (z.zuschlag_prozent > 0 ? '+' : z.zuschlag_prozent < 0 ? '-' : '±') + Math.abs(Number(z.zuschlag_prozent)).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' %';
    else if (z.einheit === '€/m²') o.anzeige = Number(z.wert).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €/m²';
    else if (z.wert != null) o.wert = z.wert;
    if (/^= Vergleichswert/.test(z.pos || '')) o.summe = true;
    return o;
  });
}
function _renderWertverfahren(d) {
  var wrap = document.getElementById('resultBody');
  if (!wrap) return;
  var alt = document.getElementById('wv-box');
  if (alt) alt.remove();
  var cc = d.cross_check || {};
  /* v1435 · Unter Stufe 3 liefert der Rechenkern keine Verfahrenswerte
     (ReportOrchestrator, nicht_im_umfang). Ein Satz statt dreier leerer
     Karten mit Strich. */
  if (cc.nicht_im_umfang) {
    var hin = document.createElement('div');
    hin.id = 'wv-box';
    hin.style.cssText = 'margin:14px 0;padding:11px 14px;border-radius:10px;font-size:12.5px;line-height:1.5;'
      + 'background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 7%, transparent);'
      + 'border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 22%, transparent)';
    hin.textContent = cc.grund || 'Boden-, Ertrags- und Sachwert gehören zur Wertermittlung nach ImmoWertV (Stufe 3).';
    wrap.appendChild(hin);
    return;
  }
  var lv = d.land_value || {};
  var hk = d.wertermittlung_herkunft || {};
  var e = cc.ertragswert || {}, sw = cc.sachwert || {};
  var vi = cc.vergleichswert_irw || null;   /* v2660 · E7 */
  var v = d.valuation && d.valuation.market_value ? d.valuation.market_value.estimated : null;

  function eur(n) {
    return n == null ? '\u2013' : new Intl.NumberFormat('de-DE').format(Math.round(n)) + ' \u20ac';
  }
  /* \u2500\u2500 v1141-RW \u00b7 Der Rechenweg stand nur im PDF \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
   * Im dritten Pruefdurchgang (2026-08-12) fiel die Bodenwertverzinsung auf
   * dem doppelten Wert auf \u2014 sichtbar NUR im PDF-Rechenweg, weil die
   * Bildschirmansicht ausschliesslich Ergebniszahlen zeigte. Ein Fehler,
   * den man erst nach dem Herunterladen sehen kann, ist praktisch
   * unsichtbar.
   *
   * Dieselben Staffeln, die das PDF ab Z. 3416 zeichnet, liegen hier
   * bereits vor: `_ew`/`_swx` dort sind exakt `e`/`sw` hier. Es wird also
   * nichts neu berechnet und keine zweite Quelle aufgemacht \u2014 die Ansicht
   * zeigt nur, was das PDF ohnehin zeigt.
   *
   * Formatregeln 1:1 vom PDF uebernommen (z.faktor vor z.wert, Faktor mit
   * Komma, z.summe fett mit Trennlinie, z.detail als Unterzeile). Weichen
   * die beiden ab, stehen zwei Darstellungen derselben Zahl nebeneinander
   * \u2014 genau das soll der Rechenweg ja ausschliessen. */
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function rechenweg(staffel) {
    if (!staffel || !staffel.length) return '';
    return '<table class="wv-rw"><tbody>' + staffel.map(function (z) {
      var rechts = '';
      if (z.anzeige != null) rechts = esc(z.anzeige);   /* v2660 · fertig formatiert (€/m²) */
      else if (z.faktor != null) rechts = String(z.faktor).replace('.', ',');
      else if (z.wert != null) rechts = eur(z.wert);
      return '<tr' + (z.summe ? ' class="wv-rw-s"' : '') + '>'
        + '<td>' + esc(z.pos)
        + (z.detail ? '<div class="wv-rw-d">' + esc(z.detail) + '</div>' : '')
        + '</td><td>' + rechts + '</td></tr>';
    }).join('') + '</tbody></table>';
  }
  /* ══ v3050 · N84.4 · WERTE EINFACH ══════════════════════════════════════════
     Marcel 29.10.2026: „die Angaben dürfen auch einfacher verständlich dargestellt
     werden, mit weniger Text" — Entwurf N84.4 abgenommen („umsetzen wie gezeigt").
     Je Wert eine Karte: große Zahl, EINE Zeile Herkunft, alles Weitere hinter EINEM
     Aufklapper (<details>). Das führende Verfahren trägt „führend". Was entfällt oder
     ohne Wert bleibt, steht als EINE Zeile statt als Karte mit Strich.
     Es wird nichts weggelassen, nur eingeklappt: jede Zeile, die bis v3049 sichtbar
     war, steht im Aufklapper ihrer Karte. Sichtbar bleibt, was die Zahl einschränkt
     (ohne Bodenwert, insoweit indikativ, Zins passt nur eingeschränkt, vorläufig), der
     WEG zur Quelle, wo kein amtlicher Wert vorliegt, und der Quellennachweis (Auflage
     der Lizenz — eine Namensnennung hinter einem Klick erfüllt sie nicht sicher).
     Klassen wv-k / wv-t / wv-v / wv-mehr / wv-rw / wv-boden / wv-nachweis bleiben:
     messe-drehbuch.js greift die Karten darüber. */
  function aufklapper(beschriftung, inhalt) {
    if (!inhalt) return '';
    return '<details class="wv-auf"><summary class="wv-mehr" data-label="' + beschriftung + '">'
      + '▸ ' + beschriftung + '</summary>'
      + '<div class="wv-erk">' + inhalt + '</div></details>';
  }
  function absatz(html) { return html ? '<div class="wv-abs">' + html + '</div>' : ''; }
  function erklaerung(art) {
    var t = _wvErklaerung(art);
    return t ? '<div class="wv-abs wv-erkl"><b>Was bedeutet das?</b> ' + esc(t) + '</div>' : '';
  }
  /* v1143-VORL · der Vorbehalt bleibt bei seiner Zahl, jetzt im Aufklapper */
  function vorbehalt(t) {
    return t ? '<div class="wv-abs wv-vb"><b>Warum vorläufig?</b> ' + esc(t) + '</div>' : '';
  }
  function marken(liste) {
    liste = (liste || []).filter(Boolean);
    return liste.length ? '<div class="wv-marken">' + liste.map(function (m) { return '<span class="wv-marke">' + m + '</span>'; }).join('') + '</div>' : '';
  }
  function karte(o) {
    return '<div class="' + (o.klein ? 'wv-kk' : 'wv-k') + (o.fuehrend ? ' wv-k-fuehrend' : '') + (o.klasse ? ' ' + o.klasse : '') + '">'
      + '<div class="wv-kopfz"><div class="wv-t">' + o.titel + '</div>'
      + (o.fuehrend ? '<span class="wv-badge">führend</span>'
          : (o.zweit ? '<span class="wv-badge wv-badge-2">' + (o.zweitText || 'stützend') + '</span>' : ''))
      + '</div>'
      + '<div class="wv-v">' + o.wert + '</div>'
      + '<div class="wv-s">' + (o.herkunft || '') + '</div>'
      + marken(o.marken)
      + (o.sichtbar || '')
      + aufklapper(o.label || 'Rechenweg ansehen', o.inhalt)
      + '</div>';
  }
  function zeile(titel, text) {
    return '<div class="wv-zeile"><span class="wv-zeile-t">' + titel + '</span><span class="wv-zeile-x">' + text + '</span></div>';
  }
  function deZahl(x) { return String(x).replace('.', ','); }
  /* v1099b-WQL · der Weg zur Quelle (Liegenschaftszins bzw. Sachwertfaktor), unverändert gebaut */
  function quelleBlock(ql) {
    if (!ql || !ql.satz) return '';
    return '<div class="wv-quelle">'
      + esc(ql.satz.text)
      /* v1118-WAQ - warum hier keine Zahl steht. */
      + (ql.satz.warum_kein_wert ? ' ' + esc(ql.satz.warum_kein_wert) : '')
      + (ql.satz.kosten ? ' ' + esc(ql.satz.kosten) : '')
      + ' <a href="' + esc(ql.url) + '" target="_blank" rel="noopener">zur Quelle</a>'
      + (ql.satz.hinweis ? '<br><span class="wv-quelle-hw">' + esc(ql.satz.hinweis) + '</span>' : '')
      + '</div>';
  }


  var box = document.createElement('div');
  box.id = 'wv-box';
  var bodenZeile = lv.available
    ? eur(lv.value_sqm) + '/m\u00b2 \u00b7 '
      /* v2390 \u00b7 der Rueckfall auf die eigene Eingabe ist nicht amtlich */
      + (lv.source === 'dealpilot-eingabe' ? 'eigene Angabe, nicht \u00fcber BORIS abgerufen' : 'amtlich')
      + ' \u00b7 Stichtag ' + (lv.stichtag || '\u2013')
      /* v2592 \u00b7 ein Stichtag vor dem Vorjahr wird gesagt (registry.js) */
      + (lv.stichtag_veraltet ? ' (\u00e4lter als ein Jahr \u2013 neueren Wert beim Gutachterausschuss pr\u00fcfen)' : '')
    : (lv.dienst_ausfall && lv.note ? lv.note : 'kein amtlicher Bodenrichtwert verf\u00fcgbar')
      /* v3208 \u00b7 Bayern: der Weg zum Wert (BayernAtlas auf dem Objekt, registry.js bayernAtlasLink) */
      + (lv.portal_url ? ' \u00b7 <a href="' + esc(lv.portal_url) + '" target="_blank" rel="noopener">Bodenrichtwert im BayernAtlas ansehen \u2192</a>' : '');
  var vw = cc.verfahrenswahl || null;
  var fuehrt = (vw && vw.verfahren) || null;
  /* v6120 · Abweichung des stützenden Verfahrens zum führenden, mit Vorzeichen */
  var stzAbw = (vw && vw.stuetzend_abweichung_pct != null && isFinite(vw.stuetzend_abweichung_pct))
    ? (vw.stuetzend_abweichung_pct > 0 ? '+' : (vw.stuetzend_abweichung_pct < 0 ? '−' : '')) + deZahl(Math.abs(vw.stuetzend_abweichung_pct)) + ' %' : '';
  var VW_NAME = { sachwert: 'Sachwertverfahren', ertragswert: 'Ertragswertverfahren', vergleichswert: 'Vergleichswertverfahren', bodenwert: 'Bodenwert' };
  var VW_KURZ = { sachwert: 'Sachwert', ertragswert: 'Ertragswert', vergleichswert: 'Vergleichswert', bodenwert: 'Bodenwert' };
  /* v2380 · welches Verfahren führt und warum — jetzt im Aufklapper der führenden Karte */
  var fuehrGrund = fuehrt
    ? absatz('<b>Führendes Verfahren:</b> ' + esc(VW_NAME[fuehrt] || fuehrt)
        /* v3242 · Stufe M am Namen */
        + (vw.basis === 'angebote' && fuehrt === 'vergleichswert' ? ' (indikativ, aus Angebotspreisen abgeleitet)' : '')
        + (vw.grund ? ' — ' + esc(vw.grund) : ''))
      /* v3201e · das stützende Verfahren (cross_check.verfahrenswahl.stuetzend), v6120 mit Abweichung */
      + (vw.stuetzend ? absatz('<b>Stützendes Verfahren:</b> ' + esc(VW_NAME[vw.stuetzend] || vw.stuetzend) + (stzAbw ? ', ' + stzAbw + ' zum führenden' : ''))
        : (vw.stuetzend_grund ? absatz('<b>Stützendes Verfahren:</b> keines. ' + esc(vw.stuetzend_grund)) : ''))
    : '';
  /* ══ v6120 · NUR FÜHREND UND STÜTZEND ═════════════════════════════════════════
     Marcel 04.12.2026: „nur das führende und das unterstützende Verfahren“. Der Bericht trägt seit v6120
     cross_check.zwei_verfahren (lib/zwei_verfahren.js, auch für ältere Berichte über /reports/one). Ein
     drittes Verfahren erscheint weder als Karte noch als Zeile. Ein nicht gerechnetes Verfahren steht als
     Zeile nur, wenn es führen würde oder als erstes stützen würde (dann ist sein Grund die Auskunft). */
  var zv = cc.zwei_verfahren || null;
  var ZV_FOLGE = { ertragswert: ['sachwert', 'vergleichswert'], sachwert: ['vergleichswert', 'ertragswert'], vergleichswert: ['ertragswert', 'sachwert'] };
  function zvLeerZeigen(k) {
    if (!zv) return true;
    var b = zv.fuehrend || (vw && vw.waere) || null;
    if (k === b) return true;
    return !zv.stuetzend && !!b && (ZV_FOLGE[b] || [])[0] === k;
  }
  function zvStuetzt(k) { return !!(vw && vw.stuetzend === k); }
  var zvBadge = (vw && vw.plausibilisierung) ? 'zur Plausibilisierung' : ('stützend' + (stzAbw ? ' · ' + stzAbw : ''));

  var mv = (d.valuation && d.valuation.market_value) || {};
  var g = (d.valuation && d.valuation.amtliche_gegenprobe) || null;
  var deEur = function (n) { return Math.round(n).toLocaleString('de-DE') + ' €'; };

  /* ── Bodenwert ─────────────────────────────────────────────────────────── */
  var bodenWert = e.bodenwert_eur != null ? eur(e.bodenwert_eur)
    : ((cc.bodenwert && cc.bodenwert.vollstaendig !== false && cc.bodenwert.wert != null) ? eur(cc.bodenwert.wert) : '–');
  var bodenRw = rechenweg(
    (cc.bodenwert && cc.bodenwert.schritte && cc.bodenwert.schritte.length)
      ? cc.bodenwert.schritte.concat([{ pos: '= Bodenwert', wert: cc.bodenwert.wert, summe: true }])
      : null);
  var flaecheErheblich = !!(cc.flaeche && cc.flaeche.erheblich && cc.flaeche.hinweis);
  var bodenKarte = karte({
    klein: true, klasse: 'wv-boden', titel: 'Bodenwert', wert: bodenWert,
    herkunft: lv.available ? 'Bodenrichtwert ' + bodenZeile : bodenZeile,
    fuehrend: fuehrt === 'bodenwert',
    /* v1198b · ein Strich ohne Grund sieht aus wie ein Fehler — der Grund bleibt sichtbar */
    sichtbar: ((cc.bodenwert && cc.bodenwert.vollstaendig === false
        && Array.isArray(cc.bodenwert.hinweise) && cc.bodenwert.hinweise.length)
        ? '<div class="wv-bwgrund">' + cc.bodenwert.hinweise.map(esc).join('<br>') + '</div>' : '')
      /* v2990 · Grundstücksgröße: Kernaussage sichtbar, der ganze Hinweis im Aufklapper */
      + (flaecheErheblich ? '<div class="wv-quelle"><b>Grundstücksgröße:</b> ' + esc(_mbFlaecheKern(cc.flaeche, d.ref)) + '</div>' : ''),
    inhalt: bodenRw
      + (flaecheErheblich ? absatz('<b>Ganzer Hinweis zur Grundstücksgröße:</b> ' + esc(cc.flaeche.hinweis)) : '')
      + (fuehrt === 'bodenwert' ? fuehrGrund : ''),
  });

  /* ── Liegenschaftszins: Herkunftszeile und Weg zur Quelle ─────────────── */
  var lzsPct = hk.liegenschaftszins_pct != null ? hk.liegenschaftszins_pct : e.liegenschaftszins_pct;
  var lzsZeile = hk.kurz
    ? 'Liegenschaftszinssatz: ' + (lzsPct != null ? deZahl(lzsPct) + ' % · ' : '')
      + esc(hk.kurz) + (hk.indikativ && !/indikativ/.test(hk.kurz) ? ' (indikativ)' : '')
    : (lzsPct != null ? 'Liegenschaftszinssatz: ' + deZahl(lzsPct) + ' %'
        + (e.liegenschaftszins_herkunft && e.liegenschaftszins_herkunft.etikett ? ' · ' + esc(e.liegenschaftszins_herkunft.etikett) : '') : '');
  /* v2390 · unter A: woher, dass es genauer geht, und wie — bleibt sichtbar (Marcel 19.10.2026) */
  var unterA = hk.unter_a
    ? '<div class="wv-quelle"><b>Ertragswert insoweit indikativ.</b> '
      + esc(hk.lang || '') + '. '
      + (hk.weg && hk.weg.text ? esc(hk.weg.text) : '')
      + (hk.weg && hk.weg.url && !(hk.quelle_link && hk.quelle_link.url)
          ? ' <a href="' + esc(hk.weg.url) + '" target="_blank" rel="noopener">zur Quelle</a>' : '')
      + '</div>'
    : '';
  var lzsQuelle = quelleBlock(hk.quelle_link);
  /* Der Weg zur Quelle steht offen, wo er die einzige Auskunft ist (kein Wert, unter A);
     belegt er einen amtlichen Wert, steht er im Aufklapper. */
  var lzsWegOffen = !e.available || !!hk.unter_a
    || !!(hk.quelle_link && hk.quelle_link.satz && hk.quelle_link.satz.warum_kein_wert);
  /* v2401 · Stufe N: der Rechenweg der DealPilot-Formel */
  var lzsFormel = e.liegenschaftszins_formel_hinweis ? '<div class="wv-quelle">' + esc(e.liegenschaftszins_formel_hinweis) + '</div>' : '';

  /* ── Karten und Zeilen der Verfahren ──────────────────────────────────── */
  var karten = [], zeilen = [];

  /* v2660 · E7 · Vergleichswert aus dem Immobilienrichtwert (nur wo ein Richtwert vorliegt) */
  if (vi && vi.verfuegbar) {
    karten.push(karte({
      titel: 'Vergleichswert', wert: eur(vi.vergleichswert_eur),
      herkunft: 'Immobilienrichtwert ' + eur(cc.irw && cc.irw.wert_qm) + '/m² · amtlich',
      fuehrend: fuehrt === 'vergleichswert',
      zweit: fuehrt !== 'vergleichswert' && (zv ? zvStuetzt('vergleichswert') : !!(vw && (vw.weitere || []).indexOf('vergleichswert') >= 0)),
      zweitText: zvBadge,
      inhalt: absatz('Vergleichswert nach § 24 ImmoWertV aus dem Immobilienrichtwert '
          + eur(cc.irw && cc.irw.wert_qm) + '/m²' + (cc.irw && cc.irw.zonennummer ? ' (Zone ' + esc(cc.irw.zonennummer) + ')' : '')
          + ', angepasst ' + eur(vi.wert_qm) + '/m² · Stufe A, amtlich'
          + ((vi.hinweise || []).length ? ' · ' + vi.hinweise.map(esc).join(' · ') : ''))
        + rechenweg(_irwStaffel(vi.rechenweg))
        + (fuehrt === 'vergleichswert' ? fuehrGrund : '')
        + erklaerung('irw'),
    }));
  } else if (vi && !vi.nicht_ausgewiesen && zvLeerZeigen('vergleichswert')) {
    zeilen.push(zeile('Vergleichswert', esc(vi.hinweis_kunde || vi.hinweis || 'kein Vergleichswert')
      + (vi.weg && vi.weg.url ? ' <a href="' + esc(vi.weg.url) + '" target="_blank" rel="noopener">Umrechnungsvorschrift</a>' : '')));
  }

  /* v1971 · die Karte heißt, was sie ist (Angebote = Marktpreisindikation, kein Vergleichswert) */
  var vglTitel = (vi && vi.verfuegbar) ? 'Marktpreisindikation aus Angebotspreisen'
    : ((cc.comparison && cc.comparison.bezeichnung) || 'Marktpreisindikation');
  var vglKaufpreise = (cc.comparison && cc.comparison.basis) === 'kaufpreise' && !(vi && vi.verfuegbar);
  var ab = mv.angebot_abschlag && mv.angebot_abschlag.pct > 0 ? mv.angebot_abschlag : null;
  var abHerkunft = ab ? (/rtlich/.test(ab.herkunft || '') ? 'aus den Kauffällen des Gutachterausschusses'
      : (/eigene/.test(ab.herkunft || '') ? 'dein Wert'
        : (/^DealPilot-Marktdurchschnitt/.test(ab.herkunft || '') ? ab.herkunft : 'Marktdurchschnitt'))) : '';
  var vglHerkunft = vglKaufpreise ? 'amtlicher Vergleichsfaktor · § 20, § 25 ImmoWertV'
    : ((ab && ab.roh && ab.roh.estimated)
        ? 'aus ' + deEur(ab.roh.estimated) + ' Angebotsniveau, minus ' + deZahl(ab.pct) + ' %'
        : 'Angebotspreise, keine Kaufpreise');
  var vglFuehrt = fuehrt === 'vergleichswert' && !(vi && vi.verfuegbar);
  /* v3242 · Stufe M: ETW ohne amtliche Grundlage - der Vergleichswert aus Angebotspreisen führt,
     gekennzeichnet „indikativ, aus Angebotspreisen abgeleitet", mit dem Weg zum Ausschuss (sichtbar). */
  var vglM = vglFuehrt && vw && vw.basis === 'angebote' && !vglKaufpreise;
  var wM = vglM ? (vw.weg_quelle || null) : null;
  var vglMWeg = vglM
    ? '<div class="wv-quelle"><b>Vergleichswert indikativ.</b> '
      + esc((wM && wM.text) || vw.weg || '')
      + (wM && wM.kosten ? ' ' + esc(wM.kosten) : '')
      + (wM && wM.url ? ' <a href="' + esc(wM.url) + '" target="_blank" rel="noopener">zum Gutachterausschuss</a>' : '')
      + (wM && wM.email ? ' · <a href="mailto:' + esc(wM.email) + '">' + esc(wM.email) + '</a>' : '')
      + '</div>'
    : '';
  /* v6120 · die Marktpreisindikation aus Angeboten ist kein Verfahren nach ImmoWertV: als Karte hier nur, wenn sie
     führt (Stufe M), als amtlicher Vergleichswert stützt oder gar kein Verfahren gerechnet ist. Im Kopf des
     Berichts steht sie weiter. */
  var vglZeigen = !zv || vglFuehrt || (vglKaufpreise && zvStuetzt('vergleichswert')) || (!zv.fuehrend && !zv.stuetzend);
  if (vglZeigen) karten.push(karte({
    titel: vglTitel, wert: eur(v), herkunft: vglHerkunft, fuehrend: vglFuehrt,
    zweit: !vglFuehrt && vglKaufpreise && zvStuetzt('vergleichswert'), zweitText: zvBadge,
    marken: vglM ? ['indikativ, aus Angebotspreisen abgeleitet', 'Stufe ' + esc(vw.stufe || 'M')
      + (vw.belastbarkeit ? ' · Belastbarkeit ' + esc(vw.belastbarkeit.label) + ' (' + vw.belastbarkeit.pct + ' %)' : '')] : null,
    sichtbar: vglMWeg,
    inhalt: absatz(vglKaufpreise ? 'Amtlicher Vergleichsfaktor · § 20, § 25 ImmoWertV.'
          : vglM ? 'Angebotspreise vergleichbarer Wohnungen, keine Kaufpreise — weil keine amtliche Grundlage vorliegt, '
            + 'als Vergleichswert indikativ angesetzt (Ausnahme von § 25 Abs. 1 ImmoWertV, Stufe M).'
          /* v2380 · Angebotspreise heißen so, auch wenn irgendwo eine amtliche Grundlage existiert */
          : 'Angebotspreise (Marktdurchschnitt), keine Kaufpreise (§ 25 ImmoWertV).')
      /* v3041 · der Wert vor Abschlag steht davor */
      + (ab ? absatz((ab.roh && ab.roh.estimated ? 'Aus ' + deEur(ab.roh.estimated) + ' (Angebotsniveau) abzüglich ' : 'Inkl. ')
          + deZahl(ab.pct) + ' % Abschlag auf Angebotspreise (' + esc(abHerkunft) + ').') : '')
      + ((mv.low != null && mv.high != null && mv.low !== mv.high)
          ? absatz('Spanne ' + eur(mv.low) + ' bis ' + eur(mv.high) + '.') : '')
      + (vglFuehrt ? fuehrGrund : '')
      + erklaerung('vergleich'),
  }));

  /* v1200 · der Ertragswert sagt, WIE gerechnet wurde */
  var ewModell = !!(e.modellpruefung && e.modellpruefung.geprueft && e.modellpruefung.abweichend && e.modellpruefung.abweichend.length);
  var ewMiete = e.miete_qm != null
    ? 'Miete ' + deZahl(e.miete_qm) + ' €/m²'
      + (/Ist-Miete/.test(e.miete_quelle || '') ? ' (Ist-Miete, marktüblich)' : (e.miete_quelle ? ' (' + esc(e.miete_quelle) + ')' : ''))
    : '';
  /* v2382/v2600/v2993 · das Band der Marktüblichkeit mit seinem Maßstab */
  var ewBand = e.miete_band
    ? 'Band ' + deZahl(e.miete_band.unten_qm) + '–' + deZahl(e.miete_band.oben_qm) + ' €/m² ('
      + (e.miete_band.anker_qm != null
        ? esc(e.miete_band.anker_etikett || 'Vergleichsmiete') + ' ' + deZahl(e.miete_band.anker_qm) + ' ± ' + (e.miete_band.band_pct || 20) + ' %'
          + (e.miete_band.anker_stufe === 'zensus' && e.miete_band.angebot_qm != null
            ? '; Angebotsniveau ' + deZahl(e.miete_band.angebot_qm) + ' €/m², nicht angesetzt (Angebote sind keine Vertragsmieten)' : '')
        : [e.miete_band.amtlich_qm != null ? 'amtlich ' + deZahl(e.miete_band.amtlich_qm) : null,
           e.miete_band.angebot_qm != null ? 'Angebot ' + deZahl(e.miete_band.angebot_qm) : null].filter(Boolean).join(' · ')) + ')'
    : '';
  if (e.available) {
    karten.push(karte({
      titel: 'Ertragswert', wert: eur(e.value_eur),
      herkunft: lzsZeile || ('Reinertrag ' + eur(e.reinertrag_pa_eur) + ' p. a.'),
      fuehrend: fuehrt === 'ertragswert',
      zweit: fuehrt !== 'ertragswert' && zvStuetzt('ertragswert'), zweitText: zvBadge,   /* v6120 */
      marken: [
        e.bodenwert_fehlt ? 'ohne Bodenwert gerechnet' : null,
        /* v2390 · Zins unter A: die Karte sagt es selbst (steht der Block unter A offen, dort) */
        (e.indikativ_wegen_zins && !hk.unter_a) ? 'insoweit indikativ' : null,
        e.vorlaeufig_vor_bog ? 'vorläufig' : null,
        /* v2595 · Modellprüfung des Zinses */
        ewModell ? 'Zins passt nur eingeschränkt' : null,
      ],
      sichtbar: unterA + (lzsWegOffen ? lzsQuelle : ''),
      inhalt: absatz('Reinertrag ' + eur(e.reinertrag_pa_eur) + ' p. a.'
          + (e.bodenwert_fehlt ? ' · <b>ohne Bodenwert gerechnet</b>' : '')
          + (e.indikativ_wegen_zins && e.liegenschaftszins_herkunft
              ? ' · <b>insoweit indikativ</b> (Zins: ' + esc(e.liegenschaftszins_herkunft.etikett) + ')' : '')
          + (ewMiete ? ' · ' + ewMiete : '')
          + (ewBand ? ' · ' + ewBand : ''))
        /* v2600 · E2/E3/E4/E10 · besondere Merkmale, vorläufig, Spanne, Liquidationshinweis */
        + ewZusatz(e).map(function (t) { return absatz(esc(t)); }).join('')
        + (ewModell ? absatz('<b>Zins passt nur eingeschränkt</b> (' + esc(e.modellpruefung.kurz.replace(/^Zins passt nur eingeschränkt: /, '')) + ')') : '')
        + lzsFormel
        + (lzsWegOffen ? '' : lzsQuelle)
        + rechenweg(e.staffel)
        + vorbehalt(ewModell ? 'Modellprüfung des Liegenschaftszinses: ' + e.modellpruefung.text : null)
        + (fuehrt === 'ertragswert' ? fuehrGrund : '')
        + erklaerung('ertrag'),
    }));
  } else if (!e.nicht_ausgewiesen && zvLeerZeigen('ertragswert')) {
    /* v2800 · Code-Gründe als Satz mit Ort im Formular */
    zeilen.push(zeile('Ertragswert', esc(ewGrundText(e) || 'nicht ausgewiesen')
      + (lzsZeile ? '<span class="wv-zeile-zus">' + lzsZeile + '</span>' : ''))
      + unterA + lzsFormel + lzsQuelle);
  }

  /* v3043 · nicht maßgeblicher Sachwert: eine Zeile „entfällt" statt Karte */
  var swQuelle = quelleBlock(sw.sachwertfaktor_quelle_link);
  if (sw.available) {
    var swFaktor = (function () {
      /* v1143b · `sachwertfaktor` ist ein Objekt { wert, stufe, quelle } oder eine Zahl */
      var f = sw.sachwertfaktor;
      var z = (f && typeof f === 'object') ? f.wert : f;
      var s = (f && typeof f === 'object') ? f.stufe : null;
      if (z == null) return '';
      return ' · Faktor ' + deZahl(z) + (s ? ' · Stufe ' + s : '');
    })();
    var swHerkunft = sw.pauschal   /* v2390 · vereinfachter Sachwert, nicht im Vergleich */
      ? 'vereinfachter Sachwert (Pauschalansatz), vorläufig · kein Marktwert'
      : sw.marktangepasst
        ? 'marktangepasst' + swFaktor
        : (sw.sachwertfaktor_standard
            ? 'vorläufig · Sachwertfaktor ' + deZahl(sw.sachwertfaktor_standard) + ' (Standard, ohne Marktanpassung)'
            : 'vorläufig · ohne Sachwertfaktor, kein Marktwert');
    karten.push(karte({
      titel: 'Sachwert', wert: eur(sw.value_eur), herkunft: swHerkunft,
      fuehrend: fuehrt === 'sachwert',
      zweit: fuehrt !== 'sachwert' && (zv ? zvStuetzt('sachwert') : !!(vw && (vw.weitere || []).indexOf('sachwert') >= 0)),
      zweitText: zvBadge,
      /* v1106-WQLS · ohne Marktanpassung ist der Weg zum Sachwertfaktor die Auskunft — offen */
      sichtbar: sw.marktangepasst ? '' : swQuelle,
      inhalt: (sw.pauschal && sw.fehlt && sw.fehlt.length ? absatz('Es fehlt: ' + esc(sw.fehlt.join(', ')) + '.') : '')
        + (sw.marktangepasst ? swQuelle : '')
        + rechenweg(sw.staffel)
        + (sw.aussenanlagen_modell && sw.aussenanlagen_modell.satz ? absatz(esc(sw.aussenanlagen_modell.satz)) : '')   /* v5300h2 */
        + vorbehalt(!sw.marktangepasst ? (sw.sachwertfaktor_hinweis || null) : null)
        + (fuehrt === 'sachwert' ? fuehrGrund : '')
        + erklaerung('sach'),
    }));
  } else if (sw.nicht_ausgewiesen || (zv && sw.nicht_massgeblich)) {
    /* v6120 · drittes bzw. nicht maßgebliches Verfahren: keine Zeile, der Grund steht beim stützenden Verfahren */
  } else if (sw.nicht_massgeblich) {
    zeilen.push(zeile('Sachwert', 'entfällt — ' + esc(sw.grund || 'für dieses Objekt nicht maßgeblich')));
  } else if (zvLeerZeigen('sachwert')) {
    zeilen.push(zeile('Sachwert', esc(sw.grund || 'nicht ausgewiesen')) + swQuelle);
  }
  /* v6120 · ohne stützendes Verfahren sichtbar, warum (nicht nur im Aufklapper der führenden Karte) */
  if (zv && zv.fuehrend && !zv.stuetzend && vw && vw.stuetzend_grund) {
    zeilen.push(zeile('Stützend', 'kein stützendes Verfahren. ' + esc(vw.stuetzend_grund)));
  }

  /* v2367/v3041 · Gegenprobe aus den Kauffällen des Gutachterausschusses — eigene Karte */
  if (g && (g.wert_kaufpreis_mittel_eur || g.wert_rohertragsfaktor_eur)) {
    var gTeile = [];
    if (g.wert_rohertragsfaktor_eur) gTeile.push('Rohertragsfaktor ' + deZahl(g.rohertragsfaktor) + ' × ' + deEur(g.rohertrag_eur)
      + (g.rohertrag_basis ? ' (' + esc(g.rohertrag_basis) + ')' : '') + ' = ' + deEur(g.wert_rohertragsfaktor_eur));
    if (g.wert_kaufpreis_mittel_eur) gTeile.push('Ø Kaufpreis ' + deEur(g.kaufpreis_eur_qm_mittel).replace(' €', ' €/m²') + ' × Wohnfläche = ' + deEur(g.wert_kaufpreis_mittel_eur)
      + (g.kaufpreis_vertraege ? ' (' + g.kaufpreis_vertraege + ' Kauffälle' + (g.quelle_kennzahl === 'liegenschaftszinssatz' ? ' des Liegenschaftszinses' : '') + ')' : ''));
    var gJahr = g.datengrundlage_jahr || g.berichtsjahr || null;
    karten.push(karte({
      titel: 'Gegenprobe Kauffälle',
      wert: eur(g.wert_kaufpreis_mittel_eur || g.wert_rohertragsfaktor_eur),
      herkunft: g.wert_kaufpreis_mittel_eur
        ? 'Ø Kaufpreis ' + deEur(g.kaufpreis_eur_qm_mittel).replace(' €', ' €/m²') + ' × Wohnfläche'
        : 'Rohertragsfaktor ' + deZahl(g.rohertragsfaktor) + ' × Rohertrag',
      label: 'Woher kommt das?',
      inhalt: absatz('Gegenprobe aus Kauffällen des Gutachterausschusses'
          + (g.ausschuss ? ' (' + esc(g.ausschuss) + ')' : '')
          + (gJahr ? ', ' + esc(String(gJahr)) : '') + ': ' + gTeile.join(' · ') + '.')
        + (g.hinweis ? absatz(esc(g.hinweis)) : '')
        + (g.quelle_url ? absatz('<a href="' + esc(g.quelle_url) + '" target="_blank" rel="noopener">zur Quelle</a>'
            + (g.seite ? ' (S. ' + esc(String(g.seite)) + ')' : '')) : ''),
    }));
  }

  /* v2380 · kein führendes Verfahren: warum, und der Weg */
  if (vw && !vw.verfahren && vw.nicht_gerechnet) {
    zeilen.push(zeile('Führend', 'Kein führendes Verfahren ausgewiesen. ' + esc(vw.weg || '')));
  }

  /* v2367 · auf welcher Miete der Ertragswert steht — als kleine Karte */
  var mieteKarte = (e.available && e.miete_qm != null)
    ? karte({
        klein: true, titel: 'Miete im Ertragswert', wert: deZahl(e.miete_qm) + ' €/m²',
        herkunft: /Ist-Miete/.test(e.miete_quelle || '')
          ? 'Ist-Miete, soweit marktüblich' + (e.miete_band && e.miete_band.band_pct ? ' (± ' + e.miete_band.band_pct + ' % um die Vergleichsmiete)' : '')
          : esc(e.miete_quelle || 'marktübliche Miete'),
        label: 'Woher kommt das?',
        inhalt: ewBand ? absatz(ewBand + '.') : '',
      })
    : '';
  /* v5300h2 · Erbbaurecht neben dem Bodenwert: der Wert des Rechts, am führenden Verfahren gerechnet
     (ReportOrchestrator, cross_check.erbbaurecht), vorläufig ohne Bodenwert, wenn Vertragsdaten fehlen */
  var ebx = cc.erbbaurecht || d.erbbaurecht || null;
  /* v5320e3 · Marcel 30.11.2026: Begriff als Tooltip (eigenes Dokument, deshalb title statt tooltip-engine) */
  function ERB_BEGRIFF(t) { return '<span title="' + ERB_TIP + '" tabindex="0" style="border-bottom:1px dotted currentColor;cursor:help">' + t + '</span>'; }
  var EBN = { sachwert: 'Sachwert', ertragswert: 'Ertragswert', vergleichswert: 'Vergleichswert', marktpreisindikation: 'Marktpreisindikation' };
  /* v5340e4 · Rechenweg Zeile für Zeile (lib/erbbaurecht.js rechenweg), in derselben Tabelle wie die anderen Rechenwege */
  function erbStaffel(rw) {
    if (!rw || !Array.isArray(rw.zeilen)) return null;
    return rw.zeilen.map(function (z, i) {
      var t = String(z.text || ''), k = t.indexOf(': ');
      var op = z.art === 'minus' ? '− ' : z.art === 'plus' ? '+ ' : z.art === 'ergebnis' ? '= ' : '';
      var anz = z.betrag == null ? '' : z.einheit === 'faktor' ? String(Math.round(z.betrag * 1000) / 1000).replace('.', ',')
        : eur(Math.abs(z.betrag)) + (z.einheit === 'eur_jahr' ? ' je Jahr' : '');
      return { pos: op + (k > 0 ? t.slice(0, k) : t), detail: k > 0 ? t.slice(k + 2) : null, anzeige: anz, summe: z.art === 'ergebnis' && i === rw.zeilen.length - 1 };
    });
  }
  var ebSt = ebx && ebx.ok ? erbStaffel(ebx.rechenweg) : null;
  var erbKarte = (ebx && ebx.ok)
    ? karte({
        klein: true, klasse: 'wv-erbbau', titel: ERB_BEGRIFF('Erbbaurecht') + (ebx.vorlaeufig ? ' · vorläufig' : ''),
        wert: eur(ebx.erbbaurechtswert),
        herkunft: ebx.vorlaeufig
          ? 'ohne Bodenwert, aus dem ' + esc(EBN[ebx.basis] || 'Marktwert') + (ebx.volleigentum_eur != null ? ' von ' + eur(ebx.volleigentum_eur) : '')
          : (ebx.weg === 'koeffizient' ? 'Erbbaurechtskoeffizient' : '§ 50 ImmoWertV') + ', Abschlag ' + eur(ebx.abschlag)
            + (ebx.basis ? ' vom ' + esc(EBN[ebx.basis] || '') : ''),
        sichtbar: '<div class="wv-quelle">' + esc((ebx.hinweise || [])[0] || '') + '</div>',
        label: 'Woher kommt das?',
        inhalt: (ebSt ? rechenweg(ebSt) + absatz('Rechenweg nach § 50 ImmoWertV und ImmoWertA 50.') : '')
          + (ebx.hinweise || []).slice(1).map(function (h) { return absatz(esc(h)); }).join('')
          + absatz(esc((ebx.annahmen && ebx.annahmen.quelle) || '')),
      })
    : '';
  var fuehrPill = fuehrt
    ? '<span class="wv-pill" title="' + esc(vw.grund || '') + '">Führend: ' + esc(VW_KURZ[fuehrt] || fuehrt)
      + (vw.basis === 'angebote' && fuehrt === 'vergleichswert' ? ' · indikativ' : '') + '</span>'   /* v3242 */
    : '';

  box.innerHTML =
    '<div class="wv-kopf"><h3 class="wv-h">Wertermittlung</h3>' + fuehrPill + '</div>'
    + '<div class="wv-g">' + karten.join('') + '</div>'
    + (zeilen.length ? '<div class="wv-zeilen">' + zeilen.join('') + '</div>' : '')
    + '<div class="wv-g2">' + bodenKarte + mieteKarte + erbKarte + '</div>'
    /* === v1107-WNACH - DIE NAMENSNENNUNG IST EINE AUFLAGE ==============
       Wo eine Zahl unter dl-de/by-2-0 steht, gehoert ihr Quellenvermerk
       sichtbar dazu. Genannt wird nur, was in diesem Bericht wirklich steckt.
       v3050: bleibt offen (nicht eingeklappt), kompakt am Ende. */
    + (function () {
        var qn = (cc && cc.quellen_nachweis) || [];
        if (!qn.length) return '';
        /* v1402 · der Jahrgang gehört zur Namensnennung, ab vier Jahren ausdrücklich benannt
           (§ 10 ImmoWertV, Modellkonformität zum Wertermittlungsstichtag). */
        var jetzt = new Date().getFullYear();
        return '<div class="wv-nachweis"><b>Quellennachweis</b>'
          + qn.map(function (q) {
              var alt = q.jahrgang ? (jetzt - Number(q.jahrgang)) : null;
              return '<div class="wv-nw-z">' + esc(q.vermerk)
                + ((q.kennzahlen && q.kennzahlen.length)
                    ? ' <span class="wv-nw-kz">(' + esc(q.kennzahlen.join(' und ')) + ')</span>'
                    : '')
                + (q.jahrgang
                    ? ' <span class="wv-nw-jg' + (alt != null && alt >= 4 ? ' wv-nw-alt' : '') + '">'
                      + 'Berichtsjahr ' + esc(String(q.jahrgang))
                      + (alt != null && alt >= 4
                          ? ' · ' + alt + ' Jahre alt — zum heutigen Stichtag nur eingeschränkt modellkonform'
                          : '')
                      + '</span>'
                    : '')
                /* v1409 · die Lizenz gehört sichtbar dazu — fehlt sie, fällt es auf */
                + ' <span class="wv-nw-liz' + (q.lizenz ? '' : ' wv-nw-liz-offen') + '">'
                +   (q.lizenz ? esc(q.lizenz) : 'Lizenz nicht hinterlegt')
                + '</span>'
                + (q.url ? '<br><a href="' + esc(q.url) + '" target="_blank"'
                           + ' rel="noopener">' + esc(q.url) + '</a>' : '')
                + '</div>';
            }).join('')
          + '</div>';
      })()
    + '<p class="wv-fuss">Indikative Wertermittlung, kein Verkehrswertgutachten nach § 194 BauGB.</p>';

  if (!document.getElementById('wv-css')) {
    var st = document.createElement('style'); st.id = 'wv-css';
    st.textContent = '#wv-box .wv-kopf{display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;margin:22px 0 12px}'
      + '#wv-box .wv-h{margin:0;font-size:12px;letter-spacing:.05em;text-transform:uppercase;opacity:.65}'
      + '#wv-box .wv-pill{font:600 12px/1 Inter,system-ui,sans-serif;padding:7px 12px;border-radius:999px;'
      + '  background:var(--gold-soft,color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 14%, transparent));color:var(--wl-c9a84c,#C9A84C);'
      + '  border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 40%, transparent)}'
      /* Karten: Zahl groß, eine Zeile Herkunft. auto-fit trägt 2 bis 5 Karten. */
      + '#wv-box .wv-g{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:14px}'
      + '#wv-box .wv-g2{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:14px;margin-top:14px}'
      + '#wv-box .wv-k,#wv-box .wv-kk{padding:18px 20px;border:1px solid var(--line,rgba(128,128,128,.22));border-radius:14px;'
      + '  background:var(--panel,transparent);display:flex;flex-direction:column;gap:6px;min-width:0}'
      + '#wv-box .wv-kk{padding:14px 18px;border-radius:12px}'
      + '#wv-box .wv-k-fuehrend{border:2px solid var(--wl-c9a84c,#C9A84C);background:var(--gold-soft,color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 10%, transparent))}'
      + '#wv-box .wv-kopfz{display:flex;justify-content:space-between;align-items:center;gap:8px}'
      + "#wv-box .wv-t{font:700 11px/1.3 'JetBrains Mono',monospace;letter-spacing:.14em;text-transform:uppercase;opacity:.7}"
      + "#wv-box .wv-badge{font:700 10.5px/1 'JetBrains Mono',monospace;padding:4px 7px;border-radius:6px;white-space:nowrap;"
      + '  background:var(--wl-c9a84c,#C9A84C);color:var(--obsidian,#050505)}'
      + '#wv-box .wv-badge-2{background:transparent;color:var(--wl-c9a84c,#C9A84C);border:1px solid var(--wl-c9a84c,#C9A84C)}'
      /* v1141d · eine Zahl, die man in zwei Zeilen liest, liest man falsch — nowrap */
      + "#wv-box .wv-v{font:700 32px/1.1 'Space Grotesk',sans-serif;letter-spacing:-.02em;white-space:nowrap;margin:2px 0}"
      + "#wv-box .wv-kk .wv-v{font-size:22px}"
      + '#wv-box .wv-s{font-size:13px;line-height:1.45;opacity:.75}'
      + '#wv-box .wv-marken{display:flex;flex-wrap:wrap;gap:6px}'
      + '#wv-box .wv-marke{font-size:11px;font-weight:600;padding:3px 8px;border-radius:999px;'
      + '  border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 45%, transparent);'
      + '  background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 8%, transparent)}'
      /* der eine Aufklapper je Karte */
      + '#wv-box .wv-auf{margin-top:6px;border-top:1px solid var(--line,rgba(128,128,128,.22));padding-top:10px}'
      + '#wv-box .wv-auf > summary{list-style:none}'
      + '#wv-box .wv-auf > summary::-webkit-details-marker{display:none}'
      + '#wv-box .wv-mehr{font-size:12.5px;font-weight:600;cursor:pointer;color:var(--wl-c9a84c,#C9A84C)}'
      + '#wv-box .wv-erk{margin-top:9px;font-size:12px;line-height:1.55;opacity:.9}'
      + '#wv-box .wv-abs{margin:0 0 7px}'
      + '#wv-box .wv-erkl{opacity:.8}'
      /* eine Zeile statt einer Karte: entfällt / ohne Wert */
      + '#wv-box .wv-zeilen{display:flex;flex-direction:column;gap:8px;margin-top:14px}'
      + '#wv-box .wv-zeile{display:flex;gap:12px;align-items:baseline;padding:11px 16px;border-radius:10px;font-size:13px;line-height:1.5;'
      + '  background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 8%, transparent)}'
      + "#wv-box .wv-zeile-t{font:700 11px/1.5 'JetBrains Mono',monospace;letter-spacing:.1em;text-transform:uppercase;white-space:nowrap;opacity:.8}"
      + '#wv-box .wv-zeile-x{min-width:0;overflow-wrap:anywhere}'
      + '#wv-box .wv-zeile-zus{display:block;font-size:12px;opacity:.75;margin-top:2px}'
      + '#wv-box .wv-zeile a{color:var(--wl-c9a84c,#c9a84c);text-decoration:underline}'
      + '#wv-box .wv-fuss{margin:14px 0 0;font-size:11.5px;line-height:1.5;opacity:.6}'
      /* v1099b-WQL · der Quellenhinweis leiser als die Zahl, aber nicht versteckt */
      + '#wv-box .wv-quelle{margin-top:4px;padding:7px 10px;border-radius:7px;'
      + '  background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 6%, transparent);border-left:3px solid var(--wl-c9a84c,#c9a84c);'
      + '  font-size:11.5px;line-height:1.5;opacity:.9}'
      + '#wv-box .wv-quelle a{color:var(--wl-c9a84c,#c9a84c);text-decoration:underline;'
      + '  white-space:nowrap}'
      + '#wv-box .wv-erk a{color:var(--wl-c9a84c,#c9a84c);text-decoration:underline}'
      + '#wv-box .wv-quelle-hw{display:block;margin-top:3px;font-size:10.5px;opacity:.7}'
      /* v1107-WNACH - leiser als der Quellenhinweis, aber lesbar */
      + '#wv-box .wv-nachweis{margin-top:16px;padding:10px 12px;border-radius:8px;'
      + '  border:1px solid rgba(128,128,128,.2);font-size:11px;line-height:1.5;opacity:.85}'
      + '#wv-box .wv-nachweis b{display:block;margin-bottom:5px;font-size:11px;'
      + '  letter-spacing:.04em;text-transform:uppercase;opacity:.7}'
      + '#wv-box .wv-nw-z{margin-top:4px}'
      + '#wv-box .wv-nw-kz{opacity:.65}'
      /* v1402: Rot ist hier eine Statusfarbe und bleibt in jeder Marke dieselbe. */
      + '#wv-box .wv-nw-jg{opacity:.65;white-space:nowrap}'
      + '#wv-box .wv-nw-alt{opacity:1;color:#B8625C;white-space:normal}'
      + '#wv-box .wv-nw-liz{opacity:.6;white-space:nowrap}'
      + '#wv-box .wv-nw-liz-offen{opacity:1;color:#B8625C;white-space:normal}'
      + '#wv-box .wv-nachweis a{color:var(--wl-c9a84c,#c9a84c);text-decoration:underline;'
      + '  word-break:break-all}'
      /* v1198b · Der Grund, warum kein Bodenwert dasteht. */
      + '#wv-box .wv-bwgrund{margin-top:4px;padding:9px 11px;border-radius:8px;font-size:11.5px;line-height:1.55;border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 32%, transparent);background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 9%, transparent)}'
      /* v1141-RW · Rechenweg: links darf brechen, die Zahlenspalte bleibt nowrap und tabellarisch */
      + '#wv-box .wv-rw{width:100%;border-collapse:collapse;font-size:11.5px;margin:2px 0 8px}'
      + '#wv-box .wv-rw td{padding:3px 0;vertical-align:top;overflow-wrap:anywhere}'
      + '#wv-box .wv-rw td:last-child{text-align:right;white-space:nowrap;padding-left:10px;'
      + 'font-variant-numeric:tabular-nums;width:1%}'
      + '#wv-box .wv-rw-s td{font-weight:600;border-top:1px solid rgba(128,128,128,.28);padding-top:5px}'
      + '#wv-box .wv-rw-s td:last-child{color:var(--wl-c9a84c,#C9A84C)}'
      + '#wv-box .wv-rw-d{font-size:10px;line-height:1.4;opacity:.6;margin-top:2px;font-weight:400}'
      + '#wv-box .wv-vb{font-size:11.5px;line-height:1.5}'
      + '@media (max-width:640px){#wv-box .wv-v{font-size:28px}#wv-box .wv-zeile{flex-direction:column;gap:2px}}';
    document.head.appendChild(st);
  }
  wrap.appendChild(box);

  /* v1141-RW: die Beschriftung folgt dem Zustand (▸ zu, ▾ auf) */
  box.querySelectorAll('details.wv-auf').forEach(function (dt) {
    dt.addEventListener('toggle', function () {
      var m = dt.querySelector('summary.wv-mehr');
      if (m) m.textContent = (dt.open ? '▾' : '▸') + ' ' + m.getAttribute('data-label');
    });
  });
}

/* v3010 · Wertermittlungsstichtag (Marcel 27.10.2026): oben in Web und PDF. Ohne eigenen
   Stichtag ist es der Tag der Berichtserstellung (meta.generated_at). */
function _wstText(d) {
  const w = (d && d.wertermittlungsstichtag) || null;
  const iso = (w && w.datum) || (d && d.meta && d.meta.generated_at ? String(d.meta.generated_at).slice(0, 10) : null);
  if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return null;
  const t = iso.slice(8, 10) + '.' + iso.slice(5, 7) + '.' + iso.slice(0, 4);
  return { text: 'Wertermittlungsstichtag: ' + t, zusatz: w && w.eigen ? 'eigene Angabe'
    : (w && w.verworfen ? 'Tag der Berichtserstellung (Angabe „' + w.verworfen + '“ liegt in der Zukunft oder ist kein Datum)' : 'Tag der Berichtserstellung') };
}
/* v5290f5 · Kundentext ohne Gedankenstrich und Semikolon (Marcel 12.11.2026). Gemessen 30.11.2026 (P1): die Herkunftszeile
   „… gemessen 25,1 %, gedeckelt …“ und der Rechenweg im PDF trugen beides, sie kommen als fertiger Text aus dem mb-Backend
   (ValuationService, gutachterausschuss, kappung …), dazu Texte dieser Datei. Statt jede Zeichenkette einzeln: EINE Regel für
   alles, was der Kunde sieht, im Web (Textknoten unter #resultPanel) und im PDF (doc.text). Zahl/Betrag – Zahl wird „bis“,
   sonst Komma, Semikolon wird Komma, HTML-Entitäten bleiben. Ein Strich allein (leere Zelle „–“) bleibt. Rechnung unverändert. */
function _mbKundentext(s) {
  if (typeof s !== 'string' || !/[–—;]/.test(s)) return s;
  return s
    .replace(/([\d€%²])\s+[–—]\s+(?=[\d])/g, '$1 bis ')
    .replace(/(\S)\s+[–—]\s+(?=\S)/g, '$1, ')
    .replace(/(\S)\s+[–—]\s*$/g, '$1')
    .replace(/^\s+[–—]\s+(?=\S)/, ': ')   /* Strich am Anfang eines Textknotens, etwa nach <b>…</b> */
    .replace(/(&#?\w+)?;\s+/g, function (m, ent) { return ent ? m : ', '; })
    .replace(/;$/g, '.')
    .replace(/,\s*,/g, ',')
    .replace(/,\s*\./g, '.');
}
window._mbKundentext = _mbKundentext;
function _mbKundentextKnoten(wurzel) {
  if (!wurzel || !document.createTreeWalker) return;
  const tw = document.createTreeWalker(wurzel, NodeFilter.SHOW_TEXT, null);
  let n; while ((n = tw.nextNode())) {
    const p = n.parentNode; if (!p || /^(SCRIPT|STYLE|TEXTAREA|CODE)$/.test(p.nodeName)) continue;
    const v = n.nodeValue; if (!v || !/[–—;]/.test(v)) continue;
    const w = _mbKundentext(v); if (w !== v) n.nodeValue = w;
  }
}
function _mbKundentextWache() {
  const host = $('resultPanel'); if (!host || host._dpKtWache) return;
  host._dpKtWache = true;
  _mbKundentextKnoten(host);
  try { new MutationObserver(function () { _mbKundentextKnoten(host); }).observe(host, { childList: true, subtree: true, characterData: true }); } catch (e) {}
}
function render(out) {
  const d = out.data;
  try { _mbKundentextWache(); } catch (e) {}
  try { fillFormFromOut(d); } catch (e) { /* Formular-Befuellung optional */ }
  $('placeholder').classList.add('hide');
  $('resultBody').classList.remove('hide');
  $('reportPanel').classList.remove('hide');
  /* v3010 · Wertermittlungsstichtag oben im Ergebnis */
  try {
    const _w = _wstText(d), _rb = $('resultBody');
    let _z = $('wstZeile');
    if (_rb && _w) {
      if (!_z) { _z = document.createElement('div'); _z.id = 'wstZeile'; _rb.insertBefore(_z, _rb.firstChild); }
      _z.style.cssText = 'font-size:12.5px;margin:0 0 10px;opacity:.85';
      _z.innerHTML = ''; const _b = document.createElement('b'); _b.textContent = _w.text; const _s = document.createElement('span'); _s.style.opacity = '.7'; _s.textContent = ' · ' + _w.zusatz; _z.appendChild(_b); _z.appendChild(_s);
    } else if (_z) _z.remove();
  } catch (e) { /* Anzeige darf den Bericht nie kippen */ }

  /* WKIV-1 · Die KI-Gegenrechnung stand seit v1021 im Bericht unter
   * ki_gegenrechnung, wurde aber nirgends dargestellt. Auch eingeschaltet
   * sah man nur eine Zeile im Log. */
  try { _renderGegenrechnung(d); } catch (e) { /* Anzeige darf nie kippen */ }

  /* WERG27-1 · Bodenwert und Wertverfahren im Ergebnis. */
  try { _renderWertverfahren(d); } catch (e) { /* Anzeige darf den Bericht nie kippen */ }

  // v565-no-mbcard: Mini-Marktbewertung-Karte entfernt (echte Tachos via renderValuation bleiben)
  try { var _h = $('mbCard'); if (_h) _h.style.display = 'none'; } catch (e) {}

  // DealScore-2-Box: echter DS2 (bei .dpkt) oder vereinfachter Hinweis (manuell)
  const dm = $('dsMeta');
  if (dm) {
    const m = d.dealscore_meta;
    if (m && !m.simplified) {
      const k = m.kpis || {};
      const kpiChips = [
        k.dscr != null ? ['DSCR', k.dscr.toFixed ? k.dscr.toFixed(2) : k.dscr] : null,
        k.ltv_pct != null ? ['LTV', Math.round(k.ltv_pct) + ' %'] : null,
        k.cashflow_monthly != null ? ['Cashflow', Math.round(k.cashflow_monthly) + ' €/M'] : null,
      ].filter(Boolean).map(([n, v]) =>
        `<span style="background:#1a1a1f;border:1px solid #2a2a30;border-radius:8px;padding:4px 10px;font-size:12px;color:#cfcfd6;">${n}: <b style="color:#fff;">${v}</b></span>`).join(' ');
      dm.classList.remove('hide');
      dm.innerHTML = `<div style="background:linear-gradient(135deg,#16210f,#1a1a1f);border:1px solid var(--wl-c9a84c, #C9A84C);border-radius:12px;padding:14px 16px;">
        <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
          <span style="font-family:'Space Grotesk';font-weight:700;font-size:22px;color:var(--wl-c9a84c, #C9A84C);">DealScore 2: ${m.value}</span>
          <span style="font-size:12px;color:#8a8a93;">aus DealPilot übernommen${m.kpis_complete ? ' · vollständige Finanzierungsdaten' : ''}</span>
        </div>
        ${kpiChips ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">${kpiChips}</div>` : ''}
        <div style="font-size:11px;color:#6a6a72;margin-top:8px;">Markt-Score dieses Berichts (ohne Finanzierung): ${m.market_score}</div>
      </div>`;
    } else if (m && m.simplified) {
      dm.classList.remove('hide');
      dm.innerHTML = `<div style="background:#16161b;border:1px solid #2a2a30;border-radius:12px;padding:12px 14px;">
        <span style="font-size:13px;color:#cfcfd6;"><b>Vereinfachter Score</b>: ${m.note}</span></div>`;
    } else dm.classList.add('hide');
  }


  const cn = $('costNote');
  if (cn) {
    const ge = out.cost && out.cost.geomap_eur;
    if (ge != null) {
      cn.textContent = ge === 0
        ? '' /* v565-no-share: Kostenzeile entfernt */
        : ''
          + (out.cost.geomap_balance_eur != null ? '  ·  Restguthaben ' + out.cost.geomap_balance_eur.toFixed(2).replace('.', ',') + ' €' : '');
    } else cn.textContent = '';
  }

  // Objektkarte: im Dashboard NUR die interaktive Leaflet-Karte (#map) zeigen.
  // Die Geoapify-Static-Map (#objImage) bleibt ausgeblendet – sie wird weiterhin
  // fürs PDF genutzt (d.object_image), war im Dashboard aber eine Dopplung.
  const img = $('objImage');
  img.classList.add('hide'); img.removeAttribute('src');

  // Objektkarte / Stammdaten-Überblick (Obsidian + Partikel) – "welches Objekt ist das?"
  const osEl = $('objSummary');
  if (osEl) { osEl.classList.add('hide'); } /* v569-appbeh: Objektkarte aus */
  if (false) {
    const rf = d.ref || {}, adr = (d.address && d.address.formatted) || rf.address || '–';
    const chip = (t) => `<span style="display:inline-block;background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 8%, transparent);border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 35%, transparent);color:#e7e2d4;border-radius:999px;padding:3px 10px;font-size:11.5px;font-family:'JetBrains Mono';">${t}</span>`;
    const facts = [
      rf.property_type, rf.living_area ? rf.living_area + ' m²' : null, rf.rooms ? rf.rooms + ' Zi.' : null,
      rf.build_year ? 'Bj. ' + rf.build_year : null, rf.floor != null ? rf.floor + '. Etage' : null,
      rf.energy_class ? 'Energie ' + rf.energy_class : null, rf.condition ? 'Zustand ' + rf.condition : null,
      rf.quality ? 'Ausstattung ' + rf.quality : null,
      rf.modernization ? 'Modernisierung ' + rf.modernization + (rf.modernization_year ? ' (' + rf.modernization_year + ')' : '') : null,
      rf.bathrooms ? rf.bathrooms + ' Bad' + (rf.bathrooms > 1 ? 'ezimmer' : '') : null,
      rf.balcony_area ? 'Balkon/Terrasse ' + rf.balcony_area + ' m²' : null,
      rf.garden_area ? 'Garten ' + rf.garden_area + ' m²' : null,
      rf.plot_area ? 'Grundstück ' + rf.plot_area + ' m²' : null,
      rf.units ? rf.units + ' Wohneinheiten' : null,
      (rf.garages || rf.outdoor_spaces || rf.outdoor_parking) ? 'Stellplätze ' + [(rf.garages ? rf.garages + ' Garage/TG' : null), ((rf.outdoor_spaces || rf.outdoor_parking) ? (rf.outdoor_spaces || rf.outdoor_parking) + ' außen' : null)].filter(Boolean).join(' · ') : null,
      rf.elevator ? 'Aufzug' : null,
      rf.usage ? 'Nutzung ' + rf.usage : null,
      rf.purchase_price ? 'Kaufpreis ' + fmt(rf.purchase_price, ' €') : null,
      rf.monthly_net_rent ? 'Miete ' + fmt(rf.monthly_net_rent, ' €') : null,
    ].filter(Boolean);
    osEl.classList.remove('hide');
    osEl.style.cssText = 'position:relative;overflow:hidden;margin-bottom:16px;padding:16px 18px;border-radius:14px;'
      + 'border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 35%, transparent);background-color:#070708;background-image:'
      + 'radial-gradient(circle at 18% 22%,color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 13%, transparent),transparent 42%),'
      + 'radial-gradient(circle at 88% 78%,rgba(70,100,120,.12),transparent 46%),'
      + 'radial-gradient(rgba(255,255,255,.05) 1px,transparent 1px);'
      + 'background-size:auto,auto,22px 22px;';
    osEl.innerHTML = `
      <div style="font-size:10px;letter-spacing:1.4px;color:var(--wl-c9a84c, #C9A84C);font-weight:700;margin-bottom:4px;">OBJEKT</div>
      <div style="font-family:'Space Grotesk';font-weight:700;font-size:17px;color:#fff;margin-bottom:10px;">${adr}</div>
      <div style="display:flex;flex-wrap:wrap;gap:7px;">${facts.map(chip).join('')}</div>`;
  }

  // Score (Donut + Gauge, beide Optiken)
  const ds = d.deal_score || {};
  renderScore(d);

  // KPIs
  const mv = d.valuation.market_value || {}, y = d.valuation.yield || {}, inp = d.valuation.inputs || {};
  $('kMv').textContent = fmt(mv.estimated, ' €');
  /* v5300h2 · Marktpreisindikation im Erbbaurecht (Marcel 30.11.2026): Volleigentum X, im Erbbaurecht Y */
  try {
    var _ebm = d.erbbaurecht_mpi, _kv = $('kMv'), _alt = document.getElementById('kMvErb');
    if (_alt) _alt.remove();
    if (_ebm && _ebm.ok && _kv && _kv.parentNode) {
      var _z = document.createElement('div'); _z.id = 'kMvErb'; _z.className = 'sp';
      _z.textContent = 'für Volleigentum ' + fmt(mv.estimated, ' €') + ', im Erbbaurecht ' + fmt(Math.round(_ebm.erbbaurechtswert), ' €') + (_ebm.vorlaeufig ? ' (vorläufig)' : '');
      _z.title = ERB_TIP; _z.style.cursor = 'help';   /* v5320e3 */
      _kv.parentNode.appendChild(_z);
    }
  } catch (e) { /* nur Anzeige */ }
  /* v2273 · Dezimalkomma (stand „3.83 %“, „26.1“) */
  $('kYield').textContent = (y.gross_yield_pct != null ? String(y.gross_yield_pct).replace('.', ',') : '–') + ' %';
  $('kFactor').textContent = y.rent_multiplier != null ? String(y.rent_multiplier).replace('.', ',') : '–';
  $('kSqm').textContent = fmt(inp.price_per_sqm, ' €');
  $('kMrent').textContent = fmt(inp.market_rent_sqm, ' €');
  $('kDisc').textContent = (mv.discount_to_market_pct != null ? String(mv.discount_to_market_pct).replace('.', ',') : '–') + ' %';
  /* v877-kpi-spannen: Sub-Zeilen mit Spannen (nur wo Daten vorliegen) */
  (function(){
    var _sale = d.sale || {}, _rent = d.rent || {};
    var _set = function(id, txt){ var e = $(id); if (e) e.textContent = txt || ''; };
    var _r = function(n){ return Math.round(n); };
    _set('kMvSp', (mv.low != null && mv.high != null) ? ('Spanne ' + fmt(_r(mv.low), '\u2013') + fmt(_r(mv.high), ' \u20ac')) : '');
    _set('kSqmSp', (_sale.q25_per_sqm != null && _sale.q75_per_sqm != null) ? ('Median-Band ' + fmt(_r(_sale.q25_per_sqm), '\u2013') + fmt(_r(_sale.q75_per_sqm), ' \u20ac/m\u00b2')) : '');
    _set('kMrentSp', (_rent.q25_per_sqm != null && _rent.q75_per_sqm != null) ? (fmt(_r(_rent.q25_per_sqm), '\u2013') + fmt(_r(_rent.q75_per_sqm), ' \u20ac/m\u00b2')) : '');
    _set('kDiscSp', (mv.discount_to_market_pct != null) ? (mv.discount_to_market_pct >= 0 ? 'Kaufpreis unter Wert' : 'Kaufpreis \u00fcber Wert') : '');
  })();

  // Marktwert-/Marktmiete-Spanne + Lage-/Potenzialbewertung
  renderValuation(d);
  renderAssessment(d);
  renderHistory(d);
  renderMicro(d);
  renderObjectHistory(out);

  // Score-Komponenten im DealPilot-Stil: Label + tier-farbiger Balken + Wert/100 + erklärender Wert.
  const labels = { preisabschlag:'Preisabschlag', bruttorendite:'Bruttorendite', makrolage:'Makrolage',
    mikrolage:'Mikrolage', mietentwicklung:'Mietentwicklung', risiko:'Risiko' };
  const mvv = (d.valuation && d.valuation.market_value) || {};
  const yld = (d.valuation && d.valuation.yield) || {};
  /* v1197 · Der Untertitel der Mietentwicklung war fest verdrahtet.
     Er lautete IMMER „mangels Miet-Zeitreihe konservativ angesetzt" — auch
     dann, wenn eine Zeitreihe vorlag. Gemessen an einem echten Bericht:
     der Balken stand auf 100/100, was nur mit einer echten Zeitreihe
     zustande kommt, und daneben stand trotzdem „mangels Zeitreihe".
     Alle anderen Eintraege dieser Liste sind bedingt; dieser war es nicht.

     Jetzt kommt der Satz aus dem, was der Server ueber die Herkunft sagt:
     `ds.geschaetzt` (seit v1197) listet die Teilwerte, fuer die keine Zahl
     vorlag und ein neutraler Ersatz genommen wurde. Fehlt das Feld — alte
     Berichte aus der Datenbank kennen es nicht — wird nichts behauptet. */
  const geraten = Array.isArray(ds.geschaetzt) ? ds.geschaetzt : [];
  const subFor = {
    preisabschlag: mvv.discount_to_market_pct != null
      ? 'Kaufpreis ' + String(Math.abs(mvv.discount_to_market_pct)).replace('.', ',') + (mvv.discount_to_market_pct >= 0 ? ' % unter' : ' % über') + ' Marktwert'
      : null,
    bruttorendite: yld.gross_yield_pct != null ? String(yld.gross_yield_pct).replace('.', ',') + ' % Rendite · Faktor ' + (yld.rent_multiplier != null ? String(yld.rent_multiplier).replace('.', ',') : '–') : null,
    /* v2158 · Seit N62.4a mittelt der Makro-Score nur gemessene Kennzahlen;
       wie viele es sind, gehoert an die Zahl. Alte Berichte kennen das Feld nicht. */
    makrolage: (d.macro && d.macro.score != null)
      ? `Makro-Score ${d.macro.score}/100` + (d.macro.gemessen != null ? ` · aus ${d.macro.gemessen} von ${d.macro.moeglich || 6} Kennzahlen` : '')
      : null,
    mikrolage: (d.micro && d.micro.score != null) ? `Mikro-Score ${d.micro.score}/100` : null,
    mietentwicklung: (d.insights && d.insights.series && d.insights.series.rent_cagr_pct != null)
      ? `Miet-Zeitreihe: ${d.insights.series.rent_cagr_pct} % p. a.`
      : null,
    risiko: mvv.confidence_pct != null ? `Datenkonfidenz ${mvv.confidence_pct} %` : 'Markt-/Mietausfallrisiko',
  };
  /* Ein geratener Teilwert sagt das selbst — und ueberschreibt dabei jede
     andere Erklaerung, denn „keine Daten" ist die wichtigere Auskunft. */
  geraten.forEach(function (k) { subFor[k] = 'keine Daten — neutral angesetzt'; });
  $('scoreBars').innerHTML = Object.entries(ds.breakdown || {}).map(([k, v]) => {
    const col = _scoreCol(v);
    return `<div style="margin-bottom:13px;">
      <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:5px;">
        <span style="font-family:'Space Grotesk';font-weight:600;font-size:13.5px;color:#e8e8ea;">${labels[k] || k}</span>
        <span style="font-family:'JetBrains Mono';font-size:13px;color:${col};font-weight:600;">${v}<span style="color:#6a6a72;font-size:11px;"> / 100</span></span>
      </div>
      <div style="height:8px;background:#1c1c22;border-radius:999px;overflow:hidden;">
        <div style="height:100%;width:${Math.max(0, Math.min(100, v))}%;background:${col};border-radius:999px;box-shadow:0 0 8px ${col}66;transition:width .6s ease-out;"></div>
      </div>
      ${subFor[k] ? `<div style="font-size:11px;color:#7a7a82;margin-top:4px;">${subFor[k]}</div>` : ''}
    </div>`;
  }).join('');

  // Karte
  drawMap(d.address.lat, d.address.lon, d.sale.comparables || []);

  // Chart: Vergleichs-€/m² Verteilung vs. Objekt
  drawChart(d.sale, inp.price_per_sqm);

  // Bericht
  /* v2273 · hier stand der rohe Modus („· openai") samt Fehlertext des Dienstes im
     Kundenbild - Anbieter-Neutralität: kein Dienstleistername nach außen. */
  $('aiMode').textContent = out.ai_mode ? '· ' + (out.ai_mode === 'schnell' ? 'Kurzfassung' : 'KI-Auswertung') + (out.ai_error ? ' (Text nicht verfügbar)' : '') : '';
  $('reportMd').innerHTML = mdToHtml(out.report_md || '');
  try { _mbKundentextKnoten($('reportMd')); } catch (e) {}   /* v5320e3 · KI-Text liegt ausserhalb von #resultPanel, die Wache griff dort nicht (Bericht 628: 2 Semikolons) */
  /* v2387 · Stufe 1 (Schnellmodus) ist die Marktpreisindikation der Objektkarte -
     kein Bericht, kein PDF. Den Marktbericht gibt es ab Stufe 2. */
  try {
    var _st1 = out.ai_mode === 'schnell';
    if ($('pdfBtn')) $('pdfBtn').style.display = _st1 ? 'none' : '';
    /* v3177 · Profi-PDF nur mit Wertermittlung (Stufe 3) und nur, wo die Haupt-App das Modul hat */
    if ($('pdfProfiBtn')) {
      var _cc = out.data && out.data.cross_check;
      var _profiOk = !!(_cc && _cc.available && !_cc.nicht_im_umfang && out.report_id);
      var _hat = false; try { _hat = !!(window.parent && window.parent !== window && window.parent.DpProfi); } catch (e) {}
      $('pdfProfiBtn').style.display = 'none';   /* v5400d1 · „Als PDF exportieren“ ist jetzt dieses Design, ein zweiter Knopf entfällt */
      void _profiOk; void _hat;
    }
    if (_st1) $('reportMd').innerHTML = '<p><b>Stufe 1 · Marktpreisindikation.</b> Sie steht auf der Objektkarte in DealPilot. '
      + 'Einen Marktbericht mit Lage, Markt und Text gibt es ab <b>Stufe 2</b>, die Wertermittlung nach ImmoWertV in <b>Stufe 3</b>.</p>';
  } catch (e) {}
  window._lastOut = out;
  try { _renderMarktVerlauf(out).catch(function () {}); } catch (e) {}   /* v2542m */
  try { _installMbSaveObject(); } catch (e) {}
  try { if (out && out.object_key) _mbLoadReportsList({ key: out.object_key }); } catch (e) {}
  // Letzte Ausgabe lokal sichern (ohne grosse Karten) -> jederzeit gratis neu ladbar.
  try {
    const slim = Object.assign({}, out); delete slim._covMap; delete slim._lightMap; delete slim._mvVerlauf;
    localStorage.setItem('mb_last_out', JSON.stringify(slim));
    const _lb = document.getElementById('loadLastBtn'); if (_lb) _lb.style.display = '';
  } catch (e) { /* Quota o.ae. ignorieren */ }
  fillInputsFromReport(out);

  $('resultPanel').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// Konfidenz-Ampel: 0..1 -> Label, Farbe, Erklärung
/* v956-onesource
 * ──────────────────────────────────────────────────────────────────────────
 * EINE Quelle fuer Zahl, Farbe UND Text.
 *
 * Bis v955 gab es zwei Felder mit fast demselben Namen:
 *   mv.confidence       = sale.confidence  -> die ROHE Stichprobengroesse (~0,9)
 *   mv.confidence_pct   = kombiniert       -> Stichprobe x Eingaben x Streuung (47)
 * Der Header las confidence_pct ("Niedrig · 47 %"), die Karte las confidence
 * ("Hoch — Große Vergleichsstichprobe, belastbare Marktwertindikation").
 * Bis v948 lagen beide nah beieinander. v948 hat die eine ehrlich gemacht und
 * die andere stehen lassen -> 43 Punkte Widerspruch auf einem Bildschirm.
 *
 * Die Schwellen folgen jetzt dem Backend (ValuationService: 85/70/55), sonst
 * heisst dieselbe Zahl hier anders als dort.
 *
 * Und der Text ERKLAERT: "Niedrig" heisst nicht "schlechte Daten" — bei 822
 * Vergleichen ist die Stichprobe gross. Es heisst: die Vergleiche streuen so
 * weit, dass der Punktwert wenig aussagt. Das ist der Unterschied, den der
 * Nutzer verstehen muss, und genau den hat die alte Fassung verschwiegen.
 */
function confInfo(c, parts) {
  if (c == null) return null;
  var p = parts || {};
  var stichprobe = (p.marktdaten != null) ? p.marktdaten : null;
  var streuung   = (p.streuung   != null) ? p.streuung   : null;
  var eingaben   = (p.eingaben   != null) ? p.eingaben   : null;

  /* Woran liegt es? Der schwaechste Faktor bekommt das Wort. */
  function warum() {
    var g = [];
    if (streuung != null && streuung < 0.8) {
      g.push('die Vergleichsobjekte streuen weit auseinander — der Punktwert ist eine Orientierung, keine Aussage');
    }
    if (eingaben != null && eingaben < 0.95) g.push('es fehlen wertrelevante Objektangaben');
    if (stichprobe != null && stichprobe < 0.7) g.push('die Vergleichsstichprobe ist klein');
    if (!g.length) return '';
    return ' Grund: ' + g.join('; ') + '.';
  }
  function gut() {
    return (stichprobe != null && stichprobe >= 0.8)
      ? ' Die Vergleichsstichprobe selbst ist groß — die Unsicherheit kommt nicht aus zu wenig Daten.'
      : '';
  }

  if (c >= 0.85) return { label: 'Sehr hoch', color: '#3FA56C',
    text: 'Große, eng beieinander liegende Vergleichsstichprobe – belastbare Marktpreisindikation.' };
  if (c >= 0.70) return { label: 'Hoch', color: '#3FA56C',
    text: 'Solide Datenbasis mit überschaubarer Streuung – gute Indikation.' };
  if (c >= 0.55) return { label: 'Mittel', color: window._wlc('#C9A84C'),
    text: 'Als Orientierung zu verstehen, nicht als exakter Wert.' + warum() };
  return { label: 'Niedrig', color: '#B86250',
    text: 'Nur grobe Orientierung.' + warum() + gut()
        + ' Für Kalkulation und Beleihung ist das untere Ende der Spanne die belastbare Größe.' };
}

// ===== SVG-Visualisierungen (DealPilot-Stil) =====
// DealPilot-Statuslogik (aus Design-Handoff): >=70 gruen, 50-69 gold, <50 rot.
const DP_GREEN = '#3FA56C', DP_RED = '#B86250';
/* W40-pdf-svg: DP_GOLD war top-level und wurde beim LADEN ausgewertet — also
   vor dem Branding. Die Aufloesung sitzt jetzt in _scoreCol() (pro Render). */
function _scoreCol(s) { s = s || 0; return s >= 70 ? DP_GREEN : s >= 50 ? window._wlc('#C9A84C') : DP_RED; }
/* ── v1204 · Dieselbe Kette wie die Objektkarte der Haupt-App ─────────────
   Marcels Entscheidung vom 02.09.2026: „so wie in der Haupt-App."

   Vorher fehlten hier die beiden unteren Stufen: alles unter 50 hiess
   pauschal „Schwach", waehrend die Objektkarte (js/dashboard.js:390) bei
   35 noch einmal trennt und darunter KRITISCH sagt. Ein Objekt mit Score 12
   stand im Marktbericht damit in derselben Stufe wie eines mit 49.

   Woerter und Schwellen sind jetzt identisch mit der Karte; nur die
   Schreibweise unterscheidet sich, weil das hier eine 24-px-Ueberschrift
   ist und dort eine Versalien-Pille. Die Schwellen 85/70/50 decken sich
   ausserdem mit den Farbketten der Haupt-App (top/green/gold/red).

   Steht seit v1204 auch so in CLAUDE.md — dort stand bis dahin
   „STARK / SOLIDE / SCHWACH bei >= 70 / >= 50 / < 50", was weder die Karte
   noch sonst eine Stelle im Code war. */

/* v1205 · Eine Stelle fuer deutsche Dezimalzahlen im PDF und in der Ansicht.
   Rohe JS-Zahlen schreiben „2.56", der Rest des Dokuments „2,56" — und im
   Marktbericht standen beide Formen im selben Absatz. toLocaleString setzt
   zugleich den Tausenderpunkt richtig. */
function _deZahl(v) {
  const n = Number(v);
  return (v == null || !isFinite(n)) ? '–' : n.toLocaleString('de-DE');
}
/* ══ v1950 · DAS OBERSTE WORT HIESS HIER NOCH "Top" ═══════════════════
   Seit v1863 heisst die oberste Stufe "Sehr gut" - Marcels Entscheidung
   vom 04.10.2026 ("mit gut, sehr gut und dann halt die anderen"). Die
   Haupt-App fuehrt das Wort ueberall, der Marktbericht sagte weiter "Top":
   in der Ring-Pille, im Fliesstext UND im PDF, am selben Score.

   > v1203 hat hier schon einmal aufgeraeumt - damals hat `_scoreTier`
   > den abweichenden `ds.rating` des mb-Backends verdraengt, weil es
   > "sich mit der Haupt-App deckt". Das stimmte an dem Tag. Dann hat
   > v1863 das oberste Wort geaendert, und diese Stelle ist stehen
   > geblieben. **Wer eine Abweichung durch eine Kopie ersetzt, erbt die
   > Pflicht, die Kopie nachzuziehen** - und niemand erinnert ihn daran.

   Deshalb wird jetzt gelesen statt kopiert: `score-tiers.js` ist seit
   v1950 in der `index.html` dieses Dokuments eingebunden. Der Marktbericht
   ist ein EIGENES Dokument - die Skripte der Haupt-App wirken hier nicht,
   das Blatt muss ausdruecklich geladen werden.

   Der Rueckfall bleibt stehen, weil das PDF auch ohne die Datei richtig
   drucken muss - er fuehrt dieselben fuenf Worte, nicht mehr "Top".
   ══════════════════════════════════════════════════════════════════ */
function _scoreTier(s) {
  if (window.ScoreTier && typeof window.ScoreTier.stufe === 'function') {
    return window.ScoreTier.stufe(s).wort;
  }
  s = s || 0;
  return s >= 85 ? 'Sehr gut' : s >= 70 ? 'Gut' : s >= 50 ? 'Solide' : s >= 35 ? 'Schwach' : 'Kritisch';
}
// Donut-Ring im DealPilot-Stil: dicker Ring, tier-farbig, Score gross, Tier-Pille unten.
function svgDonut(score, conf) { /*v895-doublering*/
  const s = Math.max(0, Math.min(100, score || 0)), cx = 85, cy = 85, col = _scoreCol(s), tier = _scoreTier(s);
  const rO = 68, rI = 51, hasConf = (conf != null && !isNaN(conf)), cCol = window._wlc('#C9A84C');
  const arc = (r, pct) => {
    const p = Math.max(0, Math.min(100, pct || 0)), n = Math.max(2, Math.round(p / 100 * 90)), pts = [];
    for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + (p / 100) * 2 * Math.PI * i / n; pts.push((cx + r * Math.cos(a)).toFixed(1) + ',' + (cy + r * Math.sin(a)).toFixed(1)); }
    return pts.join(' ');
  };
  return `<svg viewBox="0 0 170 196" style="width:170px;height:196px;flex:none;">
    <circle cx="${cx}" cy="${cy}" r="80" fill="#0b0b0e"/>
    <circle cx="${cx}" cy="${cy}" r="${rO}" fill="none" stroke="#22222a" stroke-width="11"/>
    <polyline points="${arc(rO, s)}" fill="none" stroke="${col}" stroke-width="11" stroke-linecap="round" style="filter:drop-shadow(0 0 7px ${col}66);"/>
    ${hasConf ? `<circle cx="${cx}" cy="${cy}" r="${rI}" fill="none" stroke="#1b1b21" stroke-width="7.5"/>
      <polyline points="${arc(rI, conf)}" fill="none" stroke="${cCol}" stroke-width="7.5" stroke-linecap="round" style="filter:drop-shadow(0 0 5px ${cCol}55);"/>` : ''}
    <text x="${cx}" y="${cy + 2}" text-anchor="middle" fill="#fff" font-family="Space Grotesk" font-weight="700" font-size="44">${score ?? '\u2013'}</text>
    <text x="${cx}" y="${cy + 22}" text-anchor="middle" fill="#8a8a93" font-size="12">/ 100</text>
    <g transform="translate(${cx},${cy + rO + 17})">
      <rect x="-30" y="-12" width="60" height="23" rx="11.5" fill="#0a0a0c" stroke="${col}" stroke-width="1.4"/>
      <text x="0" y="4" text-anchor="middle" fill="${col}" font-family="Space Grotesk" font-weight="600" font-size="12.5">${tier}</text>
    </g>
  </svg>`;
}

function _arcPts(cx, cy, r, t0, t1, n) {
  const p = []; for (let i = 0; i <= n; i++) { const t = t0 + (t1 - t0) * i / n, w = Math.PI * (1 - t); p.push((cx + r * Math.cos(w)).toFixed(1) + ',' + (cy - r * Math.sin(w)).toFixed(1)); }
  return p.join(' ');
}
// Halbkreis-Tacho: Skala lo..hi, Farbzonen, Zeiger bei value (+ optional Marker)
function svgGauge(value, lo, hi, opts) { /*v895d-p1*/
  opts = opts || {};
  if (lo == null || hi == null || hi <= lo || value == null) return '';
  const cx = 110, cy = 104, r = 86, t = Math.max(0, Math.min(1, (value - lo) / (hi - lo)));
  const _l = (typeof _mbLight === 'function') ? _mbLight() : false;
  const cNeedle = _l ? '#3a3630' : '#e8e8ea', cVal = _l ? '#2a2727' : '#e8e8ea', cCap = _l ? '#8a857c' : '#6a6a72', cLab = _l ? '#8a857c' : '#8a8a93';
  const cMk = _l ? window._wlc('#9a7d28') : '#E8E2D4', cMkS = _l ? '#ffffff' : '#0a0a0c';
  const zones = opts.zones || [[0, 0.4, window._wlc('#b8932f')], [0.4, 0.72, window._wlc('#C9A84C')], [0.72, 1, window._wlc('#E8CC7A')]];
  const arcs = zones.map(([a, b, c]) => `<polyline points="${_arcPts(cx, cy, r, a, b, 16)}" fill="none" stroke="${c}" stroke-width="12" stroke-linecap="butt"/>`).join('');
  const w = Math.PI * (1 - t), nx = cx + (r - 8) * Math.cos(w), ny = cy - (r - 8) * Math.sin(w);
  const needle = `<line x1="${cx}" y1="${cy}" x2="${nx.toFixed(1)}" y2="${ny.toFixed(1)}" stroke="${cNeedle}" stroke-width="2.6" stroke-linecap="round"/><circle cx="${cx}" cy="${cy}" r="5" fill="${cNeedle}"/>`;
  let marker = '';
  if (opts.marker != null) { const tm = Math.max(0, Math.min(1, (opts.marker - lo) / (hi - lo))), wm = Math.PI * (1 - tm); marker = `<circle cx="${(cx + r * Math.cos(wm)).toFixed(1)}" cy="${(cy - r * Math.sin(wm)).toFixed(1)}" r="5" fill="${cMk}" stroke="${cMkS}" stroke-width="1.6"/>`; }
  return `<svg viewBox="0 0 220 122" style="width:100%;max-width:230px;display:block;margin:0 auto;">${arcs}${marker}${needle}
    <text x="${cx}" y="${cy - 12}" text-anchor="middle" fill="${cVal}" font-family="Space Grotesk" font-weight="700" font-size="19">${opts.valueText != null ? opts.valueText : value}</text>
    ${opts.caption ? `<text x="${cx}" y="${cy + 13}" text-anchor="middle" fill="${cCap}" font-size="9">${opts.caption}</text>` : ''}
    <text x="20" y="119" text-anchor="middle" fill="${cLab}" font-size="9.5">${opts.loLabel || ''}</text>
    <text x="200" y="119" text-anchor="middle" fill="${cLab}" font-size="9.5">${opts.hiLabel || ''}</text>
  </svg>`;
}
// Spannenbalken (HTML) mit Min/Median/Max + optionalem Marker
function rangeStrip(lo, mid, hi, fmt, marker, markerLabel) {
  if (lo == null || hi == null || mid == null || hi <= lo) return '';
  const pos = (v) => Math.max(0, Math.min(100, ((v - lo) / (hi - lo)) * 100));
  const mk = marker != null ? `<div style="position:absolute;top:-3px;left:${pos(marker)}%;transform:translateX(-50%);width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-top:7px solid #E8E2D4;"></div>` : '';
  const mkl = (marker != null && markerLabel) ? `<div style="font-size:10px;color:#E8E2D4;text-align:center;margin-top:2px;">${markerLabel}</div>` : '';
  return `<div style="position:relative;height:8px;border-radius:999px;margin:8px 0 4px;overflow:visible;
      background:linear-gradient(90deg,#2f4030 0%,#2f4030 34%,#3d3a24 34%,#3d3a24 66%,#3f2a24 66%,#3f2a24 100%);">
      <div style="position:absolute;top:50%;left:${pos(mid)}%;transform:translate(-50%,-50%);width:13px;height:13px;border-radius:50%;background:var(--wl-c9a84c, #C9A84C);box-shadow:0 0 0 3px #141417;"></div>${mk}</div>
    <div style="display:flex;justify-content:space-between;font-family:'JetBrains Mono';font-size:10.5px;color:#8a8a93;">
      <span>${fmt(lo)}</span><span style="color:#e8e8ea;font-weight:600;">${fmt(mid)}</span><span>${fmt(hi)}</span></div>${mkl}`;
}

// Score-Bereich: Donut + Rating + KI-rät-Zeile (DealPilot-Look)
function renderScore(d) { /*v895-doublering*/
  const ds = d.deal_score || {};
  const box = document.querySelector('.scorebox');
  if (!box) return;
  const s = ds.score || 0, col = _scoreCol(s);
  /* ── v1203 · EINE Sprache fuer EINE Zahl ────────────────────────────────
     Hier stand `ds.rating || _scoreTier(s)`. Der Ring daneben zeichnet aber
     IMMER _scoreTier — also stand am selben Score zweimal ein anderes Wort:
     „56 / 100 · Solide" direkt neben „DEAL-SCORE · Durchschnittlich".

     Gemessen sind drei Vokabulare im Haus:
       Haupt-App (dashboard.js:390) TOP / GUT / SOLIDE / SCHWACH / KRITISCH
       hier (_scoreTier)            Top / Gut / Solide / Schwach
       mb-Backend (ScoringService)  Sehr attraktiv / Attraktiv /
                                    Durchschnittlich / Unterdurchschnittlich

     Der Backend-Rating ist der Ausreisser — sein Wortschatz kommt sonst
     nirgends im Produkt vor, waehrend _scoreTier sich mit der Haupt-App
     deckt. Deshalb entscheidet ab jetzt _scoreTier, auf dem Schirm UND im
     PDF.

     Das Feld bleibt im Datensatz: der Server rechnet es weiter, alte
     Berichte behalten es, es wird nur nicht mehr ANGEZEIGT. Wer es doch
     zeigen will, muss dann auch den Ring umstellen — sonst ist der
     Widerspruch sofort zurueck. */
  const ratingText = _scoreTier(s);
  const mv = (d.valuation && d.valuation.market_value) || {};
  const confPct = (mv.confidence_pct != null) ? mv.confidence_pct : null;
  let confLbl = mv.confidence_label || null;
  /* v956-onesource: Farbe aus confInfo statt aus einer zweiten Schwellen-Kette
   * daneben — sonst faerbt der Header anders ein als die Karte darunter. */
  const _hci = (confPct != null) ? confInfo(confPct / 100, mv.confidence_parts) : null;
  if (!confLbl && _hci) confLbl = _hci.label;
  const confCol = _hci ? _hci.color : '#8a8a93';
  box.innerHTML = `
    <div style="display:flex;align-items:center;gap:24px;flex-wrap:wrap;width:100%;">
      ${svgDonut(ds.score, confPct)}
      <div style="flex:1;min-width:190px;">
        <div style="display:inline-block;font-size:10px;letter-spacing:1.3px;font-weight:700;color:${col};border:1px solid ${col};border-radius:999px;padding:3px 11px;margin-bottom:9px;">DEAL-SCORE</div>
        <div style="font-family:'Space Grotesk';font-weight:700;font-size:24px;color:${col};">${ratingText}</div>
        <div style="margin-top:3px;font-size:13px;color:#b8b0a0;">Markt- &amp; Chance-Risiko-Bewertung dieses Objekts</div>
        ${confPct != null ? `<div style="display:flex;align-items:center;gap:8px;margin-top:12px;font-size:13px;color:${confCol};font-weight:600;">
          <span style="width:10px;height:10px;border-radius:50%;background:${confCol};display:inline-block;box-shadow:0 0 7px ${confCol}66;"></span>
          Aussagekraft: ${confLbl || '\u2013'} \u00b7 ${confPct}%
        </div>
        <div style="display:flex;gap:15px;margin-top:10px;font-size:10.5px;color:#8a8a93;flex-wrap:wrap;">
          <span style="display:inline-flex;align-items:center;gap:5px;"><span style="width:9px;height:9px;border-radius:2px;background:${col};display:inline-block;"></span>Score (Au\u00dfenring)</span>
          <span style="display:inline-flex;align-items:center;gap:5px;"><span style="width:9px;height:9px;border-radius:2px;background:var(--wl-c9a84c, #C9A84C);display:inline-block;"></span>Aussagekraft (Innenring)</span>
        </div>` : ''}
      </div>
    </div>`;
}


// --- Marktwert & Marktmiete: Gauge + Spannenbalken (wie PDF) ---
function renderValuation(d) {
  const mv = (d.valuation && d.valuation.market_value) || {};
  const inp = (d.valuation && d.valuation.inputs) || {};
  const area = d.ref && d.ref.living_area;
  const kaufpreis = d.ref && d.ref.purchase_price;
  $('valBox').classList.remove('hide');
  const euro = (n) => fmt(n, ' €');
  const k = (n) => n != null ? Math.round(n / 1000) + 'k' : '';

  // -- Marktwert-Karte --
  /* v956-onesource: confidence_pct (kombiniert), NICHT mv.confidence (rohe
   * Stichprobe). Genau diese Verwechslung liess die Karte "belastbar" sagen,
   * waehrend der Header daneben "Niedrig · 47 %" anzeigte. */
  const conf = (mv.confidence_pct != null) ? (mv.confidence_pct / 100)
             : (mv.confidence != null ? mv.confidence : (d.sale && d.sale.confidence));
  const n = d.sale && d.sale.sample_size;
  const ci = confInfo(conf, mv.confidence_parts);
  const gaugeW = (mv.low != null && mv.high != null)
    ? svgGauge(mv.estimated, mv.low, mv.high, { caption: 'Lage in der Spanne', loLabel: k(mv.low), hiLabel: k(mv.high), valueText: euro(mv.estimated), marker: kaufpreis })
    : '';
  $('vwCard').innerHTML = `
    <div class="cap">Marktwert (Indikation)</div>
    ${gaugeW}
    <div class="big" style="color:var(--gold);">${euro(mv.estimated)}</div>
    <div class="sub">${mv.basis_median_sqm != null ? fmt(mv.basis_median_sqm, ' €/m²') + ' · Median' : ''}${(d.sale && d.sale.q25_per_sqm != null && d.sale.q75_per_sqm != null) ? `  ·  Spanne ${fmt(Math.round(d.sale.q25_per_sqm), '')}–${fmt(Math.round(d.sale.q75_per_sqm), ' €/m²')}` : ''}</div>
    ${rangeStrip(mv.low, mv.estimated, mv.high, euro, kaufpreis, kaufpreis != null ? 'Kaufpreis ' + euro(kaufpreis) : null)}
    ${(() => {
      const pct = mv.confidence_pct, lbl = mv.confidence_label;
      if (pct == null) {
        return ci ? `<div style="margin-top:12px;display:flex;align-items:center;gap:8px;">
            <span style="width:11px;height:11px;border-radius:50%;background:${ci.color};display:inline-block;box-shadow:0 0 8px ${ci.color}66;"></span>
            <span style="font-weight:700;color:${ci.color};">Konfidenz: ${ci.label}</span>
            ${n ? `<span style="color:#8a8a93;font-size:12px;">(${n.toLocaleString('de-DE')} Angebote)</span>` : ''}
          </div>
          <div style="color:#9a9aa2;font-size:12px;margin-top:4px;line-height:1.4;">${ci.text}</div>` : '';
      }
      const col = pct >= 70 ? '#3FA56C' : pct >= 55 ? window._wlc('#C9A84C') : '#B86250';
      const miss = mv.input_missing || [];
      return `<div style="margin-top:12px;display:flex;align-items:center;gap:8px;">
          <span style="width:11px;height:11px;border-radius:50%;background:${col};display:inline-block;box-shadow:0 0 8px ${col}66;"></span>
          <span style="font-weight:700;color:${col};">Aussagekraft: ${lbl} · ${pct}%</span>
          ${n ? `<span style="color:#8a8a93;font-size:12px;">(${n.toLocaleString('de-DE')} Vergleiche${mv.input_filled != null ? `, ${mv.input_filled}/${mv.input_total} Objektangaben` : ''})</span>` : ''}
        </div>
        <div style="color:#9a9aa2;font-size:12px;margin-top:4px;line-height:1.4;">${miss.length ? 'Genauer wird die Bewertung mit: <b style="color:var(--wl-c9a84c, #c9a84c);">' + miss.join(', ') + '</b>.' : (ci ? ci.text : 'Alle wertrelevanten Objektangaben berücksichtigt.')}</div>`;
    })()}`;

  // -- Marktmiete-Karte --
  const r = d.rent || {};
  let mmInner = '<div class="cap">Marktmiete (kalt)</div><div class="sub">–</div>';
  if (r.median_per_sqm != null && area) {
    const est = Math.round(r.median_per_sqm * area);
    const lo = r.q25_per_sqm != null ? Math.round(r.q25_per_sqm * area) : null;
    const hi = r.q75_per_sqm != null ? Math.round(r.q75_per_sqm * area) : null;
    const gaugeM = (lo != null && hi != null)
      ? svgGauge(est, lo, hi, { caption: 'Mietspanne', loLabel: lo + '€', hiLabel: hi + '€', valueText: euro(est) }) /*v895e-goldmiete*/
      : '';
    mmInner = `<div class="cap">Marktmiete kalt (Monat)</div>
      ${gaugeM}
      <div class="big">${euro(est)}</div>
      <div class="sub">${fmt(r.median_per_sqm, ' €/m²')} · Median${(r.q25_per_sqm != null && r.q75_per_sqm != null) ? `  ·  Spanne ${fmt(r.q25_per_sqm, '')}–${fmt(r.q75_per_sqm, ' €/m²')}` : ''}</div>
      ${rangeStrip(lo, est, hi, euro, null, null)}`;
  } else if (r.median_per_sqm != null) {
    mmInner = `<div class="cap">Marktmiete (kalt)</div><div class="big">${fmt(r.median_per_sqm, ' €/m²')}</div><div class="sub">kalt, Median</div>`;
  }
  $('mmCard').innerHTML = mmInner;
}

/* v2511 · Makro-Rohwerte als Anzeigezeilen, fuer Web und PDF dieselben.
   Quelle: payload.makro_kennzahlen (seit v2510). Aeltere Berichte kennen
   nur bevoelkerung_trend_pct - dann ohne Jahr, aber mit Ebene. */
function _mkEsc(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function _makroWert(w) {
  const n = new Intl.NumberFormat('de-DE', { minimumFractionDigits: w.nachkomma, maximumFractionDigits: w.nachkomma }).format(w.wert);
  return (w.vorzeichen && w.wert > 0 ? '+' : '') + n + ' ' + w.einheit;
}
/* v2518 · Ton einer Einstufung (lib/lage_stufen.js: Stufe 1-2 gut, 3 mittel, 4-5 schwach) */
const _TON_KLASSE = { gut: 'good', mittel: 'mid', schwach: 'low' };
function _stufeWert(s) {
  const n = Number(s.wert);
  const t = Number.isFinite(n) ? new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 }).format(n) : String(s.wert);
  return (s.einheit === '% p. a.' && n > 0 ? '+' : '') + t + (s.einheit ? ' ' + s.einheit : '');
}
/* v2990 · Kernaussage zur Grundstuecksgroesse - aus den Zahlen, nicht aus dem Fliesstext.
   Bei Wohnungseigentum ist die Flaeche die der ganzen Anlage; der Anteil der Wohnung steht dabei. */
function _mbFlaecheKern(fl, ref) {
  if (fl && fl.kern) return fl.kern;
  const de = (x) => Number(x).toLocaleString('de-DE', { maximumFractionDigits: 1 });
  let t = 'Grundstück ' + de(fl.objekt_qm) + ' m² gegen ' + de(fl.richtwertgrundstueck_qm)
    + ' m² Bezugsgröße der Bodenrichtwertzone (+' + fl.ueberschreitung_pct + ' %).';
  t += fl.bodenwert_nicht_angepasst
    ? ' Der Bodenwert ist nicht an die Größe angepasst; Ertrags- und Sachwert sind insoweit vorläufig.'
    : '';
  return t;
}
/* v2273/v2990 · ds2_entwicklung fuehrt Schluessel - Klartext fuer Web UND PDF */
const _ENTW_WORT_PDF = { mehrere: 'mehrere klare Möglichkeiten', eine_starke: 'eine starke Möglichkeit', begrenzt: 'begrenzt', kaum: 'kaum', keine: 'keine' };
/* v2515 · Beschriftung der Herkunft eines Lage-Felds aus DealPilot */
function _herkunftWort(art) {
  return art === 'ki' ? 'KI-Einschätzung, keine Messung'
    : art === 'gemessen' ? 'aus der Lagemessung übernommen'
    : 'deine Angabe';   /* v2990: Du im Nutztext */
}
function _makroZeilen(d) {
  const mk = d && d.makro_kennzahlen;
  if (mk && Array.isArray(mk.werte) && mk.werte.length) {
    /* v2517 · Ebene JE WERT (Gemeinde vor Kreis); Name wie amtlich */
    const wo = (w) => {
      const eb = w.ebene || 'Kreis', g = w.gebiet || (eb === 'Kreis' ? mk.kreis_name : null);
      /* amtliche Form „Bielefeld, Stadt" / „Minden-Lübbecke, Kreis" bleibt, wie sie ist */
      return g ? ((new RegExp(eb, 'i').test(g) || g.indexOf(',') >= 0) ? g : eb + ' ' + g) : eb;
    };
    return {
      ebene: mk.ebene || 'Kreis',
      zeilen: mk.werte.map((w) => ({
        label: w.label,
        wo: wo(w) + (w.von_jahr && w.jahr ? ', ' + w.von_jahr + '–' + w.jahr : (w.jahr ? ', Stand ' + w.jahr : '')),
        wert: _makroWert(w), teilscore: w.teilscore, erlaeuterung: w.erlaeuterung || '', schluessel: w.schluessel,
      })),
    };
  }
  const bt = d && d.bevoelkerung_trend_pct;
  if (typeof bt === 'number' && Number.isFinite(bt)) {
    const tsc = d.macro && d.macro.breakdown ? d.macro.breakdown.bevoelkerung : null;
    return { ebene: 'Kreis', zeilen: [{ label: 'Bevölkerungsentwicklung', wo: 'Kreis',
      wert: _makroWert({ wert: bt, nachkomma: 2, vorzeichen: true, einheit: '% p. a.' }), teilscore: tsc != null ? tsc : null,
      erlaeuterung: '', schluessel: 'bevoelkerung' }] };
  }
  return { ebene: 'Kreis', zeilen: [] };
}

// --- Lage-/Potenzialbewertung (aus DealPilot-Daten) ---
function renderAssessment(d) {
  const a = d.assessment;
  const grid = $('assessGrid'), title = $('assessTitle');
  const _st = d.assessment_stufen || {};   /* v2518 · eine Skala: Ton, Messwert, Schwelle je Einstufung */
  const rows = a ? [
    ['Mikrolage', a.mikrolage, 'mikrolage'], ['Makrolage', a.makrolage, 'makrolage'], ['Bevölkerung', a.bevoelkerung, 'bevoelkerung'],
    ['Nachfrage', a.nachfrage, 'nachfrage'], ['Entwicklung', a.entwicklung, 'entwicklung'], ['Wertsteigerung', a.wertsteigerung, 'wertsteigerung'],
    ['Mietentwicklung', a.mietentwicklung, 'mietentwicklung'],
    ['Mietausfallrisiko', a.mietausfallrisiko, 'mietausfallrisiko'], ['Ausstattung', a.ausstattung, 'ausstattung'], ['Vermietung', a.vermietungsstand, 'vermietungsstand'],
  ].filter(([, v]) => v != null && v !== '') : [];

  // Task 4: Bodenrichtwert gehoert (wie im DealPilot) in die Lage-/Potenzialbewertung.
  const lv = d.land_value;
  let extra = '';
  if (lv && lv.available && lv.value_sqm != null) {
    const stich = (lv.stichtag ? ' · Stichtag ' + String(lv.stichtag).slice(0, 10) : '')
      + (lv.stichtag_veraltet ? ' (älter als ein Jahr – neueren Wert beim Gutachterausschuss prüfen)' : '');   /* v2592 */
    /* v2390 · Der Rueckfall auf die eigene Eingabe stand hier als „(amtlich) · dealpilot-eingabe". */
    const _lvEigen = lv.source === 'dealpilot-eingabe';
    extra = `<div class="assess rate-neutral"><div class="l">${_lvEigen ? 'Bodenrichtwert (eigene Angabe, nicht über BORIS abgerufen)' : 'Bodenrichtwert (amtlich)' + (lv.source ? ' · ' + lv.source : '')}${stich}</div>
       <div class="v" style="text-transform:none;"><span class="dot" style="background:var(--gold);"></span>${new Intl.NumberFormat('de-DE').format(lv.value_sqm)} €/m²</div></div>`;
  }

  // Zensus 2022: amtlicher Leerstand + Eigentuemerquote (+ Ø-Miete) als eigene Karten.
  const z = d.zensus;
  if (z && z.available) {
    const card = (label, valHtml) => `<div class="assess rate-neutral"><div class="l">${label}</div>
       <div class="v" style="text-transform:none;"><span class="dot" style="background:var(--gold);"></span>${valHtml}</div></div>`;
    const de = (n, dec) => new Intl.NumberFormat('de-DE', { minimumFractionDigits: dec, maximumFractionDigits: dec }).format(n);
    void de;   /* v2162: die Zeilen kommen aus _zensusZeilen() */
    for (const [l, w] of _zensusZeilen(z)) extra += card(l, w);
  }

  /* v2511 · Die Makro-ROHWERTE (Regionaldatenbank, Kreis) mit Stand-Jahr
     und Teilscore - bisher stand nur der Score da, und die Zeile
     „Bevölkerung" blieb leer, obwohl der Trend gemessen war. */
  const _mk = _makroZeilen(d);
  if (_mk.zeilen.length) {
    extra += `<div class="assess rate-neutral" style="grid-column:1/-1;padding:4px 0 0;border:0;background:transparent"><div class="l">Makrolage · amtliche Regionalstatistik, Ebene ${_mkEsc(_mk.ebene)}</div></div>`;
    for (const z of _mk.zeilen) {
      extra += `<div class="assess rate-neutral"><div class="l">${_mkEsc(z.label)} · ${_mkEsc(z.wo)}</div>
       <div class="v" style="text-transform:none;"><span class="dot" style="background:var(--gold);"></span>${_mkEsc(z.wert)}${z.teilscore != null ? ` <span style="opacity:.65;font-size:11px;font-weight:400">· Teilscore ${z.teilscore}/100</span>` : ''}</div></div>`;
    }
  }
  const _qnm = d.quellen_nachweis_markt || [];
  if (_qnm.length) {
    extra += '<div class="mb-nachweis-markt" style="grid-column:1/-1;margin-top:4px;padding:10px 12px;border-radius:8px;border:1px solid var(--line);font-size:11.5px;line-height:1.5;color:var(--muted)">'
      + '<b style="display:block;margin-bottom:4px;font-size:11px;letter-spacing:.4px;text-transform:uppercase;color:var(--txt)">Quellennachweis</b>'
      + _qnm.map((q) => '<div>' + _mkEsc(q.vermerk)
        + (q.kennzahlen && q.kennzahlen.length ? ' <span style="opacity:.75">(' + _mkEsc(q.kennzahlen.join(', ')) + ')</span>' : '')
        + '<br>' + _mkEsc(q.lizenz || '')
        + (q.urls || []).map((u) => '<br><a href="' + _mkEsc(u) + '" target="_blank" rel="noopener" style="color:inherit;word-break:break-all">' + _mkEsc(u) + '</a>').join('')
        + '</div>').join('')
      + '</div>';
  }

  /* v1853 · N4-P1b: die Einschaetzung des NUTZERS (aus dem Reiter Objekt)
     steht NEBEN der Datenlage — getrennt beschriftet, nie vermischt. Der
     Orchestrator liefert sie als `nutzer_einschaetzung`; `assessment`
     bleibt, was gemessen wurde (GeoMap, Zensus, Makro). */
  const n = d.nutzer_einschaetzung;
  const ENTW_WORT = _ENTW_WORT_PDF;   /* v2990: eine Liste fuer Web und PDF */
  const _nh = (n && n.herkunft) || {};   /* v2515 · Herkunft je Feld */
  const nrows = n ? [
    ['Mikrolage', n.mikrolage, 'mikrolage'], ['Makrolage', n.makrolage, 'makrolage'], ['Bevölkerung', n.bevoelkerung, 'bevoelkerung'],
    ['Nachfrage', n.nachfrage, 'nachfrage'], ['Entwicklung', n.entwicklung, 'entwicklung'], ['Wertsteigerung', n.wertsteigerung, 'wertsteigerung'],
    ['Mietausfallrisiko', n.mietausfallrisiko, 'mietausfallrisiko'],
  ].filter(([, v]) => v != null && v !== '').map(([l, v, k]) => [l, (l === 'Entwicklung' && ENTW_WORT[v]) || String(v).replace(/_/g, ' '), _herkunftWort(_nh[k])]) : [];
  /* v2273 · ds2_entwicklung führt Schlüssel (index.html:1378) - im Bericht stand „Eine Starke" */
  const nutzerHtml = nrows.length
    ? `<div class="assess rate-neutral" style="grid-column:1/-1;padding:4px 0 0;border:0;background:transparent"><div class="l">Angaben aus DealPilot (Reiter Objekt) — Herkunft je Feld</div></div>`
      + nrows.map(([l, v, hw]) => `<div class="assess rate-${rateClass(l, v)} assess-nutzer"><div class="l">${l} · ${hw}</div>
       <div class="v"><span class="dot"></span>${v}</div></div>`).join('')
    : '';

  if (!rows.length && !extra && !nutzerHtml) { grid.classList.add('hide'); title.classList.add('hide'); return; }
  title.classList.remove('hide'); grid.classList.remove('hide');
  grid.innerHTML = rows.map(([l, v, k]) => {
    const s = _st[k];
    const cls = s && _TON_KLASSE[s.ton] ? _TON_KLASSE[s.ton] : rateClass(l, v);
    const tip = s ? ' title="' + _mkEsc(s.basis + (s.schwelle ? ' · Einstufung (Modellannahme DealPilot): ' + s.schwelle : '')) + '"' : '';
    return `<div class="assess rate-${cls}"${tip}><div class="l">${l}${s && s.basis ? ' · <span style="text-transform:none;opacity:.75">' + _mkEsc(s.basis) + '</span>' : ''}</div>
       <div class="v"><span class="dot"></span>${v}${s && s.wert != null ? ' <span style="opacity:.65;font-size:11px;font-weight:400;text-transform:none">· ' + _mkEsc(_stufeWert(s)) + '</span>' : ''}</div></div>`;
  }).join('') + extra + nutzerHtml;
}
function rateClass(label, val) {
  const v = String(val || '').toLowerCase();
  let cls = 'neutral';
  if (/(sehr gut|gut|hoch|stabil|steigend|positiv|wachsend|neuwertig|gehoben|vollvermietet)/.test(v)) cls = 'good';
  else if (/(begrenzt|niedrig|gering|schwach|fallend|rückläufig|negativ|leer)/.test(v)) cls = 'low';
  else if (/(mittel|durchschnitt|moderat|normal)/.test(v)) cls = 'mid';
  if (/risiko/.test(label.toLowerCase())) { if (cls === 'good') cls = 'low'; else if (cls === 'low') cls = 'good'; }
  return cls;
}

/* v895c-svgcharts : theme-aware Hochglanz-SVG-Diagramme (?theme=light|dark, Default dunkel, Hell=Weiss) */
function _mbLight(){ try{ var a=document.documentElement.getAttribute('data-mb-theme'); if(a==='light')return true; if(a==='dark')return false; }catch(e){} try{ var t=new URLSearchParams(location.search).get('theme'); if(t==='light')return true; if(t==='dark')return false; }catch(e){} return false; }
function _svgHost(el){ if(el&&el.tagName==='CANVAS'){ var d=document.createElement('div'); d.id=el.id; d.className=el.className; d.style.width='100%'; el.parentNode.replaceChild(d,el); return d; } return el; }
function _fmt(v){ return (v==null||isNaN(v)) ? '\u2013' : Number(v).toLocaleString('de-DE'); }
function _niceTicks(min,max,count){
  if(min===max){ min-=Math.abs(min||1)*0.1; max+=Math.abs(max||1)*0.1; }
  const span=(max-min)||1, step0=span/(count||4), mag=Math.pow(10,Math.floor(Math.log10(step0))), norm=step0/mag;
  let step = norm<1.5?1 : norm<3?2 : norm<7?5 : 10; step*=mag;
  const nmin=Math.floor(min/step)*step, nmax=Math.ceil(max/step)*step, ticks=[];
  for(let v=nmin; v<=nmax+step*0.5; v+=step) ticks.push(Math.round(v*1e6)/1e6);
  return {ticks, min:nmin, max:nmax};
}
function _smoothPath(pts){
  if(!pts.length) return '';
  if(pts.length<3) return 'M'+pts.map(p=>p.x.toFixed(1)+','+p.y.toFixed(1)).join(' L');
  let d='M'+pts[0].x.toFixed(1)+','+pts[0].y.toFixed(1);
  for(let i=0;i<pts.length-1;i++){
    const p0=pts[i-1]||pts[i], p1=pts[i], p2=pts[i+1], p3=pts[i+2]||p2;
    const c1x=p1.x+(p2.x-p0.x)/6, c1y=p1.y+(p2.y-p0.y)/6;
    const c2x=p2.x-(p3.x-p1.x)/6, c2y=p2.y-(p3.y-p1.y)/6;
    d+=' C'+c1x.toFixed(1)+','+c1y.toFixed(1)+' '+c2x.toFixed(1)+','+c2y.toFixed(1)+' '+p2.x.toFixed(1)+','+p2.y.toFixed(1);
  }
  return d;
}
function _mbPalette(){
  const light = _mbLight();
  return light ? {
    light:true, panel:'#FFFFFF', panelStroke:window._wlrgbaH('#C9A84C', 0.2),
    txt:'#8a8172', txtStrong:'#4a443c', grid:'rgba(90,72,20,.10)', base:'rgba(184,147,47,.45)',
    pillBg:'#FFFFFF', pillBorder:window._wlc('#b8932f'), goldTxt:window._wlc('#9a7d28'), legBg:'rgba(120,96,30,.06)', legTxt:'#5a5348',
    lineA:window._wlc('#d9b95a'), lineB:window._wlc('#C9A84C'), lineC:window._wlc('#a8842c'), dot:window._wlc('#b8932f'), dotStroke:'#ffffff',
    areaTop:'.30', areaMid:'.12', barTop:'#d8cfbe', barBot:'#a89f8c', medTop:window._wlc('#cdae4e'), medBot:window._wlc('#a8842c'),
    stone:'#8a8172', axisGold:window._wlc('#b8932f'), bandFill:window._wlrgbaH('#C9A84C', 0.16), bandStroke:'rgba(184,147,47,.4)',
    bandTxt:window._wlc('#9a7d28'), medLine:'rgba(184,147,47,.72)', glow:2.4, topHi:'.4'
  } : {
    light:false, panel:null, panelStroke:null,
    txt:'#8a8a93', txtStrong:'#c9c9d0', grid:'rgba(255,255,255,.05)', base:window._wlrgbaH('#C9A84C', 0.28),
    pillBg:'#0c0c10', pillBorder:window._wlc('#C9A84C'), goldTxt:window._wlc('#E8CC7A'), legBg:'rgba(255,255,255,.03)', legTxt:'#c9c9d0',
    lineA:window._wlc('#E8CC7A'), lineB:window._wlc('#C9A84C'), lineC:window._wlc('#b8932f'), dot:window._wlc('#E8CC7A'), dotStroke:'#0a0a0c',
    areaTop:'.42', areaMid:'.16', barTop:'#6a625d', barBot:'#3c3835', medTop:window._wlc('#b89a3e'), medBot:window._wlc('#7a6428'),
    stone:'#A89F8E', axisGold:window._wlc('#C9A84C'), bandFill:window._wlrgbaH('#C9A84C', 0.07), bandStroke:window._wlrgbaH('#C9A84C', 0.22),
    bandTxt:window._wlrgbaH('#C9A84C', 0.75), medLine:window._wlrgbaH('#C9A84C', 0.65), glow:3.2, topHi:'.18'
  };
}
function _svgDualLine(cfg){
  const P=_mbPalette();
  const labels=cfg.labels||[], series=cfg.series||[], n=labels.length;
  const W=760, H=336, padT=48, padB=42, padL=62, padR=cfg.rightTitle?62:26;
  const plotW=W-padL-padR, plotH=H-padT-padB, x0=padL, y0=padT, x1=padL+plotW, y1=padT+plotH;
  const uid='d'+Math.random().toString(36).slice(2,7);
  const X=(i)=> x0 + (n<=1?plotW/2:plotW*i/(n-1));
  const lv=[], rv=[]; series.forEach(s=>((s.axis==='R')?rv:lv).push(...s.vals.filter(v=>v!=null&&!isNaN(v))));
  const L=_niceTicks(Math.min(...lv),Math.max(...lv),4);
  const R= rv.length ? (cfg.rightMin!=null?{ticks:[0,25,50,75,100],min:cfg.rightMin,max:cfg.rightMax}:_niceTicks(Math.min(...rv),Math.max(...rv),4)) : null;
  const yL=(v)=> y0 + plotH*(1-(v-L.min)/((L.max-L.min)||1));
  const yR=(v)=> y0 + plotH*(1-(v-R.min)/((R.max-R.min)||1));
  let defs='', body='';
  if(P.panel) body+=`<rect x="1" y="1" width="${W-2}" height="${H-2}" rx="16" fill="${P.panel}" stroke="${P.panelStroke}" stroke-width="1"/>`;
  L.ticks.forEach(tv=>{ const yy=yL(tv); if(yy<y0-1||yy>y1+1) return;
    body+=`<line x1="${x0}" y1="${yy.toFixed(1)}" x2="${x1}" y2="${yy.toFixed(1)}" stroke="${P.grid}" stroke-width="1" stroke-dasharray="1 5"/>`;
    body+=`<text x="${x0-10}" y="${(yy+3.5).toFixed(1)}" text-anchor="end" fill="${P.txt}" font-size="10.5" font-family="'JetBrains Mono',monospace">${_fmt(tv)}</text>`; });
  if(R) R.ticks.forEach(tv=>{ const yy=yR(tv); if(yy<y0-1||yy>y1+1)return;
    body+=`<text x="${x1+10}" y="${(yy+3.5).toFixed(1)}" text-anchor="start" fill="${P.stone}" font-size="10.5" font-family="'JetBrains Mono',monospace">${_fmt(tv)}</text>`; });
  body+=`<line x1="${x0}" y1="${y1}" x2="${x1}" y2="${y1}" stroke="${P.base}" stroke-width="1"/>`;
  const step=n>9?Math.ceil(n/8):1;
  labels.forEach((lb,i)=>{ if(i%step!==0 && i!==n-1) return;
    body+=`<text x="${X(i).toFixed(1)}" y="${y1+18}" text-anchor="middle" fill="${P.txt}" font-size="10.5" font-family="'Space Grotesk',sans-serif">${lb}</text>`; });
  body+=`<text transform="translate(15,${(y0+plotH/2).toFixed(1)}) rotate(-90)" text-anchor="middle" fill="${P.axisGold}" font-size="10" font-weight="600" letter-spacing=".4">${cfg.leftTitle||''}</text>`;
  if(cfg.rightTitle) body+=`<text transform="translate(${W-13},${(y0+plotH/2).toFixed(1)}) rotate(90)" text-anchor="middle" fill="${P.stone}" font-size="10" font-weight="600" letter-spacing=".4">${cfg.rightTitle}</text>`;
  defs+=`<filter id="${uid}glow" x="-20%" y="-40%" width="140%" height="180%"><feGaussianBlur stdDeviation="${P.glow}" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
  series.forEach((s,si)=>{
    const yf=(s.axis==='R')?yR:yL;
    const pts=[]; s.vals.forEach((v,i)=>{ if(v!=null&&!isNaN(v)) pts.push({x:X(i),y:yf(v),v}); });
    if(!pts.length) return;
    const path=_smoothPath(pts), last=pts[pts.length-1];
    if(s.fill){
      defs+=`<linearGradient id="${uid}area${si}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + window._wlc('#C9A84C') + '" stop-opacity="${P.areaTop}"/><stop offset=".45" stop-color="' + window._wlc('#C9A84C') + '" stop-opacity="${P.areaMid}"/><stop offset="1" stop-color="' + window._wlc('#C9A84C') + '" stop-opacity="0"/></linearGradient>`;
      defs+=`<linearGradient id="${uid}stroke${si}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${P.lineA}"/><stop offset=".55" stop-color="${P.lineB}"/><stop offset="1" stop-color="${P.lineC}"/></linearGradient>`;
      const area=path+` L${last.x.toFixed(1)},${y1.toFixed(1)} L${pts[0].x.toFixed(1)},${y1.toFixed(1)} Z`;
      body+=`<path d="${area}" fill="url(#${uid}area${si})" opacity="0" style="animation:${uid}fade .9s .35s ease forwards"/>`;
      body+=`<path d="${path}" fill="none" stroke="url(#${uid}stroke${si})" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" filter="url(#${uid}glow)" stroke-dasharray="3000" stroke-dashoffset="3000" style="animation:${uid}draw 1.25s cubic-bezier(.25,.6,.2,1) forwards"/>`;
    } else {
      body+=`<path d="${path}" fill="none" stroke="${s.color}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"${s.dash?' stroke-dasharray="6 5"':''} opacity="0" style="animation:${uid}fade .8s .5s ease forwards"/>`;
    }
    pts.forEach((p,pi)=>{
      const lastOne = pi===pts.length-1;
      if(lastOne && s.fill){
        body+=`<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="9" fill="' + window._wlc('#C9A84C') + '" opacity=".18"><animate attributeName="r" values="7;12;7" dur="2.4s" repeatCount="indefinite"/><animate attributeName="opacity" values=".22;.05;.22" dur="2.4s" repeatCount="indefinite"/></circle>`;
        body+=`<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4.4" fill="${P.dot}" stroke="${P.dotStroke}" stroke-width="1.6"/>`;
      } else {
        body+=`<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${s.fill?2.8:2.4}" fill="${s.color||P.dot}" stroke="${P.dotStroke}" stroke-width="1.2"/>`;
      }
    });
    if(s.fill){
      const txt=_fmt(Math.round(last.v)), pw=16+txt.length*7.2, px=Math.min(last.x+10, x1-pw), py=Math.max(last.y-30, y0+2);
      body+=`<g opacity="0" style="animation:${uid}fade .5s 1.15s ease forwards"><rect x="${px.toFixed(1)}" y="${py.toFixed(1)}" width="${pw.toFixed(1)}" height="21" rx="10.5" fill="${P.pillBg}" stroke="${P.pillBorder}" stroke-width="1.1"/><text x="${(px+pw/2).toFixed(1)}" y="${(py+14.5).toFixed(1)}" text-anchor="middle" fill="${P.goldTxt}" font-size="11" font-weight="700" font-family="'JetBrains Mono',monospace">${txt}</text></g>`;
    }
  });
  const main=series.find(s=>s.fill);
  if(main){ const a=main.vals.find(v=>v!=null), b=[...main.vals].reverse().find(v=>v!=null);
    if(a!=null&&b!=null&&a!==0){ const pct=Math.round((b/a-1)*100), up=pct>=0;
      const lbl=(up?'\u25B2 +':'\u25BC ')+pct+' %', col=up?'#3FA56C':'#B86250', bw=20+lbl.length*7;
      body+=`<g><rect x="${x0}" y="14" width="${bw}" height="22" rx="11" fill="${col}22" stroke="${col}" stroke-width="1"/><text x="${(x0+bw/2).toFixed(1)}" y="29" text-anchor="middle" fill="${col}" font-size="11.5" font-weight="700" font-family="'JetBrains Mono',monospace">${lbl}</text></g>`; }
  }
  let lx=x1, ly=25;
  series.slice().reverse().forEach(s=>{ const w=15+s.name.length*6.2; lx-=w;
    body+=`<rect x="${lx.toFixed(1)}" y="${ly-11}" width="${w-6}" height="20" rx="10" fill="${P.legBg}"/><circle cx="${(lx+9).toFixed(1)}" cy="${ly-1}" r="3.4" fill="${s.fill?window._wlc('#C9A84C'):s.color}"/><text x="${(lx+16).toFixed(1)}" y="${ly+2.5}" fill="${P.legTxt}" font-size="10.5" font-family="'Space Grotesk',sans-serif">${s.name}</text>`; lx-=6; });
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block;overflow:visible;"><style>@keyframes ${uid}draw{to{stroke-dashoffset:0}}@keyframes ${uid}fade{to{opacity:1}}</style><defs>${defs}</defs>${body}</svg>`;
}
function _svgBars(cfg){
  const P=_mbPalette();
  const labels=cfg.labels||[], data=cfg.data||[], median=cfg.median, hl=cfg.highlight, unit=cfg.unit||'', band=cfg.band;
  const W=760, H=358, padT=54, padB=44, padL=62, padR=24, n=labels.length;
  const plotW=W-padL-padR, plotH=H-padT-padB, x0=padL, y0=padT, x1=padL+plotW, y1=padT+plotH;
  const uid='b'+Math.random().toString(36).slice(2,7);
  const vals=data.filter(v=>v!=null); const T=_niceTicks(0,Math.max(...vals,median||0),4);
  const Y=(v)=> y0 + plotH*(1-(v-0)/((T.max)||1));
  const slot=plotW/n, bw=Math.min(58, slot*0.56);
  let defs='', body='';
  if(P.panel) body+=`<rect x="1" y="1" width="${W-2}" height="${H-2}" rx="16" fill="${P.panel}" stroke="${P.panelStroke}" stroke-width="1"/>`;
  defs+=`<linearGradient id="${uid}hl" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="' + window._wlc('#9a751f') + '"/><stop offset=".5" stop-color="' + window._wlc('#C9A84C') + '"/><stop offset="1" stop-color="' + window._wlc('#E8CC7A') + '"/></linearGradient>`;
  defs+=`<linearGradient id="${uid}med" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${P.medBot}"/><stop offset="1" stop-color="${P.medTop}"/></linearGradient>`;
  defs+=`<linearGradient id="${uid}neu" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${P.barBot}"/><stop offset="1" stop-color="${P.barTop}"/></linearGradient>`;
  defs+=`<filter id="${uid}glow" x="-60%" y="-30%" width="220%" height="160%"><feGaussianBlur stdDeviation="${P.glow+0.8}" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
  T.ticks.forEach(tv=>{ const yy=Y(tv); if(yy<y0-1||yy>y1+1)return;
    body+=`<line x1="${x0}" y1="${yy.toFixed(1)}" x2="${x1}" y2="${yy.toFixed(1)}" stroke="${P.grid}" stroke-width="1" stroke-dasharray="1 5"/>`;
    body+=`<text x="${x0-10}" y="${(yy+3.5).toFixed(1)}" text-anchor="end" fill="${P.txt}" font-size="10.5" font-family="'JetBrains Mono',monospace">${_fmt(tv)}</text>`; });
  body+=`<text transform="translate(15,${(y0+plotH/2).toFixed(1)}) rotate(-90)" text-anchor="middle" fill="${P.txt}" font-size="10" font-weight="600">${unit}</text>`;
  if(band && band.lo!=null && band.hi!=null){ const yt=Y(band.hi), yb=Y(band.lo);
    body+=`<rect x="${x0}" y="${yt.toFixed(1)}" width="${plotW}" height="${(yb-yt).toFixed(1)}" fill="${P.bandFill}" stroke="${P.bandStroke}" stroke-width="1" stroke-dasharray="4 4"/>`;
    body+=`<text x="${x0+8}" y="${(yt+14).toFixed(1)}" fill="${P.bandTxt}" font-size="9.5" font-weight="600" font-family="'JetBrains Mono',monospace" letter-spacing=".3">TYPISCHER KORRIDOR</text>`; }
  body+=`<line x1="${x0}" y1="${y1}" x2="${x1}" y2="${y1}" stroke="${P.base}" stroke-width="1"/>`;
  labels.forEach((lb,i)=>{
    const cx=x0+slot*i+slot/2, v=data[i];
    if(v!=null){
      const y=Y(v), h=Math.max(0,y1-y), isHl=lb===hl, isMed=lb==='Median';
      const fill=isHl?`url(#${uid}hl)`:(isMed?`url(#${uid}med)`:`url(#${uid}neu)`);
      const flt=isHl?` filter="url(#${uid}glow)"`:'';
      body+=`<g style="transform-box:fill-box;transform-origin:center bottom;animation:${uid}grow .7s ${(0.15+i*0.07).toFixed(2)}s cubic-bezier(.2,.7,.2,1) both"><rect x="${(cx-bw/2).toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="7"${flt} fill="${fill}"><title>${lb}: ${_fmt(v)} ${unit}</title></rect><rect x="${(cx-bw/2).toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="3" rx="1.5" fill="rgba(255,255,255,${P.topHi})"/></g>`;
      body+=`<text x="${cx.toFixed(1)}" y="${(y-9).toFixed(1)}" text-anchor="middle" fill="${isHl?P.goldTxt:P.txtStrong}" font-size="10.5" font-weight="700" font-family="'JetBrains Mono',monospace" opacity="0" style="animation:${uid}fade .4s ${(0.5+i*0.07).toFixed(2)}s ease forwards">${_fmt(v)}</text>`;
      if(isHl && median!=null){
        const dp=Math.round((v/median-1)*100), below=dp<=0, col=below?'#3FA56C':'#B86250';
        const t2=(below?'':'+')+dp+' % ggü. Median', fw=18+t2.length*6.0, fx=Math.min(Math.max(cx-fw/2,x0),x1-fw), fy=y-52;
        body+=`<g opacity="0" style="animation:${uid}fade .5s 1s ease forwards"><rect x="${fx.toFixed(1)}" y="${fy.toFixed(1)}" width="${fw.toFixed(1)}" height="19" rx="9.5" fill="${P.pillBg}" stroke="${col}" stroke-width="1.1"/><text x="${(fx+fw/2).toFixed(1)}" y="${(fy+13).toFixed(1)}" text-anchor="middle" fill="${col}" font-size="10" font-weight="700" font-family="'JetBrains Mono',monospace">${t2}</text><path d="M${cx.toFixed(1)},${(fy+19).toFixed(1)} l-4,6 l8,0 z" fill="${P.pillBg}" stroke="${col}" stroke-width="1.1"/></g>`;
      }
    }
    body+=`<text x="${cx.toFixed(1)}" y="${y1+18}" text-anchor="middle" fill="${lb===hl?P.goldTxt:P.txt}" font-size="10.5" font-weight="${lb===hl?'600':'400'}" font-family="'Space Grotesk',sans-serif">${lb}</text>`;
  });
  if(median!=null){ const yy=Y(median);
    body+=`<line x1="${x0}" y1="${yy.toFixed(1)}" x2="${x1}" y2="${yy.toFixed(1)}" stroke="${P.medLine}" stroke-width="1.2" stroke-dasharray="5 4"/>`;
    const lbl='MEDIAN '+_fmt(median), pw=18+lbl.length*6.0;
    body+=`<rect x="${(x1-pw).toFixed(1)}" y="${(yy-21).toFixed(1)}" width="${pw.toFixed(1)}" height="16" rx="8" fill="${P.pillBg}" stroke="${P.bandStroke}" stroke-width="1"/><text x="${(x1-8).toFixed(1)}" y="${(yy-10).toFixed(1)}" text-anchor="end" fill="${P.axisGold}" font-size="9.5" font-weight="700" font-family="'JetBrains Mono',monospace" letter-spacing=".3">${lbl}</text>`;
  }
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block;overflow:visible;"><style>@keyframes ${uid}grow{from{transform:scaleY(0)}to{transform:scaleY(1)}}@keyframes ${uid}fade{to{opacity:1}}</style><defs>${defs}</defs>${body}</svg>`;
}

// --- Marktentwicklung (echte GeoMap-Historie) ---
let histChart;
function renderHistory(d) {
  const h = d.market_history;
  const title = $('histTitle'), note = $('histNote'), cv = $('histChart');
  const hasPrice = h && h.price && h.price.some((p) => p.median != null);
  if (!h || !h.usable || !hasPrice) { title.classList.add('hide'); cv.classList.add('hide'); note.classList.add('hide'); return; }
  title.classList.remove('hide'); cv.classList.remove('hide'); note.classList.remove('hide');
  const host = _svgHost(cv);
  const years = h.price.map((p) => p.year);
  const priceS = h.price.map((p) => p.median);
  const rentS = (h.rent && h.rent.some((p) => p.median != null)) ? h.rent.map((p) => p.median) : null;
  const series = [{ name: 'Kaufpreis \u20ac/m\u00b2', vals: priceS, color: window._wlc('#C9A84C'), axis: 'L', fill: true }];
  if (rentS) series.push({ name: 'Miete \u20ac/m\u00b2', vals: rentS, color: '#A89F8E', axis: 'R', dash: true });
  host.innerHTML = _svgDualLine({ labels: years, series, leftTitle: '\u20ac/m\u00b2 KAUF', rightTitle: rentS ? '\u20ac/m\u00b2 MIETE' : null });
  const dom = d.market_dynamics && d.market_dynamics.days_on_market;
  const parts = [];
  if (h.price_cagr_pct != null) parts.push(`Preistrend: ${h.price_cagr_pct > 0 ? '+' : ''}${h.price_cagr_pct} %/Jahr seit ${h.start_year}`);
  if (h.rent_cagr_pct != null) parts.push(`Miettrend: ${h.rent_cagr_pct > 0 ? '+' : ''}${h.rent_cagr_pct} %/Jahr`);
  if (dom != null) parts.push(`\u00d8 Vermarktungsdauer: ${Math.round(dom)} Tage (Markttempo)`);
  note.textContent = parts.join('   \u00b7   ');
}

// --- Lage & Infrastruktur (6 Gruppen) ---
function renderMicro(d) {
  const groups = d.micro && d.micro.groups;
  const title = $('microTitle'), grid = $('microGrid');
  if (!groups || !Object.keys(groups).length) {
    title.classList.add('hide'); grid.classList.add('hide'); grid.innerHTML = ''; return;
  }
  title.classList.remove('hide'); grid.classList.remove('hide');
  const order = ['einkaufen', 'verkehr', 'gesundheit', 'freizeit', 'bildung', 'gastronomie'];
  const scoreColor = (s) => _scoreCol(s);
  grid.innerHTML = order.filter((k) => groups[k]).map((k) => {
    const g = groups[k];
    const items = (g.items || []).map((it) =>
      `<div style="display:flex;justify-content:space-between;font-size:12px;color:#b8b8c0;padding:1px 0;">
         <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:70%;">${it.name}</span>
         <span style="color:#8a8a93;">${it.distance_m} m</span></div>`).join('');
    return `<div style="background:#141418;border:1px solid #26262c;border-radius:12px;padding:12px 14px;">
       <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
         <span style="font-family:'Space Grotesk';font-weight:600;color:#e8e8ea;">${g.label}</span>
         <span style="font-weight:700;color:${scoreColor(g.score)};">${g.score5 ?? '–'}<span style="font-size:11px;color:#8a8a93;">/5</span>${g.score != null ? `<span style=\"font-size:11px;color:#8a8a93;\"> · ${g.score}/100</span>` : ''}</span>
       </div>${items || '<div style="font-size:12px;color:#8a8a93;">keine Orte gefunden</div>'}</div>`;
  }).join('');
}

// --- Marktwert-Verlauf dieses Objekts (aus gespeicherten Snapshots) ---
let objHistChartObj = null;
async function renderObjectHistory(out) {
  const key = out && out.object_key;
  const t = $('objHistTitle'), c = $('objHistChart'), note = $('objHistNote');
  if (!key) { [t, c, note].forEach((e) => e.classList.add('hide')); return; }
  let hist = [];
  try { const res = await fetch(API + '/objects/history?key=' + encodeURIComponent(key)); const j = await res.json(); hist = j.history || []; } catch { return; }
  if (hist.length < 2) {
    t.classList.remove('hide'); note.classList.remove('hide'); c.classList.add('hide');
    note.textContent = 'Erster gespeicherter Stand. Der Marktwert-Verlauf wird ab dem n\u00e4chsten Bericht f\u00fcr dieses Objekt sichtbar.';
    return;
  }
  [t, c, note].forEach((e) => e.classList.remove('hide'));
  const host = _svgHost(c);
  const labels = hist.map((h) => new Date(h.created_at).toLocaleDateString('de-DE'));
  const mv = hist.map((h) => h.market_value);
  const sc = hist.map((h) => h.deal_score);
  host.innerHTML = _svgDualLine({ labels,
    series: [ { name: 'Marktwert \u20ac', vals: mv, color: window._wlc('#C9A84C'), axis: 'L', fill: true },
              { name: 'Deal-Score', vals: sc, color: '#3FA56C', axis: 'R' } ],
    leftTitle: 'MARKTWERT \u20ac', rightTitle: 'SCORE', rightMin: 0, rightMax: 100 });
  note.textContent = hist.length + ' gespeicherte St\u00e4nde \u00b7 \u00e4ltester ' + labels[0] + ', neuester ' + labels[labels.length - 1];
}

/* WDAT-2 · Schnappschuss aller Eingabefelder, auch der dynamisch
 * erzeugten. Kein fester Namensliste — was im Formular steht, kommt mit. */
function _sammleEingaben() {
  const o = {};
  document.querySelectorAll('input[id], select[id], textarea[id]').forEach((e) => {
    if (e.type === 'file' || e.type === 'button' || e.type === 'submit') return;
    if (/^(mz-|lf|dpktFile|loadFileInput)/.test(e.id)) return;
    o[e.id] = (e.type === 'checkbox') ? !!e.checked : e.value;
  });
  o._stufe = (window.Wertermittlung && window.Wertermittlung.stufe) ? window.Wertermittlung.stufe() : 1;
  return o;
}

function _setzeEingaben(o) {
  if (!o) return;
  /* Erst die Stufe, dann die Felder: die Wertermittlungsfelder gibt es
   * nur, wenn die Stufe sie erzeugt hat. */
  if (o._stufe && window.Wertermittlung && window.Wertermittlung.setStufe) {
    try { window.Wertermittlung.setStufe(Number(o._stufe)); } catch (e) {}
  }
  const setzen = () => {
    Object.keys(o).forEach((k) => {
      if (k === '_stufe') return;
      const e = document.getElementById(k);
      if (!e) return;
      if (e.type === 'checkbox') e.checked = !!o[k];
      else e.value = o[k] == null ? '' : o[k];
    });
    /* Damit Ampel, Pflichtfeld-Sperre und abhaengige Bloecke nachziehen. */
    _mbNachziehen();
  };
  setzen();
  setTimeout(setzen, 60);   // nach dem Neuzeichnen der Stufenfelder
}

// --- .dpkt-Upload -> Bericht aus DealPilot-Objekt ---
$('dpktDrop').addEventListener('click', () => $('dpktFile').click());
$('dpktFile').addEventListener('change', async (e) => {
  const file = e.target.files[0]; if (!file) return;
  $('errBox').classList.add('hide');
  try {
    const json = JSON.parse(await file.text());
    const obj = Array.isArray(json) ? json[0] : (json.object || json);
    fillInputsFromDpkt(obj);   // Eingabefelder sichtbar befüllen
    /* v1229c · Ohne das blieb die Ampel nach dem Import stehen: sie meldete
       „fehlt: Objektart", obwohl die Objektart im Feld stand. */
    _mbNachziehen();
    setTimeout(_mbNachziehen, 60);   // nach dem Neuzeichnen der Stufenfelder
    // "Genauere Angaben" aufklappen, damit man sofort ergänzen kann
    const box = $('precBox'), caret = $('precCaret');
    if (box) box.style.display = 'block';
    if (caret) caret.textContent = '\u25BE';
    if (typeof window._precUpd === 'function') window._precUpd();
    // Signal: Objekt geladen, ergänzen + weiterklicken
    const sig = $('loadSignal');
    if (sig) {
      sig.classList.remove('hide');
      sig.innerHTML = '\u2713 <b>Objekt geladen</b> \u2014 die Felder sind ausgefüllt. '
        + 'Du kannst unter <b>\u201eGenauere Angaben\u201c</b> noch ergänzen (Zustand, Ausstattung, Stellplätze, Aufzug \u2026) '
        + 'und dann auf <b>\u201eMarktbericht erstellen\u201c</b> klicken.';
    }
    const btn = $('goBtn');
    if (btn) { btn.style.boxShadow = '0 0 0 3px color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 40%, transparent)'; btn.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  } catch (err) {
    $('errBox').textContent = '\u2717 ' + err.message; $('errBox').classList.remove('hide');
  } finally {
    e.target.value = '';
  }
});

// Eingabefelder aus einem DealPilot-Objekt vorbefuellen, damit sichtbar ist, was geladen wurde.
// Task 6: geladenen Bericht (Replay/.dpkt/Generate) in die Eingabefelder spiegeln,
// damit immer sichtbar ist, um WELCHES Objekt es geht.
/* v895d-saveobj: Marktbericht -> Portfolio-Objekt (POST /objects mit ji_token, same-origin) */
var _mbObjartMap = { ETW:'etw', EFH:'efh', MFH:'mfh', DHH:'dhh', RH:'rh', BUERO:'gewerbe', GESCH:'gewerbe', HOTEL:'gewerbe', GEW:'gewerbe', GAR:'garage' };
function _mbParseAddr(a) {
  a = (a || '').trim(); var str='', hnr='', plz='', ort='';
  var parts = a.split(','); var p0 = (parts[0] || '').trim();
  var m = p0.match(/^(.*?)\s+(\d+\s*[a-zA-Z]?)$/);
  if (m) { str = m[1].trim(); hnr = m[2].replace(/\s+/g, ''); } else { str = p0; }
  var rest = parts.slice(1).join(',').trim();
  var mp = rest.match(/(\d{5})\s+(.+)/);
  if (mp) { plz = mp[1]; ort = mp[2].trim(); } else if (rest) { ort = rest; }
  return { str: str, hnr: hnr, plz: plz, ort: ort };
}
function _mbBuildObjData() {
  var val = function (id) { var el = document.getElementById(id); return el ? String(el.value || '').trim() : ''; };
  var a = _mbParseAddr(val('address')); var ptype = val('ptype');
  var data = {
    plz: a.plz, ort: a.ort, str: a.str, hnr: a.hnr,
    objart: _mbObjartMap[ptype] || 'etw',
    wfl: val('area'), baujahr: val('year'), zimmer: val('rooms'), etage: val('floor'),
    gsfl: val('plot'), einheiten: val('units'),
    kp: val('price'), nkm: val('rent'),
    ds2_energie: (val('energy') || '').toUpperCase(),
    /* WFELD-3 · Rueckweg. Bisher eine Einbahnstrasse: was im Marktbericht
     * ergaenzt wurde, landete nicht im Objekt und musste beim naechsten
     * Bericht erneut getippt werden. */
    garagen: val('garages'), stellpl_aussen: val('outdoor'),
    balkon: val('balcony'), garten: val('garden'), baeder: val('baths'),
    ausstattung: val('quality'), modernis: val('modyear'),
    eq_roof: val('eq_roof'), eq_walls: val('eq_walls'), eq_windows: val('eq_windows'),
    eq_heating: val('eq_heating'), eq_bath: val('eq_bath'), eq_floor: val('eq_floor'),
    eq_guest_wc: val('eq_guest_wc'), eq_store_room: val('eq_store_room'),
    baustatus: val('baustatus'), mea_pct: val('mea'), lzs_pct: val('lzs'),
    /* v1072-WSAV-1 · _mbBuildObjData sammelt ueber DOM-Ids ein und kannte
     * die Felder aus v1067 bis v1072 nicht. Der BERICHT rechnete damit —
     * er bekommt payload() als Ganzes —, das gespeicherte
     * Portfolio-Objekt verlor sie. Beim naechsten Oeffnen waren die
     * 828 m2 Hinterland weg. */
    hinterland_qm: val('hinterlandFlaeche'), hinterland_eur_qm: val('hinterlandWert'),
    hinterland_rentierlich: val('hinterlandRent'),
    garagen_bgf_qm: val('garagenBgf'), garagen_stufe: val('garagenStufe'),
    aussenanlagen_pct: val('aussenPct'),
    nhk_haus: val('nhkHaus'), nhk_geschosse: val('nhkGeschosse'), nhk_dach: val('nhkDach'),
    /* v1074-WSAV-1 · Rueckweg ins Portfolio fuer die 14 neuen Felder —
     * dieselbe Lehre wie v1072-WSAV-1: der Bericht bekommt payload(), das
     * gespeicherte Objekt bekommt NUR, was hier steht. */
    ausst_aussenwaende: val('ausstAussenwaende'), ausst_dach: val('ausstDach'),
    ausst_fenster: val('ausstFenster'), ausst_innenwaende: val('ausstInnenwaende'),
    ausst_decken: val('ausstDecken'), ausst_fussboeden: val('ausstFussboeden'),
    ausst_sanitaer: val('ausstSanitaer'), ausst_heizung: val('ausstHeizung'),
    ausst_technik: val('ausstTechnik'),
    btl_gauben: val('btlGauben'), btl_balkone: val('btlBalkone'),
    btl_vordach: val('btlVordach'), btl_terrassen: val('btlTerrassen'),
    btl_sonstige: val('btlSonstige'),
    /* WSAVE31-1 · die restlichen zehn */
    brw_manuell: val('brwManuell'), brw_stichtag: val('brwStichtag'),
    brw_anpassung_pct: val('brwAnp'), brw_anpassung_grund: val('brwAnpGrund'),
    stellplatz_miete_monat: val('spMiete'), sanierungsjahr: val('sanierungsjahr'),
    zustand: val('cond'), nutzung: val('usage'), modernis_grad: val('modern'),
    /* v1052-WFELD-1 · Seit v1047 stehen diese drei im Formular und wurden
     * nie eingesammelt. Standardstufe 4 eingetragen, Bericht meldete
     * "Standardstufe fehlt"; Modernisierungsgrad gesetzt, gerechnet wurde
     * weiter mit der Schaetzung. Ein Feld, dessen Wert nicht ankommt, ist
     * schlimmer als keins — es sieht aus, als haette man es angegeben. */
    standardstufe: val('standardstufe'),
    grundriss: val('grundriss'),
    mod_punkte: val('modGrad'),
    /* v1121-WSAV-1 · Der Abgleich beider Seiten, den der Backlog verlangt
     * ("Beide Seiten gegeneinander zaehlen, bevor ein Reiter gebaut wird").
     * Gezaehlt: fuenf Felder stehen in payload(), rechnen also im BERICHT
     * mit — und fehlten hier, gingen im gespeicherten Objekt also verloren.
     * Das ist dieselbe Lehre wie v1072-WSAV-1 und v1074-WSAV-1, zum
     * dritten Mal. Die Namen sind genau die, die payload() ohnehin an das
     * Berichts-Backend schickt; nichts wird neu benannt.
     *
     *   Feld              payload() sendet als
     *   bgf               bgf
     *   sonstEinnahmen    sonstige_jahr
     *   aussenanlagen     aussenanlagen
     *   besBauteile       bes_bauteile
     *   sachwertfaktor    sachwertfaktor
     */
    bgf: val('bgf'),
    sonstige_jahr: val('sonstEinnahmen'),
    aussenanlagen: val('aussenanlagen'),
    bes_bauteile: val('besBauteile'),
    sachwertfaktor: val('sachwertfaktor'),
    uk_flaeche: val('ukFlaeche'),   /* v2282 */
    wgfz_objekt: val('wgfzObjekt'),   /* v2361 */
    eq_elevator: (function () {
      var e = document.getElementById('elevator');
      if (!e) return null;
      return (e.type === 'checkbox' ? e.checked : /^(ja|1|true)$/i.test(e.value)) ? 1 : 0;
    })(),
    _mb_source: 'marktbericht'
  };
  Object.keys(data).forEach(function (k) { if (data[k] == null || data[k] === '') delete data[k]; });
  return data;
}
/* v942-mbrep: Dialog "Dieses Objekt gibt es schon".
 * Bis v941 legte JEDER Klick wortlos ein neues Objekt an — auch beim zehnten
 * Mal und auch dann, wenn das Objekt zwei Minuten vorher aus genau diesem
 * Bestand ins Formular geladen wurde (die id war bekannt und wurde ignoriert).
 * "Aktualisieren" setzt NUR svwert + Marktdaten: die Handeingaben (kp, nkm, ze,
 * Finanzierung, Steuer) sind Arbeit, der Bericht ist eine Indikation. */
function _mbAskExisting(ref, label) {
  return new Promise(function (resolve) {
    var ov = document.createElement('div');
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(6,6,8,.66);display:flex;align-items:center;justify-content:center;padding:20px;z-index:99999';
    var run = 'linear-gradient(110deg,var(--wl-e8cc7a, #E8CC7A),var(--wl-c9a84c, #C9A84C) 55%,var(--wl-b8932f, #b8932f))';
    var opt = 'display:flex;align-items:flex-start;gap:11px;border:1.5px solid rgba(42,39,39,.12);border-radius:11px;padding:11px 13px;cursor:pointer;background:#fff;text-align:left;width:100%;font-family:inherit';
    ov.innerHTML =
      '<div style="width:100%;max-width:475px;background:#fff;border-radius:14px;overflow:hidden;box-shadow:0 40px 90px -30px rgba(0,0,0,.75)">'
      + '<div style="background:#0a0a0a;padding:9px 16px;display:flex;align-items:center;justify-content:space-between">'
      +   '<span style="font-family:\'Space Grotesk\',sans-serif;font-weight:700;font-size:14px;color:#fff">Deal<span style="background:'+run+';-webkit-background-clip:text;background-clip:text;color:transparent">Pilot</span></span>'
      +   '<button data-a="x" style="background:none;border:none;color:#7d7668;font-size:19px;cursor:pointer;line-height:1">\u00d7</button></div>'
      + '<div style="background:'+run+';padding:15px 20px">'
      +   '<h3 style="font-family:\'Space Grotesk\',sans-serif;margin:0;font-size:19px;color:#1a1407">Dieses Objekt gibt es schon</h3>'
      +   '<p style="margin:4px 0 0;font-size:12.5px;color:#4a3d18">Der Marktbericht geh\u00f6rt zu einem Objekt in deinem Bestand.</p></div>'
      + '<div style="padding:18px 20px 19px">'
      +   '<div style="border:1px solid rgba(42,39,39,.12);border-radius:11px;padding:11px 13px;background:#F8F6F1;margin-bottom:15px;font-size:13px;font-weight:600;color:#2A2727">'+String(label||ref).replace(/</g,'&lt;')+'</div>'
      +   '<button data-a="upd" style="'+opt+'"><span style="width:26px;height:26px;border-radius:7px;display:grid;place-items:center;flex-shrink:0;background:#F8F6F1;border:1px solid rgba(42,39,39,.12);color:var(--wl-9a7f33, #9a7f33)">\u21bb</span>'
      +     '<span><span style="font-family:\'Space Grotesk\',sans-serif;font-size:13px;font-weight:600;color:#2A2727;display:block;margin-bottom:2px">Objekt aktualisieren</span>'
      +     '<span style="font-size:11.5px;color:#8a8378;line-height:1.45;display:block">Setzt den Marktwert. Finanzierung, Miete und Steuerdaten bleiben unangetastet.</span></span></button>'
      +   '<button data-a="new" style="'+opt+';margin-top:9px"><span style="width:26px;height:26px;border-radius:7px;display:grid;place-items:center;flex-shrink:0;background:#F8F6F1;border:1px solid rgba(42,39,39,.12);color:#B86250">\uff0b</span>'
      +     '<span><span style="font-family:\'Space Grotesk\',sans-serif;font-size:13px;font-weight:600;color:#2A2727;display:block;margin-bottom:2px">Trotzdem neu anlegen</span>'
      +     '<span style="font-size:11.5px;color:#8a8378;line-height:1.45;display:block">Zweites Objekt mit derselben Adresse \u2014 z.B. f\u00fcr eine andere Einheit im Haus.</span></span></button>'
      +   '<button data-a="x" style="margin-top:13px;width:100%;background:none;border:none;color:#8a8378;font-size:12.5px;cursor:pointer;font-family:inherit;padding:7px">Abbrechen</button>'
      + '</div></div>';
    function done(v) { try { ov.remove(); } catch (e) {} document.removeEventListener('keydown', esc); resolve(v); }
    function esc(e) { if (e.key === 'Escape') done(null); }
    ov.addEventListener('click', function (e) {
      if (e.target === ov) return done(null);
      var b = e.target.closest('button'); if (!b) return;
      var a = b.getAttribute('data-a');
      done(a === 'x' ? null : a);
    });
    document.addEventListener('keydown', esc);
    document.body.appendChild(ov);
  });
}

async function _mbSaveAsObject(btn) {
  var tok = ''; try { tok = localStorage.getItem('ji_token') || ''; } catch (e) {}
  if (!tok) { alert('Bitte zuerst im DealPilot-Cockpit einloggen, dann erneut speichern.'); return; }
  var data = _mbBuildObjData();
  if (!data.str && !data.ort) { alert('Bitte zuerst eine Adresse eingeben.'); return; }
  /* v942-mbrep: kennen wir das Objekt schon? Dann fragen statt duplizieren. */
  var _ref = _mbRef();
  if (_ref) {
    var _w = await _mbAskExisting(_ref, window._mbwLabel);
    if (!_w) { return; }
    if (_w === 'upd') { return _mbUpdateObject(btn, _ref); }
  }
  var aiText = null; try { var o = window._lastOut; if (o && o.report_md) aiText = o.report_md; } catch (e) {}
  var old = btn.textContent; btn.textContent = 'Speichere…'; btn.disabled = true;
  try {
    var res = await fetch('/api/v1/objects', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + tok },
      body: JSON.stringify({ data: data, aiAnalysis: aiText, photos: [] })
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    await res.json();
    btn.textContent = '\u2713 Im Portfolio gespeichert'; btn.disabled = true;
  } catch (e) {
    try { console.error('[mb saveObj]', e); } catch (_) {}
    btn.textContent = 'Fehler \u2014 erneut?'; btn.disabled = false;
    setTimeout(function () { btn.textContent = old; }, 2600);
  }
}
/* v942-mbrep: nur svwert + Marktdaten. PATCH statt PUT waere schoener, aber
 * /api/v1/objects/:id nimmt PUT mit {data} — wir lesen, mergen, schreiben. */
async function _mbUpdateObject(btn, ref) {
  var tok = ''; try { tok = localStorage.getItem('ji_token') || ''; } catch (e) {}
  var old = btn.textContent; btn.textContent = 'Aktualisiere\u2026'; btn.disabled = true;
  try {
    var g = await fetch('/api/v1/objects/' + encodeURIComponent(ref), { headers: { Authorization: 'Bearer ' + tok } });
    if (!g.ok) throw new Error('HTTP ' + g.status);
    var o = await g.json(); var cur = (o.item || o.object || o);
    var d = Object.assign({}, cur.data || {});
    var o2 = window._lastOut, mv = null;
    try { mv = o2 && o2.data && o2.data.valuation && o2.data.valuation.market_value && o2.data.valuation.market_value.estimated; } catch (e) {}
    if (mv != null) d.svwert = Math.round(mv);
    var res = await fetch('/api/v1/objects/' + encodeURIComponent(ref), {
      method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok },
      body: JSON.stringify({ data: d })
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    btn.textContent = '\u2713 Objekt aktualisiert'; btn.disabled = true;
  } catch (e) {
    try { console.error('[mb updObj]', e); } catch (_) {}
    btn.textContent = 'Fehler \u2014 erneut?'; btn.disabled = false;
    setTimeout(function () { btn.textContent = old; }, 2600);
  }
}

function _installMbSaveObject() {
  var anchor = document.getElementById('saveFileBtn');
  if (!anchor || document.getElementById('mbSaveObjBtn')) return;
  var b = document.createElement('button'); b.id = 'mbSaveObjBtn'; b.type = 'button'; b.textContent = '\u2605 Als Objekt speichern';
  b.style.cssText = 'flex:1 1 100%;min-width:104px;margin-bottom:8px;border:none;border-radius:999px;padding:10px 14px;font-size:12px;font-weight:700;cursor:pointer;color:#1a1508;background:linear-gradient(110deg,var(--wl-e8cc7a, #E8CC7A),var(--wl-c9a84c, #C9A84C) 55%,var(--wl-b8932f, #b8932f));';
  b.addEventListener('click', function () { _mbSaveAsObject(b); });
  anchor.parentNode.insertBefore(b, anchor);
}
/* v895f-reportslist: Liste vorhandener Marktberichte zu diesem Objekt (links) + Abruf via /reports/one */
function _mbAuth(){ try{ var t=localStorage.getItem('ji_token')||''; return t?{Authorization:'Bearer '+t}:{}; }catch(e){ return {}; } } /* v942 */
function _mbFmtDate(s){ try{ var d=new Date(s); return d.toLocaleDateString('de-DE')+' '+d.toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'}); }catch(e){ return s||''; } }
function _mbEnsureReportsPanel(){
  var p=document.getElementById('mbReportsPanel'); if(p) return p;
  /* v943-layout
   * ────────────────────────────────────────────────────────────────────────
   * NICHT ins Grid haengen! .grid ist zweispaltig (380px 1fr). Ein drittes
   * Kind schiebt das Formular in die 1fr-Spalte und das Ergebnis in die
   * naechste Zeile auf 380px. Genau das ist bis v942 passiert.
   * Anker ist deshalb das Grid selbst — die Liste kommt DAVOR, als
   * Geschwister in #view-report: volle Breite, direkt unter der Karte.
   */
  var target=document.querySelector('#view-report .grid')||document.querySelector('.grid');
  if(!target||!target.parentNode) return null;
  if(!document.getElementById('mbReportsStyle')){
    var st=document.createElement('style'); st.id='mbReportsStyle';
    /* v942-mbrep: Look = Deal-Aktion-Tab (.dab-panel/.dab-doc-row), reinweiss,
       Gold ueber var(--wl-<hex>, #<hex>) — die W30-Konvention. Alle vier Toene
       (C9A84C/E8CC7A/b8932f/9a7f33) stehen bereits in WL_TINTS, die Liste
       bleibt unangetastet. */
    st.textContent='#mbReportsPanel{background:#fff}'
     +'#mbReportsPanel .mbrep-top{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}'
     /* v2198c · Responsive-Check 320 px: die Umschaltgruppe (Dieses Objekt | Alle | Zuklappen, 228 px)
        war breiter als die Zeile (151 px) und wurde abgeschnitten - sie bricht jetzt selbst um. */
     +'#mbReportsPanel .mbrep-top>span{display:flex;flex-wrap:wrap;gap:6px;max-width:100%;min-width:0}'
     +'#mbReportsPanel .mbrep-h{font-family:"Space Grotesk",sans-serif;font-size:11px;font-weight:700;letter-spacing:.5px;text-transform:uppercase;color:var(--wl-9a7f33, #9a7f33)}'
     +'#mbReportsPanel .mbrep-h b{color:#2A2727;font-family:"JetBrains Mono",monospace}'
     +'#mbReportsPanel .mbrep-f{display:inline-flex;border:1.5px solid rgba(42,39,39,.12);border-radius:9px;overflow:hidden;background:#fff}'
     +'#mbReportsPanel .mbrep-f button{font-family:"Space Grotesk",sans-serif;font-weight:600;font-size:11.5px;color:#8a8378;background:transparent;border:none;padding:6px 14px;cursor:pointer;border-radius:0}'
     +'#mbReportsPanel .mbrep-f button.on{background:linear-gradient(110deg,var(--wl-e8cc7a, #E8CC7A),var(--wl-c9a84c, #C9A84C) 55%,var(--wl-b8932f, #b8932f));color:#1a1508}'
     +'#mbReportsPanel .mbrep-row{display:flex;align-items:center;gap:14px;padding:14px 4px;border-top:1px solid rgba(42,39,39,.1)}'
     +'#mbReportsPanel .mbrep-row:first-of-type{margin-top:14px}'
     +'#mbReportsPanel .mbrep-icb{width:44px;height:44px;border-radius:11px;background:#F8F6F1;border:1px solid rgba(42,39,39,.12);display:flex;align-items:center;justify-content:center;color:var(--wl-9a7f33, #9a7f33);flex-shrink:0}'
     +'#mbReportsPanel .mbrep-main{flex:1;min-width:0}'
     +'#mbReportsPanel .mbrep-l1{display:flex;align-items:center;gap:8px;margin-bottom:3px}'
     +'#mbReportsPanel .mbrep-kz{font-family:"Space Grotesk",sans-serif;font-size:9px;font-weight:700;letter-spacing:.5px;text-transform:uppercase;color:#1a1508;background:linear-gradient(110deg,var(--wl-e8cc7a, #E8CC7A),var(--wl-c9a84c, #C9A84C) 55%,var(--wl-b8932f, #b8932f));border-radius:4px;padding:2px 6px;white-space:nowrap}'
     +'#mbReportsPanel .mbrep-kz.none{background:none;border:1px dashed rgba(42,39,39,.28);color:#8a8378}'
     +'#mbReportsPanel .mbrep-addr{font-size:13.5px;font-weight:600;color:#2A2727;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
     +'#mbReportsPanel .mbrep-date{font-family:"JetBrains Mono",monospace;font-size:11px;color:#8a8378}'
     +'#mbReportsPanel .mbrep-mv{font-family:"JetBrains Mono",monospace;font-size:14.5px;font-weight:700;color:#2A2727;white-space:nowrap;text-align:right}'
     +'#mbReportsPanel .mbrep-mv small{display:block;font-family:"Space Grotesk",sans-serif;font-size:9px;font-weight:700;letter-spacing:.5px;text-transform:uppercase;color:var(--wl-9a7f33, #9a7f33);margin-top:2px}'
     +'#mbReportsPanel .mbrep-mv.nod{color:#8a8378;font-weight:500;font-size:11.5px}'
     +'#mbReportsPanel .mbrep-act{display:flex;gap:7px;flex-shrink:0}'
     +'#mbReportsPanel .mbrep-act button{font-family:"Space Grotesk",sans-serif;font-size:11.5px;font-weight:600;border:1.5px solid rgba(42,39,39,.12);background:#fff;color:#2A2727;border-radius:9px;padding:7px 13px;cursor:pointer}'
     +'#mbReportsPanel .mbrep-act button:hover{border-color:var(--wl-c9a84c, #C9A84C);color:var(--wl-9a7f33, #9a7f33)}'
     +'#mbReportsPanel .mbrep-empty{color:#8a8378;font-size:12.5px;padding:16px 4px;border-top:1px solid rgba(42,39,39,.1);margin-top:14px}'
     /* v944-collapse: KEINE zwei Spalten — ein Bericht pro Zeile. "Volle Breite"
        heisst volle Breite fuer die Zeile, nicht zwei Zeilen nebeneinander. */
     +'#mbReportsPanel .mbrep-list{display:none}'
     +'#mbReportsPanel.open .mbrep-list{display:block;container-type:inline-size;container-name:mbrep}'
     +'#mbReportsPanel .mbrep-tog{display:inline-flex;align-items:center;gap:7px;font-family:"Space Grotesk",sans-serif;font-size:11.5px;font-weight:600;color:#8a8378;background:none;border:none;cursor:pointer;padding:6px 2px}'
     +'#mbReportsPanel .mbrep-tog:hover{color:var(--wl-9a7f33, #9a7f33)}'
     +'#mbReportsPanel .mbrep-tog .chev{display:inline-block;transition:transform .18s;font-size:9px}'
     +'#mbReportsPanel.open .mbrep-tog .chev{transform:rotate(90deg)}'
     +'#mbReportsPanel:not(.open) .mbrep-top{padding-bottom:0}'
     /* v967-delcss: Loeschen grau in Ruhe, rot beim Hover — Rot ist Statusfarbe,
        bleibt hart (keine WL_TINTS). */
     +'#mbReportsPanel .mbrep-del{width:34px;height:34px;flex:0 0 auto;border:1px solid rgba(42,39,39,.16);border-radius:9px;background:none;color:#9a9288;font-size:14px;line-height:1;cursor:pointer}'
     +'#mbReportsPanel .mbrep-del:hover{color:#B8625C;border-color:#B8625C;background:#FBF3F2}'
     /* v2004 · Hier stand @media(max-width:600px). Die Absicht war
        richtig, der Massstab falsch: gemessen wird das FENSTER (1568 px),
        waehrend die Liste nach dem Oeffnen eines Berichts in einer 290 px
        schmalen Spalte sitzt. Die Regel sah vorhanden aus und war tot.
        @container misst die Liste selbst. Bei schmaler Spalte wird aus
        der Zeile ein Block: Kennung und Adresse oben, darunter Datum und
        Wert, die Knoepfe in eigener Reihe - statt vier Spalten auf einer
        Breite, die fuer eine reicht. */
     +'@container mbrep (max-width:560px){'
       +'#mbReportsPanel .mbrep-row{flex-wrap:wrap;gap:6px 10px;align-items:flex-start}'
       +'#mbReportsPanel .mbrep-icb{display:none}'
       +'#mbReportsPanel .mbrep-main{flex:1 1 100%}'
       +'#mbReportsPanel .mbrep-l1{flex-wrap:wrap;gap:6px}'
       +'#mbReportsPanel .mbrep-addr{white-space:normal;line-height:1.35}'
       +'#mbReportsPanel .mbrep-mv{flex:0 0 auto;text-align:left;font-size:13px}'
       +'#mbReportsPanel .mbrep-mv small{display:inline;margin-left:5px}'
       +'#mbReportsPanel .mbrep-act{flex:1 1 auto;justify-content:flex-end;gap:5px}'
       +'#mbReportsPanel .mbrep-act button{padding:6px 10px;font-size:11px}'
     +'}';
    document.head.appendChild(st);
  }
  p=document.createElement('div'); p.className='panel'; p.id='mbReportsPanel'; p.style.display='none'; /* v942: wird von _mbLoadReportsList gesteuert */
  p.style.margin='0 0 22px';                 /* v943: gleicher Abstand wie .grid gap */
  target.parentNode.insertBefore(p, target);  /* VOR dem Grid -> volle Breite */
  return p;
}
async function _mbOpenReport(rid, asPdf){
  try{
    var res=await fetch(API + '/reports/one?id=' + encodeURIComponent(rid), { headers:_mbAuth() }); /* v942 */
    if(!res.ok) throw new Error('HTTP '+res.status);
    var out=await res.json(); render(out);
    if(asPdf){ try{ await _mbBerichtPdf(out); }catch(e){ var _off0=false; try{ _off0=new URLSearchParams(location.search).get('autopdf')==='1'; }catch(x){} if(_off0) throw e; alert('PDF-Fehler: '+e.message); } }   /* v5400d1 · nur noch das neue Design */
    else { _mbScrollTop(); } /* v945-scroll */
  }catch(e){
    /* v949-autopdf: im Offscreen-Betrieb gibt es niemanden, der ein alert() sieht.
     * Fehler nach oben durchreichen, statt ihn in einem unsichtbaren iframe zu begraben. */
    var _off = false; try { _off = new URLSearchParams(location.search).get('autopdf') === '1'; } catch (x) {}
    if (_off) throw e;
    alert('Bericht konnte nicht geladen werden: '+e.message);
  }
}
/* v942-mbrep: Liste — EIN Aufruf-Pfad, drei Ausloeser (Boot, Objektwahl, nach
 * dem Erstellen). Bis v941 gab es ZWEI Pfade, die verschiedene Spalten
 * abfragten: Boot fragte ?ref=external_ref (fand nie was, weil dort das
 * Kuerzel stand), render() fragte ?key=object_key (fand die geo-Gruppe).
 * Deshalb erschien die Tabelle erst NACH dem Erstellen. */
var _mbRepScope = 'obj';   /* 'obj' | 'all' */
/* v944-collapse: zugeklappt per Default. Der Marktbericht ist die Hauptsache,
   die Historie das Nachschlagewerk — die soll nicht jedes Mal den Blick verstellen.
   Entscheidung haelt ueber Neuladen. */
var _mbRepOpen = (function(){ try{ return localStorage.getItem('dp_mbrep_open') === '1'; }catch(e){ return false; } })();
var _mbRepLast  = null;    /* letzte {key,ref} fuer Neuzeichnen beim Umschalten */

function _mbEur(n){ try{ return new Intl.NumberFormat('de-DE').format(Math.round(n))+' \u20ac'; }catch(e){ return String(n); } }
var _MB_DOC_ICO = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7">'
  + '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h8M8 17h5"/></svg>';

function _mbRepRow(h){
  try { if (h && h.report_id != null) _mbRidRef[String(h.report_id)] = h.external_ref || null; } catch (e) {} /* v2542m */
  var kz = h.object_label
    ? '<span class="mbrep-kz">'+String(h.object_label).replace(/</g,'&lt;')+'</span>'
    : '<span class="mbrep-kz none">ohne Objekt</span>';
  var addr = String(h.address || 'Adresse unbekannt').replace(/</g,'&lt;');
  var mv = (h.market_value != null && h.market_value !== '')
    ? '<div class="mbrep-mv">'+_mbEur(h.market_value)+'<small>Marktwert</small></div>'
    : '<div class="mbrep-mv nod">keine Daten</div>';
  return '<div class="mbrep-row"><span class="mbrep-icb">'+_MB_DOC_ICO+'</span>'
    + '<div class="mbrep-main"><div class="mbrep-l1">'+kz+'<span class="mbrep-addr">'+addr+'</span></div>'
    + '<span class="mbrep-date">'+_mbFmtDate(h.created_at)+'</span></div>'+mv
    + '<span class="mbrep-act"><button type="button" class="mbrep-view" data-rid="'+h.report_id+'">Ansehen</button>'
    + '<button type="button" class="mbrep-pdf" data-rid="'+h.report_id+'">PDF</button>'
    /* v967-delbtn: endgueltig loeschen — Rueckfrage in _mbDeleteReport(). */
    + '<button type="button" class="mbrep-del" title="Bericht endg\u00fcltig l\u00f6schen" data-rid="'+h.report_id+'">\u2715</button></span></div>';
}

async function _mbLoadReportsList(opts){
  opts=opts||{};
  if(opts.scope) _mbRepScope=opts.scope;
  if(opts.key||opts.ref) _mbRepLast={key:opts.key||null, ref:opts.ref||null};
  var host=_mbEnsureReportsPanel(); if(!host) return;

  var key=(_mbRepLast&&_mbRepLast.key)||null;
  var ref=(_mbRepLast&&_mbRepLast.ref)||_mbRef();
  var qs='';
  if(_mbRepScope==='obj'){
    if(key) qs='key='+encodeURIComponent(key);
    else if(ref) qs='ref='+encodeURIComponent(ref);
  }
  /* scope==='all' -> ohne key/ref: die Route liefert ALLE Berichte DIESES Users
     (User-Filter sitzt im mb-Backend, v942-userbind). */

  function head(n){
    /* v944-collapse: Kopf zeigt Anzahl + Klapp-Umschalter. Filter nur sichtbar,
       wenn aufgeklappt — zugeklappt waere er sinnlos. */
    return '<div class="mbrep-top"><span class="mbrep-h">Vorhandene Marktberichte <b>('+n+')</b></span>'
      + '<span style="display:flex;align-items:center;gap:12px">'
      + (_mbRepOpen ? ('<span class="mbrep-f"><button type="button" data-scope="obj"'+(_mbRepScope==='obj'?' class="on"':'')+'>Dieses Objekt</button>'
      + '<button type="button" data-scope="all"'+(_mbRepScope==='all'?' class="on"':'')+'>Alle</button></span>') : '')
      + '<button type="button" class="mbrep-tog"><span class="chev">\u25B6</span>'+(_mbRepOpen?'Zuklappen':'Anzeigen')+'</button>'
      + '</span></div>';
  }
  function wire(){
    host.classList.toggle('open', !!_mbRepOpen);   /* v944-collapse */
    var tg = host.querySelector('.mbrep-tog');
    if (tg) tg.addEventListener('click', function(){
      _mbRepOpen = !_mbRepOpen;
      try { localStorage.setItem('dp_mbrep_open', _mbRepOpen ? '1' : '0'); } catch(e){}
      _mbLoadReportsList({});
    });
    host.querySelectorAll('.mbrep-f button').forEach(function(b){
      b.addEventListener('click',function(){ _mbLoadReportsList({scope:b.getAttribute('data-scope')}); });
    });
    host.querySelectorAll('.mbrep-view').forEach(function(b){ b.addEventListener('click',function(){ _mbOpenReport(b.getAttribute('data-rid'),false); }); });
    host.querySelectorAll('.mbrep-pdf').forEach(function(b){ b.addEventListener('click',function(){ _mbOpenReport(b.getAttribute('data-rid'),true); }); });
    host.querySelectorAll('.mbrep-del').forEach(function(b){ b.addEventListener('click',function(){ _mbDeleteReport(b); }); }); /* v967-delwire */
  }

  if(_mbRepScope==='obj' && !qs){
    host.innerHTML=head(0)+'<div class="mbrep-list"><div class="mbrep-empty">Kein Objekt gew\u00e4hlt. Oben ein Bestandsobjekt laden oder auf \u201eAlle\u201c umschalten.</div></div>'; /* v944 */
    host.style.display=''; wire(); return;
  }
  try{
    var res=await fetch(API + '/objects/history' + (qs?('?'+qs):''), { headers:_mbAuth() });
    var j=await res.json();
    /* v2387 · Stufe 1 ist KEIN Bericht (Marcel 19.10.2026: „das, was jetzt auf der
       Karte angezeigt wird … da wuerde ich gar keinen Bericht machen"). Ihre Werte
       stehen weiter in mb.object_snapshots, in der Liste der Berichte stehen sie nicht. */
    var reps=((j&&j.history)||[]).filter(function(h){ return h && h.report_id!=null && h.ai_mode!=='schnell'; });
    reps.sort(function(a,b){ return new Date(b.created_at)-new Date(a.created_at); });
    if(!reps.length){
      host.innerHTML=head(0)+'<div class="mbrep-list"><div class="mbrep-empty">'
        +(_mbRepScope==='all'?'Noch keine Marktberichte.':'Noch kein Marktbericht f\u00fcr dieses Objekt \u2014 Daten pr\u00fcfen und \u201eMarktbericht erstellen\u201c klicken.')
        +'</div></div>'; /* v944 */
      host.style.display=''; wire(); return;
    }
    host.innerHTML=head(reps.length)+'<div class="mbrep-list">'+reps.map(_mbRepRow).join('')+'</div>'; /* v943 */
    host.style.display=''; wire();
  }catch(e){ try{ console.warn('[mb reportslist]',e); }catch(_){ } }
}

/* v967-delreport
 * Loescht einen Marktbericht ENDGUELTIG — dieselbe v966-Route wie der Knopf
 * in Deal-Aktion: der Proxy setzt user_id aus dem Token (v942-userbind), das
 * mb-backend prueft den Besitz am Snapshot und loescht in einer Transaktion
 * ueber alle sechs Tabellen. 404 -> fremd/unbekannt, nichts geloescht.
 * Die Rueckfrage nennt Adresse+Datum der Zeile — bei sechs gleich aussehenden
 * Eintraegen trifft sonst jemand den falschen. */
async function _mbDeleteReport(btn) {
  try {
    var rid = parseInt(btn.getAttribute('data-rid'), 10);
    if (!rid) return;
    var row = btn.closest('.mbrep-row');
    var was = '';
    if (row) {
      var a = row.querySelector('.mbrep-addr'); var d = row.querySelector('.mbrep-date');
      was = '\n\n' + ((a && a.textContent) || '') + '\n' + ((d && d.textContent) || '');
    }
    if (!window.confirm('Diesen Marktbericht endg\u00fcltig l\u00f6schen?' + was + '\n\nDas kann nicht r\u00fcckg\u00e4ngig gemacht werden.')) return;
    var res = await fetch(API + '/reports/' + rid, { method: 'DELETE', headers: _mbAuth() });
    if (!res.ok) {
      var err = null; try { err = await res.json(); } catch (e) {}
      alert('L\u00f6schen fehlgeschlagen' + (err && err.error ? ': ' + err.error : ' (' + res.status + ')'));
      return;
    }
    _mbLoadReportsList({}); // Liste + Zaehler im Kopf neu
  } catch (e) {
    try { alert('L\u00f6schen fehlgeschlagen: ' + e.message); } catch (x) {}
  }
}

function fillInputsFromReport(out) {
  const ref = out && out.data && out.data.ref;
  if (!ref) return;
  const set = (id, v) => { const el = $(id); if (el && v != null && v !== '') el.value = v; };
  const addr = (out.data.address && out.data.address.formatted) || ref.address;
  set('address', addr);
  set('ptype', ref.property_type); set('usage', ref.usage_type);
  set('area', ref.living_area); set('rooms', ref.rooms); set('year', ref.build_year);
  if (ref.floor != null) set('floor', ref.floor);
  set('cond', ref.condition);
  if (ref.quality) set('quality', ref.quality);
  if (ref.modernization) set('modern', ref.modernization);
  if (ref.energy_class) set('energy', String(ref.energy_class).toUpperCase().trim()[0]);
  set('price', ref.purchase_price); set('rent', ref.monthly_net_rent);
  if (ref.plot_area) set('plot', ref.plot_area);
  if (ref.units) set('units', ref.units);
}

/* ── v1229c · EINE Stelle, die die Ampel nachziehen laesst ────────────────
   Nach dem Fuellen von Formularfeldern per Skript feuert kein `change` —
   Ampel, Pflichtfeld-Sperre und die abhaengigen Bloecke bleiben stehen, bis
   jemand ein Feld anfasst. Der Weg ueber `setzen()` machte das laengst; der
   .dpkt-Import machte es nicht, und deshalb stand dort nach dem Laden
   „fehlt: Objektart", obwohl die Objektart drin war.

   Die Liste steht bewusst nur hier. Zwei Aufrufer mit je eigener Liste sind
   genau die Doppelliste, an der diese App schon mehrfach gescheitert ist —
   und die zweite haette `address` gebraucht, die erste nicht. */
function _mbNachziehen() {
  ['ptype', 'area', 'year', 'baustatus', 'mea', 'address'].forEach((id) => {
    const e = document.getElementById(id);
    if (e) e.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

function fillInputsFromDpkt(o) {
  if (!o || typeof o !== 'object') return;
  // Objekt rekursiv flach machen -> { lowercaseKey: primitiveValue }. Findet auch verschachtelte
  // Felder (z.B. unter .data/.kpis) – Ursache dafuer, dass vorher "nichts" ankam.
  const flat = {};
  (function walk(obj, depth) {
    if (!obj || typeof obj !== 'object' || depth > 5) return;
    for (const [k, v] of Object.entries(obj)) {
      if (v == null) continue;
      if (typeof v === 'object') { walk(v, depth + 1); continue; }
      const kk = String(k).toLowerCase();
      if (flat[kk] == null || flat[kk] === '') flat[kk] = v;
    }
  })(o, 0);
  const g = (keys) => { for (const k of keys) { const kk = String(k).toLowerCase(); if (flat[kk] != null && flat[kk] !== '') return flat[kk]; } return null; };
  const set = (id, v) => { const el = $(id); if (el && v != null && v !== '') el.value = v; };

  let addr = g(['adresse', 'address', 'objekt_adresse', 'standort', 'strasse_nr', 'strassehausnr']);
  if (!addr) {
    const str = g(['strasse', 'street', 'str']); const hnr = g(['hausnummer', 'hausnr', 'nr']);
    const plz = g(['plz', 'postleitzahl', 'postcode', 'zip']); const ort = g(['ort', 'stadt', 'city', 'gemeinde']);
    addr = [[str, hnr].filter(Boolean).join(' '), [plz, ort].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  }
  set('address', addr);
  /* WFELD-1 · 'objart' war der fehlende Alias — genau so heisst das Feld im
   * Objekt. Ohne ihn blieb der Objekttyp leer, und daran hing die halbe
   * Fehlerkette im Bericht. */
  const pt = g(['objart', 'objekttyp', 'objektart', 'property_type', 'typ', 'art']);
  /* v1229b · 'haus' und 'wohnung' gibt es im Auswahlfeld nicht. Die alten
     zwei Zeilen schrieben genau diese Werte in <select id="ptype">, dessen
     Optionen ETW/EFH/MFH/DHH/RH/… heissen — gemessen im Browser: die
     Zuweisung setzt selectedIndex auf -1 und value auf ''. Der .dpkt-Import
     hat die Objektart also nie gesetzt, und daran haengt istWohnung() und
     damit, ob der Sachwert ueberhaupt erscheint.

     mapPtype() in mb-objektwahl.js kann das seit v1136c richtig, inklusive
     Doppelhaus, Reihenhaus und Gewerbe. Sie wird geholt, nicht abgeschrieben
     — und sie liefert null, wenn sie nichts erkennt. Dann bleibt das Feld
     leer und die Ampel sagt „fehlt: Objektart", statt etwas zu raten. */
  const _ptCode = (pt && typeof window._mbMapPtype === 'function') ? window._mbMapPtype(pt) : null;
  if (_ptCode) set('ptype', _ptCode);
  const us = g(['nutzung', 'usage_type', 'usage', 'nutzungsart']);
  if (us && /eigen/i.test(String(us))) set('usage', 'eigennutzung'); else if (us) set('usage', 'kapitalanlage');
  set('area', g(['wohnflaeche', 'wohnflaeche_qm', 'wohnflaeche_m2', 'flaeche', 'living_area', 'wfl']));
  set('rooms', g(['zimmer', 'anzahl_zimmer', 'zimmeranzahl', 'rooms']));
  set('year', g(['baujahr', 'build_year', 'baujahr_jahr']));
  set('floor', g(['etage', 'geschoss', 'floor', 'stockwerk']));
  set('price', g(['kaufpreis', 'kaufpreis_eur', 'preis', 'price', 'kp']));
  set('rent', g(['kaltmiete', 'kaltmiete_monat', 'nettokaltmiete', 'miete', 'rent', 'monatsmiete']));
  const en = g(['ds2_energie', 'energieklasse', 'energie_label', 'energy_class', 'energieeffizienzklasse']);
  if (en) set('energy', String(en).toUpperCase().trim()[0]);

  /* WFELD-2 · Die uebrigen 19 Felder. Gemessen: von 34 Formularfeldern wurden
   * 11 uebernommen. Der Rest musste bei jedem Bericht neu getippt werden —
   * darunter die Gewerkefelder, die das Anlage-2-Modell fuer die
   * Restnutzungsdauer fuettern. Die heissen beidseitig gleich. */
  set('plot', g(['gsfl', 'grundstueck', 'grundstuecksflaeche', 'grundstucksflache', 'plot_area', 'gs_flaeche']));
  /* WSAVE31-2 · Gegenstueck zum Rueckweg. Speichern ohne Laden ist folgenlos. */
  set('brwManuell', g(['brw_manuell', 'brw', 'bodenrichtwert']));
  set('brwStichtag', g(['brw_stichtag', 'bodenrichtwert_stichtag']));
  set('brwAnp', g(['brw_anpassung_pct']));
  set('brwAnpGrund', g(['brw_anpassung_grund']));
  set('spMiete', g(['stellplatz_miete_monat']));
  set('sanierungsjahr', g(['sanierungsjahr', 'modernis']));
  set('usage', g(['nutzung', 'usage', 'nutzungsart']));
  set('modern', g(['modernis_grad', 'modernisierung']));
  set('mea', g(['mea_pct', 'mea', 'miteigentumsanteil']));
  set('lzs', g(['lzs_pct', 'liegenschaftszins']));
  set('baustatus', g(['baustatus']));
  set('units', g(['einheiten', 'anzahl_we', 'we', 'wohneinheiten', 'units']));
  set('garages', g(['garagen', 'garage', 'tg_stellplaetze', 'garages']));
  set('outdoor', g(['stellpl_aussen', 'aussenstellplaetze', 'stellplaetze_aussen', 'outdoor_spaces']));
  set('balcony', g(['balkon', 'balkon_qm', 'balkonflaeche', 'terrasse', 'balcony_area']));
  set('garden', g(['garten', 'garten_qm', 'gartenflaeche', 'garden_area']));
  set('baths', g(['baeder', 'badezimmer', 'anzahl_baeder', 'bathrooms']));
  set('modyear', g(['modernis', 'modernisierungsjahr', 'sanierungsjahr', 'modernization_year']));
  const _lift = g(['eq_elevator', 'aufzug', 'elevator', 'fahrstuhl']);
  if (_lift != null) {
    const _el = $('elevator');
    if (_el) {
      const _ja = /^(1|true|ja|yes|vorhanden)$/i.test(String(_lift));
      if (_el.type === 'checkbox') _el.checked = _ja; else _el.value = _ja ? 'ja' : 'nein';
    }
  }
  const _qual = g(['ausstattung', 'qualitaet', 'quality', 'ausstattungsstandard']);
  if (_qual) {
    const _qs = String(_qual).toLowerCase();
    const _q = /gehoben|hochwertig|luxus|stark/.test(_qs) ? 'gehoben'
      : /einfach|schlicht|niedrig/.test(_qs) ? 'einfach' : 'normal';
    set('quality', _q);
  }
  /* Gewerke: Feldnamen beidseitig identisch, deshalb ohne Uebersetzung. */
  ['eq_roof', 'eq_walls', 'eq_windows', 'eq_heating', 'eq_bath', 'eq_floor',
   'eq_guest_wc', 'eq_store_room'].forEach(function (k) { set(k, g([k])); });
  const zu = g(['zustand', 'condition']);
  if (zu) { const z = String(zu).toLowerCase().trim(); const opt = ['gepflegt', 'neuwertig', 'saniert', 'modernisiert', 'normal', 'renovierungsbeduerftig'].find((x) => x === z || z.includes(x.slice(0, 5))); if (opt) set('cond', opt); }
}

/* v1077-mb-touch — Karte auf dem Telefon bedienbar machen.

   Leaflet zieht die Karte per Voreinstellung schon mit EINEM Finger. In
   einer langen Berichtsseite heisst das: wer beim Scrollen die Karte
   trifft, bleibt darin haengen und kommt nicht weiter. Deshalb wie bei
   Google Maps: ein Finger scrollt die Seite, zwei Finger bewegen und
   zoomen die Karte. Ein kurzer Hinweis erscheint, wenn jemand es mit
   einem Finger versucht.

   Nur auf Zeigern ohne Hover — auf Maus und Trackpad bleibt alles wie
   gehabt. touchZoom (Kneifen) bleibt in jedem Fall an. */
function _mbMapTouch(m) {
  try {
    if (!m || !window.matchMedia || !window.matchMedia('(hover: none)').matches) return;
    var el = m.getContainer();
    if (!el) return;
    m.dragging.disable();

    var hint = document.createElement('div');
    hint.className = 'mb-map-hint';
    hint.textContent = 'Mit zwei Fingern bewegen und zoomen';
    el.appendChild(hint);
    var hideTimer = null;
    function flash() {
      hint.classList.add('on');
      if (hideTimer) clearTimeout(hideTimer);
      hideTimer = setTimeout(function () { hint.classList.remove('on'); }, 1200);
    }

    el.addEventListener('touchstart', function (e) {
      if (e.touches && e.touches.length > 1) { m.dragging.enable(); hint.classList.remove('on'); }
      else { m.dragging.disable(); flash(); }
    }, { passive: true });
    el.addEventListener('touchend', function (e) {
      if (!e.touches || e.touches.length < 2) m.dragging.disable();
    }, { passive: true });
  } catch (e) { /* ohne Touch-Sonderweg bleibt die Karte wie bisher */ }
}

function drawMap(lat, lon, comps) {
  if (!map) {
    map = L.map('map', { zoomControl: true }).setView([lat, lon], 16);
    /* v2004 · Carto verlangt seit Kurzem einen Schluessel und liefert
       fuer JEDE Kachel dieselbe Grafik "API KEY REQUIRED" - gemessen:
       drei verschiedene Kacheln, drei Zoomstufen, HTTP 200, 2049 Byte,
       md5 502fc5f6793fad87, identisch. Ein Ausfall mit Statuscode 200
       loest kein tileerror aus; Leaflet zeichnet ihn brav.
       OSM-Standard braucht keinen Schluessel. ACHTUNG: dort gibt es
       weder Subdomains ({s}) noch Retina-Kacheln ({r}) - beide
       Platzhalter muessen raus, sonst laufen die Anfragen ins Leere. */
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap-Mitwirkende', maxZoom: 19,
    }).addTo(map);
    /* v3209 · Bodenrichtwertzonen als Flaechen (Marcel 07.11.2026 nach dem
       IWA-Abgleich). Bundesweiter WMS der Gutachterausschuesse - derselbe
       Dienst, den der Connector als Rueckfall abfragt (registry.js,
       borisd_wms); dl-de/by-2-0 verlangt den Vermerk. Bayern und SH sind
       dort nicht enthalten - dort bleibt die Ebene leer. Erst ab Zoom 14,
       darunter waere das Kachelbild nur rote Linien. */
    try {
      var brwZonen = L.tileLayer.wms('https://www.wms.nrw.de/boris/wms_de_bodenrichtwerte', {
        layers: 'brw_wohnbauflaeche,brw_gemischte_bauweise,brw_gewerbliche_bauweise,brw_sonderbauflaeche',
        format: 'image/png', transparent: true, version: '1.3.0', tileSize: 512,
        minZoom: 14, maxZoom: 19, opacity: 0.85,
        attribution: '© Gutachterausschüsse für Grundstückswerte, dl-de/by-2-0 (bodenrichtwerte-boris.de)',
      }).addTo(map);
      L.control.layers(null, { 'Bodenrichtwertzonen': brwZonen }, { collapsed: false, position: 'topright' }).addTo(map);
    } catch (e) { /* ohne Zonen bleibt die Karte wie bisher */ }
    _mbMapTouch(map);
  } else {
    map.setView([lat, lon], 14);
  }
  if (marker) map.removeLayer(marker);
  if (compLayer) map.removeLayer(compLayer);

  marker = L.circleMarker([lat, lon], { radius: 10, color: window._wlc('#C9A84C'), fillColor: window._wlc('#C9A84C'), fillOpacity: 1 })
    .addTo(map).bindPopup('<b>Objekt</b>');

  compLayer = L.layerGroup();
  (comps || []).forEach(c => {
    if (typeof c.lat === 'number' && typeof c.lon === 'number') {
      L.circleMarker([c.lat, c.lon], { radius: 5, color: '#5a8dd6', fillColor: '#5a8dd6', fillOpacity: .8 })
        .bindPopup(`${c.living_area} m² · ${new Intl.NumberFormat('de-DE').format(c.price_per_sqm)} €/m²`)
        .addTo(compLayer);
    }
  });
  compLayer.addTo(map);
  setTimeout(() => map.invalidateSize(), 100);
}


function drawChart(sale, objSqm) {
  const host = _svgHost($('chart'));
  const stat = [ ['Minimum', sale.min_per_sqm], ['25 %', sale.q25_per_sqm], ['Median', sale.median_per_sqm],
    ['75 %', sale.q75_per_sqm], ['Maximum', sale.max_per_sqm], ['Dieses Objekt', objSqm] ];
  const labels = stat.map((s) => s[0]);
  const data = stat.map((s) => (s[1] != null ? Math.round(s[1]) : null));
  const median = sale.median_per_sqm != null ? Math.round(sale.median_per_sqm) : null;
  host.innerHTML = _svgBars({ labels, data, median, band: { lo: sale.q25_per_sqm != null ? Math.round(sale.q25_per_sqm) : null, hi: sale.q75_per_sqm != null ? Math.round(sale.q75_per_sqm) : null }, highlight: 'Dieses Objekt', unit: '\u20ac/m\u00b2' });
}

// Mini-Markdown -> HTML (Überschriften, Listen, fett). Bewusst klein gehalten.
function mdToHtml(md) {
  md = String(md || '').split('\n').filter((l) => !/^\s*\*{0,2}Fakten:?\*{0,2}/i.test(l)).join('\n');
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const lines = md.split('\n');
  let html = '', inList = false;
  for (let raw of lines) {
    let line = raw.trimEnd();
    if (/^#\s+/.test(line)) { html += closeL(); html += '<h1>' + inline(esc(line.replace(/^#\s+/, '').replace(/^[A-Z]\d?\)\s*/, ''))) + '</h1>'; continue; }
    if (/^##\s+/.test(line)) { html += closeL(); html += '<h2>' + inline(esc(line.replace(/^##\s+/, '').replace(/^[A-Z]\d?\)\s*/, ''))) + '</h2>'; continue; }
    if (/^[-*]\s+/.test(line)) { if (!inList) { html += '<ul>'; inList = true; } html += '<li>' + inline(esc(line.replace(/^[-*]\s+/, ''))) + '</li>'; continue; }
    html += closeL();
    if (line.trim() === '') continue;
    html += '<p>' + inline(esc(line)) + '</p>';
  }
  html += closeL();
  function closeL() { if (inList) { inList = false; return '</ul>'; } return ''; }
  function inline(s) { return s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/_(.+?)_/g, '<em>$1</em>'); }
  return html;
}

/* v2512 · renderProvenance() ist entfernt. Es suchte #provList, das seit
   v877 („Datengrundlage raus", Marktbericht-Redesign) nicht mehr existiert -
   die Funktion lief bei jedem Bericht ins Leere. `meta.provenance` bleibt im
   Payload: die Haupt-App liest sie (dealpilot-mb.js, objekt-reiter.js). Die
   Herkunft je Zahl steht im Bericht selbst, die KI-Kennzeichnung am Text. */

// --- PDF-Export ---
/* v5400d1 · Marcel 30.11.2026: „bei der Markteinschätzung hast du zuletzt ein PDF generiert und wieder das alte
   Design genommen. bitte lass das“. Es gibt nur noch EIN Marktbericht-PDF: das Design aus marktbericht-profi.js
   (HTML/A4, gedruckt vom PDF-Dienst, GET /rechenkerne/profi-pdf). exportPdf() (jsPDF, altes Design) ist seit
   v5400d1e entfernt. Knopf, Berichtsliste, ?autopdf=1 (Deal-Aktion, Telegram-Link) gehen hierher.
   Rückfall ohne PDF-Dienst: die Vorschau der Haupt-App mit Druckknopf, nie das alte jsPDF. */
function _mbObjektId(out) {
  var ref = (out && out.data && out.data.ref) || {};
  var key = ref.external_ref || String((out && out.object_key) || '').replace(/^dp:/, '') || null;
  return key && /^[0-9a-f-]{36}$/i.test(key) ? key : null;
}
async function _mbBerichtPdf(out) {
  if (!out || !out.report_id) throw new Error('Kein gespeicherter Bericht.');
  var oid = _mbObjektId(out);
  var url = API.replace(/\/marktbericht\/?$/, '') + '/rechenkerne/profi-pdf?report_id=' + encodeURIComponent(out.report_id) + (oid ? '&objekt_id=' + encodeURIComponent(oid) : '');
  var res = null;
  try { res = await fetch(url, { headers: _mbAuth() }); } catch (e) { res = null; }
  if (res && res.ok && /pdf/i.test(res.headers.get('Content-Type') || '')) {
    var blob = await res.blob();
    var name = 'Marktbericht-' + out.report_id + '.pdf';
    try { var cd = res.headers.get('Content-Disposition') || ''; var m = /filename\*=UTF-8''([^;]+)/i.exec(cd); if (m) name = decodeURIComponent(m[1]); } catch (e) {}
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { try { URL.revokeObjectURL(a.href); a.remove(); } catch (e) {} }, 4000);
    return;
  }
  var _hat = false; try { _hat = !!(window.parent && window.parent !== window && window.parent.DpProfi); } catch (e) {}
  if (_hat) { await window.parent.DpProfi.oeffnen(oid, out.report_id); return; }
  var msg = 'HTTP ' + (res ? res.status : 'ohne Antwort');
  try { var j = res && await res.json(); if (j && (j.message || j.error)) msg = j.message || j.error; } catch (e) {}
  throw new Error(msg);
}
$('pdfBtn').addEventListener('click', async () => {
  const out = window._lastOut;
  if (!out) return;
  const btn = $('pdfBtn'); btn.disabled = true; const old = btn.textContent; btn.textContent = 'erstelle PDF…';
  try { await _mbBerichtPdf(out); } catch (e) { alert('PDF-Fehler: ' + e.message); }
  finally { btn.disabled = false; btn.textContent = old; }
});

/* v3177 · Profi-PDF: die Haupt-App baut es (marktbericht-profi.js) und zeigt die Vorschau */
if ($('pdfProfiBtn')) $('pdfProfiBtn').addEventListener('click', function () {
  var out = window._lastOut; if (!out || !out.report_id) return;
  var ref = (out.data && out.data.ref) || {};
  var key = ref.external_ref || String(out.object_key || '').replace(/^dp:/, '') || null;
  if (key && !/^[0-9a-f-]{36}$/i.test(key)) key = null;
  try { window.parent.DpProfi.oeffnen(key, out.report_id); } catch (e) { console.warn('[mb] Profi-PDF:', e && e.message); }
});

// Laedt ein Bild (z.B. Objektkarte) als DataURL fuer die PDF-Einbettung.

/* v5400d1e · exportPdf() (jsPDF, altes Design) und seine Helfer (Deckblatt-Artwork, Kapiteltitel, Markdown-Umbruch,
   Klartext-Tabellen, Methodik-Block) entfernt. Marcel 30.11.2026: „kann raus“. Das Marktbericht-PDF entsteht nur
   noch ueber den PDF-Dienst (marktbericht-profi.js, GET /rechenkerne/profi-pdf, siehe _mbBerichtPdf). */
async function loadImageDataUrl(url) {
  try {
    const r = await fetch(url);
    if (!r.ok) return null;
    const blob = await r.blob();
    return await new Promise((res) => {
      const fr = new FileReader();
      fr.onload = () => res(fr.result); fr.onerror = () => res(null);
      fr.readAsDataURL(blob);
    });
  } catch { return null; }
}



// ===== Präzisierung: Ausklappen + Live-Genauigkeitsanzeige =====
(function () {
  function initPrec() {
    const head = document.getElementById('precHead');
    const box = document.getElementById('precBox');
    const caret = document.getElementById('precCaret');
    if (head && box) head.addEventListener('click', function () {
      const open = box.style.display !== 'none';
      box.style.display = open ? 'none' : 'block';
      if (caret) caret.textContent = open ? '\u25B8' : '\u25BE';
    });
    const labels = { cond: 'Zustand', energy: 'Energieklasse', quality: 'Ausstattung', modern: 'Modernisierung',
      /* v736-mb-eq: 8 Ausstattungsfelder zaehlen mit (X/12) */
      eq_heating: 'Heizung', eq_windows: 'Verglasung', eq_floor: 'Bodenbelag', eq_bath: 'Bad',
      eq_guest_wc: 'Gäste-WC', eq_store_room: 'Keller', eq_walls: 'Außenwände', eq_roof: 'Dacheindeckung' };
    const fields = Object.keys(labels);
    function upd() {
      const isFilled = function (id) { const e = document.getElementById(id); return !!(e && e.value && e.value.trim() !== ''); };
      const filled = fields.filter(isFilled).length;
      const total = fields.length;
      // gleiche Logik wie Backend (angenommene Marktdaten-Konfidenz ~0.9): 78%..100% des Datenwerts
      /* v951-checkup: Diese Zahl misst NUR die Eingaben. Die Streuung der
       * Vergleichsdaten kennt sie nicht — die entsteht erst im Bericht, und seit
       * v948 druecken breite Spannen die Aussagekraft deutlich (Prod-Fall:
       * 146-272 T€ -> 43 %). Wer hier 90 liest und dann 43 bekommt, glaubt
       * keinem von beiden. Also: kein Versprechen auf das Ergebnis mehr. */
      const pct = Math.round(100 * (0.78 + 0.22 * (filled / total)));
      const bar = document.getElementById('precBar');
      const pe = document.getElementById('precPct');
      const cnt = document.getElementById('precCount');
      const hint = document.getElementById('precHint');
      if (bar) bar.style.width = pct + '%';
      if (pe) pe.textContent = '\u2248 ' + pct + '%';
      if (cnt) cnt.textContent = filled + '/' + total;
      if (hint) {
        const missing = fields.filter(function (id) { return !isFilled(id); }).map(function (id) { return labels[id]; });
        /* v951-checkup: Plausibilitaet direkt in den Hinweis — der Nutzer sieht
         * es BEIM Tippen, nicht erst im Dialog kurz vor der Abbuchung. */
        var _pw = [];
        try { _pw = _mbCheckup(); } catch (e) {}
        var _base = filled >= total
          ? 'Alle wertrelevanten Angaben gemacht \u2014 h\u00f6chste Eingabe-Konfidenz. Die Aussagekraft des Berichts h\u00e4ngt zus\u00e4tzlich an der Streuung der Vergleichsdaten.'
          : 'F\u00fcr h\u00f6here Eingabe-Konfidenz erg\u00e4nzen: <b style="color:var(--wl-c9a84c, #c9a84c);">' + missing.join(', ') + '</b>.';
        if (_pw.length) {
          _base += '<div style="margin-top:9px;padding:8px 10px;border-left:2px solid #B86250;background:rgba(184,98,80,.07);border-radius:0 7px 7px 0">'
                 + '<b style="color:#B86250">\u26a0 Bitte pr\u00fcfen:</b><br>'
                 + _pw.map(function (x) { return '\u2022 ' + String(x).replace(/</g, '&lt;'); }).join('<br>')
                 + '</div>';
        }
        hint.innerHTML = _base;
      }
    }
    fields.forEach(function (id) { const e = document.getElementById(id); if (e) e.addEventListener('change', upd); });
    /* v951-checkup: Die Plausibilitaet haengt an den ZAHLEN-Feldern — die stehen
     * nicht in `fields` (das sind die 12 Auswahlfelder fuer die Konfidenz).
     * Ohne das hier wuerde die Warnung erst beim naechsten Zustands-Wechsel auffrischen. */
    ['area', 'rooms', 'year', 'floor', 'price', 'rent', 'plot', 'modyear', 'ptype'].forEach(function (id) {
      var e = document.getElementById(id);
      if (e) { e.addEventListener('change', upd); e.addEventListener('blur', upd); }
    });
    window._precUpd = upd;
    upd();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initPrec);
  else initPrec();
})();

// ===== Adress-/Standortsuche (Geoapify-Autocomplete, Key serverseitig) =====
(function () {
  function initAddrAC() {
    const inp = document.getElementById('address');
    if (!inp) return;
    const dd = document.createElement('div');
    dd.id = 'addrAC';
    dd.style.cssText = 'position:absolute;z-index:9999;display:none;background:#0d0d11;border:1px solid #2a2a30;'
      + 'border-radius:10px;overflow-y:auto;max-height:300px;box-shadow:0 12px 30px rgba(0,0,0,.55);';
    document.body.appendChild(dd);
    let items = [], timer = null, lastQ = '';
    function place() {
      const r = inp.getBoundingClientRect();
      dd.style.left = (r.left + window.scrollX) + 'px';
      dd.style.top = (r.bottom + window.scrollY + 4) + 'px';
      dd.style.width = r.width + 'px';
    }
    function hide() { dd.style.display = 'none'; }
    function render() {
      if (!items.length) { hide(); return; }
      dd.innerHTML = items.map(function (it, i) {
        return '<div data-i="' + i + '" style="padding:9px 12px;cursor:pointer;font-size:13px;color:#e6e6ea;border-bottom:1px solid #1c1c22;">'
          + '<span style="color:var(--wl-c9a84c, #C9A84C);margin-right:7px;">\u25CE</span>' + it.formatted + '</div>';
      }).join('');
      place(); dd.style.display = 'block';
      dd.querySelectorAll('[data-i]').forEach(function (el) {
        el.addEventListener('mousedown', function (ev) {
          ev.preventDefault();
          const it = items[+el.getAttribute('data-i')];
          inp.value = it.formatted;
          window._lastGeo = { lat: it.lat, lon: it.lon };
          lastQ = it.formatted; hide();
        });
        el.addEventListener('mouseenter', function () { el.style.background = '#16161c'; });
        el.addEventListener('mouseleave', function () { el.style.background = 'transparent'; });
      });
    }
    async function query(q) {
      try {
        const r = await fetch(API + '/geocode/autocomplete?text=' + encodeURIComponent(q));
        const d = await r.json();
        items = (d && d.results) || []; render();
      } catch (e) { items = []; hide(); }
    }
    inp.setAttribute('autocomplete', 'off');
    inp.addEventListener('input', function () {
      const q = inp.value.trim();
      if (q.length < 3) { hide(); return; }
      if (q === lastQ) return; lastQ = q;
      clearTimeout(timer); timer = setTimeout(function () { query(q); }, 250);
    });
    inp.addEventListener('blur', function () { setTimeout(hide, 150); });
    inp.addEventListener('keydown', function (e) { if (e.key === 'Escape') hide(); });
    window.addEventListener('scroll', hide, true);
    window.addEventListener('resize', hide);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initAddrAC);
  else initAddrAC();
})();

// ===== Standort-Finder (eigener Tab) =====
(function () {
  function initFinder() {
    const tabs = document.getElementById('mainTabs');
    const vReport = document.getElementById('view-report');
    const vFinder = document.getElementById('view-finder');
    if (!tabs || !vReport || !vFinder) return;

    function setView(v) {
      vReport.classList.toggle('hide', v !== 'report');
      vFinder.classList.toggle('hide', v !== 'finder');
      tabs.querySelectorAll('.mtab').forEach(function (b) {
        const on = b.getAttribute('data-view') === v;
        b.style.background = on ? window._wlc('#C9A84C') : 'transparent';
        b.style.color = on ? '#0a0a0a' : '#9a9aa3';
        b.style.borderColor = on ? window._wlc('#C9A84C') : '#2a2a30';
      });
      _mbScrollTop(); /* v945-scroll */
    }
    tabs.querySelectorAll('.mtab').forEach(function (b) {
      b.addEventListener('click', function () { setView(b.getAttribute('data-view')); });
    });
    window._lfSetView = setView;

    const selI = document.getElementById('lfIntent'), selR = document.getElementById('lfRegion'),
      descEl = document.getElementById('lfIntentDesc'), btn = document.getElementById('lfBtn'),
      errEl = document.getElementById('lfErr'), prog = document.getElementById('lfProgress'),
      resEl = document.getElementById('lfResults');
    let intentsMeta = [];

    fetch(API + '/location-finder/meta').then(function (r) { return r.json(); }).then(function (m) {
      intentsMeta = m.intents || [];
      selI.innerHTML = intentsMeta.map(function (i) { return '<option value="' + i.key + '">' + i.label + '</option>'; }).join('');
      selR.innerHTML = (m.regions || []).map(function (r) { return '<option value="' + r.key + '">' + r.label + ' (' + r.count + ')</option>'; }).join('');
      updateDesc();
    }).catch(function () { if (descEl) descEl.textContent = 'Konnte Absichten nicht laden.'; });

    function updateDesc() {
      const it = intentsMeta.find(function (x) { return x.key === selI.value; });
      if (descEl) descEl.textContent = it ? it.desc : '';
    }
    selI.addEventListener('change', updateDesc);

    function col(s) { return s >= 70 ? '#3FA56C' : s >= 50 ? window._wlc('#C9A84C') : '#B86250'; }

    function card(r, rank) {
      const c = col(r.score);
      const parts = [['Lage/POI', r.parts.poi], ['Demografie', r.parts.demografie]];
      if (r.parts.jung != null) parts.push(['18\u201330', r.parts.jung]);
      if (r.parts.rendite != null) parts.push(['Rendite', r.parts.rendite]);
      const bars = parts.map(function (p) {
        return '<div style="flex:1;min-width:90px;"><div style="display:flex;justify-content:space-between;font-size:10.5px;color:#9a9aa3;margin-bottom:3px;"><span>' + p[0] + '</span><span style="color:#e6e6ea;">' + p[1] + '</span></div>'
          + '<div style="height:5px;background:#1c1c22;border-radius:999px;overflow:hidden;"><div style="height:100%;width:' + Math.max(3, p[1]) + '%;background:' + col(p[1]) + ';"></div></div></div>';
      }).join('');
      const reasons = (r.reasons || []).slice(0, 5).map(function (x) {
        return '<span style="display:inline-block;background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 8%, transparent);border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 30%, transparent);color:#e7e2d4;border-radius:999px;padding:2px 9px;font-size:11px;font-family:\'JetBrains Mono\';">' + x + '</span>';
      }).join(' ');
      return '<div style="position:relative;overflow:hidden;padding:16px 18px;border-radius:14px;border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 30%, transparent);'
        + 'background-color:#070708;background-image:radial-gradient(circle at 16% 20%,color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 12%, transparent),transparent 42%),radial-gradient(circle at 90% 80%,rgba(70,100,120,.10),transparent 46%),radial-gradient(rgba(255,255,255,.05) 1px,transparent 1px);background-size:auto,auto,22px 22px;">'
        + '<div style="display:flex;align-items:center;gap:14px;">'
        + '<div style="width:54px;height:54px;border-radius:50%;border:3px solid ' + c + ';display:flex;align-items:center;justify-content:center;flex:0 0 auto;box-shadow:0 0 14px ' + c + '55;">'
        + '<span style="font-family:\'Space Grotesk\';font-weight:700;font-size:19px;color:' + c + ';">' + r.score + '</span></div>'
        + '<div style="flex:1;"><div style="font-size:11px;color:#8a8a93;">#' + rank + ' · Match-Score</div>'
        + '<div style="font-family:\'Space Grotesk\';font-weight:700;font-size:18px;color:#fff;">' + r.name + '</div></div>'
        + '<button data-city="' + r.name.replace(/"/g, '') + '" class="lfPick" style="background:transparent;border:1px solid var(--wl-c9a84c, #C9A84C);color:var(--wl-c9a84c, #C9A84C);border-radius:999px;padding:8px 14px;font-size:12px;cursor:pointer;white-space:nowrap;">Marktbericht erstellen →</button>'
        + '</div>'
        + '<div style="display:flex;gap:14px;margin-top:14px;flex-wrap:wrap;">' + bars + '</div>'
        + (reasons ? '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:12px;">' + reasons + '</div>' : '')
        + '</div>';
    }

    btn.addEventListener('click', async function () {
      errEl.classList.add('hide'); resEl.innerHTML = '';
      btn.disabled = true; btn.innerHTML = '<span class="spin"></span> suche…';
      prog.classList.remove('hide'); prog.textContent = 'Werte Standorte aus (POI + Demografie) — das kann einen Moment dauern…';
      try {
        const r = await fetch(API + '/location-finder', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ intent: selI.value, region: selR.value }),
        });
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || 'Fehler');
        const list = d.results || [];
        const note = d.geomap_calls
          ? '<div style="font-size:11.5px;color:#6a6a72;margin-top:10px;">GeoMap-Rendite für die Top-' + Math.min(5, list.length) + ' nachgeladen · ' + d.geomap_calls + ' Abrufe (~' + String(d.cost_hint_eur).replace('.', ',') + ' €). Übrige Standorte: kostenlose Signale (POI + Demografie).</div>'
          : '<div style="font-size:11.5px;color:#6a6a72;margin-top:10px;">Ranking aus kostenlosen Signalen (POI + Demografie). GeoMap-Rendite nicht aktiv/verfügbar.</div>';
        resEl.innerHTML = '<div style="font-size:13px;color:#9a9aa3;margin-bottom:4px;">Top-Standorte für <b style="color:var(--wl-c9a84c, #C9A84C);">' + d.intentLabel + '</b> in ' + d.regionLabel + ':</div>'
          + list.map(function (x, i) { return card(x, i + 1); }).join('') + note;
        resEl.querySelectorAll('.lfPick').forEach(function (b) {
          b.addEventListener('click', function () {
            const city = b.getAttribute('data-city');
            const addr = document.getElementById('address'); if (addr) addr.value = city;
            if (window._lfSetView) window._lfSetView('report');
          });
        });
      } catch (e) {
        errEl.textContent = '✗ ' + e.message; errEl.classList.remove('hide');
      } finally {
        prog.classList.add('hide'); btn.disabled = false; btn.textContent = 'Standorte finden';
      }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initFinder);
  else initFinder();
})();

// ===== Demo / Ausgabe speichern & laden (ohne erneute Abfrage) =====
(function () {
  const byId = (id) => document.getElementById(id);
  async function ensureMaps(out) {
    try {
      const a = out && out.data && out.data.address;
      if (!a || a.lat == null || a.lon == null) return;
      if (!out._covMap) {
        out._covMap = await loadImageDataUrl(API + '/static-map?lat=' + a.lat + '&lon=' + a.lon
          + '&zoom=15&width=1448&height=2048&marker=0&style=dark-matter-yellow-roads');
      }
      if (!out._lightMap) {
        out._lightMap = await loadImageDataUrl(API + '/static-map?lat=' + a.lat + '&lon=' + a.lon
          + '&zoom=17&width=1024&height=1448&marker=0&style=positron');
      }
    } catch (e) { /* Karten optional */ }
  }
  // "Letzte Ausgabe" aus localStorage
  const lb = byId('loadLastBtn');
  if (lb) {
    try { if (localStorage.getItem('mb_last_out')) lb.style.display = ''; } catch (e) {}
    lb.addEventListener('click', () => {
      try {
        const s = localStorage.getItem('mb_last_out');
        if (!s) { alert('Noch keine gespeicherte Ausgabe vorhanden. Bitte erst einen Bericht erstellen oder eine Datei laden.'); return; }
        render(JSON.parse(s));
      } catch (e) { alert('Konnte gespeicherte Ausgabe nicht laden: ' + e.message); }
    });
  }
  // Aktuelle Ausgabe als .json-Datei speichern (mit eingebetteten Karten -> spaeter PDF ohne Abruf)
  const sb = byId('saveFileBtn');
  if (sb) sb.addEventListener('click', async () => {
    const out = window._lastOut;
    if (!out) { alert('Keine Ausgabe vorhanden. Erst einen Bericht erstellen oder laden.'); return; }
    const old = sb.innerHTML; sb.disabled = true; sb.textContent = 'speichere…';
    try {
      await ensureMaps(out);
      /* WDAT-1 · Eingaben mitgeben. Ohne sie ist die Datei eine Momentaufnahme
       * des Ergebnisses, aus der man nicht weiterarbeiten kann. */
      try { out._eingaben = _sammleEingaben(); } catch (e) {}
      const blob = new Blob([JSON.stringify(out)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const ad = document.createElement('a');
      const plz = (out.data && out.data.address && out.data.address.postcode) || '';
      ad.href = url; ad.download = 'marktbericht-demo' + (plz ? '-' + plz : '') + '.json';
      document.body.appendChild(ad); ad.click(); ad.remove(); URL.revokeObjectURL(url);
    } catch (e) { alert('Speichern fehlgeschlagen: ' + e.message); }
    finally { sb.disabled = false; sb.innerHTML = old; }
  });
  // .json-Datei laden -> rendern (komplett offline, keine Abfrage)
  const fb = byId('loadFileBtn'), fi = byId('loadFileInput');
  if (fb && fi) {
    fb.addEventListener('click', () => fi.click());
    fi.addEventListener('change', () => {
      const f = fi.files && fi.files[0]; if (!f) return;
      const r = new FileReader();
      /* WDAT-3 · Beim Laden auch die Eingaben zuruecksetzen. */
      r.onload = () => { try { const _d = JSON.parse(r.result); render(_d); _setzeEingaben(_d._eingaben); } catch (e) { alert('Ungueltige Datei: ' + e.message); } };
      r.onerror = () => alert('Datei konnte nicht gelesen werden.');
      r.readAsText(f); fi.value = '';
    });
  }
  // Teilbaren Angebot-Link kopieren (nutzt den gespeicherten object_key)
  const shb = byId('shareBtn');
  if (shb) shb.addEventListener('click', async () => {
    const out = window._lastOut;
    const k = out && out.object_key;
    if (!k) { alert('Bitte zuerst einen Bericht erstellen oder laden (für die Link-Erzeugung wird das gespeicherte Objekt benötigt).'); return; }
    const url = location.origin + '/angebot.html?key=' + encodeURIComponent(k);
    try { await navigator.clipboard.writeText(url); const o = shb.textContent; shb.textContent = '✓ Link kopiert'; setTimeout(() => shb.textContent = o, 1800); }
    catch (e) { prompt('Angebot-Link:', url); }
  });
  // Auto-Replay, wenn von der Angebot-Seite zurückverlinkt: index.html?angebot=KEY
  try {
    const ak = new URLSearchParams(location.search).get('angebot');
    if (ak) {
      fetch(API + '/reports/replay?key=' + encodeURIComponent(ak))
        .then((r) => r.ok ? r.json() : Promise.reject(new Error('Angebot nicht gefunden')))
        .then((out) => render(out))
        .catch(() => {});
    }
  } catch (e) { /* optional */ }
})();

// v565-imgguard: objImage nie ohne gueltige src anzeigen (vermeidet Browser-Bruch-Icon)
(function(){try{var oi=document.getElementById('objImage');if(oi){var mo=new MutationObserver(function(){if(!oi.classList.contains('hide')&&(!oi.getAttribute('src')||oi.getAttribute('src')==='')){oi.classList.add('hide');}});mo.observe(oi,{attributes:true,attributeFilter:['class','src']});}}catch(e){}})();

/* v565-no-share */

/* v569-appbeh: obere Buttons PDF + Schliessen */
(function(){
  function bind(){
    var pdf = document.getElementById('mbTopPdf');
    if (pdf && !pdf._v569) { pdf._v569 = 1; pdf.addEventListener('click', function(){ var b = document.getElementById('pdfBtn'); if (b) b.click(); }); }
    var cl = document.getElementById('mbTopClose');
    if (cl && !cl._v569) { cl._v569 = 1; cl.addEventListener('click', function(){ try { parent.postMessage({ type:'mbv-close' }, '*'); } catch(e){} }); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind); else bind();
  setTimeout(bind, 500);
})();

/* v570-prog */

/* v949-autopdf
 * ──────────────────────────────────────────────────────────────────────────
 * Offscreen-Betrieb: ?report=<id>&autopdf=1 laedt genau diesen Bericht und
 * exportiert ihn (seit v5400d1 ueber _mbBerichtPdf und den PDF-Dienst, frueher exportPdf/jsPDF —
 * Deckblatt, Karten, Tachos, Diagramme). Muster: MA27 (Mobile) und W27
 * (freigegebene Objekte).
 * Die Deal-Aktion baute sich bis v948 ein eigenes A4 aus dem Markdown-Text
 * (_mbReportPdf) — eine Textabschrift, die der Mandant fuer den Bericht hielt.
 * Rueckmeldung an die Elternseite ueber dieselbe Bruecke wie 'mbv-close'.
 */
try { (function () {
  var q; try { q = new URLSearchParams(location.search); } catch (e) { return; }
  var rid = q.get('report');
  if (!rid || q.get('autopdf') !== '1') return;
  function tell(type, msg) {
    try { if (window.parent && window.parent !== window) parent.postMessage({ type: type, error: msg || null }, '*'); } catch (e) {}
  }
  function go() {
    _mbOpenReport(rid, true)
      .then(function () { tell('mbv-pdf-done'); })
      .catch(function (e) { tell('mbv-pdf-fail', e && e.message); });
  }
  if (document.readyState !== 'loading') go();
  else document.addEventListener('DOMContentLoaded', go);
})(); } catch (e) {}

/* v942-mbrep: Die Liste haengt jetzt an ALLEN drei Ausloesern statt an einem.
 * (1) Boot — auch OHNE ?ref, dann eben mit dem Hinweis "kein Objekt gewaehlt".
 * (2) Objektwahl im Dropdown (Event aus mb-objektwahl.js).
 * (3) nach dem Erstellen (render(), s.o. _mbLoadReportsList({key:out.object_key})).
 * Damit ist "mal ist die Tabelle da, mal nicht" strukturell weg. */
try { (function () {
  function boot(){ try { _mbLoadReportsList({}); } catch (e) {} }
  if (document.readyState !== 'loading') boot();
  else document.addEventListener('DOMContentLoaded', boot);
  window.addEventListener('mb:object-picked', function (e) {
    try { _mbLoadReportsList({ ref: (e && e.detail && e.detail.ref) || null, key: null }); } catch (x) {}
  });
})(); } catch (e) {}

/* ══ v2600 · E2/E3/E4/E10 · ZUSATZZEILEN ZUM ERTRAGSWERT (Bericht und PDF, eine Stelle) ══
   Mietabweichung als besonderes objektspezifisches Merkmal (angesetzt oder als Szenario),
   vorlaeufiger Ertragswert vor diesen Merkmalen, Spanne der Stufe N, Liquidationshinweis.
   Nur aus Feldern des Kerns (cross_check.ertragswert), nichts geschaetzt. */
/* v2800 · Grund ohne Ertragswert, lesbar. Die Gewerbe-Sperren tragen in `grund` einen CODE
   und den Satz in `hinweis` (CrossCheckService); die Web-Karte zeigte den Code. Fehlt die
   Nutzungsart, steht der Ort im Formular dabei (kurz: fuer die PDF-Karte, ohne Pfeile -
   jsPDF/Helvetica kennt nur WinAnsi). */
function ewGrundText(e, kurz) {
  if (!e) return '';
  var g = String(e.grund || '');
  if (g === 'gewerbe_ohne_nutzungsart') {
    var nr = e.nachfrage && Array.isArray(e.nachfrage.einheiten) && e.nachfrage.einheiten.length ? ' (' + e.nachfrage.einheiten.join(', ') + ')' : '';
    if (kurz) return 'Nutzungsart der Gewerbeeinheit fehlt' + nr + ' – nachtragen: Reiter Objekt › Einheiten erfassen › Details › Gewerbe › Nutzungsart.';
    return e.hinweis || ('Für die Gewerbeeinheit' + nr + ' fehlt die Nutzungsart.');
  }
  if (/^[a-z0-9_]+$/.test(g)) return e.hinweis || g.replace(/_/g, ' ');
  return g;
}
function ewZusatz(e) {
  if (!e || !e.available) return [];
  var eu = function (x) { x = Math.round(Number(x)); return (x > 0 ? '+' : (x < 0 ? '−' : '')) + Math.abs(x).toLocaleString('de-DE') + ' €'; };
  var t = [], b = e.miete_bog;
  if (e.bog_doppelt_vermieden) t.push('Mietabweichung steckt in den eingegebenen besonderen Merkmalen und ist nicht doppelt angesetzt.');
  else if (b) {
    if (b.n_angesetzt && b.angesetzt_eur) t.push('Mietabweichung als besonderes objektspezifisches Merkmal: ' + eu(b.angesetzt_eur) + ' (Barwert über die Restlaufzeit).');
    if (b.n_offen && b.szenarien && b.szenarien.length) {
      var s0 = b.szenarien[0], s2 = b.szenarien[b.szenarien.length - 1];
      t.push('Mietabweichung ' + eu(b.offen_differenz_jahr) + ' im Jahr ohne bekannte Restlaufzeit: je nach Dauer ' + eu(s0.barwert_eur) + ' (' + s0.jahre
        + ' Jahre) bis ' + eu(s2.barwert_eur) + ' (' + s2.jahre + ' Jahre) — Szenario, keine gesetzliche Annahme.');
    }
  }
  if (e.leerstand_bog && e.leerstand_bog.summe_eur > 0 && !e.bog_doppelt_vermieden) t.push('Leerstand (gewählt): Mietausfall und Herrichtung ' + eu(-e.leerstand_bog.summe_eur) + '.');
  if (e.vorlaeufig_vor_bog) t.push('Ausgewiesen: ' + (e.bezeichnung || 'vorläufiger Ertragswert') + '.');
  if (e.lzs_spanne && e.lzs_spanne.text) t.push(e.lzs_spanne.text);
  var lq = e.liquidationshinweis || null;
  if (lq && lq.hinweis) t.push(lq.hinweis);
  return t;
}
