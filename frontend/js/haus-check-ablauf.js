/* haus-check-ablauf.js · v5130 KK6 · Haus-Check: vom bezahlten Bericht (Landing) bzw. vom Marktbericht des Objekts (App)
   zum PDF. Rechnet NICHTS selbst: Haus-Score, Leistbarkeit und Kaufen oder mieten kommen aus js/eigennutzer-kern.js,
   Wert, Beleihungswert und Umfeld aus dem Backend (POST /public/hauscheck/bericht bzw. /marktbericht/hauscheck-objekt),
   das Dokument aus js/haus-check-pdf.js.

   DpHausCheckAblauf.html({ e, d, bericht, adresse }) -> Promise<html>
     e        Eingaben wie der Demo-Adapter: { kp, wfl, bj, ek, netto, plz, objektart, zustand, weg }
     d        Marktdaten aus DpEigennutzerKern.daten(plz, bj, wfl)
     bericht  { wert, belw, umfeld, karte } aus dem Backend (Weißliste)
   DpHausCheckAblauf.laden(blob, name)   speichert ein PDF im Browser
   Das Netto-Einkommen bleibt im Browser (nur Kern und Dokument). */
(function (root) {
  'use strict';
  function wertFuerKern(W) { return W && W.verfuegbar && W.betrag > 0 ? { betrag: W.betrag } : null; }
  function foerderung(e) {
    var F = root.DpFoerderung; if (!F || typeof F.passend !== 'function') return [];
    try {
      var f = F.passend({ nutzung: 'eigen', kauf: true, baujahr: e.bj, energieklasse: e.energieklasse || (e.zustand && e.zustand.energieklasse) || null, massnahmen: ['heizung', 'huelle'] });   /* pp6 · Kauf und die typischen Sanierungen danach (Heizung, Hülle), wie das Muster */
      return (f.liste || []).map(function (x) { return { name: x.name, warum: x.warum || '', betrag: x.betrag || '', satz: [x.warum, x.betrag].filter(Boolean).join(' ') }; });
    } catch (err) { return []; }
  }
  /* v5240f1 · eigene Modernisierungspunkte aus der App (e.zustand.mod_punkte) mit nennen, die Landing gibt nur die Stufe */
  function zustandText(z) {
    var t = ({ unsaniert: 'unsaniert', teilweise: 'teilweise modernisiert', ueberwiegend: 'überwiegend modernisiert', kernsaniert: 'kernsaniert' })[z.stufe] || null;
    var p = typeof z.mod_punkte === 'number' && isFinite(z.mod_punkte) ? z.mod_punkte : null;
    if (t && p != null) { if (z.stufe === 'unsaniert' && p >= 2) t = 'mit kleinen Modernisierungen'; t += ', ' + String(Math.round(p * 10) / 10).replace('.', ',') + ' Punkte nach Anlage 2 ImmoWertV'; }
    return t;
  }
  function html(o) {
    var E = root.DpEigennutzerKern, P = root.DpHausCheck;
    if (!E || !P) return Promise.reject(new Error('Kern oder PDF-Baustein fehlt'));
    var e = Object.assign({}, o.e || {}), b = o.bericht || {};
    e.wert = wertFuerKern(b.wert);
    var r = E.rechne(e, o.d || {});
    if (!r || !r.ok) return Promise.reject(new Error((r && r.hinweis) || 'Der Haus-Check rechnet nur für Einfamilien-, Zweifamilien-, Doppel- und Reihenhaus und die Eigentumswohnung.'));
    var haus = r.kern || r;
    return P.dokument({
      haus: haus,
      wert: b.wert && b.wert.verfuegbar ? b.wert : (b.wert || null),
      belw: b.belw && b.belw.verfuegbar ? b.belw : null,
      umfeld: b.umfeld || null,
      karte: b.karte || null,
      /* pp6 · Lage, Vergleichsmiete und Angebotspreise am Ort aus derselben Berichtsantwort (bisher ungenutzt) */
      amort: b.am_ort || null, region: b.region || null, gruppen: r.gruppen || null,   /* pp6 · Marktdaten am Ort, Noten inkl. Leistbarkeit */
      lage: b.lage || null, vmiete: b.vergleichsmiete || null, markt: b.markt || null, stichtag: b.stichtag || null,
      /* D10 · Befund 3/4: Grund ohne Vergleichsmiete (Mietspiegel endet bzw. Ort unklar) für die Zeile im Bericht */
      miete_ende: (r && r.miete_ende) || (o.d && o.d.mieteEnde) || null, ort_unklar: !!((r && r.ort_unklar) || (o.d && o.d.ortUnklar)),
      anrechnung: o.anrechnung || null,
      darlehen: e.darlehen || null,   /* v5420h4 · Darlehen aus der App (Bestand), auf der Landing leer */
      objekt: { adresse: o.adresse || ((e.plz || '') + ' ' + ((o.d && o.d.gebiet) || '')).trim(), objektart: String(e.objektart || 'efh').toLowerCase(),
        baujahr: e.bj, wfl: e.wfl, kaufpreis: e.kp, unterlagen: e.unterlagen || [], foerderung: o.foerderung || foerderung(e),
        gsfl: e.gsfl || null, keller: e.keller || null, geschosse: e.geschosse || null, dach: e.dach || null, ausst: e.ausst || null, ek: e.ek || 0, ek_eingetragen: !!e.ek_eingetragen, str: e.str || '',   /* v5440h6 */
       
        /* pp6 · Zustand, Heizung und Energieklasse aus der Eingabe */
        zustand_text: e.zustand && e.zustand.stufe ? zustandText(e.zustand) : null, sanierung: e.sanierung > 0 ? e.sanierung : null,
        modernisiert: !!(e.zustand && /teilweise|ueberwiegend|kernsaniert/.test(e.zustand.stufe || '')),
        heizung_baujahr: e.zustand && e.zustand.heizung_baujahr || null, energieklasse: (e.zustand && e.zustand.energieklasse) || e.energieklasse || null }
    }).then(function (h) { return { html: h, haus: haus, r: r, anrechnung: o.anrechnung || null }; });
  }
  function laden(blob, name) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name || 'DealPilot Haus-Check.pdf';
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  }
  root.DpHausCheckAblauf = { html: html, laden: laden, version: 'v5420h4' };   /* v5180e1 · o.foerderung aus dem Objekt (Bedingungsprüfung, Ratenwirkung) */
})(typeof window !== 'undefined' ? window : this);
