'use strict';
/* ablauf-v3a.cjs (10.12.2026) · Werbefilm v3, NUR LESEND: was fehlt für den Marktbericht Stufe 3 am Objekt (OBJEKT), welche Vorschläge DealPilot
   ableiten kann (feld_vorschlag bgf mit Angaben eines MFH: 8 Einheiten, Standardstufe 3), Feldkatalog für Zustand, Standardstufe, Nutzungsart, BRW. */
module.exports = async function ablauf({ rpc, sc, objekt }) {
  const aus = {};
  const versuch = async (n, f) => { try { aus[n] = await f(); } catch (e) { aus[n + '_fehler'] = String(e && e.message || e).slice(0, 300); } };
  await versuch('fehlend', async () => sc(await rpc('felder_fehlend', { id: objekt }, 'A1 felder_fehlend')));
  await versuch('bgf', async () => sc(await rpc('feld_vorschlag', { id: objekt, feld: 'bgf', angaben: { einheiten: 8, standardstufe: 3 } }, 'A2 feld_vorschlag bgf')));
  await versuch('preis3', async () => sc(await rpc('marktbericht_preis', { id: objekt, stufe: 3 }, 'A3 marktbericht_preis 3')));
  return aus;
};
