#!/usr/bin/env node
/* tools/hauscheck-pruefen.mjs · v5130 KK6 · Prüfer des Haus-Check-Kaufwegs (backend/src/services/hausCheck.js)
   an der ECHTEN Datei, ohne DB, Stripe und Netz (gestellte deps):
     A  Eingaben: Pflichtfelder, MFH abgewiesen mit Hinweis Vermieten, nur EFH/ZFH/DHH/RH/ETW
     B  Kauf: Preis über lookup_key dp_hauscheck_999, Zeile mit produkt 'hauscheck', Checkout mit metadata.type hauscheck,
        Token nur im Fragment, Rückweg nur Pfad der Landing, kein Netto-Einkommen in der Zeile
     C  Webhook: fremder Preis schaltet nichts frei, nur produkt 'hauscheck' wird bezahlt, doppelt = already_processed
     D  Lesen: kaufLesen fragt nur hauscheck-Zeilen, Status ohne Anrechnung
     E  Wert: Verkehrswert nur mit Wertindikation, sonst vorläufig mit Weg, Beleihungswert-Hinweise ohne Gedankenstrich
     F  Stripe-Skript: Trockenlauf RC 2, Live nur mit Live-Schlüssel
   RC=0 sauber. */
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const W = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
process.env.EINZELCHECK_SIEGEL_GEHEIM = process.env.EINZELCHECK_SIEGEL_GEHEIM || 'pruefer';
const hc = require(path.join(W, 'backend/src/services/hausCheck.js'));
require(path.join(W, 'backend/src/services/verkaufSchalter.js'))._setzeDeps({ query: async () => ({ rowCount: 1, rows: [] }) });   /* Tageszähler ohne DB */
const S = await import(pathToFileURL(path.join(W, 'tools/stripe-hauscheck-preis-anlegen.mjs')).href);

let rot = 0, gruen = 0;
function ok(b, t) { if (b) gruen++; else { rot++; console.log('ROT  ' + t); } }

/* gestellte Welt */
const db = [];
let sitzung = null, items = [], nr = 0;
const deps = {
  jetzt: () => Date.parse('2026-11-26T12:00:00Z'),
  query: async (sql, p) => {
    if (/^INSERT INTO einzelcheck_kaeufe/.test(sql)) { const id = 'k' + (db.length + 1); db.push({ id, token_hash: p[0], status: 'offen', zahlen: JSON.parse(p[1]), produkt: /'hauscheck'/.test(sql) ? 'hauscheck' : 'einzelcheck', gueltig_bis: p[5] }); return { rows: [{ id }] }; }
    if (/^UPDATE einzelcheck_kaeufe SET anrechnung_code/.test(sql)) { const z = db.find((x) => x.id === p[2]); z.anrechnung_code = p[0]; return { rowCount: 1 }; }
    if (/^UPDATE einzelcheck_kaeufe SET stripe_session_id/.test(sql)) { db.find((z) => z.id === p[1]).stripe_session_id = p[0]; return { rowCount: 1 }; }
    if (/^UPDATE einzelcheck_kaeufe SET status = 'bezahlt'/.test(sql)) {
      ok(/produkt = 'hauscheck'/.test(sql), 'C  Webhook setzt nur hauscheck-Zeilen auf bezahlt');
      const z = db.find((x) => x.stripe_session_id === p[1] && x.status === 'offen' && x.produkt === 'hauscheck');
      if (!z) return { rowCount: 0, rows: [] }; z.status = 'bezahlt'; return { rowCount: 1, rows: [{ id: z.id, gueltig_bis: z.gueltig_bis, amount_cents: 999 }] };
    }
    if (/^SELECT status FROM einzelcheck_kaeufe/.test(sql)) { const z = db.find((x) => x.stripe_session_id === p[0]); return { rowCount: z ? 1 : 0, rows: z ? [{ status: z.status }] : [] }; }
    if (/^SELECT \* FROM einzelcheck_kaeufe/.test(sql)) { ok(/produkt = 'hauscheck'/.test(sql), 'D  kaufLesen fragt nur hauscheck-Zeilen'); return { rows: db.filter((x) => x.token_hash === p[0] && x.produkt === 'hauscheck') }; }
    throw new Error('unerwartete Abfrage: ' + sql.slice(0, 60));
  },
  stripe: () => ({
    promotionCodes: { create: async (o) => { ok(o.coupon === 'dp_hauscheck_anrechnung' && o.max_redemptions === 1 && /^HC[0-9A-F]{10}$/.test(o.code), 'C  Anrechnungs-Code auf dp_hauscheck_anrechnung, einmal'); return { id: 'promo_t' }; } },
    prices: { list: async (o) => { ok(o.lookup_keys[0] === 'dp_hauscheck_999', 'B  Preis über lookup_key dp_hauscheck_999'); return { data: [{ id: 'price_t', unit_amount: 999, currency: 'eur', type: 'one_time', lookup_key: 'dp_hauscheck_999', product: { name: 'DealPilot Haus-Check' } }] }; } },
    checkout: { sessions: {
      create: async (o) => { sitzung = o; nr++; return { id: 'cs_t' + nr, url: 'https://checkout.stripe.test/x' }; },
      listLineItems: async () => ({ data: items })
    } }
  })
};
hc._setzeDeps(deps);

/* A */
const gut = { kp: 395000, wfl: 140, gsfl: 620, bj: 2009, art: 'EFH', ek_eur: 80000, plz: '32278' };
ok(hc.grundFehlt(gut).length === 0, 'A  vollständige Angaben');
ok(hc.grundFehlt({ kp: 1 }).indexOf('wfl') >= 0 && hc.grundFehlt({ kp: 1 }).indexOf('plz') >= 0, 'A  fehlende Angaben werden genannt');
let fehler = null; try { await hc.kaufAnlegen({ grund: Object.assign({}, gut, { art: 'MFH' }) }); } catch (e) { fehler = e; }
ok(fehler && fehler.code === 'mfh' && /Vermieten/.test(fehler.message), 'A  MFH abgewiesen mit Hinweis Modus Vermieten');
fehler = null; try { await hc.kaufAnlegen({ grund: Object.assign({}, gut, { art: 'GEW' }) }); } catch (e) { fehler = e; }
ok(fehler && fehler.code === 'objektart', 'A  Gewerbe abgewiesen');
ok(hc.ARTEN.join() === 'EFH,ZFH,DHH,RH,ETW', 'A  nur EFH, ZFH, DHH, RH, ETW');

ok(hc.grundFehlt(Object.assign({}, gut, { gsfl: null })).indexOf('gsfl') >= 0, 'A  Haus ohne Grundstücksfläche: Pflicht');
ok(hc.grundFehlt(Object.assign({}, gut, { art: 'ETW', gsfl: null })).length === 0, 'A  ETW ohne Grundstücksfläche erlaubt');

/* B */
const k = await hc.kaufAnlegen({ grund: Object.assign({}, gut, { netto: 5400 }), rueckweg: '/haus-check.html' });
ok(db.length === 1 && db[0].produkt === 'hauscheck', 'B  Zeile mit produkt hauscheck');
ok(!('netto' in db[0].zahlen), 'B  kein Netto-Einkommen in der Zeile');
ok(sitzung && sitzung.metadata.type === 'hauscheck' && sitzung.payment_intent_data.metadata.type === 'hauscheck', 'B  Checkout metadata.type hauscheck');
ok(sitzung && /\/haus-check\.html\?hauscheck=bezahlt#hc=/.test(sitzung.success_url) && sitzung.success_url.endsWith(k.token), 'B  Token nur im Fragment, Rückweg haus-check.html');
ok(sitzung.automatic_tax.enabled === false && sitzung.mode === 'payment', 'B  Einmalzahlung ohne automatische Steuer (§ 19 UStG)');
ok(sitzung && !('quelle' in sitzung.metadata), 'B  ohne Herkunft keine metadata.quelle');
await hc.kaufAnlegen({ grund: gut, rueckweg: '/haus-check.html', quelle: 'junker' });
ok(sitzung && sitzung.metadata.quelle === 'junker' && sitzung.payment_intent_data.metadata.quelle === 'junker', 'B  Herkunft junker in metadata.quelle (landing-link-1)');
await hc.kaufAnlegen({ grund: gut, rueckweg: '/haus-check.html', quelle: '<script>x' });
ok(sitzung && !('quelle' in sitzung.metadata), 'B  unbekannte Herkunft wird verworfen (Weißliste)');
await hc.kaufAnlegen({ grund: gut, rueckweg: 'https://boese.example/x' });
ok(/\/haus-check\.html\?/.test(sitzung.success_url) && !/boese/.test(sitzung.success_url), 'B  fremder Rückweg wird verworfen');

/* C */
items = [{ price: { lookup_key: 'dp_einzelcheck_399' } }];
let r = await hc.handlePaid({ id: 'cs_t1', mode: 'payment', payment_status: 'paid', metadata: { type: 'hauscheck' } });
ok(r.ok === false && r.reason === 'fremder_preis' && db[0].status === 'offen', 'C  fremder Preis schaltet nichts frei');
r = await hc.handlePaid({ id: 'cs_t1', mode: 'payment', payment_status: 'paid', metadata: { type: 'einzelcheck' } });
ok(r.ok === false && r.reason === 'not_hauscheck', 'C  Einzel-Check-Sitzung wird hier nicht verbucht');
items = [{ price: { lookup_key: 'dp_hauscheck_999' } }];
r = await hc.handlePaid({ id: 'cs_t1', mode: 'payment', payment_status: 'paid', metadata: { type: 'hauscheck' } });
ok(r.ok === true && db[0].status === 'bezahlt' && r.anrechnung === true && /^HC/.test(db[0].anrechnung_code || ''), 'C  richtiger Preis: bezahlt, Anrechnungs-Code angelegt');
r = await hc.handlePaid({ id: 'cs_t1', mode: 'payment', payment_status: 'paid', metadata: { type: 'hauscheck' } });
ok(r.ok === true && r.reason === 'already_processed', 'C  doppelt: already_processed');

/* D */
const z = await hc.kaufLesen(k.token);
ok(z && z.status === 'bezahlt', 'D  Kauf lesbar');
const st = hc.statusAus(Object.assign({}, z, { gueltig_bis: new Date(Date.now() + 864e5) }));
ok(st.anrechnung && /^HC/.test(st.anrechnung.code) && !('mails_rest' in st), 'D  Status mit Anrechnung, ohne Mailzähler');
const _alt = process.env.HAUSCHECK_AKTIV, _ec = process.env.EINZELCHECK_AKTIV;
process.env.EINZELCHECK_AKTIV = '1'; process.env.HAUSCHECK_AKTIV = '0'; ok(hc.aktiv() === false, 'D  eigener Schalter: HAUSCHECK_AKTIV=0 sperrt trotz EINZELCHECK_AKTIV=1');
process.env.EINZELCHECK_AKTIV = '0'; process.env.HAUSCHECK_AKTIV = '1'; ok(hc.aktiv() === true, 'D  eigener Schalter: HAUSCHECK_AKTIV=1 frei trotz EINZELCHECK_AKTIV=0');
if (_alt === undefined) delete process.env.HAUSCHECK_AKTIV; else process.env.HAUSCHECK_AKTIV = _alt; if (_ec === undefined) delete process.env.EINZELCHECK_AKTIV; else process.env.EINZELCHECK_AKTIV = _ec;

/* E */
const voll = hc.hausWert({ verfuegbar: true, wertindikation: { wert_eur: 410245, verfahren: 'sachwert' },
  verfahren: [{ art: 'sachwert', verfuegbar: true, wert_eur: 410245, marktangepasst: true, rechenweg: [{ pos: 'x', wert: 1 }] }, { art: 'ertragswert', verfuegbar: true, wert_eur: 298000 }], quellen: [] });
ok(voll.vollstaendig === true && voll.betrag === 410245 && voll.ertragswert === 298000, 'E  Wertindikation: vollständig, Ertragswert stützend');
const vorl = hc.hausWert({ verfuegbar: true, wertindikation: null, wertindikation_grund: 'Ohne Sachwertfaktor kein Marktwert.',
  verfahren: [{ art: 'sachwert', verfuegbar: true, wert_eur: 300000, marktangepasst: false }] });
ok(vorl.vollstaendig === false && vorl.verfahren === 'sachwert' && /Sachwertfaktor/.test(vorl.weg), 'E  ohne Sachwertfaktor: vorläufig mit Weg');
ok(hc.hausWert({ verfuegbar: false, text: 'Ohne Anschrift' }).verfuegbar === false, 'E  ohne Wert kein Betrag');
const b = hc.belwAus({ verfuegbar: true, beleihungswert: 381000, basis: 'sachwert_4_2', eigennutzung: true, hinweise: ['A - B; C'], auslauf: { auslauf_pct: 73.5 } });
ok(b.beleihungswert === 381000 && b.eigennutzung && b.auslauf_pct === 73.5 && !/[–—;]| - /.test(b.hinweise[0]), 'E  Beleihungswert übernommen, Hinweise ohne Gedankenstrich und Semikolon');

const nk = hc.nhkSauber({ haus: '1', geschosse: '1', dach: '1', ausst: 'normal', boese: 'x' });
ok(nk.nhk_haus === '1' && nk.nhk_geschosse === '1' && nk.nhk_dach === '1' && nk.ausst === 'normal' && !('boese' in nk), 'E  NHK-Angaben nur über die Weißliste');
ok(Object.keys(hc.nhkSauber({ haus: '9', dach: 'x' })).length === 0, 'E  ungültige NHK-Angaben fallen weg');

/* F */
ok(S.sicherung({ ausfuehren: false }).rc === 2, 'F  Stripe-Skript Trockenlauf RC 2');
ok(S.sicherung({ ausfuehren: true, live: true, schluessel: 'sk_test_x' }).rc === 3, 'F  --live mit Testschlüssel abgelehnt');
ok(S.sicherung({ ausfuehren: true, live: false, schluessel: 'sk_live_x' }).rc === 3, 'F  ohne --live kein Live-Schlüssel');
ok(S.PREIS.unit_amount === 999 && S.PREIS.lookup_key === hc.LOOKUP_KEY, 'F  Skript und Dienst nennen denselben lookup_key, 999 Cent');
ok(S.COUPON.id === hc.ANRECHNUNG_COUPON && S.COUPON.amount_off === 999 && S.COUPON.duration === 'once', 'F  Skript legt den Anrechnungs-Coupon 9,99 € einmal an, gleiche ID wie der Dienst');

/* N · pp6 Datenschutz: das Netto-Einkommen verlässt den Browser nie (Datenschutzerklärung 1.8).
   Der Server druckt die Fassung ohne Netto, kein Aufruf an den Server trägt netto oder die Quote. */
{
  const fs = await import('node:fs');
  const kauf = fs.readFileSync(path.join(W, 'frontend/landing/haus-check-kauf.js'), 'utf8');
  const pdfBody = (kauf.match(/fetch\(API \+ '\/pdf'[^;]*/) || [''])[0];
  ok(/html: htmlServer/.test(pdfBody) && !/html: html\b/.test(pdfBody), 'N  /pdf bekommt die Fassung ohne Netto (htmlServer)');
  ok(/var ohne = A\.html\([^\n]*netto: 0\b/.test(kauf) && !/var ohne = A\.html\([^\n]*e\.netto/.test(kauf) && !/var basis = [^\n]*netto/.test(kauf), 'N  Fassung für den Server rechnet mit netto 0, die Grundangaben tragen kein Netto');
  const posts = kauf.match(/post\('\/[a-z]+', \{[^)]*\)/g) || [];
  ok(posts.length >= 3 && posts.every((p) => !/netto|quote|leistbar/i.test(p)), 'N  kein post() trägt netto oder die Quote (' + posts.length + ' Aufrufe)');
  const pdfJs = fs.readFileSync(path.join(W, 'frontend/js/haus-check-pdf.js'), 'utf8');
  ok(/Gut tragbar ab einem Netto-Einkommen von/.test(pdfJs), 'N  PDF ohne Netto nennt das nötige Netto für grün');
  /* v5420h4 · Seite „Deine Darlehen“ nur aus der App: die Landing gibt keine Darlehen mit, der verkaufte Haus-Check bleibt gleich */
  const landHc = fs.readFileSync(path.join(W, 'frontend/landing/haus-check.html'), 'utf8');
  ok(/e\.darlehen && e\.darlehen\.liste/.test(pdfJs) && /if \(DL\.length\)/.test(pdfJs), 'O  Darlehen-Seite hängt an e.darlehen.liste');
  ok(!/darlehen\s*:/.test(landHc.replace(/<!--[\s\S]*?-->/g, '')) && !/darlehenAufstellung/.test(landHc), 'O  Landing gibt keine Darlehen an den Bericht');
  /* v5440h5 · Stand laut Bank: Felder nur in der App hinter der Vorschau eigennutzer, Bericht kennzeichnet ihn */
  const idx = fs.readFileSync(path.join(W, 'frontend/index.html'), 'utf8');
  const bankBl = idx.match(/<div[^>]*eig-bankstand[^>]*>/g) || [];
  /* D10 · auf main (Prod) fehlt die Vorschau-Oberfläche des Bankstands im Index (nur Staging); dann prüft P nur Bericht und Landing */
  if (bankBl.length || /eig-bankstand/.test(idx)) ok(bankBl.length === 2 && bankBl.every((x) => /data-vorschau="eigennutzer"/.test(x)) && /id="d1_bank_rs"/.test(idx) && /id="d2_bind_bis"/.test(idx), 'P  Stand laut Bank je Darlehen I und II, hinter Vorschau eigennutzer');
  ok(/hatBank \? 'Betrag ursprünglich'/.test(pdfJs) && /laut Bank, Stand/.test(pdfJs) && !/bank_rs|bankStand/.test(landHc), 'P  Bericht zeigt ursprünglichen Betrag und Stand laut Bank, Landing ohne Bankstand');
  /* v5440h6 · „Darlehen beim Kauf“ nur, wenn EK eingetragen UND Darlehen aus der App da sind. Die Landing gibt weder ek_eingetragen noch Darlehen mit */
  ok(/KAUF_BESTAND = !!\(O\.ek_eingetragen && e\.darlehen/.test(pdfJs) && !/ek_eingetragen|kaufEk/.test(landHc), 'Q  Kaufseite „Darlehen beim Kauf“ nur im Bestand aus der App, Landing unverändert');
  /* Gegenprobe: die alte Zeile (Netto im Body) würde rot */
  ok(!/html: htmlServer/.test("fetch(API + '/pdf', { body: JSON.stringify({ token: t, html: html, titel: x }) })"), 'N  Gegenprobe greift');
}

/* ── R · D10 · 30.11.2026 · Prüfbericht D9 Befunde 3, 4, 6, 7, 9: Haus-Check ohne Vergleichsmiete, mehrdeutige PLZ,
   keine erfundenen Rückfälle, PDF-Zeile nach Art, kein Faktor 26. Echter Kern im vm, gestellter fetch. ── */
{
  const fsR = await import('node:fs'), vmR = await import('node:vm');
  const kernSrc = fsR.readFileSync(path.join(W, 'frontend/js/eigennutzer-kern.js'), 'utf8');
  const lade = (antwort) => {
    const urls = [];
    const ctx = { console, Math, Number, String, Object, Array, JSON, Promise, Date, isFinite, parseFloat, parseInt, encodeURIComponent,
      location: { hostname: 'staging.dealpilot.immo', origin: 'https://staging.dealpilot.immo' },
      fetch: (u) => { urls.push(String(u)); return Promise.resolve({ ok: true, json: () => Promise.resolve(/schnellcheck/.test(u) ? antwort : { indicativeRates: { '10': { standard: 3.9 } } }) }); } };
    ctx.globalThis = ctx; ctx.window = ctx; vmR.createContext(ctx); vmR.runInContext(kernSrc, ctx);
    return { K: ctx.DpEigennutzerKern || ctx.DemoEigennutzer, urls };
  };
  /* 1 · mehrdeutige PLZ: Ort unklar, Gemeinden zur Auswahl, kein Kreisname als Gebiet, Ort geht mit */
  const a1 = lade({ plz: '25767', gebiet: null, gemeinde_eindeutig: false, gemeinden_zur_plz: ['Albersdorf', 'Arkebek', 'Bunsoh'], vergleichsmiete: null });
  const d1 = await a1.K.daten('25767', 1975, 200, { objektart: 'efh', ort: 'Arkebek' });
  ok(d1.ortUnklar === true && d1.gemeinden && d1.gemeinden.length === 3 && d1.gebiet == null, 'R  mehrdeutige PLZ: Ort unklar, Gemeinden zur Auswahl, kein Kreisname als Gebiet');
  ok(a1.urls.some((u) => /schnellcheck\?[^ ]*&ort=Arkebek/.test(u)), 'R  der gewählte Ort geht an /schnellcheck');
  /* 2 · ohne Daten keine erfundenen Rückfälle (Bielefeld, Makrolage 51, Leerstand „gut“) */
  const a2 = lade({});
  const d2 = await a2.K.daten('33602', 1975, 120, {});
  ok(d2.gebiet == null && d2.makro == null && d2.leer == null && d2.bev == null && d2.mieteQm == null && d2.quelle === 'keine', 'R  ohne Daten: kein Rückfall auf Bielefeld, Lage 51 oder Leerstand gut');
  ok(!/Bielefeld/.test((kernSrc.match(/var RUECK = \{[^}]*\}/) || [''])[0]), 'R  RUECK nennt keinen Ort');
  /* 3 · Mietspiegel endet: Text kommt im Kern an */
  const a3 = lade({ gemeinde_eindeutig: true, gebiet: 'Bremen', vergleichsmiete: { qm: null, ende: 'Mietspiegel endet bei 140 m². Für größere Flächen gibt es dort keinen amtlichen Wert.' } });
  const d3 = await a3.K.daten('28195', 1975, 160, { objektart: 'efh' });
  ok(/endet bei 140/.test(d3.mieteEnde || '') && d3.mieteQm == null, 'R  Mietspiegel-Ende kommt als Grund an, keine Zahl');
  /* 4 · Befund 7: ohne Miete kein Faktor 26 in der Preisgruppe */
  const r4 = a3.K.rechne({ kaufpreis: 300000, wfl: 160, baujahr: 1975, objektart: 'efh', wert: { betrag: 320000 } });
  const pr = r4 && r4.haus && r4.haus.gruppen ? r4.haus.gruppen.preis : (r4 && r4.gruppen && r4.gruppen.preis);
  ok(pr && pr.ohne_miete === true && pr.faktor_score == null && pr.score === pr.wert_score, 'R  ohne Miete: Preisgruppe nur am Wert, kein angenommener Faktor 26');
  ok(!/preis\(kp, e\.wert, 26\)/.test(kernSrc), 'R  Gegenprobe: der Faktor 26 steht nicht mehr im Kern');
  /* 5 · Oberfläche: Ortsauswahl, Texte nach Ursache, Überschrift nur mit Miete, Adresse ohne Kreisname */
  const land = fsR.readFileSync(path.join(W, 'frontend/landing/haus-check-landing.js'), 'utf8');
  const kaufR = fsR.readFileSync(path.join(W, 'frontend/landing/haus-check-kauf.js'), 'utf8');
  ok(/id="egOrt"/.test(land) && /ortFragen\(d\.gemeinden\)/.test(land) && /ort: e\.ort/.test(land), 'R  Landing fragt bei mehrdeutiger PLZ nach dem Ort und schickt ihn mit');
  ok(/r\.ort_unklar \?/.test(land) && /r\.miete_ende \?/.test(land) && /r\.quelle === 'keine' \? 'Gerechnet mit dem Zins von heute, ohne Vergleichsmiete\.'/.test(land), 'R  Texte nach Ursache, Überschrift ohne Miete ohne „ortsübliche Miete“');
  ok(/e\.ort \|\| \(d\.ortUnklar \? ''/.test(kaufR) && /ort: e\.ort \|\| null/.test(kaufR), 'R  Kauf: Adresse nie „PLZ Kreisname“, Ort geht an daten()');
  /* 6 · PDF-Zeile nach Art, ohne Wert „keine“ mit Grund */
  const pdfR = fsR.readFileSync(path.join(W, 'frontend/js/haus-check-pdf.js'), 'utf8');
  ok(/VM_ART = \{ mietspiegel: 'Mietspiegel der Gemeinde', amtlich: 'amtliche Mietpreisübersicht', naeherung: 'DealPilot-Näherung' \}/.test(pdfR)
    && /\(vmWert \? 'Vergleichsmiete' : 'keine'\)/.test(pdfR) && !/'DealPilot-Näherung', e\.vmiete && e\.vmiete\.mittel \? eur\(e\.vmiete\.mittel, 2\) \+ ' je m²' : 'ja'/.test(pdfR),
    'R  PDF: Zeile Vergleichsmiete nach Art, ohne Wert „keine“ mit Grund (nicht mehr „Näherung · ja“)');
  const abl = fsR.readFileSync(path.join(W, 'frontend/js/haus-check-ablauf.js'), 'utf8');
  ok(/miete_ende: \(r && r\.miete_ende\)/.test(abl) && /ort_unklar:/.test(abl), 'R  Ablauf gibt Ende und Ort-unklar an den Bericht');
  /* Gegenprobe: eine alte RUECK-Zeile würde rot */
  ok(/Bielefeld/.test("var RUECK = { zins: 4.09, miete: null, makro: 51, leer: 'gut', bev: 0.13, gebiet: 'Bielefeld, Stadt', quelle: 'keine' }"), 'R  Gegenprobe greift');
}

console.log((rot ? 'ROT' : 'sauber') + ' · ' + gruen + ' grün, ' + rot + ' rot');
process.exit(rot ? 1 : 0);
