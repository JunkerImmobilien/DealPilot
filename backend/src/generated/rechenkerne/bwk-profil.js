/* bwk-profil.js - v2184
 * ═════════════════════════════════════════════════════════════════════
 * BEWIRTSCHAFTUNG JE OBJEKTART.
 *
 * Marcel am 13.10.2026: „Koennen wir die Bewirtschaftung auch Standardwerte
 * anbieten? Das aendert sich ja je nach Objekt und Typ des Hauses. Kann man
 * eventuell auch einfach eine Prozentzahl fuer das Hausgeld angeben und es
 * teilt sich automatisch auf? ... in den Einstellungen anpassbar?"
 * Nach der Demo (v2183): „ja das kannst du so umsetzen alles".
 *
 * Bis hierher galt fuer JEDES Objekt dasselbe Profil (umlagefaehig 17 %,
 * nicht umlagefaehig 16 % der NKM), gespeichert nur im Browser.
 *
 * ── DIE WERTE ───────────────────────────────────────────────────────
 * Haeuser: ImmoWertV 2021, Anlage 3 - dieselben Basiswerte wie im
 * Marktbericht (marktbericht/backend/src/lib/immowertv.js, BWK_TABELLE):
 * Verwaltung 230 EUR je Wohnung bzw. Wohngebaeude, 30 EUR je Stellplatz,
 * Instandhaltung 9,00 EUR/m2 Wohnflaeche und 68 EUR je Stellplatz.
 * Die Betraege werden mit dem Verbraucherpreisindex fortgeschrieben; der
 * FAKTOR ist eine Einstellung.
 * v2185 · Recherchiert am 13.10.2026: fuer Stichtage ab 01.01.2026 nennen
 * zwei Fachquellen uebereinstimmend 367 EUR Verwaltung je Wohnung/EFH,
 * 439 EUR je ETW, 48 EUR je Garage, 14,40 EUR/m2 Instandhaltung
 * (immobilien-wertermittlung.de, abels-immobilienbewertung.com; ein
 * amtliches Schreiben wurde nicht gefunden). Gegen die Basiswerte hier ist
 * das jedes Mal Faktor 1,596-1,600 -> 1,60. Vorher stand 1,30 (Stand 2021).
 * Jaehrlich zum 1. Januar neu eintragen.
 * ETW: Hausgeld je m2 und Monat, automatisch aufgeteilt (30 % nicht
 * umlagefaehig - Marcels Abnahme der Demo), dazu eine eigene Ruecklage
 * fuer das Sondereigentum.
 * Startwerte ohne Unterlagen (Hausgeld 4,00, Betriebskosten 2,20/2,50
 * EUR/m2) sind Annahmen - die echte Zahl aus Wirtschaftsplan oder
 * Abrechnung geht immer vor, und von Hand Eingetragenes wird nie
 * ueberschrieben.
 *
 * ── WOHIN DIE ZAHLEN GEHEN (Reiter Bewirtschaftung, Detailmodus) ────
 *   ETW    hg_ul   Hausgeld umlagefaehig
 *          hg_nul  Hausgeld nicht umlagefaehig
 *          eigen_r eigene Instandhaltungsruecklage
 *   Haus   hg_ul   umlagefaehige Betriebskosten
 *          hg_nul  Verwaltung
 *          eigen_r Instandhaltung
 * Der Mietausfall bleibt bei Marcels Entscheidung vom 01.10.2026 (1 % im
 * Investmentprofil) und wird hier nicht doppelt gefuehrt.
 *
 * ── WANN ─────────────────────────────────────────────────────────────
 * Automatisch nur in LEERE Felder oder in Felder, die dieses Modul selbst
 * gefuellt hat (data-bwk-auto) - ausgeloest durch Aenderungen an
 * Objektart, Wohnflaeche, Einheiten oder Stellplaetzen. Ein gespeichertes
 * Objekt beim Laden wird NICHT angefasst. Wer selbst tippt, nimmt dem Feld
 * die Markierung; danach gilt nur noch seine Zahl. Neu einsetzen geht
 * jederzeit ueber den Knopf im Reiter.
 * ═════════════════════════════════════════════════════════════════════
 */
(function () {
  'use strict';

  var LS = 'dp_bwk_profil';
  var FERN = '/user-settings/bwk_profil';
  /* v2211 · EURO-WERTE ZUM JAHR statt „Basiswert x Faktor".
     Marcel 14.10.2026: „wir haben doch in unserer neuen Datenbank dafür, wie
     viel man pro Quadratmeter ansetzt". Die Karte zeigte „EFH Verwaltung 230 €"
     und daneben „Faktor 1,6" - gerechnet wurde 368 €, gelesen 230 €. Jetzt
     stehen die fortgeschriebenen Anlage-3-Werte selbst da (2026: 367 € je
     Wohnung, 14,40 €/m², Garage 48 € Verwaltung / 108 € Instandhaltung) und
     werden zum Jahr aus derselben Tabelle nachgeladen wie im Marktbericht
     (/marktbericht/bwk/ansaetze). Der Faktor bleibt intern 1. */
  var BASIS_ALT = { verw: 230, inst_qm: 9.0, stp_inst: 68, stp_verw: 30 };
  var STANDARD = {
    faktor: 1,
    etw: { hg_qm: 4.00, nul_pct: 30, ruecklage_qm: 0.50, verw: 439, inst_qm: 14.40 },   /* v3091: verw/inst_qm = Anlage 3 je ETW (Rückfall, Jahreswerte vom Server) */
    efh: { verw: 367, inst_qm: 14.40, stp_inst: 108, bk_qm: 2.20 },
    mfh: { verw: 367, stp_verw: 48, inst_qm: 14.40, stp_inst: 108, bk_qm: 2.50 }
  };
  var ART = { ETW: 'etw', EFH: 'efh', ZFH: 'efh', DHH: 'efh', RH: 'efh', MFH: 'mfh' };
  var NAME = { etw: 'Eigentumswohnung', efh: 'Ein-/Zweifamilienhaus', mfh: 'Mehrfamilienhaus' };
  var ZIELE = ['hg_ul', 'hg_nul', 'eigen_r'];

  function kopie(o) { return JSON.parse(JSON.stringify(o)); }
  /* Gespeicherte Werte sind Zahlen (1.3) - nur Eingaben aus Feldern tragen
     deutsche Schreibweise („1.234,5"). Eine Zahl durch die Punkt-Entfernung
     zu schicken machte aus 1.3 eine 13. */
  function zahl(v) {
    if (typeof v === 'number') return isFinite(v) ? v : null;
    var s = String(v == null ? '' : v).trim();
    if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
    var n = parseFloat(s); return isFinite(n) ? n : null;
  }
  function el(id) { return document.getElementById(id); }

  /* ── Speicher: Browser + Konto (Muster lage-profil.js) ───────────── */
  function lesen() {
    var p = null;
    try { p = JSON.parse(localStorage.getItem(LS) || 'null'); } catch (e) {}
    var s = kopie(STANDARD);
    if (!p || typeof p !== 'object') return s;
    /* v2211 · Altprofile (bis v2210) speicherten BASISwerte und einen Faktor.
       Ein unveraenderter Basiswert faellt weg (es gilt der Jahreswert), ein
       selbst geaenderter wird mit dem damaligen Faktor in Euro umgerechnet. */
    var altFaktor = (p.v !== 2) ? ((p.faktor_eigen && zahl(p.faktor) != null) ? zahl(p.faktor) : 1.60) : 1;
    ['etw', 'efh', 'mfh'].forEach(function (a) {
      Object.keys(s[a]).forEach(function (k) {
        var w = p[a] ? zahl(p[a][k]) : null; if (w == null) return;
        if (p.v !== 2 && BASIS_ALT[k] != null) {
          if (Math.abs(w - BASIS_ALT[k]) < 1e-9) return;
          w = Math.round(w * altFaktor * 100) / 100;
        }
        s[a][k] = w;
      });
    });
    return s;
  }
  function schreiben(p) {
    p.v = 2; p.faktor = 1; delete p.faktor_eigen;   /* v2211: Euro-Werte, kein Faktor */
    try { localStorage.setItem(LS, JSON.stringify(p)); } catch (e) {}
    try { if (window.Auth && Auth.apiCall) Auth.apiCall(FERN, { method: 'PUT', body: { wert: p } }).catch(function () {}); } catch (e) {}
  }
  /* v2186 · Der Standardfaktor folgt den Anlage-3-Werten ZUM JAHR - aus
     derselben Tabelle wie der Ertragswert im Marktbericht (/bwk/ansaetze).
     Instandhaltung je m2 des Jahres geteilt durch den Basiswert 9,00. Wer
     den Faktor selbst eintraegt (faktor_eigen), behaelt seinen. */
  function jahresFaktor() {
    if (!window.Auth || !Auth.apiCall) return;
    Auth.apiCall('/marktbericht/bwk/ansaetze?jahr=' + new Date().getFullYear(), { method: 'GET' }).then(function (r) {
      var w = r && r.werte; if (!w) return;
      /* v2211: die Jahreswerte selbst, nicht mehr als Faktor */
      if (w.verw_we > 0) { STANDARD.efh.verw = w.verw_we; STANDARD.mfh.verw = w.verw_we; }
      if (w.inst_qm > 0) { STANDARD.efh.inst_qm = w.inst_qm; STANDARD.mfh.inst_qm = w.inst_qm; }
      if (w.inst_garage > 0) { STANDARD.efh.stp_inst = w.inst_garage; STANDARD.mfh.stp_inst = w.inst_garage; }
      if (w.verw_garage > 0) STANDARD.mfh.stp_verw = w.verw_garage;
      if (w.verw_etw > 0) STANDARD.etw.verw = w.verw_etw;   /* v3091 */
      if (w.inst_qm > 0) STANDARD.etw.inst_qm = w.inst_qm;
      STANDARD.jahr = r.stichtag_jahr; leisteZeichnen();
    }).catch(function () {});
  }
  function vomServer() {
    if (!window.Auth || !Auth.apiCall) return;
    Auth.apiCall(FERN, { method: 'GET' }).then(function (r) {
      var w = r && (r.wert || r.value);
      if (w && typeof w === 'object') { try { localStorage.setItem(LS, JSON.stringify(w)); } catch (e) {} }
    }).catch(function () {});
  }

  /* ── Der Vorschlag fuer ein Objekt ────────────────────────────────── */
  function artVon(objart) { return ART[String(objart || '').toUpperCase()] || null; }
  /* v3091 · ANTEIL NICHT UMLAGEFÄHIG AUS ANLAGE 3 (Marcel 02.11.2026: „30 % … ist das irgendwo eine
     Grundlage? … genauer, wir wissen das Mehrfamilienhaus oder so … haben wir Tabellen?").
     Es gibt keine amtliche Quote für das Hausgeld; die 30 % waren Marcels Abnahme der Demo v2183.
     Genauer wird es aus den Bestandteilen, die der Eigentümer selbst trägt:
       ETW   Verwaltung je Eigentumswohnung (Anlage 3) + Rücklage der Gemeinschaft. Die Rücklage
             = Instandhaltung je m² (Anlage 3) abzüglich der eigenen Rücklage fürs Sondereigentum,
             die DealPilot getrennt führt (etw.ruecklage_qm) - sonst stünde sie doppelt.
       Haus  Verwaltung je Wohnung × Wohnungen + Instandhaltung je m² (Anlage 3), wie vorschlag().
     Anteil = diese Summe / Hausgeld (bzw. Bewirtschaftung) im Jahr, begrenzt auf 5-80 %.
     o = { objart, wfl, hg_monat, einheiten } → { pct, eur_jahr, text, art } oder null. */
  /* D5 · 30.11.2026 · Verwaltung nach Anlage 3 ImmoWertV I.1 „je Wohnung bzw. je Wohngebaeude bei Ein- und Zweifamilienhaeusern“,
     dieselbe Regel wie im Marktbericht (ErtragswertService _ezfh, naeherung.js wohnungszahl): ein Haus mit bis zu zwei Wohnungen
     traegt den Satz einmal, ein Haus mit drei Wohnungen je Wohnung, mehr als drei bei einem Haus ist eine Fehleingabe (einmal). */
  /* D5 / D6 · F-G · Anlage 3 I.1: je Wohnung bzw. je Wohngebaeude bei Ein- und Zweifamilienhaeusern. Dieselbe Regel wie
     naeherung.js wohnungszahl: Reihenhaus immer 1, Haus mit mehr als 3 Wohnungen = Fehleingabe (1), Haus mit 3 = je Wohnung. */
  function verwEinheiten(a, einheiten, objart) {
    var we = Math.max(1, zahl(einheiten) || 1);
    /* R7 · 30.11.2026 · MFH mit genau zwei Wohnungen = Zweifamilienhaus (§ 181 Abs. 2 BewG, Anlage 3 I.1 je Wohngebaeude): einmal */
    if (a === 'mfh') return we === 2 ? 1 : we;
    if (String(objart || '').toUpperCase() === 'RH') return 1;
    return we === 3 ? 3 : 1;
  }
  function nulAnteil(o) {
    var a = artVon(o && o.objart), wfl = zahl(o && o.wfl), hg = zahl(o && o.hg_monat);
    if (!a || !(wfl > 0) || !(hg > 0)) return null;
    var S = STANDARD, eur, text;
    if (a === 'etw') {
      var verw = S.etw.verw, inst = S.etw.inst_qm, eig = (S.etw.ruecklage_qm || 0) * 12, rl = Math.max(0, inst - eig);
      eur = verw + rl * wfl;
      text = 'Verwaltung ' + de(verw) + ' € je Wohnung + Rücklage der Gemeinschaft ' + de(rl, 2) + ' €/m² × ' + de(wfl) + ' m² (Instandhaltung ' + de(inst, 2) + ' €/m² nach ImmoWertV Anlage 3, ohne die eigene Rücklage fürs Sondereigentum)';
    } else {
      var h = S[a], we = verwEinheiten(a, o.einheiten, o.objart);   /* D5 */
      eur = h.verw * we + h.inst_qm * wfl;
      text = 'Verwaltung ' + de(h.verw) + ' € × ' + de(we) + (we === 1 ? ' Wohnung' : ' Wohnungen') + ' + Instandhaltung ' + de(h.inst_qm, 2) + ' €/m² × ' + de(wfl) + ' m² (ImmoWertV Anlage 3)';
    }
    var pct = Math.min(80, Math.max(5, Math.round(eur / (hg * 12) * 1000) / 10));
    return { pct: pct, eur_jahr: Math.round(eur), text: text, art: a };
  }
  function vorschlag(o) {
    var a = artVon(o.objart), p = lesen();
    var wfl = zahl(o.wfl);
    if (!a || !wfl || wfl <= 0) return null;
    var f = p.faktor || 1, we = Math.max(1, zahl(o.einheiten) || 1), stp = (zahl(o.garagen) || 0) + (zahl(o.stellpl_aussen) || 0);
    if (a === 'etw') {
      var e = p.etw, hg = e.hg_qm * wfl * 12, nul = hg * e.nul_pct / 100;
      return { art: a, hg_ul: Math.round(hg - nul), hg_nul: Math.round(nul), eigen_r: Math.round(e.ruecklage_qm * wfl * 12),
        text: 'Hausgeld ' + de(e.hg_qm, 2) + ' €/m² × ' + de(wfl) + ' m² × 12, davon ' + de(e.nul_pct) + ' % nicht umlagefähig, eigene Rücklage ' + de(e.ruecklage_qm, 2) + ' €/m²' };
    }
    var h = p[a], einheiten = verwEinheiten(a, we, o.objart);   /* D5 */
    var verw = (h.verw * einheiten + (h.stp_verw || 0) * (a === 'mfh' ? stp : 0)) * f;
    var inst = (h.inst_qm * wfl + h.stp_inst * stp) * f;
    return { art: a, hg_ul: Math.round(h.bk_qm * wfl * 12), hg_nul: Math.round(verw), eigen_r: Math.round(inst),
      text: 'Betriebskosten ' + de(h.bk_qm, 2) + ' €/m² · Verwaltung ' + de(h.verw) + ' € × ' + de(einheiten) + (a === 'mfh' && stp ? ' + ' + de(h.stp_verw) + ' € × ' + de(stp) + ' Stellpl.' : '')
        + ' · Instandhaltung ' + de(h.inst_qm, 2) + ' €/m²' + (stp ? ' + ' + de(h.stp_inst) + ' € × ' + de(stp) + ' Stellpl.' : '') + ' (ImmoWertV Anlage 3' + (STANDARD.jahr ? ', ' + STANDARD.jahr : '') + ')' };
  }
  /* dealcheck-pauschale-1 · Marcel 03.12.2026: „wenn wir die Objektart ändern, dann steht für Eigentumswohnung eine Pauschale
     drin, für Mehrfamilienhäuser nicht … unterschiedliche Pauschalen … Größe, Wohnfläche und Baujahr … da haben wir doch Tabellen“.
     Gemessen: der Deal-Check der Landing rechnete beim MFH ohne Zahl der Wohnungen keine Pauschale (17 % der Kaltmiete),
     weil Anlage 3 die Verwaltung JE WOHNUNG ansetzt. Fehlt die Zahl, wird sie aus der Wohnfläche angenommen
     (rund WE_QM_ANNAHME m² je Wohnung, mindestens 3, sonst wäre es ein Zweifamilienhaus) und als angenommen ausgewiesen.
     Gerechnet wird ausschließlich mit vorschlag() oben (dieselbe Tabelle wie „Standardwerte einsetzen“ im Objekt).
     BAUJAHR: keine der Tabellen hier hängt am Baujahr. Anlage 3 ImmoWertV setzt Verwaltung je Einheit und Instandhaltung
     je m² ohne Altersstaffel an. Der Parameter wird angenommen und durchgereicht, verändert aber nichts, bis eine
     belegte Tabelle mit Baujahrbezug entschieden ist (Bericht Dateien/Fehler/dealcheck-pauschale-2026-12-03.md).
     o = { objart, wfl, einheiten, baujahr } → { art, jahr, monat, hg_nul, eigen_r, einheiten, einheiten_abgeleitet, we_qm } | null */
  var WE_QM_ANNAHME = 70;
  function wohnungenAusFlaeche(wfl) {
    var w = zahl(wfl); if (!(w > 0)) return null;
    return Math.max(3, Math.round(w / WE_QM_ANNAHME));
  }
  function nulVorgabe(o) {
    var a = artVon(o && o.objart), wfl = zahl(o && o.wfl);
    if (!a || !(wfl >= 15 && wfl <= 5000)) return null;
    var we = 1, abgeleitet = false;
    if (a === 'mfh') {
      we = Math.round(zahl(o.einheiten) || 0);
      if (!(we >= 2 && we <= 500)) { we = wohnungenAusFlaeche(wfl); abgeleitet = true; }
    }
    var v = vorschlag({ objart: o.objart, wfl: wfl, einheiten: we });
    if (!v) return null;
    var jahr = v.hg_nul + v.eigen_r;
    return { art: a, jahr: jahr, monat: jahr / 12, hg_nul: v.hg_nul, eigen_r: v.eigen_r, einheiten: a === 'mfh' ? we : null,
      einheiten_abgeleitet: abgeleitet, we_qm: abgeleitet ? WE_QM_ANNAHME : null, text: v.text };
  }
  function de(n, d) { return Number(n).toLocaleString('de-DE', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
  function ausFormular() {
    var v = function (id) { var x = el(id); return x ? x.value : ''; };
    return { objart: v('objart'), wfl: v('wfl'), einheiten: v('einheiten'), garagen: v('garagen'), stellpl_aussen: v('stellpl_aussen') };
  }

  /* ── Ins Formular ──────────────────────────────────────────────────
     erzwingen=false: nur leere oder selbst gefuellte Felder. */
  function einsetzen(erzwingen) {
    var v = vorschlag(ausFormular());
    if (!v) { leisteZeichnen(); return 0; }
    var n = 0;
    ZIELE.forEach(function (id) {
      var f = el(id); if (!f) return;
      var leer = String(f.value || '').trim() === '';
      if (!erzwingen && !leer && f.getAttribute('data-bwk-auto') !== '1') return;
      f.value = de(v[id]);
      f.setAttribute('data-bwk-auto', '1');
      n++;
    });
    if (n) { try { if (typeof window.calc === 'function') window.calc(); } catch (e) {} }
    leisteZeichnen();
    return n;
  }

  /* Eigene Eingabe nimmt die Markierung - ab dann gilt nur die Zahl des Nutzers. */
  document.addEventListener('input', function (ev) {
    var t = ev.target;
    if (!ev.isTrusted || !t || ZIELE.indexOf(t.id) < 0) return;
    t.removeAttribute('data-bwk-auto');
    leisteZeichnen();
  }, true);
  /* Ausloeser: Objektart, Flaeche, Einheiten, Stellplaetze */
  ['change', 'input'].forEach(function (typ) {
    document.addEventListener(typ, function (ev) {
      var t = ev.target;
      if (!ev.isTrusted || !t || ['objart', 'wfl', 'einheiten', 'garagen', 'stellpl_aussen'].indexOf(t.id) < 0) return;
      clearTimeout(einsetzen._t);
      einsetzen._t = setTimeout(function () { einsetzen(false); }, 400);
    }, true);
  });
  /* Objektwechsel: Markierungen gehoeren zum vorigen Objekt */
  if (typeof window.addEventListener === 'function') window.addEventListener('dp:object-ready', function () {   /* v7120 · ohne Seite (Spiegel im Backend) kein Fensterereignis */
    ZIELE.forEach(function (id) { var f = el(id); if (f) f.removeAttribute('data-bwk-auto'); });
    setTimeout(leisteZeichnen, 300);
  });

  /* ── Leiste im Reiter Bewirtschaftung ──────────────────────────────── */
  function leisteZeichnen() {
    var host = el('bwk-standard-bar');
    if (!host) return;
    var v = vorschlag(ausFormular());
    var a = artVon((el('objart') || {}).value);
    if (!a) {
      host.innerHTML = '<div class="bwk-std"><b>Standardwerte je Objektart</b>, sobald im Reiter Objekt Objektart und Wohnfläche stehen, schlägt DealPilot die Bewirtschaftung vor. Anpassen in den Einstellungen unter „Investment-Profil“.</div>';
      return;
    }
    var auto = ZIELE.filter(function (id) { var f = el(id); return f && f.getAttribute('data-bwk-auto') === '1'; }).length;
    host.innerHTML = '<div class="bwk-std"><div><b>Standardwerte · ' + NAME[a] + '</b>'
      + (v ? '<div class="bwk-std-t">' + v.text + '</div>' : '<div class="bwk-std-t">Für den Vorschlag fehlt die Wohnfläche im Reiter Objekt.</div>')
      + (a !== 'etw' ? '<div class="bwk-std-t">Bei Häusern ohne WEG steht unten: umlagefähig = Betriebskosten, nicht umlagefähig = Verwaltung, eigene Rücklage = Instandhaltung.</div>' : '')
      + (auto ? '<div class="bwk-std-t">' + auto + ' Feld' + (auto > 1 ? 'er' : '') + ' aus den Standardwerten, eigene Eingaben gehen immer vor.</div>' : '')
      + '</div>' + (v ? '<button type="button" class="btn btn-sm" onclick="DealPilotBwkProfil.einsetzen(true)" title="Setzt Hausgeld/Betriebskosten, nicht umlagefähige Kosten und Rücklage neu aus den Standardwerten, überschreibt die drei Felder.">Standardwerte einsetzen</button>' : '')
      + '</div>';
  }

  /* ── Einstellungen (Investment-Profil) ─────────────────────────────── */
  var FELDER = {
    etw: [['hg_qm', 'Hausgeld-Startwert', '€/m² · Monat', 'gilt, bis ein Wirtschaftsplan vorliegt'],
          ['nul_pct', 'davon nicht umlagefähig', '% des Hausgelds', 'teilt das Hausgeld automatisch auf'],
          ['ruecklage_qm', 'Eigene Rücklage Sondereigentum', '€/m² · Monat', 'Bad, Küche, Böden der eigenen Wohnung']],
    efh: [['verw', 'Verwaltung', '€ je Gebäude · Jahr', 'ImmoWertV Anlage 3, zum Jahr fortgeschrieben (2026: 367 €)'],
          ['inst_qm', 'Instandhaltung', '€/m² · Jahr', 'ImmoWertV Anlage 3, zum Jahr fortgeschrieben (2026: 14,40 €)'],
          ['stp_inst', 'Instandhaltung Garage/Stellplatz', '€ · Jahr', 'ImmoWertV Anlage 3 (2026: 108 €)'],
          ['bk_qm', 'Umlagefähige Betriebskosten', '€/m² · Monat', 'Startwert bis zur ersten Abrechnung']],
    mfh: [['verw', 'Verwaltung', '€ je Wohnung · Jahr', 'ImmoWertV Anlage 3, zum Jahr fortgeschrieben (2026: 367 €)'],
          ['stp_verw', 'Verwaltung Garage/Stellplatz', '€ · Jahr', 'ImmoWertV Anlage 3 (2026: 48 €)'],
          ['inst_qm', 'Instandhaltung', '€/m² · Jahr', 'ImmoWertV Anlage 3, zum Jahr fortgeschrieben (2026: 14,40 €)'],
          ['stp_inst', 'Instandhaltung Garage/Stellplatz', '€ · Jahr', 'ImmoWertV Anlage 3 (2026: 108 €)'],
          ['bk_qm', 'Umlagefähige Betriebskosten', '€/m² · Monat', 'Startwert bis zur ersten Abrechnung']]
  };
  function einstellungenHtml() {
    var p = lesen();
    function f(a, k, lbl, eh, hint) {
      return '<div class="ip-field"><label for="bwkp_' + a + '_' + k + '">' + lbl + '</label><div class="ip-field-row">'
        + '<input type="text" inputmode="decimal" id="bwkp_' + a + '_' + k + '" data-bwkp-art="' + a + '" data-bwkp-k="' + k + '" value="' + String(p[a][k]).replace('.', ',') + '">'
        + '<span class="ip-unit">' + eh + '</span></div><div class="ip-hint">' + hint + '</div></div>';
    }
    return '<h3 class="ip-section">Bewirtschaftung je Objektart</h3>'
      + '<p class="hint" style="margin:-4px 0 12px">Daraus füllt DealPilot im Reiter Bewirtschaftung die leeren Felder, sobald Objektart und Wohnfläche feststehen. Eigene Eingaben am Objekt gehen immer vor. Gespeichert an deinem Konto.</p>'
      + ['etw', 'efh', 'mfh'].map(function (a) {
        return '<div class="bwkp-block"><div class="bwkp-titel">' + NAME[a] + '</div><div class="ip-grid">'
          + FELDER[a].map(function (x) { return f(a, x[0], x[1], x[2], x[3]); }).join('') + '</div></div>';
      }).join('')
      + '';   /* v2211: kein Fortschreibungsfaktor mehr - die Werte SIND die Jahreswerte */
  }
  function verdrahten(root) {
    (root || document).addEventListener('change', function (ev) {
      var t = ev.target; if (!t || !t.hasAttribute || !t.hasAttribute('data-bwkp-k')) return;
      var p = lesen(), k = t.getAttribute('data-bwkp-k'), a = t.getAttribute('data-bwkp-art'), n = zahl(t.value);
      if (n == null) return;
      if (a) p[a][k] = n; else p[k] = n;
      if (k === 'faktor') p.faktor_eigen = true;   /* v2186 */
      schreiben(p);
      if (typeof window.toast === 'function') toast('✓ Standardwert gespeichert');
    });
  }

  function css() {
    if (el('bwk-profil-css')) return;
    var st = document.createElement('style'); st.id = 'bwk-profil-css';
    st.textContent = '.bwk-std{display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap;margin:0 0 14px;padding:12px 14px;border-radius:12px;border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 40%, transparent);background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 7%, transparent);font-size:13px}'
      + '.bwk-std-t{font-size:12px;color:var(--muted,#7a7368);margin-top:3px}'
      + '.bwkp-block{margin:0 0 10px}.bwkp-titel{font:600 12px/1.4 Inter,system-ui,sans-serif;margin:6px 0 6px}';
    document.head.appendChild(st);
  }

  /* v7120 · ohne Seite (gespiegelt im Backend, services/rechenkerne.js) kein Stil und kein Abruf: dort gibt es kein
     document.createElement. Die Rechnung (vorschlag, nulAnteil) braucht beides nicht. */
  function start() { if (typeof document === 'undefined' || !document.createElement || !document.head) return; css(); vomServer(); jahresFaktor(); setTimeout(leisteZeichnen, 1500); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  /* v5800 · Verwaltungsanteil der Pauschale „nicht umlagefaehig“ nach Anlage 3 (fuer tax.js: Belege je Kostenart
     ersetzen nur ihren Teil der Pauschale). Haus: Verwaltung je Wohnung + Stellplatz, ETW: art 'etw' (das Hausgeld ist ein Posten). */
  function verwaltungAusFormular() {
    try { var o = ausFormular(), a = artVon(o.objart); if (!a) return null; if (a === 'etw') return { art: a, verw: null }; var w = vorschlag(o); return w ? { art: a, verw: w.hg_nul } : null; } catch (e) { return null; }
  }
  window.DealPilotBwkProfil = { verwEinheiten: verwEinheiten, verwaltungAusFormular: verwaltungAusFormular, nulAnteil: nulAnteil, nulVorgabe: nulVorgabe, wohnungenAusFlaeche: wohnungenAusFlaeche, WE_QM_ANNAHME: WE_QM_ANNAHME, lesen: lesen, vorschlag: vorschlag, einsetzen: einsetzen, leisteZeichnen: leisteZeichnen,
    einstellungenHtml: einstellungenHtml, verdrahten: verdrahten, STANDARD: STANDARD };
})();
