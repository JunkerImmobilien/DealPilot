#!/usr/bin/env node
/* tools/stufe3-vorschau-pruefen.mjs · stufe3-vorschau-1 (v6680, 08.12.2026)
 *
 * Prüft die Vorschau „Welche Qualitätsstufe erreicht ein Bericht Stufe 3 für dieses Objekt?“
 *   A  lib/stufe3_vorschau.js an erfundenen Quercheck-Ergebnissen (je Kennzahl und Verfahren), ohne DB/Netz
 *   B  Kundentext: kein Gedankenstrich, kein Semikolon, keine Beträge, keine Werte (Zins, Faktor) in der Antwort
 *   C  Kette: Route im mb-Dienst (nurWertBasis + ohneMarktdaten, dieselbe Funktion), Proxy im Haupt-Backend,
 *      nurCache im Marktdatenweg, Frontend-Modul eingebunden, Buster, Feld uk_herkunft im Bericht
 *   G  Gegenproben: je eine Stelle verbogen (Kopie der Lib), der Prüfer muss rot werden
 *   L  --live (NUR Staging): die jüngsten Berichte Stufe 3 mit noch vorhandenem Objekt; Vorschau aus dem
 *      Objekt gegen die Stufen des GESPEICHERTEN Berichts (dieselbe Lesefunktion). Schreibt nichts.
 *      Treffer je Kennzahl und Verfahren, Objekte mit geänderten Stammdaten getrennt gezählt.
 *
 * Aufruf: node tools/stufe3-vorschau-pruefen.mjs [--live] [--anzahl=12]     RC=0 sauber */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIB = path.join(WURZEL, 'marktbericht/backend/src/lib/stufe3_vorschau.js');
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const LIVE = process.argv.includes('--live');
const JETZT = process.argv.includes('--jetzt');   /* Vorschau gegen den Berichtsweg HEUTE mit Marktdaten (kostet je Objekt einen Marktdatenabruf) */
let n = 0, rot = 0;
const ok = (b, t) => { n++; if (!b) rot++; console.log((b ? '  ok  ' : '  ROT ') + t); return b; };
const lies = (p) => fs.readFileSync(path.join(WURZEL, p), 'utf8');

/* ── Fälle (erfunden, Struktur wie mb.market_reports.payload.cross_check) ── */
const FAELLE = [
  { name: 'EFH NRW: Sachwert führt, Faktor A, IRW A, UK amtlich', vorschau: false,
    d: { land_value: { available: true, source: 'BORIS-NRW', value_sqm: 125 }, herkunft: { stufe: 'A', ebene: 'amtlich' },
      cross_check: { sachwert: { available: true, marktangepasst: true, sachwertfaktor: { wert: 0.9, stufe: 'A' } },
        ertragswert: { available: false, nicht_ausgewiesen: true }, ertragswert_kern: { vollstaendig: true, lzs: { stufe: 'A' } },
        vergleichswert_irw: { stufe: 'A' }, flaeche: { uk_herkunft: 'A', erheblich: true },
        verfahrenswahl: { verfahren: 'sachwert', stuetzend: 'vergleichswert' } } },
    soll: { brw: 'A', lzs: 'A', swf: 'A', uk: 'A', vergleich: 'A', v_sachwert: 'A*', v_vergleichswert: 'A' } },
  { name: 'MFH: Ertragswert führt, Zins D, Sachwert nicht maßgeblich, Miete Näherung', vorschau: false,
    d: { land_value: { available: true, source: 'BORIS-D WMS' }, herkunft: { stufe: 'D', ebene: 'auffangwert' },
      cross_check: { sachwert: { available: false, nicht_massgeblich: true }, ertragswert: { available: true, liegenschaftszins_stufe: 'D', miete_stufe: { code: 'naeherung' } },
        verfahrenswahl: { verfahren: 'ertragswert' } } },
    soll: { lzs: 'D', swf: '-', miete: 'N', v_ertragswert: 'D*', v_sachwert: '-' } },
  { name: 'Zins A auf Landesebene gilt als B', vorschau: false,
    d: { land_value: { available: true, source: 'x' }, herkunft: { stufe: 'A', ebene: 'landeswert' },
      cross_check: { ertragswert: { available: true, liegenschaftszins_stufe: 'A', miete_stufe: { code: 'mietspiegel' } }, verfahrenswahl: { verfahren: 'ertragswert' } } },
    soll: { lzs: 'B', miete: 'A', v_ertragswert: 'B*' } },
  { name: 'Bodenrichtwert gebührenpflichtig = Sperre mit Weg', vorschau: true,
    d: { land_value: { available: false, reason: 'wert_gebuehrenpflichtig' }, herkunft: { stufe: 'N', ebene: 'dealpilot_formel' },
      cross_check: { ertragswert: { available: true, liegenschaftszins_stufe: 'N' }, verfahrenswahl: { verfahren: 'ertragswert' } } },
    soll: { brw: 'S', lzs: 'N', v_ertragswert: 'N*' } },
  { name: 'Bodenrichtwert eigene Angabe = E', vorschau: true,
    d: { land_value: { available: true, source: 'dealpilot-eingabe' }, cross_check: { ertragswert: { available: true, liegenschaftszins_stufe: 'A' }, verfahrenswahl: { verfahren: 'ertragswert' } } },
    soll: { brw: 'E' } },
  { name: 'ETW ohne amtliche Basis, Vorschau: Vergleichswert M erwartet und führend', vorschau: true,
    d: { land_value: { available: true, source: 'x' }, cross_check: { ertragswert: { available: true, liegenschaftszins_stufe: 'A' },
      verfahrenswahl: { verfahren: null, fehlt: 'vergleichspreise' }, angebotswert: { verfuegbar: false, grund: 'keine_angebote' } } },
    soll: { vergleich: 'M', v_vergleichswert: 'M*' } },
  { name: 'Dasselbe im gespeicherten Bericht ohne Angebote: kein M', vorschau: false,
    d: { land_value: { available: true, source: 'x' }, cross_check: { ertragswert: { available: true, liegenschaftszins_stufe: 'A' },
      verfahrenswahl: { verfahren: null, fehlt: 'vergleichspreise' }, angebotswert: { verfuegbar: false, grund: 'keine_angebote' } } },
    soll: { vergleich: '-', v_vergleichswert: '-' } },
  { name: 'Angebotswert im Bericht = M (neben dem führenden Ertragswert)', vorschau: false,
    d: { land_value: { available: true, source: 'x' }, cross_check: { ertragswert: { available: true, liegenschaftszins_stufe: 'A' },
      verfahrenswahl: { verfahren: 'ertragswert' }, angebotswert: { verfuegbar: true, stufe: 'M' } } },
    soll: { vergleich: 'M', v_vergleichswert: 'M', v_ertragswert: 'A*' } },
  { name: 'Sachwertfaktor-Sperre (Datensatz unvollständig) = S, ohne Ausschuss = ?', vorschau: false,
    d: { land_value: { available: true, source: 'x' }, cross_check: { sachwert: { available: true, marktangepasst: false, sachwertfaktor_grund: 'datensatz_unvollstaendig' },
      verfahrenswahl: { verfahren: 'sachwert' } } },
    soll: { swf: 'S', v_sachwert: 'S*' } },
  { name: 'UK Näherung = N, Sperre = S, nicht angepasst = F, WGFZ amtlich', vorschau: false,
    d: { cross_check: { flaeche: { uk_herkunft: 'N', wgfz: { verfuegbar: true } } } }, soll: { uk: 'N', wgfz: 'A' } },
  { name: 'UK ohne Feld uk_herkunft (älterer Bericht): Sperre aus umrechnung_nicht_angewandt', vorschau: false,
    d: { cross_check: { flaeche: { bodenwert_nicht_angepasst: true, umrechnung_nicht_angewandt: { grund: 'sperre' } } } }, soll: { uk: 'S' } },
  { name: 'Ertragswert nicht berechenbar = ?', vorschau: true,
    d: { land_value: { available: false }, cross_check: { ertragswert: { available: false, grund: 'Der Reinertrag ist null.' }, verfahrenswahl: { verfahren: 'ertragswert' } } },
    soll: { brw: 'F', v_ertragswert: 'F*' } },
];

async function pruefeLib(url, still) {
  const L = await import(url + '?t=' + Date.now() + Math.random());
  let fehler = 0;
  for (const f of FAELLE) {
    const s = L.stufenAusBericht(f.d, { vorschau: f.vorschau });
    const k = L.stufenKurz(s);
    const ab = Object.keys(f.soll).filter((x) => k[x] !== f.soll[x]);
    if (ab.length) fehler++;
    if (!still) ok(!ab.length, 'A  ' + f.name + (ab.length ? '  (' + ab.map((x) => x + ' ist ' + k[x] + ' statt ' + f.soll[x]).join(', ') + ')' : ''));
  }
  const nu = L.stufenAusBericht({ cross_check: { nicht_im_umfang: true } });
  if (nu.verfuegbar !== false) fehler++;
  if (!still) ok(nu.verfuegbar === false, 'A  Bericht Stufe 1/2 (nicht_im_umfang): keine Vorschau');
  return { L, fehler };
}

console.log('stufe3-vorschau-pruefen (v6680)');
const { L } = await pruefeLib(pathToFileURL(LIB).href, false);

/* ── B Kundentext ── */
const alleTexte = [];
for (const f of FAELLE) {
  const s = L.stufenAusBericht(f.d, { vorschau: f.vorschau });
  if (!s.verfuegbar) continue;
  s.kennzahlen.forEach((k) => alleTexte.push(k.text, k.weg));
  s.verfahren.forEach((v) => alleTexte.push(v.text));
  alleTexte.push(s.gesamt);
}
Object.values(L.STUFEN).forEach((x) => alleTexte.push(x.text, x.name));
const tx = alleTexte.filter(Boolean);
ok(tx.every((t) => !/[–—;]/.test(t)), 'B  ' + tx.length + ' Kundentexte ohne Gedankenstrich und Semikolon');
ok(tx.every((t) => !/\d[\d.,]*\s*(€|EUR|Euro|%)/.test(t)), 'B  keine Beträge und keine Prozentwerte im Kundentext');
ok(tx.every((t) => !/BORIS|GeoMap|ImmobilienScout|Sprengnetter|PriceHubble|RealEstatePilot|Zensus/i.test(t)), 'B  keine Datenquelle beim Namen');
ok(L.kundentext('a – b; 12,50 € Gebühr') === 'a, b. Gebühr Gebühr', 'B  kundentext(): Gedankenstrich, Semikolon, Betrag ersetzt');
const fl = L.stufenAusBericht(FAELLE[1].d);
ok(!JSON.stringify(fl).match(/"(pct|wert|value_sqm|value_eur|lzs_pct)"/), 'B  Antwort ohne Werte (pct, wert, value_sqm, value_eur)');

/* ── C Kette ── */
const api = lies('marktbericht/backend/src/routes/api.js');
const ro = lies('marktbericht/backend/src/services/ReportOrchestrator.js');
const mas = lies('marktbericht/backend/src/services/MarketAnalysisService.js');
const prox = lies('backend/src/routes/marktbericht.js');
const fe = lies('frontend/js/stufe3-vorschau.js');
const ors0 = lies('frontend/js/objekt-reiter.js');
const idx = lies('frontend/index.html');
ok(/router\.post\('\/reports\/stufe3-vorschau'/.test(api) && /nurWertBasis: true, ohneMarktdaten: true/.test(api), 'C  mb-Route /reports/stufe3-vorschau mit nurWertBasis und ohneMarktdaten');
ok(/stufenAusBericht\(\{ cross_check: wb\.cross_check/.test(api) && /herkunftAusWertParams\(wb\.wert_params\)/.test(api), 'C  Route liest die Stufen mit derselben Funktion (stufenAusBericht)');
ok(/cacheSet\(sig, s, S3V_TTL_MS\)/.test(api) && /_s3vLauf/.test(api), 'C  Zwischenspeicher je Objektsignatur und geteilter Lauf');
ok(/const OHNE_MARKT = NUR_WERT && !!\(opts && opts\.ohneMarktdaten\)/.test(ro) && /saleLevel\(ref, OHNE_MARKT \? \{ nurCache: true \}/.test(ro) && /nurCache: OHNE_MARKT/.test(ro), 'C  Orchestrator: ohneMarktdaten nur im Nur-Wert-Lauf, Kauf und Miete nurCache');
ok(/if \(opts && opts\.nurCache\) return null;/.test(mas) && /if \(opts && opts\.nurCache\) return keineDaten/.test(mas) && /async saleLevel\(ref, opts = \{\}\)/.test(mas), 'C  Marktdaten: nurCache liest nur den Zwischenspeicher, kein Abruf');
ok(/_flaeche\.uk_herkunft = /.test(ro), 'C  Bericht trägt uk_herkunft (Größenanpassung als ein Feld)');
ok(/router\.post\('\/stufe3-vorschau', authenticate/.test(prox) && /forward\('POST', '\/reports\/stufe3-vorschau'/.test(prox), 'C  Proxy POST /marktbericht/stufe3-vorschau mit Anmeldung');
ok(!/credits|kontingent\w*\(|abbuch\w*\(|verbrauch\w*\(|kiVerbrauch/i.test(prox.split("router.post('/stufe3-vorschau'")[1].split('router.post(')[0].replace(/\/\*[\s\S]*?\*\//g, '')), 'C  Proxy bucht kein Kontingent');
ok(/<script src="js\/stufe3-vorschau\.js\?v=v6970a"><\/script>/.test(idx), 'C  index.html lädt js/stufe3-vorschau.js?v=v6970a');
ok(/'\/marktbericht\/stufe3-vorschau'/.test(fe) && /DealPilotMB\.inputs\(\)/.test(fe), 'C  Frontend fragt den Proxy mit DealPilotMB.inputs() (dieselben Daten wie der Abruf)');
ok(/querySelector\('#oe-stufen \[data-oe-zeile="3"\]'\)/.test(fe) && /row\.insertBefore\(h, letzter\)/.test(fe), 'C  Platz: in der Karte Stufe 3, vor dem Knopf (Knopf bleibt letztes Kind)');
ok(/new MutationObserver/.test(fe) && /observe\(box, \{ childList: true \}\)/.test(fe), 'C  nach jedem Neuzeichnen der Karten (objekt-reiter.js stufen) wieder angebracht');
ok(/e\.stopPropagation\(\)/.test(fe) && /\}, true\);/.test(fe), 'C  Klick in der Vorschau wählt nicht die Stufe (Capture, stopPropagation)');
ok(/content:attr\(data-oe-zeile\)/.test(fe) && /oe-sk-kick/.test(fe) && /@media \(max-width:760px\)/.test(fe), 'C  Stufenkarten: Nummer, Stufe und Art, Handy als Leiste');
/* v6970 · stufenkarten-kompakt-1: Segment-Leiste K als Standard, A und B schaltbar, nichts geht verloren */
ok(/var _variante = 'k';/.test(fe) && /VARIANTEN = \{ a: 1, b: 1, k: 1 \}/.test(fe) && /localStorage\.getItem\('dp_sk_variante'\)/.test(fe), 'C  Kompakt (K) ist Standard, A und B per dp_sk_variante schaltbar');
ok(/grid-template-areas:"n k a" "n w a" "z z z"/.test(fe) && /grid-auto-flow:column/.test(fe), 'C  K: je Stufe Name, Kontingent/Status und Knopf in einer Zelle, Pillen darunter in Stufe 3');
ok(/oe-sk-ab/.test(fe) && fe.includes('(ab \\S+)'), 'C  K: „ab Investor/Pro“ bei leerem Kontingent bleibt sichtbar (stand nur im ausgeblendeten Satz)');
ok(/title="' \+ esc\(k\.sub\)/.test(ors0), 'C  K: der Beschreibungssatz bleibt im title der Zeile');
const ors = lies('frontend/js/objekt-reiter.js');
ok(/data-oe-zeile="' \+ s \+ '"/.test(ors) && /class="oe-k"/.test(ors) && /class="oe-w"/.test(ors), 'C  objekt-reiter.js zeichnet die Karten mit den Klassen, die das Modul gestaltet');
ok(/planen\(1500\)/.test(fe) && /signatur\(o\)/.test(fe), 'C  Eingaben entprellt, nur bei geänderter Signatur ein Aufruf');
ok(/mouseover/.test(fe) && /\(hover: hover\)/.test(fe) && /Escape/.test(fe), 'C  Erklärung beim Überfahren, am Handy Antippen, Esc schließt');
const feStrings = (fe.match(/'[^'\n]*'/g) || []).filter((x) => !/[{}]|!important|\dpx|var\(--/.test(x) && /[a-zäöü]{3,} [a-zäöü]{3,}/i.test(x) && !/[{};:]\s*$/.test(x) && !/^'\.|^'@media|^'body/.test(x));
ok(feStrings.every((x) => !/[–—]|;/.test(x)), 'C  Frontend-Kundentexte ohne Gedankenstrich und Semikolon (' + feStrings.length + ' Zeichenketten)');
ok(!/#C9A84C(?!\))/.test(fe.replace(/var\(--wl-[a-f0-9]+,\s*#[A-Fa-f0-9]{6}\)/g, '')), 'C  Gold nur über var(--wl-…) (Whitelabel)');
ok(/#3FA56C/.test(fe) && /#B8625C/.test(fe) && !/--wl-3fa56c|--wl-b8625c/i.test(fe), 'C  Statusfarben Grün und Rot nicht tokenisiert');

/* ── G Gegenproben an einer Kopie der Lib ── */
const roh = fs.readFileSync(LIB, 'utf8');
const GEGEN = [
  ['Zinsstufe aus dem Bericht ignoriert', 'ew.liegenschaftszins_stufe || (k && k.stufe)', '(k && k.stufe)'],
  ['Landeswert nicht abgestuft', "if (st === 'A' && ['landeswert'", "if (false && ['landeswert'"],
  ['Gebührenpflichtiger Bodenrichtwert nicht als Sperre', "if (/gebuehr|kostenpflichtig|gesperrt/.test(r))", 'if (false)'],
  ['Vorschau erwartet kein M', "if (opts.vorschau && ((vw && vw.fehlt === 'vergleichspreise')", "if (false && ((vw && vw.fehlt === 'vergleichspreise')"],
];
for (const [name, a, b] of GEGEN) {
  if (roh.split(a).length !== 2) { ok(false, 'G  Anker fehlt: ' + name); continue; }
  const kopie = path.join(path.dirname(LIB), '.s3v-gegenprobe-' + process.pid + '.js');
  fs.writeFileSync(kopie, roh.replace(a, b));
  try { const r = await pruefeLib(pathToFileURL(kopie).href, true); ok(r.fehler > 0, 'G  Gegenprobe „' + name + '“ wird rot (' + r.fehler + ' Fälle)'); }
  finally { fs.unlinkSync(kopie); }
}

/* ── L live gegen gespeicherte Berichte (NUR Staging) ── */
if (LIVE) {
  const SERVER = 'root@116.203.214.11';
  const ANZ = Math.max(3, Math.min(40, parseInt(arg('anzahl', '12'), 10) || 12));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 's3v-'));
  const sh = (c) => execSync(c, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  try {
    /* jüngste Berichte Stufe 3 je Objekt (ein Bericht je Objekt), Objekt noch vorhanden */
    const sql1 = "select distinct on (p.external_ref) r.id, p.external_ref from mb.market_reports r join mb.properties p on p.id=r.property_id where (r.payload->'ref'->>'wert_stufe')='3' and p.external_ref ~ '^[0-9a-f-]{36}$' and r.created_at > now() - interval '60 days' order by p.external_ref, r.created_at desc";
    /* SQL als Datei (keine Shell-Zeichen im Befehl), nur lesend */
    const sqlLies = (sql, container, nutzer) => {
      fs.writeFileSync(path.join(tmp, 'q.sql'), sql);
      sh(`scp -q "${path.join(tmp, 'q.sql')}" ${SERVER}:/tmp/s3v-q.sql`);
      return sh(`ssh ${SERVER} "docker cp /tmp/s3v-q.sql ${container}:/tmp/s3v-q.sql && docker exec ${container} psql ${nutzer} -At -f /tmp/s3v-q.sql; docker exec ${container} rm -f /tmp/s3v-q.sql; rm -f /tmp/s3v-q.sql"`).trim();
    };
    const zeilen = sqlLies(sql1, 'dealpilot-mb-db', '-U mb -d marktbericht').split('\n').filter(Boolean).map((z) => z.split('|'));
    zeilen.sort((a, b) => Number(b[0]) - Number(a[0]));
    const refs = zeilen.map((z) => z[1]);
    const sql2 = "select json_agg(json_build_object('id', id, 'data', data)) from objects where id::text in (" + refs.map((r) => "'" + r + "'").join(',') + ')';
    const objRoh = sqlLies(sql2, 'dealpilot-postgres', '-U dealpilot -d dealpilot_db');
    const objs = {}; (JSON.parse(objRoh || '[]') || []).forEach((o) => { objs[o.id] = o.data; });
    const liste = zeilen.filter((z) => objs[z[1]]).slice(0, ANZ).map((z) => ({ report_id: Number(z[0]), objekt: objs[z[1]] }));
    ok(liste.length >= 3, 'L  ' + liste.length + ' Berichte Stufe 3 mit vorhandenem Objekt (von ' + zeilen.length + ')');
    fs.writeFileSync(path.join(tmp, 'objekte.json'), JSON.stringify(liste));
    /* Arbeitsstand der Quellen als Kopie in den Container (der laufende Dienst bleibt unberührt) */
    /* --force-local: GNU tar hielte „C:“ sonst für einen fernen Rechner */
    execSync(`tar --force-local -czf "${path.join(tmp, 'src.tgz')}" src`, { cwd: path.join(WURZEL, 'marktbericht/backend') });
    sh(`scp -q "${path.join(tmp, 'src.tgz')}" "${path.join(tmp, 'objekte.json')}" "${path.join(WURZEL, 'tools/stufe3-vorschau-pruefen.live.mjs')}" ${SERVER}:/tmp/`);
    const aus = sh(`ssh ${SERVER} "docker exec dealpilot-mb-backend rm -rf /app/src-s3v; docker exec dealpilot-mb-backend mkdir -p /app/src-s3v-roh; docker cp /tmp/src.tgz dealpilot-mb-backend:/app/src-s3v-roh/src.tgz; docker exec dealpilot-mb-backend sh -c 'cd /app/src-s3v-roh && tar xzf src.tgz && mv src /app/src-s3v && cd / && rm -rf /app/src-s3v-roh'; docker cp /tmp/objekte.json dealpilot-mb-backend:/tmp/s3v-objekte.json; docker cp /tmp/stufe3-vorschau-pruefen.live.mjs dealpilot-mb-backend:/app/s3v-live.mjs; docker exec -e S3V_STAGING=1 -e S3V_JETZT=${JETZT ? '1' : '0'} -e S3V_DUMP=${arg('dump', '0')} dealpilot-mb-backend node /app/s3v-live.mjs | tail -1; docker exec dealpilot-mb-backend rm -rf /app/src-s3v /app/s3v-live.mjs /tmp/s3v-objekte.json; rm -f /tmp/src.tgz /tmp/objekte.json /tmp/stufe3-vorschau-pruefen.live.mjs"`).trim();
    const erg = JSON.parse(aus.split('\n').pop());
    const KZ = ['brw', 'lzs', 'swf', 'uk', 'wgfz', 'vergleich', 'miete', 'v_ertragswert', 'v_sachwert', 'v_vergleichswert'];
    /* Gemessen wird gegen Berichte, die mit dem HEUTIGEN Regelstand entstanden sind (Stichtag --seit, Vorgabe 04.12.2026:
       zwei Verfahren v6120, Mietspiegelwerte M8 vom 01.12.). Ältere Berichte stehen zur Auskunft dabei - ihre
       Abweichungen sind Regel- oder Datenstand, kein Fehler der Vorschau. */
    const SEIT = arg('seit', '2026-12-04');
    const gruppe = () => { const o = { zaehl: {}, gleichAlle: 0, verglichen: 0 }; KZ.forEach((k) => { o.zaehl[k] = { gleich: 0, ungleich: 0, markt: 0 }; }); return o; };
    const G = { aktuell: gruppe(), aelter: gruppe() };
    let geaendert = 0, fehler = 0, kosten = null;
    const J = gruppe();
    const vergleiche = (gr, ref, z, ab) => { for (const k of KZ) {
      const b = ref[k] || '-', v = z.vorschau[k] || '-';
      if (b === v) gr.zaehl[k].gleich++;
      else if (/^M/.test(v) && b.replace('*', '') === '-') gr.zaehl[k].markt++;
      else if (/^M/.test(b) && v === '-' && k !== 'v_ertragswert') gr.zaehl[k].markt++;
      else { gr.zaehl[k].ungleich++; ab.push(k + ' ' + b + '/' + v); } } };
    for (const z of erg) {
      if (z.kosten_eur != null) { kosten = z.kosten_eur; continue; }
      if (z.jetzt) { J.verglichen++; const abJ = []; vergleiche(J, z.jetzt, z, abJ); if (!abJ.length) J.gleichAlle++;
        console.log('  ··  JETZT Bericht ' + z.report_id + ' (' + z.art + ', ' + z.ags + '): Berichtsweg ' + (z.gesamt_jetzt || '-') + (abJ.length ? '  ABWEICHUNG (Berichtsweg/Vorschau) ' + abJ.join(', ') : '  gleich')); }
      if (z.dump) console.log('  ··  DUMP ' + JSON.stringify(z.dump));
      if (z.fehler) { fehler++; console.log('  ··  Bericht ' + z.report_id + ': ' + z.fehler); continue; }
      if (z.geaendert && z.geaendert.length) { geaendert++; console.log('  ··  Bericht ' + z.report_id + ' (' + z.erstellt + ', ' + z.art + ', ' + z.ags + '): Objekt seither geändert (' + z.geaendert.join(', ') + '), nicht gezählt' + (process.argv.includes('--diff') ? ' ' + JSON.stringify(z.diff) : '')); continue; }
      const gr = (z.erstellt && z.erstellt >= SEIT) ? G.aktuell : G.aelter;
      gr.verglichen++;
      const ab = [];
      for (const k of KZ) {
        const b = z.bericht[k] || '-', v = z.vorschau[k] || '-';
        /* Marktdaten: die Vorschau ruft keine ab. M erwartet gegen „kein Angebotswert“ im Bericht zählt getrennt */
        if (b === v) gr.zaehl[k].gleich++;
        else if (/^M/.test(v) && b.replace('*', '') === '-') gr.zaehl[k].markt++;
        else if (/^M/.test(b) && v === '-' && k !== 'v_ertragswert') gr.zaehl[k].markt++;
        else { gr.zaehl[k].ungleich++; ab.push(k + ' Bericht ' + b + ' / Vorschau ' + v); }
      }
      if (!ab.length) gr.gleichAlle++;
      console.log('  ··  Bericht ' + z.report_id + ' (' + z.erstellt + ', ' + z.art + ', ' + z.ags + ', ' + z.ms + ' ms): ' + (z.gesamt_vorschau || '-') + (ab.length ? '  ABWEICHUNG ' + ab.join(', ') : '  gleich') + (ab.length && process.argv.includes('--diff') ? ' ' + JSON.stringify(z.diff) : ''));
      ok((z.texte || []).every((t) => !/[–—;]/.test(t)), 'L  Bericht ' + z.report_id + ': Kundentexte ohne Gedankenstrich und Semikolon');
    }
    const quoten = {};
    for (const [name, gr] of Object.entries(G)) {
      const g = KZ.reduce((a, k) => a + gr.zaehl[k].gleich, 0), u = KZ.reduce((a, k) => a + gr.zaehl[k].ungleich, 0), m = KZ.reduce((a, k) => a + gr.zaehl[k].markt, 0);
      quoten[name] = g + u ? g / (g + u) : 0;
      console.log('  ··  ' + (name === 'aktuell' ? 'Berichte ab ' + SEIT : 'ältere Berichte (Auskunft)') + ': je Kennzahl gleich/ungleich/Marktdaten ' + KZ.map((k) => k + ' ' + gr.zaehl[k].gleich + '/' + gr.zaehl[k].ungleich + '/' + gr.zaehl[k].markt).join(' · '));
      console.log('  ··  ' + (name === 'aktuell' ? 'Berichte ab ' + SEIT : 'ältere Berichte') + ': Treffer ' + g + ' von ' + (g + u) + ' Stufen (' + Math.round(quoten[name] * 1000) / 10 + ' %), ' + m + ' nur wegen Marktdaten offen, ' + gr.gleichAlle + ' von ' + gr.verglichen + ' Objekten in allen Stufen gleich');
    }
    console.log('  ··  ' + geaendert + ' Objekte seither geändert (nicht gezählt), ' + fehler + ' Fehler');
    ok(fehler === 0, 'L  kein Lauf mit Fehler');
    if (JETZT) {
      const g = KZ.reduce((a, k) => a + J.zaehl[k].gleich, 0), u = KZ.reduce((a, k) => a + J.zaehl[k].ungleich, 0), m = KZ.reduce((a, k) => a + J.zaehl[k].markt, 0);
      const qj = g + u ? g / (g + u) : 0;
      console.log('  ··  JETZT je Kennzahl gleich/ungleich/Marktdaten ' + KZ.map((k) => k + ' ' + J.zaehl[k].gleich + '/' + J.zaehl[k].ungleich + '/' + J.zaehl[k].markt).join(' · '));
      console.log('  ··  JETZT Vorschau gegen Berichtsweg heute: Treffer ' + g + ' von ' + (g + u) + ' Stufen (' + Math.round(qj * 1000) / 10 + ' %), ' + m + ' nur wegen Marktdaten offen, ' + J.gleichAlle + ' von ' + J.verglichen + ' Objekten in allen Stufen gleich' + (kosten != null ? ', Marktdaten ' + String(kosten).replace('.', ',') + ' EUR' : ''));
      ok(J.verglichen >= 5 && qj >= 0.9, 'L  Treffergenauigkeit Vorschau gegen den Berichtsweg heute (' + J.verglichen + ' Objekte) mindestens 90 %');
    } else {
      ok(G.aktuell.verglichen >= 5 && quoten.aktuell >= 0.9, 'L  Treffergenauigkeit Vorschau gegen Bericht (ab ' + SEIT + ', ' + G.aktuell.verglichen + ' Objekte) mindestens 90 % (zu wenige: --jetzt)');
    }
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

console.log((rot ? 'ROT ' : 'SAUBER ') + (n - rot) + '/' + n);
process.exit(rot ? 1 : 0);
