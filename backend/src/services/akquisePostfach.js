'use strict';
/* ═════════════════════════════════════════════════════════════════
 * services/akquisePostfach.js — v7150 · Wer bekommt die Zuordnung von Postfach-Mails zu Akquise-Fällen?
 *
 * Marcel 09.12.2026: „wenn wir einen Maklerhub haben, ganz normal mit dem privaten Postfach im Hub. Ansonsten können wir diesen
 * Akquise-Hub nutzen. Oder nur, wenn man das Akquise-Paket mit Maklerhub gekauft hat.“ Die Paketfrage ist offen (Geld und Paket
 * entscheidet Marcel). Technisch steht EINE Stelle bereit, umgeschaltet über die Umgebung AKQUISE_POSTFACH_MODUS:
 *
 *   immer     jedes Konto mit verknüpftem Hub (das Postfach kommt ohnehin nur aus dem Hub)
 *   investor  (Vorgabe seit v7170, Marcel 09.12.2026: „ja ich meine mit Akquise die Investor-Linie“) nur mit der Hub-Linie
 *             Investor (Akquise im Hub, Plan-Merkmal flow_linien bzw. Zusatz flow)
 *   merkmal   nur mit dem Plan-Merkmal akquise_postfach (für ein späteres Akquise-Paket)
 *   aus       niemand
 *
 * Betroffen: die Marke „Angefragter Fall“ im Postfach (mcpRpc.postfachAufruf) und die Zuordnung über die Zahlen in akquise_expose
 * (pipeline.exposeZuordnen). Die Kennung DP-xxxxxx ordnet immer zu: sie steht nur in Antworten auf die eigene Anfrage.
 * Bei einem Fehler (Plan nicht lesbar) gilt: nicht frei. Lieber keine Marke als eine falsche.
 * ═════════════════════════════════════════════════════════════════ */

const MODI = ['immer', 'investor', 'merkmal', 'aus'];

const _dep = {
  linien: (uid) => require('./zusatzService').flowLinienHerkunft(uid),
  plan: (uid) => require('./subscriptionService').getEffectivePlan(uid)
};
function _setze(x) { Object.assign(_dep, x || {}); }

function modus() {
  const m = String(process.env.AKQUISE_POSTFACH_MODUS || 'investor').trim().toLowerCase();
  return MODI.indexOf(m) >= 0 ? m : 'investor';
}

async function frei(userId) {
  if (!userId) return false;
  const m = modus();
  if (m === 'immer') return true;
  if (m === 'aus') return false;
  try {
    if (m === 'investor') {
      const h = await _dep.linien(userId);
      return Array.isArray(h && h.linien) && h.linien.indexOf('investor') >= 0;
    }
    const p = await _dep.plan(userId);
    return !!(p && p.plan_features && p.plan_features.akquise_postfach === true);
  } catch (e) { return false; }
}

module.exports = { MODI, modus, frei, _setze };
