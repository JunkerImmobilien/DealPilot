#!/usr/bin/env node
/* erstjahr-rabatt-pruefen.mjs · landing-preise-2 (10.12.2026)
 *
 * Rabatt im ersten Jahr (Marcel 10.12.2026): NUR Investor, NUR jährlich, NUR Neukunden, 299 € statt 384 €,
 * danach 384 €. Der Prüfer hält zusammen:
 *   A  Quelle frontend/js/erstjahr-rabatt.js gegen config.js PRICING (Jahrespreis Investor), Nachlass 8500 Cent,
 *      24,92 € im Monat, der eine Satz
 *   B  Backend services/erstjahrRabatt.js: dieselben Konstanten, Entscheidung (nur Investor jährlich, nur Neukunde,
 *      Code des Kunden nur bei höherem Nachlass), Neukunden-Erkennung (Tabelle und Stripe), Schalter „aus“
 *   C  Verdrahtung: stripeService setzt discounts coupon, die Route gibt Plan und Intervall mit, GET /subscription meldet
 *      erstjahr_rabatt, config.js Vorgabe-ID = Stripe-Skript
 *   D  Anzeige aus EINER Quelle: Rückfallsatz und data-* auf preise.html und index.html = Quelle, preise-seite.js lädt
 *      die Quelle mit demselben Buster wie die App, Preisfenster und Einstellungen lesen DpErstjahr
 *   E  Stripe-Skript: Coupon-Parameter aus der Quelle, Sicherungen (Trockenlauf, Test/Live)
 *   F  Mitgenommene Korrekturen: „1 Monat gratis“ stimmt für jede Karte (Jahr ≤ 11 Monate), kein „−17 %“, keine Zeile
 *      „Nicht genutzte Abrufe bleiben erhalten“, kein „Zahlungsdaten“/„Kreditkarte“ als Versprechen auf der Landing
 *   G  Gegenproben: falscher Rückfallsatz, monatlich, Starter, Bestandskunde, Coupon aus → jeweils erkannt
 *   M  landing-preise-3 (Marcel 10.12.2026, Variante A): Investor MONATLICH 12 Monate 24,99 € statt 34,99 €. Quelle
 *      (ER.MONAT) gegen config.js, Backend-Fall monthly (Coupon repeating 12, 1000), nur Investor monatlich, Neukunde,
 *      Code-Vergleich über das erste Jahr, Schalter „aus“ je Fall, Anzeige (durchgestrichen mit <del> und Vorlesetext,
 *      Satz nur bei monatlich, Rückfall = Quelle), Preisfenster/Einstellungen lesen DpErstjahr.MONAT, Stripe-Skript,
 *      Gegenproben. „Jährlich“ bleibt wie landing-preise-2 (kein durchgestrichener Wert beim Jahrespreis).
 *   --live  liest die Coupons aus Stripe (STRIPE_SECRET_KEY, nur sk_test_/rk_test_ ohne --live-konto) und vergleicht ihn
 * RC 0 = alles grün.
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';
import Module from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const lies = (p) => fs.readFileSync(join(ROOT, p), 'utf8');
let rot = 0, gruen = 0;
function ok(b, text) { if (b) { gruen++; console.log('  ok   ' + text); } else { rot++; console.log('  ROT  ' + text); } }

/* dotenv gibt es im Arbeitsbaum nicht (node_modules nur im Image): leer ersetzen */
const _load = Module._load;
Module._load = function (req, parent, isMain) { if (req === 'dotenv') return { config() {} }; return _load.apply(this, arguments); };

const ER = require(join(ROOT, 'frontend/js/erstjahr-rabatt.js'));
const cfgPfad = join(ROOT, 'backend/src/config.js');
delete process.env.STRIPE_COUPON_ERSTJAHR;
const BE = require(join(ROOT, 'backend/src/services/erstjahrRabatt.js'));
const CFG = require(cfgPfad);

console.log('A · Quelle');
const cfgJs = lies('frontend/js/config.js');
const invBlock = cfgJs.slice(cfgJs.indexOf("key: 'investor'"), cfgJs.indexOf("key: 'pro'"));
const jahrCfg = Number((invBlock.match(/price_yearly_eur:\s*([\d.]+)/) || [])[1]);
const monatCfg = Number((invBlock.match(/price_monthly_eur:\s*([\d.]+)/) || [])[1]);
ok(jahrCfg === ER.JAHRESPREIS, 'Jahrespreis Investor config.js ' + jahrCfg + ' = Quelle ' + ER.JAHRESPREIS);
ok(ER.PLAN === 'investor' && ER.INTERVALL === 'yearly', 'nur Investor, nur jährlich');
ok(ER.ERSTES_JAHR === 299 && ER.NACHLASS === 85 && ER.NACHLASS_CENT === 8500, 'erstes Jahr 299 €, Nachlass 85 € = 8500 Cent');
ok(ER.MONAT_ERSTES_JAHR === 24.92, 'entspricht 24,92 € im Monat');
ok(ER.text() === 'Im ersten Jahr 299 € statt 384 € · danach 384 € im Jahr', 'Satz: ' + ER.text());
ok(!/[–;]/.test(ER.text() + ER.monatText()), 'Kundentext ohne „–“ und „;“');
ok(ER.ERSTES_JAHR < ER.JAHRESPREIS && ER.ERSTES_JAHR < monatCfg * 12, 'erstes Jahr günstiger als Jahrespreis und 12 Monatsbeiträge');
ok(ER.gilt('investor', 'yearly') && !ER.gilt('investor', 'monthly') && !ER.gilt('starter', 'yearly') && !ER.gilt('pro', 'yearly'), 'gilt() nur Investor jährlich');

console.log('B · Backend-Regel');
ok(BE.PLAN === ER.PLAN && BE.INTERVALL === ER.INTERVALL, 'Paket und Intervall wie Quelle');
ok(BE.NACHLASS_CENT === ER.NACHLASS_CENT && BE.JAHRESPREIS_CENT === ER.JAHRESPREIS * 100, 'Nachlass und Jahrespreis in Cent wie Quelle');
ok(BE.couponId() === 'dp_investor_erstjahr_85', 'Coupon-ID aus config (Vorgabe ' + BE.couponId() + ')');
const C = BE.couponId();
const e1 = BE.entscheiden({ planId: 'investor', intervall: 'yearly', neukunde: true, promo: null });
ok(e1.coupon === C && !e1.promotion_code, 'Investor jährlich, Neukunde → Coupon');
ok(BE.entscheiden({ planId: 'investor', intervall: 'monthly', neukunde: true, promo: null }).coupon !== C, 'Investor monatlich → nicht der Jahres-Coupon');
ok(!BE.entscheiden({ planId: 'starter', intervall: 'yearly', neukunde: true, promo: null }).coupon, 'Starter jährlich → kein Coupon');
ok(!BE.entscheiden({ planId: 'pro', intervall: 'yearly', neukunde: true, promo: null }).coupon, 'Pro jährlich → kein Coupon');
ok(!BE.entscheiden({ planId: 'investor', intervall: 'yearly', neukunde: false, promo: null }).coupon, 'Bestandskunde → kein Coupon');
const klein = { id: 'promo_k', coupon: { amount_off: 399 } }, gross = { id: 'promo_g', coupon: { percent_off: 25 } };
ok(BE.entscheiden({ planId: 'investor', intervall: 'yearly', neukunde: true, promo: klein }).coupon === C, 'Code mit 3,99 € → Erstjahr-Rabatt geht vor');
ok(BE.entscheiden({ planId: 'investor', intervall: 'yearly', neukunde: true, promo: gross }).promotion_code === 'promo_g', 'Code mit 25 % (96 €) → Code geht vor');
ok(BE.entscheiden({ planId: 'starter', intervall: 'yearly', neukunde: true, promo: klein }).promotion_code === 'promo_k', 'Starter mit Code → Code bleibt');
const q = (rows) => async () => ({ rows });
const st = (n) => ({ subscriptions: { list: async (o) => ({ data: n ? [{ id: 'sub_x', customer: o.customer }] : [] }) } });
ok(await BE.istNeukunde('u', { query: q([]), stripe: st(0), stripeCustomerId: 'cus_1' }) === true, 'Neukunde: keine Zeile, kein Stripe-Abo');
ok(await BE.istNeukunde('u', { query: q([{ x: 1 }]), stripe: st(0), stripeCustomerId: 'cus_1' }) === false, 'Zeile in subscriptions (auch gekündigt) → kein Neukunde');
ok(await BE.istNeukunde('u', { query: q([]), stripe: st(1), stripeCustomerId: 'cus_1' }) === false, 'Abo beim Stripe-Kunden → kein Neukunde');
CFG.stripe.couponErstjahr = 'aus';
ok(BE.couponId() === null && !BE.entscheiden({ planId: 'investor', intervall: 'yearly', neukunde: true, promo: null }).coupon, 'Schalter „aus“ → kein Coupon');
CFG.stripe.couponErstjahr = 'dp_investor_erstjahr_85';

console.log('C · Verdrahtung');
const ss = lies('backend/src/services/stripeService.js'), rt = lies('backend/src/routes/subscription.js'), bc = lies('backend/src/config.js');
ok(/ER\.entscheiden\(/.test(ss) && /discounts: \[\{ coupon: rabatt\.coupon \}\]/.test(ss) && /ER\.istNeukunde\(/.test(ss), 'stripeService: entscheiden, istNeukunde, discounts coupon');
ok(/planId: plan\.id/.test(rt) && /billingInterval: req\.body\.billingInterval/.test(rt), 'Route gibt Plan und Intervall an den Checkout');
ok(/erstjahr_rabatt: erstjahrRabatt/.test(rt), 'GET /subscription meldet erstjahr_rabatt');
ok(/STRIPE_COUPON_ERSTJAHR \|\| 'dp_investor_erstjahr_85'/.test(bc), 'config.js: Coupon-ID aus der Umgebung, Vorgabe dp_investor_erstjahr_85');

console.log('D · Anzeige aus einer Quelle');
function rueckfall(html) {
  const m = html.match(/<p class="pr1-erstjahr"[^>]*data-erstjahr[^>]*data-plan="([^"]+)" data-erstes-jahr="([^"]+)" data-jahrespreis="([^"]+)"[^>]*>[\s\S]*?<span[^>]*data-erstjahr-text>([^<]*)<\/span>/);
  return m ? { plan: m[1], erst: Number(m[2]), jahr: Number(m[3]), text: m[4] } : null;
}
function rueckfallGleich(r, Q) { return !!r && r.plan === Q.PLAN && r.erst === Q.ERSTES_JAHR && r.jahr === Q.JAHRESPREIS && r.text === Q.text(); }
for (const seite of ['frontend/landing/preise.html', 'frontend/landing/index.html']) {
  const h = lies(seite), r = rueckfall(h);
  ok(rueckfallGleich(r, ER), seite + ': Rückfallsatz und data-* = Quelle');
  ok(/preise-seite\.js\?v=landing-preise-3/.test(h) && /preise-seite\.css\?v=landing-preise-3/.test(h), seite + ': preise-seite.js/.css eingebunden (landing-preise-3)');
  const inv = h.slice(h.indexOf('data-plan="investor"'), h.indexOf('data-plan="pro"'));
  ok(/data-m="34\.99" data-y="384"/.test(inv), seite + ': Investor-Karte trägt den Jahrespreis der Quelle');
  ok(/data-pr1-nur-monat>Monatlich kündbar/.test(h), seite + ': „Monatlich kündbar“ nur bei monatlich');
}
const ps = lies('frontend/landing/preise-seite.js'), app = lies('frontend/index.html');
const bLand = (ps.match(/js\/erstjahr-rabatt\.js\?v=([\w.-]+)/) || [])[1], bApp = (app.match(/js\/erstjahr-rabatt\.js\?v=([\w.-]+)/) || [])[1];
ok(bLand && bLand === bApp, 'Buster der Quelle gleich in preise-seite.js und App (' + bLand + ')');
const pm = lies('frontend/js/pricing-modal.js'), se = lies('frontend/js/settings.js');
ok(/window\.DpErstjahr/.test(pm) && /STATE\.erstjahr===true/.test(pm) && /E\.text\(\)/.test(pm), 'Preisfenster: Satz aus DpErstjahr, nur bei erstjahr_rabatt');
ok(/DpErstjahr/.test(se) && /Sub\.erstjahrRabatt\(\)/.test(se), 'Einstellungen › Plan: Satz aus DpErstjahr, nur bei erstjahr_rabatt');
ok(!/299|24,92/.test(pm.replace(/\/\*[\s\S]*?\*\//g, '')) && !/299 €/.test(se), 'keine zweite Zahl 299 im Preisfenster und in den Einstellungen');

console.log('E · Stripe-Skript');
const SK = await import('./stripe-erstjahr-coupon-anlegen.mjs');
const cp = SK.couponParameter();
ok(cp.amount_off === ER.NACHLASS_CENT && cp.currency === 'eur' && cp.duration === 'once', 'Coupon amount_off 8500 EUR, duration once');
ok(cp.id === BE.couponId() && SK.VORGABE_ID === BE.couponId(), 'Vorgabe-ID Skript = Backend-Config');
ok(SK.sicherung({ ausfuehren: false }).rc === 2, 'ohne --ausfuehren: Trockenlauf RC 2');
ok(SK.sicherung({ ausfuehren: true, live: false, schluessel: 'sk_live_x' }).rc === 3, 'Live-Schlüssel ohne --live: RC 3');
ok(SK.sicherung({ ausfuehren: true, live: true, schluessel: 'sk_test_x' }).rc === 3, '--live mit Testschlüssel: RC 3');
ok(SK.sicherung({ ausfuehren: true, live: false, schluessel: 'sk_test_x' }).ok === true, 'Testschlüssel: erlaubt');
ok(SK.gleicherCoupon({ amount_off: 8500, currency: 'eur', duration: 'once', applies_to: { products: ['p'] } }, 'p')
  && !SK.gleicherCoupon({ amount_off: 8500, currency: 'eur', duration: 'forever', applies_to: { products: ['p'] } }, 'p'), 'Vergleich des Coupons erkennt falsche Dauer');

console.log('F · Korrekturen');
const landing = fs.readdirSync(join(ROOT, 'frontend/landing')).filter((f) => /\.(html|js)$/.test(f) && !/^(alt-original|entwurf|demo-)/.test(f));
const minus17 = landing.filter((f) => /class="spar">\s*[−-]\s*17\s*%/.test(lies('frontend/landing/' + f)));
const ohneKomm = (t) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
ok(minus17.length === 0 && !/17\s*%\s*gespart/.test(ohneKomm(pm + lies('frontend/js/subscription.js') + cfgJs)), 'kein „−17 %“/„17 % gespart“ (Landing, Preisfenster, config.js)');
for (const seite of ['frontend/landing/preise.html', 'frontend/landing/index.html']) {
  const h = lies(seite);
  const karten = [...h.matchAll(/data-m="([\d.]+)" data-y="([\d.]+)"/g)].map((m) => ({ m: +m[1], y: +m[2] }));
  ok(karten.length === 3 && karten.every((k) => k.y <= k.m * 11 + 0.005), seite + ': „1 Monat gratis“ stimmt für jede Karte (' + karten.map((k) => k.y + '≤11×' + k.m).join(', ') + ')');
}
const matrix = lies('frontend/landing/dp2-inhalt.js').replace(/\/\*[\s\S]*?\*\//g, '');
ok(!/Nicht genutzte Abrufe/.test(matrix) && !/\['Nicht genutzte Abrufe/.test(pm), 'keine Zeile „Nicht genutzte Abrufe bleiben erhalten“ (Landing, Preisfenster)');
const zd = landing.filter((f) => f !== 'sicherheit.html').filter((f) => /ohne Zahlungsdaten|keine Zahlungsdaten|Kreditkarte/i.test(lies('frontend/landing/' + f).replace(/<!--[\s\S]*?-->/g, '')));
ok(zd.length === 0, 'kein „ohne/keine Zahlungsdaten“, „Kreditkarte“ auf der Landing' + (zd.length ? ': ' + zd.join(', ') : ''));
ok(!/Kreditkarte/.test(ohneKomm(pm)), 'Preisfenster ohne „Kreditkarte“');

console.log('G · Gegenproben');
const falsch = Object.assign({}, ER, { ERSTES_JAHR: 300, text: () => 'Im ersten Jahr 300 € statt 384 € · danach 384 € im Jahr' });
ok(!rueckfallGleich(rueckfall(lies('frontend/landing/preise.html')), falsch), 'geänderte Quelle (300 €) → Rückfall erkannt als abweichend');
ok(!rueckfallGleich(rueckfall('<p class="pr1-erstjahr">ohne Daten</p>'), ER), 'Seite ohne Rückfall → erkannt');
ok(!BE.entscheiden({ planId: 'starter', intervall: 'monthly', neukunde: true, promo: null }).coupon
  && !BE.entscheiden({ planId: 'investor', intervall: 'yearly', neukunde: false, promo: null }).coupon
  && !BE.entscheiden({ planId: 'investor', intervall: 'monthly', neukunde: false, promo: null }).coupon, 'Starter monatlich und Bestandskunde → nie Coupon');
ok([{ m: 34.99, y: 384 }].every((k) => k.y <= k.m * 11 + 0.005) && ![{ m: 34.99, y: 390 }].every((k) => k.y <= k.m * 11 + 0.005), 'Prüfung „1 Monat gratis“ erkennt einen zu hohen Jahrespreis');

console.log('M · Investor monatlich (landing-preise-3)');
const M = ER.MONAT;
const CM = 'dp_investor_erstjahr_monat_10';
ok(M && M.MONATSPREIS === monatCfg, 'Monatspreis Investor config.js ' + monatCfg + ' = Quelle ' + (M && M.MONATSPREIS));
ok(M.ERSTER_PREIS === 24.99 && M.MONATE === 12 && M.NACHLASS_CENT === 1000 && M.PLAN === 'investor' && M.INTERVALL === 'monthly', '12 Monate 24,99 €, Nachlass 1000 Cent, nur Investor monatlich');
ok(M.text() === 'In den ersten 12 Monaten 24,99 € statt 34,99 € · danach 34,99 € im Monat', 'Satz: ' + M.text());
ok(M.notiz() === 'in den ersten 12 Monaten, danach 34,99 €' && M.regulaer() === 'regulär 34,99 €', 'Notiz und Vorlesetext: ' + M.notiz() + ' / ' + M.regulaer());
ok(!/[–;]/.test(M.text() + M.notiz() + M.regulaer()), 'Kundentext ohne „–“ und „;“');
ok(M.gilt('investor', 'monthly') && !M.gilt('investor', 'yearly') && !M.gilt('starter', 'monthly') && !M.gilt('pro', 'monthly'), 'MONAT.gilt() nur Investor monatlich');
ok(ER.text() === 'Im ersten Jahr 299 € statt 384 € · danach 384 € im Jahr' && ER.ERSTES_JAHR === 299, 'Jahresrabatt unverändert (Marcel: „jahres preis auch so lassen“)');
ok(BE.MONATSPREIS_CENT === Math.round(M.MONATSPREIS * 100) && BE.NACHLASS_MONAT_CENT === M.NACHLASS_CENT && BE.MONATE === M.MONATE, 'Backend Monatspreis, Nachlass, Monate = Quelle');
ok(BE.FAELLE.monthly.duration === 'repeating' && BE.FAELLE.yearly.duration === 'once', 'Backend: Monat repeating, Jahr once');
ok(BE.couponId('monthly') === CM && BE.couponId('yearly') === 'dp_investor_erstjahr_85' && BE.couponId() === 'dp_investor_erstjahr_85', 'Coupon-IDs je Fall (' + BE.couponId('monthly') + ')');
ok(/STRIPE_COUPON_ERSTJAHR_MONAT \|\| 'dp_investor_erstjahr_monat_10'/.test(bc), 'config.js: STRIPE_COUPON_ERSTJAHR_MONAT, Vorgabe dp_investor_erstjahr_monat_10');
const m1 = BE.entscheiden({ planId: 'investor', intervall: 'monthly', neukunde: true, promo: null });
ok(m1.coupon === CM && !m1.promotion_code, 'Investor monatlich, Neukunde → Monats-Coupon');
ok(!BE.entscheiden({ planId: 'investor', intervall: 'monthly', neukunde: false, promo: null }).coupon, 'Investor monatlich, Bestandskunde → kein Coupon');
ok(!BE.entscheiden({ planId: 'starter', intervall: 'monthly', neukunde: true, promo: null }).coupon && !BE.entscheiden({ planId: 'pro', intervall: 'monthly', neukunde: true, promo: null }).coupon, 'Starter/Pro monatlich → kein Coupon');
ok(BE.entscheiden({ planId: 'investor', intervall: 'yearly', neukunde: true, promo: null }).coupon === 'dp_investor_erstjahr_85', 'jährlich weiter der Jahres-Coupon');
/* Code-Vergleich über das erste Jahr: Monats-Rabatt = 12 × 10 € = 120 € */
const once20 = { id: 'p_o20', coupon: { amount_off: 2000, duration: 'once' } };
const pct50x3 = { id: 'p_p50', coupon: { percent_off: 50, duration: 'repeating', duration_in_months: 3 } };      /* 3 × 17,50 = 52,50 € */
const pct40ew = { id: 'p_p40', coupon: { percent_off: 40, duration: 'forever' } };                                 /* 12 × 14 = 167,96 € */
ok(BE.entscheiden({ planId: 'investor', intervall: 'monthly', neukunde: true, promo: once20 }).coupon === CM, 'Code 20 € einmal (20 €) < 120 € → Monats-Rabatt');
ok(BE.entscheiden({ planId: 'investor', intervall: 'monthly', neukunde: true, promo: pct50x3 }).coupon === CM, 'Code 50 % für 3 Monate (52,50 €) < 120 € → Monats-Rabatt');
ok(BE.entscheiden({ planId: 'investor', intervall: 'monthly', neukunde: true, promo: pct40ew }).promotion_code === 'p_p40', 'Code 40 % dauerhaft (167,96 € im ersten Jahr) → Code geht vor');
ok(BE.promoNachlassCent({ coupon: { amount_off: 399 } }, 38400) === 399 && BE.promoNachlassCent({ coupon: { percent_off: 25 } }, 38400) === 9600, 'Jahr: Vergleich wie landing-preise-2 (erste Rechnung)');
CFG.stripe.couponErstjahrMonat = 'aus';
ok(BE.couponId('monthly') === null && !BE.entscheiden({ planId: 'investor', intervall: 'monthly', neukunde: true, promo: null }).coupon
  && BE.entscheiden({ planId: 'investor', intervall: 'yearly', neukunde: true, promo: null }).coupon === 'dp_investor_erstjahr_85', 'Schalter Monat „aus“ → nur Monat aus, Jahr bleibt');
CFG.stripe.couponErstjahrMonat = CM;
ok(/ER\.giltFuer\(planId, billingInterval\) && ER\.couponId\(billingInterval\)/.test(ss), 'stripeService: Coupon je Intervall');
ok(/erstjahr_rabatt_monat: erstjahrRabattMonat/.test(rt) && /ER\.couponId\('monthly'\)/.test(rt), 'GET /subscription meldet erstjahr_rabatt_monat');
/* Anzeige */
function rueckfallMonat(html) {
  const m = html.match(/<p class="pr1-erstjahr" data-erstjahr-monat data-plan="([^"]+)" data-monatspreis="([^"]+)" data-erster-preis="([^"]+)" data-monate="(\d+)"[^>]*>[\s\S]*?<span[^>]*data-erstjahr-monat-text>([^<]*)<\/span>/);
  return m ? { plan: m[1], m: Number(m[2]), e: Number(m[3]), n: Number(m[4]), text: m[5] } : null;
}
const rmGleich = (r, Q) => !!r && r.plan === Q.PLAN && r.m === Q.MONATSPREIS && r.e === Q.ERSTER_PREIS && r.n === Q.MONATE && r.text === Q.text();
for (const seite of ['frontend/landing/preise.html', 'frontend/landing/index.html']) {
  const h = lies(seite);
  ok(rmGleich(rueckfallMonat(h), M), seite + ': Monatssatz und data-* = Quelle');
  const inv = h.slice(h.indexOf('data-plan="investor"'), h.indexOf('data-plan="pro"'));
  ok(/<del class="pr1-alt"><span class="pr1-sr">regulär <\/span>34,99 €<\/del><b>24,99<\/b>/.test(inv), seite + ': Investor-Karte (Rückfall) 34,99 € echt durchgestrichen mit „regulär“, groß 24,99');
  ok(/<div class="tk-note pr1-note">in den ersten 12 Monaten, danach 34,99 €<\/div>/.test(inv), seite + ': Notiz „in den ersten 12 Monaten, danach 34,99 €“');
  ok(!/Monatlich ohne Rabatt/.test(h), seite + ': kein „Monatlich ohne Rabatt“ mehr');
  const vorher = h.slice(h.indexOf('data-plan="starter"'), h.indexOf('data-plan="investor"'));
  ok(!/<del/.test(vorher) && !/<del/.test(h.slice(h.indexOf('data-plan="pro"'), h.indexOf('data-plan="pro"') + 1500)), seite + ': Starter und Pro ohne Durchstreichung');
}
ok(/js\/erstjahr-rabatt\.js\?v=landing-preise-3/.test(ps) && /data-erstjahr-monat/.test(ps) && /el\.hidden = z !== 'm'/.test(ps) && /createElement\('del'\)/.test(ps) && /'regulär '/.test(ps), 'preise-seite.js: Quelle landing-preise-3, <del> mit „regulär“, Monatssatz nur bei monatlich');
const ohneK = (t) => t.replace(/\/\*[\s\S]*?\*\//g, '');
ok(/STATE\.erstjahrMonat===true/.test(pm) && /DpErstjahr\.MONAT/.test(pm) && /createElement\('del'\)/.test(pm) && /erstjahr_rabatt_monat/.test(pm), 'Preisfenster: <del> aus DpErstjahr.MONAT, nur bei erstjahr_rabatt_monat');
ok(/Sub\.erstjahrRabattMonat\(\)/.test(se) && /DpErstjahr\.MONAT/.test(se) && /<del /.test(se), 'Einstellungen › Plan: Monatsrabatt aus DpErstjahr.MONAT, nur bei erstjahr_rabatt_monat');
ok(/erstjahrRabattMonat: function\(\) \{ return !!\(_cache && _cache\.erstjahr_rabatt_monat === true\); \}/.test(lies('frontend/js/subscription.js')), 'Sub.erstjahrRabattMonat() aus dem Cache');
ok(!/24,99|34,99/.test(ohneK(pm)) && !/24[.,]99/.test(ohneK(se)), 'keine zweite Zahl 24,99/34,99 im Preisfenster und in den Einstellungen');
/* Stripe-Skript */
const cm = SK.couponParameterMonat();
ok(cm.id === CM && SK.VORGABE_ID_MONAT === CM && cm.amount_off === 1000 && cm.currency === 'eur' && cm.duration === 'repeating' && cm.duration_in_months === 12, 'Skript: Monats-Coupon 1000 EUR, repeating 12, ID = Backend');
ok(SK.PREIS_LOOKUP_MONAT === 'dp_plan_investor_monthly' && SK.FAELLE.monat.preisCent === 3499, 'Skript: nur Produkt des Preises dp_plan_investor_monthly (3499 Cent)');
ok(SK.gleicherCouponMonat({ amount_off: 1000, currency: 'eur', duration: 'repeating', duration_in_months: 12, applies_to: { products: ['p'] } }, 'p'), 'Vergleich Monats-Coupon: gleich');
/* Gegenproben */
ok(!SK.gleicherCouponMonat({ amount_off: 1000, currency: 'eur', duration: 'repeating', duration_in_months: 6, applies_to: { products: ['p'] } }, 'p')
  && !SK.gleicherCouponMonat({ amount_off: 1000, currency: 'eur', duration: 'forever', applies_to: { products: ['p'] } }, 'p')
  && !SK.gleicherCouponMonat({ amount_off: 1000, currency: 'eur', duration: 'repeating', duration_in_months: 12, applies_to: { products: ['p', 'q'] } }, 'p'), 'Gegenprobe: 6 Monate, forever, zwei Produkte → erkannt');
ok(!rmGleich(rueckfallMonat(lies('frontend/landing/preise.html')), Object.assign({}, M, { ERSTER_PREIS: 25.99, text: () => 'x' })), 'Gegenprobe: geänderte Quelle (25,99) → Monats-Rückfall abweichend');
ok(!SK.gleicherCoupon({ amount_off: 1000, currency: 'eur', duration: 'repeating', duration_in_months: 12, applies_to: { products: ['p'] } }, 'p'), 'Gegenprobe: Monats-Coupon ist kein Jahres-Coupon');

if (process.argv.includes('--live')) {
  console.log('H · Stripe (nur lesen)');
  const k = process.env.STRIPE_SECRET_KEY || '';
  if (!/^(sk|rk)_test_/.test(k) && !process.argv.includes('--live-konto')) ok(false, 'kein Testschlüssel in STRIPE_SECRET_KEY');
  else {
    const r = await fetch('https://api.stripe.com/v1/coupons/' + BE.couponId() + '?expand[]=applies_to', { headers: { Authorization: 'Bearer ' + k } });
    const c = await r.json();
    const p = await (await fetch('https://api.stripe.com/v1/prices?active=true&lookup_keys[]=dp_plan_investor_yearly', { headers: { Authorization: 'Bearer ' + k } })).json();
    ok(r.ok && SK.gleicherCoupon(c, p.data && p.data[0] && p.data[0].product), 'Coupon ' + BE.couponId() + ' in Stripe = Quelle, nur Produkt Investor');
    const rm = await fetch('https://api.stripe.com/v1/coupons/' + BE.couponId('monthly') + '?expand[]=applies_to', { headers: { Authorization: 'Bearer ' + k } });
    const cmL = await rm.json();
    const pm2 = await (await fetch('https://api.stripe.com/v1/prices?active=true&lookup_keys[]=dp_plan_investor_monthly', { headers: { Authorization: 'Bearer ' + k } })).json();
    const pMon = pm2.data && pm2.data[0];
    ok(rm.ok && pMon && pMon.unit_amount === 3499 && SK.gleicherCouponMonat(cmL, pMon.product), 'Coupon ' + BE.couponId('monthly') + ' in Stripe = Quelle (repeating 12, 1000), nur Produkt Investor monatlich');
  }
}

Module._load = _load;
console.log('\n' + gruen + ' grün, ' + rot + ' rot');
process.exit(rot ? 1 : 0);
