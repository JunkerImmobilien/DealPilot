# dealcheck-pauschale-1 · Vorgabe „nicht umlagefähig“ je Objektart im Deal-Check (03.12.2026)

Auftrag Marcel 03.12.2026: „wenn wir die Objektart ändern, dann steht für Eigentumswohnung eine Pauschale drin, für
Mehrfamilienhäuser nicht. Können wir für die unterschiedlichen Objektarten auch die unterschiedlichen Pauschalen angeben,
auch in Bezug auf Größe, Wohnfläche und Baujahr? … da haben wir doch Tabellen, die wir abrufen.“

Betrifft die Karte auf dealpilot.immo/#dealcheck, die Rechner-Seiten und die Einbettung auf junker-immobilien.io
(alle bauen dieselbe Karte aus `frontend/landing/dp2-dealcheck.js`).

## Befund (Staging, vor der Änderung, Wohnfläche 75 m², Baujahr 1975)

| Objektart | Feld „nicht umlagefähig“ | gerechnet mit |
|---|---|---|
| Eigentumswohnung | Platzhalter „leer = Pauschale 128 €“ | Pauschale |
| Ein-/Zweifamilienhaus | Platzhalter „leer = Pauschale 121 €“ | Pauschale |
| Mehrfamilienhaus | Platzhalter „leer = Pauschale“ **ohne Zahl** | **17 % der Kaltmiete** |
| nicht angegeben | „leer = Pauschale“ | 17 % der Kaltmiete |

Ursache: Die Pauschale kam schon seit landing-dealcheck-hausgeld-1 (02.12.) aus `js/bwk-profil.js`. Beim MFH setzt
Anlage 3 ImmoWertV die Verwaltung **je Wohnung** an, und der Deal-Check verlangte deshalb die Zahl der Wohnungen. Das
Feld „Wohnungen im Haus“ war leer, also keine Pauschale, Rückfall auf 17 %. Die Pauschale stand außerdem nur als
Platzhalter im Feld, nicht als Wert. Das Baujahr änderte nichts (MFH 450 m², 6 Wohnungen: 724 € bei 1975 und bei 2020).

## Welche Tabellen es gibt (gesucht, nichts neu erfunden)

| Tabelle | Ort | hängt ab von |
|---|---|---|
| Anlage 3 ImmoWertV, fortgeschrieben je Jahr (2026: Verwaltung 367 € je Wohnung bzw. Wohngebäude bei EFH/ZFH, 439 € je ETW, Instandhaltung 14,40 €/m²) | `marktbericht/backend/src/lib/immowertv.js` `BWK_JAHRE`, Jahreswerte-Register `bwk_anlage3`, im Frontend gespiegelt in `js/bwk-profil.js` `STANDARD` (vom Server nachgeladen über `/marktbericht/bwk/ansaetze`) | Objektart, Wohnfläche, Zahl der Wohnungen, Stellplätze |
| Startwerte ETW (Hausgeld 4,00 €/m², davon 30 % nicht umlagefähig, eigene Rücklage 0,50 €/m²), Marcels Demo-Abnahme v2183 | `js/bwk-profil.js` `STANDARD.etw`, „Standardwerte einsetzen“ im Reiter Bewirtschaftung | Wohnfläche |
| Anteil nicht umlagefähig aus Anlage 3 (v3091) | `bwk-profil.js nulAnteil()` | braucht ein bekanntes Hausgeld, für den Deal-Check ohne Hausgeld nicht passend |
| Pauschale „nicht umlagefähig“ im Steuerteil (v5800) | `tax.js` über `bwk-profil.js verwaltungAusFormular()` | dieselbe Tabelle |
| Quick-Check `qc-heuristik.js` | Rechenkern | keine eigene Bewirtschaftungstabelle, nur Bewertung der Quote |
| Eigennutzer-Kern (Selbst nutzen) | `js/eigennutzer-kern.js` `bewirt_qm 3,0 €/m²` | nur Wohnfläche |

**Baujahr: keine der vorhandenen Tabellen hängt am Baujahr.** Anlage 3 ImmoWertV setzt Verwaltung je Einheit und
Instandhaltung je m² ohne Altersstaffel an. Eine Staffel nach Alter gibt es in der II. BV § 28 Abs. 2 (Instandhaltung
nach Bezugsfertigkeit unter 22, 22 bis 32, ab 32 Jahre). Sie liegt nirgends im Repo und ist nicht das Modell, mit dem
DealPilot sonst rechnet (Marktbericht, Objekt, Steuer: Anlage 3). **Entscheidung offen für Marcel** (siehe unten).
Das Baujahr wird an die Funktion übergeben, wirkt aber nicht. Der Prüfer hält das fest.

## Änderung

- `frontend/js/bwk-profil.js`: neu `nulVorgabe({objart, wfl, einheiten, baujahr})` und `wohnungenAusFlaeche(wfl)`.
  Rechnet ausschließlich über das vorhandene `vorschlag()` (dieselbe Zahl wie „Standardwerte einsetzen“ im Objekt).
  Fehlt beim MFH die Zahl der Wohnungen: **aus der Fläche angenommen, rund 70 m² je Wohnung, mindestens 3** (zwei wären
  ein Zweifamilienhaus mit einmal Verwaltung) und als „angenommen“ ausgewiesen. Die 70 m² sind eine Annahme, keine
  Tabelle; eingetragene Wohnungen gehen immer vor.
- `frontend/landing/dp2-dealcheck.js`:
  - Die Vorgabe steht als **Wert** im Feld (Markierung `data-dc-auto`) und wird bei jedem Wechsel von Objektart,
    Wohnfläche, Wohnungen oder Baujahr neu gesetzt, solange das Feld die Vorgabe trägt.
  - Tippt der Nutzer selbst (nur echte Eingabe, `isTrusted`), fällt die Markierung, seine Zahl bleibt bei jedem weiteren
    Wechsel stehen. Feld leeren = wieder Vorgabe.
  - Hinweis unter dem Feld, z. B. „Vorgabe nach Bewirtschaftungskosten-Richtwerten: Verwaltung je Wohnung und
    Instandhaltung je m², für ein Mehrfamilienhaus mit 600 m² und 9 Wohnungen (angenommen aus der Fläche, rund 70 m² je
    Wohnung, genauer mit der Zahl der Wohnungen).“ Beim Haus „je Haus“, bei der ETW „üblicher nicht umlagefähiger Teil
    des Hausgelds und eigene Rücklage“. Kein „–“, kein „;“, keine Quellennamen.
  - Feld „Wohnungen im Haus“ zeigt beim MFH als Platzhalter „angenommen 9“.
  - Ohne Objektart oder Fläche wie bisher 17 % der Kaltmiete (Platzhalter sagt das jetzt).
- Buster: `bwk-profil.js` in `frontend/index.html` und `landing/dealcheck-laden.js` gleich (`dealcheck-pauschale-1`),
  `dp2-dealcheck.js` und `dealcheck-laden.js` in allen 11 Landing-Seiten `dealcheck-pauschale-1a`.
- `tools/dealcheck-pauschale-pruefen.mjs` (neu).

**Selbst nutzen nicht geändert.** Dort steht eine eigene Pauschale (`eigennutzer-kern.js bewirt_qm` 3,00 €/m² im Monat
für Instandhaltung und Rücklage, bei der ETW ersetzt durch das nicht umlagefähige Hausgeld aus Unterlagen). Die Karte
Selbst nutzen hat keine Objektart Mehrfamilienhaus (MFH wird im Kern abgewiesen), und Verwaltung nach Anlage 3 zahlt ein
Eigennutzer beim Haus nicht. Der Kern speist auch den Haus-Check (9,99 €) und hat einen eigenen Prüfer und
Backend-Spiegel. Umstellung auf Anlage-3-Instandhaltung (14,40 €/m² im Jahr = 1,20 €/m² im Monat) wäre eine
Produktentscheidung, nicht Teil dieses Pakets.

## Beispielwerte (Tabellenstand Anlage 3 2026, ohne 1 % Mietausfall, der kommt im Ergebnis dazu)

| Fall | im Jahr | im Monat |
|---|---:|---:|
| ETW 40 m² | 816 € | 68 € |
| ETW 75 m² | 1.530 € | 128 € |
| ETW 140 m² | 2.856 € | 238 € |
| EFH 90 m² | 1.663 € | 139 € |
| EFH 140 m² (gemessen auf Staging) | | 199 € |
| EFH 220 m² | 3.535 € | 295 € |
| MFH 150 m², ohne Wohnungen (3 angenommen) | 3.261 € | 272 € |
| MFH 450 m², 6 Wohnungen angegeben oder angenommen | 8.682 € | 724 € |
| MFH 900 m², 12 Wohnungen | 17.364 € | 1.447 € |
| MFH 1.200 m², ohne Wohnungen (17 angenommen) | 23.519 € | 1.960 € |

Baujahr 1950 gegen 2024: bei allen drei Objektarten dieselbe Zahl.

## Prüfung

- `node tools/dealcheck-pauschale-pruefen.mjs`: SAUBER, 35 grün. Sollwerte aus `BWK_JAHRE` (neuestes Jahr) und
  `STANDARD.etw`, Funktion am echten `bwk-profil.js` im vm. Gegenprobe: ein „;“ im Hinweistext → ROT.
- `buster-ebenen-pruefen.mjs`: SAUBER. `score-ketten-pruefen.mjs`: alle fünf Stellen gleich (216 Punkte).
  `landing-schema-pruefen.mjs`: 39 Adressen sauber. `sitemap-lastmod.mjs`: 0 neu.
- Score: der Deal-Check rechnet weiter nur mit `DealKpis.compute` / `DealScore.computeFromKpis`, die Vorgabe geht wie
  bisher als `bwk_nul` hinein.

## Nachweis Staging (nach `git pull --ff-only` auf 116.203.214.11, Frontend volume-mounted)

Startseite `staging.dealpilot.immo/#dealcheck`, geladen `dealcheck-laden.js?v=dealcheck-pauschale-1a`,
`js/bwk-profil.js?v=dealcheck-pauschale-1`, `dp2-dealcheck.js?v=dealcheck-pauschale-1a`:
- 75 m²: ETW 128 €, MFH 182 € (3 Wohnungen angenommen), EFH 121 €, ohne Objektart leer („leer = 17 % der Kaltmiete“).
- MFH 450 m²: 724 € mit „angenommen 6“, mit 6 eingetragen 724 €, Baujahr 2020 724 €.
- Echte Tastatureingabe 200 € ins Feld: Markierung weg, Hinweis „Deine Angabe …“, danach Fläche, Objektart, Baujahr
  geändert, die 200 € bleiben.
- „Deal prüfen“ MFH 450.000 € / 2.400 €: Ergebnis rechnet mit „Pauschale Mehrfamilienhaus 188 € im Monat nicht umlagefähig
  (Verwaltung und Instandhaltung, 3 Wohnungen aus der Fläche angenommen) und 1 % Mietausfall“, Score 84.

Einbettung `staging.dealpilot.immo/dealcheck-einbettung.html` (einbettung-dc-3, `dp-dc-kompakt`):
- Musterwerte PLZ 12345, ETW, 1975, 75 m², 150.000, 950 und Feld nicht umlagefähig 128 € (Vorgabe).
- Ein Klick auf „Deal prüfen“ oben: Score 87 „Sehr gut“, +226 € Cashflow, also dasselbe Ergebnis wie vor der Änderung.
- EFH 140 m² 199 € „Verwaltung je Haus“, MFH 600 m² 995 € mit „angenommen 9“.

Nicht gemessen: Reiter Bewirtschaftung der App mit dem neuen Buster von `bwk-profil.js` im Browser (die Datei ist nur
erweitert, `vorschlag()` unverändert, `node --check` und der Prüfer laden sie).

## Offen für Marcel

1. **Baujahr.** Soll die Instandhaltung nach Alter gestaffelt werden? Weg: II. BV § 28 Abs. 2 als eigene Tabelle mit
   Fortschreibung, nur im Deal-Check oder überall (dann weicht es vom Anlage-3-Modell in Marktbericht und Objekt ab).
   Ohne Entscheidung bleibt das Baujahr ohne Wirkung.
2. **70 m² je Wohnung** als Annahme für das MFH ohne Zahl der Wohnungen passt? Alternative: das Feld Pflicht machen.
3. **Selbst nutzen** bei 3,00 €/m² im Monat lassen oder auf Anlage 3 umstellen.

Messfehler meinerseits: Ein erster Navigationsaufruf ging an einen fremden Tab (staging.dealpilot.immo/?gl=1#dealcheck)
statt an den eigenen; er lief in eine Zeitüberschreitung, der Tab zeigt weiter seine alte Adresse.

Commits: `14e430479` (dealcheck-pauschale-1), `947d98251` (1a: „je Haus“, Buster).
