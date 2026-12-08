/* feld-erklaerungen.js · feld-erklaerungen-1 (v6730, 08.12.2026)
 *
 * Marcel 08.12.2026: „es müssen auch Erklärungen her für die anderen Felder, wenn man
 * mit der Maus drüberfährt. Zum Beispiel Erbbauzins und die Felder daneben und darunter.“
 *
 * EINE Stelle für die Erklärung je Eingabefeld (Schlüssel = id des Feldes). Angezeigt
 * von js/feld-hilfe.js (Hover, am Handy Antippen der Beschriftung), nur bei Tipps an.
 * Ein gepflegter Tooltip am Feld (tooltip-content.js über .dp-tip) geht vor.
 *
 *   'id': { text: '…', par: '§ …' }   eigener Text, par = Rechtsgrundlage (optional)
 *   'id': { tip: 'tab1.eq_walls' }     vorhandener Text aus tooltip-content.js wiederverwendet
 *
 * Regeln (tools/feld-erklaerungen-pruefen.mjs): Du-Form, 1 bis 3 Sätze, kein „–“ und kein
 * „;“, keine Datenquelle beim Namen, keine Preise, keine Rendite-Versprechen. Steuertexte
 * erklären das Feld, sie sind keine Steuerberatung.
 */
(function () {
  'use strict';
  var T = {
    /* ═══ Reiter Objekt · Adresse ═══ */
    str: { text: 'Straße des Objekts, so wie sie im Kaufvertrag oder Grundbuch steht. Mit Hausnummer, PLZ und Ort sucht DealPilot Bodenrichtwert, Lage und den zuständigen Gutachterausschuss.' },
    hnr: { text: 'Hausnummer mit Zusatz, etwa 12a. Ohne Hausnummer trifft die Adresssuche oft nur die Straße, Bodenrichtwertzone und Lage können dann danebenliegen.' },
    plz: { text: 'Fünfstellige Postleitzahl des Objekts. Sie ordnet es Bundesland und Gemeinde zu und bestimmt damit Grunderwerbsteuersatz, Mietspiegel und die amtlichen Werte des Gutachterausschusses.' },
    ort: { text: 'Gemeinde oder Stadt des Objekts, bei Ortsteilen der Name der Gemeinde. Zusammen mit der PLZ findet DealPilot darüber Ämter, Bodenrichtwert und Vergleichswerte.' },

    /* ═══ Objekt · Art und Gebäude ═══ */
    objart: { text: 'Art des Objekts, etwa Eigentumswohnung, Ein-, Zwei- oder Mehrfamilienhaus. Sie steuert, welche Felder erscheinen, und wählt im Marktbericht Gebäudeart, Liegenschaftszinssatz und Vergleichswerte.' },
    nutzungsart: { text: 'Vermietet als Kapitalanlage oder selbst genutzt. Viele Gutachterausschüsse führen für vermietetes und selbst genutztes Wohnungseigentum getrennte Liegenschaftszinssätze, der Marktbericht nimmt den passenden.' },
    zimmer: { text: 'Zahl der Zimmer ohne Küche, Bad und Flur, ein halbes Zimmer als 0,5. Sie dient dem Vergleich mit Angeboten in der Marktpreisindikation und steht im Exposé und in den PDFs.' },
    etage: { text: 'Geschoss der Wohnung, das Erdgeschoss ist 0. Die Etage fließt in die Marktpreisindikation ein, weil Lage im Haus, Aufzug und Garten den Preis einer Wohnung beeinflussen.' },
    etagen_ges: { text: 'Zahl der oberirdischen Geschosse des ganzen Gebäudes, ohne Keller. Bei Wohnungen ordnet sie die Etage ein, bei Häusern ist sie ein Anhalt für Bruttogrundfläche und Geschossflächenzahl.' },
    vollgeschosse: { text: 'Zahl der Vollgeschosse nach der Landesbauordnung, ein ausgebautes Dachgeschoss ist nicht immer ein Vollgeschoss. Die Zeile erscheint nur, wo das Modell des Gutachterausschusses mit der Geschosszahl rechnet.' },
    einheiten: { text: 'Zahl der Wohnungen, die du mit diesem Objekt kaufst. Beim Mehrfamilienhaus alle Wohnungen, bei einer einzelnen Eigentumswohnung 1. DealPilot rechnet damit Fläche je Wohnung und Verwaltungskosten je Einheit.' },
    wohnungen_geb: { text: 'Nur bei Wohnungseigentum: wie viele Wohnungen das ganze Gebäude hat. Manche Gutachterausschüsse staffeln den Liegenschaftszinssatz danach. Die Zahl steht in der Teilungserklärung oder im Exposé.' },

    /* ═══ Objekt · Erwerb ═══ */
    kaufdat: { text: 'Tag der notariellen Beurkundung laut Kaufvertrag. Ab diesem Tag läuft die Zehnjahresfrist für einen steuerfreien Verkauf. Miete und Kosten rechnet DealPilot erst ab dem wirtschaftlichen Übergang.', par: '§ 23 EStG' },

    /* ═══ Objekt · Automatisch ermittelt ═══ */
    brw_stichtag: { text: 'Stichtag des Bodenrichtwerts, meist der 1. Januar eines Jahres, im Format JJJJ-MM-TT. Er kommt beim Abruf mit. Trag ihn ein, wenn du den Bodenrichtwert selbst aus dem Portal des Landes übernimmst.', par: '§ 196 BauGB' },
    ausst: { text: 'Altes Ausstattungsfeld aus früheren Versionen. Es ist durch die Standardstufe ersetzt und wird nur für ältere Objekte weiter mitgeführt.' },

    /* ═══ Objekt · Gewerke (Art und modernisiert), die Standardstufe erklärt js/gewerke-tipps.js ═══ */
    eq_walls: { tip: 'tab1.eq_walls' },
    eq_roof: { tip: 'tab1.eq_roof' },
    eq_windows: { tip: 'tab1.eq_windows' },
    eq_heating: { tip: 'tab1.eq_heating' },
    eq_bath: { tip: 'tab1.eq_bath' },
    eq_floor: { tip: 'tab1.eq_floor' },
    mod_aussenwand: { tip: 'rnd.mod_aussenwand' },
    mod_dach: { tip: 'rnd.mod_dach' },
    mod_fenster: { tip: 'rnd.mod_fenster' },
    mod_heizung: { tip: 'rnd.mod_heizung' },
    mod_baeder: { tip: 'rnd.mod_baeder' },
    mod_innenausbau: { tip: 'rnd.mod_innenausbau' },
    mod_leitungen: { tip: 'rnd.mod_leitungen' },
    mod_grundriss: { tip: 'rnd.mod_grundriss' },

    /* ═══ Objekt · Bauteile und Grundstück ═══ */
    bad_anz: { text: 'Zahl der Badezimmer mit Wanne oder Dusche, ein Gäste-WC zählt nicht mit. Mehr als ein Bad gilt in der Marktpreisindikation als werterhöhendes Merkmal.' },
    balkon_flae: { text: 'Grundfläche von Balkon, Loggia oder Terrasse in m². Zur Wohnfläche zählt sie in der Regel nur zu einem Viertel, höchstens zur Hälfte. DealPilot nutzt sie als Ausstattungsmerkmal in der Marktpreisindikation.', par: '§ 4 WoFlV' },
    stellpl_aussen: { text: 'Zahl der offenen Stellplätze im Freien, die mitgekauft werden, ohne Garagen. Vermietet gehen sie mit ihrer Miete in den Ertragswert ein, die Miete trägst du bei Stellplatzmiete oder im Reiter Miete ein.' },
    modernis: { text: 'Jahr der letzten größeren Modernisierung, falls es eine gab. Es ist ein Anhalt für den Zustand. Genauer rechnet der Modernisierungsgrad nach Anlage 2 ImmoWertV aus den einzelnen Gewerken.' },
    baustatus: { text: 'Bestand, Erstbezug nach Sanierung, Neubau oder geplant. Bei einem Neubau setzt der Marktbericht die volle Gesamtnutzungsdauer als Restnutzungsdauer an, ohne Alterswertminderung.' },
    gemarkung: { text: 'Gemarkung des Grundstücks laut Bestandsverzeichnis im Grundbuchauszug oder laut Kaufvertrag. Mit Flur und Flurstück bezeichnet sie das Grundstück eindeutig, etwa für Anfragen bei Grundbuchamt, Bauamt oder Gutachterausschuss.' },
    flur: { text: 'Nummer der Flur aus dem Grundbuchauszug oder der Flurkarte. Zusammen mit Gemarkung und Flurstück steht sie in jeder Anfrage an die Ämter.' },
    flurstueck: { text: 'Nummer des Flurstücks laut Grundbuch, nach einer Teilung oft als Bruch wie 45/2. Der Knopf darunter schlägt Gemarkung, Flur und Flurstück aus dem amtlichen Liegenschaftskataster vor.' },
    hinterland_qm: { text: 'Fläche, die über das Bauland hinaus zum Grundstück gehört, etwa Gartenland, Hinterland oder Wiese, in m². Die Grundstücksfläche oben ist nur das Bauland. Diese Fläche kommt hinzu und wird mit dem eigenen Wertansatz daneben bewertet.', par: '§ 41 ImmoWertV' },
    hinterland_eur_qm: { text: 'Bodenwert je m² für die zusätzliche Fläche, meist nur ein Teil des Bodenrichtwerts. Der Knopf „berechnen“ schlägt einen Wert vor: den Ansatz deines Gutachterausschusses, sonst eine DealPilot-Näherung aus den Ansätzen vieler Ausschüsse. Übernommen wird er nur per Klick, deine eigene Angabe ist genauer.' },
    hinterland_art: { text: 'Garten oder Hinterland ohne eigenen Ertrag ist die Vorgabe. Eine selbständig nutzbare Teilfläche, etwa ein zweiter Bauplatz, gilt zum Bodenrichtwert und wird nicht verzinst. Eine verpachtete oder vermietete Fläche wird im Ertragswert mitverzinst, ihre Pacht gehört in die Einnahmen.', par: '§ 41 ImmoWertV' },

    /* ═══ Objekt · Erbbaurecht ═══ */
    erbbauzins: { text: 'Erbbauzins, den du jährlich an den Grundstückseigentümer zahlst, in Euro pro Jahr. Er steht im Erbbaurechtsvertrag und als Reallast in Abteilung II des Erbbaugrundbuchs, nach einer Wertsicherung der zuletzt angepasste Betrag. DealPilot rechnet ihn als nicht umlagefähige Kosten und im Wert des Erbbaurechts.', par: '§ 50 ImmoWertV' },
    erb_restlz: { text: 'Jahre, die das Erbbaurecht ab heute noch läuft. Das Ende steht im Erbbaurechtsvertrag und im Erbbaugrundbuch. Je kürzer die Restlaufzeit, desto größer der Abschlag gegenüber Volleigentum.', par: '§ 50 ImmoWertV' },
    erb_zs_ang: { text: 'Erbbauzinssatz, der bei einer neuen Bestellung heute angemessen wäre, in Prozent vom Bodenwert. Wo veröffentlicht, steht er im Grundstücksmarktbericht des zuständigen Gutachterausschusses, der Marktbericht nimmt ihn aus dem Register oder nennt dir den Ausschuss. Eine bundesweite Vorgabe gibt es nicht, ohne Satz zeigt DealPilot den Weg statt einer geschätzten Zahl.', par: '§ 50 ImmoWertV' },
    erb_entsch: { text: 'Anteil am Wert des Gebäudes, den der Grundstückseigentümer bei Ablauf des Erbbaurechts zahlen muss. Er steht im Erbbaurechtsvertrag, ohne Angabe rechnet DealPilot mit zwei Drittel als Annahme. Dient das Erbbaurecht der Wohnversorgung minderbemittelter Bevölkerungskreise, sind mindestens zwei Drittel vorgeschrieben.', par: '§ 27 ErbbauRG' },
    erbbauzins_bestehen_bleibt: { text: 'Ob der Erbbauzins auch nach einer Zwangsversteigerung weiter zu zahlen ist, steht im Erbbaurechtsvertrag, bei neueren Verträgen meist ja. Bleibt er bestehen, zieht die Bank ihn beim Beleihungswert vom Wert ab, sonst zählt er gegen die 60-%-Grenze. Ohne Angabe zeigt DealPilot beide Werte.', par: '§ 21 BelWertV, § 9 ErbbauRG' },
    erb_wert_ist_erb: { text: 'Haken setzen, wenn dein Marktwert schon für das Erbbaurecht gilt, etwa aus einem Gutachten über das Erbbaurecht. Dann kürzt DealPilot ihn nicht noch einmal um den Abschlag gegenüber Volleigentum.' },

    /* ═══ Objekt · Lage und Einschätzung (Investor Deal Score) ═══ */
    makrolage: { text: 'Deine Einschätzung der Stadt oder Region: Wirtschaft, Arbeitsplätze, Infrastruktur und Nachfrage. Sie geht in den Investor Deal Score ein. Den Verkehrswert bestimmt die Lage über Bodenrichtwert und Miete, nicht über dieses Feld.' },
    mikrolage: { text: 'Deine Einschätzung des direkten Umfelds: Straße, Nachbarschaft, Lärm, Einkauf, Schulen und Anbindung. Sie geht in den Investor Deal Score ein. Die Pilot-Lagebewertung darüber gibt dir einen Vorschlag.' },
    ds2_bevoelkerung: { text: 'Wie sich die Einwohnerzahl der Gemeinde in den letzten Jahren entwickelt hat und voraussichtlich entwickelt. Wachsende Orte tragen Miete und Vermietbarkeit. Geht in den Investor Deal Score ein.' },
    ds2_nachfrage: { text: 'Wie schnell vergleichbare Objekte verkauft werden, gemessen als typische Vermarktungsdauer der Angebote in Tagen. Kurze Dauer heißt hohe Nachfrage. Geht in den Investor Deal Score ein.' },
    ds2_entwicklung: { text: 'Welche Möglichkeiten das Objekt über den heutigen Stand hinaus bietet, etwa Dachausbau, Anbau, Aufteilung in Wohnungen oder Umnutzung. Geht in den Investor Deal Score ein.' },

    /* ═══ Objekt · Sach- und Ertragswert (Stufe 3) ═══ */
    grundriss: { text: 'Nur beim Mehrfamilienhaus: wie viele Wohnungen an einem Treppenhaus liegen. Die Normalherstellungskosten 2010 korrigieren damit die Baukosten, ein Einspänner kostet je m² mehr als ein Vierspänner. Ohne Angabe gilt der Faktor 1,0.', par: 'Anlage 4 ImmoWertV' },
    sonstige_jahr: { text: 'Weitere Erträge des Grundstücks in Euro pro Jahr, etwa aus Werbefläche, Antennenanlage oder Pacht. Sie gehen in den Rohertrag des Ertragswerts ein. Die Wohnungsmiete steht im Reiter Miete und gehört nicht hierher.' },
    nhk_haus: { text: 'Bauform des Hauses: freistehend, Doppelhaus oder Reihenendhaus, Reihenmittelhaus. Die Normalherstellungskosten 2010 haben dafür eigene Baukosten je m² Bruttogrundfläche.', par: 'Anlage 4 ImmoWertV' },
    nhk_dach: { text: 'Ob das Dachgeschoss voll ausgebaut, nicht ausgebaut oder ein Flachdach ist. Danach wählt der Sachwert den Gebäudetyp in den Normalherstellungskosten 2010.', par: 'Anlage 4 ImmoWertV' },
    garagen_bgf_qm: { text: 'Bruttogrundfläche aller Garagen und Carports zusammen, außen gemessen in m², also Länge mal Breite. Der Sachwert rechnet Garagen mit eigenen Baukosten je m².' },
    garagen_stufe: { text: 'Standardstufe der Garage: Fertiggarage, Massivbauweise oder massiv mit besonderer Ausführung. Danach richten sich die Baukosten der Garage im Sachwert.', par: 'Anlage 4 ImmoWertV' },
    garagen_baujahr: { text: 'Baujahr der Garage, wenn sie später als das Haus gebaut wurde. Leer heißt: wie das Haus. Aus dem Alter ergibt sich die Alterswertminderung der Garage im Sachwert.' },
    aussenanlagen_pct: { text: 'Wert der Außenanlagen in Prozent des Sachwerts der Gebäude, für übliche Anlagen oft einige Prozent. Gemeint sind Wege, Einfriedung, Hausanschlüsse und Gartengestaltung. Entweder Prozent oder Betrag daneben.', par: '§ 37 ImmoWertV' },
    aussenanlagen: { text: 'Wert der Außenanlagen als Betrag in Euro, wenn du ihn kennst, etwa aus einem Gutachten. Er ersetzt den Prozentansatz daneben. Gemeint sind Wege, Einfriedung, Hausanschlüsse und Gartengestaltung.', par: '§ 37 ImmoWertV' },
    btl_an: { text: 'Haken setzen, wenn das Gebäude besondere Bauteile hat, die die Normalherstellungskosten nicht erfassen, etwa Gauben, Balkone oder Vordächer. Dann erscheinen die Felder für ihren Wert darunter.', par: '§ 36 ImmoWertV' },
    bes_bauteile: { text: 'Gesamtwert der besonderen Bauteile in Euro, wenn du ihn als eine Zahl hast, etwa aus einem Gutachten. Er kommt im Sachwert zu den Baukosten hinzu.', par: '§ 36 ImmoWertV' },
    btl_gauben: { text: 'Zeitwert der Dachgauben in Euro. Gauben sind in den Normalherstellungskosten nicht enthalten und kommen im Sachwert als besonderes Bauteil hinzu.', par: '§ 36 ImmoWertV' },
    btl_balkone: { text: 'Zeitwert der Balkone in Euro. Sie sind in den Normalherstellungskosten nicht enthalten und kommen im Sachwert als besonderes Bauteil hinzu.', par: '§ 36 ImmoWertV' },
    btl_vordach: { text: 'Zeitwert von Vordächern und Eingangsvorbauten in Euro. Sie kommen im Sachwert als besonderes Bauteil zu den Baukosten hinzu.', par: '§ 36 ImmoWertV' },
    btl_terrassen: { text: 'Zeitwert befestigter Terrassen in Euro. Sie kommen im Sachwert als besonderes Bauteil zu den Baukosten hinzu.', par: '§ 36 ImmoWertV' },
    btl_sonstige: { text: 'Zeitwert weiterer besonderer Bauteile in Euro, etwa Kelleraußentreppe, Wintergarten oder Kamin. Sie kommen im Sachwert zu den Baukosten hinzu.', par: '§ 36 ImmoWertV' },
    brw_manuell: { text: 'Eigener Bodenrichtwert in Euro je m², wenn der Abruf keinen oder einen unpassenden Wert liefert. Er ersetzt den amtlichen Abruf und steht im Bericht als eigene Angabe.' },
    brw_anpassung_pct: { text: 'Zu- oder Abschlag auf den Bodenwert in Prozent, wenn das Grundstück vom typischen Grundstück der Zone abweicht, etwa minus 10 für Lärm. Er braucht immer eine Begründung im Feld darunter.', par: '§ 40 ImmoWertV' },
    brw_anpassung_grund: { text: 'Warum der Bodenwert angepasst wird, in einem Satz, etwa Lärm von der Bahnlinie oder ungünstiger Zuschnitt. Pflicht, sobald eine Anpassung eingetragen ist. Die Begründung steht so im Bericht.' },

    /* ═══ Reiter Bewirtschaftungskosten ═══ */
    grundsteuer: { text: 'Grundsteuer laut Grundsteuerbescheid der Gemeinde, in Euro pro Jahr. Bei einer Eigentumswohnung steckt sie oft nicht im Hausgeld, weil jede Wohnung einen eigenen Bescheid bekommt. Sie ist auf den Mieter umlegbar.', par: '§ 2 BetrKV' },
    weg_r: { tip: 'tab6.weg_ruecklage' },
    mietausfall: { tip: 'tab6.kalkulat_mietausfall' },
    kp1: { text: 'Weitere nicht umlagefähige Kosten in Euro pro Jahr, die in keine Zeile darüber passen, etwa Kontoführung oder Beitrag zum Eigentümerverein. Die Bezeichnung daneben steht in den PDFs.' },
    kp1l: { text: 'Kurzer Name für die Kostenposition daneben, etwa Kontoführung. Er erscheint in der Kostenaufstellung und in den PDFs.' },
    kp2: { text: 'Zweite freie Kostenposition in Euro pro Jahr, nicht umlagefähig. Die Bezeichnung daneben steht in den PDFs.' },
    kp2l: { text: 'Kurzer Name für die zweite Kostenposition. Er erscheint in der Kostenaufstellung und in den PDFs.' },
    kp3: { text: 'Dritte freie Kostenposition in Euro pro Jahr, nicht umlagefähig. Die Bezeichnung daneben steht in den PDFs.' },
    kp3l: { text: 'Kurzer Name für die dritte Kostenposition. Er erscheint in der Kostenaufstellung und in den PDFs.' },
    kp4: { text: 'Vierte freie Kostenposition in Euro pro Jahr, nicht umlagefähig. Die Bezeichnung daneben steht in den PDFs.' },
    kp4l: { text: 'Kurzer Name für die vierte Kostenposition. Er erscheint in der Kostenaufstellung und in den PDFs.' },

    /* ═══ Reiter Kaufpreis und Investition ═══ */
    makler_e: { text: 'Maklerprovision als Betrag in Euro inklusive Umsatzsteuer. Prozent und Betrag rechnen sich gegenseitig aus. Die Provision zählt zu den Anschaffungsnebenkosten.' },
    notar_e: { text: 'Notarkosten als Betrag in Euro, etwa aus der Kostenrechnung des Notars. Prozent und Betrag rechnen sich gegenseitig aus.' },
    gba_e: { text: 'Gebühren des Grundbuchamts als Betrag in Euro, etwa aus dem Kostenbescheid. Prozent und Betrag rechnen sich gegenseitig aus.' },
    gest_e: { text: 'Grunderwerbsteuer als Betrag in Euro, so wie sie im Steuerbescheid des Finanzamts steht. Prozent und Betrag rechnen sich gegenseitig aus.' },
    ji_e: { text: 'Sonstige Kaufnebenkosten als Betrag in Euro, etwa Bausachverständiger oder Gutachten. Prozent und Betrag rechnen sich gegenseitig aus.' },
    sanbedarf_toggle: { text: 'Öffnet die Kacheln zum Sanierungsbedarf. Dort klickst du an, welche Bereiche zu sanieren sind, und übernimmst die Summe in die Sanierungskosten.' },
    fesh_f: { text: 'Fenster als Sanierungsbereich anklicken. Der geschätzte Betrag daneben fließt in die Summe Sanierung.' },
    fesh_f_cost: { text: 'Geschätzte Kosten für neue Fenster in Euro, am besten aus einem Angebot. Der Betrag zählt nur, wenn die Kachel angeklickt ist.' },
    fesh_e: { text: 'Elektrik als Sanierungsbereich anklicken. Der geschätzte Betrag daneben fließt in die Summe Sanierung.' },
    fesh_e_cost: { text: 'Geschätzte Kosten für die Elektrik in Euro, etwa neue Leitungen und Verteilung. Der Betrag zählt nur, wenn die Kachel angeklickt ist.' },
    fesh_s: { text: 'Sanitär als Sanierungsbereich anklicken. Der geschätzte Betrag daneben fließt in die Summe Sanierung.' },
    fesh_s_cost: { text: 'Geschätzte Kosten für Sanitärleitungen und Installation in Euro. Der Betrag zählt nur, wenn die Kachel angeklickt ist.' },
    fesh_h: { text: 'Heizung als Sanierungsbereich anklicken. Der geschätzte Betrag daneben fließt in die Summe Sanierung.' },
    fesh_h_cost: { text: 'Geschätzte Kosten für die Heizung in Euro, am besten aus einem Angebot. Der Betrag zählt nur, wenn die Kachel angeklickt ist.' },
    fesh_d: { text: 'Dach und Fassade als Sanierungsbereich anklicken. Der geschätzte Betrag daneben fließt in die Summe Sanierung.' },
    fesh_d_cost: { text: 'Geschätzte Kosten für Dach und Fassade in Euro, etwa Eindeckung oder Dämmung. Der Betrag zählt nur, wenn die Kachel angeklickt ist.' },
    fesh_b: { text: 'Bäder als Sanierungsbereich anklicken. Der geschätzte Betrag daneben fließt in die Summe Sanierung.' },
    fesh_b_cost: { text: 'Geschätzte Kosten für die Bäder in Euro. Der Betrag zählt nur, wenn die Kachel angeklickt ist.' },
    fesh_k: { text: 'Küche als Bereich anklicken. Eine Küche ist steuerlich ein eigenes Wirtschaftsgut und zählt nicht zur 15-%-Grenze des Gebäudes.' },
    fesh_k_cost: { text: 'Geschätzte Kosten für die Küche in Euro. Der Betrag zählt nur, wenn die Kachel angeklickt ist.' },
    fesh_o: { text: 'Sonstige Sanierungsbereiche anklicken, etwa Böden, Türen oder Treppenhaus. Der geschätzte Betrag daneben fließt in die Summe Sanierung.' },
    fesh_o_cost: { text: 'Geschätzte Kosten für sonstige Arbeiten in Euro. Der Betrag zählt nur, wenn die Kachel angeklickt ist.' },
    san_ust: { text: 'Ob dein Betrag mit oder ohne Umsatzsteuer angegeben ist. Die 15-%-Grenze misst die Aufwendungen ohne Umsatzsteuer, DealPilot rechnet einen Bruttobetrag deshalb vorher heraus.', par: '§ 6 Abs. 1 Nr. 1a EStG' },
    san_tax_active: { text: 'Haken setzen, wenn die Sanierungskosten in die Werbungskosten der Steuerrechnung gehen sollen. Wie sie verteilt werden, wählst du daneben. Das ist eine Modellrechnung, keine Steuerberatung.' },
    san_tax_years: { tip: 'tab2.san_taxoption' },
    inv_detail_toggle: { text: 'Öffnet die Aufschlüsselung des Inventars nach Küche, Möbeln, Geräten und mehr. Die Einzelbeträge füllen dann die Inventarkosten.' },
    moebl: { tip: 'tab2.kueche_im_kp' },
    inv_tax_active: { text: 'Haken setzen, wenn das Inventar in der Steuerrechnung abgeschrieben werden soll, getrennt vom Gebäude über seine Nutzungsdauer. Das ist eine Modellrechnung, keine Steuerberatung.' },
    inv_tax_years: { tip: 'tab2.moebl_taxoption' },
    inv_kueche: { text: 'Preis der mitgekauften Einbauküche in Euro, am besten so, wie er im Kaufvertrag gesondert steht. Er sollte ihrem Zeitwert entsprechen.' },
    inv_moebel: { text: 'Preis mitgekaufter Möbel in Euro, so wie er im Kaufvertrag gesondert steht. Er sollte dem Zeitwert entsprechen.' },
    inv_geraete: { text: 'Preis mitgekaufter Geräte in Euro, etwa Waschmaschine oder Trockner, so wie er im Kaufvertrag gesondert steht.' },
    inv_pv: { text: 'Preis einer mitgekauften Photovoltaikanlage in Euro, wenn er im Kaufvertrag gesondert steht. Steuerlich wird sie oft anders behandelt als das Gebäude, frag dazu deinen Steuerberater.' },
    inv_stellplatz: { text: 'Gesondert ausgewiesener Preis für einen Stellplatz in Euro, wenn er im Kaufvertrag getrennt vom Gebäude steht.' },
    inv_sonst: { text: 'Weitere mitgekaufte bewegliche Gegenstände in Euro, die in keine Zeile darüber passen, etwa Markisen oder Gartenhaus.' },

    /* ═══ Reiter Miete ═══ */
    ze_stp_monat: { text: 'Miete für Stellplatz oder Garage in Euro pro Monat, wenn sie neben der Wohnungsmiete gezahlt wird. In der Anlage V steht sie bei Garagen und Werbeflächen.' },
    ze_kueche_monat: { text: 'Gesondert vereinbarter Zuschlag für Küche oder Möblierung in Euro pro Monat. Steuerlich gehört er zu den Mieteinnahmen der Wohnung.' },
    ze_werb_monat: { text: 'Einnahmen aus vermieteter Werbefläche am Gebäude in Euro pro Monat, laut Vertrag mit dem Werbepartner.' },
    ze_funk_monat: { text: 'Einnahmen aus Antenne oder Mobilfunkanlage auf dem Dach in Euro pro Monat, laut Vertrag mit dem Betreiber.' },
    ze_sonst_monat: { text: 'Weitere regelmäßige Einnahmen in Euro pro Monat, die in keine Zeile darüber passen, etwa die Miete für einen Kellerraum.' },
    mv_naechste_anpassung: { text: 'Ab wann die nächste Stufe der Staffelmiete gilt, laut Mietvertrag. Ab diesem Datum rechnet DealPilot mit der erhöhten Miete.', par: '§ 557a BGB' },
    mv_erhoehung_wert: { text: 'Um wie viel die Miete je Staffel steigt, so wie es im Mietvertrag steht. Ob das ein Betrag in Euro oder ein Prozentsatz ist, wählst du daneben.', par: '§ 557a BGB' },
    mv_erhoehung_art: { text: 'Ob die Staffel im Mietvertrag als Betrag in Euro je Monat oder als Prozent angegeben ist. Bei einer Staffelmiete muss der Betrag oder die neue Miete im Vertrag stehen.', par: '§ 557a BGB' },
    mv_rhythmus_jahre: { text: 'Abstand zwischen zwei Staffeln in Jahren, laut Mietvertrag. Zwischen zwei Erhöhungen muss mindestens ein Jahr liegen.', par: '§ 557a BGB' },
    mv_stufen_offen: { text: 'Wie viele Staffeln laut Mietvertrag noch ausstehen. Leer heißt: DealPilot rechnet die Staffeln ohne Ende weiter. Danach gelten wieder die normalen Regeln der Mieterhöhung.' },
    mv_index_aktuell_monat: { text: 'Monat, zu dem der aktuelle Verbraucherpreisindex gilt, im Format MM/JJJJ. Er zeigt, auf welchen Stand sich die mögliche Erhöhung der Indexmiete bezieht.', par: '§ 557b BGB' },
    me_inc_ze: { text: 'Haken setzen, wenn auch die zusätzlichen Einnahmen wie Stellplatz oder Zuschläge mit der Miete steigen sollen. Ohne Haken bleiben sie in der Prognose gleich.' },
    mietstg: { tip: 'tab3.mietsteigerung' },
    me_anz: { text: 'Wie viele Mieterhöhungen du im Betrachtungszeitraum planst. DealPilot verteilt die angestrebte Entwicklung auf diese Schritte.' },
    me_int: { text: 'Abstand zwischen zwei geplanten Mieterhöhungen in Jahren. Bis zur Vergleichsmiete darf die Miete höchstens alle 15 Monate steigen und in drei Jahren um höchstens 20 Prozent, in manchen Gemeinden 15 Prozent.', par: '§ 558 BGB' },
    wertstg: { tip: 'tab3.wertsteigerung' },
    kostenstg: { tip: 'tab3.kostensteigerung' },
    leerstand: { tip: 'tab3.leerstand' },
    btj: { tip: 'tab3.btj' },
    exit_bmy: { tip: 'tab3.exit_bmy' },
    zb_aktiv: { text: 'Haken setzen, wenn du für dieses Objekt Soll-Miete, Zielmiete und Mietspiegel festhalten willst. Score und Verkehrswert rechnen weiter mit dem Bestand.' },
    ms_url: { text: 'Link zum Mietspiegel der Gemeinde, wenn du ihn später wiederfinden willst. Er dient dir als Beleg für die Spanne darüber.' },
    zb_ziel_wann: { text: 'Wann das Zielbild erreicht sein soll, in Worten oder als Jahr, etwa nach der Sanierung. Es dient deiner Planung und steht in den PDFs.' },

    /* ═══ Reiter Steuer-Details ═══ */
    st_splitting: { text: 'Einzelveranlagung mit Grundtabelle oder Zusammenveranlagung von Ehegatten mit Splitting. Danach rechnet DealPilot den Grenzsteuersatz aus dem zu versteuernden Einkommen. Keine Steuerberatung.', par: '§ 32a EStG' },
    st_kist: { text: 'Ob du Kirchensteuer zahlst und mit welchem Satz: 8 Prozent in Bayern und Baden-Württemberg, sonst 9 Prozent der Einkommensteuer. Sie erhöht den Grenzsteuersatz.' },
    grenz_auto: { text: 'Haken gesetzt: DealPilot rechnet den Grenzsteuersatz aus zu versteuerndem Einkommen, Veranlagung und Kirchensteuer. Ohne Haken trägst du ihn selbst ein.', par: '§ 32a EStG' },
    halter: { text: 'Wer das Objekt hält: du privat oder ein Mandant wie eine GmbH oder vermögensverwaltende Gesellschaft. Danach richtet sich, welche Steuerrechnung DealPilot anwendet.' },
    grundsteuerwert: { text: 'Grundsteuerwert laut Grundsteuerwertbescheid des Finanzamts. Bei einer Gesellschaft ohne erweiterte Kürzung kürzt die Gewerbesteuer um einen Anteil davon. Leer heißt keine Kürzung.', par: '§ 9 Nr. 1 GewStG' },
    mand_ueberf_cb: { text: 'Haken setzen, wenn das Objekt aus deinem Privatvermögen in die Gesellschaft überführt wurde. Dann erscheinen Verkehrswert, Preis und Stichtag der Überführung.' },
    verkehrswert_ueberf: { text: 'Verkehrswert des Objekts zum Stichtag der Überführung, am besten aus einem Gutachten. Er ist der Maßstab, an dem der Überführungspreis gemessen wird.' },
    ueberf_preis: { text: 'Preis, zu dem die Gesellschaft das Objekt übernommen hat, laut Vertrag. Daneben zeigt DealPilot, wie er zum Verkehrswert steht.' },
    halter_seit: { text: 'Tag, ab dem die Gesellschaft das Objekt hält, laut Überführungsvertrag. Ab hier rechnet DealPilot Miete und Kosten bei der Gesellschaft.' },
    gesellschafterdarlehen: { text: 'Darlehen, das du als Gesellschafter der Gesellschaft für dieses Objekt gegeben hast, in Euro. Die Zinsen darauf sind bei der Gesellschaft Aufwand und bei dir Einnahmen.' },
    ueberf_restschuld: { text: 'Restschuld eines Bankdarlehens, das die Gesellschaft bei der Überführung übernommen hat, in Euro zum Stichtag.' },
    ueberf_rest_zins: { text: 'Zinssatz des übernommenen Darlehens in Prozent pro Jahr, laut Darlehensvertrag.' },
    ueberf_ende: { text: 'Tag, an dem das Objekt dein Privatvermögen verlassen hat. Bis dahin rechnet DealPilot es privat, danach bei der Gesellschaft.' },
    eig_struktur: { text: 'Wem das Objekt gehört: dir allein, Ehegatten gemeinsam oder mit Dritten in Bruchteils- oder Erbengemeinschaft. Danach teilt DealPilot Einkünfte und Abschreibung auf die Anteile auf.' },
    eig_erwerb: { text: 'Wie du das Objekt erworben hast: Kauf, Schenkung, Erbschaft oder Überführung. Bei Schenkung und Erbschaft führst du die Abschreibung des Vorgängers fort.', par: '§ 11d EStDV' },
    eig_anteil_ich: { text: 'Dein Anteil am Objekt in Prozent, laut Grundbuch. Nach ihm rechnet DealPilot deinen Teil an Einkünften und Abschreibung.' },
    eig_anteil_ehegatte: { text: 'Anteil deines Ehegatten in Prozent, laut Grundbuch. Bei Zusammenveranlagung zählen beide Anteile in derselben Steuerrechnung.' },
    eig_anteil_dritte: { text: 'Anteil weiterer Eigentümer in Prozent, laut Grundbuch. Dieser Teil der Einkünfte gehört nicht in deine Steuerrechnung.' },
    eig_erwerb_datum: { text: 'Tag, an dem du deinen Anteil erworben hast, wenn er vom Kaufdatum abweicht, etwa nach einer Erbschaft. Ab dann rechnet DealPilot deinen Anteil.' },
    kpa_kosten: { text: 'Kosten für ein Gutachten zur Aufteilung des Kaufpreises auf Boden und Gebäude oder zur Restnutzungsdauer, in Euro. Wie sie steuerlich zählen, wählst du darunter. Keine Steuerberatung.' },
    kpa_kosten_art: { text: 'Vor dem Kauf beauftragt und im Kaufvertrag verwendet, zählen die Kosten zu den Anschaffungsnebenkosten. Nach dem Kauf nur für die Abschreibung beauftragt, sind sie meist sofort als Werbungskosten abziehbar. Frag im Zweifel deinen Steuerberater.' },
    afa_sonder7b_aktiv: { text: 'Haken setzen, wenn du die Sonderabschreibung für neuen Mietwohnraum nutzen willst. Sie gilt nur, wenn alle Bedingungen darunter erfüllt sind. Keine Steuerberatung.', par: '§ 7b EStG' },
    afa_sonder7b_eh40: { text: 'Bestätigt, dass das Gebäude den Effizienzhaus-40-Standard mit Nachhaltigkeitssiegel erfüllt. Das ist eine der Bedingungen der Sonderabschreibung.', par: '§ 7b EStG' },
    afa_sonder7b_baukosten: { text: 'Bestätigt, dass die Baukosten je m² Wohnfläche unter der gesetzlichen Obergrenze liegen. Das ist eine der Bedingungen der Sonderabschreibung.', par: '§ 7b EStG' },
    afa_sonder7b_vermietung: { text: 'Bestätigt, dass die Wohnung im Jahr der Anschaffung und in den neun Folgejahren entgeltlich zu Wohnzwecken vermietet wird. Sonst wird die Sonderabschreibung rückgängig gemacht.', par: '§ 7b EStG' },
    afa_sonder7b_neubau: { text: 'Bestätigt, dass Bauantrag oder Bauanzeige im begünstigten Zeitraum liegen und die Wohnung neu ist. Das ist eine der Bedingungen der Sonderabschreibung.', par: '§ 7b EStG' },
    afa_sonder7b_bk_abw: { text: 'Haken setzen, wenn die Bemessungsgrundlage der Sonderabschreibung von deinen Anschaffungskosten abweicht, etwa weil sie gedeckelt ist. Dann trägst du den Betrag selbst ein.', par: '§ 7b EStG' },
    av7h_art: { text: 'Ob das Objekt in einem Sanierungsgebiet oder städtebaulichen Entwicklungsbereich liegt oder ein Baudenkmal ist. Dann sind begünstigte Herstellungskosten erhöht absetzbar, nur mit Bescheinigung der Gemeinde oder Denkmalbehörde.', par: '§§ 7h, 7i EStG' },
    av7h_basis: { text: 'Begünstigte Herstellungskosten in Euro, so wie sie in der Bescheinigung der Gemeinde oder Denkmalbehörde stehen. Nur dieser Betrag ist erhöht absetzbar.', par: '§§ 7h, 7i EStG' },
    av7h_jahr: { text: 'Jahr, in dem die begünstigte Maßnahme abgeschlossen wurde. Ab diesem Jahr beginnt die erhöhte Absetzung.', par: '§§ 7h, 7i EStG' },
    'fa-pdf-anlagev': { text: 'Haken setzen, wenn das PDF für das Finanzamt die Werte nach den Zeilen der Anlage V aufbereiten soll. Prüf die Zahlen vor der Abgabe, DealPilot ersetzt keine Steuerberatung.' },

    /* ═══ Reiter Finanzierung ═══ */
    d1_type: { text: 'Annuitätendarlehen mit gleichbleibender Rate aus Zins und Tilgung oder Tilgungsaussetzung, bei der ein Bausparvertrag das Darlehen am Ende tilgt. Danach rechnet DealPilot Rate und Restschuld.' },
    d1_auszahl: { text: 'Tag, an dem die Bank das Darlehen auszahlt, laut Darlehensvertrag. Ab dann laufen Zinsen und Tilgung.' },
    d1_verwendung: { text: 'Wofür das Darlehen verwendet wird: Kauf, Sanierung, Umschuldung oder privat. Zinsen sind nur Werbungskosten, soweit das Geld dem vermieteten Objekt dient, bei privater Verwendung nicht.' },
    d1: { text: 'Darlehenssumme laut Darlehensvertrag in Euro, bevor getilgt wird. Aus ihr, Zins und Tilgung rechnet DealPilot Rate, Restschuld und DSCR.' },
    d1_bindj: { tip: 'tab5.zinsbindung' },
    d1_anschl_enable: { text: 'Haken setzen, wenn du für die Zeit nach der Zinsbindung eigene Annahmen für Zins, Tilgung und Bindung treffen willst. Ohne Haken rechnet DealPilot mit den Vorgaben.' },
    bank_inst: { text: 'Name der Bank oder Sparkasse, die das Darlehen gibt. Er steht in den PDFs und hilft bei der Zuordnung der Kontoauszüge.' },
    d1_vertrag: { text: 'Nummer des Darlehensvertrags laut Bank. Sie steht in den PDFs und dient der Zuordnung.' },
    d1_vertragsdatum: { text: 'Datum, an dem der Darlehensvertrag geschlossen wurde. Es dient der Dokumentation und der Frist für ein Sonderkündigungsrecht.' },
    d1_bank_rs: { text: 'Restschuld laut Kontoauszug oder Jahresübersicht deiner Bank, in Euro. Ab dem Monat daneben rechnet DealPilot mit diesem Stand weiter statt mit der eigenen Tilgungsrechnung.' },
    d1_bank_am: { text: 'Monat, zu dem der Bankstand gilt, etwa 11.2026. Ab hier rechnet DealPilot mit Restschuld und Rate laut Bank weiter.' },
    d1_bank_rate: { text: 'Monatliche Rate laut Bank in Euro, aus Zins und Tilgung. Sie ersetzt ab dem Monat des Bankstands die gerechnete Rate.' },
    d1_bind_bis: { text: 'Ende der Zinsbindung laut Darlehensvertrag oder Bankübersicht, etwa 12.2027. Danach rechnet DealPilot mit der Anschlussfinanzierung.' },
    d2_bank_rs: { text: 'Restschuld des zweiten Darlehens laut Kontoauszug oder Jahresübersicht der Bank, in Euro. Ab dem Monat daneben rechnet DealPilot mit diesem Stand weiter.' },
    d2_bank_am: { text: 'Monat, zu dem der Bankstand des zweiten Darlehens gilt, etwa 11.2026. Ab hier rechnet DealPilot mit Restschuld und Rate laut Bank weiter.' },
    d2_bank_rate: { text: 'Monatliche Rate des zweiten Darlehens laut Bank in Euro. Sie ersetzt ab dem Monat des Bankstands die gerechnete Rate.' },
    d2_bind_bis: { text: 'Ende der Zinsbindung des zweiten Darlehens laut Vertrag oder Bankübersicht, etwa 12.2027. Danach rechnet DealPilot mit der Anschlussfinanzierung.' },
    bspar_inst: { text: 'Name der Bausparkasse des Bausparvertrags, der das Darlehen tilgen soll.' },
    bspar_vertrag: { text: 'Nummer des Bausparvertrags laut Bausparkasse. Sie dient der Zuordnung in den PDFs.' },
    bspar_vertragsdatum: { text: 'Datum, an dem der Bausparvertrag abgeschlossen wurde. Ab hier läuft die Sparphase bis zur Zuteilung.' },
    bspar_sum: { text: 'Bausparsumme laut Vertrag in Euro, also Guthaben plus späteres Bauspardarlehen. Sie sollte die Darlehenssumme der Tilgungsaussetzung abdecken.' },
    bspar_rate: { text: 'Monatliche Sparrate in den Bausparvertrag in Euro. Sie gehört zum Kapitaldienst und geht deshalb in Cashflow und DSCR ein.' },
    bspar_zins: { text: 'Zinssatz auf das Bausparguthaben in Prozent pro Jahr, laut Tarif des Bausparvertrags.' },
    d2_enable: { text: 'Haken setzen, wenn ein zweites Darlehen dazukommt, etwa ein Förderdarlehen oder ein Darlehen für die Sanierung.' },
    d2_type: { text: 'Art des zweiten Darlehens, Annuitätendarlehen oder Tilgungsaussetzung mit Bausparvertrag. Danach rechnet DealPilot Rate und Restschuld.' },
    d2_auszahl: { text: 'Tag, an dem das zweite Darlehen ausgezahlt wird, laut Darlehensvertrag. Ab dann laufen Zinsen und Tilgung.' },
    d2_verwendung: { text: 'Wofür das zweite Darlehen verwendet wird. Zinsen sind nur Werbungskosten, soweit das Geld dem vermieteten Objekt dient.' },
    d2: { text: 'Summe des zweiten Darlehens laut Vertrag in Euro. Sie kommt zur Summe des ersten Darlehens hinzu.' },
    d2z: { tip: 'tab5.zinssatz' },
    d2_bindj: { tip: 'tab5.zinsbindung' },
    d2_anschl_enable: { text: 'Haken setzen, wenn du für das zweite Darlehen nach der Zinsbindung eigene Annahmen treffen willst.' },
    d2_inst: { text: 'Name der Bank oder Förderbank, die das zweite Darlehen gibt.' },
    d2_vertrag: { text: 'Nummer des zweiten Darlehensvertrags laut Bank. Sie dient der Zuordnung in den PDFs.' },
    d2_vertragsdatum: { text: 'Datum, an dem der zweite Darlehensvertrag geschlossen wurde.' }
  };
  window.DpFeldErklaerungen = { stand: 'v6730', texte: T };
})();
