'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcp/unterlagen.js — v7390 · Ansicht „Unterlagen geprüft“ für akquise_expose
 *
 * Befund aus dem echten Staging-Lauf mit den 15 Testunterlagen (10.12.2026): akquise_expose lieferte Risiken, Sonderumlagen, Rücklage,
 * Baulasten, Erledigtes und Hinweise nur als Text bzw. JSON, ohne Ansicht. Hier entsteht daraus EIN Block `unterlagen_geprueft` und die
 * Ansicht ui://dealpilot/unterlagen-v7450.html (ui/unterlagen.html, Karten wie die übrigen Ansichten, Herkunft je Punkt):
 *   · offene Risiken nach Schwere (ohne Baulasten, ohne die Sonderumlage, die als Belastung steht)
 *   · kommende Belastungen (Sonderumlagen mit Betrag, Fälligkeit bzw. Raten, Status, Herkunft)
 *   · Erhaltungsrücklage zu den Stichtagen
 *   · Baulasten
 *   · Erledigtes (Maßnahmen mit Abschluss, vergangene Umlagen) und Überholtes (durch jüngeren Beschluss ersetzt)
 *   · Hinweise (Grundschuld, ohne Gläubiger)
 *   · Argumente für die Besichtigung bzw. Verhandlung: NUR aus belegten Punkten dieser Liste, sachlich, kein Betrag, der nicht in den
 *     Unterlagen steht, keine Schätzung.
 * Rein rechnend aus dem, was akquise.unterlagenAuswertung gesammelt hat. Kundentext ohne „–“ und „;“, keine Datenquellen-Namen,
 * kein Bankname (die Grundschuld ist ein Hinweis ohne Gläubiger, dokumentSchemas.js).
 * ═══════════════════════════════════════════════════════════════════════════ */
const fs = require('fs');
const path = require('path');

const UI_URI = 'ui://dealpilot/unterlagen-v7450.html';
const UI_MIME = 'text/html;profile=mcp-app';
const UI_DATEI = path.join(__dirname, 'ui', 'unterlagen.html');
const RESSOURCE = { uri: UI_URI, name: 'dealpilot-unterlagen', title: 'DealPilot Unterlagen geprüft', mimeType: UI_MIME,
  description: 'Was die Unterlagen eines Exposés belegen: offene Risiken nach Schwere, kommende Belastungen, Rücklage, Baulasten, Erledigtes, Hinweise und Argumente für Besichtigung und Verhandlung, je Punkt mit Herkunft (MCP App).' };
const WERKZEUGE_MIT_ANSICHT = ['akquise_expose'];

let _html = null;
function uiHtml() { return _html || (_html = require('./ansichtStil').einbetten(fs.readFileSync(UI_DATEI, 'utf8'))); }

const RANG = { hoch: 0, mittel: 1, niedrig: 2 };
const eur = (v) => Math.round(v).toLocaleString('de-DE') + ' €';
const ohne = (t) => String(t == null ? '' : t).replace(/\s*[–—]\s*/g, ', ').replace(/\s*;\s*/g, ', ').replace(/\s+/g, ' ').trim();
const ersterSatz = (t) => { const s = ohne(t); const m = /^(.{20,220}?[.!?])(\s|$)/.exec(s); return m ? m[1] : s.slice(0, 220); };
const UMLAGE = /umlage/i, RUECKLAGE = /r(ue|ü)cklage/i;

function _belastungText(b) {
  if (b.art === 'angebot') return (b.betrag_gesamt_eur ? eur(b.betrag_gesamt_eur) + ' laut Angebot' : 'Betrag nicht genannt') + (b.ausfuehrung ? ', Ausführung ' + b.ausfuehrung : '');   /* v7450 */
  const raten = Array.isArray(b.raten) && b.raten.length > 1
    ? ' in ' + b.raten.length + ' Raten (' + b.raten.map((r) => (r.betrag_gesamt_eur ? eur(r.betrag_gesamt_eur) + ' ' : '') + (r.faellig ? 'am ' + r.faellig : (r.jahr ? r.jahr : 'Termin offen'))).join(', ') + ')'
    : (b.faellig ? ', fällig am ' + b.faellig : (b.jahr ? ', fällig ' + b.jahr : ''));
  return (b.betrag_gesamt_eur ? eur(b.betrag_gesamt_eur) + ' für die Gemeinschaft' : 'Betrag nicht genannt') + raten;
}

/** Block für Ansicht und Text. o = { risiken, hinweise, belastungen, ruecklage, erledigt, risiken_erledigt, risiken_ueberholt } */
function pruefung(o) {
  o = o || {};
  const alle = Array.isArray(o.risiken) ? o.risiken : [];
  const her = (r) => r.datei || r.herkunft || null;
  const risiken_offen = alle.filter((r) => !r.baulast && !r.hinweis && !r.aus_beschluss)
    .map((r) => ({ titel: ohne(r.titel), schwere: RANG[r.schwere] == null ? 'mittel' : r.schwere, beschreibung: r.beschreibung ? ohne(r.beschreibung) : undefined,
      kosten_eur: r.kosten_eur || undefined, jahr: r.jahr || undefined, herkunft: her(r) }))
    .sort((a, b) => (RANG[a.schwere] - RANG[b.schwere]) || ((b.kosten_eur || 0) - (a.kosten_eur || 0)));
  const baulasten = alle.filter((r) => r.baulast).map((r) => ({ titel: ohne(r.titel), schwere: r.schwere, beschreibung: r.beschreibung ? ohne(r.beschreibung) : undefined,
    herkunft: her(r) })).sort((a, b) => RANG[a.schwere] - RANG[b.schwere]);
  const belastungen = (o.belastungen || []).map((b) => ({ art: b.art === 'angebot' ? 'angebot' : undefined, ausfuehrung: b.ausfuehrung || undefined, zweck: ohne(b.zweck), betrag_gesamt_eur: b.betrag_gesamt_eur || undefined, betrag_einheit_eur: b.betrag_einheit_eur || undefined,
    jahr: b.jahr || undefined, faellig: b.faellig || undefined, raten: b.raten || undefined, status: b.status || undefined, herkunft: b.herkunft,
    auch_laut: b.auch_laut && b.auch_laut.length ? b.auch_laut : undefined, text: _belastungText(b) }));
  const ruecklage = (o.ruecklage || []).map((r) => ({ stichtag: r.stichtag, betrag_eur: r.betrag_eur, voraussichtlich: r.voraussichtlich || undefined, herkunft: r.herkunft }));
  const erledigt = (o.erledigt || []).map((e) => ({ titel: ohne(e.titel), gewerk: e.gewerk, abgeschlossen_am: e.abgeschlossen_am || undefined, jahr: e.jahr || undefined,
    kosten_eur: e.kosten_eur || undefined, herkunft: e.herkunft, auch_laut: e.auch_laut, frueher_als_risiko: e.frueher_als_risiko }))
    .concat((o.risiken_erledigt || []).filter((r) => r.status === 'vergangen').map((r) => ({ titel: ohne(r.titel), vergangen: true, satz: r.satz, kosten_eur: r.kosten_eur || undefined,
      herkunft: r.herkunft || r.datei })));
  const ueberholt = (o.risiken_ueberholt || []).map((r) => ({ titel: ohne(r.titel), frueher_schwere: r.frueher_schwere, aus: r.datei, durch: r.durch, satz: r.satz, herkunft: r.herkunft }));
  const hinweise = (o.hinweise || []).map((h) => ({ titel: ohne(h.titel), beschreibung: h.beschreibung ? ohne(h.beschreibung) : undefined, herkunft: her(h) }));

  /* Argumente: nur aus belegten Punkten oben, je mit Herkunft. Kein Betrag, der nicht dort steht. */
  const argumente = [];
  belastungen.forEach((b) => argumente.push(b.art === 'angebot' ? { art: 'Verhandlung', herkunft: b.herkunft,   /* v7450 */
    text: 'Angebot ' + b.zweck + ': ' + b.text + '. Die Kosten trägt nach dem Kauf der Käufer, im Kaufpreis berücksichtigen.' } : { art: 'Verhandlung', herkunft: b.herkunft,
    text: 'Sonderumlage ' + (/beschlossen/i.test(String(b.status || '')) ? 'beschlossen' : 'angekündigt') + ': ' + b.zweck.replace(/^sonderumlage\s+(f(ue|ü)r|zur?)\s+/i, '') + ', ' + b.text
      + '. Klären, wer sie nach dem Übergang trägt, und im Kaufpreis bzw. im Kaufvertrag berücksichtigen.' }));
  const rlIst = ruecklage.find((r) => !r.voraussichtlich);
  const rlRisiko = risiken_offen.find((r) => RUECKLAGE.test(r.titel));
  if (rlIst && (rlRisiko || belastungen.length)) {
    argumente.push({ art: 'Verhandlung', herkunft: rlIst.herkunft,
      text: 'Erhaltungsrücklage ' + eur(rlIst.betrag_eur) + ' zum ' + rlIst.stichtag
        + (ruecklage.some((r) => r.voraussichtlich) ? ', voraussichtlich ' + ruecklage.filter((r) => r.voraussichtlich).map((r) => eur(r.betrag_eur) + ' zum ' + r.stichtag).join(', ') : '')
        + (belastungen.length === 1 && belastungen[0].betrag_gesamt_eur && !belastungen[0].art ? '. Dem steht die Sonderumlage von ' + eur(belastungen[0].betrag_gesamt_eur) + ' gegenüber'
          : (belastungen.length > 1 ? '. Dem stehen ' + belastungen.length + ' kommende Sonderumlagen gegenüber' : ''))
        + '. Nach weiteren geplanten Maßnahmen und der Höhe der Zuführung fragen.' });
  }
  baulasten.filter((b) => b.schwere === 'hoch').forEach((b) => argumente.push({ art: 'Besichtigung', herkunft: b.herkunft,
    text: b.titel + '. Bei der Besichtigung die betroffene Fläche ansehen und klären, was sie für Nutzung, Stellplätze und Bebauung bedeutet.' }));
  risiken_offen.filter((r) => r.schwere === 'hoch' && !UMLAGE.test(r.titel) && !RUECKLAGE.test(r.titel)).slice(0, 3).forEach((r) => argumente.push({ art: 'Verhandlung', herkunft: r.herkunft,
    text: r.titel + (r.beschreibung ? ': ' + ersterSatz(r.beschreibung).replace(/[.!?]$/, '') : '') + (r.kosten_eur ? ', laut Unterlage ' + eur(r.kosten_eur) : '')
      + '. Beim Verkäufer nachfragen und in der Verhandlung ansprechen.' }));
  erledigt.filter((e) => !e.vergangen).forEach((e) => argumente.push({ art: 'Besichtigung', herkunft: e.herkunft,
    text: e.titel + ' erledigt' + (e.abgeschlossen_am ? ' am ' + e.abgeschlossen_am : (e.jahr ? ' ' + e.jahr : '')) + (e.kosten_eur ? ', Kosten ' + eur(e.kosten_eur) : '')
      + '. Abnahme und Schlussrechnung zeigen lassen, für dieses Bauteil ist kein offener Punkt mehr belegt.' }));
  hinweise.filter((h) => /grundschuld/i.test(h.titel)).forEach((h) => argumente.push({ art: 'Verhandlung', herkunft: h.herkunft,
    text: 'Grundschuld eingetragen: Löschung bzw. Ablöse im Kaufvertrag regeln.' }));

  const n = (a) => a.length;
  return { titel: 'Unterlagen geprüft', weg: o.weg === false ? false : undefined, risiken_offen, belastungen, ruecklage, baulasten, erledigt, ueberholt, hinweise, argumente: argumente.slice(0, 8),
    zaehler: { risiken_hoch: risiken_offen.filter((r) => r.schwere === 'hoch').length, risiken: n(risiken_offen), belastungen: n(belastungen),
      baulasten: n(baulasten),
      baulasten_schwer: baulasten.filter((b) => b.schwere === 'hoch').length, erledigt: n(erledigt), ueberholt: n(ueberholt), hinweise: n(hinweise) },
    hinweis: 'Alles hier stammt aus den hochgeladenen Unterlagen, je Punkt mit Datei. Argumente nennen nur, was dort belegt ist.' };
}

/** Ergebnis von akquise_expose mit Block (für visuell.markdown) */
function art(e) { return !!(e && e.ok !== false && e.unterlagen_geprueft && typeof e.unterlagen_geprueft === 'object' && e.version === 'v6130'); }

function markdown(e) {
  const g = e.unterlagen_geprueft, ek = e.eckdaten || {};
  const z = (r) => (r.herkunft ? ' (laut ' + r.herkunft + ')' : '');
  const liste = (titel, a, f) => (a && a.length ? '\n\n**' + titel + '**\n' + a.map((x) => '- ' + f(x)).join('\n') : '');
  return '## Unterlagen geprüft' + (ek.adresse ? '\n' + ek.adresse : '')
    + liste('Offene Risiken', g.risiken_offen, (r) => r.titel + ' (' + r.schwere + ')' + (r.kosten_eur ? ', ' + eur(r.kosten_eur) : '') + (r.jahr ? ', ' + r.jahr : '') + z(r))
    + liste('Kommende Belastungen', g.belastungen, (b) => b.zweck + ': ' + b.text + (b.status ? ' (' + b.status + ')' : '') + z(b))
    + liste('Erhaltungsrücklage', g.ruecklage, (r) => (r.voraussichtlich ? 'voraussichtlich ' : '') + eur(r.betrag_eur) + ' zum ' + r.stichtag + z(r))
    + liste('Baulasten', g.baulasten, (b) => b.titel + z(b))
    + liste('Erledigt', g.erledigt, (x) => x.vergangen ? x.titel + ', ' + x.satz + z(x)
      : x.titel + ' erledigt' + (x.abgeschlossen_am ? ' am ' + x.abgeschlossen_am : '') + (x.kosten_eur ? ', Kosten ' + eur(x.kosten_eur) : '') + z(x))
    + liste('Überholt durch jüngeren Beschluss', g.ueberholt, (x) => x.titel + ' (' + x.aus + '), ' + x.satz)
    + liste('Hinweise', g.hinweise, (h) => h.titel + (h.beschreibung ? ': ' + h.beschreibung : '') + z(h))
    + liste('Argumente für Besichtigung und Verhandlung', g.argumente, (a) => a.art + ': ' + a.text + z(a))
    + (!g.risiken_offen.length && !g.belastungen.length && !g.baulasten.length && !g.hinweise.length && !g.erledigt.length ? '\n\nIn den Unterlagen sind keine Risiken, Belastungen oder Hinweise belegt.' : '')
    + (e.hinweis ? '\n\n' + e.hinweis : '');
}

module.exports = { UI_URI, UI_MIME, RESSOURCE, WERKZEUGE_MIT_ANSICHT, uiHtml, pruefung, art, markdown };
