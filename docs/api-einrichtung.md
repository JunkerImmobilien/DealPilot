# DealPilot-Schnittstelle — Einrichtung

Stand 03.11.2026 (v3158) · gemessen an Staging, nicht aus der Erinnerung geschrieben.
Neu seit 10.10.: Bewertungsverlauf mit Stufen und Quellen, Beleihungswert, Bauzins-Tabelle
(`markt.bauzins`, `/market-rates/bauzins/matrix`), Marktdaten je Objekt (`_marktdaten`),
Lexikon für alle Einheits- und Steuerfelder, Rate-Limit für Schlüssel — Abschnitt 6.

Diese Seite ist für den **anderen Chat** gedacht: sie sagt, wie man die
Schnittstelle anspricht und was zurückkommt. **Der Schlüssel selbst steht
hier nicht** — er wird genau einmal beim Anlegen gezeigt und ist ein
Geheimnis wie ein Passwort.

---

## 1 · Zugang

| | |
|---|---|
| Basis (Staging) | `https://app.staging.dealpilot.immo/api/v1` |
| Basis (Produktion) | `https://app.dealpilot.immo/api/v1` |
| Kopfzeile | `x-api-key: <schlüssel>` |
| Grenze | **120 Aufrufe je Minute** je Schlüssel |
| Voraussetzung | das Plan-Merkmal **`api_access`** (haben `pro` und `partner`) |

### Der Schlüssel

Für die Anbindung liegt ein Schlüssel bereit — Name im Konto
**„Rechenkerne + Export (Chat 2)"**, Recht `crud`, angelegt am
10.10.2026, gültig für **Staging**. Marcel gibt ihn direkt weiter.

**Er steht absichtlich nicht in dieser Datei.** Stattdessen als
Umgebungsvariable setzen und von dort lesen:

```bash
export DEALPILOT_KEY="dpk_live_…"        # Linux / macOS
$env:DEALPILOT_KEY = "dpk_live_…"        # PowerShell
```

> Ein Schlüssel in einer versionierten Datei ist auch nach dem Löschen
> der Zeile noch im Git-Verlauf — und diese Datei wandert in einen
> zweiten Chat. Zurückziehen geht jederzeit in
> **Einstellungen → API**; ein neuer ist in zehn Sekunden angelegt.

### Gegengetestet am 10.10.2026

| Aufruf | Ergebnis |
|---|---|
| `GET /rechenkerne/` | **200** · nennt beide Kerne |
| `GET /objects/portfolio-export` | **200** · 655 KB · 23 Objekte, 13 Pilot-Analysen, 17 Marktberichte, 60 Verlaufspunkte |
| `POST /rechenkerne/rnd` | **200** · `final_rnd 28,0` am Objekt 2026-001 (seit v2073; vorher 10,5 mit falscher Eingabe) |
| `POST /rechenkerne/verkehrswert` | **200** in 49 s · Marktwert 199.000 EUR, Boden-/Ertrags-/Sachwert (seit v2076a) |

> **Bis `v2072a` gab jeder Aufruf 403 „requires an active Pro plan".**
> Der Grund war keine fehlende Berechtigung, sondern eine Namensliste
> `PRO_PLAN_IDS = ['pro']` im Server — und `pro` kommt in der Tabelle
> `subscriptions` gar nicht vor (dort stehen `partner`, `free`,
> `starter`). Die Liste liess also **niemanden** durch. Jetzt hängt der
> Zugang am Merkmal `plans.features->api_access`, genau wie das Anlegen
> eines Schlüssels. **Ein 403 nennt jetzt den gemessenen Plan mit** —
> wer ihn sieht, muss nicht am Schlüssel suchen.

Der Schlüssel beginnt mit `dpk_live_`. Er ersetzt den
`Authorization: Bearer …`-Kopf — **beides zusammen ist nicht nötig.**

```bash
curl -H "x-api-key: $DEALPILOT_KEY" \
  https://app.staging.dealpilot.immo/api/v1/objects/portfolio-export
```

### Rechte (`scopes`)

| Wert | darf |
|---|---|
| `read` | nur lesen (GET) |
| `crud` / `write` | lesen und schreiben |

Seit `v1796` wird das Recht **wirklich geprüft** — vorher wurde es
vergeben, angezeigt und nie ausgewertet. Für das Auslesen des Portfolios
reicht `read`.

### Schlüssel anlegen

In der App unter **Einstellungen → API**. Dort steht auch die Liste der
vorhandenen Schlüssel (nur Präfix und Name — der Klartext wird nie
wieder gezeigt).

---

## 2 · Der eine Aufruf, der alles bringt

```
GET /objects/portfolio-export
GET /objects/portfolio-export?fotos=1     # mit Bildern (deutlich größer)
```

Antwort (gemessen **655 KB** bei 23 Objekten, ohne Fotos):

```jsonc
{
  "dealpilot_export": "portfolio",
  "format_version": 1,
  "erzeugt_am": "…",
  "anzahl_objekte": 23,
  "objekte_mit_pilot_analyse": 13,
  "objekte_mit_marktbericht": 17,
  "marktbericht_verlaufspunkte": 60,
  "marktbericht_fehler": "…",        // nur falls der Dienst schwieg
  "lexikon": { … },                   // was die Schlüssel bedeuten
  "wissen":  { … },                   // Projektwissen, Portfolio-Analyse
  "objekte": [ … ]
}
```

### Je Objekt

| Feld | Inhalt |
|---|---|
| `id`, `nummer`, `name`, `ort`, `kuerzel` | Kennung |
| `lageklasse`, `gewonnen`, `verloren`, `ankauf_stand` | Zustand |
| **`daten`** | **286 Feldnamen**, 273–281 belegt — alles aus Objekt, Investition, Miete, Finanzierung, Bewirtschaftung, Steuer |
| **`analyse`** | die **Pilot-Analyse** mit 24 Textfeldern (9–12 KB) |
| **`marktbericht`** | Stand **und Verlauf** — siehe unten |
| `fotos_anzahl`, `fotos` | Bilder (nur mit `?fotos=1`) |

### `daten` — was darin besonders ist

- **`_mfh`** · der Wohnungskonfigurator. Je Einheit: `nr`, `lage`, `art`,
  `wfl`, `zimmer`, **`ist`/`soll`** (Monatsmieten), **`status`**
  (das Mietverhältnis), `zustand`, `massnahme`, `kosten`.
  Dazu `gebaeude` (Dach, Außenwand, Leitungen, Heizung), `gnd`,
  `aufgeteilt`, `sollAbJahr`.
- **`_ankauf`** · der eingefrorene Stand beim Lastenwechsel (das **Soll**).
  Der übrige Datensatz ist der laufende Stand (das **Ist**).
- **`_rnd`** · die vom Wizard gerechnete Restnutzungsdauer nach Anlage 2.
  **Nicht zu verwechseln mit `afa_rnd_jahre`** im Reiter Steuer: dort
  steht, was der Nutzer angesetzt hat. Weichen beide ab, ist das ein
  Befund und kein Fehler.
- **`_kpis_*`** · Kennzahlen, gerechnet von den echten Kernen zu ihrer
  Zeit. Sie werden **nicht** neu gerechnet.
- `san`, `san_ust`, `san_tax_years`, `san_tax_active` · Sanierung
- 8× `mod_*` · die Bauteile (Dach, Fenster, Leitungen, Heizung,
  Außenwände, Bäder, Innenausbau, Grundriss)
- `brw`, `lzs_pct`, `sachwertfaktor`, `geb_ant` · Bodenrichtwert,
  Liegenschaftszins, Sachwertfaktor, BMF-Gebäudeanteil

### `marktbericht` — steht **neben** `daten`, nicht darin

Die Berichte liegen in einer eigenen Datenbank und werden über
`object_key = "dp:" + id` zugeordnet.

```jsonc
"marktbericht": {
  "stand": {
    "adresse": "…", "objektart": "wohnung",
    "wohnflaeche": "100", "baujahr": 1962,
    "marktwert_eur": "199000", "deal_score": 61,
    "berichte": "33", "zuletzt": "2026-10-07T19:02:53Z"
  },
  "verlauf": [                         // ein Eintrag je Bericht, nach Datum
    { "datum": "2026-07-17T05:41:05Z", "bericht_id": 1,
      "marktwert_eur": "210000",
      "marktwert_von": "156000", "marktwert_bis": "291000",
      "eur_pro_qm": "1710", "wohnflaeche": "100", "baujahr": 1962 }
  ]
}
```

> **Seit v3157 trägt jeder Verlaufspunkt die ganze Wertermittlung** — siehe Abschnitt 6.

> **Fehlt der Block ganz**, hat das Objekt keinen Marktbericht.
> **Steht im Kopf `marktbericht_fehler`**, war der Dienst nicht
> erreichbar — dann ist das Fehlen *keine Aussage über die Objekte*.

### `lexikon` — die Bedienungsanleitung im Export

| Schlüssel | Inhalt |
|---|---|
| `felder` | 225 Formularfelder mit Beschriftung, Art und Auswahloptionen |
| `felder_reihenfolge` | die Reihenfolge, falls sie gebraucht wird |
| `objektarten`, `etappen` | ETW, EFH, ZFH, MFH … im Klartext |
| **`strukturen`** | `_mfh`, `_ankauf`, `_kpis_`, `_rnd`, `_ds2_`, `_deal_won`, `marktbericht` |
| `score_stufen` | 85 / 70 / 50 / 35 → Sehr gut · Gut · Solide · Schwach · Kritisch |
| `hinweise` | **die Einheiten-Fallen** — bitte lesen, bevor gerechnet wird |

Aus `hinweise`, weil es sonst teuer wird:
- Alle Geldbeträge sind **Euro**, nicht Cent.
- `nkm` ist die Nettokaltmiete **pro Monat**, nicht pro m².
- `_kpis_cf_ns` ist der Cashflow nach Steuer **pro Jahr**.
- `_kpis_dscr` ist ein **Verhältnis ohne Einheit** — eine Prozentangabe
  darauf ist irreführend.
- Ein fehlender Wert ist **fehlend, nicht null**.

---

## 3 · Weitere Endpunkte

| Aufruf | Inhalt |
|---|---|
| `GET /objects` | Liste der Objekte (ohne Marktbericht und Lexikon) |
| `GET /objects/:id` | ein Objekt roh |
| `GET /marktbericht/objects` | alle Objekte **mit** Marktbericht (39 auf Staging) |
| `GET /marktbericht/objects/history` | der **Verlauf**, ein Eintrag je Bericht (109) |
| `GET /marktbericht/reports/one?id=…` | ein einzelner Bericht, mit Text |
| `GET /market-rates/bauzins/matrix[?ltv=60,80,95]` | **v3157** Bauzinsen: Zinsbindung 5/10/15/20 J × Beleihung 50–110 %, Stand, Herkunft, Methode (öffentlich) |
| `GET /market-rates/bauzins?ltv=85` | Bauzinsen für einen Beleihungsauslauf |
| `POST /marktbericht/potenzial` | Ertragswert je Stufe live neu rechnen (Bestand, § 558, Neuvermietung, Zielbild) |

Für den Normalfall reicht `/objects/portfolio-export` — es fasst alles
zusammen.

---

## 4 · Was die Schnittstelle **nicht** liefert

Ehrlich benannt, damit niemand danach sucht:

- **Die BMF-Detailrechnung.** Zurück ins Objekt kommt nur `geb_ant`
  (der Gebäudeanteil in Prozent); Boden-, Ertrags- und Sachwert der
  Kaufpreisaufteilung bleiben im Rechner-Fenster.
- **Die Portfolio-Cockpit-Ansicht als solche.** Ihre Zahlen entstehen
  aus denselben Objekten; die Portfolio-Analyse selbst steckt in
  `wissen.portfolio_analyse`.
- **`price_indices` / `rent_indices`** der Marktbericht-Datenbank sind
  derzeit leer (0 Zeilen, gemessen 10.10.2026).

---

## 5 · Die Rechenkerne (`v2071`)

Zwei Endpunkte nehmen einen Objektdatensatz und geben eine Rechnung
zurück. Sie heissen so, weil sie **dieselben Kerne** benutzen wie die
App — nicht eine zweite Rechnung, die irgendwann auseinanderläuft.

```
GET  /rechenkerne/                 # Verzeichnis: was es gibt und was nicht
POST /rechenkerne/rnd              # Restnutzungsdauer, rechnet HIER
POST /rechenkerne/verkehrswert     # Wertermittlung, rechnet im mb-Dienst
```

### `POST /rechenkerne/rnd` — Restnutzungsdauer

Zwei Eingabeformen, beide gültig:

```jsonc
{ "objekt": { … } }        // ein DealPilot-Datensatz, z.B. objekte[].daten
                           // aus dem Portfolio-Export — wird übersetzt
{ "eingabe": { … } }       // direkt die Kern-Eingabe
```

Optional `{ "afa": { "gebaeudeanteil": 70, "grenzsteuersatz": 42 } }`
für den steuerlichen Vergleich.

Optional `{ "zweck": "afa" }` — dann gilt als Stichtag der
**wirtschaftliche Übergang** (steuerlicher Betrachtungsbeginn) statt
des heutigen Tages. Ebenfalls optional `{ "stichtag": "2024-01-01" }`
und `{ "gnd": 70 }`; beide übersteuern die Ableitung.

Gemessen am Objekt `2026-001` (ETW, Baujahr 1962, 100 m²) über die
echte Schnittstelle, **Stand `v2073`**:

```jsonc
{
  "kern": "restnutzungsdauer",
  "eingabe_verwendet": {
    "gnd": 80,
    "gnd_herkunft": "Anlage 1 ImmoWertV, abgeleitet aus der Objektart \"ETW\"",
    "modPoints": 11,
    "modPoints_herkunft": "Feld mod_punkte im Objekt",
    "stichtag": "2026-10-10",
    "stichtag_herkunft": "heute (Verkehrswert-Stichtag)",
    "kernsaniert": true
  },
  "ergebnis": {
    "final_rnd": 28,
    "final_source": "technische Alterswertminderung (vorrangig)",
    "verfahren": "technisch",
    "methods": { "punktraster": { "restnutzungsdauer": 41.73 }, "linear": { … }, … },
    "grenzen": [ … ],
    "plausibilitaet": { "mindest_30_prozent": 24, "unterschritten": false },
    "pruefung": {
      "erforderlich": false,
      "grund": null,
      "uebernahme_gesperrt": false,
      "basis_rnd_jahre": 16,
      "loest_die_sperre": "input.reelleRND (sachverstaendig, mit Begruendung)"
    }
  }
}
```

> ### ⚠ `pruefung.uebernahme_gesperrt` VOR dem Wert lesen
>
> Steht dort `true`, **darf `final_rnd` nicht übernommen werden.** Der
> Fall tritt ein, wenn das Alter die Gesamtnutzungsdauer erreicht: die
> rechnerische Basis ist dann 0, und **daraus folgt nicht, dass die
> wirtschaftliche Restnutzungsdauer 0 ist** — sie ist sachverständig zu
> beurteilen (Modernisierung, Sanierung, baulicher Zustand,
> wirtschaftliche Nutzbarkeit; bei Kernsanierung ein fiktives Baujahr).
> Die Sperre löst nur eine dokumentierte `reelleRND`.
>
> Der Kern rechnet die Formel der Anlage 2 dort **bewusst nicht fort**.
> Am Gutachten-Modul V4.2 nachgemessen, warum: hinter ihrem
> Scheitelpunkt (bei GND 80 zwischen Alter 84 und 88,6) steigt die
> Parabel wieder. Ein 160 Jahre altes Gebäude bekäme dort 56 Jahre
> Restnutzungsdauer — mehr als ein 56 Jahre altes mit 38.
>
> Fachliche Festlegung Marcels vom 10.10.2026. Sie besagt ausdrücklich
> auch, dass Anlage 2 bei Alter ≥ GND **nicht gesetzlich ausgeschlossen**
> ist; was dort endet, ist der fachlich plausible Bereich der Formel.

> **`eingabe_verwendet` zuerst lesen, nicht das Ergebnis.** Dort steht
> mit Herkunft, was aus dem Datensatz geworden ist. **Bis `v2073` kamen
> drei Felder gar nicht an:** `gnd` lief in den Default 70 statt 80,
> `modPoints` in 0 (obwohl das Objekt 11 trägt) und der Stichtag war
> stillschweigend das Kaufdatum. Dasselbe Objekt rechnete deshalb
> **10,5 statt 28,0 Jahre**. Wer gegen eine vor dem 10.10.2026
> gezogene Zahl prüft, findet eine Abweichung, die eine ist.
>
> **`grenzen` ist kein Beiwerk.** Der Kern sagt selbst, wenn ein Wert
> sachverständig gewürdigt werden muss. Wer nur `final_rnd` übernimmt,
> verliert die Warnung — und damit die Begründbarkeit.
>
> **`final_rnd` ist nicht automatisch das Punktraster.** Hier gewinnt
> die technische Alterswertminderung mit 28,0, während Anlage 2 auf
> 41,73 kommt. Welches Verfahren gilt, ist eine Bewertungsentscheidung —
> `methods` weist alle getrennt aus, `final_source` nennt das gewählte.

### `POST /rechenkerne/verkehrswert` — Wertermittlung

Geht an den Marktbericht-Dienst, weil dort das Register der
Gutachterausschüsse liegt (Liegenschaftszins § 21 Abs. 2,
Sachwertfaktor § 21 Abs. 3, NHK 2010, Bodenrichtwerte).
`wert_stufe` 3 ist die Wertermittlung nach ImmoWertV.

```jsonc
{ "objekt": { … }, "wert_stufe": 3 }      // 3 = volle Wertermittlung
{ "objekt": { … }, "lat": 52.28, "lon": 8.65 }   // eigene Koordinaten
```

Gemessen am 10.10.2026 über die echte Schnittstelle, Objekt `2026-001`,
**HTTP 200 in 49 s** (die Wertermittlung rechnet lange — Zeitüberschuss
am Aufrufer auf mindestens 90 s setzen):

```jsonc
"ergebnis": {
  "report_id": 175,
  "object_key": "geo:52.2862:8.6561:wohnung:100:1962",
  "cost": { "geomap_eur": 0, "geomap_balance_eur": 227.385 },
  "data": {
    "valuation": { "market_value": { "estimated": 199000, "low": 164000,
                     "high": 234000, "confidence_pct": 66 } },
    "cross_check": {
      "available": true,
      "sachwert":    { "gnd_jahre": 80, "restnutzungsdauer_herkunft": { … } },
      "ertragswert": { "rohertrag_pa_eur": 10584, "bwk_pa_eur": 2858,
                       "reinertrag_pa_eur": 7726,
                       "liegenschaftszins_pct": 2.56,
                       "liegenschaftszins_stufe": "E" },
      "bodenwert":   { "wert": 40338, "schritte": [ … ], "vollstaendig": true },
      "quellen_nachweis": [ … ], "verfahrenswahl": { … },
      "amtlicher_vergleichsfaktor": { … }, "amtliche_miete": { … }
    },
    "land_value": { "source": "BORIS-NRW", "license": "dl-de/by-2-0",
                    "quellenvermerk": "…" }
  }
}
```

> **`cross_check.available` zuerst prüfen.** Steht dort `false` mit
> `nicht_im_umfang: true`, ist der Bericht eine Marktpreisindikation
> ohne Boden-, Ertrags- und Sachwert — dann war die Stufe nicht 3.
>
> **`bodenwert.schritte` ist die Begründung**, nicht Zierde: dort steht
> der Rechenweg Zeile für Zeile (950 m² × 90 €/m², + 828 m² × 5 €/m²,
> −10 % Lärm, × 50 % MEA = 40.338 €). Wer nur die Zahl übernimmt,
> verliert die Nachvollziehbarkeit.
>
> **`quellen_nachweis` und `land_value.quellenvermerk` sind Pflicht,
> wenn der Bericht weitergegeben wird.** Sätze unter `dl-de/by-2-0`
> verlangen eine Namensnennung — genannt wird nur, was in *diesem*
> Bericht wirklich steckt.
>
> **Geld:** ein neuer Bericht kostet **0,73 €** GeoMap, ein schon
> bezahlter 0 €. `cost.geomap_balance_eur` nennt das Restguthaben.

> **Bis `v2076a` gab dieser Endpunkt 422 „Keine Koordinaten".** Zwei
> Ursachen hintereinander, beide Feldnamen: der Dienst liest `object`
> (englisch), nicht `objekt` — und die `wert_stufe` gehört in
> `overrides`, sonst rechnet er Stufe 1 und lässt die drei Verfahren
> weg, ohne das als Fehler zu melden. Wer gegen eine vor dem 10.10.2026
> gezogene Antwort prüft, findet beides.

### Die spätere Bepreisung ist vorbereitet, nicht gebaut

Marcel am 10.10.2026: *„Das brauchen wir jetzt nicht umsetzen."*
Drei Dinge stehen schon, damit es später eine Zeile bleibt:

1. **Eigener Namensraum** `/rechenkerne/*` — eine spätere Regel greift
   genau diesen Pfad, ohne andere Endpunkte zu treffen.
2. **Jeder Aufruf meldet sich** mit Nutzer, Kern und Dauer. Wer
   abrechnen will, hat die Zählung schon.
3. **Eine Stelle für die Freigabe:** `_darfRechnen()`. Sie lässt heute
   jeden Berechtigten durch und ist der einzige Ort, an dem später ein
   Plan-Merkmal oder ein Admin-Schalter hinein muss.

> Eine Abrechnung, die man später an zwölf Stellen einbauen muss, wird
> nicht eingebaut. Deshalb steht die Tür schon da — sie ist nur offen.

---

## 6 · Erweiterung v3157/v3158 (03.11.2026)

Anlass: Abgleich mit dem Modul Portfolio-Strategie (Protokoll 03.11.2026) und Marcels Wunsch,
dass die Schnittstelle **alles** liefert, mit Vertrauensstufe und Quelle.

### `marktbericht.verlauf[]` — je Bericht die ganze Wertermittlung

```jsonc
{ "datum": "2026-11-01T11:37:09Z", "bericht_id": 411,
  "wert_stufe": 3,                       // 1 Marktpreisindikation · 2 erweitert · 3 Wertermittlung ImmoWertV
  "wertermittlungsstichtag": "2025-01-01",
  "marktwert_eur": 860000, "marktwert_von": 740000, "marktwert_bis": 940000,
  "ertragswert": { "eur": 740000, "von": null, "bis": null, "miete_ist_qm": 8.19, "miete_vergleich_qm": 7.3, "miete_stufe": "…" },
  "sachwert": { "eur": …, "gebaeude_eur": …, "faktor": …, "faktor_stufe": "A", "vorlaeufig": false },
  "bodenwert_eur": …,
  "vergleichswert": { "eur": 860000, "amtlich": false, "irw_eur": null, "hinweis": "Angebotspreise …" },
  "lzs": { "pct": 2.6, "stufe": "A", "zweig": "mfh", "jahr": "2024", "aus_register": true },
  "rnd_jahre": …, "gnd_jahre": 80,
  "fuehrend": { "verfahren": "ertragswert", "grund": "Renditeobjekt …", "quelle": "§ 6 Abs. 1 ImmoWertV" },
  "indikativ": false,                    // A/B amtlich = false; C, N, D, E = true
  "herkunft": { "stufe": "A", "kurz": "amtlich", "lang": "…", "ebene": "amtlich", "weg": null, "quelle": "…", "quelle_link": { … } },
  "quellen_nachweis": [ … ],             // je verwendetem Registersatz: Vermerk, Lizenz, Kennzahlen, Link
  "quellen_nachweis_markt": [ … ],
  "beleihungswert_eur": 580000 }         // nur am jüngsten Bericht mit Ertrags- oder Sachwert
```

**Vertrauensstufen** (`herkunft.stufe`, `lzs.stufe`, `sachwert.faktor_stufe`):
A amtlich, kreisscharf · B amtlich, regional · C eigene Ableitung bzw. amtlich mit dünner Datenbasis ·
N DealPilot-Formel bzw. Landesmittel · D gesetzlicher Auffangwert § 256 BewG · E eigene Angabe.
`indikativ: true` heißt: nicht amtlich objektgenau.

Zusätzlich je Objekt `marktbericht.beleihungswert` = { eur, basis, bericht_id, stand, indikativ: true }
(indikativer Check nach BelWertV, kein Gutachten).

#### `verlauf[].angebotswert` — der Angebotswert immer daneben (v5450a2, 30.11.2026)

Wunsch aus dem Modul Portfolio-Strategie: auch wenn ein amtlicher Wert vorliegt, geht der Wert aus
Angebotspreisen als eigenes Feld mit. So hat ein Objekt beide Werte, und die Abweichung lässt sich messen.
**Das führende Verfahren und der Verkehrswert ändern sich dadurch nicht** (§ 25 Abs. 1 ImmoWertV: das
Vergleichswertverfahren braucht Kaufpreise). Der Angebotswert führt nur in Stufe M, also bei
Wohnungseigentum ohne amtliche Kaufpreisbasis. Es ist dieselbe Zahl wie `marktwert_eur`, nur beschriftet.
Gerechnet und abgerufen wird dafür nichts zusätzlich. Dasselbe Feld steht im Bericht unter
`cross_check.angebotswert` (`POST /rechenkerne/verkehrswert`) und in `GET /marktbericht/objects/history`.

```jsonc
"angebotswert": {
  "verfuegbar": true,
  "wert_eur": 171000, "von_eur": 158000, "bis_eur": 184000, "je_m2": 2443,
  "ohne_abschlag_eur": 181500, "abschlag_pct": 5.8, "abschlag_herkunft": "aktueller Marktdurchschnitt",
  "anzahl_angebote": 42, "stand": "2026-11-30", "segment": "etw",
  "stufe": "M", "fuehrend": false,
  "hinweis": "indikativ, aus Angebotspreisen abgeleitet. Steht neben dem führenden Verfahren und ändert den Wert nicht.",
  "amtlicher_vergleichswert_eur": 182500, "amtlicher_vergleichswert_art": "vergleichsfaktor_register",
  "abweichung_zum_amtlichen_vergleichswert_pct": -6.3,   // Angebotswert / amtlich − 1, positiv = Angebot liegt darüber
  "fuehrendes_verfahren": "vergleichswert", "fuehrender_wert_eur": 182500,
  "abweichung_zum_fuehrenden_wert_pct": -6.3,
  "abweichung_hinweis": "Prozent = Angebotswert / Bezugswert − 1. Positiv: der Angebotswert liegt über dem Bezugswert."
}
```

Ohne Angebotspreise oder für Gewerbe, Grundstücke und gemischt genutzte Objekte:
`{ "verfuegbar": false, "grund": "keine_angebote" | "objektart", "hinweis": "…" }`. In Stufe 1 und 2
(ohne Wertermittlung) ist der Angebotswert die Marktpreisindikation des Berichts, `fuehrendes_verfahren` ist dann null.

### Kopf `markt.bauzins`

Tabelle **Zinsbindung × Beleihungsauslauf** für alle Objekte gleich:
`saetze["10"]["80"] = 4.02` (Prozent p. a.). Dazu `stand`, `quelle` (live | db | static), `methode`
(Bundesanleihe je Laufzeit + MFI-Marktaufschlag der Bundesbank + Kalibrierung + Beleihungszuschlag —
indikativ, kein Bankangebot), `zuschlag_je_ltv`, `kalibrierung`. Einzeln abrufbar unter
`GET /market-rates/bauzins/matrix`, eigene Beleihungsstufen mit `?ltv=65,95`.

### `daten._marktdaten` — was beim letzten Rechnen galt

`kappung` (Satz, Gebiet, Frist, Quelle), `mietpreisbremse` (gilt true/false/null = prüfen, bis,
Verordnung, Link), `marktmiete`, `vergleichsmiete`, `zensus` — jeder Teil mit `stand`.

### Lexikon

`lexikon.strukturen` erklärt jetzt auch `_mfh.einheit` mit allen Mietvertragsfeldern (`mv_*`),
Ziel-/Vergleichs-/Marktmiete, Modernisierung, Leerstand und Maßnahmen (`bewohnt`, `erh`),
`_potenzial`, `_tax_overrides`, `_dok_eingang`, `_dok_auswertung`, `_marktdaten`.

### Rate-Limit

Anfragen mit `x-api-key` zählen nicht mehr gegen das IP-Limit für Anonyme (200 je 15 min),
sondern höchstens 1.800 je 15 min je IP — das entspricht dem Limit des Schlüssels (120/min).

### v3159–v3161

- `daten._soll_einheiten`: je Einheit Ist, Soll, Teil § 558, Umlage § 559, Grenze, verlangbar/wirksam ab, Sperrfrist, Zielbild, Maßnahmen mit **Gewerk** aus dem Katalog.
- `GET /objects/:id/wissen?jahr=`: Unterlagen, Potenzial im Jahr, To-dos (dieselbe Fassung wie Co-Pilot und Bot).
- `_mfh.einheiten[].mv_historie`: frühere Mietverträge (neuester zuerst).
- `_kpis_rs_bindung`, `_kpis_anschl_rate`, `_kpis_bindung_ende`, `_kpis_bsv_luecke`.
- `objekte[].avm_verlauf[]` (Quelle: unabhängiger Bewertungspartner), Kopf `markt.indexreihen` (VPI, Nettokaltmieten).
- **OpenAPI:** `/openapi.yaml` (Datei `frontend/openapi.yaml`), 16 Pfade.

### v3162 · Ablage der Unterlagen

- `GET /dateien/speicher` · `GET /dateien?objekt=<id>` · `POST /dateien` (multipart: datei, objekt, ordner) · `GET|PATCH|DELETE /dateien/:id`.
- Ordner sind Pfade (`Mietverträge/Whg. 1`), Unterordner beliebig (höchstens 8 Ebenen). Gleiche Datei im selben Ordner wird nicht doppelt abgelegt.
- Grenzen je Plan: Free 100 MB · Starter 500 MB · Investor 2 GB · Pro 10 GB · Partner 25 GB; je Datei höchstens 25 MB (413), Speicher voll = 507.
- Verschlüsselt (AES-256-GCM) auf dem Server in Deutschland; der Export führt je Objekt `dateien[]` mit `download`.

### Noch offen (ehrlich benannt)

- Anbindung von Kunden-Clouds (Google Drive, Dropbox, OneDrive) — wartet auf die Entwickler-Konten (`docs/cloud-anbindung-google-drive.md`).
- `_soll_einheiten` und `_marktdaten` entstehen beim Speichern in der App; ein Objekt, das seit v3159 nicht gespeichert wurde, hat sie noch nicht.


## 7 · Marktstatistik je Kreis (v3172, 04.11.2026)

Öffentlich wie `/market-rates/bauzins`, ohne Schlüssel, 60 Abrufe je Minute. Die Werte liegen in der DealPilot-Datenbank (`mb.baustatistik`) und werden monatlich mit der amtlichen Statistik abgeglichen. Eine Anfrage löst keinen Abruf bei der Regionaldatenbank aus.

| Endpunkt | Inhalt |
|---|---|
| `GET /api/v1/market-stats/baukosten` | alle Kreise, dazu Länder und Bund |
| `GET /api/v1/market-stats/baukosten?ags=05770` | ein Kreis (fünfstelliger Kreisschlüssel); unbekannt → 404 |
| `GET /api/v1/market-stats/index` | Baupreisindex 61261-0002 (Wohngebäude, Bauleistungen am Bauwerk, einschl. USt) |

**Wichtig:** Veranschlagte Baukosten veröffentlicht die amtliche Statistik **nur je Land und Bund** (GENESIS 31111-0100 / 31111-0001), nicht je Kreis. Je Kreis steht deshalb `baukosten: null`. Daneben steht der Landeswert in `land_baukosten`, als solcher gekennzeichnet. Es wird kein Wert erfunden.

Je Kreis:
- `genehmigt`: Baugenehmigungen 31111-01-02-4 mit Wohnungen, Wohnfläche und Gebäuden, gesamt und `je_gebaeudeart` (1 / 2 / 3+ Wohnungen). `duenn: true` bei weniger als 10 Wohnungen.
- `fertiggestellt`: Baufertigstellungen 31121-01-02-4, im gleichen Aufbau.
- `bauland`: 61511-01-03-4 mit `eur_je_qm`, `baureif_eur_je_qm` und Kauffällen. `duenn` bei weniger als 10 baureifen Fällen.
- `land_baukosten`: `kosten_teur`, `wohnflaeche_qm`, `wohnungen` und `eur_je_qm` (= kosten_teur × 1000 / wohnflaeche_qm, gerundet) des Landes, Neubau-Wohngebäude, Jahreswert.
- `quelle`, `quelle_urls`, `lizenz` (dl-de/by-2-0, Namensnennung), `abgerufen`.

Kopf: `stand`, `quelle`, `lizenz`, `hinweis`, `baupreisindex` {reihe, wert, basis, monat, vj_pct}, `bund`, `laender` {NW: …}, `anzahl`.

Nur die Kosten des Bauwerks (KG 300+400 DIN 276, inkl. USt), wie in der Statistik. Baunebenkosten, Außenanlagen und Grundstück rechnet das Modul selbst.

## 8 · Marktbericht Profi als PDF (v3177, 04.11.2026)

Die Profi-Fassung des Marktberichts (Wertermittlung mit Herleitung, Fotos,
Lagekarten, Energieeffizienzskala, Umgebung, Vergleichsangebote, Quellen) gibt
es auch über die Schnittstelle — gedruckt vom PDF-Dienst aus **derselben** Seite
wie der Knopf „Profi-PDF“ im Marktbericht-Fenster.

**a) Eingabe übergeben, rechnen und PDF in einem Aufruf**

```jsonc
POST /api/v1/rechenkerne/verkehrswert
{ "objekt": { … }, "wert_stufe": 3, "pdf": "profi",
  "external_ref": "<Objekt-UUID, optional – dann mit Fotos>" }
```

Antwort wie bisher (`ergebnis` mit `report_id`, `data.cross_check` …), dazu

```jsonc
"pdf": { "art": "marktbericht_profi", "dateiname": "Marktbericht Profi Habighorst 17, ….pdf",
         "bytes": 744004, "base64": "JVBERi0…" }
```

Scheitert nur das PDF, bleibt die Wertermittlung gültig; der Grund steht dann in
`pdf.fehler`. Laufzeit: Wertermittlung bis ~60 s plus PDF ~25–30 s — Zeitüberschuss
am Aufrufer auf mindestens **120 s** setzen.

**b) PDF zu einem vorhandenen Bericht**

```
GET /api/v1/rechenkerne/profi-pdf?report_id=553[&objekt_id=<uuid>]   →  application/pdf
```

Rechnet nichts neu und bucht nichts. Der Bericht muss Stufe 3 sein und dem
Schlüsselinhaber gehören. Ohne `objekt_id` fehlen nur die Objektfotos (Deckblatt
zeigt dann die Lagekarte). Absender und Logo kommen aus dem Konto des Schlüssels.
