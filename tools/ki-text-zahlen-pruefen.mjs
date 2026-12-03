#!/usr/bin/env node
/* ══════════════════════════════════════════════════════════════════════
 * ki-text-zahlen-pruefen.mjs — v2670
 *
 * RECHNET DER KI-FLIESSTEXT RICHTIG?
 *
 * Bericht 330 (Bismarckstr. 27, Detmold) schrieb „Die Marktpreisindikation
 * liegt knapp 60 Prozent unter dem Kaufpreis" (richtig: 37 %) und
 * „vier leerstehende Wohnungen" (richtig: 2; die 4 sind die Mieten ueber
 * dem Band). Dieser Pruefer laedt den ECHTEN Text als Fixture
 * (tools/ki-text-zahlen-330.json) und die ECHTE Nachpruefung
 * (marktbericht/backend/src/lib/ki_text_pruefung.js):
 *   1. der echte Text 330 muss die beiden Fehler liefern (und den dritten:
 *      „Ertragswert nicht enthalten", obwohl er im Bericht steht);
 *   2. ein korrigierter Text muss ohne Befund durchgehen;
 *   3. die Pruefzahlen fuer den Prompt muessen beide Richtungen tragen;
 *   4. kapitelD liest den Ertragswert (value_eur) - die Ursache von 1.3;
 *   5. der Reparaturablauf entfernt, was nach dem Neuschreiben falsch bleibt.
 * Kein Modellabruf. RC = 0 nur, wenn alles stimmt.
 * ══════════════════════════════════════════════════════════════════════ */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const W = process.cwd();
const LIB = path.join(W, 'marktbericht', 'backend', 'src', 'lib', 'ki_text_pruefung.js');
const RGS = path.join(W, 'marktbericht', 'backend', 'src', 'services', 'ReportGenerationService.js');
const K = await import(pathToFileURL(LIB).href);
const fx = JSON.parse(fs.readFileSync(path.join(W, 'tools', 'ki-text-zahlen-330.json'), 'utf8'));

let fehler = 0, n = 0;
const ok = (bed, txt) => { n++; if (bed) console.log('  ok   ' + txt); else { fehler++; console.log('  ROT  ' + txt); } };

const F = K.textFakten(fx.payload);
console.log('Fakten 330: KP ' + F.werte.kaufpreis + ', MPI ' + F.werte.mpi + ', EW ' + F.werte.ertragswert
  + ' | leer ' + F.zaehl.anzahl_leer + ', ueber Band ' + F.zaehl.anzahl_ueber_band);

console.log('1) echter Text Bericht 330');
const b = K.pruefeText(fx.report_md, F);
b.forEach((x) => console.log('       ' + x.art + ': ' + x.ist + ' -> soll ' + x.soll + ' | ' + x.satz.slice(0, 70)));
ok(b.some((x) => x.art === 'prozent' && /knapp 60 Prozent unter dem Kaufpreis/.test(x.satz)), 'findet „knapp 60 Prozent unter dem Kaufpreis" (soll 37,0 % unter)');
ok(b.some((x) => x.art === 'zaehlung_leer' && /vier leerstehende/.test(x.satz)), 'findet „vier leerstehende Wohnungen" (soll 2)');
ok(b.some((x) => x.art === 'umfang'), 'findet „Ertrags- und Sachwerte ... nicht enthalten"');
ok(!b.some((x) => /58,6 Prozent/.test(x.satz)), 'laesst die richtigen 58,6 % stehen (beide Stellen)');
ok(!b.some((x) => /vier Mietverhältnisse/.test(x.satz)), 'laesst „vier Mietverhaeltnisse ... hoeheren Ist-Mieten" stehen (4 ueber dem Band)');
ok(b.length === 3, 'genau 3 Befunde, keine Fehlalarme (ist ' + b.length + ')');

console.log('2) korrigierter Text');
const gut = fx.report_md
  .replace('Die Marktpreisindikation liegt knapp 60 Prozent unter dem Kaufpreis.', 'Die Marktpreisindikation liegt rund 37 Prozent unter dem Kaufpreis.')
  .replace('berücksichtigt vier leerstehende Wohnungen', 'berücksichtigt zwei leerstehende Wohnungen')
  .replace('Ertrags- und Sachwerte sind in dieser Berichtsstufe nicht enthalten.', 'Der vorläufige Ertragswert liegt 23,0 Prozent unter dem Kaufpreis.');
const b2 = K.pruefeText(gut, F);
b2.forEach((x) => console.log('       ' + x.art + ': ' + x.satz.slice(0, 80)));
ok(b2.length === 0, 'korrigierter Text ohne Befund');

console.log('3) Einzelfaelle');
const fall = (t, soll, txt) => { const r = K.pruefeText(t, F).length; ok((r > 0) === soll, txt + ' -> ' + (r ? 'Befund' : 'durch')); };
fall('Der Kaufpreis liegt 37,0 Prozent über der Marktpreisindikation.', true, 'Bezugsgroesse vertauscht (37 statt 58,6)');
fall('Der Kaufpreis liegt 58,6 Prozent unter der Marktpreisindikation.', true, 'Richtung vertauscht');
fall('Der Kaufpreis liegt knapp 60 Prozent über der Marktpreisindikation.', false, '„knapp 60" fuer 58,6 in richtiger Richtung');
fall('Der Kaufpreis liegt rund 30 Prozent über dem Ertragswert.', false, 'KP gegen EW 29,9 %');
fall('Es gibt eine leere Wohnung im Haus.', true, '„eine leere Wohnung" bei 2 leer');
fall('Zwei Wohnungen stehen derzeit leer.', false, '„Zwei Wohnungen stehen leer"');
fall('Der Kaufpreisfaktor liegt 26,1 Prozent über dem Durchschnitt.', false, 'unbekannte Bezugsgroesse wird nicht beurteilt');
fall('Die Mietindikation liegt 10 Prozent unter dem Kaufpreis.', false, '„Mietindikation" ist nicht die Marktpreisindikation');

console.log('4) Pruefzahlen und kapitelD');
const pz = K.pruefzahlen(F);
ok(pz.kaufpreis_ueber_mpi_pct === 58.6 && pz.mpi_unter_kaufpreis_pct === 37, 'kaufpreis_ueber_mpi_pct 58.6 / mpi_unter_kaufpreis_pct 37 (ist ' + pz.kaufpreis_ueber_mpi_pct + ' / ' + pz.mpi_unter_kaufpreis_pct + ')');
ok(pz.anzahl_leer === 2 && pz.anzahl_ueber_band === 4, 'anzahl_leer 2 / anzahl_ueber_band 4');
const anw = K.faktenAnweisung(F);
ok(/37,0 % UNTER dem Kaufpreis/.test(anw) && /58,6 % ÜBER/.test(anw), 'Anweisung nennt beide Richtungen');
const R = await import(pathToFileURL(RGS).href);
const D = R.kapitelD(fx.payload);
ok(D.ableitung.ertragswert === 885000 && D.ableitung.sachwert === 1032864, 'kapitelD liest Ertrags-/Sachwert aus value_eur (ist ' + D.ableitung.ertragswert + ' / ' + D.ableitung.sachwert + ')');

console.log('5) Reparaturablauf');
const r1 = await K.pruefeUndRepariere(fx.report_md, F, async () => fx.report_md); /* Modell bleibt beim Fehler */
ok(r1.prot.neu_erzeugt && r1.prot.entfernt.length === 3 && K.pruefeText(r1.md, F).length === 0, 'Neuschreiben ohne Besserung -> 3 Saetze entfernt, Rest sauber');
const r2 = await K.pruefeUndRepariere(fx.report_md, F, async () => gut);
ok(r2.md === gut && r2.prot.entfernt.length === 0, 'Neuschreiben mit Besserung -> neuer Text, nichts entfernt');
const r3 = await K.pruefeUndRepariere(gut, F, async () => { throw new Error('nie gerufen'); });
ok(r3.md === gut && !r3.prot.neu_erzeugt, 'sauberer Text -> kein Neuschreiben');

console.log('6) Abnahme Bericht 331 (echter Lauf v2670)');
const ab = fx.abnahme_331;
if (ab) {
  const [sw, band] = ab.entwurf_saetze;
  ok(K.pruefeText(sw, F).some((x) => x.art === 'prozent'), 'Entwurf: „Sachwert ... 11,3 Prozent unter dem Kaufpreis" (soll 10,2 %) -> Befund');
  ok(!K.pruefeText(band, F).some((x) => x.art === 'zaehlung_band'), 'Entwurf: „vier von sechs Wohnungen ... über dem Band" ist richtig -> kein Fehlalarm');
  ok(K.pruefeText('Fünf von sechs Wohnungen liegen über dem marktüblichen Band.', F).length === 1, '„Fünf von sechs ... über dem Band" (soll 4) -> Befund');
  const e = K.pruefeText(ab.report_md, F);
  e.forEach((x) => console.log('       ' + x.art + ': ' + x.satz.slice(0, 80)));
  ok(e.length === 0, 'veröffentlichter Text 331 ohne Befund');
} else ok(false, 'abnahme_331 fehlt in der Fixture');

console.log('7) v2990 · Bodenwert nicht angepasst ist nicht „konservativ" (Bericht Am Markt 9, Kabelsketal)');
{
  const pl = JSON.parse(JSON.stringify(fx.payload));
  pl.cross_check = pl.cross_check || {};
  pl.cross_check.flaeche = { erheblich: true, bodenwert_nicht_angepasst: true, objekt_qm: 2350, richtwertgrundstueck_qm: 800, ueberschreitung_pct: 194 };
  const Fb = K.textFakten(pl);
  ok(Fb.bodenwert_nicht_angepasst === true, 'Fakt bodenwert_nicht_angepasst gesetzt');
  ok(/NICHT an die Grundstücksgröße angepasst/.test(K.faktenAnweisung(Fb)), 'Anweisung nennt es');
  const echt = 'Der Bodenrichtwert ist mit 130 €/m² ausgewiesen, die umfangreiche Grundstücksfläche wurde hierbei nicht angepasst, sodass der Bodenwert konservativ angesetzt wurde.';
  ok(K.pruefeText(echt, Fb).some((x) => x.art === 'bodenwert_wertung'), 'echter Satz aus Bericht Am Markt 9 -> Befund');
  ok(!K.pruefeText(echt, F).some((x) => x.art === 'bodenwert_wertung'), 'ohne den Fakt kein Befund (angepasster Bodenwert darf so heissen)');
  ok(!K.pruefeText('Der Bodenwert ist nicht an die Grundstücksgröße angepasst und insoweit vorläufig.', Fb).length, 'richtige Formulierung -> kein Befund');
  ok(!K.pruefeText('Die Mietansätze sind konservativ gewählt.', Fb).some((x) => x.art === 'bodenwert_wertung'), '„konservativ" ohne Bodenwert -> kein Befund');
  const R2 = await import(pathToFileURL(RGS).href);
  ok(R2.bodenwertFakten(pl.cross_check).length === 1 && R2.bodenwertFakten({ flaeche: { erheblich: true } }).length === 0, 'bodenwertFakten nur bei nicht angepasstem Bodenwert');
}

console.log('8) v3207 · „Marktwert" im Text = Kopfzahl des fuehrenden Verfahrens (Bericht 549, Westerfeldstr. 140)');
{
  const pw = { ref: { purchase_price: 545000 }, valuation: { market_value: { estimated: 875000 } },
    cross_check: { verfahrenswahl: { verfahren: 'ertragswert' }, ertragswert: { available: true, value_eur: 735000 } } };
  const Fw = K.textFakten(pw);
  ok(Fw.fuehrend === 'ertragswert' && Fw.kopfwert === 735000, 'Kopfzahl = Ertragswert 735.000 €');
  ok(/nenne sie NIE „Marktwert"/.test(K.faktenAnweisung(Fw)), 'Anweisung trennt Marktwert und Angebotsindikation');
  const echt = 'Das Mehrfamilienhaus in Bielefeld, Schildesche, mit 390 m² Wohnfläche aus dem Baujahr 1967, wird mit einem Marktwert von 875.000 € geschätzt, dessen Spanne zwischen 755.000 € und 955.000 € liegt.';
  ok(K.pruefeText(echt, Fw).some((x) => x.art === 'marktwert_bezug'), 'echter Satz aus Bericht 549 -> Befund');
  ok(!K.pruefeText('Die Marktwert-Indikation beträgt 735.000 € nach dem Ertragswertverfahren.', Fw).some((x) => x.art === 'marktwert_bezug'), 'richtige Kopfzahl -> kein Befund');
  ok(!K.pruefeText('Die Marktpreisindikation aus Angeboten liegt bei 875.000 €.', Fw).some((x) => x.art === 'marktwert_bezug'), 'richtig benannte Angebotsindikation -> kein Befund');
  const pm = JSON.parse(JSON.stringify(pw)); pm.cross_check.verfahrenswahl = { verfahren: null };
  ok(!K.pruefeText(echt, K.textFakten(pm)).some((x) => x.art === 'marktwert_bezug'), 'ohne fuehrendes Verfahren (Kopf = Angebote) -> kein Befund');
}

console.log('8b) bb6 · „Verkehrswert" nur nach ImmoWertV (Stufe 3, Ertragswert nicht vorlaeufig, Zins Stufe A) (Marcel 26.11.2026)');
{
  const basis = { ref: { purchase_price: 545000, wert_stufe: 3 }, valuation: { market_value: { estimated: 875000 } },
    cross_check: { verfahrenswahl: { verfahren: 'ertragswert' }, ertragswert: { available: true, value_eur: 735000 }, assumptions: { liegenschaftszins_stufe: 'A' } } };
  const kopie = () => JSON.parse(JSON.stringify(basis));
  const F3 = K.textFakten(kopie());
  ok(F3.verkehrswert === true && F3.kopfbegriff === 'Verkehrswert', 'Stufe 3, Zins A, nicht vorlaeufig -> Verkehrswert');
  ok(/Der Verkehrswert nach ImmoWertV dieses Berichts ist der Ertragswert/.test(K.faktenAnweisung(F3)), 'Anweisung nennt Verkehrswert');
  ok(!K.pruefeText('Der Verkehrswert liegt bei 735.000 €.', F3).some((x) => x.art === 'verkehrswert_ohne_immowertv'), 'Verkehrswert in Stufe 3 erlaubt');
  const p2 = kopie(); p2.ref.wert_stufe = 2; const F2 = K.textFakten(p2);
  ok(F2.verkehrswert === false && /^Wertindikation aus dem Ertragswert$/.test(F2.kopfbegriff), 'Stufe 2 -> Wertindikation aus dem Ertragswert');
  ok(/KEINEN Verkehrswert/.test(K.faktenAnweisung(F2)), 'Anweisung verbietet Verkehrswert in Stufe 2');
  ok(K.pruefeText('Der Verkehrswert liegt bei 735.000 €.', F2).some((x) => x.art === 'verkehrswert_ohne_immowertv'), 'Verkehrswert in Stufe 2 -> Befund');
  ok(!K.pruefeText('Die Marktpreisindikation aus Angeboten ist kein Verkehrswert.', F2).some((x) => x.art === 'verkehrswert_ohne_immowertv'), 'Verneinung -> kein Befund');
  const pv = kopie(); pv.cross_check.ertragswert.vorlaeufig_vor_bog = true; const Fv = K.textFakten(pv);
  ok(Fv.verkehrswert === false && Fv.kopfbegriff === 'vorläufiger Ertragswert', 'boG offen -> vorläufiger Ertragswert');
  const pn = kopie(); pn.cross_check.assumptions.liegenschaftszins_stufe = 'N'; const Fn = K.textFakten(pn);
  ok(Fn.verkehrswert === false, 'Zins aus der DealPilot-Formel (Stufe N) -> kein Verkehrswert');
  const pa = kopie(); pa.cross_check.verfahrenswahl = { verfahren: null }; const Fa = K.textFakten(pa);
  ok(Fa.verkehrswert === false && Fa.kopfbegriff === 'Marktpreisindikation', 'ohne fuehrendes Verfahren -> Marktpreisindikation');
}

console.log('9) v3326 · kein Score in Wert & Verlauf (Marcel 12.11.2026)');
{
  /* Saetze nach dem Muster der Einordnung vor v3326 (Westerfeldstr. 140) */
  const echt = '## Kurz gesagt\nDer Marktwert stieg von 790.000 € auf 835.000 €. Der Score laut Marktbericht blieb bei 85.\n\n'
    + '## Lage und Rendite\nDer Score laut Marktbericht lag stabil bei 85 (Sehr gut).\n\n## Woher die Bewegung kommt\nDie Bewegung liegt am Angebotsabschlag.';
  const r = K.ohneScore(echt);
  ok(!/score/i.test(r.text), 'kein „Score" mehr im Text');
  ok(r.entfernt.length === 2, '2 Saetze entfernt (' + r.entfernt.length + ')');
  ok(/Der Marktwert stieg/.test(r.text) && /Angebotsabschlag/.test(r.text), 'die uebrigen Saetze bleiben');
  ok(!/Lage und Rendite/.test(r.text), 'leerer Abschnitt faellt mit seiner Ueberschrift');
  ok(K.ohneScore('## Wert\nDie Mikrolage liegt bei 90 von 100 Punkten.').entfernt.length === 0, 'Mikrolage in Punkten bleibt');
  ok(K.ohneScore('Der DealPilot-Score ist 78. Gut.').text === 'Gut.', 'DealPilot-Score faellt');
  const src = fs.readFileSync(RGS, 'utf8');
  const vt = src.slice(src.indexOf('const VTXT_NAMEN'), src.indexOf('const ZINSSTUFE_KLARTEXT'));
  ok(!/deal_score\s*:/.test(vt), 'VTXT_NAMEN ohne deal_score');
  const gv = src.slice(src.indexOf('export async function generateVerlaufText'));
  ok(/ohneScore\(/.test(gv) && /Nenne KEINEN Score/.test(gv) && !/Score laut Marktbericht/.test(gv), 'generateVerlaufText: Verbot im Prompt, Nachpruefung gerufen, kein „Score laut Marktbericht"');
  const ui = fs.readFileSync(path.join(W, 'frontend', 'js', 'ui.js'), 'utf8');
  const met = ui.slice(ui.indexOf('var METRICS = ['), ui.indexOf('function _dpVEur'));
  ok(!/key:\s*'deal_score'/.test(met), 'ui.js METRICS (Linie/Tabelle) ohne deal_score');
  const vf = ui.slice(ui.indexOf('var VTXT_FELDER'), ui.indexOf('function _dpVerlaufKiText'));
  ok(!/'deal_score'/.test(vf), 'ui.js VTXT_FELDER (KI-Auftrag) ohne deal_score');
  ok(/delete h\.deal_score/.test(ui), 'ui.js _dpLoadVerlauf streicht deal_score aus dem Verlauf');
}

console.log('10) v5950 · Kaufpreis je m² aus dem Marktkontext nicht als Miete (Bericht 90, Am Markt 9, 03.12.2026)');
{
  const pk = { ref: { purchase_price: 132000, wert_stufe: 2 }, valuation: { market_value: { estimated: 150000 } },
    marktkontext: { radiusKm: 5, basis_median_sqm: 1500.1, basis_n: 91,
      vermietung: { vermietet_median_sqm: 1411.84, vermietet_n: 25, frei_median_sqm: 1560.05, frei_n: 66, abschlag_pct: -9.5 } } };
  const Fk = K.textFakten(pk);
  ok(Fk.kauf_qm.length === 3 && Fk.kauf_qm.some((k) => k.wert === 1411.84 && /Kaufpreisniveau vermieteter Wohnungen/.test(k.name)), 'Fakten: drei Kaufpreisniveaus, 1.411,84 = vermietete Wohnungen');
  ok(/KAUF-Angebotspreise je Quadratmeter Wohnfläche, KEINE Mieten/.test(K.faktenAnweisung(Fk)) && /1\.411,84 €\/m²/.test(K.faktenAnweisung(Fk)), 'Prompt-Anweisung nennt die Zahl als Kaufpreis');
  const echt = 'Das Mietniveau für vergleichbare Bestandswohnungen wird mit 1.411,84 Euro je Quadratmeter bei 25 vermieteten Wohnungen dokumentiert.';
  ok(K.pruefeText(echt, Fk).some((x) => x.art === 'kaufpreis_als_miete'), 'echter Satz aus Bericht 90 -> Befund');
  ok(K.pruefeText('Die Miete vermieteter Wohnungen liegt bei 1.412 € je m².', Fk).some((x) => x.art === 'kaufpreis_als_miete'), 'gerundet (1.412) -> Befund');
  ok(!K.pruefeText('Das Kaufpreisniveau vermieteter Wohnungen liegt bei 1.411,84 €/m², freie Wohnungen bei 1.560,05 €/m².', Fk).length, 'richtig benannt -> kein Befund');
  ok(!K.pruefeText('Die Marktmiete liegt bei 6,20 €/m², vermietete Wohnungen werden für 1.411,84 €/m² angeboten.', Fk).some((x) => x.art === 'kaufpreis_als_miete'), 'Miete und angebotener Kaufpreis in einem Satz -> kein Befund');
  ok(!K.pruefeText('Die Marktmiete liegt bei 6,20 €/m².', Fk).length, 'echte Miete -> kein Befund');
  ok(!K.pruefeText('Die vermieteten Wohnungen kosten 1.411,84 €/m².', Fk).some((x) => x.art === 'kaufpreis_als_miete'), '„vermieteten“ ist kein Mietwort -> kein Befund');
  ok(K.textFakten({ marktkontext: { segment: 'gewerbe', kauf: { klasse_median_sqm: 2100 }, miete: { klasse_median_sqm: 9.5 } } }).kauf_qm.length === 1, 'Gewerbe: Kauf-Klasse zählt, Gewerbemiete nicht');
  ok(!K.pruefeText(fx.report_md, Object.assign({}, K.textFakten(fx.payload), { kauf_qm: [{ wert: 1500, name: 'x' }] })).some((x) => x.art === 'kaufpreis_als_miete'), 'Bericht 330 (echter Text, mit Kaufpreisniveau 1.500): kein Fehlalarm');
  const src = fs.readFileSync(RGS, 'utf8');
  ok(/Kaufpreisniveau \(Kauf-Angebotspreise je m2 Wohnflaeche, KEINE Miete\): vermietete Wohnungen/.test(src) && !/vermietete Wohnungen liegen bei/.test(src), 'Faktenzeile im KI-Auftrag benennt Kaufpreise (keine nackte Zahl mehr)');
  const oai = fs.readFileSync(path.join(W, 'backend', 'src', 'services', 'openaiService.js'), 'utf8');
  const alt = '## Lage\nDie Lage ist gut. ' + echt + ' Die Marktmiete liegt bei 6,20 €/m².';
  const g = K.ohneKaufpreisAlsMiete(alt, pk.marktkontext);
  ok(g.entfernt.length === 1 && g.text.indexOf('1.411,84') < 0 && /Die Lage ist gut\./.test(g.text) && /6,20/.test(g.text), 'gespeicherter Bericht: falscher Satz beim Lesen entfernt, Rest bleibt');
  ok(K.ohneKaufpreisAlsMiete(alt, null).text === alt, 'ohne Marktkontext bleibt der Text unverändert');
  const api = fs.readFileSync(path.join(W, 'marktbericht', 'backend', 'src', 'routes', 'api.js'), 'utf8');
  ok(api.indexOf('ohneKaufpreisAlsMiete(r.report_md, data && data.marktkontext)') >= 0, 'GET /reports/one gibt den bereinigten Text aus (App-Ansicht, Profi-PDF, Claude)');
  ok(/KAUFPREISNIVEAU VERMIETET GEGEN FREI/.test(oai) && !/'- VERMIETET GEGEN FREI: vermietet '/.test(oai), 'Pilot-Analyse-Auftrag ebenso');
}

console.log((fehler ? 'ROT' : 'GRUEN') + ': ' + (n - fehler) + '/' + n);
process.exit(fehler ? 1 : 0);
