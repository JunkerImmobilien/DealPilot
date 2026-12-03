#!/usr/bin/env node
/* tools/ffm-wohnlagen-holen.mjs · v5910 · Lage-Verzeichnis zum Frankfurter Mietspiegel 2026 holen.
   Quelle: WFS „Wohnlagen laut Mietspiegel 2026 Frankfurt am Main“ der Stadt Frankfurt am Main, Amt für Wohnungswesen
   (https://geowebdienste.frankfurt.de/WFS_Wohnlagen_2026), Metadatensatz 5ca18249-e58c-4586-bcf8-82aa757c0db5 im
   Geodatenkatalog Frankfurt: „Es gilt die Datenlizenz Deutschland – Namensnennung – Version 2.0“, Vermerk
   „© Amt für Wohnungswesen Frankfurt am Main“. Damit ist das Verzeichnis (Adresse → Lage-Kategorie) frei nutzbar mit
   Namensnennung und liegt deshalb im Repo, anders als die Mietspiegel-Tabelle selbst (Rechtevorbehalt, M8).
   Schreibt marktbericht/backend/src/lib/mietspiegel/lage/06412000.json (Straße normiert → Hausnummer+Zusatz → Kategorie).
   Neu laufen lassen, wenn die Stadt das Verzeichnis fortschreibt (Metadaten: mit dem Mietspiegel, spätestens 2028).
   Aufruf: node tools/ffm-wohnlagen-holen.mjs [--pruefen]   (--pruefen schreibt nichts, zeigt nur Zählung) */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { strasseNorm, hausnummerTeilen } from '../marktbericht/backend/src/lib/mietspiegel/lage.js';

const WURZEL = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const ZIEL = path.join(WURZEL, 'marktbericht/backend/src/lib/mietspiegel/lage/06412000.json');
const WFS = 'https://geowebdienste.frankfurt.de/WFS_Wohnlagen_2026';
const SEITE = 20000;
const nurPruefen = process.argv.includes('--pruefen');

const ent = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'");
async function seite(start) {
  const url = WFS + '?service=WFS&version=2.0.0&request=GetFeature&typeNames=Wohnlagen_2026:Wohnlagen&count=' + SEITE + '&startIndex=' + start;
  const r = await fetch(url, { headers: { 'User-Agent': 'DealPilot-Register/1.0' } });
  if (!r.ok) throw new Error('WFS ' + r.status);
  const x = await r.text();
  const gesamt = Number((x.match(/numberMatched="(\d+)"/) || [])[1] || 0);
  const L = [];
  for (const m of x.matchAll(/<wfs:member>([\s\S]*?)<\/wfs:member>/g)) {
    const t = m[1];
    const kat = (t.match(/<Wohnlagen_2026:Lage_Kategorie>([^<]*)</) || [])[1];
    const adr = (t.match(/<Wohnlagen_2026:Adresse>([^<]*)</) || [])[1];
    if (adr != null && kat != null) L.push({ adr: ent(adr), kat: String(kat).trim() });
  }
  return { gesamt, L };
}

const alle = [];
let start = 0, gesamt = null;
for (;;) {
  const s = await seite(start);
  if (gesamt == null) gesamt = s.gesamt;
  alle.push(...s.L);
  if (!s.L.length || alle.length >= gesamt) break;
  start += SEITE;
}
if (alle.length !== gesamt) { console.error('unvollständig: ' + alle.length + ' von ' + gesamt); process.exit(1); }

/* Adresse „Ackermannstraße 2 a“ bzw. „Allerheiligenstraße 13  “: Straße = alles vor der ersten Hausnummer */
const strassen = {};
let ohneNr = 0, widerspruch = 0, kategorienFalsch = 0;
for (const { adr, kat } of alle) {
  if (!/^(10|[1-9])$/.test(kat)) { kategorienFalsch++; continue; }
  const m = adr.trim().match(/^(.*?)\s+(\d+.*)$/);
  if (!m) { ohneNr++; continue; }
  const s = strasseNorm(m[1]);
  const h = hausnummerTeilen(m[2]);
  if (!s || !h) { ohneNr++; continue; }
  const key = h.nr + h.zusatz;
  const S = (strassen[s] = strassen[s] || {});
  if (S[key] != null && S[key] !== Number(kat)) { widerspruch++; S[key] = 0; continue; }   /* 0 = zwei Kategorien, keine Zuordnung */
  if (S[key] !== 0) S[key] = Number(kat);
}
const nAdr = Object.values(strassen).reduce((a, S) => a + Object.keys(S).length, 0);
console.log('WFS: ' + alle.length + ' Punkte · Straßen ' + Object.keys(strassen).length + ' · Adressen ' + nAdr
  + ' · ohne Hausnummer ' + ohneNr + ' · zwei Kategorien an einer Adresse ' + widerspruch + ' · Kategorie unbekannt ' + kategorienFalsch);
if (nurPruefen) process.exit(0);

const datei = {
  ags: '06412000',
  gemeinde: 'Frankfurt am Main',
  mietspiegel: 'Frankfurter Mietspiegel 2026',
  kennzahl: 'lage_kategorie',
  stufen: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'],
  quelle: {
    dienst: WFS,
    metadaten: 'https://geodatenkatalog.frankfurt.de/geonetwork/srv/ger/catalog.search#/metadata/5ca18249-e58c-4586-bcf8-82aa757c0db5',
    karte: 'https://geoportal.frankfurt.de/wohnlagen',
    verzeichnis_pdf: 'https://frankfurt.de/mietspiegel (Downloads: Wohnlagenverzeichnis, Stand 15.06.2026)',
    beleg: 'Mietspiegel 2026 S. 9 (adressgenaue Lage-Kategorien 1 bis 10, „nicht wertend als einfache, gute oder sehr gute Lagen zu verstehen“), S. 22 (Tabelle Wohnlagen, Zuschläge, Weg zur Adresse)',
    lizenz: 'dl-de/by-2-0',
    vermerk: '© Amt für Wohnungswesen Frankfurt am Main, Datenlizenz Deutschland Namensnennung 2.0',
    abgerufen: new Date().toISOString().slice(0, 10),
    punkte: alle.length,
  },
  regel: 'Schlüssel: Straße normiert (lib/mietspiegel/lage.js strasseNorm), darunter Hausnummer plus Zusatz klein. Bei Hausnummernbereichen führt die Stadt die erste Hausnummer. 0 = an dieser Adresse zwei Kategorien, keine Zuordnung. Kein Treffer = keine Lage.',
  strassen,
};
fs.mkdirSync(path.dirname(ZIEL), { recursive: true });
fs.writeFileSync(ZIEL, JSON.stringify(datei));
console.log('geschrieben: ' + path.relative(WURZEL, ZIEL) + ' (' + Math.round(fs.statSync(ZIEL).size / 1024) + ' KB)');
