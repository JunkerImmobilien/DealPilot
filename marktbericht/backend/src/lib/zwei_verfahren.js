/* v6120 · ZWEI VERFAHREN: DAS FUEHRENDE UND DAS STUETZENDE.

   Marcel 04.12.2026 (DESAG-Sachverstaendiger): „Im Marktbericht geben wir immer drei Verfahren an.
   Ich glaube, da sollten wir nur das fuehrende und das unterstuetzende Verfahren angeben. Das waere
   richtig so.“

   Die Regel, welches Verfahren stuetzt, ist nicht neu. Sie steht seit v3201e (Marcel 07.11.2026:
   „das fuehrende Verfahren sollten wir immer angeben und auch das stuetzende“) im CrossCheckService
   und seit v2620/v2660 (E7) in lib/verfahrenswahl.js verfahrenMitIrw() als `weitere`:

     Ertragswert fuehrt (MFH, Renditeobjekt)   -> Sachwert, sonst Vergleichswert
     Sachwert fuehrt (EFH/ZFH, § 6 Abs. 1,
       Grundstuecksmarktbericht 5.1.4)          -> Vergleichswert, sonst Ertragswert
     Vergleichswert fuehrt (ETW, ImmoWertA 6.(1)) -> Ertragswert, sonst Sachwert

   Nennt die Verfahrenswahl mit dem Immobilienrichtwert ausdruecklich ein zweites Verfahren
   (`weitere`), geht es vor (MFH mit Immobilienrichtwert: Vergleichswert vor Sachwert). Stuetzen
   darf nur ein Verfahren, das in DIESEM Bericht gerechnet und ausgewiesen ist (v3043: ein Sachwert
   ohne Sachwertfaktor bei MFH/ETW ist es nicht). Die Marktpreisindikation aus Angebotspreisen ist
   kein Verfahren nach ImmoWertV und stuetzt nie; sie fuehrt nur als Stufe M bei Wohnungseigentum.

   Was hier passiert:
     stuetzendSetzen(cc)  waehlt das stuetzende Verfahren und rechnet seine Abweichung zum
                          fuehrenden in Prozent (CrossCheckService, nach dem Vergleichsblock).
     zweiVerfahren(cc)    nimmt das dritte Verfahren aus der Ausgabe (ReportOrchestrator vor dem
                          Payload, GET /reports/one fuer gespeicherte Berichte). Gerechnet wird es
                          weiter, weil der Beleihungswert-Check (BelWertV, Ertrags- UND Sachwert),
                          das Erbbaurecht und die Gegenrechnung es brauchen. Es liegt nur intern unter
                          `intern_verfahren` und geht nicht in den KI-Text (ReportGenerationService
                          laesst den Schluessel beim Serialisieren weg).
   Die Datenbank wird beim Lesen nicht veraendert. */

export const VERFAHREN_NAME = { ertragswert: 'Ertragswertverfahren', sachwert: 'Sachwertverfahren',
  vergleichswert: 'Vergleichswertverfahren' };
export const VERFAHREN_KURZ = { ertragswert: 'Ertragswert', sachwert: 'Sachwert', vergleichswert: 'Vergleichswert' };

/* v3201e · Reihenfolge nach der Art des Objekts */
export const FOLGE = {
  ertragswert: ['sachwert', 'vergleichswert'],
  sachwert: ['vergleichswert', 'ertragswert'],
  vergleichswert: ['ertragswert', 'sachwert'],
};
const FOLGE_OHNE = ['ertragswert', 'sachwert', 'vergleichswert'];

const zahl = (x) => (x === null || x === undefined || x === '' ? null : (Number.isFinite(Number(x)) ? Number(x) : null));

/** Ist der Vergleichswert ein Verfahren im Sinn der ImmoWertV (Kaufpreise) oder fuehrt er als Stufe M? */
function vergleichAmtlich(cc) {
  const vi = cc.vergleichswert_irw;
  if (vi && vi.verfuegbar && zahl(vi.vergleichswert_eur) > 0) return zahl(vi.vergleichswert_eur);
  const c = cc.comparison;
  if (c && c.basis === 'kaufpreise' && zahl(c.vergleichswert_eur) > 0) return zahl(c.vergleichswert_eur);
  return null;
}
function vergleichStufeM(cc) {
  const vw = cc.verfahrenswahl || {}, c = cc.comparison;
  return vw.verfahren === 'vergleichswert' && vw.basis === 'angebote' && c && zahl(c.vergleichswert_eur) > 0
    ? zahl(c.vergleichswert_eur) : null;
}

/** Wert je Verfahren, nur was ausgewiesen ist (available, Zahl > 0). */
export function werteDerVerfahren(cc) {
  const w = { ertragswert: null, sachwert: null, vergleichswert: null };
  if (!cc || typeof cc !== 'object') return w;
  if (cc.ertragswert && cc.ertragswert.available && zahl(cc.ertragswert.value_eur) > 0) w.ertragswert = zahl(cc.ertragswert.value_eur);
  if (cc.sachwert && cc.sachwert.available && zahl(cc.sachwert.value_eur) > 0) w.sachwert = zahl(cc.sachwert.value_eur);
  w.vergleichswert = vergleichAmtlich(cc) || vergleichStufeM(cc);
  return w;
}

/** Fuehrend, stuetzend und Abweichung, ohne etwas zu veraendern. */
export function waehle(cc) {
  const vw = (cc && cc.verfahrenswahl) || {};
  const w = werteDerVerfahren(cc);
  const fuehrend = VERFAHREN_NAME[vw.verfahren] && w[vw.verfahren] != null ? vw.verfahren : null;
  /* ohne fuehrendes Verfahren: die Reihenfolge des Verfahrens, das fuehren wuerde (v2380 `waere`,
     v1971 ETW ohne Kaufpreise), sonst Ertrag, Sach, Vergleich. Das eine Verfahren steht dann
     zur Plausibilisierung da. */
  const basis = fuehrend || (VERFAHREN_NAME[vw.waere] ? vw.waere : null)
    || (vw.fehlt === 'vergleichspreise' ? 'vergleichswert' : null);
  const weitere = Array.isArray(vw.weitere) ? vw.weitere.filter((k) => VERFAHREN_NAME[k]) : [];
  const folge = weitere.concat(basis ? FOLGE[basis] : FOLGE_OHNE).filter((k, i, a) => a.indexOf(k) === i && k !== fuehrend);
  const stuetzend = folge.find((k) => w[k] != null) || null;
  const abweichung = (fuehrend && stuetzend && w[fuehrend] > 0)
    ? Math.round((w[stuetzend] / w[fuehrend] - 1) * 1000) / 10 : null;
  return { fuehrend, stuetzend, abweichung_pct: abweichung, werte: w, basis };
}

function grundOhneStuetzend(cc, fuehrend) {
  const sw = cc.sachwert || {};
  const swNichtMassgeblich = !!(cc.sachwert_nicht_massgeblich || sw.nicht_massgeblich
    || (cc.intern_verfahren && cc.intern_verfahren.sachwert_nicht_massgeblich));
  if (fuehrend === 'ertragswert' && swNichtMassgeblich) {
    return 'Der Sachwert ohne Sachwertfaktor des Gutachterausschusses bildet hier keinen Marktwert ab. '
      + 'Ein Vergleichswert aus Kaufpreisen liegt nicht vor.';
  }
  return 'Kein weiteres Verfahren ist für dieses Objekt mit den vorliegenden Angaben rechenbar.';
}

const pctDe = (x) => (x > 0 ? '+' : (x < 0 ? '−' : '')) + String(Math.abs(x)).replace('.', ',') + ' %';
/* die Notiz steht direkt hinter der zum fuehrenden Verfahren, wie seit v3201e */
function notiz(cc, t) {
  const i = cc.notes.findIndex((x) => typeof x === 'string' && /^(Führendes Verfahren: |Kein führendes Verfahren ausgewiesen. )/.test(x));
  if (i >= 0) cc.notes.splice(i + 1, 0, t); else cc.notes.push(t);
}
const RE_NOTE = /^(Stützendes Verfahren: |Kein stützendes Verfahren\. |Zur Plausibilisierung: )/;

/** Setzt verfahrenswahl.stuetzend (+ _abweichung_pct, _grund) und die Notiz. Idempotent. */
export function stuetzendSetzen(cc) {
  if (!cc || typeof cc !== 'object' || !cc.verfahrenswahl || cc.verfahrenswahl.verfahren === 'bodenwert') return cc;
  const vw = cc.verfahrenswahl;
  const wa = waehle(cc);
  vw.stuetzend = wa.stuetzend;
  vw.stuetzend_abweichung_pct = wa.abweichung_pct;
  delete vw.stuetzend_grund;
  delete vw.plausibilisierung;
  if (!Array.isArray(cc.notes)) cc.notes = [];
  for (let i = cc.notes.length - 1; i >= 0; i--) if (typeof cc.notes[i] === 'string' && RE_NOTE.test(cc.notes[i])) cc.notes.splice(i, 1);
  if (wa.fuehrend) {
    if (wa.stuetzend) {
      notiz(cc, 'Stützendes Verfahren: ' + VERFAHREN_NAME[wa.stuetzend]
        + (wa.abweichung_pct != null ? ', ' + pctDe(wa.abweichung_pct) + ' zum führenden ' + VERFAHREN_NAME[wa.fuehrend] : '') + '.');
    } else {
      vw.stuetzend_grund = grundOhneStuetzend(cc, wa.fuehrend);
      notiz(cc, 'Kein stützendes Verfahren. ' + vw.stuetzend_grund);
    }
  } else if (wa.stuetzend) {
    /* kein fuehrendes Verfahren: das eine gerechnete steht zur Plausibilisierung */
    vw.plausibilisierung = true;
    notiz(cc, 'Zur Plausibilisierung: ' + VERFAHREN_NAME[wa.stuetzend] + '.');
  }
  return cc;
}

const GRUND_DRITTES = (k, fuehrend, stuetzend) => 'Ausgewiesen sind das führende'
  + (fuehrend ? ' (' + VERFAHREN_NAME[fuehrend] + ')' : '') + ' und das stützende Verfahren'
  + (stuetzend ? ' (' + VERFAHREN_NAME[stuetzend] + ')' : '') + '. Das ' + VERFAHREN_NAME[k]
  + ' ist für dieses Objekt nicht maßgeblich und wird nicht ausgewiesen.';

/* Kennzahlen im Quellennachweis, die zu einem Verfahren gehoeren (CrossCheckService v1107-WNACH) */
const KENNZAHL_VON = {
  ertragswert: (t) => t === 'Liegenschaftszinssatz',
  sachwert: (t) => t === 'Sachwertfaktor',
  vergleichswert: (t) => /^(Immobilienrichtwert|Vergleichsfaktor)/.test(String(t || '')),
};

const RE_NOTIZ_WAHL = /^(Vereinfachtes Sachwert-\/Ertragswertverfahren|Führendes Verfahren|Kein führendes Verfahren|Stützendes Verfahren|Kein stützendes Verfahren|Zur Plausibilisierung)/;
const RE_NOTIZ_VON = {
  ertragswert: /Ertragswert|Liegenschaftszins|Bewirtschaftungskosten|Ist-Miete|Mehrertrag|Rohertrag|Stellplatz|Mietverhältnis|Mietausfall/,
  sachwert: /Sachwert|Außenanlagen|Gewerken|Normalherstellungskosten|NHK|Baupreisindex|Alterswertminderung|Brutto-Grundfläche/,
  vergleichswert: /Immobilienrichtwert|Vergleichsfaktor|Vergleichswert nach/,
};

/** Nimmt das dritte Verfahren aus der Ausgabe. Idempotent, veraendert `cc` (und gibt es zurueck). */
export function zweiVerfahren(cc) {
  if (!cc || typeof cc !== 'object' || cc.nicht_im_umfang || !cc.available) return cc;
  if (cc.zwei_verfahren && cc.zwei_verfahren.regel === 'v6120') return cc;
  const vw = cc.verfahrenswahl || null;
  if (!vw || vw.verfahren === 'bodenwert') return cc;
  stuetzendSetzen(cc);
  const wa = waehle(cc);
  const zeigen = [wa.fuehrend, wa.stuetzend].filter(Boolean);
  const intern = cc.intern_verfahren || {};
  const weg = [];
  const notizWeg = [];

  if (wa.werte.ertragswert != null && zeigen.indexOf('ertragswert') < 0) {
    intern.ertragswert = cc.ertragswert;
    if (cc.ertragswert && cc.ertragswert.hinweis) notizWeg.push(cc.ertragswert.hinweis);
    cc.ertragswert = { available: false, nicht_ausgewiesen: true, verfahren: VERFAHREN_NAME.ertragswert,
      grund: GRUND_DRITTES('ertragswert', wa.fuehrend, wa.stuetzend) };
    weg.push('ertragswert');
  }
  if (wa.werte.sachwert != null && zeigen.indexOf('sachwert') < 0) {
    intern.sachwert = cc.sachwert;
    cc.sachwert = { available: false, nicht_ausgewiesen: true, verfahren: VERFAHREN_NAME.sachwert,
      grund: GRUND_DRITTES('sachwert', wa.fuehrend, wa.stuetzend) };
    weg.push('sachwert');
  }
  /* v3043 · der nicht massgebliche Sachwert lag mit Zahl im Payload (und damit im KI-Text) */
  if (cc.sachwert_nicht_massgeblich && zeigen.indexOf('sachwert') < 0) {
    intern.sachwert_nicht_massgeblich = cc.sachwert_nicht_massgeblich;
    delete cc.sachwert_nicht_massgeblich;
  }
  if (wa.werte.vergleichswert != null && zeigen.indexOf('vergleichswert') < 0) {
    const iv = {};
    if (cc.vergleichswert_irw && cc.vergleichswert_irw.verfuegbar) {
      iv.vergleichswert_irw = cc.vergleichswert_irw;
      cc.vergleichswert_irw = { verfuegbar: false, nicht_ausgewiesen: true, grund: GRUND_DRITTES('vergleichswert', wa.fuehrend, wa.stuetzend) };
    }
    for (const k of ['register_vergleichsfaktor', 'amtlicher_vergleichsfaktor']) {
      if (cc[k] && cc[k].verfuegbar) {
        iv[k] = cc[k];
        if (cc[k].hinweis) notizWeg.push(cc[k].hinweis);
        cc[k] = { verfuegbar: false, nicht_ausgewiesen: true };
      }
    }
    const c = cc.comparison;
    if (c && c.basis === 'kaufpreise') {
      iv.comparison = { vergleichswert_eur: c.vergleichswert_eur, basis: c.basis, bezeichnung: c.bezeichnung,
        basis_art: c.basis_art, basis_hinweis: c.basis_hinweis, amtlicher_vergleich: c.amtlicher_vergleich };
      c.vergleichswert_eur = c.angebotswert_eur != null ? c.angebotswert_eur : null;
      c.basis = 'angebote';
      c.basis_art = 'angebote';
      c.bezeichnung = 'Marktpreisindikation aus Angebotspreisen';
      c.basis_hinweis = 'Angebotspreise (Marktdurchschnitt), keine Kaufpreise.';
      c.amtlicher_vergleich = null;
    }
    intern.vergleichswert = iv;
    weg.push('vergleichswert');
  }

  /* Vergleichsblock: nur die zwei ausgewiesenen Verfahren */
  const c = cc.comparison;
  if (c && typeof c === 'object') {
    if (weg.indexOf('sachwert') >= 0) c.sachwert_eur = null;
    if (weg.indexOf('ertragswert') >= 0) { c.ertragswert_eur = null; c.differenz_zum_ertragswert = null; }
    const nums = zeigen.map((k) => wa.werte[k]).filter((x) => x != null && x > 0);
    c.min_eur = nums.length ? Math.min(...nums) : null;
    c.max_eur = nums.length ? Math.max(...nums) : null;
    c.spread_pct = nums.length >= 2 ? Math.round((Math.max(...nums) / Math.min(...nums) - 1) * 1000) / 10 : null;
    c.verfahren_ausgewiesen = zeigen;
  }

  /* Annahmen des nicht ausgewiesenen Verfahrens gehoeren nicht in die Fussnote */
  const a = cc.assumptions;
  if (a && typeof a === 'object' && weg.length) {
    const ia = {};
    const nimm = (k) => { if (a[k] !== undefined) { ia[k] = a[k]; a[k] = null; } };
    if (weg.indexOf('ertragswert') >= 0) ['liegenschaftszins', 'liegenschaftszins_pct_effektiv', 'bwk_quote'].forEach(nimm);
    if (weg.indexOf('sachwert') >= 0) ['sachwertfaktor', 'nhk_efh_bgf_eur'].forEach(nimm);
    if (Object.keys(ia).length) intern.assumptions = ia;
  }

  /* Quellennachweis: genannt wird nur, was in diesem Bericht steckt (v1107-WNACH) */
  if (Array.isArray(cc.quellen_nachweis) && weg.length) {
    cc.quellen_nachweis = cc.quellen_nachweis.map((e) => {
      if (!e || !Array.isArray(e.kennzahlen)) return e;
      const k = e.kennzahlen.filter((t) => !weg.some((v) => KENNZAHL_VON[v](t)));
      return k.length === e.kennzahlen.length ? e : Object.assign({}, e, { kennzahlen: k });
    }).filter((e) => !e || !Array.isArray(e.kennzahlen) || e.kennzahlen.length);
  }
  /* Hinweise zur Rechnung des nicht ausgewiesenen Verfahrens (gemessen an Bericht 633: acht Saetze zum Ertragswert,
     Bewirtschaftungskosten, Ist-Miete, Stellplatz, Modellpruefung des Zinses) wandern mit nach intern. Die Notizen
     tragen keine Herkunft, deshalb nach dem Gegenstand des Satzes; Saetze zur Verfahrenswahl bleiben immer. */
  if (Array.isArray(cc.notes) && (notizWeg.length || weg.length)) {
    const bleibt = (n) => typeof n !== 'string' || RE_NOTIZ_WAHL.test(n);
    const weg2 = [];
    cc.notes = cc.notes.filter((n) => {
      const raus = notizWeg.indexOf(n) >= 0 || (!bleibt(n) && weg.some((v) => RE_NOTIZ_VON[v].test(n)));
      if (raus) weg2.push(n);
      return !raus;
    });
    if (weg2.length) intern.notes = (intern.notes || []).concat(weg2);
  }

  if (Object.keys(intern).length) cc.intern_verfahren = intern;
  cc.zwei_verfahren = { regel: 'v6120', fuehrend: wa.fuehrend, stuetzend: wa.stuetzend,
    abweichung_pct: wa.abweichung_pct, nicht_ausgewiesen: weg,
    grund_ohne_stuetzend: (!wa.stuetzend && cc.verfahrenswahl) ? (cc.verfahrenswahl.stuetzend_grund || null) : null };
  return cc;
}

/** Fuer GET /reports/one: der gespeicherte Bericht, auf zwei Verfahren reduziert. */
export function zweiVerfahrenImBericht(data) {
  if (data && data.cross_check) zweiVerfahren(data.cross_check);
  return data;
}

/** Fuer den Prompt: das Interne nie in den KI-Text. */
export function ohneIntern(key, value) {
  return key === 'intern_verfahren' ? undefined : value;
}

/** Fuer interne Rechnungen (Beleihungswert nach BelWertV braucht Ertrags- UND Sachwert): der Quercheck
 *  mit dem nicht ausgewiesenen Verfahren zurueck an seinem Platz. Flache Kopie, `cc` bleibt unveraendert. */
export function mitInternenVerfahren(cc) {
  if (!cc || typeof cc !== 'object' || !cc.intern_verfahren) return cc;
  const iv = cc.intern_verfahren, o = Object.assign({}, cc);
  if (iv.ertragswert) o.ertragswert = iv.ertragswert;
  if (iv.sachwert) o.sachwert = iv.sachwert;
  if (iv.sachwert_nicht_massgeblich) o.sachwert_nicht_massgeblich = iv.sachwert_nicht_massgeblich;
  const v = iv.vergleichswert || {};
  if (v.vergleichswert_irw) o.vergleichswert_irw = v.vergleichswert_irw;
  if (v.register_vergleichsfaktor) o.register_vergleichsfaktor = v.register_vergleichsfaktor;
  if (v.amtlicher_vergleichsfaktor) o.amtlicher_vergleichsfaktor = v.amtlicher_vergleichsfaktor;
  if (v.comparison && cc.comparison) o.comparison = Object.assign({}, cc.comparison, v.comparison);
  if (iv.assumptions && cc.assumptions) o.assumptions = Object.assign({}, cc.assumptions, iv.assumptions);
  return o;
}
