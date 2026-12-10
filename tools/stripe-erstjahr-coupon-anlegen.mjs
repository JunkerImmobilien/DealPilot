#!/usr/bin/env node
/* stripe-erstjahr-coupon-anlegen.mjs · landing-preise-2 (10.12.2026)
 *
 * Legt in Stripe den Coupon des Rabatts im ersten Jahr an (Marcel 10.12.2026), aus GENAU der Quelle
 * frontend/js/erstjahr-rabatt.js:
 *
 *   Coupon   id = STRIPE_COUPON_ERSTJAHR bzw. --id=… (Vorgabe dp_investor_erstjahr_85, wie backend/src/config.js)
 *            amount_off = NACHLASS_CENT (8500), currency eur, duration once
 *            applies_to.products = Produkt des Preises mit lookup_key dp_plan_investor_yearly (nur Investor)
 *
 * Wo er greift, entscheidet das Backend (services/erstjahrRabatt.js): nur Investor jährlich, nur Neukunden.
 * Die Produktbindung ist die zweite Sicherung: auch ein falsch gesetzter Coupon trifft kein anderes Paket.
 *
 * SICHERUNGEN (wie stripe-teamplatz-preis-anlegen.mjs):
 *   ohne --ausfuehren          Trockenlauf: zeigt, was angelegt würde, schreibt NICHTS, RC 2
 *   --ausfuehren               nur mit Testschlüssel (sk_test_ / rk_test_) in STRIPE_SECRET_KEY, sonst RC 3
 *   --ausfuehren --live        nur mit Live-Schlüssel (sk_live_ / rk_live_), sonst RC 3
 *   Schlüssel aus der Umgebung: STRIPE_SECRET_KEY, oder --schluessel-var=NAME. Er wird nie ausgegeben.
 *   Gibt es die Coupon-ID schon: gleicher Betrag, gleiche Dauer, gleiches Produkt -> übersprungen, sonst Abbruch RC 4
 *   (nie umhängen, ein neuer Betrag braucht eine neue ID und eine neue Version in erstjahr-rabatt.js).
 *   Nach dem Anlegen wird der Coupon zurückgelesen und gegen die Quelle verglichen, Abweichung RC 5.
 *
 * landing-preise-3 (Marcel 10.12.2026, Variante A): zweiter Coupon für Investor MONATLICH, aus derselben Quelle
 * (ER.MONAT): id = STRIPE_COUPON_ERSTJAHR_MONAT (Vorgabe dp_investor_erstjahr_monat_10), amount_off 1000 EUR,
 * duration repeating, duration_in_months 12, nur Produkt des Preises dp_plan_investor_monthly (34,99 € geprüft).
 * --fall=jahr | monat | beide (Vorgabe beide). Ein schon vorhandener, gleicher Coupon wird übersprungen.
 * --id=… gilt nur zusammen mit --fall=jahr oder --fall=monat.
 *
 * Aufruf:
 *   STRIPE_SECRET_KEY=sk_test_... node tools/stripe-erstjahr-coupon-anlegen.mjs --ausfuehren [--fall=monat]
 *   STRIPE_SECRET_KEY=sk_live_... node tools/stripe-erstjahr-coupon-anlegen.mjs --ausfuehren --live --fall=monat   (erst nach Marcels Ja)
 */
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const ER = require(join(ROOT, 'frontend', 'js', 'erstjahr-rabatt.js'));
export const VORGABE_ID = 'dp_investor_erstjahr_85';
export const PREIS_LOOKUP = 'dp_plan_investor_yearly';
export const VORGABE_ID_MONAT = 'dp_investor_erstjahr_monat_10';
export const PREIS_LOOKUP_MONAT = 'dp_plan_investor_monthly';

/** landing-preise-3 · die zwei Fälle, rein aus der Quelle. */
export const FAELLE = {
  jahr: { vorgabeId: VORGABE_ID, envId: 'STRIPE_COUPON_ERSTJAHR', lookup: PREIS_LOOKUP, preisCent: Math.round(ER.JAHRESPREIS * 100),
    parameter: (id) => couponParameter(id), gleich: (c, p) => gleicherCoupon(c, p), text: () => ER.text() },
  monat: { vorgabeId: VORGABE_ID_MONAT, envId: 'STRIPE_COUPON_ERSTJAHR_MONAT', lookup: PREIS_LOOKUP_MONAT, preisCent: Math.round(ER.MONAT.MONATSPREIS * 100),
    parameter: (id) => couponParameterMonat(id), gleich: (c, p) => gleicherCouponMonat(c, p), text: () => ER.MONAT.text() }
};

/** Parameter des Monats-Coupons (ohne Produkt), rein aus der Quelle. */
export function couponParameterMonat(id) {
  const M = ER.MONAT;
  return {
    id: id || VORGABE_ID_MONAT,
    name: 'Investor ' + M.MONATE + ' Monate ' + String(M.ERSTER_PREIS).replace('.', ',') + ' statt ' + String(M.MONATSPREIS).replace('.', ',') + ' EUR',
    amount_off: M.NACHLASS_CENT,
    currency: 'eur',
    duration: 'repeating',
    duration_in_months: M.MONATE,
    metadata: { dp_key: 'erstjahr_rabatt_monat', dp_plan: M.PLAN, dp_intervall: M.INTERVALL, dp_quelle: 'frontend/js/erstjahr-rabatt.js ' + ER.VERSION }
  };
}

/** Monats-Coupon (gelesen) gegen die Quelle: true = gleich. */
export function gleicherCouponMonat(c, produkt) {
  const M = ER.MONAT;
  if (!c || c.deleted) return false;
  if (c.amount_off !== M.NACHLASS_CENT || c.currency !== 'eur' || c.duration !== 'repeating' || c.duration_in_months !== M.MONATE || c.percent_off) return false;
  const p = (c.applies_to && c.applies_to.products) || [];
  if (produkt && !(p.length === 1 && p[0] === produkt)) return false;
  return true;
}

/** Parameter des Coupons (ohne Produkt), rein aus der Quelle. */
export function couponParameter(id) {
  return {
    id: id || VORGABE_ID,
    name: 'Investor erstes Jahr ' + ER.ERSTES_JAHR + ' statt ' + ER.JAHRESPREIS + ' EUR',
    amount_off: ER.NACHLASS_CENT,
    currency: 'eur',
    duration: 'once',
    metadata: { dp_key: 'erstjahr_rabatt', dp_plan: ER.PLAN, dp_intervall: ER.INTERVALL, dp_quelle: 'frontend/js/erstjahr-rabatt.js ' + ER.VERSION }
  };
}

/** Coupon (gelesen) gegen die Quelle: true = gleich. */
export function gleicherCoupon(c, produkt) {
  if (!c || c.deleted) return false;
  if (c.amount_off !== ER.NACHLASS_CENT || c.currency !== 'eur' || c.duration !== 'once' || c.percent_off) return false;
  const p = (c.applies_to && c.applies_to.products) || [];
  if (produkt && !(p.length === 1 && p[0] === produkt)) return false;
  return true;
}

export function formular(obj, pre, out) {
  out = out || [];
  for (const [k, v] of Object.entries(obj)) {
    const key = pre ? pre + '[' + k + ']' : k;
    if (v == null) continue;
    if (Array.isArray(v)) v.forEach((x, i) => out.push(encodeURIComponent(key + '[' + i + ']') + '=' + encodeURIComponent(String(x))));
    else if (typeof v === 'object') formular(v, key, out);
    else out.push(encodeURIComponent(key) + '=' + encodeURIComponent(String(v)));
  }
  return out.join('&');
}

/** Prüfung der Sicherungen, rein. Liefert { ok, rc, grund }. */
export function sicherung({ ausfuehren, live, schluessel }) {
  if (!ausfuehren) return { ok: false, rc: 2, grund: 'Trockenlauf: ohne --ausfuehren wird nichts angelegt.' };
  const k = String(schluessel || '');
  if (!k) return { ok: false, rc: 3, grund: 'Kein Schlüssel in der Umgebung (STRIPE_SECRET_KEY).' };
  const test = /^(sk|rk)_test_/.test(k), echt = /^(sk|rk)_live_/.test(k);
  if (!live && !test) return { ok: false, rc: 3, grund: 'Ohne --live nur mit Testschlüssel (sk_test_). Abbruch, nichts angelegt.' };
  if (live && !echt) return { ok: false, rc: 3, grund: 'Mit --live nur mit Live-Schlüssel (sk_live_). Abbruch, nichts angelegt.' };
  return { ok: true, rc: 0, grund: live ? 'LIVE-Konto' : 'Testkonto' };
}

async function stripe(schluessel, methode, pfad, daten) {
  const r = await fetch('https://api.stripe.com/v1/' + pfad, {
    method: methode,
    headers: { Authorization: 'Bearer ' + schluessel, 'Content-Type': 'application/x-www-form-urlencoded', 'Stripe-Version': '2024-06-20' },
    body: daten ? formular(daten) : undefined
  });
  const j = await r.json().catch(() => ({}));
  if (r.status === 404 && methode === 'GET') return null;
  if (!r.ok) throw new Error('Stripe ' + methode + ' ' + pfad.split('?')[0] + ': ' + r.status + ' ' + ((j.error && j.error.message) || ''));
  return j;
}

async function einFall(name, schluessel, idArg) {
  const F = FAELLE[name];
  const id = idArg || process.env[F.envId] || F.vorgabeId;
  const p = F.parameter(id);
  console.log('[' + name + '] id ' + p.id + ' · amount_off ' + p.amount_off + ' ' + p.currency + ' · duration ' + p.duration +
    (p.duration_in_months ? ' ' + p.duration_in_months + ' Monate' : '') + ' · nur Produkt des Preises ' + F.lookup);
  console.log('  ' + F.text());
  if (!schluessel) return 0;
  const preise = await stripe(schluessel, 'GET', 'prices?active=true&limit=1&lookup_keys[]=' + F.lookup);
  const preis = preise && preise.data && preise.data[0];
  if (!preis) { console.log('ABBRUCH: kein aktiver Preis ' + F.lookup + '. Nichts angelegt.'); return 4; }
  if (preis.unit_amount !== F.preisCent) { console.log('ABBRUCH: ' + F.lookup + ' kostet ' + preis.unit_amount + ' Cent, die Quelle sagt ' + F.preisCent + '. Nichts angelegt.'); return 4; }
  const produkt = preis.product;
  console.log('  Preis ' + preis.id + ' (' + preis.unit_amount + ' Cent), Produkt ' + produkt);

  const da = await stripe(schluessel, 'GET', 'coupons/' + encodeURIComponent(p.id) + '?expand[]=applies_to');
  if (da) {
    if (!F.gleich(da, produkt)) { console.log('ABBRUCH: Coupon ' + p.id + ' existiert mit ANDEREN Angaben. Nichts angelegt.'); return 4; }
    console.log('  Coupon ' + p.id + ' schon da, gleiche Angaben, übersprungen');
  } else {
    await stripe(schluessel, 'POST', 'coupons', Object.assign({}, p, { applies_to: { products: [produkt] } }));
    console.log('  Coupon ' + p.id + ' angelegt');
  }
  const nach = await stripe(schluessel, 'GET', 'coupons/' + encodeURIComponent(p.id) + '?expand[]=applies_to');
  const ok = F.gleich(nach, produkt);
  console.log('  Nachmessung ' + p.id + ': ' + (ok ? 'gleich der Quelle' : 'ABWEICHUNG'));
  return ok ? 0 : 5;
}

async function main() {
  const args = process.argv.slice(2);
  const ausfuehren = args.includes('--ausfuehren'), live = args.includes('--live');
  const varName = (args.find((a) => a.startsWith('--schluessel-var=')) || '').split('=')[1] || 'STRIPE_SECRET_KEY';
  const fallArg = (args.find((a) => a.startsWith('--fall=')) || '').split('=')[1] || 'beide';
  const idArg = (args.find((a) => a.startsWith('--id=')) || '').split('=')[1] || '';
  const faelle = fallArg === 'beide' ? ['jahr', 'monat'] : FAELLE[fallArg] ? [fallArg] : null;
  if (!faelle) { console.log('Unbekannter --fall=' + fallArg + ' (jahr, monat, beide).'); process.exit(3); }
  if (idArg && faelle.length !== 1) { console.log('--id=… nur mit --fall=jahr oder --fall=monat.'); process.exit(3); }
  const schluessel = process.env[varName];

  console.log('Erstjahr-Coupons aus frontend/js/erstjahr-rabatt.js ' + ER.VERSION);
  const s = sicherung({ ausfuehren, live, schluessel });
  for (const f of faelle) await einFall(f, null, idArg);
  if (!s.ok) { console.log(s.grund); process.exit(s.rc); }
  console.log('Schreibe in Stripe: ' + s.grund);
  let rc = 0;
  for (const f of faelle) { const r = await einFall(f, schluessel, idArg); if (r) rc = r; }
  process.exit(rc);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => { console.error('Fehler: ' + e.message); process.exit(1); });
}
