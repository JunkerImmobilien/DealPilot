// backend/src/services/bmfService.js
// V282 — BMF Kaufpreisaufteilung (Phase 1 / Labor)
// Sandwich-Ansatz: Schreibt User-Inputs in die offizielle BMF-Vorlage (seit v3400: Stand März 2026),
// lässt LibreOffice headless die Formeln recalcen, liest Ergebnisse aus.
//
// KEINE parallele Logik zu bestehenden Berechnungen — das ist ein eigenständiges
// Labor-Modul, das später (Phase 2+) in die echte Steuer-Engine eingebaut wird.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');
const os = require('os');

let ExcelJS;
try { ExcelJS = require('exceljs'); } catch (e) { ExcelJS = null; }

/* v3400 · Marcel 15.11.2026: „die neue Fassung holen und einarbeiten, und auch die Excel-Datei
   der Arbeitshilfe nehmen, die wir befuellen". Bis v3399 lag hier die Fassung Juni 2023. Sie
   fuehrte den Baupreisindex fuer die Kaufjahre 2022 bis 2027 einheitlich mit 164 (2010 = 100),
   die BMF-Fassung vom 16.03.2026 (Datenportal bundesfinanzministerium.de, Blattkopf KPA!D1
   „Fassung Januar 2025", Verfall KPA!K2 30.09.2027) mit 2023 = 177,9, 2024 = 183,3, ab 2025 = 189,1.
   Dazu: Bewirtschaftungskosten nach VPI Oktober 2025, Barwertfaktor auf 4 Stellen, typisierte
   Zinssaetze 2023/2024 als Zahl, Einheiten-Schaetzung 94 statt 92 m2, und neu eine nachgewiesene
   Restnutzungsdauer (Gutachten, § 7 Abs. 4 Satz 2 EStG) auf dem Blatt „Fiktives Baujahr" D16/D17.
   Das Blatt „Fiktives Baujahr" ist um fuenf Zeilen gewachsen: Modernisierung D22-D29 (war D17-D24),
   Modernisierungsgrad D52 (war D47), fiktives Baujahr D54 (war D49). Quelle und Anleitung liegen
   in Dateien/BMF-Arbeitshilfe/2026-03/. Pruefer: tools/steuer-audit-pruefen.mjs Abschnitt H. */
const TEMPLATE_PATH = process.env.BMF_TEMPLATE_PATH
  || path.join(__dirname, '..', '..', 'templates', 'BMF_Arbeitshilfe_2026-03.xlsx');
const TEMPLATE_VERSION = 'Stand März 2026';
const LIBREOFFICE_BIN = process.env.LIBREOFFICE_BIN || 'libreoffice';
const RECALC_TIMEOUT_MS = parseInt(process.env.BMF_RECALC_TIMEOUT_MS || '60000', 10);

// ----------------------------------------------------------------------
// Input/Output-Mapping in der BMF-Vorlage (KPA-Sheet)
// ----------------------------------------------------------------------
// Diese Map wurde anhand der Original-XLSX (Fassung Juni 2023) extrahiert und in v3400 an der
// Fassung Stand Maerz 2026 neu abgenommen (KPA unveraendert, „Fiktives Baujahr" +5 Zeilen).
// Bei einem späteren BMF-Update muss nur diese Map angepasst werden.

const INPUT_CELLS = {
  // 1) Lage
  lage:                { sheet: 'KPA', cell: 'E5'  },
  // 2) Grundstücksart - Dropdown-Werte siehe GRUNDSTUECKSART_OPTIONS
  grundstuecksart:     { sheet: 'KPA', cell: 'E7'  },
  // 3) Datum Kaufvertrag (ISO yyyy-mm-dd, wird zu Excel-Datum konvertiert)
  kaufdatum:           { sheet: 'KPA', cell: 'G9'  },
  // 4) Kaufpreis inkl. Nebenkosten in €
  kaufpreis:           { sheet: 'KPA', cell: 'K9'  },
  // 5) Ursprüngliches Baujahr
  baujahr:             { sheet: 'KPA', cell: 'G11' },
  // 6) Wohn-/Nutzfläche in m²
  wohnflaeche:         { sheet: 'KPA', cell: 'K11' },
  // 7) Anzahl Garagenstellplätze
  garagen:             { sheet: 'KPA', cell: 'G13' },
  // 8) Anzahl Tiefgaragenstellplätze
  tiefgaragen:         { sheet: 'KPA', cell: 'K13' },
  // 9/10) MEA Zähler/Nenner
  mea_zaehler:         { sheet: 'KPA', cell: 'G15' },
  mea_nenner:          { sheet: 'KPA', cell: 'K15' },
  // 11/12) Grundstücksgröße + Bodenrichtwert (Fläche 1)
  grundstuecksgroesse: { sheet: 'KPA', cell: 'G17' },
  bodenrichtwert:      { sheet: 'KPA', cell: 'K17' },
  // 13/14) Optional: Fläche 2 + Wert 2
  grundstuecksgroesse2:{ sheet: 'KPA', cell: 'G20' },
  bodenrichtwert2:     { sheet: 'KPA', cell: 'K20' },
  // 15) Vergleichsfaktor vorhanden? "Ja" / "Nein"
  vergleichsfaktor_vorhanden: { sheet: 'KPA', cell: 'G26' },
  // 16) Bezugsmaßstab: "Wohn- bzw. Nutzfläche" / "Bruttogrundfläche"
  bezugsmassstab:      { sheet: 'KPA', cell: 'K26' },
  // 17) Vergleichsfaktor
  vergleichsfaktor:    { sheet: 'KPA', cell: 'G28' },
  // 19/20) Vergleichsfaktor je Garage/Tiefgarage
  vergleichsfaktor_garage:    { sheet: 'KPA', cell: 'G31' },
  vergleichsfaktor_tiefgarage:{ sheet: 'KPA', cell: 'G33' },
  // 21) Miete bekannt? "Ja" / "Nein"
  miete_bekannt:       { sheet: 'KPA', cell: 'G38' },
  // 22) monatl. Nettokaltmiete (incl. Stellplätze)
  miete_monatlich:     { sheet: 'KPA', cell: 'G40' },
  // 23) Anzahl Wohneinheiten (für MFH; bei WE/EFH auto)
  wohneinheiten:       { sheet: 'KPA', cell: 'G42' },
  // 24) Liegenschaftszinssatz (sofern bekannt, sonst leer)
  liegenschaftszinssatz: { sheet: 'KPA', cell: 'K37' },
  // 25/26) Regionalfaktor + Sachwertfaktor (Default 1.0)
  regionalfaktor:      { sheet: 'KPA', cell: 'G47' },
  sachwertfaktor:      { sheet: 'KPA', cell: 'K47' },
  // --- v3400 · nachgewiesene Restnutzungsdauer (Sheet 'Fiktives Baujahr', neu seit 2025/2026) ---
  // D16 "Ja"/"Nein" (Vorgabe Nein), D17 RND laut Gutachten in vollen Jahren. Mit "Ja" rechnet die
  // Arbeitshilfe diese RND statt GND - Alter und ohne die Mindest-RND von 30 % (SW-NHK!F82/F83).
  rnd_gutachten_vorhanden: { sheet: 'Fiktives Baujahr', cell: 'D16' },
  rnd_gutachten_jahre:     { sheet: 'Fiktives Baujahr', cell: 'D17' },
  // --- Modernisierungs-Eingaben (Sheet 'Fiktives Baujahr', D22–D29; bis v3399 D17–D24) ---
  // Werte: "ja" / "nein" / "teilweise"
  // Pflicht bei alten Gebäuden (sonst #N/A in Sachwert-/Ertragswertkette).
  mod_dach:        { sheet: 'Fiktives Baujahr', cell: 'D22' },
  mod_fenster:     { sheet: 'Fiktives Baujahr', cell: 'D23' },
  mod_leitungen:   { sheet: 'Fiktives Baujahr', cell: 'D24' },
  mod_heizung:     { sheet: 'Fiktives Baujahr', cell: 'D25' },
  mod_waermedaemmung: { sheet: 'Fiktives Baujahr', cell: 'D26' },
  mod_baeder:      { sheet: 'Fiktives Baujahr', cell: 'D27' },
  mod_innenausbau: { sheet: 'Fiktives Baujahr', cell: 'D28' },
  mod_grundriss:   { sheet: 'Fiktives Baujahr', cell: 'D29' },
};

const OUTPUT_CELLS = {
  bodenwert:                { sheet: 'KPA', cell: 'K59',  label: 'Bodenwert (€)' },
  sachwert_vorlaeufig:      { sheet: 'KPA', cell: 'K72',  label: 'Vorläufiger Sachwert (€)' },
  sachwert_marktangepasst:  { sheet: 'KPA', cell: 'K75',  label: 'Marktangepasster Sachwert (€)' },
  ertragswert:              { sheet: 'KPA', cell: 'K101', label: 'Vorläufiger Ertragswert (€)' },
  vergleichswert:           { sheet: 'KPA', cell: 'K112', label: 'Vorläufiger Vergleichswert (€)' },
  massgebender_verkehrswert: { sheet: 'KPA', cell: 'K114', label: 'Maßgebender Verkehrswert (€)' },
  gebaeudeanteil_prozent:   { sheet: 'KPA', cell: 'K116', label: 'Gebäudeanteil (%)' },
  grund_boden_wert:         { sheet: 'KPA', cell: 'F120', label: 'Grund und Boden — Einzelwert (€)' },
  gebaeude_wert:            { sheet: 'KPA', cell: 'F121', label: 'Gebäudewert — Einzelwert (€)' },
  kaufpreisanteil_grund:    { sheet: 'KPA', cell: 'J120', label: 'Kaufpreisanteil Grund & Boden (€)' },
  kaufpreisanteil_gebaeude: { sheet: 'KPA', cell: 'J121', label: 'Kaufpreisanteil Gebäude (€)' },
  // Aus Sheet "Fiktives Baujahr"
  fiktives_baujahr:         { sheet: 'Fiktives Baujahr', cell: 'D54', label: 'Fiktives Baujahr' },
  modernisierungsgrad:      { sheet: 'Fiktives Baujahr', cell: 'D52', label: 'Modernisierungsgrad' },
  // v3400 · Zwischenwerte des Sachwertwegs, damit der Rechenweg nachvollziehbar ist
  baupreisindex:            { sheet: 'SW-NHK', cell: 'F78', label: 'Baupreisindex (2010 = 100)' },
  restnutzungsdauer:        { sheet: 'SW-NHK', cell: 'F82', label: 'Restnutzungsdauer (Jahre)' },
  gesamtnutzungsdauer:      { sheet: 'SW-NHK', cell: 'F81', label: 'Gesamtnutzungsdauer (Jahre)' },
};

// Die Strings MÜSSEN exakt mit dem Lookup-Sheet "EW-Bewertungsparameter" Spalte A
// übereinstimmen, sonst gibt's VLOOKUP-#N/A in K89 (Zinssatz) und K116 wird #N/A.
const GRUNDSTUECKSART_OPTIONS = [
  'Wohnungseigentum [WE]',
  'Mietwohngrundstücke (Mehrfamilienhäuser)',
  'Teileigentum: Mietwohngrundstücke (Mehrfamilienhäuser)',
  'Ein- und Zweifamilienhäuser [EFH/ZFH]  (ohne weitere Angaben)  ',
  'gemischt genutzte Grundstücke, Wohnhäuser mit Mischnutzung (gewerbl. Anteil < 50%)',
  'gemischt genutzte Grundstücke, Wohnhäuser mit Mischnutzung (gewerbl. Anteil > 50%)',
  'Geschäftsgrundstücke, Geschäftshäuser',
  'Geschäftsgrundstücke, Bürogebäude',
];

// ----------------------------------------------------------------------
// Helper: Excel-Datumserialnummer aus ISO-Date
// ----------------------------------------------------------------------
function isoToExcelDate(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return null;
  // Excel-Epoche: 1899-12-30 (mit Bug-Kompatibilität)
  const epoch = Date.UTC(1899, 11, 30);
  return Math.floor((d.getTime() - epoch) / 86400000);
}

// ----------------------------------------------------------------------
// Recalc via LibreOffice headless (ZWEI-Schritt-Verfahren:
//   1. Datei in tmp kopieren (mit Inputs geschrieben)
//   2. soffice --headless --calc --convert-to xlsx → triggert Recalc
// LibreOffice schreibt die berechneten Werte in den <v>-Tag der XLSX.
// ----------------------------------------------------------------------
function recalcWithLibreOffice(xlsxPath) {
  return new Promise((resolve, reject) => {
    const inDir = path.dirname(xlsxPath);
    const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bmf-out-'));
    const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lo-profile-'));

    // V292.6.6-force-recalc-xcu: LibreOffice ZWINGEN, Formeln neu zu rechnen.
    // Ohne dieses Setting behält LibreOffice die gecachten Formel-Ergebnisse
    // der Vorlage (Bug: J122 blieb 139178 statt neuem K9-Wert).
    // ODFRecalcMode=0 + OOXMLRecalcMode=0 = "immer neu berechnen beim Laden".
    // Live-bewiesen: MIT diesem Setting rechnet LibreOffice korrekt neu.
    try {
      const xcuUserDir = path.join(profileDir, 'user');
      fs.mkdirSync(xcuUserDir, { recursive: true });
      const xcuContent = '<?xml version="1.0" encoding="UTF-8"?>\n' +
        '<oor:items xmlns:oor="http://openoffice.org/2001/registry" xmlns:xs="http://www.w3.org/2001/XMLSchema">' +
        '<item oor:path="/org.openoffice.Office.Calc/Formula/Load">' +
        '<prop oor:name="ODFRecalcMode" oor:op="fuse"><value>0</value></prop></item>' +
        '<item oor:path="/org.openoffice.Office.Calc/Formula/Load">' +
        '<prop oor:name="OOXMLRecalcMode" oor:op="fuse"><value>0</value></prop></item>' +
        '</oor:items>';
      fs.writeFileSync(path.join(xcuUserDir, 'registrymodifications.xcu'), xcuContent, 'utf8');
    } catch (xcuErr) {
      console.error('[BMF] XCU-Write fehlgeschlagen (Recalc evtl. stale):', xcuErr.message);
    }

    // soffice braucht: kein UI, eigenes Profil (sonst Lock-Konflikte),
    // separates outDir (sonst 0x4c0c-Fehler beim Überschreiben der Quelldatei)
    const args = [
      '--headless',
      '--norestore',
      '--nologo',
      '--nofirststartwizard',
      `-env:UserInstallation=file://${profileDir}`,
      '--calc',
      '--convert-to', 'xlsx',
      '--outdir', outDir,
      xlsxPath,
    ];

    const proc = spawn(LIBREOFFICE_BIN, args, { stdio: ['ignore', 'pipe', 'pipe'] });

    let stdout = '', stderr = '';
    proc.stdout.on('data', (d) => { stdout += d.toString(); });
    proc.stderr.on('data', (d) => { stderr += d.toString(); });

    const timeout = setTimeout(() => {
      try { proc.kill('SIGKILL'); } catch (_) {}
      try { fs.rmSync(profileDir, { recursive: true, force: true }); } catch (_) {}
      try { fs.rmSync(outDir, { recursive: true, force: true }); } catch (_) {}
      reject(new Error(`LibreOffice-Recalc timeout (${RECALC_TIMEOUT_MS}ms)\nstderr: ${stderr}`));
    }, RECALC_TIMEOUT_MS);

    proc.on('error', (err) => {
      clearTimeout(timeout);
      try { fs.rmSync(profileDir, { recursive: true, force: true }); } catch (_) {}
      try { fs.rmSync(outDir, { recursive: true, force: true }); } catch (_) {}
      reject(new Error(`LibreOffice nicht ausführbar: ${err.message}. Bin: ${LIBREOFFICE_BIN}`));
    });

    proc.on('close', (code) => {
      clearTimeout(timeout);
      try { fs.rmSync(profileDir, { recursive: true, force: true }); } catch (_) {}
      if (code !== 0) {
        try { fs.rmSync(outDir, { recursive: true, force: true }); } catch (_) {}
        return reject(new Error(`LibreOffice exit code ${code}\nstderr: ${stderr}\nstdout: ${stdout}`));
      }
      // Recalcte Datei zurück über das Original kopieren
      const recalced = path.join(outDir, path.basename(xlsxPath));
      if (!fs.existsSync(recalced)) {
        try { fs.rmSync(outDir, { recursive: true, force: true }); } catch (_) {}
        return reject(new Error(`Recalcte Datei nicht gefunden: ${recalced}`));
      }
      try {
        fs.copyFileSync(recalced, xlsxPath);
        fs.rmSync(outDir, { recursive: true, force: true });
      } catch (e) {
        return reject(new Error(`Kopieren der recalcten Datei fehlgeschlagen: ${e.message}`));
      }
      resolve({ stdout, stderr });
    });
  });
}

// ----------------------------------------------------------------------
// Hauptfunktion: Eingaben → BMF-Berechnung → Ergebnis + Datei
// ----------------------------------------------------------------------
/* v1484 · Marcel 21.09.2026: "es waere super, wenn wir die BMF-Arbeitshilfe
   mit ausgeben als PDF". Dieselbe LibreOffice-Strecke wie der Recalc, nur mit
   --convert-to pdf. Die ausgefuellte Arbeitshilfe wird damit zum Beleg, den
   man dem Finanzamt beilegen kann. Faellt die Umwandlung aus, bleibt es beim
   XLSX - die Berechnung selbst haengt nicht daran. */
/* v1486 · Marcel 21.09.2026: "bei der bmf arbeitshilfe ist die formatierung
   falsch. auch sollte man querformat nehmen und auch nur bis zur
   Kaufpreisaufteilung abbilden. die ersten 2 seiten".
   Gemessen am erzeugten PDF: sechs Seiten hoch, weil LibreOffice ALLE NEUN
   Blaetter der Arbeitshilfe ausgibt (KPA, Fiktives Baujahr, Verweise, AfA,
   THK, SW-NHK, SW-Bau-Index, EW-BWK, EW-Bewertungsparameter). Die eigentliche
   Kaufpreisaufteilung steht allein auf dem Blatt KPA und endet dort in
   Zeile 122 ("Summe"). Also: fuer den Druck eine KOPIE anlegen, darin alle
   anderen Blaetter verstecken (versteckte Blaetter druckt LibreOffice nicht),
   das Blatt KPA auf Querformat und auf Seitenbreite ziehen - der Vorlage
   eigener Festwert scale 59 wuerde sonst dagegenhalten.
   Die Kopie wird nur gedruckt; gerechnet und heruntergeladen wird weiter die
   unveraenderte Arbeitshilfe. */
const DRUCK_BLATT = 'KPA';
const DRUCK_BEREICH = 'C1:M122';

async function druckfassung(xlsxPath) {
  const ziel = xlsxPath.replace(/\.xlsx$/i, '') + '_druck.xlsx';
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(xlsxPath);
  let gefunden = false;
  wb.eachSheet((ws) => {
    if (ws.name === DRUCK_BLATT) {
      gefunden = true;
      ws.state = 'visible';
      ws.pageSetup = Object.assign({}, ws.pageSetup, {
        orientation: 'landscape',
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 0,
        scale: undefined,
        printArea: DRUCK_BEREICH,
        horizontalCentered: true,
        verticalCentered: false,
        margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
      });
    } else {
      ws.state = 'hidden';
    }
  });
  if (!gefunden) return xlsxPath;   // Blatt umbenannt? Dann lieber alles drucken.
  await wb.xlsx.writeFile(ziel);
  return ziel;
}

function convertToPdf(xlsxPath) {
  return new Promise((resolve) => {
    const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bmf-pdf-'));
    const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lo-pdf-'));
    const args = [
      '--headless', '--norestore', '--nologo', '--nofirststartwizard',
      `-env:UserInstallation=file://${profileDir}`,
      '--calc', '--convert-to',
      /* zusaetzlich hart auf die ersten zwei Seiten begrenzt - falls eine
         kuenftige Fassung der Vorlage doch laenger laeuft. JSON-Filteroptionen
         kann LibreOffice ab 7.4 (im Container laeuft 7.4.7.2). */
      'pdf:calc_pdf_Export:{"PageRange":{"type":"string","value":"1-2"}}',
      '--outdir', outDir, xlsxPath,
    ];
    const proc = spawn(LIBREOFFICE_BIN, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stderr = '';
    proc.stderr.on('data', (d) => { stderr += d.toString(); });
    const timer = setTimeout(() => { try { proc.kill('SIGKILL'); } catch (_) {} }, RECALC_TIMEOUT_MS);
    proc.on('close', () => {
      clearTimeout(timer);
      try {
        const treffer = fs.readdirSync(outDir).filter((f) => f.toLowerCase().endsWith('.pdf'));
        const pdf = treffer.length ? fs.readFileSync(path.join(outDir, treffer[0])).toString('base64') : null;
        resolve(pdf);
      } catch (e) { resolve(null); }
      finally {
        try { fs.rmSync(outDir, { recursive: true, force: true }); } catch (_) {}
        try { fs.rmSync(profileDir, { recursive: true, force: true }); } catch (_) {}
      }
    });
    proc.on('error', () => { clearTimeout(timer); resolve(null); });
  });
}

/* v1498 · Marcel 21.09.2026: "wenn ich auf BMF-Rechner klicke dauert es
   extrem lange."
   Gemessen an Rinteln ueber Resource Timing: beim OEFFNEN laufen zwei
   Backend-Rufe - bmf/pipeline (3.124 ms) und bmf/aufteilung (3.089 ms) -,
   und bmf/pipeline ruft intern GENAU DIESE Funktion. Dieselbe Arbeitshilfe
   geht also zweimal durch LibreOffice, mit denselben Eingaben, im Abstand
   von einer Sekunde. Das ist keine Rechenzeit, das ist die doppelte.
   Der Speicher haelt das Ergebnis kurz fest: gleiche Eingaben und gleiche
   Optionen ergeben dieselbe Antwort ohne zweiten Lauf. Kurz gehalten, weil
   das Ergebnis an Eingaben haengt, die laufend geaendert werden - der
   Schluessel enthaelt sie alle, eine Aenderung faellt also nie in den
   Speicher hinein. */
const KPA_SPEICHER = new Map();
const KPA_SPEICHER_MS = parseInt(process.env.BMF_CACHE_MS || '120000', 10);
const KPA_SPEICHER_MAX = 12;

function _kpaSchluessel(inputs, opts) {
  const roh = JSON.stringify(inputs, Object.keys(inputs || {}).sort())
    + '|' + (opts.includeFile !== false ? 'F' : '-')
    + '|' + (opts.includePdf ? 'P' : '-');
  return crypto.createHash('sha1').update(roh).digest('hex');
}

function _kpaAusSpeicher(schluessel) {
  const e = KPA_SPEICHER.get(schluessel);
  if (!e) return null;
  if (Date.now() - e.zeit > KPA_SPEICHER_MS) { KPA_SPEICHER.delete(schluessel); return null; }
  return e.wert;
}

function _kpaInSpeicher(schluessel, wert) {
  KPA_SPEICHER.set(schluessel, { zeit: Date.now(), wert });
  while (KPA_SPEICHER.size > KPA_SPEICHER_MAX) {
    KPA_SPEICHER.delete(KPA_SPEICHER.keys().next().value);
  }
}

/* ── v7560 · GRUNDSTUECKSART: NUR DER WORTLAUT DER AUSWAHLLISTE RECHNET ───────────────────────────────
   Zelle KPA E7 ist eine Auswahlliste (Gueltigkeit KPA!$D$131:$D$189 = SW-NHK D8:D18 und D23:D70, Vorlage Maerz
   2026). Das Fenster schickte fuer Ein-/Zweifamilien-, Doppel- und Reihenhaeuser „Ein- und Zweifamilienhäuser
   [EFH/ZFH]“ und fuer gemischt genutzte Grundstuecke eine Kurzform - beides steht NICHT in der Liste. Gemessen
   12.12.2026 im Staging-Container (tools/bmf-rechner-pruefen.mjs --live): Gebaeudeanteil, Sach- und Ertragswert
   „#N/A“, Anleitung Anhang III mit „[EFH] freistehend, KG, EG, DG voll ausgebaut“ dagegen 75,51 %.
   - gemischt genutzt: Kurzform -> Wortlaut der Liste (gleiche Bedeutung).
   - Ein-/Zweifamilienhaus: die Liste verlangt die Gebaeudeart nach NHK 2010 (Anleitung III, Anlage 4 ImmoWertV).
     Sie kommt aus den drei Feldern des Reiters Objekt (nhk_haus, nhk_geschosse, nhk_dach, dieselben wie
     gutachterpartner-abbildung.js), ZFH aus der Objektart. Fehlt eine Angabe, bleibt der Wert, wie er ist
     (die Arbeitshilfe liefert dann keinen Wert), und eine Warnung sagt, was fehlt - nie geraten. */
const NHK_ARTEN_EFH_ZFH = [   /* SW-NHK D23:D70, Wortlaut mit allen Leerzeichen der Vorlage */
  "[EFH] freistehend, KG, EG, DG voll ausgebaut",
  "[EFH] freistehend, KG, EG, DG nicht ausgebaut",
  "[EFH] freistehend, KG, EG, Flachdach oder flach geneigtes Dach",
  "[EFH] freistehend, KG, EG, OG, DG voll ausgebaut",
  "[EFH] freistehend, KG, EG, OG, DG nicht ausgebaut",
  "[EFH] freistehend, KG, EG, OG, Flachdach oder flach geneigtes Dach",
  "[EFH] freistehend, EG, nicht unterkellert, DG voll ausgebaut",
  "[EFH] freistehend, EG, nicht unterkellert, DG nicht ausgebaut",
  "[EFH] freistehend, EG, nicht unterkellert, Flachdach oder flach geneigtes Dach",
  "[EFH] freistehend, EG, OG, nicht unterkellert, DG voll ausgebaut",
  "[EFH] freistehend, EG, OG, nicht unterkellert, DG nicht ausgebaut",
  "[EFH] freistehend, EG, OG, nicht unterkellert, Flachdach oder flach geneigtes Dach",
  "[ZFH] freistehend, KG, EG, DG voll ausgebaut",
  "[ZFH] freistehend, KG, EG, DG nicht ausgebaut",
  "[ZFH] freistehend, KG, EG, Flachdach oder flach geneigtes Dach",
  "[ZFH] freistehend, KG, EG, OG, DG voll ausgebaut",
  "[ZFH] freistehend, KG, EG, OG, DG nicht ausgebaut",
  "[ZFH] freistehend, KG, EG, OG, Flachdach oder flach geneigtes Dach",
  "[ZFH] freistehend, EG, nicht unterkellert, DG voll ausgebaut",
  "[ZFH] freistehend, EG, nicht unterkellert, DG nicht ausgebaut",
  "[ZFH] freistehend, EG, nicht unterkellert, Flachdach oder flach geneigtes Dach",
  "[ZFH] freistehend, EG, OG, nicht unterkellert, DG voll ausgebaut",
  "[ZFH] freistehend, EG, OG, nicht unterkellert, DG nicht ausgebaut",
  "[ZFH] freistehend, EG, OG, nicht unterkellert, Flachdach oder flach geneigtes Dach",
  "[EFH/ZFH] Doppel- und Reihenendh., KG, EG, DG voll ausgebaut",
  "[EFH/ZFH]Doppel- und Reihenendh., KG, EG, DG nicht ausgebaut",
  "[EFH/ZFH] Doppel- und Reihenendh., KG, EG, Flachdach oder flach geneigtes Dach",
  "[EFH/ZFH] Doppel- und Reihenendh., KG, EG, OG, DG voll ausgebaut",
  "[EFH/ZFH] Doppel- und Reihenendh., KG, EG, OG, DG nicht ausgebaut",
  "[EFH/ZFH] Doppel- und Reihenendh., KG, EG, OG, Flachdach oder flach geneigtes Dach",
  "[EFH/ZFH] Doppel- und Reihenendh., EG, nicht unterkellert, DG voll ausgebaut",
  "[EFH/ZFH] Doppel- und Reihenendh., EG, nicht unterkellert, DG nicht ausgebaut",
  "[EFH/ZFH] Doppel- und Reihenendh., EG, nicht unterkellert, Flachdach oder flach geneigtes Dach",
  "[EFH/ZFH] Doppel- und Reihenendh., EG, OG, nicht unterkellert, DG voll ausgebaut",
  "[EFH/ZFH] Doppel- und Reihenendh., EG, OG, nicht unterkellert, DG nicht ausgebaut",
  "[EFH/ZFH] Doppel- und Reihenendh., EG, OG, nicht unterkellert, Flachdach oder flach geneigtes Dach",
  "[EFH/ZFH] Reihenmittelh., KG, EG, DG voll ausgebaut",
  "[EFH/ZFH] Reihenmittelh., KG, EG, DG nicht ausgebaut",
  "[EFH/ZFH] Reihenmittelh.,  KG, EG, Flachdach oder flach geneigtes Dach",
  "[EFH/ZFH] Reihenmittelh., KG, EG, OG, DG voll ausgebaut",
  "[EFH/ZFH] Reihenmittelh.,  KG, EG, OG, DG nicht ausgebaut",
  "[EFH/ZFH] Reihenmittelh., KG, EG, OG, Flachdach oder flach geneigtes Dach",
  "[EFH/ZFH] Reihenmittelh., EG, nicht unterkellert, DG voll ausgebaut",
  "[EFH/ZFH] Reihenmittelh., EG, nicht unterkellert, DG nicht ausgebaut",
  "[EFH/ZFH] Reihenmittelh., EG, nicht unterkellert, Flachdach oder flach geneigtes Dach",
  "[EFH/ZFH] Reihenmittelh., EG, OG, nicht unterkellert, DG voll ausgebaut",
  "[EFH/ZFH] Reihenmittelh.,  EG, OG, nicht unterkellert, DG nicht ausgebaut",
  "[EFH/ZFH] Reihenmittelh., EG, OG, nicht unterkellert, Flachdach oder flach geneigtes Dach"
];
const ART_KURZFORM = {
  'gemischt genutzte Grundstücke (gewerbl. Anteil < 50%)': 'gemischt genutzte Grundstücke, Wohnhäuser mit Mischnutzung (gewerbl. Anteil < 50%)',
  'gemischt genutzte Grundstücke (gewerbl. Anteil > 50%)': 'gemischt genutzte Grundstücke, Wohnhäuser mit Mischnutzung (gewerbl. Anteil > 50%)',
};
const ART_EFH_ZFH = 'Ein- und Zweifamilienhäuser [EFH/ZFH]';
/* nhk_haus 1 freistehend, 2 Doppel-/Reihenendhaus, 3 Reihenmittelhaus; nhk_geschosse 0 KG+EG, 1 KG+EG+OG,
   2 EG ohne Keller, 3 EG+OG ohne Keller; nhk_dach 1 DG voll ausgebaut, 2 DG nicht ausgebaut, 3 Flachdach.
   Bloecke der Liste: EFH freistehend, ZFH freistehend, Doppel-/Reihenendhaus, Reihenmittelhaus je 4 x 3. */
function grundstuecksartVorlage(inputs) {
  const aus = Object.assign({}, inputs);
  const haus = String(aus.nhk_haus == null ? '' : aus.nhk_haus).trim();
  const gesch = String(aus.nhk_geschosse == null ? '' : aus.nhk_geschosse).trim();
  const dach = String(aus.nhk_dach == null ? '' : aus.nhk_dach).trim();
  const zfh = aus.zfh === true || aus.zfh === 'ja';
  delete aus.nhk_haus; delete aus.nhk_geschosse; delete aus.nhk_dach; delete aus.zfh;
  const art = String(aus.grundstuecksart || '');
  if (ART_KURZFORM[art]) return { inputs: Object.assign(aus, { grundstuecksart: ART_KURZFORM[art] }), warnung: null };
  if (art.trim() !== ART_EFH_ZFH) return { inputs: aus, warnung: null };
  if (!/^[123]$/.test(haus) || !/^[0-3]$/.test(gesch) || !/^[123]$/.test(dach)) {
    return { inputs: aus, warnung: 'Gebäudeart fehlt: für Ein- und Zweifamilienhäuser verlangt die Arbeitshilfe die Gebäudeart '
      + 'nach NHK 2010 (Hausform, Geschosse und Unterkellerung, Dachausbildung im Reiter Objekt). Ohne sie rechnet sie nicht.' };
  }
  const block = haus === '1' ? (zfh ? 1 : 0) : (haus === '2' ? 2 : 3);
  const wert = NHK_ARTEN_EFH_ZFH[block * 12 + Number(gesch) * 3 + (Number(dach) - 1)];
  return { inputs: Object.assign(aus, { grundstuecksart: wert }), warnung: null };
}

async function calculateKpa(inputs, opts = {}) {
  /* v7560 · Grundstuecksart auf den Wortlaut der Auswahlliste (siehe grundstuecksartVorlage) */
  const _art = grundstuecksartVorlage(inputs || {});
  inputs = _art.inputs;
  const _schluessel = _kpaSchluessel(inputs, opts);
  const _gespeichert = _kpaAusSpeicher(_schluessel);
  if (_gespeichert) {
    return Object.assign({}, _gespeichert, {
      meta: Object.assign({}, _gespeichert.meta, { aus_speicher: true }),
    });
  }
  if (!ExcelJS) throw new Error("exceljs nicht installiert — bitte 'npm i exceljs' im backend/");
  if (!fs.existsSync(TEMPLATE_PATH)) {
    throw new Error(`BMF-Vorlage fehlt: ${TEMPLATE_PATH}`);
  }

  // 1) Arbeitskopie der Vorlage anlegen
  const jobId = crypto.randomBytes(8).toString('hex');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), `bmf-${jobId}-`));
  const workPath = path.join(tmpDir, `bmf_${jobId}.xlsx`);
  fs.copyFileSync(TEMPLATE_PATH, workPath);

  // 2) Inputs in die Vorlage schreiben
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(workPath);

  /* ── v1669 · EIN FELD, DAS NIEMAND KENNT, MUSS SICH MELDEN ──────────
     Gemessen am 29.09.2026 an einer echten Kaufpreisaufteilung (Am
     Markt 18, Kabelsketal): von zwoelf uebergebenen Feldern kamen
     VIER nicht an, weil sie anders heissen als hier —
     `grundstuecksflaeche` statt `grundstuecksgroesse`,
     `miteigentumsanteil_zaehler/_nenner` statt `mea_zaehler/_nenner`,
     `liegenschaftszins` statt `liegenschaftszinssatz`.

     Die Schleife darunter ueberspringt, was sie nicht kennt. Das
     Ergebnis kam trotzdem zurueck, mit `warnings: []`, und sah
     plausibel aus: Bodenwert 22.087 EUR statt 7.618 — Faktor 2,9,
     Gebaeudeanteil 87,39 % statt 94,35 %. Niemand haette das gemerkt.

     > Ein Rechner, der unbekannte Eingaben stillschweigend verwirft,
     > liefert kein falsches Ergebnis — er liefert ein RICHTIG
     > AUSSEHENDES. Das ist der teurere Fehler.

     Die Schleife bleibt, wie sie ist; nur sagt der Dienst jetzt, was
     er weggeworfen hat. Bei einer Kaufpreisaufteilung haengt daran
     die AfA-Bemessungsgrundlage. */
  const unbekannt = Object.keys(inputs).filter(
    (k) => !(k in INPUT_CELLS) && inputs[k] !== '' && inputs[k] !== null && typeof inputs[k] !== 'undefined'
  );
  const _warnungen = [];
  if (_art.warnung) _warnungen.push(_art.warnung);   /* v7560 */
  if (unbekannt.length) {
    _warnungen.push(
      'Unbekannte Eingabefelder wurden NICHT in die Vorlage geschrieben und haben '
      + 'das Ergebnis nicht beeinflusst: ' + unbekannt.join(', ')
      + '. Bekannte Feldnamen: ' + Object.keys(INPUT_CELLS).join(', ') + '.'
    );
  }

  /* v3400 · eine RND laut Gutachten ohne den Schalter waere wirkungslos (D18 = WENN(D16="Ja";D17;"")) */
  if (Number(inputs.rnd_gutachten_jahre) > 0 && !inputs.rnd_gutachten_vorhanden) {
    inputs = Object.assign({}, inputs, { rnd_gutachten_vorhanden: 'Ja' });
  }
  for (const [key, target] of Object.entries(INPUT_CELLS)) {
    if (!(key in inputs)) continue;
    let v = inputs[key];
    if (v === '' || v === null || typeof v === 'undefined') continue;

    // Datum-Sonderfall: ExcelJS akzeptiert Date-Objekte direkt
    if (key === 'kaufdatum') {
      const d = new Date(v);
      if (!isNaN(d.getTime())) v = d;
      else continue;
    }

    const sh = wb.getWorksheet(target.sheet);
    if (!sh) continue;
    const cell = sh.getCell(target.cell);

    // Numerisch wenn möglich (außer für Dropdown-Strings)
    const stringFields = ['lage','grundstuecksart','vergleichsfaktor_vorhanden',
                          'bezugsmassstab','miete_bekannt','rnd_gutachten_vorhanden',
                          'mod_dach','mod_fenster','mod_leitungen','mod_heizung',
                          'mod_waermedaemmung','mod_baeder','mod_innenausbau','mod_grundriss'];
    if (!stringFields.includes(key) && typeof v !== 'number') {
      const n = Number(String(v).replace(/\s/g,'').replace(',', '.'));
      if (!isNaN(n)) v = n;
    }
    cell.value = v;
  }

  // Cached values löschen, damit LibreOffice frisch rechnet
  wb.eachSheet((sh) => {
    sh.eachRow((row) => {
      row.eachCell({ includeEmpty: false }, (cell) => {
        if (cell.formula && cell.result !== undefined) {
          cell.result = null;
        }
      });
    });
  });

  // V288.1-cf-strip-applied: Conditional-Formatting-Regeln entfernen.
  // ExcelJS hat einen Bug (CfRuleXform.renderExpression) der beim writeFile
  // crasht wenn die XLSX komplexe CF-Regeln enthält. Die BMF-Vorlage Juni 2023
  // hat solche Regeln (Farb-Markierung von Plausibilitätsbereichen).
  // Die CF-Regeln sind nur visuell — auf die Berechnung haben sie KEINEN Einfluss.
  wb.eachSheet((sh) => {
    if (sh.conditionalFormattings && Array.isArray(sh.conditionalFormattings)) {
      sh.conditionalFormattings = [];
    }
    // Auch der interne Setter, falls ExcelJS-Version anders speichert
    try { sh._conditionalFormattings = []; } catch(_) {}
  });

  await wb.xlsx.writeFile(workPath);

  // 3) LibreOffice-Recalc
  let recalcInfo = null;
  try {
    recalcInfo = await recalcWithLibreOffice(workPath);
  } catch (err) {
    return {
      ok: false,
      stage: 'recalc',
      error: err.message,
      hint: 'LibreOffice muss im Backend-Container installiert sein. Siehe Dockerfile-Patch.',
    };
  }

  // 4) Ergebnisse auslesen (data_only-Modus via ExcelJS: getCell.value liefert
  // bei Formel-Cells nach Recalc das result-Property)
  const wb2 = new ExcelJS.Workbook();
  await wb2.xlsx.readFile(workPath);

  const results = {};
  for (const [key, target] of Object.entries(OUTPUT_CELLS)) {
    const sh = wb2.getWorksheet(target.sheet);
    if (!sh) { results[key] = null; continue; }
    const cell = sh.getCell(target.cell);
    let v = cell.value;
    if (v && typeof v === 'object' && 'result' in v) v = v.result;
    if (typeof v === 'number' && !isFinite(v)) v = null;
    results[key] = { value: v, label: target.label };
  }

  // 5) Aufgefüllte XLSX als Base64 mitliefern (optional, für Download)
  let filledBase64 = null;
  if (opts.includeFile !== false) {
    filledBase64 = fs.readFileSync(workPath).toString('base64');
  }

  // 5b) Arbeitshilfe zusaetzlich als PDF (v1484, nur auf Anforderung)
  let pdfBase64 = null;
  if (opts.includePdf) {
    let druckPfad = null;
    try {
      druckPfad = await druckfassung(workPath);
      pdfBase64 = await convertToPdf(druckPfad);
    } catch (_) {
      pdfBase64 = null;
    } finally {
      if (druckPfad && druckPfad !== workPath) {
        try { fs.rmSync(druckPfad, { force: true }); } catch (_) {}
      }
    }
  }

  // 6) Cleanup
  try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch (_) {}

  const _ergebnis = {
    ok: true,
    stage: 'done',
    inputs_received: inputs,
    warnings: _warnungen,   /* v1669 */
    results,
    file_base64: filledBase64,
    file_name: `BMF_Aufteilung_${new Date().toISOString().slice(0,10)}.xlsx`,
    pdf_base64: pdfBase64,
    pdf_name: `BMF_Arbeitshilfe_${new Date().toISOString().slice(0,10)}.pdf`,
    meta: {
      template_version: TEMPLATE_VERSION,
      template_path: TEMPLATE_PATH,
      job_id: jobId,
      recalc_engine: 'LibreOffice headless',
    },
  };

  _kpaInSpeicher(_schluessel, _ergebnis);
  return _ergebnis;
}

// ----------------------------------------------------------------------
// Selbsttest (npm-run-script "bmf:selftest") - läuft mit Demo-Daten
// ----------------------------------------------------------------------
async function selfTest() {
  const demo = {
    lage: 'Musterstraße 1, 10115 Berlin',
    grundstuecksart: 'Wohnungseigentum [WE]',
    kaufdatum: '2021-09-23',
    kaufpreis: 139178,
    baujahr: 1998,
    wohnflaeche: 118,
    mea_zaehler: 71,
    mea_nenner: 1000,
    grundstuecksgroesse: 2393,
    bodenrichtwert: 130,
    vergleichsfaktor_vorhanden: 'Nein',
    miete_bekannt: 'Ja',
    miete_monatlich: 753,
    regionalfaktor: 1,
    sachwertfaktor: 1,
  };
  const r = await calculateKpa(demo, { includeFile: false });
  return r;
}

module.exports = {
  calculateKpa,
  grundstuecksartVorlage,   /* v7560 */
  NHK_ARTEN_EFH_ZFH,
  selfTest,
  TEMPLATE_VERSION,
  TEMPLATE_PATH,
  GRUNDSTUECKSART_OPTIONS,
  INPUT_CELLS,
  OUTPUT_CELLS,
};
