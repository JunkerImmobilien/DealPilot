#!/usr/bin/env node
/* tools/landing-kopf-schreiben.mjs · landing-kopf-e2-1 (30.11.2026)
 *
 * Marcel 30.11.2026: „ja nimm das Menü E2“. Ein Kopf für ALLE öffentlichen Landing-Seiten.
 * Bisher trug jede Seite eine eigene, abweichende Kopie des Kopfs (gemessen 30.11.: 31 Seiten, 9 verschiedene
 * Fassungen). Dieses Werkzeug schreibt den Baustein als HTML in jede Seite, damit Suchmaschinen die Links sehen
 * (kein Nachladen per JS), und hält ihn gleich:
 *
 *   node tools/landing-kopf-schreiben.mjs            schreibt Kopf, Fußzeile „fuss-e2“, CSS- und JS-Einbindung
 *   node tools/landing-kopf-schreiben.mjs --pruefen  schreibt nichts, RC 1 bei jeder Abweichung vom Baustein
 *
 * Seiten: jede frontend/landing/*.html mit Landing-Kopf (`<nav class="nav` oder Markierung), außer Seiten mit
 * robots noindex (Entwürfe, Demos). Der Kopf steht zwischen <!-- landing-kopf-e2:start --> und
 * <!-- landing-kopf-e2:ende -->, die Fußzeile zwischen <!-- landing-fuss-e2:start/ende -->.
 *
 * Linkprüfung: Beim ersten Schreiben (alter Kopf ohne Markierung) werden die Linkziele des alten Kopfs gezählt
 * und gegen Kopf + Fußzeile des neuen Bausteins geprüft. Ein Ziel, das wegfällt und nicht in ERLAUBT_WEG steht,
 * bricht ab (RC 1). Ergebnis je Seite: Dateien/Landing/Kopf-E2-Linkpruefung-2026-11-30.md (nur beim Schreiben).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LANDING = path.join(ROOT, 'frontend', 'landing');
const BUSTER = 'landing-kopf-e2-1b';
const PRUEFEN = process.argv.includes('--pruefen');

/* ── Inhalt des Menüs (Klickdummy L7, Variante E2) ─────────────────────────────── */
const UEBERBLICK = [
  { titel: 'DealPilot-App', eintr: [
    ['/#dealcheck', 'Deal-Check', 'Lohnt sich die Wohnung? Antwort in 30 Sekunden'],
    ['/haus-check.html', 'Haus-Check', 'Fürs eigene Haus: fairer Preis, Rate, kaufen oder mieten'],
    ['/leistungsumfang.html#lu-marktdaten', 'Marktbericht und Wertermittlung', 'Was das Objekt wert ist, mit amtlichen Daten und Rechenweg'],
    ['/leistungsumfang.html#lu-portfolio', 'Bestand und Steuer', 'Alle Objekte, Mieten und Abschreibung an einem Ort'],
    ['/leistungsumfang.html#lu-ki-analyse', 'Co-Pilot', 'Fragen stellen, Antworten mit deinen eigenen Zahlen'],
    ['/leistungsumfang.html', 'Alle Funktionen', 'Vom Fund bis zur Bank, alles auf einer Seite'] ] },   /* landing-menue-3 · Marcel 02.12.2026: Leistungsumfang war nur über den Fuß erreichbar */
  { titel: 'Weitere Produkte', eintr: [
    ['/forschung.html', 'Portfolio-Strategie', 'Welches Objekt halten, entwickeln oder verkaufen. Noch nicht buchbar', 'in Forschung und Entwicklung'],
    ['/loesungen.html#makler-hub', 'Makler-Hub', 'Akte, Aufgaben, Fristen und Unterschrift bis zum Notar'],
    ['/partner.html', 'DealPilot für Partner', 'Eigene Marke, Kundenplätze, Partner-Programm'] ] },
  { titel: 'Für wen', eintr: [
    ['/#workflow', 'Für Investoren', 'Vom Exposé bis in den Bestand'],
    ['/haus-check.html', 'Fürs eigene Haus', 'Fairer Preis, kaufen oder mieten'],
    ['/partner.html', 'Für Partner und Makler', 'Deine Kunden in deinem Cockpit'] ] },
  { titel: 'Wissen', ohneUnterzeile: true, eintr: [
    ['/ratgeber.html', 'Ratgeber'], ['/videothek.html', 'Videothek'], ['/fragen.html', 'Häufige Fragen'],
    ['/methodik.html', 'Woher die Zahlen kommen'], ['/sicherheit.html', 'Datenschutz und Sicherheit'] ] },
];
const START = { karte: ['/#dealcheck', 'Deal-Check starten', 'Lohnt sich die Immobilie? Antwort in 30 Sekunden, ohne Anmeldung.'],
  links: [['/haus-check.html', 'Haus-Check starten', 'Für dein eigenes Haus'], ['/preise.html', 'Preise', 'Von kostenlos bis Pro']] };
const DIREKT = [['/preise.html', 'Preise'], ['/partner.html', 'Für Partner']];
const FUSS = [
  ['Preise', [['/preise.html#feature-matrix', 'Pakete im Vergleich'], ['/preise.html#partner-plan', 'Eigene Marke'],
    ['/preise.html#nachkauf', 'Bewertungen nachkaufen'], ['/#pricing', 'Preise auf einen Blick']]],
  ['Mehr zu DealPilot', [['/#features', 'Alle Funktionen'], ['/leistungsumfang.html', 'Leistungsumfang'],
    ['/geschichten.html', 'Beispiele aus der Praxis'], ['/#partner', 'Unsere Partner']]],
  ['Für Partner', [['/loesungen.html', 'Individuelle Lösungen'], ['/preise.html#module', 'Module und Schnittstellen'],
    ['/api.html', 'API']]],
];
/* Ziele des alten Kopfs, die bewusst nicht mehr im Kopf bzw. Fuß stehen, mit Grund */
const ERLAUBT_WEG = {
  '/preise.html#pricing': 'Preise-Seite: eigener Abschnitt oben auf derselben Seite, der Menüpunkt Preise führt dorthin (/preise.html)',
  '/haus-check.html#features': 'Haus-Check-Seite: eigener Abschnitt, Menü zeigt jetzt die Funktionen der Startseite (/#features im Fuß)',
  '/haus-check.html#pricing': 'Haus-Check-Seite: eigener Abschnitt, Menü zeigt jetzt Preise (/preise.html) und /#pricing im Fuß',
  '/haus-check.html#partner': 'Haus-Check-Seite: eigener Abschnitt, Menü zeigt jetzt /#partner im Fuß',
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function eintrag([href, titel, unter, kenn], ohne) {
  const k = kenn ? `<i class="kopf-fue">${esc(kenn)}</i>` : '';
  const u = unter && !ohne ? `<span>${esc(unter)}</span>` : '';
  return `<li><a href="${esc(href)}" data-nav="${esc(titel)}"><b>${esc(titel)}${k}</b>${u}</a></li>`;
}
function kopfHtml() {
  const spalten = UEBERBLICK.map((s) => `        <div class="kopf-spalte"><h4>${esc(s.titel)}</h4><ul class="kopf-eintr">\n` +
    s.eintr.map((e) => '          ' + eintrag(e, s.ohneUnterzeile)).join('\n') + '\n        </ul></div>').join('\n');
  const start = `        <div class="kopf-spalte kopf-start"><h4>Direkt starten</h4>\n` +
    `          <a class="kopf-karte" href="${START.karte[0]}" data-nav="${esc(START.karte[1])}"><b>${esc(START.karte[1])}</b><span>${esc(START.karte[2])}</span></a>\n` +
    `          <ul class="kopf-eintr">\n` + START.links.map((e) => '            ' + eintrag(e)).join('\n') + '\n          </ul></div>';
  return [
    '<!-- landing-kopf-e2:start · erzeugt von tools/landing-kopf-schreiben.mjs (Marcel 30.11.2026: Menü E2). Nicht von Hand ändern, sondern im Werkzeug. -->',
    '<nav class="nav nav-e2" aria-label="Hauptmenü"><div class="wrap">',
    '  <a class="mark mark-gross" href="/"><span class="wort">Deal<b>Pilot</b></span></a>',
    '  <ul class="kopf-menue" id="kopf-menue">',
    '    <li class="kopf-mega"><button type="button" class="kopf-pkt" aria-expanded="false" aria-controls="kopf-ueberblick" data-nav="Überblick">Überblick<i class="kar"></i></button>',
    '      <div class="kopf-flaeche" id="kopf-ueberblick"><div class="kopf-innen">',
    spalten, start,
    '      </div></div></li>',
    ...DIREKT.map(([h, t]) => `    <li><a class="kopf-pkt" href="${h}" data-nav="${esc(t)}">${esc(t)}</a></li>`),
    '    <li class="kopf-mob"><a class="kopf-pkt" href="https://app.dealpilot.immo/" data-nav="Anmelden">Anmelden</a></li>',
    '  </ul>',
    '  <a class="b-log" href="https://app.dealpilot.immo/">Anmelden</a>',
    '  <a class="b-cta" href="https://app.dealpilot.immo/?register=1"><span class="b-cta-voll">Kostenlos starten</span><span class="b-cta-kurz">Starten</span></a>',
    '  <button type="button" class="kopf-burger" aria-label="Menü öffnen" aria-expanded="false" aria-controls="kopf-menue"><span></span><span></span><span></span></button>',
    '</div></nav>',
    '<!-- landing-kopf-e2:ende -->',
  ].join('\n');
}
function fussHtml() {
  return '<!-- landing-fuss-e2:start · erzeugt von tools/landing-kopf-schreiben.mjs: Seiten, die mit Menü E2 aus dem Kopf in den Fuß gewandert sind -->\n' +
    '  <div class="fuss-e2">\n' + FUSS.map(([t, l]) => `    <div><h4>${esc(t)}</h4>` +
      l.map(([h, n]) => `<a href="${h}">${esc(n)}</a>`).join('') + '</div>').join('\n') +
    '\n  </div>\n  <!-- landing-fuss-e2:ende -->';
}

/* ── Links lesen und vergleichbar machen ──────────────────────────────────── */
function ziele(html, seite) {
  const out = new Set();
  for (const m of html.matchAll(/<a\b[^>]*\bhref="([^"]*)"/g)) {
    let h = m[1].trim();
    if (!h || h === '#') continue;
    if (/^(https?:|mailto:|tel:)/.test(h)) { out.add(h); continue; }
    if (h.startsWith('#')) h = (seite === 'index.html' ? '/' : '/' + seite) + h;
    else if (!h.startsWith('/')) h = '/' + h;
    h = h.replace(/^\/index\.html/, '/');
    out.add(h);
  }
  return out;
}

const KOPF = kopfHtml(), FUSSB = fussHtml();
const RE_KOPF_MARK = /<!-- landing-kopf-e2:start[\s\S]*?<!-- landing-kopf-e2:ende -->/;
const RE_FUSS_MARK = /<!-- landing-fuss-e2:start[\s\S]*?<!-- landing-fuss-e2:ende -->/;
const CSS_TAG = `<link rel="stylesheet" href="landing-kopf.css?v=${BUSTER}">`;
const JS_TAG = `<script src="landing-kopf.js?v=${BUSTER}"></script>`;

const seiten = fs.readdirSync(LANDING).filter((f) => f.endsWith('.html')).sort().filter((f) => {
  const h = fs.readFileSync(path.join(LANDING, f), 'utf8');
  if (/name="robots" content="[^"]*noindex/.test(h)) return false;
  return /<nav class="nav[ "]/.test(h) || RE_KOPF_MARK.test(h);
});

let fehler = 0; const bericht = [];
const fehl = (s) => { fehler++; console.log('ROT  ' + s); };

for (const f of seiten) {
  const datei = path.join(LANDING, f);
  const alt = fs.readFileSync(datei, 'utf8');
  let neu = alt, altZiele = null;
  /* Zeilenenden der Datei behalten (git autocrlf schreibt beim Auschecken CRLF), verglichen wird ohne CR */
  const nl = alt.includes('\r\n') ? '\r\n' : '\n';
  const lf = (s) => s.replace(/\r\n/g, '\n');
  const KOPF_D = KOPF.replace(/\n/g, nl), FUSS_D = FUSSB.replace(/\n/g, nl);

  if (RE_KOPF_MARK.test(neu)) {
    if (lf(neu.match(RE_KOPF_MARK)[0]) !== KOPF) { if (PRUEFEN) fehl(`${f}: Kopf weicht vom Baustein ab`); neu = neu.replace(RE_KOPF_MARK, () => KOPF_D); }
  } else {
    const s = neu.indexOf('<nav class="nav');
    const e = neu.indexOf('</nav>', s);
    if (s < 0 || e < 0) { fehl(`${f}: kein Kopf gefunden`); continue; }
    if (PRUEFEN) { fehl(`${f}: alter Kopf, Baustein fehlt`); continue; }
    altZiele = ziele(neu.slice(s, e + 6), f);
    neu = neu.slice(0, s) + KOPF_D + neu.slice(e + 6);
  }

  if (RE_FUSS_MARK.test(neu)) {
    if (lf(neu.match(RE_FUSS_MARK)[0]) !== FUSSB) { if (PRUEFEN) fehl(`${f}: Fußzeile weicht ab`); neu = neu.replace(RE_FUSS_MARK, () => FUSS_D); }
  } else {
    const i = neu.indexOf('<div class="footer-bottom">');
    if (i < 0) fehl(`${f}: kein footer-bottom für die Fußzeile`);
    else { if (PRUEFEN) fehl(`${f}: Fußzeile fehlt`); neu = neu.slice(0, i) + FUSS_D + nl + '  ' + neu.slice(i); }
  }

  /* CSS nach dp2.css, JS nach dp2.js; vorhandene Einbindung bekommt den aktuellen Buster */
  if (/landing-kopf\.css\?v=[^"]*/.test(neu)) {
    if (!neu.includes(CSS_TAG)) { if (PRUEFEN) fehl(`${f}: landing-kopf.css mit altem Buster`); neu = neu.replace(/<link rel="stylesheet" href="landing-kopf\.css\?v=[^"]*">/, CSS_TAG); }
  } else {
    const m = neu.match(/<link rel="stylesheet" href="dp2\.css\?v=[^"]*">/);
    if (!m) fehl(`${f}: dp2.css nicht eingebunden`);
    else { if (PRUEFEN) fehl(`${f}: landing-kopf.css fehlt`); neu = neu.replace(m[0], m[0] + nl + CSS_TAG); }
  }
  if (/landing-kopf\.js\?v=[^"]*/.test(neu)) {
    if (!neu.includes(JS_TAG)) { if (PRUEFEN) fehl(`${f}: landing-kopf.js mit altem Buster`); neu = neu.replace(/<script src="landing-kopf\.js\?v=[^"]*"><\/script>/, JS_TAG); }
  } else {
    const m = neu.match(/<script src="dp2\.js\?v=[^"]*"><\/script>/);
    if (!m) fehl(`${f}: dp2.js nicht eingebunden`);
    else { if (PRUEFEN) fehl(`${f}: landing-kopf.js fehlt`); neu = neu.replace(m[0], m[0] + nl + JS_TAG); }
  }

  /* Linkprüfung beim Umstellen vom alten Kopf */
  if (altZiele) {
    const jetzt = new Set([...ziele(KOPF, f), ...ziele(FUSSB, f)]);
    const weg = [...altZiele].filter((z) => !jetzt.has(z));
    const erlaubt = weg.filter((z) => ERLAUBT_WEG[z]);
    const fehlt = weg.filter((z) => !ERLAUBT_WEG[z]);
    fehlt.forEach((z) => fehl(`${f}: Ziel ${z} fällt weg`));
    const neuDazu = [...jetzt].filter((z) => !altZiele.has(z));
    bericht.push({ f, vorher: altZiele.size, nachher: jetzt.size, erlaubt, fehlt, neuDazu });
  }
  if (!PRUEFEN && neu !== alt) fs.writeFileSync(datei, neu);
}

if (!PRUEFEN && bericht.length) {
  const z = ['# Menü E2: Linkprüfung je Seite (30.11.2026)', '',
    'Erzeugt von `tools/landing-kopf-schreiben.mjs` beim Umstellen vom alten Kopf. Gezählt sind die Linkziele des alten Kopfs',
    '(normalisiert, ohne Logo „#“) gegen neuen Kopf plus Fußzeile `fuss-e2`.', '',
    '| Seite | Ziele vorher | Ziele nachher | weggefallen (mit Grund) | fehlend | neu |', '|---|---:|---:|---|---|---|',
    ...bericht.map((b) => `| ${b.f} | ${b.vorher} | ${b.nachher} | ${b.erlaubt.map((x) => x + ' (' + ERLAUBT_WEG[x] + ')').join('<br>') || 'keins'} | ${b.fehlt.join('<br>') || 'keins'} | ${b.neuDazu.join(', ')} |`), ''];
  const ziel = path.join(ROOT, 'Dateien', 'Landing', 'Kopf-E2-Linkpruefung-2026-11-30.md');
  fs.mkdirSync(path.dirname(ziel), { recursive: true });
  fs.writeFileSync(ziel, z.join('\n'));
  console.log('Bericht: ' + path.relative(ROOT, ziel));
}
console.log(`${seiten.length} Seiten, ${fehler ? fehler + ' Abweichung(en)' : 'SAUBER'}`);
process.exit(fehler ? 1 : 0);
