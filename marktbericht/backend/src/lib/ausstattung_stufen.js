// ausstattung_stufen.js — v1345
// ────────────────────────────────────────────────────────────────────────────
// AUS DEN AUSSTATTUNGSANGABEN EINEN STANDARDSTUFEN-VORSCHLAG.
//
// Marcels Befund vom 13.09.2026: „da gebe ich vlt werte an die ich nicht
// bräuchte und garnicht mit einfließen."
//
// GEMESSEN, und er hatte recht: zehn Felder des Formulars — Energieträger,
// Heizung, Verglasung, Bodenbelag, Bad, Gäste-WC, Keller, Außenwände,
// Dachform, Dacheindeckung — kamen im Backend nicht einmal an. Der
// Orchestrator nahm sie nicht in seine Datenliste auf. Sie stammen aus der
// Zeit, als ein externer Bewertungsdienst sie bekam; seit wir selbst
// rechnen, liefen sie ins Leere.
//
// ── WAS DIESE DATEI TUT, UND WAS NICHT ─────────────────────────────────────
// Sie schlägt aus den Auswahlwerten eine Standardstufe je Gewerk vor
// (Anlage 4 ImmoWertV / NHK 2010, neun Gewerke mit Wägungsanteilen).
//
// SIE ZITIERT DIE VERORDNUNG NICHT. Die Zuordnung „Dreifachverglasung ->
// Stufe 4" ist eine sachverständige Einordnung, kein Abdruck aus Anlage 4.
// Deshalb trägt jeder Vorschlag Stufe D (abgeleitet) und ist überschreibbar.
// Wer die Gewerke selbst einschätzt, dessen Angabe gilt — immer.
//
// ── DIE ABDECKUNG IST UNVOLLSTÄNDIG, UND DAS STEHT AUCH SO DA ──────────────
// Die Felder decken sechs der neun Gewerke ab:
//
//   aussenwaende 23 · dach 15 · fenster_tueren 11 · sanitaer 9 ·
//   heizung 9 · fussboeden 5          = 72 von 100 Wägungsanteilen
//
// Es fehlen innenwaende (11), decken_treppen (11) und sonstige_technik (6).
// `standardstufeAusGewerken()` verlangt volle 100 — ein Vorschlag allein
// ergibt also KEINE Standardstufe, er nimmt dem Nutzer nur zwei Drittel der
// Arbeit ab. Das ist der ehrliche Stand; eine Einstufung aus 72 Anteilen
// hochzurechnen wäre eine Behauptung.

/* Welche Auswahl steht für welche Standardstufe. Die Werte links sind die
   Optionswerte des Formulars (index.html), unverändert. */
export const EQ_ZU_STUFE = {
  /* Außenwände — Wägungsanteil 23, der größte Posten überhaupt. */
  eq_walls: {
    feld: 'aussenwaende',
    werte: {
      AUSSENWAENDE_NICHT_GEDAEMMT: 2,
      AUSSENWAENDE_GEDAEMMT: 3,
    },
    hinweis: 'Gedämmte Außenwände entsprechen Stufe 3 (Wärmedämmung nach ca. 1995). '
      + 'Mit Baujahr oder Fassadendämmung nach ca. 2005 kommen Merkmale der Stufe 4 '
      + 'dazu (Anlage 4: „Wärmedämmung (nach ca. 2005)“). Verblendmauerwerk oder eine '
      + 'aufwendig gestaltete Fassade sagt dieses Feld nicht.',
  },

  /* Dach — Wägungsanteil 15. Die Eindeckung allein trägt die Einstufung
     nicht; sie ist der einzige Anhaltspunkt, den das Formular liefert. */
  eq_roof: {
    feld: 'dach',
    werte: {
      DACHPAPPE: 1,
      METALL: 3,
      DACHPFANNEN: 3,
      SCHIEFER: 4,
      SONSTIGE: null,
    },
    hinweis: 'Nur die Eindeckung. Ob das Dach gedämmt und das Dachgeschoss '
      + 'ausgebaut ist, wiegt in Anlage 4 schwerer — das steht in den '
      + 'Feldern Dachausbildung und Wärmedämmung.',
  },

  /* Fenster und Außentüren — Wägungsanteil 11. Hier ist die Auswahl am
     aussagekräftigsten: die Verglasung IST das Merkmal der Stufe. */
  eq_windows: {
    feld: 'fenster_tueren',
    werte: {
      EINFACH: 1,
      KASTENFENSTER: 1,
      ZWEIFACHVERGLASUNG: 2,
      ISOLIERVERGLASUNG: 3,
      DREIFACHVERGLASUNG: 4,
      SPEZIALVERGLASUNG: 4,
      RAUMHOHE_VERGLASUNG: 5,
      SONSTIGE: null,
    },
  },

  /* Sanitär — Wägungsanteil 9. Zwei Felder zusammen: die Zahl der Bäder und
     ob ein Gäste-WC da ist. Die Auswertung steht unten in `ableiten`. */
  eq_bath: {
    feld: 'sanitaer',
    werte: {
      EIN_BAD: 2,
      INNENLIEGEND: 2,
      MIT_FENSTER: 3,
      MEHR_ALS_EIN_BAD: 4,
    },
  },

  /* Heizung — Wägungsanteil 9. */
  eq_heating: {
    feld: 'heizung',
    werte: {
      EINZELOEFEN: 1,
      ZENTRALHEIZUNG: 3,
      FUSSBODENHEIZUNG: 4,
      SONSTIGE: null,
    },
    hinweis: 'Das Verteilsystem. Der Energieträger (Wärmepumpe, Fernwärme) '
      + 'wird getrennt erfasst und hebt die Stufe zusätzlich.',
  },

  /* Fußböden — Wägungsanteil 5, der kleinste der sechs. */
  eq_floor: {
    feld: 'fussboeden',
    werte: {
      KUNSTSTOFF_PVC: 1,
      TEPPICH_LAMINAT: 2,
      FLIESEN: 3,
      PARKETT_NATURSTEIN: 4,
      SONSTIGE: null,
    },
  },
};

/* Der Energieträger hebt die Heizungsstufe — eine Wärmepumpe ist kein
   Verteilsystem, sondern der Erzeuger, und in Anlage 4 rangiert sie oben. */
const ENERGIETRAEGER_HEBT = {
  WAERMEPUMPE: 5,
  /* gewerke-praxis-1 (v6720): Fernwaerme stand hier auf 4. Anlage 4 III Nr. 1
     fuehrt die Fernheizung aber nur in Stufe 2 („Fern- oder Zentralheizung“) und
     Stufe 3 („elektronisch gesteuerte Fern- oder Zentralheizung“) - eine 4 hat
     keinen Anhalt im Text. Sie hebt deshalb nur noch auf 3. */
  FERNWAERME: 3,
  /* Pellets nennt Anlage 4 nicht. Sachverstaendige Einordnung (regenerativ, wie
     Solarthermie fuer Warmwasser in Stufe 4) - bleibt 4, im Bericht als abgeleitet. */
  PELLETS: 4,
  GAS: null,
  OEL: null,
  STROM: 2,
  SONSTIGE: null,
};

/* Die Wägungsanteile, die die sechs Felder abdecken. Aus anlage2.js, damit
   es nur EINE Tabelle gibt — hier steht bewusst keine Kopie der Zahlen. */
export const ABGEDECKTE_GEWERKE = ['aussenwaende', 'dach', 'fenster_tueren',
  'sanitaer', 'heizung', 'fussboeden'];

/**
 * Schlägt Standardstufen je Gewerk vor.
 *
 * @param {object} eq  Die Formularwerte: { eq_walls, eq_roof, eq_windows,
 *                     eq_bath, eq_heating, eq_floor, eq_energie, eq_guest_wc }
 * @returns {{gewerke:object, herkunft:object, hinweise:string[], anzahl:number}}
 */
export function ableiten(eq = {}, kontext = null) {
  const gewerke = {};
  const herkunft = {};
  const hinweise = [];
  const anteile = {};

  for (const [feldId, def] of Object.entries(EQ_ZU_STUFE)) {
    const wert = eq[feldId];
    if (!wert) continue;
    const stufe = def.werte[String(wert).toUpperCase()];
    if (!(stufe >= 1 && stufe <= 5)) continue;
    gewerke[def.feld] = stufe;
    herkunft[def.feld] = { aus: feldId, wert: String(wert), stufe, stufe_herkunft: 'D' };
    if (def.hinweis && hinweise.indexOf(def.hinweis) < 0) hinweise.push(def.hinweis);
  }

  /* gewerke-praxis-1 (v6720) · BAUJAHR UND BAUTEILJAHR. Erst nach der festen
     Zuordnung, damit Gaeste-WC und Energietraeger unten auf der Jahresstufe
     aufsetzen. Ohne Kontext (alte Aufrufer) bleibt alles wie bisher. */
  if (kontext) jahrRegeln(eq, kontext, gewerke, herkunft, hinweise, anteile);

  /* Sanitär: ein Gäste-WC hebt um eine Stufe — Anlage 4 nennt es ab
     Stufe 3 ausdrücklich. Gedeckelt bei 5. */
  if (gewerke.sanitaer && String(eq.eq_guest_wc || '').toUpperCase() === 'GAESTE_WC') {
    const vor = gewerke.sanitaer;
    gewerke.sanitaer = Math.min(5, vor + 1);
    herkunft.sanitaer.gehoben_durch = 'Gäste-WC';
    herkunft.sanitaer.stufe = gewerke.sanitaer;
    if (vor !== gewerke.sanitaer) {
      hinweise.push('Das Gäste-WC hebt die Sanitärstufe von ' + vor + ' auf '
        + gewerke.sanitaer + '.');
    }
  }

  /* Heizung: der Energieträger kann die Stufe heben, nie senken. */
  const et = String(eq.eq_energie || '').toUpperCase();
  if (ENERGIETRAEGER_HEBT[et] != null) {
    const ziel = ENERGIETRAEGER_HEBT[et];
    const vor = gewerke.heizung;
    if (vor == null || ziel > vor) {
      gewerke.heizung = ziel;
      herkunft.heizung = herkunft.heizung || { aus: 'eq_energie', stufe_herkunft: 'D' };
      herkunft.heizung.gehoben_durch = 'Energieträger ' + et;
      herkunft.heizung.stufe = ziel;
      if (vor != null) {
        hinweise.push('Der Energieträger hebt die Heizungsstufe von ' + vor
          + ' auf ' + ziel + '.');
      }
    }
  }

  const anzahl = Object.keys(gewerke).length;
  return { gewerke, herkunft, hinweise, anzahl, anteile };
}

/* ═══ gewerke-praxis-1 (v6720) · EINORDNUNG NACH BAUJAHR UND BAUTEILJAHR ══════
 * Marcel 08.12.2026 (Frage 2): „das musst du genau anschauen, wie das in der
 * ImmoWertV oder ImmoWertA gemacht wird. Und dann sollten wir das auch so umsetzen.“
 *
 * DIE QUELLEN (Bericht Dateien/Konzepte/Standardstufe-Gewerke-Recherche-2026-12-08.md):
 *  - ImmoWertA zu Anlage 4, IV.(III).5 Buchst. a (= SW-RL 2012 Anlage 2, Vorbemerkung
 *    Tabelle 1): „Die in der Tabelle angegebenen Jahreszahlen beziehen sich auf die im
 *    jeweiligen Zeitraum gueltigen Waermeschutzanforderungen; in Bezug auf das konkrete
 *    Bewertungsobjekt ist zu pruefen, ob von diesen Waermeschutzanforderungen
 *    abgewichen wird.“ Die Jahreszahl ist also das Jahr, in dem das BAUTEIL entstand
 *    (Baujahr oder Jahr der Modernisierung), nicht das Alter am Stichtag.
 *  - ImmoWertA IV.(III).5 (Beispiel Kostenkennwert): „Eine Mehrfachnennung ist moeglich,
 *    wenn die verwendeten Bauteile Merkmale mehrerer Standardstufen aufweisen“.
 *  - „Es muessen nicht alle aufgefuehrten Merkmale zutreffen“ (IV.(III).4).
 *
 * DIE REGELN (nur, wo der Text eine Jahreszahl nennt):
 *  Aussenwaende gedaemmt, Daemmung sicher nach ca. 2005 -> Stufe 3 UND 4 (Mauerwerk/
 *    Putz der Stufe 3, „Waermedaemmung (nach ca. 2005)“ der Stufe 4) = 3,5.
 *    Sicher vor ca. 1995 (nie modernisiert, Baujahr vor 1995) -> 2 („nicht zeitgemaesser
 *    Waermeschutz (vor ca. 1995)“). Sonst 3 wie bisher.
 *  Aussenwaende nicht gedaemmt, Baujahr vor ca. 1980 -> 1 UND 2 („kein oder deutlich
 *    nicht zeitgemaesser Waermeschutz (vor ca. 1980)“ = 1, Mauerwerk meist 2) = 1,5.
 *  Dach (Pfannen, Metall), Daemmung sicher nach ca. 2005 -> 3 UND 4 („Aufsparrendaemmung,
 *    ueberdurchschnittliche Daemmung (nach ca. 2005)“) = 3,5; sicher vor ca. 1995 -> 2.
 *  Fenster Zweifach-/Isolierverglasung: sicher nach ca. 1995 -> 3, sicher vor -> 2.
 *  Fussbodenheizung aus der Zeit vor ca. 1995 (Baujahr) -> 2 („Fussbodenheizung (vor ca.
 *    1995)“ steht in Stufe 2), Waermeerzeuger danach erneuert -> 3; sonst 4.
 *  Zentralheizung bleibt 3: der Text nennt dort keine Jahreszahl, und ob der Kessel
 *    „elektronisch gesteuert, Niedertemperatur oder Brennwert“ ist, sagt das Formular nicht.
 *
 * „Sicher“ heisst: aus Baujahr und Modernisierungsklasse (Reiter Objekt, „modernisiert“)
 * eindeutig. Ein Bauteil ist nie aelter als das Gebaeude. Unklar bleibt es beim Bisherigen
 * - eine Einordnung, die das Jahr raten muesste, waere eine Behauptung. Jede Verschiebung
 * steht als Hinweis im Bericht und bleibt Stufe D (abgeleitet); die eigene Angabe schlaegt sie. */
const MOD_KLASSEN = {
  '< 5 jahre': [0, 5], '5 - 10 jahre': [5, 10], '10 - 20 jahre': [10, 20], '> 20 jahre': [20, null],
};
export function bauteilJahre(baujahr, mod, stichjahr) {
  const bj = Number(baujahr) >= 1800 && Number(baujahr) <= 2100 ? Number(baujahr) : null;
  const sj = Number(stichjahr) || new Date().getFullYear();
  const m = String(mod || '').trim().toLowerCase().replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/\s+/g, ' ');
  let von = bj, bis = sj, aus = bj ? 'Baujahr ' + bj : null;
  if (/^keine|^nie/.test(m)) { bis = bj; aus = bj ? 'Baujahr ' + bj + ', nie modernisiert' : null; }
  else if (MOD_KLASSEN[m]) {
    const [a, b] = MOD_KLASSEN[m];
    von = Math.max(bj || 0, sj - (b == null ? 999 : b)) || null;
    bis = sj - a;
    aus = { '< 5 jahre': 'vor weniger als 5 Jahren modernisiert', '5 - 10 jahre': 'vor 5 bis 10 Jahren modernisiert',
      '10 - 20 jahre': 'vor 10 bis 20 Jahren modernisiert', '> 20 jahre': 'vor mehr als 20 Jahren modernisiert' }[m];
    if (b == null) von = bj;
  }
  /* Kernsanierung: Zeitpunkt unbekannt -> nur das Baujahr als Untergrenze */
  return { von, bis, aus };
}
const sicherNach = (iv, jahr) => iv.von != null && iv.von >= jahr;
const sicherVor = (iv, jahr) => iv.bis != null && iv.bis < jahr;

function jahrRegeln(eq, k, gewerke, herkunft, hinweise, anteile) {
  const bj = Number(k.baujahr) || null;
  const sj = Number(k.stichjahr) || new Date().getFullYear();
  const mod = k.mod || {};
  const setze = (feld, stufen, grund, iv) => {
    const vor = gewerke[feld];
    const mittel = stufen.reduce((a, v) => a + v, 0) / stufen.length;
    if (vor === mittel) return;
    gewerke[feld] = mittel;
    herkunft[feld].stufe = mittel;
    herkunft[feld].jahr_regel = grund;
    if (iv && iv.aus) herkunft[feld].jahr_aus = iv.aus;
    if (stufen.length > 1) { herkunft[feld].stufen = stufen; anteile[feld] = stufen; }
    hinweise.push(grund + ' (' + (iv && iv.aus ? iv.aus : 'Baujahr') + '): Stufe ' + String(mittel).replace('.', ',')
      + ' statt ' + String(vor).replace('.', ',') + '. Anlage 4 ImmoWertV, Jahreszahlen nach ImmoWertA IV.(III).5 a.');
  };
  const w = String(eq.eq_walls || '').toUpperCase();
  if (gewerke.aussenwaende != null && w === 'AUSSENWAENDE_GEDAEMMT') {
    const iv = bauteilJahre(bj, mod.aussenwand, sj);
    if (sicherNach(iv, 2005)) setze('aussenwaende', [3, 4], 'Außenwände gedämmt nach ca. 2005: Merkmale der Stufen 3 und 4', iv);
    else if (sicherVor(iv, 1995)) setze('aussenwaende', [2], 'Außenwände mit Wärmeschutz von vor ca. 1995', iv);
  } else if (gewerke.aussenwaende != null && w === 'AUSSENWAENDE_NICHT_GEDAEMMT' && bj && bj < 1980) {
    setze('aussenwaende', [1, 2], 'Außenwände ohne Wärmeschutz, vor ca. 1980: Merkmale der Stufen 1 und 2', { aus: 'Baujahr ' + bj });
  }
  const r = String(eq.eq_roof || '').toUpperCase();
  if (gewerke.dach != null && (r === 'DACHPFANNEN' || r === 'METALL')) {
    const iv = bauteilJahre(bj, mod.dach, sj);
    if (sicherNach(iv, 2005)) setze('dach', [3, 4], 'Dachdämmung nach ca. 2005: Merkmale der Stufen 3 und 4', iv);
    else if (sicherVor(iv, 1995)) setze('dach', [2], 'Dach mit Dämmung von vor ca. 1995', iv);
  }
  const f = String(eq.eq_windows || '').toUpperCase();
  if (gewerke.fenster_tueren != null && (f === 'ZWEIFACHVERGLASUNG' || f === 'ISOLIERVERGLASUNG')) {
    const iv = bauteilJahre(bj, mod.fenster, sj);
    if (sicherNach(iv, 1995)) setze('fenster_tueren', [3], 'Zweifachverglasung nach ca. 1995', iv);
    else if (sicherVor(iv, 1995)) setze('fenster_tueren', [2], 'Zweifachverglasung vor ca. 1995', iv);
  }
  const h = String(eq.eq_heating || '').toUpperCase();
  if (gewerke.heizung != null && h === 'FUSSBODENHEIZUNG' && bj && bj < 1995) {
    const iv = bauteilJahre(bj, mod.heizung, sj);
    if (sicherNach(iv, 1995)) setze('heizung', [3], 'Fußbodenheizung von vor ca. 1995, Wärmeerzeuger danach erneuert', iv);
    else setze('heizung', [2], 'Fußbodenheizung von vor ca. 1995', { aus: 'Baujahr ' + bj });
  }
  return { bj, sj };
}

/**
 * Führt Vorschlag und eigene Angabe zusammen. DIE EIGENE ANGABE GEWINNT —
 * immer, auch wenn sie niedriger ist. Ein Vorschlag, der eine Eingabe
 * überschreibt, ist kein Vorschlag.
 */
export function zusammenfuehren(eigene, vorschlag) {
  const out = {};
  const woher = {};
  for (const g of Object.keys(vorschlag || {})) {
    out[g] = vorschlag[g];
    woher[g] = 'abgeleitet';
  }
  for (const g of Object.keys(eigene || {})) {
    const s = Number(eigene[g]);
    if (s >= 1 && s <= 5) { out[g] = s; woher[g] = 'eigene_angabe'; }
  }
  return { gewerke: out, woher };
}
