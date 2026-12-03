#!/usr/bin/env node
/* tools/pdf-dienst-pruefen.mjs · v5940 — PDFs des PDF-Dienstes (Claude-Connector, Telegram-Bot, App-Rückfall)

   Marcel 03.12.2026 zum Investment Case über den Claude-Connector: „da passt mal gar nichts von der Formatierung“.
   Gemessen: der Dienst druckte die einheitlichen Dokumente im Fenster der App (Viewport 1440 px). Chrome verkleinerte
   die Seite auf 67 % (Skalierung 2,098 statt 3,125 im PDF), das Inhaltsverzeichnis blieb ohne Seitenzahlen, weil nur
   der Weg 'html' (Knopf in der App) die Seiten zählt.

   Geprüft je PDF:
     · Massstab 1:1 — die erste Seiten-Transformation im Inhaltsstrom muss 3,125 sein (0,75 pt/px ÷ 0,24); ein
       verkleinerter Druck hat weniger (gemessen 2,098 beim kaputten PDF)
     · Inhaltsverzeichnis: trägt das Dokument „Inhalt“, steht neben jedem Abschnitt „S. n“ (pdftotext)
     · Absender: --absender="Text" muss im PDF stehen (pdftotext)
     · Seitenzahl wird gemeldet

   Aufruf:
     node tools/pdf-dienst-pruefen.mjs --live --konto=<E-Mail auf Staging> --objekt=<Suchtext> [--nur=investment,bank]
          [--absender="Junker Solution"] [--ziel=Dateien/Fehler/mcp-pdf-2026-12-03]
       erzeugt je Art aus mcpWerkzeuge.PDF_ARTEN ein PDF über telegramPdfService.erzeugen IM Backend-Container
       auf STAGING (tools/pdf-dienst-pruefen.live.cjs per stdin), legt es im Ziel ab und prüft es
     node tools/pdf-dienst-pruefen.mjs <datei.pdf> [...] [--absender=…]   prüft vorhandene PDFs (Gegenprobe)
   RC=0 sauber. */
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { spawnSync } from 'child_process';
import { fileURLToPath } from 'url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (n) => { const a = process.argv.find((x) => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : null; };
let rot = 0;
const ok = (b, t) => { if (!b) rot++; console.log((b ? 'OK  ' : 'ROT ') + t); };

function massstab(buf) {
  const s = buf.toString('latin1');
  const re = /stream\r?\n/g; let m;
  while ((m = re.exec(s))) {
    const st = m.index + m[0].length, en = s.indexOf('endstream', st);
    if (en < 0) break;
    const kopf = s.slice(Math.max(0, m.index - 300), m.index).split('obj').pop();
    if (!/FlateDecode/.test(kopf)) continue;
    let t; try { t = zlib.inflateSync(buf.subarray(st, en)).toString('latin1'); } catch (e) { continue; }
    if (!/(Tj|TJ)/.test(t)) continue;
    const cm = t.match(/([-\d.]+) 0 0 ([-\d.]+) [-\d.]+ [-\d.]+ cm/g) || [];
    const basis = cm[0] && Number(cm[0].split(' ')[0]);
    const zweite = cm.slice(1).map((x) => Number(x.split(' ')[0])).find((a) => a > 0.5 && a < 20);
    if (basis && zweite) return (zweite * basis) / 0.75;
  }
  return null;
}
function seiten(buf) { return (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length; }
let PDFTEXT = null;
function text(datei) {
  if (PDFTEXT === false) return null;
  const r = spawnSync('pdftotext', ['-layout', '-enc', 'UTF-8', datei, '-'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.error) { PDFTEXT = false; console.log('INFO pdftotext fehlt: Inhaltsverzeichnis und Absender ungeprüft'); return null; }
  PDFTEXT = true; return r.stdout || '';
}

function pruefe(datei, name) {
  const buf = fs.readFileSync(datei);
  const n = seiten(buf), f = massstab(buf);
  console.log('— ' + name + ': ' + n + ' Seiten, ' + Math.round(buf.length / 1024) + ' KB');
  ok(f != null && Math.abs(f - 1) < 0.01, name + ': Massstab 1:1 (gemessen ' + (f == null ? 'nichts' : f.toFixed(3)) + ')');
  const t = text(datei);
  if (t == null) return;
  const seiten1 = t.split('\f');
  const inhalt = seiten1.findIndex((s) => /^\s*Inhalt\s*$/m.test(s));
  if (inhalt >= 0) {
    /* pdftotext setzt die rechte Spalte nicht zeilengenau: gezählt werden Abschnitte und „S. n“ auf der Seite */
    const s = seiten1[inhalt].replace(/\r/g, '');
    const zeilen = s.split('\n').filter((z) => /^\s{0,3}(\d{1,2}|Q)\s{2,}\S/.test(z)).length;
    const mit = (s.match(/S\.\s*\d+/g) || []).length;
    ok(zeilen > 0 && mit >= zeilen, name + ': Inhaltsverzeichnis mit Seitenzahlen (' + mit + ' für ' + zeilen + ' Abschnitte)');
  } else console.log('INFO ' + name + ': kein Inhaltsverzeichnis');
  const abs = arg('absender');
  if (abs) ok(t.indexOf(abs) >= 0, name + ': Absender „' + abs + '“ im PDF');
}

const dateien = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (process.argv.includes('--live')) {
  const server = 'root@116.203.214.11';
  const konto = arg('konto'), objekt = arg('objekt') || '';
  if (!konto) { console.log('ROT --konto=<E-Mail> fehlt'); process.exit(1); }
  const ziel = path.resolve(WURZEL, arg('ziel') || 'Dateien/Fehler/mcp-pdf-2026-12-03');
  fs.mkdirSync(ziel, { recursive: true });
  const code = fs.readFileSync(path.join(WURZEL, 'tools', 'pdf-dienst-pruefen.live.cjs'), 'utf8');
  const q = (x) => "'" + String(x).replace(/'/g, "'\\''") + "'";
  const r = spawnSync('ssh', [server, 'docker exec -i -w /app dealpilot-backend node - ' + q(konto) + ' ' + q(objekt) + (arg('nur') ? ' ' + q(arg('nur')) : '')],
    { input: code, encoding: 'utf8', timeout: 1500000, maxBuffer: 512 * 1024 * 1024 });
  const zeilen = String(r.stdout || '').split('\n');
  if (!zeilen.some((z) => z === 'ENDE')) { console.log('ROT Lauf ohne ENDE: ' + String(r.stderr || r.error || '').slice(0, 300)); process.exit(1); }
  for (const z of zeilen) {
    if (z.startsWith('INFO ') || z.startsWith('ROT ')) { console.log(z); if (z.startsWith('ROT ')) rot++; }
    if (z.startsWith('FEHLER ')) { const j = JSON.parse(z.slice(7)); ok(false, j.art + ': kein PDF (' + (j.code || '') + ' ' + j.text + ')'); }
    if (z.startsWith('PDF ')) {
      const j = JSON.parse(z.slice(4));
      const d = path.join(ziel, j.art + '.pdf');
      fs.writeFileSync(d, Buffer.from(j.b64, 'base64'));
      console.log('INFO ' + j.art + ' in ' + Math.round(j.ms / 1000) + ' s -> ' + path.relative(WURZEL, d));
      pruefe(d, j.art);
    }
  }
} else if (dateien.length) {
  for (const d of dateien) pruefe(d, path.basename(d));
} else { console.log('Aufruf: --live --konto=… --objekt=… oder PDF-Dateien'); process.exit(1); }
console.log(rot ? 'ROT ' + rot : 'Alles grün');
process.exit(rot ? 1 : 0);
