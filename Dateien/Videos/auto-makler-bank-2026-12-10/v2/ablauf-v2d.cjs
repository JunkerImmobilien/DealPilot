'use strict';
/* ablauf-v2d.cjs (10.12.2026) · Werbefilm v2, NUR LESEND: Quick-Check zum Zuschlagspreis 864.000 € (gleiche Eingaben wie Lauf 2, nur Kaufpreis),
   damit die Bank-Szene Finanzierung, Cashflow und DSCR beim Zuschlag zeigt. Kein Schreibwerkzeug, keine Rückfrage. */
module.exports = async function ablauf({ rpc, sc, vorgang }) {
  const a = { kaufpreis: 864000, nettokaltmiete_monat: 3660, wohnflaeche: 518, baujahr: 1996, plz: '32049', ort: 'Herford', objektart: 'MFH', strasse: 'Lindenallee',
    hausnummer: '14', einheiten: 8, makler_prozent: 3.57, hausgeld_monat: 504, nicht_umlagefaehig_prozent: 100 };
  if (vorgang) { a.akquise_vorgang = vorgang; a.einlesen_vorgang = vorgang; }
  const r = sc(await rpc('quickcheck_auswertung', a, 'D1 Quick-Check beim Zuschlag 864.000 €'));
  return { score: r && r.score, ok: !!r };
};
