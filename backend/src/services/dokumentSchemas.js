'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
   v1678 — Dokumentarten für den Import: Klassifikation und Extraktionsschemata

   Portiert aus dem Import-Modul v1.1.0 (`import_service.py`,
   `DOKUMENT_TYPEN` und `EXTRAKTIONS_PROMPTS`). Die Schemata sind
   inhaltlich unverändert übernommen — kommt eine neue Modulfassung,
   wird HIER nachgezogen und sonst nirgends.

   WAS BEWUSST ANDERS IST ALS IM MODUL
   ───────────────────────────────────
   1. `kpt` hat hier einen Extraktions-Prompt. Im Modul wird die
      Kaufpreisaufteilung zwar klassifiziert (Z. 82), aber NICHT
      extrahiert — der Prompt fehlt dort. Unserer liefert genau die
      Feldnamen, die `POST /bmf/aufteilung` erwartet (gemessen am
      Gutachten Am Markt 18: Bodenwert auf den Cent gleich). Damit
      schliesst sich die Kette: Dokument lesen -> amtliche BMF-Vorlage
      rechnen -> gegen das Gutachten halten.

   2. Die Rechnung bleibt IMMER hier. Jedes Schema liest auch das
      ERGEBNIS des fremden Gutachtens mit (`rnd_jahre`,
      `verkehrswert_eur`, `gebaeudeanteil_pct`) — aber als
      Vergleichswert, nie als Übernahme. Eine übernommene Zahl, die
      niemand gegenprüft, ist eine Behauptung.

   3. `foto` fehlt: Bilder gehen bei uns über `extractBeleg` (Vision).
═══════════════════════════════════════════════════════════════════════════ */

/* ── Klassifikation ───────────────────────────────────────────────────────
   v1678c — `leit` gegen `keywords`.

   Ein Wort ist nicht so viel wert wie das andere. „Kaufpreis", „Notar"
   und „Käufer" stehen in JEDEM Immobiliendokument; „Kaufpreisaufteilung"
   oder „BFH IX R 12/21" stehen nur in einem. Mit einer flachen Zählung
   gewann deshalb `kaufvertrag` gegen `kpt` an einer echten
   Kaufpreisaufteilung — zwei Treffer gegen zwei Treffer, und bei
   Gleichstand entscheidet die Reihenfolge im Objekt.

   `leit` sind die beweisenden Begriffe: 3 Punkte im Text, 6 im
   Dateinamen. `keywords` sind Beiwerk: 1 und 2. Ein einziger
   Leitbegriff schlägt damit jedes Beiwerk.
   ───────────────────────────────────────────────────────────────────── */
const DOKUMENT_TYPEN = {
  grundbuch: {
    label: 'Grundbuchauszug',
    /* v3016c · gemessen am Wohnungsgrundbuch Sachsenstr.: es zitiert Teilungserklaerung und
       Aufteilungsplan und wurde als Teilungserklaerung erkannt; Datei hiess „GB Auszug" */
    leit: ['Grundbuchauszug', 'Bestandsverzeichnis', 'Abteilung III', 'Wohnungsgrundbuch', 'Grundbuch von', 'GB Auszug', 'GB-Auszug'],
    keywords: ['Grundbuch', 'Abteilung I', 'Abteilung II', 'Abteilung III',
               'Bestandsverzeichnis', 'Blatt', 'Amtsgericht']
  },
  kataster: {
    label: 'Katasterauszug',
    leit: ['Liegenschaftskataster', 'ALKIS', 'Katasteramt'],
    keywords: ['Liegenschaftskataster', 'ALKIS', 'Flurstück', 'Gemarkung',
               'Katasteramt', 'Flur']
  },
  kaufvertrag: {
    label: 'Kaufvertrag',
    leit: ['Kaufvertrag', 'Auflassung', 'UR-Nr'],
    keywords: ['Kaufvertrag', 'Notar', 'UR-Nr', 'Kaufpreis', 'Auflassung',
               'Verkäufer', 'Käufer', 'Miteigentumsanteil']
  },
  weg_protokoll: {
    label: 'WEG-Protokoll',
    leit: ['Eigentuemerversammlung', 'Eigentümerversammlung', 'Instandhaltungsrücklage', 'WEG-Protokoll'],
    keywords: ['Eigentümerversammlung', 'WEG', 'Beschluss', 'Verwalter',
               'Instandhaltungsrücklage', 'Hausgeld', 'Protokoll']
  },
  boris: {
    label: 'Bodenrichtwert-Auszug',
    leit: ['Bodenrichtwert', 'BORIS', 'Bodenrichtwertzone'],
    keywords: ['Bodenrichtwert', 'BORIS', 'BRW', 'Bodenrichtwertzone',
               'Gutachterausschuss', 'Bauland']
  },
  vwg_vorgutachten: {
    label: 'Verkehrswertgutachten',
    leit: ['Verkehrswertgutachten', 'NHK 2010', '§ 194 BauGB'],
    keywords: ['Verkehrswertgutachten', 'Sachwertverfahren', 'NHK 2010',
               '§ 194 BauGB', 'Verkehrswert']
  },
  rndg: {
    label: 'Restnutzungsdauergutachten',
    leit: ['Restnutzungsdauer', 'RNDG', 'Punktrastermethode', 'Modernisierungspunkte'],
    keywords: ['Restnutzungsdauer', 'RNDG', '§ 7 Abs. 4', 'Punktrastermethode',
               'Modernisierungspunkte']
  },
  kpt: {
    label: 'Kaufpreisaufteilung',
    leit: ['Kaufpreisaufteilung', 'KPT', 'Jacoby', 'BFH IX R 12/21', 'umgekehrten Ertragswertmethode', 'steuerlich absetzbarer Gebäudeanteil'],
    keywords: ['Kaufpreisaufteilung', 'Jacoby', 'Aufteilung Gebäude und Boden',
               'BFH IX R 12/21', 'umgekehrten Ertragswertmethode',
               'Kapitalisierungsfaktor', 'Bodenwertverzinsung',
               'steuerlich absetzbarer Gebäudeanteil']
  },
  /* v3016 · Marcel 28.10.2026: „es soll einfach alles verwertbare aus allen dokumenten
     entnommen werden". Vier neue Arten. Persoenliche Unterlagen eines Mieters
     (Bonitaet, Bescheide, Zahlungsbestaetigungen) werden ERKANNT und NICHT ausgelesen. */
  energieausweis: {
    label: 'Energieausweis',
    leit: ['Energieausweis', 'Endenergiebedarf', 'Endenergieverbrauch', 'Primärenergiebedarf', 'Energieeffizienzklasse'],
    keywords: ['GEG', 'GModG', 'EnEV', 'kWh', 'Energieträger', 'Modernisierungsempfehlungen', 'Gebäudenutzfläche']
  },
  teilungserklaerung: {
    label: 'Teilungserklärung',
    leit: ['Teilungserklärung', 'Teilungserklaerung', 'Gemeinschaftsordnung', 'Aufteilungsplan', 'Abgeschlossenheitsbescheinigung'],
    keywords: ['Sondereigentum', 'Gemeinschaftseigentum', 'Sondernutzungsrecht', 'Miteigentumsanteil', 'Wohnungseigentumsgesetz']
  },
  mietvertrag: {
    label: 'Mietvertrag',
    leit: ['Mietvertrag', 'Wohnraummietvertrag', 'Mietvertrages', 'Gewerbemietvertrag'],
    keywords: ['Vermieter', 'Mieter', 'Mietbeginn', 'Kaution', 'Betriebskosten', 'Nettokaltmiete', 'Staffelmiete']
  },
  mietaufstellung: {
    label: 'Mieterliste',
    leit: ['Mieterliste', 'Mietaufstellung', 'Mieterübersicht', 'Mietenliste', 'Mieteinnahmen je Einheit'],
    keywords: ['Einheit', 'Wohnung', 'Kaltmiete', 'leerstehend', 'Leerstand', 'Mietbeginn', 'Summe']
  },
  /* v3017 · Marcel 28.10.2026: „den Wirtschaftsplan oder die Abrechnung hochladen, damit Hausgeld
     bzw. Umlage und nicht umlagefähige Kosten automatisch gesetzt werden können" */
  hausgeld: {
    label: 'Wirtschaftsplan / Hausgeldabrechnung',
    leit: ['Wirtschaftsplan', 'Einzelwirtschaftsplan', 'Gesamtwirtschaftsplan', 'Hausgeldabrechnung', 'Jahresabrechnung', 'Einzelabrechnung', 'Gesamtabrechnung', 'Hausgeldvorauszahlung'],
    keywords: ['Umlageschlüssel', 'umlagefähig', 'nicht umlagefähig', 'Erhaltungsrücklage', 'Instandhaltungsrücklage', 'Verwaltervergütung', 'Abrechnungszeitraum', 'Vorauszahlung', 'Hausgeld']
  },
  /* v3017 · Marcel 28.10.2026: „werden Baulasten … auch ausgelesen?" - Baulasten stehen nicht
     im Grundbuch, sondern im Baulastenverzeichnis der unteren Bauaufsicht */
  baulasten: {
    label: 'Baulastenauskunft',
    leit: ['Baulastenverzeichnis', 'Baulastenauskunft', 'Baulastenblatt', 'Auskunft aus dem Baulastenverzeichnis'],
    keywords: ['Baulast', 'Bauaufsicht', 'Abstandsfläche', 'Stellplatz', 'Zufahrt', 'Vereinigungsbaulast', 'übernimmt die Verpflichtung']
  },
  /* v3982 · F11 Gesamt-Flow 22.11.2026: Mieterhöhungsverlangen, Betriebskostenabrechnung, Sanierungsangebot und
     Darlehensvertrag hatten keine Art. Sie liefen als Marktbericht durch und die KI füllte Lage, Marktmiete
     (7,92 €/m² aus dem Mieterhöhungsschreiben) und Baujahr (1970 aus der Baualtersklasse), teils vorgehakt. */
  mieterhoehung: {
    label: 'Mieterhöhungsverlangen',
    leit: ['Mieterhöhungsverlangen', 'Mieterhoehungsverlangen', 'Zustimmung zur Mieterhöhung', 'Erhöhung der Nettokaltmiete', 'Mieterhöhung nach § 558', 'Mieterhoehung'],
    keywords: ['§ 558 BGB', 'Mietspiegel', 'ortsübliche Vergleichsmiete', 'Zustimmung', 'Kappungsgrenze', 'Vergleichswohnungen']
  },
  betriebskosten: {
    label: 'Betriebskostenabrechnung',
    leit: ['Betriebskostenabrechnung', 'Nebenkostenabrechnung', 'Heizkostenabrechnung', 'Betriebskostenaufstellung'],
    keywords: ['Betriebskostenverordnung', 'Vorauszahlungen', 'Nachzahlung', 'Guthaben', 'Umlageschlüssel', 'Abrechnungszeitraum', 'Grundsteuer', 'Müllabfuhr']
  },
  sanierungsangebot: {
    label: 'Sanierungsangebot / Kostenvoranschlag',
    leit: ['Kostenvoranschlag', 'Angebotssumme', 'Angebot Nr', 'Leistungsverzeichnis', 'Auftragsbestätigung'],
    keywords: ['Angebot', 'Summe netto', 'Umsatzsteuer', 'Bauvorhaben', 'Ausführung', 'Lohnkosten', 'Position']
  },
  darlehensvertrag: {
    label: 'Darlehensvertrag',
    /* v5250f2 · auch die KfW-Kreditzusage (T1 30.11.2026 lief sie als „Art unklar“), gelesen wird sie als Darlehen II */
    leit: ['Darlehensvertrag', 'Nettodarlehensbetrag', 'Sollzinsbindung', 'Effektiver Jahreszins', 'Tilgungsfreie Anlaufzeit', 'Annuitätendarlehen', 'Kreditzusage', 'Darlehenszusage', 'Tilgungszuschuss', 'tilgungsfreie Anlaufjahre'],
    keywords: ['Darlehensnehmer', 'Darlehensgeber', 'Sollzins', 'Tilgung', 'Zinsbindung', 'Sondertilgung', 'Auszahlung', 'Grundschuld']
  },
  mieter_unterlagen: {
    label: 'Persönliche Unterlagen eines Mieters',
    leit: ['Mietzahlungsbestätigung', 'Mietschuldenfreiheit', 'Selbstauskunft', 'Rentenbescheid', 'Gehaltsabrechnung', 'Lohnabrechnung', 'SCHUFA', 'Bonitätsauskunft', 'Entschädigungsrente'],
    keywords: ['Rente', 'Einkommen', 'Arbeitgeber']
  },
  /* v5610dk · Marcel 01.12.2026: Grundsteuerbescheid, Modernisierungsliste, Wohnflächenberechnung und Grundrisse
     eines MFH-Pakets liefen alle als „Art unklar“. Eigene Arten mit beweisenden Leitbegriffen. */
  grundsteuerbescheid: {
    label: 'Grundsteuerbescheid',
    leit: ['Grundbesitzabgaben', 'Grundsteuerbescheid', 'Festsetzung der Grundsteuer', 'Festsetzungen Grundsteuer', 'Grundsteuermessbetrag', 'Grundsteuer B'],
    keywords: ['Hebesatz', 'Messbetrag', 'Jahressteuer', 'Straßenreinigung', 'Winterdienst', 'Kassenzeichen', 'Fälligkeit']
  },
  modernisierungsliste: {
    label: 'Modernisierungsliste',
    leit: ['Modernisierungsmaßnahmen', 'Modernisierungsmassnahmen', 'Renovierungsmaßnahmen', 'Renovierungsmassnahmen', 'Erhaltungsmaßnahmen', 'Aufstellung der Modernisierungen', 'Modernisierungsliste', 'Sanierungshistorie'],
    keywords: ['Maßnahme', 'Erneuerung', 'Renovierung', 'Austausch', 'Heizungsanlage', 'Fenster', 'Dach']
  },
  wohnflaechenberechnung: {
    label: 'Wohnflächenberechnung',
    leit: ['Wohnflächenberechnung', 'Wohnflaechenberechnung', 'Berechnung der Wohnfläche', 'Wohnflächenverordnung', 'DIN 283', 'Wohnfläche insgesamt'],
    keywords: ['WoFlV', 'Wohnzimmer', 'Schlafzimmer', 'Küche', 'Bad', 'Flur', 'umbauter Raum', 'Grundfläche']
  },
  grundriss: {
    label: 'Grundriss',
    leit: ['Grundriss', 'Grundrisse', 'Grundrissplan'],
    keywords: ['M 1:100', 'M 1:50', 'Wohnzimmer', 'Schlafzimmer', 'Kinderzimmer', 'Diele', 'Balkon']
  },
  marktbericht: {
    label: 'Marktbericht',
    leit: ['Grundstücksmarktbericht', 'Kaufpreissammlung', 'Marktbericht'],
    keywords: ['Marktbericht', 'Grundstücksmarktbericht', 'Immobilienmarkt',
               'Kaufpreissammlung', 'Vergleichspreise']
  }
};

/**
 * Erkennt die Dokumentart per Stichwort-Treffer.
 * Der Dateiname zählt dreifach so stark wie ein Treffer im Text — wer
 * eine Datei „RNDG Am Markt 18.pdf" nennt, sagt damit mehr als ein
 * beiläufiges Wort auf Seite 14.
 *
 * @returns {{typ: string|null, label: string|null, sicherheit: number, alle: object}}
 */
function klassifiziere(text, dateiname) {
  const t = String(text || '').toLowerCase().slice(0, 5000);
  const d = String(dateiname || '').toLowerCase();

  const alle = {};
  let bester = null, besterScore = 0, besterLeit = 0;

  Object.keys(DOKUMENT_TYPEN).forEach(function (id) {
    const def = DOKUMENT_TYPEN[id];
    const leit = def.leit || [];
    const kws = def.keywords || [];
    if (!kws.length && !leit.length) return;

    let score = 0, leitTreffer = 0;

    /* Leitbegriffe zuerst — sie entscheiden. */
    leit.forEach(function (kw) {
      const k = kw.toLowerCase();
      if (t.indexOf(k) !== -1) { score += 3; leitTreffer++; }
      if (d.indexOf(k) !== -1) { score += 6; leitTreffer++; }
    });
    /* Beiwerk: bestätigt, beweist aber nichts allein. */
    kws.forEach(function (kw) {
      const k = kw.toLowerCase();
      if (leit.indexOf(kw) !== -1) return;   /* nicht doppelt zählen */
      if (t.indexOf(k) !== -1) score += 1;
      if (d.indexOf(k) !== -1) score += 2;
    });

    alle[id] = score;
    if (score > besterScore) { besterScore = score; bester = id; besterLeit = leitTreffer; }
  });

  /* v1678b — NICHT gegen die Stichwortzahl normalisieren.
     ─────────────────────────────────────────────────────
     Das Modul rechnet `score / (len(keywords) * 3)`. Damit wird eine
     Art umso schwerer erkannt, je sorgfältiger ihre Stichwortliste
     gepflegt ist: `kpt` führt acht Stichwörter, `rndg` fünf. Gemessen
     an einer echten Kaufpreisaufteilung, in der „Kaufpreisaufteilung"
     UND „umgekehrten Ertragswertmethode" wörtlich stehen: 2/24 = 0,08
     — unter der Schwelle, also „unbekannt", während ein einzelner
     schwacher Treffer bei einer schlanken Liste durchkommt.

     Ein Maß, das die gründlichere Liste bestraft, misst die Liste und
     nicht das Dokument. Deshalb zählen jetzt die TREFFER selbst:
     zwei Punkte genügen (ein Wort im Text plus eines im Dateinamen,
     oder zwei im Text). Die Sicherheit ist der Score gegen sechs
     Punkte gedeckelt — bei sechs ist die Sache klar.

     v1678c: Die Schwelle ist jetzt ein LEITBEGRIFF oder vier Punkte
     Beiwerk. Allein „Kaufpreis" und „Käufer" reichen nicht mehr aus,
     um ein Dokument zum Kaufvertrag zu erklären.                     */
  const sicherheit = Math.min(1, besterScore / 9);
  const reicht = besterLeit >= 1 || besterScore >= 4;

  if (!bester || !reicht) {
    return {
      typ: null, label: null,
      sicherheit: Math.round(sicherheit * 100) / 100,
      punkte: besterScore, leitbegriffe: besterLeit, alle: alle
    };
  }
  return {
    typ: bester,
    label: DOKUMENT_TYPEN[bester].label,
    sicherheit: Math.round(sicherheit * 100) / 100,
    punkte: besterScore,
    leitbegriffe: besterLeit,
    alle: alle
  };
}

/* ── Extraktionsschemata ──────────────────────────────────────────────── */
const SCHEMATA = {
  grundbuch: {
    einleitung: 'Aus dem folgenden deutschen Grundbuchauszug extrahiere die Daten als JSON.',
    schema: [
      '{',
      '  "amtsgericht": string,',
      '  "blatt_nr": string,',
      /* v2210: keine Namen und Geburtsdaten mehr - nur Anzahl und Anteile (Text wird vorher geschwaerzt) */
      '  "eigentuemer_anzahl": number,',
      '  "eigentuemer_anteile": [string] (z. B. "1/2", "Gesamthand"),',
      '  "flurstuecke": [{"gemarkung": string, "flur": string, "flurstueck": string, "flaeche_m2": number, "nutzung": string}],',
      '  "abt_ii": [{"lfd_nr": string, "art": string, "berechtigter_art": string (Person / Gemeinde / Versorger / Unternehmen - KEIN Name), "eingetragen_am": string}],',
      '  "abt_iii": [{"lfd_nr": string, "betrag_eur": number, "glaubiger": string, "eingetragen_am": string}],',
      '  "grundschulden_gesamt_eur": number,',
      /* v3016 · Wohnungsgrundbuch: MEA und Sondereigentum; Lasten als Risiko */
      '  "wohnungsgrundbuch": boolean,',
      '  "miteigentumsanteil": string (z. B. "125,5/1.000"),',
      '  "sondereigentum": string (Beschreibung laut Bestandsverzeichnis, z. B. "Wohnung im EG links Nr. 1 laut Aufteilungsplan"),',
      '  "sondernutzungsrechte": [string],',
      '  "gemarkung": string, "flur": string, "flurstueck": string (das erste Flurstueck),',
      '  "grundstuecksflaeche_m2": number (Flaeche des ganzen Grundstuecks laut Bestandsverzeichnis),',
      '  "risiken": [{"titel": string (kurz), "beschreibung": string (1-2 Saetze: was steht da, was folgt daraus fuer einen Kaeufer/Investor), "schwere": "hoch"|"mittel"|"niedrig", "kosten_eur": number|null, "jahr": number|null, "fundstelle": string (Seite/TOP/Abteilung)}] (Lasten in Abt. II wie Wegerecht, Leitungsrecht, Vorkaufsrecht, Niessbrauch, Wohnrecht, Zwangsversteigerungs- oder Sanierungsvermerk; Rangfolge und Abloesung in Abt. III)',
      '}'
    ],
    zahlen: { grundschulden_gesamt_eur: [0, 1e9] }
  },

  kataster: {
    einleitung: 'Aus dem folgenden deutschen Katasterauszug (ALKIS) extrahiere die Daten als JSON.',
    schema: [
      '{',
      '  "gemarkung": string,',
      '  "flurstuecke": [{"flur": string, "flurstueck": string, "flaeche_m2": number, "nutzungsart": string, "lage": string}],',
      '  "koordinaten_utm32": {"east": number, "north": number},',
      '  "aktualitaet": string (Datum),',
      '  "amt": string',
      '}'
    ],
    zahlen: {}
  },

  kaufvertrag: {
    einleitung: 'Aus dem folgenden deutschen Kaufvertrag extrahiere die Daten als JSON.',
    schema: [
      '{',
      '  "notar": string,',
      '  "ur_nr": string,',
      '  "kaufdatum": string DD.MM.JJJJ,',
      '  "kaufpreis_eur": number,',
      '  "nebenkosten_eur": number (Notar + Grundbuch + Makler + Grunderwerbsteuer, falls angegeben),',
      '  "grunderwerbsteuer_pct": number,',
      /* v2210: Käufer und Verkäufer nur als Anzahl - keine Namen, keine Anschriften */
      '  "verkaeufer_anzahl": number,',
      '  "kaeufer_anzahl": number,',
      '  "objekt": {"adresse": string, "flurstueck": string, "miteigentumsanteil": string, "raeume": string},',
      '  "reparaturbedarf_eur": number (nur falls kaufpreismindernd),',
      '  "inventar_eur": number|null (im Kaufpreis enthaltener Betrag fuer mitverkauftes Inventar, z. B. Einbaukuechen, nur wenn ausdruecklich genannt),',
      '  "inventar_nur_kueche": boolean|null (true, wenn das Inventar nur aus Einbaukuechen besteht),',
      '  "besitzuebergang": string|null DD.MM.JJJJ (Uebergang von Besitz, Nutzen und Lasten, nur wenn als Datum genannt)',
      '}'
    ],
    zahlen: {
      inventar_eur: [0, 1e7],
      kaufpreis_eur: [0, 1e9],
      nebenkosten_eur: [0, 1e8],
      grunderwerbsteuer_pct: [0, 15],
      reparaturbedarf_eur: [0, 1e8]
    }
  },

  weg_protokoll: {
    einleitung: 'Aus dem folgenden Protokoll einer Eigentuemerversammlung extrahiere die Daten als JSON.',
    schema: [
      '{',
      '  "versammlungsdatum": string DD.MM.JJJJ,',
      '  "verwalter": string,',
      '  "instandhaltungsruecklage_eur": number,',
      '  "hausgeld_monatlich_eur": number,',
      /* v3211 · Raten, Betrag der Wohnung, Fälligkeit und Status - bis v3210 nur {beschreibung, betrag_eur, jahr};
         betrag_eur bleibt als Name des Gesamtbetrags, damit alte und neue Auswertungen gleich gelesen werden */
      '  "sonderumlagen_geplant": [{"beschreibung": string, "betrag_eur": number (Betrag der ganzen Gemeinschaft), "betrag_einheit_eur": number|null (Betrag einer bestimmten Wohnung, nur wenn im Dokument genannt), "jahr": number (Jahr der Faelligkeit), "faellig": string|null DD.MM.JJJJ, "raten": [{"faellig": string|null DD.MM.JJJJ, "jahr": number|null, "betrag_gesamt_eur": number|null, "betrag_einheit_eur": number|null}], "status": "beschlossen"|"angekuendigt"}],',
      '  "beschluesse_wichtig": [string],',
      /* v4530f · Marcel 24.11.2026: „WEG-Protokolle … eine komplette Aufstellung (Beschlüsse, Sonderumlagen, Rücklage, Maßnahmen,
         Streitpunkte mit Datum und Betrag)“. Jeder Tagesordnungspunkt mit Ergebnis und Betrag; beschluesse_wichtig bleibt für ältere Leser */
      '  "beschluesse": [{"top": string|null (TOP-Nummer), "titel": string (kurz, was beschlossen oder abgestimmt wurde), "ergebnis": "angenommen"|"abgelehnt"|"vertagt"|"zur Kenntnis", "betrag_eur": number|null (Betrag der ganzen Gemeinschaft, wenn genannt), "frist": string|null (Datum oder Jahr der Umsetzung)}] (ALLE Tagesordnungspunkte mit Abstimmung, nicht nur die wichtigen),',
      '  "geplante_sanierungen": [{"gewerk": string, "jahr": number, "kosten_geschaetzt_eur": number, "status": "beschlossen"|"geplant"|"angeboten"|"erledigt"|null}],',
      /* v7360 · Befund Videodreh 10.12.: das Flachdach aus den Protokollen 2024/2025 stand weiter als hohes Risiko, obwohl das Protokoll 2026
         (TOP 2) es als abgeschlossen und abgenommen fuehrt. Abgeschlossene Massnahmen und Ruecklagenstaende mit Stichtag, damit DealPilot
         ueber die Dateien abgleichen kann (mcp/dokumente.js massnahmenAbgleich) */
      '  "massnahmen_abgeschlossen": [{"gewerk": string (Bauteil bzw. Gewerk, z. B. Flachdach, Fassade, Fenster, Heizung, Keller), "titel": string (kurz), "abgeschlossen_am": string|null DD.MM.JJJJ (Datum der Abnahme bzw. Fertigstellung), "kosten_eur": number|null (Schlussrechnung bzw. tatsaechliche Gesamtkosten der ganzen Gemeinschaft, eine Entnahme aus der Ruecklage allein ist KEINE Gesamtkosten), "fundstelle": string|null (TOP bzw. Abschnitt)}] (nur Massnahmen, die laut DIESEM Dokument abgeschlossen, abgenommen oder erledigt sind),',
      '  "ruecklage_staende": [{"stichtag": string DD.MM.JJJJ, "betrag_eur": number, "voraussichtlich": boolean (true bei geplantem bzw. voraussichtlichem Stand), "fundstelle": string|null (TOP bzw. Abschnitt)}] (jeder genannte Stand der Erhaltungsruecklage der ganzen Gemeinschaft mit seinem Stichtag),',
      /* v3016 · Marcel 28.10.2026: „WEG Protokolle sollen ausgewertet werden und die
         wichtigsten Punkte rausgezogen werden und risiken beschrieben werden" */
      '  "art": "Protokoll"|"Einladung"|"Wirtschaftsplan"|"Jahresabrechnung",',
      '  "ruecklage_stand_eur": number (Stand der Erhaltungsruecklage der ganzen Gemeinschaft),',
      '  "ruecklage_zufuehrung_jahr_eur": number,',
      '  "wirtschaftsplan_gesamt_eur": number,',
      '  "kernpunkte": [string] (die 3-8 wichtigsten Punkte fuer einen Kaeufer, je ein Satz mit Zahl wo vorhanden),',
      '  "maengel": [string] (genannte Schaeden und Maengel am Gemeinschaftseigentum),',
      '  "rechtsstreitigkeiten": [string],',
      '  "hausgeldrueckstaende": string,',
      '  "verwalterwechsel": string,',
      '  "risiken": [{"titel": string (kurz), "beschreibung": string (1-2 Saetze: was steht da, was folgt daraus fuer einen Kaeufer/Investor), "schwere": "hoch"|"mittel"|"niedrig", "kosten_eur": number|null, "jahr": number|null, "fundstelle": string (Seite/TOP/Abteilung)}]',
      '}',
      'Sonderumlagen: status "beschlossen" nur, wenn die Versammlung die Umlage per Beschluss festgesetzt hat; nur angekuendigt, diskutiert, vertagt oder fuer spaeter in Aussicht gestellt = "angekuendigt". Wird in Raten gezahlt (z. B. "in 2 Raten zum 01.03. und 01.09.2027" oder ueber zwei Jahre), jede Rate einzeln in "raten" mit ihrer Faelligkeit und ihrem Betrag; bei "gleichen Raten" den Gesamtbetrag durch die Zahl der Raten teilen. Ohne Raten bleibt "raten" leer und "faellig" traegt den Termin. Keinen Betrag oder Termin erfinden: was nicht im Dokument steht, ist null.'
    ],
    zahlen: {
      instandhaltungsruecklage_eur: [0, 1e8],
      hausgeld_monatlich_eur: [0, 100000]
    }
  },

  boris: {
    einleitung: 'Aus dem folgenden Bodenrichtwert-Auszug (BORIS) extrahiere die Daten als JSON.',
    schema: [
      '{',
      '  "brw_eur_m2": number,',
      '  "stichtag": string DD.MM.JJJJ,',
      '  "zone_nr": string,',
      '  "zone_bezeichnung": string,',
      '  "nutzung": string,',
      '  "beitragsfrei": boolean,',
      '  "gutachterausschuss": string,',
      '  "veroeffentlicht_am": string DD.MM.JJJJ',
      '}'
    ],
    zahlen: { brw_eur_m2: [0, 100000] }
  },

  vwg_vorgutachten: {
    einleitung: 'Aus dem folgenden Verkehrswertgutachten extrahiere die Kernzahlen als JSON.',
    schema: [
      '{',
      '  "gutachten_nr": string,',
      '  "sachverstaendiger": string,',
      '  "verkehrswert_eur": number,',
      '  "stichtag": string DD.MM.JJJJ,',
      '  "objekt": {"adresse": string, "baujahr": number, "wohnflaeche_m2": number, "bgf_m2": number, "grundstuecksflaeche_m2": number},',
      '  "bodenrichtwert_eur_m2": number,',
      '  "bodenwert_eur": number,',
      '  "sachwertfaktor": number,',
      '  "restnutzungsdauer_jahre": number,',
      '  "gesamtnutzungsdauer_jahre": number',
      '}'
    ],
    zahlen: {
      verkehrswert_eur: [0, 1e9],
      bodenrichtwert_eur_m2: [0, 100000],
      bodenwert_eur: [0, 1e9],
      sachwertfaktor: [0.1, 5],
      restnutzungsdauer_jahre: [0, 120],
      gesamtnutzungsdauer_jahre: [10, 120]
    }
  },

  rndg: {
    einleitung: 'Aus dem folgenden Restnutzungsdauergutachten extrahiere die Kernzahlen als JSON.',
    schema: [
      '{',
      '  "gutachten_nr": string,',
      '  "objekt_adresse": string,',
      '  "baujahr": number,',
      '  "bewertungsstichtag": string DD.MM.JJJJ,',
      '  "gnd_jahre": number (Gesamtnutzungsdauer),',
      '  "rnd_jahre": number (Restnutzungsdauer laut Gutachten),',
      '  "modernisierungspunkte": number (0 bis 20, Anlage 2 ImmoWertV),',
      '  "verfahren_gewaehlt": string, einer von "Linear"/"Punktraster"/"Technisch",',
      '  "ausstattung": {"veraltet_pct": number, "standard_pct": number, "gehoben_pct": number}',
      '}'
    ],
    zahlen: {
      baujahr: [1500, 2100],
      gnd_jahre: [10, 120],
      rnd_jahre: [0, 120],
      modernisierungspunkte: [0, 20]
    },
    pflicht: ['baujahr', 'gnd_jahre']
  },

  /* Den gibt es im Modul NICHT — dort wird `kpt` nur klassifiziert.
     Die Feldnamen sind exakt die von POST /bmf/aufteilung, damit das
     Ergebnis ohne Umbenennen in die amtliche Vorlage geht. Genau an
     falschen Feldnamen ist v1669 gescheitert: fuenf verworfene Felder,
     Bodenwert um Faktor 2,9 daneben, Antwort sah plausibel aus.      */
  kpt: {
    /* v1678d — der Prompt widersprach sich selbst: „nicht die
       Ergebnisse" stand ueber einem Schema, das zwei Ergebnisfelder
       abfragt. Die KI hat gehorcht und beide leer gelassen, obwohl
       94,35 % und 7.617,56 € woertlich im Text standen. Jetzt ist die
       Trennung benannt statt verneint.                              */
    einleitung: [
      'Aus der folgenden Kaufpreisaufteilung (Gutachten zur Aufteilung des',
      'Kaufpreises auf Grund und Boden und Gebaeude) extrahiere zweierlei als JSON:',
      '',
      '(A) die EINGANGSDATEN, mit denen das Gutachten gerechnet hat, und',
      '(B) genau zwei ERGEBNISSE des Gutachtens — sie tragen im Schema',
      '    ausdruecklich die Endung "_laut_gutachten" und werden nur zum',
      '    Abgleich benoetigt.',
      '',
      'Fuelle BEIDE Gruppen, soweit sie im Text stehen.'
    ].join('\n'),
    schema: [
      '{',
      '  "lage": string (Anschrift des Objekts),',
      '  "kaufpreis": number (Kaufpreis inklusive Nebenkosten, Euro),',
      '  "kaufdatum": string DD.MM.JJJJ,',
      '  "baujahr": number (urspruengliches Baujahr),',
      '  "wohnflaeche": number (Wohn-/Nutzflaeche in m2),',
      '  "grundstuecksgroesse": number (m2),',
      '  "bodenrichtwert": number (Euro je m2),',
      '  "mea_zaehler": number (Zaehler des Miteigentumsanteils, z.B. 15.11),',
      '  "mea_nenner": number (Nenner, z.B. 1000),',
      '  "miete_monatlich": number (Nettokaltmiete monatlich inkl. Stellplaetze),',
      '  "liegenschaftszinssatz": number (in Prozent, z.B. 2.5),',
      '  "gebaeudeanteil_pct_laut_gutachten": number (ERGEBNIS des Gutachtens, nur zum Vergleich),',
      '  "bodenwert_eur_laut_gutachten": number (ERGEBNIS des Gutachtens, nur zum Vergleich)',
      '}'
    ],
    zahlen: {
      kaufpreis: [0, 1e9],
      baujahr: [1500, 2100],
      wohnflaeche: [1, 100000],
      grundstuecksgroesse: [0, 1e7],
      bodenrichtwert: [0, 100000],
      mea_zaehler: [0, 1e6],
      mea_nenner: [1, 1e6],
      miete_monatlich: [0, 1e6],
      liegenschaftszinssatz: [0, 15],
      gebaeudeanteil_pct_laut_gutachten: [0, 100],
      bodenwert_eur_laut_gutachten: [0, 1e9]
    },
    pflicht: ['kaufpreis', 'baujahr', 'wohnflaeche']
  },

  energieausweis: {
    einleitung: 'Aus dem folgenden Energieausweis (GEG bzw. GModG) extrahiere die Daten als JSON.',
    schema: [
      '{',
      '  "ausweisart": "Bedarf"|"Verbrauch",',
      '  "gueltig_bis": string DD.MM.JJJJ,',
      '  "energieeffizienzklasse": string (A+ bis H),',
      '  "endenergie_kwh_m2a": number,',
      '  "primaerenergie_kwh_m2a": number,',
      '  "wesentlicher_energietraeger": string,',
      '  "baujahr_gebaeude": number,',
      '  "baujahr_waermeerzeuger": number,',
      '  "anzahl_wohnungen": number,',
      '  "gebaeudenutzflaeche_m2": number,',
      '  "modernisierungsempfehlungen": [string],',
      '  "gemarkung": string, "flur": string, "flurstueck": string (falls im selben Dokument eine Flurkarte oder ein Katasterauszug steht),',
      '  "grundstuecksflaeche_m2": number (nur aus einer Flurkarte/einem Katasterauszug im selben Dokument),',
      '  "risiken": [{"titel": string (kurz), "beschreibung": string (1-2 Saetze: was steht da, was folgt daraus fuer einen Kaeufer/Investor), "schwere": "hoch"|"mittel"|"niedrig", "kosten_eur": number|null, "jahr": number|null, "fundstelle": string (Seite/TOP/Abteilung)}] (z. B. Klasse F-H, Waermeerzeuger aelter als 30 Jahre als Kostenpunkt ohne Pflicht, Ausweis abgelaufen)',
      '}'
    ],
    zahlen: { endenergie_kwh_m2a: [0, 1000], primaerenergie_kwh_m2a: [0, 1500], baujahr_gebaeude: [1500, 2100], baujahr_waermeerzeuger: [1900, 2100], anzahl_wohnungen: [1, 1000], gebaeudenutzflaeche_m2: [1, 1e6], grundstuecksflaeche_m2: [1, 1e7] }
  },

  teilungserklaerung: {
    einleitung: 'Aus der folgenden Teilungserklaerung (mit Gemeinschaftsordnung, Baubeschreibung, Aufteilungsplan oder Nachtraegen) extrahiere die Daten als JSON.',
    schema: [
      '{',
      '  "urkunde_datum": string DD.MM.JJJJ,',
      '  "dokumentteil": "Teilungserklaerung"|"Gemeinschaftsordnung"|"Baubeschreibung"|"Aufteilungsplan"|"Nachtrag",',
      '  "einheiten_anzahl": number,',
      '  "einheiten": [{"nr": string, "lage": string, "art": "Wohnung"|"Gewerbe"|"Garage"|"Stellplatz"|"Keller", "mea": string, "wfl_m2": number, "zimmer": number}],',
      '  "mea_nenner": number (z. B. 1000),',
      '  "sondernutzungsrechte": [string],',
      '  "kostenverteilung": string (Schluessel fuer Hausgeld und Instandhaltung),',
      '  "gebrauchsregeln": [string] (z. B. Vermietung, Gewerbe, Tierhaltung, kurzzeitige Vermietung),',
      '  "nachtraege": [string] (was ein Nachtrag aendert),',
      '  "baubeschreibung": [string] (Bauweise, Dach, Heizung, Fenster - je ein Satz),',
      '  "baujahr": number, "gemarkung": string, "flur": string, "flurstueck": string, "grundstuecksflaeche_m2": number,',
      '  "risiken": [{"titel": string (kurz), "beschreibung": string (1-2 Saetze: was steht da, was folgt daraus fuer einen Kaeufer/Investor), "schwere": "hoch"|"mittel"|"niedrig", "kosten_eur": number|null, "jahr": number|null, "fundstelle": string (Seite/TOP/Abteilung)}] (z. B. Vermietungsbeschraenkung, Kostenlast einzelner Eigentuemer, Sondernutzung Dritter, unklare Abgrenzung)',
      '}'
    ],
    zahlen: { einheiten_anzahl: [1, 10000], mea_nenner: [1, 1e7], baujahr: [1500, 2100], grundstuecksflaeche_m2: [1, 1e7] }
  },

  mietvertrag: {
    einleitung: 'Aus dem folgenden Mietvertrag extrahiere die Vertragsdaten als JSON. KEINE Namen, Anschriften oder Bankdaten der Mieter.',
    schema: [
      '{',
      '  "mietbeginn": string DD.MM.JJJJ,',
      '  "vertragsart": "unbefristet"|"staffel"|"index"|"zeitmiete"|"gewerbe"|"moebliert",',
      '  "befristet_bis": string DD.MM.JJJJ,',
      '  "kuendigungsverzicht_bis": string DD.MM.JJJJ,',
      '  "kaltmiete_eur": number (Nettokaltmiete der Wohnung je Monat, OHNE Stellplatz und OHNE gesonderten Kuechen-/Moeblierungszuschlag; die HEUTE geltende Miete: enthaelt das Dokument einen Nachtrag oder eine vereinbarte Mieterhoehung, gilt der neueste Betrag, sein Datum gehoert in letzte_erhoehung),',
      '  "nebenkosten_vorauszahlung_eur": number,',
      '  "heizkosten_vorauszahlung_eur": number,',
      '  "kaution_eur": number,',
      '  "stellplatz_miete_eur": number (Stellplatz-/Garagenmiete je Monat, nur falls im Vertrag genannt),',
      '  "kueche_miete_eur": number (gesondert vereinbarter Kuechen- oder Moeblierungszuschlag je Monat, nur falls genannt),',
      '  "wohnflaeche_m2": number, "zimmer": number,',
      '  "lage_einheit": string (Nummer UND Lage der Wohnung, so wie im Vertrag genannt, z. B. "WE 6, 1. OG Mitte links", "Whg. 3, EG links"),',
      '  "adresse": string (Anschrift des MIETOBJEKTS),',
      '  "staffeln": [{"ab": string DD.MM.JJJJ, "kaltmiete_eur": number}],',
      '  "letzte_erhoehung": string DD.MM.JJJJ,',
      '  "besonderheiten": [string] (Schoenheitsreparaturen, Kleinreparaturen, Moeblierung, Untervermietung),',
      '  "risiken": [{"titel": string (kurz), "beschreibung": string (1-2 Saetze: was steht da, was folgt daraus fuer einen Kaeufer/Investor), "schwere": "hoch"|"mittel"|"niedrig", "kosten_eur": number|null, "jahr": number|null, "fundstelle": string (Seite/TOP/Abteilung)}] (z. B. langer Kuendigungsverzicht, unwirksame Klauseln, Indexmiete, Befristung)',
      '}'
    ],
    zahlen: { kaltmiete_eur: [0, 1e6], nebenkosten_vorauszahlung_eur: [0, 1e5], heizkosten_vorauszahlung_eur: [0, 1e5], kaution_eur: [0, 1e6], stellplatz_miete_eur: [0, 1e4], kueche_miete_eur: [0, 1e4] /* v3670 */, wohnflaeche_m2: [1, 1e5], zimmer: [0, 100] }
  },

  mietaufstellung: {
    einleitung: 'Aus der folgenden Mieterliste / Mietaufstellung eines Mehrfamilienhauses extrahiere JEDE Einheit als JSON. KEINE Mieternamen.',
    schema: [
      '{',
      '  "stichtag": string DD.MM.JJJJ,',
      '  "adresse": string,',
      '  "einheiten": [{"nr": string, "lage": string, "nutzung": "wohnen"|"gewerbe"|"stellplatz"|"garage"|"keller" (keller = vermieteter Keller-, Abstell- oder Lagerraum ohne eigene Wohn- oder Gewerbeflaeche, v3671), "wfl_m2": number, "zimmer": number, "kaltmiete_eur": number (je Monat, OHNE Kuechenmiete/Moeblierungszuschlag), "kueche_miete_eur": number (je Monat, nur wenn die Liste fuer die Einheit eine eigene Kuechen- oder Moeblierungsmiete nennt, sonst weglassen), "nk_vorauszahlung_eur": number, "status": "vermietet"|"leer", "mietbeginn": string DD.MM.JJJJ, "vertragsart": "unbefristet"|"staffel"|"index"|"zeitmiete"|"gewerbe", "letzte_erhoehung": string DD.MM.JJJJ, "kaution_eur": number}],',
      '  "summe_kaltmiete_monat_eur": number,',
      '  "summe_wfl_m2": number,',
      '  "risiken": [{"titel": string (kurz), "beschreibung": string (1-2 Saetze: was steht da, was folgt daraus fuer einen Kaeufer/Investor), "schwere": "hoch"|"mittel"|"niedrig", "kosten_eur": number|null, "jahr": number|null, "fundstelle": string (Seite/TOP/Abteilung)}] (z. B. Leerstand, Gewerbeanteil, viele Altvertraege ohne Erhoehung)',
      '}'
    ],
    zahlen: { summe_kaltmiete_monat_eur: [0, 1e7], summe_wfl_m2: [1, 1e6] }
  },

  /* v3017 */
  hausgeld: {
    einleitung: 'Aus dem folgenden Wirtschaftsplan oder der Hausgeld-/Jahresabrechnung einer Wohnungseigentuemergemeinschaft extrahiere die Daten als JSON. KEINE Namen von Eigentuemern.',
    schema: [
      '{',
      '  "art": "Wirtschaftsplan"|"Jahresabrechnung",',
      '  "jahr": number (Wirtschafts- bzw. Abrechnungsjahr),',
      '  "umfang": "einzel"|"gesamt"|"beides" (Einzelplan/Einzelabrechnung EINER Wohnung, Gesamtplan der ganzen Gemeinschaft oder beides),',
      '  "einheit": string|null (Bezeichnung der Wohnung, z. B. "WE 5" - KEIN Name),',
      '  "mea": string|null (Miteigentumsanteil der Wohnung, z. B. "85/1000"),',
      '  "gesamt": null | {"kosten_jahr_eur": number, "umlagefaehig_jahr_eur": number, "nicht_umlagefaehig_jahr_eur": number (OHNE Ruecklagenzufuehrung), "ruecklage_zufuehrung_jahr_eur": number, "verwaltung_jahr_eur": number},',
      '  "einzel": null | {"hausgeld_monat_eur": number, "kosten_jahr_eur": number, "umlagefaehig_jahr_eur": number, "nicht_umlagefaehig_jahr_eur": number (OHNE Ruecklagenzufuehrung), "ruecklage_zufuehrung_jahr_eur": number, "verwaltung_jahr_eur": number},',
      '  "ruecklage_stand_eur": number|null (Stand der Erhaltungsruecklage der Gemeinschaft),',
      '  "ruecklage_entnahmen": [{"zweck": string, "betrag_eur": number}] (Entnahmen aus der Ruecklage im Jahr, z. B. fuer Reparaturen),',
      '  "dokument_datum": string|null DD.MM.JJJJ (Datum des Dokuments, v7360),',
      /* v7360 · Befund Videodreh 10.12.: das Flachdach aus den Protokollen 2024/2025 stand weiter als hohes Risiko, obwohl das Protokoll 2026
         (TOP 2) es als abgeschlossen und abgenommen fuehrt. Abgeschlossene Massnahmen und Ruecklagenstaende mit Stichtag, damit DealPilot
         ueber die Dateien abgleichen kann (mcp/dokumente.js massnahmenAbgleich) */
      '  "massnahmen_abgeschlossen": [{"gewerk": string (Bauteil bzw. Gewerk, z. B. Flachdach, Fassade, Fenster, Heizung, Keller), "titel": string (kurz), "abgeschlossen_am": string|null DD.MM.JJJJ (Datum der Abnahme bzw. Fertigstellung), "kosten_eur": number|null (Schlussrechnung bzw. tatsaechliche Gesamtkosten der ganzen Gemeinschaft, eine Entnahme aus der Ruecklage allein ist KEINE Gesamtkosten), "fundstelle": string|null (TOP bzw. Abschnitt)}] (nur Massnahmen, die laut DIESEM Dokument abgeschlossen, abgenommen oder erledigt sind),',
      '  "ruecklage_staende": [{"stichtag": string DD.MM.JJJJ, "betrag_eur": number, "voraussichtlich": boolean (true bei geplantem bzw. voraussichtlichem Stand), "fundstelle": string|null (TOP bzw. Abschnitt)}] (jeder genannte Stand der Erhaltungsruecklage der ganzen Gemeinschaft mit seinem Stichtag),',
      '  "sonderumlagen": [{"zweck": string, "betrag_gesamt_eur": number, "betrag_einheit_eur": number|null, "jahr": number, "faellig": string|null DD.MM.JJJJ, "raten": [{"faellig": string|null DD.MM.JJJJ, "jahr": number|null, "betrag_gesamt_eur": number|null, "betrag_einheit_eur": number|null}]}] (in Raten faellig: jede Rate einzeln in "raten", sonst "raten" leer; v3211),',
      '  "abrechnungsergebnis_eur": number|null (nur Jahresabrechnung: Nachzahlung positiv, Guthaben negativ),',
      '  "positionen": [{"bezeichnung": string, "betrag_gesamt_eur": number|null, "betrag_einheit_eur": number|null, "umlagefaehig": true|false|null}]',
      '}',
      'Umlagefaehig heisst: auf Mieter umlegbar nach Betriebskostenverordnung (Heizung, Warmwasser, Wasser/Abwasser, Muell, Strassenreinigung, Gebaeudeversicherung, Hausmeister, Reinigung, Allgemeinstrom, Aufzug, Gartenpflege, Schornsteinfeger). Nicht umlagefaehig: Verwaltung, Instandhaltung/Reparaturen, Bankgebuehren, Rechts- und Beratungskosten. Die Ruecklagenzufuehrung immer getrennt fuehren. Steht im Dokument selbst eine Spalte umlagefaehig/nicht umlagefaehig, gilt sie.'
    ],
    zahlen: { jahr: [1990, 2100] }
  },
  /* v3017 */
  baulasten: {
    einleitung: 'Aus der folgenden Auskunft aus dem Baulastenverzeichnis extrahiere die Daten als JSON. KEINE Namen von Personen.',
    schema: [
      '{',
      '  "auskunft_datum": string DD.MM.JJJJ,',
      '  "behoerde": string (untere Bauaufsicht / Stadt / Kreis),',
      '  "keine_baulasten": boolean (true, wenn die Auskunft ausdruecklich sagt, dass keine Baulasten eingetragen sind),',
      '  "baulasten": [{"blatt": string, "lfd_nr": string, "art": string (z. B. Abstandsflaechenbaulast, Stellplatzbaulast, Zufahrts-/Wegebaulast, Vereinigungsbaulast, Leitungsbaulast, Anbaubaulast), "rolle": "belastet"|"beguenstigt"|null (ist DIESES Grundstueck belastet oder beguenstigt), "inhalt": string (1-2 Saetze Klartext: was darf/muss auf welcher Flaeche), "eingetragen_am": string|null, "flurstueck_belastet": string|null (Nummer des belasteten Flurstuecks), "flurstueck_beguenstigt": string|null (Nummer des beguenstigten Flurstuecks, v7350)}]',
      '}'
    ]
  },

  /* v3982 · F11 */
  mieterhoehung: {
    einleitung: 'Aus dem folgenden Mieterhoehungsverlangen (Schreiben des Vermieters an einen Mieter) extrahiere die Daten als JSON. KEINE Namen von Mietern oder Vermietern.',
    schema: [
      '{',
      '  "einheit": string|null (Bezeichnung der Wohnung, z. B. "WE 5", "Whg. 3", "DG links" - KEIN Name),',
      '  "schreiben_datum": string|null DD.MM.JJJJ,',
      '  "art": "558"|"559"|"staffel"|"index"|"sonstig" (558 = Erhoehung auf die ortsuebliche Vergleichsmiete, 559 = Modernisierungsumlage),',
      '  "bisherige_miete_eur": number (Nettokaltmiete je Monat VOR der Erhoehung),',
      '  "neue_miete_eur": number (verlangte Nettokaltmiete je Monat),',
      '  "wirksam_ab": string DD.MM.JJJJ,',
      '  "wohnflaeche_m2": number|null,',
      '  "begruendung": "mietspiegel"|"vergleichswohnungen"|"gutachten"|"mietdatenbank"|"modernisierung"|"sonstig"|null,',
      '  "vergleichsmiete_qm_eur": number|null (ortsuebliche Vergleichsmiete je m2, NUR wenn als Zahl im Schreiben genannt, keine Baualtersklasse, kein Baujahr),',
      '  "seit_unveraendert_monate": number|null',
      '}'
    ],
    zahlen: { bisherige_miete_eur: [0, 1e5], neue_miete_eur: [0, 1e5], wohnflaeche_m2: [1, 1e4], vergleichsmiete_qm_eur: [1, 100] }
  },
  betriebskosten: {
    einleitung: 'Aus der folgenden Betriebskosten- oder Nebenkostenabrechnung (Vermieter an Mieter oder fuer das ganze Haus) extrahiere die Daten als JSON. KEINE Namen.',
    schema: [
      '{',
      '  "jahr": number (Abrechnungsjahr),',
      '  "umfang": "einheit"|"haus" (Abrechnung fuer EINE Wohnung oder fuer das ganze Haus),',
      '  "einheit": string|null (Bezeichnung der Wohnung, KEIN Name),',
      '  "umlagefaehig_eur": number|null (Summe der umlagefaehigen Kosten im Jahr),',
      '  "nicht_umlagefaehig_eur": number|null (Summe der nicht umlagefaehigen Kosten, z. B. Verwaltung, Instandhaltung, Bankgebuehren - nur wenn genannt),',
      '  "vorauszahlungen_eur": number|null (geleistete Vorauszahlungen im Jahr),',
      '  "ergebnis_eur": number|null (Nachzahlung des Mieters positiv, Guthaben negativ),',
      '  "positionen": [{"bezeichnung": string, "betrag_eur": number, "umlagefaehig": true|false|null}]',
      '}'
    ],
    zahlen: { jahr: [1990, 2100] }
  },
  sanierungsangebot: {
    einleitung: 'Aus dem folgenden Angebot / Kostenvoranschlag eines Handwerksbetriebs extrahiere die Daten als JSON. Firmennamen sind erlaubt, KEINE Namen von Privatpersonen.',
    schema: [
      '{',
      '  "firma": string|null (Name des Betriebs),',
      '  "titel": string|null (Bauvorhaben in wenigen Worten, z. B. "Badmodernisierung WE 5"),',
      '  "angebot_datum": string|null DD.MM.JJJJ,',
      '  "ausfuehrung": string|null (geplante Ausfuehrung, Jahr oder Zeitraum),',
      '  "netto_eur": number|null, "ust_pct": number|null, "brutto_eur": number|null (Angebotssumme inkl. Umsatzsteuer),',
      '  "lohnkosten_eur": number|null (Lohnanteil, falls genannt, fuer § 35a EStG),',
      '  "positionen": [{"bezeichnung": string, "netto_eur": number}],',
      '  "gewerke": [string] (z. B. "Bad", "Fenster", "Dach", "Heizung", "Daemmung")',
      '}'
    ],
    zahlen: { netto_eur: [0, 1e8], brutto_eur: [0, 1e8], ust_pct: [0, 25] }
  },
  darlehensvertrag: {
    einleitung: 'Aus dem folgenden Darlehensvertrag extrahiere die Konditionen als JSON. KEINE Namen oder Anschriften von Darlehensnehmern.',
    schema: [
      '{',
      '  "bank": string|null (Name der Bank mit Rechtsform, z. B. "Musterbank eG"),',
      '  "vertragsnummer": string|null,',
      '  "darlehensart": "annuitaet"|"tilgungsaussetzung"|"endfaellig"|"kfw"|"sonstig",',
      '  "darlehensbetrag_eur": number (Nettodarlehensbetrag, bei einer Kreditzusage der Kreditbetrag),',
      '  "sollzins_pct": number (gebundener Sollzins p. a.),',
      '  "tilgung_pct": number|null (anfaengliche Tilgung p. a.),',
      '  "zinsbindung_jahre": number|null,',
      '  "auszahlung": string|null DD.MM.JJJJ (Auszahlungstag),',
      '  "auszahlungskurs_pct": number|null (100 = kein Disagio),',
      '  "tilgungsfrei_monate": number|null (tilgungsfreie Anlaufzeit in Monaten, Anlaufjahre mal 12, 0 wenn "keine"),',
      '  "tilgungszuschuss_pct": number|null (KfW-Tilgungszuschuss in % des Kreditbetrags, nur wenn genannt),',
      '  "foerderprogramm": string|null (z. B. "KfW 261", nur wenn genannt),',
      '  "rate_monat_eur": number|null (Monatsrate nach der Anlaufzeit),',
      '  "sondertilgung_pct": number|null (jaehrliches Sondertilgungsrecht in % des Darlehensbetrags),',
      '  "bereitstellungszins_pct_monat": number|null, "bereitstellungsfrei_monate": number|null,',
      '  "restschuld_ende_bindung_eur": number|null (laut Tilgungsplan, ohne Sondertilgungen),',
      '  "bauspar_kasse": string|null (nur bei Tilgungsaussetzung mit Bausparvertrag als Tilgungstraeger: Bausparkasse bzw. Tarif),',
      '  "bauspar_vertragsnummer": string|null, "bauspar_summe_eur": number|null (Bausparsumme), "bauspar_sparrate_monat_eur": number|null,',
      '  "bauspar_guthabenzins_pct": number|null, "bauspar_darlehenszins_pct": number|null (Zins des spaeteren Bauspardarlehens)',
      '}'
    ],
    zahlen: { bauspar_summe_eur: [1000, 1e8], bauspar_sparrate_monat_eur: [1, 1e5], bauspar_guthabenzins_pct: [0, 10], bauspar_darlehenszins_pct: [0, 15], darlehensbetrag_eur: [1000, 1e9], sollzins_pct: [0, 20], tilgung_pct: [0, 20], zinsbindung_jahre: [1, 40], tilgungsfrei_monate: [0, 120], auszahlungskurs_pct: [50, 110], sondertilgung_pct: [0, 100], tilgungszuschuss_pct: [0, 60] }
  },
  /* v5610dk · die vier neuen Arten. Werte gehen nur dorthin, wo es ein Feld gibt (Grundsteuer / Jahr,
     Wohnflaeche nur ohne anderen Wert), der Rest ist Hinweis bzw. Vorschlag (dokument-import.js). */
  grundsteuerbescheid: {
    einleitung: 'Aus dem folgenden Bescheid ueber Grundsteuer bzw. Grundbesitzabgaben extrahiere die Daten als JSON. KEINE Namen, Anschriften oder Bankverbindungen der Eigentuemer.',
    schema: [
      '{',
      '  "jahr": number (Veranlagungsjahr),',
      '  "objekt": string|null (Strasse und Hausnummer des Objekts laut Bescheid),',
      '  "grundsteuer_jahr_eur": number (Jahresbetrag Grundsteuer B bzw. A, neue Jahressteuer),',
      '  "messbetrag_eur": number|null,',
      '  "hebesatz_pct": number|null,',
      '  "gebuehren": [{"bezeichnung": string (z. B. "Strassenreinigung", "Winterdienst", "Abfall"), "jahr_eur": number}],',
      '  "summe_jahr_eur": number|null (alle Abgaben des Bescheids im Jahr)',
      '}'
    ],
    zahlen: { jahr: [1990, 2100], grundsteuer_jahr_eur: [0, 1e7], messbetrag_eur: [0, 1e7], hebesatz_pct: [0, 3000], summe_jahr_eur: [0, 1e7] }
  },
  modernisierungsliste: {
    einleitung: 'Aus der folgenden Aufstellung von Modernisierungs-, Renovierungs- oder Erhaltungsmassnahmen eines Gebaeudes extrahiere JEDE Massnahme als JSON. KEINE Namen von Eigentuemern oder Handwerkern.',
    schema: [
      '{',
      '  "massnahmen": [{"jahr": number, "massnahme": string (wie im Dokument, kurz), "gewerk": "heizung"|"dach"|"fenster"|"fassade_daemmung"|"leitungen"|"bad"|"kueche"|"innenausbau"|"grundriss"|"keller"|"aussenanlagen"|"sonstiges", "einheit": string|null (z. B. "EG rechts", nur wenn genannt), "kosten_eur": number|null}],',
      '  "summe_eur": number|null (Gesamtsumme, wenn im Dokument genannt)',
      '}'
    ],
    zahlen: { summe_eur: [0, 1e8] }
  },
  wohnflaechenberechnung: {
    einleitung: 'Aus der folgenden Wohnflaechenberechnung (DIN 283, II. BV oder WoFlV) extrahiere die Flaechen je Wohnung und die Gesamtwohnflaeche als JSON. KEINE Namen.',
    schema: [
      '{',
      '  "grundlage": "DIN 283"|"II. BV"|"WoFlV"|"sonstig"|null,',
      '  "einheiten": [{"lage": string (z. B. "EG links", "1. OG"), "wfl_m2": number (Summe der Wohnung, gerundet wie im Dokument), "zimmer": number|null (Wohn- und Schlafraeume, ohne Kueche, Bad, Flur), "wie": string|null (z. B. "wie EG rechts", wenn die Flaeche uebernommen ist)}],',
      '  "wohnflaeche_gesamt_m2": number (Gesamtwohnflaeche laut Dokument),',
      '  "bebaute_flaeche_m2": number|null, "umbauter_raum_m3": number|null',
      '}'
    ],
    zahlen: { wohnflaeche_gesamt_m2: [1, 1e6], bebaute_flaeche_m2: [1, 1e6], umbauter_raum_m3: [1, 1e7] }
  },
  grundriss: {
    einleitung: 'Der folgende Text stammt aus Grundrisszeichnungen. Extrahiere nur, was eindeutig beschriftet ist, als JSON. Keine Schaetzung aus Massen.',
    schema: [
      '{',
      '  "geschosse": [{"geschoss": string (z. B. "EG", "1. OG", "DG", "KG"), "raeume": [string] (Raumbezeichnungen wie beschriftet), "flaeche_m2": number|null (nur wenn als Summe beschriftet)}],',
      '  "zimmer_gesamt": number|null (nur wenn eindeutig zaehlbar)',
      '}'
    ],
    zahlen: { zimmer_gesamt: [0, 500] }
  },
  marktbericht: {
    einleitung: 'Aus dem folgenden Grundstuecksmarktbericht extrahiere die fuer eine Immobilienbewertung relevanten Daten als JSON.',
    schema: [
      '{',
      '  "gutachterausschuss": string,',
      '  "berichtsjahr": number,',
      '  "liegenschaftszinssatz_pct": number,',
      '  "sachwertfaktor": number,',
      '  "bodenrichtwert_eur_m2": number,',
      '  "durchschnittsmiete_eur_m2": number,',
      '  "quellenvermerk": string (Lizenz-/Namensnennungshinweis, falls abgedruckt)',
      '}'
    ],
    zahlen: {
      berichtsjahr: [1990, 2100],
      liegenschaftszinssatz_pct: [0, 15],
      sachwertfaktor: [0.1, 5],
      bodenrichtwert_eur_m2: [0, 100000],
      durchschnittsmiete_eur_m2: [0, 1000]
    }
  },
  /* einzelcheck-3 (24.11.2026) · Bewertungsbericht ZU EINEM OBJEKT (eigener Marktbericht, Verkehrswertgutachten), nur
     fuer den Einzel-Check der Landing (services/einzelcheck.js istWertbericht). Bewusst KEIN Eintrag in DOKUMENT_TYPEN:
     klassifiziere() waehlt diese Art nie, der Dokument-Import der App bleibt unberuehrt. Ein solcher Bericht fuehrt
     mehrere Eurobetraege (Kaufpreis, Angebotsmittel, Marktpreisindikation, Verfahrenswerte), das Exposé-Schema nahm
     davon irgendeinen als Kaufpreis. */
  wertbericht: {
    einleitung: 'Aus dem folgenden Bewertungsbericht zu EINEM Objekt (Marktbericht, Wertermittlung oder Verkehrswertgutachten) extrahiere die Angaben als JSON. Trenne streng zwischen dem Kaufpreis und den Werten der Verfahren.',
    schema: [
      '{',
      '  "kaufpreis_im_bericht_eur": number|null (NUR der im Bericht ausdruecklich als Kaufpreis oder Angebotspreis DIESES Objekts genannte Betrag; NIE ein Verfahrenswert, NIE eine Marktpreisindikation, NIE ein Mittelwert oder Median von Vergleichsangeboten, NIE ein Betrag vor oder nach einem Angebotsabschlag),',
      '  "fuehrender_wert_eur": number|null (Wert des als fuehrend oder massgebend bezeichneten Verfahrens bzw. der Verkehrswert; gibt es keine Angabe, welches fuehrt: null),',
      '  "fuehrendes_verfahren": "vergleichswert"|"ertragswert"|"sachwert"|"marktpreisindikation"|"verkehrswert"|null,',
      '  "marktpreisindikation_eur": number|null (Marktpreisindikation bzw. Marktwert-Indikation aus Angeboten, nach Abschlag),',
      '  "vergleichswert_eur": number|null, "ertragswert_eur": number|null, "sachwert_eur": number|null,',
      '  "stichtag": string DD.MM.JJJJ|null,',
      '  "objektart": string|null, "wohnflaeche_m2": number|null, "grundstuecksflaeche_m2": number|null, "baujahr": number|null,',
      '  "nettokaltmiete_monat_eur": number|null (tatsaechliche Kaltmiete des Objekts im Monat in Euro, NICHT eine Marktmiete je m2),',
      '  "strasse": string|null (Strasse und Hausnummer DES BEWERTETEN OBJEKTS, z. B. "Musterweg 12", nie die Anschrift eines Auftraggebers, Ausschusses oder Vergleichsobjekts),',
      '  "plz": string|null, "ort": string|null',
      '}'
    ],
    zahlen: {
      kaufpreis_im_bericht_eur: [1000, 1e9], fuehrender_wert_eur: [1000, 1e9], marktpreisindikation_eur: [1000, 1e9],
      vergleichswert_eur: [1000, 1e9], ertragswert_eur: [1000, 1e9], sachwert_eur: [1000, 1e9],
      wohnflaeche_m2: [5, 1e6], grundstuecksflaeche_m2: [1, 1e7], baujahr: [1500, 2100], nettokaltmiete_monat_eur: [0, 1e7]
    }
  }
};

/* v3016 · Ein PDF kann mehrere Dokumente tragen (gemessen: „Flur u Energie.pdf" =
   Flurkarte + Energieausweis). Weitere Arten nur mit ZWEI Leitbegriffen im ganzen
   Text, nie die gesperrte Art und nie der Marktbericht (der zitiert alles). */
const WEITERE_ERLAUBT = { energieausweis: 1, kataster: 1, grundbuch: 1, boris: 1, mietaufstellung: 1, baulasten: 1 };
function weitereTypen(text, dateiname, haupt) {
  const t = String(text || '').toLowerCase().slice(0, 60000);
  const aus = [];
  Object.keys(DOKUMENT_TYPEN).forEach(function (id) {
    /* v3016c · nur eigenstaendige Blaetter. Protokolle, Teilungserklaerungen und Kaufvertraege
       zitieren einander (gemessen: Protokoll 2025 → „Teilungserklaerung", Grundbuch → „Auflassung") */
    if (id === haupt || !WEITERE_ERLAUBT[id] || !SCHEMATA[id]) return;
    const n = (DOKUMENT_TYPEN[id].leit || []).filter(function (kw) { return t.indexOf(kw.toLowerCase()) !== -1; }).length;
    if (n >= 2) aus.push({ typ: id, leit: n });
  });
  return aus.sort(function (a, b) { return b.leit - a.leit; }).slice(0, 2).map(function (x) { return x.typ; });
}

/* v5610dk · Marcel 01.12.2026: „mit den KI-Risiken … dass wir da was Besseres hinbekommen“. Gemessen an einem
   MFH-Paket: „Baujahr des Waermeerzeugers unklar, Austauschpflicht § 72 GEG“ (der Ausweis nannte 2015, und § 72 ist seit 29.07.2026 aufgehoben, v6420),
   „Keine Leerstandsreserve: alle Einheiten vermietet“, „Keine Gewerbe- oder Sondernutzung“, „Mieterliste
   inkonsistent“ (war ein Lesefehler), „keine Effizienzklasse“. Deshalb: jedes Risiko braucht ein woertliches
   Zitat aus DIESEM Dokument, Fehlendes und Binsen sind kein Risiko. risikenPruefen() setzt das im Code durch. */
const RISIKO_REGELN = [
  '',
  'Regeln fuer "risiken" (streng):',
  '- Nur Risiken, die IN DIESEM Dokument woertlich belegt sind. Jedes Risiko bekommt zusaetzlich "zitat": die belegende Stelle woertlich aus dem Dokument (hoechstens 160 Zeichen).',
  '- Keine Aussagen ueber Fehlendes oder Unklares ("nicht angegeben", "unklar", "fehlt"), keine Vermutungen, keine Lesefehler als Inkonsistenz.',
  '- Keine Binsen: Vollvermietung, reine Wohnnutzung, fehlender Einnahmenmix oder fehlende Stellplaetze sind KEIN Risiko.',
  /* v6420 · § 72 GEG (Austauschpflicht alter Heizkessel) ist seit 29.07.2026 gestrichen: Art. 1 Nr. 32 des Gesetzes vom 23.07.2026,
     BGBl. 2026 I Nr. 226 (in Kraft am Tag nach der Verkuendung, Art. 9 Abs. 1). Das GEG heisst seitdem Gebaeudemodernisierungsgesetz (GModG). */
  '- Keine Austauschpflicht fuer alte Heizkessel nennen: § 72 GEG ist seit 29.07.2026 aufgehoben (Gebaeudemodernisierungsgesetz). Ein Waermeerzeuger, dessen Baujahr im Dokument steht und mehr als 30 Jahre zurueckliegt, darf als Kostenpunkt (Erneuerung absehbar) genannt werden, ohne Pflicht.',
  '- "schwere" nach Kostenfolge: hoch = absehbar fuenfstellig oder Rechtsfolge, mittel = vierstellig oder Verhandlungspunkt, niedrig = Hinweis.',
  '- Gibt es kein belegtes Risiko: "risiken": [].'
];

/** Baut den vollständigen Prompt für eine Dokumentart. */
function baueprompt(typ, text) {
  const s = SCHEMATA[typ];
  if (!s) return null;
  const mitRisiken = s.schema.join('\n').indexOf('"risiken"') !== -1;
  return []
    .concat(s.einleitung)
    .concat(['Wenn ein Feld nicht auffindbar ist: null. Rate nichts.',
             'Gib keine Namen, Geburtsdaten oder Anschriften von Personen aus (v2210).', '', 'Schema:'])
    .concat(s.schema)
    .concat(mitRisiken ? RISIKO_REGELN : [])
    .concat(['', 'Antworte NUR mit JSON.', '', 'Dokument:', text])
    .join('\n');
}

/* v5610dk · Risiken nach der Auslese pruefen: ohne Zitat, das im Dokument steht, ohne Wert; Binsen und
   Aussagen ueber Fehlendes raus; eine Austauschpflicht (§ 72 GEG, seit 29.07.2026 aufgehoben) immer raus (v6420). Gibt die verworfenen
   mit Grund zurueck (nie still verwerfen). */
function _norm(s) {
  return String(s || '').toLowerCase().replace(/[„“"'’`´]/g, '').replace(/ß/g, 'ss').replace(/[^a-z0-9äöü%€,.]+/g, ' ').replace(/\s+/g, ' ').trim();
}
function _zitatImText(zitat, textNorm) {
  const z = _norm(zitat);
  if (z.length < 8) return false;
  if (textNorm.indexOf(z) !== -1) return true;
  /* OCR und Zeilenumbrueche: 80 % der Woerter (ab 3 Zeichen) muessen im Text stehen */
  const w = z.split(' ').filter(function (x) { return x.length >= 3; });
  if (w.length < 3) return false;
  const da = w.filter(function (x) { return textNorm.indexOf(x) !== -1; }).length;
  return da / w.length >= 0.8;
}
const BINSEN = /vollvermiet|alle (einheiten|wohnungen) (sind )?vermietet|keine leerstandsreserve|keine? (gewerbe|sondernutzung)|kein(en)? einnahmenmix|diversifi|ausschlie(ss|ß)lich wohn|keine stellpl/i;
/* nur Aussagen ueber das DOKUMENT („unklar“, „nicht angegeben“), nicht ueber die Sache - „Erhaltungsruecklage fehlt“ bleibt ein Risiko */
/* v6420 · Die Austauschpflicht fuer alte Heizkessel (§ 72 GEG) ist mit dem Gebaeudemodernisierungsgesetz entfallen: Art. 1 Nr. 32 des
   Gesetzes vom 23.07.2026 (BGBl. 2026 I Nr. 226) streicht die §§ 71 bis 73, in Kraft seit 29.07.2026 (Art. 9 Abs. 1). Ein Risiko, das
   eine solche Pflicht behauptet, ist falsch, egal wie alt der Kessel ist. Das Alter selbst darf als Kostenpunkt stehen (ohne „Pflicht“). */
const AUSTAUSCHPFLICHT = /austauschpflicht|austausch-?pflicht|betriebsverbot|§\s*72(\s*abs\.?\s*\d+)?\s*geg|geg\s*§\s*72/i;
const AUSTAUSCH_GRUND = 'Austauschpflicht fuer alte Heizkessel (§ 72 GEG) seit 29.07.2026 aufgehoben (GModG, BGBl. 2026 I Nr. 226)';
const FEHLENDES = /\b(unklar|nicht angegeben|nicht ersichtlich|keine angabe|nicht erkennbar|inkonsistent)/i;
/* v7360 · Befund Videodreh 10.12.: „Grundschuld <Bank>“ stand als Risiko „hoch“ (Kosten 650.000 €) in der Risikoliste. Eine eingetragene
   Grundschuld (Abt. III) ist beim Ankauf normal: sie wird geloescht bzw. abgeloest, das regelt der Kaufvertrag. Kein Objektrisiko, sondern
   ein Hinweis, und ohne Glaeubiger (kein Bankname im Kundentext). Zwangs- und Arresthypotheken bleiben ein Risiko. */
const GRUNDSCHULD = /grundschuld|hypothek|grundpfandrecht/i;
/* v7390 · Befund Staging-Lauf 10.12. (Lindenallee 14): „Grundschuld <Bank>“ stand wieder als Risiko „hoch“, weil die KI „sofort vollstreckbar“
   schrieb und „vollstreck“ (bzw. „zwang“ aus „Zwangsvollstreckung“) die Ausnahme traf. Die Unterwerfung unter die sofortige Zwangsvollstreckung
   steht in fast jeder Grundschuldbestellung und ist kein Risiko. Echte Risiken sind nur Eintragungen aus einem Verfahren gegen den Eigentümer:
   Zwangs(sicherungs)hypothek, Arresthypothek, Sicherungshypothek, Zwangsversteigerungs- bzw. Zwangsverwaltungsvermerk (oder ein angeordnetes
   Verfahren), Insolvenzvermerk bzw. Insolvenzverfahren. */
const GRUNDSCHULD_ECHT_RISIKO = /zwangs(sicherungs)?hypothek|arresthypothek|sicherungshypothek|zwangsversteigerungsvermerk|zwangsverwaltungsvermerk|zwangs(versteigerung|verwaltung)\w*\s+(ist\s+|wurde\s+)?(angeordnet|eingeleitet|anh(ae|ä)ngig|beantragt)|insolvenz(vermerk|verfahren)/i;
function istGrundschuldRisiko(r) {
  const satz = [r && r.titel, r && r.beschreibung].join(' ');
  return GRUNDSCHULD.test(String(r && r.titel || '')) && !GRUNDSCHULD_ECHT_RISIKO.test(satz);
}
/* v7390 · Bankname nie im Kundentext: Kreditinstitute in Titel und Beschreibung eines Risikos werden zu „Gläubigerbank“ (Liste, keine
   Vermutung über beliebige Wörter auf -bank, „Datenbank“ bleibt). */
const BANKNAME = /\b(?:(?:Kreis|Stadt|Bau)?[Ss]parkasse|Volksbank|Raiffeisenbank|VR[ -]Bank|Landesbank|Postbank|Commerzbank|Deutsche Bank|Hypo(?:theken)?bank|Pfandbriefbank|Sparda-Bank|PSD Bank|Bausparkasse|[A-ZÄÖÜ][\wäöüß-]*bank\s+(?:AG|eG))(?:\s+(?:[A-ZÄÖÜ][\wäöüß-]+|AG|eG)){0,3}/g;
const BANK_TEST = new RegExp(BANKNAME.source);
function ohneBankname(t) { return t == null ? t : String(t).replace(BANKNAME, 'Gläubigerbank'); }
function _risikoOhneBank(r) {
  if (!r || typeof r !== 'object') return r;
  if (r.titel != null) r.titel = ohneBankname(r.titel);
  if (r.beschreibung != null) r.beschreibung = ohneBankname(r.beschreibung);
  return r;
}
function _euroText(v) { return Math.round(v).toLocaleString('de-DE') + ' €'; }
function grundschuldHinweis(betrag) {
  const b = Number(betrag);
  return { titel: 'Grundschuld eingetragen', schwere: 'niedrig', hinweis: true, grundschuld: true,
    beschreibung: (b > 0 ? 'In Abteilung III ist eine Grundschuld über ' + _euroText(b) + ' eingetragen. ' : 'In Abteilung III ist eine Grundschuld eingetragen. ')
      + 'Beim Ankauf üblich, kein Objektrisiko: Löschung bzw. Ablöse im Kaufvertrag regeln.',
    fundstelle: 'Abteilung III' };
}
/* Summe der Grundschulden aus der Auslese (grundschulden_gesamt_eur, sonst Abt. III), sonst aus dem Text des KI-Risikos */
function _grundschuldBetrag(ext, r) {
  const g = Number(ext && ext.grundschulden_gesamt_eur);
  if (g > 0) return g;
  const a3 = ext && Array.isArray(ext.abt_iii) ? ext.abt_iii.reduce(function (s, x) { const n = Number(x && x.betrag_eur); return s + (n > 0 ? n : 0); }, 0) : 0;
  if (a3 > 0) return a3;
  const k = Number(r && r.kosten_eur);
  return k > 0 ? k : null;
}
/** Grundschuld-Risiken der KI → EIN Hinweis ohne Glaeubiger. Liegt eine Grundschuld laut Auslese vor (Grundbuch), steht der Hinweis auch dann da,
    wenn die KI sie nicht als Risiko genannt hat. Liefert die neue Liste. */
function grundschuldAlsHinweis(risiken, ext, mitAuslese) {
  const liste = Array.isArray(risiken) ? risiken : [];
  const gs = liste.filter(istGrundschuldRisiko);
  const rest = liste.filter(function (r) { return !istGrundschuldRisiko(r); });
  const betrag = _grundschuldBetrag(ext, gs[0]);
  const auslese = mitAuslese && ext && (Number(ext.grundschulden_gesamt_eur) > 0 || (Array.isArray(ext.abt_iii) && ext.abt_iii.length));
  return gs.length || auslese ? rest.concat([grundschuldHinweis(betrag)]) : rest;
}

function risikenPruefen(ext, text, jetzt) {
  const aus = { behalten: [], verworfen: [] };
  if (!ext || !Array.isArray(ext.risiken)) return aus;
  const tn = _norm(text);
  const jahr = (jetzt instanceof Date ? jetzt : new Date()).getFullYear();
  const bjW = Number(ext.baujahr_waermeerzeuger);
  ext.risiken.forEach(function (r) {
    if (!r || typeof r !== 'object') return;
    const satz = [r.titel, r.beschreibung].join(' ');
    let grund = null;
    if (!r.zitat || !_zitatImText(r.zitat, tn)) grund = 'kein woertlicher Beleg im Dokument';
    else if (BINSEN.test(satz)) grund = 'Binse, kein Risiko';
    else if (FEHLENDES.test(r.titel || '') ) grund = 'Aussage ueber Fehlendes';
    else if (AUSTAUSCHPFLICHT.test(satz)) grund = AUSTAUSCH_GRUND;
    if (grund) aus.verworfen.push({ titel: r.titel || '', grund: grund });
    else aus.behalten.push(r);
  });
  aus.behalten = grundschuldAlsHinweis(aus.behalten, ext, false).map(_risikoOhneBank);   /* v7360 · v7390 ohne Banknamen */
  return aus;
}

/* v5610dk · dieselben Regeln fuer die Gesamtauswertung (dokumenteAuswerten): dort gibt es kein Zitat, nur
   "quelle". Verworfen werden Binsen, Aussagen ueber Fehlendes (Titel) und jede Austauschpflicht nach § 72 GEG
   (seit 29.07.2026 aufgehoben, v6420; bis dahin galt sie bei Waermeerzeuger aelter als 30 Jahre). Fiel etwas weg, wird risiken_text
   aus den verbliebenen Risiken neu gesetzt, damit Feld und Liste uebereinstimmen. */
function auswertungRisikenPruefen(ausw, doks, jetzt) {
  const out = { auswertung: ausw, verworfen: [] };
  if (!ausw || !Array.isArray(ausw.risiken)) return out;
  const jahr = (jetzt instanceof Date ? jetzt : new Date()).getFullYear();
  let bjW = null;
  (doks || []).forEach(function (d) { const n = Number(((d && (d.daten || d.extracted)) || {}).baujahr_waermeerzeuger); if (n > 1900 && (bjW == null || n > bjW)) bjW = n; });
  const SCH = { hoch: 0, mittel: 1, niedrig: 2 };
  const bleiben = [];
  ausw.risiken.forEach(function (r) {
    if (!r || typeof r !== 'object') return;
    const satz = [r.titel, r.beschreibung].join(' ');
    let grund = null;
    if (BINSEN.test(satz)) grund = 'Binse, kein Risiko';
    else if (FEHLENDES.test(r.titel || '')) grund = 'Aussage ueber Fehlendes';
    else if (AUSTAUSCHPFLICHT.test(satz)) grund = AUSTAUSCH_GRUND;
    if (grund) out.verworfen.push({ titel: r.titel || '', grund: grund }); else bleiben.push(r);
  });
  /* v7360 · Grundschuld ist ein Hinweis ohne Glaeubiger, kein Risiko */
  const umgestellt = bleiben.some(istGrundschuldRisiko);
  if (umgestellt) { const neu = grundschuldAlsHinweis(bleiben, null, false); bleiben.length = 0; neu.forEach(function (x) { bleiben.push(x); }); }
  /* v7390 · kein Bankname in Titel und Beschreibung */
  const mitBank = bleiben.some(function (r) { return BANK_TEST.test([r && r.titel, r && r.beschreibung].join(' ')); });
  if (mitBank) bleiben.forEach(_risikoOhneBank);
  if (out.verworfen.length || umgestellt || mitBank) {
    ausw.risiken = bleiben;
    ausw.risiken_text = bleiben.slice().sort(function (a, b) { return (SCH[a.schwere] == null ? 3 : SCH[a.schwere]) - (SCH[b.schwere] == null ? 3 : SCH[b.schwere]); })
      .map(function (r) { const s = String(r.beschreibung || '').split(/(?<=\.)\s/)[0]; return '– ' + (r.titel || 'Risiko') + ': ' + s + (r.quelle ? ' (' + r.quelle + ')' : ''); }).join('\n');
  }
  return out;
}

module.exports = {
  DOKUMENT_TYPEN,
  SCHEMATA,
  klassifiziere,
  weitereTypen,   /* v3016 */
  baueprompt,
  risikenPruefen,   /* v5610dk */
  grundschuldAlsHinweis, istGrundschuldRisiko, grundschuldHinweis,   /* v7360 */
  ohneBankname, GRUNDSCHULD_ECHT_RISIKO,   /* v7390 */
  auswertungRisikenPruefen,   /* v5610dk */
  typenListe: function () {
    return Object.keys(DOKUMENT_TYPEN).map(function (id) {
      return { id: id, label: DOKUMENT_TYPEN[id].label, extrahierbar: !!SCHEMATA[id] };
    });
  }
};
