/* ═══════════════════════════════════════════════════════════════════════
   lib/mietspiegel/werte.js · v3255 — Mietspiegel-WERTE rechnen (Phase 2)

   Eine Datei je Gemeinde unter werte/<ags>.json (Aufbau: README.md,
   Abschnitt „Werte“). mietspiegelWerteFuer(werte, objekt) ist die EINZIGE
   Rechenstelle: kein Einstellungszugriff, keine Uhr, keine Datei — alles kommt
   als Parameter. Laden (werteFuer) ist davon getrennt.

   Doktrin: „Wo die Quelle endet, endet die Rechnung.“ Liegt das Objekt
   außerhalb der Tabelle (Baujahr, Wohnfläche, leeres Feld) oder fehlt eine
   Pflichtangabe ohne Standard im Dokument, kommt null mit Hinweis — nie ein
   Nachbarfeld, nie eine Verlängerung der Kurve.

   Route: GET /mietspiegel?ags=&baujahr=&wfl=&lage=&ausstattung= (routes/api.js).
   Prüfer: tools/mietspiegel-werte-pruefen.mjs (jedes Prüfbeispiel ± 0,01).
   ═══════════════════════════════════════════════════════════════════════ */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { lageWaehlen, lageStufen, lageNoetig, lageFehltText } from './lage.js';   /* v5910 · Lage laut Mietspiegel aus der Adresse */

export const WERTE_ORDNER = path.join(path.dirname(fileURLToPath(import.meta.url)), 'werte');

/* ── kleine Helfer ─────────────────────────────────────────────────────── */
function num(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : Number(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}
/** kaufmännisch runden auf n Stellen (auch negative Zahlen symmetrisch) */
export function runden(x, n) {
  if (x === null || !Number.isFinite(x)) return null;
  const f = Math.pow(10, n == null ? 2 : n);
  const s = x < 0 ? -1 : 1;
  return s * Math.round(Math.abs(x) * f + 1e-7) / f;
}
function eur(x) { return x == null ? '–' : x.toFixed(2).replace('.', ','); }
function zahlText(x, n) { return x == null ? '–' : x.toFixed(n).replace('.', ','); }
function norm(s) { return String(s == null ? '' : s).trim().toLowerCase().replace(/[\s_-]+/g, ' '); }

/** liegt x in der Klasse? von/bis einschließlich, außer von_inkl/bis_inkl === false; null = offen */
export function inKlasse(k, x) {
  if (!k || x === null) return false;
  const von = num(k.von), bis = num(k.bis);
  if (von !== null && (k.von_inkl === false ? !(x > von) : !(x >= von))) return false;
  if (bis !== null && (k.bis_inkl === false ? !(x < bis) : !(x <= bis))) return false;
  return true;
}
/** Index der ERSTEN passenden Klasse oder -1 */
export function klasseFinden(liste, x) {
  if (!Array.isArray(liste)) return -1;
  for (let i = 0; i < liste.length; i++) if (inKlasse(liste[i], x)) return i;
  return -1;
}
/* v5790 · Testreihe B (03.12.2026): Frankfurt und Bonn führen die Basistabelle je VOLLEM m² (von = bis = 63).
   Eine Fläche mit Nachkomma (63,3 m², Mittel der Wohnungen eines MFH) fiel durch alle Klassen, der Bericht schrieb
   „Mietspiegel endet bei 234 m²" und nahm die Angebotsmiete (Frankfurt 16,61 statt rund 9,30 €/m² Basis, der
   Ertragswert fast verdoppelt). Beide Mietspiegel schreiben für Nachkommastellen die lineare Interpolation zwischen
   den Nachbarzeilen vor (Frankfurt S. 10: 20,4 m² ergibt 15,07 €, Bonn Broschüre 2024 S. 10: „Interpolation").
   Nur zwischen ZWEI vorhandenen Zeilen im Abstand 1, nie über ein Tabellenende hinaus. → { eur_qm, unten, oben } | null */
export function basisInterpoliert(liste, x) {
  if (!Array.isArray(liste) || x === null || !Number.isFinite(x) || x % 1 === 0) return null;
  const a = Math.floor(x), b = Math.ceil(x);
  const ka = liste.find((k) => num(k.von) === a && num(k.bis) === a), kb = liste.find((k) => num(k.von) === b && num(k.bis) === b);
  const ea = ka ? num(ka.eur_qm) : null, eb = kb ? num(kb.eur_qm) : null;
  if (ea === null || eb === null) return null;
  return { eur_qm: ea + (eb - ea) * (x - a), unten: a, oben: b };
}
function klasseText(k) {
  if (!k) return '';
  if (k.label) return k.label;
  const von = num(k.von), bis = num(k.bis);
  if (von !== null && bis !== null) return (k.von_inkl === false ? 'über ' : '') + von + ' bis ' + bis;
  if (bis !== null) return 'bis ' + bis;
  if (von !== null) return 'ab ' + von;
  return 'alle';
}

/**
 * Schlüssel einer Auswahl-Achse (Lage, Ausstattung) aus der Angabe am Objekt.
 * liste: [{ schluessel, label, standard, aliase[] }]. Ergebnis { index, eintrag, angenommen } oder null.
 */
function auswahlFinden(liste, angabe) {
  if (!Array.isArray(liste) || !liste.length) return null;
  const a = norm(angabe);
  if (a) {
    for (let i = 0; i < liste.length; i++) {
      const e = liste[i];
      const namen = [e.schluessel, e.label].concat(Array.isArray(e.aliase) ? e.aliase : []).map(norm);
      if (namen.includes(a)) return { index: i, eintrag: e, angenommen: false };
    }
    return { index: -1, eintrag: null, angenommen: false, unbekannt: true };
  }
  const s = liste.findIndex(e => e && e.standard === true);
  return s >= 0 ? { index: s, eintrag: liste[s], angenommen: true } : null;
}

function leer(hinweise, extra) {
  return Object.assign({ unten: null, mittel: null, oben: null, zelle: null, rechnung: null, hinweise }, extra || {});
}

/** Geltungsbereich { baujahr_von, baujahr_bis, wfl_von, wfl_bis } - Hinweis oder null */
function geltungPruefen(g, bj, wfl) {
  if (!g) return null;
  const bv = num(g.baujahr_von), bb = num(g.baujahr_bis), wv = num(g.wfl_von), wb = num(g.wfl_bis);
  if (bj !== null && ((bv !== null && bj < bv) || (bb !== null && bj > bb)))
    return 'Baujahr ' + bj + ' liegt außerhalb des Mietspiegels (' + (bv !== null ? bv : '…') + '–' + (bb !== null ? bb : '…') + '), dort endet die Rechnung';
  if (wfl !== null && ((wv !== null && wfl < wv) || (wb !== null && wfl > wb)))
    return 'Wohnfläche ' + zahlText(wfl, wfl % 1 ? 1 : 0) + ' m² liegt außerhalb des Mietspiegels (' + (wv !== null ? wv : '…') + '–' + (wb !== null ? wb : '…') + ' m²), dort endet die Rechnung';
  return null;
}

/* D8 · 30.11.2026 · Endet der Mietspiegel vor dem Objekt (Wohnfläche oder Baujahr außerhalb seines Geltungsbereichs bzw.
   seiner Klassen), trägt das leere Ergebnis `ende` ({ art: 'wfl'|'baujahr', bis, von }). Endet die WOHNFLÄCHE, gibt es für
   DIESES Objekt keine verwendbaren Mietspiegelwerte, die Route und der Wertkern rechnen die DealPilot-Näherung (Stufe N,
   naeherung.json geltung) mit dem Hinweis „Mietspiegel endet bei X m²“ - wie bei einem Ausschluss. Ein Baujahr außerhalb
   bleibt ohne Wert (v3266, Prüfer mietpotenzial N2). Vorher fiel der Haus-Check auf eine
   feste Zahl (Prüfbericht D7 Befund 2). Ein leeres Tabellenfeld oder ein fehlendes Merkmal ist KEIN Ende: dort bleibt es
   bei „kein Wert“. */
function endeGeltung(g, bj, wfl) {
  if (!g) return null;
  const bv = num(g.baujahr_von), bb = num(g.baujahr_bis), wv = num(g.wfl_von), wb = num(g.wfl_bis);
  if (bj !== null && ((bv !== null && bj < bv) || (bb !== null && bj > bb))) return { art: 'baujahr', von: bv, bis: bb };
  if (wfl !== null && ((wv !== null && wfl < wv) || (wb !== null && wfl > wb))) return { art: 'wfl', von: wv, bis: wb };
  return null;
}
function endeKlassen(liste, art) {
  const L = Array.isArray(liste) ? liste : [];
  const bis = L.map((k) => num(k && k.bis)), von = L.map((k) => num(k && k.von));
  return { art, von: von.some((x) => x === null) ? null : Math.min(...von), bis: bis.some((x) => x === null) ? null : Math.max(...bis) };
}
/* D9 · 30.11.2026 · Prüfbericht D8 Befund 1 (Option B, Entscheidung „so umsetzen, dass es richtig ist“): endet der
   Mietspiegel vor dem Objekt, gibt es KEINEN Wert, sondern den Weg dorthin. Wo die Quelle endet, endet die Rechnung
   (CLAUDE.md, naeherung.json geltung „nie neben freien Werten“). D8 rechnete dort die Näherung frei; gemessen sprang sie an
   der Grenze um −22 bis +66 % (Bremen 140 → 141 m²: 5,24 → 8,57). Option C (Anschluss an den letzten Tabellenwert,
   Bremen 160 m² ≈ 5,22) ist in Dateien/Konzepte/Fachfragen-DHH-2026-11-30.md beschrieben und nicht gebaut.
   Befund 7: unter dem Tabellenanfang sagt der Text „beginnt bei“, nicht „endet bei“. */
export function endeText(e, wfl) {
  if (!e) return null;
  const z = (x) => zahlText(x, x % 1 ? 1 : 0);
  const w = num(wfl);
  if (e.art === 'wfl') {
    const unten = w !== null && e.von !== null && e.von !== undefined && w < e.von;
    if (unten) return 'Mietspiegel beginnt bei ' + z(e.von) + ' m². Für kleinere Flächen gibt es dort keinen amtlichen Wert. Genauer wird es mit Vergleichswohnungen oder einem Gutachten.';
    if (e.bis !== null && e.bis !== undefined) return 'Mietspiegel endet bei ' + z(e.bis) + ' m². Für größere Flächen gibt es dort keinen amtlichen Wert. Genauer wird es mit Vergleichswohnungen oder einem Gutachten.';
    return 'Wohnfläche liegt außerhalb des Mietspiegels, dort gibt es keinen amtlichen Wert. Genauer wird es mit Vergleichswohnungen oder einem Gutachten.';
  }
  return 'Baujahr liegt außerhalb des Mietspiegels' + (e.von != null || e.bis != null ? ' (' + (e.von != null ? e.von : '…') + '–' + (e.bis != null ? e.bis : '…') + ')' : '') + ', dort gibt es keinen amtlichen Wert. Genauer wird es mit Vergleichswohnungen oder einem Gutachten.';
}

/** Bedingung eines Zu-/Abschlags { baujahr_von, baujahr_bis } */
function bedingungErfuellt(b, bj) {
  if (!b) return true;
  const bv = num(b.baujahr_von), bb = num(b.baujahr_bis);
  if ((bv !== null || bb !== null) && bj === null) return false;
  if (bv !== null && bj < bv) return false;
  if (bb !== null && bj > bb) return false;
  return true;
}

/* MT2 · Modernisierungs-Merkmale des Mietspiegels und die Punktschwelle (= MM6-Stufe „umfassend modernisiert“ der Näherung) */
export const MOD_VOLL_PUNKTE = 18;
const MOD_MERKMAL_RE = /modernis/i;
function merkmalAbgewaehlt(objekt, name) {
  const m = objekt && objekt.merkmale;
  if (!m || typeof m !== 'object') return false;
  const v = m[name];
  return v === false || v === 0 || v === 'nein' || v === 'false';
}
function merkmalWahr(objekt, name) {
  const m = objekt && objekt.merkmale;
  if (!m || typeof m !== 'object') return false;
  const v = m[name];
  return v === true || v === 1 || v === 'ja' || v === 'true';
}

/* ── Häuser (v5080, Marcel 26.11.2026: „auch für Häuser … und auch für Mehrfamilienhäuser") ──────────
   Ein Mietspiegel gilt für Wohnungen. Ob und wie er für ein vermietetes Haus gilt, sagt das Dokument selbst:
   Zuschlag (fest oder Spanne), gilt ohne Zuschlag, nur zur Orientierung, oberer Spannenwert, oder gar nicht.
   Datei-Feld `haus` (README „Häuser“):
     { regel: 'zuschlag' | 'gilt' | 'orientierung' | 'oberer_spannenwert' | 'ausgeschlossen',
       merkmal: '<Zuschlag-Merkmal der Datei>' | { efh, zfh, dhh, rh },   // nur bei 'zuschlag'
       fuer: ['efh','zfh','dhh','rh'],                                  // für welche Bauformen die Regel gilt (sonst alle)
       beleg, hinweis }
   Ein MFH ist kein Haus in diesem Sinn: es wird je Wohnung gerechnet (Größe der Wohnung), wie bisher. */
const HAUS_TYPEN = { efh: 'efh', einfamilienhaus: 'efh', zfh: 'zfh', zweifamilienhaus: 'zfh', dhh: 'dhh', doppelhaushaelfte: 'dhh',
  'doppelhaushälfte': 'dhh', rh: 'rh', reihenhaus: 'rh', reh: 'rh', rmh: 'rh', reihenendhaus: 'rh', reihenmittelhaus: 'rh' };
/** Objektart der App (EFH, ZFH, DHH, RH …) → 'efh' | 'zfh' | 'dhh' | 'rh' | null (Wohnung, MFH, Gewerbe) */
export function hausTyp(objektart) {
  const k = String(objektart == null ? '' : objektart).trim().toLowerCase().replace(/[\s_-]+/g, '');
  return HAUS_TYPEN[k] || null;
}
const HAUS_WORT = { efh: 'Einfamilienhaus', zfh: 'Zweifamilienhaus', dhh: 'Doppelhaushälfte', rh: 'Reihenhaus' };
/**
 * Hausregel der Datei für eine Objektart anwenden. Setzt bei 'zuschlag' das Merkmal in `merkmale` (nur wenn der Nutzer
 * selbst kein Hausmerkmal gewählt hat) und gibt { regel, hinweis } zurück, sonst null (kein Haus oder keine Angabe).
 */
/* R7 · 30.11.2026 (Dateien/Konzepte/Fachfragen-DHH-2026-11-30.md Nr. 1, Register-Prüfung D6): Maßstab für `haus.regel`:
   ausgeschlossen nur, wo der Wortlaut die ANWENDUNG ausschließt; fehlen nur die Erhebungsdaten („blieben unberücksichtigt“,
   „nicht erfasst“), ist es Orientierung (BGH VIII ZR 58/08). Ein Ausschluss nur für das Einfamilienhaus gilt über `gilt_fuer`
   nur für diese Bauformen; ein ZFH (Wohnungen) bekommt dann 'gilt'. Die App bekommt die wirksame Regel je Bauform, weil sie
   ohne Objektart fragt - vorher sah sie nur `haus_regel` und schloss den Mietspiegel z. B. in Löhne auch für ein ZFH aus. */
export function hausRegelnJeTyp(H) {
  if (!H || !H.regel) return null;
  const gilt = Array.isArray(H.gilt_fuer) ? H.gilt_fuer : H.fuer;
  const o = {};
  for (const ht of ['efh', 'zfh', 'dhh', 'rh']) o[ht] = Array.isArray(gilt) && gilt.length && gilt.indexOf(ht) < 0 ? 'gilt' : H.regel;
  return o;
}
export function hausAnwenden(werte, objektart, merkmale) {
  const ht = hausTyp(objektart);
  if (!ht || !werte) return null;
  const H = werte.haus;
  const wort = HAUS_WORT[ht];
  /* D8 · Befund 4: beim ZFH (zwei Wohnungen) ist ein stiller Mietspiegel im Regelfall einer, der Wohnungen in Zweifamilienhäusern
     enthält - kein Hauszuschlag (hausZuschlag), der Text sagt das */
  /* D9 · Prüfbericht D8 Befund 4: das ZFH bekommt bei „keine Angabe“ denselben Ansatz wie die anderen Häuser. Die eigenen
     ZFH-Werte der freien Mietspiegel (haus-zuschlag.json familien.zfh): 6 Familien, Median 7,35 %, 5 von 6 positiv
     (D10, Prüfbericht D9 Befund 8; hier stand „+8 %, 7 von 8“). Wegen n < 10 gilt „wie Einfamilienhaus“. Kein Ansatz bei 'gilt'. */
  /* ms-emden-aurich-1207 · eigene Tabelle für diese Bauform (haus_tabellen): sie gilt unmittelbar, kein Hauszuschlag */
  if (werte.haus_tabellen && werte.haus_tabellen[ht]) {
    const t = werte.haus_tabellen[ht];
    return { regel: 'gilt', hinweis: 'Der Mietspiegel hat eine eigene Tabelle' + (t.titel ? ' („' + t.titel + '“' + (t.seite ? ', S. ' + t.seite : '') + ')' : '') + ', gerechnet mit ihr' };
  }
  if (!H || !H.regel) return { regel: 'unbekannt', hinweis: 'Der Mietspiegel sagt nichts zu Häusern' };
  const gilt =Array.isArray(H.gilt_fuer) ? H.gilt_fuer : H.fuer;   /* v5080: gilt_fuer (Wortlaut bzw. Rechtslage), fuer = alter Name */
  if (Array.isArray(gilt) && gilt.length && gilt.indexOf(ht) < 0) {
    /* D7 · Rückfall: die Haus-Regel der Datei betrifft diese Bauform nicht, ihre Mieten stecken in den Daten (z. B. ZFH in
       Löhne, DHH in Trier). Dann gilt der Mietspiegel unmittelbar, ohne Hauszuschlag. */
    return { regel: 'gilt', hinweis: 'Der Mietspiegel erfasst auch ' + wort + '. Gerechnet wie eine Wohnung gleicher Größe' };
  }
  const zus = H.hinweis ? '. ' + H.hinweis : '';
  if (H.regel === 'ausgeschlossen') return { regel: 'ausgeschlossen', hinweis: 'Mietspiegel gilt nicht für Häuser, Näherung' };
  if (H.regel === 'orientierung') return { regel: 'orientierung', hinweis: 'Für ' + wort + ' gilt der Mietspiegel nur zur Orientierung' + zus };
  if (H.regel === 'oberer_spannenwert') return { regel: 'oberer_spannenwert', hinweis: 'Für ' + wort + ' gilt laut Mietspiegel der obere Spannenwert' + zus };
  if (H.regel === 'zuschlag') {
    const name = typeof H.merkmal === 'string' ? H.merkmal : (H.merkmal && (H.merkmal[ht] || H.merkmal.standard)) || null;
    if (!name) return { regel: 'gilt', hinweis: 'Der Mietspiegel erfasst auch ' + wort + ', ohne eigenen Zuschlag. Gerechnet wie eine Wohnung gleicher Größe' };
    const m = merkmale || {};
    const eigenes = Object.keys(m).some(k => /efh|zfh|familien|dhh|reihen|doppelh/i.test(k) && m[k] !== false && m[k] !== 'nein');
    if (!eigenes) m[name] = true;
    return { regel: 'zuschlag', merkmal: eigenes ? null : name, hinweis: 'Zuschlag für ' + wort + ' laut Mietspiegel' + zus };
  }
  return { regel: 'gilt', hinweis: 'Der Mietspiegel gilt auch für ' + wort + ', ohne eigenen Zuschlag' + zus };
}

/* ── D7 · 30.11.2026 · EINE Haus-Regel (Dateien/Register/Mietspiegel-Haus-Regel-Pruefung-2026-11-30.md, Maßstab D7) ──
   Wirkt der Mietspiegel für ein Haus nur zur Orientierung oder sagt er nichts zu Häusern, wird sein Wert mit dem
   abgeleiteten Hauszuschlag gerechnet (haus-zuschlag.json, tools/hauszuschlag-ableiten.mjs: Median der Mietspiegel mit
   eigenem Hausansatz, je Bauform). Grund: BGH VIII ZR 58/08, „die Miete für Einfamilienhäuser liegt im Regelfall über der
   Miete für Wohnungen in Mehrfamilienhäusern“. Eigene Haus-Regel des Mietspiegels (zuschlag, oberer_spannenwert, gilt):
   dessen Regel, kein zweiter Zuschlag. Ausgeschlossen: keine Mietspiegelwerte, die Näherung rechnet.
   D8 · 30.11.2026 · Hier stand „Zensus enthält vermietete Häuser, deshalb dort kein Zuschlag“. Das ist widerlegt (Prüfbericht
   D7 Befund 1): die Zensustabellen tragen keine Gebäudeart, die Näherung ist an Mietspiegel-WOHNUNGEN kalibriert und trifft
   deren Wert (Median −6 bis +2 %), liegt aber rund 10 % unter dem Hauswert der Mietspiegel mit eigenem Hausansatz. Für ein
   Haus als eine Wohnung bekommt die Näherung deshalb den gemessenen Hausansatz (hausAnsatzAufNaeherung, haus-zuschlag.json
   naeherung, tools/hausansatz-naeherung-messen.mjs). Dieselbe Stelle für Route, App, Haus-Check und Wertkern. */
let _hz = null;
export function hausZuschlagDaten() {
  if (_hz) return _hz;
  try { _hz = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'haus-zuschlag.json'), 'utf8')); }
  catch (e) { _hz = { bauform: {}, gilt_fuer_regeln: [] }; }
  return _hz;
}
/** Hauszuschlag für eine Haus-Regel und Objektart → { pct, n, text } | null */
export function hausZuschlag(regel, objektart) {
  const ht = hausTyp(objektart), D = hausZuschlagDaten();
  if (!ht || (D.gilt_fuer_regeln || []).indexOf(regel) < 0) return null;
  const b = D.bauform && D.bauform[ht];
  if (!b || !Number.isFinite(Number(b.pct))) return null;
  return { pct: Number(b.pct), n: b.n || null,
    text: 'Hauszuschlag ' + zahlText(Number(b.pct), Number(b.pct) % 1 ? 1 : 0) + ' % (DealPilot-Ableitung aus ' + (b.n || 'mehreren') + ' Mietspiegel-Familien mit eigenem Hausansatz'
      + (b.herkunft === 'wie_efh' ? ', Wert wie Einfamilienhaus' : '') + ')' };
}
/** Ergebnis von mietspiegelWerteFuer um die Haus-Regel ergänzen (oberer Spannenwert bzw. Hauszuschlag). Verändert r. */
export function hausWerteAnwenden(r, haus, objektart, n, wohnungen) {
  if (!r || !haus) return r;
  r.haus = haus.regel;
  const hin = [haus.hinweis];
  if (haus.regel === 'oberer_spannenwert' && r.oben > 0) r.mittel = r.oben;
  /* D10 · Prüfbericht D9 Befund 8: ein Haus mit 3 Wohnungen ist kein Ein- oder Zweifamilienhaus (§ 181 Abs. 2 BewG: bis zu
     zwei Wohnungen). Mietspiegel erfassen Wohnungen in Häusern ab drei Wohnungen als Mehrfamilienhaus, z. B. Warendorf S. 5
     Nr. 2.1 „Wohnungen in Zwei-, Drei- und Mehrfamilienhäusern“, Lingen S. 5 und Wolfsburg S. 7 (nur MFH ab 3 Wohnungen).
     Dann kein Hauszuschlag. */
  const z = (Number(wohnungen) >= 3) ? null : hausZuschlag(haus.regel, objektart);
  if (z && r.mittel > 0) {
    const f = 1 + z.pct / 100, nn = n != null ? n : 2;
    for (const k of ['unten', 'mittel', 'oben']) if (r[k] > 0) r[k] = runden(r[k] * f, nn);
    r.haus_zuschlag_pct = z.pct;
    hin.push(z.text);
    if (r.rechnung) r.rechnung = r.rechnung + ' · ' + z.text;
  }
  r.haus_regel_enthalten = true;
  r.hinweise = hin.concat(r.hinweise || []);
  return r;
}

/* D8 · 30.11.2026 · Hausansatz der DealPilot-Näherung (Prüfbericht D7 Befund 1): die Näherung ist an Mietspiegel-WOHNUNGEN
   kalibriert und liegt rund 10 % unter dem Hauswert. Gilt bei Ausschluss des Mietspiegels und ohne Mietspiegel.
   D9 · 30.11.2026 (Prüfbericht D8 Befunde 3, 4, 8):
   - EINE Zahl für den Hauseffekt: derselbe Wert wie der Hauszuschlag auf den Mietspiegel (haus-zuschlag.json bauform, nur
     freie Mietspiegel). Die eigene Messung gegen die Näherung (Block `naeherung`, 11,4 %) zerlegt sich in diesen Hauseffekt
     plus die Ortsabweichung einer Teilmenge und wird nur noch zur Information geführt.
   - ZFH und Häuser mit zwei Wohnungen: je Wohnung derselbe Ansatz (Wert zfh, „wie Einfamilienhaus“ bis 10 eigene Familien).
   - Fläche: gemessen an der Normwohnung; ab 180 m² ist der Abstand gemessen größer, aber zu dünn belegt, angesetzt ist
     derselbe Wert (der Text sagt das). Am Ende einer Mietspiegel-Tabelle rechnet die Näherung nicht mehr (Option B). */
export function hausAnsatzNaeherung(objektart, alsEineWohnung, wfl, wohnungen) {
  const ht = hausTyp(objektart);
  if (!ht) return null;
  if (Number(wohnungen) >= 3) return null;   /* D10 · Befund 8: drei Wohnungen = Mehrfamilienhaus, kein Hausansatz */
  const key = (ht === 'zfh' || alsEineWohnung === false) ? 'zfh' : ht;
  const D = hausZuschlagDaten(), a = D.bauform ? D.bauform[key] : null;
  if (!a || !Number.isFinite(Number(a.pct)) || !(Number(a.pct) > 0)) return null;
  const pct = Number(a.pct), gross = num(wfl) !== null && num(wfl) >= 180;
  return { pct, n: a.n || null,
    text: 'Hausansatz ' + zahlText(pct, pct % 1 ? 1 : 0) + ' % (DealPilot-Ableitung aus ' + (a.n || 'mehreren') + ' Mietspiegel-Familien mit eigenem Hausansatz'
      + (a.herkunft === 'wie_efh' ? ', Wert wie Einfamilienhaus' : '') + ')'
      + (gross ? '. Ab 180 m² ist der Abstand gemessen größer, aber zu dünn belegt, angesetzt ist derselbe Wert' : '') };
}
/** D8 · Näherung (Ergebnis von naeherungFuer) um den Hausansatz ergänzen. Verändert n. */
export function hausAnsatzAufNaeherung(n, objektart, alsEineWohnung, wfl, wohnungen) {
  if (!n || !(n.qm > 0)) return n;
  const a = hausAnsatzNaeherung(objektart, alsEineWohnung, wfl, wohnungen);
  if (!a) return n;
  const f = 1 + a.pct / 100;
  for (const k of ['qm', 'oben', 'unten']) if (n[k] > 0) n[k] = runden(n[k] * f, 2);
  n.haus_zuschlag_pct = a.pct;
  n.hausansatz = a;
  n.rechnung = (n.rechnung ? n.rechnung + ' · ' : '') + a.text + ' = ' + zahlText(n.qm, 2) + ' €/m²';
  n.hinweise = [a.text].concat(n.hinweise || []);
  return n;
}

/** Spanne auf einen (gerundeten) Mittelwert: { unten_pct, oben_pct } | { unten_abs, oben_abs } | { baujahr_klassen: [...] } */
function spanneAnwenden(sp, mittel, bj, n, hinweise, objekt) {
  let s = sp;
  if (sp && Array.isArray(sp.baujahr_klassen)) {
    /* v3261 · eine Klasse darf an ein Merkmal gebunden sein ({ …, merkmal: 'denkmalschutz' }, Wolfsburg): sie zählt nur,
       wenn objekt.merkmale[merkmal] wahr ist; sonst die nächste passende Klasse (Reihenfolge der Liste) */
    const liste = sp.baujahr_klassen.map(k => (k && k.merkmal && !merkmalWahr(objekt, k.merkmal)) ? null : k);
    const i = klasseFinden(liste, bj);
    if (i < 0) { hinweise.push('keine Spanne für Baujahr ' + bj + ' im Mietspiegel'); return { unten: null, oben: null, text: '' }; }
    s = sp.baujahr_klassen[i];
  }
  /* M5 01.12.2026 · Spanne je Lage (München Tabelle 4: zentrale Wohnlagen breiter). sp.lage = { schluessel: { unten_abs, oben_abs } };
     greift, wenn objekt.lage (bzw. ein Alias aus sp.lage_aliase) einen Schlüssel trifft, sonst die Grundspanne des Blocks */
  if (s && sp && sp.lage && typeof sp.lage === 'object' && objekt && objekt.lage) {
    const a = norm(objekt.lage);
    for (const k of Object.keys(sp.lage)) {
      const namen = [k].concat((sp.lage_aliase && sp.lage_aliase[k]) || []).map(norm);
      if (namen.includes(a)) { s = Object.assign({}, sp.lage[k]); break; }
    }
  }
  if (!s) return { unten: null, oben: null, text: '' };
  const up = num(s.unten_pct), op = num(s.oben_pct), ua = num(s.unten_abs), oa = num(s.oben_abs);
  if (up !== null || op !== null) {
    return { unten: up !== null ? runden(mittel * (1 + up / 100), n) : null, oben: op !== null ? runden(mittel * (1 + op / 100), n) : null,
      text: 'Spanne ' + zahlText(up, 0) + ' % / +' + zahlText(op, 0) + ' %' };
  }
  if (ua !== null || oa !== null) {
    return { unten: ua !== null ? runden(mittel + ua, n) : null, oben: oa !== null ? runden(mittel + oa, n) : null,
      text: 'Spanne ' + eur(ua) + ' / +' + eur(oa) + ' €/m²' };
  }
  return { unten: null, oben: null, text: '' };
}

/* ms-emden-aurich-1207 · Stützpunkt-Achse (von = bis = Punkt): die beiden Nachbarpunkte um x → { a, b, t } | null.
   Tragen die Nachbarn verschiedene `abschnitt` (zwei Tabellen des Dokuments, z. B. Emden „Baujahre vor 1950“ bis 1940 und
   die Haupttabelle ab 1955), wird nicht über die Lücke interpoliert → { luecke: true, a, b }. */
function stuetzSuchen(liste, x) {
  let a = -1, b = -1;
  liste.forEach((k, j) => {
    const p = num(k && k.von);
    if (p === null || p !== num(k.bis)) return;
    if (p < x && (a < 0 || p > num(liste[a].von))) a = j;
    if (p > x && (b < 0 || p < num(liste[b].von))) b = j;
  });
  if (a < 0 || b < 0) return null;
  if ((liste[a].abschnitt || null) !== (liste[b].abschnitt || null)) return { luecke: true, a, b };
  const pa = num(liste[a].von), pb = num(liste[b].von);
  return { a, b, t: (x - pa) / (pb - pa) };
}
const AUSWAHL_ACHSEN = { lage: 'Lage', ausstattung: 'Ausstattung', vermieter: 'Vermieter' };   /* vermieter: ms-emden-aurich-1207 */

/* ── Tabelle ───────────────────────────────────────────────────────────── */
function tabelleRechnen(w, objekt, bj, wfl, n, hinweise) {
  const T = w.tabelle || {}, A = T.achsen || {};
  const wr = num(T.wfl_runden);
  const wflT = wfl !== null && wr !== null ? runden(wfl, wr) : wfl;
  const g = geltungPruefen(T.geltung, bj, wflT);
  if (g) return leer(hinweise.concat(g), { ende: endeGeltung(T.geltung, bj, wflT) });   /* D8 */

  const wahl = {}; const teile = [];
  /* ms-emden-aurich-1207 · Marcel 07.12.2026: Emden und Aurich führen Baujahr UND Wohnfläche als Stützpunkte (1955, 1965 …;
     40, 60 … m²), ohne Klassengrenzen und ohne Interpolationsregel im Dokument. T.bj_stuetzpunkte = true: dieselbe Regel wie
     wfl_stuetzpunkte auf der Baujahrsachse (zwischen zwei Stützpunkten linear, auf dem Stützpunkt exakt, außerhalb kein
     Wert). Liegen beide Achsen zwischen Stützpunkten, bilinear aus vier Feldern; fehlt eines, kein Wert. */
  let stuetzBj = null;
  if (Array.isArray(A.baujahr) && A.baujahr.length) {
    if (bj === null) return leer(hinweise.concat('Baujahr fehlt, der Mietspiegel ordnet nach Baualtersklassen'));
    let i = klasseFinden(A.baujahr, bj);
    if (i < 0 && T.bj_stuetzpunkte === true) {
      const s = stuetzSuchen(A.baujahr, bj);
      if (s && s.luecke) return leer(hinweise.concat('Baujahr ' + bj + ' liegt zwischen zwei Tabellen des Mietspiegels (' + klasseText(A.baujahr[s.a]) + ' und ' + klasseText(A.baujahr[s.b]) + '), dazwischen nennt er keinen Wert'));
      if (s) { stuetzBj = s; i = s.a; }
    }
    if (i < 0) return leer(hinweise.concat('Baujahr ' + bj + ' liegt außerhalb der Baualtersklassen des Mietspiegels, dort endet die Rechnung'), { ende: endeKlassen(A.baujahr, 'baujahr') });   /* D8 */
    wahl.baujahr = i;
    teile.push(stuetzBj ? 'Baujahr ' + bj + ' zwischen ' + klasseText(A.baujahr[stuetzBj.a]) + ' und ' + klasseText(A.baujahr[stuetzBj.b]) : 'Baujahr ' + klasseText(A.baujahr[i]));
  }
  let stuetz = null;   /* ms-standard-1207 · { a, b, t }: Wohnfläche zwischen zwei Stützpunkten */
  if (Array.isArray(A.wfl) && A.wfl.length) {
    if (wflT === null) return leer(hinweise.concat('Wohnfläche fehlt, der Mietspiegel ordnet nach Wohnungsgröße'));
    let i = klasseFinden(A.wfl, wflT);
    /* ms-standard-1207 · 07.12.2026 (Mechernich: „um 40 / um 60 / um 80 / um 100 m²“): T.wfl_stuetzpunkte = true heißt, die
       Flächenachse sind Stützpunkte (von = bis = Punkt), keine Klassen. Zwischen zwei Stützpunkten linear interpoliert,
       außerhalb nie extrapoliert (kein Wert, Weg zum Tabellenende wie sonst). */
    if (i < 0 && T.wfl_stuetzpunkte === true) {
      const s = stuetzSuchen(A.wfl, wflT);
      if (s && !s.luecke) { stuetz = s; i = s.a; }
    }
    if (i < 0) return leer(hinweise.concat('Wohnfläche ' + zahlText(wfl, wfl % 1 ? 1 : 0) + ' m² liegt außerhalb der Größenklassen des Mietspiegels, dort endet die Rechnung'), { ende: endeKlassen(A.wfl, 'wfl') });   /* D8 */
    wahl.wfl = i;
    if (stuetz) teile.push(zahlText(wflT, wflT % 1 ? 1 : 0) + ' m² zwischen ' + klasseText(A.wfl[stuetz.a]) + ' und ' + klasseText(A.wfl[stuetz.b]));
    else teile.push(klasseText(A.wfl[i]) + (/m²/.test(klasseText(A.wfl[i])) ? '' : ' m²'));
  }
  for (const ax of Object.keys(AUSWAHL_ACHSEN)) {
    if (!Array.isArray(A[ax]) || !A[ax].length) continue;
    const name = AUSWAHL_ACHSEN[ax];
    const r = auswahlFinden(A[ax], objekt[ax]);
    if (!r) return leer(hinweise.concat(name + ' nicht angegeben, der Mietspiegel unterscheidet sie, ohne Angabe kein Wert'));
    if (r.unbekannt) return leer(hinweise.concat(name + ' „' + objekt[ax] + '“ kennt der Mietspiegel nicht (' + A[ax].map(e => e.label || e.schluessel).join(', ') + ')'));
    if (r.angenommen) hinweise.push(name + ' nicht angegeben, ' + (r.eintrag.label || r.eintrag.schluessel) + ' angenommen');
    wahl[ax] = r; teile.push(r.eintrag.label || r.eintrag.schluessel);
  }

  const passt = (z) => {
    if (wahl.baujahr !== undefined && z.baujahr !== undefined && z.baujahr !== null && num(z.baujahr) !== wahl.baujahr) return false;
    if (wahl.wfl !== undefined && z.wfl !== undefined && z.wfl !== null && num(z.wfl) !== wahl.wfl) return false;
    for (const ax of Object.keys(AUSWAHL_ACHSEN)) {
      if (!wahl[ax] || z[ax] === undefined || z[ax] === null) continue;
      if (typeof z[ax] === 'number' ? z[ax] !== wahl[ax].index : norm(z[ax]) !== norm(wahl[ax].eintrag.schluessel)) return false;
    }
    return true;
  };
  let zelle = (T.zellen || []).find(passt);
  const zelleText = teile.join(' · ');
  if (zelle && (stuetz || stuetzBj)) {
    /* ms-standard-1207 · zweiter Stützpunkt: alle beteiligten Felder müssen belegt sein, sonst kein Wert.
       ms-emden-aurich-1207 · beide Achsen zwischen Stützpunkten: vier Felder, Gewicht (1 − t) bzw. t je Achse (bilinear). */
    const bjs = stuetzBj ? [[stuetzBj.a, 1 - stuetzBj.t], [stuetzBj.b, stuetzBj.t]] : [[wahl.baujahr, 1]];
    const wfs = stuetz ? [[stuetz.a, 1 - stuetz.t], [stuetz.b, stuetz.t]] : [[wahl.wfl, 1]];
    const bj0 = wahl.baujahr, wf0 = wahl.wfl, ecken = [];
    for (const [ib, gb] of bjs) for (const [iw, gw] of wfs) {
      wahl.baujahr = ib; wahl.wfl = iw;
      ecken.push({ z: (T.zellen || []).find(passt), g: gb * gw });
    }
    wahl.baujahr = bj0; wahl.wfl = wf0;
    if (ecken.some(e => !e.z)) zelle = null;
    else {
      const ip = (k) => ecken.some(e => num(e.z[k]) === null) ? null : ecken.reduce((s, e) => s + num(e.z[k]) * e.g, 0);
      const txt = (z) => [z.unten, z.mittel, z.oben].filter(v => v != null).map(v => eur(num(v))).join(' / ');
      zelle = { unten: ip('unten'), mittel: ip('mittel'), oben: ip('oben'), seite: ecken.map(e => e.z.seite).find(Boolean) || null,
        stuetz_text: ecken.length === 2
          ? ecken.map(e => txt(e.z)).join(' und ') + ' €/m², linear interpoliert'
          : ecken.map(e => txt(e.z)).join(', ') + ' €/m², zwischen Baujahr und Wohnfläche linear interpoliert' };
    }
  }
  if (!zelle) return leer(hinweise.concat('Tabellenfeld ' + zelleText + ' ist im Mietspiegel leer (zu wenige Fälle), kein Wert'), { zelle: zelleText });

  /* Zu-/Abschläge */
  let pct = 0, eurSumme = 0; const zs = []; let modAusPunkten = null;   /* MT2 */
  const bausteine = [];   /* v7220 */
  const lageAngabe = norm(objekt.lage);
  let lageZuschlagDa = false;
  let lageSpanne = null;   /* ms-norddeich-1207 · { z, wert, u, o }: eigene Spanne des gewählten Gebiets-Zuschlags */
  /* ms-standard-1207 · 07.12.2026: Gebiets-Zuschläge (lage:<schluessel>, Punkte-Mietspiegel nach Stein) dürfen EINEN
     Standard tragen (standard: true, Beleg im Raster unter standard_wahl). Ohne Lage-Angabe gilt dann dieser Zuschlag
     statt 0 Punkten (0 Punkte = meist die schwächste Zone). Ohne standard bleibt es beim alten Verhalten. */
  const lageStandardZ = lageAngabe ? null : ((T.zuschlaege || []).find(z => z && z.standard === true && /^lage:/.test(z.merkmal || '')) || null);
  for (const z of (T.zuschlaege || [])) {
    if (!bedingungErfuellt(z.bedingung, bj)) continue;
    /* ms-emden-aurich-1207 · bedingung.vermieter: der Zuschlag gehört zur Tabelle einer Vermietergruppe (Emden S. 6 / S. 7) */
    if (z.bedingung && z.bedingung.vermieter && (!wahl.vermieter || norm(z.bedingung.vermieter) !== norm(wahl.vermieter.eintrag.schluessel))) continue;
    let wert = null;
    if (Array.isArray(z.wfl_klassen)) {
      const i = klasseFinden(z.wfl_klassen, wflT);
      if (i < 0) continue;
      wert = num(z.wfl_klassen[i].wert);
    } else if (/^lage:/.test(z.merkmal || '')) {
      if (z.kein_wert !== true) lageZuschlagDa = true;
      const k = norm(z.merkmal.slice(5));
      const namen = [k].concat(Array.isArray(z.aliase) ? z.aliase.map(norm) : []);
      if (lageStandardZ) { if (z !== lageStandardZ) continue; }
      else if (!lageAngabe || !namen.includes(lageAngabe)) continue;
      /* ms-norddeich-1207 · Marcel 07.12.2026 (Norden S. 8): ein Gebiet, für das der Mietspiegel ausdrücklich KEINE Aussage
         trifft (Norddeich, freistehende Einfamilienhäuser), liefert gewählt keinen Wert, nie den Tabellenwert der Kernstadt.
         Ohne Wahl zählt der Eintrag nicht (kein Lage-Hinweis). */
      if (z.kein_wert === true) return leer(hinweise.concat(z.grund || ((z.label || z.merkmal.slice(5)) + ': dafür nennt der Mietspiegel keinen Wert')), { zelle: zelleText });
      wert = num(z.wert);
      /* ms-norddeich-1207 · eigene 2/3-Spanne des Gebiets, bezogen auf den Tabellenwert (Norden S. 8: Norddeich Wohnungen
         Median +13 %, 2/3-Spanne -4 % bis +38 %): spanne_pct { unten, oben } in % auf den Mittelwert der Tabelle, statt
         die Spanne der Tabelle mitzuschieben */
      if (z.spanne_pct && typeof z.spanne_pct === 'object' && num(z.spanne_pct.unten) !== null && num(z.spanne_pct.oben) !== null)
        lageSpanne = { z, wert: wert || 0, u: num(z.spanne_pct.unten), o: num(z.spanne_pct.oben) };
    } else if (/^vermieter:/.test(z.merkmal || '')) {
      /* ms-emden-aurich-1207 · Zuschlag je Vermietergruppe (Emden: „Zuschlag für private Vermieter + 6 %“ / „+ 8 %“) greift
         bei der gewählten Vermieter-Achse (Angabe oder Standard) */
      if (!wahl.vermieter || norm(z.merkmal.slice(10)) !== norm(wahl.vermieter.eintrag.schluessel)) continue;
      wert = num(z.wert);
    } else if (z.immer === true) {
      /* ms-emden-aurich-1207 · Zuschlag, der für die ganze (Haus-)Tabelle gilt (Emden: freistehendes Einfamilienhaus + 8 % auf
         die Tabelle der Reihenhäuser und Doppelhaushälften) */
      wert = num(z.wert);
    } else {
      /* MT2 · 01.12.2026: dieselbe Regel wie in der Näherung. Ein Modernisierungs-Merkmal des Mietspiegels (energetische
         Vollmodernisierung o. ä.) gilt ab MOD_VOLL_PUNKTE Punkten nach Anlage 2 auch ohne Haken, außer es ist ausdrücklich
         abgewählt (merkmale[x] = false / 'nein'). Bis hier hob die Modernisierung nur in Gemeinden OHNE Mietspiegel. */
      const ausPunkten = !merkmalWahr(objekt, z.merkmal) && MOD_MERKMAL_RE.test(String(z.merkmal || ''))
        && num(objekt.mod_punkte) >= MOD_VOLL_PUNKTE && !merkmalAbgewaehlt(objekt, z.merkmal);
      if (!merkmalWahr(objekt, z.merkmal) && !ausPunkten) continue;
      wert = num(z.wert);
      if (ausPunkten && wert) modAusPunkten = { merkmal: z.merkmal, punkte: num(objekt.mod_punkte) };
    }
    if (wert === null || wert === 0) continue;
    if (z.art === 'pct') pct += wert; else eurSumme += wert;
    bausteine.push({ label: String(z.label || z.merkmal), art: z.art === 'pct' ? 'pct' : 'eur', wert });   /* v7220 · Aufbau für die Treppe im Connector, dieselben Werte wie zs */
    zs.push((z.label || z.merkmal) + (modAusPunkten && modAusPunkten.merkmal === z.merkmal ? ' (aus ' + String(modAusPunkten.punkte).replace('.', ',') + ' Modernisierungspunkten nach Anlage 2)' : '') + ' ' + (wert > 0 ? '+' : '') + (z.art === 'pct' ? zahlText(wert, 1) + ' %' : eur(wert) + ' €'));
  }
  if (lageStandardZ) hinweise.push('Lage nicht angegeben, ' + (lageStandardZ.label || lageStandardZ.merkmal.slice(5)) + ' angenommen');
  else if (lageZuschlagDa && !lageAngabe) hinweise.push('Lage (Ortsteil/Gebiet) nicht angegeben, ohne Lagezu- oder -abschlag gerechnet');
  const f = (v) => v === null || v === undefined ? null : runden(num(v) * (1 + pct / 100) + eurSumme, n);
  let unten, mittel, oben, spText = '';
  if (T.spanne) {
    mittel = f(zelle.mittel);
    if (mittel === null) return leer(hinweise.concat('Tabellenfeld ohne Mittelwert'), { zelle: zelleText });
    const sp = spanneAnwenden(T.spanne, mittel, bj, n, hinweise, objekt);
    unten = sp.unten; oben = sp.oben; spText = sp.text;
  } else {
    unten = f(zelle.unten); mittel = f(zelle.mittel); oben = f(zelle.oben);
  }
  if (lageSpanne && num(zelle.mittel) !== null) {
    /* ms-norddeich-1207 · Spanne des Gebiets auf den Tabellenwert (übrige Prozent-Zuschläge bleiben, der Gebietswert wird
       durch die Spanne ersetzt) */
    const basisPct = pct - lageSpanne.wert;
    unten = runden(num(zelle.mittel) * (1 + (basisPct + lageSpanne.u) / 100) + eurSumme, n);
    oben = runden(num(zelle.mittel) * (1 + (basisPct + lageSpanne.o) / 100) + eurSumme, n);
    spText = 'Spanne ' + (lageSpanne.z.label || lageSpanne.z.merkmal.slice(5)) + ' ' + (lageSpanne.u > 0 ? '+' : '') + zahlText(lageSpanne.u, 0) + ' % / ' + (lageSpanne.o > 0 ? '+' : '') + zahlText(lageSpanne.o, 0) + ' % auf den Tabellenwert';
  }
  const rechnung = 'Tabellenfeld ' + zelleText + ': ' + (zelle.stuetz_text || ([zelle.unten, zelle.mittel, zelle.oben].filter(v => v != null).map(v => eur(num(v))).join(' / ') + ' €/m²'))
    + (zs.length ? ' · Zu-/Abschläge: ' + zs.join(', ') : '') + (spText ? ' · ' + spText : '');
  return { unten, mittel, oben, zelle: zelleText, rechnung, hinweise, seite: zelle.seite || null, mod_aus_punkten: modAusPunkten,   /* MT2 */
    /* v7220 · Aufbau: Tabellenfeld vor Zu-/Abschlägen und die Zu-/Abschläge einzeln (nur Ausgabe, keine neue Rechnung) */
    feld_basis: { unten: num(zelle.unten), mittel: num(zelle.mittel), oben: num(zelle.oben) }, bausteine };
}

/* ── Regression ────────────────────────────────────────────────────────── */
function regressionRechnen(w, objekt, bj, wfl, n, hinweise) {
  const R = w.regression || {};
  const wr = num(R.wfl_runden);
  const wflR = wfl !== null && wr !== null ? runden(wfl, wr) : wfl;
  const g = geltungPruefen(R.geltung, bj, wflR);
  if (g) return leer(hinweise.concat(g), { ende: endeGeltung(R.geltung, bj, wflR) });   /* D8 */

  /* Basis */
  let basis = null, basisText = '';
  const B = R.basis || null;
  const ersatz = B && Array.isArray(B.ersatz) ? B.ersatz.find(e => merkmalWahr(objekt, e.merkmal)) : null;
  if (ersatz) { basis = num(ersatz.eur_qm); basisText = 'Basis ' + eur(basis) + ' €/m² (' + (ersatz.label || ersatz.merkmal) + ')'; }
  else if (num(R.basis_eur_qm) !== null) { basis = num(R.basis_eur_qm); basisText = 'Basis ' + eur(basis) + ' €/m²'; }
  else if (B && Array.isArray(B.werte)) {
    if (wflR === null) return leer(hinweise.concat('Wohnfläche fehlt, die Basismiete hängt von der Wohnfläche ab'));
    const i = klasseFinden(B.werte, wflR);
    const ip = i < 0 ? basisInterpoliert(B.werte, wflR) : null;   /* v5790 */
    if (ip) { basis = runden(ip.eur_qm, 2); basisText = 'Basis ' + eur(basis) + ' €/m² (' + zahlText(wflR, 1) + ' m², linear zwischen ' + ip.unten + ' und ' + ip.oben + ' m²)'; }
    else if (i < 0) return leer(hinweise.concat('Wohnfläche ' + zahlText(wfl, wfl % 1 ? 1 : 0) + ' m² liegt außerhalb der Basistabelle, dort endet die Rechnung'), { ende: endeKlassen(B.werte, 'wfl') });   /* D8 */
    if (!ip) { basis = num(B.werte[i].eur_qm); basisText = 'Basis ' + eur(basis) + ' €/m² (' + zahlText(wflR, wflR % 1 ? 1 : 0) + ' m²)'; }
  }
  if (basis === null) return leer(hinweise.concat('Mietspiegel ohne Basismiete, nicht rechenbar'));

  let pct = 0, eurSumme = 0, prod = 1; const teile = [], jeRubrik = {};
  /* v3261 · Faktoren mit eigenen Konfidenzgrenzen (Ibbenbüren: UK 1,05 [1,02 – 1,07]): Wert als Zahl ODER { wert, unten, oben }.
     Die Grenzen wirken nur mit spanne.typ 'faktor_grenzen' (untere Spanne = Basis × Π unten, obere = Basis × Π oben). */
  const jeRubrikU = {}, jeRubrikO = {};
  const drei = (v) => (v && typeof v === 'object')
    ? { w: num(v.wert), u: num(v.unten) !== null ? num(v.unten) : num(v.wert), o: num(v.oben) !== null ? num(v.oben) : num(v.wert) }
    : { w: num(v), u: num(v), o: num(v) };
  const rf = num(R.rundung_faktor);
  for (const f of (R.faktoren || [])) {
    if (!bedingungErfuellt(f.bedingung, bj)) continue;
    let wert = null, wu = null, wo = null, was = f.label || f.merkmal;
    if (f.typ === 'baujahr_klasse' || f.typ === 'wfl_kurve') {
      const x = f.typ === 'baujahr_klasse' ? bj : wflR;
      if (x === null) return leer(hinweise.concat((f.typ === 'baujahr_klasse' ? 'Baujahr' : 'Wohnfläche') + ' fehlt, der Mietspiegel braucht es für „' + was + '“'));
      const i = klasseFinden(f.werte, x);
      if (i < 0) return leer(hinweise.concat((f.typ === 'baujahr_klasse' ? 'Baujahr ' + x : 'Wohnfläche ' + x + ' m²') + ' liegt außerhalb der Klassen für „' + was + '“, dort endet die Rechnung'), { ende: endeKlassen(f.werte, f.typ === 'baujahr_klasse' ? 'baujahr' : 'wfl') });   /* D8 */
      { const d = drei(f.werte[i]); wert = d.w; wu = d.u; wo = d.o; } was = was + ' ' + klasseText(f.werte[i]);
    } else if (f.typ === 'lage' || f.typ === 'auswahl') {
      const angabe = f.typ === 'lage' ? objekt.lage : (objekt.merkmale && objekt.merkmale[f.merkmal]);
      const W = f.werte || {};
      const schl = Object.keys(W);
      let k = null;
      if (angabe !== undefined && angabe !== null && angabe !== '' && angabe !== true) {
        const a = norm(angabe);
        k = schl.find(s => norm(s) === a) || null;
        if (!k && f.aliase) for (const s of schl) if ((f.aliase[s] || []).map(norm).includes(a)) { k = s; break; }
        if (!k) return leer(hinweise.concat((f.typ === 'lage' ? 'Lage' : was) + ' „' + angabe + '“ kennt der Mietspiegel nicht (' + schl.join(', ') + ')'));
      } else if (f.standard !== undefined && f.standard !== null) {
        k = f.standard;
        if (f.typ === 'lage') hinweise.push('Lage nicht angegeben, ' + (f.standard_label || k) + ' angenommen');
      } else if (f.typ === 'lage') {
        return leer(hinweise.concat('Lage nicht angegeben, der Mietspiegel unterscheidet sie, ohne Angabe kein Wert'));
      } else continue;
      { const d = drei(W[k]); wert = d.w; wu = d.u; wo = d.o; } was = was + ' ' + k;
    } else if (f.typ === 'flag') {
      if (!merkmalWahr(objekt, f.merkmal)) continue;
      { const d = drei(f.werte); wert = d.w; wu = d.u; wo = d.o; }
    } else if (f.typ === 'eingabe') {
      /* v3261 · Betrag, den der Nutzer selbst aus einem Verzeichnis des Mietspiegels abliest (Rostock: Wohnlage je
         Adresse in €/m²). merkmal 'lage' liest objekt.lage, sonst objekt.merkmale[merkmal]; Zahl mit Komma oder Punkt.
         Außerhalb von von/bis (Spannweite des Verzeichnisses) kein Wert; fehlt die Angabe und ist pflicht gesetzt, auch nicht. */
      const roh = f.merkmal === 'lage' ? objekt.lage : (objekt.merkmale && objekt.merkmale[f.merkmal]);
      const v = (roh === true || roh === false) ? null : num(roh);
      if (v === null) {
        if (f.pflicht) return leer(hinweise.concat((f.label || f.merkmal) + ' nicht angegeben, ' + (f.hinweis_fehlt || 'der Mietspiegel braucht den Betrag, ohne Angabe kein Wert')));
        continue;
      }
      const ev = num(f.von), eb = num(f.bis);
      if ((ev !== null && v < ev) || (eb !== null && v > eb))
        return leer(hinweise.concat((f.label || f.merkmal) + ' ' + zahlText(v, 2) + ' liegt außerhalb des Verzeichnisses (' + zahlText(ev, 2) + ' bis ' + zahlText(eb, 2) + ')'));
      wert = v;
    } else continue;
    if (wert === null) continue;
    if (f.art === 'faktor') {
      const rb = f.rubrik || f.merkmal; jeRubrik[rb] = (jeRubrik[rb] || 1) * wert;
      jeRubrikU[rb] = (jeRubrikU[rb] || 1) * (wu !== null ? wu : wert); jeRubrikO[rb] = (jeRubrikO[rb] || 1) * (wo !== null ? wo : wert);
      if (wert !== 1) teile.push(was + ' × ' + zahlText(wert, 3));
    }
    else if (f.art === 'pct') { pct += wert; if (wert) teile.push(was + ' ' + (wert > 0 ? '+' : '') + zahlText(wert, 1) + ' %'); }
    else { eurSumme += wert; if (wert) teile.push(was + ' ' + (wert > 0 ? '+' : '') + eur(wert) + ' €'); }
  }
  /* Zwischenergebnis je Rubrik und Gesamtfaktor auf rundung_faktor Stellen (Leipzig: drei, S. 7 Fn. 9) */
  for (const rb of Object.keys(jeRubrik)) prod *= rf !== null ? runden(jeRubrik[rb], rf) : jeRubrik[rb];
  if (rf !== null) prod = runden(prod, rf);
  /* summe und produkt: Basis × Gesamtfaktor × (1 + Σ pct/100) + Σ €/m² — Faktoren (art faktor) multiplizieren, Prozente addieren */
  const mittelRoh = basis * prod * (1 + pct / 100) + eurSumme;
  const mittel = runden(mittelRoh, n);
  let sp;
  if (R.spanne && R.spanne.typ === 'faktor_grenzen') {
    /* v3261 · Spanne aus den Konfidenzgrenzen der Faktoren, je Grenze eigenes Produkt (gleiche Rundung wie der Mittelwert) */
    const grenze = (je) => { let p = 1; for (const rb of Object.keys(je)) p *= rf !== null ? runden(je[rb], rf) : je[rb]; if (rf !== null) p = runden(p, rf); return runden(basis * p * (1 + pct / 100) + eurSumme, n); };
    sp = { unten: grenze(jeRubrikU), oben: grenze(jeRubrikO), text: 'Spanne aus den Konfidenzgrenzen der Faktoren' };
  } else sp = spanneAnwenden(R.spanne, mittel, bj, n, hinweise, objekt);
  const rechnung = basisText + (teile.length ? ' · ' + teile.join(', ') : '')
    + (prod !== 1 ? ' · Gesamtfaktor ' + zahlText(prod, 3) : '') + ' → Mittelwert ' + eur(mittel) + ' €/m²' + (sp.text ? ' · ' + sp.text : '');
  return { unten: sp.unten, mittel, oben: sp.oben, zelle: null, rechnung, hinweise };
}

/* ── Formel (M5, 01.12.2026) ───────────────────────────────────────────────
   Lineare Mietfunktion mit stetigen Größen, wie sie manche qualifizierten Mietspiegel als Formel veröffentlichen
   (Rheine: Konstante + Koeffizient × Baujahr, Wohnfläche, Lagewert, Ausstattungs- und Modernisierungspunkte, danach
   × Gebäudefaktor × Baujahreszuschlag × Indexfaktor). Aufbau unter w.formel:
     zweige:   [{ bedingung, konstante, terme: [{ groesse, koeff }], beleg }]  – erster Zweig mit passender Bedingung
     groessen: { name: { merkmal, standard | standard_baujahr: [{ von, bis, wert }], schalter?, von?, bis?, label, beleg } }
               baujahr und wfl sind eingebaut; ein Schalter (true/false) zählt 1/0
     faktoren: [{ merkmal?, wert, bedingung?, ausser_merkmale?, label, beleg }] – multiplikativ; ohne merkmal immer,
               mit merkmal nur wenn objekt.merkmale[merkmal] wahr; ausser_merkmale: entfällt, wenn eines davon wahr ist
     spanne, geltung, rundung wie bei den anderen Formen. Fehlt eine Größe ohne Standard → kein Wert. Die Formel
     extrapoliert nicht über geltung hinaus. */
function formelRechnen(w, objekt, bj, wfl, n, hinweise) {
  const R = w.formel || {};
  const g = geltungPruefen(R.geltung, bj, wfl);
  if (g) return leer(hinweise.concat(g), { ende: endeGeltung(R.geltung, bj, wfl) });
  if (bj === null) return leer(hinweise.concat('Baujahr fehlt, die Formel des Mietspiegels braucht es'));
  if (wfl === null) return leer(hinweise.concat('Wohnfläche fehlt, die Formel des Mietspiegels braucht sie'));
  const zweig = (R.zweige || []).find(z => bedingungErfuellt(z.bedingung, bj));
  if (!zweig) return leer(hinweise.concat('Baujahr ' + bj + ' liegt außerhalb der Formeln des Mietspiegels'));
  const G = R.groessen || {}, m = objekt.merkmale || {};
  const wertVon = (name) => {
    if (name === 'baujahr') return { v: bj };
    if (name === 'wfl') return { v: wfl };
    const d = G[name];
    if (!d) return { fehlt: 'Größe ' + name + ' ist in der Datei nicht beschrieben' };
    const roh = d.merkmal ? m[d.merkmal] : undefined;
    if (d.schalter) {
      if (roh === undefined || roh === null || roh === '') return { v: num(d.standard) || 0, angenommen: true, d };
      return { v: (roh === true || roh === 1 || roh === 'ja' || roh === 'true') ? 1 : 0 };
    }
    const x = (roh === true || roh === false) ? null : num(roh);
    if (x !== null) {
      if ((num(d.von) !== null && x < num(d.von)) || (num(d.bis) !== null && x > num(d.bis)))
        return { fehlt: (d.label || name) + ' ' + zahlText(x, 2) + ' liegt außerhalb des Mietspiegels (' + zahlText(num(d.von), 2) + ' bis ' + zahlText(num(d.bis), 2) + ')' };
      return { v: x };
    }
    if (Array.isArray(d.standard_baujahr)) {
      const i = klasseFinden(d.standard_baujahr, bj);
      if (i >= 0) return { v: num(d.standard_baujahr[i].wert), angenommen: true, d };
    }
    if (num(d.standard) !== null) return { v: num(d.standard), angenommen: true, d };
    return { fehlt: (d.label || name) + ' nicht angegeben, die Formel braucht den Wert' };
  };
  let summe = num(zweig.konstante) || 0; const teile = [], angenommen = [];
  for (const t of (zweig.terme || [])) {
    const r = wertVon(t.groesse);
    if (r.fehlt) return leer(hinweise.concat(r.fehlt));
    summe += num(t.koeff) * r.v;
    if (r.angenommen && r.d && r.v !== 0) angenommen.push((r.d.label || t.groesse) + ' ' + zahlText(r.v, r.v % 1 ? 2 : 0));
  }
  let prod = 1; const fz = [];
  for (const f of (R.faktoren || [])) {
    if (!bedingungErfuellt(f.bedingung, bj)) continue;
    if (f.merkmal && !merkmalWahr(objekt, f.merkmal)) continue;
    if (Array.isArray(f.ausser_merkmale) && f.ausser_merkmale.some(a => merkmalWahr(objekt, a))) continue;
    const v = num(f.wert); if (v === null) continue;
    prod *= v; if (v !== 1) fz.push((f.label || f.merkmal || 'Faktor') + ' × ' + zahlText(v, 3));
  }
  if (angenommen.length) hinweise.push('Merkmale nicht angegeben, mittlere Annahme laut Mietspiegel: ' + angenommen.join(', '));
  const mittel = runden(summe * prod, n);
  const sp = spanneAnwenden(R.spanne, mittel, bj, n, hinweise, objekt);
  const rechnung = 'Formel des Mietspiegels (' + (zweig.label || 'Baujahr ' + klasseText({ von: num((zweig.bedingung || {}).baujahr_von), bis: num((zweig.bedingung || {}).baujahr_bis) })) + ') = '
    + zahlText(summe, 3) + ' €/m²' + (fz.length ? ' · ' + fz.join(', ') : '') + ' → Mittelwert ' + eur(mittel) + ' €/m²' + (sp.text ? ' · ' + sp.text : '');
  return { unten: sp.unten, mittel, oben: sp.oben, zelle: null, rechnung, hinweise };
}

/**
 * Mietspiegelwerte für ein Objekt (eine Wohnung).
 * werte:  Inhalt von werte/<ags>.json
 * objekt: { baujahr, wfl, lage?, ausstattung?, merkmale?: { name: true | 'schluessel' } }
 * → { unten, mittel, oben, zelle, rechnung, hinweise[], form, gemeinde, art, stand, url, seite }
 *   ohne rechenbaren Wert: unten/mittel/oben null und der Grund in hinweise.
 */
export function mietspiegelWerteFuer(werte, objekt) {
  const w = werte || {}, o = objekt || {};
  const kopf = { form: w.form || null, gemeinde: w.gemeinde || null, art: w.art || null, stand: w.stand || null,
    gueltig_ab: w.gueltig_ab || null, gueltig_bis: w.gueltig_bis || null,
    url: (w.quelle && w.quelle.url) || null, dokument: (w.quelle && w.quelle.dokument) || null };
  const hinweise = [];
  const bjRoh = num(o.baujahr), wfl = num(o.wfl);
  const bj = bjRoh !== null && bjRoh > 1000 ? Math.round(bjRoh) : null;
  const wflOk = wfl !== null && wfl > 0 ? wfl : null;
  const n = num(w.rundung) !== null ? num(w.rundung) : 2;
  let r;
  /* ms-emden-aurich-1207 · eigene Tabelle des Mietspiegels je Bauform (w.haus_tabellen: { efh, dhh, rh } → tabelle), gewählt
     über objekt.objektart. Ohne Objektart oder ohne eigene Tabelle gilt w.tabelle (Wohnungen). */
  const htyp = hausTyp(o.objektart), htab = htyp && w.haus_tabellen && w.haus_tabellen[htyp] ? w.haus_tabellen[htyp] : null;
  if (w.einheit && w.einheit !== 'eur_qm_nettokalt') r = leer(['Einheit ' + w.einheit + ' wird nicht gerechnet']);
  else if (w.form === 'tabelle' && htab) {
    r = tabelleRechnen(Object.assign({}, w, { tabelle: htab }), o, bj, wflOk, n, hinweise);
    r.haus_tabelle = htyp;
    if (r.rechnung) r.rechnung = (htab.titel ? htab.titel + ': ' : '') + r.rechnung;
  }
  else if (w.form === 'tabelle') r = tabelleRechnen(w, o, bj, wflOk, n, hinweise);
  else if (w.form === 'regression') r = regressionRechnen(w, o, bj, wflOk, n, hinweise);
  else if (w.form === 'formel') r = formelRechnen(w, o, bj, wflOk, n, hinweise);
  else if (w.form === 'punkte') r = leer(['Punkte-Mietspiegel, DealPilot rechnet ihn noch nicht. Werte im Dokument der Stadt ablesen']);
  else r = leer(['Form des Mietspiegels unbekannt']);
  /* MS4 · Marcel 05.12.2026 („2 ja“): nennt der Mietspiegel nur Spannen ohne Mittelwert, ist „mittel“ die Mitte der Spanne
     (DealPilot-Rechnung). Das steht im Ergebnis selbst, nicht nur in der Arbeitsnotiz: Feld mittel_herkunft, Hinweis, Rechnung. */
  if (w.mittel_herkunft === 'spannenmitte' && r && r.mittel !== null && r.mittel !== undefined) {
    r.mittel_herkunft = 'spannenmitte';
    r.hinweise = (r.hinweise || []).concat('Mittelwert = Mitte der Spanne laut Mietspiegel, das Dokument nennt nur die Spanne');
    if (r.rechnung) r.rechnung += ' · Mittelwert = Mitte der Spanne laut Mietspiegel';
  }
  /* w.hinweis ist die Arbeitsnotiz der Ernte (Ablesung, Besonderheiten) - eigenes Feld, nicht in die Kundenhinweise */
  return Object.assign(kopf, r, { seite: r.seite || (w.quelle && w.quelle.seite) || null, hinweis_quelle: w.hinweis || null });
}

/* ── Laden ─────────────────────────────────────────────────────────────── */
let _cache = null;
/** alle Wertedateien des Ordners (Dateien mit _ am Anfang sind Vorlagen) → Map ags → werte */
export function werteLaden(ordner = WERTE_ORDNER) {
  if (_cache && _cache.ordner === ordner) return _cache;
  const jeAgs = new Map(); const fehler = [];
  let dateien = [];
  try { dateien = fs.readdirSync(ordner).filter(f => /^\d{8}\.json$/.test(f)); } catch (e) { dateien = []; }
  for (const f of dateien) {
    try { const w = JSON.parse(fs.readFileSync(path.join(ordner, f), 'utf8')); jeAgs.set(f.slice(0, 8), w); }
    catch (e) { fehler.push(f + ': ' + e.message); }
  }
  _cache = { ordner, jeAgs, fehler };
  return _cache;
}
export function werteFuer(ags, ordner) {
  const a = String(ags == null ? '' : ags).replace(/\D/g, '');
  return werteLaden(ordner).jeAgs.get(a.length === 7 ? '0' + a : a) || null;
}

/* ── M8 · 01.12.2026 · Mietspiegelwert der eigenen Stadt bei gesperrten Gemeinde-Mietspiegeln ──────────────────────────
   Marcel 01.12.2026 („1. und 2. ja“): In Städten mit gesperrtem Gemeinde-Mietspiegel (Herausgeber Gemeinde bzw.
   Gutachterausschuss, Gruppen a und c in Dateien/Recht/Mietspiegel-Urheberrecht-2026-11-30.md) wird der Mietspiegelwert
   selbst ausgegeben statt der Näherung, für genau die eine Anfrage (Baujahr, Fläche, Merkmale soweit der Mietspiegel sie
   führt). Nie eine Tabelle, nie mehrere Zellen, keine Liste (die Route /mietspiegel/raster rechnet dort die Näherung).
   Verbands-Mietspiegel (Gruppe b) nie. Marcel trägt das Rechtsrisiko bewusst.
   Zwei Herkünfte:
   - Wertedateien im Repo mit freigabe 'gesperrt' (Rechtevorbehalt) und rechte_gruppe 'a' | 'c'
   - Raster mit Speicherverbot: NIE in git. Sie liegen auf dem Server außerhalb von git in GESPERRT_ORDNER (gitignored, per scp
     aus Dateien/Mietspiegel-Kalibrierung/raster, ins Image gebacken, weil der Build-Kontext backend/ kopiert). Fehlt der Ordner
     oder eine Datei, rechnet die Näherung wie bisher, ohne Fehler. */
export const GESPERRT_ORDNER = process.env.MIETSPIEGEL_GESPERRT_ORDNER
  || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'daten-lokal', 'mietspiegel-gesperrt');
/** Gruppe eines gesperrten Mietspiegels: 'a' | 'b' | 'c' | null */
export function rechteGruppe(w) { const g = w && (w.rechte_gruppe || w.gruppe); return /^[abc]$/.test(String(g || '')) ? String(g) : null; }
/** darf aus diesem Mietspiegel der eine Wert der Anfrage ausgegeben werden? (Gemeinde-Herausgeber a, c) */
export function einzelwertErlaubt(w) { const g = rechteGruppe(w); return g === 'a' || g === 'c'; }
let _gCache = null;
export function gesperrtLaden(ordner = GESPERRT_ORDNER) {
  if (_gCache && _gCache.ordner === ordner) return _gCache;
  const jeAgs = new Map();
  let dateien = [];
  try { dateien = fs.readdirSync(ordner).filter(f => /^\d{8}\.json$/.test(f)); } catch (e) { dateien = []; }
  for (const f of dateien) {
    try {
      const w = JSON.parse(fs.readFileSync(path.join(ordner, f), 'utf8'));
      if (!einzelwertErlaubt(w)) continue;   /* nie Gruppe b, nie ohne Gruppe */
      /* Ausgabe wie ein freier Mietspiegel: Kopf ohne Arbeitsnotizen, Seite ohne doppeltes „S.“ */
      const q = Object.assign({}, w.quelle || {});
      if (q.seite) q.seite = String(q.seite).replace(/^S\.\s*/, '');
      jeAgs.set(f.slice(0, 8), Object.assign({}, w, { quelle: q, hinweis: null, nutzung: undefined, freigabe: 'gesperrt', rechte_gruppe: rechteGruppe(w), speicherverbot: true }));
    } catch (e) { /* defekte Datei: Näherung */ }
  }
  _gCache = { ordner, jeAgs };
  return _gCache;
}
/**
 * Welche Mietspiegel-Werte gelten für die Ausgabe? EINE Stelle für Route und Wertkern.
 * opts: { nurFrei (Prod-Proxy), tabelle (Raster-Route: nie ein gesperrter Wert), ordner, gesperrtOrdner }
 * → { werte | null, einzelwert (gesperrter Gemeinde-Mietspiegel, nur der eine Wert), gesperrt (Wert zurückgehalten) }
 */
export function ausgabeWerteFuer(ags, opts = {}) {
  const w = werteFuer(ags, opts.ordner);
  const a = String(ags == null ? '' : ags).replace(/\D/g, '');
  if (w) {
    if (w.freigabe !== 'gesperrt') return { werte: w, einzelwert: false, gesperrt: false };
    if (einzelwertErlaubt(w)) return opts.tabelle ? { werte: null, einzelwert: false, gesperrt: true } : { werte: w, einzelwert: true, gesperrt: false };
    return opts.nurFrei || opts.tabelle ? { werte: null, einzelwert: false, gesperrt: true } : { werte: w, einzelwert: false, gesperrt: false };
  }
  const g = gesperrtLaden(opts.gesperrtOrdner).jeAgs.get(a.length === 7 ? '0' + a : a) || null;
  if (g) return opts.tabelle ? { werte: null, einzelwert: false, gesperrt: true } : { werte: g, einzelwert: true, gesperrt: false };
  return { werte: null, einzelwert: false, gesperrt: false };
}

/**
 * Antwort der Route GET /mietspiegel (routes/api.js) um die Werte ergänzen - hier, damit Route und Prüfer
 * (tools/mietpotenzial-pruefen.mjs, Abschnitt M) DIESELBE Stelle rufen.
 * satz: Ergebnis von mietspiegelFuer(ags) (verzeichnis.js); q: Query { baujahr, wfl, lage, ausstattung, merkmale: 'a,b' }.
 * Setzt satz.werte_verfuegbar immer; mit baujahr oder wfl zusätzlich satz.werte.
 */
export function mietspiegelMitWerten(satz, q, ordner, opts) {
  if (!satz) return satz;
  /* v3260 · Marcel 09.11.2026: Mietspiegel mit Rechtevorbehalt (Datei-Feld freigabe: 'gesperrt') nicht auf Prod,
     bis geklaert ist, ob die Werte genutzt werden duerfen. Der Proxy der Haupt-App setzt nur_frei=1 ausserhalb
     von Staging (backend/src/routes/marktbericht.js).
     M8 · 01.12.2026 · ausser Gemeinde-Mietspiegeln (Gruppen a, c): dort der eine Wert der Anfrage, auch mit Speicherverbot
     (ausgabeWerteFuer). opts.tabelle (Raster-Route): nie ein gesperrter Wert. */
  const aw = ausgabeWerteFuer(satz.ags, { nurFrei: !!(q && String(q.nur_frei) === '1'), tabelle: !!(opts && opts.tabelle), ordner, gesperrtOrdner: opts && opts.gesperrtOrdner });
  let w = aw.werte;
  if (aw.gesperrt) satz.werte_gesperrt = true;
  if (aw.einzelwert) {
    /* die App zeigt sonst „Seine Werte darf DealPilot nicht speichern“ (mietpotenzial-kern.js mietspiegelRegister) */
    satz.werte_einzelwert = true;
    if (satz.werte_nutzung === 'verboten' || satz.werte_nutzung === 'vorbehalt') satz.werte_nutzung = 'einzelwert';
  }
  /* v5080 · Häuser: schließt der Mietspiegel Häuser aus, gilt er für dieses Objekt nicht. Dann keine Werte, die Route
     rechnet mit der DealPilot-Näherung (mietspiegelMitNaeherung sieht werte_verfuegbar false). */
  satz.haus_regel = w && w.haus && w.haus.regel ? w.haus.regel : null;   /* v5080 · die App braucht sie ohne Objektart in der Anfrage */
  satz.haus_regel_je_typ = w && w.haus ? hausRegelnJeTyp(w.haus) : null;   /* R7 · je Bauform (je_typ) */
  if (w && q && q.objektart && hausTyp(q.objektart)) {
    const h0 = hausAnwenden(w, q.objektart, {});
    if (h0 && h0.regel === 'ausgeschlossen') { w = null; satz.haus_ausgeschlossen = true; satz.haus_hinweis = h0.hinweis; }
  }
  satz.werte_verfuegbar = !!w;
  /* v3880 · Marcel 19.11.2026: „Eine 80-m²-Wohnung hat einen anderen Mietspiegel wie eine 100-m²-Wohnung, und der
     Zustand fließt auch ein." Gemessen: die Rechnung kann Lage, Ausstattung und Zu-/Abschläge, die App schickte sie nie
     (in Bielefeld galt immer „normale Wohnlage“). Die Auswahl des Mietspiegels geht jetzt mit, damit die App sie anbietet. */
  if (w && w.tabelle) {
    const A = w.tabelle.achsen || {}, Z = Array.isArray(w.tabelle.zuschlaege) ? w.tabelle.zuschlaege : [];
    const opt = (L) => (Array.isArray(L) ? L : []).map(e => ({ schluessel: e.schluessel, label: e.label || e.schluessel, standard: !!e.standard }));
    const lageGes = {};   /* ms-emden-aurich-1207 · dieselbe Lage mit Zuschlägen je Baujahr/Vermieter nur einmal anbieten */
    const lageZ = Z.filter(z => /^lage:/.test(z.merkmal || '') && (lageGes[z.merkmal] ? false : (lageGes[z.merkmal] = true))).map(z => ({ schluessel: z.merkmal.slice(5), label: z.label || z.merkmal.slice(5), standard: z.standard === true }));
    const gesehen = {};
    const merk = Z.filter(z => z.merkmal && !/^(lage|vermieter):/.test(z.merkmal) && z.immer !== true && !Array.isArray(z.wfl_klassen) && !/^(baujahr|wohnflaeche|wohnungsgroesse)$/.test(z.merkmal))
      .filter(z => (gesehen[z.merkmal] ? false : (gesehen[z.merkmal] = true)))
      .map(z => ({ merkmal: z.merkmal, label: z.label || z.merkmal, art: z.art === 'pct' ? 'pct' : 'eur', wert: aw.einzelwert ? null : num(z.wert) }));   /* M8 · keine Liste aus gesperrten Mietspiegeln */
    satz.auswahl = { lage: opt(A.lage), lage_gebiet: lageZ, ausstattung: opt(A.ausstattung), merkmale: merk };
    if (Array.isArray(A.vermieter) && A.vermieter.length) satz.auswahl.vermieter = opt(A.vermieter);   /* ms-emden-aurich-1207 */
  } else if (w && lageStufen(w).length) {
    /* v5910 · Regressions-Mietspiegel mit Lage-Faktor (Frankfurt 2026: Lage 1 bis 10 je Adresse). Die App bot die Lage bisher
       nicht an (auswahl nur für Tabellen), der Mietspiegel rechnete ohne sie nie. Nur die Stufen, keine Beträge (M8). */
    satz.auswahl = { lage: lageStufen(w), lage_gebiet: [], ausstattung: [], merkmale: [], lage_noetig: lageNoetig(w) };
  }
  q = q || {};
  /* v5910 · welche Lage gilt: eigene Angabe vor dem Lage-Verzeichnis der Stadt (lib/mietspiegel/lage.js), kein Treffer = keine Lage */
  const lageWahl = w ? lageWaehlen(w, satz.ags, q.lage, q.adresse || (q.strasse && q.hnr ? { strasse: q.strasse, hnr: q.hnr } : null)) : null;
  if (lageWahl && lageWahl.herkunft) satz.lage_wahl = lageWahl;
  else if (w && lageNoetig(w)) satz.lage_fehlt = lageFehltText(lageWahl, w.gemeinde || null);
  if (w && (q.baujahr || q.wfl)) {
    const merkmale = {};
    /* 'a,b' setzt Schalter; 'name:wert' (v3261) übergibt eine Auswahl oder einen Betrag (Komma als Dezimalzeichen geht nicht, Punkt nehmen) */
    String(q.merkmale || '').split(',').map(x => x.trim()).filter(Boolean).forEach(x => {
      const i = x.indexOf(':');
      if (i > 0) merkmale[x.slice(0, i).trim()] = x.slice(i + 1).trim(); else merkmale[x] = true;
    });
    const haus = hausAnwenden(w, q.objektart, merkmale);
    satz.werte = mietspiegelWerteFuer(w, { objektart: q.objektart || null /* ms-emden-aurich-1207 · haus_tabellen */, baujahr: q.baujahr, wfl: q.wfl, lage: (lageWahl && lageWahl.lage) || q.lage || null /* v5910 */, ausstattung: q.ausstattung || null, vermieter: q.vermieter || null, merkmale, mod_punkte: q.mod_punkte != null ? q.mod_punkte : null /* MT2 */ });
    hausWerteAnwenden(satz.werte, haus, q.objektart, num(w.rundung), num(q.einheiten));   /* D7 · eine Stelle, D10 · Wohnungszahl */
    /* v7220 · M8: aus einem gesperrten Gemeinde-Mietspiegel nur der EINE Wert, kein Tabellenfeld und keine Zu-/Abschlagsbeträge */
    if (aw.einzelwert && satz.werte) { delete satz.werte.feld_basis; delete satz.werte.bausteine; }
    /* D9 · endet der Mietspiegel vor dem Objekt (Wohnfläche oder Baujahr), bleibt es OHNE Wert; die Antwort trägt den Weg
       dorthin (werte_ende_text). Keine Näherung (Option B, Prüfbericht D8 Befund 1). */
    if (satz.werte && !(satz.werte.mittel > 0) && satz.werte.ende) { satz.werte_ende = satz.werte.ende; satz.werte_ende_text = endeText(satz.werte.ende, q.wfl); }
  }
  return satz;
}
