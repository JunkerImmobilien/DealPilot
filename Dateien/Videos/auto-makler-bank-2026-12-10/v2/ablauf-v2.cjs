'use strict';
/* ablauf-v2.cjs (10.12.2026) · das Gespräch des Werbefilms v2 als Folge echter Werkzeugaufrufe für lauf-echt.cjs (Staging, Testkonto).
   Argumente so, wie Claude sie aus den vorigen Antworten bilden würde. Das Gesprochene im Auto:
   „Kaufpreis 1,09 Millionen, Hausgeld 504 Euro im Monat, nicht umlagefähig. Was ist das Haus wert, und mit welchem Preis gehe ich rein?
    Und zeig mir das Zielbild.“
   Rückfragen bestätigt das Skript (ja=true) nur dort, wo der Film das Ja des Investors zeigt bzw. für Bank und PDF braucht. */
module.exports = async function ablauf({ rpc, sc, vorgang }) {
  const aus = {};
  const versuch = async (n, f) => { try { aus[n] = await f(); } catch (e) { aus[n + '_fehler'] = String(e && e.message || e).slice(0, 300); } };
  /* 1 · „Was steht drin?“ */
  let akq = {};
  await versuch('akquise', async () => { akq = sc(await rpc('akquise_expose', { einlesen_vorgang: vorgang }, '1 Probleme aus den Unterlagen')); return Object.keys(akq); });
  await versuch('stand', async () => { await rpc('einlesen_stand', { vorgang }, '1b Übersicht je Datei'); return true; });
  /* 2 · Quick-Check mit Kaufpreis und Hausgeld */
  const opt = ((akq.bewertung_frage && akq.bewertung_frage.optionen) || []).find((o) => o.name === 'quickcheck_auswertung') || {};
  const qcArgs = Object.assign({}, opt.arguments || {}, { kaufpreis: 1090000, hausgeld_monat: 504, nicht_umlagefaehig_prozent: 100, einlesen_vorgang: vorgang });
  let qc = {};
  await versuch('qc', async () => { qc = sc(await rpc('quickcheck_auswertung', qcArgs, '2 Quick-Check')); return { score: qc.score, args: qcArgs }; });
  /* 3 · Mietpotenzial */
  await versuch('miete', async () => { await rpc('mietpotenzial_objekt', { einlesen_vorgang: vorgang }, '3 Mietpotenzial'); return true; });
  /* 4 · Marktpreisindikation ohne Objekt (Kontingent des Testkontos), mit Ja */
  const ek = qcArgs;
  const mpArgs = { strasse: [ek.strasse, ek.hausnummer].filter(Boolean).join(' ') || 'Lindenallee 14', plz: String(ek.plz || '32049'), ort: ek.ort || 'Herford',
    objektart: 'MFH', wohnflaeche: Number(ek.wohnflaeche || 518), baujahr: Number(ek.baujahr || 1996) };
  await versuch('mpi', async () => {
    const r = sc(await rpc('marktpreis_ohne_objekt', mpArgs, '4 Marktpreisindikation', true));
    if (r && r.report_id) await rpc('marktbericht_anzeigen', { report_id: r.report_id }, '4b Marktpreisindikation Ansicht');
    return { report_id: r && r.report_id, zahlen: r && r.zahlen, args: mpArgs };
  });
  /* 5 · Übernahme als Objekt (Ist), mit Ja */
  const uebArgs = {};
  ['kaufpreis', 'nettokaltmiete_monat', 'wohnflaeche', 'plz', 'ort', 'objektart', 'baujahr', 'strasse', 'hausnummer'].forEach((k) => { if (qcArgs[k] != null) uebArgs[k] = qcArgs[k]; });
  if (qc.uebernehmen_argumente) Object.assign(uebArgs, qc.uebernehmen_argumente);
  uebArgs.einlesen_vorgang = vorgang;
  if (uebArgs.bewirtschaftung_nicht_umlagefaehig_jahr == null) uebArgs.bewirtschaftung_nicht_umlagefaehig_jahr = 504 * 12;
  delete uebArgs.bestaetigt; delete uebArgs.bestaetigung;
  let oid = null;
  await versuch('uebernahme', async () => {
    const r = sc(await rpc('quickcheck_uebernehmen', uebArgs, '5 Übernahme', true));
    oid = r.objekt_id || r.id || (r.objekt && r.objekt.id) || null;
    return { oid, args: uebArgs, keys: Object.keys(r) };
  });
  if (!oid) return aus;
  /* 6 · Zielbild festlegen, mit Ja, dann ansehen */
  await versuch('zielbild', async () => { await rpc('zielbild_festlegen', { id: oid }, '6 Zielbild festlegen', true); return true; });
  await versuch('zielbild_sehen', async () => { await rpc('objekt_zielbild', { id: oid }, '6b Zielbild'); return true; });
  /* 7 · Quick-Check am Objekt (Szenarien am gespeicherten Objekt) */
  await versuch('qc_objekt', async () => { const r = sc(await rpc('quickcheck_auswertung', { objekt_id: oid }, '7 Quick-Check am Objekt')); return { score: r.score }; });
  /* 8 · Wertermittlung (Stufe 3) mit Ja: Ertragswert */
  await versuch('wert', async () => {
    const r = sc(await rpc('marktbericht_preis', { id: oid, stufe: 3 }, '8 Wertermittlung', true));
    return { keys: Object.keys(r || {}), ok: r && r.ok };
  });
  await versuch('wert_sehen', async () => { await rpc('marktbericht_anzeigen', { id: oid }, '8b Wertermittlung Ansicht'); return true; });
  /* 9 · Investment-PDF und Bankfassung */
  await versuch('pdf', async () => { const r = sc(await rpc('pdf_erstellen', { art: 'investment', id: oid }, '9 Investment-PDF')); return r; });
  await versuch('pdf_bank', async () => { const r = sc(await rpc('pdf_erstellen', { art: 'bank', id: oid }, '9b Bankfassung')); return r; });
  aus.objekt_id = oid;
  return aus;
};
