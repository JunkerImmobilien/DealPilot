'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcp/mieterhoehung.js — v6240 · Mietpotenzial und Mieterhöhung über den Connector (Claude, ChatGPT, Hub)
 *
 * Marcel 06.12.2026: „Auch Mietpotenzial und Mieterhöhung muss rein.“ Bis v6230 nur lesend (potenzial_lesen,
 * portfolio_potenzial: was die App beim letzten Öffnen von „Mieterhöhung & Zielbild“ gespeichert hat).
 *
 * GEMESSEN, NICHT NEU GERECHNET:
 *   · Rechenkern ist js/mietpotenzial-kern.js (gespiegelt nach backend/src/generated/rechenkerne, rechenkerne.qcKerne()):
 *       kappungAus, mietpreisbremseAus (Landesverordnungen kappungsgrenzen.json, wörtlich gespiegelt), zulaessig (Kappung,
 *       Vergleichsmiete, Sperrfrist § 558 Abs. 1 mit mhTermine, Vertragsart), zielmieteBremse (eigene Zielmiete gegen die
 *       Mietpreisbremse und seit v6210 nie unter der heutigen Miete), zielmieteVorschlag (Maximum bei Neuvermietung aus
 *       der Mietspiegel-Route, wie potenzial.js vorschlagFuer).
 *   · Vergleichsmiete wie die App (potenzial.js objektVgl): eigene Angabe (zb_vgl_qm bzw. vgl_qm der Wohnung) vor dem
 *       Mietspiegel bzw. der DealPilot-Näherung (dieselbe Route wie der Quick-Check, nur freie Werte, Wahl ms_wahl, Vorgabe oben),
 *       je Wohnung mit ihrer eigenen Größe (potenzial.js v3255).
 *   · Neubau-Regel der Bremse (Erstbezug nach dem 01.10.2014, § 556f BGB) wie QcAuswertung.mietpotenzial v3356 B1.
 *   · Mieterhöhungen als Liste: js/mieterhoehungen.js (v3362) am Objekt `_erhoehungen`, je Wohnung `erhoehungen`,
 *       Eintrag { id, datum (wirksam), art, von, auf, beleg, am }. Ein Eintrag mit Datum in der Zukunft gilt in der App als
 *       geplant (v5290f5) und zählt erst ab seinem Datum für Sperrfrist und Betrag. `_erhoehungen_geplant` gehört ViVi
 *       (vivi-felder.js ersetzt die Liste ganz), dort schreibt der Connector NIE.
 *   · Ein Mieterhöhungsverlangen als Brief erzeugt die App NICHT (gemessen 06.12.2026: keine Vorlage, kein Dokument). Der
 *       Connector schreibt deshalb auch keins, er nennt Termin, Betrag und Begründung (Grundlage der Vergleichsmiete).
 *
 *   mieterhoehung_berechnen  (lesen)      je Wohnung bzw. Objekt die Mietleiter Ist → zulässig (§ 558) → Ziel (Neuvermietung bzw.
 *                                         eigene Zielmiete), Termine verlangbar und wirksam, Summen, daneben der Stand der App
 *   mieterhoehung_eintragen  (schreiben)  eine Erhöhung in die Liste der Mieterhöhungen (Reiter Miete), mit Rückfrage alt und neu,
 *                                         Einmal-Token, Versionsprüfung. § 558: höchstens die zulässige Miete, frühestens wirksam ab
 *                                         dem Termin des Kerns.
 * Kundentexte ohne Gedankenstrich und Semikolon (Regel Kundentext Punkt und Komma).
 * ═══════════════════════════════════════════════════════════════════════════ */
const crypto = require('crypto');

const STANDARD = {
  query: (...a) => require('../../db/pool').query(...a),
  kerne: () => require('../rechenkerne').qcKerne(),
  qc: () => require('./quickcheck'),
  /* v6510d · Mietspiegel-Route wie die App: Gemeinde und Abfrage aus mcp/mietspiegel.js (Kern msMerkmalPaare/msFlaechePaare) */
  ags: async (d) => { const g = await require('./mietspiegel')._ags({ plz: d.plz }, d); return g ? g.ags : null; },
  msRoute: (userId, paare) => require('./mietspiegel').routeHolen(userId, paare),
  heute: () => new Date().toISOString().slice(0, 10),
  appLink: (ctx, w) => require('./integrationen').appLink(ctx, w)
};
let _deps = null;
function deps() { return _deps || STANDARD; }
function _setzeDeps(d) { _deps = d ? Object.assign({}, STANDARD, d) : null; }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function _json(w) { if (typeof w === 'string') { try { return JSON.parse(w); } catch (e) { return null; } } return w; }
function zahl(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  let s = String(v).replace(/\s|€|%/g, '');
  if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}
const r2 = (x) => (x == null || !Number.isFinite(Number(x)) ? null : Math.round(Number(x) * 100) / 100);
const MONAT = ['Jan', 'Feb', 'Mrz', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
function mmjj(ym) { return /^\d{4}-\d{2}/.test(ym || '') ? ym.slice(5, 7) + '/' + ym.slice(0, 4) : null; }
function datumDe(iso) { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? m[3] + '.' + m[2] + '.' + m[1] : ''; }
function eur(x) { return x == null ? 'nicht hinterlegt' : Number(x).toLocaleString('de-DE', { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + ' €'; }
function ohneStrich(t) { return String(t == null ? '' : t).replace(/\s*[–—]\s*/g, ', ').replace(/\s*;\s*/g, '. ').replace(/,\s*,/g, ','); }

async function _objekt(userId, id) {
  const r = await deps().query('SELECT id, seq_no, version, data FROM objects WHERE id = $1 AND user_id = $2', [id, userId]);
  if (!r.rowCount) return null;
  const z = r.rows[0];
  const d = _json(z.data) || {};
  return { id: z.id, objektnummer: z.seq_no || null, version: z.version, data: d };
}
function _adresse(d) { return [[d.str, d.hnr].filter(Boolean).join(' '), [d.plz, d.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ') || 'ohne Anschrift'; }
function _einheiten(d) {
  const m = _json(d._mfh);
  const l = m && Array.isArray(m.einheiten) ? m.einheiten : [];
  return l.filter((e) => e && (zahl(e.wfl) > 0 || zahl(e.ist) > 0));
}

/* ── Vergleichsmiete je Wohnungsgröße: die Mietspiegel-Route mit DERSELBEN Abfrage wie die App (nur freie Werte) ──
   v6510d · Bis v6510 lief das über den Weg des Quick-Checks (quickcheck.mietspiegelZu): ohne Ausstattung, Lage, Straße und Zu-/Abschläge
   der Wohnung, und die Fläche der Wohnung ging als Fläche des GANZEN Objekts (wfl_objekt) mit der Zahl der Wohnungen. Gemessen 07.12.2026
   an 2026-032 Wohnung 1: Rückfrage oben 654,00 € und Mittel 8,01 €/m², Brief der App 604,80 € und 6,95 €/m². Jetzt bildet der Kern
   (msMerkmalPaare, msFlaechePaare) die Abfrage für App und Connector. o = { ganz, einheiten_erfasst, faktor_ohne } */
async function _vglJe(ctx, d, wfl, cache, o) {
  o = o || {};
  const schl = Math.round((Number(wfl) || 0) * 100) / 100 + (o.ganz ? '|o' : '|e' + (o.einheiten_erfasst || 0)) + (o.gewerbe ? '|g' : '') + (o.angebot && o.angebot.qm > 0 ? '|a' + o.angebot.qm : '');
  if (cache[schl] !== undefined) return cache[schl];
  let out = null;
  try {
    const K = deps().kerne();
    const QA = K.QcAuswertung;
    const bj = parseInt(d.baujahr, 10);
    const ags = /^\d{5}$/.test(String(d.plz || '').trim()) ? await deps().ags(d) : null;
    if (ags && o.gewerbe) out = { qm: null, ags: ags };   /* Gewerbe: kein Mietspiegel, die App fragt die Route dafür nicht (nur die Gemeinde zählt) */
    else if (ags && bj > 1000 && wfl > 0) {
      const paare = require('./mietspiegel').routeAnfrage(d, { ags: ags, wfl: wfl, ganz: !!o.ganz, einheiten_erfasst: o.einheiten_erfasst || 0, faktor_ohne: o.faktor_ohne, angebot: o.angebot || null }, K.DpMietpotenzial);   /* v7400b · Angebotsmiete ohne Objekt */
      const z = { ags: ags, msRoh: await deps().msRoute(ctx.userId, paare) };
      const v = QA.vglAusMs(z.msRoh);
      if (v && v.qm > 0) {
        const wahl = String(d.ms_wahl || 'oben');
        const qm = wahl === 'mittel' && v.mittel > 0 ? r2(v.mittel) : v.qm;
        out = { qm: qm, mittel: v.mittel ? r2(v.mittel) : null, oben: r2(v.qm), herkunft: (wahl === 'mittel' && v.mittel > 0 ? String(v.herkunft || '').replace(/oberer (Spannenw|W)ert/, 'Mittelwert') : v.herkunft) || 'Mietspiegel',
          quelle_art: v.quelle_art, ziel_maximum: v.ziel || null, ags: z.ags || null };
      } else out = { qm: null, ags: z.ags || null };
    }
  } catch (e) { out = null; }
  cache[schl] = out;
  return out;
}

/** Eine Wohnung (bzw. das Objekt) → Mietleiter. e = { nr, lage, art, wfl, ist, status, mv_art, letzte, letzte_betrag, vgl_eigen, ziel_qm, ziel_bremse, ausnahme } */
function leiter(K, e, o) {
  const Km = K.DpMietpotenzial;
  const ist = zahl(e.ist) || 0, wfl = zahl(e.wfl) || 0, leer = e.status === 'leer' || !(ist > 0);
  const gewerbe = e.art === 'gewerbe';
  const vgl = e.vgl_eigen > 0 ? { qm: r2(e.vgl_eigen), herkunft: 'eigene Angabe (Tab Miete)', quelle_art: 'eigen' } : (o.vgl && o.vgl.qm > 0 ? o.vgl : null);
  const kapp = Km.kappungAus(K.kappDaten, o.ort, { heute: o.heute });
  let bremse = Km.mietpreisbremseAus(K.kappDaten, o.ort, { heute: o.heute });
  const bj = parseInt(o.baujahr, 10);
  if (bremse && bremse.gilt === true && bj >= 2015) bremse = Object.assign({}, bremse, { gilt: false, neubau: true, text: 'Mietpreisbremse gilt hier nicht: Erstbezug nach dem 01.10.2014 (Baujahr ' + bj + ', § 556f BGB)' });
  const x = { nr: e.nr || null, lage: e.lage || null, art: gewerbe ? 'gewerbe' : 'wohnen', wfl_m2: r2(wfl) || null, status: leer ? 'leer' : 'vermietet',
    ist_monat: leer ? 0 : r2(ist), ist_qm: !leer && wfl > 0 ? r2(ist / wfl) : null,
    vergleichsmiete: vgl ? { qm: vgl.qm, herkunft: vgl.herkunft, quelle_art: vgl.quelle_art || null, mittel: vgl.mittel > 0 ? vgl.mittel : undefined, oben: vgl.oben > 0 ? vgl.oben : undefined } : { qm: null, herkunft: 'nicht ermittelt (Anschrift, Baujahr und Fläche nötig)' },
    kappung: { pct: kapp.pct, text: ohneStrich(kapp.text), pruefen: !!kapp.pruefen }, mietpreisbremse: { gilt: bremse ? bremse.gilt : null, text: ohneStrich(bremse && bremse.text) } };
  /* Stufe 2 · zulässig nach § 558 (Kern zulaessig, mit Sperrfrist aus der letzten Erhöhung) */
  if (!leer && !gewerbe) {
    const z = Km.zulaessig({ ist: ist, wfl: wfl, vgl_qm: vgl ? vgl.qm : null, kappung_pct: kapp.pct, letzte: e.letzte || null, letzte_betrag: e.letzte_betrag || null,
      mv_art: e.mv_art || '', heute: o.heute });
    const t = z.termine || null;
    x.zulaessig = { monat: r2(z.miete_monat), qm: wfl > 0 ? r2(z.miete_monat / wfl) : null, plus_monat: r2(z.miete_monat - ist), plus_pct: r2(z.plus_pct),
      grund: z.grund, text: ohneStrich(z.grund_text), vergleichsmiete_fehlt: !!z.vgl_fehlt || undefined,
      verlangbar_ab: t ? t.verlangbar_ab : null, verlangbar_sofort: t ? !!t.verlangbar_sofort : null, wirksam_ab: t ? t.wirksam_ab : null,
      termin_text: t && z.miete_monat > ist + 0.01 ? 'verlangbar ' + (t.verlangbar_sofort ? 'ab sofort' : 'ab ' + mmjj(t.verlangbar_ab)) + ', wirksam ab ' + mmjj(t.wirksam_ab) + ' (' + t.norm + ')' : null,
      sperrfrist: z.sperrfrist === true || undefined, hinweise: (z.hinweise || []).map(ohneStrich),
      /* v7310 · Datum der letzten Erhöhung fehlt: der Kern nimmt die Sperrfrist als abgelaufen an (mhTermine letzte_fehlt), das wird Annahme */
      letzte_fehlt: t && t.letzte_fehlt === true && z.grund !== 'vertrag' ? true : undefined };
    /* v7380 · Zeitpunkt des Soll in Worten aus dem Kern: ab sofort, ab MM/JJJJ, oder nach 3 Jahren ohne Datum der letzten Erhöhung */
    if (t && z.miete_monat > ist + 0.01 && Km.sollZeitpunkt) x.zulaessig.zeitpunkt = Km.sollZeitpunkt(t, o.heute);
    /* v6460 · vorsichtig: dieselbe Rechnung des Kerns mit dem MITTELWERT des Mietspiegels (v7290: kein Urteil zur Durchsetzbarkeit). Nur Zusatz, die
       Grenze bleibt der Oberwert mit Kappungspfad (Investorensicht, mietanker.js v3343). Bei eigener Vergleichsmiete entfällt sie. */
    if (vgl && vgl.quelle_art !== 'eigen' && vgl.mittel > 0 && vgl.mittel < vgl.qm - 0.004) {
      const zm = Km.zulaessig({ ist: ist, wfl: wfl, vgl_qm: vgl.mittel, kappung_pct: kapp.pct, letzte: e.letzte || null, letzte_betrag: e.letzte_betrag || null, mv_art: e.mv_art || '', heute: o.heute });
      if (zm && zm.miete_monat != null) x.zulaessig_mittel = { monat: r2(zm.miete_monat), plus_monat: r2(Math.max(0, zm.miete_monat - ist)), vgl_qm: vgl.mittel,
        einordnung: 'Nur zum Vergleich. DealPilot rechnet als Investor mit dem Oberwert. Keine Aussage, was rechtlich durchsetzbar ist.' };   /* v7400 */
    }
  } else if (gewerbe) {
    x.zulaessig = { monat: leer ? null : r2(ist), grund: 'gewerbe', text: 'Gewerbemiete: §§ 558 und 559 BGB gelten nur für Wohnraum, Erhöhungen richten sich nach dem Vertrag.' };
  } else {
    x.zulaessig = { monat: null, grund: 'leer', text: 'Leer: keine Bestandsmiete, die Zielmiete gilt ab der Neuvermietung.' };
  }
  /* Stufe 3 · Ziel: eigene Zielmiete (zielmieteBremse, nie unter Ist), sonst das Maximum bei Neuvermietung (zielmieteVorschlag) */
  if (!gewerbe && wfl > 0) {
    let ziel = null;
    /* v7375 · eine eingetragene Zielmiete begrenzt der Kern wie die App (potenzial.js zielBremseFuer): ohne Bremse auf das Maximum
       bei Neuvermietung der Route (v7410: Oberwert × Faktor, Markt nur Einordnung), Faktor der Einstellung, nie unter
       der heutigen Miete. Bis v7375 fehlten neu_max_qm und faktor_ohne hier: zielbild_festlegen schrieb 8,40 €/m², die App kappte
       auf die heutige Miete (Lindenallee Whg. 1 604,80 gegen 545 €). zielbild.js liest dieselben Parameter (_zielParam). */
    const zmx = (vgl && vgl.ziel_maximum) || (o.vgl && o.vgl.ziel_maximum) || null;
    const zmB = zmx && zmx.bremse_gilt === false && zahl(zmx.neu_max_qm) > 0 ? zmx : null;
    const zielParam = { vgl_qm: vgl ? vgl.qm : null, bremse: bremse, ausnahme: e.ausnahme || '', faktor_ohne: o.faktorOhne > 0 ? o.faktorOhne : 1.2,
      neu_max_qm: zmB ? zahl(zmB.neu_max_qm) : null, neu_grundlage: zmB ? zmB.grundlage_neu || null : null, ist_qm: !leer && wfl > 0 ? ist / wfl : null };
    Object.defineProperty(x, '_zielParam', { value: zielParam, enumerable: false });
    if (zahl(e.ziel_qm) > 0) {
      const zb = Km.zielmieteBremse(Object.assign({}, zielParam, { ziel_qm: zahl(e.ziel_qm) }));
      if (zb && zb.qm > 0) ziel = { qm: r2(zb.qm), herkunft: 'eigene Zielmiete', text: ohneStrich(zb.text || ''), unter_ist: zb.unter_ist || undefined, gekappt: zb.gekappt || undefined };
      if (ziel) Object.defineProperty(ziel, '_qmRoh', { value: zb.qm, enumerable: false });   /* Monat ungerundet wie die App (zielQm × wfl) */
    }
    if (!ziel && vgl && vgl.ziel_maximum) {
      const v = Km.zielmieteVorschlag({ wfl: wfl, basis_qm: null, maximum: vgl.ziel_maximum, vermietet: !leer, art: 'wohnen' });
      if (v && v.qm > 0) ziel = { qm: r2(v.qm), herkunft: 'Vorschlag: rechtlich vertretbares Maximum bei Neuvermietung', text: ohneStrich(v.text || ''), bestand: ohneStrich(v.bestand || '') };
    }
    if (!ziel && vgl && vgl.qm > 0) {
      const f = bremse && bremse.gilt === true ? 1.1 : (o.faktorOhne > 0 ? o.faktorOhne : 1.2);
      ziel = { qm: r2(vgl.qm * f), herkunft: bremse && bremse.gilt === true ? 'Neuvermietung: Vergleichsmiete plus 10 % (§ 556d BGB)' : 'Neuvermietung: Vergleichsmiete × ' + String(f).replace('.', ',') + ' (Einstellung)', text: '' };
    }
    if (ziel) {
      /* v7380 · Ist ≤ Soll ≤ Zielbild aus dem Kern (zielbildReihe), für Vorschlag UND eigene Zielmiete, wie potenzial.js modell. Soll ist
         die eigene Soll-Angabe der Wohnung, sonst die zulässige Miete. neu_qm bleibt der Satz bei Neuvermietung (den schreibt zielbild_festlegen
         ins Feld, die App rechnet daraus dasselbe Zielbild). */
      const neuRoh = (ziel._qmRoh > 0 ? ziel._qmRoh : ziel.qm) * wfl;
      const sollW = !leer && zahl(e.soll) > 0 ? zahl(e.soll) : (x.zulaessig && x.zulaessig.monat > 0 ? x.zulaessig.monat : null);
      const zr = Km.zielbildReihe({ ist: ist, leer: leer, soll: sollW, neu: neuRoh });
      ziel.neu_qm = ziel.qm; ziel.neu_monat = r2(neuRoh);
      let monat = r2(zr.ziel != null ? zr.ziel : neuRoh);
      if (zr.ziel_angehoben) { ziel.qm = r2(zr.ziel / wfl); ziel.angehoben = true; ziel.text = ohneStrich((ziel.text ? ziel.text + '. ' : '') + zr.hinweise.join(' ')); }
      x.ziel = Object.assign({ monat: monat, plus_monat: r2(monat - (leer ? 0 : ist)), gilt: leer ? 'ab der Neuvermietung' : 'bei Mieterwechsel, bis dahin gilt die zulässige Miete' }, ziel);
      /* v7410 · Marcel 10.12.2026: „es muss hervorgehen was max geht und was der schnitt und die spanne ist“. Maximum aus der Route
         (Oberwert × Faktor bzw. + 10 %), Schnitt und Spanne aus der genauesten Quelle, Angebote nachrangig, nur als Einordnung (Kern neuMaximum, mietanker.js) */
      const nvR = zmx && zmx.neuvermietung ? zmx.neuvermietung : null;
      if (nvR) x.ziel.neuvermietung = { max_qm: nvR.max_qm, schnitt_qm: nvR.schnitt_qm, spanne: nvR.spanne || null, herkunft: nvR.herkunft || null, angebote: nvR.angebote || null,
        satz: ohneStrich(nvR.satz || ''), einordnung: nvR.einordnung ? ohneStrich(nvR.einordnung) : null, angebote_satz: nvR.angebote_satz ? ohneStrich(nvR.angebote_satz) : null };
    }
  }
  /* v6310 · Stand der nächsten Erhöhung je Vertragsart aus dem Kern (erhoehungStand), dieselbe Regel wie der Jahresabgleich der App:
     § 558 offen bei Luft, Staffel mit Termin und Betrag, Index mit Termin nach § 557b (die Höhe aus dem VPI rechnet nur die App),
     „ohne Erhöhung weiter“ (_mh_verzicht) bis zum gewählten Datum erledigt. */
  if (!leer && Km.erhoehungStand && e.vertrag) {
    const v = e.vertrag, zl = x.zulaessig || {};
    const st = Km.erhoehungStand({ mv_art: e.mv_art || '', heute: o.heute, ist: ist, liste: v.liste || [], verzicht: v.verzicht || null, letzte: v.letzte || null,
      staffel: v.staffel || null, index: null, s558: { luft: zl.plus_monat > 0.01 && zl.grund !== 'vertrag', auf: zl.monat, wirksam_ab: zl.wirksam_ab || null } });
    x.naechste_erhoehung = { art: st.art, stand: st.stand, erledigt: st.erledigt, termin: st.termin, neue_miete: st.auf, fehlt: st.fehlt.length ? st.fehlt : undefined,
      norm: st.norm, text: ohneStrich(st.text), ohne_erhoehung_bis: st.stand === 'verzichtet' ? st.termin : undefined };
  }
  return x;
}
/** v6310 · Eingaben für erhoehungStand aus einer Wohnung bzw. dem Objekt (gleiche Feldnamen) */
function _vertrag(q, liste, verzicht, heute) {
  const L = (Array.isArray(liste) ? liste : []).filter((x) => x && /^\d{4}-\d{2}-\d{2}$/.test(String(x.datum || ''))).sort((a, b) => (a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : 0));
  const l = L.filter((x) => x.datum <= heute && (!x.art || x.art === '558' || x.art === 'index' || x.art === 'staffel')).pop();
  const iso = (v) => (/^\d{4}-\d{2}-\d{2}/.test(String(v || '')) ? String(v).slice(0, 10) : null);
  return { liste: L, verzicht: verzicht && iso(verzicht.bis) ? verzicht : null, letzte: l ? l.datum : (iso(q.mv_letzte_erhoehung) || iso(q.mv_beginn)),
    staffel: { naechste: iso(q.mv_naechste_anpassung), wert: q.mv_erhoehung_wert, art: q.mv_erhoehung_art, rhythmus: q.mv_rhythmus_jahre, offen: q.mv_stufen_offen } };
}

/** Gespeicherter Stand der App (_potenzial.zusammenfassung), nur zum Vergleich */
function _appStand(d) {
  const p = _json(d._potenzial);
  const z = p && p.zusammenfassung;
  if (!z || !Array.isArray(z.wohnungen)) return null;
  return { stand: z.stand || null, wohnungen: z.wohnungen.map((w) => ({ nr: w.nr || null, ist: zahl(w.ist), soll: zahl(w.soll), ziel: zahl(w.ziel), soll_termin: w.soll_termin || null })) };
}

async function rechnen(ctx, id, nurNr) {
  const o = await _objekt(ctx.userId, id);
  if (!o) return null;
  return rechnenDaten(ctx, o, nurNr);
}
/** v7310 · dieselbe Mietleiter für Daten ohne gespeichertes Objekt (Quick-Check, gelesene Mieterliste, mcp/qcMieten.js).
    o = { id, objektnummer, data } im Format eines Objekts (data._mfh.einheiten wie die App). */
async function rechnenDaten(ctx, o, nurNr) {
  const d = o.data, K = deps().kerne(), heute = deps().heute();
  let faktorOhne = null; try { faktorOhne = await deps().qc()._deps().faktorOhne(ctx.userId); } catch (e) { faktorOhne = null; }
  const cache = {};
  const liste = _einheiten(d);
  const zeilen = [];
  const verz = d._mh_verzicht && typeof d._mh_verzicht === 'object' ? d._mh_verzicht : {};   /* v6310 */
  const mfhRoh = _json(d._mfh);
  const nE = K.DpMietpotenzial.msEinheitenZahl(mfhRoh && Array.isArray(mfhRoh.einheiten) ? mfhRoh.einheiten : []);   /* v6510d · wie die App */
  /* v7400b · Quick-Check ohne Objekt: die Angebotsmiete, die ihm vorliegt (Marktpreisindikation, QcAuswertung.angebotQm), geht wie
     ds2_marktmiete als Marktdurchschnitt (v7410 ohne Abschlag, nur Einordnung; mietspiegel.routeAnfrage, Kern marktQmNeu). Eine Marktmiete am
     Objekt geht vor. o.angebot = { qm } | undefined, nie gespeichert. */
  const angebot = o.angebot && Number(o.angebot.qm) > 0 ? { qm: Number(o.angebot.qm), einwohner: o.angebot.einwohner || null } : null;
  const basisOrt = async (wfl, ganz, gewerbe) => { const v = await _vglJe(ctx, d, wfl, cache, { ganz: ganz, einheiten_erfasst: nE, faktor_ohne: faktorOhne, gewerbe: !!gewerbe, angebot: angebot }); return { v: v, ort: v && v.ags ? { ags: v.ags } : { land: null, ort: d.ort || '' } }; };
  if (liste.length) {
    for (let i = 0; i < liste.length; i++) {
      const e = liste[i], nr = e.nr || String(i + 1);
      if (nurNr && String(nr) !== String(nurNr)) continue;
      const b = await basisOrt(zahl(e.wfl), false, e.art === 'gewerbe');
      zeilen.push(Object.assign(leiter(K, { nr: nr, lage: e.lage || null, art: e.art, wfl: e.wfl, ist: e.ist, status: e.status, mv_art: e.mv_art, letzte: e.mv_letzte_erhoehung,
        letzte_betrag: e.mv_letzte_erhoehung_betrag, vgl_eigen: zahl(e.vgl_qm), ziel_qm: e.ziel_qm, ausnahme: e.bremse_ausnahme,
        soll: e.soll,   /* v7380 · eigene Soll-Angabe der Wohnung für Ist ≤ Soll ≤ Zielbild */
        vertrag: _vertrag(e, e.erhoehungen, verz[String(nr)], heute) },
        { vgl: b.v, ort: b.ort, heute: heute, baujahr: d.baujahr, faktorOhne: faktorOhne }), { index: i }));
    }
  } else {
    const ist = zahl(d.nkm);
    const b = await basisOrt(zahl(d.wfl), true);
    zeilen.push(Object.assign(leiter(K, { nr: null, art: 'wohnen', wfl: d.wfl, ist: ist, status: ist > 0 ? 'vermietet' : 'leer', mv_art: d.mv_art, letzte: d.mv_letzte_erhoehung,
      letzte_betrag: d.mv_letzte_erhoehung_betrag, vgl_eigen: zahl(d.zb_vgl_qm), ziel_qm: d.zb_ziel_qm, ausnahme: d.zb_bremse_ausnahme,
      soll: zahl(d.zb_soll_qm) > 0 && zahl(d.wfl) > 0 ? zahl(d.zb_soll_qm) * zahl(d.wfl) : null,   /* v7380 */
      vertrag: _vertrag(d, d._erhoehungen, verz[''], heute) },
      { vgl: b.v, ort: b.ort, heute: heute, baujahr: d.baujahr, faktorOhne: faktorOhne }), { index: null }));
  }
  const s = (f) => r2(zeilen.reduce((a, z) => a + (f(z) || 0), 0));
  const summe = { ist_monat: s((z) => z.ist_monat), zulaessig_monat: s((z) => (z.zulaessig && z.zulaessig.monat != null ? z.zulaessig.monat : z.ist_monat)),
    ziel_monat: s((z) => (z.ziel ? z.ziel.monat : (z.zulaessig && z.zulaessig.monat != null ? z.zulaessig.monat : z.ist_monat))) };
  summe.plus_zulaessig_monat = r2(summe.zulaessig_monat - summe.ist_monat);
  summe.plus_ziel_monat = r2(summe.ziel_monat - summe.ist_monat);
  summe.plus_zulaessig_jahr = r2(summe.plus_zulaessig_monat * 12);
  return { o: o, zeilen: zeilen, summe: summe, mfh: liste.length > 0, heute: heute };
}

/* ── mieterhoehung_berechnen ─────────────────────────────────────────── */
async function mieterhoehung_berechnen(ctx, a) {
  a = a || {};
  if (!UUID.test(String(a.id || ''))) return { ok: false, art: 'mietleiter', hinweis: 'id ist keine Objekt-Kennung. Nimm die id aus objekte_liste.' };
  const r = await rechnen(ctx, a.id, a.einheit);
  if (!r) return { ok: false, art: 'mietleiter', gefunden: false, hinweis: 'Objekt nicht gefunden (nur eigene Objekte).' };
  if (ctx.merkeObjekt) ctx.merkeObjekt(r.o.id);
  if (!r.zeilen.length) return { ok: false, art: 'mietleiter', hinweis: 'Keine Wohnung mit der Nummer ' + a.einheit + '. Die Nummern stehen in einheiten_lesen.' };
  const d = r.o.data;
  const app = _appStand(d);
  const sofort = r.zeilen.filter((z) => z.zulaessig && z.zulaessig.plus_monat > 0.01 && z.zulaessig.verlangbar_sofort);
  const spaeter = r.zeilen.filter((z) => z.zulaessig && z.zulaessig.plus_monat > 0.01 && !z.zulaessig.verlangbar_sofort);
  return { ok: true, art: 'mietleiter', id: r.o.id, objektnummer: r.o.objektnummer || undefined, adresse: _adresse(d), objektart: d.objart || null, baujahr: zahl(d.baujahr) || null,
    stand: r.heute, wohnungen: r.zeilen, summe: r.summe,
    ohne_erhoehung_weiter: r.zeilen.filter((z) => z.naechste_erhoehung && z.naechste_erhoehung.stand === 'verzichtet').map((z) => ({ nr: z.nr, bis: z.naechste_erhoehung.termin })),   /* v6310 */
    jetzt_verlangbar: sofort.map((z) => ({ nr: z.nr, plus_monat: z.zulaessig.plus_monat, wirksam_ab: z.zulaessig.wirksam_ab })),
    spaeter_verlangbar: spaeter.map((z) => ({ nr: z.nr, plus_monat: z.zulaessig.plus_monat, verlangbar_ab: z.zulaessig.verlangbar_ab })),
    app_stand: app || undefined,
    hochrechnung: r.zeilen.some((z) => z.ziel && z.ziel.monat != null) ? require('./strategie').HOCHRECHNUNG : undefined,   /* v6450 · das Ziel bei Neuvermietung ist Hochrechnung als Investor */
    link: deps().appLink(ctx, { zu: '1', obj: r.o.id, reiter: 'miete' }),
    hinweis: 'Zahlen aus dem Rechenkern der App (Kappungsgrenze, Vergleichsmiete, Sperrfrist, Mietpreisbremse) mit den Angaben am Objekt. '
      + 'Eintragen einer Erhöhung: mieterhoehung_eintragen (Rückfrage mit alt und neu). Das Erhöhungsverlangen (Textform, Begründung mit dem Mietspiegel, '
      + '§ 558a BGB) erstellt mieterhoehung_schreiben als PDF in die Ablage (Rückfrage). Orientierung, keine Rechtsberatung. Beträge wörtlich übernehmen.' };
}

/* ── mieterhoehung_eintragen ─────────────────────────────────────────── */
const ARTEN = { '558': 'Erhöhung auf die Vergleichsmiete (§ 558 BGB)', '559': 'Modernisierungsumlage (§ 559 BGB)', staffel: 'Staffelmiete', index: 'Indexmiete', sonstig: 'sonstige Änderung' };
function _datum(v) {
  const s = String(v || '').trim();
  let m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  m = s.match(/^(\d{4})-(\d{2})$/); if (m) return s + '-01';
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null;
}
async function mieterhoehung_eintragen(ctx, a) {
  a = a || {};
  if (!UUID.test(String(a.id || ''))) return { ok: false, hinweis: 'id ist keine Objekt-Kennung. Nimm die id aus objekte_liste.' };
  const r = await rechnen(ctx, a.id, a.einheit);
  if (!r) return { ok: false, gefunden: false, hinweis: 'Objekt nicht gefunden (nur eigene Objekte).' };
  if (r.mfh && (a.einheit == null || a.einheit === '')) return { ok: false, bestaetigbar: false, hinweis: 'Das Objekt hat mehrere Wohnungen. Bitte die Wohnung (einheit, Nummer aus mieterhoehung_berechnen) angeben.' };
  const z = r.zeilen[0];
  if (!z) return { ok: false, bestaetigbar: false, hinweis: 'Keine Wohnung mit der Nummer ' + a.einheit + '.' };
  const art = ARTEN[a.art] ? a.art : '558';
  const auf = zahl(a.auf);
  if (!(auf > 0)) return { ok: false, bestaetigbar: false, hinweis: 'Bitte die neue Kaltmiete je Monat (auf) angeben.' };
  if (z.status === 'leer') return { ok: false, bestaetigbar: false, hinweis: 'Die Wohnung steht leer. Eine Mieterhöhung gibt es nur bei einem laufenden Mietvertrag, die Zielmiete gilt ab der Neuvermietung.' };
  const ist = z.ist_monat;
  if (auf <= ist + 0.004) return { ok: false, bestaetigbar: false, hinweis: 'Die neue Miete (' + eur(auf) + ') liegt nicht über der heutigen (' + eur(ist) + '). Nichts eingetragen.' };
  const zl = z.zulaessig || {};
  let datum = _datum(a.datum);
  if (a.datum && !datum) return { ok: false, bestaetigbar: false, hinweis: 'Datum bitte als TT.MM.JJJJ (der Tag, ab dem die neue Miete gilt).' };
  if (art === '558') {
    if (zl.grund === 'vertrag' || zl.grund === 'gewerbe') return { ok: false, bestaetigbar: false, hinweis: ohneStrich(zl.text) + ' Eine Erhöhung nach § 558 ist hier nicht möglich (art staffel, index oder sonstig angeben, wenn der Vertrag sie vorsieht).' };
    if (zl.monat != null && auf > zl.monat + 0.01) return { ok: false, bestaetigbar: false, zulaessig_monat: zl.monat,
      hinweis: 'Nach § 558 sind höchstens ' + eur(zl.monat) + ' im Monat zulässig (' + ohneStrich(zl.text) + '). Nichts eingetragen. Mit dem zulässigen Betrag erneut aufrufen.' };
    const frueh = zl.wirksam_ab ? zl.wirksam_ab + '-01' : null;
    if (!datum) datum = frueh;
    if (frueh && datum < frueh) return { ok: false, bestaetigbar: false, wirksam_ab: frueh,
      hinweis: 'Frühestens wirksam ab ' + datumDe(frueh) + ' (' + (zl.termin_text || 'Sperrfrist und Zugang') + '). Nichts eingetragen.' };
  }
  if (!datum) return { ok: false, bestaetigbar: false, hinweis: 'Bitte das Datum angeben, ab dem die neue Miete gilt.' };
  const kuenftig = datum > r.heute;
  const beleg = String(a.beleg || '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, 200)
    || (kuenftig ? 'geplant über DealPilot für Claude, Erhöhungsverlangen noch zu stellen' : 'eingetragen über DealPilot für Claude');
  const wo = r.mfh ? 'Wohnung ' + z.nr : 'Objekt';
  /* Versionsbindung: die Rückfrage merkt sich den Stand (_version, nur über bestaetigung.ausfuehren, nie aus dem Schema) */
  if (a._version != null && Number(a._version) !== Number(r.o.version)) return { ok: false, hinweis: 'Das Objekt wurde seit der Rückfrage geändert. Nichts gespeichert. Bitte neu berechnen und noch einmal fragen.' };
  const vorschau = { version: r.o.version, objekt: _adresse(r.o.data), objektnummer: r.o.objektnummer || undefined, wo: wo, art: ARTEN[art],
    alt: { miete_monat: ist }, neu: { miete_monat: r2(auf), wirksam_ab: datumDe(datum), plus_monat: r2(auf - ist), plus_pct: r2((auf / ist - 1) * 100) },
    zulaessig_monat: zl.monat != null ? zl.monat : undefined, geplant: kuenftig || undefined,
    erklaerung: kuenftig ? 'Mit Datum in der Zukunft steht die Erhöhung in der App unter geplant und zählt erst ab diesem Tag für Sperrfrist und Betrag.' : undefined };
  if (a.bestaetigt !== true) {
    return { ok: false, vorschau: vorschau, nicht_ausgefuehrt: true,
      bestaetigungsfrage: 'Soll DealPilot für ' + wo + ' (' + vorschau.objekt + ') die Mieterhöhung von ' + eur(ist) + ' auf ' + eur(auf) + ' im Monat ab ' + datumDe(datum)
        + ' in die Liste der Mieterhöhungen eintragen' + (kuenftig ? ' (als geplant)' : '') + '?' };
  }
  /* Schreiben: wie mieterhoehungen.js eintragAus, mit Versionsprüfung */
  const o = await _objekt(ctx.userId, a.id);
  if (!o || o.version !== r.o.version) return { ok: false, hinweis: 'Das Objekt wurde inzwischen geändert. Nichts gespeichert. Bitte neu berechnen und noch einmal fragen.' };
  const eintrag = { id: 'erh-' + datum.replace(/-/g, '') + '-' + crypto.randomBytes(2).toString('hex'), datum: datum, art: art, von: r2(ist), auf: r2(auf), beleg: beleg, am: new Date().toISOString(), quelle: 'mcp' };
  const daten = Object.assign({}, o.data);
  if (r.mfh) {
    const roh = daten._mfh, warString = typeof roh === 'string';
    const m = JSON.parse(JSON.stringify(_json(roh) || {}));
    const alle = Array.isArray(m.einheiten) ? m.einheiten : [];
    const ziel = alle.filter((e) => e && (zahl(e.wfl) > 0 || zahl(e.ist) > 0))[z.index];
    if (!ziel) return { ok: false, hinweis: 'Die Wohnung ließ sich nicht eindeutig finden. Nichts gespeichert.' };
    ziel.erhoehungen = (Array.isArray(ziel.erhoehungen) ? ziel.erhoehungen : []).concat([eintrag]);
    daten._mfh = warString ? JSON.stringify(m) : m;
  } else {
    daten._erhoehungen = (Array.isArray(daten._erhoehungen) ? daten._erhoehungen : []).concat([eintrag]);
  }
  const w = await deps().query('UPDATE objects SET data = $3::jsonb, updated_at = now(), version = version + 1 '
    + 'WHERE id = $1 AND user_id = $2 AND version = $4 AND kunden_freigabe_id IS NULL RETURNING version', [o.id, ctx.userId, JSON.stringify(daten), o.version]);
  if (!w.rowCount) return { ok: false, hinweis: 'Das Objekt wurde inzwischen geändert (oder ist ein schreibgeschützter Kundenstand). Nichts gespeichert.' };
  return { ok: true, art: 'mietleiter_eintrag', id: o.id, eingetragen: Object.assign({ wo: wo }, vorschau.neu, { art: ARTEN[art], geplant: kuenftig || undefined, beleg: beleg }),
    link: deps().appLink(ctx, { zu: '1', obj: o.id, reiter: 'miete' }),
    hinweis: 'Eingetragen in die Liste der Mieterhöhungen (Reiter Miete). ' + (kuenftig ? 'Bis ' + datumDe(datum) + ' steht sie dort unter geplant. ' : '')
      + 'Das Erhöhungsverlangen an den Mieter erstellt mieterhoehung_schreiben als PDF (Versand durch den Nutzer).' };
}

const ID = { type: 'string', description: 'Objekt-UUID aus objekte_liste' };
const WERKZEUGE = [
  { name: 'mieterhoehung_berechnen', stufe: 'lesen', fn: mieterhoehung_berechnen, titel: 'Mieterhöhung berechnen', ansicht: true,
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    beschreibung: 'Rechnet je Wohnung bzw. Objekt die Mietleiter wie die App: heutige Miete, zulässige Miete nach § 558 BGB (Kappungsgrenze aus der '
      + 'Landesverordnung, ortsübliche Vergleichsmiete aus Mietspiegel bzw. eigener Angabe, Sperrfrist aus der letzten Erhöhung, mit „verlangbar ab“ und '
      + '„wirksam ab“), Ziel bei Neuvermietung (Mietpreisbremse, eigene Zielmiete, nie unter der heutigen Miete) und die Summen, dazu den in der App '
      + 'gespeicherten Stand. Mit Ansicht (Mietleiter). Wann nehmen: „wie viel Miete darf ich erhöhen?“, „wann kann ich erhöhen?“, „Mietpotenzial '
      + 'von Objekt 5“. Wann nicht: alle Objekte im Jahr (portfolio_potenzial), nur den gespeicherten Stand lesen (potenzial_lesen).',
    parameter: { type: 'object', properties: { id: ID, einheit: { type: 'string', maxLength: 20, description: 'Nummer der Wohnung (nr), ohne Angabe alle' } },
      required: ['id'], additionalProperties: false } },
  { name: 'mieterhoehung_eintragen', stufe: 'schreiben', fn: mieterhoehung_eintragen, titel: 'Mieterhöhung eintragen',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    beschreibung: 'Trägt eine Mieterhöhung in die Liste der Mieterhöhungen des Objekts bzw. der Wohnung ein (Reiter Miete, dieselbe Liste wie in der App). '
      + 'Nach § 558 höchstens die zulässige Miete und frühestens zum Termin aus mieterhoehung_berechnen. Mit Datum in der Zukunft steht sie in der App '
      + 'unter geplant. Erster Aufruf nur Rückfrage mit alt und neu, eingetragen erst mit naechster_aufruf nach dem Ja. Schreibt kein Erhöhungsverlangen. '
      + 'Wann nehmen: „trag die Erhöhung von Wohnung 2 auf 650 Euro ab März ein“. Wann nicht: nur rechnen, wie viel geht (mieterhoehung_berechnen), Soll- oder Zielmiete ändern (felder_aendern).',
    parameter: { type: 'object', properties: { id: ID,
      einheit: { type: 'string', maxLength: 20, description: 'Nummer der Wohnung (bei mehreren Wohnungen Pflicht)' },
      auf: { type: ['number', 'string'], description: 'neue Kaltmiete je Monat in Euro' },
      datum: { type: 'string', maxLength: 10, description: 'ab wann die neue Miete gilt (TT.MM.JJJJ), ohne Angabe der früheste Termin nach § 558' },
      art: { type: 'string', enum: Object.keys(ARTEN), description: '558 (Vorgabe), 559, staffel, index, sonstig' },
      beleg: { type: 'string', maxLength: 200, description: 'Notiz, z. B. Verlangen vom 05.12.2026' } },
      required: ['id', 'auf'], additionalProperties: false } }
];

function registrieren(eigene) {
  WERKZEUGE.forEach((w) => { if (!eigene.some((x) => x.name === w.name)) eigene.push(w); });
  /* Vorschau ist das Werkzeug ohne bestaetigt, die Ausführung bekommt den Stand der Rückfrage (_version) mit: ändert jemand das Objekt
     dazwischen, wird nichts geschrieben (wie finanzierung_aendern, zweistufig mit Versionsprüfung). */
  require('./bestaetigung').VORSCHAU.mieterhoehung_eintragen = async (ctx, a, w) => {
    const x = Object.assign({}, a); delete x.bestaetigt; delete x.bestaetigung; delete x._version;
    const r = await w.fn(ctx, x);
    if (r && r.vorschau && r.bestaetigbar !== false && r.ok !== true) return { ergebnis: r, ausfuehren: Object.assign({}, x, { _version: r.vorschau.version }) };
    return { abbruch: r };
  };
}

module.exports = { rechnenDaten, WERKZEUGE, registrieren, mieterhoehung_berechnen, mieterhoehung_eintragen, leiter, rechnen, ARTEN, ohneStrich, _setzeDeps };
