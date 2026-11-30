# DHH, ZFH und Häuser mit Einheiten in der ganzen App (D3, 30.11.2026)

Auftrag Marcel: „kriegst du DHH in der gesamten App vernünftig integriert? dass es überall passt?“ und „wichtig ist, dass wir wie bei MFH auch beide Einheiten angeben können, mit allem.“

Prüfer: `tools/dhh-pruefen.mjs` (neu, RC=0), dazu wertermittlung, uk-flaeche, irw, score-ketten, mietpotenzial, objekt-mapper, prompt-lecks, einzelcheck, flow-berechnen, vorschau, buster-ebenen.

## Bestandsaufnahme

Geprüft wurden 29 Stellen, die Objektarten unterscheiden. 14 waren schon richtig, 15 wurden geändert.

| Stelle | Ist (vorher) | Soll (jetzt) | Fundstelle |
|---|---|---|---|
| App Objektart-Auswahl (`index.html #objart`) | DHH, RH, ZFH vorhanden | unverändert | |
| Quick-Check Auswahl (`quickcheck-app.html`) | ETW, EFH, MFH, DHH, RH, Gewerbe; **kein ZFH** | **ZFH neu** | |
| Quick-Check „Wohnungen“ | nur MFH | **MFH, ZFH (Vorgabe 2), DHH, EFH** | |
| Quick-Check Vergleichsmiete je Wohnung | nur MFH teilt die Fläche | **MFH, ZFH, DHH, EFH, RH** mit Wohnungen > 1 | Memory mfh-miete-wohnungsgroesse |
| Quick-Check → App (`quick-check.js`) | **DHH und RH wurden EFH** | DHH, RH, ZFH bleiben | |
| Deal-Check Landing (`einzelcheck.js`) | ZFH, DHH vorhanden; Wohnungen nur MFH | **Wohnungen bei MFH, ZFH, DHH, EFH** | |
| Marktbericht-App Auswahl (`marktbericht-app/index.html`) | **kein ZFH** | **ZFH neu**, Wohneinheiten-Vorgabe 2 | |
| Marktbericht-App Objektart aus Text (`mb-objektwahl.js`) | „Zweifamilienhaus“ nicht erkannt | **ZFH erkannt** | |
| NHK-Hausform bei DHH (App, Marktbericht-App) | nicht vorbelegt | **beim Wählen „Doppelhaushälfte“ Hausform 2**, nur in ein leeres Feld | Anlage 4 ImmoWertV, NHK 2010 Typ 2 „Doppel- und Reihenendhäuser“ |
| Mapper `nhk_typ` (Backend, Telegram, Flow, API) | DHH ohne Hausform → kein Gebäudetyp, Sachwert rechnet nicht | **DHH ohne Hausform → Typ 2.xx**; RH bleibt offen (End- oder Mittelhaus) | Anlage 4 ImmoWertV |
| Führendes Verfahren (`verfahrenswahl.js`) | **„DHH“, „RH“ als Kürzel → „ohne feste Verfahrensregel“** | Sachwert | § 6 Abs. 1 ImmoWertV, GMB 2025 Abschn. 5.1.4 |
| Vergleichsfaktor Minden-Lübbecke (`vergleichsfaktoren_nrw.js`) | **DHH/RH bekamen über „haus“ den Faktor freistehender EZFH** | kein Faktor für DHH/RH | GMB Minden-Lübbecke Abschn. 5.1.2 „freistehende Ein- und Zweifamilienhäuser“ |
| Zinssatz-Zweigwahl (`zweigwahl.js`) | DHH → Zweig „dhh_reh“ (End-/Doppelhaus) | unverändert, richtig | Modell der Ausschüsse (Dresden) |
| Zinssatz/Sachwertfaktor nach Objektart (`gutachterausschuss.js`) | dhh → dhh, rhdhh, rh | unverändert, richtig | |
| UK Fläche nach Haustyp (`umrechnung_flaeche.js`) | dhh eigener Haustyp | unverändert | Dortmund, Bielefeld |
| IRW Gebäudestellung | über property_subtype | unverändert | |
| Angebotsabschlag, GeoMap-Segment | dhh → haus | unverändert | Segment-API kennt kein DHH |
| GND | 80 Jahre wie EFH | unverändert | Anlage 1 ImmoWertV |
| AfA | keine Typ-Unterscheidung | unverändert | § 7 Abs. 4 EStG |
| Mietspiegel-Hauszuschlag | EFH, ZFH, DHH, RH | unverändert | |
| Zensus-Näherung, Haus als eine Wohnung ab 180 m² | schwache Größenklasse (Bückeburg 3,98 €/m²) | **Klasse unter 180 m² als Ersatz, ausgewiesen** | siehe unten |
| Einheiten-Erfassung (`mfh-einheiten.js`) | nur MFH, ZFH, Gewerbe | **DHH und EFH optional** | |
| Nebenkosten-Vorauszahlung je Einheit | nur feste Liste | DHH, EFH dazu (leer ohne Einheiten) | |
| Exposé-KI (`openaiService.js`) | kein „Zweifamilienhaus“ in der Liste | **ZFH, Einliegerwohnung = 2 Wohneinheiten** | |
| Exposé → Objektart (`object-actions.js _artCode`) | ZFH, DHH, RH erkannt | unverändert | |
| Telegram, Flow-API | reichen Objektart und Einheiten an den Mapper | unverändert | |
| Vivi | DHH → single_family_house, keine Einheiten | unverändert, Vivi kennt keinen Haustyp mit Einheiten | |
| Profi-Bericht, Investment-PDF | Einheiten-Tabelle über `hatEinheiten()` | greift jetzt auch bei DHH/EFH mit Einheiten | |
| Haus-Bericht (Eigennutzer) | Objektart DHH vorhanden | unverändert | |

## Fachliche Entscheidungen

1. **Einheiten bei DHH und EFH sind optional.** Der Knopf „Einheiten erfassen“ erscheint, aber Miteigentumsanteil, Zimmersumme und Rechnung je Wohnung gelten erst mit erfassten Einheiten. Ein Haus ohne Einheiten bleibt genau, wie es war. Den Miteigentumsanteil setzt nur die feste Liste (MFH, ZFH, Gewerbe) auf 100 %: eine Doppelhaushälfte kann geteiltes Eigentum nach WEG mit 50 % sein.
2. **Haus als eine Wohnung ab 180 m²:** gewählt ist die nächstkleinere Zensus-Größenklasse unter 180 m², nicht eine feste Untergrenze in €/m². Begründung: Sie bleibt örtlich (Zensus der Gemeinde), sie ist dieselbe Quelle wie sonst, und der Zensus führt ab 180 m² in kleinen Gemeinden nur wenige Wohnungen (Bückeburg: 180 bis 199 m² 3,98 €/m², 200 und mehr 3,85 €/m², 160 bis 179 m² 5,04 €/m²). Sie greift nur bei Häusern (EFH, ZFH, DHH, RH) ohne mehrere Wohnungen, nie bei Wohnungen im MFH. Im Ergebnis steht der Ersatz als Hinweis.
3. **Reihenhaus ohne Hausform** bleibt ohne NHK-Typ: End- (2) oder Mittelhaus (3) entscheidet nur der Nutzer.

## Fall Bückeburg (nur Kern, eingefrorene Zensus-Zeilen)

ZFH 195 m², Baujahr um 1975:
- als 2 Wohnungen je 97,5 m²: 5,95 €/m², rund 1.160 € im Monat
- als ein Haus: vorher 4,10 €/m², jetzt 5,19 €/m², rund 1.012 € im Monat

## Wirkung auf bestehende Objekte (Prod, nur lesend gezählt am 30.11.2026)

- Häuser im Bestand: 1 DHH (128 m², ohne Hausform-Lücke), 1 EFH, 2 ZFH (233 m², je 2 Einheiten).
- Berichte mit Objektart DHH oder RH als Kürzel: keine auf Prod.
- Damit ändert sich kein Wert eines bestehenden Prod-Objekts.

## Offen

- Quick-Check übergibt Modernisierungspunkte nicht an die Mietrechnung (Befund Q3), nicht Teil von D3.
- Vivi: Häuser mit Einheiten werden ohne Einheiten übertragen.
