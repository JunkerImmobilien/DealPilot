'use strict';
/* pdf-dienst/server.js — die PDFs der App, auf dem Server erzeugt (v2961)
 *
 * Marcel am 26.10.2026: der Telegram-Bot soll die PDFs schicken. Die PDFs
 * entstehen aber im BROWSER (jsPDF in pdf.js, pdf-investment-bank.js,
 * storage.js) — mit allem, was die App dort weiss: Rechenkerne, Branding,
 * Whitelabel, Plan-Sperren, Fotos, Diagramme aus dem DOM.
 *
 * DER WEG IST KEIN NACHBAU. Eine zweite PDF-Fassung im Backend waere am
 * ersten Tag dieselbe und ab dem zweiten eine andere — und welche der
 * Kunde bekommt, entschiede der Weg, nicht das Objekt. Stattdessen:
 *
 *   1  Headless-Chromium oeffnet DIE ECHTE APP, angemeldet mit einem
 *      kurzlebigen Token (5 Minuten) fuer genau diesen Nutzer.
 *   2  Es laedt das Objekt (loadSaved) und ruft DIESELBE Funktion wie der
 *      Knopf: exportPDF · exportPDFBank · exportGlobalBankPDF.
 *   3  Die Datei, die jsPDF per doc.save() herunterlaedt, wird ueber das
 *      Chrome-Protokoll abgefangen (Browser.setDownloadBehavior).
 *
 * DER DIENST SCHREIBT NICHTS. Jeder nicht-lesende Aufruf an /api/v1 wird
 * abgewiesen — ausser /objects/track-usage, weil ein PDF-Export im Plan
 * gezaehlt wird, egal von welcher Tuer. So kann ein Auto-Speichern beim
 * Laden das Objekt nicht veraendern.
 *
 * GRENZEN: hoechstens PDF_GLEICHZEITIG Laeufe zugleich (Vorgabe 1), eine
 * Warteschlange von PDF_WARTESCHLANGE, eine Frist von PDF_FRIST_MS auf den
 * GANZEN Lauf (nicht je Schritt — „Frist auf dem Ganzen"). Der Browser wird
 * je Lauf neu gestartet und in jedem Fall geschlossen, notfalls per SIGKILL.
 */
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const puppeteer = require('puppeteer-core');

const PORT = Number(process.env.PORT || 4100);
const GEHEIM = process.env.PDF_DIENST_SECRET || '';
const APP_URL = String(process.env.APP_URL || '').replace(/\/+$/, '');
const CHROMIUM = process.env.CHROMIUM_PFAD || '/usr/bin/chromium';
const GLEICHZEITIG = Math.max(1, Math.min(2, Number(process.env.PDF_GLEICHZEITIG || 1)));
const WARTE_MAX = Math.max(0, Number(process.env.PDF_WARTESCHLANGE || 4));
const FRIST_MS = Number(process.env.PDF_FRIST_MS || 120000);

/* Welche PDFs, und was jeweils im Browser passiert. Der Text in `ruf` ist
   genau der Aufruf, den der Knopf in der App macht. */
const ARTEN = {
  investment: { objekt: true, name: 'Investment-PDF (hell)' },
  investment_dunkel: { objekt: true, name: 'Investment-PDF (Obsidian)' },
  bank:       { objekt: true, name: 'Investment Case (Bankfassung)' },
  bank_kurz:  { objekt: true, name: 'Investment Case (Kurzfassung)' },
  bankexport: { objekt: false, name: 'Bankexport (alle Darlehen)' },
  marktbericht: { objekt: false, bericht: true, name: 'Marktbericht' },
  /* v3176 · Profi-Fassung: HTML aus der App (DpProfi.dokument), gedruckt von Chrome selbst.
     report_id optional - ohne nimmt die App den neuesten Stufe-3-Bericht des Objekts. */
  marktbericht_profi: { objekt: false, name: 'Marktbericht Profi', objektOderBericht: true },
  /* v3179 · einheitliche Dokumente (Demo zur Abnahme) */
  dok_investment: { objekt: true, name: 'Investment Case (einheitlich)' },
  dok_bank: { objekt: true, name: 'Bankfassung (einheitlich)' },
  dok_kurz: { objekt: true, name: 'Kurzfassung (einheitlich)' },
  dok_kaufpreisaufteilung: { objekt: true, name: 'Kaufpreisaufteilung (einheitlich)' },
  dok_finanzamt: { objekt: true, name: 'Werbungskosten (einheitlich)' },
  dok_finanzamt_anlagev: { objekt: true, name: 'Werbungskosten mit Anlage V (einheitlich)' },
  html: { objekt: false, name: 'Dokument' },   /* v3183 · fertiges HTML aus der App drucken */
  dok_trackrecord: { objekt: false, name: 'Track Record (einheitlich)' },
  dok_bankexport: { objekt: false, name: 'Bankexport (einheitlich)' },
  dok_mieterhoehung: { objekt: true, name: 'Mieterhöhungsverlangen' }   /* v6510 · § 558a BGB, optionen { nr, stufe, zugang } */
};

/* Was die App schreiben darf, waehrend wir sie fernsteuern. */
/* GEMESSEN beim ersten Lauf (26.10.2026, Objekt Am Markt 9): beim Laden
   schickt die App acht nicht-lesende Aufrufe. Vier davon SCHREIBEN
   (PUT objects, PUT portfolio-spiegel x2, POST tax-snapshots) und bleiben
   gesperrt. Vier RECHNEN nur und speichern nichts — ohne sie fehlten im
   PDF Potenzial, Zinssatz, Ausstattung und Kaufpreisaufteilung: */
const SCHREIBEN_ERLAUBT = [
  /\/api\/v1\/objects\/track-usage(\?|$)/,              /* Plan zaehlt den Export */
  /\/api\/v1\/marktbericht\/potenzial(\?|$)/,           /* Rechnung, kein Abruf (nicht /potenzial/markt) */
  /\/api\/v1\/marktbericht\/wertparameter\/zinssatz(\?|$)/,
  /\/api\/v1\/marktbericht\/ausstattung\/vorschlag(\?|$)/,
  /\/api\/v1\/bmf\/(pipeline|aufteilung)(\?|$)/,         /* LibreOffice-Rechnung, schreibt nichts */
  /\/api\/v1\/marktbericht\/beleihungswert(\?|$)/      /* v6850 · BelWertV aus dem gespeicherten Bericht, rechnet nur (gemessen: ohne fehlte der Abschnitt im PDF) */
];

function log(m) { try { console.log('[pdf-dienst] ' + m); } catch (e) {} }

/* ── Speicher ─────────────────────────────────────────────────────────────
 * GEMESSEN beim ersten erfolgreichen Lauf: die Summe VmRSS aller
 * Chromium-Prozesse ergab 1.534 MB — mehr als das Limit des Containers
 * (1.200 MB), der dabei nicht starb. Die Summe zaehlt den geteilten
 * Speicher jedes Renderers mit. Gemessen wird deshalb die cgroup des
 * Containers (memory.current, cgroup v2): das ist die Zahl, an der das
 * Limit greift. */
function containerMb() {
  try {
    const v = fs.readFileSync('/sys/fs/cgroup/memory.current', 'utf8');
    return Math.round(Number(v) / 1048576);
  } catch (e) {
    try { return Math.round(Number(fs.readFileSync('/sys/fs/cgroup/memory/memory.usage_in_bytes', 'utf8')) / 1048576); } catch (x) { return null; }
  }
}

/* ── Die Warteschlange ────────────────────────────────────────────────── */
let laufend = 0;
const schlange = [];
let zaehler = { gesamt: 0, ok: 0, fehler: 0 };

function einreihen(arbeit) {
  return new Promise((resolve, reject) => {
    if (laufend >= GLEICHZEITIG && schlange.length >= WARTE_MAX) {
      const e = new Error('Der PDF-Dienst ist gerade voll. Bitte gleich noch einmal.');
      e.status = 503; e.code = 'voll';
      return reject(e);
    }
    schlange.push({ arbeit, resolve, reject });
    weiter();
  });
}
function weiter() {
  while (laufend < GLEICHZEITIG && schlange.length) {
    const j = schlange.shift();
    laufend++;
    Promise.resolve().then(j.arbeit).then(j.resolve, j.reject).finally(() => { laufend--; weiter(); });
  }
}

/* ── Ein fertiges Dokument drucken (v3183, seit v5940 fuer ALLE einheitlichen Dokumente) ──────────────
   v5940 · Marcel 03.12.2026 zum Investment Case ueber den Claude-Connector: „da passt mal gar nichts von der
   Formatierung“. GEMESSEN: die Arten dok_* druckten das Dokument im Fenster der App (setContent in die App-Seite,
   Viewport 1440 px). Chrome verkleinerte jede Seite auf 67 % (PDF-Transformation 2,098 statt 3,125, Inhalt nur
   zwei Drittel breit, Deckblatt endet mitten auf der Seite) und das Inhaltsverzeichnis blieb ohne Seitenzahlen,
   weil nur der Weg 'html' die Seiten je Abschnitt zaehlte. Der Knopf in der App geht ueber 'html'
   (dok-weiche.js schnell -> /rechenkerne/html-pdf) und war richtig. Jetzt druckt JEDER Weg hier: frisches
   Fenster, Standard-Viewport, kein Skript, Netz nur data: und die Schriften der App, Seitenzahlen im Verzeichnis.
   d = { html, fuss: [links, rechts], titel, art } */
async function druckeHtml(page, d, spur, schritt) {
  const herkunft = new URL(APP_URL).origin;
  await page.setRequestInterception(true);
  page.on('request', (r) => {
    const u = r.url();
    if (u.startsWith('data:') || (u.startsWith(herkunft + '/fonts/') && r.method() === 'GET')) return r.continue();
    spur.blockiert.push(u.slice(0, 120)); r.abort('blockedbyclient');
  });
  /* Webschriften laden nur gleicher Herkunft (CORS): erst eine Datei der App oeffnen, dann das Dokument setzen */
  await page.goto(herkunft + '/fonts/dp-fonts.css', { waitUntil: 'domcontentloaded', timeout: 15000 }).catch(() => {});
  /* v3183b · setContent braucht JavaScript (mit abgeschaltetem druckte Chrome die CSS-Datei). Stattdessen verbietet
     eine Content-Security-Policy im Dokument jedes Skript und jede Verbindung ausser Schriften/Bildern der App. */
  const csp = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'none'; style-src 'unsafe-inline' ${herkunft}; font-src ${herkunft} data:; img-src data: ${herkunft}; connect-src 'none'">`;
  const html = String(d.html || '').replace(/<head>/i, '<head>' + csp);
  await page.setContent(html, { waitUntil: 'networkidle0', timeout: 30000 });
  /* Schriften ausdruecklich laden: fonts.ready kam frueher, als sie angefragt waren (font-display: swap) */
  const schriften = await page.evaluate(() => Promise.race([
    Promise.all(['400 12px Inter', '600 12px Inter', '600 12px "Space Grotesk"', '400 12px "JetBrains Mono"', '500 12px "JetBrains Mono"']
      .map((f) => document.fonts.load(f).catch(() => null))).then(() => document.fonts.ready),
    new Promise((ok) => setTimeout(ok, 8000))
  ]).then(() => Array.from(document.fonts).map((f) => f.family.replace(/"/g, '') + ':' + f.status).filter((x, i, a) => a.indexOf(x) === i).join(','))).catch((e) => 'fehler ' + (e && e.message));
  schritt('html gesetzt (' + String(schriften).slice(0, 160) + ')');
  /* v5940 · Was ist breiter als die Seite? Chrome verkleinert sonst das GANZE Dokument (Massstab im PDF unter 1, gemessen
     67 % beim Investment Case Parkstr. 9: eine Tabellenzelle mit white-space:nowrap und 130 Zeichen). Gemessen wird in der
     Druckansicht gegen die Breite der eigenen Seite (A4 hoch 794 px, quer 1123 px). Ist eine Tabelle zu breit, darf jede
     Zelle mit langem Inhalt umbrechen (Netz fuer alle Dokumente, die Ursache gehoert ins Dokument) und das Protokoll nennt sie. */
  try {
    await page.emulateMediaType('print');
    const breit = await page.evaluate(() => {
      const out = [];
      document.querySelectorAll('table').forEach((t) => {
        const sec = t.closest('section');
        const grenze = sec && sec.classList.contains('quer') ? 1123 : 794;
        const r = t.getBoundingClientRect(), links = sec ? sec.getBoundingClientRect().left : 0;
        if (r.right - links <= grenze + 1) return;
        let b = null;
        t.querySelectorAll('td,th').forEach((c) => {
          const rg = document.createRange(); rg.selectNodeContents(c); c.__w = rg.getBoundingClientRect().width;
          if (!b || c.__w > b.__w) b = c;
          if (c.__w > grenze * 0.3) c.style.whiteSpace = 'normal';
        });
        out.push('tabelle ' + Math.round(r.width) + 'px in ' + String((sec && sec.getAttribute('data-dp-abschnitt')) || '?')
          + (b ? ', Zelle ' + Math.round(b.__w) + 'px: ' + b.textContent.replace(/\s+/g, ' ').slice(0, 100) : '')
          + ' -> umbrochen ' + Math.round(t.getBoundingClientRect().width) + 'px');
      });
      return out.length ? out.join('; ') : 'passt';
    });
    await page.emulateMediaType(null);
    schritt('breite ' + breit);
  } catch (e) {}
  const esc = (t) => String(t || '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const f = Array.isArray(d.fuss) ? d.fuss : [];
  /* v4580g · Seitenzahlen im Inhaltsverzeichnis (Marcel 24.11.2026). Jeder Abschnitt ist eine eigene section.seite mit Seitenumbruch
     davor, also zählt hier jeder Abschnitt für sich: Deckblatt plus Abschnitt drucken, Seiten zählen, Deckblatt abziehen. Die erste
     Seite (Deckblatt, @page:first ohne Rand) bleibt dabei immer stehen, sonst bekäme der Abschnitt deren Rand. Danach die Startseiten
     in [data-dp-toc] eintragen und das Dokument einmal richtig drucken. Nur wenn das Dokument ein Verzeichnis trägt. */
  if (/data-dp-toc=/.test(html)) {
    const zaehle = (b) => (Buffer.from(b).toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
    const n = await page.evaluate(() => document.querySelectorAll('body > section.seite').length);
    const zeige = (i) => page.evaluate((k) => { Array.from(document.querySelectorAll('body > section.seite')).forEach((s, j) => { s.style.display = (j === 0 || j === k || k < 0) ? '' : 'none'; }); }, i);
    const probe = { format: 'A4', printBackground: true, preferCSSPageSize: true };
    await zeige(0); const deck = zaehle(await page.pdf(probe));
    const start = {}; let seite = 1 + deck;
    for (let i = 1; i < n; i++) {
      await zeige(i); const k = zaehle(await page.pdf(probe)) - deck;
      const key = await page.evaluate((j) => document.querySelectorAll('body > section.seite')[j].getAttribute('data-dp-abschnitt'), i);
      if (key) start[key] = seite;
      seite += Math.max(1, k);
    }
    await zeige(-1);
    await page.evaluate((st) => { document.querySelectorAll('[data-dp-toc]').forEach((e) => { const s = st[e.getAttribute('data-dp-toc')]; e.textContent = s ? 'S. ' + s : ''; }); }, start);
    schritt('verzeichnis ' + JSON.stringify(start));
  }
  const pdf = Buffer.from(await page.pdf({
    format: 'A4', printBackground: true, preferCSSPageSize: true, displayHeaderFooter: true,
    headerTemplate: '<span></span>',
    footerTemplate: '<div style="width:100%;margin:0 17mm;padding-top:2mm;border-top:0.2mm solid #E3E1DA;display:flex;justify-content:space-between;font-family:Inter,Arial,sans-serif;font-size:7pt;color:#5F5E66">'
      + '<span>' + esc(f[0]) + '</span><span>' + esc(f[1]) + ' · Seite <span class="pageNumber"></span> von <span class="totalPages"></span></span></div>'
  }));
  schritt('pdf da');
  log('schritte ' + (d.art || 'html') + ': ' + spur.schritte.join(' | ') + (spur.blockiert.length ? ' · blockiert ' + spur.blockiert.join(', ').slice(0, 200) : ''));
  return { pdf, dateiname: String(d.titel || 'Dokument').replace(/[^\wäöüÄÖÜß .,-]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120) + '.pdf' };
}

/* ── Ein Lauf ─────────────────────────────────────────────────────────── */
async function erzeugen(auftrag) {
  const art = ARTEN[auftrag.art];
  const t0 = Date.now();
  const ordner = fs.mkdtempSync(path.join(os.tmpdir(), 'pdf-'));
  const dlOrdner = path.join(ordner, 'dl');
  fs.mkdirSync(dlOrdner);
  const spur = { konsole: [], toasts: [], blockiert: [], speicherMaxMb: 0, schritte: [] };
  const schritt = (s) => spur.schritte.push(s + ' @' + (Date.now() - t0) + 'ms');
  let browser = null;
  const messer = setInterval(() => {
    const mb = containerMb();
    if (mb != null && mb > spur.speicherMaxMb) spur.speicherMaxMb = mb;
  }, 400);

  const lauf = (async () => {
    browser = await puppeteer.launch({
      executablePath: CHROMIUM,
      headless: true,
      userDataDir: path.join(ordner, 'profil'),
      args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--no-first-run',
        '--no-default-browser-check', '--disable-extensions', '--mute-audio', '--lang=de-DE']
    });
    schritt('browser');
    const page = await browser.newPage();
    /* v3183 · Marcel 04.11.2026: „die pdfs laden wirklich lange". Die App im Browser hat das Objekt schon
       gerechnet und baut das Dokument in rund 0,5 s (gemessen Westerfeld, Bankfassung 790 KB). Hier wird es nur
       gedruckt: KEIN Login, KEIN Skript (setJavaScriptEnabled false), Netz nur fuer data: und die Schriften der
       App. Das HTML kommt von einem angemeldeten Nutzer; ohne Skript und ohne Netz kann es nichts erreichen. */
    if (auftrag.art === 'html') {
      return druckeHtml(page, { html: auftrag.html, fuss: auftrag.fuss, titel: auftrag.titel, art: 'html' }, spur, schritt);
    }
    await page.setViewport({ width: 1440, height: 1000 });
    page.on('console', (m) => {
      const t = m.type();
      if (t === 'error' || t === 'warning' || /pdf/i.test(m.text())) {
        spur.konsole.push(t + ': ' + m.text().slice(0, 240));
        if (spur.konsole.length > 40) spur.konsole.shift();
      }
    });
    page.on('pageerror', (e) => spur.konsole.push('pageerror: ' + String(e && e.message).slice(0, 240)));

    /* Anmeldung: dieselben zwei Eintraege, die initAuth() nach dem Login
       setzt (auth.js v627). Dazu die Merker, die Willkommens-Fenster und
       Touren unterdruecken — die gehoeren einem Menschen, nicht uns. */
    await page.evaluateOnNewDocument((tok, ses) => {
      try {
        localStorage.setItem('ji_token', tok);
        localStorage.setItem('ji_session', ses);
      } catch (e) {}
      /* DER BLOB WIRD ABGEFANGEN, NICHT DER CODE ERSETZT. jsPDF speichert
         ueber FileSaver: Blob -> URL.createObjectURL -> <a download>.click.
         Wir lesen an genau dieser Stelle mit; alles davor (Wasserzeichen-
         Haken der App auf jsPDF.prototype.save, Branding, Whitelabel)
         laeuft unveraendert. Der Klick selbst wird verschluckt. */
      try {
        window.__dpPdf = [];
        const alt = URL.createObjectURL.bind(URL);
        URL.createObjectURL = function (b) {
          try {
            if (b && typeof b === 'object' && /pdf/i.test(b.type || '')) {
              const r = new FileReader();
              const e = { name: null, b64: null, groesse: b.size };
              window.__dpPdf.push(e);
              r.onload = () => { e.b64 = String(r.result).split(',')[1] || ''; };
              r.readAsDataURL(b);
              const url = alt(b);
              e.url = url;
              return url;
            }
          } catch (x) {}
          return alt(b);
        };
        const klick = HTMLAnchorElement.prototype.click;
        HTMLAnchorElement.prototype.click = function () {
          try {
            const e = (window.__dpPdf || []).find((x) => x.url && x.url === this.href);
            if (e) { e.name = this.download || e.name; return; }
          } catch (x) {}
          return klick.apply(this, arguments);
        };
        const ev = HTMLElement.prototype.dispatchEvent;
        HTMLAnchorElement.prototype.dispatchEvent = function (evt) {
          try {
            const e = (window.__dpPdf || []).find((x) => x.url && x.url === this.href);
            if (e && evt && evt.type === 'click') { e.name = this.download || e.name; return true; }
          } catch (x) {}
          return ev.apply(this, arguments);
        };
      } catch (e) {}
    }, auftrag.token, JSON.stringify(auftrag.sitzung));

    await page.setRequestInterception(true);
    page.on('request', (r) => {
      const m = r.method();
      const u = r.url();
      if (m !== 'GET' && m !== 'HEAD' && m !== 'OPTIONS' && /\/api\/v1\//.test(u)
          && !SCHREIBEN_ERLAUBT.some((re) => re.test(u))) {
        spur.blockiert.push(m + ' ' + u.replace(/^https?:\/\/[^/]+/, '').slice(0, 120));
        return r.abort('blockedbyclient');
      }
      r.continue();
    });

    /* Der Download: jsPDF -> FileSaver -> <a download>. Chrome legt die
       Datei unter einer GUID ab; der Name kommt aus downloadWillBegin. */
    const cdp = await browser.target().createCDPSession();
    await cdp.send('Browser.setDownloadBehavior',
      { behavior: 'allowAndName', downloadPath: dlOrdner, eventsEnabled: true });
    const downloads = {};
    let fertigAufloesen;
    const fertig = new Promise((res) => { fertigAufloesen = res; });
    cdp.on('Browser.downloadWillBegin', (e) => { downloads[e.guid] = { name: e.suggestedFilename }; });
    cdp.on('Browser.downloadProgress', (e) => {
      if (e.state === 'completed') fertigAufloesen({ guid: e.guid });
      if (e.state === 'canceled') fertigAufloesen({ guid: e.guid, abgebrochen: true });
    });

    /* ── Marktbericht: eigenes Dokument, eigener Weg ─────────────────────
       Die Marktbericht-App kennt `?report=ID&autopdf=1` (v949, gebaut fuer
       die Deal-Aktion): sie laedt den gespeicherten Bericht und ruft ihre
       eigene exportPdf(). Es wird nichts neu abgerufen und nichts gebucht —
       /reports/one ist ein GET. */
    if (auftrag.art === 'marktbericht') {
      await page.goto(APP_URL + '/marktbericht-app/index.html?report='
        + encodeURIComponent(String(auftrag.report_id)) + '&autopdf=1',
        { waitUntil: 'domcontentloaded', timeout: 45000 });
      schritt('marktbericht geladen');
      const t1 = Date.now();
      while (Date.now() - t1 < 60000) {
        const b = await page.evaluate(() => {
          const e = (window.__dpPdf || []).find((x) => x.b64);
          return e ? { b64: e.b64, name: e.name } : null;
        }).catch(() => null);
        if (b) {
          await new Promise((r) => setTimeout(r, 300));
          const n = await page.evaluate(() => { const e = (window.__dpPdf || []).find((x) => x.b64); return e ? e.name : null; }).catch(() => null);
          const pdf = Buffer.from(b.b64, 'base64');
          if (pdf.slice(0, 5).toString() !== '%PDF-') break;
          schritt('pdf da');
          return { pdf, dateiname: n || b.name || ('Marktbericht_' + auftrag.report_id + '.pdf') };
        }
        await new Promise((r) => setTimeout(r, 400));
      }
      const e = new Error('Die Marktbericht-App hat kein PDF erzeugt.');
      e.status = 422; e.code = 'kein_pdf';
      throw e;
    }

    await page.goto(APP_URL + '/index.html', { waitUntil: 'domcontentloaded', timeout: 45000 });
    schritt('geladen');
    await page.waitForFunction(() => typeof window.loadSaved === 'function'
      && typeof window.exportPDF === 'function' && typeof window.exportPDFBank === 'function'
      && typeof window.jspdf !== 'undefined' && window.Auth && window.Auth.isLoggedIn && window.Auth.isLoggedIn(),
      { timeout: 45000, polling: 250 });
    /* v3182 · Marcel 04.11.2026: „die pdfs brauchen sehr lange". Gemessen: 12 s oder 30 s - die 18 s Unterschied
       waren diese Frist, die bei offen gehaltenen Verbindungen der App voll auslief. Die einheitlichen Dokumente
       warten danach gezielt auf Objekt und Kennzahlen, sie brauchen die Netzruhe nicht. */
    if (/^dok_|^marktbericht_profi$/.test(auftrag.art)) await page.waitForNetworkIdle({ idleTime: 400, timeout: 2500 }).catch(() => {});
    else await page.waitForNetworkIdle({ idleTime: 700, timeout: 20000 }).catch(() => {});
    schritt('app bereit');

    if (auftrag.art === 'marktbericht_profi' || /^dok_/.test(auftrag.art)) {
      /* v5940 · Absender und Logo kommen aus Einstellungen › Profil (user_settings stammdaten, konto-stammdaten.js) und
         gelten erst mit dem Plan (Branding ab custom_logo). Im frischen Browser ist localStorage leer; beides kommt per
         Abruf. Vorher wurde nach 2,5 s Netzruhe gebaut, ohne zu wissen, ob Plan und Stammdaten da sind. Jetzt: warten,
         bis dp:plan-ready gefeuert hat und der Stammdaten-Abgleich durch ist (hoechstens 10 s, wie die App: 5 s). */
      const bereit = await page.waitForFunction(() => !!window.DealPilotPlanReady
        && (!window.DpKontoStammdaten || window.DpKontoStammdaten.fertig()), { timeout: 10000, polling: 200 }).then(() => true).catch(() => false);
      schritt('plan und stammdaten ' + (bereit ? 'da' : 'nach 10 s nicht da'));
      let dok;
      if (auftrag.art === 'marktbericht_profi') {
        await page.waitForFunction(() => window.DpProfi && typeof window.DpProfi.dokument === 'function', { timeout: 20000, polling: 250 });
        dok = await page.evaluate(async (o, r) => {
          try { return { html: await window.DpProfi.dokument(o, r) }; } catch (e) { return { fehler: (e && e.message) || String(e) }; }
        }, auftrag.objekt_id ? String(auftrag.objekt_id) : null, auftrag.report_id ? Number(auftrag.report_id) : null);
      } else {
        /* v3179 · einheitliche Dokumente (Demo): Objekt laden und rechnen, dann DpDokumente.dokument(typ) */
        await page.waitForFunction(() => window.DpDokumente && typeof window.DpDokumente.dokument === 'function', { timeout: 20000, polling: 250 });
        if (auftrag.objekt_id) {
          await page.evaluate(async (id) => { await window.loadSaved(id); }, String(auftrag.objekt_id));
          await page.waitForFunction((id) => window._currentObjKey === id && window.State && window.State.kpis, { timeout: 30000, polling: 250 }, String(auftrag.objekt_id));
          /* v3182 · statt fest 2,5 s: warten, bis die Kennzahlen zur Ruhe kommen (hoechstens 2,5 s) */
          await page.waitForNetworkIdle({ idleTime: 300, timeout: 2500 }).catch(() => {});
          await page.evaluate(() => { try { if (typeof window.calcNow === 'function') window.calcNow(); } catch (e) {} });
          schritt('objekt geladen');
        }
        /* v3181 · optionen (Jahre, Anlage V, Objektauswahl) aus der App - nur Daten, kein HTML */
        const opt = (auftrag.optionen && typeof auftrag.optionen === 'object') ? auftrag.optionen : {};
        dok = await page.evaluate(async (typ, o) => {
          try { return { html: await window.DpDokumente.dokument(typ, o) }; } catch (e) { return { fehler: (e && e.message) || String(e) }; }
        }, auftrag.art.slice(4), opt);
      }
      if (!dok || !dok.html) { const e = new Error((dok && dok.fehler) || 'Kein Dokument.'); e.status = 422; e.code = 'kein_bericht'; throw e; }
      schritt('profi html ' + dok.html.length);
      /* v5940 · die einheitlichen Dokumente druckt derselbe Weg wie der Knopf der App (art html, dok-weiche.js schnell):
         Fusszeile aus .fuss, im Fliesstext ausgeblendet, Titel aus <title>, frisches Fenster. Die Profi-Fassung bleibt
         im Fenster der App: sie braucht ihr Skript (EINPASSEN, window.__dpFertig), gemessen 1:1. */
      if (/^dok_/.test(auftrag.art)) {
        const teil = await page.evaluate((h) => {
          const d = new DOMParser().parseFromString(h, 'text/html'), f = d.querySelector('.fuss');
          return { titel: d.title || '', fuss: f ? [].map.call(f.children, (x) => x.textContent) : [] };
        }, dok.html).catch(() => ({ titel: '', fuss: [] }));
        const druck = await browser.newPage();
        return druckeHtml(druck, { html: dok.html.replace('</style>', '.fuss{display:none}</style>'), fuss: teil.fuss,
          titel: teil.titel || art.name, art: auftrag.art }, spur, schritt);
      }
      /* networkidle0 kam nie (gemessen: 5 x Navigation timeout) - die App laesst Verbindungen offen.
         Also: DOM setzen, dann AUSDRUECKLICH auf Bilder und Schriften warten, mit eigener Frist. */
      /* v3181b · gemessen (Westerfeld, Bankfassung): vier Seiten BMF-Dialog hinter den Annahmen. setContent tauscht
         das Dokument, aber NICHT die JavaScript-Welt der App - ein spaeter Zeitgeber oeffnete den Dialog im neuen
         Dokument. Vorher alle Zeitgeber abraeumen, nachher alles entfernen, was keine Dokumentseite ist. */
      await page.evaluate(() => { try { let id = setTimeout(() => {}, 0); while (id > 0) { clearTimeout(id); clearInterval(id); id--; } } catch (e) {} }).catch(() => {});
      await page.setContent(dok.html, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.evaluate(() => Promise.race([
        Promise.all([].slice.call(document.images).map((i) => i.complete ? null : new Promise((ok) => { i.onload = i.onerror = ok; })))
          .then(() => document.fonts && document.fonts.ready),
        new Promise((ok) => setTimeout(ok, 15000))
      ])).catch(() => {});
      /* v3219 · das Dokument passt seine Seiten selbst ein (marktbericht-profi.js EINPASSEN) - darauf warten */
      await page.evaluate(() => Promise.race([window.__dpFertig || null, new Promise((ok) => setTimeout(ok, 8000))])).catch(() => {});
      /* Fusszeile mit Seitenzahl im Seitenrand (Chrome-Vorlage); die Fusszeilen im Fliesstext
         braucht es dann nicht - sie stehen nur fuer das Drucken aus dem Browser da. */
      await page.evaluate(() => { [].forEach.call(document.querySelectorAll('body > :not(section)'), (e) => e.remove()); }).catch(() => {});
      const fussText = await page.evaluate(() => { const e = document.querySelector('.fuss'); return e ? [].map.call(e.children, (x) => x.textContent).join('|') : ''; }).catch(() => '');
      await page.addStyleTag({ content: '.fuss{display:none}' }).catch(() => {});
      const teile = String(fussText || '').split('|');
      const esc = (t) => String(t || '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
      const pdf = Buffer.from(await page.pdf({
        format: 'A4', printBackground: true, preferCSSPageSize: true, displayHeaderFooter: true,
        headerTemplate: '<span></span>',
        footerTemplate: '<div style="width:100%;margin:0 17mm;padding-top:2mm;border-top:0.2mm solid #E3E1DA;display:flex;justify-content:space-between;font-family:Inter,Arial,sans-serif;font-size:7px;color:#5F5E66">'
          + '<span>' + esc(teile[0]) + '</span><span>' + esc(teile[1]) + ' · Seite <span class="pageNumber"></span> von <span class="totalPages"></span></span></div>'
      }));
      schritt('pdf da');
      const titel = await page.title().catch(() => '');
      log('schritte ' + auftrag.art + ': ' + spur.schritte.join(' | '));
      return { pdf, dateiname: (titel || 'Marktbericht Profi').replace(/[^\wäöüÄÖÜß .,-]+/g, ' ').replace(/\s+/g, ' ').trim() + '.pdf' };
    }

    /* Toasts mitschreiben: dort sagt die App, warum sie NICHT druckt
       (Plan-Sperre, fehlender Kaufpreis, Limit erreicht). */
    await page.evaluate(() => {
      window.__dpToasts = [];
      const alt = window.toast;
      window.toast = function (m) { try { window.__dpToasts.push(String(m)); } catch (e) {} return alt && alt.apply(this, arguments); };
      window.alert = function (m) { try { window.__dpToasts.push('alert: ' + String(m)); } catch (e) {} };
    });

    if (art.objekt) {
      await page.evaluate(async (id) => { await window.loadSaved(id); }, String(auftrag.objekt_id));
      await page.waitForFunction((id) => String(window._currentObjKey || '') === id,
        { timeout: 20000, polling: 250 }, String(auftrag.objekt_id));
      await page.waitForNetworkIdle({ idleTime: 700, timeout: 20000 }).catch(() => {});
      await page.evaluate(() => { try { if (typeof window.calcNow === 'function') window.calcNow(); } catch (e) {} });
      schritt('objekt geladen');
    }

    /* Die Bankfassung prueft vorher selbst (pruefeInvestmentDaten, v1505).
       Fehlt etwas, zeigt sie ein Fenster statt zu drucken — wir lesen den
       Befund und geben ihn zurueck, statt auf eine Datei zu warten, die
       nie kommt. */
    if (auftrag.art === 'bank' || auftrag.art === 'bank_kurz') {
      const befund = await page.evaluate(() => window.pruefeInvestmentDaten());
      if (befund && !befund.ok) {
        const e = new Error('Fuer die Bankfassung fehlen Angaben.');
        e.status = 422; e.code = 'luecken'; e.luecken = befund.sperren;
        throw e;
      }
    }

    /* Was die App gerade weiss — fuer die Diagnose, falls nichts kommt. */
    spur.vorher = await page.evaluate(() => ({
      plan: (window.Plan && typeof window.Plan.key === 'function') ? window.Plan.key() : null,
      kp: (window.State && window.State.kpis) ? window.State.kpis.kp : null,
      objekt: window._currentObjKey || null
    })).catch(() => null);
    /* GEMESSEN beim zweiten Lauf: exportPDF() kehrte sofort zurueck, ohne
       jsPDF zu beruehren. pdf-wahl.js (v1636/v2900) UMHUELLT exportPDF und
       exportPDFBank und zeigt erst die Fassungswahl. Wir gehen den Weg, den
       der Dialog nach der Wahl geht (fuehreAus): Hell-Schalter setzen, dann
       mit { ohneRueckfrage: true }. Die Pilot-Vorgabe des Kontos liest die
       App dabei selbst (DealPilotPdfWahl.pilotAn). */
    const aufruf = page.evaluate(async (a) => {
      const hell = (h) => { if (typeof window._dpPdfSetLight === 'function') window._dpPdfSetLight(h); else window._dpPdfLight = h; };
      if (a === 'investment') { hell(true); return window.exportPDF({ ohneRueckfrage: true }); }
      if (a === 'investment_dunkel') { hell(false); return window.exportPDF({ ohneRueckfrage: true }); }
      if (a === 'bank') return window.exportPDFBank({ ohneRueckfrage: true });
      if (a === 'bank_kurz') return window.exportPDFBank({ ohneRueckfrage: true, kurz: true });
      if (a === 'bankexport') { await window.showBankexportView(); return window.exportGlobalBankPDF(); }
    }, auftrag.art).catch((e) => { spur.konsole.push('aufruf: ' + String(e && e.message).slice(0, 240)); });

    /* Entweder kommt die Datei, oder der Aufruf endet ohne Datei (dann
       hat die App etwas gesagt — Toast). 15 s Nachlauf fuer den Download. */
    let stop = false;
    const blob = (async () => {
      while (!stop) {
        const b = await page.evaluate(() => {
          const e = (window.__dpPdf || []).find((x) => x.b64);
          return e ? { b64: e.b64, name: e.name } : null;
        }).catch(() => null);
        if (b) return { blob: b };
        await new Promise((r) => setTimeout(r, 300));
      }
      return null;
    })();
    const ergebnis = await Promise.race([
      fertig,
      blob,
      aufruf.then(() => new Promise((res) => setTimeout(() => res(null), 15000)))
    ]);
    stop = true;
    spur.saves = await page.evaluate(() => (window.__dpPdf || []).map((x) => ({ name: x.name, groesse: x.groesse, gelesen: !!x.b64 }))).catch(() => null);
    spur.toasts = await page.evaluate(() => window.__dpToasts || []).catch(() => []);
    /* Ein offenes Fenster (Limit, Preise, Luecken) sagt, warum nichts kam. */
    spur.fenster = await page.evaluate(() => Array.prototype.slice.call(
      document.querySelectorAll('#limit-modal, #pricing-modal, .global-view-overlay, [id$="-modal"]'))
      .filter((e) => e.offsetParent !== null || getComputedStyle(e).display !== 'none')
      .map((e) => (e.id || e.className) + ': ' + String(e.innerText || '').replace(/\s+/g, ' ').slice(0, 160))
      .slice(0, 5)).catch(() => []);
    schritt('aufruf zurueck');
    if (!ergebnis || ergebnis.abgebrochen) {
      const e = new Error('Die App hat kein PDF erzeugt.');
      e.status = 422; e.code = 'kein_pdf';
      throw e;
    }
    let pdf, name0 = null;
    if (ergebnis.blob) {
      /* Den Namen setzt FileSaver erst beim Klick — kurz nachfassen. */
      await new Promise((r) => setTimeout(r, 300));
      name0 = await page.evaluate(() => { const e = (window.__dpPdf || []).find((x) => x.b64); return e ? e.name : null; }).catch(() => null);
      pdf = Buffer.from(ergebnis.blob.b64, 'base64');
    } else {
      pdf = fs.readFileSync(path.join(dlOrdner, ergebnis.guid));
      name0 = downloads[ergebnis.guid] && downloads[ergebnis.guid].name;
    }
    if (pdf.slice(0, 5).toString() !== '%PDF-') {
      const e = new Error('Die heruntergeladene Datei ist kein PDF.'); e.status = 500; e.code = 'kein_pdf';
      throw e;
    }
    return { pdf, dateiname: name0 || (auftrag.art + '.pdf') };
  })();

  let frist;
  try {
    const r = await Promise.race([lauf, new Promise((_, rej) => {
      frist = setTimeout(() => { const e = new Error('Frist von ' + FRIST_MS + ' ms ueberschritten.'); e.status = 504; e.code = 'frist'; rej(e); }, FRIST_MS);
    })]);
    r.ms = Date.now() - t0;
    r.speicherMaxMb = spur.speicherMaxMb;
    r.spur = spur;
    return r;
  } catch (e) {
    e.spur = spur; e.ms = Date.now() - t0;
    throw e;
  } finally {
    clearTimeout(frist);
    clearInterval(messer);
    if (browser) {
      const proc = browser.process();
      await Promise.race([browser.close().catch(() => {}), new Promise((r) => setTimeout(r, 5000))]);
      try { if (proc && proc.exitCode == null) proc.kill('SIGKILL'); } catch (e) {}
    }
    lauf.catch(() => {});
    try { fs.rmSync(ordner, { recursive: true, force: true }); } catch (e) {}
  }
}

/* ── HTTP ─────────────────────────────────────────────────────────────── */
function json(res, status, obj) {
  const b = Buffer.from(JSON.stringify(obj));
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': b.length });
  res.end(b);
}

const server = http.createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/gesund') {
    return json(res, 200, { ok: true, laufend, wartend: schlange.length, gleichzeitig: GLEICHZEITIG,
      app: APP_URL, zaehler, container_mb: containerMb() });
  }
  if (req.method !== 'POST' || req.url !== '/pdf') return json(res, 404, { fehler: 'unbekannt' });
  if (!GEHEIM || req.headers['x-pdf-geheimnis'] !== GEHEIM) return json(res, 401, { fehler: 'nicht berechtigt' });
  let roh = '';
  req.on('data', (c) => { roh += c; if (roh.length > 30000000) req.destroy(); });   /* v3183 · html bis 30 MB, alle anderen pruefen unten */
  req.on('end', async () => {
    let a;
    try { a = JSON.parse(roh || '{}'); } catch (e) { return json(res, 400, { fehler: 'kein JSON' }); }
    if (!ARTEN[a.art]) return json(res, 400, { fehler: 'unbekannte Art', arten: Object.keys(ARTEN) });
    if (a.art !== 'html' && roh.length > 20000) return json(res, 413, { fehler: 'zu gross' });
    if (a.art === 'html' && (typeof a.html !== 'string' || !a.html.length)) return json(res, 400, { fehler: 'html fehlt' });
    if (!a.token || !a.sitzung) return json(res, 400, { fehler: 'token und sitzung fehlen' });
    if (ARTEN[a.art].objekt && !/^[0-9a-f-]{8,64}$/i.test(String(a.objekt_id || ''))) {
      return json(res, 400, { fehler: 'objekt_id fehlt' });
    }
    if (ARTEN[a.art].bericht && !/^\d{1,12}$/.test(String(a.report_id || ''))) {
      return json(res, 400, { fehler: 'report_id fehlt' });
    }
    /* v3177 · Profi: Objekt ODER Bericht genuegt (ueber die Schnittstelle oft nur der Bericht) */
    if (ARTEN[a.art].objektOderBericht && !/^[0-9a-f-]{8,64}$/i.test(String(a.objekt_id || ''))
        && !/^\d{1,12}$/.test(String(a.report_id || ''))) {
      return json(res, 400, { fehler: 'objekt_id oder report_id fehlt' });
    }
    if (!APP_URL) return json(res, 500, { fehler: 'APP_URL nicht gesetzt' });
    zaehler.gesamt++;
    try {
      const r = await einreihen(() => erzeugen(a));
      zaehler.ok++;
      log('ok ' + a.art + ' ' + r.pdf.length + ' B in ' + r.ms + ' ms, Container max ' + r.speicherMaxMb + ' MB'
        + (r.spur.blockiert.length ? ', blockiert: ' + r.spur.blockiert.length : ''));
      res.writeHead(200, {
        'Content-Type': 'application/pdf',
        'Content-Length': r.pdf.length,
        'X-Dateiname': encodeURIComponent(r.dateiname),
        'X-Dauer-Ms': String(r.ms),
        'X-Speicher-Mb': String(r.speicherMaxMb),
        'X-Blockiert': String(r.spur.blockiert.length)
      });
      res.end(r.pdf);
    } catch (e) {
      zaehler.fehler++;
      log('FEHLER ' + a.art + ': ' + (e.code || '') + ' ' + e.message + ' (' + (e.ms || 0) + ' ms)');
      json(res, e.status || 500, { fehler: e.message, code: e.code || 'fehler', luecken: e.luecken,
        toasts: e.spur && e.spur.toasts, konsole: e.spur && e.spur.konsole.slice(-8),
        blockiert: e.spur && e.spur.blockiert.slice(-8), schritte: e.spur && e.spur.schritte, ms: e.ms,
        vorher: e.spur && e.spur.vorher, fenster: e.spur && e.spur.fenster, saves: e.spur && e.spur.saves });
    }
  });
});

server.listen(PORT, () => log('bereit auf ' + PORT + ', App ' + APP_URL + ', gleichzeitig ' + GLEICHZEITIG));
process.on('SIGTERM', () => server.close(() => process.exit(0)));
