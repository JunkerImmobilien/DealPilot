# v6070 · Fehlende Felder finden und Werte vorschlagen (Claude-Connector)

Stand 04.12.2026. Code-Commit `df44c8337`, dieser Bericht im Folgecommit. Staging: `git pull --ff-only`, Backend neu gebaut,
Container läuft mit `SERVER_VERSION 6070`. **Prod nicht angefasst** (sammelt der Hauptchat).

Marcel 04.12.2026: *„Wenn irgendwelche Felder fehlen, z. B. Bruttogrundfläche, möchte ich Claude sagen können: füll die mal
automatisch aus oder mach einen Vorschlag … oder wir gehen in Interaktion, wenn das z. B. Garagen wären, ‚das sind drei Garagen',
und er kann es dann schätzen."*

## 1 · Werkzeuge

| Werkzeug | Stelle | Stufe | tut |
|---|---|---|---|
| `felder_fehlend` {id} | `backend/src/services/mcp/vorschlaege.js:469` | lesen | Fehlende Felder für Wertermittlung (Ertrags-, Sach-, Bodenwert) und Objektdaten (dieselben Blöcke wie `anlage_luecken`, nach Dringlichkeit). Je Feld: `wofuer`, `vorschlag` (`ja`, `mit_angaben`, `im_bericht`, `nein`), `hilfreiche_angabe`, wo zutreffend `im_bericht` (was der Marktbericht ohne Angabe selbst tut) |
| `feld_vorschlag` {id, feld, angaben?} | `vorschlaege.js:378` (BGF `:199`, Garagen `:309`) | lesen | Vorschlag nur über belegte Ableitung. Ausgabe `vorschlag`, `rechenweg`, `ableitung`, `quelle`, `kennzeichnung`, `spanne` (nur wo belegt), `naechster_aufruf` (felder_aendern). Fehlt etwas: `kein_wert`, `rueckfrage`, `naechster_vorschlag` |
| `felder_aendern` + `herkunft` | `mcp/weitere.js:468`, `:504`, Schema `:602`; Bestätigung `mcp/bestaetigung.js:137` | schreiben | nimmt den Herkunftsvermerk aus `naechster_aufruf` an, zeigt ihn in der Rückfrage (alt → neu), schreibt ihn erst nach dem Einmal-Token nach `_dp_herkunft` |

Registriert mit einer Zeile in `mcpWerkzeuge.js:758`. Pflege „Wann nehmen / Wann nicht“ in `mcp/pflege.js:120`, Serveranleitung
Regel (14) in `mcpRpc.js:46`: *erst felder_fehlend, dann feld_vorschlag, Rückfragen dem Nutzer stellen, nie selbst schätzen*.

**Herkunft am Feld:** die App kennt `_dp_herkunft` (JSON je Feld, `storage.js` FIELDS, geschrieben vom Sprechlauf und vom
Knopf „BGF schätzen“, gelesen von Pilot-Analyse, PDF und Offerte). Dorthin geht der Vermerk, vorhandene Einträge anderer
Felder bleiben. Keine neue Spalte, keine Migration.

## 2 · Was ableitbar ist

| Feld | Ableitung | Quelle im Code | ohne Angabe |
|---|---|---|---|
| `bgf` Haus (EFH, ZFH, DHH, RH) | Wohnfläche × BGF/WF-Faktor der NHK-Gebäudeart | `nhk2010.bgf()` des Marktberichts, wörtlich gespiegelt nach `backend/src/generated/mb-kerne/nhk2010.mjs` (SW-RL-Entwurf 25.10.2011 Anl. 1) | Rückfrage nach Hausform, Keller, Vollgeschossen, Dach (DHH = Hausform 2 wie der Mapper) |
| `bgf` MFH | dieselbe Funktion, Typ 4.1/4.2/4.3 aus der Wohnungszahl | wie `CrossCheckService _nhkTypWhg` | Rückfrage nach Wohnungen und Standardstufe 3 bis 5. Stufe 1 oder 2: kein Wert |
| `bgf` aus Außenmaßen | Länge × Breite × Grundrissebenen | DIN 277 (BGF außen, alle Ebenen), Ebenen je Typ wie `wgfzAbleitung` | Rückfrage nach der Zahl der Ebenen |
| `garagen_bgf_qm` | Σ Länge × Breite je Garage | DIN 277, Kostenkennwert danach NHK 2010 Gebäudeart 14.1 | **aus der Anzahl allein nie**: `nhk2010.js` sagt selbst „Ohne Bruttogrundflaeche der Garage wird NICHT geschaetzt“, eine typische Garagengröße ist im Repo nirgends belegt. Rückfrage nach den Maßen |
| `bgf` ETW | keine | `CrossCheckService`: Sachwert der Wohnung nur mit BGF | Rückfrage nach Teilungserklärung oder Aufteilungsplan |
| `wgfz_objekt` | keine zweite Rechnung | der Marktbericht leitet sie selbst ab (`wgfzAbleitung`, Stufe N) | Hinweis, was die Ableitung im Bericht braucht |
| alle übrigen (Baujahr, Grundstück, MEA, Gebäudeart, Standardstufe …) | keine | | Frage an den Nutzer, `vorschlag: 'nein'` |

Bewusst nicht übernommen: der Pauschalfaktor 1,55 der Kernfunktion ohne Gebäudeart (laut ihrem eigenen Kommentar für
Wohnungseigentum, nicht für Häuser). Die Gegenprobe im Prüfer belegt, dass das Werkzeug ihn nicht ausgibt.

**Befund nebenbei (nicht geändert):** der Knopf „BGF schätzen“ im Reiter Objekt (`objekt-reiter.js:1470`, v1867) rechnet mit
Wohnfläche × 1,35 (EFH-Faustwert des vereinfachten Wegs), der Sachwert-Kern seit v1446 mit den SW-RL-Faktoren je Gebäudeart
(Typ 1.01: 2,3). Für 140 m² sind das 189 gegen 322 m². Der Knopf und der Connector schlagen damit verschiedene Werte vor.
Entscheidung für Marcel: Knopf auf `nhk2010.bgf()` umstellen?

## 3 · Beispielablauf „BGF fehlt, das sind drei Garagen“

1. Nutzer: „Was fehlt noch an meinem Haus in Herford?“ → `felder_fehlend {id}`: `bgf` (vorschlag `ja`), `garagen_bgf_qm`
   (vorschlag `mit_angaben`, „Außenmaße je Garage“), `garagen_stufe` (im Bericht sonst Stufe 3).
2. „Mach einen Vorschlag für die Bruttogrundfläche.“ → `feld_vorschlag {id, feld:'bgf'}`: **322 m²**, Rechenweg
   „140 m² Wohnfläche × 2,3 (BGF je m² Wohnfläche, Typ 1.01 (freistehend, Keller und Erdgeschoss, Dachgeschoss ausgebaut)) = 322 m² BGF“,
   Quelle SW-RL Anl. 1, Kennzeichnung „Vorschlag (DealPilot-Ableitung), eigene Angabe genauer“, `naechster_aufruf` felder_aendern.
   Fehlt die Gebäudeart, kommen vier Fragen (Hausform, Keller, Vollgeschosse, Dach), die Antworten gehen als `angaben` zurück.
3. „Ja, übernimm.“ → `felder_aendern` (naechster_aufruf): Rückfrage mit Feld, neuem Wert und Herkunft, Einmal-Token. Nach dem
   Ja des Nutzers: `bgf = 322`, `_dp_herkunft.bgf = „Vorschlag DealPilot-Ableitung: 140 m² … SW-RL Anl. 1, über Claude übernommen“`.
4. „Das sind drei Garagen.“ → `feld_vorschlag {feld:'garagen_bgf_qm', angaben:{garagen:3}}`: **kein Wert**, Rückfrage „Wie lang
   und wie breit ist jede Garage außen (in Metern)? Sind alle gleich groß?“.
5. „Je 6 mal 3 Meter.“ → `angaben {garagen:3, laenge_m:6, breite_m:3}`: **54 m²** (3 × 6 m × 3 m), Anzahl `garagen = 3` geht mit,
   Übernahme wie in 3. Verschieden große Garagen: `garagen_masse: [{laenge_m, breite_m}, …]`.

## 4 · Prüfer

`tools/mcp-vorschlaege-pruefen.mjs` (43 Punkte offline, 59 mit `--live`), alle grün:
A Spiegel = Quelle (SHA-256, LF), B BGF aus Wohnfläche gegen `nhk2010.bgf()` der **echten** Marktbericht-Datei (108 Haus- und
9 MFH-Fälle gleich, 140 m² Typ 1.01 = 322 m², Interaktion, Außenmaße 270 m²), C Garagen (3 Garagen ohne Maße kein Wert, mit Maßen
54 m², verschiedene Maße 33,95 m², aus der Anzahl allein bei 1 bis 5 Garagen nie ein Wert), D kein Wert ohne Ableitung (ETW, Haus
ohne Gebäudeart, DHH, drei Vollgeschosse, MFH Stufe 2, Büro, WGFZ, Baujahr, Schema-Fehler, fremdes Konto, jede Abfrage mit
user_id), E Übernahme nur mit Token (erster Aufruf schreibt nicht, bestaetigt ohne Token nicht, geänderte Herkunft abgewiesen,
mit Token genau einmal mit `_dp_herkunft`, Zweitverwendung abgewiesen), Kundentext ohne „–“ und „;“, Gegenprobe Pauschalfaktor.
F `--live` auf Staging im Container: Spiegel lädt, echtes `felder_aendern` schreibt `bgf` 322 und `garagen_bgf_qm` 54 erst mit
Token, Herkunft beider Felder in `_dp_herkunft`, Testkonten `@mcp-vorschlaege-pruefer.dealpilot.test` samt Objekten abgeräumt.

Weiter grün: `mcp-werkzeuge-pruefen` (83, `--live` 107), `mcp-bestaetigung-pruefen` (64, `--live` 86), `mcp-pruefen` (152),
`mcp-dokumente`, `mcp-integrationen`, `mcp-jahresabschluss`, `mcp-mietspiegel`, `mcp-schwaerzen`, `mcp-visuell`, `alexa-pruefen`,
`hub-dp-pruefen`, `prompt-lecks-pruefen`.

**Pflege des Spiegels:** ändert jemand `marktbericht/backend/src/lib/nhk2010.js`, wird der Prüfer ROT, bis
`node tools/mcp-vorschlaege-pruefen.mjs --spiegeln` die Kopie erneuert (danach Backend neu bauen).

## 5 · Rest

- Prod: nicht ausgerollt (Hauptchat).
- Entscheidung „BGF schätzen“-Knopf (1,35 gegen SW-RL-Faktor), siehe Abschnitt 2.
- Die Lagestufe des Ausschusses meldet weiter nur der Marktbericht selbst (nur wo er nach Lage staffelt), `felder_fehlend` nennt das als Hinweis.

## 6 · Nachtrag v6070a (Befund aus bgf-1)

`_herkunftText` kappt bei 160 Zeichen, und der volle Rechenweg füllte die Herkunft fast allein: am Feld stand
„… = 322 m² B“, „SW-RL Anl. 1, über Claude übernommen“ fehlte. Jetzt geht in die Herkunft eine Kurzform wie im Reiter-Knopf:
„Vorschlag DealPilot-Ableitung: 140 m² Wohnfläche × 2,3 (Typ 1.01) = 322 m² BGF, SW-RL Anl. 1, über Claude übernommen“
(MFH mit „Typ 4.x, Stufe n“, verschieden große Garagen als „n Garagen nach Maßen = … m² BGF“). Der volle Rechenweg bleibt in
der Werkzeugantwort. Prüfer: neuer Fall über 42 Herkünfte (alle 36 Haustypen, MFH, Außenmaße, 12 und 20 Garagen), jede endet
vollständig auf „über Claude übernommen“ und ist höchstens 160 Zeichen lang (längste 130). `mcp-vorschlaege-pruefen` 45 Punkte grün.
