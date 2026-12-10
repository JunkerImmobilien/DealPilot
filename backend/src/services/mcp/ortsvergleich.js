'use strict';
/**
 * v7290 · Was am Ort gilt und woher jede Mietzahl kommt (Marcel 10.12.2026, Nachträge B und C zu Runde 2).
 *
 * Für die Ansicht Mietpotenzial (mietpotenzial_objekt) und jeden anderen Mietvergleich am Standort:
 *   ort     Kappungsgrenze, Mietpreisbremse ja/nein mit Geltungsdauer, Art des Mietspiegels (einfach/qualifiziert)
 *   karten  Vergleichsmiete (Mittel, Oberwert), Zensus 2022 fortgeschrieben, aktueller Marktdurchschnitt der Angebotsmieten,
 *           „was du nehmen darfst“ (Bestand bis Oberwert mit Kappung und Sperrfrist, Neuvermietung mit oder ohne Bremse)
 * Jede Karte trägt ihre Herkunft. Freie Mietspiegel mit Art und Stand, gesperrte nur als Wert ohne Herausgeber,
 * Anbieter nie. Rechnet nichts selbst: die Zahlen kommen aus dem mb-Backend und aus den Einheitenkarten (Kern der App).
 * Kein Urteil, was rechtlich durchsetzbar ist, nur wie DealPilot rechnet.
 */
function mbr() { return require('../../routes/marktbericht'); }
const STANDARD = {
  mbJson: async (pfad, q) => { const r = await mbr().mbHolen(pfad, q); return r && r.status === 200 ? r.data : null; },
  ags: (a, d) => require('./mietspiegel')._ags(a, d),
  /* Art, Stand und Gültigkeit des Mietspiegels: dieselbe Route wie das Werkzeug mietspiegel (nur freie Werte) */
  mietspiegelKopf: async (userId, ags) => { const M = require('./mietspiegel'); const s = await M.routeHolen(userId, [['ags', ags]]); return s ? M._mietspiegelKopf(s) : null; }
};
let D = Object.assign({}, STANDARD);
function _setzeDeps(x) { D = Object.assign({}, STANDARD, x || {}); }

const zahl = (x) => { const n = Number(String(x == null ? '' : x).replace(',', '.')); return isFinite(n) ? n : null; };
const r2 = (x) => Math.round(x * 100) / 100;
const de = (x) => String(r2(x)).replace('.', ',');
function datumDe(s) { return /^\d{4}-\d{2}-\d{2}/.test(String(s || '')) ? s.slice(8, 10) + '.' + s.slice(5, 7) + '.' + s.slice(0, 4) : (s || null); }
function mittelwert(l) { const x = l.filter((v) => v > 0); return x.length ? x.reduce((a, b) => a + b, 0) / x.length : null; }

/** Art des Mietspiegels aus der Herkunft der Vergleichsmiete (Text der Route), ohne Herausgeber bei gesperrten. */
function mietspiegelArt(herkunft) {
  const t = String(herkunft || '');
  if (/näherung|naeherung|Stufe N/i.test(t)) return { art: 'keiner', text: 'kein Mietspiegel, DealPilot-Näherung (Stufe N, nicht amtlich)' };
  if (/qualifiziert/i.test(t)) return { art: 'qualifiziert', text: 'qualifizierter Mietspiegel (§ 558d BGB)' };
  if (/einfach/i.test(t)) return { art: 'einfach', text: 'einfacher Mietspiegel (§ 558c BGB)' };
  if (/mietspiegel/i.test(t)) return { art: 'mietspiegel', text: 'Mietspiegel der Gemeinde' };
  return { art: 'unbekannt', text: t || 'nicht ermittelt' };
}

/**
 * o: { plz, ort, str, hnr, ags?, objart, baujahr, wfl_einheit } · karten: Einheitenkarten aus mietpotenzial.karte()
 */
async function ortsvergleich(o, karten) {
  o = o || {}; karten = karten || [];
  const wohn = karten.filter((k) => k.art !== 'gewerbe');
  const ag = o.ags ? { ags: o.ags } : await D.ags({ plz: o.plz, ort: o.ort }, null).catch(() => null);
  const adresse = [[o.str, o.hnr].filter(Boolean).join(' '), [o.plz, o.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  const wfl = zahl(o.wfl_einheit) || mittelwert(wohn.map((k) => zahl(k.wfl_m2)));
  const zq = { plz: o.plz }; if (o.ort) zq.ort = o.ort; if (o.baujahr) zq.baujahr = String(o.baujahr); if (wfl) zq.wfl = String(Math.round(wfl));
  const [schnell, zensus, geo] = await Promise.all([
    ag && ag.ags ? D.mbJson('/schnell/ort', { ags: ag.ags }).catch(() => null) : Promise.resolve(null),
    o.plz ? D.mbJson('/zensus/fortgeschrieben', zq).catch(() => null) : Promise.resolve(null),
    adresse ? D.mbJson('/geocode', { address: adresse }).catch(() => null) : Promise.resolve(null)
  ]);
  const kopf = ag && ag.ags && o.userId ? await D.mietspiegelKopf(o.userId, ag.ags).catch(() => null) : null;
  const lat = geo && zahl(geo.lat), lon = geo && zahl(geo.lon);
  const art = String(o.objart || 'ETW').toLowerCase();
  const markt = lat != null && lon != null ? await D.mbJson('/markt/angebotsmiete', Object.assign({ lat: String(lat), lon: String(lon), type: art === 'mfh' ? 'etw' : art },
    wfl ? { area: String(Math.round(wfl)) } : {}, o.baujahr ? { year: String(o.baujahr) } : {}, ag && ag.ags ? { ags: ag.ags } : {})).catch(() => null) : null;

  /* Was am Ort gilt */
  const k0 = wohn.find((k) => k.kappung_pct != null) || {};
  const mb = schnell && schnell.mietpreisbremse ? schnell.mietpreisbremse : null;
  const kap = schnell && schnell.kappung && schnell.kappung.pct != null ? schnell.kappung.pct : k0.kappung_pct;
  const bremseGilt = mb ? !!mb.gilt : (wohn.some((k) => k.mietpreisbremse === true) ? true : (wohn.some((k) => k.mietpreisbremse === false) ? false : null));
  const v0 = (wohn.find((k) => k.vergleichsmiete && k.vergleichsmiete.herkunft) || {}).vergleichsmiete || {};
  let ms = mietspiegelArt(v0.herkunft);
  if (kopf && (kopf.art === 'qualifiziert' || kopf.art === 'einfach')) ms = { art: kopf.art, text: kopf.art_text + (kopf.stand ? ', Stand ' + kopf.stand : '') + (kopf.gueltig_bis ? ', gültig bis ' + kopf.gueltig_bis : '') };
  const ort = {
    gemeinde: o.ort || (schnell && schnell.einwohner && schnell.einwohner.ebene === 'gemeinde' ? schnell.einwohner.gebiet : null) || null,
    kappungsgrenze: kap != null ? { pct: kap, text: 'Mieterhöhung im Bestand höchstens ' + kap + ' % in drei Jahren (§ 558 Abs. 3 BGB)' + (kap === 15 ? ', abgesenkt per Landesverordnung' : '') } : null,
    mietpreisbremse: bremseGilt == null ? null : { gilt: bremseGilt, bis: mb && mb.bis ? datumDe(mb.bis) : null,
      text: bremseGilt ? 'Mietpreisbremse gilt' + (mb && mb.bis ? ' bis ' + datumDe(mb.bis) : '') + ': bei Neuvermietung höchstens Vergleichsmiete plus 10 % (§ 556d BGB)'
        : 'Keine Mietpreisbremse: die Miete bei Neuvermietung ist frei vereinbar' },
    mietspiegel: ms
  };

  /* Vergleichskarten, jede mit Herkunft */
  const karte = [];
  const mittel = mittelwert(wohn.map((k) => k.vergleichsmiete && zahl(k.vergleichsmiete.mittel_qm)));
  const oben = mittelwert(wohn.map((k) => k.vergleichsmiete && zahl(k.vergleichsmiete.oberwert_qm || k.vergleichsmiete.qm)));
  if (oben) karte.push({ art: 'vergleichsmiete', titel: 'Ortsübliche Vergleichsmiete', eur_qm: mittel ? r2(mittel) : null, oben_eur_qm: r2(oben),
    wert_text: (mittel ? 'Mittel ' + de(mittel) + ' · ' : '') + 'Oberwert ' + de(oben) + ' €/m²' + (wohn.length > 1 ? ' (Durchschnitt der Wohnungen)' : ''),
    herkunft: v0.herkunft && ms.art !== 'keiner' && String(v0.herkunft).indexOf(ms.text) !== 0 ? ms.text + '. ' + v0.herkunft : (v0.herkunft || ms.text) });
  if (zensus && zensus.available && zahl(zensus.qm) > 0) karte.push({ art: 'zensus', titel: 'Zensus 2022, fortgeschrieben', eur_qm: r2(zahl(zensus.qm)),
    wert_text: de(zensus.qm) + ' €/m²', herkunft: 'Bestandsmieten laut Zensus 2022, fortgeschrieben mit dem Mietenindex' + (zensus.etikett ? ' (' + zensus.etikett + ')' : '') });
  if (markt && markt.verfuegbar && zahl(markt.median_eur_qm) > 0) karte.push({ art: 'markt', titel: 'Aktueller Marktdurchschnitt', eur_qm: r2(markt.median_eur_qm),
    wert_text: de(markt.median_eur_qm) + ' €/m²' + (markt.q25_eur_qm && markt.q75_eur_qm ? ' (mittlere Hälfte ' + de(markt.q25_eur_qm) + ' bis ' + de(markt.q75_eur_qm) + ')' : ''),
    herkunft: 'Angebotsmieten, Median aus ' + (markt.anzahl || 'mehreren') + ' Angeboten im Umkreis' + (markt.umkreis_m ? ' von ' + de(markt.umkreis_m / 1000) + ' km' : '') + '. Wunschmieten bei Neuvermietung' });
  else karte.push({ art: 'markt', titel: 'Aktueller Marktdurchschnitt', eur_qm: null, wert_text: 'kein belastbarer Wert', herkunft: 'zu wenige Angebote in der Nähe' });
  const neu = mittelwert(wohn.map((k) => k.neuvermietung && zahl(k.neuvermietung.qm)));
  const erlaubt = [];
  if (oben) erlaubt.push('Bestand: bis zum Oberwert ' + de(oben) + ' €/m²' + (kap != null ? ', höchstens ' + kap + ' % in drei Jahren' : '') + ', wirksam frühestens 15 Monate nach der letzten Erhöhung');
  if (bremseGilt === true && neu) erlaubt.push('Neuvermietung: höchstens Vergleichsmiete plus 10 %, DealPilot rechnet mit ' + de(neu) + ' €/m²');
  else if (bremseGilt === false) erlaubt.push('Neuvermietung: frei vereinbar' + (neu ? ', DealPilot rechnet mit ' + de(neu) + ' €/m²' : ''));
  if (erlaubt.length) karte.push({ art: 'erlaubt', titel: 'Was du nehmen darfst', eur_qm: neu ? r2(neu) : (oben ? r2(oben) : null), wert_text: erlaubt.join('. '),
    herkunft: 'Rechenkern der App (Mietleiter, Kappungsgrenze, Mietpreisbremse am Ort). Allgemeine Information, keine Rechtsberatung' });
  return { ort, karten: karte };
}

/** CSV je Wohnung (Semikolon als Trennzeichen, deutsches Komma), aus den Karten des Kerns. */
function csvEinheiten(karten, kopf) {
  const z = (x) => (x == null || x === '' ? '' : (typeof x === 'number' ? String(r2(x)).replace('.', ',') : '"' + String(x).replace(/"/g, '""') + '"'));
  const zeilen = [['Einheit', 'Lage', 'Wohnfläche m²', 'Status', 'Ist €/Monat', 'Ist €/m²', 'Vergleichsmiete Mittel €/m²', 'Oberwert €/m²',
    'Maximum Neuvermietung €/m²', 'Zulässig jetzt €/Monat', 'Potenzial €/Monat', 'Termin', 'Grund', 'Herkunft der Vergleichsmiete']];
  (karten || []).forEach((k) => {
    const v = k.vergleichsmiete || {};
    zeilen.push([k.titel, k.lage, k.wfl_m2, k.status === 'leer' ? 'leer' : (k.status || 'vermietet'), k.ist_monat, k.ist_qm, v.mittel_qm, v.oberwert_qm || v.qm,
      k.neuvermietung ? k.neuvermietung.qm : null, k.zulaessig_monat, k.potenzial_monat, k.termin_text, k.grund_text || k.begruendung, v.herkunft]);
  });
  return '﻿' + (kopf ? z(kopf) + '\r\n' : '') + zeilen.map((r) => r.map(z).join(';')).join('\r\n') + '\r\n';
}

module.exports = { ortsvergleich, csvEinheiten, mietspiegelArt, _setzeDeps };
