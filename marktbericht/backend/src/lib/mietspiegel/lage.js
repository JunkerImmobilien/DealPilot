/* lib/mietspiegel/lage.js · v5910 · Lage laut Mietspiegel aus der Adresse (Lage-Verzeichnis der Stadt).
   Marcel 03.12.2026: „Frankfurter Mietspiegel? Da haben wir zehn eigene Lagekategorien. Schau und recherchiere, wie genau
   das richtig ist. Und übernimm das, was deine Recherche ergibt.“
   Recherche (Dateien/Fehler/ffm-mietspiegel-lage-2026-12-03.md): Der Mietspiegel 2026 weist ADRESSGENAUE Lage-Kategorien
   1 bis 10 aus (S. 9, 22), „nicht wertend als einfache, gute oder sehr gute Lagen zu verstehen“. Die Stadt veröffentlicht
   die Zuordnung je Adresse als WFS unter Datenlizenz Deutschland Namensnennung 2.0. Abgelegt in lage/<ags>.json
   (tools/ffm-wohnlagen-holen.mjs). Regeln:
   - Treffer nur bei gleicher Straße und gleicher Hausnummer (mit Zusatz, wenn angegeben). Kein Treffer = keine Lage,
     nie die Nachbarnummer, nie der Straßendurchschnitt.
   - Ohne Zusatz in der Anfrage zählt die Nummer ohne Zusatz; fehlt sie, nur wenn alle Zusätze dieser Nummer dieselbe
     Kategorie tragen.
   - Eine eigene Angabe am Objekt geht vor (lageWaehlen).
   - Keine Zuordnung von der Wohnlage des Gutachterausschusses (einfach, mittel, gut) zur Lage-Kategorie: die Stadt
     schließt sie ausdrücklich aus (S. 9). */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const LAGE_ORDNER = path.join(path.dirname(fileURLToPath(import.meta.url)), 'lage');

/** Straßenname vergleichbar machen: klein, ß/Umlaute ausgeschrieben, „Str.“ = „Straße“, ohne Leer- und Satzzeichen */
export function strasseNorm(s) {
  let x = String(s == null ? '' : s).toLowerCase().trim();
  if (!x) return '';
  x = x.replace(/ß/g, 'ss').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue');
  x = x.replace(/str\.?(?=\s|$|-)/g, 'strasse');
  x = x.replace(/[^a-z0-9]/g, '');
  return x;
}
/** Hausnummer „13 a“, „13a“, „13-15“, „13 a-c“ → { nr: '13', zusatz: 'a' | '' } oder null */
export function hausnummerTeilen(h) {
  const m = String(h == null ? '' : h).trim().match(/^(\d{1,4})\s*([a-zA-Z])?(?![a-zA-Z])/);
  if (!m) return null;
  return { nr: String(Number(m[1])), zusatz: m[2] ? m[2].toLowerCase() : '' };
}
/** „Berger Straße 100, 60316 Frankfurt am Main“ bzw. { strasse, hnr } → { strasse, hnr } oder null */
export function adresseTeilen(a) {
  if (!a) return null;
  if (typeof a === 'object') {
    if (a.strasse && a.hnr) return { strasse: String(a.strasse), hnr: String(a.hnr) };
    if (a.formatted || a.adresse) return adresseTeilen(a.formatted || a.adresse);
    return null;
  }
  const z1 = String(a).split(',')[0].trim();
  const m = z1.match(/^(.*?\D)\s*(\d{1,4}\s*[a-zA-Z]?(?![a-zA-Z]).*)$/);
  if (!m || !m[1].trim()) return null;
  return { strasse: m[1].trim(), hnr: m[2].trim() };
}

let _cache = null;
function verzeichnis(ags, ordner = LAGE_ORDNER) {
  if (!_cache || _cache.ordner !== ordner) _cache = { ordner, jeAgs: new Map() };
  const a = String(ags == null ? '' : ags).replace(/\D/g, '');
  if (_cache.jeAgs.has(a)) return _cache.jeAgs.get(a);
  let v = null;
  try { v = JSON.parse(fs.readFileSync(path.join(ordner, a + '.json'), 'utf8')); } catch (e) { v = null; }
  _cache.jeAgs.set(a, v);
  return v;
}
/** gibt es für diese Gemeinde ein Lage-Verzeichnis? */
export function lageVerzeichnisVorhanden(ags, ordner) { return !!verzeichnis(ags, ordner); }

/**
 * Lage-Kategorie einer Adresse aus dem Verzeichnis der Stadt.
 * → { lage: '7', quelle: 'lage_verzeichnis', adresse, text, vermerk, url } oder { lage: null, grund } (kein Raten)
 */
export function lageAusAdresse(ags, adresse, ordner) {
  const v = verzeichnis(ags, ordner);
  if (!v) return { lage: null, grund: 'kein_verzeichnis' };
  const t = adresseTeilen(adresse);
  if (!t) return { lage: null, grund: 'adresse_fehlt' };
  const S = v.strassen && v.strassen[strasseNorm(t.strasse)];
  if (!S) return { lage: null, grund: 'strasse_unbekannt' };
  const h = hausnummerTeilen(t.hnr);
  if (!h) return { lage: null, grund: 'hausnummer_fehlt' };
  let k = S[h.nr + h.zusatz];
  if (k == null && !h.zusatz) {
    const z = Object.keys(S).filter((x) => x.length === h.nr.length + 1 && x.slice(0, -1) === h.nr && /[a-z]$/.test(x)).map((x) => S[x]);
    if (z.length && z.every((y) => y === z[0])) k = z[0];
  }
  if (k == null) return { lage: null, grund: 'hausnummer_unbekannt' };
  if (!(k > 0)) return { lage: null, grund: 'mehrdeutig' };
  const q = v.quelle || {};
  const adr = t.strasse + ' ' + h.nr + h.zusatz;
  return {
    lage: String(k), quelle: 'lage_verzeichnis', adresse: adr,
    text: 'Lage ' + k + ' laut Lage-Verzeichnis zum ' + (v.mietspiegel || 'Mietspiegel') + ' (' + adr + ')',
    vermerk: q.vermerk || null, url: q.karte || q.dienst || null,
  };
}

/** braucht dieser Mietspiegel eine Lage, ohne die er keinen Wert rechnet? (Faktor bzw. Achse Lage ohne Standard) */
export function lageNoetig(werte) {
  if (!werte) return false;
  const F = (werte.regression && werte.regression.faktoren) || [];
  if (F.some((f) => f && f.typ === 'lage' && (f.standard === undefined || f.standard === null))) return true;
  return false;
}
/** Stufen der Lage eines Regressions-Mietspiegels für die Auswahl am Objekt: [{ schluessel, label }] (ohne Beträge) */
export function lageStufen(werte) {
  const F = (werte && werte.regression && werte.regression.faktoren) || [];
  const f = F.find((x) => x && x.typ === 'lage');
  if (!f || !f.werte) return [];
  return Object.keys(f.werte).sort((a, b) => Number(a) - Number(b) || String(a).localeCompare(String(b)))
    .map((k) => ({ schluessel: k, label: /^\d+$/.test(k) ? 'Lage ' + k : k, standard: false }));
}

/**
 * EINE Stelle für Route und Wertkern: welche Lage gilt?
 * eigene Angabe vor Verzeichnis; → { lage, herkunft: 'eigene_angabe' | 'lage_verzeichnis' | null, text, vermerk, url, grund }
 */
export function lageWaehlen(werte, ags, eigene, adresse, ordner) {
  const e = eigene == null ? '' : String(eigene).trim();
  if (e) return { lage: e, herkunft: 'eigene_angabe', text: (/^\d+$/.test(e) ? 'Lage ' + e : e) + ' (eigene Angabe)' };
  if (!lageNoetig(werte)) return { lage: null, herkunft: null };
  const r = lageAusAdresse(ags, adresse, ordner);
  if (r.lage) return { lage: r.lage, herkunft: 'lage_verzeichnis', text: r.text, vermerk: r.vermerk, url: r.url, adresse: r.adresse };
  return { lage: null, herkunft: null, grund: r.grund };
}
/** Kundentext, wenn die Lage fehlt (ohne Gedankenstrich und Semikolon) */
export function lageFehltText(wahl, gemeinde) {
  const g = gemeinde ? ' von ' + gemeinde : '';
  const gr = wahl && wahl.grund;
  const wo = !gr || gr === 'kein_verzeichnis' ? ''
    : (gr === 'adresse_fehlt' || gr === 'hausnummer_fehlt') ? ' Ohne Straße und Hausnummer findet DealPilot die Lage nicht im Lage-Verzeichnis der Stadt.'
    : ' Für diese Adresse fand DealPilot keinen Eintrag im Lage-Verzeichnis der Stadt.';
  return 'Lage fehlt. Der Mietspiegel' + g + ' unterscheidet die Lage je Adresse und rechnet ohne sie keinen Wert.' + wo
    + ' Die Lage laut Mietspiegel am Objekt angeben, dann rechnet der Mietspiegel.';
}

/** v5910 · Lage-Felder des Kontexts für lib/mietanker.js (mietanker_kontext.js, Prüfer): ref = gemapptes Objekt.
    Eigene Angabe ref.mietspiegel_lage vor dem Lage-Verzeichnis (ref.address). ref.lage (Wohnlage des Ausschusses) NIE. */
export function lageKontext(werte, ags, ref, ordner) {
  const lw = werte ? lageWaehlen(werte, ags, ref && ref.mietspiegel_lage, ref && ref.address, ordner) : null;
  return {
    lage: (lw && lw.lage) || null,
    lage_wahl: (lw && lw.herkunft) ? lw : null,
    lage_fehlt: (werte && lageNoetig(werte) && !(lw && lw.lage)) ? lageFehltText(lw, werte.gemeinde || null) : null,
  };
}
