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
 * Aufruf:
 *   STRIPE_SECRET_KEY=sk_test_... node tools/stripe-erstjahr-coupon-anlegen.mjs --ausfuehren
 *   STRIPE_SECRET_KEY=sk_live_... node tools/stripe-erstjahr-coupon-anlegen.mjs --ausfuehren --live   (erst nach Marcels Abnahme)
 */
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const ER = require(join(ROOT, 'frontend', 'js', 'erstjahr-rabatt.js'));
export const VORGABE_ID = 'dp_investor_erstjahr_85';
export const PREIS_LOOKUP = 'dp_plan_investor_yearly';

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

async function main() {
  const args = process.argv.slice(2);
  const ausfuehren = args.includes('--ausfuehren'), live = args.includes('--live');
  const varName = (args.find((a) => a.startsWith('--schluessel-var=')) || '').split('=')[1] || 'STRIPE_SECRET_KEY';
  const id = (args.find((a) => a.startsWith('--id=')) || '').split('=')[1] || process.env.STRIPE_COUPON_ERSTJAHR || VORGABE_ID;
  const schluessel = process.env[varName];

  const p = couponParameter(id);
  console.log('Erstjahr-Coupon aus frontend/js/erstjahr-rabatt.js ' + ER.VERSION);
  console.log('  id ' + p.id + ' · amount_off ' + p.amount_off + ' ' + p.currency + ' · duration ' + p.duration +
    ' · nur Produkt des Preises ' + PREIS_LOOKUP);
  console.log('  ' + ER.text());

  const s = sicherung({ ausfuehren, live, schluessel });
  if (!s.ok) { console.log(s.grund); process.exit(s.rc); }
  console.log('Schreibe in Stripe: ' + s.grund);

  const preise = await stripe(schluessel, 'GET', 'prices?active=true&limit=1&lookup_keys[]=' + PREIS_LOOKUP);
  const preis = preise && preise.data && preise.data[0];
  if (!preis) { console.log('ABBRUCH: kein aktiver Preis ' + PREIS_LOOKUP + '. Nichts angelegt.'); process.exit(4); }
  if (preis.unit_amount !== ER.JAHRESPREIS * 100) { console.log('ABBRUCH: ' + PREIS_LOOKUP + ' kostet ' + preis.unit_amount + ' Cent, die Quelle sagt ' + ER.JAHRESPREIS * 100 + '. Nichts angelegt.'); process.exit(4); }
  const produkt = preis.product;
  console.log('  Preis ' + preis.id + ' (' + preis.unit_amount + ' Cent/Jahr), Produkt ' + produkt);

  const da = await stripe(schluessel, 'GET', 'coupons/' + encodeURIComponent(p.id) + '?expand[]=applies_to');
  if (da) {
    if (!gleicherCoupon(da, produkt)) { console.log('ABBRUCH: Coupon ' + p.id + ' existiert mit ANDEREN Angaben. Nichts angelegt.'); process.exit(4); }
    console.log('  Coupon ' + p.id + ' schon da, gleiche Angaben, übersprungen');
  } else {
    await stripe(schluessel, 'POST', 'coupons', Object.assign({}, p, { applies_to: { products: [produkt] } }));
    console.log('  Coupon ' + p.id + ' angelegt');
  }
  const nach = await stripe(schluessel, 'GET', 'coupons/' + encodeURIComponent(p.id) + '?expand[]=applies_to');
  const ok = gleicherCoupon(nach, produkt);
  console.log('  Nachmessung ' + p.id + ': ' + (ok ? 'gleich der Quelle' : 'ABWEICHUNG'));
  process.exit(ok ? 0 : 5);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => { console.error('Fehler: ' + e.message); process.exit(1); });
}
