/* bericht_zuordnung.js · v6640 (08.12.2026)
 * ═════════════════════════════════════════════════════════════════════
 * ALTBESTAND: BERICHTE OHNE OBJEKTBEZUG EINEM OBJEKT ZUORDNEN, NIE RATEN
 *
 * Marcel 08.12.2026 (Habighorst 17): „ich habe einen neuen Marktbericht
 * erzeugt. leider taucht der nirgendwo auf.“ Gemessen: der neue Bericht
 * (703) trug die Objekt-ID (object_snapshots.external_ref). Sechs ältere
 * Berichte derselben Adresse aus der alten Marktbericht-App (04.11.2026)
 * tragen sie nicht (object_key geo:…), sie fehlen in jeder Liste am Objekt.
 *
 * Zugeordnet wird nur auf Klick des Nutzers und nur, wenn die Anschrift
 * des Berichts GENAU zur Anschrift des Objekts passt:
 *   · Straße und Hausnummer = erster Teil der Berichtsadresse (vor dem
 *     ersten Komma), nach Schreibweise angeglichen (Umlaute, ß, „Str.“),
 *   · die Postleitzahl steht als eigene Zahl in der Berichtsadresse.
 * Ohne Hausnummer oder PLZ am Objekt gibt es keinen Vorschlag. Kein
 * Abstand, keine Koordinate, keine Ähnlichkeit: „Habighorst 1“ passt
 * nicht zu „Habighorst 17“.
 * ═════════════════════════════════════════════════════════════════════ */

export function adresseNorm(s) {
  return String(s == null ? '' : s).toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/str\.(?=\s|\d|$)/g, 'strasse').replace(/strase\b/g, 'strasse')
    .replace(/[^a-z0-9]/g, '');
}

/** Passt die Berichtsadresse genau zum Objekt? o = { str, hnr, plz } */
export function adressePasst(adresse, o) {
  o = o || {};
  const str = adresseNorm(o.str), hnr = adresseNorm(o.hnr), plz = String(o.plz == null ? '' : o.plz).trim();
  if (!str || !hnr || !/^\d{5}$/.test(plz)) return false;
  const roh = String(adresse == null ? '' : adresse);
  const teile = roh.split(',');
  if (teile.length < 2) return false;
  if (adresseNorm(teile[0]) !== str + hnr) return false;
  return new RegExp('(^|\\D)' + plz + '(\\D|$)').test(teile.slice(1).join(','));
}

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
