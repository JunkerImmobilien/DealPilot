'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcp/fragenAuswahl.js — v7600 · Werkzeug fragen_auswahl: die fertigen Fragen als Auswahl direkt im Assistenten
 *
 * Marcel 12.12.2026: „die fragen an MCP aber als auswahlliste nicht karten das wird zu voll. am besten machen wir es so das wir
 * ein promt haben der dann diese fragen zeigt mit auswahl direkt in claude oder chatgpt dann muss man das nicht auflisten.“
 *
 *   · Im Start der App steht EIN Starttext („Zeig mir, was ich mit DealPilot fragen kann.“). Im Assistenten ruft er dieses Werkzeug.
 *   · Claude: Ansicht ui://dealpilot/start-… (ui/start.html, Art 'fragen') mit einer Auswahlliste. Ein Knopf schickt die Frage als
 *     Bitte in den Chat (ui/message), wie alle Ansichten (Server-Regel 15).
 *   · Ohne Ansicht (ChatGPT, Text): nummerierte Liste mit „Antworte mit der Nummer.“ Den Wortlaut je Frage liest das Modell aus
 *     dem JSON (fragen[].text).
 *
 * EINE QUELLE: frontend/js/prompt-fragen.js (window.DpPromptFragen, dieselben Karten im Start der App). Das Backend-Image kennt
 * frontend/ nicht, deshalb liest es die Daten aus generated/frontend-konstanten.json daten.prompt_fragen (tools/frontend-konstanten.mjs).
 * fuellen() unten ist die Füllfunktion der Quelle, tools/prompt-auswahl-pruefen.mjs vergleicht App und Connector in allen Varianten.
 *
 * Zielrendite wie im Start der App (prompt-auswahl.js, v7590 Entscheidung 3): Standardklasse des Lageprofils (lage_profil.standard),
 * deren Ziel wie lage-profil.js (fehlende Klasse = Vorgabe 3,5 / 5 / 7, objektRechnung.zielBmrWieApp), sonst Rückfall 6 Prozent.
 * Jahresabgleich: der Assistent fragt nach dem Jahr (Vorschlag Vorjahr, die letzten fünf Jahre), das sagt die Zeile selbst.
 * Mit object_id kommt die Objekt-Frage („Dieses Objekt prüfen“) mit Anschrift und Objektnummer an die erste Stelle.
 * Liest nur, speichert nichts, kostet nichts. Kundentexte ohne Gedankenstrich und Semikolon.
 * ═══════════════════════════════════════════════════════════════════════════ */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const STANDARD = {
  query: (...a) => require('../../db/pool').query(...a),
  profil: (uid) => require('../flowProfil').lesen(uid),
  lageVorgabe: () => { try { return require('../rechenkerne').qcKerne().lageVorgabe; } catch (e) { return null; } },
  daten: () => (require('../../generated/frontend-konstanten.json').daten || {}).prompt_fragen || null,
  jetzt: () => new Date()
};
let _deps = null;
function deps() { return _deps || STANDARD; }
function _setzeDeps(d) {
  if (!d) { _deps = null; return; }
  const o = Object.create(STANDARD);
  Object.keys(d).forEach((k) => Object.defineProperty(o, k, { value: d[k], enumerable: true }));
  _deps = o;
}

/* ── Füllen: dieselbe Rechnung wie DpPromptFragen.fuellen (frontend/js/prompt-fragen.js) ── */
function zahl(n) { return String(Math.round(Number(n) * 100) / 100).replace('.', ','); }
function jahre(D, heute) {
  const v = (heute instanceof Date ? heute : new Date()).getFullYear() - 1, l = [];
  for (let i = 0; i < D.jahre; i++) l.push(v - i);
  return l;
}
function wer(D, o) {
  o = o || {};
  const a = String(o.adresse || '').trim(), n = String(o.nr || '').trim();
  const t = a && n ? D.wer.adresse_nr : a ? D.wer.adresse : n ? D.wer.nr : D.wer.leer;
  return t.replace('{adresse}', a).replace('{nr}', n);
}
function jahrZeile(D, c) {
  const l = jahre(D, c.heute), j = Number(c.jahr);
  if (l.indexOf(j) >= 0) return D.jahrzeile.fest.replace('{jahr}', String(j));
  return D.jahrzeile.offen.replace(/\{vorjahr\}/g, String(l[0])).replace('{von}', String(l[l.length - 1]));
}
/** f aus D.fragen oder D.objekt, c = { ziel, objekt: { adresse, nr }, jahr, heute } */
function fuellen(D, f, c) {
  c = c || {};
  const ziel = c.ziel != null && isFinite(Number(c.ziel)) && Number(c.ziel) > 0 ? Number(c.ziel) : D.ziel_rueckfall;
  const raus = [];
  ((f && f.zeilen) || []).forEach((z) => {
    if (z === '{aufteilung}') { if (D.aufteilung) raus.push(D.aufteilung); return; }
    if (z === '{jahrzeile}') { raus.push(jahrZeile(D, c)); return; }
    raus.push(z.replace('{ziel}', zahl(ziel)).replace('{wer}', wer(D, c.objekt)));
  });
  return raus.join('\n');
}

/* ── Zielrendite aus den Einstellungen ── */
async function zielrendite(uid) {
  const D = deps().daten();
  const rueck = { pct: D ? D.ziel_rueckfall : 6, quelle: 'rueckfall', klasse: null };
  try {
    const p = await deps().profil(uid);
    const lage = p && p.lage;
    const std = lage && lage.standard ? String(lage.standard).toUpperCase().charAt(0) : '';
    if (['A', 'B', 'C'].indexOf(std) < 0) return rueck;
    const zr = require('../objektRechnung').zielBmrWieApp(lage, std, deps().lageVorgabe());
    return zr && zr.pct != null && zr.pct > 0 ? { pct: zr.pct, quelle: zr.quelle, klasse: std } : rueck;
  } catch (e) { return rueck; }
}

async function _objekt(uid, id) {
  if (!UUID.test(String(id || ''))) return null;
  const r = await deps().query('SELECT id, name, seq_no, data FROM objects WHERE id = $1 AND user_id = $2', [id, uid]);
  if (!r || !r.rowCount) return null;
  const z = r.rows[0];
  let d = z.data; if (typeof d === 'string') { try { d = JSON.parse(d); } catch (e) { d = {}; } }
  d = d || {};
  const str = [d.str, d.hnr].filter(Boolean).join(' '), ort = [d.plz, d.ort].filter(Boolean).join(' ');
  return { id: z.id, adresse: [str, ort].filter(Boolean).join(', ') || String(z.name || ''), nr: z.seq_no != null ? String(z.seq_no) : '' };
}

async function _marke(uid) {
  try { const b = await require('../resellerBrandLookup').brandForUser(uid); return b && b.name ? { name: String(b.name).slice(0, 60), akzent: /^#[0-9a-fA-F]{6}$/.test(b.accent || '') ? b.accent : null } : null; } catch (e) { return null; }
}

/* v7670 · Marcel 12.12.2026: Gruppen, Startkarte, was du brauchst, Kosten, dazu geführte Eingabe, welcher Marktbericht, ImmoMetrica
   und der Hinweis, dass man direkt in den Chat diktieren kann (sprache). */
const HINWEIS = 'Zeig dem Nutzer die Fragen als Auswahl (in der Ansicht sind es Knöpfe, ohne Ansicht die nummerierte Liste) und warte auf seine Wahl. '
  + 'Wählt er eine (Knopf oder Nummer), behandle ihren text wie seine eigene Nachricht und folge ihm Schritt für Schritt mit den genannten werkzeuge. '
  + 'Beim Jahresabgleich zuerst nach dem Jahr fragen. Schreiben nur nach seinem Ja, Marktbericht und Marktpreisindikation nur nach Preisansage und Ja. '
  + 'Die Liste nicht als Tabelle wiederholen, wenn die Ansicht sie zeigt.';

async function fragen_auswahl(ctx, a) {
  a = a || {};
  const D = deps().daten();
  if (!D || !Array.isArray(D.fragen) || !D.fragen.length) return { ok: false, art: 'fragen', hinweis: 'Die Fragen sind gerade nicht lesbar. Frag den Nutzer direkt, was er wissen will.' };
  const heute = deps().jetzt();
  const ziel = await zielrendite(ctx.userId);
  let obj = null, objHinweis = null;
  if (a.object_id) {
    obj = await _objekt(ctx.userId, a.object_id);
    if (!obj) objHinweis = 'Das Objekt mit dieser id gibt es in deinem Konto nicht. Die Liste kommt ohne die Frage zu diesem Objekt.';
  }
  const c = { ziel: ziel.pct, objekt: obj ? { adresse: obj.adresse, nr: obj.nr } : null, heute: heute };
  const liste = (obj ? [D.objekt] : []).concat(D.fragen);
  const fragen = liste.map((f, i) => ({ nr: i + 1, id: f.id, titel: f.t, kurz: f.k, gruppe: f.g || null, brauchst: f.b || null, kosten: f.kosten || null,
    text: fuellen(D, f, c), werkzeuge: f.werkzeuge.slice(), jahr_fragen: f.jahr ? true : undefined }));
  const j = jahre(D, heute);
  return { ok: true, art: 'fragen', version: D.version, marke: await _marke(ctx.userId),
    titel: 'Was willst du heute klären?', satz: 'Tipp auf eine Frage, ich führe sie mit dir aus. Gespeichert wird erst nach deinem Ja.',
    fragen: fragen, gruppen: (D.gruppen || []).map((g) => ({ id: g.id, titel: g.t, untertitel: g.u })), start_karte: D.start_karte || null,
    sprache: D.sprache || null, objekt: obj ? { id: obj.id, adresse: obj.adresse, objektnummer: obj.nr || null } : null,
    zielrendite: { prozent: ziel.pct, herkunft: ziel.quelle === 'rueckfall' ? 'Vorgabe, deine eigene stellst du in DealPilot unter Einstellungen ein' : 'aus deinen Einstellungen, Lageklasse ' + ziel.klasse },
    jahresabgleich: { vorschlag: j[0], jahre: j },
    hinweis: (objHinweis ? objHinweis + ' ' : '') + HINWEIS };
}

/* ── Text ohne Ansicht ── */
function art(e) {
  if (!e || typeof e !== 'object') return null;
  return e.art === 'fragen' ? 'fragen' : null;
}
function markdown(e) {
  if (!e || e.ok === false) return '## Fragen\n\n' + ((e && e.hinweis) || '');
  const t = [(e.marke && e.marke.name ? e.marke.name + ' · Plattform DealPilot\n\n' : '') + '## ' + e.titel];
  const zeile = (f) => f.nr + '. **' + f.titel + '**: ' + f.kurz;
  const gr = Array.isArray(e.gruppen) ? e.gruppen : [];
  const ohne = e.fragen.filter((f) => !f.gruppe || !gr.some((g) => g.id === f.gruppe));
  if (ohne.length) t.push(ohne.map(zeile).join('\n'));
  gr.forEach((g) => { const l = e.fragen.filter((f) => f.gruppe === g.id); if (l.length) t.push('**' + g.titel + '**\n' + l.map(zeile).join('\n')); });
  t.push('Antworte mit der Nummer.' + (e.sprache ? ' ' + e.sprache : ''));
  return t.join('\n\n');
}

const WERKZEUG = { name: 'fragen_auswahl', stufe: 'lesen', fn: fragen_auswahl, titel: 'Fragen zur Auswahl',
  annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  beschreibung: 'Die fertigen Fragen aus dem Start der App als Auswahl: Quick-Check, genaue Prüfung mit allen Unterlagen, Jahresabgleich, Soll-Ist-Abgleich, '
    + 'Steuer je Jahr, Markt und Lage, Portfolio, Mietpotenzial, Cashflow-Hebel. In Claude eine Ansicht mit Knöpfen (ein Knopf schickt die Frage in den Chat), '
    + 'ohne Ansicht eine nummerierte Liste zum Antworten mit der Nummer. Je Frage der Wortlaut (text) mit der Zielrendite aus den Einstellungen und die Werkzeuge. '
    + 'Mit object_id steht die Prüfung dieses Objekts an erster Stelle. Speichert nichts, kostet nichts. '
    + 'Wann nehmen: „Zeig mir, was ich mit DealPilot fragen kann“, „was kann ich dich fragen?“, „gib mir Beispielfragen“, „was geht hier?“. '
    + 'Wann nicht: der Nutzer hat schon eine konkrete Frage (dann gleich das passende Werkzeug), Einstieg mit Einrichten oder neuem Objekt (dealpilot_start).',
  parameter: { type: 'object', properties: {
    object_id: { type: 'string', maxLength: 40, description: 'optional: id eines eigenen Objekts (aus objekte_liste), dann kommt „Dieses Objekt prüfen“ mit Anschrift und Objektnummer dazu' } },
  additionalProperties: false } };

module.exports = { WERKZEUG, fragen_auswahl, fuellen, jahre, zielrendite, art, markdown, HINWEIS, _setzeDeps };
