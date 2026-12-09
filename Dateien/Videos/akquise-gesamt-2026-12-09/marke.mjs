// Vorspann, Abspann und Reel-Karten für das Akquise-Video, nach dem Muster der Videothek-Module
// (gemessen an dealpilot-modul-36 v1206: Vorspann ~6 s dunkel, Kicker „SO FUNKTIONIERT DEALPILOT“, Wortmarke,
// Pille mit Videonamen, Titel, Unterzeile, Sprecher liest Titel; Abspann ~6 s, Rahmenlogo, „Erst prüfen, dann boarden.“,
// Fußzeile mit dealpilot.immo) und der Reels vom 08.12. (helle Karte, Logo oben, Endkarte mit www-Pille).
//   node marke.mjs            erzeugt marke/<art>-<format>.mp4 für alle Arten und Formate
import fs from 'fs'; import path from 'path'; import { execFileSync } from 'child_process';
const HIER = path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Z]:)/, '$1');
const ff = (args) => execFileSync('ffmpeg', ['-v', 'error', '-y', '-threads', '2', ...args], { stdio: 'inherit', cwd: HIER });
const dauer = (d) => parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', d], { cwd: HIER }).toString());
const MASS = { '16x9': [1920, 1080], '9x16': [1080, 1920], '4x5': [1080, 1350] };
const FB = 'marke/SpaceGrotesk-Bold.ttf', FI = 'marke/Inter-Medium.ttf', FM = 'marke/JetBrainsMono-Medium.ttf';
const LOGO_W = 'design-wortmarke.png', LOGO_R = 'design-rahmen.png';
fs.copyFileSync(HIER + '/../../../design/logo/neu/dealpilot-wortmarke-1600.png', HIER + '/marke/' + LOGO_W);
fs.copyFileSync(HIER + '/../../../design/logo/neu/dealpilot-logo-rahmen-1024.png', HIER + '/marke/' + LOGO_R);
let tn = 0;
const txt = (t) => { const p = `marke/t${tn++}.txt`; fs.writeFileSync(HIER + '/' + p, t, 'utf8'); return p; };
// Einblenden ab a über 0,5 s
const ein = (a) => `alpha='if(lt(t,${a}),0,min(1,(t-${a})/0.5))'`;
const zeile = (t, font, size, farbe, y, a, x = '(w-text_w)/2') => `drawtext=fontfile=${font}:textfile=${txt(t)}:fontsize=${size}:fontcolor=${farbe}:x=${x}:y=${y}:${ein(a)}`;

function dunkel(art, format) {
  const [W, H] = MASS[format]; const s = format === '16x9' ? 1 : 1.35; const k = (v) => Math.round(v * s);
  const D = 6.5; const ton = art === 'vorspann' ? 'ton/vorspann.mp3' : 'ton/abspann.mp3'; const tonAb = art === 'vorspann' ? 1.0 : 1.4;
  const ref = format === '16x9' ? H : (format === '9x16' ? H * 0.62 : H * 0.8); const oben = format === '16x9' ? 0 : (H - ref) / 2;
  const Y = (anteil) => Math.round(oben + ref * anteil);
  const f = [];
  // dunkler Grund mit Vignette und feiner Goldlinie
  f.push(`[0]vignette=angle=0.9,format=yuv420p[g0]`);
  let letzte = 'g0';
  const stufe = (filter) => { const n = `g${f.length}`; f.push(`[${letzte}]${filter}[${n}]`); letzte = n; };
  if (art === 'vorspann') {
    stufe(`drawbox=x=${Math.round(W * 0.03)}:y=${Y(0.155)}:w=${Math.round(W * 0.94)}:h=1:color=0xC9A84C@0.45:t=fill:enable='gte(t,0.3)'`);
    stufe(zeile('SO FUNKTIONIERT DEALPILOT', FM, k(19), '0xC9A84C', Y(0.12), 0.3));
    // Wortmarke
    f.push(`[1]scale=${k(560)}:-1,format=rgba,fade=t=in:st=0.5:d=0.6:alpha=1[wm]`);
    f.push(`[${letzte}][wm]overlay=(W-w)/2:${Y(0.22)}[g${f.length}]`); letzte = `g${f.length - 1}`;
    // Pille „Akquise“ mit Kicker VIDEO
    const pw = k(250), ph = k(66), px = Math.round((W - pw) / 2) + k(20), py = Y(0.44);
    stufe(`drawbox=x=${px}:y=${py}:w=${pw}:h=${ph}:color=0xC9A84C:t=fill:enable='gte(t,1.3)'`);
    stufe(zeile('Akquise', FB, k(44), '0x050505', py + Math.round((ph - k(44)) / 2) - k(3), 1.3, `${px}+(${pw}-text_w)/2`));
    stufe(zeile('VIDEO', FM, k(15), '0xC9A84C', py + Math.round(ph / 2 - k(8)), 1.3, `${px - k(74)}`));
    stufe(zeile('Akquise mit Claude', FB, k(54), '0xFDFCFA', Y(0.585), 1.8));
    stufe(zeile('Von der Anzeige bis zum Bestand. Alles im Chat.', FI, k(24), '0xBDB6A6', Y(0.67), 2.3));
  } else {
    f.push(`[2]scale=${k(560)}:-1,format=rgba,fade=t=in:st=0.4:d=0.7:alpha=1[rl]`);
    f.push(`[${letzte}][rl]overlay=(W-w)/2:${Y(format === '16x9' ? 0.36 : 0.28)}[g${f.length}]`); letzte = `g${f.length - 1}`;
    stufe(zeile('Erst prüfen,', FB, k(46), '0xFDFCFA', Y(0.56), 1.1));
    stufe(zeile('dann boarden.', FB, k(46), '0xE8CC7A', Y(0.62), 1.4));
    stufe(zeile('SO FUNKTIONIERT DEALPILOT · VIDEO AKQUISE MIT CLAUDE', FM, k(15), '0x8A8170', format === '16x9' ? H - k(80) : Y(0.92), 1.8));
    stufe(zeile('dealpilot.immo', FM, k(17), '0xC9A84C', format === '16x9' ? H - k(52) : Y(0.92) + k(30), 1.8));
  }
  stufe(`fade=t=out:st=${D - 0.4}:d=0.4`);
  const aus = `marke/${art}-${format}.mp4`;
  ff(['-f', 'lavfi', '-i', `color=0x1a1712:s=${W}x${H}:r=30:d=${D}`, '-loop', '1', '-i', 'marke/' + LOGO_W, '-loop', '1', '-i', 'marke/' + LOGO_R, '-i', ton,
    '-filter_complex', f.join(';') + `;[3:a]adelay=${tonAb * 1000}|${tonAb * 1000},apad,atrim=0:${D},aresample=48000[a]`,
    '-map', `[${letzte}]`, '-map', '[a]', '-t', String(D), '-c:v', 'libx264', '-crf', '18', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-ac', '1', aus]);
  return aus;
}

function hell(art, format) {
  const [W, H] = MASS[format]; const k = (v) => Math.round(v * W / 1080);
  const ton = art === 'reel-vorspann' ? 'ton/i1.mp3' : 'ton/i4.mp3'; const D = +(dauer(HIER + '/' + ton) + (art === 'reel-vorspann' ? 0.8 : 1.4)).toFixed(2);
  const f = []; let letzte = 'g0';
  // Creme mit Goldschimmer oben rechts (wie die Reels vom 08.12.)
  f.push(`[0]format=rgba[c0]`);
  f.push(`color=0xE8CC7A:s=${Math.round(W * 0.7)}x${Math.round(W * 0.7)}:r=30:d=${D},format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='max(0,255*(1-hypot(X-W/2,Y-H/2)/(W/2)))*0.55',gblur=sigma=40[glow]`);
  f.push(`[c0][glow]overlay=${Math.round(W * 0.5)}:-${Math.round(W * 0.25)},format=yuv420p[g0]`);
  const stufe = (filter) => { const n = `g${f.length}`; f.push(`[${letzte}]${filter}[${n}]`); letzte = n; };
  const yLogo = format === '9x16' ? k(420) : k(120);
  f.push(`[1]scale=${k(420)}:-1,format=rgba,fade=t=in:st=0.1:d=0.4:alpha=1[rl]`);
  f.push(`[${letzte}][rl]overlay=(W-w)/2:${yLogo}[g${f.length}]`); letzte = `g${f.length - 1}`;
  if (art === 'reel-vorspann') {
    const y0 = format === '9x16' ? k(780) : k(430);
    stufe(zeile('Zehn Anzeigen offen', FB, k(74), '0x050505', y0, 0.3));
    stufe(zeile('und keine Zeit,', FB, k(74), '0x050505', y0 + k(92), 0.6));
    stufe(zeile('alle durchzurechnen?', FB, k(74), '0x050505', y0 + k(184), 0.9));
    stufe(`drawbox=x=${k(170)}:y=${y0 + k(270)}:w=${k(740)}:h=${k(8)}:color=0xC9A84C:t=fill:enable='gte(t,1.2)'`);
  } else {
    const y0 = format === '9x16' ? k(760) : k(400);
    stufe(zeile('Von der Anzeige', FB, k(70), '0x050505', y0, 0.3));
    stufe(zeile('bis zum Bestand.', FB, k(70), '0x050505', y0 + k(86), 0.6));
    stufe(`drawbox=x=${k(240)}:y=${y0 + k(172)}:w=${k(600)}:h=${k(8)}:color=0xC9A84C:t=fill:enable='gte(t,0.9)'`);
    stufe(zeile('Die Immobiliensoftware für Ankauf und Bestand.', FI, k(32), '0x3A3630', y0 + k(215), 1.0));
    const pw = k(560), ph = k(96), px = Math.round((W - pw) / 2), py = y0 + k(300);
    stufe(`drawbox=x=${px}:y=${py}:w=${pw}:h=${ph}:color=0x050505:t=fill:enable='gte(t,1.3)'`);
    stufe(`drawbox=x=${px + k(36)}:y=${py + Math.round(ph / 2) - k(8)}:w=${k(16)}:h=${k(16)}:color=0x3FA56C:t=fill:enable='gte(t,1.3)'`);
    stufe(zeile('www.dealpilot.immo', FB, k(42), '0xE8CC7A', py + Math.round((ph - k(42)) / 2) - k(4), 1.3, `${px + k(72)}`));
    stufe(zeile('Stimme KI-erzeugt. Claude ist eine Marke von Anthropic.', FI, k(20), '0x8A8170', H - k(format === '9x16' ? 170 : 70), 1.5));
  }
  const aus = `marke/${art}-${format}.mp4`;
  ff(['-f', 'lavfi', '-i', `color=0xFDFCFA:s=${W}x${H}:r=30:d=${D}`, '-loop', '1', '-i', 'marke/' + LOGO_R, '-i', ton,
    '-filter_complex', f.join(';') + `;[2:a]adelay=300|300,apad,atrim=0:${D},aresample=48000[a]`,
    '-map', `[${letzte}]`, '-map', '[a]', '-t', String(D), '-c:v', 'libx264', '-crf', '18', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-ac', '1', aus]);
  return aus;
}

const nur = process.argv[2];
for (const fmt of ['16x9', '9x16']) for (const a of ['vorspann', 'abspann']) if (!nur || nur === a + '-' + fmt) console.log(dunkel(a, fmt));
for (const fmt of ['9x16', '4x5']) for (const a of ['reel-vorspann', 'reel-abspann']) if (!nur || nur === a + '-' + fmt) console.log(hell(a, fmt));
