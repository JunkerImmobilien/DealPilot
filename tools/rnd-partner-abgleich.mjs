#!/usr/bin/env node
/* ══════════════════════════════════════════════════════════════════════
   tools/rnd-partner-abgleich.mjs · v3580, v7040 — KERN GEGEN GUTACHTEN UND ERSTEINSCHAETZUNGEN (nur lesend)

   Marcel 16.11.2026: „Rechenkern mit den Partner-Ergebnissen kontinuierlich pruefen/verbessern.“
   Marcel 08.12.2026 („ok so machen wir das“): Massstab sind die FERTIGEN Gutachten aus Beauftragungen,
   die Ersteinschaetzungen von gutachten.org bleiben VERGLEICH (der Partner schaetzt eher kurz).

   Zwei Teile:
     1. gegen fertige Gutachten (Massstab) — Eckdaten traegt der Admin ein (Admin › Gutachtenauftraege),
        die Partner-API liefert sie nicht (gemessen 08.12.2026, services/rndAbgleich.js). Zerlegt die
        Abweichung in Eingabe-Anteil (Kern − Kern mit den Eckdaten des Gutachtens) und Verfahrens-Anteil
        (Kern mit Eckdaten − Gutachten). Ab 20 ECHTEN Gutachten je Gruppe ein konkreter Vorschlag
        (GND-Tabelle, Punkteableitung, Punktraster/Rangfolge), darunter nur Beobachtung.
     2. gegen Ersteinschaetzungen (Vergleich) — nie ein Aenderungsvorschlag.
   Test-Faelle (Testumgebung des Partners) zaehlen NIE zur Schwelle und stehen gekennzeichnet daneben.
   DER KERN WIRD NIE AUTOMATISCH GEAENDERT — eine Aenderung an rnd-calc.js nur nach Marcels Freigabe.
   Die Rechnung steht in backend/src/services/rndAbgleich.js (dieselbe wie die Admin-Kachel).

     node tools/rnd-partner-abgleich.mjs                 Staging
     node tools/rnd-partner-abgleich.mjs --prod          Produktion (lesend)
     node tools/rnd-partner-abgleich.mjs --nur-produktiv nur Anfragen der Produktiv-Umgebung des Partners
     node tools/rnd-partner-abgleich.mjs --json          Faelle als JSON (ohne Eingaben, ohne Personendaten)
     node tools/rnd-partner-abgleich.mjs --als-pruefall  Prueffaelle aus fertigen Gutachten als JSON auf die
                                                         Standardausgabe (anonym, nur Zahlen, scharf:false) —
                                                         werden NICHT automatisch in rnd-gutachten-test.mjs geladen
     node tools/rnd-partner-abgleich.mjs --datei=x.json  aus einer Datei statt vom Server (Pruefer)
   ══════════════════════════════════════════════════════════════════════ */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import pfad from 'node:path';
/* v7040 · die Auswertung kommt aus der EINEN Stelle (services/rndAbgleich.js); die Jahreszahl der Ersteinschaetzung
   dort weiter ueber evalionClient.ergebnisNormal (v6910, Mitte der Spanne) */
const RA = createRequire(import.meta.url)(pfad.join(pfad.dirname(fileURLToPath(import.meta.url)), '..', 'backend/src/services/rndAbgleich.js'));

const arg = process.argv.slice(2);
const hat = (n) => arg.includes('--' + n);
const wert = (n) => { const a = arg.find((x) => x.startsWith('--' + n + '=')); return a ? a.split('=').slice(1).join('=') : null; };
const SERVER = hat('prod') ? 'root@157.90.117.167' : 'root@116.203.214.11';

export function laden() {
  const d = wert('datei');
  if (d) return JSON.parse(fs.readFileSync(d, 'utf8'));
  const out = execFileSync('ssh', [SERVER, 'docker exec dealpilot-postgres psql -U dealpilot -d dealpilot_db -tAc "' + RA.SQL_FAELLE.replace(/"/g, '\\"') + '"'], { encoding: 'utf8' });
  return JSON.parse(out.trim() || '[]');
}

const f1 = RA.f1;
export const faelleBauen = RA.faelleBauen;
export const bjGruppe = RA.bjGruppe;
export const modGruppe = RA.modGruppe;
export const auswerten = RA.auswerten;
export const alsPruefall = RA.alsPruefall;
export function vorschlaege(a, typ) { return RA.vorschlaege(a, typ); }

function gruppenZeilen(titel, liste, breite, mitZerlegung) {
  console.log(titel);
  if (!liste.length) { console.log('  (keine)'); return; }
  liste.forEach((g) => console.log('  ' + g.gruppe.padEnd(breite) + ' n=' + g.n + (mitZerlegung ? ' (echt ' + g.nProduktiv + ')' : '') + '  Mittel ' + f1(g.mittel) + '  Median ' + f1(g.median)
    + (mitZerlegung && g.medianVerfahren != null ? '  davon Verfahren ' + f1(g.medianVerfahren) + ' · Eingaben ' + f1(g.medianEingabe) : '')));
}

const istHaupt = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());
if (istHaupt) {
  const roh = laden();
  let faelle = faelleBauen(roh);
  if (hat('nur-produktiv')) faelle = faelle.filter((f) => f.umgebung === 'produktion');
  if (hat('als-pruefall')) { console.log(JSON.stringify(alsPruefall(faelle), null, 1)); process.exit(0); }
  if (hat('json')) { console.log(JSON.stringify(faelle, null, 1)); process.exit(0); }
  const quelle = wert('datei') ? 'Datei' : (hat('prod') ? 'Produktion' : 'Staging');
  const gut = faelle.filter((f) => f.typ === 'gutachten'), erst = faelle.filter((f) => f.typ === 'ersteinschaetzung');

  /* ── Teil 1: fertige Gutachten (Massstab) ── */
  const a = auswerten(gut);
  console.log('TEIL 1 · Kern gegen fertige Gutachten (MASSSTAB) · ' + quelle + (hat('nur-produktiv') ? ' · nur produktiv' : '') + ' · ' + a.n + ' Gutachten, ' + a.nMitKern + ' mit Kernwert (' + a.nProduktiv + ' echt, ' + a.nTest + ' Test)');
  if (a.nMitKern) {
    console.log('Abweichung Kern − Gutachten (Jahre): Mittel ' + f1(a.mittel) + ' · Median ' + f1(a.median) + ' · Streuung ' + f1(a.streuung) + ' · mittlerer Betrag ' + f1(a.mittelAbs));
    console.log('Zerlegung (Median): Eingaben ' + f1(a.eingabe.median) + ' (n=' + a.eingabe.n + ') · Verfahren ' + f1(a.verfahren.median) + ' (n=' + a.verfahren.n + ')');
    gruppenZeilen('Nach Baujahr:', a.nachBaujahr, 18, true);
    gruppenZeilen('Nach Modernisierungsgrad (Punkte des Gutachtens):', a.nachModernisierung, 34, true);
    console.log('Fälle:');
    a.groesste.forEach((f) => console.log('  ' + (f.nr || '?') + '  Bj ' + (f.baujahr || '?') + '  Punkte ' + (f.punkte == null ? '?' : f.punkte) + '  GND ' + (f.gnd == null ? '?' : f.gnd)
      + '  Gutachten ' + f.partner + ' J  Kern ' + f.kern + ' J (' + (f.kernVerfahren || '') + ')  Kern mit Eckdaten ' + (f.kernMitEckdaten == null ? '–' : f.kernMitEckdaten + ' J') + '  Δ ' + f1(f.diff) + (f.umgebung === 'test' ? '  [Test]' : '')));
  }
  const offen = gut.filter((f) => f.diff == null);
  if (offen.length) { console.log('Ohne Kernwert:'); offen.forEach((f) => console.log('  ' + (f.nr || '?') + '  ' + (f.kernFehlt || ''))); }
  const vg = RA.vorschlaegeGutachten(a);
  console.log('Vorschläge (ab ' + RA.SCHWELLE_VORSCHLAG + ' echten Gutachten je Gruppe; nur Text, der Kern wird nicht geändert):');
  (vg.vorschlaege.length ? vg.vorschlaege : ['(keiner)']).forEach((x) => console.log('  - ' + x));
  if (vg.beobachtungen.length) { console.log('Beobachtungen:'); vg.beobachtungen.forEach((x) => console.log('  - ' + x)); }

  /* ── Teil 2: Ersteinschaetzungen (Vergleich) ── */
  const b = auswerten(erst);
  console.log('\nTEIL 2 · Kern gegen Ersteinschätzungen gutachten.org (VERGLEICH, kein Maßstab) · ' + b.n + ' Ersteinschätzungen, ' + b.nMitKern + ' mit Kernwert (' + b.nProduktiv + ' echt, ' + b.nTest + ' Test)');
  if (b.nMitKern) {
    console.log('Abweichung Kern − Partner (Jahre): Mittel ' + f1(b.mittel) + ' · Median ' + f1(b.median) + ' · Streuung ' + f1(b.streuung) + ' · mittlerer Betrag ' + f1(b.mittelAbs));
    gruppenZeilen('Nach Baujahr:', b.nachBaujahr, 18, false);
    gruppenZeilen('Nach Modernisierungsgrad (Punkte des Kerns):', b.nachModernisierung, 34, false);
    console.log('Fälle (größte Abweichung zuerst):');
    b.groesste.forEach((f) => console.log('  ' + (f.nr || '?') + '  Bj ' + (f.baujahr || '?') + '  Punkte ' + (f.punkte == null ? '?' : f.punkte) + '  Partner ' + f.partner + ' J (' + (f.spanne || '–') + ')  Kern ' + f.kern + ' J (' + (f.kernVerfahren || '') + ')  Δ ' + f1(f.diff) + (f.umgebung === 'test' ? '  [Test]' : '')));
  }
  const ohne = erst.filter((f) => f.diff == null);
  if (ohne.length) { console.log('Ohne Kernwert:'); ohne.forEach((f) => console.log('  ' + (f.nr || '?') + '  ' + (f.kernFehlt || ''))); }
  console.log('Beobachtungen (kein Änderungsvorschlag aus Ersteinschätzungen):'); vorschlaege(b).forEach((x) => console.log('  - ' + x));
}
