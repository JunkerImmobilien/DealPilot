/* ═══ v3215 · W-17 · WEITERE DARLEHEN (Darlehen III, IV, …) ═════════════════
 *
 * Umsetzungswunsch W-17 (Entwicklungspartner, Staging 07.11.2026): im Reiter
 * Finanzierung beliebig viele Darlehen. Darlehen I und II bleiben, wie sie
 * sind - daneben steht eine Liste „Weitere Darlehen", gespeichert als JSON im
 * versteckten Feld #darlehen_weitere (storage.js FIELDS + Leerliste).
 *
 * DIESE DATEI IST EIN RECHENKERN. Sie liest kein DOM, keine Einstellung und
 * kein localStorage - die Liste und die Daten (Basisjahr, Monate in Jahr 1)
 * kommen als Parameter. Deshalb wird sie mit tools/rechenkerne-spiegeln.mjs
 * ins Backend-Image gespiegelt (deal-kpis.js liest sie dort ueber window).
 *
 * Ein Eintrag (so steht er im Feld):
 *   { bez: 'KfW 261', betrag: 50000, zins: 3.1, tilg: 2, art: 'annuitaet',
 *     bindj: 10, start_jahr: 2028 }
 *   art        'annuitaet' (Default) | 'tilgungsaussetzung' (reines
 *              Zinsdarlehen ohne Tilgungstraeger, Restschuld bleibt - wie
 *              Darlehen II mit Tilgungsaussetzung)
 *   bindj      Zinsbindung in Jahren (nur Anzeige und Restschuld am Ende der
 *              Bindung). Danach laeuft das Darlehen mit seiner Rate weiter
 *              (durchfinanziert) - wie Darlehen II ohne eigene Anschlussfinanzierung.
 *   start_jahr optional. Leer oder <= Basisjahr: das Darlehen gehoert zur
 *              Kauffinanzierung (Darlehenssumme, LTV, Rate heute) und beginnt
 *              wie Darlehen I (dieselben Monate im Jahr 1). Spaeter: es wird
 *              erst ab dem 1. Januar dieses Jahres ausgezahlt und zaehlt nur
 *              in der Projektion (Zins, Tilgung, Restschuld je Jahr).
 *
 * Gerechnet wird Monat fuer Monat wie _jahrMonatlich() in calc.js (v3029):
 *   Zins_m = Restschuld x Zins / 12, Tilgung_m = min(Restschuld, Rate - Zins_m).
 * ═══════════════════════════════════════════════════════════════════════════ */
window.DpDarlehenWeitere = (function () {
  'use strict';

  /* Zahl aus Feld oder JSON: 50000, "50.000", "3,1", "3.1" (Punkt mit genau
     einer oder zwei Nachkommastellen ist ein Dezimalpunkt, sonst Tausender). */
  function zahl(v) {
    if (v == null || v === '') return null;
    if (typeof v === 'number') return isFinite(v) ? v : null;
    var s = String(v).trim().replace(/\s|€|%/g, '');
    if (!s) return null;
    if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    var n = parseFloat(s);
    return isFinite(n) ? n : null;
  }

  /* Liste aus Feldwert (JSON-Text) oder Array, bereinigt. Eintraege ohne
     Betrag > 0 fallen heraus - sie rechnen nichts. */
  function lesen(raw) {
    var l = raw;
    if (typeof raw === 'string') {
      if (!raw.trim()) return [];
      try { l = JSON.parse(raw); } catch (e) { return []; }
    }
    if (!Array.isArray(l)) return [];
    var aus = [];
    l.forEach(function (e, i) {
      if (!e || typeof e !== 'object') return;
      var betrag = zahl(e.betrag);
      if (!(betrag > 0)) return;
      var art = e.art === 'tilgungsaussetzung' ? 'tilgungsaussetzung' : 'annuitaet';
      var zins = zahl(e.zins); if (!(zins >= 0)) zins = 0;
      var tilg = art === 'tilgungsaussetzung' ? 0 : zahl(e.tilg); if (!(tilg >= 0)) tilg = 0;
      var bindj = zahl(e.bindj); bindj = bindj > 0 ? Math.round(bindj) : null;
      var sj = zahl(e.start_jahr); sj = (sj >= 1900 && sj <= 2200) ? Math.round(sj) : null;
      aus.push({ nr: i, bez: String(e.bez == null ? '' : e.bez).trim(), betrag: betrag, zins: zins, tilg: tilg,
        art: art, bindj: bindj, start_jahr: sj });
    });
    return aus;
  }

  function name(e, i) { return e.bez || ('Darlehen ' + roemisch(3 + (i == null ? e.nr : i))); }
  function roemisch(n) {
    var r = '', t = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
    t.forEach(function (p) { while (n >= p[0]) { r += p[1]; n -= p[0]; } });
    return r;
  }

  /* Monatsrate (Zins + Tilgung) am Anfang; bei Tilgungsaussetzung nur Zins. */
  function rateM(e) { return e.betrag * (e.zins + e.tilg) / 100 / 12; }

  /* Gehoert das Darlehen zur Kauffinanzierung? */
  function abKauf(e, basisJahr) { return !e.start_jahr || !basisJahr || e.start_jahr <= basisJahr; }

  /* Summen der Darlehen, die mit dem Kauf laufen - fuer Darlehenssumme, LTV,
     Rate, Zins und Tilgung im ersten vollen Jahr (wie D1/D2: Betrag x Satz).
     opts.basisJahr (optional). */
  function anfang(raw, opts) {
    var l = lesen(raw), o = opts || {};
    var s = { n: 0, betrag: 0, rate_m: 0, zm: 0, tm: 0, zins_j: 0, tilg_j: 0, liste: [] };
    l.forEach(function (e) {
      if (!abKauf(e, o.basisJahr)) return;
      var r = rateM(e), zm = e.betrag * e.zins / 100 / 12;
      s.n++; s.betrag += e.betrag; s.rate_m += r; s.zm += zm; s.tm += (r - zm);
      s.liste.push(e);
    });
    s.zins_j = s.zm * 12; s.tilg_j = s.tm * 12;
    return s;
  }

  /* Erster Monat (0 = Januar des Basisjahres, Jahr 1 der Projektion). */
  function startMonat(e, o) {
    if (abKauf(e, o.basisJahr)) {
      var m1 = (o.monateJahr1 == null) ? 12 : Math.max(0, Math.min(12, o.monateJahr1));
      return 12 - m1;
    }
    return (e.start_jahr - o.basisJahr) * 12;
  }

  /* Ein Darlehen Monat fuer Monat bis Monat `bis` (exklusiv); ruft je Monat
     cb(monat, zins, tilg, restschuldDanach). Liefert die Restschuld danach. */
  function laufen(e, start, bis, cb) {
    var rs = 0, rate = rateM(e), z = e.zins / 100;
    for (var m = start; m < bis; m++) {
      if (m === start) rs = e.betrag;
      var zm = rs * z / 12;
      var tm = e.art === 'tilgungsaussetzung' ? 0 : Math.min(rs, Math.max(0, rate - zm));
      rs = Math.max(0, rs - tm);
      if (cb) cb(m, zm, tm, rs);
    }
    return bis > start ? rs : 0;
  }

  /* Plan je Projektionsjahr: [{ y, cal, zins, tilg, rs_ende, je: [...] }].
     opts: basisJahr (Kalenderjahr von Jahr 1), jahre, monateJahr1 (Monate
     der Kauffinanzierung im Jahr 1, Default 12 - wie D1 in calc.js). */
  function plan(raw, opts) {
    var l = lesen(raw), o = opts || {}, J = Math.max(0, Math.round(o.jahre || 0));
    var by = o.basisJahr || null;
    var zeilen = [];
    for (var y = 1; y <= J; y++) zeilen.push({ y: y, cal: by ? by + y - 1 : null, zins: 0, tilg: 0, rs_ende: 0, je: [] });
    l.forEach(function (e) {
      var st = by ? startMonat(e, { basisJahr: by, monateJahr1: o.monateJahr1 }) : startMonat(e, { monateJahr1: o.monateJahr1 });
      var je = zeilen.map(function () { return { zins: 0, tilg: 0, rs_ende: 0 }; });
      var rsLetzt = 0;
      laufen(e, st, J * 12, function (m, zm, tm, rs) {
        var j = Math.floor(m / 12); if (j < 0 || j >= J) return;
        je[j].zins += zm; je[j].tilg += tm; je[j].rs_ende = rs; rsLetzt = rs;
      });
      /* Jahre vor dem Start: Restschuld 0 (bleibt); danach fortgeschrieben */
      je.forEach(function (x, j) {
        var z = zeilen[j];
        z.zins += x.zins; z.tilg += x.tilg; z.rs_ende += x.rs_ende;
        z.je.push({ bez: name(e), zins: x.zins, tilg: x.tilg, rs_ende: x.rs_ende });
      });
    });
    return zeilen;
  }

  /* Summe der Restschulden nach `monate` Monaten ab Januar des Basisjahres. */
  function restNach(raw, monate, opts) {
    var l = lesen(raw), o = opts || {}, s = 0;
    l.forEach(function (e) {
      var st = startMonat(e, o);
      if (monate < st) return;   /* noch nicht ausgezahlt */
      s += (monate === st) ? e.betrag : laufen(e, st, monate);
    });
    return s;
  }

  /* Fuer Leser eines GESPEICHERTEN Objekts (Portfolio, Dashboard, Backend):
     Basisjahr wie calc.js - wirtschaftlicher Uebergang, sonst Kaufdatum
     (Jahreszahl aus ISO oder TT.MM.JJJJ). Liest nur das uebergebene Objekt. */
  function basisJahrAus(d) {
    var q = d ? (d.wirtschaftlicher_uebergang || d.kaufdat || '') : '';
    var m = String(q).match(/(19|20|21)\d{2}/);
    return m ? parseInt(m[0], 10) : null;
  }
  function ausObjekt(d) {
    return anfang(d ? d.darlehen_weitere : null, { basisJahr: basisJahrAus(d) });
  }

  /* Restschuld eines Eintrags am Ende SEINER Zinsbindung (ab Auszahlung). */
  function restBindungsende(e) {
    var n = lesen([e])[0]; if (!n) return 0;
    return laufen(n, 0, (n.bindj || 10) * 12);
  }

  /* v3256 · Monatsplan EINES Eintrags ab Auszahlung (Monat 0) fuer den Dialog
     „Tilgungsplan / Zinsplan ansehen" je weiterem Darlehen. Dieselbe Schleife
     laufen() wie plan() und restNach() - keine zweite Rechnung.
     Liefert [{ m, rate, zins, tilg, rs }]; rs = Restschuld nach dem Monat. */
  function monatsplan(e, monate) {
    var n = lesen([e])[0]; if (!n) return [];
    var bis = Math.max(0, Math.min(1200, Math.round(monate || 0)));
    var aus = [];
    laufen(n, 0, bis, function (m, zm, tm, rs) { aus.push({ m: m, rate: zm + tm, zins: zm, tilg: tm, rs: rs }); });
    return aus;
  }

  /* v5420h4 · Verlauf EINES Darlehens fuer die Aufstellung im Haus-Bericht (Bestand, Objekt 2026-1132):
     Bindung mit den eigenen Konditionen, danach Anschluss mit GLEICHER Monatsrate. Anschlusszins: der am
     Darlehen eingetragene (e.anschl_zins), sonst o.marktzins als Annahme. Gerechnet nur ueber laufen(),
     dieselbe Monatsschleife wie monatsplan() - keine zweite Rechnung.
     e: { bez, betrag, zins, tilg, art, bindj, start: { y, m } (Auszahlung, m 1..12, Rate ab diesem Monat),
          anschl_zins (optional), st_pct (optional, Sondertilgungsrecht % p. a., nur Angabe) }
     o: { heute: { y, m }, marktzins }
     null ohne Betrag oder Start. Monatsindex ab Auszahlung (0 = Auszahlungsmonat). */
  /* v5440h5 · Stand laut Bank (Bestand, Marcel 30.11.2026: „das läuft doch noch das Darlehen“): e.bank =
     { rs, am: { y, m }, rate (optional, Monatsrate laut Bank), bind_bis: { y, m } (optional, letzter Monat der
     Zinsbindung) }. rs ist die Restschuld VOR der Rate des Monats am (so weist die Bank sie zum Monatsende aus,
     gemessen 2026-1132: Darlehen II trifft so die Restschuld am Ende der Zinsbindung auf 2 Cent). Ab diesem Monat
     rechnet laufen() vorwärts mit der Restschuld, dem Zins und der Rate laut Bank, über einen Ersatz-Eintrag
     { betrag: rs, zins, tilg so, dass rateM die Bankrate ergibt } - dieselbe Schleife, keine zweite Rechnung.
     Vor dem Stand wird NICHT zurückgerechnet (unbekannte Sondertilgungen), Betrag und Auszahlung bleiben Angabe.
     Ohne e.bank rechnet verlauf() unverändert ab Auszahlung. */
  function bankStand(e, n) {
    var b = e && e.bank; if (!b) return null;
    var rs = zahl(b.rs), am = b.am;
    if (!(rs > 0) || !am || !(am.y > 1900) || !(am.m >= 1 && am.m <= 12)) return null;
    var r = zahl(b.rate), bb = b.bind_bis && b.bind_bis.y > 1900 && b.bind_bis.m >= 1 && b.bind_bis.m <= 12 ? b.bind_bis : null;
    return { rs: rs, am: am, rate: r > 0 ? r : rateM(n), rate_bank: r > 0, bind_bis: bb };
  }

  function verlauf(e, o) {
    o = o || {};
    var n = lesen([e])[0];
    if (!n || !e.start || !(e.start.y > 1900) || !(e.start.m >= 1 && e.start.m <= 12)) return null;
    var s0 = e.start.y * 12 + (e.start.m - 1);
    var mon = function (idx) { var t = s0 + idx; return { y: Math.floor(t / 12), m: (t % 12) + 1 }; };
    var BK = bankStand(e, n);
    if (BK) return verlaufBank(e, o, n, BK, s0, mon);
    var bm = (n.bindj || 10) * 12, rate = rateM(n);
    var phase1 = [], rsB = laufen(n, 0, bm, function (m, zm, tm, rs) { phase1.push(rs); });
    var azEig = zahl(e.anschl_zins), az = azEig > 0 ? azEig : zahl(o.marktzins);
    var aus = { bez: n.bez, betrag: n.betrag, zins: n.zins, tilg: n.tilg, art: n.art, rate: rate, st_pct: zahl(e.st_pct),
      start: mon(0), bindung_bis: mon(bm - 1), anschluss_ab: mon(bm), rs_bindung: rsB, anschluss: null, schuldenfrei: null, reihe: [] };
    var phase2 = [], i;
    for (i = 0; i < phase1.length; i++) if (phase1[i] <= 0.005) { aus.schuldenfrei = mon(i); break; }
    if (!aus.schuldenfrei && n.art !== 'tilgungsaussetzung' && rsB > 0.005 && az > 0) {
      var tA = rate * 12 / rsB * 100 - az;
      aus.anschluss = { zins: az, herkunft: azEig > 0 ? 'eingetragen' : 'annahme', rate: rate, tilg: tA, deckt: tA > 0 };
      if (tA > 0) laufen({ betrag: rsB, zins: az, tilg: tA, art: 'annuitaet' }, 0, 1200, function (m, zm, tm, rs) { phase2.push(rs); });
      for (i = 0; i < phase2.length; i++) if (phase2[i] <= 0.005) { aus.schuldenfrei = mon(bm + i); break; }
    }
    var rsNach = function (idx) {   /* Restschuld nach der Rate des Monats idx; vor der Auszahlung der Betrag */
      if (idx < 0) return n.betrag;
      if (idx < bm) return phase1[idx];
      var k = idx - bm;
      return phase2.length ? (k < phase2.length ? phase2[k] : 0) : (aus.schuldenfrei ? 0 : rsB);
    };
    /* Restschuld heute = vor der Rate des laufenden Monats */
    var h = o.heute && o.heute.y ? o.heute.y * 12 + (o.heute.m - 1) - s0 : null;
    aus.rs_heute = h == null ? null : rsNach(h - 1);
    /* Jahresreihe: Restschuld am 31.12. ab dem Startjahr bis zum Schuldenfrei-Jahr (hoechstens 60 Jahre) */
    var ende = aus.schuldenfrei ? aus.schuldenfrei.y : e.start.y + 60;
    for (var y = e.start.y; y <= ende; y++) aus.reihe.push({ y: y, rs: Math.max(0, rsNach(y * 12 + 11 - s0)) });
    return aus;
  }

  /* v5440h5 · verlauf() ab dem Stand laut Bank. Monatsindex wie oben ab Auszahlung (s0). */
  function verlaufBank(e, o, n, BK, s0, mon) {
    var a = BK.am.y * 12 + (BK.am.m - 1) - s0;                      /* Monat des Stands (Rate dieses Monats noch offen) */
    var be = BK.bind_bis ? BK.bind_bis.y * 12 + (BK.bind_bis.m - 1) - s0 : (n.bindj || 10) * 12 - 1;   /* letzter Monat der Bindung */
    var rate = BK.rate, ersatz = function (rs, z) { return { betrag: rs, zins: z, tilg: rs > 0 ? rate * 12 / rs * 100 - z : 0, art: n.art }; };
    var phase1 = [], rsB = BK.rs;
    if (be >= a) rsB = laufen(ersatz(BK.rs, n.zins), 0, be - a + 1, function (m, zm, tm, rs) { phase1.push(rs); });
    var azEig = zahl(e.anschl_zins), az = azEig > 0 ? azEig : zahl(o.marktzins);
    var aus = { bez: n.bez, betrag: n.betrag, zins: n.zins, tilg: n.tilg, art: n.art, rate: rate, rate_bank: BK.rate_bank, st_pct: zahl(e.st_pct),
      start: mon(0), bank: { rs: BK.rs, am: { y: BK.am.y, m: BK.am.m } },
      bindung_bis: mon(be), anschluss_ab: mon(be + 1), rs_bindung: rsB, anschluss: null, schuldenfrei: null, reihe: [] };
    var phase2 = [], i;
    for (i = 0; i < phase1.length; i++) if (phase1[i] <= 0.005) { aus.schuldenfrei = mon(a + i); break; }
    if (!aus.schuldenfrei && n.art !== 'tilgungsaussetzung' && rsB > 0.005 && az > 0) {
      var tA = rate * 12 / rsB * 100 - az;
      aus.anschluss = { zins: az, herkunft: azEig > 0 ? 'eingetragen' : 'annahme', rate: rate, tilg: tA, deckt: tA > 0 };
      if (tA > 0) laufen({ betrag: rsB, zins: az, tilg: tA, art: 'annuitaet' }, 0, 1200, function (m, zm, tm, rs) { phase2.push(rs); });
      for (i = 0; i < phase2.length; i++) if (phase2[i] <= 0.005) { aus.schuldenfrei = mon(be + 1 + i); break; }
    }
    var rsNach = function (idx) {   /* Restschuld nach der Rate des Monats idx; vor dem Stand: null (nicht zurückgerechnet) */
      if (idx < a - 1) return null;
      if (idx === a - 1) return BK.rs;
      if (idx <= be) return phase1[idx - a];
      var k = idx - be - 1;
      return phase2.length ? (k < phase2.length ? phase2[k] : 0) : (aus.schuldenfrei ? 0 : rsB);
    };
    var h = o.heute && o.heute.y ? o.heute.y * 12 + (o.heute.m - 1) - s0 : null;
    aus.rs_heute = h == null ? null : (h <= a ? BK.rs : rsNach(h - 1));
    aus.rs_heute_bank = h != null && h <= a;
    var ende = aus.schuldenfrei ? aus.schuldenfrei.y : BK.am.y + 60;
    for (var y = BK.am.y; y <= ende; y++) { var v = rsNach(y * 12 + 11 - s0); if (v != null) aus.reihe.push({ y: y, rs: Math.max(0, v) }); }
    return aus;
  }

  return {
    version: 'v5440h5', verlauf: verlauf,
    lesen: lesen, anfang: anfang, plan: plan, restNach: restNach, ausObjekt: ausObjekt, basisJahrAus: basisJahrAus,
    restBindungsende: restBindungsende, rateM: rateM, abKauf: abKauf, name: name, zahl: zahl,
    monatsplan: monatsplan
  };
})();
