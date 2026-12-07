'use strict';
/* ═══════════════════════════════════════════════════════════════════════
   marktwert-abschlag.js · v2237 — Abschlag auf Angebotspreise

   Marcel 14.10.2026: „Die Abschläge kann man im Set angeben unter
   Einstellungen, und wir recherchieren immer den aktuellen Durchschnitt.
   Dann können wir unsere Bewertung auch anpassen und das mit in die
   Bewertung reinnehmen."

   - Der SATZ steht im Investmentprofil (`angebot_abschlag_pct`), vorbelegt
     mit dem recherchierten Marktdurchschnitt aus `DealPilotConfig.
     angebotAbschlagMarkt` (Quelle, Stand, Link). Wer nichts einstellt,
     rechnet mit dem Durchschnitt; wer einen eigenen Wert setzt, mit seinem.
   - `anwenden(card)` mindert die Marktwert-Spanne einer DealPilot-
     Marktbewertungskarte (mapCard in dealpilot-mb.js UND dealpilot-mb-qc.js)
     und merkt sich die Angebotswerte in `card.abschlag.roh`. Die MIETE
     bleibt: die Recherche gilt für Kaufpreise.
   - `hinweis()` hängt unter die DealPilot-Karte eine Zeile mit Satz und
     Quelle (avm-section.js ist „nicht anfassen" - Aufsatz wie avsec-spanne).
   Läuft in der Haupt-App und im Quick-Check-iframe (Profil dann aus dem
   Elternfenster).
   ═══════════════════════════════════════════════════════════════════════ */
(function (global) {
  if (global.DealPilotAbschlag) return;

  function eltern() { try { return global.parent && global.parent !== global ? global.parent : null; } catch (e) { return null; } }
  function cfg() { var w = eltern(); return global.DealPilotConfig || (w && w.DealPilotConfig) || null; }
  function profil() { var w = eltern(); return global.DealPilotInvestmentProfile || (w && w.DealPilotInvestmentProfile) || null; }

  /* v3021 · Der Marktdurchschnitt kommt aus EINER Quelle - dem Marktbericht-Backend
     (lib/angebot_abschlag.js: Recherche, ab dem 15.01. der DealPilot-Marktdurchschnitt
     aus Ortsmessungen). Bis v3020 stand hier und in config.js eine eigene 5,8. Ohne
     Antwort gibt es KEINE Zahl: dann zieht die Karte nur ab, was der Bericht selbst
     abgezogen hat (angebot_abschlag kommt im Ergebnis mit). */
  var _laedt = false;
  function laden() {
    if (_laedt) return;
    var A = global.Auth;
    if (!A || typeof A.apiCall !== 'function') return;   /* QC-iframe: liest den Wert der Eltern-App */
    _laedt = true;
    A.apiCall('/marktbericht/jahreswerte/angebotsabschlag', { method: 'GET' }).then(function (r) {
      if (r && isFinite(Number(r.pct))) {
        var c = global.DealPilotConfig;
        if (c) c.angebotAbschlagMarkt = { pct: Number(r.pct), stand: r.stand || null, segmente: r.segmente || null };
      } else { _laedt = false; }
    }).catch(function () { _laedt = false; });
  }
  /** Marktdurchschnitt { pct, stand, segmente } oder null (noch nicht geladen) */
  function markt() { var c = cfg(); var m = c && c.angebotAbschlagMarkt; if (!m) laden(); return m || null; }

  /** gültiger Satz in Prozent - eigener Wert, sonst Marktdurchschnitt, sonst null */
  function satz() {
    var P = profil(), v = null;
    try { v = P && P.get ? P.get('angebot_abschlag_pct') : null; } catch (e) {}
    var n = (v == null || v === '') ? NaN : Number(String(v).replace(',', '.'));
    if (isFinite(n) && n >= 0 && n < 50) return n;
    var m = markt();
    return m && isFinite(Number(m.pct)) ? Number(m.pct) : null;
  }
  /** woher der Satz kommt - für Hinweise und den Urteilstext.
      v2237d · Marcel: „bitte auch keine Quelle wie ImmobilienScout angeben" -
      nach außen steht nur, OB es der Marktdurchschnitt oder dein Wert ist;
      Quelle, Stand und Link bleiben intern in config.js. */
  function quelle() {
    return eigen() == null ? 'aktueller Marktdurchschnitt' : 'dein Wert aus den Einstellungen';   /* v3021: nicht mehr am Zahlenvergleich */
  }

  /* v2490 · der EIGENE Satz aus den Einstellungen, sonst null - EINE Stelle fuer
     beide Abrufe (Reiter Objekt: dealpilot-mb.js, Quick-Check-iframe:
     dealpilot-mb-qc.js). Bis v2489 schickte nur der Reiter Objekt ihn mit;
     der Quick-Check rechnete trotz eigenem Wert mit dem oertlichen Satz oder
     dem Marktdurchschnitt. */
  function eigen() {
    var P = profil(), v = null;
    try { v = P && P.get ? P.get('angebot_abschlag_pct') : null; } catch (e) {}
    var n = (v == null || v === '') ? NaN : Number(String(v).replace(',', '.'));
    return (isFinite(n) && n >= 0 && n < 50) ? n : null;
  }
  /* v3043 · Obergrenze des ÖRTLICH gemessenen Abschlags (Investmentprofil, Marcel 29.10.2026:
     „Checkbox mit Deckelung, Standard auf 10 %"). 0 = keine Deckelung. Gilt nicht für den
     eigenen Satz (eigen()) - der ist ohnehin deine Angabe. */
  function deckel() {
    var P = profil(), an = null, v = null;
    try { an = P && P.get ? P.get('abschlag_deckeln') : null; v = P && P.get ? P.get('abschlag_deckel_pct') : null; } catch (e) {}
    if (an === false) return 0;
    var n = (v == null || v === '') ? NaN : Number(String(v).replace(',', '.'));
    return (isFinite(n) && n > 0 && n < 50) ? n : 10;
  }
  /* v2490 · Herkunft eines Kartensatzes in Kundensprache (card.abschlag.quelle
     kommt aus mapCard: 'dein Wert' | 'oertliche Kauffaelle' | 'Marktdurchschnitt').
     Nach aussen keine Datenquelle - nur, WOHER der Satz stammt. */
  function herkunftText(a) {
    var q = String((a && a.quelle) || '');
    if (/dein/i.test(q)) return 'dein Wert aus den Einstellungen';
    if (/rtlich/i.test(q)) return 'örtlich gemessen an den Kauffällen des Gutachterausschusses';
    return 'aktueller Marktdurchschnitt';
  }

  /* mb-altabschlag (07.12.2026) · ALTBERICHT OHNE ABSCHLAG. Seit v2367 (18.10.2026) fuehrt
     jeder Bericht mit Marktwert market_value.angebot_abschlag (auch 0 %, v2490). Fehlt er,
     stammt der Bericht aus der Zeit davor: der Wert ist das Angebotsniveau, und WELCHER Teil
     davon aus Angebotspreisen kam, rechnete das alte Modell anders (Mehrflaeche mit
     Marktfaktor 0,4 statt Umrechnungskoeffizient, kein oertlicher Satz, kein Deckel).
     Bis hierher zog die Karte dann den HEUTIGEN Satz ueber den GANZEN Wert ab, auch ueber
     Stellplatz und Mehrflaeche - eine Zahl, die kein Bericht je gerechnet hat. Jetzt: kein
     Abschlag, die Karte zeigt den Wert des Berichts und sagt, dass er ohne Abschlag steht
     (Verlauf, Zielbild und Wertanker fuehren ihn schon als „ohne Abschlag“).
     Gemessen Prod 07.12.2026: 19 von 94 Berichten mit Marktwert, juengster 13.10.2026. */
  function altbericht(mv) {
    return !!(mv && typeof mv === 'object' && mv.estimated != null && isFinite(Number(mv.estimated)) && !mv.angebot_abschlag);
  }

  /* card = gemappte Karte; mv = market_value des Berichts (mapCard). Ohne mv (Mitschnitte
     der Messe-Drehbuecher, die schon gemappte Karten tragen) bleibt der alte Weg. */
  function anwenden(card, mv) {
    if (!card || !card.mw || card.abschlag || card.abschlag_fehlt) return card;
    if (mv !== undefined && altbericht(mv)) { card.abschlag_fehlt = { grund: 'bericht_vor_v2367' }; return card; }
    var s = satz();
    if (s == null) return card;   /* v3021 · kein Satz bekannt - nichts erfinden */
    var f = 1 - s / 100;
    var roh = { low: card.mw.low, med: card.mw.med, high: card.mw.high };
    ['low', 'med', 'high'].forEach(function (k) { if (card.mw[k] != null && isFinite(card.mw[k])) card.mw[k] = Math.round(card.mw[k] * f / 1000) * 1000; });   /* auf volle 1.000 € - eine Schätzung ist nicht eurogenau */
    if (card.area && card.mw.med) card.mw.sqm = Math.round(card.mw.med / card.area).toLocaleString('de-DE') + ' €/m²';
    card.abschlag = { pct: s, roh: roh, quelle: quelle() };
    return card;
  }

  /* ── Hinweis unter der DealPilot-Karte ── */
  function hinweisSetzen() {
    var host = document.getElementById('avsec'); if (!host) return;
    var karte = host.querySelector('.mc.dp'); if (!karte) return;
    var st = null; try { var el = document.getElementById('_mb_state'); st = el && el.value ? JSON.parse(el.value) : null; } catch (e) {}
    var c = st && st.card, a = c && c.abschlag;
    var alt = karte.querySelector('.dp-abschlag');
    /* mb-altabschlag · Altbericht: kein Satz, aber der Hinweis, dass der Wert ohne Abschlag steht */
    /* Haupt-App: auch eine GESPEICHERTE Karte mit Wert ohne Abschlag (restore() in dealpilot-mb.js
       markiert sie nur im Speicher, #_mb_state bleibt unveraendert). Im Quick-Check-iframe nur mit
       Vermerk - dort legen die Messe-Drehbuecher Karten ohne Abruf ab. */
    if (!a && c && (c.abschlag_fehlt || (c.mw && c.mw.med != null && !eltern()))) { zeile(karte, alt, altText(c)); return; }
    if (!a || !(Number(a.pct) > 0)) { if (alt) alt.remove(); return; }
    /* v2490 · mit Herkunft - Marcel sah 15,9 % im Reiter Objekt (Bielefeld, oertlich
       gemessen) und 5,8 % im Quick-Check (Marktdurchschnitt) und konnte den
       Unterschied nirgends ablesen. */
    /* v2672 · Marcel 21.10.2026: Herkunft lesbarer - beim oertlichen Satz der
       Ausschuss mit Jahrgang (card.abschlag.kurz aus angebot_abschlag.kurz), und
       der Abschlag in einer eigenen Zeile der Fusszeile (gleiche Schrift), statt
       hinter dem Rechtshinweis. Alte Abrufe ohne kurz: nur „örtlich gemessen". */
    var oertl = /rtlich/i.test(String(a.quelle || ''));
    var txt = 'inkl. ' + String(a.pct).replace('.', ',') + ' % Abschlag auf Angebotspreise · '
      + (oertl ? 'örtlich gemessen' + (a.kurz ? ' (' + a.kurz + ')' : '') : herkunftText(a));
    zeile(karte, alt, txt);
  }
  /* mb-altabschlag · Kundentext ohne Gedankenstrich und Semikolon */
  function altText(c) {
    return 'ohne Abschlag auf Angebotspreise gerechnet · Bericht' + (c && c.bericht_datum ? ' vom ' + c.bericht_datum : '')
      + ' aus der Zeit vor dem Angebotsabschlag, bitte neu abrufen';
  }
  function zeile(karte, alt, txt) {
    if (alt && alt.textContent === txt) return;
    /* v2237d · Marcel: „Formatierung passt nicht". Der Hinweis hängt jetzt an
       der vorhandenen Fußzeile der Karte (.legal, „Marktpreisindikation — kein
       Gutachten …") und erbt deren Schrift - keine eigene Zeile mit eigenem Stil. */
    if (!alt) {
      var legal = karte.querySelector('.legal'); if (!legal) return;
      alt = document.createElement('span'); alt.className = 'dp-abschlag'; legal.appendChild(alt);
      alt.style.display = 'block';   /* v2672 · eigene Zeile, Schrift erbt von .legal */
      /* v2672a · gemessen: eine Sammelregel in layout-varianten.css setzt Spans
         mit !important auf die Body-Schrift (Inter) - die Zeile stand anders
         als der Rechtshinweis darueber (JetBrains Mono). Inline !important erbt. */
      alt.style.setProperty('font-family', 'inherit', 'important');
    }
    alt.textContent = txt;
  }
  if (typeof MutationObserver === 'function') {
    var _t = null;
    new MutationObserver(function () { if (_t) return; _t = setTimeout(function () { _t = null; hinweisSetzen(); }, 120); })
      .observe(document.documentElement, { childList: true, subtree: true });
  }

  global.DealPilotAbschlag = { satz: satz, markt: markt, quelle: quelle, anwenden: anwenden, altbericht: altbericht, altText: altText /* mb-altabschlag */, eigen: eigen, deckel: deckel /* v3043 */, herkunftText: herkunftText, laden: laden };
  /* v3021 · frueh laden (Profil-Hinweis „leer = Ø Markt x %") und nach der Anmeldung erneut */
  try { laden(); global.addEventListener('dp:plan-ready', function () { laden(); }); } catch (e) {}
})(window);
