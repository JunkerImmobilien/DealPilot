'use strict';
/**
 * v7280 · Hausbild für die Ansicht von wohnung_bewerten (Marcel 10.12.2026, Abnahme v7220):
 * „Liegt ein Bild vom Haus vor (Objektfoto oder Foto aus den Unterlagen bzw. dem Exposé), zeigt die Ansicht
 * das Hausbild, sonst die Lagekarte.“
 *
 * Reihenfolge der Quellen
 *   1. Objekt: erstes Objektfoto (Verweis in die Ablage oder data:-URI), sonst das Vorschaubild data._thumb
 *   2. Ablage des Objekts bzw. Dateien eines Einlese-Vorgangs: zuerst ein Foto (JPG/PNG), dann ein Exposé als PDF
 * Aus einem PDF nimmt DealPilot das GRÖSSTE eingebettete Bild der ersten vier Seiten (Lage aus pdftohtml -xml)
 * und schneidet genau diesen Bereich mit pdftoppm aus. Fotos werden über eine Hülle aus einem PDF mit einer Seite
 * verkleinert (im Image liegt nur poppler, kein Bildwerkzeug). Ergebnis immer JPEG, lange Seite höchstens 960 px.
 * Das Bild geht nur in _meta (dealpilot/hausbild), nie in den Text und nie in structuredContent.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const { execFile } = require('child_process');

const MAX_BILD = 350 * 1024;        /* data:-URI in _meta */
const DIREKT_MAX = 250 * 1024;      /* kleine JPG/PNG gehen ohne Umweg */
const ZIEL_PX = 960;
const FRIST_MS = 15000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATA = /^data:image\/(jpeg|png|webp);base64,/;

function _lauf(befehl, args, eingabe) {
  return new Promise((ok) => {
    const p = execFile(befehl, args, { encoding: 'buffer', maxBuffer: 12 * 1024 * 1024, timeout: FRIST_MS }, (e, aus) => ok(e ? null : aus));
    if (eingabe && p.stdin) { p.stdin.on('error', () => {}); p.stdin.end(eingabe); }
  });
}
const _deps = { lauf: _lauf };

/** Breite, Höhe und Farbkanäle eines JPEG aus dem SOF-Marker. */
function jpegMasse(b) {
  if (!b || b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) { i++; continue; }
    const m = b[i + 1];
    if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
    const len = b.readUInt16BE(i + 2);
    if ((m >= 0xc0 && m <= 0xc3) || (m >= 0xc5 && m <= 0xc7) || (m >= 0xc9 && m <= 0xcb) || (m >= 0xcd && m <= 0xcf)) {
      return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7), k: b[i + 9] };
    }
    i += 2 + len;
  }
  return null;
}

/** Ein PDF mit einer Seite, die genau das Bild trägt (Seitenmaß = Pixel). */
function pdfHuelle(strom, w, h, filter, farbraum) {
  const teile = []; const offs = [];
  let laenge = 0;
  const add = (x) => { const b = Buffer.isBuffer(x) ? x : Buffer.from(x, 'latin1'); teile.push(b); laenge += b.length; };
  add('%PDF-1.4\n');
  const obj = (n, kopf, s) => { offs[n] = laenge; add(n + ' 0 obj\n' + kopf); if (s) { add('stream\n'); add(s); add('\nendstream'); } add('\nendobj\n'); };
  const inhalt = Buffer.from('q ' + w + ' 0 0 ' + h + ' 0 0 cm /Im0 Do Q', 'latin1');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  obj(3, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + w + ' ' + h + '] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>');
  obj(4, '<< /Type /XObject /Subtype /Image /Width ' + w + ' /Height ' + h + ' /ColorSpace ' + farbraum + ' /BitsPerComponent 8 /Filter ' + filter + ' /Length ' + strom.length + ' >>\n', strom);
  obj(5, '<< /Length ' + inhalt.length + ' >>\n', inhalt);
  const xref = laenge;
  add('xref\n0 6\n0000000000 65535 f \n' + [1, 2, 3, 4, 5].map((n) => String(offs[n]).padStart(10, '0') + ' 00000 n \n').join(''));
  add('trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');
  return Buffer.concat(teile);
}

function _uri(jpeg) { return jpeg && jpeg.length > 0 && jpeg.length * 4 / 3 + 30 <= MAX_BILD ? 'data:image/jpeg;base64,' + jpeg.toString('base64') : null; }

/** Foto (JPG/PNG) → verkleinertes JPEG als data:-URI, sonst null. */
async function ausFoto(puffer, mime) {
  if (!Buffer.isBuffer(puffer) || !puffer.length) return null;
  if ((mime === 'image/jpeg' || mime === 'image/png') && puffer.length <= DIREKT_MAX) {
    const ok = mime === 'image/jpeg' ? !!jpegMasse(puffer) : puffer.slice(1, 4).toString('latin1') === 'PNG';
    if (ok) return 'data:' + mime + ';base64,' + puffer.toString('base64');
  }
  let pdf = null;
  if (mime === 'image/jpeg') {
    const m = jpegMasse(puffer);
    if (!m || !(m.w > 50 && m.h > 50) || (m.k !== 1 && m.k !== 3)) return null;
    pdf = pdfHuelle(puffer, m.w, m.h, '/DCTDecode', m.k === 1 ? '/DeviceGray' : '/DeviceRGB');
  } else if (mime === 'image/png') {
    let png;
    try { png = require('pngjs').PNG.sync.read(puffer); } catch (e) { return null; }
    if (!(png.width > 50 && png.height > 50) || png.width * png.height > 40e6) return null;
    const rgb = Buffer.alloc(png.width * png.height * 3);
    for (let i = 0, j = 0; i < png.data.length; i += 4, j += 3) { rgb[j] = png.data[i]; rgb[j + 1] = png.data[i + 1]; rgb[j + 2] = png.data[i + 2]; }
    pdf = pdfHuelle(zlib.deflateSync(rgb), png.width, png.height, '/FlateDecode', '/DeviceRGB');
  } else return null;
  const aus = await _deps.lauf('pdftoppm', ['-f', '1', '-l', '1', '-scale-to', String(ZIEL_PX), '-jpeg', '-jpegopt', 'quality=72', '-'], pdf);
  return _uri(aus);
}

/** pdftohtml -xml (zoom 1, also Punkte): größtes Bild der ersten Seiten als { seite, x, y, w, h }. */
function groesstesBild(xml) {
  let best = null;
  const seiten = String(xml || '').split(/<page /).slice(1);
  seiten.forEach((s) => {
    const nr = parseInt((s.match(/number="(\d+)"/) || [])[1], 10);
    const re = /<image\s+top="(-?[\d.]+)"\s+left="(-?[\d.]+)"\s+width="([\d.]+)"\s+height="([\d.]+)"/g;
    let m;
    while ((m = re.exec(s))) {
      const b = { seite: nr, y: Math.max(0, +m[1]), x: Math.max(0, +m[2]), w: +m[3], h: +m[4] };
      const verh = b.w / b.h;
      if (!(b.w >= 150 && b.h >= 100 && verh >= 0.5 && verh <= 3)) continue;
      if (!best || b.w * b.h > best.w * best.h) best = b;
    }
  });
  return best;
}

/** Exposé (PDF) → Ausschnitt des größten Fotos als data:-URI, sonst null. */
async function ausPdf(puffer) {
  if (!Buffer.isBuffer(puffer) || puffer.slice(0, 5).toString('latin1') !== '%PDF-') return null;
  let dir = null;
  try {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hausbild-'));
    const datei = path.join(dir, 'e.pdf');
    fs.writeFileSync(datei, puffer);
    await _deps.lauf('pdftohtml', ['-xml', '-f', '1', '-l', '4', '-zoom', '1', '-q', '-nodrm', datei, path.join(dir, 'x')]);
    let xml = '';
    try { xml = fs.readFileSync(path.join(dir, 'x.xml'), 'latin1'); } catch (e) { return null; }
    const b = groesstesBild(xml);
    if (!b) return null;
    const r = Math.max(30, Math.min(220, Math.round(72 * ZIEL_PX / Math.max(b.w, b.h))));
    const f = r / 72;
    const aus = await _deps.lauf('pdftoppm', ['-f', String(b.seite), '-l', String(b.seite), '-r', String(r),
      '-x', String(Math.round(b.x * f)), '-y', String(Math.round(b.y * f)), '-W', String(Math.round(b.w * f)), '-H', String(Math.round(b.h * f)),
      '-jpeg', '-jpegopt', 'quality=72', datei]);
    return _uri(aus);
  } catch (e) { return null; } finally { if (dir) { try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* tmp */ } } }
}

function _ablage() { return require('../dateiAblage'); }
function _query() { return require('../../db/pool').query; }

/** Kandidaten aus der Ablage: zuerst Fotos, dann Exposés (PDF). z: { id, mime, name, meta } */
function reihenfolge(zeilen) {
  const art = (z) => String((z.meta && z.meta.art) || z.ordner || z.name || '');
  const fotos = zeilen.filter((z) => /^image\/(jpeg|png)$/.test(z.mime || ''));
  const exposes = zeilen.filter((z) => z.mime === 'application/pdf' && /expos/i.test(art(z) + ' ' + (z.name || '')));
  return fotos.concat(exposes).slice(0, 4);
}

async function ausAblage(userId, zeilen) {
  for (const z of reihenfolge(zeilen || [])) {
    let h = null;
    try { h = await _ablage().holen(userId, z.id); } catch (e) { h = null; }
    if (!h || !h.puffer) continue;
    const bild = z.mime === 'application/pdf' ? await ausPdf(h.puffer) : await ausFoto(h.puffer, z.mime);
    if (bild) return { bild, herkunft: z.mime === 'application/pdf' ? 'Foto aus dem Exposé' : 'Foto aus den Unterlagen' };
  }
  return null;
}

/** Hausbild eines Objekts: Objektfoto, Vorschaubild, dann Fotos und Exposé in seiner Ablage. */
async function fuerObjekt(userId, objectId, d) {
  d = d || {};
  const p0 = Array.isArray(d.photos) ? d.photos[0] : null;
  const src = p0 && typeof p0 === 'object' ? (p0.src || p0.url || p0.data) : p0;
  try {
    const fotos = require('../objektFotos');
    if (typeof src === 'string' && fotos.istVerweis(src)) {
      const h = await _ablage().holen(userId, fotos.verweisId(src));
      const bild = h && h.puffer ? await ausFoto(h.puffer, h.zeile && h.zeile.mime) : null;
      if (bild) return { bild, herkunft: 'Objektfoto' };
    } else if (typeof src === 'string' && DATA.test(src)) {
      const mime = src.slice(5, src.indexOf(';'));
      const bild = await ausFoto(Buffer.from(src.slice(src.indexOf(',') + 1), 'base64'), mime);
      if (bild) return { bild, herkunft: 'Objektfoto' };
    }
  } catch (e) { /* weiter mit dem Vorschaubild */ }
  if (typeof d._thumb === 'string' && DATA.test(d._thumb) && d._thumb.length <= MAX_BILD) return { bild: d._thumb, herkunft: 'Objektfoto' };
  try { return await ausAblage(userId, await _ablage().liste(userId, objectId)); } catch (e) { return null; }
}

/** Hausbild aus den Dateien eines Einlese-Vorgangs (unterlagen_hochladen), nur des eigenen Nutzers. */
async function fuerVorgang(userId, vorgangId) {
  if (!UUID.test(String(vorgangId || ''))) return null;
  try {
    const r = await _query()('SELECT ergebnis FROM mcp_einlesen WHERE id = $1 AND user_id = $2', [vorgangId, userId]);
    const dateien = (r.rows[0] && r.rows[0].ergebnis && r.rows[0].ergebnis.dateien) || [];
    const zeilen = dateien.filter((x) => UUID.test(String(x.datei_id || ''))).map((x) => ({ id: x.datei_id, mime: x.mime, name: x.name, meta: { art: x.art } }));
    return await ausAblage(userId, zeilen);
  } catch (e) { return null; }
}

module.exports = { fuerObjekt, fuerVorgang, ausFoto, ausPdf, groesstesBild, jpegMasse, pdfHuelle, reihenfolge, _deps, MAX_BILD };
