'use strict';
/* ablauf-v5u.cjs (11.12.2026) · Werbefilm v5, Marcel „ja 1“: Haus NICHT aufgeteilt. Neuer Unterlagensatz (unterlagen-ungeteilt.cjs) wird von
   lauf-echt.cjs eingelesen (UNTERLAGEN), dann NUR LESEND: Risiken aus den Unterlagen (Ansicht „Unterlagen geprüft“), Stand je Datei und
   der Quick-Check beim Angebot mit dem Vorgang (Q1). Q2/Q3 wie v5a (ohne Vorgang), damit der Abgleich der Zahlen im selben Lauf steht. */
module.exports = async function ablauf({ rpc, sc, vorgang }) {
  const aus = { vorgang };
  const versuch = async (n, f) => { try { aus[n] = await f(); } catch (e) { aus[n + '_fehler'] = String(e && e.message || e).slice(0, 400); } };
  const basis = { wohnflaeche: 518, baujahr: 1996, plz: '32049', ort: 'Herford', objektart: 'MFH', strasse: 'Lindenallee', hausnummer: '14',
    einheiten: 8, makler_prozent: 3.57, hausgeld_monat: 504, nicht_umlagefaehig_prozent: 100, beleihung: '80' };
  const kurz = (r) => r && { score: r.ersteinschaetzung && r.ersteinschaetzung.score, stufe: r.ersteinschaetzung && r.ersteinschaetzung.label,
    zkp: r.zielkaufpreis, fin: (r.pruefsteine || []).find((p) => p.art === 'finanzierung'), ziel: r.zielrendite && r.zielrendite.pct };
  await versuch('akquise', async () => { const a = sc(await rpc('akquise_expose', { einlesen_vorgang: vorgang }, 'U1 Unterlagen geprüft')); return { schluessel: Object.keys(a), risiken: a.risiken }; });
  await versuch('stand', async () => { await rpc('einlesen_stand', { vorgang }, 'U2 Stand je Datei'); return true; });
  await versuch('q1', async () => kurz(sc(await rpc('quickcheck_auswertung', Object.assign({ kaufpreis: 1090000, nettokaltmiete_monat: 3660, einlesen_vorgang: vorgang }, basis), 'Q1 Angebot mit Unterlagen'))));
  await versuch('q2', async () => kurz(sc(await rpc('quickcheck_auswertung', Object.assign({ kaufpreis: 1090000, nettokaltmiete_monat: 4260 }, basis), 'Q2 neu gerechnet'))));
  await versuch('q3', async () => kurz(sc(await rpc('quickcheck_auswertung', Object.assign({ kaufpreis: 852000, nettokaltmiete_monat: 4260 }, basis), 'Q3 Kauf'))));
  return aus;
};
