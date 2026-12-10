'use strict';
/* ablauf-v4a.cjs (10.12.2026) · Werbefilm v4, NUR LESEND: Potenzial- und Pilot-Analyse des Testhauses, ob die App einen Aufteilerwert
   (Vergleichswertverfahren nach Aufteilung) für das Objekt gespeichert hat. Ruft keine kostenpflichtige Marktpreis-Abfrage auf. */
module.exports = async function ablauf({ rpc, sc, objekt }) {
  const aus = {};
  const versuch = async (n, f) => { try { aus[n] = await f(); } catch (e) { aus[n + '_fehler'] = String(e && e.message || e).slice(0, 400); } };
  await versuch('potenzial', async () => sc(await rpc('potenzial_lesen', { id: objekt }, 'A1 potenzial_lesen')));
  await versuch('pilot', async () => sc(await rpc('pilot_analyse_lesen', { id: objekt }, 'A2 pilot_analyse_lesen')));
  return aus;
};
