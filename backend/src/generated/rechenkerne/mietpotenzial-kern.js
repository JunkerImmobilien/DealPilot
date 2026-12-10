'use strict';
/* ════════════════════════════════════════════════════════════════════
   mietpotenzial-kern.js · v3075 / v3244 / v3246 — DIE ZULÄSSIGE MIETE, OHNE DOM
   ════════════════════════════════════════════════════════════════════
   Marcel 02.11.2026 (P1.1–P1.3, „setz das alles um"): der Quick-Check soll
   die rechtlich zulässige Miete nach drei Jahren zeigen — Kappungsgrenze,
   Vergleichsmiete, Sperrfrist — und darauf einen zweistufigen Zielkaufpreis.

   Die Regeln standen bis v3074 nur in js/potenzial.js (kappung(), mhTermine(),
   sollFuer(), vertragGrenzen(), umlage559()). Die Datei liest DOM, fetch und
   window._dpMfh und ist im Quick-Check-iframe nicht geladen. Statt einer
   zweiten Rechnung im iframe liegen die reinen Teile JETZT HIER, und
   potenzial.js ruft sie auf — EINE Rechnung für Objekt und Quick-Check
   (Benchmark design/Vorschläge/score-benchmark-p1.md, Abschnitt 4 Nr. 2).

   KEIN DOM, KEIN fetch, KEIN localStorage, KEINE Einstellung. Was die Rechnung
   braucht, kommt als Parameter: die Liste der Landesverordnungen (Daten aus
   js/data/kappungsgrenzen.json, geladen vom AUFRUFER), das heutige Datum, die
   Maßnahmenliste. Ohne `heute` gilt die Uhr - wie bisher in potenzial.js.

   Angebotsmiete und zulässige Bestandsmiete sind ZWEI Zahlen und werden nie
   gleichgesetzt: zulaessig() kennt nur Ist, Vergleichsmiete und Kappung;
   neuvermietung() rechnet die Marktmiete getrennt, gedeckelt durch die
   Mietpreisbremse, wo sie gilt.

   Prüfer: tools/mietpotenzial-pruefen.mjs, tools/mieterhoehung-termine-pruefen.mjs.
   ════════════════════════════════════════════════════════════════════ */
(function (g) {
  if (g.DpMietpotenzial) return;

  var PRAEFIX = { '01': 'SH', '02': 'HH', '03': 'NI', '04': 'HB', '05': 'NW', '06': 'HE', '07': 'RP', '08': 'BW',
                  '09': 'BY', '10': 'SL', '11': 'BE', '12': 'BB', '13': 'MV', '14': 'SN', '15': 'ST', '16': 'TH' };

  /* dieselbe Lesart wie potenzial.js bis v3074 (parseDe, wo es ihn gibt) */
  function zahl(v) {
    if (v == null) return 0;
    if (typeof v === 'number') return isFinite(v) ? v : 0;
    var s = String(v).trim(); if (!s) return 0;
    var n = (typeof g.parseDe === 'function') ? g.parseDe(s) : parseFloat(s.replace(/\./g, '').replace(',', '.'));
    return isFinite(n) ? n : 0;
  }
  function heuteYm() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }
  function heuteIso() { return new Date().toISOString().slice(0, 10); }
  function deDatum(iso) { return /^\d{4}-\d{2}-\d{2}$/.test(iso || '') ? iso.split('-').reverse().join('.') : ''; }
  function plusMonate(iso, n) {
    var m = /^(\d{4})-(\d{2})/.exec(iso || ''); if (!m) return null;
    var j = +m[1], mo = +m[2] - 1 + n; j += Math.floor(mo / 12); mo = ((mo % 12) + 12) % 12;
    return j + '-' + String(mo + 1).padStart(2, '0');
  }
  function mmjj(ym) { return /^\d{4}-\d{2}/.test(ym || '') ? ym.slice(5, 7) + '/' + ym.slice(0, 4) : ''; }
  function eur2(n) { return (n == null || !isFinite(n)) ? '—' : n.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €'; }

  /* ── Gemeinde in der Liste der Landesverordnungen ────────────────────
     Vorrang hat die AGS (Objekt, über den Marktbericht-Dienst). Der Quick-Check
     kennt keine AGS - er sucht über Land (aus der PLZ) und Ortsnamen; das steht
     im Ergebnis (`zuordnung: 'ortsname'`), damit es im Text gesagt wird. */
  function norm(s) {
    return String(s || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
      .replace(/\(.*?\)/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
  }
  /* v3083 · der Ortsname ohne Lage-Zusatz (im/i/am/a/an/ob/bei/in/vor/v d … und Klammern sind in norm() schon weg) */
  function stamm(n) {
    var w = String(n || '').split(' '), out = [];
    for (var i = 0; i < w.length; i++) { if (i > 0 && /^(im|i|am|a|an|ob|bei|in|vor|v|d|der|dem|den|o|ostfriesland|westf|westfalen|oldb|oldenburg|schwarzwald|wald|harz|thueringen|holstein|hessen|pfalz|breisgau|br|main|m|oder|saale|lahn|neckar|rhein|donau|elbe|weser|ruhr|sieg|mosel|nahe|kreis|stadt|st)$/.test(w[i])) break; out.push(w[i]); }
    return out.join(' ');
  }
  function gemeindeFinden(daten, ort) {
    ort = ort || {};
    var a = String(ort.ags || '').replace(/\D/g, '');
    var out = { land: null, L: null, g: null, zuordnung: null, fehlt: null };
    if (!daten || !daten.laender) { out.fehlt = 'liste'; return out; }
    if (a.length === 8) {
      out.land = PRAEFIX[a.slice(0, 2)] || null; out.L = out.land ? daten.laender[out.land] : null;
      if (!out.L) { out.fehlt = 'land'; return out; }
      out.g = (Array.isArray(out.L.gemeinden) ? out.L.gemeinden : []).filter(function (x) { return x && x.ags === a; })[0] || null;
      out.zuordnung = 'ags';
      return out;
    }
    var land = String(ort.land || '').toUpperCase(), name = norm(ort.ort);
    if (!land || !name) { out.fehlt = 'gemeinde'; return out; }
    out.land = land; out.L = daten.laender[land] || null;
    if (!out.L) { out.fehlt = 'land'; return out; }
    var liste = Array.isArray(out.L.gemeinden) ? out.L.gemeinden : [];
    var gleich = liste.filter(function (x) { return x && norm(x.name) === name; });
    if (!gleich.length) gleich = liste.filter(function (x) { return x && norm(x.name).indexOf(name + ' ') === 0; });
    /* v3083 · Namensstamm: „Freiburg im Breisgau“ gegen „Freiburg i. Br.“, „Frankfurt am Main“ gegen
       „Frankfurt a.M.“, „Halle“ gegen „Halle (Saale)“. Gemessen 02.11.2026: 59 von 821 Gemeinden der
       Verordnungen tragen einen Zusatz; Freiburg fiel über den Ortsnamen auf „20 %, keine Bremse“. Nur
       eindeutig je Land, sonst mehrdeutig (bitte prüfen). */
    if (!gleich.length) { var st = stamm(name); if (st) gleich = liste.filter(function (x) { return x && stamm(norm(x.name)) === st; }); }
    out.g = gleich.length === 1 ? gleich[0] : null;
    out.mehrdeutig = gleich.length > 1;
    out.zuordnung = 'ortsname';
    return out;
  }
  function voKurz(voll) {
    voll = String(voll || ''); var kl = /\(([^)]+)\)/.exec(voll);
    if (kl && /^\s*(§|\d)/.test(kl[1])) kl = null;   /* v3084b: „(§ 1)“ ist kein Kurzname (NI Mietpreisbremse) */
    return kl ? kl[1].split(/\s[–—-]\s/)[0] : voll.split(' vom ')[0];
  }

  /* ── Kappungsgrenze (§ 558 Abs. 3 BGB) ──────────────────────────────
     Bis v3074 potenzial.js kappung(ags); Texte wörtlich übernommen.
     opt: { eigen_pct: 15|20, heute: 'JJJJ-MM-TT' } */
  function kappungAus(daten, ort, opt) {
    opt = opt || {};
    var eigen = zahl(opt.eigen_pct);
    if (eigen === 15 || eigen === 20) return { pct: eigen, herkunft: 'eigen', pruefen: false, text: 'Kappungsgrenze ' + eigen + ' % in 3 Jahren (eigene Angabe).' };
    var std = function (warum) {
      return { pct: 20, herkunft: 'auffang', pruefen: true,
        text: 'Kappungsgrenze 20 % in 3 Jahren (§ 558 Abs. 3 BGB). ' + warum.charAt(0).toUpperCase() + warum.slice(1) + ', bitte prüfen.' };   /* v3840 · Punkt statt Gedankenstrich */
    };
    var f = gemeindeFinden(daten, ort);
    if (f.fehlt === 'liste') return std('die Liste der Landesverordnungen liegt nicht vor');
    if (f.fehlt === 'gemeinde') return std('Gemeinde noch nicht ermittelt');
    if (f.fehlt === 'land') return std('Land nicht in der Liste');
    var L = f.L, g2 = f.g;
    var heute = /^\d{4}-\d{2}-\d{2}$/.test(opt.heute || '') ? opt.heute : heuteIso();
    var std2 = Number(daten.standard_kappung_pct) || 20;
    var vo = voKurz(L.verordnung);
    var pruef = L.unsicher ? ' — Landesliste unsicher, bitte prüfen.' : '.';
    var perName = f.zuordnung === 'ortsname' ? ' (Zuordnung über den Ortsnamen)' : '';
    /* `zuordnung` nur beim Ortsnamen - per AGS bleibt das Ergebnis Byte fuer Byte wie bis v3074 */
    var mit = function (r) { if (f.zuordnung === 'ortsname') r.zuordnung = 'ortsname'; return r; };
    /* Die Liste vereinigt Kappung und Mietpreisbremse: ein Eintrag mit
       kappung15 = false ist KEINE 15-%-Gemeinde. */
    if (g2 && g2.kappung15) {
      var bis = g2.kappung_gueltig_bis || L.gueltig_bis || null;
      if (bis && bis < heute) {
        return mit({ pct: std2, herkunft: 'ausgelaufen', pruefen: true, url: L.url || null,
          text: 'Kappungsgrenze ' + std2 + ' % in 3 Jahren: die Verordnung (' + vo + ') ist am ' + deDatum(bis) + ' ausgelaufen, bitte prüfen.' });
      }
      return mit({ pct: 15, herkunft: 'verordnung', pruefen: !!L.unsicher, url: L.url || null, verordnung: vo,
        text: 'Kappungsgrenze 15 % in 3 Jahren: ' + (g2.name || 'die Gemeinde') + ' steht in der ' + vo
          + (L.fundstelle ? ' (' + L.fundstelle + (bis ? ', gültig bis ' + deDatum(bis) : '') + ')' : '') + perName + pruef });
    }
    if (f.mehrdeutig) {
      return mit({ pct: std2, herkunft: 'gesetz', pruefen: true,
        text: 'Kappungsgrenze ' + std2 + ' % in 3 Jahren: der Ortsname passt auf mehrere Gemeinden der Landesverordnung — bitte prüfen oder eigene Angabe.' });
    }
    /* v3081 · Marcel 02.11.2026: „warum, und keine Quelle“. Die 20 % setzt nicht DealPilot,
       sondern das Gesetz (§ 558 Abs. 3 Satz 1 BGB) - die Verordnung, in der die Gemeinde
       NICHT steht, wird mit Link genannt. */
    return mit({ pct: std2, herkunft: 'gesetz', pruefen: !!L.unsicher, url: L.url || null, verordnung: vo,
      text: 'Kappungsgrenze ' + std2 + ' % in 3 Jahren (gesetzliche Grenze, § 558 Abs. 3 Satz 1 BGB): die Gemeinde steht nicht in der ' + vo + perName
        + (L.unsicher ? ' — Landesliste unsicher, bitte prüfen.' : '. Eigene Angabe möglich.') });
  }

  /* ── Mietpreisbremse (§ 556d Abs. 1 BGB) ────────────────────────────
     Bis v3074 potenzial.js mietpreisbremse(ags); Texte wörtlich übernommen. */
  function mietpreisbremseAus(daten, ort, opt) {
    opt = opt || {};
    var leer = function (warum) { return { gilt: null, pruefen: true, text: 'Mietpreisbremse: ' + warum + ', bitte prüfen.' }; };
    var f = gemeindeFinden(daten, ort);
    if (f.fehlt === 'liste') return leer('die Liste der Landesverordnungen liegt nicht vor');
    if (f.fehlt === 'gemeinde') return leer('Gemeinde noch nicht ermittelt');
    if (f.fehlt === 'land') return leer('Land nicht in der Liste');
    var L = f.L, g2 = f.g;
    var heute = /^\d{4}-\d{2}-\d{2}$/.test(opt.heute || '') ? opt.heute : heuteIso();
    var V = L.mietpreisbremse_verordnung || {};
    var vo = voKurz(V.verordnung || L.verordnung);
    if (g2 && g2.mietpreisbremse) {
      var bis = g2.mietpreisbremse_gueltig_bis || V.gueltig_bis || L.gueltig_bis || null;
      if (bis && bis < heute) return { gilt: null, pruefen: true, bis: bis, herkunft: 'ausgelaufen',
        text: 'Mietpreisbremse: die Verordnung (' + vo + ') ist am ' + deDatum(bis) + ' ausgelaufen, bitte prüfen.' };
      return { gilt: true, pruefen: !!L.unsicher, bis: bis, verordnung: vo, url: V.url || L.url || null, name: g2.name || '',
        text: 'Mietpreisbremse gilt' + (bis ? ' bis ' + deDatum(bis) : '') + ' (' + vo + ')' + (L.unsicher ? ' — Landesliste unsicher, bitte prüfen.' : '.') };
    }
    if (f.mehrdeutig) return leer('der Ortsname passt auf mehrere Gemeinden der Landesverordnung');
    return { gilt: false, pruefen: !!L.unsicher, url: V.url || L.url || null, verordnung: vo,   /* v3081: Quelle mitgeben */
      text: 'Keine Mietpreisbremse: die Gemeinde steht nicht in der ' + vo + (L.unsicher ? ' — Landesliste unsicher, bitte prüfen.' : '.') };
  }

  /* ── v3028 · TERMINE EINER MIETERHÖHUNG: verlangbar ab · wirksam ab ────
     Wörtlich aus potenzial.js (dort steht die Herleitung mit Gesetzeswortlaut).
       § 558 Abs. 1 S. 2 · § 558b Abs. 1 · § 559b Abs. 2 · § 557b Abs. 3 BGB */
  var TERMIN_REGEL = {
    '558':  { plus: 3, warte: 12, norm: '§ 558b Abs. 1 BGB', warte_norm: '§ 558 Abs. 1 Satz 2 BGB' },
    '559':  { plus: 3, warte: 0,  norm: '§ 559b Abs. 2 BGB', warte_norm: null },
    '557b': { plus: 2, warte: 10, norm: '§ 557b Abs. 3 BGB', warte_norm: '§ 557b Abs. 2 BGB' }
  };
  /** Erster Tag, ab dem die Erhöhung geschuldet ist, bei Zugang am Tag `zugang` ('JJJJ-MM-TT'). */
  function wirksamNachZugang(zugang, art) {
    var R = TERMIN_REGEL[art] || TERMIN_REGEL['558'];
    var ym = plusMonate(String(zugang || ''), R.plus);
    return ym ? ym + '-01' : null;
  }
  function mhTermine(o) {
    o = o || {};
    var art = TERMIN_REGEL[o.art] ? o.art : '558', R = TERMIN_REGEL[art];
    var heute = /^\d{4}-\d{2}/.test(o.heute || '') ? String(o.heute).slice(0, 7) : heuteYm();
    var letzte = /^\d{4}-\d{2}/.test(o.letzte || '') ? String(o.letzte).slice(0, 7) : null;
    var frueh = letzte && R.warte ? plusMonate(letzte, R.warte) : heute;
    var verl = frueh > heute ? frueh : heute;
    var sofort = verl <= heute;
    var wirk = plusMonate(verl, R.plus);
    var eigen = /^\d{4}-\d{2}/.test(o.wirksam_eigen || '') ? String(o.wirksam_eigen).slice(0, 7) : null;
    var hinweis = null;
    if (eigen) {
      if (eigen < heute) eigen = heute;
      if (eigen < wirk) hinweis = 'dein Termin ' + mmjj(eigen) + ' liegt vor dem frühesten Wirksamwerden (' + mmjj(wirk) + ', ' + R.norm + ') – er gilt nur, wenn das Schreiben schon zugegangen ist';
      wirk = eigen;
    }
    var r = { art: art, verlangbar_ab: verl, verlangbar_sofort: sofort, wirksam_ab: wirk, norm: R.norm,
      zugang_angenommen: sofort && !eigen, letzte_fehlt: !letzte && !!R.warte, eigene_angabe: !!eigen, hinweis: hinweis };
    r.text = 'verlangbar ab ' + (sofort ? 'sofort' : mmjj(verl)) + ' · wirksam ab ' + mmjj(wirk);
    r.grund = eigen ? 'eigene Angabe' : (sofort ? 'Zugang heute angenommen, ' : 'bei Zugang im ' + mmjj(verl) + ', ') + R.norm;
    r.sperre = r.letzte_fehlt ? 'letzte Erhöhung nicht eingetragen, Sperrfrist (' + R.warte_norm + ') nicht geprüft' : null;
    r.text_lang = r.text + ' (' + r.grund + ')' + (r.sperre ? ' – ' + r.sperre : '');
    return r;
  }
  function umlage559(liste, istM, wfl) {
    /* v3001 · § 559 Abs. 2 BGB: Erhaltungsanteil (`erh`, %) nicht umlagefähig; Renovierung nie.
       v3064 · ohne eingetragenen Erhaltungsanteil 0 % abgezogen - gezählt, damit es gesagt wird. */
    var k = (liste || []).filter(function (m) { return m.bewohnt && m.id !== 'renovierung'; }).reduce(function (a, m) {
      var e = Math.min(100, Math.max(0, zahl(m.erh))); return a + zahl(m.k) * (1 - e / 100); }, 0);
    if (!(k > 0) || !(wfl > 0)) return { monat: 0, kosten: 0 };
    var roh = k * 0.08 / 12;
    var kappeQm = (istM > 0 && istM / wfl < 7) ? 2 : 3;
    var deckel = kappeQm * wfl;
    var ohneErh = (liste || []).filter(function (m) { return m.bewohnt && m.id !== 'renovierung' && (m.erh == null || String(m.erh).trim() === ''); }).length;
    return { monat: Math.min(roh, deckel), kosten: k, gedeckelt: roh > deckel, kappe_qm: kappeQm, ohne_erh: ohneErh };
  }
  /* v3016t · Staffel- und Indexmiete, Gewerbe: §§ 558/559 nicht anwendbar (Herleitung in potenzial.js). */
  function vertragGrenzen(e) {
    var art = String((e && e.mv_art) || '').toLowerCase();
    if (art === 'staffel') return { art: art, s558: false, s559: false, text: 'Staffelmiete: Erhöhungen nach §§ 558 bis 559b BGB sind während der Staffel ausgeschlossen (§ 557a Abs. 2 BGB) – die Miete steigt nur nach den vereinbarten Staffeln. Die nächste Staffel trägst du als Soll-Miete ein.' };
    if (art === 'index') return { art: art, s558: false, s559: false, text: 'Indexmiete: keine Erhöhung bis zur Vergleichsmiete (§ 557b Abs. 2 BGB); eine Modernisierungsumlage nur für Maßnahmen, die der Vermieter nicht zu vertreten hat (z. B. gesetzliche Pflicht) – deshalb hier nicht eingerechnet. Die Indexanpassung trägst du als Soll-Miete ein.' };
    if (art === 'gewerbe' || (e && e.art === 'gewerbe')) return { art: 'gewerbe', s558: false, s559: false, text: 'Gewerbemiete: §§ 558 und 559 BGB gelten nur für Wohnraum – Erhöhungen richten sich nach dem Vertrag. Eine vereinbarte Anpassung trägst du als Soll-Miete ein.' };
    return { art: art, s558: true, s559: true, text: '' };
  }

  /**
   * Soll-Miete einer Wohnung (€/Monat) samt Herkunft — die nächste Erhöhung.
   * e:   { ist, wfl, status, soll, soll_ab, vgl_qm, mv_art, mv_letzte_erhoehung, mv_letzte_erhoehung_betrag, massnahmen }
   * ctx: { kapp: {pct,text}, vgl_qm, vgl_herkunft, heute: 'JJJJ-MM', massnahmenVon: function(e) -> [] }
   * Wörtlich aus potenzial.js sollFuer() (bis v3074); neu sind nur ctx.heute und
   * ctx.massnahmenVon (potenzial.js gibt seine Katalog-Auflösung herein).
   */
  function sollFuer(e, ctx) {
    ctx = ctx || {};
    var mVon = typeof ctx.massnahmenVon === 'function' ? ctx.massnahmenVon
      : function (x) { return x && Array.isArray(x.massnahmen) ? x.massnahmen : []; };
    var heuteM = /^\d{4}-\d{2}/.test(ctx.heute || '') ? String(ctx.heute).slice(0, 7) : null;
    var ist = zahl(e.ist), wfl = zahl(e.wfl);
    var r = { miete: null, herkunft: null, grenze: null, ab: null, ab_text: '', hinweise: [] };
    if (e.status === 'leer' || !(ist > 0)) { r.grund = 'leer'; return r; }
    var vg = vertragGrenzen(e);
    var u = vg.s559 ? umlage559(mVon(e), ist, wfl) : { monat: 0, kosten: 0 };
    if (!vg.s559 && mVon(e).some(function (m) { return m.bewohnt; })) r.hinweise.push('Umlage nicht eingerechnet – ' + vg.text);
    if (!vg.s558) {
      var eig = zahl(e.soll);
      /* v3244 · die eigene Soll-Angabe ist hier die VERTRAGLICHE Erhöhung (Staffel, Index, Gewerbe),
         keine nach § 558 BGB. miete bleibt die Gesamt-Soll-Miete (Zielbild, Summen); der § 558-Anteil
         ist Ist. teil558() und teilVertrag() trennen beides an EINER Stelle für alle Aufrufer. */
      if (eig > 0) { r.miete = eig; r.herkunft = 'eigene Angabe (' + (VERTRAG_NORM[vg.art] || 'Vertrag') + ')'; r.vertrag = vg.art; r.vertrag_monat = eig; r.vertrag_text = vg.text;
        if (eig < ist - 0.004) unterIst(eig);   /* v7380 */
        return r; }
      r.grund = vg.text; r.vertrag = vg.art; return r;
    }
    /* v7380 · SOLL NIE UNTER IST (Marcel 10.12.2026: „Weniger kann es nicht werden, außer ich habe ein Haus, wo ich extrem
       übervermietet habe schon. Aber das nehmen wir erstmal nicht an.“) Eine eigene Soll-Angabe unter der heutigen Miete
       zählt als heutige Miete, mit Hinweis. Gerechnete Werte lagen nie darunter (zulaessig, m558 = max(ist, …)). */
    function unterIst(eig) {
      r.eigen_soll = eig; r.unter_ist = true; r.miete = ist;
      if (r.vertrag_monat != null) r.vertrag_monat = ist;
      r.herkunft = (r.herkunft || 'eigene Angabe') + ', unter der heutigen Miete, gerechnet mit der heutigen Miete';
      r.hinweise.push('eigene Soll-Miete ' + eur2(eig) + ' liegt unter der heutigen Miete (' + eur2(ist) + '), gerechnet wird mit der heutigen Miete');
    }
    var letzte = String(e.mv_letzte_erhoehung || '');
    var eigAb = /^\d{4}-\d{2}/.test(e.soll_ab || '') ? String(e.soll_ab).slice(0, 7) : null;
    function termineSetzen(art) {
      var t = mhTermine({ art: art, letzte: letzte, wirksam_eigen: eigAb, heute: heuteM });
      r.termine = t; r.ab = t.wirksam_ab; r.verlangbar_ab = t.verlangbar_ab;
      r.ab_text = t.text;
      r.ab_herkunft = (eigAb ? 'wirksam ab: eigene Angabe' : t.grund)
        + (art === '558' && letzte ? '; verlangbar frühestens ein Jahr nach der letzten Erhöhung (§ 558 Abs. 1 Satz 2 BGB)' : '')
        + (t.sperre ? '; ' + t.sperre : '');
      if (t.hinweis && r.hinweise.indexOf(t.hinweis) < 0) r.hinweise.push(t.hinweis);
    }
    termineSetzen('558');
    var ab = r.ab;
    /* v2545 · DREI-JAHRES-ANRECHNUNG (§ 558 Abs. 3 BGB): die Kappungsgrenze gilt auf die
       Miete drei Jahre vor dem Wirksamwerden; eine Erhöhung in diesem Fenster wird abgezogen. */
    var basisK = ist;
    var betragL = zahl(e.mv_letzte_erhoehung_betrag);
    var imFenster = /^\d{4}-\d{2}/.test(letzte) && letzte.slice(0, 7) > plusMonate(ab || heuteM || heuteYm(), -36);
    if (imFenster && betragL > 0 && betragL < ist) {
      basisK = ist - betragL; r.kapp_basis = basisK; r.kapp_angerechnet = betragL;
    } else if (imFenster && !(betragL > 0)) {
      r.hinweise.push('die letzte Erhöhung liegt in den drei Jahren der Kappungsgrenze — ihre Höhe eintragen, sonst ist der Spielraum zu groß gerechnet');
    }
    var eigen = zahl(e.soll);
    if (eigen > 0) {
      r.miete = eigen; r.herkunft = 'eigene Angabe';
      if (eigen < ist - 0.004) { unterIst(eigen); return r; }   /* v7380 */
      var kc = ctx.kapp && ctx.kapp.pct ? basisK * (1 + ctx.kapp.pct / 100) + u.monat : null;
      /* v3246 · Marcel 09.11.2026: die eigene Soll-Miete bei normalem Vertrag ist als § 558-Wert auf die
         Kappungsgrenze BEGRENZT (bis v3245 nur ein Hinweis, gerechnet wurde mit der vollen Angabe).
         Der Teil darüber ist keine Erhöhung nach § 558 - er steht als ueber_kappung an der Einheit. */
      if (kc && eigen > kc + 0.5) {
        var kcR = Math.max(ist, Math.round(kc * 100) / 100);
        r.miete = kcR; r.herkunft = 'eigene Angabe, auf die Kappungsgrenze begrenzt';
        r.eigen_soll = eigen; r.ueber_kappung = Math.round((eigen - kcR) * 100) / 100;
        r.grenze = 'Kappungsgrenze ' + ctx.kapp.pct + ' %' + (r.kapp_angerechnet ? ' (letzte Erhöhung angerechnet)' : '');
        if (u.monat > 0) r.umlage559 = u;
        r.hinweise.push('eigene Soll-Miete ' + eur2(eigen) + ' liegt über der Kappungsgrenze (' + ctx.kapp.pct + ' % in 3 Jahren) — als Erhöhung nach § 558 BGB höchstens '
          + eur2(kcR) + '; der Teil darüber (' + eur2(r.ueber_kappung) + '/Monat) ist keine Erhöhung nach § 558');
      }
      /* v3249 · § 558 endet an der ortsüblichen Vergleichsmiete. Liegt eine BELEGTE Vergleichsmiete vor (eigene
         Angabe, Mietspiegel, amtliche Mietpreisübersicht), ist auch die eigene Soll-Miete darauf begrenzt
         (gemessen Staging 09.11.: Bismarckstr. Whg 1 eigene Soll 1.010 € über Mietspiegel × Fläche).
         Bei der Schätzung aus Angebotsmieten nur ein Hinweis - die eigene Angabe kann genauer sein. */
      var vglE = zahl(e.vgl_qm) || zahl(ctx.vgl_qm);
      var artE = zahl(e.vgl_qm) ? 'eigen' : (ctx.vgl_art || '');
      if (vglE > 0 && wfl > 0 && r.miete > Math.max(ist, vglE * wfl + u.monat) + 0.5) {
        var vgR = Math.round(Math.max(ist, vglE * wfl + u.monat) * 100) / 100;
        if (artE && artE !== 'angebot_abschlag' && artE !== 'marktmiete') {
          if (r.eigen_soll == null) r.eigen_soll = eigen;
          r.ueber_vergleichsmiete = Math.round((r.miete - vgR) * 100) / 100;
          r.miete = vgR; r.herkunft = 'eigene Angabe, auf die Vergleichsmiete begrenzt'; r.grenze = 'Vergleichsmiete';
          if (u.monat > 0) r.umlage559 = u;
          r.hinweise.push('eigene Soll-Miete ' + eur2(eigen) + ' liegt über der ortsüblichen Vergleichsmiete ('
            + eur2(vglE) + '/m²) — als Erhöhung nach § 558 BGB höchstens ' + eur2(vgR) + '; darüber nur mit Gutachten oder drei Vergleichswohnungen');
        } else if (artE === 'angebot_abschlag' || artE === 'marktmiete') {   /* ohne Art (alte Aufrufer): unverändert */
          r.hinweise.push('eigene Soll-Miete liegt über der geschätzten Vergleichsmiete (' + eur2(vglE) + '/m², aus Angebotsmieten) — mit Mietspiegel, Vergleichswohnungen oder Gutachten belegen');
        }
      }
      return r;
    }
    var vgl = zahl(e.vgl_qm) || zahl(ctx.vgl_qm);
    var m558 = ist, kappe;
    if (vgl > 0 && wfl > 0) {
      var ziel = vgl * wfl;
      kappe = basisK * (1 + ((ctx.kapp && ctx.kapp.pct) || 20) / 100);
      m558 = Math.max(ist, Math.min(ziel, kappe));
      r.grenze = (kappe < ziel) ? 'Kappungsgrenze ' + ((ctx.kapp && ctx.kapp.pct) || 20) + ' %' + (r.kapp_angerechnet ? ' (letzte Erhöhung angerechnet)' : '') : 'Vergleichsmiete';
      r.vgl_qm = vgl; r.vgl_herkunft = zahl(e.vgl_qm) ? 'eigene Angabe' : (ctx.vgl_herkunft || 'am Objekt');
      /* v3246 · Art der Quelle und ihre Hinweise (Mietspiegel-Spanne, Vermutungswirkung, Schätzung aus
         Angebotsmieten) - nur gesetzt, wenn der Aufrufer sie kennt; die Prüfsumme der übrigen bleibt */
      if (zahl(e.vgl_qm)) r.vgl_quelle_art = 'eigen';
      else {
        if (ctx.vgl_art) r.vgl_quelle_art = ctx.vgl_art;
        if (ctx.vgl_hinweise && ctx.vgl_hinweise.length) r.vgl_hinweise = ctx.vgl_hinweise.slice();
        if (ctx.vgl_ms) r.ms = ctx.vgl_ms;
      }
    }
    /* v3356 · Prüfung 13.11.2026 B2: eine Erhöhung beginnt bei einem vollen Euro (Westerfeldstr. 146, Whg. 1: Grenze
       590,10 € bei 590 € Ist gab „verlangbar ab sofort“ und eine Stufe „+0 €“). Unter 1 € ist es kein Spielraum. */
    if (m558 < ist + 1 && !(u.monat > 0)) {
      r.grund = !(vgl > 0) ? 'Keine Vergleichsmiete eingetragen.'
        : (kappe < ist + 1 && vgl * wfl >= ist + 1) ? 'Die Kappungsgrenze ist durch die letzte Erhöhung ausgeschöpft.'
        : 'Die Miete liegt schon an der Vergleichsmiete.';
      return r;
    }
    r.miete = Math.round((m558 + u.monat) * 100) / 100;
    r.herkunft = u.monat > 0 ? (m558 > ist ? 'gerechnet (§ 558 und § 559)' : 'gerechnet (§ 559)') : 'gerechnet (§ 558)';
    if (u.monat > 0) r.umlage559 = u;
    /* v3028 · nur Modernisierungsumlage: keine Jahressperre, wirksam nach § 559b Abs. 2 */
    if (u.monat > 0 && !(m558 > ist)) termineSetzen('559');
    return r;
  }

  /* v3244 · DIE SOLL-MIETE IN IHRE TEILE (Prüfer-Befund 09.11.2026: soll558 beachtete die Vertragsart
     nicht - Gohliser Str. 42 Whg 2, 3, 7, 8, 12 und Parkstr. 9 Whg 1 wiesen eine Staffel-/Index-
     erhöhung als § 558 aus, obwohl § 557a Abs. 2 / § 557b Abs. 2 BGB ihn ausschließen).
     s = Ergebnis von sollFuer(), ist = Ist-Miete €/Monat.
     teil558:     Miete nach § 558 BGB ohne Umlage § 559 - bei Staffel/Index/Gewerbe IMMER Ist.
     teilVertrag: die vertragliche Erhöhung (eigene Soll-Angabe) als eigener Posten; null ohne Vertragsart. */
  function teil558(s, ist) {
    ist = zahl(ist);
    if (!s || s.miete == null || s.vertrag) return ist;
    var u = s.umlage559 && s.umlage559.monat > 0 ? s.umlage559.monat : 0;
    return Math.max(ist, s.miete - u);
  }
  var VERTRAG_NORM = { staffel: 'Staffelmiete, § 557a BGB', index: 'Indexmiete, § 557b BGB', gewerbe: 'Gewerbemietvertrag' };
  function teilVertrag(s, ist) {
    if (!s || !s.vertrag) return null;
    var m = zahl(s.vertrag_monat);
    return { art: s.vertrag, monat: m > 0 ? m : null, plus: m > zahl(ist) ? Math.round((m - zahl(ist)) * 100) / 100 : 0,
      norm: VERTRAG_NORM[s.vertrag] || 'Mietvertrag', text: s.vertrag_text || s.grund || vertragGrenzen({ mv_art: s.vertrag }).text };
  }

  /**
   * v3075 · ZULÄSSIGE BESTANDSMIETE NACH DREI JAHREN (P1.1/P1.2).
   * p: { ist: €/Monat, wfl: m², vgl_qm: €/m² (ortsübliche Vergleichsmiete, leer = unbekannt),
   *      kappung_pct: 15|20, letzte: 'JJJJ-MM' (letzte Erhöhung), letzte_betrag: €/Monat,
   *      mv_art: ''|'staffel'|'index'|'gewerbe', heute: 'JJJJ-MM' }
   * Regel (§ 558 BGB): höchstens die Vergleichsmiete und höchstens Ist × (1 + Kappung),
   * nie unter Ist. Am Ende der drei Jahre liegt das Drei-Jahres-Fenster der Kappung ganz in
   * der Zukunft - Grundlage ist deshalb die HEUTIGE Miete; eine frühere Erhöhung verschiebt
   * nur den Termin (Sperrfrist § 558 Abs. 1), nicht die Höhe. Ohne Vergleichsmiete rechnet
   * nur die Kappung - mit dem Satz, dass die echte Grenze darunter liegen kann.
   * Gibt auch die NÄCHSTE Erhöhung (sollFuer) mit ihren Terminen zurück.
   */
  function zulaessig(p) {
    p = p || {};
    var ist = zahl(p.ist), wfl = zahl(p.wfl), vgl = zahl(p.vgl_qm);
    var k = zahl(p.kappung_pct); if (k !== 15 && k !== 20) k = 20;
    var heute = /^\d{4}-\d{2}/.test(p.heute || '') ? String(p.heute).slice(0, 7) : heuteYm();
    var r = { ist_monat: ist, ist_jahr: ist * 12, kappung_pct: k, vgl_qm: vgl > 0 ? vgl : null,
      miete_monat: ist, miete_jahr: ist * 12, plus_pct: 0, grund: null, grund_text: '', hinweise: [], bis: plusMonate(heute, 36) };
    if (!(ist > 0)) { r.grund = 'keine_miete'; r.grund_text = 'Keine Ist-Miete eingetragen.'; return r; }
    var vg = vertragGrenzen({ mv_art: p.mv_art });
    if (!vg.s558) { r.grund = 'vertrag'; r.grund_text = vg.text; return r; }
    var kappe = ist * (1 + k / 100);
    var ziel = (vgl > 0 && wfl > 0) ? vgl * wfl : null;
    var m;
    if (ziel == null) {
      m = kappe; r.grund = 'kappung'; r.vgl_fehlt = true;
      r.grund_text = 'Kappungsgrenze ' + k + ' % in 3 Jahren (§ 558 Abs. 3 BGB). Die ortsübliche Vergleichsmiete ist nicht eingetragen — gerechnet unter der Annahme, dass sie mindestens so hoch liegt; liegt sie darunter, ist sie die Grenze.';
    } else if (ziel < ist + 1) {   /* v3356 · B2: unter 1 € keine Erhöhung */
      m = ist; r.grund = 'vergleichsmiete_erreicht';
      r.grund_text = 'Die Miete liegt schon an oder über der ortsüblichen Vergleichsmiete (' + eur2(vgl) + '/m²) — keine Erhöhung nach § 558 BGB.';
    } else if (kappe < ziel) {
      m = kappe; r.grund = 'kappung';
      r.grund_text = 'Kappungsgrenze ' + k + ' % in 3 Jahren (§ 558 Abs. 3 BGB) — die Vergleichsmiete (' + eur2(vgl) + '/m²) läge höher.';
    } else {
      m = ziel; r.grund = 'vergleichsmiete';
      r.grund_text = 'Ortsübliche Vergleichsmiete ' + eur2(vgl) + '/m² (§ 558 Abs. 1 BGB) — die Kappungsgrenze ' + k + ' % läge höher.';
    }
    r.miete_monat = Math.round(m * 100) / 100;
    r.miete_jahr = Math.round(m * 12 * 100) / 100;
    r.plus_pct = (m / ist - 1) * 100;
    /* Termin der ersten Erhöhung: Sperrfrist § 558 Abs. 1 Satz 2, Wirksamkeit § 558b Abs. 1 */
    var t = mhTermine({ art: '558', letzte: p.letzte, heute: heute });
    r.termine = t;
    if (m > ist + 0.01) {
      r.sperrfrist = !t.verlangbar_sofort;
      r.termin_text = 'Erste Erhöhung ' + t.text + (r.sperrfrist ? ' (Sperrfrist ' + TERMIN_REGEL['558'].warte_norm + ')' : '');
      if (t.sperre) r.hinweise.push(t.sperre);
    }
    r.naechste = sollFuer({ ist: ist, wfl: wfl, status: 'vermietet', vgl_qm: vgl > 0 ? vgl : '', mv_art: p.mv_art || '',
      mv_letzte_erhoehung: p.letzte || '', mv_letzte_erhoehung_betrag: p.letzte_betrag || '' },
      { kapp: { pct: k }, heute: heute });
    return r;
  }

  /**
   * v3075 · NEUVERMIETUNG — eine EIGENE Zeile, nie die Bestandsmiete.
   * p: { markt_qm: €/m² (Angebots-/Marktmiete), wfl, vgl_qm, bremse: Ergebnis von mietpreisbremseAus() }
   * Gilt die Mietpreisbremse, höchstens Vergleichsmiete + 10 % (§ 556d Abs. 1 BGB).
   */
  function neuvermietung(p) {
    p = p || {};
    var mq = zahl(p.markt_qm), wfl = zahl(p.wfl), vgl = zahl(p.vgl_qm), br = p.bremse || null;
    if (!(mq > 0) || !(wfl > 0)) return null;
    var r = { markt_qm: mq, qm: mq, gedeckelt: false, bremse_gilt: br ? br.gilt : null, obergrenze_qm: null, text: '' };
    if (br && br.gilt === true) {
      if (vgl > 0) {
        r.obergrenze_qm = Math.round(vgl * 1.1 * 100) / 100;
        if (mq > r.obergrenze_qm) { r.qm = r.obergrenze_qm; r.gedeckelt = true; }
        r.text = 'Mietpreisbremse: höchstens ' + eur2(r.obergrenze_qm) + '/m² (Vergleichsmiete + 10 %, § 556d BGB)' + (r.gedeckelt ? ' — die Marktmiete liegt darüber' : '');
      } else {
        r.text = 'Mietpreisbremse gilt: höchstens Vergleichsmiete + 10 % (§ 556d BGB) — Vergleichsmiete eintragen, dann rechnet DealPilot die Obergrenze';
        r.ungeprueft = true;
      }
    } else if (br && br.gilt === false) {
      r.text = 'Keine Mietpreisbremse in der Gemeinde';
    } else {
      r.text = 'Mietpreisbremse nicht geprüft — wo sie gilt, höchstens Vergleichsmiete + 10 % (§ 556d BGB)';
      r.ungeprueft = true;
    }
    r.monat = Math.round(r.qm * wfl * 100) / 100;
    r.jahr = Math.round(r.qm * wfl * 12 * 100) / 100;
    return r;
  }

  /**
   * v3130 · N115 · ZIELMIETE NACH SANIERUNG — NUR EIN VORSCHLAG (Marcel 03.11.2026)
   * Je Wohnung: Marktmiete für den sanierten Zustand (Grundlage wählt der AUFRUFER und
   * nennt ihre Herkunft), gedeckelt durch die Mietpreisbremse bei Neuvermietung - die
   * Deckelung rechnet neuvermietung(), hier wird nichts zweites gerechnet.
   * p: { wfl, basis_qm, art ('wohnen'|'gewerbe'), vermietet (bool), bremse, vgl_qm }
   * Ergebnis: null (Gewerbe/ohne Fläche) · { fehlt: 'marktmiete' } · { qm, monat, basis_qm,
   *   gedeckelt, obergrenze_qm, bremse_gilt, ungeprueft, text, bestand }
   * Der Vorschlag wird NIE selbst übernommen - das tut der Nutzer je Wohnung.
   */
  /* v3343 · p.maximum (optional): Ergebnis zielMaximum() des mb-Backends (lib/mietanker.js, Route /mietspiegel
     ziel_maximum) - das rechtlich vertretbare Maximum der Wohnung bei Neuvermietung (Oberwert × 1,10 mit
     Mietpreisbremse, × 1,20 ohne). Dann gilt: Vorschlag = min(Marktmiete, Maximum); ohne Marktmiete das Maximum.
     Die Grenze rechnet NUR das Backend, hier wird nur das Kleinere genommen. */
  function zielmieteVorschlag(p) {
    p = p || {};
    var wfl = zahl(p.wfl), bq = zahl(p.basis_qm), mx = p.maximum && zahl(p.maximum.neu_max_qm) > 0 ? p.maximum : null;
    if (p.art === 'gewerbe' || !(wfl > 0)) return null;
    if (mx) {
      var mq = zahl(mx.neu_max_qm), q2 = bq > 0 ? Math.min(bq, mq) : mq;
      q2 = Math.round(q2 * 100) / 100;
      return {
        qm: q2, monat: Math.round(q2 * wfl * 100) / 100, basis_qm: bq > 0 ? bq : null, maximum_qm: mq,
        gedeckelt: bq > mq + 0.004, obergrenze_qm: mq, bremse_gilt: mx.bremse_gilt, ungeprueft: mx.bremse_gilt == null,
        markt_begrenzt: bq > 0 && bq < mq - 0.004, ohne_markt: !(bq > 0),
        spanne: { konservativ_qm: zahl(mx.konservativ_qm), bestand_max_qm: zahl(mx.bestand_max_qm), bestand_zulaessig_qm: zahl(mx.bestand_zulaessig_qm), neu_zulaessig_qm: zahl(mx.neu_zulaessig_qm), maximum_qm: mq, ca: !!mx.ca,
          warnung: mx.warnung || null, stand: mx.stand || null,   /* M1 */
          bedingung: mx.bedingung || null, texte: mx.texte || [], hinweis: mx.hinweis || null },
        text: (mx.texte && mx.texte[1]) || '',
        bestand: p.vermietet
          ? 'Mieter wohnt: bis zur Neuvermietung gilt die zulässige Miete (' + ((mx.texte && mx.texte[0]) || 'Kappungsgrenze, § 558 BGB') + ')'
          : 'Leer: die Zielmiete gilt ab der Neuvermietung.'
      };
    }
    if (!(bq > 0)) return { fehlt: 'marktmiete' };
    var nv = neuvermietung({ markt_qm: bq, wfl: wfl, vgl_qm: p.vgl_qm, bremse: p.bremse });
    var qm = Math.round(nv.qm * 100) / 100;
    return {
      qm: qm, monat: Math.round(qm * wfl * 100) / 100, basis_qm: bq,
      gedeckelt: nv.gedeckelt, obergrenze_qm: nv.obergrenze_qm, bremse_gilt: nv.bremse_gilt, ungeprueft: !!nv.ungeprueft,
      text: nv.text,
      /* laufender Mietvertrag: die Zielmiete ist erst bei Neuvermietung erreichbar */
      bestand: p.vermietet
        ? 'Mieter wohnt: bis zur Neuvermietung gilt die zulässige Miete (Kappungsgrenze, § 558 BGB); mehr nur über die Modernisierungsumlage (§ 559 BGB).'
        : 'Leer: die Zielmiete gilt ab der Neuvermietung.'
    };
  }

  /**
   * v3312 · EINGETRAGENE ZIELMIETE GEGEN DIE MIETPREISBREMSE (Marcel 11.11.2026: „Vielleicht können wir
   * dann einfach das Maximum übernehmen … dann wird das einfach an den Stellen umgetragen.")
   * Gilt die Bremse (gilt === true) und ist die Vergleichsmiete bekannt, ist die Zielmiete bei
   * Neuvermietung höchstens Vergleichsmiete × 1,10 (§ 556d Abs. 1 BGB) - dieselbe Obergrenze wie
   * neuvermietung(). Darüber nur mit einer eingetragenen Ausnahme: höhere Vormiete (§ 556e) oder erste
   * Vermietung nach umfassender Modernisierung (§ 556f). Bremse gilt nicht / bitte prüfen / ohne
   * Vergleichsmiete: die Eingabe bleibt unverändert.
   * p: { ziel_qm (eingetragen), vgl_qm, bremse: mietpreisbremseAus(), ausnahme: '' | '556e' | '556f' }
   * Ergebnis: { qm (gilt), eingetragen_qm, obergrenze_qm, gekappt, ueber (über der Grenze mit Ausnahme),
   *   ausnahme, bremse_gilt, text }
   */
  var BREMSE_AUSNAHME = {
    '556e': 'höhere Vormiete (§ 556e BGB)',
    '556f': 'erste Vermietung nach umfassender Modernisierung (§ 556f BGB)'
  };
  /* v6210 · ZIELMIETE NIE UNTER DER HEUTIGEN MIETE, AUCH DIE EIGENE (Marcel 06.12.2026). Bis hier galt die Untergrenze
     nur für den Vorschlag (potenzial.js modell, v3343/v3750); eine eigene Zielmiete unter der Ist-Miete zog das Zielbild
     still unter den Bestand. Reicht der Aufrufer die heutige Miete je m² herein (ist_qm, nur vermietete Wohnung), zählt
     mindestens sie. Das Feld bleibt, wie eingetragen (unter_ist + Hinweis). Ohne ist_qm alles wie bisher. */
  function zielmieteBremse(p) {
    p = p || {};
    var r = zielmieteBremseOben(p), ist = zahl(p.ist_qm);
    if (!(ist > 0) || !(r.qm > 0) || r.qm >= ist - 0.004) return r;
    var ein = r.eingetragen_qm;
    r.qm = ist; r.unter_ist = true; r.ist_qm = ist;
    r.text = ein > 0 && ein < ist - 0.004
      ? 'Eigene Zielmiete liegt unter der heutigen Miete, gerechnet wird mit der heutigen Miete (' + eur2(ist) + '/m²).'
      : (r.text ? r.text + '. ' : '') + 'Das liegt unter der heutigen Miete, gerechnet wird mit der heutigen Miete (' + eur2(ist) + '/m²).';
    return r;
  }
  function zielmieteBremseOben(p) {
    var ein = zahl(p.ziel_qm), vgl = zahl(p.vgl_qm), br = p.bremse || null;
    var aus = BREMSE_AUSNAHME[p.ausnahme] ? p.ausnahme : null;
    var og = (br && br.gilt === true && vgl > 0) ? Math.round(vgl * 1.1 * 100) / 100 : null;
    var r = { qm: ein > 0 ? ein : null, eingetragen_qm: ein > 0 ? ein : null, obergrenze_qm: og, gekappt: false, ueber: false,
      ausnahme: aus, bremse_gilt: br ? br.gilt : null, text: '' };
    /* v4220 · B13 (Durchlauf Musterhof 8): ohne Mietpreisbremse war die Zielmiete gar nicht begrenzt. Whg. 5 trug
       9,00 €/m² bei einer Höchstmiete von 8,88 €/m² (120 % der Vergleichsmiete). Reicht der Aufrufer den Faktor
       herein (faktor_ohne, Einstellung DpMieteRegel, ein Kern liest keine Einstellungen), wird auf diese Grenze
       begrenzt wie bei der Bremse. Ohne faktor_ohne bleibt alles wie bisher (Einzel-Check, Backend). */
    var fo = zahl(p.faktor_ohne);
    /* v5260f3 · M1 (Marcel 30.11.2026): ohne Bremse ist das Maximum bei Neuvermietung der aktuelle Marktdurchschnitt
       abzüglich Abschlag, sonst die Vergleichsmiete der Wohnung × Faktor. Reicht der Aufrufer dieses Maximum herein
       (neu_max_qm aus mietanker.js zielMaximum, grundlage 'marktmiete' oder 'faktor'), begrenzt es die Zielmiete. */
    var nm = zahl(p.neu_max_qm), nmMarkt = nm > 0 && p.neu_grundlage === 'marktmiete';
    if (!og && nm > 0 && !(br && br.gilt === true)) {
      if (ein > 0 && ein > nm + 0.004) {
        r.qm = Math.round(nm * 100) / 100; r.obergrenze_qm = r.qm; r.gekappt = true; r.grenze = nmMarkt ? 'markt' : 'wistg';
        r.text = nmMarkt
          ? 'Zielmiete auf das Maximum bei Neuvermietung begrenzt: eingetragen ' + eur2(ein).replace(/\s*€$/, '') + ' → ' + eur2(r.qm) + '/m² (aktueller Marktdurchschnitt, keine Mietpreisbremse)'
          : 'Zielmiete auf die zulässige Höchstmiete bei Neuvermietung begrenzt: eingetragen ' + eur2(ein).replace(/\s*€$/, '') + ' → ' + eur2(r.qm) + '/m²'
            + (fo > 1 ? ' (' + Math.round(fo * 100) + ' % des Oberwerts)' : '');   /* v7410 */
      }
      return r;
    }
    if (!og && fo > 1 && vgl > 0 && !(br && br.gilt === true)) {
      var ogW = Math.round(vgl * fo * 100) / 100;
      if (ein > 0 && ein > ogW + 0.004) {
        r.qm = ogW; r.obergrenze_qm = ogW; r.gekappt = true; r.grenze = 'wistg';
        r.text = 'Zielmiete auf die zulässige Höchstmiete bei Neuvermietung begrenzt: eingetragen ' + eur2(ein).replace(/\s*€$/, '') + ' → ' + eur2(ogW) + '/m²'
          + ' (' + Math.round(fo * 100) + ' % der Vergleichsmiete ' + eur2(vgl) + '/m², § 5 WiStG)';
      }
      return r;
    }
    if (!(ein > 0) || !og || ein <= og + 0.004) return r;
    if (aus) {
      r.ueber = true;
      r.text = 'über der Mietpreisbremse (sonst höchstens ' + eur2(og) + '/m²) — Ausnahme eingetragen: ' + BREMSE_AUSNAHME[aus]
        + (aus === '556e' ? ', höchstens bis zur Vormiete' : '');
      return r;
    }
    r.qm = og; r.gekappt = true;
    r.text = 'Zielmiete auf die Mietpreisbremse begrenzt: eingetragen ' + eur2(ein).replace(/\s*€$/, '') + ' → ' + eur2(og) + '/m²'
      + ' (Vergleichsmiete ' + eur2(vgl) + '/m² + 10 %, § 556d BGB; höher nur mit höherer Vormiete § 556e oder nach umfassender Modernisierung § 556f — dann die Ausnahme eintragen)';
    return r;
  }

  /* ══ v7380 · REIHENFOLGE IST ≤ SOLL ≤ ZIELBILD JE WOHNUNG (Marcel 10.12.2026) ══════════════════════════════
     „im Bestand kann das nach der Mieterhöhung irgendwann mehr werden … Weniger kann es nicht werden … Und zum Zielbild,
     da rechne ich dann noch ein, was kann ich denn überhaupt nehmen bei Neuvermietung?“ EINE Stelle für App (potenzial.js
     modell), Connector (mieterhoehung.js leiter, zielbild.js) und Quick-Check-Szenarien.
     p: { ist: €/Monat (heute), leer: bool, soll: €/Monat (Stufe Mieterhöhung, null = keine), neu: €/Monat (Miete bei
          Neuvermietung, schon gedeckelt durch Bremse bzw. Marktdurchschnitt nach Abschlag, null = keine) }
     Soll   = max(Ist, Soll). Übervermietung setzen wir nicht an: liegt ein Soll unter der heutigen Miete, gilt die heutige.
     Zielbild = max(Soll, Neuvermietung). Ohne Neuvermietung kein Zielbild (null), der Aufrufer bleibt beim Soll.
     Rundet nicht (die Aufrufer runden wie bisher). */
  function zielbildReihe(p) {
    p = p || {};
    var leer = p.leer === true, ist = leer ? 0 : Math.max(0, zahl(p.ist) || 0);
    var sE = p.soll == null || p.soll === '' ? null : zahl(p.soll), nE = p.neu == null || p.neu === '' ? null : zahl(p.neu);
    var r = { ist: ist, soll: ist, ziel: null, neu: nE > 0 ? nE : null, soll_angehoben: false, ziel_angehoben: false, quelle: null, hinweise: [] };
    if (!leer && sE > 0) {
      if (sE < ist - 0.004) { r.soll_angehoben = true; r.soll_eingetragen = sE; r.hinweise.push('Soll lag unter der heutigen Miete, gerechnet wird mit der heutigen Miete (' + eur2(ist) + ').'); }
      else r.soll = sE;
    }
    if (!(nE > 0)) return r;
    if (nE < r.soll - 0.004) {
      r.ziel = r.soll; r.ziel_angehoben = true; r.quelle = r.soll > ist + 0.004 ? 'soll' : 'ist';
      r.hinweise.push('Bei Neuvermietung wären es ' + eur2(nE) + ', ' + (r.quelle === 'soll' ? 'die Mieterhöhung im Bestand' : 'die heutige Miete') + ' bringt mehr. Das Zielbild liegt nie darunter.');
    } else { r.ziel = nE; r.quelle = 'neuvermietung'; }
    return r;
  }

  /* v7380 · ZEITPUNKT DES SOLL je Wohnung (Marcel 10.12.2026: „was ich nach drei Jahren umsetzen kann, wenn ich die Daten nicht
     habe, wann die letzten Mieterhöhungen gewesen sind. Wenn ich die habe, kann ich das natürlich direkt umrechnen.“)
     t: Ergebnis mhTermine() (sollFuer().termine bzw. zulaessig().termine). Rechnet nichts neu, sagt es nur in Worten:
       Datum der letzten Erhöhung bekannt, Sperrfrist um  → „ab sofort“
       Datum bekannt, Sperrfrist läuft                     → „ab MM/JJJJ“ (verlangbar ab)
       Datum fehlt                                         → „nach 3 Jahren, Datum der letzten Erhöhung fehlt“ */
  function sollZeitpunkt(t, heute) {
    if (!t || typeof t !== 'object') return null;
    var h = /^\d{4}-\d{2}/.test(heute || '') ? String(heute).slice(0, 7) : heuteYm();
    if (t.letzte_fehlt) return { art: 'drei_jahre', bis: plusMonate(h, 36), verlangbar_ab: t.verlangbar_ab || null, wirksam_ab: t.wirksam_ab || null,
      text: 'nach 3 Jahren, Datum der letzten Erhöhung fehlt' };
    if (t.verlangbar_sofort) return { art: 'sofort', verlangbar_ab: t.verlangbar_ab || h, wirksam_ab: t.wirksam_ab || null, text: 'ab sofort' };
    return { art: 'datum', verlangbar_ab: t.verlangbar_ab || null, wirksam_ab: t.wirksam_ab || null, text: 'ab ' + mmjj(t.verlangbar_ab) };
  }

  /* v7380 · SANIERUNGSPOTENZIAL IM ZIELBILD, NUR ALS HINWEIS (Marcel 10.12.2026: „gegebenenfalls auch Sanierungspotenziale auch
     gleich mitnehmen“). Keine Kosten, keine Miete nach Sanierung: die Rechnung ist ein eigenes Paket. Nur, was Objekt oder
     Unterlagen zeigen, je Grund mit Herkunft.
     p: { baujahr, energieklasse ('A+'..'H'), weg_sanierungen: [{ massnahme, status, jahr }] (Auswertung der Unterlagen),
          mod_punkte (Modernisierungspunkte Anlage 2, optional) } */
  var SAN_KLASSEN = { E: 1, F: 1, G: 1, H: 1 };
  function sanierungsHinweis(p) {
    p = p || {};
    var gr = [];
    var kl = String(p.energieklasse || '').trim().toUpperCase();
    if (SAN_KLASSEN[kl]) gr.push({ art: 'energie', text: 'Energieklasse ' + kl, herkunft: p.energie_herkunft || 'Energieklasse im Objekt bzw. Energieausweis' });
    var bj = parseInt(p.baujahr, 10), mp = zahl(p.mod_punkte);
    if (bj > 1800 && bj < 1979 && !(mp >= 8)) gr.push({ art: 'baujahr', text: 'Baujahr ' + bj + ', vor der ersten Wärmeschutzverordnung' + (mp > 0 ? ' (Modernisierung ' + String(mp).replace('.', ',') + ' Punkte)' : ''), herkunft: 'Baujahr im Objekt' });
    (Array.isArray(p.weg_sanierungen) ? p.weg_sanierungen : []).forEach(function (s) {
      if (!s || !s.massnahme) return;
      var st = String(s.status || '').toLowerCase();
      if (/erledigt|abgeschlossen|abgenommen|fertig/.test(st)) return;
      gr.push({ art: 'weg', text: String(s.massnahme).replace(/\s*[–—]\s*/g, ', ').replace(/\s*;\s*/g, ', ').slice(0, 120) + (s.jahr ? ' (' + s.jahr + ')' : '') + (st ? ', ' + st : ''),
        herkunft: 'Beschluss bzw. Planung der Eigentümergemeinschaft laut Unterlagen' });
    });
    if (!gr.length) return { moeglich: false, gruende: [] };
    return { moeglich: true, text: 'Sanierungspotenzial möglich', gruende: gr.slice(0, 6),
      hinweis: 'Kosten und Miete nach einer Sanierung rechnet DealPilot hier noch nicht. Dafür braucht es Angebote oder eigene Angaben.' };
  }

  /* ══ v3246 · MIETSPIEGEL UND SCHÄTZUNG DER VERGLEICHSMIETE (Marcel 09.11.2026, § 558 BGB) ══════════
     Rangfolge der Vergleichsmiete (potenzial.js objektVgl): eigene belegte Vergleichsmiete -> Mietspiegel
     (Eingabe am Objekt, später dieselben Felder aus dem Register) -> amtliche Mietpreisübersicht ->
     Schätzung aus Angebotsmieten minus Abschlag. Hier stehen nur die reinen Regeln; Zahlen und Felder
     reicht der Aufrufer herein. */
  var MS_ART = { qualifiziert: 'qualifizierter Mietspiegel (§ 558d BGB)', einfach: 'einfacher Mietspiegel (§ 558c BGB)' };
  var MS_WAHL = { oben: 'oberer Spannenwert', mittel: 'Mittelwert', unten: 'unterer Spannenwert' };
  var MS_FOLGE = { oben: ['oben', 'mittel', 'unten'], mittel: ['mittel', 'unten', 'oben'], unten: ['unten', 'mittel', 'oben'] };
  var MS_EINGABE = 'Mietspiegel (eigene Eingabe aus dem Mietspiegel der Stadt)';
  var MS_REGISTER = 'Mietspiegel der Gemeinde';
  /* v3302 · Marcel 11.11.2026 („Was ist das DealPilot-Verzeichnis? Gibt es keine Quelle?“): die Herkunft nennt den
     Mietspiegel selbst (Dokument, Seite; sonst Gemeinde), nie ein internes Verzeichnis. */
  function msRegHerkunft(R) {
    var dok = String((R && R.dokument) || '').trim(), s = String((R && R.seite) || '').trim(), g = String((R && R.gemeinde) || '').trim();
    if (dok) return dok + (s ? ', S. ' + s : '');
    return g ? 'Mietspiegel ' + g : MS_REGISTER;
  }
  var HW_MS = {
    oben: 'der obere Spannenwert trägt nur, wenn Ausstattung und Merkmale der Wohnung ihn rechtfertigen, sonst Mittelwert',
    veraltet: 'veraltet, nur noch Indiz: der qualifizierte Mietspiegel ist älter als zwei Jahre, die Vermutungswirkung (§ 558d Abs. 2 und 3 BGB) entfällt',
    qualifiziert: 'qualifizierter Mietspiegel: nach oben abweichen nur mit Gutachten oder Vergleichswohnungen. Die Mietspiegelwerte sind im Erhöhungsverlangen zu nennen (§ 558a Abs. 3 BGB)',
    einfach: 'einfacher Mietspiegel, mit drei Vergleichswohnungen absichern (§ 558a Abs. 2 Nr. 4 BGB)',
    ohne_stand: 'Stand des Mietspiegels fehlt. Ob die Vermutungswirkung noch gilt (zwei Jahre, § 558d Abs. 2 BGB), ist nicht geprüft',
    ohne_art: 'Art des Mietspiegels nicht angegeben, gewertet wie ein einfacher Mietspiegel'
  };
  /** 'JJJJ-MM' aus 'JJJJ-MM', 'JJJJ-MM-TT', 'MM/JJJJ', 'MM.JJJJ' oder 'JJJJ' (dann Januar), sonst null */
  function ymAus(v) {
    var s = String(v == null ? '' : v).trim(), m;
    if ((m = /^(\d{4})-(\d{2})/.exec(s))) return m[1] + '-' + m[2];
    if ((m = /^(\d{1,2})[./](\d{4})$/.exec(s))) return m[2] + '-' + String(+m[1]).padStart(2, '0');
    if ((m = /^(\d{4})$/.exec(s))) return m[1] + '-01';
    return null;
  }
  function msArt(a) { a = String(a || '').toLowerCase(); return /qualif/.test(a) ? 'qualifiziert' : /einfach/.test(a) ? 'einfach' : /kein/.test(a) ? 'keiner' : ''; }
  function msZahl(o, k) { var n = zahl(o && o[k]); return n > 0 ? Math.round(n * 100) / 100 : null; }
  /**
   * Mietspiegel des Objekts als EINE Struktur, gleich ob aus dem Register oder aus der Eingabe am Objekt:
   *   { art: 'qualifiziert'|'einfach', unten, mittel, oben (€/m² oder null), stand: 'JJJJ-MM'|null,
   *     gueltig_bis: 'JJJJ-MM'|null, url, herkunft, quelle: 'eingabe'|'register', art_fehlt }
   * register: Eintrag des Mietspiegel-Verzeichnisses { art, stand, vermutung_bis, url, (unten, mittel, oben) };
   * eingabe:  Felder am Objekt { art, unten, mittel, oben, stand, url }. Die Eingabe geht vor (sie trägt die
   * Werte); Art, Stand und Link füllt das Register auf. Ohne einen einzigen Wert: null.
   */
  function mietspiegelAus(register, eingabe) {
    var R = register || {}, E = eingabe || {};
    var hat = function (o) { return !!(msZahl(o, 'unten') || msZahl(o, 'mittel') || msZahl(o, 'oben')); };
    var vonE = hat(E), vonR = !vonE && hat(R) && msArt(R.art) !== 'keiner';
    if (!vonE && !vonR) return null;
    var Q = vonE ? E : R, A = vonE ? R : {};
    var artQ = msArt(Q.art), artA = msArt(A.art);
    var art = artQ && artQ !== 'keiner' ? artQ : (artA && artA !== 'keiner' ? artA : '');
    var stand = ymAus(Q.stand) || ymAus(A.stand);
    /* die Vermutungsfrist des Registers gilt nur für DENSELBEN Mietspiegel (gleicher Stand oder keiner eingetragen) */
    var regBis = ymAus(R.vermutung_bis);
    var gleicherMs = !vonE || !ymAus(E.stand) || ymAus(E.stand) === ymAus(R.stand);
    var bis = art === 'qualifiziert' ? ((regBis && gleicherMs) ? regBis : (stand ? plusMonate(stand, 24) : null)) : null;
    return { art: art || 'einfach', unten: msZahl(Q, 'unten'), mittel: msZahl(Q, 'mittel'), oben: msZahl(Q, 'oben'),
      stand: stand, gueltig_bis: bis, url: String(Q.url || A.url || '').trim() || null,
      herkunft: vonE ? MS_EINGABE : msRegHerkunft(R), quelle: vonE ? 'eingabe' : 'register', art_fehlt: !art };
  }
  /**
   * Der Wert, mit dem § 558 rechnet. wahl: 'oben' (Standard, Marcel 09.11.2026) | 'mittel' | 'unten'.
   * Fehlt der gewählte Wert, der nächste in MS_FOLGE (gesagt in den Hinweisen). heute: 'JJJJ-MM'.
   * { qm, wahl, genutzt, wahl_text, art, qualifiziert (mit Vermutungswirkung), veraltet, stand, gueltig_bis,
   *   url, herkunft, hinweise[] }
   */
  function mietspiegelWert(ms, wahl, heute) {
    if (!ms) return null;
    wahl = MS_WAHL[wahl] ? wahl : 'oben';
    var genutzt = null;
    MS_FOLGE[wahl].some(function (k) { if (ms[k] > 0) { genutzt = k; return true; } return false; });
    if (!genutzt) return null;
    var hm = /^\d{4}-\d{2}/.test(heute || '') ? String(heute).slice(0, 7) : heuteYm();
    var h = [];
    var spanne = !!(ms.unten > 0 || (genutzt !== 'mittel' && ms.mittel > 0));
    if (genutzt === 'oben' && spanne) h.push(HW_MS.oben);
    if (genutzt !== wahl) h.push('gewählt ist der ' + MS_WAHL[wahl] + ', eingetragen nur der ' + MS_WAHL[genutzt]);
    if (ms.art_fehlt) h.push(HW_MS.ohne_art);
    var veraltet = false;
    if (ms.art === 'qualifiziert') {
      if (!ms.stand) h.push(HW_MS.ohne_stand);
      else if (ms.gueltig_bis && hm > ms.gueltig_bis) { veraltet = true; h.push('Stand ' + mmjj(ms.stand) + ': ' + HW_MS.veraltet); }
      else h.push(HW_MS.qualifiziert);
    } else h.push(HW_MS.einfach);
    return { qm: ms[genutzt], wahl: wahl, genutzt: genutzt, wahl_text: MS_WAHL[genutzt], art: ms.art,
      qualifiziert: ms.art === 'qualifiziert' && !veraltet && !!ms.stand, veraltet: veraltet,
      stand: ms.stand || null, gueltig_bis: ms.gueltig_bis || null, url: ms.url || null, quelle: ms.quelle,
      unten: ms.unten, mittel: ms.mittel, oben: ms.oben,
      herkunft: ms.herkunft + ', ' + (ms.art === 'qualifiziert' ? 'qualifiziert (§ 558d BGB)' : 'einfach (§ 558c BGB)')
        + ', ' + MS_WAHL[genutzt] + (ms.stand ? ', Stand ' + mmjj(ms.stand) : '') + (veraltet ? ', veraltet' : ''),
      hinweise: h };
  }
  /* ══ v3250 · SATZ DES MIETSPIEGEL-VERZEICHNISSES ALS ANZEIGE ═══════════════════════════════════════
     satz = Antwort der Route /marktbericht/mietspiegel?ags= (marktbericht/backend/src/lib/mietspiegel/verzeichnis.json):
     { art: 'qualifiziert'|'einfach'|'keiner'|'unklar'|null, stand, gueltig_bis, vermutung_bis, vermutung_bis_herleitung,
       url, zugang, preis, gefunden }. Phase 1 führt KEINE Werte - die Zeile sagt nur, ob und welcher Mietspiegel gilt
       und wo er steht. heute: 'JJJJ-MM-TT' (Parameter; ohne: Uhr). */
  var MS_REG = {
    keiner: 'kein Mietspiegel. Die Vergleichsmiete mit drei Vergleichswohnungen oder einem Gutachten belegen (§ 558a Abs. 2 BGB) oder mit dem Mietspiegel einer vergleichbaren Gemeinde (§ 558a Abs. 4 BGB)',
    unklar: 'nicht belegt, ob ein Mietspiegel gilt. Bei der Stadt nachfragen',
    fehlt: 'nicht im Verzeichnis. Pflicht ist ein Mietspiegel erst ab 50.000 Einwohnern (§ 558c Abs. 4 BGB), kleinere Gemeinden haben oft keinen. Bei der Stadt nachfragen',
    werte: 'Werte aus dem Mietspiegel eintragen, sonst rechnet DealPilot mit der Schätzung aus Angebotsmieten'
  };
  /** 'JJJJ-MM-TT' -> 'TT.MM.JJJJ', 'JJJJ-MM' -> 'MM/JJJJ', 'JJJJ' -> 'JJJJ' */
  function msDatum(v) {
    var s = String(v == null ? '' : v).trim(), m;
    if ((m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s))) return m[3] + '.' + m[2] + '.' + m[1];
    if ((m = /^(\d{4})-(\d{2})$/.exec(s))) return m[2] + '/' + m[1];
    return /^\d{4}$/.test(s) ? s : '';
  }
  /** letzter Tag des genannten Zeitraums (JJJJ -> 31.12., JJJJ-MM -> Monatsende), wie der Verzeichnis-Prüfer */
  function msBisTag(v) {
    var s = String(v == null ? '' : v).trim(), m;
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    if ((m = /^(\d{4})-(\d{2})$/.exec(s))) return new Date(Date.UTC(+m[1], +m[2], 0)).toISOString().slice(0, 10);
    return /^\d{4}$/.test(s) ? s + '-12-31' : null;
  }
  /**
   * { status: 'qualifiziert'|'einfach'|'veraltet'|'keiner'|'unklar'|'fehlt', art, vorhanden (ein Mietspiegel ist
   *   bekannt, auch veraltet), veraltet, stand, bis, url, text (ohne Link), werte_hinweis }  - oder null ohne Satz.
   */
  function mietspiegelRegister(satz, heute) {
    if (!satz || typeof satz !== 'object') return null;
    var h = /^\d{4}-\d{2}-\d{2}/.test(heute || '') ? String(heute).slice(0, 10)
      : (/^\d{4}-\d{2}$/.test(heute || '') ? heute + '-01' : new Date().toISOString().slice(0, 10));
    var roh = String(satz.art == null ? '' : satz.art).toLowerCase(), art = msArt(roh);
    var r = { status: null, art: null, vorhanden: false, veraltet: false, stand: satz.stand || null, bis: null,
      url: String(satz.url || '').trim() || null, text: '', werte_hinweis: MS_REG.werte };
    if (!roh) r.status = 'fehlt';
    else if (art === 'keiner') r.status = 'keiner';
    else if (art !== 'qualifiziert' && art !== 'einfach') r.status = 'unklar';
    if (r.status) { r.text = 'Mietspiegel der Gemeinde: ' + MS_REG[r.status]; return r; }
    r.art = art; r.vorhanden = true;
    var q = art === 'qualifiziert';
    var bis = q ? (satz.vermutung_bis || satz.gueltig_bis || null) : (satz.gueltig_bis || null);
    var bisTag = msBisTag(bis);
    r.bis = bis; r.veraltet = !!(bisTag && bisTag < h);
    var t = [q ? 'qualifiziert (§ 558d BGB)' : 'einfach (§ 558c BGB)'];
    if (msDatum(r.stand)) t.push('Stand ' + msDatum(r.stand));
    if (r.veraltet) t.push(q ? 'veraltet seit ' + msDatum(bis) + ', Vermutungswirkung (§ 558d Abs. 2 und 3 BGB) entfällt, nur noch Indiz. Neuere Fassung bei der Stadt prüfen'
      : 'abgelaufen am ' + msDatum(bis) + ', neuere Fassung bei der Stadt prüfen');
    else if (bisTag) t.push('gilt bis ' + (q && /^abgeleitet/.test(satz.vermutung_bis_herleitung || '') ? 'voraussichtlich ' : '') + msDatum(bis));
    if (satz.zugang === 'kostenpflichtig') t.push('kostenpflichtig' + (satz.preis ? ' (' + satz.preis + ')' : ''));
    else if (satz.zugang === 'online_rechner') t.push('nur als Online-Rechner');
    else if (satz.zugang === 'auf_anfrage') t.push('auf Anfrage bei der Stadt');
    r.status = r.veraltet ? 'veraltet' : art;
    r.text = 'Mietspiegel der Gemeinde: ' + t.join(' · ');
    /* v3266 · Speicherverbot (werte_nutzung 'verboten') bzw. Rechtevorbehalt ('vorbehalt', Werte nicht ausgeliefert):
       klarer Hinweis statt „Werte eintragen“; bis zur Eingabe rechnet die DealPilot-Näherung, wo die Route sie anbietet. */
    var bisDahin = satz.naeherung_verfuegbar ? 'DealPilot-Näherung' : 'Schätzung aus Angebotsmieten';
    if (satz.werte_nutzung === 'verboten' || (satz.werte_nutzung === 'vorbehalt' && satz.werte_gesperrt === true)) {
      r.nutzung = satz.werte_nutzung;
      /* v5080 · Marcel 26.11.2026: wo DealPilot den Mietspiegel nicht speichern darf, rechnet die Näherung. Der Text sagt,
         dass es einen amtlichen Mietspiegel gibt (Link steht in der Zeile: Weg zur Quelle), nennt nie Werte „laut Mietspiegel“
         und bei qualifizierten die Nennungspflicht im Erhöhungsverlangen (§ 558a Abs. 3 BGB). Keine Gedankenstriche. */
      r.werte_hinweis = 'Für diese Gemeinde gibt es einen amtlichen Mietspiegel. '
        + (satz.werte_nutzung === 'verboten'
          ? 'Seine Werte darf DealPilot nicht speichern (' + (satz.werte_nutzung_grund || 'Speicherung nur mit Genehmigung des Herausgebers') + ').'
          : 'Seine Werte darf DealPilot derzeit nicht ausliefern (Rechtevorbehalt des Herausgebers, die Nutzung wird geklärt).')
        + ' Gerechnet wird mit der ' + bisDahin + '. Die genaue Spanne steht im Mietspiegel der Stadt und kann eingetragen werden.'
        + (art === 'qualifiziert' ? ' Ein Erhöhungsverlangen muss die Werte des qualifizierten Mietspiegels nennen (§ 558a Abs. 3 BGB).' : '');
    } else if (satz.naeherung_verfuegbar) r.werte_hinweis = 'Werte aus dem Mietspiegel eintragen, sonst rechnet DealPilot mit der DealPilot-Näherung';
    return r;
  }
  /**
   * Stufe des Abschlags Angebotsmiete -> Vergleichsmiete. cfg = DealPilotConfig.mieteAngebotAbschlag
   * (Zahlen stehen NUR dort). lage: { bremse_gilt: true|false|null, kapp_pct, ags, einwohner }.
   * angespannt: Mietpreisbremse gilt oder Kappung 15 %; entspannt: nur bei BEKANNTER Einwohnerzahl unter
   * der Schwelle; sonst mittel. Berlin: Warnung. Ergebnis { pct, stufe, warnung, grund } oder null ohne cfg.
   */
  function abschlagStufe(cfg, lage) {
    var S = cfg && cfg.stufen; if (!S) return null;
    lage = lage || {};
    var ew = Number(lage.einwohner), unter = Number(cfg.entspannt_unter_einwohner);
    var stufe, grund;
    if (lage.bremse_gilt === true || Number(lage.kapp_pct) === 15) {
      stufe = 'angespannt'; grund = lage.bremse_gilt === true ? 'Mietpreisbremse gilt' : 'Kappungsgrenze 15 %';
    } else if (lage.einwohner != null && lage.einwohner !== '' && isFinite(ew) && ew > 0 && isFinite(unter) && ew < unter && S.entspannt != null) {
      stufe = 'entspannt'; grund = 'Gemeinde unter ' + unter.toLocaleString('de-DE') + ' Einwohnern';
    } else {
      stufe = 'mittel'; grund = 'weder Mietpreisbremse noch Kappungsgrenze 15 %';
    }
    var pct = Number(S[stufe]);
    if (!isFinite(pct)) return null;
    var berlin = cfg.berlin_ags && String(lage.ags || '').replace(/\D/g, '') === String(cfg.berlin_ags);
    return { pct: pct, stufe: stufe, grund: grund, warnung: berlin ? (cfg.berlin_warnung || null) : null, stand: cfg.stand || null };
  }
  /**
   * Vergleichsmiete geschätzt aus der Angebots-/Marktmiete. ab = Ergebnis von abschlagStufe() (oder { pct }).
   * Ohne Satz: die Marktmiete unverändert, ausdrücklich „Abschlag nicht bekannt“.
   */
  function vglAusAngebot(markt_qm, ab) {
    var mq = zahl(markt_qm); if (!(mq > 0)) return null;
    var p = ab && ab.pct != null && ab.pct !== '' ? Number(ab.pct) : NaN;
    var ok = isFinite(p) && p >= 0 && p < 60;
    var pT = ok ? String(Math.round(p * 10) / 10).replace('.', ',') : null;
    var beleg = ' — für das Erhöhungsverlangen mit Mietspiegel, drei Vergleichswohnungen oder Gutachten belegen';
    var r = { qm: ok ? Math.round(mq * (1 - p / 100) * 100) / 100 : mq, markt_qm: mq, pct: ok ? p : null,
      stufe: ok && ab.stufe ? ab.stufe : null, ohne_abschlag: !ok, warnung: (ab && ab.warnung) || null,
      text: ok ? 'Schätzung aus Angebotsmieten abzüglich ' + pT + ' % (DealPilot-Ansatz nach Marktlage, nicht amtlich)' + beleg
        : 'Schätzung aus Angebotsmieten, Abschlag nicht bekannt (DealPilot-Ansatz, nicht amtlich)' + beleg };
    r.hinweise = [r.text].concat(r.warnung ? [r.warnung] : []);
    return r;
  }
  /* ── v7375 · MARKTDURCHSCHNITT NACH ABSCHLAG AM OBJEKT (Neuvermietung ohne Mietpreisbremse) ──────────────
     EINE Rechnung für die App (potenzial.js mietpreisbremse, kappung, mieteAbschlag, msMarktQuery) und den Connector
     (backend services/mcp/mietspiegel.js routeAnfrage). Bis v7375 kannte nur die App den Weg, das Backend schickte
     kein markt_qm und die Route rechnete Vergleichsmiete × 1,2 (Lindenallee 8,34 bis 8,75 statt 7,43 €/m²).
     Liest keine Einstellungen, kein window, kein DOM: alles als Parameter.
       get(feld)  liest ein Feld des Objekts (Formular bzw. gespeicherte Daten): ds2_marktmiete, baujahr, zb_kappung_pct
       o = { cfg (DealPilotConfig.mieteAngebotAbschlag), kapp_daten (js/data/kappungsgrenzen.json), ags,
             mfh (_mfh, liest kappung_pct), marktdaten (_marktdaten, liest zensus.einwohner) } */
  function bremseObjekt(daten, ags, baujahr) {
    var br = mietpreisbremseAus(daten, { ags: ags });
    /* v3356 · Prüfung 13.11.2026 B1: Erstbezug nach dem 01.10.2014 (Baujahr ab 2015) - § 556f Satz 1 BGB,
       die Bremse gilt für diese Wohnung dauerhaft nicht */
    var bj = parseInt(baujahr, 10);
    if (br && br.gilt === true && bj >= 2015) return Object.assign({}, br, { gilt: false, neubau: true,
      text: 'Mietpreisbremse gilt hier nicht: Erstbezug nach dem 01.10.2014 (Baujahr ' + bj + ', § 556f BGB)' });
    return br;
  }
  function kappungEigen(get, mfh) { return zahl(get('zb_kappung_pct')) || zahl(mfh && mfh.kappung_pct); }
  function einwohnerAus(md) {
    var z = md && md.zensus;
    var ew = z && (z.einwohner != null ? z.einwohner : (z.gemeinde && z.gemeinde.einwohner));
    return ew != null ? ew : null;
  }
  function abschlagObjekt(get, o) {
    o = o || {}; if (!o.cfg) return null;
    var br = null, kp = null;
    try { br = bremseObjekt(o.kapp_daten, o.ags, get('baujahr')); } catch (e) {}
    try { kp = kappungAus(o.kapp_daten, { ags: o.ags }, { eigen_pct: kappungEigen(get, o.mfh) }); } catch (e) {}
    return abschlagStufe(o.cfg, { bremse_gilt: br ? br.gilt : null, kapp_pct: kp ? kp.pct : null, ags: o.ags, einwohner: einwohnerAus(o.marktdaten) });
  }
  /* Ergebnis: €/m² nach Abschlag oder null (keine Marktmiete am Objekt, Abschlag nicht bekannt) */
  function marktQmObjekt(get, o) {
    var v = zahl(get('ds2_marktmiete')); if (!(v > 0)) return null;
    var ab = null; try { ab = abschlagObjekt(get, o); } catch (e) { ab = null; }
    var s = vglAusAngebot(v, ab);
    return s && !s.ohne_abschlag && s.qm > 0 ? s.qm : null;
  }

  /* ── v7410 · MIETE BEI NEUVERMIETUNG, EINE REGEL (Marcel 10.12.2026) ─────────────────────────────────────────────
     „wir rechnen wie ein investor und nehmen das maximum“, „ja den oberen wert soll genommen werden und darauf dann die 120“,
     „oberwert aber dadrunter auch beschreiben“.
       ohne Mietpreisbremse  Oberwert × Faktor des Kontos (dp_miete_neu_faktor, Vorgabe 120 %). Der Marktdurchschnitt der
                             Angebote (OHNE Abschlag) deckelt NICHT, er steht nur als Einordnung darunter.
       mit Mietpreisbremse   Oberwert plus 10 % (§ 556d BGB), ebenso. „Ob sie gilt, bitte prüfen“ rechnet wie mit Bremse.
       ohne Vergleichsmiete  der Marktdurchschnitt ohne Abschlag (nur ohne Bremse), sonst kein Wert.
     Ohne Spanne (nur ein Wert) gilt dieser Wert als Oberwert. Der Angebotsabschlag gilt hier nicht mehr (er bleibt für die
     geschätzte Vergleichsmiete, vglAusAngebot, und die Kaufpreise). Kein Urteil zur Durchsetzbarkeit.
     Dieselbe Regel steht im mb-Backend (lib/mietanker.js neuMaximum, das Image hat kein frontend/), gehalten von
     tools/mietpotenzial-pruefen.mjs Abschnitt NV (beide Dateien über ein Raster).
     p = { oben_qm, mittel_qm (Rückfall, wenn kein Oberwert), bremse_gilt (true|false|null), faktor_ohne (1,1|1,15|1,2 oder %),
           markt_qm (Marktdurchschnitt ohne Abschlag oder null), ca (bool) }
     → { qm, grundlage 'faktor'|'bremse'|'marktmiete', faktor, oben_qm, markt_qm, satz, markt_satz } oder null */
  var NEU_FAKTOREN_OHNE = [1.10, 1.15, 1.20];
  function neuFaktorOhne(x) {
    var n = (x == null || x === '') ? NaN : Number(String(x).replace(',', '.'));
    if (!isFinite(n)) return 1.2;
    var f = n > 3 ? n / 100 : n;
    for (var i = 0; i < NEU_FAKTOREN_OHNE.length; i++) if (Math.abs(NEU_FAKTOREN_OHNE[i] - f) < 0.001) return NEU_FAKTOREN_OHNE[i];
    return 1.2;
  }
  function neuMaximum(p) {
    p = p || {};
    var r2n = function (x) { return Math.round(x * 100 + 1e-9) / 100; };
    var de = function (x) { return r2n(x).toFixed(2).replace('.', ','); };
    var num = function (v) { if (v == null || v === '') return null; var x = typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.')); return isFinite(x) && x > 0 ? x : null; };
    var fakt = function (x) {
      var n = num(x); if (n == null) return 1.2;
      var f = n > 3 ? n / 100 : n, L = [1.10, 1.15, 1.20];
      for (var i = 0; i < L.length; i++) if (Math.abs(L[i] - f) < 0.001) return L[i];
      return 1.2;
    };
    var WORT = { mietspiegel: 'laut Mietspiegel', gutachterausschuss: 'laut Gutachterausschuss', naeherung: 'DealPilot-Näherung' };
    var oben = num(p.oben_qm) || num(p.mittel_qm), mittel = num(p.mittel_qm), unten = num(p.unten_qm), ca = p.ca ? 'ca. ' : '';
    var mq = num(p.markt_qm), mv = num(p.markt_von), mb = num(p.markt_bis), an = num(p.anzahl), uk = num(p.umkreis_km);
    var mSp = mq && mv && mb && mb >= mv ? { von: r2n(mv), bis: r2n(mb) } : null;
    var angebote = mq ? { schnitt_qm: r2n(mq), spanne: mSp, anzahl: an ? Math.round(an) : null, umkreis_km: uk ? r2n(uk) : null } : null;
    var angSatz = function (pre) {
      return pre + 'Schnitt ' + de(mq) + ' €/m²' + (mSp ? ', Spanne ' + de(mSp.von) + ' bis ' + de(mSp.bis) + ' €/m²' : '')
        + (an ? ' (' + Math.round(an) + ' Angebote' + (uk ? ', ' + String(Math.round(uk * 10) / 10).replace('.', ',') + ' km' : '') + ')' : '') + '.';
    };
    var mit = p.bremse_gilt !== false;
    var r;
    if (oben) {
      var f = mit ? 1.1 : fakt(p.faktor_ohne), qm = r2n(oben * f);
      var wort = WORT[p.quelle] || 'laut Vergleichsmiete';
      var sp = unten && oben && unten < oben ? { von: r2n(unten), bis: r2n(oben) } : null;
      r = { qm: qm, max_qm: qm, grundlage: mit ? 'bremse' : 'faktor', faktor: f, oben_qm: r2n(oben),
        schnitt_qm: mittel ? r2n(mittel) : null, spanne: sp, herkunft: wort, angebote: angebote,
        satz: mit ? 'Neuvermietung: ' + ca + de(qm) + ' €/m² (Oberwert plus 10 %, Mietpreisbremse § 556d BGB' + (p.bremse_gilt == null ? ', ob sie gilt, bitte prüfen' : '') + ').'
          : 'Neuvermietung: ' + ca + de(qm) + ' €/m² (' + Math.round(f * 100) + ' % des Oberwerts).' };
      r.einordnung = (mittel ? 'Schnitt ' + ca + de(mittel) + ' €/m²' : 'Oberwert ' + ca + de(oben) + ' €/m²') + (sp ? ', Spanne ' + ca + de(sp.von) + ' bis ' + de(sp.bis) + ' €/m²' : '') + ' ' + wort + '.';
      r.angebote_satz = mq ? angSatz('Angebote im Umkreis: ') : null;
    } else if (mq && !mit) {
      r = { qm: r2n(mq), max_qm: r2n(mq), grundlage: 'marktmiete', faktor: null, oben_qm: null, schnitt_qm: r2n(mq), spanne: mSp, herkunft: 'Angebote im Umkreis', angebote: angebote,
        satz: 'Neuvermietung: ' + de(mq) + ' €/m² (Schnitt der Angebote im Umkreis, eine Vergleichsmiete liegt nicht vor).',
        einordnung: angSatz('Angebote im Umkreis: '), angebote_satz: null };
    } else return null;
    r.markt_satz = r.einordnung + (r.angebote_satz ? ' ' + r.angebote_satz : (r.grundlage !== 'marktmiete' ? ' Angebote im Umkreis liegen nicht vor.' : ''));
    return r;
  }
  /* v7410 · Marktdurchschnitt am Objekt OHNE Abschlag (Feld ds2_marktmiete) für die Neuvermietung. App (potenzial.js
     msMarktQuery) und Connector (mcp/mietspiegel.js routeAnfrage) schicken ihn als markt_qm an die Route. */
  function marktQmNeu(get) {
    var v = zahl(get('ds2_marktmiete'));
    return v > 0 ? Math.round(v * 100) / 100 : null;
  }

  /* ── v6310 · STAND DER NÄCHSTEN MIETERHÖHUNG JE MIETQUELLE (Objekt oder Wohnung), je Vertragsart ──────────
     Marcel 06.12.2026: „Es kann ja auch sein, dass man ohne Mieterhöhung weitermachen möchte … Dann wird es grün.
     Geht das auch für Index- und Staffelmieten?“ EINE Regel für Jahresabgleich, Reiter Miete und Connector.
       § 558 (Standard)  offen, wenn der Aufrufer Luft meldet (s558.luft aus sollFuer/teil558, hier nicht neu gerechnet)
       Staffel § 557a    der Termin der nächsten Staffel aus dem Vertrag. Fällig, sobald er erreicht ist (die Staffel wirkt
                         ohne Erklärung). Neue Miete aus Ist plus Betrag bzw. Prozent je Staffel.
       Index § 557b      Erklärung in Textform frühestens 10 Monate nach der letzten Anpassung, wirksam ab dem übernächsten
                         Monat (mhTermine '557b', zusammen ein Jahr, § 557b Abs. 2 und 3). Höhe nur aus dem VPI: der Aufrufer
                         gibt das Ergebnis von DpIndexmiete.rechne mit (index), sonst bleibt die Höhe offen (nie erfunden).
       § 558 ist bei Staffel und Index ausgeschlossen (§ 557a Abs. 2, § 557b Abs. 2 Satz 3), vertragGrenzen sagt dasselbe.
     Erledigt (grün): bewusst ohne Erhöhung weiter (verzicht.bis nach heute), eine künftige Erhöhung derselben Art ist
     eingetragen, oder im laufenden Jahr wurde eine Erhöhung dieser Art schon umgesetzt und keine ist offen.
     o = { mv_art, heute 'JJJJ-MM-TT', ist (€/Monat), liste [{ datum, art, auf }], verzicht { am, bis, grund } | null,
           letzte 'JJJJ-MM-TT' (letzte Anpassung, sonst Mietbeginn), staffel { naechste, wert, art: 'prozent'|'betrag', rhythmus, offen },
           index (DpIndexmiete.rechne) | null, s558 { luft, auf, wirksam_ab 'JJJJ-MM' } | null }
     Kein DOM, keine Einstellung. Prüfer tools/mietpotenzial-pruefen.mjs Abschnitt V. */
  function nz(v) { if (v == null || String(v).trim() === '') return null; var n = zahl(v); return isFinite(n) ? n : null; }
  function istIso(s) { return /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')); }
  function plusJahreIso(iso, n) { return istIso(iso) ? (+iso.slice(0, 4) + n) + iso.slice(4) : null; }
  function erhArt(mv) { var a = String(mv || '').toLowerCase(); return a === 'staffel' || a === 'index' || a === 'gewerbe' ? a : '558'; }
  function staffelMiete(ist, s) {
    var w = nz(s && s.wert); if (!(ist > 0) || w == null || !(w > 0) || (s.art !== 'prozent' && s.art !== 'betrag')) return null;   /* ohne Einheit keine Zahl */
    return Math.round((s.art === 'prozent' ? ist * (1 + w / 100) : ist + w) * 100) / 100;
  }
  function erhoehungStand(o) {
    o = o || {};
    var heute = istIso(o.heute) ? o.heute : heuteIso(), jahr = heute.slice(0, 4), art = erhArt(o.mv_art), ist = nz(o.ist);
    var r = { art: art, stand: 'nichts', erledigt: false, termin: null, auf: null, fehlt: [], norm: null, text: '' };
    var L = (Array.isArray(o.liste) ? o.liste : []).filter(function (x) { return x && istIso(x.datum); })
      .slice().sort(function (a, b) { return a.datum < b.datum ? -1 : (a.datum > b.datum ? 1 : 0); });
    var gleicheArt = function (x) { var a = String(x.art || '558'); return art === '558' ? a === '558' : a === art; };
    if (art === 'gewerbe') { r.text = 'Gewerbemiete: Anpassungen richten sich nach dem Vertrag.'; return r; }
    r.norm = art === 'staffel' ? '§ 557a BGB' : art === 'index' ? '§ 557b BGB' : '§ 558 BGB';
    var v = o.verzicht;
    if (v && istIso(v.bis) && v.bis > heute) {
      r.stand = 'verzichtet'; r.erledigt = true; r.termin = v.bis;
      r.text = 'Bewusst ohne Erhöhung weiter bis ' + deDatum(v.bis) + (v.grund ? ' (' + String(v.grund).replace(/\s*[–—;]\s*/g, ', ') + ')' : '') + '.';
      return r;
    }
    var kommt = L.filter(function (x) { return x.datum > heute && gleicheArt(x); })[0];
    if (kommt) {
      r.stand = 'eingetragen'; r.erledigt = true; r.termin = kommt.datum; r.auf = nz(kommt.auf);
      r.text = 'Erhöhung ab ' + deDatum(kommt.datum) + (r.auf != null ? ' auf ' + eur2(r.auf) : '') + ' eingetragen.';
      return r;
    }
    var diesesJahr = L.filter(function (x) { return x.datum.slice(0, 4) === jahr && x.datum <= heute && gleicheArt(x); }).pop() || null;
    if (art === 'staffel') {
      var s = o.staffel || {}, T = istIso(s.naechste) ? s.naechste : null, offenN = nz(s.offen);
      if (!T) {
        if (diesesJahr) { r.stand = 'umgesetzt'; r.erledigt = true; r.text = 'Staffel am ' + deDatum(diesesJahr.datum) + ' umgesetzt. Der Termin der nächsten Staffel fehlt noch.'; return r; }
        if (offenN === 0) { r.text = 'Alle Staffeln sind umgesetzt. Danach gilt die Miete weiter, eine Erhöhung nach § 558 BGB ist erst nach dem Ende der Staffel möglich.'; return r; }
        r.stand = 'fehlt'; r.fehlt = ['Termin der nächsten Staffel'];
        r.text = 'Staffelmiete: trag den Termin der nächsten Staffel und die Erhöhung je Staffel ein, dann verfolgt DealPilot sie.';
        return r;
      }
      r.termin = T; r.auf = staffelMiete(ist, s);
      if (r.auf == null) r.fehlt = ['Erhöhung je Staffel mit Einheit (Euro oder Prozent)'];
      if (T <= heute) {
        r.stand = 'offen';
        r.text = 'Die Staffel vom ' + deDatum(T) + ' ist fällig' + (r.auf != null ? ', neue Miete ' + eur2(r.auf) + ' im Monat' : '') + '. Sie gilt ohne Erklärung (§ 557a BGB), trag sie ein.';
        return r;
      }
      if (diesesJahr) { r.stand = 'umgesetzt'; r.erledigt = true; r.text = 'Staffel am ' + deDatum(diesesJahr.datum) + ' umgesetzt. Nächste Staffel am ' + deDatum(T) + (r.auf != null ? ' auf ' + eur2(r.auf) : '') + '.'; return r; }
      r.stand = 'kommt'; r.text = 'Nächste Staffel am ' + deDatum(T) + (r.auf != null ? ' auf ' + eur2(r.auf) + ' im Monat' : '') + '. Sie gilt ohne Erklärung.';
      return r;
    }
    if (art === 'index') {
      var I = o.index && o.index.ok && o.index.naechste ? o.index.naechste : null, ver = null, wirk = null;
      if (I) { ver = I.erklaerung; wirk = I.wirksam; }
      else {
        var basis = istIso(o.letzte) ? o.letzte : null;
        if (!basis) { r.stand = 'fehlt'; r.fehlt = ['Mietbeginn oder letzte Anpassung'];
          r.text = 'Indexmiete: trag den Mietbeginn oder die letzte Anpassung ein, dann rechnet DealPilot den nächsten Termin.'; return r; }
        var t = mhTermine({ art: '557b', letzte: basis, heute: heute.slice(0, 7) });
        ver = t.verlangbar_ab; wirk = t.wirksam_ab;
      }
      r.termin = ver + '-01'; r.wirksam_ab = wirk;
      if (I) r.auf = I.miete_neu;
      var hYm = heute.slice(0, 7);
      if (ver <= hYm) {
        if (I && !(I.plus_monat > 0.004)) { r.text = 'Der Verbraucherpreisindex ist seit der letzten Anpassung nicht gestiegen, eine Erhöhung ist nicht offen.'; return r; }
        r.stand = 'offen';
        r.text = 'Indexmiete: Erklärung in Textform ab sofort möglich, die neue Miete gilt ab ' + mmjj(wirk) + (r.auf != null ? ', möglich ' + eur2(r.auf) + ' im Monat' : ', die Höhe ergibt sich aus dem Verbraucherpreisindex') + ' (§ 557b Abs. 3 BGB).';
        return r;
      }
      if (diesesJahr) { r.stand = 'umgesetzt'; r.erledigt = true; r.text = 'Indexanpassung am ' + deDatum(diesesJahr.datum) + ' umgesetzt. Nächste Erklärung frühestens ' + mmjj(ver) + '.'; return r; }
      r.stand = 'kommt'; r.text = 'Nächste Indexanpassung: Erklärung frühestens ' + mmjj(ver) + ', wirksam ab ' + mmjj(wirk) + (r.auf != null ? ', möglich ' + eur2(r.auf) + ' im Monat' : '') + '.';
      return r;
    }
    var m = o.s558 || null;
    if (m && m.luft) {
      r.stand = 'offen'; r.auf = nz(m.auf); r.termin = /^\d{4}-\d{2}/.test(m.wirksam_ab || '') ? String(m.wirksam_ab).slice(0, 7) + '-01' : null;
      r.text = 'Erhöhung nach § 558 BGB möglich' + (r.auf != null ? ' auf ' + eur2(r.auf) + ' im Monat' : '') + (r.termin ? ', frühestens wirksam ab ' + deDatum(r.termin) : '') + '.';
      return r;
    }
    if (diesesJahr) { r.stand = 'umgesetzt'; r.erledigt = true; r.text = 'Erhöhung am ' + deDatum(diesesJahr.datum) + ' umgesetzt.'; return r; }
    r.text = 'Heute ist keine Erhöhung nach § 558 BGB offen.';
    return r;
  }
  /** v6310 · Vorschlag „ohne Erhöhung weiter bis“: der nächste mögliche Termin. Staffel: die Staffel danach, sonst in einem Jahr. */
  function verzichtVorschlag(o) {
    o = o || {};
    var heute = istIso(o.heute) ? o.heute : heuteIso(), art = erhArt(o.mv_art), s = o.staffel || {};
    if (art === 'staffel' && istIso(s.naechste)) {
      var rh = Math.max(1, Math.round(nz(s.rhythmus) || 1)), b = plusJahreIso(s.naechste, rh);
      while (b <= heute) b = plusJahreIso(b, rh);
      return b;
    }
    return plusJahreIso(heute, 1);
  }

  /* ══ v6510 · MIETERHÖHUNGSVERLANGEN NACH § 558a BGB: Fristen auf den TAG, Kappung über die Liste ══════════════════
     Marcel 07.12.2026 („ja“ zum Paket Mieterhöhungsschreiben). mhTermine() rechnet in Monaten (Mietleiter, Übersicht). Ein
     Schreiben braucht den Tag: § 558 Abs. 1 Satz 2 (Verlangen frühestens ein Jahr nach der letzten Erhöhung), Satz 1 (Miete
     zum Wirksamwerden seit 15 Monaten unverändert), § 558b Abs. 1 (geschuldet mit Beginn des dritten Kalendermonats nach
     Zugang), § 558b Abs. 2 (Zustimmung bis zum Ablauf des zweiten Kalendermonats nach Zugang), § 558 Abs. 3 (Kappungsgrenze
     innerhalb von drei Jahren, Erhöhungen nach §§ 559 bis 560 nicht mitgezählt).
     Die Kappung von zulaessig() geht von der HEUTIGEN Miete aus. Gab es in den drei Jahren vor dem Wirksamwerden schon eine
     Erhöhung, ist die Grenze enger. Hier: Ausgangsmiete = Miete am Tag (Wirksamwerden minus drei Jahre) laut Liste der
     Mieterhöhungen (Eintrag { datum (wirksam), art, von, auf }), bei Vertragsbeginn danach die Miete zu Vertragsbeginn.
     p: { zugang 'JJJJ-MM-TT', letzte 'JJJJ-MM-TT' (wirksam der letzten Änderung nach § 558, sonst Vertragsbeginn), mv_beginn,
          liste [Einträge], ist (€/Monat heute), auf (verlangte €/Monat), kappung_pct (15|20) }
     Ergebnis: { ok, fehler[], hinweise[], zugang, zustimmung_bis, wirksam_ab, verlangbar_ab, sperrfrist_ok, wartefrist_ab,
                 kappung: { pct, basis, basis_datum, plus559, grenze_monat, plus_pct, eingehalten } } */
  function isoPlusMonate(iso, n) {
    if (!istIso(iso)) return null;
    var j = +iso.slice(0, 4), m = +iso.slice(5, 7) - 1 + n, t = +iso.slice(8, 10);
    j += Math.floor(m / 12); m = ((m % 12) + 12) % 12;
    var letzter = new Date(Date.UTC(j, m + 1, 0)).getUTCDate();
    return j + '-' + String(m + 1).padStart(2, '0') + '-' + String(Math.min(t, letzter)).padStart(2, '0');
  }
  function isoVortag(iso) { var d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - 1); return d.toISOString().slice(0, 10); }
  function monatsErster(iso) { return iso.slice(0, 7) + '-01'; }
  /** erster Monatserste am oder nach iso */
  function abMonatserstem(iso) { return iso.slice(8, 10) === '01' ? iso : plusMonate(iso, 1) + '-01'; }
  /* ── v6510d · EINE Abbildung Objekt → Parameter der Mietspiegel-Route ─────────────────────────────────
     Gemessen 07.12.2026 (2026-032 Wohnung 1): die App fragte die Route MIT den Merkmalen der Wohnung (Ausstattung,
     Lage, Straße, Zu-/Abschläge), der Connector OHNE (Weg des Quick-Checks) und dazu mit der Wohnungsfläche als
     Fläche des ganzen Objekts. Rückfrage 654,00 €, Brief 604,80 €. Seitdem bilden beide die Abfrage HIER:
     App potenzial.js msMerkmalQuery/msWerteFuer, Connector services/mcp/mietspiegel.js routeAnfrage (mieterhoehung,
     mietpotenzial, mietspiegel). wert: function(feld) bzw. Objekt { feld: wert } (App: Eingabefeld, Backend:
     gespeicherte Daten). Reihenfolge, trim und erstes Komma zu Punkt wie bis v6510 in potenzial.js. */
  var MS_MERKMAL_FELDER = [['standardstufe', 'standardstufe'], ['mikrolage', 'mikrolage'], ['mod_punkte', 'mod_punkte'],
    ['zustand', 'ds2_zustand'], ['zieljahr', 'zb_fertig_jahr'], ['mietstg', 'mietstg'],
    ['lage', 'ms_lage'], ['ausstattung', 'ms_ausst'], ['merkmale', 'ms_merk'],   /* v3880 · Merkmale laut Mietspiegel */
    ['strasse', 'str'], ['hnr', 'hnr'],   /* v5910 · Lage laut Mietspiegel je Adresse */
    ['objektart', 'objart']];   /* v5080 · Häuser: Zuschlag oder Ausschluss laut Mietspiegel */
  function msMerkmalPaare(wert) {
    var get = typeof wert === 'function' ? wert : function (f) { return wert ? wert[f] : null; };
    var out = [];
    MS_MERKMAL_FELDER.forEach(function (x) {
      var v = get(x[1]);
      if (v == null) return;
      v = String(v).trim();
      /* Dezimalkomma zu Punkt NUR bei einer Zahl („3,5“ Punkte). Bis v6510 traf replace(',', '.') jeden Wert: aus der Liste
         „balkon,gegensprechanlage“ wurde „balkon.gegensprechanlage“, die Route (split an ',') kannte dann keines der beiden
         Merkmale. Gemessen 07.12.2026 mit tools/mietspiegel-gleichlauf-pruefen.mjs (Gegenprobe K), Minden 35 m²: ohne die
         Zuschläge 10,20 statt 11,09 €/m² oben (Balkon und Gegensprechanlage fehlten). */
      if (v !== '') out.push([x[0], /^[-+]?\d+,\d+$/.test(v) ? v.replace(',', '.') : v]);
    });
    return out;
  }
  /** Zahl der erfassten Wohnungen für die Route (alle Einheiten außer Gewerbe, auch ohne Fläche) */
  function msEinheitenZahl(einheiten) { return (Array.isArray(einheiten) ? einheiten : []).filter(function (e) { return e && e.art !== 'gewerbe'; }).length; }
  /** Fläche: { fl (Zahl, auf 2 Stellen), ganz (keine Einheiten erfasst: Fläche des ganzen Objekts), einheiten_objekt (Feld Einheiten),
      einheiten_erfasst (msEinheitenZahl) } → [[name, wert]]. Ganzes Objekt: wfl_objekt (+ einheiten aus dem Feld), die Route teilt
      nach EINER Regel (naeherung.js wohnungQuery). Mit Einheiten: wfl = Wohnungsgröße, einheiten = erfasste Wohnungen (auch 1). */
  function msFlaechePaare(o) {
    o = o || {};
    var fl = Math.round(Number(o.fl) * 100) / 100;
    if (o.ganz) {
      var p = [['wfl_objekt', String(fl)]];
      if (Number(o.einheiten_objekt) > 0) p.push(['einheiten', String(Math.round(Number(o.einheiten_objekt)))]);
      return p;
    }
    var q = [['wfl', String(fl)]];
    if (Number(o.einheiten_erfasst) >= 1) q.push(['einheiten', String(Math.round(Number(o.einheiten_erfasst)))]);
    return q;
  }

  /* ── v6510d · Absender des Mieterhöhungsschreibens (App mieterhoehung-schreiben.js und Connector mieterhoehungSchreiben.js) ──
     Gehört das Objekt einem Halter (Feld halter = Mandant, nicht „privat“), schreibt der Halter: Name und Anschrift aus
     den Mandanten (Einstellungen › Mandanten › Identifikation: ident.strasse, ident.ort „PLZ Ort“). Sonst und wenn dort die
     Anschrift fehlt, das Profil (user_company, user_name, pdf_address, pdf_plz, pdf_city). Telefon und E-Mail kommen immer
     aus dem Profil (Kontakt). o = { profil, halter_id, mandanten (Liste), wahl ('halter' | 'profil' | leer = Vorgabe) } */
  function briefAbsender(o) {
    o = o || {};
    var s = o.profil || {};
    var t = function (v) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim(); };
    var prof = { firma: t(s.user_company), name: t(s.user_name), strasse: t(s.pdf_address), plz: t(s.pdf_plz), ort: t(s.pdf_city) };
    var kontakt = { telefon: t(s.pdf_phone), email: t(s.pdf_email) };
    var hid = t(o.halter_id);
    var h = null, hinweis = null;
    if (hid && hid !== 'privat') {
      var m = (Array.isArray(o.mandanten) ? o.mandanten : []).filter(function (x) { return x && String(x.id) === hid; })[0] || null;
      if (!m) hinweis = 'Der Halter am Objekt ist in den Mandanten nicht zu finden. Absender ist dein Profil.';
      else {
        var id = m.ident || {};
        var oz = t(id.ort), mz = /^(\d{4,5})\s+(.+)$/.exec(oz);
        h = { firma: t(m.name), name: '', strasse: t(id.strasse), plz: mz ? mz[1] : '', ort: mz ? t(mz[2]) : oz, rechtsform: m.rechtsform || null };
        h.anschrift = !!(h.firma && h.strasse && oz);
        if (!h.anschrift) hinweis = 'Das Objekt gehört ' + (h.firma || 'einer Gesellschaft') + ', dort ist keine vollständige Anschrift hinterlegt (Einstellungen › Mandanten › Identifikation). Absender ist deshalb dein Profil.';
      }
    }
    var halterGeht = !!(h && h.anschrift);
    var quelle = o.wahl === 'profil' ? 'profil' : (halterGeht ? 'halter' : 'profil');
    var q = quelle === 'halter' ? h : prof;
    var v = { quelle: quelle, firma: q.firma, name: q.name, strasse: q.strasse, plz: q.plz, ort: q.ort, telefon: kontakt.telefon, email: kontakt.email,
      halter: h ? { name: h.firma, anschrift: h.anschrift, rechtsform: h.rechtsform } : null, halter_moeglich: halterGeht, hinweis: hinweis };
    v.anzeigename = v.firma || v.name;
    v.ortzeile = (v.plz + ' ' + v.ort).trim();
    v.vollstaendig = !!(v.anzeigename && v.strasse && v.ortzeile);
    v.profil_vollstaendig = !!((prof.firma || prof.name) && prof.strasse && (prof.plz + prof.ort));
    return v;
  }

  /** § 558b: Zugang -> { zustimmung_bis (Ablauf des zweiten Kalendermonats), wirksam_ab (Beginn des dritten) } */
  function fristen558b(zugang) {
    if (!istIso(zugang)) return null;
    var w = plusMonate(zugang, 3) + '-01';
    return { zugang: zugang, zustimmung_bis: isoVortag(w), wirksam_ab: w, klage_bis: isoVortag(plusMonate(w, 3) + '-01') };
  }
  /** Letzte Änderung der Miete bis zum Tag `bis` (nicht §§ 559 bis 560): jüngster Eintrag der Liste, das Feld mv_letzte_erhoehung,
      sonst der Vertragsbeginn. e: { erhoehungen|_erhoehungen [], mv_letzte_erhoehung, mv_beginn } → { datum, art: 'erhoehung'|'beginn'|null, beginn } */
  function letzteAenderung(e, bis) {
    e = e || {};
    var b0 = istIso(bis) ? bis : heuteIso();
    var roh = Array.isArray(e.erhoehungen) ? e.erhoehungen : (Array.isArray(e._erhoehungen) ? e._erhoehungen : []);
    var L = roh.filter(function (x) { return x && istIso(x.datum) && x.datum <= b0 && x.art !== '559'; }).map(function (x) { return x.datum; }).sort();
    var f = istIso(String(e.mv_letzte_erhoehung || '').slice(0, 10)) ? String(e.mv_letzte_erhoehung).slice(0, 10) : null;
    var beg = istIso(String(e.mv_beginn || '').slice(0, 10)) ? String(e.mv_beginn).slice(0, 10) : null;
    var x = [L.length ? L[L.length - 1] : null, f && f <= b0 ? f : null].filter(Boolean).sort().pop() || null;
    if (x && beg && x < beg) x = null;   /* eine Erhöhung vor dem Vertragsbeginn gehört zum alten Vertrag */
    return { datum: x || beg, art: x ? 'erhoehung' : (beg ? 'beginn' : null), beginn: beg };
  }
  function verlangen558(p) {
    p = p || {};
    var r = { ok: false, fehler: [], hinweise: [] };
    var zug = istIso(p.zugang) ? p.zugang : heuteIso();
    var f = fristen558b(zug);
    r.zugang = zug; r.zustimmung_bis = f.zustimmung_bis; r.klage_bis = f.klage_bis;
    var beginn = istIso(p.mv_beginn) ? p.mv_beginn : null;
    var letzte = istIso(p.letzte) ? p.letzte : beginn;
    var wirk = f.wirksam_ab;
    if (!letzte) {
      r.fehler.push('Weder der Beginn des Mietvertrags noch die letzte Erhöhung ist eingetragen. Ohne sie lässt sich die Sperrfrist (§ 558 Abs. 1 BGB) nicht prüfen.');
      r.sperrfrist_ok = null;
    } else {
      r.verlangbar_ab = isoPlusMonate(letzte, 12);
      r.wartefrist_ab = isoPlusMonate(letzte, 15);
      r.sperrfrist_ok = zug >= r.verlangbar_ab;
      if (!r.sperrfrist_ok) r.fehler.push('Das Verlangen darf frühestens am ' + deDatum(r.verlangbar_ab) + ' zugehen, ein Jahr nach der letzten Erhöhung bzw. dem Vertragsbeginn (§ 558 Abs. 1 Satz 2 BGB).');
      var w15 = abMonatserstem(r.wartefrist_ab);
      if (w15 > wirk) { wirk = w15; r.hinweise.push('Wirksam erst ab ' + deDatum(wirk) + ': die Miete muss zu diesem Zeitpunkt seit 15 Monaten unverändert sein (§ 558 Abs. 1 Satz 1 BGB).'); }
    }
    r.wirksam_ab = wirk;
    /* Kappung § 558 Abs. 3 */
    var k = zahl(p.kappung_pct); if (k !== 15 && k !== 20) k = 20;
    var ist = zahl(p.ist), auf = zahl(p.auf);
    var stichtag = isoPlusMonate(wirk, -36);
    if (beginn && beginn > stichtag) stichtag = beginn;
    var L = (Array.isArray(p.liste) ? p.liste : []).filter(function (x) { return x && istIso(x.datum) && x.datum <= wirk && (!beginn || x.datum >= beginn); })
      .sort(function (a, b) { return a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : 0; });
    var basis = null, basisDatum = stichtag;
    var vor = L.filter(function (x) { return x.datum <= stichtag && zahl(x.auf) > 0; });
    var nach = L.filter(function (x) { return x.datum > stichtag; });
    if (vor.length) basis = zahl(vor[vor.length - 1].auf);
    else if (nach.length && zahl(nach[0].von) > 0) basis = zahl(nach[0].von);
    else basis = ist;
    var plus559 = nach.filter(function (x) { return x.art === '559'; }).reduce(function (a, x) { return a + Math.max(0, zahl(x.auf) - zahl(x.von)); }, 0);
    var grenze = basis > 0 ? Math.floor((basis * (1 + k / 100) + plus559) * 100 + 1e-6) / 100 : null;
    r.kappung = { pct: k, basis: basis > 0 ? Math.round(basis * 100) / 100 : null, basis_datum: basisDatum, plus559: Math.round(plus559 * 100) / 100,
      grenze_monat: grenze, erhoehungen_im_zeitraum: nach.filter(function (x) { return x.art !== '559'; }).length,
      plus_pct: basis > 0 && auf > 0 ? Math.round(((auf - plus559) / basis - 1) * 10000) / 100 : null,
      eingehalten: grenze == null || !(auf > 0) ? null : auf <= grenze + 0.005 };
    if (r.kappung.eingehalten === false) r.fehler.push('Die verlangte Miete überschreitet die Kappungsgrenze von ' + k + ' % in drei Jahren (§ 558 Abs. 3 BGB): höchstens ' + eur2(grenze) + ' im Monat.');
    if (auf > 0 && !(auf >= ist + 1)) r.fehler.push('Die verlangte Miete liegt nicht mindestens einen Euro über der heutigen Miete.');
    r.ok = !r.fehler.length;
    return r;
  }

  g.DpMietpotenzial = {
    fristen558b: fristen558b, verlangen558: verlangen558, letzteAenderung: letzteAenderung, isoPlusMonate: isoPlusMonate,   /* v6510 · Mieterhöhungsschreiben */
    MS_MERKMAL_FELDER: MS_MERKMAL_FELDER, msMerkmalPaare: msMerkmalPaare, msEinheitenZahl: msEinheitenZahl, msFlaechePaare: msFlaechePaare,   /* v6510d · EINE Abfrage App und Connector */
    briefAbsender: briefAbsender,   /* v6510d · Absender Halter oder Profil */
    MS_ART: MS_ART, MS_WAHL: MS_WAHL, HW_MS: HW_MS,   /* v3246 */
    ymAus: ymAus, mietspiegelAus: mietspiegelAus, mietspiegelWert: mietspiegelWert, abschlagStufe: abschlagStufe, vglAusAngebot: vglAusAngebot,   /* v3246 */
    bremseObjekt: bremseObjekt, kappungEigen: kappungEigen, abschlagObjekt: abschlagObjekt, marktQmObjekt: marktQmObjekt,   /* v7375 · App und Connector */
    neuMaximum: neuMaximum, neuFaktorOhne: neuFaktorOhne, marktQmNeu: marktQmNeu,   /* v7410 · Neuvermietung: Oberwert × Faktor, Markt nur Einordnung */
    MS_REG: MS_REG, mietspiegelRegister: mietspiegelRegister,   /* v3250 */
    PRAEFIX: PRAEFIX, TERMIN_REGEL: TERMIN_REGEL,
    zahl: zahl, plusMonate: plusMonate, mmjj: mmjj, deDatum: deDatum,
    gemeindeFinden: gemeindeFinden, kappungAus: kappungAus, mietpreisbremseAus: mietpreisbremseAus,
    wirksamNachZugang: wirksamNachZugang, mhTermine: mhTermine, umlage559: umlage559, vertragGrenzen: vertragGrenzen,
    sollFuer: sollFuer, zulaessig: zulaessig, neuvermietung: neuvermietung,
    teil558: teil558, teilVertrag: teilVertrag,   /* v3244 */
    zielmieteVorschlag: zielmieteVorschlag,   /* v3130 · N115 */
    BREMSE_AUSNAHME: BREMSE_AUSNAHME, zielmieteBremse: zielmieteBremse,   /* v3312 */
    erhoehungStand: erhoehungStand, verzichtVorschlag: verzichtVorschlag, staffelMiete: staffelMiete,   /* v6310 */
    zielbildReihe: zielbildReihe, sollZeitpunkt: sollZeitpunkt, sanierungsHinweis: sanierungsHinweis   /* v7380 */
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = g.DpMietpotenzial;
})(typeof window !== 'undefined' ? window : globalThis);
