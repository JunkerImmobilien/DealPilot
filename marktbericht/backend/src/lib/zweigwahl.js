/* lib/zweigwahl.js — v1816 · DEN ZWEIG DES AUSSCHUSSES WÄHLEN
 * ═══════════════════════════════════════════════════════════════════════
 *
 * WARUM ES DIESE DATEI GIBT
 *
 * Im Register liegen 1.205 amtliche Liegenschaftszinssätze mit
 * Quellenvermerk, Jahrgang und Lizenz. Gemessen am 03.10.2026 am laufenden
 * Dienst kamen sie außerhalb von NRW im Bericht **nicht an**:
 *
 *     Bielefeld  NW  etw   2,8 %  Stufe A   Gutachterausschuss Bielefeld
 *     Dresden    SN  etw   3,0 %  Stufe D   § 256 Abs. 1 Nr. 2 BewG
 *     Hamburg    HH  etw   3,0 %  Stufe D   § 256 Abs. 1 Nr. 2 BewG
 *
 * `GAA.liegenschaftszinssatz()` war gebaut, hatte aber außer einer
 * Diagnoseroute keinen Aufrufer — und es verlangt einen ZWEIG, den es
 * nicht selbst ableitet. Genau dieses Stück fehlte.
 *
 *   > Ein Notnagel, der immer eine plausible Zahl liefert, verdeckt den
 *   > Defekt vollständig. § 256 BewG liegt laut eigenem Hinweistext „in
 *   > der Regel unter dem örtlichen Liegenschaftszinssatz und führt damit
 *   > zu einem eher hohen Ertragswert" — der Bericht rechnete also
 *   > systematisch zu hoch, und nichts widersprach.
 *
 * ── WAS HIER NICHT PASSIERT ──────────────────────────────────────────
 *
 * Diese Datei ERFINDET KEINE BÄNDERUNG. Jedes Band wird aus dem Schlüssel
 * gelesen, den der Ausschuss selbst führt: `efh_frei_rnd36_55` sagt
 * „freistehendes Einfamilienhaus, Restnutzungsdauer 36 bis 55 Jahre" —
 * das ist die Einteilung des Gutachterausschusses, nicht meine.
 *
 * Gemessen wurden 110 verschiedene Schlüssel. Sie zerfallen in:
 *
 *     Art        efh · zfh · ezfh · dreifh · mfh · etw/we_* · rhdhh ·
 *                teileigentum · buero · handel · ggg · gegi · wgh · …
 *     Variante   frei · dhh_reh · rmh · villa · offen · geschl
 *     Baujahr    altbau · ab1991 · bj1989 · bj1990
 *     RND-Band   rnd13_20 · rnd_ab76 · rnd50plus · rnd_bis12
 *     Lage       lage_einfach · lage_mittel · lage_sehr_gut
 *     Stadtteil  st_mainz · st_finthen · … (Mainz führt 13 Stadtteile)
 *
 * ── UND WAS BEI EINER LÜCKE PASSIERT ─────────────────────────────────
 *
 * Marcel: „Vielleicht machen wir da irgendwie: konnte nicht gemacht werden
 * aus den und den Gründen und dann kann man diese Sachen noch eingeben,
 * damit dann so ein Zinssatz abgerufen wird."
 *
 * Genau das. Fehlt eine Angabe, kommt kein Schweigen und kein Rückfall,
 * sondern eine RÜCKFRAGE mit Namen: welches Feld fehlt, welche Werte der
 * Ausschuss führt, und was der Nutzer eintragen muss. Eine Lücke, die
 * sagt was ihr fehlt, ist keine Lücke mehr, sondern ein nächster Schritt.
 */

/* ── Objektart → zulässige Arten des Registers ───────────────────────────
 *
 * Die Reihenfolge ist die Rangfolge: der erste Treffer gewinnt. Je
 * genauer die Art, desto weiter vorne.
 *
 * ETW IST STANDARDMÄSSIG VERMIETET (`we_v`). Marcels Entscheidung vom
 * 03.10.2026: „standardmäßig ist Eigentumswohnung erst mal immer
 * vermietet … Ist ja ein Kapitalrechner." Wer `nutzung: 'selbst'` setzt,
 * bekommt `we_s` bzw. `we_e`. */
const ART_RANG = {
  etw:        ['etw', 'we_v', 'we', 'wohnung'],
  etw_selbst: ['etw', 'we_s', 'we_e', 'we', 'wohnung'],
  teileigentum: ['teileigentum', 'etw', 'we_v'],
  efh:        ['efh', 'ezfh'],
  dhh:        ['efh_dhh_reh', 'rhdhh', 'efh', 'ezfh'],
  reh:        ['efh_dhh_reh', 'efh_rmh', 'rhdhh', 'efh', 'ezfh'],
  /* v2396 · Reihenmittelhaus und Reihenhaus ohne Angabe, ob End- oder
     Mittelhaus. Bis v2395 hiess jedes Reihenhaus `reh` — Dresden fuehrt
     beide getrennt (0,86 % End-/Doppelhaus, 0,64 % Mittelhaus), und welcher
     griff, entschied die Ladereihenfolge. */
  rmh:        ['efh_dhh_reh', 'efh_rmh', 'rhdhh', 'efh', 'ezfh'],
  rh:         ['efh_dhh_reh', 'efh_rmh', 'rhdhh', 'efh', 'ezfh'],
  villa:      ['efh_villa', 'altbauvilla', 'efh'],
  zfh:        ['zfh', 'ezfh', 'efh'],
  dreifh:     ['dreifh', 'mfh'],
  mfh:        ['mfh', 'wgh'],
  /* v1820 · Staffelung nach Wohneinheiten. Ludwigslust-Parchim fuehrt
     mfh_bis6 und mfh_ueber6 getrennt (5,4 gegen 6,2 Prozent) — das ist
     ein Unterschied, den die Objektart allein nicht hergibt. Die
     Reihenfolge ist Rangfolge: der passende Zweig zuerst, der allgemeine
     danach. */
  mfh_bis6:   ['mfh_bis6', 'mfh', 'wgh'],
  mfh_ueber6: ['mfh_ueber6', 'mfh', 'wgh'],
  wgh:        ['wgh', 'mfh'],
  buero:      ['gg_buero', 'buero', 'gewerbe', 'gew_dl', 'ggg'],
  handel:     ['handel', 'gewerbe', 'ggg', 'gegi'],
  gewerbe:    ['gewerbe', 'gew_dl', 'ggg', 'gegi', 'indwb'],
  hotel:      ['gg_hotel', 'gewerbe', 'ggg'],
  logistik:   ['produktion_logistik', 'indwb', 'gewerbe'],
};

/* Die VARIANTE, die zur Art gehört — sie darf nie quer gelesen werden.
 * Ein `efh_frei` ist kein Reihenhaus, auch wenn beide mit `efh` anfangen. */
const VARIANTE_ZU_TYP = {
  frei: ['efh', 'zfh'], dhh_reh: ['dhh', 'reh', 'rh'], rmh: ['reh', 'rmh', 'rh'],
  villa: ['villa'], offen: ['mfh'], geschl: ['mfh'],
};

/* v2396 · Fuer welchen Typ ist eine Variante die GENAUE? `rmh` laesst
   VARIANTE_ZU_TYP auch fuer das Reihenendhaus zu (fuehrt ein Ausschuss nur
   den Mittelhaus-Satz, bleibt das wie bisher) — fuehrt er beide, gewinnt
   die genaue. Ein Reihenhaus ohne Angabe (`rh`) ist fuer keine genau: dann
   entscheidet nicht die Reihenfolge, sondern eine Rueckfrage. */
const VARIANTE_GENAU = {
  frei: ['efh', 'zfh'], dhh_reh: ['dhh', 'reh'], rmh: ['rmh'], villa: ['villa'],
};

/* v2396 · Was fehlt, wenn zwei gleich genaue Zweige sich nur in der
   Variante unterscheiden — dieselbe Form wie die Rueckfragen nach Lage,
   Stadtteil und Baujahr. */
const VARIANTE_FRAGE = {
  dhh_reh: { fehlt: 'haustyp', wort: 'Reihenendhaus / Doppelhaushälfte' },
  rmh:     { fehlt: 'haustyp', wort: 'Reihenmittelhaus' },
  offen:   { fehlt: 'bauweise', wort: 'offene Bauweise' },
  geschl:  { fehlt: 'bauweise', wort: 'geschlossene Bauweise' },
};

/* ── Einen Schlüssel des Registers zerlegen ──────────────────────────────
 *
 * Gelesen, nicht geraten: jede Regel unten ist an einem Schlüssel belegt,
 * der wirklich im Register steht. */
export function dekodiere(zweig) {
  let r = String(zweig || '').toLowerCase().trim();
  const o = { zweig: r, art: null, variante: null, bj_klasse: null,
              bj_grenze: null, rnd_von: null, rnd_bis: null,
              lage: null, stadtteil: null, alle: false,
              we_von: null, we_bis: null, erstverkauf: false };
  if (!r) return o;

  /* v3943 · Staffel nach der Zahl der Wohnungen IM GEBAEUDE und Erstverkauf.
   *   we_v_bis10we     Wiederverkauf, Anlagen mit hoechstens 10 Wohnungen
   *   we_v_ueber10we   Wiederverkauf, Anlagen mit mehr als 10 Wohnungen
   *   etw_erstverkauf  Erstverkauf (Neubau)
   * Belegt an Offenbach am Main, IMB 2026, Kap. 9.3.2 (S. 53 f.). Der Schluessel
   * endet auf `we` - `mfh_bis6` (Wohneinheiten des MFH als Objektart, v1820)
   * bleibt davon unberuehrt. */
  let m = null;
  if ((m = /_bis(\d+)we$/.exec(r))) { o.we_bis = +m[1]; r = r.slice(0, m.index); }
  else if ((m = /_ueber(\d+)we$/.exec(r))) { o.we_von = +m[1] + 1; r = r.slice(0, m.index); }
  else if ((m = /_ab(\d+)we$/.exec(r))) { o.we_von = +m[1]; r = r.slice(0, m.index); }
  if ((m = /_erstverkauf$/.exec(r))) { o.erstverkauf = true; r = r.slice(0, m.index); }

  /* Stadtteil:  we_v_st_finthen  →  stadtteil 'finthen' */
  m = /_st_([a-z_]+)$/.exec(r);
  if (m) { o.stadtteil = m[1]; r = r.slice(0, m.index); }

  /* Lage:  we_e_lage_sehr_gut  →  lage 'sehr_gut' */
  m = /_lage_([a-z_]+)$/.exec(r);
  if (m) { o.lage = m[1]; r = r.slice(0, m.index); }

  /* RND-Bänder, in vier Schreibweisen — alle vier stehen im Register:
   *   rnd13_20   Band von..bis
   *   rnd_ab76   offen nach oben
   *   rnd50plus  offen nach oben (andere Schreibweise)
   *   rnd_bis12  offen nach unten */
  if ((m = /_rnd(\d+)_(\d+)$/.exec(r))) {
    o.rnd_von = +m[1]; o.rnd_bis = +m[2]; r = r.slice(0, m.index);
  } else if ((m = /_rnd_ab(\d+)$/.exec(r))) {
    o.rnd_von = +m[1]; r = r.slice(0, m.index);
  } else if ((m = /_rnd(\d+)plus$/.exec(r))) {
    o.rnd_von = +m[1]; r = r.slice(0, m.index);
  } else if ((m = /_rnd_bis(\d+)$/.exec(r))) {
    o.rnd_bis = +m[1]; r = r.slice(0, m.index);
  }

  /* Baujahr: altbau / ab1991 / bj1989 / bj1990.
   * ACHTUNG, zwei Lesarten, und sie sind verschieden:
   *   mfh_ab1991      ab Baujahr 1991
   *   we_v_bj1989     BIS Baujahr 1989   (Mainz: bj1989 und bj1990 sind
   *                   die zwei Klassen -> 1989 = bis, 1990 = ab)
   * Deshalb wird `bj<jahr>` nicht als Richtung geraten, sondern als
   * GRENZE gespeichert; die Richtung entscheidet der Vergleich mit dem
   * Geschwisterzweig (siehe waehle()). */
  if ((m = /_altbau$/.exec(r))) { o.bj_klasse = 'altbau'; r = r.slice(0, m.index); }
  else if ((m = /_ab(\d{4})$/.exec(r))) { o.bj_klasse = 'ab'; o.bj_grenze = +m[1]; r = r.slice(0, m.index); }
  else if ((m = /_bj(\d{4})$/.exec(r))) { o.bj_klasse = 'bj'; o.bj_grenze = +m[1]; r = r.slice(0, m.index); }

  /* `_alle` heißt: dieser Satz gilt ohne weitere Unterscheidung. */
  if ((m = /_alle$/.exec(r))) { o.alle = true; r = r.slice(0, m.index); }

  /* Was übrig ist, ist Art plus Variante. Die Variante wird nur
   * abgetrennt, wenn sie zu einer bekannten gehört — sonst bliebe von
   * `produktion_logistik` die Art `produktion` übrig. */
  for (const v of Object.keys(VARIANTE_ZU_TYP)) {
    if (r.endsWith('_' + v)) { o.variante = v; r = r.slice(0, -(v.length + 1)); break; }
  }
  o.art = r;
  return o;
}

/* ── Objektart des Formulars → Typ dieser Datei ──────────────────────────
 *
 * `haustyp` ist das neue Feld (v1816): bei EFH wählt der Nutzer darunter
 * freistehend / Doppelhaushälfte / Reihenhaus. Marcels Wunsch: „bei
 * Einfamilienhäusern, wenn man das auswählt, könnte man direkt unter der
 * Liste vielleicht das mit angeben". */
export function typVon({ objart, haustyp, nutzung, einheiten }) {
  const a = String(objart || '').toLowerCase().trim();
  const h = String(haustyp || '').toLowerCase().trim();
  const n = String(nutzung || '').toLowerCase().trim();

  if (/etw|wohnung|whg/.test(a)) {
    /* Vermietet ist der Standard — es ist ein Kapitalanlagerechner. */
    return (n === 'selbst' || n === 'selbstgenutzt' || n === 'eigen') ? 'etw_selbst' : 'etw';
  }
  if (/teileigentum/.test(a)) return 'teileigentum';
  if (a === 'dhh' || /doppelhaus/.test(a) || h === 'dhh') return 'dhh';
  /* v2396 · End- und Mittelhaus getrennt; „Reihenhaus" ohne Angabe ist `rh`
     (bis v2395: alles `reh`, und Dresden entschied per Ladereihenfolge). */
  const reihe = (x) => (/reihenmittel|mittelhaus|^rmh$/.test(x) ? 'rmh'
    : /reihenend|endhaus|^reh$/.test(x) ? 'reh' : null);
  if (a === 'rh' || /reihen/.test(a) || /^r[em]h$/.test(a) || /^(rh|reh|rmh)$/.test(h) || /reihen/.test(h)) {
    return reihe(h) || reihe(a) || 'rh';
  }
  if (/^efh|einfamilien/.test(a)) {
    if (h === 'dhh') return 'dhh';
    if (h === 'villa') return 'villa';
    return 'efh';
  }
  if (/^zfh|zweifamilien/.test(a)) return 'zfh';
  if (/^mfh|mehrfamilien/.test(a)) {
    const we = Number(einheiten);
    if (we === 3) return 'dreifh';
    /* v1820 · Kennt der Ausschuss eine Staffelung nach Wohneinheiten,
       entscheidet sie. Ist die Zahl unbekannt, bleibt es beim allgemeinen
       Zweig — und wenn der Ausschuss NUR gestaffelte Saetze fuehrt, kommt
       daraus eine Rueckfrage nach der Wohneinheitenzahl. Das ist richtig:
       5,4 gegen 6,2 Prozent sind am Ertragswert keine Rundungsfrage. */
    if (Number.isFinite(we) && we > 0) return we > 6 ? 'mfh_ueber6' : 'mfh_bis6';
    return 'mfh';
  }
  if (/gesch/.test(a)) return 'wgh';
  if (/buero|büro/.test(a)) return 'buero';
  if (/hotel/.test(a)) return 'hotel';
  if (/handel|laden/.test(a)) return 'handel';
  if (/gew/.test(a)) return 'gewerbe';
  if (/gar/.test(a)) return null;          /* Garage: kein Zinssatzzweig */
  return null;
}

/* v3943 · Erstverkauf nur, wenn das Objekt ausdruecklich als Neubau bzw.
   Erstverkauf markiert ist (Feld erstverkauf oder baustatus). Der aus dem
   Baujahr abgeleitete Erstbezug (obj.erstbezug, Hamburger Formelwerk) ist
   KEINE solche Markierung und wird hier nicht gelesen. */
export function istErstverkauf(obj = {}) {
  if (obj.erstverkauf === true) return true;
  if (obj.erstverkauf === false) return false;
  return /neubau|erstverkauf|erstbezug/i.test(String(obj.baustatus || ''));
}

/* v3943 · Wohnungen im Gebaeude, wie sie die Staffel des Ausschusses meint.
   Gelesen wird ein ausdrueckliches Feld (wohnungen_im_gebaeude), sonst die
   Wohneinheiten des Formulars (einheiten = ref.units, „Wohneinheiten im
   Gebaeude"). Bei Wohnungseigentum zaehlt eine Angabe unter 2 nicht: ein
   Gebaeude mit einer einzigen Wohnung ist kein Wohnungseigentum im Sinne des
   WEG - die 1 meint dann die gekaufte Wohnung, nicht das Haus. Nie geraten. */
export function wohnungenImGebaeude(obj = {}, typ = null) {
  const roh = obj.wohnungen_im_gebaeude != null ? obj.wohnungen_im_gebaeude
    : (obj.einheiten_gebaeude != null ? obj.einheiten_gebaeude : obj.einheiten);
  if (roh == null || roh === '') return null;
  const n = Number(roh);
  if (!Number.isFinite(n) || n <= 0 || Math.floor(n) !== n) return null;
  if (/^etw|teileigentum/.test(String(typ || '')) && n < 2) return null;
  return n;
}

function passtWe(d, we) {
  if (d.we_von == null && d.we_bis == null) return true;     /* keine Staffel */
  if (we == null) return null;                               /* unbekannt */
  if (d.we_von != null && we < d.we_von) return false;
  if (d.we_bis != null && we > d.we_bis) return false;
  return true;
}
function weText(d) {
  if (d.we_bis != null && d.we_von == null) return 'höchstens ' + d.we_bis + ' Wohnungen im Gebäude';
  if (d.we_von != null && d.we_bis == null) return 'mehr als ' + (d.we_von - 1) + ' Wohnungen im Gebäude';
  return d.we_von + ' bis ' + d.we_bis + ' Wohnungen im Gebäude';
}

function passtRnd(d, rnd) {
  if (d.rnd_von == null && d.rnd_bis == null) return true;   /* kein Band */
  if (!Number.isFinite(rnd)) return null;                    /* unbekannt */
  if (d.rnd_von != null && rnd < d.rnd_von) return false;
  if (d.rnd_bis != null && rnd > d.rnd_bis) return false;
  return true;
}

function passtBaujahr(d, bj, geschwisterGrenzen) {
  if (!d.bj_klasse) return true;
  if (!Number.isFinite(bj)) return null;
  if (d.bj_klasse === 'altbau') return bj < 1991;            /* Gegenstück zu ab1991 */
  if (d.bj_klasse === 'ab') return bj >= d.bj_grenze;
  if (d.bj_klasse === 'bj') {
    /* `bj<jahr>` ohne Richtung. Führt der Ausschuss ZWEI bj-Klassen
       (Mainz: 1989 und 1990), ist die kleinere das „bis" und die größere
       das „ab". Führt er nur eine, gilt sie als „bis". */
    const andere = (geschwisterGrenzen || []).filter((g) => g !== d.bj_grenze);
    const groesser = andere.filter((g) => g > d.bj_grenze).length > 0;
    return groesser ? bj <= d.bj_grenze : bj >= d.bj_grenze;
  }
  return true;
}

/* Wie genau ist ein Zweig? Mehr Einschränkungen = genauer = Vorrang. */
function genauigkeit(d, typ) {
  let g = 0;
  if (d.variante) g += 4;
  if (d.variante && typ && (VARIANTE_GENAU[d.variante] || []).includes(typ)) g += 1;   /* v2396 */
  if (d.rnd_von != null || d.rnd_bis != null) g += 3;
  if (d.bj_klasse) g += 2;
  if (d.lage) g += 2;
  if (d.stadtteil) g += 2;
  if (d.we_von != null || d.we_bis != null) g += 3;   /* v3943 · Staffel nach Wohnungen im Gebaeude */
  if (d.erstverkauf) g += 2;                          /* v3943 */
  if (d.alle) g -= 1;
  return g;
}

/**
 * Den Zweig wählen, den der Ausschuss für dieses Objekt führt.
 *
 * @param {string[]} zweige   die Schlüssel, die der Ausschuss führt
 * @param {object}   obj      objart, haustyp, nutzung, baujahr,
 *                            restnutzungsdauer, einheiten, lage, stadtteil
 * @returns {{zweig:string, begruendung:string}}
 *        | {rueckfrage:string, fehlt:string, auswahl:string[], hinweis:string}
 */
export function waehle(zweige, obj = {}, opt = {}) {
  const liste = (zweige || []).filter(Boolean);
  if (!liste.length) {
    return { rueckfrage: 'kein_ausschuss', fehlt: null, auswahl: [],
      hinweis: 'Für diesen Ort führt das Register keinen Liegenschaftszinssatz. '
             + 'Übertragen werden darf er nicht (§ 10 ImmoWertV).' };
  }

  const typ = typVon(obj);
  if (!typ) {
    return { rueckfrage: 'objektart', fehlt: 'objart',
      auswahl: [...new Set(liste.map((z) => dekodiere(z).art))],
      hinweis: 'Für diese Objektart ist kein Zinssatzzweig vorgesehen.' };
  }

  /* ══ v2790 · GEMISCHTE NUTZUNG: ZUERST DER SATZ FUER WOHN- UND GESCHAEFTSHAEUSER ══
     Marcel 22.10.2026 (Punkt 5): bei Mischnutzung (Wohnungen UND Gewerbeeinheiten im Objekt,
     obj.mischnutzung) gilt der Liegenschaftszins des Ausschusses fuer Wohn- und
     Geschaeftshaeuser - im Register die Arten 'wgh' und 'ggg' („Wohn- und Geschaeftshaeuser",
     gemischt genutzt). Erst wenn der Ausschuss keinen fuehrt, die Rangfolge des Wohnhauses
     (der Hinweis dazu steht im Bericht, CrossCheckService lzsMischText). Ein aus Wohn- und
     Gewerbezins GEWOGENER Satz wird nirgends gerechnet. Bis v2789: MFH-Zweig zuerst, WGH nur
     als letzter Rueckfall - auch fuer ein Haus mit Laden im Erdgeschoss. */
  const _basis = ART_RANG[typ] || [typ];
  const rang = (obj.mischnutzung && /^(mfh|dreifh)/.test(typ))
    ? ['wgh', 'ggg', ..._basis.filter((a) => a !== 'wgh' && a !== 'ggg')]
    : _basis;
  const rnd = Number(obj.restnutzungsdauer);
  const bj = Number(obj.baujahr);
  const dek = liste.map(dekodiere);

  /* Nach Art, in der Rangfolge: der erste Rang, der überhaupt etwas hat,
     entscheidet. Nicht querlesen — sonst gewinnt ein ungenauerer Rang mit
     mehr Treffern über den genauen. */
  for (const artWunsch of rang) {
    let kand = dek.filter((d) => d.art === artWunsch);
    if (!kand.length) continue;

    /* Variante: gehört sie zu diesem Typ? Fremde Varianten fallen weg.
       Ein freistehendes EFH darf nicht den Reihenhaus-Zweig bekommen. */
    kand = kand.filter((d) => {
      if (!d.variante) return true;
      const erlaubt = VARIANTE_ZU_TYP[d.variante] || [];
      return erlaubt.includes(typ);
    });
    if (!kand.length) continue;

    /* v3943 · ERSTVERKAUF. Ein Erstverkaufssatz gilt nur fuer ein Objekt, das
       als Neubau/Erstverkauf markiert ist; dann geht er vor. Ohne Markierung
       faellt er heraus (bis v3942 las dekodiere ihn als eigene Art
       'etw_erstverkauf', und er griff nie). */
    const _erst = istErstverkauf(obj);
    if (_erst && kand.some((d) => d.erstverkauf)) kand = kand.filter((d) => d.erstverkauf);
    else kand = kand.filter((d) => !d.erstverkauf);
    if (!kand.length) continue;

    /* v3943 · STAFFEL NACH WOHNUNGEN IM GEBAEUDE (Offenbach: <= 10 / > 10 WE).
       Bekannt: der passende Staffelsatz gewinnt ueber genauigkeit(), fremde
       Staffeln fallen weg. Unbekannt: die Staffelsaetze fallen weg, es gilt der
       ungestaffelte Satz, und die Begruendung sagt, dass die Staffel die
       Wohnungszahl braucht. Gibt es keinen ungestaffelten, wird gefragt.
       Ein Staffelsatz aus einem Jahrgang NACH dem Wertermittlungsstichtag
       (opt.nachStichtag) weicht dem ungestaffelten, wenn es den gibt (§ 10). */
    let _staffelOffen = null, _staffelSpaeter = null;
    if (kand.some((d) => d.we_von != null || d.we_bis != null)) {
      const _we = wohnungenImGebaeude(obj, typ);
      const ohneStaffel = kand.filter((d) => d.we_von == null && d.we_bis == null);
      const spaet = (opt && opt.nachStichtag) || null;
      if (spaet && ohneStaffel.length) {
        const _s = kand.filter((d) => (d.we_von != null || d.we_bis != null) && spaet.has(d.zweig));
        if (_s.length) { _staffelSpaeter = _s.map((d) => d.zweig); kand = kand.filter((d) => !_s.includes(d)); }
      }
      const mitStaffel = kand.filter((d) => d.we_von != null || d.we_bis != null);
      if (mitStaffel.length) {
        if (_we == null) {
          if (!ohneStaffel.length) {
            return { rueckfrage: 'wohnungen_im_gebaeude', fehlt: /^etw|teileigentum/.test(String(typ || '')) ? 'wohnungen_geb' : 'einheiten',   /* v3945 · ETW: eigenes Feld */
              auswahl: mitStaffel.map(weText), zweige: mitStaffel.map((d) => d.zweig),
              hinweis: 'Der Gutachterausschuss staffelt den Liegenschaftszinssatz nach der Zahl der '
                     + 'Wohnungen im Gebäude (' + mitStaffel.map(weText).join(' / ') + '). Bitte die '
                     + 'Wohneinheiten im Gebäude angeben — gewählt wird nicht nach Zufall.' };
          }
          _staffelOffen = mitStaffel;
          kand = ohneStaffel;
        } else {
          const treffer = mitStaffel.filter((d) => passtWe(d, _we));
          kand = treffer.length ? treffer.concat(ohneStaffel) : ohneStaffel;
          if (!kand.length) {
            return { rueckfrage: 'we_ausserhalb', fehlt: null, auswahl: mitStaffel.map((d) => d.zweig),
              hinweis: 'Die Zahl von ' + _we + ' Wohnungen im Gebäude liegt außerhalb der Staffel des '
                     + 'Gutachterausschusses (' + mitStaffel.map(weText).join(' / ') + ').' };
          }
        }
      }
    }

    /* Hat der Ausschuss eine Variante für diesen Typ, ist der Satz OHNE
       Variante der allgemeine — der genauere gewinnt später über
       genauigkeit(). Hier wird nichts entfernt. */

    const bjGrenzen = kand.filter((d) => d.bj_klasse === 'bj').map((d) => d.bj_grenze);

    /* Baujahr */
    let offenBj = false;
    let nachBj = kand.filter((d) => {
      const p = passtBaujahr(d, bj, bjGrenzen);
      if (p === null) { offenBj = true; return false; }
      return p;
    });
    if (!nachBj.length && offenBj) {
      return { rueckfrage: 'baujahr', fehlt: 'baujahr',
        auswahl: [...new Set(kand.filter((d) => d.bj_klasse).map((d) => d.zweig))],
        hinweis: 'Der Gutachterausschuss unterscheidet nach Baujahr. Ohne Baujahr '
               + 'lässt sich der richtige Zinssatz nicht zuordnen.' };
    }
    if (!nachBj.length) nachBj = kand.filter((d) => !d.bj_klasse);
    if (!nachBj.length) continue;

    /* Restnutzungsdauer */
    let offenRnd = false;
    let nachRnd = nachBj.filter((d) => {
      const p = passtRnd(d, rnd);
      if (p === null) { offenRnd = true; return false; }
      return p;
    });
    if (!nachRnd.length && offenRnd) {
      const ohneBand = nachBj.filter((d) => d.rnd_von == null && d.rnd_bis == null);
      if (!ohneBand.length) {
        return { rueckfrage: 'restnutzungsdauer', fehlt: 'restnutzungsdauer',
          auswahl: nachBj.map((d) => d.zweig),
          hinweis: 'Der Gutachterausschuss staffelt den Zinssatz nach '
                 + 'Restnutzungsdauer. Ohne sie lässt sich kein Band zuordnen — '
                 + 'trag Baujahr und Modernisierungen ein, dann wird sie abgeleitet.' };
      }
      nachRnd = ohneBand;
    }
    if (!nachRnd.length) {
      /* RND bekannt, liegt aber außerhalb JEDES Bandes. Kein erfundener
         Nachbarwert — das ist die Doktrin: wo die Quelle endet, endet die
         Rechnung. Aber mit Namen und Spanne, nicht mit Schweigen. */
      const baender = nachBj.filter((d) => d.rnd_von != null || d.rnd_bis != null)
        .map((d) => (d.rnd_von != null ? d.rnd_von : '…') + '–' + (d.rnd_bis != null ? d.rnd_bis : '…'));
      return { rueckfrage: 'rnd_ausserhalb', fehlt: null, auswahl: nachBj.map((d) => d.zweig),
        hinweis: 'Die Restnutzungsdauer von ' + rnd + ' Jahren liegt außerhalb der '
               + 'Bänder, die der Gutachterausschuss führt (' + baender.join(', ')
               + '). Ein Band zu übertragen wäre nicht modellkonform (§ 10 ImmoWertV).' };
    }

    /* Lage und Stadtteil: führt der Ausschuss sie, MUSS die Angabe da sein. */
    const mitLage = nachRnd.filter((d) => d.lage);
    if (mitLage.length && nachRnd.length > 1) {
      const l = String(obj.lage || '').toLowerCase().trim().replace(/\s+/g, '_');
      const treffer = l ? nachRnd.filter((d) => d.lage === l) : [];
      if (!treffer.length) {
        return { rueckfrage: 'lage', fehlt: 'lage',
          auswahl: [...new Set(mitLage.map((d) => d.lage))],
          hinweis: 'Der Gutachterausschuss staffelt nach Lage. Bitte die Lagestufe '
                 + 'angeben, dann wird der amtliche Zinssatz abgerufen.' };
      }
      nachRnd = treffer;
    }
    const mitTeil = nachRnd.filter((d) => d.stadtteil);
    if (mitTeil.length && nachRnd.length > 1) {
      const s = String(obj.stadtteil || '').toLowerCase().trim().replace(/\s+/g, '_');
      const treffer = s ? nachRnd.filter((d) => d.stadtteil === s) : [];
      if (!treffer.length) {
        return { rueckfrage: 'stadtteil', fehlt: 'stadtteil',
          auswahl: [...new Set(mitTeil.map((d) => d.stadtteil))],
          hinweis: 'Dieser Gutachterausschuss führt eigene Zinssätze je Stadtteil. '
                 + 'Bitte den Stadtteil angeben, dann wird der amtliche Wert abgerufen.' };
      }
      nachRnd = treffer;
    }

    /* Der genaueste gewinnt. Bei Gleichstand der erste — aber dann ist es
       derselbe Grad an Genauigkeit, also keine stille Entscheidung
       zwischen Ungleichen. */
    /* v2396 · DER GLEICHSTAND WAR EINE STILLE ENTSCHEIDUNG.
       Hier stand: „Bei Gleichstand der erste — aber dann ist es derselbe
       Grad an Genauigkeit, also keine stille Entscheidung zwischen
       Ungleichen." Gemessen am 19.10.2026 ueber 445 Gebiete x 19 Objekt-
       arten x RND x Baujahr (126.825 Faelle): in 72 entschied die
       REIHENFOLGE der Zweige, alle in Dresden — Reihenhaus 0,64 % (Mittel-
       haus) oder 0,86 % (End-/Doppelhaus), MFH offen oder geschlossen.
       Gleich genau heisst nicht gleich: die Saetze gelten fuer
       verschiedene Haeuser. Jetzt wird gefragt, nicht gewuerfelt.
       Die Sortierung ist stabil UND hat einen Schluessel als letzte
       Entscheidung — das Ergebnis haengt nicht mehr an der Ladereihenfolge. */
    /* Reihenhaus ohne Angabe, und der Ausschuss fuehrt End- UND Mittelhaus:
       auch ein genaueres RND-Band der einen Variante entscheidet das nicht
       (Dresden, RND 70: das Band gibt es nur fuer End-/Doppelhaus). */
    if (typ === 'rh' && nachRnd.some((d) => d.variante === 'rmh')
        && nachRnd.some((d) => d.variante === 'dhh_reh')) {
      const _z = nachRnd.filter((d) => d.variante === 'rmh' || d.variante === 'dhh_reh').map((d) => d.zweig);
      return { rueckfrage: 'haustyp', fehlt: 'haustyp',
        auswahl: [VARIANTE_FRAGE.dhh_reh.wort, VARIANTE_FRAGE.rmh.wort], zweige: _z,
        hinweis: 'Der Gutachterausschuss führt getrennte Liegenschaftszinssätze für '
               + 'Reihenend- und Reihenmittelhäuser (' + _z.join(', ') + '). Bitte angeben, '
               + 'ob es ein Reihenendhaus oder ein Reihenmittelhaus ist — gewählt wird nicht nach Zufall.' };
    }
    const _bw = String(obj.bauweise || '').toLowerCase();
    if (/offen|geschl/.test(_bw)) {
      const _t = nachRnd.filter((d) => d.variante === (/geschl/.test(_bw) ? 'geschl' : 'offen'));
      if (_t.length) nachRnd = _t;
    }
    nachRnd.sort((a, b) => (genauigkeit(b, typ) - genauigkeit(a, typ))
      || (a.zweig < b.zweig ? -1 : a.zweig > b.zweig ? 1 : 0));
    const _gleich = nachRnd.filter((d) => genauigkeit(d, typ) === genauigkeit(nachRnd[0], typ));
    if (_gleich.length > 1) {
      const vars = [...new Set(_gleich.map((d) => d.variante || ''))];
      const fragen = vars.map((v) => VARIANTE_FRAGE[v]).filter(Boolean);
      const fehlt = (fragen.length === vars.length && new Set(fragen.map((f) => f.fehlt)).size === 1)
        ? fragen[0].fehlt : 'zweig';
      return { rueckfrage: fehlt === 'zweig' ? 'zweig_mehrdeutig' : fehlt, fehlt,
        auswahl: fehlt === 'zweig' ? _gleich.map((d) => d.zweig) : fragen.map((f) => f.wort),
        zweige: _gleich.map((d) => d.zweig),
        hinweis: 'Der Gutachterausschuss führt für dieses Objekt mehrere gleich passende '
               + 'Liegenschaftszinssätze (' + _gleich.map((d) => d.zweig).join(', ') + '). '
               + (fehlt === 'haustyp' ? 'Bitte angeben, ob es ein Reihenendhaus oder ein Reihenmittelhaus ist'
                  : fehlt === 'bauweise' ? 'Bitte die Bauweise angeben (offen oder geschlossen)'
                  : 'Welcher gilt, lässt sich aus den Angaben nicht entscheiden')
               + ' — gewählt wird nicht nach Zufall.' };
    }
    const sieger = nachRnd[0];
    const teile = [];
    if (sieger.variante) teile.push(sieger.variante);
    if (sieger.bj_klasse) teile.push('Baujahr ' + (sieger.bj_klasse === 'altbau' ? 'Altbau' : sieger.bj_grenze));
    if (sieger.rnd_von != null || sieger.rnd_bis != null) {
      teile.push('RND ' + (sieger.rnd_von != null ? sieger.rnd_von : '…')
               + '–' + (sieger.rnd_bis != null ? sieger.rnd_bis : '…'));
    }
    if (sieger.lage) teile.push('Lage ' + sieger.lage);
    if (sieger.stadtteil) teile.push('Stadtteil ' + sieger.stadtteil);
    if (sieger.we_von != null || sieger.we_bis != null) teile.push(weText(sieger));   /* v3943 */
    if (sieger.erstverkauf) teile.push('Erstverkauf');                                 /* v3943 */
    let _zusatz = '';
    if (_staffelOffen && _staffelOffen.length) {
      _zusatz = ' Der Gutachterausschuss staffelt den Satz für Wohnungseigentum nach der Zahl der Wohnungen im Gebäude ('
        + _staffelOffen.map((d) => d.zweig + ': ' + weText(d)).join('; ')
        + '). Die Staffel braucht die Wohnungszahl; ohne sie gilt der ungestaffelte Satz ' + sieger.zweig
        + '. Mit den Wohneinheiten im Gebäude wird der gestaffelte Satz gewählt.';
    } else if (_staffelSpaeter && _staffelSpaeter.length) {
      _zusatz = ' Die Staffel nach Wohnungen im Gebäude (' + _staffelSpaeter.join(', ')
        + ') führt der Gutachterausschuss erst in einem Jahrgang nach dem Wertermittlungsstichtag; '
        + 'zum Stichtag gilt der ungestaffelte Satz (§ 10 ImmoWertV).';
    }
    return { zweig: sieger.zweig, art: sieger.art,
      staffel_offen: _staffelOffen ? _staffelOffen.map((d) => d.zweig) : null,   /* v3943 */
      begruendung: 'Zweig des Gutachterausschusses: ' + sieger.zweig
        + (teile.length ? ' (' + teile.join(', ') + ')' : '') + _zusatz };
  }

  /* Keine Art des Registers passt zu diesem Objekt. */
  return { rueckfrage: 'keine_art', fehlt: null,
    auswahl: [...new Set(dek.map((d) => d.art))],
    hinweis: 'Der Gutachterausschuss führt für diese Objektart keinen '
           + 'Liegenschaftszinssatz. Geführt werden: '
           + [...new Set(dek.map((d) => d.art))].join(', ') + '.' };
}

/* ── DER EINE EINSTIEG ───────────────────────────────────────────────────
 *
 * Alles zusammen: Gebiet suchen, Zweig wählen, Lage klären, Wert abrufen.
 * EINE Stelle, damit der Bericht nicht wieder an einem Teilstück vorbei
 * läuft — genau das war der Fehler, den dieses Paket behebt.
 *
 * GEMESSEN am 03.10.2026: 393 von 882 Proben scheiterten mit
 * `zweig_nicht_abgeleitet`, obwohl der Zweig im Register stand. Ursache ist
 * `findeZweig`: führt ein Ausschuss MEHRERE Sätze zum selben Zweig, die sich
 * nur in `geltungsbereich.lage` unterscheiden, gibt es ohne Lageangabe
 * `null` zurück — richtig, aber ohne Begründung.
 *
 *   > Eine Sperre ohne Begründung sieht aus wie eine Lücke in den Daten.
 *   > Die Daten waren da; es fehlte eine Angabe, und das stand nirgends.
 */
export function zinssatzFuerObjekt(deps, ags, obj = {}) {
  const { finde, lagenFuer, abruf } = deps;
  const saetze = finde('liegenschaftszinssatz', ags) || [];
  if (!saetze.length) {
    return { verfuegbar: false, rueckfrage: 'kein_ausschuss',
      hinweis: 'Für diesen Ort führt das Register keinen Liegenschaftszinssatz. '
             + 'Übertragen werden darf er nicht (§ 10 ImmoWertV).' };
  }

  const zweige = [...new Set(saetze.map((s) => s.zweig).filter(Boolean))];
  /* v3943 · Zweige, deren Saetze ALLE nach dem Wertermittlungsstichtag liegen
     (ausgewertet nur fuer die Staffel nach Wohnungen im Gebaeude). */
  const _st = String(obj.stichtag || '').slice(0, 10);
  let _nach = null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(_st)) {
    const tag = (s) => { const t = String(s.stichtag || '').slice(0, 10);
      if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;
      const b = Number(s.berichtsjahr); return Number.isFinite(b) && b > 1900 ? b + '-01-01' : null; };
    _nach = new Set(zweige.filter((z) => {
      const ts = saetze.filter((s) => s.zweig === z).map(tag);
      return ts.length && ts.every((t) => t && t > _st);
    }));
  }
  /* ══ v5830 · GEBIETSGRUPPEN (Berlin) ═══════════════════════════════════
     Berlin fuehrt den MFH-Zins in sechs Saetzen je Gebietsgruppe (mfh_city,
     mfh_nord, ...). Die Saetze tragen `geltungsbereich.gebietsgruppe`; die
     Zweigwahl kennt die Gruppe nicht und nahm den gesperrten Altsatz `mfh`
     (Testreihe A 03.12.2026: Stufe D fuer jedes Berliner MFH). Hier wird die
     Gruppe zur Art zusammengefasst, gewaehlt wird wie immer, und der Sieger
     wird ueber die Gebietsgruppe des Objekts (lib/gebietsgruppe.js, Ortsteil
     -> Tabelle 1 des Ausschusses) wieder aufgeloest. Ohne Gruppe: Rueckfrage,
     nie eine geratene Gruppe. */
  const _gg = new Map();   /* zweig -> { gruppe, basis } */
  for (const s of saetze) {
    const g = s && s.geltungsbereich && s.geltungsbereich.gebietsgruppe;
    if (!g || !s.zweig || _gg.has(s.zweig)) continue;
    const z = String(s.zweig);
    const basis = z.endsWith('_' + g) ? z.slice(0, -(g.length + 1)) : z;
    _gg.set(s.zweig, { gruppe: String(g).toLowerCase(), basis });
  }
  let zweigeW = zweige;
  if (_gg.size) {
    const basen = new Set([..._gg.values()].map((x) => x.basis));
    zweigeW = [...new Set(zweige.map((z) => (_gg.has(z) ? _gg.get(z).basis : z)))];
    if (_nach) for (const b of basen) {
      const alle = [..._gg.entries()].filter(([, v]) => v.basis === b).map(([k]) => k);
      if (alle.length && alle.every((k) => _nach.has(k))) _nach.add(b); else _nach.delete(b);
    }
  }
  const w = waehle(zweigeW, obj, { nachStichtag: _nach });
  if (!w.zweig) return { verfuegbar: false, ...w };
  if (_gg.size && [..._gg.values()].some((v) => v.basis === w.zweig)) {
    const gruppen = [...new Set([..._gg.values()].filter((v) => v.basis === w.zweig).map((v) => v.gruppe))];
    const og = obj.gebietsgruppe ? String(obj.gebietsgruppe).toLowerCase().trim() : null;
    const treffer = og ? [..._gg.entries()].find(([, v]) => v.basis === w.zweig && v.gruppe === og) : null;
    if (!treffer) {
      return { verfuegbar: false, rueckfrage: 'gebietsgruppe', fehlt: obj.gebietsgruppe_fehlt || 'gebietsgruppe',
        zweig: w.zweig, auswahl: gruppen,
        hinweis: obj.gebietsgruppe_hinweis
          || ('Der Gutachterausschuss führt den Liegenschaftszinssatz für diese Objektart je Gebietsgruppe ('
            + gruppen.length + ' Gruppen, zugeordnet nach Ortsteil). Der Ortsteil des Objekts ließ sich nicht '
            + 'bestimmen, deshalb wird keine Gruppe angenommen.') };
    }
    w.zweig = treffer[0];
    w.begruendung = (w.begruendung ? w.begruendung + ' · ' : '') + 'Gebietsgruppe ' + treffer[1].gruppe;
  }

  /* Lage: führt der Ausschuss mehrere Sätze zu DIESEM Zweig, entscheidet
     sie — und ohne sie wird gefragt, nicht geraten. */
  let lage = obj.lage ? String(obj.lage).trim() : null;
  const lagen = (lagenFuer ? lagenFuer('liegenschaftszinssatz', ags, w.zweig) : []) || [];
  if (lagen.length) {
    const treffer = lage
      ? lagen.find((l) => String(l).toLowerCase() === lage.toLowerCase())
      : null;
    if (!treffer) {
      return { verfuegbar: false, rueckfrage: 'lage', fehlt: 'lage',
        zweig: w.zweig, auswahl: [...new Set(lagen)],
        hinweis: 'Der Gutachterausschuss führt für ' + w.zweig + ' mehrere '
               + 'Zinssätze je Lage. Bitte die Lage angeben — dann wird der '
               + 'amtliche Wert abgerufen.' };
    }
    lage = treffer;
  }

  const r = abruf({ ...obj, ags, zweig: w.zweig, lage }) || {};
  const wert = r.wert_pct != null ? r.wert_pct : (r.wert != null ? r.wert : null);
  if (!r.verfuegbar || wert == null) {
    /* ── v1819 · WELCHE FAKTOREN FEHLEN, STATT "form_unbekannt" ──────────
     *
     * GEMESSEN an Hamburg: der Ausschuss rechnet den Zinssatz als
     * Faktormodell —
     *
     *   4,37 % × Lagefaktor × Altersfaktor × Erstbezugsfaktor
     *          × Stadtteilfaktor × Aktualisierungsfaktor
     *
     * Im Registersatz liegen `stadtteilfaktoren` und `aktualisierung`;
     * Lage-, Alters- und Erstbezugsfaktor sind nicht erfasst. Der Abruf
     * meldete dafür `form_unbekannt` — ein Fehlercode, aus dem niemand
     * ablesen kann, was zu tun ist.
     *
     *   > Eine halb geerntete Quelle sieht aus wie eine kaputte. Der
     *   > Unterschied ist genau die Liste dessen, was noch fehlt.
     *
     * Der Ausdruck des Ausschusses NENNT seine Faktoren. Also werden sie
     * aus ihm gelesen und gegen die Modellansätze gehalten — und heraus
     * kommt eine Ernte-Aufgabe statt einer Fehlermeldung. Das gilt für
     * jeden Ausschuss mit Faktormodell, nicht nur für Hamburg. */
    /* ═══ v1886-WFW · DER AUSWERTER WEISS ES BESSER ALS DIE WORTSUCHE ════
     *
     * Die Heuristik darunter (v1819) liest die FAKTORNAMEN aus dem
     * Ausdruck und haelt jeden fuer fehlend, der nicht in
     * `modellansaetze` auftaucht. GEMESSEN am 05.10.2026 an Hamburg
     * meldete sie damit:
     *
     *     Im Register fehlen noch: Lagefaktor, Altersfaktor, Erstbezugsfaktor
     *
     * Und das ist FALSCH. Alle drei liegen im Satz, mit Zahlen:
     * `formel.faktoren.lagefaktor.exponent` = −0,282,
     * `altersfaktor` a/b = 1,36/−0,012, `erstbezugsfaktor.wert` = 0,83.
     * Was wirklich fehlt, ist keine Ernte, sondern eine EINGABE: der
     * normierte Bodenrichtwert 2019, der Stadtteil, der Stichtag.
     *
     *   > Eine falsche Diagnose ist teurer als keine: sie schickt den
     *   > naechsten Leser Daten ernten, die schon da sind.
     *
     * Seit v1886 rechnet der Auswerter das Formelwerk selbst und nennt
     * Faktor fuer Faktor, was ihm fehlt. Diese Auskunft gewinnt; die
     * Wortsuche bleibt nur als Rueckfall fuer Formen, die sie nicht
     * kennt. */
    if (Array.isArray(r.fehlende_eingaben) && r.fehlende_eingaben.length) {
      return { verfuegbar: false, rueckfrage: r.grund || 'kein_wert',
        zweig: w.zweig, fehlende_eingaben: r.fehlende_eingaben,
        teilergebnisse: r.teilergebnisse || null,
        haengt_an_zweig: r.haengt_an_zweig || null,
        fehlt: r.fehlende_eingaben[0],
        auswahl: [], hinweis: r.hinweis };
    }

    let fehlende = null, _quelleZweig = null;
    try {
      /* Der Ausdruck steht im REGISTERSATZ, nicht im Rückgabewert des
         Abrufs — gemessen: der liefert nur `modellform: 'formelwerk'`,
         ohne Ausdruck und ohne Modellansätze. Den Satz habe ich hier
         schon, also wird er gelesen statt geraten. */
      const satz = saetze.find((s) => String(s.zweig || '').toLowerCase()
        === String(w.zweig).toLowerCase()) || {};
      let ausdruck = String((satz.formel && satz.formel.ausdruck) || '');


      /* ── EINE FORMEL KANN AN EINEM ANDEREN ZWEIG HAENGEN ───────────────
       *
       * Hamburg leitet Eigentumswohnung und Einfamilienhaus AUS dem
       * Mehrfamilienhaus-Zinssatz ab:
       *
       *   etw:  Liegenschaftszinssatz = 1,16 × LIZI(MFH) − 2,30
       *   efh:  Liegenschaftszinssatz = 0,85 × LIZI(MFH) − 0,53
       *
       * Ihr eigener Ausdruck nennt also keinen einzigen Faktor — die
       * fehlen eine Stufe tiefer. Wer nur den eigenen Ausdruck liest,
       * meldet "nichts fehlt" und hat trotzdem keinen Wert.
       *
       *   > Eine Luecke, die eine Stufe tiefer liegt, ist keine andere
       *   > Luecke. Sie gehoert mit demselben Namen gemeldet. */
      const bezug = String((satz.formel && satz.formel.bezug) || '');
      const mBezug = /zweig\s*=\s*([a-z0-9_]+)/i.exec(bezug);
      if (mBezug) {
        const quelle = saetze.find((s) => String(s.zweig || '').toLowerCase()
          === mBezug[1].toLowerCase());
        if (quelle) {
          _quelleZweig = mBezug[1];
          ausdruck = String((quelle.formel && quelle.formel.ausdruck) || ausdruck);
          satz.modellansaetze = quelle.modellansaetze || satz.modellansaetze;
        }
      }

      const genannt = [...new Set((ausdruck.match(/[A-ZÄÖÜ][a-zäöüß]*faktor/g) || []))];

      if (genannt.length) {
        /* v1886-WFW · Ein Faktor gilt als VORHANDEN, wenn er irgendwo im
           Satz steht — auch in `formel.faktoren` bzw.
           `formel.koeffizienten`. Hier stand nur `modellansaetze`, und
           genau daran log die Heuristik. */
        const _f = (satz.formel || {});
        const da = Object.keys(satz.modellansaetze || {})
          .concat(Object.keys(_f.faktoren || {}))
          .concat(Object.keys(_f.koeffizienten || {}));
        const flach = da.map((k) => String(k).toLowerCase().replace(/en$/, ''));
        fehlende = genannt.filter((f) => {
          const stamm = f.toLowerCase().replace(/faktor$/, '');
          return !flach.some((k) => k.indexOf(stamm) >= 0 || stamm.indexOf(k) >= 0);
        });
        if (!fehlende.length) fehlende = null;
      }
    } catch (e) { fehlende = null; }

    return { verfuegbar: false, rueckfrage: r.grund || 'kein_wert',
      zweig: w.zweig, spanne: r.spanne || null,
      spanne_wortlaut: r.spanne_wortlaut || null,
      fehlende_faktoren: fehlende,
      haengt_an_zweig: _quelleZweig,
      hinweis: fehlende
        ? 'Dieser Gutachterausschuss leitet den Liegenschaftszinssatz über ein '
          + 'Faktormodell ab'
          + (_quelleZweig ? ' und rechnet diesen Zweig AUS dem Zweig "' + _quelleZweig + '"' : '')
          + '. Im Register fehlen noch: ' + fehlende.join(', ')
          + '. Solange sie fehlen, wird der Wert NICHT gerechnet — ein Faktor, '
          + 'den man auf 1 setzt, ist eine Erfindung mit Nachkommastelle.'
        : (r.hinweis || 'Der Gutachterausschuss führt zu diesem Zweig keinen '
          + 'auswertbaren Wert.') };
  }
  return { verfuegbar: true, wert_pct: wert, stufe: r.stufe || 'A',
    zweig: w.zweig, lage, begruendung: w.begruendung,
    ausschuss: r.ausschuss || null, stufe_grund: r.stufe_grund || null,
    quellenvermerk: r.quellenvermerk || null, quelle_url: r.quelle_url || null,
    berichtsjahr: r.berichtsjahr || null, stichtag: r.stichtag || null,
    modellansaetze: r.modellansaetze || null,
    /* v2390 · GND und BWK-Quote des Satzes als Zahl, Datenbasis, Lizenz */
    modell_gnd_jahre: r.modell_gnd_jahre ?? null, modell_bwk_quote: r.modell_bwk_quote || null,
    fallzahl: r.fallzahl ?? null, lizenz: r.lizenz || null,
    register_ebene: r.register_ebene || null, register_ags: r.register_ags || null, roh: r };
}

/* ── v2591 · Zweig des Registers → Objektgruppe (nur für die Auskunft) ──
 *
 * Die Admin-Ansicht „Register & Ernte" zählt je Objektart. Erfunden wird
 * dafür nichts: der Zweig wird mit dekodiere() zerlegt, und die Art wird
 * über ART_RANG zurückgelesen — also über GENAU die Tabelle, mit der der
 * Bericht entscheidet, welcher Zweig zu welchem Objekt passt. Eine Art,
 * die in keiner Zeile von ART_RANG steht (z. B. `alle`, `ifw`), bleibt
 * „ohne Objektart-Trennung" — und trägt ihren Namen mit, damit sichtbar
 * ist, was dahinter steckt. Der Rechenweg ruft diese Funktion nicht. */
const _GRUPPE_VON_TYP = {
  efh: 'ezfh', dhh: 'ezfh', reh: 'ezfh', rmh: 'ezfh', rh: 'ezfh', villa: 'ezfh', zfh: 'ezfh',
  dreifh: 'mfh', mfh: 'mfh', mfh_bis6: 'mfh', mfh_ueber6: 'mfh', wgh: 'mfh',
  etw: 'etw', etw_selbst: 'etw', teileigentum: 'etw',
  buero: 'gewerbe', handel: 'gewerbe', gewerbe: 'gewerbe', hotel: 'gewerbe', logistik: 'gewerbe',
};
export const OBJEKTGRUPPEN = Object.freeze({
  ezfh: 'Ein-/Zweifamilienhaus', mfh: 'Mehrfamilien-/Wohn- und Geschäftshaus',
  etw: 'Eigentumswohnung', gewerbe: 'Gewerbe', uebergreifend: 'ohne Objektart-Trennung',
});
export function objektgruppe(zweig) {
  const d = dekodiere(zweig);
  const art = d.art || '';
  const gruppen = new Set();
  for (const [typ, liste] of Object.entries(ART_RANG)) {
    if (liste.includes(art) || typ === art) gruppen.add(_GRUPPE_VON_TYP[typ]);
  }
  gruppen.delete(undefined);
  /* Steht eine Art in zwei Gruppen (z. B. `mfh` auch unter `wgh`), gilt
     die Gruppe des gleichnamigen Typs; sonst die erste. */
  if (_GRUPPE_VON_TYP[art]) return { gruppe: _GRUPPE_VON_TYP[art], art };
  if (gruppen.size) return { gruppe: [...gruppen][0], art };
  /* Zusammengesetzte Arten, die dekodiere() nicht zerlegt (`efh_bis1990`,
     `mfh_nord`, `indwb_bu`, `ggg_gew_unter50`): das erste Glied gegen
     dieselbe Tabelle. `ifw`, `iwb`, `alle` bleiben übergreifend. */
  const kopf = art.split('_')[0];
  if (kopf && kopf !== art) {
    const r = objektgruppe(kopf);
    if (r.gruppe !== 'uebergreifend') return { gruppe: r.gruppe, art };
  }
  return { gruppe: 'uebergreifend', art };
}

export default { dekodiere, typVon, waehle, zinssatzFuerObjekt, objektgruppe };
