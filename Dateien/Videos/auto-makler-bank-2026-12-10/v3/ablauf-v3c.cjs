'use strict';
/* ablauf-v3c.cjs (10.12.2026) · Werbefilm v3, NUR LESEND: nach dem Marktbericht Stufe 3 (Bericht 709) den Investment Case neu erzeugen
   (Ertragswert je Stufe), damit Bank-Szene und Preisband dieselbe Quelle haben. */
module.exports = async function ablauf({ rpc, sc, objekt }) {
  const aus = {};
  const versuch = async (n, f) => { try { aus[n] = await f(); } catch (e) { aus[n + '_fehler'] = String(e && e.message || e).slice(0, 400); } };
  await versuch('pdf', async () => sc(await rpc('pdf_erstellen', { art: 'investment', id: objekt }, 'C1 Investment Case')));
  await versuch('zielbild', async () => sc(await rpc('objekt_zielbild', { id: objekt }, 'C2 Zielbild')));
  return aus;
};
