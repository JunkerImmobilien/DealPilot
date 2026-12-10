'use strict';
/* ablauf-v3e.cjs (10.12.2026) · Werbefilm v3b, NUR STAGING, Testkonto. Marcel 10.12.2026 („ja“): Gewerke nicht modernisiert
   (Modernisierungsgrad Anlage 2 = 0 Punkte, Originalzustand Bj. 1996) über felder_aendern mit Ja; Wohnung 5 als boG ist vorher
   mit einheit5-bog.cjs gesetzt. Danach neuer Marktbericht Stufe 3 (Preis, Ja = marktbericht_abrufen), anzeigen, PDF. */
module.exports = async function ablauf({ rpc, sc, objekt }) {
  const aus = {};
  const versuch = async (n, f) => { try { aus[n] = await f(); } catch (e) { aus[n + '_fehler'] = String(e && e.message || e).slice(0, 400); } };
  await versuch('mod', async () => sc(await rpc('felder_aendern', { id: objekt, felder: { mod_punkte: '0' } }, 'E1 felder_aendern mod_punkte 0', true)));
  await versuch('preis3', async () => sc(await rpc('marktbericht_preis', { id: objekt, stufe: 3 }, 'E2 marktbericht_preis 3 (Ja = marktbericht_abrufen)', true)));
  await versuch('anzeigen', async () => { const r = sc(await rpc('marktbericht_anzeigen', { id: objekt }, 'E3 marktbericht_anzeigen')); return r && { ok: r.ok, report_id: r.report_id, stufe: r.stufe, ergebnis: r.ergebnis, verfahren: r.verfahren, mpi: r.marktpreisindikation, so_sagen: r.so_sagen }; });
  await versuch('pdf', async () => sc(await rpc('pdf_erstellen', { art: 'marktbericht', id: objekt }, 'E4 pdf marktbericht')));
  return aus;
};
