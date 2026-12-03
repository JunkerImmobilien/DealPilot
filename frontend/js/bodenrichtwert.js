'use strict';
/* ═══════════════════════════════════════════════════════════════
   V187-h4 — Bodenrichtwert-Helper (erweiterte Result-Box)
   
   - BORIS-Link pro Bundesland (PLZ-Erkennung)
   - KI-Button: schickt Adresse an Backend /ai/bodenrichtwert
   - Übernimmt KI-Wert direkt ins #brw-Feld
═══════════════════════════════════════════════════════════════ */
(function() {
  'use strict';

  // ── PLZ → Bundesland-Mapping ─────────────────────────────────
  // Quellen: amtliche PLZ-Vergaberegeln Deutsche Post
  function _plzToBundesland(plz) {
    var p = parseInt(plz, 10);
    if (isNaN(p) || p < 1000 || p > 99999) return null;

    /* ── v1837 · DIE LEITZONE 0 SIND VIER BUNDESLÄNDER ──────────────────
     *
     * Hier stand `if (p >= 1000 && p <= 9999) return 'SN'` — die ganze
     * Leitzone 0 als Sachsen. Weiter unten standen zwar Regeln für
     * Sachsen-Anhalt (6000–6999), sie wurden aber NIE erreicht: die
     * SN-Zeile greift vorher.
     *
     * GEMESSEN an Marcels eigenen Objekten: Am Markt 9 und Am Markt 18 in
     * 06184 Kabelsketal galten als Sachsen. Kabelsketal liegt in
     * Sachsen-Anhalt.
     *
     *   > Eine Regel, die eine spätere unerreichbar macht, ist schlimmer
     *   > als eine fehlende. Die fehlende sieht man, die tote nicht.
     *
     * Das ist derselbe Fehler, der am 04.10.2026 bei der
     * Grunderwerbsteuer gefunden wurde (v1823) — in einer ZWEITEN Tabelle,
     * die dieselbe Frage beantwortet. Die Aufteilung unten ist von dort
     * übernommen (`grest-plz-lookup.js`, PLZ_RANGES), weil sie geprüft
     * ist: 14 von 14 Postleitzahlen richtig.
     *
     * DASS ES ZWEI TABELLEN GIBT, BLEIBT FALSCH. Sie beantworten
     * dieselbe Frage und können wieder auseinanderlaufen. Zusammenlegen
     * geht hier nicht ohne Weiteres, weil diese Tabelle MISCHCODES führt
     * ('NRW-NI') und die andere sich entscheiden muss — das gehört in ein
     * eigenes Paket. Bis dahin steht hier der Verweis. */
    if (p >= 1000 && p <= 2999)  return 'SN';   // Dresden, Bautzen, Görlitz
    if (p >= 3000 && p <= 3999)  return 'BB';   // Cottbus, Lausitz
    if (p >= 4900 && p <= 4938)  return 'BB';   // Herzberg/Elster — VOR 04000
    if (p >= 4000 && p <= 4999)  return 'SN';   // Leipzig
    if (p >= 6000 && p <= 6999)  return 'ST';   // Halle, Merseburg, Dessau
    if (p >= 7000 && p <= 7999)  return 'TH';   // Jena, Gera, Rudolstadt
    if (p >= 8000 && p <= 9999)  return 'SN';   // Zwickau, Plauen, Chemnitz
    // Brandenburg (östlich) + Berlin
    if (p >= 10000 && p <= 14999) return 'BB-BE';
    if (p >= 15000 && p <= 16999) return 'BB';
    // Mecklenburg-Vorpommern
    if (p >= 17000 && p <= 19999) return 'MV';
    // Hamburg + Schleswig-Holstein
    if (p >= 20000 && p <= 21999) return 'HH';
    if (p >= 22000 && p <= 22999) return 'HH-SH';  // Hamburg-Umland
    if (p >= 23000 && p <= 25999) return 'SH';
    // Bremen + Niedersachsen
    if (p >= 26000 && p <= 26999) return 'NI';
    if (p >= 27000 && p <= 27999) return 'HB-NI';  // Bremen-Umland
    if (p >= 28000 && p <= 28999) return 'HB';
    if (p >= 29000 && p <= 31999) return 'NI';
    // NRW (Nord) + Niedersachsen (Süd)
    if (p >= 32000 && p <= 33999) return 'NRW-NI';  // Bielefeld/Detmold/Paderborn
    if (p >= 34000 && p <= 37999) return 'HE-NI';   // Kassel/Göttingen
    if (p >= 38000 && p <= 38999) return 'NI';
    // NRW
    if (p >= 40000 && p <= 48999) return 'NRW';
    /* ── v1837 · ELFTAUSEND POSTLEITZAHLEN FIELEN DURCH ───────────────────
     *
     * GEMESSEN am 04.10.2026, ausgelöst durch Hauptstr. 51 in 49477
     * Ibbenbüren: „Direkt-Abruf hier nicht verfügbar". Die Ursache war
     * keine Sperre, sondern eine LÜCKE — 49477 traf keine einzige Regel,
     * `_plzToBundesland` gab null, und null heißt hier „nicht verfügbar".
     *
     * Die ganze Tabelle durchgerechnet: 11.000 Postleitzahlen ohne
     * Zuordnung, in vier Blöcken.
     *
     *     49000–53999   Osnabrück, KÖLN, BONN, AACHEN   (5.000)
     *     57000–59999   Siegen, Hagen, Hamm, Soest      (3.000)
     *     88000–89999   Ravensburg, Ulm                 (2.000)
     *     97000–97999   Würzburg, Schweinfurt           (1.000)
     *
     *   > Eine Tabelle, die Bereiche aufzählt, hat ihre Lücken dort, wo
     *   > niemand hingesehen hat. Sie fallen nicht auf, weil jede einzelne
     *   > Zeile richtig ist — erst das Durchzählen zeigt sie.
     *
     * Köln allein hat über eine Million Einwohner. Für jeden Kunden dort
     * war der Abruf gesperrt, und bis v1835 nannte der Tooltip dazu auch
     * noch vier Bundesländer, die gar nicht gemeint waren.
     *
     * MISCHZONEN BLEIBEN MISCHZONEN. Wo eine Leitzone über eine
     * Landesgrenze reicht, steht hier ein Mischcode — dann wird dem Abruf
     * KEIN Land mitgegeben, und die Registry entscheidet über die
     * Koordinate. Das ist besser als ein geratenes Land (v1388). */
    if (p >= 49000 && p <= 49999) return 'NRW-NI';  // Osnabrück (NI) / Ibbenbüren, Rheine (NRW)
    if (p >= 50000 && p <= 52999) return 'NRW';     // Köln, Leverkusen, Aachen
    if (p >= 53000 && p <= 53999) return 'NRW-RP';  // Bonn (NRW) / Remagen, Sinzig (RP)
    if (p >= 57000 && p <= 57999) return 'NRW-RP';  // Siegen (NRW) / Westerwald (RP)
    if (p >= 58000 && p <= 59999) return 'NRW';     // Hagen, Lüdenscheid, Hamm, Soest
    // Hessen
    if (p >= 60000 && p <= 65999) return 'HE';
    // Rheinland-Pfalz + Saarland
    if (p >= 54000 && p <= 56999) return 'RP';
    if (p >= 66000 && p <= 66999) return 'SL-RP';
    if (p >= 67000 && p <= 67999) return 'RP';
    // Baden-Württemberg
    if (p >= 68000 && p <= 79999) return 'BW';
    // Bayern
    if (p >= 80000 && p <= 87999) return 'BY';
    if (p >= 88000 && p <= 88999) return 'BW-BY';   // Ravensburg (BW) / Memmingen-Umland (BY)
    if (p >= 89000 && p <= 89999) return 'BW-BY';   // Ulm (BW) / Neu-Ulm, Günzburg (BY)
    if (p >= 90000 && p <= 96999) return 'BY';
    if (p >= 97000 && p <= 97999) return 'BY-BW';   // Würzburg (BY) / Tauberbischofsheim (BW)
    // Thüringen
    if (p >= 98000 && p <= 99999) return 'TH';
    if (p >= 99000 && p <= 99999) return 'TH';
    // Sachsen-Anhalt
    if (p >= 6000 && p <= 6999)   return 'ST';   // Halle, Magdeburg
    if (p >= 38800 && p <= 39999) return 'ST';

    return null;
  }

  // ── BORIS-URLs pro Bundesland ────────────────────────────────
  var BORIS_URLS = {
    'BW':    { name: 'Baden-Württemberg', url: 'https://www.gutachterausschuesse-bw.de/borisbw/' },
    'BY':    { name: 'Bayern',            url: 'https://atlas.bayern.de/?l=atkis,2da5cc90-9e7d-41ef-9e08-94c4d84f2a24,cabacb47-0421-4e4e-a729-b6bec6ae42e6,46c6ee92-ca65-4b5a-97ce-513aa3587d3e,28305567-09f9-4866-bf80-143944969ecb&l_v=true,false,false,false,true&t=ba' }   /* v3170 · BayernAtlas mit Ebene Bodenrichtwerte statt boris-bayern.de (Shop) */,
    'BE':    { name: 'Berlin',            url: 'https://fbinter.stadt-berlin.de/boris/' },
    /* v2949 · Links am 25.10.2026 einzeln abgerufen: Brandenburg landete auf einer
       allgemeinen Serviceseite, Bremen und Hamburg antworteten gar nicht, BORIS-Plus
       gab 404. Ersetzt durch die heute erreichbaren Landesportale. */
    'BB':    { name: 'Brandenburg',       url: 'https://boris.brandenburg.de/' },
    'BB-BE': { name: 'Berlin/Brandenburg',url: 'https://fbinter.stadt-berlin.de/boris/' },
    'HB':    { name: 'Bremen',            url: 'https://www.gutachterausschuss.bremen.de/' },
    'HH':    { name: 'Hamburg',           url: 'https://geoportal-hamburg.de/boris/' },
    'HH-SH': { name: 'Hamburg/SH',        url: 'https://geoportal-hamburg.de/boris/' },
    'HE':    { name: 'Hessen',            url: 'https://www.boris.hessen.de/' },
    'HE-NI': { name: 'Hessen/Niedersachsen', url: 'https://www.boris.hessen.de/' },
    'MV':    { name: 'Mecklenburg-Vorpommern', url: 'https://www.geoportal-mv.de/portal/' },
    'NI':    { name: 'Niedersachsen',     url: 'https://immobilienmarkt.niedersachsen.de/' },
    'HB-NI': { name: 'Bremen/Niedersachsen', url: 'https://immobilienmarkt.niedersachsen.de/' },
    'NRW':   { name: 'Nordrhein-Westfalen', url: 'https://www.boris.nrw.de/' },
    'NRW-NI':{ name: 'NRW/Niedersachsen', url: 'https://www.boris.nrw.de/' },
    /* v1837 · die neuen Mischzonen */
    'NRW-RP':{ name: 'NRW/Rheinland-Pfalz', url: 'https://www.boris.nrw.de/' },
    'BW-BY': { name: 'Baden-Wuerttemberg/Bayern', url: 'https://www.gutachterausschuesse-bw.de/borisbw/' },
    'BY-BW': { name: 'Bayern/Baden-Wuerttemberg', url: 'https://www.boris-bayern.de/' },
    'RP':    { name: 'Rheinland-Pfalz',   url: 'https://www.gutachterausschuesse.rlp.de/' },
    'SL':    { name: 'Saarland',          url: 'https://geoportal.saarland.de/' },
    'SL-RP': { name: 'Saarland/RLP',      url: 'https://geoportal.saarland.de/' },
    'SN':    { name: 'Sachsen',           url: 'https://www.boris.sachsen.de/' },
    /* Geodatenportal = laut Faltblatt des LVermGeo der Bezugsweg fuer Bodenrichtwerte;
       am 25.10.2026 war die ganze Landesseite mit HTTP 500 nicht erreichbar */
    'ST':    { name: 'Sachsen-Anhalt',    url: 'https://www.geodatenportal.sachsen-anhalt.de/' },
    'SH':    { name: 'Schleswig-Holstein',url: 'https://danord.gdi-sh.de/' },
    'TH':    { name: 'Thüringen',         url: 'https://www.geoportal-th.de/' }
  };

  // Fallback: BORIS-Plus deutschlandweit
  var BORIS_FALLBACK = {
    name: 'Deutschland (BORIS-D)',
    url:  'https://www.bodenrichtwerte-boris.de/boris-d/?lang=de'
  };

  // ── DOM-Helpers ──────────────────────────────────────────────
  function _el(id) { return document.getElementById(id); }
  function _val(id) {
    var el = _el(id);
    return el ? (el.value || '').trim() : '';
  }
  function _apiBase() {
    var m = document.querySelector('meta[name="ji-api-base"]');
    return m ? m.content : '';
  }
  function _token() {
    return localStorage.getItem('ji_token') || '';
  }

  // ── Status-Anzeige ───────────────────────────────────────────
  function _setStatus(text, cls) {
    var s = _el('brw-ai-status');
    if (!s) return;
    s.textContent = text || '';
    s.className = 'brw-ai-status' + (cls ? ' ' + cls : '');
  }

  // ── BORIS-Link öffnen ────────────────────────────────────────
  /* v2949 · Marcel 25.10.2026: „Dort soll immer das Portal geöffnet werden … auch für
     Bayern, Baden-Württemberg, Hessen, Sachsen. Das ist ja dann nicht immer das
     BORIS-Portal" - und „wenn wir die Adresse eingegeben haben, dass dann der passende
     Link hinterlegt ist". Die PLZ allein kennt an den Landesgrenzen nur Mischcodes
     (z. B. 89xxx = Ulm/BW oder Neu-Ulm/BY). Dann fragt der Knopf die Geokodierung,
     die das Land mitliefert (gemessen: Neu-Ulm → Bayern, Münsterplatz Ulm →
     Baden-Württemberg). Das Ergebnis wird je Adresse gemerkt. */
  var LAND_AUS_NAME = { 'Baden-Württemberg': 'BW', 'Bayern': 'BY', 'Berlin': 'BE', 'Brandenburg': 'BB', 'Bremen': 'HB',
    'Hamburg': 'HH', 'Hessen': 'HE', 'Mecklenburg-Vorpommern': 'MV', 'Niedersachsen': 'NI', 'Nordrhein-Westfalen': 'NRW',
    'Rheinland-Pfalz': 'RP', 'Saarland': 'SL', 'Sachsen': 'SN', 'Sachsen-Anhalt': 'ST', 'Schleswig-Holstein': 'SH', 'Thüringen': 'TH' };
  var _portalLand = { adr: null, code: null };
  function _portalAdresse() { return [_val('str'), _val('hnr'), _val('plz'), _val('ort')].join('|'); }
  /** Land aus der PLZ, nur wenn eindeutig; sonst das gemerkte Ergebnis der Geokodierung. */
  function _portalCode() {
    var bl = _plzToBundesland(_val('plz'));
    if (bl && bl.indexOf('-') < 0) return bl;
    if (_portalLand.adr === _portalAdresse() && _portalLand.code) return _portalLand.code;
    return null;
  }
  async function _portalCodeHolen() {
    var c = _portalCode(); if (c) return c;
    var plz = _val('plz'), ort = _val('ort'), str = [_val('str'), _val('hnr')].filter(Boolean).join(' ');
    var addr = [str, (plz + ' ' + ort).trim()].filter(Boolean).join(', ');
    if (!addr || !_token()) return null;
    try {
      var g = await fetch(_apiBase() + '/marktbericht/geocode?address=' + encodeURIComponent(addr), { headers: { 'Authorization': 'Bearer ' + _token() } });
      var gd = await g.json().catch(function () { return null; });
      var st = gd && gd.components && gd.components.state;
      var code = st && LAND_AUS_NAME[st] ? LAND_AUS_NAME[st] : null;
      /* andere PLZ in der Antwort = anderer Ort (v2374), dann lieber kein Land */
      var gp = gd && gd.components && gd.components.postcode ? String(gd.components.postcode) : '';
      if (gp && /^\d{5}$/.test(plz) && gp !== plz) code = null;
      _portalLand = { adr: _portalAdresse(), code: code };
      return code;
    } catch (e) { return null; }
  }
  function _portalZiel(code) { return code && BORIS_URLS[code] ? BORIS_URLS[code] : BORIS_FALLBACK; }
  /** Beschriftung des Knopfs: „Bodenrichtwert-Portal Bayern" - ohne bekanntes Land nur „Bodenrichtwert-Portal". */
  function portalBeschriften() {
    var n = document.querySelector('[data-brw-portal-name]'); if (!n) return;
    var code = _portalCode();
    n.textContent = 'Bodenrichtwert-Portal' + (code && BORIS_URLS[code] ? ' ' + BORIS_URLS[code].name : '');
    var b = n.closest('button'); if (b) b.title = code ? 'Öffnet das Bodenrichtwert-Portal von ' + BORIS_URLS[code].name : 'Öffnet das Bodenrichtwert-Portal des Bundeslandes (nach Adresse)';
    /* Grenz-PLZ mit vollständiger Adresse: das Land im Hintergrund holen (einmal je Adresse) */
    if (!code && _val('plz') && _val('ort') && _portalLand.adr !== _portalAdresse()) {
      clearTimeout(_portalT);
      _portalT = setTimeout(function () { _portalCodeHolen().then(function (c) { if (c) portalBeschriften(); }); }, 900);
    }
  }
  var _portalT = null;

  async function openBoris() {
    var plz = _val('plz');
    var ort = _val('ort');
    var str = _val('str');
    var code = _portalCode();
    /* Fenster SOFORT öffnen (sonst blockt der Browser das Popup nach dem await),
       das Ziel kommt nach, sobald das Land feststeht */
    var w = code ? null : window.open('about:blank', '_blank');
    if (!code) code = await _portalCodeHolen();
    var target = _portalZiel(code);
    portalBeschriften();

    if (typeof toast === 'function') {
      var hint = 'Bodenrichtwert-Portal ' + target.name;
      if (str && plz && ort) {
        hint += ' — suche: ' + str + ', ' + plz + ' ' + ort;
      } else if (plz && ort) {
        hint += ' — suche: ' + plz + ' ' + ort;
      }
      toast(hint);
    }

    if (w) { try { w.opener = null; w.location.href = target.url; } catch (e) { window.open(target.url, '_blank', 'noopener,noreferrer'); } }
    else window.open(target.url, '_blank', 'noopener,noreferrer');
  }
  ['plz', 'ort', 'str', 'hnr'].forEach(function (id) {
    document.addEventListener('input', function (ev) { if (ev.target && ev.target.id === id) { portalBeschriften(); } }, true);
  });
  window.addEventListener('dp:object-ready', function () { setTimeout(portalBeschriften, 300); });
  setTimeout(portalBeschriften, 1500);

  /* ═══ v3030 · DIE KI-SCHÄTZUNG IST ENTFERNT ══════════════════════════════
     Marcel 28.10.2026: „Bodenrichtwert schätzen … brauchen wir nicht. Ich finde
     das totalen Quatsch." Eine geschätzte Zahl im Feld rechnete in Bodenwert,
     Gebäudeanteil und AfA mit — gegen die Regel „kein Treffer heißt kein Wert".
     Der Knopf war seit v389 nur per CSS versteckt, und das erst, nachdem die
     Datenaufnahme ihren Stilblock gesetzt hatte (object-actions.js) — auf dem
     Handy stand er davor sichtbar da. Der automatische Rückfall nach einem
     leeren BORIS-Abruf (v1265) lief unabhängig davon weiter.
     Jetzt: kein Knopf, kein Rückfall, alte gespeicherte Schätzungen werden
     nicht mehr angezeigt (die Daten bleiben im Objekt, storage.js). Liefert
     BORIS nichts, bleibt das Feld leer, daneben der Weg zum Landesportal. */

  // ── V187-h4: Erweiterte Result-Box mit Kontext + Quelle ─────
  function _renderResult(data) {
    var box = _el('brw-ki-result');
    if (!box) return;
    
    if (!data || !data.value || data.value <= 0) {
      box.innerHTML = '';
      box.style.display = 'none';
      return;
    }
    
    // V191: Result-Daten in currentDeal speichern damit sie pro Objekt persistiert werden
    try {
      if (typeof window.currentDeal !== 'object' || !window.currentDeal) window.currentDeal = {};
      window.currentDeal.brw_ki_result = {
        value: data.value,
        confidence: data.confidence || 'niedrig',
        reasoning: data.reasoning || '',
        source: data.source || '',
        source_url: data.source_url || ''
      };
    } catch(e) { console.warn('[brw] persist failed:', e); }
    
    var conf = (data.confidence || 'niedrig').toLowerCase();
    var confColor, confBg, confLabel, confIcon;
    if (conf === 'hoch') {
      confColor = '#2a6e48'; confBg = 'rgba(63,165,108,0.10)';
      confLabel = 'Hohe Konfidenz'; confIcon = '✓';
    } else if (conf === 'mittel') {
      confColor = '#8b7330'; confBg = 'rgba(201,168,76,0.10)';
      confLabel = 'Mittlere Konfidenz'; confIcon = '◐';
    } else {
      confColor = '#8b5a3c'; confBg = 'rgba(184,98,92,0.10)';
      confLabel = 'Niedrige Konfidenz'; confIcon = 'ℹ';
    }
    
    var srcUrl = (data.source_url && /^https?:\/\//.test(data.source_url)) ? data.source_url : '';
    var srcText = data.source || 'KI-Schätzung';
    
    // Plausibilität-Hinweis je nach confidence
    var plausHint = '';
    if (conf === 'hoch') {
      plausHint = 'Auf BORIS recherchierte oder mit hoher Sicherheit eingeschätzt. Trotzdem zur Sicherheit auf dem Bundesland-Portal verifizieren.';
    } else if (conf === 'mittel') {
      plausHint = 'Vergleichswerte für das Gebiet vorhanden, aber keine exakte BORIS-Karte. Bitte auf dem BORIS-Portal des Bundeslandes verifizieren.';
    } else {
      plausHint = 'Nur grobe Schätzung basierend auf Bundesland-Durchschnitt. Echte BORIS-Werte können erheblich abweichen, bitte Portal aufrufen!';
    }
    
    var html = '';
    html += '<div class="brw-ki-card">';
    
    // Header: Wert + Confidence
    html += '<div class="brw-ki-head">';
    html += '<div class="brw-ki-value">' + data.value.toLocaleString('de-DE') + ' <span class="brw-ki-unit">€/m²</span></div>';
    html += '<div class="brw-ki-conf" style="color:' + confColor + ';background:' + confBg + '">';
    html += '<span class="brw-ki-conf-ico">' + confIcon + '</span>' + confLabel;
    html += '</div>';
    html += '</div>';
    
    // Reasoning (Begründung)
    if (data.reasoning) {
      html += '<div class="brw-ki-reasoning">';
      html += '<span class="brw-ki-label">Begründung:</span> ';
      html += _escHtml(data.reasoning);
      html += '</div>';
    }
    
    // Quelle
    html += '<div class="brw-ki-source">';
    html += '<span class="brw-ki-label">Quelle:</span> ';
    if (srcUrl) {
      html += '<a href="' + _escAttr(srcUrl) + '" target="_blank" rel="noopener noreferrer" class="brw-ki-srclink">';
      html += _escHtml(srcText) + ' ↗';
      html += '</a>';
    } else {
      html += _escHtml(srcText);
    }
    html += '</div>';
    
    // Plausibilitäts-Hinweis
    html += '<div class="brw-ki-hint">' + _escHtml(plausHint) + '</div>';
    
    // BORIS-Verify-Button
    html += '<div class="brw-ki-actions">';
    html += '<button type="button" class="brw-ki-verify-btn" onclick="DealPilotBrw.openBoris()">';
    html += '<svg class="h-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg> Auf BORIS verifizieren';
    html += '</button>';
    html += '</div>';
    
    html += '</div>';
    
    box.innerHTML = html;
    box.style.display = 'block';
  }
  
  function _escHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function _escAttr(s) {
    return _escHtml(s);
  }
  
  function _clearResult() {
    // V191: Auch aus currentDeal löschen
    try {
      if (window.currentDeal && window.currentDeal.brw_ki_result) {
        delete window.currentDeal.brw_ki_result;
      }
    } catch(e) {}
    var box = _el('brw-ki-result');
    if (box) {
      box.innerHTML = '';
      box.style.display = 'none';
    }
  }

  // ── Public API ───────────────────────────────────────────────
  /* v785-fetch-boris: echten Bodenrichtwert ueber den Marktbericht-Proxy holen.
     Verifizierte Laender (NRW/Brandenburg) live; sonst ausgegraut. */
  /* v785b-dynamic-gating: gesperrte Laender dynamisch aus /boris/coverage. */
  /* PLZ-Region (_plzToBundesland) -> BORIS-Registry-Code. Mischzonen konservativ
     auf das potenziell gesperrte Land gemappt (HH-SH->sh, SL-RP->sl). */
  var PLZ_TO_BORIS = {
    'BW':'bw', 'BY':'by', 'BE':'be', 'BB':'bb', 'BB-BE':'bb', 'HB':'borisd', 'HB-NI':'borisd',
    'HH':'borisd', 'HH-SH':'sh', 'HE':'he', 'HE-NI':'he', 'MV':'mv', 'NI':'borisd',
    'NRW':'nrw', 'NRW-NI':'nrw', 'NRW-RP':'nrw', 'RP':'borisd', 'SH':'sh', 'SL':'sl', 'SL-RP':'sl',
    'BW-BY':'bw', 'BY-BW':'by',   /* v1837 · konservativ auf das groessere Land */
    'SN':'borisd', 'ST':'borisd', 'TH':'borisd'
  };
  /* v1265 · Der Rückfall sperrte vier Länder, die längst frei sind.
     Hier stand `{sh:1, by:1, bw:1, sl:1}` — aus der Zeit, als für
     Schleswig-Holstein, Bayern, Baden-Württemberg und das Saarland keine
     Lizenz vorlag. Am 08.09.2026 gegen /boris/coverage gemessen: **11 von
     11 Ländern live, 0 eingeschränkt**, die vier tragen „Freigabe
     (Aktennotiz Junker Solution)", dazu zwei bundesweite BORIS-D-Quellen
     als catchAll.

     Der alte Rückfall griff nur, wenn die Coverage-Abfrage scheitert — und
     verweigerte dann in vier Bundesländern einen Abruf, der funktioniert
     hätte. Jetzt leer: im Zweifel probieren. Ein Fehlversuch kostet eine
     halbe Sekunde, ein zu Unrecht gesperrtes Land kostet den amtlichen
     Wert. */
  var _borisRestricted = null; /* Set der gesperrten Codes; null = noch nicht geladen */
  function _loadBorisCoverage() {
    if (_borisRestricted !== null) return Promise.resolve(_borisRestricted);
    var token = _token();
    return fetch(_apiBase() + '/marktbericht/boris/coverage', token ? { headers: { 'Authorization': 'Bearer ' + token } } : {})
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (antwort) {
        /* ── v1835 · DER LESER ERWARTETE EIN ARRAY ─────────────────────────
         *
         * Hier stand `if (Array.isArray(list))`. GEMESSEN am 04.10.2026
         * gibt `/marktbericht/boris/coverage` aber ein OBJEKT zurück:
         *
         *     { hinweis, zusammenfassung:{live,vorbereitet,manuell},
         *       laender:[ {code, name, restricted, …} ] }
         *
         * Der Zweig lief also immer ins `else`, und die Sperrliste blieb
         * leer. Das Ergebnis war zufällig richtig — gesperrt ist derzeit
         * nichts — aber aus dem falschen Grund: die App las die Antwort
         * nie. Würde morgen ein Land gesperrt, bliebe es unbemerkt.
         *
         *   > Ein Leser, der die Antwort nicht versteht und trotzdem das
         *   > Richtige tut, ist kein funktionierender Leser. Er ist eine
         *   > Wette, die bisher aufging.
         *
         * Beide Formen werden jetzt gelesen — ein blankes Array wie
         * früher und das heutige Objekt. */
        var liste = Array.isArray(antwort) ? antwort
                  : (antwort && Array.isArray(antwort.laender) ? antwort.laender : null);
        var set = {};
        if (liste) {
          liste.forEach(function (a) { if (a && a.restricted) set[a.code] = 1; });
        }
        /* Kein verwertbares Format = nichts sperren: im Zweifel probieren.
           Ein Fehlversuch kostet eine Sekunde, eine falsche Sperre einen
           Abruf, der funktioniert hätte (v1265). */
        _borisRestricted = set; return set;
      })
      .catch(function () { _borisRestricted = {}  /* v1265: siehe Kommentar bei _loadBorisCoverage */; return _borisRestricted; });
  }
  function borisAvailableForPlz(plz) {
    var bl = _plzToBundesland(plz);
    if (!bl) return false;
    var code = PLZ_TO_BORIS[bl] || 'borisd';
    /* solange coverage nicht geladen: optimistisch erlauben ausser bekannt gesperrt */
    var restricted = _borisRestricted || {}  /* v1265: siehe Kommentar bei _loadBorisCoverage */;
    return !restricted[code];
  }
  function _refreshBorisBtn() {
    var btn = _el('brw-boris-btn'); if (!btn) return;
    var plz = _val('plz');
    var ok = borisAvailableForPlz(plz);
    btn.disabled = !ok;
    /* ── v1835 · DER TOOLTIP NANNTE DEN FALSCHEN GRUND ─────────────────────
     *
     * Hier stand immer „Direkt-Abruf hier nicht verfügbar (Bayern,
     * Baden-Württemberg, Schleswig-Holstein, Saarland)". Diese vier Länder
     * sind seit v1265 NICHT mehr gesperrt — gemessen damals gegen
     * /boris/coverage: 11 von 11 Ländern live, 0 eingeschränkt. Der Text
     * blieb trotzdem stehen.
     *
     * Er war damit die falsche Fährte zum echten Fehler: wer ihn in
     * Nordrhein-Westfalen las, suchte nach einem Lizenzproblem, während
     * in Wahrheit nur das PLZ-Feld leer war.
     *
     *   > Eine Fehlermeldung, die den falschen Grund nennt, kostet mehr
     *   > Zeit als gar keine. Sie schickt die Suche in die Irre.
     *
     * Jetzt nennt sie den Grund, der wirklich zutrifft. */
    btn.title = ok
      ? 'Bodenrichtwert direkt abrufen, gratis (Open Data)' /* v785f-tooltip */
      : (!String(plz || '').trim()
          ? 'Bitte zuerst die Postleitzahl eintragen'
          : (!/^\d{5}$/.test(String(plz).trim())
              ? 'Die Postleitzahl muss fünfstellig sein'
              : 'Für diese Region ist der Direkt-Abruf gerade nicht freigegeben, BORIS-Portal nutzen'));
  }
  /* ═══ v1288 · Der reine Abruf, ohne DOM ══════════════════════════════
     Bis hierher steckte der BORIS-Abruf IN `fetchBoris()`: Adresse aus dem
     Formular lesen, Wert ins Formular schreiben, Knopf umbeschriften. Der
     Sprechlauf braucht denselben Abruf, hat aber kein Formular — dort steht
     die Adresse im Gespraech, und der Wert darf erst mit der
     Uebernahme-Tabelle ins Feld.

     Also getrennt: `borisHolen()` macht die zwei Aufrufe und gibt zurueck,
     was zurueckkam. `fetchBoris()` bleibt der Bedienweg am Knopf und nutzt
     denselben Abruf. EIN Weg zur Quelle, zwei Bedienungen — sonst haetten
     wir zwei Stellen, die sich beim naechsten Endpunkt-Wechsel
     auseinanderentwickeln. */
  async function borisHolen(adr) {
    adr = adr || {};
    var plz = String(adr.plz || '').trim();
    var ort = String(adr.ort || '').trim();
    var str = String(adr.str || '').trim();
    if (!borisAvailableForPlz(plz)) {
      return { ok: false, grund: 'nicht_verfuegbar',
               fehler: 'Direkt-Abruf hier nicht verfügbar, BORIS-Portal nutzen' };
    }
    var token = _token();
    if (!token) return { ok: false, grund: 'kein_token', fehler: 'Bitte einloggen' };
    /* ══ v1999 · OHNE STRASSE IST DAS DER ORTSKERN, UND DAS GEHOERT GESAGT

       Diese Zeile faellt bei fehlender Strasse still auf „PLZ Ort"
       zurueck, und die Geokodierung liefert dafuer den
       Ortsmittelpunkt. Der Wert kam bisher zurueck und sah aus wie
       jeder andere.

         > Das ist kein falscher Wert - es ist ein Wert ohne seine
         > Herkunft. In dieser Codebasis ist genau das der teure Fall.

       Marcel hat den Ortskern am 08.10.2026 ausdruecklich erlaubt -
       fuer die Marktpreisindikation. Was fehlte, war die Angabe. */
    var _ortskern = !str;
    /* v2374 · DIE HAUSNUMMER GEHOERT IN DIE ANFRAGE. Die geführte Eingabe gab nur Straße,
       PLZ und Ort mit. GEMESSEN am 19.10.2026: „Dambacher Straße, 90763 Fürth" geokodierte
       der Dienst nach „Fürth, 66564 Ottweiler" (Saarland, Konfidenz 0,5), und BORIS lieferte
       11 EUR/m² aus Zone 4310500 - mit Hausnummer traf er Fürth-Südstadt (Zone 522, 1.150). */
    var hnr = String(adr.hnr || '').trim();
    if (str && hnr && str.indexOf(hnr) < 0) str = str + ' ' + hnr;
    var addr = [str, (plz + ' ' + ort).trim()].filter(Boolean).join(', ');
    if (!addr) return { ok: false, grund: 'keine_adresse', fehler: 'Keine Adresse' };
    var g = await fetch(_apiBase() + '/marktbericht/geocode?address=' + encodeURIComponent(addr), {
      headers: { 'Authorization': 'Bearer ' + token }
    });
    var gd = await g.json().catch(function () { return null; });
    if (!g.ok || !gd || gd.lat == null || gd.lon == null) {
      return { ok: false, grund: 'geocode', fehler: 'Adresse nicht geokodierbar' };
    }
    /* v2374 · Ein Punkt mit ANDERER Postleitzahl ist nicht diese Adresse (siehe oben:
       Ottweiler statt Fürth). Lieber kein Wert als der eines anderen Landes. Ohne PLZ in
       der Antwort bleibt es beim alten Verhalten. */
    var _gp = gd.components && gd.components.postcode ? String(gd.components.postcode).trim() : '';
    if (_gp && /^\d{5}$/.test(plz) && _gp !== plz) {
      return { ok: false, grund: 'geocode', fehler: 'Adresse nicht eindeutig gefunden (PLZ ' + _gp + ' statt ' + plz + ')' };
    }
    /* ═══ v1388-WLAND · DAS LAND MITGEBEN ════════════════════════════════
       Marcels Befund: „wir haben eigentlich alle 16 Bundeslaender abgedeckt
       … vielleicht hast du den falschen genommen."

       GEMESSEN an Rinteln (Niedersachsen), lat 52.2057 / lon 9.0882: Die
       Registry waehlt ihren Adapter ueber RECHTECKE, und das NRW-Rechteck
       reicht bis maxLon 9.52 / maxLat 52.60 — es verschluckt einen breiten
       Streifen Niedersachsen entlang der Weser. BORIS-NRW wurde gefragt,
       lieferte (richtig) nichts, und weil es ein VERIFIZIERTER Landesdienst
       ist, brach die Kette dort ab: Catch-alls sind fuer verifizierte
       Laender ausgeschlossen („ein leeres NRW bleibt ein Befund").

       Fuer Niedersachsen gibt es aber gar keinen Landesdienst — es laeuft
       ueber BORIS-D, also ueber genau so einen Catch-all. Der haette
       80 EUR/m2 geliefert.

       Dieses Fenster kennt die PLZ und damit das Land. Die Registry
       braucht nur diese eine Angabe, um zu erkennen, dass der Punkt
       ausserhalb des beanspruchten Landes liegt. Der Marktbericht schickt
       das Feld NICHT und verhaelt sich unveraendert.

       MEHRDEUTIGE PLZ SAGEN NICHTS. `_plzToBundesland` kennt Mischcodes
       wie "NRW-NI" oder "HB-NI" — Postleitzahlen, die ueber eine
       Landesgrenze reichen. Dort das erste Kuerzel zu nehmen waere genau
       die Sorte Rateschluss, die diesen Fehler ueberhaupt erzeugt hat.
       Bei Mehrdeutigkeit wird KEIN Land mitgegeben; dann greift die alte
       Logik, und die ist immer noch besser als eine falsche Angabe. */
    var _land = _plzToBundesland(plz);
    var _landCode = (_land && String(_land).indexOf('-') < 0) ? String(_land) : '';
    if (_landCode === 'NRW') _landCode = 'NW';                  /* Registry-Schreibweise */
    var b = await fetch(_apiBase() + '/marktbericht/boris?lat=' + gd.lat + '&lon=' + gd.lon
                        + (_landCode ? '&land=' + encodeURIComponent(_landCode) : ''), {
      headers: { 'Authorization': 'Bearer ' + token }
    });
    var bd = await b.json().catch(function () { return null; });
    if (!b.ok || !bd) {
      return { ok: false, grund: 'boris', fehler: (bd && (bd.error || bd.message)) || ('Fehler ' + b.status) };
    }
    /* v2370 · Gebuehrenpflichtig ist KEIN fehlender Wert: die Zone ist da, der
       Ausschuss nennt den Wert nur gegen Gebuehr (z. B. Stadt Nuernberg). Marcel:
       „den Link dann dazu ausgeben … ist gebuehrenpflichtig und dann mit dem Link
       dahin" - damit der Nutzer direkt den Absprung findet. */
    if (bd.reason === 'wert_gebuehrenpflichtig') {
      var _blG = _plzToBundesland(plz);
      return { ok: false, grund: 'gebuehr', zone: bd.zone || null, stichtag: bd.stichtag || null,
               fehler: bd.note || 'Der Bodenrichtwert liegt vor, wird aber nur gegen Gebühr herausgegeben.',
               link: (_blG && BORIS_URLS[_blG] ? BORIS_URLS[_blG] : BORIS_FALLBACK).url };
    }
    /* v3165 · Bayern mit Schalter BORIS_BY_WERT=aus: der Wert LIEGT VOR, DealPilot übernimmt ihn nur nicht
       automatisch (Nutzungsbedingungen, Backlog N109). Zone, Stichtag und Nutzung kommen als Weg mit. */
    if (bd.reason === 'wert_selbst_eintragen' && !(bd.value_sqm > 0)) {
      return { ok: false, grund: 'selbst', zone: (bd.weg && bd.weg.zone) || null, stichtag: (bd.weg && bd.weg.stichtag) || null,
               fehler: bd.note || 'Bitte den Bodenrichtwert im Portal des Landes nachsehen und hier eintragen.',
               link: bd.portal_url || BORIS_FALLBACK.url };
    }
    /* v2592 · Ein Dienst, der NICHTS gesagt hat, ist kein „kein Wert".
       Bayern antwortete am 21.10.2026 mit HTTP 403 („aus sicherheits-
       technischen Gründen nicht verfügbar") - hier stand dann „Kein
       amtlicher Bodenrichtwert für diese Lage". Die Registry meldet den
       Ausfall seit v2592 ausdrücklich (dienst_ausfall). */
    if (!(bd.available && bd.value_sqm != null && bd.value_sqm > 0) && bd.dienst_ausfall) {
      return { ok: false, grund: 'ausfall',
               fehler: bd.note || 'Der Bodenrichtwert-Dienst ist derzeit nicht erreichbar, bitte den Wert selbst eintragen.',
               link: bd.portal_url || null };   /* v3208: Bayern bringt den BayernAtlas-Link auf das Objekt mit */
    }
    if (!(bd.available && bd.value_sqm != null && bd.value_sqm > 0)) {
      return { ok: false, grund: 'kein_wert', fehler: 'Kein amtlicher Bodenrichtwert für diese Lage',
               link: bd.portal_url || null };   /* v3208 */
    }
    /* v1838 · Die Nutzungsart reist mit. Sie kam schon immer in der
       Antwort und wurde hier weggeworfen — siehe `_nutzungPruefen`. */
    return { ok: true, wert: bd.value_sqm, stichtag: bd.stichtag || null,
             zone: bd.zone || null, quelle: bd.source || 'BORIS',
             nutzung: bd.nutzung || null,
             /* v1999: ohne Strasse kommt der Wert vom Ortsmittelpunkt */
             ortskern: _ortskern,
             roh: bd };
  }

  /* ═══ v1838 · PASST DIE ZONE ZUM OBJEKT? ═══════════════════════════════
   *
   * GEMESSEN am 04.10.2026 an Hauptstr. 51, 49477 Ibbenbüren: der Abruf
   * lieferte 45 €/m² mit `nutzung: "GE"` — eine Gewerbezone. Der Wert
   * ging ins Feld, die Nutzungsart wurde weggeworfen.
   *
   *   > Ein Bodenrichtwert ohne seine Nutzungsart ist eine Zahl ohne
   *   > ihren Gegenstand. 45 €/m² sind für Grünland richtig, für ein
   *   > Wohngrundstück ein Fehler — und man sieht es der Zahl nicht an.
   *
   * § 13 ImmoWertV: der Bodenrichtwert gilt für ein Grundstück mit den
   * dargelegten Merkmalen. Weicht das Objekt davon ab, ist er ohne
   * Anpassung nicht anwendbar.
   *
   * Hier wird deshalb nur GEWARNT, nicht verworfen: die Zuordnung kann
   * stimmen (ein Geschäftshaus IM Gewerbegebiet), und wer bewertet,
   * entscheidet selbst. Aber er soll es sehen.
   *
   * Die Kürzel sind die der BORIS-Länderdienste (BauNVO-Gebietstypen). */
  var NUTZUNG_TEXT = {
    W: 'Wohnbaufläche', WA: 'allgemeines Wohngebiet', WR: 'reines Wohngebiet',
    WB: 'besonderes Wohngebiet', WS: 'Kleinsiedlung',
    M: 'gemischte Baufläche', MI: 'Mischgebiet', MD: 'Dorfgebiet',
    MK: 'Kerngebiet', MU: 'urbanes Gebiet',
    G: 'gewerbliche Baufläche', GE: 'Gewerbegebiet', GI: 'Industriegebiet',
    SO: 'Sondergebiet', S: 'Sonderbaufläche',
    LF: 'Land- und Forstwirtschaft', L: 'landwirtschaftliche Fläche',
    F: 'Forstwirtschaft', EF: 'Erholungsfläche', GR: 'Grünfläche',
    A: 'Ackerland', GL: 'Grünland'
  };
  /* Welche Nutzung passt zu welcher Objektart. Leer = keine Aussage. */
  var NUTZUNG_WOHNEN = ['W', 'WA', 'WR', 'WB', 'WS', 'M', 'MI', 'MD', 'MK', 'MU'];
  var NUTZUNG_GEWERBE = ['G', 'GE', 'GI', 'MK', 'MU', 'MI', 'SO', 'S'];
  var NUTZUNG_UNBEBAUT = ['LF', 'L', 'F', 'A', 'GL', 'GR', 'EF'];

  function _nutzungPruefen(nutzung, objart) {
    var n = String(nutzung || '').trim().toUpperCase();
    if (!n) return null;
    /* v5840 · Testreihe B (Leipzig, 03.12.2026): der bundesweite Dienst BORIS-D liefert die Nutzung als ZAHL („1100“), nicht als
       Kürzel. Die Zahl stand roh im Hinweis („Diese Zone gilt für 1100, das Objekt ist als Wohnen erfasst“), und weil keine
       Zahl in NUTZUNG_WOHNEN steht, warnte jede BORIS-D-Zone bei einem Wohnobjekt. Eine Schlüsseltabelle liegt hier nicht
       belegt vor, deshalb keine Deutung und keine Warnung, nur der Schlüssel. */
    if (/^\d+$/.test(n)) return { text: 'Nutzungsschlüssel ' + n, warnung: null };
    /* v5890 · Testreihe B Rest (Berlin-Rudow, 03.12.2026): BORIS-Berlin liefert Kürzel UND Klartext in einem Feld,
       „W - WOHNGEBIET“. Das ganze Feld stand in keiner Liste, also warnte ein Wohnobjekt in einer Wohnzone:
       „Diese Zone gilt für W - WOHNGEBIET, das Objekt ist als Wohnen erfasst, bitte prüfen“. Geprüft wird das Kürzel vor
       dem Bindestrich, gezeigt der Text des Dienstes. */
    var _kt = n.match(/^([A-Z]{1,3})\s*[-–]\s*(.+)$/);
    var textDienst = null;
    if (_kt) { textDienst = String(nutzung).trim().replace(/^[A-Za-z]{1,3}\s*[-–]\s*/, ''); n = _kt[1]; }
    var text = textDienst ? textDienst.charAt(0) + textDienst.slice(1).toLowerCase() : (NUTZUNG_TEXT[n] || n);
    var art = String(objart || '').trim().toLowerCase();
    /* Eine Zone für unbebaute Flächen passt zu keinem bebauten Objekt. */
    if (NUTZUNG_UNBEBAUT.indexOf(n) >= 0) {
      return { text: text, warnung: 'Diese Zone gilt für ' + text
        + ' — für ein bebautes Grundstück ist der Wert ohne Anpassung nicht anwendbar (§ 13 ImmoWertV).' };
    }
    if (!art) return { text: text, warnung: null };
    var istGewerbe = (art.indexOf('gesch') >= 0 || art.indexOf('gewerbe') >= 0);
    var passt = istGewerbe
      ? NUTZUNG_GEWERBE.indexOf(n) >= 0
      : NUTZUNG_WOHNEN.indexOf(n) >= 0;
    if (passt) return { text: text, warnung: null };
    return { text: text, warnung: 'Diese Zone gilt für ' + text
      + ', das Objekt ist als ' + (istGewerbe ? 'Gewerbe' : 'Wohnen')
      + ' erfasst, bitte prüfen, ob der Wert passt.' };
  }

  async function fetchBoris() {
    var btn = _el('brw-boris-btn');
    /* ── v1836 · DIE HAUSNUMMER FEHLTE ───────────────────────────────────
     *
     * Hier stand `var str = _val('str')` — nur der Straßenname, ohne
     * `hnr`. Der Abruf geokodierte damit DIE STRASSE statt DES HAUSES.
     *
     * GEMESSEN am 04.10.2026 an Bismarckstr. 27, 32756 Detmold:
     *
     *     ohne Hausnummer   Zone 2160145   900 €/m²
     *     mit Hausnummer    Zone 2160138   700 €/m²
     *
     * 28 Prozent Unterschied, und niemand hätte es bemerkt: beide Werte
     * sind plausibel, beide kommen mit Stichtag und Zonennummer, beide
     * tragen „BORIS-NRW" als Quelle.
     *
     *   > Eine Straße ist kein Ort. Sie läuft durch mehrere
     *   > Bodenrichtwertzonen, und welche der Abruf trifft, entscheidet
     *   > dann der Zufall des Geocoders.
     *
     * Das wirkt auf Bodenwert, Sachwert, Kaufpreisaufteilung und die
     * AfA-Bemessungsgrundlage — überall dort, wo der Bodenrichtwert
     * eingeht.
     *
     * Die Hausnummer ist nicht Pflicht: fehlt sie, bleibt es beim alten
     * Verhalten, und das ist immer noch besser als kein Wert. */
    var plz = _val('plz'), ort = _val('ort');
    var str = [_val('str'), _val('hnr')].filter(Boolean).join(' ');
    if (btn) { btn.disabled = true; btn.innerHTML = '<span class="btn-brw-icon"><svg class="h-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></span> Abruf …'; }
    _setStatus('Bodenrichtwert wird abgerufen …', '');
    try {
      var r = await borisHolen({ plz: plz, ort: ort, str: str });
      if (!r.ok && r.grund === 'selbst') {   /* v3165 */
        var st3 = _el('brw-ai-status');
        if (st3) {
          st3.className = 'brw-ai-status';
          st3.innerHTML = 'ⓘ ' + _escHtml(r.fehler) + ' '
            + '<a href="' + _escHtml(r.link) + '" target="_blank" rel="noopener">Im BayernAtlas auf dem Objekt öffnen →</a> (Marker auf dem Objekt, Wert in der Zone ablesen und oben eintragen)';
        }
        if (r.stichtag) { var _stE = _el('brw_stichtag'); if (_stE && !_stE.value && /^d{4}-d{2}-d{2}/.test(String(r.stichtag))) { _stE.value = String(r.stichtag).slice(0, 10); } }
        if (typeof toast === 'function') toast('Bodenrichtwert bitte aus dem Portal eintragen, Zone und Stichtag stehen unter dem Feld');
        return;
      }
      if (!r.ok && r.grund === 'gebuehr') {
        /* v2370 · Hinweis unter dem Feld MIT Link zum Portal, nicht als Fehler. */
        var st = _el('brw-ai-status');
        if (st) {
          st.className = 'brw-ai-status';
          st.innerHTML = 'ⓘ Gebührenpflichtig: ' + _escHtml(r.fehler) + ' '
            + '<a href="' + _escHtml(r.link) + '" target="_blank" rel="noopener">Bodenrichtwert dort abrufen →</a>'
            + ' — danach den Wert hier eintragen.';
        }
        if (typeof toast === 'function') toast('Bodenrichtwert in diesem Land nur gegen Gebühr, Link unter dem Feld');
        return;
      }
      /* v3208 · Ausfall oder kein Wert MIT Weg (Bayern: BayernAtlas auf dem Objekt) -
         Hinweis mit Link unter dem Feld statt roter Fehlermeldung ohne Absprung. */
      if (!r.ok && r.link && (r.grund === 'ausfall' || r.grund === 'kein_wert')) {
        var st4 = _el('brw-ai-status');
        if (st4) {
          st4.className = 'brw-ai-status';
          st4.innerHTML = 'ⓘ ' + _escHtml(r.fehler) + ' '
            + '<a href="' + _escHtml(r.link) + '" target="_blank" rel="noopener">Im BayernAtlas auf dem Objekt öffnen →</a> (Wert in der Zone ablesen und oben eintragen)';
        }
        if (typeof toast === 'function') toast('Kein Bodenrichtwert abrufbar, Link zum Portal unter dem Feld');
        return;
      }
      if (!r.ok) {
        var msg = (r.grund === 'nicht_verfuegbar' || r.grund === 'kein_wert')
          ? '⚠ ' + r.fehler + (r.grund === 'kein_wert' ? ' — bitte Portal prüfen' : '')
          : '⚠ ' + r.fehler;
        _setStatus(msg, 'err');
        if (typeof toast === 'function') toast(msg);
        return;
      }
      var brwEl = _el('brw');
      if (brwEl) { brwEl.value = String(r.wert).replace('.', ','); brwEl.dispatchEvent(new Event('input', { bubbles: true })); }
      var extra = [];
      if (r.stichtag) extra.push('Stichtag ' + String(r.stichtag).replace(/^(\d{4})-(\d{2})-(\d{2})$/, '$3.$2.$1')   /* v2302: deutsches Datum statt ISO (Prüflauf Modul 24) */
        + (r.roh && r.roh.stichtag_veraltet ? ' (älter als ein Jahr, neueren Wert beim Gutachterausschuss prüfen)' : ''));   /* v2592 */
      if (r.zone) extra.push('Zone ' + r.zone);
      /* v1838 · Die Nutzungsart gehört neben den Wert, nicht in die
         Antwort des Servers und von dort in den Papierkorb. */
      var _nutz = _nutzungPruefen(r.nutzung, _val('objart'));
      if (_nutz) extra.push(_nutz.text);
      if (r.quelle) extra.push(r.quelle);
      /* v1838 · Passt die Zone nicht zum Objekt, steht die Warnung VOR
         dem Haken - und sie wird gelb, nicht gruen. Ein Wert mit
         Vorbehalt darf nicht aussehen wie einer ohne. */
      if (_nutz && _nutz.warnung) {
        _setStatus('⚠ Bodenrichtwert: ' + r.wert + ' €/m²'
          + (extra.length ? ' (' + extra.join(' · ') + ')' : '')
          + ' — ' + _nutz.warnung, 'err');
        if (typeof toast === 'function') toast('⚠ ' + _nutz.warnung);
      } else {
        _setStatus('✓ Bodenrichtwert: ' + r.wert + ' €/m²' + (extra.length ? ' (' + extra.join(' · ') + ')' : ''), 'ok');
        if (typeof toast === 'function') toast('✓ Bodenrichtwert: ' + r.wert + ' €/m²');
      }
    } catch (err) {
      _setStatus('⚠ ' + (err.message || 'BORIS-Fehler'), 'err');
      if (typeof toast === 'function') toast('⚠ ' + (err.message || 'BORIS-Fehler'));
    } finally {
      if (btn) { btn.innerHTML = '<span class="btn-brw-icon"><svg class="h-icon" width="16" height="16"><use href="#i-pin"/></svg></span> Bodenrichtwert abrufen'; _refreshBorisBtn(); }
    }
  }
  (function _wireBoris(){
    function go(){ try { _loadBorisCoverage().then(function(){ _refreshBorisBtn(); }); var p = _el('plz'); if (p && !p._borisWired) { p._borisWired = 1; p.addEventListener('input', _refreshBorisBtn); } } catch (e) {} }

    /* ── v1835 · DER KNOPF WAR BEI JEDEM OBJEKT GRAU ───────────────────────
     *
     * Marcel am 04.10.2026: „bei allen Objekten ist Boris ausgegraut im Tab
     * Objekt. Da steht direkt Abruf hier nicht verfügbar, obwohl wir ja
     * alles schon integriert haben."
     *
     * GEMESSEN an Hermannstraße 9, 32609 Hüllhorst (Nordrhein-Westfalen):
     *
     *     Knopf disabled, Tooltip „Bayern, Baden-Württemberg, …"
     *     nach `refreshBorisBtn()` von Hand  ->  aktiv
     *     mit leerem PLZ-Feld               ->  disabled
     *
     * Die Auswertung lief also genau einmal, beim Laden der Seite — und da
     * war das PLZ-Feld leer. `borisAvailableForPlz('')` gibt false, der
     * Knopf ging aus und blieb aus. Nachgezogen wurde nur bei `input`,
     * und das feuert beim TIPPEN.
     *
     *   > Ein input-Listener hört den Nutzer, nicht das Programm. Wer ein
     *   > Feld per Code füllt, muss selbst Bescheid sagen.
     *
     * `loadData()` setzt die Felder per `e.value = …`, und das löst kein
     * Ereignis aus. Das Ereignis, auf das es ankommt, gibt es aber schon:
     * `dp:object-ready` feuert seit v1814 bei jedem Objektwechsel
     * (storage.js:206). Es musste nur jemand zuhören. */
    window.addEventListener('dp:object-ready', function () {
      try { _loadBorisCoverage().then(function () { _refreshBorisBtn(); }); } catch (e) {}
    });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else setTimeout(go, 300);
  })();

  /* ═══ v1263 · Der Bodenrichtwert holt sich selbst ═══════════════════════
     Marcels Auftrag vom 08.09.2026: „kann man das auch so machen, dass wenn
     die Objektadresse eingegeben wurde, automatisch der Bodenrichtwert
     eingetragen wird? Wenn die Adresse geändert wird, dann wird er halt
     wieder abgerufen oder mit Button neben dem Eingabefeld."

     Den KNOPF gab es schon (#brw-ai-btn, direkt neben dem Feld) — was
     fehlte, war das Von-selbst.

     DREI REGELN, und jede hat einen Grund:

     1. NUR wenn das Feld LEER ist. Ein eingetragener Bodenrichtwert ist
        oft von BORIS abgeschrieben oder aus einem Gutachten — der ist mehr
        wert als jede Schätzung und wird nie überschrieben.

     2. NUR EINMAL je Adresse. Der Abruf ist ein KI-Aufruf. Ohne Merker
        würde jede Änderung an PLZ, Ort oder Straße einen neuen auslösen —
        beim Tippen von „32052" wären das fünf.

     3. Bei GEÄNDERTER Adresse und gefülltem Feld wird NICHT nachgeladen,
        sondern der Knopf markiert. Sonst überschreibt ein Tippfehler in der
        Hausnummer stillschweigend einen geprüften Wert. Der Nutzer sieht,
        dass etwas nachzuholen ist, und entscheidet.

     Ausgelöst wird verzögert (1,2 s nach der letzten Eingabe), damit
     zwischen zwei Tastenanschlägen nichts losläuft. */
  var _brwAuto = { letzteAdresse: '', timer: null, laeuft: false };

  function _adresseJetzt() {
    var plz = _val('plz'), ort = _val('ort'), str = _val('str');
    if (!plz || !ort) return '';               /* unvollständig — nichts tun */
    if (String(plz).length < 5) return '';     /* halb getippte PLZ ist keine */
    return (plz + '|' + ort + '|' + str).toLowerCase();
  }

  function _brwLeer() {
    var el = _el('brw');
    return !el || String(el.value || '').trim() === '';
  }

  function _knopfMarkieren(an) {
    /* v3030: markiert den amtlichen Abruf, nicht mehr die (entfernte) Schätzung */
    var btn = document.getElementById('brw-boris-btn');
    if (!btn) return;
    btn.classList.toggle('brw-veraltet', !!an);
    btn.title = an
      ? 'Die Adresse hat sich geändert, Bodenrichtwert neu abrufen'
      : 'Bodenrichtwert direkt abrufen, gratis (Open Data)';
  }

  function _brwAutoPruefen() {
    try {
      var adr = _adresseJetzt();
      if (!adr) return;
      if (adr === _brwAuto.letzteAdresse) return;

      if (!_brwLeer()) {
        /* Feld gefüllt: nur markieren, sobald die Adresse wirklich eine
           andere ist als die, zu der der Wert gehört. Beim ERSTEN Erkennen
           einer Adresse (letzteAdresse noch leer) wäre das ein Fehlalarm —
           dann stammt der Wert ja aus dem geladenen Objekt. */
        if (_brwAuto.letzteAdresse) _knopfMarkieren(true);
        _brwAuto.letzteAdresse = adr;
        return;
      }

      if (_brwAuto.laeuft) return;
      _brwAuto.letzteAdresse = adr;
      _brwAuto.laeuft = true;
      _knopfMarkieren(false);

      /* ═══ v1265 · AMTLICH ZUERST, Schätzung nur als Rückfall ════════════
         Marcels Hinweis: „der Bodenrichtwert-Button sollte die
         Bodenrichtwert-Funktion aufrufen, so wie wir sie im Marktbericht
         verwenden. Dort haben wir ja mittlerweile alle Bundesländer."

         Er hat recht, und der Unterschied ist groß. Am 08.09.2026 an
         denselben Adressen gemessen:

           Hüllhorst, Hermannstr. 9   BORIS  90 €/m², Stichtag 01.01.2026,
                                             Zone 167, 0,5 s
                                      KI     50–65 €/m², Konfidenz niedrig
           Herford, Sachsenstr. 16    BORIS 190 €/m², Zone 99173, 0,4 s
                                      KI     nichts gefunden

         Die 90 €/m² sind genau der Wert, mit dem das Testobjekt Hüllhorst
         in CLAUDE.md rechnet. BORIS ist also nicht nur genauer, sondern
         die Quelle, gegen die ohnehin geprüft wird — mit Stichtag und
         Bodenrichtwertzone, beides gutachterlich zitierfähig. Dazu ist der
         Abruf schneller und kostet nichts, während die KI-Schätzung einen
         Aufruf verbraucht.

         Reihenfolge deshalb: BORIS. Nur wenn dort kein Wert liegt — es
         gibt Lagen ohne Zone, München-Marienplatz etwa —, kommt die
         Schätzung. Beide Knöpfe bleiben von Hand bedienbar. */
      Promise.resolve(fetchBoris())
        .catch(function () {})
        /* v3030: kein KI-Rückfall mehr - leer bleibt leer, der Portal-Knopf führt weiter. */
        .then(function () { _brwAuto.laeuft = false; });
    } catch (e) { _brwAuto.laeuft = false; }
  }

  function _brwAutoAnstossen() {
    if (_brwAuto.timer) clearTimeout(_brwAuto.timer);
    _brwAuto.timer = setTimeout(_brwAutoPruefen, 1200);
  }

  (function _wireBrwAuto() {
    function go() {
      try {
        ['plz', 'ort', 'str', 'hnr'].forEach(function (id) {
          var e = _el(id);
          if (e && !e._brwAutoWired) {
            e._brwAutoWired = 1;
            e.addEventListener('input', _brwAutoAnstossen);
            e.addEventListener('change', _brwAutoAnstossen);
          }
        });
        /* Ein Objektwechsel füllt die Felder ohne input-Event. Den Merker
           dabei zurücksetzen, sonst hielte die Automatik die Adresse des
           VORIGEN Objekts für die aktuelle und bliebe stumm. */
        if (!window._brwAutoObjWired) {
          window._brwAutoObjWired = 1;
          /* v1263: `dp:object-ready` auf WINDOW — gemessen in storage.js:115.
             Ein `dp:obj-loaded` auf document gibt es nicht; inventar-sync.js
             hört auf ein drittes, ebenfalls nirgends gefeuertes
             `dp:object-loaded`. Namen raten kostet hier nichts sichtbar:
             der Listener schweigt einfach für immer. */
          window.addEventListener('dp:object-ready', function () {
            setTimeout(function () {
              _brwAuto.letzteAdresse = _adresseJetzt();
              _knopfMarkieren(false);
            }, 300);   /* die Felder werden nach dem Event befüllt */
          });
        }
      } catch (e) {}
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go);
    else go();
  })();

  window.DealPilotBrw = {
    openBoris: openBoris,
    portalBeschriften: portalBeschriften,
    fetchBoris: fetchBoris,
    borisHolen: borisHolen,          /* v1288: der reine Abruf, ohne DOM */
    verfuegbarFuerPlz: borisAvailableForPlz,
    refreshBorisBtn: _refreshBorisBtn,
    autoPruefen: _brwAutoPruefen,   /* v1263: Prüfhaken, damit die Automatik messbar ist */
    renderResult: _renderResult,
    clearResult: _clearResult,
    _debug: { plzToBundesland: _plzToBundesland, BORIS_URLS: BORIS_URLS }
  };
})();
