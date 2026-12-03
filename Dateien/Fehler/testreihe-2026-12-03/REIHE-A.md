# Testreihe A · 03.12.2026 · fünf MFH Nord/West, Stufe 3, eigene Angabe, Steuer, ViVi

Staging, Demo-Konto. Angelegt wie die App: `newObj` → `loadData` → `saveObj` (Headless-Chromium im Container `dealpilot-pdf`, kurzlebiger Token, weil der Chrome-Browser auf Staging abgemeldet war). Erfundene Lagen (echte Straßen, erfundene Hausnummern), keine Personennamen. Kauf 01.03.2026, Übergang 01.04.2026, je ein Leerstand, eine Küche, Staffel-, Index- und unbefristete Verträge, Stellplätze, Finanzierung (Berlin und Hannover mit Tilgungsaussetzung und Bausparvertrag).

| Stadt | Objekt | Eckdaten | Stufe 3 (amtlich bzw. Auffang) | Eigene Angabe LZS 3,25 % | Steuer | ViVi | Befunde |
|---|---|---|---|---|---|---|---|
| Hamburg | 2026-1294 · Eppendorfer Weg 231 | 8 WE, 540 m², Bj 1908, KP 2,35 Mio | vorher Ertragswert 1.025.000 € Stufe D (§ 256) · **nach v5810: 1.215.000 € Stufe A, LZS 2,46 %** · MPI 2.765.000 € | 1.140.000 € „E eigene Angabe“ ✓ | Reiter plausibel, Hinweis „AfA-Satz prüfen: vor 1925“ (2,5 %) erscheint | – | **Fehler behoben (v5810):** Stadtteilfaktor bekam den Bezirk „Hamburg-Nord“ statt „Hoheluft-Ost“. **Behoben (v5810a):** Quellenzeile sagte weiter „nicht für die Objektart MFH, Auffangwert“ |
| Berlin | 2026-1296 · Sonnenallee 187 | 10 WE, 640 m², Bj 1958, KP 1,78 Mio, D2 Tilgungsaussetzung | Ertragswert 940.000 € **Stufe D** | 1.070.000 € E ✓ | plausibel | – | **Offen:** Register führt die Berliner Zinssätze je Gebietsgruppe (6 Sätze, Stufe A, `nachernte-2026-10-be.json`), gewählt wird aber `berlin.json` Zweig `mfh` mit `vollstaendig:false` → „datensatz_unvollstaendig“. Es fehlt die Zuordnung Ortsteil → Gebietsgruppe |
| Köln | 2026-1298 · Neusser Straße 402 | 12 WE, 780 m², Bj 1972, KP 2,15 Mio | Ertragswert 1.910.000 € **Stufe A** · MPI 2.250.000 € | 1.805.000 € E ✓ | plausibel | – | keine |
| Düsseldorf | 2026-1300 · Kölner Landstraße 318 | 6 WE, 450 m², Bj 1994, KP 1,49 Mio | vorher Ertragswert 1.070.000 € Stufe A **mit Bodenrichtwert 10 €/m²** (Zone Landwirtschaft/Grün) · nach v5810: kein Bodenwert, kein Ertragswert, Hinweis im Bericht | 1.095.000 € E ✓ | plausibel | ✓ angelegt, Rückweg 6 Einheiten mit Staffel, Index, Küche, Leerstand · in ViVi gelöscht → „In ViVi gelöscht. Deine Werte bleiben in DealPilot.“ ✓ | **Fehler behoben (v5810):** BRW einer Grünzone fürs MFH. **Behoben (v5810b):** Hinweis riet „Stufe 3 abrufen“, obwohl Stufe 3 vorlag |
| Hannover | 2026-1302 · Podbielskistraße 296 | 9 WE, 590 m², Bj 1962, KP 1,42 Mio, D2 Tilgungsaussetzung | Ertragswert 1.090.000 € **Stufe A** · MPI 1.215.000 € | 960.000 € E ✓ | plausibel | ✓ angelegt (9 Einheiten, 8 Mietverhältnisse, 2 Darlehen, D2 als „Tilgungsersatz“), in ViVi gelöscht ✓ | Rückweg liest Darlehensart/Tilgung von D II nicht zurück (DealPilot behält seine Werte) |

## Profi-PDF Stufe 3

Alle fünf über `GET /rechenkerne/profi-pdf` erzeugt (HTTP 200, 1,1 bis 1,6 MB, 13 Seiten bei Hamburg), Web-Vorschau 9 Abschnitte, **kein Text steht über** (gemessen in der Vorschau, Seiten 1 bis 4 von Hamburg angesehen). Der erste Abruf aus dem Lauf heraus gab 422 `ERR_CERT_VERIFIER_CHANGED` (PDF-Chromium im selben Container wie der Testtreiber), einzeln danach immer 200.

## Eigene Angabe Liegenschaftszins und Sachwertfaktor

Bei allen fünf: der eingetragene Zins rechnet, steht als „deine eigene Angabe 3,25 % gilt (Stufe E)“ in der Quellenzeile und als „E eigene Angabe“ am Ertragswert. Der Sachwertfaktor 1,15 wirkt beim MFH nicht sichtbar, weil das Sachwertverfahren beim Renditeobjekt nur zur Plausibilität läuft (seit v5790 von Reihe B nicht mehr still verworfen).

## ViVi

API-Verbindung des Demo-Kontos (Token, kein Browser-Login). Vorschau, Anlegen, Abgleich, Löschen in ViVi (direkter `DELETE /projects/{id}?confirm=true` mit dem hinterlegten Token, nur für die zwei eigenen Testprojekte, DealPilot selbst kann in ViVi nicht löschen) und die Anzeige danach geprüft. Der Küchenzuschlag geht seit v5800a (anderer Agent) mit. Hinweis bei Stellplätzen auf Hausebene: „Stellplatzmiete … keinem Mieter zugeordnet und geht nicht mit“ – verständlich, aber Stellplätze auf Hausebene gehen damit nie nach ViVi.

## Offen bzw. Entscheidung bei Marcel

1. **Berlin Liegenschaftszins:** Zuordnung Ortsteil → Gebietsgruppe (City, Nord, Ost, Südost, Südwest, West) bauen, dann rechnen die sechs Stufe-A-Sätze. Bis dahin Stufe D für jedes Berliner MFH.
2. **Profi-PDF nennt „Zensus 2022“** zweimal nach außen (Einschätzung S. 2 und Mietentabelle S. 3). Regel: keine Datenquelle nach außen. Zensus-Daten stehen unter dl-de/by-2-0 (Namensnennung im Quellennachweis nötig) – Wortlaut in der Tabelle klären.
3. **Zwei verschiedene Deal-Scores:** Profi-PDF „Deal-Score 76 von 100, Gut“ (Bericht), App 30 (DealPilot-Score) bzw. 49 (Investor Deal Score) am selben Objekt.
4. Stellplätze auf Hausebene gehen nicht nach ViVi.
5. Rückweg ViVi liest Darlehensart und Tilgung von Darlehen II nicht zurück.

## Aufgeräumt

DealPilot (Staging): 2026-1294, -1296, -1298, -1300, -1302 gelöscht (`DELETE /objects/:id`, Marcel 03.12. ausdrücklich erlaubt), Verknüpfungen weg. ViVi: prj_4As0R11xe2gg (Düsseldorf), prj_2E1uds37V14z (Hannover) gelöscht. Token und Hilfsskripte auf dem Server entfernt. Sicherung mb-DB vor dem Rebuild: Staging `mb-20261203-0746-vor-v5810.sql.gz` (49 MB), Prod `mb-20261203-0701-vor-v5810.sql.gz` (32 MB).

## Commits

- Staging: `97b283cf2` (v5810, mb), `8a5f9df5d` (v5810a), `1c86d44b5` (v5810b)
- Prod: `4ce0b8f0c`, `f0f5353d4`, `f9e8be366`, mb-backend neu gebaut
- Prüfer: wertermittlung-pruefen RC=0, buster-ebenen sauber, score-ketten 216 Punkte gleich
