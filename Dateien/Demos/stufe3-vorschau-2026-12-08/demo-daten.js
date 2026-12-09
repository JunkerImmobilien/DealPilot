window.DEMO = {
 "efh_nrw": {
  "verfuegbar": true,
  "kennzahlen": [
   {
    "id": "brw",
    "name": "Bodenrichtwert",
    "stufe": "A",
    "stufe_name": "amtlich",
    "text": "Amtlicher Bodenrichtwert der Zone wird abgerufen.",
    "weg": null
   },
   {
    "id": "lzs",
    "name": "Liegenschaftszins",
    "stufe": "A",
    "stufe_name": "amtlich",
    "text": "Amtlicher Liegenschaftszins des zuständigen Gutachterausschusses.",
    "weg": null
   },
   {
    "id": "swf",
    "name": "Sachwertfaktor",
    "stufe": "A",
    "stufe_name": "amtlich",
    "text": "Amtlicher Sachwertfaktor des zuständigen Gutachterausschusses.",
    "weg": null
   },
   {
    "id": "uk",
    "name": "Grundstücksgröße",
    "stufe": "A",
    "stufe_name": "amtlich",
    "text": "Der Bodenwert wird mit dem amtlichen Umrechnungskoeffizienten an die Grundstücksgröße angepasst.",
    "weg": null
   },
   {
    "id": "wgfz",
    "name": "Geschossflächenzahl",
    "stufe": null,
    "stufe_name": null,
    "text": "Der Ausschuss rechnet den Bodenrichtwert nicht über die Geschossflächenzahl um.",
    "weg": null
   },
   {
    "id": "vergleich",
    "name": "Immobilienrichtwert",
    "stufe": "A",
    "stufe_name": "amtlich",
    "text": "Amtlicher Immobilienrichtwert mit Umrechnung auf dieses Objekt.",
    "weg": null
   },
   {
    "id": "miete",
    "name": "Vergleichsmiete",
    "stufe": null,
    "stufe_name": null,
    "text": "Für dieses Objekt ist der Ertragswert nicht maßgeblich.",
    "weg": null
   }
  ],
  "verfahren": [
   {
    "id": "sachwert",
    "stufe": "A",
    "massgeblich": true,
    "text": "Amtlicher Sachwertfaktor des zuständigen Gutachterausschusses.",
    "name": "Sachwert",
    "fuehrend": true,
    "stuetzend": false,
    "gezeigt": true
   },
   {
    "id": "vergleichswert",
    "stufe": "A",
    "massgeblich": true,
    "erwartet": false,
    "text": "Amtlicher Immobilienrichtwert mit Umrechnung auf dieses Objekt.",
    "name": "Vergleichswert",
    "fuehrend": false,
    "stuetzend": true,
    "gezeigt": true
   },
   {
    "id": "ertragswert",
    "stufe": "A",
    "massgeblich": false,
    "text": "Amtlicher Liegenschaftszins des zuständigen Gutachterausschusses.",
    "name": "Ertragswert",
    "fuehrend": false,
    "stuetzend": false,
    "gezeigt": false
   }
  ],
  "fuehrend": "sachwert",
  "stufe_fuehrend": "A",
  "gesamt": "Sachwert A · Vergleichswert A",
  "stufen": {
   "A": {
    "kurz": "A",
    "name": "amtlich",
    "text": "Amtlicher Wert des zuständigen Gutachterausschusses für diesen Ort."
   },
   "B": {
    "kurz": "B",
    "name": "amtlich, übergeordnet",
    "text": "Amtlicher Wert, aber übergeordnet (Kreis oder Land) oder mit großer Streuung. Er gilt, ist aber nicht objektgenau."
   },
   "C": {
    "kurz": "C",
    "name": "indikativ",
    "text": "Indikativer Wert, etwa aus einer anderen Gemeinde desselben Ausschusses oder mit dünner Datenbasis."
   },
   "N": {
    "kurz": "N",
    "name": "DealPilot-Formel",
    "text": "Abgeleitet aus der DealPilot-Formel über die amtlichen Werte vergleichbarer Orte. Nie amtlich, aber gemessen genauer als der gesetzliche Auffangwert."
   },
   "M": {
    "kurz": "M",
    "name": "aus Angebotspreisen",
    "text": "Indikativ aus aktuellen Angebotspreisen der Umgebung abgeleitet, abzüglich eines Marktabschlags."
   },
   "D": {
    "kurz": "D",
    "name": "Auffangwert",
    "text": "Gesetzlicher Auffangwert nach § 256 BewG. Er rechnet, sagt aber wenig über den Ort."
   },
   "E": {
    "kurz": "E",
    "name": "eigene Angabe",
    "text": "Mit deiner eigenen Angabe gerechnet."
   },
   "S": {
    "kurz": "S",
    "name": "gesperrt",
    "text": "Der Wert existiert, ist aber nicht frei verfügbar. Der Weg dorthin steht dabei."
   },
   "F": {
    "kurz": "?",
    "name": "fehlt",
    "text": "Für diesen Ort liegt kein Wert vor oder es fehlt noch eine Angabe."
   }
  },
  "hinweis": "Vorschau aus deinen bisherigen Angaben. Der Bericht kann abweichen, wenn sich Angaben ändern oder Marktdaten fehlen."
 },
 "mfh_by": {
  "verfuegbar": true,
  "kennzahlen": [
   {
    "id": "brw",
    "name": "Bodenrichtwert",
    "stufe": "S",
    "stufe_name": "gesperrt",
    "text": "Der Bodenrichtwert liegt vor, das Land gibt ihn an dieser Stelle aber nur gegen Gebühr ab.",
    "weg": "Bodenrichtwert beim Gutachterausschuss abfragen und im Feld Bodenrichtwert eintragen, dann rechnen Ertrags- und Sachwert damit."
   },
   {
    "id": "lzs",
    "name": "Liegenschaftszins",
    "stufe": "A",
    "stufe_name": "amtlich",
    "text": "Amtlicher Liegenschaftszins des zuständigen Gutachterausschusses.",
    "weg": null
   },
   {
    "id": "swf",
    "name": "Sachwertfaktor",
    "stufe": null,
    "stufe_name": null,
    "text": "Für dieses Objekt ist der Sachwert nicht maßgeblich.",
    "weg": null
   },
   {
    "id": "uk",
    "name": "Grundstücksgröße",
    "stufe": null,
    "stufe_name": null,
    "text": "Keine Umrechnung nötig.",
    "weg": null
   },
   {
    "id": "wgfz",
    "name": "Geschossflächenzahl",
    "stufe": null,
    "stufe_name": null,
    "text": "Keine Umrechnung über die Geschossflächenzahl nötig.",
    "weg": null
   },
   {
    "id": "vergleich",
    "name": "Angebotspreise",
    "stufe": "M",
    "stufe_name": "aus Angebotspreisen",
    "text": "Kein amtlicher Vergleichsfaktor. Der Bericht leitet einen Vergleichswert voraussichtlich aus Angebotspreisen der Umgebung ab, sofern genug Angebote vorliegen.",
    "weg": "Amtliche Vergleichsfaktoren führt der zuständige Gutachterausschuss, eine Auskunft aus der Kaufpreissammlung ist dort möglich.",
    "erwartet": true
   },
   {
    "id": "miete",
    "name": "Vergleichsmiete",
    "stufe": "A",
    "stufe_name": "amtlich",
    "text": "Vergleichsmiete aus dem Mietspiegel der Gemeinde.",
    "weg": null
   }
  ],
  "verfahren": [
   {
    "id": "ertragswert",
    "stufe": "A",
    "massgeblich": true,
    "text": "Amtlicher Liegenschaftszins des zuständigen Gutachterausschusses.",
    "name": "Ertragswert",
    "fuehrend": true,
    "stuetzend": false,
    "gezeigt": true
   },
   {
    "id": "vergleichswert",
    "stufe": "M",
    "massgeblich": true,
    "erwartet": true,
    "text": "Kein amtlicher Vergleichsfaktor. Der Bericht leitet einen Vergleichswert voraussichtlich aus Angebotspreisen der Umgebung ab, sofern genug Angebote vorliegen.",
    "name": "Vergleichswert",
    "fuehrend": false,
    "stuetzend": false,
    "gezeigt": true
   },
   {
    "id": "sachwert",
    "stufe": null,
    "massgeblich": false,
    "text": "Für dieses Objekt nicht maßgeblich.",
    "name": "Sachwert",
    "fuehrend": false,
    "stuetzend": false,
    "gezeigt": false
   }
  ],
  "fuehrend": "ertragswert",
  "stufe_fuehrend": "A",
  "gesamt": "Ertragswert A · Vergleichswert M",
  "stufen": {
   "A": {
    "kurz": "A",
    "name": "amtlich",
    "text": "Amtlicher Wert des zuständigen Gutachterausschusses für diesen Ort."
   },
   "B": {
    "kurz": "B",
    "name": "amtlich, übergeordnet",
    "text": "Amtlicher Wert, aber übergeordnet (Kreis oder Land) oder mit großer Streuung. Er gilt, ist aber nicht objektgenau."
   },
   "C": {
    "kurz": "C",
    "name": "indikativ",
    "text": "Indikativer Wert, etwa aus einer anderen Gemeinde desselben Ausschusses oder mit dünner Datenbasis."
   },
   "N": {
    "kurz": "N",
    "name": "DealPilot-Formel",
    "text": "Abgeleitet aus der DealPilot-Formel über die amtlichen Werte vergleichbarer Orte. Nie amtlich, aber gemessen genauer als der gesetzliche Auffangwert."
   },
   "M": {
    "kurz": "M",
    "name": "aus Angebotspreisen",
    "text": "Indikativ aus aktuellen Angebotspreisen der Umgebung abgeleitet, abzüglich eines Marktabschlags."
   },
   "D": {
    "kurz": "D",
    "name": "Auffangwert",
    "text": "Gesetzlicher Auffangwert nach § 256 BewG. Er rechnet, sagt aber wenig über den Ort."
   },
   "E": {
    "kurz": "E",
    "name": "eigene Angabe",
    "text": "Mit deiner eigenen Angabe gerechnet."
   },
   "S": {
    "kurz": "S",
    "name": "gesperrt",
    "text": "Der Wert existiert, ist aber nicht frei verfügbar. Der Weg dorthin steht dabei."
   },
   "F": {
    "kurz": "?",
    "name": "fehlt",
    "text": "Für diesen Ort liegt kein Wert vor oder es fehlt noch eine Angabe."
   }
  },
  "hinweis": "Vorschau aus deinen bisherigen Angaben. Der Bericht kann abweichen, wenn sich Angaben ändern oder Marktdaten fehlen."
 }
};
