'use strict';
/* ablauf-v3d.cjs (10.12.2026) · Werbefilm v3b, NUR LESEND: alter Feldstand von Objekt 2026-044 (zur Sicherung) und Feldkatalog
   für Modernisierung/Gewerke und besondere objektspezifische Grundstücksmerkmale (boG: Mietausfall Leerstand, Herrichtung). */
module.exports = async function ablauf({ rpc, sc, objekt }) {
  const aus = {};
  const versuch = async (n, f) => { try { aus[n] = await f(); } catch (e) { aus[n + '_fehler'] = String(e && e.message || e).slice(0, 400); } };
  await versuch('objekt', async () => sc(await rpc('objekt_lesen', { id: objekt }, 'D1 objekt_lesen')));
  await versuch('felder', async () => sc(await rpc('objekt_felder_liste', { id: objekt }, 'D2 objekt_felder_liste')));
  for (const q of ['modern', 'gewerk', 'bog', 'leerstand', 'herricht', 'mietausfall', 'restnutzung'])
    await versuch('katalog_' + q, async () => sc(await rpc('feld_katalog', { suche: q }, 'D3 feld_katalog ' + q)));
  return aus;
};
