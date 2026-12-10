'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcp/steuerung.js — v6150 · „alles fremd steuern“ (Marcel 04.12.2026): Einstellung, Datei öffnen, Herkunft, Nachbereitung
 *
 *   einstellung_mpi_automatik (schreiben)  Marktpreisindikation automatisch abrufen, je Bereich quickcheck | akquise, mit Einmal-Token.
 *       Die Rückfrage nennt die Kosten: 1 Marktpreisindikation aus dem Kontingent je Objekt bzw. Exposé (Einzelpreis), den aktuellen
 *       Rest und dass nicht überbucht werden kann (leeres Kontingent = kein Abruf). Gespeichert am Konto wie der Schalter der App
 *       (user_settings browser_vorgaben, keys.dp_qc_mpi_auto bzw. keys.dp_akquise_mpi_auto, vorgaben-sync.js).
 *   ablage_datei_oeffnen      (lesen)      Link in DealPilot auf eine Datei der Ablage (sprung.js zu=datei). Nie der Inhalt an Claude
 *       (Datenschutz-Entscheidung v5900). Der Link öffnet nur mit Anmeldung im Browser und nur im passenden Konto (konto=…).
 *   ausUnterlagen(userId, objektId)  „Aus Unterlagen übernommen“: Feld, Wert, Datei, Seite, Datum aus den übernommenen Einlese-
 *       Vorgängen (mcp_einlesen) und der Herkunft am Objekt (_dp_herkunft), dazu die Mieterliste. Liest nur, liest nichts neu aus.
 *   nachbereiten(ctx, name, args, erg)  EINE Stelle nach jedem Werkzeugaufruf (mcpWerkzeuge.aufrufen): Pipeline-Zuordnung des Exposés
 *       (pipeline_id oben), Fall bei Anlegen schließen, Hinweis auf die Einstellung, Herkunft in Steckbrief, Quick-Check, einlesen_stand.
 *   Quick-Check mit Marktpreisindikation: ist dp_qc_mpi_auto am Konto AUSDRÜCKLICH an ('1'), holt quickcheck_auswertung im Connector die
 *       Marktpreisindikation je Anschrift einmal (kostet 1 aus dem Kontingent, Freigabe „nie“ gilt weiter). In der App heißt dieselbe
 *       Einstellung „vorausgewählt“ (Vorgabe an); ein nie angefasster Schalter kostet im Connector deshalb nichts.
 * ═══════════════════════════════════════════════════════════════════════════ */
const crypto = require('crypto');

const STANDARD = {
  query: (...a) => require('../../db/pool').query(...a),
  appLink: (ctx, w) => require('./integrationen').appLink(ctx, w),
  ablage: () => require('../dateiAblage'),
  rest: async (uid) => { const s = await require('../aiCreditsService').getStatus(uid); const a = s && s.arten && s.arten.mpi; return a ? a.rest : null; },
  regel: async (uid) => { try { const p = await require('../flowProfil').lesen(uid); return (p.freigaben && p.freigaben.mpi) || 'frage'; } catch (e) { return 'frage'; } },
  get kosten() { return require('../kostenFreigabe'); },
  get markt() { return require('../telegramMarktService'); },
  get qc() { return require('./quickcheck'); },
  freiAus: (a) => require('../agentWerkzeuge')._freiAus(a),
  feldWort: (k) => { try { const f = require('../fuehrungService').feld(k); return f ? _entity(f.label || f.wort || f.name || k) : k; } catch (e) { return k; } },
  jetzt: () => Date.now()
};
let _deps = null;
function deps() { return _deps || STANDARD; }
function _setzeDeps(d) {
  if (!d) { _deps = null; return; }
  const o = Object.create(STANDARD);
  Object.keys(d).forEach((k) => Object.defineProperty(o, k, { value: d[k], enumerable: true }));
  _deps = o;
}
function _json(w) { if (typeof w === 'string') { try { return JSON.parse(w); } catch (e) { return null; } } return w || null; }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/* ══ F · Einstellung Marktpreisindikation ═════════════════════════════════ */
const BEREICH = {
  quickcheck: { schluessel: 'dp_qc_mpi_auto', wort: 'Marktpreisindikation im Quick-Check automatisch abrufen', je: 'je Quick-Check mit vollständiger Anschrift',
    app: 'Einstellungen › Darstellung › Quick-Check', freigabe: 'einstellung_quickcheck' },
  akquise: { schluessel: 'dp_akquise_mpi_auto', wort: 'Marktpreisindikation bei Akquise-Exposés automatisch abrufen', je: 'je Exposé mit vollständiger Anschrift',
    app: 'Einstellungen › Darstellung › Quick-Check', freigabe: 'einstellung_akquise' }
};
const PREIS_MPI = () => { try { return require('../kostenFreigabe').PREIS_EUR.mpi; } catch (e) { return 0.9; } };

async function _vorgaben(userId) {
  const r = await deps().query("SELECT wert FROM user_settings WHERE user_id = $1 AND schluessel = 'browser_vorgaben'", [userId]);
  return r.rowCount ? _json(r.rows[0].wert) : null;
}
/** Wert am Konto: '1' an, '0' aus, null nie gesetzt */
async function wert(userId, bereich) {
  try { const v = await _vorgaben(userId); const w = v && v.keys ? v.keys[BEREICH[bereich].schluessel] : null; return w == null ? null : String(w); } catch (e) { return null; }
}
/** Ausdrücklich an? (für den Connector, beide Bereiche: nur '1') */
async function an(userId, bereich) { return (await wert(userId, bereich)) === '1'; }

/** Kostentext, transparent (Marcel: „das kostet Kontingent, du kannst nicht überbuchen, mit den Kosten“) */
async function kosten(userId, bereich) {
  let rest = null, regel = 'frage';
  try { rest = await deps().rest(userId); } catch (e) { rest = null; }
  try { regel = await deps().regel(userId); } catch (e) { regel = 'frage'; }
  const preis = PREIS_MPI();
  const b = BEREICH[bereich];
  const text = 'Jeder automatische Abruf kostet 1 Marktpreisindikation aus deinem Kontingent (' + b.je + ', als Einzelpreis '
    + preis.toFixed(2).replace('.', ',') + ' Euro). Für dieselbe Anschrift wird nicht erneut abgerufen. '
    + (rest != null ? 'Aktuell hast du noch ' + rest + (rest === 1 ? ' Marktpreisindikation' : ' Marktpreisindikationen') + '. ' : '')
    + 'Überbuchen geht nicht: ist das Kontingent leer, wird nichts abgerufen und nichts berechnet.'
    + (regel === 'nie' ? ' In deinen Freigaben steht die Marktpreisindikation auf „nie“, das gilt weiter: dann ruft auch die Einstellung nichts ab.' : '');
  return { je_abruf: '1 Marktpreisindikation aus dem Kontingent', einzelpreis_eur: preis, kontingent_rest: rest, ueberbuchen: false, freigabe_regel: regel, text: text };
}

/** Am Konto setzen (wie flowProfil.blobNeu: vorhandenen Blob ergänzen, sonst mit Marke flow_angelegt anlegen, damit der Browser zusammenführt) */
async function setzen(userId, bereich, ein) { return schluesselSetzen(userId, BEREICH[bereich].schluessel, ein); }
/** v6240 · derselbe Weg für jeden Schalter am Konto (auch dp_imo_mcp_auto, services/mcp/immometrica.js) */
async function schluesselLesen(userId, k) {
  try { const v = await _vorgaben(userId); const w = v && v.keys ? v.keys[k] : null; return w == null ? null : String(w); } catch (e) { return null; }
}
async function schluesselSetzen(userId, k, ein) {
  const bv = await _vorgaben(userId);
  const stand = new Date(deps().jetzt()).toISOString();
  const neu = Object.assign({}, bv || { nutzer: userId }, { keys: Object.assign({}, (bv && bv.keys) || {}, { [k]: ein ? '1' : '0' }), stand: stand });
  if (!bv || bv.flow_angelegt) { const alt = (bv && bv.flow_angelegt) || {}; neu.flow_angelegt = { am: alt.am || stand, felder: alt.felder || [] }; }
  neu.mcp_gesetzt = Object.assign({}, (bv && bv.mcp_gesetzt) || {}, { [k]: { wert: ein ? '1' : '0', am: stand } });
  await deps().query("INSERT INTO user_settings (user_id, schluessel, wert, updated_at) VALUES ($1, 'browser_vorgaben', $2::jsonb, NOW()) "
    + 'ON CONFLICT (user_id, schluessel) DO UPDATE SET wert = $2::jsonb, updated_at = NOW()', [userId, JSON.stringify(neu)]);
  return true;
}
/**
 * Für PUT /user-settings/browser_vorgaben (routes/userSettings.js): schreibt ein Browser-Tab seinen ganzen Blob OHNE einen Schlüssel,
 * den der Connector gesetzt hat, bleibt der Wert des Connectors. Setzt der Browser ihn selbst (Haken), gewinnt der Browser.
 */
function bewahren(neuWert, altWert) {
  try {
    const m = altWert && _json(altWert) && _json(altWert).mcp_gesetzt;
    if (!m || !neuWert || !neuWert.keys) return neuWert;
    const keys = Object.assign({}, neuWert.keys);
    let geaendert = false;
    Object.keys(m).forEach((k) => { if (keys[k] === undefined && m[k] && m[k].wert != null) { keys[k] = m[k].wert; geaendert = true; } });
    const aus = Object.assign({}, neuWert, { mcp_gesetzt: Object.assign({}, m, neuWert.mcp_gesetzt || {}) });
    if (geaendert) aus.keys = keys;
    return aus;
  } catch (e) { return neuWert; }
}

async function einstellung_mpi_automatik(ctx, a) {
  a = a || {};
  const b = BEREICH[a.bereich];
  if (!b) return { ok: false, bestaetigbar: false, hinweis: 'bereich muss quickcheck oder akquise sein.' };
  const jetzt = await wert(ctx.userId, a.bereich);
  const istAn = jetzt === '1';
  const ein = a.an === true;
  const k = await kosten(ctx.userId, a.bereich);
  const link = deps().appLink(ctx, { zu: 'einstellungen', tab: 'darstellung' });
  if (istAn === ein && jetzt != null) {
    return { ok: true, nur_lesen: true, unveraendert: true, bereich: a.bereich, einstellung: b.wort, an: istAn, kosten: k, link: link,
      hinweis: 'Die Einstellung „' + b.wort + '“ steht schon auf ' + (istAn ? 'an' : 'aus') + '. Nichts geändert.' };
  }
  if (a.bestaetigt !== true) {
    return { ok: false, nicht_ausgefuehrt: true, vorschau: true, bereich: a.bereich, einstellung: b.wort, alt: istAn ? 'an' : (jetzt == null ? 'nie gesetzt' : 'aus'), neu: ein ? 'an' : 'aus',
      kosten: ein ? k : undefined, link: link,
      bestaetigungsfrage: ein ? 'Soll ich die Einstellung „' + b.wort + '“ einschalten? ' + k.text
        : 'Soll ich die Einstellung „' + b.wort + '“ ausschalten? Dann wird nichts mehr automatisch abgerufen.' };
  }
  await setzen(ctx.userId, a.bereich, ein);
  return { ok: true, bereich: a.bereich, einstellung: b.wort, an: ein, kosten: ein ? k : undefined, link: link,
    hinweis: 'Gespeichert am Konto: „' + b.wort + '“ ist ' + (ein ? 'an' : 'aus') + '. In der App unter ' + b.app + ' (wirkt nach dem nächsten Laden der App).' };
}

/** Hinweis bei ausgeschalteter Einstellung, mit naechster_aufruf auf das Werkzeug (nie ausgeführt) */
async function mpiHinweis(userId, bereich) {
  if (await an(userId, bereich)) return null;
  const k = await kosten(userId, bereich);
  return { an: false, einstellung: BEREICH[bereich].wort,
    frage: 'Soll ich die Einstellung „' + BEREICH[bereich].wort + '“ setzen? ' + k.text,
    kosten: k,
    naechster_aufruf: { name: 'einstellung_mpi_automatik', arguments: { bereich: bereich, an: true } },
    hinweis: 'Nur nach dem Ja des Nutzers aufrufen. Das Werkzeug fragt selbst noch einmal mit den Kosten zurück (Einmal-Bestätigung).' };
}

/* ══ Quick-Check im Connector mit Marktpreisindikation (Einstellung dp_qc_mpi_auto ausdrücklich an) ══ */
function _schl(v) {   /* wie akquise.js _schl */
  return String(v == null ? '' : v).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/stra(ss|s)e\b/g, 'str').replace(/str\./g, 'str').replace(/[^a-z0-9]/g, '');
}
function mpiSchluessel(f) { return _schl(f.str) + '|' + String(f.plz) + '|' + _schl(f.objart) + '|' + Math.round(Number(f.wfl) || 0) + '|' + (f.baujahr || ''); }

/** → { status, karte?, hinweis, report_id?, kostet? } wie akquise.marktAkquise, mit Freigabe „einstellung_quickcheck“ */
async function mpiFuerQuickcheck(ctx, a) {
  const d = deps();
  const frei = d.freiAus({ strasse: [a.strasse, a.hausnummer].filter(Boolean).join(' '), plz: a.plz, ort: a.ort, objektart: a.objektart, wohnflaeche: a.wohnflaeche, baujahr: a.baujahr });
  if (frei.fehlt.length) return { status: 'angaben_fehlen', fehlt: frei.fehlt, hinweis: 'Marktpreisindikation nicht abgerufen, es fehlen: ' + frei.fehlt.join(', ') + '.' };
  const schl = mpiSchluessel(frei.frei);
  /* 1 · schon abgerufen (Quick-Check oder Akquise derselben Anschrift): nichts verbraucht */
  try {
    const r = await d.query('SELECT mpi, abgerufen_at FROM mcp_mpi_merker WHERE user_id = $1 AND schluessel = $2', [ctx.userId, schl]);
    const m = r.rowCount ? _json(r.rows[0].mpi) : null;
    if (m && m.karte) return { status: 'wiederverwendet', karte: m.karte, report_id: m.report_id || null, abgerufen_am: m.abgerufen_am,
      hinweis: 'Für diese Anschrift lag schon eine Marktpreisindikation vor (vom ' + String(m.abgerufen_am || '').slice(0, 10) + '). Nicht erneut abgerufen, nichts verbraucht.' };
    const x = await d.query("SELECT ergebnis->'akquise'->'mpi' AS mpi FROM mcp_einlesen WHERE user_id = $1 AND ergebnis->'akquise'->'mpi'->>'schluessel' = $2 ORDER BY updated_at DESC LIMIT 1", [ctx.userId, schl]);
    const am = x.rowCount ? _json(x.rows[0].mpi) : null;
    if (am && am.karte) return { status: 'wiederverwendet', karte: am.karte, report_id: am.report_id || null, abgerufen_am: am.abgerufen_am,
      hinweis: 'Für diese Anschrift lag schon eine Marktpreisindikation aus der Akquise vor. Nicht erneut abgerufen, nichts verbraucht.' };
  } catch (e) { /* weiter */ }
  let an;
  try { an = await d.kosten.anfrage(ctx.userId, { stufe: 1, kanal: 'mcp' }); } catch (e) { an = { ok: false, fehler: String(e && e.message || e) }; }
  if (!an || !an.ok) return { status: 'fehler', hinweis: 'Die Marktpreisindikation ließ sich gerade nicht anfragen. Nichts verbraucht.' };
  if (an.status === 'kontingent_leer') return { status: 'kontingent_leer', hinweis: 'Nicht abgerufen: das Kontingent für Marktpreisindikationen ist aufgebraucht (kein Überbuchen). Gerechnet ist ohne Marktspanne.' };
  if (an.status === 'gesperrt') return { status: 'gesperrt', hinweis: 'Nicht abgerufen: in deinen Freigaben steht die Marktpreisindikation auf „nie“.' };
  if (!an.token) return { status: 'fehler', hinweis: 'Keine Freigabe für den Abruf erhalten. Nichts verbraucht.' };
  if (an.freigabe_noetig) {
    const f = await d.kosten.freigeben(ctx.userId, an.token, BEREICH.quickcheck.freigabe);
    if (!f || !f.ok) return { status: 'fehler', hinweis: 'Die Freigabe ließ sich nicht setzen. Nichts verbraucht.' };
  }
  let r;
  try { r = await d.markt.abrufenFrei(ctx.userId, frei.frei, { kosten_token: an.token }); }
  catch (e) {
    if (e && e.kontingent) return { status: 'kontingent_leer', hinweis: 'Nicht abgerufen: das Kontingent ist aufgebraucht.' };
    return { status: 'fehler', hinweis: 'Die Marktpreisindikation ist fehlgeschlagen.' };
  }
  if (r && r.no_data) return { status: 'keine_daten', hinweis: 'Für diese Anschrift lagen keine Marktdaten vor. Nichts abgebucht.' };
  const karte = d.qc.karteAusBericht(r && r.data, Number(frei.frei.wfl) || 0);
  const jetzt = new Date(d.jetzt()).toISOString();
  const m = { schluessel: schl, report_id: (r && r.report_id) || null, abgerufen_am: jetzt, karte: karte || null,
    zustimmung: 'Einstellung „' + BEREICH.quickcheck.wort + '“ (dp_qc_mpi_auto) eingeschaltet' };
  try { await d.query('INSERT INTO mcp_mpi_merker (user_id, schluessel, mpi) VALUES ($1,$2,$3::jsonb) ON CONFLICT (user_id, schluessel) DO UPDATE SET mpi = EXCLUDED.mpi, abgerufen_at = NOW()', [ctx.userId, schl, JSON.stringify(m)]); } catch (e) { /* Merker ist Komfort */ }
  return { status: 'abgerufen', karte: karte, report_id: m.report_id, abgerufen_am: jetzt, kostet: true,
    hinweis: 'Marktpreisindikation automatisch abgerufen (1 aus dem Kontingent), Zustimmung: ' + m.zustimmung + '.' };
}
function _mpiAus(m) {
  const o = { status: m.status, hinweis: m.hinweis, report_id: m.report_id || undefined, abgerufen_am: m.abgerufen_am || undefined, fehlt: m.fehlt || undefined,
    spanne: m.karte && m.karte.mw ? { unten: m.karte.mw.low, mitte: m.karte.mw.med, oben: m.karte.mw.high } : undefined };
  Object.keys(o).forEach((k) => { if (o[k] === undefined) delete o[k]; });
  return o;
}
/* v7130 · Marcel 08.12.2026 (Demo Akquise-Ablauf, Schritt 3): das Quick-Check-Fenster fragt von sich aus mit Ja und Nein nach der
   Marktpreisindikation. Das Ja läuft über den bestehenden Weg mit Preisansage und Einmal-Token (marktpreis_ohne_objekt, dann genau dessen
   naechster_aufruf, Regel 4). Danach rechnet das Fenster quickcheck_auswertung mit marktbericht_report_id neu: der eigene, schon bezahlte
   Bericht (telegramMarktService.bericht, fremder Bericht = nicht gefunden) wird zur Karte, nichts wird ein zweites Mal verbraucht.
   mpi_frage sagt dem Fenster, ob gefragt werden kann (Straße mit Hausnummer, Objektart, Fläche, Baujahr) und wie viele Abrufe frei sind. */
async function mpiAusBericht(ctx, reportId, a) {
  const d = deps();
  let r = null;
  try { r = await d.markt.bericht(ctx.userId, reportId); } catch (e) { r = null; }
  if (!r || !r.ok || !r.data) return { status: 'fehler', hinweis: 'Den Bericht ' + String(reportId).slice(0, 20) + ' gibt es in diesem Konto nicht. Gerechnet ohne Marktspanne.' };
  const karte = d.qc.karteAusBericht(r.data, Number(a.wohnflaeche) || 0);
  if (!karte || !karte.mw) return { status: 'keine_daten', report_id: r.report_id, hinweis: 'Der Bericht enthält keine Marktspanne. Gerechnet ohne.' };
  const jetzt = new Date(d.jetzt()).toISOString();
  const frei = d.freiAus({ strasse: [a.strasse, a.hausnummer].filter(Boolean).join(' '), plz: a.plz, ort: a.ort, objektart: a.objektart, wohnflaeche: a.wohnflaeche, baujahr: a.baujahr });
  if (!frei.fehlt.length) {
    const m = { schluessel: mpiSchluessel(frei.frei), report_id: r.report_id || null, abgerufen_am: jetzt, karte: karte, zustimmung: 'Ja im Quick-Check-Fenster (Preisansage mit Einmal-Token)' };
    try { await d.query('INSERT INTO mcp_mpi_merker (user_id, schluessel, mpi) VALUES ($1,$2,$3::jsonb) ON CONFLICT (user_id, schluessel) DO UPDATE SET mpi = EXCLUDED.mpi, abgerufen_at = NOW()', [ctx.userId, m.schluessel, JSON.stringify(m)]); } catch (e) { /* Merker ist Komfort */ }
  }
  return { status: 'aus_bericht', karte: karte, report_id: r.report_id || null, abgerufen_am: jetzt, hinweis: 'Marktspanne aus deiner Marktpreisindikation (Bericht ' + (r.report_id || reportId) + '), nichts erneut verbraucht.' };
}
async function mpiFrage(ctx, a) {
  const d = deps();
  const frei = d.freiAus({ strasse: [a.strasse, a.hausnummer].filter(Boolean).join(' '), plz: a.plz, ort: a.ort, objektart: a.objektart, wohnflaeche: a.wohnflaeche, baujahr: a.baujahr });
  let rest = null; try { rest = await d.rest(ctx.userId); } catch (e) { rest = null; }
  if (frei.fehlt.length) return { moeglich: false, fehlt: frei.fehlt, hinweis: 'Für eine Marktpreisindikation fehlt: ' + frei.fehlt.join(', ') + '. Mit der vollständigen Anschrift geht es.' };
  if (rest != null && rest < 1) return { moeglich: false, kontingent_frei: 0, hinweis: 'Das Kontingent für Marktpreisindikationen ist aufgebraucht (0 Abrufe frei).' };
  return { moeglich: true, kontingent_frei: rest, kostet_abrufe: 1,
    frage: 'Soll ich eine Marktpreisindikation abrufen? Das kostet 1 Abruf aus deinem Kontingent' + (rest != null ? ' (' + rest + (rest === 1 ? ' Abruf' : ' Abrufe') + ' frei)' : '') + '. Danach steht die Marktspanne im Urteil.',
    preisansage: { name: 'marktpreis_ohne_objekt', arguments: { strasse: [a.strasse, a.hausnummer].filter(Boolean).join(' '), plz: String(a.plz), ort: String(a.ort),
      objektart: frei.frei.objart, wohnflaeche: frei.frei.wfl, baujahr: frei.frei.baujahr } } };
}
/** Hülle um quickcheck_auswertung (nur mit ausdrücklich eingeschalteter Einstellung, nur bei vollständigen Pflichtangaben) */
function qcHuelle(orig) {
  const f = async function (ctx, a, opt) {
    if ((opt && opt.markt) || !a || a.akquise_vorgang) return orig(ctx, a, opt);
    if (a.marktbericht_report_id != null && a.marktbericht_report_id !== '') {   /* v7130 */
      const aa = Object.assign({}, a); delete aa.marktbericht_report_id;
      const m = await mpiAusBericht(ctx, a.marktbericht_report_id, aa);
      const r = await orig(ctx, aa, Object.assign({}, opt || {}, m.karte && m.karte.mw ? { markt: m.karte } : {}));
      if (r && typeof r === 'object') r.marktpreisindikation = _mpiAus(m);
      return r;
    }
    let ein = false; try { ein = await an(ctx.userId, 'quickcheck'); } catch (e) { ein = false; }
    if (!ein) {
      const r = await orig(ctx, a, opt);
      if (r && typeof r === 'object' && r.ok === true && !r.marktpreisindikation) { try { r.mpi_frage = await mpiFrage(ctx, a); } catch (e) { /* ohne Frage */ } }
      return r;
    }
    let fehlt = []; try { fehlt = deps().qc.pflichtPruefen(Object.assign({}, a)); } catch (e) { fehlt = ['?']; }
    if (fehlt.length) return orig(ctx, a, opt);   /* erst fragen, dann kosten */
    const m = await mpiFuerQuickcheck(ctx, a);
    const r = await orig(ctx, a, Object.assign({}, opt || {}, m.karte && m.karte.mw ? { markt: m.karte } : {}));
    if (r && typeof r === 'object') r.marktpreisindikation = _mpiAus(m);
    return r;
  };
  f._v6150 = true;
  return f;
}

/* ══ D · Datei der Ablage öffnen (Link, kein Inhalt) ══════════════════════ */
async function ablage_datei_oeffnen(ctx, a) {
  const id = String((a || {}).datei_id || '');
  if (!UUID.test(id)) return { ok: false, hinweis: 'datei_id fehlt (aus ablage_liste, akquise_expose datei.datei_id oder akquise_pipeline).' };
  let z = null;
  try { z = (await deps().ablage().liste(ctx.userId)).find((x) => String(x.id) === id) || null; } catch (e) { z = null; }
  if (!z) return { ok: false, gefunden: false, hinweis: 'Datei nicht gefunden (nur eigene Dateien der Ablage).' };
  const link = deps().appLink(ctx, { zu: 'datei', datei: id });
  return { ok: true, name: z.name, ordner: z.ordner || null, objekt: z.objekt_name || null, art: z.mime || null, groesse_kb: z.groesse ? Math.round(z.groesse / 1024) : null,
    link: link,
    hinweis: 'Der Link öffnet DealPilot (Anmeldung im Browser nötig, nur im verbundenen Konto) mit der Datei: ansehen bzw. herunterladen, '
      + 'umbenennen, in einen anderen Ordner oder an ein Objekt verschieben. Den Inhalt gibt DealPilot nicht an Claude (Datenschutz). '
      + 'Werte aus der Datei liefert einlesen_stand bzw. akquise_expose.' };
}

/* ══ E · Aus Unterlagen übernommen ════════════════════════════════════════ */
const GESCHAETZT = /gesch(ä|ae)tzt|angesetzt|pauschal|Einstellungen|angenommen|Vorbelegung|Standardwert/i;
function _entity(t) { return String(t).replace(/&sup2;/g, '²').replace(/&sup3;/g, '³').replace(/&amp;/g, '&').replace(/&[a-z]+;/g, ''); }
function _datum(t) { try { return t ? new Date(t).toISOString().slice(0, 10) : null; } catch (e) { return null; } }
async function ausUnterlagen(userId, objektId) {
  if (!UUID.test(String(objektId || ''))) return null;
  const d = deps();
  const zeilen = [], gesehen = new Set();
  try {
    const r = await d.query("SELECT id, ergebnis, uebernommen_am FROM mcp_einlesen WHERE user_id = $1 AND uebernommen_objekt = $2 AND status = 'uebernommen' ORDER BY uebernommen_am DESC LIMIT 20", [userId, objektId]);
    r.rows.forEach((v) => {
      const e = _json(v.ergebnis) || {};
      const ue = e.uebernommen && typeof e.uebernommen === 'object' ? e.uebernommen : {};
      const felder = Array.isArray(e.felder) ? e.felder : [];
      Object.keys(ue).forEach((k) => {
        if (gesehen.has(k)) return; gesehen.add(k);
        const f = felder.find((x) => x.feld === k) || {};
        const w = (f.werte || []).find((x) => String(x.wert) === String(ue[k])) || (f.werte || [])[0] || {};
        zeilen.push({ feld: k, wort: f.wort || d.feldWort(k), wert: w.anzeige != null ? w.anzeige : ue[k], datei: w.datei || null, dokument: w.dokument || null,
          seite: w.seite != null ? w.seite : null, datum: _datum(v.uebernommen_am), weg: e.akquise ? 'Akquise-Exposé' : 'Unterlagen eingelesen (Claude bzw. Hub)' });
      });
    });
  } catch (e) { /* ohne Tabelle keine Zeilen */ }
  let einheiten = null, geschaetzt = 0;
  try {
    const o = await d.query('SELECT data, updated_at FROM objects WHERE id = $1 AND user_id = $2', [objektId, userId]);
    if (o.rowCount) {
      const data = _json(o.rows[0].data) || {};
      const hk = _json(data._dp_herkunft);
      if (hk && typeof hk === 'object' && !Array.isArray(hk)) {
        Object.keys(hk).forEach((k) => {
          if (gesehen.has(k) || k.charAt(0) === '_') return;
          const t = String(hk[k] == null ? '' : hk[k]).slice(0, 160); if (!t) return;
          /* geschätzte, angesetzte und vorbelegte Werte kommen NICHT aus Unterlagen (wie dp-dokumente.js bewirtschaftungDetail) */
          if (GESCHAETZT.test(t)) { geschaetzt++; return; }
          gesehen.add(k);
          zeilen.push({ feld: k, wort: d.feldWort(k), wert: data[k] != null ? data[k] : null, quelle: t, datum: null, weg: 'Herkunftsvermerk am Objekt (App, Sprach- oder Dokumentimport)' });
        });
      }
      const mfh = _json(data._mfh);
      const E = mfh && Array.isArray(mfh.einheiten) ? mfh.einheiten.filter(Boolean) : [];
      if (E.length) einheiten = { anzahl: E.length, mit_miete: E.filter((x) => Number(String(x.ist || '').replace(/\./g, '').replace(',', '.')) > 0).length,
        mit_mietvertrag: E.filter((x) => x.mv_beginn || x.mv_art).length, hinweis: 'Mieterliste je Einheit: einheiten_lesen.' };
    }
  } catch (e) { /* weiter */ }
  if (!zeilen.length && !einheiten) return geschaetzt ? { anzahl: 0, felder: [], geschaetzt_nicht_aufgefuehrt: geschaetzt, hinweis: 'Für dieses Objekt sind keine Felder aus Unterlagen vermerkt. ' + geschaetzt + ' Werte sind geschätzt oder vorbelegt und deshalb nicht aufgeführt.' } : { anzahl: 0, felder: [], hinweis: 'Für dieses Objekt sind keine Felder aus Unterlagen vermerkt. Unterlagen einlesen: unterlagen_hochladen.' };
  return { anzahl: zeilen.length, felder: zeilen.slice(0, 80), einheiten: einheiten || undefined, geschaetzt_nicht_aufgefuehrt: geschaetzt || undefined,
    hinweis: 'Felder, die aus Unterlagen übernommen wurden, mit Datei und Seite, soweit vermerkt. Felder ohne Vermerk hat der Nutzer selbst eingetragen oder die App berechnet.' };
}
/** Felder eines Akquise-Vorgangs (Exposé), noch ohne Objekt */
async function ausExpose(userId, vorgang) {
  if (!UUID.test(String(vorgang || ''))) return null;
  try {
    const r = await deps().query('SELECT ergebnis, created_at FROM mcp_einlesen WHERE id = $1 AND user_id = $2', [vorgang, userId]);
    if (!r.rowCount) return null;
    const e = _json(r.rows[0].ergebnis) || {};
    const felder = (Array.isArray(e.felder) ? e.felder : []).map((f) => { const w = (f.werte || [])[0] || {}; return { feld: f.feld, wort: f.wort || deps().feldWort(f.feld), wert: w.anzeige != null ? w.anzeige : w.wert, datei: w.datei || null, seite: w.seite != null ? w.seite : null, datum: _datum(r.rows[0].created_at), weg: 'Akquise-Exposé' }; });
    return { anzahl: felder.length, felder: felder.slice(0, 80), hinweis: 'Werte aus dem Exposé, mit Datei und Seite. Alles andere im Quick-Check sind Angaben des Nutzers oder Vorgaben.' };
  } catch (e) { return null; }
}

/* ══ Nachbereitung je Werkzeug (eine Stelle in mcpWerkzeuge.aufrufen) ═════ */
async function nachbereiten(ctx, name, args, erg) {
  if (!erg || typeof erg !== 'object' || Array.isArray(erg) || !ctx || !ctx.userId) return erg;
  const P = require('./pipeline');
  try {
    if (name === 'akquise_expose' && erg.ok === true && erg.vorgang) {
      const z = await P.exposeZuordnen(ctx, args || {}, erg);
      erg = Object.assign({ pipeline_id: z.pipeline_id }, erg, { pipeline: z });   /* pipeline_id OBEN (Hub 0.40.0: ref der Aufgabe „Exposé prüfen“) */
      /* v7150 · unklar, zu welchem angefragten Fall das Exposé gehört: Rückfrage oben, kein neuer Fall */
      if (z.zuordnung_unklar) { erg.zuordnung_unklar = z.zuordnung_unklar; erg.so_sagen = z.so_sagen + (erg.so_sagen ? ' ' + erg.so_sagen : ''); }
      /* v6150b · Hub 0.43.0: Offerte als mail_entwerfen { an: Absender, betreff, text, ref: pipeline_id }. ref lässt den Hub ein späteres
         Exposé derselben Adresse diesem Fall zuordnen. an nur, wenn der Hub eine Mail-Adresse als absender geschickt hat (nicht gespeichert). */
      const an = args && typeof args.absender === 'string' && /^[^\s@<>]{1,64}@[^\s@<>]{1,190}\.[a-z]{2,}$/i.test(args.absender.trim()) ? args.absender.trim().toLowerCase() : null;
      (Array.isArray(erg.naechste_aufrufe) ? erg.naechste_aufrufe : []).forEach((x) => {
        if (x && x.name === 'mail_entwurf' && x.arguments) { x.arguments.ref = z.pipeline_id; if (an) x.arguments.an = an; x.werkzeug_im_hub = 'mail_entwerfen'; }
      });
      const h = erg.marktpreisindikation && erg.marktpreisindikation.status === 'aus' ? await mpiHinweis(ctx.userId, 'akquise') : null;
      if (h) erg.einstellung_mpi = h;
      /* v7300 · im Connector nach dem Hochladen: Fall und Pipeline sind gebucht, die Auswertung kommt erst mit der Wahl (bewertung_frage).
         Hier nur das Nötigste, damit Claude nicht schon eine zweite Auswertung schreibt (Marcel 10.12.2026: „kommt doppelt“). */
      if (erg.bewertung_frage && ctx.kanal !== 'hub') {
        erg.quickcheck = { gerechnet: !!(erg.quickcheck && erg.quickcheck.gerechnet), zeigen: 'erst nach der Wahl Grobeinschätzung, mit quickcheck_auswertung (eine Ansicht)' };
        ['urteil', 'zielkaufpreis', 'verhandlungsspanne', 'offerte', 'offerte_grund', 'preis_passt', 'gesamturteil', 'links', 'chancen_und_risiken'].forEach((k) => { delete erg[k]; });
      }
    } else if (name === 'akquise_anlegen' && erg.ok === true && erg.objekt_id && args && args.vorgang) {
      const id = await P.objektAngelegt(ctx.userId, { vorgang: args.vorgang }, erg.objekt_id);
      if (id) erg.pipeline_id = id;
    } else if (name === 'immometrica_uebernehmen' && erg.ok === true && erg.objekt_id && args && args.angebot_id) {
      const id = await P.objektAngelegt(ctx.userId, { angebot_id: args.angebot_id }, erg.objekt_id);
      if (id) erg.pipeline_id = id;
    } else if (name === 'immometrica_treffer' && erg.ok === true && Array.isArray(erg.treffer) && erg.treffer.length) {
      const m = await P.stattFuerAngebote(ctx.userId, erg.treffer.map((t) => t.angebot_id).filter(Boolean));
      erg.treffer.forEach((t) => { if (m[t.angebot_id]) t.in_akquise = m[t.angebot_id]; });
    } else if (name === 'quickcheck_auswertung' && erg.ok !== false) {
      if (!erg.marktpreisindikation && !(args && args.akquise_vorgang)) {
        const h = await mpiHinweis(ctx.userId, 'quickcheck');
        if (h) erg.einstellung_mpi = h;
      }
      if (args && args.akquise_vorgang) {
        const u = await ausExpose(ctx.userId, args.akquise_vorgang); if (u) erg.aus_unterlagen = u;
        /* v7300 · Löschdatum der Unterlagen im Quick-Check (Zwischenspeicher, 7 Tage ohne Übernahme) */
        try { const lo = await require('./dokumente').loeschung(ctx.userId, args.akquise_vorgang); if (lo) erg.unterlagen_loeschung = lo; } catch (e) { /* Komfort */ }
      }
    } else if (name === 'objekt_steckbrief' && erg.ok !== false) {
      const id = erg.id || (erg.objekt && erg.objekt.id) || (args && args.id);
      const u = UUID.test(String(id || '')) ? await ausUnterlagen(ctx.userId, id) : null;
      if (u) erg.aus_unterlagen = u;
    } else if (name === 'einlesen_stand' && erg.ok !== false && erg.ziel && erg.ziel.id) {
      const u = await ausUnterlagen(ctx.userId, erg.ziel.id);
      if (u) erg.aus_unterlagen = u;
    } else if (name === 'tagesplan' && erg.ok !== false) {
      const h = await mpiHinweis(ctx.userId, 'akquise');
      if (h) erg.einstellung_mpi = h;
      try { const o = await P.offeneZahl(ctx.userId); if (Object.keys(o).length) erg.akquise_offen = o; } catch (e) { /* weiter */ }
    }
  } catch (e) {
    erg.nachbereitung_fehler = String((e && e.message) || e).slice(0, 160);
  }
  /* v6150b · Hub-Kanal: miete_annahme knapp (≤ 300 Zeichen JSON, der Hub kürzt längere Felder), Hub-nach-DealPilot.md 9a */
  if (ctx.kanal === 'hub' && erg.miete_annahme && typeof erg.miete_annahme === 'object') {
    try { erg.miete_annahme = require('./mietannahme').kompakt(erg.miete_annahme); } catch (e) { /* weiter mit vollem Objekt */ }
  }
  return erg;
}

/* ══ Katalog ═════════════════════════════════════════════════════════════ */
const WERKZEUGE = [
  { name: 'einstellung_mpi_automatik', stufe: 'schreiben', fn: einstellung_mpi_automatik, titel: 'Einstellung: Marktpreisindikation automatisch',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    beschreibung: 'Schaltet am Konto ein oder aus, ob DealPilot die Marktpreisindikation automatisch abruft: bereich quickcheck (Quick-Check im Connector mit '
      + 'vollständiger Anschrift) oder akquise (Exposés aus der Akquise). Kostet je Abruf 1 Marktpreisindikation aus dem Kontingent, je Anschrift einmal, '
      + 'Überbuchen geht nicht. Erster Aufruf nur Rückfrage mit Kosten und aktuellem Rest, gespeichert erst mit naechster_aufruf nach dem Ja. Wann nehmen: '
      + 'eine Antwort enthält einstellung_mpi und der Nutzer sagt ja, „hol die Marktpreisindikation immer automatisch“. Wann nicht: einen einzelnen Abruf '
      + '(marktpreis_ohne_objekt bzw. marktbericht_preis), andere Vorgaben (vorgaben_setzen).',
    parameter: { type: 'object', additionalProperties: false, required: ['bereich', 'an'], properties: {
      bereich: { type: 'string', enum: ['quickcheck', 'akquise'], description: 'quickcheck oder akquise' },
      an: { type: 'boolean', description: 'true einschalten, false ausschalten' } } } },
  { name: 'ablage_datei_oeffnen', stufe: 'lesen', fn: ablage_datei_oeffnen, titel: 'Datei der Ablage in DealPilot öffnen',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    beschreibung: 'Gibt einen Link, der eine Datei der DealPilot-Ablage (z. B. ein Exposé aus der Akquise) in DealPilot öffnet: ansehen, herunterladen, '
      + 'umbenennen, verschieben. Der Link braucht die Anmeldung im Browser und gilt nur im verbundenen Konto. Den Dateiinhalt gibt DealPilot nicht an Claude. '
      + 'Wann nehmen: „zeig mir das Exposé“, „ich will die Datei herunterladen oder bearbeiten“. Wann nicht: Werte aus der Datei (einlesen_stand, akquise_expose), '
      + 'Liste der Dateien (ablage_liste).',
    parameter: { type: 'object', additionalProperties: false, required: ['datei_id'], properties: {
      datei_id: { type: 'string', maxLength: 40, description: 'datei_id aus ablage_liste, akquise_expose (datei.datei_id) oder akquise_pipeline' } } } }
];

/** Registrierung (eine Zeile am Ende von mcpWerkzeuge.js, NACH visuell: die Hülle um quickcheck_auswertung braucht den Eintrag) */
function registrieren(eigene) {
  WERKZEUGE.forEach((w) => { if (!eigene.some((x) => x.name === w.name)) eigene.push(w); });
  require('./bestaetigung').VORSCHAU.einstellung_mpi_automatik = 'fn';
  const qc = eigene.find((w) => w.name === 'quickcheck_auswertung');
  if (qc && typeof qc.fn === 'function' && !qc.fn._v6150) qc.fn = qcHuelle(qc.fn);
}

module.exports = { WERKZEUGE, registrieren, BEREICH, wert, an, kosten, setzen, schluesselLesen, schluesselSetzen, bewahren, einstellung_mpi_automatik, mpiHinweis, mpiFuerQuickcheck, mpiSchluessel,
  qcHuelle, ablage_datei_oeffnen, ausUnterlagen, ausExpose, nachbereiten, _setzeDeps };
