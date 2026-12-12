# Baut daten/score-bestand.json aus der echten score_detail-Ausgabe (Staging, 12.12.2026, Objekt 6ed75c42-…),
# Anschrift und Objektnummer neutralisiert, Zahlen unveraendert.
import json
G=lambda w,f:{"wort":w,"versal":w.upper(),"farbe":f}
gut,sg,sol=G("Gut","green"),G("Sehr gut","top"),G("Solide","gold")
K=lambda n,w,e,p,g:{"name":n,"wert":w,"einheit":e,"punkte":p,"gewicht":g,"gewertet":True}
zwei={"gesamt":{"punkte":77,"stufe":gut,"empfehlung":"Halten und optimieren","empfehlung_art":"bestand","deckel":None},
"investment":{"punkte":74,"stufe":gut,"anteil_pct":76,"schwelle":70,"gruppen":[
 {"key":"rendite_teil","name":"Objektrendite","punkte":88,"stufe":sg,"anteil_pct":14.5,"kennzahlen":[K("Bruttorendite",8.02,"%",90,25),K("Nettorendite",5.5,"%",87,30)]},
 {"key":"risiko","name":"Risiko & Zustand","punkte":82,"stufe":gut,"anteil_pct":19.7,"kennzahlen":[K("Leerstand",2,"%",100,20),K("Instandhaltung",9.24,"%",94,20),K("Bausubstanz","gut","",85,15),K("Energieklasse","C","",80,15),K("Mietausfall-Risiko","niedrig","",80,10),K("Ausstattungsqualität",3.06,"von 5",51,20)]},
 {"key":"lage","name":"Lage & Markt","punkte":72,"stufe":gut,"anteil_pct":52.6,"kennzahlen":[K("Ist-/Marktmiete",100.29,"%",69,25),K("Mietwachstum p.a.",1.5,"%",60,25),K("Bevölkerung","wachsend","",80,20),K("Nachfrage","stark","",80,15),K("Mikrolage","gut","",80,15)]},
 {"key":"upside","name":"Potenzial & Preis","punkte":55,"stufe":sol,"anteil_pct":13.2,"kennzahlen":[K("Mietsteigerung-Potenzial",-0.29,"%",31,35),K("Faktor vs. Markt",0.99,"",66,30),K("Wertsteigerung","mittel","",60,20),K("Entwicklungsmöglichkeiten","eine starke","",80,15)]}]},
"finanzierung":{"punkte":85,"stufe":sg,"anteil_pct":24,"schwelle":50,"gruppen":[
 {"key":"finanzierung","name":"Kapitaldienst & Beleihung","punkte":91,"stufe":sg,"anteil_pct":62.5,"kennzahlen":[K("DSCR",1.41,"",100,35),K("LTV",77.84,"%",95,30),K("Zinssatz",3.65,"%",81,15),K("Tilgung",2,"%",100,10),K("EK-Bedarf",32.31,"%",53,10)]},
 {"key":"rendite_teil","name":"Cashflow & EK-Rendite","punkte":76,"stufe":gut,"anteil_pct":37.5,"kennzahlen":[K("Cashflow / Mon.",1553.15,"€",100,25),K("EK-Rendite nach Steuer",6.66,"%",45,20)]}]},
"staerken":[{"name":"Leerstand","wert":2,"einheit":"%","punkte":100},{"name":"DSCR","wert":1.41,"einheit":"","punkte":100},{"name":"Tilgung","wert":2,"einheit":"%","punkte":100},{"name":"Cashflow / Mon.","wert":1553.15,"einheit":"€","punkte":100},{"name":"LTV","wert":77.84,"einheit":"%","punkte":95}],
"schwaechen":[{"name":"Mietsteigerung-Potenzial","wert":-0.29,"einheit":"%","punkte":31},{"name":"EK-Rendite nach Steuer","wert":6.66,"einheit":"%","punkte":45}]}
d={"ok":True,"art":"score","id":"6ed75c42-f1fd-4c00-a2b5-0fa40be3cf09","adresse":"Mehrfamilienhaus, Beispielobjekt","objektnummer":"","status_text":"Gewonnen · im Bestand","anzeige":"investor",
"dealscore":{"ausgeblendet":True,"punkte":None,"stufe":None,"teilscores":None},
"investor_deal_score":{"punkte":77,"stufe":gut,"gerechnet":True,"vollstaendigkeit_pct":100,"kategorien":[],"hinweis":None,"zwei":zwei,"empfehlung":"Halten und optimieren"},
"empfehlung":None,"empfehlung_text":None,"begruendungen":[],"optimierung":None,"zielpreis":None,"link":""}
json.dump(d,open('daten/score-bestand.json','w',encoding='utf-8'),ensure_ascii=False)
