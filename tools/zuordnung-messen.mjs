#!/usr/bin/env node
/* zuordnung-messen.mjs · Entscheidungsgrundlage „Gemarkung/Zone als Merkmal“ (06.12.2026)
 *
 * Misst, wie viele Register-Sperren mit zugang 'frei' durch die geernteten
 * Zuordnungstabellen (marktbericht/backend/src/lib/register/zuordnung/*.json)
 * zu Werten WÜRDEN, wenn der Kern das Merkmal läse — und welches Merkmal er
 * dafür braucht. Liest nur Dateien, schreibt nichts, verdrahtet nichts.
 *
 *   node tools/zuordnung-messen.mjs            Übersicht
 *   node tools/zuordnung-messen.mjs --saetze   jede Sperre mit Ergebnis
 *
 * Ergebnisklassen je Sperre:
 *   durch_ags      die Zuordnung hängt an der Gemeinde, oder die ganze Gemeinde hat EINE Klasse
 *                  -> der Gemeindeschlüssel reicht, kein neues Merkmal
 *   mit_gemarkung  alle Gemarkungen der Gemeinde sind zugeordnet, aber mit verschiedenen Klassen
 *                  -> braucht die Gemarkung (BORIS-NI/BORIS-D liefern sie zur Anschrift)
 *   mit_zone       die Tabelle hängt an der Bodenrichtwertzone (BORIS-NI listeUmrechnungstabelle)
 *   teilweise      nur ein Teil der Gemarkungen ist zugeordnet
 *   keine          die Sperre ist keine Zuordnungsfrage oder das Dokument hat keine Tabelle (Grund dabei)
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { leseSaatdateien } from '../marktbericht/backend/src/lib/ausschuss_register.js';

const HIER = dirname(fileURLToPath(import.meta.url));
const ZD = join(HIER, '..', 'marktbericht', 'backend', 'src', 'lib', 'register', 'zuordnung');
const Z = Object.fromEntries(readdirSync(ZD).filter((f) => f.endsWith('.json')).map((f) => [f, JSON.parse(readFileSync(join(ZD, f), 'utf8'))]));
const n = (s) => String(s || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]/g, '');

const nom = Z['ni-northeim-2026.json'];
const ott = Z['ni-otterndorf-2026.json'];
const bor = Z['ni-boris-gemarkungen-wgfz-2026.json'];
const st = Z['st-gaa-regionstypen-2025.json'];
const tab = (id) => nom.tabellen.find((t) => t.id === id);
const verz = (ags) => (bor.gemarkungsverzeichnis[ags.slice(0, 5)] || []).filter((g) => g.ags.startsWith(ags) && !/forst/i.test(g.gemarkung));

/** RH-Gemarkungstabelle gegen die Gemarkungen der Gemeinde(n) stellen. */
function rhPruefen(t, ags) {
  const gm = verz(ags);
  if (!gm.length) return { ergebnis: 'keine', grund: 'keine Gemarkungen im Verzeichnis' };
  const kl = new Set(); let offen = 0;
  for (const g of gm) {
    /* 06.12.2026: ein Eintrag mit abgleich 'mehrdeutig' (Oldenrode: zwei Gemarkungen, eine Zeile ohne Nummer)
       ordnet KEINE der beiden zu - sonst stand Kalefeld als „durch_ags“ da, obwohl das Dokument offenlässt,
       welches Oldenrode gemeint ist. */
    const e = t.eintraege.find((x) => (x.gemarkungsnr && x.gemarkungsnr === g.gemarkungsnr) || (!x.gemarkungsnr && x.abgleich !== 'mehrdeutig' && n(x.name_dokument) === n(g.gemarkung)));
    if (e) kl.add(e.klasse); else offen++;
  }
  if (!kl.size) return { ergebnis: 'keine', grund: 'keine Gemarkung der Gemeinde in ' + t.id };
  if (offen) return { ergebnis: 'teilweise', grund: offen + ' von ' + gm.length + ' Gemarkungen ohne Lage in ' + t.id, klassen: [...kl] };
  return { ergebnis: kl.size === 1 ? 'durch_ags' : 'mit_gemarkung', grund: gm.length + ' Gemarkungen, Klassen ' + [...kl].join('/') + ' (' + t.id + ')', klassen: [...kl] };
}

/** UK-LAGE-Tabelle mit Ortsteil-Klassen: sind die genannten Orte Gemarkungen dieser Gemeinde? */
function ortsteilPruefen(t, s) {
  const gname = n(String(s.gebiet_name).replace(/\s*\(.*$/, '').replace(/,.*$/, ''));
  const labels = t.eintraege.filter((e) => n(e.klasse).startsWith(gname.slice(0, Math.min(8, gname.length))));
  const gm = verz(s.ags);
  if (!labels.length) return { ergebnis: 'keine', grund: 'Gemeinde in ' + t.id + ' nicht geführt' };
  let genannt = labels.flatMap((e) => { const m = /\s-\s(.*)$/.exec(e.klasse); if (!m || /übrige|nur Ortsteile|^Ortsteile$|Gemeinde$|Samtgemeinde$/.test(m[1])) return []; return m[1].split(/,\s*|\s+und\s+/); });
  /* „Bovenden - nur Ortsteile“: die Kernorte gehören zum Modell „Stadt Göttingen und die Orte
     Bovenden, Eddigehausen, Rosdorf“ (Dashboard-Titel), der Rest zum Altkreis — also auch hier
     eine Teilung nach Ort, nicht EINE Klasse für die Gemeinde. */
  if (labels.some((e) => /nur Ortsteile/.test(e.klasse))) genannt = ['Bovenden', 'Eddigehausen', 'Rosdorf'].filter((o) => gm.some((g) => n(g.gemarkung) === n(o)) || n(o) === gname);
  const fehlt = genannt.filter((o) => !gm.some((g) => n(g.gemarkung) === n(o)));
  if (!genannt.length) return { ergebnis: 'durch_ags', grund: 'eine Klasse für die Gemeinde (' + labels.map((l) => l.klasse).join(' | ') + ')' };
  if (fehlt.length) return { ergebnis: 'teilweise', grund: 'genannte Orte ohne eigene Gemarkung: ' + fehlt.join(', ') + ' — braucht den Ortsteil, nicht nur die Gemarkung' };
  return { ergebnis: 'mit_gemarkung', grund: 'genannte Orte = Gemarkungen (' + genannt.join(', ') + ')' };
}

/** ETW Goslar: Lage je ORT; alle Gemarkungen der Gemeinde in der Liste? */
function ortListe(t, ags) {
  const gm = verz(ags); const namen = t.eintraege.map((e) => n(e.klasse.replace(/\.$/, '')));
  const treffer = gm.filter((g) => namen.some((x) => n(g.gemarkung).startsWith(x)));
  if (!treffer.length) return { ergebnis: 'keine', grund: 'kein Ort der Gemeinde in ' + t.id };
  if (treffer.length < gm.length) return { ergebnis: 'teilweise', grund: treffer.length + ' von ' + gm.length + ' Gemarkungen mit Ort in ' + t.id + ' (übrige: ' + gm.filter((g) => !treffer.includes(g)).map((g) => g.gemarkung).join(', ') + ')' };
  return { ergebnis: 'mit_gemarkung', grund: 'alle ' + gm.length + ' Gemarkungen genannt' };
}

function bewerte(s) {
  const w = String(s.warum_kein_wert || '') + ' ' + String(s.quelle_url || '');
  const k = s.kennzahl;
  if (s.land_code === 'NI' && k === 'vergleichsfaktor') {
    for (const [re, id] of [[/2026_vg_rh_nomnom/, '2026_vg_rh_nomnom/Blatt 25'], [/2026_vg_rh_nomgs/, '2026_vg_rh_nomgs/Blatt 25'], [/2026_vg_rh_nomhol/, '2026_vg_rh_nomhol/Blatt 27'], [/2026_vg_rh_nomakoha/, '2026_vg_rh_nomakoha/Blatt 24']]) {
      if (re.test(w) && s.zweig === 'rhdhh') return { ...rhPruefen(tab(id), s.ags), merkmal: 'gemarkung' };
    }
    if (/2026_vg_rh_nomgoeoorte/.test(w)) return { ergebnis: 'keine', grund: 'Zuordnung hinter „Lage einblenden“ (Blatt 26) nicht exportierbar; Lagetab AKGOE ist eine andere Einteilung', art: 'tabelle_nicht_lesbar' };
    for (const [re, id] of [[/2026_efh_vg_nomnom/, '2026_efh_vg_nomnom/UK LAGE'], [/2026_efh_vg_nomgs/, '2026_efh_vg_nomgs/UK LAGE'], [/2026_efh_vg_nomgoeorte|Altkreis Göttingen“?\)?.*Ortsteil|Lagen je Ortsteil|nur Ortsteile/, '2026_efh_vg_nomgoeorte/UK LAGE']]) {
      if (re.test(w) && s.zweig === 'ezfh') return { ...ortsteilPruefen(tab(id), s), merkmal: 'gemarkung' };
    }
    if (/2026_etw_vg_nomgs/.test(w) && s.zweig === 'etw') return { ...ortListe(tab('2026_etw_vg_nomgs/UK LAGE'), s.ags), merkmal: 'gemarkung' };
    if (/ottrow/.test(w)) {
      const t = ott.tabellen.find((x) => x.zweige.includes(s.zweig));
      if (t) return { ergebnis: 'durch_ags', grund: 'Lage je Gemeinde/Samtgemeinde wörtlich im Dashboard, ' + t.abdeckung.zugeordnet + ' von ' + t.abdeckung.gemeinden_im_kreis + ' Gemeinden; aus der Kreis-Sperre würden Gemeindesätze', merkmal: 'ags', neue_gemeinden: t.abdeckung.zugeordnet };
    }
    if (/ohne zu sagen, ob die (Gemeinde|Stadt)|gleichnamige Samtgemeinde/.test(w)) return { ergebnis: 'keine', grund: 'Mehrdeutigkeit im Dokument (Gemeinde oder Samtgemeinde) — nur der Ausschuss kann sie auflösen', art: 'anfrage' };
    if (/führt (der Ausschuss )?kein|nicht übernommen\.$|veröffentlicht der Ausschuss kein|gilt für sie nicht|nur für die Stadt|steht in der Lagetabelle .* nicht|gilt nur für|führt der Ausschuss keines|nur das Modell/.test(w)) return { ergebnis: 'keine', grund: 'Objektart/Gebiet vom Ausschuss nicht geführt — keine Zuordnungsfrage', art: 'nicht_gefuehrt' };
    return { ergebnis: 'keine', grund: 'Klassen ohne Ortsliste im Dokument (Küstenorte, Kurlagen, Kleinstädte/Dörfer, Stadtteile, Lagen im Kreis)', art: 'liste_fehlt' };
  }
  if (s.land_code === 'NI' && k === 'umrechnungskoeffizient_wgfz') {
    const z = bor.wgfz_zonen.find((x) => x.ags === s.ags && x.zweig === s.zweig);
    return { ergebnis: 'mit_zone', grund: z ? z.zonen_mit_tabelle + ' von ' + z.baulandzonen + ' Baulandzonen tragen die Tabelle ' + z.tabellen.join('/') : 'Zone unbekannt', merkmal: 'brw_zone', zonen: z ? z.zonen_mit_tabelle : 0 };
  }
  if (s.land_code === 'ST' && k === 'vergleichsfaktor' && /Großstadtrandlage \(/.test(w)) {
    const gen = (/Großstadtrandlage \(([^;)]*)/.exec(w) || [])[1] || '';
    const liste = st.tabellen[0].eintraege.map((e) => n(e.gemarkung));
    const fehlt = gen.split(/,\s*/).filter((x) => x && !liste.includes(n(x.replace(/\(.*$/, ''))));
    return { ergebnis: fehlt.length ? 'teilweise' : 'mit_gemarkung', grund: 'GRL-Gemarkungen ' + gen + (fehlt.length ? ' — nicht in der Liste: ' + fehlt.join(', ') : ''), merkmal: 'gemarkung' };
  }
  if (s.land_code === 'ST' && /Altkreis Querfurt/.test(w)) return { ergebnis: 'keine', grund: 'Ortsteile des Altkreises Querfurt stehen in keinem Dokument', art: 'liste_fehlt' };
  if (s.land_code === 'NI' && k === 'sachwertfaktor') {
    if (/Kleinstädte|Lageklassen sind teils ORTSTEIL/.test(w)) return { ergebnis: 'keine', grund: 'Klassen ohne Ortsliste im Kalkulator', art: 'liste_fehlt' };
    if (/ohne zu sagen, ob/.test(w)) return { ergebnis: 'keine', grund: 'Mehrdeutigkeit im Dokument', art: 'anfrage' };
    return { ergebnis: 'keine', grund: 'Kalkulator verlangt Merkmale, die DealPilot nicht erhebt — Modellfrage, keine Zuordnung', art: 'merkmal_fehlt' };
  }
  return { ergebnis: 'keine', grund: 'keine Zuordnungsfrage (fehlendes/widersprüchliches Anwendungsbeispiel, Spannen, Modell ohne Normobjekt …)', art: 'keine_zuordnung' };
}

const { alle } = leseSaatdateien(undefined, { mitDatei: true });
const frei = alle.filter((s) => s.vollstaendig === false && s.zugang === 'frei');
const erg = frei.map((s) => ({ s, ...bewerte(s) }));
const gruppe = (s) => s.land_code + ' ' + s.kennzahl;
const tab2 = {};
for (const e of erg) { const g = gruppe(e.s); tab2[g] ||= {}; tab2[g][e.ergebnis] = (tab2[g][e.ergebnis] || 0) + 1; }
console.log('Sperren mit zugang frei:', frei.length);
console.log('Gruppe'.padEnd(44), ['durch_ags', 'mit_gemarkung', 'mit_zone', 'teilweise', 'keine'].map((x) => x.padStart(13)).join(''));
for (const [g, v] of Object.entries(tab2).sort()) console.log(g.padEnd(44), ['durch_ags', 'mit_gemarkung', 'mit_zone', 'teilweise', 'keine'].map((x) => String(v[x] || '').padStart(13)).join(''));
const sum = (f) => erg.filter(f);
const ags = (l) => new Set(l.map((e) => e.s.ags)).size;
for (const k of ['durch_ags', 'mit_gemarkung', 'mit_zone', 'teilweise']) { const l = sum((e) => e.ergebnis === k); console.log(k.padEnd(14), l.length, 'Sätze,', ags(l), 'AGS'); }
const neu = erg.filter((e) => e.neue_gemeinden).reduce((a, e) => a + e.neue_gemeinden, 0);
if (neu) console.log('davon Kreis-Sperren, aus denen Gemeindesätze würden:', erg.filter((e) => e.neue_gemeinden).length, 'Sätze ->', neu, 'Gemeinde×Zweig');
const art = {}; for (const e of erg.filter((x) => x.ergebnis === 'keine')) art[e.art || 'sonst'] = (art[e.art || 'sonst'] || 0) + 1;
console.log('keine, nach Grund:', JSON.stringify(art));
/* ══ Gegenprobe der gebauten Gemeindesätze (06.12.2026, vgf-ni-2026-zuordnung.json) ══════════
   Jeder Satz mit zuordnung_herkunft muss sich aus der Zuordnungstabelle genau so ergeben:
   RH Northeim = ALLE Gemarkungen des Gebiets in derselben Lage (rhPruefen → durch_ags) und die Stufen
   = Zeile dieser Lage; Rotenburg = Gemeinde steht wörtlich in der Klasse, Faktor gleich. Kein Satz darf
   für ein Gebiet stehen, das noch eine Sperre derselben Kennzahl/Zweig trägt. */
let gegen = 0; const gfehl = [];
const gebaut = alle.filter((s) => s.zuordnung_herkunft && s.vollstaendig !== false && !(s.geltungsbereich || {}).gemarkung_wahl);
for (const s of gebaut) {
  const z = s.zuordnung_herkunft; gegen++;
  if (/^2026_vg_rh_nom/.test(z.tabelle)) {
    const t = tab(z.tabelle); const r = rhPruefen(t, s.ags);
    if (r.ergebnis !== 'durch_ags' || r.klassen[0] !== z.klasse) gfehl.push(`${s.ags} ${s.zweig}: Zuordnung ergibt ${r.ergebnis} ${r.klassen || ''}, Satz sagt ${z.klasse}`);
    if (JSON.stringify(s.formel.stufen) !== JSON.stringify(t.klassen_werte.werte[z.klasse])) gfehl.push(`${s.ags}: Stufen ≠ Zeile ${z.klasse}`);
  } else if (/ottrow/.test(z.tabelle)) {
    const t = ott.tabellen.find((x) => x.id === z.tabelle); const e = t && t.eintraege.find((x) => x.ags.includes(s.ags));
    const f = s.korrekturen.find((k) => k.fest).baender[0].zuschlag;
    if (!e || e.klasse.replace(/;\s*/g, '; ') !== z.klasse.replace(/;\s*/g, '; ') || Math.abs(f - e.koeffizient) > 0.005) gfehl.push(`${s.ags} ${s.zweig}: Klasse/Faktor passt nicht zur Zuordnungstabelle`);
  } else gfehl.push(`${s.ags}: unbekannte Tabelle ${z.tabelle}`);
  if (alle.some((x) => x !== s && x.vollstaendig === false && x.kennzahl === s.kennzahl && x.zweig === s.zweig && x.ags === s.ags)) gfehl.push(`${s.ags} ${s.zweig}: Sperre desselben Gebiets steht noch`);
}
console.log('Gegenprobe gebaute Zuordnungssätze:', gegen, 'Sätze,', gfehl.length, 'Fehler');

/* ══ gemarkung-1 · 07.12.2026 · Gegenprobe der Gemarkungs-Sätze (vgf-gemarkung-2026.json) ══════════
   1  jede genannte Gemarkung hat laut Zuordnungstabelle genau diese Klasse (RH: Blatt 25 über die Nummer;
      EFH: Ort im Klassenwortlaut bzw. „übrige“; ST: Spalte Großstadtrandlage), und keine Gemarkung steht in
      zwei Klassen derselben Gemeinde und Baujahrsgruppe;
   2  NI: Klassen zusammen = alle Gemarkungen des BORIS-NI-Verzeichnisses minus der offen genannten;
   3  keine Sperre desselben Gebiets und derselben Objektart mehr;
   4  am echten Kern: ohne Gemarkung KEIN Wert (gemarkung_noetig), mit einer fremden Gemarkung KEIN Wert,
      mit der Gemarkung der Klasse der Satz dieser Klasse (Nie ein Wert ohne Gemarkung). */
const { vergleichsfaktor: _vf } = await import('../marktbericht/backend/src/lib/gutachterausschuss.js');
const gm = alle.filter((s) => s.vollstaendig !== false && (s.geltungsbereich || {}).gemarkung_wahl);
const gmf = [];
const efhTab = (id) => nom.tabellen.find((t) => t.id === id);
for (const s of gm) {
  const w = s.geltungsbereich.gemarkung_wahl; const z = s.zuordnung_herkunft || {};
  if (/^2026_vg_rh_nom/.test(z.tabelle)) {
    const t = tab(z.tabelle);
    for (const g of w.gemarkungen) { const e = t.eintraege.find((x) => x.gemarkungsnr === g.nr); if (!e || 'LAGE ' + e.klasse.slice(4) !== w.klasse) gmf.push(`${s.ags} ${s.zweig}: ${g.name} laut Blatt ${e ? e.klasse : 'fehlt'}, Satz ${w.klasse}`); }
  } else if (/UK LAGE$/.test(z.tabelle)) {
    const t = efhTab(z.tabelle);
    if (!t) gmf.push(`${s.ags}: Tabelle ${z.tabelle} fehlt`);
    else if (!/^Modell Stadt/.test(w.klasse) && !t.eintraege.some((e) => n(e.klasse) === n(w.klasse.replace(/\s*\(\d\)\s*/, ' ($&) ').replace(/\s+/g, ' ')) || n(e.klasse) === n(w.klasse))) gmf.push(`${s.ags}: Klasse ${w.klasse} nicht in ${z.tabelle}`);
    if (!/übrige|Ortsteile$|^Modell Stadt/.test(w.klasse)) {
      const orte = ((/\s-\s(.*)$/.exec(w.klasse) || [])[1] || '').split(/,\s*|\s+und\s+/).map(n);
      for (const g of w.gemarkungen) if (!orte.includes(n(g.name))) gmf.push(`${s.ags} ${s.zweig}: ${g.name} steht nicht im Klassenwortlaut`);
    }
  } else if (z.tabelle === 'regionstypen/GRL') {
    const liste = st.tabellen[0].eintraege.map((e) => n(e.gemarkung));
    for (const g of (w.gemarkungen || w.ausser)) if (!liste.includes(n(g.name))) gmf.push(`${s.ags} ${s.zweig}: ${g.name} nicht in der Spalte Großstadtrandlage`);
  } else gmf.push(`${s.ags} ${s.zweig}: unbekannte Tabelle ${z.tabelle}`);
  if (alle.some((x) => x.vollstaendig === false && x.kennzahl === s.kennzahl && x.ags === s.ags && (x.zweig === s.objektart || x.objektart === s.objektart) && String(x.quelle_url).split('/views/')[1]?.split('/')[0] === String(s.quelle_url).split('/views/')[1]?.split('/')[0])) gmf.push(`${s.ags} ${s.objektart}: Sperre desselben Gebiets steht noch`);
}
const gruppen = {};
for (const s of gm) (gruppen[s.ags + '|' + s.objektart + '|' + (s.baujahr_von ?? '') + '|' + (s.baujahr_bis ?? '')] ||= []).push(s);
let kernFaelle = 0;
const ART = { rhdhh: 'Reihenhaus', ezfh: 'Einfamilienhaus' };
for (const [k, L] of Object.entries(gruppen)) {
  const [ags, art, bv, bb] = k.split('|');
  const seen = new Map();
  for (const s of L) for (const g of (s.geltungsbereich.gemarkung_wahl.gemarkungen || [])) {
    const id = g.nr || n(g.name); if (seen.has(id) && seen.get(id) !== s.geltungsbereich.gemarkung_wahl.klasse) gmf.push(`${k}: ${g.name} in zwei Klassen`); seen.set(id, s.geltungsbereich.gemarkung_wahl.klasse);
  }
  if (L[0].land_code === 'NI') {
    const offen = new Set((L[0].zuordnung_herkunft.nicht_zugeordnet || []));
    const v = verz(ags).filter((g) => !offen.has(g.gemarkung));
    const fehlt = v.filter((g) => !seen.has(g.gemarkungsnr));
    if (fehlt.length) gmf.push(`${k}: Gemarkungen ohne Klasse: ${fehlt.map((g) => g.gemarkung).join(', ')}`);
  }
  /* Kern: ohne Gemarkung / fremde Gemarkung / je Klasse eine Gemarkung */
  const bj = bv ? Number(bv) + 30 : (bb ? Number(bb) - 30 : 1980);
  const basis = { ags, objektart: ART[art], baujahr: bj };
  const r0 = _vf(basis); kernFaelle++;
  if (r0.verfuegbar || r0.grund !== 'gemarkung_noetig') gmf.push(`${k}: ohne Gemarkung ${r0.verfuegbar ? 'WERT' : r0.grund}`);
  /* fremde Gemarkung: ohne Rest-Satz kein Wert; mit Rest-Satz (ST, „alle nicht genannten“) genau der Rest-Satz */
  const rest = gm.find((s) => s.ags === ags && s.objektart === art && s.geltungsbereich.gemarkung_wahl.ausser
    && (s.baujahr_von == null || bj >= s.baujahr_von) && (s.baujahr_bis == null || bj <= s.baujahr_bis));
  const r1 = _vf({ ...basis, gemarkung: 'Musterfeld', gemarkungsnr: '999999' }); kernFaelle++;
  if (rest) { if (!r1.gemarkung_wahl || r1.gemarkung_wahl.klasse !== rest.geltungsbereich.gemarkung_wahl.klasse) gmf.push(`${k}: fremde Gemarkung nicht auf den Rest-Satz`); }
  else if (r1.verfuegbar || !/^gemarkung_/.test(r1.grund || '')) gmf.push(`${k}: fremde Gemarkung ${r1.verfuegbar ? 'WERT' : r1.grund}`);
  /* Gemarkung der Großstadtrandlage darf NIE auf den Rest-Satz fallen */
  if (rest) { const g = rest.geltungsbereich.gemarkung_wahl.ausser[0]; const r2 = _vf({ ...basis, gemarkung: g.name }); kernFaelle++;
    if (!r2.gemarkung_wahl || r2.gemarkung_wahl.klasse === rest.geltungsbereich.gemarkung_wahl.klasse) gmf.push(`${k}: ${g.name} fiel auf den Rest-Satz`); }
  for (const s of L) {
    const w = s.geltungsbereich.gemarkung_wahl;
    const g = w.gemarkungen ? w.gemarkungen[0] : { name: 'Musterdorf' };
    const r = _vf({ ...basis, gemarkung: g.name, gemarkungsnr: g.nr || null }); kernFaelle++;
    if (!r.gemarkung_wahl || r.gemarkung_wahl.klasse !== w.klasse) gmf.push(`${k}: Gemarkung ${g.name} → ${r.gemarkung_wahl ? r.gemarkung_wahl.klasse : (r.grund || 'nichts')}, erwartet ${w.klasse}`);
  }
}
/* ══ gemarkung-1 Stufe 3 · Gegenprobe WGFZ je Zone (uk-wgfz-ni-zone-2026.json) ══════════════════════
   je mit_zone-Sperre: jede Tabelle mit Satz → Wert nur mit genau dieser Tabellen-ID der Zone;
   Zone ohne Tabelle / unbekannt → Sperre; jeder Zonensatz gehört zu einer Tabelle, die BORIS-NI der Gemeinde zuordnet. */
const W = await import('../marktbericht/backend/src/lib/umrechnung_wgfz.js');
const zs = alle.filter((s) => s.kennzahl === 'umrechnungskoeffizient_wgfz' && s.vollstaendig !== false && (s.geltungsbereich || {}).nur_ueber_tabellen_id);
const zf = []; let zk = 0, verdrahtet = 0;
for (const sp of frei.filter((s) => s.land_code === 'NI' && s.kennzahl === 'umrechnungskoeffizient_wgfz')) {
  const z = bor.wgfz_zonen.find((x) => x.ags === sp.ags && x.zweig === sp.zweig);
  const eig = zs.filter((s) => s.ags === sp.ags);
  if (eig.length) verdrahtet++;
  for (const s of eig) {
    const id = s.geltungsbereich.boris_tabellen[0];
    if (!z || !z.tabellen.includes(id)) zf.push(`${sp.ags}: Satz für ${id}, BORIS-NI ordnet die Tabelle hier nicht zu`);
    const mit = W.wgfzAnpassung({ ags: sp.ags, objektart: 'mfh', brw_eur_qm: 200, wgfz_zone: s.formel.norm_wgfz || 1, wgfz_objekt: (s.formel.norm_wgfz || 1) + 0.2, tabellen_id: [id] }); zk++;
    if (!mit.verfuegbar || !mit.zone_wahl || mit.zone_wahl.tabelle_id !== id) zf.push(`${sp.ags} ${id}: mit Tabelle der Zone kein Wert (${mit.grund})`);
  }
  for (const ids of [[], undefined, ['DENIBR0000UW9999']]) {
    const r = W.wgfzAnpassung({ ags: sp.ags, objektart: 'mfh', brw_eur_qm: 200, wgfz_zone: 1, wgfz_objekt: 1.2, tabellen_id: ids }); zk++;
    if (r.verfuegbar) zf.push(`${sp.ags}: Wert ohne passende Tabelle (${JSON.stringify(ids)})`);
  }
}
console.log('Gegenprobe WGFZ je Zone:', zs.length, 'Zonensätze,', verdrahtet, 'von', frei.filter((s) => s.land_code === 'NI' && s.kennzahl === 'umrechnungskoeffizient_wgfz').length, 'Zonen-Sperren mit Satz,', zk, 'Kernfälle,', zf.length, 'Fehler');
for (const f of zf.slice(0, 20)) console.log('  ROT', f);
if (zf.length) process.exitCode = 1;
console.log('Gegenprobe Gemarkungs-Sätze:', gm.length, 'Sätze,', Object.keys(gruppen).length, 'Gruppen,', kernFaelle, 'Kernfälle,', gmf.length, 'Fehler');
for (const f of gmf.slice(0, 30)) console.log('  ROT', f);
if (gmf.length) process.exitCode = 1;
for (const f of gfehl) console.log('  ROT', f);
if (gfehl.length) process.exitCode = 1;
if (process.argv.includes('--saetze')) for (const e of erg) if (e.ergebnis !== 'keine' || process.argv.includes('--alle')) console.log(e.ergebnis.padEnd(13), e.s.land_code, e.s.kennzahl.slice(0, 12).padEnd(12), e.s.ags.padEnd(8), String(e.s.zweig).padEnd(6), String(e.s.gebiet_name).slice(0, 38).padEnd(38), '|', e.grund.slice(0, 150));
