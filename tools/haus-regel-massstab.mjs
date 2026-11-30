/* D7 · 30.11.2026 · EIN Maßstab für das Feld `haus` der Mietspiegel-Wertedateien (regel 'ausgeschlossen' | 'orientierung'
   und gilt_fuer). Dateien/Register/Mietspiegel-Haus-Regel-Pruefung-2026-11-30.md, Abschnitt „Maßstab D7“.
   Wird von tools/dhh-pruefen.mjs (Abschnitt K) importiert und ist zugleich das Werkzeug, das die Dateien prüft:
     node tools/haus-regel-massstab.mjs            Befund je Datei, RC 1 bei Abweichung
   Regel:
   ausgeschlossen  der Wortlaut beschränkt den Geltungsbereich ausdrücklich (gilt nicht / nur für / ausgenommen /
                   keine Anwendung / nicht anzuwenden / Richtschnur für … Mehrfamilienhäuser / gilt für … Mehrfamilienhäuser),
                   und das Dokument erlaubt die Anwendung nicht selbst zur Orientierung.
   orientierung    sonst: es fehlen nur die Erhebungsdaten, oder das Dokument erlaubt Orientierung bzw. Anhaltspunkt,
                   oder es gibt keinen Ausschluss-Wortlaut (ein Tabellenkopf „für Wohnungen in Mehrfamilienhäusern“ allein
                   schließt nicht aus).
   gilt_fuer       nennt der Beleg Zweifamilienhäuser, einen Geltungsbereich nur für Mehrfamilienhäuser bzw.
                   Geschosswohnungsbau oder „weniger als 3 Wohnungen“: efh, zfh, dhh, rh. Nennt er nur Einfamilienhäuser
                   (bzw. Gebäude mit einer Wohneinheit): efh, dhh, rh (§ 181 Abs. 2 BewG, DHH und RH sind Einfamilienhäuser
                   in anderer Bauweise). Eine engere Liste nur mit eigenem Beleg im Feld gilt_fuer_beleg (z. B. Trier). */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

export const AUSSCHLUSS = /gilt (er |der Mietspiegel )?nicht f|ausgenommen|nicht anzuwenden|keine Anwendung|findet keine Anwendung|nicht anwendbar|gilt (daher )?nur für|gilt ausschließlich|gelten ausschließlich|nicht mietspiegelrelevant|Richtschnur[^.]*Mehrfamilienh|gilt für [^.„“]*Mehrfamilienh/i;
export const ERLAUBT = /Orientierung|Anhaltspunkt|herangezogen werden|Nicht unmittelbar|bedingt anwendbar|VIII ZR 58\/08/i;
const ALLE = ['efh', 'zfh', 'dhh', 'rh'], EINF = ['efh', 'dhh', 'rh'];

export function regelSoll(beleg) {
  const b = String(beleg || '');
  return AUSSCHLUSS.test(b) && !ERLAUBT.test(b) ? 'ausgeschlossen' : 'orientierung';
}
export function giltFuerSoll(beleg) {
  const b = String(beleg || '');
  if (/zweifamilien|2-Familien|weniger als 3 Wohnungen|Mehrfamilienh|Geschosswohnungsbau/i.test(b)) return ALLE;
  if (/einfamilien|einer Wohneinheit/i.test(b)) return EINF;
  return ALLE;
}
const gleich = (a, b) => a.length === b.length && a.every((x) => b.indexOf(x) >= 0);

/** Befunde für eine Wertedatei (nur haus.regel ausgeschlossen|orientierung) → [] wenn in Ordnung */
export function pruefeHaus(H) {
  const f = [];
  if (!H || !/^(ausgeschlossen|orientierung)$/.test(H.regel || '')) return f;
  const b = String(H.beleg || '');
  if (!/S\. ?\d|Seite \d|PDF-S/.test(b) && !/kein_wortlaut/.test(H.beleg_art || '') && !/https?:/.test(b)) f.push('Beleg ohne Seite');
  if (/^laut Dokument/.test(b.trim()) || !/[„"]/.test(b)) f.push('Beleg ist ein Platzhalter ohne Wortlaut');
  const soll = regelSoll(b);
  if (H.regel !== soll && !(H.regel === 'orientierung' && /kein_wortlaut/.test(H.beleg_art || ''))) f.push('regel ' + H.regel + ', laut Maßstab ' + soll);
  const g = Array.isArray(H.gilt_fuer) && H.gilt_fuer.length ? H.gilt_fuer : ALLE;
  const gs = giltFuerSoll(b);
  if (!gleich(g, gs) && !H.gilt_fuer_beleg) f.push('gilt_fuer ' + g.join(',') + ', laut Maßstab ' + gs.join(','));
  return f;
}

const ORDNER = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'marktbericht', 'backend', 'src', 'lib', 'mietspiegel', 'werte');
export function alleBefunde(ordner = ORDNER) {
  const out = [];
  for (const d of fs.readdirSync(ordner).filter((x) => /^\d{8}\.json$/.test(x))) {
    const w = JSON.parse(fs.readFileSync(path.join(ordner, d), 'utf8'));
    const f = pruefeHaus(w.haus);
    if (f.length) out.push({ datei: d, gemeinde: w.gemeinde, befunde: f });
  }
  return out;
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const b = alleBefunde();
  for (const x of b) console.log(x.datei, x.gemeinde, '·', x.befunde.join(' · '));
  console.log(b.length ? 'ROT: ' + b.length + ' Dateien' : 'SAUBER');
  process.exit(b.length ? 1 : 0);
}
