// schnitt.mjs (09.12.2026) · Akquise-Gesamtvideo schneiden: Kapitel aus Rohclip-Abschnitten, Milchglas über private Angaben,
// Klonstimme je Kapitel, eingebrannte Untertitel, Kapitelmarken. Formate: 16x9 (1920x1080), 9x16 (1080x1920), 4x5 (1080x1350).
//   node schnitt.mjs <plan.json> <format> <ausgabe.mp4>
// Plan: { kapitel: [ { id, titel, ton: "ton/k01.mp3", segmente: [ { datei, von, bis, tempo } ] } ] }
// Milchglas: aus ocr/<clip>.json jede Zeile, die ein Privatmuster trägt, als Kasten (Zeit ±1,2 s, Rand 10 px), Weichzeichnen + Weiß 90 %.
import fs from 'fs'; import path from 'path'; import { execFileSync } from 'child_process';
const HIER = 'E:/DealPilot/repo/Dateien/Videos/akquise-gesamt-2026-12-09';
const Q = 'E:/DealPilot/repo/Dateien/Social-Media/2026-12-06-runde3b/quelle';
const { anschriften } = await import('file:///' + Q + '/adressen-muster.mjs');
const [planPfad, FORMAT, AUS] = process.argv.slice(2);
const plan = JSON.parse(fs.readFileSync(path.resolve(HIER, planPfad), 'utf8'));
const sp = JSON.parse(fs.readFileSync(HIER + '/sprechtext.json', 'utf8'));
const TMP = HIER + '/tmp/schnitt-' + path.basename(planPfad, '.json') + '-' + FORMAT; fs.mkdirSync(TMP, { recursive: true });
const FONT = 'C\\:/Windows/Fonts/arialbd.ttf';
import os from 'os';
// Speicher schonen (Koordinator 09.12.): vor jedem Lauf frei >= 4 GB, sonst 2 min warten; x264 mit 2 Threads
const warteSpeicher = () => { for (let i = 0; i < 30 && os.freemem() < 4 * 2 ** 30; i++) { console.log(`frei ${(os.freemem() / 2 ** 30).toFixed(1)} GB, warte 2 min`); execFileSync('powershell', ['-NoProfile', '-Command', 'Start-Sleep 120']); } };
const ff = (args) => { warteSpeicher(); execFileSync('ffmpeg', ['-v', 'error', '-y', '-threads', '2', '-filter_threads', '1', '-filter_complex_threads', '1', ...args], { stdio: 'inherit' }); };
// Fertige Teile bleiben liegen: erneuter Lauf überspringt sie (Datei erst nach Erfolg umbenannt)
const ffZiel = (args, ziel) => { if (fs.existsSync(ziel)) { console.log('vorhanden', path.basename(ziel)); return; } const t = ziel.replace(/\.mp4$/, '.teil.mp4'); ff([...args, t]); fs.renameSync(t, ziel); };
const dauer = (d) => parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', d]).toString());

// ---- private Muster (Zeile) ----
const PRIVAT = [/m[a@]?\s?j\s?u\s?n\s?k\s?e\s?r/i, /\bg\s?m\s?x\b|gmx\.|@gmx|grnx/i, /junker-immobilien|info@junker/i, /hermannstr/i, /32609/, /h[üu]llhorst/i,
  /schlegelstr/i, /\bMarcel\b/, /\bJunker\b/, /amazon|tesafilm|bitpanda|wie war dein jahr|bestellungen|your-account|order-history|invest you|high-risk|mein konto|erneut kauf/i,
  /lembruch/i, /@(?!dealpilot)[a-z0-9.-]+\.[a-z]{2,}/i];
const ocrCache = {};
function kaesten(datei) {
  if (ocrCache[datei]) return ocrCache[datei];
  const p = HIER + '/ocr/' + datei.replace('.mp4', '.json'); const k = [];
  if (fs.existsSync(p)) for (const l of JSON.parse(fs.readFileSync(p, 'utf8'))) {
    const w = l.words; let treffer = PRIVAT.some((re) => re.test(l.text)) || anschriften(w.map((q) => ({ t: q.t }))).length > 0;
    if (!treffer) continue;
    const x0 = Math.min(...w.map((q) => q.x)) - 10, y0 = Math.min(...w.map((q) => q.y)) - 8;
    const x1 = Math.max(...w.map((q) => q.x + q.w)) + 10, y1 = Math.max(...w.map((q) => q.y + q.h)) + 8;
    k.push({ von: l.s - 1.2, bis: l.s + 1.2, x: Math.max(0, x0), y: Math.max(0, y0), w: x1 - Math.max(0, x0), h: y1 - Math.max(0, y0) });
  }
  const hand = fs.existsSync(HIER + '/hand-kaesten.json') ? (JSON.parse(fs.readFileSync(HIER + '/hand-kaesten.json', 'utf8'))[datei] || []) : [];
  return (ocrCache[datei] = k.concat(hand));
}

// ---- Bildausschnitt je Format ----
// Inhalt im Rohbild (ohne Tableiste, Hinweisleiste, Taskleiste): y 140..1029
const BILD = {
  '16x9': { w: 1920, h: 1080, vf: 'crop=1580:889:170:140,scale=1920:1080:flags=lanczos' },
  '9x16': { w: 1080, h: 1920, vf: 'crop=760:889:580:140,scale=1080:1263:flags=lanczos,pad=1080:1920:0:300:color=0x050505' },
  '4x5': { w: 1080, h: 1350, vf: 'crop=760:889:580:140,scale=1080:1263:flags=lanczos,pad=1080:1350:0:0:color=0x050505' },
}[FORMAT];
// Hochformat und Kennzahl-Kapitel: Bildfläche (Inhalt) und Kennzahlfeld getrennt (Runde 2, 09.12.: gezielt zoomen, gestapelt)
const FL = (kz) => FORMAT === '16x9' ? (kz ? { cx: 0, cy: 0, cw: 1400, ch: 1080 } : null)
  : FORMAT === '9x16' ? (kz ? { cx: 0, cy: 230, cw: 1080, ch: 950 } : { cx: 0, cy: 230, cw: 1080, ch: 1270 })
  : (kz ? { cx: 0, cy: 0, cw: 1080, ch: 720 } : { cx: 0, cy: 0, cw: 1080, ch: 1130 });
// fokus [x, y, w] im Rohbild (Inhalt y 140..1029); Höhe aus dem Seitenverhältnis der Bildfläche, in den Inhalt geklemmt
function fokusVf(f, fl) {
  let [x, y, w] = f; let h = Math.round(w * fl.ch / fl.cw);
  if (h > 889) { h = 889; w = Math.round(h * fl.cw / fl.ch); }
  y = Math.max(140, Math.min(y, 1029 - h)); x = Math.max(0, Math.min(x, 1920 - w));
  w -= w % 2; h -= h % 2;
  return `crop=${w}:${h}:${x}:${y},scale=${fl.cw}:${fl.ch}:flags=lanczos,pad=${BILD.w}:${BILD.h}:${fl.cx}:${fl.cy}:color=0x050505`;
}
const esc = (p) => p.replace(/:/g, '\\:');
const MF = (n) => `'${esc(HIER + '/marke/' + n)}'`;
let txtN = 0; const txt = (t) => { const p = `${TMP}/txt-${txtN++}.txt`; fs.writeFileSync(p, t, 'utf8'); return `'${esc(p)}'`; };
// Kennzahlfeld: Kopfzeile + Kacheln, jede erscheint, wenn der Sprecher ihr Stichwort sagt
function kennzahlFilter(kz, tonText, tonD) {
  const P = FORMAT === '16x9' ? { x: 1420, y: 150, sp: 2, w: 225, h: 150, g: 20, lab: 20, val: 46, sub: 20, kopf: 24 }
    : FORMAT === '9x16' ? { x: 15, y: 1195, sp: 3, w: 340, h: 128, g: 15, lab: 20, val: 50, sub: 20, kopf: 24 }
    : { x: 15, y: 733, sp: 3, w: 340, h: 125, g: 15, lab: 19, val: 48, sub: 19, kopf: 22 };
  const f = []; const breite = P.sp * P.w + (P.sp - 1) * P.g;
  f.push(`drawbox=x=${P.x}:y=${P.y}:w=${breite}:h=3:color=0xC9A84C:t=fill`);
  f.push(`drawtext=fontfile=${MF('JetBrainsMono-Medium.ttf')}:expansion=none:textfile=${txt(kz.kopf)}:fontsize=${P.kopf}:fontcolor=0xE8CC7A:x=${P.x}:y=${P.y + 10}`);
  let tPrev = 0.5; const len = tonText.length;
  kz.werte.forEach((k, i) => {
    const idx = k.wort ? tonText.indexOf(k.wort) : -1;
    const t = idx >= 0 ? 0.5 + tonD * idx / len : tPrev; tPrev = t;
    const x = P.x + (i % P.sp) * (P.w + P.g), y = P.y + 48 + Math.floor(i / P.sp) * (P.h + P.g);
    const en = `enable='gte(t,${t.toFixed(2)})'`;
    f.push(`drawbox=x=${x}:y=${y}:w=${P.w}:h=${P.h}:color=0x16130E:t=fill:${en}`);
    f.push(`drawbox=x=${x}:y=${y}:w=${P.w}:h=${P.h}:color=0xC9A84C@0.55:t=2:${en}`);
    f.push(`drawtext=fontfile=${MF('JetBrainsMono-Medium.ttf')}:expansion=none:textfile=${txt(k.label)}:fontsize=${P.lab}:fontcolor=0xBDB6A6:x=${x + 16}:y=${y + 14}:${en}`);
    f.push(`drawtext=fontfile=${MF('SpaceGrotesk-Bold.ttf')}:expansion=none:textfile=${txt(k.wert)}:fontsize=${P.val}:fontcolor=${k.farbe || '0xFDFCFA'}:x=${x + 16}:y=${y + 14 + P.lab + 12}:${en}`);
    if (k.sub) f.push(`drawtext=fontfile=${MF('Inter-Medium.ttf')}:expansion=none:textfile=${txt(k.sub)}:fontsize=${P.sub}:fontcolor=${k.subfarbe || '0xBDB6A6'}:x=${x + 16}:y=${y + P.h - P.sub - 14}:${en}`);
  });
  return f.join(',');
}

// ---- Segmente rendern ----
const kapitelDateien = []; const marken = []; const unterTitel = []; let t0 = 0;
// Vorspann/Abspann aus marke.mjs, auf die Kapitelparameter gebracht (h264 30 fps, aac 48 kHz mono)
const markeClip = (art) => { const z = `${TMP}/${art}.mp4`; ffZiel(['-i', `${HIER}/marke/${art}-${FORMAT}.mp4`, '-r', '30', '-c:v', 'libx264', '-crf', '18', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-ac', '1', '-ar', '48000'], z); return z; };
if (plan.vorspann) { const v = markeClip(plan.vorspann); kapitelDateien.push(v); t0 = dauer(v); }
const vorspannD = t0; if (vorspannD) marken.push({ titel: 'Einstieg', von: 0, bis: vorspannD });
for (const [ki, kap] of plan.kapitel.entries()) {
  const tonD = dauer(HIER + '/' + kap.ton);
  const tonText = sp.kapitel.find((k) => k.id === path.basename(kap.ton, '.mp3')).text;
  const teile = [];
  for (const [si, s] of kap.segmente.entries()) {
    const roh = HIER + '/roh/' + s.datei; const tempo = s.tempo || 1;
    const boxen = kaesten(s.datei).filter((b) => b.bis > s.von && b.von < s.bis);
    const mask = boxen.map((b) => `drawbox=x=${b.x}:y=${b.y}:w=${b.w}:h=${b.h}:color=white:t=fill:enable='between(t,${(b.von - s.von).toFixed(2)},${(b.bis - s.von).toFixed(2)})'`).join(',');
    const glas = boxen.length ? `format=gbrp,split=3[a][b][m];[b]gblur=sigma=14:steps=3,drawbox=x=0:y=0:w=iw:h=ih:color=white@0.9:t=fill[g];[m]drawbox=x=0:y=0:w=iw:h=ih:color=black:t=fill,${mask},gblur=sigma=2.5[mk];[a][g][mk]maskedmerge,` : '';
    const ziel = `${TMP}/${kap.id}-${si}.mp4`;
    const fs1 = `${TMP}/${kap.id}-${si}.txt`;
    const fl = FL(!!kap.kennzahlen);
    const vf = s.fokus && fl ? fokusVf(s.fokus, fl) : (!s.ausschnitt && fl && FORMAT !== '16x9') ? fokusVf([590, 1029, 750], fl) : (!s.ausschnitt && fl) ? fokusVf([170, 140, 1580], fl) : s.ausschnitt ? `crop=${s.ausschnitt[2]}:${s.ausschnitt[3]}:${s.ausschnitt[0]}:${s.ausschnitt[1]},scale=${BILD.w}:${BILD.h}:force_original_aspect_ratio=decrease:flags=lanczos,pad=${BILD.w}:${BILD.h}:(ow-iw)/2:(oh-ih)/2:color=0xFDFCFA` : BILD.vf;
    fs.writeFileSync(fs1, `[0:v]${glas}setpts=(PTS-STARTPTS)/${tempo},${vf},fps=30,format=yuv420p[v]`);
    ffZiel(['-ss', String(s.von), '-to', String(s.bis), '-i', roh, '-/filter_complex', fs1, '-map', '[v]', '-an', '-c:v', 'libx264', '-crf', '18', '-preset', 'veryfast'], ziel);
    teile.push(ziel);
  }
  // Kapitel zusammenfügen; ist der Ton länger, letztes Bild halten
  const liste = `${TMP}/${kap.id}.list`; fs.writeFileSync(liste, teile.map((t) => `file '${t}'`).join('\n'));
  const roh = `${TMP}/${kap.id}-bild.mp4`; ffZiel(['-f', 'concat', '-safe', '0', '-i', liste, '-c', 'copy'], roh);
  const bildD = dauer(roh); const D = Math.max(kap.max ? Math.min(bildD, kap.max) : bildD, tonD + (plan.nachlauf ?? 1.0));
  const titel = (plan.nummern === false ? kap.titel : `${ki + 1} · ${kap.titel}`).replace(/:/g, '\\:');
  const ty = FORMAT === '16x9' ? '62' : FORMAT === '9x16' ? '140' : 'h-74';
  const fsz = FORMAT === '16x9' ? 40 : 38;
  const vf = `tpad=stop_mode=clone:stop_duration=${Math.max(0.1, D - bildD + 0.1).toFixed(2)},trim=0:${D.toFixed(2)}` + (!kap.titel ? '' : ',' +
    `drawbox=x=0:y=${FORMAT === '9x16' ? 110 : (FORMAT === '16x9' ? '36' : 'ih-104')}:w=iw:h=${FORMAT === '9x16' ? 100 : 90}:color=0x050505@0.82:t=fill:enable='lt(t,4)',` +
    `drawtext=fontfile='${FONT}':text='${titel}':fontcolor=0xE8CC7A:fontsize=${fsz}:x=(w-text_w)/2:y=${ty}:enable='lt(t,4)'`) +
    (kap.kennzahlen ? ',' + kennzahlFilter(kap.kennzahlen, tonText, tonD) : '');
  const kapD = `${TMP}/${kap.id}.mp4`;
  const vff = `${TMP}/${kap.id}-vf.txt`; fs.writeFileSync(vff, `[0:v]${vf}[v];[1:a]adelay=500|500,apad,atrim=0:${D.toFixed(2)},aresample=48000[a]`);
  ffZiel(['-i', roh, '-i', HIER + '/' + kap.ton, '-/filter_complex', vff,
    '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-crf', '18', '-preset', 'veryfast', '-c:a', 'aac', '-b:a', '192k'], kapD);
  kapitelDateien.push(kapD);
  marken.push({ titel: plan.nummern === false ? (kap.titel || ' ') : `${ki + 1} · ${kap.titel}`, von: t0, bis: t0 + D });
  // Untertitel: Sätze anteilig nach Zeichen über die Tondauer
  const text = tonText.replace(/Deal-Pilot/g, 'DealPilot').replace(/www Punkt Dealpilot Punkt immo/g, 'www.dealpilot.immo');
  const saetze = text.match(/.+?[.!?:](?=\s|$)/g).map((x) => x.trim());
  const summe = saetze.reduce((a, x) => a + x.length, 0); let tt = t0 + 0.5;
  for (const x of saetze) { const d = (x.length / summe) * tonD; unterTitel.push({ von: tt, bis: tt + d, text: x }); tt += d; }
  t0 += D;
}

if (plan.abspann) { const a = markeClip(plan.abspann); kapitelDateien.push(a); marken[marken.length - 1].bis += dauer(a); }
// ---- Untertitel als ASS ----
const zeit = (s) => { const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = (s % 60).toFixed(2).padStart(5, '0'); return `${h}:${String(m).padStart(2, '0')}:${x}`; };
const umbruch = (t, n) => { const w = t.split(' '); const z = []; let c = ''; for (const x of w) { if ((c + ' ' + x).trim().length > n) { z.push(c.trim()); c = x; } else c += ' ' + x; } z.push(c.trim()); return z.join('\\N'); };
const ss = FORMAT === '16x9' ? { fs: 46, mv: 60, n: 60 } : FORMAT === '9x16' ? { fs: 54, mv: 200, n: 30 } : { fs: 44, mv: 110, n: 36 };
const ass = `[Script Info]\nScriptType: v4.00+\nPlayResX: ${BILD.w}\nPlayResY: ${BILD.h}\n\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\n` +
  `Style: U,Arial,${ss.fs},&H00FFFFFF,&H00FFFFFF,&H00050505,&HB0050505,1,0,0,0,100,100,0,0,3,10,0,2,60,60,${ss.mv},1\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n` +
  unterTitel.map((u) => `Dialogue: 0,${zeit(u.von)},${zeit(u.bis)},U,,0,0,0,,${umbruch(u.text, ss.n)}`).join('\n') + '\n';
fs.writeFileSync(`${TMP}/u.ass`, ass);
fs.writeFileSync(AUS.replace(/\.mp4$/, '.srt'), unterTitel.map((u, i) => `${i + 1}\n${zeit(u.von).replace('.', ',')}0 --> ${zeit(u.bis).replace('.', ',')}0\n${u.text}\n`).join('\n').replace(/^0:/gm, '00:').replace(/--> 0:/g, '--> 00:'));

// ---- Gesamt: zusammenfügen, Untertitel einbrennen, Lautheit, Kapitelmarken ----
const liste = `${TMP}/alle.list`; fs.writeFileSync(liste, kapitelDateien.map((t) => `file '${t}'`).join('\n'));
const zus = `${TMP}/alle.mp4`; ff(['-f', 'concat', '-safe', '0', '-i', liste, '-c', 'copy', zus]);
const meta = `${TMP}/meta.txt`;
fs.writeFileSync(meta, ';FFMETADATA1\ntitle=DealPilot · Akquise mit Claude\n' + marken.map((m) => `[CHAPTER]\nTIMEBASE=1/1000\nSTART=${Math.round(m.von * 1000)}\nEND=${Math.round(m.bis * 1000)}\ntitle=${m.titel}\n`).join(''));
const assPfad = `${TMP}/u.ass`.replace(/:/g, '\\:');
ff(['-i', zus, '-i', meta, '-map_metadata', '1', '-map_chapters', '1', '-vf', `ass='${assPfad}'`, '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-c:v', 'libx264', '-crf', '20', '-preset', 'medium', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', AUS]);
fs.writeFileSync(AUS.replace(/\.mp4$/, '.kapitel.json'), JSON.stringify(marken.map((m) => ({ titel: m.titel, start: +m.von.toFixed(1) })), null, 1));
console.log(AUS, dauer(AUS).toFixed(1), 's,', marken.length, 'Kapitel');
