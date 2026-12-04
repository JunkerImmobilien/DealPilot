'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcp/vorschlaege.js — v6070 · Fehlende Felder finden und Werte VORSCHLAGEN (nur belegte Ableitungen)
 *
 * Marcel 04.12.2026: „Wenn irgendwelche Felder fehlen, z. B. Bruttogrundfläche, möchte ich Claude sagen können: füll die
 * mal automatisch aus oder mach einen Vorschlag, was die Bruttogrundfläche ist, oder wir gehen in Interaktion, wenn das
 * z. B. Garagen wären, ‚das sind drei Garagen', und er kann es dann schätzen."
 *
 *   felder_fehlend  {id}                  welche Felder für Kennzahlen und Wertermittlung fehlen, je Feld wofür, ob DealPilot
 *                                         einen Vorschlag ableiten kann und welche Angabe des Nutzers dafür hilft (lesen)
 *   feld_vorschlag  {id, feld, angaben?}  rechnet einen Vorschlag, NUR über eine im Code belegte Ableitung (lesen, schreibt nie)
 *
 * Die Übernahme läuft über das vorhandene felder_aendern (services/mcp/weitere.js) mit Einmal-Bestätigung
 * (services/mcp/bestaetigung.js): feld_vorschlag liefert naechster_aufruf → felder_aendern zeigt alt → neu, erst das Ja des
 * Nutzers schreibt. Der Herkunftsvermerk geht als `herkunft` mit und landet am Objekt in `_dp_herkunft` (dasselbe Feld, in
 * das Sprechlauf und „BGF schätzen" ihre Herkunft schreiben, gelesen von Pilot-Analyse, PDF und Offerte).
 *
 * Belegte Ableitungen (sonst „kein Treffer heißt kein Wert", dann gezielte Rückfrage):
 *   bgf (Haus)      Wohnfläche × BGF/WF-Faktor der NHK-Gebäudeart, SW-RL-Entwurf 25.10.2011 Anl. 1 — die ECHTE Funktion
 *                   nhk2010.bgf() des Marktberichts, wörtlich gespiegelt nach backend/src/generated/mb-kerne/nhk2010.mjs
 *                   (Prüfsumme in tools/mcp-vorschlaege-pruefen.mjs). Ohne Gebäudeart kein Vorschlag (der Pauschalfaktor
 *                   1,55 der Funktion gilt nach ihrem eigenen Kommentar für Wohnungseigentum, nicht für Häuser).
 *   bgf (MFH)       dieselbe Funktion, Typ 4.1/4.2/4.3 aus der Zahl der Wohnungen (wie CrossCheckService _nhkTypWhg),
 *                   nur mit Standardstufe 3 bis 5
 *   bgf (Maße)      Außenmaße Länge × Breite × Grundrissebenen (DIN 277: BGF = Summe der Grundflächen aller Ebenen,
 *                   außen gemessen; Ebenen je NHK-Typ wie wgfzAbleitung: Keller + Vollgeschosse + Dachgeschoss)
 *   garagen_bgf_qm  NUR aus Maßen (Länge × Breite je Garage). nhk2010.js sachwert(): „Ohne Bruttogrundflaeche der Garage
 *                   wird NICHT geschaetzt. Die Zahl der Stellplaetze allein sagt nichts ueber die Flaeche." Eine Zahl
 *                   Garagen allein führt deshalb zur Rückfrage nach den Maßen, nie zu einer Schätzung.
 *   ETW             keine BGF-Näherung (CrossCheckService: Sachwert der Wohnung nur mit BGF, die EFH-Näherung wäre falsch)
 *   wgfz_objekt     leitet der Marktbericht selbst ab (umrechnung_wgfz.js wgfzAbleitung, Stufe N); hier keine zweite Rechnung
 *
 * Kein Werkzeug hier schreibt oder kostet. Jede Abfrage filtert auf ctx.userId.
 * Registriert über EINE Zeile in services/mcpWerkzeuge.js.
 * ═══════════════════════════════════════════════════════════════════════════ */
const path = require('path');
const { pathToFileURL } = require('url');
const { query } = require('../../db/pool');

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const OBJEKT_ID = { type: 'string', description: 'Objekt-UUID (36 Zeichen) aus objekte_liste. Nie erfinden.' };
const KENNUNG = 'Vorschlag (DealPilot-Ableitung), eigene Angabe genauer';

/* ── Kern des Marktberichts (wörtliche Spiegelung, ESM) ──────────────── */
const NHK_PFAD = path.join(__dirname, '..', '..', 'generated', 'mb-kerne', 'nhk2010.mjs');
let _nhk = null;
async function nhk() {
  if (!_nhk) _nhk = await import(pathToFileURL(NHK_PFAD).href);
  return _nhk;
}

/* ── Hilfen ───────────────────────────────────────────────────────────── */
function _json(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'object') return v;
  try { return JSON.parse(v); } catch (e) { return null; }
}
/** Zahl wie in der App gespeichert („140“, „64,58“, „64.58“, „1.234“) - der Punkt vor genau drei Ziffern ist Tausender. */
function zahl(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  let s = String(v).trim().replace(/[^\d.,-]/g, '');
  if (!s) return null;
  if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}
function _gefuellt(d, id) { const v = d[id]; return !(v == null || (typeof v === 'string' && v.trim() === '')); }
/** deutsche Zahl für Text und Feld (Komma, ohne Tausenderpunkt im Feld) */
function _feldWert(x) { const r = Math.round(x * 100) / 100; return String(r).replace('.', ','); }
function _de(x, st) { return Number(x).toLocaleString('de-DE', { minimumFractionDigits: st || 0, maximumFractionDigits: st == null ? 2 : st }); }
function _label(id) { try { const f = require('../fuehrungService').feld(id); return (f && f.label ? String(f.label) : id).replace(/&auml;/g, 'ä').replace(/&szlig;/g, 'ß'); } catch (e) { return id; } }

async function _objekt(userId, id) {
  if (!UUID.test(String(id || ''))) return null;
  const r = await query('SELECT id, seq_no, data FROM objects WHERE id = $1 AND user_id = $2', [id, userId]);
  if (!r.rowCount) return null;
  return { id: r.rows[0].id, seq_no: r.rows[0].seq_no, d: _json(r.rows[0].data) || {} };
}
function _nichtGefunden() { return { ok: false, gefunden: false, hinweis: 'Objekt nicht gefunden. Nimm die id aus objekte_liste (nur eigene Objekte).' }; }
function _adresse(d) {
  return [d.str, d.hnr].filter(Boolean).join(' ') + (d.plz || d.ort ? ', ' + [d.plz, d.ort].filter(Boolean).join(' ') : '');
}

/* Objektart wie DealPilotObjectMapper (EFH/ZFH/DHH/RH = Haus, MFH, ETW, sonst Gewerbe/anderes) */
function artVon(d) {
  const t = String(d.objart || d.objektart || '').toUpperCase().trim();
  if (/^(EFH|ZFH|DHH|RH)$/.test(t)) return { art: t, gruppe: 'haus' };
  if (t === 'MFH') return { art: t, gruppe: 'mfh' };
  if (t === 'ETW') return { art: t, gruppe: 'etw' };
  if (!t) return { art: null, gruppe: null };
  return { art: t, gruppe: 'anderes' };
}

/* ── Gebäudeart NHK 2010 (Haus) aus Objektfeldern und Nutzerangaben ──── */
function _jaNein(v) {
  if (v === true || v === false) return v;
  const s = String(v == null ? '' : v).toLowerCase().trim();
  if (/^(ja|true|1|vorhanden|unterkellert|ausgebaut)$/.test(s)) return true;
  if (/^(nein|false|0|kein|keiner|keine|nicht)$/.test(s)) return false;
  return null;
}
function _hausform(v) {
  const s = String(v == null ? '' : v).toLowerCase();
  if (/^[123]$/.test(s.trim())) return s.trim();
  if (/frei|einzel/.test(s)) return '1';   /* vor „end“: freistEHEND */
  if (/mittel/.test(s)) return '3';
  if (/doppel|end/.test(s)) return '2';
  return null;
}
function _dach(v) {
  const s = String(v == null ? '' : v).toLowerCase();
  if (/^[123]$/.test(s.trim())) return s.trim();
  if (/flach/.test(s)) return '3';
  if (/nicht/.test(s)) return '2';
  if (/ausgebaut|voll/.test(s)) return '1';
  return null;
}
/**
 * Gebäudeart aus dem Objekt, ergänzt um Nutzerangaben. → { haus, geschosse, dach, typ, aus_angaben: {feld: wert}, fehlt: [] }
 * angaben: nhk_haus|hausform, nhk_geschosse | keller + (vollgeschosse|geschosse|obergeschoss), nhk_dach | dach | dachgeschoss_ausgebaut + flachdach
 */
function gebaeudeart(d, ang) {
  ang = ang || {};
  const aus = {}, fehlt = [];
  let haus = d.nhk_haus != null && d.nhk_haus !== '' ? String(d.nhk_haus) : null;
  if (!haus) {
    const h = _hausform(ang.nhk_haus != null ? ang.nhk_haus : ang.hausform);
    if (h) { haus = h; aus.nhk_haus = h; }
    else if (/^DHH$/i.test(String(d.objart || ''))) haus = '2';   /* wie DealPilotObjectMapper D3: Doppelhaushälfte = Hausform 2 */
    else fehlt.push('hausform');
  }
  let gs = d.nhk_geschosse != null && d.nhk_geschosse !== '' ? String(d.nhk_geschosse) : null;
  if (!gs) {
    if (ang.nhk_geschosse != null && /^[0-3]$/.test(String(ang.nhk_geschosse))) { gs = String(ang.nhk_geschosse); aus.nhk_geschosse = gs; }
    else {
      const keller = _jaNein(ang.keller);
      let voll = zahl(ang.vollgeschosse != null ? ang.vollgeschosse : ang.geschosse);
      if (voll == null && ang.obergeschoss != null) { const og = _jaNein(ang.obergeschoss); if (og != null) voll = og ? 2 : 1; }
      if (voll != null && !(voll === 1 || voll === 2)) return { zuViele: true, fehlt: [] };
      if (keller != null && voll != null) { gs = String(keller ? (voll === 2 ? 1 : 0) : (voll === 2 ? 3 : 2)); aus.nhk_geschosse = gs; }
      else { if (keller == null) fehlt.push('keller'); if (voll == null) fehlt.push('vollgeschosse'); }
    }
  }
  let dach = d.nhk_dach != null && d.nhk_dach !== '' ? String(d.nhk_dach) : null;
  if (!dach) {
    let x = _dach(ang.nhk_dach != null ? ang.nhk_dach : ang.dach);
    if (!x && _jaNein(ang.flachdach) === true) x = '3';
    if (!x && ang.dachgeschoss_ausgebaut != null) { const j = _jaNein(ang.dachgeschoss_ausgebaut); if (j != null) x = j ? '1' : '2'; }
    if (x) { dach = x; aus.nhk_dach = x; } else fehlt.push('dach');
  }
  const typ = haus && gs != null && dach ? haus + '.' + gs + dach : null;
  return { haus, geschosse: gs, dach, typ, aus_angaben: aus, fehlt: Array.from(new Set(fehlt)) };
}
/* Grundrissebenen je NHK-Typ, wie umrechnung_wgfz.js wgfzAbleitung (Keller + Vollgeschosse + Dachgeschoss bei Steildach) */
function ebenenVon(typ) {
  const m = String(typ || '').match(/^([123])\.([0-3])([1-3])$/);
  if (!m) return null;
  const gs = Number(m[2]), dach = Number(m[3]);
  const keller = gs === 0 || gs === 1 ? 1 : 0, voll = gs === 1 || gs === 3 ? 2 : 1, steil = dach === 1 || dach === 2 ? 1 : 0;
  return { ebenen: keller + voll + steil, keller, voll, steil };
}
const _TYP_TEXT = { haus: { 1: 'freistehend', 2: 'Doppel-/Reihenendhaus', 3: 'Reihenmittelhaus' },
  gs: { 0: 'Keller und Erdgeschoss', 1: 'Keller, Erd- und Obergeschoss', 2: 'Erdgeschoss ohne Keller', 3: 'Erd- und Obergeschoss ohne Keller' },
  dach: { 1: 'Dachgeschoss ausgebaut', 2: 'Dachgeschoss nicht ausgebaut', 3: 'Flachdach' } };
function typText(typ) {
  const m = String(typ || '').match(/^([123])\.([0-3])([1-3])$/);
  return m ? 'Typ ' + typ + ' (' + _TYP_TEXT.haus[m[1]] + ', ' + _TYP_TEXT.gs[m[2]] + ', ' + _TYP_TEXT.dach[m[3]] + ')' : 'Typ ' + typ;
}
/* MFH: Typ aus der Zahl der Wohnungen (CrossCheckService _nhkTypWhg, Anlage 4 ImmoWertV: 4.1 bis 6, 4.2 bis 20, 4.3 darüber) */
function mfhTyp(we) { return we > 20 ? '4.3' : (we > 6 ? '4.2' : '4.1'); }

/* Frage-Texte für fehlende Angaben */
const FRAGE = {
  wohnflaeche: 'Wie groß ist die Wohnfläche in m²?',
  hausform: 'Ist das Haus freistehend, ein Doppel- oder Reihenendhaus oder ein Reihenmittelhaus?',
  keller: 'Ist das Haus unterkellert?',
  vollgeschosse: 'Hat es nur ein Erdgeschoss oder Erd- und Obergeschoss (Vollgeschosse ohne Dach)?',
  dach: 'Ist das Dachgeschoss ausgebaut, nicht ausgebaut oder hat das Haus ein Flachdach?',
  einheiten: 'Wie viele Wohnungen hat das Haus?',
  standardstufe: 'Welche Standardstufe hat das Gebäude (3 Standard, 4 gehoben, 5 stark gehoben)?',
  masse: 'Wie lang und wie breit ist das Gebäude außen (in Metern)?',
  garagen_masse: 'Wie lang und wie breit ist jede Garage außen (in Metern)? Sind alle gleich groß?'
};
function _angabeName(k) {
  return { wohnflaeche: 'wohnflaeche', hausform: 'hausform', keller: 'keller', vollgeschosse: 'vollgeschosse', dach: 'dach',
    einheiten: 'einheiten', standardstufe: 'standardstufe' }[k] || k;
}

/* ══ feld_vorschlag ══════════════════════════════════════════════════════ */
const ABLEITBAR = ['bgf', 'garagen_bgf_qm', 'wgfz_objekt'];

function _uebernahme(o, felder, herkunft) {
  return { name: 'felder_aendern', arguments: { id: o.id, felder: felder, herkunft: herkunft } };
}
function _herkunftText(t) { return String(t).slice(0, 160); }

async function _bgfVorschlag(o, ang) {
  const d = o.d, { art, gruppe } = artVon(d);
  const alt = _gefuellt(d, 'bgf') ? d.bgf : null;
  const basis = { feld: 'bgf', label: _label('bgf'), steht_auf: alt };
  /* Maße: Länge × Breite × Ebenen (gilt für jedes Haus und jedes MFH, wenn der Nutzer die Außenmaße nennt) */
  const L = zahl(ang.laenge_m), B = zahl(ang.breite_m);
  if (L != null || B != null) {
    if (!(L > 2 && L <= 200 && B > 2 && B <= 200)) {
      return Object.assign(basis, { ok: false, kein_wert: true, rueckfrage: [FRAGE.masse],
        hinweis: 'Länge und Breite in Metern (je über 2 und bis 200 m) angeben, außen gemessen.' });
    }
    let ebenen = zahl(ang.ebenen), ebWeg = 'genannt';
    const g = gebaeudeart(d, ang);
    if (ebenen == null && g.typ) { const e = ebenenVon(g.typ); if (e) { ebenen = e.ebenen; ebWeg = 'aus ' + typText(g.typ); } }
    if (!(ebenen >= 1 && ebenen <= 12) || Math.round(ebenen) !== ebenen) {
      return Object.assign(basis, { ok: false, kein_wert: true,
        rueckfrage: ['Wie viele Grundrissebenen hat das Gebäude (Keller, jedes Vollgeschoss und das Dachgeschoss zählen je einmal, ein Flachdach nicht)?'],
        naechster_vorschlag: { name: 'feld_vorschlag', arguments: { id: o.id, feld: 'bgf', angaben: Object.assign({}, ang, { ebenen: '<Zahl>' }) } },
        hinweis: 'Ohne die Zahl der Ebenen lässt sich aus den Außenmaßen keine BGF rechnen.' });
    }
    const wert = Math.round(L * B * ebenen * 100) / 100;
    const felder = { bgf: _feldWert(wert) };
    Object.assign(felder, Object.fromEntries(Object.entries(g.aus_angaben || {}).filter(([k]) => !_gefuellt(d, k))));
    const rechenweg = _de(L) + ' m × ' + _de(B) + ' m × ' + ebenen + ' Ebene' + (ebenen > 1 ? 'n' : '') + ' = ' + _de(wert) + ' m² BGF';
    return Object.assign(basis, { ok: true, vorschlag: wert, einheit: 'm²', rechenweg: rechenweg,
      ableitung: 'Bruttogrundfläche nach DIN 277: Summe der Grundflächen aller Grundrissebenen, außen gemessen (Ebenen ' + ebWeg + ')',
      quelle: 'DIN 277, wie NHK 2010 die BGF definiert', spanne: null,
      kennzeichnung: 'Rechnung aus deinen Außenmaßen (DealPilot-Ableitung), Aufmaß oder Bauzeichnung genauer',
      hinweis_genauer: 'Vorsprünge, Erker und unterschiedlich große Geschosse sind so nicht erfasst. Die Bauzeichnung (Flächenberechnung) ist genauer.',
      naechster_aufruf: _uebernahme(o, felder, { bgf: _herkunftText('Vorschlag DealPilot-Ableitung: ' + rechenweg + ' (DIN 277, Außenmaße), über Claude übernommen') }) });
  }

  if (gruppe === 'etw') {
    return Object.assign(basis, { ok: false, kein_wert: true, grund: 'etw_ohne_naeherung',
      rueckfrage: ['Steht die Bruttogrundfläche in der Teilungserklärung, im Aufteilungsplan oder in einer Flächenberechnung?'],
      hinweis: 'Für eine Eigentumswohnung gibt es keine belegte Näherung der BGF aus der Wohnfläche: der Marktbericht rechnet den Sachwert '
        + 'einer Wohnung nur mit eingetragener BGF (eine Näherung über Haus-Faktoren wäre dort falsch). Kein Vorschlag. Die BGF bitte aus den Unterlagen.' });
  }
  if (gruppe !== 'haus' && gruppe !== 'mfh') {
    return Object.assign(basis, { ok: false, kein_wert: true, grund: 'objektart',
      rueckfrage: gruppe ? [FRAGE.masse + ' Und wie viele Grundrissebenen hat es?'] : ['Welche Objektart ist es (EFH, ZFH, DHH, RH, MFH oder ETW)?'],
      hinweis: gruppe ? 'Für diese Objektart (' + art + ') gibt es keine belegte BGF-Näherung aus der Wohnfläche. Ein Vorschlag geht nur aus den Außenmaßen '
        + '(laenge_m, breite_m, ebenen).' : 'Ohne Objektart kein Vorschlag.' });
  }
  const wfl = zahl(ang.wohnflaeche != null ? ang.wohnflaeche : d.wfl);
  const fehlt = [];
  if (!(wfl > 0)) fehlt.push('wohnflaeche');
  const N = await nhk();
  let typ = null, st = null, g = null, felderExtra = {};
  if (gruppe === 'haus') {
    g = gebaeudeart(d, ang);
    if (g.zuViele) {
      return Object.assign(basis, { ok: false, kein_wert: true, grund: 'mehr_als_zwei_vollgeschosse',
        rueckfrage: [FRAGE.masse + ' Und wie viele Grundrissebenen hat es?'],
        hinweis: 'Die NHK-2010-Typen der Häuser führen höchstens Erd- und Obergeschoss. Für mehr Vollgeschosse gibt es keinen belegten Faktor. '
          + 'Ein Vorschlag geht dann nur aus den Außenmaßen (laenge_m, breite_m, ebenen).' });
    }
    fehlt.push(...g.fehlt);
    typ = g.typ;
    felderExtra = Object.fromEntries(Object.entries(g.aus_angaben).filter(([k]) => !_gefuellt(d, k)));
  } else {
    const we = zahl(ang.einheiten != null ? ang.einheiten : d.einheiten);
    st = zahl(ang.standardstufe != null ? ang.standardstufe : d.standardstufe);
    if (!(we >= 1)) fehlt.push('einheiten');
    if (st == null) fehlt.push('standardstufe');
    else if (!(st === 3 || st === 4 || st === 5)) {
      return Object.assign(basis, { ok: false, kein_wert: true, grund: 'standardstufe_ausserhalb',
        rueckfrage: [FRAGE.masse + ' Und wie viele Grundrissebenen hat es?'],
        hinweis: 'Die belegten Faktoren für Mehrfamilienhäuser (SW-RL Anl. 1) gibt es nur für die Standardstufen 3 bis 5. Für Stufe ' + _de(st)
          + ' kein Vorschlag aus der Wohnfläche. Er geht aus den Außenmaßen (laenge_m, breite_m, ebenen).' });
    }
    if (we >= 1) typ = mfhTyp(we);
    if (ang.einheiten != null && !_gefuellt(d, 'einheiten') && we >= 1) felderExtra.einheiten = String(Math.round(we));
    if (ang.standardstufe != null && !_gefuellt(d, 'standardstufe') && st != null) felderExtra.standardstufe = String(st);
  }
  if (fehlt.length) {
    const ff = fehlt.filter((k, i) => fehlt.indexOf(k) === i);
    return Object.assign(basis, { ok: false, kein_wert: true, rueckfrage: ff.map((k) => FRAGE[k]).filter(Boolean),
      fehlende_angaben: ff,
      naechster_vorschlag: { name: 'feld_vorschlag', arguments: { id: o.id, feld: 'bgf',
        angaben: Object.assign({}, ang, Object.fromEntries(ff.map((k) => [_angabeName(k), '<Antwort des Nutzers>']))) } },
      alternative: 'Oder die Außenmaße nennen: angaben { laenge_m, breite_m, ebenen }.',
      hinweis: 'Für den belegten Faktor (SW-RL Anl. 1 je NHK-Gebäudeart) fehlen Angaben. Frag den Nutzer genau diese Punkte und rufe '
        + 'feld_vorschlag mit seinen Antworten in angaben erneut auf. Nicht selbst schätzen.' });
  }
  const r = N.bgf({ wohnflaeche_qm: wfl, nhk_typ: typ, standardstufe: st, objektart: gruppe === 'mfh' ? 'mfh' : art });
  if (!(r && r.wert > 0 && r.faktor)) {
    return Object.assign(basis, { ok: false, kein_wert: true, rueckfrage: [FRAGE.masse + ' Und wie viele Grundrissebenen hat es?'],
      hinweis: 'Für diese Angaben liefert der Rechenkern keinen belegten Faktor. Kein Vorschlag. Er geht aus den Außenmaßen.' });
  }
  const felder = Object.assign({ bgf: String(r.wert) }, felderExtra);
  if (ang.wohnflaeche != null && !_gefuellt(d, 'wfl')) felder.wfl = _feldWert(wfl);
  const typTxt = gruppe === 'haus' ? typText(typ) : 'Typ ' + typ + ', Standardstufe ' + st;
  const rechenweg = _de(wfl) + ' m² Wohnfläche × ' + _de(r.faktor) + ' (BGF je m² Wohnfläche, ' + typTxt + ') = ' + _de(r.wert, 0) + ' m² BGF';
  let spanne = null, spanneText = null;
  if (gruppe === 'haus' && g && g.dach === '2') {
    /* Nicht ausgebautes Dachgeschoss: dieselbe Hausform mit ausgebautem Dach zum Vergleich (beide belegt), keine erfundene Spanne */
    const r1 = N.bgf({ wohnflaeche_qm: wfl, nhk_typ: g.haus + '.' + g.geschosse + '1' });
    if (r1 && r1.wert > 0) { spanne = [Math.min(r.wert, r1.wert), Math.max(r.wert, r1.wert)];
      spanneText = 'Wäre das Dachgeschoss ausgebaut (Typ ' + g.haus + '.' + g.geschosse + '1), ergäbe sich ' + _de(r1.wert, 0) + ' m².'; }
  }
  return Object.assign(basis, { ok: true, vorschlag: r.wert, einheit: 'm²', rechenweg: rechenweg,
    ableitung: 'Bruttogrundfläche aus der Wohnfläche über den Faktor der NHK-Gebäudeart (Mittelwert der NHK-2010-Stichprobe), dieselbe Funktion, '
      + 'mit der der Marktbericht rechnet, wenn die BGF fehlt',
    quelle: 'SW-RL-Entwurf 25.10.2011, Anlage 1 (Merkmale der NHK-Objekte)' + (gruppe === 'haus' && g.haus !== '1' ? ', Faktor vom freistehenden Typ übertragen' : ''),
    kennzeichnung: KENNUNG, spanne: spanne, spanne_hinweis: spanneText || 'Der Faktor ist ein Mittelwert der Stichprobe, eine belegte Spanne gibt es dazu nicht.',
    hinweis_genauer: 'Aufmaß oder Flächenberechnung aus der Bauakte (DIN 277) sind genauer. Mit Außenmaßen rechnet feld_vorschlag genauer (laenge_m, breite_m).',
    /* v6070a · Herkunft in Kurzform (der volle Rechenweg sprengte die 160 Zeichen, „= 322 m² B“), voller Rechenweg bleibt in der Antwort */
    naechster_aufruf: _uebernahme(o, felder, { bgf: _herkunftText('Vorschlag DealPilot-Ableitung: ' + _de(wfl) + ' m² Wohnfläche × ' + _de(r.faktor)
      + ' (Typ ' + typ + (gruppe === 'mfh' ? ', Stufe ' + st : '') + ') = ' + _de(r.wert, 0) + ' m² BGF, SW-RL Anl. 1, über Claude übernommen') }) });
}

function _garagenVorschlag(o, ang) {
  const d = o.d;
  const alt = _gefuellt(d, 'garagen_bgf_qm') ? d.garagen_bgf_qm : null;
  const basis = { feld: 'garagen_bgf_qm', label: _label('garagen_bgf_qm'), steht_auf: alt };
  let anzahl = zahl(ang.garagen != null ? ang.garagen : (ang.anzahl != null ? ang.anzahl : d.garagen));
  const liste = Array.isArray(ang.garagen_masse) ? ang.garagen_masse : null;
  let teile = [];
  if (liste && liste.length) {
    teile = liste.slice(0, 20).map((x) => ({ L: zahl(x && x.laenge_m), B: zahl(x && x.breite_m) }));
    if (anzahl == null) anzahl = teile.length;
  } else if (ang.laenge_m != null || ang.breite_m != null) {
    const L = zahl(ang.laenge_m), B = zahl(ang.breite_m);
    const n = anzahl != null ? anzahl : 1;
    if (n >= 1 && n <= 20 && Math.round(n) === n) for (let i = 0; i < n; i++) teile.push({ L, B });
  }
  const frageAnzahl = 'Wie viele Garagen (oder Carports) gehören zum Objekt?';
  if (!teile.length) {
    const fr = [];
    if (!(anzahl >= 1)) fr.push(frageAnzahl);
    fr.push(FRAGE.garagen_masse);
    return Object.assign(basis, { ok: false, kein_wert: true, grund: 'masse_fehlen', anzahl_genannt: anzahl >= 1 ? anzahl : null,
      rueckfrage: fr,
      naechster_vorschlag: { name: 'feld_vorschlag', arguments: { id: o.id, feld: 'garagen_bgf_qm',
        angaben: { garagen: anzahl >= 1 ? anzahl : '<Anzahl>', laenge_m: '<Meter>', breite_m: '<Meter>' } } },
      alternative: 'Bei unterschiedlich großen Garagen: angaben { garagen_masse: [ { laenge_m, breite_m }, … ] }.',
      hinweis: 'Aus der Zahl der Garagen allein schätzt DealPilot keine Fläche: der Sachwert-Kern (NHK 2010, Gebäudeart 14.1) rechnet die Garage '
        + 'nur mit ihrer Bruttogrundfläche, und eine typische Garagengröße ist nirgends belegt. Frag den Nutzer nach den Außenmaßen je Garage. '
        + 'Nicht selbst schätzen.' });
  }
  if (!(anzahl >= 1 && anzahl <= 20 && Math.round(anzahl) === anzahl)) {
    return Object.assign(basis, { ok: false, kein_wert: true, rueckfrage: [frageAnzahl], hinweis: 'Die Zahl der Garagen (1 bis 20) angeben.' });
  }
  if (teile.length !== anzahl) {
    return Object.assign(basis, { ok: false, kein_wert: true, rueckfrage: ['Für jede der ' + anzahl + ' Garagen Länge und Breite nennen (oder sagen, dass alle gleich groß sind).'],
      hinweis: 'Es sind ' + anzahl + ' Garagen genannt, aber Maße für ' + teile.length + '.' });
  }
  if (teile.some((t) => !(t.L >= 2 && t.L <= 30 && t.B >= 1.5 && t.B <= 30))) {
    return Object.assign(basis, { ok: false, kein_wert: true, rueckfrage: [FRAGE.garagen_masse],
      hinweis: 'Je Garage Länge 2 bis 30 m und Breite 1,5 bis 30 m, außen gemessen.' });
  }
  const flaechen = teile.map((t) => Math.round(t.L * t.B * 100) / 100);
  const wert = Math.round(flaechen.reduce((s, x) => s + x, 0) * 100) / 100;
  const gleich = teile.every((t) => t.L === teile[0].L && t.B === teile[0].B);
  const rechenweg = gleich
    ? anzahl + ' × ' + _de(teile[0].L) + ' m × ' + _de(teile[0].B) + ' m = ' + _de(wert) + ' m² BGF'
    : teile.map((t) => _de(t.L) + ' × ' + _de(t.B)).join(' + ') + ' = ' + _de(wert) + ' m² BGF';
  const felder = { garagen_bgf_qm: _feldWert(wert) };
  if (!_gefuellt(d, 'garagen')) felder.garagen = String(anzahl);
  return Object.assign(basis, { ok: true, vorschlag: wert, einheit: 'm²', rechenweg: rechenweg,
    ableitung: 'Bruttogrundfläche der Garagen aus den Außenmaßen (eine Ebene je Garage, DIN 277)',
    quelle: 'DIN 277 (Außenmaße), Kostenkennwert danach NHK 2010 Gebäudeart 14.1 je m² BGF', spanne: null,
    kennzeichnung: 'Rechnung aus deinen Maßen (DealPilot-Ableitung), Aufmaß genauer',
    hinweis_genauer: 'Mit Standardstufe der Garage (garagen_stufe: 3 Fertiggarage, 4 massiv, 5 massiv mit besonderer Ausführung) rechnet der Sachwert genauer. '
      + 'Ohne Angabe nimmt der Marktbericht Stufe 3.',
    naechster_aufruf: _uebernahme(o, felder, { garagen_bgf_qm: _herkunftText('Vorschlag DealPilot-Ableitung: '
      + (gleich ? rechenweg : anzahl + ' Garagen nach Maßen = ' + _de(wert) + ' m² BGF') + ' (Außenmaße), über Claude übernommen') }) });
}

function _wgfzHinweis(o) {
  const d = o.d, { gruppe } = artVon(d);
  return { feld: 'wgfz_objekt', label: _label('wgfz_objekt'), steht_auf: _gefuellt(d, 'wgfz_objekt') ? d.wgfz_objekt : null,
    ok: false, kein_wert: true, grund: 'leitet_der_bericht_ab',
    rueckfrage: ['Steht die wertrelevante Geschossflächenzahl (WGFZ) im Bebauungsplan oder im Bauantrag?'],
    hinweis: gruppe === 'etw'
      ? 'Bei einer Eigentumswohnung leitet DealPilot die WGFZ nicht ab (es fehlen die Flächen des ganzen Gebäudes). Nur die eigene Angabe hilft.'
      : 'Hier rechnet DealPilot keinen zweiten Wert: fehlt die WGFZ, leitet der Marktbericht sie selbst ab (aus Grundstücksfläche und BGF bzw. '
        + 'Wohnfläche und Gebäudeart, Stufe N, im Bericht gekennzeichnet), und nur dort, wo die Richtwertzone eine GFZ führt. Für die Ableitung helfen '
        + 'Grundstücksfläche (gsfl), BGF (feld_vorschlag bgf) und Gebäudeart. Die eigene Angabe aus dem Bebauungsplan ist genauer.' };
}

async function feld_vorschlag(ctx, a) {
  a = a || {};
  const o = await _objekt(ctx.userId, a.id);
  if (!o) return _nichtGefunden();
  ctx.merkeObjekt(o.id);
  const feld = String(a.feld || '').trim();
  const ang = a.angaben && typeof a.angaben === 'object' && !Array.isArray(a.angaben) ? a.angaben : {};
  let r;
  if (feld === 'bgf') r = await _bgfVorschlag(o, ang);
  else if (feld === 'garagen_bgf_qm') r = _garagenVorschlag(o, ang);
  else if (feld === 'wgfz_objekt') r = _wgfzHinweis(o);
  else {
    return { ok: false, kein_wert: true, feld: feld, ableitbar: ABLEITBAR,
      hinweis: 'Für dieses Feld hat DealPilot keine belegte Ableitung. Kein Vorschlag (kein Treffer heißt kein Wert). Frag den Nutzer nach dem Wert '
        + 'oder nach der Unterlage, in der er steht. Welche Felder ableitbar sind, sagt felder_fehlend.' };
  }
  r.objekt = { id: o.id, nummer: o.seq_no || undefined, adresse: _adresse(o.d) };
  if (r.ok) {
    r.hinweis = 'NICHTS gespeichert. Nenne dem Nutzer den Vorschlag mit Rechenweg und Kennzeichnung („' + r.kennzeichnung + '“). Will er ihn übernehmen, '
      + 'sende naechster_aufruf (felder_aendern): das zeigt alt und neu, gespeichert wird erst nach seinem Ja mit der Bestätigung daraus. '
      + 'Nennt er einen eigenen Wert, nimm seinen.';
    if (r.steht_auf != null) r.hinweis += ' Das Feld ist schon belegt (' + r.steht_auf + '), die Übernahme fragt alt gegen neu.';
  } else if (!r.hinweis) {
    r.hinweis = 'Kein Vorschlag. Frag den Nutzer die rueckfrage und rufe feld_vorschlag mit seinen Antworten in angaben erneut auf.';
  }
  return r;
}

/* ══ felder_fehlend ═══════════════════════════════════════════════════════ */
/* Regeln aus dem Code (DealPilotObjectMapper, CrossCheckService, nhk2010.js, umrechnung_wgfz.js). gilt(d, g) → Feld relevant;
   vorschlag: 'ja' (feld_vorschlag rechnet mit den Objektdaten), 'mit_angaben', 'im_bericht', 'nein'. */
function _wertermittlung(d) {
  const { art, gruppe } = artVon(d);
  const aus = [];
  const add = (feld, wofuer, vorschlag, hilft, extra) => { if (!_gefuellt(d, feld)) aus.push(Object.assign({ feld, label: _label(feld), bereich: 'Wertermittlung', wofuer, vorschlag, hilfreiche_angabe: hilft }, extra || {})); };
  if (!art) { add('objart', 'Objektart: bestimmt, welche Verfahren rechnen', 'nein', 'Die Objektart (EFH, ZFH, DHH, RH, MFH, ETW …)'); return aus; }
  if (gruppe === 'anderes') return aus;
  add('wfl', 'Ertragswert, Vergleichswert, Mietvergleich, BGF-Näherung', 'nein', 'Wohnfläche aus Exposé, Mietvertrag oder Flächenberechnung');
  add('baujahr', 'Restnutzungsdauer für Ertrags- und Sachwert', 'nein', 'Baujahr aus Exposé oder Bauakte');
  if (gruppe === 'etw') {
    add('mea', 'Bodenwertanteil der Wohnung (ohne Miteigentumsanteil kein Bodenwert)', 'nein', 'Miteigentumsanteil aus Grundbuch oder Teilungserklärung');
    add('bgf', 'Sachwert der Wohnung (NHK 2010 je m² BGF), ohne BGF kein Sachwert', 'nein',
      'BGF aus Teilungserklärung, Aufteilungsplan oder Flächenberechnung', { grund_kein_vorschlag: 'Für Wohnungen gibt es keine belegte Näherung aus der Wohnfläche' });
    return aus;
  }
  add('gsfl', 'Bodenwert (Ertrags- und Sachwert) und WGFZ-Ableitung', 'nein', 'Grundstücksfläche aus Grundbuch oder Flurkarte');
  const g = gruppe === 'haus' ? gebaeudeart(d, {}) : null;
  if (gruppe === 'haus') {
    if (!_gefuellt(d, 'nhk_haus') && art !== 'DHH') add('nhk_haus', 'Gebäudeart NHK 2010: Sachwert, BGF-Vorschlag, WGFZ-Ableitung', 'nein', FRAGE.hausform);
    add('nhk_geschosse', 'Gebäudeart NHK 2010: Sachwert, BGF-Vorschlag, WGFZ-Ableitung', 'nein', FRAGE.keller + ' ' + FRAGE.vollgeschosse);
    add('nhk_dach', 'Gebäudeart NHK 2010: Sachwert, BGF-Vorschlag, WGFZ-Ableitung', 'nein', FRAGE.dach);
  }
  if (gruppe === 'mfh') add('einheiten', 'NHK-Gebäudeart 4.1/4.2/4.3 (Sachwert, BGF-Vorschlag), Verwaltungskosten je Einheit', 'nein', FRAGE.einheiten);
  add('standardstufe', 'Kostenkennwert NHK 2010 im Sachwert' + (gruppe === 'mfh' ? ' und BGF-Vorschlag' : ''), 'nein',
    'Standardstufe 1 bis 5 oder die Ausstattung je Gewerk', _gefuellt(d, 'ausst') ? { im_bericht: 'ohne Angabe nimmt der Bericht die eingetragene Ausstattung als Stufe' } : undefined);
  if (!_gefuellt(d, 'bgf')) {
    let vorschlag = 'mit_angaben', hilft, imBericht = null;
    if (gruppe === 'haus') {
      const wfl = zahl(d.wfl);
      vorschlag = g && g.typ && wfl > 0 ? 'ja' : 'mit_angaben';
      hilft = vorschlag === 'ja' ? 'Nichts weiter, feld_vorschlag rechnet aus Wohnfläche und Gebäudeart. Genauer: Außenmaße (Länge × Breite) oder Bauzeichnung'
        : 'Wohnfläche und Gebäudeart (Hausform, Keller, Vollgeschosse, Dach) oder die Außenmaße';
      if (g && g.typ && wfl > 0) imBericht = 'der Marktbericht nähert die BGF ohne Angabe genauso aus der Wohnfläche (gekennzeichnet)';
    } else {
      const we = zahl(d.einheiten), st = zahl(d.standardstufe);
      vorschlag = zahl(d.wfl) > 0 && we >= 1 && (st === 3 || st === 4 || st === 5) ? 'ja' : 'mit_angaben';
      hilft = vorschlag === 'ja' ? 'Nichts weiter, feld_vorschlag rechnet aus Wohnfläche, Wohnungszahl und Standardstufe. Genauer: Außenmaße oder Bauzeichnung'
        : 'Wohnfläche, Zahl der Wohnungen und Standardstufe 3 bis 5, oder die Außenmaße';
    }
    aus.push({ feld: 'bgf', label: _label('bgf'), bereich: 'Wertermittlung', wofuer: 'Sachwert (NHK 2010 je m² BGF), WGFZ-Ableitung', vorschlag: vorschlag,
      hilfreiche_angabe: hilft, im_bericht: imBericht || undefined });
  }
  const gar = zahl(d.garagen);
  if (gar > 0 && !_gefuellt(d, 'garagen_bgf_qm')) {
    aus.push({ feld: 'garagen_bgf_qm', label: _label('garagen_bgf_qm'), bereich: 'Wertermittlung',
      wofuer: 'Sachwert der Garage (NHK 2010 Gebäudeart 14.1). Ohne BGF fehlt die Garage im Sachwert ganz', vorschlag: 'mit_angaben',
      hilfreiche_angabe: 'Außenmaße je Garage (Länge × Breite in Metern). Aus der Zahl der Garagen allein wird nicht geschätzt' });
  }
  if ((gar > 0 || _gefuellt(d, 'garagen_bgf_qm')) && !_gefuellt(d, 'garagen_stufe')) {
    aus.push({ feld: 'garagen_stufe', label: _label('garagen_stufe').replace(/\s*·.*$/, ' · Standardstufe'), bereich: 'Wertermittlung',
      wofuer: 'Kostenkennwert der Garage', vorschlag: 'nein', hilfreiche_angabe: 'Fertiggarage (3), massiv (4) oder massiv mit besonderer Ausführung (5)',
      im_bericht: 'ohne Angabe rechnet der Marktbericht mit Stufe 3 (Fertiggarage)' });
  }
  if (!_gefuellt(d, 'wgfz_objekt')) {
    aus.push({ feld: 'wgfz_objekt', label: _label('wgfz_objekt'), bereich: 'Wertermittlung',
      wofuer: 'Umrechnung des Bodenrichtwerts, nur wo die Richtwertzone eine GFZ führt', vorschlag: 'im_bericht', optional: true,
      hilfreiche_angabe: 'WGFZ aus Bebauungsplan oder Bauantrag', im_bericht: 'fehlt sie, leitet der Marktbericht sie ab (Stufe N, gekennzeichnet)' });
  }
  return aus;
}

async function felder_fehlend(ctx, a) {
  const o = await _objekt(ctx.userId, (a || {}).id);
  if (!o) return _nichtGefunden();
  ctx.merkeObjekt(o.id);
  const d = o.d;
  const f = require('../fuehrungService');
  /* Objektdaten für Kennzahlen und Score: dieselben Blöcke wie anlage_luecken und der Sprechlauf, nach Dringlichkeit (rang) */
  let bloecke = [];
  try {
    bloecke = f.luecken(d, { modus: 'rueckfrage', bisEtappe: 6 }).slice(0, 8).map((b) => ({
      frage: b.frage, freiwillig: /^Freiwillig/i.test(String(b.frage || '')) || undefined,
      felder: b.ids.filter((id) => !f.gefuellt(d, id)).map((id) => ({ feld: id, label: _label(id), vorschlag: 'nein' }))
    })).filter((b) => b.felder.length);
  } catch (e) { bloecke = []; }
  const wert = _wertermittlung(d);
  const ableitbar = wert.filter((x) => x.vorschlag === 'ja' || x.vorschlag === 'mit_angaben').map((x) => x.feld);
  return { ok: true, objekt: { id: o.id, nummer: o.seq_no || undefined, adresse: _adresse(d), objektart: d.objart || null },
    wertermittlung: wert, objektdaten: bloecke,
    anzahl: { wertermittlung: wert.length, objektdaten: bloecke.reduce((s, b) => s + b.felder.length, 0) },
    vorschlag_moeglich: ableitbar,
    lage_hinweis: 'Die Wohnlage des Gutachterausschusses fragt der Marktbericht nur dort ab, wo der Ausschuss Zins oder Faktor nach Lage staffelt. '
      + 'Dann steht sie im Bericht als fehlende Angabe.',
    hinweis: 'vorschlag: ja = feld_vorschlag rechnet aus den Objektdaten, mit_angaben = feld_vorschlag fragt erst nach (hilfreiche_angabe), '
      + 'im_bericht = der Marktbericht leitet selbst ab, nein = nur der Nutzer kennt den Wert. Nie selbst schätzen. Übernahme immer über '
      + 'naechster_aufruf aus feld_vorschlag (felder_aendern zeigt alt und neu, gespeichert erst nach dem Ja). Eigene Werte des Nutzers mit '
      + 'felder_aendern speichern.' };
}

/* ── Katalog ─────────────────────────────────────────────────────────── */
const LESEN = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const WERKZEUGE = [
  { name: 'felder_fehlend', stufe: 'lesen', fn: felder_fehlend, titel: 'Fehlende Felder', annotations: LESEN,
    beschreibung: 'Welche Felder an EINEM Objekt für Kennzahlen, Score und Wertermittlung (Marktbericht: Ertrags-, Sach-, Bodenwert) noch fehlen. '
      + 'Je Feld: wofür es gebraucht wird, ob DealPilot einen Vorschlag ableiten kann (ja, mit_angaben, im_bericht, nein) und welche Angabe des '
      + 'Nutzers dafür hilft (z. B. Bruttogrundfläche aus Wohnfläche und Gebäudeart, Garagenfläche aus den Maßen). Schreibt nichts, kostet nichts.',
    parameter: { type: 'object', properties: { id: OBJEKT_ID }, required: ['id'], additionalProperties: false } },
  { name: 'feld_vorschlag', stufe: 'lesen', fn: feld_vorschlag, titel: 'Feldwert vorschlagen', annotations: LESEN,
    beschreibung: 'Schlägt für ein fehlendes Feld einen Wert vor, NUR über eine in DealPilot belegte Ableitung: Bruttogrundfläche (bgf) aus Wohnfläche '
      + 'und NHK-Gebäudeart (SW-RL Anl. 1, dieselbe Funktion wie im Marktbericht) oder aus Außenmaßen, Garagenfläche (garagen_bgf_qm) aus den Maßen '
      + 'je Garage. Fehlt eine Angabe, kommt eine gezielte Rückfrage (rueckfrage, naechster_vorschlag) statt einer Schätzung. Liefert Vorschlag, '
      + 'Rechenweg, Quelle, Kennzeichnung und naechster_aufruf (felder_aendern) für die Übernahme. Schreibt nichts, kostet nichts.',
    parameter: { type: 'object', properties: { id: OBJEKT_ID,
      feld: { type: 'string', enum: ABLEITBAR, description: 'Feld-Id: bgf (Bruttogrundfläche), garagen_bgf_qm (Garagen), wgfz_objekt (nur Erklärung)' },
      angaben: { type: 'object', description: 'Antworten des Nutzers auf die rueckfrage, nur was er gesagt hat, z. B. {"garagen":3,"laenge_m":6,"breite_m":3} '
        + 'oder {"keller":true,"vollgeschosse":1,"dachgeschoss_ausgebaut":true}',
        properties: {
          wohnflaeche: { type: ['number', 'string'], description: 'Wohnfläche in m², nur wenn am Objekt keine steht' },
          hausform: { type: 'string', description: 'freistehend, Doppelhaus, Reihenendhaus oder Reihenmittelhaus' },
          keller: { type: ['boolean', 'string'], description: 'unterkellert ja oder nein' },
          vollgeschosse: { type: ['integer', 'string'], description: '1 (nur Erdgeschoss) oder 2 (Erd- und Obergeschoss), ohne Dach' },
          geschosse: { type: ['integer', 'string'], description: 'wie vollgeschosse' },
          obergeschoss: { type: ['boolean', 'string'], description: 'hat ein Obergeschoss ja oder nein' },
          dach: { type: 'string', description: 'ausgebaut, nicht ausgebaut oder flach' },
          dachgeschoss_ausgebaut: { type: ['boolean', 'string'], description: 'Dachgeschoss ausgebaut ja oder nein' },
          flachdach: { type: ['boolean', 'string'], description: 'Flachdach ja oder nein' },
          nhk_haus: { type: 'string', enum: ['1', '2', '3'], description: 'Hausform als Feldwert (1 freistehend, 2 Doppel-/Reihenend, 3 Reihenmittel)' },
          nhk_geschosse: { type: 'string', enum: ['0', '1', '2', '3'], description: 'Geschosse als Feldwert wie im Reiter Objekt' },
          nhk_dach: { type: 'string', enum: ['1', '2', '3'], description: 'Dach als Feldwert (1 ausgebaut, 2 nicht ausgebaut, 3 flach)' },
          einheiten: { type: ['integer', 'string'], description: 'Zahl der Wohnungen (Mehrfamilienhaus)' },
          standardstufe: { type: ['integer', 'string'], description: 'Standardstufe 3, 4 oder 5 (Mehrfamilienhaus)' },
          laenge_m: { type: ['number', 'string'], description: 'Außenlänge in Metern (Gebäude bzw. je Garage)' },
          breite_m: { type: ['number', 'string'], description: 'Außenbreite in Metern (Gebäude bzw. je Garage)' },
          ebenen: { type: ['integer', 'string'], description: 'Zahl der Grundrissebenen (Keller, Vollgeschosse, Dachgeschoss), nur bei Außenmaßen' },
          garagen: { type: ['integer', 'string'], description: 'Zahl der Garagen bzw. Carports' },
          anzahl: { type: ['integer', 'string'], description: 'wie garagen' },
          garagen_masse: { type: 'array', maxItems: 20, description: 'Maße je Garage, wenn sie verschieden groß sind',
            items: { type: 'object', properties: { laenge_m: { type: ['number', 'string'], description: 'Außenlänge in Metern' },
              breite_m: { type: ['number', 'string'], description: 'Außenbreite in Metern' } }, additionalProperties: false } }
        }, additionalProperties: false } },
      required: ['id', 'feld'], additionalProperties: false } }
];

/** EINE Zeile in mcpWerkzeuge.js */
function registrieren(EIGENE) {
  WERKZEUGE.forEach((w) => { if (!EIGENE.some((e) => e.name === w.name)) EIGENE.push(w); });
}

/* ══ bgf-1 · Knopf „aus Wohnfläche schätzen“ im Reiter Objekt ══════════════════════════════════════════════
   Marcel 04.12.2026: „Ja, stell den Knopf auf die amtlichen Werte um.“ Bis bgf-1 rechnete der Knopf Wohnfläche × 1,35,
   dieser Connector und der Sachwert-Kern die SW-RL-Faktoren je NHK-Gebäudeart. Jetzt EINE Rechnung: der Knopf ruft
   POST /objects/bgf-vorschlag, und das ist genau _bgfVorschlag (also nhk2010.bgf() aus dem Spiegel), nur mit den
   UNGESPEICHERTEN Formularwerten statt der DB-Zeile und ohne Nutzerangaben (Hausform, Geschosse, Dach, Einheiten und
   Standardstufe stehen im Reiter als Felder). Fehlt etwas, nennt die Antwort die Angaben, nie ein Pauschalfaktor.
   Prüfer: tools/bgf-knopf-pruefen.mjs */
const REITER_FELDER = ['objart', 'wfl', 'nhk_haus', 'nhk_geschosse', 'nhk_dach', 'einheiten', 'standardstufe'];
async function bgfVorschlagReiter(daten) {
  daten = daten || {};
  const d = {};
  REITER_FELDER.forEach((k) => { const v = daten[k]; if (v != null && v !== '') d[k] = String(v).slice(0, 40); });
  const v = await _bgfVorschlag({ id: null, d }, {});
  if (v && v.ok) {
    return { ok: true, vorschlag: v.vorschlag, einheit: 'm²', rechenweg: v.rechenweg, quelle: v.quelle,
      kennzeichnung: KENNUNG, spanne: v.spanne || null, spanne_hinweis: v.spanne ? v.spanne_hinweis : null,
      /* kurzer Rechenweg für die Herkunft (der lange sprengt die 160 Zeichen von _herkunftText) */
      herkunft: _herkunftText('Vorschlag DealPilot-Ableitung: ' + String(v.rechenweg).replace(/\(BGF je m² Wohnfläche, (Typ [\d.]+(?:, Standardstufe \d)?)[^=]*\) = /, '($1) = ')
        + ', SW-RL Anl. 1, im Reiter Objekt übernommen') };
  }
  const art = artVon(d);
  return { ok: false, vorschlag: null,
    grund: (v && v.grund) || (v && v.fehlende_angaben && v.fehlende_angaben.length ? 'fehlende_angaben' : 'kein_faktor'),
    objektart: art.art, fehlende_angaben: (v && v.fehlende_angaben) || [] };
}

module.exports = { WERKZEUGE, registrieren, felder_fehlend, feld_vorschlag, gebaeudeart, ebenenVon, mfhTyp, zahl, nhk, NHK_PFAD, ABLEITBAR, KENNUNG,
  bgfVorschlagReiter, REITER_FELDER };
