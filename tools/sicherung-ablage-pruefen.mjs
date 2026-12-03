#!/usr/bin/env node
/* ═══ sicherung-ablage-pruefen.mjs · v5800 ══════════════════════════════════════════════════════════════════
 * Marcel 03.12.2026: die DealPilot-Sicherung (.dpkt) nimmt die Dateien der Ablage mit, nicht nur die Liste.
 * Geprueft an den ECHTEN Funktionen aus frontend/js/storage.js (_dpAblageEinbetten, _dpAblageZurueck,
 * _dpAblageMeldung, _dpB64Gross), im vm mit nachgebautem Server (GET /dateien?objekt=, GET /dateien/:id) und
 * nachgebauter Ablage (DpAblage.ablegen):
 *   A  Export: je Objekt `ablage` mit Ordner, Name, Meta (Steuerjahr) und Inhalt base64, Bytes genau gleich
 *   B  Grenze 50 MB: was darueber liegt, steht als Eintrag mit nicht_enthalten, die Meldung sagt es
 *   C  Import: jede Datei mit Inhalt geht in die Ablage des NEUEN Objekts, mit Ordner und Meta; Eintraege ohne
 *      Inhalt werden gezaehlt, nicht abgelegt
 *   D  grosse Datei (3 MB) ueberlebt base64 ohne Stackueberlauf und Byte fuer Byte
 *   E  importJSON reicht `ablage` aus dem Paket weiter und ruft _dpAblageZurueck mit der neuen Objekt-ID
 *   F  alte .dpkt ohne `ablage`: Import unveraendert
 * RC=0 sauber.
 * ═══════════════════════════════════════════════════════════════════════════════════════════════════════════ */
import fs from 'fs';
import vm from 'vm';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = fs.readFileSync(path.join(ROOT, 'frontend', 'js', 'storage.js'), 'utf8');
let gruen = 0, rot = 0;
const ok = (b, t) => { if (b) gruen++; else { rot++; console.log('  ROT  ' + t); } };

const a0 = SRC.indexOf('var DP_SICHERUNG_ABLAGE_MAX'), a1 = SRC.indexOf('async function exportAllJSON');
ok(a0 > 0 && a1 > a0, 'Abschnitt v5800 in storage.js gefunden');
const TEIL = SRC.slice(a0, a1);

function umgebung(dateien, inhalte) {
  const abgelegt = [];
  const ctx = {
    console, Math, JSON, Number, String, Object, Array, Promise, Uint8Array, ArrayBuffer, Error, isFinite, encodeURIComponent,
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    File: class { constructor(teile, name, o) { this.bytes = Buffer.concat(teile.map((t) => Buffer.from(t))); this.name = name; this.type = (o || {}).type; } },
    localStorage: { getItem: () => 'tok' },
    Auth: { apiCall: async (u) => { const m = /objekt=([^&]+)/.exec(u); const id = m && decodeURIComponent(m[1]); return { dateien: dateien.filter((d) => d.object_id === id) }; } },
    fetch: async (u) => { const id = u.split('/').pop(); const b = inhalte[id]; return b ? { ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) } : { ok: false, status: 404 }; },
    DpAblage: { ablegen: async (file, o) => { abgelegt.push({ file, o }); return { id: 'neu' + abgelegt.length }; } },
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(TEIL + ';window._ein=_dpAblageEinbetten;window._zur=_dpAblageZurueck;window._mld=_dpAblageMeldung;window.MAX=DP_SICHERUNG_ABLAGE_MAX;', ctx);
  return { ctx, abgelegt };
}

const pdf = Buffer.from('%PDF-1.4 Grundsteuerbescheid 2026 äöü €');
const bild = Buffer.alloc(3 * 1024 * 1024); for (let i = 0; i < bild.length; i++) bild[i] = (i * 31) & 255;
const DATEIEN = [
  { id: 'f1', object_id: 'o1', ordner: 'Belege', name: '01-grundsteuer.pdf', mime: 'application/pdf', groesse: pdf.length, quelle: 'beleg', meta: { jahr: 2026, art: 'beleg' }, sha256: 'x' },
  { id: 'f2', object_id: 'o1', ordner: 'Kaufvertrag und Objekt', name: 'foto.bin', mime: 'application/octet-stream', groesse: bild.length, quelle: 'upload', meta: {} },
  { id: 'f3', object_id: 'o2', ordner: 'Sonstiges', name: 'weg.pdf', mime: 'application/pdf', groesse: 10, quelle: 'upload', meta: {} },
];
const INHALT = { f1: pdf, f2: bild };   /* f3 nicht lesbar */

/* A, D · Export */
const U = umgebung(DATEIEN, INHALT);
const paket = { objekte: [{ id: 'o1', name: 'MFH' }, { id: 'o2', name: 'ETW' }, { id: 'o3', name: 'ohne Ablage' }] };
const erg = await U.ctx._ein(paket);
const ab1 = paket.objekte[0].ablage;
ok(Array.isArray(ab1) && ab1.length === 2, 'A Objekt 1 traegt 2 Dateien');
ok(ab1[0].ordner === 'Belege' && ab1[0].meta.jahr === 2026 && ab1[0].name === '01-grundsteuer.pdf', 'A Ordner, Name und Steuerjahr gehen mit');
ok(Buffer.from(ab1[0].inhalt_b64, 'base64').equals(pdf), 'A Inhalt der PDF Byte fuer Byte gleich');
ok(Buffer.from(ab1[1].inhalt_b64, 'base64').equals(bild), 'D 3-MB-Datei ohne Stackueberlauf, Byte fuer Byte gleich');
ok(paket.objekte[1].ablage[0].nicht_enthalten && !paket.objekte[1].ablage[0].inhalt_b64, 'A nicht lesbare Datei: Eintrag mit nicht_enthalten');
ok(!paket.objekte[2].ablage, 'A Objekt ohne Ablage bekommt kein Feld');
ok(erg.dateien === 2 && erg.fehlen === 1 && paket.ablage_mit === erg, 'A Zaehlung im Paket (2 mit, 1 fehlt)');
ok(/Ablage: 2 Dateien/.test(U.ctx._mld(paket)) && /1 nur als Eintrag/.test(U.ctx._mld(paket)), 'A Meldung nennt Dateien und Fehlende: ' + U.ctx._mld(paket));

/* B · Grenze */
{
  const gross = [{ id: 'g1', object_id: 'o1', ordner: 'Belege', name: 'a.pdf', groesse: 30 * 1024 * 1024, meta: {} }, { id: 'g2', object_id: 'o1', ordner: 'Belege', name: 'b.pdf', groesse: 30 * 1024 * 1024, meta: {} }];
  const B = umgebung(gross, { g1: Buffer.alloc(30 * 1024 * 1024), g2: Buffer.alloc(30 * 1024 * 1024) });

  const p = { objekte: [{ id: 'o1' }] };
  await B.ctx._ein(p);
  ok(p.objekte[0].ablage[0].inhalt_b64 && p.objekte[0].ablage[1].nicht_enthalten, 'B zwei mal 30 MB: die erste geht mit, die zweite nur als Eintrag (Grenze 50 MB)');
  ok(/50 \* 1024 \* 1024/.test(TEIL), 'B Grenze 50 MB');
}

/* C · Import */
{
  const I = umgebung([], {});
  const r = await I.ctx._zur('neuesObjekt', ab1.concat([{ name: 'leer.pdf', nicht_enthalten: 'x' }]));
  ok(r.ok === 2 && r.ohneInhalt === 1 && r.fehler === 0, 'C 2 abgelegt, 1 ohne Inhalt gezaehlt (' + JSON.stringify(r) + ')');
  const x = I.abgelegt[0];
  ok(x.o.objekt === 'neuesObjekt' && x.o.ordner === 'Belege' && x.o.meta.jahr === 2026 && x.o.quelle === 'sicherung', 'C in die Ablage des NEUEN Objekts, Ordner und Steuerjahr bleiben, Quelle „sicherung“');
  ok(x.file.bytes.equals(pdf) && x.file.name === '01-grundsteuer.pdf', 'C Datei Byte fuer Byte und mit Namen zurueck');
}

/* E, F · importJSON */
{
  const i0 = SRC.indexOf('async function importJSON'), i1 = SRC.indexOf('function exportCSV');
  const IMP = SRC.slice(i0, i1);
  ok(/ablage: Array\.isArray\(o\.ablage\) \? o\.ablage : null/.test(IMP), 'E das Paket reicht ablage je Objekt weiter');
  ok(/var _neu = await Auth\.apiCall\('\/objects'/.test(IMP) && /_dpAblageZurueck\(_neu\.id, item\.ablage\)/.test(IMP), 'E nach dem Anlegen mit der neuen Objekt-ID abgelegt');
  ok(/if \(item\.ablage && _neu && _neu\.id\)/.test(IMP), 'F ohne ablage (alte .dpkt, reines Array) kein Ablageschritt');
  ok(/try \{ await _dpAblageEinbetten\(paket\); \}/.test(SRC), 'A beide Sicherungswege laufen durch _dpSicherungsPaket mit der Ablage');
}

console.log('sicherung-ablage-pruefen: ' + gruen + ' gruen, ' + rot + ' rot');
process.exit(rot ? 1 : 0);
