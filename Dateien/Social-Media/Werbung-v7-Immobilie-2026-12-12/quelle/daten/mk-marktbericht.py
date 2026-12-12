# Baut daten/marktbericht-anzeigen.json aus der echten Ausgabe von marktbericht_anzeigen (Staging, 12.12.2026, Bericht 371).
# Werte unveraendert, Anschrift, Ort, Lagenamen, Vergleichsangebote und Freitexte entfernt (nur Deckblatt und erste Seite gebraucht).
import json
P={"version":"v6540","id":371,"stufe":3,"stichtag":"2026-10-27","stichtagText":"27.10.2026",
 "kopf":{"adresse":"Mehrfamilienhaus, Beispielobjekt","gemeinde":"Beispielobjekt","art":"Mehrfamilienhaus",
   "zeile":"Mehrfamilienhaus · 427 m² Wohnfläche · Baujahr 1905 · Grundstück 720 m²","eyebrow":"Marktbericht · Wertermittlung mit Herleitung",
   "meta":[["Wertermittlungsstichtag","27.10.2026"],["Grundlage","ImmoWertV 2021"],["Bericht","Stufe 3"]],"hinweis":"Indikative Wertermittlung, kein Gutachten nach § 194 BauGB"},
 "verfahren":{"fuehrend":"ertragswert","stuetzend":"sachwert","plausibilisierung":False},
 "ergebnis":{"name":"Vorläufiger Ertragswert","wert":499000,"volleigentum":None,"stufe":3,"wfl":427,"fuehrend":"ertragswert"},
 "kacheln":[{"art":"ergebnis","hl":True,"kl":"Vorläufiger Ertragswert","kw":"499.000 €","ks":"1.169 €/m² · Ertragswert","ks2":None},
   {"art":"stuetzend","kl":"Stützend · Sachwert","kw":"535.172 €","ks":"7,2 % über dem führenden"},
   {"art":"kaufpreis","kl":"Kaufpreis","kw":"395.000 €","ks":"20,8 % unter dem Marktwert"},
   {"art":"bodenrichtwert","kl":"Bodenrichtwert","kw":"250 €/m²","ks":"Stichtag 1.1.2026"}],
 "ergebnisSub":"1.169 €/m² Wohnfläche · 25 Vergleichsangebote","erbbauSub":"",
 "fuehrend":{"titel":"Ertragswertverfahren · 499.000 €","grund":"Renditeobjekt, der Erwerb erfolgt unter Renditegesichtspunkten.","quelle":"§ 6 Abs. 1 ImmoWertV",
   "stuetzend":"Stützendes Verfahren zur Plausibilisierung: Sachwertverfahren 535.172 €, 7,2 % über dem führenden Verfahren."},
 "zusatz":{"kv":[["Aussagekraft der Indikation","Mittel, 69 % · 25 Vergleiche · 3 von 4 Objektangaben"],["Investor Deal Score","75 von 100, Gut"]],"pruefen":[]},
 "spanne":{"marken":[{"t":"Ertragswert","w":499000,"f":True},{"t":"Sachwert","w":535172,"f":False},{"t":"Kaufpreis","w":395000,"k":True}],
   "a":373974.2,"z":556197.8,"vLo":499000,"vHi":535172,"anzahl":2,"links":"374 T€","rechts":"556 T€","text":"Spanne der Verfahren 499 bis 535 T€ (7,2 % auseinander)"},
 "balken":{"zeilen":[{"id":"ertragswert","name":"Ertragswert","fuehrend":True,"stuetzend":False,"abw":None,"wert":499000,"zeile":"führend · §§ 27 bis 34 ImmoWertV · Zins Stufe A","breite":"86.3","betrag":"499.000 €","qm":"1.169 €/m²","zus":""},
   {"id":"sachwert","name":"Sachwert (vorläufig, ohne Sachwertfaktor)","fuehrend":False,"stuetzend":True,"abw":7.2,"wert":535172,"zeile":"stützend +7,2 % · §§ 35 bis 39 ImmoWertV · ohne Marktanpassung","breite":"92.6","betrag":"535.172 €","qm":"1.253 €/m²","zus":""}],
   "strich":"86.3","strichText":"Senkrechter Strich: führendes Verfahren, Ertragswert 499.000 €."},
 "einschaetzung":[],
 "objekt":[["Objektart","Mehrfamilienhaus"],["Baujahr","1905"],["Wohnfläche","427 m²"],["Grundstück","720 m²"],["Einheiten","5"]],
 "energie":{"klasse":"G","kwh":None,"angegeben":True},"mieten":[],"mietband":{"unten":4.64,"oben":6.96,"pct":20,"ist":7.48,"angesetzt":5.9},
 "lage":{"sub":"Mikrolage sehr gut, Makrolage gut","mikroPunkte":"98","mikro":[],"umgebung":[],"makro":[],"zensus":"","bewertung":[{"name":"Mikrolage","wert":"Sehr gut"},{"name":"Makrolage","wert":"Gut"}]},
 "markt":{"sub":"Aktueller Marktdurchschnitt vergleichbarer Angebote im Umkreis von 5 km.","quartile":[["Kaufpreise €/m²","1.226","1.454","1.722","25"],["Mieten €/m²","7,86","9,00","10,36","51"]],"entwicklung":[],"notes":"","kennzahlen":[],"verlaeufe":[],"vergleich":{"gesamt":0,"gezeigt":0,"doppelt":0,"zeilen":[]}},
 "rechenwege":{},"ausfuehrlich":[],"quellen":[],"hinweiseRechnung":[],
 "zuDiesemBericht":"Die Wertermittlung folgt der Immobilienwertermittlungsverordnung 2021. Sie ist indikativ und ersetzt kein Verkehrswertgutachten nach § 194 BauGB."}
d={"ok":True,"art":"marktbericht","report_id":371,"stufe":3,"stufe_name":"Wertermittlung nach ImmoWertV","erstellt":"2026-10-27","stichtag":"2026-10-27",
 "profi":P,"ohne_objekt":False,"objekt":{"bezeichnung":"Mehrfamilienhaus, Beispielobjekt","titelbild":True,"angelegt":True},"andere_berichte":[],"link":""}
json.dump(d,open('daten/marktbericht-anzeigen.json','w',encoding='utf-8'),ensure_ascii=False)
