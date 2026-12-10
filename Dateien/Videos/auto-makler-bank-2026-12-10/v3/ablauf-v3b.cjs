'use strict';
/* ablauf-v3b.cjs (10.12.2026) · Werbefilm v3, NUR STAGING, Testkonto: fehlende Pflichtangaben für den Marktbericht Stufe 3 setzen und den Bericht abrufen.
   1. feld_vorschlag bgf (8 Einheiten, Standardstufe 3) und GENAU dessen naechster_aufruf (felder_aendern bgf 932, standardstufe 3) mit Ja.
   2. felder_aendern mit den Testannahmen (Drehbuch.md): ds2_zustand normal (Marktbericht-PDF der Testunterlagen: Gebäudezustand „normal“),
      nutzungsart kapitalanlage (alle Wohnungen vermietet bzw. zur Vermietung), brw 205 (Testadresse fiktiv, Wert der Nachbarzone Herford-Stiftberg).
   3. marktbericht_preis Stufe 3, Ja über naechster_aufruf (marktbericht_abrufen), dann marktbericht_anzeigen und pdf_erstellen art marktbericht. */
module.exports = async function ablauf({ rpc, sc, objekt }) {
  const aus = {};
  const versuch = async (n, f) => { try { aus[n] = await f(); } catch (e) { aus[n + '_fehler'] = String(e && e.message || e).slice(0, 400); } };
  let vor = null;
  await versuch('bgf', async () => { vor = sc(await rpc('feld_vorschlag', { id: objekt, feld: 'bgf', angaben: { einheiten: 8, standardstufe: 3 } }, 'B1 feld_vorschlag bgf')); return vor && vor.vorschlag; });
  if (vor && vor.naechster_aufruf) await versuch('bgf_setzen', async () => sc(await rpc('felder_aendern', vor.naechster_aufruf.arguments, 'B2 felder_aendern bgf', true)));
  await versuch('annahmen', async () => sc(await rpc('felder_aendern', { id: objekt, felder: { ds2_zustand: 'normal', nutzungsart: 'kapitalanlage', brw: '205' } }, 'B3 felder_aendern Testannahmen', true)));
  await versuch('preis3', async () => sc(await rpc('marktbericht_preis', { id: objekt, stufe: 3 }, 'B4 marktbericht_preis 3 (Ja = marktbericht_abrufen)', true)));
  await versuch('anzeigen', async () => { const r = sc(await rpc('marktbericht_anzeigen', { id: objekt }, 'B5 marktbericht_anzeigen')); return r && { ok: r.ok, report_id: r.report_id, stufe: r.stufe, ergebnis: r.ergebnis, verfahren: r.verfahren, mpi: r.marktpreisindikation, so_sagen: r.so_sagen }; });
  await versuch('pdf', async () => sc(await rpc('pdf_erstellen', { art: 'marktbericht', id: objekt }, 'B6 pdf marktbericht')));
  return aus;
};
