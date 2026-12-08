/* flurstueck-1 · FLURSTUECK, FLUR UND GEMARKUNG ZUR KOORDINATE (amtliches Liegenschaftskataster)
 *
 * Marcel 08.12.2026: „können wir uns Flurstück, Flur und Gemarkung nicht auch automatisch ziehen?"
 *
 * Gefragt wird der offene ALKIS-Dienst des Landes (WFS „ALKIS vereinfacht" der AdV, in Berlin das
 * eigene Flurstuecksschema, in Baden-Wuerttemberg der INSPIRE-Dienst Flurstuecke) mit einem kleinen
 * Kasten um den Punkt. Das Ergebnis ist ein VORSCHLAG: der Reiter Objekt belegt damit nur leere Felder
 * vor, die eigene Angabe schlaegt ihn, und die Herkunft reist mit.
 *
 * Nur Laender, deren Dienst die kommerzielle Nutzung erlaubt (Capabilities gelesen am 08.12.2026,
 * Wortlaut in LAENDER[..].lizenz_beleg). Ohne offenen Dienst (BY, SL, HB, SH, ST) bleibt das Feld
 * manuell, mit dem Weg (Grundbuchauszug, Flurkarte beim Katasteramt).
 *
 * PERSONENBEZOGENES WIRD NIE ABGEFRAGT UND NIE UEBERNOMMEN: gelesen werden nur die Elemente der
 * Liste FELDER unten (Kennzeichen, Gemarkung, Flur, Nummer, Flaeche, Lage, Nutzung, Geometrie).
 * Eigentuemerangaben fuehrt keiner der eingetragenen Dienste (Schema je Land gelesen); stuende doch
 * eines in der Antwort, faellt es hier heraus, weil nur die Liste gelesen wird. Die Rohantwort wird
 * weder gespeichert noch protokolliert.
 *
 * Nach aussen heisst die Quelle „amtliches Liegenschaftskataster"; der Lizenzvermerk steht nur im
 * Quellenblock (dl-de/by, CC BY verlangen ihn).
 */

const LAENDER = Object.freeze({
  NW: { url: 'https://www.wfs.nrw.de/geobasis/wfs_nw_alkis_vereinfacht', typ: 'ave', typename: 'ave:Flurstueck',
    lizenz: 'dl-de/zero-2-0', vermerk: 'Land NRW, Datenlizenz Deutschland – Zero – Version 2.0',
    lizenz_beleg: 'Capabilities <Fees>: „Datenlizenz Deutschland – Zero … Jede Nutzung ist ohne Einschränkungen oder Bedingungen zulässig.“' },
  NI: { url: 'https://opendata.lgln.niedersachsen.de/doorman/noauth/alkis_wfs_einfach', typ: 'ave', typename: 'ave:Flurstueck',
    lizenz: 'cc-by-4.0', vermerk: 'LGLN ({jahr}), Creative Commons Namensnennung 4.0 International (CC BY 4.0)',
    lizenz_beleg: 'Capabilities <AccessConstraints>: CC BY 4.0, „Als Rechteinhaber und Bereitsteller ist „LGLN“, sowie das Jahr des Datenbezugs in Klammern anzugeben.“' },
  BB: { url: 'https://isk.geobasis-bb.de/ows/alkis_vereinf_wfs', typ: 'ave', typename: 'ave:Flurstueck',
    lizenz: 'dl-de/by-2-0', vermerk: '© GeoBasis-DE/LGB, dl-de/by-2-0',
    lizenz_beleg: 'Capabilities <AccessConstraints>: „Datenlizenz Deutschland – Namensnennung – Version 2.0 … Namensnennung: „GeoBasis-DE/LGB““' },
  BE: { url: 'https://gdi.berlin.de/services/wfs/alkis_flurstuecke', typ: 'be', typename: 'alkis_flurstuecke:flurstuecke',
    lizenz: 'dl-de/zero-2-0', vermerk: 'Land Berlin, ALKIS Flurstücke, Datenlizenz Deutschland – Zero – Version 2.0',
    lizenz_beleg: 'Capabilities <Fees>: „Datenlizenz Deutschland - Zero - Version 2.0“' },
  HH: { url: 'https://geodienste.hamburg.de/WFS_HH_ALKIS_vereinfacht', typ: 'ave', typename: 'ave:Flurstueck',
    lizenz: 'quellenvermerk', vermerk: 'Freie und Hansestadt Hamburg, Landesbetrieb Geoinformation und Vermessung (LGV)',
    lizenz_beleg: 'Capabilities <Fees>: „Quellenvermerk: Freie und Hansestadt Hamburg, Landesbetrieb Geoinformation und Vermessung (LGV)“, <AccessConstraints>: keine Zugriffsbeschränkungen' },
  SN: { url: 'https://geodienste.sachsen.de/aaa/public_alkis/vereinf/wfs', typ: 'ave', typename: 'ave:Flurstueck',
    lizenz: 'quellenvermerk', vermerk: 'GeoSN',
    lizenz_beleg: 'Capabilities <Fees>: „Der Dienst ist kostenfrei unter Angabe der Quelle „Landesamt für Geobasisinformation Sachsen (GeoSN)“ … nutzbar.“' },
  TH: { url: 'https://www.geoproxy.geoportal-th.de/geoproxy/services/adv_alkis_wfs', typ: 'ave', typename: 'ave:Flurstueck',
    lizenz: 'cc-by-4.0', vermerk: '© GDI-Th, CC BY 4.0',
    lizenz_beleg: 'Capabilities <Fees>: „Lizenz: Creative Commons BY 4.0 … Namensnennung: „© GDI-Th““' },
  HE: { url: 'https://www.gds.hessen.de/wfs2/aaa-suite/cgi-bin/alkis/vereinf/wfs', typ: 'ave', typename: 'ave:Flurstueck',
    lizenz: 'frei-hvgg-24', vermerk: 'Hessische Verwaltung für Bodenmanagement und Geoinformation (HVBG)',
    lizenz_beleg: 'Capabilities <AccessConstraints>: „Jede Nutzung … ist ohne Einschränkung oder Bedingung erlaubt … für die kommerzielle und nicht kommerzielle Nutzung“ (§ 24 HVGG)' },
  MV: { url: 'https://www.geodaten-mv.de/dienste/alkis_wfs_einfach', typ: 'ave', typename: 'ave:Flurstueck',
    lizenz: 'quellenvermerk', vermerk: '© GeoBasis-DE/M-V {jahr}',
    lizenz_beleg: 'Capabilities <AccessConstraints>: „… deutlich sichtbaren Quellenvermerk … © GeoBasis-DE/M-V <Jahr der letzten Datenlieferung>“, <Fees>: „Es gelten keine Bedingungen“' },
  RP: { url: 'https://geo5.service24.rlp.de/wfs/alkis_rp.fcgi', typ: 'ave', typename: 'ave:Flurstueck',
    lizenz: 'dl-de/by-2-0', vermerk: '©GeoBasis-DE / LVermGeoRP ({jahr}), dl-de/by-2-0, http://www.lvermgeo.rlp.de [Daten bearbeitet]',
    lizenz_beleg: 'Capabilities <Fees>: „geldleistungsfrei; Datenlizenz Deutschland – Namensnennung – Version 2.0 … ©GeoBasis-DE / LVermGeoRP (Jahr des Datenbezugs)“' },
  BW: { url: 'https://owsproxy.lgl-bw.de/owsproxy/wfs/WFS_INSP_BW_Flst_ALKIS', typ: 'cp', typename: 'cp:CadastralParcel',
    lizenz: 'dl-de/by-2-0', vermerk: 'LGL-BW ({jahr}) Datenlizenz Deutschland - Namensnennung - Version 2.0, www.lgl-bw.de',
    lizenz_beleg: 'Capabilities <AccessConstraints>: „Datenlizenz Deutschland - Namensnennung - Version 2.0 … Beispiel für Quellenvermerk: LGL-BW (2024) …“' },
});

/* Laender ohne offenen Dienst, mit dem gemessenen Grund. */
const OHNE_DIENST = Object.freeze({
  BY: 'Bayern stellt das Liegenschaftskataster nur als Kartendienst ohne Flurstücksangaben frei zur Verfügung.',
  SL: 'Für das Saarland ist kein offener Flurstücksdienst bekannt.',
  HB: 'Für Bremen ist kein offener Flurstücksdienst bekannt.',
  SH: 'Schleswig-Holstein führt den Flurstücksdienst nur mit Zugangsbeschränkung.',
  ST: 'Sachsen-Anhalt nennt für seinen Flurstücksdienst die Kostenverordnung, eine offene Lizenz ist nicht ausgewiesen.',
});

export const FLURSTUECK_LAENDER = LAENDER;
export const FLURSTUECK_OHNE_DIENST = OHNE_DIENST;

export const WEG_MANUELL = 'Flur und Flurstück stehen im Grundbuchauszug (Bestandsverzeichnis) und in der Flurkarte; '
  + 'beides gibt es beim Grundbuchamt bzw. beim Katasteramt des Kreises.';

/* Nur diese Elemente werden gelesen (lokaler Name, ohne Namensraum). */
const FELDER = ['flstkennz', 'fsko', 'nationalCadastralReference', 'gemarkung', 'namgmk', 'gemaschl', 'gmk',
  'flur', 'fln', 'flstnrzae', 'zae', 'flstnrnen', 'nen', 'flurstnr', 'label', 'flaeche', 'afl', 'areaValue',
  'lagebeztxt', 'tntxt'];

const _cache = new Map();
const CACHE_MS = 24 * 3600 * 1000;

/* UTM-Zone des Landesbezugssystems (ETRS89/UTM). Gemessen 08.12.2026: SN, MV und TH antworten auf
   einen Kasten in EPSG:4326 mit NULL Treffern, im eigenen UTM-System mit allen - deshalb fragt der
   Abruf ueberall im Landessystem. */
const ZONE33 = ['BE', 'BB', 'SN', 'MV'];
export function zoneFuer(land) { return ZONE33.indexOf(land) >= 0 ? 33 : 32; }

/** Kasten um den Punkt (Meter, Landessystem). Gross genug fuer Nachbarflurstuecke derselben Anschrift. */
export function anfrageUrl(land, lat, lon, { m = 60 } = {}) {
  const L = LAENDER[land];
  if (!L) return null;
  const zone = zoneFuer(land);
  const [x, y] = nachUtm(lat, lon, zone);
  const bbox = [x - m, y - m, x + m, y + m].map((v) => v.toFixed(1)).join(',');
  return L.url + '?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=' + encodeURIComponent(L.typename)
    + '&COUNT=80&BBOX=' + bbox + ',urn:ogc:def:crs:EPSG::' + (zone === 33 ? 25833 : 25832);
}

/* ── Koordinaten: WGS84 -> UTM (ETRS89 ~ WGS84 im Meterbereich) ────────────────────────── */
export function nachUtm(lat, lon, zone) {
  const a = 6378137, f = 1 / 298.257222101, k0 = 0.9996;
  const e2 = f * (2 - f), ep2 = e2 / (1 - e2);
  const phi = lat * Math.PI / 180, lam = lon * Math.PI / 180, lam0 = (zone * 6 - 183) * Math.PI / 180;
  const N = a / Math.sqrt(1 - e2 * Math.sin(phi) ** 2);
  const T = Math.tan(phi) ** 2, C = ep2 * Math.cos(phi) ** 2, A = Math.cos(phi) * (lam - lam0);
  const e4 = e2 * e2, e6 = e4 * e2;
  const M = a * ((1 - e2 / 4 - 3 * e4 / 64 - 5 * e6 / 256) * phi
    - (3 * e2 / 8 + 3 * e4 / 32 + 45 * e6 / 1024) * Math.sin(2 * phi)
    + (15 * e4 / 256 + 45 * e6 / 1024) * Math.sin(4 * phi)
    - (35 * e6 / 3072) * Math.sin(6 * phi));
  const x = k0 * N * (A + (1 - T + C) * A ** 3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * ep2) * A ** 5 / 120) + 500000;
  const y = k0 * (M + N * Math.tan(phi) * (A * A / 2 + (5 - T + 9 * C + 4 * C * C) * A ** 4 / 24
    + (61 - 58 * T + T * T + 600 * C - 330 * ep2) * A ** 6 / 720));
  return [x, y];
}

/** Punkt in der Achsfolge des Dienstes. null = Bezugssystem unbekannt (dann keine Lagepruefung). */
function punktIn(epsg, lat, lon) {
  if (epsg === 25832 || epsg === 4647) return nachUtm(lat, lon, 32).map((v, i) => (epsg === 4647 && i === 0 ? v + 32000000 : v));
  if (epsg === 25833) return nachUtm(lat, lon, 33);
  if (epsg === 3044) return nachUtm(lat, lon, 32).reverse();
  if (epsg === 3045) return nachUtm(lat, lon, 33).reverse();
  if (epsg === 4326 || epsg === 4258) return [lat, lon];
  return null;
}

function ringEnthaelt(ring, p) {
  let drin = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if (((yi > p[1]) !== (yj > p[1])) && (p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi)) drin = !drin;
  }
  return drin;
}

function abstand(ringe, p) {
  let best = Infinity;
  ringe.forEach((r) => r.forEach(([x, y]) => { const d = Math.hypot(x - p[0], y - p[1]); if (d < best) best = d; }));
  return best;
}

function text(member, name) {
  const re = new RegExp('<(?:[A-Za-z_][\\w.-]*:)?' + name + '(?:\\s[^>]*)?>([^<]*)</(?:[A-Za-z_][\\w.-]*:)?' + name + '>');
  const m = re.exec(member);
  if (!m) return null;
  const t = m[1].replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').trim();
  return t || null;
}

const _ohneNull = (s) => { const t = String(s || '').replace(/^0+/, ''); return t || null; };

/** Flurstueckskennzeichen LL GGGG FFF ZZZZZ NNNN (ALKIS) -> Teile. */
export function kennzeichenTeile(kz) {
  const s = String(kz || '').replace(/[^0-9_]/g, '');
  if (s.length < 14) return null;
  const nen = s.slice(14, 18).replace(/_/g, '');
  return {
    gemarkung_nr: s.slice(0, 6),
    flur: _ohneNull(s.slice(6, 9).replace(/_/g, '')),
    zaehler: _ohneNull(s.slice(9, 14).replace(/_/g, '')),
    nenner: _ohneNull(nen),
  };
}

/** Eine Antwort (GML) -> Liste der Flurstuecke, nur die Felder der Liste. */
export function flurstueckeAusAntwort(xml) {
  const s = String(xml || '');
  if (/ExceptionReport/.test(s.slice(0, 600))) return { fehler: 'dienst_fehler', liste: [] };
  const teile = s.split(/<wfs:member>/).slice(1);
  const liste = teile.map((m) => {
    const roh = {};
    FELDER.forEach((k) => { const v = text(m, k); if (v != null) roh[k] = v; });
    const srs = /srsName="[^"]*?(\d{4,5})"/.exec(m) || /srsName="[^"]*?(\d{4,5})"/.exec(s);
    const ringe = [];
    const reP = /<gml:posList[^>]*>([^<]+)<\/gml:posList>/g;
    let mm;
    while ((mm = reP.exec(m))) {
      const z = mm[1].trim().split(/\s+/).map(Number);
      const r = [];
      for (let i = 0; i + 1 < z.length; i += 2) r.push([z[i], z[i + 1]]);
      if (r.length >= 3) ringe.push(r);
    }
    const kz = roh.flstkennz || roh.fsko || roh.nationalCadastralReference || null;
    const kt = kennzeichenTeile(kz) || {};
    let zae = roh.flstnrzae || roh.zae || null, nen = roh.flstnrnen || roh.nen || null;
    const nr = roh.flurstnr || roh.label || null;   /* TH 1.0 und INSPIRE: „119/13" */
    if (!zae && nr) { const p = String(nr).split('/'); zae = p[0] || null; nen = p[1] || nen; }
    zae = _ohneNull(zae) || kt.zaehler || null;
    nen = _ohneNull(nen) || kt.nenner || null;
    const flaeche = Number(roh.flaeche || roh.afl || roh.areaValue);
    return {
      kennzeichen: kz ? String(kz).replace(/_+$/, '') : null,
      gemarkung: roh.gemarkung || roh.namgmk || null,
      gemarkung_nr: roh.gemaschl || (roh.gmk && kt.gemarkung_nr) || kt.gemarkung_nr || null,
      /* RP liefert „Flur 25" */
      flur: _ohneNull(String(roh.flur || roh.fln || '').replace(/^\s*flur\s*/i, '')) || kt.flur || null,
      zaehler: zae, nenner: nen,
      nummer: zae ? (nen ? zae + '/' + nen : zae) : null,
      flaeche_qm: Number.isFinite(flaeche) && flaeche > 0 ? (flaeche < 10 ? Math.round(flaeche * 10) / 10 : Math.round(flaeche)) : null,   /* Splitter (RP 0,48 m2) sichtbar lassen */
      lage: roh.lagebeztxt || null,
      nutzung: roh.tntxt ? String(roh.tntxt).split(';')[0].trim() || null : null,
      _epsg: srs ? Number(srs[1]) : null, _ringe: ringe,
    };
  }).filter((f) => f.nummer);
  return { fehler: null, liste };
}

/* Anschrift vergleichen: „Westerfeldstraße 140" gegen „Westerfeldstr. 140". */
function normStr(s) {
  return String(s || '').toLowerCase().replace(/ß/g, 'ss').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue')
    .replace(/str\.?(?=\s|$)/g, 'strasse').replace(/[^a-z0-9]/g, '');
}
export function lagePasst(lage, strasse, hnr) {
  if (!lage || !strasse) return false;
  const soll = normStr(strasse), h = String(hnr || '').toLowerCase().replace(/\s/g, '');
  /* „Am Packhof 2, 4, 6; Rathausplatz 1": Abschnitte je Strasse, darin eine Liste von Nummern */
  return String(lage).split(';').some((teil) => {
    const t = String(teil).trim();
    const m = /^([^\d]*?)\s*(\d.*)?$/.exec(t);
    const str = normStr(m ? m[1] : t);
    if (!str || str !== soll) return false;
    if (!h) return true;
    const nrn = (m && m[2] ? m[2] : '').toLowerCase().split(/[,\s]+(?=\d)/).map((x) => x.replace(/\s/g, ''));
    return nrn.some((n) => {
      if (n === h) return true;
      const sp = /^(\d+)-(\d+)$/.exec(n), hz = parseInt(h, 10);   /* „2-6" */
      return !!(sp && String(hz) === h && hz >= +sp[1] && hz <= +sp[2]);
    });
  });
}

const VERKEHR = /^(straßenverkehr|strassenverkehr|weg|platz|bahnverkehr|fließgewässer|fliessgewaesser)/i;

/**
 * Auswahl: das Flurstueck unter dem Punkt; traegt es eine andere Anschrift (Punkt auf der Strasse oder
 * beim Nachbarn), das naechste mit passender Lagebezeichnung. Weitere Flurstuecke derselben Anschrift
 * kommen als Vorschlag dazu (Rolle `gleiche_lage`) - nie als Wertung, ob Vorder- oder Hinterland.
 */
export function auswahl(liste, lat, lon, { strasse = null, hnr = null } = {}) {
  if (!liste || !liste.length) return { treffer: null, weitere: [] };
  const mitP = liste.map((f) => {
    const p = f._epsg ? punktIn(f._epsg, lat, lon) : null;
    const drin = !!(p && f._ringe.some((r) => ringEnthaelt(r, p)));
    return { f, drin, d: p ? abstand(f._ringe, p) : Infinity };
  });
  const lageDa = liste.some((f) => f.lage);
  const passend = (f) => lagePasst(f.lage, strasse, hnr);
  const unter = mitP.find((x) => x.drin) || null;
  let treffer = null, grund = 'punkt';
  if (unter && (!strasse || !lageDa || passend(unter.f) || (!unter.f.lage && !VERKEHR.test(unter.f.nutzung || '')))) treffer = unter.f;
  if (!treffer && strasse && lageDa) {
    const k = mitP.filter((x) => passend(x.f)).sort((a, b) => (b.f.flaeche_qm || 0) - (a.f.flaeche_qm || 0) || a.d - b.d);
    if (k.length) { treffer = k[0].f; grund = 'anschrift'; }
  }
  if (treffer && VERKEHR.test(treffer.nutzung || '') && !passend(treffer)) treffer = null;
  const weitere = (treffer && strasse && lageDa)
    ? liste.filter((f) => f !== treffer && passend(f) && f.kennzeichen !== treffer.kennzeichen) : [];
  return { treffer, weitere, grund };
}

const _sauber = (f, rolle) => ({
  gemarkung: f.gemarkung, gemarkung_nr: f.gemarkung_nr, flur: f.flur, nummer: f.nummer,
  zaehler: f.zaehler, nenner: f.nenner, flaeche_qm: f.flaeche_qm, lage: f.lage, nutzung: f.nutzung,
  kennzeichen: f.kennzeichen, rolle,
});

/** BW (INSPIRE) fuehrt den Gemarkungsnamen in einem eigenen Objekt (CadastralZoning). */
async function bwGemarkungsname(nr, fristMs) {
  if (!nr) return null;
  const k = 'bwgmk|' + nr;
  if (_cache.has(k)) return _cache.get(k).wert;
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), fristMs);
  try {
    const u = LAENDER.BW.url + '?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=cp:CadastralZoning&RESOURCEID=CadastralZoning.' + nr;
    const r = await fetch(u, { signal: ctl.signal });
    if (!r.ok) return null;
    const x = await r.text();
    const m = /<gn:text>([^<]+)<\/gn:text>/.exec(x) || /<cp:label>([^<]+)<\/cp:label>/.exec(x);
    const name = m ? m[1].trim() : null;
    _cache.set(k, { t: Date.now(), wert: name });
    return name;
  } catch (e) { return null; } finally { clearTimeout(t); }
}

/**
 * { verfuegbar, land, flurstuecke:[{…, rolle:'treffer'|'gleiche_lage'}], quelle:{…}, hinweis }
 * oder { verfuegbar:false, grund, hinweis }.
 */
export async function flurstueckZurKoordinate(lat, lon, opts = {}) {
  /* Misch-PLZ („NW,NI"): der Reihe nach fragen, angenommen wird nur ein echter Treffer. Ein Flurstueck liegt
     in genau einem Land - der Dienst des falschen Landes liefert an diesem Punkt nichts. */
  const liste = String(opts.land || '').toUpperCase().split(/[,;\s]+/).filter(Boolean).slice(0, 3);
  if (liste.length <= 1) return einLand(lat, lon, opts);
  let erstes = null;
  for (const L of liste) {
    const e = await einLand(lat, lon, { ...opts, land: L });
    if (e.verfuegbar) return e;
    if (!erstes || erstes.grund === 'kein_offener_dienst') erstes = e;
  }
  return erstes;
}

async function einLand(lat, lon, { land = null, strasse = null, hnr = null, fristMs = 6000, holen = fetch } = {}) {
  const la = Number(lat), lo = Number(lon);
  if (!Number.isFinite(la) || !Number.isFinite(lo)) return { verfuegbar: false, grund: 'koordinate_fehlt' };
  const L0 = String(land || '').toUpperCase().replace(/^NRW$/, 'NW');
  if (!L0) return { verfuegbar: false, grund: 'land_unbekannt', hinweis: WEG_MANUELL };
  if (!LAENDER[L0]) {
    return { verfuegbar: false, grund: 'kein_offener_dienst', land: L0,
      hinweis: (OHNE_DIENST[L0] ? OHNE_DIENST[L0] + ' ' : '') + WEG_MANUELL };
  }
  const key = [L0, la.toFixed(5), lo.toFixed(5), normStr(strasse), String(hnr || '')].join('|');
  const c = _cache.get(key);
  if (c && Date.now() - c.t < CACHE_MS) return c.wert;
  const ctl = new AbortController();
  const tm = setTimeout(() => ctl.abort(), fristMs);
  let erg;
  try {
    const r = await holen(anfrageUrl(L0, la, lo), { signal: ctl.signal });
    if (!r.ok) return { verfuegbar: false, grund: 'dienst_aus', land: L0, hinweis: 'Das Liegenschaftskataster ist gerade nicht erreichbar. ' + WEG_MANUELL };
    const { fehler, liste } = flurstueckeAusAntwort(await r.text());
    if (fehler) return { verfuegbar: false, grund: fehler, land: L0, hinweis: WEG_MANUELL };
    let { treffer, weitere, grund } = auswahl(liste, la, lo, { strasse, hnr });
    /* Der Geokoder setzt den Punkt manchmal auf die Strasse oder ins Nachbargrundstueck (gemessen
       Hannover, Trammplatz 2: Punkt im Park). Mit Anschrift einmal im groesseren Kasten nachsehen -
       angenommen wird dort NUR ein Flurstueck mit passender Lagebezeichnung. */
    if (!treffer && strasse && hnr && LAENDER[L0].typ === 'ave') {
      const r2 = await holen(anfrageUrl(L0, la, lo, { m: 180 }), { signal: ctl.signal });
      if (r2.ok) {
        const b = flurstueckeAusAntwort(await r2.text());
        const k = b.liste.filter((f) => lagePasst(f.lage, strasse, hnr));
        if (k.length) ({ treffer, weitere, grund } = auswahl(k, la, lo, { strasse, hnr }));
      }
    }
    if (!treffer) {
      erg = { verfuegbar: false, grund: 'kein_treffer', land: L0,
        hinweis: 'Zu dieser Lage hat das Liegenschaftskataster kein passendes Flurstück geliefert. ' + WEG_MANUELL };
    } else {
      if (L0 === 'BW' && !treffer.gemarkung) {
        const n = await bwGemarkungsname(treffer.gemarkung_nr, Math.min(3000, fristMs));
        if (n) { treffer.gemarkung = n; weitere.forEach((w) => { if (w.gemarkung_nr === treffer.gemarkung_nr) w.gemarkung = n; }); }
      }
      const jahr = String(new Date().getFullYear());
      erg = {
        verfuegbar: true, land: L0, auswahl: grund,
        flurstuecke: [_sauber(treffer, 'treffer')].concat(weitere.map((w) => _sauber(w, 'gleiche_lage'))),
        quelle: { text: 'amtliches Liegenschaftskataster', vermerk: LAENDER[L0].vermerk.replace('{jahr}', jahr),
          lizenz: LAENDER[L0].lizenz, url: LAENDER[L0].url, abruf: new Date().toISOString().slice(0, 10) },
        hinweis: weitere.length
          ? 'Unter derselben Anschrift führt das Kataster ' + (weitere.length + 1) + ' Flurstücke. Ob alle zum Grundstück gehören, steht im Grundbuch (Bestandsverzeichnis).'
          : (LAENDER[L0].typ === 'ave' ? null
            : 'Der Dienst dieses Landes führt keine Anschrift am Flurstück; weitere Flurstücke desselben Grundstücks bitte aus dem Grundbuch ergänzen.'),
      };
    }
  } catch (e) {
    return { verfuegbar: false, grund: 'dienst_aus', land: L0, hinweis: 'Das Liegenschaftskataster ist gerade nicht erreichbar. ' + WEG_MANUELL };
  } finally { clearTimeout(tm); }
  if (_cache.size > 1000) _cache.clear();
  _cache.set(key, { t: Date.now(), wert: erg });
  return erg;
}

export default { flurstueckZurKoordinate, flurstueckeAusAntwort, auswahl, lagePasst, kennzeichenTeile, nachUtm,
  anfrageUrl, FLURSTUECK_LAENDER, FLURSTUECK_OHNE_DIENST, WEG_MANUELL };
