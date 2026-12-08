'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * DealPilot V228 — Tooltip-Content-Library
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * Zentrale Sammlung aller Tooltip-Texte. Pro Eintrag:
 *   - title:    Kurzer Titel (Header im Popup)
 *   - body:     Erklärung (Plaintext oder kleines HTML)
 *   - severity: 'beginner' | 'pro' | 'critical'
 *               - critical: immer zeigen, auch im Profi-Modus
 *               - pro:      auch im Profi-Modus zeigen
 *               - beginner: nur im Anfänger-Modus zeigen
 *   - paragraph?: optional § oder Quelle für Profi-Zusatz
 *   - example?:   optional Beispiel-Wert
 *   - format:   'tooltip' (default) | 'infobox'
 *               - tooltip:  ⓘ-Icon → Popup
 *               - infobox:  permanent als InfoBox unter dem Feld
 *
 * Namensschema: <tab>.<feld>
 *   tab1 = Objekt
 *   tab2 = Investition
 *   tab3 = Miete
 *   tab4 = Steuer-Details
 *   tab5 = Finanzierung
 *   tab6 = BWK
 *   tab7 = KI-Analyse
 *   tab8 = Bewertung
 *
 * Wer das konsumiert: tooltip-engine.js (Popup-Rendering) und
 * patches die <label>...</label> um <button class="dp-tip" data-tip-id="...">
 * erweitern.
 * ═══════════════════════════════════════════════════════════════════════════ */

(function () {
  'use strict';

  var T = {
    // ──────── TAB 1: OBJEKT ──────────────────────────────────────────────
    /* v5320e3 · Marcel 30.11.2026: Begriff erklären, im Feld „Erbpacht“ umgekehrt den Rechtsbegriff nennen */
    'tab1.erbpacht': {
      title: 'Erbbaurecht',
      body: 'Rechtlich heißt es Erbbaurecht (Erbbaurechtsgesetz), umgangssprachlich Erbpacht. Das Grundstück gehört einem anderen, gezahlt wird ein jährlicher Erbbauzins.',
      severity: 'critical'
    },
    'tab1.erbbaurecht': {
      title: 'Erbbaurecht',
      body: 'Erbbaurecht, umgangssprachlich Erbpacht. Das Grundstück gehört einem anderen, gezahlt wird ein jährlicher Erbbauzins.',
      severity: 'critical'
    },
    'tab1.energieklasse': {
      title: 'Energieklasse',
      body: 'Die Energieklasse (A+ bis H) zeigt den Energieverbrauch des Gebäudes. Sie steht im Energieausweis und ist seit 2014 Pflichtangabe in Immobilien-Inseraten. A+ = sehr sparsam (Passivhaus), H = sehr hoher Verbrauch (unsaniert).',
      example: 'Beispiel: B = Effizienzhaus 70, üblich für Neubauten ab 2016.',
      paragraph: '§ 86 GModG',   /* v6420 · GEG seit 29.07.2026 Gebäudemodernisierungsgesetz (BGBl. 2026 I Nr. 226, Art. 1 Nr. 1), § 86 Energieeffizienzklasse unverändert */
      severity: 'beginner'
    },
    /* v3003 · Marcel 27.10.2026: „die Parameter der Verkehrswerte erklären" - wofür das Feld im Marktbericht gebraucht wird */
    'tab1.wert_gsfl': {
      title: 'Grundstücksfläche',
      body: 'Im Marktbericht: Fläche × Bodenrichtwert ergibt den Bodenwert. Er geht in den Ertragswert (der Boden wird verzinst) und in den Sachwert ein. Weicht die Fläche stark vom typischen Grundstück der Bodenrichtwertzone ab, rechnet der Bericht den Richtwert um, wo der Gutachterausschuss dafür eine Tabelle führt.',
      severity: 'beginner'
    },
    'tab1.wert_mod': {
      title: 'Modernisierungspunkte',
      body: 'Im Marktbericht: Durchgeführte Modernisierungen (Dach, Fenster, Leitungen, Heizung, Bäder …) verlängern die Restnutzungsdauer nach der Punktetabelle der Wertermittlungsverordnung (Anlage 2 ImmoWertV). Mehr Restnutzungsdauer heißt höherer Ertragswert und geringerer Altersabschlag im Sachwert.',
      severity: 'beginner'
    },
    'tab1.wert_standardstufe': {
      title: 'Standardstufe',
      body: 'Im Marktbericht: Die Standardstufe (1 sehr einfach bis 5 stark gehoben) bestimmt die Baukosten je m² im Sachwert (Normalherstellungskosten 2010). Für den Ertragswert spielt sie keine Rolle, dort zählt die Miete.',
      severity: 'beginner'
    },
    'tab1.wert_geschosse': {
      title: 'Geschosse und Unterkellerung',
      body: 'Im Marktbericht: Wählt den Gebäudetyp in der Baukostentabelle des Sachwerts, ein Keller oder ein ausgebautes Dachgeschoss ändern die Baukosten je m². Im Ertragswert wirkt es nicht.',
      severity: 'beginner'
    },
    'tab1.wert_stellplaetze': {
      title: 'Garagen und Stellplätze',
      body: 'Im Marktbericht: Vermietete Stellplätze gehen mit ihrer Miete in den Ertragswert ein; Garagen zählen im Sachwert mit eigenen Baukosten. Stellplätze ohne Miete bringen im Ertragswert weder Ertrag noch Kosten.',
      severity: 'beginner'
    },
    'tab1.wert_lage': {
      title: 'Lage im Verkehrswert',
      body: 'Im Marktbericht: Die Lage-Einschätzung fließt in den Deal Score. Den Verkehrswert bestimmt die Lage über den Bodenrichtwert, die marktübliche Miete und die Kaufpreise vergleichbarer Objekte in der Umgebung, nicht über dieses Feld.',
      severity: 'beginner'
    },
    'tab1.ds2_zustand': {
      title: 'Zustand der Wohnung / des Gebäudes',
      body: 'Subjektive Einschätzung des Bauzustands. Beeinflusst den DealScore-Risiko-Anteil und unterstützt die Auto-AfA-Vorauswahl (Neubau ab Baujahr 2023 → degressive AfA möglich).',
      severity: 'beginner'
    },
    'tab1.vermietungsstand': {
      title: 'Vermietungsstand',
      body: 'Aktueller Stand: vollvermietet, teilvermietet, leerstehend oder Eigenbedarf. Banken zahlen für vollvermietete Objekte deutlich bessere Konditionen, Mieteinnahmen sind nachgewiesen.',
      severity: 'beginner'
    },
    'tab1.exitstrategie': {
      title: 'Exitstrategie',
      body: 'Wie lange willst du das Objekt halten? "Langfristig halten" = klassischer Buy-and-Hold. "10 Jahre Spekulationsfrist" = Verkauf steuerfrei nach 10 Jahren (§ 23 EStG). "Kurzfristig flippen" = nicht steuerfrei und ggf. gewerblich.',
      paragraph: '§ 23 EStG',
      severity: 'beginner'
    },
    /* v727-eq-tips: Ausstattungsdetails fuer Marktbewertung */
    'tab1.eq_heating': { title: 'Heizung', body: 'Heizungsart der Wohnung. Fließt in die Marktbewertung ein, Fußboden- und Zentralheizung wirken werterhöhend gegenüber Einzelöfen.' },
    'tab1.eq_windows': { title: 'Verglasung', body: 'Fenstertyp. Relevant für die Marktbewertung und Energiebewertung. Dreifachverglasung = modern/energieeffizient, Kastenfenster = Altbau.' },
    'tab1.eq_floor': { title: 'Bodenbelag', body: 'Hauptbodenbelag. Parkett/Naturstein gilt als hochwertig, Teppich/Laminat als einfacher. Beeinflusst die Ausstattungsbewertung in der Marktbewertung.' },
    'tab1.eq_bath': { title: 'Bad', body: 'Badausstattung. „Mit Fenster“ und „mehr als ein Bad“ wirken werterhöhend. Geht in die Marktbewertung ein.' },
    'tab1.eq_guest_wc': { title: 'Gäste-WC', body: 'Separates Gäste-WC vorhanden? Werterhöhendes Ausstattungsmerkmal in der Marktbewertung.' },
    'tab1.eq_store_room': { title: 'Keller / Abstellraum', body: 'Lage des Abstellraums. Relevant für die Ausstattungsbewertung in der Marktbewertung.' },
    'tab1.eq_walls': { title: 'Außenwände', body: 'Sind die Außenwände gedämmt? Energetisch und für die Marktbewertung relevant.' },
    'tab1.eq_roof': { title: 'Dacheindeckung', body: 'Art der Dacheindeckung (v.a. bei Häusern relevant). Fließt in die Marktbewertung ein.' },
    'tab1.eq_elevator': { title: 'Aufzug', body: 'Aufzug im Gebäude vorhanden? Werterhöhend besonders in oberen Etagen, geht in die Marktbewertung ein.' },

    'tab1.wfl': {
      title: 'Wohnfläche',
      body: 'Wohnfläche nach Wohnflächenverordnung (WoFlV). Wichtig für: Miete pro m², Bodenrichtwert-Hochrechnung, BMF-AfA-Berechnung und § 7b Sonder-AfA-Cap (max. 4.000 €/m² förderfähig). Im Marktbericht: Grundlage der Miete je m² im Ertragswert, des Vergleichswerts (Preis je m² × Fläche) und, über die Bruttogrundfläche, der Baukosten im Sachwert.',
      paragraph: 'WoFlV',
      severity: 'beginner'
    },
    'tab1.baujahr': {
      title: 'Baujahr',
      body: 'Errichtungsjahr des Gebäudes. Bestimmt den linearen AfA-Satz: fertiggestellt vor 1925 = 2,5%, 1925 bis 2022 = 2,0%, fertiggestellt ab 2023 = 3,0% (§ 7 Abs. 4 Satz 1 Nr. 2 EStG). 5,0% degressiv (§ 7 Abs. 5a) nur bei Baubeginn oder Kaufvertrag zwischen 01.10.2023 und 30.09.2029. Auch relevant für Nachrüstpflichten nach dem Gebäudemodernisierungsgesetz. Im Marktbericht: Baujahr und Modernisierungspunkte ergeben die Restnutzungsdauer, sie bestimmt im Ertragswert den Vervielfältiger und im Sachwert die Alterswertminderung.',
      paragraph: '§ 7 Abs. 4 EStG',
      severity: 'beginner'
    },
    'tab1.kuerzel': {
      title: 'Objekt-Kürzel',
      body: 'Kurzes Kennzeichen zur internen Identifikation, z.B. "MS_HAU_12" für "Münster Hauptstraße 12". Wird im PDF-Header und in der Objekt-Liste angezeigt.',
      severity: 'pro'
    },
    'tab1.investitionsthese': {
      title: 'Investitionsthese',
      body: 'Deine Begründung warum dieser Deal Sinn macht, in einem Satz. Beispiel: "ETW unter Marktwert, Buy-and-Hold, Mietsteigerung durch lokales Bevölkerungswachstum". Wird in der KI-Analyse mitberücksichtigt.',
      severity: 'pro'
    },
    'tab1.bekannte_risiken': {
      title: 'Bekannte Risiken',
      body: 'Risiken die dir bewusst sind, z.B. Sanierungsstau am Dach, anstehender Heizungstausch, Mieterwechsel geplant. Hilft dir bei späteren Verhandlungen ehrlich zu bleiben und fließt in die KI-Risikoanalyse.',
      severity: 'pro'
    },
    /* v1253 · Testbericht: „Weiteres Notizfeld neben den Risiken und
       Investitionsthese. Was soll hier rein?" — die beiden Nachbarn
       hatten eine Erklaerung, dieses Feld nicht, und „Weitere Hinweise..."
       sagt nichts. Gemessen, wofuer es tatsaechlich benutzt wird:
       object-actions.js:1177 haengt Import-Inhalte HIER an, statt sie zu
       ersetzen — als einziges Feld ueberhaupt; reseller-portal.js:466/545
       zeigt den Inhalt dem Berater in der Mandanten-Ansicht. */
    'tab1.notizen': {
      title: 'Zusätzliche Notizen',
      body: 'Alles, was kein Argument (Investitionsthese) und kein Risiko ist: Absprachen mit dem Makler, Besichtigungstermine, Nachfragen an die Verwaltung, Zustand einzelner Räume. Zwei Besonderheiten: der Exposé- und ImmoMetrica-Import hängt seine Objektbeschreibung hier an, statt sie zu überschreiben, deine eigenen Notizen bleiben also stehen. Und arbeitest du mit einem Berater über das Partner-Portal, sieht er diesen Text in seiner Mandanten-Ansicht.',
      severity: 'pro'
    },
    'tab1.verkehrswert': {
      title: 'Verkehrswert (§ 194 BauGB)',
      body: 'Der "objektive" Marktwert nach Sachverständigen-Gutachten, meist via Sachwertverfahren, Ertragswertverfahren oder Vergleichswertverfahren. Wenn höher als Kaufpreis → Wertpuffer und besseres Verhandlungsargument bei der Bank.',
      paragraph: '§ 194 BauGB',
      severity: 'pro'
    },
    'tab1.bankbewertung': {
      title: 'Bankbewertung',
      body: 'Beleihungswert nach BelWertV (Beleihungswertermittlungsverordnung). Banken setzen typisch 80-90% des Verkehrswerts an, der dann als Sicherheit dient. Wenn unbekannt: Verkehrswert nutzen.',
      paragraph: 'BelWertV',
      severity: 'pro'
    },
    'tab1.bodenrichtwert': {
      title: 'Bodenrichtwert',
      body: 'Durchschnittspreis pro m² Bauland in deiner Lage. Wird von Gutachterausschüssen festgelegt und ist die Basis für die Aufteilung Boden-/Gebäudeanteil. Du findest aktuelle Werte im BORIS-Portal des jeweiligen Bundeslands. Im Marktbericht: Bodenrichtwert × Grundstücksfläche ergibt den Bodenwert, er steckt im Ertragswert und im Sachwert.',
      example: 'Beispiel: München-Schwabing: 8.000 €/m². Münster-Geist: 420 €/m².',
      severity: 'beginner'
    },
    'tab1.miteigentumsanteil': {
      title: 'Miteigentumsanteil (MEA)',
      body: 'Dein Anteil am gesamten Grundstück (in % oder als Bruch wie "75/1000"). Steht in der Teilungserklärung und im Kaufvertrag. Multipliziert mit Grundstücksfläche ergibt das deinen Grundstücksanteil, relevant für AfA und Bodenwert.',
      severity: 'pro'
    },

    // ──────── TAB 2: INVESTITION ──────────────────────────────────────────
    'tab2.kp': {
      title: 'Kaufpreis',
      body: 'Notarieller Kaufpreis ohne Erwerbsnebenkosten. Aufgeteilt in Grundstücksanteil (kein AfA möglich) und Gebäudeanteil (AfA-fähig). Bei Wohneigentum: oft 80/20 Gebäude/Boden, exakte Werte über BMF-Rechner oder Gutachten.',
      severity: 'beginner'
    },
    'tab2.kueche_im_kp': {
      title: 'Bewegliche Wirtschaftsgüter im Kaufpreis',
      body: 'Wenn die Einbauküche oder Möblierung separat im Notarvertrag ausgewiesen ist, gilt sie als bewegliches Wirtschaftsgut. Steuerlich vorteilhaft: eigene AfA über 10 Jahre, fällt nicht unter die 15%-Grenze des Gebäudes.',
      paragraph: '§ 7 EStG',
      severity: 'pro'
    },
    'tab2.makler': {
      title: 'Maklerprovision',
      body: 'Übliche Höhe in Deutschland: 3,57% inkl. USt für den Käufer (Bestellerprinzip seit 2020 oft 50/50 zwischen Käufer und Verkäufer). 0 bei Privatkauf. Maklerkosten sind Anschaffungsnebenkosten, sie erhöhen die Gebäude-AfA-Basis nicht direkt, sondern nur anteilig.',
      severity: 'beginner'
    },
    'tab2.notar': {
      title: 'Notarkosten',
      body: 'Notar- und Grundbuchgebühren. DealPilot rechnet sie für neue Objekte nach der Gebührenordnung (GNotKG) aus Kaufpreis und Darlehen, bei 150.000 € rund 1,2 % Notar, bei 500.000 € rund 0,9 %, dazu rund 0,5 % Grundbuch. Umstellen auf feste Sätze: Einstellungen › Investmentprofil › Vorbelegung für neue Objekte. Wird teilweise zwischen Käufer und Verkäufer aufgeteilt, meist trägt der Käufer die Kosten für die Auflassungsvormerkung und Eigentumsumschreibung. Die Bestellung der Grundschuld ist kein Teil der Anschaffungskosten, sondern Finanzierungskosten (sofort abziehbar): im Reiter Steuern im Kaufjahr unter „Notar/Grundschuld (anteilig)“ eintragen, dann fällt sie aus der AfA-Basis.',
      paragraph: 'GNotKG',
      severity: 'beginner'
    },
    /* v1179 · Aus dem Testbericht: „Was ist ‚Sonstiges' mit 1,5 %? Du meinst
       wahrscheinlich einen Bausachverständigen, Anfahrt etc. — das würde ich
       hier dann auch vermerken und nicht als Standard 1,5 % drin haben."
       Der Wert bleibt als Vorschlag stehen, aber er sagt jetzt, wofür. */
    'tab2.sonstige': {
      title: 'Sonstige Kaufnebenkosten',
      body: 'Alles, was neben Notar, Grunderwerbsteuer, Grundbuchamt und Makler anfällt: '
        + 'Bausachverständiger für die Kaufprüfung, Anfahrten zu Besichtigungen, '
        + 'Behördengebühren, Kopien aus der Teilungserklärung. '
        + 'Der Vorschlag von 1,5 % ist eine Faustzahl, wer seine echten Positionen kennt, '
        + 'trägt sie ein.',
      severity: 'beginner'
    },
    'tab2.grundbuchamt': {
      title: 'Grundbuchamt',
      body: 'Eintragungsgebühren beim Grundbuchamt, typisch 0,5-1,0% des Kaufpreises. Inkludiert: Auflassungsvormerkung, Eigentumsumschreibung, Eintragung der Grundschuld (falls Finanzierung). Steuerlich gehört nur der Erwerb zu den Anschaffungskosten, die Kosten der Grundschuld (Notar und Grundbuch) sind Finanzierungskosten und sofort abziehbare Werbungskosten. Trag sie im Reiter Steuern im Kaufjahr unter „Notar/Grundschuld (anteilig)“ ein, DealPilot nimmt sie dann aus der AfA-Basis heraus, die Gesamtinvestition bleibt gleich.',
      severity: 'beginner'
    },
    'tab2.grunderwerbsteuer': {
      title: 'Grunderwerbsteuer',
      body: 'Bundesland-spezifisch zwischen 3,5% (Bayern, Sachsen) und 6,5% (NRW, Schleswig-Holstein, Saarland, Brandenburg). DealPilot ermittelt den Satz automatisch aus der PLZ, manuelles Übersteuern bleibt möglich.',
      paragraph: 'GrEStG',
      severity: 'beginner'
    },
    'tab2.markt_faktor': {
      title: 'Markt-Faktor / Bruttovervielfältiger',
      body: 'Wie viele Jahres-Nettokaltmieten kostet das Objekt? Faustregel: unter 20 = günstig (Schnäppchen), 20-25 = normal, 25-30 = teuer, über 30 = Großstadt-Premium. Wird aus Kaufpreis ÷ Jahres-Nettokaltmiete automatisch berechnet und fließt in den Upside-Score.',
      example: 'Beispiel: 200.000 € KP / 10.000 € NKM = Faktor 20.',
      severity: 'beginner'
    },
    'tab2.san_taxoption': {
      title: 'Sanierungs-Steueroption',
      body: 'Wie sollen Sanierungskosten steuerlich verteilt werden? "Automatisch (15%-Regel)": bei Beträgen unter 15% Gebäudeanteil als Erhaltungsaufwand sofort absetzbar, sonst über AfA-Periode. Manuell: feste Jahre wählen (§ 82b EStDV erlaubt Verteilung auf 2-5 Jahre).',
      paragraph: '§ 82b EStDV',
      severity: 'pro'
    },
    'tab2.moebl_taxoption': {
      title: 'Möblierungs-Verteilung',
      body: 'Bewegliche Wirtschaftsgüter werden linear über die wirtschaftliche Nutzungsdauer abgeschrieben. Standard: 10 Jahre (Küche, Möbel). Kürzer bei sehr verschleißanfälligen Gütern, länger bei sehr hochwertigen Anlagen.',
      paragraph: '§ 7 EStG',
      severity: 'pro'
    },
    'tab2.15prozent_grenze': {
      title: '15%-Grenze (§ 6 Abs. 1 Nr. 1a EStG)',
      body: 'Sanierungen in den ersten 3 Jahren nach Kauf, die 15% der Gebäude-Anschaffungskosten überschreiten, gelten als "anschaffungsnahe Herstellungskosten". Sie sind NICHT mehr als Werbungskosten sofort absetzbar, sondern müssen über die Gebäude-Nutzungsdauer (33-50 Jahre) abgeschrieben werden, ein erheblicher steuerlicher Nachteil.',
      paragraph: '§ 6 Abs. 1 Nr. 1a EStG',
      format: 'infobox',
      severity: 'critical'
    },

    // ──────── TAB 3: MIETE ────────────────────────────────────────────────
    'tab3.nkm': {
      title: 'Nettokaltmiete',
      body: 'Reine Miete für die Wohnung ohne Nebenkosten, Zins, Tilgung und Werbungskosten beziehen sich darauf. Heizung, Wasser, Müllabfuhr etc. sind NICHT enthalten (das sind die umlagefähigen Nebenkosten).',
      severity: 'beginner'
    },
    'tab3.ze': {
      title: 'Zusätzliche Einnahmen',
      body: 'Mieteinnahmen neben der Wohnungsmiete: Stellplatz, Garage, ein gesondert vereinbarter Küchen- oder Möblierungszuschlag, Keller oder andere Nebenflächen. Sie zählen zur Kaltmiete und in die Steuerberechnung. Getrennt von der Nettokaltmiete eintragen, damit die Miete pro m² nur die Wohnung misst. Unter „aufteilen“ lässt sich die Summe in Stellplatz, Küche und Sonstiges trennen. Das braucht der Marktbericht, weil ein Küchenzuschlag kürzer läuft als das Gebäude.',   /* v3670 */
      severity: 'beginner'
    },
    /* v4060 · Mietvertrag: Hilfetexte zum Überfahren (Marcel 23.11.2026: „da steht keine Hilfe“) */
    /* v4090 · Jahresabgleich: Knopf „Kennzahlen JJJJ jetzt sichern" (hieß „Stand JJJJ festhalten") */
    'pa.ja_kennzahlen_sichern': {
      title: 'Kennzahlen des Jahres sichern',
      body: 'DealPilot merkt sich je Jahr DSCR, Deal Score, Cashflow, Miete und Restschuld. Das passiert bei jedem Speichern von selbst, der Knopf tut es sofort. Im nächsten Jahr steht dieser Stand dann in der Tabelle Jahr für Jahr neben dem Plan vom Kauf. Ein früheres Jahr wird dabei nicht verändert.',
      severity: 'beginner'
    },
    /* v4500 · Jahresabgleich, Tabelle Jahr für Jahr (Marcel 24.11.2026: „Kaltmiete Plan und Kaltmiete Ist … kann ich nicht nachvollziehen“) */
    'pa.ja_miete_plan': {
      title: 'Kaltmiete geplant',
      body: 'So viel Kaltmiete hat die Rechnung beim Kauf für dieses Jahr erwartet. Sie ist mit dem Ankauf-Stand eingefroren und ändert sich später nicht mehr. Stellplätze und Zuschläge sind enthalten. Steht die Zahl grau da, gibt es keinen Plan vom Kauf und du siehst die heutige Projektion.',
      severity: 'beginner'
    },
    'pa.ja_miete_ist': {
      title: 'Kaltmiete tatsächlich',
      body: 'So viel Kaltmiete ist im Jahr wirklich eingegangen, mit Stellplätzen und Zuschlägen. Darunter steht, woher die Zahl kommt: eingetragen (von dir), laut ViVi oder gerechnet. Gerechnet heißt: es ist noch nichts eingetragen, DealPilot nimmt die Miete und die Mieterhöhungen aus dem Reiter Miete. Im laufenden Jahr ist es eine Hochrechnung. Daneben der Unterschied zum Plan.',
      severity: 'beginner'
    },
    'pa.ja_zulaessig': {
      title: 'Zulässig nach § 558 BGB',
      body: 'Die höchste Kaltmiete, die das Jahr nach den Regeln der Mieterhöhung bis zur Vergleichsmiete tragen durfte. Monat für Monat gerechnet: bis zum frühesten Termin die Miete am 1. Januar, danach die zulässige Grenze (Vergleichsmiete, Kappungsgrenze, Sperrfrist). Jede eingetragene Erhöhung wird an ihrem eigenen Tag geprüft. Stellplätze und Zuschläge kommen unverändert dazu. „Erhöhung zu hoch“ heißt: eine eingetragene Erhöhung liegt über dem, was an diesem Tag zulässig war.',
      paragraph: '§ 558 BGB',
      severity: 'beginner'
    },
    'tab3.mv_art': {
      title: 'Vertragsart',
      body: 'Die Vertragsform bestimmt, ob und wann die Miete steigen darf. Bei der Standardmiete gilt die Erhöhung auf die ortsübliche Vergleichsmiete (§ 558 BGB). Staffel- und Indexmiete tragen ihren nächsten Termin schon im Vertrag, dort ist § 558 ausgeschlossen. Bei verknüpften Objekten kommt die Angabe aus ViVi.',
      paragraph: '§§ 557a, 557b, 558 BGB',
      severity: 'beginner'
    },
    'tab3.mv_befristet': {
      title: 'Befristet bis',
      body: 'Ende eines befristeten Mietvertrags (Zeitmietvertrag nach § 575 BGB). Liegt die Miete deutlich über dem Markt, ist der Mehrertrag nur bis zu diesem Datum gesichert. Der Marktbericht rechnet ihn im Ertragswert genau bis dahin. Ohne Datum zeigt er Szenarien. Bei verknüpften Objekten kommt das Datum aus ViVi.',
      paragraph: '§ 575 BGB',
      severity: 'beginner'
    },
    'tab3.mv_kuendverzicht': {
      title: 'Kündigungsverzicht bis',
      body: 'Bis wann der Mieter vertraglich auf seine ordentliche Kündigung verzichtet hat (zulässig bis vier Jahre). So lange ist eine Miete über dem Markt gesichert, wie bei der Befristung. Der Marktbericht rechnet den Mehrertrag bis zu diesem Datum.',
      severity: 'beginner'
    },
    'tab3.mv_abw': {
      title: 'Miete unter Markt, noch (Jahre)',
      body: 'Nur nötig, wenn die Miete mehr als 20 % unter dem Markt liegt: wie viele Jahre das voraussichtlich so bleibt, bis die Miete über Mieterhöhungen (Kappungsgrenze) aufgeholt hat. Der Marktbericht zieht den Mindertrag über diese Zeit im Ertragswert ab. Ohne Angabe zeigt er Szenarien über 3, 5 und 10 Jahre.',
      severity: 'beginner'
    },
    'tab3.umlagefaehig': {
      title: 'Umlagefähige Kosten',
      body: 'Betriebskosten die der Mieter zahlt: Heizung, Wasser, Müllabfuhr, Grundsteuer, Versicherungen (Gebäudehaftpflicht), Hausmeister, Aufzugswartung. Sind in der Bewirtschaftung als "durchlaufender Posten", Mieter zahlt, Verwaltung leitet weiter.',
      paragraph: 'BetrKV',
      severity: 'beginner'
    },
    'tab3.marktmiete': {
      title: 'Marktmiete (€/m²)',
      body: 'Markt-übliche Nettokaltmiete pro m² für vergleichbare Objekte in der Region. Aus dem Mietspiegel oder dem aktuellen Marktdurchschnitt. Wird mit der Ist-Miete verglichen für den Upside-Score: wenn Ist < Markt → Mietsteigerungs-Potenzial.',   /* v6730: keine Datenquelle beim Namen (vorher ein Portalname) */
      severity: 'pro'
    },
    'tab3.mietausfall_risiko': {
      title: 'Mietausfall-Risiko',
      body: 'Wie wahrscheinlich sind Mietausfälle in deiner Lage? Faktoren: Mieterstruktur, Sozialindex, Leerstandsquote, lokale Wirtschaftslage. Niedrig = großstädtische A-Lage, Hoch = strukturschwache Region.',
      severity: 'pro'
    },
    'tab3.mietsteigerung': {
      title: 'Mietsteigerung p.a.',
      body: 'Erwartete jährliche Mietsteigerung. Historisch in Deutschland 2-3% p.a. Bestandsmieten steigen nach § 558 BGB höchstens um 20 % in 3 Jahren, in Gebieten mit abgesenkter Kappungsgrenze um 15 %. Konservative Investoren rechnen mit 1,5-2,0%.',
      paragraph: '§ 558 BGB (Mieterhöhung)',
      severity: 'beginner'
    },
    'tab3.wertsteigerung': {
      title: 'Wertsteigerung p.a.',
      body: 'Erwartete jährliche Wertsteigerung der Immobilie. Stabile A-Lagen: 1-2%, Wachstumsregionen: 2-4%, Spekulationsmarkt: 4%+. Über lange Sicht meist Inflation + 0,5-1,5%.',
      severity: 'beginner'
    },
    'tab3.kostensteigerung': {
      title: 'Kostensteigerung p.a.',
      body: 'Erwartete jährliche Steigerung der Bewirtschaftungskosten (Hausgeld, Verwaltung, Versicherungen). Historisch leicht über Inflation, typisch 1-2%.',
      severity: 'beginner'
    },
    'tab3.leerstand': {
      title: 'Leerstand p.a.',
      body: 'Anteil der Monate pro Jahr ohne Miete. Bei langjährigen Mietern: 0%. Mit gelegentlichem Mieterwechsel: 2-5%. In strukturschwachen Lagen ggf. 10%+. Wird von der Miete abgezogen: mindert Cashflow, Nettomietrendite und die steuerpflichtigen Einnahmen. Die Bruttomietrendite bleibt auf der vollen Miete. Daraus entsteht der kalkulatorische Mietausfall im Reiter Bewirtschaftung: Jahresnettokaltmiete × Leerstand %, er zählt genau einmal.',   /* v3030 · v3238 */
      severity: 'beginner'
    },
    'tab3.btj': {
      title: 'Betrachtungszeitraum',
      body: 'Über wie viele Jahre sollen Cashflow, Rendite und Vermögensaufbau berechnet werden? Verkauft wird rechnerisch am Ende des letzten Jahres. Liegt das noch in der Zehnjahresfrist ab Kaufvertrag (§ 23 EStG), zieht der IRR die Steuer auf den Veräußerungsgewinn ab, bei 10 Jahren also immer. Steuerfrei ist der private Verkauf erst ab 11 Jahren. 15-20 Jahre = langfristige Investorenrechnung. 30+ Jahre = vollständige Tilgung.',
      paragraph: '§ 23 EStG',
      severity: 'beginner'
    },
    'tab3.exit_bmy': {
      title: 'Exit-Rendite (Verkauf)',
      body: 'Erwartete Brutto-Mietrendite des Käufers beim Exit, bestimmt den Verkaufspreis. Wir berechnen: Exit-Preis = Jahres-NKM ÷ Exit-Rendite. Niedrigere Exit-Rendite = höherer Verkaufspreis. Beispiel: 10.000 € NKM / 5% = 200.000 € Verkaufspreis (20-fache Jahresmiete).',
      severity: 'pro'
    },

    // ──────── TAB 4: STEUER-DETAILS ───────────────────────────────────────
    'tab4.zve': {
      title: 'zvE, zu versteuerndes Einkommen',
      body: 'Dein zu versteuerndes Einkommen ohne diese Immobilie. Du findest es im letzten Steuerbescheid unter "zu versteuerndes Einkommen". Daraus berechnet sich der Grenzsteuersatz (Tarif 2026, ohne Soli und Kirchensteuer): bei zvE 30.000 € rund 28 %, bei 60.000 € rund 39 %, ab 69.879 € 42 % (Spitzensteuersatz), ab 277.826 € 45 %.',
      paragraph: '§ 32a EStG',
      severity: 'beginner'
    },
    'tab4.grenzsteuersatz': {
      title: 'Grenzsteuersatz',
      body: 'Steuer auf den nächsten verdienten Euro, Einkommensteuer plus Solidaritätszuschlag (und Kirchensteuer, falls angegeben). Entscheidend für die Wirkung der V+V-Verluste. Er kann über 42 % liegen: knapp über der Soli-Freigrenze wächst der Soli mit 11,9 % jeder Mehrsteuer (Milderungszone), 42 % × 1,119 = 47 %. Reichensteuer (45 %) ab 277.826 € zvE.',
      paragraph: '§ 32a EStG',
      severity: 'beginner'
    },
    'tab4.afa_satz': {
      title: 'AfA-Satz',
      body: 'Wie schnell wird das Gebäude abgeschrieben? Maßgeblich ist die Fertigstellung (§ 7 Abs. 4 Satz 1 Nr. 2 EStG): Linear 3,0% (33⅓ Jahre): fertiggestellt ab 2023 (Buchst. a). Linear 2,0% (50 Jahre): fertiggestellt 1925 bis 2022 (Buchst. b). Linear 2,5% (40 Jahre): fertiggestellt vor 1925 (Buchst. c). Degressiv 5,0% (§ 7 Abs. 5a): nur Wohngebäude mit Baubeginn (Baubeginnsanzeige) oder Kaufvertrag zwischen 01.10.2023 und 30.09.2029, beim Kauf bis Ende des Fertigstellungsjahres.',
      paragraph: '§ 7 EStG',
      severity: 'beginner'
    },
    'tab4.geb_anteil': {
      title: 'Gebäudeanteil',
      body: 'Anteil des Gebäudes am Kaufpreis. Der Rest ist Grundstücksanteil und NICHT abschreibbar. Standard: 80% Gebäude / 20% Grundstück (ETW). Bei A-Lagen kann der Grundstücksanteil 30-40% betragen. Exakte Werte über BMF-Sachwertverfahren oder Gutachten ermitteln.',
      severity: 'pro'
    },
    'tab4.degressive_afa': {
      title: 'Degressive AfA § 7 Abs. 5a EStG',
      body: 'Nur für Wohngebäude, deren Herstellung (Baubeginnsanzeige) zwischen 01.10.2023 und 30.09.2029 begonnen hat oder die aufgrund eines Kaufvertrags aus diesem Zeitraum angeschafft werden, beim Kauf nur bis zum Ende des Fertigstellungsjahres. Die AfA wird in den ersten Jahren deutlich höher (5% vom Restbuchwert) und sinkt jedes Jahr, bringt frühe Steuervorteile, hilft bei der Anlauf-Cashflow-Phase.',
      paragraph: '§ 7 Abs. 5a EStG',
      format: 'infobox',
      severity: 'critical'
    },
    'tab4.sonder_7b': {
      title: '§ 7b Sonder-AfA',
      body: 'Nur für Mietwohnungs-Neubau (Effizienzhaus 40 NH, Baukosten ≤ 5.200 €/m², 10 Jahre Vermietungspflicht, Bauantrag oder Bauanzeige zwischen 01.01.2023 und 30.09.2029; beim Kauf bis Ende des Fertigstellungsjahres). Wenn alle 4 Bedingungen erfüllt: zusätzliche 5% AfA p.a. in den ersten 4 Jahren, 20% Bonus auf förderfähige Basis (max. 4.000 €/m²).',
      paragraph: '§ 7b EStG',
      format: 'infobox',
      severity: 'critical'
    },

    // ──────── TAB 5: FINANZIERUNG ─────────────────────────────────────────
    'tab5.eigenkapital': {
      title: 'Eigenkapital',
      body: 'Wieviel zahlst du aus eigener Tasche? Banken geben für Wohnimmobilien typischerweise bis zu 100% Kaufpreis-Finanzierung, die Erwerbsnebenkosten (~10%) musst du aus eigenen Mitteln zahlen. Mehr EK = besserer LTV = bessere Konditionen.',
      severity: 'beginner'
    },
    'tab5.ltv_basis': {
      title: 'LTV-Bezugsgröße',
      body: 'Loan-to-Value, Darlehen geteilt durch was? Standard-Bankenpraxis: LTV gegen Kaufpreis (oder Verkehrswert). Konservativere Sicht: LTV gegen Gesamtinvestition inkl. Nebenkosten, strenger, weil Notar/GrESt/Makler nicht als Sicherheit zählen.',
      severity: 'pro'
    },
    'tab5.zinsbindung': {
      title: 'Zinsbindung',
      body: 'Wie lange ist dein Zinssatz fixiert? Kurze Bindung (5-10 Jahre) = flexibler + günstiger, aber höheres Anschlussrisiko. Lange Bindung (15-25 Jahre) = Planungssicherheit + Preisaufschlag. Bei aktueller flacher Zinsstruktur: 10-15 Jahre meist optimal.',
      severity: 'beginner'
    },
    /* v2557 · am Feld Zinssatz (d1z) hing bis hier der Text zur Zinsbindung - gefunden beim Handbuch */
    'tab5.zinssatz': {
      title: 'Zinssatz nominal',
      body: 'Der Sollzins deines Darlehens laut Bankangebot, in Prozent pro Jahr. Er bestimmt die Zinsen und damit Rate, Cashflow und DSCR, und über die Schuldzinsen auch die Werbungskosten in der Steuer. Vorbelegt wird er aus deinen Einstellungen (eigener Zins oder indikativer Marktzins); mit einem echten Angebot trägst du hier dessen Satz ein.',
      severity: 'beginner'
    },
    'tab5.tilgung': {
      title: 'Tilgung p.a.',
      body: 'Wieviel deiner Schulden tilgst du pro Jahr (in % der Darlehenssumme). Banken verlangen heute meist mindestens 2%. Höhere Tilgung = schnellere Entschuldung + geringere Restschuld bei Anschlussfinanzierung. Faustregel: mindestens 2,5% bei 10 Jahre Zinsbindung.',
      severity: 'beginner'
    },
    'tab5.kfw': {
      title: 'KfW-Förderdarlehen',
      body: 'Die KfW vergibt vergünstigte Darlehen für Wohngebäude (KfW 261), energetische Sanierung (KfW 458), Familien (KfW 300) und mehr. Niedrige Zinsen, teils Tilgungszuschüsse, aber strenge Bedingungen. Lohnt sich fast immer zu prüfen.',
      severity: 'pro'
    },
    'tab5.tilgungsaussetzung': {
      title: 'Tilgungsaussetzungsdarlehen',
      body: 'Während der Laufzeit zahlst du nur Zinsen, die Tilgung erfolgt am Ende über einen Tilgungsträger (Bausparvertrag, Lebensversicherung, Fondssparplan). Steuerlich vorteilhaft: Zinskosten bleiben konstant hoch = mehr abzugsfähige Werbungskosten. Aber höheres Risiko bei Marktrückgang.',
      severity: 'pro'
    },
    'tab5.dscr': {
      title: 'DSCR, Debt Service Coverage Ratio',
      body: 'Schuldendeckungsgrad wie bei der Bank: Reinertrag ÷ Kapitaldienst (Zins + Tilgung). Reinertrag = Miete minus nicht umlagefähige Bewirtschaftungskosten (Instandhaltung, Verwaltung, Mietausfall, Leerstand). Banken wollen ≥ 1,2 sehen. Steuern sind nicht enthalten. Darunter steht der Wert ohne Kosten (brutto) zum Vergleich.',   /* v3031 */
      severity: 'pro'
    },
    'tab5.ltv': {
      title: 'LTV, Loan-to-Value',
      body: 'Beleihungsauslauf: Darlehenssumme ÷ Verkehrswert (oder Kaufpreis). Bis 60% = Top-Konditionen ("Premium"). 60-80% = Standard. 80-90% = Risikoaufschlag. Über 90% = "Vollfinanzierung", deutlich teurer und nicht von allen Banken angeboten.',
      severity: 'pro'
    },
    'tab5.zinsaenderungsrisiko': {
      title: 'Zinsänderungsrisiko',
      body: 'Mehrkosten pro Monat falls die Anschluss-Zinsen höher liegen als die aktuelle Kalkulation. Beispiel: 3,5% heute → 5% Anschluss = ~100-150 €/Monat mehr. Über 25 Jahre Restlaufzeit kann das 30-50.000 € Mehrkosten bedeuten.',
      severity: 'pro'
    },

    // ──────── TAB 6: BEWIRTSCHAFTUNG ──────────────────────────────────────
    /* ═══ v1620 · Die acht Modernisierungsfelder der Anlage 2 ═══════
       Bis hierher stand die Punktzahl als Etikett am Feld ("max. 4 P.").
       Sie half beim Ausfuellen nicht - sie sagt nichts darueber, WAS
       man waehlen soll, nur wie schwer es am Ende wiegt. Jetzt steht
       das Gewicht in der Erklaerung, zusammen mit dem, was wirklich
       zaehlt: die Abgrenzung Modernisierung gegen Instandhaltung. Genau
       daran scheitern die meisten Eingaben.

       `severity: beginner` heisst: erscheint im Anfaengermodus,
       im Profimodus nicht. */
    'rnd.mod_dach': {
      title: "Dacherneuerung inkl. Wärmedämmung",
      body: "Wann wurde das Dach zuletzt erneuert, samt Dämmung? Das ist der schwerste Posten der Anlage 2: er bringt bis zu 4 von 20 Punkten. Je frischer, desto mehr Punkte, und desto länger die Restnutzungsdauer.",
      paragraph: 'ImmoWertV Anlage 2',
      severity: 'beginner'
    },
    'rnd.mod_fenster': {
      title: "Fenster und Außentüren",
      body: "Erneuerte Fenster und Außentüren zählen bis zu 2 von 20 Punkten. Gemeint ist der Austausch, nicht das Streichen.",
      paragraph: 'ImmoWertV Anlage 2',
      severity: 'beginner'
    },
    'rnd.mod_leitungen': {
      title: "Leitungssysteme (Strom, Gas, Wasser)",
      body: "Erneuerte Steig- und Verteilleitungen zählen bis zu 2 von 20 Punkten. Eine neue Sicherung allein genügt nicht, gemeint ist die Erneuerung der Stränge.",
      paragraph: 'ImmoWertV Anlage 2',
      severity: 'beginner'
    },
    'rnd.mod_heizung': {
      title: "Heizungsanlage",
      body: "Ein erneuerter Wärmeerzeuger zählt bis zu 2 von 20 Punkten. Der Austausch des Kessels reicht, eine gewartete Altanlage zählt nicht.",
      paragraph: 'ImmoWertV Anlage 2',
      severity: 'beginner'
    },
    'rnd.mod_aussenwand': {
      title: "Wärmedämmung der Außenwände",
      body: "Eine nachträglich gedämmte Fassade ist nach dem Dach der zweitschwerste Posten: bis zu 4 von 20 Punkten. Ein neuer Anstrich zählt nicht.",
      paragraph: 'ImmoWertV Anlage 2',
      severity: 'beginner'
    },
    'rnd.mod_baeder': {
      title: "Bäder",
      body: "Modernisierte Bäder zählen bis zu 2 von 20 Punkten. Gemeint ist die Erneuerung von Sanitärobjekten und Installation, nicht ein neuer Spiegelschrank.",
      paragraph: 'ImmoWertV Anlage 2',
      severity: 'beginner'
    },
    'rnd.mod_innenausbau': {
      title: "Innenausbau (Decken, Fußböden, Treppen)",
      body: "Erneuerter Innenausbau zählt bis zu 2 von 20 Punkten, Decken, Fußböden, Treppen. Tapete und Farbe sind Instandhaltung, keine Modernisierung.",
      paragraph: 'ImmoWertV Anlage 2',
      severity: 'beginner'
    },
    'rnd.mod_grundriss': {
      title: "Wesentliche Änderung des Grundrisses",
      body: "Eine wesentliche Grundrissänderung zählt bis zu 2 von 20 Punkten, etwa das Zusammenlegen von Räumen oder ein nachträgliches Bad. Eine versetzte Zwischenwand allein genügt nicht.",
      paragraph: 'ImmoWertV Anlage 2',
      severity: 'beginner'
    },
    'tab6.hg_umlagefaehig': {
      title: 'Hausgeld (umlagefähig)',
      body: 'Anteil des JAEHRLICHEN Hausgelds (das Feld rechnet in Euro pro Jahr), den du auf den Mieter umlegen darfst: Heizung, Wasser, Müll, Hausreinigung, Aufzugswartung, Hausmeister, Versicherungen, Grundsteuer. Steht in der Hausgeld-Abrechnung.',
      paragraph: 'BetrKV § 2',
      severity: 'beginner'
    },
    'tab6.hg_nicht_umlagefaehig': {
      title: 'Hausgeld (nicht umlagefähig)',
      body: 'Anteil des Hausgelds, den DU trägst, kann NICHT auf den Mieter umgelegt werden: Verwaltergebühren, WEG-Rücklage, Bankgebühren, anteilige Sanierungen aus der Rücklage. Typisch 30-50% des Gesamthausgelds.',
      severity: 'beginner'
    },
    'tab6.weg_ruecklage': {
      title: 'WEG-Rücklage (nur Info!)',
      body: 'Anteil der monatlichen WEG-Rücklage am Hausgeld, wird NICHT zusätzlich summiert, ist BEREITS Teil des nicht-umlagefähigen Hausgelds. Nur zur Information für deine eigene Übersicht. Doppelt-Einrechnen führt zu falscher Cashflow-Berechnung!',
      format: 'infobox',
      severity: 'critical'
    },
    'tab6.eigene_irl': {
      title: 'Eigene Instandhaltungsrücklage',
      body: 'Zusätzliches Geld, das DU zurücklegst, NEBEN der WEG-Rücklage. Für sondereigentums-spezifische Sanierungen (eigenes Bad, Heizung, Fenster). Faustregel: 1-2% vom Kaufpreis p.a. bei ETW, 5-10% der NKM bei MFH.',
      severity: 'pro'
    },
    'tab6.sonderverwaltung': {
      title: 'Sonderverwaltung',
      body: 'Zusätzliche Verwalter-Gebühren für Sonderaufgaben: WEG-Versammlungs-Vorbereitung, juristische Beratung, Sonder-Abrechnungen. Bei MFH selbst-verwaltet: 0. Bei ETW im WEG: meist im Hausgeld enthalten, hier dann 0.',
      severity: 'pro'
    },
    'tab6.kalkulat_mietausfall': {
      title: 'Kalkulatorischer Mietausfall',
      body: 'Kalkulatorischer Mietausfall = Jahresnettokaltmiete × Leerstand % aus dem Reiter Miete. Er wird nicht mehr eingetragen, sondern immer aus dem Leerstand berechnet und zählt genau einmal: er mindert Cashflow, Nettomietrendite und die steuerpflichtigen Einnahmen. Ändern über das Feld Leerstand p.a. im Reiter Miete.',   /* v3238 */
      severity: 'pro'
    },
    'tab6.sonstiges_umlagefaehig': {
      title: 'Sonstiges umlagefähig',
      body: 'Weitere umlagefähige Positionen: Schornsteinfeger, Hausmeister, Aufzugs-Wartung, Müllabfuhr, anteilige Gebäudeversicherung, Strom für Treppenhaus.',
      paragraph: 'BetrKV § 2',
      severity: 'pro'
    },

    // ──────── TAB 7: KI-ANALYSE ───────────────────────────────────────────
    'tab7.ki_credits': {
      /* v1194 · Stand hier als „KI-Credits: 2 Credits / je 1 Credit". Alle
         drei genannten Analysen buchen seit v1183 ueber `logExtract`
         (ai.js, Kommentar dort: „im Plan enthalten") und kosten NICHTS.
         Der Schluessel wird derzeit von keinem Feld aufgerufen — die
         Angabe war trotzdem falsch und stand als Vorlage im Haus. */
      title: 'Kontingent',
      body: 'Die KI-Analysen in diesem Tab sind in deinem Plan enthalten und verbrauchen kein Kontingent. Verbraucht wird nur bei Marktberichten (Marktpreisindikation, Erweiterte Marktpreisindikation, Wertermittlung nach ImmoWertV) und bei Marktwert-Abrufen. Deinen Stand siehst du in den Einstellungen unter „Plan".',
      severity: 'beginner'
    },
    'tab7.analyse_parameter': {
      title: 'Analyse-Parameter',
      body: 'Diese 4 Parameter werden in den Einstellungen unter "KI" gepflegt: Strategie (Buy&Hold, Flip etc.), Verkäuferbereitschaft (verhandlungsbereit / fest), eigene Risikotoleranz (konservativ / moderat / aggressiv), Marktphase (Buy / Hold / Sell). Die KI nutzt sie als Kontext für ihre Empfehlung.',
      severity: 'pro'
    },
    'tab7.empfehlungs_skala': {
      title: 'DealPilot-Empfehlung',
      body: 'Skala: KAUFEN (DealScore > 85, klar überdurchschnittliches Deal), PRÜFEN (60-85, attraktiv aber mit Vorbehalten), VORSICHT (40-60, kritische Punkte überwiegen), NICHT KAUFEN (< 40, deutliche rote Flaggen). Die Skala ist intern, nicht offiziell.',
      severity: 'beginner'
    },

    // ──────── TAB 8: BEWERTUNG ────────────────────────────────────────────
    'tab8.dealpilot_score': {
      title: 'DealPilot Score',
      body: 'Vereinfachter Score (0-100) basierend auf 5 Faktoren: Cashflow (30%), Rendite NMR (25%), LTV (15%), Risiko DSCR (15%), Potenzial Wertpuffer+Miete (15%). Entspricht exakt dem Quick-Check-Score. Gewichtung anpassbar.',
      severity: 'beginner'
    },
    'tab8.investor_score': {
      title: 'Investor Deal Score 2.0',
      body: 'Erweiterter Score mit 24 KPIs: Rendite (35%), Risiko (20%), Finanzierung (25%), Lage & Markt (10%), Upside-Potenzial (10%). Bewertet auch Substanz, Energie-Zustand, Mietpotenzial. Für Profi-Investoren-Sicht.',
      severity: 'pro'
    },
    'tab8.bruttomietrendite': {
      title: 'Bruttomietrendite',
      body: 'Statische Erst-Rendite: Jahres-Nettokaltmiete ÷ Kaufpreis. Üblich 4-7% in Deutschland. Über 6%: solide Ausgangsbasis. Unter 4%: nur attraktiv bei sicherer Lage und hohem Wertsteigerungs-Potenzial.',
      severity: 'beginner'
    },
    'tab8.nettomietrendite': {
      title: 'Nettomietrendite (NMR)',
      body: 'Realistische Rendite: (NKM − nicht-umlagefähige BWK) ÷ Gesamtinvestition (inkl. Nebenkosten). Über 4%: operativ profitabel. Unter 3%: braucht Wertsteigerung um Sinn zu machen.',
      severity: 'beginner'
    },
    'tab8.cashflow_rendite': {
      title: 'Cashflow-Rendite',
      body: 'Cashflow nach Steuern geteilt durch Immobilienwert. Zeigt: was bringt mir die Immobilie netto auf die Hand? Vergleichbar mit Dividende einer Aktie. 1-3% ist üblich, über 3% sehr gut.',
      severity: 'pro'
    },
    'tab8.ek_rendite': {
      title: 'EK-Rendite (Eigenkapital-Rendite)',
      body: 'Vier Stufen, jeweils im Jahr auf das eingesetzte Eigenkapital. 1 Operativ: Überschuss nach Zins und Tilgung plus Tilgung. 2 Nach Steuer: dazu Steuererstattung oder Nachzahlung. 3 und 4: wie 1 und 2 plus Vermögensdelta, also Bewertung minus Darlehen bei Kauf minus Eigenkapital, je Haltejahr oder im Ankauf aus der Wertsteigerungsannahme. Angezeigt wird Stufe 4, nach Steuer mit Vermögensdelta. Beim Überfahren der Zahl siehst du alle vier mit Rechnung. Hebeleffekt: Verdient das Objekt mehr, als das Darlehen kostet, hebt das Fremdkapital die EK-Rendite über die Rendite des ganzen Objekts. Liegt der Zins darüber oder fällt der Wert, wirkt derselbe Hebel genauso stark nach unten. Die Erklärung zeigt dafür einen Fall mit 2 % Wertverlust im Jahr und, falls eingetragen, mit dem Anschlusszins.',   /* v4610 */
      severity: 'pro'
    },
    'tab8.equity_multiple': {
      title: 'Equity Multiple',
      body: 'Vermögenszuwachs ÷ eingesetztes Eigenkapital. Wie oft hat sich dein EK über die Haltedauer vermehrt? Bei 10 Jahre Halten ist 2-4× üblich. Über 5× = sehr starker Deal. ∞ bei 0 € EK = unendlicher Hebel (Risiko bei Marktrückgang!).',
      severity: 'pro'
    },
    'tab8.wertpuffer': {
      title: 'Wertpuffer',
      body: 'Marktwert minus Kaufpreis. Positiv = du kaufst unter Wert, negativ = du zahlst über Marktwert. Gerechnet wird mit Gutachten, Bankbewertung, dem Wert aus dem DealPilot-Marktbericht und deiner eigenen Schätzung, nicht mit der Marktpreisindikation aus Angeboten. Der Beleihungsauslauf (LTV) nimmt dagegen nur Gutachten oder Bankbewertung.',
      severity: 'pro'
    },
    'tab8.tilgung_vom_mieter': {
      title: 'Tilgung vom Mieter',
      body: 'Anteil der Tilgung, der durch die Mieteinnahmen gedeckt wird. Wenn der Cashflow nach Bedienung der Bank positiv ist: 100% der Tilgung kommt vom Mieter. Bei negativem Cashflow zahlst du den Rest aus eigener Tasche.',
      severity: 'pro'
    },
    'tab8.stress_matrix': {
      title: 'Stress-Matrix',
      body: 'DSCR-Werte für 25 Szenarien: 5 Stufen Mietausfall (−20% bis +20%) × 5 Stufen Zinsänderung (−2pp bis +5pp). Grün = Bank-OK (DSCR ≥ 1,2). Gelb = Achtung (1,0-1,2). Rot = Stresszone (< 1,0). Zeigt wie robust dein Deal ist.',
      severity: 'pro'
    },
  /* v3213 · W-19: Sonderumlage-Eintrag im Reiter Bewirtschaftung (sonderumlage.js) */
  'tab6.su_modus': {
    title: 'Gesamtbetrag × MEA oder Anteil direkt',
    body: 'Eine Sonderumlage beschließt die Eigentümergemeinschaft meist als Betrag für das ganze Haus. Auf deine Wohnung entfällt davon dein Miteigentumsanteil (MEA).<br><br>• <b>Gesamtbetrag der Gemeinschaft × MEA</b>: du trägst den Betrag aus dem Protokoll ein, DealPilot rechnet den Anteil mit dem Miteigentumsanteil aus dem Reiter Objekt.<br>• <b>Anteil der Wohnung direkt</b>: du kennst den Betrag deiner Wohnung schon (z. B. aus der Einzelabrechnung) und trägst ihn selbst ein.<br><br>Gerechnet wird immer mit dem Anteil dieses Objekts.',
    severity: 'critical'
  },
  'tab6.su_anteil': {
    title: 'Anteil dieses Objekts',
    body: 'Der Betrag, den DU für dieses Objekt zahlst, nicht der Betrag der ganzen Gemeinschaft. Er geht einmalig im Jahr der Fälligkeit in den Cashflow. Ist die Umlage vor dem wirtschaftlichen Übergang fällig, trägt sie der Verkäufer und steht nicht im Cashflow.',
    severity: 'critical'
  },
  'tab6.su_art': {
    title: 'Steuer: Art',
    body: '<b>Erhaltung</b>: die Gemeinschaft repariert oder ersetzt Vorhandenes (Dach neu eindecken, Fassade streichen, Heizung tauschen). Das sind Werbungskosten im Jahr der Verwendung, in den drei Jahren nach dem Kauf zählen sie zur 15-%-Grenze.<br><br><b>Herstellung</b>: es entsteht etwas Neues oder deutlich Besseres (Aufzug anbauen, Dachgeschoss ausbauen). Kein Sofortabzug, die Kosten erhöhen anteilig die AfA-Bemessungsgrundlage.<br><br>Im Zweifel mit dem Steuerberater abstimmen.',
    paragraph: '§ 9 EStG, § 6 Abs. 1 Nr. 1a EStG',
    severity: 'critical'
  },
  'tab6.su_verw_jahr': {
    title: 'Steuer: Jahr der Verwendung',
    body: 'Absetzbar ist eine Sonderumlage erst, wenn die Gemeinschaft das Geld für die Maßnahme AUSGIBT, nicht schon, wenn du zahlst. Vorbelegt ist das Fälligkeitsjahr (die Maßnahme folgt sofort). Liegt die Rechnung der Gemeinschaft später, trag hier das Jahr ein, in dem sie bezahlt wird.',
    paragraph: 'BFH 14.01.2025, IX R 19/24',
    severity: 'critical'
  },
  /* v3213 · W-7: Haltung im Anlegerprofil (einstellungen-schlank.js) */
  'profil.risikoneigung': {
    title: 'Risikoneigung',
    body: 'Sagt der Pilot-Analyse, wie vorsichtig sie urteilen soll.<br><br>• <b>Konservativ</b>: Sicherheit zuerst, die Analyse betont Risiken (knapper Cashflow, hoher Beleihungsauslauf, Sanierungsstau) und empfiehlt eher Abstand.<br>• <b>Moderat</b>: ausgewogen zwischen Rendite und Risiko.<br>• <b>Chancenorientiert</b>: höhere Rendite ist wichtig, die Analyse nimmt mehr Risiko in Kauf, wenn die Chance es trägt.<br><br><b>Nur die Pilot-Analyse</b> (Text und Empfehlung) richtet sich danach. Kennzahlen, Deal Score und Berechnungen ändern sich nicht.',
    severity: 'critical'
  },
  'profil.strategie': {
    title: 'Strategie',
    body: 'Sagt der Pilot-Analyse, worauf du mit dem Objekt hinauswillst.<br><br>• <b>Buy &amp; Hold</b>: langfristig halten, stabile Miete und Tilgung zählen.<br>• <b>Value-Add</b>: aufwerten (Sanierung, Mieterhöhung) und halten.<br>• <b>Cashflow-Fokus</b>: möglichst viel Überschuss jeden Monat.<br>• <b>Wertsteigerungs-Fokus</b>: Lage und Wertentwicklung vor laufendem Ertrag.<br><br><b>Nur die Pilot-Analyse</b> (Text und Empfehlung) richtet sich danach. Kennzahlen, Deal Score und Berechnungen ändern sich nicht.',
    severity: 'critical'
  },
  // ─── V235.1: tab8.ltv_basis (rest waren Duplikate) ──────────────
  'tab8.ltv_basis': {
    title: 'LTV, Loan-to-Value',
    body: 'Das <b>Loan-to-Value</b>-Verhältnis zeigt wie hoch deine Restschuld im Verhältnis zum Immobilien-Wert ist. Die Bank nutzt das als wichtigstes Risikomaß.<br><br><b>Welcher Wert ist die Basis?</b><br>• <b>Wenn Sachverständigenwert vorhanden</b>: dieser wird genutzt<br>• <b>Sonst</b>: Bankbewertung, dann Kaufpreis<br><br><b>LTV-Stufen:</b><br>• Unter 60 %, Tier 1 (beste Konditionen)<br>• 60-80 %, Standard<br>• 80-95 %, Risikoaufschlag<br>• Über 95 %, Vollfinanzierung, höchste Zinsen<br><br><b>Im Zeitverlauf</b> sinkt der LTV durch Tilgung und Wertsteigerung, wichtig für Anschlussfinanzierung.'
  },

  };

  // Anzahl + Export
  var _count = Object.keys(T).length;

  window.DpTooltips = {
    content: T,
    count: _count,
    /**
     * Liefert das Content-Object oder null wenn nicht vorhanden.
     */
    get: function (id) { return T[id] || null; },
    /**
     * Liefert alle Keys eines Tabs (z.B. 'tab1.*').
     */
    forTab: function (tabPrefix) {
      var keys = [];
      for (var k in T) {
        if (k.indexOf(tabPrefix + '.') === 0) keys.push(k);
      }
      return keys;
    },
    VERSION: 'V228'
  };
})();
