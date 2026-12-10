'use strict';
/* ablauf-v2c.cjs (10.12.2026) · Werbefilm v2, NUR LESEND: nach v7390 (Ansicht „Unterlagen geprüft“) und v7380 (objekt_zielbild liest das
   festgelegte Zielbild) die beiden Ansichten neu lesen. akquise_expose am Vorgang (VORGANG bzw. neu hochgeladen), objekt_zielbild am Objekt.
   Keine Rückfrage wird beantwortet (rpc ohne ja). */
module.exports = async function ablauf({ rpc, sc, vorgang, objekt }) {
  const aus = {};
  const versuch = async (n, f) => { try { aus[n] = await f(); } catch (e) { aus[n + '_fehler'] = String(e && e.message || e).slice(0, 300); } };
  if (vorgang) await versuch('akquise', async () => { const r = sc(await rpc('akquise_expose', { einlesen_vorgang: vorgang }, 'C1 Unterlagen geprüft')); return !!(r && r.unterlagen_geprueft); });
  if (objekt) await versuch('zielbild', async () => { await rpc('objekt_zielbild', { id: objekt }, 'C2 Zielbild'); return true; });
  return aus;
};
