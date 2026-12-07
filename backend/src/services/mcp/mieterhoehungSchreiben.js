'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcp/mieterhoehungSchreiben.js — v6510 · Mieterhöhungsverlangen nach § 558a BGB über den Connector
 *
 * Marcel 07.12.2026: „ja“ zum Paket Mieterhöhungsschreiben, zuerst in der App, dann im Connector.
 *
 * EIN Schreiben, EINE Fassung: das PDF baut die App (frontend/js/mieterhoehung-schreiben.js über DpDokumente 'mieterhoehung'),
 * der PDF-Dienst öffnet sie mit der Sitzung des Nutzers (Art dok_mieterhoehung, telegramPdfService). Der Connector baut keinen
 * zweiten Brief. Er rechnet für die Rückfrage dieselben Zahlen mit denselben Kernen: mieterhoehung.js rechnen() (Kern
 * mietpotenzial-kern zulaessig, Kappung der Landesverordnung, Vergleichsmiete Mittel und oben) und den Fristen auf den Tag
 * (Kern verlangen558, letzteAenderung).
 *
 *   mieterhoehung_schreiben (schreiben)  erstellt das Schreiben für EINE Einheit und legt es in der Ablage des Objekts ab
 *                                        (Ordner Mietverträge/Mieterhöhung). Erst Rückfrage (bestaetigung.js), dann PDF.
 *
 * Datenschutz: der Name des Mieters steht nur im PDF (die App setzt ihn aus mv_mieter ein). An den Chat gehen nie Name oder
 * Anschrift des Mieters, nur ob einer hinterlegt ist und der Link in DealPilot (Anmeldung nötig). Ohne Ablage (Plan) ein
 * 15-Minuten-Link wie pdf_erstellen.
 * Grenzen: nie über der zulässigen Miete, nie vor der Sperrfrist, nie über der Kappungsgrenze, kein Schreiben bei Staffel,
 * Index, Gewerbe oder Leerstand. Musterschreiben, keine Rechtsberatung.
 * Kundentexte ohne Gedankenstrich und Semikolon.
 * ═══════════════════════════════════════════════════════════════════════════ */
const MH = require('./mieterhoehung');

const ORDNER = 'Mietverträge/Mieterhöhung';
const STANDARD = {
  rechnen: (ctx, id, nr) => MH.rechnen(ctx, id, nr),
  kerne: () => require('../rechenkerne').qcKerne(),
  pdf: () => require('../telegramPdfService'),
  ablage: () => require('../dateiAblage'),
  download: (u, p, n) => require('../mcpWerkzeuge').downloadAblegen(u, p, n, 'application/pdf'),
  appLink: (ctx, w) => require('./integrationen').appLink(ctx, w),
  /* Absender des Briefes: Einstellungen › Profil (user_settings stammdaten, konto-stammdaten.js), dieselben Felder wie die App */
  profil: async (userId) => {
    const r = await require('../../db/pool').query('SELECT wert FROM user_settings WHERE user_id = $1 AND schluessel = $2', [userId, 'stammdaten']);
    let w = r.rows[0] && r.rows[0].wert; if (typeof w === 'string') { try { w = JSON.parse(w); } catch (e) { w = null; } }
    return (w && (w.settings || w)) || {};
  },
  /* v6510d · Mandanten des Kontos (user_settings mandanten), für den Halter als Absender. Dieselbe Liste wie objekt_steuer. */
  mandanten: async (userId) => { const OE = require('../objektEinordnung'); return OE.mandantenListe(await OE.mandantenLesen(userId)); },
  heute: () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' })
};
let D = Object.assign({}, STANDARD);
function _setzeDeps(x) { D = Object.assign({}, STANDARD, x || {}); }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const r2 = (x) => (x == null || !Number.isFinite(Number(x)) ? null : Math.round(Number(x) * 100) / 100);
const ab2 = (x) => Math.floor(Number(x) * 100 + 1e-6) / 100;
const ohne = (t) => MH.ohneStrich(t);
function _json(w) { if (typeof w === 'string') { try { return JSON.parse(w); } catch (e) { return null; } } return w; }
function datumDe(iso) { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? m[3] + '.' + m[2] + '.' + m[1] : ''; }
function eur(x) { return x == null ? '' : Number(x).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €'; }
function plusTage(iso, n) { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function _datum(v) {
  const s = String(v || '').trim();
  let m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null;
}
const RECHT = 'Musterschreiben, keine Rechtsberatung. Vor dem Versand prüfen.';

/** Rohdaten der Einheit (wie mieterhoehung.js _einheiten, dieselbe Auswahl) */
function _roh(d, z, mfh) {
  if (!mfh) return { erhoehungen: Array.isArray(d._erhoehungen) ? d._erhoehungen : [], mv_letzte_erhoehung: d.mv_letzte_erhoehung, mv_beginn: d.mv_beginn, mv_mieter: d.mv_mieter };
  const m = _json(d._mfh);
  const l = (m && Array.isArray(m.einheiten) ? m.einheiten : []).filter((e) => e && (MH_zahl(e.wfl) > 0 || MH_zahl(e.ist) > 0));
  return l[z.index] || {};
}
function MH_zahl(v) { const n = Number(String(v == null ? '' : v).replace(/\./g, '').replace(',', '.')); return Number.isFinite(n) ? n : 0; }

/** Rechnet alles für die Rückfrage. → { fehler, vorschau, r, z } */
async function _pruefen(ctx, a) {
  if (!UUID.test(String(a.id || ''))) return { fehler: 'id ist keine Objekt-Kennung. Nimm die id aus objekte_liste.' };
  const r = await D.rechnen(ctx, a.id, a.einheit);
  if (!r) return { fehler: 'Objekt nicht gefunden (nur eigene Objekte).', gefunden: false };
  if (r.mfh && (a.einheit == null || a.einheit === '')) return { fehler: 'Das Objekt hat mehrere Wohnungen. Bitte die Wohnung angeben (einheit, Nummer aus mietpotenzial_objekt).' };
  const z = r.zeilen[0];
  if (!z) return { fehler: 'Keine Wohnung mit der Nummer ' + a.einheit + '.' };
  if (ctx.merkeObjekt) ctx.merkeObjekt(r.o.id);
  const heute = D.heute();
  const stufe = a.stufe === 'oben' ? 'oben' : 'mittel';
  let zugang = a.zugang ? _datum(a.zugang) : plusTage(heute, 3);
  if (a.zugang && !zugang) return { fehler: 'Zugang bitte als TT.MM.JJJJ (der Tag, an dem der Mieter das Schreiben erhält).' };
  if (zugang < heute) return { fehler: 'Der Zugang liegt in der Vergangenheit. Bitte einen Tag ab heute angeben.' };
  /* Absender (v6510d): Halter des Objekts mit Anschrift aus den Mandanten, sonst das Profil. Dieselbe Regel wie die App (Kern briefAbsender).
     Ohne Name bzw. Firma und Anschrift baut die App keinen Brief, also vorher sagen. */
  let pr = {}; try { pr = (await D.profil(ctx.userId)) || {}; } catch (e) { pr = {}; }
  let mand = []; try { mand = (await D.mandanten(ctx.userId)) || []; } catch (e) { mand = []; }
  const abs = D.kerne().DpMietpotenzial.briefAbsender({ profil: pr, halter_id: r.o.data.halter, mandanten: mand, wahl: a.absender === 'profil' || a.absender === 'halter' ? a.absender : '' });
  if (!abs.vollstaendig) {
    return { fehler: 'Absender fehlt: In DealPilot unter Einstellungen › Profil Name oder Firma und Anschrift eintragen, dann das Schreiben erstellen.'
      + (abs.hinweis ? ' ' + ohne(abs.hinweis) : ''), link: D.appLink(ctx, { zu: 'einstellungen', tab: 'profil' }) };
  }
  const zl = z.zulaessig || {};
  if (z.status === 'leer') return { fehler: 'Die Wohnung steht leer. Ein Mieterhöhungsverlangen gibt es nur im laufenden Mietvertrag.' };
  if (zl.grund === 'gewerbe' || zl.grund === 'vertrag') return { fehler: ohne(zl.text) + ' Ein Verlangen nach § 558 BGB ist hier nicht möglich.' };
  const vg = z.vergleichsmiete || {};
  if (!(vg.qm > 0)) return { fehler: 'Keine ortsübliche Vergleichsmiete ermittelt. In DealPilot im Reiter Miete den Mietspiegel oder eine eigene Vergleichsmiete eintragen.' };
  /* Stufe: derselbe Kern wie die App (zulaessig) mit dem Mittelwert bzw. dem oberen Wert der Vergleichsmiete. Ohne Spanne (eigene Angabe) die eine Zahl. */
  const K = D.kerne().DpMietpotenzial;
  const e = _roh(r.o.data, z, r.mfh);
  const vglQm = stufe === 'oben' ? (vg.oben > 0 ? vg.oben : vg.qm) : (vg.mittel > 0 ? vg.mittel : vg.qm);
  const lz = K.letzteAenderung(e, zugang);
  const kpct = z.kappung ? z.kappung.pct : null;
  let auf = K.zulaessig({ ist: z.ist_monat, wfl: z.wfl_m2, vgl_qm: vglQm, kappung_pct: kpct, letzte: lz.datum, mv_art: e.mv_art || '', heute: heute.slice(0, 7) }).miete_monat;
  const liste = (Array.isArray(e.erhoehungen) ? e.erhoehungen : []).filter((x) => x && /^\d{4}-\d{2}-\d{2}$/.test(String(x.datum || '')) && x.datum <= heute);
  const v1 = K.verlangen558({ zugang, letzte: lz.datum, mv_beginn: lz.beginn, liste, ist: z.ist_monat, auf, kappung_pct: kpct });
  if (v1.kappung && v1.kappung.grenze_monat != null && auf > v1.kappung.grenze_monat) auf = v1.kappung.grenze_monat;
  auf = ab2(auf);
  const f = K.verlangen558({ zugang, letzte: lz.datum, mv_beginn: lz.beginn, liste, ist: z.ist_monat, auf, kappung_pct: kpct });
  if (!(auf >= z.ist_monat + 1)) return { fehler: 'Kein Spielraum: mit dem ' + (stufe === 'mittel' ? 'Mittelwert' : 'oberen Wert') + ' der Vergleichsmiete liegt die zulässige Miete nicht über der heutigen (' + eur(z.ist_monat) + ').' };
  if (!f.ok) return { fehler: f.fehler.map(ohne).join(' ') };
  const mieter = String(e.mv_mieter || '').trim();
  const naeherung = !/^mietspiegel/.test(String(vg.quelle_art || ''));
  const vorschau = {
    version: r.o.version, objekt: MH.ohneStrich(_adresse(r.o.data)), objektnummer: r.o.objektnummer || undefined, wo: r.mfh ? 'Wohnung ' + z.nr + (z.lage ? ', ' + z.lage : '') : 'Wohnung',
    stufe: stufe === 'mittel' ? 'Mittelwert der Vergleichsmiete' : 'oberer Spannenwert der Vergleichsmiete',
    heute_monat: z.ist_monat, verlangt_monat: auf, verlangt_qm: z.wfl_m2 > 0 ? r2(auf / z.wfl_m2) : null, plus_monat: r2(auf - z.ist_monat),
    vergleichsmiete_qm: vglQm, kappung_pct: f.kappung.pct, kappung_grenze_monat: f.kappung.grenze_monat,
    zugang: datumDe(f.zugang), zustimmung_bis: datumDe(f.zustimmung_bis), wirksam_ab: datumDe(f.wirksam_ab),
    begruendung: naeherung ? 'ohne Mietspiegel: das Schreiben lässt drei Vergleichswohnungen frei (§ 558a Abs. 2 Nr. 4 BGB), du trägst sie ein oder fügst ein Gutachten bei'
      : 'Mietspiegel (Name, Stand, Feld und Spanne stehen im Schreiben)',
    mieter: mieter ? 'im Schreiben aus DealPilot eingesetzt (geht nicht an den Chat)' : 'nicht hinterlegt, im Schreiben bleibt die Zeile frei',
    absender: ohne(abs.anzeigename) + (abs.quelle === 'halter' ? ' (aus Objekt, Halter)' : ' (aus Profil)'),   /* v6510d */
    absender_quelle: abs.quelle, absender_umschalten: abs.halter_moeglich ? (abs.quelle === 'halter' ? 'mit absender profil kommt das Profil als Absender' : 'mit absender halter schreibt ' + ohne(abs.halter.name)) : undefined,
    absender_hinweis: abs.hinweis ? ohne(abs.hinweis) : undefined,
    ablage: 'Dokumentenablage des Objekts, Ordner ' + ORDNER,
    hinweise: f.hinweise.map(ohne).concat(stufe === 'oben' ? ['Der obere Wert braucht eine Begründung mit Ausstattung, Lage oder Zustand, das Schreiben lässt dafür eine Zeile frei.'] : []),
    recht: RECHT
  };
  return { vorschau, r, z, stufe, zugang: f.zugang, f, absender: abs.quelle };
}
function _adresse(d) { return [[d.str, d.hnr].filter(Boolean).join(' '), [d.plz, d.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ') || 'ohne Anschrift'; }

async function mieterhoehung_schreiben(ctx, a) {
  a = a || {};
  const p = await _pruefen(ctx, a);
  if (p.fehler) return { ok: false, bestaetigbar: false, art: 'mieterhoehung_schreiben', gefunden: p.gefunden, hinweis: p.fehler, link: p.link };
  if (a._version != null && Number(a._version) !== Number(p.r.o.version)) return { ok: false, hinweis: 'Das Objekt wurde seit der Rückfrage geändert. Nichts erstellt. Bitte noch einmal fragen.' };
  const v = p.vorschau;
  if (a.bestaetigt !== true) {
    return { ok: false, nicht_ausgefuehrt: true, vorschau: v,
      bestaetigungsfrage: 'Soll DealPilot für ' + v.wo + ' (' + v.objekt + ') das Mieterhöhungsverlangen erstellen: ' + eur(v.heute_monat) + ' auf ' + eur(v.verlangt_monat)
        + ' im Monat (' + v.stufe + '), Zustimmung bis ' + v.zustimmung_bis + ', wirksam ab ' + v.wirksam_ab + ' bei Zugang am ' + v.zugang + ', Absender ' + v.absender + ', und in der Ablage speichern?' };
  }
  const pdf = D.pdf();
  if (!pdf.verfuegbar()) return { ok: false, kein_dienst: true, hinweis: 'Der PDF-Dienst ist hier nicht eingerichtet. In DealPilot: Reiter Miete, Mietleiter, Knopf Mieterhöhungsschreiben.' };
  let x;
  try {
    x = await pdf.erzeugen(ctx.userId, 'dok_mieterhoehung', p.r.o.id, null, { nr: p.r.mfh ? String(p.z.nr) : '', stufe: p.stufe, zugang: p.zugang, absender: p.absender });
  } catch (e) {
    return { ok: false, hinweis: ohne(pdf.fehlerSatz(e, 'dok_mieterhoehung')) };
  }
  /* Dateiname ohne Mieternamen */
  const name = 'Mieterhöhungsverlangen ' + (p.r.mfh ? 'Wohnung ' + p.z.nr + ' ' : '') + D.heute() + '.pdf';
  let datei = null, grund = null;
  try {
    datei = await D.ablage().ablegen(ctx.userId, { puffer: x.pdf, name: name, mime: 'application/pdf', objectId: p.r.o.id, ordner: ORDNER, quelle: 'mcp',
      meta: { art: 'mieterhoehung', einheit: p.r.mfh ? String(p.z.nr) : null, wirksam_ab: p.f.wirksam_ab, jahr: Number(D.heute().slice(0, 4)) } });
  } catch (e) { grund = String((e && e.message) || e); }
  /* Was im Schreiben steht, sagt der Titel des Dokuments (PDF-Dienst: Dateiname), gebaut von der App: „… auf 604,80 EUR ab 01.03.2027“.
     v6510d · Rückfrage und Brief fragen die Mietspiegel-Route mit derselben Abfrage (Kern msMerkmalPaare/msFlaechePaare), gemessen gleich
     (tools/mietspiegel-gleichlauf-pruefen.mjs). Der Hinweis „Abweichung“ aus v6510b ist deshalb entfallen, gemeldet wird der Betrag des Schreibens. */
  const tm = /auf ([\d.]+,\d{2}) EUR ab (\d{2}\.\d{2}\.\d{4})/.exec(String(x.dateiname || ''));
  const imBrief = tm ? { monat: Number(tm[1].replace(/\./g, '').replace(',', '.')), wirksam_ab: tm[2] } : null;
  const aus = { ok: true, art: 'mieterhoehung_schreiben', id: p.r.o.id, objektnummer: v.objektnummer, wo: v.wo, dateiname: name, groesse_kb: Math.round(x.pdf.length / 1024),
    verlangt_monat: imBrief ? imBrief.monat : v.verlangt_monat, heute_monat: v.heute_monat, zustimmung_bis: v.zustimmung_bis, wirksam_ab: imBrief ? imBrief.wirksam_ab : v.wirksam_ab, zugang: v.zugang, mieter: v.mieter };
  aus.absender = v.absender;
  if (datei && datei.id) {
    aus.abgelegt = true; aus.ordner = ORDNER; aus.datei_id = datei.id;
    aus.link = D.appLink(ctx, { zu: 'datei', datei: datei.id });
    aus.hinweis = 'Gib dem Nutzer den Link. Er öffnet das PDF in DealPilot (Anmeldung im Browser nötig) zum Ansehen und Herunterladen. Den Inhalt gibt DealPilot nicht an den Chat, '
      + 'der Name des Mieters steht nur im PDF. Versand macht der Nutzer selbst, danach die Erhöhung mit mieterhoehung_eintragen vormerken. ' + RECHT;
  } else {
    const dl = D.download(ctx.userId, x.pdf, name);
    aus.abgelegt = false; aus.ablage_grund = grund ? ohne(grund) : undefined;
    aus.link = ctx.basis + '/mcp/datei/' + dl.token; aus.gueltig_bis = dl.gueltig_bis;
    aus.hinweis = 'Nicht in der Ablage gespeichert' + (grund ? ' (' + ohne(grund) + ')' : '') + '. Gib dem Nutzer den Link zum PDF, er gilt 15 Minuten. ' + RECHT;
  }
  return aus;
}

const WERKZEUGE = [
  { name: 'mieterhoehung_schreiben', stufe: 'schreiben', fn: mieterhoehung_schreiben, titel: 'Mieterhöhungsschreiben erstellen',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    beschreibung: 'Erstellt das Mieterhöhungsverlangen nach § 558a BGB für EINE Wohnung als PDF im DealPilot-Design (Vermieter: Halter des Objekts, z. B. die Gesellschaft, sonst das Profil, Mieter aus den '
      + 'Daten in DealPilot, bisherige und neue Nettokaltmiete in € und €/m², Begründung mit dem Mietspiegel, Kappungsgrenze, Zustimmungsfrist und Wirksamkeit '
      + 'nach § 558b BGB, Zustimmungserklärung, Prüfblatt) und legt es in der Ablage des Objekts ab (Ordner Mietverträge/Mieterhöhung). Verlangt wird der '
      + 'Mittelwert der Vergleichsmiete (Vorgabe) oder der obere Wert. Nie über der zulässigen Miete, nie vor der Sperrfrist. Erster Aufruf nur Rückfrage, '
      + 'erstellt erst mit naechster_aufruf nach dem Ja. Der Name des Mieters geht nie an den Chat, zurück kommt ein Link in DealPilot. Wann nehmen: '
      + '„schreib mir das Mieterhöhungsverlangen für Wohnung 4“, „Mieterhöhungsschreiben erstellen“. Wann nicht: nur rechnen (mietpotenzial_objekt), '
      + 'Erhöhung vormerken (mieterhoehung_eintragen).',
    parameter: { type: 'object', properties: {
      id: { type: 'string', description: 'Objekt-UUID aus objekte_liste' },
      einheit: { type: 'string', maxLength: 20, description: 'Nummer der Wohnung (bei mehreren Wohnungen Pflicht)' },
      stufe: { type: 'string', enum: ['mittel', 'oben'], description: 'mittel (Vorgabe, rechtlich meist durchsetzbar) oder oben (braucht eine Begründung mit Ausstattung, Lage, Zustand)' },
      zugang: { type: 'string', maxLength: 10, description: 'Tag, an dem der Mieter das Schreiben erhält (TT.MM.JJJJ), ohne Angabe in drei Tagen' },
      absender: { type: 'string', enum: ['halter', 'profil'], description: 'Absender: halter (Gesellschaft bzw. Halter des Objekts mit Anschrift aus den Mandanten, Vorgabe, wenn hinterlegt) oder profil (Einstellungen › Profil)' } },
      required: ['id'], additionalProperties: false } }
];

function registrieren(eigene) {
  WERKZEUGE.forEach((w) => { if (!eigene.some((x) => x.name === w.name)) eigene.push(w); });
  /* Vorschau = das Werkzeug ohne bestaetigt (schreibt nichts, erzeugt kein PDF). Ausgeführt wird mit dem Stand der Rückfrage (_version). */
  require('./bestaetigung').VORSCHAU.mieterhoehung_schreiben = async (ctx, a, w) => {
    const x = Object.assign({}, a); delete x.bestaetigt; delete x.bestaetigung; delete x._version;
    const r = await w.fn(ctx, x);
    if (r && r.vorschau && r.bestaetigbar !== false && r.ok !== true) return { ergebnis: r, ausfuehren: Object.assign({}, x, { _version: r.vorschau.version }) };
    return { abbruch: r };
  };
}

module.exports = { WERKZEUGE, registrieren, mieterhoehung_schreiben, ORDNER, _pruefen, _setzeDeps };
