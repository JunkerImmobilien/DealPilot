/* D7 · 30.11.2026 · EIN Maßstab für das Feld `haus` der Mietspiegel-Wertedateien (regel 'ausgeschlossen' | 'orientierung'
   und gilt_fuer). Dateien/Register/Mietspiegel-Haus-Regel-Pruefung-2026-11-30.md, Abschnitt „Maßstab D7“.
   Wird von tools/dhh-pruefen.mjs (Abschnitt K) importiert und ist zugleich das Werkzeug, das die Dateien prüft:
     node tools/haus-regel-massstab.mjs            Befund je Datei, RC 1 bei Abweichung
   Regel:
   ausgeschlossen  ein Satz des Wortlauts beschränkt den Geltungsbereich ausdrücklich in Bezug auf Häuser bzw. Gebäudearten
                   (gilt nicht / nur für / ausgenommen / keine Anwendung / nicht anzuwenden / nicht übertragbar / gehören nicht
                   zum Geltungsbereich / betrifft nur Wohnungen in …), und das Dokument erlaubt die Anwendung nicht selbst
                   zur Orientierung.
   orientierung    sonst: es fehlen nur die Erhebungsdaten, oder das Dokument erlaubt Orientierung bzw. Anhaltspunkt,
                   oder es gibt keinen Ausschluss-Wortlaut (ein Tabellenkopf oder eine Zweckangabe „Richtschnur für …
                   Mehrfamilienhäuser“ allein schließt nicht aus).
   gilt_fuer       nennt der Beleg Zweifamilienhäuser, einen Geltungsbereich nur für Mehrfamilienhäuser bzw.
                   Geschosswohnungsbau oder „weniger als 3 Wohnungen“: efh, zfh, dhh, rh. Nennt er nur Einfamilienhäuser
                   (bzw. Gebäude mit einer Wohneinheit) oder beschränkt er auf „Zwei-, Drei- und Mehrfamilienhäuser“ (das ZFH
                   steckt dann in den Daten): efh, dhh, rh (§ 181 Abs. 2 BewG, DHH und RH sind Einfamilienhäuser in anderer
                   Bauweise). Eine engere oder andere Liste nur mit eigenem Beleg im Feld gilt_fuer_beleg, der selbst Seite
                   und Wortlaut trägt (z. B. Trier).
   D8 · 30.11.2026 · gehärtet nach Prüfbericht D7 Befund 6 und 8: Verneinung („Eine Orientierung ist nicht möglich“), Ausschluss
   nur mit Bezug auf Häuser („ausgenommen sind Sozialwohnungen“ zählt nicht), weitere Ausschlussformulierungen, die auf Velbert
   zugeschnittene Regex „Richtschnur … Mehrfamilienh“ entfernt, gilt_fuer_beleg schaltet die Prüfung nicht ab, die Seite ist
   Pflicht (eine URL allein reicht nicht), und alle übrigen Dateien werden auf Feldform und Beleg geprüft (pruefeFeld). */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

export const AUSSCHLUSS = /gilt (er |der Mietspiegel )?nicht f|ausgenommen|nicht anzuwenden|keine Anwendung|findet keine Anwendung|nicht anwendbar|nicht übertragbar|gehören nicht zum Geltungsbereich|nicht zum Geltungsbereich|gilt (daher )?nur für|sind ausgeschlossen:|betrifft nur|gilt ausschließlich|gelten ausschließlich|nicht mietspiegelrelevant|gilt für [^.„“]*Mehrfamilienh/i;
/* Bezug auf Häuser bzw. Gebäudearten: nur dann beschränkt der Satz den Geltungsbereich für ein Haus */
export const HAUSBEZUG = /familienh|Mehrfamilienh|Reihenh|Doppelh|Häuser|Geschosswohnungsbau|Wohneinheit|Wohngebäude|Gebäude mit/i;
export const ERLAUBT = /Orientierung|Anhaltspunkt|herangezogen werden|Nicht unmittelbar|bedingt anwendbar|VIII ZR 58\/08/i;
/* verneinte Erlaubnis („Eine Orientierung ist nicht möglich“, „kann nicht herangezogen werden“) */
const ERLAUBT_VERNEINT = /(Orientierung|Anhaltspunkt|herangezogen werden)[^.]{0,30}\b(nicht|kein\w*)\b|\b(nicht|kein\w*)\b[^.]{0,25}(zur Orientierung|als Anhaltspunkt|Orientierung|herangezogen werden)/i;
const ALLE = ['efh', 'zfh', 'dhh', 'rh'], EINF = ['efh', 'dhh', 'rh'];

/** Wortlaut in Sätze teilen: nur an Satzenden (. ! ? ;) vor einem Großbuchstaben bzw. Anführungszeichen, nicht in „S. 4“ */
function saetze(b) { return String(b || '').split(/(?<=[.!?;][“”"]?)\s+(?=[A-ZÄÖÜ„"])/).map((s) => s.trim()).filter(Boolean); }
function erlaubt(b) {
  return saetze(b).some((s) => ERLAUBT.test(s) && (/Nicht unmittelbar/i.test(s) || !ERLAUBT_VERNEINT.test(s)));
}
function ausschluss(b) { return saetze(b).some((s) => AUSSCHLUSS.test(s) && HAUSBEZUG.test(s)); }

export function regelSoll(beleg) {
  const b = String(beleg || '');
  return ausschluss(b) && !erlaubt(b) ? 'ausgeschlossen' : 'orientierung';
}
export function giltFuerSoll(beleg) {
  const b = String(beleg || '');
  /* „betrifft nur Wohnungen in Zwei-, Drei- und Mehrfamilienhäusern“: das ZFH ist erfasst, ausgeschlossen nur EFH, DHH, RH */
  if (/nur[^.]{0,60}\bZwei[-‑]/i.test(b)) return EINF;
  if (/zweifamilien|2-Familien|weniger als 3 Wohnungen|Mehrfamilienh|Geschosswohnungsbau/i.test(b)) return ALLE;
  if (/einfamilien|einer Wohneinheit/i.test(b)) return EINF;
  return ALLE;
}
const gleich = (a, b) => a.length === b.length && a.every((x) => b.indexOf(x) >= 0);
const mitSeite = (t) => /S\. ?\d|Seite \d|PDF-S\. ?\d|Nr\. ?\d/.test(String(t || ''));
const mitWortlaut = (t) => /[„"]/.test(String(t || ''));

/** Befunde für das Feld haus mit regel ausgeschlossen|orientierung → [] wenn in Ordnung */
export function pruefeHaus(H) {
  const f = [];
  if (!H || !/^(ausgeschlossen|orientierung)$/.test(H.regel || '')) return f;
  const b = String(H.beleg || '');
  if (!mitSeite(b) && !/kein_wortlaut/.test(H.beleg_art || '')) f.push('Beleg ohne Seite');
  if (/^laut Dokument/.test(b.trim()) || !mitWortlaut(b)) f.push('Beleg ist ein Platzhalter ohne Wortlaut');
  const soll = regelSoll(b);
  if (H.regel !== soll && !(H.regel === 'orientierung' && /kein_wortlaut/.test(H.beleg_art || ''))) f.push('regel ' + H.regel + ', laut Maßstab ' + soll);
  const g = Array.isArray(H.gilt_fuer) && H.gilt_fuer.length ? H.gilt_fuer : ALLE;
  const gs = giltFuerSoll(b);
  if (!gleich(g, gs)) {
    /* D8 · ein eigener Beleg trägt die andere Liste nur mit Seite und Wortlaut */
    if (!H.gilt_fuer_beleg) f.push('gilt_fuer ' + g.join(',') + ', laut Maßstab ' + gs.join(','));
    else if (!mitSeite(H.gilt_fuer_beleg) || !mitWortlaut(H.gilt_fuer_beleg)) f.push('gilt_fuer_beleg ohne Seite oder Wortlaut');
  }
  return f;
}
/** D8 · Feldform und Beleg für JEDE Datei (auch zuschlag, gilt, oberer_spannenwert, ohne Angabe) → Befunde */
export function pruefeFeld(w) {
  const f = [], H = w && w.haus;
  if (!H) return f;   /* ohne Angabe: zählt pruefeAlle als „ohne Angabe“ mit, kein Befund */
  if (!/^(zuschlag|gilt|orientierung|oberer_spannenwert|ausgeschlossen)$/.test(H.regel || '')) return ['regel unbekannt: ' + H.regel];
  if (H.gilt_fuer != null && (!Array.isArray(H.gilt_fuer) || H.gilt_fuer.some((x) => ALLE.indexOf(x) < 0))) f.push('gilt_fuer keine Liste aus efh, zfh, dhh, rh');
  if (H.regel === 'zuschlag' && !H.merkmal) f.push('zuschlag ohne merkmal');
  if (/^(gilt|oberer_spannenwert)$/.test(H.regel)) {
    if (!H.beleg) f.push(H.regel + ' ohne beleg');
    else if (!mitSeite(H.beleg)) f.push(H.regel + ': Beleg ohne Seite');
  }
  return f.concat(pruefeHaus(H));
}

const ORDNER = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'marktbericht', 'backend', 'src', 'lib', 'mietspiegel', 'werte');
export function alleBefunde(ordner = ORDNER) {
  const out = [];
  for (const d of fs.readdirSync(ordner).filter((x) => /^\d{8}\.json$/.test(x))) {
    const w = JSON.parse(fs.readFileSync(path.join(ordner, d), 'utf8'));
    const f = pruefeFeld(w);
    if (f.length) out.push({ datei: d, gemeinde: w.gemeinde, befunde: f });
  }
  return out;
}
/** D8 · Übersicht: Zahl der Dateien je Regel (auch ohne Angabe) */
export function zaehlen(ordner = ORDNER) {
  const z = {};
  for (const d of fs.readdirSync(ordner).filter((x) => /^\d{8}\.json$/.test(x))) {
    const w = JSON.parse(fs.readFileSync(path.join(ordner, d), 'utf8'));
    const k = w.haus && w.haus.regel ? w.haus.regel : 'ohne Angabe';
    z[k] = (z[k] || 0) + 1;
  }
  return z;
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const b = alleBefunde();
  for (const x of b) console.log(x.datei, x.gemeinde, '·', x.befunde.join(' · '));
  console.log(JSON.stringify(zaehlen()));
  console.log(b.length ? 'ROT: ' + b.length + ' Dateien' : 'SAUBER');
  process.exit(b.length ? 1 : 0);
}
