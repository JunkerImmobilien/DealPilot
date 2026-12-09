'use strict';
/**
 * V36: Deutsche Zahlen-Eingabe robust parsen.
 * Akzeptiert: "3,5" / "3.5" / "1.250,50" / "1,250.50" / "1.250" / "1250" / leer.
 * Heuristik: das LETZTE Trennzeichen ist der Dezimaltrenner (DE-Konvention "1.250,50"
 * und US-Konvention "1,250.50" werden beide korrekt erkannt). Reine Tausender-Strings
 * mit ungerader Stellung werden als ganze Zahl interpretiert.
 */
function parseDe(s) {
  if (s === null || s === undefined) return 0;
  if (typeof s === 'number') return isFinite(s) ? s : 0;
  s = String(s).trim();
  if (!s) return 0;
  // Währungssymbole, Whitespace, NBSP entfernen
  s = s.replace(/[€$\s\u00A0%]/g, '');
  // Vorzeichen behandeln
  var neg = false;
  if (s.charAt(0) === '-') { neg = true; s = s.slice(1); }
  else if (s.charAt(0) === '+') { s = s.slice(1); }
  if (!s) return 0;
  var lastComma = s.lastIndexOf(',');
  var lastDot   = s.lastIndexOf('.');
  var n;
  if (lastComma === -1 && lastDot === -1) {
    n = parseFloat(s);
  } else if (lastComma > lastDot) {
    // DE: Komma ist Dezimaltrenner, alle Punkte sind Tausender
    n = parseFloat(s.replace(/\./g, '').replace(',', '.'));
  } else if (lastDot > lastComma) {
    // Punkt steht nach Komma → US-Stil mit Komma als Tausender, Punkt als Dezimal
    if (lastComma >= 0) {
      n = parseFloat(s.replace(/,/g, ''));
    } else {
      // Nur Punkt(e), keine Kommas. DE-Heuristik:
      // - genau 1 Punkt mit exakt 3 Folgeziffern → Tausender (1.250 → 1250)
      // - mehrere Punkte → Tausender (1.250.000 → 1250000)
      // - sonst Dezimal (3.5 → 3.5)
      var dotCount = (s.match(/\./g) || []).length;
      var afterDot = s.length - lastDot - 1;
      if (dotCount > 1 || (dotCount === 1 && afterDot === 3)) {
        n = parseFloat(s.replace(/\./g, ''));
      } else {
        n = parseFloat(s);
      }
    }
  } else {
    n = parseFloat(s);
  }
  if (!isFinite(n) || isNaN(n)) return 0;
  return neg ? -n : n;
}

function fE(n,d,sgn){d=d||0;sgn=sgn||false;if(n===null||n===undefined||isNaN(n)||!isFinite(n))return'—';var a=Math.abs(n);var s=a.toLocaleString('de-DE',{minimumFractionDigits:d,maximumFractionDigits:d})+' €';if(sgn)return(n>=0?'+':'–')+s;return s;}
function fP(n,d){d=(d===undefined)?2:d;if(isNaN(n)||!isFinite(n))return'—';return n.toFixed(d).replace('.',',')+' %';}
function fX(n,d){d=(d===undefined)?1:d;if(isNaN(n)||!isFinite(n))return'—';return n.toFixed(d).replace('.',',')+' x';}
function fN(n,d){d=(d===undefined)?1:d;if(isNaN(n))return'—';return n.toFixed(d).replace('.',',');}
function el(id){return document.getElementById(id);}
// V36: v() nutzt parseDe — akzeptiert deutsche und amerikanische Zahlenformate.
function v(id){var e=el(id);if(!e)return 0;return parseDe(e.value);}
function g(id){var e=el(id);if(!e)return'';return e.value||'';}
/* v5290f5 · Betrachtungszeitraum, der heute nicht mehr erreicht. Gemessen 30.11.2026 an Habighorst 17 (Staging 2026-1132,
   Kauf 06.2009, 15 Jahre): die Projektion lief 2009 bis 2023, heute (2026) lag dahinter. Cockpit und Grafiken lesen das
   heutige Jahr aus der Reihe und fanden nichts: „Beleihung heute 0,0 %“, Cashflow heute 0 €, DSCR 0,00, Vermögensaufbau 0 €.
   Endet der Zeitraum vor dem laufenden Jahr, läuft er ab heute noch einmal so lange (2009 bis 2040). Das Feld bleibt, wie es ist.
   Sonst unverändert. EINE Stelle, auch für Mietentwicklung und weitere Darlehen. */
function dpBtjEffektiv(btj) {
  btj = parseInt(btj, 10) || 15;
  try {
    var by = (window.DealPilotAnteilig && DealPilotAnteilig.getBaseYear) ? DealPilotAnteilig.getBaseYear() : null, hj = new Date().getFullYear();
    if (by && by + btj - 1 < hj) return (hj - by) + btj;
  } catch (e) {}
  return btj;
}
window.dpBtjEffektiv = dpBtjEffektiv;
function sv(id,val){var e=el(id);if(e)e.value=val;}
function st(id,txt){var e=el(id);if(e)e.textContent=txt;}
var State={cfRows:[],kpis:{},gi:0,bwk:0,rs:0,bindj:10,d1_rate_monthly:0,d1z:0,az:0,at:0};
function updHeader(){
  var parts=[g('str'),g('hnr')].filter(Boolean);
  var ort = g('ort');
  var addr = parts.join(' ');
  var hdr = document.getElementById('hdr-obj');
  if (!hdr) return;
  // V62: Objektnummer in separates #hdr-obj-num Element schreiben (nicht doppelt im hdr-obj)
  var seq = window._currentObjSeq || '';
  var numEl = document.getElementById('hdr-obj-num');
  var sepEl = document.querySelector('.hdr-sep');
  if (numEl) {
    if (seq) {
      numEl.style.display = 'inline-flex';
      numEl.textContent = seq + (window._objSeqIsPreview ? ' ✎' : '');
      numEl.style.cursor = 'pointer';
      numEl.onclick = function() { if (typeof editObjId === 'function') editObjId(); };
      numEl.title = 'ID bearbeiten';
      if (sepEl) sepEl.style.display = '';
    } else {
      numEl.style.display = 'none';
      if (sepEl) sepEl.style.display = 'none';
    }
  }
  // hdr-obj zeigt nur die Adresse oder "Neues Objekt" — keine eigene Nummer-Pill mehr
  var addrFull = [addr, ort].filter(Boolean).join(', ');
  if (!addrFull) {
    hdr.textContent = 'Neues Objekt';
  } else {
    hdr.textContent = addrFull;
  }
}

// V40: Header zeigt jetzt den DealScore 2.0 + die 5 Kategorie-Bars
// V48: nutzt _dpLastDS2Result wenn da, sonst self-compute (Backwards-compat)
// V61: Komplett neues Layout mit Score-Donut (links) + 5 KPI-Pills mit Trend-Indikatoren
/* v5750 · DealPilot Score (Starter) im Score-Band der Schiene. Die Zahlen kommen unverändert aus
   DealScore.compute() (score, breakdown) — derselbe Kern wie Objektkarte und Reiter Kennzahlen. */
function _dpBasisScoreBand(box) {
  if (!window.DealScore || typeof DealScore.compute !== 'function') return false;
  function v(id) { var e = document.getElementById(id); if (!e) return 0; return (typeof parseDe === 'function') ? parseDe(e.value) : (parseFloat(String(e.value || '').replace(',', '.')) || 0); }
  if (!v('kp') || !v('nkm')) return false;
  var r; try { r = DealScore.compute(); } catch (e) { return false; }
  var score = Math.round((r && r.score) || 0);
  if (!score || isNaN(score)) return false;
  var st = (window.ScoreTier && ScoreTier.stufe) ? ScoreTier.stufe(score) : null;
  var wort = st ? st.wort : (r.label || '');
  var tier = score >= 70 ? 'green' : score >= 50 ? 'gold' : 'red';
  var fill = tier === 'green' ? '#5ed992' : tier === 'gold' ? 'var(--wl-e8c964, #E8C964)' : '#B8625C';
  var esc = function (s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); };
  var teile = (r.breakdown || []).map(function (c) {
    if (c.score == null) return '<div class="sc-teil" title="' + esc(c.label + ': ' + (c.entfaellt || 'entfällt')) + '"><span class="sc-teil-n">' + esc(c.label) + '</span><span class="sc-teil-v">–</span></div>';
    var gs = Math.round(Number(c.score) || 0), gt = gs >= 70 ? 'green' : gs >= 50 ? 'gold' : 'red';
    return '<div class="sc-teil tier-' + gt + '" title="' + esc(c.label + ' ' + gs + '/100 · ' + (c.input || '')) + '"><span class="sc-teil-n">' + esc(c.label) + '</span><span class="sc-teil-v">' + gs + '</span>' +
      '<span class="sc-teil-bar"><i style="width:' + Math.max(0, Math.min(100, gs)) + '%"></i></span></div>';
  }).join('');
  box.innerHTML =
    '<div class="scores tier-' + tier + ' sc-basis" title="DealPilot Score">' +
      '<div class="sc-main sc-tier-' + tier + '"><div class="si">' +
        '<div class="sc-donut-wrap"><div class="sc-donut" style="background:conic-gradient(' + fill + ' 0% ' + score + '%,rgba(255,255,255,0.10) ' + score + '% 100%)"><span>' + score + '</span></div>' +
        '<span class="sc-grade">' + esc(wort) + '</span></div>' +
        '<div class="sc-info"><div class="sc-l"><span>DealPilot Score</span></div><div class="sc-v">' + esc(wort) + '</div></div>' +
      '</div></div>' +
      '<div class="sc-pill sc-pill-zwei tier-' + tier + '" title="DealPilot Score ' + score + '/100">' +
        '<div class="sc-pill-l"><span>BESTANDTEILE</span></div>' +
        '<div class="sc-pill-v">' + score + '<span class="sc-pill-v-max">/100</span></div>' +
        '<div class="sc-pill-sub">' + esc(wort) + '</div>' +
        (teile ? '<div class="sc-pill-teile">' + teile + '</div>' : '') +
      '</div>' +
    '</div>';
  return true;
}
window._dpBasisScoreBand = _dpBasisScoreBand;

/* v5750 · Marcel 02.12.2026: „wenn man draufklickt, dass man dann den minimiert? Dann sieht man mehr von dem
   Aktionsmenü … und wieder groß machen, wenn man wieder draufklickt“. Klick (oder Enter/Leertaste) auf den
   Score-Kopf in der Schiene klappt die Bestandteile zu bzw. auf. Der Zustand ist eine Ansichtsvorliebe des
   Geräts (wie dp_chrome_hell) und steht in localStorage `dp_score_zu`. Im Kopf (header.hdr) nie. */
function _dpScoreZuklappen(box) {
  if (!box || box.closest('header.hdr')) return;
  var sc = box.querySelector('.scores'), kopf = box.querySelector('.sc-main');
  if (!sc || !kopf) return;
  var zu = false; try { zu = localStorage.getItem('dp_score_zu') === '1'; } catch (e) {}
  sc.classList.toggle('sc-zu', zu);
  kopf.setAttribute('role', 'button');
  kopf.setAttribute('tabindex', '0');
  kopf.setAttribute('aria-expanded', zu ? 'false' : 'true');
  kopf.setAttribute('aria-label', zu ? 'Score-Bestandteile aufklappen' : 'Score-Bestandteile zuklappen');
  if (!kopf.querySelector('.sc-zuklapp')) {
    var ch = document.createElement('span'); ch.className = 'sc-zuklapp'; ch.setAttribute('aria-hidden', 'true');
    ch.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>';
    kopf.appendChild(ch);
  }
  function umschalten(ev) {
    if (ev.type === 'keydown' && ev.key !== 'Enter' && ev.key !== ' ') return;
    ev.preventDefault();
    var jetzt = !sc.classList.contains('sc-zu');
    try { localStorage.setItem('dp_score_zu', jetzt ? '1' : '0'); } catch (e) {}
    sc.classList.toggle('sc-zu', jetzt);
    kopf.setAttribute('aria-expanded', jetzt ? 'false' : 'true');
    kopf.setAttribute('aria-label', jetzt ? 'Score-Bestandteile aufklappen' : 'Score-Bestandteile zuklappen');
  }
  kopf.onclick = umschalten;
  kopf.onkeydown = umschalten;
}
window._dpScoreZuklappen = _dpScoreZuklappen;

function updHeaderBadges() {
  var box = document.getElementById('hdr-badges');
  if (!box) return;
  /* qc-score-1 · Während der Quick-Check offen ist und Werte meldet, zeigt dieser Block dessen Live-Score
     (qc-bridge.js _liveSchiene). Der Score des Objekts im Hintergrund kommt erst nach dem Schließen zurück. */
  if (typeof window._dpQcLiveAktiv === 'function' && window._dpQcLiveAktiv()) return;

  // V62.3: body-Klasse für Sticky-Top-Anpassung (Tabs müssen sich anpassen)
  function _setHdrEmpty(empty) {
    if (empty) document.body.classList.add('hdr-no-score');
    else document.body.classList.remove('hdr-no-score');
    /* v1190: EINE Stelle statt fuenf. `box.innerHTML = ''` steht an fuenf
       Stellen (leeres Objekt, Banner-Modus, Rechenfehler …), und jede
       haette die Kurzfassung einzeln loeschen muessen. Sie alle laufen
       hier durch — bleibt die Zahl stehen, zeigt der Kopf den Score des
       VORIGEN Objekts. */
    if (empty && typeof _clearHdrScoreMini === 'function') _clearHdrScoreMini();
    // V64.0: Pure-Obsidian Score-Header — Klasse aufs Header-Element setzen.
    // V64.9: Marcel will dass der Header IMMER im Pure-Obsidian-Look ist, auch
    // bei "Neues Objekt" (= empty). Daher: Klasse einmal setzen, nicht mehr entfernen.
    var _hdrEl = document.querySelector('header.hdr');
    if (_hdrEl) {
      _hdrEl.classList.add('has-v64-score');
    }
  }
  // V64.9: Beim Initial-Load die Klasse direkt setzen (wenn die App geladen wird ohne Score).
  document.addEventListener('DOMContentLoaded', function() {
    setTimeout(function() {
      var _h = document.querySelector('header.hdr');
      if (_h) _h.classList.add('has-v64-score');
    }, 50);
  });

  // V63.97: Plan-Audit-Korrektur — DS2-Header zeigt im Free-Plan wieder Demo-Werte.
  // Free-Plan hat deal_score_v2: 'demo' (Absicht!) → soll DS2 als Demo sehen.
  // V63.96 hatte hasFullFeature verwendet, was Free komplett ausschloss — falsch.
  // Jetzt wieder hasFeature(), zusätzlich aber: Demo-Badge im Header.
  var canShowDs2 = false;
  var ds2Mode = 'none';
  if (window.DealPilotConfig && DealPilotConfig.pricing && typeof DealPilotConfig.pricing.hasFeature === 'function') {
    canShowDs2 = DealPilotConfig.pricing.hasFeature('deal_score_v2');
    if (typeof DealPilotConfig.pricing.featureMode === 'function') {
      ds2Mode = DealPilotConfig.pricing.featureMode('deal_score_v2') || 'none';
    }
  }
  if (!canShowDs2) {
    /* v5750 · Marcel 02.12.2026: „wenn ich im Starterplan bin, dass ich dann auch den normalen Deal-Score sehe“.
       Gemessen: im Starter (deal_score_v2: false) blieb der Block in der Schiene LEER. Jetzt steht dort der
       DealPilot Score aus DealScore.compute() mit seinen fünf Bestandteilen. Nie im Kopf (v3335). */
    if (!box.closest('header.hdr') && _dpBasisScoreBand(box)) {
      _setHdrEmpty(false);
      document.body.classList.remove('hdr-banner-only');
      var gEl0b = document.getElementById('hdr-completeness');
      if (gEl0b) gEl0b.style.display = 'none';
      _dpScoreZuklappen(box);
      return;
    }
    box.innerHTML = '';
    _setHdrEmpty(true);
    document.body.classList.remove('hdr-banner-only');
    var gEl0a = document.getElementById('hdr-completeness');
    if (gEl0a) gEl0a.style.display = 'none';
    return;
  }

  function _hbV(id) {
    var e = document.getElementById(id);
    if (!e) return 0;
    return (typeof parseDe === 'function') ? parseDe(e.value) : (parseFloat((e.value||'').replace(',','.')) || 0);
  }
  if (!_hbV('kp') || !_hbV('nkm')) {
    box.innerHTML = '';
    _setHdrEmpty(true);
    // Globale Vollständigkeits-Anzeige zurücksetzen
    var gEl0 = document.getElementById('hdr-completeness');
    if (gEl0) gEl0.style.display = 'none';
    return;
  }

  var result = window._dpLastDS2Result;
  var deal = null;
  if (typeof window._buildDeal2FromState === 'function') {
    try { deal = window._buildDeal2FromState(); } catch(e) {}
  }
  if (!result) {
    if (!window.DealScore2 || !deal) {
      box.innerHTML = '';
      return;
    }
    try { result = window.DealScore2.compute(deal); } catch(e) { box.innerHTML = ''; return; }
  }

  // V63: KPI-Vollständigkeit pro Kategorie + global
  var kpiComp = null;
  if (window.DealScore2 && typeof window.DealScore2.getKpiCompleteness === 'function' && deal) {
    try { kpiComp = window.DealScore2.getKpiCompleteness(deal); } catch(e) {}
  }
  if (!kpiComp) {
    kpiComp = { byCategory: {}, total: 24, filled: 0, percent: 0 };
  }

  /* == v1708 - DIE ZWEITE ANZEIGE WIRD ZUR QUELLE ===================
     Hier stand die Kopf-Anzeige "X / Y Felder - Z %". Sie wird nicht
     mehr geschrieben, sondern nur noch weitergereicht: die eine
     Anzeige in der Reiterleiste entscheidet, welche Stufe gilt
     (workflow.js, `_dpFortschritt`).

     Marcel: "dann kann man sich eine Anzeige sparen und es wird etwas
     uebersichtlicher."

     Das Element bleibt im DOM und wird ausgeblendet, nicht entfernt:
     `hybrid-aktionen.js:162/174` liest `.hdr-comp-text` aus. Wer es
     loescht, nimmt dort still eine Zahl weg.

     > Eine Anzeige abzuschalten heisst nicht, ihre Daten wegzuwerfen.
       Jemand anders liest sie vielleicht. */
  window._dpKpiComp = { filled: kpiComp.filled, total: kpiComp.total, percent: kpiComp.percent };
  var globalEl = document.getElementById('hdr-completeness');
  if (globalEl) {
    globalEl.className = 'hdr-completeness';
    globalEl.style.display = 'none';
    globalEl.innerHTML =
      '<span class="hdr-comp-text">' + kpiComp.filled + ' / ' + kpiComp.total
      + ' Felder \u00b7 ' + kpiComp.percent + ' %</span>';
  }
  try { if (typeof window._dpFortschritt === 'function') window._dpFortschritt(); } catch (e) {}

  // V63: Score erst ab 70% Vollständigkeit zeigen (gilt für Header)
  var MIN_COMP_FOR_SCORE = 0.70;
  if (kpiComp.percent / 100 < MIN_COMP_FOR_SCORE) {
    var pct70 = Math.round(MIN_COMP_FOR_SCORE * 100);
    // V64.0: Banner mit SVG-Icon (kein Emoji mehr)
    box.innerHTML =
      '<div class="hdr-incomplete-banner" title="DealScore wird ab 70% Datenvollständigkeit angezeigt">' +
        '<span class="hdr-incomplete-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></span>' +
        '<span class="hdr-incomplete-text">' +
          '<strong>Bitte mindestens ' + pct70 + ' % der Kennzahlen ausfüllen</strong>, ' +
          'um einen belastbaren Deal Score zu erhalten. ' +
          'Aktuell: <strong>' + kpiComp.filled + ' / ' + kpiComp.total + ' Felder · ' + kpiComp.percent + ' %</strong>' +
        '</span>' +
      '</div>';
    document.body.classList.add('hdr-banner-only');
    document.body.classList.remove('hdr-no-score');
    // V64.0: Header auch im Banner-Modus dunkel
    var _hdrElB = document.querySelector('header.hdr');
    if (_hdrElB) _hdrElB.classList.add('has-v64-score');
    if (typeof _updateHdrHeight === 'function') _updateHdrHeight();
    return;
  }
  document.body.classList.remove('hdr-banner-only');

  /* v3335 · KEIN INVESTOR DEAL SCORE IM KOPF — NIE.
     Marcel am 12.11.2026: „Ich meine den Investor Deal Score im Header, der
     zwischen der Tab-Bar angezeigt wird. Den haben wir schon lange nicht
     mehr, und der soll dort NIE angezeigt werden."

     Gemessen: der Band (Ring + fuenf Kacheln) wurde hier IMMER gebaut, auch
     wenn `#hdr-badges` in `header.hdr` lag. Versteckt hatte ihn nur CSS, und
     das an Breiten und Ansichten gebunden: bis 700 px (style.css v1879c,
     layout-varianten.css v1880a) — zwischen 701 und 900 px aber zeigte
     `html[data-dp-layout] body header.hdr #hdr-badges{display:flex}` ihn
     wieder (unter 900 px nimmt die linke Schiene ihn nicht mehr mit), und
     in „Heute" auf dem Desktop `body:not(.hdr-collapsed) #hdr-badges
     {display:block}`. Drei Waechter, jeder fuer ein anderes Fenster.

     Jetzt entscheidet der Erzeuger: liegt der Behaelter im Kopf, wird kein
     Score gebaut. In den Schienen der Ansichten (Aktenmappe, Kanzlei,
     Tower — Marcels Score-Band v1664) liegt er NICHT im Kopf und bleibt.
     `layout-varianten.js` zeichnet nach jedem Umbau neu, damit der Ort
     beim Bauen gilt. Der 70-%-Hinweis darueber ist keine Kennzahl und
     bleibt unberuehrt. */
  if (box.closest('header.hdr')) {
    box.innerHTML = '';
    _setHdrEmpty(true);
    if (typeof _updateHdrHeight === 'function') _updateHdrHeight();
    if (typeof _updateHdrToggleVisibility === 'function') _updateHdrToggleVisibility();
    return;
  }

  var score = Math.round(result.score || 0);
  if (!score || isNaN(score)) {
    box.innerHTML = '';
    _setHdrEmpty(true);
    if (typeof _updateHdrHeight === "function") _updateHdrHeight();
    return;
  }

  // Tier-Klassifikation für Score-Karte
  var tier;
  if (score >= 70) tier = 'green';
  else if (score >= 50) tier = 'gold';
  else tier = 'red';

  var donutDash = (score / 100 * 176).toFixed(1);
  var donutColor = tier === 'green' ? '#5ED99E' : tier === 'gold' ? '#C9A84C' : '#f08080';

  /* v1859 · Marcel: im Kopf stand „OK" oder „schwach", grau. „Okay" kommt
     in der Kette der Objektkarte nicht vor (CLAUDE.md: TOP · GUT · SOLIDE ·
     SCHWACH · KRITISCH bei 85 / 70 / 50 / 35) — dieselbe Abweichung, die
     v1734 schon in storage.js behoben hat. Das Wort kommt jetzt aus der
     zentralen Kette (score-tiers.js), die Überschrift bleibt. */
  var verdict, headline;
  var _st = (window.ScoreTier && typeof ScoreTier.stufe === 'function') ? ScoreTier.stufe(score) : null;
  if (score >= 85)      { headline = 'Solide Investition'; }
  else if (score >= 70) { headline = 'Gute Bewertung';     }
  else if (score >= 50) { headline = 'Verhandeln';         }
  else if (score >= 35) { headline = 'Schwacher Deal';     }
  else                  { headline = 'Kritischer Deal';    }
  verdict = _st ? _st.wort : (score >= 85 ? 'Sehr gut' : score >= 70 ? 'Gut' : score >= 50 ? 'Solide' : score >= 35 ? 'Schwach' : 'Kritisch');

  var strengthsText = '';
  if (result.positives && result.positives.length > 0) {
    var topPos = result.positives.slice(0, 3).map(function(p) { return p.kategorie || p.name; });
    var nameMap = { rendite: 'Rendite', finanzierung: 'Finanzierung', risiko: 'Substanz', lage: 'Lage', upside: 'Upside' };
    var unique = [];
    topPos.forEach(function(k) {
      var n = nameMap[k] || k;
      if (unique.indexOf(n) < 0) unique.push(n);
    });
    strengthsText = unique.slice(0, 3).join(' · ');
  }
  if (!strengthsText) strengthsText = 'Substanz · Lage · Cashflow';

  var rec = score >= 70 ? 'Kauf erwägen' :
            score >= 50 ? 'Verhandlung empfohlen' :
            'Eher Pass';

  // V64.0: Pure-Obsidian-Score-Header
  // Investor-Badge nur bei vollem Plan-Feature; Demo-Badge bei Free-Plan (deal_score_v2: 'demo')
  var _headerHasDs2 = false;
  if (window.DealPilotConfig && DealPilotConfig.pricing && typeof DealPilotConfig.pricing.hasFullFeature === 'function') {
    _headerHasDs2 = DealPilotConfig.pricing.hasFullFeature('deal_score_v2');
  }
  var _isDemoMode = (ds2Mode === 'demo');

  // V64.3: Pin-Brosche zurück — Marcel will im Investor-Modus den Stern+"INVESTOR"-Pin
  // oben auf der animierten Goldborder UND zusätzlich das "INVESTOR DEAL SCORE"-Label
  // im Info-Bereich (das hatten wir schon).
  var _scInvestorBadge = '';
  if (_headerHasDs2) {
    _scInvestorBadge = '<span class="sc-investor-badge"><span class="ic"><svg><use href="#i-star"/></svg></span>Investor</span>';
  } else if (_isDemoMode) {
    _scInvestorBadge = '<span class="sc-investor-badge sc-demo-badge" title="Demo-Anzeige · Voller Funktionsumfang ab Investor-Plan">Demo</span>';
  }

  var _scoreTitle = _headerHasDs2 ? 'Investor Deal Score (DS2)' :
                    _isDemoMode   ? 'DealPilot Score (Demo · Investor-Plan freischalten)' :
                                    'DealPilot Score';

  // V64.0: Donut-Färbung — grün-2 bei top, gold bei gut, rot bei schwach (Pure-Obsidian-Palette)
  var donutFillVar  = tier === 'green' ? '#5ed992' : tier === 'gold' ? '#E8C964' : '#B8625C';
  var donutGlow     = tier === 'green' ? 'rgba(94,217,146,0.45)' :
                      tier === 'gold'  ? 'rgba(232,201,100,0.45)' :
                                         'rgba(184,98,92,0.40)';
  var gradeBg       = tier === 'green' ? 'rgba(63,165,108,0.18)' :
                      tier === 'gold'  ? 'rgba(201,168,76,0.16)' :
                                         'rgba(184,98,92,0.16)';
  var gradeColor    = tier === 'green' ? '#5ed992' :
                      tier === 'gold'  ? '#E8C964' :
                                         '#e8a09a';
  var gradeBorder   = tier === 'green' ? 'rgba(63,165,108,0.40)' :
                      tier === 'gold'  ? 'rgba(201,168,76,0.40)' :
                                         'rgba(184,98,92,0.40)';

  // Donut als conic-gradient — kein SVG mehr, ist sauberer mit der CSS-Animation
  var donutStyle = 'background:conic-gradient(' + donutFillVar + ' 0% ' + score + '%,rgba(255,255,255,0.10) ' + score + '% 100%);' +
                   'box-shadow:0 0 22px ' + donutGlow;
  var gradeStyle = 'background:' + gradeBg + ';color:' + gradeColor + ';border:1px solid ' + gradeBorder;

  // V64.0: Score-Hauptkarte mit goldener animierter Border
  // V107: tier-Klasse auf sc-main damit CSS Hintergrund/Border in Tier-Farbe schimmern lassen kann
  var html =
    '<div class="scores tier-' + tier + '" title="' + _scoreTitle + '">' +
      '<div class="sc-main sc-tier-' + tier + (_isDemoMode ? ' sc-main-demo' : '') + '">' +
        _scInvestorBadge +
        '<div class="si">' +
          '<div class="sc-donut-wrap">' +
            '<div class="sc-donut" style="' + donutStyle + '"><span>' + score + '</span></div>' +
            '<span class="sc-grade" style="' + gradeStyle + '">' + verdict + '</span>' +
          '</div>' +
          '<div class="sc-info">' +
            (function() {
              var labelText = _headerHasDs2 ? 'Investor Deal Score' : _isDemoMode ? 'DealPilot Score · Demo' : 'DealPilot Score';
              var labelIcon = _headerHasDs2 ? '<span class="ic sc-l-star"><svg><use href="#i-star"/></svg></span>' : '';
              return '<div class="sc-l">' + labelIcon + '<span>' + labelText + '</span></div>';
            })() +
            '<div class="sc-v">' + headline + '</div>' +
            '<div class="sc-sub">' + strengthsText + '</div>' +
            '<div class="sc-tip"><span class="ic"><svg><use href="#i-spark"/></svg></span>KI rät: ' + rec + '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

  // V64.0: 5 KPI-Pills (.sc-pill) mit Lucide-Icons aus Sprite
  var cats = result.categories || {};
  var kpiDefs = [
    { key: 'rendite',      label: 'Rendite',  icon: 'i-trend' },
    { key: 'finanzierung', label: 'Finanz.',  icon: 'i-coins' },
    { key: 'risiko',       label: 'Risiko',   icon: 'i-shield' },
    { key: 'lage',         label: 'Lage',     icon: 'i-pin' },
    { key: 'upside',       label: 'Upside',   icon: 'i-rocket' }
  ];

  /* v4800 · Marcel 25.11.2026: der Investor Deal Score steht immer als zwei Scores da.
     Statt der fünf Bereichs-Pillen zwei Pillen Investment und Finanzierung (aus DealScore2.compute). */
  var _zweiP = (_headerHasDs2 && result.investment && result.finanzierung) ? [
    { label: 'Investment', icon: 'i-trend', t: result.investment },
    { label: 'Finanzierung', icon: 'i-coins', t: result.finanzierung }
  ] : null;
  if (_zweiP) kpiDefs = [];
  (_zweiP || []).forEach(function(d) {
    var pct = Math.round(d.t.score || 0);
    var pillTier = pct >= 70 ? 'green' : pct >= 50 ? 'gold' : 'red';
    html += '<div class="sc-pill sc-pill-zwei tier-' + pillTier + '" title="' + d.label + '-Score ' + pct + '/100' + (d.t.stufe ? ' · ' + d.t.stufe : '') + '">' +
      '<div class="sc-pill-l"><span>' + d.label.toUpperCase() + '</span><span class="ic"><svg><use href="#' + d.icon + '"/></svg></span></div>' +
      '<div class="sc-pill-v">' + pct + '<span class="sc-pill-v-max">/100</span></div>' +
      '<div class="sc-pill-sub">' + (d.t.stufe ? String(d.t.stufe) : '') + '</div>' +
      '<div class="sc-bar"><i style="width:' + pct + '%"></i></div>' +
      /* v5730 · Marcel 02.12.2026: „im DealPiloten links im Menü wird nicht der volle Investor Deal Score
         angezeigt mit allen Teilscores“. Die Teilscores je Score (Objektrendite, Risiko & Zustand, Lage & Markt,
         Potenzial & Preis bzw. Kapitaldienst & Beleihung, Cashflow & EK-Rendite) kommen unverändert aus
         DealScore2.compute (gruppen), dieselben Zahlen wie im Reiter Bewertung. */
      (Array.isArray(d.t.gruppen) && d.t.gruppen.length ? '<div class="sc-pill-teile">' + d.t.gruppen.map(function (g) {
        var gs = Math.round(Number(g.score) || 0);
        var gt = gs >= 70 ? 'green' : gs >= 50 ? 'gold' : 'red';
        return '<div class="sc-teil tier-' + gt + '" title="' + String(g.name).replace(/"/g, '&quot;') + ' ' + gs + '/100' + (g.anteil != null ? ' · ' + String(g.anteil).replace('.', ',') + ' % des Scores' : '') + '">' +
          '<span class="sc-teil-n">' + g.name + '</span><span class="sc-teil-v">' + gs + '</span>' +
          '<span class="sc-teil-bar"><i style="width:' + Math.max(0, Math.min(100, gs)) + '%"></i></span></div>';
      }).join('') + '</div>' : '') +
    '</div>';
  });
  kpiDefs.forEach(function(d) {
    var c = cats[d.key];
    var compInfo = (kpiComp.byCategory && kpiComp.byCategory[d.key]) || { total: 0, filled: 0 };
    if (!c) {
      html += '<div class="sc-pill sc-pill-empty">' +
                '<div class="sc-pill-l"><span>' + d.label.toUpperCase() + '</span><span class="ic"><svg><use href="#' + d.icon + '"/></svg></span></div>' +
                '<div class="sc-pill-v">—</div>' +
                '<div class="sc-pill-sub">' + compInfo.filled + ' / ' + compInfo.total + ' KPIs</div>' +
              '</div>';
      return;
    }
    var pct = Math.round(c.score || 0);
    var pillTier = pct >= 75 ? 'green' : pct >= 50 ? 'gold' : 'red';
    html +=
      '<div class="sc-pill tier-' + pillTier + '" title="' + d.label + ' (' + pct + '/100) — ' + compInfo.filled + ' von ' + compInfo.total + ' KPIs ausgefüllt">' +
        '<div class="sc-pill-l"><span>' + d.label.toUpperCase() + '</span><span class="ic"><svg><use href="#' + d.icon + '"/></svg></span></div>' +
        /* ═══ v1785 · "72 %" UNTER "RENDITE" IST KEINE RENDITE ═══════════

           Marcel am 28.09.2026: „die Zusammensetzung des Deal Scores, das
           sieht in der Demo noch anders aus." Im Backlog steht der Kern
           davon als P3c:

             > „RENDITE 72 %" liest sich wie eine Rendite, ist aber ein
             > Score-Anteil.

           Der `title` dieser Pille sagt es seit jeher richtig —
           „Rendite (72/100) — 4 von 4 KPIs ausgefuellt". Nur der
           SICHTBARE Text trug ein Prozentzeichen, und das macht aus
           72 Punkten eine Rendite von 72 Prozent.

           > Eine Einheit, die nicht stimmt, ist schlimmer als keine. Sie
           > wird gelesen und geglaubt.

           `72/100` ist dieselbe Zahl, nur ohne die falsche Behauptung.
           Die GESTALTUNG bleibt unveraendert — ob die Zeile kuenftig die
           echten Werte tragen soll (Rendite 4,72 %, DSCR 1,27 wie in der
           Demo), ist eine Produktentscheidung und steht weiter offen. */
        '<div class="sc-pill-v">' + pct + '<span class="sc-pill-v-max">/100</span></div>' +
        '<div class="sc-pill-sub">' + compInfo.filled + ' / ' + compInfo.total + ' KPIs</div>' +
        '<div class="sc-bar"><i style="width:' + pct + '%"></i></div>' +
      '</div>';
  });

  html += '</div>';  // /.scores

  window._prevDS2Result = JSON.parse(JSON.stringify(result));

  box.innerHTML = html;
  _dpScoreZuklappen(box);
  _setHdrEmpty(false);
  /* v1190: Kurzfassung fuer die eingeklappte Kopfleiste. Sie steht in
     row1, die auch eingeklappt sichtbar bleibt — GEMESSEN am 01.09.2026:
     ausgeklappt 347 px, eingeklappt 97 px, und im eingeklappten Zustand
     fehlte bis hierher als Einziges der Score. Marcels Vorgabe war „der
     Score bleibt auf dem Tablet"; er bleibt, nur klein.

     Zahl und Wort kommen aus DENSELBEN Variablen wie die grosse Karte
     darueber — nicht neu berechnet und nicht aus dem DOM zurueckgelesen.
     Zwei Wege zu derselben Zahl waeren die siebte Ausgabe von „zwei
     Listen fuer dieselbe Sache". */
  if (typeof _setHdrScoreMini === 'function') _setHdrScoreMini(score, verdict, tier);
  // V63.4: Header-Höhe nachmessen damit Tabs richtig anschließen
  _updateHdrHeight();
  // V63.4: Toggle-Button-Sichtbarkeit aktualisieren
  if (typeof _updateHdrToggleVisibility === 'function') _updateHdrToggleVisibility();
}

/**
 * V63.4: Misst die echte Header-Höhe (kann variieren je nach Modus —
 * mit/ohne Score, mit/ohne Banner) und setzt CSS-Variable --hdr-h.
 * Damit kleben die Tabs IMMER bündig direkt unter dem Header — egal wie hoch er ist.
 */
function _updateHdrHeight() {
  var hdr = document.querySelector('.main-col > header.hdr') || document.querySelector('header.hdr');
  if (!hdr) return;
  var tabs = document.querySelector('.main-col > nav.tabs') || document.querySelector('nav.tabs') || document.querySelector('.tabs');
  // Mit kleinem Delay damit Browser den Layout-Reflow abgeschlossen hat
  setTimeout(function() {
    var h = hdr.offsetHeight;
    if (h > 0) {
      document.documentElement.style.setProperty('--hdr-h', h + 'px');
    }
    if (tabs) {
      var tabH = tabs.offsetHeight;
      if (tabH > 0) {
        document.documentElement.style.setProperty('--hdr-h-tabs', tabH + 'px');
      }
    }
  }, 50);
}
window._updateHdrHeight = _updateHdrHeight;

/* ─── v1124-hdrsync · Der Spalt zwischen Kopfleiste und Reiterleiste ───────
   BEFUND (Bild design/mockups/spalt2.png, gemessen 2026-08-11 bei 890 px):
   `.main-col > nav.tabs` klebt mit `top: var(--hdr-h) !important`. Der
   Mechanismus ist also richtig — nur stand --hdr-h auf 308px, waehrend die
   Kopfleiste 348px hoch war. 40 px Unterschied, und genau die sieht man als
   schwarzen Streifen ueber der Reiterleiste.

   URSACHE: V63.4 misst nur bei `resize` und beim Laden (+100/+500 ms).
   Die Kopfleiste aendert ihre Hoehe aber noch bei vielen anderen Anlaessen:
   ein Objekt wird geladen und die Score-Karte erscheint, eine Vorlage wird
   umgeschaltet, der Kopf wird zu- oder aufgeklappt, die KPI-Pillen brechen
   um. Nach jedem davon bleibt --hdr-h stehen — die Leiste sitzt dann zu
   tief (Spalt) oder zu hoch (sie rutscht unter den Kopf).
   Das erklaert auch, warum es "schon mehrfach" auffiel und in einem
   frischen Prueflauf nie: bei uns lief kurz vorher immer ein resize.

   BEHEBUNG: ein ResizeObserver auf der Kopfleiste. Er feuert genau dann,
   wenn sich die Hoehe wirklich aendert — unabhaengig vom Anlass, und damit
   auf Handy und Tablet gleichermassen (Marcels Vorgabe). Keine neue Zahl,
   keine 26. Breakpoint-Schwelle, kein Timer.

   KEIN requestAnimationFrame: das feuert in einem verborgenen oder
   gedrosselten Tab nicht (gemessen, siehe dp-band-fix.js v1092b). Der
   ResizeObserver buendelt ohnehin selbst.

   Die Messung selbst bleibt _updateHdrHeight() — eine Stelle, eine
   Wahrheit. Hier kommen nur Anlaesse dazu. */
(function () {
  var _beobachtet = null;

  function anhaengen() {
    var hdr = document.querySelector('.main-col > header.hdr') || document.querySelector('header.hdr');
    if (!hdr || hdr === _beobachtet) return;
    if (!window.ResizeObserver) return;          /* alte Browser: es bleibt beim Alt-Verhalten */
    try {
      if (!anhaengen._ro) {
        anhaengen._ro = new ResizeObserver(function () { _updateHdrHeight(); });
      }
      if (_beobachtet) { try { anhaengen._ro.unobserve(_beobachtet); } catch (e) {} }
      anhaengen._ro.observe(hdr);
      _beobachtet = hdr;
      _updateHdrHeight();
    } catch (e) {}
  }

  /* Die Kopfleiste wird beim Rendern ersetzt — dann muss der Beobachter
     mitwandern. Deshalb zusaetzlich am DOM lauschen, wie es
     modal-boarding-skin.js und karten-kompakt.js schon tun. */
  function beobachterStarten() {
    anhaengen();
    try {
      new MutationObserver(function () { anhaengen(); })
        .observe(document.body, { childList: true, subtree: true });
    } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', beobachterStarten);
  else beobachterStarten();

  /* Anlaesse, die keine Groessenaenderung ausloesen muessen, es aber koennen */
  window.addEventListener('orientationchange', function () { setTimeout(_updateHdrHeight, 120); });
  window.addEventListener('dp:plan-ready', function () { setTimeout(_updateHdrHeight, 120); try { if (typeof updHeaderBadges === 'function') updHeaderBadges(); } catch (e) {} });   /* v5750: Plan kommt nach dem ersten Zeichnen, Score-Art je Plan neu wählen */
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) setTimeout(_updateHdrHeight, 120);
  });
  window._dpHdrSyncStatus = function () {
    var hdr = document.querySelector('.main-col > header.hdr') || document.querySelector('header.hdr');
    return {
      beobachtet: !!_beobachtet,
      hdrHoehe: hdr ? hdr.offsetHeight : null,
      token: getComputedStyle(document.documentElement).getPropertyValue('--hdr-h').trim()
    };
  };
})();

// V63.4: Bei Window-Resize Header-Höhe neu messen
window.addEventListener('resize', function() {
  if (typeof _updateHdrHeight === 'function') _updateHdrHeight();
});
// V63.4: Bei DOMContentLoaded einmal initial messen
document.addEventListener('DOMContentLoaded', function() {
  setTimeout(_updateHdrHeight, 100);
  setTimeout(_updateHdrHeight, 500);   // nochmals nach Layout-Stabilisierung
});

function _escHtml(s){return ('' + (s == null ? '' : s)).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}

// V29: Debounce-Wrapper über calc() — verhindert dass beim Schnelltippen
// 30 calc-Läufe hintereinander stattfinden. Bei wirklich erstem Aufruf
// (z.B. nach dem Laden eines Objekts) sofort ausführen.

// ═══════════════════════════════════════════════════════════════════
// V63.54 — Bausparvertrag-Berechnungsmodul
// ═══════════════════════════════════════════════════════════════════
// Modelliert den vollen Lebenszyklus eines kombinierten Tilgungsaussetzungs-
// darlehens mit Bausparvertrag:
//   1. Sparphase: Hauptdarlehen läuft mit reinen Zinsen, BSV wird angespart
//   2. Zuteilung: Sobald Mindestguthaben (% der Bausparsumme) erreicht
//      → Sparguthaben + Bauspardarlehen lösen Hauptdarlehen ab
//   3. Bauspardarlehen-Phase: Festes Darlehen mit Bauspar-Konditionen
// ═══════════════════════════════════════════════════════════════════
function _computeBsvLifecycle() {
  var v = function(id) { var e = document.getElementById(id); if (!e) return 0;
    var s = String(e.value).replace(/\./g, '').replace(',', '.'); var n = parseFloat(s); return isFinite(n) ? n : 0; };
  var g = function(id) { var e = document.getElementById(id); return e ? String(e.value || '').trim() : ''; };

  var isAussetzung = (g('d1_type') === 'tilgungsaussetzung');
  if (!isAussetzung) return null;

  var d1 = v('d1');                    // Hauptdarlehen
  var bspar_sum = v('bspar_sum');      // Bausparsumme
  var bspar_rate_m = v('bspar_rate');  // Sparrate / Monat
  var bspar_zins = v('bspar_zins') / 100;        // Guthabenzins p.a.
  var bspar_quote = v('bspar_quote_min') / 100;  // Mindestquote (Default 40%)
  var dar_z = v('bspar_dar_z') / 100;            // Bauspardarlehen-Zins
  var dar_t = v('bspar_dar_t') / 100;            // Bauspardarlehen-Tilgung
  var bindj = v('d1_bindj') || 10;

  // Sanity-Defaults wenn User Felder nicht ausgefüllt hat
  if (bspar_quote === 0) bspar_quote = 0.40;
  if (dar_z === 0) dar_z = 0.025;
  if (dar_t === 0) dar_t = 0.06;

  // Auszahlungsdatum als Startpunkt (MM.YYYY) — falls nicht gesetzt, aktuelles Jahr
  var auszahl_str = g('d1_auszahl');
  var startMonth = (new Date()).getMonth() + 1, startYear = (new Date()).getFullYear();
  if (auszahl_str && /^\d{2}\.\d{4}$/.test(auszahl_str)) {
    var parts = auszahl_str.split('.');
    startMonth = parseInt(parts[0]);
    startYear = parseInt(parts[1]);
  }

  // Mindestguthaben für Zuteilung
  var ziel_guthaben = bspar_sum * bspar_quote;

  // Zuteilung-Berechnung: Wann erreichen wir das Mindestguthaben?
  // Future-Value-Formel: FV = PMT × [((1+r)^n − 1) / r], mit r = monatlich
  var rMon = bspar_zins / 12;
  var monateBisZuteilung = -1;  // -1 = nie erreicht
  var jahreBisZuteilung = -1;
  var guthaben_bei_zuteilung = 0;

  if (bspar_rate_m > 0 && bspar_sum > 0) {
    // Iterativ: Suche kleinstes n mit FV(n) >= ziel_guthaben
    // Cap auf 50 Jahre (= 600 Monate)
    var maxIter = 600;
    var fv = 0;
    for (var n = 1; n <= maxIter; n++) {
      // Aufzinsung: fv = fv * (1+r) + bspar_rate
      fv = fv * (1 + rMon) + bspar_rate_m;
      if (fv >= ziel_guthaben) {
        monateBisZuteilung = n;
        jahreBisZuteilung = Math.ceil(n / 12);  // Volle Jahre
        guthaben_bei_zuteilung = fv;
        break;
      }
    }
  }

  // Status der Zuteilung relativ zur Zinsbindung
  var zuteil_status;  // 'before_ezb' | 'at_ezb' | 'after_ezb' | 'never'
  if (monateBisZuteilung < 0) {
    zuteil_status = 'never';
  } else if (jahreBisZuteilung < bindj) {
    zuteil_status = 'before_ezb';
  } else if (jahreBisZuteilung === bindj) {
    zuteil_status = 'at_ezb';
  } else {
    zuteil_status = 'after_ezb';
  }

  // Empfohlene Sparrate für Zuteilung exakt zum Bindungsende
  // FV = PMT × [((1+r)^n − 1) / r] → PMT = FV × r / ((1+r)^n − 1)
  var n_ezb = bindj * 12;
  var empfohleneSparrate = 0;
  if (n_ezb > 0) {
    if (rMon > 0) {
      empfohleneSparrate = ziel_guthaben * rMon / (Math.pow(1 + rMon, n_ezb) - 1);
    } else {
      empfohleneSparrate = ziel_guthaben / n_ezb;
    }
  }

  // Bauspardarlehen = Bausparsumme − tatsächliches Sparguthaben bei Zuteilung
  var bauspardarlehen = (monateBisZuteilung > 0) ? Math.max(0, bspar_sum - guthaben_bei_zuteilung) : 0;

  // Ablösung Hauptdarlehen
  // Nach Zuteilung: Sparguthaben + Bauspardarlehen sind verfügbar
  // Hauptdarlehen-Restschuld = d1 (kein Tilg in Sparphase) → lösbar mit (Guthaben + Bauspardarlehen)
  // Wenn Summe < d1: Lücke bleibt → Anschlussfinanzierung nötig
  var ablose_summe = guthaben_bei_zuteilung + bauspardarlehen;  // = bspar_sum effektiv
  var hauptdarlehen_rest_nach_abloese = Math.max(0, d1 - ablose_summe);
  var luecke_anschluss = hauptdarlehen_rest_nach_abloese;

  // Rate Bauspardarlehen
  var dar_rate_m = (bauspardarlehen * (dar_z + dar_t)) / 12;

  // Volltilgung Bauspardarlehen (in Monaten ab Zuteilung)
  var dar_volltilg_monate = -1;
  if (bauspardarlehen > 0 && dar_z > 0 && dar_t > 0) {
    // Annuität: n = -ln(1 - r/q) / ln(1+r/12), mit r = dar_z/12, q = monatl. Rate / Darlehen
    var rDarMon = dar_z / 12;
    var qMon = dar_rate_m / bauspardarlehen;
    if (qMon > rDarMon) {
      dar_volltilg_monate = -Math.log(1 - rDarMon / qMon) / Math.log(1 + rDarMon);
      dar_volltilg_monate = Math.ceil(dar_volltilg_monate);
    }
  }

  // Berechne Datum der Zuteilung absolut
  var zuteil_date = null;
  if (monateBisZuteilung > 0) {
    var zuteil_m = startMonth + monateBisZuteilung - 1;
    var zuteil_y = startYear + Math.floor(zuteil_m / 12);
    zuteil_m = (zuteil_m % 12) + 1;
    zuteil_date = String(zuteil_m).padStart(2, '0') + '.' + zuteil_y;
  }

  return {
    // Eingaben
    d1: d1,
    bsparSum: bspar_sum,
    bsparRateM: bspar_rate_m,
    bsparZins: bspar_zins,
    bsparQuote: bspar_quote,
    darZ: dar_z,
    darT: dar_t,
    bindj: bindj,
    // Zuteilung
    zielGuthaben: ziel_guthaben,
    monateBisZuteilung: monateBisZuteilung,
    jahreBisZuteilung: jahreBisZuteilung,
    guthabenBeiZuteilung: guthaben_bei_zuteilung,
    zuteilStatus: zuteil_status,
    zuteilDate: zuteil_date,
    // Empfehlung
    empfohleneSparrate: empfohleneSparrate,
    sparrateOk: (bspar_rate_m >= empfohleneSparrate * 0.95),  // 5% Toleranz
    // Bauspardarlehen
    bauspardarlehen: bauspardarlehen,
    abloseSumme: ablose_summe,
    luecke: luecke_anschluss,
    darRateM: dar_rate_m,
    darVolltilgMonate: dar_volltilg_monate,
    darVolltilgJahre: dar_volltilg_monate > 0 ? Math.ceil(dar_volltilg_monate / 12) : -1
  };
}

/* ═══ v1379-PROG · DER HINWEIS ZUM ANGEPASSTEN STEUERSATZ ══════════════════
 *
 * Marcels Vorgabe: „wenn der satz angepasst ist sollte man ein hinweis setzen
 * und das erklaeren."
 *
 * Der Nutzer gibt 42 Prozent ein und sieht eine Ersparnis, die 38 Prozent
 * entspricht. Ohne Erklaerung sieht das nach einem Rechenfehler aus. Der
 * Hinweis nennt deshalb BEIDE Zahlen und den Grund: das steuerliche Ergebnis
 * traegt ihn aus seiner Tarifzone, und der letzte Euro Verlust wirkt weniger
 * als der erste.
 *
 * Der Hinweis erscheint NUR, wenn er etwas zu sagen hat - also wenn die
 * Progression wirklich gerechnet wurde UND der effektive Satz spuerbar
 * abweicht (ab einem halben Prozentpunkt). Wer in der Proportionalzone
 * bleibt, sieht nichts; bei ihm stimmen beide Zahlen ueberein. */
function _progHinweisZeichnen(zveImmo, steuer, grenzSatz, effSatz, zveBasis, _saldo, _anz) {
  var el = document.getElementById('prog-hinweis');
  if (!el) return;
  var _zeigen = (effSatz != null) && isFinite(effSatz) && (grenzSatz > 0)
                && Math.abs(effSatz - grenzSatz) >= 0.005;
  if (!_zeigen) { el.hidden = true; el.innerHTML = ''; return; }

  var _pz = function (x) { return (x * 100).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' %'; };
  var _eu = function (x) { return Math.round(Math.abs(x)).toLocaleString('de-DE') + ' €'; };
  var _verlust  = zveImmo < 0;
  var _wirkung  = _verlust ? 'Ersparnis' : 'Belastung';
  var _richtung = _verlust ? 'niedriger' : 'höher';
  var _linear   = zveImmo * grenzSatz;
  var _diff     = Math.abs(steuer) - Math.abs(_linear);

  el.hidden = false;
  el.innerHTML =
      '<div class="ct"><span class="ct-ico"><svg width="22" height="22"><use href="#i-info"/></svg></span>'
    + 'Dein Steuersatz wurde angepasst</div>'
    + '<p class="hint" style="margin-bottom:8px">'
    + 'Du hast <b>' + _pz(grenzSatz) + '</b> Grenzsteuersatz angegeben. Auf dieses Objekt wirken '
    + 'tatsächlich <b>' + _pz(effSatz) + '</b>, die ' + _wirkung + ' fällt damit um '
    + '<b>' + _eu(_diff) + '</b> ' + _richtung + ' aus als bei einer Rechnung mit dem festen Satz.'
    + '</p>'
    /* ═══ v1397 · WENN ANDERE OBJEKTE DIE BASIS SCHON VERSCHOBEN HABEN ══
       Der Absatz darueber nennt die Ausgangsbasis. Seit v1397 ist das nicht
       mehr zwangslaeufig das eingetragene zvE: hat der Nutzer frueher
       gekaufte Bestandsobjekte, steht dieses Objekt auf einer bereits
       gesenkten (oder gehobenen) Basis. Ohne diesen Satz stuende dort eine
       Zahl, die im Tab Steuern nirgends auftaucht — und der Nutzer suchte
       den Fehler bei sich. */
    + (_saldo && Math.abs(_saldo) >= 1
        ? '<p class="hint" style="margin-bottom:8px">'
          + 'Darin sind <b>' + _anz + ' weitere ' + (_anz === 1 ? 'Bestandsobjekt' : 'Bestandsobjekte') + '</b> '
          + 'bereits berücksichtigt: ' + (_saldo < 0 ? 'ihr Verlust senkt' : 'ihr Überschuss hebt')
          + ' deine Ausgangsbasis um <b>' + _eu(_saldo) + '</b> auf <b>' + _eu(zveBasis) + '</b>, '
          + 'bevor dieses Objekt wirkt. '
          + (_saldo < 0
              ? 'Dieses Objekt spart deshalb weniger, als es allein sparen würde, genau so, wie es in deiner Steuererklärung zusammenläuft.'
              : 'Dieses Objekt wirkt deshalb auf ein höheres Einkommen als allein.')
          + '</p>'
        : '')
    + '<details class="dp-erkl">'
    + '<summary>Warum ist das so?</summary>'
    + '<p class="hint" style="margin-top:8px">'
    + 'Der Grenzsteuersatz gilt für den <b>nächsten</b> Euro deines Einkommens, nicht für jeden. '
    + (_verlust ? 'Der steuerliche Verlust dieses Objekts von <b>' + _eu(zveImmo) + '</b> '
                : 'Der steuerliche Gewinn dieses Objekts von <b>' + _eu(zveImmo) + '</b> ')
    + (_verlust
        ? 'senkt dein zu versteuerndes Einkommen von ' + _eu(zveBasis) + ' auf ' + _eu(zveBasis + zveImmo) + '. '
          + 'Dabei läufst du die Progression hinab: die ersten Euro des Verlusts sparen noch ' + _pz(grenzSatz)
          + ', die letzten deutlich weniger. Der Durchschnitt über den ganzen Verlust sind die ' + _pz(effSatz) + '.'
        : 'hebt dein zu versteuerndes Einkommen von ' + _eu(zveBasis) + ' auf ' + _eu(zveBasis + zveImmo) + '. '
          + 'Dabei läufst du die Progression hinauf: die letzten Euro werden höher besteuert als die ersten. '
          + 'Der Durchschnitt über den ganzen Gewinn sind die ' + _pz(effSatz) + '.')
    + '</p>'
    + '<p class="hint" style="margin-top:8px">'
    + 'Gerechnet wird die Steuer deshalb nicht mit einem festen Satz, sondern als Differenz zweier '
    + 'Tarifberechnungen nach <b>§ 32a EStG</b>: einmal mit und einmal ohne das Ergebnis dieses Objekts. '
    + 'Ab rund 90.000 € zu versteuerndem Einkommen liegst du in der Proportionalzone, dort sind beide '
    + 'Zahlen gleich und dieser Hinweis erscheint nicht.'
    + '</p>'
    /* ═══ v1383 · WAS HIER STEHT UND WAS NICHT ══════════════════════════
       Marcel hat zwei Dinge gefragt: "rechnet er runter, wenn neue Objekte
       dazukommen?" und "was ist, wenn wir den aendern?".
       Die ERSTE Frage gehoert NICHT hierher. Dieser Kasten steht direkt
       ueber `#tax-flow-hint`, und der erklaert seit jeher das Modell —
       dort steht die Mehrobjekt-Frage jetzt ausfuehrlich mit Zahlen.
       Beides hier zu wiederholen hiesse, dieselbe Aussage an zwei Stellen
       zu pflegen; genau daraus werden Widersprueche.
       Dieser Kasten erklaert die EINE konkrete Zahl dieses Objekts. Die
       zweite Frage haengt unmittelbar am eingegebenen Satz und gehoert
       deshalb hierher. */
    + '<p class="hint" style="margin-top:8px;margin-bottom:0">'
    + '<b>Und was ändert sich, wenn du den Satz oben selbst setzt?</b> Für dieses Objekt '
    + 'nichts: solange ein zu versteuerndes Einkommen erfasst ist, rechnet DealPilot über '
    + 'den Tarif, nicht über den eingetragenen Satz. Der Satz bleibt als Vergleichsgröße '
    + 'stehen und erscheint so auch im PDF. Willst du bewusst mit einem festen Satz rechnen, '
    + 'lösche das zu versteuernde Einkommen, dann greift wieder die einfache Multiplikation.'
    + '</p>'
    + '</details>';
}

// 30 calc-Läufe hintereinander stattfinden. Bei wirklich erstem Aufruf
// (z.B. nach dem Laden eines Objekts) sofort ausführen.
var _calcDebounceTimer = null;
var _calcLastImmediate = 0;
function calc() {
  // V259-09: zvE aus Steuerzeitraeumen ermitteln (nach wirtschaftlichem Uebergang oder Kaufdatum)
  try {
    if (window.DealPilotTaxPeriods) {
      var _wuEl = document.getElementById('wirtschaftlicher_uebergang');
      var _kdEl = document.getElementById('purchase_date') || document.getElementById('kaufdatum');
      var _refDate = (_wuEl && _wuEl.value) ? _wuEl.value : ((_kdEl && _kdEl.value) ? _kdEl.value : null);
      if (_refDate) {
        var _period = DealPilotTaxPeriods.getForDateSync(_refDate);
        if (_period && _period.zve > 0) {
          var _zveEl = document.getElementById('zve');
          if (_zveEl && !_zveEl.dataset.userOverride) {
            // Nur ueberschreiben wenn kein manueller User-Wert vorhanden (oder identisch)
            var _currentNum = parseFloat(String(_zveEl.value).replace(/\./g, '').replace(',', '.')) || 0;
            if (_currentNum === 0 || Math.abs(_currentNum - _period.zve) < 0.5) {
              _zveEl.value = _period.zve.toLocaleString('de-DE');
            }
          }
        }
      }
    }
  } catch(_e) {
    console.warn('[V259-09]', _e.message);
  }

  // Wenn länger als 1.5s nichts mehr getriggert wurde → sofort rechnen
  // (gefühlt direktes Feedback bei normalem Tipp-Verhalten)
  var now = Date.now();
  var sinceLast = now - _calcLastImmediate;
  if (sinceLast > 1500) {
    _calcLastImmediate = now;
    if (_calcDebounceTimer) { clearTimeout(_calcDebounceTimer); _calcDebounceTimer = null; }
    _calcImmediate();
    return;
  }
  // Sonst debounced — sammelt schnelle Tipper
  if (_calcDebounceTimer) clearTimeout(_calcDebounceTimer);
  _calcDebounceTimer = setTimeout(function() {
    _calcLastImmediate = Date.now();
    _calcImmediate();
    _calcDebounceTimer = null;
  }, 300);
}

// V35: Kostenfelder-Sync — Euro-Felder sind editable Inputs
// _setCostEur: setzt das €-Feld nur wenn der User es nicht grade fokussiert
//              (sonst überschreibt es seinen Tipp-Stand bei jedem calc())
function _setCostEur(id, val) {
  var e = el(id);
  if (!e) return;
  if (document.activeElement === e) return;  // User tippt grade — nicht überschreiben
  // Auf ganze Euro runden, ohne führende Nullen
  var rounded = Math.round(val);
  if (rounded === 0) e.value = '';
  else e.value = rounded;
}

// User hat Prozent geändert — Euro folgt automatisch (über _calcImmediate)
// V63.8: User hat Prozent geändert — Euro-Feld dynamisch nachziehen
/* v3006c · Bezugsgroesse je Posten: die Grunderwerbsteuer auf den Kaufpreis OHNE Inventar
   (DealKpis.grestBasis, § 2 GrEStG), alles andere auf den Gesamtpreis. */
function _costBasis(prefix) {
  var kp = v('kp');
  if (prefix !== 'gest') return kp;
  var inv = Math.max(0, v('inv_kueche') || 0, v('moebl') || 0);
  return (window.DealKpis && DealKpis.grestBasis) ? DealKpis.grestBasis(kp, inv) : Math.max(0, kp - inv);
}
function syncCostPct(prefix) {
  var kp = _costBasis(prefix);   /* v3006c */
  var eFld = el(prefix + '_e');
  var pFld = el(prefix + '_p');
  if (eFld && pFld && kp > 0) {
    var pct = parseDe(pFld.value) || 0;
    var eur = (kp * pct) / 100;
    eFld.value = Math.round(eur);
  }
  calc();
}

// User hat Euro geändert — Prozent neu berechnen aus Kaufpreis
function syncCostEur(prefix) {
  var kp = _costBasis(prefix);   /* v3006c */
  var eFld = el(prefix + '_e');
  var pFld = el(prefix + '_p');
  if (!eFld || !pFld) return;
  var eur = parseDe(eFld.value) || 0;
  if (kp > 0) {
    var pct = (eur / kp) * 100;
    /* v3689a · Bis hier toFixed(2): calc() rechnet den Euro-Betrag aus dem Prozentwert zurueck (_setCostEur), und
       0,01 % sind bei 390.000 EUR Kaufpreis 39 EUR - 549 EUR „Sonstige" wurden zu 546 EUR (gemessen 18.11.2026,
       Andersenweg). Fuenf Stellen halten den eingetippten Betrag auf den Euro, nachgestellte Nullen fallen weg. */
    pFld.value = String(parseFloat(pct.toFixed(5)));
  }
  calc();
}

// V29: Sofort-Variante für Stellen die direktes Ergebnis brauchen
// (z.B. updateAllValues, Initial-Load nach loadObject).
function calcNow() {
  if (_calcDebounceTimer) { clearTimeout(_calcDebounceTimer); _calcDebounceTimer = null; }
  _calcLastImmediate = Date.now();
  _calcImmediate();
}

/* v5250f2 · KAUFNEBENKOSTEN EXAKT NACH GNotKG (Marcel 30.11.2026 „mach das bitte alles fertig“, Frage 4).
   Notar und Grundbuch rechnen in Euro aus gnotkg.js (eine Rechnung, dieselbe wie Haus-Check und Eigennutzer-Kern),
   mit Kaufpreis und Grundschuld = Darlehen I + Darlehen II (ohne Darlehen keine Grundschuld). Der Prozentwert wird
   daraus auf fünf Stellen zurückgeschrieben, damit DealKpis.nebenkosten (auch im Backend) denselben Euro-Betrag
   rechnet. Bis hier stand dort ein auf zwei Stellen gerundeter Prozentsatz (gemessen F1: 33.421 € im Haus-Bericht
   gegen 34.882 € im Reiter Investition).
   Modus je Objekt im Feld nk_gn_modus: 'auto' rechnet nach Gebührenordnung, 'eigen' behält den eingetragenen Satz
   (Notarrechnung liegt vor). Ein Objekt ohne Angabe gilt als 'auto', wenn sein gespeicherter Satz die alte
   Vorbelegung nach Gebührenordnung ist (Abweichung unter 0,006 %), sonst als 'eigen'. So bleiben bewusst gesetzte
   Sätze (z. B. 1,7 % und 0,5 %) unverändert. Einstellung nk_gnotkg aus: wie bisher. */
function _dpNkGnModus(kp) {
  var G = window.DealPilotGnotkg, f = el('nk_gn_modus');
  try { var IP = window.DealPilotInvestmentProfile; if (IP && IP.get && IP.get('nk_gnotkg') === false) return 'aus'; } catch (e) {}
  if (!G || !(kp > 0)) return 'aus';
  var m = f ? String(f.value || '') : '';
  if (m === 'auto' || m === 'eigen') return m;
  var d1 = v('d1'), dd = _dpNkGnDarlehen(), np = v('notar_p'), gp = v('gba_p');
  var passt = function (d) { var n = G.notar(kp, d), g = G.grundbuch(kp, d); return n && g && Math.abs(n.pct - np) < 0.006 && Math.abs(g.pct - gp) < 0.006; };
  return (passt(d1 > 0 ? d1 : kp) || passt(dd)) ? 'auto' : 'eigen';
}
function _dpNkGnDarlehen() {
  var d = v('d1') || 0;
  try { if (el('d2_enable') && el('d2_enable').checked) d += v('d2') || 0; } catch (e) {}
  return d > 0 ? d : 0;
}
window.dpNkGnModusSetzen = function (m) {
  var f = el('nk_gn_modus'); if (!f) return;
  f.value = m === 'eigen' ? 'eigen' : 'auto';
  try { f.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {}
  calc();
};
function _dpNkGnAnwenden(kp) {
  var modus = _dpNkGnModus(kp), h = el('nk_gn_hint');
  if (modus === 'auto') {
    var G = window.DealPilotGnotkg, d = _dpNkGnDarlehen(), n = G.notar(kp, d), g = G.grundbuch(kp, d);
    if (n && g) {
      [['notar_p', n.eur], ['gba_p', g.eur]].forEach(function (z) {
        var e = el(z[0]); if (!e || document.activeElement === e) return;
        var p = String(parseFloat((z[1] / kp * 100).toFixed(5))).replace('.', ',');
        if (Math.abs((parseDe(e.value) || 0) - parseFloat(p.replace(',', '.'))) > 1e-9) e.value = p;
        e.dataset.gnAuto = e.value;
      });
      if (h) h.innerHTML = 'Notar ' + fE(n.eur, 0) + ' und Grundbuch ' + fE(g.eur, 0) + ' nach Gebührenordnung (GNotKG) aus Kaufpreis'
        + (d > 0 ? ' und Grundschuld ' + fE(d, 0) : ', ohne Darlehen keine Grundschuld') + '. Liegt eine Rechnung vor, trag den Betrag ein.';
    }
  } else if (h) {
    h.innerHTML = modus === 'eigen' ? 'Notar und Grundbuch: eigene Angabe. <button type="button" class="btn btn-sm" style="padding:2px 8px;font-size:11.5px" onclick="dpNkGnModusSetzen(\'auto\')">Nach Gebührenordnung rechnen</button>' : '';
  }
}
document.addEventListener('input', function (ev) {
  var id = ev.target && ev.target.id;
  if (ev.isTrusted && /^(notar|gba)_(p|e)$/.test(id || '')) { var f = el('nk_gn_modus'); if (f && f.value !== 'eigen') f.value = 'eigen'; }
}, true);
function _calcImmediate(){
  updHeader();
  var kp=v('kp');
  try { _dpNkGnAnwenden(kp); } catch (_gnE) {}   /* v5250f2 */
  /* v3006c · Grunderwerbsteuer ohne ausgewiesenes Inventar (§ 2 GrEStG), Kern DealKpis.nebenkosten */
  var _nkK = (window.DealKpis && DealKpis.nebenkosten)
    ? DealKpis.nebenkosten({ kp: kp, inventar: Math.max(0, v('inv_kueche') || 0, v('moebl') || 0),
        makler_p: v('makler_p'), notar_p: v('notar_p'), gba_p: v('gba_p'), gest_p: v('gest_p'), ji_p: v('ji_p') })
    : { makler: kp*v('makler_p')/100, notar: kp*v('notar_p')/100, gba: kp*v('gba_p')/100, grest: kp*v('gest_p')/100, ji: kp*v('ji_p')/100 };
  var m_e=_nkK.makler,n_e=_nkK.notar,g_e=_nkK.gba,ge_e=_nkK.grest,ji_e=_nkK.ji;
  var nk=m_e+n_e+g_e+ge_e+ji_e;
  /* v2261 · Marcel am 15.10.2026: „Inventar ist nicht zusaetzlich." Es ist Teil des
     Kaufpreises (separates Wirtschaftsgut darin) - die Gesamtinvestition ist
     Kaufpreis + Nebenkosten + Sanierung. Bis hier kam `moebl` noch einmal oben
     drauf; BMF-Rechner und Inventar-Box zogen es dagegen vom Kaufpreis ab. */
  var gi=kp+nk+v('san');
  State.gi=gi;
  State._akKpNk = kp + nk;   /* v3268: Anschaffungskosten ohne Sanierung - Buchwert beim Verkauf aus der GmbH (bestand-analyse.js) */
  // V35: Euro-Felder sind editable Inputs — value statt textContent setzen,
  //      und nur wenn das Feld nicht aktuell fokussiert ist (User tippt grade).
  _setCostEur('makler_e', m_e);
  _setCostEur('notar_e',  n_e);
  _setCostEur('gba_e',    g_e);
  _setCostEur('gest_e',   ge_e);
  _setCostEur('ji_e',     ji_e);
  st('nk_sum',fE(nk)+(kp>0?' ('+fP(nk/kp*100,1)+')':''));
  st('gi_val','€ '+gi.toLocaleString('de-DE',{maximumFractionDigits:0}));
  // V36: Quadratmeterpreise
  var wfl_qm = v('wfl');
  if (wfl_qm > 0) {
    st('qm_kp', kp > 0 ? fE(kp / wfl_qm, 0) + ' / m²' : '—');
    st('qm_gi', gi > 0 ? fE(gi / wfl_qm, 0) + ' / m²' : '—');
  } else {
    st('qm_kp', '— (Wohnfläche fehlt)');
    st('qm_gi', '— (Wohnfläche fehlt)');
  }

  // V44 Bug-Fix: Markt-Faktor = Kaufpreis / Markt-Jahresmiete (nicht / Ist-Jahresmiete!)
  // Voraussetzung: ds2_marktmiete (€/qm Markt) ist gesetzt + Wohnfläche da
  // Sonst → KPI fällt im Upside-Score raus (kein falsch-positiver Wert mehr)
  var marktMieteQm = parseDe((document.getElementById('ds2_marktmiete') || {}).value) || 0;
  var wflM = parseDe((document.getElementById('wfl') || {}).value) || 0;
  var marktJahr = marktMieteQm * wflM * 12;
  if (kp > 0 && marktJahr > 0) {
    var marktfaktor = kp / marktJahr;
    st('qm_marktfaktor', marktfaktor.toFixed(1).replace('.', ',') + 'x · vs. Marktmiete');
    var hidden = document.getElementById('ds2_marktfaktor');
    if (hidden) hidden.value = marktfaktor.toFixed(1).replace('.', ',');
    if (typeof renderDealScore2 === 'function') {
      try { renderDealScore2(); } catch(e) {}
    }
  } else if (kp > 0 && (parseDe((document.getElementById('nkm') || {}).value) || 0) > 0) {
    // Fallback: zumindest Kaufpreis-Faktor zur IST-Miete anzeigen (Info, nicht Score-relevant)
    var nkmJ = (parseDe((document.getElementById('nkm') || {}).value) || 0) * 12;
    var ef = kp / nkmJ;
    st('qm_marktfaktor', ef.toFixed(1).replace('.', ',') + 'x · zur IST-Miete (für Marktvergleich → Marktmiete eintragen)');
    // Hidden-Field nicht setzen — sonst zählt's falsch im Score
    var hidden3 = document.getElementById('ds2_marktfaktor');
    if (hidden3) hidden3.value = '';
  } else {
    st('qm_marktfaktor', '— (Kaufpreis + Marktmiete erforderlich)');
    var hidden2 = document.getElementById('ds2_marktfaktor');
    if (hidden2) hidden2.value = '';
  }

  // V63.99: 15%-Grenze für anschaffungsnahe Herstellkosten (§ 6 Abs. 1 Nr. 1a EStG)
  // Marcels Beispiel-Mathematik:
  //   Kaufpreis gesamt (inkl. Küche):     500.000 €
  //   Gebäudeanteil 80% (Standard):       400.000 € (= KP × geb_ant)
  //   Küche (im KP enthalten):             20.000 €
  //   Gebäude ohne Küche:                 380.000 € (= 400.000 − 20.000)
  //   Gesamtsumme ohne Küche:             480.000 € (= 500.000 − 20.000)
  //   Gebäudequote ohne Küche:              79,17 % (= 380.000 / 480.000)
  //   Nebenkosten anteilig Gebäude:        NK × Gebäudequote
  //   Gebäude-AHK = (Gebäude o.K.) + (NK × Gebäudequote o.K.)
  //   15%-Grenze = Gebäude-AHK × 0,15
  //
  // Wenn keine Küche aktiv: Standard-Berechnung Gebäudeanteil × KP + Gebäudeanteil × NK
  // (mathematisch identisch zu kp × geb_ant × 0,15 wenn man nur den KP betrachtet, aber
  //  korrekter mit anteiligen Nebenkosten als Marcels alte Vereinfachung).
  var gebAnt = v('geb_ant')/100 || 0.80;
  /* V291.1-calc-kueche-migrated: kuecheVal jetzt direkt aus #inv_kueche
   * (V291 Inventar-Detail-Box ist Single Source of Truth).
   * kuecheActive wird abgeleitet von kuecheVal > 0 — bleibt erhalten
   * weil mehrere Folge-Stellen (15%-Grenze, AfA-Label, State-Export) sie nutzen. */
  /* v2261: das GANZE Inventar (#moebl = Summe der Inventar-Box) geht vom Kaufpreis ab,
     nicht nur die Kueche - sonst stuende z. B. die Moeblierung zugleich in der
     Gebaeude-AfA und in der Inventar-AfA. Name bleibt fuer die Folgestellen. */
  var kuecheVal = Math.max(0, v('inv_kueche') || 0, v('moebl') || 0);
  var kuecheActive = kuecheVal > 0;
  // Sicherheit: Küche kann nicht > Gebäudeanteil sein
  var gebBruttoMax = kp * gebAnt;
  /* v3006e · der Deckel lag beim Gebaeudeanteil (kp x geb_ant) - Inventar ist aber ein eigenes
     Wirtschaftsgut, kein Teil des Gebaeudes; die Obergrenze ist der Kaufpreis (wie DealKpis). */
  if (kuecheVal > kp) kuecheVal = Math.max(0, kp);

  /* V292.6.1-afa-basis-fix-correct: AfA-Basis nach BMF Pipeline Phase 8
   * 
   * WICHTIG: gebAnt ist BEREITS Dezimal (Z.729: v('geb_ant')/100 = 0.9092 für 90,92%)
   *          Deshalb hier NICHT nochmal /100 — sonst Faktor-100-Bug!
   * 
   * Vorher (steuerlich falsch): 
   *   gebOhneK = (kp × gebAnt) − kueche = 163.656 − 7.000 = 156.656 €
   *   gebQuoteOhneK = gebOhneK / kpOhneK = 156656 / 173000 = 0.9055
   *   → Inventar wurde anteilig auch aus Gebäude UND Boden gerechnet
   *   → Effektive Gebäude-Quote 90,55 % statt 90,92 %
   * 
   * Jetzt (BMF-konform): Küche zuerst vom KP abziehen, dann Gebäudeanteil
   *   kpOhneK = kp − kueche = 173.000
   *   gebOhneK = kpOhneK × gebAnt = 173000 × 0.9092 = 157.292 €
   *   nkGebAnteil = nkGesamt × gebAnt = 15660 × 0.9092 = 14.238 €
   *   gebAHK = 157292 + 14238 = 171.530 € (deckt sich mit Pipeline)
   * 
   * Beispiel Sachsenstr Aggressiv:
   *   Alt: gebAHK = 170.836,54 € → AfA 3.416,73 €
   *   Neu: gebAHK = 171.529,67 € → AfA 3.430,59 €
   *   Pipeline:    171.530 € →    3.431 €  ✓ synchron
   */
  var kpOhneK  = kp - kuecheVal;
  var gebOhneK = kpOhneK * gebAnt;
  var gebQuoteOhneK = gebAnt;
  var nkGesamt = nk; // Summe aller Nebenkosten aus Z.610 (m_e+n_e+g_e+ge_e+ji_e)
  /* v3511 · Kosten der Kaufpreisaufteilung (#kpa_kosten) als Anschaffungsnebenkosten in die AfA-Basis, wenn
     #kpa_kosten_art nicht „sofort" ist (Vorgabe; Marcel 16.11.2026: vor dem Kauf beauftragt, die Aufteilung
     geht in den Kaufvertrag). Nur hier, nicht in die Gesamtinvestition (die Finanzierung rechnet ohne). */
  var _kpaAnk = 0;
  try { if (window.DpKpaKosten) _kpaAnk = DpKpaKosten().ank; } catch (_eKpa) {}
  State.kpa_kosten_ank = _kpaAnk;
  nkGesamt += _kpaAnk;
  /* ═══ v3006 · DIE GRUNDSCHULD IST KEINE ANSCHAFFUNGSKOSTE ═════════════════
     Notar- und Grundbuchkosten der Grundschuldbestellung sind Kosten der
     FINANZIERUNG, nicht des Erwerbs (§ 255 Abs. 1 HGB: Aufwendungen, um den
     Vermoegensgegenstand zu erwerben) - sie sind Werbungskosten nach § 9
     Abs. 1 Satz 3 Nr. 1 EStG und im Jahr der Zahlung sofort abziehbar.
     Die Kaufnebenkosten-Felder (Notar %, Grundbuchamt %) enthalten sie aber,
     wenn der Nutzer die Gesamtrechnung eintraegt (Tooltip Grundbuchamt:
     „inkludiert ... Eintragung der Grundschuld"). Bis v3005 lief damit alles
     in die AfA-Basis - und wer die Grundschuldkosten im Reiter Steuern unter
     „Notar/Grundschuld (anteilig)" eintrug, zog sie DOPPELT ab: sofort als
     Werbungskosten und noch einmal ueber 50 Jahre AfA.
     Jetzt: was dort im KAUFJAHR steht, kommt aus den Anschaffungskosten
     (AfA-Basis, 15-%-Grenze, Boden-/Gebaeudeanteil) heraus, hoechstens
     Notar + Grundbuch. Die Gesamtinvestition bleibt, wie sie ist: das Geld
     fliesst ja trotzdem. Ohne Eintrag (Vorgabe 0) rechnet alles wie bisher -
     eine erfundene Aufteilung gibt es nicht (Frage an Marcel im Journal). */
  var _gsKosten = 0;
  try {
    if (typeof _getYearOverride === 'function' && typeof _v269_getStartYear === 'function' && window._taxYearlyOverrides) {
      var _gsOv = Number(_getYearOverride(_v269_getStartYear(), 'notar_grundschuld'));
      if (isFinite(_gsOv) && _gsOv > 0) _gsKosten = Math.min(_gsOv, n_e + g_e);
    }
  } catch (_eGs) {}
  State.gs_kosten_ak = _gsKosten;
  nkGesamt = Math.max(0, nkGesamt - _gsKosten);
  /* v3006b · Gebaeude-AHK aus dem Kern (DealKpis.gebaeudeAhk, auch Quick-Check und Bot):
     die Nebenkosten verteilen sich jetzt anteilig auf Grundstueck UND Inventar. Bis v3006a
     ging der Inventaranteil der Nebenkosten mit in Gebaeude und Boden (nkGesamt x geb_ant). */
  var _ahkK = (window.DealKpis && DealKpis.gebaeudeAhk)
    ? DealKpis.gebaeudeAhk({ kp: kp, nk: nkGesamt, nkNurImmo: ge_e, gebAntPct: gebAnt * 100, inventar: kuecheVal })   /* v3006c: GrESt nur aufs Grundstueck */
    : { gebKp: gebOhneK, nkGeb: nkGesamt * gebQuoteOhneK, gebAhk: gebOhneK + nkGesamt * gebQuoteOhneK, nkInv: 0, nkQuote: kp > 0 ? nkGesamt / kp : 0 };
  var nkGebAnteil = _ahkK.nkGeb;
  var gebAHK = _ahkK.gebAhk;
  var sanLimit = gebAHK * 0.15;

  var sanIst = v('san');

  /* ═══ v1261 · Die 15 %-Grenze misst OHNE Umsatzsteuer ═══════════════════
     § 6 Abs. 1 Nr. 1a EStG, Wortlaut: Aufwendungen für Instandsetzungs- und
     Modernisierungsmaßnahmen sind anschaffungsnahe Herstellungskosten, wenn
     sie „OHNE DIE UMSATZSTEUER 15 Prozent der Anschaffungskosten des
     Gebäudes übersteigen".

     BIS v1260 verglich DealPilot den eingetragenen Betrag ungeprüft mit der
     Grenze. Ein privater Vermieter trägt dort ein, was auf der
     Handwerkerrechnung steht — brutto. Damit warnte DealPilot bei 15 %
     netto bereits ab 12,6 % tatsächlichem Aufwand, also VIEL zu früh: bei
     einer Grenze von 45.000 € schlug er schon bei 45.001 € brutto an,
     obwohl netto erst 53.550 € brutto die Grenze reißen.

     Aufgefallen beim Excel-Abgleich: immocation rechnet die Grenze × 1,19
     hoch, um Bruttobeträge vergleichbar zu machen — derselbe Gedanke, nur
     andersherum gelöst.

     WAS NICHT umgestellt wird: `san` bleibt als KOSTENPOSITION brutto. Ein
     privater Vermieter zieht keine Vorsteuer; seine Werbungskosten sind der
     Bruttobetrag. Nur die 15 %-PRÜFUNG rechnet netto. Das ist genau die
     Feinheit, die der Gesetzestext meint, und der Grund, warum hier zwei
     verschiedene Zahlen nebeneinander stehen dürfen. */
  var sanIstBrutto = sanIst;
  var _sanUst = g('san_ust') || 'brutto';
  var sanIstNetto = (_sanUst === 'netto') ? sanIst : (sanIst / 1.19);

  st('san_limit_max', fE(sanLimit, 0));
  st('san_limit_actual', fE(sanIstNetto, 0));
  var sanPct = sanLimit > 0 ? (sanIstNetto / sanLimit * 100) : 0;
  State.san15 = { limit: sanLimit, istNetto: sanIstNetto,
    planNetto: (function () { try { return (window.DpSanierungPlan && DpSanierungPlan.fensterNetto) ? (DpSanierungPlan.fensterNetto({ grenze: sanLimit, sanNetto: sanIstNetto, ust: _sanUst }) || 0) : 0; } catch (_spE) { return 0; } })() };   /* v3214 · N137: Erhaltung geplanter Sanierungen im 3-Jahres-Fenster */   /* v3092 · N100: Sonderumlage gegen dieselbe Grenze (sonderumlage.js) */
  /* ═══ v1898 · DIE NUTZUNGSDAUER WIRD AUSGELESEN, NICHT ANGENOMMEN ════════
   * Hier stand „50 Jahre AfA" als feste Zahl in der Status-Pille. tax.js
   * leitet sie aber aus dem AfA-Satz ab (`afa_nutzungsdauer`, tax.js:1127):
   * 2,0 % -> 50 Jahre, 2,5 % -> 40, 3,0 % -> 33, degressiv -> 33 (Wohnbau-
   * Neubau). Bei jedem anderen Satz als 2,0 widersprach der Kasten dem
   * eigenen Steuer-Reiter. Dieselbe Zahl traegt jetzt die Pille, der Absatz
   * darueber (`#san_nd_jahre`) und die Fusszeile darunter. */
  var _sanNd = (function () {
    var _sel = (el('afa_satz') || {}).value || '2.0';
    var _p = (window.Afa && Afa.parseSelectValue)
      ? Afa.parseSelectValue(_sel)
      : { methode: 'linear', satzPct: parseDe(_sel) || 2 };
    /* v3006b · ohne Runden: 3 % sind 33 1/3 Jahre, nicht 33 (tax.js rechnet seit v3006b mit dem Satz) */
    var _s = (_p.methode !== 'linear') ? 3.0 : _p.satzPct;
    if (!(_s > 0)) return '50';
    var _nd = 100 / _s;
    return (Math.abs(_nd - Math.round(_nd)) < 1e-9) ? String(Math.round(_nd))
      : (Math.abs(_nd - 100 / 3) < 1e-9 ? '33⅓' : _nd.toFixed(1).replace('.', ','));
  })();
  var sanStatusEl = el('san_limit_status');
  /* v3355 · Marcel 13.11.2026 freigegeben: die Ampel zählt die geplante Erhaltung in den drei Jahren nach dem Kauf
     mit (sanierung-plan.js, State.san15.planNetto). Bis v3354 stand bei leerem #san „Keine Sanierung“, obwohl der
     Erhaltungsplan darunter 58.000 € im Fenster führte (gemessen am Spot-Objekt Am Quittengarten 12). */
  var _sanPlanN = (State.san15 && State.san15.planNetto > 0) ? State.san15.planNetto : 0;
  var _san15N = sanIstNetto + _sanPlanN, _san15Pct = sanLimit > 0 ? (_san15N / sanLimit * 100) : 0;
  if (sanStatusEl) {
    if (sanIst === 0 && !_sanPlanN) {
      sanStatusEl.innerHTML = '<span class="badge badge-muted">Keine Sanierung</span>';
    } else if (_san15N <= sanLimit) {
      /* v3029-rechnen: unter der Grenze ist Erhaltungsaufwand sofort abziehbar - Herstellungskosten
         im Sinne des § 255 Abs. 2 HGB (Erweiterung, Standardhebung) aber nie. „voll abzugsfaehig" war zu stark. */
      /* v3348 · Sanierung auf Raten: auch nach 3 Jahren rechnet das Finanzamt Maßnahmen eines einheitlichen
         Sanierungsplans zusammen (in der Regel innerhalb von 5 Jahren, BMF-Schreiben vom 18.07.2003 zur Abgrenzung von Anschaffungs-, Herstellungs- und Erhaltungsaufwand) */
      sanStatusEl.innerHTML = '<span class="badge badge-green" title="Erweiterungen und Standardhebungen (§ 255 Abs. 2 HGB) bleiben auch unter der Grenze Herstellungskosten und laufen über die AfA. Achtung, Sanierung auf Raten: Maßnahmen nach einem einheitlichen Plan, in der Regel innerhalb von 5 Jahren, rechnet das Finanzamt auch nach den 3 Jahren zusammen.">✓ Unter Grenze ('+_san15Pct.toFixed(1).replace('.', ',')+' %), Erhaltungsaufwand sofort abziehbar</span>';
    } else {
      sanStatusEl.innerHTML = '<span class="badge badge-red">⚠ Über 15 % ('+_san15Pct.toFixed(1).replace('.', ',')+' %), anschaffungsnahe HK ('+_sanNd+' Jahre AfA)</span>';
    }
  }
  /* Die USt-Zeilen nur zeigen, wenn brutto gerechnet wird — sonst stünde
     dort dreimal dieselbe Zahl. */
  var _ustRow = el('san_ust_row');
  var _brutto = (_sanUst !== 'netto') && sanIst > 0;
  if (_ustRow) _ustRow.style.display = _brutto ? '' : 'none';
  st('san_brutto_val', fE(sanIstBrutto, 0));
  if (_brutto) st('san_ust_val', fE(sanIstBrutto - sanIstNetto, 0));
  /* Die Grenze auch als Bruttobetrag nennen: das ist die Zahl, gegen die ein
     Nutzer seine Rechnungen wirklich hält. */
  st('san_limit_max_brutto', fE(sanLimit * 1.19, 0));

  var hint = el('san_limit_hint');
  if (hint) hint.textContent = 'Max. ' + fE(sanLimit, 0) + ' netto in 3 Jahren'
    + (_sanUst === 'netto' ? '' : ' (= ' + fE(sanLimit * 1.19, 0) + ' brutto)');

  /* ═══ v1898 · DER SATZ, DER DIE 15-%-GRENZE BEANTWORTET ═══════════════════
   *
   * Marcel am 06.10.2026: „Wortlaut 15 Prozent Hinweis, klar wie
   * vorgeschlagen."
   *
   * Der Kasten nennt bisher nur Zahlen (Grenze netto, Grenze brutto, Status).
   * Die Frage dahinter ist aber eine andere: WIE VIEL darf ich verbauen?
   * Genau die beantwortet dieser Satz, in der Sprache des Nutzers.
   *
   * ZWEI DINGE WERDEN AUSGELESEN, NICHT ANGENOMMEN:
   *
   * 1 · DER BETRAG. Es ist die BRUTTO-Grenze (`#san_limit_max_brutto`), weil
   *     „bezahlte Handwerkerrechnungen" brutto sind. Rechnet der Nutzer
   *     ausdruecklich netto (`san_ust = 'netto'`), nennt der Satz die
   *     Netto-Grenze und sagt das auch - sonst stuende dort eine Zahl, die
   *     nicht zu seinen Eingaben passt.
   *
   * 2 · DIE NUTZUNGSDAUER. Nicht „50 Jahre" als feste Zahl - `_sanNd` weiter
   *     oben leitet sie aus dem AfA-Satz ab. Dieselbe Zahl traegt die
   *     Status-Pille und der Absatz darueber.
   *
   * KEINE FACHSPRACHE: „anschaffungsnahe Herstellungskosten" steht weiter im
   * Absatz darueber und in der Pille - dort gehoert der Begriff hin. Im
   * Fliesstext steht, was passiert, nicht wie es heisst. */
  var _ndSpan = el('san_nd_jahre');
  /* `String()`, nicht `fE()`: Jahreszahlen laufen nie durch
     Intl.NumberFormat (CLAUDE.md). Bei 33 und 50 faellt es nicht auf, aber
     die Regel gilt fuer die Stelle, nicht fuer den heutigen Wert. */
  if (_ndSpan) _ndSpan.textContent = String(_sanNd);
  var _sanFuss = el('san_15pct_fuss');
  if (_sanFuss) {
    var _grenzeNetto = (_sanUst === 'netto');
    var _betrag = _grenzeNetto ? sanLimit : (sanLimit * 1.19);
    _sanFuss.innerHTML = '<b>Bis hierhin kannst du sanieren:</b> '
      + fE(_betrag, 0)
      + ' an bezahlten Handwerkerrechnungen'
      + (_grenzeNetto ? ' ohne Umsatzsteuer' : '')
      /* v3029-rechnen: wird die Grenze ueberschritten, sind ALLE Aufwendungen der drei
         Jahre anschaffungsnahe Herstellungskosten (§ 6 Abs. 1 Nr. 1a EStG) - nicht nur
         der Teil darueber. So rechnet tax.js auch. */
      + ' in den ersten drei Jahren nach dem Kauf. Gehst du darüber, darfst du den '
      + '<b>ganzen</b> Betrag nicht mehr sofort absetzen, sondern nur über ' + _sanNd + ' Jahre.';
  }

  // V63.99: Aufschlüsselung der AHK-Berechnung in der Info-Box
  var ahkDetailBlock = el('ahk_detail_block');
  if (ahkDetailBlock) {
    // Detail-Block immer zeigen wenn Sanierung > 0 oder Küche aktiv (Marcel will Transparenz)
    if (sanIst > 0 || kuecheActive) {
      ahkDetailBlock.style.display = '';
      st('ahk_geb_anteil', (gebAnt * 100).toFixed(0) + ' %');
      st('ahk_geb_brutto', fE(gebBruttoMax, 0));
      var labelEl = el('ahk_geb_label');
      if (labelEl) labelEl.textContent = kuecheActive ? 'Gebäude (vor Inventar-Abzug)' : 'Gebäude (' + (gebAnt*100).toFixed(0) + ' % von Kaufpreis)';
      var kuecheRow = el('ahk_kueche_row');
      var gebNettoRow = el('ahk_geb_netto_row');
      if (kuecheActive && kuecheVal > 0) {
        if (kuecheRow) kuecheRow.style.display = '';
        if (gebNettoRow) gebNettoRow.style.display = '';
        st('ahk_kueche_val', '−' + fE(kuecheVal, 0));
        st('ahk_geb_netto', fE(gebOhneK, 0));
      } else {
        if (kuecheRow) kuecheRow.style.display = 'none';
        if (gebNettoRow) gebNettoRow.style.display = 'none';
      }
      st('ahk_nk_anteil', fE(nkGebAnteil, 0) + ' (= ' + ((nkGesamt > 0 ? nkGebAnteil / nkGesamt : gebQuoteOhneK)*100).toFixed(1).replace('.', ',') + ' % der NK'
        + (_gsKosten > 0 ? ' ohne ' + fE(_gsKosten, 0) + ' Grundschuld' : '') + ')');   /* v3006 */
      st('ahk_basis', fE(gebAHK, 0));
      st('ahk_15pct', fE(sanLimit, 0));
    } else {
      ahkDetailBlock.style.display = 'none';
    }
  }

  // V63.99: Werte für tax.js bereitstellen — Küche als separates Wirtschaftsgut
  if (window.State) {
    State._ahk = {
      gebAhk:        gebAHK,
      sanLimit:      sanLimit,
      kuecheVal:     kuecheVal,
      kuecheActive:  kuecheActive,
      gebQuoteOhneK: gebQuoteOhneK,
      nkInv:         _ahkK.nkInv,     /* v3006b: Nebenkosten, die auf das Inventar entfallen */
      nkQuote:       _ahkK.nkQuote,   /* v3006b: Nebenkosten (ohne Grundschuld) je Euro Kaufpreis */
      nkInvQuote:    _ahkK.nkInvQuote /* v3006c: Nebenkosten je Euro Inventar (ohne GrESt) */
    };
  }
  /* ═══ v1313 · Der Erbbau-Abschlag greift VOR jedem Wertvergleich ═══════
     Marcels Vorgabe: „bitte arbeite das in allen bewertungen mit ein."

     Warum genau hier: `svw` ist die Wurzel. Daran haengen der Wertpuffer
     (wp / wp_kpi), der Wert-Anker fuer die Wertsteigerung (wert_basis),
     der Exit-Preis und ueber K.wp_kpi der Deal Score. Wer den Abschlag
     erst weiter unten abzieht, hat oben schon drei Zahlen zu hoch
     gerechnet - und der Score merkt es nie.

     Kein Bewertungspartner nimmt das Erbbaurecht entgegen (gemessen gegen
     GeoMap, 400 Unrecognized field fuer jede Schreibweise). Was im
     Verkehrswert-Feld steht, ist deshalb im Regelfall Volleigentum, auch
     wenn oben „Erbpacht" angekreuzt ist.

     Wer ein echtes Erbbaurechts-Gutachten eingetragen hat, setzt den
     Schalter „Wert ist bereits der Erbbaurechtswert" - dann bleibt svw
     unangetastet. Ohne den Schalter waere die Kuerzung doppelt. */
  var _erbAbzug = 0;
  try {
    if (window.DealPilotErbbau) {
      var _erbErg = DealPilotErbbau.rechnen();
      var _schonErb = (document.getElementById('erb_wert_ist_erb') || {}).checked;
      if (_erbErg && _erbErg.ok && !_schonErb && _erbErg.abschlag > 0) _erbAbzug = _erbErg.abschlag;
    }
  } catch (_e) {}
  st('erb_abzug_wert', _erbAbzug > 0 ? '-' + fE(_erbAbzug) + (_erbErg && _erbErg.ok ? ' · ' + _erbErg.abschlagPct.toFixed(1).replace('.', ',') + ' %' : '') : '–');
  (function () { var _z = el('erb-abzug-zeile'); if (_z) _z.style.display = (_erbAbzug > 0) ? 'flex' : 'none'; })();
  var svw=v('svwert');
  if (_erbAbzug > 0 && svw > 0) svw = Math.max(0, svw - _erbAbzug);
  /* ══ v2996 · DIE HERKUNFT DES WERTS ENTSCHEIDET, WAS ER IST ══════════════
     Gegenpruefung 27.10.2026: das Feld hiess „Verkehrswert (§ 194 BauGB)" und
     wurde so gedruckt, als Wert-Anker VOR dem Marktbericht und als LTV-Basis
     genommen - auch wenn darin eine Marktpreisindikation aus Angeboten ohne
     Abschlag stand (Parkstr. 9: 487.000 €). Ein Verkehrswert entsteht nur
     durch eine Wertermittlung (Gutachten); Banken rechnen den LTV auf ihren
     Marktwert, nicht auf eine Schaetzung.
       gutachten    Verkehrswert (§ 194 BauGB, Gutachten)  Anker 1, LTV-Basis
       bank         Marktwert laut Bankbewertung           Anker 1, LTV-Basis
       marktbericht Wert aus dem DealPilot-Marktbericht    nach dem Bericht-Anker
       indikation   Marktpreisindikation (Angebote)        kein Wertpuffer, keine LTV-Basis
       eigene       Marktwert (eigene Schaetzung)          keine LTV-Basis
     Ohne Auswahl: der Vermerk der Uebernahme (dealpilot-mb.js), sonst „eigene". */
  var _svwHerkExpl = false;   /* v4900 · Marcel 25.11.2026: eine Wertangabe ohne Herkunft ist nie maßgebend, sie steht nur daneben */
  var _svwHerk = (function () {
    if (!(svw > 0)) return null;
    var s = el('svw_herkunft'); if (s && s.value) { _svwHerkExpl = true; return s.value; }
    try { var h = window._dpSvHerkunftMb ? window._dpSvHerkunftMb() : null; if (h) { _svwHerkExpl = true; return h.amtlich ? 'marktbericht' : 'indikation'; } } catch (e) {}
    return 'eigene';
  })();
  var _SVW_LABEL = { gutachten: 'Verkehrswert (§ 194 BauGB, Gutachten)', bank: 'Marktwert laut Bankbewertung',
    marktbericht: 'Wert aus dem DealPilot-Marktbericht (indikativ)', indikation: 'Marktpreisindikation aus Angebotspreisen', eigene: 'Marktwert (eigene Schätzung)' };
  State.svw_herkunft = _svwHerk;
  State.svw_ohne_herkunft = svw > 0 && !_svwHerkExpl;
  State.svw_label = _svwHerk ? _SVW_LABEL[_svwHerk] || _SVW_LABEL.eigene : null;
  var _svwBelastbar = _svwHerk === 'gutachten' || _svwHerk === 'bank';
  var wp=(svw>0 && _svwHerk !== 'indikation' && _svwHerkExpl)?svw-kp:0;   /* v4900 */
  var wpBox=el('wert-puffer');if(wpBox)wpBox.style.display=wp>0?'flex':'none';
  st('wert-puffer-val',wp>0?fE(wp,0,true):'');
  // V63.65: Startwert für Wertsteigerung — Reihenfolge:
  //   1. Verkehrswert (svw, §194 BauGB) wenn > 0
  //   2. Bankbewertung (bankval) wenn > Kaufpreis
  //   3. Kaufpreis (kp) als Fallback
  /* v3003a · Die Bankbewertung ist keine eigene Quelle mehr: sie steht als Herkunft „bank“ an
     svwert (wertangabe.js uebertraegt bankval beim Laden). bankval bleibt gespeichert, rechnet aber nicht mehr. */
  var _bankval = 0;
  /* v1313: die Bankbewertung ist genauso ein Volleigentumswert - die Bank
     bewertet nach BelWertV und setzt beim Erbbaurecht ihren eigenen
     Abschlag, aber was hier eingetippt wird, ist der Wert VOR Abschlag. */
  if (_erbAbzug > 0 && _bankval > 0) _bankval = Math.max(0, _bankval - _erbAbzug);
  /* v2945 · Marcel 25.10.2026 zum Ausgangswert: „je nach dem was er hat."
     Neue zweite Stufe: der FUEHRENDE Wert des letzten Marktberichts (Ertrags-,
     Sach- oder Vergleichswert, wie dort gewaehlt) - aber nur, wenn er nicht
     vorlaeufig ist (Sachwert ohne Sachwertfaktor rechnet halb, CLAUDE.md).
     Nie die Marktpreisindikation: die kommt aus Angebotspreisen.
     Reihenfolge: Verkehrswert > Marktbericht (fuehrend) > Bankbewertung (> KP) > Kaufpreis.
     Der Bericht wird asynchron geladen (DpWertZielbild.laden); wert-zielbild.js
     ruft calc() nach dem Laden erneut, wenn sich der Anker dadurch aendert. */
  var _mbAnker = null;
  try {
    /* _wertDaten statt daten(): daten() zieht das Zielbild (DpPotenzial) mit - hier nur der Bericht, ohne Rueckweg in calc() */
    var _wzB = window.DpWertZielbild && window.DpWertZielbild.bericht ? window.DpWertZielbild.bericht() : null;
    var _wzW = _wzB && window.DpWertZielbild._wertDaten ? window.DpWertZielbild._wertDaten(_wzB) : null;
    /* v4300 · Marcel 24.11.2026: „vom vorhandenen tatsächlichen Wert ausgehen … das Verfahren, was maßgebend ist … oder
       halt die Marktpreisindikation mit oder ohne den Abschlägen, jeweils was wir gewählt haben“. Einstellung dp_wert_anker
       (Einstellungen › Standardwerte, über vorgaben-sync am Konto): massgebend (Vorgabe) | mpi_mit | mpi_ohne.
       Gemessen Demostraße 5 (Staging, Bericht 24.11.2026): führend „vergleichswert“ ohne amtlichen Vergleichswert
       (Stufe M, der Angebotswert nach Abschlag FÜHRT, 130.000 €) - _wzW.vergleichswert ist dann null, der Anker fiel
       still auf das Formularfeld svwert (111.000 €, eine alte Übernahme des VORLÄUFIGEN Ertragswerts). */
    var _ankWahl = 'massgebend';
    try { var _aw = localStorage.getItem('dp_wert_anker'); if (_aw === 'mpi_mit' || _aw === 'mpi_ohne') _ankWahl = _aw; } catch (_e2) {}
    var _mpiM = _wzW && _wzW.marktpreisindikation ? _wzW.marktpreisindikation.mitte : null;
    var _mpiO = _wzW && _wzW.ohne_abschlag ? _wzW.ohne_abschlag.mitte : null;
    /* v4580b · Marcel 24.11.2026: „Nee, der Aufteilerwert steht nur daneben.“ Bei aufgeteilten Häusern rechnet der Anker mit dem Wert
       des Hauses als Ganzes (führendes Verfahren des Berichts). Der Vergleichswert je Wohnung (wert-zielbild.js mitAufteilung) ist eine
       zusätzliche Angabe „Wert nach Aufteilung“ und rechnet nicht mit. v4580/a hatte ihn kurz als Anker (1.0.185). */
    /* v5320e3 · Spiegel statt zweiter Rechnung: hat der Bericht das Erbbaurecht am fuehrenden Verfahren bzw. an der
       Indikation selbst gerechnet (§ 50 ImmoWertV, Bodenwert mit Umrechnungskoeffizient), gilt SEIN Wert. Der Abschlag aus
       dem Formular (erbbau-ui.js, Bodenwert ohne Umrechnung) lag bei Habighorst 17 um 463 EUR daneben. */
    var _erbB = (_wzW && _wzW.erbbaurecht) || null;
    var _erbAbzugFuer = function (basis, vollwert) {
      if (_erbAbzug > 0 && _erbB) {
        var w = basis === 'mpi' ? _erbB.mpi : (_erbB.basis === basis ? _erbB.wert : null);
        if (w > 0 && vollwert > 0) return Math.max(0, vollwert - w);
      }
      return _erbAbzug;
    };
    if (_wzW && _ankWahl === 'massgebend' && _wzW.fuehrend) {
      var _fv = _wzW[_wzW.fuehrend];
      if (_fv && _fv.wert > 0 && !_fv.vorlaeufig) _mbAnker = { wert: Math.max(0, _fv.wert - _erbAbzugFuer(_wzW.fuehrend, _fv.wert)), art: _wzW.fuehrend, vor_bog: !!_fv.vor_bog, datum: _wzW.wert_stichtag || _wzW.bericht_datum, erstellt: _wzW.bericht_datum, stichtag_eigen: !!_wzW.wert_stichtag };
      /* Stufe M: führt der Vergleichswert ohne amtliche Basis, IST er die Marktpreisindikation nach Abschlag */
      else if (_wzW.fuehrend === 'vergleichswert' && !_wzW.vergleichswert && _mpiM > 0) _mbAnker = { wert: Math.max(0, _mpiM - _erbAbzugFuer('mpi', _mpiM)), art: 'vergleichswert_m', datum: _wzW.wert_stichtag || _wzW.bericht_datum, erstellt: _wzW.bericht_datum, stichtag_eigen: !!_wzW.wert_stichtag };
    }
    /* v4900 · ohne gerechnetes Verfahren gilt die Marktpreisindikation aus Angeboten (gekennzeichnet, kein Verkehrswert), auch wenn der Bericht keinen Abschlag ausweist */
    if (_wzW && !_mbAnker && _ankWahl !== 'mpi_ohne' && _mpiM > 0) _mbAnker = { wert: Math.max(0, _mpiM - _erbAbzugFuer('mpi', _mpiM)), art: _wzW.ohne_abschlag || _ankWahl === 'mpi_mit' ? 'mpi_mit' : 'mpi_ohne', datum: _wzW.wert_stichtag || _wzW.bericht_datum, erstellt: _wzW.bericht_datum, stichtag_eigen: !!_wzW.wert_stichtag };
    if (_wzW && !_mbAnker && _ankWahl === 'mpi_ohne' && (_mpiO > 0 || _mpiM > 0)) _mbAnker = { wert: Math.max(0, (_mpiO > 0 ? _mpiO : _mpiM) - _erbAbzug), art: _mpiO > 0 ? 'mpi_ohne' : 'mpi_mit', datum: _wzW.wert_stichtag || _wzW.bericht_datum, erstellt: _wzW.bericht_datum, stichtag_eigen: !!_wzW.wert_stichtag };
  } catch (_e) { _mbAnker = null; }
  State.wert_anker_wahl = _ankWahl || 'massgebend';
  var wert_basis, _wbQuelle;
  /* v2996 · Gutachten/Bank > fuehrendes Verfahren des Berichts > uebrige Angabe > Bank > Kaufpreis */
  if (svw > 0 && _svwBelastbar) {
    wert_basis = svw; _wbQuelle = 'verkehrswert';
  } else if (_mbAnker && _mbAnker.wert > 0) {
    wert_basis = _mbAnker.wert; _wbQuelle = 'marktbericht';
  } else if (svw > 0 && _svwHerkExpl && _svwHerk !== 'indikation') {
    wert_basis = svw; _wbQuelle = 'verkehrswert';
  } else if (_bankval > kp) {
    wert_basis = _bankval; _wbQuelle = 'bankbewertung';
  } else {
    wert_basis = kp; _wbQuelle = 'kaufpreis';
  }
  State.wert_basis = wert_basis;
  State.wert_basis_quelle = _wbQuelle;
  /* marktvergleich-1 · Marcel 07.12.2026: „x % unter Marktwert“ misst den Kaufpreis am Verkehrswert des Objekts. Verkehrswert =
     Wertangabe aus Gutachten oder Bankbewertung, sonst das maßgebende gerechnete Verfahren des Marktberichts (Stufe 3, nicht
     vorläufig). Nie die Marktpreisindikation aus Angeboten und nie eine eigene Schätzung: dann null, und die Anzeige spricht vom
     Durchschnitt der Gegend. Gelesen von QcHeuristik.vergleichAussage (pilot-analyse-v4.js). */
  State.verkehrswert_vergleich = (svw > 0 && _svwBelastbar) ? { wert: svw, art: _svwHerk }
    : (_mbAnker && _mbAnker.wert > 0 && /^(ertragswert|sachwert|vergleichswert)$/.test(_mbAnker.art || '')) ? { wert: _mbAnker.wert, art: 'indikativ' } : null;
  /* v4300 · Anker mit Jahr: der Bericht bewertet zu SEINEM Stichtag. Weiter unten (nach wstg) wird auf den Beginn der
     Projektion zurueckgerechnet, damit wert_y im Berichtsjahr den Berichtswert trifft. */
  State.wert_anker = (_wbQuelle === 'marktbericht' && _mbAnker) ? { wert: _mbAnker.wert, art: _mbAnker.art, vor_bog: !!_mbAnker.vor_bog, datum: _mbAnker.datum || null,
    erstellt: _mbAnker.erstellt || null, stichtag_eigen: !!_mbAnker.stichtag_eigen,   /* v4390 · datum = Wertermittlungsstichtag, erstellt = Berichtsdatum */
    jahr: (function () { var d = _mbAnker.datum ? new Date(_mbAnker.datum) : null; return d && !isNaN(d) ? d.getFullYear() : null; })(),
    monat: (function () { var d = _mbAnker.datum ? new Date(_mbAnker.datum) : null; return d && !isNaN(d) ? d.getMonth() + 1 : null; })() } : null;
  State.wert_basis_text = _wbQuelle === 'verkehrswert' ? (State.svw_label || 'Wertangabe') + ' (Reiter Objekt)'
    : _wbQuelle === 'marktbericht' ? ({ ertragswert: 'Ertragswert', sachwert: 'Sachwert', vergleichswert: 'Vergleichswert', vergleichswert_m: 'Marktpreisindikation nach Abschlag (aus Angebotspreisen, kein Verkehrswert)', /* v5270f4 */ mpi_mit: 'Marktpreisindikation nach Abschlag (aus Angebotspreisen, kein Verkehrswert)', mpi_ohne: 'Marktpreisindikation (aus Angebotspreisen, kein Verkehrswert)' }[_mbAnker.art] || 'Wert') + (_mbAnker.vor_bog ? ' vor besonderen objektspezifischen Grundstücksmerkmalen' : '') + ' aus dem Marktbericht'
    : _wbQuelle === 'bankbewertung' ? 'Bankbewertung' : 'Kaufpreis';
  /* v4900 · Hinweise am Wertanker: Wertangabe ohne Herkunft, und kein gerechneter Verkehrswert */
  try { (function () {
    var sel = el('svw_herkunft'), f = sel && sel.closest ? sel.closest('.f') : null; if (!f) return;
    var h = document.getElementById('wa-anker-hinweis');
    /* v5160v1n · Hat der Nutzer einen gerechneten Verfahrenswert des Berichts (Ertrags-, Sach- oder amtlicher Vergleichswert)
       als Verkehrswert übernommen, ist ein Verkehrswert gerechnet, auch wenn der Bericht ein anderes Verfahren führend nennt
       (Video M04/M30: Ertragswert 218.000 € übernommen, daneben „Kein Verkehrswert gerechnet“). */
    var _svwAusVerfahren = svw > 0 && _svwHerk === 'marktbericht' && !!_wzW && ['ertragswert', 'sachwert', 'vergleichswert'].some(function (k) { var x = _wzW[k]; return x && x.wert > 0 && !x.vorlaeufig && Math.abs(x.wert - svw) < 1; });
    var ohneVerfahren = !(_mbAnker && /^(ertragswert|sachwert|vergleichswert)$/.test(_mbAnker.art)) && !(svw > 0 && _svwBelastbar) && !_svwAusVerfahren;
    var t = [];
    if (State.svw_ohne_herkunft) t.push('Der Wert im Feld hat keine Herkunft und rechnet nicht mit. Bitte Herkunft angeben.');
    if (ohneVerfahren) t.push(_mbAnker ? 'Kein Verkehrswert gerechnet, maßgebend ist die Marktpreisindikation aus Angebotspreisen.' : 'Kein Verkehrswert gerechnet.');
    if (!t.length) { if (h) h.remove(); return; }
    if (!h) { h = document.createElement('div'); h.id = 'wa-anker-hinweis'; h.className = 'cf-hint'; h.style.marginTop = '4px'; f.appendChild(h); }
    /* v5810b · Testreihe A 03.12.2026 (Düsseldorf, Bodenrichtwert verworfen): nach einem Stufe-3-Abruf ohne Verfahren riet der
       Hinweis, Stufe 3 abzurufen. Liegt Stufe 3 schon vor, fehlt eine Angabe, meist der Bodenrichtwert; der Bericht nennt den Grund. */
    var _s3da = !!(_wzB && String(_wzB.wert_stufe || '') === '3');
    h.textContent = t.join(' ') + (ohneVerfahren ? (_s3da
      ? ' Der Marktbericht Stufe 3 konnte keinen Ertrags- oder Sachwert rechnen, meist fehlt der Bodenrichtwert oder die Grundstücksfläche. Den Grund nennt der Bericht. Fehlende Angabe unten eintragen und Stufe 3 neu abrufen. '
      : ' Für Ertrags- oder Sachwert den Marktbericht auf Stufe 3 abrufen, bei gemischter Nutzung als Objektart Mehrfamilienhaus bzw. Wohn- und Geschäftshaus wählen. ') : ' ');
    /* v5610j · Marcel 01.12.2026: „den Marktbericht-Tab gibt es nicht mehr, abgerufen wird ausschließlich über Reiter Objekt, Stufe 3“ */
    if (ohneVerfahren && typeof window.dpMbAbrufZeigen === 'function') { var b = document.createElement('button'); b.type = 'button'; b.className = 'btn btn-outline'; b.style.cssText = 'margin-left:6px;padding:2px 8px;font-size:11.5px'; b.textContent = 'Stufe 3 abrufen'; b.onclick = function () { try { localStorage.setItem('dp_mb_stufe', '3'); } catch (e) {} window.dpMbAbrufZeigen(); }; h.appendChild(b); }
  })(); } catch (_eWh) {}
  /* v6610a flurstueck-1 · Gemessen headless 08.12.2026: bei jedem Haus stand „Bodenwert 0 €“ - der Miteigentumsanteil
     ist nur bei Wohnungseigentum ein Feld, ohne ihn rechnete die Zeile × 0. Ein Haus ist ganz Eigentum (100 %);
     eine Wohnung OHNE Anteil bleibt bei 0 wie im Marktbericht („ETW ohne MEA kein Bodenwert“). */
  var _meaPct=v('mea')>0?v('mea'):((el('objart')&&el('objart').value==='ETW')?0:100);
  var gs_a=v('gsfl')*(_meaPct/100);
  st('gs_ant',gs_a.toLocaleString('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2})+' m²');  /* v3023: stand „58.60 m²" */
  /* v6610 flurstueck-1 · Das Hinterland (Block Bauteile & Grundstück) stand im Marktbericht im Bodenwert, hier
     nicht: 950 m² × 90 € zeigte 42.750 € statt (85.500 + 828 × 5) × 50 % = 44.820 €. Nur mit beiden Angaben. */
  var _hlQm=v('hinterland_qm'),_hlEur=v('hinterland_eur_qm'),_hlBw=(_hlQm>0&&_hlEur>0)?_hlQm*_hlEur*(_meaPct/100):0;
  st('bodenwert',fE(gs_a*v('brw')+_hlBw)+(_hlBw>0?' (inkl. Hinterland '+fE(_hlBw)+')':''));
  var nkm=v('nkm'),ze=v('ze'),uf=v('umlagef');
  var wm_m=nkm+ze+uf,wm_j=wm_m*12,nkm_j=(nkm+ze)*12;
  /* ══ v2484 · EINE WARMMIETE ══════════════════════════════════════════
     Marcel 20.10.2026: „Das muss eindeutig sein." Gemessen Westerfeldstr. 140:
     Bank-PDF 41.147 € (wm_j = NKM + Zusatzeinnahmen + Umlagen der Mieter),
     Investment-PDF 39.756 € (NKM + Zusatzeinnahmen + umlagefaehige KOSTEN des
     Vermieters, 336 €). Zwei Definitionen, zwei Zahlen.
     Festgelegt: WARMMIETE = Nettokaltmiete + Nebenkostenvorauszahlungen der
     Mieter (Feld umlagef). Zusatzeinnahmen (Stellplatz, Garage, Feld ze) sind
     keine Miete der Wohnung und stehen GETRENNT. warm_j ist die Anzeigezahl
     fuer App und beide PDFs; wm_j bleibt als interne Summe (Steuerverlauf
     tax.js, Projektion) unveraendert - dort zaehlen die Zusatzeinnahmen mit. */
  var warm_m=nkm+uf,warm_j=warm_m*12;
  /* v3023: Cent nur, wenn es welche gibt - daneben stand „43.920 €" und „43.920,00 €" */ var _ct=function(x){return Math.abs(x-Math.round(x))<0.005?0:2;}; /* v3671 · Marcel 17.11.2026 („ja los“): die Anzeige im Reiter Miete zaehlt die zusaetzlichen Einnahmen mit und sagt es in der
     Beschriftung (#wm_m_lbl/#wm_j_lbl, Aufschluesselung #wm_teile). Die Warmmiete der PDFs bleibt warm_j (v2484, ohne ze). */
  st('wm_m',fE(wm_m,_ct(wm_m)));st('wm_j',fE(wm_j,_ct(wm_j)));st('nkm_j_out',fE(nkm_j));
  try { var _wt=el('wm_teile'); if(_wt) _wt.textContent = ze>0 ? 'Kaltmiete '+fE(nkm,_ct(nkm))+' + zusätzliche Einnahmen '+fE(ze,_ct(ze))+' + Umlagen '+fE(uf,_ct(uf))+'. Ohne zusätzliche Einnahmen: '+fE(warm_m,_ct(warm_m))+' im Monat.' : ''; } catch(_e){}
  // V227: AfA mit linear ODER degressiv ODER degressiv-mit-Wechsel, optional + § 7b
  var afaSelVal = (el('afa_satz') || {}).value || '2.0';
  var afaParsed = (window.Afa && Afa.parseSelectValue) ? Afa.parseSelectValue(afaSelVal) : { methode: 'linear', satzPct: parseDe(afaSelVal) || 2 };
  // Backward-Compat: afa_r ist der Erst-Jahres-Prozentsatz für UI-Texte
  var afa_r = afaParsed.satzPct;

  // V63.99 + V227: Bemessungsgrundlage (Gebäude-AHK) wie gehabt
  // V113: Küche läuft per UI-Sync ins Möblierung-Feld → afa_kueche bleibt 0
  var afa_geb_basis;
  var afa_kueche = 0;
  /* v1878 · Steuerfehler (a): ohne aktive Kueche stand hier kp × geb_ant — OHNE die anteiligen
     Erwerbsnebenkosten. Die gehoeren zu den Anschaffungskosten (§ 255 Abs. 1 HGB), und gebAHK
     (oben, V292.6.1) fuehrt sie bereits: Gebaeude ohne Kueche + NK × Gebaeudequote. Gemessen an
     der Parkstr. 9: 423.618 × 2,5 % = 10.590 statt 457.527 × 2,5 % = 11.438 EUR im Jahr. */
  if (typeof gebAHK === 'number' && isFinite(gebAHK) && gebAHK > 0) {
    afa_geb_basis = gebAHK;
  } else if (window.State && State._ahk && State._ahk.kuecheActive && State._ahk.kuecheVal > 0) {
    afa_geb_basis = State._ahk.gebAhk;
  } else {
    afa_geb_basis = kp * (v('geb_ant') / 100);
  }
  /* v813-3a: bei Ueberfuehrung haengt die AfA an der neuen Bemessungsgrundlage = Verkehrswert,
     nicht am alten Kaufpreis. Skalierung erhaelt Kuechen-/NK-Proportionalitaet. */
  try {
    /* v2984 · Nur fuer Ueberfuehrungen VOR v2984. Seit v2984 traegt das
       Gesellschaftsobjekt eigene Anschaffungskosten (kp = Ansatz, Nebenkosten
       der Ueberfuehrung, Gebaeudeanteil zum Stichtag) — dann ist gebAHK schon
       richtig und wird nicht noch einmal skaliert. Alte Objekte rechnen wie
       bisher weiter (nicht still umgeschrieben), mandanten.js zeigt dort
       „bitte ergänzen". */
    var _udNeu = false;
    try { var _udO = JSON.parse(g('ueberf_daten') || 'null'); _udNeu = !!(_udO && _udO.v >= 2984 && _udO.fuer === 'gesellschaft'); } catch (_e2) {}
    if (g('obj_herkunft') === 'ueberfuehrung' && !_udNeu) {
      var _vwUe = v('verkehrswert_ueberf');
      if (_vwUe > 0) {
        if (kp > 0) afa_geb_basis = afa_geb_basis * (_vwUe / kp);
        else afa_geb_basis = _vwUe * (v('geb_ant') / 100 || 0.80);
      }
    }
  } catch (_e) {}

  // V227: § 7b Eligibility prüfen
  /* v3198 · AfA-Grundlage fuer den Stempel am Objekt (Portfolio-Export: Buchwert je Objekt) - dieselbe Zahl wie im Reiter Steuer */
  if (window.State) State._afaStempel = { geb: afa_geb_basis, satz: afa_r, methode: afaParsed.methode };
  var sonder7bGueltig = (typeof window.afaSonder7bIsValid === 'function') ? window.afaSonder7bIsValid() : false;
  /* v3687 · Pruefbericht 18.11.2026 T23/P-17, Marcel „ja“: ueber der Baukostenobergrenze (§ 7b Abs. 2
     Satz 2 Nr. 2 EStG, 5.200 EUR/m2) entfaellt die Sonder-AfA GANZ. Bis v3686 zeigte die App das nur an
     und rechnete weiter (v1260: Entscheidung beim Nutzer). Jetzt rechnet sie ohne Sonder-AfA, ausser der
     Nutzer bestaetigt ausdruecklich, dass die massgeblichen Baukosten abweichen (Herstellungskosten statt
     Kaufpreis, nur der Wohnteil) - Feld afa_sonder7b_bk_abw. Die 4.000-EUR-Bemessungsgrenze (V227.1,
     sonder7bBasis) bleibt unberuehrt. */
  var sonder7bBaukostenSperre = false;
  try {
    if (sonder7bGueltig && window.Afa && Afa.sonder7bBaukosten) {
      var _bk7b = Afa.sonder7bBaukosten(afa_geb_basis, v('wfl'));
      var _bkAbw = !!(document.getElementById('afa_sonder7b_bk_abw') || {}).checked;
      if (_bk7b && _bk7b.pruefbar && !_bk7b.ok && !_bkAbw) { sonder7bGueltig = false; sonder7bBaukostenSperre = true; }
    }
  } catch (_e7b) {}
  if (window.State) State._sonder7bBaukostenSperre = sonder7bBaukostenSperre;
  var sonder7bBasis = 0;
  if (sonder7bGueltig && window.Afa && Afa.sonder7bBasis) {
    sonder7bBasis = Afa.sonder7bBasis(afa_geb_basis, v('wfl'));
  }

  // V227: Engine aufrufen — liefert ein Array über 50 Jahre
  var afaResult;
  if (window.Afa && Afa.computeSeries) {
    afaResult = Afa.computeSeries({
      methode: afaParsed.methode,
      satzPct: afaParsed.satzPct,
      ahk: afa_geb_basis,
      jahre: 50,
      sonder7bAktiv: sonder7bGueltig,
      sonder7bBasis: sonder7bBasis,
      linearFallback: 3.0
    });
  } else {
    // Fallback wenn Engine nicht geladen ist (sollte nicht passieren)
    var fallbackArr = [];
    for (var _i = 0; _i < 50; _i++) fallbackArr.push(afa_geb_basis * (afa_r / 100));
    afaResult = { series: fallbackArr, normal: fallbackArr, sonder: fallbackArr.map(function () { return 0; }), wechselJahr: null };
  }

  // Jahr-1-AfA für Anzeige
  var afa_geb = afaResult.normal[0] || 0;
  var afa_geb_sonder = afaResult.sonder[0] || 0;
  var afa = afa_geb + afa_kueche + afa_geb_sonder;
  /* v1878 · Steuerfehler (b): die Cashflow-Projektion rechnete 50 Jahre mit dieser Jahr-1-AfA —
     § 7b lief ewig statt vier Jahre, die degressive AfA fiel nie. Jetzt je Jahr aus der Reihe
     (Normal + § 7b, Jahr 1 monatsanteilig), die Kueche zehn Jahre. tax.js las die Reihe schon. */
  var _afaJahr = function (y) {
    var s = (window.State && State._afaSeries) || null;
    var g = (s && s.length) ? ((y - 1) < s.length ? (s[y - 1] || 0) : 0) : (afa_geb + afa_geb_sonder);
    return g + ((y <= 10) ? afa_kueche : 0);
  };

  // Anzeige
  var anzeige = fE(afa, 2);
  var methodHint = '';
  if (afaParsed.methode === 'degressiv' || afaParsed.methode === 'degressiv_wechsel') {
    methodHint = ' (degressiv, Jahr 1)';
  }
  if (afa_geb_sonder > 0) {
    anzeige += ' (Normal ' + fE(afa_geb, 0) + ' + § 7b ' + fE(afa_geb_sonder, 0) + ')';
  } else if (afa_kueche > 0) {
    anzeige += ' (Gebäude: ' + fE(afa_geb, 0) + ' + Küche 10J: ' + fE(afa_kueche, 0) + ')';
  } else if (methodHint) {
    anzeige += methodHint;
  }
  st('afa_kalk', anzeige);

  // V227: State befüllen — alle relevanten AfA-Daten
  if (window.State) {
    State._afaBreakdown = {
      gebaeude: afa_geb,
      kueche: afa_kueche,
      sonder7b: afa_geb_sonder,
      gesamt: afa
    };
    State._afaSeries = afaResult.series;          // Gesamt-Reihe (Normal + § 7b)
    State._afaSeriesNormal = afaResult.normal;    // Nur Normal-AfA
    State._afaSeriesSonder = afaResult.sonder;

    // V268-05: AfA Erstjahr monatsanteilig (§7 Abs.1 EStG)
    // WU führend, kaufdat fallback (via DealPilotAnteilig.getRelevantDate)
    try {
      if (window.DealPilotAnteilig) {
        var _v268_rd = DealPilotAnteilig.getRelevantDate();
        /* v5740 · Funktionscheck 02.12. Punkt 30: Faktor und Datum blieben vom vorigen Lauf (oder vorigen Objekt) stehen,
           wenn das neue Erstjahr voll ist oder kein Datum hat. Jetzt erst zurücksetzen, unten ggf. neu setzen. */
        State._afa_year1_factor = 1;
        State._afa_year1_relDate = _v268_rd || null;
        if (_v268_rd) {
          var _v268_y1 = parseInt(_v268_rd.split('-')[0], 10);
          var _v268_mf = DealPilotAnteilig.startFactorMonths(_v268_rd, _v268_y1);
          if (_v268_mf < 1 && _v268_mf > 0) {
            /* v2891 · DIE REIHE WIRD MIT DEM TEILJAHR GERECHNET, NICHT HINTERHER
               GEKUERZT. Bis v2890 stand hier normal[0] × Monatsanteil auf der
               fertigen Reihe: degressiv fiel Jahr 2 zu niedrig aus (vom vollen
               Jahr-1-Restwert), linear fehlte der gekuerzte Teil am Ende. Jetzt
               rechnet die Engine selbst mit `ersterAnteil` (51 Jahre, damit der
               Nachholbetrag bei 2 % noch in der Reihe steht).
               v1878 bleibt: die Sonder-AfA § 7b kennt keine Zeitanteiligkeit -
               im Anschaffungsjahr voll (Kauf 01.10., Basis 400.000: 20.000). */
            var _v268_teil = (window.Afa && Afa.computeSeries) ? Afa.computeSeries({
              methode: afaParsed.methode,
              satzPct: afaParsed.satzPct,
              ahk: afa_geb_basis,
              jahre: 51,
              sonder7bAktiv: sonder7bGueltig,
              sonder7bBasis: sonder7bBasis,
              linearFallback: 3.0,
              ersterAnteil: _v268_mf
            }) : null;
            if (_v268_teil) {
              State._afaSeries = _v268_teil.series;
              State._afaSeriesNormal = _v268_teil.normal;
              State._afaSeriesSonder = _v268_teil.sonder;
              State._afaWechselJahrTeil = _v268_teil.wechselJahr;
            } else if (State._afaSeriesNormal && State._afaSeriesNormal.length > 0) {
              State._afaSeriesNormal[0] = Math.round(State._afaSeriesNormal[0] * _v268_mf);
              State._afaSeries[0] = (State._afaSeriesNormal[0] || 0) + ((State._afaSeriesSonder && State._afaSeriesSonder[0]) || 0);
            }
            State._afa_year1_factor = _v268_mf;
            State._afa_year1_relDate = _v268_rd;
          }
        }
      }
    } catch(_v268_e) {
      console.warn('[V268-05] AfA Erstjahr-Anteil:', _v268_e.message);
    }    // Nur § 7b
    State._afaWechselJahr = afaResult.wechselJahr;
    State._afaMethode = afaParsed.methode;
  }

  // § 7b UI-Display updaten
  if (typeof window.afaSonder7bUpdateDisplay === 'function') {
    window.afaSonder7bUpdateDisplay({
      basis: sonder7bBasis,
      jaehrlich: sonder7bGueltig ? (sonder7bBasis * 0.05) : 0,
      gueltig: sonder7bGueltig,
      /* v1260: die Baukostenobergrenze gegen die eigenen Zahlen halten.
         Bewusst mit afa_geb_basis und NICHT mit dem Kaufpreis: § 7b stellt
         auf die Anschaffungs-/Herstellungskosten des GEBÄUDES ab, der
         Grundstücksanteil zählt nicht mit. Wer hier kp/wfl rechnete, würde
         bei jedem Objekt mit teurem Grundstück falschen Alarm auslösen. */
      baukosten: (window.Afa && Afa.sonder7bBaukosten)
        ? Afa.sonder7bBaukosten(afa_geb_basis, v('wfl')) : null
    });
  }
  // Neubau-Banner prüfen
  if (typeof window.afaCheckNeubauHint === 'function') window.afaCheckNeubauHint();
  // Vorschau-Tabelle aktualisieren
  if (typeof window.afaUpdatePreview === 'function') window.afaUpdatePreview();
  // BWK: Entweder detailliert ODER als % der NKM
  var bwkMode = window._bwkMode || 'detail';
  var ul, nul, bwk;
  if (bwkMode === 'percent') {
    var pctSubMode = window._bwkPctMode || 'nkm';
    if (pctSubMode === 'kp') {
      // BWK als % vom Kaufpreis
      var kpPct = v('bwk_kp_pct') / 100 || 0;
      bwk = kp * kpPct;
      // Aufteilung 50/50 bei KP-Modus (nur für Anzeige, da BWK-Gesamt zählt)
      ul = bwk * 0.5;
      nul = bwk * 0.5;
      st('bwk_pct_nkm', fE(nkm * 12));
      st('bwk_pct_ul', fE(ul) + ' (geschätzt 50%)');
      st('bwk_pct_nul', fE(nul) + ' (geschätzt 50%)');
      st('bwk_pct_total', fE(bwk));
      st('bwk_total_pct', fP(kpPct * 100, 2) + ' vom KP');
    } else {
      var ulPct = v('bwk_ul_pct') / 100 || 0;
      var nulPct = v('bwk_nul_pct') / 100 || 0;
      ul = (nkm * 12) * ulPct;
      nul = (nkm * 12) * nulPct;
      bwk = ul + nul;
      st('bwk_pct_nkm', fE(nkm * 12));
      st('bwk_pct_ul', fE(ul));
      st('bwk_pct_nul', fE(nul));
      st('bwk_pct_total', fE(bwk));
      st('bwk_total_pct', fP((ulPct + nulPct) * 100, 1));
      /* v1245 · Die Quote in absoluten Zahlen daneben — Antwort auf
         „% der NKM, macht man das? Wird ja in München ganz anderer % Wert
         sein als in Bielefeld." Der Wert je m² ist die Brücke zur
         ImmoWertV-Systematik, die der Marktbericht schon fährt. */
      (function () {
        var ziel = el('bwk-lage-zahl');
        if (!ziel) return;
        var wfl = v('wfl');
        var txt = 'Das sind ' + fE(nul) + ' nicht umlagefähige Kosten im Jahr';
        if (wfl > 0) txt += ' — ' + fE(nul / wfl, 2) + ' je m²';
        txt += '. Bei doppelter Miete wären es ' + fE(nul * 2) + ', bei gleichem Aufwand.';
        ziel.textContent = txt;
      })();
    }
  } else {
    ul = v('hg_ul')+v('grundsteuer')+v('ul_sonst')+v('kp1')+v('kp2')+v('kp3')+v('kp4');
    /* v3238 · #mietausfall zaehlt hier NICHT mehr - er ist seit v3238 der Leerstand in Euro
       und kommt unten als leerJ genau einmal dazu (Block „MIETAUSFALL = LEERSTAND"). */
    nul = v('hg_nul')+v('eigen_r')+v('nul_sonst');
    /* v3268 · RUECKLAGEN SIND KEINE WERBUNGSKOSTEN / BETRIEBSAUSGABEN.
       Die eigene Instandhaltungsruecklage ist rein kalkulatorisch; die Zufuehrung
       zur WEG-Erhaltungsruecklage (im nicht umlagefaehigen Hausgeld enthalten,
       dokument-import.js) ist erst abziehbar, wenn die WEG sie fuer Erhaltung
       verausgabt (BFH 26.01.1988, IX R 119/83).
       Beide bleiben im Cashflow (nul), fallen aber aus der Steuer (nul_st).
       Der WEG-Anteil ist das Feld weg_r, hoechstens das Hausgeld nicht umlagefaehig. */
    var _ruecklageSt = v('eigen_r') + Math.max(0, Math.min(v('weg_r'), v('hg_nul')));
    // WEG-Rücklage: nur Info-Anzeige, NICHT summieren (ist bereits Teil des Hausgeldes)
    bwk = ul + nul;
  }
  /* ═══ v1312 · Erbbauzins ════════════════════════════════
     Steht NACH dem if/else, damit er in allen drei BWK-Modi greift
     (Detail, % der NKM, % vom Kaufpreis) - in nur einem Zweig waere er
     zwei Drittel der Zeit still verschwunden.

     Warum nicht umlagefaehig: der Erbbauzins ist Sache des Eigentuemers,
     § 2 BetrKV kennt ihn nicht. Er ist Werbungskosten und damit
     steuerlich abziehbar - genau das tut nul im Cashflow: es geht in
     cf_operativ und ueber zve_immo in die Steuer.

     Er waechst in der Jahresschleife mit kstg. Das ist sogar realistisch:
     fast jeder Vertrag traegt eine Wertsicherungsklausel am
     Verbraucherpreisindex. */
  var erbZins = 0;
  try {
    if (window.DealPilotErbbau && DealPilotErbbau.istAn()) erbZins = DealPilotErbbau.zinsJahr() || 0;
  } catch (_e) {}
  if (erbZins > 0) { nul += erbZins; bwk += erbZins; }
  State.erbZinsJ = erbZins;   /* v5800 · tax.js: Erbbauzins ist kein Teil der Pauschale, die Belege ersetzen */
  /* v3030 · LEERSTAND RECHNET MIT (Marcel 28.10.2026: „zwei Prozent nehmen wir einfach
     mal an, dass leer steht, und dann wird's abgezogen"). Entgangene Miete auf NKM +
     Zusatzeinnahmen: mindert Cashflow und Steuer-Einnahmen (steht deshalb in nul und
     damit in nul_st), Brutto-Kennzahlen bleiben auf der vollen Miete. Gleiche Regel wie
     DealKpis.compute({leerstand_pct}). In der Jahresschleife waechst er wie alle Kosten
     mit kstg statt mit der Miete - bei 2 % und 0,5 Punkten Unterschied sind das nach
     15 Jahren rund 0,15 % der Miete, bewusst in Kauf genommen statt neun Stellen. */
  /* ═══ v3238 · MIETAUSFALL = LEERSTAND (Marcel 09.11.2026) ═══════════════
     „Feld ‚Kalkulatorischer Mietausfall / Jahr' kann da ausgeblendet werden.
     Zudem kann er immer mit dem angegebenen Prozentwert unter Tab Miete
     Leerstand berechnet und vorbelegt werden."

     GEMESSEN vor v3238: im Detail-Modus standen BEIDE in nul - #mietausfall
     (Euro, beim neuen Objekt aus dem Profil 1 % der NKM) UND leerJ (Leerstand
     %, Profil 2 %). Ein neues Objekt rechnete den Cashflow also mit 3 % Ausfall,
     davon 1 % doppelt fuer dasselbe Risiko (entgangene Miete). Jetzt:
       Kalkulatorischer Mietausfall = Jahresnettokaltmiete x Leerstand %
     Er zaehlt EINMAL (als leerJ), #mietausfall bleibt im DOM (Speichern, PDF,
     Import lesen ihn) und traegt nur noch diesen Euro-Betrag.

     ALTE OBJEKTE mit eigenem Euro-Wert - nichts wird still verworfen:
       - Leerstand leer/0, Mietausfall > 0: der Euro-Wert wird in Prozent der
         Jahresnettokaltmiete umgerechnet und ins Leerstand-Feld uebernommen
         (Cashflow bleibt gleich).
       - Leerstand > 0 und abweichender Mietausfall: Leerstand hat Vorrang; der
         alte Euro-Wert bleibt in #mietausfall_alt gespeichert und steht als
         Hinweis unter dem Leerstand-Feld (mit seinem Prozentsatz zum Uebernehmen).
     Erkannt wird „von aussen gesetzt" daran, dass der Feldwert nicht der ist,
     den calc() zuletzt selbst geschrieben hat (data-v3238-berechnet). */
  (function () {
    var maEl = el('mietausfall'), leEl = el('leerstand');
    if (!maEl || !leEl) return;
    var roh = String(maEl.value == null ? '' : maEl.value).trim();
    if (roh === '' || roh === maEl.getAttribute('data-v3238-berechnet')) return;
    var alt = parseDe(roh), lp = parseDe(leEl.value);
    if (!(alt > 0)) return;
    if (!(lp > 0) && nkm_j > 0) {
      leEl.value = (alt / nkm_j * 100).toFixed(2);
      return;
    }
    /* ohne Miete laesst sich nichts umrechnen - dann den Euro-Wert ebenfalls aufheben */
    if (!(nkm_j > 0) || Math.abs(alt - nkm_j * lp / 100) > 1) {
      var altEl = el('mietausfall_alt');
      if (altEl && String(altEl.value || '').trim() === '') altEl.value = String(Math.round(alt));
    }
  })();
  var leerJ = 0;
  (function () { var lp = v('leerstand'); if (lp > 0 && isFinite(lp)) leerJ = nkm_j * lp / 100; })();
  if (leerJ > 0) { nul += leerJ; bwk += leerJ; }
  State.leerstandJ = leerJ;
  st('r-leer-j', leerJ > 0 ? '= ' + fE(leerJ) + ' Mietausfall / Jahr' : '');
  /* v3238 · #mietausfall traegt den berechneten Betrag (ausgeblendet im Reiter Bewirtschaftung) */
  (function () {
    var maEl = el('mietausfall');
    var w = leerJ > 0 ? String(Math.round(leerJ)) : '';
    if (maEl) { maEl.value = w; maEl.setAttribute('data-v3238-berechnet', w); }
    var _lpV = v('leerstand');
    var lpTxt = fN(_lpV, Math.abs(_lpV * 10 - Math.round(_lpV * 10)) > 1e-9 ? 2 : 1);
    var herkunft = 'Kalkulatorischer Mietausfall = Jahresnettokaltmiete ' + fE(nkm_j) + ' × Leerstand ' + lpTxt + ' % aus Reiter Miete';
    st('r-mietausfall-j', leerJ > 0 ? fE(leerJ) : '–');
    var zeile = el('r-mietausfall-j'); if (zeile) zeile.title = herkunft;
    var hj = el('r-leer-j'); if (hj) hj.title = herkunft;
    var hinw = el('r-leer-alt'), altEl = el('mietausfall_alt');
    var altW = altEl ? parseDe(altEl.value) : 0;
    if (hinw) {
      if (altW > 0 && Math.abs(altW - leerJ) > 1) {
        /* bis v3237 zaehlten beide (im Detail-Modus): wer den bisherigen Gesamtausfall
           behalten will, traegt Leerstand + alten Anteil ein */
        hinw.textContent = 'Bis v3238 stand im Reiter Bewirtschaftung zusätzlich ein eigener Mietausfall von ' + fE(altW) + ' / Jahr'
          + (nkm_j > 0 ? ' (' + fN(altW / nkm_j * 100, 2) + ' % der Jahresnettokaltmiete)' : '')
          + '. Jetzt zählt der Mietausfall genau einmal, berechnet aus dem Leerstand.'
          + (nkm_j > 0 ? ' Für Leerstand plus bisherigen Mietausfall ' + fN(_lpV + altW / nkm_j * 100, 2) + ' % eintragen.' : '');
        hinw.style.display = '';
      } else { hinw.textContent = ''; hinw.style.display = 'none'; }
    }
  })();
  st('erb_zins_j', erbZins > 0 ? fE(erbZins) : '–');st('r-erb-zins', erbZins > 0 ? fE(erbZins) : '–');
  /* ═══ v1898 · DAS MIETAUSFALLWAGNIS IST KEIN WERBUNGSKOSTENABZUG ═══════
   *
   * Marcel am 06.10.2026: „das Mietausfallrisiko, das darf nicht mit in die
   * Werbungskosten, wie du schon gesagt hast."
   *
   * FACHLICH: § 9 Abs. 1 Satz 1 EStG laesst nur AUFWENDUNGEN zum Abzug zu —
   * etwas, das abgeflossen ist. Das Mietausfallwagnis ist das Gegenteil: eine
   * KALKULATORISCHE Groesse der Ertragswertrechnung (§ 19 Abs. 2 Nr. 4
   * ImmoWertV), ein Puffer fuer Leerstand und Zahlungsausfall, der nie
   * gezahlt wird. Faellt Miete wirklich aus, sinkt die EINNAHME — es
   * entstehen keine Kosten. Wer beides abzieht, zieht denselben Euro
   * zweimal ab.
   *
   * WO ES BLEIBT: `nul` und `bwk` bleiben unveraendert. Cashflow, DSCR,
   * Nettomietrendite und Bewirtschaftungsquote rechnen weiter damit — dort
   * gehoert es hin, denn dort ist es ein Liquiditaetspuffer und keine
   * Steuerposition. NUR der Steuerweg rechnet ab hier mit `nul_st`.
   *
   * NUR IM DETAIL-MODUS abziehbar: in den Quoten-Modi (% der NKM, % vom
   * Kaufpreis) steckt kein getrennter Mietausfall in der Zahl. Marcels
   * Einstellungen fuehren `mietausfall_pct` ausdruecklich NEBEN
   * `bwk_anteil_default` (config.js:1005ff) — die Quote ist also die
   * Bewirtschaftung ohne Wagnis, und es gibt nichts herauszurechnen.
   */
  /* v3238 · Seit dem Block „MIETAUSFALL = LEERSTAND" gibt es kein getrenntes
     Wagnis mehr in nul: der Mietausfall IST der Leerstand (entgangene Miete, v3030
     mindert er auch die steuerpflichtigen Einnahmen). Bis v3237 stand hier
     v('mietausfall') - das zoege den Leerstand jetzt aus der Steuerzeile heraus. */
  var _mawSteuer = (typeof _ruecklageSt === 'number' && _ruecklageSt > 0) ? _ruecklageSt : 0;   /* v3268: Ruecklagen nicht steuerlich */
  var nul_st = nul - _mawSteuer;
  State.ruecklageNichtAbziehbar = _mawSteuer;
  State.ruecklageTeile = _mawSteuer > 0 ? { eigen: v('eigen_r'), weg: Math.max(0, Math.min(v('weg_r'), v('hg_nul'))) } : { eigen: 0, weg: 0 };
  State.nulSteuer = nul_st;
  State.mietausfallWagnis = _mawSteuer;
  State.bwk=bwk;
  st('ul_sum',fE(ul));st('nul_sum',fE(nul));st('r-ul',fE(ul));st('r-nul',fE(nul));
  st('r-bwk',fE(bwk));st('r-bwk-pct',nkm_j>0?fP(bwk/nkm_j*100,1):'—');st('r-hg-ges',fE(v('hg_ul')+v('hg_nul')));
  var d1=v('d1'),d1z=v('d1z')/100;
  /* v813-3d: bei Ueberfuehrung uebernimmt die Gesellschaft die Restschuld als Darlehen.
     Laeuft danach als ganz normale Finanzierung weiter (DSCR bleibt Dscr.compute()). */
  try {
    if (g('obj_herkunft') === 'ueberfuehrung') {
      var _urs = v('ueberf_restschuld');
      if (_urs > 0) {
        d1 = _urs;
        var _urz = v('ueberf_rest_zins');
        if (_urz > 0) d1z = _urz / 100;
      }
    }
  } catch (_e) {}
  // V63.49: Bei Tilgungsaussetzung wird Tilgung als 0 angesetzt — parallel läuft
  // ein Bausparvertrag der die Restschuld am Zuteilungsdatum ablöst.
  // Die Bausparrate fließt als Liquiditätsabfluss in den Cashflow.
  var _d1IsAussetzung = (g('d1_type') === 'tilgungsaussetzung');
  var d1t = _d1IsAussetzung ? 0 : (v('d1t') / 100);
  var d1_rate_m=(d1*(d1z+d1t))/12;
  var d1_zm=d1*d1z/12,d1_tm=d1_rate_m-d1_zm;
  /* v3980 · F6 Gesamt-Flow 22.11.2026: tilgungsfreie Anlaufzeit (Monate ab Auszahlung, nur Zinsen). Bis hier
     kannte das Annuitätendarlehen sie nicht: Restschuld Ende Bindung 132.541 statt 133.819,78 € laut Vertrag
     (Musterweg 7: 175.200 €, 3,85 %, 2 %, 3 Monate tilgungsfrei). Die Rate danach bleibt die Annuität. */
  var d1_tf = _d1IsAussetzung ? 0 : Math.max(0, Math.min(120, Math.round(v('d1_tf_mon') || 0)));
  State.d1_tf = d1_tf;
  // V63.49: Bauspar-Sparrate (nur relevant bei Aussetzung)
  var bsparRate_m = _d1IsAussetzung ? v('bspar_rate') : 0;
  State.bsparRate_m = bsparRate_m;
  State.d1IsAussetzung = _d1IsAussetzung;
  State.d1z=d1z;State.d1_rate_monthly=d1_rate_m;
  // V63.54: Vollständigen BSV-Lebenszyklus berechnen
  State.bsvLifecycle = _computeBsvLifecycle();
  st('d1_rate',fE(d1_rate_m,2));st('d1_zm',fE(d1_zm,2));st('d1_tm',_d1IsAussetzung ? '— (BSV)' : fE(d1_tm,2));

  // ═════ Darlehen II (optional) ═════
  var d2_enabled = el('d2_enable') && el('d2_enable').checked;
  var d2 = 0, d2z = 0, d2t = 0, d2_rate_m = 0, d2_zm = 0, d2_tm = 0;
  var d2_type = g('d2_type') || 'annuitaet';

  if (d2_enabled) {
    d2 = v('d2');
    d2z = v('d2z') / 100;
    d2t = v('d2t') / 100;
    if (d2_type === 'tilgungsaussetzung') {
      // Nur Zinsen, keine Tilgung während Laufzeit
      d2t = 0;
      d2_zm = d2 * d2z / 12;
      d2_tm = 0;
      d2_rate_m = d2_zm;
      sv('d2t', '0');
    } else {
      // Annuität oder KfW (meist auch Annuität)
      d2_rate_m = (d2 * (d2z + d2t)) / 12;
      d2_zm = d2 * d2z / 12;
      d2_tm = d2_rate_m - d2_zm;
    }
    st('d2_rate', fE(d2_rate_m, 2));

    // Hinweise ein-/ausblenden
    var kfwBox = el('d2_kfw_box');
    var tadBox = el('d2_tad_box');
    if (kfwBox) kfwBox.style.display = d2_type === 'kfw' ? '' : 'none';
    /* v3072 · die Links in Darlehen 2 aus dem Förderregister (nur Kredite) */
    var _kl = el('d2_kfw_links'), _fr = window.DpFoerderregister;
    if (_kl && _fr && !_kl._dpGefuellt && d2_type === 'kfw') {
      _kl._dpGefuellt = true;
      _kl.innerHTML = (_fr.programme || []).filter(function (p) { return p.darlehen2; }).map(function (p) {
        return '<li><a href="' + p.url + '" target="_blank" rel="noopener">' + p.name + ' →</a></li>'; }).join('')
        + '<li><a href="' + _fr.konditionen_url + '" target="_blank" rel="noopener">Aktuelle KfW-Zinsen (Konditionenanzeiger) →</a></li>';
      var _st = el('d2_kfw_stand'); if (_st) _st.textContent = 'Stand ' + String(_fr.stand).split('-').reverse().join('.') + '. Tilgungsfreie Anlaufzeit und Tilgungszuschuss trägst du oben ein. Der Zuschuss senkt die Restschuld, die Rate bleibt, die Laufzeit wird kürzer. Steuerlich ist er nicht eingerechnet.';
    }
    if (tadBox) tadBox.style.display = d2_type === 'tilgungsaussetzung' ? '' : 'none';

    // Hint für d2t
    var d2tHint = el('d2t_hint');
    if (d2tHint) {
      d2tHint.textContent = d2_type === 'tilgungsaussetzung'
        ? 'Keine Tilgung während Laufzeit (nur Zinsen)'
        : 'Anfängliche Tilgung in % p.a.';
    }
  }
  /* v5250f2 · KfW richtig (Marcel 30.11.2026 „mach das bitte alles fertig“): tilgungsfreie Anlaufzeit auch fuer
     Darlehen II (Monate ab Auszahlung, nur Zinsen, danach die Annuitaet wie bei Darlehen I) und beim KfW-Darlehen der
     Tilgungszuschuss in % der Darlehenssumme. Die KfW schreibt ihn nach der Bestaetigung nach Durchfuehrung gut, er
     senkt die Restschuld, die Rate bleibt, die Laufzeit wird kuerzer. Gerechnet zum Ende der tilgungsfreien Zeit,
     ohne sie nach 12 Monaten. Kein Geldfluss beim Investor (keine Tilgung aus der Tasche).
     Gemessen T1 (KfW 261, 65.000 €, 2,05 %, 3 Anlaufjahre): Vertrag 111 €/Monat in den Anlaufjahren, App bis hier
     360 €/Monat ab Tag 1. Ohne beide Angaben rechnet alles bitgleich zu vorher. */
  var d2_tf = (d2_enabled && d2_type !== 'tilgungsaussetzung') ? Math.max(0, Math.min(120, Math.round(v('d2_tf_mon') || 0))) : 0;
  var d2_tzPct = (d2_enabled && d2_type === 'kfw') ? Math.max(0, Math.min(100, v('d2_tz_pct') || 0)) : 0;
  var d2_tz = d2 > 0 ? d2 * d2_tzPct / 100 : 0;
  var d2_tzMon = Math.max(d2_tf, 12);
  var _d2Sonder = d2_tf > 0 || d2_tz > 0;
  State.d2_tf = d2_tf; State.d2_tz = d2_tz; State.d2_tz_mon = d2_tzMon;
  (function () {
    var tzF = el('d2_tz_field'); if (tzF) tzF.style.display = (d2_enabled && d2_type === 'kfw') ? '' : 'none';
    var tfF = el('d2_tf_field'); if (tfF) tfF.style.display = (d2_enabled && d2_type === 'tilgungsaussetzung') ? 'none' : '';
    var h = el('d2_tf_hint');
    if (h) h.textContent = d2_enabled && d2 > 0 && d2_tf > 0 ? 'In den ersten ' + d2_tf + ' Monaten nur Zinsen ' + fE(d2 * d2z / 12, 2) + ', danach ' + fE(d2_rate_m, 2) + '.'
      + (d2_tz > 0 ? ' Tilgungszuschuss ' + fE(d2_tz, 0) + ' nach ' + d2_tzMon + ' Monaten.' : '') : (d2_tz > 0 ? 'Tilgungszuschuss ' + fE(d2_tz, 0) + ' nach ' + d2_tzMon + ' Monaten.' : '');
  })();
  State.d2 = d2; State.d2z = d2z; State.d2t = d2t;
  State.d2_rate_m = d2_rate_m; State.d2_enabled = d2_enabled; State.d2_type = d2_type;
  // V354-read-d2: D2 Zinsbindung + eigene Anschlussfinanzierung (Checkbox) + Auszahlung
  var d2_bindj = v('d2_bindj') || 10;
  var d2_anschl_enable = !!(el('d2_anschl_enable') && el('d2_anschl_enable').checked);
  var d2_az = d2_anschl_enable ? (v('d2_az')/100) : 0;
  var d2_at = d2_anschl_enable ? (v('d2_at')/100) : 0;
  if (d2_anschl_enable && d2_az <= 0) d2_az = d2z;   // Fallback: weiter mit aktuellem Zins
  if (d2_anschl_enable && d2_at <= 0) d2_at = (d2t > 0 ? d2t : 0.01);
  var _d2IsAussetzung = (d2_type === 'tilgungsaussetzung');
  State.d2_bindj = d2_bindj; State.d2_anschl_enable = d2_anschl_enable;
  State.d2_az = d2_az; State.d2_at = d2_at;
  /* v3760 · Rechen-Audit 18.11.2026 · DARLEHEN II JAHR FUER JAHR, EINE REGEL fuer IRR,
     Phase „Anschluss" und Anschlussrate. Bis v3759 kannte die IRR-Schleife nur Darlehen I
     (Zins, Tilgung, Restschuld beim Verkauf) - mit Darlehen II oder weiteren Darlehen lag
     der IRR deutlich zu hoch (gemessen: 10,84 statt 6,60 %, tools/rechen-audit-pruefen.mjs F2).
     Die Phase „Anschluss" setzte die Anschlusskonditionen von Darlehen II schon am Ende der
     Bindung von Darlehen I an, auch wenn Darlehen II laenger gebunden ist.
     Regel wie die Projektion: Tilgungsaussetzung = nur Zins; in der eigenen Bindung (d2_bindj)
     die Annuitaet; danach mit eigener Anschlussfinanzierung eine FESTE Rate aus der Restschuld
     am Ende der Bindung × (Anschlusszins + Anschlusstilgung), sonst die alte Rate weiter.
     Volle Jahre ab Kauf (wie die IRR-Schleife fuer Darlehen I). */
  function _d2PlanJahre(n) {
    var out = [], r = (d2_enabled && d2 > 0) ? d2 : 0, rateAn = null;
    for (var _y2 = 1; _y2 <= n; _y2++) {
      if (!(r > 0)) { out.push({ zy: 0, ty: 0, rs: 0 }); continue; }
      if (_d2IsAussetzung) { out.push({ zy: r * d2z, ty: 0, rs: r }); continue; }
      var _jm2;
      if (_y2 <= d2_bindj) _jm2 = _d2Sonder ? _d2Lauf(r, d2z, d2_rate_m, 12, (_y2 - 1) * 12) : _jahrMonatlich(r, d2z, d2_rate_m);   /* v5250f2 */
      else if (d2_anschl_enable) { if (rateAn == null) rateAn = r * (d2_az + d2_at); _jm2 = _jahrMonatlich(r, d2_az, rateAn / 12); }
      else _jm2 = _jahrMonatlich(r, d2z, d2_rate_m);
      r = _jm2.rs;
      out.push({ zy: _jm2.zy, ty: _jm2.ty, rs: r });
    }
    return out;
  }
  // V354: D2-Aussetzung ohne Tilgungstraeger -> Hinweis (kein BSV-Nachbau fuer D2)
  var _d2tadHint = el('d2_tad_box');
  if (_d2tadHint && d2_enabled && _d2IsAussetzung) {
    var _d2warn = el('d2_aussetzung_warn');
    if (!_d2warn) {
      _d2warn = document.createElement('div');
      _d2warn.id = 'd2_aussetzung_warn';
      _d2warn.className = 'hint';
      _d2warn.style.cssText = 'margin-top:8px;color:#B8625C;font-weight:600';
      _d2tadHint.appendChild(_d2warn);
    }
    _d2warn.textContent = 'Hinweis: Darlehen 2 als Tilgungsaussetzung wird ohne Tilgungsträger als reines Zinsdarlehen gerechnet (Restschuld bleibt konstant). Für eine vollständige Bausparvertrags-Abbildung Darlehen 1 nutzen.';
  }

  // ═════ v3215 · W-17: Weitere Darlehen (Darlehen III, IV, …) ═════
  //   Liste im versteckten Feld #darlehen_weitere, gerechnet NUR ueber den Kern
  //   DpDarlehenWeitere (js/darlehen-weitere.js). D1/D2 bleiben unberuehrt; die
  //   Summen kommen ueberall dort dazu, wo D2 dazukommt. Ohne Liste: alles 0.
  var _dwBy = (function(){ try { if (window.DealPilotAnteilig && DealPilotAnteilig.getBaseYear) { var _b = DealPilotAnteilig.getBaseYear(); if (_b) return _b; } } catch(_e){} return new Date().getFullYear(); })();
  var _dwListe = window.DpDarlehenWeitere ? DpDarlehenWeitere.lesen(g('darlehen_weitere')) : [];
  var _dwA = (window.DpDarlehenWeitere && _dwListe.length) ? DpDarlehenWeitere.anfang(_dwListe, { basisJahr: _dwBy })
    : { n: 0, betrag: 0, rate_m: 0, zm: 0, tm: 0, zins_j: 0, tilg_j: 0, liste: [] };
  var _dwAktiv = _dwListe.length > 0;
  State.dw_liste = _dwListe; State.dw_n = _dwA.n; State.dw_summe = _dwA.betrag;
  State.dw_rate_m = _dwA.rate_m; State.dw_zm = _dwA.zm; State.dw_tm = _dwA.tm; State.dw_basisjahr = _dwBy;
  try { if (typeof window._dwUiSync === 'function') window._dwUiSync(); } catch (_dwE) {}

  // ═════ Gesamtfinanzierung: gewichtete Zinsen/Tilgung ═════
  var d_total = d1 + d2 + _dwA.betrag;   /* v3215: + weitere Darlehen ab Kauf */
  var d1z_effective = d1z;  // Wird weiter unten für Zinsberechnung genutzt
  var d1_rate_total = d1_rate_m + d2_rate_m + _dwA.rate_m;
  var d_zm_total = d1_zm + d2_zm + _dwA.zm;
  var d_tm_total = d1_tm + d2_tm + _dwA.tm;
  // V63.36: LTV-Bezugsgröße in 3 Stufen
  //   Standard (Bankenpraxis): LTV gegen Beleihungswert ≈ Sachverständigen-Wert (SVW).
  //                            Wenn kein SVW eingegeben → Fallback Kaufpreis.
  //   Checkbox "ek_inkl_nk":   LTV gegen Gesamtinvestition (KP + KNK + San + Möbl) — strenger.
  // Das deckt sich mit ImmoKalk-Excel: LTV = Darlehen / Immobilienwert (Sachwert).
  /* v3213 · W-16: der Haken ek_inkl_nk ist entfernt (er rechnete gegen die groessere
     Gesamtinvestition, also LOCKERER statt strenger). Gespeicherte Objekte mit dem Feld
     aendern den LTV-Bezug nicht mehr. */
  var _ekInklNkLtv = false;
  var ltv_basis, ltv_basis_label;
  if (_ekInklNkLtv) {
    ltv_basis = gi;
    ltv_basis_label = 'Gesamtinvestition (KP + KNK + Sanierung)';   /* v3029-rechnen: gi = kp + nk + san (Z. 915) */
  } else if (svw > 0 && _svwBelastbar) {
    /* v2996 · nur ein Gutachten- oder Bankwert traegt den LTV; Schaetzung und Angebotsniveau nicht */
    ltv_basis = svw;
    ltv_basis_label = State.svw_label;
  } else if (_bankval > 0) {
    /* v2996 · die Bankbewertung gilt auch, wenn sie UNTER dem Kaufpreis liegt (bis v2995 nur darueber) */
    ltv_basis = _bankval;
    ltv_basis_label = 'Bankbewertung';
  } else {
    ltv_basis = kp;
    ltv_basis_label = 'Kaufpreis';
  }
  State.ltv_basis = ltv_basis;
  State.ltv_basis_label = ltv_basis_label;
  var ltv = ltv_basis > 0 ? d_total / ltv_basis * 100 : 0;
  /* v1445 · Backlog v22 Punkt 5 — SANIERUNGSFINANZIERUNG (Marcel: „was wuerdest
     du vorschlagen?" -> umgesetzt wie in design/Vorschlaege/ltv-sanierung-value-add.md).
     Ab Sanierung >= 15 % des Kaufpreises finanziert das Darlehen wesentlich die
     Sanierung mit; der LTV gegen Kaufpreis/Wert heute ist dann fachlich falsch
     bezogen (gemessen: 250 % am Value-Add). Dazu: LTC = Darlehen / Gesamtinvestition,
     LTV nach Sanierung = Darlehen / Wert nach Sanierung (wenn eingetragen). */
  var _sanV = v('san'), _sanFin = kp > 0 && _sanV >= 0.15 * kp;
  var _ltc = gi > 0 ? d_total / gi * 100 : 0;
  var _wertSoll = v('wert_soll'), _ltvSoll = _wertSoll > 0 ? d_total / _wertSoll * 100 : null;
  State.san_fin = _sanFin; State.ltc = _ltc; State.ltv_soll = _ltvSoll;
  /* EK-Anzeige: Anteil des Eigenkapitals an der GESAMTINVESTITION. Bisher 100 - LTV —
     negativ, sobald das Darlehen ueber der LTV-Bezugsgroesse liegt (QA 19). */
  var _ekAnt = gi > 0 ? Math.max(0, Math.min(100, v('ek') / gi * 100)) : 0;
  var ek_p = gi > 0 ? _ekAnt : 100-ltv;
  var bar=el('ek-bar');if(bar)bar.style.width=Math.max(2,Math.min(98,ek_p)).toFixed(1)+'%';
  st('ek-pct',ek_p.toFixed(0)+'%');st('fk-pct',(gi > 0 ? Math.min(999, _ltc) : ltv).toFixed(0)+'%');   /* v1445: FK = Darlehen / GI */
  try {
    var _sfEl = el('r-sanfin');
    if (_sfEl) {
      if (_sanFin) {
        _sfEl.style.display = '';
        _sfEl.innerHTML = '<b>Sanierungsfinanzierung</b> (Sanierung ≥ 15 % des Kaufpreises): '
          + 'LTC ' + _ltc.toFixed(1).replace('.', ',') + ' %'
          + (_ltvSoll != null ? ' · LTV nach Sanierung ' + _ltvSoll.toFixed(1).replace('.', ',') + ' %' : ' · für den LTV nach Sanierung den „Wert nach Sanierung" im Objekt eintragen')
          + '. Der LTV gegen ' + ltv_basis_label + ' enthält die Sanierung nicht.';
      } else { _sfEl.style.display = 'none'; _sfEl.textContent = ''; }
    }
  } catch (e) {}
  var bindj=v('d1_bindj')||10;State.bindj=bindj;
  var rs=d1, rs2=d2;
  /* v3029-rechnen · EIN DARLEHENSJAHR WIRD MONAT FUER MONAT VERRECHNET.
     Bis v3028 lief ein volles Jahr als EIN Schritt: Zins = Restschuld am
     Jahresanfang x Zinssatz. Banken verrechnen monatlich - die Tilgung eines
     Monats senkt schon den Zins des naechsten. Gemessen 300.000 € / 3,8 % /
     2 %: Restschuld nach 10 Jahren 228.628 € (jaehrlich) statt 227.146 €
     (monatlich, wie der Tilgungsplan der Bank), 1.482 € Zinsen zu viel.
     Jetzt rechnen Bindung, Anschluss und Darlehen 2 ueber diese Funktion.
     zinsJ = Jahreszins (Dezimal), rateM = Monatsrate (Zins + Tilgung). */
  function _jahrMonatlich(r, zinsJ, rateM, monate, tfMon) {
    var n = (monate == null) ? 12 : monate, zy = 0, ty = 0, tf = tfMon > 0 ? tfMon : 0;   /* v3980 · tf: erste Monate nur Zinsen */
    for (var _k = 0; _k < n; _k++) {
      var _zm = r * zinsJ / 12, _tm = _k < tf ? 0 : Math.min(r, Math.max(0, rateM - _zm));
      zy += _zm; ty += _tm; r = Math.max(0, r - _tm);
    }
    return { zy: zy, ty: ty, rs: r };
  }
  /* v5250f2 · Darlehen II Monat fuer Monat mit tilgungsfreier Anlaufzeit und Tilgungszuschuss (vor = Monate seit Auszahlung) */
  function _d2Lauf(r, zinsJ, rateM, monate, vor) {
    var n = (monate == null) ? 12 : monate, zy = 0, ty = 0, zu = 0, v0 = vor > 0 ? vor : 0;
    for (var _k = 0; _k < n; _k++) {
      var _m = v0 + _k, _zm = r * zinsJ / 12, _tm = _m < d2_tf ? 0 : Math.min(r, Math.max(0, rateM - _zm));
      zy += _zm; ty += _tm; r = Math.max(0, r - _tm);
      if (d2_tz > 0 && _m + 1 === d2_tzMon) { var _z = Math.min(r, d2_tz); zu += _z; r -= _z; }
    }
    return { zy: zy, ty: ty, rs: r, zuschuss: zu };
  }
  for(var y=0;y<bindj;y++){
    rs=_jahrMonatlich(rs, d1z, d1_rate_m, 12, d1_tf - y * 12).rs;   /* v3029-rechnen · v3980 tilgungsfrei */
    // Tilgung d2 nur wenn Annuität (nicht bei Tilgungsaussetzung)
    if(d2_enabled && d2_type !== 'tilgungsaussetzung'){
      rs2=_jahrMonatlich(rs2, d2z, d2_rate_m).rs;   /* v3029-rechnen */
    }
  }
  /* v5230t2 · Restschuld Darlehen II am Ende der D1-Bindung nach der EIGENEN Regel von Darlehen II
     (_d2PlanJahre: in d2_bindj die Annuitaet, danach die eigene Anschlussfinanzierung). Bis hier lief
     Darlehen II mit seinen Anfangskonditionen ueber die ganze D1-Bindung weiter (gemessen T2-ETW
     2026-1210: KfW 25.000 EUR 2,35/2 % 10 J., Anschluss 4/2 %, D1 15 J.: 16.019 statt 17.269 EUR). */
  if (d2_enabled && d2 > 0 && d2_type !== 'tilgungsaussetzung' && bindj > 0) {
    var _rs2Plan = _d2PlanJahre(bindj);
    if (_rs2Plan[bindj - 1]) rs2 = _rs2Plan[bindj - 1].rs;
  }
  /* ═══ v2852 · EINE RECHNUNG FUER DIE RESTSCHULD AM ENDE DER ZINSBINDUNG ═══
     Bis hier rechnete diese Schleife die D1-Restschuld in bindj VOLLEN
     Jahresschritten ab heute, die Projektion (cfRows) daneben ab dem Kaufjahr
     mit anteiligem Jahr 1 - zwei Zahlen fuer dieselbe Groesse (2026-1054:
     822.743 € in Reiter und PDF, 829.341 € in der Projektion). Und die
     Projektion schaltete nach bindj ZEILEN auf den Anschluss, egal wie viele
     Monate Zeile 1 hatte (2026-1056: Darlehen ab 01/2025, Zeile 1 = 12/2024
     ohne Rate, Anschluss trotzdem schon ab 2034 statt 2035).
     Jetzt zaehlt die Bindung in MONATEN ab Finanzierungsbeginn (dieselbe
     Kaskade wie das anteilige Jahr 1 und „Zinsbindung bis"): _d1Bindung()
     rechnet je Projektionsjahr den Teil in der Bindung - volle Jahre mit der
     bisherigen Jahresformel (bitgleich), angebrochene Jahre Monat fuer Monat
     wie computeY1Annuitaet. State.rs1 hier und die Projektion unten rufen
     DIESELBE Funktion. Gilt fuer die klassische D1-Annuitaet; Aussetzung, BSV
     und Darlehen 2 rechnen wie bisher. */
  var _zbBaseY = (function(){ try { if (window.DealPilotAnteilig && DealPilotAnteilig.getBaseYear) { var _by = DealPilotAnteilig.getBaseYear(); if (_by) return _by; } } catch(_e){} return new Date().getFullYear(); })();
  var _zbM1 = 12;
  try {
    if (window.DealPilotAnteilig && typeof DealPilotAnteilig.getFinanzierungMonths === 'function') {
      var _zbStartIso = DealPilotAnteilig.getFinanzierungStartDate ? DealPilotAnteilig.getFinanzierungStartDate() : null;
      var _zbM = DealPilotAnteilig.getFinanzierungMonths(_zbStartIso, _zbBaseY);
      if (typeof _zbM === 'number' && _zbM >= 0 && _zbM < 12) _zbM1 = _zbM;
    }
  } catch(_eZb) {}
  var _zbMon = bindj * 12;
  var _zbStd = !_d1IsAussetzung && d1t > 0 && d1 > 0;
  function _zbVor(y) { return y === 1 ? 0 : _zbM1 + (y - 2) * 12; }
  function _zbIn(y)  { return y === 1 ? _zbM1 : 12; }
  function _d1Bindung(rsIn, y) {
    var vor = _zbVor(y), mon = _zbIn(y);
    var kB = Math.max(0, Math.min(mon, _zbMon - vor));
    /* v3029-rechnen: auch volle Jahre Monat fuer Monat (bis v3028 ein Jahresschritt) */
    var _jm = _jahrMonatlich(rsIn, d1z, d1_rate_m, kB, d1_tf - vor);   /* v3980 · tilgungsfreie Monate ab Auszahlung */
    return { zy: _jm.zy, ty: _jm.ty, rs: _jm.rs, kB: kB, mon: mon, vor: vor };
  }
  if (_zbStd) {
    var _zbR = d1;
    for (var _zbY = 1; _zbVor(_zbY) < _zbMon && _zbY < 400; _zbY++) _zbR = _d1Bindung(_zbR, _zbY).rs;
    rs = _zbR;
  }
  State._zbM1 = _zbM1;
  /* v3215 · W-17: Restschuld der weiteren Darlehen am Ende der D1-Bindung
     (Monat Finanzierungsbeginn + bindj x 12, gezaehlt ab Januar des Basisjahres) */
  var _dwOpt = { basisJahr: _dwBy, monateJahr1: _zbM1 };
  var rs_dw = _dwAktiv ? DpDarlehenWeitere.restNach(_dwListe, (12 - _zbM1) + bindj * 12, _dwOpt) : 0;
  /* Plan je Projektionsjahr (Zins, Tilgung, Restschuld) - fuer EZB, Anschluss und cfRows */
  var _dwPlan = _dwAktiv ? DpDarlehenWeitere.plan(_dwListe, { basisJahr: _dwBy, monateJahr1: _zbM1,
    jahre: Math.max(dpBtjEffektiv(g('btj') || '15'), bindj + 1) }) : [];   /* v5290f5 */
  function _dwJahr(y) { return (_dwPlan[y - 1]) || { zins: 0, tilg: 0, rs_ende: 0 }; }
  State.dw_plan = _dwPlan;
  var rs_total = rs + rs2 + rs_dw;
  State.rs=rs_total; State.rs1=rs; State.rs2=rs2; State.rs_dw=rs_dw;
  /* v5210t1 · Testobjekt MFH 30.11.2026: #restschuld steht in der Karte Darlehen I (Konditionen, Kopfzeile
     „Annuitätendarlehen · Restschuld nach 10 J.“). Bis hier stand dort die Summe aller Darlehen: mit KfW-Darlehen II
     zeigte Darlehen I 502.463 statt 470.619 € (Vertrag 470.616,48 €). Die Summe steht in der Übersicht (#r-rs). */
  st('restschuld',fE(rs,0));
  /* v2850 · Zinsbindungsende ab dem FINANZIERUNGSBEGINN, nicht ab heute.
     Bis hier stand `new Date() + bindj`: jedes Bestandsobjekt zeigte im Reiter
     Finanzierung, im Investment-PDF und in der Bankfassung „Zinsbindung bis
     10/2036", gleich ob 2023, 2024 oder 2025 gekauft (gemessen 22.10.2026 an
     allen elf Bestandsobjekten) - die Projektion schaltet aber im Jahr
     Basisjahr + bindj auf den Anschlusszins (2026-1054: Kauf 07/2023, Anschluss
     ab 2033). Beginn: d1_auszahl > wirtschaftlicher Uebergang > Kaufdatum
     (DealPilotAnteilig, dieselbe Kaskade wie das anteilige Jahr 1); ohne Datum
     wie bisher heute. */
  var _finStart = null;
  try {
    var _fsIso = (window.DealPilotAnteilig && typeof DealPilotAnteilig.getFinanzierungStartDate === 'function')
      ? DealPilotAnteilig.getFinanzierungStartDate() : null;
    if (_fsIso && /^\d{4}-\d{2}/.test(_fsIso)) _finStart = new Date(parseInt(_fsIso.slice(0,4),10), parseInt(_fsIso.slice(5,7),10)-1, 1);
  } catch (_eFs) {}
  var be=_finStart?new Date(_finStart.getTime()):new Date();be.setFullYear(be.getFullYear()+bindj);
  st('bindend',be.toLocaleDateString('de-DE',{month:'2-digit',year:'numeric'}));
  st('anschl_ab','ab '+be.toLocaleDateString('de-DE',{month:'2-digit',year:'numeric'}));   /* v3238 · Beginn im Anschluss-Kasten (Reiter Finanzierung) */
  try { State.bindungsEnde = (be && !isNaN(be.getTime())) ? be.toISOString().slice(0, 7) : null; } catch (e) {}   /* v3161 · Schnittstelle (_kpis_bindung_ende) */
  var vtJ=d1_tm>0?Math.ceil(Math.log(d1_rate_m/d1_tm)/Math.log(1+d1z/12)/12):99;
  st('volltilg',((_finStart?_finStart.getFullYear():new Date().getFullYear())+vtJ).toString());
  var az=v('anschl_z')/100,at=v('anschl_t')/100;State.az=az;State.at=at;
  // V357-d1anschl: D1 eigene Anschlussfinanzierung als Schieber.
  //   Ohne Haken = durchfinanziert (D1 laeuft mit eigener Annuitaet weiter).
  //   Default true (Abwaertskompat.: alte Objekte ohne Checkbox-State rechnen wie bisher mit anschl_z/t).
  var d1_anschl_enable = (el('d1_anschl_enable') ? !!el('d1_anschl_enable').checked : true);
  State.d1_anschl_enable = d1_anschl_enable;
  // Effektive D1-Anschlusskonditionen: bei deaktiviertem Schieber = aktuelle Kondition (durchfinanziert)
  var _d1_az_eff = d1_anschl_enable ? (az > 0 ? az : d1z) : d1z;
  var _d1_at_eff = d1_anschl_enable ? (at > 0 ? at : d1t) : d1t;
  // Zinsänderungsrisiko auto = Anschluss - Aktuell
  var zaer_auto=Math.max(0,v('anschl_z')-v('d1z'));
  // zaer wird nur angezeigt
  // V357-d1anschl: D1-Anschlussrate respektiert Schieber (durchfinanziert = eigene Annuitaet)
  var ar = d1_anschl_enable ? (rs*(_d1_az_eff+_d1_at_eff)/12) : (d1_rate_m);
  st('anschl_rate',fE(ar,2));
  State.anschlRate = ar;   /* v3161 · Schnittstelle (_kpis_anschl_rate, Euro pro Monat) */
  // Auto-calc zaer = difference between anschl and current
  var zaer_pct=Math.max(0,v('anschl_z')-v('d1z'));
  var zaer_m=rs*(zaer_pct/100)/12;
  // zaer wird nur angezeigt, kein Input mehr
  var zd=document.getElementById('zaer_display');
  if(zd)zd.textContent='+'+fP(zaer_pct,2)+' p.a. (Anschluss '+fP(v('anschl_z'),2)+' − Aktuell '+fP(v('d1z'),2)+')';
  st('zaer_m',fE(zaer_m,0)+'/Mon.');
  st('r-darl', fE(d_total) + ((d2_enabled && d2 > 0) || _dwA.betrag > 0
    ? ' (D1: ' + fE(d1, 0) + (d2_enabled && d2 > 0 ? ' + D2: ' + fE(d2, 0) : '')
      + (_dwA.betrag > 0 ? ' + weitere: ' + fE(_dwA.betrag, 0) : '') + ')' : ''));   /* v3215 */
  st('r-ek',fE(v('ek')));st('r-ltv',fP(ltv,1));
  // V63.8 + V63.36: LTV-Erklärung live aktualisieren — dynamisch je nach Bezug
  var kpVal = v('kp') || 0;
  var ekVal = v('ek') || 0;
  var darlVal = d_total || 0;
  st('ltv-exp-darl', fE(darlVal));
  st('ltv-exp-kp',   fE(ltv_basis));
  st('ltv-exp-ltv',  fP(ltv, 1));
  st('ltv-exp-ek',   fE(ekVal));
  st('ltv-exp-d',    fE(darlVal));
  st('ltv-exp-kp2',  fE(kpVal));
  st('ltv-exp-basislabel', ltv_basis_label);
  var ltvHint;
  if (_ekInklNkLtv) {
    ltvHint = 'Konservative GI-Sicht: Beleihungsbasis = KP + Erwerbsnebenkosten ('+fE(gi)+'). EK '+fE(ekVal)+' | Darlehen '+fE(darlVal)+' | GI '+fE(gi);
  } else if (svw > 0 && _svwBelastbar) {
    ltvHint = 'LTV auf den '+State.svw_label+' ('+fE(svw)+'). Banken beleihen selbst auf den Beleihungswert nach BelWertV. EK '+fE(ekVal)+' | Darlehen '+fE(darlVal);
  } else if (svw > 0) {
    ltvHint = 'LTV auf den Kaufpreis: die Wertangabe im Reiter Objekt ist eine '+(State.svw_label||'eigene Angabe')+' - der LTV rechnet nur mit einem Gutachten- oder Bankwert. EK '+fE(ekVal)+' | Darlehen '+fE(darlVal)+' | KP '+fE(kpVal);
  } else {
    ltvHint = 'Standard ohne Verkehrswert: Beleihungsbasis = Kaufpreis. EK '+fE(ekVal)+' | Darlehen '+fE(darlVal)+' | KP '+fE(kpVal);
  }
  var hintEl = el('ltv-exp-hint');
  if (hintEl) hintEl.innerHTML = ltvHint;
  st('r-rate',fE(d1_rate_total,2) + ((d2_enabled && d2 > 0) || _dwA.betrag > 0 ? ' gesamt' : ''));
  // Zins: Bei zwei Darlehen → effektiver Mischzins
  var zinsDisplay;
  if (((d2_enabled && d2 > 0) || _dwA.betrag > 0) && d_total > 0) {
    var mischzins = (d1 * d1z + (d2_enabled ? d2 * d2z : 0) + _dwA.zm * 12) / d_total * 100;   /* v3215: + weitere */
    zinsDisplay = fP(mischzins, 2) + ' (Mischzins)';
  } else {
    zinsDisplay = fP(d1z * 100, 2);
  }
  st('r-zins', zinsDisplay);
  st('r-bindend',be.toLocaleDateString('de-DE',{month:'2-digit',year:'numeric'}));
  // V357-d1anschl: r-anschl = D1-Anschlussrate + D2-Anschlussrate (bisher nur D1)
  var _ar_d2_m = 0;
  if (d2_enabled && d2 > 0) {
    /* v3760: Rate von Darlehen II im ersten Anschlussjahr von Darlehen I nach SEINER Bindung
       (_d2PlanJahre) - bis v3759 galten seine Anschlusskonditionen schon dort, auch wenn es laenger gebunden ist */
    if (_d2IsAussetzung) { _ar_d2_m = (d2 * d2z) / 12; }
    else if (bindj < d2_bindj) { _ar_d2_m = d2_rate_m; }
    else if (d2_anschl_enable) { _ar_d2_m = (_d2PlanJahre(d2_bindj)[d2_bindj - 1] || { rs: 0 }).rs * (d2_az + d2_at) / 12; }
    else { _ar_d2_m = d2_rate_m; }
  }
  /* v3215: weitere Darlehen laufen durchfinanziert weiter - ihre Rate im ersten Anschlussjahr */
  var _ar_dw_m = _dwAktiv ? (_dwJahr(bindj + 1).zins + _dwJahr(bindj + 1).tilg) / 12 : 0;
  var _ar_total = ar + _ar_d2_m + _ar_dw_m;
  st('r-rs',fE(State.rs,0));st('r-anschl',fE(_ar_total,2));
  // v359-d2-anschl-display: D2-Anschluss-Anzeigefelder (analog D1) befuellen
  /* v3238 · Beginn der Anschlussfinanzierung von Darlehen II: Auszahlung (MM.JJJJ oder
     TT.MM.JJJJ) plus eigene Zinsbindung; ohne Datum ab Finanzierungsbeginn wie bei D1. */
  (function () {
    var t = '—';
    if (d2_enabled && d2 > 0) {
      var m2 = String(g('d2_auszahl') || '').match(/(?:^|\D)(\d{1,2})\.(\d{4})\s*$/);
      var b2 = m2 ? new Date(parseInt(m2[2], 10), parseInt(m2[1], 10) - 1, 1)
                  : (_finStart ? new Date(_finStart.getTime()) : new Date());
      if (!isNaN(b2.getTime())) { b2.setFullYear(b2.getFullYear() + d2_bindj); t = 'ab ' + b2.toLocaleDateString('de-DE', { month: '2-digit', year: 'numeric' }); }
    }
    st('d2_anschl_ab', t);
  })();
  if (d2_enabled && d2 > 0) {
    st('d2_anschl_rate', fE(_ar_d2_m, 2));
    var _d2_zaer_pct = Math.max(0, (d2_anschl_enable ? (d2_az * 100) : v('d2z')) - v('d2z'));
    var _rs2_disp = (typeof State.rs2 === 'number' ? State.rs2 : d2);
    var _d2_zaer_m = _rs2_disp * (_d2_zaer_pct / 100) / 12;
    var _d2zd = document.getElementById('d2_zaer_display');
    if (_d2zd) {
      if (d2_anschl_enable) {
        _d2zd.textContent = '+' + fP(_d2_zaer_pct, 2) + ' p.a. (Anschluss ' + fP(d2_az * 100, 2) + ' \u2212 Aktuell ' + fP(v('d2z'), 2) + ')';
      } else {
        _d2zd.textContent = 'durchfinanziert';
      }
    }
    st('d2_zaer_m', (d2_anschl_enable ? (fE(_d2_zaer_m, 0) + '/Mon.') : '\u2014'));
  } else {
    st('d2_anschl_rate', '\u2014');
    var _d2zd0 = document.getElementById('d2_zaer_display');
    if (_d2zd0) _d2zd0.textContent = '\u2014';
    st('d2_zaer_m', '\u2014');
  }
  /* v1383-GRENZAUTO: Die Automatik VOR dem Lesen nachziehen, sonst rechnet
     dieser Lauf noch mit dem alten gespeicherten Satz. Still — ein Toast
     bei jedem Rechenlauf waere unbrauchbar. tax.js laedt NACH calc.js,
     deshalb der Funktionstest statt eines direkten Aufrufs. */
  try { if (typeof window._grenzAutoNachziehen === 'function') window._grenzAutoNachziehen(false); } catch (_e) {}
  var grenz=v('grenz')/100;

  /* ═══ v1379-PROG · DIE STEUERWIRKUNG FOLGT DER PROGRESSION ═══════════════
   *
   * Bis hierher stand ueberall `base * grenz`: ein LINEARER Satz auf das
   * steuerliche Ergebnis der Immobilie. Das ist nur dann richtig, wenn das
   * Ergebnis den Steuerpflichtigen NICHT aus seiner Tarifzone traegt.
   *
   * Bei einem Verlust laeuft man die Progression aber HINAB. Gemessen am
   * Tarif 2026 (§ 32a EStG):
   *
   *   zvE 45.000, Verlust 30.000 -> linear 10.080 EUR, echt  8.400 EUR  (-17 %)
   *   zvE 60.000, Verlust 20.000 -> linear  7.740 EUR, echt  7.024 EUR  (-9 %)
   *   zvE 75.000, Verlust 30.000 -> linear 12.600 EUR, echt 11.529 EUR  (-9 %)
   *   zvE 90.000, Verlust 20.000 -> linear  8.400 EUR, echt  8.400 EUR  (0 %)
   *
   * Der Fehler ging IMMER in dieselbe Richtung: die Ersparnis wurde zu hoch
   * ausgewiesen, der Deal also zu gut gerechnet. Und er traf genau die
   * mittleren Einkommen - ab rund 90.000 EUR zvE bleibt man in der
   * Proportionalzone, dort stimmte die lineare Rechnung.
   *
   * Richtig ist die Differenz zweier Tarifberechnungen:
   *     Steuerwirkung = ESt(zvE + Ergebnis) - ESt(zvE)
   *
   * Die Progression wird hier NICHT nachgebaut - das waere ein zweiter
   * Rechenkern. Gerechnet wird mit Tax.calcEStG() aus tax.js, wo der Tarif
   * samt Jahrgang und Stetigkeitspruefung steht.
   *
   * ZWEI RUECKFAELLE, die das alte Verhalten erhalten:
   *   - kein zvE eingegeben  -> ohne Basis ist keine Progression rechenbar
   *   - tax.js nicht geladen -> index.html laedt tax.js NACH calc.js
   * In beiden Faellen gilt weiter `base * grenz`, und `_progAktiv` bleibt
   * false. Der Hinweis im Tab Steuern liest genau dieses Merkmal. */
  var _zveBasis = (function(){ try { var _z = v('zve'); return (_z > 0) ? _z : 0; } catch(_e){ return 0; } })();
  var _progAktiv = false;
  var _progEff   = null;   /* effektiver Satz der Immobilienwirkung, fuer die Anzeige */

  /* ═══ v1898 · DIE PROJEKTION NIMMT DAS zvE DES JAHRES ══════════════════
   *
   * Marcel am 06.10.2026: „zur Projektion, das musst du natuerlich so
   * machen, dass es zu meinen Einstellungen passt, dass wir es eintragen,
   * wenn wir dort Pauschalen haben."
   *
   * GEMESSEN vorher: `_estDelta` rechnete fuer JEDES der bis zu 50 Jahre
   * gegen `_zveBasis` — das EINE Feld `zve`, also das Einkommen von heute.
   * Der Reiter Steuern tut das Richtige schon: `_computeYearTotal`
   * (tax.js:1329) holt sich je Jahr `DealPilotTaxPeriods.getForDateSync()`.
   * Damit zeigten Cashflow-Projektion und Steuer-Reiter fuer dasselbe Jahr
   * verschiedene Steuerwirkungen, sobald Marcel einen Steuerzeitraum
   * eintraegt — und genau dafuer gibt es die Zeitraeume.
   *
   * ES WIRD NICHTS GERATEN: liegt fuer ein Jahr kein Zeitraum vor, gilt
   * weiter das Feld `zve`, und `State.zveHerkunft` haelt fest, welches
   * Jahr aus welcher Quelle kam. Eine Fortschreibung des Einkommens mit
   * irgendeinem Prozentsatz waere eine erfundene Zahl — die gibt es hier
   * nicht; das Einkommen kuenftiger Jahre weiss nur Marcel.
   *
   * Der Stichtag 15.06. ist derselbe, den tax.js verwendet — ein zweiter
   * waere ein zweites Ergebnis. */
  var _zveQuellen = {};
  function _zveJahr(jahr) {
    var _j = (typeof jahr === 'number' && jahr > 1900) ? jahr : new Date().getFullYear();
    /* v2890: derselbe zvE-Weg wie Ergebnisbox und _computeYearTotal
       (tax.js `_dpZveFuerJahr`: Zeitraum des Jahres, sonst letzter frueherer,
       sonst Feld `zve`, sonst das zvE zum eingestellten Grenzsteuersatz).
       Der Block darunter bleibt nur fuer den Fall, dass tax.js fehlt. */
    try {
      if (typeof window._dpZveFuerJahr === 'function') {
        var _zi = window._dpZveFuerJahr(_j);
        if (_zi && _zi.zve > 0) { _zveQuellen[_j] = _zi.quelle; return _zi.zve; }
      }
    } catch (_e0) {}
    try {
      if (window.DealPilotTaxPeriods
          && typeof DealPilotTaxPeriods.getForDateSync === 'function') {
        var _p = DealPilotTaxPeriods.getForDateSync(_j + '-06-15');
        if (_p && typeof _p.zve === 'number' && _p.zve > 0) {
          _zveQuellen[_j] = 'steuerzeitraum';
          return _p.zve;
        }
      }
    } catch (_e) {}
    _zveQuellen[_j] = (_zveBasis > 0) ? 'feld-zve' : 'keine';
    return _zveBasis;
  }

  /* ═══ v1397 · DIE ANDEREN OBJEKTE SENKEN DIE BASIS — HIER AUCH ════════
   *
   * MARCELS FRAGE: "warum steht das noch drin? wollten wir das nicht
   * aendern?" — zum Hinweistext im Tab Steuern, der sagt, die Objekte
   * verschoeben sich gegenseitig nicht die Progression.
   *
   * GEMESSEN: der Satz stimmte seit V276 nur noch zur HAELFTE. `tax.js`
   * rechnet im Tab Steuern laengst saldiert (baseIncome + Bestandssaldo,
   * DANN calcImmoTaxImpact). HIER stand die Saldierung ausdruecklich als
   * "nur Display" — der Aggregator wurde gefragt, die Zahl angezeigt und
   * dann NICHT gerechnet (Kommentar bei der WK-Anzeige, V258-07).
   *
   * Zwei Stellen, zwei Antworten auf dieselbe Frage: der Tab Steuern wies
   * eine andere Steuerwirkung aus als der Cashflow desselben Objekts, und
   * das Portfolio-Cockpit summierte die ungenauere von beiden.
   *
   * WELCHE ZAHL IST DIE RICHTIGE: die saldierte. In der Steuererklaerung
   * fliessen alle Einkuenfte aus V+V zusammen; ein Verlust aus dem frueher
   * gekauften Objekt senkt die Basis, auf der das spaetere seine Ersparnis
   * erzielt. Wer das ignoriert, weist die Ersparnis ZU HOCH aus — immer in
   * dieselbe Richtung, und genau in den mittleren Einkommen am staerksten.
   *
   * GERECHNET WIRD NICHT HIER. `window._dpBestandSaldo` liegt in tax.js,
   * weil dort der Kaufdatums-Filter sitzt (V280: nur Objekte, die vor dem
   * eigenen gekauft wurden und im Bezugsjahr schon bestanden). Die zweite
   * Aggregator-Funktion, `getWKForOtherObjects`, filtert das NICHT — mit
   * ihr kaeme hier eine andere Zahl heraus als im Tab Steuern. Genau diese
   * Dublette waere der naechste stille Widerspruch.
   *
   * RUECKFALL 0: ist der Aggregator-Cache noch nicht geladen, wird nicht
   * saldiert und es gilt das bisherige Verhalten. Lieber unveraendert als
   * halb saldiert — eine Zahl, die je nach Ladezustand springt, ist
   * schlimmer als eine, die bekannt konservativ ist. */
  var _bestandSaldo_w = 0;     /* der tatsaechlich angewandte Saldo */
  var _bestandAnz_w   = 0;     /* wie viele Objekte darin stecken */
  /* ═══ v1398 · EIN SALDO, DER ZU SPAET KOMMT, IST EIN FALSCHER ══════════
   *
   * GEMESSEN als Folge von v1397: `_dpBestandSaldo` liest NUR den Cache des
   * WK-Aggregators. Laeuft calc() bevor der geladen ist — und beim ersten
   * Oeffnen eines Objekts ist das der Regelfall — kommt 0 zurueck, und der
   * Cashflow nach Steuer faellt ZU GUT aus. An drei Objekten gerechnet:
   * 24.607 statt 20.894 Euro, also 17,77 Prozent.
   *
   * Schlimmer als der Betrag ist, dass nichts nachzieht: `tax.js` hat dafuer
   * `_ensureBestandDataAndRerender`, `calc.js` hatte nichts. Die zu gute
   * Zahl waere stehengeblieben, bis der Nutzer irgendetwas anfasst.
   *
   * WARUM KEIN `.then(calcNow)` AM VORHANDENEN loadAll: dort steht seit
   * v730 eine ausdrueckliche Warnung vor der Render-Schleife
   * POST steuer-snapshot -> loadAll -> GET -> Re-Render -> POST. Ein
   * Neurechnen an dieser Stelle wuerde sie wieder schliessen.
   *
   * DESHALB DER MERKER, UND ZWAR VOR DEM LADEN GESETZT: es gibt genau
   * EINEN Nachlauf je Sitzung. Schlaegt das Laden fehl, wird es nicht
   * wiederholt — lieber einmal ohne Saldo rechnen als in einer Schleife
   * haengen. */
  function _bestandEinmalNachladen() {
    try {
      if (window._dpBestandNachgeladen) return;
      if (!window.DealPilotWKAggregator
          || typeof window.DealPilotWKAggregator.loadAll !== 'function') return;
      var _c = (typeof window.DealPilotWKAggregator.getAllObjectsWithWK === 'function')
        ? window.DealPilotWKAggregator.getAllObjectsWithWK() : null;
      /* Cache ist da: nichts nachzuladen, und kuenftig auch nicht pruefen. */
      if (Array.isArray(_c) && _c.length > 0) { window._dpBestandNachgeladen = true; return; }
      window._dpBestandNachgeladen = true;   /* VOR dem Laden — genau ein Anlauf */
      window.DealPilotWKAggregator.loadAll(false).then(function () {
        if (typeof calcNow === 'function') setTimeout(calcNow, 120);
      }).catch(function () {});
    } catch (_e) {}
  }

  function _bestandSaldo(jahr) {
    try {
      if (typeof window._dpBestandSaldo !== 'function') return 0;
      var _j = (typeof jahr === 'number' && jahr > 1900)
        ? jahr : new Date().getFullYear();
      var _s = window._dpBestandSaldo(_j);
      /* Kein Saldo kann zweierlei heissen: es gibt keine Vorobjekte, oder
         die Daten sind noch nicht da. Nur im zweiten Fall wird nachgeladen. */
      if (!_s) _bestandEinmalNachladen();
      return (typeof _s === 'number' && isFinite(_s)) ? _s : 0;
    } catch (_e) { return 0; }
  }
  function _estDelta(base, jahr) {
    var _lin = base * grenz;
    /* v1898: das zvE DIESES Jahres, aus den Steuerzeitraeumen wenn
       hinterlegt, sonst das Feld `zve`. Siehe Block „DIE PROJEKTION NIMMT
       DAS zvE DES JAHRES". */
    var _zveJ = _zveJahr(jahr);
    if (!(_zveJ > 0)) return _lin;
    if (typeof Tax === 'undefined' || !Tax || typeof Tax.calcEStG !== 'function') return _lin;
    try {
      var _sal = _bestandSaldo(jahr);
      /* Uebersteigt der Verlust der Vorobjekte das zvE, ist die Basis null —
         nicht negativ. Ein negatives zvE gibt es im Tarif nicht. */
      var _bas = _zveJ + _sal;
      if (!(_bas > 0)) _bas = 0;
      /* v2891: die ganze Last (ESt + Soli + Kirchensteuer, Splitting) aus
         den Steuerangaben - derselbe Kern wie die Ergebnisbox. */
      var _last = (typeof Tax.steuerLast === 'function')
        ? function (z) { return Tax.steuerLast(z, jahr).gesamt; }
        : function (z) { return Tax.calcEStG(z, jahr); };
      var _vor  = _last(_bas);
      var _nach = _last(Math.max(0, _bas + base));
      var _d = _nach - _vor;
      if (!isFinite(_d)) return _lin;
      _progAktiv = true;
      if (_sal !== 0) {
        _bestandSaldo_w = _sal;
        try {
          _bestandAnz_w = (typeof window._dpBestandAnzahl === 'function')
            ? (window._dpBestandAnzahl(_j2(jahr)) || 0) : 0;
        } catch (_e2) { _bestandAnz_w = 0; }
      }
      return _d;
    } catch (_e) { return _lin; }
  }
  function _j2(jahr) {
    return (typeof jahr === 'number' && jahr > 1900) ? jahr : new Date().getFullYear();
  }

  /* mand v804: Halter-Regime — Privat/GbR = ESt nach Progression, GmbH/UG = KSt(+GewSt), KEINE Erstattung bei Verlust */
  var _mandRate = (function(){ try{ if(window.DealPilotMandanten && DealPilotMandanten.effRate){ var _r=DealPilotMandanten.effRate(); return (_r!=null && isFinite(_r)) ? _r : null; } }catch(_e){} return null; })();
  /* v2984 · Steuer der Gesellschaft aus EINEM Kern (ueberfuehrung-kern.js
     steuerReihe/tracker) — KSt + Soli mit Verlustvortrag (§ 10d EStG),
     GewSt mit Kuerzung § 9 Nr. 1 GewStG, Abrundung, eigenem Vortrag. Vorher
     hier max(0, Ergebnis) × Satz OHNE Vortrag, im Steuer-Reiter MIT — zwei
     Zahlen fuer dasselbe Jahr (Pruefbericht 27.10.2026, Befund 11).
     Der Tracker beginnt neu, sobald eine Schleife wieder beim ersten Jahr
     anfaengt. Grundsteuer (Feld `grundsteuer`, je Monat) = Kuerzung § 9 Nr. 1 S. 1
     ab EZ 2025. Zins eines Gesellschafterdarlehens ist Betriebsausgabe. */
  var _mandParams = (function(){ try { return (window.DealPilotMandanten && DealPilotMandanten.steuerParameter) ? DealPilotMandanten.steuerParameter() : null; } catch(_e){ return null; } })();
  var _gesK = window.DealPilotUeberfuehrungKern || null;
  var _gesTracker = (_mandParams && _gesK) ? _gesK.tracker(_mandParams) : null;
  /* v3268 · einfache Kuerzung § 9 Nr. 1 S. 1 GewStG aus dem GRUNDSTEUERWERT (ab EZ 2025
     0,11 %), nicht mehr aus dem Grundsteuerbetrag (der hier zudem mit × 12 lief, obwohl
     #grundsteuer ein Jahresbetrag ist). Leer = keine Kuerzung (Kern meldet es). */
  var _gesGrundsteuerJ = v('grundsteuer');   /* v3684: Grundsteuer-Betrag je Jahr (§ 9 Nr. 1 S. 1 GewStG ab EZ 2025), v3268 nahm faelschlich den Grundsteuerwert */
  var _gesGdZins = (function(){
    try {
      var _ud = JSON.parse(g('ueberf_daten') || 'null');
      var _gd = _ud && _ud.gd;
      if (_gd && _gd.betrag > 0 && _gd.zinsPct > 0) return _gd.betrag * _gd.zinsPct / 100;
    } catch(_e){}
    return 0;
  })();
  State._gesGdZins = _gesGdZins;
  /* v3268 · GbR: nur der eigene Anteil des Nutzers geht in seine ESt
     (mandanten.js anteil(), ueber tax.js _dpGbrAnteil). Privat = 1, dann
     wird nicht multipliziert. GmbH/UG: die Zinsen des Jahres gehen als
     Entgelte fuer Schulden in die Hinzurechnung § 8 Nr. 1 GewStG (Kern). */
  var _gbrAnt = (function(){ try { return (typeof window._dpGbrAnteil === 'function') ? window._dpGbrAnteil() : 1; } catch(_e){ return 1; } })();
  function _mtx(base, jahr, zinsen){
    if (_mandRate == null) return _estDelta(_gbrAnt !== 1 ? base * _gbrAnt : base, jahr);
    if (_gesTracker) return _gesTracker.steuer(base - _gesGdZins, (typeof jahr === 'number' ? jahr : 0), _gesGrundsteuerJ, (Number(zinsen) || 0) + _gesGdZins).steuer;
    return Math.max(0, base) * _mandRate;
  }
  /* v813-3b → v2984: Hier wurde im Stichtagsjahr das Ergebnis des
     Gesellschaftsobjekts noch einmal geteilt und der „Privat-Anteil" mit ESt
     inkl. Erstattung besteuert. Das Gesellschaftsobjekt ist durch kaufdat =
     Stichtag aber schon anteilig (anteilig.js) — gemessen bei Stichtag
     01.07.2026: Ergebnis −3.000 € -> −630 € ESt-Erstattung aus einem
     GmbH-Verlust. Der private Teil gehoert ausschliesslich dem Privatobjekt.
     Jetzt: das Gesellschaftsobjekt kennt nur Gesellschaftssteuer; Jahre vor
     dem Stichtag haben dort kein Ergebnis. */
  function _mtxYear(base, calYear, zinsen){
    try {
      if (g('obj_herkunft') === 'ueberfuehrung' && _mandRate != null) {
        var _hs = g('halter_seit');
        if (_hs && /^\d{4}-\d{2}-\d{2}$/.test(_hs) && typeof calYear === 'number' && calYear < parseInt(_hs.slice(0,4), 10)) return 0;
      }
    } catch (_e) {}
    return _mtx(base, calYear, zinsen);
  }
  var _calYearBase = (function(){ try { if (window.DealPilotAnteilig && DealPilotAnteilig.getBaseYear){ var _y = DealPilotAnteilig.getBaseYear(); if (_y) return _y; } } catch(_e){} return (new Date()).getFullYear(); })();
  var zins_j=(d1_zm+d2_zm+_dwA.zm)*12, tilg_j=(d1_tm+d2_tm+_dwA.tm)*12;   /* v3215: + weitere Darlehen ab Kauf */
  // V63.49: Bei Tilgungsaussetzung läuft parallel eine Bausparrate als Sparbeitrag.
  // Der ist KEIN steuerlich abziehbarer Aufwand, aber ein Liquiditätsabfluss —
  // ähnlich wie Tilgung. Wir behandeln ihn analog zur Tilgung im CF.
  var bspar_y = (State.bsparRate_m || 0) * 12;
  // V63.35: Excel-Logik strikt — umlagef. BWK ist durchlaufender Posten.
  // CF rechnet auf NKM+ZE (nkm_j) gegen NUR den nicht-umlagef. Anteil der BWK.
  // bwk = ul + nul bleibt für NMR-Anzeige & Bewirt-Quote erhalten.
  var bwk_cf = nul;
  /* v1898: der STEUERLICHE Bewirtschaftungsabzug — ohne Mietausfallwagnis.
     Begruendung oben am Block „DAS MIETAUSFALLWAGNIS IST KEIN
     WERBUNGSKOSTENABZUG". */
  var bwk_st = nul_st;
  // V63.40: User-Wunsch — CF v.St. ist IMMER nach Tilgung (Banker-Sicht).
  // cf_operativ wird intern für Steuerbemessung gebraucht (Tilgung steuerlich nicht abziehbar).
  var cf_operativ = nkm_j - bwk_cf - zins_j;          // intern: vor Tilg, für CF
  /* v1898: die Steuerbemessung laeuft gegen bwk_st, nicht gegen bwk_cf.
     Ohne Mietausfall sind beide Zahlen identisch. */
  var zve_immo = (nkm_j - bwk_st - zins_j) - afa;
  /* v2891 · DAS VOLLE JAHR KENNT AUCH SANIERUNG UND INVENTAR.
     Bis v2890 fehlten hier Erhaltungsaufwand, anschaffungsnahe Kosten und die
     Moebel-AfA, die der Tab Steuern im selben Jahr abzieht - der Cashflow
     nach Steuern des vollen Jahres (Score, Kacheln) lag dadurch neben der
     Jahreskarte. Genommen wird die Rechnung des Tabs fuer das erste Jahr
     (_computeAutoForYear), ohne die Kueche: die steckt oben schon in afa. */
  try {
    if (typeof _computeAutoForYear === 'function') {
      var _a0 = _computeAutoForYear(0, _calYearBase) || {};
      var _zwk = (Number(_a0.erhaltungsaufwand) || 0) + (Number(_a0.anschaffungsnah) || 0)
               + Math.max(0, (Number(_a0.sonst_bewegl_wg) || 0) - (afa_kueche || 0));
      if (isFinite(_zwk) && _zwk > 0) zve_immo -= _zwk;
    }
  } catch (_eZ) {}
  /* v3314 · N157 · das Steuerjahr des heutigen vollen Jahres: Ankauf -> Kaufjahr, Bestand ->
     laufendes Jahr (Regel an EINER Stelle: DealPilotAnteilig.steuerjahrHeute). Bis v3313 stand
     hier immer _calYearBase (Kaufjahr) - Westerfeldstr. (Kauf 01.01.2025) rechnete 2026 noch mit
     dem zvE des Zeitraums 2023-2025 und dem Saldo 2025. Nur das Steuerjahr wechselt (Tarif,
     zvE des Jahres, Saldo der uebrigen Objekte); das Ergebnis des Objekts bleibt das volle Jahr. */
  var _stJahrInfo = (function () {
    try { if (window.DealPilotAnteilig && DealPilotAnteilig.steuerjahrHeute) return DealPilotAnteilig.steuerjahrHeute(new Date().getFullYear()); } catch (_e) {}
    var _n = new Date().getFullYear();
    return (_calYearBase >= _n) ? { jahr: _calYearBase, art: 'kaufjahr', text: 'Steuerwirkung ' + _calYearBase + ', Kaufjahr' }
                                : { jahr: _n, art: 'laufend', text: 'Steuerwirkung ' + _n + ', laufendes Jahr' };
  })();
  var steuer   = _mtxYear(zve_immo, _stJahrInfo.jahr, zins_j);
  /* v3314 · N157 (2) · Sind Steuerzeitraeume und Snapshots der uebrigen Objekte (noch) nicht da,
     ist diese Steuer VORLAEUFIG - storage.js wartet dann mit dem Speichern bzw. ueberschreibt
     _kpis_cf_ns nicht. Gesellschaften (KSt) haengen an keinem der beiden. */
  var _stVorlaeufig = false;
  try {
    if (_mandRate == null && window.DpSteuerGrundlagen && typeof DpSteuerGrundlagen.status === 'function') {
      _stVorlaeufig = DpSteuerGrundlagen.status() !== 'bereit';
    }
  } catch (_eV) {}

  /* v1379-PROG · DER EFFEKTIVE SATZ, den dieses Objekt tatsaechlich traegt.
     Er weicht vom eingegebenen Grenzsteuersatz ab, sobald das Ergebnis den
     Steuerpflichtigen aus seiner Tarifzone traegt. Genau diese Zahl erklaert
     dem Nutzer, warum seine Ersparnis kleiner ist als sein Grenzsteuersatz -
     ohne sie sieht es nach einem Rechenfehler aus. */
  _progEff = (_progAktiv && Math.abs(zve_immo) > 0.5) ? (steuer / zve_immo) : null;
  try { _progHinweisZeichnen(zve_immo, steuer, grenz, _progEff, (_zveJahr(_stJahrInfo.jahr) || _zveBasis) + _bestandSaldo_w, _bestandSaldo_w, _bestandAnz_w); } catch (_e) {}   /* v3314: zvE des Steuerjahres, nicht das Feld */

  // Öffentliche Werte: alle nach Tilgung (Banker) und nach BSV-Sparrate
  var cf_op = cf_operativ - tilg_j - bspar_y;          // CF v.St. NACH Tilgung & BSV
  var cf_ns = cf_op - steuer;                          // CF n.St. NACH Tilgung & BSV
  var cf_m  = cf_op / 12;
  var cf_ns_m = cf_ns / 12;
  st('zve_cf',fE(zve_immo,0,true));
  st('steuer_j',fE(-steuer,0)+(steuer<0?' (Erstattung)':' (Belastung)'));
  // V231: DSCR zentral via Dscr.compute() — Single Source of Truth
  // BSV-Sparrate fließt als wirtschaftlicher Tilgungsersatz in den Schuldendienst
  // (konsistent mit deal-kpis.js und Cashflow-Box).
  var bsv_in_kd = _d1IsAussetzung ? bspar_y : 0;
  var _dscrMain = window.Dscr.compute({
    nkm_j:  nkm * 12,    // NKM × 12 = Jahres-Kaltmiete
    ze_j:   ze  * 12,    // Zuschläge × 12 (Stellplatz etc.)
    zins_j: zins_j,
    tilg_j: tilg_j,
    bsv_j:  bsv_in_kd,
    bwk_cf: bwk_cf
  });
  /* v3031 · DSCR massgeblich NETTO: Bankpraxis: Kapitaldienstfaehigkeit am Reinertrag (Miete minus nicht umlagefaehige Bewirtschaftungskosten) / Kapitaldienst. Brutto bleibt als Zusatzangabe. */
  var noi_dscr    = _dscrMain.noi_netto;   /* Reinertrag */
  var kd_dscr     = _dscrMain.kd;
  var dscr        = _dscrMain.netto;
  var dscr_netto  = _dscrMain.netto;
  var dscr_brutto = _dscrMain.brutto;
  /* v2240 · Alle Ampeln folgen den persoenlichen Mindest-Schwellen
     (Einstellungen -> DealPilotSchwellen.get(); Vorgabe 1,2 / 90 / 0).
     Die Einstufung macht der Kern (Dscr.classify), die Schwellen bringt
     der Aufrufer mit. */
  var _sw = window.DealPilotSchwellen ? DealPilotSchwellen.get() : null;
  var dscrLabel = Dscr.label(dscr, _sw);
  var dscrCls   = Dscr.kpiCls(dscr, _sw);
  var dscrEl=document.getElementById('bank-dscr-t');
  if(dscrEl)dscrEl.innerHTML='DSCR: <span class="dscr-badge '+dscrCls+'">'+dscr.toFixed(2).replace('.',',')+'</span> '+dscrLabel;
  var bankItem2=dscrEl&&dscrEl.closest('.bank-item');
  if(bankItem2)bankItem2.className='bank-item '+Dscr.bankItemCls(dscr, _sw);
  // Detail-Text: bei BSV explizit anzeigen
  /* v3031: Reinertrag statt Mieteinnahmen im Zaehler, Brutto als Zusatz */
  var dscrDetail = 'Reinertrag '+fE(noi_dscr)+' (Miete abzgl. nicht umlagef\u00e4higer Kosten) / Kapitaldienst '+fE(kd_dscr)+' p.a.';
  if (bsv_in_kd > 0) dscrDetail += ' (Zins '+fE(zins_j,0)+' + BSV-Sparrate '+fE(bsv_in_kd,0)+')';
  dscrDetail += ' | ohne Kosten (brutto): '+fN(dscr_brutto,2);
  st('bank-dscr-d', dscrDetail);
  st('bank-zaer-d','Anschluss kalkuliert bei '+fP(v('anschl_z'),1)+' → '+fE(ar,0)+'/Mon. (Risiko: '+fE(zaer_m,0)+'/Mon.)');
  // LTV bank item coloring
  var bi_ltv=document.getElementById('bi-ltv');
  var _ekValEarly = v('ek') || 0;
  if(bi_ltv){
    /* v2202 · gleiche LTV-Skala wie Hilfe, Kennzahlen-Bewertung, Bank-Charts, PDF und Karte (85/100) - hier stand 80/90 */
    /* v2240 · Grenzen aus den Einstellungen: gruen bis max_ltv (Vorgabe 90), gelb bis 100, darueber rot */
    var _ltvG = _sw ? _sw.ltvGruen : 90, _ltvR = _sw ? _sw.ltvRot : 100;
    var _ltvGt = String(_ltvG).replace('.', ','), _ltvRt = String(_ltvR).replace('.', ',');
    var ltv_ok=ltv<=_ltvG,ltv_warn=ltv<=_ltvR;
    bi_ltv.className='bank-item '+(ltv_ok?'ok':ltv_warn?'warn':'bad');
    st('bank-ltv-t','LTV: '+fP(ltv,1)+' '+(ltv_ok?'✓ Solide (bis '+_ltvGt+' %)':ltv_warn?'⚠ Erhöht ('+_ltvGt+' bis '+_ltvRt+' %)':'✗ Kritisch (über '+_ltvRt+' %)'));
    // V63.37: Detail-Text richtet sich nach LTV-Bezugsgröße
    st('bank-ltv-d','Darlehen '+fE(d_total)+' / '+ltv_basis_label+' '+fE(ltv_basis)+' · Eigenkapital '+fE(_ekValEarly));
  }
  // Zaer bank item coloring
  var bi_zaer=document.getElementById('bi-zaer');
  if(bi_zaer){bi_zaer.className='bank-item '+(zaer_pct<=1.5?'ok':zaer_pct<=3?'warn':'bad');}
  // Vermstand coloring
  var bi_verm=document.getElementById('bi-verm');
  var vmst=g('vermstand');
  if(bi_verm){
    var vok=vmst==='Vollvermietet';
    bi_verm.className='bank-item '+(vok?'ok':'warn');
    st('bi-verm-t',vmst==='Vollvermietet'?'✓ Vollständig vermietet':vmst);
    st('bi-verm-d',vok?'Nachgewiesene Mieterträge als stabile Einnahmebasis':'Leerstand erhöht das Risiko, Vermietung empfohlen');
  }
  // V63.35: NMR auf Eigentümer-Sicht — NKM minus nicht-umlagef. (UL ist neutral, durchlaufend)
  var bmy=kp>0?nkm_j/kp*100:0,nmy=gi>0?(nkm_j-bwk_cf)/gi*100:0;
  var fak=nkm_j>0?kp/nkm_j:0;
  var ekvBase = v('ek');
  // V63.35.1: Die Checkbox "ek_inkl_nk" steuert ab jetzt NUR noch den LTV-Bezug
  // (oben verwendet als _ekInklNkLtv → ltv_basis). Die EK-Rendite und Equity Multiple
  // basieren konsequent auf dem tatsächlich eingesetzten Eigenkapital (Mieter-Sicht).
  // Vorher erhöhte die Checkbox ekv um die KNK, was die EK-Rendite künstlich verzerrt hat.
  var ekv = ekvBase;
  // Erwerbsnebenkosten = gi - kp (alles außer Kaufpreis selbst) — für Anzeigezwecke
  var nk_total = Math.max(0, gi - kp);
  /* v3006 · Derselbe Wertpuffer wie oben (wp, v2996): eine Marktpreisindikation aus
     Angebotspreisen traegt keinen. Bis v3005 rechnete der Score (K.wp_kpi, DealScore
     „Potenzial") und das Bank-PDF („Sofortiger Wertpuffer") ihn trotzdem mit, waehrend
     die Kachel ihn ausblendete - zwei Antworten auf dieselbe Frage. */
  var wp_kpi=(svw>0 && _svwHerk !== 'indikation' && _svwHerkExpl)?svw-kp:0;   /* v4900 · ohne Herkunft kein Wertpuffer aus dem Feld */
  /* v4420 · Marcel 24.11.2026 („ja ändern, so dass es passt“): Score, Kachel und PDF rechnen den Wertpuffer mit DEMSELBEN
     Wert. Stammt die Wertangabe im Reiter Objekt aus einem Marktbericht und weicht vom maßgebenden Objektwert
     (State.wert_anker, Stichtag v4390) ab, gilt der maßgebende Wert gegen den Kaufpreis (Demostraße 5: 130.000 − 145.000).
     Bis v4390 tat das nur die Kachel (r-wpuff), der Score blieb beim Formularfeld. Backend: objektRechnung.js liest
     denselben Wert aus dem gespeicherten _wert_anker (storage.js). */
  try { var _waK = State.wert_anker; if (_waK && _waK.wert > 0 && svw > 0 && /^(marktbericht|indikation)$/.test(_svwHerk || '') && Math.abs(_waK.wert - svw) > 1) wp_kpi = _waK.wert - kp; } catch (_eWk) {}
  /* v4580 · dieselbe Rangfolge wie wert_basis (v2996): eine Wertangabe ohne Gutachten oder Bankbewertung (Herkunft „eigene“, auch ohne
     Auswahl) tritt hinter den Marktbericht zurück. Gemessen Westerfeldstr. 146: Feld 567.000 € ohne Herkunft (Demodaten), Anker 740.000 €,
     Wertpuffer und Investment-PDF nannten trotzdem +22.000 € und „Marktwert (eigene Schätzung)“. */
  try { var _waE = State.wert_anker; if (_waE && _waE.wert > 0 && svw > 0 && !/^mpi/.test(_waE.art || '') && (_svwHerk === 'eigene' || !_svwHerkExpl)) wp_kpi = _waE.wert - kp; } catch (_eWe) {}
  var btj=parseInt(g('btj')||'15');   /* w1 29.11.2026: Vorgabe 15 statt 20 (Marcel), einheitlich mit dem 15-Jahres-Cashflow */
  /* v5110 GG6 · Marcel 26.11.2026 (Betrachtungszeitraum 15, die Steuer wird laenger angezeigt): bei leerem Feld rechnete die
     App still mit 20 Jahren, das Feld zeigte nichts. Jetzt steht der gerechnete Wert im Feld. Keine Rechenaenderung. */
  try { var _btjF = document.getElementById('btj'); if (_btjF && !String(_btjF.value || '').trim() && document.activeElement !== _btjF) _btjF.value = String(btj); } catch (_eBtj) {}
  State._btjFeld = btj; btj = dpBtjEffektiv(btj);   /* v5290f5 · reicht der Zeitraum nicht bis heute, läuft er ab heute weiter */
  /* v816-CUT: Privat-Objekt-Cut bei Ueberfuehrung. Gated ueber Feld 'ueberf_ende' (Datum).
     Kappt btj auf volle Jahre bis zum Stichtagsjahr; letztes Jahr wird anteilig (Monat/12) gerechnet.
     OHNE ueberf_ende bleibt alles unveraendert (active=false, factor=1). */
  var _v816cut = { active: false, factor: 1 };
  (function(){
    try {
      var _ue = g('ueberf_ende');
      if (!_ue || !/^\d{4}-\d{2}-\d{2}$/.test(_ue)) return;
      /* v2212 · Nur das PRIVAT-Objekt endet am Stichtag. Der Assistent gibt
         das Datum auch dem neuen Gesellschaftsobjekt (v816h) - dort ist es
         der BEGINN. Gekappt wurde trotzdem: Startjahr = Stichtagsjahr ->
         eine einzige Zeile. Gemessen 14.10.2026 an 2026-1007 und 2026-1008
         (Betrachtungszeitraum 15, Projektion 1 Jahr). */
      if (String(g('obj_herkunft') || '') === 'ueberfuehrung') return;
      var _ueY = parseInt(_ue.slice(0,4),10), _ueM = parseInt(_ue.slice(5,7),10);
      if (!_ueY || !_ueM || _ueM < 1 || _ueM > 12) return;
      /* Startjahr = WU/kaufdat (gleiche Quelle wie Projektion). */
      var _startY = null;
      try { if (window.DealPilotAnteilig && DealPilotAnteilig.getBaseYear) { var _by = DealPilotAnteilig.getBaseYear(); if (_by) _startY = _by; } } catch(_e){}
      if (_startY == null) _startY = (new Date()).getFullYear();
      if (_ueY < _startY) return;                 /* Stichtag vor Start -> kein sinnvoller Cut */
      var _fullYears = _ueY - _startY;            /* volle Jahre vor dem Stichtagsjahr */
      /* v2984 · Hier stand factor = Monat/12. Die Gesellschaft rechnet ab dem
         Stichtagsmonat (13 − Monat)/12 (anteilig.js) — zusammen 13/12, ein Monat
         doppelt (Stichtag 01.01. -> privat 1/12 + Gesellschaft 12/12). Privat
         endet jetzt mit (Monat − 1)/12; liegt der Stichtag im Kaufjahr, relativ
         zu dessen aktiven Monaten. Bei 0 privaten Monaten endet die Reihe mit
         dem Vorjahr (keine Nullzeile). */
      var _privM = _ueM - 1, _fac, _lastIdx;
      if (_fullYears === 0) {
        var _wuIso = g('wirtschaftlicher_uebergang') || g('kaufdat') || '';
        var _km = /^\d{4}-\d{2}/.test(_wuIso) && parseInt(_wuIso.slice(0,4),10) === _ueY ? parseInt(_wuIso.slice(5,7),10) : 1;
        var _akt = 13 - _km, _pm = Math.max(0, _ueM - _km);
        if (!(_pm > 0)) return;                   /* privat nie gehalten */
        _lastIdx = 1; _fac = _pm / _akt;
      } else if (_privM === 0) {
        _lastIdx = _fullYears; _fac = 1;
      } else {
        _lastIdx = _fullYears + 1; _fac = _privM / 12;
      }
      if (_lastIdx < 1) return;
      if (_lastIdx < btj) btj = _lastIdx;         /* nur kappen, nie verlaengern */
      _v816cut.active = true;
      _v816cut.factor = (btj === _lastIdx) ? _fac : 1;   /* Anteil des letzten (Stichtags-)Jahres */
      _v816cut.lastYear = btj;
      _v816cut.stichtagJahr = _ueY;
    } catch(_e){}
  })();
  /* v2984: tax.js liest denselben Schnitt (Steuer-Reiter im Stichtagsjahr) */
  try { if (window.State) State._v816cut = { active: _v816cut.active, factor: _v816cut.factor, lastYear: _v816cut.lastYear, cal: _v816cut.active ? (_calYearBase + _v816cut.lastYear - 1) : null }; } catch (_e) {}
  var mstg=v('mietstg')/100,wstg=v('wertstg')/100,kstg=v('kostenstg')/100;
  // V109 BUG-FIX: State.wstg + Co. waren nie gesetzt — bank-charts.js (und andere Module die
  // window.State lesen) bekamen `undefined` und nutzten Fallback 0.015 (1,5%). Folge: bei
  // Wertsteigerung 2 % zeigte der Vermögensaufbau-Chart 220k × 1.015^btj statt 220k × 1.02^btj —
  // also etwa 255k statt 268k bei 10 Jahren.
  State.wstg = wstg;
  /* v4300 · Marcel 24.11.2026 „vom vorhandenen tatsaechlichen Wert ausgehen“: im Bestand beginnt die Projektion im Kaufjahr,
     der Bericht bewertet heute. Bisher stand der Berichtswert im KAUFJAHR und wuchs bis heute weiter (Demostrasse: 2026
     zeigte 111.000 x 1,015^2 statt des Berichtswerts). Jetzt Jahr 1 = Berichtswert / (1 + wstg)^(Berichtsjahr - Kaufjahr),
     alle Stellen mit wert_basis x (1 + wstg)^(y - 1) treffen damit im Berichtsjahr genau den Bericht. */
  try {
    var _wa = State.wert_anker, _wa0 = (window.DealPilotAnteilig && DealPilotAnteilig.getBaseYear) ? DealPilotAnteilig.getBaseYear() : null;
    /* v4390 · Stichtag kann auch VOR dem Kaufjahr liegen: dann vorwärts auf das Basisjahr fortschreiben */
    if (_wa && _wa.jahr && _wa0 && _wa.jahr !== _wa0 && Math.abs(_wa.jahr - _wa0) <= 40 && wstg > -0.5) {
      wert_basis = _wa.wert / Math.pow(1 + wstg, _wa.jahr - _wa0);
      State.wert_basis = wert_basis; _wa.basis_jahr = _wa0;
      State.wert_basis_text = (State.wert_basis_text || 'Marktbericht') + ' (Stichtag ' + _wa.jahr + '), auf ' + _wa0 + (_wa.jahr > _wa0 ? ' zurückgerechnet' : ' fortgeschrieben');
    }
  } catch (_eWa) {}
  State.mstg = mstg;
  State.kstg = kstg;
  State.btj  = btj;
  var exit_r=(v('exit_bmy')||5)/100;
  // V23: Mietsteigerung — Detail-Modus nutzt Treppe statt Compound %.
  // Toggle berücksichtigt: NKM wächst immer, zE wächst nur wenn Toggle "appliesToZE" gesetzt.
  var _mFac = (window.MietEntwicklung && typeof MietEntwicklung.factor === 'function')
              ? function(y){ return MietEntwicklung.factor(y); }
              : function(y){ return Math.pow(1+mstg, y); };
  var _meIncludesZE = (window.MietEntwicklung && typeof MietEntwicklung.appliesToZE === 'function')
                      ? MietEntwicklung.appliesToZE() : false;
  // Jährliche Werte — NKM und zE getrennt wachsen lassen
  function _nkmJYear(y) {
    return nkm * 12 * _mFac(y) + ze * 12 * (_meIncludesZE ? _mFac(y) : 1.0);
  }
  function _wmJYear(y) {
    // Warmmiete = NKM-Anteil-wachsend + zE-Anteil + umlagef × kostenstg
    return _nkmJYear(y) + uf * 12 * Math.pow(1+kstg, y);
  }
  var nkm_exit = _nkmJYear(btj);
  var exit_vkp=exit_r>0?nkm_exit/exit_r:0;
  // V63.41: Sauberer Annuitäten-Loop für die Vermögenszuwachs-Berechnung.
  // Start mit Initial-Darlehen d1, läuft bis btj. Während Bindung mit d1z, danach mit az_eff.
  // V63.58: Bei Tilgungsaussetzung mit BSV muss die Sparrate als CF-Abfluss UND
  //   das aufgebaute Sparguthaben als eigene Vermögensposition berücksichtigt werden.
  // V63.60: Anschluss-Logik korrigiert — bei 'after_ezb'/'never' bleibt RS voll
  //   (Sparguthaben bleibt im Vertrag gebunden, wird NICHT Sondertilgung), Sparrate läuft weiter.
  /* v3092 · N100 · Sonderumlagen der WEG: einmalige Ausgabe im Jahr der Fälligkeit (BGH V ZR 257/16,
     § 28 Abs. 3 WEG - der Erwerber schuldet, was nach dem Eigentumswechsel fällig wird). Nur Liquidität:
     CF v. St. und n. St. sinken, die Steuer der Projektion bleibt unberührt (Werbungskosten erst bei
     Verwendung durch die Gemeinschaft, BFH IX R 19/24 - das ist ein Vorschlag im Steuer-Reiter, keine
     Automatik). Nicht in bwk_cf_y: DSCR je Jahr misst den laufenden Betrieb, keine Einmalzahlung. */
  var _suJahr = {};
  try { if (window.DpSonderumlage && typeof DpSonderumlage.jeJahr === 'function') _suJahr = DpSonderumlage.jeJahr() || {}; } catch (_suE) { _suJahr = {}; }
  /* v3214 · N137 · W-15: geplante Sanierungen spaeterer Jahre (sanierung-plan.js) - einmalige Ausgabe im Jahr
     des Eintrags, wie die Sonderumlage. NICHT in gi (Gesamtinvestition) und nicht in die Beleihung (Marcel
     08.11.2026). Die Steuer dazu rechnet tax.js _computeAutoForYear (Erhaltung / Herstellung). */
  var _spJahr = {};
  try { if (window.DpSanierungPlan && typeof DpSanierungPlan.jeJahr === 'function') _spJahr = DpSanierungPlan.jeJahr() || {}; } catch (_spE) { _spJahr = {}; }
  /* v3992 · F6 Marcel 23.11.2026: Disagio und Bereitstellungszinsen je Darlehen (Kern js/finanzierungskosten.js,
     Felder ab Detailgrad Experte). Je Kalenderjahr: wk = Werbungskosten (mindern die Steuer), cf = Einmalzahlung
     (Disagio aus Eigenkapital im Jahr der Auszahlung, Bereitstellungszinsen im Jahr der Zahlung). Zins, Rate und
     Restschuld bleiben auf dem Nennbetrag. Ohne Eingabe ist _fkJahr leer und nichts aendert sich.
     Die Sondertilgung ist nur ein vertragliches Recht (d1_st_pct/d2_st_pct) und wird NICHT eingerechnet. */
  var _fkJahr = {};
  State.fk = null;
  try {
    if (window.DpFinanzierungskosten) {
      var _fkL = [{ name: 'Darlehen I', betrag: d1, kurs: g('d1_kurs'), bindj: bindj, aus: g('d1_auszahl'), zusage: g('d1_vertragsdatum'), bz_frei: g('d1_bz_frei'), bz_satz: g('d1_bz_satz') }];
      if (d2_enabled && d2 > 0) _fkL.push({ name: 'Darlehen II', betrag: d2, kurs: g('d2_kurs'), bindj: d2_bindj, aus: g('d2_auszahl') || g('d1_auszahl'), zusage: g('d2_vertragsdatum'), bz_frei: g('d2_bz_frei'), bz_satz: g('d2_bz_satz') });
      (function () {
        var _raw = []; try { _raw = JSON.parse(g('darlehen_weitere') || '[]'); } catch (_x) { _raw = []; }
        if (!Array.isArray(_raw)) return;
        _raw.forEach(function (e, i) {
          if (!e || !(DpFinanzierungskosten.zahl(e.betrag) > 0)) return;
          var _sj = DpFinanzierungskosten.zahl(e.start_jahr);
          var _ab = !(_sj > _calYearBase);
          _fkL.push({ name: e.bez || ('Darlehen ' + (i + 3)), betrag: e.betrag, kurs: e.kurs, bindj: e.bindj, aus: _ab ? g('d1_auszahl') : ('01.' + _sj), zusage: e.zusage, bz_frei: e.bz_frei, bz_satz: e.bz_satz, dw: i });
        });
      })();
      var _fkR = DpFinanzierungskosten.berechnen(_fkL, { abJahr: _calYearBase, ausErsatz: _calYearBase * 12 });
      if (_fkR.disagio > 0 || _fkR.bz > 0 || _fkR.liste.some(function (r) { return r.fehlt.length; })) { State.fk = _fkR; _fkJahr = _fkR.jahre; }
    }
  } catch (_fkE) { _fkJahr = {}; State.fk = null; }
  (function () {   /* Hinweis je Darlehen unter den Feldern (nur Text) */
    var _fkT = function (n) { var r = State.fk && State.fk.liste.filter(function (x) { return x.name === n; })[0]; return r ? DpFinanzierungskosten.text(r) : ''; };
    try { st('d1_fk_hint', _fkT('Darlehen I')); st('d2_fk_hint', _fkT('Darlehen II')); } catch (_fkH) {}
    try {   /* weitere Darlehen: die Liste zeichnet vor dieser Rechnung (_dwUiSync), deshalb hier nachtragen */
      [].forEach.call(document.querySelectorAll('.dw-eintrag'), function (b) {
        var i = +b.getAttribute('data-i'), h = b.querySelector('.dw-fk'); if (!h) return;
        var r = State.fk && State.fk.liste.filter(function (x) { return x.dw === i; })[0];
        h.textContent = r ? DpFinanzierungskosten.text(r) : '';
      });
    } catch (_fkW) {}
  })();
  var rs_loop = d1, cfkum = 0;
  var _d2PlanV = _d2PlanJahre(btj);   /* v3760 · Darlehen II in der IRR-Schleife */
  var _tilgWKum = 0;                  /* v3760 · Tilgung von Darlehen II und weiteren Darlehen */
  /* v1260: Die Jahres-Cashflows MITSCHREIBEN. Die Schleife unten rechnet
     `cf_y_ns` für jedes Jahr und addiert es sofort in `cfkum` — der einzelne
     Wert war danach weg. Genau den brauchen IRR und Break-Even: der IRR muss
     wissen, WANN ein Euro fließt, und Break-Even, ab wann das Vorzeichen
     kippt. Nur ein Array, keine zweite Rechnung. */
  var _cfReihe = [];
  // V357-d1anschl: bei deaktiviertem D1-Schieber durchfinanziert (d1z/d1t)
  var az_eff_v = d1_anschl_enable ? (az > 0 ? az : d1z) : d1z;       // Anschluss-Zins
  var at_eff_v = d1_anschl_enable ? (at > 0 ? at : d1t) : d1t;       // Anschluss-Tilgung
  if (_d1IsAussetzung && at_eff_v === 0) at_eff_v = 0.01; // Default 1% Anschluss-Tilgung bei Aussetzung
  // V121: rate_anschl_v wird erst NACH der Bindungsphase auf Basis der Restschuld am EZB
  //   gesetzt (= konsistent zur zweiten Schleife in cfRows-Build, die State.rs * (az+at) nutzt).
  //   Vorher war hier d1 * (az+at) — das führte bei Bäckerstr.7 zu 22.500 €/J Anschluss-Annuität
  //   statt 10.065 €/J → Tilgung 217k statt 144k → Vermögenszuwachs-Box zeigte 217k oben,
  //   Aufschlüsselung darunter aber 144k. Marcels gefundener Bug.
  var rate_anschl_v = 0;  // wird unten gesetzt
  // V63.58: BSV-Tracking für Vermögenszuwachs
  var bspar_kum = 0;                      // Summe Sparbeiträge
  var bspar_guth = 0;                     // Sparguthaben mit Verzinsung
  var _lc_vz = State.bsvLifecycle;
  var _useBSV_vz = _d1IsAussetzung && _lc_vz && _lc_vz.bsparRateM > 0;
  // V63.60: BSV-Zuteilstatus bestimmt das Verhalten in der Anschlussphase
  var _bsvStatus = _useBSV_vz ? _lc_vz.zuteilStatus : null;
  var _bsvAblostInAnschluss = (_bsvStatus === 'before_ezb' || _bsvStatus === 'at_ezb');
  // V63.39: Aufschlüsselung des kumulierten CF-Überschusses (für Erklärung)
  var miete_kum = 0, bwk_kum = 0, zins_kum = 0, tax_kum = 0;
  for(var y=1;y<=btj;y++){
    // V63.35: Excel-Logik — CF auf NKM gegen NUL-Bewirt; UL ist durchlaufend
    // V63.61: Off-by-One — Jahr 1 ist HEUTE, also _mFac(0)=1.0 (keine Steigerung)
    /* v816-ef: Anteilsfaktor nur im letzten Jahr wenn Cut aktiv, sonst 1 (bit-identisch). */
    var _ef = (_v816cut.active && y === btj) ? _v816cut.factor : 1;
    var nkm_y=_nkmJYear(y-1)*_ef,bwk_cf_y=bwk_cf*Math.pow(1+kstg,y-1)*_ef;
    /* v1898: der steuerliche Abzug derselben Jahresscheibe, ohne Wagnis. */
    var bwk_st_y=nul_st*Math.pow(1+kstg,y-1)*_ef;
    // V121: rate_anschl_v am Übergang Bindung→Anschluss auf rs am EZB setzen
    if (y === bindj + 1 && rate_anschl_v === 0) {
      rate_anschl_v = rs_loop * (az_eff_v + at_eff_v);
    }
    var zy, ty, bspar_y_loop = 0;
    if (_useBSV_vz) {
      var _zuteilJ = (_lc_vz.jahreBisZuteilung > 0) ? _lc_vz.jahreBisZuteilung : 9999;
      if (y <= bindj && y < _zuteilJ) {
        // Sparphase während Zinsbindung: nur Zinsen auf voller RS, keine Tilgung
        zy = rs_loop * d1z;
        ty = 0;
        bspar_y_loop = _lc_vz.bsparRateM * 12;
        bspar_guth = (bspar_guth + bspar_y_loop) * (1 + _lc_vz.bsparZins);
      } else if (rs_loop > 0) {
        // Anschluss-Phase
        if (_bsvAblostInAnschluss && y === bindj + 1 && bspar_guth > 0) {
          // Variante A: BSV wird zugeteilt → Sparguthaben löst Hauptdarlehen ab,
          // Bauspardarlehen läuft weiter (vereinfacht: Lücke ggf. als klassische Anschlussfin.)
          rs_loop = Math.max(0, rs_loop - bspar_guth);
          rate_anschl_v = rs_loop * (az_eff_v + at_eff_v);
          bspar_guth = 0;
          bspar_y_loop = 0;
          zy = rs_loop * az_eff_v;
          ty = Math.min(rs_loop, Math.max(0, rate_anschl_v - zy));
        } else if (_bsvStatus === 'after_ezb' || _bsvStatus === 'never') {
          // Variante B: BSV-Quote nicht erreicht → Sparrate läuft WEITER, RS voll
          zy = rs_loop * az_eff_v;
          ty = Math.min(rs_loop, Math.max(0, rate_anschl_v - zy));
          bspar_y_loop = _lc_vz.bsparRateM * 12;
          bspar_guth = (bspar_guth + bspar_y_loop) * (1 + _lc_vz.bsparZins);
        } else {
          // Fallback: klassische Anschlussfin. ohne BSV
          zy = rs_loop * az_eff_v;
          ty = Math.min(rs_loop, Math.max(0, rate_anschl_v - zy));
        }
      } else {
        zy = 0; ty = 0;
      }
    } else {
      // Klassische Annuität
      if (y <= bindj) {
        zy = rs_loop * d1z;
        ty = Math.min(rs_loop, d1_rate_m * 12 - zy);
        var _tfY = Math.max(0, Math.min(12, d1_tf - (y - 1) * 12));   /* v3980 · tilgungsfreie Monate im Jahr */
        if (_tfY > 0) ty = Math.max(0, ty * (12 - _tfY) / 12);
      } else if (rs_loop > 0) {
        zy = rs_loop * az_eff_v;
        ty = Math.min(rs_loop, Math.max(0, rate_anschl_v - zy));
      } else {
        zy = 0; ty = 0;
      }
    }
    /* v3760 · Darlehen II und weitere Darlehen: ihr Zins mindert Cashflow und Steuer, ihre
       Tilgung den Cashflow (unten), ihre Restschuld den Verkaufserloes. Darlehen I bleibt in rs_loop. */
    var _d2yV = _d2PlanV[y - 1] || { zy: 0, ty: 0 }, _dwyV = _dwAktiv ? _dwJahr(y) : { zins: 0, tilg: 0 };
    zy += _d2yV.zy + (_dwyV.zins || 0);
    var _tyW = _d2yV.ty + (_dwyV.tilg || 0);
    /* v816-ef-zins: Zins + AfA im letzten Jahr anteilig (Privatier zahlt nur bis Stichtag). */
    var _zy_eff = zy * _ef, _afa_eff = afa * _ef;
    var cf_y_op=nkm_y-bwk_cf_y-_zy_eff;
    /* v1898: Steuer auf den Steuer-Abzug, Cashflow auf den Cashflow-Abzug. */
    var tax_y_loop = _mtxYear((nkm_y-bwk_st_y-_zy_eff)-_afa_eff, _calYearBase + y - 1, _zy_eff);
    // V63.58: BSV-Sparrate ist CF-Abfluss (gebundenes Geld), gehört in CF-Berechnung
    var cf_y_ns=cf_y_op-tax_y_loop-bspar_y_loop;
    var _su_loop = (_suJahr[_calYearBase + y - 1] > 0) ? _suJahr[_calYearBase + y - 1] : 0;   /* v3092 · N100: Einmalzahlung, wie cfRows */
    var _sp_loop = (_spJahr[_calYearBase + y - 1] > 0) ? _spJahr[_calYearBase + y - 1] : 0;   /* v3214 · N137 */
    cf_y_ns -= _su_loop + _sp_loop;
    var _fk_loop = _fkJahr[_calYearBase + y - 1];   /* v3992 · F6 Disagio/Bereitstellungszinsen: Steuer mit den Werbungskosten, Einmalzahlung */
    if (_fk_loop) {
      var _tax_fk = _mtxYear((nkm_y-bwk_st_y-_zy_eff-_fk_loop.wk)-_afa_eff, _calYearBase + y - 1, _zy_eff + _fk_loop.wk);
      cf_y_ns += tax_y_loop - _tax_fk; tax_y_loop = _tax_fk; cf_y_ns -= _fk_loop.cf;
    }
    cfkum+=cf_y_ns;
    /* ═══ v1260c · Die Tilgung MUSS hier abgezogen werden ═══════════════════
       ZURÜCKGENOMMEN: v1260 hat `cf_y_ns` roh in die Reihe gelegt. Das war
       falsch, und die Gegenprobe hat es gefunden — die KPI-Karte zeigte
       3.480 €, die Reihe 5.280 €, Differenz exakt 1.800 € = 1 % Tilgung auf
       180.000 € Darlehen.

       WARUM DAS DEN IRR AUFBLÄHT: `cf_y_op` in dieser Schleife ist Miete
       minus Bewirtschaftung minus ZINSEN — die Tilgung fehlt dort bewusst,
       weil die Schleife ursprünglich den VERMÖGENSZUWACHS rechnet, und für
       den ist Tilgung kein Aufwand, sondern Aufbau.

       Für eine Zahlungsreihe gilt das nicht. Wer die Tilgung nicht als
       Abfluss zählt, aber am Ende die um genau diese Tilgung GESUNKENE
       Restschuld abzieht, schreibt sie sich zweimal gut. Genau das ist
       passiert: 40,6 % statt 33,7 %.

       Zwei Wege wären richtig — Tilgung abziehen und die gesunkene
       Restschuld ansetzen, oder Tilgung stehen lassen und die
       ANFANGS-Schuld abziehen. Der erste ist der übliche und der, den auch
       immocation im Cockpit rechnet (Warmmiete − BWK − Zinsen − Tilgung −
       Steuern = Cashflow nach Steuern).

       Die Bauspar-Sparrate ist bereits in cf_y_ns abgezogen und das
       Guthaben wird am Ende zurückgegeben — dort stimmt die Logik schon.

       `_ef` ist der Anteilsfaktor des letzten Jahres (v816) und gehört an
       die Tilgung genauso wie an Zins und AfA. */
    _cfReihe.push(cf_y_ns - (ty + _tyW) * _ef);   /* v1260c · v3760: + Tilgung Darlehen II / weitere */
    _tilgWKum += _tyW * _ef;
    bspar_kum += bspar_y_loop;
    rs_loop=Math.max(0,rs_loop-ty*_ef);  /* v816-ef-tilg: Tilgung im letzten Jahr anteilig */
    miete_kum += nkm_y;
    bwk_kum   += bwk_cf_y + _su_loop + _sp_loop;   /* v3092/v3214: Aufschluesselung bleibt summengleich */
    zins_kum  += _zy_eff;  /* v816-ef-kum */
    tax_kum   += tax_y_loop;
  }
  // Tilgung kumuliert nach btj Jahren = Differenz Anfangsdarlehen zu rs_loop
  var tilgung_kum_btj = d1 - rs_loop + _tilgWKum;   /* v3760: + Tilgung Darlehen II / weitere */
  var _rsWExit = ((_d2PlanV[btj - 1] || { rs: 0 }).rs || 0) + (_dwAktiv ? ((_dwJahr(btj) || {}).rs_ende || 0) : 0);   /* v3760 */
  // V63.41: Wertsteigerung Excel-konform — IMMER über die Wertsteigerungsannahme (wstg).
  // V63.65: Endwert basiert auf wert_basis (svw > bankval > kp), Wertsteigerung relativ dazu.
  var wert_endjahr  = wert_basis * Math.pow(1+wstg, btj);
  var wertsteig_kum = wert_endjahr - wert_basis;
  var net_exit=exit_vkp-Math.max(0,rs); // (für PE-EM-Alternative — nicht in Card verwendet)
  var tilgung_kum = Math.max(0, tilgung_kum_btj);
  // V63.53: Vermögenszuwachs korrekt berechnen.
  // Vorher: tilgung_kum + max(0, cfkum) + max(0, wertsteig_kum)
  //   → Bug: bei negativem cfkum wurde Eigenanteil ignoriert
  // Korrekt: Wenn CF negativ, schießt der Investor Geld zu (Eigenanteil zur Tilgung).
  // Netto-Vermögenszuwachs = Tilgung (vom Mieter) + max(0, CF-Überschuss) + Wertsteigerung
  // V63.58: Bei BSV mit Tilgungsaussetzung ist tilgung_kum ≈ 0 (über Bindj keine Tilgung).
  //         Stattdessen wurde Sparguthaben aufgebaut (bspar_kum). Das ist auch Vermögensbildung!
  //         Wir behandeln Sparguthaben separat (statt es in tilgung_kum zu mischen) — dadurch
  //         bleibt die Aufstellung transparent.
  // Tilgung gesamt = Tilgung vom Mieter + Eigenanteil
  // Eigenanteil entspricht dem |cfkum| wenn cfkum < 0 (gedeckelt auf tilgung_kum + bspar_kum)
  var _vermBuilt = tilgung_kum + bspar_kum;  // Was wurde insgesamt an "Schuldenabbau-Ersatz" aufgebaut
  var tilg_eigenanteil   = (cfkum < 0) ? Math.min(-cfkum, _vermBuilt) : 0;
  var tilg_durch_einnahmen = Math.max(0, tilgung_kum - tilg_eigenanteil);
  // Sparguthaben: was übrig bleibt vom Eigenanteil-Anteil zieht von bspar_kum ab
  var bspar_eigenanteil_rest = Math.max(0, tilg_eigenanteil - tilgung_kum);
  var bspar_durch_einnahmen = Math.max(0, bspar_kum - bspar_eigenanteil_rest);
  var cf_ueberschuss     = Math.max(0, cfkum);
  // Netto-Vermögenszuwachs: Tilgung-vom-Mieter + Sparguthaben-vom-Mieter + CF-Überschuss + Wertsteigerung
  var verm_zuwachs = tilg_durch_einnahmen + bspar_durch_einnahmen + cf_ueberschuss + Math.max(0, wertsteig_kum);
  var em = ekv > 0 ? verm_zuwachs / ekv : 0;

  /* ═══ v1260 · IRR und Break-Even ═══════════════════════════════════════
     Marcels Freigabe vom 08.09.2026 nach dem Excel-Abgleich.

     DIE ZAHLUNGSREIHE, Zeitpunkt für Zeitpunkt:
       t=0        − eingesetztes Eigenkapital
       t=1..btj   Cashflow nach Steuern (aus _cfReihe, oben mitgeschrieben)
       t=btj      zusätzlich der Verkauf:
                    Verkaufspreis nach btj Jahren  (exit_vkp)
                  − Restschuld nach btj Jahren     (rs_loop am Schleifenende)
                  + verbliebenes Bauspar-Guthaben  (bspar_guth)

     Zum Bauspar-Guthaben: die Sparraten sind in cf_y_ns bereits als Abfluss
     enthalten. Wurde das Guthaben zur Ablösung verwendet, steht es schon in
     einem kleineren rs_loop und `bspar_guth` ist dann 0 (Zeile ~1566) —
     doppelt gezählt wird also nichts. Blieb es im Vertrag, gehört es dem
     Investor und fließt ihm beim Verkauf zu. Ohne diese Zeile wäre der IRR
     jedes Objekts mit Bausparvertrag systematisch zu niedrig.

     rs_loop und NICHT rs: `rs` ist die Restschuld am Ende der ZINSBINDUNG,
     `rs_loop` die nach btj Jahren. Verkauft wird am Ende des
     Betrachtungszeitraums. (Die vorhandene Größe `net_exit` mischt genau
     das — sie ist mit „nicht in Card verwendet" gekennzeichnet und wird
     hier bewusst nicht benutzt.) */
  var _exitErloes = exit_vkp - Math.max(0, rs_loop) - Math.max(0, _rsWExit) + Math.max(0, bspar_guth);   /* v3760: - Restschuld Darlehen II / weitere */
  /* v3268 · GmbH/UG: der Verkauf nach btj Jahren ist IMMER steuerpflichtig —
     die Zehnjahresfrist (§ 23 EStG) gilt nur im Privatvermoegen. Bis v3267
     floss der Erloes auch bei einem Gesellschaftsobjekt steuerfrei in den IRR.
     Gewinn = Verkaufspreis − Buchwert (Kaufpreis + Nebenkosten − AfA der btj
     Jahre); Verkaufskosten sind nicht erfasst (0). Steuer aus dem Kern
     (veraeusserungGesellschaft): KSt + Soli, GewSt nur ohne erweiterte Kuerzung.
     Privat und GbR unveraendert. */
  State._exitSteuerGes = null;
  try {
    if (_mandParams && _gesK && _gesK.veraeusserungGesellschaft && exit_vkp > 0) {
      var _afaKumExit = 0;
      for (var _ye = 1; _ye <= btj; _ye++) _afaKumExit += _afaJahr(_ye);
      var _vg = _gesK.veraeusserungGesellschaft({ preis: exit_vkp, ak: kp + nk, afaKum: _afaKumExit, verkaufskosten: 0,
        kstSoliPct: _mandParams.kstSoliPct, kstNachJahr: _mandParams.kstNachJahr, jahr: _calYearBase + btj - 1,
        hebesatz: _mandParams.hebesatz, erwKuerzung: _mandParams.erwKuerzung });
      if (_vg && _vg.ok) { _exitErloes -= _vg.steuer; State._exitSteuerGes = _vg; }
    }
  } catch (_eVg) {}
  /* v3401 · Steuer-Audit 14.11.2026 (Abschnitt 6), Marcel 15.11.2026 „anpassen, wenn es reinpasst":
     Privat und GbR floss der Verkaufserloes IMMER steuerfrei in den IRR - auch wenn der Verkauf
     (Ende von Jahr btj = 31.12. des Jahres Basisjahr + btj − 1) noch in der Zehnjahresfrist liegt
     (§ 23 Abs. 1 Satz 1 Nr. 1 EStG, Frist ab Kaufvertrag, H 23 EStH). Jetzt aus EINEM Kern
     (ueberfuehrung-kern.js frist23/paragraph23/steuer23, wie der Ueberfuehrungsrechner):
     Gewinn = Verkaufspreis − (Kaufpreis + Nebenkosten − AfA der btj Jahre, § 23 Abs. 3 Satz 4),
     Freigrenze 1.000 € (§ 23 Abs. 3 Satz 5), Steuer = Last mit und ohne Gewinn beim zvE des
     Verkaufsjahres (Tax.steuerLast: ESt, Soli, KiSt), ohne zvE mit dem Grenzsteuersatz.
     Fehlt das Kaufdatum, gilt der 01.01. des Basisjahres: frueher kann der Vertrag nicht liegen,
     die Fristfrage (btj ≤ 10 steuerpflichtig, ab 11 frei) ist damit fuer jeden Kauftag dieselbe.
     Verkaufskosten sind wie beim GmbH-Zweig nicht erfasst. */
  State._exitSteuer23 = null;
  try {
    if (!_mandParams && _gesK && _gesK.paragraph23 && _gesK.steuer23 && exit_vkp > 0) {
      var _kv23 = String(g('kaufdat') || '').slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(_kv23)) _kv23 = _calYearBase + '-01-01';
      var _vkJahr23 = _calYearBase + btj - 1;
      var _afa23 = 0;
      for (var _y23 = 1; _y23 <= btj; _y23++) _afa23 += _afaJahr(_y23);
      /* v3686 · G-18/P-25: aktivierte Sanierung (anschaffungsnahe HK) gehoert in die fortgefuehrten AK,
         ihre AfA in die abgezogene AfA (§ 23 Abs. 3 EStG). _afaJahr fuehrt nur Gebaeude + Kueche. */
      var _anahAk23 = 0, _anahAfa23 = 0;
      try {
        if (typeof window._computeYearTotal === 'function' && window.State && Array.isArray(State.cfRows)) {
          for (var _ya = 1; _ya <= btj && _ya <= State.cfRows.length; _ya++) {
            var _ta = window._computeYearTotal(State.cfRows[_ya - 1].cal, _ya - 1);
            _anahAk23 = Math.max(_anahAk23, Number(_ta && _ta.auto && _ta.auto._anahAk) || 0);
            _anahAfa23 += Number(_ta && _ta.values && _ta.values.anschaffungsnah) || 0;
          }
        }
      } catch (_eA) {}
      if (_anahAk23 > 0) _afa23 += _anahAfa23;   /* AfA nur mit ihrer Grundlage */
      var _p23 = _gesK.paragraph23({ kaufdat: _kv23, stichtag: _vkJahr23 + '-12-31', art: 'kauf',
        kaufpreis: exit_vkp, verkehrswert: exit_vkp, akPrivat: kp + nk + _anahAk23, afaBisher: _afa23, werbungskosten: 0 });
      var _st23 = { betrag: 0, methode: 'steuerfrei' };
      if (_p23 && _p23.steuerpflichtig) {
        var _zve23 = _zveJahr(_vkJahr23);
        _st23 = _gesK.steuer23(_p23.gewinn, {
          steuerLast: (typeof Tax !== 'undefined' && Tax && typeof Tax.steuerLast === 'function')
            ? function (z) { return Tax.steuerLast(z, _vkJahr23).gesamt; } : null,
          zve: _zve23, grenzPct: grenz * 100 });
        if (_st23 && _st23.betrag > 0) _exitErloes -= _st23.betrag;
      }
      State._exitSteuer23 = { frist: _p23 && _p23.frist, kaufvertrag: _kv23, verkauf: _vkJahr23 + '-12-31',
        gewinn: _p23 ? _p23.gewinn : null, steuerpflichtig: !!(_p23 && _p23.steuerpflichtig),
        steuer: (_st23 && _st23.betrag) || 0, methode: _st23 && _st23.methode };
    }
  } catch (_e23) {}
  var irr = null, be = { cf: null, kum: null, kumEk: null };
  try {
    if (window.IrrEngine && _cfReihe.length) {
      var _reihe = [-ekv].concat(_cfReihe);
      _reihe[_reihe.length - 1] += _exitErloes;
      irr = window.IrrEngine.compute(_reihe);
      be = window.IrrEngine.breakEven(_cfReihe, ekv);
      /* v1260b · Die Zahlungsreihe OFFENLEGEN. Beim ersten Nachmessen ergab
         eine Handrechnung 34 %, die App 40,6 % — und ich konnte die Lücke
         nicht aufklären, weil die Reihe nur in dieser Funktion lebte. Eine
         Kennzahl, die auf der Landingpage steht, muss nachvollziehbar sein:
         wer sie anzweifelt, soll die Zahlungen sehen können, aus denen sie
         entsteht. Kostet nichts und ist die einzige Art, den IRR zu prüfen. */
      State._irrReihe = {
        ek: ekv, cf: _cfReihe.slice(), exit: _exitErloes,
        exit_vkp: exit_vkp, rs_ende: rs_loop + Math.max(0, _rsWExit), rs_ende_d1: rs_loop, bspar_guth: bspar_guth,   /* v3760: Restschuld aller Darlehen */
        reihe: _reihe.slice(), irr: irr
      };
    }
  } catch (e) { /* eine Kennzahl darf die Seite nie anhalten */ }
  // PE-Definition als Alternative behalten für Vergleich:
  var em_pe = ekv > 0 ? (Math.max(0,cfkum)+Math.max(0,net_exit))/ekv : 0;
  /* v1442 · Marcels Entscheidung 19.09.2026: EK-Rendite VOR Steuern - wie DealKpis
     (Quick Check, Sprechlauf). Bisher cf_ns (nach Steuern): dasselbe Objekt bekam
     in der Haupt-App 20,58 %, im Quick Check 29,65 % (QA 19 Teil 2). Nach Steuern
     bleibt als eigene Kennzahl ekr_ns erhalten. */
  var ekr=ekv>0?cf_op/ekv*100:0;
  var ekr_ns=ekv>0?cf_ns/ekv*100:0;
  /* v4610 · Marcel 25.11.2026: EK-Rendite in vier Stufen, Hauptkennzahl nach Steuer mit Vermögensdelta.
     Gerechnet nur in js/ek-rendite.js, hier nur die Eingaben. */
  var ekr4 = null;
  try {
    if (window.DpEkRendite) {
      var _wa4 = State.wert_anker;
      var _w4 = (_wa4 && _wa4.wert > 0) ? _wa4.wert : (svw > 0 ? svw : kp);
      ekr4 = DpEkRendite.rechne({
        cf_op: cf_op, steuer: steuer, tilg: tilg_j, bspar: bspar_y, ek: ekv,
        wert: _w4, darlehen0: d_total,
        uebergang: g('wirtschaftlicher_uebergang') || g('kaufdat') || null,
        stichtag: (_wa4 && _wa4.wert > 0 && _wa4.datum) ? _wa4.datum : null,
        wstg: wstg
      });
      if (ekr4) ekr4.wert_text = (_wa4 && _wa4.wert > 0) ? 'maßgebender Wert' : (svw > 0 ? 'Wertangabe' : 'Kaufpreis');
      /* v4620 · Hebeleffekt, Eingaben nur hier, Rechnung in ek-rendite.js */
      if (ekr4 && DpEkRendite.hebel) {
        ekr4.hebel_in = { gi: gi, zins_j: zins_j, darlehen: d_total, zins_anschluss: (d1_anschl_enable && az > 0) ? az * 100 : null };
        ekr4.hebel = DpEkRendite.hebel(ekr4, ekr4.hebel_in);
      }
    }
  } catch (_eE4) { ekr4 = null; }
  // EZB = Ende der Zinsbindung — V63.61: Werte AM Ende der Zinsbindung (nach `bindj` vollen
  // Jahren), nicht im letzten Bindungsjahr (bindj-1). Das war ein Off-by-One-Fehler:
  // - Tabelle 'Cashflow-Projektion' zeigt Zeile bindj mit den 'EZB'-Werten
  // - 'Heute'-Karte zeigt Werte JAHR 0 (Anfang)
  // - 'EZB'-Karte muss demnach Werte JAHR bindj zeigen
  // Excel-Logik: Mietsteigerung über `bindj` Jahre, BWK-Steigerung über `bindj` Jahre.
  var wm_ezb=_wmJYear(bindj),bwk_ezb=bwk*Math.pow(1+kstg,bindj);
  var nkm_ezb=_nkmJYear(bindj),bwk_cf_ezb=bwk_cf*Math.pow(1+kstg,bindj);
  // V63.52: Bei Tilgungsaussetzung läuft die Restschuld konstant (kein Tilg-Abbau)
  // Bei Annuität: Restschuld bei Ende Zinsbindung
  // V354b-d2-phasen: D1 nutzt D1-only RS (State.rs1); kombiniert wäre bei 2 Darlehen falsch.
  var rs_at_bindj = (typeof State.rs1 === 'number' ? State.rs1 : State.rs);  // Restschuld D1 bei Ende Zinsbindung
  var zins_ezb, tilg_ezb;
  if (_d1IsAussetzung) {
    // Tilgungsaussetzung: Zinsen konstant auf voller Darlehenssumme, keine Tilgung
    zins_ezb = d1 * d1z;
    tilg_ezb = 0;
  } else {
    // Annuität: Durchschnittszins über Bindungszeit
    var zins_ezb_avg = (d1 * d1z + rs_at_bindj * d1z) / 2;
    zins_ezb = zins_ezb_avg;
    tilg_ezb = d1_rate_m * 12 - zins_ezb;
  }
  // V354b-d2-phasen: Darlehen 2 zur EZB-Phase addieren (State.rs2 = D2-RS am Ende D1-Bindung)
  if (typeof d2_enabled !== 'undefined' && d2_enabled && d2 > 0 && typeof _d2IsAussetzung !== 'undefined') {
    var _rs2_ezb = (typeof State.rs2 === 'number' ? State.rs2 : d2);
    if (_d2IsAussetzung) {
      zins_ezb += d2 * d2z;            // reines Zinsdarlehen
    } else {
      var _zins_ezb_d2 = (d2 * d2z + _rs2_ezb * d2z) / 2;   // Durchschnitt analog D1
      zins_ezb += _zins_ezb_d2;
      tilg_ezb += (d2_rate_m * 12 - _zins_ezb_d2);
    }
  }
  /* v3215 · W-17: weitere Darlehen im Jahr bindj aus dem Plan (Kern DpDarlehenWeitere) */
  if (_dwAktiv) { zins_ezb += _dwJahr(bindj).zins; tilg_ezb += _dwJahr(bindj).tilg; }
  // V63.52: Bei Aussetzung Bauspar-Rate als Liquiditätsabfluss
  var bspar_y_ezb = _d1IsAussetzung ? bspar_y : 0;
  // V63.40: CF v.St. = nach Tilgung (Banker-Sicht)
  var cf_op_ezb_operativ = nkm_ezb - bwk_cf_ezb - zins_ezb;     // intern für CF
  /* v1898: Steuerbemessung ohne Mietausfallwagnis (siehe Block oben). */
  var ster_ezb = _mtx((nkm_ezb - nul_st*Math.pow(1+kstg,bindj) - zins_ezb) - afa, _calYearBase, zins_ezb);
  var cf_op_ezb = cf_op_ezb_operativ - tilg_ezb - bspar_y_ezb;  // V63.52: nach Tilg & BSV
  var cf_ns_ezb = cf_op_ezb - ster_ezb;                          // Banker-CF n.St.
  var cf_ezb = cf_ns_ezb;

  // === ANSCHLUSS-PHASE (Jahr bindj+1) ===
  // V63.52/53/54: Bei Tilgungsaussetzung mit Bausparvertrag wird die Anschluss-Phase
  // davon abhängig was bis zum Bindungs-Ende mit dem BSV passiert ist:
  //   1. Zuteilung VOR Bindungs-Ende: BSV hat Hauptdarlehen abgelöst, Bauspardarlehen läuft
  //   2. Zuteilung AT/NACH Bindungs-Ende: Hauptdarlehen läuft mit Anschlussfin. weiter,
  //      BSV-Sparrate läuft auch weiter, ggf. später Ablösung durch BSV-Zuteilung
  var wm_an = _wmJYear(bindj);
  var bwk_an = bwk * Math.pow(1+kstg, bindj);
  var nkm_an = _nkmJYear(bindj);
  var bwk_cf_an = bwk_cf * Math.pow(1+kstg, bindj);
  var zins_an, tilg_an, rate_an_m;
  var bspar_y_an = 0;
  // V63.38: Fallback wenn anschl_z/anschl_t = 0 — nehme aktuelle Konditionen
  // V357-d1anschl: bei deaktiviertem D1-Schieber durchfinanziert (d1z/d1t)
  var az_an = d1_anschl_enable ? (az > 0 ? az : d1z) : d1z;
  var at_an = d1_anschl_enable ? (at > 0 ? at : d1t) : d1t;

  if (_d1IsAussetzung && State.bsvLifecycle && State.bsvLifecycle.zuteilStatus === 'before_ezb') {
    // V63.54: Zuteilung VOR Bindungsende — Bauspardarlehen läuft schon
    var lc_an = State.bsvLifecycle;
    // Im Jahr bindj+1: Bauspardarlehen-Restschuld geschätzt (vereinfacht volle Summe minus 1J. Tilgung)
    // — für die Karten-Anzeige "Anschluss" reicht das.
    var jahre_seit_zuteil = bindj - lc_an.jahreBisZuteilung + 1;
    var rs_dar = lc_an.bauspardarlehen;
    // Annuität-Verlauf: vereinfachte Approximation
    for (var k = 0; k < jahre_seit_zuteil; k++) {
      var z_k = rs_dar * lc_an.darZ;
      var t_k = lc_an.darRateM * 12 - z_k;
      rs_dar = Math.max(0, rs_dar - t_k);
      if (rs_dar === 0) break;
    }
    zins_an = rs_dar > 0 ? rs_dar * lc_an.darZ : 0;
    tilg_an = rs_dar > 0 ? Math.min(rs_dar, lc_an.darRateM * 12 - zins_an) : 0;
    rate_an_m = rs_dar > 0 ? lc_an.darRateM : 0;
    // Lücken-Anschlussfin. wenn vorhanden
    if (lc_an.luecke > 0) {
      zins_an += lc_an.luecke * az_an;
      tilg_an += lc_an.luecke * at_an;
      rate_an_m = (zins_an + tilg_an) / 12;
    }
  } else if (_d1IsAussetzung && State.bsvLifecycle &&
             State.bsvLifecycle.zuteilStatus === 'at_ezb') {
    // V63.55: Zuteilung exakt zum Bindungsende — Hauptdarlehen wird abgelöst, Bauspardarlehen startet
    var lc_an2 = State.bsvLifecycle;
    var rs_dar2 = lc_an2.bauspardarlehen;
    zins_an = rs_dar2 * lc_an2.darZ;
    tilg_an = Math.min(rs_dar2, lc_an2.darRateM * 12 - zins_an);
    rate_an_m = lc_an2.darRateM;
    // Lücke (falls Bausparsumme < Hauptdarlehen)
    if (lc_an2.luecke > 0) {
      zins_an += lc_an2.luecke * az_an;
      tilg_an += lc_an2.luecke * at_an;
      rate_an_m = (zins_an + tilg_an) / 12;
    }
    bspar_y_an = 0;  // BSV-Vertrag ist erfüllt
  } else {
    // Klassische Anschlussfinanzierung — auch bei BSV mit Zuteilung NACH/NIE
    // V63.60 KONZEPTIONELLER FIX: Bei einem Tilgungsaussetzungsdarlehen mit BSV ist das
    //   Sparguthaben ZWANGSWEISE an den Bausparvertrag gebunden (Mindestquote noch nicht
    //   erreicht — sonst wäre der Status 'before_ezb' oder 'at_ezb' gewesen). Es kann
    //   NICHT als Sondertilgung eingesetzt werden, sondern dient erst zur Ablösung
    //   wenn die Quote erreicht ist (= später, in der Anschluss-Phase).
    //
    //   Korrekte Logik für 'after_ezb' / 'never':
    //   • Hauptdarlehen läuft VOLL als Anschlussfinanzierung weiter (RS = d1)
    //   • BSV-Sparrate läuft WEITER (User muss sie weiterzahlen bis Zuteilung)
    //   • Sparguthaben bleibt im Vertrag — wird separat als Vermögen ausgewiesen
    //
    //   V63.55/58 hatte das fälschlich kombiniert (RS reduziert UND/ODER Sparrate gestoppt) —
    //   das verschönert den CF, entspricht aber nicht der Realität: Im Anschluss zahlt
    //   der User Bank-Rate (auf volle RS!) PLUS Sparrate gleichzeitig.
    var rs_for_anschl;
    if (_d1IsAussetzung && State.bsvLifecycle &&
        (State.bsvLifecycle.zuteilStatus === 'after_ezb' ||
         State.bsvLifecycle.zuteilStatus === 'never')) {
      // RS bleibt voll — Sparguthaben ist gebunden, nicht für Sondertilgung verfügbar
      rs_for_anschl = d1;
      // Sparrate läuft weiter bis tatsächliche Zuteilung (oder Ende Sparphase)
      bspar_y_an = bspar_y;
    } else if (_d1IsAussetzung) {
      rs_for_anschl = d1;
    } else {
      rs_for_anschl = rs_at_bindj;
    }
    // Bei Aussetzung: at_an darf nicht 0 sein (sonst keine Tilgung in Anschluss) — Default 1%
    if (_d1IsAussetzung && at_an === 0) at_an = 0.01;
    zins_an = rs_for_anschl * az_an;
    tilg_an = rs_for_anschl * at_an;
    rate_an_m = (zins_an + tilg_an) / 12;
  }
  // V63.40: CF v.St. = nach Tilgung
  // V354b-d2-phasen: Darlehen 2 zur Anschluss-Phase addieren (State.rs2 als Basis)
  if (typeof d2_enabled !== 'undefined' && d2_enabled && d2 > 0 && typeof _d2IsAussetzung !== 'undefined') {
    /* v3760: Jahr bindj+1 aus _d2PlanJahre - in SEINER Bindung die alte Annuitaet, danach die
       feste Anschlussrate. Bis v3759 galten die Anschlusskonditionen von Darlehen II hier immer
       (auch wenn es laenger gebunden ist), jahresweise auf die Restschuld gerechnet. */
    var _d2AnJ = _d2PlanJahre(bindj + 1)[bindj] || { zy: 0, ty: 0 };
    zins_an += _d2AnJ.zy;
    tilg_an += _d2AnJ.ty;
  }
  /* v3215 · W-17: weitere Darlehen im ersten Anschlussjahr (bindj + 1) */
  if (_dwAktiv) { zins_an += _dwJahr(bindj + 1).zins; tilg_an += _dwJahr(bindj + 1).tilg; }
  var cf_op_an_operativ = nkm_an - bwk_cf_an - zins_an;          // intern für CF
  /* v1898: Steuerbemessung ohne Mietausfallwagnis (siehe Block oben). */
  var ster_an = _mtx((nkm_an - nul_st*Math.pow(1+kstg,bindj) - zins_an) - afa, _calYearBase, zins_an);
  var cf_op_an = cf_op_an_operativ - tilg_an - bspar_y_an;       // V63.52
  var cf_ns_an = cf_op_an - ster_an;                             // Banker-CF n.St.
  // KPI color coding
  function setKpiColor(id, val, good, warn){
    var e=document.getElementById(id);if(!e)return;
    e.className='kpi-val '+(val>=good?'gn':val>=warn?'':'rd');
  }
  st('kpi-bmy',fP(bmy));setKpiColor('kpi-bmy',bmy,5,3.5);
  st('kpi-nmy',fP(nmy));setKpiColor('kpi-nmy',nmy,3,2);
  st('kpi-cfm',fE(cf_m,0,true));
  st('kpi-cfvst-heute',fE(cf_op/12,0,true));
  st('kpi-cfvst-ezb',fE(cf_op_ezb/12,0,true));
  st('kpi-cfvst-an',fE(cf_op_an/12,0,true));
  st('sc-an',fE(cf_ns_an,0,true));setKpiColor('kpi-cfm',cf_m,0,-200);
  st('kpi-ltv',fP(ltv,1));setKpiColor('kpi-ltv',100-ltv,15.0001,0);  // v2202: unter 85 % gruen, bis 100 % gold, darueber rot (wie Bankgespraech und Kennzahlen-Bewertung)
  st('kpi-dscr',fN(dscr,2));setKpiColor('kpi-dscr',dscr,1.2,1.0);  // ≥1.2 green, 1.0-1.2 gold, <1.0 red
  st('kpi-fak',fN(fak,1));setKpiColor('kpi-fak',25-fak,5.001,-0.001);  // V318-fak-em-color: <20 gn, 20-25 gold, >25 rd (strikt: fak=20 ist gold)
  // V63.62: Equity Multiple zeigt ∞ wenn kein EK eingesetzt (Vollfinanzierung)
  // V230 (B8.29): Sub-Text dynamisch — bei ∞ ist es kein Schätzwert
  st('kpi-em', (ekv <= 100) ? '∞' : fX(em));
  st('kpi-em-sub', (ekv <= 100) ? 'max. Hebel' : 'geschätzt');
  setKpiColor('kpi-em', (ekv <= 100 ? 99 : em), 2, 1);  // V318-fak-em-color: ≥2 gn, 1-2 gold, <1 rd; ∞ (Vollfin) = gn

  /* ═══ v1260 · IRR und Break-Even anzeigen ══════════════════════════════
     Beide dürfen NULL sein, und beide zeigen dann „—". Das ist kein
     Versäumnis, sondern die Aussage: Der IRR existiert nicht, wenn die
     Zahlungsreihe im ganzen Suchbereich kein Vorzeichen wechselt; der
     Break-Even liegt nicht vor, wenn der Cashflow im Betrachtungszeitraum
     nie kippt. Eine 0 stünde für „null Prozent" bzw. „im Jahr null" —
     beides falsch. Deshalb wird hier auf `== null` geprüft und nicht mit
     `||` gearbeitet: 0 ist ein gültiger Wert und darf nicht durchfallen. */
  st('kpi-irr', (irr == null) ? '—' : fP(irr, 1));
  /* v3192 · EK-Rendite als eigene Kachel (Marcel: „die Eigenkapitalrendite ist halt ganz wichtig, dass wir die direkt sehen“) - dieselbe Rechnung wie DealKpis (cf_banker_j / ek) und die Kennzahlen-Bewertung */
  /* v4610 · Kachel EK-Rendite = Hauptkennzahl (nach Steuer mit Vermögensdelta), alle vier Stufen im Tooltip. _dpEkrZeigen wird im Bestand
     nach der Jahreszeile noch einmal gerufen. Cash-on-Cash vor Steuer (Score-Eingabe) steht weiter in r-ekr. */
  try { if (ekv <= 100) { st('kpi-ekr', '∞'); st('kpi-ekr-sub', 'kaum Eigenkapital · max. Hebel'); } else window._dpEkrZeigen(ekr4); } catch (_eEk) {}
  if (irr != null) setKpiColor('kpi-irr', irr, 8, 4);   /* ≥8 % grün, 4–8 gold, <4 rot */
  if (be.cf == null) {
    st('kpi-be', '—');
    st('kpi-be-sub', 'in ' + btj + ' Jahren nicht');
  } else {
    st('kpi-be', 'Jahr ' + be.cf);
    /* Der zweite Zeitpunkt ist der ehrlichere: bis der KUMULIERTE Cashflow
       positiv ist, hat das Objekt unterm Strich noch Geld gekostet. */
    st('kpi-be-sub', be.kum != null ? ('kumuliert ab Jahr ' + be.kum) : 'kumuliert offen');
  }
  st('sc-today',fE(cf_ns,0,true));st('sc-ezb',fE(cf_ezb,0,true));
  st('sc-exit',fE(exit_vkp-Math.max(0,rs),0,true));
  // V63.35: Initial-Setter für Cashflow-Box (renderCFCalc überschreibt mit Phase-Werten)
  st('cr-wm',fE(warm_j));st('cr-bwk-ul','–'+fE(uf*12));   /* v2484 */st('cr-bwk-nul','–'+fE(nul));st('cr-zins','–'+fE(zins_j));
  st('cr-cfop',fE(cf_op,0,true));
  // V63.51: Bei Tilgungsaussetzung "Tilgung" durch Bauspar-Rate ersetzen
  if (_d1IsAussetzung) {
    st('cr-tilg','–'+fE(bspar_y || 0));
    document.querySelectorAll('[data-cr-tilg-label]').forEach(function(elem) { elem.textContent = '– Bausparrate / Jahr'; });
  } else {
    st('cr-tilg','–'+fE(tilg_j));
    document.querySelectorAll('[data-cr-tilg-label]').forEach(function(elem) { elem.textContent = '– Tilgung / Jahr'; });
  }
  st('cr-st',(steuer<0?'+':'–')+fE(Math.abs(steuer)));
  st('cr-cfns',fE(cf_ns,0,true));st('cr-afa',fE(afa));st('cr-zve',fE(zve_immo,0,true));
  st('r-bmy',fP(bmy));st('r-nmy',fP(nmy));st('r-fak',fN(fak,1));
  // V63.62: Bei kein EK eingesetzt → ∞ statt 0/Fehlertext
  st('r-ekr', (ekv <= 100) ? '∞ (kein EK eingesetzt)' : fP(ekr, 1));
  st('r-em',  (ekv <= 100) ? '∞' : fX(em));
  st('r-dscr2',fN(dscr,2));
  st('r-dscr-netto',fN(dscr_netto,2));
  st('r-ltv2',fP(ltv,1));
  /* v4390/v4420 · die Kachel zeigt wp_kpi, seit v4420 rechnet wp_kpi selbst mit dem maßgebenden Objektwert (siehe oben) */ var _wpAnz = wp_kpi; st('r-wpuff',_wpAnz!==0?fE(_wpAnz,0,true):'Kein Verkehrswert');st('r-zaer-kpi',fE(zaer_m,0)+'/Mon.');
  // V63.36: Vermögenszuwachs-Aufschlüsselung
  // Mieter-Anteil: Anteil der Tilgung der durch Mieteinnahmen finanziert wurde
  var tilg_durch_einnahmen = Math.min(tilgung_kum, Math.max(0, cfkum + tilgung_kum));
  var tilg_eigenanteil = Math.max(0, tilgung_kum - tilg_durch_einnahmen);
  st('vz-jahre', btj.toString());
  st('vz-jahre2', btj.toString());
  st('vz-jahre3', btj.toString());
  st('vz-jahre4', btj.toString());
  st('vz-jahre5', btj.toString());
  st('vz-info-jahre-pow', btj.toString());
  st('vz-tilgung', fE(tilgung_kum, 0, true));
  st('vz-eigen', fE(tilg_eigenanteil, 0, true));
  st('vz-mieter', fE(tilg_durch_einnahmen, 0, true));
  // V63.88: Tab Kennzahlen Vermögenszuwachs zeigt jetzt die 4 Komponenten konsistent zu Charts:
  //   - Tilgung-vom-Mieter (statt nur tilgung_kum)
  //   - CF-Überschuss Konto (Math.max(0, cfns_y) summiert, NACH Tilgung & Steuer = 16.317)
  //   - Steuervorteil (separater Block)
  //   - Wertsteigerung
  // Σ = verm_zuwachs_v88 → Tab und Charts identisch.
  // V118: _cf_konto_pre SIGNED — bei dauerhaft negativem CF wird Verlust angezeigt
  //       (Marcels Bäckerstr.7-Bug überall durchziehen).
  var _cf_konto_pre = 0, _tax_pre = 0;
  if (State.cfRows && State.cfRows.length) {
    State.cfRows.forEach(function(r){
      _cf_konto_pre += (r.cfns_y || 0);  // V118 signed
      _tax_pre += (r.tax_y || 0);
    });
  }
  var _stv_pre_signed = -_tax_pre;
  _cf_konto_pre += _tax_pre;   /* v2832: Hauptzeile vor Steuern, die Steuer steht in der Zeile darunter */
  // V118: vz-cf-Hauptzeile signed Anzeige
  var _vzCfEl = document.getElementById('vz-cf');
  if (_vzCfEl) {
    if (_cf_konto_pre >= 0) {
      _vzCfEl.textContent = fE(_cf_konto_pre, 0, true);
      _vzCfEl.classList.remove('c-red');
      _vzCfEl.classList.add('c-green');
    } else {
      _vzCfEl.textContent = '– ' + fE(Math.abs(_cf_konto_pre), 0);
      _vzCfEl.classList.remove('c-green');
      _vzCfEl.classList.add('c-red');
    }
    // Label dynamisch ("+ Cashflow-Überschuss" ↔ "− Cashflow-Verlust")
    var _vzCfLabel = _vzCfEl.parentElement && _vzCfEl.parentElement.querySelector('span');
    if (_vzCfLabel) {
      if (_cf_konto_pre >= 0) {
        _vzCfLabel.innerHTML = '+ Cashflow-Überschuss <span class="cf-hint">(nach Tilgung, vor Steuern)</span>';
      } else {
        _vzCfLabel.innerHTML = '− Cashflow-Verlust <span class="cf-hint">(Eigenmittel müssen über die Laufzeit zugeschossen werden)</span>';
      }
    }
  }
  // V118: vz-steuer signed Anzeige
  var _vzStvElPre = document.getElementById('vz-steuer');
  if (_vzStvElPre) {
    if (_stv_pre_signed >= 0) {
      _vzStvElPre.textContent = fE(_stv_pre_signed, 0, true);
      _vzStvElPre.classList.remove('c-red');
      _vzStvElPre.classList.add('c-green');
    } else {
      _vzStvElPre.textContent = '– ' + fE(Math.abs(_stv_pre_signed), 0);
      _vzStvElPre.classList.remove('c-green');
      _vzStvElPre.classList.add('c-red');
    }
  }
  // V63.58: Sparguthaben-Zeile nur einblenden wenn BSV aktiv
  var _vzBsparRow = document.getElementById('vz-bspar-row');
  if (_vzBsparRow) {
    if (bspar_kum > 0) {
      _vzBsparRow.style.display = '';
      st('vz-bspar', fE(bspar_kum, 0, true));
    } else {
      _vzBsparRow.style.display = 'none';
    }
  }
  st('vz-wert', fE(Math.max(0, wertsteig_kum), 0, true));
  // V118: vz-gesamt wird unten mit verm_zuwachs_v88 (signed!) inkl. Farbe gesetzt — hier nicht mehr nötig
  st('vz-em', ekv > 0 ? fX(em) : '—');
  // V63.86: Werte auf State exposen damit Charts (Wasserfall, Equity-Build) sie nutzen können.
  // Single-Source-of-Truth — die Charts dürfen NIE eigene Werte rechnen.
  // V63.88: Komponenten klarer benannt. Marcels Wunsch: beide Charts zeigen
  // die EXAKT GLEICHEN 4 Bausteine deren Summe = verm_zuwachs.
  //
  // Die 4 Komponenten sind:
  //   1. tilg_durch_einnahmen  (Tilgung-vom-Mieter, = formal tilgung_kum bei pos cfkum)
  //   2. cf_ueberschuss_konto  (was nach Tilgung+Steuer auf Konto bleibt — V118: SIGNED!
  //                             kann negativ sein wenn der CF dauerhaft Verlust macht)
  //   3. steuervorteil         (V118: SIGNED — positiv = Erstattung, negativ = Belastung)
  //   4. wertsteig_kum         (Marktwert-Steigerung)
  //
  // V118 Marcels Bäckerstr.7-Fix erweitert: _cf_konto_kum darf NICHT mehr Math.max(0, …)
  // pro Jahr filtern — bei durchgängig negativem CF (Bäckerstr.7) gab das fälschlich 0 €
  // im Vermögenszuwachs, obwohl die App eindeutig Verlust ausweist.
  var _cf_konto_kum = 0;
  var _tax_kum_signed = 0;
  if (State.cfRows && State.cfRows.length) {
    State.cfRows.forEach(function(r){
      // V118: SIGNED — alle Jahre einbeziehen (positive UND negative)
      _cf_konto_kum += (r.cfns_y || 0);
      _tax_kum_signed += (r.tax_y || 0);
    });
  }
  // Steuer-Komponente: V118 signed (nicht mehr mit Math.max(0, ...) abgeschnitten).
  // Negativer Steuervorteil-Wert = Belastung kumuliert → mindert verm_zuwachs.
  var _steuervorteil_signed = -_tax_kum_signed;
  // Legacy-Variable für Backward-Kompat in Charts/PDF (positiv-only)
  var _steuervorteil = Math.max(0, _steuervorteil_signed);

  // V118: Vermögenszuwachs kann jetzt KLEINER werden wenn CF dauerhaft negativ.
  //   Das ist ehrlicher — wenn der User kumuliert Geld zuschießen muss, ist das
  //   keine Vermögensbildung mehr.
/* v2832 · STEUER NICHT DOPPELT ZAEHLEN (Rechenwege-Pruefer 22.10.2026, Fund 5).
   Der Vermoegenszuwachs summierte den Cashflow NACH Steuern (Σ cfns_y) UND
   daneben die Steuer als eigenen Baustein - jede Belastung zog zweimal ab,
   jede Erstattung zaehlte zweimal. Gemessen 2026-1054: 819.407 statt
   838.812 € (Σ tax_y 19.405). Jetzt ist Baustein 2 der Cashflow-Ueberschuss
   VOR Steuern (Σ cfns_y + Σ tax_y = Σ cfop_y), Baustein 3 die Steuer; die
   Summe ist damit Tilgung-vom-Mieter + Cashflow nach Steuern + Wertsteigerung.
   Bank-Wasserfall (bank-charts.js) und beide PDFs lesen dieselben Bausteine. */
  var _cf_vor_st_kum = _cf_konto_kum + _tax_kum_signed;
  var verm_zuwachs_v88 = tilg_durch_einnahmen + bspar_durch_einnahmen + _cf_vor_st_kum + _steuervorteil_signed + Math.max(0, wertsteig_kum);

  State._vz = {
    // Komponente 1
    tilg_durch_einnahmen: tilg_durch_einnahmen,
    bspar_durch_einnahmen: bspar_durch_einnahmen,
    tilgung_kum:        tilgung_kum,
    tilg_eigenanteil:   tilg_eigenanteil,
    bspar_kum:          bspar_kum,
    // Komponente 2
    cf_ueberschuss_konto: _cf_vor_st_kum,           // v2832: VOR Steuern (Steuer = Baustein 3)
    cf_nach_steuer:     _cf_konto_kum,              // v2832: Σ cfns_y
    cf_ueberschuss:     cf_ueberschuss,           // legacy: Math.max(0, cfkum) - vor Tilgung
    cfkum:              cfkum,                     // raw, kann negativ sein
    // Komponente 3
    steuervorteil:      _steuervorteil,
    tax_kum:            _tax_kum_signed,
    // Komponente 4
    wertsteig_kum:      Math.max(0, wertsteig_kum),
    // Total — V63.88: NEU berechnet aus den 4 Komponenten
    verm_zuwachs:       verm_zuwachs_v88,
    // Misc
    em:                 ekv > 0 ? verm_zuwachs_v88 / ekv : 0,
    btj:                btj
  };
  // V118: vz-gesamt zeigt verm_zuwachs_v88 — kann jetzt negativ sein (Marcels Bäckerstr.7)
  //   Bei Verlust → rot mit Minus + Label-Wechsel.
  var _vzGesElInit = document.getElementById('vz-gesamt');
  if (_vzGesElInit) {
    if (verm_zuwachs_v88 >= 0) {
      _vzGesElInit.textContent = fE(verm_zuwachs_v88, 0, true);
      _vzGesElInit.classList.remove('c-red');
      _vzGesElInit.classList.add('c-gold');
    } else {
      _vzGesElInit.textContent = '– ' + fE(Math.abs(verm_zuwachs_v88), 0);
      _vzGesElInit.classList.remove('c-gold', 'c-green');
      _vzGesElInit.classList.add('c-red');
    }
  }
  // V63.52: BSV-Summary-Card (nur bei Tilgungsaussetzung)
  var bsvCard = el('bsv-summary-card');
  if (bsvCard) {
    var lc = State.bsvLifecycle;
    if (_d1IsAussetzung && lc && lc.bsparSum > 0) {
      bsvCard.style.display = '';
      st('bsv-ziel', fE(lc.bsparSum, 0));
      st('bsv-rate-m', fE(lc.bsparRateM, 0));
      st('bsv-rate-j', fE(lc.bsparRateM * 12, 0));
      // V63.54: "Jahre bis Zuteilung" + "Mindestguthaben"
      st('bsv-jahre', lc.jahreBisZuteilung > 0 ? String(lc.jahreBisZuteilung) : '—');
      st('bsv-zins-pct', (lc.bsparZins * 100).toFixed(2).replace('.', ','));
      // Eingezahlt bis Zuteilung (ohne Verzinsung) vs. Guthaben (mit Verzinsung)
      var eingezahlt_total = lc.monateBisZuteilung > 0 ? lc.monateBisZuteilung * lc.bsparRateM : 0;
      st('bsv-eingez-ezb', fE(eingezahlt_total, 0));
      st('bsv-guth-ezb', fE(lc.guthabenBeiZuteilung, 0));
      st('bsv-rs-ezb', fE(lc.d1, 0));
      // Save für PDF
      // V66: deckungPct = min(100, abloseSumme / d1 * 100) — Restschuld d1 = lc.d1
      var _deckPctV66 = (lc.d1 > 0)
        ? Math.min(100, (lc.guthabenBeiZuteilung + lc.bauspardarlehen) / lc.d1 * 100)
        : 0;
      State.bsvSummary = {
        zielsumme: lc.bsparSum,
        rateMon: lc.bsparRateM,
        rateJahr: lc.bsparRateM * 12,
        jahre: lc.jahreBisZuteilung,
        zinsPct: lc.bsparZins,
        eingezahlt: eingezahlt_total,
        guthaben: lc.guthabenBeiZuteilung,
        bauspardarlehen: lc.bauspardarlehen,
        abloseSumme: lc.abloseSumme,
        restschuld: lc.d1,
        luecke: lc.luecke,
        zuteilStatus: lc.zuteilStatus,
        zuteilDate: lc.zuteilDate,
        darRateM: lc.darRateM,
        darVolltilgJ: lc.darVolltilgJahre,
        darZ: lc.darZ,
        darT: lc.darT,
        deckungPct: _deckPctV66
      };
      // Deckung-Label dynamisch
      var deckEl = el('bsv-deckung');
      if (deckEl) {
        if (lc.zuteilStatus === 'never') {
          deckEl.textContent = '⚠ Zuteilung mit aktueller Sparrate nicht erreichbar';
          deckEl.className = 'kv-v c-red';
        } else if (lc.luecke > 0) {
          deckEl.textContent = '⚡ Lücke ' + fE(lc.luecke, 0) + ' — Anschlussfinanzierung erforderlich';
          deckEl.className = 'kv-v c-gold';
        } else {
          var statusTxt;
          if (lc.zuteilStatus === 'before_ezb') statusTxt = '✓ Voll gedeckt, Zuteilung vor Bindungsende';
          else if (lc.zuteilStatus === 'at_ezb') statusTxt = '✓ Voll gedeckt, Zuteilung exakt zum Bindungsende';
          else statusTxt = '⚡ Voll gedeckt, Zuteilung nach Bindungsende';
          deckEl.textContent = statusTxt;
          deckEl.className = 'kv-v ' + (lc.zuteilStatus === 'after_ezb' ? 'c-gold' : 'c-green');
        }
      }
    } else {
      bsvCard.style.display = 'none';
      State.bsvSummary = null;
    }
  }
  // V63.39: CF-Erklärungs-Aufstellung
  // V63.90: Tilgung mit ausweisen, damit Endsumme zur Hauptzeile "+ Cashflow-Überschuss"
  //         (= cf_ueberschuss_konto = NACH Tilgung & Steuer auf Konto) passt.
  st('vz-info-miete', fE(miete_kum, 0));
  st('vz-info-bwk', '–' + fE(bwk_kum, 0));
  st('vz-info-zins', '–' + fE(zins_kum, 0));
  // V63.90: tilgung_kum (= d1 - rs_loop, Brutto-Tilgung über die Laufzeit)
  st('vz-info-tilg', '–' + fE(Math.max(0, tilgung_kum), 0));
  // Bauspar-Sparbeiträge (gebunden) nur wenn vorhanden
  var _vzInfoBsparEl = document.getElementById('vz-info-bspar-row');
  if (_vzInfoBsparEl) {
    if (bspar_kum > 0) {
      _vzInfoBsparEl.style.display = '';
      st('vz-info-bspar', '–' + fE(bspar_kum, 0));
    } else {
      _vzInfoBsparEl.style.display = 'none';
    }
  }
  st('vz-info-tax', (tax_kum < 0 ? '+' : '–') + fE(Math.abs(tax_kum), 0));
  // V117 — Summe ist die ECHTE arithmetische Summe der Posten oben.
  //   Vorher: Σ max(0, cfns_y) → bei durchgängig negativen Jahren (Marcels Bäckerstr.7
  //   Minden, alle 15 Jahre cfns_y < 0) wurde das zu 0 € — inkonsistent mit den
  //   einzelnen Posten oben (-110k mathematisch sichtbar). User las "0 € Überschuss"
  //   obwohl die Aufschlüsselung klar Verlust zeigte.
  //
  //   Neu: Summe = miete - bwk - zins - tilg - bspar - tax_kum (signed).
  //   Bei Verlust → rot + Label-Wechsel auf "= Kumulierter CF-Verlust (Eigenmittel zuschießen)".
  //   Bei Überschuss → gold/grün + "= Kumulierter CF-Überschuss (Konto-Reserve)".
  var _vzSummeEcht =
    (miete_kum || 0) -
    (bwk_kum || 0) -
    (zins_kum || 0) -
    Math.max(0, tilgung_kum || 0) -
    (bspar_kum || 0);   /* v2832: vor Steuern - die Steuer steht in der Hauptaufstellung */
  try { var _vzTaxRow = document.getElementById('vz-info-tax'); if (_vzTaxRow && _vzTaxRow.parentElement) _vzTaxRow.parentElement.style.display = 'none'; } catch (_eTr) {}
  var _vzSummeEl = document.getElementById('vz-info-summe');
  if (_vzSummeEl) {
    if (_vzSummeEcht >= 0) {
      _vzSummeEl.textContent = fE(_vzSummeEcht, 0, true);
      _vzSummeEl.classList.remove('c-red');
      _vzSummeEl.classList.add('c-gold');
    } else {
      _vzSummeEl.textContent = '– ' + fE(Math.abs(_vzSummeEcht), 0);
      _vzSummeEl.classList.remove('c-gold', 'c-green');
      _vzSummeEl.classList.add('c-red');
    }
    // Label-Text in der Result-Zeile dynamisch anpassen
    var _vzSummeLabelEl = _vzSummeEl.parentElement && _vzSummeEl.parentElement.querySelector('span');
    if (_vzSummeLabelEl) {
      if (_vzSummeEcht >= 0) {
        _vzSummeLabelEl.innerHTML = '<b>= Kumulierter CF-Überschuss <span class="cf-hint">(nach Tilgung, vor Steuern)</span></b>';
      } else {
        _vzSummeLabelEl.innerHTML = '<b>= Kumulierter CF-Verlust <span class="cf-hint">(Eigenmittel müssen über die Laufzeit zugeschossen werden)</span></b>';
      }
    }
  }
  // V63.41: Wertsteigerungs-Erklärungs-Aufstellung
  // V63.69: Anker konsistent mit Charts/Phasentabelle: wert_basis (svw > bankval > kp)
  var wstg_pct = wstg * 100;
  var wstg_factor = Math.pow(1 + wstg, btj);
  st('vz-info-kp', fE(wert_basis, 0));
  st('vz-info-kp-quelle', '(' + (State.wert_basis_text || 'Kaufpreis') + ')');   /* v2945 */
  st('vz-info-wstg', wstg_pct.toFixed(2).replace('.', ',') + ' %');
  st('vz-info-faktor', wstg_factor.toFixed(4).replace('.', ','));
  st('vz-info-endwert', fE(wert_endjahr, 0));
  st('vz-info-kp2', '–' + fE(wert_basis, 0));
  st('vz-info-wstgkum', fE(wertsteig_kum, 0, true));
  // V63.42: Plausi-Check Mieten + Annahmen sichtbar machen
  var mstg_pct = mstg * 100;
  var kstg_pct = kstg * 100;
  st('vz-info-mstg-pct', mstg_pct.toFixed(1).replace('.', ','));
  st('vz-info-kstg-pct', kstg_pct.toFixed(1).replace('.', ','));
  st('vz-plausi-nkm', fE(nkm_j, 0));
  st('vz-plausi-jahre', btj.toString());
  st('vz-plausi-statisch', fE(nkm_j * btj, 0));
  st('vz-plausi-mstg', mstg_pct.toFixed(1).replace('.', ','));
  st('vz-plausi-mit', fE(miete_kum, 0));
  /* v1260: irr, be_* und em_pe neu. `irr` ist in PROZENT (die Engine gibt
     Prozent zurück) und darf NULL sein — „nicht bestimmbar" ist etwas
     anderes als „null Prozent". Jeder Leser muss auf Abwesenheit prüfen,
     bevor er rechnet: Number(null) ist 0 und besteht Number.isFinite. */
  /* v1814 · DIE RECHNUNG STEMPELT SICH SELBST — mit Herkunft.
     `_fuer` sagt, fuer welches Objekt gerechnet wurde. Wer die Zahlen
     abholt (storage.js), prueft das und schreibt sonst nichts.

       > Wer eine Rechnung abholt, muss wissen, zu wem sie gehoert. */
  State.kpis={_fuer:(window._currentObjKey||null),warm_j:warm_j,nk_vz_j:uf*12,ze_j:ze*12,nkm_netto_j:nkm*12,ze_ezb:ze*12*(_meIncludesZE?_mFac(bindj):1),   /* v2484 */
    bmy:bmy,bmy_gi:(gi>0?nkm_j/gi*100:0),san_fin:_sanFin,ltc:_ltc,ltv_soll:_ltvSoll,nmy:nmy,fak:fak,em:em,em_pe:em_pe,ekr:ekr,ekr_ns:ekr_ns,ekr4:ekr4,
    irr:irr,be_cf:be.cf,be_kum:be.kum,be_kum_ek:be.kumEk,dscr:dscr,dscr_netto:dscr_netto,dscr_brutto:dscr_brutto /* v3031 */,noi_dscr:noi_dscr,kd_dscr:kd_dscr,ltv:ltv,cf_op:cf_op,cf_ns:cf_ns,cf_m:cf_m,cf_ezb:cf_ezb,cf_op_ezb:cf_op_ezb,cf_ns_ezb:cf_ns_ezb,zins_ezb:zins_ezb,tilg_ezb:tilg_ezb,bspar_ezb:bspar_y_ezb,bwk_ezb:bwk_ezb,wm_ezb:wm_ezb,nkm_ezb:nkm_ezb,bwk_cf_ezb:bwk_cf_ezb,ster_ezb:ster_ezb,afa_ezb:afa,cf_op_an:cf_op_an,cf_ns_an:cf_ns_an,zins_an:zins_an,tilg_an:tilg_an,bspar_an:bspar_y_an,wm_an:wm_an,bwk_an:bwk_an,nkm_an:nkm_an,bwk_cf_an:bwk_cf_an,rate_an_m:rate_an_m,ster_an:ster_an,exit_vkp:exit_vkp,wm_j:wm_j,nkm_j:nkm_j,bwk:bwk,bwk_cf:bwk_cf,zins_j:zins_j,tilg_j:tilg_j,bspar_j:bspar_y,steuer:steuer,afa:afa,zve_immo:zve_immo,zaer_m:zaer_m,zaer_pct:zaer_pct,wp_kpi:wp_kpi,d1:d1,ek:ekv,gi:gi,kp:kp,bwk_ul:ul,bwk_nul:nul,bwk_nul_st:nul_st,d1z_pct:d1z*100,d1t_pct:d1t*100,d1IsAussetzung:_d1IsAussetzung,
    /* v2850 · mstg (Prozent) und d_total, damit DealScore.computeFromKpis(State.kpis)
       dasselbe rechnet wie DealScore.compute(): ohne mstg nahm der Kern 1,5 %, und die
       Bankfassung (pdf-investment-bank.js) zeigte bei 3 % Mietsteigerung 3 Punkte weniger
       als Reiter und Karte (gemessen 22.10.2026: 2026-1008 87 -> 84, 2026-004 26 -> 23).
       d_total: compute() reicht K.d_total als `darlehen` weiter (Barkauf, v2141) - das
       Feld gab es in State.kpis nie. */
    mstg:mstg*100,d_total:d_total};
  /* v3314 · N157 · Steuerjahr und Ladezustand der Steuer gehoeren zur Zahl (storage.js, PDF) */
  State.kpis.steuerjahr = _stJahrInfo.jahr;
  State.kpis.steuerjahr_art = _stJahrInfo.art;
  State.kpis.steuerjahr_text = _stJahrInfo.text;
  State.kpis.steuer_vorlaeufig = _stVorlaeufig;
  try {
    var _sjT = _stJahrInfo.text + (_stVorlaeufig ? ' · vorläufig (Steuerdaten werden geladen)' : '');
    ['cf-nst-now', 'ph-st-now', 'ph-cfns-now'].forEach(function (_id) { var _e = document.getElementById(_id); if (_e) _e.title = _sjT; });
  } catch (_eSj) {}
  /* v1898 · `bwk_nul_st` wird hier MITGEFUEHRT, damit storage.js es am Objekt
     stempeln kann (`_kpis_bwk_nul_st_y`). Das Cockpit rechnet seine
     Projektion aus den gespeicherten Kennzahlen und kann `_calcImmediate()`
     nicht fuer 20 Objekte fahren — die gestempelte Zahl ist dort der einzige
     Weg zum Rechenkern. Ohne sie bleibt dem Cockpit nur eine Pauschale, und
     genau die war der Fehler (dashboard.js:758). */

  // V258-07: WK-Snapshot + andere Objekte beruecksichtigen
  try {
    // a) Snapshot aus aktuellem Objekt: cf_op_ezb - afa = WK-Effekt (Ueberschuss/Verlust V+V)
    var thisYear = new Date().getFullYear();
    // V276.3-K-scope-fix: K ist nur in calc() lokal - State.kpis nutzen
    var _kpis = (window.State && State.kpis) || {};
    var thisYearWK = (typeof _kpis.cf_op === 'number' && typeof _kpis.afa === 'number') ? (_kpis.cf_op - _kpis.afa) : 0;
    var snapshot = { wk_per_year: {} };
    snapshot.wk_per_year[String(thisYear)] = Math.round(thisYearWK);
    // V277.4: Snapshot wird jetzt von tax.js renderTaxTimeline geschrieben
    // (direkt aus dem UI-Result State.taxTimeline). Kein Drift moeglich.
    // Dieser calc.js-Code-Pfad ist deaktiviert.
    // snapshot.wk_per_year bleibt leer hier - wird von tax.js befuellt + gepostet.
    // Fallback: State.steuer_rows falls vorhanden (alter Code)
    if (window.State && Array.isArray(State.steuer_rows)) {
      State.steuer_rows.forEach(function(r) {
        if (r.year && typeof r.verlust_ueberschuss === 'number') {
          snapshot.wk_per_year[String(r.year)] = Math.round(r.verlust_ueberschuss);
        }
      });
    }
    // V277-direct-post: Snapshot direkt ins Backend, kein Cache-Hack mehr
    // v732-kill-dead-post: tax.js (_scheduleTaxSnapshotPost, debounced) ist der gewollte Schreiber.
    // Dieser calc.js-Pfad lief faelschlich bei JEDEM calc() mit (Call-Flut -> Speicher-Timeout).
    // Nur noch als NOTNAGEL aktiv, falls tax.js nicht geladen ist (dann kein Snapshot-Verlust).
    try {
      var _taxWriterReady = (typeof window._scheduleTaxSnapshotPost === 'function');
      var _oid = window._currentObjKey || (window._currentObjData && (window._currentObjData.id || window._currentObjData._id));
      if (!_taxWriterReady && _oid && window.Auth && typeof window.Auth.apiCall === 'function') {
        // Fire-and-forget - blockiert nicht das UI
        window.Auth.apiCall('/objects/' + _oid + '/steuer-snapshot', {
          method: 'POST',
          body: { wk_per_year: snapshot.wk_per_year }
        }).then(function(){
          // Cache invalidieren damit getAllObjectsWithWK nachzieht
          if (window.DealPilotWKAggregator && typeof window.DealPilotWKAggregator.loadAll === 'function') {
            /* v730-loop-fix: force=false statt true -> nutzt 30s-Cache, bricht Render-Loop
               (POST steuer-snapshot -> loadAll -> GET -> Re-Render -> POST). */
            window.DealPilotWKAggregator.loadAll(false).catch(function(){});
          }
        }).catch(function(err){
          console.warn('[V277] steuer-snapshot POST failed:', err && err.message);
        });
      }
      // Alter Aufruf bleibt als Fallback (schadet nicht) - v732-kill-dead-post: auch nur Notnagel
      if (!_taxWriterReady && window.DealPilotWKAggregator && typeof window.DealPilotWKAggregator.saveSnapshot === 'function' && _oid) {
        window.DealPilotWKAggregator.saveSnapshot(_oid, snapshot);
      }
    } catch(e) { console.warn('[V277] snapshot persist error:', e); }

    // b) WK anderer Objekte fuer aktuelles Jahr abfragen + UI aktualisieren
    if (window.DealPilotWKAggregator) {
      var currentId = (window._currentObjData && (window._currentObjData.id || window._currentObjData._id)) || null;
      var otherWK = window.DealPilotWKAggregator.getWKForOtherObjects(currentId, thisYear) || 0;
      var wkEl = document.getElementById('cr-wk-other');
      if (wkEl) {
        wkEl.textContent = (otherWK >= 0 ? '+' : '') + Math.round(otherWK).toLocaleString('de-DE') + ' €';
        wkEl.style.color = otherWK < 0 ? 'var(--green, #3FA56C)' : (otherWK > 0 ? 'var(--red, #B8625C)' : 'var(--muted, #7A7370)');
      }
      // Effektives zvE ohne Immobilie + WK anderer Objekte (nur Display)
      // Note: Eigentliche Steuerberechnung weiterhin auf K.zve_immo basiert
      var zveOhneEl = document.getElementById('cr-zve-ohne');
      if (zveOhneEl && typeof K.cf_op === 'number') {
        var profileZve = (window.DealPilotZvE && DealPilotZvE.getCurrent) ? DealPilotZvE.getCurrent() : null;
        if (typeof profileZve === 'number' && profileZve > 0) {
          var zveOhneEffektiv = profileZve + otherWK;  // otherWK ist negativ wenn Verlust
          // Nur als Tooltip-Hinweis, nicht ueberschreiben (verschiedene Layouts)
          zveOhneEl.title = 'Profil-zvE ' + profileZve.toLocaleString('de-DE') + ' €, davon WK anderer Objekte ' + Math.round(otherWK).toLocaleString('de-DE') + ' € → effektiv ' + Math.round(zveOhneEffektiv).toLocaleString('de-DE') + ' €';
        }
      }
    }
  } catch(_e) {
    console.warn('[V258-07] WK-Hook:', _e.message);
  }

  State.cfRows=[];var rs3=d1;
  State._zbEzbIdx = null; State._zbAnIdx = null; State._zbRsEzbProj = null;   /* v2852: je Lauf neu, nie vom Vorgaenger */
  var rs3_d2 = (typeof d2_enabled !== 'undefined' && d2_enabled && d2 > 0) ? d2 : 0;  // V354-rs3d2-init: D2-Restschuld-Strang
  var _d2VorMon = 0;   /* v5250f2 · Monate seit Auszahlung Darlehen II (tilgungsfreie Zeit, Zuschuss) */
  var _d2RateAnProj = null;   /* v3760 · feste Anschlussrate Darlehen II (aus der Restschuld am Ende seiner Bindung) */
  var rs3_dw = 0;   /* v3215 · W-17: Restschuld der weiteren Darlehen (aus _dwPlan je Jahr) */
  // V268-06: Anzeige-Basisjahr aus Kaufjahr (WU/kaufdat), Fallback heute
  var _v268_baseYear = (function(){
    try {
      if (window.DealPilotAnteilig && typeof DealPilotAnteilig.getBaseYear === 'function') {
        var by = DealPilotAnteilig.getBaseYear();
        if (by) return by;
      }
    } catch(_){}
    return new Date().getFullYear();
  })();
  st('proj-lbl','('+btj+' Jahre · '+_v268_baseYear+'–'+(_v268_baseYear+btj-1)+')');
  // V63.58: Hinweis wenn Mietsteigerung 0 — User merkt sonst nicht, dass NKM konstant bleibt
  var _mstgHint = document.getElementById('proj-mstg-hint');
  if (_mstgHint) {
    _mstgHint.textContent = mstg > 0
      ? '· Mietsteigerung ' + (mstg*100).toFixed(1).replace('.', ',') + ' % p.a. wirkt'
      : '· ⚠ Mietsteigerung 0 %, NKM bleibt konstant (siehe Tab Miete)';
    _mstgHint.style.color = mstg > 0 ? 'var(--muted)' : 'var(--gold-d)';
  }
  st('chart-lbl',btj+' Jahre');
  // V63.38: Anschluss-Konditionen mit Fallback auf aktuelle Werte (falls anschl_z=0)
  // V357-d1anschl: bei deaktiviertem D1-Schieber durchfinanziert (d1z/d1t)
  var az_eff = d1_anschl_enable ? (az > 0 ? az : d1z) : d1z;       // Anschluss-Zins
  var at_eff = d1_anschl_enable ? (at > 0 ? at : d1t) : d1t;       // Anschluss-Tilgung
  var anschl_rate_eff = az_eff + at_eff;
  // V63.54: Bei Tilgungsaussetzung mit BSV — Lifecycle-aware
  var lc_proj = State.bsvLifecycle;
  // Tracking-Vars für BSV-Phasen
  var rs_dar_proj = 0;       // Bauspardarlehen-Restschuld (nach Zuteilung)
  var rs_luecke_proj = 0;    // Anschlussfin.-Lücke wenn vorhanden
  var bsv_zuteil_jahr = (lc_proj && lc_proj.jahreBisZuteilung > 0) ? lc_proj.jahreBisZuteilung : 999;
  // V63.64: kumuliertes Sparguthaben pro Jahr — für Bank-Charts (Equity-Aufbau, Waterfall)
  var bspar_kum_proj = 0;
  /* v3092 · _suJahr (Sonderumlagen je Jahr) steht vor der ersten Jahresschleife */

  for(var y=1;y<=btj;y++){
    var cal=_v268_baseYear+y-1; // V268-06: Kaufjahr-basiert
    // V63.35: Excel-Logik — CF auf NKM gegen NUL (UL durchlaufend)
    // V63.61 BUGFIX: Off-by-One in Mietsteigerung. Jahr 1 (= heute, aktuelles Kalenderjahr)
    // soll mit den AKTUELLEN Mieten arbeiten, nicht schon mit 1 Jahr Steigerung.
    // _mFac(0) = 1.0 → keine Steigerung im ersten Jahr; Jahr 2 hat dann _mFac(1) etc.
    // Vorher: y=1 → _mFac(1) → schon +1 Jahr Steigerung → CF v.St. höher als 'Heute'-Karte
    /* v2850 · Kaltmiete der Projektion ueber _nkmJYear - dieselbe Funktion wie
       „Ende Zinsbindung", Anschluss, Exit und Vermoegenszuwachs. Hier stand
       nkm_j * _mFac: die Zusatzeinnahmen (Stellplatz, Garage) wuchsen mit dem
       Mietfaktor, auch ohne den Haken „Erhoehung gilt auch fuer Zusatzeinnahmen".
       Gemessen 22.10.2026 an 2026-1054: Projektion 71.983 €/Jahr, Kennzahl Ende
       Zinsbindung 71.340 € fuer dasselbe Jahr (1.080 € ZE x Sollsprung 1,595). */
    var nkm_y2=_nkmJYear(y-1),wm_y2=wm_j*_mFac(y-1),bwk_y2=bwk*Math.pow(1+kstg,y-1);
    var bwk_cf_y2=bwk_cf*Math.pow(1+kstg,y-1);
    /* v1898: derselbe Jahresbetrag OHNE Mietausfallwagnis — das ist der
       Abzug, den der Steuerweg sehen darf. Er wird unten in cfRows
       mitgeschrieben, damit tax.js ihn nicht zweimal ableiten muss. */
    var bwk_st_y2=nul_st*Math.pow(1+kstg,y-1);

    // ═══════════════════════════════════════════════════════════════
    // V269c-mietBwkY1: Mieten + BWK Jahr 1 anteilig nach WU/kaufdat
    // Wirkt nur bei y===1 UND wenn WU mitten im Jahr liegt (wuMonths<12).
    // Andere Stichtage als d1_auszahl, deshalb separater Eingriff.
    // ═══════════════════════════════════════════════════════════════
    if (y === 1 && typeof window.DealPilotAnteilig === 'object'
        && typeof window.DealPilotAnteilig.getWuMonths === 'function') {
      try {
        var _v269c_wuMonths = window.DealPilotAnteilig.getWuMonths(_v268_baseYear);
        if (typeof _v269c_wuMonths === 'number' && _v269c_wuMonths >= 0 && _v269c_wuMonths < 12) {
          var _v269c_factor = _v269c_wuMonths / 12;
          nkm_y2     *= _v269c_factor;
          wm_y2      *= _v269c_factor;
          bwk_y2     *= _v269c_factor;
          bwk_cf_y2  *= _v269c_factor;
          bwk_st_y2  *= _v269c_factor;   /* v1898 */
          State._v269c_wu_months = _v269c_wuMonths;
        }
      } catch(_v269c_e) {
        console.warn('[V269c] Mieten/BWK Y1-Anteil:', _v269c_e.message);
      }
    }


    var zy2, ty2, bspar_y2;

    if (_d1IsAussetzung && lc_proj) {
      // V63.54/55: Tilgungsaussetzung mit BSV-Lifecycle
      // V63.60 KONZEPTIONELLER FIX: Bei 'after_ezb'/'never' darf das Sparguthaben
      // NICHT als Sondertilgung herangezogen werden — es ist im Bausparvertrag gebunden,
      // bis die Mindestsparquote erreicht ist. RS bleibt voll, Sparrate läuft weiter.
      var _isLockedBSV = (lc_proj.zuteilStatus === 'after_ezb' || lc_proj.zuteilStatus === 'never');
      var anschluss_started = (y > bindj && lc_proj.zuteilStatus !== 'before_ezb' && lc_proj.zuteilStatus !== 'at_ezb');
      if (anschluss_started && rs3 === d1 && !_isLockedBSV) {
        // V63.55: Wechsel zur Anschlussfinanzierung — Sparguthaben mindert RS nur wenn
        // BSV bereits zugeteilt ist (was bei after_ezb/never gerade NICHT der Fall ist)
        var rMon_loop = lc_proj.bsparZins / 12;
        var nMon_loop = bindj * 12;
        var sparguth_ezb_loop = rMon_loop > 0
          ? lc_proj.bsparRateM * (Math.pow(1 + rMon_loop, nMon_loop) - 1) / rMon_loop
          : lc_proj.bsparRateM * nMon_loop;
        rs3 = Math.max(0, d1 - sparguth_ezb_loop);
      }

      if (y < bsv_zuteil_jahr && y <= bindj) {
        // Sparphase während Zinsbindung: Hauptdarlehen läuft mit reinen Zinsen, BSV wird angespart
        zy2 = rs3 * d1z;          // Zinsen auf voller Restschuld
        ty2 = 0;                   // Keine Tilgung
        bspar_y2 = lc_proj.bsparRateM * 12;  // BSV-Sparrate fließt ab
        // rs3 bleibt unverändert
      } else if (y === bsv_zuteil_jahr) {
        // ZUTEILUNGSJAHR: Sparphase noch teilweise + Ablösung im Laufe des Jahres
        // Vereinfacht: ganzes Jahr Spar+Zinsen + zum Jahresende Ablösung
        if (y <= bindj) {
          zy2 = rs3 * d1z;
          ty2 = 0;
          bspar_y2 = lc_proj.bsparRateM * 12;
        } else {
          // Anschlussfinanzierung war schon aktiv, jetzt kommt BSV-Zuteilung
          zy2 = rs3 * az_eff;
          var rate_anschl_zuteil = rs3 * (az_eff + at_eff);
          ty2 = Math.max(0, rate_anschl_zuteil - zy2);
          bspar_y2 = lc_proj.bsparRateM * 12;
        }
        // Hauptdarlehen wird abgelöst, Bauspardarlehen startet, ggf. Lücke
        rs_dar_proj = lc_proj.bauspardarlehen;
        rs_luecke_proj = Math.max(0, rs3 - lc_proj.guthabenBeiZuteilung - lc_proj.bauspardarlehen);
        rs3 = rs_dar_proj + rs_luecke_proj;
      } else if (y > bsv_zuteil_jahr) {
        // Bauspardarlehens-Phase: Bauspar-Annuität + ggf. Anschluss-Lücke
        var z_dar = rs_dar_proj > 0 ? rs_dar_proj * lc_proj.darZ : 0;
        var t_dar = rs_dar_proj > 0 ? Math.min(rs_dar_proj, lc_proj.darRateM * 12 - z_dar) : 0;
        rs_dar_proj = Math.max(0, rs_dar_proj - t_dar);
        // Lücke (Anschluss-Konditionen)
        var z_luc = rs_luecke_proj > 0 ? rs_luecke_proj * az_eff : 0;
        var t_luc = 0;
        if (rs_luecke_proj > 0) {
          var rate_luecke = rs_luecke_proj * (az_eff + at_eff);
          t_luc = Math.max(0, Math.min(rs_luecke_proj, rate_luecke - z_luc));
          rs_luecke_proj = Math.max(0, rs_luecke_proj - t_luc);
        }
        zy2 = z_dar + z_luc;
        ty2 = t_dar + t_luc;
        bspar_y2 = 0;  // Sparrate weg, ist jetzt Bauspardarlehens-Rate (in zy2+ty2)
        rs3 = rs_dar_proj + rs_luecke_proj;
      } else {
        // y > bindj UND y < bsv_zuteil_jahr (after_ezb): klassische Anschlussfinanzierung
        // mit reduzierter Restschuld. BSV-Sparrate läuft weiter bis tatsächl. Zuteilung.
        zy2 = rs3 * az_eff;
        var rate_anschl_after = rs3 * (az_eff + at_eff);
        ty2 = Math.max(0, rate_anschl_after - zy2);
        if (ty2 > rs3) ty2 = rs3;
        bspar_y2 = lc_proj.bsparRateM * 12;
        rs3 = Math.max(0, rs3 - ty2);
      }
    } else {
      // V63.38: Klassische Annuität (auch ohne BSV) - V63.51: bspar_y2 bleibt 0
      bspar_y2 = 0;
      if (_zbStd) {
        /* v2852 · dieselbe Bindungsrechnung wie State.rs1 (oben); der Rest des
           Jahres nach dem Bindungsende laeuft mit der Anschlussrate, Monat fuer
           Monat, wenn der Uebergang mitten im Jahr liegt. */
        var _zbB = _d1Bindung(rs3, y);
        zy2 = _zbB.zy; ty2 = _zbB.ty; rs3 = _zbB.rs;
        if (_zbB.kB > 0 && _zbB.vor + _zbB.kB >= _zbMon) State._zbRsEzbProj = rs3;
        var _zbKA = _zbB.mon - _zbB.kB;
        if (_zbKA > 0 && rs3 > 0) {
          var _zbRateA = (typeof State.rs1 === 'number' ? State.rs1 : State.rs) * anschl_rate_eff;   /* je Jahr, wie bisher */
          /* v3029-rechnen: auch das volle Anschlussjahr Monat fuer Monat */
          var _zbJa = _jahrMonatlich(rs3, az_eff, _zbRateA / 12, _zbKA);
          zy2 += _zbJa.zy; ty2 += _zbJa.ty; rs3 = _zbJa.rs;
        }
        if (_zbB.vor + _zbB.mon <= _zbMon) State._zbEzbIdx = y - 1;            /* letztes Jahr ganz in der Bindung */
        if (_zbB.vor >= _zbMon && State._zbAnIdx == null) State._zbAnIdx = y - 1;  /* erstes Jahr ganz im Anschluss */
      } else if (y <= bindj) {
        zy2 = rs3 * d1z;
        ty2 = d1_rate_m * 12 - zy2;
        var _tfY2 = Math.max(0, Math.min(12, d1_tf - (y - 1) * 12));   /* v3980 */
        if (_tfY2 > 0) ty2 = Math.max(0, ty2 * (12 - _tfY2) / 12);
      } else if (rs3 > 0) {
        // Anschluss-Phase: Annuität bleibt konstant
        var rate_anschl = (typeof State.rs1 === 'number' ? State.rs1 : State.rs) * anschl_rate_eff;  // V354c-anschluss-rs1: D1-only RS (kein D2-Doppelzaehlen)
        var _anJm = _jahrMonatlich(rs3, az_eff, rate_anschl / 12);   /* v3029-rechnen: monatlich */
        zy2 = _anJm.zy; ty2 = _anJm.ty;
      } else {
        zy2 = 0; ty2 = 0;
      }
      if (!_zbStd) rs3 = Math.max(0, rs3 - ty2);   /* v2852: im Bindungsweg ist rs3 schon fortgeschrieben */
    }

    var cfop_y_operativ = nkm_y2 - bwk_cf_y2 - zy2;       // intern: für den Cashflow
    var zve_op_y = nkm_y2 - bwk_st_y2 - zy2;              // v1898: intern für die Steuer
    var cfop_y = cfop_y_operativ - ty2 - bspar_y2;         // V63.40/51/54: CF v.St. = nach Tilgung & BSV
    // V63.83: KONSISTENZ-FIX
    // Cashflow-Projektion zeigt jetzt EINHEITLICH die Quick-Methode (Steuer auf V+V-Ergebnis nach AfA),
    // konsistent zur Cashflow-Vergleich-Heute-Box. Das Steuermodul kann mit Yearly-Overrides arbeiten,
    // beeinflusst aber NICHT mehr die Cashflow-Projektion-Tabelle.
    // Begründung: Vorher griff in der Projektion das Yearly-Total mit potenziell anderen Schuldzinsen
    // (z.B. nach Anschluss-Phase) oder unfertigen cfRows-Daten → produzierte inkonsistente Werte.
    // Nun ist Frontend Cashflow-Vergleich-Heute, Cashflow-Projektion und PDF überall identisch.
    var taxEffect_y = _mtxYear(zve_op_y - _afaJahr(y), _v268_baseYear + y - 1, zy2);   /* v1878: AfA des Jahres y · v1898: ohne Mietausfallwagnis · v3268: Zinsen fuer § 8 Nr. 1 GewStG */
    var cfns_y = cfop_y - taxEffect_y;                     // V63.40: nach Tilgung, BSV & Steuer
    // V63.65: Wertsteigerung ausgehend vom besten Wert-Anker (svw > bankval > kp)
    // V63.83 KOMMENTAR: wert_y zeigt Stand ANFANG Jahr y → Jahr 1 = heute = ^0
    //   Endwert (Stand nach btj Jahren) wird in der Equity-Build-Box separat als
    //   wert_basis × (1+wstg)^btj berechnet. PDF muss konsistent dazu rechnen.
    var _rs_comb = rs3 + (typeof rs3_d2 === 'number' ? rs3_d2 : 0);  // V354-d2-strang: D1+D2
    var wert_y=wert_basis*Math.pow(1+wstg,y-1),eq_y=wert_y-_rs_comb,ltv_y=wert_y>0?_rs_comb/wert_y*100:0;
    // V63.64: Kumuliertes Sparguthaben tracken (für Bank-Charts: Equity-Aufbau, Waterfall)
    bspar_kum_proj += (bspar_y2 || 0);
    // Effektive Restschuld = formal aufgenommen MINUS bereits angespartes BSV-Guthaben.
    // Sinn: User sieht in Charts die "wirtschaftliche" Schuld, die ihn am Ende noch belastet.
    // Bei Standard-Annuität ohne BSV ist eff_rs == rs.
    // ═══════════════════════════════════════════════════════════════
    // V269-03: Anteilige Berechnung Jahr 1 (Schuldzinsen + Tilgung)
    // Exakte Monatsschleife. Wirkt nur wenn d1_auszahl oder WU/kaufdat
    // ein Startdatum innerhalb von Jahr 1 ergeben (monthsY1 < 12).
    // ═══════════════════════════════════════════════════════════════
    var _v353_anteilig_hit = false;  // V353-y1-recompute: markiert ob zy2/ty2 anteilig angepasst wurden
    if (y === 1 && typeof window.DealPilotAnteilig === 'object') {
      try {
        var _v269_startISO = window.DealPilotAnteilig.getFinanzierungStartDate
          ? window.DealPilotAnteilig.getFinanzierungStartDate() : null;
        /* v2209 · Die Monate zaehlen gegen das Jahr, mit dem die Projektion
           BEGINNT (_v268_baseYear = WU, sonst Kaufdatum) - nicht gegen das
           Jahr der Auszahlung selbst. So wurde die Auszahlung immer mit
           ihrem eigenen Jahr verglichen: gemessen an 2026-1052 (WU
           23.12.2024, d1_auszahl 01.2025) stand Jahr 1 = 2024 mit EINEM
           Monat Miete (7.930 EUR) gegen VOLLE 56.800 EUR Zinsen. Richtig
           ist 0 - vor der Auszahlung faellt kein Zins an. */
        var _v269_baseY = (typeof _v268_baseYear === 'number') ? _v268_baseYear
          : (window.DealPilotAnteilig.getFinanzierungBaseYear
              ? window.DealPilotAnteilig.getFinanzierungBaseYear() : null);
        var _v269_monthsY1 = window.DealPilotAnteilig.getFinanzierungMonths
          ? window.DealPilotAnteilig.getFinanzierungMonths(_v269_startISO, _v269_baseY) : 12;

        // V269a2-monthsY1-zero: monthsY1 === 0 separat behandeln
        if (_v269_monthsY1 === 0) {
          // Auszahlung im Folgejahr → keine Zinsen/Tilgung in diesem Jahr
          _v353_anteilig_hit = true;  // V353
          zy2 = 0;
          ty2 = 0;
          if (typeof bspar_y2 === 'number') bspar_y2 = 0;
          State._v269_y1_months = 0;
          State._v269_y1_startDate = _v269_startISO;
        } else if (_v269_monthsY1 > 0 && _v269_monthsY1 < 12) {
          _v353_anteilig_hit = true;  // V353
          // CASE: Aussetzung (D1 ist Tilgungsaussetzungsdarlehen)
          if (_d1IsAussetzung) {
            // Aussetzung: nur Zinsen anteilig, keine Tilgung, BSV-Sparrate anteilig
            var _v269_r = window.DealPilotAnteilig.computeY1Aussetzung(d1, d1z * 100, _v269_monthsY1);
            zy2 = _v269_r.zins;
            ty2 = 0;
            // BSV-Sparrate anteilig (12 Monate Jahres-Sparrate × Anteil)
            if (typeof bspar_y2 === 'number' && bspar_y2 > 0) {
              bspar_y2 = (bspar_y2 / 12) * _v269_monthsY1;
            }
            // rs3 bleibt: bei Aussetzung wird Y1 nicht getilgt, RS = d1 (oder evtl. schon
            // reduziert durch BSV-Lifecycle-Logik — wir lassen es wie es ist)
          } else {
            // CASE: Standard-Annuität (D1)
            // d1t kann 0 sein bei Voll-Tilger ohne T-Anteil — dann ist es effektiv Aussetzung
            // Wir nutzen Annuitaet wenn d1t > 0
            if (d1t > 0) {
              var _v269_rA = window.DealPilotAnteilig.computeY1Annuitaet(d1, d1z * 100, d1t * 100, _v269_monthsY1, d1_tf);   /* v3980 */
              zy2 = _v269_rA.zins;
              ty2 = _v269_rA.tilg;
              // Restschuld korrekt: anstatt komplett getilgt für volles Jahr,
              // nur _v269_monthsY1 Monate getilgt
              rs3 = _v269_rA.restschuld;
            } else {
              // d1t = 0 (kein Tilgungsanteil): nur Zinsen anteilig
              var _v269_rZ = window.DealPilotAnteilig.computeY1Aussetzung(d1, d1z * 100, _v269_monthsY1);
              zy2 = _v269_rZ.zins;
              ty2 = 0;
              // rs3 unverändert lassen
            }
          }
          // Marker setzen für State (Debug)
          State._v269_y1_months = _v269_monthsY1;
          State._v269_y1_startDate = _v269_startISO;
        }
      } catch(_v269_e) {
        console.warn('[V269-03] Anteilig Jahr 1 Fehler:', _v269_e.message);
      }
    }

    // V353-y1-recompute: Wenn die Anteilig-Schleife zy2/ty2/bspar_y2 angepasst hat,
    //   die abgeleiteten Werte (oben mit VOLLEM zy2 berechnet) jetzt NEU rechnen.
    //   Sonst tragen cfop_y/taxEffect_y/cfns_y noch die vollen Jahres-Zinsen.
    // ═══════════════════════════════════════════════════════════════
    // V354-d2-strang: Darlehen 2 als paralleler Strang (Annuitaet/KfW; Aussetzung = reines
    //   Zinsdarlehen ohne Tilgungstraeger). Eigene Zinsbindung d2_bindj, optionale eigene
    //   Anschlussfinanzierung (d2_anschl_enable -> d2_az/d2_at), eigene Y1-Anteiligkeit
    //   ueber d2_auszahl. D1-Logik bleibt unberuehrt; D2 wird auf zy2/ty2 addiert.
    // ═══════════════════════════════════════════════════════════════
    var _v354_d2_active = false;
    if (typeof d2_enabled !== 'undefined' && d2_enabled && d2 > 0 && rs3_d2 > 0) {
      _v354_d2_active = true;
      var zy2_d2 = 0, ty2_d2 = 0, _d2Zu = 0, _d2MonJ = 12;   /* v5250f2 */
      if (_d2IsAussetzung) {
        // Reines Zinsdarlehen (kein Tilgungstraeger im Modell) -> RS konstant
        zy2_d2 = rs3_d2 * d2z;
        ty2_d2 = 0;
      } else if (y <= d2_bindj) {
        // Zinsbindungsphase: Annuitaet - v3029-rechnen: Monat fuer Monat
        var _d2Jm = _d2Sonder ? _d2Lauf(rs3_d2, d2z, d2_rate_m, 12, _d2VorMon) : _jahrMonatlich(rs3_d2, d2z, d2_rate_m);   /* v5250f2 */
        zy2_d2 = _d2Jm.zy; ty2_d2 = _d2Jm.ty; _d2Zu = _d2Jm.zuschuss || 0;
      } else if (d2_anschl_enable) {
        // Eigene Anschlussfinanzierung (Checkbox)
        /* v3760: die Rate steht EINMAL fest (Restschuld am Ende der Bindung × Anschlusszins + -tilgung),
           wie bei Darlehen I (State.rs1). Bis v3759 wurde sie jedes Jahr neu auf die schon getilgte
           Restschuld gerechnet - die Rate sank Jahr fuer Jahr und Darlehen II wurde kaum getilgt. */
        if (_d2RateAnProj == null) _d2RateAnProj = rs3_d2 * (d2_az + d2_at);
        var _rate_d2_an = _d2RateAnProj;
        var _d2JmA = _jahrMonatlich(rs3_d2, d2_az, _rate_d2_an / 12);   /* v3029-rechnen */
        zy2_d2 = _d2JmA.zy; ty2_d2 = _d2JmA.ty;
      } else {
        // Variante (c): laeuft mit eigener Annuitaet weiter (durchfinanziert)
        var _d2JmC = _jahrMonatlich(rs3_d2, d2z, d2_rate_m);   /* v3029-rechnen */
        zy2_d2 = _d2JmC.zy; ty2_d2 = _d2JmC.ty;
      }
      // Y1-Anteiligkeit fuer D2 (eigenes Auszahlungsdatum d2_auszahl, sonst WU-Fallback)
      if (y === 1 && typeof window.DealPilotAnteilig === 'object') {
        try {
          var _d2_startISO = window.DealPilotAnteilig.getFinanzierungStartDate
            ? window.DealPilotAnteilig.getFinanzierungStartDate('d2_auszahl') : null;
          /* v2209 · wie D1: gegen das Projektionsjahr 1, nicht gegen das eigene Auszahlungsjahr */
          var _d2_baseY = (typeof _v268_baseYear === 'number') ? _v268_baseYear
            : (window.DealPilotAnteilig.getFinanzierungBaseYear
                ? window.DealPilotAnteilig.getFinanzierungBaseYear('d2_auszahl') : null);
          var _d2_months = window.DealPilotAnteilig.getFinanzierungMonths
            ? window.DealPilotAnteilig.getFinanzierungMonths(_d2_startISO, _d2_baseY) : 12;
          if (_d2_months === 0) {
            zy2_d2 = 0; ty2_d2 = 0;
          } else if (_d2_months > 0 && _d2_months < 12) {
            if (_d2IsAussetzung) {
              var _d2rA0 = window.DealPilotAnteilig.computeY1Aussetzung(d2, d2z * 100, _d2_months);
              zy2_d2 = _d2rA0.zins; ty2_d2 = 0;
            } else if (_d2Sonder) {
              /* v5250f2 · tilgungsfreie Monate und Zuschuss auch im angebrochenen ersten Jahr */
              var _d2rS = _d2Lauf(d2, d2z, d2_rate_m, _d2_months, 0);
              zy2_d2 = _d2rS.zy; ty2_d2 = _d2rS.ty; rs3_d2 = _d2rS.rs; _d2Zu = 0;
            } else {
              var _d2rA = window.DealPilotAnteilig.computeY1Annuitaet(d2, d2z * 100, d2t * 100, _d2_months);
              zy2_d2 = _d2rA.zins; ty2_d2 = _d2rA.tilg;
              rs3_d2 = _d2rA.restschuld;  // RS nach anteiliger Tilgung (Annuitaet Y1)
            }
            _d2MonJ = _d2_months;
            State._v354_d2_y1_months = _d2_months;
          }
        } catch(_d2_e) { console.warn('[V354] D2 Y1-Anteil:', _d2_e.message); }
      }
      // RS fortschreiben (ausser Y1-Annuitaet, wo rs3_d2 schon gesetzt wurde, und Aussetzung)
      if (!(y === 1 && State._v354_d2_y1_months) && !_d2IsAussetzung) {
        rs3_d2 = Math.max(0, rs3_d2 - ty2_d2 - _d2Zu);   /* v5250f2: Tilgungszuschuss ohne Geldfluss */
      }
      _d2VorMon += _d2MonJ;
      // D2 zu Gesamt-Zins/Tilgung addieren
      zy2 += zy2_d2;
      ty2 += ty2_d2;
    }
    /* v3215 · W-17: weitere Darlehen je Jahr aus dem Plan des Kerns (Zins, Tilgung,
       Restschuld) - Jahr 1 mit denselben Monaten wie Darlehen I, spaetere
       Start-Jahre ab Januar. */
    var _dw_y = _dwAktiv ? _dwJahr(y) : null;
    if (_dw_y) { zy2 += _dw_y.zins; ty2 += _dw_y.tilg; rs3_dw = _dw_y.rs_ende; }
    // V353-y1-recompute (V354 erweitert): cfop_y/taxEffect_y/cfns_y mit finalen zy2/ty2
    //   neu rechnen, wenn D1-Y1 anteilig ODER D2 aktiv ist.
    if (_v353_anteilig_hit || _v354_d2_active || _dwAktiv) {
      cfop_y_operativ = nkm_y2 - bwk_cf_y2 - zy2;
      zve_op_y        = nkm_y2 - bwk_st_y2 - zy2;   /* v1898 */
      cfop_y          = cfop_y_operativ - ty2 - bspar_y2;
      taxEffect_y     = _mtxYear(zve_op_y - _afaJahr(y), _v268_baseYear + y - 1, zy2);   /* v1878 · v1898 · v3268 */
      cfns_y          = cfop_y - taxEffect_y;
      // eq_y/ltv_y mit aktueller kombinierter RS aktualisieren (rs3_d2 ggf. Y1-reduziert)
      var _rs_comb2 = rs3 + (typeof rs3_d2 === 'number' ? rs3_d2 : 0) + rs3_dw;   /* v3215: + weitere */
      eq_y  = wert_y - _rs_comb2;
      ltv_y = wert_y > 0 ? _rs_comb2 / wert_y * 100 : 0;
    }
    /* v2984 · Privatobjekt im Stichtagsjahr: nur die Monate vor dem Stichtag.
       Der Schnitt wirkte bisher nur in der Vermoegens-/CF-Schleife (v816-ef) —
       die Projektion und damit der Steuer-Reiter rechneten das Stichtagsjahr
       voll, neben dem vollen Jahr der Gesellschaft (Pruefbericht, Fehler 2). */
    var _afaPush = _afaJahr(y);
    if (_v816cut.active && y === btj && _v816cut.factor < 1) {
      var _cf = _v816cut.factor;
      nkm_y2 *= _cf; wm_y2 *= _cf; bwk_y2 *= _cf; bwk_cf_y2 *= _cf; bwk_st_y2 *= _cf;
      zy2 *= _cf; ty2 *= _cf; bspar_y2 = (bspar_y2 || 0) * _cf; _afaPush *= _cf;
      cfop_y_operativ = nkm_y2 - bwk_cf_y2 - zy2;
      zve_op_y        = nkm_y2 - bwk_st_y2 - zy2;
      cfop_y          = cfop_y_operativ - ty2 - bspar_y2;
      taxEffect_y     = _mtxYear(zve_op_y - _afaPush, _v268_baseYear + y - 1, zy2);
      cfns_y          = cfop_y - taxEffect_y;
    }
    /* v3992 · F6 Disagio und Bereitstellungszinsen: Werbungskosten mindern die Steuer des Jahres (wie Schuldzinsen,
       auch in der Hinzurechnung § 8 Nr. 1 GewStG), die Zahlung mindert den Cashflow des Jahres. Ohne Eingabe leer. */
    var _fk_y = _fkJahr[cal] || null;
    if (_fk_y) {
      zve_op_y   -= _fk_y.wk;
      taxEffect_y = _mtxYear(zve_op_y - _afaPush, _v268_baseYear + y - 1, zy2 + _fk_y.wk);
      cfns_y      = cfop_y - taxEffect_y;
      cfop_y -= _fk_y.cf; cfns_y -= _fk_y.cf;
    }
    var su_y = (_suJahr[cal] > 0) ? _suJahr[cal] : 0;   /* v3092 · N100: nach allen Neuberechnungen oben abziehen */
    if (su_y) { cfop_y -= su_y; cfns_y -= su_y; }
    var san_y = (_spJahr[cal] > 0) ? _spJahr[cal] : 0;   /* v3214 · N137: geplante Sanierung, Einmalzahlung */
    if (san_y) { cfop_y -= san_y; cfns_y -= san_y; }
    var _rs_push = rs3 + (typeof rs3_d2 === 'number' ? rs3_d2 : 0) + rs3_dw;  // V354: kombinierte RS fuer Anzeige · v3215: + weitere
    /* v3760 · Rechen-Audit 18.11.2026: das Bausparguthaben mindert die WIRTSCHAFTLICHE Restschuld nur, solange es
       noch NICHT verrechnet ist. Ab dem Zuteilungsjahr ist rs3 schon um das Guthaben gekuerzt (Abloesung, oben) -
       bis v3759 zog eff_rs es ein zweites Mal ab (gemessen: 135.729 statt 183.729 € im Zuteilungsjahr, Bank-PDF
       „Effektive Restschuld am Bindungsende", Restschuld-Grafik und LTV der Bank-Charts). */
    var eff_rs = Math.max(0, _rs_push - ((typeof bsv_zuteil_jahr === 'number' && y >= bsv_zuteil_jahr) ? 0 : bspar_kum_proj));
    State.cfRows.push({y:y,cal:cal,nkm_m:nkm_y2/12,wm_m:(wm_j>0?wm_y2*warm_j/wm_j:0)/12 /* v2484: Anzeige Warmmiete ohne Zusatzeinnahmen */,nkm_y:nkm_y2,bwk_y:bwk_y2,bwk_cf_y:bwk_cf_y2,bwk_st_y:bwk_st_y2,su_y:su_y,zy:zy2,ty:ty2,bspar_y:bspar_y2,bspar_kum:bspar_kum_proj,eff_rs:eff_rs,cfop_y:cfop_y,cfns_y:cfns_y,wm_y:wm_y2,rs:_rs_push,wert_y:wert_y,eq_y:eq_y,ltv_y:ltv_y,tax_y:taxEffect_y,afa_y:_afaPush,zve_y:zve_op_y-_afaPush,rs_d1:rs3,rs_d2:(typeof rs3_d2==='number'?rs3_d2:null),rs_dw:(_dwAktiv?rs3_dw:null),zy_dw:(_dw_y?_dw_y.zins:null),ty_dw:(_dw_y?_dw_y.tilg:null),san_y:san_y,fk_disagio_y:(_fk_y?_fk_y.disagio_wk:0),fk_bz_y:(_fk_y?_fk_y.bz_wk:0),fk_cf_y:(_fk_y?_fk_y.cf:0)});   /* v3992 · F6 */  /* v2989: Restschuld je Darlehen fuer die Jahresstaende (jahresstaende.js) - nur mitgefuehrt, nichts neu gerechnet */  /* v2166: AfA und steuerliches Ergebnis je Jahr - fuer die Pilot-Analyse (Werbungskosten, Jahr der Wende) */
  }
  /* v1898 · WOHER DAS zvE JE JAHR KAM — die Herkunft ist ausweisbar, statt
     dass eine Zahl ohne Vermerk dasteht. 'steuerzeitraum' = aus Marcels
     Einstellungen, 'feld-zve' = aus dem Feld im Reiter Steuern,
     'keine' = es gibt keine Basis, es wurde linear mit dem Grenzsatz
     gerechnet (und nichts geschaetzt). */
  State.zveHerkunft = _zveQuellen;
  // V111 STEUER-KONSISTENZ-FIX (V113 erweitert): Cashflow-Tabelle, CF-Projektion, Steuerverlauf,
  //   Vermögenszuwachs-Aufschlüsselung und CF-Vergleich-Heute/EZB/Anschluss müssen identische
  //   Steuer-Werte zeigen. Single Source of Truth: _computeYearTotal() (= das was auch
  //   Steuerverlauf und Steuerformular nutzen).
  //
  //   Quick-Methode `(cfop_y_operativ - afa) * grenz` ignoriert Sanierung, Möblierung,
  //   umlagefähige NK, Verwaltungs-Splits, Kontoführung etc. Daher die Abweichungen die
  //   Marcel beobachtete (CF-Tabelle 84 € vs Steuerverlauf andere Werte; Vermögenszuwachs
  //   "Steuerbelastung -3.317" vs Steuerverlauf "+781 Erstattung über 10 Jahre").
  if (typeof _computeYearTotal === 'function' && typeof Tax !== 'undefined') {
    try {
      // (1) cfRows.tax_y und cfRows.cfns_y überschreiben
      // V119: Während wir cfRows neu rechnen, summieren wir auch die einzelnen
      //   Komponenten (Miete/BWK/Zins/Tilg/BSpar) konsistent aus cfRows. Damit ist
      //   die Aufschlüsselung exakt = Hauptzeile (= Σ cfns_y). Vorher kam die
      //   Aufschlüsselung aus der ersten Schleife mit Quick-Methode, deshalb wich
      //   sie ~62k von der Hauptzeile ab (Marcels Bäckerstr.7-Bug).
      var _taxKumNew = 0;
      var _mieteKumNew = 0, _bwkKumNew = 0, _zinsKumNew = 0;
      var _tilgKumNew  = 0, _bsparKumNew = 0;
      State.cfRows.forEach(function(r, idx) {
        var totals = _computeYearTotal(r.cal, idx);
        if (totals && typeof totals.taxDelta === 'number' && !isNaN(totals.taxDelta)) {
          /* v2212c · GmbH/UG: _computeYearTotal (tax.js) rechnet IMMER Einkommen-
             steuer mit Erstattung - auch fuer eine Gesellschaft. Diese Zeile
             ueberschrieb damit die richtige KSt aus _mtxYear in jeder Projektions-
             zeile. Gemessen 14.10.2026 an 2026-1008 (Halter GmbH): Jahr 1 zvE
             1.953 EUR -> 814 EUR Steuer (42 %), Jahr 2 -207 EUR Erstattung.
             Jetzt: Ergebnis des Jahres aus derselben Rechnung, besteuert mit dem
             Halter-Regime (KSt ab Stichtag, keine Erstattung). Privat unveraendert. */
          r.tax_y = (_mandRate != null && typeof totals.ergebnis === 'number' && isFinite(totals.ergebnis))
            ? _mtxYear(totals.ergebnis, r.cal, (totals.values && Number(totals.values.schuldzinsen)) || 0)
            : totals.taxDelta;
          r.cfns_y = r.cfop_y - r.tax_y;
          if (typeof totals.ergebnis === 'number' && isFinite(totals.ergebnis)) r.zve_steuer = totals.ergebnis;   /* v3314a: steuerliches Ergebnis des Jahres (mit Einmalkosten) */
        }
        _taxKumNew += (r.tax_y || 0);
        // V119: Komponenten konsistent zu cfns_y akkumulieren
        _mieteKumNew += (r.nkm_y || 0);
        _bwkKumNew   += (r.bwk_cf_y || r.bwk_y || 0);
        _zinsKumNew  += (r.zy || 0) + (r.fk_cf_y || 0);   /* v3992 · F6 Finanzierungskosten einmalig */
        _tilgKumNew  += (r.ty || 0);
        _bsparKumNew += (r.bspar_y || 0);
      });

      // (2) State.kpis.steuer (Year 1) und cf_ns für CF-Vergleich-Heute
      if (State.kpis && State.cfRows[0]) {
        // V351-cfns-volljahr (Option B): Bewertung/Score immer auf VOLLES Jahr (eingeschwungen),
        // unabhängig vom WÜ-Monat. Volljahr-cf_ns/cf_m stammen aus dem State (Z.1854, vor hier
        // gesetzt) — NICHT mit dem Y1-Rumpfjahr (cfRows[0]) überschreiben. Steuer bleibt Y1.
        var _v351_cfns_full = State.kpis.cf_ns;   // Volljahr CF n.St. (volle Miete+Zins+Tilg+Steuer)
        var _v351_cfm_full  = State.kpis.cf_m;    // Volljahr CF v.St. / 12
        State.kpis.steuer = State.cfRows[0].tax_y;   // Y1-Steuer (anteilig) — für Steuerverlauf/-modul
        State.kpis.cf_ns  = _v351_cfns_full;          // Volljahr statt cfRows[0].cfns_y
        State.kpis.cf_m   = _v351_cfm_full;           // Volljahr statt cfRows[0].cfop_y/12
        /* v3314a · N157 · IM BESTAND KOMMT DER GANZE HEUTE-WERT AUS DEM STEUERJAHR.
           Koordination 11.11.2026: „Steuer 2026 mit Erhaltung 2025 ist in sich widerspruechlich."
           Bis v3314 rechnete heute die Steuer 2026 auf das Ergebnis des ERSTEN Jahres
           (Westerfeldstr.: Erhaltung 10.000 aus 2025, Konstanz 38.000). Jetzt: ist das Steuerjahr
           ein spaeteres Jahr als das Kaufjahr (Bestand), sind Miete, Bewirtschaftung, Zins,
           Tilgung, Einmalkosten, AfA, Steuer und beide Cashflows die Zeile DIESES Jahres der
           Projektion (volles Jahr, Steuer aus _computeYearTotal mit zvE und Saldo des Jahres).
           CF n. St. = CF v. St. - Steuer bleibt damit im selben Jahr. Ankauf (Kaufjahr) wie bisher:
           das eingeschwungene volle erste Jahr. Projektion und Phasen EZB/Anschluss unberuehrt. */
        State.kpis.heute = null;
        var _hIdx = (State.kpis.steuerjahr_art === 'laufend' && State.cfRows[0] && State.kpis.steuerjahr)
          ? (State.kpis.steuerjahr - State.cfRows[0].cal) : 0;
        var _hR = (_hIdx >= 1) ? State.cfRows[_hIdx] : null;
        if (_hR && isFinite(_hR.cfop_y) && isFinite(_hR.cfns_y)) {
          State.kpis.heute = { jahr: _hR.cal, idx: _hIdx, nkm: _hR.nkm_y, bwk: _hR.bwk_y, bwk_cf: _hR.bwk_cf_y,
            zins: _hR.zy, tilg: _hR.ty, bspar: _hR.bspar_y || 0, su: _hR.su_y || 0, cf_op: _hR.cfop_y,
            steuer: _hR.tax_y, cf_ns: _hR.cfns_y, afa: _hR.afa_y, zve: (typeof _hR.zve_steuer === 'number') ? _hR.zve_steuer : _hR.zve_y };
          State.kpis.cf_op = _hR.cfop_y;
          State.kpis.cf_ns = _hR.cfns_y;
          State.kpis.cf_m  = _hR.cfop_y / 12;
          /* v4610 · EK-Rendite im Bestand aus derselben Jahreszeile wie Cashflow und Steuer (danach Kachel neu) */
          try {
            var _e4 = State.kpis.ekr4;
            if (_e4 && window.DpEkRendite) {
              var _e4n = DpEkRendite.rechne({ cf_op: _hR.cfop_y, steuer: _hR.tax_y, tilg: _hR.ty, bspar: _hR.bspar_y || 0, ek: _e4.ek,
                wert: _e4.wert, darlehen0: _e4.darlehen0, uebergang: g('wirtschaftlicher_uebergang') || g('kaufdat') || null,
                stichtag: (State.wert_anker && State.wert_anker.wert > 0) ? State.wert_anker.datum : null, wstg: _e4.wstg });
              if (_e4n) { _e4n.wert_text = _e4.wert_text; _e4n.jahr = _hR.cal; if (_e4.hebel_in && DpEkRendite.hebel) { _e4n.hebel_in = _e4.hebel_in; _e4n.hebel = DpEkRendite.hebel(_e4n, _e4.hebel_in); } State.kpis.ekr4 = _e4n; try { window._dpEkrZeigen(_e4n); } catch (_eZ) {} }
            }
          } catch (_eE4h) {}
          try {
            st('steuer_j', fE(-_hR.tax_y, 0) + (_hR.tax_y < 0 ? ' (Erstattung)' : ' (Belastung)'));
            st('sc-today', fE(_hR.cfns_y, 0, true));
          } catch (_eH) {}
        }
      }

      // (3) State.kpis.ster_ezb (Year bindj) für CF-Vergleich-Ende-Zinsbindung
      if (State.kpis && State.bindj) {
        /* v2852 · das letzte Jahr GANZ in der Bindung (Monate ab Finanzierungsbeginn) */
        var ezbIdx = Math.min((typeof State._zbEzbIdx === 'number' ? State._zbEzbIdx : (State.bindj || 1) - 1), State.cfRows.length - 1);
        if (State.cfRows[ezbIdx]) {
          State.kpis.ster_ezb  = State.cfRows[ezbIdx].tax_y;
          State.kpis.cf_ns_ezb = State.cfRows[ezbIdx].cfns_y;
        }
      }

      // (4) State.kpis.ster_an (Year bindj+1) für CF-Vergleich-Anschluss
      if (State.kpis && State.bindj) {
        /* v2852 · das erste Jahr GANZ im Anschluss */
        var anIdx = Math.min((typeof State._zbAnIdx === 'number' ? State._zbAnIdx : (State.bindj || 1)), State.cfRows.length - 1);
        if (State.cfRows[anIdx]) {
          State.kpis.ster_an  = State.cfRows[anIdx].tax_y;
          State.kpis.cf_ns_an = State.cfRows[anIdx].cfns_y;
        }
      }

      // (5) Vermögenszuwachs-Anzeigen aus _taxKumNew nachziehen
      //     vz-info-tax: V116 — signed Anzeige + Farbe.
      //                  Negativ (= Erstattung) → "+ N €" grün
      //                  Positiv (= Belastung)  → "− N €" rot
      //                  Vorher fehlte die Farbe komplett (Marcels Beobachtung).
      //     vz-steuer:   V116 — signed Anzeige. Bei Erstattung grün "+", bei Belastung rot "−".
      //                  Vorher zeigte das Feld "0" wenn die Summe eine Belastung war (Marcels Bug).
      var _vzTaxEl = document.getElementById('vz-info-tax');
      if (_vzTaxEl) {
        if (_taxKumNew < 0) {
          // Erstattung kumuliert
          _vzTaxEl.textContent = '+ ' + fE(Math.abs(_taxKumNew), 0);
          _vzTaxEl.classList.remove('c-red');
          _vzTaxEl.classList.add('c-green');
        } else if (_taxKumNew > 0) {
          // Belastung kumuliert
          _vzTaxEl.textContent = '− ' + fE(Math.abs(_taxKumNew), 0);
          _vzTaxEl.classList.remove('c-green');
          _vzTaxEl.classList.add('c-red');
        } else {
          _vzTaxEl.textContent = fE(0, 0);
          _vzTaxEl.classList.remove('c-red', 'c-green');
        }
      }
      // V116: vz-steuer-Hauptzeile + Label dynamisch
      var _vzStvEl = document.getElementById('vz-steuer');
      if (_vzStvEl) {
        if (_taxKumNew < 0) {
          // Erstattung → grün, +
          _vzStvEl.textContent = '+ ' + fE(Math.abs(_taxKumNew), 0);
          _vzStvEl.classList.remove('c-red');
          _vzStvEl.classList.add('c-green');
        } else if (_taxKumNew > 0) {
          // Belastung → rot, −
          _vzStvEl.textContent = '– ' + fE(Math.abs(_taxKumNew), 0);
          _vzStvEl.classList.remove('c-green');
          _vzStvEl.classList.add('c-red');
        } else {
          _vzStvEl.textContent = fE(0, 0, true);
          _vzStvEl.classList.remove('c-red');
          _vzStvEl.classList.add('c-green');
        }
        // Label-Text neben dem Wert ("+ Steuervorteil" ↔ "− Steuerbelastung")
        var _vzStvLabel = _vzStvEl.parentElement && _vzStvEl.parentElement.querySelector('span');
        if (_vzStvLabel) {
          if (_taxKumNew > 0) {
            _vzStvLabel.innerHTML = '− Steuerbelastung <span class="cf-hint">(kumulierte Mehrsteuer über die Laufzeit)</span>';
          } else {
            _vzStvLabel.innerHTML = '+ Steuervorteil <span class="cf-hint">(kumulierte Erstattung aus V+V-Verlusten)</span>';
          }
        }
      }
      // V117: vz-info-summe (echte Aufschlüsselungs-Summe) mit _taxKumNew nachziehen.
      //   Sonst greift hier der Quick-Methode-Wert tax_kum aus der ersten Schleife.
      // V119: Marcels Bäckerstr.7-Bug — Hauptzeile zeigte -156k, Aufschlüsselung -218k.
      //   Ursache: Komponenten kamen aus der ersten Schleife (Quick), Hauptzeile aus cfRows.
      //   Fix: Komponenten alle aus cfRows nehmen (oben akkumuliert), Summe zwangsläufig
      //   identisch zur Hauptzeile.
      // Die DOM-Felder vz-info-miete/bwk/zins/tilg/bspar mit Pass-Werten aktualisieren
      st('vz-info-miete', fE(_mieteKumNew, 0));
      /* v1137-plausi · Dieselbe Zeile eins weiter vergessen. Der
       * Plausi-Check zeigte weiter den Wert aus der ERSTEN Schleife
       * (Quick-Methode), waehrend die Aufschlüsselung darueber laengst
       * aus cfRows kam — im Pruefdurchgang gemessen: 198.709 € gegen
       * 200.868 € fuer dieselbe Groesse, sichtbar untereinander im
       * selben Reiter. Genau der Bäckerstr.-7-Fehler aus V119, nur an
       * einer weiteren Stelle. */
      st('vz-plausi-mit', fE(_mieteKumNew, 0));
      st('vz-info-bwk',   '–' + fE(_bwkKumNew, 0));
      st('vz-info-zins',  '–' + fE(_zinsKumNew, 0));
      st('vz-info-tilg',  '–' + fE(Math.max(0, _tilgKumNew), 0));
      // BSpar-Zeile sichtbar nur wenn BSV aktiv
      var _vzInfoBsparElPass = document.getElementById('vz-info-bspar-row');
      if (_vzInfoBsparElPass) {
        if (_bsparKumNew > 0) {
          _vzInfoBsparElPass.style.display = '';
          st('vz-info-bspar', '–' + fE(_bsparKumNew, 0));
        } else {
          _vzInfoBsparElPass.style.display = 'none';
        }
      }
      var _vzSummeEl2 = document.getElementById('vz-info-summe');
      if (_vzSummeEl2) {
        // V119: Summe = arithmetische Summe der cfRows-Komponenten = exakt _cfKontoSigned
        var _vzSummeEchtNew =
          _mieteKumNew -
          _bwkKumNew -
          _zinsKumNew -
          Math.max(0, _tilgKumNew) -
          _bsparKumNew;   /* v2832: vor Steuern */
        if (_vzSummeEchtNew >= 0) {
          _vzSummeEl2.textContent = fE(_vzSummeEchtNew, 0, true);
          _vzSummeEl2.classList.remove('c-red');
          _vzSummeEl2.classList.add('c-gold');
        } else {
          _vzSummeEl2.textContent = '– ' + fE(Math.abs(_vzSummeEchtNew), 0);
          _vzSummeEl2.classList.remove('c-gold', 'c-green');
          _vzSummeEl2.classList.add('c-red');
        }
        var _vzSummeLabelEl2 = _vzSummeEl2.parentElement && _vzSummeEl2.parentElement.querySelector('span');
        if (_vzSummeLabelEl2) {
          if (_vzSummeEchtNew >= 0) {
            _vzSummeLabelEl2.innerHTML = '<b>= Kumulierter CF-Überschuss <span class="cf-hint">(nach Tilgung, vor Steuern)</span></b>';
          } else {
            _vzSummeLabelEl2.innerHTML = '<b>= Kumulierter CF-Verlust <span class="cf-hint">(Eigenmittel müssen über die Laufzeit zugeschossen werden)</span></b>';
          }
        }
      }

      // (6) State._vz mit korrigierten Werten — Charts und Bank-Cockpit lesen daraus.
      //     V116: steuervorteil ist jetzt SIGNED (negativ = Belastung). Damit greift
      //     der Effekt sauber im Vermögenszuwachs durch — Belastung mindert das Plus.
      //     V118: cf_ueberschuss_konto auch SIGNED — bei dauerhaftem Verlust mindert das den
      //     Vermögenszuwachs, statt durch Math.max(0, …) auf 0 abgeschnitten zu werden.
      if (State._vz) {
        // V118: cf_ueberschuss_konto aus cfRows neu summieren — SIGNED, ohne Math.max(0,…)
        var _cfKontoSigned = 0;
        var _tilgKumFromCfRows = 0;  // V121
        State.cfRows.forEach(function(r){
          _cfKontoSigned += (r.cfns_y || 0);
          _tilgKumFromCfRows += (r.ty || 0);
        });
        var _cfVorStSigned = _cfKontoSigned + _taxKumNew;   /* v2832: Baustein 2 vor Steuern */
        State._vz.cf_ueberschuss_konto = _cfVorStSigned;
        State._vz.cf_nach_steuer = _cfKontoSigned;
        State._vz.tilgung_kum   = _tilgKumFromCfRows;  // V121: Single Source of Truth
        State._vz.tax_kum       = _taxKumNew;
        State._vz.steuervorteil = -_taxKumNew;  // V116 signed
        State._vz.cfkum         = _cfKontoSigned;  // V118 raw, kann negativ sein

        // V120: tilg_durch_einnahmen / tilg_eigenanteil mit echtem cfkum neu rechnen
        //   Marcels Bug-Bericht: Chart-Footer "Tilgung-vom-Mieter +211.980 €" bei Bäckerstr.7
        //   passte zu KEINER Definition. Ursache: tilg_durch_einnahmen wurde NUR oben mit der
        //   Quick-Methode-cfkum berechnet und nie korrigiert wenn cfkum signed neu kam.
        //   Jetzt: Pass rechnet beide Komponenten konsistent zum signed cfkum neu.
        // V121: _tilgKumState aus cfRows summieren (statt aus State._vz das aus der ersten
        //   Schleife kommt) — sonst Inkonsistenz.
        var _tilgKumState = _tilgKumFromCfRows;
        var _bsparKumState = State._vz.bspar_kum || 0;
        var _vermBuilt = _tilgKumState + _bsparKumState;
        // tilg_eigenanteil = der Betrag den der User aus Eigenmitteln für Tilgung+BSV
        // zugeschossen hat; gedeckelt auf _vermBuilt damit es nicht über die echte Tilgung hinaus geht.
        var _tilgEigenanteilNew = (_cfKontoSigned < 0) ? Math.min(-_cfKontoSigned, _vermBuilt) : 0;
        var _tilgVomMieterNew = Math.max(0, _tilgKumState - _tilgEigenanteilNew);
        var _bsparVomMieterNew = Math.max(0, _bsparKumState - Math.max(0, _tilgEigenanteilNew - _tilgKumState));
        State._vz.tilg_eigenanteil = _tilgEigenanteilNew;
        State._vz.tilg_durch_einnahmen = _tilgVomMieterNew;
        State._vz.bspar_durch_einnahmen = _bsparVomMieterNew;

        // Vermögenszuwachs neu kalkulieren — alle Komponenten signed
        var _newVz =
          _tilgVomMieterNew +
          _bsparVomMieterNew +
          _cfVorStSigned +              // v2832: vor Steuern (vorher Σ cfns - Steuer doppelt)
          State._vz.steuervorteil +     // V116 signed
          Math.max(0, State._vz.wertsteig_kum || 0);
        State._vz.verm_zuwachs = _newVz;
        /* v2850 · Equity Multiple aus DERSELBEN Summe wie die Box daneben.
           `em` kam aus der ersten Schleife: dort ist `cfkum` der Cashflow VOR
           Tilgung, und `verm_zuwachs` zaehlte Tilgung-vom-Mieter UND den
           Cashflow vor Tilgung - die Tilgung doppelt. Gemessen 22.10.2026:
           2026-001 Box „+77.068 € / 20.000 € EK", daneben „Equity Multiple 6,3 x"
           (richtig 3,9); 2026-1054 3,7 x gegen 2,9 x im Vermoegensaufbau-Chart.
           Kennzahlen-Tabelle, Kachel, Box, PDF und KI lesen State.kpis.em. */
        if (State.kpis && ekv > 100) {
          State.kpis.em = _newVz / ekv;
          st('kpi-em', fX(State.kpis.em));
          st('r-em', fX(State.kpis.em));
          st('vz-em', fX(State.kpis.em));
          try { setKpiColor('kpi-em', State.kpis.em, 2, 1); } catch (_eEm) {}
        }
        // V118: vz-gesamt mit Farbe und Label-Wechsel
        var _vzGesEl = document.getElementById('vz-gesamt');
        if (_vzGesEl) {
          if (_newVz >= 0) {
            _vzGesEl.textContent = fE(_newVz, 0, true);
            _vzGesEl.classList.remove('c-red');
            _vzGesEl.classList.add('c-gold');
          } else {
            _vzGesEl.textContent = '– ' + fE(Math.abs(_newVz), 0);
            _vzGesEl.classList.remove('c-gold', 'c-green');
            _vzGesEl.classList.add('c-red');
          }
        }
        // V120: Tab-Tabelle vz-mieter / vz-eigen mit korrigierten Werten nachziehen
        // V121: vz-tilgung auch nachziehen — basierend auf cfRows (Single Source of Truth).
        var _vzTilgEl = document.getElementById('vz-tilgung');
        if (_vzTilgEl) _vzTilgEl.textContent = fE(_tilgKumFromCfRows, 0, true);
        var _vzMieterEl = document.getElementById('vz-mieter');
        if (_vzMieterEl) _vzMieterEl.textContent = fE(_tilgVomMieterNew, 0, true);
        var _vzEigenEl = document.getElementById('vz-eigen');
        if (_vzEigenEl) _vzEigenEl.textContent = fE(_tilgEigenanteilNew, 0, true);
        // V118: vz-cf-Hauptzeile auch im Pass nachziehen — _cfKontoSigned ist jetzt der echte Wert
        var _vzCfElPass = document.getElementById('vz-cf');
        if (_vzCfElPass) {
          if (_cfVorStSigned >= 0) {
            _vzCfElPass.textContent = fE(_cfVorStSigned, 0, true);
            _vzCfElPass.classList.remove('c-red');
            _vzCfElPass.classList.add('c-green');
          } else {
            _vzCfElPass.textContent = '– ' + fE(Math.abs(_cfVorStSigned), 0);
            _vzCfElPass.classList.remove('c-green');
            _vzCfElPass.classList.add('c-red');
          }
          var _vzCfLabelPass = _vzCfElPass.parentElement && _vzCfElPass.parentElement.querySelector('span');
          if (_vzCfLabelPass) {
            if (_cfVorStSigned >= 0) {
              _vzCfLabelPass.innerHTML = '+ Cashflow-Überschuss <span class="cf-hint">(nach Tilgung, vor Steuern)</span>';
            } else {
              _vzCfLabelPass.innerHTML = '− Cashflow-Verlust <span class="cf-hint">(Eigenmittel müssen über die Laufzeit zugeschossen werden)</span>';
            }
          }
        }
      }

      // (7) renderCFCalc neu rufen mit aktualisierten kpis
      if (typeof renderCFCalc === 'function') {
        try { renderCFCalc(window._cfMode || 'heute'); } catch (e) {}
      }
    } catch (e) { /* fallback: Quick-Methode-Werte bleiben drin */ }
  }
  renderProjTable();
  try { if (window.DpSonderumlage) DpSonderumlage.render(); } catch (_suR) {}
  try { if (window.DpSanierungPlan) DpSanierungPlan.render(); } catch (_spR) {}   /* v3214 · N137 */   /* v3092 · N100: Liste + 15-%-Status */
  renderCFCalc(window._cfMode || 'heute');
  if(typeof renderBankTable==='function')renderBankTable();
  if(typeof renderPhaseTable==='function')renderPhaseTable();
  if(typeof renderTaxModule==='function')renderTaxModule();
  if(typeof renderDealScore==='function')renderDealScore();
  // V63.17: updateSidebarPortfolio darf NICHT bei jedem calc() laufen — das produziert
  // bei jeder Tastatur-Eingabe einen API-Call → Endlos-Spam wenn Token abgelaufen.
  // Stattdessen: max 1× pro 5 Sekunden (debounce).
  if (typeof updateSidebarPortfolio === 'function') {
    var now = Date.now();
    if (!window._lastSidebarUpdate || (now - window._lastSidebarUpdate) > 5000) {
      window._lastSidebarUpdate = now;
      setTimeout(updateSidebarPortfolio, 200);
    }
  }
  // V63.25: Karten-Liste aktualisieren (für Live-Score/KP/CF-Anzeige in der aktiven Karte).
  // Debounced max 1× pro 3 Sekunden um den /objects-Endpoint nicht zu spammen.
  if (typeof renderSaved === 'function' && window._currentObjKey) {
    var nowR = Date.now();
    if (!window._lastRenderSavedUpdate || (nowR - window._lastRenderSavedUpdate) > 3000) {
      window._lastRenderSavedUpdate = nowR;
      setTimeout(function() { try { renderSaved(); } catch(e) {} }, 250);
    }
  }

  // Mietpreis-Analyse + Annahmen-Mirror in Miete-Tab
  // V63.59: parseFloat() durch v() (parseDe) ersetzt — versteht deutsches Komma
  var wfl = v('wfl');
  if (wfl > 0) {
    var nkm_m_val = v('nkm');
    var ze_m_val = v('ze');
    var nk_m_val = v('umlagef') || v('nk');
    /* v3282: Zuschlaege (Stellplatz, Kueche, Moeblierung) zaehlen nicht in die Miete je m2 Wohnflaeche (Regel v3279, Marcel 10.11.2026) */
    var pqm = nkm_m_val / wfl;
    var pqmw = (nkm_m_val + nk_m_val) / wfl;
    if (el('miete_qm')) el('miete_qm').textContent = pqm.toFixed(2).replace('.', ',') + ' €/m²';
    if (el('miete_qm_warm')) el('miete_qm_warm').textContent = pqmw.toFixed(2).replace('.', ',') + ' €/m²';
    var ms = v('mietspiegel');
    if (ms > 0 && el('mietspiegel_diff')) {
      var diff = pqm - ms;
      var pct = ms > 0 ? (diff / ms * 100) : 0;
      var sign = diff >= 0 ? '+' : '';
      var color = diff >= 0 ? 'var(--green)' : 'var(--red)';
      el('mietspiegel_diff').innerHTML = '<span style="color:' + color + '">' + sign + diff.toFixed(2).replace('.', ',') + ' €/m² (' + sign + pct.toFixed(1).replace('.', ',') + ' %)</span>';
    }
  }
  // Read-only mirrors of investment assumptions
  if (el('mtg_view')) el('mtg_view').textContent = v('mietstg').toFixed(1).replace('.', ',') + ' %';
  if (el('kstg_view')) el('kstg_view').textContent = v('kostenstg').toFixed(1).replace('.', ',') + ' %';
  if (el('wstg_view')) el('wstg_view').textContent = v('wertstg').toFixed(1).replace('.', ',') + ' %';

  if(el('s6')&&el('s6').classList.contains('active')){if(typeof buildCharts==='function')setTimeout(buildCharts,30);}
  // V22: Mietentwicklungs-Tabelle (Detail-Modus) nach jedem calc() neu rendern
  if (window.MietEntwicklung && typeof MietEntwicklung.refresh === 'function') {
    try { MietEntwicklung.refresh(); } catch(e) {}
  }
  // V36: Header-Badges aktualisieren (DSCR/CF/BMR)
  /* ═══ v1362 · ERST RECHNEN, DANN ANZEIGEN ════════════════════════════
     Hier stand `updHeaderBadges()` VOR `_dpComputeDS2Cached()` - und acht
     Zeilen spaeter noch einmal, mit dem Kommentar „Header neu mit
     gecachtem Wert". Der zweite Aufruf war der Beleg, dass der erste zu
     frueh kam: `updHeaderBadges` liest `window._dpLastDS2Result` und
     rechnet nur SELBST, wenn der Cache leer ist. Vor dem Cache-Aufruf war
     er das immer.

     GEMESSEN, bevor etwas geaendert wurde: eine einzige Eingabe im
     Kaufpreisfeld loeste ACHT Score-Berechnungen aus, ueber drei Wege:

       3x  updHeaderBadges        (calc.js:174)   <- dieser hier
       2x  _dpComputeDS2Cached    (calc.js:4031)
       2x  renderDealScore2       (dealscore2-ui.js:340)
       1x  weiterer Durchlauf

     Die Entprellung von rund zwei Sekunden greift, die Mehrfachrechnung
     INNERHALB einer Runde nicht. Das war bisher nur Verschwendung; fuer
     B2 ist es ein Hindernis: jede dieser Rechnungen waere spaeter eine
     Serveranfrage, und das Limit liegt bei 100 pro Minute.

     KEINE EINSCHRAENKUNG: derselbe Wert, nur einmal statt zweimal
     gerechnet. Der Selbstrechnungs-Zweig in `updHeaderBadges` bleibt als
     Rueckfall stehen - faellt der Cache aus, rechnet der Header wie
     bisher. */
  // V48: DS2 zentral cachen + alle Anzeigen synchronisieren (verhindert Score-Mismatch)
  if (typeof window._dpComputeDS2Cached === 'function') {
    window._dpComputeDS2Cached();
  }
  // Header liest den frisch gecachten Wert
  if (typeof updHeaderBadges === 'function') {
    try { updHeaderBadges(); } catch(e) {}
  }

  // V48: Aktive Karte links neu rendern damit Score live mit Header übereinstimmt
  // (entkoppelt via setTimeout damit calc() nicht durch DOM-Render verzögert wird)
  if (typeof renderSaved === 'function') {
    setTimeout(function() { try { renderSaved(); } catch(e) {} }, 0);
  }
  // V63.17: setTimeout(qcCalc) entfernt — das verursachte zusammen mit V63.11 calc() in qcCalc Endlos-Loop.
  // Quick-Check rechnet seinen eigenen Score auf User-Eingabe (über `oninput="qcCalc()"`),
  // er muss nicht zusätzlich aus calc() heraus getriggert werden.

  /* v1814 · die fertige Rechnung ans geladene Objekt nachziehen */
  if (typeof window._dpKpisNachziehen === 'function') window._dpKpisNachziehen();
}
function renderProjTable(){
  var tbody=el('proj-body');if(!tbody)return;
  var bj=State.bindj;
  // V63.51: Tilgungs-Spaltenüberschrift dynamisch — bei Aussetzung "BSV/J."
  var hasBspar = State.cfRows.some(function(r){ return (r.bspar_y||0) > 0; });
  var thTilg = document.querySelector('#s8 .cft thead th:nth-child(6)') || document.querySelector('.cft thead th:nth-child(6)');
  if (thTilg) {
    if (hasBspar) {
      thTilg.textContent = 'BSV-Rate/J.';
      thTilg.title = 'Bauspar-Sparrate (statt Tilgung, bei Tilgungsaussetzung)';
    } else {
      thTilg.textContent = 'Tilgung/J.';
      thTilg.title = '';
    }
  }
  // V63.39: Excel-Logik strikt — Anzeige zeigt NKM und NUL-Bewirt.
  //   CF v.St./J = NKM − NUL − Zins − Tilg  (Banker-CF, was am Konto bleibt)
  //   CF n.St./J = NKM − NUL − Zins ± Steuer  (operativ, vor Tilgung — Excel)
  tbody.innerHTML=State.cfRows.map(function(r){
    var cf_vst_j = r.cfop_y;              // V63.40: cfop_y ist bereits nach Tilgung (Banker)
    var cf_vst_m = cf_vst_j / 12;
    var cfns_m   = r.cfns_y / 12;
    // V63.51: Bei Aussetzung statt Tilgung die Bauspar-Rate anzeigen
    var tilgOrBspar = hasBspar ? (r.bspar_y || 0) : r.ty;
    return'<tr class="'+(r.y===bj?'ezb':'')+'">'+
      '<td class="tal">'+r.cal+'</td>'+
      '<td>'+fE(r.nkm_m)+'</td><td>'+fE(r.wm_m)+'</td>'+
      /* v3092 · N100: die Sonderumlage steht in der Kostenspalte, damit die Zeile aufgeht (CF = Miete - Kosten - Zins - Tilgung) */
      /* v3214 · N137: dasselbe fuer geplante Sanierungen (san_y) */
      ((r.su_y > 0 || r.san_y > 0) ? '<td class="neg" title="'+[(r.su_y > 0 ? 'inkl. Sonderumlage '+fE(r.su_y,0)+' (einmalig, Fälligkeitsjahr)' : ''), (r.san_y > 0 ? 'inkl. geplante Sanierung '+fE(r.san_y,0)+' (einmalig)' : '')].filter(Boolean).join(' · ')+'">–'+fE((r.bwk_cf_y || r.bwk_y) + (r.su_y || 0) + (r.san_y || 0))+' <span class="proj-su-mark" style="font-size:10px;color:var(--muted)">inkl. '+[(r.su_y > 0 ? 'SU' : ''), (r.san_y > 0 ? 'Sanierung' : '')].filter(Boolean).join(' + ')+'</span></td>' : '<td class="neg">–'+fE(r.bwk_cf_y || r.bwk_y)+'</td>')+
      /* v3992 · F6: Disagio und Bereitstellungszinsen (einmalig) in der Zinsspalte, damit die Zeile aufgeht */
      (r.fk_cf_y > 0 ? '<td class="neg" title="inkl. Finanzierungskosten '+fE(r.fk_cf_y,0)+' einmalig (Disagio, Bereitstellungszinsen)">–'+fE(r.zy + r.fk_cf_y)+' <span class="proj-su-mark" style="font-size:10px;color:var(--muted)">inkl. einmalig</span></td>' : '<td class="neg">–'+fE(r.zy)+'</td>')+
      '<td class="neg">–'+fE(tilgOrBspar)+'</td>'+
      '<td class="'+(cf_vst_j>=0?'pos':'neg')+'">'+fE(cf_vst_j,0,true)+'</td>'+
      '<td class="'+(cf_vst_m>=0?'pos':'neg')+'">'+fE(cf_vst_m,0,true)+'</td>'+
      '<td class="'+(r.tax_y>=0?'neg':'pos')+'">'+fE(-(r.tax_y||0),0,true)+'</td>'+
      '<td class="'+(r.cfns_y>=0?'pos':'neg')+'">'+fE(r.cfns_y,0,true)+'</td>'+
      '<td class="'+(cfns_m>=0?'pos':'neg')+'">'+fE(cfns_m,0,true)+'</td>'+
      '<td>'+fE(r.rs,0)+'</td><td>'+fE(r.wert_y,0)+'</td>'+
      '<td class="pos">'+fE(r.eq_y,0)+'</td>'+
      (function(){
        /* v2240 · Grenzen aus den Einstellungen (DealPilotSchwellen) */
        var _swT = window.DealPilotSchwellen ? DealPilotSchwellen.get() : { ltvGruen: 90, ltvRot: 100 };
        var ltv_cls = r.ltv_y <= _swT.ltvGruen ? 'pos' : (r.ltv_y > _swT.ltvRot ? 'neg' : 'ltv-warn');
        return '<td class="'+ltv_cls+'">'+r.ltv_y.toFixed(0)+'%</td></tr>';
      })();
  }).join('');

  // V63.81: Summen-Zeile am Ende — kumulierte Werte über die gesamte Laufzeit
  if (State.cfRows.length > 0) {
    var sumNkmM = 0, sumWmM = 0, sumBwk = 0, sumZins = 0, sumTilg = 0;
    var sumCfVst = 0, sumTax = 0, sumCfNs = 0;
    State.cfRows.forEach(function(r) {
      sumNkmM += r.nkm_m;
      sumWmM  += r.wm_m;
      sumBwk  += (r.bwk_cf_y || r.bwk_y) + (r.su_y || 0) + (r.san_y || 0);   /* v3092, v3214 */
      sumZins += r.zy;
      sumTilg += hasBspar ? (r.bspar_y || 0) : r.ty;
      sumCfVst += r.cfop_y;
      sumTax  += -(r.tax_y || 0);
      sumCfNs += r.cfns_y;
    });
    var n = State.cfRows.length;
    var avgNkmM = sumNkmM / n;
    var avgWmM  = sumWmM / n;
    var avgCfVstM = sumCfVst / n / 12;
    var avgCfNsM  = sumCfNs / n / 12;
    var lastRow = State.cfRows[n - 1];
    var avgLtv = State.cfRows.reduce(function(a, r) { return a + r.ltv_y; }, 0) / n;

    var sumRow = '<tr class="proj-sum-row">' +
      '<td class="tal"><strong>Σ / ⌀</strong></td>' +
      '<td>⌀ ' + fE(avgNkmM) + '</td>' +
      '<td>⌀ ' + fE(avgWmM) + '</td>' +
      '<td class="neg"><strong>–' + fE(sumBwk) + '</strong></td>' +
      '<td class="neg"><strong>–' + fE(sumZins) + '</strong></td>' +
      '<td class="neg"><strong>–' + fE(sumTilg) + '</strong></td>' +
      '<td class="' + (sumCfVst>=0?'pos':'neg') + '"><strong>' + fE(sumCfVst, 0, true) + '</strong></td>' +
      '<td class="' + (avgCfVstM>=0?'pos':'neg') + '">⌀ ' + fE(avgCfVstM, 0, true) + '</td>' +
      '<td class="' + (sumTax>=0?'pos':'neg') + '"><strong>' + fE(sumTax, 0, true) + '</strong></td>' +
      '<td class="' + (sumCfNs>=0?'pos':'neg') + '"><strong>' + fE(sumCfNs, 0, true) + '</strong></td>' +
      '<td class="' + (avgCfNsM>=0?'pos':'neg') + '">⌀ ' + fE(avgCfNsM, 0, true) + '</td>' +
      '<td>' + fE(lastRow.rs, 0) + '</td>' +
      '<td>' + fE(lastRow.wert_y, 0) + '</td>' +
      '<td class="pos">' + fE(lastRow.eq_y, 0) + '</td>' +
      '<td>⌀ ' + avgLtv.toFixed(0) + '%</td>' +
      '</tr>';
    tbody.innerHTML += sumRow;
  }
}

// Cashflow-Rechnung für Heute oder EZB rendern
function renderCFCalc(mode){
  mode = mode || 'heute';
  var K = State.kpis;
  if(!K || !K.kp) return;
  /* v2484 · Beschriftung der Warmmieten-Kette einmal setzen (index.html bleibt unberuehrt) */
  function _crWarmKette() {
    var w = document.getElementById('cr-wm'), u = document.getElementById('cr-bwk-ul'), k = document.getElementById('cr-kaltmiete');
    if (!w || !u || !k || w.getAttribute('data-v2484')) return;
    w.setAttribute('data-v2484', '1');
    var lab = function (id, html) { var e = document.getElementById(id); if (e && e.parentNode && e.parentNode.firstElementChild) e.parentNode.firstElementChild.innerHTML = html; };
    lab('cr-wm', '<b>Warmmiete / Jahr</b> <span class="cf-hint">(NKM + NK-Vorauszahlungen)</span>');
    lab('cr-bwk-ul', '– NK-Vorauszahlungen der Mieter <span class="cf-hint">(durchlaufend, mit den umlagefähigen Kosten verrechnet)</span>');
    lab('cr-kaltmiete', '<b>= Kaltmiete inkl. Zusatzeinnahmen / Jahr</b>');
    var ref = k.parentNode;
    var z1 = document.createElement('div'); z1.className = 'kv kv-step';
    z1.innerHTML = '<span><b>= Nettokaltmiete / Jahr</b></span><span class="kv-v" id="cr-nkm-netto">—</span>';
    var z2 = document.createElement('div'); z2.className = 'kv';
    z2.innerHTML = '<span>+ Zusatzeinnahmen <span class="cf-hint">(Stellplatz, Garage)</span></span><span class="kv-v" id="cr-ze">—</span>';
    ref.parentNode.insertBefore(z1, ref); ref.parentNode.insertBefore(z2, ref);
  }
  var data;
  if(mode === 'heute' && K.heute){
    /* v3314a · N157: Bestand - die Zeile des Steuerjahres (siehe State.kpis.heute) */
    var _KH = K.heute, _wmFakH = (K.nkm_j > 0 && K.wm_j) ? K.wm_j / K.nkm_j : 1;
    data = {
      wm: _KH.nkm * _wmFakH, bwk: _KH.bwk, nkm: _KH.nkm, bwk_cf: _KH.bwk_cf,
      zins: _KH.zins, tilg: _KH.tilg,   /* Bausparrate setzt der Block unten selbst */
      cf_op: _KH.cf_op, steuer: _KH.steuer, cf_ns: _KH.cf_ns, cf_m: _KH.cf_ns/12,
      afa: _KH.afa, zve: _KH.zve
    };
  } else if(mode === 'heute'){
    data = {
      wm: K.wm_j, bwk: K.bwk, nkm: K.nkm_j, bwk_cf: K.bwk_cf,
      zins: K.zins_j, tilg: K.tilg_j,
      cf_op: K.cf_op, steuer: K.steuer, cf_ns: K.cf_ns, cf_m: K.cf_ns/12,
      afa: K.afa, zve: K.zve_immo
    };
  } else if(mode === 'ezb'){
    data = {
      wm: K.wm_ezb, bwk: K.bwk_ezb, nkm: K.nkm_ezb, bwk_cf: K.bwk_cf_ezb,
      zins: K.zins_ezb, tilg: K.tilg_ezb,
      cf_op: K.cf_op_ezb, steuer: K.ster_ezb, cf_ns: K.cf_ns_ezb, cf_m: K.cf_ns_ezb/12,
      afa: K.afa_ezb, zve: K.cf_op_ezb - K.afa_ezb
    };
  } else if(mode === 'anschluss'){
    data = {
      wm: K.wm_an, bwk: K.bwk_an, nkm: K.nkm_an, bwk_cf: K.bwk_cf_an,
      zins: K.zins_an, tilg: K.tilg_an,
      cf_op: K.cf_op_an, steuer: K.ster_an, cf_ns: K.cf_ns_an, cf_m: K.cf_ns_an/12,
      afa: K.afa_ezb, zve: K.cf_op_an - K.afa_ezb
    };
  }
  // V63.35.1: Anzeige — echte Warmmiete (NKM + UL-Erstattung) oben,
  // UL als durchlaufender Posten abziehen → Kaltmiete = NKM.
  // Mathematisch identisch zur Excel-Logik (NKM − NUL).
  var bwk_ul = K.bwk_ul || 0;
  var bwk_nul = K.bwk_nul || 0;
  // Skaliere die ul/nul-Aufteilung mit der Gesamt-BWK der Phase
  var bwk_total_now = bwk_ul + bwk_nul;
  var bwk_phase = data.bwk;
  var ratio_ul = bwk_total_now > 0 ? bwk_ul / bwk_total_now : 0;
  var phase_bwk_ul = bwk_phase * ratio_ul;
  var phase_bwk_nul = bwk_phase * (1 - ratio_ul);

  // Warmmiete = NKM + UL (UL ist Erstattung vom Mieter; durchläuft 1:1 zur Verwaltung)
  var nkm_phase = data.nkm || (data.wm - phase_bwk_ul);
  var warmmiete_phase = nkm_phase + phase_bwk_ul;
  var kaltmiete_phase = warmmiete_phase - phase_bwk_ul;  // = nkm_phase
  var noi = kaltmiete_phase - phase_bwk_nul;
  var cf_nach_zinsen = noi - data.zins;
  var cf_vst = cf_nach_zinsen - data.tilg;

  /* v2484 · Warmmiete = Nettokaltmiete + Nebenkostenvorauszahlungen der Mieter,
     Zusatzeinnahmen getrennt (dieselbe Kette wie beide PDFs). Hier stand die
     Warmmiete als NKM + ZE + umlagefaehige KOSTEN (Westerfeld 39.756 statt der
     Vorauszahlungen 41.147 im Reiter Miete). Kaltmiete und NOI bleiben gleich. */
  var _ufPh = Math.max(0, (data.wm || 0) - (data.nkm || 0));
  var _zePh = mode === 'heute' ? (K.ze_j || 0) : (K.ze_ezb || 0);
  var _nkmNetto = kaltmiete_phase - _zePh;
  _crWarmKette();
  st('cr-wm', fE(_nkmNetto + _ufPh));
  st('cr-bwk-ul', '–' + fE(_ufPh));
  st('cr-nkm-netto', fE(_nkmNetto, 0, true));
  st('cr-ze', '+' + fE(_zePh));
  var _zeZ = document.getElementById('cr-ze'); if (_zeZ && _zeZ.parentNode) _zeZ.parentNode.style.display = _zePh > 0.5 ? '' : 'none';
  st('cr-kaltmiete', fE(kaltmiete_phase, 0, true));   // = NKM + ZE
  st('cr-bwk-nul', '–' + fE(phase_bwk_nul));
  st('cr-noi', fE(noi, 0, true));
  st('cr-zins', '–' + fE(data.zins));
  st('cr-cfop', fE(cf_nach_zinsen, 0, true));
  // V63.51/55: Bei Tilgungsaussetzung Phase-abhängig:
  //   Heute / EZB: BSV-Rate aktiv (während Sparphase)
  //   Anschluss: hängt vom Zuteilungs-Status ab:
  //     - 'before_ezb' / 'at_ezb' → BSV abgewickelt → normale Tilgung anzeigen
  //     - 'after_ezb' / 'never'    → BSV läuft weiter
  var _isAussetzungCF = (g('d1_type') === 'tilgungsaussetzung');
  var lc_cf = State.bsvLifecycle;
  var _showBsparInPhase = false;
  if (_isAussetzungCF && lc_cf) {
    if (mode === 'heute' || mode === 'ezb') {
      _showBsparInPhase = true;
    } else if (mode === 'anschluss') {
      // Im Anschluss nur dann BSV anzeigen, wenn Zuteilung noch nicht erfolgt
      _showBsparInPhase = (lc_cf.zuteilStatus === 'after_ezb' || lc_cf.zuteilStatus === 'never');
    }
  }
  var _bsparPhase = _showBsparInPhase ? (v('bspar_rate') * 12) : 0;
  if (_showBsparInPhase) {
    st('cr-tilg', '–' + fE(_bsparPhase));
    document.querySelectorAll('[data-cr-tilg-label]').forEach(function(elem) { elem.textContent = '– Bausparrate / Jahr'; });
    cf_vst = cf_nach_zinsen - _bsparPhase;
  } else {
    st('cr-tilg', '–' + fE(data.tilg));
    document.querySelectorAll('[data-cr-tilg-label]').forEach(function(elem) {
      elem.textContent = (_isAussetzungCF && mode === 'anschluss') ? '– Tilgung Bauspardarlehen / Jahr' : '– Tilgung / Jahr';
    });
  }
  st('cr-cfvst', fE(cf_vst, 0, true));
  // V352-cfbox-steuer: Steuer aus angezeigter Differenz ableiten, damit die Box aufgeht
  //   (cf_vst und data.cf_ns sind Volljahr; K.steuer wäre Y1-anteilig -> Widerspruch).
  var _v352_st = cf_vst - data.cf_ns;            // >0 = Belastung, <0 = Erstattung
  st('cr-st', (_v352_st < 0 ? '+' : '–') + fE(Math.abs(_v352_st)));
  /* v3314 · N157 · Steuerjahr an der Zahl - nur fuer heute; Ende Zinsbindung/Anschluss sind eigene Jahre */
  try {
    var _crSj = document.getElementById('cr-st-jahr');
    if (_crSj) {
      var _kS = (window.State && State.kpis) || {};
      _crSj.textContent = (mode === 'heute' && _kS.steuerjahr_text)
        ? '(' + _kS.steuerjahr_text + (_kS.steuer_vorlaeufig ? ', vorläufig' : '') + ')' : '';
    }
  } catch (_eCrSj) {}
  // V118: cr-cfns mit Farbklasse — rot bei Verlust, gold bei Überschuss
  var _crCfnsEl = document.getElementById('cr-cfns');
  if (_crCfnsEl) {
    _crCfnsEl.textContent = fE(data.cf_ns, 0, true);
    _crCfnsEl.classList.remove('c-gold', 'c-green', 'c-red');
    _crCfnsEl.classList.add(data.cf_ns >= 0 ? 'c-gold' : 'c-red');
  }
  st('cr-afa', fE(data.afa));
  st('cr-zve', fE(data.zve, 0, true));
  var cfm = document.getElementById('cr-cfm');
  if(cfm) {
    cfm.textContent = fE(data.cf_m, 0, true);
    cfm.classList.remove('c-gold', 'c-green', 'c-red');
    cfm.classList.add(data.cf_m >= 0 ? 'c-gold' : 'c-red');
  }

  // V63.36/57: DSCR doppelt — Brutto (NKM/Schulden) und Netto (NOI/Schulden)
  // V63.57: Bei Tilgungsaussetzung wird die BSV-Sparrate als wirtschaftlicher
  // Tilgungsersatz mit in den Schuldendienst eingerechnet (so wie es Banken
  // auch in der Praxis handhaben) — sofern die Sparphase noch läuft.
  // _showBsparInPhase wurde oben in der Phase-Logik gesetzt
  // V231: DSCR zentral via Dscr.compute() — Cashflow-Box-Variante
  // Phase-aware: data.zins/tilg/nkm_phase/noi werden je nach Mode unterschiedlich gesetzt.
  // BSV-Sparrate fließt nur ein wenn _showBsparInPhase (Sparphase aktiv).
  var bsv_in_dscr = (_showBsparInPhase ? _bsparPhase : 0);
  var _dscrCf = window.Dscr.compute({
    nkm_j:  nkm_phase,                 // bereits Brutto (NKM+ZE in der Phase)
    ze_j:   0,
    zins_j: data.zins,
    tilg_j: data.tilg,
    bsv_j:  bsv_in_dscr,
    bwk_cf: nkm_phase - noi            // bwk_cf = NKM - NOI (Definition NOI = NKM - BWK_NUL)
  });
  var schuldendienst = _dscrCf.kd;
  var dscrBrutto     = _dscrCf.brutto;
  var dscrNetto      = _dscrCf.netto;
  var dscrFormula = document.getElementById('cr-dscr-formula');
  var dscrVal = document.getElementById('cr-dscr-val');
  var dscrSubVal = document.getElementById('cr-dscr-netto-val');
  if (dscrFormula) {
    /* v3031: Formel mit dem Reinertrag (Zaehler des massgeblichen Netto-DSCR) */
    var formula = Math.round(noi).toLocaleString('de-DE') + ' € / ' +
                  Math.round(schuldendienst).toLocaleString('de-DE') + ' €';
    if (bsv_in_dscr > 0) {
      formula += ' (inkl. BSV-Sparrate)';
    }
    formula += ' =';
    dscrFormula.textContent = formula;
  }
  if (dscrVal) {
    /* v3031: Hauptwert und Ampel NETTO, darunter brutto */
    dscrVal.textContent = (schuldendienst > 0 && isFinite(dscrNetto)) ? dscrNetto.toFixed(2).replace('.', ',') : '—';
    dscrVal.classList.remove('warn', 'bad');
    /* v2240 · Schwellen aus den Einstellungen, Einstufung im Kern */
    var _swV = window.DealPilotSchwellen ? DealPilotSchwellen.get() : null;
    var _clsV = Dscr.classify(dscrNetto, _swV);
    if (_clsV === 'bad') dscrVal.classList.add('bad');
    else if (_clsV === 'warn') dscrVal.classList.add('warn');
  }
  if (dscrSubVal) {
    dscrSubVal.textContent = dscrBrutto > 0 ? dscrBrutto.toFixed(2).replace('.', ',') : '—';   /* v3031: Zusatz brutto */
  }
  var dscr = dscrNetto;
  /* v4360 · Marcel 24.11.: die Karte zeigt das gewaehlte Jahr, die Kacheln das volle Jahr nach
     den heutigen Eingaben. Damit nie zwei DSCR ohne Erklaerung nebeneinander stehen, sagt die
     Karte, welches Jahr sie rechnet. Nur Beschriftung, keine Rechnung. */
  try {
    var _crJ = (mode === 'heute' && K.heute && K.heute.jahr) ? String(K.heute.jahr) : null;
    var _dT = document.querySelector('#cr-dscr-box .dscr-title');
    if (_dT) _dT.textContent = mode === 'ezb' ? 'DSCR zum Ende der Zinsbindung'
      : mode === 'anschluss' ? 'DSCR in der Anschlussfinanzierung'
      : _crJ ? 'DSCR ' + _crJ : 'DSCR, volles Jahr nach heutigen Eingaben';
    var _cfL = document.getElementById('cr-cfns');
    if (_cfL && _cfL.parentNode && _cfL.parentNode.firstElementChild) {
      _cfL.parentNode.firstElementChild.innerHTML = '<b>= Cashflow nach Steuern' + (_crJ ? ' ' + _crJ : '') + ' / Jahr <span class="cf-hint">(nach Tilgung)</span></b>';
    }
  } catch (_eCrJ) {}
}

function switchCFMode(mode){
  window._cfMode = mode;
  document.querySelectorAll('.cf-mode-btn').forEach(function(b){b.classList.toggle('active', b.getAttribute('data-mode')===mode);});
  var title = document.getElementById('cr-title');
  if(title) {
    var titles = { 'heute': 'Cashflow, Heute', 'ezb': 'Cashflow, Ende Zinsbindung', 'anschluss': 'Cashflow, Anschlussfinanzierung' };
    title.textContent = titles[mode] || titles.heute;
  }
  renderCFCalc(mode);
}



// ═════════════════════════════════════════════════════
// UI Toggle-Funktionen
// ═════════════════════════════════════════════════════
function toggleD2() {
  var cb = el('d2_enable');
  var content = el('d2_content');
  if (content) content.style.display = cb.checked ? '' : 'none';
  calc();
}

function switchBwkMode(mode) {
  window._bwkMode = mode;
  document.querySelectorAll('.bwk-mode-btns .mode-btn').forEach(function(b){
    b.classList.toggle('active', b.getAttribute('data-mode') === mode);
  });
  var detail = el('bwk-detail-mode');
  var pct = el('bwk-percent-mode');
  if (detail) detail.style.display = mode === 'detail' ? '' : 'none';
  if (pct) pct.style.display = mode === 'percent' ? '' : 'none';
  calc();
}


function switchBwkPctMode(mode) {
  window._bwkPctMode = mode;
  document.querySelectorAll('.bwk-mode-btns .mode-btn[data-pmode]').forEach(function(b){
    b.classList.toggle('active', b.getAttribute('data-pmode') === mode);
  });
  var nkmBlock = el('bwk-pct-nkm-block');
  var kpBlock = el('bwk-pct-kp-block');
  if (nkmBlock) nkmBlock.style.display = mode === 'nkm' ? '' : 'none';
  if (kpBlock) kpBlock.style.display = mode === 'kp' ? '' : 'none';
  calc();
}


// ═══════════════════════════════════════════════════
// FESH (Fenster/Elektrik/Sanitär/Heizung) Sanierungsbereiche
// + KfW-Empfehlungs-Engine
// V117: State.fesh wird IMMER gesetzt (auch bei leerer Auswahl) — sonst blieben
//       alte Werte aus vorherigen Objekten stecken und applyFESHToSanierung
//       schrieb plötzlich z.B. 12.000 € in ein leeres Objekt (Marcels Bug).
// ═══════════════════════════════════════════════════
function updateFESH() {
  var areas = ['f', 'e', 's', 'h', 'd', 'b', 'k', 'o'];
  var labels = {
    f: 'Fenster', e: 'Elektrik', s: 'Sanitär', h: 'Heizung',
    d: 'Dach/Fassade', b: 'Bäder', k: 'Küche', o: 'Sonstiges'
  };
  var total = 0;
  var selected = [];
  areas.forEach(function(a) {
    var cb = el('fesh_' + a);
    var cost = v('fesh_' + a + '_cost') || 0;
    var tile = cb && cb.closest('.fesh-tile');
    if (cb && cb.checked) {
      total += cost;
      selected.push({ area: a, label: labels[a], cost: cost });
      if (tile) tile.classList.add('active');
    } else {
      if (tile) tile.classList.remove('active');
    }
  });
  st('fesh_total', fE(total, 0));

  // V117: State IMMER setzen — auch bei leerer Auswahl (sonst alte Werte sticky)
  State.fesh = { selected: selected, total: total, recommendations: [] };

  // KfW-Empfehlungs-Engine
  var kfwBox = el('fesh_kfw_recommendation');
  var kfwText = el('fesh_kfw_text');
  if (!kfwBox || !kfwText) return;

  if (selected.length === 0) {
    kfwBox.style.display = 'none';
    return;
  }

  var recommendations = [];
  var hasEnergyMaßnahme = selected.some(function(s) { return ['f', 'h', 'd'].indexOf(s.area) >= 0; });
  var hasHeating = selected.some(function(s) { return s.area === 'h'; });
  var hasFenster = selected.some(function(s) { return s.area === 'f'; });
  var hasDachFassade = selected.some(function(s) { return s.area === 'd'; });

  /* v3072 · Die Empfehlungen kommen aus dem Förderregister (js/data/foerderregister.js,
     gepflegt über das Jahreswerte-Register „foerderprogramme"). Bis v3071 standen die
     Texte hier fest (v3068 hatte sie nach der Recherche korrigiert). */
  var FR = window.DpFoerderregister || null;
  var KFW_STAND = FR && FR.stand ? FR.stand.split('-').reverse().join('.') : '—';
  var hasHuelle = hasFenster || hasDachFassade;
  var hasBader = selected.some(function(s) { return s.area === 'b' || s.area === 's'; });
  var ausl = { energie: hasEnergyMaßnahme, heizung: hasHeating, huelle: hasHuelle, bad: hasBader };
  var warum = { energie: 'Energetische Bereiche ausgewählt', heizung: 'Heizung ausgewählt', huelle: 'Fenster bzw. Dach/Fassade ausgewählt', bad: 'Bad/Sanitär ausgewählt, wenn barrierereduzierend umgebaut wird' };
  (FR && FR.programme || []).forEach(function (pr) {
    var treffer = (pr.ausloeser || []).filter(function (k) { return ausl[k]; });
    if (!treffer.length) return;
    recommendations.push({ program: pr.name, amount: pr.betrag, benefit: pr.vorteil, url: pr.url, reason: warum[treffer[0]] || '' });
  });

  if (recommendations.length === 0) {
    kfwBox.style.display = 'none';
    return;
  }

  kfwBox.style.display = '';
  kfwText.innerHTML =
    /* v5120a · Marcel 26.11.2026 „Förderkarte: ja": Einzelheiten (Warum, Antrag, Prüfen) stehen jetzt in der
       Karte „Förderung" (Pilot-Analyse › Potenzial, js/foerderung-karte.js). Hier nur noch kurz Namen und Link. */
    '<p style="margin-bottom:8px">Für Vermieter kommen nach deinen Sanierungsbereichen in Frage (Stand ' + KFW_STAND + '):</p>' +
    recommendations.map(function(r) {
      return '<div class="kfw-rec"><a href="' + r.url + '" target="_blank" rel="noopener" class="kfw-rec-link"><b>' + r.program + '</b> →</a></div>';
    }).join('') +
    '<p style="margin-top:8px;font-size:12px;opacity:.75">Was jedes Programm bringt und wann der Antrag gestellt werden muss, steht in der Pilot-Analyse unter Potenzial. Voraussetzungen und Konditionen vor Antrag beim Förderprogramm prüfen.</p>';

  // State for KI prompt
  State.fesh = { selected: selected, total: total, recommendations: recommendations };
}

function applyFESHToSanierung() {
  // V117: Direkt aus DOM rechnen — State.fesh kann veraltet sein wenn der User
  //   Checkboxen toggelte ohne dass updateFESH durchlief (z.B. nach Objekt-Wechsel).
  //   Source of Truth = die Checkboxen + Cost-Inputs im DOM.
  var areas = ['f', 'e', 's', 'h', 'd', 'b', 'k', 'o'];
  var total = 0;
  areas.forEach(function(a) {
    var cb = el('fesh_' + a);
    var cost = v('fesh_' + a + '_cost') || 0;
    if (cb && cb.checked) total += cost;
  });

  if (total === 0) {
    toast('⚠ Bitte erst Sanierungsbereiche auswählen (Häkchen setzen)');
    return;
  }

  var sanInput = el('san');
  if (sanInput) {
    sanInput.value = total;
    // V117: Steuer-Werbungskosten-Checkbox automatisch toggeln
    //   - wenn Sanierung > 0 → einschalten
    //   - wenn 0 → ausschalten (Marcels Wunsch)
    var sanTax = el('san_tax_active');
    if (sanTax) sanTax.checked = (total > 0);
    sanInput.dispatchEvent(new Event('input'));
    if (typeof calc === 'function') calc();
    toast('✓ ' + fE(total, 0) + ' € als Sanierungskosten übernommen');
  }
}

/**
 * V117: Wenn der User das Sanierung-Feld (#san) manuell auf 0 setzt oder leert,
 *   soll auch die Steuer-Werbungskosten-Checkbox automatisch raus.
 *   Triggered durch oninput auf #san.
 */
function syncSanTaxOnSanInput() {
  var sanInput = el('san');
  if (!sanInput) return;
  var val = parseDe(sanInput.value) || 0;
  var sanTax = el('san_tax_active');
  if (sanTax && val === 0) sanTax.checked = false;
}
if (typeof window !== 'undefined') {
  window.syncSanTaxOnSanInput = syncSanTaxOnSanInput;
}


// ═══════════════════════════════════════════════════
// BANKEXPORT - Tabelle für Bankgespräche
// ═══════════════════════════════════════════════════
function renderBankTable() {
  var tbody = el('bank-tbody');
  if (!tbody) return;

  var K = State.kpis;
  if (!K || !K.kp) {
    tbody.innerHTML = '<tr><td colspan="24" style="text-align:center;color:var(--muted);padding:30px">Bitte ein Objekt eingeben und alle Felder ausfüllen.</td></tr>';
    return;
  }

  var datum = new Date().toLocaleDateString('de-DE');
  var nkm_m = K.nkm_j / 12;
  var nkm_per_qm = v('wfl') > 0 ? nkm_m / v('wfl') : 0;
  var nebenkosten_m = K.bwk / 12;
  var bank = g('bank_inst') || '-';
  var bindj = parseInt(g('d1_bindj') || 10);
  var fin_datum = g('kaufdat') ? new Date(g('kaufdat')).toLocaleDateString('de-DE') : '-';
  var bind_end = new Date();
  if (g('kaufdat')) {
    bind_end = new Date(g('kaufdat'));
    bind_end.setFullYear(bind_end.getFullYear() + bindj);
  }

  var rows = [];

  // Row 1: Darlehen I (Annuitätendarlehen oder Tilgungsaussetzung)
  // V63.51: Darlehensart dynamisch aus d1_type
  var _d1Art = (g('d1_type') === 'tilgungsaussetzung') ? 'Tilgungsaussetzungsdarlehen' : 'Annuitätendarlehen';
  rows.push({
    nr: 1,
    plz: g('plz') || '-',
    ort: g('ort') || '-',
    str: g('str') || '-',
    hn: g('hnr') || '-',
    bez: g('objart') || 'ETW',
    qm: v('wfl').toFixed(2).replace('.', ','),
    nkm: fE(nkm_m, 2),
    qmpreis: fE(nkm_per_qm, 2),
    nk: fE(nebenkosten_m, 2),
    bank: bank,
    art: _d1Art + ' 1',
    fin_datum: fin_datum,
    vertrag: g('d1_vertrag') || '-',
    summe: fE(v('d1'), 0),
    zins: fP(v('d1z'), 2),
    tilg: (g('d1_type') === 'tilgungsaussetzung') ? '— (BSV)' : fP(v('d1t'), 2),
    rate: fE(State.d1_rate_monthly * 12, 0) + ' /J',
    bindung: bindj + ' J.',
    restschuld_akt: fE(State.rs1 || State.rs, 0),
    laufzeit: bind_end.toLocaleDateString('de-DE'),
    restschuld_ende: fE(State.rs1 || State.rs, 0),
    volltilg: g('volltilg') || '-'
  });

  // Row 2: Darlehen II (if active)
  if (State.d2_enabled && State.d2 > 0) {
    var d2type = State.d2_type === 'tilgungsaussetzung' ? 'Tilgungsaussetzungsdarlehen' :
                 State.d2_type === 'kfw' ? 'KfW-Darlehen' : 'Annuitätendarlehen 2';
    rows.push({
      nr: 2,
      plz: g('plz') || '-',
      ort: g('ort') || '-',
      str: g('str') || '-',
      hn: g('hnr') || '-',
      bez: g('objart') || 'ETW',
      qm: v('wfl').toFixed(2).replace('.', ','),
      nkm: fE(nkm_m, 2),
      qmpreis: fE(nkm_per_qm, 2),
      nk: fE(nebenkosten_m, 2),
      bank: g('d2_inst') || '-',
      art: d2type,
      fin_datum: fin_datum,
      vertrag: g('d2_vertrag') || '-',
      summe: fE(State.d2, 0),
      zins: fP(State.d2z * 100, 2),
      tilg: fP(State.d2t * 100, 2),
      rate: fE(State.d2_rate_m * 12, 0) + ' /J',
      bindung: (g('d2_bindj') || '-') + ' J.',
      restschuld_akt: fE(State.rs2 || 0, 0),
      laufzeit: '-',
      restschuld_ende: fE(State.rs2 || 0, 0),
      volltilg: '-'
    });
  }

  /* v3215 · W-17: je weiteres Darlehen eine Zeile (Restschuld am Ende SEINER Bindung, Kern) */
  (State.dw_liste || []).forEach(function (e, i) {
    if (!window.DpDarlehenWeitere) return;
    var _rsE = DpDarlehenWeitere.restBindungsende(e);
    rows.push({
      nr: rows.length + 1,
      plz: g('plz') || '-', ort: g('ort') || '-', str: g('str') || '-', hn: g('hnr') || '-',
      bez: g('objart') || 'ETW',
      qm: v('wfl').toFixed(2).replace('.', ','),
      nkm: fE(nkm_m, 2), qmpreis: fE(nkm_per_qm, 2), nk: fE(nebenkosten_m, 2),
      bank: '-',
      art: DpDarlehenWeitere.name(e, i) + (e.art === 'tilgungsaussetzung' ? ' (Tilgungsaussetzung)' : ' (Annuität)'),
      fin_datum: e.start_jahr && !DpDarlehenWeitere.abKauf(e, State.dw_basisjahr) ? ('ab ' + e.start_jahr) : fin_datum,
      vertrag: '-',
      summe: fE(e.betrag, 0),
      zins: fP(e.zins, 2),
      tilg: e.art === 'tilgungsaussetzung' ? '—' : fP(e.tilg, 2),
      rate: fE(DpDarlehenWeitere.rateM(e) * 12, 0) + ' /J',
      bindung: (e.bindj || '-') + ' J.',
      restschuld_akt: fE(_rsE, 0),
      laufzeit: '-',
      restschuld_ende: fE(_rsE, 0),
      volltilg: '-'
    });
  });

  // Row 3: Bausparvertrag (if filled in)
  if (g('d2_bspar')) {
    rows.push({
      nr: rows.length + 1,
      plz: g('plz') || '-',
      ort: g('ort') || '-',
      str: g('str') || '-',
      hn: g('hnr') || '-',
      bez: g('objart') || 'ETW',
      qm: v('wfl').toFixed(2).replace('.', ','),
      nkm: fE(nkm_m, 2),
      qmpreis: fE(nkm_per_qm, 2),
      nk: fE(nebenkosten_m, 2),
      bank: g('d2_inst') || '-',
      art: 'Bausparvertrag',
      fin_datum: fin_datum,
      vertrag: g('d2_bspar'),
      summe: '-',
      zins: '-',
      tilg: '-',
      rate: '-',
      bindung: '-',
      restschuld_akt: '-',
      laufzeit: '-',
      restschuld_ende: '-',
      volltilg: '-'
    });
  }

  tbody.innerHTML = rows.map(function(r) {
    return '<tr>' +
      '<td>' + datum + '</td>' +
      '<td class="center">' + r.nr + '</td>' +
      '<td>' + r.plz + '</td>' +
      '<td>' + r.ort + '</td>' +
      '<td>' + r.str + '</td>' +
      '<td class="center">' + r.hn + '</td>' +
      '<td>' + r.bez + '</td>' +
      '<td class="num">' + r.qm + '</td>' +
      '<td class="num">' + r.nkm + '</td>' +
      '<td class="num">' + r.qmpreis + '</td>' +
      '<td class="num">' + r.nk + '</td>' +
      '<td>' + r.bank + '</td>' +
      '<td>' + r.art + '</td>' +
      '<td class="center">' + r.fin_datum + '</td>' +
      '<td>' + r.vertrag + '</td>' +
      '<td class="num">' + r.summe + '</td>' +
      '<td class="num">' + r.zins + '</td>' +
      '<td class="num">' + r.tilg + '</td>' +
      '<td class="num">' + r.rate + '</td>' +
      '<td class="center">' + r.bindung + '</td>' +
      '<td class="num">' + r.restschuld_akt + '</td>' +
      '<td class="center">' + r.laufzeit + '</td>' +
      '<td class="num">' + r.restschuld_ende + '</td>' +
      '<td class="center">' + r.volltilg + '</td>' +
    '</tr>';
  }).join('');
}

function exportBankCSV() {
  var rows = document.querySelectorAll('#bank-table tr');
  if (rows.length < 2) { toast('⚠ Keine Daten zum Exportieren'); return; }
  var csv = [];
  rows.forEach(function(row) {
    var cells = row.querySelectorAll('th, td');
    csv.push(Array.from(cells).map(function(c) {
      var t = c.textContent.trim().replace(/"/g, '""');
      return '"' + t + '"';
    }).join(';'));
  });
  var blob = new Blob(['\uFEFF' + csv.join('\n')], { type: 'text/csv;charset=utf-8;' });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'Junker_Bankexport_' + new Date().toISOString().slice(0, 10) + '.csv';
  a.click();
  toast('✓ Bankexport-CSV gespeichert');
}

function exportBankPDF() {
  // Use existing PDF infrastructure - but generate a special bank export PDF
  toast('Bank-PDF wird über den normalen PDF-Export mit ausgegeben (Kapitel "Bankexport")');
}


// ═══════════════════════════════════════════════════
// 3-PHASEN-KENNZAHLEN-VERGLEICH (Heute / EZB / Anschluss)
// ═══════════════════════════════════════════════════
function renderPhaseTable() {
  if (!State.kpis) return;
  var K = State.kpis;
  var bindj = parseInt(g('d1_bindj') || 10);
  var mstg = v('mietstg') / 100;
  var kp = K.kp;
  // V63.67: Wert-Anker für Wertsteigerung — siehe State.wert_basis (svw > bankval > kp)
  var wert_basis_ph = State.wert_basis || kp;
  var wstg_ph = v('wertstg') / 100;

  // V63.35: Excel-Logik — wm/bwk in den Phase-Werten zeigen NKM/NUL für Anzeige-Konsistenz
  // Heute
  /* v3029-rechnen: DSCR nur mit Kapitaldienst */
  /* v3031: Zaehler ist der Reinertrag (Miete - nicht umlagef. Kosten) - wie Dscr.compute().netto */
  function _phDscr(noi, kd) { return (kd > 0 && isFinite(noi)) ? noi / kd : null; }
  var nowVals = {
    wm: K.nkm_j, bwk: K.bwk_cf, zins: K.zins_j, tilg: K.tilg_j,
    cfvst: K.cf_op, ster: K.steuer, cfns: K.cf_ns,
    /* v3029-rechnen · ohne Nenner keine Kennzahl: Kaufpreis 0 gab „0,00 %" und in den
       Folgespalten „NaN %" (nkm / 0), ohne Kapitaldienst zeigte der DSCR die Jahresmiete
       (Math.max(1, 0)), ohne Wert den LTV 0 %. Jetzt null -> „—". */
    bmy: (kp > 0) ? K.bmy : null, nmy: (K.gi > 0) ? K.nmy : null,
    // V63.57: dscr inkl. BSV-Sparrate (wirtschaftlicher Tilgungsersatz)
    dscr: _phDscr(K.nkm_j - K.bwk_cf, K.zins_j + K.tilg_j + (K.bspar_j || 0)),
    ltv: (State.ltv_basis > 0) ? K.ltv : null,
    // V63.67: Heute-Wert ist wert_basis (Verkehrswert / Bankbewertung / Kaufpreis)
    rs: K.d1, wert: wert_basis_ph, eq: wert_basis_ph - K.d1
  };
  /* v3314a · N157: im Bestand ist „heute" das Steuerjahr - Spalte muss in sich aufgehen
     (Miete - BWK - Zins - Tilgung = CF v. St., CF n. St. = CF v. St. - Steuer). Kennzahlen
     (Renditen, DSCR, LTV) bleiben die des eingeschwungenen ersten Jahres. */
  if (K.heute) {
    nowVals.wm = K.heute.nkm; nowVals.bwk = K.heute.bwk_cf; nowVals.zins = K.heute.zins;
    nowVals.tilg = K.heute.tilg;
    nowVals.cfvst = K.heute.cf_op; nowVals.ster = K.heute.steuer; nowVals.cfns = K.heute.cf_ns;
  }

  // V63.57: BSV-Sparrate je Phase als wirtschaftlicher Tilgungsersatz im DSCR
  var _bspY = (K.bspar_j || 0);          // Heute: BSV läuft
  var _bspY_ezb = (K.bspar_ezb || 0);    // EZB: BSV läuft (während Bindung)
  var _bspY_an  = (K.bspar_an || 0);     // Anschluss: nur wenn after_ezb/never

  // Ende Zinsbindung
  var ezbVals = {
    wm: K.nkm_ezb, bwk: K.bwk_cf_ezb, zins: K.zins_ezb, tilg: K.tilg_ezb,
    cfvst: K.cf_op_ezb, ster: K.ster_ezb, cfns: K.cf_ns_ezb,
    bmy: (kp > 0) ? K.nkm_ezb / kp * 100 : null,   /* v3029-rechnen */
    // V63.35: NMR/DSCR auf Excel-Logik (NKM − NUL, UL durchlaufend)
    nmy: (K.gi > 0) ? (K.nkm_ezb - K.bwk_cf_ezb) / K.gi * 100 : null,
    dscr: _phDscr(K.nkm_ezb - K.bwk_cf_ezb, K.zins_ezb + K.tilg_ezb + _bspY_ezb),
    rs: State.rs,
    // V63.67: EZB-Wert basiert auf wert_basis, nach `bindj` Jahren Wertsteigerung
    wert: wert_basis_ph * Math.pow(1 + wstg_ph, bindj),
    ltv: 0, eq: 0
  };
  ezbVals.ltv = ezbVals.wert > 0 ? (ezbVals.rs / ezbVals.wert * 100) : null;   /* v3029-rechnen */
  ezbVals.eq = ezbVals.wert - ezbVals.rs;

  // Anschluss (Jahr nach Zinsbindung)
  // V63.55: Bei Tilgungsaussetzung mit BSV — Restschuld in Anschluss anpassen je nach Zuteilungs-Status:
  //   - 'before_ezb' / 'at_ezb': Hauptdarlehen wurde abgelöst → Restschuld = Bauspardarlehen + ggf. Lücke
  //   - 'after_ezb' / 'never': Hauptdarlehen läuft als Anschlussfin., Sparguthaben hat ggf. EK gemindert
  //                            → Restschuld in Anschluss = Hauptdarlehen − Sparguthaben (= Anschluss-Bedarf)
  // V63.56: BUGFIX — `_d1IsAussetzung` ist nur im Scope von calc(), nicht hier!
  // Stattdessen K.d1IsAussetzung (aus State.kpis) verwenden.
  var _isAussetzungPh_inner = K.d1IsAussetzung || (g('d1_type') === 'tilgungsaussetzung');
  var lc_ph = State.bsvLifecycle;
  var rs_anschluss = State.rs;  // Default: klassische Restschuld bei EZB
  if (_isAussetzungPh_inner && lc_ph) {
    if (lc_ph.zuteilStatus === 'before_ezb' || lc_ph.zuteilStatus === 'at_ezb') {
      // BSV hat das Hauptdarlehen abgelöst, Bauspardarlehen läuft (+ ggf. Lücke)
      rs_anschluss = lc_ph.bauspardarlehen + lc_ph.luecke;
    } else if (lc_ph.zuteilStatus === 'after_ezb' || lc_ph.zuteilStatus === 'never') {
      // Bis Bindungsende ist nur das Sparguthaben aufgebaut. Anschluss-Bedarf =
      // Hauptdarlehen − bis dahin angesparter Sparguthaben (Sparphase reduziert nicht die
      // Restschuld direkt, ABER der User KÖNNTE das Sparguthaben einsetzen um den Anschluss
      // zu reduzieren). Wir zeigen das als optimistische Annahme.
      // FV nach bindj Jahren:
      var rMon_ph = lc_ph.bsparZins / 12;
      var nMon_ph = bindj * 12;
      var sparguth_ezb = rMon_ph > 0
        ? lc_ph.bsparRateM * (Math.pow(1 + rMon_ph, nMon_ph) - 1) / rMon_ph
        : lc_ph.bsparRateM * nMon_ph;
      rs_anschluss = Math.max(0, (lc_ph.d1 || K.d1) - sparguth_ezb);
    }
  }

  var anVals = {
    wm: K.nkm_an, bwk: K.bwk_cf_an, zins: K.zins_an, tilg: K.tilg_an,
    cfvst: K.cf_op_an, ster: K.ster_an, cfns: K.cf_ns_an,
    bmy: (kp > 0) ? K.nkm_an / kp * 100 : null,   /* v3029-rechnen */
    nmy: (K.gi > 0) ? (K.nkm_an - K.bwk_cf_an) / K.gi * 100 : null,
    // V63.57: BSV-Sparrate nur wenn sie in dieser Phase noch läuft (after_ezb/never)
    dscr: _phDscr(K.nkm_an - K.bwk_cf_an, K.zins_an + K.tilg_an + _bspY_an),   /* v3029-rechnen */
    rs: rs_anschluss,  // V63.55: angepasst je nach BSV-Status
    // V63.67: Anschluss-Wert basiert auf wert_basis, nach `bindj+1` Jahren
    wert: wert_basis_ph * Math.pow(1 + wstg_ph, bindj + 1),
    ltv: 0, eq: 0
  };
  anVals.ltv = anVals.wert > 0 ? (anVals.rs / anVals.wert * 100) : null;   /* v3029-rechnen */
  anVals.eq = anVals.wert - anVals.rs;

  /* v3029-rechnen: fehlender Wert (null, NaN, ±∞) -> „—" statt „NaN %" */
  function _phOk(val) { return val != null && typeof val === 'number' && isFinite(val); }
  function setF(id, val, asMon) {
    var elt = el(id); if (!elt) return;
    elt.textContent = _phOk(val) ? fE(val, 0, true) : '—';
  }
  function setP(id, val) {
    var elt = el(id); if (!elt) return;
    elt.textContent = _phOk(val) ? (val).toFixed(2).replace('.', ',') + ' %' : '—';
  }
  function setN(id, val) {
    var elt = el(id); if (!elt) return;
    elt.textContent = _phOk(val) ? (val).toFixed(2).replace('.', ',') : '—';
  }

  // V63.35: Excel-Logik — Anzeige zeigt NKM und nur NUL-Bewirt (UL durchlaufend).
  // Damit Spaltensumme: NKM − NUL − Zins − Tilg = CF v.St. korrekt aufgeht.
  // V63.52/53: Bei Tilgungsaussetzung wird die Tilgungs-Zeile zur "Bausparrate"-Zeile
  // — ABER NUR während der Zinsbindung (Heute, EZB). Im Anschluss läuft normale
  // Annuitätsfinanzierung mit Tilgung — siehe Bug in V63.52 (Anschluss zeigte 0).
  var _isAussetzungPh = (K.d1IsAussetzung || g('d1_type') === 'tilgungsaussetzung');
  var _tilgOrBsparNow = _isAussetzungPh ? (K.bspar_j || 0) : nowVals.tilg;
  var _tilgOrBsparEzb = _isAussetzungPh ? (K.bspar_ezb || 0) : ezbVals.tilg;
  // Anschluss: IMMER Tilgung anzeigen (Anschluss-Annuität auf voller Restschuld)
  var _tilgOrBsparAn  = anVals.tilg;

  // V63.62: Helper für Prozentwerte mit ∞/—-Behandlung wenn Bezugsgröße ≤ 0
  function setP_safe(id, val, denom) {
    var elt = el(id); if (!elt) return;
    if (denom == null || denom <= 0 || !_phOk(val)) {   /* v3029-rechnen */
      elt.textContent = '—';
    } else {
      elt.textContent = (val).toFixed(2).replace('.', ',') + ' %';
    }
  }

  // Heute column
  setF('ph-wm-now', K.heute ? nowVals.wm : K.nkm_j);   /* v3314a */
  setF('ph-bwk-now', -(K.heute ? nowVals.bwk : K.bwk_cf));
  setF('ph-zins-now', -nowVals.zins);
  setF('ph-tilg-now', -_tilgOrBsparNow);
  setF('ph-cfvst-now', nowVals.cfvst);
  setF('ph-cfvstm-now', nowVals.cfvst / 12);
  setF('ph-st-now', (nowVals.cfns - nowVals.cfvst));  /* V352-phase-steuer: aus Differenz, kein Y1-Mismatch */
  setF('ph-cfns-now', nowVals.cfns);
  setF('ph-cfnsm-now', nowVals.cfns / 12);
  setP('ph-bmr-now', nowVals.bmy);
  // V63.58: NMR ersetzt durch phasenabhängige CF-Rendite und EK-Rendite
  setP('ph-cfy-now', nowVals.wert > 0 ? (nowVals.cfns / nowVals.wert * 100) : null);   /* v3029-rechnen */
  setP_safe('ph-ekr-now', nowVals.eq > 0 ? (nowVals.cfns / nowVals.eq * 100) : 0, nowVals.eq);
  setN('ph-dscr-now', nowVals.dscr);
  setP('ph-ltv-now', nowVals.ltv);
  setF('ph-rs-now', nowVals.rs);
  setF('ph-wert-now', nowVals.wert);
  setF('ph-eq-now', nowVals.eq);

  // EZB column
  setF('ph-wm-ezb', K.nkm_ezb);
  setF('ph-bwk-ezb', -K.bwk_cf_ezb);
  setF('ph-zins-ezb', -ezbVals.zins);
  setF('ph-tilg-ezb', -_tilgOrBsparEzb);
  setF('ph-cfvst-ezb', ezbVals.cfvst);
  setF('ph-cfvstm-ezb', ezbVals.cfvst / 12);
  setF('ph-st-ezb', (ezbVals.cfns - ezbVals.cfvst));  /* V352-phase-steuer */
  setF('ph-cfns-ezb', ezbVals.cfns);
  setF('ph-cfnsm-ezb', ezbVals.cfns / 12);
  setP('ph-bmr-ezb', ezbVals.bmy);
  setP('ph-cfy-ezb', ezbVals.wert > 0 ? (ezbVals.cfns / ezbVals.wert * 100) : null);   /* v3029-rechnen */
  setP_safe('ph-ekr-ezb', ezbVals.eq > 0 ? (ezbVals.cfns / ezbVals.eq * 100) : 0, ezbVals.eq);
  setN('ph-dscr-ezb', ezbVals.dscr);
  setP('ph-ltv-ezb', ezbVals.ltv);
  setF('ph-rs-ezb', ezbVals.rs);
  setF('ph-wert-ezb', ezbVals.wert);
  setF('ph-eq-ezb', ezbVals.eq);

  // Anschluss column
  setF('ph-wm-an', K.nkm_an);
  setF('ph-bwk-an', -K.bwk_cf_an);
  setF('ph-zins-an', -anVals.zins);
  setF('ph-tilg-an', -anVals.tilg);
  setF('ph-cfvst-an', anVals.cfvst);
  setF('ph-cfvstm-an', anVals.cfvst / 12);
  setF('ph-st-an', (anVals.cfns - anVals.cfvst));  /* V352-phase-steuer */
  setF('ph-cfns-an', anVals.cfns);
  setF('ph-cfnsm-an', anVals.cfns / 12);
  setP('ph-bmr-an', anVals.bmy);
  setP('ph-cfy-an', anVals.wert > 0 ? (anVals.cfns / anVals.wert * 100) : null);   /* v3029-rechnen */
  setP_safe('ph-ekr-an', anVals.eq > 0 ? (anVals.cfns / anVals.eq * 100) : 0, anVals.eq);
  setN('ph-dscr-an', anVals.dscr);
  setP('ph-ltv-an', anVals.ltv);
  setF('ph-rs-an', anVals.rs);
  setF('ph-wert-an', anVals.wert);
  setF('ph-eq-an', anVals.eq);

  // V63.51: Bei Tilgungsaussetzung Label-Text der Tilgungs-Zeile dynamisch anpassen
  document.querySelectorAll('[data-phase-tilg-label]').forEach(function(elem) {
    elem.textContent = _isAussetzungPh ? 'Bausparrate / Jahr' : 'Tilgung / Jahr';
  });

  // Cache for PDF
  // Update prominent CF phase cards (Punkt 12 - Cashflow-Werte werden angezeigt)
  /* v1137-vorzeichen · fE() formatiert INTERN Math.abs(n) und stellt nur
   * dann ein Vorzeichen voran, wenn das dritte Argument true ist. Hier
   * wurde es weggelassen und das Plus von Hand gesetzt — bei negativen
   * Werten kam damit gar kein Zeichen an: −273,80 stand als "274 €" da,
   * neben einem "+238 €" in der Nachbarkachel. Unterschieden hat die
   * beiden Faelle nur die FARBE (rot gegen gruen), und die traegt fuer
   * Rot-Gruen-Blinde nichts. Gemessen im Pruefdurchgang am Testobjekt
   * PRUEF_1. fE(v, 0, true) liefert "+" bzw. "–" selbst. */
  function _setCfCard(id, val) {
    var elt = el(id); if (!elt) return;
    var v = val / 12;  // monatlich
    elt.textContent = fE(v, 0, true);
    elt.classList.toggle('positive', v >= 0);
    elt.classList.toggle('negative', v < 0);
  }
  _setCfCard('cf-vst-now', nowVals.cfvst);
  _setCfCard('cf-vst-ezb', ezbVals.cfvst);
  _setCfCard('cf-vst-an', anVals.cfvst);
  _setCfCard('cf-nst-now', nowVals.cfns);
  _setCfCard('cf-nst-ezb', ezbVals.cfns);
  _setCfCard('cf-nst-an', anVals.cfns);
  /* v4360 · im Bestand ist „heute" das laufende Jahr (K.heute) - die Zeile nennt es, die Kacheln
     daneben rechnen das volle Jahr nach den heutigen Eingaben. Gleiches fuer die Spalte „Heute"
     im Kennzahlen-Vergleich je Phase. */
  try {
    var _hJ = (K.heute && K.heute.jahr) ? String(K.heute.jahr) : null;
    ['cf-vst-now', 'cf-nst-now'].forEach(function (_id) {
      var _b = document.getElementById(_id), _s = _b && _b.previousElementSibling;
      if (_s && _s.tagName === 'SMALL') _s.textContent = _hJ || 'heute';
    });
    var _phT = document.getElementById('ph-wm-now');
    var _phTab = _phT && _phT.closest('table');
    var _phH = _phTab && _phTab.querySelector('th.phase-h-now');
    if (_phH) _phH.textContent = _hJ ? 'Heute (' + _hJ + ')' : 'Heute';
  } catch (_eHJ) {}

  State.phaseTable = { now: nowVals, ezb: ezbVals, an: anVals };

  // ZAER-Card: Zinssatz / Rate / CF / DSCR / ΔRate für 3 Phasen
  function _setF(id, val) { var e = el(id); if (e) e.textContent = fE(val, 0, true); }
  function _setP(id, val) { var e = el(id); if (e) e.textContent = (val).toFixed(2).replace('.', ',') + ' %'; }
  function _setN(id, val) { var e = el(id); if (e) e.textContent = (val != null && isFinite(val)) ? (val).toFixed(2).replace('.', ',') : '—'; }   /* v3029-rechnen: DSCR ohne Kapitaldienst */

  // Zinssätze: heute = aktueller Mischzins, EZB = noch aktueller, Anschluss = anschl_z
  // V63.59 BUGFIX: parseFloat() schneidet bei deutschem Komma ab — "3,8" wurde zu 3,
  // dadurch zeigte die Detail-Tabelle "3,00 %" statt "3,80 %". Jetzt v() (mit parseDe).
  var d1z_pct = v('d1z');
  var d2_on = State.d2_enabled && State.d2 > 0;
  var d2z_pct = d2_on ? (State.d2z * 100) : 0;
  var _dwS = State.dw_summe || 0, _dwZj = (State.dw_zm || 0) * 12;   /* v3215: weitere Darlehen ab Kauf */
  var dT = v('d1') + (d2_on ? State.d2 : 0) + _dwS;
  var mischzins = dT > 0 ? ((v('d1') * d1z_pct + (d2_on ? State.d2 * d2z_pct : 0) + _dwZj * 100) / dT) : d1z_pct;
  var anZins = v('anschl_z');
  _setP('zaer-zins-now', mischzins);
  _setP('zaer-zins-ezb', mischzins);
  _setP('zaer-zins-an',  anZins);

  // Raten / CF
  var rateNow = v('d1_rate'); // monthly text-stripped fallback
  // Cleaner: take K.zins_j/12 + K.tilg_j/12 for current; later phases von phaseTable
  var rateNow2 = (K.zins_j + K.tilg_j) / 12;
  var rateEzb2 = (K.zins_ezb + K.tilg_ezb) / 12;
  var rateAn2  = (K.zins_an  + K.tilg_an)  / 12;
  _setF('zaer-rate-now', rateNow2);
  _setF('zaer-rate-ezb', rateEzb2);
  _setF('zaer-rate-an',  rateAn2);

  // V63.60: BSV-Sparrate als eigene Zeile + Liquiditätsbelastung gesamt
  var _bsparNow_m = (K.bspar_j   || 0) / 12;
  var _bsparEzb_m = (K.bspar_ezb || 0) / 12;
  var _bsparAn_m  = (K.bspar_an  || 0) / 12;
  var _hasAnyBspar = (_bsparNow_m + _bsparEzb_m + _bsparAn_m) > 0;
  var _bsparRow = el('zaer-bspar-row');
  var _totalRow = el('zaer-total-row');
  if (_bsparRow) _bsparRow.style.display = _hasAnyBspar ? '' : 'none';
  if (_totalRow) _totalRow.style.display = _hasAnyBspar ? '' : 'none';
  if (_hasAnyBspar) {
    _setF('zaer-bspar-now', _bsparNow_m);
    _setF('zaer-bspar-ezb', _bsparEzb_m);
    _setF('zaer-bspar-an',  _bsparAn_m);
    _setF('zaer-total-now', rateNow2 + _bsparNow_m);
    _setF('zaer-total-ezb', rateEzb2 + _bsparEzb_m);
    _setF('zaer-total-an',  rateAn2  + _bsparAn_m);
  }

  // V63.40: cf_op ist bereits nach Tilgung — direkt verwenden
  _setF('zaer-cfvst-now', K.cf_op    / 12);
  _setF('zaer-cfvst-ezb', K.cf_op_ezb / 12);
  _setF('zaer-cfvst-an',  K.cf_op_an  / 12);

  _setF('zaer-cf-now', K.cf_ns / 12);
  _setF('zaer-cf-ezb', K.cf_ns_ezb / 12);
  _setF('zaer-cf-an',  K.cf_ns_an / 12);

  _setN('zaer-dscr-now', nowVals.dscr);
  _setN('zaer-dscr-ezb', ezbVals.dscr);
  _setN('zaer-dscr-an',  anVals.dscr);

  // V63.60: Δ Rate vergleicht jetzt die ECHTE Liquiditätsbelastung (Bank + BSV)
  var _totNow = rateNow2 + _bsparNow_m;
  var _totEzb = rateEzb2 + _bsparEzb_m;
  var _totAn  = rateAn2  + _bsparAn_m;
  _setF('zaer-drate-ezb', _totEzb - _totNow);
  _setF('zaer-drate-an',  _totAn  - _totNow);
}


// ═══════════════════════════════════════════════════
// UPDATE ALL - Manueller Neuberechnungs-Trigger (Punkt 11)
// ═══════════════════════════════════════════════════
function updateAllValues() {
  try {
    // V29: calcNow statt calc — sofort, kein Debounce
    if (typeof calcNow === 'function') calcNow();
    if (typeof renderTaxModule === 'function') renderTaxModule();
    if (typeof renderPhaseTable === 'function') renderPhaseTable();
    if (typeof renderBankTable === 'function') renderBankTable();
    if (typeof updateSidebarPortfolio === 'function') updateSidebarPortfolio();
    if (typeof buildCharts === 'function' && el('s6') && el('s6').classList.contains('active')) {
      setTimeout(buildCharts, 50);
    }
  } catch (e) {
    console.error('updateAllValues failed:', e);
    if (typeof toast === 'function') toast('⚠ Fehler beim Aktualisieren - siehe Konsole');
  }
}

// Expose globally
window.updateAllValues = updateAllValues;
window.calcNow = calcNow;
/* v3314a · N157 · Kennzahlen mit dem Heute-Wert des Steuerjahres (nur Kopie, fuer die Spalte
   „heute"/„laufendes Jahr" der PDFs). Ohne State.kpis.heute (Ankauf) unveraendert. */
window._dpKpisHeute = function (K) {
  if (!K || !K.heute) return K;
  var c = {}; Object.keys(K).forEach(function (k) { c[k] = K[k]; });
  var h = K.heute;
  c.nkm_j = h.nkm; c.bwk_cf = h.bwk_cf; c.zins_j = h.zins; c.tilg_j = h.tilg; c.bspar_j = h.bspar || 0;
  c.nkm_netto_j = h.nkm - (K.ze_j || 0); c.warm_j = c.nkm_netto_j + (K.nk_vz_j || 0);
  c.afa = h.afa; c.zve_immo = h.zve; c.cf_op = h.cf_op; c.cf_ns = h.cf_ns;
  return c;
};
/* v3314 · N157 · Steuerzeitraeume und Snapshots sind da (oder endgueltig gescheitert):
   die Steuer neu rechnen, damit keine vorlaeufige Zahl stehen bleibt. Das Ereignis kommt nur
   beim Wechsel des Gesamtstands (wk-aggregator.js) - keine Schleife mit dem Snapshot-POST. */
window.addEventListener('dp:steuer-grundlagen', function (e) {
  try {
    if (e && e.detail && e.detail.status !== 'bereit') console.warn('[v3314] Steuer vorlaeufig: ' + (e.detail.grund || ''));
    if (window.State && State.kpis && State.kpis.steuer_vorlaeufig) calcNow();
  } catch (_e) {}
});
window.calc = calc;

/* ═══════════════════════════════════════════════════════════════
   V48: Zentrale dpUpdateAll() — synchronisiert ALLE Score-Anzeigen
   in fester Reihenfolge damit alle den GLEICHEN Wert zeigen.

   Reihenfolge:
   1. calc() → State.kpis ist konsistent
   2. _dpComputeDS2Cached() → einmal Score rechnen, cachen
   3. updHeaderBadges() → liest gecachten Score
   4. renderDealScore() → alter DS, ersetzt durch DS2-Wert
   5. renderDealScore2() → DS2 (= Quelle der Wahrheit)
   6. renderDs2Readonly() → Read-only-Block
   7. renderSaved() → aktive Karte links
═══════════════════════════════════════════════════════════════ */
window._dpLastDS2Result = null;

function _dpComputeDS2Cached() {
  if (typeof window._buildDeal2FromState !== 'function' || !window.DealScore2) {
    window._dpLastDS2Result = null;
    return null;
  }
  try {
    var deal = window._buildDeal2FromState();
    var result = window.DealScore2.compute(deal);
    window._dpLastDS2Result = result;
    /* v1363: Deal und Zeitpunkt kommen mit, damit renderDealScore2()
       dieselbe Rechnung nicht ein zweites Mal anstellen muss. Und
       `_dpLastDs2` - der zweite Cache-Name, den ui.js:799 liest - wird
       hier gleich mitgesetzt, statt in dealscore2-ui.js eigenstaendig
       zu entstehen. Zwei Namen fuer dieselbe Sache bleiben zwei Namen,
       aber sie haben jetzt EINE Quelle. */
    window._dpLastDS2Deal = deal;
    window._dpLastDS2Zeit = Date.now();
    try { window._dpLastDs2 = result; } catch (e2) {}
    return result;
  } catch (e) {

    console.warn('[V48] DS2 compute fail:', e.message);
    window._dpLastDS2Result = null;
    window._dpLastDS2Deal = null;
    window._dpLastDS2Zeit = 0;

    return null;
  }
}

function dpUpdateAll() {
  // 1. State neu konsolidieren (Calc-Kette läuft synchron)
  if (typeof calcNow === 'function') {
    try { calcNow(); } catch(e) { console.warn('[V48] calcNow fail:', e); }
  }
  // 2. DS2 zentral rechnen — alle Anzeigen lesen aus _dpLastDS2Result
  _dpComputeDS2Cached();
  // 3. Header
  if (typeof updHeader === 'function') { try { updHeader(); } catch(e) {} }
  // 4. Alter DealScore (zeigt jetzt DS2-Wert)
  if (typeof renderDealScore === 'function') { try { renderDealScore(); } catch(e) {} }
  // 5. Investor Deal Score (DS2)
  if (typeof renderDealScore2 === 'function') { try { renderDealScore2(); } catch(e) {} }
  // 6. Read-only-Block
  if (typeof renderDs2Readonly === 'function') { try { renderDs2Readonly(); } catch(e) {} }
  // 7. Sidebar-Karten
  if (typeof renderSaved === 'function') { try { renderSaved(); } catch(e) {} }
}

window._dpComputeDS2Cached = _dpComputeDS2Cached;
window.dpUpdateAll = dpUpdateAll;

/* ═══ v1190 · Die Kurzfassung des Scores ════════════════════════════════
   Sitzt in `hdr-v61-row1` und ist nur sichtbar, wenn die Leiste
   eingeklappt ist (CSS: `body.hdr-collapsed #hdr-score-mini`). Damit
   zeigt der Kopf in beiden Zustaenden denselben Befund — einmal gross
   mit Donut, KI-Rat und fuenf Kacheln, einmal als „83 · Gut".

   Das Element wird beim ersten Bedarf angelegt und danach nur noch
   gefuellt. Es traegt die Tier-Klasse der grossen Karte, damit Gruen,
   Gold und Rot ohne zweite Farbtabelle stimmen. */
function _setHdrScoreMini(score, verdict, tier) {
  /* v3335 · Die Kurzfassung steht in `.hdr-v61-row1`, also IM Kopf — und
     dort steht nie ein Investor Deal Score (Marcel 12.11.2026, siehe
     updHeaderBadges). Sie wird nicht mehr angelegt; ein vorhandenes
     Element wird verborgen. */
  _clearHdrScoreMini();
}
window._setHdrScoreMini = _setHdrScoreMini;

/* v1190: Wenn kein Score da ist (Banner-Modus, leeres Objekt), darf auch
   die Kurzfassung nicht stehenbleiben — sonst zeigt sie die Zahl des
   vorigen Objekts. */
function _clearHdrScoreMini() {
  var el = document.getElementById('hdr-score-mini');
  if (el) el.style.display = 'none';
}
window._clearHdrScoreMini = _clearHdrScoreMini;

// ═══════════════════════════════════════════════════════════════
// V63.4: Toggle für Investor Deal Score im Header (minimierbar)
// ═══════════════════════════════════════════════════════════════
function toggleHdrScore() {
  var collapsed = document.body.classList.toggle('hdr-collapsed');
  try { localStorage.setItem('dp_hdr_collapsed', collapsed ? '1' : '0'); } catch(e) {}
  // V63.20: Kein Label mehr, Chevron-Rotation rein über CSS (body.hdr-collapsed)
  // Header-Höhe neu messen damit Tabs korrekt anschließen
  if (typeof _updateHdrHeight === 'function') _updateHdrHeight();
}
window.toggleHdrScore = toggleHdrScore;

// V63.7: Beim Laden den Toggle-Zustand wiederherstellen.
// DEFAULT = COLLAPSED (kompakt) — nur expandiert wenn User es explizit anders will.
document.addEventListener('DOMContentLoaded', function() {
  setTimeout(function() {
    try {
      var saved = localStorage.getItem('dp_hdr_collapsed');
      // V63.22: Default-State = EXPANDED (User-Wunsch). Nur collapse wenn explizit '1' im Storage.
      var shouldCollapse = (saved === '1');

      /* ── v1190 · Auf dem Tablet eingeklappt starten ────────────────────
         GEMESSEN am 01.09.2026 in der Messkabine, mit einem Objekt ueber
         der 70-%-Schwelle (bis dahin war immer eines darunter gemessen
         worden, deshalb stand im Backlog eine zu kleine Zahl):

           820 px  ausgeklappt 347 px  = 39 % eines 900-px-Schirms
           820 px  eingeklappt  97 px  = 11 %

         Vier von zehn Zeilen Bildschirm fuer den Kopf, bevor der Nutzer
         die erste Zahl seines Objekts sieht. Eingeklappt bleibt alles
         Wichtige stehen — Nummer, Adresse, Vollstaendigkeit, Kontingent —
         und seit v1190 auch der Score als Kurzfassung.

         NUR WENN DER NUTZER NOCH NIE GEWAEHLT HAT. `saved === null` heisst
         „unberuehrt"; wer die Leiste je auf- oder zugeklappt hat, behaelt
         seine Wahl auf jedem Geraet. Eine Voreinstellung, die eine
         getroffene Entscheidung ueberschreibt, ist keine Voreinstellung
         mehr, sondern eine Bevormundung.

         1024 px ist dieselbe Grenze, an der die Sidebar andockt
         (`style.css:35783`) — keine zweite Schwelle erfinden. */
      if (saved === null && window.innerWidth <= 1024) {
        shouldCollapse = true;
      }

      if (shouldCollapse) {
        document.body.classList.add('hdr-collapsed');
      } else {
        document.body.classList.remove('hdr-collapsed');
      }
    } catch(e) {}
  }, 100);
});

// V63.4: Toggle-Button nur anzeigen wenn Score wirklich vorhanden ist
function _updateHdrToggleVisibility() {
  var btn = document.getElementById('hdr-toggle-btn');
  var box = document.getElementById('hdr-badges');
  if (!btn || !box) return;
  // Sichtbar wenn Score-Card oder KPI-Pills im Box drin sind (nicht Banner oder leer)
  var hasScore = !!box.querySelector('.hdr-score-card');
  btn.style.display = hasScore ? '' : 'none';
}
window._updateHdrToggleVisibility = _updateHdrToggleVisibility;

// V63.45: Misst Header-Höhe und setzt --tabs-top + --wf-top — pixelgenau.
// Reagiert auf:
//   - Resize
//   - Header-Toggle (DealScore eingeklappt) via MutationObserver
//   - Tab-Wechsel
function _updateWfTop() {
  var hdr  = document.querySelector('header.hdr');
  var tabs = document.querySelector('nav.tabs') || document.querySelector('.tabs');
  if (!hdr || !tabs) return;

  // V63.45: Header-Höhe direkt messen (eingeklappt: nur Reihe 1, sonst Reihe 1+2)
  var hdrRect = hdr.getBoundingClientRect();
  var hdrBottom = Math.max(0, Math.round(hdrRect.bottom));
  document.documentElement.style.setProperty('--tabs-top', hdrBottom + 'px');

  // Workflow-Bar muss direkt unter Tab-Bar kleben
  var tabsRect = tabs.getBoundingClientRect();
  var bottom = Math.round(tabsRect.bottom) - 6;
  if (bottom > 0 && bottom < window.innerHeight) {
    document.documentElement.style.setProperty('--wf-top', bottom + 'px');
  }
}
window._updateWfTop = _updateWfTop;
document.addEventListener('DOMContentLoaded', function() {
  setTimeout(_updateWfTop, 100);
  setTimeout(_updateWfTop, 500);
  setTimeout(_updateWfTop, 1500);

  // V63.45: MutationObserver auf body class — fängt hdr-collapsed/expanded ab
  if (window.MutationObserver) {
    var obs = new MutationObserver(function() {
      // Mehrfach-Updates: direkt + nach Transition (180ms)
      _updateWfTop();
      setTimeout(_updateWfTop, 50);
      setTimeout(_updateWfTop, 220);
    });
    obs.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }
});
window.addEventListener('resize', _updateWfTop);
// V63.29: Scroll-Listener IMMER ausführen — vorher nur scrollY<50 (limitierte
// Updates wenn User schnell rauf/runter scrollt). Throttled via requestAnimationFrame.
var _wfScrollPending = false;
window.addEventListener('scroll', function() {
  if (!_wfScrollPending) {
    _wfScrollPending = true;
    requestAnimationFrame(function() {
      _updateWfTop();
      _wfScrollPending = false;
    });
  }
}, { passive: true });
// ResizeObserver für die Tab-Bar
if (typeof ResizeObserver !== 'undefined') {
  setTimeout(function() {
    var tabs = document.querySelector('nav.tabs') || document.querySelector('.tabs');
    if (tabs) {
      var ro = new ResizeObserver(_updateWfTop);
      ro.observe(tabs);
    }
    var hdr = document.getElementById('hdr-badges') || document.querySelector('header');
    if (hdr) {
      var ro2 = new ResizeObserver(_updateWfTop);
      ro2.observe(hdr);
    }
  }, 200);
}

/* v1814 · NACHZIEHEN, WENN DIE RECHNUNG SPAETER FERTIG WIRD.
 *
 * `calc()` ist um 300 ms verzoegert. Wer danach nicht nachstempelt,
 * laesst am Objekt eine Luecke stehen, obwohl die Zahl inzwischen da
 * ist. Diese Funktion wird am Ende jeder Rechnung gerufen und
 * schreibt die Kennzahlen ans GELADENE Objekt — nur dorthin.
 *
 *   > Eine Rechnung, die niemand abholt, ist so gut wie keine. */
window._dpKpisNachziehen = function () {
  try {
    var o = window._currentObjData;
    if (!o || typeof State === 'undefined' || !State.kpis) return;
    if (String(State.kpis._fuer || '') !== String(window._currentObjKey || '')) return;
    o._kpis_bmy   = State.kpis.bmy;
    /* v3314 · N157: eine vorlaeufige Steuer (Grundlagen nicht geladen) ersetzt keine fertige */
    if (!State.kpis.steuer_vorlaeufig || o._kpis_cf_ns == null || o._steuer_vorlaeufig) o._kpis_cf_ns = State.kpis.cf_ns;
    o._kpis_cf_vs = State.kpis.cf_op;
    o._kpis_dscr  = State.kpis.dscr;
    o._kpis_dscr_art = 'netto';   /* v3031 */
    o._kpis_ltv   = State.kpis.ltv;
    o._ekr4 = State.kpis.ekr4 || null;   /* v4610 · EK-Rendite in vier Stufen fürs Portfolio-Cockpit */
    o._hebel_in = (State.kpis.ekr4 && State.kpis.ekr4.hebel_in) || null;   /* v4640 · Gesamtinvest, Zins und Darlehen je Objekt: der Hebel des Bestands rechnet damit echt (DpEkRendite.portfolio) */
    o._wert_anker = (State.wert_anker && State.wert_anker.wert > 0) ? { wert: State.wert_anker.wert, art: State.wert_anker.art || null, vor_bog: !!State.wert_anker.vor_bog, datum: State.wert_anker.datum || null } : null;   /* v4420 · maßgebender Objektwert für den Score im Backend (objektRechnung.js) */
  } catch (e) {}
};

/* v4610 · Anzeige der EK-Rendite (Reiter Kennzahlen): Hauptkennzahl, vier Stufen im Tooltip. Rechnung nur in ek-rendite.js. */
window._dpEkrZeigen = function (e) {
  try {
    var el = document.getElementById('kpi-ekr'), sub = document.getElementById('kpi-ekr-sub'), r4 = document.getElementById('r-ekr4');
    if (!e || !window.DpEkRendite) return;
    var p = function (x) { return x == null ? 'k. A.' : x.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' %'; };
    var tip = DpEkRendite.tooltip(e);
    if (el) { el.textContent = p(e.haupt); el.removeAttribute('title'); if (typeof setKpiColor === 'function') setKpiColor('kpi-ekr', e.haupt, 8, 4); }
    if (r4) { r4.textContent = p(e.haupt); r4.removeAttribute('title'); }
    var kp = el && el.closest ? el.closest('.kpi') : null; if (kp) kp.removeAttribute('title');
    /* v4620 · ein Tooltip, Klick schaltet die Stufen (ek-rendite-ui.js) */
    if (kp && window.DpEkrUi) DpEkrUi.einrichten(kp, e, el, sub);
    else if (sub) sub.textContent = (e.haupt_art === 'k4' ? 'nach Steuer mit Vermögensdelta' : 'nach Steuer') + ', operativ ' + p(e.k1);
  } catch (_e) {}
};
