#!/usr/bin/env node
/* bau-wgfz-zone.mjs · gemarkung-1 Stufe 3 (07.12.2026, Marcel „1 ja“)
 *
 * Niedersachsen: die WGFZ-Umrechnungstabellen hängen an der BODENRICHTWERTZONE
 * (BORIS-NI boris:listeUmrechnungstabelle), nicht an der Gemeinde. Die 42 Sperren
 * in uk-wgfz-laender-2026.json („Zonenabhängig“) bleiben als Weg für Zonen OHNE
 * Tabelle stehen; dazu kommt je Gemeinde und Tabelle ein Satz mit
 *   geltungsbereich.boris_tabellen = [Tabellen-ID], nur_ueber_tabellen_id = true
 * Der Kern (umrechnung_wgfz.js satzFuer) nimmt ihn NUR, wenn die Zone des Objekts
 * genau diese Tabelle trägt (Tabellen-ID aus BORIS-NI, ni-zone.js).
 *
 * Die Werte werden LIVE aus der amtlichen Tabellendatei gelesen (umretabs/2026/
 * <nr>_wgfz.htm) und gegen das Beispiel derselben Datei gerechnet; ein Satz entsteht
 * nur, wenn das Beispiel aufgeht. Abgleich mit formel_vorgemerkt der Sperre: weicht
 * die Vormerkung ab, gilt die Datei (Göttingen 0590120 war bei der Ernte verschoben
 * gelesen: Paare WGFZ/UK um eine Spalte versetzt).
 *
 *   node bau-wgfz-zone.mjs              Trockenlauf
 *   node bau-wgfz-zone.mjs --schreiben  schreibt uk-wgfz-ni-zone-2026.json
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as PF from './pfade.mjs';

const SCHREIBEN = process.argv.includes('--schreiben');
const HEUTE = new Date().toISOString().slice(0, 10);
const QUELL = join(PF.REGISTER, 'uk-wgfz-laender-2026.json');
const NEU = join(PF.REGISTER, 'uk-wgfz-ni-zone-2026.json');
const bor = JSON.parse(readFileSync(join(PF.REGISTER, 'zuordnung', 'ni-boris-gemarkungen-wgfz-2026.json'), 'utf8'));
const alle = JSON.parse(readFileSync(QUELL, 'utf8'));
const sperren = alle.filter((s) => s.land_code === 'NI' && s.vollstaendig === false && (s.formel_vorgemerkt || {}).zonenabhaengig);
const fehler = [];
const zahl = (s) => Number(String(s).replace(',', '.'));
const ent = (t) => t.replace(/&nbsp;/g, ' ').replace(/&#8364;/g, '€').replace(/&sup2;/g, '²').replace(/&uuml;/g, 'ü').replace(/&ouml;/g, 'ö').replace(/&auml;/g, 'ä').replace(/&szlig;/g, 'ß');

/** amtliche Tabellendatei lesen: Paare (WGFZ, UK) und Beispiel */
async function tabelle(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('HTTP ' + res.status + ' ' + url);
  const roh = Buffer.from(await res.arrayBuffer()).toString('latin1');
  const txt = ent(roh.replace(/[\r\n]+/g, ' ').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ');
  const kopf = /Umrechnungstabelle:\s*(\d{7})/.exec(txt);
  const i = txt.search(/WGFZ Umrechnungskoeffizient /);
  const j = txt.indexOf('Beispiel', i);
  if (i < 0 || j < 0) return { fehler: 'Tabelle nicht gefunden' };
  const z = txt.slice(i + 'WGFZ Umrechnungskoeffizient '.length, j).trim().split(' ').filter((x) => /^\d+,\d+$/.test(x)).map(zahl);
  if (z.length < 4 || z.length % 2) return { fehler: 'Zahlen nicht paarig: ' + z.length };
  const wgfz = [], uk = [];
  for (let k = 0; k < z.length; k += 2) { wgfz.push(z[k]); uk.push(z[k + 1]); }
  const bsp = txt.slice(j, j + 600);
  const m = (re) => { const x = re.exec(bsp); return x ? x[1] : null; };
  const b = {
    brw: zahl(m(/Bodenrichtwert\s+(\d+(?:,\d+)?)/)),
    norm: zahl(m(/Richtwertgrundstücks WGFZ\s*(\d+,\d+)/)),
    objekt: zahl(m(/individuelle Grundstücksausnutzung WGFZ\s*(\d+,\d+)/)),
    uk_obj: zahl(m(/\*\s*(\d+,\d+)/)),
    uk_norm: zahl(m(/-{5,}\s*(\d+,\d+)/)),
    ergebnis: m(/=\s*(?:rd\.\s*)?(\d+(?:,\d+)?)\s*€/) ? zahl(m(/=\s*(?:rd\.\s*)?(\d+(?:,\d+)?)\s*€/)) : null,
    wortlaut: bsp.replace(/\s*-{3,}\s*/g, ' / ').replace(/\s+/g, ' ').trim().slice(0, 260),
  };
  return { nr: kopf ? kopf[1] : null, wgfz, uk, b, ausschuss: (/-\s*(Gutachterausschuss für Grundstückswerte [^-]+?)\s*-/.exec(txt) || [])[1] || null };
}

const cache = {};
const neu = [];
for (const sp of sperren) {
  const z = bor.wgfz_zonen.find((x) => x.ags === sp.ags && x.zweig === sp.zweig);
  for (const t of sp.formel_vorgemerkt.tabellen) {
    const T = cache[t.datei] ||= await tabelle(t.datei).catch((e) => ({ fehler: e.message }));
    if (T.fehler) { fehler.push(`${sp.ags} ${t.id}: ${T.fehler}`); continue; }
    if (T.nr !== t.tabelle) { fehler.push(`${sp.ags} ${t.id}: Datei nennt Tabelle ${T.nr}`); continue; }
    /* Prüfmaßstab: das Beispiel der Datei mit der gelesenen Tabelle */
    const at = (w) => { const i = T.wgfz.findIndex((x) => Math.abs(x - w) < 1e-9); return i < 0 ? null : T.uk[i]; };
    const b = T.b;
    const okUk = at(b.objekt) === b.uk_obj && at(b.norm) === b.uk_norm;
    const ergRechn = Math.round(b.brw * b.uk_obj / b.uk_norm);
    const okErg = b.ergebnis == null || Math.abs(ergRechn - b.ergebnis) <= 1;
    if (!okUk || !okErg) { fehler.push(`${sp.ags} ${t.id}: Beispiel geht nicht auf (UK ${at(b.objekt)}/${at(b.norm)} statt ${b.uk_obj}/${b.uk_norm}, Ergebnis ${ergRechn}/${b.ergebnis})`); continue; }
    const vorg = JSON.stringify([t.wgfz, t.uk]) === JSON.stringify([T.wgfz, T.uk]);
    const zonen = z ? z.zonen.filter((x) => x.tabelle === t.id) : [];
    neu.push({
      land_code: 'NI', ags: sp.ags, ebene: sp.ebene, gebiet_name: sp.gebiet_name, gaa_name: sp.gaa_name, ausschuss: sp.ausschuss,
      kennzahl: 'umrechnungskoeffizient_wgfz', zweig: sp.zweig + '_' + t.tabelle, objektart: sp.zweig, jahrgang: 2026, berichtsjahr: 2026, vollstaendig: true,
      geltungsbereich: { ...sp.geltungsbereich, nutzung: 'Bodenrichtwertzonen mit der Umrechnungstabelle ' + t.tabelle + ' (BORIS-NI listeUmrechnungstabelle ' + t.id + ')',
        boris_tabellen: [t.id], nur_ueber_tabellen_id: true, wgfz_von: T.wgfz[0], wgfz_bis: T.wgfz[T.wgfz.length - 1],
        zone_wahl: { tabelle_id: t.id, tabelle: t.tabelle, zonen_mit_tabelle: zonen.length, baulandzonen: z ? z.baulandzonen : null,
          regel: 'Gilt nur, wenn die Bodenrichtwertzone des Objekts in BORIS-NI diese Umrechnungstabelle führt; in den übrigen Zonen kein amtlicher WGFZ-Koeffizient.' },
        hinweis: 'Lineare Interpolation zwischen den Tabellenwerten, keine Extrapolation.' },
      formel: { form: 'wgfz_tabelle', wgfz: T.wgfz, zeilen: [{ brw: null, uk: T.uk }], interpolation: 'linear', extrapolation: false,
        ...(b.norm !== 1 ? { norm_wgfz: b.norm } : {}),   /* Tabelle auf eine andere WGFZ als 1,0 normiert (Beispiel der Datei) */
        herkunft: 'Umrechnungstabelle ' + t.tabelle + ' des ' + (T.ausschuss || sp.ausschuss) + ' (BORIS-NI, Stichtag 01.01.2026), live gelesen ' + HEUTE
          + (vorg ? '' : '; weicht von der Vormerkung der Sperre ab (dort Paare verschoben gelesen), es gilt die Datei') },
      anwendungsbeispiel: { brw_eur_qm: b.brw, wgfz_norm: b.norm, wgfz_objekt: b.objekt, uk_soll: Math.round(b.uk_obj / b.uk_norm * 10000) / 10000,
        ...(b.ergebnis != null ? { ergebnis_eur_qm: b.ergebnis } : {}), toleranz: 0.006, wortlaut: b.wortlaut },
      belege: [...(sp.belege || []), { art: 'Dokument', dokument: 'Umrechnungstabelle ' + t.tabelle + ' (BORIS-NI 2026)', fundstelle: 'Tabelle WGFZ/Umrechnungskoeffizient und Beispiel, Seite 1',
        wortlaut: b.wortlaut, url: t.datei }],
      fundstelle: 'Umrechnungstabelle ' + t.tabelle + ' (BORIS-NI 2026, ' + t.datei + '), Seite 1; Zuordnung zur Zone: BORIS-NI listeUmrechnungstabelle ' + t.id,
      stufe: 'A', stufe_grund: 'Amtliche Umrechnungstabelle des Ausschusses, Beispiel der Tabellendatei nachgerechnet; gilt nur in den Zonen, die die Tabelle führen.',
      stichtag: '2026-01-01', stichtag_hinweis: 'Bodenrichtwertstichtag 01.01.2026 (BORIS-NI boris_2026_wfs).',
      quelle_url: t.datei, seite: 'Seite 1', lizenz: sp.lizenz || 'dl-de/by-2-0',
      quellenvermerk: sp.quellenvermerk || '© Gutachterausschüsse für Grundstückswerte in Niedersachsen 2026, dl-de/by-2-0 (www.govdata.de/dl-de/by-2-0), https://immobilienmarkt.niedersachsen.de',
      modellversion: sp.modellversion, quelle_parser: 'WGFZ-ZONE-NI-20261207 (bau-wgfz-zone.mjs)', modellansaetze: {},
      belege_meta: { abgerufen_am: HEUTE, dokument: 'Umrechnungstabelle ' + t.tabelle },
    });
  }
}
console.log(`Sperren ${sperren.length} · neue Sätze ${neu.length} · Tabellen gelesen ${Object.keys(cache).length}`);
for (const [u, T] of Object.entries(cache)) console.log('  ', u.split('/').pop(), T.fehler || `${T.wgfz.length} Stützstellen ${T.wgfz[0]}–${T.wgfz.at(-1)}, Beispiel ${T.b.brw} × ${T.b.uk_obj}/${T.b.uk_norm} = ${T.b.ergebnis ?? '–'}`);
if (fehler.length) { console.log('NICHT GEBAUT', fehler.length); for (const f of fehler) console.log('  ', f); }
const nurLeer = fehler.every((f) => /UW0099/.test(f));
if (!nurLeer) { console.log('FEHLER außerhalb der bekannten Lücke 0430099 - nichts geschrieben'); process.exit(1); }
if (!SCHREIBEN) { console.log('Trockenlauf — nichts geschrieben (--schreiben).'); process.exit(0); }
writeFileSync(NEU, (JSON.stringify(neu, null, 1) + '\n').replace(/\n/g, '\r\n'));
console.log('geschrieben:', NEU);
