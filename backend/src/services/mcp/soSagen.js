'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcp/soSagen.js — v6040 · Sprechbare Kurzantwort (so_sagen) und knappe Textfassung für Sprache
 *
 * Befund Makler-Hub 04.12.2026: Siri fragte „Wie viele Objekte im Bestand?“. Der content-Text von objekte_liste hatte
 * 12.952 Zeichen, portfolio_lesen 41.831. Der Hub kürzte, die Zählung fiel weg, das Modell rief erneut auf.
 *
 *   ergaenzen(name, erg)  setzt so_sagen (1 bis 3 kurze deutsche Sätze mit den Kernzahlen) und bei Listen die Zählung
 *                         (anzahl, anzahl_je_status). Gebildet NUR aus den Feldern des Ergebnisses selbst, keine zweite
 *                         Rechnung, keine Datenbank. Gilt für alle Kanäle (Claude, Hub, Alexa).
 *   kurz(name, erg, max)  knappe Textfassung für Hub und Alexa: so_sagen vorn, danach die wichtigsten Felder als JSON,
 *                         höchstens max Zeichen (Vorgabe 3.000). Das volle Ergebnis bleibt in structuredContent.
 *
 * Sprechbar heißt: keine Tabellen, kein Markdown, kein „–“ und kein „;“, Einheiten ausgeschrieben (Euro, Prozent,
 * Quadratmeter), Beträge mit Tausenderpunkt.
 * ═══════════════════════════════════════════════════════════════════════════ */

const MAX = 3000;

/* Die Werkzeuge der Sprach-Kurzliste (Hub 0.34.6), für die so_sagen gebildet wird. Dazu jede Rückfrage (frage). */
const WERKZEUGE = ['portfolio_lesen', 'objekte_liste', 'objekte_rangliste', 'objekt_kennzahlen', 'objekt_schnellblick',
  'cashflow_hebel_portfolio', 'steuer_checkliste', 'mietspiegel', 'hilfe_suchen', 'objekt_anlegen', 'marktbericht_preis',
  'marktbericht_abrufen'];

function _zahl(v) {
  if (v == null || v === '') return null;
  const n = typeof v === 'number' ? v : Number(String(v).replace(/\./g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}
function _euro(v) {
  const n = _zahl(v);
  if (n == null) return null;
  return (n < 0 ? 'minus ' : '') + Math.round(Math.abs(n)).toLocaleString('de-DE') + ' Euro';
}
function _komma(v, st) {
  const n = _zahl(v);
  if (n == null) return null;
  return n.toLocaleString('de-DE', { minimumFractionDigits: st || 0, maximumFractionDigits: st == null ? 2 : st });
}
/* „SEHR GUT“ → „Sehr gut“ (Kamelschrift im Fließtext, CLAUDE.md Score-Stufen) */
function _stufe(s) {
  const t = String(s || '').trim().toLowerCase();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : null;
}
function _objekte(n) { return n === 1 ? 'ein Objekt' : n + ' Objekte'; }

/** Text sprechbar machen: Einheiten aus, Markdown und Satzzeichen, die Sprache nicht trägt, weg. */
function sprechbar(t) {
  let s = String(t == null ? '' : t);
  s = s.replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '$1').replace(/https?:\/\/\S+/g, '');
  s = s.replace(/[*_`#>|]/g, ' ');
  s = s.replace(/EUR\s*\/\s*Jahr|€\s*\/\s*Jahr|€ p\.\s?a\./g, ' Euro im Jahr').replace(/(EUR|€)\s*\/\s*Monat/g, ' Euro im Monat');
  s = s.replace(/(EUR|€)\s*\/\s*m²/g, ' Euro je Quadratmeter');
  s = s.replace(/€|\bEUR\b/g, ' Euro').replace(/\s?%/g, ' Prozent').replace(/m²|\bqm\b/g, ' Quadratmeter');
  s = s.replace(/(\d)\s*[–—]\s*(\d)/g, '$1 bis $2').replace(/\s*[–—]\s*/g, ', ').replace(/\s-\s/g, ', ').replace(/;/g, ',');
  s = s.replace(/(^|[\s(])-(\d)/g, '$1minus $2');
  s = s.replace(/\s*\n+\s*/g, ' ').replace(/\s{2,}/g, ' ').replace(/\s+([.,!?:])/g, '$1').replace(/,\s*,/g, ',').replace(/\.\s*\./g, '.');
  return s.trim();
}
function _satz(t) {
  const s = sprechbar(t).replace(/[,:]\s*$/, '');
  if (!s) return '';
  return /[.!?]$/.test(s) ? s : s + '.';
}
/* Erste n Sätze eines Textes */
function _ersteSaetze(t, n) {
  const s = sprechbar(t);
  const teile = s.match(/[^.!?]+[.!?]+/g) || (s ? [s] : []);
  return teile.slice(0, n || 2).join(' ').trim();
}
function _saetze(liste) { return liste.filter(Boolean).map(_satz).filter(Boolean).slice(0, 3).join(' '); }
/* Wert aus einem fertig formatierten Text („1.234 EUR/Jahr  — ohne …“): nur der Teil vor dem Zusatz */
function _vorn(t) { return t == null ? null : String(t).split(/\s{2,}|\s[—–]\s|\s=\s|\(/)[0].trim() || null; }
/* Rückfragen aus mcpWerkzeuge / bestaetigung.js: „Antworte Ja oder Nein“ gehört nicht in den Satz, das macht der Kanal */
function _frage(f) {
  return sprechbar(String(f || '').replace(/Antworte\s*\*?Ja\*?\s*oder\s*\*?Nein\*?\.?/gi, '').replace(/^Bestätigung:\s*/i, ''));
}

/* v6130 · Rückfragen des Quick-Checks als kurzes Wort */
/* v6130 · Befund Prod 04.12.: der Hub kürzt Felder über 300 Zeichen. Fehlende Angaben stehen deshalb ausdrücklich und kurz im Satz. */
const FELD_WORT = { kaufpreis: 'der Kaufpreis', nettokaltmiete_monat: 'die Kaltmiete', wohnflaeche: 'die Wohnfläche', wfl: 'die Wohnfläche', plz: 'die PLZ', ort: 'der Ort',
  hausgeld_monat: 'die Bewirtschaftung', nicht_umlagefaehig_prozent: 'die Bewirtschaftung', nicht_umlagefaehig_jahr: 'die Bewirtschaftung', zins: 'der Zins', tilgung: 'die Tilgung', objart: 'die Objektart' };
function _fehltSatz(felder) {
  const w = (felder || []).map((f) => FELD_WORT[f] || null).filter((x, n, l) => x && l.indexOf(x) === n);
  if (!w.length) return null;
  return 'Für den Quick-Check ' + (w.length === 1 ? 'fehlt ' : 'fehlen ') + (w.length === 1 ? w[0] : w.slice(0, -1).join(', ') + ' und ' + w[w.length - 1]);
}

/* ── je Werkzeug ── */
const BILDEN = {
  objekte_liste(e) {
    const L = Array.isArray(e.objekte) ? e.objekte : null;
    if (!L) return null;
    const je = { bestand: 0, in_pruefung: 0, verloren: 0 };
    L.forEach((o) => { if (o && je[o.status] != null) je[o.status]++; });
    e.anzahl = L.length;
    e.anzahl_je_status = je;
    const teile = [];
    if (je.bestand) teile.push(je.bestand + ' im Bestand');
    if (je.in_pruefung) teile.push(je.in_pruefung + ' in Prüfung');
    if (je.verloren) teile.push(je.verloren + ' verloren');
    /* v6390 · mit Suchwort (objekte_liste suche): die Zählung gilt dem Suchwort, nicht dem ganzen Bestand */
    const zu = e.filter && e.filter.suche ? 'Zu „' + e.filter.suche + '“ hast du ' : 'Du hast ';
    if (!L.length && e.filter) return zu + 'kein Objekt' + (e.anzahl_gesamt ? ', insgesamt sind es ' + e.anzahl_gesamt : '') + '.';
    if (!L.length) return 'Du hast noch keine Objekte in DealPilot.';
    const s1 = zu + _objekte(L.length) + (teile.length ? ', ' + (teile.length > 1 ? teile.slice(0, -1).join(', ') + ' und ' + teile[teile.length - 1] : teile[0]) : '');
    const mitScore = L.filter((o) => _zahl(o.dealscore) != null).sort((a, b) => b.dealscore - a.dealscore);
    const s2 = mitScore.length ? 'Den besten Deal-Score hat ' + (mitScore[0].adresse || 'ein Objekt ohne Anschrift') + ' mit ' + mitScore[0].dealscore : null;
    return _saetze([s1, s2]);
  },

  portfolio_lesen(e) {
    if (e.vorhanden === false) return 'Es liegt noch kein Portfolio-Stand vor. Öffne DealPilot einmal, dann sind die Zahlen da.';
    const bil = (e.daten && e.daten.vermoegensbilanz) || {};
    const ang = _zahl(e.objekte_angelegt), best = _zahl(e.objekte_im_bestand);
    if (best != null) e.anzahl = best;
    const s1 = ang != null && best != null && ang !== best ? 'Du hast ' + _objekte(ang) + ' angelegt, davon ' + best + ' im Bestand'
      : best != null ? 'Du hast ' + _objekte(best) + ' im Bestand' : null;
    const cf = _euro(bil.cashflow_nach_steuer_eur_jahr);
    const s2 = cf ? 'Der Cashflow nach Steuer im Bestand liegt bei ' + cf + ' im Jahr' : null;
    const rest = _euro(bil.restschuld_heute_eur), miete = _euro(bil.miete_kalt_eur_jahr);
    const s3 = rest || miete ? [miete ? 'Die Kaltmiete beträgt ' + miete + ' im Jahr' : null, rest ? 'die Restschuld ' + rest : null].filter(Boolean).join(', ') : null;
    return _saetze([s1, s2, s3]);
  },

  objekte_rangliste(e) {
    if (e.vorhanden === false) return 'Es liegt noch kein Portfolio-Stand vor. Öffne DealPilot einmal, dann gibt es die Rangliste.';
    const L = Array.isArray(e.rangliste) ? e.rangliste : [];
    if (!L.length) return e.gefiltert_auf ? 'Im Bestand ist kein Objekt der Art ' + e.gefiltert_auf + '.' : 'Im Bestand ist noch kein Objekt.';
    const lab = e.sortiert_nach || 'Investor Deal Score';
    const name = (z) => [z.name, z.ort && String(z.name || '').indexOf(z.ort) < 0 ? 'in ' + z.ort : null].filter(Boolean).join(' ');
    const wert = (z) => { const v = z[lab]; return v && !/nicht gerechnet/.test(v) ? sprechbar(v) : null; };
    const s0 = e.gefiltert_auf ? 'Gezeigt sind nur ' + L.length + ' von ' + e.von_insgesamt + ' Objekten, die Objektart ' + e.gefiltert_auf : null;
    const s1 = 'Nach ' + lab + ' liegt ' + name(L[0]) + ' vorn' + (wert(L[0]) ? ' mit ' + wert(L[0]) : '');
    const s2 = L.length > 1 ? 'Danach folgen ' + L.slice(1, 3).map((z) => name(z) + (wert(z) ? ' mit ' + wert(z) : '')).join(' und ') : null;
    return _saetze([s0, s1, s2]);
  },

  objekt_kennzahlen(e) {
    if (e.gefunden === false) return 'Zu dieser Angabe finde ich kein Objekt.';
    const kz = e.kennzahlen || {};
    const sc = _zahl(e.dealpilot_score);
    const s1 = (e.adresse || 'Das Objekt') + (sc != null ? ' hat einen DealPilot-Score von ' + sc + (e.dealpilot_stufe ? ', Stufe ' + _stufe(e.dealpilot_stufe) : '') : '');
    const ids = _zahl(e.investor_deal_score);
    const s2 = ids != null ? 'Der Investor Deal Score ist ' + ids : null;
    const cfm = _vorn(kz['Cashflow nach Steuer je Monat']), cfj = _vorn(kz['Cashflow nach Steuer']);
    const s3 = cfm ? 'Der Cashflow nach Steuer liegt bei ' + cfm : cfj ? 'Der Cashflow nach Steuer liegt bei ' + cfj : null;
    return _saetze([s1, s2, s3]);
  },

  objekt_schnellblick(e) {
    if (e.gefunden === false) return 'Zu dieser Angabe finde ich kein Objekt.';
    const r = e.rechnung || {}, b = e.bewertung || {};
    const sc = _zahl(b.dealpilot_score);
    const s1 = (e.adresse || 'Das Objekt') + (sc != null ? ' hat einen Deal-Score von ' + sc + (b.stufe ? ', Stufe ' + _stufe(b.stufe) : '') : '');
    const bmr = _vorn(r.bruttomietrendite), fak = _vorn(r.kaufpreisfaktor);
    const s2 = bmr || fak ? [bmr ? 'Die Bruttomietrendite ist ' + bmr : null, fak ? 'der Kaufpreisfaktor ' + fak : null].filter(Boolean).join(', ') : null;
    const cf = b.kennzahlen && _vorn(b.kennzahlen.cashflow_monat);
    const s3 = cf ? 'Der Cashflow liegt bei ' + cf.replace(/ vor Steuer$/, '') + ' im Monat vor Steuer' : null;
    return _saetze([s1, s2, s3]);
  },

  cashflow_hebel_portfolio(e) {
    if (e.vorhanden === false) return 'Es liegt noch kein Portfolio-Stand vor. Öffne DealPilot einmal, dann rechne ich die Hebel.';
    const s1 = e.cashflow_nach_steuer ? 'Dein Bestand bringt nach Steuer ' + _vorn(e.cashflow_nach_steuer) + (e.kapitaldienst ? ', der Kapitaldienst liegt bei ' + _vorn(e.kapitaldienst) : '') : null;
    const sw = Array.isArray(e.schwaechste_objekte) ? e.schwaechste_objekte : [];
    if (Array.isArray(e.schwaechste_objekte)) e.anzahl_negativ = sw.length;
    const s2 = sw.length ? 'Am meisten kostet ' + (sw[0].name || 'ein Objekt') + (sw[0].cashflow ? ' mit ' + sw[0].cashflow : '') : 'Kein Objekt hat einen negativen Cashflow nach Steuer';
    const h = Array.isArray(e.hebel_der_schwaechsten) && e.hebel_der_schwaechsten[0] && Array.isArray(e.hebel_der_schwaechsten[0].hebel) ? e.hebel_der_schwaechsten[0].hebel[0] : null;
    const s3 = h && (h.hebel || h.name) ? 'Der erste Hebel dort ist ' + (h.hebel || h.name) + (h.wirkung_eur_jahr || h.wirkung ? ' mit ' + _vorn(h.wirkung_eur_jahr || h.wirkung) : '') : null;
    return _saetze([s1, s2, s3]);
  },

  steuer_checkliste(e) {
    if (e.ok === false) return null;
    if (!e.anzahl) return e.hinweis ? _ersteSaetze(e.hinweis, 2) : 'Für dieses Jahr ist kein Objekt im Bestand.';
    const a = e.ampeln || {};
    e.anzahl_je_status = { rot: a.rot || 0, gelb: a.gelb || 0, gruen: a.gruen || 0 };
    const teile = [a.rot ? a.rot + ' mit Lücken' : null, a.gelb ? a.gelb + ' teilweise fertig' : null, a.gruen ? a.gruen + ' vollständig' : null].filter(Boolean);
    const s1 = 'Für die Steuer ' + e.jahr + ' hast du ' + _objekte(e.anzahl) + ' im Bestand' + (teile.length ? ', ' + teile.join(', ') : '');
    const o = Array.isArray(e.objekte) ? e.objekte.find((x) => x.fehlt > 0) : null;
    const s2 = o ? 'Am meisten fehlt bei ' + (o.adresse || 'einem Objekt') + ', ' + (o.fehlt === 1 ? 'ein Punkt' : o.fehlt + ' Punkte') : 'Es fehlt nichts mehr';
    return _saetze([s1, s2]);
  },

  mietspiegel(e) {
    if (e.ok === false) return null;
    const k = e.mietspiegel || {};
    const s1 = (k.gemeinde ? k.gemeinde + ': ' : '') + (k.art === 'qualifiziert' ? 'es gibt einen qualifizierten Mietspiegel' : k.art === 'einfach' ? 'es gibt einen einfachen Mietspiegel' : 'es gibt keinen nutzbaren Mietspiegel');
    const w = (e.wohnungen || [])[0];
    const v = w && w.ortsuebliche_vergleichsmiete;
    let s2 = null;
    if (v && _zahl(v.eur_qm) != null) {
      s2 = 'Die ortsübliche Vergleichsmiete liegt bei ' + (v.ungefaehr ? 'etwa ' : '') + _komma(v.eur_qm, 2) + ' Euro je Quadratmeter'
        + (_zahl(v.eur_monat) != null ? ', rund ' + _euro(v.eur_monat) + ' im Monat' : '');
    } else if (w) s2 = 'Für diese Wohnung gibt es keinen Wert' + ((e.fehlende_angaben || []).length ? ', es fehlt ' + e.fehlende_angaben.map((f) => f.feld).slice(0, 2).join(' und ') : '');
    const s3 = w && w.stufe === 'naeherung_n' ? 'Das ist die DealPilot-Näherung, kein Mietspiegelwert' : null;
    return _saetze([s1, s2, s3]);
  },

  hilfe_suchen(e) {
    if (!e.treffer) return 'Dazu steht nichts in der Hilfe von DealPilot.';
    /* v6430 · die Antwort der ganzen Hilfe (services/mcp/hilfe.js), sonst wie bisher der erste Abschnitt */
    if (e.antwort && e.antwort.text) return _saetze([(e.antwort.quelle ? 'Laut ' + e.antwort.quelle + (e.antwort.thema && e.antwort.thema !== e.antwort.quelle ? ' unter ' + e.antwort.thema : '') : 'Laut Hilfe') + ': ' + _ersteSaetze(e.antwort.text, 2)]).slice(0, 400);
    const a = (e.abschnitte || [])[0] || {};
    return _saetze([(a.thema ? 'Laut Hilfe unter ' + a.thema : 'Laut Hilfe') + ': ' + _ersteSaetze(a.text, 2)]).slice(0, 400);
  },

  objekt_anlegen(e) {
    if (e.grenze_erreicht) return 'Die Objektgrenze deines Pakets ist erreicht, ' + e.anzahl + ' von ' + e.grenze + '. Ich habe nichts angelegt.';
    if (e.ok !== true || !e.id) return null;
    const u = e.uebernommen || {};
    const adr = [[u.str, u.hnr].filter(Boolean).join(' '), u.ort ? 'in ' + u.ort : null].filter(Boolean).join(' ');
    const fo = e.fortschritt ? String(e.fortschritt).replace(/Bloecken/, 'Blöcken') : null;
    return _saetze(['Ich habe das Objekt ' + (adr || '') + ' in DealPilot angelegt', fo ? fo + ' sind ausgefüllt' : null]);
  },

  marktbericht_preis(e) {
    if (Array.isArray(e.stufen)) {
      const n = e.stufen.map((x) => x.name).filter(Boolean);
      return _saetze([(e.gilt_fuer ? 'Für ' + e.gilt_fuer + ' gibt es ' : 'Es gibt ') + (n.length === 1 ? 'eine Stufe: ' + n[0]
        : n.length + ' Stufen: ' + n.slice(0, -1).join(', ') + ' und ' + n[n.length - 1]), 'Welche möchtest du?']);
    }
    if (e.abrufbar === false && Array.isArray(e.fehlende_angaben)) {
      return _saetze([(e.name || 'Diese Stufe') + ' ist für ' + (e.gilt_fuer || 'dieses Objekt') + ' noch nicht abrufbar', 'Es fehlt ' + e.fehlende_angaben.slice(0, 3).join(', ')]);
    }
    if (e.kontingent_leer) return _saetze(['Für ' + (e.name || 'diese Stufe') + ' ist dein Kontingent aufgebraucht']);
    return null;   /* mit Stufe: die Rückfrage (frage) */
  },

  /* v6080 · Akquise, ImmoMetrica, geführte Eingabe */
  akquise_expose(e) {
    if (e.ok !== true) return e.hinweis ? _ersteSaetze(e.hinweis, 2) : null;
    const k = e.eckdaten || {}, q = e.quickcheck || {};
    const s1 = 'Das Exposé ' + (k.adresse ? 'für ' + k.adresse + ' ' : '') + 'ist eingelesen' + (e.datei && e.datei.ablage === 'abgelegt' ? ' und im Ordner Akquise abgelegt' : e.datei && e.datei.ablage === 'zwischengespeichert' ? ' und bis zur Entscheidung im Zwischenspeicher der Akquise' : '');
    /* v6130 · „Score 41, Solide. Zielkaufpreis 228.000 Euro, also 17.000 Euro unter dem Angebot. Ich schlage eine Offerte über 228.000 Euro vor.“
       Gebildet aus urteil, zielkaufpreis, verhandlungsspanne und offerte des Ergebnisses (mcp/offerte.js satz) */
    let s2 = null;
    if (q.gerechnet) {
      s2 = require('./offerte').satz({ urteil: e.urteil, zielkaufpreis: e.zielkaufpreis, verhandlungsspanne: e.verhandlungsspanne, offerte: e.offerte }, q.score, _stufe(q.stufe));
      if (e.urteil && e.urteil.wort && !e.offerte && e.urteil.verdict !== 'PASS' && e.urteil.verdict !== 'HALTEN') s2 = s2 + ' ' + e.urteil.wort + '.';
    } else if (e.gesamturteil && e.gesamturteil.verdict === 'HALTEN') s2 = 'Das Objekt ist bei dir im Bestand, keine Offerte';
    else if (e.fehlende_felder && e.fehlende_felder.length) s2 = _fehltSatz(e.fehlende_felder);
    const s3 = e.dublette && e.dublette.objekte && e.dublette.objekte.length
      ? 'Die Anschrift gibt es schon als Objekt' + (e.dublette.objekte[0].objektnummer ? ' ' + e.dublette.objekte[0].objektnummer : '')
      : (e.bestaetigung_noetig && e.frage ? _frage(e.frage) : (e.offerte ? 'Soll ich die Offerte als Mail an den Makler vorbereiten oder es als Objekt anlegen?' : (e.marktpreisindikation && e.marktpreisindikation.spanne ? 'Soll ich es als Objekt anlegen?' : 'Soll ich es als Objekt anlegen oder eine Marktpreisindikation holen?')));
    /* v6170 · angenommene Kaltmiete immer nennen (Marcel 04.12.2026: „Aber wir müssen es natürlich auch angeben.“) */
    const m = e.miete_annahme && e.miete_annahme.angenommen ? e.miete_annahme : null;
    if (m) {
      const alle = (l) => l.filter(Boolean).map(_satz).filter(Boolean).join(' ');
      const mK = 'Kaltmiete angenommen: ' + String(m.eur_qm).replace('.', ',') + ' Euro je Quadratmeter, ' + Math.round(m.eur_monat).toLocaleString('de-DE') + ' Euro im Monat';
      const stufen = [[s1, m.hinweis, s2, s3], ['Das Exposé ist eingelesen', m.hinweis, s2, s3], [m.hinweis, s2, s3], [m.hinweis, s2], [mK, s2], [m.hinweis]];
      for (const l of stufen) { const t = alle(l); if (t.length <= 300) return t; }
      return alle([mK]).slice(0, 300);
    }
    let t = _saetze([s1, s2, s3]);
    if (t.length > 300) t = _saetze(['Das Exposé ist eingelesen', s2, s3]);   /* v6130 · der Hub kürzt über 300 Zeichen */
    if (t.length > 300) t = _saetze([s2, s3]);
    return t;
  },
  akquise_anlegen(e) {
    if (e.ok !== true) return e.hinweis ? _ersteSaetze(e.hinweis, 2) : null;
    return _saetze(['Ich habe das Objekt ' + (e.neu_angelegt ? 'im Status In Prüfung angelegt' : 'ergänzt') + ' und das Exposé dort abgelegt']);
  },
  immometrica_treffer(e) {
    if (e.ok !== true) return e.hinweis ? _ersteSaetze(e.hinweis, 1) : null;
    if (Array.isArray(e.suchauftraege)) {
      const ev = (e.ereignisse || []).length;
      return _saetze(['Du hast ' + e.suchauftraege.length + (e.suchauftraege.length === 1 ? ' Suchauftrag' : ' Suchaufträge') + ' bei ImmoMetrica',
        ev ? 'In den letzten 14 Tagen gab es ' + ev + (ev === 1 ? ' Meldung' : ' Meldungen') + ' wie neue Angebote oder gesenkte Preise' : null]);
    }
    const L = Array.isArray(e.treffer) ? e.treffer : [];
    if (!L.length) return 'In dieser Suche gibt es gerade keine Angebote.';
    const b = L.filter((t) => _zahl(t.bruttorendite_pct) != null).sort((x, y) => y.bruttorendite_pct - x.bruttorendite_pct)[0];
    return _saetze(['Die Suche hat ' + (e.insgesamt != null ? e.insgesamt : L.length) + ' Angebote',
      b ? 'Die höchste Bruttorendite hat ' + (b.adresse || b.titel || 'ein Angebot') + ' mit ' + _komma(b.bruttorendite_pct, 2) + ' Prozent bei ' + _euro(b.kaufpreis_eur) : null]);
  },
  immometrica_uebernehmen(e) {
    if (e.ok !== true) return e.hinweis ? _ersteSaetze(e.hinweis, 1) : null;
    return _saetze(['Ich habe das Angebot ' + ((e.angebot && (e.angebot.adresse || e.angebot.titel)) || '') + ' als Objekt im Status In Prüfung angelegt']);
  },
  objekt_gefuehrt(e) {
    if (e.ok !== true) return e.hinweis ? _ersteSaetze(e.hinweis, 1) : null;
    const k = e.kennzahlen || {};
    const s1 = e.pflicht_erfasst && k.gerechnet && k.score != null ? 'Die Pflichtangaben sind erfasst, der Deal-Score liegt bei ' + k.score + (k.stufe ? ', Stufe ' + _stufe(k.stufe) : '') : null;
    const s2 = e.schritt ? sprechbar(e.schritt.frage) : 'Alle Schritte sind beantwortet';
    const s3 = e.bestaetigung_noetig && e.frage ? _frage(e.frage) : null;
    return _saetze([s1, s3, s2]);
  },

  marktbericht_abrufen(e) {
    if (e.ok !== true) return null;
    const z = e.zahlen || {};
    const s1 = (e.name || 'Der Bericht') + ' für ' + (e.abgerufen_fuer || 'das Objekt') + ' ist fertig';
    const mw = _zahl(z.marktwert_eur);
    const s2 = mw != null ? 'Der Marktwert liegt bei etwa ' + _euro(mw)
      + (_zahl(z.spanne_von_eur) != null && _zahl(z.spanne_bis_eur) != null ? ', Spanne ' + _euro(z.spanne_von_eur) + ' bis ' + _euro(z.spanne_bis_eur) : '')
      : _zahl(z.ertragswert_eur) != null ? 'Der Ertragswert liegt bei ' + _euro(z.ertragswert_eur) : null;
    const s3 = e.stufe === 3 ? null : 'Das ist eine Indikation, kein Gutachten';
    return _saetze([s1, s2, s3]);
  }
};

/**
 * so_sagen und Zählung ins Ergebnis. Gibt eine flache Kopie zurück, das Original bleibt unberührt.
 * Ein vorhandenes so_sagen der Bot-Werkzeuge (Anweisungen ans Modell) wird für diese Werkzeuge ersetzt.
 */
const KOMBI = { akquise_expose: true, objekt_gefuehrt: true };
function ergaenzen(name, erg) {
  if (!erg || typeof erg !== 'object' || Array.isArray(erg)) return erg;
  const e = Object.assign({}, erg);
  let s = null;
  try {
    /* v6080 · bei Akquise und geführter Eingabe gehört die Rückfrage in den Satz, ersetzt ihn aber nicht */
    if (KOMBI[name] && BILDEN[name]) s = BILDEN[name](e);
    else if (e.bestaetigung_noetig && e.frage) s = _frage(e.frage);
    else if (BILDEN[name]) s = BILDEN[name](e);
  } catch (x) { s = null; }
  if (s) e.so_sagen = s;
  else if (BILDEN[name] && typeof e.so_sagen === 'string') e.so_sagen = sprechbar(e.so_sagen);
  return e;
}

/* ── Knappe Fassung für Hub und Alexa ── */
const WEG = { _darstellung: 1, begriffe: 1, rumpf: 1, bericht_text: 1, daten: 1, kennzahlen_block: 1, hinweis_claude: 1, hinweis_anzahl: 1,
  hinweis_pdf: 1, so_sagen: 1, auswahl: 1, so_sagen_anzahl: 1 };

/* Je Objekt nur das Wichtigste (Nummer, Anschrift, Status, Score, Cashflow) */
const LISTEN = {
  objekte_liste: (e) => ({ anzahl: e.anzahl, anzahl_je_status: e.anzahl_je_status,
    objekte: (e.objekte || []).map((o) => _ohneLeer({ id: o.id, nummer: o.objektnummer, adresse: o.adresse, status: o.status_text,
      score: o.dealscore, investor_score: o.investor_deal_score })) }),
  portfolio_lesen: (e) => {
    if (e.vorhanden === false) return null;
    const d = e.daten || {};
    return { vorhanden: true, stand: e.stand, objekte_angelegt: e.objekte_angelegt, objekte_im_bestand: e.objekte_im_bestand,
      portfolio_score: d.portfolio_score, summen: e.so_schreiben,
      objekte: (d.objekte || []).map((o) => _ohneLeer({ id: o.id, name: o.name, ort: o.ort,
        cashflow_nach_steuer_eur_jahr: o.cashflow_nach_steuer_eur_jahr, score: o.dealpilot_score, investor_score: o.investor_deal_score })) };
  },
  objekte_rangliste: (e) => {
    if (!Array.isArray(e.rangliste)) return null;
    const lab = e.sortiert_nach;
    return { anzahl: e.anzahl, von_insgesamt: e.von_insgesamt, gefiltert_auf: e.gefiltert_auf, sortiert_nach: lab, stand: e.stand,
      rangliste: e.rangliste.map((z) => _ohneLeer({ platz: z.platz, id: z.id, name: z.name, ort: z.ort, wert: lab ? z[lab] : undefined,
        cashflow: z['Cashflow nach Steuer'], score: z['DealPilot-Score'] })) };
  },
  steuer_checkliste: (e) => {
    if (!Array.isArray(e.objekte)) return null;
    return { jahr: e.jahr, anzahl: e.anzahl, ampeln: e.ampeln,
      objekte: e.objekte.map((o) => _ohneLeer({ id: o.id, adresse: o.adresse, ampel: o.ampel, fehlt: o.fehlt, teilweise: o.teilweise,
        offen: (o.punkte || []).filter((p) => p.stand === 'fehlt').map((p) => p.punkt).slice(0, 6) })) };
  }
};
/* v6080 · Wunsch Makler-Hub 04.12.2026: der Einmal-Token gehört nicht in den Text, den ein Sprachmodell liest. Im knappen Text
   steht naechster_aufruf nur als Werkzeugname plus „Bestätigung nötig“. Hub und Alexa lesen den vollständigen naechster_aufruf
   (mit bestaetigung) aus structuredContent (alexaSkill.js merkt ihn sich dort), der Claude-Kanal /mcp nutzt kurz() nicht. */
function _ohneToken(n) {
  if (!n || typeof n !== 'object') return n;
  return { name: n.name, bestaetigung_noetig: true, vollstaendig_in: 'structuredContent' };
}
function _ohneLeer(o) { Object.keys(o).forEach((k) => { if (o[k] == null || o[k] === '') delete o[k]; }); return o; }

function _schlank(x, tiefe, lim) {
  if (x == null || typeof x !== 'object') return typeof x === 'string' && x.length > lim.s ? x.slice(0, lim.s) + ' …' : x;
  if (tiefe > 4) return undefined;
  if (Array.isArray(x)) {
    const a = x.slice(0, lim.a).map((y) => _schlank(y, tiefe + 1, lim));
    if (x.length > lim.a) a.push('… ' + (x.length - lim.a) + ' weitere (vollständig in structuredContent)');
    return a;
  }
  const o = {};
  const fehlerFall = x.ok === false || x.nicht_ausgefuehrt === true || !!x.gesperrt;
  Object.keys(x).forEach((k) => {
    if (tiefe === 0 && WEG[k]) return;
    if (tiefe === 0 && k === 'hinweis' && !fehlerFall) return;
    if (k === 'naechster_aufruf') { o[k] = _ohneToken(x[k]); return; }   /* v6080 · nur Name, nie der Token (der steht in structuredContent) */
    const v = _schlank(x[k], tiefe + 1, lim);
    if (v !== undefined && v !== null) o[k] = v;
  });
  return o;
}

/* Liste so weit kürzen, dass der Text passt; die Zählung bleibt immer drin. */
function _passend(kopf, obj, max) {
  const json = (o) => { try { return JSON.stringify(o); } catch (e) { return '{}'; } };
  let t = kopf + json(obj);
  if (t.length <= max) return { t: t, o: obj };
  /* die längste Liste wird gekürzt */
  const lk = Object.keys(obj).filter((k) => Array.isArray(obj[k]) && obj[k].length).sort((a, b) => json(obj[b]).length - json(obj[a]).length)[0];
  let o = obj;
  if (lk) {
    const voll = obj[lk];
    const mit = (n) => { const x = Object.assign({}, obj); x[lk] = voll.slice(0, n); x[lk + '_weitere'] = voll.length - n; x.vollstaendig_in = 'structuredContent'; return x; };
    /* größte Zahl Einträge, die noch passt (Halbierung) */
    let lo = 0, hi = voll.length - 1;
    while (lo < hi) { const m = Math.ceil((lo + hi) / 2); if ((kopf + json(mit(m))).length <= max) lo = m; else hi = m - 1; }
    o = mit(lo);
    t = kopf + json(o);
    if (t.length <= max) return { t: t, o: o };
  }
  return { t: t.slice(0, max - 2) + ' …', o: o };
}

/**
 * Knappe Textfassung für Hub und Alexa. → { text, objekt }
 * text: so_sagen vorn, dann die wichtigsten Felder als JSON, höchstens max Zeichen.
 * objekt: dieselben Felder als Objekt (mit so_sagen), für die Sprach-KI von Alexa.
 */
function kurz(name, erg, max) {
  max = max || MAX;
  if (!erg || typeof erg !== 'object' || Array.isArray(erg)) {
    const t = String(erg == null ? '' : erg);
    return { text: t.slice(0, max), objekt: { wert: t.slice(0, max) } };
  }
  const kopf = erg.so_sagen ? 'so_sagen: ' + erg.so_sagen + '\n\n' : '';
  let obj = LISTEN[name] ? LISTEN[name](erg) : null;
  if (obj) {
    ['bestaetigung_noetig', 'frage', 'naechster_aufruf', 'gueltig_bis', 'hinweis_kanal'].forEach((k) => { if (erg[k] !== undefined) obj[k] = k === 'naechster_aufruf' ? _ohneToken(erg[k]) : erg[k]; });
    obj = _ohneLeer(obj);
  } else {
    obj = _schlank(erg, 0, { s: 400, a: 12 });
    if ((kopf + JSON.stringify(obj)).length > max) obj = _schlank(erg, 0, { s: 160, a: 5 });
    if ((kopf + JSON.stringify(obj)).length > max) obj = _schlank(erg, 0, { s: 90, a: 3 });
  }
  const p = _passend(kopf, obj, max);
  return { text: p.t, objekt: Object.assign(erg.so_sagen ? { so_sagen: erg.so_sagen } : {}, p.o) };
}

module.exports = { ergaenzen, kurz, sprechbar, WERKZEUGE, MAX, _BILDEN: BILDEN };
