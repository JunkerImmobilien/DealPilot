/**
 * BMF-Pipeline-Service V290
 * ─────────────────────────────────────────────────────────────────
 * Orchestriert die 12 Phasen der steuerlichen Immobilienoptimierung:
 *
 *  Phase 1: Eingaben (vom Frontend)
 *  Phase 2: Inventar-Trennung      (KP − Inventar = Immobilien-KP)
 *  Phase 3: Prognose-AK            (Immo-KP + NK)
 *  Phase 4: BMF-Aufteilung         (bmfService.calculateKpa)
 *  Phase 5: 4 Varianten            (Amtlich × 1.0, Konservativ × 0.85, Optimiert × 0.80, Aggressiv × 0.75)
 *  Phase 6: Vertragsstruktur       (intern, kein eigener Output)
 *  Phase 7: NK-Verteilung          (Geb/Boden anteilig, NICHT Inventar)
 *  Phase 8: Finale AK              (Geb-KP + Geb-NK pro Variante)
 *  Phase 9: 15-%-Grenze            (von Gebäude-AK)
 *  Phase 10: AfA-Berechnung        (Gebäude + Inventar getrennt)
 *  Phase 11: Risikoampel           (Score 0=grün, 1-3=gelb, 4+=rot)
 *  Phase 12: Übernehmen            (im Frontend, hier nur Response zurück)
 *
 *  Engine-Version: v290.0.0
 *  Konzept-Doc: /mnt/user-data/outputs/BMF_Konzept_V290.md
 */

const bmfService = require('./bmfService');
const rechenkerne = require('./rechenkerne');   /* v3006d: Gebaeude-AHK aus dem Kern der App */

/* ═══ v1846 · JACOBY NEBEN BMF — ein Rechenkern, eine Zinsquelle ═══════════
 *
 * Marcel am 04.10.2026: „Beide Verfahren nebeneinander … nur wo ein
 * amtlicher Zinssatz (Stufe A/B) vorliegt."
 *
 * Der Jacoby-Kern liegt HIER (jacobyService, CommonJS, am Gutachten auf
 * den Cent geprüft). Der amtliche Zinssatz und die Restnutzungsdauer nach
 * Anlage 2 liegen im Marktbericht-Dienst (Register, ESM). Keines von
 * beidem wird nachgebaut: die Pipeline fragt den Dienst nach Zins und
 * RND und rechnet dann selbst.
 *
 *   > Zwei Dienste, die dieselbe Zahl kennen, laufen auseinander. Einer
 *   > kennt sie, der andere fragt.
 *
 * Der Bodenwert ist DERSELBE wie bei der Arbeitshilfe (Zelle K59, schon
 * anteilig nach MEA). Nur so ist der Vergleich fair: beide Verfahren
 * teilen denselben Kaufpreis um denselben Boden.
 *
 * Fehlt der amtliche Zins (Stufe C/D), gibt es KEINEN Jacoby-Wert — das
 * Verfahren erscheint dann mit dem Grund, nicht mit einer Zahl aus einem
 * gesetzlichen Auffangwert. Kein Verfahren rechnet halb. */
const jacobyService = require('./jacobyService');
const MB_BASE = (process.env.MB_BACKEND_URL || 'http://mb-backend:4000/api/v1/marktbericht').replace(/\/+$/, '');

async function _jacobyBlock(objekt, kaufpreis, bodenwert) {
  const aus = (grund, extra) => Object.assign({ verfuegbar: false, grund: grund }, extra || {});
  if (!(kaufpreis > 0)) return aus('Kein Kaufpreis.');
  if (!(bodenwert >= 0)) return aus('Kein Bodenwert aus der Arbeitshilfe.');
  let z;
  try {
    const r = await fetch(MB_BASE + '/wertparameter/zinssatz', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ object: objekt || {} }),
      signal: AbortSignal.timeout(15000)
    });
    z = await r.json();
  } catch (e) {
    return aus('Der Marktbericht-Dienst war nicht erreichbar: ' + (e.message || e));
  }
  if (!z || !z.verfuegbar) {
    return aus(z && z.grund ? z.grund : 'Kein amtlicher Liegenschaftszinssatz für diesen Ort.',
      { stufe: z && z.stufe, ausschuss: z && z.ausschuss });
  }
  if (!/^[AB]$/.test(String(z.stufe || ''))) {
    return aus('Der Liegenschaftszinssatz liegt nur als Stufe ' + z.stufe
      + ' vor (kein amtlicher Wert). Nach Jacoby wird nur mit amtlichem Zins gerechnet.',
      { stufe: z.stufe, lzs_pct: z.wert_pct, ausschuss: z.ausschuss });
  }
  if (!(z.rnd_jahre > 0)) return aus('Keine Restnutzungsdauer ableitbar (Baujahr/Modernisierung prüfen).',
    { stufe: z.stufe, lzs_pct: z.wert_pct });
  const j = jacobyService.berechne({ kaufpreis: kaufpreis, bodenwert: bodenwert,
    lzs_pct: z.wert_pct, rnd_jahre: z.rnd_jahre });
  if (!j.verfuegbar) return aus(j.hinweis, { stufe: z.stufe, lzs_pct: z.wert_pct, rnd_jahre: z.rnd_jahre });
  return {
    verfuegbar: true,
    verfahren: j.verfahren,
    gebaeudeanteil_prozent: j.gebaeudeanteil_pct,
    bodenanteil_prozent: j.bodenanteil_pct,
    gebaeudewert: j.gebaeudewert_eur,
    bodenwert: j.bodenwert_eur,
    lzs_pct: z.wert_pct, lzs_stufe: z.stufe, lzs_quelle: z.quelle || null,
    ausschuss: z.ausschuss || null, rnd_jahre: z.rnd_jahre, gnd_jahre: z.gnd_jahre || null,
    kapitalisierungsfaktor: j.kapitalisierungsfaktor, diskontierungsfaktor: j.diskontierungsfaktor,
    bodenrestwert: j.bodenrestwert, bereinigter_kaufpreis: j.bereinigter_kaufpreis,
    schritte: j.schritte,
    hinweis: 'Umgekehrte Ertragswertmethode (BFH, Urteil vom 20.09.2022, IX R 12/21). '
           + 'Die Wahl des Verfahrens gegenüber dem Finanzamt muss sachlich begründet '
           + 'werden — beide Wege sind zulässig, keiner ist automatisch der richtige.'
  };
}

const ENGINE_VERSION = 'v290.0.0';

/* v1491 · Marcel 21.09.2026: "vielleicht koennen wir eine vierte Kachel dazu
   nehmen: einmal amtlich nach BMF-Grundlage, dann konservativ mit 15 Prozent,
   dann optimiert mit 20 Prozent und aggressiv mit 25."
   Vorher hiess die unveraenderte BMF-Zahl "Konservativ" - ein Name, der eine
   Haltung behauptet, wo gar keine ist. Die amtliche Aufteilung ist keine
   Variante unter Varianten, sie ist die GRUNDLAGE, von der die anderen drei
   abweichen. Deshalb traegt sie jetzt ihren eigenen Namen, und die drei
   Abweichungen stehen in gleichen Schritten daneben. */
const BODEN_FAKTOREN = {
  amtlich:     1.00,   // BMF-Arbeitshilfe unveraendert
  konservativ: 0.85,   // Boden -15 %
  optimiert:   0.80,   // Boden -20 %
  aggressiv:   0.75    // Boden -25 %
};

// AfA-Satz nach Baujahr (§ 7 Abs. 4 EStG, vereinfacht)
/* hinterland-1 (v6670) · Hinterland an die Arbeitshilfe (KPA G20/K20). BMF-Anleitung „KPA 2 - 2026“ (Stand März 2026)
   S. 2: Ziffer 11 „in der Regel … die gesamte Größe des Grundstücks“; Ziffern 13/14 zweite Teilfläche mit eigenem Wert,
   übergroße Teilflächen „regelmäßig mit 25 Prozent des Bodenrichtwerts“, bebaubare „mit dem vollen Bodenwert“.
   Wert 2 = eigener Wertansatz, sonst Teilfläche → BRW, sonst 25 % BRW. Gleiche Regel: frontend hinterland-vorschlag.js. */
function hinterlandFlaeche2(objekt, brw) {
  const z = (x) => { if (typeof x === 'number') return Number.isFinite(x) ? x : 0;   /* Zahl bleibt Zahl: 5.5 ist kein Tausender */
    const n = Number(String(x == null ? '' : x).replace(/\./g, '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };
  const qm = z(objekt && objekt.hinterland_qm);
  if (!(qm > 0)) return {};
  const eigen = z(objekt.hinterland_eur_qm);
  const art = objekt.hinterland_art || (/^ja$/i.test(String(objekt.hinterland_rentierlich || '')) ? 'verpachtet' : 'garten');
  const w = eigen > 0 ? eigen : (art === 'teilflaeche' ? brw : Math.round(brw * 25) / 100);
  return w > 0 ? { grundstuecksgroesse2: qm, bodenrichtwert2: w } : {};
}

function _afaSatzFromBaujahr(baujahr) {
  if (!baujahr) return 2.0;
  // Neubau ab 2023: 3,0% (§7 IV Nr. 2a)
  if (baujahr >= 2023) return 3.0;
  // Baujahr ≥ 1925: 2,0% linear
  // Baujahr <  1925: 2,5% (Altbau)
  return baujahr >= 1925 ? 2.0 : 2.5;
}

// Grenzsteuersatz für Steuerersparnis-Hochrechnung
const GRENZSTEUER_DEFAULT = 0.4045;

// ─────────────────────────────────────────────────────────────────
// PHASE 2: Inventar-Trennung
// ─────────────────────────────────────────────────────────────────
function _phase2_inventar(inputs) {
  const inv = inputs.inventar || {};
  const kueche      = Number(inv.kueche)      || 0;
  const moebel      = Number(inv.moebel)      || 0;
  const geraete     = Number(inv.geraete)     || 0;
  const pv          = Number(inv.pv)          || 0;
  const stellplatz  = Number(inv.stellplatz)  || 0;
  const sonstiges   = Number(inv.sonstiges)   || 0;

  const inventar_gesamt = kueche + moebel + geraete + pv + stellplatz + sonstiges;
  const kp_brutto = Number(inputs.investition?.kp_brutto) || 0;
  const immobilien_kp = Math.max(0, kp_brutto - inventar_gesamt);

  const warnings = [];
  // Plausibilität: Inventar darf nicht > 15 % vom KP sein (FA-Anhaltspunkt)
  if (kp_brutto > 0 && inventar_gesamt / kp_brutto > 0.15) {
    warnings.push({
      level: 'warn',
      code: 'INVENTAR_HOCH',
      msg: `Inventarwert (${inventar_gesamt} €) entspricht ${(inventar_gesamt / kp_brutto * 100).toFixed(1)}% des Kaufpreises — FA prüft das genau.`
    });
  }

  return {
    inventar_gesamt,
    immobilien_kp,
    aufschluesselung: { kueche, moebel, geraete, pv, stellplatz, sonstiges },
    warnings
  };
}

// ─────────────────────────────────────────────────────────────────
// PHASE 3: Prognose-AK
// ─────────────────────────────────────────────────────────────────
function _phase3_prognoseAk(inputs, phase2) {
  const investition = inputs.investition || {};
  const grest    = Number(investition.gest_e) || 0;
  const notar    = Number(investition.notar_e) || 0;
  const gba      = Number(investition.gba_e) || 0;
  const makler   = Number(investition.makler_e) || 0;
  const ji_sonst = Number(investition.ji_sonst_e) || 0;
  /* v3511 · Kosten der Kaufpreisaufteilung als Anschaffungsnebenkosten (Marcel 16.11.2026: „mit dem Kauf
     verbundene Kosten ... die KPA kommt ja in den Kaufvertrag"). Kommt aus bmf-modal-v292.js (investition.kpa_kosten_e),
     ist 0, wenn das Objekt sie als sofort abziehbar fuehrt. */
  const kpa = Number(investition.kpa_kosten_e) || 0;

  const nk_gesamt = grest + notar + gba + makler + ji_sonst + kpa;
  const prognose_ak = phase2.immobilien_kp + nk_gesamt;

  return {
    immobilien_kp: phase2.immobilien_kp,
    nk_gesamt,
    prognose_ak,
    nk_aufschluesselung: { grest, notar, gba, makler, ji_sonst, kpa }
  };
}

// ─────────────────────────────────────────────────────────────────
// PHASE 4: BMF-Aufteilung via bmfService (LibreOffice)
// ─────────────────────────────────────────────────────────────────
async function _phase4_bmf(inputs, phase3) {
  const objekt = inputs.objekt || {};
  const miete  = inputs.miete  || {};
  const gaa    = inputs.gaa    || {};

  // Adresse zusammensetzen
  const lage = [
    [objekt.str, objekt.hnr].filter(Boolean).join(' '),
    [objekt.plz, objekt.ort].filter(Boolean).join(' ')
  ].filter(Boolean).join(', ');

  // Miete: bei Leerstand aus Marktmiete (€/m² × Wfl); sonst aus NKM
  let miete_monatlich = Number(miete.nkm) || 0;
  if (miete.leerstand || miete_monatlich === 0) {
    const marktmiete_qm = Number(miete.marktmiete_qm) || 0;
    const wfl = Number(objekt.wfl) || 0;
    if (marktmiete_qm > 0 && wfl > 0) {
      miete_monatlich = marktmiete_qm * wfl;
    }
  }

  // BMF braucht Prognose-AK als Kaufpreis (Konzept Phase 3 → 4)
  const bmfInputs = {
    lage,
    grundstuecksart: objekt.objart_bmf || 'Wohnungseigentum [WE]',
    /* v7560 · Gebäudeart nach NHK 2010 (bmfService grundstuecksartVorlage, wie runBmf) */
    nhk_haus: objekt.nhk_haus || '', nhk_geschosse: objekt.nhk_geschosse || '', nhk_dach: objekt.nhk_dach || '',
    zfh: objekt.zfh === true,
    kaufdatum: inputs.investition?.kaufdat || new Date().toISOString().slice(0, 10),
    kaufpreis: phase3.prognose_ak,   // ← KRITISCH: Prognose-AK statt KP-brutto
    baujahr: Number(objekt.baujahr) || 0,
    wohnflaeche: Number(objekt.wfl) || 0,
    grundstuecksgroesse: Number(objekt.gsfl) || 0,
    bodenrichtwert: Number(gaa.brw_user || objekt.brw) || 0,
    /* hinterland-1 (v6670) · Hinterland als zweite Teilflaeche (KPA G20/K20), Regel wie
       frontend/js/hinterland-vorschlag.js bmfFlaeche2 (Anleitung KPA 2026, Ziffern 11, 13/14) */
    ...hinterlandFlaeche2(objekt, Number(gaa.brw_user || objekt.brw) || 0),
    /* V292.6.7-pipeline-mea: MEA-Anteil aus objekt.mea (war hardcoded 0 → negativer Gebäudeanteil!)
     * objekt.mea ist Prozent (z.B. 7.06) → Zähler 706 bei Nenner 10000.
     * Bei leer/0 → 1000/1000 (=100%, kein WE-Anteil). */
    mea_zaehler: (function(){
      var pct = Number(String(objekt.mea || '').replace(',', '.')) || 0;
      return pct > 0 ? Math.round(pct * 100) : 1000;
    })(),
    mea_nenner: (function(){
      var pct = Number(String(objekt.mea || '').replace(',', '.')) || 0;
      return pct > 0 ? 10000 : 1000;
    })(),
    miete_bekannt: miete_monatlich > 0 ? 'Ja' : 'Nein',
    miete_monatlich,
    /* v7560 · DER VERGLEICHSFAKTOR KAM IN DER PIPELINE NIE AN. Hier stand
       `gaa.vergleichsmiete_low ? 'Ja' : 'Nein'` - ein Feld bmf_vm_low gibt es im Fenster nicht,
       und der Faktor selbst (KPA G28) fehlte. runBmf (Schritt 2) schickt bmf_vergl als
       Vergleichsfaktor mit Bezugsmassstab Wohnflaeche: dann rechnet die Arbeitshilfe das
       Vergleichswertverfahren (Anleitung Anhang I), Schritt 3/4/5 rechneten Ertrags-/Sachwert.
       Gemessen 12.12.2026 mit tools/bmf-rechner-pruefen.mjs (Anleitung I). Jetzt wie runBmf. */
    ...(Number(gaa.vergleichsfaktor) > 0
        ? { vergleichsfaktor_vorhanden: 'Ja', vergleichsfaktor: Number(gaa.vergleichsfaktor), bezugsmassstab: 'Wohn- bzw. Nutzfläche' }
        : { vergleichsfaktor_vorhanden: 'Nein' }),
    regionalfaktor: 1,
    sachwertfaktor: Number(gaa.sachwertfaktor) || 1,
    /* v1846 · Der Zins kam bis hierher NIE an — das Modal schickte ihn als
       Sachwertfaktor (siehe bmf-modal-v292.js). Zelle K37 blieb leer, die
       Arbeitshilfe nahm ihren Modellwert. Leer bleibt erlaubt: dann gilt
       weiter der Modellwert, und das ist die richtige Vorgabe. */
    ...(Number(gaa.liegenschaftszinssatz) > 0
        ? { liegenschaftszinssatz: Number(gaa.liegenschaftszinssatz) } : {}),
    /* v2260 · Modernisierung wie im amtlichen Lauf (/bmf/aufteilung). Ohne
       sie rechnete die Arbeitshilfe hier ein unmodernisiertes Gebaeude und
       der Reiter 3 zeigte einen anderen Gebaeudeanteil als der Reiter
       Bodenabschlag (Ravensberger Weg 38: 74,57 statt 74,82 %). Fehlt ein
       Feld, gilt wie bisher der Vorgabewert der Arbeitshilfe. */
    /* v3510 · Garagen (KPA G13) und Wohneinheiten (KPA G42) wie runBmf (v3345). Ohne sie
       rechnete die Pipeline ein MFH ohne Verwaltungs-/Instandhaltungskosten je Einheit und
       ohne Garagen - Andersenweg 3 (6 WE, 6 Garagen): 61,25 statt 58,45 % (Vorlage Maerz 2026).
       Wohneinheiten nur bei MFH / gemischt genutzt; bei WE und EFH fuellt die Vorlage selbst. */
    ...(parseInt(objekt.garagen, 10) > 0 ? { garagen: parseInt(objekt.garagen, 10) } : {}),
    ...((function () {
      const art = String(objekt.objart_bmf || '');
      const n = parseInt(objekt.einheiten, 10);
      return (/Mietwohngrundst|gemischt genutzt/.test(art) && !/^Teileigentum/.test(art) && n > 0)
        ? { wohneinheiten: n } : {};
    })()),
    ...['mod_dach', 'mod_fenster', 'mod_leitungen', 'mod_heizung', 'mod_waermedaemmung',
        'mod_baeder', 'mod_innenausbau', 'mod_grundriss'].reduce((o, k) => {
      if (objekt[k]) o[k] = String(objekt[k]);
      return o;
    }, {})
  };

  // Pflichtfelder validieren (Backend-Service erwartet sie)
  const required = ['lage', 'kaufpreis', 'baujahr', 'wohnflaeche'];
  const missing = required.filter(k => !bmfInputs[k] || bmfInputs[k] === 0);
  if (missing.length) {
    return {
      _error: true,
      _missing: missing,
      _msg: `BMF-Pflichtfelder fehlen: ${missing.join(', ')}`
    };
  }

  // BMF-Backend aufrufen
  const bmfResult = await bmfService.calculateKpa(bmfInputs, { includeFile: false });
  const r = bmfResult.results || {};

  /* v2213b · Der Kern (LibreOffice-Arbeitshilfe) meldet fehlende Eingaben als
     Fehlerwert ({error:'#VALUE!'}). Bis hier wurde das Objekt als „Gebaeudeanteil"
     weitergereicht -> null-Varianten, toFixed-Absturz im Fenster. Gemessen an
     2026-1082 (ETW ohne Grundstuecksflaeche, Bodenrichtwert, MEA). */
  const _gaRoh = r.gebaeudeanteil_prozent?.value;
  if (_gaRoh != null && typeof _gaRoh !== 'number') {
    const fehlt = [];
    if (!(Number(bmfInputs.grundstuecksgroesse) > 0)) fehlt.push('Grundstücksfläche');
    if (!(Number(bmfInputs.bodenrichtwert) > 0)) fehlt.push('Bodenrichtwert');
    if (/WE|wohnungseigentum/i.test(String(bmfInputs.grundstuecksart || '')) && !(Number(bmfInputs.mea_zaehler || bmfInputs.mea) > 0)) fehlt.push('Miteigentumsanteil');
    return { _error: true, _missing: fehlt,
      _msg: 'Die BMF-Arbeitshilfe liefert für diese Eingaben kein Ergebnis' + (fehlt.length ? ' — es fehlt: ' + fehlt.join(', ') : '') + '.' };
  }
  // Werte extrahieren — Service liefert nur gebaeudeanteil_prozent
  const gebaeude_pct = r.gebaeudeanteil_prozent?.value ?? 80;
  const boden_pct = 100 - gebaeude_pct;

  const gebaeudewert = r.gebaeude_wert?.value ?? 0;
  const bodenwert    = r.bodenwert?.value ?? 0;

  // Verfahren inferieren — der maßgebende Verkehrswert nähert sich am stärksten an einem der drei
  let verfahren = 'unknown';
  const massgebend = r.massgebender_verkehrswert?.value ?? 0;
  if (massgebend > 0) {
    const candidates = [
      { name: 'ertragswert',   val: r.ertragswert?.value ?? 0 },
      { name: 'sachwert',      val: r.sachwert_marktangepasst?.value ?? r.sachwert_vorlaeufig?.value ?? 0 },
      { name: 'vergleichswert', val: r.vergleichswert?.value ?? 0 }
    ];
    const closest = candidates.reduce((best, c) => {
      const d = Math.abs(c.val - massgebend);
      return d < best.d ? { name: c.name, d } : best;
    }, { name: 'unknown', d: Infinity });
    verfahren = closest.name;
  }

  /* v1846 · Jacoby neben BMF — mit DEMSELBEN Bodenwert (K59). Erst nach
     der Arbeitshilfe, weil der Bodenwert von ihr kommt; ein Fehler hier
     darf die Arbeitshilfe nicht mitreissen, deshalb in eigenem try. */
  let jacoby;
  /* v2260 · Jacoby bekommt den Kaufpreis OHNE Nebenkosten (Vertrag von
     jacobyService.berechne: „kaufpreis = Kaufpreis OHNE Erwerbsnebenkosten").
     Hier ging die Prognose-AK hinein (Kaufpreis + Nebenkosten), Schritt 1
     hiess „Kaufpreis ohne Nebenkosten" und zeigte 1.242.728 statt 1.240.000 EUR
     (Ravensberger Weg 38). Die Methode stellt den gezahlten PREIS dem
     Ertragswert gegenueber und zieht den Bodenwert (Marktwert) ab; die
     Erwerbsnebenkosten sind kein Teil davon. Sie werden erst danach nach dem
     ermittelten Verhaeltnis verteilt - wie bei der Arbeitshilfe. Inventar ist
     ebenfalls nicht enthalten (immobilien_kp = Kaufpreis - Inventar). */
  try { jacoby = await _jacobyBlock(objekt, Number(phase3.immobilien_kp), Number(bodenwert)); }
  catch (e) { jacoby = { verfuegbar: false, grund: 'Jacoby nicht gerechnet: ' + (e.message || e) }; }

  /* v2213 · Ein Gebaeudeanteil ausserhalb 0-100 % ist kein Ergebnis. Gemessen
     14.10.2026 an 2026-1056 (MFH Bj 1905, NKM "710 Euro" fuer 5 WE): der
     Gebaeudeertrag wird negativ, die Arbeitshilfe meldete -96,6 %, und die
     Uebernahme schrieb ihn ins Objekt. Der Kern bleibt unangetastet - hier
     wird es nur benannt; die Uebernahme sperrt (bmf-modal-v292.js). */
  const unplausibel = !(gebaeude_pct > 0 && gebaeude_pct < 100);
  const _warnungen = (bmfResult.warnings || []).slice();
  if (unplausibel) {
    _warnungen.push('Gebäudeanteil ' + Number(gebaeude_pct).toFixed(1) + ' % ist nicht plausibel: Der Bodenwert ('
      + Math.round(bodenwert).toLocaleString('de-DE') + ' €) übersteigt den Wert des bebauten Grundstücks oder der Gebäudeertrag ist negativ. '
      + 'Miete, Baujahr und Bodenrichtwert prüfen; sonst ist ein Gutachten zur Kaufpreisaufteilung nötig.');
  }

  return {
    unplausibel,
    bodenwert,
    gebaeudewert,
    bodenanteil_prozent: boden_pct,
    gebaeudeanteil_prozent: gebaeude_pct,
    verfahren,
    jacoby,
    massgebender_verkehrswert: massgebend,
    fiktives_baujahr: r.fiktives_baujahr?.value ?? null,
    warnings: _warnungen
  };
}

// ─────────────────────────────────────────────────────────────────
// PHASE 5: 3 Vertragsvarianten generieren
// ─────────────────────────────────────────────────────────────────
function _phase5_varianten(phase2, phase4) {
  const immoKp = phase2.immobilien_kp;
  const bmfBodenPct = phase4.bodenanteil_prozent;

  const result = {};
  for (const [name, faktor] of Object.entries(BODEN_FAKTOREN)) {
    const boden_pct = bmfBodenPct * faktor;
    const gebaeude_pct = 100 - boden_pct;

    result[name] = {
      faktor,
      gebaeude_pct: Number(gebaeude_pct.toFixed(2)),
      boden_pct:    Number(boden_pct.toFixed(2)),
      gebaeude_eur_vertrag: Math.round(immoKp * gebaeude_pct / 100),
      boden_eur_vertrag:    Math.round(immoKp * boden_pct / 100)
    };
  }
  return result;
}

// ─────────────────────────────────────────────────────────────────
// PHASE 7: NK-Verteilung pro Variante (Geb/Boden, NICHT Inventar)
// ─────────────────────────────────────────────────────────────────
/* v3006d · Gebaeude-AHK aus dem Kern der App (DealKpis.gebaeudeAhk, wie calc.js, BMF-Fenster
   und Kaufpreisaufteilung). Bis v3006c verteilte diese Phase ALLE Nebenkosten auf Gebaeude und
   Boden - auch den Teil, der auf das Inventar entfaellt - und rundete auf ganze Euro; die
   Grundschuld (Finanzierungskosten) lief als Anschaffungskosten mit. Jetzt: Grunderwerbsteuer
   nur aufs Grundstueck, die uebrigen Nebenkosten im Verhaeltnis der Kaufpreisanteile auch aufs
   Inventar, Grundschuld (investition.gs_kosten_ak) heraus, ungerundet. */
function _ahkKern(inputs, phase2, phase3, gebPct) {
  const inv = inputs.investition || {};
  return rechenkerne.gebaeudeAhk({
    kp: Number(inv.kp_brutto) || 0, nk: phase3.nk_gesamt, nkNurImmo: phase3.nk_aufschluesselung.grest,
    nkAbzug: Number(inv.gs_kosten_ak) || 0, gebAntPct: gebPct, inventar: phase2.inventar_gesamt
  });
}
function _phase7_nkVerteilung(phase3, phase5, phase2, inputs) {
  const result = {};
  for (const [name, v] of Object.entries(phase5)) {
    const k = _ahkKern(inputs, phase2, phase3, v.gebaeude_pct);
    result[name] = {
      geb_nk:   k.nkGeb,
      boden_nk: k.nkImmo - k.nkGeb,
      inv_nk:   k.nkInv,
      _kern:    k
    };
  }
  return result;
}

// ─────────────────────────────────────────────────────────────────
// PHASE 8: Finale Anschaffungskosten
// ─────────────────────────────────────────────────────────────────
function _phase8_finaleAk(phase2, phase5, phase7) {
  const result = {};
  for (const name of Object.keys(phase5)) {
    const v = phase5[name];
    const nk = phase7[name];
    const k = nk._kern;   /* v3006d */
    result[name] = {
      gebaeude_ak: k.gebAhk,
      boden_ak:    (k.kpOhneInv - k.gebKp) + nk.boden_nk,
      inventar_ak: k.invAk
    };
  }
  return result;
}

// ─────────────────────────────────────────────────────────────────
// PHASE 9: 15-%-Grenze von Gebäude-AK (§ 6 Abs. 1 Nr. 1a EStG)
// ─────────────────────────────────────────────────────────────────
function _phase9_15pct(phase8, inputs) {
  const geplant = Number(inputs.renovierung?.san_geplant_3j) || 0;
  /* v7560 · § 6 Abs. 1 Nr. 1a EStG zaehlt die Aufwendungen OHNE Umsatzsteuer. Hier stand der
     Bruttobetrag gegen die Grenze - die Anzeige (bmf-modal.js _bmfG15, Schritt 3 sanAn) rechnete
     schon netto, nur Status und Risikoampel (Phase 11) nicht: 120.000 € brutto (100.840 netto)
     gegen 103.114 € Grenze hiess hier „ueberschritten“, im Fenster „unter der Grenze“.
     `geplant` bleibt der Bruttobetrag (Anzeige-Rueckfall in bmf-modal-v292.js). */
  const ust = String(inputs.renovierung?.san_ust || 'brutto');
  const geplant_netto = ust === 'netto' ? geplant : geplant / 1.19;
  const result = {};
  for (const name of Object.keys(phase8)) {
    const ak = phase8[name];
    const max = Math.round(ak.gebaeude_ak * 0.15);
    const puffer = max - geplant_netto;
    let status = 'puffer';
    if (puffer < 0) status = 'ueberschritten';
    else if (puffer < max * 0.10) status = 'eng';
    result[name] = { max, geplant, geplant_netto: Math.round(geplant_netto), puffer: Math.round(puffer), status };
  }
  return result;
}

// ─────────────────────────────────────────────────────────────────
// PHASE 10: AfA-Berechnung (Gebäude + Inventar getrennt)
// ─────────────────────────────────────────────────────────────────
function _phase10_afa(inputs, phase2, phase8) {
  const baujahr = Number(inputs.objekt?.baujahr) || 0;
  const afa_satz_pct = _afaSatzFromBaujahr(baujahr);

  const inventar_jahre = Number(inputs.renovierung?.moebl_verteilung_jahre) || 10;
  /* v3006d · Inventar-AfA auf das Inventar MIT seinem Anteil an den Nebenkosten (wie tax.js v3006b) */
  const _ersteVariante = Object.keys(phase8)[0];
  const _invAk = _ersteVariante ? phase8[_ersteVariante].inventar_ak : phase2.inventar_gesamt;
  const inventar_afa_jahr = inventar_jahre > 0
    ? Math.round(_invAk / inventar_jahre)
    : 0;

  const result = {};
  for (const name of Object.keys(phase8)) {
    const ak = phase8[name];
    const afa_basis = ak.gebaeude_ak;
    const afa_jahr = Math.round(afa_basis * afa_satz_pct / 100);
    const afa_summe = afa_jahr + inventar_afa_jahr;
    result[name] = {
      afa_satz_pct,
      afa_basis,
      afa_jahr,
      inventar_afa_jahr,
      inventar_afa_jahre: inventar_jahre,
      afa_summe_jahr: afa_summe,
      steuerersparnis_jahr: Math.round(afa_summe * GRENZSTEUER_DEFAULT)
    };
  }
  return result;
}

// ─────────────────────────────────────────────────────────────────
// PHASE 11: Risikoampel (Score-basiert nach Konzept-Doc Kapitel 7)
// ─────────────────────────────────────────────────────────────────
function _phase11_risiko(phase2, phase4, phase5, phase8, phase9, inputs) {
  const kpBrutto = Number(inputs.investition?.kp_brutto) || 0;
  const inventarPct = kpBrutto > 0 ? (phase2.inventar_gesamt / kpBrutto * 100) : 0;
  const bmfBodenPct = phase4.bodenanteil_prozent;

  const result = {};
  for (const name of Object.keys(phase5)) {
    let score = 0;
    const begruendungen = [];

    // Faktor 1: Variant-Typ
    /* v1491: vier Stufen - die amtliche Zahl traegt kein Eigenrisiko. */
    if (name === 'konservativ') {
      score += 1;
      begruendungen.push('Konservative Aufteilung (Boden −15 %)');
    } else if (name === 'optimiert') {
      score += 2;
      begruendungen.push('Optimierte Aufteilung (Boden −20 %)');
    } else if (name === 'aggressiv') {
      score += 3;
      begruendungen.push('Aggressive Aufteilung (Boden −25 %)');
    }

    // Faktor 2: Inventar-Plausibilität
    if (inventarPct > 10) {
      score += 2;
      begruendungen.push(`Inventarwert hoch (${inventarPct.toFixed(1)}% des KP) — FA-Anhaltspunkt`);
    } else if (inventarPct > 5) {
      score += 1;
      begruendungen.push(`Inventarwert erklärungsbedürftig (${inventarPct.toFixed(1)}% des KP)`);
    }

    // Faktor 3: 15-%-Grenze
    const grenze = phase9[name];
    if (grenze.status === 'ueberschritten') {
      score += 3;
      begruendungen.push('15-%-Grenze überschritten — Sanierungen als anschaffungsnahe HK behandelt');
    } else if (grenze.status === 'eng') {
      score += 1;
      begruendungen.push('15-%-Grenze knapp (< 10 % Puffer)');
    }

    // Faktor 4: Abweichung von BMF
    const v = phase5[name];
    /* v7560 · Abweichung aus dem Faktor der Variante, nicht aus dem auf zwei Stellen gerundeten boden_pct:
       sonst zaehlte der Abschlag von genau 20 % (Optimiert) je nach Bodenanteil mal als „> 20 %“ und mal nicht
       (MFH-Prueffall 30,43 % -> 24,34 %: 20,01 %). Gemessen mit tools/bmf-rechner-pruefen.mjs. */
    const faktor = (BODEN_FAKTOREN[name] != null) ? BODEN_FAKTOREN[name] : (bmfBodenPct > 0 ? v.boden_pct / bmfBodenPct : 1);
    const abwPct = Math.round(Math.abs(1 - faktor) * 10000) / 100;
    if (abwPct > 30) {
      score += 2;
      begruendungen.push(`Bodenabweichung > 30 % von BMF`);
    } else if (abwPct > 20) {
      score += 1;
      begruendungen.push(`Bodenabweichung > 20 % von BMF`);
    }

    // Score → Ampel
    let ampel = 'gruen';
    if (score >= 4) ampel = 'rot';
    else if (score >= 1) ampel = 'gelb';

    if (begruendungen.length === 0) {
      begruendungen.push('Aufteilung entspricht BMF-Referenz — FA-konform, niedriges Risiko.');
    }

    result[name] = { ampel, score, begruendungen };
  }
  return result;
}

// ─────────────────────────────────────────────────────────────────
// HAUPT-PIPELINE
// ─────────────────────────────────────────────────────────────────
async function runPipeline(rawInputs) {
  const inputs = rawInputs.phase1_inputs || rawInputs;

  // Validate top-level
  if (!inputs.objekt) throw _err('PIPELINE_INVALID_INPUT', 'phase1_inputs.objekt fehlt');
  if (!inputs.investition) throw _err('PIPELINE_INVALID_INPUT', 'phase1_inputs.investition fehlt');

  // Phase 2: Inventar-Trennung
  const phase2 = _phase2_inventar(inputs);

  // Phase 3: Prognose-AK
  const phase3 = _phase3_prognoseAk(inputs, phase2);

  // Phase 4: BMF-Aufteilung (LibreOffice — Bottleneck)
  const phase4 = await _phase4_bmf(inputs, phase3);
  if (phase4._error) {
    return {
      ok: false,
      error: phase4._msg,
      missing: phase4._missing,
      phase2_inventar: phase2,
      phase3_prognose_ak: phase3
    };
  }

  // Phase 5: 3 Vertragsvarianten
  const phase5 = _phase5_varianten(phase2, phase4);

  // Phase 7: NK-Verteilung
  const phase7 = _phase7_nkVerteilung(phase3, phase5, phase2, inputs);   /* v3006d */

  // Phase 8: Finale AK
  const phase8 = _phase8_finaleAk(phase2, phase5, phase7);

  // Phase 9: 15-%-Grenze
  const phase9 = _phase9_15pct(phase8, inputs);

  // Phase 10: AfA
  const phase10 = _phase10_afa(inputs, phase2, phase8);

  // Phase 11: Risikoampel
  const phase11 = _phase11_risiko(phase2, phase4, phase5, phase8, phase9, inputs);

  return {
    ok: true,
    phase2_inventar: phase2,
    phase3_prognose_ak: phase3,
    phase4_bmf: phase4,
    phase5_varianten: phase5,
    phase7_nk_verteilung: phase7,
    phase8_finale_ak: phase8,
    phase9_15pct: phase9,
    phase10_afa: phase10,
    phase11_risiko: phase11,
    meta: {
      calculated_at: new Date().toISOString(),
      engine_version: ENGINE_VERSION,
      bmf_template_version: bmfService.TEMPLATE_VERSION   /* v3400 */
    }
  };
}

function _err(code, message) {
  const e = new Error(message);
  e.code = code;
  return e;
}

// ─────────────────────────────────────────────────────────────────
// SelfTest mit dem Konzept-Doc-Beispiel (Sachsenstr 16, Herford)
// ─────────────────────────────────────────────────────────────────
async function selfTest() {
  const inputs = {
    phase1_inputs: {
      objekt: {
        plz: '32602', ort: 'Herford', str: 'Sachsenstr', hnr: '16',
        objart_bmf: 'Wohnungseigentum [WE]',
        wfl: 95, baujahr: 1994, gsfl: 1570, brw: 160
      },
      investition: {
        kp_brutto: 180000,
        gest_e: 11700, notar_e: 3960, gba_e: 0, makler_e: 0, ji_sonst_e: 0,
        kaufdat: '2026-04-01'
      },
      inventar: {
        kueche: 7000, moebel: 0, geraete: 0, pv: 0, stellplatz: 0, sonstiges: 0
      },
      renovierung: {
        san_geplant_3j: 10000,
        moebl_verteilung_jahre: 10
      },
      miete: {
        nkm: 748.80,
        marktmiete_qm: 9.50,
        leerstand: false
      },
      gaa: {}
    }
  };

  const result = await runPipeline(inputs);
  return { inputs_received: inputs, result };
}

module.exports = {
  runPipeline,
  selfTest,
  BODEN_FAKTOREN,
  ENGINE_VERSION,
  hinterlandFlaeche2   /* hinterland-1 · fuer den Pruefer */
};
