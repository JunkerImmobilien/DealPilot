'use strict';
/* ablauf-v4b.cjs (10.12.2026) · Werbefilm v4, NUR LESEND: Marktbericht-Ansicht des Testhauses neu abrufen (marktbericht_anzeigen kostet
   kein Kontingent), nachdem titelbild-v4.cjs ein Vorschaubild gesetzt hat. Die Ansicht zeigt dann oben das Titelbild. */
module.exports = async function ablauf({ rpc, sc, objekt }) {
  const aus = {};
  try { const r = sc(await rpc('marktbericht_anzeigen', { id: objekt }, 'B1 marktbericht_anzeigen')); aus.anzeigen = r && { ok: r.ok, report_id: r.report_id, stufe: r.stufe }; }
  catch (e) { aus.anzeigen_fehler = String(e && e.message || e).slice(0, 400); }
  return aus;
};
