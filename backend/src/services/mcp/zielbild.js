'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcp/zielbild.js — v7370 · Soll und Zielbild eines Objekts festlegen (Connector)
 *
 * Marcel 10.12.2026: „ich stelle mir vor das wir dann auch wenn man es als objekt speichert das zielbild definieren kann auch mit den
 * auswertungen“. Nach quickcheck_uebernehmen (bzw. für jedes eigene Objekt) als eigener Schritt mit eigener Rückfrage.
 *
 * KEINE ZWEITE RECHNUNG, KEINE NEUE ABLAGE.
 *   Vorschlag je Wohnung aus der Mietleiter des gespeicherten Objekts (mieterhoehung.rechnen, Rechenkern der App js/mietpotenzial-kern.js):
 *     Soll     = zulässige Miete nach § 558 BGB (Kappungsgrenze, Vergleichsmiete, Sperrfrist), Termin „wirksam ab“. Das ist das Szenario
 *                „Bestand, möglich“ des Quick-Checks. Bei Staffel, Index und Gewerbe kein Soll (die App rechnet dort den Vertrag).
 *     Zielbild = Satz bei Neuvermietung (€/m², „bei Mieterwechsel“), das Szenario „Neuvermietung“. Leere Wohnung: nur Zielbild.
 *   Geschrieben wird nur in die vorhandenen Felder, die potenzial.js modell(), Pilot-Analyse, Portfolio und PDFs lesen:
 *     MFH je Einheit in _mfh.einheiten: soll (€/Monat), soll_ab (JJJJ-MM), ziel_qm (€/m²), ziel_wann
 *     Einzelobjekt: zb_soll_qm, zb_soll_ab, zb_ziel_qm, zb_ziel_wann
 *     dazu zb_aktiv (Haken „Zielbild festlegen“, v3710)
 *   Eigene Werte je Wohnung als Argument (wohnungen[]), sie gehen vor.
 *   Erster Aufruf nur Rückfrage mit alt und neu, geschrieben erst mit naechster_aufruf nach dem Ja (bestaetigung.js), mit Versionsprüfung
 *   wie mieterhoehung_eintragen. Die Potenzialanalyse (Ertragswert je Stufe) rechnet danach die App im Reiter Miete.
 *
 * festgelegtAus(data): liest das festgelegte Soll und Zielbild direkt aus den Feldern (für objekt_zielbild, der gespeicherte
 * _potenzial-Stand kann älter sein). Rein.
 * Kundentext ohne Gedankenstrich und Semikolon, keine Datenquellen-Namen.
 * ═══════════════════════════════════════════════════════════════════════════ */

const STANDARD = {
  rechnen: (ctx, id) => require('./mieterhoehung').rechnen(ctx, id),
  query: (...a) => require('../../db/pool').query(...a),
  appLink: (ctx, w) => require('./integrationen').appLink(ctx, w),
  kern: () => require('../rechenkerne').qcKerne().DpMietpotenzial   /* v7375 · zielmieteBremse wie die App */
};
let D = Object.assign({}, STANDARD);
function _setzeDeps(x) { D = Object.assign({}, STANDARD, x || {}); }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function _json(w) { if (typeof w === 'string') { try { return JSON.parse(w); } catch (e) { return null; } } return w; }
function zahl(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  let s = String(v).replace(/\s|€|%/g, '');
  if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}
const r2 = (x) => (x == null || !Number.isFinite(Number(x)) ? null : Math.round(Number(x) * 100) / 100);
const deZ = (x) => String(r2(x)).replace('.', ',');
const eur = (x) => { if (x == null) return 'nicht festgelegt'; const n = Number(x), ganz = Math.abs(n - Math.round(n)) < 0.005; return n.toLocaleString('de-DE', { minimumFractionDigits: ganz ? 0 : 2, maximumFractionDigits: ganz ? 0 : 2 }) + ' €'; };
const qm = (x) => (x == null ? 'nicht festgelegt' : Number(x).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €/m²');
function mmjj(ym) { return /^\d{4}-\d{2}/.test(ym || '') ? ym.slice(5, 7) + '/' + ym.slice(0, 4) : null; }
function ohneStrich(t) { return String(t == null ? '' : t).replace(/\s*[–—]\s*/g, ', ').replace(/\s*;\s*/g, '. ').replace(/,\s*,/g, ','); }
function ym(v) {
  const s = String(v == null ? '' : v).trim();
  let m = /^(\d{4})-(\d{2})/.exec(s); if (m) return m[1] + '-' + m[2];
  m = /^(\d{1,2})\/(\d{4})$/.exec(s) || /^(\d{1,2})\.(\d{4})$/.exec(s); if (m) return m[2] + '-' + ('0' + m[1]).slice(-2);
  m = /^\d{1,2}\.(\d{1,2})\.(\d{4})$/.exec(s); if (m) return m[2] + '-' + ('0' + m[1]).slice(-2);
  return null;
}
function _adresse(d) { return [[d.str, d.hnr].filter(Boolean).join(' '), [d.plz, d.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ') || 'ohne Anschrift'; }

/** Festgelegtes Soll und Zielbild aus den Feldern (rein). Gibt null, wenn nichts festgelegt ist. */
function festgelegtAus(d) {
  d = d || {};
  const m = _json(d._mfh);
  const liste = m && Array.isArray(m.einheiten) ? m.einheiten.filter((e) => e && (zahl(e.wfl) > 0 || zahl(e.ist) > 0)) : [];
  let zeilen;
  if (liste.length) {
    zeilen = liste.map((e, i) => {
      const wfl = zahl(e.wfl), leer = e.status === 'leer';
      const zq = zahl(e.ziel_qm) > 0 ? zahl(e.ziel_qm) : null;
      return { nr: e.nr || String(i + 1), wfl_m2: wfl, status: leer ? 'leer' : 'vermietet', ist_monat: leer ? 0 : r2(zahl(e.ist) || 0),
        soll_monat: zahl(e.soll) > 0 ? r2(zahl(e.soll)) : null, soll_ab: ym(e.soll_ab),
        ziel_qm: zq, ziel_monat: zq && wfl > 0 ? r2(Math.max(zq * wfl, leer ? 0 : zahl(e.ist) || 0)) : null, ziel_wann: e.ziel_wann || null };   /* v7375 · nie unter der heutigen Miete, wie die App (zielmieteBremse ist_qm) */
    });
  } else {
    const wfl = zahl(d.wfl), sq = zahl(d.zb_soll_qm), zq = zahl(d.zb_ziel_qm);
    zeilen = [{ nr: null, wfl_m2: wfl, status: zahl(d.nkm) > 0 ? 'vermietet' : 'leer', ist_monat: r2(zahl(d.nkm) || 0),
      soll_monat: sq > 0 && wfl > 0 ? r2(sq * wfl) : null, soll_ab: ym(d.zb_soll_ab),
      ziel_qm: zq > 0 ? zq : null, ziel_monat: zq > 0 && wfl > 0 ? r2(Math.max(zq * wfl, zahl(d.nkm) || 0)) : null, ziel_wann: d.zb_ziel_wann || null }];   /* v7375 · nie unter Ist */
  }
  const mit = zeilen.filter((z) => z.soll_monat != null || z.ziel_qm != null);
  if (!mit.length) return null;
  const s = (f) => r2(zeilen.reduce((a, z) => a + (f(z) || 0), 0));
  return { aktiv: d.zb_aktiv === true || d.zb_aktiv === 'true', wohnungen: zeilen,
    summe: { ist_monat: s((z) => z.ist_monat), soll_monat: s((z) => (z.soll_monat != null ? z.soll_monat : z.ist_monat)),
      ziel_monat: s((z) => (z.ziel_monat != null ? z.ziel_monat : (z.soll_monat != null ? z.soll_monat : z.ist_monat))) },
    herkunft: 'festgelegt im Objekt (Reiter Miete, Soll und Zielbild je Wohnung)' };
}

/** Vorschlag je Zeile der Mietleiter (rein): Soll = zulässig § 558, Zielbild = Satz bei Neuvermietung. */
function vorschlagAus(z) {
  const leer = z.status === 'leer', gew = z.art === 'gewerbe', zl = z.zulaessig || {};
  if (gew) return { soll: null, ziel_qm: null, grund: 'Gewerbe: kein Soll und kein Zielbild aus dem Mietspiegel.' };
  const sollOk = !leer && zl.monat != null && zl.grund !== 'vertrag' && zl.grund !== 'gewerbe' && zl.monat > (z.ist_monat || 0) + 0.01;
  const zq = z.ziel && z.ziel.qm > 0 ? r2(z.ziel.qm) : null;
  return {
    soll: sollOk ? r2(zl.monat) : null, soll_ab: sollOk ? (zl.wirksam_ab || null) : null,
    soll_herkunft: sollOk ? 'zulässig nach § 558 BGB aus der Mietleiter' + (zl.wirksam_ab ? ', wirksam ab ' + mmjj(zl.wirksam_ab) : '') : null,
    soll_grund: sollOk ? null : (leer ? 'leer, kein Soll' : (zl.grund === 'vertrag' ? ohneStrich(zl.text || 'Staffel oder Index: der Vertrag bestimmt die Erhöhung') : 'keine Erhöhung nach § 558 möglich')),
    ziel_qm: zq, ziel_wann: zq ? 'bei Mieterwechsel' : null,
    ziel_herkunft: zq ? 'Satz bei Neuvermietung' + (z.ziel.herkunft ? ': ' + ohneStrich(z.ziel.herkunft) : '') : null
  };
}

async function zielbild_festlegen(ctx, a) {
  a = a || {};
  if (!UUID.test(String(a.id || ''))) return { ok: false, art: 'zielbild_festlegen', hinweis: 'id ist keine Objekt-Kennung. Nimm die id aus objekte_liste bzw. aus quickcheck_uebernehmen.' };
  const r = await D.rechnen(ctx, a.id);
  if (!r) return { ok: false, art: 'zielbild_festlegen', gefunden: false, hinweis: 'Objekt nicht gefunden (nur eigene Objekte).' };
  if (ctx.merkeObjekt) ctx.merkeObjekt(r.o.id);
  if (!r.zeilen.length) return { ok: false, art: 'zielbild_festlegen', bestaetigbar: false, hinweis: 'Keine Wohnung erfasst. Erst Fläche und Miete eintragen.' };
  const d = r.o.data || {};
  const eigene = Array.isArray(a.wohnungen) ? a.wohnungen : [];
  const fehler = [];
  const alt0 = festgelegtAus(d);
  const zeilen = r.zeilen.map((z, n) => {
    const v = vorschlagAus(z);
    const nrS = z.nr == null ? '' : String(z.nr);
    const eig = eigene.find((w) => w && String(w.nr == null ? '' : w.nr) === nrS) || (r.mfh ? null : eigene[0]) || null;
    const neu = { soll_monat: v.soll, soll_ab: v.soll_ab, ziel_qm: v.ziel_qm, ziel_wann: v.ziel_wann };
    const her = { soll: v.soll_herkunft, ziel: v.ziel_herkunft };
    if (eig) {
      if (eig.soll_monat != null) { const x = zahl(eig.soll_monat); if (!(x > 0) || (z.status === 'leer')) fehler.push((r.mfh ? 'Wohnung ' + z.nr : 'Objekt') + ': Soll nur für vermietete Wohnungen und größer null.'); else { neu.soll_monat = r2(x); her.soll = 'eigene Angabe'; } }
      if (eig.soll_ab != null) { const x = ym(eig.soll_ab); if (!x) fehler.push('soll_ab bitte als MM/JJJJ.'); else { neu.soll_ab = x; } }
      if (eig.ziel_qm != null) { const x = zahl(eig.ziel_qm); if (!(x >= 2 && x <= 60)) fehler.push((r.mfh ? 'Wohnung ' + z.nr : 'Objekt') + ': Zielmiete bitte in €/m² zwischen 2 und 60.'); else { neu.ziel_qm = r2(x); her.ziel = 'eigene Angabe'; if (!neu.ziel_wann) neu.ziel_wann = 'bei Mieterwechsel'; } }
      if (eig.ziel_wann != null) neu.ziel_wann = String(eig.ziel_wann).replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, 40) || neu.ziel_wann;
    }
    const a0 = alt0 ? alt0.wohnungen[n] || {} : {};
    const wfl = zahl(z.wfl_m2) || zahl(z.wfl);
    /* v7375 · Was die App aus dem geschriebenen Feld rechnet (potenzial.js zielBremseFuer → zielmieteBremse): ohne Bremse höchstens das
       Maximum bei Neuvermietung, nie unter der heutigen Miete. Liegt der Vorschlag darüber (er steht nie unter der Stufe Mieterhöhung),
       wird die Grenze geschrieben, sonst kappt die App das Feld und zeigt eine andere Zahl als die Rückfrage. */
    let zielQmWirksam = neu.ziel_qm;
    if (neu.ziel_qm > 0 && z._zielParam && D.kern) {
      let zbA = null; try { zbA = D.kern().zielmieteBremse(Object.assign({}, z._zielParam, { ziel_qm: neu.ziel_qm })); } catch (e) { zbA = null; }
      if (zbA && zbA.qm > 0) {
        if (zbA.gekappt && zbA.obergrenze_qm > 0) { neu.ziel_qm = r2(zbA.obergrenze_qm); her.ziel = (her.ziel ? her.ziel + ', ' : '') + 'begrenzt auf das Maximum bei Neuvermietung'; }
        if (zbA.unter_ist) her.ziel = (her.ziel ? her.ziel + ', ' : '') + 'nicht unter der heutigen Miete';
        zielQmWirksam = zbA.qm;
      }
    }
    return { index: z.index, nr: z.nr, wo: r.mfh ? 'Wohnung ' + z.nr : 'Objekt', status: z.status, wfl_m2: wfl, ist_monat: z.status === 'leer' ? 0 : r2(z.ist_monat || 0),
      alt: { soll_monat: a0.soll_monat != null ? a0.soll_monat : null, soll_ab: a0.soll_ab || null, ziel_qm: a0.ziel_qm != null ? a0.ziel_qm : null, ziel_wann: a0.ziel_wann || null },
      neu: Object.assign(neu, { ziel_monat: zielQmWirksam && wfl > 0 ? r2(zielQmWirksam * wfl) : null }), herkunft: her, ohne_soll: v.soll_grund || undefined };
  });
  if (fehler.length) return { ok: false, art: 'zielbild_festlegen', bestaetigbar: false, hinweis: fehler.join(' ') + ' Nichts gespeichert.' };
  const aendern = zeilen.filter((w) => w.neu.soll_monat != null || w.neu.ziel_qm != null);
  if (!aendern.length) return { ok: false, art: 'zielbild_festlegen', bestaetigbar: false, wohnungen: zeilen,
    hinweis: 'Kein Vorschlag: für keine Wohnung liegt eine zulässige Erhöhung oder ein Satz bei Neuvermietung vor. Eigene Werte mit wohnungen[] angeben.' };
  if (a._version != null && Number(a._version) !== Number(r.o.version)) return { ok: false, hinweis: 'Das Objekt wurde seit der Rückfrage geändert. Nichts gespeichert. Bitte noch einmal fragen.' };
  const s = (f) => r2(zeilen.reduce((x, w) => x + (f(w) || 0), 0));
  const summe = { ist_monat: s((w) => w.ist_monat), soll_monat: s((w) => (w.neu.soll_monat != null ? w.neu.soll_monat : w.ist_monat)),
    ziel_monat: s((w) => (w.neu.ziel_monat != null ? w.neu.ziel_monat : (w.neu.soll_monat != null ? w.neu.soll_monat : w.ist_monat))) };
  const vorschau = { version: r.o.version, objekt: _adresse(d), objektnummer: r.o.objektnummer || undefined, wohnungen: zeilen, summe: summe,
    felder: r.mfh ? 'je Wohnung soll, soll_ab, ziel_qm, ziel_wann (Reiter Miete, Einheiten)' : 'zb_soll_qm, zb_soll_ab, zb_ziel_qm, zb_ziel_wann (Reiter Miete)',
    regel: 'Soll ist die zulässige Miete mit den heutigen Mietern (§ 558 BGB), Zielbild der Satz bei Neuvermietung. Das Ist bleibt unverändert.',
    hochrechnung: require('./strategie').HOCHRECHNUNG };
  if (a.bestaetigt !== true) {
    return { ok: false, art: 'zielbild_festlegen', vorschau: vorschau, nicht_ausgefuehrt: true,
      bestaetigungsfrage: 'Soll DealPilot für ' + vorschau.objekt + ' Soll und Zielbild festlegen: Miete heute ' + eur(summe.ist_monat) + ', Soll ' + eur(summe.soll_monat)
        + ', Zielbild ' + eur(summe.ziel_monat) + ' im Monat (' + aendern.length + (r.mfh ? ' von ' + zeilen.length + ' Wohnungen' : '') + ')?' };
  }
  /* Schreiben mit Versionsprüfung, nur die Felder des Zielbilds */
  const daten = Object.assign({}, d);
  if (r.mfh) {
    const roh = daten._mfh, warString = typeof roh === 'string';
    const m = JSON.parse(JSON.stringify(_json(roh) || {}));
    const alle = (Array.isArray(m.einheiten) ? m.einheiten : []).filter((e) => e && (zahl(e.wfl) > 0 || zahl(e.ist) > 0));
    for (const w of aendern) {
      const e = alle[w.index];
      if (!e) return { ok: false, hinweis: 'Die Wohnung ' + w.nr + ' ließ sich nicht eindeutig finden. Nichts gespeichert.' };
      if (w.neu.soll_monat != null) { e.soll = deZ(w.neu.soll_monat); if (w.neu.soll_ab) e.soll_ab = w.neu.soll_ab; }
      if (w.neu.ziel_qm != null) { e.ziel_qm = deZ(w.neu.ziel_qm); e.ziel_wann = w.neu.ziel_wann || 'bei Mieterwechsel'; }
    }
    daten._mfh = warString ? JSON.stringify(m) : m;
  } else {
    const w = aendern[0], wfl = zahl(d.wfl);
    if (w.neu.soll_monat != null) {
      if (!(wfl > 0)) return { ok: false, hinweis: 'Ohne Wohnfläche lässt sich das Soll je m² nicht speichern. Nichts gespeichert.' };
      daten.zb_soll_qm = String(Math.round(w.neu.soll_monat / wfl * 10000) / 10000).replace('.', ',');   /* v7370 · vier Stellen, sonst weicht Soll × Fläche um Cent bis Euro vom Vorschlag ab */ if (w.neu.soll_ab) daten.zb_soll_ab = w.neu.soll_ab;
    }
    if (w.neu.ziel_qm != null) { daten.zb_ziel_qm = deZ(w.neu.ziel_qm); daten.zb_ziel_wann = w.neu.ziel_wann || 'bei Mieterwechsel'; }
  }
  daten.zb_aktiv = true;
  const q = await D.query('UPDATE objects SET data = $3::jsonb, updated_at = now(), version = version + 1 '
    + 'WHERE id = $1 AND user_id = $2 AND version = $4 AND kunden_freigabe_id IS NULL RETURNING version', [r.o.id, ctx.userId, JSON.stringify(daten), r.o.version]);
  if (!q || !q.rowCount) return { ok: false, hinweis: 'Das Objekt wurde inzwischen geändert (oder ist ein schreibgeschützter Kundenstand). Nichts gespeichert.' };
  return { ok: true, art: 'zielbild_festlegen', id: r.o.id, festgelegt: festgelegtAus(daten), summe: summe,
    link: D.appLink(ctx, { zu: '1', obj: r.o.id, reiter: 'miete' }),
    hinweis: 'Soll und Zielbild sind im Objekt festgelegt (Reiter Miete). Ertragswert je Stufe und Pilot-Analyse rechnet DealPilot mit diesen Feldern, '
      + 'den Ertragswert erst mit Marktbericht Stufe 3. objekt_zielbild zeigt den Stand. Das Ist ist unverändert.' };
}

const WERKZEUGE = [
  { name: 'zielbild_festlegen', stufe: 'schreiben', fn: zielbild_festlegen, titel: 'Soll und Zielbild festlegen',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    beschreibung: 'Legt Soll und Zielbild eines gespeicherten Objekts fest, je Wohnung bzw. am Objekt, in denselben Feldern wie der Reiter Miete der App. '
      + 'Vorschlag aus der Mietleiter: Soll = zulässige Miete mit den heutigen Mietern (§ 558 BGB, Kappungsgrenze, Termin), Zielbild = Satz bei Neuvermietung (€/m², bei Mieterwechsel). '
      + 'Eigene Werte je Wohnung mit wohnungen[] (nr, soll_monat, soll_ab, ziel_qm, ziel_wann). Das Ist bleibt unverändert. Erster Aufruf nur Rückfrage mit alt und neu, '
      + 'gespeichert erst mit naechster_aufruf nach dem Ja. Wann nehmen: nach quickcheck_uebernehmen (naechster_schritt), „leg das Zielbild fest“, „Bestand als Soll und Neuvermietung als Zielbild übernehmen“. '
      + 'Wann nicht: nur ansehen (objekt_zielbild), eine einzelne Mieterhöhung eintragen (mieterhoehung_eintragen), andere Felder (felder_aendern).',
    parameter: { type: 'object', properties: {
      id: { type: 'string', description: 'Objekt-UUID aus objekte_liste bzw. quickcheck_uebernehmen' },
      wohnungen: { type: 'array', maxItems: 60, description: 'eigene Werte je Wohnung, gehen dem Vorschlag vor (beim Einzelobjekt ein Eintrag ohne nr)',
        items: { type: 'object', additionalProperties: false, properties: {
          nr: { type: 'string', maxLength: 20, description: 'Nummer der Wohnung (aus mieterhoehung_berechnen bzw. einheiten_lesen)' },
          soll_monat: { type: ['number', 'string'], description: 'Soll-Kaltmiete je Monat in Euro' },
          soll_ab: { type: 'string', maxLength: 10, description: 'ab wann das Soll gilt (MM/JJJJ)' },
          ziel_qm: { type: ['number', 'string'], description: 'Zielmiete in €/m²' },
          ziel_wann: { type: 'string', maxLength: 40, description: 'wann das Zielbild gilt, z. B. bei Mieterwechsel oder 2028' } } } } },
      required: ['id'], additionalProperties: false } }
];

function registrieren(eigene) {
  WERKZEUGE.forEach((w) => { if (!eigene.some((x) => x.name === w.name)) eigene.push(w); });
  /* wie mieterhoehung_eintragen: die Vorschau ist das Werkzeug ohne bestaetigt, die Ausführung bekommt den Stand der Rückfrage (_version) */
  require('./bestaetigung').VORSCHAU.zielbild_festlegen = async (ctx, a, w) => {
    const x = Object.assign({}, a); delete x.bestaetigt; delete x.bestaetigung; delete x._version;
    const r = await w.fn(ctx, x);
    if (r && r.vorschau && r.bestaetigbar !== false && r.ok !== true) return { ergebnis: r, ausfuehren: Object.assign({}, x, { _version: r.vorschau.version }) };
    return { abbruch: r };
  };
}

module.exports = { WERKZEUGE, registrieren, zielbild_festlegen, festgelegtAus, vorschlagAus, istYm: ym, _setzeDeps };
