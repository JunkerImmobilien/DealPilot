'use strict';
/* ablauf-v3f.cjs (10.12.2026) · Werbefilm v3b, NUR LESEND: Quick-Check mit der Miete nach Neuvermietung der leeren Wohnung 5
   (8,34 €/m² × 72 m² ≈ 600 €, Gesamtmiete 4.260 €/Monat), sonst dieselben Angaben wie Lauf 2 (v2), ohne Akquise-Vorgang.
   Gemessen wird der Zielkaufpreis (Rendite-Ziel) und, zum Vergleich, der Kaufpreis 852.000 €. */
module.exports = async function ablauf({ rpc, sc }) {
  const aus = {};
  const versuch = async (n, f) => { try { aus[n] = await f(); } catch (e) { aus[n + '_fehler'] = String(e && e.message || e).slice(0, 400); } };
  const basis = { nettokaltmiete_monat: 4260, wohnflaeche: 518, baujahr: 1996, plz: '32049', ort: 'Herford', objektart: 'MFH', strasse: 'Lindenallee',
    hausnummer: '14', einheiten: 8, makler_prozent: 3.57, hausgeld_monat: 504, nicht_umlagefaehig_prozent: 100 };
  await versuch('qc_angebot', async () => sc(await rpc('quickcheck_auswertung', Object.assign({ kaufpreis: 1090000 }, basis), 'F1 quickcheck 1.090.000 / 4.260')));
  await versuch('qc_852', async () => sc(await rpc('quickcheck_auswertung', Object.assign({ kaufpreis: 852000 }, basis), 'F2 quickcheck 852.000 / 4.260')));
  return aus;
};
