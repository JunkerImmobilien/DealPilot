'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcp/mietpotenzial.js — v6460 · Mietpotenzial je Einheit und über das Portfolio, mit Ansicht „Mietpotenzial“
 *
 * Marcel 07.12.2026: „Richtig cool wäre, wenn der MCP auch Mieterhöhungen könnte: erst pro Objekt das Potenzial herausfiltert, es
 * optisch anzeigt, also die Einheiten, wenn es ein MFH ist, und dann kann man auch eine Liste bekommen und das Richtige setzen.“
 *
 * GEMESSEN, NICHT NEU GERECHNET. Jede Zahl kommt aus services/mcp/mieterhoehung.js rechnen() (v6240), also aus dem Rechenkern der App
 * js/mietpotenzial-kern.js (zulaessig mit Kappungsgrenze der Landesverordnung, Vergleichsmiete, Sperrfrist § 558 Abs. 1, Mietpreisbremse,
 * zielmieteVorschlag). Hier wird nur je Einheit zusammengestellt, eingefärbt, summiert, sortiert und gefiltert.
 *   · Investorensicht (Marcel 18.11.2026, mietanker.js v3343): Bestand = Oberwert des Mietspiegels mit Kappungspfad, Neuvermietung =
 *     Oberwert × 1,10 bei Mietpreisbremse. Beides ist als Investoren-Hochrechnung gekennzeichnet. Daneben, nie als Grenze, die
 *     zweite Rechnung mit dem Mittelwert (v7290: ohne Urteil zur Durchsetzbarkeit), gerechnet mit demselben Kern (leiter v6460 zulaessig_mittel).
 *   · Setzen: es gibt KEIN eigenes Schreibwerkzeug. „Übernehmen“ in der Ansicht ruft mieterhoehung_eintragen (v6240) mit genau der
 *     zulässigen Miete und dem frühesten Termin. Das geht durch das Bestätigungstor (bestaetigung.js): erst die Rückfrage mit alt und
 *     neu, geschrieben wird nur mit dem Einmal-Token nach dem Ja. Über der zulässigen Miete und vor dem Termin weist das Werkzeug ab.
 *     Mit Datum in der Zukunft steht die Erhöhung in der App unter geplant (vorgemerkt).
 *   · Ein Mieterhöhungsverlangen (§ 558a BGB) als Brief erzeugt seit v6510 die App (mieterhoehung-schreiben.js), der Connector über
 *     mieterhoehung_schreiben (services/mcp/mieterhoehungSchreiben.js, Knopf „Schreiben erstellen“ in der Ansicht, mit Rückfrage).
 *   · Mieternamen gehen nie an den Chat: je Einheit nur Nummer, Lage, Fläche und Zahlen.
 *
 *   mietpotenzial_objekt     (lesen)  je Einheit eine Karte, farbig nach Potenzial, Summe oben, Ansicht ui://dealpilot/mietpotenzial-v6460.html
 *   mietpotenzial_portfolio  (lesen)  alle Einheiten aller Objekte im Bestand mit Potenzial, sortiert nach Potenzial oder Termin, Filter
 *                                     „jetzt möglich“, dieselbe Ansicht
 * Kundentexte ohne Gedankenstrich und Semikolon, keine Datenquellen-Namen, keine Produktpreise.
 * ═══════════════════════════════════════════════════════════════════════════ */
const fs = require('fs');
const path = require('path');
const MH = require('./mieterhoehung');

const UI_URI = 'ui://dealpilot/mietpotenzial-v7310.html';   /* v7310 · Annahme ohne Datum der letzten Erhöhung, ohne Objekt aus der Mieterliste, Als Objekt übernehmen */
/* vorher: 'ui://dealpilot/mietpotenzial-v7290.html' */   /* v7290 · Ort, Vergleichskarten, Balken je Wohnung, CSV, Knopf ohne Anker */
/* vorher: 'ui://dealpilot/mietpotenzial-v6510.html' */   /* v6510 · neuer Inhalt (Knopf Schreiben erstellen), neue Adresse */
const UI_MIME = 'text/html;profile=mcp-app';
const UI_DATEI = path.join(__dirname, 'ui', 'mietpotenzial.html');
const RESSOURCE = { uri: UI_URI, name: 'dealpilot-mietpotenzial', title: 'DealPilot Mietpotenzial', mimeType: UI_MIME,
  description: 'Mietpotenzial je Einheit und über das Portfolio, farbig nach Potenzial, mit Übernehmen der Mieterhöhung (MCP App).' };
const WERKZEUGE_MIT_ANSICHT = ['mietpotenzial_objekt', 'mietpotenzial_portfolio'];
let _html = null;
function uiHtml() { return _html || (_html = require('./ansichtStil').einbetten(fs.readFileSync(UI_DATEI, 'utf8'))); }

const STANDARD = {
  query: (...a) => require('../../db/pool').query(...a),
  rechnen: (ctx, id, nr) => MH.rechnen(ctx, id, nr),
  /* v7310 · ohne Objekt: Mieterliste eines Einlese-Vorgangs (mcp/qcMieten.js), dieselbe Mietleiter */
  vorgang: (uid, v) => require('./qcMieten').objektAusVorgang(uid, v),
  rechnenDaten: (ctx, o, nr) => MH.rechnenDaten(ctx, o, nr),
  appLink: (ctx, w) => require('./integrationen').appLink(ctx, w),
  /* v7290 · was am Ort gilt, Vergleichskarten mit Herkunft, CSV je Wohnung */
  ortsvergleich: (o, k) => require('./ortsvergleich').ortsvergleich(o, k),
  download: (uid, puffer, name, mime) => require('../mcpWerkzeuge').downloadAblegen(uid, puffer, name, mime)
};
let D = Object.assign({}, STANDARD);
function _setzeDeps(x) { D = Object.assign({}, STANDARD, x || {}); }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const r2 = (x) => (x == null || !Number.isFinite(Number(x)) ? null : Math.round(Number(x) * 100) / 100);
const wahr = (x) => x === true || x === 'true';
function _json(w) { if (typeof w === 'string') { try { return JSON.parse(w); } catch (e) { return null; } } return w; }
function mmjj(ym) { return /^\d{4}-\d{2}/.test(ym || '') ? ym.slice(5, 7) + '/' + ym.slice(0, 4) : null; }
const ohne = (t) => MH.ohneStrich(t);
const RECHT = 'Allgemeine Information, keine Rechtsberatung.';
const INVESTOR = 'Investoren-Hochrechnung: Bestand mit dem oberen Wert der Vergleichsmiete und dem Kappungspfad, Neuvermietung mit dem oberen Wert '
  + 'plus 10 % bei Mietpreisbremse. Die Rechnung mit dem Mittelwert steht je Einheit daneben.';

/** Farbe nach Potenzial (Anteil an der heutigen Miete): hoch ab 10 %, mittel ab 3 %, gering darunter, keins ohne Luft */
function farbe(k) {
  if (k.status === 'leer') return 'leer';
  if (k.art === 'gewerbe') return 'gewerbe';
  if (!(k.potenzial_monat > 0.01)) return 'keins';
  const p = k.ist_monat > 0 ? k.potenzial_monat / k.ist_monat * 100 : 0;
  return p >= 10 ? 'hoch' : p >= 3 ? 'mittel' : 'gering';
}

const GRUND = { kappung: 'Kappungsgrenze begrenzt die Erhöhung', vergleichsmiete: 'bis zur Vergleichsmiete (Oberwert)', vergleichsmiete_erreicht: 'Oberwert erreicht, keine Erhöhung nach § 558',
  vertrag: 'Staffel- oder Indexmiete, Erhöhung nur nach Vertrag', leer: 'leer, Miete bei Neuvermietung', keine_miete: 'keine Ist-Miete erfasst', gewerbe: 'Gewerbe, kein Mietspiegel' };
/** Eine Zeile der Mietleiter (mieterhoehung.js leiter) → Karte der Einheit. Keine Mieternamen. */
function karte(z, mfh) {
  const zl = z.zulaessig || {}, vg = z.vergleichsmiete || {}, zm = z.zulaessig_mittel || null;
  const leer = z.status === 'leer', gew = z.art === 'gewerbe';
  const pot = !leer && !gew && zl.monat != null ? r2(Math.max(0, zl.monat - (z.ist_monat || 0))) : 0;
  const jetzt = pot > 0.01 && zl.verlangbar_sofort === true;
  const k = {
    nr: z.nr || null, titel: mfh ? 'Wohnung ' + (z.nr || '') : 'Objekt', lage: z.lage || null, art: z.art, status: z.status, wfl_m2: z.wfl_m2,
    ist_monat: z.ist_monat, ist_qm: z.ist_qm,
    vergleichsmiete: { qm: vg.qm, mittel_qm: vg.mittel || null, oberwert_qm: vg.oben || null,
      herkunft: ohne(vg.herkunft || 'nicht ermittelt'), eigene_angabe: vg.quelle_art === 'eigen' || undefined },
    kappung_pct: z.kappung ? z.kappung.pct : null, kappung_text: z.kappung ? z.kappung.text : null,
    mietpreisbremse: z.mietpreisbremse ? z.mietpreisbremse.gilt : null,
    zulaessig_monat: leer || gew ? null : zl.monat, zulaessig_qm: leer || gew ? null : zl.qm, grund: zl.grund || null, begruendung: ohne(zl.text || ''),
    verlangbar_ab: zl.verlangbar_ab || null, wirksam_ab: zl.wirksam_ab || null, jetzt_moeglich: jetzt,
    termin_text: pot > 0.01 ? (zl.verlangbar_sofort ? 'jetzt verlangbar' : 'verlangbar ab ' + mmjj(zl.verlangbar_ab)) + (zl.wirksam_ab ? ', wirksam ab ' + mmjj(zl.wirksam_ab) : '') : null,
    sperrfrist: zl.sperrfrist === true || undefined,
    zeitpunkt: pot > 0.01 && zl.zeitpunkt ? zl.zeitpunkt.text : undefined,   /* v7380 · ab sofort, ab MM/JJJJ, nach 3 Jahren ohne Datum */
    potenzial_monat: pot, potenzial_jahr: r2(pot * 12), potenzial_pct: z.ist_monat > 0 ? r2(pot / z.ist_monat * 100) : null,
    /* v7400 · hieß „vorsichtig“: das lud Claude zu „durchsetzbar ist eher der Mittelwert“ ein. Jetzt Name und Einordnung ohne Urteil */
    mit_mittelwert: zm && zl.grund !== 'vertrag' ? { monat: zm.monat, plus_monat: zm.plus_monat, plus_jahr: r2(zm.plus_monat * 12), vgl_qm: zm.vgl_qm,
      text: 'mit dem Mittelwert der Vergleichsmiete', einordnung: 'Nur zum Vergleich. DealPilot rechnet als Investor mit dem Oberwert. Keine Aussage, was rechtlich durchsetzbar ist.' } : null,
    neuvermietung: z.ziel ? { monat: z.ziel.monat, qm: z.ziel.qm, plus_monat: z.ziel.plus_monat, herkunft: ohne(z.ziel.herkunft), gilt: z.ziel.gilt,
      /* v7380 · monat ist das Zielbild (nie unter dem Soll), satz_neu_monat der Satz bei Neuvermietung selbst */
      satz_neu_monat: z.ziel.angehoben ? z.ziel.neu_monat : undefined, nicht_unter_soll: z.ziel.angehoben ? ohne(z.ziel.text) : undefined,
      /* v7410 · Maximum, Schnitt und Spanne (genaueste Quelle), Angebote im Umkreis nachrangig */
      maximum_qm: z.ziel.neuvermietung ? z.ziel.neuvermietung.max_qm : undefined, schnitt_qm: z.ziel.neuvermietung ? z.ziel.neuvermietung.schnitt_qm : undefined,
      spanne: z.ziel.neuvermietung ? z.ziel.neuvermietung.spanne || undefined : undefined, herkunft_schnitt: z.ziel.neuvermietung ? z.ziel.neuvermietung.herkunft || undefined : undefined,
      angebote: z.ziel.neuvermietung ? z.ziel.neuvermietung.angebote || undefined : undefined,
      einordnung: z.ziel.neuvermietung ? z.ziel.neuvermietung.einordnung || undefined : undefined,
      angebote_satz: z.ziel.neuvermietung ? z.ziel.neuvermietung.angebote_satz || undefined : undefined } : null,
    naechste_erhoehung: z.naechste_erhoehung || undefined,
    /* v7290 · Stufen je Wohnung fertig aus dem Kern: Ist, Mittel, Oberwert, Maximum (Investor), Grund in Worten */
    stufen: !gew && (vg.qm || z.ziel) ? { ist_qm: leer ? null : z.ist_qm, mittel_qm: vg.mittel || null, oberwert_qm: vg.oben || vg.qm || null,
      maximum_qm: z.ziel ? z.ziel.qm : (vg.oben || vg.qm || null), zulaessig_qm: leer ? null : zl.qm,
      maximum_text: z.ziel ? 'Neuvermietung, ' + (z.mietpreisbremse && z.mietpreisbremse.gilt ? 'Oberwert plus 10 % (Mietpreisbremse)' : 'Oberwert mal Faktor, keine Mietpreisbremse am Ort') : 'Oberwert' } : null,
    grund_text: GRUND[leer ? 'leer' : (gew ? 'gewerbe' : (zl.grund || ''))] || null,
    hinweise: (zl.hinweise || []).slice(0, 4)
  };
  k.farbe = farbe(k);
  /* v7310 · Marcel 10.12.2026: fehlt das Datum der letzten Mieterhöhung, ist die Wohnung offen als Annahme ausgewiesen (Ansicht und Text) */
  if (!leer && !gew && zl.letzte_fehlt === true) {
    k.annahme = { letzte_erhoehung_fehlt: true,
      text: 'Annahme: Das Datum der letzten Mieterhöhung fehlt. DealPilot nimmt an, dass die letzte Erhöhung mindestens 15 Monate zurückliegt und die Miete in den letzten drei Jahren nicht gestiegen ist. '
        + 'Termin und Kappung sind deshalb offen, bis das Datum eingetragen ist.' };
  }
  /* v7290 · Leerstand: Hinweis und Angebot, mit der Miete bei Neuvermietung zu rechnen (der Kern liefert den Satz) */
  if (leer && !gew) {
    const bremse = z.mietpreisbremse ? z.mietpreisbremse.gilt : null;
    const satz = z.ziel ? z.ziel.qm : (vg.oben || vg.qm || null);
    k.leerstand = { satz_qm: satz, monat: satz && z.wfl_m2 ? r2(satz * z.wfl_m2) : null, frei_vereinbar: bremse === false,
      text: (mfh ? 'Wohnung ' + (z.nr || '') : 'Das Objekt') + ' ist leer. Bei Neuvermietung ' + (bremse === true ? 'gilt die Mietpreisbremse: höchstens Vergleichsmiete plus 10 %' : (bremse === false ? 'ist die Miete frei vereinbar, am Ort gilt keine Mietpreisbremse' : 'gilt, was am Ort vereinbart werden darf'))
        + (satz ? '. DealPilot setzt ' + String(r2(satz)).replace('.', ',') + ' €/m² an' : '') + '.',
      frage: satz ? 'Soll ich mit ' + String(r2(satz)).replace('.', ',') + ' €/m² für die leere Einheit neu rechnen?' : null };
  }
  /* Schon vorgemerkt bzw. „ohne Erhöhung weiter“ (Kern erhoehungStand, dieselbe Regel wie der Jahresabgleich der App): kein zweites Übernehmen */
  const ne = z.naechste_erhoehung;
  /* v6510 · Mieterhöhungsschreiben (mieterhoehung_schreiben): bei Luft nach § 558, die jetzt verlangt werden kann, oder bei einer vorgemerkten Erhöhung */
  const vorgemerkt558 = !!(ne && ne.erledigt && ne.stand === 'eingetragen');
  k.schreiben = !leer && !gew && zl.grund !== 'vertrag' && ((pot > 0.01 && zl.verlangbar_sofort === true) || vorgemerkt558)
    ? { einheit: mfh ? String(z.nr) : undefined, werkzeug: 'mieterhoehung_schreiben', stufe: 'mittel' } : null;
  if (ne && ne.erledigt && (ne.stand === 'eingetragen' || ne.stand === 'verzichtet')) {
    k.jetzt_moeglich = false;
    k.vorgemerkt = ne.stand === 'eingetragen' ? { auf: ne.neue_miete, ab: ne.termin, text: ohne(ne.text) } : { ohne_erhoehung_bis: ne.termin, text: ohne(ne.text) };
    k.setzen = null;
    k.termin_text = ne.stand === 'eingetragen' ? 'vorgemerkt ab ' + (ne.termin ? ne.termin.slice(8, 10) + '.' + ne.termin.slice(5, 7) + '.' + ne.termin.slice(0, 4) : '') : 'ohne Erhöhung weiter';
    return k;
  }
  /* Vorschlag zum Setzen: genau die zulässige Miete zum frühesten Termin, nur bei Luft nach § 558 (nicht bei Staffel, Index, Gewerbe, leer) */
  k.setzen = pot > 0.01 && zl.grund !== 'vertrag' && zl.monat != null
    ? { einheit: mfh ? String(z.nr) : undefined, auf: zl.monat, datum: zl.wirksam_ab || undefined, werkzeug: 'mieterhoehung_eintragen' } : null;
  return k;
}
function summe(karten) {
  const s = (f) => r2(karten.reduce((a, k) => a + (f(k) || 0), 0));
  const ann = karten.filter((k) => k.annahme).length;
  return { annahmen: ann || undefined, einheiten: karten.length, mit_potenzial: karten.filter((k) => k.potenzial_monat > 0.01).length,
    jetzt_moeglich: karten.filter((k) => k.jetzt_moeglich).length,
    ist_monat: s((k) => k.ist_monat), zulaessig_monat: s((k) => (k.zulaessig_monat != null ? k.zulaessig_monat : k.ist_monat)),
    potenzial_monat: s((k) => k.potenzial_monat), potenzial_jahr: s((k) => k.potenzial_jahr),
    jetzt_monat: s((k) => (k.jetzt_moeglich ? k.potenzial_monat : 0)),
    mit_mittelwert_monat: s((k) => (k.mit_mittelwert ? k.mit_mittelwert.plus_monat : k.potenzial_monat)),
    neuvermietung_plus_monat: s((k) => (k.neuvermietung ? k.neuvermietung.plus_monat : 0)) };
}
function adresse(d) { return [[d.str, d.hnr].filter(Boolean).join(' '), [d.plz, d.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ') || 'ohne Anschrift'; }

/* ── mietpotenzial_objekt ── */
/** v7310 · Mietleiter aus der Mieterliste eines Einlese-Vorgangs (ohne Objekt) → { o, zeilen, mfh, heute, karten, datei_nr } bzw. { fehlt } */
async function rechnenVorgang(ctx, vorgangId, nr, angebot) {
  const v = await D.vorgang(ctx.userId, vorgangId);
  if (!v || !v.o) return { fehlt: (v && v.fehlt) || 'Vorgang nicht gefunden.' };
  if (angebot && Number(angebot.qm) > 0) v.o.angebot = { qm: Number(angebot.qm) };   /* v7400b · Angebotsmiete des Quick-Checks (Marktpreisindikation) */
  const r = await D.rechnenDaten(ctx, v.o, nr);
  if (!r) return { fehlt: 'Nicht gerechnet.' };
  r.datei_nr = v.datei_nr;
  r.karten = r.zeilen.map((z) => karte(z, r.mfh));
  return r;
}
async function mietpotenzial_objekt(ctx, a) {
  a = a || {};
  const ohneObjekt = !a.id && a.einlesen_vorgang;
  if (!ohneObjekt && !UUID.test(String(a.id || ''))) return { ok: false, art: 'mietpotenzial', hinweis: 'id ist keine Objekt-Kennung. Nimm die id aus objekte_liste. Ohne angelegtes Objekt (Quick-Check mit Mieterliste): einlesen_vorgang angeben.' };
  let r;
  if (ohneObjekt) {
    r = await rechnenVorgang(ctx, a.einlesen_vorgang, a.einheit);
    if (r.fehlt) return { ok: false, art: 'mietpotenzial', ohne_objekt: true, hinweis: r.fehlt };
  } else {
    r = await D.rechnen(ctx, a.id, a.einheit);
    if (!r) return { ok: false, art: 'mietpotenzial', gefunden: false, hinweis: 'Objekt nicht gefunden (nur eigene Objekte).' };
    if (ctx.merkeObjekt) ctx.merkeObjekt(r.o.id);
  }
  if (!r.zeilen.length) return { ok: false, art: 'mietpotenzial', hinweis: 'Keine Wohnung mit der Nummer ' + a.einheit + '.' };
  const d = r.o.data;
  const karten = r.karten || r.zeilen.map((z) => karte(z, r.mfh));
  /* v7310 · ohne Objekt kein Eintragen und kein Schreiben (beides braucht ein Objekt), stattdessen „Als Objekt übernehmen“ */
  if (ohneObjekt) karten.forEach((k) => { k.setzen = null; k.schreiben = null; });
  let ov = null;
  try { ov = await D.ortsvergleich({ userId: ctx.userId, plz: d.plz, ort: d.ort, str: d.str, hnr: d.hnr, ags: d._potenzial && String(d._potenzial.plz) === String(d.plz || '') ? d._potenzial.ags : null,
    objart: d.objart, baujahr: d.baujahr }, karten); } catch (e) { ov = null; }
  let csv = null;
  try {
    const dl = D.download(ctx.userId, Buffer.from(require('./ortsvergleich').csvEinheiten(karten), 'utf8'), 'DealPilot Mieten je Wohnung ' + (r.o.objektnummer || '') + '.csv', 'text/csv; charset=utf-8');
    if (dl && dl.token && ctx.basis) csv = { link: String(ctx.basis).replace(/\/+$/, '') + '/mcp/datei/' + dl.token, gueltig_bis: dl.gueltig_bis, text: 'Tabelle je Wohnung als CSV (Excel), Link 15 Minuten gültig' };
  } catch (e) { csv = null; }
  const leer = karten.filter((k) => k.leerstand);
  const sch = require('./qcMieten').schnitt(karten);
  const annahmen = karten.filter((k) => k.annahme).map((k) => ({ einheit: k.nr, text: k.annahme.text }));
  const extra = ohneObjekt ? {
    ohne_objekt: true, einlesen_vorgang: a.einlesen_vorgang,
    herkunft_daten: 'Mieterliste aus dem Quick-Check (Datei ' + (r.datei_nr || '') + ' des Vorgangs), kein angelegtes Objekt. Nichts gespeichert.',
    als_objekt: { werkzeug: 'quickcheck_uebernehmen', text: 'Als Objekt übernehmen',
      bitte: 'Übernimm den Quick-Check ' + adresse(d) + ' als neues Objekt in DealPilot (quickcheck_uebernehmen mit den Angaben aus dem Quick-Check). Frag mich vorher.' }
  } : {};
  return Object.assign({ ok: true, art: 'mietpotenzial', ansicht: 'objekt', ort: ov ? ov.ort : null, vergleich: ov ? ov.karten : [], download: csv,
    leerstand: leer.length ? leer.map((k) => ({ einheit: k.nr, text: k.leerstand.text, frage: k.leerstand.frage })) : undefined, id: r.o.id, objektnummer: r.o.objektnummer || undefined, adresse: adresse(d),
    objektart: d.objart || null, mfh: r.mfh, stand: r.heute, summe: summe(karten), einheiten: karten,
    schnitt: sch, schnitt_text: sch.vermietet ? 'Ist im Schnitt ' + qm(sch.ist_qm) + ' über ' + sch.vermietet + ' vermietete Wohnungen' + (sch.leer ? ', ' + sch.leer + ' leer' : '') + '.' : null,
    annahmen: annahmen.length ? annahmen : undefined,
    kennzeichnung: INVESTOR, rechtlich: RECHT,
    offen: ohneObjekt ? 'Eintragen und Mieterhöhungsschreiben gibt es erst mit einem angelegten Objekt: Knopf „Als Objekt übernehmen“ (mit Rückfrage).' : 'Das Mieterhöhungsverlangen nach § 558a BGB (Textform, Begründung mit dem Mietspiegel, Fristen) erstellt DealPilot je Wohnung als PDF in die Ablage: Knopf „Schreiben erstellen“, erst nach deiner Bestätigung. Musterschreiben, vor dem Versand prüfen. Den Versand machst du selbst.',
    link: ohneObjekt ? null : D.appLink(ctx, { zu: '1', obj: r.o.id, reiter: 'miete' }),
    hinweis: 'Zahlen aus dem Rechenkern der App, Beträge wörtlich übernehmen. Zeigt die Ansicht die Karten, wiederhole sie nicht Zeile für Zeile, '
      + 'nenne Summe, die Einheiten mit dem größten Potenzial und was jetzt möglich ist. Rechne nicht selbst nach und triff kein eigenes Urteil zur Miethöhe, '
      + 'je Wohnung stehen Ist, Mittel, Oberwert, Maximum, zulässig jetzt, Termin und Grund fertig unter einheiten[].stufen und grund_text. '
      + 'Nenne zu jeder Zahl ihre Herkunft (vergleich[].herkunft, ort.mietspiegel), ohne Anbieter. Ist eine Einheit leer, nenne leerstand[].text und stelle leerstand[].frage. '
      + 'Steht unter annahmen eine Wohnung, nenne sie als offene Annahme (Datum der letzten Erhöhung fehlt). Auf „Welche Mieten habe ich im Schnitt?“ antworte mit schnitt_text. '
      + (ohneObjekt ? 'Ohne Objekt: Übernehmen als Objekt nur über quickcheck_uebernehmen mit Rückfrage und dem Ja des Nutzers. ' : '')
      + 'Den Download (download.link) anbieten, wenn der Nutzer die Tabelle will. Übernehmen einer Erhöhung nur mit mieterhoehung_eintragen '
      + '(Rückfrage mit alt und neu, erst nach dem Ja des Nutzers). ' + RECHT }, extra);
}

/* ── mietpotenzial_portfolio ── */
const MAX_OBJEKTE = 40;
async function mietpotenzial_portfolio(ctx, a) {
  a = a || {};
  const sort = a.sortieren === 'termin' ? 'termin' : 'potenzial';
  const nurJetzt = a.nur_jetzt === true || a.nur_jetzt === 'true';
  const r = await D.query('SELECT id, seq_no, data FROM objects WHERE user_id = $1 AND kunden_freigabe_id IS NULL ORDER BY seq_no NULLS LAST, created_at', [ctx.userId]);
  const bestand = ((r && r.rows) || []).filter((z) => { const d = _json(z.data) || {}; return wahr(d._deal_won) && !wahr(d._deal_lost); });
  if (!bestand.length) return { ok: false, art: 'mietpotenzial', ansicht: 'portfolio', leer: true, hinweis: 'Im Bestand ist kein Objekt. Mietpotenzial je Objekt gibt es mit mietpotenzial_objekt und der id.' };
  const zeilen = [], objekte = [];
  let ohneDaten = 0, heute = null;
  for (const z of bestand.slice(0, MAX_OBJEKTE)) {
    let e = null;
    try { e = await D.rechnen(ctx, z.id, null); } catch (x) { e = null; }
    if (!e || !e.zeilen.length) { ohneDaten++; continue; }
    heute = heute || e.heute;
    const adr = adresse(e.o.data);
    const karten = e.zeilen.map((q) => karte(q, e.mfh));
    objekte.push({ id: e.o.id, objektnummer: e.o.objektnummer || undefined, adresse: adr, summe: summe(karten) });
    karten.forEach((k) => { if (k.potenzial_monat > 0.01) zeilen.push(Object.assign({ objekt_id: e.o.id, objektnummer: e.o.objektnummer || undefined, adresse: adr }, k)); });
  }
  const termin = (k) => (k.jetzt_moeglich ? '0000-00' : k.verlangbar_ab || '9999-99');
  zeilen.sort(sort === 'termin' ? (x, y) => termin(x).localeCompare(termin(y)) || y.potenzial_monat - x.potenzial_monat : (x, y) => y.potenzial_monat - x.potenzial_monat);
  const gezeigt = nurJetzt ? zeilen.filter((k) => k.jetzt_moeglich) : zeilen;
  const s = summe(zeilen);
  return { ok: true, art: 'mietpotenzial', ansicht: 'portfolio', stand: heute, sortiert: sort, nur_jetzt: nurJetzt || undefined,
    objekte_im_bestand: bestand.length, objekte_gerechnet: objekte.length, objekte_ohne_angaben: ohneDaten || undefined,
    objekte_nicht_gerechnet: bestand.length > MAX_OBJEKTE ? bestand.length - MAX_OBJEKTE : undefined,
    summe: { einheiten_mit_potenzial: zeilen.length, jetzt_moeglich: s.jetzt_moeglich, potenzial_monat: s.potenzial_monat, potenzial_jahr: s.potenzial_jahr,
      jetzt_monat: s.jetzt_monat, mit_mittelwert_monat: s.mit_mittelwert_monat, neuvermietung_plus_monat: s.neuvermietung_plus_monat },
    objekte: objekte.sort((x, y) => y.summe.potenzial_monat - x.summe.potenzial_monat), einheiten: gezeigt.slice(0, 200),
    kennzeichnung: INVESTOR, rechtlich: RECHT,
    hinweis: 'Alle Einheiten im Bestand mit Potenzial nach § 558 BGB, Zahlen aus dem Rechenkern der App. Je Einheit mietpotenzial_objekt für alle Details. '
      + 'Übernehmen nur mit mieterhoehung_eintragen (Rückfrage, erst nach dem Ja). ' + RECHT };
}

/* ── Markdown für Clients ohne Ansicht ── */
function art(e) { return e && typeof e === 'object' && e.art === 'mietpotenzial' ? 'mietpotenzial' : null; }
const eur = (x) => (x == null ? 'nicht ermittelt' : Number(x).toLocaleString('de-DE', { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + ' €');
const qm = (x) => (x == null ? '' : Number(x).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €/m²');
const zelle = (x) => String(x == null ? '' : x).replace(/\|/g, '/').replace(/\n/g, ' ');
const tab = (k, z) => '| ' + k.join(' | ') + ' |\n|' + k.map(() => '---').join('|') + '|\n' + z.map((r) => '| ' + r.map(zelle).join(' | ') + ' |').join('\n');
function markdown(e) {
  if (!e || e.ok === false) return (e && e.hinweis) || 'Kein Mietpotenzial gerechnet.';
  const s = e.summe;
  if (e.ansicht === 'portfolio') {
    return '## Mietpotenzial im Portfolio\n\n' + s.einheiten_mit_potenzial + ' Einheiten mit Potenzial, davon ' + s.jetzt_moeglich + ' jetzt möglich. Zusammen +'
      + eur(s.potenzial_monat) + ' im Monat (' + eur(s.potenzial_jahr) + ' im Jahr), jetzt möglich +' + eur(s.jetzt_monat) + ' im Monat.\n\n'
      + (e.einheiten.length ? tab(['Objekt', 'Einheit', 'Heute', 'Zulässig', 'Potenzial/Monat', 'Termin'], e.einheiten.map((k) => [k.objektnummer || k.adresse, k.titel + (k.lage ? ' ' + k.lage : ''),
        eur(k.ist_monat), eur(k.zulaessig_monat), '+' + eur(k.potenzial_monat), k.termin_text || ''])) : 'Keine Einheit mit Potenzial' + (e.nur_jetzt ? ', die jetzt möglich ist.' : '.'))
      + '\n\n' + e.kennzeichnung + ' ' + e.rechtlich;
  }
  /* v7290 · was am Ort gilt, Vergleich mit Herkunft, Stufen je Wohnung, Leerstand, Download */
  const o = e.ort || {};
  const ortZ = [o.kappungsgrenze ? ['Kappungsgrenze', o.kappungsgrenze.pct + ' % in 3 Jahren'] : null,
    o.mietpreisbremse ? ['Mietpreisbremse', o.mietpreisbremse.gilt ? 'gilt' + (o.mietpreisbremse.bis ? ' bis ' + o.mietpreisbremse.bis : '') : 'gilt nicht, bei Neuvermietung frei vereinbar'] : null,
    o.mietspiegel ? ['Mietspiegel', o.mietspiegel.text] : null].filter(Boolean);
  const vorn = (ortZ.length ? '**Was am Ort gilt**\n\n' + tab(['', ''], ortZ) + '\n\n' : '')
    + ((e.vergleich || []).length ? tab(['Vergleich', 'Wert', 'Herkunft'], e.vergleich.map((v) => [v.titel, v.wert_text, v.herkunft])) + '\n\n' : '')
    + (e.einheiten.some((k) => k.stufen) ? tab(['Einheit', 'Ist €/m²', 'Mittel', 'Oberwert', 'Maximum', 'Grund'], e.einheiten.filter((k) => k.stufen).map((k) => [k.titel,
      k.stufen.ist_qm != null ? qm(k.stufen.ist_qm) : 'leer', k.stufen.mittel_qm ? qm(k.stufen.mittel_qm) : '·', k.stufen.oberwert_qm ? qm(k.stufen.oberwert_qm) : '·',
      k.stufen.maximum_qm ? qm(k.stufen.maximum_qm) : '·', k.grund_text || ''])) + '\n\n' : '')
    + ((e.leerstand || []).length ? e.leerstand.map((x) => x.text + (x.frage ? ' ' + x.frage : '')).join('\n\n') + '\n\n' : '')
    + ((e.annahmen || []).length ? e.annahmen.map((x) => 'Wohnung ' + x.einheit + ': ' + x.text).join('\n\n') + '\n\n' : '')
    + (e.schnitt_text ? e.schnitt_text + '\n\n' : '') + (e.herkunft_daten ? e.herkunft_daten + '\n\n' : '');
  const hinten = e.download && e.download.link ? '\n\n[Tabelle je Wohnung als CSV](' + e.download.link + ') (15 Minuten gültig)' : '';
  return '## Mietpotenzial ' + e.adresse + '\n\n' + vorn + '+' + eur(s.potenzial_monat) + ' im Monat (' + eur(s.potenzial_jahr) + ' im Jahr) nach § 558 BGB, davon jetzt möglich +' + eur(s.jetzt_monat) + '.\n\n'
    + tab(['Einheit', 'Fläche', 'Heute', 'Vergleichsmiete', 'Kappung', 'Zulässig', 'Potenzial', 'Termin'], e.einheiten.map((k) => [k.titel + (k.lage ? ' ' + k.lage : ''),
      k.wfl_m2 ? String(k.wfl_m2).replace('.', ',') + ' m²' : '', k.status === 'leer' ? 'leer' : eur(k.ist_monat) + (k.ist_qm ? ' (' + qm(k.ist_qm) + ')' : '') + (k.annahme ? ', Annahme' : ''),
      k.vergleichsmiete.qm ? (k.vergleichsmiete.mittel_qm ? 'Mittel ' + qm(k.vergleichsmiete.mittel_qm) + ', oben ' : '') + qm(k.vergleichsmiete.oberwert_qm || k.vergleichsmiete.qm) : 'nicht ermittelt',
      k.kappung_pct != null ? k.kappung_pct + ' %' : '', eur(k.zulaessig_monat), k.potenzial_monat > 0.01 ? '+' + eur(k.potenzial_monat) + ' (+' + eur(k.potenzial_jahr) + '/Jahr)' : '0', k.termin_text || '']))
    + '\n\n' + e.kennzeichnung + ' ' + e.rechtlich + '\n\n' + e.offen + (e.link ? '\n\n[Reiter Miete öffnen](' + e.link + ')' : '') + hinten
    + (e.als_objekt ? '\n\nAls Objekt übernehmen: ' + e.als_objekt.werkzeug + ' (mit Rückfrage).' : '');
}

const ID = { type: 'string', description: 'Objekt-UUID aus objekte_liste' };
const ANNOT = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const WERKZEUGE = [
  { name: 'mietpotenzial_objekt', stufe: 'lesen', fn: mietpotenzial_objekt, titel: 'Mietpotenzial je Einheit', annotations: ANNOT,
    beschreibung: 'Mietpotenzial eines Objekts je Einheit mit Ansicht: beim Mehrfamilienhaus eine Karte je Wohnung (Nummer, Lage, Fläche, heutige Miete '
      + 'in € und €/m², Vergleichsmiete Mittel und oberer Wert mit Herkunft, Kappungsgrenze 15 oder 20 %, frühester Termin nach der Sperrfrist, zulässige '
      + 'Miete jetzt, Potenzial im Monat und im Jahr), farbig nach Potenzial, Summe oben, bei ETW und Haus eine Einheit. Investoren-Hochrechnung (oberer '
      + 'Wert mit Kappungspfad, Neuvermietung plus 10 % bei Mietpreisbremse) gekennzeichnet, daneben der Mittelwert. Je Einheit „Übernehmen“ (über '
      + 'mieterhoehung_eintragen mit Rückfrage). Wann nehmen: „zeig mir das Mietpotenzial von Objekt 5“, „welche Wohnung kann ich erhöhen?“, '
      + '„Mieterhöhung je Einheit“, im Quick-Check ohne Objekt mit einlesen_vorgang: „Welche Mieten habe ich im Schnitt?“, „Mieten je Wohnung“. Wann nicht: alle Objekte auf einmal (mietpotenzial_portfolio), die Mietleiter mit Ziel (mieterhoehung_berechnen).',
    parameter: { type: 'object', properties: { id: ID, einheit: { type: 'string', maxLength: 20, description: 'Nummer der Wohnung (nr), ohne Angabe alle' },
      einlesen_vorgang: { type: 'string', maxLength: 40, description: 'v7310 · ohne angelegtes Objekt: vorgang aus unterlagen_hochladen bzw. akquise_expose mit gelesener Mieterliste (Quick-Check). Dann keine id' } },
      additionalProperties: false } },
  { name: 'mietpotenzial_portfolio', stufe: 'lesen', fn: mietpotenzial_portfolio, titel: 'Mietpotenzial im Portfolio', annotations: ANNOT,
    beschreibung: 'Liste aller Einheiten aller Objekte im Bestand mit Mietpotenzial nach § 558 BGB, mit Ansicht: je Einheit heutige und zulässige Miete, '
      + 'Potenzial im Monat und Jahr, frühester Termin, sortierbar nach Potenzial oder Termin, Filter „jetzt möglich“, Summen und je Objekt die Summe. '
      + 'Gerechnet mit dem Rechenkern der App. Wann nehmen: „wo kann ich überall die Miete erhöhen?“, „Liste aller Mieterhöhungen“, „was geht jetzt sofort?“. '
      + 'Wann nicht: ein einzelnes Objekt im Detail (mietpotenzial_objekt), der in der App gespeicherte Jahresstand (portfolio_potenzial).',
    parameter: { type: 'object', properties: {
      sortieren: { type: 'string', enum: ['potenzial', 'termin'], description: 'potenzial (Vorgabe, größtes zuerst) oder termin (jetzt möglich zuerst, dann frühester Termin)' },
      nur_jetzt: { type: 'boolean', description: 'true: nur Einheiten, bei denen die Erhöhung jetzt verlangt werden kann' } },
      additionalProperties: false } }
];
function registrieren(eigene) { WERKZEUGE.forEach((w) => { if (!eigene.some((x) => x.name === w.name)) eigene.push(w); }); }

module.exports = { rechnenVorgang, UI_URI, UI_MIME, RESSOURCE, WERKZEUGE_MIT_ANSICHT, WERKZEUGE, registrieren, uiHtml, art, markdown, karte, farbe, summe,
  mietpotenzial_objekt, mietpotenzial_portfolio, INVESTOR, RECHT, _setzeDeps };
