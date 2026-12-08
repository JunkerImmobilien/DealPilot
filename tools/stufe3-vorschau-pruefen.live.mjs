/* tools/stufe3-vorschau-pruefen.live.mjs · stufe3-vorschau-1 · läuft NUR im mb-backend-Container auf Staging
 *
 * Gerufen von tools/stufe3-vorschau-pruefen.mjs --live. Liest die Quellen aus /app/src-s3v (Kopie des
 * Arbeitsstands, damit der laufende Dienst unberührt bleibt) und je Bericht:
 *   bericht  = stufenAusBericht(gespeicherter payload aus mb.market_reports)
 *   vorschau = stufenAusBericht(ReportOrchestrator nurWertBasis + ohneMarktdaten, { vorschau: true })
 * Schreibt nichts: nurWertBasis legt keine Zeile an, ohneMarktdaten ruft keine Marktdaten ab.
 * Eingabe: /tmp/s3v-objekte.json  [{ report_id, objekt }]   Ausgabe: JSON auf stdout (letzte Zeile). */
const S = '/app/src-s3v/';
/* der mb-Container kennt keine Staging-Kennung in der Umgebung: der Aufrufer setzt sie nur fuer 116.203.214.11 */
if (process.env.S3V_STAGING !== '1') {
  console.log(JSON.stringify({ fehler: 'NICHT_STAGING' })); process.exit(1);
}
const fs = await import('node:fs');
const { q } = await import(S + 'lib/db.js');
const { ReportOrchestrator } = await import(S + 'services/ReportOrchestrator.js');
const { stufenAusBericht, stufenKurz, herkunftAusWertParams } = await import(S + 'lib/stufe3_vorschau.js');
const liste = JSON.parse(fs.readFileSync('/tmp/s3v-objekte.json', 'utf8'));
const MERK = ['postcode', 'property_type', 'living_area', 'build_year', 'plot_area', 'units', 'mea_pct'];
const EIGEN = ['sachwertfaktor', 'lzs_pct', 'liegenschaftszins', 'brw', 'bodenrichtwert', 'brw_eingabe', 'uk_flaeche', 'wgfz_objekt', 'gfz_koeff'];
const erg = [];
let saldoVor = null;
if (process.env.S3V_JETZT === '1') { try { const { GeoMapConnector } = await import(S + 'connectors/GeoMapConnector.js'); saldoVor = await GeoMapConnector.getBalance(); } catch (e) { saldoVor = null; } }
for (const e of liste) {
  const z = { report_id: e.report_id };
  try {
    const r = await q('SELECT payload, created_at FROM mb.market_reports WHERE id = $1', [e.report_id]);
    const pl = r && r[0] && r[0].payload;
    if (!pl) { z.fehler = 'kein_bericht'; erg.push(z); continue; }
    const b = stufenAusBericht({ cross_check: pl.cross_check, land_value: pl.land_value, herkunft: pl.wertermittlung_herkunft });
    const t0 = Date.now();
    const wb = await ReportOrchestrator.generate({ dealpilot: e.objekt, wert_stufe: 3 }, { nurWertBasis: true, ohneMarktdaten: true, leise: true });
    z.ms = Date.now() - t0;
    const v = stufenAusBericht({ cross_check: wb.cross_check, land_value: wb.land_value_roh || wb.land_value,
      herkunft: herkunftAusWertParams(wb.wert_params) }, { vorschau: true });
    z.art = pl.ref && pl.ref.property_type; z.ags = pl.ref && pl.ref.ags; z.erstellt = r[0].created_at ? new Date(r[0].created_at).toISOString().slice(0, 10) : null;
    z.bericht = stufenKurz(b); z.vorschau = stufenKurz(v);
    /* --jetzt: derselbe Berichtsweg HEUTE mit Marktdaten (nurWertBasis ohne ohneMarktdaten), also der Bericht
       Stufe 3 bis zum Quercheck ohne KI-Text und ohne Ablage. Kostet je Objekt einen Marktdatenabruf (Zwischenspeicher 12 h). */
    if (process.env.S3V_JETZT === '1') {
      const wj = await ReportOrchestrator.generate({ dealpilot: e.objekt, wert_stufe: 3 }, { nurWertBasis: true, leise: true });
      const j = stufenAusBericht({ cross_check: wj.cross_check, land_value: wj.land_value_roh || wj.land_value, herkunft: herkunftAusWertParams(wj.wert_params) });
      z.jetzt = stufenKurz(j); z.gesamt_jetzt = j.gesamt;
    }
    z.gesamt_bericht = b.gesamt; z.gesamt_vorschau = v.gesamt;
    /* Hat sich das Objekt seit dem Bericht geändert? Dann ist eine Abweichung kein Fehler der Vorschau. */
    const pr = pl.ref || {}, wr = wb.ref || {};
    const norm = (x) => (x == null || x === '' ? '' : (Number.isFinite(Number(x)) && typeof x !== 'object' ? String(Number(x)) : JSON.stringify(x)));
    /* Stammdaten zählen nur, wenn beide Seiten einen Wert tragen (ein leeres Feld im alten Bericht ist meist ein
       seither erweiterter Mapper, z. B. mea_pct 100 beim MFH), eigene Angaben zu Wertparametern immer. */
    z.geaendert = MERK.filter((k) => norm(pr[k]) !== '' && norm(wr[k]) !== '' && norm(pr[k]) !== norm(wr[k]))
      .concat(EIGEN.filter((k) => norm(pr[k]) !== norm(wr[k])));
    /* alle übrigen Stammdaten, die sich unterscheiden (nur Schlüssel, Werte gekürzt), zur Diagnose */
    z.diff = {};
    [...new Set([...Object.keys(pr), ...Object.keys(wr)])].forEach((k) => {
      if (/^(_|erstellt|lat|lon|address|trace)/.test(k)) return;
      if (norm(pr[k]) !== norm(wr[k])) z.diff[k] = [norm(pr[k]).slice(0, 40), norm(wr[k]).slice(0, 40)];
    });
    if (String(process.env.S3V_DUMP || '') === String(e.report_id)) {
      const kurz = (c) => ({ vw: c.verfahrenswahl, zv: c.zwei_verfahren, vgl: c.comparison && { b: c.comparison.basis, v: c.comparison.vergleichswert_eur },
        irw: c.vergleichswert_irw && { st: c.vergleichswert_irw.stufe, v: c.vergleichswert_irw.verfuegbar }, avf: c.amtlicher_vergleichsfaktor && c.amtlicher_vergleichsfaktor.verfuegbar,
        rvf: c.register_vergleichsfaktor && c.register_vergleichsfaktor.verfuegbar, fl: c.flaeche && { uk: c.flaeche.uk_herkunft, h: String(c.flaeche.hinweis || '').slice(0, 160) } });
      z.dump = { bericht: kurz(pl.cross_check || {}), vorschau: kurz(wb.cross_check || {}) };
    }
    z.texte =[].concat(v.kennzahlen.map((k) => [k.text, k.weg]), v.verfahren.map((k) => k.text)).flat().filter(Boolean);
  } catch (err) { z.fehler = String(err && err.message || err).slice(0, 160); }
  erg.push(z);
}
if (saldoVor != null) {
  try { const { GeoMapConnector } = await import(S + 'connectors/GeoMapConnector.js'); const nach = await GeoMapConnector.getBalance();
    if (nach != null) erg.push({ kosten_eur: Math.round((saldoVor - nach) * 100) / 100 }); } catch (e) { /* nur Auskunft */ }
}
console.log(JSON.stringify(erg));
process.exit(0);
