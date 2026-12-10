'use strict';
/* ablauf.cjs (10.12.2026) · das Gespräch aus DREHBUCH.md als Folge echter Werkzeugaufrufe, für tools/video-mcp-trocken.cjs
   (Staging, eine Transaktion mit ROLLBACK, nichts bleibt). Argumente so, wie Claude sie aus den vorigen Antworten bilden würde.
   Schreibende Werkzeuge nur als ERSTER Aufruf (Rückfrage mit frage/vorschau), nie mit bestaetigt. */
module.exports = async function ablauf({ rpc, vorgang }) {
  const sc = (r) => (r && r.structuredContent) || (() => { try { return JSON.parse(r.content[0].text); } catch (e) { return {}; } })();
  /* 1 · „Hier sind die Unterlagen.“ — nur die Rückfrage für den Upload-Link (erster Aufruf, ohne bestaetigt, legt nichts an) */
  await rpc('unterlagen_hochladen', { neu: true }, 'Schritt 1: Upload-Link, nur Rückfrage');
  /* 2 · „Fertig hochgeladen. Was steht drin?“ — weiter der Ansicht: akquise_expose mit einlesen_vorgang, dazu die Übersicht je Datei */
  const akq = sc(await rpc('akquise_expose', { einlesen_vorgang: vorgang }, 'Schritt 2: Was steht drin?'));
  await rpc('einlesen_stand', { vorgang }, 'Schritt 2: Übersicht je Datei');
  /* 3 · „Mach mir den Quick-Check dazu. Kaufpreis 1.090.000 €, Hausgeld 504 € im Monat, komplett nicht umlagefähig.“ */
  /* die Option „Grobeinschätzung“ der Bewertungsfrage trägt die fertigen Quick-Check-Argumente aus den Unterlagen */
  const opt = ((akq.bewertung_frage && akq.bewertung_frage.optionen) || []).find((o) => o.name === 'quickcheck_auswertung') || {};
  const qcArgs = Object.assign({}, opt.arguments || {}, { kaufpreis: 1090000, hausgeld_monat: 504, nicht_umlagefaehig_prozent: 100, einlesen_vorgang: vorgang });
  const qc = sc(await rpc('quickcheck_auswertung', qcArgs, 'Schritt 3: Quick-Check'));
  /* 4 · „Welche Mieten habe ich im Schnitt?“ */
  await rpc('mietpotenzial_objekt', { einlesen_vorgang: vorgang }, 'Schritt 4: Mieten je Wohnung');
  /* 5 · „Ja, rechne mit der leeren Wohnung neu.“ — genau mieten_je_wohnung.neu_rechnen */
  const nr = qc.mieten_je_wohnung && qc.mieten_je_wohnung.neu_rechnen;
  let qc2 = null;
  if (nr) qc2 = sc(await rpc(nr.name, nr.arguments, 'Schritt 5: neu rechnen mit leerer Wohnung'));
  /* 6 · Potenzial: dieselbe Mietpotenzial-Rechnung je Wohnung (Bestand und Neuvermietung), Claude trennt im Text */
  /* 9 · „Übernimm den Quick-Check als Objekt.“ — nur die Rückfrage (erster Aufruf ohne bestaetigt) */
  const q = (nr && nr.arguments) || qcArgs;
  const uebArgs = {};
  ['kaufpreis', 'nettokaltmiete_monat', 'wohnflaeche', 'plz', 'ort', 'objektart', 'baujahr', 'strasse', 'hausnummer', 'akquise_vorgang'].forEach((k) => { if (q[k] != null) uebArgs[k] = q[k]; });
  uebArgs.einlesen_vorgang = vorgang;
  uebArgs.bewirtschaftung_nicht_umlagefaehig_jahr = 504 * 12;
  await rpc('quickcheck_uebernehmen', uebArgs, 'Schritt 9: Übernahme, nur Rückfrage');
  return { qc2: !!qc2 };
};
