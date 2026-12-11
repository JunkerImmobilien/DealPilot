#!/usr/bin/env node
/* ══════════════════════════════════════════════════════════════════════
   tools/rnd-gutachten-abgleich-pruefen.mjs · v7040 (rnd-gutachten-1)
   PRUEFT: Kern gegen fertige Gutachten (Massstab) und Ersteinschaetzungen (Vergleich)

   Marcel 08.12.2026: Massstab sind die fertigen Gutachten, Ersteinschaetzungen nur Vergleich,
   ab 20 echten Gutachten je Gruppe ein konkreter Vorschlag, Kern nie automatisch geaendert.

   Ohne DB und ohne Netz. Alle Zahlen und Nummern sind ERFUNDEN (keine echten Objekte, keine Namen).
     A  Eingabe des Admins (services/rndAbgleich.js werteGutachten): nur Zahlen, Datum, Grenzen
     B  Faelle: Typ gutachten / ersteinschaetzung getrennt, Zerlegung Eingaben / Verfahren
     C  Vorschlaege: ab 20 ECHTEN je Gruppe, Test zaehlt nie, Ersteinschaetzung nie ein Vorschlag
     D  Gegenproben: Test mitgezaehlt → Vorschlag erscheint; 19 statt 22 echte → kein Vorschlag
     E  Kachel (Admin) nur Zahlen
     F  Prueffaelle (--als-pruefall): anonym, nur Zahlen, scharf:false
     G  Werkzeug im Datei-Modus (--datei=): zwei Teile, --nur-produktiv, --json ohne Adresse
     H  Kern messen am echten Kern (rechenkerne.js) mit den Eckdaten eines Gutachtens
     I  Verdrahtung: Route speichert Kern bei Beauftragung, Admin-Route, Werkzeug liest nur
   RC 0 = alles gruen.
   ══════════════════════════════════════════════════════════════════════ */
import fs from 'node:fs';
import os from 'node:os';
import pfad from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HIER = pfad.dirname(fileURLToPath(import.meta.url));
const WURZEL = pfad.join(HIER, '..');
const require = createRequire(import.meta.url);
const RA = require(pfad.join(WURZEL, 'backend/src/services/rndAbgleich.js'));
const lies = (p) => fs.readFileSync(pfad.join(WURZEL, p), 'utf8');

let gruen = 0, rot = 0;
function pruefe(name, ok, info) {
  if (ok) { gruen++; console.log('  ok   ' + name); } else { rot++; console.log('  ROT  ' + name + (info != null ? '  [' + info + ']' : '')); }
}

/* ── erfundener Datenbestand ─────────────────────────────────────────── */
function gut(nr, umgebung, bj, gnd, pkt, rnd, kern, kernEck, kernGnd, kernPkt, stichtag) {
  return { typ: 'gutachten', nr, zeit: '2027-01-01T00:00:00Z', objekt: 'obj-' + nr, umgebung,
    ergebnis: { gutachten: { typ: 'gutachten', rnd_jahre: rnd, gnd_jahre: gnd, mod_punkte: pkt, stichtag: stichtag || '2026-06-01', baujahr: bj, verfahren: 'punktraster' } },
    eingaben: { property: { address: { streetName: 'Musterweg', streetNumber: '1' }, constructionYear: bj } },
    kern: kern == null ? { fehlt: 'Objekt nicht gefunden' } : { final_rnd: kern, verfahren: 'punktraster', eingabe: { baujahr: bj, gnd: kernGnd, modPoints: kernPkt },
      mit_gutachten_eckdaten: kernEck == null ? null : { final_rnd: kernEck, verfahren: 'punktraster' } } };
}
function lite(nr, umgebung, bj, unten, oben, kern) {
  return { typ: 'ersteinschaetzung', nr, zeit: '2027-01-01T00:00:00Z', objekt: 'obj-' + nr, umgebung,
    ergebnis: { finalRangeRUL: unten + '–' + oben, lowerBoundRUL: unten, upperBoundRUL: oben, annualDepreciation: Math.round(10000 / unten) / 100 },
    eingaben: { property: { constructionYear: bj, address: { streetName: 'Musterweg' } } }, kern: { final_rnd: kern, verfahren: 'punktraster', eingabe: { baujahr: bj, modPoints: 3 } } };
}
const roh = [];
for (let i = 0; i < 22; i++) roh.push(gut('X-P' + i, 'produktion', 1960, 70, 3, 20, 30, 26, 80, 3));          /* Δ 10 = Eingaben 4 + Verfahren 6 */
for (let i = 0; i < 25; i++) roh.push(gut('X-T' + i, 'test', 2000, 80, 8, 30, 45, 44, 80, 8));                /* Test: nie ein Vorschlag */
for (let i = 0; i < 3; i++) roh.push(gut('X-N' + i, 'produktion', 2015, 80, 0, 60, 65, 64, 80, 0));           /* zu wenige → Beobachtung */
roh.push(gut('X-O0', 'produktion', 1980, 80, 4, 30, null, null));                                             /* ohne Kernwert */
for (let i = 0; i < 25; i++) roh.push(lite('X-E' + i, 'produktion', 1975, 18, 22, 28));                      /* Ersteinschaetzung Δ 8 */

/* ── A ── */
console.log('A  Eingabe des Admins (werteGutachten)');
const w1 = RA.werteGutachten({ rnd_jahre: '16', gnd_jahre: '67', mod_punkte: '2,2', stichtag: '01.04.2025', baujahr: '1967', verfahren: 'Punktraster', name: 'Erika Muster', strasse: 'Musterweg 1' }, '2026-12-08');
pruefe('gültig: Zahlen mit Komma, Datum TT.MM.JJJJ → ISO, Verfahren klein', w1.werte && w1.werte.rnd_jahre === 16 && w1.werte.mod_punkte === 2.2 && w1.werte.stichtag === '2025-04-01' && w1.werte.verfahren === 'punktraster', JSON.stringify(w1));
pruefe('kein Freitext: Name und Straße fallen weg', w1.werte && !('name' in w1.werte) && !JSON.stringify(w1.werte).includes('Muster'));
const pf = (b) => (RA.werteGutachten(b, '2026-12-08').fehler || []).map((f) => f.path).join(',');
pruefe('RND fehlt → Fehler rnd_jahre', pf({}) === 'rnd_jahre');
pruefe('RND 0 / 101 → Fehler', pf({ rnd_jahre: 0 }) === 'rnd_jahre' && pf({ rnd_jahre: 101 }) === 'rnd_jahre');
pruefe('GND 10, Punkte 21, Baujahr 1966,5 → je Fehler', pf({ rnd_jahre: 20, gnd_jahre: 10, mod_punkte: 21, baujahr: '1966,5' }) === 'gnd_jahre,mod_punkte,baujahr');
pruefe('Stichtag in der Zukunft / 31.02. → Fehler', pf({ rnd_jahre: 20, stichtag: '2027-05-01' }) === 'stichtag' && pf({ rnd_jahre: 20, stichtag: '31.02.2025' }) === 'stichtag');
pruefe('unbekanntes Verfahren → Fehler', pf({ rnd_jahre: 20, verfahren: 'bauchgefuehl' }) === 'verfahren');
pruefe('nur RND reicht (Rest leer = null)', (() => { const w = RA.werteGutachten({ rnd_jahre: 25 }).werte; return w && w.gnd_jahre === null && w.stichtag === null && w.verfahren === null; })());

/* ── B ── */
console.log('B  Fälle');
const F = RA.faelleBauen(roh);
const G = F.filter((f) => f.typ === 'gutachten'), E = F.filter((f) => f.typ === 'ersteinschaetzung');
pruefe('Typen getrennt: 51 Gutachten, 25 Ersteinschätzungen', G.length === 51 && E.length === 25, G.length + '/' + E.length);
const p0 = G[0];
pruefe('Gutachten: Δ 10 = Eingaben 4 + Verfahren 6, Punkte und GND des Gutachtens', p0.diff === 10 && p0.diffEingabe === 4 && p0.diffVerfahren === 6 && p0.gnd === 70 && p0.kernGnd === 80 && p0.punkte === 3);
pruefe('Ersteinschätzung: Mitte der Spanne 18–22 → 20 (evalionClient.ergebnisNormal), Δ 8', E[0].partner === 20 && E[0].partnerBasis === 'mitte' && E[0].diff === 8);
pruefe('ohne Kernwert: Δ leer, Grund genannt', G.find((f) => f.nr === 'X-O0').diff === null && /nicht gefunden/.test(G.find((f) => f.nr === 'X-O0').kernFehlt));
pruefe('Typ ohne Feld typ: aus formular bzw. ergebnis.gutachten', RA.faelleBauen([{ formular: 'remaining-useful-life', ergebnis: { gutachten: { rnd_jahre: 9 } }, kern: {} }])[0].typ === 'gutachten'
  && RA.faelleBauen([{ ergebnis: { lowerBoundRUL: 10, upperBoundRUL: 12 }, kern: {} }])[0].typ === 'ersteinschaetzung');

/* ── C ── */
console.log('C  Vorschläge');
const aG = RA.auswerten(G), vG = RA.vorschlaegeGutachten(aG);
const vText = vG.vorschlaege.join('\n');
pruefe('Vorschlag für Baujahr 1950–1969 (22 echte, ≥ 20)', /VORSCHLAG Baujahr „1950–1969“ \(22 echte Gutachten\)/.test(vText), vText.slice(0, 200));
pruefe('Vorschlag konkret: GND 70 statt 80 und Verfahren 6 Jahre länger', /GND-Tabelle .* auf 70 Jahre/.test(vText) && /Verfahren: .* 6,0 Jahre länger/.test(vText));
pruefe('Vorschlag sagt: Marcel entscheidet, Kern nicht geändert', vG.vorschlaege.every((x) => /Marcel entscheidet, der Kern wird nicht geändert/.test(x)));
pruefe('KEIN Vorschlag für 1990–2009 (25 Fälle, alle Test)', !/1990–2009/.test(vText));
pruefe('KEIN Vorschlag für ab 2010 (3 echte), nur Beobachtung', !/ab 2010/.test(vText) && vG.beobachtungen.some((x) => /Beobachtung Baujahr „ab 2010“: 3 Fälle \(3 echt\)/.test(x)));
pruefe('Kennzahlen echt/Test getrennt', aG.nProduktiv === 25 && aG.nTest === 25 && aG.nMitKern === 50, aG.nProduktiv + '/' + aG.nTest + '/' + aG.nMitKern);
const aE = RA.auswerten(E), vE = RA.vorschlaege(aE);
pruefe('Ersteinschätzungen (25 echte, Δ 8): nie ein VORSCHLAG, nur Beobachtung „Vergleich, kein Maßstab“', !vE.some((x) => /VORSCHLAG/.test(x)) && vE.some((x) => /Vergleich, kein Maßstab/.test(x)));

/* ── D Gegenproben ── */
console.log('D  Gegenproben');
const vTestMit = RA.vorschlaegeGutachten(RA.auswerten(G, { testMitzaehlen: true })).vorschlaege.join('\n');
pruefe('Gegenprobe: zählte Test mit, gäbe es einen Vorschlag für 1990–2009 (der Filter hält ihn zurück)', /VORSCHLAG Baujahr „1990–2009“/.test(vTestMit));
const G19 = G.filter((f) => !['X-P0', 'X-P1', 'X-P2'].includes(f.nr));
pruefe('Gegenprobe: 19 statt 22 echte → kein Vorschlag für 1950–1969', !/1950–1969/.test(RA.vorschlaegeGutachten(RA.auswerten(G19)).vorschlaege.join('\n')));
pruefe('Gegenprobe: Schwelle steht auf 20', RA.SCHWELLE_VORSCHLAG === 20);

/* ── E ── */
console.log('E  Kachel (Admin)');
const K = RA.kachel(F);
pruefe('Gutachten: n 50 (echt 25, Test 25), 1 ohne Kernwert', K.gutachten.n === 50 && K.gutachten.n_produktiv === 25 && K.gutachten.n_test === 25 && K.gutachten.offen === 1, JSON.stringify(K.gutachten));
pruefe('Gutachten: Median echt 10, Mittel echt 9,4 (22 × 10 + 3 × 5)', K.gutachten.median_produktiv === 10 && K.gutachten.mittel_produktiv === 9.4, K.gutachten.mittel_produktiv);
pruefe('Ersteinschätzung getrennt: n 25, Median 8', K.ersteinschaetzung.n === 25 && K.ersteinschaetzung.median === 8);
pruefe('nur Zahlen: keine Nummer, kein Objekt, keine Adresse in der Kachel', !/X-|obj-|Muster/.test(JSON.stringify(K)));

/* ── F ── */
console.log('F  Prüffälle (--als-pruefall)');
const P = RA.alsPruefall(F);
pruefe('aus jedem Gutachten mit RND, Baujahr, Stichtag einer (51), keine Ersteinschätzung', P.length === 51, P.length);
pruefe('anonym: keine Anfrage-Nr., kein Objekt, keine Adresse', !/X-|obj-|Muster/.test(JSON.stringify(P)));
pruefe('nie scharf, Eingabe nur Zahlen', P.every((p) => p.scharf === false && /^G-[0-9a-f]{10}$/.test(p.id) && Object.keys(p.eingabe).join() === 'baujahr,stichtag,gnd,modPoints'));
pruefe('Kennung stabil (gleiche Eingabe → gleiche Kennung)', RA.alsPruefall(RA.faelleBauen(roh))[0].id === P[0].id);
pruefe('rnd-gutachten-test.mjs lädt keine Kandidaten automatisch', !/als-pruefall|kandidat/i.test(lies('tools/rnd-pruefung/rnd-gutachten-test.mjs')));

/* ── G ── */
console.log('G  Werkzeug im Datei-Modus');
const tmp = pfad.join(os.tmpdir(), 'rnd-abgleich-pruefer-' + process.pid + '.json');
fs.writeFileSync(tmp, JSON.stringify(roh));
const lauf = (...a) => execFileSync(process.execPath, [pfad.join(WURZEL, 'tools/rnd-partner-abgleich.mjs'), '--datei=' + tmp, ...a], { encoding: 'utf8' });
try {
  const out = lauf();
  const [t1, t2] = out.split('TEIL 2');
  pruefe('zwei Teile: Gutachten (Maßstab), Ersteinschätzungen (Vergleich)', /TEIL 1 · Kern gegen fertige Gutachten \(MASSSTAB\)/.test(out) && /TEIL 2 · Kern gegen Ersteinschätzungen gutachten.org \(VERGLEICH, kein Maßstab\)/.test(out));
  pruefe('Teil 1 mit Vorschlag 1950–1969 und Zerlegung', /VORSCHLAG Baujahr „1950–1969“/.test(t1) && /Zerlegung \(Median\): Eingaben/.test(t1));
  pruefe('Teil 2 ohne VORSCHLAG', t2 && !/VORSCHLAG/.test(t2));
  const outP = lauf('--nur-produktiv');
  pruefe('--nur-produktiv: keine Test-Fälle', /\(25 echt, 0 Test\)/.test(outP) && !/\[Test\]/.test(outP));
  const js = lauf('--json');
  pruefe('--json: keine Adresse, keine Eingaben', !/Muster|streetName/.test(js) && JSON.parse(js).length === 76);
  const pj = JSON.parse(lauf('--als-pruefall'));
  pruefe('--als-pruefall: JSON, anonym, scharf:false', pj.length === 51 && pj.every((p) => p.scharf === false) && !/X-|Muster/.test(JSON.stringify(pj)));
} catch (e) { pruefe('Werkzeug läuft', false, e.message.slice(0, 200)); }
finally { try { fs.unlinkSync(tmp); } catch (e) {} }

/* ── H ── */
console.log('H  Kern messen (echter Kern, gefälschte Abfrage)');
const objekt = { baujahr: '1967', objart: 'MFH', wfl: '390' };
const fakeQuery = async (sql, p) => (/FROM objects/.test(sql) && p[0] === 'o1' && p[1] === 'u1' ? { rowCount: 1, rows: [{ data: objekt }] } : { rowCount: 0, rows: [] });
const km = await RA.kernMessen(fakeQuery, 'u1', 'o1', { baujahr: 1967, stichtag: '2025-04-01', gnd_jahre: 67, mod_punkte: 2.2 });
pruefe('Kern am Objekt gemessen (final_rnd, Verfahren, Zeit)', km.final_rnd > 0 && km.verfahren && km.gemessen_am, JSON.stringify(km).slice(0, 160));
pruefe('Kern mit Eckdaten des Gutachtens: GND 67, Stichtag (Alter 58), Punkte übernommen', km.mit_gutachten_eckdaten && km.mit_gutachten_eckdaten.eingabe.gnd === 67 && km.mit_gutachten_eckdaten.eingabe.alter === 58
  && km.mit_gutachten_eckdaten.ueberschrieben.join() === 'baujahr,stichtag,gnd,modPoints');
pruefe('erfundenes MFH Bj 1967, GND 67, 2,2 Punkte: Kern mit Eckdaten liegt binnen 2 J. an 16 J.', Math.abs(km.mit_gutachten_eckdaten.final_rnd - 16) < 2, km.mit_gutachten_eckdaten.final_rnd);
pruefe('fremdes Objekt → kein Kern', (await RA.kernMessen(fakeQuery, 'u2', 'o1', {})).fehlt === 'Objekt nicht gefunden');
pruefe('kein Objekt → kein Kern', (await RA.kernMessen(fakeQuery, 'u1', null, {})).fehlt === 'kein DealPilot-Objekt');

/* ── I ── */
console.log('I  Verdrahtung');
const route = lies('backend/src/routes/gutachterpartner.js'), admin = lies('backend/src/routes/adminGutachtenAuftraege.js');
const tool = lies('tools/rnd-partner-abgleich.mjs'), svc = lies('backend/src/services/rndAbgleich.js'), ui = lies('frontend/admin/js/admin-gutachtenauftraege.js');
pruefe('Beauftragung: Eingaben ohne Person und Kern festgehalten (COALESCE, bricht die Bestellung nicht)', /if \(b\.beauftragen === true\) \{\s*try \{\s*await query\('UPDATE gutachter_anfragen SET eingaben=COALESCE\(eingaben,\$2::jsonb\), kern=COALESCE\(kern,\$3::jsonb\)/.test(route) && route.includes('eingabenOhnePerson(daten)'));
pruefe('Admin-Route: requireAdmin, Kachel über RA.kachel, Eintragen über werteGutachten + kernMessen, Audit', admin.includes('router.use(requireAdmin)') && admin.includes('RA.kachel(RA.faelleBauen(') && admin.includes('RA.werteGutachten(') && admin.includes('RA.kernMessen(query') && admin.includes("'gutachten_ergebnis_eingetragen'"));
pruefe('Admin-Route: nur beauftragte Gutachten, Stand beim Partner nur lesend (GET)', admin.includes("z.formular !== 'remaining-useful-life'") && admin.includes('ev.api.lesen(') && !/ev\.api\.(absenden|aendern|anlegen)/.test(admin));
pruefe('Werkzeug liest nur (kein UPDATE/INSERT/DELETE, kein Schreiben)', !/\b(UPDATE|INSERT|DELETE)\b/.test(tool.replace(/\/\*[\s\S]*?\*\//g, '')) && !/writeFileSync/.test(tool));
pruefe('Auswertung ändert den Kern nicht (kein Schreiben in Dateien, rnd-calc.js unberührt)', !/writeFile|rnd-calc\.js'/.test(svc));
pruefe('Admin-UI: Kachel und Eintragen, Buster ab v7040', ui.includes('Kern gegen Gutachten (Maßstab)') && ui.includes("'/gutachten'") && /admin-gutachtenauftraege\.js\?v=v7(0[4-9]\d|[1-9]\d\d)/.test(lies('frontend/admin/index.html')));   /* v7180 · v7090 zog den Buster weiter, Aktualität prüft buster-ebenen */

/* ── v7450 · Homepage-Anfragen durch den Kern ─────────────────────────────── */
{
  const N = 'none', alle = (w) => ({ roof: w, outsideInsulation: w, windowsAndExternalDoors: w, heatingSystem: w, interior: w, bathroom: w, technicalEquipment: w, floorPlan: { age: w } });
  const anfrage = (m) => ({ property: { type: 'apartmentBuilding', streetName: 'Musterweg', streetNumber: '1', postalCode: '33613', city: 'Musterstadt' },
    requester: { firstName: 'Erika', lastName: 'Muster', email: 'muster@example.test' }, owner: { lastName: 'Muster' }, agreement: { acceptTerms: true },
    requestDetails: { constructionYear: 1967, modernizations: m, renovation: { hasRenovations: 'no', description: 'Freitext Muster' } } });
  const o = RA.objektAusPartner(anfrage(Object.assign(alle(N), { roof: 'fiveYears', bathroom: 'tenToFifteenYears', heatingSystem: 'fifteenToTwentyYears' })));
  pruefe('Homepage: Partnerformat → Objekt (Baujahr, MFH, Stufen wie gutachterpartner-abbildung.js)', o.baujahr === '1967' && o.objart === 'MFH'
    && o.mod_dach === '< 5 Jahre' && o.mod_baeder === '10 - 20 Jahre' && o.mod_heizung === '10 - 20 Jahre' && o.mod_fenster === 'Keine/Nie' && o.mod_punkte === undefined);
  const k0 = RA.kernAusPartner(anfrage(alle(N))), kLeer = RA.kernAusPartner(anfrage({})), kNeu = RA.kernAusPartner(anfrage(alle('fiveYears')));
  pruefe('Homepage: achtmal „none“ = 0 Punkte (Antwort), nicht die Schätzung nach dem Alter', k0.eingabe && k0.eingabe.modPoints === 0 && kLeer.eingabe && kLeer.eingabe.modPoints > 0);
  pruefe('Homepage: RND steigt mit der Modernisierung (none < leer/geschätzt < alles neu)', k0.final_rnd < kLeer.final_rnd && kLeer.final_rnd < kNeu.final_rnd);
  pruefe('Homepage: ohne Baujahr kein Kernwert, nur Grund', RA.kernAusPartner({ requestDetails: { modernizations: {} } }).fehlt === 'kein Baujahr');
  const ein = JSON.stringify(RA.eingabenHomepage(anfrage(alle(N))));
  pruefe('Homepage: gespeicherte Angaben ohne Personendaten, Straße und Freitext', !/Erika|example\.test|Musterweg|Freitext|requester|owner|agreement/.test(ein) && /33613/.test(ein));
  const f = RA.faelleBauen([{ typ: 'ersteinschaetzung', umgebung: 'homepage', ergebnis: { lowerBoundRUL: 20, upperBoundRUL: 24 }, eingaben: RA.eingabenHomepage(anfrage(alle(N))), kern: k0 }])[0];
  pruefe('Homepage: Fall im Abgleich (Baujahr aus requestDetails, Mitte der Spanne, Differenz)', f.baujahr === 1967 && f.partner === 22 && Math.abs(f.diff - (k0.final_rnd - 22)) < 1e-9);
  pruefe('Homepage: Abfrage liest beide Tabellen', /homepage_evalion_anfragen/.test(RA.SQL_FAELLE) && /gutachter_anfragen/.test(RA.SQL_FAELLE));
  const hp = fs.readFileSync(pfad.join(WURZEL, 'backend/src/services/homepageEvalion.js'), 'utf8');
  pruefe('Homepage: Durchreiche speichert eingaben, ergebnis, kern (Migration 154)', /kernAusPartner\(d\)/.test(hp) && /eingaben = \$5::jsonb, ergebnis = \$6::jsonb, kern = \$7::jsonb/.test(hp)
    && fs.existsSync(pfad.join(WURZEL, 'backend/migrations/154_homepage_evalion_kern.sql')));
}

console.log('\n' + gruen + ' von ' + (gruen + rot) + ' Punkten grün');
process.exit(rot ? 1 : 0);
