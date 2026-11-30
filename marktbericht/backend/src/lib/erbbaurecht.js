/* ═══════════════════════════════════════════════════════════════════════
   erbbaurecht.js · v1320 · Erbbaurechts-Abschlag im Marktbericht
   ═══════════════════════════════════════════════════════════════════════

   ⚠ ZWEITE FASSUNG DERSELBEN FORMEL — UND DAS IST ABSICHT

   Die erste steht in `frontend/js/erbbau-engine.js`. Beide rechnen § 50
   ImmoWertV, beide mit denselben Konstanten. Sie leben in verschiedenen
   Welten: die eine im Browser als ES5-IIFE ohne Bundler, die andere hier
   als ESM im Node-Container. Es gibt heute keinen Build-Schritt, der sie
   zusammenführen könnte.

   **WER EINE ÄNDERT, ÄNDERT BEIDE.** Der Prüfwert am Ende dieser Datei
   hält sie zusammen: dieselbe Eingabe muss hier und dort dieselbe Zahl
   ergeben. Weicht sie ab, ist eine der beiden angefasst worden und die
   andere nicht.

   Prüffall (von Hand nachgerechnet, 11.09.2026):
     Volleigentum 300.000 · Bodenwert 60.000 · RLZ 50 J · Zins 1.200/J
     angemessen 3,5 % · LIZ 3,5 % · RND 60 J · Entschädigung 66,67 %
     -> Erbbaurechtswert 258.723 € · Abschlag 41.277 € · 13,76 %

   WARUM DER MARKTBERICHT ES SELBST RECHNEN MUSS
   Kein Bewertungspartner nimmt den Parameter entgegen. Gemessen am
   11.09.2026 gegen die echte GeoMap-API: leasehold,
   heritableBuildingRight, groundLease, erbbaurecht und erbpacht kommen
   alle als 400 „Unrecognized field" zurück. Auch der erweiterte
   Detailabruf kennt kein Feld dafür — bei echten Erbbaurechts-Angeboten
   steht es nur im Beschreibungstext. Was der Bericht an Marktdaten
   bekommt, ist deshalb IMMER Volleigentum.
   ═══════════════════════════════════════════════════════════════════════ */

export const ZINSSATZ_ANGEMESSEN = 3.5;   /* Wohnen, marktüblich 3-5 % */
export const ENTSCHAEDIGUNG_PCT = 66.67;  /* § 27 ErbbauRG, Minimum Wohnraum */

/* § 193 Abs. 4 S. 3 BewG. Gleiche Tabelle wie im Frontend. */
const LIZ_NACH_ART = {
  efh: 2.5, zfh: 2.5, dhh: 2.5, rh: 2.5, haus: 2.5,
  etw: 3.5, mfh: 3.5, wohnung: 3.5,
  gemischt: 4.5, buero: 4.5,
  gew: 5.0, gewerbe: 5.0, hotel: 5.0,
  gesch: 6.0, geschaeft: 6.0,
};
const LIZ_STANDARD = 3.5;

const MARKT_SPANNEN = [
  { abJahre: 70, von: 5, bis: 15, text: 'lange Restlaufzeit' },
  { abJahre: 40, von: 15, bis: 30, text: 'mittlere Restlaufzeit' },
  { abJahre: 20, von: 30, bis: 50, text: 'kurze Restlaufzeit' },
  { abJahre: 0, von: 50, bis: 80, text: 'sehr kurze Restlaufzeit' },
];

function zahl(x) {
  if (x == null || x === '') return null;
  const n = typeof x === 'number' ? x : parseFloat(String(x).replace(/\./g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

export function barwertfaktor(i, n) {
  if (!(n > 0)) return 0;
  if (!(i > 0)) return n;
  return (1 - Math.pow(1 + i, -n)) / i;
}

export function abzinsfaktor(i, n) {
  if (!(n > 0) || !(i > 0)) return 1;
  return Math.pow(1 + i, -n);
}

export function zinsFuerArt(art) {
  if (!art) return LIZ_STANDARD;
  const k = String(art).toLowerCase().replace(/[^a-z]/g, '');
  return LIZ_NACH_ART[k] != null ? LIZ_NACH_ART[k] : LIZ_STANDARD;
}

export function marktSpanne(rlz) {
  const n = zahl(rlz);
  if (n == null) return null;
  return MARKT_SPANNEN.find((s) => n >= s.abJahre) || MARKT_SPANNEN[MARKT_SPANNEN.length - 1];
}

/**
 * compute(e) — identisch zur Frontend-Fassung.
 * Fehlt eine Pflichtangabe, kommt KEIN Wert: kein Verfahren rechnet halb.
 */
export function compute(e = {}) {
  const out = { ok: false, fehlt: [], hinweise: [] };

  const voll = zahl(e.volleigentum);
  const bw = zahl(e.bodenwert);
  const rlz = zahl(e.restlaufzeit);

  if (!(voll > 0)) out.fehlt.push('volleigentum');
  if (bw == null || !(bw >= 0)) out.fehlt.push('bodenwert');
  if (!(rlz > 0)) out.fehlt.push('restlaufzeit');
  if (out.fehlt.length) return out;

  /* === v5320e3 · WELCHER ZINS (Marcel 30.11.2026: „so wie es richtig ist") ==========
     ImmoWertA 50.(2).1: kapitalisiert wird mit dem Liegenschaftszinssatz, dem angemessenen
     Erbbauzinssatz oder einem anderen geeigneten Zinssatz, die Wahl ist zu begruenden.
     ImmoWertA 50.(2).5: abgezinst (Heimfall) wird mit dem marktueblichen Liegenschaftszinssatz
     des fiktiven Volleigentums. ImmoWertA 50.3: liegt ein Erbbaurechtsfaktor vor, gelten die
     Zinssaetze seines Modells. ImmoWertA 50.1: ist kein angemessener Erbbauzinssatz feststellbar,
     kann hilfsweise ein geeigneter Liegenschaftszinssatz angesetzt werden.
     Daraus: Kapitalisierung und Abzinsung mit dem Liegenschaftszins des Berichts (kapitalzins),
     angemessener Erbbauzins oertlich oder eigene Angabe, sonst hilfsweise derselbe
     Liegenschaftszins. § 193 BewG ist Steuerbewertung (Erbschaft, Schenkung) und bleibt nur der
     Rueckfall, wenn GAR KEIN Liegenschaftszins uebergeben wird (App ohne Bericht), gekennzeichnet.
     Begruendung: Dateien/Konzepte/Erbbaurecht-Bewertung-2026-11-30.md */
  let liz = zahl(e.kapitalzins);
  const lizUebergeben = liz > 0;
  if (!lizUebergeben) liz = zinsFuerArt(e.objektart);
  const i = liz / 100;

  let zsAng = zahl(e.zinssatzAngemessen);
  let zsAngHerkunft = 'angegeben';
  if (!(zsAng > 0)) {
    if (lizUebergeben) { zsAng = liz; zsAngHerkunft = 'liegenschaftszins'; }
    else { zsAng = ZINSSATZ_ANGEMESSEN; zsAngHerkunft = 'marktmitte'; }
  }

  let ent = zahl(e.entschaedigungPct);
  if (ent == null || ent < 0) ent = ENTSCHAEDIGUNG_PCT;
  if (ent > 100) ent = 100;

  /* === v1342 - EIN MARKTABGELEITETER KOEFFIZIENT SCHLAEGT DIE FORMEL ==
     Paragraf 50 ImmoWertV rechnet das Erbbaurecht finanzmathematisch:
     Volleigentum minus Bodenwert, plus Zinsvorteil, minus Heimfall. Das
     ist der richtige Weg, SOLANGE nichts Besseres vorliegt.

     Es liegt aber etwas Besseres vor, wo ein Gutachterausschuss den
     Koeffizienten aus echten Kauffaellen abgeleitet hat. Der Ausschuss
     Braunschweig-Wolfsburg tut das fuer sieben Gebiete (v1339) und druckt
     ein Anwendungsbeispiel ab: 500.000 x 0,79 = 395.000.

     Der Koeffizient enthaelt, was die Formel nicht kennt: die Erwartung
     des Marktes an Vertragsbedingungen, Anpassungsklauseln, Heimfall-
     risiko. Deshalb geht er vor - aber die Formel wird trotzdem
     ausgerechnet und mit ausgewiesen. Zwei Wege, die weit auseinander
     liegen, sind ein Befund; einer allein waere eine Behauptung.

     Der Koeffizient gilt gegen den Wert des BEBAUTEN Grundstuecks im
     Normaleigentum - also gegen `volleigentum`, nicht gegen den
     Bodenwert. */
  const koeff = zahl(e.koeffizient);
  if (koeff != null && koeff > 0) {
    out.koeffizient = {
      wert: koeff,
      quelle: e.koeffizientQuelle || null,
      erbbaurechtswert: Math.round(voll * koeff),
      /* v1342b: DIESELBE Vorzeichen-Konvention wie die Formel oben:
         ein Abschlag ist POSITIV (voll - wert). Meine erste Fassung
         rechnete (koeff - 1) und lieferte -19 % fuer denselben
         Sachverhalt, den die Formel mit +11,5 % ausweist. Im Bericht
         haette dort 'Abschlag -19,0 %' gestanden. */
      abschlag: Math.round(voll) - Math.round(voll * koeff),
      abschlagPct: Math.round((1 - koeff) * 1000) / 10,
      rechenweg: Math.round(voll).toLocaleString('de-DE') + ' \u20ac \u00d7 '
        + String(koeff).replace('.', ',') + ' = '
        + Math.round(voll * koeff).toLocaleString('de-DE') + ' \u20ac',
    };
    if (Array.isArray(e.koeffizientSpanne) && e.koeffizientSpanne.length === 2) {
      out.koeffizient.spanne_eur = [
        Math.round(voll * Number(e.koeffizientSpanne[0])),
        Math.round(voll * Number(e.koeffizientSpanne[1])),
      ];
    }
  }

  const gebaeudeanteil = Math.max(0, voll - bw);


  const zinsAngemessenEur = bw * (zsAng / 100);
  let zinsVertragEur = zahl(e.erbbauzins);
  const zinsBekannt = zinsVertragEur != null && zinsVertragEur >= 0;
  if (!zinsBekannt) {
    zinsVertragEur = zinsAngemessenEur;
    out.hinweise.push('Kein Erbbauzins angegeben. Gerechnet wird mit einem marktgerechten Vertrag. '
      + 'Alte Verträge liegen oft deutlich darunter, dann fällt der Abschlag kleiner aus.');
  }
  const bwf = barwertfaktor(i, rlz);
  const zinsvorteil = (zinsAngemessenEur - zinsVertragEur) * bwf;

  const rnd = zahl(e.restnutzungsdauer);
  const azf = abzinsfaktor(i, rlz);
  let heimfall = 0;
  let restGeb = 0;
  const gebAblauf = zahl(e.gebaeudewertBeiAblauf);   /* v5320e3 · ImmoWertA 50.(2).3, wenn bekannt (Anhang G Fall 2: 80.000) */
  if (gebAblauf != null && gebAblauf >= 0 && (rnd == null || rnd > rlz)) {
    restGeb = gebAblauf;
    heimfall = restGeb * (1 - ent / 100) * azf;
  } else if (rnd != null && rnd > rlz) {
    restGeb = gebaeudeanteil * ((rnd - rlz) / rnd);
    heimfall = restGeb * (1 - ent / 100) * azf;
  } else if (rnd == null) {
    out.hinweise.push('Keine Restnutzungsdauer angegeben. Der Heimfall bleibt unberücksichtigt. '
      + 'Überlebt das Gebäude den Vertrag, fällt der Abschlag höher aus.');
  }

  let wert = gebaeudeanteil + zinsvorteil - heimfall;
  if (wert < 0) wert = 0;
  /* v5320e3 · § 49 Abs. 2 Satz 1 Nr. 2 ImmoWertV: finanzmathematischer Wert x objektspezifisch
     angepasster Erbbaurechtsfaktor = vorlaeufiger Vergleichswert (ImmoWertA Anhang G.I). */
  const finanzmathematisch = wert;
  const faktor = zahl(e.faktor);
  if (faktor != null && faktor > 0) wert = wert * faktor;
  if (wert > voll) {
    out.hinweise.push('Der finanzmathematische Wert liegt über dem Wert des Volleigentums. Das entsteht, wenn der angemessene '
      + 'Erbbauzinssatz deutlich über dem Liegenschaftszins liegt. Ohne Erbbaurechtsfaktor des Gutachterausschusses ist das kein Marktwert.');
  }
  const abschlag = voll - wert;
  const abschlagPct = voll > 0 ? (abschlag / voll) * 100 : 0;

  const sp = marktSpanne(rlz);
  let markt = null;
  if (sp) {
    markt = {
      von: sp.von, bis: sp.bis, text: sp.text,
      imRahmen: abschlagPct >= sp.von - 5 && abschlagPct <= sp.bis + 5,
    };
    if (!markt.imRahmen) {
      out.hinweise.push(`Der gerechnete Abschlag von ${abschlagPct.toFixed(1)} % liegt außerhalb der `
        + `Spanne, die bei ${sp.text} (${sp.von} bis ${sp.bis} %) am Markt beobachtet wird.`);
    }
  }

  if (rlz < 30) {
    out.hinweise.push('Unter 30 Jahren Restlaufzeit finanzieren die meisten Banken nicht mehr voll. '
      + 'Die Tilgung muss innerhalb der Restlaufzeit durch sein.');
  }

  out.ok = true;
  out.erbbaurechtswert = wert;
  out.finanzmathematischer_wert = finanzmathematisch;
  if (faktor != null && faktor > 0) out.faktor = { wert: faktor, quelle: e.faktorQuelle || null };
  out.abschlag = abschlag;
  out.abschlagPct = abschlagPct;
  out.teile = {
    gebaeudeanteil, bodenwert: bw, zinsAngemessenEur, zinsVertragEur,
    zinsvorteil, barwertfaktor: bwf, abzinsfaktor: azf,
    gebaeuderestwertBeiAblauf: restGeb, heimfallabschlag: heimfall,
  };
  out.annahmen = {
    zinssatzAngemessen: zsAng, kapitalzins: liz, entschaedigungPct: ent,
    restlaufzeit: rlz, restnutzungsdauer: rnd, zinsGeschaetzt: !zinsBekannt,
    kapitalzinsHerkunft: lizUebergeben ? 'liegenschaftszins' : 'bewg193',
    zinssatzAngemessenHerkunft: zsAngHerkunft,
    quelle: lizUebergeben
      ? '§ 50 ImmoWertV 2021 mit ImmoWertA 50.1, 50.(2).1 und 50.(2).5, Entschädigung § 27 ErbbauRG'
      : '§ 50 ImmoWertV 2021, Näherung ohne Liegenschaftszins (Zinssätze § 193 Abs. 4 BewG), Entschädigung § 27 ErbbauRG',
  };
  out.markt = markt;

  /* v1342: Der Vorrang, sichtbar gemacht. Gerechnet wird beides - nur
     WELCHER Wert der ausgewiesene ist, entscheidet die Herkunft. */
  if (out.koeffizient) {
    out.erbbaurechtswert_formel = out.erbbaurechtswert;
    out.abschlag_formel = out.abschlag;
    out.abschlagPct_formel = out.abschlagPct;
    out.erbbaurechtswert = out.koeffizient.erbbaurechtswert;
    out.abschlag = out.koeffizient.abschlag;
    out.abschlagPct = out.koeffizient.abschlagPct;
    out.weg = 'koeffizient';
    out.hinweise.push('Ausgewiesen ist der marktabgeleitete Wert: '
      + out.koeffizient.rechenweg
      + (out.koeffizient.quelle ? ' (' + out.koeffizient.quelle + ')' : '')
      + '. Er geht der finanzmathematischen Rechnung nach \u00a7 50 ImmoWertV vor, '
      + 'weil er aus tats\u00e4chlichen Kauff\u00e4llen stammt.');
    const _d = out.erbbaurechtswert_formel - out.erbbaurechtswert;
    const _pct = out.erbbaurechtswert ? Math.abs(_d / out.erbbaurechtswert) * 100 : 0;
    out.abweichung_formel_eur = _d;
    out.abweichung_formel_pct = Math.round(_pct * 10) / 10;
    out.hinweise.push('Die Rechnung nach \u00a7 50 ImmoWertV k\u00e4me auf '
      + Math.round(out.erbbaurechtswert_formel).toLocaleString('de-DE') + ' \u20ac. '
      + (_pct < 10
         ? 'Die beiden Wege liegen dicht beieinander.'
         : 'Das sind ' + String(out.abweichung_formel_pct).replace('.', ',')
           + ' % Abstand. Eine so gro\u00dfe Abweichung geh\u00f6rt im Gutachten begr\u00fcndet.'));
  } else {
    out.weg = 'paragraf50';
  }
  return out;
}


/* ═══ v5300h2 · ERBBAURECHT OHNE RESTLAUFZEIT (Marcel 30.11.2026) ══════
   Habighorst 17: Erbbaurecht angehakt, Erbbauzins und Restlaufzeit
   unbekannt. compute() gab „nicht rechenbar" zurueck, und der Bericht
   wies Sach- und Ertragswert stumm als Volleigentum aus, mit vollem
   Bodenwert von 91.598 EUR, ohne jeden Hinweis.

   Dieser Weg rechnet das, was OHNE Vertragsdaten sicher feststeht: der
   Boden gehoert dem Erbbaurechtsgeber, also faellt der Bodenwert heraus.
   Was offen bleibt (Vorteil oder Nachteil aus dem Vertragszins, Heimfall
   bei Zeitablauf), wird nicht geschaetzt, sondern benannt. Der Wert ist
   deshalb VORLAEUFIG gekennzeichnet und nie der § 50-Wert.

   Bewusst eine eigene Funktion und nicht in compute(): compute() ist die
   Zwillingsformel zu frontend/js/erbbau-engine.js (pruefwert 41.277), und
   die App rechnet Wertpuffer und Deal Score damit. Dort bleibt ohne
   Restlaufzeit alles beim Alten. */
export const SATZ_OHNE_BODENWERT = 'Grundstück im Erbbaurecht. Der Bodenwert ist nicht enthalten, '
  + 'der Wert gilt für das Erbbaurecht ohne Bodenwertanteil. Mit Erbbauzins und Restlaufzeit lässt er '
  + 'sich genauer bestimmen.';

export function vorlaeufigOhneBodenwert(e = {}) {
  const voll = zahl(e.volleigentum);
  const bw = zahl(e.bodenwert);
  if (!(voll > 0) || bw == null || !(bw >= 0)) return null;
  const fehlt = [];
  if (!(zahl(e.restlaufzeit) > 0)) fehlt.push('restlaufzeit');
  const zinsVertrag = zahl(e.erbbauzins);
  if (zinsVertrag == null) fehlt.push('erbbauzins');
  const wert = Math.max(0, voll - bw);
  /* Mit bekanntem Erbbauzins laesst sich der JAEHRLICHE Unterschied zum angemessenen Zins schon nennen,
     sein Barwert (§ 50 Abs. 3) braucht die Restlaufzeit. Genannt, nicht eingerechnet. */
  let zsAng = zahl(e.zinssatzAngemessen);
  if (!(zsAng > 0)) zsAng = ZINSSATZ_ANGEMESSEN;
  const zinsAng = zinsVertrag != null ? Math.round(bw * zsAng / 100) : null;
  const tausend = (n) => Math.round(n).toLocaleString('de-DE');
  const zinsSatz = zinsVertrag == null ? null
    : 'Vereinbart sind ' + tausend(zinsVertrag) + ' € Erbbauzins im Jahr. Angemessen wären bei '
      + String(zsAng).replace('.', ',') + ' % des Bodenwerts rund ' + tausend(zinsAng) + ' € im Jahr. '
      + (zinsAng > zinsVertrag
        ? 'Der Vorteil von rund ' + tausend(zinsAng - zinsVertrag) + ' € im Jahr erhöht den Wert des Erbbaurechts. '
        : (zinsAng < zinsVertrag ? 'Der Nachteil von rund ' + tausend(zinsVertrag - zinsAng) + ' € im Jahr mindert den Wert des Erbbaurechts. ' : ''))
      + 'Wie stark, hängt an der Restlaufzeit, er ist deshalb noch nicht eingerechnet.';
  return {
    ok: true,
    vorlaeufig: true,
    weg: 'ohne_bodenwert',
    fehlt,
    erbbaurechtswert: wert,
    abschlag: voll - wert,
    abschlagPct: voll > 0 ? ((voll - wert) / voll) * 100 : 0,
    teile: {
      gebaeudeanteil: wert, bodenwert: bw, zinsAngemessenEur: zinsAng,
      zinsVertragEur: zinsVertrag, zinsvorteil: null, heimfallabschlag: null,
    },
    annahmen: {
      zinssatzAngemessen: zinsVertrag != null ? zsAng : null, kapitalzins: null, entschaedigungPct: null,
      restlaufzeit: null, restnutzungsdauer: zahl(e.restnutzungsdauer), zinsGeschaetzt: null,
      quelle: '§ 50 ImmoWertV 2021, vorläufig ohne Bodenwertanteil des Erbbaurechts',
    },
    markt: null,
    hinweise: [
      SATZ_OHNE_BODENWERT,
      'Vorläufig: Ohne Restlaufzeit bleiben ein Vorteil oder Nachteil aus dem vereinbarten Erbbauzins '
        + 'und der Heimfall bei Ablauf des Vertrags unberücksichtigt.',
    ].concat(zinsSatz ? [zinsSatz] : []),
  };
}

/* v5300h2 · Wert des fiktiven Volleigentums aus dem FUEHRENDEN Verfahren
   (Sach-, Ertrags- oder Vergleichswert des Quercheck). Erst ohne fuehrendes
   Verfahren gilt die Marktpreisindikation. Gibt { wert, basis } oder null. */
export function volleigentumAusQuercheck(cc) {
  if (!cc || !cc.verfahrenswahl || !cc.verfahrenswahl.verfahren) return null;
  const v = cc.verfahrenswahl.verfahren;
  const k = v === 'sachwert' ? cc.sachwert : v === 'ertragswert' ? cc.ertragswert
    : v === 'vergleichswert' ? (cc.vergleichswert_irw || cc.vergleichswert || null) : null;
  const w = k && (k.value_eur != null ? k.value_eur : k.wert_eur);
  return Number(w) > 0 ? { wert: Number(w), basis: v } : null;
}

/**
 * pruefwert() — hält die beiden Fassungen zusammen.
 * Muss 41277 ergeben. Dieselbe Eingabe liefert im Frontend dieselbe Zahl;
 * weicht sie ab, ist eine der beiden Fassungen angefasst worden.
 */
export function pruefwert() {
  const r = compute({
    volleigentum: 300000, bodenwert: 60000, restlaufzeit: 50,
    erbbauzins: 1200, objektart: 'etw', restnutzungsdauer: 60,
  });
  return r.ok ? Math.round(r.abschlag) : null;
}
