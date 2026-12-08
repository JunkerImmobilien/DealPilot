# Hinterland, Gartenland, übergroße Grundstücke: wie man sie angibt und was DealPilot vorschlägt

Stand 08.12.2026 · hinterland-1 (v6670) · Auftrag Marcel 08.12.2026: „Recherchier bitte, was man als Hinterland so
angibt und ob wir dort eine Näherung oder Formel ansetzen können, mit einem kleinen Knopf der Berechnung.“

Alle Zitate wurden im Originaldokument gelesen (PDF bzw. HTML). Was nicht im Original geprüft ist, steht als **unbelegt** da.

## 1 · Rechtsrahmen

| Aussage | Quelle |
|---|---|
| „Bei einer erheblichen Überschreitung der marktüblichen Grundstücksgröße kommt eine getrennte Ermittlung des Werts der über die marktübliche Grundstücksgröße hinausgehenden selbstständig nutzbaren oder sonstigen Teilfläche in Betracht; der Wert der Teilfläche ist in der Regel als besonderes objektspezifisches Grundstücksmerkmal zu berücksichtigen.“ | § 41 ImmoWertV 2021, https://www.gesetze-im-internet.de/immowertv_2022/__41.html |
| boG werden, „wenn sie nicht bereits anderweitig berücksichtigt worden sind, erst bei der Ermittlung der Verfahrenswerte … berücksichtigt“, in allen Verfahren möglichst gleich. | § 8 Abs. 3 Satz 3 und 4 ImmoWertV |
| Sachwert: erst Marktanpassung mit dem Sachwertfaktor, danach die boG. | § 35 Abs. 3 und 4 ImmoWertV |
| „Der objektspezifisch angepasste Sachwertfaktor darf nur auf solche Wertanteile des Wertermittlungsobjekts angewandt werden, die auch der Ermittlung des Sachwertfaktors (§ 21 Absatz 3) zugrunde lagen. Andere Wertanteile sind in der Regel als besondere objektspezifische Grundstücksmerkmale zu berücksichtigen.“ | ImmoWertA-Hessen vom 21.02.2024 zu § 39, S. 37 (beruht auf den Muster-Hinweisen des BMWSB, FK Städtebau 20.09.2023), https://hvbg.hessen.de/sites/hvbg.hessen.de/files/2024-02/20240221_immowerta-hessen-bf.pdf. Ob die Bundesfassung wortgleich ist: **unbelegt** (PDF auf bmwsb.bund.de nicht abrufbar). |
| Zu § 41 selbst: „Keine Anmerkungen.“ Nr. 9.(1) b: Umrechnungskoeffizienten für die Grundstücksgröße „vorbehaltlich des § 41“. | ImmoWertA-Hessen S. 38 bzw. S. 18–19 |
| SW-RL 2012 und BRW-RL 2011 sind seit 01.01.2022 gegenstandslos. | ImmoWertA-Hessen, Vorbemerkung 2 (BAnz AT 31.12.2021 B 11) |
| Bodenrichtwert: Pflicht nur Entwicklungszustand und Art der Nutzung; Grundstücksgröße und -tiefe, „wenn sie wertbeeinflussend sind“. Anlage 5: t = Grundstückstiefe, f = Fläche; Nutzungsarten „private Grünfläche PG“, „Freizeitgartenfläche FGA“. „Gartenland“ und „Hinterland“ kommen in der ImmoWertV nicht vor. | § 16 Abs. 2, Anlage 5 ImmoWertV |
| Grünflächen und andere abweichende Grundstücksteile können in der Zone liegen, „der dort angegebene Bodenrichtwert gilt nicht für diese Grundstücke“. | § 15 Abs. 2 ImmoWertV |
| Eine bundesweite Vorderland-Tiefe gibt es nicht. Örtlich z. B. Weil am Rhein 35 m (ÖFI BRW 01.01.2025 S. 2), NRW-Ausschüsse 35–45 m (Register), Hamburg: Richtwerte nur für Grundstücke direkt an der Straße, „keine Hinterland- oder Pfeifenstielgrundstücke“ (Erläuterung BRW 01.01.2026 S. 5). | siehe Register und Links in `hinterland-ansaetze.json` |

**Folge für DealPilot (abgeleitet, keine Norm):** Hinterland und Teilflächen kommen im Sachwert NACH dem Sachwertfaktor
dazu. Die Modelle der Ausschüsse bestätigen, dass sie ihre Faktoren ohne solche Flächen ableiten (Lüdenscheid GMB 2026
S. 36 f.: Kaufpreis „um selbstständig nutzbare Flächen (Gartenland 20 %) bereinigt“; Ennepe-Ruhr: „separat veräußerbare
Teile abgespalten“; IRW NRW: „Nur der Baulandanteil … Garten-/Hinterland … besondere objektspezifische
Grundstücksmerkmale“).

## 2 · Wie die Ausschüsse Hinterland angeben

Drei Formen kommen vor: **Prozent des Bodenrichtwerts** (häufigste), **Eurobetrag** (Minden-Lübbecke 5 €/m², Siegen
15 €/m², Hagen 20–60 €/m², Olpe 4–12 €/m² höchstens 25 %), **Tiefenmodell** (voller BRW bis Tiefe t, dahinter Prozent).
Eigene Bodenrichtwerte für Gartenland führt z. B. Weil am Rhein. Alle 35 Einträge mit Link, Seite, Jahrgang und Lizenz:
`marktbericht/backend/src/lib/data/hinterland-ansaetze.json`.

Punktwerte (je Ausschuss einer, Grundlage der Näherung):

| Ausschuss | Land | % BRW | Jahrgang · Seite |
|---|---|---|---|
| Kreis Herford | NW | 20 (Spanne 10–30) | GMB 2026, 4.5.5 |
| Südwestl. Rhein-Neckar-Kreis | BW | 35 | ÖFI 2026 S. 2–3 |
| Mannheim | BW | 33 (t bis 2t), darüber 10 | ÖFI 2025 S. 5 |
| Bretten | BW | 25 | ÖFI 2025 S. 2 |
| südl. Landkreis Karlsruhe | BW | 20 | Erl. 2025 S. 4 |
| Esslingen | BW | rund 40 (25–60) | ÖFI 2025 S. 4 |
| Reutlingen | BW | 10 | ÖFI 2025 S. 1 |
| Philippsburg | BW | 30 (600–1.000 m²), darüber 10 | Beschlüsse 2025 S. 7 |
| Horb/Empfingen/Eutingen | BW | Hinterland 30, hausnahes Gartenland 20 | GMB 2025 S. 22 |
| Stadt Rosenheim | BY | rund 10 (nur nicht integrierte Lage) | Erläuterung 2026 S. 9 |
| Dortmund | NW | 20 | BRW-Info 2026 S. 3 |
| Recklinghausen | NW | ca. 10 | BRW-Info 2026 S. 2 |
| Kreis Soest | NW | rd. 30 | BRW-Info 2026 S. 1 |
| Kreis Viersen | NW | ca. 25 (bis doppelte Normalgröße 10) | BRW-Info 2026 S. 1–2 |
| Kreis/Stadt Gütersloh | NW | 35 / 30 (in der Näherung 32,5) | GMB 2026 S. 53 |
| Stadt Wesel | NW | i. d. R. 50 (hausnahes Gartenland) | IRW 2026 S. 2, 4 |
| Lüdenscheid | NW | 20 (Kaufpreisbereinigung) | GMB 2026 S. 36–37 |
| Frankfurt am Main | HE | ein Drittel | IMB 2026 S. 46 |
| LK Prignitz | BB | 25 städtisch / 35 ländlich (Näherung 30) | GMB 2025 S. 47 |
| LK Oder-Spree / Frankfurt (Oder) | BB | Median 16 / 19 (Näherung 17,5) | GMB 2025 S. 51 |

Nur Spannen oder Regeln (nicht in der Näherung): Bruchsal 25–40, Pforzheim 10–40, Karlsruhe 25–50, Enzkreis 10–50,
Bad Tölz 10–40, Uckermark 20–40, Siegen-Wittgenstein bis 50, Ludwigslust-Parchim tiefenbezogen 40–60 bzw. 10–25,
Havelland Regression nach BRW (32 % bei 10 €/m² bis 8 % ab 200 €/m², GMB 2025 S. 50; im Kern als Tabelle linear).

**Bewusst nicht aufgenommen:** Zukäufe/Arrondierung (Cottbus 62–76 %, LK Bautzen 40–63 %, Leipzig 52 %, LK Zwickau
26–34 %). Das sind bedarfsorientierte Preise beim Hinzukauf, kein Wert einer vorhandenen Mehrfläche nach § 41.

**Fachliteratur und Gerichte:** Kleiber „10–30 %, bis 50 %“ ist ohne geprüfte Fundstelle **unbelegt** und wird nicht
zitiert. BGH III ZR 97/89 (27.09.1990, Aufteilung Bau-/Gartenland im Außenbereich) nur als Trefferausschnitt gelesen,
**unsicher**. Ein höchstrichterliches Urteil mit einer Prozentzahl für Hinterland wurde nicht gefunden.

## 3 · Die DealPilot-Näherung (Stufe N)

- **Formel:** Wertansatz = Median der Punktwerte × Bodenrichtwert. Stand heute **27,5 %** aus **20 Ausschüssen**
  (BB, BW, BY, HE, NW), mittlere Hälfte 20 bis 32,6 %, Spanne 10 bis 50 %.
- **Gemessen (Leave-one-Ausschuss-out):** mittlerer Fehler 10,8 Prozentpunkte. Zum Vergleich: ohne Ansatz (0 €, so
  rechnete DealPilot bisher ohne Eingabe) 26,1 Pp, voller Bodenrichtwert 73,9 Pp.
- **Gegenprobe extern:** Die BMF-Anleitung zur Kaufpreisaufteilung nennt typisierend 25 % (s. u.), mitten in der Spanne.
- **Grenzen:** Die Streuung ist groß (10 bis 50 %); Zuschnitt, Zuwegung, Tiefe und Lage entscheiden. Deshalb immer
  „DealPilot-Näherung, eigene Angabe genauer“, mit Rechnung und Quellenzahl, und nur per Klick übernommen.
- Mindestens 8 Ausschüsse, sonst kein Wert. Spannen, Eurobeträge und Zukäufe gehen nicht ein.

Reihenfolge des Vorschlags (`lib/hinterland.js`): Teilfläche → Bodenrichtwert · Modul (Herford, Minden-Lübbecke) ·
amtlicher Punktwert, Tabelle oder Eurobetrag · Mitte der amtlichen Spanne (so benannt) · Näherung (mit dem Hinweis des
Ausschusses, wo er nur eine Regel ohne Zahl nennt) · ohne Bodenrichtwert kein Wert, Weg zum Ausschuss.

## 4 · BMF-Arbeitshilfe Kaufpreisaufteilung

Anleitung „KPA 2 – Anleitung zur Kaufpreisaufteilung – 2026“, Stand März 2026,
https://www.bundesfinanzministerium.de/Datenportal/Daten/frei-nutzbare-produkte/Anwendungen/Kaufpreisaufteilung-Grundstuecke/Kaufpreisaufteilung-Grundstuecke-Anleitung.pdf

- Ziffer 11 (S. 2): „In der Regel (Ausnahme vgl. zu Ziffern 13 und 14) ist hier die gesamte Größe des Grundstücks in m² anzugeben.“
- Ziffern 13/14 (S. 2): zweite Teilfläche mit eigenem Wert; übergroße Teilflächen „regelmäßig mit 25 Prozent des
  Bodenrichtwerts“; ohne veröffentlichte Größe bei EFH/ZFH hilfsweise 500 m². Beispiel a: bebaubare Hälfte „mit dem
  vollen Bodenwert“, Beispiel b: „Hinterland“-Fläche mit 25 %.
- Anhang II (S. 8): selbständig nutzbare Teilflächen im Sinne des § 41 sind beim Bodenwertverzinsungsbetrag nicht zu berücksichtigen.
- BFH IX R 26/19 (21.07.2020): die Arbeitshilfe bindet das Finanzgericht nicht (nur über Sekundärquellen gelesen).

**Befund und Korrektur (eindeutig):** DealPilot gab nur die Grundstücksfläche (Bauland) an die Arbeitshilfe, das
Hinterland fehlte ganz, der Bodenanteil fiel zu niedrig aus. Seit v6670 geht es als Fläche 2 / Wert 2 (KPA G20/K20):
Wert = eigener Wertansatz, sonst bei selbständig nutzbarer Teilfläche der Bodenrichtwert, sonst 25 % des BRW.

## 5 · Offene Fachfragen an Marcel

1. Garten/Hinterland ohne eigenen Ertrag wird weiter **nicht verzinst** (bisheriger Standard). § 41 und die
   BMF-Anleitung nennen ausdrücklich nur die **selbständig nutzbare** Teilfläche als nicht zu verzinsen. Soll
   unselbständiges hausnahes Gartenland mitverzinst werden? Nicht umgestellt, weil das Altbestand-Werte ändert.
2. Bruchteile der Fläche (Tiefenmodell): ein Knopf für die Aufteilung Vorder-/Hinterland aus der Grundstückstiefe ist
   nicht gebaut — die Tiefe liegt in der App nicht vor, und die Vorderlandtiefe ist je Ausschuss verschieden (35–45 m).
3. Spannen-Ausschüsse: Vorschlag ist die Mitte der Spanne. Lieber der Näherungswert, begrenzt auf die Spanne?
4. Lage-/Lärmabschlag in % trifft weiter das ganze Grundstück einschließlich Hinterland (so abgenommen, nur dokumentiert).
