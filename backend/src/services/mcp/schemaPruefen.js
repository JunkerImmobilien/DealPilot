'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcp/schemaPruefen.js — v6020 · Argumente gegen das inputSchema prüfen, bevor ein Werkzeug läuft
 *
 * Befund v6000 (Dateien/MCP/BERICHT-MCP-AUSBAU-2026-12-03.md, Abschnitt 16, „Eingabevalidierung: teilweise“): jedes
 * Werkzeug prüfte selbst, eine allgemeine Prüfung am Server gab es nicht. Jetzt prüft services/mcpWerkzeuge.aufrufen()
 * für ALLE Kanäle (Claude /mcp, Hub /api/v1/hub/mcp, Alexa) einheitlich vor der Ausführung, gegen dasselbe Schema, das
 * tools/list ausgibt (mcpWerkzeuge._schema).
 *
 * Kleiner eigener Prüfer statt einer Bibliothek (im Backend liegt nur zod, das kein JSON-Schema liest). Verstanden wird,
 * was die Werkzeuge nutzen: type (auch als Liste), properties, required, additionalProperties (false oder Schema), enum,
 * minimum, maximum, exclusiveMinimum, exclusiveMaximum, minLength, maxLength, pattern, items, minItems, maxItems.
 * Unbekannte Schlüssel werden übergangen (nie strenger als das Schema).
 *
 * Zwei bewusste Duldungen (die Werkzeuge lesen Zahlen ohnehin über _zahl() und Komma):
 *   · number/integer nehmen auch eine Zahl als Text ohne Tausenderpunkt („68“, „3,8“, „-2.5“). Grenzen und enum gelten
 *     für den gelesenen Wert.
 *   · null bei einem NICHT verpflichtenden Parameter gilt als „nicht angegeben“.
 * ═══════════════════════════════════════════════════════════════════════════ */

const TYP_WORT = { string: 'Text', number: 'Zahl', integer: 'ganze Zahl', boolean: 'true oder false', object: 'Objekt', array: 'Liste', null: 'null' };
const ZAHL_TEXT = /^\s*-?\d+(?:[.,]\d+)?\s*$/;
const GANZ_TEXT = /^\s*-?\d+\s*$/;

function _art(v) {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'array';
  return typeof v;
}
function _zeig(v) {
  let t;
  try { t = typeof v === 'string' ? '„' + v + '“' : JSON.stringify(v); } catch (e) { t = String(v); }
  return String(t).length > 40 ? String(t).slice(0, 40) + '…' : String(t);
}
/** Passt v zum Typ? → { ok, wert } (wert = gelesene Zahl bei Zahl als Text) */
function _typ(v, typ) {
  if (typ === 'string') return { ok: typeof v === 'string', wert: v };
  if (typ === 'boolean') return { ok: typeof v === 'boolean', wert: v };
  if (typ === 'null') return { ok: v === null, wert: v };
  if (typ === 'array') return { ok: Array.isArray(v), wert: v };
  if (typ === 'object') return { ok: !!v && typeof v === 'object' && !Array.isArray(v), wert: v };
  if (typ === 'number' || typ === 'integer') {
    let n = null;
    if (typeof v === 'number' && Number.isFinite(v)) n = v;
    else if (typeof v === 'string' && (typ === 'integer' ? GANZ_TEXT : ZAHL_TEXT).test(v)) n = Number(v.trim().replace(',', '.'));
    if (n == null || !Number.isFinite(n)) return { ok: false };
    if (typ === 'integer' && !Number.isInteger(n)) return { ok: false };
    return { ok: true, wert: n };
  }
  return { ok: true, wert: v };   /* unbekannter Typ: nicht strenger als das Schema */
}

function _pruefe(s, v, pfad, fehler) {
  if (!s || typeof s !== 'object' || fehler.length >= 20) return;
  const name = pfad || 'Argumente';
  let wert = v;
  if (s.type) {
    const typen = Array.isArray(s.type) ? s.type : [s.type];
    let treffer = null;
    for (const t of typen) { const r = _typ(v, t); if (r.ok) { treffer = r; break; } }
    if (!treffer) {
      fehler.push(name + ': ' + typen.map((t) => TYP_WORT[t] || t).join(' oder ') + ' erwartet, erhalten ' + (TYP_WORT[_art(v)] || _art(v)) + ' ' + _zeig(v));
      return;
    }
    wert = treffer.wert;
  }
  if (Array.isArray(s.enum) && !s.enum.some((e) => e === wert || (typeof e === 'number' && e === Number(wert)))) {
    fehler.push(name + ': erlaubt ' + s.enum.map((e) => JSON.stringify(e)).join(', ') + ', erhalten ' + _zeig(v));
    return;
  }
  if (typeof wert === 'number') {
    if (typeof s.minimum === 'number' && wert < s.minimum) fehler.push(name + ': mindestens ' + s.minimum + ', erhalten ' + wert);
    if (typeof s.maximum === 'number' && wert > s.maximum) fehler.push(name + ': höchstens ' + s.maximum + ', erhalten ' + wert);
    if (typeof s.exclusiveMinimum === 'number' && wert <= s.exclusiveMinimum) fehler.push(name + ': größer als ' + s.exclusiveMinimum + ' erwartet, erhalten ' + wert);
    if (typeof s.exclusiveMaximum === 'number' && wert >= s.exclusiveMaximum) fehler.push(name + ': kleiner als ' + s.exclusiveMaximum + ' erwartet, erhalten ' + wert);
  }
  if (typeof wert === 'string') {
    if (typeof s.minLength === 'number' && wert.length < s.minLength) fehler.push(name + ': mindestens ' + s.minLength + ' Zeichen');
    if (typeof s.maxLength === 'number' && wert.length > s.maxLength) fehler.push(name + ': höchstens ' + s.maxLength + ' Zeichen');
    if (typeof s.pattern === 'string') { try { if (!new RegExp(s.pattern).test(wert)) fehler.push(name + ': Form passt nicht'); } catch (e) { /* Schema-Muster kaputt: nicht strenger */ } }
  }
  if (Array.isArray(wert)) {
    if (typeof s.minItems === 'number' && wert.length < s.minItems) fehler.push(name + ': mindestens ' + s.minItems + ' Einträge');
    if (typeof s.maxItems === 'number' && wert.length > s.maxItems) fehler.push(name + ': höchstens ' + s.maxItems + ' Einträge');
    if (s.items && typeof s.items === 'object' && !Array.isArray(s.items)) wert.slice(0, 200).forEach((x, i) => _pruefe(s.items, x, name + '[' + i + ']', fehler));
  }
  if (wert && typeof wert === 'object' && !Array.isArray(wert)) {
    const props = s.properties && typeof s.properties === 'object' ? s.properties : null;
    const pflicht = Array.isArray(s.required) ? s.required : [];
    pflicht.forEach((k) => { if (wert[k] === undefined || wert[k] === null) fehler.push((pfad ? pfad + '.' : '') + k + ': Pflichtangabe fehlt'); });
    Object.keys(wert).forEach((k) => {
      const kp = (pfad ? pfad + '.' : '') + k;
      const x = wert[k];
      if (props && props[k]) {
        if (x === null && pflicht.indexOf(k) < 0) return;   /* null bei freiwilligem Parameter = nicht angegeben */
        if (x === undefined) return;
        _pruefe(props[k], x, kp, fehler);
      } else if (s.additionalProperties === false) {
        fehler.push(kp + ': unbekannter Parameter' + (props ? ' (erlaubt: ' + Object.keys(props).join(', ') + ')' : ''));
      } else if (s.additionalProperties && typeof s.additionalProperties === 'object') {
        _pruefe(s.additionalProperties, x, kp, fehler);
      }
    });
  }
}

/** Prüft args gegen schema. → Liste der Fehler (leer = in Ordnung). */
function pruefen(schema, args) {
  const fehler = [];
  _pruefe(schema || { type: 'object' }, args == null ? {} : args, '', fehler);
  return fehler;
}

/** Ergebnis für den Aufrufer (isError): verständlich, nichts ausgeführt. */
function fehlerErgebnis(name, fehler) {
  return { ok: false, nicht_ausgefuehrt: true, ungueltige_argumente: fehler.slice(0, 20),
    hinweis: 'Die Angaben passen nicht zum Werkzeug ' + name + ', deshalb wurde nichts ausgeführt: ' + fehler.slice(0, 5).join(' · ')
      + '. Rufe es mit Angaben nach dem Schema erneut auf (Parameter und erlaubte Werte stehen in tools/list). Nichts erfinden: fehlende Angaben beim Nutzer erfragen.' };
}

module.exports = { pruefen, fehlerErgebnis };
