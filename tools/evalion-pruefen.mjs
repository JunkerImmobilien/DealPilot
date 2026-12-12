#!/usr/bin/env node
/* tools/evalion-pruefen.mjs — v3540
 *
 * Prueft die Anbindung des unabhaengigen Gutachterpartners (Evalion, Partner Form API):
 *   A  Signatur: Kanonisierung und HMAC gegen eine UNABHAENGIGE Nachrechnung im Pruefer
 *      (die Doku hat kein Beispiel mit Secret und erwarteter Signatur), leerer Rumpf,
 *      multipart als exakte Bytes, Idempotency-Key nach Muster, keine Zugangsdaten im Code.
 *   B  Abbildung Objekt -> Formular (frontend/js/gutachterpartner-abbildung.js) am
 *      Lite-Beispiel der Doku (tools/evalion-beispiele/): Objektart, Adresse, Baujahr,
 *      Modernisierungen, visibleWhen, nur sichtbare Felder werden gesendet, Fehler feldgenau.
 *   C  Ohne Konfiguration: konfig() null, Aufruf 503 „nicht_konfiguriert“, die Route prueft
 *      Freigabe und Konfiguration VOR jedem Aufruf beim Partner.
 *   D  --live [--env=Datei] [--anzahl=1..3] [--formularweg] [--voll-entwurf [--voll-absenden]]: NUR gegen die TEST-Umgebung
 *      (Host mit „staging“): Formular lite + voll abrufen, N Ersteinschaetzungen anlegen und
 *      absenden, einen vollstaendigen Entwurf anlegen (ohne Absenden, ausser --voll-absenden).
 *      Anfragende Person „DealPilot Test“, Testadresse aus dem Demo-Objekt, Mail @example.com.
 *      Gibt Anfrage-IDs aus, nie Zugangsdaten.
 *
 *   node tools/evalion-pruefen.mjs
 *   node tools/evalion-pruefen.mjs --live --env=Dateien/Testunterlagen/evalion-test.env
 */
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const require = createRequire(import.meta.url);
const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (n) => { const a = process.argv.find((x) => x === '--' + n || x.startsWith('--' + n + '=')); return a ? (a.includes('=') ? a.split('=').slice(1).join('=') : true) : null; };

let fehler = 0, punkte = 0;
function pruefe(name, ok, info) { punkte++; if (!ok) fehler++; console.log((ok ? '  ok   ' : '  ROT  ') + name + (info && !ok ? '  -> ' + info : '')); }

/* Zugangsdaten fuer den Pruefer nie aus der Umgebung des Aufrufers erben (Teil C misst „ohne“) */
const ENV_ALT = {};
['EVALION_BASE_URL', 'EVALION_KEY_ID', 'EVALION_SECRET'].forEach((k) => { ENV_ALT[k] = process.env[k]; delete process.env[k]; });
const ev = require(path.join(WURZEL, 'backend/src/services/evalionClient.js'));
const A = require(path.join(WURZEL, 'frontend/js/gutachterpartner-abbildung.js'));

/* ── A Signatur ─────────────────────────────────────────────────────── */
console.log('A  Signatur (Kanonisierung, HMAC, Rumpf)');
const LEER = crypto.createHash('sha256').update('').digest('hex');
pruefe('SHA-256 des leeren Rumpfs', ev.LEER_SHA256 === LEER && ev.sha256Hex(Buffer.alloc(0)) === LEER);
const k0 = { keyId: 'pruef-key', secret: 'pruef-secret-nicht-echt' };
const koepfe = ev.signaturKoepfe(k0, 'get', '/api/v1/partner/forms/remaining-useful-life-lite', Buffer.alloc(0), 1763290000);
const kanonErwartet = 'GET\n/api/v1/partner/forms/remaining-useful-life-lite\n1763290000\n' + LEER;
pruefe('kanonisch = METHODE\\nPFAD\\nZEIT\\nSHA, ohne Zeilenende', ev.kanonisch('get', '/api/v1/partner/forms/remaining-useful-life-lite', 1763290000, LEER) === kanonErwartet);
const sigErwartet = crypto.createHmac('sha256', 'pruef-secret-nicht-echt').update(kanonErwartet).digest('base64');
pruefe('Signatur = base64(HMAC_SHA256(secret, kanonisch))', koepfe['X-Evalion-Signature'] === sigErwartet, koepfe['X-Evalion-Signature']);
pruefe('vier Kopfzeilen, Zeitstempel in Sekunden', koepfe['X-Evalion-Key-Id'] === 'pruef-key' && koepfe['X-Evalion-Timestamp'] === '1763290000'
  && koepfe['X-Evalion-Content-SHA256'] === LEER && Object.keys(koepfe).length === 4);
const jetzt = ev.signaturKoepfe(k0, 'GET', '/x', null)['X-Evalion-Timestamp'];
pruefe('Zeitstempel aus der Serverzeit (±2 s)', Math.abs(Number(jetzt) - Date.now() / 1000) < 2);
const json = Buffer.from(JSON.stringify({ form: { type: 'remaining-useful-life-lite' }, data: { a: 'ä' } }), 'utf8');
pruefe('Inhalts-SHA ueber die exakten UTF-8-Bytes', ev.signaturKoepfe(k0, 'POST', '/p', json, 1)['X-Evalion-Content-SHA256'] === crypto.createHash('sha256').update(json).digest('hex'));
const mp = ev.multipart({ fieldId: 'construction.energyCertificateFile', documentCategory: '' }, { puffer: Buffer.from('%PDF-1.4 test'), name: 'Energieausweis Ä.pdf', mime: 'application/pdf' });
const mpText = mp.rumpf.toString('latin1');
pruefe('multipart: Feld fieldId, Datei „file“, leere Felder weggelassen, Grenze im Typ',
  /name="fieldId"\r\n\r\nconstruction\.energyCertificateFile\r\n/.test(mpText) && /name="file"; filename="Energieausweis _.pdf"/.test(mpText)
  && !/documentCategory/.test(mpText) && mp.typ.indexOf(mpText.slice(2, mpText.indexOf('\r\n'))) > 0);
const idem = ev.idemSchluessel('dp-absenden');
pruefe('Idempotency-Key nach Vertrag (^[A-Za-z0-9._:-]+$, ≤ 120)', /^[A-Za-z0-9._:-]+$/.test(idem) && idem.length <= 120 && idem !== ev.idemSchluessel('dp-absenden'));
const quelltexte = ['backend/src/services/evalionClient.js', 'backend/src/routes/gutachterpartner.js', 'frontend/js/gutachterpartner.js', 'frontend/js/gutachterpartner-abbildung.js']
  .map((f) => fs.readFileSync(path.join(WURZEL, f), 'utf8')).join('\n');
pruefe('kein Secret/Key im Code, Zugang nur aus process.env', !/EVALION_SECRET\s*[:=]\s*['"][^'"]{8,}/.test(quelltexte) && /process\.env\.EVALION_SECRET/.test(quelltexte));
pruefe('Secret nie im Log (kein console.* mit secret)', !/console\.[a-z]+\([^)]*secret/i.test(quelltexte));
pruefe('Frontend kennt kein Secret und keinen Anbieter-Host', !/EVALION|evalion\.net/i.test(fs.readFileSync(path.join(WURZEL, 'frontend/js/gutachterpartner.js'), 'utf8')));
const f401 = ev.fehlerText({ status: 401, zeitabweichung_s: 412, body: { code: 'authentication_failed', message: 'Partner authentication failed.' } });
pruefe('401 nennt Zeitabweichung und Schluessel als Ursache', /5 Minuten/.test(f401.error) && /412 s/.test(f401.error) && f401.code === 'authentication_failed');
/* auth-401-handler.js haelt „401“ in der Meldung fuer eine abgelaufene DealPilot-Sitzung und meldet ab (gemessen 16.11.2026) */
const h401 = fs.readFileSync(path.join(WURZEL, 'frontend/js/auth-401-handler.js'), 'utf8');
pruefe('Fehlertext ohne „401“ (sonst meldet auth-401-handler.js den Nutzer ab)', /\\b401\\b/.test(h401) && !/\b401\b/.test(f401.error)
  && !/\b401\b/.test(ev.fehlerText({ status: 400, body: { message: 'HTTP 401 upstream' } }).error), f401.error);
const fNeutral = ev.fehlerText({ status: 400, body: { code: 'validation_failed', message: 'Evalion konnte das nicht prüfen', errors: [{ path: 'x', message: 'bei Evalion' }] } });
pruefe('Fehlertexte ohne Anbieternamen, feldgenau', !/evalion/i.test(JSON.stringify(fNeutral)) && fNeutral.felder.length === 1 && fNeutral.felder[0].path === 'x');

/* ── B Abbildung ────────────────────────────────────────────────────── */
console.log('B  Abbildung Objekt -> Formular (Lite-Beispiel der Doku)');
const lite = JSON.parse(fs.readFileSync(path.join(WURZEL, 'tools/evalion-beispiele/form-definition-remaining-useful-life-lite.json'), 'utf8')).data;
const etw = { objart: 'ETW', str: 'Ravensberger Weg', hnr: '38', plz: '33602', ort: 'Bielefeld', baujahr: '1965', wfl: '72,5',
  mod: { dach: '10 - 20 Jahre', fenster: '< 5 Jahre', heizung: 'Keine/Nie', grundriss: '5 - 10 Jahre' } };
const nutzer = { vorname: 'DealPilot', nachname: 'Test', email: 'dealpilot-test@example.com' };
const v = A.vorbelegen(lite, etw, nutzer);
pruefe('Objektart ETW -> apartment', A.holen(v, 'property.type') === 'apartment', A.holen(v, 'property.type'));
pruefe('Beschreibung (Pflicht bei apartment) als Freitext', /^Eigentumswohnung, ca\. 73 m²/.test(A.holen(v, 'property.description') || ''), A.holen(v, 'property.description'));
pruefe('Baujahr als Zahl', A.holen(v, 'property.constructionYear') === 1965);
pruefe('Adresse: nur Felder der Definition (Straße, Ort)', A.holen(v, 'property.address.streetName') === 'Ravensberger Weg' && A.holen(v, 'property.address.city') === 'Bielefeld'
  && A.holen(v, 'property.address.postalCode') === undefined, JSON.stringify(A.holen(v, 'property.address')));
pruefe('Dach „10 - 20 Jahre“ -> fifteenToTwentyYears (vorsichtig)', A.holen(v, 'modernizations.roof') === 'fifteenToTwentyYears', A.holen(v, 'modernizations.roof'));
pruefe('anfragende Person: Vorname, E-Mail', A.holen(v, 'requester.firstName') === 'DealPilot' && A.holen(v, 'requester.email') === 'dealpilot-test@example.com');
const vMfh = A.vorbelegen(lite, { objart: 'MFH', baujahr: '1880' }, {});
pruefe('MFH -> apartmentBuilding, keine Beschreibung', A.holen(vMfh, 'property.type') === 'apartmentBuilding' && A.holen(vMfh, 'property.description') === undefined);
const vZfh = A.vorbelegen(lite, { objart: 'ZFH' }, {});
pruefe('ZFH: Lite kennt twoFamilyHouse nicht -> singleFamilyHouse', A.holen(vZfh, 'property.type') === 'singleFamilyHouse', A.holen(vZfh, 'property.type'));
const vBuero = A.vorbelegen(lite, { objart: 'BUERO' }, {});
pruefe('Büro -> commercialProperty + Beschreibung aus den Optionen', A.holen(vBuero, 'property.type') === 'commercialProperty' && A.holen(vBuero, 'property.description') === 'Büro / Bank / Praxis', A.holen(vBuero, 'property.description'));
pruefe('Baujahr außerhalb 1800–heute wird nicht gesetzt', A.holen(A.vorbelegen(lite, { objart: 'EFH', baujahr: '1750' }, {}), 'property.constructionYear') === undefined);
pruefe('Modernisierungsstufen: alle sechs DealPilot-Werte abgebildet', ['Keine/Nie', '> 20 Jahre', '10 - 20 Jahre', '5 - 10 Jahre', '< 5 Jahre', 'Kernsanierung']
  .every((x) => /^(none|moreThanTwentyYears|fifteenToTwentyYears|fiveToTenYears|fiveYears)$/.test(A.MOD_STUFE[x])));
const desc = A.felder(lite)[0].fields.filter((f) => f.id === 'property.description');
pruefe('visibleWhen: Freitext nur bei apartment, Auswahl nur bei Gewerbe/Sonstiges',
  A.sichtbar(desc[0], { property: { type: 'apartment' } }) && !A.sichtbar(desc[0], { property: { type: 'singleFamilyHouse' } })
  && A.sichtbar(desc[1], { property: { type: 'other' } }) && !A.sichtbar(desc[1], { property: { type: 'apartment' } }));
const ren = A.felder(lite).find((g) => g.id === 'renovation').fields.find((f) => f.id === 'renovation.year');
const ges = A.sammeln(lite, { 'renovation.hasRenovations': 'no', 'renovation.year': '2018', 'property.constructionYear': '1.965' });
pruefe('nur sichtbare Felder werden gesendet (Jahr der Kernsanierung bei „no“ weg)', ges.renovation && ges.renovation.hasRenovations === 'no' && ges.renovation.year === undefined && !A.sichtbar(ren, ges));
pruefe('Zahlen nach Schema (integer): „1.965“ -> 1965', ges.property.constructionYear === 1965, ges.property.constructionYear);
const ges2 = A.sammeln(lite, { 'renovation.hasRenovations': 'yes', 'renovation.year': '2018' });
pruefe('sichtbar bei „yes“: Jahr als Zahl', ges2.renovation.year === 2018);
const vf = JSON.parse(fs.readFileSync(path.join(WURZEL, 'tools/evalion-beispiele/validation-error-response.json'), 'utf8'));
const zu = A.fehlerZuordnen(lite, vf.errors);
pruefe('Fehler der Doku feldgenau zugeordnet (Baujahr am Feld)', zu.jeFeld['property.constructionYear'] && zu.jeFeld['property.constructionYear'].length === 1);
pruefe('Fehler zu unbekanntem Feld bleibt allgemein sichtbar', A.fehlerZuordnen(lite, [{ path: 'irgendwas.neu', message: 'm' }]).allgemein.length === 1);
pruefe('JSON Logic: and/or/!/in auf Zeichenkette', A.logik({ and: [{ '==': [1, 1] }, { or: [false, { in: ['b', 'abc'] }] }, { '!': [false] }] }, {}) === true);
pruefe('Name teilen: „Max Mustermann (Test)“', JSON.stringify(A.nameTeilen('Max Mustermann (Test)')) === '{"vorname":"Max","nachname":"Mustermann"}');
pruefe('Straße teilen: „Hermannstraße 9a“', JSON.stringify(A.strasseTeilen('Hermannstraße 9a')) === '{"str":"Hermannstraße","hnr":"9a"}');

/* ── C Ohne Konfiguration ───────────────────────────────────────────── */
console.log('C  Ohne Konfiguration');
pruefe('konfig() ohne Variablen = null', ev.konfig() === null);
process.env.EVALION_BASE_URL = 'http://unsicher.example'; process.env.EVALION_KEY_ID = 'k'; process.env.EVALION_SECRET = 's';
pruefe('konfig() nur mit https', ev.konfig() === null);
process.env.EVALION_BASE_URL = 'https://partner-api-staging.evalion.net/';
pruefe('Umgebung aus dem Host: staging = test', ev.konfig() && ev.konfig().umgebung === 'test' && ev.konfig().base === 'https://partner-api-staging.evalion.net');
process.env.EVALION_BASE_URL = 'https://partner-api.evalion.net';
pruefe('Umgebung aus dem Host: partner-api = produktion', ev.konfig() && ev.konfig().umgebung === 'produktion');
['EVALION_BASE_URL', 'EVALION_KEY_ID', 'EVALION_SECRET'].forEach((k) => delete process.env[k]);
const r503 = await ev.aufruf('GET', '/api/v1/partner/forms/remaining-useful-life-lite');
pruefe('Aufruf ohne Konfiguration: 503 nicht_konfiguriert, kein Netz', r503.status === 503 && r503.body.code === 'nicht_konfiguriert' && r503.ms === 0);
const route = fs.readFileSync(path.join(WURZEL, 'backend/src/routes/gutachterpartner.js'), 'utf8');
const adminRoute = fs.readFileSync(path.join(WURZEL, 'backend/src/routes/adminGutachtenAuftraege.js'), 'utf8');
const iStatus = route.indexOf("router.get('/status'"), iTor = route.indexOf("code: 'nicht_konfiguriert'"), iForm = route.indexOf("router.get('/formular/");
pruefe('Route: /status vor dem Tor, Tor (Freigabe + Konfiguration) vor allen Partner-Aufrufen', iStatus > 0 && iTor > iStatus && iForm > iTor && /nicht_freigeschaltet/.test(route));
pruefe('Route: vollständige Anfrage nur mit kostenpflichtig_bestaetigt === true', /kostenpflichtig_bestaetigt !== true/.test(route));
pruefe('Route: jeder Partner-Aufruf protokolliert', (route.match(/await protokoll\(/g) || []).length >= 6);
const idx = fs.readFileSync(path.join(WURZEL, 'backend/src/index.js'), 'utf8');
pruefe('index.js montiert /api/v1/gutachterpartner', /app\.use\('\/api\/v1\/gutachterpartner', require\('\.\/routes\/gutachterpartner'\)\)/.test(idx));
const mig = fs.readdirSync(path.join(WURZEL, 'backend/migrations')).filter((f) => /gutachterpartner/.test(f));
pruefe('Migration gutachter_anfragen/gutachter_aufrufe vorhanden', mig.length === 1 && /gutachter_aufrufe/.test(fs.readFileSync(path.join(WURZEL, 'backend/migrations', mig[0]), 'utf8')));

/* ── E Live-Definitionen (abgelegt 08.12.2026, Revision 2026-12-01.2; die vom 16.11. liegen als *-20261116.json daneben) ── */
console.log('E  Live-Definitionen lite + voll (tools/evalion-beispiele/live-definition-*.json)');
/* Felder, die DealPilot bewusst NICHT vorbelegt — mit Grund. Jedes andere Feld braucht eine Regel. */
const BEWUSST_LEER = {
  'property.description': 'nur ETW/Gewerbe, Regel vorhanden (sichtbar je Objektart)',
  'modernizations.floorPlan.scopeOfChanges': 'Umfang kennt DealPilot nicht',
  'modernizations.remarks': 'Freitext', 'renovation.year': 'Jahr der Kernsanierung kennt DealPilot nicht', 'renovation.description': 'Freitext',
  'construction.renovationsYearOfRenovations': 'Jahr kennt DealPilot nicht', 'construction.renovationsExplainRenovations': 'Freitext',
  'valuation.valuationDateComments': 'Freitext', 'objectDetails.propertyCommercialArea': 'Gewerbefläche führt DealPilot nicht',
  'objectDetails.propertyMonument': 'Denkmalschutz führt DealPilot nicht (N162)', 'objectDetails.propertyDefectRemarks': 'Freitext',
  'objectDetails.propertyFeaturesRemarks': 'Freitext', 'objectDetails.propertyDataNotes': 'Freitext',
  'construction.constructionType': 'Bauweise führt DealPilot nicht', 'construction.innerWalls': 'nicht im Objekt', 'construction.constructionCeilingType': 'nicht im Objekt',
  'construction.stairs': 'nicht im Objekt', 'construction.constructionWindowFrameType': 'Rahmen nicht im Objekt', 'construction.electricity': 'nicht im Objekt',
  'construction.energyCertificateFile': 'Datei wählt der Nutzer', 'construction.constructionRemarks': 'Freitext',
  'owner.ownerDetailsData': 'Personendaten Dritter nie vorbelegt', 'agreement.paymentType': 'Entscheidung des Nutzers',
  'agreement.addonService': 'Entscheidung des Nutzers (kostet)', 'agreement.taxPlausibilityCheckService': 'Entscheidung des Nutzers (kostet)',
  'agreement.acceptInitialAssessmentPrivacy': 'Zustimmung nur durch den Nutzer', 'agreement.acceptPrivacy': 'Zustimmung nur durch den Nutzer',
  'agreement.acceptTerms': 'Zustimmung nur durch den Nutzer', 'agreement.acceptServiceWithdrawalTerms': 'Zustimmung nur durch den Nutzer',
  'agreement.generalComments': 'Freitext', 'requester.acceptPrivacy': 'Zustimmung nur durch den Nutzer', 'requester.acceptTerms': 'Zustimmung nur durch den Nutzer',
  /* v6900 · neu in Revision 2026-12-01.2 */
  'files': 'Datei wählt der Nutzer', 'frontViewPhoto': 'Foto wählt der Nutzer', 'agreement.acceptOffer': 'Vereinbarung setzt das Backend (Zustimmung des Nutzers im Bestellschritt)',
  'agreement.acceptInitialAssessmentMarketingConsent': 'Werbeeinwilligung nie vorbelegt', 'agreement.discountCode': 'Partnercode setzt das Backend aus dem Kundencode (DEALPILOT5 → Junker5)'
};
const OBJ_TEST = { objart: 'MFH', str: 'Ravensberger Weg', hnr: '38', plz: '33719', ort: 'Bielefeld', baujahr: '1978', wfl: '606', einheiten: '8', nhk_geschosse: '1',
  nhk_dach: '3', eq_floor: 'TEPPICH_LAMINAT', eq_windows: 'ZWEIFACHVERGLASUNG', eq_roof: 'DACHPFANNEN', eq_heating: 'ZENTRALHEIZUNG', eq_bath: 'MIT_FENSTER',
  eq_guest_wc: 'GAESTE_WC', bad_anz: '8', balkon_flae: '24', inv_pv: '9000', ds2_energie: 'A+', kaufdat: '2020-04-01', eig_struktur: 'allein',
  mod: { dach: 'Keine/Nie', fenster: '10 - 20 Jahre', leitungen: 'Keine/Nie', heizung: '5 - 10 Jahre', aussenwand: 'Keine/Nie', baeder: '> 20 Jahre', innenausbau: 'Keine/Nie', grundriss: 'Keine/Nie' } };
const NUTZER_TEST = { vorname: 'DealPilot', nachname: 'Test', email: 'dealpilot-test@example.com', telefon: '+491700000000', firma: 'DealPilot Test', str: 'Musterstraße', hnr: '1', plz: '33602', ort: 'Bielefeld' };
for (const art of ['lite', 'voll']) {
  const datei = path.join(WURZEL, 'tools/evalion-beispiele/live-definition-' + art + '.json');
  if (!fs.existsSync(datei)) { pruefe('Live-Definition ' + art + ' abgelegt', false, datei); continue; }
  const d = JSON.parse(fs.readFileSync(datei, 'utf8')).data;
  const engl = [], unbek = [], ohneRegel = [];
  A.felder(d).forEach((g) => g.fields.forEach((f) => {
    const p = A.feldPfad(f);
    A.optionen(f, d.schema).forEach((o) => { const t = A.optionText(p, o); if (t.unbekannt) unbek.push(p + ':' + o.value); if (/^[a-z]+[A-Z][A-Za-z]*$/.test(t.text) || (/^[a-z]+$/.test(t.text) && t.text === o.value)) engl.push(p + ':' + t.text); });
    /* v6900 · versteckte Felder des Partners (Geokodierung) zeigt die Oberfläche nicht, sie brauchen keine Regel */
    if (!(f.hidden === true || f.inputType === 'hidden') && !BEWUSST_LEER[p] && !A.REGELN.some((r) => r[0].test(p))) ohneRegel.push(p);
  }));
  /* Unterfelder der Liste (Eigentuemer) */
  const items = (A.schemaAn(d.schema, 'owner.ownerDetailsData') || {}).items;
  if (items) Object.keys(items.properties || {}).forEach((u) => { if (!A.UNTERFELD[u]) ohneRegel.push('owner.ownerDetailsData.' + u + ' (Beschriftung)'); });
  pruefe(art + ': jede Option hat einen deutschen Text (keine unbekannte)', unbek.length === 0, unbek.join(' '));
  pruefe(art + ': keine englische Option im UI', engl.length === 0, engl.slice(0, 8).join(' '));
  pruefe(art + ': jedes Feld hat eine Vorbelege-Regel oder einen Grund, leer zu bleiben', ohneRegel.length === 0, ohneRegel.join(' '));
  const v = A.vorbelegenMitHerkunft(d, OBJ_TEST, NUTZER_TEST);
  const erw = { 'property.type': 'apartmentBuilding', 'property.constructionYear': 1978, 'modernizations.windowsAndExternalDoors': 'fifteenToTwentyYears',
    'modernizations.heatingSystem': 'fiveToTenYears', 'modernizations.bathroom': 'moreThanTwentyYears', 'property.address.postalCode': '33719',
    'requester.companyName': 'DealPilot Test', 'requester.address.city': 'Bielefeld' };
  if (art === 'voll') Object.assign(erw, { 'valuation.valuationDate': '2020-04-01', 'objectDetails.propertyArea': 606, 'objectDetails.propertyNumberOfUnits': 8,
    'objectDetails.propertyNumberOfBathrooms': 8, 'objectDetails.propertyNumberOfFullFloors': 2, 'objectDetails.propertyBasement': 'fullBasement',
    'construction.constructionGlazingType': ['twoWay'], 'construction.constructionRoofShape': 'flatRoof', 'construction.constructionRoofCovering': 'clayBricks',
    'construction.constructionHeatingType': 'gasCentral', 'construction.sanitary': ['guestToilet'], 'construction.balcony': 'available',
    'construction.renewableEnergies': 'photovoltaics', 'construction.energyCertificate': 'available', 'construction.energyEfficiencyClass': 'A',
    'construction.hasRenovations': 'no', 'owner.ownershipType': 'soleOwner', 'agreement.desiredProducts': 'noAssessment', 'agreement.leadSource': 'other' });
  else Object.assign(erw, { 'renovation.hasRenovations': 'no', 'requester.leadSource': 'other', 'requester.leadSourceDetails': 'DealPilot' });
  const ab = Object.keys(erw).filter((p) => JSON.stringify(A.holen(v.data, p)) !== JSON.stringify(erw[p])).map((p) => p + '=' + JSON.stringify(A.holen(v.data, p)) + ' statt ' + JSON.stringify(erw[p]));
  pruefe(art + ': Vorbelegung aus dem Testobjekt (' + Object.keys(erw).length + ' Felder)', ab.length === 0, ab.join(' · '));
  pruefe(art + ': Zustimmungen nie vorbelegt', !JSON.stringify(v.data).includes('accept'));
  pruefe(art + ': jede Vorbelegung trägt ihre Herkunft', Object.keys(v.herkunft).length > 0 && Object.values(v.herkunft).every((h) => h.quelle && /^(objekt|abgeleitet|konto)$/.test(h.art)));
  const ges = A.sammeln(d, (() => { const w = {}; A.felder(d).forEach((g) => g.fields.forEach((f) => { const p = A.feldPfad(f); const x = A.holen(v.data, p); if (x !== undefined) w[p] = x; })); return w; })());
  pruefe(art + ': Vorbelegung übersteht sammeln() (Typen, Sichtbarkeit)', ges.property && ges.property.constructionYear === 1978 && (art === 'lite' || (ges.objectDetails && ges.objectDetails.propertyNumberOfUnits === 8)));
}
pruefe('Modernisierung: alle sechs Stufen deutsch', ['fiveYears', 'fiveToTenYears', 'tenToFifteenYears', 'fifteenToTwentyYears', 'moreThanTwentyYears', 'none']
  .every((x) => /^(vor|nie)/.test(A.optionText('modernizations.roof', { value: x, label: x }).text)));
pruefe('echte deutsche Beschriftung des Partners gewinnt', A.optionText('property.type', { value: 'apartment', label: 'Wohnung' }).text === 'Wohnung');
pruefe('unbekannter Schlüssel: lesbar, als „weitere Angabe“ markiert', A.optionText('x.y', { value: 'newThing', label: 'newThing' }).text === 'weitere Angabe (new thing)');
for (const datei of ['live-definition-voll-20261116.json', 'live-definition-voll.json']) {
  pruefe('Pflichtfeld nach Bedingung (Energieklasse nur mit Ausweis), ' + datei, (() => { const d = JSON.parse(fs.readFileSync(path.join(WURZEL, 'tools/evalion-beispiele/' + datei), 'utf8')).data;
    return A.pflicht(d, 'construction.energyEfficiencyClass', { construction: { energyCertificate: 'available' } }) && !A.pflicht(d, 'construction.energyEfficiencyClass', { construction: { energyCertificate: 'notAvailable' } })
      && A.pflicht(d, 'objectDetails.propertyMonument', {}) && !A.pflicht(d, 'valuation.valuationDateComments', {}); })());
}
/* v6900 · Revision 2026-12-01.2: bedingte Pflicht im obersten schema.allOf (gemessen 08.12.2026, Sachsenstraße: Partner lehnte ab, UI meldete „alle gefüllt“) */
{
  const dN = JSON.parse(fs.readFileSync(path.join(WURZEL, 'tools/evalion-beispiele/live-definition-voll.json'), 'utf8')).data;
  const dL = JSON.parse(fs.readFileSync(path.join(WURZEL, 'tools/evalion-beispiele/live-definition-lite.json'), 'utf8')).data;
  pruefe('Revision 2026-12-01.2 abgelegt (Bedingungen im obersten allOf)', dN.metadata.revision === '2026-12-01.2' && (dN.schema.allOf || []).length >= 8 && !(A.schemaAn(dN.schema, 'construction') || {}).allOf);
  pruefe('Wurzel-Bedingung: Sanierungsjahr nur mit Sanierung', A.pflicht(dN, 'construction.renovationsYearOfRenovations', { construction: { hasRenovations: 'yes' } })
    && !A.pflicht(dN, 'construction.renovationsYearOfRenovations', { construction: { hasRenovations: 'no' } }) && !A.pflicht(dN, 'construction.renovationsYearOfRenovations', {}));
  pruefe('Wurzel-Bedingung: Eigentümerdaten nur bei Miteigentum/Nichteigentümer', A.pflicht(dN, 'owner.ownerDetailsData', { owner: { ownershipType: 'notSoleOwner' } })
    && !A.pflicht(dN, 'owner.ownerDetailsData', { owner: { ownershipType: 'soleOwner' } }));
  pruefe('Wurzel-Bedingung: Umfang Grundriss nur mit Grundrissänderung (verschachtelt, drei Ebenen)', A.pflicht(dN, 'modernizations.floorPlan.scopeOfChanges', { modernizations: { floorPlan: { age: 'fiveYears' } } })
    && !A.pflicht(dN, 'modernizations.floorPlan.scopeOfChanges', { modernizations: { floorPlan: { age: 'none' } } }));
  pruefe('Wurzel-Bedingung lite: Beschreibung nur bei Wohnung/Gewerbe, Sanierungsjahr nur mit Sanierung', A.pflicht(dL, 'property.description', { property: { type: 'apartment' } })
    && !A.pflicht(dL, 'property.description', { property: { type: 'singleFamilyHouse' } }) && A.pflicht(dL, 'renovation.year', { renovation: { hasRenovations: 'yes' } }) && !A.pflicht(dL, 'renovation.year', { renovation: { hasRenovations: 'no' } }));
  /* Gegenprobe: ohne die Wurzel-Auswertung (nur Elternknoten) bliebe die Energieklasse frei - genau der gemessene Fehler */
  const nurEltern = (d, pfad) => { const t = pfad.split('.'), l = t.pop(); const e = A.schemaAn(d.schema, t.join('.')); return !!(e && ((e.required || []).includes(l) || (e.allOf || []).some((x) => x.then && (x.then.required || []).includes(l)))); };
  pruefe('Gegenprobe: reine Elternknoten-Prüfung übersieht die Energieklasse in 2026-12-01.2', nurEltern(dN, 'construction.energyEfficiencyClass') === false && A.pflicht(dN, 'construction.energyEfficiencyClass', { construction: { energyCertificate: 'available' } }) === true);
  const uiQ = fs.readFileSync(path.join(WURZEL, 'frontend/js/gutachterpartner.js'), 'utf8');
  const versteckt = A.felder(dN).flatMap((g) => g.fields).filter((f) => f.hidden === true || f.inputType === 'hidden').map((f) => A.feldPfad(f));
  pruefe('versteckte Partnerfelder (Geokodierung) erscheinen nicht als Eingabe', versteckt.includes('property.address.latitude') && uiQ.includes('function verdeckt(f)') && uiQ.includes('if (ohneEingabe(f)) return;'));
}
const dir = ev.liteZuDirekt({ property: { type: 'commercialProperty', description: 'Büro / Bank / Praxis', constructionYear: 1984, address: { streetName: 'A', streetNumber: '1', postalCode: '10115', city: 'Berlin', country: 'DE' } },
  modernizations: { roof: 'none' }, renovation: { hasRenovations: 'no' }, requester: { title: 'company', companyName: 'X', firstName: 'a', lastName: 'b', email: 'e@example.com', phoneNumber: '1', acceptPrivacy: true, leadSource: 'other', address: { city: 'Berlin' } } }, 'k1');
pruefe('Direktweg: Rumpf nach Direct-API (Adresse flach, requestDetails, Gewerbe-Schlüssel, ohne Formular-Zusätze)', dir.idempotencyKey === 'k1' && dir.property.streetName === 'A' && !dir.property.address
  && dir.property.description === 'officeBankPractice' && dir.requestDetails.constructionYear === 1984 && dir.requestDetails.modernizations.roof === 'none'
  && dir.requester.leadSource === undefined && dir.requester.acceptPrivacy === undefined && dir.requester.address.city === 'Berlin', JSON.stringify(dir));
pruefe('Direktweg: Fehlerpfade zurück ins Formular', ev.pfadVonDirekt('requestDetails.constructionYear') === 'property.constructionYear' && ev.pfadVonDirekt('property.postalCode') === 'property.address.postalCode'
  && ev.pfadVonDirekt('requestDetails.modernizations.roof') === 'modernizations.roof' && ev.pfadVonDirekt('requester.email') === 'requester.email');
pruefe('Direktweg: alle zwölf Gewerbe-Beschreibungen haben einen Schlüssel', Object.keys(ev.GEWERBE_SCHLUESSEL).length === 12);
process.env.EVALION_LITE_WEG = 'formular'; const wegF = ev.liteWegDirekt(); delete process.env.EVALION_LITE_WEG;
pruefe('Direktweg ist Standard, EVALION_LITE_WEG=formular schaltet zurück', ev.liteWegDirekt() === true && wegF === false);
pruefe('Route: Ersteinschätzung über den Direktweg, Anfragender aus mitAuftraggeber', /liteWegDirekt\(\)\) return liteDirekt/.test(route) && route.includes("const data = mitAuftraggeber(b.art,"));
const ui = fs.readFileSync(path.join(WURZEL, 'frontend/js/gutachterpartner.js'), 'utf8');
/* v3580 · Reiter wie der RND-Rechner (rnd-wizard.js): dieselben Klassen */
const wiz = fs.readFileSync(path.join(WURZEL, 'frontend/js/rnd-wizard.js'), 'utf8');
const BAUSTEINE = ['rnd-wiz-overlay rnd-hub', 'rnd-wiz-modal', 'rnd-wiz-header', 'rnd-wiz-close', 'rnd-wiz-steps rnd-hub-schritte', 'rnd-hub-balken', 'rnd-wiz-progress-bar',
  'rnd-wiz-body', 'rnd-wiz-footer rnd-hub-nav', 'rnd-wiz-btn rnd-wiz-btn-sec rnd-hub-zurueck', 'rnd-wiz-counter', 'rnd-wiz-btn rnd-wiz-btn-pri rnd-hub-weiter', 'rnd-hub-nr', 'rnd-hub-kurz'];
const fehltBau = BAUSTEINE.filter((k) => !(wiz.includes(k) && ui.includes(k)));
pruefe('UI: Fenster aus den Bausteinen des RND-Rechners (' + BAUSTEINE.length + ' Klassen in beiden Dateien)', fehltBau.length === 0, fehltBau.join(', '));
pruefe('UI: Karten und Felder wie im RND-Rechner (rnd-hub-karte, rnd-hub-h, rnd-wiz-field, rnd-hub-chip)', ['rnd-hub-karte', 'rnd-hub-h', 'rnd-wiz-grid rnd-hub-felder', 'rnd-wiz-field', 'rnd-hub-chip'].every((k) => ui.includes(k)));
const reiterBlock = ui.slice(ui.indexOf('var REITER = {'), ui.indexOf('function reiterBauen'));
for (const art of ['lite', 'voll']) {
  const d = JSON.parse(fs.readFileSync(path.join(WURZEL, 'tools/evalion-beispiele/live-definition-' + art + '.json'), 'utf8')).data;
  const teil = reiterBlock.slice(reiterBlock.indexOf(art + ': ['), art === 'lite' ? reiterBlock.indexOf('voll: [') : undefined);
  const ohne = A.felder(d).map((g) => g.id).filter((g) => !teil.includes("'" + g + "'"));
  const n = (teil.match(/kurz:/g) || []).length;
  pruefe(art + ': jede Gruppe der Live-Definition hat ihren Reiter (' + n + ' Reiter)', ohne.length === 0 && n >= 3, ohne.join(' '));
}
pruefe('UI: offene Pflichtangaben je Reiter gezählt', /offeneJeReiter/.test(ui) && /data-offen/.test(ui));
pruefe('UI: unsere AfA = 100 ÷ RND ist die Hauptzahl, die des Partners nur als Information',
  ui.includes('function unsereAfa(rnd) { var n = Math.round(Number(rnd)); return n > 0 ? 100 / n : null; }') && ui.includes("' nennt ' + zahl(partner, 2)"));
const afaE = fs.readFileSync(path.join(WURZEL, 'frontend/js/afa-eigen.js'), 'utf8');
pruefe('Übernahme setzt 100 ÷ RND (afa-eigen.js setzen)', afaE.includes("el('afa_eigen').value = fmt(100 / n, 2)") && ui.includes('DpAfaEigen.setzen(n,'));
pruefe('Marke gutachten.org nach außen, kein Firmenname im UI', ui.includes("var MARKE = 'gutachten.org'") && !/evalion/i.test(ui) && A.neutral('Evalion') === 'gutachten.org' && ev.neutral('Evalion') === 'gutachten.org');
const logoDatei = path.join(WURZEL, 'frontend/img/partner/gutachten-org.svg');
const logoText = fs.existsSync(logoDatei) ? fs.readFileSync(logoDatei, 'utf8') : '';
pruefe('Logo: offizielles SVG abgelegt, Quelle im Code vermerkt, ohne Skript', /^<svg/.test(logoText) && !/<script|onload=/i.test(logoText) && ui.includes('gutachten.org/brand/logo/gutachten-org-ink.svg'));
pruefe('Kosten: Ersteinschätzung kostenlos, kein Betrag im Frontend (Preise nur über GET /preise)', ui.includes('kostenlos') && !/\d\s*(€|EUR|Euro)\b/.test(ui) && !/\b(951|1070|1184|1541|2017|2612|199|499|299)\b/.test(ui) && ui.includes("api('/preise')"));
pruefe('Freigabe: jedes angemeldete Konto (Zusatz nur zum Sperren)', route.includes('return !(z && z.aktiv === false)'));
pruefe('Abgleich: Eingaben (ohne Person) und Kern zum selben Zeitpunkt gespeichert, Kern über rndAusObjekt',
  route.includes('kernMessen(req.user.id, objekt)') && route.includes('kerne.rndAusObjekt(') && route.includes('kerne.rnd(eingabe)') && route.includes('delete d.requester') && route.includes('ergebnis, eingaben, kern)'));
const mig109 = path.join(WURZEL, 'backend/migrations/109_gutachter_abgleich.sql');
pruefe('Migration 109 (eingaben, kern)', fs.existsSync(mig109) && fs.readFileSync(mig109, 'utf8').includes('ADD COLUMN IF NOT EXISTS kern JSONB'));
pruefe('UI: Optionen nur über optionText, Nachladen 3 × 5 s', /optionText\(p, o\)/.test(ui) && /versuch < 3/.test(ui) && /5000/.test(ui));

const AB = await import('./rnd-partner-abgleich.mjs');
const abRoh = [
  { nr: 'T1', umgebung: 'test', ergebnis: { finalAverageRUL: 16, annualDepreciation: 7 }, eingaben: { property: { constructionYear: 1978 } }, kern: { final_rnd: 32, verfahren: 'punktraster', eingabe: { modPoints: 0 } } },
  { nr: 'T2', umgebung: 'test', ergebnis: { finalAverageRUL: 10 }, eingaben: { property: { constructionYear: 1965 } }, kern: { fehlt: 'kein DealPilot-Objekt' } },
  { nr: 'T3', umgebung: 'produktion', ergebnis: { finalAverageRUL: 40 }, eingaben: { property: { constructionYear: 1995 } }, kern: { final_rnd: 38, eingabe: { modPoints: 8 } } }
];
const abF = AB.faelleBauen(abRoh), abA = AB.auswerten(abF);
pruefe('Abgleich-Werkzeug: Abweichung Kern − Partner je Fall, ohne Kernwert ausgewiesen', abF[0].diff === 16 && abF[1].diff === null && abF[1].kernFehlt && abF[2].diff === -2);
pruefe('Abgleich-Werkzeug: Mittel/Median/Gruppen nach Baujahr und Modernisierungsgrad', abA.nMitKern === 2 && abA.mittel === 7 && abA.median === 7
  && abA.nachBaujahr.some((g) => g.gruppe === '1970–1989') && abA.nachModernisierung.some((g) => /^mittlerer/.test(g.gruppe)) && abA.groesste[0].nr === 'T1');
pruefe('Abgleich-Werkzeug: nur Vorschläge, liest nur (kein UPDATE/INSERT, keine Änderung am Kern)', AB.vorschlaege(abA).length >= 1
  && !/\b(UPDATE|INSERT|DELETE)\b/.test(fs.readFileSync(path.join(WURZEL, 'tools/rnd-partner-abgleich.mjs'), 'utf8').replace(/\/\*[\s\S]*?\*\//, '')) && !/writeFileSync/.test(fs.readFileSync(path.join(WURZEL, 'tools/rnd-partner-abgleich.mjs'), 'utf8')));


/* ── F v3590 · Gutachten über Junker Immobilien: Preise, Rabatt, Anfragender, Kunde, Mail, Schalter ── */
console.log('F  Bestellung über Junker Immobilien (services/gutachtenAuftrag.js, gutachtenPreise.js)');
const GA = require(path.join(WURZEL, 'backend/src/services/gutachtenAuftrag.js'));
const PL = GA.preisliste();
pruefe('Preisliste: eine Stelle (gutachtenPreise.js), vorläufig markiert, Quelle und Stand', PL.vorlaeufig === true && PL.quelle === 'https://junker-immobilien.io/preise.html' && PL.stand === '2026-11-16'
  && /wird ersetzt|werden ersetzt/.test(PL.hinweis_quelle) && !/\b951\b/.test(fs.readFileSync(path.join(WURZEL, 'backend/src/services/gutachtenAuftrag.js'), 'utf8')) && !/\b951\b/.test(route));
const grenzen = [[150, 951], [151, 1070], [300, 1070], [301, 1184], [500, 1184], [501, 1541], [1000, 1541], [1001, 2017], [2500, 2017], [2501, 2612], [150.5, 1070], ['72,5', 951]];
const falsch = grenzen.filter(([f, e]) => GA.preisBerechnen({ flaeche: f }).grundpreis !== e).map(([f, e]) => f + '→' + GA.preisBerechnen({ flaeche: f }).grundpreis + ' statt ' + e);
pruefe('Preisstufen an allen Grenzen (150/151 … 2500/2501, Dezimalfläche)', falsch.length === 0, falsch.join(' · '));
pruefe('Fläche fehlt → kein Preis', GA.preisBerechnen({}).fehler === 'flaeche_fehlt' && GA.preisBerechnen({ flaeche: 0 }).fehler === 'flaeche_fehlt');
const z1 = GA.preisBerechnen({ flaeche: 120, besichtigung: 'aussen' }), z2 = GA.preisBerechnen({ flaeche: 120, besichtigung: 'innen_aussen', express: true });
pruefe('Zubuchungen: Außen +199, Innen+Außen +499, Express +299', z1.endpreis === 1150 && z2.endpreis === 951 + 499 + 299 && GA.preisBerechnen({ flaeche: 120, besichtigung: 'quatsch' }).endpreis === 951, z1.endpreis + ' / ' + z2.endpreis);
const j5 = GA.preisBerechnen({ flaeche: 200, besichtigung: 'aussen', rabattcode: ' dealpilot5 ' });
pruefe('DealPilot5: −5 % auf das Honorar (Groß-/Kleinschreibung egal)', j5.rabatt && j5.rabatt.pct === 5 && j5.rabatt.betrag === 63.45 && j5.endpreis === 1205.55, JSON.stringify(j5.rabatt) + ' ' + j5.endpreis);
const uc = GA.preisBerechnen({ flaeche: 200, rabattcode: 'GRATIS100' });
pruefe('ungültiger Code: freundliche Meldung, normaler Preis', uc.code_ungueltig === true && /nicht bekannt/.test(uc.code_text) && uc.endpreis === 1070 && !uc.rabatt);
const jk = GA.preisBerechnen({ flaeche: 200, rabattcode: 'Junker5' });
pruefe('Junker5 gibt der Kunde nicht ein (Partnercode, Marcel 11.12.)', jk.code_ungueltig === true && !jk.rabatt);
const vbDp = GA.vereinbarungFuerPartner({ rabattcode: 'DealPilot5' }), vbOhne = GA.vereinbarungFuerPartner({}), vbFalsch = GA.vereinbarungFuerPartner({ rabattcode: 'GRATIS100' }), vbJ = GA.vereinbarungFuerPartner({ rabattcode: 'junker5' });
pruefe('Partner bekommt discountCode Junker5 nur bei DealPilot5', vbDp.discountCode === 'Junker5' && !('discountCode' in vbOhne) && !('discountCode' in vbFalsch) && !('discountCode' in vbJ), JSON.stringify([vbDp.discountCode, vbOhne.discountCode, vbFalsch.discountCode, vbJ.discountCode]));
const mg = GA.preisBerechnen({ flaeche: 200, rabattcode: 'DealPilot5', anzahl: 10 });
pruefe('Mengenrabatt ab 5/10/25 → 10/15/20 %, nicht kombiniert (höherer gilt)', mg.rabatt.art === 'menge' && mg.rabatt.pct === 15 && mg.code_nicht_kombiniert === true
  && GA.preisBerechnen({ flaeche: 200, anzahl: 4 }).rabatt === null && GA.preisBerechnen({ flaeche: 200, anzahl: 25 }).rabatt.pct === 20);
const envAlt = {}; const AG = { FIRMA: 'Muster Solution (Test)', VORNAME: 'Max', NACHNAME: 'Muster', STRASSE: 'Musterweg', HNR: '1', PLZ: '12345', ORT: 'Musterstadt', EMAIL: 'auftrag@muster.test', TELEFON: '+49 000 000' };
Object.keys(AG).forEach((k) => { envAlt[k] = process.env['GUTACHTEN_AUFTRAGGEBER_' + k]; delete process.env['GUTACHTEN_AUFTRAGGEBER_' + k]; });
pruefe('ohne GUTACHTEN_AUFTRAGGEBER_* kein Auftraggeber (Route meldet „nicht eingerichtet“)', GA.auftraggeber() === null && route.includes("!require('../services/gutachtenAuftrag').auftraggeber()"));
Object.keys(AG).forEach((k) => { process.env['GUTACHTEN_AUFTRAGGEBER_' + k] = AG[k]; });
const rqL = GA.requesterFuerPartner(GA.auftraggeber(), 'lite'), vb = GA.vereinbarungFuerPartner({ besichtigung: 'aussen', express: true });
pruefe('Requester beim Partner = Auftraggeber (Firma), Zustimmungen für die Firma, Herkunft DealPilot', rqL.title === 'company' && rqL.companyName === AG.FIRMA && rqL.email === AG.EMAIL
  && rqL.acceptPrivacy === true && rqL.leadSource === 'other' && rqL.leadSourceDetails === 'DealPilot' && rqL.address.city === AG.ORT);
pruefe('Vereinbarung: noAssessment, postPay, Besichtigung → addonService, keine Kanzleiprüfung, Express nur vermerkt', vb.desiredProducts === 'noAssessment' && vb.paymentType === 'postPay'
  && vb.addonService === 'onSiteInspection' && GA.vereinbarungFuerPartner({ besichtigung: 'innen_aussen' }).addonService === 'interiorExteriorOnSiteInspection'
  && GA.vereinbarungFuerPartner({}).addonService === 'none' && vb.taxPlausibilityCheckService === 'none' && /Express/.test(vb.generalComments));
Object.keys(AG).forEach((k) => { if (envAlt[k] === undefined) delete process.env['GUTACHTEN_AUFTRAGGEBER_' + k]; else process.env['GUTACHTEN_AUFTRAGGEBER_' + k] = envAlt[k]; });
pruefe('Backend überschreibt requester/agreement (mitAuftraggeber) bei Anlegen, Ändern, Direktweg und Auftrag', (route.match(/mitAuftraggeber\(/g) || []).length >= 4 && route.includes("if (art === 'voll') d.agreement = ga.vereinbarungFuerPartner"));
pruefe('Kundendaten nur mit Zustimmung, Pflichtangaben geprüft, Preis im Backend gerechnet', route.includes("if (z.daten !== true)") && route.includes('kundePruefen(kunde, ') && route.includes('ga.preisBerechnen(Object.assign('));
pruefe('UI: Beauftragen erst ohne offene Pflichtangaben (Entwurf jederzeit)', ui.includes('Bitte zuerst alle Pflichtangaben füllen') && ui.includes('var offen = offeneJeReiter(), erster'));
pruefe('UI: Kundenfelder statt requester-Feldern, requester/agreement vom Server', ui.includes('function vomServer(p)') && ui.includes('Meine Angaben dürfen zur Beauftragung an Junker Solution und den beauftragten Gutachter übermittelt werden'));
const altApp = process.env.APP_URL, altMail = process.env.GUTACHTEN_AUFTRAG_MAIL;
process.env.APP_URL = 'https://app.staging.dealpilot.immo'; delete process.env.GUTACHTEN_AUFTRAG_MAIL;
const m1 = await GA.benachrichtigen({ status: 'bestellt', kunde: {}, preis: {} });
process.env.GUTACHTEN_AUFTRAG_MAIL = 'marcel@pruefer.test';
const m2 = await GA.benachrichtigen({ status: 'bestellt', kunde: {}, preis: {} });
if (altApp === undefined) delete process.env.APP_URL; else process.env.APP_URL = altApp;
if (altMail === undefined) delete process.env.GUTACHTEN_AUFTRAG_MAIL; else process.env.GUTACHTEN_AUFTRAG_MAIL = altMail;
pruefe('keine echte Mail von Staging (info@ unterdrückt, Testadresse nie über SMTP)', m1.status === 'staging_unterdrueckt' && m2.status === 'testadresse_nicht_gesendet');
delete process.env.GUTACHTEN_BEAUFTRAGUNG_AKTIV;
pruefe('Schalter: verbindliches Absenden an gutachten.org Standard AUS (Status „bestellt“)', GA.beauftragungAktiv() === false && route.includes("const anPartner = b.beauftragen === true && ga.beauftragungAktiv() && !kpa;")
  && route.includes("(anPartner ? 'beauftragt' : 'bestellt')"));

/* ── G v6900 · Vertrag 0.2.0 (08.12.2026): kein Mittelwert, Mail-Meldung des Partners ── */
console.log('G  Ergebnis ohne Mittelwert, Mail-Meldung (evalionClient.ergebnisNormal / kundenMail)');
/* v6910 · Marcel 08.12.2026: RND = MITTE der Spanne, kaufmaennisch auf ganze Jahre gerundet; die AfA des Partners bleibt 100 / Untergrenze */
const n020 = ev.ergebnisNormal({ finalRangeRUL: '28 - 32', annualDepreciation: 3.57, lowerBoundRUL: 28, upperBoundRUL: 32 });
pruefe('0.2.0: RND = Mitte der Spanne 28–32 → 30, AfA des Partners (3,57 = 100 / 28) bleibt unverändert', n020.rnd_jahre === 30 && n020.rnd_basis === 'mitte'
  && n020.rnd_spanne_unten === 28 && n020.rnd_spanne_oben === 32 && n020.annualDepreciation === 3.57, JSON.stringify(n020));
const n04224 = ev.ergebnisNormal({ finalRangeRUL: '33 - 37', lowerBoundRUL: 33, upperBoundRUL: 37, annualDepreciation: 3.03 });
const n04225 = ev.ergebnisNormal({ finalRangeRUL: '18 - 22', lowerBoundRUL: 18, upperBoundRUL: 22, annualDepreciation: 5.56 });
pruefe('26DP04224 (33–37) → 35, AfA 100 ÷ 35 = 2,86 %; 26DP04225 (18–22) → 20, AfA 5,00 %', n04224.rnd_jahre === 35 && Math.round(10000 / n04224.rnd_jahre) / 100 === 2.86
  && n04225.rnd_jahre === 20 && Math.round(10000 / n04225.rnd_jahre) / 100 === 5, JSON.stringify([n04224.rnd_jahre, n04225.rnd_jahre]));
const nUngerade = ev.ergebnisNormal({ lowerBoundRUL: 33, upperBoundRUL: 36 }), nUngerade2 = ev.ergebnisNormal({ lowerBoundRUL: 18, upperBoundRUL: 21 });
pruefe('ungerade Breite: kaufmännisch gerundet (33–36 = 34,5 → 35; 18–21 = 19,5 → 20)', nUngerade.rnd_jahre === 35 && nUngerade2.rnd_jahre === 20, JSON.stringify([nUngerade.rnd_jahre, nUngerade2.rnd_jahre]));
pruefe('nur Untergrenze bekannt: Untergrenze, so beschriftet', ev.ergebnisNormal({ lowerBoundRUL: 25 }).rnd_jahre === 25 && ev.ergebnisNormal({ lowerBoundRUL: 25 }).rnd_basis === 'untergrenze');
pruefe('alte Ableitung im gespeicherten Ergebnis wird neu gerechnet (rnd_jahre 33 / untergrenze → 35 / mitte)',
  ev.ergebnisNormal({ rnd_jahre: 33, rnd_basis: 'untergrenze', lowerBoundRUL: 33, upperBoundRUL: 37 }).rnd_jahre === 35);
const nAlt = ev.ergebnisNormal({ finalRangeRUL: '12 - 16', finalAverageRUL: 10, lowerBoundRUL: 12, annualDepreciation: 8 });
pruefe('alte Zeile mit Mittelwert bleibt beim Mittelwert (auch wenn er außerhalb der Spanne liegt)', nAlt.rnd_jahre === 10 && nAlt.rnd_basis === 'mittelwert');
const nText = ev.ergebnisNormal({ finalRangeRUL: '22 - 26' });
pruefe('nur Spannentext: Mitte aus dem Text (22–26 → 24)', nText.rnd_jahre === 24 && nText.rnd_basis === 'mitte');
pruefe('ohne Zahl kein RND (leer, null, Text ohne Spanne)', ev.ergebnisNormal({}).rnd_jahre === undefined && ev.ergebnisNormal(null) === null && ev.ergebnisNormal({ finalRangeRUL: 'k. A.' }).rnd_jahre === undefined);
/* Gegenprobe: der alte Normalisierer (Untergrenze, v6900) muss gegen die Regel rot werden, ebenso ein ungerundeter Mittelwert */
const untergrenzeNormal = (e) => Object.assign({}, e, { rnd_jahre: Number(e.lowerBoundRUL), rnd_basis: 'untergrenze' });
const ungerundetNormal = (e) => Object.assign({}, e, { rnd_jahre: (Number(e.lowerBoundRUL) + Number(e.upperBoundRUL)) / 2 });
pruefe('Gegenprobe: Untergrenze (33 statt 35) wird erkannt', untergrenzeNormal({ lowerBoundRUL: 33, upperBoundRUL: 37 }).rnd_jahre !== n04224.rnd_jahre);
pruefe('Gegenprobe: ungerundeter Mittelwert (34,5 statt 35) wird erkannt', ungerundetNormal({ lowerBoundRUL: 33, upperBoundRUL: 36 }).rnd_jahre !== nUngerade.rnd_jahre);
pruefe('Mail-Meldung: nur boolean des Partners, sonst null (nie geraten)', ev.kundenMail({ customerEmailWillBeSentByEvalion: false }) === false
  && ev.kundenMail({ customerEmailWillBeSentByEvalion: true }) === true && ev.kundenMail({ customerEmailWillBeSentByEvalion: 'false' }) === null && ev.kundenMail({}) === null && ev.kundenMail(null) === null);
pruefe('Direktweg hält kunden_mail je Anfrage fest, Lesen führt zusammen statt zu ersetzen', route.includes('kunden_mail: ev.kundenMail(d)') && route.includes('COALESCE(ergebnis,jsonb_build_object()) || $5::jsonb')
  && route.includes('result: ev.ergebnisNormal(d.result') && route.includes(': ev.ergebnisNormal(z.ergebnis)'));   /* v6900b: auch die Liste (gemessen: Zeile ohne Jahreszahl) */
const direktRumpf = ev.liteZuDirekt({ requester: { email: 'a@b.test', firstName: 'A', lastName: 'B', title: 'company', companyName: 'C', phoneNumber: '+49 1' }, property: { type: 'apartment', constructionYear: 1998 } }, 'dp-x');
pruefe('Formularweg: Ersteinschaetzung (lite) legt mit automaticRequestEmails false an, Gutachten (voll) ohne', route.includes("b.art === 'lite' ? false : undefined") && /mails === false \? \{ automaticRequestEmails: false \}/.test(require('fs').readFileSync(new URL('../backend/src/services/evalionClient.js', import.meta.url), 'utf8')));
/* hp-evalion-2 · Vertrag 1.2.0 (gelesen 11.12.2026) kennt automaticRequestEmails, Marcel 11.12.: auf false (keine Mail des Partners) */
pruefe('Direktweg sendet nur Vertragsfelder 1.2.0, automaticRequestEmails genau false', Object.keys(direktRumpf).sort().join(',') === 'automaticRequestEmails,idempotencyKey,property,requestDetails,requester' && direktRumpf.automaticRequestEmails === false
  && Object.keys(direktRumpf.requester).every((k2) => ['title', 'firstName', 'lastName', 'companyName', 'email', 'phoneNumber', 'address'].includes(k2)) && direktRumpf.requester.email === 'a@b.test');
pruefe('UI: Jahreszahl nur über rndJahre (rnd_jahre, Rückfall finalAverageRUL), Mitte und Untergrenze beschriftet', /function rndJahre\(r\)/.test(ui) && (ui.match(/finalAverageRUL/g) || []).length === 2
  && ui.includes('Mitte der Spanne ') && ui.includes('untere Grenze der Spanne') && ui.includes('rechnet mit der Untergrenze'));
/* v6910 · UI-Texte am echten Modul (vm, ohne DOM) */
{
  const vm = require('vm');
  const fen = { addEventListener() {} };
  const ctx = { window: fen, document: { readyState: 'loading', addEventListener() {} }, console, setTimeout, clearTimeout };
  vm.createContext(ctx); vm.runInContext(ui, ctx);
  const G = fen.DpGutachterpartner;
  const herk = G._rndHerkunft(n04224), afaP = G._partnerAfaText(n04224, G._unsereAfa(G._rndJahre(n04224)));
  pruefe('UI 26DP04224: „35 Jahre, Mitte der Spanne 33 bis 37“, AfA 2,86 %, Partner „rechnet mit der Untergrenze: 3,03 % (100 ÷ 33 Jahre)“',
    G._rndJahre(n04224) === 35 && herk === 'Restnutzungsdauer, Mitte der Spanne 33 bis 37 Jahre' && Math.round(G._unsereAfa(35) * 100) / 100 === 2.86
    && afaP === 'gutachten.org rechnet mit der Untergrenze: 3,03 % (100 ÷ 33 Jahre)', JSON.stringify([herk, afaP]));
  pruefe('UI: Grundlage für den Reiter Steuer nennt die Spanne', G._rndZusatz(n04225) === 'Mitte der Spanne 18 bis 22 Jahre', G._rndZusatz(n04225));
  pruefe('UI: Partner-AfA nicht auf der Untergrenze → „nennt“, gleich unserer → kein Zusatz',
    G._partnerAfaText({ annualDepreciation: 4.1, rnd_spanne_unten: 33 }, 2.86) === 'gutachten.org nennt 4,10 %' && G._partnerAfaText({ annualDepreciation: 2.86 }, 100 / 35) === '');
  pruefe('Gegenprobe UI: mit Untergrenze-Ergebnis stünde „untere Grenze“ statt „Mitte“', G._rndHerkunft(untergrenzeNormal({ lowerBoundRUL: 33, upperBoundRUL: 37 })).indexOf('Mitte') === -1);
}

/* ── H v6980 · Zahlungsart (Marcel 08.12.2026) und Boarding-Rahmen ── */
console.log('H  Zahlungsart Vorkasse/Nach Erhalt, Kunde als Anfragender nur bei Vorkasse, Fenster im Boarding-Rahmen');
{
  const vm = require('vm');
  /* echte Funktionen aus der Route (ohne DB): mitAuftraggeber und kundePruefen */
  const stueck = (anfang) => { const i = route.indexOf(anfang); return route.slice(i, route.indexOf('\n}', i) + 2); };
  const routeFn = (quelle, name) => { const c = { ga: GA, ev }; vm.createContext(c);   /* v7540: mitAuftraggeber fragt ev.istKpa */ vm.runInContext('const EMAIL_RX = /^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/;\n' + quelle + '\nthis.f = ' + name + ';', c); return c.f; };
  const mitAuftraggeber = routeFn(stueck('function mitAuftraggeber('), 'mitAuftraggeber');
  const kundePruefen = routeFn(stueck('function kundePruefen('), 'kundePruefen');
  const AGH = { FIRMA: 'Muster Solution (Test)', VORNAME: 'Max', NACHNAME: 'Muster', STRASSE: 'Musterweg', HNR: '1', PLZ: '12345', ORT: 'Musterstadt', EMAIL: 'auftrag@muster.test', TELEFON: '+49 000 000' };
  const envH = {}; Object.keys(AGH).forEach((k) => { envH[k] = process.env['GUTACHTEN_AUFTRAGGEBER_' + k]; process.env['GUTACHTEN_AUFTRAGGEBER_' + k] = AGH[k]; });
  const vkAlt = process.env.GUTACHTEN_VORKASSE_AKTIV;
  const KUNDE = { vorname: 'Erika', nachname: 'Beispiel', strasse: 'Beispielweg', hnr: '7', plz: '33602', ort: 'Bielefeld', email: 'erika@beispiel.test', telefon: '+49 521 000' };

  delete process.env.GUTACHTEN_VORKASSE_AKTIV;
  const ausV = mitAuftraggeber('voll', {}, { zahlart: 'vorkasse' }, KUNDE);
  pruefe('Schalter GUTACHTEN_VORKASSE_AKTIV Standard AUS: Wahl „vorkasse“ wird zu postPay, Anfragender bleibt Junker Solution', GA.vorkasseAktiv() === false
    && GA.zahlartPruefen({ zahlart: 'vorkasse' }) === 'nach_erhalt' && ausV.agreement.paymentType === 'postPay' && ausV.requester.companyName === AGH.FIRMA, JSON.stringify(ausV.agreement));

  process.env.GUTACHTEN_VORKASSE_AKTIV = 'true';
  const v = mitAuftraggeber('voll', {}, { zahlart: 'vorkasse', besichtigung: 'aussen' }, KUNDE);
  const n = mitAuftraggeber('voll', {}, { zahlart: 'nach_erhalt' }, KUNDE), o = mitAuftraggeber('voll', {}, {}, KUNDE), q = mitAuftraggeber('voll', {}, { zahlart: 'quatsch' }, KUNDE);
  pruefe('Schalter an: Vorkasse → prePay mit dem KUNDEN als Anfragendem (Zahlungslink geht an ihn)', v.agreement.paymentType === 'prePay' && v.requester.email === KUNDE.email
    && v.requester.lastName === 'Beispiel' && v.requester.title === 'other' && v.requester.address.streetNumber === '7' && v.requester.phoneNumber === KUNDE.telefon && !v.requester.companyName
    && v.agreement.addonService === 'onSiteInspection', JSON.stringify(v.requester));
  pruefe('Vorgabe Nach Erhalt (auch ohne oder mit unbekannter Wahl): postPay, Anfragender Junker Solution', [n, o, q].every((x) => x.agreement.paymentType === 'postPay' && x.requester.email === AGH.EMAIL && x.requester.companyName === AGH.FIRMA));
  const lite = mitAuftraggeber('lite', {}, { zahlart: 'vorkasse' }, KUNDE);
  pruefe('Ersteinschätzung bleibt ohne Kunde: lite immer Junker Solution, keine Vereinbarung (keine Kunden-Mail)', lite.requester.email === AGH.EMAIL && lite.agreement === undefined);
  const firma = GA.requesterKunde(Object.assign({}, KUNDE, { firma: 'Beispiel GmbH' }));
  pruefe('Kunde mit Firma: title company, companyName gesetzt; ohne Telefon oder Hausnummer kein Anfragender (null)', firma.title === 'company' && firma.companyName === 'Beispiel GmbH'
    && GA.requesterKunde(Object.assign({}, KUNDE, { telefon: '' })) === null && GA.requesterKunde(Object.assign({}, KUNDE, { hnr: ' ' })) === null);
  const fV = kundePruefen(Object.assign({}, KUNDE, { hnr: '', telefon: '' }), true).map((x) => x.path), fN = kundePruefen(Object.assign({}, KUNDE, { hnr: '', telefon: '' }), false);
  pruefe('Pflicht bei Vorkasse: Hausnummer und Telefon (der Partner verlangt sie vom Anfragenden), bei Nach Erhalt nicht', fV.join(',') === 'kunde.hnr,kunde.telefon' && fN.length === 0, JSON.stringify(fV));
  pruefe('Zahlungsstand ohne Zahlart nur aus der Meldung des Partners (26DP04230: awaitingPayment / paymentOutstanding → offen, sonst nichts)',
    GA.zahlungsStand({ status: 'awaitingPayment', customerStatus: 'paymentOutstanding' }) === 'offen' && GA.zahlungsStand({ customerStatus: 'paymentOutstanding' }) === 'offen'
    && GA.zahlungsStand({ status: 'ordered', customerStatus: 'ordered' }) === null && GA.zahlungsStand({}) === null && GA.zahlungsStand(null) === null);
  /* Gegenproben an der echten Funktion */
  const ohneVollWache = routeFn(stueck('function mitAuftraggeber(').replace("art === 'voll' && ga.zahlartPruefen", 'ga.zahlartPruefen'), 'mitAuftraggeber');
  pruefe('Gegenprobe: ohne die Wache art === voll bekäme die Ersteinschätzung den Kunden als Anfragenden (erkannt)', ohneVollWache('lite', {}, { zahlart: 'vorkasse' }, KUNDE).requester.email === KUNDE.email);
  const gaQuelle = fs.readFileSync(path.join(WURZEL, 'backend/src/services/gutachtenAuftrag.js'), 'utf8').replace(/\r\n/g, '\n');   /* v7180 · autocrlf */
  const gaLaden = (q) => { const m = { exports: {} }; new Function('module', 'exports', 'require', q)(m, m.exports, (x) => require(path.join(WURZEL, 'backend/src/services', x))); return m.exports; };
  const festPre = gaLaden(gaQuelle.replace('paymentType: ZAHLARTEN[zahlartPruefen(auswahl)]', "paymentType: 'prePay'"));
  pruefe('Gegenprobe: eine fest eingetragene Vorkasse bräche die Vorgabe Nach Erhalt (erkannt), die echte Datei hält sie', festPre.vereinbarungFuerPartner({}).paymentType === 'prePay'
    && gaLaden(gaQuelle).vereinbarungFuerPartner({}).paymentType === 'postPay');
  /* v7090 · gemessene Statusfolge 08.12.2026 (26DP04231, prePay): awaitingPayment/paymentOutstanding → ordered/ordered nach der Stripe-Zahlung */
  const VOR = { status: 'awaitingPayment', customerStatus: 'paymentOutstanding' }, NACH = { status: 'ordered', customerStatus: 'ordered' };
  pruefe('v7090 Vorkasse: awaitingPayment → offen, ordered (auch appraisalInProgress/appraisalSent) → bezahlt, canceled/draft → nichts',
    GA.zahlungsStand(VOR, 'vorkasse') === 'offen' && GA.zahlungsStand(NACH, 'vorkasse') === 'bezahlt'
    && GA.zahlungsStand({ status: 'ordered', customerStatus: 'appraisalInProgress' }, 'vorkasse') === 'bezahlt' && GA.zahlungsStand({ status: 'ordered', customerStatus: 'appraisalSent' }, 'vorkasse') === 'bezahlt'
    && GA.zahlungsStand({ status: 'canceled', customerStatus: 'cancelled' }, 'vorkasse') === null && GA.zahlungsStand({ status: 'draft' }, 'vorkasse') === null);
  pruefe('v7090 Postpay bleibt „auf Rechnung“ (auch bei ordered), ohne Zahlart (Ersteinschätzung) kein „bezahlt“',
    GA.zahlungsStand(NACH, 'nach_erhalt') === 'auf_rechnung' && GA.zahlungsStand({ status: 'appraisalSent' }, 'nach_erhalt') === 'auf_rechnung'
    && GA.zahlungsStand(NACH) === null && GA.zahlungsStand(NACH, undefined) === null);
  const T1 = '2026-12-08T09:30:00.000Z', T2 = '2026-12-08T14:05:00.000Z', T3 = '2026-12-10T08:00:00.000Z';
  const z1 = GA.zahlungFortschreiben(null, VOR, 'vorkasse', T1), z2 = GA.zahlungFortschreiben(z1, NACH, 'vorkasse', T2);
  const z3 = GA.zahlungFortschreiben(z2, { status: 'ordered', customerStatus: 'appraisalSent' }, 'vorkasse', T3), z4 = GA.zahlungFortschreiben(z3, {}, 'vorkasse', T3);
  pruefe('v7090 Folge am Speicher: offen seit T1 → bezahlt am T2 (erster Abruf mit dem Wechsel), späterer Abruf überschreibt das Datum nicht, Stand ohne Aussage lässt ihn stehen',
    z1.stand === 'offen' && z1.offen_seit === T1 && z1.bezahlt_am === null && z2.stand === 'bezahlt' && z2.bezahlt_am === T2 && z2.offen_seit === T1
    && z2.partner_status === 'ordered' && z3.bezahlt_am === T2 && z3.gelesen_am === T3 && z4 === z3, JSON.stringify([z1, z2, z3]));
  const p1 = GA.zahlungFortschreiben(null, VOR, 'nach_erhalt', T1), p2 = GA.zahlungFortschreiben(p1, NACH, 'nach_erhalt', T2);
  pruefe('v7090 Postpay am Speicher: auf Rechnung, nie bezahlt_am', p2.stand === 'auf_rechnung' && p2.bezahlt_am === null && p2.offen_seit === null);
  /* zahlungMerken an der echten Funktion mit nachgebauter DB */
  const fakeQ = (zeile) => { const log = []; const q = async (sql, par) => { log.push({ sql, par }); return /^\s*SELECT/i.test(sql) ? (zeile ? { rowCount: 1, rows: [zeile] } : { rowCount: 0, rows: [] }) : { rowCount: 1 }; }; q.log = log; return q; };
  const qV = fakeQ({ alt: z1, zahlart: 'vorkasse' }), mV = await GA.zahlungMerken(qV, 'rid-5', NACH);
  const qP = fakeQ({ alt: null, zahlart: null }), mP = await GA.zahlungMerken(qP, 'rid-x', NACH);
  const qL = fakeQ(null), mL = await GA.zahlungMerken(qL, 'rid-lite', NACH);
  const upd = qV.log.find((x) => /^\s*UPDATE gutachter_anfragen/.test(x.sql));
  pruefe('v7090 zahlungMerken: Auftrag 5 (Vorkasse, vorher offen) speichert bezahlt in ergebnis.zahlung, Auftrag ohne Zahlart = auf Rechnung, Anfrage ohne Auftrag schreibt nichts',
    mV && mV.stand === 'bezahlt' && mV.offen_seit === T1 && upd && upd.par[0] === 'rid-5' && JSON.parse(upd.par[1]).stand === 'bezahlt' && /jsonb_build_object\('zahlung'/.test(upd.sql)
    && /JOIN gutachten_auftraege/.test(qV.log[0].sql) && mP && mP.stand === 'auf_rechnung' && mL === null && qL.log.length === 1);
  pruefe('v7090 Wege: „Stand abrufen“ der App (GET /anfragen/:rid → zeileFortschreiben) und des Admins (POST /:id/partnerstand) schreiben den Zahlungsstand fort, Listen und Sicht geben ihn aus',
    /async function zeileFortschreiben[\s\S]{0,700}await ga\.zahlungMerken\(query, rid, d\)/.test(route) && /router\.get\('\/anfragen\/:rid'[\s\S]{0,500}zeileFortschreiben\(zeile\.request_id, r\)/.test(route)
    && adminRoute.includes("zahlungMerken(query, z.request_id, d)") && adminRoute.includes("g.ergebnis->'zahlung' AS zahlung")
    && route.includes('zahlung_info: (zeile && zeile.ergebnis && zeile.ergebnis.zahlung) || null') && route.includes('zahlung: (z.ergebnis && z.ergebnis.zahlung && z.ergebnis.zahlung.stand) || null')
    && route.includes('if (anPartner) { await ga.zahlungMerken(query, zeile.request_id, pd)'));
  {
    const fen = { addEventListener() {} };
    const ctx = { window: fen, document: { readyState: 'loading', addEventListener() {} }, console, setTimeout, clearTimeout };
    vm.createContext(ctx); vm.runInContext(ui, ctx);
    const G = fen.DpGutachterpartner;
    const tB = G._statText({ status: 'ordered', zahlung: 'bezahlt', zahlung_info: { bezahlt_am: T2 }, umgebung: 'test' }), tO = G._statText({ status: 'awaitingPayment', zahlung: 'offen' }),
      tR = G._statText({ status: 'ordered', zahlung: 'auf_rechnung' }), tL = G._statText({ status: 'initialAssessment' });
    const texte = [tB, tO, tR, tL];
    pruefe('v7090 App-Text: „beauftragt · bezahlt (festgestellt am 8.12.2026)“, „Zahlung offen“ (nicht doppelt), „auf Rechnung“, Ersteinschätzung ohne Zahlungszusatz, ohne „–“ und „;“',
      tB === 'beauftragt · bezahlt (festgestellt am 8.12.2026) · Testumgebung' && tO === 'Zahlung offen' && tR === 'beauftragt · auf Rechnung' && tL === 'Ersteinschätzung liegt vor'
      && texte.every((t) => !/[–;]/.test(t)), JSON.stringify(texte));
  }
  const adminUi = fs.readFileSync(path.join(WURZEL, 'frontend/admin/js/admin-gutachtenauftraege.js'), 'utf8');
  pruefe('v7090 Admin › Gutachtenaufträge: Zahlung offen / bezahlt am … / auf Rechnung in der Spalte Gutachten-RND (Stand)', adminUi.includes('function zahlungHtml(a)') && adminUi.includes("+ zahlungHtml(a);")
    && adminUi.includes("paymentOutstanding: 'Zahlung offen'") && adminUi.includes(' (erster Abruf nach der Zahlung)'));
  /* Gegenproben an der echten Datei */
  const ohneDatumsSperre = gaLaden(gaQuelle.replace("if (stand === 'bezahlt' && !z.bezahlt_am) z.bezahlt_am = jetzt;", "if (stand === 'bezahlt') z.bezahlt_am = jetzt;"));
  pruefe('Gegenprobe: ohne Sperre würde ein späterer Abruf das Bezahlt-Datum verschieben (erkannt)',
    ohneDatumsSperre.zahlungFortschreiben(ohneDatumsSperre.zahlungFortschreiben(z1, NACH, 'vorkasse', T2), NACH, 'vorkasse', T3).bezahlt_am === T3);
  const ohneZahlartWache = gaLaden(gaQuelle.replace("if (zahlart === 'vorkasse' && (NACH_ZAHLUNG", "if ((NACH_ZAHLUNG"));
  pruefe('Gegenprobe: ohne die Wache zahlart === vorkasse hieße jede beauftragte Ersteinschätzung „bezahlt“ (erkannt)', ohneZahlartWache.zahlungsStand(NACH) === 'bezahlt');
  const ohneRechnung = gaLaden(gaQuelle.replace("  if (zahlart === 'nach_erhalt') return 'auf_rechnung';\n", ''));
  pruefe('Gegenprobe: ohne die Postpay-Zeile wäre ein Postpay-Auftrag im Status awaitingPayment „offen“ (erkannt)', ohneRechnung.zahlungsStand(VOR, 'nach_erhalt') === 'offen');
  if (vkAlt === undefined) delete process.env.GUTACHTEN_VORKASSE_AKTIV; else process.env.GUTACHTEN_VORKASSE_AKTIV = vkAlt;
  Object.keys(AGH).forEach((k) => { if (envH[k] === undefined) delete process.env['GUTACHTEN_AUFTRAGGEBER_' + k]; else process.env['GUTACHTEN_AUFTRAGGEBER_' + k] = envH[k]; });

  pruefe('Route: Zahlungsart geprüft gespeichert (auswahl.zahlart), Antwort mit zahlart/zahlung/zahlung_an, GET /preise meldet vorkasse_aktiv, Liste mit customer_status/zahlung',
    route.includes('auswahl.zahlart = ga.zahlartPruefen(b.auswahl)') && route.includes("zahlart: auswahl.zahlart, zahlung: ga.zahlungsStand(pd, auswahl.zahlart)") && route.includes('vorkasse_aktiv: ga.vorkasseAktiv()')
    && route.includes('customer_status: d.customerStatus || null') && route.includes("mitAuftraggeber(kpa ? 'kpa' : 'voll', daten, auswahl, kunde)"));
  pruefe('Mail an Marcel nennt die Zahlungsart', fs.readFileSync(path.join(WURZEL, 'backend/src/services/gutachtenAuftrag.js'), 'utf8').includes("'Zahlung: ' + (zahlartPruefen(auftrag.auswahl) === 'vorkasse'"));
  pruefe('UI: Zahlungsart nur mit Schalter (st.vorkasse), Vorgabe „Nach Erhalt“ angehakt, Hinweis auf den Zahlungslink, Status „Zahlung offen“',
    ui.includes('if (!st.vorkasse) return') && ui.includes('value="nach_erhalt" checked') && !ui.includes('value="vorkasse" checked') && ui.includes('schickt dir den Zahlungslink per E-Mail')
    && ui.includes("awaitingPayment: 'Zahlung offen'") && ui.includes('zahlart: zahlart() }'));
  /* Fenster: Boarding-Rahmen, schließt nur über ×/Schließen/Esc */
  pruefe('UI: Boarding-Rahmen (Markenleiste DealPilot, PRE-FLIGHT · BOARDING, Gold-Kopf mit Kicker)', ui.includes('class="gp-brand"') && ui.includes('PRE-FLIGHT · BOARDING') && ui.includes('class="gp-hero"')
    && ui.includes('RESTNUTZUNGSDAUER · ERSTEINSCHÄTZUNG') && ui.includes('RESTNUTZUNGSDAUER · GUTACHTEN'));
  const stilBlock = ui.slice(ui.indexOf('function stilEinmal()'), ui.indexOf('function fenster('));
  const hartesGold = (stilBlock.match(/#(c9a84c|e8cc7a|b8932f)(?![0-9a-f])/gi) || []).length, tokenGold = (stilBlock.match(/var\(--wl-(c9a84c|e8cc7a|b8932f), #(c9a84c|e8cc7a|b8932f)\)/gi) || []).length;
  pruefe('UI: Gold im Fensterstil nur über var(--wl-…) (Whitelabel)', hartesGold === tokenGold && tokenGold > 0, hartesGold + ' Gold-Literale, ' + tokenGold + ' davon als Token');
  /* Klick daneben: am echten Modul mit nachgebautem DOM */
  const fensterQuelle = ui.slice(ui.indexOf('function fenster('), ui.indexOf('function escZu('));
  const klickDaneben = (quelle) => {
    let handler = null, entfernt = false;
    const o = { id: '', className: '', innerHTML: '', addEventListener: (t, f) => { if (t === 'click') handler = f; }, remove: () => { entfernt = true; } };
    const c = { document: { createElement: () => o, body: { appendChild() {} }, addEventListener() {}, removeEventListener() {} }, el: (i) => (i === 'gp-overlay' ? (entfernt ? null : o) : { onclick: null }),
      esc: (x) => x, MARKE: 'gutachten.org', LOGO: '', schliessen: () => { entfernt = true; }, stilEinmal() {}, escZu() {} };
    vm.createContext(c); vm.runInContext(quelle + '\nthis.f = fenster;', c);
    c.f('voll'); entfernt = false;   /* fenster() raeumt zu Beginn ein altes Fenster ab */
    let gestoppt = false;
    if (handler) handler({ target: o, stopPropagation: () => { gestoppt = true; } });
    return { entfernt, gestoppt };
  };
  const echt = klickDaneben(fensterQuelle);
  pruefe('Klick daneben schließt das Fenster nicht (echte fenster(), Klick auf den Hintergrund)', echt.entfernt === false && echt.gestoppt === true, JSON.stringify(echt));
  const kaputt = klickDaneben(fensterQuelle.replace('if (e.target === o) e.stopPropagation();', 'if (e.target === o) schliessen();'));
  pruefe('Gegenprobe: schlösse der Hintergrund-Klick, würde es erkannt', kaputt.entfernt === true);
  pruefe('× und Esc schließen (gp-zu → schliessen, keydown Escape)', fensterQuelle.includes("el('gp-zu').onclick = schliessen;") && ui.includes("function escZu(e) { if (e.key === 'Escape' && el('gp-overlay')) schliessen(); }"));
}

/* ── K v7540 · Kaufpreisaufteilung (Formular purchase-price-allocation, Version 4, gelesen 12.12.2026) ── */
console.log('K  Kaufpreisaufteilung: Arten kpa-lite/kpa, Abbildung, Vereinbarung, nie automatisch an den Partner, Fenster und BMF-Karte');
{
  const vm = require('vm');
  const dK = JSON.parse(fs.readFileSync(path.join(WURZEL, 'tools/evalion-beispiele/live-definition-kpa.json'), 'utf8')).data;
  pruefe('KPA-Definition abgelegt: ein Formular, Ersteinschätzung und Gutachten', dK && dK.metadata && JSON.stringify(dK.metadata.submissionCapabilities) === '["initialAssessment","fullRequest"]');
  /* Backend: Arten und Zeilen */
  pruefe('evalionClient: kpa-lite und kpa → purchase-price-allocation, RND-Formulare unverändert', ev.FORMULARE['kpa-lite'] === 'purchase-price-allocation' && ev.FORMULARE.kpa === 'purchase-price-allocation'
    && ev.FORMULARE.lite === 'remaining-useful-life-lite' && ev.FORMULARE.voll === 'remaining-useful-life');
  pruefe('artVonZeile: Bestellart aus ergebnis.bestellung, RND wie bisher', ev.artVonZeile({ formular: 'purchase-price-allocation', ergebnis: { bestellung: 'initialAssessment' } }) === 'kpa-lite'
    && ev.artVonZeile({ formular: 'purchase-price-allocation', ergebnis: { bestellung: 'fullCalculation' } }) === 'kpa' && ev.artVonZeile({ formular: 'remaining-useful-life-lite' }) === 'lite'
    && ev.artVonZeile({ formular: 'remaining-useful-life' }) === 'voll' && ev.istKpa('kpa') && ev.istKpa('kpa-lite') && !ev.istKpa('voll'));
  const ek = ev.ergebnisKpa({ bestellung: 'initialAssessment', zahlung: 'x', weg: 'y', ms: 3, kunden_mail: 'a@b.test', irgendwas: { wert: 1 } });
  pruefe('ergebnisKpa: interne Schlüssel raus, Rückmeldung des Partners roh (kein Feld erfunden)', JSON.stringify(ek) === '{"irgendwas":{"wert":1}}' && ev.ergebnisKpa({ bestellung: 'initialAssessment' }) === null);
  const vL = GA.vereinbarungKpa('kpa-lite'), vV = GA.vereinbarungKpa('kpa'), agP = Object.keys(dK.schema.properties.agreement.properties);
  pruefe('Vereinbarung Ersteinschätzung: initialAssessment ohne Zahlart und Widerruf (Schema: nur bei fullCalculation)', vL.orderChoice === 'initialAssessment' && !('paymentType' in vL) && !('acceptServiceWithdrawalTerms' in vL) && vL.acceptTerms === true && vL.acceptPrivacy === true);
  pruefe('Vereinbarung Gutachten: fullCalculation, postPay, alle Schlüssel im Schema', vV.orderChoice === 'fullCalculation' && vV.paymentType === 'postPay' && Object.keys(vV).concat(Object.keys(vL)).every((k) => agP.includes(k)));
  const ag2 = { FIRMA: 'Muster Solution (Test)', VORNAME: 'Max', NACHNAME: 'Muster', STRASSE: 'Musterweg', HNR: '1', PLZ: '12345', ORT: 'Musterstadt', EMAIL: 'auftrag@muster.test', TELEFON: '+49 000 000' }, alt2 = {};
  Object.keys(ag2).forEach((k) => { alt2[k] = process.env['GUTACHTEN_AUFTRAGGEBER_' + k]; process.env['GUTACHTEN_AUFTRAGGEBER_' + k] = ag2[k]; });
  const rqK = GA.requesterFuerPartner(GA.auftraggeber(), 'kpa-lite'), rqR = GA.requesterFuerPartner(GA.auftraggeber(), 'lite'), rqP = Object.keys(dK.schema.properties.requester.properties);
  Object.keys(ag2).forEach((k) => { if (alt2[k] === undefined) delete process.env['GUTACHTEN_AUFTRAGGEBER_' + k]; else process.env['GUTACHTEN_AUFTRAGGEBER_' + k] = alt2[k]; });
  pruefe('Requester KPA: nur Schlüssel des Schemas (additionalProperties false), kein leadSource, Zustimmungen gesetzt', Object.keys(rqK).every((k) => rqP.includes(k)) && !('leadSource' in rqK) && rqK.acceptPrivacy === true && rqK.acceptTerms === true,
    Object.keys(rqK).filter((k) => !rqP.includes(k)).join(','));
  pruefe('Gegenprobe: der RND-Requester trüge leadSource und fiele am KPA-Schema durch', 'leadSource' in rqR && !Object.keys(rqR).every((k) => rqP.includes(k)));
  const pk = GA.preisKpa();
  pruefe('Preis KPA: kein Betrag geraten (Preis auf Anfrage), Text ohne Gedankenstrich und Semikolon', pk.endpreis === null && pk.honorar === null && pk.individuell === true && !/[–;]/.test(pk.text + pk.leistung));
  pruefe('Route: Gutachten KPA geht nie automatisch an den Partner, nur über /auftraege, Absenden gesperrt', route.includes('&& ga.beauftragungAktiv() && !kpa;') && route.includes("if (kpaArt === 'kpa')")
    && /b\.art === 'kpa'[\s\S]{0,200}ueber_bestellung/.test(route) && route.includes("ergebnis") && route.includes("bestellung: ev.KPA_BESTELLUNG['kpa-lite']") && route.includes('bestellung: ev.KPA_BESTELLUNG.kpa') && ev.KPA_BESTELLUNG.kpa === 'fullCalculation' && ev.KPA_BESTELLUNG['kpa-lite'] === 'initialAssessment');
  pruefe('Route: KPA speichert keinen RND-Kern, Liste und Einzelsicht mit ergebnisKpa', route.includes('ev.ergebnisKpa(') && route.includes('ev.artVonZeile(z)'));
  /* Abbildung am Formular, erfundene Objekte */
  const KPA_BEWUSST_LEER = { 'property.apartmentDescription': 1, 'property.unitDescription': 1, files: 1, 'parkingSpaces.numberOfUndergroundParkingSpaces': 1,
    'parkingSpaces.parkingCoOwnershipShareNumerator': 1, 'parkingSpaces.parkingCoOwnershipShareDenominator': 1, additionalLandAreas: 1, standardLandValueDeterminationRequested: 1,
    'repairAndInvestment.repairAndInvestmentNeeds': 1, 'repairAndInvestment.commentsOnRequirements': 1, 'requester.acceptTerms': 1, 'requester.acceptPrivacy': 1, 'owner.ownerDetailsData': 1,
    'agreement.orderChoice': 1, 'agreement.paymentType': 1, 'agreement.acceptTerms': 1, 'agreement.acceptPrivacy': 1, 'agreement.acceptServiceWithdrawalTerms': 1, 'agreement.generalComments': 1, 'agreement.discountCode': 1 };
  const ohneK = []; A.felder(dK).forEach((g) => g.fields.forEach((f) => { const p = A.feldPfad(f); if (!(f.hidden === true || f.inputType === 'hidden') && !KPA_BEWUSST_LEER[p] && !A.REGELN.some((r) => r[0].test(p))) ohneK.push(p); }));
  pruefe('KPA: jedes Eingabefeld hat eine Regel oder ist bewusst leer (Freitext, Unterlagen, Vereinbarung vom Server)', !ohneK.length, ohneK.join(' '));
  const ETW_K = { objart: 'ETW', str: 'Musterweg', hnr: '5', plz: '12345', ort: 'Musterstadt', baujahr: '1972', wfl: '78,5', nhk_geschosse: '1', nhk_dach: '2', kp: '210000', nk: '21430.5', nkm: '650',
    kaufdat: '2025-03-14', mea: '7,06', gsfl: '1200', brw: '180', garagen: '1', stellpl_aussen: '0', stellplatz_miete_monat: '40', inv_stellplatz: '8000', eig_struktur: 'allein', rnd_gutachten: 'partner',
    mod: { dach: '> 20 Jahre', fenster: '10 - 20 Jahre', leitungen: 'Keine/Nie', heizung: '5 - 10 Jahre', aussenwand: 'Keine/Nie', baeder: '< 5 Jahre', innenausbau: 'Kernsanierung', grundriss: 'Keine/Nie' } };
  const sammelnAus = (def, o) => { const v = A.vorbelegenMitHerkunft(def, o, {}); const w = {}; A.felder(def).forEach((g) => g.fields.forEach((f) => { const p = A.feldPfad(f), x = A.holen(v.data, p); if (x !== undefined) w[p] = String(x); })); return { v, s: A.sammeln(def, w) }; };
  const e1 = sammelnAus(dK, ETW_K).s;
  pruefe('ETW: Kategorie Wohnung, Art Wohnungseigentum, MEA 7,06 % = 706/10000', e1.property.category === 'apartment' && e1.property.type === 'residentialProperty'
    && e1.property.propertyCoOwnershipShareNumerator === '706' && e1.property.propertyCoOwnershipShareDenominator === '10000', JSON.stringify(e1.property));
  const pd = e1.propertyDetails || {};
  pruefe('ETW: Wohnfläche 78,5 (nicht 785), Kaufpreis, Nebenkosten 21.430,50, Miete, Kaufdatum TT.MM.JJJJ, Baujahr', pd.livingSpace === 78.5 && pd.purchasePriceWithoutUtilCost === 210000 && pd.utilCost === 21430.5
    && pd.monthlyNetBaseRent === 650 && pd.dateOfPurchaseContract === '14.03.2025' && pd.originalYearOfConstruction === 1972 && !('numberOfUnits' in pd), JSON.stringify(pd));
  pruefe('ETW: Geschosse/Keller/Dach aus NHK, vorhandenes RND-Gutachten von gutachten.org', pd.numberOfFullFloors > 0 && pd.basementOrSouterrain === 'basement' && pd.attic === 'notDevelopedButDevelopable'
    && pd.existingRulAppraisal === 'yes' && pd.existingRulAppraisalByEvalion === 'yes');
  pruefe('ETW: Stellplätze, Grundstück, Bodenrichtwert', JSON.stringify(e1.parkingSpaces) === '{"numberOfOutdoorParkingSpaces":0,"numberOfGarages":1,"monthlyParkingSpaceRent":40,"parkingSpacesPurchasePrice":8000}'
    && e1.plotDetails.plotArea === 1200 && e1.plotDetails.standardLandValue === 180, JSON.stringify([e1.parkingSpaces, e1.plotDetails]));
  pruefe('ETW: acht Modernisierungen über dieselbe Stufenskala wie die Restnutzungsdauer', Object.keys(e1.modernizations || {}).length === 8 && e1.modernizations.roofRenovation === 'moreThanTwentyYears'
    && e1.modernizations.modernisationOfWindows === 'fifteenToTwentyYears' && e1.modernizations.modernisationOfHeating === 'fiveToTenYears' && e1.modernizations.modernisationOfFloorPlan === 'none', JSON.stringify(e1.modernizations));
  /* jeder vorbelegte Auswahlwert steht in den Optionen seines Feldes */
  const optFehl = []; A.felder(dK).forEach((g) => g.fields.forEach((f) => { const p = A.feldPfad(f), w = A.holen(e1, p); if (w === undefined || !Array.isArray(f.options) || !f.options.length) return;
    if (!A.sichtbar(f, e1)) return; if (!f.options.some((o) => String(o.value) === String(w))) optFehl.push(p + '=' + w); }));
  pruefe('ETW: jeder vorbelegte Auswahlwert steht in den Optionen des sichtbaren Feldes', !optFehl.length, optFehl.join(' '));
  const MFH_K = { objart: 'MFH', baujahr: '1958', wfl: '606,5', einheiten: '8', nhk_geschosse: '4', kp: '1.250.000', mea: '', gsfl: '980', brw: '320', eig_struktur: 'allein', mod: {} };
  const e2 = sammelnAus(dK, MFH_K).s;
  pruefe('MFH: Gebäude, Mehrfamilienhaus, 8 Einheiten, ohne MEA, ohne erfundene Modernisierung, ohne Gutachten-Angabe', e2.property.category === 'building' && e2.property.type === 'multiFamilyHouses'
    && e2.propertyDetails.numberOfUnits === 8 && e2.propertyDetails.livingSpace === 606.5 && e2.propertyDetails.purchasePriceWithoutUtilCost === 1250000 && !('propertyCoOwnershipShareNumerator' in e2.property)
    && !e2.modernizations && !('existingRulAppraisal' in e2.propertyDetails), JSON.stringify(e2));
  const e3 = sammelnAus(dK, { objart: 'WGH' }).v;
  pruefe('WGH: Wohnanteil über 50 % nur als Ableitung gekennzeichnet', e3.data.property.type === 'residentialAndCommercialBuildingsHighResidentialShareOver50' && e3.herkunft['property.type'].art === 'abgeleitet');
  pruefe('MEA-Bruch: 7,06 → 706/10000, 33,333 → 333330/1000000, 0 und 120 → keiner', JSON.stringify(A.meaBruch('7,06')) === '{"zaehler":"706","nenner":"10000"}'
    && JSON.stringify(A.meaBruch('33,333')) === '{"zaehler":"333330","nenner":"1000000"}' && A.meaBruch('0') === null && A.meaBruch('120') === null);
  const tf = A.felder(dK).flatMap((g) => g.fields).find((f) => A.feldPfad(f) === 'additionalLandAreas');
  const tl = tf ? A.wertAusEingabe(tf, [{ plotSubArea: '1.250', nameOfSubPlot: 'Garten', standardLandValue: '12,5' }], dK.schema) : null;
  pruefe('Teilflächen-Liste: Zahlen nach dem Schema der Einträge (1.250 → 1250, 12,5 → 12.5)', tl && tl[0].plotSubArea === 1250 && tl[0].standardLandValue === 12.5 && tl[0].nameOfSubPlot === 'Garten', JSON.stringify(tl));
  /* RND unverändert: dieselben Objekte am Lite-Formular wie vor v7540 */
  const dLite = JSON.parse(fs.readFileSync(path.join(WURZEL, 'tools/evalion-beispiele/live-definition-lite.json'), 'utf8')).data;
  const rl = A.vorbelegenMitHerkunft(dLite, ETW_K, {}).data;
  pruefe('RND-Formular: keine KPA-Felder, Objektart wie bisher', JSON.stringify(rl).indexOf('purchasePrice') === -1 && JSON.stringify(rl).indexOf('CoOwnership') === -1 && rl.property && rl.property.type !== 'residentialProperty');
  /* Gegenproben */
  const sic = {}; ['roofRenovation', 'modernisationOfWindows', 'modernisationOfPiping', 'modernisationOfHeating', 'modernisationOfThermalInsulation', 'modernisationOfBathrooms', 'modernisationOfInteriorFinishes', 'modernisationOfFloorPlan']
    .forEach((k) => { sic[k] = A.MOD_BAUTEIL[k]; delete A.MOD_BAUTEIL[k]; });
  const g1 = sammelnAus(dK, ETW_K).s; Object.assign(A.MOD_BAUTEIL, sic);
  pruefe('Gegenprobe: ohne die KPA-Bauteilnamen blieben die Modernisierungen leer', !g1.modernizations);
  const sicT = A.KPA_TYP.ETW; delete A.KPA_TYP.ETW; const g2 = sammelnAus(dK, ETW_K).s; A.KPA_TYP.ETW = sicT;
  pruefe('Gegenprobe: ohne KPA-Objektart bliebe die Art leer (RND-Werte passen nicht)', !g2.property.type);
  /* Frontend */
  const rb = ui.slice(ui.indexOf('var REITER = {'), ui.indexOf('function reiterBauen'));
  const fehlG = A.felder(dK).map((g) => g.id).filter((id) => !rb.slice(rb.indexOf("'kpa-lite'")).includes("'" + id + "'"));
  pruefe('Fenster: Reiter kpa-lite und kpa decken jede Gruppe des Formulars ab', rb.includes("'kpa-lite': [") && rb.includes('kpa: [') && !fehlG.length, fehlG.join(' '));
  pruefe('Fenster: KPA-Knöpfe hinter Vorschau gutachten_org, verfuegbar() mit Freischaltung und Anbindung', ui.includes("kpa: [['gp-kpa-lite', 'Ersteinschätzung anfragen', 'kpa-lite'], ['gp-kpa', 'Gutachten beauftragen', 'kpa']]")
    && /function verfuegbar\(\)[\s\S]{0,300}frei\('gutachten_org'\)[\s\S]{0,200}s\.freigeschaltet && s\.konfiguriert/.test(ui) && ui.includes('verfuegbar: verfuegbar'));
  pruefe('Fenster über dem BMF-Fenster (z-index 10010 > 9999)', ui.includes('#gp-overlay.rnd-wiz-overlay{z-index:10010}') && /\.bmfmo-overlay\s*\{[^}]*z-index:\s*9999/.test(fs.readFileSync(path.join(WURZEL, 'frontend/css/bmf-modal.css'), 'utf8')));
  pruefe('Fenster: Liste je Sorte (RND oder KPA), KPA ohne RND-Übernahme, Agreement vom Server', ui.includes('istKpa(a.art) === istKpa(art)') && ui.includes('!istKpa(a.art) && rndJahre(res)') && ui.includes("((st.art === 'voll' || istKpa(st.art)) && /^agreement\\./.test(p))"));
  const bmf = fs.readFileSync(path.join(WURZEL, 'frontend/js/bmf-bodenabschlag.js'), 'utf8');
  pruefe('BMF-Karte: gutachten.org mit Knöpfen, sonst weiter openExpert (Rückfall)', bmf.includes("DpGutachterpartner.knoepfeIn(el('bmf-boden-gp-kpa'), '-bmf', 'kpa')") && bmf.includes('DpGutachterpartner.verfuegbar()')
    && bmf.includes("DealPilotDealAction.openExpert({ typ: 'kaufpreisaufteilung'") && bmf.includes('window._dpKpaGutachtenWerte = function'));
  pruefe('Knopfstil gilt auch in der BMF-Karte', ui.includes(':is(#afa-eigen-box,#bmf-boden-gp,#bmf-boden-gp-kpa) button.gp-knopf'));
  /* Kundentexte: echte Funktion bestellungKpaHtml und die Ersteinschätzungs-Texte, ohne Tags, ohne „–“ und „;“ */
  const fq = ui.slice(ui.indexOf('function bestellungKpaHtml()'), ui.indexOf('\n  }', ui.indexOf('function bestellungKpaHtml()')) + 4);
  const c = { esc: (x) => String(x), MARKE: 'gutachten.org', st: { ueber: 'Junker Immobilien' }, KUNDE: [['vorname', 'Vorname', 'text']] }; vm.createContext(c);
  vm.runInContext(fq + '\nthis.t = bestellungKpaHtml();', c);
  const txt = c.t.replace(/<[^>]*>/g, ' ');
  const kpaLiteTxt = (ui.match(/Die Ersteinschätzung zur Kaufpreisaufteilung ist[^\n]*/) || [''])[0].replace(/<[^>]*>/g, ' ').replace(/' \+[^+]*\+ '/g, ' ');
  const kartenTxt = (bmf.match(/Kaufpreisaufteilung durch einen Sachverständigen von gutachten\.org[^<]*/) || [''])[0];
  pruefe('Kundentexte KPA ohne „–“ und „;“, Preis auf Anfrage, kein Betrag', txt.includes('Preis auf Anfrage') && !/[–;]/.test(txt) && !/\d+\s*€/.test(txt) && kpaLiteTxt && !/[–;]/.test(kpaLiteTxt) && kartenTxt && !/[–;]/.test(kartenTxt), txt.slice(0, 200));
}

/* ── D Live gegen die TEST-Umgebung ─────────────────────────────────── */
if (arg('live')) {
  console.log('D  Live (nur Testumgebung)');
  const envDatei = arg('env');
  if (envDatei && envDatei !== true) {
    for (const z of fs.readFileSync(path.resolve(envDatei), 'utf8').split(/\r?\n/)) {
      const m = z.match(/^\s*(EVALION_[A-Z_]+)\s*=\s*(.*?)\s*$/); if (m) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  } else Object.keys(ENV_ALT).forEach((k) => { if (ENV_ALT[k]) process.env[k] = ENV_ALT[k]; });
  const k = ev.konfig();
  if (!k) { console.log('  ROT  keine Zugangsdaten (EVALION_BASE_URL/KEY_ID/SECRET)'); process.exit(1); }
  if (k.umgebung !== 'test' || !/staging/.test(k.host)) { console.log('  ROT  ABBRUCH: kein Test-Host (' + k.host + ') — live nur gegen die Testumgebung'); process.exit(2); }
  const ids = [];
  const def = await ev.api.formular(ev.FORMULARE.lite);
  pruefe('Formular lite abrufen (200)', def.ok && def.body && def.body.data && def.body.data.ui, def.status + ' ' + JSON.stringify(def.body).slice(0, 160) + (def.zeitabweichung_s != null ? ' Zeitabweichung ' + def.zeitabweichung_s + ' s' : ''));
  const defV = await ev.api.formular(ev.FORMULARE.voll);
  pruefe('Formular voll abrufen (200)', defV.ok && defV.body && defV.body.data && defV.body.data.ui, defV.status + ' ' + JSON.stringify(defV.body).slice(0, 160));
  if (def.ok) {
    const ablage = arg('ablage');
    if (ablage && ablage !== true) { fs.writeFileSync(path.join(ablage, 'def-lite.json'), JSON.stringify(def.body, null, 1)); if (defV.ok) fs.writeFileSync(path.join(ablage, 'def-voll.json'), JSON.stringify(defV.body, null, 1)); }
    const d = def.body.data;
    const faelle = [
      { objart: 'MFH', str: 'Ravensberger Weg', hnr: '38', plz: '33602', ort: 'Bielefeld', baujahr: '1965', mod: { dach: '10 - 20 Jahre', fenster: '5 - 10 Jahre', heizung: '< 5 Jahre', aussenwand: 'Keine/Nie', baeder: '10 - 20 Jahre', innenausbau: '> 20 Jahre', leitungen: '> 20 Jahre', grundriss: 'Keine/Nie' } },
      { objart: 'MFH', str: 'Bismarckstr.', hnr: '27', plz: '32756', ort: 'Detmold', baujahr: '1928', mod: { dach: '5 - 10 Jahre', fenster: '10 - 20 Jahre', heizung: '5 - 10 Jahre', aussenwand: 'Keine/Nie', baeder: '> 20 Jahre', innenausbau: 'Keine/Nie', leitungen: '10 - 20 Jahre', grundriss: 'Keine/Nie' } },
      { objart: 'ETW', str: 'Ravensberger Weg', hnr: '38', plz: '33602', ort: 'Bielefeld', baujahr: '1965', wfl: '68', mod: { dach: '10 - 20 Jahre', fenster: '< 5 Jahre', heizung: '< 5 Jahre', aussenwand: 'Keine/Nie', baeder: '< 5 Jahre', innenausbau: '5 - 10 Jahre', leitungen: '> 20 Jahre', grundriss: 'Keine/Nie' } }
    ];
    const anfrager = { vorname: 'DealPilot', nachname: 'Test', email: 'dealpilot-test@example.com', telefon: '+491700000000', firma: 'DealPilot Test',
      str: 'Ravensberger Weg', hnr: '38', plz: '33602', ort: 'Bielefeld' };
    /* Pflichtfelder, die DealPilot nicht kennt, fuer den Test aus den Optionen der Definition */
    const ergaenzen = (def0, data) => {
      A.felder(def0).forEach((g) => g.fields.forEach((f) => {
        const p = A.feldPfad(f);
        if (f.inputType === 'file' || A.holen(data, p) !== undefined || !A.sichtbar(f, data)) return;
        const o = A.optionen(f, def0.schema);
        if (/^requester\.title$/.test(p)) A.setzen(data, p, (o.find((x) => x.value === 'company') || o[0] || {}).value);
        else if (/acceptPrivacy|acceptTerms/.test(p)) A.setzen(data, p, true);
        else if (/leadSource$/.test(p) && o.length) A.setzen(data, p, (o.find((x) => x.value === 'other') || o[0]).value);
        else if (/leadSourceDetails$/.test(p)) A.setzen(data, p, 'DealPilot Schnittstellentest');
        else if (/renovation\.hasRenovations$/.test(p)) A.setzen(data, p, 'no');
        else if (/scopeOfChanges$/.test(p) && o.length) A.setzen(data, p, o[0].value);
        else if (/(^|\.)country$/.test(p)) A.setzen(data, p, 'DE');
        else if (/(^|\.)(postalCode)$/.test(p)) A.setzen(data, p, '33602');
        else if (/(^|\.)(streetNumber)$/.test(p)) A.setzen(data, p, '38');
        else if (/companyName$/.test(p)) A.setzen(data, p, 'DealPilot Test');
      }));
      return data;
    };
    /* v3570: Standard 1 Anfrage (Testumgebung schonen), ueber den Direktweg wie die App; --formularweg = Form-API */
    const n = Math.max(1, Math.min(3, parseInt(arg('anzahl'), 10) || 1));
    for (let i = 0; i < n && !arg('formularweg'); i++) {
      const fall = faelle[i % faelle.length];
      const data = ergaenzen(d, A.vorbelegen(d, fall, anfrager));
      A.setzen(data, 'requester.acceptPrivacy', true);
      const t0 = Date.now();
      const r = await ev.api.direkt(ev.liteZuDirekt(data, ev.idemSchluessel('dp-pruef-lite')));
      const dd = (r.body && r.body.data) || {}, res = ev.ergebnisNormal(dd.result);
      pruefe('Lite ' + (i + 1) + ' (Direktweg): 201 mit Ergebnis sofort', r.status === 201 && res && res.rnd_jahre > 0, r.status + ' ' + JSON.stringify(r.body).slice(0, 400));
      console.log('       customerEmailWillBeSentByEvalion = ' + JSON.stringify(dd.customerEmailWillBeSentByEvalion));
      ids.push({ art: 'lite direkt', fall: fall.objart + ' ' + fall.str + ' ' + fall.hnr + ', ' + fall.ort + ', Bj ' + fall.baujahr, requestId: dd.evalionRequestId, nummer: dd.evalionRequestNumber,
        status: 'Ergebnis nach ' + (Date.now() - t0) + ' ms', rnd: res && res.rnd_jahre, afa: res && res.annualDepreciation, spanne: res && res.finalRangeRUL });
    }
    for (let i = 0; i < n && arg('formularweg'); i++) {
      const fall = faelle[i % faelle.length];
      let data = A.vorbelegen(d, fall, anfrager);
      /* Lite: Adresse und Personendaten vollstaendig (das Doku-Beispiel ist gekuerzt) */
      A.setzen(data, 'property.address', Object.assign({ streetName: fall.str, streetNumber: fall.hnr, postalCode: fall.plz, city: fall.ort, country: 'DE' }, A.holen(data, 'property.address') || {}));
      data = ergaenzen(d, data);
      const c = await ev.api.anlegen(ev.FORMULARE.lite, data, ev.idemSchluessel('dp-pruef-lite'));
      pruefe('Lite ' + (i + 1) + ': Entwurf angelegen (201, draft, ETag)', c.status === 201 && c.body.data.status === 'draft' && !!c.etag, c.status + ' ' + JSON.stringify(c.body).slice(0, 300));
      if (!c.ok) continue;
      const rid = c.body.data.requestId;
      const s = await ev.api.absenden(rid, c.etag, ev.idemSchluessel('dp-pruef-absenden'));
      const res = ev.ergebnisNormal(s.body && s.body.data && s.body.data.result);
      pruefe('Lite ' + (i + 1) + ': absenden (200) mit Ergebnis', s.ok && res && res.rnd_jahre > 0, s.status + ' ' + JSON.stringify(s.body).slice(0, 400));
      ids.push({ art: 'lite', fall: fall.objart + ' ' + fall.str + ' ' + fall.hnr + ', ' + fall.ort + ', Bj ' + fall.baujahr, requestId: rid, nummer: c.body.data.requestNumber,
        status: s.body && s.body.data && s.body.data.status, rnd: res && res.rnd_jahre, afa: res && res.annualDepreciation, spanne: res && res.finalRangeRUL });
      const l = await ev.api.lesen(rid);
      pruefe('Lite ' + (i + 1) + ': Stand lesen (200)', l.ok && l.body.data.requestId === rid, l.status);
    }
    if (defV.ok && arg('voll-entwurf')) {
      const dv = defV.body.data;
      let data = ergaenzen(dv, A.vorbelegen(dv, faelle[0], anfrager));
      const c = await ev.api.anlegen(ev.FORMULARE.voll, data, ev.idemSchluessel('dp-pruef-voll'));
      pruefe('Voll: Entwurf angelegt (201, draft)', c.status === 201 && c.body.data.status === 'draft', c.status + ' ' + JSON.stringify(c.body).slice(0, 400));
      if (c.ok) {
        const e = { art: 'voll (Entwurf)', fall: 'MFH Ravensberger Weg 38, Bielefeld, Bj 1965', requestId: c.body.data.requestId, nummer: c.body.data.requestNumber, status: c.body.data.status };
        const p = await ev.api.aendern(e.requestId, { property: { description: 'DealPilot Schnittstellentest' } }, c.etag);
        pruefe('Voll: Merge Patch mit If-Match', p.ok || p.status === 400, p.status + ' ' + JSON.stringify(p.body).slice(0, 300));
        if (arg('voll-absenden')) {
          const l = await ev.api.lesen(e.requestId);
          const s = await ev.api.absenden(e.requestId, l.etag, ev.idemSchluessel('dp-pruef-voll-absenden'));
          pruefe('Voll: absenden', s.ok, s.status + ' ' + JSON.stringify(s.body).slice(0, 400));
          e.status = s.body && s.body.data && s.body.data.status; e.art = 'voll (abgesendet)';
          if (!s.ok) e.fehler = JSON.stringify(s.body).slice(0, 400);
        }
        ids.push(e);
      }
    }
  }
  console.log('\nAnfragen an die Testumgebung:');
  ids.forEach((x) => console.log('  ' + x.art + ' · ' + x.fall + ' · ' + x.requestId + ' · ' + (x.nummer || '') + ' · ' + (x.status || '') + (x.rnd ? ' · RND ' + x.rnd + ' J · AfA ' + x.afa + ' %' + (x.spanne ? ' · Spanne ' + x.spanne : '') : '')));
}

console.log('\n' + (punkte - fehler) + ' von ' + punkte + ' Punkten grün' + (fehler ? ', ' + fehler + ' ROT' : ''));
process.exit(fehler ? 1 : 0);
