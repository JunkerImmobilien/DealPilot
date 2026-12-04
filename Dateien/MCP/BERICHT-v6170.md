# v6170 · Mietannahme bei Akquise-Exposé ohne Kaltmiete

Stand 04.12.2026. Commit `0f30308d8` (v6170), Staging: `git pull --ff-only`, Backend neu gebaut. **Prod nicht angefasst** (macht der Hauptchat).

Marcel 04.12.2026: „Ein Exposé ohne Kaltmiete kann ja erst mal den Durchschnitt nehmen, den wir bei der Marktpreisindikation dann raushaben.
Und wenn wir das nicht haben oder die Marktpreisindikation nicht abgerufen wird, dann nehmen wir auf jeden Fall die Vergleichsmieten oder die
fortgeschriebenen, wenn wir die hinterlegt haben für die Adresse. Aber wir müssen es natürlich auch angeben.“

## 1 · Was geändert ist

| Datei | Änderung |
|---|---|
| `backend/src/services/mcp/mietannahme.js` (neu) | `bestimmen()` mit der Rangfolge, `eingeschaltet()` (Not-Aus), `qmAusKarte()`, `gilt()` (Ansicht) |
| `backend/src/services/mcp/akquise.js` | Z. 50 bis 52 Schalter Vorgabe AN; Z. 326 bis 342 Annahme, sobald die Kaltmiete fehlt (auch wenn weitere Angaben fehlen), am Vorgang gespeichert (`ergebnis.akquise.miete_annahme`); Z. 374 Ansicht bekommt `akquise_vorgang`; Feld `miete_annahme`; Z. 527 Satz im `gesamturteil` (Aufgabe im Hub, bis 4 Sätze) |
| `backend/src/services/mcp/quickcheck.js` | Z. 185 `karte.mm.qm`; Z. 237 `vergleichsmiete()` mit `stand` und `fortgeschrieben`; Z. 51 und 253 Annahme vom Vorgang (nur solange die Miete die angenommene ist); Z. 441 `miete.angenommen` und `miete_annahme` in der Ausgabe; Z. 30 Ressource `ui://dealpilot/quickcheck-v6170.html` |
| `backend/src/services/mcp/ui/quickcheck.html` | Z. 182 Kennzeichnung bei der Miete („angenommen, Quelle …“, Gold dunkel) |
| `backend/src/services/mcp/soSagen.js` | Z. 242 Satz zur Annahme, höchstens 300 Zeichen (Stufen: Frage, dann Einleitung entfallen) |
| `backend/src/services/mcp/offerte.js` | Z. 117 Schreiben an den Makler ohne Rendite- und Cashflow-Argument, wenn die Miete angenommen ist; Annahme nur in `offerte.begruendung` (intern) |
| `tools/mcp-akquise-pruefen.mjs`, `.live.cjs` | Abschnitt J (21 Punkte), live Abschnitt 9; echter MPI-Abruf live nur noch mit `--mpi-abruf` |
| `tools/mcp-visuell-pruefen.mjs` | neue Ressource v6170 |

## 2 · Rangfolge

1. **Marktpreisindikation dieses Vorgangs** (abgerufen, wiederverwendet oder Bericht des vorhandenen Objekts): Angebotsmiete je m² (`rent.median_per_sqm`, aktueller Marktdurchschnitt). Kein eigener Abruf für die Miete, abgerufen wird nur wie bisher nach Einstellung und Kontingent.
2. **Ortsübliche Vergleichsmiete der Anschrift** aus derselben Mietspiegel-Anfrage wie der Quick-Check, Mitte der Spanne: Quelle `vergleichsmiete` (Mietspiegel der Gemeinde), `fortgeschrieben` (Verzeichnis oder Wertekopf nennt eine erfolgte Fortschreibung, „wird fortgeschrieben“ zählt nicht) oder `mietmodell` (DealPilot-Mietmodell Stufe N, nach außen nur „abgeglichen an n Mietspiegeln aus …“).
3. **Sonst keine Annahme**: wie bisher „fehlt: Kaltmiete“.

Miete = €/m² × Wohnfläche laut Exposé (MFH: gesamte Wohnfläche). Not-Aus: `AKQUISE_MIETE_ANNEHMEN=0` (auch `aus`) in der Umgebung des Backends, Neustart.

## 3 · Beispiel (erfundenes Exposé)

Eigentumswohnung, Musterweg 5, 32052 Herford, 139.000 €, 65 m², Baujahr 1972, Hausgeld 280 €, keine Kaltmiete. Marktpreisindikation mit Angebotsmiete 7,20 €/m².

```
miete_annahme  { quelle: "marktpreisindikation", eur_qm: 7.2, eur_monat: 468, stand: "2026-12-04",
                 hinweis: "Kaltmiete stand nicht im Exposé. Angenommen: 7,20 €/m² aus der Marktpreisindikation, also 468 € im Monat." }
so_sagen       Kaltmiete stand nicht im Exposé. Angenommen: 7,20 Euro je Quadratmeter aus der Marktpreisindikation, also 468 Euro im Monat.
               Score 37, Schwach. Zielkaufpreis 72.000 Euro, also 67.000 Euro unter dem Angebot. Ich schlage eine Offerte über 72.000 Euro vor.  (253 Zeichen)
Ansicht        Miete: „angenommen, Quelle: Marktpreisindikation, aktueller Marktdurchschnitt der Angebotsmieten“
```

Ohne Marktpreisindikation: 6,12 €/m² Vergleichsmiete (Mitte der Spanne), 398 € im Monat. Mit eigener Miete in der Ansicht (z. B. 520 €) entfällt die Kennzeichnung.
Das Schreiben an den Makler (MFH 520.000 €, 420 m², angenommen 3.024 €) nennt keine Miete, keine Rendite und keinen Cashflow, sondern „Mein Angebot ergibt sich aus meiner Kalkulation für das Objekt.“ (plus Marktniveau, wenn es greift).

## 4 · Prüfungen

| Prüfer | Ergebnis |
|---|---|
| `mcp-akquise-pruefen.mjs` | 124 Punkte RC=0 (J: MPI abgerufen, wiederverwendet, vom Objekt, Karte ohne qm, Vergleichsmiete, fortgeschrieben mit Gegenprobe, Mietmodell, nichts, Not-Aus, MFH gesamt, Offerte ohne Mietargument mit Gegenprobe, so_sagen ≤ 300, gesamturteil, Ansicht) |
| `mcp-akquise-pruefen.mjs --live` (Staging) | 162 Punkte RC=0, ohne einen einzigen MPI-Abruf (nachgebaute frühere Akquise), echte Mietspiegel-Route: Herford 6,47 €/m² Vergleichsmiete, Annahme am Vorgang in der echten DB, Testkonten abgeräumt |
| `mcp-quickcheck`, `mcp-visuell`, `mcp-werkzeuge`, `mcp-pruefen`, `mcp-pipeline` | grün (62, 98, 83, 152, 81) |
| `mietmodell-pruefen.mjs` | grün im Haupt-Repo (braucht die lokalen Kalibrierraster, im schlanken Prüf-Worktree nicht vorhanden); Mietmodell-Code nicht geändert |

## 5 · Offen

- Prod-Rollout (Hauptchat). Vorher prüfen, dass `AKQUISE_MIETE_ANNEHMEN` dort nicht auf 0 steht.
- Die Hub-Doku `Dateien/Makler-Hub/Hub-nach-DealPilot.md` kennt `miete_annahme` noch mit dem alten Schalter-Text (v6130, Abschnitt 9a). Felder sind kompatibel (`angenommen`), neu sind `quelle`, `eur_qm`, `eur_monat`, `stand`, `hinweis`.
