/* erstjahr-rabatt.js · landing-preise-2 — DIE EINE QUELLE des Rabatts im ersten Jahr (Marcel 10.12.2026)
 *
 * Marcel 10.12.2026: „die paket demo kannst du einbauen mit dem rabatt für das jahr unter den paketen“.
 * Regel: NUR Paket Investor, NUR jährliche Zahlung, NUR Neukunden (noch nie ein Abo über Stripe).
 *   Erstes Jahr 299 € statt 384 € (Nachlass 85 €, entspricht 24,92 € im Monat), ab dem zweiten Jahr 384 €.
 *   Monatlich gibt es keinen Rabatt. Keine Frist (keine erfunden).
 *
 * Umsetzung in Stripe: Coupon amount_off 8500 EUR, duration once (gilt für die erste Rechnung des Jahresabos,
 * danach verlängert das Abo zum normalen Jahrespreis). Die Coupon-ID kommt im Backend aus der Umgebung
 * (STRIPE_COUPON_ERSTJAHR, Vorgabe in backend/src/config.js), angelegt von tools/stripe-erstjahr-coupon-anlegen.mjs.
 *
 * Wer liest diese Datei:
 *   frontend/index.html                   Preisfenster (pricing-modal.js) und Einstellungen › Plan (settings.js)
 *   frontend/landing/preise-seite.js      preise.html und Startseite (lädt sie vom App-Host, Rückfalltext im HTML)
 *   tools/stripe-erstjahr-coupon-anlegen.mjs  Betrag des Coupons
 *   tools/erstjahr-rabatt-pruefen.mjs     Quelle gegen config.js PRICING, Backend-Regel, Landing-Rückfall, Gegenproben
 * Das Backend (services/erstjahrRabatt.js) führt Paket und Intervall als eigene Konstanten (frontend/ liegt nicht im
 * Image), der Prüfer hält beide gleich. Kein Rechenkern, liest keine Einstellungen.
 * Preis ändern = hier ändern, neue VERSION, neuer Coupon (neue ID), Prüfer laufen lassen.
 */
(function (root, fabrik) {
  var api = fabrik();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.DpErstjahr = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  var VERSION = 'landing-preise-2';
  var PLAN = 'investor';
  var INTERVALL = 'yearly';
  var JAHRESPREIS = 384;      /* = config.js PRICING.investor.price_yearly_eur, der Prüfer hält es fest */
  var ERSTES_JAHR = 299;

  function eur(n) {
    var r = Math.round(Number(n) * 100) / 100;
    var s = (r % 1 ? r.toFixed(2) : String(r)).replace('.', ',');
    return s.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  /** Gilt der Rabatt für dieses Paket und Intervall? (Neukunde prüft das Backend) */
  function gilt(plan, intervall) {
    return plan === PLAN && (intervall === INTERVALL || intervall === 'j' || intervall === 'year');
  }

  return {
    VERSION: VERSION,
    PLAN: PLAN,
    INTERVALL: INTERVALL,
    JAHRESPREIS: JAHRESPREIS,
    ERSTES_JAHR: ERSTES_JAHR,
    NACHLASS: JAHRESPREIS - ERSTES_JAHR,                       /* 85 € */
    NACHLASS_CENT: Math.round((JAHRESPREIS - ERSTES_JAHR) * 100), /* 8500, Betrag des Stripe-Coupons */
    MONAT_ERSTES_JAHR: Math.round(ERSTES_JAHR / 12 * 100) / 100,  /* 24,92 € */
    gilt: gilt,
    eur: eur,
    /** Der eine Satz unter den Karten bzw. auf der Investor-Karte bei „jährlich“. */
    text: function () {
      return 'Im ersten Jahr ' + eur(ERSTES_JAHR) + ' € statt ' + eur(JAHRESPREIS) + ' € · danach ' + eur(JAHRESPREIS) + ' € im Jahr';
    },
    /** Kurzform für die Karte: „entspricht 24,92 € im Monat im ersten Jahr“ */
    monatText: function () {
      return 'entspricht ' + eur(Math.round(ERSTES_JAHR / 12 * 100) / 100) + ' € im Monat im ersten Jahr';
    }
  };
});
