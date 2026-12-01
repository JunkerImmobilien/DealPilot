// node mach.mjs ags seite "stand" "dokument" "[[von,bis,pct],...]" [art=pct|eur] [wfl_bis] → Regression-Spec mit Basis aus "a - b x,yy"
import fs from 'node:fs';
const [ags, seite, stand, dok, bj, art = 'pct', bisW, modus = 'lesen'] = process.argv.slice(2);
const sp = { ags, stand, seite: 'S. ' + seite + ' Tabelle 1 und Baujahr-Zu-/Abschläge (Tabelle 2)', dokument: dok,
  basis: 'Basis-Nettomiete nach Wohnfläche ' + (art === 'eur' ? '+ Baujahr-Zuschlag in €/m²' : '× (1 + Baujahr %)') + ', Wohnlage/Merkmale ohne Zu-/Abschlag',
  regression: { geltung: { wfl_von: 0, wfl_bis: Number(bisW || 999) }, verknuepfung: 'summe',
    basis: modus === 'lesen' ? { lesen: Number(seite), bis_exklusiv: true } : JSON.parse(modus),
    faktoren: [{ merkmal: 'baujahr', typ: 'baujahr_klasse', art, kompakt: JSON.parse(bj) }] } };
fs.writeFileSync('E:/DealPilot/repo/Dateien/Mietspiegel-Kalibrierung/specs/' + ags + '.json', JSON.stringify(sp));
