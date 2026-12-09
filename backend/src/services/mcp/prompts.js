'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcp/prompts.js — v5990 · DealPilot für Claude: geführte Abläufe als MCP-Prompts
 *
 * Marcels Auftrag zum Ausbau des Claude-Connectors, Abschnitt 13 („Co-Pilot“). Gerufen von services/mcpRpc.js bei
 * prompts/list und prompts/get. Ein Prompt rechnet nichts selbst, er gibt Claude den Ablauf mit den Namen der
 * VORHANDENEN Werkzeuge vor. Werkzeuge anderer Stränge (unterlagen_hochladen, mietspiegel) werden beim Abruf
 * nachgesehen (mcpWerkzeuge.finde): gibt es sie (noch) nicht, sagt der Prompt es neutral, ohne einen Namen zu erfinden.
 * ═══════════════════════════════════════════════════════════════════════════ */
let _finde = (name) => require('../mcpWerkzeuge').finde(name);
function _setzeFinde(fn) { _finde = fn || ((name) => require('../mcpWerkzeuge').finde(name)); }
function gibt(name) { try { return !!_finde(name); } catch (e) { return false; } }

const REGELN = 'Regeln: Zahlen nur aus den Werkzeugen, nie schätzen. Score-Stufen wörtlich. Schreibende Schritte nur nach meinem Ja. '
  + 'Kosten (Marktbericht) erst nennen und mein Ja abwarten. Keine Zugangsdaten im Chat.';

const PROMPTS = [
  { name: 'objekt_pruefen_und_anlegen', title: 'Objekt prüfen und anlegen',
    description: 'Ein Angebot mit dem Schnellcheck prüfen und es auf Wunsch als Objekt in DealPilot anlegen.',
    arguments: [{ name: 'angebot', description: 'Eckdaten oder Text des Angebots (Kaufpreis, Miete, Fläche, Ort, Baujahr)', required: false }],
    text: (a) => 'Prüfe dieses Immobilienangebot mit DealPilot' + (a.angebot ? ':\n\n' + a.angebot + '\n\n' : '. Frag mich zuerst nach den Eckdaten.\n\n')
      + 'Ablauf:\n1. Rechne mit schnellcheck (Kaufpreis und Nettokaltmiete im Monat sind Pflicht, für den Deal-Score auch die nicht umlagefähigen Kosten). '
      + 'Fehlt etwas, frag nach statt anzunehmen.\n2. Zeig Rendite, Cashflow, DSCR und Deal-Score mit Stufe und nenne die Annahmen.\n'
      + '3. Frag, ob ich das Objekt anlegen will. Erst nach meinem Ja objekt_anlegen (zweistufig mit Rückfrage).\n'
      + '4. Danach biete was_waere_wenn für Preis oder Zins an.\n' + REGELN },
  { name: 'steuerjahr_vorbereiten', title: 'Steuerjahr vorbereiten',
    description: 'Für ein Steuerjahr je Bestandsobjekt prüfen, was noch fehlt, und die Lücken der Reihe nach schließen.',
    arguments: [{ name: 'jahr', description: 'Steuerjahr, z. B. 2026 (ohne Angabe das laufende)', required: false }],
    text: (a) => 'Ich will meine Steuer ' + (a.jahr ? a.jahr : 'für dieses Jahr') + ' vorbereiten.\n\nAblauf:\n'
      + '1. Ruf steuer_checkliste' + (a.jahr ? ' mit jahr ' + a.jahr : '') + ' auf.\n'
      + '2. Zeig je Objekt die Ampel und zuerst die Punkte mit Stand fehlt, dann teilweise, jeweils mit dem nächsten Schritt in DealPilot.\n'
      + '3. Für Details eines Objekts steuer_je_jahr, für Belege belege_liste (braucht die Freigabe für Inhalte der Verbindung).\n'
      + '4. Keine Steuerberatung, für die Erklärung gilt die Steuerberatung.\n' + REGELN },
  { name: 'unterlagen_einlesen', title: 'Unterlagen einlesen',
    description: 'Unterlagen (Rechnungen, Verträge, Abrechnungen) zu einem Objekt in DealPilot einlesen und auswerten lassen.',
    arguments: [{ name: 'objekt', description: 'Objekt (Anschrift oder Objektnummer)', required: false }],
    text: (a) => 'Ich will Unterlagen' + (a.objekt ? ' zum Objekt ' + a.objekt : '') + ' in DealPilot einlesen.\n\nAblauf:\n'
      + '1. Finde das Objekt mit objekte_liste.\n'
      + (gibt('unterlagen_hochladen')
        ? '2. Lade die Dateien mit unterlagen_hochladen hoch (nur nach meinem Ja).\n'
        : '2. Hochladen geht über Claude noch nicht. Sag mir, dass ich die Dateien in DealPilot im Objekt über „Unterlagen einlesen“ hochlade, und warte, bis ich fertig bin.\n')
      + '3. Danach zeigt objekt_unterlagen die Auswertung, dokument_lesen ein einzelnes Dokument (beides braucht die Freigabe für Inhalte der Verbindung).\n'
      + '4. Personenbezogene Daten stehen als Platzhalter da, so weiterverwenden.\n' + REGELN },
  { name: 'mietspiegel_und_mietpotenzial', title: 'Mietspiegel und Mietpotenzial',
    description: 'Die ortsübliche Miete eines Objekts einordnen und zeigen, wie viel Mieterhöhung zulässig und sinnvoll ist.',
    arguments: [{ name: 'objekt', description: 'Objekt (Anschrift oder Objektnummer)', required: false }],
    text: (a) => 'Ordne die Miete' + (a.objekt ? ' von ' + a.objekt : ' meines Objekts') + ' ein.\n\nAblauf:\n'
      + '1. Finde das Objekt mit objekte_liste.\n'
      + (gibt('mietspiegel')
        ? '2. Hol die ortsübliche Vergleichsmiete mit mietspiegel und nenne die Herkunft so, wie das Werkzeug sie liefert.\n'
        : '2. Hol die Marktmiete am Ort mit marktmiete und nenne die Herkunft so, wie das Werkzeug sie liefert.\n')
      + '3. Zeig das Mietpotenzial mit potenzial_lesen (Ist gegen zulässige Miete, Kappungsgrenze, Sperrfrist).\n'
      + '4. Keine Rechtsberatung, Höchstmieten nur so, wie DealPilot sie rechnet.\n' + REGELN },
  { name: 'integration_einrichten', title: 'Integration einrichten',
    description: 'Einen Dienst mit DealPilot verbinden (Makler-Hub, ViVi, Telegram-Bot, API-Schlüssel, ImmoMetrica) und die Verbindung testen.',
    arguments: [{ name: 'art', description: 'makler_hub, vivi, telegram, api_flow, immometrica, claude oder abo', required: false }],
    text: (a) => (a.art ? 'Richte mir ' + a.art + ' ein.' : 'Zeig mir, welche Integrationen ich habe, und hilf mir, die fehlenden einzurichten.') + '\n\nAblauf:\n'
      + '1. ' + (a.art ? 'Ruf integration_einrichten mit art ' + a.art + ' auf.' : 'Ruf integrationen_status auf und frag, welche ich einrichten will. Dann integration_einrichten mit der art.') + '\n'
      + '2. Nenne den ersten offenen Schritt mit dem Link. Anmeldung, Zustimmung und Zugangsdaten mache ich selbst auf der verlinkten Seite, frag mich nie nach Tokens oder Passwörtern.\n'
      + '3. Wenn ich Bescheid gebe, ruf integration_einrichten erneut auf, es testet die Verbindung. Wiederholen, bis fertig true ist.\n' + REGELN },
  { name: 'jahresabschluss', title: 'Jahresabschluss',
    description: 'Ein Jahr abschließen: Jahreszusammenfassung je Objekt oder für das Portfolio, fehlende Unterlagen hochladen und das Jahr festschreiben.',
    arguments: [{ name: 'jahr', description: 'Jahr des Abschlusses, z. B. 2025 (ohne Angabe das Vorjahr)', required: false },
      { name: 'objekt', description: 'Objekt (Anschrift oder Objektnummer), ohne Angabe alle Bestandsobjekte', required: false }],
    text: (a) => 'Ich will den Jahresabschluss ' + (a.jahr ? a.jahr : 'für das letzte Jahr') + (a.objekt ? ' für ' + a.objekt : ' für mein Portfolio') + ' machen.\n\nAblauf:\n'
      + (a.objekt ? '1. Finde das Objekt mit objekte_liste.\n2. ' : '1. ')
      + (gibt('jahresabschluss') ? 'Ruf jahresabschluss' + (a.jahr ? ' mit jahr ' + a.jahr : '') + (a.objekt ? ' und der id' : '') + ' auf und zeig je Objekt die Schritte und die Jahreszahlen.\n'
        : 'Ruf steuer_checkliste auf und zeig je Objekt, was fehlt.\n')
      + '3. Nenne je Objekt die Unterlagen, die noch fehlen, und biete an, sie hochzuladen: '
      + (gibt('unterlagen_hochladen') ? 'unterlagen_hochladen mit id und jahr (nach meinem Ja). Kann ich die Dateien in der Ansicht im Chat wählen, sag es, sonst gib mir den Link.\n'
        : 'in DealPilot im Objekt über „Unterlagen einlesen“.\n')
      + '4. Geh mit mir die offenen Schritte durch (jahresabgleich_gefuehrt mit id, jahr und schritt) und frag die fehlenden Werte nacheinander ab: '
      + 'Ist-Kaltmiete, Leerstand, Restschuld zum 31.12., Schuldzinsen laut Zinsbescheinigung, Nebenkosten, Erhaltung, Steuerstand. Speichern erst nach meinem Ja. '
      + 'Was nur DealPilot kann (Wert mit Marktbericht, Mieterhöhungen, Ergebnis neu rechnen), mit dem Absprung nennen.\n'
      + '4b. Danach jahresabschluss erneut: ist ein Objekt fertig, nenne die Zusammenfassung „Jahr … abgeschlossen für Objekt …“, im Portfolio den Fortschritt je Objekt.\n'
      + (gibt('steuer_verlauf') ? '5. Auf Wunsch den Verlauf über die Jahre mit steuer_verlauf.\n' : '')
      + '6. Ein vergangenes Jahr nur auf meinen ausdrücklichen Wunsch festschreiben (jahresabschluss_festschreiben, mit Rückfrage). Den Wert eines Jahres setze ich in DealPilot.\n'
      + 'Keine Steuerberatung.\n' + REGELN },
  { name: 'portfolio_ueberblick', title: 'Portfolio-Überblick',
    description: 'Alle Objekte mit Score, Cashflow und den wichtigsten Hebeln im Überblick.',
    arguments: [],
    text: () => 'Gib mir einen Überblick über mein Portfolio.\n\nAblauf:\n'
      + '1. Ruf portfolio_lesen auf, für die Rangliste objekte_rangliste.\n'
      + '2. Zeig Summe Kaufpreise, Mieten, Cashflow und DSCR des Bestands, dazu je Objekt Score mit Stufe.\n'
      + '3. Nenne die zwei schwächsten Objekte und je den größten Hebel (cashflow_hebel_portfolio, portfolio_potenzial).\n'
      + '4. Wenn ich ein Diagramm will und es ein Werkzeug dafür gibt, nutze es.\n' + REGELN },
  /* v6370 · Einstieg wie der Start der App (services/mcp/einrichtung.js): drei Wege als Wahlkarten */
  { name: 'dealpilot_starten', title: 'DealPilot starten',
    description: 'Der Einstieg: DealPilot einrichten, ein neues Objekt anlegen (Vermieten oder Selbst nutzen) oder einen Quick-Check machen, geführt und mit Ansicht.',
    arguments: [{ name: 'weg', description: 'einrichten, neues_objekt oder quickcheck (ohne Angabe zeigst du mir die drei Wege)', required: false }],
    text: (a) => {
      const w = String(a.weg || '').toLowerCase();
      const direkt = /einricht/.test(w) ? 'einrichtung_gefuehrt' : /neu|objekt/.test(w) ? 'objekt_neu' : /quick|check/.test(w) ? 'quickcheck_gefuehrt' : null;
      return 'Ich will mit DealPilot loslegen.\n\nAblauf:\n'
        + (direkt ? '1. Ruf ' + direkt + ' auf.\n' : '1. Ruf dealpilot_start auf und zeig mir die drei Wege als Karten. Ich wähle einen.\n')
        + '2. DealPilot einrichten: einrichtung_gefuehrt, Schritt für Schritt (Anlegerprofil, Steuer, Bewertung), meine Antworten immer ALLE zurückgeben. '
        + 'Gespeichert wird erst nach meinem Ja über den nächsten Aufruf von einrichtung_speichern, vorher zeigst du mir alt und neu.\n'
        + '3. Neues Objekt: objekt_neu, zuerst Vermieten oder Selbst nutzen, dann Quick-Check bzw. Haus-Check oder komplettes Objekt (dann objekt_gefuehrt).\n'
        + '4. Quick-Check: quickcheck_gefuehrt, die sechs Zahlen nacheinander oder auf einmal. Als Objekt anlegen nur nach meinem Ja (quickcheck_uebernehmen).\n'
        + '5. Aussehen, Detailgrad, Daten für PDFs und alle Zugangsdaten (ViVi, ImmoMetrica, Hub) mache ich in der App, du nennst nur den Link.\n' + REGELN;
    } },
  /* v6080 · geführte Eingabe der App über den Connector (services/mcp/gefuehrt.js) */
  { name: 'objekt_gefuehrt_erfassen', title: 'Objekt geführt erfassen',
    description: 'Ein Objekt Frage für Frage erfassen wie mit der geführten Eingabe der App, bis Deal-Score und Kennzahlen stehen.',
    arguments: [{ name: 'objekt', description: 'vorhandenes Objekt (Anschrift oder Objektnummer), ohne Angabe ein neues', required: false }],
    text: (a) => (a.objekt ? 'Lass uns die Lücken von ' + a.objekt + ' schließen.' : 'Lass uns ein neues Objekt Schritt für Schritt erfassen.') + '\n\nAblauf:\n'
      + (a.objekt ? '1. Finde das Objekt mit objekte_liste und nimm seine id.\n' : '1. Ohne id beginnen.\n')
      + '2. Ruf objekt_gefuehrt auf und stell mir die Fragen des Schritts mit Einheit und erlaubten Werten. Rate nichts, nimm nichts an.\n'
      + '3. Meine Antworten gibst du mit antworten zurück' + (a.objekt ? '' : ' (immer ALLE bisherigen, solange es noch kein Objekt gibt)') + '. Weiß ich etwas nicht, nimm den Schritt in ueberspringen auf.\n'
      + '4. Kommt eine Rückfrage zum Speichern, zeig mir alt und neu und sende den nächsten Aufruf erst nach meinem Ja.\n'
      + (gibt('feld_vorschlag') ? '5. Will ich einen Vorschlag für ein Feld, nimm feld_vorschlag (nur belegte Ableitungen).\n' : '')
      + '6. Sind die Pflichtschritte erfasst, zeig die Kennzahlen mit Deal-Score und Stufe und frag, ob wir weitermachen.\n' + REGELN },
  /* v6080 · Akquise: Exposé prüfen (services/mcp/akquise.js) */
  { name: 'akquise_expose_pruefen', title: 'Akquise-Exposé prüfen',
    description: 'Ein Exposé einlesen, im Ordner Akquise ablegen, kostenlos per Quick-Check rechnen und auf Wunsch als Objekt anlegen.',
    arguments: [{ name: 'expose', description: 'Text des Exposés (wenn keine Datei vorliegt)', required: false }],
    text: (a) => 'Prüfe dieses Exposé für meine Akquise' + (a.expose ? ':\n\n' + a.expose + '\n\n' : '.\n\n') + 'Ablauf:\n'
      + '1. Ruf akquise_expose auf' + (a.expose ? ' mit text (wörtlich)' : ' mit der Datei (Adresse oder Base64) bzw. dem Text') + '.\n'
      + '2. Zeig Eckdaten, Quick-Check mit Deal-Score und Stufe und die fehlenden Angaben. Nichts schätzen.\n'
      + '3. Gibt es die Anschrift schon als Objekt, sag es mit der Objektnummer und leg kein neues an.\n'
      + '4. Frag, ob ich es als Objekt anlegen will (akquise_anlegen, Rückfrage, erst nach meinem Ja) und ob ich eine Marktpreisindikation will '
      + '(marktpreis_ohne_objekt nennt den Preis, abgerufen erst nach meinem Ja).\n' + REGELN },
  /* v7120 · Akquise-Ablauf (Marcel 08.12.2026): mehrere Anzeigen grob einschätzen, anfragen, Unterlagen, Gegenprüfung. Auch für ChatGPT. */
  { name: 'akquise_anzeigen_pruefen', title: 'Akquise: Anzeigen prüfen und anfragen',
    description: 'Mehrere Kaufangebote grob einschätzen, die spannenden vormerken und anfragen, das Exposé gegen die Anzeige prüfen und eine Offerte vorbereiten.',
    arguments: [{ name: 'anzeigen', description: 'Links oder Texte der Anzeigen (ohne Angabe die Treffer meiner Suchaufträge)', required: false }],
    text: (a) => 'Prüfe diese Anzeigen für meine Akquise' + (a.anzeigen ? ':\n\n' + a.anzeigen + '\n\n' : ' (die Treffer meiner Suchaufträge, akquise_pipeline Status treffer).\n\n') + 'Ablauf:\n'
      + '1. Lies je Anzeige nur, was dort steht (Preis, Fläche, Zimmer, Ort, Straße falls genannt, Objektart, Baujahr, Wohnungen, Hausgeld, Miete). Sage ich „aus meinen offenen Tabs“, geh mit der Chrome-Erweiterung die Tabs mit Anzeigen durch (herkunft tab). Dann ruf akquise_grobeinschaetzung '
      + 'einmal für alle auf (höchstens 10). Nichts schätzen, DealPilot nimmt Fehlendes selbst gekennzeichnet an.\n'
      + '2. Zeig die Ansicht und frag je Anzeige: spannend oder nicht. Keine Offerte vor dem Exposé.\n'
      + '3. Spannend: akquise_vormerken mit wahl anfragen (Rückfrage, erst nach meinem Ja), mehrere auf einmal mit akquise_anfragen (ein Ja für alle). Nicht spannend: akquise_vormerken mit wahl verwerfen.\n'
      + '4. Anfrage nach dem Exposé mit der Kennung von DealPilot: Hast du die Chrome-Erweiterung, öffne die Anzeige in meinem Browser, füll das Formular mit dem Text, meinem Namen und meiner Mailadresse aus dem Ergebnis aus, '
      + 'zeig mir die Texte und schick sie erst nach meinem ausdrücklichen Ja. Danach akquise_vormerken mit angefragt true (bei akquise_anfragen nach jeder gesendeten Anfrage die Meldung „gesendet“ aus dem Ergebnis, erst dann steht sie auf Angefragt). Ohne Chrome-Erweiterung '
      + 'sag mir, dass ich die Anfrage selbst schicke, und gib mir den Text. Nenne keinen Portalnamen.\n'
      + '5. Kommen Unterlagen: unterlagen_hochladen mit neu true (DealPilot schwärzt auf dem Server), dann akquise_expose mit der Vorgangskennung aus dem Hochladen und der Kennung des Falls, '
      + 'danach akquise_gegenpruefung zeigen (Anzeige gegen Exposé, Score vorher und nachher, Offerte als Entwurf).\n' + REGELN },
  /* v6270 · Abrechnung mit ViVi (Marcel 06.12.2026: „einen Skill bauen, der unseren MCP und den von ViVi nimmt … in Kombi die
     Abrechnungen“). Derselbe Ablauf wie der Claude-Skill Dateien/MCP/skills/dealpilot-vivi, als Prompt auch für ChatGPT. ViVi hat
     einen eigenen Connector (mcp.vivi-immo.de, OAuth, liest und schreibt). Seine Werkzeugnamen sind nicht veröffentlicht, deshalb
     nennt der Prompt nur unsere Werkzeuge beim Namen und den Connector ViVi nur nach Inhalt. */
  { name: 'abrechnung_mit_vivi', title: 'Abrechnung mit ViVi',
    description: 'Nebenkostenabrechnung prüfen, Anlage V vorbereiten, Mieteingänge gegen Soll, Mieterhöhung oder Jahresabschluss mit DealPilot und ViVi zusammen.',
    arguments: [{ name: 'ablauf', description: 'nebenkosten, anlage v, mieteingaenge, mieterhoehung oder jahresabschluss (ohne Angabe frage ich)', required: false },
      { name: 'objekt', description: 'Objekt (Anschrift oder Objektnummer), ohne Angabe alle mit ViVi verknüpften', required: false },
      { name: 'jahr', description: 'Abrechnungs- bzw. Steuerjahr, ohne Angabe das Vorjahr', required: false }],
    text: (a) => {
      const ab = String(a.ablauf || '').toLowerCase();
      const welcher = /neben|betriebs|nk/.test(ab) ? 'nk' : (/anlage|steuer|werbung/.test(ab) ? 'av' : (/eingang|eingaeng|eingäng|zahlung|soll|rueckstand|rückstand/.test(ab) ? 'me'
        : (/erh(ö|oe)h|potenzial|spiegel/.test(ab) ? 'mh' : (/abschluss|jahr/.test(ab) ? 'ja' : ''))));
      const schritte = {
        nk: '3. Nebenkostenabrechnung prüfen: Kosten des Jahres je Kostenart aus dem Connector ViVi, sonst vivi_belege (Kostenarten, die Belegliste nicht addieren). '
          + 'Flächen und Wohnungen aus einheiten_lesen, Vorauszahlungen und Mietzeiträume aus vivi_einheiten, umlagefähig aus bewirtschaftung_lesen und belege_liste. '
          + 'Je Wohnung Anteil nach Schlüssel (ohne Angabe Wohnfläche, als Annahme kennzeichnen), minus Vorauszahlungen, Nachzahlung oder Guthaben. '
          + 'Markiere nicht umlagefähige Posten (Verwaltung, Reparaturen, Bankgebühren, Rücklage), Sprünge über 20 Prozent zum Vorjahr, fehlende Monate und die Frist von zwölf Monaten nach Ende des Abrechnungszeitraums. '
          + 'Heizkosten nur mit Verbrauchswerten. Die Abrechnung an die Mieter erstellt ViVi.\n',
        av: '3. Anlage V vorbereiten: steuer_checkliste für die Lücken, vivi_belege für die Summen je Zeile der Anlage V laut ViVi, steuer_je_jahr für Einnahmen, Schuldzinsen, AfA laut DealPilot, '
          + 'vivi_darlehen bzw. finanzierung_lesen für die Zinsen. Tabelle Zeile, laut ViVi, laut DealPilot, Abweichung, jede Abweichung über 50 Euro mit möglicher Ursache. '
          + 'Auf Wunsch das PDF Werbungskosten mit Anlage V über pdf_erstellen. Fehlende Werte nach meinem Ja mit jahresabgleich_gefuehrt eintragen.\n',
        me: '3. Mieteingänge gegen Soll: Soll je Wohnung und Monat aus einheiten_lesen und vivi_einheiten (Kaltmiete plus Vorauszahlung, nur Monate des Mietverhältnisses), '
          + 'Ist aus den Mietzahlungen bzw. dem Mieterkonto im Connector ViVi. Ohne Connector ViVi nur die Jahressumme der Einnahmen aus vivi_belege. Plan gegen Ist mit soll_ist_lesen. '
          + 'Tabelle Wohnung, Soll, Ist, offen, seit Monat. Mahnungen nur als Entwurf und nur nach meinem Ja.\n',
        mh: '3. Mieterhöhungsspielraum: vivi_einheiten für letzte Erhöhung, Index oder Staffel, mietspiegel für die Vergleichsmiete, mieterhoehung_berechnen bzw. potenzial_lesen für zulässige Miete und frühesten Termin. '
          + 'Bei Index oder Staffel keine Erhöhung nach Mietspiegel vorschlagen. Eintragen mit mieterhoehung_eintragen nur nach meinem Ja. Eine Mietänderung in ViVi nur auf meinen ausdrücklichen Wunsch, erst die Vorschau, dann mein Ja.\n',
        ja: '3. Jahresabschluss je Objekt: jahresabschluss für den Stand, dann Nebenkosten, Anlage V und Mieteingänge in Kurzform, offene Vorgänge mit vivi_vorgaenge, Aufträge ohne Rechnung mit vivi_handwerker, '
          + 'Restschuld zum 31.12. mit vivi_darlehen. Fehlende Werte nacheinander abfragen und mit jahresabgleich_gefuehrt eintragen, erst nach meinem Ja. Festschreiben (jahresabschluss_festschreiben) nur auf meinen ausdrücklichen Wunsch.\n'
      };
      return 'Ich will ' + ({ nk: 'die Nebenkostenabrechnung prüfen', av: 'die Anlage V vorbereiten', me: 'die Mieteingänge gegen das Soll prüfen', mh: 'den Spielraum für Mieterhöhungen sehen', ja: 'den Jahresabschluss machen' }[welcher] || 'eine Abrechnung mit DealPilot und ViVi machen')
        + (a.objekt ? ' für ' + a.objekt : '') + (a.jahr ? ', Jahr ' + a.jahr : ', für das Vorjahr') + '.\n\nAblauf:\n'
        + '1. Stell fest, ob neben DealPilot auch der Connector ViVi (Adresse https://mcp.vivi-immo.de/mcp) verbunden ist. Seine Werkzeuge nimmst du so, wie er sie anbietet. '
        + 'Ohne ihn arbeitest du mit vivi_einheiten, vivi_belege, vivi_darlehen, vivi_vorgaenge und vivi_handwerker von DealPilot (nur für Objekte, die mit ViVi verknüpft sind) und sagst einmal, was dann fehlt.\n'
        + '2. Finde das Objekt mit objekte_liste' + (a.objekt ? '' : ' (ohne Angabe die mit ViVi verknüpften)') + ' und zeig die Zuordnung zum Objekt in ViVi, bevor du rechnest.\n'
        + (schritte[welcher] || '3. Frag mich, was ich machen will: Nebenkostenabrechnung prüfen, Anlage V vorbereiten, Mieteingänge gegen Soll, Mieterhöhungsspielraum oder Jahresabschluss. Dann den passenden Ablauf.\n')
        + '4. Jede Zahl mit Herkunft (laut ViVi oder laut DealPilot), beide zeigen, wenn sie abweichen, nichts doppelt zählen. Mieter nur mit Wohnung und Abkürzung, nie Bankdaten.\n'
        + '5. Schreiben in DealPilot oder in ViVi nur nach meinem ausdrücklichen Ja, vorher alt und neu zeigen. Löschen nie.\n'
        + '6. Am Ende der Satz: Das ist eine Vorbereitung und keine Steuer- oder Rechtsberatung.\n' + REGELN;
    } }
];

function liste() {
  return PROMPTS.map((p) => ({ name: p.name, title: p.title, description: p.description, arguments: p.arguments }));
}

/** prompts/get → { description, messages } oder null */
function holen(name, args) {
  const p = PROMPTS.find((x) => x.name === String(name || ''));
  if (!p) return null;
  const a = {};
  for (const d of p.arguments) {
    const v = args && args[d.name];
    if (v != null && String(v).trim()) a[d.name] = String(v).slice(0, 4000);
  }
  return { description: p.description, messages: [{ role: 'user', content: { type: 'text', text: p.text(a) } }] };
}

/** Werkzeugnamen, die in den Prompt-Texten vorkommen (für den Prüfer) */
const ERWAEHNT = ['schnellcheck', 'objekt_anlegen', 'was_waere_wenn', 'steuer_checkliste', 'steuer_je_jahr', 'belege_liste', 'objekte_liste',
  'objekt_unterlagen', 'dokument_lesen', 'integration_einrichten', 'integrationen_status', 'marktmiete', 'potenzial_lesen', 'portfolio_lesen',
  'objekte_rangliste', 'cashflow_hebel_portfolio', 'portfolio_potenzial', 'einlesen_stand', 'jahresabschluss_festschreiben',
  'objekt_gefuehrt', 'akquise_expose', 'akquise_anlegen', 'marktpreis_ohne_objekt',
  /* v6270 · abrechnung_mit_vivi */
  'vivi_einheiten', 'vivi_belege', 'vivi_darlehen', 'vivi_vorgaenge', 'vivi_handwerker', 'einheiten_lesen', 'bewirtschaftung_lesen',
  'finanzierung_lesen', 'soll_ist_lesen', 'pdf_erstellen', 'jahresabgleich_gefuehrt', 'mieterhoehung_berechnen', 'mieterhoehung_eintragen',
  /* v6370 · dealpilot_starten */
  'dealpilot_start', 'einrichtung_gefuehrt', 'einrichtung_speichern', 'objekt_neu', 'quickcheck_gefuehrt', 'quickcheck_uebernehmen'];
const OPTIONAL = ['unterlagen_hochladen', 'mietspiegel', 'jahresabschluss', 'steuer_verlauf'];

module.exports = { liste, holen, PROMPTS, ERWAEHNT, OPTIONAL, _setzeFinde };
