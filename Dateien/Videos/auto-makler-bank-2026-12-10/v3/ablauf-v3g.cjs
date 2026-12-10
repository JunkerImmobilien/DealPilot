'use strict';
/* ablauf-v3g.cjs (10.12.2026) · Werbefilm v3b, NUR LESEND: Zielbild des Testhauses nach dem neuen Bericht 711 (Ertragswert im Zielbild,
   Miete Ist/Soll/Zielbild) für die Bankszene. */
module.exports = async function ablauf({ rpc, sc, objekt }) {
  const aus = {};
  const versuch = async (n, f) => { try { aus[n] = await f(); } catch (e) { aus[n + '_fehler'] = String(e && e.message || e).slice(0, 400); } };
  await versuch('zielbild', async () => sc(await rpc('objekt_zielbild', { id: objekt }, 'G1 objekt_zielbild')));
  return aus;
};
