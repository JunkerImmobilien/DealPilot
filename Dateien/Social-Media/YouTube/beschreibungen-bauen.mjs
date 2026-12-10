#!/usr/bin/env node
// beschreibungen-bauen.mjs · YouTube-Beschreibungen für @dealpilotimmo aus einem festen Rahmen (10.12.2026)
//
// Marcel 10.12.2026: „in der Beschreibung das vernünftig angeben, auch unsere Links zu den Seiten … zum
// Sachverständigenbüro … einen coolen Text … wie man zum DealPiloten gelangt“.
//
// Eingabe:  beschreibungen-texte-2026-12-10.json  (Hook + Text + Hashtags je Video, von Hand geschrieben)
//           frontend/landing/assets/videothek/videos.json  (Kapitel, Dauer)
//           upload-stand.json  (YouTube-ID und Titel je Video)
// Ausgabe:  beschreibungen-2026-12-10.json  (youtube_id → slug, titel, beschreibung), Eingabe für
//           tools/youtube-videothek-hochladen.mjs --beschreibungen=…
//           BESCHREIBUNGEN.md  (lesbar, Kundentext in ```kunde youtube```-Blöcken für das Prüfskript)
//           VORSCHAU.md  (drei Beispiele oben, für Marcel)
//
// Aufruf:  node Dateien/Social-Media/YouTube/beschreibungen-bauen.mjs

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HIER = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HIER, '../../..');
const DATUM = '2026-12-10';
const texte = JSON.parse(fs.readFileSync(path.join(HIER, `beschreibungen-texte-${DATUM}.json`), 'utf8'));
const vt = JSON.parse(fs.readFileSync(path.join(REPO, 'frontend/landing/assets/videothek/videos.json'), 'utf8'));
const stand = JSON.parse(fs.readFileSync(path.join(HIER, 'upload-stand.json'), 'utf8'));

const SITE = 'https://dealpilot.immo';
const APP = 'https://app.dealpilot.immo';
const utm = (url, slug, ziel) => url + (url.includes('?') ? '&' : '?') + `utm_source=youtube&utm_medium=video&utm_campaign=${slug}&utm_content=${ziel}`;

const zeit = s => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };

// Kapitel nach den YouTube-Regeln: erstes bei 0:00, mindestens 3, jedes mindestens 10 s, nur bei Videos über 60 s.
// Gleiche Titel hintereinander (Drehbuch teilt eine Szene oft in mehrere Bilder) werden zu einem Kapitel.
function kapitel(kap, dauer) {
  if (!Array.isArray(kap) || !kap.length || !(dauer > 60)) return '';
  let liste = kap.map(k => ({ t: +k.t || 0, titel: String(k.titel || '').trim() })).filter(k => k.titel).sort((a, b) => a.t - b.t);
  liste = liste.filter((k, i) => i === 0 || k.titel !== liste[i - 1].titel);
  if (liste[0].t > 0) liste.unshift({ t: 0, titel: 'Einstieg' });
  liste[0].t = 0;
  for (let i = 1; i < liste.length;) { if (liste[i].t - liste[i - 1].t < 10) liste.splice(i, 1); else i++; }
  while (liste.length > 1 && dauer - liste[liste.length - 1].t < 10) liste.pop();
  const ok = liste.length >= 3 && liste.every((k, i) => (i + 1 < liste.length ? liste[i + 1].t : dauer) - k.t >= 10);
  return ok ? 'Kapitel\n' + liste.map(k => zeit(k.t) + ' ' + k.titel).join('\n') : '';
}

function beschreibung(slug, t, kapText, inVideothek) {
  const hinweis = ['Allgemeine Information, keine Steuer- oder Rechtsberatung.'];
  if (t.bewertung) hinweis.push('Bewertungen in DealPilot sind Indikationen, kein Verkehrswertgutachten.');
  hinweis.push('Stimme KI-erzeugt.');
  const teile = [
    t.hook,
    t.text,
    kapText,
    [
      'So kommst du zu DealPilot',
      'Kostenlos starten: ' + utm(APP + '/?register=1', slug, 'app'),
      'Website: ' + utm(SITE + '/', slug, 'website'),
      'Pakete und Preise: ' + utm(SITE + '/preise.html', slug, 'preise'),
      'DealPilot in Claude und ChatGPT: ' + utm(SITE + '/claude-chatgpt.html', slug, 'connector'),
      inVideothek ? 'Dieses Video in der Videothek: ' + utm(SITE + '/videothek.html?v=' + encodeURIComponent(slug), slug, 'videothek') : 'Alle Videos mit Kapiteln: ' + utm(SITE + '/videothek.html', slug, 'videothek'),
    ].join('\n'),
    [
      'Mehr von uns',
      'Sachverständigenbüro Junker Immobilien, Immobilienbewertung durch einen DESAG-geprüften Sachverständigen: ' + utm('https://junker-immobilien.io/', slug, 'sachverstaendige'),
      'Instagram: https://www.instagram.com/dealpilot.immo',
      'TikTok: https://www.tiktok.com/@dealpilot.immo',
      'LinkedIn: https://www.linkedin.com/company/146881500/',
    ].join('\n'),
    'Kontakt: info@dealpilot.immo\nDealPilot ist eine Software von Junker Solution. Impressum: ' + SITE + '/impressum.html',
    hinweis.join(' '),
    t.hashtags.slice(0, 5).map(h => '#' + h).join(' '),
  ].filter(Boolean);
  return teile.join('\n\n').replace(/[<>]/g, '');
}

const ausgabe = {};
const fehler = [];
const vtNach = Object.fromEntries(vt.videos.map(v => [v.id, v]));
for (const [slug, t] of Object.entries(texte.texte)) {
  const s = stand.videos[slug] || texte.zusatz[slug];
  if (!s?.youtube_id) { fehler.push('keine YouTube-ID: ' + slug); continue; }
  const v = vtNach[slug];
  const ton = !!v?.datei_ton;
  const kapText = v ? kapitel(ton && v.kapitel_ton ? v.kapitel_ton : v.kapitel, ton && v.dauer_ton ? v.dauer_ton : v.dauer) : '';
  const b = beschreibung(slug, t, kapText, !!v);
  const bytes = Buffer.byteLength(b, 'utf8');
  if (bytes > 5000) fehler.push(`${slug}: ${bytes} Bytes, YouTube nimmt höchstens 5000`);
  if (t.hashtags.length < 3 || t.hashtags.length > 5) fehler.push(slug + ': 3 bis 5 Hashtags');
  ausgabe[s.youtube_id] = { slug, titel: s.titel, status: s.status || 'public', beschreibung: b, zeichen: b.length, bytes };
}
// jedes hochgeladene Video braucht einen Text
for (const slug of Object.keys(stand.videos)) if (!texte.texte[slug]) fehler.push('kein Text für ' + slug);
if (fehler.length) { console.error(fehler.join('\n')); process.exit(1); }

const datei = { _hinweis: 'Beschreibungen für YouTube @dealpilotimmo. Nur snippet.description wird geändert, Titel, Tags und Kategorie bleiben. Einspielen mit node tools/youtube-videothek-hochladen.mjs --beschreibungen=' + `Dateien/Social-Media/YouTube/beschreibungen-${DATUM}.json (erst trocken, dann --echt).`, stand: DATUM, videos: ausgabe };
fs.writeFileSync(path.join(HIER, `beschreibungen-${DATUM}.json`), JSON.stringify(datei, null, 2) + '\n');

const block = (id, x) => `## ${x.titel}\n\nhttps://youtu.be/${id} · ${x.status} · ${x.zeichen} Zeichen\n\n\`\`\`kunde youtube\n${x.beschreibung}\n\`\`\`\n`;
const eintraege = Object.entries(ausgabe);
fs.writeFileSync(path.join(HIER, 'BESCHREIBUNGEN.md'),
  `# YouTube-Beschreibungen · ${DATUM}\n\n${eintraege.length} Videos. Erzeugt von beschreibungen-bauen.mjs, nicht von Hand ändern (Texte in beschreibungen-texte-${DATUM}.json).\n\n` +
  eintraege.map(([id, x]) => block(id, x)).join('\n'));

const beispiele = ['ueberblick-1-quick-boarding', 'modul-27-steuerverlauf-mit-wendepunkt', 'short-claude-chatgpt'];
const bsp = beispiele.map(slug => eintraege.find(([, x]) => x.slug === slug));
fs.writeFileSync(path.join(HIER, 'VORSCHAU.md'),
  `# Vorschau YouTube-Beschreibungen · ${DATUM}\n\nDrei Beispiele, alle ${eintraege.length} Videos in BESCHREIBUNGEN.md. Auf YouTube ist noch nichts geändert.\n\n` +
  bsp.map(([id, x]) => block(id, x)).join('\n'));

console.log(`${eintraege.length} Beschreibungen · längste ${Math.max(...eintraege.map(([, x]) => x.bytes))} Bytes · mit Kapiteln ${eintraege.filter(([, x]) => x.beschreibung.includes('\nKapitel\n')).length}`);
