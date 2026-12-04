'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcp/linien.js — v6180 · Linien des Hubs (DealPilot Flow) im Connector lesen und abwählen
 *
 * Der Makler-Hub (ab 0.44.0) übernimmt die Linien aus dem DealPilot-Paket (GET /hub/konto → paket.flow_linien, Werte makler,
 * privat, investor). Ohne investor sperrt der Hub die Akquise und nimmt keine ImmoMetrica-Ereignisse mehr an.
 *
 *   hub_linien         (lesen)      aktive Linien, was jede bedeutet, woher sie kommt (Plan, Zusatz), was abgewählt ist.
 *   hub_linien_setzen  (schreiben)  {linien[]} mit Einmal-Token. Die Rückfrage nennt die Folgen jeder weggenommenen Linie.
 *
 * Rechtegrenze: das PAKET (Plan-Merkmal flow_linien/makler_hub ∪ Zusatz 'flow', zusatzService.flowLinienHerkunft) gibt
 * DealPilot frei, nie der Kunde. Der Kunde kann daraus nur ABWÄHLEN und Abgewähltes wieder dazunehmen. Eine Linie außerhalb
 * des Pakets wird abgewiesen (Freischaltung über das Paket bzw. den Admin, POST /admin/users/:id/zusaetze/flow mit Audit).
 * Gespeichert wird nur die Abwahl (user_settings 'flow_linien_abwahl'), immer am eigenen Konto (ctx.userId).
 *
 * Nach dem Speichern: Zwischenspeicher der Hub-Werkzeugliste für das Konto leeren (mcpHub.vergessen) und den Abgleich
 * anstoßen (maklerHubService.linienGeaendert: Bereich des vorhandenen Hub-Schlüssels sofort, Webhook paket.geaendert,
 * daraufhin liest der Hub GET /hub/konto). Ohne Verbindung greift die Auswahl bei der nächsten Anmeldung des Hubs.
 *
 * Die Namen tragen die Vorsilbe hub_, sind aber EIGENE Werkzeuge: mcpHub.istHub nimmt sie aus (EIGENE_MIT_VORSILBE),
 * und gleichnamige Werkzeuge des Hubs fallen aus dessen Liste.
 * ═══════════════════════════════════════════════════════════════════════════ */

const STANDARD = {
  get zusatz() { return require('../zusatzService'); },
  get hubDienst() { return require('../maklerHubService'); },
  get mcpHub() { return require('../mcpHub'); }
};
let _deps = null;
function deps() { return _deps || STANDARD; }
function _setzeDeps(d) {
  if (!d) { _deps = null; return; }
  const o = Object.create(STANDARD);
  Object.keys(d).forEach((k) => Object.defineProperty(o, k, { value: d[k], enumerable: true }));
  _deps = o;
}

const REIHE = ['makler', 'privat', 'investor'];
/* Bedeutung und Folgen aus dem Code abgeleitet: middleware/flow.js (requireFlowLinie), middleware/auth.js (flow-Schlüssel),
   maklerHubService.apiKeyScope; was der Hub daraus macht, steht im Vertrag (Hub 0.44.0). */
const LINIE = {
  makler: { name: 'Makler',
    bedeutung: 'Makler-Funktionen des Hubs. Der Hub-Schlüssel bekommt den vollen Zugriff auf deine Objekte (Lesen und Schreiben wie in der App).',
    ohne: 'Ohne Makler verliert der Hub die Makler-Funktionen und den vollen Zugriff auf deine Objekte.' },
  privat: { name: 'Privat',
    bedeutung: 'Linie Privat des Hubs (DealPilot Flow für private Nutzer). Der Hub darf die Flow-Wege von DealPilot nutzen: Objekte lesen, anlegen, ändern, Dateien ablegen.',
    ohne: 'Ohne Privat entfallen die Funktionen der Linie Privat im Hub.' },
  investor: { name: 'Investor',
    bedeutung: 'DealPilot Flow Investor: Akquise im Hub (Exposés, Akquise-Pipeline), ImmoMetrica-Meldungen an den Hub, Objekt berechnen, Offerte, Flow-Agent, Kostenfreigaben und Investor-Profil.',
    ohne: 'Ohne Investor stoppt die Akquise im Hub, ImmoMetrica-Meldungen kommen nicht mehr an. DealPilot nimmt vom Hub dann auch keine Objektberechnung, keine Offerte und keine Anfragen an den Flow-Agenten mehr an.' }
};
const NICHT_IM_PAKET = 'Freischalten kann nur DealPilot: über dein Paket bzw. den Zusatz DealPilot Flow (bitte an DealPilot wenden). '
  + 'Hier kannst du Linien deines Pakets nur abwählen und abgewählte wieder dazunehmen.';

function _namen(l) { return (l || []).map((x) => (LINIE[x] ? LINIE[x].name : x)); }
function _liste(l) {
  const n = _namen(l);
  if (!n.length) return 'keine';
  return n.length === 1 ? n[0] : n.slice(0, -1).join(', ') + ' und ' + n[n.length - 1];
}

async function _stand(userId) {
  const h = await deps().zusatz.flowLinienHerkunft(userId);
  let verbindung = null;
  try { verbindung = await deps().hubDienst.verbunden(userId); } catch (e) { verbindung = null; }
  return { h: h, verbindung: verbindung };
}

function _zeile(x, h) {
  const imPlan = (h.plan || []).indexOf(x) >= 0, imZusatz = (h.zusatz || []).indexOf(x) >= 0;
  const imPaket = (h.paket || []).indexOf(x) >= 0;
  return { linie: x, name: LINIE[x].name, aktiv: (h.linien || []).indexOf(x) >= 0, im_paket: imPaket,
    abgewaehlt: (h.abgewaehlt || []).indexOf(x) >= 0,
    herkunft: imPlan && imZusatz ? 'plan_und_zusatz' : (imPlan ? 'plan' : (imZusatz ? 'zusatz' : null)),
    bedeutung: LINIE[x].bedeutung, ohne: LINIE[x].ohne };
}

async function hub_linien(ctx) {
  const s = await _stand(ctx.userId);
  const h = s.h;
  const zeilen = REIHE.map((x) => _zeile(x, h));
  const aktiv = h.linien || [];
  return { ok: true, aktiv: aktiv, paket: h.paket || [], abgewaehlt: h.abgewaehlt || [], linien: zeilen,
    plan_id: h.plan_id || null, testphase: !!h.testphase,
    hub: { verbunden: !!s.verbindung, letzter_kontakt: s.verbindung && s.verbindung.last_used_at ? new Date(s.verbindung.last_used_at).toISOString() : null },
    hinweis: (aktiv.length ? 'Aktiv: ' + _liste(aktiv) + '.' : 'Keine Linie aktiv.')
      + ((h.abgewaehlt || []).length ? ' Abgewählt (im Paket, wieder wählbar): ' + _liste(h.abgewaehlt) + '.' : '')
      + (REIHE.some((x) => (h.paket || []).indexOf(x) < 0) ? ' Nicht im Paket: ' + _liste(REIHE.filter((x) => (h.paket || []).indexOf(x) < 0)) + '. ' + NICHT_IM_PAKET.split(':')[0] + '.' : '')
      + (aktiv.indexOf('investor') < 0 ? ' Ohne Investor ist die Akquise im Hub gesperrt.' : '')
      + (s.verbindung ? '' : ' Dein Konto ist gerade mit keinem Hub verbunden.') + ' Ändern: hub_linien_setzen.' };
}

async function hub_linien_setzen(ctx, a) {
  a = a || {};
  const s = await _stand(ctx.userId);
  const h = s.h;
  const p = deps().zusatz.linienWunschPruefen(h.paket || [], a.linien);
  if (!p.ok) {
    let hinweis;
    if (p.grund === 'nicht_im_paket') hinweis = _liste(p.nicht_im_paket) + (p.nicht_im_paket.length === 1 ? ' ist' : ' sind') + ' nicht in deinem Paket. ' + NICHT_IM_PAKET;
    else if (p.grund === 'leer') hinweis = 'Mindestens eine Linie muss bleiben. Den Hub ganz trennen geht über integration_trennen.';
    else hinweis = 'Unbekannte Linie: ' + (p.unbekannt || []).join(', ') + '. Erlaubt: makler, privat, investor.';
    return { ok: false, bestaetigbar: false, nicht_ausgefuehrt: true, grund: p.grund, nicht_im_paket: p.nicht_im_paket, paket: h.paket || [], aktiv: h.linien || [], hinweis: hinweis };
  }
  const alt = h.linien || [];
  const neu = p.linien;
  const weg = alt.filter((x) => neu.indexOf(x) < 0);
  const dazu = neu.filter((x) => alt.indexOf(x) < 0);
  if (!weg.length && !dazu.length) {
    return { ok: true, nur_lesen: true, unveraendert: true, aktiv: alt, paket: h.paket || [], hinweis: 'Die Linien stehen schon so: ' + _liste(alt) + '. Nichts geändert.' };
  }
  const folgen = weg.map((x) => LINIE[x].ohne).concat(dazu.map((x) => 'Mit ' + LINIE[x].name + ' wieder an: ' + LINIE[x].bedeutung));
  if (!neu.some((x) => x === 'privat' || x === 'investor') && alt.some((x) => x === 'privat' || x === 'investor')) {
    folgen.push('Ohne Privat und Investor darf der Hub keine Flow-Wege von DealPilot mehr nutzen.');
  }
  const ohneHub = !s.verbindung;
  if (a.bestaetigt !== true) {
    return { ok: false, nicht_ausgefuehrt: true, vorschau: true, alt: alt, neu: neu, abwaehlen: weg, wieder_dazu: dazu, folgen: folgen,
      bleibt_im_paket: h.paket || [], hub: { verbunden: !ohneHub },
      bestaetigungsfrage: 'Soll ich die Linien des Hubs von ' + _liste(alt) + ' auf ' + _liste(neu) + ' ändern? ' + folgen.join(' ')
        + (weg.length ? ' Wieder dazunehmen geht jederzeit, solange dein Paket die Linie enthält.' : '')
        + (ohneHub ? ' Dein Konto ist gerade mit keinem Hub verbunden, die Auswahl gilt bei der nächsten Anmeldung.' : '') };
  }
  await deps().zusatz.abwahlSchreiben(ctx.userId, p.abgewaehlt, 'mcp');
  try { deps().mcpHub.vergessen(ctx.userId); } catch (e) { /* Liste altert nach 5 Minuten von selbst */ }
  let abgleich = null;
  try { abgleich = await deps().hubDienst.linienGeaendert(ctx.userId, neu, null); } catch (e) { abgleich = null; }
  const nachher = await deps().zusatz.flowLinienHerkunft(ctx.userId);
  return { ok: true, aktiv: nachher.linien, abgewaehlt: nachher.abgewaehlt || [], paket: nachher.paket || [], folgen: folgen,
    hub_abgleich: abgleich ? { verbunden: abgleich.verbunden, bereich_schluessel: abgleich.bereich, gemeldet: abgleich.gemeldet } : null,
    hinweis: 'Gespeichert. Aktive Linien: ' + _liste(nachher.linien) + '. '
      + (abgleich && abgleich.verbunden
        ? (abgleich.gemeldet ? 'Der Hub ist benachrichtigt und liest die Linien neu.' : 'Der Hub übernimmt die Linien bei seinem nächsten Abgleich (täglich und bei jeder Anmeldung).')
          + ' DealPilot wendet sie ab sofort an.'
        : 'Gerade ist kein Hub verbunden, die Auswahl gilt bei der nächsten Anmeldung.') };
}

const ENUM = { type: 'string', enum: REIHE };
const WERKZEUGE = [
  { name: 'hub_linien', stufe: 'lesen', fn: hub_linien, titel: 'Hub: Linien lesen',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    beschreibung: 'Liest die Linien des Hubs (DealPilot Flow) für dieses Konto: makler, privat, investor, je mit aktiv, im Paket, abgewählt, Herkunft '
      + '(Plan oder Zusatz) und was die Linie bedeutet bzw. was ohne sie wegfällt. Dazu, ob ein Hub verbunden ist. Ohne investor ist die Akquise im Hub '
      + 'gesperrt und ImmoMetrica-Meldungen kommen nicht an. Wann nehmen: „welche Linien habe ich?“, „warum geht die Akquise im Hub nicht?“, vor hub_linien_setzen. '
      + 'Wann nicht: Verbindung und Integrationen allgemein (integrationen_status), Pakete und Preise (pakete_und_preise).',
    parameter: { type: 'object', additionalProperties: false, properties: {} } },
  { name: 'hub_linien_setzen', stufe: 'schreiben', fn: hub_linien_setzen, titel: 'Hub: Linien wählen',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    beschreibung: 'Setzt, welche Linien des Pakets der Hub nutzt: linien ist die vollständige neue Liste (makler, privat, investor). Nur innerhalb des Pakets: '
      + 'Linien abwählen und abgewählte wieder dazunehmen. Eine Linie, die das Paket nicht enthält, schaltet nur DealPilot frei. Erster Aufruf nur Rückfrage '
      + 'mit alt, neu und den Folgen (z. B. ohne investor stoppt die Akquise im Hub), gespeichert erst mit naechster_aufruf nach dem Ja. Danach wird der Hub '
      + 'benachrichtigt bzw. übernimmt es beim nächsten Abgleich. Wann nehmen: „schalte die Investor-Linie ab“, „nur noch Privat und Investor“. Wann nicht: '
      + 'Hub trennen (integration_trennen), Paket buchen (pakete_und_preise).',
    parameter: { type: 'object', additionalProperties: false, required: ['linien'], properties: {
      linien: { type: 'array', items: ENUM, minItems: 1, maxItems: 3, description: 'vollständige Liste der Linien, die aktiv sein sollen, z. B. ["privat","investor"]' } } } }
];

function registrieren(eigene) {
  WERKZEUGE.forEach((w) => { if (!eigene.some((x) => x.name === w.name)) eigene.push(w); });
  require('./bestaetigung').VORSCHAU.hub_linien_setzen = 'fn';
}

module.exports = { WERKZEUGE, registrieren, hub_linien, hub_linien_setzen, LINIE, NAMEN: WERKZEUGE.map((w) => w.name), _setzeDeps };
