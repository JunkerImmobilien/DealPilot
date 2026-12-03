#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════════
   tools/mcp-schwaerzen-pruefen.mjs — v5900 · Pseudonymisierung mit Rücktausch für DealPilot für Claude
   Prüft am ECHTEN Modul backend/src/services/mcpSchwaerzen.js (ohne Datenbank, ohne Netz), nur mit erfundenen Daten:
     A  was ersetzt wird: E-Mail, Telefon (mit und ohne „Tel.“), IBAN, BIC, Konto, Steuer-ID, Steuernummer, Geburtsdatum,
        Anrede + Name, „Hallo Vorname“, Grußzeile, Name vor Mailadresse, Anschrift Dritter, Mieter aus Feldern
     B  Gegenproben, die stehen bleiben MÜSSEN: Beträge, PLZ allein, Baujahre, Flächen, Vertragsdaten, eigene
        Objektanschrift, Entwurf-ID-Zeile des Hubs, UUID, Links
     C  Rücktausch: „Hallo [Name 1]“ → „Hallo Paula Muster“, gleicher Klartext = gleicher Platzhalter, unbekannter
        Platzhalter abgewiesen, abgelaufene Zuordnung (2 h) abgewiesen, Einbahn-Platzhalter „[Name]“ abgewiesen,
        Zuordnung je Zugang getrennt
     D  Stufe MCP_SCHWAERZEN (alles | dokumente), Struktur-Ergebnisse (Hub-JSON, Feldlisten)
     E  Gegenprobe am Prüfer: ein abgeschwächtes Modul (Regel entfernt) muss ROT werden
   Aufruf: node tools/mcp-schwaerzen-pruefen.mjs     RC=0 sauber
   ═══════════════════════════════════════════════════════════════════════ */
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const S = require(path.join(WURZEL, 'backend/src/services/mcpSchwaerzen.js'));
let n = 0, fehler = 0;
function ok(b, t) { n++; if (!b) fehler++; console.log((b ? '  ok  ' : '  ROT ') + t); return b; }

/* erfundene Personen und Daten - keine echten Namen */
const PAULA = 'Paula Muster', ERIK = 'Erik Beispiel', MAIL = 'paula.muster@example.test';
const TEXT = [
  'Hallo ' + PAULA + ',',
  'anbei der Mietvertrag. Herr ' + ERIK + ', Ahornweg 12, 12345 Musterstadt hat unterschrieben.',
  'Tel. 0521 1234567, mobil +49 171 2345678, Fax: 05221/998877, Mail ' + MAIL,
  'IBAN DE89 3704 0044 0532 0130 00, BIC COBADEFFXXX, Kontonummer 1234567890, Steuer-ID 12 345 678 901, Steuernummer 123/456/78901',
  'Geburtsdatum: 01.02.1960. Frau Erika Testfrau, geb. 03.04.1970.',
  'Kaufpreis 480.000 €, Kaltmiete 3.150 € im Monat, 32609 Hüllhorst, Baujahr 1968, Wohnfläche 165 m², Vertrag vom 01.03.2024.',
  'Objekt Hermannstraße 9, 32609 Hüllhorst. Besichtigung Musterweg 5. Stellplatz 2, Tiefgarage 3.',
  'Entwurf-ID für entwurf_senden: n_8f3k2Lx9Q0',
  'Objekt-id 3f2b6c1e-9a7d-4e21-b8c4-0d5e6f7a8b9c, Link https://app.staging.dealpilot.immo/mcp/datei/abc123',
  '',
  'Viele Grüße',
  PAULA,
  'Von: ' + PAULA + ' <' + MAIL + '>'
].join('\n');

console.log('A  was ersetzt wird');
const z = S.zuordnung('pruefer-u1', 1);
S.eigeneAnschriftenSetzen(z, ['Hermannstraße 9']);
const aus = S.text(z, TEXT);
const fehltNicht = (klar, typ) => ok(aus.indexOf(klar) < 0 && new RegExp('\\[' + typ + ' \\d+\\]').test(aus), typ + ': „' + klar + '“ ersetzt');
fehltNicht(PAULA, 'Name');
fehltNicht(ERIK, 'Name');
fehltNicht(MAIL, 'E-Mail');
fehltNicht('0521 1234567', 'Telefon');
fehltNicht('+49 171 2345678', 'Telefon');
fehltNicht('05221/998877', 'Telefon');
fehltNicht('DE89 3704 0044 0532 0130 00', 'IBAN');
fehltNicht('COBADEFFXXX', 'BIC');
fehltNicht('1234567890', 'Konto');
fehltNicht('12 345 678 901', 'Steuer-ID');
fehltNicht('123/456/78901', 'Steuernummer');
fehltNicht('01.02.1960', 'Geburtsdatum');
fehltNicht('03.04.1970', 'Geburtsdatum');
fehltNicht('Erika Testfrau', 'Name');
fehltNicht('Ahornweg 12', 'Anschrift');
fehltNicht('Musterweg 5', 'Anschrift');
ok(/Viele Grüße\n\[Name \d+\]/.test(aus), 'Grußzeile: Name darunter ersetzt');
ok(/Von: \[Name \d+\] <\[E-Mail \d+\]>/.test(aus), 'Name vor Mailadresse ersetzt');
{ const m = aus.match(/^Hallo (\[Name \d+\]),/); ok(!!m && aus.split(m[1]).length - 1 === 3, 'gleicher Klartext (Paula Muster, dreimal im Text) = derselbe Platzhalter ' + (m ? m[1] : '?')); }

console.log('B  Gegenproben, die stehen bleiben');
const bleibt = (s, t) => ok(aus.indexOf(s) >= 0, t + ': „' + s + '“ bleibt');
bleibt('480.000 €', 'Betrag'); bleibt('3.150 €', 'Betrag'); bleibt('32609 Hüllhorst', 'PLZ und Ort allein');
bleibt('Baujahr 1968', 'Baujahr'); bleibt('165 m²', 'Fläche'); bleibt('Vertrag vom 01.03.2024', 'Vertragsdatum');
bleibt('Hermannstraße 9, 32609 Hüllhorst', 'eigene Objektanschrift'); bleibt('Stellplatz 2', 'Stellplatz ist keine Straße');
bleibt('Tiefgarage 3', 'Tiefgarage');
bleibt('Entwurf-ID für entwurf_senden: n_8f3k2Lx9Q0', 'Entwurf-ID-Zeile des Hubs Zeichen für Zeichen');
bleibt('3f2b6c1e-9a7d-4e21-b8c4-0d5e6f7a8b9c', 'UUID'); bleibt('https://app.staging.dealpilot.immo/mcp/datei/abc123', 'Link');
const ids = ['n_0521123456', 'n_DE89370400', 'n_12345678901', 'n_0171-2345678'];
ids.forEach((i) => { const t = 'Entwurf-ID für entwurf_senden: ' + i; ok(S.text(z, t) === t, 'Entwurf-ID ' + i + ' wird nicht als Telefon/IBAN/Steuer-ID gelesen'); });
ok(S.text(z, 'Jahresmiete 37.800 €, Darlehen 384.000 € zu 3,8 %, Tilgung 2 %, Rate 1.856,00 €') === 'Jahresmiete 37.800 €, Darlehen 384.000 € zu 3,8 %, Tilgung 2 %, Rate 1.856,00 €', 'Finanzierungszeile unverändert');
ok(S.text(z, 'Baujahr 1968, modernisiert 2012, 6 Einheiten, 32609') === 'Baujahr 1968, modernisiert 2012, 6 Einheiten, 32609', 'Jahreszahlen und PLZ unverändert');
ok(S.text(z, 'Hallo zusammen, liebe Grüße') === 'Hallo zusammen, liebe Grüße', '„Hallo zusammen“ ist kein Name');

console.log('C  Rücktausch und Sperre');
const pPaula = S.text(z, 'Hallo ' + PAULA + ',').match(/\[Name \d+\]/)[0];
const r1 = S.zuruecktauschen('pruefer-u1', 1, { text: 'Hallo ' + pPaula + ', danke für die Unterlagen.', an: '[E-Mail 1]' });
ok(r1.ok && r1.args.text === 'Hallo ' + PAULA + ', danke für die Unterlagen.', '„Hallo ' + pPaula + '“ → „Hallo ' + PAULA + '“');
ok(r1.ok && r1.args.an === MAIL, 'Mailadresse im Argument zurückgetauscht');
const r2 = S.zuruecktauschen('pruefer-u1', 1, { text: 'Hallo [Name 99]' });
ok(!r2.ok && /\[Name 99\] ist nicht mehr zuzuordnen/.test(r2.text), 'unbekannter Platzhalter [Name 99] abgewiesen');
const r3 = S.zuruecktauschen('pruefer-u1', 1, { text: 'Hallo [Name]' });
ok(!r3.ok, 'Einbahn-Platzhalter [Name] (aus der Unterlagen-Auswertung) abgewiesen');
const r4 = S.zuruecktauschen('pruefer-u1', 2, { text: 'Hallo ' + pPaula });
ok(!r4.ok, 'Zuordnung gilt nur für ihren Zugang (anderer Zugang: abgewiesen)');
const r5 = S.zuruecktauschen('pruefer-u1', 1, { betrag: 480000, text: 'ohne Platzhalter' });
ok(r5.ok && r5.args.betrag === 480000, 'Argumente ohne Platzhalter unverändert');
S._altern('pruefer-u1', 1, 1000 * 60 * 60 - 1000);
ok(S.zuruecktauschen('pruefer-u1', 1, { t: pPaula }).ok, 'nach 59 Minuten noch zuzuordnen (Zugriff verlängert)');
S._altern('pruefer-u1', 1, S.RUHE_MS + 1000);
const r6 = S.zuruecktauschen('pruefer-u1', 1, { text: 'Hallo ' + pPaula });
ok(!r6.ok && /nicht mehr zuzuordnen/.test(r6.text), 'nach 2 Stunden ohne Zugriff abgewiesen (Zuordnung abgelaufen)');

console.log('D  Strukturen und Stufen');
const z2 = S.zuordnung('pruefer-u2', 7);
const obj = S.struktur(z2, { id: 'b1c2d3e4-0000-4000-8000-000000000001', adresse: 'Hermannstraße 9', einheiten: [
  { nr: 1, mv_mieter: 'Erika Testfrau', kaltmiete: 520, wfl: 61.5 }, { nr: 2, mv_mieter: '', kaltmiete: 480 }],
  felder: [{ feld: 'mv_mieter', wert: 'Otto Erfunden' }, { feld: 'kp', wert: '480.000' }] }, { mieter: true });
ok(/^\[Mieter \d+\]$/.test(obj.einheiten[0].mv_mieter) && obj.einheiten[0].kaltmiete === 520 && obj.einheiten[0].wfl === 61.5, 'Mietername aus Feld mv_mieter → [Mieter n], Miete und Fläche bleiben');
ok(obj.einheiten[1].mv_mieter === '', 'leeres Mieterfeld bleibt leer');
ok(/^\[Mieter \d+\]$/.test(obj.felder[0].wert) && obj.felder[1].wert === '480.000', 'Feldliste {feld:mv_mieter, wert} ersetzt, Kaufpreis bleibt');
const hubJson = JSON.stringify({ mails: [{ id: 'm_1', von: { name: PAULA, email: MAIL }, betreff: 'Besichtigung', text: 'Hallo Herr ' + ERIK + ', Termin passt.' }],
  termine: [{ titel: 'Notar', teilnehmer: [PAULA, 'otto@example.test'] }] });
const hj = JSON.parse(S.textOderJson(z2, hubJson, { namenFelder: true, mieter: true }));
ok(/^\[Name \d+\]$/.test(hj.mails[0].von.name) && /^\[E-Mail \d+\]$/.test(hj.mails[0].von.email) && hj.mails[0].id === 'm_1', 'Hub-JSON: Absender und Mail ersetzt, id bleibt');
ok(hj.mails[0].text.indexOf(ERIK) < 0 && hj.mails[0].betreff === 'Besichtigung', 'Hub-JSON: Name im Mailtext ersetzt, Betreff bleibt');
ok(hj.termine[0].teilnehmer[0] === hj.mails[0].von.name && /^\[E-Mail \d+\]$/.test(hj.termine[0].teilnehmer[1]), 'Teilnehmer: gleicher Name = gleicher Platzhalter, Mail ersetzt');
const alt = process.env.MCP_SCHWAERZEN;
process.env.MCP_SCHWAERZEN = 'alles';
ok(S.stufe() === 'alles' && S.betroffen('mails_suchen', true) && S.betroffen('objekt_lesen', false), 'Stufe alles: Mails und Objektdaten betroffen');
process.env.MCP_SCHWAERZEN = 'dokumente';
ok(S.stufe() === 'dokumente' && !S.betroffen('mails_suchen', true) && !S.betroffen('termine', true) && S.betroffen('ablage_suchen', true)
  && S.betroffen('objekt_unterlagen', false) && !S.betroffen('objekt_lesen', false), 'Stufe dokumente: nur Datei/Ablage/Beleg/Unterlagen');
delete process.env.MCP_SCHWAERZEN;
ok(S.stufe() === 'alles', 'ohne Einstellung: Vorgabe alles');
if (alt != null) process.env.MCP_SCHWAERZEN = alt;
ok(!S._zuordnungen.size || [...S._zuordnungen.values()].every((v) => typeof v.zuletzt === 'number'), 'Zuordnung nur im Speicher (Map im Prozess)');
const src = (await import('node:fs')).readFileSync(path.join(WURZEL, 'backend/src/services/mcpSchwaerzen.js'), 'utf8');
ok(!/require\(['"]\.\.\/db\/pool|query\(/.test(src), 'mcpSchwaerzen.js spricht keine Datenbank an');

console.log('F  v5930 Belege und Verträge (dokument_lesen, belege_liste)');
{
  const z = S.zuordnung('beleg', 1);
  const RECHNUNG = { rechnung: { aussteller: ERIK, rechnungsdatum: '12.01.2025', rechnungsnummer: 'R-2025-0042',
    posten: [{ position: 'Austausch Umwälzpumpe, Herr ' + ERIK + ' vor Ort', kategorie: 'Erhaltungsaufwand / Reparatur', steuerjahr: 2025, betrag_brutto_eur: 950.5 },
      { position: 'Anfahrt und Material', steuerjahr: 2025, betrag_brutto_eur: 239.5 }], summe_brutto_eur: 1190, je_steuerjahr: { 2025: 1190 } },
    weitere: [{ aussteller: 'Stadtwerke Musterstadt GmbH', betrag_brutto_eur: 412.8 }, { aussteller: 'Finanzamt Musterstadt' }, { aussteller: 'Malerbetrieb ' + PAULA }],
    vertragsdaten: [{ einheit: 'Whg. 2', mv_mieter: PAULA, mv_beginn: '2024-03-01', mv_kaution: '1920', wohnflaeche_m2: 72.5,
      fruehere_vertraege: [{ mv_mieter: 'Erika Testfrau', kaltmiete: '590', abgelegt_am: '2024-02-28' }] }] };
  const aus = S.struktur(z, RECHNUNG, { mieter: true });
  const t = JSON.stringify(aus);
  ok(t.indexOf(ERIK) < 0 && t.indexOf(PAULA) < 0 && t.indexOf('Erika Testfrau') < 0, 'Rechnung und Vertrag: Aussteller als Person, Name im Posten, Mieter und Vormieter ersetzt');
  ok(/^\[Name \d+\]$/.test(aus.rechnung.aussteller) && /Herr \[Name \d+\] vor Ort/.test(aus.rechnung.posten[0].position) && aus.rechnung.aussteller === /\[Name \d+\]/.exec(aus.rechnung.posten[0].position)[0], 'gleicher Aussteller = gleicher Platzhalter im Kopf und im Posten');
  ok(aus.weitere[0].aussteller === 'Stadtwerke Musterstadt GmbH' && aus.weitere[1].aussteller === 'Finanzamt Musterstadt', 'Firma und Behörde als Aussteller bleiben lesbar');
  ok(/^\[Name \d+\]$/.test(aus.weitere[2].aussteller), 'Gewerk mit Personennamen (Einzelunternehmer) wird Platzhalter');
  ok(aus.rechnung.summe_brutto_eur === 1190 && aus.rechnung.posten[0].betrag_brutto_eur === 950.5 && aus.rechnung.rechnungsdatum === '12.01.2025'
    && aus.rechnung.rechnungsnummer === 'R-2025-0042' && aus.rechnung.je_steuerjahr['2025'] === 1190, 'Beträge, Summen, Datum, Rechnungsnummer und Steuerjahr unverändert');
  const v = aus.vertragsdaten[0];
  ok(/^\[Mieter \d+\]$/.test(v.mv_mieter) && v.mv_beginn === '2024-03-01' && v.mv_kaution === '1920' && v.wohnflaeche_m2 === 72.5 && /^\[Mieter \d+\]$/.test(v.fruehere_vertraege[0].mv_mieter), 'Vertrag: Mieter als Platzhalter, Beginn, Kaution, Fläche unverändert')
  const rt = S.zuruecktauschen('beleg', 1, { frage: 'Was hat ' + aus.rechnung.aussteller + ' berechnet?' });
  ok(rt.ok && rt.args.frage === 'Was hat ' + ERIK + ' berechnet?', 'Rücktausch des Aussteller-Platzhalters');
  const alt2 = process.env.MCP_SCHWAERZEN;
  process.env.MCP_SCHWAERZEN = 'dokumente';
  ok(S.betroffen('dokument_lesen', false) && S.betroffen('belege_liste', false), 'Stufe dokumente: dokument_lesen und belege_liste werden pseudonymisiert');
  if (alt2 == null) delete process.env.MCP_SCHWAERZEN; else process.env.MCP_SCHWAERZEN = alt2;
}

console.log('E  Gegenprobe am Prüfer (abgeschwächte Kopien des Moduls müssen ROT werden)');
{
  const fsm = await import('node:fs');
  const quelle = fsm.readFileSync(path.join(WURZEL, 'backend/src/services/mcpSchwaerzen.js'), 'utf8');
  const kopie = (name, ersetzen) => {
    const neu = ersetzen(quelle);
    if (neu === quelle) return null;
    const p = path.join(WURZEL, 'backend/src/services/_gegenprobe_' + name + '.js');
    fsm.writeFileSync(p, neu);
    try { delete require.cache[p]; return require(p); } finally { fsm.unlinkSync(p); }
  };
  const ohneTel = kopie('tel', (q) => q.replace('mindestZiffern: 8', 'mindestZiffern: 99'));
  ok(!!ohneTel && ohneTel.text(ohneTel.zuordnung('g', 1), 'Rückruf an +49 171 2345678').indexOf('2345678') >= 0, 'Gegenprobe: ohne Telefon-Regel bleibt die Nummer stehen (Punkt A würde ROT)');
  const ohneSperre = kopie('sperre', (q) => q.replace('if (offen.length) {', 'if (false) {'));
  ok(!!ohneSperre && ohneSperre.zuruecktauschen('g', 1, { t: 'Hallo [Name 99]' }).ok === true, 'Gegenprobe: ohne Sperre ginge [Name 99] hinaus (Punkt C würde ROT)');
  const ohneSchutz = kopie('schutz', (q) => q.replace("let t = s.replace(SCHUTZ,", "let t = s.replace(/(?!)/g,"));
  const LINK = 'Link https://app.example.test/ablage/paula.muster@example.test/datei';
  ok(!!ohneSchutz && ohneSchutz.text(ohneSchutz.zuordnung('g', 1), LINK) !== LINK, 'Gegenprobe: ohne Kennungsschutz würde ein Link angefasst (Punkt B würde ROT)');
  ok(S.text(S.zuordnung('g2', 1), LINK) === LINK, 'mit Kennungsschutz bleibt derselbe Link Zeichen für Zeichen');
}

console.log(fehler ? '\nROT: ' + fehler + ' von ' + n + ' Punkten' : '\nsauber (RC=0), ' + n + ' Punkte');
process.exit(fehler ? 1 : 0);
