/* ═══ js/vivi-steuer-abgleich.js — v4020 · STEUERJAHRE AUS VIVI: ABGLEICH, ÜBERNEHMEN, AUTOMATISCH ════════════
 *
 * Marcel 23.11.2026: „Wo wir den API-Key für ViVi eingeben, auch Einstellungen: auswählen, ob die Belege automatisch
 * in die Steuerjahre geschrieben werden … Bei Einsteigern gar nicht anbieten. Eine Übersicht in der Pilot-Analyse, wo
 * wir die Abgleiche mit ViVi sehen, welche Werte für das jeweilige Jahr eingetragen werden sollen … Einstellungen,
 * weil es Sachen gibt, die wir nicht wollen.“
 *
 * Woher die Werte kommen: das Backend liest je Objekt und Jahr die Anlage V aus ViVi (GET /tax-overview, mit &line= die
 * Belege einer Zeile mit Datum und Betrag, services/vivi/viviSteuer.js) und legt sie in vivi_werte (jahr > 0). GET
 * /vivi/objekt/:id/werte liefert sie als stand.steuer[jahr][spalte] = { summe, zeile, label, kat, art, posten }.
 * js/vivi.js meldet jeden neuen Stand mit dem Ereignis 'dp:vivi-stand'.
 *
 * Regeln (Kern jahrAbgleich, geprueft in tools/vivi-pruefen.mjs Teil T):
 *   · Kategorie abgewaehlt: Zeile erscheint nicht, wird nie geschrieben.
 *   · Belegzeilen (Erhaltung, Betriebskosten, nicht umgelegt, sonstige, bewegliche WG): nur Posten, die in DealPilot noch
 *     nicht als Beleg erfasst sind (gleicher Betrag, gleiches Datum, _dok_eingang.buchungen). Uebernehmen ADDIERT wie der
 *     Beleg-Import (dpWkUebernehmen) und merkt jeden Posten als Buchung mit Quelle ViVi, so kommt nichts doppelt.
 *     Ersetzt die Uebernahme eine Schaetzung der App (kein eigener Wert, Schaetzung > 0), geschieht das nie automatisch.
 *   · Summenzeilen (Mieteinnahmen, NK-Vorauszahlungen, Schuldzinsen): Jahressumme gegen DealPilot. Ein Jahr, das noch
 *     laeuft, nur zum Ansehen (ViVi kennt erst die Monate bis heute).
 *   · AfA: nur Vergleich, DealPilot rechnet sie selbst.
 *   · Steuerstand „erklärt“ oder „Bescheid“ (_jahre[J].steuer_status) und festgeschriebene Steuer (_jahre[J].fest.steuer):
 *     nie automatisch. Die Abweichung steht da, Uebernehmen von Hand fragt nach (DpJahresbuch.aenderungErlaubt).
 *   · Einstellung „automatisch“ schreibt nur offene Jahre und nur gewaehlte Kategorien. Einsteiger: kein Angebot.
 *
 * Herkunft: jeder uebernommene Wert traegt in _dok_eingang.herkunft die Quelle 'ViVi' mit Datum. Der Reiter Steuer zeigt
 * am Feld die Marke „ViVi“, solange der Wert noch der uebernommene ist.
 * Kundentexte ohne Gedankenstrich und Semikolon, keine Datenquellennamen ausser ViVi.
 * ═════════════════════════════════════════════════════════════════════════════════════════════════════════ */
(function (global) {
  'use strict';
  var VERSION = 'v5920a';

  /* ══ KERN (ohne DOM, auch fuer Node) ══════════════════════════════════════════════════════════════════ */
  var REIHE = ['einnahmen_km', 'einnahmen_nk', 'schuldzinsen', 'erhaltungsaufwand', 'nk_umlf', 'nk_n_umlf', 'sonst_kosten', 'sonst_bewegl_wg', 'afa'];
  var NAMEN = { einnahmen_km: 'Mieteinnahmen', einnahmen_nk: 'Umgelegte Nebenkosten', schuldzinsen: 'Schuldzinsen', erhaltungsaufwand: 'Erhaltungsaufwand',
    nk_umlf: 'Umgelegte Betriebskosten', nk_n_umlf: 'Nicht umgelegte Kosten', sonst_kosten: 'Sonstige Werbungskosten', sonst_bewegl_wg: 'Bewegliche Wirtschaftsgüter', afa: 'AfA Gebäude' };
  function istZahl(v) { return typeof v === 'number' && isFinite(v); }
  function r2(n) { return Math.round(n * 100) / 100; }
  function gleicherPosten(p, b, tage) {
    if (!(p && b && p.datum && b.datum && istZahl(Number(b.betrag)) && Math.abs(Math.abs(Number(b.betrag)) - p.betrag) < 0.005)) return false;
    if (!tage) return String(b.datum).slice(0, 10) === p.datum;
    var d = tageZwischen(p.datum, b.datum); return d != null && d <= tage;   /* v5920 · Belege führt ViVi: ±3 Tage */
  }
  /* v5920 · 'JJJJ-MM-TT' oder 'TT.MM.JJJJ' -> 'JJJJ-MM-TT', sonst null */
  function iso(d) {
    var s = String(d == null ? '' : d).trim(), m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(s);
    if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
    m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s); return m ? m[1] + '-' + m[2] + '-' + m[3] : null;
  }
  function tageZwischen(a, b) {
    var x = iso(a), y = iso(b); if (!x || !y) return null;
    return Math.round(Math.abs(Date.UTC(+x.slice(0, 4), +x.slice(5, 7) - 1, +x.slice(8, 10)) - Date.UTC(+y.slice(0, 4), +y.slice(5, 7) - 1, +y.slice(8, 10))) / 86400000);
  }
  function gesperrt(status, fest) { return status === 'erklaert' || status === 'bescheid' || !!fest; }

  /**
   * Abgleich eines Jahres. vivi = stand.steuer[jahr]. ctx = {
   *   jahr, heuteJahr, einstellung: {modus, kategorien}, einsteiger,
   *   dp(spalte) -> { wert, eigen } | null (null = Jahr nicht in der Zeitleiste des Reiters Steuer),
   *   buchungen: [{ feld, betrag, datum }]   (in DealPilot erfasste Belege, alle Jahre),
   *   status: 'geplant' | 'erklaert' | 'bescheid', fest: bool }
   * Rueckgabe { jahr, zeilen: [...], abgewaehlt, gesperrt, laufend, auto: [zeilen fuer automatisch], offen: Anzahl uebernehmbar }
   */
  function jahrAbgleich(vivi, ctx) {
    ctx = ctx || {};
    var e = ctx.einstellung || { modus: 'vorschlag', kategorien: {} };
    var kat = e.kategorien || {};
    var laufend = ctx.jahr >= ctx.heuteJahr;
    var sperre = gesperrt(ctx.status, ctx.fest);
    var frei = (ctx.buchungen || []).slice();
    var out = { jahr: ctx.jahr, zeilen: [], abgewaehlt: 0, gesperrt: sperre, laufend: laufend, auto: [], offen: 0, status: ctx.status || 'geplant', fest: !!ctx.fest };
    if (!vivi || typeof vivi !== 'object' || e.modus === 'aus') return out;
    var spalten = Object.keys(vivi).sort(function (a, b) { var x = REIHE.indexOf(a), y = REIHE.indexOf(b); return (x < 0 ? 99 : x) - (y < 0 ? 99 : y); });
    spalten.forEach(function (sp) {
      var v = vivi[sp]; if (!v || !istZahl(v.summe)) return;
      if (v.kat && kat[v.kat] === false) { out.abgewaehlt++; return; }
      var d = typeof ctx.dp === 'function' ? ctx.dp(sp) : null;
      var z = { spalte: sp, label: NAMEN[sp] || v.label || sp, zeile: v.zeile, kat: v.kat, art: v.art, vivi: v.summe, dp: d ? d.wert : null, dpEigen: !!(d && d.eigen),
        neu: [], erfasst: [], abw: null, wert: null, modus: null, aktion: 'gleich', grund: '', gekuerzt: +v.posten_gekuerzt || 0 };
      if (!d) { z.aktion = 'ausserhalb'; z.grund = 'Das Jahr steht nicht in der Zeitleiste des Reiters Steuer.'; out.zeilen.push(z); return; }
      if (v.art === 'vergleich') {
        z.abw = r2(v.summe - (d.wert || 0)); z.aktion = 'vergleich'; z.grund = 'DealPilot rechnet die AfA selbst. ViVi steht zum Vergleich daneben.';
      } else if (v.art === 'summe') {
        z.abw = Math.round(v.summe) - Math.round(d.wert || 0);
        if (Math.abs(z.abw) < 1) z.aktion = 'gleich';
        else if (laufend) {
          /* v4033 · Marcel 23.11.2026: im laufenden Jahr monatlich sehen, wie es anwaechst, Uebernahme erst am Jahresende.
             Vergleich: ViVi bis heute gegen den Jahreswert der App anteilig bis heute. */
          var jetzt = ctx.heute ? new Date(ctx.heute) : new Date();
          var anteil = (jetzt.getMonth() + jetzt.getDate() / new Date(jetzt.getFullYear(), jetzt.getMonth() + 1, 0).getDate()) / 12;
          z.erwartetBisHeute = Math.round((d.wert || 0) * anteil);
          z.abwBisHeute = Math.round(v.summe) - z.erwartetBisHeute;
          z.aktion = 'laufend';
          z.grund = 'Bis heute laut ViVi ' + eurK(v.summe) + ', anteilig erwartet ' + eurK(z.erwartetBisHeute) + '. Übernommen wird nach dem Jahresende.';
        }
        else { z.aktion = 'uebernehmen'; z.modus = 'setzen'; z.wert = v.summe; }
      } else {
        if (!Array.isArray(v.posten)) {
          z.abw = r2(v.summe - (d.wert || 0)); z.aktion = 'ohne_posten'; z.grund = 'ViVi hat die Belege dieser Zeile nicht einzeln geliefert. Ohne Datum lässt sich nicht prüfen, was schon erfasst ist.';
        } else {
          v.posten.forEach(function (p) {
            var i = -1;
            frei.some(function (b, k) { if (gleicherPosten(p, b, ctx.toleranzTage)) { i = k; return true; } return false; });
            if (i >= 0) { z.erfasst.push(p); frei.splice(i, 1); } else z.neu.push(p);
          });
          z.abw = r2(z.neu.reduce(function (s, p) { return s + p.betrag; }, 0));
          if (z.neu.length && z.abw > 0) {
            z.aktion = 'uebernehmen'; z.modus = 'addieren'; z.wert = z.abw;
            /* ohne eigenen Wert ersetzt dpWkUebernehmen die Schaetzung der App: das entscheidet der Nutzer, nie der Automat */
            z.ersetztSchaetzung = !z.dpEigen && (d.wert || 0) > 0.5;
            /* v4033 · Marcel 23.11.2026: „57 Euro klingt nach einem einzelnen Beleg, 2.815 Euro ist die Schätzung“ */
            if (z.ersetztSchaetzung && z.abw < 0.5 * (d.wert || 0)) z.unvollstaendig = 'Wirkt unvollständig: in ViVi sind bisher Belege über ' + eurK(z.abw) + ' gebucht, die Schätzung liegt bei ' + eurK(d.wert) + '. Am besten erst übernehmen, wenn das Jahr in ViVi vollständig gebucht ist.';
          }
        }
      }
      if (z.aktion === 'uebernehmen') {
        out.offen++;
        if (e.modus === 'automatisch' && !ctx.einsteiger && !sperre && !z.ersetztSchaetzung) out.auto.push(z);
      }
      out.zeilen.push(z);
    });
    return out;
  }

  function eurK(x) { return (Math.round((+x || 0) * 100) / 100).toLocaleString('de-DE', { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + ' €'; }

  /* ══ v5920 · BELEGE FÜHRT VIVI (Marcel 03.12.2026, „die ViVi-Punkte so umsetzen“) ═══════════════════════════════════
   * Gemessen: die ViVi-API liest Belege nur (GET /receipts, GET /tax-overview mit line_details), ein Anlegen oder Hochladen
   * gibt es nicht. Führt ViVi die Belege eines verknüpften Objekts (Vorgabe an), bucht der Beleg-Import nicht mehr in die
   * Steuerjahre, sondern merkt den gelesenen Beleg in einer Abgleichsliste (_dok_eingang.vivi_belege). Die Steuerjahre kommen
   * aus ViVi (jahrAbgleich oben), so zählt nichts doppelt. belegeAbgleich stellt beide Seiten in drei Gruppen gegenüber.
   *   Zuordnung: 1. Rechnungsnummer auf beiden Seiten gleich und Betrag gleich (Datum egal)
   *              2. Betrag gleich und Datum höchstens TAGE auseinander (der nächste gewinnt). Tragen beide Seiten eine
   *                 Rechnungsnummer und sie unterscheidet sich, ist es nie dasselbe Stück.
   * ═════════════════════════════════════════════════════════════════════════════════════════════════════════ */
  var TAGE = 3;
  function rnNorm(s) { return String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]/g, '').replace(/^(rechnung|rechnr|rgnr|re|nr|no|invoice)+/, ''); }
  function gleicherBetrag(a, b) { return istZahl(a) && istZahl(b) && Math.abs(a - b) < 0.01; }
  function datumAbstand(d, v) {
    var t = [d.datum, d.datum2].map(function (x) { return tageZwischen(x, v.datum); }).filter(function (x) { return x != null; });
    return t.length ? Math.min.apply(null, t) : null;
  }
  /**
   * dp: [{ betrag, datum, datum2?, rechnungsnr? , ... }]   vivi: [{ betrag, datum, rechnungsnr?, ... }]
   * Rueckgabe { gleich: [{ dp, vivi, stufe: 'rechnungsnr'|'datum', tage }], nurDp: [...], nurVivi: [...] }
   */
  function belegeAbgleich(dp, vivi, opt) {
    var tage = opt && istZahl(opt.tage) ? opt.tage : TAGE;
    var D = (dp || []).filter(function (x) { return x && istZahl(x.betrag); }), V = (vivi || []).filter(function (x) { return x && istZahl(x.betrag); });
    var dBel = {}, vBel = {}, gleich = [];
    D.forEach(function (d, i) {
      var r = rnNorm(d.rechnungsnr); if (!r) return;
      for (var k = 0; k < V.length; k++) {
        if (vBel[k] || rnNorm(V[k].rechnungsnr) !== r || !gleicherBetrag(d.betrag, V[k].betrag)) continue;
        dBel[i] = vBel[k] = true; gleich.push({ dp: d, vivi: V[k], stufe: 'rechnungsnr', tage: datumAbstand(d, V[k]) }); return;
      }
    });
    D.forEach(function (d, i) {
      if (dBel[i]) return;
      var best = -1, bt = 99;
      V.forEach(function (v, k) {
        if (vBel[k] || !gleicherBetrag(d.betrag, v.betrag)) return;
        var a = rnNorm(d.rechnungsnr), b = rnNorm(v.rechnungsnr); if (a && b && a !== b) return;
        var t = datumAbstand(d, v); if (t == null || t > tage || t >= bt) return;
        best = k; bt = t;
      });
      if (best >= 0) { dBel[i] = vBel[best] = true; gleich.push({ dp: d, vivi: V[best], stufe: 'datum', tage: bt }); }
    });
    return { gleich: gleich, nurDp: D.filter(function (x, i) { return !dBel[i]; }), nurVivi: V.filter(function (x, k) { return !vBel[k]; }) };
  }
  /**
   * ViVi-Seite eines Jahres aus stand.steuer[jahr]: jeder Posten der Belegzeilen der Anlage V (mit Spalte, uebernehmbar),
   * angereichert um Rechnungsnummer und Absender aus der Belegliste (belege_liste, gleicher Betrag, ±TAGE). Ein Beleg der
   * Liste, der keinem Posten entspricht, steht selbst da: mit den Posten, die zusammen genau seinen Betrag ergeben
   * (aufgeteilter Beleg), sonst ohne Zeile der Anlage V.
   */
  function viviBelege(sj) {
    var out = [];
    if (!sj || typeof sj !== 'object') return out;
    Object.keys(sj).sort(function (a, b) { var x = REIHE.indexOf(a), y = REIHE.indexOf(b); return (x < 0 ? 99 : x) - (y < 0 ? 99 : y); }).forEach(function (sp) {
      var z = sj[sp]; if (!z || z.art !== 'belege' || !Array.isArray(z.posten)) return;
      z.posten.forEach(function (p) {
        if (!p || !istZahl(p.betrag)) return;
        var t = { spalte: sp, kat: z.kat || null, label: NAMEN[sp] || z.label || sp, datum: p.datum || null, betrag: p.betrag, text: p.text || '' };
        out.push({ quelle: 'vivi', datum: t.datum, betrag: t.betrag, text: t.text, absender: null, rechnungsnr: null, beleg_id: null, teile: [t] });
      });
    });
    var L = sj.belege_liste && Array.isArray(sj.belege_liste.liste) ? sj.belege_liste.liste : [];
    var frei = out.slice(), extra = [];
    L.forEach(function (b) {
      if (!b || !istZahl(b.betrag)) return;
      var k = -1, bt = 99;
      frei.forEach(function (x, i) { var t = tageZwischen(x.datum, b.datum); if (gleicherBetrag(x.betrag, b.betrag) && t != null && t <= TAGE && t < bt) { k = i; bt = t; } });
      if (k >= 0) { var x = frei.splice(k, 1)[0]; x.rechnungsnr = b.rechnungsnr || null; x.absender = b.absender || null; x.beleg_id = b.id || null; if (!x.text && b.text) x.text = b.text; return; }
      extra.push(b);
    });
    extra.forEach(function (b) {
      var nah = frei.filter(function (x) { var t = tageZwischen(x.datum, b.datum); return t != null && t <= TAGE; });
      var s = nah.reduce(function (a, x) { return a + x.betrag; }, 0), teile = [];
      if (nah.length > 1 && gleicherBetrag(r2(s), b.betrag)) {
        nah.forEach(function (x) { teile = teile.concat(x.teile); out.splice(out.indexOf(x), 1); frei.splice(frei.indexOf(x), 1); });
      }
      out.push({ quelle: 'vivi', datum: b.datum || null, betrag: b.betrag, text: b.text || '', absender: b.absender || null, rechnungsnr: b.rechnungsnr || null, beleg_id: b.id || null, teile: teile, ohneZeile: !teile.length });
    });
    return out;
  }
  /**
   * DealPilot-Seite eines Jahres: die zum Abgleich gemerkten Belege (vivi_belege) und die schon gebuchten Belege, die nicht
   * aus ViVi kamen (buchungen, je Datei zusammengefasst). Buchungen mit Quelle ViVi sind die Spiegelung von ViVi selbst.
   */
  function dpBelege(eingangObj, jahr) {
    var o = eingangObj || {}, out = [];
    (Array.isArray(o.vivi_belege) ? o.vivi_belege : []).forEach(function (b) {
      if (b && Number(b.jahr) === Number(jahr) && istZahl(b.betrag)) out.push(Object.assign({ quelle: 'liste' }, b));
    });
    var je = {};
    (Array.isArray(o.buchungen) ? o.buchungen : []).forEach(function (b) {
      if (!b || Number(b.jahr) !== Number(jahr) || b.quelle === 'ViVi' || b.datei === 'ViVi' || !istZahl(Number(b.betrag))) return;
      var k = (b.datei || '') + '|' + (b.datum || '') + '|' + (b.eid || '');
      var x = je[k] || (je[k] = { quelle: 'gebucht', datei: b.datei || '', datum: iso(b.datum), betrag: 0, absender: b.aussteller || null, rechnungsnr: b.rechnungsnr || null, text: b.position || '', felder: [] });
      x.betrag = r2(x.betrag + Number(b.betrag)); if (x.felder.indexOf(b.feld) < 0) x.felder.push(b.feld);
    });
    Object.keys(je).forEach(function (k) { out.push(je[k]); });
    return out;
  }
  /** Welche Teile eines ViVi-Belegs stehen noch nicht im Steuerjahr? Jedes Teil gegen die Buchungen des Jahres (Spalte,
   *  Betrag, ±TAGE). frei: die noch nicht verbrauchten Buchungen (wird verbraucht, damit zwei gleiche Belege zwei Buchungen brauchen). */
  function offeneTeile(v, frei) {
    if (!v || !v.teile) return [];
    return v.teile.filter(function (t) {
      var i = -1;
      frei.some(function (b, k) { if (b.feld === t.spalte && gleicherPosten(t, b, TAGE)) { i = k; return true; } return false; });
      if (i < 0) return true; frei.splice(i, 1); return false;
    });
  }
  function imSteuerjahr(v, buchungen, jahr) {
    if (!v || !v.teile || !v.teile.length) return false;
    return offeneTeile(v, (buchungen || []).filter(function (b) { return b && Number(b.jahr) === Number(jahr); })).length === 0;
  }
  /** Ganzer Abgleich eines Jahres: drei Gruppen, je ViVi-Beleg ob er schon im Steuerjahr steht. */
  function belegeJahr(sj, eingangObj, jahr, opt) {
    var a = belegeAbgleich(dpBelege(eingangObj, jahr), viviBelege(sj), opt);
    var frei = ((eingangObj && eingangObj.buchungen) || []).filter(function (b) { return b && Number(b.jahr) === Number(jahr); });
    a.gleich.map(function (g) { return g.vivi; }).concat(a.nurVivi).forEach(function (v) { v.offen = offeneTeile(v, frei); v.imJahr = !!v.teile.length && !v.offen.length; });
    a.jahr = jahr;
    return a;
  }

  var KERN = { VERSION: VERSION, NAMEN: NAMEN, REIHE: REIHE, jahrAbgleich: jahrAbgleich, gleicherPosten: gleicherPosten, gesperrt: gesperrt,
    /* v5920 */ TAGE: TAGE, iso: iso, tageZwischen: tageZwischen, rnNorm: rnNorm, belegeAbgleich: belegeAbgleich, viviBelege: viviBelege, dpBelege: dpBelege, imSteuerjahr: imSteuerjahr, offeneTeile: offeneTeile, belegeJahr: belegeJahr };
  if (typeof module !== 'undefined' && module.exports) module.exports = KERN;
  if (typeof document === 'undefined' || !global.document) { global.DpViviSteuerKern = KERN; return; }

  /* ══ BROWSER ══════════════════════════════════════════════════════════════════════════════════════════ */
  if (global.DpViviSteuer) return;
  var doc = global.document;
  var _stand = null, _key = null, _einst = null, _einstP = null, _kategorien = null, _autoGelaufen = {};

  function $(id) { return doc.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  /* v4021 · gemessen 1179: „1.878,6 €“. Cent immer zweistellig, ganze Euro ohne Nachkommastellen */
  function eur(v) { if (!istZahl(v)) return 'kein Wert'; var c = Math.abs(v - Math.round(v)) >= 0.005; return v.toLocaleString('de-DE', { minimumFractionDigits: c ? 2 : 0, maximumFractionDigits: 2 }) + ' €'; }
  function vz(v) { return istZahl(v) ? (v > 0 ? '+' : v < 0 ? '−' : '±') + eur(Math.abs(v)) : ''; }
  function datumText(iso) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? m[3] + '.' + m[2] + '.' + m[1] : ''; }
  function heuteJahr() { return new Date().getFullYear(); }
  function api(pfad, opt) { return global.Auth && global.Auth.apiCall ? global.Auth.apiCall(pfad, opt || { method: 'GET' }) : Promise.reject(new Error('Nicht angemeldet')); }
  function meldung(t) { try { if (global.toast) global.toast(t); } catch (e) {} }
  function einsteiger() { try { return !!(global.DpDetailgrad && global.DpDetailgrad.stufe() === 1); } catch (e) { return false; } }
  function frei() { return global.DpViviZugang ? global.DpViviZugang.frei().catch(function () { return false; }) : Promise.resolve(false); }

  function einstellung(neu) {
    if (_einstP && !neu) return _einstP;
    _einstP = api('/vivi/steuer-einstellung').then(function (r) { _einst = (r && r.einstellung) || null; _kategorien = (r && r.kategorien) || []; return _einst; })
      .catch(function () { _einstP = null; return null; });
    return _einstP;
  }
  function aktuelleEinstellung() { return (_stand && _stand.steuer_einstellung) || _einst || { modus: 'vorschlag', kategorien: {} }; }

  /* ── Lesen aus der laufenden App ───────────────────────────────── */
  function jahreReiter() { try { return typeof global.dpWkJahre === 'function' ? global.dpWkJahre() : []; } catch (e) { return []; } }
  function dpStand(jahr) {
    var J = jahreReiter();
    return function (sp) {
      if (J.indexOf(jahr) < 0 || typeof global.dpWkStand !== 'function') return null;
      var s = global.dpWkStand(jahr, sp) || {};
      if (s.override != null) return { wert: s.override, eigen: true };
      return { wert: istZahl(s.auto) ? s.auto : 0, eigen: false };
    };
  }
  function eingang() { try { return global.DpEingang && global.DpEingang.lesen ? global.DpEingang.lesen() : null; } catch (e) { return null; } }
  function ctxFuer(jahr) {
    var JB = global.DpJahresbuch, E = eingang();
    return { jahr: jahr, heuteJahr: heuteJahr(), einstellung: aktuelleEinstellung(), einsteiger: einsteiger(), dp: dpStand(jahr),
      toleranzTage: belegeFuehrt() ? TAGE : 0,   /* v5920 · Belege führt ViVi: frühere Buchungen ±3 Tage zählen als erfasst */
      buchungen: (E && E.buchungen) || [], status: JB && JB.status ? JB.status(jahr) : 'geplant', fest: !!(JB && JB.fest && JB.fest(jahr).steuer) };
  }
  function abgleich(jahr) { return jahrAbgleich(_stand && _stand.steuer ? _stand.steuer[jahr] : null, ctxFuer(jahr)); }
  function jahreViVi() { return Object.keys((_stand && _stand.steuer) || {}).map(Number).filter(function (j) { return j > 0; }).sort(); }
  function aktiv() { return !!(_stand && _stand.verknuepft && _stand.steuer && aktuelleEinstellung().modus !== 'aus' && !einsteiger()); }

  /* ── Schreiben ─────────────────────────────────────────────────── */
  function herkunftViVi(jahr, spalten) {
    var f = $('_dok_eingang'); if (!f) return;
    var o = eingang() || { herkunft: {}, verlauf: [] }, k = 'y' + jahr, ov = (global._taxYearlyOverrides || {})[k] || {};
    var am = new Date().toISOString().slice(0, 10), stand = _stand && _stand.steuer_stand ? String(_stand.steuer_stand).slice(0, 10) : am;
    o.herkunft[k] = o.herkunft[k] || {};
    spalten.forEach(function (sp) { if (istZahl(ov[sp])) o.herkunft[k][sp] = { quelle: 'ViVi', dok: 'ViVi', am: am, stand: stand, betrag: Math.round(ov[sp]) }; });
    f.value = JSON.stringify(o);
    try { f.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {}
  }
  /** Zeilen eines Jahres uebernehmen. auto: ohne Rueckfrage (nur offene Jahre, vom Kern gefiltert). Rueckgabe Anzahl. */
  function uebernehmen(jahr, zeilen, auto) {
    zeilen = (zeilen || []).filter(function (z) { return z && z.aktion === 'uebernehmen'; });
    if (!zeilen.length) return 0;
    var JB = global.DpJahresbuch;
    if (auto) { var c = ctxFuer(jahr); if (gesperrt(c.status, c.fest) || c.einsteiger) return 0; }
    else if (JB && JB.aenderungErlaubt && !JB.aenderungErlaubt(jahr, 'steuer')) return 0;
    var E = global.DpEingang, n = 0, buch = [], txt = [], spalten = [];
    try { if (E && E.txStart) E.txStart(); } catch (e) {}
    zeilen.forEach(function (z) {
      var ok = false;
      if (z.modus === 'addieren' && typeof global.dpWkUebernehmen === 'function') {
        var p = {}; p[z.spalte] = z.wert;
        var r = global.dpWkUebernehmen(jahr, p);
        ok = !!(r && r.ok);
        if (ok) z.neu.forEach(function (x) { buch.push({ jahr: jahr, feld: z.spalte, betrag: x.betrag, datum: x.datum || '', position: x.text || '', aussteller: x.absender || '', rechnungsnr: x.rechnungsnr || undefined, datei: 'ViVi', kategorie: z.label, quelle: 'ViVi' }); });
      } else if (z.modus === 'setzen' && typeof global.dpSteuerSetzen === 'function') {
        ok = !!global.dpSteuerSetzen(jahr, z.spalte, z.wert);
      }
      if (ok) { n++; spalten.push(z.spalte); txt.push('Steuer ' + jahr + ' · ' + z.label + ': ' + (z.modus === 'addieren' ? vz(z.wert) + ' aus ' + z.neu.length + ' Beleg' + (z.neu.length === 1 ? '' : 'en') : eur(z.wert)) + ' aus ViVi'); }
    });
    var aend = []; try { if (E && E.txEnde) aend = E.txEnde(); } catch (e) {}
    if (!n) return 0;
    try { if (E && E.protokoll) E.protokoll({ quelle: auto ? 'ViVi automatisch' : 'ViVi', aenderungen: aend, buchungen: buch, dokumente: [{ name: 'ViVi Steuerjahr ' + jahr, typ: 'ViVi' }], uebernommen: txt }); } catch (e) {}
    herkunftViVi(jahr, spalten);
    try { if (global.DpSpeichernFolge) global.DpSpeichernFolge(); else if (typeof global.saveObj === 'function') global.saveObj({ silent: true }); } catch (e) {}
    setTimeout(neuZeichnen, 80);
    return n;
  }
  /** „automatisch“: alle offenen Jahre, gewaehlte Kategorien. Einmal je Objekt und Stand. */
  function automatisch() {
    if (!aktiv() || aktuelleEinstellung().modus !== 'automatisch') return 0;
    if (!jahreReiter().length) { setTimeout(automatisch, 1500); return 0; }   /* Zeitleiste des Reiters Steuer noch nicht gerechnet */
    var merk = _key + '|' + (_stand.steuer_stand || '');
    if (_autoGelaufen[merk]) return 0;
    _autoGelaufen[merk] = true;
    var n = 0;
    jahreViVi().forEach(function (j) { var a = abgleich(j); if (a.auto.length) n += uebernehmen(j, a.auto, true); });
    if (n) meldung(n + ' Steuerwert' + (n === 1 ? '' : 'e') + ' aus ViVi übernommen');
    return n;
  }

  /* ── Stil ──────────────────────────────────────────────────────── */
  function stil() {
    if ($('vst-stil')) return;
    var s = doc.createElement('style'); s.id = 'vst-stil';
    s.textContent = [
      '.vst{margin:14px 0;border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 35%, transparent);border-radius:12px;padding:12px 14px;font:400 12.5px/1.45 Inter,system-ui,sans-serif;background:#fff}',
      '.vst-kopf{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 10px;margin-bottom:6px}',
      '.vst-kopf b{font:600 14px/1.3 "Space Grotesk",Inter,sans-serif}',
      '.vst-marke{font:600 10px/1 "JetBrains Mono",ui-monospace,monospace;letter-spacing:.08em;text-transform:uppercase;color:#7A7370}',
      '.vst-satz{color:#5E5856;margin:0 0 8px}',
      '.vst-sperre{border-left:3px solid var(--wl-c9a84c, #C9A84C);padding:5px 9px;margin:6px 0 8px;background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 7%, transparent)}',
      '.vst table{width:100%;border-collapse:collapse}',
      '.vst th{font:600 9.5px/1.2 "JetBrains Mono",ui-monospace,monospace;letter-spacing:.08em;text-transform:uppercase;color:#7A7370;text-align:right;padding:5px 6px;border-bottom:1px solid rgba(42,39,39,.12)}',
      '.vst th:first-child,.vst td:first-child{text-align:left}',
      '.vst td{padding:6px;border-bottom:1px solid rgba(42,39,39,.07);text-align:right;vertical-align:top;font-variant-numeric:tabular-nums}',
      '.vst td small{display:block;color:#7A7370;font-size:11px;text-align:inherit}',
      '.vst .vst-ab{color:#B8625C;font-weight:600}.vst .vst-ok{color:#3FA56C}',
      '.vst .vst-posten{margin:3px 0 0;padding:0;list-style:none;font-size:11.5px;color:#5E5856;text-align:left}',
      '.vst button.vst-k{font:600 11.5px/1.2 Inter,sans-serif;padding:4px 9px;border-radius:7px;border:1px solid var(--wl-c9a84c, #C9A84C);background:transparent;color:inherit;cursor:pointer;white-space:nowrap}',
      '.vst button.vst-k.gold{background:var(--wl-c9a84c, #C9A84C);color:#050505}',
      '.vst-fuss{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;margin-top:8px;color:#7A7370;font-size:11.5px}',
      '.vst-fuss span{flex:1 1 220px}',
      '.vst-jahre{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 8px}',
      '.vst-jahre button{border:1px solid rgba(42,39,39,.18);background:transparent;border-radius:14px;padding:3px 10px;font:500 11.5px Inter,sans-serif;cursor:pointer;color:inherit}',
      '.vst-jahre button i{font-style:normal;color:#B8625C;margin-left:4px}',
      '.vivi-st-marke{display:inline-block;margin-left:4px;font:600 8.5px/1.5 "JetBrains Mono",ui-monospace,monospace;letter-spacing:.06em;padding:0 4px;border-radius:4px;border:1px solid var(--wl-c9a84c, #C9A84C);color:var(--wl-b8932f, #b8932f);vertical-align:middle;cursor:help}',
      /* v5920 · Belege führt ViVi */
      '.vbf{margin:14px 0 0;padding-top:12px;border-top:1px solid rgba(42,39,39,.1)}',
      '.vbf .vst-kopf button{margin-left:auto}',
      '.vbf-g{margin:10px 0 0}.vbf-g>b{display:block;font:600 10px/1.3 "JetBrains Mono",ui-monospace,monospace;letter-spacing:.08em;text-transform:uppercase;color:#7A7370;margin-bottom:4px}',
      '.vbf-g details>summary{cursor:pointer;font:600 10px/1.3 "JetBrains Mono",ui-monospace,monospace;letter-spacing:.08em;text-transform:uppercase;color:#7A7370;margin-bottom:4px}',
      '.vbf-z{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 10px;padding:6px 0;border-bottom:1px solid rgba(42,39,39,.07)}',
      '.vbf-z>span:first-child{flex:1 1 220px;min-width:0}.vbf-z small{display:block;color:#7A7370;font-size:11px}',
      '.vbf-b{font-variant-numeric:tabular-nums;font-weight:600;white-space:nowrap}',
      '.vbf-k{display:flex;gap:6px;flex-wrap:wrap}',
      '.vbf-leer{color:#7A7370;font-size:11.5px;margin:2px 0}',
      '.vbf-hin{border-left:3px solid var(--wl-c9a84c, #C9A84C);padding:6px 10px;margin:8px 0;background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 7%, transparent);font:400 12.5px/1.45 Inter,system-ui,sans-serif;color:inherit}',
      '@media (max-width:640px){.vst{padding:10px}.vst th:nth-child(2),.vst td:nth-child(2){display:none}.vst td,.vst th{padding:5px 3px}}'
    ].join('');
    doc.head.appendChild(s);
  }

  /* ── Karte im Jahresabgleich (Pilot-Analyse) ────────────────────── */
  function modusText(m) { return m === 'automatisch' ? 'Neue Werte gehen automatisch in offene Steuerjahre' : 'Neue Werte erscheinen als Vorschlag'; }
  function zeileHtml(jahr, z, i, sperre) {
    var dpT = istZahl(z.dp) ? eur(z.dp) + (z.art !== 'vergleich' && !z.dpEigen ? '<small>Schätzung der App</small>' : '') : 'nicht im Reiter Steuer';
    var abwT = '', kn = '';
    if (z.aktion === 'gleich') abwT = '<span class="vst-ok">gleich</span>';
    else if (z.art === 'belege' && z.aktion === 'uebernehmen') abwT = '<span class="vst-ab">' + vz(z.abw) + '</span><small>' + z.neu.length + ' neu' + (z.erfasst.length ? ', ' + z.erfasst.length + ' schon erfasst' : '') + '</small>';
    else if (z.aktion === 'laufend' && istZahl(z.abwBisHeute)) abwT = '<span class="vst-ab">' + vz(z.abwBisHeute) + '</span><small>bis heute</small>';   /* v4033 */
    else if (istZahl(z.abw)) abwT = '<span class="vst-ab">' + vz(z.abw) + '</span>';
    if (z.aktion === 'uebernehmen') kn = '<button type="button" class="vst-k" data-vst="eins" data-vst-jahr="' + jahr + '" data-vst-i="' + i + '" title="' + esc(z.modus === 'addieren' ? 'Die neuen Belege aus ViVi zum Wert ' + jahr + ' addieren' + (z.ersetztSchaetzung ? '. Die Schätzung der App wird dabei ersetzt' : '') : 'Den Wert aus ViVi für ' + jahr + ' eintragen') + '">übernehmen</button>';
    var unter = '';
    if (z.grund) unter += '<small>' + esc(z.grund) + '</small>';
    if (z.ersetztSchaetzung) unter += '<small>Ersetzt die Schätzung der App, deshalb nicht automatisch.</small>';
    if (z.unvollstaendig) unter += '<small>' + esc(z.unvollstaendig) + '</small>';
    if (z.neu.length) unter += '<ul class="vst-posten">' + z.neu.map(function (p) { return '<li>' + esc(datumText(p.datum)) + ' · ' + esc(p.text || 'Beleg') + ' · ' + eur(p.betrag) + '</li>'; }).join('') + '</ul>';
    if (z.gekuerzt) unter += '<small>' + z.gekuerzt + ' weitere Posten hat ViVi nicht mitgeschickt.</small>';
    return '<tr><td><b>' + esc(z.label) + '</b><small>Anlage V Zeile ' + esc(String(z.zeile || '').replace('-', ' bis ')) + '</small>' + unter + '</td><td>' + dpT + '</td><td>' + eur(z.vivi) + '</td><td>' + abwT + '</td><td>' + kn + '</td></tr>';
  }
  var _letzte = {};   /* jahr -> letzter Abgleich (fuer die Knoepfe) */
  function html(jahr) {
    if (!aktiv()) return '';
    stil();   /* v4100 · auch ausserhalb des Jahresabgleichs (Belege je Jahr, Assistent Jahresabschluss) */
    var J = jahreViVi();
    if (!J.length) return '';
    if (J.indexOf(jahr) < 0) jahr = J.indexOf(heuteJahr() - 1) >= 0 ? heuteJahr() - 1 : J[J.length - 1];
    var a = abgleich(jahr); _letzte[jahr] = a;
    var e = aktuelleEinstellung();
    var stand = _stand.steuer_stand ? 'Stand ' + datumText(String(_stand.steuer_stand).slice(0, 10)) : '';
    var andere = J.filter(function (j) { return j !== jahr; }).map(function (j) { var x = abgleich(j); return '<button type="button" data-vst="jahr" data-vst-jahr="' + j + '">' + j + (x.offen ? '<i>' + x.offen + '</i>' : '') + '</button>'; }).join('');
    var out = '<div class="vst" data-vivi-steuer="' + jahr + '"><div class="vst-kopf"><span class="vst-marke">ViVi</span><b>Steuer ' + jahr + ' laut ViVi</b><span class="vst-marke">' + esc(stand) + '</span></div>';
    out += '<p class="vst-satz">' + (a.offen ? a.offen + ' Wert' + (a.offen === 1 ? '' : 'e') + ' aus ViVi ' + (a.offen === 1 ? 'fehlt' : 'fehlen') + ' noch im Steuerjahr ' + jahr + '.' : 'Das Steuerjahr ' + jahr + ' stimmt mit ViVi überein.') + ' ' + esc(modusText(e.modus)) + '.</p>';
    if (andere) out += '<div class="vst-jahre" role="group" aria-label="Weitere Jahre">' + andere + '</div>';
    if (a.gesperrt) out += '<div class="vst-sperre">Die Steuer ' + jahr + ' ist ' + (a.fest ? 'festgeschrieben' : 'als „' + (a.status === 'bescheid' ? 'Bescheid' : 'erklärt') + '“ gekennzeichnet') + '. Abweichungen werden nur gezeigt und nie automatisch übernommen.</div>';
    if (!a.zeilen.length) out += '<p class="vst-satz">Für ' + jahr + ' hat ViVi keine Buchungen.</p>';
    else out += '<table><thead><tr><th>Posten</th><th>DealPilot</th><th>ViVi</th><th>Abweichung</th><th></th></tr></thead><tbody>' + a.zeilen.map(function (z, i) { return zeileHtml(jahr, z, i, a.gesperrt); }).join('') + '</tbody></table>';
    out += '<div class="vst-fuss"><span>' + (a.abgewaehlt ? a.abgewaehlt + ' Kategorie' + (a.abgewaehlt === 1 ? '' : 'n') + ' in den Einstellungen abgewählt. ' : '') + 'Übernommene Werte tragen im Reiter Steuer die Marke ViVi.</span>'
      + (a.offen > 1 ? '<button type="button" class="vst-k gold" data-vst="alle" data-vst-jahr="' + jahr + '">alle übernehmen</button>' : '') + '</div>'
      + belegeHtml(jahr) + '</div>';   /* v5920 · Belege führt ViVi */
    return out;
  }
  function gewaehltIn(host) { var b = host.querySelector('[data-ja-jahr][aria-pressed="true"]'); return b ? Number(b.getAttribute('data-ja-jahr')) : heuteJahr() - 1; }
  var _vorgabeJahr = null;
  function einhaengen() {
    var hs = doc.querySelectorAll('[data-dp-ja-host]');
    Array.prototype.forEach.call(hs, function (h) {
      var ziel = h.querySelector('.dp-ja-schritte');
      var alt = h.querySelector('[data-vivi-steuer]');
      /* v4042 · Marcel 23.11.2026: keine Doppelung mit dem Reiter ViVi. Die Karte „Steuer JJJJ laut ViVi“ steht nur noch dort
         (Pilot-Analyse › ViVi, dieselben Kerne abgleich/uebernehmen), im Jahresabgleich eine Zeile mit Absprung (jahresabgleich.js). */
      if (alt) alt.remove();
      if (!ziel || !global.DPVST_IM_JAHRESABGLEICH) return;
      var j = _vorgabeJahr || gewaehltIn(h);
      if (alt && Number(alt.getAttribute('data-vivi-steuer')) === j && alt._vstStand === standMerk()) return;
      var t = html(j);
      if (alt) alt.remove();
      if (!t) return;
      stil();
      var w = doc.createElement('div'); w.innerHTML = t;
      var k = w.firstChild; k._vstStand = standMerk();
      ziel.parentNode.insertBefore(k, ziel.nextSibling);
    });
  }
  function standMerk() { return (_key || '') + '|' + ((_stand && _stand.steuer_stand) || '') + '|' + JSON.stringify(((eingang() || {}).buchungen || []).length) + '|' + JSON.stringify((global._taxYearlyOverrides || {})); }
  function neuZeichnen() {
    Array.prototype.forEach.call(doc.querySelectorAll('[data-vivi-steuer]'), function (k) { k._vstStand = null; });
    einhaengen(); marken();
  }

  /* ══ v5920 · BELEGE FÜHRT VIVI: Schalter, Abgleichsliste, drei Gruppen ═══════════════════════════════════════ */
  /** Führt ViVi die Belege des offenen Objekts? Nur verknüpft, Steuer-Einstellung nicht „aus“, nicht Einsteiger, Schalter an. */
  function belegeFuehrt() {
    return !!(aktiv() && _stand.belege_fuehrung === true && _key && _key === global._currentObjKey);
  }
  /** Kundentext für die Einlese-Fenster (ohne Gedankenstrich und Semikolon). Leer, wenn DealPilot die Belege führt. */
  function belegeHinweis() {
    if (!belegeFuehrt()) return '';
    stil();
    return '<div class="vbf-hin" data-vbf-hinweis><b>Für dieses Objekt führt ViVi die Belege.</b> Rechnungen gehen deshalb nicht in die Steuerjahre, sondern in eine Abgleichsliste. '
      + 'Die Werte der Anlage V kommen aus ViVi, so zählt nichts doppelt. Was nur hier oder nur in ViVi steht, siehst du unter Belege je Jahr. '
      + 'Wirtschaftspläne und Abrechnungen werden eingelesen und im Objekt gespeichert, ihre Kosten gehen aber nicht in die Steuerjahre. Das Hausgeld der Anlage V kommt aus ViVi, Abweichungen zum Wirtschaftsplan zeigt der Jahresabgleich im Objekt-Cockpit. Protokolle und Mietverträge laufen wie gewohnt.</div>';   /* v5920a */
  }
  function speichernSpaeter() { try { if (global.DpSpeichernFolge) global.DpSpeichernFolge(); else if (typeof global.saveObj === 'function') global.saveObj({ silent: true }); } catch (e) {} }
  function eingangSchreiben(o) {
    var f = $('_dok_eingang'); if (!f) return false;
    f.value = JSON.stringify(o);
    try { f.dispatchEvent(new Event('input', { bubbles: true })); f.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {}
    return true;
  }
  function geaendert() { try { global.dispatchEvent(new CustomEvent('dp:vivi-belege')); } catch (e) {} setTimeout(neuZeichnen, 50); }
  /** Gelesene Belege zum Abgleich merken (Beleg-Import). liste: [{ jahr, datum, datum2, betrag, absender, rechnungsnr, text, posten, datei }].
   *  Derselbe Beleg (Datei, Jahr, Betrag) kommt nicht zweimal. Rueckgabe Anzahl neu. */
  function belegeMerken(liste) {
    var o = eingang() || { herkunft: {}, verlauf: [] }, L = Array.isArray(o.vivi_belege) ? o.vivi_belege : [], n = 0, am = new Date().toISOString().slice(0, 10);
    (liste || []).forEach(function (b) {
      if (!b || !istZahl(b.betrag) || !b.jahr) return;
      if (L.some(function (x) { return x.datei === b.datei && Number(x.jahr) === Number(b.jahr) && Math.abs(x.betrag - b.betrag) < 0.01; })) return;
      L.push(Object.assign({ id: 'vb' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), am: am }, b, { datum: iso(b.datum), datum2: iso(b.datum2) }));
      n++;
    });
    if (!n) return 0;
    o.vivi_belege = L.slice(-1000);
    if (!eingangSchreiben(o)) return 0;
    speichernSpaeter(); geaendert();
    return n;
  }
  /** Nach dem Ablegen: Datei-Kennungen (Name -> Kennung) an die gemerkten Belege hängen. */
  function belegeDateien(ids) {
    if (!ids || !Object.keys(ids).length) return 0;
    var o = eingang(); if (!o || !Array.isArray(o.vivi_belege)) return 0;
    var n = 0;
    o.vivi_belege.forEach(function (b) { if (b && !b.datei_id && ids[b.datei]) { b.datei_id = ids[b.datei]; n++; } });
    if (n && eingangSchreiben(o)) { speichernSpaeter(); geaendert(); }
    return n;
  }
  function belegEntfernen(id) {
    var o = eingang(); if (!o || !Array.isArray(o.vivi_belege)) return false;
    var vor = o.vivi_belege.length;
    o.vivi_belege = o.vivi_belege.filter(function (b) { return b && b.id !== id; });
    if (o.vivi_belege.length === vor) return false;
    eingangSchreiben(o); speichernSpaeter(); geaendert();
    return true;
  }
  function fuehrungSetzen(an) {
    var key = _key; if (!key || key !== global._currentObjKey) return Promise.resolve(false);
    return api('/vivi/objekt/' + encodeURIComponent(key) + '/belege-fuehrung', { method: 'PUT', body: { an: !!an } }).then(function (r) {
      if (_stand && _key === key) { _stand.belege_fuehrung = !!(r && r.belege_fuehrung); if (r && r.einstellung) { _stand.steuer_einstellung = r.einstellung; _einst = r.einstellung; _einstP = Promise.resolve(_einst); } }
      meldung(an ? 'Belege führt jetzt ViVi. Rechnungsnummern aus ViVi kommen mit dem nächsten Abgleich.' : 'Belege führt jetzt DealPilot. Eingelesene Rechnungen gehen wieder in die Steuerjahre.');
      geaendert();
      return true;
    }).catch(function (x) { alert((x && x.message) || 'Speichern fehlgeschlagen.'); return false; });
  }
  var _letzteBelege = {};
  /** Teile mehrerer ViVi-Belege in Zeilen für uebernehmen() (addieren je Spalte). Abgewählte Kategorien fallen weg. */
  function zeilenAusBelegen(vlist) {
    var kat = (aktuelleEinstellung().kategorien) || {}, je = {}, reihe = [];
    (vlist || []).forEach(function (v) {
      (v.offen || v.teile || []).forEach(function (t) {
        if (t.kat && kat[t.kat] === false) return;
        var z = je[t.spalte];
        if (!z) { z = je[t.spalte] = { aktion: 'uebernehmen', modus: 'addieren', spalte: t.spalte, label: t.label || NAMEN[t.spalte] || t.spalte, wert: 0, neu: [] }; reihe.push(z); }
        z.wert = r2(z.wert + t.betrag);
        z.neu.push({ datum: t.datum, betrag: t.betrag, text: t.text || v.text || '', absender: v.absender || '', rechnungsnr: v.rechnungsnr || '' });
      });
    });
    return reihe;
  }
  function belegZeile(x, zusatz, knoepfe) {
    var t = [x.absender, x.text].filter(Boolean).join(' · ') || x.datei || 'Beleg';
    return '<div class="vbf-z"><span>' + esc(datumText(x.datum) || 'ohne Datum') + ' · ' + esc(t)
      + (x.rechnungsnr ? '<small>Rechnung ' + esc(x.rechnungsnr) + '</small>' : '') + (zusatz || '') + '</span>'
      + '<span class="vbf-b">' + eur(x.betrag) + '</span>' + (knoepfe ? '<span class="vbf-k">' + knoepfe + '</span>' : '') + '</div>';
  }
  function dateiKnopf(x) {
    return x.datei_id && global.DpAblage ? '<button type="button" class="vst-k" data-vbf="datei" data-vbf-datei="' + esc(x.datei_id) + '" data-vbf-name="' + esc(x.datei || 'Beleg') + '">Datei öffnen</button>' : '';
  }
  /** Abschnitt „Belege JJJJ im Abgleich mit ViVi“ (Reiter ViVi, Steuern › Belege je Jahr). */
  function belegeHtml(jahr) {
    if (!_stand || !_stand.verknuepft || einsteiger() || aktuelleEinstellung().modus === 'aus' || _key !== global._currentObjKey) return '';
    stil();
    var an = belegeFuehrt();
    var out = '<div class="vbf" data-vbf-jahr="' + jahr + '"><div class="vst-kopf"><span class="vst-marke">ViVi</span><b>Belege ' + jahr + ' im Abgleich</b>'
      + '<button type="button" class="vst-k" data-vbf="schalter" data-vbf-an="' + (an ? '0' : '1') + '">' + (an ? 'Belege in DealPilot führen' : 'Belege von ViVi führen lassen') + '</button></div>';
    if (!an) return out + '<p class="vst-satz">Belege führt DealPilot. Eingelesene Rechnungen gehen direkt in die Steuerjahre.</p></div>';
    var a = belegeJahr(_stand.steuer && (_stand.steuer[jahr] || _stand.steuer[String(jahr)]), eingang(), jahr);
    _letzteBelege[jahr] = a;
    var nehmbar = a.nurVivi.filter(function (v) { return v.offen && v.offen.length; });
    out += '<p class="vst-satz">Belege führt ViVi. Eingelesene Rechnungen stehen hier zum Abgleich und gehen nicht in die Steuerjahre, die Werte der Anlage V kommen aus ViVi. So zählt nichts doppelt. Zugeordnet wird über Betrag und Datum (bis 3 Tage Abstand) und, wenn vorhanden, die Rechnungsnummer.</p>';
    /* 1 · in DealPilot, fehlt in ViVi */
    out += '<div class="vbf-g"><b>In DealPilot, fehlt in ViVi (' + a.nurDp.length + ')</b>' + (a.nurDp.length ? a.nurDp.map(function (x) {
      var z = x.quelle === 'gebucht' ? '<small>Schon im Steuerjahr gebucht, aus ' + esc(x.datei || 'Beleg') + '. In ViVi erfassen.</small>' : '<small>In ViVi erfassen.</small>';
      var k = dateiKnopf(x) + (x.quelle === 'liste' ? '<button type="button" class="vst-k" data-vbf="weg" data-vbf-id="' + esc(x.id) + '" title="Den Beleg aus der Abgleichsliste nehmen. Die Datei bleibt in der Ablage.">aus der Liste nehmen</button>' : '');
      return belegZeile(x, z, k);
    }).join('') : '<p class="vbf-leer">Nichts. Alles, was in DealPilot eingelesen ist, steht auch in ViVi.</p>') + '</div>';
    /* 2 · in ViVi, fehlt in DealPilot */
    out += '<div class="vbf-g"><b>In ViVi, fehlt in DealPilot (' + a.nurVivi.length + ')</b>' + (a.nurVivi.length ? a.nurVivi.map(function (v, i) {
      var z = v.ohneZeile ? '<small>In ViVi noch keiner Zeile der Anlage V zugeordnet.</small>'
        : v.imJahr ? '<small>Steht schon im Steuerjahr ' + jahr + ' (' + esc(v.teile.map(function (t) { return t.label; }).join(', ')) + ').</small>'
        : '<small>' + esc(v.teile.map(function (t) { return t.label; }).join(', ')) + '</small>';
      var k = v.offen && v.offen.length ? '<button type="button" class="vst-k" data-vbf="nehmen" data-vbf-jahr="' + jahr + '" data-vbf-i="' + i + '">übernehmen</button>' : '';
      return belegZeile(v, z, k);
    }).join('') + (nehmbar.length > 1 ? '<div class="vst-fuss"><span></span><button type="button" class="vst-k gold" data-vbf="alle" data-vbf-jahr="' + jahr + '">alle übernehmen (' + nehmbar.length + ')</button></div>' : '')
      : '<p class="vbf-leer">Nichts. ViVi führt keinen Beleg, der hier fehlt.</p>') + '</div>';
    /* 3 · gleich */
    out += '<div class="vbf-g"><details' + (a.gleich.some(function (g) { return g.vivi.offen && g.vivi.offen.length; }) ? ' open' : '') + '><summary>Gleich (' + a.gleich.length + ')</summary>' + (a.gleich.length ? a.gleich.map(function (g, i) {
      var wie = g.stufe === 'rechnungsnr' ? 'über die Rechnungsnummer' : (g.tage ? 'Datum ' + g.tage + (g.tage === 1 ? ' Tag' : ' Tage') + ' auseinander' : 'gleiches Datum');
      var z = '<small>Zugeordnet ' + wie + '.' + (g.vivi.offen && g.vivi.offen.length ? ' Noch nicht im Steuerjahr ' + jahr + '.' : '') + '</small>';
      var k = dateiKnopf(g.dp) + (g.vivi.offen && g.vivi.offen.length ? '<button type="button" class="vst-k" data-vbf="nehmen-g" data-vbf-jahr="' + jahr + '" data-vbf-i="' + i + '">übernehmen</button>' : '');
      return belegZeile(Object.assign({}, g.dp, { absender: g.dp.absender || g.vivi.absender, rechnungsnr: g.dp.rechnungsnr || g.vivi.rechnungsnr }), z, k);
    }).join('') : '<p class="vbf-leer">Noch kein Beleg auf beiden Seiten.</p>') + '</details></div>';
    if (_stand.steuer && _stand.steuer[jahr] && !_stand.steuer[jahr].belege_liste) out += '<p class="vbf-leer">Rechnungsnummern aus ViVi kommen mit dem nächsten Abgleich.</p>';
    return out + '</div>';
  }
  doc.addEventListener('click', function (ev) {
    var b = ev.target && ev.target.closest ? ev.target.closest('[data-vbf]') : null;
    if (!b || b.hasAttribute('data-vbf-hinweis')) return;
    ev.preventDefault();
    var was = b.getAttribute('data-vbf'), j = Number(b.getAttribute('data-vbf-jahr'));
    if (was === 'schalter') { b.disabled = true; fuehrungSetzen(b.getAttribute('data-vbf-an') === '1'); return; }
    if (was === 'datei') { try { global.DpAblage.oeffnen(b.getAttribute('data-vbf-datei'), b.getAttribute('data-vbf-name')); } catch (e) {} return; }
    if (was === 'weg') { if (belegEntfernen(b.getAttribute('data-vbf-id'))) meldung('Aus der Abgleichsliste genommen'); return; }
    var a = _letzteBelege[j]; if (!a) return;
    var liste = was === 'alle' ? a.nurVivi : was === 'nehmen' ? [a.nurVivi[Number(b.getAttribute('data-vbf-i'))]] : was === 'nehmen-g' ? [(a.gleich[Number(b.getAttribute('data-vbf-i'))] || {}).vivi] : [];
    var n = uebernehmen(j, zeilenAusBelegen(liste.filter(Boolean)), false);
    if (n) meldung(n + ' Wert' + (n === 1 ? '' : 'e') + ' aus ViVi in das Steuerjahr ' + j + ' übernommen');
    geaendert();
  });

  /* v4040 · welche ViVi-Felder die grauen Werte im Reiter Steuer tragen (Feld der Anlage V -> Eingabefelder der Reiter) */
  var GRUNDLAGE = { einnahmen_km: ['nkm', 'ze_stp_monat', 'ist'], einnahmen_nk: ['nk_vorauszahlung'], schuldzinsen: ['d1', 'd1z', 'd1t', 'd2', 'd2z', 'd2t'],
    nk_umlf: ['hg_ul', 'grundsteuer'], nk_n_umlf: ['hg_nul'], afa: ['kp', 'makler_p', 'gest_p', 'notar_p', 'gba_p', 'baujahr'] };
  var GRUNDLAGE_NAME = { nkm: 'Kaltmiete', ze_stp_monat: 'Stellplatz', ist: 'Miete der Wohnungen', nk_vorauszahlung: 'Nebenkosten', d1: 'Darlehen', d1z: 'Zins', d1t: 'Tilgung',
    d2: 'Darlehen 2', d2z: 'Zins', d2t: 'Tilgung', hg_ul: 'Hausgeld umlagefähig', grundsteuer: 'Grundsteuer', hg_nul: 'Hausgeld nicht umlagefähig',
    kp: 'Kaufpreis', makler_p: 'Makler', gest_p: 'Grunderwerbsteuer', notar_p: 'Notar', gba_p: 'Grundbuch', baujahr: 'Baujahr' };
  /* ── Marke „ViVi“ im Reiter Steuer ──────────────────────────────── */
  function marken() {
    var box = $('yearly-tax-form-box'); if (!box) return;
    var E = eingang(); var H = (E && E.herkunft) || {};
    /* v4021 · gemessen 1179: die Bemerkungsfelder tragen dieselben data-year/data-field, die Marke stand doppelt */
    Array.prototype.forEach.call(box.querySelectorAll('input[data-year][data-field]:not(.ytf-bemerkung-input)'), function (inp) {
      var y = inp.getAttribute('data-year'), f = inp.getAttribute('data-field'), h = H['y' + y] && H['y' + y][f];
      var wrap = inp.parentNode, m = wrap && wrap.querySelector('.vivi-st-marke');
      var ov = (global._taxYearlyOverrides || {})['y' + y]; ov = ov && ov[f];
      var gilt = h && h.quelle === 'ViVi' && istZahl(ov) && Math.round(ov) === Math.round(h.betrag);
      if (!gilt) { if (m) m.remove(); return; }
      if (!m) { m = doc.createElement('span'); m.className = 'vivi-st-marke'; m.textContent = 'ViVi'; inp.insertAdjacentElement('afterend', m); stil(); }
      m.title = 'Aus ViVi übernommen am ' + datumText(h.am) + (h.stand ? ', Stand ViVi ' + datumText(h.stand) : '') + '. Eine Änderung von Hand nimmt die Marke weg.';
    });
    /* v4040 · Marcel 23.11.2026: „bei den ausgegrauten Werten, wenn die übernommen werden, steht ‚wird automatisch übernommen‘.
       Wenn das ViVi-Werte sind, dann bitte auch die Information, dass das aus ViVi übernommen wurde.“ Die grauen Werte rechnet
       DealPilot aus den Reitern. Stammt ihre Grundlage aus ViVi (gesperrtes Feld ohne eigene Angabe), sagt der Hinweis das. */
    var Fv = global.DpViviFelder, vv = null; try { vv = Fv && Fv.lesen ? Fv.lesen() : null; } catch (e) { vv = null; }
    Array.prototype.forEach.call(box.querySelectorAll('tr[data-ytf-feld] .ytf-readonly'), function (d) {
      var f = d.closest('tr').getAttribute('data-ytf-feld'), q = GRUNDLAGE[f] || [], namen = [];
      if (vv && vv.verknuepft && vv.felder) {
        Object.keys(vv.felder).forEach(function (id) {
          var k = id.replace(/^einheit\.\d+\./, '');
          if (q.indexOf(k) < 0 || Object.prototype.hasOwnProperty.call(vv.eigen || {}, id)) return;
          var n = GRUNDLAGE_NAME[k] || k; if (namen.indexOf(n) < 0) namen.push(n);
        });
      }
      var m = d.querySelector('.vivi-st-marke');
      if (!namen.length) { if (m) { m.remove(); d.title = 'Wird automatisch übernommen'; } return; }
      if (!m) { m = doc.createElement('span'); m.className = 'vivi-st-marke'; m.textContent = 'ViVi'; d.appendChild(m); stil(); }
      d.title = 'Aus ViVi übernommen' + (vv.stand ? ' am ' + datumText(String(vv.stand).slice(0, 10)) : '') + '. DealPilot rechnet den Wert aus ' + namen.join(', ') + '. Ändern bitte in ViVi.';
      m.title = d.title;
    });
  }

  /* ── Einstellung an der ViVi-Verbindung (js/vivi.js verbindungKarte) ── */
  function einstellungKarte(host) {
    if (!host) return;
    if (einsteiger()) { host.innerHTML = ''; return; }
    host.innerHTML = '<p class="hint">Lade Einstellung…</p>';
    einstellung(true).then(function (e) {
      if (!e) { host.innerHTML = ''; return; }
      var M = [['aus', 'Aus', 'DealPilot liest keine Steuerwerte aus ViVi.'], ['vorschlag', 'Als Vorschlag', 'Abweichungen erscheinen im Jahresabgleich, du übernimmst sie selbst.'], ['automatisch', 'Automatisch', 'Neue Belege und Jahreswerte gehen in offene Steuerjahre. Erklärte und beschiedene Jahre nie.']];
      host.innerHTML = '<div style="margin-top:14px;padding-top:12px;border-top:1px solid rgba(0,0,0,.08)"><b style="font-size:13.5px">Steuerjahre aus ViVi</b>' +
        '<p class="hint" style="margin:4px 0 8px">Belege, Kosten und Jahreswerte der Anlage V je Objekt und Jahr. Wähle, ob und wie sie in die Steuerjahre in DealPilot gehen.</p>' +
        M.map(function (x) { return '<label style="display:flex;gap:8px;align-items:flex-start;margin:4px 0;cursor:pointer"><input type="radio" name="vst-modus" value="' + x[0] + '"' + (e.modus === x[0] ? ' checked' : '') + ' style="margin-top:3px"><span><b>' + x[1] + '</b><br><span class="hint" style="font-size:11.5px">' + x[2] + '</span></span></label>'; }).join('') +
        '<div id="vst-kat" style="margin-top:8px;' + (e.modus === 'aus' ? 'display:none' : '') + '"><div class="hint" style="font-size:11px;letter-spacing:.08em;text-transform:uppercase;font-family:JetBrains Mono,ui-monospace,monospace;margin-bottom:4px">Übernehmen</div>' +
        (_kategorien || []).map(function (k) { return '<label style="display:flex;gap:8px;align-items:flex-start;margin:3px 0;cursor:pointer"><input type="checkbox" data-vst-kat="' + esc(k.id) + '"' + (e.kategorien[k.id] !== false ? ' checked' : '') + ' style="margin-top:3px"><span>' + esc(k.label) + '<br><span class="hint" style="font-size:11px">' + esc(k.hinweis || '') + '</span></span></label>'; }).join('') + '</div>' +
        '<div id="vst-gespeichert" class="hint" style="margin-top:6px;font-size:11px"></div></div>';
      var speichern = function () {
        var m = (host.querySelector('input[name="vst-modus"]:checked') || {}).value || 'vorschlag', kat = {};
        Array.prototype.forEach.call(host.querySelectorAll('[data-vst-kat]'), function (c) { kat[c.getAttribute('data-vst-kat')] = !!c.checked; });
        var kz = host.querySelector('#vst-kat'); if (kz) kz.style.display = m === 'aus' ? 'none' : '';
        api('/vivi/steuer-einstellung', { method: 'PUT', body: { modus: m, kategorien: kat } }).then(function (r) {
          _einst = r && r.einstellung; _einstP = Promise.resolve(_einst);
          if (_stand) _stand.steuer_einstellung = _einst;
          var g = host.querySelector('#vst-gespeichert'); if (g) g.textContent = 'Gespeichert. ' + (m === 'aus' ? '' : 'Gilt ab dem nächsten Abgleich mit ViVi.');
          _autoGelaufen = {};
          neuZeichnen();
        }).catch(function (x) { alert((x && x.message) || 'Speichern fehlgeschlagen.'); });
      };
      Array.prototype.forEach.call(host.querySelectorAll('input'), function (i) { i.onchange = speichern; });
    });
  }

  /* ── Ereignisse ─────────────────────────────────────────────────── */
  doc.addEventListener('click', function (ev) {
    var b = ev.target && ev.target.closest ? ev.target.closest('[data-vst]') : null;
    if (!b) return;
    ev.preventDefault();
    var was = b.getAttribute('data-vst'), j = Number(b.getAttribute('data-vst-jahr'));
    if (was === 'jahr') {
      /* den Jahresabgleich auf dasselbe Jahr stellen, sonst nur die Karte */
      var jb = doc.querySelector('[data-dp-ja-host] [data-ja-jahr="' + j + '"]');
      if (jb) { _vorgabeJahr = null; jb.click(); } else { _vorgabeJahr = j; neuZeichnen(); }
      return;
    }
    var a = _letzte[j] || abgleich(j);
    var zeilen = was === 'alle' ? a.zeilen : [a.zeilen[Number(b.getAttribute('data-vst-i'))]];
    var n = uebernehmen(j, zeilen, false);
    if (n) meldung(n + ' Wert' + (n === 1 ? '' : 'e') + ' aus ViVi in das Steuerjahr ' + j + ' übernommen');
  });
  global.addEventListener('dp:vivi-stand', function (ev) {
    var d = (ev && ev.detail) || {};
    _key = d.key || global._currentObjKey || null;
    _stand = d.stand || null;
    _vorgabeJahr = null;
    if (!_stand || !_stand.verknuepft) { neuZeichnen(); return; }
    frei().then(function (ok) { if (!ok) return; if (!_stand.steuer_einstellung) einstellung(); setTimeout(function () { automatisch(); neuZeichnen(); }, 600); });
  });
  global.addEventListener('dp:object-ready', function () { _stand = null; _key = null; setTimeout(neuZeichnen, 0); });
  global.addEventListener('dp:detailgrad', function () { neuZeichnen(); });
  /* Jahresabgleich und Reiter Steuer zeichnen neu: Karte und Marken nachziehen (gedrosselt) */
  var _mt = null;
  function spaeter() { if (_mt) return; _mt = setTimeout(function () { _mt = null; einhaengen(); marken(); }, 150); }
  function beobachten() {
    if (!doc.body || typeof MutationObserver === 'undefined') return;
    new MutationObserver(function (L) {
      for (var i = 0; i < L.length; i++) {
        var t = L[i].target;
        if (t && t.closest && (t.closest('[data-dp-ja-host]') || t.closest('#yearly-tax-form-box'))) { if (!(t.closest('[data-vivi-steuer]'))) { spaeter(); return; } }
      }
    }).observe(doc.body, { childList: true, subtree: true });
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', beobachten); else beobachten();

  global.DpViviSteuer = { VERSION: VERSION, kern: KERN, html: html, einhaengen: einhaengen, abgleich: abgleich, uebernehmen: uebernehmen, automatisch: automatisch,
    einstellungKarte: einstellungKarte, stand: function () { return _stand; }, jahre: jahreViVi,
    /* v5920 · Belege führt ViVi */ belegeFuehrt: belegeFuehrt, belegeHinweis: belegeHinweis, belegeMerken: belegeMerken, belegeDateien: belegeDateien, belegeHtml: belegeHtml, fuehrungSetzen: fuehrungSetzen };
})(typeof window !== 'undefined' ? window : globalThis);
