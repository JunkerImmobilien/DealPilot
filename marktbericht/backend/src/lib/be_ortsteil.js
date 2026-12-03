/* v5830 · BERLIN: AMTLICHER ORTSTEIL ZUR KOORDINATE
 *
 * Der Berliner Liegenschaftszins haengt an der Gebietsgruppe, und die am Ortsteil
 * (lib/gebietsgruppe.js). Die Geokodierung liefert in Berlin oft den Bezirk, und der
 * BORIS-Dienst des Landes fuehrt nur den Bezirk („Bezirk": „Neukoelln") - beides
 * reicht nicht: im Bezirk Neukoelln liegen City (Ortsteil Neukoelln) und Suedost
 * (Britz, Buckow, Rudow, Gropiusstadt).
 *
 * Quelle: ALKIS-Ortsteile des Landes Berlin, WMS gdi.berlin.de/services/wms/alkis_ortsteile,
 * Layer `ortsteile`, GetFeatureInfo als JSON. Lizenz laut Capabilities (<Fees>):
 * Datenlizenz Deutschland Zero 2.0. Gemessen 03.12.2026: Sonnenallee (52.4765/13.4405)
 * „Neukoelln" (Schluessel 110000080801), Rudow (52.4185/13.4905) „Rudow" (110000080804).
 */
const URL_WMS = process.env.BE_ORTSTEIL_WMS || 'https://gdi.berlin.de/services/wms/alkis_ortsteile';
export const BE_ORTSTEIL_QUELLE = Object.freeze({
  vermerk: 'Land Berlin, ALKIS Ortsteile',
  lizenz: 'dl-de/zero-2-0',
  url: URL_WMS,
});
const _cache = new Map();

/** Achsen lat,lon (EPSG:4326 in WMS 1.3.0), kleiner Kasten um den Punkt, Mitte abfragen. */
export function anfrageUrl(lat, lon) {
  const d = 0.0005;
  const bbox = [lat - d, lon - d, lat + d, lon + d].map((v) => Number(v).toFixed(6)).join(',');
  return URL_WMS + '?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetFeatureInfo&LAYERS=ortsteile&QUERY_LAYERS=ortsteile'
    + '&STYLES=&CRS=EPSG:4326&BBOX=' + bbox + '&WIDTH=101&HEIGHT=101&I=50&J=50'
    + '&INFO_FORMAT=application/json&FEATURE_COUNT=1';
}

export function ortsteilAusAntwort(json) {
  const f = json && Array.isArray(json.features) ? json.features[0] : null;
  const p = (f && f.properties) || {};
  const name = String(p.Name || p.nam || '').trim();
  return name ? { name, schluessel: String(p['Schlüssel'] || p.sch || '').trim() || null } : null;
}

/** { name, schluessel, quelle } oder null (Dienst aus, kein Treffer, Zeitlimit). */
export async function beOrtsteil(lat, lon, { fristMs = 5000 } = {}) {
  const la = Number(lat), lo = Number(lon);
  if (!Number.isFinite(la) || !Number.isFinite(lo)) return null;
  const k = la.toFixed(5) + '|' + lo.toFixed(5);
  if (_cache.has(k)) return _cache.get(k);
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), fristMs);
  try {
    const r = await fetch(anfrageUrl(la, lo), { signal: ctl.signal });
    if (!r.ok) return null;
    const o = ortsteilAusAntwort(JSON.parse(await r.text()));
    const erg = o ? { ...o, quelle: BE_ORTSTEIL_QUELLE } : null;
    if (_cache.size > 500) _cache.clear();
    _cache.set(k, erg);
    return erg;
  } catch (e) { return null; } finally { clearTimeout(t); }
}
