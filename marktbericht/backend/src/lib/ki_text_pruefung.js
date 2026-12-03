/* ══ v2670 · KI-TEXT: ZAHLEN FERTIG RECHNEN, DANACH NACHPRUEFEN ════════════════
   Gemessen an Bericht 330 (Bismarckstr. 27, Detmold, 21.10.2026):
     - „Der Kaufpreis liegt 58,6 Prozent ueber der Marktpreisindikation" (richtig)
       und zwei Saetze spaeter „Die Marktpreisindikation liegt knapp 60 Prozent
       unter dem Kaufpreis" (falsch: 725.000 / 1.150.000 = 37 Prozent darunter).
       Das Modell hat die Bezugsgroesse gewechselt und die Zahl behalten.
     - „beruecksichtigt vier leerstehende Wohnungen" - leer sind 2 (n_leer);
       die 4 sind die Wohnungen mit Ist-Miete UEBER dem Band (n_oben).
     - „Ertrags- und Sachwerte sind in dieser Berichtsstufe nicht enthalten" -
       der Ertragswert stand im Bericht (kapitelD las ein Feld, das es nicht gibt).
   Grundsatz (Dateien/DealPilot_ImmoWertV_Claude_Prompt.md): die KI wertet
   GEPRUEFTE Berechnungen sprachlich aus, sie rechnet nicht selbst. Deshalb:
     (a) textFakten() rechnet jedes Verhaeltnis in BEIDE Richtungen und jede
         Zaehlung vorab und benennt sie eindeutig;
     (b) pruefeText() haelt den fertigen Text dagegen - deterministisch, ohne
         Modell. Was nicht stimmt, wird neu erzeugt oder entfernt.
   Der Pruefer kennt nur Aussagen, die er sicher zuordnen kann (Prozent + Richtung
   + zwei benannte Groessen; Zaehlwort + leer/Band). Alles andere laesst er stehen:
   eine Nachpruefung, die gute Saetze streicht, waere die naechste Fehlerquelle. */

const ZAHLWORT = { ein: 1, eine: 1, einer: 1, einen: 1, eines: 1, zwei: 2, drei: 3, vier: 4, 'fünf': 5, fuenf: 5,
  sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, elf: 11, 'zwölf': 12, zwoelf: 12 };
const ZAHL_RE = '(\\d{1,3}|ein|eine|einer|einen|zwei|drei|vier|fünf|fuenf|sechs|sieben|acht|neun|zehn|elf|zwölf|zwoelf)';

/* Reihenfolge zaehlt: die laengere Bezeichnung zuerst. */
const GROESSEN = [
  { k: 'mpi', re: /Marktpreisindikation|Marktwertindikation|Wertindikation|Marktwert(?!e)|(?<![A-Za-zäöüß])Indikation/gi, name: 'Marktpreisindikation' },
  { k: 'kaufpreis', re: /Kaufpreis(?!faktor|niveau|e\b)(?:forderung|es|s)?/gi, name: 'Kaufpreis' },
  { k: 'ertragswert', re: /Ertragswert/gi, name: 'Ertragswert' },
  { k: 'sachwert', re: /Sachwert(?!faktor)/gi, name: 'Sachwert' },
  { k: 'vergleichswert', re: /Vergleichswert/gi, name: 'Vergleichswert' },
];
const NAME = Object.fromEntries(GROESSEN.map((g) => [g.k, g.name]));

const num = (x) => { const n = Number(x); return Number.isFinite(n) && n > 0 ? n : null; };
const r1 = (x) => Math.round(x * 10) / 10;
const de1 = (x) => x.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export function textFakten(p) {
  p = p || {};
  const mv = (p.valuation && p.valuation.market_value) || {};
  const cc = p.cross_check || {};
  const im = !cc.nicht_im_umfang;
  const ew = im && cc.ertragswert && cc.ertragswert.available ? cc.ertragswert : null;
  const sw = im && cc.sachwert && cc.sachwert.available ? cc.sachwert : null;
  const vw = im && cc.vergleichswert_irw && cc.vergleichswert_irw.verfuegbar ? cc.vergleichswert_irw : null;
  const werte = {
    kaufpreis: num(p.ref && p.ref.purchase_price),
    mpi: num(mv.estimated),
    ertragswert: ew ? num(ew.value_eur ?? ew.wert ?? ew.ertragswert_eur) : null,
    sachwert: sw ? num(sw.value_eur ?? sw.wert ?? sw.sachwert_eur) : null,
    vergleichswert: vw ? num(vw.vergleichswert_eur) : null,
  };
  /* v3242 · Stufe M: fuehrt der Vergleichswert aus Angebotspreisen (ETW ohne amtliche Grundlage), ist er
     dieselbe Zahl wie die Marktpreisindikation - als Vergleichswert benannt, damit Kopfzahl und Text
     ihn als fuehrenden Wert pruefen. */
  const _vwa = cc.verfahrenswahl || {};
  if (im && !werte.vergleichswert && _vwa.verfahren === 'vergleichswert' && _vwa.basis === 'angebote'
      && cc.comparison && cc.comparison.basis === 'angebote') {
    werte.vergleichswert = num(cc.comparison.vergleichswert_eur);
  }
  /* verhaeltnis[a][b] = (a / b - 1) * 100: „a liegt X % ueber/unter b". */
  const verhaeltnis = {};
  const keys = Object.keys(werte).filter((k) => werte[k]);
  for (const a of keys) for (const b of keys) if (a !== b) {
    (verhaeltnis[a] = verhaeltnis[a] || {})[b] = r1((werte[a] / werte[b] - 1) * 100);
  }
  const mh = (ew && ew.miete_herkunft) || {};
  const bog = (ew && ew.miete_bog) || {};
  const ganz = (x) => (Number.isFinite(Number(x)) && x !== null && x !== '' ? Number(x) : null);
  const zaehl = {
    anzahl_wohnungen: ganz(p.ref && p.ref.units),
    anzahl_leer: ew ? ganz(mh.n_leer) ?? 0 : null,
    anzahl_ueber_band: ew ? ganz(mh.n_oben) : null,
    anzahl_unter_band: ew ? ganz(mh.n_unten) : null,
    anzahl_im_band: ew ? ganz(mh.n_band) : null,
    anzahl_ohne_restlaufzeit: ew ? ganz(bog.n_offen) : null,
  };
  /* v2990 · Bodenwert ohne Groessenanpassung: keine Wertung „konservativ" (s. pruefeText 5) */
  const bodenwert_nicht_angepasst = !!(im && cc.flaeche && cc.flaeche.erheblich && cc.flaeche.bodenwert_nicht_angepasst);
  /* v3207 · Kopfzahl des Berichts = Wert des fuehrenden Verfahrens. Gemessen an Bericht 549
     (Westerfeldstr. 140): Kopf „Marktwert-Indikation 735.000 € (Ertragswert)", Text „mit einem
     Marktwert von 875.000 € geschaetzt" - die KI nannte die Angebotsindikation Marktwert. */
  const vf = cc.verfahrenswahl && cc.verfahrenswahl.verfahren;
  const fuehrend = vf && werte[vf] ? vf : null;
  const kopfwert = fuehrend ? werte[fuehrend] : werte.mpi;
  /* bb6 · Marcel 26.11.2026: „Verkehrswert, wenn das auch so angegeben ist nach ImmoWertV."
     Nur Stufe 3 mit amtlich gerechnetem fuehrendem Verfahren: Ertragswert nicht vorlaeufig (boG offen) und
     mit amtlichem Liegenschaftszins (Stufe A), Sachwert marktangepasst (nicht vorlaeufig), Vergleichswert
     aus amtlicher Grundlage (nicht aus Angeboten). Sonst „Wertindikation", bei Angeboten „Marktpreisindikation". */
  const stufe3 = Number(p.ref && p.ref.wert_stufe) >= 3;
  const lzsA = String((cc.assumptions && cc.assumptions.liegenschaftszins_stufe) || '').toUpperCase() === 'A';
  const vorlaeufig = fuehrend === 'ertragswert' ? !!(ew && (ew.vorlaeufig_vor_bog || ew.vorlaeufig)) || !lzsA
    : fuehrend === 'sachwert' ? !!(sw && sw.vorlaeufig)
    : fuehrend === 'vergleichswert' ? !!(_vwa.basis === 'angebote' || (cc.comparison && cc.comparison.basis === 'angebote'))
    : true;
  const verkehrswert = !!(stufe3 && fuehrend && !vorlaeufig);
  const kopfbegriff = !fuehrend ? 'Marktpreisindikation'
    : verkehrswert ? 'Verkehrswert'
    : (fuehrend === 'ertragswert' && ew && ew.vorlaeufig_vor_bog) ? 'vorläufiger Ertragswert'
    : 'Wertindikation aus dem ' + NAME[fuehrend];
  return { werte, verhaeltnis, zaehl, ertragswert_im_umfang: !!ew, sachwert_im_umfang: !!sw, bodenwert_nicht_angepasst, fuehrend, kopfwert,
    verkehrswert, kopfbegriff, kauf_qm: kaufQmWerte(p.marktkontext) };
}

/* ══ v5950 · KAUFPREIS JE M² IST KEINE MIETE ═════════════════════════════════
   Gemessen an Bericht 90 (Prod, Am Markt 9, Kabelsketal, Stufe 2, 03.12.2026):
   „Das Mietniveau für vergleichbare Bestandswohnungen wird mit 1.411,84 Euro je
   Quadratmeter bei 25 vermieteten Wohnungen dokumentiert". 1.411,84 ist
   payload.marktkontext.vermietung.vermietet_median_sqm, der Median der KAUF-
   Angebotspreise je m² vermieteter Wohnungen (MarktkontextService: offerType
   'Kauf', analyzedField 'PREISPROQM'). Der Prompt nannte die Zahl nur
   „vermietete Wohnungen liegen bei … EUR/m2", das Modell machte eine Miete daraus.
   Alle Werte des Wohn-Marktkontexts (Basis, vermietet, frei, Energieklassen,
   Erbbaurecht) und im Gewerbe die Kauf-Klasse sind Kaufpreise. Die Gewerbe-
   MIETE (mk.miete) gehoert ausdruecklich nicht dazu. */
export function kaufQmWerte(mk) {
  if (!mk || typeof mk !== 'object') return [];
  const out = [];
  const dazu = (wert, name) => { const n = num(wert); if (n && n >= 100) out.push({ wert: n, name }); };
  if (mk.segment === 'gewerbe') {
    if (mk.kauf) { dazu(mk.kauf.klasse_median_sqm, 'Kaufpreisniveau der eigenen Gewerbeklasse'); dazu(mk.kauf.markt_median_sqm, 'Kaufpreisniveau des Gewerbemarkts'); }
    return out;
  }
  dazu(mk.basis_median_sqm, 'Kaufpreisniveau aller Wohnungen');
  if (mk.vermietung) { dazu(mk.vermietung.vermietet_median_sqm, 'Kaufpreisniveau vermieteter Wohnungen'); dazu(mk.vermietung.frei_median_sqm, 'Kaufpreisniveau freier Wohnungen'); }
  if (mk.energie) {
    dazu(mk.energie.gut_median_sqm, 'Kaufpreisniveau Energieklassen A bis C');
    dazu(mk.energie.mittel_median_sqm, 'Kaufpreisniveau Energieklassen D bis E');
    dazu(mk.energie.schlecht_median_sqm, 'Kaufpreisniveau Energieklassen F bis H');
  }
  if (mk.erbbau_markt) dazu(mk.erbbau_markt.median_sqm, 'Kaufpreisniveau von Erbbaurechts-Angeboten');
  return out;
}

/* Zahlen in deutscher Schreibweise aus einem Satz: „1.411,84", „1.412", „1411,84". */
function zahlenImSatz(t) {
  const out = [];
  const re = /(?<![\d.,])(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?(?![\d])/g;
  let m;
  while ((m = re.exec(t))) out.push(Number(m[1].replace(/\./g, '') + (m[2] ? '.' + m[2] : '')));
  return out;
}
const MIET_WORT = /(?<![A-Za-zäöüß])(Mietniveau|Mietpreis\w*|Miete|Mieten|Mietwert\w*|Kaltmiete\w*|Marktmiete\w*|Vergleichsmiete\w*|Mieth[öo]he\w*)(?![A-Za-zäöüß])/i;
const KAUF_WORT = /Kauf|Angebotspreis|Quadratmeterpreis|Verkaufspreis|(?<![A-Za-zäöüß])angeboten(?![A-Za-zäöüß])/i;

/* Benannte Pruefzahlen fuer den Prompt: kaufpreis_ueber_mpi_pct = 58.6 usw. */
export function pruefzahlen(F) {
  const o = {};
  for (const a of Object.keys(F.verhaeltnis)) for (const b of Object.keys(F.verhaeltnis[a])) {
    const v = F.verhaeltnis[a][b];
    o[a + (v >= 0 ? '_ueber_' : '_unter_') + b + '_pct'] = Math.abs(v);
  }
  for (const [k, v] of Object.entries(F.zaehl)) if (v != null) o[k] = v;
  return o;
}

export function faktenAnweisung(F) {
  const s = [];
  const paar = (a, b) => {
    const v = F.verhaeltnis[a] && F.verhaeltnis[a][b];
    if (v == null) return;
    const w = F.verhaeltnis[b][a];
    s.push('Der ' + NAME[a] + ' liegt ' + de1(Math.abs(v)) + ' % ' + (v >= 0 ? 'ÜBER' : 'UNTER') + ' dem Wert „' + NAME[b]
      + '"; umgekehrt liegt „' + NAME[b] + '" ' + de1(Math.abs(w)) + ' % ' + (w >= 0 ? 'ÜBER' : 'UNTER') + ' dem ' + NAME[a] + '.');
  };
  paar('kaufpreis', 'mpi'); paar('kaufpreis', 'ertragswert'); paar('ertragswert', 'mpi');
  paar('kaufpreis', 'sachwert'); paar('kaufpreis', 'vergleichswert');
  const z = F.zaehl;
  if (F.ertragswert_im_umfang) {
    const t = [];
    if (z.anzahl_wohnungen != null) t.push(z.anzahl_wohnungen + ' Wohnungen insgesamt');
    t.push(z.anzahl_leer + ' davon leer stehend');
    if (z.anzahl_ueber_band != null) t.push(z.anzahl_ueber_band + ' mit Ist-Miete ÜBER dem Band');
    if (z.anzahl_unter_band != null) t.push(z.anzahl_unter_band + ' mit Ist-Miete UNTER dem Band');
    if (z.anzahl_im_band != null) t.push(z.anzahl_im_band + ' mit Ist-Miete im Band');
    if (z.anzahl_ohne_restlaufzeit) t.push(z.anzahl_ohne_restlaufzeit + ' Mietverhältnisse ohne bekannte Restlaufzeit');
    s.push('Zählung: ' + t.join(', ') + '. Leer stehende Wohnungen und Wohnungen mit Miete über dem Band sind VERSCHIEDENE Gruppen.');
    s.push('Der Ertragswert ist in diesem Bericht ENTHALTEN' + (F.sachwert_im_umfang ? ', der Sachwert ebenfalls' : '') + ' - schreibe nie, er sei nicht enthalten.');
  }
  if (F.fuehrend && F.fuehrend !== 'mpi' && F.werte.mpi && F.kopfwert && Math.abs(F.werte.mpi / F.kopfwert - 1) > 0.02) {
    s.push((F.verkehrswert ? 'Der Verkehrswert nach ImmoWertV dieses Berichts ist der ' : 'Die Wertindikation dieses Berichts (' + (F.kopfbegriff || 'Wertindikation') + ') ist der ')
      + NAME[F.fuehrend] + ' mit ' + Math.round(F.kopfwert).toLocaleString('de-DE')
      + ' € (führendes Verfahren). Die ' + Math.round(F.werte.mpi).toLocaleString('de-DE') + ' € heißen „Marktpreisindikation aus Angeboten" - nenne sie NIE „Marktwert".');
  }
  if (F.bodenwert_nicht_angepasst) s.push('Der Bodenwert ist NICHT an die Grundstücksgröße angepasst - das ist eine offene Prüfung, '
    + 'kein vorsichtiger Ansatz. Nenne ihn nie „konservativ", „vorsichtig" oder „zurückhaltend".');
  /* bb6 · Verkehrswert nur, wenn nach ImmoWertV ermittelt (textFakten.verkehrswert) */
  if (!F.verkehrswert && (F.fuehrend || (F.werte && F.werte.mpi))) s.push('Dieser Bericht ermittelt KEINEN Verkehrswert nach ImmoWertV. Nenne keinen Wert „Verkehrswert", sondern '
    + (F.fuehrend ? '„' + (F.kopfbegriff || 'Wertindikation') + '"' : '„Marktpreisindikation aus Angeboten"') + '.');
  /* v5950 · Kaufpreise je m² aus dem Marktkontext nie als Miete benennen (Bericht 90) */
  if (F.kauf_qm && F.kauf_qm.length) s.push('Diese Werte in €/m² sind KAUF-Angebotspreise je Quadratmeter Wohnfläche, KEINE Mieten: '
    + F.kauf_qm.map((k) => k.name + ' ' + k.wert.toLocaleString('de-DE', { maximumFractionDigits: 2 }) + ' €/m²').join(', ')
    + '. Nenne sie „Kaufpreisniveau", nie „Mietniveau", „Miete" oder „Mietpreis".');
  if (!s.length) return '';
  return '\n\nPRÜFZAHLEN (fertig gerechnet, verbindlich): ' + s.join(' ')
    + ' Als Feldnamen: ' + JSON.stringify(pruefzahlen(F)) + '. '
    + 'RECHNE KEINE EIGENE PROZENTZAHL UND ZÄHLE NICHTS SELBST. Ein Verhältnis zweier Werte nennst du nur mit der Zahl, '
    + 'der Richtung und der Bezugsgröße von hier - wechselt die Bezugsgröße, wechselt die Zahl. Steht eine Zahl hier nicht, nennst du sie nicht. '
    + 'Der Text wird nach dem Schreiben automatisch gegen diese Zahlen geprüft.';
}

/* ── Nachpruefung ─────────────────────────────────────────────────────── */
export function saetze(md) {
  /* Zeilen bleiben Zeilen (Ueberschriften), innerhalb eines Absatzes trennt
     ein Satzzeichen vor einem Grossbuchstaben. „1.150.000 €" trennt nicht. */
  const out = [];
  String(md || '').split(/\n/).forEach((zeile, zi) => {
    const teile = zeile.split(/(?<=[.!?])\s+(?=[A-ZÄÖÜ„"])/);
    teile.forEach((t) => { if (t.trim()) out.push({ zeile: zi, text: t }); });
  });
  return out;
}

function groessenIn(text) {
  const treffer = [];
  for (const g of GROESSEN) {
    g.re.lastIndex = 0;
    let m;
    while ((m = g.re.exec(text))) {
      /* „Marktwertindikation" nicht zusaetzlich als „Indikation" zaehlen */
      if (!treffer.some((t) => m.index >= t.i && m.index < t.e)) treffer.push({ k: g.k, i: m.index, e: m.index + m[0].length });
    }
  }
  return treffer.sort((a, b) => a.i - b.i);
}

/* „vier von sechs Wohnungen": gezaehlt sind die vier, nicht die sechs (gemessen an Bericht 331). */
const zahl = (x) => (/^\d+$/.test(x) ? Number(x) : ZAHLWORT[String(x).toLowerCase()]);
const VON_RE = new RegExp('\\b' + ZAHL_RE + '\\s+von\\s+$', 'i');
function zahlAn(t, n) {
  const m = t.slice(0, n.index).match(VON_RE);
  return m ? zahl(m[1]) : zahl(n[1]);
}

const HECKE = /(knapp|rund|etwa|gut|fast|ca\.|circa|nahezu|annähernd|ungefähr|mehr als|beinahe)\s*$/i;

export function pruefeText(md, F) {
  const befunde = [];
  const z = F.zaehl || {};
  for (const s of saetze(md)) {
    const t = s.text;
    /* 1) Prozent mit Richtung zwischen zwei benannten Groessen */
    const PRO = /(\d{1,3}(?:[.,]\d+)?)\s*(?:Prozent|%)\s+(über|oberhalb|höher als|unter|unterhalb|niedriger als)\s+/gi;
    let m;
    while ((m = PRO.exec(t))) {
      const g = groessenIn(t);
      const vor = g.filter((x) => x.e <= m.index);
      const nach = g.filter((x) => x.i >= m.index + m[0].length && x.i <= m.index + m[0].length + 40);
      if (!vor.length || !nach.length) continue;
      const a = vor[vor.length - 1].k, b = nach[0].k;
      if (a === b) continue;
      const soll = F.verhaeltnis[a] && F.verhaeltnis[a][b];
      if (soll == null) continue;
      const ist = Number(m[1].replace(',', '.')) * (/über|oberhalb|höher/i.test(m[2]) ? 1 : -1);
      const hecke = HECKE.test(t.slice(Math.max(0, m.index - 14), m.index));
      const tol = hecke ? Math.max(2, Math.abs(soll) * 0.05) : 0.6;
      if (Math.abs(ist - soll) > tol) {
        befunde.push({ art: 'prozent', satz: t.trim(), zeile: s.zeile,
          ist: m[1] + ' % ' + m[2], soll: de1(Math.abs(soll)) + ' % ' + (soll >= 0 ? 'über' : 'unter'),
          bezug: NAME[a] + ' gegen ' + NAME[b] });
      }
    }
    /* 2) Zaehlung leer stehender Wohnungen */
    if (z.anzahl_leer != null) {
      const LEER = new RegExp('\\b' + ZAHL_RE + '\\s+(?:leer\\s?stehenden?|leeren?|unvermieteten?)\\s+(?:Wohnung|Einheit|Wohneinheit)', 'gi');
      const LEER2 = new RegExp('\\b' + ZAHL_RE + '\\s+(?:Wohnungen|Einheiten|Wohneinheiten)\\s+(?:stehen|sind)\\s+(?:derzeit\\s+|aktuell\\s+)?(?:leer|unvermietet)', 'gi');
      for (const re of [LEER, LEER2]) {
        let n;
        while ((n = re.exec(t))) {
          const w = zahlAn(t, n);
          if (w !== z.anzahl_leer) befunde.push({ art: 'zaehlung_leer', satz: t.trim(), zeile: s.zeile, ist: n[0], soll: String(z.anzahl_leer) + ' leer stehend' });
        }
      }
    }
    /* 3) Zaehlung der Mieten ueber dem Band */
    if (z.anzahl_ueber_band != null) {
      const UEB = new RegExp('\\b' + ZAHL_RE + '\\s+(?:Mietverhältniss?e?|Wohnungen|Einheiten)\\b[^.]{0,60}?(?:höheren Ist-Mieten|über dem (?:marktüblichen )?Band|oberhalb des Bandes)', 'gi');
      let n;
      while ((n = UEB.exec(t))) {
        const w = zahlAn(t, n);
        if (w !== z.anzahl_ueber_band) befunde.push({ art: 'zaehlung_band', satz: t.trim(), zeile: s.zeile, ist: n[0], soll: String(z.anzahl_ueber_band) + ' über dem Band' });
      }
    }
    /* 5) v2990 · Bodenwert „konservativ", obwohl er nur NICHT angepasst ist (Bericht Am Markt 9).
          Nicht angepasst heisst: Richtung offen. Gezaehlt wird nur ein Satz, der den Bodenwert oder
          die Grundstuecksflaeche nennt UND ihn als vorsichtig wertet. */
    if (F.bodenwert_nicht_angepasst && /Bodenwert|Grundstücksfläche|Grundstücksgröße/i.test(t)
      && /(konservativ|vorsichtig|zurückhaltend|auf der sicheren Seite|bewusst niedrig)/i.test(t)) {
      befunde.push({ art: 'bodenwert_wertung', satz: t.trim(), zeile: s.zeile, ist: 'Bodenwert als vorsichtig/konservativ gewertet',
        soll: 'nicht an die Grundstücksgröße angepasst, insoweit vorläufig (Richtung offen)' });
    }
    /* 7) bb6 · „Verkehrswert" ohne Ermittlung nach ImmoWertV (Verneinungen wie „kein Verkehrswert" zaehlen nicht) */
    if (F.verkehrswert === false && /Verkehrswert/i.test(t) && !/(kein|keine|keinen|nicht|ersetzt nicht|statt)[^.]{0,40}Verkehrswert/i.test(t)) {
      befunde.push({ art: 'verkehrswert_ohne_immowertv', satz: t.trim(), zeile: s.zeile, ist: 'Verkehrswert genannt',
        soll: (F.kopfbegriff || 'Marktpreisindikation') + ' (kein Verkehrswert nach ImmoWertV in diesem Bericht)' });
    }
    /* 6) v3207 · „Marktwert" mit einem Betrag, der nicht die Kopfzahl ist (Bericht 549).
          Nur wenn die Angebotsindikation von der Kopfzahl abweicht und der Betrag zur
          Angebotsindikation passt - ein anderer Betrag ist keine sichere Zuordnung. */
    if (F.fuehrend && F.kopfwert && F.werte && F.werte.mpi && Math.abs(F.werte.mpi / F.kopfwert - 1) > 0.02) {
      const MW = /Marktwert(?!e|indikation des|-Indikation des)(?!\w)[^.€]{0,60}?(\d{1,3}(?:\.\d{3})+)\s*(?:€|Euro)/gi;
      let w;
      while ((w = MW.exec(t))) {
        const betrag = Number(w[1].replace(/\./g, ''));
        if (Math.abs(betrag / F.werte.mpi - 1) <= 0.01 && Math.abs(betrag / F.kopfwert - 1) > 0.02) {
          befunde.push({ art: 'marktwert_bezug', satz: t.trim(), zeile: s.zeile, ist: 'Marktwert ' + w[1] + ' €',
            soll: (F.kopfbegriff || 'Wertindikation') + ' ' + Math.round(F.kopfwert).toLocaleString('de-DE') + ' € (' + NAME[F.fuehrend] + '); '
              + w[1] + ' € ist die Marktpreisindikation aus Angeboten' });
        }
      }
    }
    /* 10) v5950 · Kaufpreis je m² aus dem Marktkontext als Miete beschriftet (Bericht 90, Am Markt 9).
           Befund nur, wenn der Satz eine dieser Zahlen (auf 1 € genau) nennt, ein Mietwort traegt und
           kein Wort, das ihn als Kaufpreis ausweist. */
    if (F.kauf_qm && F.kauf_qm.length && MIET_WORT.test(t) && !KAUF_WORT.test(t)) {
      const zahlen = zahlenImSatz(t);
      const k = F.kauf_qm.find((x) => zahlen.some((z) => Math.abs(z - x.wert) <= 1));
      if (k) befunde.push({ art: 'kaufpreis_als_miete', satz: t.trim(), zeile: s.zeile,
        ist: k.wert.toLocaleString('de-DE', { maximumFractionDigits: 2 }) + ' €/m² als Miete bezeichnet',
        soll: k.name + ' (Kauf-Angebotspreis je m², keine Miete)' });
    }
    /* 4) Verfahren im Umfang als „nicht enthalten" bezeichnet */
    if (F.ertragswert_im_umfang && /Ertrags/i.test(t) && /(nicht enthalten|nicht Teil|liegen? nicht vor|wurden? nicht ermittelt|nicht ausgewiesen)/i.test(t)) {
      befunde.push({ art: 'umfang', satz: t.trim(), zeile: s.zeile, ist: 'Ertragswert „nicht enthalten"', soll: 'Ertragswert ist enthalten' });
    }
  }
  return befunde;
}

export function entferneSaetze(md, befunde) {
  let out = String(md || '');
  for (const b of befunde) out = out.split(b.satz).join('');
  return out.replace(/[ \t]{2,}/g, ' ').replace(/ +\n/g, '\n');
}

export function korrekturHinweis(befunde) {
  return '\n\nKORREKTUR: Dein erster Entwurf enthielt falsche Zahlen. '
    + befunde.map((b) => '„' + b.satz.slice(0, 200) + '" - dort steht ' + b.ist + ', richtig ist ' + b.soll
      + (b.bezug ? ' (' + b.bezug + ')' : '') + '.').join(' ')
    + ' Schreibe das Kapitel neu und halte dich an die PRÜFZAHLEN.';
}

/* Ablauf je Kapitelgruppe: pruefen -> bei Befund EINMAL neu schreiben lassen ->
   was danach noch falsch ist, wird entfernt. Rueckgabe mit Protokoll, damit der
   Bericht festhaelt, WAS geprueft und geaendert wurde (nicht nur „ok"). */
export async function pruefeUndRepariere(md, F, neuSchreiben) {
  const prot = { befunde_erst: [], neu_erzeugt: false, befunde_danach: [], entfernt: [] };
  let bef = pruefeText(md, F);
  prot.befunde_erst = bef;
  if (!bef.length) return { md, prot };
  let text = md;
  if (typeof neuSchreiben === 'function') {
    try {
      const neu = await neuSchreiben(korrekturHinweis(bef));
      if (neu && String(neu).trim()) {
        const bef2 = pruefeText(neu, F);
        prot.neu_erzeugt = true;
        if (bef2.length <= bef.length) { text = neu; bef = bef2; }
        prot.befunde_danach = bef2;
      }
    } catch (e) { prot.neu_fehler = String(e && e.message || e); }
  }
  if (bef.length) { text = entferneSaetze(text, bef); prot.entfernt = bef.map((b) => b.satz); }
  return { md: text, prot };
}

/* ══ v3326 · KEIN SCORE IN DER EINORDNUNG DES VERLAUFS ════════════════════
   Marcel 12.11.2026 zu „Wert & Verlauf": „generell wird dort kein Score mehr
   angezeigt. Immer ausblenden oder rausnehmen." Der Prompt verbietet den Score;
   diese Nachpruefung nimmt jeden Satz heraus, der trotzdem einen nennt
   (Score laut Marktbericht, DealPilot-Score, Investor Deal Score, „Deal-Score").
   Ueberschriften bleiben, ein Abschnitt ohne Saetze faellt mit seiner Ueberschrift.
   Gerufen in ReportGenerationService.generateVerlaufText(), geprueft in
   tools/ki-text-zahlen-pruefen.mjs (Abschnitt 6). */
export const SCORE_RE = /score/i;
export function ohneScore(md) {
  const zeilen = String(md || '').split('\n');
  const raus = [];
  const neu = zeilen.map((z) => {
    if (/^#{2,4}\s/.test(z)) return z;
    const teile = z.split(/(?<=[.!?])\s+(?=[A-ZÄÖÜ„"])/);
    const bleibt = teile.filter((t) => { if (SCORE_RE.test(t)) { raus.push(t.trim()); return false; } return true; });
    return bleibt.join(' ');
  });
  /* Ueberschrift ohne Inhalt bis zur naechsten Ueberschrift: weg */
  const out = [];
  for (let i = 0; i < neu.length; i++) {
    if (/^#{2,4}\s/.test(neu[i])) {
      let j = i + 1, inhalt = false;
      while (j < neu.length && !/^#{2,4}\s/.test(neu[j])) { if (neu[j].trim()) inhalt = true; j++; }
      if (!inhalt) { i = j - 1; continue; }
    }
    out.push(neu[i]);
  }
  return { text: out.join('\n').replace(/\n{3,}/g, '\n\n').trim(), entfernt: raus };
}

/* ══ v5950 · GESPEICHERTE BERICHTE: KAUFPREIS ALS MIETE BEIM LESEN ENTFERNEN ════════
   Neue Berichte laufen durch pruefeUndRepariere (Befund 10). Bereits gespeicherte
   Texte (gemessen 03.12.2026: Staging 10 von 396, Prod 1 von 57 Berichten mit
   Marktkontext) tragen den Satz noch. Die Datenbank bleibt unberuehrt, die
   Ausgabe (App-Ansicht, Profi-PDF, Claude) laesst den falschen Satz weg.
   Gerufen in routes/api.js GET /reports/one. */
export function ohneKaufpreisAlsMiete(md, mk) {
  const F = { werte: {}, verhaeltnis: {}, zaehl: {}, kauf_qm: kaufQmWerte(mk) };
  if (!md || !F.kauf_qm.length) return { text: md, entfernt: [] };
  const bef = pruefeText(md, F).filter((b) => b.art === 'kaufpreis_als_miete');
  if (!bef.length) return { text: md, entfernt: [] };
  return { text: entferneSaetze(md, bef), entfernt: bef.map((b) => b.satz) };
}
