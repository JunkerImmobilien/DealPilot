/* prompt-fragen.js · v7600 · DIE EINE QUELLE der fertigen Fragen für Claude und ChatGPT

   Marcel 12.12.2026: „die fragen an MCP aber als auswahlliste nicht karten das wird zu voll. am besten machen wir es so das
   wir ein promt haben der dann diese fragen zeigt mit auswahl direkt in claude oder chatgpt dann muss man das nicht auflisten.“
   Danach (Test v7590): die Karten im Start bleiben, als EIN Streifen zum Durchschieben.

   Wer liest diese Datei:
     · frontend/js/prompt-auswahl.js   Streifen im Start, Fenster, Knopf „In Claude prüfen“ am Objekt (window.DpPromptFragen)
     · tools/frontend-konstanten.mjs   erntet die Daten nach backend/src/generated/frontend-konstanten.json daten.prompt_fragen
     · backend/src/services/mcp/fragenAuswahl.js   Werkzeug fragen_auswahl im Connector (Auswahlliste in Claude,
                                       nummerierte Liste ohne Ansicht)
   Wer hier einen Text ändert, lässt danach `node tools/frontend-konstanten.mjs` laufen (deploy-staging prüft das), sonst zeigt
   der Connector den alten Text. tools/prompt-auswahl-pruefen.mjs vergleicht App und Connector Frage für Frage.

   NUR DATEN, dazu EINE kleine Funktion fuellen() für den Browser. Das Backend hat dieselbe Funktion in fragenAuswahl.js
   (das Backend-Image kennt frontend/ nicht), der Prüfer vergleicht beide Ergebnisse in allen Varianten.

   Platzhalter in den Zeilen:
     {ziel}          Zielrendite brutto aus den Einstellungen (Standard der Lageklassen), sonst ZIEL_RUECKFALL, mit Komma
     {wer}           nur Objekt-Frage: „mein Objekt <Anschrift> (Objektnummer <nr>)“ nach WER
     '{aufteilung}'  eine ganze Zeile: wird durch AUFTEILUNG ersetzt (leer = Zeile fällt weg)
     '{jahrzeile}'   eine ganze Zeile: JAHRZEILE.fest mit dem gewählten Jahr (Karte im Start), sonst JAHRZEILE.offen, dann fragt
                     der Assistent nach dem Jahr (Connector)
   START: der eine Starttext über dem Streifen, {marke} = Marke des Mandanten oder DealPilot.
   Kundentext im Du, ohne „–“ und ohne „;“. Die Fragen nennen keine Marke.

   v7670 · Marcel 12.12.2026 zur Demo B: „ja und es fehlt dann auch was möchte ich machen also geführte Eingabe, ImmoMetrica und
   welche Stufe vom Marktbericht. das muss einfach sein. und wir könnten ja auch bei Sprache dann sagen, dass man es direkt in den
   Chat diktieren kann“. Dazu je Frage g (Gruppe aus GRUPPEN), b (was du brauchst), kosten (kurz, nie ein Preis). Die Reihenfolge
   von FRAGEN ist die Anzeige: Quick-Check als Startkarte, dann Ankauf, Bestand, Jahr und Steuer. SPRACHE steht unter der Auswahl. */
(function () {
  'use strict';
  var W = typeof window !== 'undefined' ? window : this;

  var D = {
    VERSION: 'v7730',
    ZIEL_RUECKFALL: 6,   /* Prozent brutto, wie ZIEL_BMR_RUECKFALL in qc-heuristik.js */
    START: 'Zeig mir, was ich mit {marke} fragen kann.',
    GRUPPEN: [
      { id: 'ankauf', t: 'Ankauf prüfen', u: 'Ein Angebot auf dem Tisch' },
      { id: 'bestand', t: 'Bestand im Blick', u: 'Deine Objekte nach dem Kauf' },
      { id: 'jahr', t: 'Jahr und Steuer', u: 'Einmal im Jahr' }],
    START_KARTE: 'quickcheck',
    SPRACHE: 'Lieber sprechen? Tipp im Chat auf das Mikrofon und diktier deine Frage einfach. Das geht in Claude und in ChatGPT.',
    AUFTEILUNG: 'Zeig mir auch, was eine Aufteilung in Eigentumswohnungen bringen würde. Den Haken dafür setzt du erst nach meinem Ja.',
    JAHRE: 5,   /* Jahresabgleich: wählbar das Vorjahr und die vier davor, Vorgabe das Vorjahr */
    JAHRZEILE: { fest: 'Ich will den Jahresabgleich für {jahr} machen, für meine Objekte im Bestand.',
      offen: 'Ich will den Jahresabgleich für meine Objekte im Bestand machen. Frag mich zuerst nach dem Jahr, Vorschlag {vorjahr}, möglich sind {von} bis {vorjahr}.' },
    WER: { adresse_nr: 'mein Objekt {adresse} (Objektnummer {nr})', adresse: 'mein Objekt {adresse}', nr: 'mein Objekt mit der Objektnummer {nr}', leer: 'mein Objekt' },
    /* Reihenfolge seit v7670 (Marcel 12.12.2026, Demo B „ja“): nach Gruppen. Ankauf (Quick-Check, genaue Prüfung, geführt,
       welcher Marktbericht, ImmoMetrica, Markt und Lage), Bestand (Portfolio, Mietpotenzial, Cashflow-Hebel, Soll-Ist), Jahr und
       Steuer (Jahresabgleich, Steuer). Mieterhöhung und Rangliste fallen weg. */
    FRAGEN: [
      { id: 'quickcheck', g: 'ankauf', b: 'Exposé, Unterlagen, ImmoMetrica oder die Zahlen', kosten: 'kostenlos', t: 'Quick-Check: Angebot grob einschätzen', k: 'Score, Urteil, Zielkaufpreis und Verhandlungsspanne, in zwei Minuten. Marktbericht auf Wunsch danach.',
        werkzeuge: ['quickcheck_gefuehrt', 'unterlagen_hochladen', 'expose_text_einlesen', 'immometrica_angebote', 'quickcheck_auswertung', 'schnellcheck', 'marktbericht_preis'],
        zeilen: [
          'Mach mit mir einen Quick-Check für ein Angebot. Frag mich zuerst, woher die Zahlen kommen: Exposé oder Unterlagen hochladen, Exposé-Text einfügen, ein Angebot aus ImmoMetrica oder ich gebe sie selbst ein.',
          'Frag mich auch, ob ich danach einen Marktbericht will und welche Stufe.',
          'Frag mich nach den Angaben, die fehlen, statt sie zu schätzen.',
          'Gib mir Score, Urteil, den Zielkaufpreis für {ziel} Prozent brutto und die Verhandlungsspanne.',
          'Leg das Objekt erst nach meinem Ja an.'] },
      { id: 'unterlagen', g: 'ankauf', b: 'Unterlagen als PDF', kosten: 'Marktbericht nur nach deinem Ja', t: 'Genaue Prüfung mit allen Unterlagen', k: 'Score, Risiken, Miete je Wohnung, Ertragswert und Zielkaufpreis aus deinen Unterlagen.',
        werkzeuge: ['unterlagen_hochladen', 'einlesen_stand', 'akquise_expose', 'quickcheck_auswertung', 'score_detail', 'einlesen_uebernehmen', 'mietspiegel', 'mietpotenzial_objekt', 'potenzial_lesen', 'marktbericht_preis', 'marktbericht_abrufen', 'dokument_lesen', 'bank_uebersicht'],
        zeilen: [
          'Ich will ein Objekt mit allen Unterlagen prüfen. Gib mir den Link zum Hochladen, ich lade Exposé, Grundbuch, Baulasten, Energieausweis, Mietverträge und Angebote hoch. Lies danach alles komplett aus.',
          'Gib mir eine Gesamtbewertung mit Score und sag mir, welche Risiken in den Unterlagen stecken.',
          'Rechne mir die Mietpreisspanne, die Kappungsgrenze und das Mietpotenzial je Wohnung.',
          '{aufteilung}',
          'Zeig mir die Wertreserven und den Ertragswert nach ImmoWertV. Sag mir vorher, was das an Kontingent kostet, und leg das Objekt erst nach meinem Ja an.',
          'Sag mir den Zielkaufpreis für {ziel} Prozent brutto und gib mir die Argumente für die Besichtigung, die Verhandlung und die Bank.'] },
      { id: 'gefuehrt', g: 'ankauf', b: 'Angaben zum Objekt', kosten: 'kostenlos', t: 'Objekt geführt erfassen', k: 'Ich frage dich Block für Block nach den Angaben, wie die geführte Eingabe der App.',
        werkzeuge: ['objekt_neu', 'objekt_gefuehrt', 'objekt_anlegen', 'felder_aendern', 'objekt_kennzahlen'],
        zeilen: [
          'Leg mit mir ein Objekt Schritt für Schritt an, wie die geführte Eingabe der App.',
          'Frag mich Block für Block nach den Angaben, zuerst Anschrift, Kaufpreis, Fläche und Miete, und schätze nichts selbst.',
          'Wenn ich etwas nicht weiß, lass es offen und sag mir, wo ich es finde.',
          'Leg das Objekt erst nach meinem Ja an und zeig mir danach Score und Kennzahlen.'] },
      { id: 'marktbericht', g: 'ankauf', b: 'Objekt oder Adresse', kosten: 'Kontingent nur nach deinem Ja', t: 'Welcher Marktbericht passt zu mir?', k: 'Die drei Stufen in einfachen Worten, mit Preis. Du entscheidest.',
        werkzeuge: ['objekte_liste', 'wohnung_bewerten', 'marktbericht_preis', 'marktbericht_abrufen', 'marktpreis_ohne_objekt', 'marktpreis_ohne_objekt_abrufen'],
        zeilen: [
          'Ich will einen Marktbericht für [mein Objekt oder eine Adresse]. Erklär mir die drei Stufen in einfachen Worten: was bekomme ich, wofür brauche ich sie und was kostet sie an Kontingent.',
          'Empfiehl mir eine Stufe für meinen Zweck und sag mir, welche Angaben dafür noch fehlen.',
          'Ruf den Bericht erst ab, wenn du mir den Preis genannt hast und ich Ja sage.'] },
      { id: 'immometrica', g: 'ankauf', b: 'ImmoMetrica verbunden', kosten: 'nutzt dein ImmoMetrica-Kontingent', t: 'Neue Angebote aus ImmoMetrica', k: 'Neue Angebote und Preissenkungen aus deinen Suchaufträgen, mit Rendite. Übernehmen nur nach deinem Ja.',
        werkzeuge: ['immometrica_treffer', 'immometrica_angebote', 'immometrica_uebernehmen'],
        zeilen: [
          'Was gibt es Neues in meinen ImmoMetrica-Suchaufträgen? Zeig mir die neuen Angebote und die Preissenkungen mit Kaufpreis, Fläche und Bruttorendite.',
          'Welche drei passen am besten zu meiner Zielrendite von {ziel} Prozent brutto?',
          'Übernimm ein Angebot erst nach meinem Ja als neues Objekt.'] },
      /* v7720 · Marcel 12.12.2026: „relativ viele Objekte im Ankauf schnell bewerten … Links reingeben … im Chrome offen … in einer Tabelle,
         ankreuzen, welche angefragt werden … ohne Straße den Ortsteil oder Ortskern“ (akquise_grobeinschaetzung, akquise_anfragen, akquise_pipeline) */
      { id: 'akquise', g: 'ankauf', b: 'Links, Anzeigentexte oder offene Tabs', kosten: 'kostenlos', t: 'Viele Anzeigen auf einmal einschätzen', k: 'Bis zu 10 Anzeigen in einer Tabelle mit Score, Zielkaufpreis und Cashflow. Ankreuzen, anfragen, alles landet in deiner Akquise-Liste.',
        werkzeuge: ['akquise_grobeinschaetzung', 'akquise_anfragen', 'akquise_vormerken', 'akquise_pipeline'],
        zeilen: [
          'Schätz mir diese Anzeigen grob ein: [Links einfügen oder Anzeigentexte]. Mit der Chrome-Erweiterung kannst du auch meine offenen Tabs lesen.',
          'Fehlt die Straße, nimm den Ortsteil bzw. den Ortskern und sag mir das dazu.',
          'Zeig mir alles in einer Tabelle mit Score, Zielkaufpreis und Cashflow. Welche ich anfrage, kreuze ich an. Anfragen gehen erst nach meinem Ja raus.'] },
      { id: 'markt', g: 'ankauf', b: 'eine Adresse', kosten: 'kostenlos', t: 'Markt und Lage', k: 'Kauf- und Mietpreise je m², Vergleichsmiete und Lage für eine Adresse, kostenlos.',
        werkzeuge: ['wohnung_bewerten', 'mietspiegel', 'marktmiete', 'marktbericht_preis'],
        zeilen: [
          'Wie ist der Markt an dieser Adresse: [Straße, PLZ und Ort]? Zeig mir Kauf- und Mietpreise je m², die ortsübliche Vergleichsmiete und die Lage.',
          'Nimm dafür nur, was nichts kostet.',
          'Einen Marktbericht ruf erst ab, wenn du mir den Preis genannt hast und ich Ja sage.'] },
      { id: 'portfolio', g: 'bestand', b: 'Objekte im Bestand', kosten: 'kostenlos', t: 'Wie steht mein Portfolio?', k: 'Vermögen, Cashflow und Projektion auf einen Blick, dazu was als Nächstes ansteht.',
        werkzeuge: ['portfolio_lesen', 'objekte_rangliste', 'portfolio_todos'],
        zeilen: [
          'Wie steht mein Portfolio? Zeig mir die Vermögensbilanz, den Cashflow und die Projektion auf 1, 5 und 10 Jahre.',
          'Welche drei Objekte ziehen den Schnitt runter, und warum?',
          'Und was steht bei mir als Nächstes an, mit Fälligkeit?'] },
      { id: 'mietpotenzial', g: 'bestand', b: 'Wohnungen mit Miete', kosten: 'kostenlos', t: 'Wo steckt Mietpotenzial im Bestand?', k: 'Alle Wohnungen mit heutiger und zulässiger Miete, sortiert nach Potenzial.',
        werkzeuge: ['mietpotenzial_portfolio', 'mietspiegel', 'mieterhoehung_berechnen'],   /* v7730 · Marcel 12.12.: „wenn wir die nächste Erhöhung haben, ob es sich dann rechnet“ */
        zeilen: [
          'Wo steckt in meinem Bestand Mietpotenzial? Liste mir alle Wohnungen mit heutiger und zulässiger Miete nach § 558 BGB, sortiert nach Potenzial im Jahr.',
          'Was geht jetzt sofort, und was erst ab wann?',
          'Gib mir am Ende die Summe je Objekt und sag je Objekt, wie der Cashflow nach der nächsten zulässigen Erhöhung aussieht.'] },
      { id: 'cashflow', g: 'bestand', b: 'Objekte im Bestand', kosten: 'kostenlos', t: 'Cashflow-Hebel im Portfolio', k: 'Die stärksten Stellschrauben über alle Objekte, mit Betrag im Monat.',
        werkzeuge: ['cashflow_hebel_portfolio', 'cashflow_hebel'],
        zeilen: [
          'Wie kann ich den Cashflow in meinem Portfolio steigern? Zeig mir die stärksten Hebel über alle Objekte, mit Betrag im Monat, und sag mir, wo ich anfangen soll.',
          'Ändere nichts, ich will es erst nur sehen.'] },
      { id: 'sollist', g: 'bestand', b: 'Objekte mit Ankaufsplanung', kosten: 'kostenlos', t: 'Soll-Ist-Abgleich', k: 'Je Objekt im Bestand die Ankaufsplanung gegen heute, mit Differenz.',
        werkzeuge: ['objekte_liste', 'soll_ist_lesen'],
        zeilen: [
          'Mach mir einen Soll-Ist-Abgleich für meine Objekte im Bestand. Stell je Objekt die Planung beim Ankauf neben heute: Miete, Leerstand, Rendite, DSCR, Cashflow und Score.',
          'Wo liege ich hinter dem Plan, und woran liegt es?',
          'Ändere nichts, ich will es erst nur sehen.'] },
      { id: 'jahresabgleich', g: 'jahr', b: 'Objekte im Bestand', kosten: 'kostenlos', t: 'Jahresabgleich', k: 'Ein Jahr je Objekt durchgehen: Miete, Wert, Belege, Steuer und Festschreiben.', jahr: true,
        werkzeuge: ['objekte_liste', 'jahresabgleich_gefuehrt'],
        zeilen: [
          '{jahrzeile}',
          'Geh mit mir jedes Objekt im Bestand Schritt für Schritt durch: Miete, Wert, Haus und Belege, Steuer und Festschreiben.',
          'Sag mir, welche Belege fehlen, und speichere erst nach meinem Ja.'] },
      { id: 'steuer', g: 'jahr', b: 'Objekte im Bestand', kosten: 'kostenlos', t: 'Steuer je Jahr', k: 'Je Objekt Einnahmen, Werbungskosten, AfA und Ergebnis, dazu fehlende Belege.',
        werkzeuge: ['objekte_liste', 'steuer_je_jahr', 'objekt_steuer', 'steuer_checkliste'],
        zeilen: [
          'Wie sieht die Steuer für meine Objekte aus? Zeig mir je Objekt und Jahr Einnahmen, Werbungskosten mit Schuldzinsen und Erhaltung, AfA und das Ergebnis aus Vermietung und Verpachtung, zuerst das letzte abgeschlossene Jahr.',
          'Was fehlt mir noch an Belegen oder Angaben?',
          'Keine Steuerberatung, ich will nur die Zahlen sehen.'] }
    ],
    /* Frage 1 für ein Objekt, das es schon gibt: kein Link zum Hochladen, die abgelegten Unterlagen lesen. */
    OBJEKT: { id: 'objekt', b: 'dieses Objekt', kosten: 'Marktbericht nur nach deinem Ja', t: 'Dieses Objekt prüfen', k: 'Score, Risiken, Miete je Wohnung, Ertragswert und Zielkaufpreis aus den Unterlagen des Objekts.',
      werkzeuge: ['objekte_liste', 'objekt_lesen', 'objekt_unterlagen', 'dokument_lesen', 'score_detail', 'mietspiegel', 'mietpotenzial_objekt', 'potenzial_lesen', 'marktbericht_preis', 'marktbericht_abrufen', 'bank_uebersicht'],
      zeilen: [
        'Prüf {wer}. Such es in meinen Objekten und lies alle Unterlagen, die dort abgelegt sind.',
        'Gib mir eine Gesamtbewertung mit Score und sag mir, welche Risiken in den Unterlagen stecken.',
        'Rechne mir die Mietpreisspanne, die Kappungsgrenze und das Mietpotenzial je Wohnung.',
        '{aufteilung}',
        'Zeig mir die Wertreserven und den Ertragswert nach ImmoWertV. Sag mir vorher, was das an Kontingent kostet, und ruf ihn erst nach meinem Ja ab.',
        'Sag mir den Zielkaufpreis für {ziel} Prozent brutto und gib mir die Argumente für die Besichtigung, die Verhandlung und die Bank.'] }
  };

  /** Zahl mit Komma, höchstens zwei Stellen (3,5 · 7,25 · 6). */
  function zahl(n) { return String(Math.round(Number(n) * 100) / 100).replace('.', ','); }
  /** „mein Objekt …“ aus Anschrift und Objektnummer. */
  function wer(o) {
    o = o || {};
    var a = String(o.adresse || '').trim(), n = String(o.nr || '').trim();
    var t = a && n ? D.WER.adresse_nr : a ? D.WER.adresse : n ? D.WER.nr : D.WER.leer;
    return t.replace('{adresse}', a).replace('{nr}', n);
  }
  /** Vorjahr und die wählbaren Jahre (neuestes zuerst) zum Tag heute (Date, Vorgabe jetzt). */
  function jahre(heute) {
    var v = (heute instanceof Date ? heute : new Date()).getFullYear() - 1, l = [];
    for (var i = 0; i < D.JAHRE; i++) l.push(v - i);
    return l;
  }
  function jahrZeile(c) {
    var l = jahre(c.heute), j = Number(c.jahr);
    if (l.indexOf(j) >= 0) return D.JAHRZEILE.fest.replace('{jahr}', String(j));
    return D.JAHRZEILE.offen.replace(/\{vorjahr\}/g, String(l[0])).replace('{von}', String(l[l.length - 1]));
  }
  /** Text einer Frage: f aus FRAGEN oder OBJEKT, c = { ziel: Zahl, objekt: { adresse, nr }, jahr: Zahl, heute: Date }.
      Ohne gültiges jahr (eines der letzten JAHRE) fragt der Text nach dem Jahr. Zeilen mit \n getrennt. */
  function fuellen(f, c) {
    c = c || {};
    var ziel = c.ziel != null && isFinite(Number(c.ziel)) && Number(c.ziel) > 0 ? Number(c.ziel) : D.ZIEL_RUECKFALL;
    var raus = [];
    (f && f.zeilen || []).forEach(function (z) {
      if (z === '{aufteilung}') { if (D.AUFTEILUNG) raus.push(D.AUFTEILUNG); return; }
      if (z === '{jahrzeile}') { raus.push(jahrZeile(c)); return; }
      raus.push(z.replace('{ziel}', zahl(ziel)).replace('{wer}', wer(c.objekt)));
    });
    return raus.join('\n');
  }
  /** Der eine Starttext über dem Streifen. */
  function start(marke) { return D.START.replace('{marke}', String(marke || 'DealPilot')); }

  D.zahl = zahl; D.wer = wer; D.jahre = jahre; D.fuellen = fuellen; D.start = start;
  W.DpPromptFragen = D;
}).call(this);
