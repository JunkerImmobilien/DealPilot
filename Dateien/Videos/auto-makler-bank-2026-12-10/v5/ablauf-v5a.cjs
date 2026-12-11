'use strict';
/* ablauf-v5a.cjs (11.12.2026) · Werbefilm v5, NUR LESEND: die drei Quick-Checks des Films mit 80 % Beleihung (Marcel 11.12.2026:
   „80%“, statt 100 % Vorgabe, bei 100 % griff im Film die Grenze Cashflow null bei 716.000 €).
   Q1 beim Angebot mit Ist-Miete (Wohnung 5 leer, 3.660 €), mit dem Einlese-Vorgang aus v2 (falls noch da, sonst ohne).
   Q2 beim Angebot mit Wohnung 5 neu vermietet (4.260 €): Zielkaufpreis.  Q3 bei 852.000 € (Kauf), 4.260 €. */
module.exports = async function ablauf({ rpc, sc }) {
  const aus = {};
  const versuch = async (n, f) => { try { aus[n] = await f(); } catch (e) { aus[n + '_fehler'] = String(e && e.message || e).slice(0, 400); } };
  const basis = { wohnflaeche: 518, baujahr: 1996, plz: '32049', ort: 'Herford', objektart: 'MFH', strasse: 'Lindenallee', hausnummer: '14',
    einheiten: 8, makler_prozent: 3.57, hausgeld_monat: 504, nicht_umlagefaehig_prozent: 100, beleihung: '80' };
  const V = '1947fcdf-13fd-42a7-a6c2-d9bf0acf7c85';
  const kurz = (r) => r && { score: r.ersteinschaetzung && r.ersteinschaetzung.score, stufe: r.ersteinschaetzung && r.ersteinschaetzung.label,
    zkp: r.zielkaufpreis, fin: (r.pruefsteine || []).find((p) => p.art === 'finanzierung'), ziel: r.zielrendite && r.zielrendite.pct };
  await versuch('q1', async () => {
    try { return kurz(sc(await rpc('quickcheck_auswertung', Object.assign({ kaufpreis: 1090000, nettokaltmiete_monat: 3660, akquise_vorgang: V, einlesen_vorgang: V }, basis), 'Q1 Angebot 1.090.000 / 3.660 / 80 %'))); }
    catch (e) { return Object.assign({ ohne_vorgang: String(e.message || e).slice(0, 200) }, kurz(sc(await rpc('quickcheck_auswertung', Object.assign({ kaufpreis: 1090000, nettokaltmiete_monat: 3660 }, basis), 'Q1b Angebot ohne Vorgang')))); }
  });
  await versuch('q2', async () => kurz(sc(await rpc('quickcheck_auswertung', Object.assign({ kaufpreis: 1090000, nettokaltmiete_monat: 4260 }, basis), 'Q2 neu gerechnet 1.090.000 / 4.260 / 80 %'))));
  await versuch('q3', async () => kurz(sc(await rpc('quickcheck_auswertung', Object.assign({ kaufpreis: 852000, nettokaltmiete_monat: 4260 }, basis), 'Q3 Kauf 852.000 / 4.260 / 80 %'))));
  return aus;
};
