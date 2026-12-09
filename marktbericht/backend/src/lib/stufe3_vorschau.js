// lib/stufe3_vorschau.js · stufe3-vorschau-1 (08.12.2026)
//
// WELCHE QUALITAETSSTUFE ERREICHT EIN MARKTBERICHT STUFE 3 FUER DIESES OBJEKT?
//
// Marcel 08.12.2026: „was auch noch gut wäre, wenn wir prüfen während der Eingabe, welches Level
// A–D oder was wir mit Stufe-3-Marktbericht erreichen können. So sieht der Kunde gleich, ob es sich
// für ihn lohnt, einen Marktbericht abzurufen."
//
// EINE RECHNUNG. Hier wird nichts neu gerechnet und keine Kaskade nachgebaut. Die Funktion liest
// die Stufen aus dem ERGEBNIS des Berichtswegs: dem Quercheck (CrossCheckService.compute), dem
// Bodenrichtwert und der Herkunft des Liegenschaftszinses. Zwei Aufrufer:
//   1 POST /reports/stufe3-vorschau: ReportOrchestrator mit nurWertBasis (derselbe Weg wie der
//     Bericht bis zum Quercheck, ohne KI, ohne Ablage, ohne neuen Marktdatenabruf)
//   2 tools/stufe3-vorschau-pruefen.mjs: der GESPEICHERTE Bericht (mb.market_reports.payload)
// Beide gehen durch stufenAusBericht() - so ist die Vorschau gegen den echten Bericht pruefbar.
//
// Stufen (CLAUDE.md, Wertermittlung): A amtlich oertlich · B amtlich mit Einschraenkung (regional,
// Streuung) · C indikativ · N DealPilot-Formel · M aus Angebotspreisen · D gesetzlicher Auffangwert
// § 256 BewG · E eigene Angabe · S Sperre (Wert existiert, ist aber nicht frei, mit Weg) · F fehlt.
//
// Kundentext: kein Gedankenstrich, kein Semikolon, keine Datenquelle beim Namen, keine Preise.
// Es gehen NUR Stufen und Erklaerungen hinaus, keine Werte (Zins, Faktor, Bodenrichtwert): die
// Zahlen gehoeren zum abgerechneten Bericht.

import { ErtragswertService } from '../services/ErtragswertService.js';
import { zweiVerfahren } from './zwei_verfahren.js';

export const STUFEN = Object.freeze({
  A: { kurz: 'A', name: 'amtlich', text: 'Amtlicher Wert des zuständigen Gutachterausschusses für diesen Ort.' },
  B: { kurz: 'B', name: 'amtlich, übergeordnet', text: 'Amtlicher Wert, aber übergeordnet (Kreis oder Land) oder mit großer Streuung. Er gilt, ist aber nicht objektgenau.' },
  C: { kurz: 'C', name: 'indikativ', text: 'Indikativer Wert, etwa aus einer anderen Gemeinde desselben Ausschusses oder mit dünner Datenbasis.' },
  N: { kurz: 'N', name: 'DealPilot-Formel', text: 'Abgeleitet aus der DealPilot-Formel über die amtlichen Werte vergleichbarer Orte. Nie amtlich, aber gemessen genauer als der gesetzliche Auffangwert.' },
  M: { kurz: 'M', name: 'aus Angebotspreisen', text: 'Indikativ aus aktuellen Angebotspreisen der Umgebung abgeleitet, abzüglich eines Marktabschlags.' },
  D: { kurz: 'D', name: 'Auffangwert', text: 'Gesetzlicher Auffangwert nach § 256 BewG. Er rechnet, sagt aber wenig über den Ort.' },
  E: { kurz: 'E', name: 'eigene Angabe', text: 'Mit deiner eigenen Angabe gerechnet.' },
  S: { kurz: 'S', name: 'gesperrt', text: 'Der Wert existiert, ist aber nicht frei verfügbar. Der Weg dorthin steht dabei.' },
  F: { kurz: '?', name: 'fehlt', text: 'Für diesen Ort liegt kein Wert vor oder es fehlt noch eine Angabe.' },
});
/* Reihenfolge fuer „besser/schlechter" (nur Anzeige, keine Rechnung) */
export const RANG = Object.freeze({ A: 1, B: 2, E: 3, C: 4, N: 5, M: 6, D: 7, S: 8, F: 9 });

const NAMEN = { ertragswert: 'Ertragswert', sachwert: 'Sachwert', vergleichswert: 'Vergleichswert' };

/** Kundentext: kein Gedankenstrich, kein Semikolon, keine Betraege. */
export function kundentext(s) {
  if (s == null) return null;
  return String(s)
    .replace(/\s*[–—]\s*/g, ', ')
    .replace(/;\s*/g, '. ')
    .replace(/\d[\d.,]*\s*(€|\bEUR\b|\bEuro\b)/gi, 'Gebühr')
    .replace(/\s{2,}/g, ' ').trim();
}

function zeile(id, name, stufe, text, weg) {
  return { id, name, stufe: stufe || null, stufe_name: stufe && STUFEN[stufe] ? STUFEN[stufe].name : null,
    text: kundentext(text), weg: kundentext(weg) };
}

/* ── Bodenrichtwert ─────────────────────────────────────────────────── */
function brwZeile(lv) {
  const h = ErtragswertService.brwHerkunft(lv);   /* dieselbe Herkunft wie im Bodenwert */
  if (h === 'boris') return zeile('brw', 'Bodenrichtwert', 'A', 'Amtlicher Bodenrichtwert der Zone wird abgerufen.');
  if (h === 'eigene_angabe') return zeile('brw', 'Bodenrichtwert', 'E', 'Der Bodenrichtwert ist deine eigene Angabe.');
  const r = String((lv && lv.reason) || '');
  if (/gebuehr|kostenpflichtig|gesperrt/.test(r)) {
    return zeile('brw', 'Bodenrichtwert', 'S', 'Der Bodenrichtwert liegt vor, das Land gibt ihn an dieser Stelle aber nur gegen Gebühr ab.',
      'Bodenrichtwert beim Gutachterausschuss abfragen und im Feld Bodenrichtwert eintragen, dann rechnen Ertrags- und Sachwert damit.');
  }
  return zeile('brw', 'Bodenrichtwert', 'F', 'Für diese Anschrift wurde kein Bodenrichtwert gefunden.',
    'Anschrift prüfen oder den Bodenrichtwert selbst eintragen.');
}

/* ── Liegenschaftszins ──────────────────────────────────────────────── */
function lzsStufe(cc, herkunft) {
  const ew = (cc && cc.ertragswert) || {};
  const k = (cc && cc.ertragswert_kern && cc.ertragswert_kern.lzs) || null;
  return String(ew.liegenschaftszins_stufe || (k && k.stufe) || (herkunft && herkunft.stufe) || '').toUpperCase() || null;
}
function lzsZeile(cc, herkunft) {
  let st = lzsStufe(cc, herkunft);
  if (!st) return zeile('lzs', 'Liegenschaftszins', 'F', 'Ohne Ertragswert kein Liegenschaftszins.');
  const ebene = herkunft && herkunft.ebene;
  const weg = herkunft && herkunft.weg ? (typeof herkunft.weg === 'string' ? herkunft.weg : herkunft.weg.text) : null;
  /* Landeswert, Bundesdurchschnitt oder Rueckfall auf A ist nicht der oertliche Satz (ErtragswertService.belastbarkeit) */
  if (st === 'A' && ['landeswert', 'bundesdurchschnitt', 'regional', 'rueckfall'].indexOf(ebene) >= 0) st = 'B';
  const t = {
    A: 'Amtlicher Liegenschaftszins des zuständigen Gutachterausschusses.',
    B: ebene === 'amtlich_streuung' ? 'Amtlicher Liegenschaftszins, aber mit großer Streuung.' : 'Amtlicher Liegenschaftszins, aber nicht der örtliche Satz.',
    C: 'Liegenschaftszins indikativ, nicht objektgenau.',
    N: 'Liegenschaftszins abgeleitet aus der DealPilot-Formel, nicht amtlich.',
    D: 'Nur der gesetzliche Auffangwert nach § 256 BewG.',
    E: 'Liegenschaftszins aus deiner eigenen Angabe.',
  }[st] || 'Liegenschaftszins indikativ.';
  /* Der Weg zum genaueren Wert in EIGENEN, kurzen Worten: der Wegtext des Berichts (WPS.zinsHerkunft) nennt
     Bestell-Links, Portale und Gebühren mit Betrag - das gehört in den Bericht, nicht in die Vorschau. */
  const zug = herkunft && herkunft.weg && typeof herkunft.weg === 'object' ? herkunft.weg.zugang : null;
  const aus = herkunft && herkunft.weg && typeof herkunft.weg === 'object' && herkunft.weg.ausschuss ? String(herkunft.weg.ausschuss).slice(0, 140) : null;
  const wegKurz = (st !== 'A' && st !== 'E')
    ? ('Genauer geht es mit dem Satz des zuständigen Gutachterausschusses' + (aus ? ' (' + aus + ')' : '') + '. '
      + (zug ? 'Er gibt ihn ' + (/kosten|gebuehr|gebühr/i.test(String(zug)) ? 'gegen Gebühr' : 'auf Anfrage') + ' ab. ' : '')
      + 'Im Feld Liegenschaftszins eingetragen, rechnet der Ertragswert damit.')
    : null;
  void weg;
  const z = zeile('lzs', 'Liegenschaftszins', st, t, wegKurz);
  /* ein kostenpflichtiger oder gesperrter Satz des Ausschusses */
  if (zug && st !== 'A') z.gesperrt_grund = String(zug);
  return z;
}

/* ── Sachwertfaktor ─────────────────────────────────────────────────── */
const SWF_GRUND = {
  objektart_nicht_abgeleitet: 'Der Gutachterausschuss leitet für diese Objektart keinen Sachwertfaktor ab.',
  datensatz_unvollstaendig: 'Der Sachwertfaktor des Gutachterausschusses ist nicht frei verfügbar.',
  kein_ausschuss_hinterlegt: 'Für diesen Ort ist noch kein Sachwertfaktor hinterlegt.',
  anderer_ausschuss: 'Für diesen Ort ist noch kein Sachwertfaktor hinterlegt.',
  kategorie_fehlt: 'Für die Auswahl des Sachwertfaktors fehlt noch eine Angabe zum Objekt.',
  sachwert_ausserhalb: 'Der vorläufige Sachwert liegt außerhalb der Spanne, für die der Ausschuss Faktoren ableitet.',
};
function swfZeile(cc) {
  const sw = (cc && cc.sachwert) || {};
  if (sw.nicht_massgeblich || sw.nicht_ausgewiesen || cc.sachwert_nicht_massgeblich) return zeile('swf', 'Sachwertfaktor', null, 'Für dieses Objekt ist der Sachwert nicht maßgeblich.');
  if (!sw.available) return zeile('swf', 'Sachwertfaktor', null, 'Ohne Sachwert kein Sachwertfaktor.');
  if (sw.marktangepasst && sw.sachwertfaktor) {
    const st = String(sw.sachwertfaktor.stufe || 'A').toUpperCase();
    return zeile('swf', 'Sachwertfaktor', st === 'E' ? 'E' : st, st === 'E' ? 'Sachwertfaktor aus deiner eigenen Angabe.' : 'Amtlicher Sachwertfaktor des zuständigen Gutachterausschusses.');
  }
  const g = String(sw.sachwertfaktor_grund || '');
  const st = g === 'datensatz_unvollstaendig' ? 'S' : 'F';
  return zeile('swf', 'Sachwertfaktor', st, (SWF_GRUND[g] || 'Kein amtlicher Sachwertfaktor für dieses Objekt.') + ' Der Sachwert bleibt vorläufig ohne Marktanpassung.',
    'Liegt dir der Faktor des Gutachterausschusses vor, trag ihn im Feld Sachwertfaktor ein.');
}

/* ── Umrechnung Grundstuecksgroesse und WGFZ ────────────────────────── */
function ukZeile(cc) {
  const f = cc && cc.flaeche;
  if (!f) return zeile('uk', 'Grundstücksgröße', null, 'Keine Umrechnung nötig.');
  let st = f.uk_herkunft || null;
  if (!st && f.bodenwert_naeherung) st = 'N';
  if (!st && f.bodenwert_nicht_angepasst) st = (f.umrechnung_nicht_angewandt && f.umrechnung_nicht_angewandt.grund === 'sperre') ? 'S' : 'F';
  /* aeltere Berichte ohne uk_herkunft: was der Bericht selbst sagt (Hinweis oder Quellennachweis) */
  if (!st && (/über den Umrechnungskoeffizienten der Zone|Umrechnungskoeffizient \S+ des Ausschusses/.test(String(f.hinweis || ''))
    || (Array.isArray(cc.quellen_nachweis) && cc.quellen_nachweis.some((q) => q && Array.isArray(q.kennzahlen)
      && q.kennzahlen.some((x) => /Umrechnungskoeffizient Grundstücksgröße/.test(String(x))))))) st = 'A';
  if (!st) return zeile('uk', 'Grundstücksgröße', null, 'Keine Umrechnung nötig.');
  const t = { A: 'Der Bodenwert wird mit dem amtlichen Umrechnungskoeffizienten an die Grundstücksgröße angepasst.',
    N: 'Der Bodenwert wird über die DealPilot-Formel an die Grundstücksgröße angepasst, nicht amtlich.',
    E: 'Die Größenanpassung nutzt deine eigene Angabe.',
    S: 'Der Ausschuss führt einen Umrechnungskoeffizienten, er ist aber nicht frei verfügbar. Der Bodenwert bleibt insoweit vorläufig.',
    F: 'Der Bodenwert wird nicht an die Grundstücksgröße angepasst, Ertrags- und Sachwert sind insoweit vorläufig.' }[st];
  return zeile('uk', 'Grundstücksgröße', st, t, (st === 'S' || st === 'F') ? 'Umrechnungskoeffizient des Ausschusses im Feld Umrechnungskoeffizient Grundstücksgröße eintragen.' : null);
}
function wgfzZeile(cc) {
  const w = cc && cc.flaeche && cc.flaeche.wgfz;
  if (!w) return zeile('wgfz', 'Geschossflächenzahl', null, 'Keine Umrechnung über die Geschossflächenzahl nötig.');
  if (w.verfuegbar) {
    const st = w.naeherung ? 'N' : 'A';
    return zeile('wgfz', 'Geschossflächenzahl', st, st === 'A' ? 'Amtliche Umrechnung über die Geschossflächenzahl.' : 'Umrechnung über die Geschossflächenzahl mit der DealPilot-Formel, nicht amtlich.',
      w.wgfz_abgeleitet ? 'Die Geschossflächenzahl des Objekts ist abgeleitet. Deine eigene Angabe ist genauer.' : null);
  }
  if (w.grund === 'sperre') return zeile('wgfz', 'Geschossflächenzahl', null, 'Der Ausschuss rechnet den Bodenrichtwert nicht über die Geschossflächenzahl um.');
  if (w.grund === 'wgfz_objekt_fehlt') return zeile('wgfz', 'Geschossflächenzahl', 'F', 'Die Geschossflächenzahl des Objekts fehlt.', 'Geschossflächenzahl im Reiter Objekt eintragen.');
  return zeile('wgfz', 'Geschossflächenzahl', 'F', 'Das Objekt liegt außerhalb der Umrechnungstabelle des Ausschusses.');
}

/* ── Vergleichswert ─────────────────────────────────────────────────── */
function vergleichZeile(cc, opts) {
  const irw = cc && cc.vergleichswert_irw;
  if (irw && irw.stufe) return zeile('vergleich', 'Immobilienrichtwert', String(irw.stufe).toUpperCase(), 'Amtlicher Immobilienrichtwert mit Umrechnung auf dieses Objekt.');
  const avf = cc && cc.amtlicher_vergleichsfaktor, rvf = cc && cc.register_vergleichsfaktor;
  if ((avf && avf.verfuegbar) || (rvf && rvf.verfuegbar)) return zeile('vergleich', 'Vergleichsfaktor', 'A', 'Amtlicher Vergleichsfaktor des Gutachterausschusses.');
  const ang = cc && cc.angebotswert;
  if (ang && ang.verfuegbar) return zeile('vergleich', 'Angebotspreise', 'M', STUFEN.M.text);
  const vw = cc && cc.verfahrenswahl;
  /* Die Vorschau ruft keine Marktdaten ab (kosten je Abruf): fehlen nur die Angebote, ist M erwartet.
     Bei falscher Objektart (angebotswert_ausgabe.js grund 'objektart') nicht. */
  if (opts.vorschau && ((vw && vw.fehlt === 'vergleichspreise') || (ang && ang.grund === 'keine_angebote'))) {
    const z = zeile('vergleich', 'Angebotspreise', 'M', 'Kein amtlicher Vergleichsfaktor. Der Bericht leitet einen Vergleichswert voraussichtlich aus Angebotspreisen der Umgebung ab, sofern genug Angebote vorliegen.',
      'Amtliche Vergleichsfaktoren führt der zuständige Gutachterausschuss, eine Auskunft aus der Kaufpreissammlung ist dort möglich.');
    z.erwartet = true;
    return z;
  }
  return zeile('vergleich', 'Vergleichswert', null, 'Kein amtlicher Vergleichsfaktor und kein Immobilienrichtwert für dieses Objekt.');
}

/* ── Miete ──────────────────────────────────────────────────────────── */
function mieteZeile(cc) {
  const ew = (cc && cc.ertragswert) || {};
  const ms = ew.miete_stufe || null;
  const mh = ew.miete_herkunft || null;
  const code = (ms && ms.code) || (mh && mh.vergleich) || null;
  if (ew.nicht_ausgewiesen) return zeile('miete', 'Vergleichsmiete', null, 'Für dieses Objekt ist der Ertragswert nicht maßgeblich.');
  if (!code) return zeile('miete', 'Vergleichsmiete', null, ew.available ? 'Gerechnet mit deiner Ist-Miete.' : 'Ohne Ertragswert kein Mietansatz.');
  const m = { mietspiegel: ['A', 'Vergleichsmiete aus dem Mietspiegel der Gemeinde.'],
    amtlich: ['A', 'Amtliche Miete des Gutachterausschusses.'],
    naeherung: ['N', 'Vergleichsmiete aus der DealPilot-Näherung, nicht amtlich.'],
    satz_mittel: ['C', 'Durchschnittsmiete der Kauffälle, aus denen der Liegenschaftszins stammt.'],
    zensus: ['C', 'Bestandsmiete aus der amtlichen Statistik, fortgeschrieben.'],
    angebot: ['M', 'Aktueller Marktdurchschnitt der Angebotsmieten.'] }[code] || [null, 'Mietansatz ohne Vergleich.'];
  return zeile('miete', 'Vergleichsmiete', m[0], m[1]);
}

/* ── Verfahren ──────────────────────────────────────────────────────── */
function verfahrenListe(cc, k, opts) {
  const vw = (cc && cc.verfahrenswahl) || {};
  const fuehrend = vw.verfahren || null;
  const stuetzend = vw.stuetzend || null;
  const ew = (cc && cc.ertragswert) || {}, sw = (cc && cc.sachwert) || {};
  const liste = [];
  /* Ertragswert: die Stufe des Liegenschaftszinses (sie traegt den Abzug in der Belastbarkeit) */
  const ewDa = !!(ew.available || ew.nicht_ausgewiesen || (cc && cc.ertragswert_kern && cc.ertragswert_kern.vollstaendig));
  liste.push({ id: 'ertragswert', stufe: ewDa ? k.lzs.stufe : 'F', massgeblich: !ew.nicht_ausgewiesen,
    text: ewDa ? k.lzs.text : kundentext(ew.grund && String(ew.grund).length < 220 ? ew.grund : 'Der Ertragswert rechnet mit den bisherigen Angaben noch nicht.') });
  /* Sachwert: amtlicher Faktor A, sonst vorlaeufig */
  if (sw.nicht_massgeblich || sw.nicht_ausgewiesen || (cc && cc.sachwert_nicht_massgeblich)) liste.push({ id: 'sachwert', stufe: null, massgeblich: false, text: 'Für dieses Objekt nicht maßgeblich.' });
  else liste.push({ id: 'sachwert', stufe: sw.available ? (k.swf.stufe || 'F') : 'F', massgeblich: true,
    text: sw.available ? k.swf.text : kundentext(sw.grund && String(sw.grund).length < 220 ? sw.grund : 'Der Sachwert rechnet mit den bisherigen Angaben noch nicht.') });
  liste.push({ id: 'vergleichswert', stufe: k.vergleich.stufe, massgeblich: !!k.vergleich.stufe, erwartet: !!k.vergleich.erwartet, text: k.vergleich.text });
  /* ETW mit Angebotswert: der Vergleichswert fuehrt (verfahrenswahl v3242), auch in der Vorschau erwartet */
  let f = fuehrend;
  /* „Führend wäre … es fehlt …“ (verfahrenswahl nicht_gerechnet): das Verfahren steht vorn, offen, mit dem Weg */
  if (!f && vw.nicht_gerechnet && NAMEN[vw.waere]) {
    f = vw.waere;
    const x = liste.find((v) => v.id === f);
    if (x) { x.stufe = 'F'; x.massgeblich = true; x.text = vw.weg || x.text; }
  }
  if (!f && opts.vorschau && vw.fehlt === 'vergleichspreise' && k.vergleich.erwartet) f = 'vergleichswert';
  liste.forEach((v) => { v.name = NAMEN[v.id]; v.fuehrend = v.id === f; v.stuetzend = v.id === stuetzend; v.text = kundentext(v.text); });
  liste.sort((a, b) => (b.fuehrend - a.fuehrend) || (b.stuetzend - a.stuetzend) || (b.massgeblich - a.massgeblich));
  return { liste, fuehrend: f };
}

/**
 * stufenAusBericht({ cross_check, land_value, herkunft }, { vorschau })
 *   herkunft: payload.wertermittlung_herkunft des Berichts, oder in der Vorschau
 *             { stufe, ebene, weg } aus wert_params.lzs_zins_herkunft
 * Rueckgabe: { kennzahlen[], verfahren[], fuehrend, gesamt, stufe_fuehrend }
 */
export function stufenAusBericht(d, opts = {}) {
  /* dieselbe Auswahl der zwei ausgewiesenen Verfahren wie beim Erzeugen und Lesen des Berichts (v6120),
     an einer Kopie: im Nur-Wert-Lauf ist sie noch nicht gelaufen, im gespeicherten Bericht ist sie idempotent */
  let cc = (d && d.cross_check) || {};
  try { cc = zweiVerfahren(structuredClone(cc)) || cc; } catch (e) { /* Stufen aus dem ungefilterten Quercheck */ }
  if (cc.nicht_im_umfang) return { verfuegbar: false, grund: 'Der Bericht enthält keine Wertermittlung.' };
  const k = {
    brw: brwZeile(d && d.land_value),
    lzs: lzsZeile(cc, d && d.herkunft),
    swf: swfZeile(cc),
    uk: ukZeile(cc),
    wgfz: wgfzZeile(cc),
    vergleich: vergleichZeile(cc, opts),
    miete: mieteZeile(cc),
  };
  const v = verfahrenListe(cc, k, opts);
  /* gezeigt werden das führende und das stützende Verfahren (wie im Bericht), dazu eines mit Stufe, das
     maßgeblich ist. Ohne führendes Verfahren alle maßgeblichen, damit sichtbar wird, was fehlt. */
  const hatF = v.liste.some((x) => x.fuehrend);
  v.liste.forEach((x) => { x.gezeigt = !!(x.fuehrend || x.stuetzend || (x.massgeblich && (hatF ? (x.stufe && x.stufe !== 'F') : true))); });
  const gezeigt = v.liste.filter((x) => x.gezeigt);
  const gesamt = gezeigt.map((x) => x.name + ' ' + (x.stufe ? (x.stufe === 'F' ? 'fehlt' : x.stufe) : 'nicht maßgeblich')).join(' · ');
  const vf = v.liste.find((x) => x.fuehrend) || null;
  return { verfuegbar: true, kennzahlen: Object.values(k), verfahren: v.liste, fuehrend: v.fuehrend,
    stufe_fuehrend: vf ? vf.stufe : null, gesamt, stufen: STUFEN };
}

/** Die Stufe je Kennzahl und Verfahren als flache Liste - fuer den Pruefer (Vorschau gegen Bericht). */
export function stufenKurz(s) {
  if (!s || !s.verfuegbar) return {};
  const o = {};
  (s.kennzahlen || []).forEach((z) => { o[z.id] = z.stufe || '-'; });
  (s.verfahren || []).forEach((z) => { o['v_' + z.id] = (z.stufe || '-') + (z.fuehrend ? '*' : ''); });
  return o;
}

/** Herkunft des Zinses in der Vorschau, aus den Wertparametern des Nur-Wert-Laufs (dieselben Felder wie
    payload.wertermittlung_herkunft im Bericht, ReportOrchestrator v2390). */
export function herkunftAusWertParams(wp) {
  if (!wp) return null;
  const zh = wp.lzs_zins_herkunft || null;
  return { stufe: wp.lzs_stufe || null, ebene: zh ? zh.ebene : null, weg: zh ? zh.weg : null };
}
