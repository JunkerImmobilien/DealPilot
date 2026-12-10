'use strict';
/* ablauf-v2b.cjs (10.12.2026) · Lauf 2 für den Werbefilm v2, nach Marcels neuen Vorgaben: Lage B, Renditeziel 6 % (Lageprofil des
   Testkontos, nur Staging). Gesprochen im Auto: „Mach mir mal schnell einen Quick-Check von dem Objekt und sag mir, welches Potenzial es hat,
   welchen Zielkaufpreis ich anstreben sollte und welche Argumente ich bei der Besichtigung bringen kann.“
   Teil A mit den hochgeladenen Unterlagen (Vorgang), Teil B am Objekt aus Lauf 1 (OBJEKT): fehlende Felder für die Wertermittlung nur ansehen. */
module.exports = async function ablauf({ rpc, sc, vorgang, objekt }) {
  const aus = {};
  const versuch = async (n, f) => { try { aus[n] = await f(); } catch (e) { aus[n + '_fehler'] = String(e && e.message || e).slice(0, 300); } };
  let akq = {};
  if (vorgang) {
    await versuch('akquise', async () => { akq = sc(await rpc('akquise_expose', { einlesen_vorgang: vorgang }, 'A1 Probleme aus den Unterlagen')); return true; });
    await versuch('stand', async () => { await rpc('einlesen_stand', { vorgang }, 'A1b Übersicht je Datei'); return true; });
    const opt = ((akq.bewertung_frage && akq.bewertung_frage.optionen) || []).find((o) => o.name === 'quickcheck_auswertung') || {};
    const qcArgs = Object.assign({}, opt.arguments || {}, { kaufpreis: 1090000, hausgeld_monat: 504, nicht_umlagefaehig_prozent: 100, einlesen_vorgang: vorgang });
    await versuch('qc', async () => { const r = sc(await rpc('quickcheck_auswertung', qcArgs, 'A2 Quick-Check')); return { args: qcArgs, zielrendite: r.zielrendite }; });
    await versuch('miete', async () => { await rpc('mietpotenzial_objekt', { einlesen_vorgang: vorgang }, 'A3 Mietpotenzial'); return true; });
    const mpArgs = { strasse: 'Lindenallee 14', plz: '32049', ort: 'Herford', objektart: 'MFH', wohnflaeche: Number(qcArgs.wohnflaeche || 518), baujahr: Number(qcArgs.baujahr || 1996) };
    await versuch('mpi', async () => {
      const r = sc(await rpc('marktpreis_ohne_objekt', mpArgs, 'A4 Marktpreisindikation', true));
      if (r && r.report_id) await rpc('marktbericht_anzeigen', { report_id: r.report_id }, 'A4b Marktpreisindikation Ansicht');
      return { report_id: r && r.report_id, zahlen: r && r.zahlen, ok: r && r.ok, hinweis: r && r.hinweis };
    });
  }
  if (objekt) {
    await versuch('zielbild_sehen', async () => { await rpc('objekt_zielbild', { id: objekt }, 'B1 Zielbild'); return true; });
    await versuch('fehlend', async () => { const r = sc(await rpc('felder_fehlend', { id: objekt }, 'B2 fehlende Felder')); return r; });
    for (const feld of ['bgf', 'brw', 'ds2_zustand', 'nhk_standardstufe', 'nutzungsart']) {
      await versuch('vorschlag_' + feld, async () => sc(await rpc('feld_vorschlag', { id: objekt, feld }, 'B3 Vorschlag ' + feld)));
    }
  }
  return aus;
};
