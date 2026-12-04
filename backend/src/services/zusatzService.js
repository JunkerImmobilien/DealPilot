'use strict';
/* ═══════════════════════════════════════════════════════════════════════
   services/zusatzService.js — v2977
   ZUSÄTZE JE KUNDE (zuerst: die Schnittstelle der Rechenkerne)

   Marcel, 27.10.2026: die Schnittstelle für RND und Verkehrswert soll später
   „für sachverständige oder makler ein extra paket“ werden, buchbar „nur Pro
   und Partner“. Der Preis steht noch nicht fest — deshalb schaltet heute das
   Admin-Portal frei, und ein späteres Stripe-Paket setzt dieselbe Zeile.

   > Eine Freigabe, eine Stelle: routes/rechenkerne.js fragt NUR hier.
   ═══════════════════════════════════════════════════════════════════════ */
const { query } = require('../db/pool');
const subscriptionService = require('./subscriptionService');

const RECHENKERNE = 'rechenkerne_api';
const PARTNER = 'entwicklungspartner';   /* v3097 · Umsetzungswünsche (routes/wuensche.js) */
/* v3289 · DealPilot Flow (Makler-Hub): Linien je Konto. Marcel 11.11.2026: Flow Investor wird ein
   eigenes Produkt, Preis offen - freigeschaltet wird per Plan-Merkmal `flow_linien` ODER hier je Konto. */
const FLOW = 'flow';
const FLOW_LINIEN = ['makler', 'privat', 'investor'];
/* v3540 · Restnutzungsdauer beim unabhaengigen Gutachterpartner anfragen (routes/gutachterpartner.js).
   Marcel 16.11.2026: Preis und Freigabe offen - bis dahin nur Admin oder dieser Zusatz je Konto. */
const GUTACHTER = 'gutachterpartner';
/* v3600 · Freigabeliste der Vorschau-Funktionen (services/vorschau.js, Admin › Vorschau) */
const VORSCHAU = 'vorschau';
const BEKANNT = [RECHENKERNE, PARTNER, FLOW, GUTACHTER, VORSCHAU];
const KERN_SPALTE = { rnd: 'kontingent_rnd', verkehrswert: 'kontingent_vw' };

async function holen(userId, zusatz) {
  /* v3289: SELECT * - die Spalte `linien` (Migration 098) gibt es nur am Zusatz 'flow' */
  const r = await query('SELECT * FROM user_zusaetze WHERE user_id=$1 AND zusatz=$2', [userId, zusatz]);
  return r.rows[0] || null;
}

/* v3289 · Nur die bekannten Linien, jede einmal, in fester Reihenfolge. */
function linienSaeubern(roh) {
  let l = roh;
  if (typeof l === 'string') { try { l = JSON.parse(l); } catch (e) { l = l.split(','); } }
  if (!Array.isArray(l)) return [];
  const s = new Set(l.map((x) => String(x || '').trim().toLowerCase()));
  return FLOW_LINIEN.filter((x) => s.has(x));
}

/** v3289 · Welche Flow-Linien hat dieses Konto? Vereinigung aus
 *    Plan-Merkmal `makler_hub: true`  -> makler   (Migration 097, bleibt gültig)
 *    Plan-Merkmal `flow_linien`       -> die Liste (Migration 098 setzt es bei keinem Plan)
 *    Zusatz 'flow' (aktiv)            -> seine `linien` (Admin-Schalter je Konto)
 *  Eine Stelle: maklerHubService, middleware/flow.js und der Admin fragen nur hier.
 *  `plan` darf mitkommen, wenn der Aufrufer ihn schon hat (spart eine Abfrage). */
async function flowLinien(userId, plan) {
  const det = await flowLinienHerkunft(userId, plan);
  return det.linien;
}
async function flowLinienHerkunft(userId, plan) {
  if (!userId) return { linien: [], plan: [], zusatz: [] };
  const p = plan || await subscriptionService.getEffectivePlan(userId);
  const f = (p && p.plan_features) || {};
  const ausPlan = linienSaeubern(f.flow_linien);
  if (f.makler_hub === true && ausPlan.indexOf('makler') < 0) ausPlan.push('makler');
  let ausZusatz = [];
  try {
    const z = await holen(userId, FLOW);
    if (z && z.aktiv) ausZusatz = linienSaeubern(z.linien);
  } catch (e) { ausZusatz = []; }   /* ohne Migration 098: nur der Plan */
  const alle = new Set(ausPlan.concat(ausZusatz));
  /* v6180 · Paket = Plan ∪ Zusatz (das, was DealPilot freigibt). Der Kunde kann daraus Linien ABWÄHLEN (hub_linien_setzen im
     Connector, user_settings 'flow_linien_abwahl'), nie eine dazunehmen: wirksam = Paket ohne Abwahl. */
  const paket = FLOW_LINIEN.filter((x) => alle.has(x));
  let abgewaehlt = [];
  try { abgewaehlt = (await abwahlLesen(userId)).abgewaehlt.filter((x) => paket.indexOf(x) >= 0); } catch (e) { abgewaehlt = []; }
  return { linien: paket.filter((x) => abgewaehlt.indexOf(x) < 0), paket: paket, abgewaehlt: abgewaehlt,
    plan: linienSaeubern(ausPlan), zusatz: ausZusatz, plan_id: (p && p.plan_id) || null, testphase: !!(p && p.trial) };
}

/* ── v6180 · Abwahl durch den Kunden ─────────────────────────────────────────
   Gespeichert in user_settings (Schlüssel flow_linien_abwahl), damit keine Migration nötig ist. Die Abwahl kann eine Linie nur
   WEGNEHMEN: wer den Schlüssel selbst über PUT /user-settings beschreibt, bekommt höchstens weniger Linien, nie mehr als das Paket. */
const ABWAHL = 'flow_linien_abwahl';
async function abwahlLesen(userId) {
  const r = await query('SELECT wert FROM user_settings WHERE user_id=$1 AND schluessel=$2', [userId, ABWAHL]);
  let w = r && r.rows && r.rows[0] ? r.rows[0].wert : null;
  if (typeof w === 'string') { try { w = JSON.parse(w); } catch (e) { w = null; } }
  return { abgewaehlt: linienSaeubern(w && w.abgewaehlt), am: (w && w.am) || null, quelle: (w && w.quelle) || null };
}
async function abwahlSchreiben(userId, abgewaehlt, quelle) {
  const w = { abgewaehlt: linienSaeubern(abgewaehlt), am: new Date().toISOString(), quelle: String(quelle || 'kunde').slice(0, 40) };
  await query("INSERT INTO user_settings (user_id, schluessel, wert, updated_at) VALUES ($1, $2, $3::jsonb, NOW()) "
    + 'ON CONFLICT (user_id, schluessel) DO UPDATE SET wert = $3::jsonb, updated_at = NOW()', [userId, ABWAHL, JSON.stringify(w)]);
  return w;
}
/** Prüft einen Wunsch des Kunden gegen sein Paket. → { ok, linien, abgewaehlt, nicht_im_paket, unbekannt, grund } (schreibt nie) */
function linienWunschPruefen(paket, wunschRoh) {
  const roh = Array.isArray(wunschRoh) ? wunschRoh.map((x) => String(x || '').trim().toLowerCase()) : [];
  const unbekannt = roh.filter((x) => FLOW_LINIEN.indexOf(x) < 0);
  const wunsch = linienSaeubern(roh);
  const p = linienSaeubern(paket);
  const nichtImPaket = wunsch.filter((x) => p.indexOf(x) < 0);
  if (unbekannt.length) return { ok: false, grund: 'unbekannt', unbekannt: unbekannt, linien: wunsch };
  if (nichtImPaket.length) return { ok: false, grund: 'nicht_im_paket', nicht_im_paket: nichtImPaket, linien: wunsch };
  if (!wunsch.length) return { ok: false, grund: 'leer', linien: [] };
  return { ok: true, linien: wunsch, abgewaehlt: p.filter((x) => wunsch.indexOf(x) < 0) };
}
/** Admin hat Linien ausdrücklich gesetzt: diese Linien aus der Abwahl des Kunden nehmen (sonst wirkt die Freischaltung nicht). */
async function abwahlAufheben(userId, linien) {
  const a = await abwahlLesen(userId);
  const l = linienSaeubern(linien);
  const rest = a.abgewaehlt.filter((x) => l.indexOf(x) < 0);
  if (rest.length === a.abgewaehlt.length) return { geaendert: false, abgewaehlt: a.abgewaehlt };
  await abwahlSchreiben(userId, rest, 'admin');
  return { geaendert: true, abgewaehlt: rest, aufgehoben: a.abgewaehlt.filter((x) => l.indexOf(x) >= 0) };
}

/* Aufrufe im laufenden Kalendermonat (Europe/Berlin), je Kern. */
async function monatsZaehlung(userId) {
  const r = await query(
    "SELECT kern, COUNT(*)::int AS n, COUNT(*) FILTER (WHERE ok)::int AS n_ok "
    + "FROM rechenkerne_aufrufe WHERE user_id=$1 "
    + "AND created_at >= date_trunc('month', NOW() AT TIME ZONE 'Europe/Berlin') AT TIME ZONE 'Europe/Berlin' "
    + "GROUP BY kern", [userId]);
  const z = { rnd: { n: 0, n_ok: 0 }, verkehrswert: { n: 0, n_ok: 0 } };
  r.rows.forEach(function (x) { z[x.kern] = { n: x.n, n_ok: x.n_ok }; });
  return z;
}

/* Darf dieser Kunde den Kern rechnen? Reihenfolge: Plan, Testphase, Zusatz, Kontingent.
   Gezählt wird nur, was erfolgreich gerechnet hat (n_ok) — ein Fehler des Dienstes
   darf das Kontingent des Kunden nicht aufbrauchen. */
async function darfRechnen(user, kern) {
  if (!user || !user.id) return { ok: false, status: 401, grund: 'nicht_angemeldet' };
  const plan = await subscriptionService.getEffectivePlan(user.id);
  if (!plan || !plan.plan_features || !plan.plan_features.api_access) {
    return { ok: false, status: 403, grund: 'plan_ohne_schnittstelle',
      text: 'Die Schnittstelle gibt es für die Pläne Pro und Partner.', plan_id: (plan && plan.plan_id) || null };
  }
  if (plan.trial === true) {
    return { ok: false, status: 403, grund: 'testphase',
      text: 'Die Schnittstelle ist in der Testphase nicht enthalten.', plan_id: plan.plan_id };
  }
  const z = await holen(user.id, RECHENKERNE);
  if (!z || !z.aktiv) {
    return { ok: false, status: 403, grund: 'zusatz_nicht_freigeschaltet',
      text: 'Die Schnittstelle der Rechenkerne ist ein Zusatz und für dieses Konto nicht freigeschaltet. '
          + 'Bitte an DealPilot wenden.', plan_id: plan.plan_id };
  }
  const grenze = z[KERN_SPALTE[kern]];
  if (grenze != null) {
    const zaehl = await monatsZaehlung(user.id);
    const genutzt = (zaehl[kern] && zaehl[kern].n_ok) || 0;
    if (genutzt >= grenze) {
      return { ok: false, status: 429, grund: 'kontingent_erschoepft',
        text: 'Das Monatskontingent für ' + (kern === 'rnd' ? 'die Restnutzungsdauer' : 'den Verkehrswert')
            + ' ist aufgebraucht (' + genutzt + ' von ' + grenze + ').',
        kontingent: grenze, genutzt: genutzt };
    }
    return { ok: true, kontingent: grenze, genutzt: genutzt };
  }
  return { ok: true, kontingent: null };
}

async function aufrufZaehlen(e) {
  await query(
    'INSERT INTO rechenkerne_aufrufe (user_id, api_key_id, kern, ok, http_status, ms, external_ref) '
    + 'VALUES ($1,$2,$3,$4,$5,$6,$7)',
    [e.userId, e.apiKeyId || null, e.kern, !!e.ok, e.status || null, e.ms || null,
     e.externalRef ? String(e.externalRef).slice(0, 120) : null]);
}

/* Admin: setzen (anlegen oder ändern). Leere Kontingente heißen „ohne Grenze“. */
async function setzen(userId, zusatz, werte, von) {
  if (BEKANNT.indexOf(zusatz) < 0) throw new Error('unbekannter Zusatz: ' + zusatz);
  const kg = function (v) {
    if (v === null || v === undefined || v === '') return null;
    const n = parseInt(v, 10);
    if (!isFinite(n) || n < 0) throw new Error('Kontingent muss eine ganze Zahl ab 0 sein');
    return n;
  };
  /* v3289 · Der Zusatz 'flow' traegt seine Linien (Migration 098). Alle anderen schreiben die Spalte
     nicht an - so laeuft setzen() fuer sie auch ohne die Migration wie bisher. */
  if (zusatz === FLOW) {
    const linien = linienSaeubern(werte.linien);
    if (werte.aktiv !== false && !linien.length) throw new Error('Mindestens eine Linie wählen (makler, privat, investor).');
    const rf = await query(
      'INSERT INTO user_zusaetze (user_id, zusatz, aktiv, linien, notiz, geaendert_von) '
      + 'VALUES ($1,$2,$3,$4::jsonb,$5,$6) '
      + 'ON CONFLICT (user_id, zusatz) DO UPDATE SET aktiv=EXCLUDED.aktiv, linien=EXCLUDED.linien, '
      + 'notiz=EXCLUDED.notiz, geaendert_von=EXCLUDED.geaendert_von, updated_at=NOW() '
      + 'RETURNING *',
      [userId, zusatz, werte.aktiv !== false, JSON.stringify(linien),
       werte.notiz ? String(werte.notiz).slice(0, 500) : null, von || null]);
    return rf.rows[0];
  }
  const r = await query(
    'INSERT INTO user_zusaetze (user_id, zusatz, aktiv, kontingent_rnd, kontingent_vw, notiz, geaendert_von) '
    + 'VALUES ($1,$2,$3,$4,$5,$6,$7) '
    + 'ON CONFLICT (user_id, zusatz) DO UPDATE SET aktiv=EXCLUDED.aktiv, kontingent_rnd=EXCLUDED.kontingent_rnd, '
    + 'kontingent_vw=EXCLUDED.kontingent_vw, notiz=EXCLUDED.notiz, geaendert_von=EXCLUDED.geaendert_von, updated_at=NOW() '
    + 'RETURNING *',
    [userId, zusatz, werte.aktiv !== false, kg(werte.kontingent_rnd), kg(werte.kontingent_vw),
     werte.notiz ? String(werte.notiz).slice(0, 500) : null, von || null]);
  return r.rows[0];
}

module.exports = { RECHENKERNE, PARTNER, FLOW, GUTACHTER, VORSCHAU, FLOW_LINIEN, BEKANNT, holen, monatsZaehlung, darfRechnen, aufrufZaehlen, setzen,
  flowLinien, flowLinienHerkunft, linienSaeubern,   /* v3289 */
  ABWAHL, abwahlLesen, abwahlSchreiben, linienWunschPruefen, abwahlAufheben };   /* v6180 */
