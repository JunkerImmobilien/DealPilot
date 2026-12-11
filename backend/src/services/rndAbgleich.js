'use strict';
/* ═══════════════════════════════════════════════════════════════════════
   services/rndAbgleich.js — v7040 (rnd-gutachten-1)
   RND-KERN GEGEN FERTIGE GUTACHTEN (Massstab) UND ERSTEINSCHAETZUNGEN (Vergleich)

   Marcel 08.12.2026 („ok so machen wir das“):
     - Ersteinschaetzungen von gutachten.org weiter sammeln, aber nur als VERGLEICH, nie als Sollwert
       (der Partner verkauft kuerzere RND fuer hoehere AfA, sein Modell schaetzt eher kurz).
     - Massstab sind die FERTIGEN Gutachten aus Beauftragungen (Sachverstaendiger). Jedes fertige
       Gutachten dient automatisch als Prueffall.
     - Ab etwa 20 echten Faellen je Baujahr-Gruppe bzw. Modernisierungsgrad auswerten und Marcel konkrete
       Kernaenderungen VORSCHLAGEN. Marcel entscheidet. Der Kern wird NIE automatisch geaendert.

   Gemessen 08.12.2026 (Vertrag „Evalion Partner Form API“ 0.2.0 und GET auf 26DP04227/26DP04229 in der
   Testumgebung): die Partner-API liefert zu einem beauftragten Gutachten KEIN Ergebnis. Es gibt nur
   status (ordered) und customerStatus (ordered → appraisalInProgress → appraisalSent …); das Feld
   `result` ist laut Vertrag allein die Spanne der Ersteinschaetzung (Lite). Kein Webhook, kein
   Dokument-Download (Dateien sind nur Uploads an den Partner), GET /partner/requests (Liste) ist 501.
   Das PDF geht per Mail an den Anfragenden (Junker Solution). Deshalb traegt der Admin die Eckdaten
   des fertigen Gutachtens ein (Admin › Gutachtenauftraege), DealPilot misst dabei den Kern.

   Ablage (keine Migration): Tabelle gutachter_anfragen, Zeile des vollstaendigen Gutachtens
   (formular 'remaining-useful-life'):
     ergebnis.gutachten = { typ:'gutachten', rnd_jahre, gnd_jahre, mod_punkte, stichtag, baujahr, verfahren,
                            eingetragen_am, quelle:'admin' }
     ergebnis.partner_stand = { status, customer_status, gelesen_am }   (Admin › „Stand abrufen“)
     kern = Kern zum Zeitpunkt der Beauftragung (seit v7040) bzw. beim Eintragen, dazu
            kern.mit_gutachten_eckdaten = derselbe Kern mit Baujahr, Stichtag, GND und Punkten DES GUTACHTENS
            kern.bei_eintrag            = Kern zum Zeitpunkt des Eintragens
   Ersteinschaetzungen bleiben, wie sie sind (formular 'remaining-useful-life-lite', ergebnis = Spanne).

   Diese Datei ist die EINE Stelle fuer die Auswertung: tools/rnd-partner-abgleich.mjs und die Kachel
   „Kern gegen Gutachten“ im Admin lesen dieselben Funktionen.
   ═══════════════════════════════════════════════════════════════════════ */
const crypto = require('crypto');
const ev = require('./evalionClient');

const SCHWELLE_VORSCHLAG = 20;     /* Marcel 08.12.2026: ab etwa 20 echten Gutachten je Gruppe */
const SCHWELLE_JAHRE = 2;          /* erst ab 2 Jahren Median-Abweichung lohnt ein Vorschlag */
const VERFAHREN = ['punktraster', 'linear', 'technisch', 'sonstiges'];
const LITE = 'remaining-useful-life-lite', VOLL = 'remaining-useful-life';

/* ── Eingabe des Admins pruefen ─────────────────────────────────────────── */
function zahl(v) {
  if (v == null || v === '') return null;
  const n = Number(String(v).trim().replace(',', '.'));
  return isFinite(n) ? n : NaN;
}
/** Eckdaten eines fertigen Gutachtens. Nur Zahlen, kein Freitext (keine Namen, keine Adressen). */
function werteGutachten(b, heute) {
  b = b || {};
  const f = [];
  const jetzt = heute ? new Date(heute) : new Date();
  const rnd = zahl(b.rnd_jahre), gnd = zahl(b.gnd_jahre), pkt = zahl(b.mod_punkte), bj = zahl(b.baujahr);
  if (rnd == null || !(rnd >= 1 && rnd <= 100)) f.push({ path: 'rnd_jahre', message: 'Restnutzungsdauer des Gutachtens in Jahren (1 bis 100).' });
  if (gnd != null && !(gnd >= 20 && gnd <= 120)) f.push({ path: 'gnd_jahre', message: 'Gesamtnutzungsdauer 20 bis 120 Jahre oder leer.' });
  if (pkt != null && !(pkt >= 0 && pkt <= 20)) f.push({ path: 'mod_punkte', message: 'Modernisierungspunkte 0 bis 20 oder leer.' });
  if (bj != null && !(bj >= 1800 && bj <= jetzt.getFullYear() && Number.isInteger(bj))) f.push({ path: 'baujahr', message: 'Baujahr als Jahreszahl oder leer.' });
  let st = b.stichtag == null || b.stichtag === '' ? null : String(b.stichtag).trim();
  if (st != null) {
    const m = st.match(/^(\d{4})-(\d{2})-(\d{2})$/) || st.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
    let iso = null;
    if (m && m[0].includes('-')) iso = m[1] + '-' + m[2] + '-' + m[3];
    else if (m) iso = m[3] + '-' + String(m[2]).padStart(2, '0') + '-' + String(m[1]).padStart(2, '0');
    const d = iso ? new Date(iso + 'T00:00:00Z') : null;
    if (!d || isNaN(d) || d.toISOString().slice(0, 10) !== iso || d.getTime() > jetzt.getTime() + 86400000 || d.getUTCFullYear() < 1990) {
      f.push({ path: 'stichtag', message: 'Wertermittlungsstichtag als Datum (TT.MM.JJJJ) oder leer.' });
    } else st = iso;
  }
  const vf = b.verfahren == null || b.verfahren === '' ? null : String(b.verfahren).trim().toLowerCase();
  if (vf != null && VERFAHREN.indexOf(vf) < 0) f.push({ path: 'verfahren', message: 'Verfahren: ' + VERFAHREN.join(', ') + ' oder leer.' });
  if (f.length) return { fehler: f };
  return { werte: { typ: 'gutachten', rnd_jahre: rnd, gnd_jahre: gnd, mod_punkte: pkt, stichtag: st, baujahr: bj, verfahren: vf } };
}

/* ── Kern messen (derselbe Weg wie routes/gutachterpartner.js kernMessen, mit Eckdaten des Gutachtens) ── */
function kernRechnen(kerne, eingabe) {
  const r = kerne.rnd(eingabe);
  return { final_rnd: r.final_rnd, verfahren: r.verfahren, quelle: r.final_source, eingabe: r.input || eingabe };
}
async function kernMessen(query, userId, objektId, eckdaten) {
  if (!objektId) return { fehlt: 'kein DealPilot-Objekt' };
  try {
    const o = await query('SELECT data FROM objects WHERE id=$1 AND user_id=$2', [objektId, userId]);
    if (!o.rowCount) return { fehlt: 'Objekt nicht gefunden' };
    const kerne = require('./rechenkerne');
    const eingabe = kerne.rndAusObjekt(o.rows[0].data || {});
    const k = kernRechnen(kerne, eingabe);
    k.version = (kerne.herkunft && kerne.herkunft().version) || null;
    k.gemessen_am = new Date().toISOString();
    if (eckdaten) {
      const ueber = {};
      if (eckdaten.baujahr != null) ueber.baujahr = eckdaten.baujahr;
      if (eckdaten.stichtag) ueber.stichtag = eckdaten.stichtag;
      if (eckdaten.gnd_jahre != null) ueber.gnd = eckdaten.gnd_jahre;
      if (eckdaten.mod_punkte != null) ueber.modPoints = eckdaten.mod_punkte;   /* der Kern rundet selbst (clampInt) */
      k.mit_gutachten_eckdaten = Object.assign(kernRechnen(kerne, Object.assign({}, eingabe, ueber)), { ueberschrieben: Object.keys(ueber) });
    }
    return k;
  } catch (e) { return { fehlt: 'Kern nicht rechenbar: ' + e.message }; }
}

/* ── v7450 · Homepage-Anfragen durch den Kern (Marcel 11.12.2026: „jede anfrage mit den daten und auch jede beauftragung
   danach durch unseren kern schieben und darauf abgleichen“) ─────────────────────────────────────────────────────────
   Die Homepage schickt keine DealPilot-Objekte, sondern das Partnerformat. Hier die Umkehrung von
   frontend/js/gutachterpartner-abbildung.js (MOD_STUFE, MOD_BAUTEIL, OBJART): Partnerwerte -> Felder des Objekts, die
   der RND-Kern (rnd-calc.js mapDealPilotObject) liest. 10-15 und 15-20 Jahre fallen beide auf „10 - 20 Jahre“, die Stufe
   des Objekts. Kernsanierung (renovation.hasRenovations = yes) setzt kein Gewerk, die Modernisierungsstufen gelten. */
const MOD_ZURUECK = { fiveYears: '< 5 Jahre', fiveToTenYears: '5 - 10 Jahre', tenToFifteenYears: '10 - 20 Jahre',
  fifteenToTwentyYears: '10 - 20 Jahre', moreThanTwentyYears: '> 20 Jahre', none: 'Keine/Nie' };
const BAUTEIL_ZURUECK = { roof: 'dach', outsideInsulation: 'aussenwand', windowsAndExternalDoors: 'fenster', heatingSystem: 'heizung',
  interior: 'innenausbau', bathroom: 'baeder', technicalEquipment: 'leitungen' };
const ART_ZURUECK = { apartment: 'ETW', singleFamilyHouse: 'EFH', twoFamilyHouse: 'ZFH', semiDetachedHouse: 'DHH', townhouse: 'RH',
  apartmentBuilding: 'MFH', residentialAndCommercialProperty: 'WGH', commercialProperty: 'GEW' };
function objektAusPartner(d) {
  d = d || {};
  const p = d.property || {}, q = d.requestDetails || {}, m = q.modernizations || {}, o = {};
  const bj = Number(q.constructionYear != null ? q.constructionYear : p.constructionYear);
  if (isFinite(bj) && bj > 0) o.baujahr = String(bj);
  if (ART_ZURUECK[p.type]) o.objart = ART_ZURUECK[p.type];
  Object.keys(BAUTEIL_ZURUECK).forEach((k) => { const w = MOD_ZURUECK[m[k]]; if (w) o['mod_' + BAUTEIL_ZURUECK[k]] = w; });
  const gr = m.floorPlan && MOD_ZURUECK[m.floorPlan.age]; if (gr) o.mod_grundriss = gr;
  /* „none“ ist beim Partner eine Antwort. Der Kern liest acht Mal „Keine/Nie“ ohne mod_punkte als fehlende Angabe und
     schaetzt nach dem Alter (rnd-calc.js v3660, gemessen 1967 MFH: 8 Punkte, 36,9 statt 0 Punkte). Deshalb hier ausdruecklich 0. */
  const modW = Object.keys(o).filter((k) => /^mod_/.test(k)).map((k) => o[k]);
  if (modW.length && modW.every((w) => w === 'Keine/Nie')) o.mod_punkte = '0';
  const wfl = Number(q.livingSpace != null ? q.livingSpace : p.livingSpace); if (isFinite(wfl) && wfl > 0) o.wfl = String(wfl);
  if (p.postalCode) o.plz = String(p.postalCode).slice(0, 10);
  return o;
}
/** Objektangaben einer Homepage-Anfrage ohne Personendaten und ohne Freitext (Anschrift nur PLZ und Ort). */
function eingabenHomepage(d) {
  d = d || {};
  const p = d.property || {}, q = JSON.parse(JSON.stringify(d.requestDetails || {}));
  if (q.renovation && typeof q.renovation === 'object') delete q.renovation.description;
  return { property: { type: p.type || null, postalCode: p.postalCode || null, city: p.city || null, country: p.country || null }, requestDetails: q };
}
function kernAusPartner(d, kerneOpt) {
  try {
    const kerne = kerneOpt || require('./rechenkerne');
    const objekt = objektAusPartner(d);
    if (!objekt.baujahr) return { fehlt: 'kein Baujahr' };
    const k = kernRechnen(kerne, kerne.rndAusObjekt(objekt));
    k.aus_partner = objekt;
    k.version = (kerne.herkunft && kerne.herkunft().version) || null;
    k.gemessen_am = new Date().toISOString();
    return k;
  } catch (e) { return { fehlt: 'Kern nicht rechenbar: ' + e.message }; }
}

/* ── Auswertung (rein, ohne DB) ─────────────────────────────────────────── */
function median(a) { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
function mittel(a) { return a.length ? a.reduce((s, x) => s + x, 0) / a.length : null; }
function streuung(a) { if (a.length < 2) return null; const m = mittel(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) * (x - m), 0) / (a.length - 1)); }
function f1(x) { return x == null ? '–' : (Math.round(x * 10) / 10).toFixed(1).replace('.', ','); }
function bjGruppe(bj) { if (!bj) return 'Baujahr unbekannt'; if (bj < 1950) return 'vor 1950'; if (bj < 1970) return '1950–1969'; if (bj < 1990) return '1970–1989'; if (bj < 2010) return '1990–2009'; return 'ab 2010'; }
/* Modernisierungsgrad nach Anlage 2 ImmoWertV (Punkte) */
function modGruppe(p) { if (p == null) return 'Punkte unbekannt'; if (p <= 1) return 'nicht modernisiert (0–1)'; if (p <= 5) return 'kleine Modernisierungen (2–5)'; if (p <= 10) return 'mittlerer Grad (6–10)'; if (p <= 17) return 'überwiegend modernisiert (11–17)'; return 'umfassend modernisiert (18–20)'; }
function tief(o, schluessel) {
  if (!o || typeof o !== 'object') return null;
  if (o[schluessel] != null) return o[schluessel];
  for (const k of Object.keys(o)) { const v = tief(o[k], schluessel); if (v != null) return v; }
  return null;
}
function num(v) { const n = Number(v); return v != null && v !== '' && isFinite(n) ? n : null; }
function typVon(r) {
  if (r.typ === 'gutachten' || r.typ === 'ersteinschaetzung') return r.typ;
  if (r.formular === VOLL || (r.ergebnis && r.ergebnis.gutachten)) return 'gutachten';
  return 'ersteinschaetzung';
}

/** Rohzeilen (gutachter_anfragen) → Faelle. Beide Typen, getrennt durch f.typ. */
function faelleBauen(roh) {
  return (roh || []).map((r) => {
    const typ = typVon(r);
    const e = r.ergebnis || {}, k = r.kern || {}, ein = r.eingaben || {};
    const kEin = k.eingabe || {};
    const kern = num(k.final_rnd);
    const basis = { typ, nr: r.nr, zeit: r.zeit, objekt: r.objekt, umgebung: r.umgebung, kern, kernVerfahren: k.verfahren || null,
      kernFehlt: k.fehlt || (kern == null ? 'kein Kernwert' : null), kernGnd: num(kEin.gnd), kernPunkte: num(kEin.modPoints) };
    if (typ === 'gutachten') {
      const g = e.gutachten || {};
      const partner = num(g.rnd_jahre);
      const eck = k.mit_gutachten_eckdaten || null;
      const kernEck = eck ? num(eck.final_rnd) : null;
      const bj = num(g.baujahr) || num(kEin.baujahr) || num(tief(ein, 'constructionYear'));
      return Object.assign(basis, { baujahr: bj, punkte: g.mod_punkte != null ? num(g.mod_punkte) : basis.kernPunkte,
        partner, partnerBasis: 'gutachten', gnd: num(g.gnd_jahre), gutachtenPunkte: num(g.mod_punkte), stichtag: g.stichtag || null,
        gutachtenVerfahren: g.verfahren || null, kernMitEckdaten: kernEck, kernMitEckdatenVerfahren: eck ? eck.verfahren || null : null,
        diff: kern != null && partner != null ? kern - partner : null,
        diffEingabe: kern != null && kernEck != null ? kern - kernEck : null,
        diffVerfahren: kernEck != null && partner != null ? kernEck - partner : null,
        partnerStand: e.partner_stand || null });
    }
    /* Ersteinschaetzung: v6910 · ohne Mittelwert zaehlt die MITTE der Spanne (evalionClient.ergebnisNormal) */
    const n = ev.ergebnisNormal(e) || {};
    const partner = num(n.rnd_jahre);
    const bj = num(ein.property && ein.property.constructionYear) || num(tief(ein, 'constructionYear')) || num(kEin.baujahr);   /* v7450 · Homepage: requestDetails */
    return Object.assign(basis, { baujahr: bj, punkte: basis.kernPunkte, partner, partnerBasis: n.rnd_basis || null, spanne: e.finalRangeRUL || null,
      partnerAfa: e.annualDepreciation, technisch: e.technicalMethodResult, punktraster: e.pointGridMethodResult,
      diff: kern != null && partner != null ? kern - partner : null });
  });
}

function kennzahlen(liste, feld) {
  const d = liste.map((f) => f[feld]).filter((x) => x != null);
  return { n: d.length, mittel: mittel(d), median: median(d) };
}
/** opt.testMitzaehlen: nur fuer die Gegenprobe des Pruefers; im Betrieb zaehlen Test-Faelle NIE zur Schwelle. */
function auswerten(faelle, opt) {
  opt = opt || {};
  const mit = faelle.filter((f) => f.diff != null);
  const d = mit.map((f) => f.diff);
  const echt = (f) => opt.testMitzaehlen ? true : f.umgebung === 'produktion';
  const gruppen = (fn) => {
    const g = {};
    mit.forEach((f) => { const k = fn(f); (g[k] = g[k] || []).push(f); });
    return Object.keys(g).sort().map((k) => {
      const l = g[k], lp = l.filter(echt);
      const vals = l.map((f) => f.diff);
      return { gruppe: k, n: l.length, nProduktiv: lp.length, mittel: mittel(vals), median: median(vals),
        medianProduktiv: median(lp.map((f) => f.diff)),
        medianEingabe: median(lp.map((f) => f.diffEingabe).filter((x) => x != null)),
        medianVerfahren: median(lp.map((f) => f.diffVerfahren).filter((x) => x != null)),
        gndGutachten: median(lp.map((f) => f.gnd).filter((x) => x != null)), gndKern: median(lp.map((f) => f.kernGnd).filter((x) => x != null)),
        punkteGutachten: median(lp.map((f) => f.gutachtenPunkte).filter((x) => x != null)), punkteKern: median(lp.map((f) => f.kernPunkte).filter((x) => x != null)),
        kernVerfahren: haeufigst(lp.map((f) => f.kernMitEckdatenVerfahren || f.kernVerfahren)), gutachtenVerfahren: haeufigst(lp.map((f) => f.gutachtenVerfahren)) };
    });
  };
  return { n: faelle.length, nMitKern: mit.length, nProduktiv: mit.filter(echt).length, nTest: mit.filter((f) => f.umgebung === 'test').length,
    mittel: mittel(d), median: median(d), streuung: streuung(d), mittelAbs: mittel(d.map(Math.abs)),
    eingabe: kennzahlen(mit, 'diffEingabe'), verfahren: kennzahlen(mit, 'diffVerfahren'),
    nachBaujahr: gruppen((f) => bjGruppe(f.baujahr)), nachModernisierung: gruppen((f) => modGruppe(f.punkte)),
    nachKreuz: gruppen((f) => bjGruppe(f.baujahr) + ' · ' + modGruppe(f.punkte)),
    groesste: mit.slice().sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff)).slice(0, 10) };
}
function haeufigst(l) {
  const z = {}; l.filter(Boolean).forEach((x) => { z[x] = (z[x] || 0) + 1; });
  const k = Object.keys(z).sort((a, b) => z[b] - z[a]); return k[0] || null;
}
function richtung(x, mehr, weniger) { return x > 0 ? mehr : weniger; }

/** Gutachten (Massstab): ab SCHWELLE_VORSCHLAG echten Faellen je Gruppe ein konkreter Vorschlag, darunter Beobachtung. */
function vorschlaegeGutachten(a) {
  const v = [], beob = [];
  if (a.nProduktiv < SCHWELLE_VORSCHLAG) beob.push('Erst ab ' + SCHWELLE_VORSCHLAG + ' echten Gutachten je Gruppe gibt es einen Änderungsvorschlag (heute ' + a.nProduktiv + ' echte insgesamt' + (a.nTest ? ', dazu ' + a.nTest + ' aus der Testumgebung, die nie zählen' : '') + '). Bis dahin: sammeln, nichts ändern.');
  const alle = [].concat(a.nachBaujahr.map((g) => ['Baujahr', g]), a.nachModernisierung.map((g) => ['Modernisierungsgrad', g]), a.nachKreuz.map((g) => ['Baujahr × Modernisierung', g]));
  alle.forEach(([art, g]) => {
    const name = art + ' „' + g.gruppe + '“';
    if (g.nProduktiv >= SCHWELLE_VORSCHLAG && g.medianProduktiv != null && Math.abs(g.medianProduktiv) >= SCHWELLE_JAHRE) {
      const teile = [];
      if (g.medianEingabe != null && Math.abs(g.medianEingabe) >= SCHWELLE_JAHRE) {
        if (g.gndGutachten != null && g.gndKern != null && Math.abs(g.gndGutachten - g.gndKern) >= 5) teile.push('Gesamtnutzungsdauer: die Gutachten führen im Median ' + f1(g.gndGutachten) + ' Jahre, der Kern ' + f1(g.gndKern) + ' → GND-Tabelle (rnd-gnd-table.js) für diese Gruppe auf ' + Math.round(g.gndGutachten) + ' Jahre prüfen');
        if (g.punkteGutachten != null && g.punkteKern != null && Math.abs(g.punkteGutachten - g.punkteKern) >= 1) teile.push('Modernisierungspunkte: die Gutachten vergeben im Median ' + f1(g.punkteGutachten) + ', der Kern leitet ' + f1(g.punkteKern) + ' ab → Punkteableitung (mapDealPilotObject) um ' + f1(g.punkteGutachten - g.punkteKern) + ' Punkte ' + richtung(g.punkteGutachten - g.punkteKern, 'anheben', 'senken'));
        if (!teile.length) teile.push('Eingaben (Baujahr/Stichtag/GND/Punkte) erklären im Median ' + f1(g.medianEingabe) + ' Jahre → Abbildung Objekt → Kern-Eingabe prüfen');
      }
      if (g.medianVerfahren != null && Math.abs(g.medianVerfahren) >= SCHWELLE_JAHRE) {
        teile.push('Verfahren: mit den Eckdaten des Gutachtens rechnet der Kern im Median ' + f1(Math.abs(g.medianVerfahren)) + ' Jahre ' + richtung(g.medianVerfahren, 'länger', 'kürzer')
          + ' (Kern meist ' + (g.kernVerfahren || '?') + ', Gutachten meist ' + (g.gutachtenVerfahren || 'ohne Angabe') + ') → Punktraster Anlage 2 bzw. Rangfolge der Verfahren (rnd-calc.js) für diese Gruppe prüfen');
      }
      if (!teile.length) teile.push('Abweichung ohne klare Zerlegung → Einzelfälle ansehen');
      v.push('VORSCHLAG ' + name + ' (' + g.nProduktiv + ' echte Gutachten): Kern liegt im Median ' + f1(Math.abs(g.medianProduktiv)) + ' Jahre ' + richtung(g.medianProduktiv, 'ÜBER', 'UNTER') + ' den Gutachten. ' + teile.join('; ') + '. Marcel entscheidet, der Kern wird nicht geändert.');
    } else if (g.n >= 1 && g.median != null && Math.abs(g.median) >= SCHWELLE_JAHRE && art !== 'Baujahr × Modernisierung') {
      beob.push('Beobachtung ' + name + ': ' + g.n + ' Fälle (' + g.nProduktiv + ' echt), Median ' + f1(g.median) + ' Jahre (Kern − Gutachten). Noch kein Vorschlag (unter ' + SCHWELLE_VORSCHLAG + ' echten).');
    }
  });
  return { vorschlaege: v, beobachtungen: beob };
}
/** Ersteinschaetzungen (Vergleich): NIE ein Aenderungsvorschlag, nur Beobachtung. */
function beobachtungenErsteinschaetzung(a) {
  const b = [];
  if (a.nMitKern) b.push('gutachten.org-Ersteinschätzung (Mitte der Spanne) liegt im Median ' + f1(Math.abs(a.median || 0)) + ' Jahre ' + richtung(a.median || 0, 'UNTER', 'ÜBER') + ' dem Kern (' + a.nMitKern + ' Fälle). Vergleich, kein Maßstab: der Partner schätzt eher kurz (höhere AfA).');
  [...a.nachBaujahr, ...a.nachModernisierung].forEach((g) => {
    if (g.n >= 5 && Math.abs(g.median) >= 3) b.push('Gruppe „' + g.gruppe + '“ (' + g.n + ' Fälle): Kern ' + f1(Math.abs(g.median)) + ' Jahre ' + (g.median > 0 ? 'ÜBER' : 'UNTER') + ' der Ersteinschätzung (Beobachtung, kein Vorschlag).');
  });
  return b;
}
/** Rueckwaertsvertraeglich (tools/evalion-pruefen.mjs): Textliste fuer eine Auswertung. */
function vorschlaege(a, typ) {
  if (typ === 'gutachten') { const r = vorschlaegeGutachten(a); return r.vorschlaege.concat(r.beobachtungen); }
  const b = beobachtungenErsteinschaetzung(a);
  if (a.nMitKern < 10) b.unshift('Ersteinschätzungen: ' + a.nMitKern + ' Fälle mit Kernwert. Sie bleiben Vergleich; Änderungsvorschläge kommen nur aus fertigen Gutachten.');
  return b;
}

/** Kachel im Admin: nur Zahlen. */
function kachel(faelle) {
  const teil = (typ) => {
    const l = faelle.filter((f) => f.typ === typ && f.diff != null);
    const p = l.filter((f) => f.umgebung === 'produktion');
    const r = (x) => (x == null ? null : Math.round(x * 10) / 10);
    return { n: l.length, n_produktiv: p.length, n_test: l.length - p.length, mittel: r(mittel(l.map((f) => f.diff))), median: r(median(l.map((f) => f.diff))),
      mittel_produktiv: r(mittel(p.map((f) => f.diff))), median_produktiv: r(median(p.map((f) => f.diff))),
      offen: faelle.filter((f) => f.typ === typ && f.diff == null).length };
  };
  return { gutachten: teil('gutachten'), ersteinschaetzung: teil('ersteinschaetzung'), schwelle_vorschlag: SCHWELLE_VORSCHLAG };
}

/** Prueffaelle aus fertigen Gutachten: anonym, nur Zahlen (keine Anfrage-Nr., kein Objekt, keine Adresse), nie scharf. */
function alsPruefall(faelle) {
  return faelle.filter((f) => f.typ === 'gutachten' && f.partner != null && f.baujahr && f.stichtag).map((f) => ({
    id: 'G-' + crypto.createHash('sha256').update(String(f.nr || '') + '|' + String(f.zeit || '')).digest('hex').slice(0, 10),
    umgebung: f.umgebung, scharf: false,
    eingabe: { baujahr: f.baujahr, stichtag: f.stichtag, gnd: f.gnd, modPoints: f.gutachtenPunkte },
    erwartet_rnd: f.partner, verfahren_gutachten: f.gutachtenVerfahren,
    kern_mit_eckdaten_damals: f.kernMitEckdaten
  }));
}

/* SQL fuer beide Typen (nur lesend). Ersteinschaetzung: v6900 Vertrag 0.2.0 ohne Mittelwert. */
/* v7450 · dazu die Ersteinschaetzungen der Homepage (homepage_evalion_anfragen, umgebung „homepage“, ohne Objekt) */
const SQL_FAELLE = "SELECT COALESCE(json_agg(t.f ORDER BY t.zeit), '[]'::json) FROM ("
  + "SELECT json_build_object('typ', CASE WHEN formular = '" + LITE + "' THEN 'ersteinschaetzung' ELSE 'gutachten' END, "
  + "'nr', request_number, 'zeit', created_at, 'objekt', objekt_id, 'umgebung', umgebung, 'ergebnis', ergebnis, 'eingaben', eingaben, 'kern', kern) AS f, created_at AS zeit "
  + "FROM gutachter_anfragen WHERE (formular = '" + LITE + "' AND (ergebnis ? 'finalAverageRUL' OR ergebnis ? 'lowerBoundRUL')) "
  + "OR (formular = '" + VOLL + "' AND ergebnis ? 'gutachten') "
  + "UNION ALL SELECT json_build_object('typ', 'ersteinschaetzung', 'nr', evalion_nr, 'zeit', created_at, 'objekt', NULL, 'umgebung', 'homepage', "
  + "'ergebnis', ergebnis, 'eingaben', eingaben, 'kern', kern) AS f, created_at AS zeit "
  + "FROM homepage_evalion_anfragen WHERE ergebnis ? 'finalAverageRUL' OR ergebnis ? 'lowerBoundRUL') t";

module.exports = { objektAusPartner, eingabenHomepage, kernAusPartner, SCHWELLE_VORSCHLAG, SCHWELLE_JAHRE, VERFAHREN, SQL_FAELLE, werteGutachten, kernMessen, faelleBauen, auswerten,
  vorschlaege, vorschlaegeGutachten, beobachtungenErsteinschaetzung, kachel, alsPruefall, bjGruppe, modGruppe, median, mittel, f1 };
