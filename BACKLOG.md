# Backlog

**Reihenfolge = Priorität.** Der oberste offene Punkt wird bearbeitet.

Nach Abschluss wandert ein Punkt nach unten unter **Fertig**, mit Datum,
Commit-Hash und dem **Befund** — was war die Ursache, was wurde gemessen.
Dort **ohne** Nummer: Nummern sind Reihenfolge, kein Name. Die verbleibenden
Punkte werden fortlaufend neu durchnummeriert. Hängt etwas, kommt `**BLOCKIERT:**` mit einem Satz Begründung
direkt unter den Punkt — nicht kommentarlos liegenlassen.

## landing-claude-2: claude-chatgpt.html neu (Hero mit Laufband, Film läuft direkt, Blätterer), Beispiel anonymisiert · NUR STAGING, wartet auf Marcels Abnahme
- Staging 144311ecd. Ansehen: https://staging.dealpilot.immo/claude-chatgpt.html, Bilder `Dateien/Demos/landing-claude-seite-2026-12-10/`.
- **Nach der Abnahme (Prod):** Commits 2981588ae und 144311ecd per cherry-pick auf origin/main (rollout-prod nimmt sonst den ganzen Zweig), dann `medien/beispiele/` per scp auf Prod: `beispiel-haus.webp`, `beispiel-marktbericht.pdf`, `beispiel-investment-case.pdf`, alle `*-seite-N.webp` (14 und 27). Die alten `*westerfeld*`-Dateien auf Prod erst nach dem Pull entfernen (die alte Seite verweist bis dahin darauf).
- Offen zur Entscheidung: Lagekarte im Investment Case zeigt durch die geänderte Anschrift einen anderen Punkt in Bielefeld (Geocoder findet „Westerallee 146“ nicht), die Karte im Marktbericht den echten Ort ohne Straßennamen.

## ✓ landing-beispiele-2 + v7230: Film „Akquise mit Claude“, Beispielberichte Westerfeldstr. 146, Herford-Ansicht ersetzt, GeoMap nur im Quellenblock · FERTIG 09.12.2026, Prod main 69e7bdf5a
- Marcel 09.12.: abgenommen, „der Marktbericht Herford darf dann raus und gegen einen, der darunter steht, ausgetauscht werden“. Gruppe 03 auf claude-chatgpt.html zeigt den Beispielbericht statt der Herford-Ansicht (Datei assets/connector/marktbericht.webp bleibt), der Block darunter nur Haus und Investment Case.
- Befund GeoMap: „(GeoMap-Quartile)“ kam aus ValuationService (notes) in den Fließtext des Profi-Berichts. Behoben an der Quelle und in `satz()` von marktbericht-profi-daten.js (gilt auch für gespeicherte Berichte). Release-Zweig nur mit diesen Commits (cherry-pick auf origin/main), Sicherungen `*-20261209-1618-landing-beispiele`.

## Akquise-Übernahme: Hausgeld, Energieausweis-Felder, Portfolio-Stand (Befund Dreh 09.12.2026)
- `akquise_anlegen` übernimmt das Hausgeld aus Exposé/Quick-Check nicht, das Objekt hat danach keinen Score.
- Energieausweis eingelesen: Gültigkeit, Heizungsart, Baujahr der Heizung landen nicht in Feldern. Teilungserklärung liefert „1 Wohneinheit“.
- Am Objekt fehlt ein Feld „Hausgeld gesamt“ (nur umlagefähig / nicht umlagefähig), Claude muss aufteilen.
- `portfolio_lesen` zeigt den Stand der letzten App-Rechnung; ein neues Bestandsobjekt erscheint erst nach App-Öffnen und dort mit Score „offen“.
- `postfach` fand eine Unterlagen-Mail ohne Kennung nicht (Energieausweis/Teilungserklärung zu DP-3B145C).

## ✓ P-28 Partner-Cockpit: Reiterleiste wie die Objekt-Reiterleiste (Schrift, Icons, Farbe, Form) · FERTIG 09.12.2026, Staging c3e2d77b7 (nicht Prod)
**Befund:** Optik kam vom .tab der Haupt-Leiste (header.hdr + nav.tabs: 12,5 px, Icon 15 px in Textfarbe, 11/12 px, Scrollbalken). Jetzt Probe mit echten Klassen an der Stelle der Objekt-Leiste, nachgemessen Wert für Wert gleich bei 1280 und 390 px (nur Icons, wie Objekt). Bilder `Dateien/Demos/partner-tabbar-2026-12-09/`.
**Offen:** Abnahme durch Marcel (vor allem 390 px nur Icons mit Zahl am Icon), Prod mit dem nächsten gebündelten Rollout.

## ✓ Prod-Rollout release-1209 (v6550 bis v7180: Akquise im Connector, Quick-Check-Urteil, BelWertV/Erbbaurecht, Hinterland, Flurstück, Gewerke-Tipps, Stufe-3-Vorschau, Berichtsliste, gutachten.org nur Admin/Vorschau, OpenAI-Adresse als Einstellung) · FERTIG 09.12.2026, Prod 13e46fb58
**Befund:** Merge von staging 4bd709405 auf main, Hückelhoven 05370020 samt Mietableitungen, mietanker-pruefen, demo-hero-3d und checks-ideen (samt Script-Zeile in index.html, haus-check.html) wie main gehalten. Vorher drei auf staging rote Prüfer nachgezogen (v7180, kein Produktfehler): mcp-quickcheck (eingefrorene App-Referenz vor v7160), mb-berichtsliste und evalion (Gegenproben mit \n gegen CRLF der Windows-Arbeitskopie), rnd-gutachten-abgleich (Buster genau v7040). Keine Migration, kein Register, keine Videos. Backend, mb-Backend, PDF-Dienst neu gebaut. Journal „release-1209“.
**Offen:** detailgrad-pruefen rot wie schon auf Prod vorher (Experte 351 statt Soll 326, Abstand 25 unverändert, Altbefund). Akquise auf Prod nicht in Claude abgenommen. Hub 0.50.0 (Exposé-Zuordnung) wartet auf Marcels Ja in der Hub-Sitzung.

## ✓ v7170 Akquise: Postfach nur mit Investor-Linie, eigener Name bleibt, Angefragt erst nach dem Senden, Exposé-Quick-Check mit Annahmen · FERTIG 09.12.2026, Staging 043a549d2 (nicht Prod)
**Befund:** Marcels Entscheidungen vom 09.12. („1. ja investor … 2. ja 3. ja so machen … 5. ja“). (1) `AKQUISE_POSTFACH_MODUS` Vorgabe `investor` statt `immer` (Code und Staging-.env); Marcels Staging-Konto info@junker-immobilien.io trägt die Linie Investor schon über den Zusatz flow (gemessen, keine DB-Änderung). (2) Eigener Name (`users.name`, mindestens zwei Wörter) bleibt wie die eigene Mailadresse im Klartext (`eigeneNamenSetzen`), steht unter dem Gruß der Anfrage und als `absender_name`, Dritte bleiben `[Name n]`. (3) `akquise_anfragen` merkt nach dem Ja nur vor (Status Treffer, `daten.anfrage.freigegeben_am`, Karte „Anfrage freigegeben, noch nicht gesendet“) und liefert je Fall `gesendet_melden`: `akquise_vormerken` mit `angefragt`/`gesendet` und einem vom Server ausgestellten Einmal-Token, gebunden an genau diesen Fall, 30 Minuten. Erst dieser Aufruf setzt Angefragt. Schlägt das Senden fehl, bleibt der Fall Treffer. (4) `akquise_expose` nimmt fehlendes Hausgeld bzw. Bewirtschaftung und den Anteil nicht umlagefähig wie die App an (eine Stelle `grob.bewirtschaftungAnnehmen`, auch für Grobeinschätzung und Gegenprüfung), gekennzeichnet unter `quickcheck.annahmen`, `hausgeld_geschaetzt`. Hob die v6130-Regel „nichts angenommen“ auf (4 Punkte in `mcp-akquise-pruefen` nachgezogen). Nebenbei: `frontend-konstanten.json` und `pilot-hilfe-daten.js` waren seit v7150 veraltet (mcp-hilfe rot), neu erzeugt, Buster v7170.
**Offen:** Sammelanfrage mit Chrome einmal echt senden und `gesendet_melden` auslösen (mit Marcel). `mcp-quickcheck-pruefen` war schon vor v7170 rot (2 Punkte „Karte == App“, seit dem Urteilstext v7160). Prod.

## ✓ v7150 Akquise: Sammelanfrage mit einem Ja, eigene Mailadresse bleibt, Anzeigen aus Tabs, Exposé aus dem Hub-Postfach · FERTIG 09.12.2026, Staging c807ef9bf + 62c932da9 (nicht Prod)
- Marcel 09.12.: ein Ja für eine ganze Liste (`akquise_anfragen`, bis 10, Vorschau mit allen Texten und Kennungen). Eigene Anmeldeadresse wird nicht geschwärzt (`absender_mail`), Dritte immer. Grobeinschätzung nimmt Anzeigentext oder offene Tabs (Chrome-Erweiterung), Kennzeichen „aus Anzeige gelesen“. `akquise_expose` ordnet über Kennung und Zahlen zu, bei Unsicherheit Rückfrage `zuordnung_unklar` statt neuem Fall. Pilot-Tabelle: 4 Akquise-Werkzeuge (claude-pilot-pruefen wieder RC 0). Gegenprobe Kennung meldet ROT statt Abbruch.
- **Offen, Entscheidung Marcel:** Postfach-Zuordnung für alle (`AKQUISE_POSTFACH_MODUS=immer`, Vorgabe), nur mit Hub-Linie Investor (`investor`) oder nur mit einem Akquise-Paket (`merkmal`, Plan-Merkmal `akquise_postfach`)? Name im Anfrageformular auch im Klartext? Fall beim Ja schon „Angefragt“ (heute) oder erst nach dem Senden? Hub soll `betreff`/`text` mitschicken und `aufgabe_vorschlag` als Aufgabe anlegen (Vertrag 9f).

## ✓ v7160 Quick-Check: Urteil widerspricht der Score-Stufe nicht mehr · FERTIG 09.12.2026, Staging 232e37924 (nicht Prod)
**Befund:** „Objekt passt. Finanzierung prüfen“ stand neben KRITISCH (Score 25). Ursache v3081 (`qc-heuristik.js` empfehlung): bei erfüllter Lage-Rendite, Preis nicht über Markt und negativem Cashflow wird KRITISCH/PASS zu PRUEFEN, Kopf „Objekt passt“, Ton fest gelb, unabhängig vom Score. Jetzt Kopf „Finanzierung trägt nicht. Mit mehr Eigenkapital prüfen“, Ton und Farbklasse nach Stufe (unter 35 rot, sonst gelb), Ratschlag „Lage und Preis stimmen: …“. Rechnung und Eigenkapitalbedarf unverändert. App, Quick-Check-Fenster und Connector (gespiegelter Kern, Backend neu gebaut). Prüfer `marktvergleich-pruefen` 68 grün mit Gegenprobe gegen 7700a6164, score-ketten, buster-ebenen, einzelcheck, dhh, mcp-akquise-ablauf grün. Im Browser gemessen: Fenster lädt v7160, Score 25 → Ton bad, Score 40 → warn.
**Nicht nachgestellt:** „Dokumente einlesen beim ersten Klick kommt nicht“. Auf Staging bei 1280 beide Wege gemessen (Quick-Check-Kachel Exposé + Abrufen öffnet das Fenster beim ersten Klick, Dateiauswahl beim ersten Klick, Start › Unterlagen › Vermieten › Quick-Check füllt die Felder beim ersten Durchlauf). Das Häkchen „Inhalte meiner Belege und Unterlagen“ steht auf Staging an beiden Claude-Verbindungen schon an (Zugang 30 und 148). Es wird bei jeder neuen Zustimmung neu gesetzt (Vorgabe aus, v5930). Offen: genauer Klickweg von Marcel (App oder Claude, Staging oder Prod). Den Kopf `claude-pilot-pruefen` ist seit v7140 rot (Akquise-Werkzeuge ohne Eintrag in der Wissensbasis), nicht von hier.

## ✓ v7140 Akquise im Connector: Anfrage mit Kennung, Postfach-Zuordnung, Stadtgebiet, „Alle grob einschätzen“ · FERTIG 09.12.2026, Staging e4fa1d103 (nicht Prod)
**Befund:** Gegen die Demo `Dateien/Demos/akquise-ablauf-2026-12-08` fehlten „Alle grob einschätzen“, der Abschluss nach der Grobeinschätzung, „Unterlagen dazu hochladen“ im Quick-Check und der Hinweis im Postfach vor dem Einlesen. Die Postfach-Zuordnung lief nur über Ort bzw. PLZ und riet bei Gleichstand nicht, sagte aber auch nichts. **Gebaut:** Knopf „Alle N grob einschätzen“ (`grob_aufruf`, liest nur den 24-Stunden-Speicher, kein Abruf). Stadtgebiet aus der Anzeige („32049 Herford (Innenstadt)“ → „Lage angenommen: Stadtgebiet Innenstadt in Herford“, `parseAddr` ortsteil). `akquise_vormerken` (anfragen) liefert einen Anfrage-Entwurf mit Kennung DP-xxxxxx aus der pipeline_id, Senden mit der Chrome-Erweiterung erst nach dem Ja. Postfach ordnet auf dem Klartext vor der Schwärzung zu: Kennung = sicher, sonst Zahlen (Kaufpreis ±1,5 %, Wohnfläche ±3 %, Zimmer, PLZ/Ort, Objektart) mit Güte hoch/mittel, sonst Rückfrage mit Kandidaten, keine erfundene Prozentzahl. `akquise_expose` sucht die Kennung zuerst (neuer Parameter `betreff`). **Nachweis:** `mcp-akquise-ablauf-pruefen` 100 Punkte mit Gegenproben (Mutation Preis-Toleranz und Mindestzahl Merkmale rot), alle `tools/mcp-*-pruefen.mjs` und `immometrica-adresse-pruefen` RC 0. Staging: Grobeinschätzung Herford (Innenstadt) über den Connector, Kennung, Zahlen-Treffer und Rückfrage im Container an den echten Funktionen. Kein ImmoMetrica-Abruf. Demo neu: `Dateien/Demos/akquise-ablauf-2026-12-09/` (1280, 390, dunkel). **Offen für Marcel:** Ja für eine ganze Liste von Anfragen? Eigene Mailadresse von der Schwärzung ausnehmen (sonst kann DealPilot sie nicht ins Formular geben)? Urteil „Objekt passt. Finanzierung prüfen“ neben KRITISCH (auf Staging wieder gesehen, Score 25)? Exposé-Quick-Check ohne Annahmen gegen Gegenprüfung mit Annahmen? Hub-Wünsche: bei Exposé-Eingang selbst `akquise_expose` mit Betreff und Mailtext aufrufen, Meldung an den Nutzer.

## ✓ v7130 Quick-Check fragt nach der Marktpreisindikation (Ja/Nein-Karte) · FERTIG 08.12.2026, Staging 425d000fd (nicht Prod)
**Befund:** Die Marktpreisindikation kam im Connector nur mit eingeschalteter Automatik oder auf Nachfrage im Chat. Jetzt liefert `quickcheck_auswertung` `mpi_frage` (nur mit Straße und Hausnummer, Objektart, Fläche, Baujahr, Kontingent als Zahl der Abrufe), das Fenster `quickcheck-v7130` zeigt Ja/Nein. Ja = Preisansage `marktpreis_ohne_objekt` und genau deren `naechster_aufruf` (Einmal-Token), danach `quickcheck_auswertung` mit `marktbericht_report_id` (nur der eigene Bericht, kein zweiter Abruf). Gemessen auf Staging (Testkonto): mit Anschrift „Das kostet 1 Abruf aus deinem Kontingent (10 Abrufe frei)“, ohne Straße nur der Hinweis, Preisansage mit Token. Der kostenpflichtige Abruf selbst ist NICHT live gemessen (nur im Prüfer mit Stub).
**Offen:** Ja-Knopf einmal echt in Claude bzw. ChatGPT klicken (Kontingent des Testkontos). Die Bestätigungsfrage der Preisansage (`bestaetigung.js`) enthält „—“ (Altbestand, nicht von hier).

## ✓ v7120 Akquise-Ablauf im Connector: Grobeinschätzung, Vormerken, Gegenprüfung, Pipeline „Angefragt“ · FERTIG 08.12.2026, Staging 3c4f43722 (nicht Prod)
**Befund:** Nach der Demo `Dateien/Demos/akquise-ablauf-2026-12-08` und Marcels Entscheidungen vom 08.12.: `akquise_grobeinschaetzung` (bis 10 Anzeigen, echter Quick-Check, Score, Urteil, Zielkaufpreis, keine Offerte, Ortskern-Satz ohne Straße, Hausgeld wie autoHg der App über gespiegelte `hausgeld-engine.js`/`bwk-profil.js`), `akquise_vormerken` (spannend/nicht spannend mit Rückfrage, `angefragt: true` nach dem echten Absenden), `akquise_gegenpruefung` (Anzeige gegen Exposé neu/geändert, Score vorher und nachher mit denselben Vorgaben, Offerte nur aus `offerte.js`), `akquise_expose` mit `einlesen_vorgang` (Hochlade-Link, Schwärzung auf dem Server), Pipeline „Angefragt“ und umbrechende Spalten, Regel (20) mit Chrome-Erweiterung, geführter Ablauf `akquise_anzeigen_pruefen`, Skill. Gemessen auf Staging im Container über den echten RPC (Testkonto video-demo): drei Karten 21/25/14 Kritisch, Ortskern nur an A und C, kein „offerte“ im JSON, vormerken → Treffer, angefragt → „Angefragt“, Exposé → „Exposé erhalten“, Gegenprüfung „3 Angaben neu, 2 geändert“, Offerte null mit Grund. Testfall danach verworfen. Fotos `Dateien/Demos/akquise-ablauf-2026-12-08/echt/` (1280/390, hell/dunkel, keine waagrechte Rolle). Prüfer `tools/mcp-akquise-ablauf-pruefen.mjs` 50 Punkte grün.
**Offen:** (1) Einmal echt in Claude mit der Chrome-Erweiterung: Anzeige öffnen, Anfrage zeigen, Ja, senden. (2) `akquise_expose` rechnet im Fall ohne Schätzung (für den Quick-Check fehlen Angaben, Ring leer), die Gegenprüfung mit Schätzung: Marcel entscheidet, ob der Fall dieselbe Annahme zeigen soll. (3) Prod. (4) Browser-Schwärz-Fenster bleibt das spätere Kanzlei-Paket.

## ✓ v7110 OpenAI-Adresse als Einstellung (EU-Datenresidenz vorbereitet) · FERTIG 08.12.2026, Staging df696d404 (nicht Prod)
**Befund:** 11 Stellen hatten fest `api.openai.com`, kein EU-Endpunkt. Jetzt `kiSchluessel.openaiUrl(pfad, eigener)`: mit `OPENAI_BASE_URL` geht nur unser Server-Schlüssel an die EU-Adresse, ein eigener Kundenschlüssel bleibt auf der Standardadresse (gehört zu seinem Projekt). Realtime leitet wss ab, mb-Backend liest dieselbe Einstellung. ki-deckel-pruefen erkennt die neue Aufrufform (GRÜN). Im Staging-Container 5/5 Fälle der Adresswahl richtig, Einstellung leer, also unverändert.
**Offen:** (1) Marcel fragt beim OpenAI-Vertrieb die EU-Datenresidenz an (Text 08.12. im Chat). (2) Neues Projekt Region Europe, Schlüssel von Marcel in die .env (OPENAI_API_KEY und OPENAI_BASE_URL=https://eu.api.openai.com/v1), dann jede KI-Funktion auf Staging einmal echt durchmessen. (3) Datenschutzerklärung und AVV-Seite nachziehen (OpenAI Ireland, Responses API, EU). (4) Prod.

## ✓ v7070 bis v7100 BelWertV im Erbbaurecht (Auslegung zu § 21), Bankfassung selbst genutzt, Gutachten-Zahlungsstand · FERTIG 08.12.2026, Staging 1b067c7fa / 1b94e4f74 / 941b1bfc4 / 19cbe4883 / f91719c7f (nicht Prod)
**Befund:** Bericht 705 (EFH im Erbbaurecht) hatte einen Beleihungswert über dem Sachwert des Berichts, weil der volle Bodenwert stand. Nach der Recherche (Dateien/Konzepte/BelWertV-Recherche-2026-12-08.md Abschnitt 6) rechnet der Kern Volleigentum minus drei Abschläge, den Erbbauzins je nach Bestehenbleiben vom Wert oder als Vorlast. Habighorst gemessen: 396.000 → 357.000 (v7070) → 322.000 / 342.000 € (v7100).
**Offen:** (1) Höhe des Vermietungsabzugs § 4 Abs. 2 Satz 2 belegen. (2) Volksbank-PDFs Habighorst neu erzeugen. (3) Prod.

## ✓ v7040 rnd-gutachten-1: RND-Kern gegen fertige Gutachten (Maßstab), Ersteinschätzungen nur Vergleich · FERTIG 08.12.2026, Staging 4bfd6bad9 (nicht Prod)
**Befund:** Die Partner-API (Form API 0.2.0, gemessen an 26DP04227/26DP04229/26DP04190 in der Testumgebung) liefert zu einem beauftragten Gutachten KEIN Ergebnis: nur `status` ordered und `customerStatus` (ordered → appraisalInProgress → appraisalSent), `result` ist laut Vertrag nur die Lite-Spanne, kein Webhook, kein Dokument-Download, Liste 501. Das PDF kommt per Mail an Junker Solution. Deshalb: Admin › Gutachtenaufträge „Stand abrufen“ und „Ergebnis eintragen“ (RND, GND, Punkte, Stichtag, Baujahr, Verfahren, nur Zahlen) → `gutachter_anfragen.ergebnis.gutachten`, Kern beim Eintragen und mit den Eckdaten des Gutachtens in `kern` (keine Migration). Beauftragung hält seit v7040 Eingaben (ohne Person) und Kern fest. `rnd-partner-abgleich.mjs` zwei Teile (Maßstab/Vergleich), Zerlegung Eingaben/Verfahren, Vorschlag erst ab 20 echten je Gruppe, `--als-pruefall`. Kachel „Kern gegen Gutachten“. Prüfer `rnd-gutachten-abgleich-pruefen.mjs` 49/49, evalion-pruefen 143/143, rnd-kerne und rnd-gutachten-test grün.
**Offen:** (1) Marcel trägt jedes fertige Gutachten im Admin ein (bis der Partner das Ergebnis per API liefert). (2) Frage an den Partner: RND/GND/Punkte/Stichtag des fertigen Gutachtens per API oder Webhook? (3) Admin-Ansicht im Browser abnehmen. (4) Prod mit dem gutachten.org-Paket.

## ✓ v6980 / v6980a gutachten.org: Zahlungsart wählbar (Vorkasse über den Partner / Nach Erhalt), Strecke im Boarding-Rahmen · FERTIG 08.12.2026, Staging 8e9cd6ef2 / 43473a27b (nicht Prod)
**Befund:** Die Partner-API liefert bei Vorkasse KEINEN Zahlungslink (gemessen 26DP04230/26DP04231: `awaitingPayment` / `paymentOutstanding`, nur „view“); den Link schickt der Partner per Mail an den Anfragenden. Deshalb ist bei Vorkasse der Kunde der Anfragende, nur dann. Schalter `GUTACHTEN_VORKASSE_AKTIV` Standard AUS. Strecke (beide Fenster) im Boarding-Rahmen. evalion-pruefen 143/143, Browser-Messung 1280/390 hell/dunkel grün (wissen 08.12. „gutachten-zahlung-1“).
**Offen:** (1) Marcel: wer rechnet bei Vorkasse ab, zu welchem Preis (Partner direkt, nicht Junker Immobilien)? (2) Postfach auf Zahlungslink zu 26DP04230/26DP04231 prüfen, Testzahlung, dann Folgestatus messen. (3) Frage an den Partner (paymentUrl in der API, abweichender Zahler, Folgestatus/Webhook, Testzahlungsdaten) steht in wissen 08.12. (4) Abnahme der neuen Fensteroptik, dann Prod.

## ✓ v6910 gutachten.org: RND der Ersteinschätzung = Mitte der Spanne (Marcel 08.12.2026) · FERTIG 08.12.2026, Staging 8f45d2864 (nicht Prod)
**Befund:** Seit Partner-API 0.2.0 kommt nur die Spanne (kein Mittelwert); v6900 nahm die Untergrenze, auf die der Partner seine AfA stützt. Marcel: es gilt die Mitte. `evalionClient.ergebnisNormal` rechnet jetzt (Unter + Ober) / 2, kaufmännisch auf ganze Jahre gerundet; alter Mittelwert bleibt, wo gespeichert. Anzeige „35 Jahre, Mitte der Spanne 33 bis 37“, AfA 2,86 %, getrennt „gutachten.org rechnet mit der Untergrenze: 3,03 %“. Gemessen auf Staging (Headless, info@, nur lesend): 26DP04224 → 35 / 2,86 %, 26DP04225 → 20 / 5,00 %. evalion-pruefen 126/126, Gegenprobe Untergrenze 8 rot.
**Offen:** Marcels Abnahme, dann Prod.

## ✓ v6900 bis v6900b gutachten.org: RND-Strecke Sachsenstraße 18 und Westerfeldstr. 140 auf Staging durchgespielt, Partner-API 0.2.0, Formular-Revision 2026-12-01.2 · FERTIG 08.12.2026, Staging 3c0eae17b / b09117519 / 8e4aefacd (nicht Prod)
**Befund:** Ein Eingabefeld zum Abschalten der Kunden-Mail steht weder im Vertrag 0.2.0 noch in den Formularen (additionalProperties: false); die Antwort meldet `customerEmailWillBeSentByEvalion: true` (26DP04224, 26DP04225). Deshalb nichts eingebaut, nur je Anfrage festgehalten (`ergebnis.kunden_mail`), Frage an den Partner in wissen 08.12. Ersteinschätzung 26DP04224 (33 bis 37 J.) und 26DP04225 (18 bis 22 J.), Aufträge 26DP04229 (1.150 €) und 26DP04227 (1.383 €) `ordered`, Zahlung auf Rechnung (kein Stripe-Schritt). Behoben: kein Mittelwert mehr in 0.2.0 (UI hing an `finalAverageRUL`, jetzt Untergrenze der Spanne), bedingte Pflicht im obersten `schema.allOf` nicht erkannt (Partner lehnte Sachsenstraße ab: Energieklasse), Reiter „Objekt“ fehlte und Geokodierungsfelder standen als leere Eingaben da, Liste ohne Jahreszahl. evalion-pruefen 117/117 mit Gegenproben. Schalter `GUTACHTEN_BEAUFTRAGUNG_AKTIV` auf Staging wieder false. Offen: Feldname beim Partner, Marcel entscheidet Untergrenze oder Mitte der Spanne.

## ✓ v6970 / v6970a stufenkarten-kompakt-1: Stufenkarten unter „Marktbericht abrufen“ als Segment-Leiste · FERTIG 08.12.2026, Staging a04e5f637 / d47e28aac (nicht Prod)
**Befund:** Die Karten mit Abriss (v6680c) waren 206 bis 234 px hoch (1280) bzw. 406 bis 444 px (390): Beschreibungssatz 34 px, Abriss-Fuß 38 px, Pillenblock mit eigener Überschrift 56 bis 85 px, alle drei Karten auf die Höhe von Stufe 3 gestreckt. Zwei Demos (Segment-Leiste 77 px, halbe Karten 125 bis 133 px), gebaut die Leiste: 77 px am Desktop, 174 px am Handy (eine Zeile je Stufe), Satz und Art im title. A/B per `dp_sk_variante` schaltbar. Bilder `Dateien/Demos/stufenkarten-kompakt-2026-12-08/`.
**Offen:** Marcels Abnahme, dann Prod.

## ✓ v6950 Habighorst-Durchgang: Gewerke nach Anlage 4, Grundstück/Hinterland/Erbbau, Bericht 704, BelWertV bei Eigennutzung und Erbbaurecht · FERTIG 08.12.2026, Staging 11e76c7e0 (nicht Prod)
**Befund:** „Alles Stufe 4“ ist nicht belegbar, Vorschlag gewogen 3,48 (Fenster 4, Heizung 5, Wand/Dach 3+4, Rest 3). Kein Hinterland: ein Flurstück 734 m² Wohnbaufläche (Kataster), Zone 700 m², UK gleicht aus. Bericht 704: 431.614 € (Stufe 4 statt 3,29, SWF 0,895 jetzt eigene Angabe Stufe E), Erbbaurecht 413.168 €. Fehler behoben: Profi-Bericht und Bank-Export rechneten selbst genutzte Häuser über den Ertragsweg (150.000 €) und deckelten im Erbbaurecht auf Volleigentum; jetzt § 4 Abs. 2 und Deckel auf den Erbbaurechtswert (703 → 373.000, 704 → 413.000 €). Prüfer beleihungswert-pruefen Block 16. Offen bei Marcel: Gewerke eintragen, SWF-Feld leeren, 734 m², Lüftungsanlage, Bodenwert im Erbbaurecht (wissen 08.12.).

## ✓ v6680 bis v6680d stufe3-vorschau-1 / stufenkarten-1: erwartete Qualität des Berichts Stufe 3 schon bei der Eingabe, Stufenkarten neu gestaltet · FERTIG 08.12.2026, Staging c8f48a9b6 / f65a6fbb8 / 1787cd207 (nicht Prod)
**Befund:** Es gab keinen Weg, die Qualität vor dem Abruf zu sehen; die Stufen standen nur im fertigen Bericht (Zins-Herkunft, Sachwertfaktor, Größenanpassung nur im Hinweistext). Gebaut: mb `POST /reports/stufe3-vorschau` (Nur-Wert-Lauf ohne Marktdatenabruf, ohne KI und Kontingent, Zwischenspeicher), `lib/stufe3_vorschau.js` liest die Stufen für Vorschau UND gespeicherten Bericht, Feld `flaeche.uk_herkunft`; im Reiter Objekt Stufenkarten (Variante A, Handy Leiste) mit „Erwartete Qualität“ in der Karte Stufe 3. Treffer gegen den Berichtsweg heute 150/150 Stufen an 15 Objekten. Prüfer `stufe3-vorschau-pruefen` 42/42, Messung `stufe3-vorschau-messen` 8/8 (Herford, Konstanz, Würzburg). Offen: Prod, Marcels Wahl A oder B.

## ✓ v6850 bis v6850b BelWertV: Beleihungswert indikativ mit Rechenweg je Verfahren (Kapitalisierungszins, Sicherheitsabschlag), im Profi-Bericht · FERTIG 08.12.2026, Staging f151a3fde / 777e77a3a / 7b1704da0 (nicht Prod)
**Befund:** Der Kern rechnete im Wesentlichen nach dem Wortlaut, zeigte aber keinen Rechenweg und war nur im Bank-Export und im Haus-Check sichtbar, nicht im Marktbericht Stufe 3. Falsch waren: Mindest-Instandhaltung (Anlage 1) auf HK mit Baunebenkosten, Außenanlagen-Grenze (§ 16 Abs. 1 Satz 4) vom schon gekürzten Herstellungswert. Marcels Annahmen „Anlage 3 Wohnen 5,0 %“ und „§ 24 Marktwertabschlag“ stammen aus der Fassung 2006 bzw. treffen nicht zu (Mindestsatz § 12 Abs. 4, geltend 5,5/6,5 %). Jetzt: Rechenweg mit Fundstellen im Profi-Bericht (Web und Server-PDF, pdf-dienst-Freigabe für den POST), Zinssatz- und Abschlagstext, Kundentext ohne – und ;, jahreswerte `belwertv_verordnung`. Prüfer `beleihungswert-pruefen` 147 Werte (Rechenbeispiel nach Verordnung, Gegenproben G1 bis G7). Gemessen Bericht 598 (94.000 €) und 692 (338.000 €). Details wissen 08.12. „v6850“, Recherche `Dateien/Konzepte/BelWertV-Recherche-2026-12-08.md`.
**Offen:** Prod (mb-backend und pdf-dienst neu bauen, falls dort vorhanden). Marcels Fachfragen (Recherche Abschnitt 5). Bank-Export-Ansicht nicht im Browser nachgemessen.

## ✓ v6790 Erbbaurecht: keine Vorgabe 3,5 % für den angemessenen Erbbauzinssatz, Entschädigung zwei Drittel als Annahme · FERTIG 08.12.2026, Staging 9963efae5 (nicht Prod)
**Befund:** Kasten im Reiter Objekt und Zwilling im Marktbericht rechneten ohne eigene Angabe still mit 3,5 % „Marktmitte“; der Kommentar nannte zwei Drittel Entschädigung „gesetzliches Minimum für Wohnraum“ (§ 27 Abs. 2 ErbbauRG gilt nur bei Wohnversorgung minderbemittelter Kreise). Marcel 08.12.: 3,5 „nein“, 66,67 % „ja“. Jetzt: Satz aus Register oder eigener Angabe, hilfsweise Liegenschaftszins (ImmoWertA 50.1), sonst kein Wert und Weg zum Grundstücksmarktbericht; alte Berichte mit 3,5 nicht umgerechnet, Rechenweg sagt „gilt nicht mehr“. Betroffen auf Staging nur Habighorst 17 (Kasten mit Bericht unverändert, 3 % Herford). Prüfer wertermittlung B-ERB13 bis 20. Details wissen 08.12. „v6790“.
**Offen:** Marcel entscheidet, ob auch „hilfsweise Liegenschaftszins“ entfällt. Prod.

## ✓ v6670 bis v6670l hinterland-1: Hinterland nach dem Sachwertfaktor (boG), Art der Zusatzfläche, Knopf „berechnen“ mit DealPilot-Näherung, BMF Fläche 2 · FERTIG 08.12.2026, Staging 38bed762e … (nicht Prod)
Marcel 08.12.: „ja mach das alles so fertig … Näherung oder Formel … mit einem kleinen Knopf“. Recherche `Dateien/Konzepte/Hinterland-Naeherung-2026-12-08.md`, Kern `lib/hinterland.js` + `data/hinterland-ansaetze.json` (35 amtliche Einträge, Näherung 27,5 % aus 20 Ausschüssen, LOO 10,8 Pp), Prüfer `tools/hinterland-pruefen.mjs`, `wertermittlung-pruefen` B80. Prüfobjekt 2026-001 unverändert.
**Offen (Marcel):** Gartenland mitverzinsen? Spanne → Mitte oder Näherung? Tiefenaufteilung? Staging-Kopien 2026-001 „rentierlich ja“. Prod nach Marcels Blick (backend + mb-backend bauen).
## ✓ v6760 bis v6760b objekt-profi-1: Lage als Kacheln, Wertanker mit Übernehmen neben dem Feld und Stufe, Unterschiede zum Bericht als Karten · FERTIG 08.12.2026, Staging a0882ed68 / bb35e48af / 88788a9df (nicht Prod)

**Befund:** Lage stand als zwei Textkästen (Vermarktungsdauer roh „49.5 Tage“), der Knopf „als Verkehrswert übernehmen“ unter der Auswahl, die Stufe nur an der Auswahl, „Unterschied zum Bericht“ als Liste mit doppeltem Sachwertfaktor (Zahl im Namen), „Wert nach Sanierung“ ohne Erklärung, obwohl es nur in der Sanierungsfinanzierung rechnet (calc.js v1445).

**Gebaut:** Kacheln Makro, Mikro, Vermarktungsdauer, Bevölkerung (+ Preisentwicklung) mit Messbalken und „passt / ≠ Messung“; Wertfeld schmal, Knopf direkt daneben, Stufe unter dem Feld; Karussell vorher/nachher (Pfeile, Punkte, Tasten, Wischen); „Wert nach Sanierung“ nur mit Sanierungskosten, mit Satz. Demo und Bilder `Dateien/Demos/objekt-profi-2026-12-08/`, wissen 08.12. „objekt-profi-1“.

**Offen:** Marcel sieht an Habighorst 17 und Westerfeldstr. 146 an. Zu entscheiden: Preisentwicklung als fünfte Kachel, Karussell offen oder eingeklappt. Prod.

## ✓ v6720 gewerke-praxis-1: Standardstufe nach Gutachtenpraxis (ImmoWertA), Ableitung nach Baujahr, einstellbare Anteile, MFH-Texte, ohne ⓘ · FERTIG 08.12.2026, Staging 9823a6bf7 / bfdb28ca7 (nicht Prod)

**Befund (Recherche, Bericht `Dateien/Konzepte/Standardstufe-Gewerke-Recherche-2026-12-08.md`):** Der Kennwert entsteht je Gewerk, die Gesamtstufe ist Ergebnis (ImmoWertA zu Anlage 4, IV.(III).5; GA Bielefeld Gebäudestandardkennzahl). Die Jahreszahlen der Anlage 4 sind Wärmeschutz ihrer Zeit (IV.(III).5 a), die Ableitung kannte das Baujahr nicht. Das amtliche Beispiel teilt die Heizung 0,6/0,4, gleichmäßig allein trägt es nicht. MFH nur Stufe 3 bis 5, weil nicht zeitgemäße Merkmale dort über einen Abschlag gehen (IV.(III).3). Fernwärme stand mit 4 ohne Anhalt im Text.

**Gebaut:** Widerspruch über 0,5 Stufen im Rechenweg, Jahresregeln im EINEN Kern `ausstattung_stufen.js` (Bericht und Vorschlag), Fernwärme 3, Anteile `{ "3": 60, "4": 40 }` mit Prozentfeld in der Tafel, MFH-Texte III Nr. 2, ⓘ-Knopf entfernt (Überfahren mit Tipps an, Klick auf den Gewerk-Namen, am Handy Tippen auf „Standardstufe“). Prüfer B-GEW10 bis 13, gewerke-tipps-pruefen D, headless `tools/gewerke-praxis-browser.mjs`. Habighorst und 2026-001 unverändert (begründet im Bericht).

**Offen:** Marcel entscheidet Schiefer 4/5, Pellets, Widerspruch auch im Reiter, MFH-Select 3 bis 5. Prod.

## ✓ v6730 feld-erklaerungen-1: Erklärung beim Überfahren für jedes Eingabefeld (Objekt, Investition, Miete, Steuer, Finanzierung, Bewirtschaftung) · FERTIG 08.12.2026, Staging ace921ef9 / 28143574e (nicht Prod)

**Befund (gemessen, `tools/feld-erklaerungen-pruefen.mjs`):** 349 Eingabefelder in den Reitern s0 bis s5, davon zeigte die Hover-Hilfe (`feld-hilfe.js`) nur bei **130 (37 %)** eine Erklärung. Der Rest bekam nur Beschriftung, Platzhalter („Beispiel: 1.800“) oder „Pflicht für Stufe 3“. Drei Ursachen: Texte fehlten (Erbbauzins, Restlaufzeit, Hinterland, Flurstück …), feld-hilfe nahm in einem Feldkasten immer den Text des ERSTEN Feldes (Bankstand, Halter, Vollgeschosse unter „Anzahl Etagen“), und Felder ohne Feldkasten (Sanierungskacheln, Prognose-Zeilen mit vorhandenem Tooltip, Haken) hatten gar keine Hover-Hilfe.

**Gebaut:** EINE Datendatei `frontend/js/data/feld-erklaerungen.js` (195 Felder, eigener Text mit Rechtsgrundlage oder Verweis auf einen vorhandenen Tooltip, z. B. die Anlage-2-Texte `rnd.mod_*` für „modernisiert“), feld-hilfe erklärt das Feld unter der Maus, Label-title als Rückfall, am Handy Antippen der Beschriftung (kein preventDefault). Gewerke-Stufe bleibt bei gewerke-tipps.js. Nachher **325 von 349 (93 %)**, alle Pflicht-Reiter 100 %. `tooltip-content.js` tab3.marktmiete nannte einen Portalnamen, raus. Prüfer `tools/feld-erklaerungen-pruefen.mjs` (Abdeckung, Textregeln, Verdrahtung, Gegenproben), Browser `tools/feld-erklaerungen-browser.mjs` (Staging, Headless, schreibt nichts). Tabelle je Feld: `Dateien/Konzepte/Feld-Erklaerungen-Abdeckung-2026-12-08.md`, Bilder `Dateien/Demos/feld-erklaerungen-2026-12-08/`.

**Offen:** siehe „Feld-Erklärungen: Rest“ unter Offen. Marcel liest die Fachtexte gegen (Fachfragen im Rollout-Journal). Prod.

## ✓ v6690 / v6690a Marktberichte am Objekt kompakt: nur der jüngste in der Kopfzeile, Fenster „Alle Berichte“, Ausblenden statt Löschen · FERTIG 08.12.2026, Staging ceaeb608e / e70b21696 (nicht Prod)

**Befund:** Die v6640-Liste stand mit 11 Berichten und 6 Vorschlägen (581 px) in der Box „Marktbericht abrufen“. Jetzt steht in der Kopfzeile der Box nur der jüngste eingeblendete Bericht (Datum, Stufe, Wert, Ansehen, PDF, „Alle Berichte (n)“, bei Kapitalanlage „in Deal-Aktion →“), 1280 px in einer Zeile, 390 px darunter. „Alle Berichte“ öffnet in beiden Modi das Fenster „Marktberichte dieses Objekts“ (Boarding-Rahmen, nur Schließen/×/Esc) mit Ansehen, PDF, Werte übernehmen, Ausblenden, Vorschlägen und „Ausgeblendet“. Löschen = Ausblenden über den Merker `#_mb_ausgeblendet` am Objekt, ohne Backend, Kontingent und Übernahme unberührt, Rückgängig im Fenster. Deal-Aktion: ✕ blendet aus statt endgültig zu löschen. Prüfer `mb-berichtsliste-pruefen` 62 (5 neue Gegenproben). Headless Habighorst und DEMO-DT4 nachgemessen, DB vorher/nachher gleich.

**Offen:** Marcel testet (wissen 08.12. „v6690“). Zu entscheiden: endgültiges Löschen zusätzlich? Ausgeblendete auch aus der Verkehrswert-Auswahl und dem Verlauf nehmen? Prod.

## ✓ v6590 bis v6590g gewerke-tipps-1: Stufenbeschreibung je Gewerk, Mehrfachauswahl, Habighorst rechnet mit Standardstufe 4 · FERTIG 08.12.2026, Staging a49714b35 / c913d7ab4 / 759e58c24 (nicht Prod)

**Befund Habighorst 17 (2026-1132):** eingetragen Standardstufe 4, selbst eingeschätzt nur vier Gewerke (Innenwände 3, Decken 3, Technik 3, Heizung 5; der Auftrag nannte „alle leer außer Heizung“, die DB führt die drei 3er). Der Marktbericht füllte die übrigen fünf aus den Ausstattungsangaben (gedämmt → 3, Dachpfannen → 3, Dreifachverglasung → 4, Fliesen → 3, ein Bad + Gäste-WC → 3) und hatte damit neun von neun: die gewogene Stufe **3,29** überstimmte die eingetragene 4 still (NHK 1.074 statt 1.215 €/m² BGF, vorläufiger Sachwert 436.086 statt 480.210 €). Die „3“ sah Marcel im Übernahme-Fenster („Standardstufe (App: 4) · 3,29 gewogen aus den Bauteilen“) und im Sachwert-Rechenweg. Jetzt gilt die eingetragene Stufe, solange ein Gewerk nur abgeleitet ist; gewogen wird erst mit neun eigenen Angaben (Hinweis im Rechenweg). Nachgemessen im Nur-Wert-Lauf auf Staging: 1.215 €/m².

**Gebaut:** Tafel mit dem Wortlaut der Anlage 4 ImmoWertV III Nr. 1 je Gewerk und Stufe (EINE Quelle `frontend/js/data/gebaeudestandard-anlage4.js`), öffnet bei Tipps an beim Überfahren, am Handy per Tippen als Blatt; Klick setzt die Stufe; „Gemischt“ = Mehrfachauswahl mit gleichmäßiger Aufteilung (`ausst_anteile`, gerechnet in `nhk2010.gewogenerKennwert`). Prüfer `tools/gewerke-tipps-pruefen.mjs` (21), `wertermittlung-pruefen` B-GEW1 bis B-GEW9.

**Offen:** Marcel: neuen Stufe-3-Bericht für Habighorst abrufen (der gespeicherte Bericht 3805 zeigt noch 3,29), Fachentscheidungen im Rollout-Journal. Prod. **Falle für den nächsten Prod-Rollout:** v6590a hat Staging-only-Dateien (demo-hero-3d, checks-ideen, Hückelhoven 05370020 und Mietableitungen) auf staging neu eingecheckt, nachdem ein Merge von main sie gelöscht hatte; `rollout-prod` würde sie jetzt mit nach main nehmen. Vor dem Rollout wie bei release-1207h auf main wieder herausnehmen.

## ✓ v6640 / v6640a Berichte am Objekt im Reiter Objekt, Übernahme nach Rückfrage, Altbestand als Vorschlag · FERTIG 08.12.2026, Staging 0e17398d5 / 2fe358326 (nicht Prod)

**Befund:** Bericht 703 (Habighorst, 08.12.) war richtig zugeordnet (`object_snapshots.external_ref`), die Liste stand aber nur in der Deal-Aktion, die es im Modus „Selbst nutzen“ nicht gibt; 6 Altberichte der früheren Marktbericht-App ohne Objekt-ID. Jetzt Liste im Reiter Objekt, Vorschläge nur bei genau gleicher Anschrift (Zuordnen auf Klick), Übernahme-Fenster je neuem Stufe-3-Bericht (leere Felder vorgehakt, eigene nicht, Zins/Faktor nie). Prüfer `mb-berichtsliste-pruefen` 46 / live 49. Siehe `wissen/2026-12-08.md`.

**Offen:** Marcel prüft Habighorst und entscheidet Übernahme und Zuordnung selbst. Prod.

## ✓ v6610 / v6610a flurstueck-1: Gemarkung, Flur, Flurstück aus dem amtlichen Liegenschaftskataster, Hinterland im Bodenwert · FERTIG 08.12.2026, Staging 45f1aa724 / e0fc39a40 (nicht Prod)

**Befund:** Die drei Felder kamen nur aus dem Dokumentimport. Offene ALKIS-Dienste gibt es für NW, NI, BB, BE, HH, SN, TH, HE, MV, RP und BW (INSPIRE), nicht für BY, SL, HB, SH, ST. SN/MV/TH antworten auf EPSG:4326 leer, nur im Landessystem. Hinterland: die WGFZ-Umrechnung rechnete das 5-€-Hinterland mit, die Bodenwert-Zeile im Reiter Objekt ließ es weg und zeigte bei Häusern 0 € (MEA × Grundstück), Flurangaben erbten zwischen Objekten. **Gebaut:** `lib/flurstueck.js` + `/flurstueck`, Knopf und Automatik im Reiter Objekt (nur leere Felder, Herkunft, Liste weiterer Flurstücke, Flächenabgleich), die drei Hinterland-/Bodenwert-Fehler behoben. **Nachweis:** `flurstueck-pruefen` 40 + 5 Gegenproben, `--live`; `wertermittlung-pruefen` B79; headless auf Staging NW und SN. Einzelheiten `wissen/2026-12-08.md`.

**Offen aus v6610 (Marcel, Fachfragen):** Hinterland im Sachwert (vor oder nach dem Sachwertfaktor), Lage-/Lärmabschlag aufs Hinterland, Art der Zusatzfläche (Garten · selbständig nutzbar · verpachtet), Standard-Hinterlandwert, Hinterland in der BMF-Kaufpreisaufteilung, Kataster-Gemarkung als Rückfall für den Vergleichsfaktor. Prod nach Marcels Blick (Backend + mb-Backend bauen).

## ✓ v6580 Skill „DealPilot mit ViVi und Makler-Hub“, ViVi-Hinweis im Connector · FERTIG 08.12.2026, Staging 4518cb1f3 / 11f37db6a (nicht Prod)
Marcel 08.12.2026: „ist dort alles drin, der ViVi-MCP oder der Link, wie man es einrichtet, und dass er prüft, ob ViVi verbunden ist und es vorschlägt, und das auch mit dem Maklerhub?“ und „eine erklärung und den einstieg … und eine auflistung aller funktionen“. **Befund:** Skill prüfte nur die Werkzeugnamen im Chat, nicht das Konto, keine Anleitung mit Link, kein Hub, keine Funktionsliste. Im Connector kein Hinweis auf ViVi. **Gebaut:** SKILL.md mit Erklärung, Einstieg, Prüfung zu Beginn (`integrationen_status`), Vorschlag einmal, Buchen nur über den Connector ViVi, Makler-Hub, `referenz/einrichtung.md` und `referenz/funktionen.md` (alle 135 Werkzeuge). Name bleibt `dealpilot-vivi` (Hochladen ersetzt). `services/mcp/viviHinweis.js`: Satz in den instructions (einmal je Gespräch), `vivi_*` ohne Token mit Link. **Nachweis:** mcp-integrationen 114 (Vollständigkeit gegen tools/list, Adressen erreichbar), live 141, alle mcp-* grün, Staging 6580, 37 von 46 Konten ohne Token mit Hinweis. ZIP auch unter G:/Meine Ablage/DealPilot/App/Claude-Skill/. Details `wissen/2026-12-08.md`.

**Offen aus v6580:** Prod. Marcel lädt das ZIP in Claude neu hoch und probiert „was kann der Skill?“. Prompt `abrechnung_mit_vivi` (ChatGPT) noch ohne Kontoprüfung.

## ✓ v6560 Connector: Partner-Portal (Einladungen, Plätze und Team, Marke, Aufgaben, Meldungen) · FERTIG 08.12.2026, Staging 32d72ea15 / fc3df7851 (nicht Prod)
Marcel 08.12.2026: „das Partner Portal sollte auch im mcp abgebildet werden“. **Befund:** Im Connector lag seit v6520 nur das Cockpit, Einladen, Einladungen, Plätze und Team, Marke, Aufgaben und Meldungen fehlten. Bestand mit Datei:Zeile und Route je Funktion in `Dateien/MCP/BERICHT-partner-portal-mcp-2026-12-08.md`. **Neu** `services/mcp/partnerPortal.js`: lesen mit Ansicht `partner_einladungen`, `partner_plaetze`, `partner_marke`, `partner_aufgaben`, `partner_meldungen`, schreiben nur über das Bestätigungstor `partner_kunde_einladen` (Testadresse ohne Mailweg), `partner_einladung_widerrufen`, `partner_platz_zuweisen` (nur freie Plätze), `partner_aufgabe_anlegen`, `_erinnern`, `_abschliessen`, `partner_uebergabe_widerrufen`, `partner_meldungen_gelesen`. Bewusst nicht: alles mit Geld/Stripe, Platz entziehen, trennen, entfernen, Stufe/Rechte, Marke ändern, Team einladen. Ansicht `partner-v6560.html` mit Portal-Leiste im Cockpit. **Gemessen:** zwei Fallen im eigenen Prüfer (Tor entfernt `*` aus der Maske, Feld `kunde` wird von mcpSchwaerzen ersetzt), beide behoben. Prüfer `mcp-partner-portal-pruefen` 106 Punkte (mit Browser), live auf Staging alles grün (Einladung, Aufgabe, Übergabe, Meldungen, abgeräumt).

## ✓ v6570 Makler-Hub 0.49.0 im Connector: Vorschläge aus WhatsApp, Nachrichten, geführte Hub-Einrichtung mit eigener Ansicht · FERTIG 08.12.2026, Staging ee4d2b23b (nicht Prod)
Mitteilung der Hub-Sitzung 08.12.2026: Hub 0.49.0 liefert über den DealPilot-Weg für jede Linie alle Werkzeuge, neu Einrichtung (nur Admins) und Vorschläge aus WhatsApp. Auf Staging bauen, Prod erst nach Marcels Hub-Abnahme.
**Befund:** Gemessen an der Quelle des Hubs (Staging hat kein `HUB_MCP_SECRET`). Fünf schreibende Werkzeuge (`vorschlag_annehmen` trägt einen Termin ein, `vorschlag_ablehnen`, `einrichtung_auswahl`, `_eintragen`, `_abhaken`) tragen beim Hub weder lesend noch sendend und wären ohne Rückfrage gelaufen. Jetzt über das Einmal-Token-Tor, `einrichtung_umstellen` über das Vorhaben, WhatsApp-Entwürfe mit Token für `hub_entwurf_senden`, Passwörter vor dem Hub abgewiesen, sicherer Link durchgereicht. Im eigenen Prüfer gefunden: der Bereich `mail` in `auswahl` wurde als Mailadresse geschwärzt (`imap` → `[E-Mail n]`), behoben. Eigene Ansicht `ui://dealpilot/hub-v6570.html`. Einzelheiten `wissen/2026-12-08.md`.

**Offen aus v6570:** Prod nach Marcels Hub-Abnahme (nur Backend-Build). Marcel testet in Claude: „Zeig mir die Vorschläge aus WhatsApp“, eine freie Zeit anklicken (eine Rückfrage, dann Entwurf, Senden erst nach zweitem Ja), „Richte den Hub mit mir ein“ (Auswahlliste, Auswahl übernehmen), Passwort-Link anfordern und dort eintragen.

## ✓ v6550 Einrichtung komplett über den Connector: Detailgrad am Konto, Investorenset, Stammdaten, Ersteinrichtung · FERTIG 08.12.2026, Staging 8d42490fc (nicht Prod)
Marcel 07.12.2026: „die einrichtung soll über den mcp gehen … investoren set, die einstellungen, die man braucht, und auch welche stufe man abruft. Ob man Einsteiger, fortgeschritten oder Experte ist.“
**Befund:** Der Detailgrad lag nur im Browser, der Schritt Hilfe hatte im Connector keine Entsprechung, Name und Anschrift nur als Link. Die Marktbericht-Stufe ist keine Kontovorgabe (je Abruf, bis zum Detailgrad frei), deshalb nicht angefasst: der Detailgrad deckelt sie. **Gebaut:** `dp_detailgrad_zuletzt` in `vorgaben-sync.js KEYS` mit Nachzug (fehlt am Konto → Browserwert geht hoch, nie überschrieben), Connector-Werte (`mcp_gesetzt`) gewinnen auch beim Zusammenführen. `einrichtung_gefuehrt`/`einrichtung_speichern`: Schritt Detailgrad (Karten mit den Texten des Einrichtungsfensters, Partner-Deckel), Stammdaten für PDFs, Hilfe und Aussehen als Link (Aussehen bewusst je Gerät), Abschluss setzt „Ersteinrichtung erledigt“. Alles über das Tor mit alt und neu. `konto-stammdaten.js` führt einen Blob aus Claude (`mcp_angelegt`) zusammen. Ansicht `start-v6550`, `SERVER_VERSION` 6550. **Nachweis:** `mcp-einrichtung-pruefen` 188/188 (Abschnitt S mit Gegenproben), live 131/131, alle `mcp-*`, vorschau, buster, frontend-konstanten, rechenkerne RC 0. Staging headless mit Testkonto: Detailgrad über `/mcp` gesetzt → App zeigt Fortgeschritten bzw. Experte, Bestandsnutzer-Nachzug gemessen, Konto abgeräumt. Details `wissen/2026-12-08.md`.

**Offen aus v6550:** Prod (Backend neu bauen). Marcel in Claude selbst durchspielen („Richte DealPilot mit mir ein“, „Stell mich auf Experte“) und als Video-Szene vormerken.

## ✓ Prod-Rollout release-1207h (IRW Minden-Lübbecke, Vollgeschosse, v6450 Strategie, v6460 Mietpotenzial, v6470/v6490 Ablage, v6510 Mieterhöhungsschreiben, v6520 Partner-Cockpit, v6530, v6540, Videothek vid-1207f) · FERTIG 07.12.2026, Prod 6c948b8c3 / 32b564c2b
Merge von staging b8e5799a7 auf origin/main, Hückelhoven und Staging-Demos wie main, Mietableitungen nicht neu (nichts geändert). Migration 152 angewandt, PDF-Dienst neu gebaut, 5 Videos per scp (md5 gleich), Register 6.517. **Befund:** `dhh-pruefen` war seit v6510d blind (Abfrage jetzt im Kern `msFlaechePaare`), nachgezogen auf Kern-Verhalten mit Gegenprobe. Alle Prüfer RC 0 (31 mcp-Prüfer, irw mit Minden-Lübbecke und Vollgeschossen, ablage-ordner 48, mieterhoehung-schreiben 111, partner-kunden 170, vivi 430 u. a.). Prod nur lesend nachgemessen, keine Abnahme mit Testkonto.

## ✓ v6510d Mieterhöhung: Rückfrage und Brief fragen den Mietspiegel gleich, Absender Halter oder Profil · FERTIG 07.12.2026, Staging ac479172a / e995f5150 (nicht Prod)
**Befund:** Der Connector fragte die Mietspiegel-Route ohne die Merkmale am Objekt und mit der Wohnung als ganzem Objekt (`wfl_objekt` + Wohnungszahl, die Route teilte noch einmal): 2026-032 W1 als 9-m²-Wohnung, oben 10,50 statt 8,40 €/m², Rückfrage 654,00 € gegen Brief 604,80 €. Jetzt EINE Abbildung im Kern (`msMerkmalPaare`, `msFlaechePaare`, `msEinheitenZahl`), App und Backend rufen sie. Mitgefunden: `replace(',', '.')` machte aus zwei Zu-/Abschlagsmerkmalen eines (App und Connector seit v3880), jetzt nur bei Zahlen. Live vorher 0/7, nachher 7/7 und 7/7 gleich. Folge: die v6460-Zahlen waren zu hoch (Portfolio jetzt 19 Einheiten, +603,55 €/Monat statt 36, +3.511,15 €). Absender: Halter mit Anschrift aus den Mandanten vor dem Profil (Kern `briefAbsender`), Fenster „(aus Objekt)“ mit Umschalten, ohne Halteranschrift Hinweis und Profil, Connector `absender`. Hinweis „Abweichung“ entfernt. Prüfer neu `mietspiegel-gleichlauf-pruefen` 37 (+ live), `mieterhoehung-schreiben` 111, `mcp-mieterhoehung` 53, `mcp-mietpotenzial` 89, `mietpotenzial-pruefen` 352/352 RC 0.

**Offen aus v6510d:** Eigene Mietspiegelwerte am Objekt (`ms_unten/ms_mittel/ms_oben`), amtliche Mietpreisübersicht und Angebotsmiete nach Abschlag kennt nur die App (`potenzial.js objektVgl`), der Connector rechnet dort weiter mit der Route bzw. der eigenen Vergleichsmiete. Im Demokonto kommt das nicht vor. `markt_qm` (Angebotsmiete der Marktbewertung, nur Ziel bei Neuvermietung ohne Bremse) schickt nur die App mit. Prod: Backend und PDF-Dienst neu bauen.

## ✓ v6530 Kundenstände nie als eigene Objekte (partner-kunden-pruefen B/D) · FERTIG 07.12.2026, Staging c22da7721 (nicht Prod)
**Befund:** 11 rote Punkte, davon 4 echte Fehler aus dem Connector und der Ablage (v5900 bis v6370): die Anschrift eines Kundenstands blieb beim Partner im Connector im Klartext (zwei Kopien von `_eigeneAnschriften` ohne Ausschluss), der Connector-Start zählte Kundenstände mit, ImmoMetrica hielt Angebote wegen der kopierten `_immometrica_id` für „schon in DealPilot“, der Ablage-Vorschlag ordnete Dokumente Kundenständen zu. Der Rest Prüfer-Drift (Zeilennummern, gewollte Texte). Jetzt EINE Stelle `services/eigeneObjekte.js`, Ausnahmen als Vermerk `kundenstand-ok:`. Prod: 0 Kundenstände, kein Hotfix nötig, mit dem nächsten Rollout. Details `wissen/2026-12-07.md`.

## ✓ v6520 Connector: Partner-Cockpit mit Ansicht, Anmerkung, Rückmeldung, Objekt übergeben · FERTIG 07.12.2026, Staging 592393dc2 / b83e8e48c (nicht Prod)
Marcel 07.12.2026: „Du darfst das Partner-Cockpit auch im MCP abbilden, auch alles, was Sinn macht, visuell.“ Neu `partner_cockpit` und `partner_kunde` mit Ansicht (Plätze, Kunden als Karten mit Score-Ring je Objekt, Stände, Anmerkungen, Aufgaben, Freigaben, Übergaben), `partner_anmerkung_schreiben`, `partner_rueckmeldung_senden`, `partner_objekt_uebergeben` nur über das Bestätigungstor und die vorhandenen Dienste. Nur Partner-Paket bzw. Berater im Team, fremde Kunden/Stände/Objekte 404. Kunden nur als „Kunde n“, keine Namen, E-Mails, Kundennummern, Straßen an den Chat. **Befund Staging:** Straße im Vorschlag einer Anmerkung kam durch, behoben in v6520a. Prüfer `mcp-partner-pruefen` 75 und `.live.cjs`, alle `mcp-*` RC 0. Details `wissen/2026-12-07.md`.

**Offen aus v6520:** `?zu=partner` im angemeldeten Browser abnehmen. `partner-kunden-pruefen` B und D waren schon vorher rot (nicht aus v6520). Behoben in v6530.

## ✓ v6510 Mieterhöhungsschreiben: Mieterhöhungsverlangen § 558a BGB als PDF, App und Connector · FERTIG 07.12.2026, Staging (nicht Prod)
Marcel 07.12.2026: „ja“ zum eigenen Paket. App: Knopf „Mieterhöhungsschreiben“ in der Mietleiter je Wohnung (Fenster: Mittelwert als Vorgabe oder oberer Spannenwert, Zugang, Mietername nur in der App), PDF im Dokumentdesign (Brief, Zustimmungserklärung, Prüfblatt „nicht mitsenden“), Ablage Mietverträge/Mieterhöhung. Connector: `mieterhoehung_schreiben` (Tor, Versionsbindung, Absender vorab geprüft, Name nie an den Chat, Link in DealPilot), Knopf „Schreiben erstellen“ in der Ansicht Mietpotenzial. Kern: `fristen558b`, `verlangen558` (Sperrfrist auf den Tag, 15 Monate, Kappung über die Liste), `letzteAenderung`. Befund: die Rückfrage (Mietspiegel-Route des Backends) und der Brief (Mietspiegel-Feld der Wohnung in der App) rechnen an 2026-032 Whg. 1 verschieden (oben 654,00 gegen 604,80 €, Mittel 8,01 gegen 6,95 €/m²). Der Connector meldet jetzt den Betrag des Schreibens und die Abweichung. Ursache offen (siehe unten). Prüfer `mieterhoehung-schreiben-pruefen` 93, live am Demokonto grün. Paketnummer v6480 war vergeben (vollgeschosse-feld), deshalb v6510.

**Offen aus v6510 (Entscheidung bzw. Messung):**
- ~~Mietspiegel-Route des Connectors (`mieterhoehung.js _vglJe`, ohne Merkmale/Lage/Straße) und Mietspiegel-Feld der App (`potenzial.js msWerteFuer` mit Merkmalen) liefern für dieselbe Wohnung andere Werte. Trifft auch die Ansicht Mietpotenzial (v6460, „Vorsichtig (Mittelwert)“). Angleichen: Backend mit denselben Merkmalen fragen.~~ Erledigt in v6510d (ac479172a).
- Prod: neben Backend auch den PDF-Dienst neu bauen (Art `dok_mieterhoehung`), sonst lehnt der Dienst die Art ab.

## ✓ v6460 Connector: Mietpotenzial je Einheit und im Portfolio, Übernehmen über das Bestätigungstor · FERTIG 07.12.2026, Staging 98989dec3 / e451e4ac3 (nicht Prod)
Marcel: „erst pro Objekt das Potenzial … die Einheiten, wenn es ein MFH ist, und dann … eine Liste … und das Richtige setzen.“ Neu `mietpotenzial_objekt` (Karte je Einheit, farbig, Summe, Investoren-Hochrechnung mit Mittelwert daneben) und `mietpotenzial_portfolio` (Bestand, Sortierung Potenzial/Termin, Filter jetzt möglich), gerechnet nur über `mieterhoehung.js rechnen()`. Übernehmen = `mieterhoehung_eintragen` über das Tor, eingetragen = vorgemerkt. Staging am Demokonto MFH 2026-039 gemessen (+215 €/Monat), Schreibtest zurückgesetzt. Offen: Mieterhöhungsverlangen § 558a als Brief kann die App nicht (eigenes Paket, wenn gewünscht). Details wissen/2026-12-07.md.

## ✓ Prod-Rollout release-1207g (ms-norddeich, marktvergleich-2, v6430 Connector-Hilfe, v6440 Pilot-Suchkern, Film-Skripte) · FERTIG 07.12.2026, Prod 81a30911d
Merge von staging c37de0ac2 auf origin/main, Hückelhoven und Staging-Demos wie main. Mietableitungen ohne Hückelhoven (135 Raster): miete behalten (Median 7,0 → 7,1, schlechter), regional/form unverändert. `_pruefsummen.json` neu geschrieben (CRLF-Falle, diesmal `hilfe-suche-kern.js`). Alle Prüfer RC 0, Register SOLL = IST 6.515, Norden 6,73 / Norddeich 7,60 Prod = Staging, Greifswald 6,67, Hückelhoven ohne Werte, `SERVER_VERSION` 6430, App lädt Pilot-Suchkern `v6440` und `qc-heuristik` `marktvergleich-2`, gold-audit RC 0. Einzelheiten Rollout-Journal release-1207g.

## ✓ v6440 Pilot (F1) sucht wie der Connector, EIN Suchkern hilfe-suche-kern.js · FERTIG 07.12.2026, Staging 59cf5f1c3 (nicht Prod)
Befund: Pilot und Connector hatten zwei Suchen. Im Piloten fanden Mietpreisbremse und Spekulationsfrist nichts, Kappungsgrenze traf die 15%-Grenze, keine Lernvideos, kein Glossar. Jetzt EIN Kern `frontend/js/hilfe-suche-kern.js` (Browser direkt, Backend gespiegelt über rechenkerne-spiegeln), Daten `pilot-hilfe-daten.js` aus frontend-konstanten.mjs, Pilot mit Glossar-Karte, Lernvideos mit Kapitel-Sprung, Atlas-Stationen, Rubriken, Ausblenden, Kompaktmodus und Support bleiben. Drei Korrekturen im Kern (Objekte löschen, Wetter, Preisfrage). Prüfer `pilot-pruefen` F (Gleichlauf über 56 Fragen mit und ohne Vorschau), `mcp-hilfe-pruefen` D, `tools/hilfe-fragen.mjs`, `tools/pilot-fachfragen-messen.mjs` (Bilder `Dateien/Demos/pilot-fachfragen-2026-12-07/`). Einzelheiten `wissen/2026-12-07.md` Abschnitt v6440. Rest: Marcel testet im Piloten, dann Prod.

## ✓ v6430 Connector: hilfe_suchen mit der ganzen Hilfe, Ansicht Hilfe, Fachfragen, Websuche nur für Daten von außen, Skill Buchhaltung mit ViVi · FERTIG 07.12.2026, Staging (nicht Prod)
Befund: hilfe_suchen las nur die 199 Abschnitte des Hilfe-Fensters, nicht Feld-Erklärungen, Claude-Einträge, Atlas, Glossar und Fragen der Website, Videothek. „Spekulationsfrist“ fand nichts, „Was kostet DealPilot?“ fand Zinsrisiko, keine Videos, keine Sprünge. Jetzt die Suche des Piloten über alle Quellen (`services/hilfeSuche.js`, gleich zu pilot-eins.js geprüft), Ansicht `hilfe-v6430` mit Quelle, Videos, Atlas, Werkzeug für die eigene Zahl, Anleitung (17) Websuche nur extern und gekennzeichnet, Skill Ablauf 6 Buchhaltung mit ViVi und Hilfe und Fachfragen, ZIP neu. Prüfer `mcp-hilfe-pruefen.mjs` (106 Punkte) und `.live.cjs`. Einzelheiten `wissen/2026-12-07.md` Abschnitt v6430. Rest: in Claude und ChatGPT selbst abnehmen (Filmfragen dort).

## ✓ Prod-Rollout release-1207f (marktvergleich-1/1a, v6410/v6410a, v6420 GModG, Mietspiegel Emden/Aurich/Norden/Nordenham, Raster Nordhorn, Runde 2 offen) · FERTIG 07.12.2026, Prod 1c8754905
Merge von staging 6374fd059 auf origin/main, Hückelhoven und Staging-Demos wie main. Mietableitungen ohne Hückelhoven: miete behalten (n 243, neue Fassung schlechter), regional/form übernommen. Alle Prüfer RC 0, Register SOLL = IST 6.515, Miete der fünf neuen Orte Prod = Staging, Greifswald 6,67 unverändert. Journal „release-1207f“. Rest: Connector-Objektfragen nicht in Claude/ChatGPT auf Prod abgenommen, Hückelhoven wartet auf Marcel.

## ✓ v6420 GModG statt GEG, Energieausweis gültig bis, Skill um die vier Objektfragen · FERTIG 07.12.2026, Staging d504bbcbe (nicht Prod)
Befund: § 72 GEG (Austauschpflicht Heizkessel) stand in der Risikoprüfung der Unterlagen, im KI-Prompt der Gesamtauswertung, in Besichtigung, Eigennutzer und der Landing-Checkliste als geltendes Recht. Belegt an der Verkündung BGBl. 2026 I Nr. 226 (Art. 1 Nr. 32, §§ 71 bis 73 gestrichen, in Kraft 29.07.2026), gesetze-im-internet.de war nicht erreichbar, Zweitquelle buzer.de. Gültig-bis und Wärmeerzeuger des Energieausweises wurden gelesen, aber nicht gespeichert: jetzt drei Felder, objekt_termine führt den Ablauf. Skill dealpilot-vivi und Pilot-Tabelle um die vier v6410-Werkzeuge. Einzelheiten wissen/2026-12-07.md.

## ✓ v6410 Connector: Verkauf und Exit, Termine und Fristen, Versicherungen, Energie je Objekt · FERTIG 07.12.2026, Staging f4bce00f4 (nicht Prod)
Befund: Die vier Lücken der Abdeckungsliste v6400 hatten kein Werkzeug. § 23 EStG lag nur im Browser-Kern (`ueberfuehrung-kern.js`), jetzt gespiegelt. Versicherungen haben keine Felder am Objekt, gelesen werden Belege, Unterlagen, Ablage. Am Demokonto zehn Objekte mit Wertangabe ohne Herkunft (v6410a: nie als Verkaufspreis). **Offen:** Abnahme in Claude/ChatGPT, § 72 GEG in `dokumentSchemas.js`, Gültig-bis des Energieausweises speichern.

## ✓ Prod-Rollout release-1207e (v6390/v6400 Connector-Ansichten, gemarkung-1, landing-connector-1, api-liste-1, api-auf-anfrage-1, datenschutz-chatgpt-1, Mietspiegel Runde 8) · FERTIG 07.12.2026, Prod dc5a46ce6
Befund: Merge von staging d6fb1b823 auf main, Hückelhoven 05370020 und Staging-Demos wie main. Mietableitungen ohne Hückelhoven neu (Raster 134 = Prod 120 + 14), alle drei Schritte übernommen, Form beta 0,5. Register Prod SOLL = IST 6.515. Caddy: `X-Api-Key` aus den Zugriffsprotokollen gestrichen (Caddy-Neustart nötig, Einzeldatei-Mount liest sonst die alte Datei). **Offen:** Hückelhoven (Marcel), staging 8a81cf70d (Mietspiegel offen Runde 2) kam nach dem Merge und ist nicht auf Prod.

## ✓ KI-Schlüssel für alle Pakete, Claude ab Investor auf der Landing, Prod-Rollout release-1207d (v6380 ki-frei-1, start-ki-1/1a, Mietspiegel Runde 7, Register-Ernte Jahrgänge) · FERTIG 07.12.2026, Staging e9532f7a6 + 07cb698cc + 0cd3999e9, Prod 04a7aef3b
Befund: Freischaltung über `vorschau_freigaben.fuer_alle` (Migration 151) wie mcp. Die MCP-Grenze ab Investor stand schon in Migration 146 und greift auf Prod (gemessen an `plans` und `mcpRechte.bereiche()`), die Landing sagte es nirgends. Mietableitungen auf dem Release-Baum ohne Hückelhoven neu, Form behalten. Register Prod SOLL = IST 6.352.

## ✓ Prod-Rollout der Staging-Pakete 06.12. (release-1207: chatgpt-1, v6220, v6240, v6250, v6260, v6270/v6280, v6290, v6300/a, v6310, v6340, v6360/b, v6370, dc-weiter-1, Mietspiegel Schwedt/Grevenbroich) · FERTIG 07.12.2026, Staging 09a68daeb + 79ad71d2e, Prod 0db98f193 + c0f45c3e8
Befund: per Merge auf main statt rollout-prod.ps1, Hückelhoven 05370020 und die Staging-Demos (checks-ideen, demo-hero-3d) bewusst draußen. Sieben Prüfer waren veraltet (dhh G/I/K2, claude-pilot, mcp-jahresabschluss, mcp-pruefen live, mcp-eingabe live), nicht die Pakete; nachgezogen. Migrationen 147–150 auf Prod, eigenes KI_SCHLUESSEL_GEHEIMNIS. Nachweis im Journal (projektanweisung-hauptapp.md, 07.12.2026). **Offen:** Hückelhoven (Marcel), Hub-Abnahme Makler mit echtem Secret auf Prod.

## ✓ Testreihe B in der App: Profi-PDF neuester Bericht, Felder erben nicht, BORIS-D-Schlüssel (v5840, v5840a) · FERTIG 03.12.2026, Staging 87481e940 + 0f9e5ea95, Prod 843345f31 + 217508df3

## → Testreihe B in der App: Rest (03.12.2026, Bericht Dateien/Fehler/testreihe-2026-12-03/REIHE-B-APP.md)
- Stufe-3-Kontingent Demo-Konto aufgebraucht: Berlin (Neukölln/Rudow) und Dresden in der App nachholen, sobald Marcel das Kontingent setzt
- Anlage V mit Belegen (v5800) im Browser abnehmen
- Einzelsicherung .dpkt: natives confirm (portfolio-export.js nachfragen) ins DealPilot-Modal

## → DealPilot für Claude (MCP): Rest (03.12.2026)
1. Marcels Prod-Konto in Admin › Vorschau auf die Freigabeliste, dann in claude.ai verbinden (`Dateien/MCP/ANLEITUNG.md`).
2. Datenschutzerklärung um den Abschnitt aus `Dateien/MCP/DATENSCHUTZ-ENTWURF.md` ergänzen (Marcel prüft, neue Fassung).
3. Plan für die Freigabe festlegen (Vorschau-Funktion 'mcp' ist heute Admin und Freigabeliste).
4. Optional: Test mit dem offiziellen MCP-Inspector gegen Staging.

## ✓ DealPilot für Claude: Remote-MCP-Server mit OAuth, 43 Werkzeugen und PDF (v5860, v5860a) · FERTIG 03.12.2026, Staging 6136882ab + f7d02b868, Prod b2133efdf + 161e71e7e
- **Befund:** Bot und Flow hatten die Werkzeuge schon (`agentWerkzeuge.js`), es fehlten Anmeldung, Transport und die Kanal-Regeln. `tools/mcp-pruefen.mjs` 43 + `--live` 93 Punkte grün.

## ✓ Messkabine: Darstellung und Kundentexte (v5850, messkabine-1) · FERTIG 03.12.2026, Staging 0c32e3e8d + af891141e, Prod 2a0e453fc
- Bericht `Dateien/Fehler/messkabine-2026-12-03/BERICHT.md`. Behoben:
  - Eingangsfenster „Schließen“ bei 390 px außerhalb
  - Markenleiste mit Kreuz in Ablage/Speicherort weg
  - Marktbericht-Pille dreizeilig und über dem Handy-Menü
  - DS2-Schild über dem Auswahlfeld
  - Bordkarte 7,5 px
  - „–“ und „;“ in 5 Kundentexten, „LTV: … %:“, „(V292-Pipeline)“

## → Messkabine: Rest (03.12.2026)
- [ ] „Sonstiges (ji_e)“ im BMF-Fenster: steht in `bmf-modal-v292.js` (Nicht anfassen), Marcel fragen
- [ ] Marktbericht-Pille liegt mittig über dem Inhalt, bis sie geöffnet wird. Vorschlag: Ecke, Kreuz oder Zusammenfalten nach 20 s (Optik, Demo zuerst)
- [ ] Score-Block unter 900 px Fensterhöhe zugeklappt starten (Menü sonst rund 90 px)
- [ ] Raster Objekt unter 420 px einspaltig (Auswahlfelder gekürzt, Höhen versetzt)
- [ ] DSCR-Spanne „1,0–1,2“ im Kern `dscr-engine.js`, nur mit `rechenkerne-spiegeln`
- [ ] Grenze je Datei: Einlesen „100 MB“ gegen Ablage „20,0 MB“ einheitlich benennen
- [ ] Kleinigkeiten: doppelter Knopf „Ändern“ / „E-Mail ändern“, Plan-Pille „Partner“ Kontrast 1,99

## → Testreihe A: Rest (03.12.2026, Bericht `Dateien/Fehler/testreihe-2026-12-03/REIHE-A.md`)
- ~~**Berlin Liegenschaftszins MFH:** Die Zuordnung Ortsteil → Gebietsgruppe fehlt, jedes Berliner MFH Stufe D.~~ **ERLEDIGT 03.12.2026 v5830** (Staging f2a69ff92, Prod c6eac27b4):
  - Tabelle 1 des Ausschusses (98 Ortsteile, Jahrgang 2025 und 2026 gleich) liegt in `lib/data/be-gebietsgruppen.json`.
  - Der Ortsteil kommt aus dem ALKIS-Ortsteildienst. BORIS-Berlin führt nur den Bezirk.
  - Gemessen an Sonnenallee, Rudow, Marzahn und Charlottenburg: Stufe A, 3,2 bis 3,6 %, auf Staging und Prod.
  - Prüfer `tools/be-gebietsgruppen-pruefen.mjs` (68 Punkte, mit `--live` 71).
  - Offen: Ein Haus mit Gewerbe rechnet weiter ohne Berliner Zins. Der Gewerbeanteil an der Miete liegt dem Bericht nicht vor.
- ~~**ViVi:** Der Rückweg liest Darlehensart und Tilgung von Darlehen II nicht.~~ **ERLEDIGT 03.12.2026 v5830:**
  - Darlehensart zurück, wo ViVi sie eindeutig sagt: Tilgungsersatz wird Tilgungsaussetzung, „(KfW)“ im Namen wird KfW.
  - Live gegen ViVi getestet (Staging, Demo-Zugang), danach wieder gelöscht.
  - **Stellplätze auf Hausebene bleiben ein Hinweis.** Das ist Marcels Entscheidung F19 vom 23.11.2026: nie eine eigene Nebeneinheit in ViVi.
  - Offen: Der Bausparvertrag geht weder hin noch zurück. ViVi führt ihn als eigene Finanzierung (`is_savings_plan`).
- ~~**Profi-PDF:** Der Bericht zeigt einen eigenen Deal-Score (76), die App am selben Objekt 30 bzw. 49.~~ **ERLEDIGT 03.12.2026 v5820** (Staging 5aa4e1688, Prod 86a14d5ab): Der Bericht las p.deal_score (eigener ScoringService des Marktberichts). Jetzt der gespeicherte App-Score, im Investor-Plan der Investor Deal Score. Browser-Abnahme am PDF offen (Staging abgemeldet).
- „Zensus 2022“ nach außen: Entscheidung bei Marcel, steht schon bei Testreihe B.

## ✓ Testreihe A: fünf MFH Nord/West, Stufe 3, eigene Angabe, ViVi (v5810, v5810a, v5810b) · FERTIG 03.12.2026, Staging 97b283cf2 + 8a5f9df5d + 1c86d44b5, Prod 4ce0b8f0c + f0f5353d4 + f9e8be366
- Hamburg: Der Zins nimmt den Stadtteil aus der LGV-Zone, Stufe A statt D.
- Düsseldorf: Kein Bodenrichtwert mehr aus Land- und Grünflächenzonen für Gebäude.
- Die Quellenzeile nennt den amtlichen Zins des Berichts.
- Hinweis nach Stufe 3 ohne Verfahren.
- ViVi Anlegen, Abgleich und Löschen geprüft, Testobjekte gelöscht.

## ✓ Testreihe B: fünf MFH Süd/Ost, Stufe 3 mit eigenen Werten (v5790, v5790a) · FERTIG 03.12.2026, Staging 1e1975bcf + d2d871eee, Prod c7be858b8 + c74a3a5fd

- Bericht: `Dateien/Fehler/testreihe-2026-12-03/REIHE-B.md`
- **Behoben:**
  - Eigener Sachwertfaktor beim MFH: wird nicht mehr still verworfen, der Bericht sagt es jetzt.
  - Mietspiegel-Interpolation in Frankfurt und Bonn.
  - BORIS fragt zuerst den Landesdienst des eigenen Landes.
- **Offen:**
  - App-Teil mit Login: Objekte anlegen, Profi-PDF, Anlage V in der App.
  - Lage-Feld für LZS und Mietspiegel in Frankfurt (`ref.lage` kommt nie an).
  - Zensus im KI-Text und in der Profi-Miettabelle.
  - Gedankenstrich im KI-Text.
  - Lageeinschätzung „Entwicklung rückläufig" in München, Stuttgart und Frankfurt.
  - Tarif 2027.

## ✓ ESt-Tarif je Jahr 2020 bis 2024 nachgetragen, Anlage V je Jahr geprüft (v5780) · FERTIG 03.12.2026
- Vorher rechneten alle Jahre vor 2025 mit dem Tarif 2025. Bericht: `Dateien/Fehler/steuer-jahre-2026-12-03.md`.
- **Offen:**
  - Tarif 2027 nach Verkündung nachtragen (Register fällig 22.12.2026).
  - Anlage V 2026 abschreiben, sobald der Vordruck erscheint (fällig 31.01.2027).
  - Anlage V-Sonstige und V-FeWo nur für 2025 vorhanden, von der App nicht abgebildet.

## → Funktionscheck Teil 2 (02.12.2026): Rest und Entscheidungen

Bericht `Dateien/Fehler/funktionscheck-2026-12-02/TEIL2.md`. Behoben und auf Prod: v5760, v5760a (Zinsbescheinigung gesperrt, Belege nicht in der Ablage, ZIP je Jahr, doppeltes Eingangsfenster).

- [x] Pauschale „Nicht umlagefähige Nebenkosten“ und Belege im selben Jahr doppelt. **Fertig 03.12.2026, v5800 (9e2650457) und v5800a (4ae780322), Prod 7f2cc1000 / 2d502a969** (Marcel 03.12.: „Lösung finden, dass es passt“): Belege ersetzen je Kostenart ihren Teil der Pauschale (Verwaltung Anlage-3-Teil bzw. ETW das ganze Hausgeld, Erhaltung über dem Plan gegen den Rest), Leerstand und Erbbauzins bleiben. 2026-1291: Gruppe 41.642 → 24.116 €. Prüfer `pauschale-belege-pruefen.mjs`.
- [x] Umlagefähige Belege ohne Umlage als Einnahme. **Fertig 03.12.2026, v5800 (9e2650457) und v5800a (4ae780322), Prod 7f2cc1000 / 2d502a969:** Grundsteuer/Versicherung gehen nach nk_umlf (Zeile 75), wenn das Objekt umlegt; die Umlagen (einnahmen_nk, Zeile 20) folgen nk_umlf; ein Beleg ersetzt die Umlage-Pauschale nur bis zu ihrer Höhe. **Offen:** Bestandsbuchungen vor v5800 (2026-1291: 6.162,50 € in betr_sonst) bleiben, wie sie sind.
- [ ] **Entscheidung Marcel:** umlagefähige Belege (Grundsteuer, Versicherung) als Werbungskosten ohne Umlage als Einnahme.
- [x] Wirtschaftsplan: Gesamtsumme umlagefähig gegen die gelesenen Positionen prüfen (9.240 statt 11.240 €). **Fertig 02.12.2026 v5770 (`26ffcd38a`, Prod `dc6bb7b7b`).**
- [x] ViVi: Küchenzuschlag geht ohne Hinweis nicht mit. **Fertig 02.12.2026 v5770: Vorschau und Hinweis.** **03.12.2026 v5800a: geht mit und kommt zurück** (amenity other „Küche“, kuecheMiete, kueche_miete / ze_kueche_monat). Live gegen ViVi gemessen (Staging, Testobjekt ETW, 30 € hin und zurück), Testprojekt in ViVi und Testobjekt danach gelöscht.
- [x] Co-Pilot: Steuerwerte je Jahr (Belegzinsen, Erhaltung aus Belegen) in den Kontext. **Fertig 02.12.2026 v5770 (`steuer_je_jahr`).**
- [x] „Seite verlassen?“ trotz „Gespeichert“. **Fertig 02.12.2026 v5770/v5770b (`10e30811a`).**
- [x] CSV, Excel-Export, .dpkt-Sicherung geprüft 02.12.2026, v5770c (`15b57b38a`): Excel ohne Darlehen II, CSV ohne Baujahr behoben; .dpkt vollständig, Import 404 Felder gleich.
- [ ] ViVi anlegen nicht ausgeführt (Abo-Limit Testkonto).
- [x] Die .dpkt trägt jetzt die Dateien der Ablage mit (Inhalt base64, Ordner, Steuerjahr), Grenze 50 MB, Import legt sie ins neue Objekt. **Fertig 03.12.2026, v5800 (9e2650457) und v5800a (4ae780322), Prod 7f2cc1000 / 2d502a969.** Prüfer `sicherung-ablage-pruefen.mjs` (an den echten Funktionen). **Staging-Abnahme im Browser offen** (kein angemeldeter Tab, Passwort gebe ich nicht ein).

## → Funktionscheck Teil 1 (MFH 16 WE, 02.12.2026): Rest und Entscheidungen
Bericht: `Dateien/Fehler/funktionscheck-2026-12-02/TEIL1.md`. Testobjekt Staging **2026-1217**. Behoben auf Staging und Prod: v5710 bis v5710f.
- **Entscheidung Marcel:**
  - **15-%-Grenze an der Pauschale 80/20.** Nach dem Reiter Investition liegt die Sanierung unter der Grenze (sofort abziehbar). Nach BMF (60 % Boden bei 490 €/m²) liegt sie darüber (anschaffungsnah). Vorschlag: Warnhinweis.
  - **Kopfkarte „Deutlich unter Markt“ (Angebotsindikation 1,555 Mio. €) gegen Stufe 3.** Der Ertragswert liegt bei 1,105 Mio. €, der Kaufpreis also 16,7 % darüber.
- **Behoben 02.12.2026 (v5740, v5740a, Staging und Prod):** Küche beim Nachreichen, BMF-Rohertrag inkl. Stellplätze, Hauskacheln „ohne Vergleich“/„laut Vertrag“ statt „ausgereizt“, Quick Boarding setzte umlagef auf 0, BK-Abrechnung bietet umlagefähige Kosten an, AfA-Erstjahr-State. Stufe-1-Zähler ist kein Fehler (Stufe 3 schon bezahlt).
- **Offen:**
  - 2026-1216 auf „Verloren“ setzen
  - Testkopie 2026-1290 (`55c87cf2`, „Fixtest Kopie Musterallee 16“) auf „Verloren“ setzen
  - Altbestand: Objekte aus dem Quick Boarding vor v5740a tragen umlagef 0 bei hg_ul > 0 (nur Warmmiete/Anlage-V-Zeilen). Ein Eintippen in der Bewirtschaftung gleicht es an, eine Reparatur beim Laden gibt es nicht
  - Nicht geprüft: Stufe 2, RND im Detail, Zielbild und Sanierung je Wohnung

## ✓ Investor Deal Score in der Seitenleiste mit allen Teilscores, je Plan, zuklappbar (v5730 + v5750) · FERTIG 02.12.2026, Staging 4999ce93d, Prod 7562fca3f + 6411f0c14
- Marcel hat v5730 abgenommen („der Score wird jetzt wieder richtig angezeigt“). v5750: Starter zeigt den DealPilot Score mit seinen fünf Bestandteilen (vorher leer), Investor/Pro/Partner den Investor Deal Score mit sechs Teilscores, Free die Demo. Klick oder Enter auf den Score-Kopf klappt zu (313 → 67 px), Merker `dp_score_zu`.
- 390 px nicht gemessen: unter 900 px trägt die Schiene den Score nicht (v3335).

## → MARCELS AUFTRAGSPAKET 02.12.2026 abends (Sprachnachricht, „lass dir Zeit, mach das in Ruhe“) — ZUERST
Wörtliche Vorlage steht in wissen/2026-12-02.md (Abschnitt „Auftragspaket abends“). Reihenfolge = Vorschlag.
1. **Checks-Demos als HTML-Dateien** (nicht nur Staging-Schalter): Ideen 1, 2, 3, 9 (und gern die übrigen) als eigenständige HTML-Ansicht zum Durchklicken, dazu **optisch andere Kartenideen** (mehrere Varianten der Deal-/Haus-Check-Karte). Felder je Check bewerten: was Sinn macht, was nicht. **Haus-Check-Bericht noch einmal prüfen** (Inhalt gegen Versprechen, Stufen, Texte). Marcel hat die Ideen NICHT für Prod freigegeben.
   - **02.12. abends erledigt:** Felder entschieden und auf Prod (3bf64809a, landing-dealcheck-hausgeld-1: Objektart, Wohnungen beim MFH, Hausgeld nicht umlagefähig, leer = Pauschale aus bwk-profil.js). Optik: 4 Ideen der bestehenden Karte als Demo in Dateien/Demos/checks-optik-2026-12-02/. ~~Marcel wählt.~~ Leerstand: Landing bleibt bei 1 % (Marcel, App-Wert kommt aus dem Investmentprofil).
   - **02.12. spät erledigt (Prod, Marcel „weiter“):** Kartendesign Glanz + Boarding-Freigabe, Vorbelegung per Link (junker-immobilien.io), Herkunft `quelle` bei Käufen, Idee 1 (Haus-Check ohne vorbelegtes Netto/EK/Grundstück, EK leer = sichtbare Annahme), Datenschutz 1.13 · main bis 80004a5bb.
   - **Offen:** v5690 (Herkunft beim Konto, `users.herkunft`, Admin „über junker“) liegt nur auf Staging, Prod nach Marcels OK plus Halbsatz Datenschutz. Ideen 3, 4–8, 10 bleiben Demo. Glanz-Score in der App: nur Demo `app-score.html`.
2. **App, Reiter Objekt:** *(ERLEDIGT 02.12.2026, Prod e972969ca…b45541920, Marcel „ja“. Vorher Staging v5650a/b/d: im Reiter nur „Nutzung · Vermieten · ändern“, „ändern“ öffnet das Nutzungs-Fenster im DealPilot-Design mit „aktuell“-Marke.)* Auswahl „Nutzung: Vermieten / Selbst nutzen“ im Reiter wirkt doppelt, weil das schon beim Anlegen eines neuen Objekts gefragt wird → klären, ob raus oder anders. Das **Modal beim Anlegen** (Vermieten/Selbst nutzen) ins DealPilot-Design bringen.
3. **Start-Arbeitsbereich in der App:** Beim Start statt leerem Objekt ein „Womit willst du starten?“ mit Schnellabsprüngen (neues Objekt, QuickBoarding, Datenaufnahme, Partner-Cockpit …). **10 Ideen als Mockups, so wie sie in der App im Tab aussähen.**
   **STAGING v5660 (02.12.2026), wartet auf Marcels Abnahme:** Start „Womit willst du starten?“ (js/startbereich.js), hell, Unterlagen hineinziehen → neues Objekt + Import, Schnellabsprünge, zuletzt bearbeitet, Aktionen › Start.
   **ERLEDIGT 02.12.2026, Prod 78ce35c4d (v5660, Marcel „können wir live stellen“):** Startbereich live, auf Prod nachgemessen (Aktionen › Start, Unterlagen hineinziehen, Schnellwege).
4. **Bestand › Objekt-Cockpit (Musterweg 7, Herford):** *(v5650a ist auf Prod. **v5670a (Staging, zur Abnahme):** EINE Leiste „Noch keine Pilot-Analyse · kein Marktbericht“ mit zwei Knöpfen, Kopf-Knopf und PDF-Schalter im Leerzustand aus, Jahresabgleich y 674 → 381. PDF-Schalter wirkt (alle PDF-Fassungen), Bausteine nach Ankauf/Bestand. Score-Springen 67/69 ERLEDIGT v5670/v5670b Prod (Marktbericht-Laden abwarten). Prozesskarte mit Kopf/Fuß ERLEDIGT v5670 Prod.)* *(früher: Staging v5650a zur Abnahme: Leer-Karte mit App-Knöpfen, Ursache: Knopf „Marktbericht abrufen“ nutzte dp-pa5-knopf, dessen Stil erst mit einer Analyse lädt.)* Oben „noch kein Marktbericht zu diesem Objekt“ und „noch keine Pilot-Analyse für dieses Objekt“ sehen schlecht aus → neu darstellen.
5. **Westerfeldstraße 146, Haus und Unterlagen › Originale aufbewahren › Speicher › Verwalten:** *(Stapelfehler ERLEDIGT 02.12.2026 v5650, Prod: „verwalten“ hebt die Einstellungen über das Fenster, aus dem geklickt wurde, oabi-ov z 10001 → Einstellungen 10011; Schließen führt zurück. Offen bleibt der Umbau zur Ablage.)* Das Modal öffnet sich HINTER dem Modal „Belege, Unterlagen und Rechnungen“ (Stapelfehler). Neu: Dokumentenverwaltung nicht in den Einstellungen, sondern als eigener Reiter „Ablage“ im Modal Belege/Unterlagen/Rechnungen. Ordnerbaum wie im Windows-Explorer, neue Ordner anlegen, Dateien zuordnen. Oder Belege einlesen zusätzlich aus den Einstellungen erreichbar.
   **STAGING v5660b–d, wartet auf Abnahme:** Reiter „Ablage“ und „Speicherort“ im Fenster (js/ablage-explorer.js): Ordnerbaum, eigene Ordner (_ablage_ordner), Verschieben/Zuordnen, Bank/Persönlich und Bank/Objekt, „verwalten“ springt in den Reiter.
   **ERLEDIGT 02.12.2026, Prod 2f70fe299/3db2351a6/6dee661d0 + v5680 0fa955451:** Reiter Ablage und Speicherort live. Angezeigte Ordnernamen „Belege und Rechnungen“ und „Kaufvertrag und Objekt“ (Schlüssel `Belege` und `Kauf & Objekt` bleiben, `DpAblage.anzeige`).
6. **Ablage: zwei Wege.** Eigene DealPilot-Ablage auf dem Server ODER Cloud anbinden („Datenraum verknüpfen“, heute nur unter Deal-Aktion „Unterlagen fürs Bankgespräch“, dazu etwas in den Einstellungen). Belege und Rechnungen automatisch in die Cloud, und umgekehrt. Unterlagen für die Bank in die Ablage laden. Vorher wissen/ und Code zu Datenraum lesen.
   **Stufe 1 STAGING v5660:** Speicherort DealPilot-Server aktiv, Cloud nur Platzhalter „bald“. Datenschutz-Befund: Dateien/Recht/Datenschutz-Ablage-Vorschlag-2026-12-02.md (Erklärung nennt Speicherort und Speicherdauer der Ablage nicht genau; Textvorschlag für Marcel, nicht eingebaut). Echte Cloud-Verbindung offen.
   **ERLEDIGT Stufe 1 (Prod, v5680):** Datenschutzerklärung 1.12 mit Absatz „Dokumentenablage“ (wortgleich zum Vorschlag) und Speicherort der Dateien. Stufe 2 (Cloud) steht als eigener Punkt „Cloud-Anbindung der Ablage“ unten.
7. ~~**Westerfeldstraße 146, Deal-Score links im Menü:**~~ **ERLEDIGT 02.12.2026 v5650 (Prod a3f8adde7/80306d21f):** Block bei 420 bis 917 px Höhe vollständig gemessen (Kopf + Investment + Finanzierung, mehr hat er seit v4800 nicht); er endete ohne Abstand auf der Linie des Nutzerkastens und sah abgeschnitten aus, jetzt 10 px Luft unten. Wenn Marcel trotzdem etwas fehlt: Bildschirmfoto erbitten. wird nicht ganz angezeigt, nur bis „Finanzierung gut 84/100“ → Darstellungsfehler finden.
8. ~~**Reiter Miete:**~~ **ERLEDIGT 02.12.2026 v5650/v5650c (Prod):** „i“ entfernt, die Erklärung steht beim Klick oben in der Box (Laden, Ergebnis, Fehler). Das kleine „i“ neben „Mietpreis recherchieren“ weg. Die Info erscheint beim Klick auf den Knopf.
9. **Mietenliste** (Vergleichswerte nach Wohnungsgröße und Baujahr, aus Vergleich/Näherung): War das als Modal geplant oder gebaut? Wo liegt es? Finden oder bauen (DealPilot-Modal, aus dem Reiter Miete).
   **STAGING v5660, wartet auf Abnahme:** Mietenliste 9 Baujahre × 7 Größen, Modernisierung als Auswahl in Worten mit Punkten, Knopf „Mieten nach Baujahr und Größe“ neben „Mietpreis recherchieren“, M8 unverändert über /mietspiegel/raster.
   **ERLEDIGT 02.12.2026, Prod 78ce35c4d + mb-backend neu gebaut (Sicherung mb-20261202-0834.sql.gz, 32 MB):** Prod nachgemessen: Nürnberg nur Näherung (M8), Herford freier Mietspiegel, 9 × 7.
10. ~~**Danach:** kompletter Quercheck und Durchgang in der **Messkabine** (Handy).~~ **ERLEDIGT 02.12.2026:** Bericht unter Dateien/Fehler/quercheck-2026-12-02/BERICHT.md (5cee313b5).

## → PDF-Durchsicht Westerfeld (02.12.2026, pdfpruef-2 / pdfauswahl-1)
- **Erledigt 02.12.2026 abends (Marcel „ja mach das alles“):**
  - PDF-Auswahl v5690a/c/d ist auf Prod (main 2bb96d067, 0870a4ab6, 1b3fa8f7c).
  - Herkunft am Konto (v5690, Migration 138) ist auf Prod (main 39d4fb02a), Datenschutz 1.14 (dae040e03).
  - Westerfeldstr. 146 auf Staging: Der Ankauf-Stand ist über „Stand neu nehmen“ aus dem eigenen Objekt gesetzt (Hausnummer 146 statt 140 bzw. DEMO-LE1, 2 Korrekturen mit Nachweis), die Pilot-Analyse ist neu abgerufen (02.12.2026).
- **OFFEN (Entscheidung Marcel):** Für ein gewonnenes Objekt rechnet die Pilot-Analyse immer im Bestand-Modus. Die neu abgerufene Analyse im Ankauf-Stand der 146 sagt deshalb „Urteil Optimieren … steht aktuell stabil im Bestand“ und nicht „Kaufen/Prüfen“.
  - Eine echte Ankauf-Analyse gibt es nur, wenn sie VOR dem Gewinnen festgeschrieben wird. Für einen nachträglich gesetzten Ankauf-Stand hat die App keinen Weg dafür.
  - Möglich wäre ein Ankauf-Modus für runAI, wenn die Ankauf-Ansicht aktiv und freigegeben ist.
  - Die 146 gibt es auf Prod nicht.
- **ERLEDIGT 02.12.2026, Prod main 6e1ee05eb:** Anhänge der Deal-Aktion im neuen Design (DpDokWeiche.alsBlob), LTV mit Basis, Datum der Pilot-Analyse, kein KI-Anschluss im Bestand, kein Zensus im Text, dazu v5680p–t. Nachweis Dateien/Berichte/westerfeld-pdf-2026-12-02/nach-fix/.
- **STAGING v5690a/c/d, wartet auf Abnahme Marcel:** Bausteine im PDF in drei Gruppen (Gerechnet, Vertiefung, Pilot-Analyse), Voreinstellungen „Für mich“, „Für die Bank“, „Kurz“. Bildschirmfotos nach-fix/seiten/auswahl-*.jpg.
- **Offen, wartet auf OK:** Demo-Daten Westerfeld 146 (2dc33474…): Ankauf-Stand mit Hausnummer 140 und Analyse von DEMO-LE1, deshalb im Ankauf keine Pilot-Analyse. Vorschlag: Ankauf-Stand aus dem eigenen Objekt neu setzen und die Analyse neu abrufen.
- **Offen:** messe-drehbuch.js 3942/4465/6022 auf DpDokWeiche umstellen (nur Videos).

## → Cloud-Anbindung der Ablage (Marcel 02.12.2026: „setz bitte ins Backlog, dass wir das später mal abrufen können“)
- Speicherort wahlweise Cloud statt DealPilot-Server: **Google Drive, OneDrive, Dropbox** (OAuth je Anbieter).
- **Abgleich in beide Richtungen:** Belege und Rechnungen automatisch in die Cloud, Bankunterlagen aus der Cloud in die Ablage. Heute steht im Reiter „Speicherort“ nur der Platzhalter „Bald“ (`js/ablage-explorer.js`). Der „Datenraum“ der Deal-Aktion besteht nur aus Links und einer Checkliste.
- **Eigener Datenschutz-Absatz** nötig: Empfänger, Drittland-Übermittlung, Anmeldung beim Anbieter (siehe Dateien/Recht/Datenschutz-Ablage-Vorschlag-2026-12-02.md, letzter Absatz).
- **Konzept und Mockup:** Dateien/Demos/auftragspaket-2026-12-02/ablage.html und BERICHT.md (Aufwand, was es schon gibt).

## → Deal-Check-Optik und Link-Vorbelegung (02.12.2026) · Staging, Abnahme Marcel
- **landing-checks-glanz-1c** (NUR Staging): Hochglanz und Licht plus Boarding-Freigabe auf beiden Karten. Abnahme: https://staging.dealpilot.immo/#dealcheck und /haus-check.html#dealcheck. Danach Prod per Cherry-pick.
- **App-Demo** `Dateien/Demos/checks-optik-2026-12-02/app-score.html`: Score-Glanz für Objektkarte, Seitenleiste und Cockpit. Erst nach Marcels Wahl einbauen.
- **landing-link-1** (NUR Staging): Vorbelegung per Link plus Herkunft `quelle=junker` (Stripe metadata). Offen: Registrierung in der App liest `quelle` nicht; CORS für junker-immobilien.io nur mit Marcels OK.

## → Deal-Check und Haus-Check: Durchsicht 02.12.2026 (landing-checks-ux)
- **Demo auf Staging zur Abnahme:** landing-checks-ux-2, weniger Text, „Ergebnis sofort.“
- **Haus-Check:** Vorbelegung Netto 5.200 €, EK 100.000 €, Grundstück 600 m² sind echte Werte, keine Platzhalter. Die Leistbarkeit rechnet ungefragt mit Beispiel-Einkommen. Vorschlag: leer lassen bzw. Leistbarkeit nur bei eigener Angabe, sonst „Einkommen eintragen“.
- **Deal-Check:** Optionales Feld „nicht umlagefähiges Hausgeld €/Monat“ statt fester 17 % (ETW).
- Weitere Ideen stehen im Bericht vom 02.12. (wissen/2026-12-02.md).

## → Videos für Landing und Werbung (Marcel 30.11.2026: „ins Backlog, das machen wir ein anderes Mal“)
- **Piloten-Video (Kapitänsdurchsage):** Neun Konzepte liegen vor (Artifact BSDTBwevDp5FsY8gNWaoi4, Texte in `Dateien/Social-Media/Pilot-Durchsage-2026-11-30/konzepte-profi.md` und `skripte-einfach.md`). Favoriten: „Laptop vor dem Haus“ (~15 Credits), „Die Instrumente“ (~35), „Bordansage“ (~70). Offen bei Marcel: Konzept, Stimme (selbst einsprechen oder Klon), Credit-Rahmen. Vorbedingung: Das Video verspricht eine Ampel, also die Ampel im Deal-Check-Ergebnis zuerst bauen (Grün ab Gut, Gelb Solide, Rot darunter).
- **Laptop-Video für den ersten Bildschirm der Landing:** fertig und bereinigt (ohne Partnerlogos, 60 fps), liegt unter `Dateien/Landing/Hero-Video-2026-11-30/` (hero-16x9/9x16, -laptop, app-screen, Hausbilder, laptop-real.png). Der Einbau als 3.01 (Text links, Video rechts, Haus im Hintergrund) war auf Staging und wurde am 30.11. zurückgenommen (Revert ba76da728). Offen: ob und wie es mit Menü E2 und neuem Hero-Text wieder rein soll. Kosten bisher 7,75 Higgsfield-Credits.

## → Marktbericht-PDF nur im neuen Design (D1 v5400d1, Staging, 30.11.2026)
- Erledigt 30.11.2026 (f2de8f94a, 09af29be5, v5400d1b): alle Wege auf marktbericht-profi.js (PDF-Dienst, Rueckfall Vorschau), Stufe 2 im neuen Design, Inhalte aus dem alten PDF uebernommen, Erbbaurecht als Ergebnis.
- Offen: Abnahme der Optik durch Marcel, dann Prod. Messe-Drehbuecher rufen noch exportPdf (messe-drehbuch.js ~Z.4637), bei der naechsten Aufnahme umstellen.

## → Besucher der Website (A1 landing-zaehlen-2, Prod 1.0.272, 30.11.2026)
- Erledigt 30.11.2026 (77a153b71, Prod 1f6226865): Zaehlung lueckenlos, Admin › Landing mit Auswertung und Empfehlungen, Wochenstand (Migration 137), Pruefer 78 Punkte.
- Offen fuer Marcel: Datenschutzerklaerung nennt die anonyme Landing-Zaehlung (Sitzungskennung im sessionStorage, Abschnitte, Klicks) nicht ausdruecklich. Satz ergaenzen? (Datenschutz nur mit Marcel)
- Offen fuer Marcel: Instagram-Anzeige 93,5 % Absprung im Startbild nach 3 s (Handy). Anzeige und Startbild angleichen oder Anzeige auf Deal-Check/Haus-Check zeigen lassen.
- Optional: KI-Auswertung der Wochenzahlen (neue KI-Aufrufstelle, ki-deckel-pruefen).
- Ab 07.12.2026 erster belastbarer Wochenvergleich mit der neuen Zaehlweise.

## → Mietspiegel (VV5, 26.11.2026)
- **Vor Prod: anwaltliche Kurzbestätigung zu § 44b UrhG** (Text- und Data-Mining an Mietspiegeln mit Speicherverbot oder Rechtevorbehalt, Nutzungsvorbehalt?). Bis dahin TDM nur Staging, nichts davon in naeherung.json.
- TDM mit Faktoren je Region/Marktlage erneut messen (mit einem Faktor kein Gewinn), Werkzeug `tools/mietspiegel-naeherung-tdm.mjs`.
- Rückfall Angebotsmiete: Abschläge 22/10/5 % liegen gemessen 25 % daneben (Abstand real 17 bis 47 %), neu kalibrieren; Angebotsmieten je Kreis aus öffentlicher Quelle nach Lizenzprüfung als erklärende Größe testen.
- Genauigkeit der Näherung im Investment-PDF und Marktbericht-PDF auf der Quellenseite ergänzen (App-Tooltip und Deal-Check erledigt).
- Darmstadt über 30 €/m² und Velbert unter 3 €/m²: von der alten Prüfgrenze verdrängte Zellen am Dokument nachtragen.
- Saarbrücken: Tabellen am Druckbild ablesen (Textschicht verfälscht), dann Wertedatei (SL hat sonst keine).
- ~~Darmstadt, Frankfurt, Karlsruhe, Heidelberg, Ulm, Essen, Münster, Koblenz, Hamm: frei, noch nicht geerntet.~~ Am 05.12.2026 gemessen: alle haben eine Wertedatei bzw. (Speicherverbot) ein Kalibrier-Raster. Ernte 05.12.: Kreis Coesfeld 2026 (11 Orte, neu ab 01.12.2026) und Ludwigsfelde 2026, Bericht `Dateien/Register/Ernte-2026-12-05-mietspiegel.md`.
- Wuppertal 2026 (ab 01.12.2026): wuppertal.de hinter Cloudflare (403), PDF von Hand laden, dann ernten. ~~Puchheim-Raster wartet auf Zensuszeile, Ludwigsfelde ebenso.~~ Runde 3 am 05.12.2026 (`Dateien/Register/Ernte-2026-12-05-mietspiegel-3.md`): Zensus über `--holen` (nur lesend), Puchheim im Raster-Ordner (scp offen), Ludwigsfelde kalibriert; Pforzheim, Goch, Kalkar, Rees, Straelen, Porta Westfalica geerntet; Wilhelmshaven und Schwerin Link nachgezogen.
- Schwerin: schwerin.de ist seit Ende 2026 eine verkleinerte Seite ohne Dokumente, Link zeigt auf die Archivkopie des amtlichen PDF. Bei der nächsten Prüfung neue Stadtadresse nachtragen.
- ~~Werl 2026 (einfach seit 05.12.): nur Spannen ohne Mittelwert, keine Wertedatei. Marcel: Mittelwert der Spanne bilden oder ohne Wert lassen?~~ **Entschieden Marcel 05.12.2026 („2 ja“): Mitte der Spanne, im Ergebnis „Mitte der Spanne laut Mietspiegel“.** Runde 4: Werl geerntet, 38 Wertedateien tragen `mittel_herkunft: spannenmitte` (darunter Stolberg, Euskirchen, Erfurt), Kern und Prüfer ausgewiesen (`Dateien/Register/Ernte-2026-12-05-mietspiegel-4.md`).
- Hauszuschlag: ~~Familien der Kreis-Kleve-Bauart als eine zählen?~~ **Entschieden Marcel 05.12.2026 („1 ja“)**: `haus.vorlage`, Goch/Kalkar/Kleve/Straelen (und Rees) eine Familie. Runde 4 umgesetzt, EFH 11,3 → 9,3 % (mit Werl 8,9 %).
- Magdeburg 2026 (Raster, Gruppe a) liegt in `raster-wartet-zensus/`: braucht die Zensuszeile 15003000 in `naeherung-zensus-gesperrt.json` (ein lesendes SELECT auf Staging) und den Eintrag in `naeherung-speicherverbot.json`, dann nach `raster/` und per scp.
- ~~Nächste Nachernte: Tübingen, Görlitz, Cottbus, Herne, Düren, Karlsruhe, Dresden, Rastatt, Coswig.~~ Runde 2 am 05.12.2026 (`Dateien/Register/Ernte-2026-12-05-mietspiegel-2.md`): Tübingen 2026 und Garching b. München 2026 geerntet, Dresden 2027 vorbereitet.
- **01.01.2027: Dresden 2027 scharf schalten** — `Dateien/Register/Mietspiegel-vorbereitet/14612000-ab-2027-01-01.json` nach `werte/14612000.json`, Verzeichnisfelder aus `…verzeichnis.json` daneben, dann Ableitungen und Prüfer. Werkzeug seit 06.12.2026: `node tools/mietspiegel-vorbereitet-umschalten.mjs --ausfuehren` (Trockenlauf ohne Schalter). **Anfang Januar 2027 nachernten:** Dortmund, Karlsruhe, Herne, Rastatt, Coswig, Raster Koblenz; Februar Reutlingen-Raster; März Bochum (`Dateien/Register/Ernte-2026-12-06-mietspiegel.md`).
- Noch ohne Nachfolger (Stand 05.12.2026): Herne, Karlsruhe, Rastatt, Coswig (alle bis 31.12.2026), Görlitz, Cottbus („voraussichtlich Ende 2026“), Düren (Anpassung zum 01.01.2027 angekündigt), Teltow („Mitte 2026“ angekündigt, nicht erschienen), Freiburg 2027 (Raster, Fortschreibung angekündigt), Dortmund 2027, Wuppertal (Cloudflare).
- ~~Punkte-Mietspiegel (Magdeburg, Schweinfurt, Gera, Siegen) rechnet werte.js noch nicht.~~ Runde 4 (05.12.2026) geprüft: Magdeburg additiv in €/m² → Raster (wartet auf Zensus), Schweinfurt Punkte wählen nur die Klasse (schon geerntet), **Gera und Siegen NICHT additiv** (Punkte rechnen als Anteil der Zellspanne). Dafür nötig: Kern-Erweiterung „Punkte in der Spanne“ (Beschreibung im Bericht `…-mietspiegel-4.md` Abschnitt 1), nicht gebaut. Marcel: bauen?
- ~~Emden und Aurich~~ **erledigt 07.12.2026 (ms-emden-aurich-1207, nur Staging):** Marcel: Stützpunkt-Interpolation; Kern `bj_stuetzpunkte` (bilinear), `haus_tabellen`, Vermieter-Achse, Wertedateien 03402000/03452001 (`wissen/2026-12-07.md`). Offen für Marcel: Vermieter-Standard Emden „private Vermieter“ ist DealPilot-Wahl. Alt: Emden und Aurich (Stützpunkt-Raster, nicht additiv, Dokument nennt keine Interpolation): Form `stuetzpunkte` mit bilinearer Interpolation wäre DealPilot-Lesart. Marcel: interpolieren oder nächster Stützpunkt oder offen lassen? **07.12.2026:** alle Stützpunkte mit Seite liegen in `Dateien/Register/Mietspiegel-Stuetzpunkte/` (nicht im Kern); Volltext ohne Interpolationsregel, bilinear gegen nächsten Stützpunkt höchstens 0,45 €/m² (`wissen/2026-12-07.md`).
- Schwedt/Oder: Kombinationstabelle (Lage × Modernisierung × Balkon × Aufzug × energetisch), nicht additiv, abbildbar als kombinierte Achse, aber ohne Standardfeld. Marcel: welches Feld ohne Angaben?
- Einfache Mietspiegel nach Ablauf: App kennzeichnet bisher nur qualifizierte als veraltet.
- Marcel: Hauszuschlag „Einfamilienhaus“ auch für DHH/RH (Annahme) ok? Prod-Freigabe v5080.

## → Wunsch Marcel 26.11.2026: Eigennutzer-Modus in der App (Selbst nutzen / Vermieten) demnächst umsetzen

Marcel 26.11.2026: „Das Selbst nutzen und Vermieten nimm bitte aus Staging wieder raus, das hat mir im DealPilot noch nicht zugesagt. Das sollten wir als Wunsch ins Backlog schreiben, dass wir das demnächst noch umsetzen.“

- **Was es gab (Staging, ausgebaut in v5150qq6):** Umschalter „Nutzung: Vermieten / Selbst nutzen“ am Objekt, eigene Reiterleiste (Überblick, Haus, Preis und Wert, Lage und Markt, Finanzierung, Kaufen oder mieten, Förderung, Unterlagen), Umschalter im Quick-Check, Knopf „Haus-Check als PDF“ in der App, Vorschau-Funktion `eigennutzer`, Route `POST /marktbericht/hauscheck-objekt` (Haupt-Backend), Demo-Schalter `?eigennutzer=1`.
- **Wo der Stand liegt:** Commits v5120ii6 … v5120cii6 (II6) und v5130*kk6 (KK6) in der staging-Historie; Dateien `frontend/js/eigennutzer-app-demo.js`, `eigennutzer-qc-demo.js` (gelöscht, aus der Historie wiederherstellbar); Reiter-Tabelle `Dateien/Konzepte/Eigennutzer-App-Reiter.md`; Fotos `Dateien/Konzepte/demo/fotos/app-qc-*.png`.
- **Bleibt (live, gewollt):** Haus-Check auf der Landing (`haus-check.html`, Reiter „Selbst nutzen“ im Deal-Check), Kern `eigennutzer-kern.js` + Backend-Spiegel, Kauf 9,99 €, PDF, Nebenkosten-Register, Verkauf-Schalter. Die mb-Route `/hauscheck-objekt` liegt noch im Marktbericht-Backend (intern, ohne Aufrufer).
- **Daten:** Feld `_nutzung` bleibt in storage.js gelistet, damit gespeicherte Werte nicht still verloren gehen. Auf Staging tragen 2 Objekte `_nutzung: 'eigen'` (nicht angefasst).
- **Vor dem nächsten Anlauf:** mit Marcel abstimmen, wie es in der App aussehen soll (Demo zeigen, nicht direkt bauen).
- **29.11.2026 · zweiter Anlauf als Demo auf Staging (E1, v5180e1 bis v5180e1d), wartet auf Marcels Abnahme:** Vorschau `eigennutzer` (Admin, Freigabeliste), Umschalter im Reiter Objekt, acht Reiter mit ECHTEN Objektdaten (Darlehen, Zins, Tilgung, Restschuld, Anschluss aus dem Reiter Finanzierung, Wert aus dem Marktbericht Stufe 3 des Objekts mit Rechenweg, Region, Markt am Ort, Umfeld), Förderung mit Bedingungsprüfung und Ratenwirkung (KfW-Zins eintragen), Haus-Bericht aus dem Objekt (16 Seiten, Druck im Browser). Selbst genutzte Objekte fallen aus den Portfolio-Summen. Demo-Objekt „Demo Eigenheim“ (2026-1203, Musterweg 5 Kirchlengern). Muster: `Dateien/Konzepte/Eigennutzer-Bericht-Muster/app-e1/`. Nicht auf Prod.

- **30.11.2026 · F4 v5270f4 (`de7833ccb`, Staging):** die 6 Fragen umgesetzt, Haus-Score auf der Objektkarte, Sortierung „Score“/„Nutzung“ und Filter „Nutzung zeigen“, Zustand nach genauen Modernisierungspunkten. Wartet auf Marcels Abnahme, dann Prod (vorher Prod-Demokonto auf `_nutzung=eigen` messen).
- **Offen · Videos M04 und M30 neu aufnehmen:** dort steht noch „Bericht 246.000 € (Vergleichswert)“, die App sagt seit v5270f4 „Marktpreisindikation“. Erst nach dem Prod-Rollout von v5270f4.
- **Offen · Marcel entscheidet:** Marktbericht (Web, PDF, KI-Text, Aufteilung) nennt den Angebotswert weiter „Vergleichswert (indikativ, aus Angebotspreisen abgeleitet)“ (v3242). Auch dort „Marktpreisindikation“?

## → Vorschau bis zur Abnahme (P2, Prod 1.0.271, 30.11.2026)
- Hinter Vorschau auf Prod (nur Admin und Freigabeliste): eigennutzer (Modus, Sortierung Score/Nutzung, Filter, Haus-Score auf der Karte), karten_loeschen (K1), bestaetigen_karte (Rückfrage-Karte), gutachten_org (Widerrufsbelehrung im Bestellschritt noch Platzhalter). Freigabe für alle erst nach Marcels Abnahme, dann Videos 21 und 40 nach Prod (Dateien auf Staging, Einträge in staging videos.json).
- Noch nicht auf Prod und ohne Abnahme: Arbeitsbereich „Ansicht anpassen“ (pf-werkstatt.js, grafiken-portfolio.js v4870 bis v5000), Landing-Hero demo-hero-3d (H1).
- Prod-Log: „column created_at does not exist“ an ai_credits_log (backend/src/services/statsService.js), vor dem Rollout schon einmal, prüfen.

## → Erbbaurecht und Außenanlagen (H2, 30.11.2026, Staging, wartet auf Abnahme und Bewertungsfragen)
- Kapitalisierungszins § 50: BewG 2,5 % (heute) oder Liegenschaftszins des Berichts? Angemessener Erbbauzinssatz Herford fehlt im Register.
- Regelfall-Außenanlagen des Ausschussmodells automatisch ansetzen, wenn nichts eingetragen ist? (heute nur Hinweis, sonst verschieben sich alle Sachwerte)
- erbbau-engine.js (App) nimmt Bodenrichtwert mal Fläche ohne Umrechnungskoeffizient, der Bericht den angepassten Bodenwert: angleichen.
- Preis-Score Eigennutzer bei Kauf oder Bau vor vielen Jahren (Habighorst: Kosten 2009 gegen heutigen Wert).
- Amtliches Zahlenbeispiel zu § 50 (ImmoWertA) beschaffen, Prüfer A-ERB2.

## → Marktkennzahlen je Kreis (G1, 30.11.2026, Prod 1.0.268, Verwendung entscheidet Marcel)
- Seit 1.0.268 sammelt jeder Kundenabruf Miete und Kauf je m² (entdoppelt), ein Monatslauf schreibt `mb.markt_kennzahl_kreis` (belastbar seit v5320g2 ab 30 Angeboten aus 5 Abrufen). Offen für Marcel, nach der GeoMap-Bestätigung im Dezember: Faktor Neuvermietung je Kreis statt × 1,20 (Untergrenze 1,20), Mietspiegel-Näherung mit eigener Angebotsmiete, Angebotsabschlag je Kreis.
- ~~Prod zeigt 0 Mietmessungen seit 26.11.~~ **Geklärt 30.11.2026 (G2):** kein Fehler, seit 24.11. lief auf Prod kein Bericht (letzter Eintrag `mb.market_reports` und `marktbericht_cost_log` 24.11.).
- **v5320g2 (Prod 1.0.269):** Kauf-Vergleichsobjekte je Größenklasse als eigene Messzeilen, belastbar jetzt ab 30 Angeboten aus 5 Abrufen (Ausschnitt Gemeinde × Klasse × Quartal mit größter Angebotszahl). Offen für Marcel nach der GeoMap-Bestätigung im Dezember: Entdopplung über gehashte Angebotskennungen erlauben? Dann ließen sich Angebote kreisweit genau einmal zählen statt über Ausschnitte. Miete hat keine Vergleichsliste (nur Kennzahl); eine Mietliste je Bericht würde zusätzliche Detailabrufe kosten, nicht gebaut.
- **v5330g3 (Prod 1.0.270, 30.11.2026):** Mietliste jetzt gebaut nach Marcels „ja ruf die gleich mit ab“: 10 Mietangebote je Kundenbericht (1 Cent je Angebot, gemessen), nur zusammengefasst in die Messung, nicht im Bericht, nicht in NUR_WERT. Offen: Testkonten kennt das mb-Backend nicht (Kauf- und Mietliste werden auch für Testkonten geholt), bei Bedarf Kennzeichen vom Haupt-Backend mitgeben.

## → Finanzierung und Steuer (F2, 30.11.2026, Staging, wartet auf Abnahme)
- **30.11.2026 · F2 v5250f2 (`b01f877ec`, Staging):** Fragen 1 bis 5 und 17: Verlustrücktrag § 10d (Steuertabelle 2026-1211 erklärt und behoben), KfW tilgungsfrei und Tilgungszuschuss in Darlehen II, KfW-Zusage als Darlehen II einlesen, Zahlungsjahr § 11 für Einzelrechnungen, Beleg ersetzt Plan bis zu seiner Höhe, Notar und Grundbuch exakt nach GNotKG, Zinsbescheinigung angesetzt. Einzelheiten in wissen/2026-11-30.md.
- **Offen · Marcel entscheidet:** Verzicht auf den Verlustrücktrag als Wahl anbieten? Tilgungszuschuss steuerlich abbilden (AfA-Basis bzw. Werbungskosten)?

## → Einlesen und Mieten (F3, 30.11.2026, Staging, wartet auf Abnahme)
- **30.11.2026 · F3 v5260f3 bis v5260f3b (`a4b27defd`, `1d5de5749`, `b10856a25`, Staging):** Fragen 6 bis 10 umgesetzt: Abweichungen einer neuen Mieterliste markieren und übernehmen, Staffel/Index-Haken beim Einlesen, Modernisierung aus dem Exposé im Schritt Gebäude, angekündigte WEG-Maßnahmen als Risiko im Investment-PDF, Zielmiete und Zielbild nach dem M1-Maximum. Prod nach Marcels Abnahme.
- ~~**Offen:** „Letzte Erhöhung“ kann in der Zukunft stehen (2026-1211 WE 6: 01.02.2027).~~ **Erledigt 30.11.2026 v5290f5** (mieterhoehungen.js ableiten, künftige Erhöhung unter geplant).
- **Offen:** Deal-Check (Landing) rechnet die Neuvermietung weiter ohne Marktdurchschnitt.

## → Offen aus dem 26.11.2026 (Weitermachen + Marcel entscheidet)

**Eigennutzer-Check (KK6, v5130kk6, Staging, hinter Vorschau `eigennutzer`):**
- [x] 26.11.2026 OSM-Weg entschieden (Marcel „ja mach das“): Geoapify-Rückfall mit 30 Tagen Speicher bleibt, Autobahn „nicht ermittelt“.
- [x] 26.11.2026 Beleihungswert § 4 Abs. 2 bei Eigennutzung (Haus Sachwert, ETW Vergleichswert), Prüffall 13 (v5130dkk6).
- [x] 26.11.2026 Bezahlter Haus-Check 9,99 € über den Einzel-Check-Kaufweg, Bericht mit Wert, Beleihungswert und Umfeld, PDF-Knopf in App und Landing (`frontend/landing/haus-check.html`), Testpreis in der Sandbox, Testkauf auf Staging (v5130d bis v5130ikk6).
- [x] 26.11.2026 Prod-Livegang Haus-Check und Deal-Check-Verkauf, Version 1.0.252 (main `2faa2805e`, `4f61259e`), Stripe live, Schalter an.
- [x] 26.11.2026 Wohnnebenkosten je Gemeinde statt Pauschale (NN6, 1.0.254, main 5c7298de3): Grundsteuer ortsgenau, übrige Posten Bundesschnitt. Offen: Wasser je Land, Müll je Kreis, Grundsteuer nach Reform, Posten im Bericht einzeln zeigen.
- [x] 26.11.2026 Haus-Check Nebenkosten einzeln mit Herkunft (PDF, Ergebniskarte), Wasser und Abwasser je Gemeinde aus dem Trinkwasserentgelt, Karte zum Umdrehen mit kompakten Eingaben, Lage und Umfeld nur im Bericht, Erklärung Netto, rnd-eingabe-pruefen ohne Export RC 2 (PP6, 1.0.255, main 85bf3ad0c, staging dcbe59c9d bis c3332048d).
- [ ] Nebenkosten Haus-Check, offen aus PP6: Müll je Kreis (keine freie amtliche Quelle gefunden), Abwasserentgelt direkt (Regionaldatenbank führt es nicht regional, nur Landesämter als PDF), Grundsteuer nach der Reform (Hebesätze 2025), Rundungsversatz schnellcheck (€/m² gerundet, Kern 22/43 statt 23/44 €).
- [x] 26.11.2026 Haus-Check: Netto nur im Browser (1.0.256), Bericht im Muster-Aufbau mit Markt am Ort und Originallogo (1.0.257), Zins/Tilgung/Zustand/Geschosse und Region (1.0.259), PP6, main 20bb8942.
- [ ] Haus-Check offen aus PP6: Altersstruktur und Wohnungsbestand im Bericht (fehlen in der mb-Antwort), bei drei und mehr Geschossen Vergleichs- oder Ertragswert führen lassen (Verfahrenswahl im mb-Kern), Prod-PDF einmal durch einen echten Kauf nachmessen.
- [x] 29.11.2026 **Abnahmekauf mit Erstattung (Marcel) bestanden** (Marcel: „Haus check hat funktioniert“), nach `Dateien/Konzepte/Eigennutzer-Bericht-Muster/Abnahme-Haus-Check-Prod.md`.
- [ ] App-Knopf „Haus-Check als PDF“ am echten Objekt mit Stufe-3-Bericht im Browser abnehmen (Staging-Abnahmepunkt, Route ohne Anmeldung 401 gemessen).
- [x] 26.11.2026 Score angeglichen: nach dem Kauf rechnet das Ergebnis oben mit dem Wert (v5130kkk6).
- [x] 26.11.2026 Haus-Check: Anrechnung aufs Abo wie beim Einzel-Check (Marcel), gebaut v5130kkk6.
- [x] 29.11.2026 Betrachtungszeitraum: leeres Feld rechnet mit 15 statt 20 Jahren (Marcel „ja passt“), v5170w1.
- [x] 29.11.2026 Liegengebliebene Ü3-Objekte Parkstr. 9 (f8d1538f) und Lindenallee 14 (db2414ed): Marcel „ja weg“; auf Staging gemessen nicht mehr vorhanden, nichts zu tun.
- [ ] Bewertungen G2, Capterra, OMR: Mail an Nutzer und Partner liegt in Dateien/GEO/Bewertungen-Mail.md, Marcel verschickt.
- [ ] Gemischter Fall MFH „eine Einheit selbst, Rest vermietet“: heute abgewiesen mit „Für Mehrfamilienhäuser den Modus Vermieten nutzen“. Offen, ob ein eigener Mischmodus kommt.
- **MM6 v5130 Modernisierung in der Mietnäherung:** Prod nach Marcels OK. Faktor Neuvermietung je Kreis: `node tools/neuvermietung-faktor-ableiten.mjs --prod` monatlich, ab 20 Messungen je Kreis Schreibweg bauen (Untergrenze 1,20). Modernisierungs-Zuschlag mit mehr Mietspiegeln nachmessen (bisher nur Kreise Unna und Herford).

**GeoMap (v5090, XX5):** Mit GeoMap im Dezember 2026 schriftlich bestätigen lassen: KI-Nutzung, eigene Statistik aus API-Abrufen, kein Konkurrenzprodukt (AGB Stand 28.11.2025, Ziff. 7.2a/7.3a KI nur mit Zustimmung, Ziff. 7 d kein Konkurrenzprodukt). Pflichtvermerk „© by RealEstatePilot“ steht seit v5090a im Quellennachweis. Zusammengefasste Angebotsmieten je Marktbericht (mb.angebot_miete_messung, Admin › Register & Ernte › Jahreswerte) gehen erst in die Mietspiegel-Näherung, wenn je Kreis und Klasse mindestens 20 Messungen vorliegen und die Bestätigung da ist.

**Stand Prod 1.0.232.** Live seit 25.11.: Handy-Menüband wie Desktop, Leiste 280 px (1.0.232), Leerzustände + Besichtigungs-Checkliste (1.0.231), Investment-PDF Kombi/Kurz/Bank (1.0.230), Hinweis Marktpreisindikation Zielbild (1.0.229), Feld-Tipps + Portfolio-Cockpit Handy (1.0.228), npm-Sicherheit (bcrypt 6, zod 4, nodemailer 10, puppeteer 25).

**Weitermachen (Claude):**
1. Videos neu aufnehmen: Objekt-Cockpit (0:09–0:54), M11 Pilot-Analyse (0:12–0:48), M26 Mieterhöhung und Zielbild. Westerfeldstr. 140 ist auf Staging korrigiert (Ankaufsmiete 2.650 €/Monat, Pilot-Analyse neu). Deal-Check-Video mit `-Sek 260` neu (Auslesen dauert ~121 s).
2. Drehbücher schreiben und aufnehmen: Ü2, Ü3 Kap. 8–12, Spot Quittengarten Bestandsteil (Daten stimmig), Anpassungen Ü1/M02/M03/M25/M27/M30.
3. Storybook neu erzeugen. Videothek/Landing erst nach Marcels Abnahme.
4. Aufnahme: Sperrdatei `scratchpad/m6/aufnahme-laeuft.lock`, Wrapper `scratchpad/m8/auf.ps1` (Vollbild vor/zurück), Demo-Objekte vorher/nachher ganze Zeile vergleichen.

**Marcel entscheidet:**
- Stimme in den neuen Videos ok? (Dateien/Messe/Videos/2026-11-25 und -26)
- Storybook-Geschichten ohne Objekt: Castrop-Rauxel 2026-1051, Kabelsketal 2026-1002 — raus oder neu anlegen?
- Besichtigungs-Checkliste ins Offerte-PDF? In M11 mit aufnehmen?
- Finanzamt-PDF im Ankauf ganz aus (jetzt aus) oder Vorschau Anlage V behalten?
- Track Record erst mit gewonnenem Objekt (jetzt so) ok?
- postgis-Upgrade Marktbericht-DB (braucht ALTER EXTENSION, erst Staging)
- Baukasten Runde 5 (v4995, nur Staging) nach Prod?
- Je Investment-PDF-Fassung einmal auf Prod erzeugen und ansehen.
- **Ernte + Formeln 26.11. nach Prod?** (nur Staging): BY Ingolstadt 4 VGF-Werte, 6 MV-SWF-Werte werden Sperren (Lizenz), 70 neue/nachgebesserte Sperren, LZS-Formel neu gelernt (NI fällt aus dem Einsatz), WGFZ-Formel neu. Siehe wissen/2026-11-26.md „Ernte 26.11.“.
- Genehmigungsanfragen an Ausschüsse (Rendsburg-Eckernförde, Segeberg, Pinneberg, Stormarn, MV, Regionalverband Saarbrücken) und Kauf Landesbericht Saarland 75 € / Bremen 50 €?
- Offen Claude: UK-Flächen-Ableiter liest 29 Tabellen weniger als am 03.11. (Stadt 53 → 23), Ursache klären, erst dann neu lernen.
- Ältere offene Punkte: siehe Blöcke 25.11. und 24.11. darunter.

## → Offen aus dem 25.11.2026 (Marcel entscheidet)

Einzelheiten: wissen/2026-11-25.md, Abschnitt „Stand 25.11.2026 mittags“. Investment-PDF-Muster, Deal-Score-Grundlage, EK-Rendite-Delta, Tipps Reiter Bank, Portfolio Lagekarte/Vermögenswert, Dokumentenablage, Werbung (Black Week Handy, #dealpilotimmo, LinkedIn, ViVi-OK), Logodateien, Meta-Sprache.

**v5020 (Staging, QQ5):** Leerzustände (Ausgeben ohne Objekt aus, Track Record erst mit Bestand, Steuer-Tipp Jahresende und Finanzamt-PDF im Ankauf aus, leere Objektliste mit Weg) und Besichtigungs-Checkliste in der Pilot-Analyse (Kaufpreis & Offerte, auch ohne Analyse). Marcel prüft auf Staging, dann Prod. Einzelheiten wissen/2026-11-25.md, Abschnitt v5020.

## → Offen aus dem 24.11.2026 (Marcel entscheidet)

Stand und Einzelheiten: `wissen/2026-11-24.md`, Abschnitt „Abendstand 24.11.2026“. Prod 1.0.190.

1. ~~**Investment-PDF neu gegliedert + Kurzfassung**~~ **Erledigt 26.11.2026 (v5060, main 70df7756, Prod 1.0.230):** drei Fassungen zur Auswahl, Kombi Standard, Kurzfassung, Bankfassung (Marcel 26.11.: „1. ja genau“). Rest: Marcel probiert je Fassung einmal auf Prod.
2. **Portfolio-Cockpit neu** — zehn Demos `Dateien/Portfolio-Cockpit/Demos-2026-11-24/`, Empfehlung Demo 01 + Baukasten; Vermögenswert entscheiden.
3. **EK-Rendite** — Marcel meldet sich.
4. **Black Friday v2 / ViVi-Werbung** — Variante wählen, Hook, LinkedIn, ViVi-OK; nichts veröffentlichen ohne Freigabe.
5. **Reiter Bank** — Tipps DSCR/CF nur mit Ziel?
6. **Deal-Check-Testkauf Prod** — Marcel selbst.
7. **Wortmarke design/logo/neu** aus Ersatzschrift — neu aufbauen?

**Vorlagen und Bilder:** `design/` (Mockups, Logos). Siehe `design/README.md`.
Marcel legt seine Screenshots **jedes Mal** in `design/mockups/` ab (lokal
`E:\DealPilot\repo\design\mockups`). Vor jedem Punkt, der Optik betrifft,
zuerst dort nachsehen — und **den Dateinamen in den Punkt schreiben**. Ein
Optik-Befund ohne Bildbezug ist eine Vermutung; beim Stapel-Modus kam die
falsche Annahme aus `handy2.jpg`, einer Datei, die gar nicht mehr im Repo
lag.

**Vorschläge und Mockup-Entwürfe gehören nach `design/Vorschläge/`** (lokal
`E:\DealPilot\repo\design\Vorschläge`) — dort liegt schon
`partner-flow-darstellung.md`. Wo ein Punkt eine Entscheidung braucht,
entsteht **zuerst** dort ein Dokument oder eine HTML-Demo, und **danach**
wird gebaut. Das ist die Demo-first-Regel als Ablageort.

**Bildzuordnung erledigt (2026-08-08).** Der Ordner enthielt drei
Screenshots ohne Bezug. Zugeordnet:

| Datei | Punkt | was darauf zu sehen ist |
|---|---|---|
| `Screenshot 2026-08-08 075255.png` | **erledigt** (v1112) | Einstellungen bei Handybreite: 12 Reiter hochkant nebeneinander, Inhaltsfläche leer |
| `Screenshot 2026-08-06 144507.png` | **erledigt** (v1113) | Hero-Score-Kachel, rot umkringelt: „INVESTOR SCORE" und die Zeile darunter — Gold auf Gold |
| `Screenshot 2026-08-08 075210.png` | **erledigt** (v1116er Reihe) | Handy-Kennzahlen: Kachel-Labels überlappen, Werte laufen aus der Kachel |

Zu den offenen Punkten liegt **kein** Bild vor. Das ist kein Mangel — es
sind Ketten-, Funktions- und Gestaltungsfragen, keine Optikbefunde.

---

### N181 · Einzel-Check 3,99 €, Landing „Fächer“, Vertonung, Partner-Fristen (Marcel 20.11.2026) — **Staging; Prod nur 1.0.133 (v3920–v3931b) und Register-Saat**
Erledigt am 20.11.2026 (Einzelheiten `wissen/2026-11-20.md`):
- v3931 Partner-Fristen-Takt lief seit v3357 nie (`partnerFristen` fehlte in SCHLUESSEL), Prüfer B2. **Prod 1.0.133**, Trockenlauf vorher 0/0/0/0/0.
- v3931a/b Ernte 20.11. alle Gebiete, OGA Brandenburg 108 Werte gesperrt (Anfrage `Dateien/Register/Anfragen/2026-11-20-OGA-Brandenburg-Nutzungserlaubnis.md`, **Marcel schickt**). Register auf Staging und Prod eingespielt, 6.097 Werte, Abgleich sauber.
- v3920 Anlage V A–F, Prod 1.0.133.
- Landing „Fächer“ landing-faecher-1…2a, Einzel-Check v3940/v3940a: **nur Staging**.
- Neun Videos vertont „(v3910)“, Ton unter `Dateien/Messe/Videos/vertonung-20261120/ton`.

**21.11.2026: Punkte 1 (Stufe 2), 3 (Rabatt, OCR), 4 (Landing), 5 (Videos), 6 (App-Fehler v3942), 7 (Offenbach, SN v3943) erledigt, Prod 1.0.134, siehe `wissen/2026-11-21.md`.** Offen bleiben: 2 (Testkauf Marcel), aus 3 Datenschutz-Absatz und Live-Stripe-Preis/Coupon, 8 (Anfragen schickt Marcel). Neu offen: ETW-Feld „Wohneinheiten im Gebäude“ erst nach Messung am Kern (Verwaltungskosten je bewerteter Einheit); Vergleichsmiete im Einzel-Check (gibt es nur aus Stufe 3); Offenbach außerhalb der IMB-Tabellen ohne Wert ok?; UK-Fläche Dresden/Leipzig wie LZS „weiter nutzen“?; Widerspruch `swf-sn.json` gegen `nachernte-2026-10b-sn.json`; `Forschungszulage/Stundennachweise/stunden/` versehentlich committet, drin lassen?

**22.11.2026: Prod 1.0.135.** Handy-Landing (IMG_2052–2056), SEO-Ratgeber, Etappe 09, Einzel-Check v3941b/v3944 (Vergleichsmiete, Obergrenze), ETW-Feld v3945, UK-Fläche Dresden/Leipzig, Werbung + Wachstumsplan + Skills. Offen: Prod-Register-Saat (OK Marcel), Testkauf, Live-Stripe, Datenschutz-Absatz einbauen, Dresden ZFH/RH, Näherung als Vergleichsmiete, `stunden/`. Siehe `wissen/2026-11-22.md`.

**Offen, in dieser Reihenfolge (Stand 20.11.):**
1. **Einzel-Check auf Marktbericht Stufe 2 umstellen** (Marcel 20.11.: „Stufe 2 würde reichen“). Heute holt der Bericht Stufe 3 wegen der Wertindikation (`/reports/einzelcheck`, `einzelcheck.js` `markt`/`mbEingabe`). Mit Stufe 2 fällt die registergestützte Wertindikation weg. Bericht-Abschnitt dann ohne Wertindikation oder nur Angebotsindikation; Prüfer `einzelcheck-pruefen` mitziehen.
2. **Stripe-Testkauf durch Marcel** auf staging.dealpilot.immo (Testkarte 4242…), danach messen: Webhook → Status bezahlt, Promotion-Code EC…, Bericht, `mb.addresses`/`mb.market_reports` ohne neue Zeile, KI-Kosten je Lauf in `ki_verbrauch`, PDF-Druck, 390 px.
3. Offene Entscheidungen Einzel-Check: Flyer-Code oder Anrechnung (Stripe nimmt nur einen), OCR für gescannte PDFs ohne tmpdir, Datenschutz-Absatz `Dateien/Einzelcheck/…-Entwurf-2026-11-20.md` gegenlesen und einbauen. Für Prod: Preis + Coupon im Live-Konto anlegen (Freigabe).
4. **Abnahme Landing** auf staging.dealpilot.immo (Riss 3 s, Gesamturteil-Leiste, Kaufweg, Quellen-Tabelle, Partner-Karten, Fächer bei 390 px), dann Prod. Frage offen: methodik.html nennt Quellen noch namentlich.
5. **Abnahme der neun vertonten Videos** (besonders Modul 07: Ton läuft dem Bild teils nach, ggf. Sprechtexte kürzen), dann in die Videothek (medien/videothek) hochladen.
6. Aus den Videos: Modul 21 Tabelle „Steuer über alle Objekte“ ungestaltet; Modul 07 linke Hälfte der Miete-Ansicht beim Scrollen leer; App speichert ein gelöschtes offenes Objekt erneut (POST /objects); drei Restobjekte im Videoreihe-Konto (Staging, Marcel löscht).
7. Offenbach: ETW-Zins nach Wohnungszahl (etw_bis10we/etw_ueber10we) in die Zweigwahl; Gebäudefaktoren Kap. 9.4 (Baujahr × Fläche) nicht lesbar. SN-Sperren in `uk-flaeche-ost-2026.json` ohne `zugang`.
8. Straubing-Bogen und Roth (BY): nur nichtkommerziell, Anfrage wie bei BB möglich.

### N180 · Anfordern und Freigeben zwischen Partner und Kunde (Marcel 18.11.2026, Konzept `Dateien/Mandantenkonzept/Anfordern-und-Freigeben-2026-11-18.md`) — **P0 v3683 und P1 v3690–v3690c (`aeeaf939`, `4c357f61`, `f10f7eac`) auf Staging nachgemessen; P1 Prod NICHT ausgerollt (Migration 118)**
- [x] P0 Kundenstand rechnet nicht in der Steuer des Partners (v3683, Prod 1.0.114), v3688 `_von_kunde` nicht in der Verlustverrechnung (Prod 1.0.116).
- [x] P1 Freigabe bei der Kopplung: Dialog in allen drei Wegen, Reiter Freigabe, Widerruf, Fassungen, Steuerdaten nur mit Freigabe (18.11.2026).
- [x] P2 Steuerprofil des Kunden beim Partner (Migration 119, Fassungen), Rechenkontext `steuer-kontext.js`, ohne Freigabe keine Steuerzahl, Übernehmen „für den Kunden“/„eigener Bestand“, Reiter Steuer, Steuer-Mappe je Kunde (v3700–v3700c, `5680a8b3`, `ca40a9eb`, `bc30f4dc`, 18.11.2026, nur Staging, Mappen-Gleichheitstest 35/35). Offen: Prod; im gesperrten Kundenstand auch Cashflow-Tabelle und Kennzahlenkarten maskieren; Dashboard-Summen ohne weitergeführte Objekte; klassischer jsPDF-Weg sperren; Kunde sieht sein übermitteltes Profil unter Mein Partner; Prüfpunkte im Reiter Steuer mit Klartext.
- [ ] P3 Steuerjahr als Paket (Checkliste im Server, Status „bereit“, Matrix, Anforderung außerhalb der Dauerfreigabe als einmalige Zustimmung, Schalter „automatisch übermitteln“ Vorgabe aus).
- [ ] P4 Unterlagen anfordern, Belege als Verweis, „Alles herunterladen“. P5 Ankauf, Finanzierung, Marktbericht. P6 Kanzlei-Paket.
- [ ] Offen aus P1: Freigabe schon beim Erzeugen des Codes festlegen (Konzept 4.1, nicht gebaut, die Abfrage kommt bei der Annahme). Datenschutzberatung zur Kirchensteuer (Art. 9 DSGVO) vor Prod.

### N179 · Angesetzte Miete ohne Stellplatz, Küche, Sonstiges; Zusatzeinnahmen aufteilen, Importe und Marktbericht (Marcel 17.11.2026: „Wir haben im Tab Miete ein Feld dafür, das heißt zusätzliche Einnahmen … darunter zum Ausklappen auch trennen, aber nur wenn erforderlich“) — **v3670–v3670c (`d775d270`, `af4e6316`, `662d9563`, `38d1ced0`) auf Staging nachgemessen; Prod NICHT ausgerollt**
- Quick-Check vergleicht die Wohnungsmiete (12,00 statt 13,54 €/m² im Beispiel), Box zeigt Wohnung + Zusatz; Reiter Miete „aufteilen“ (ze_stp_monat/ze_kueche_monat/ze_sonst_monat); Marktbericht bekommt ze erstmals (Küche mit eigener Dauer, keine Doppelzählung mit Anzahl × Stellplatzmiete); Exposé, Mietvertrag, Mieterliste, MFH, Paket, QC → Objekt geprüft und repariert. Einzelheiten und Vorher/Nachher in wissen/2026-11-17.md.
- Verschiebung: Ertragswert der 103 Staging-Objekte mit ze steigt (Beispiel ETW +24.000 bis +28.000 €), QC-Score +0 bis +1.
- **v3671/v3671a (`db53ba62`, `cd8f666b`, Marcel „ja los“):** Anzahl vermieteter Garagen/Stellplätze aus der Mieterliste ins Objekt (Kosten je Stellplatz im Bericht, nie ohne Stellplatzertrag), Keller als eigene Nutzung unter Sonstiges, Warmmiete im Reiter Miete inkl. zusätzlicher Einnahmen beschriftet (PDF-Warmmiete bleibt v2484).
- Offen: Marktbericht Stufe 3 im Browser ansehen; Prod.

### N177 · Modernisierungspunkte ohne Angabe: kein stilles 0 mehr (Marcel 17.11.2026: „Das müssen wir auch für andere Objekte berücksichtigen … aus den Bildern ableiten … wenn nicht, dann mittel annehmen") — **v3660–v3660d (`74580f8d`, `8828d27e`, `0bc61e9b`, `c18fb8ab`, `cdd73e8a`) auf Staging; Entscheidungen 1–4 umgesetzt; Prod NICHT ausgerollt**
- Rangfolge eigene Angabe > Zustand > Exposé-Text/Bilder je Gewerk > Rückfall (mittel 8 ab 30 J., Energieklasse) — Regeln in wissen/2026-11-17.md.
- **Entschieden 17.11.2026 und umgesetzt (v3660a–d):** Ebene C neu eingefroren; Rückfallwerte bleiben; übrige Gewerke mittel angenommen, immer sichtbar unten mit Weg zum Einstellen; abgeleiteter Zustand darf DS2 bewegen, gekennzeichnet; Übernahme mit Haken.
- **Erledigt v3660f (`0008f377`):** Quick-Check-Fotos und Exposé-Bilder → Zustand mit Hinweis, Annahme im Prüfstein, Grundlage auf Detailstufe 1. **Offen:** Marktbericht-Ansicht im Browser nachmessen, Prod.

### N178 · Partner-Videos an die Oberfläche vom 17.11. und Kunden-Video (Marcel 17.11.2026) — **v3650–v3650b (`d151af65`, `c352167b`, `e18eea32`), landing-partner-videos-3 (`ec66480d`) auf Staging; Videos stumm + Sprecher in `Dateien/Messe/Videos/Partner/`, Videothek Staging**
- Partner 1–4 neu aufgenommen (5:20, 5:31, 5:02, 7:27), Partner 5 geprüft und unverändert, neu Kunde 1 „Mit deinem Partner arbeiten“ (4:44). Alte Fassungen in `Partner/alt-vor-v3640/`.
- Offen: Fassung mit Marcels Stimmklon (Texte `texte-marcel-p1…p4.json`, `texte-marcel-k1.json` bereit), erst nach Marcels Freigabe der Credits. K1 ist länger als die gewünschten 2–3 min. Einladungs-Mail: Link `videothek.html?v=partner-kunde-1` einbauen (nach Prod). Prod.

### N176 · Partner und Kunden: Kundennummer, Übernehmen mit Kundenbezug, Bild an Anmerkungen, Senden erst nach Bearbeitung, Mein Partner im Arbeitsbereich, Stufe und Rechte im RND-Stil (Marcel 17.11.2026) — **v3640–v3640d (`a83a3129`, `0bbce828`, `aa0d6479`, `ed49ef22`, `2dc6ca69`, `b1ead60f`, `20632d13`, `ad53ffad`, `50d825ae`, `46e79a03`) auf Staging nachgemessen; Prod NICHT ausgerollt (Migration 113)**
- Kundennummer K-JJJJ-NNN je Partner und Jahr (Trigger bei jeder neuen Verbindung, Altbestand nachgezogen), änderbar im Kundendialog, sichtbar in Kundenliste, Freigegeben, Banner, Meldungen, Aufgaben und beim Kunden (Verbindung, Freigaben).
- Übernehmen: Objekt trägt den Kunden, erneut = „Bestehendes aktualisieren“ (Vorgabe, Nummer/Halter/Deal-Status bleiben) oder „Neue Kopie“; Objektliste Sortierung „Kunde“ mit Gruppenköpfen, Filter „Kunde zeigen“, Hinweis auf der Karte.
- Anmerkungen: Bildausschnitt (html2canvas) oder Bild einfügen, markieren rot (Rechteck, Pfeil, Freihand, Rückgängig), WebP bis 400 KB; Kunde sieht es groß, kann zur Antwort ein Bild anhängen. Senden gesperrt, solange eine Anmerkung offen ohne Antwort/Rückfrage ist (409 mit Liste, Knopf ausgegraut, Sprung). Rückfrage beim Partner eigener blauer Chip.
- Mein Partner im Arbeitsbereich wie das Cockpit, Reiter Freigaben (Platz nur lesend), Einstellungen nur noch Verweis. „Stufe und Rechte“ als Fenster mit Reitern aus den RND-Bausteinen.
- Nebenbei behoben: zehnter Stand eines Kundenobjekts scheiterte mit 500 (seq_no varchar 12, seit v3357).
- Nachweis: `Dateien/Partner-Kunden-Nachweis-2026-11-17/`, Einzelheiten `wissen/2026-11-17.md`.
- Offen: Bildausschnitt braucht 15–26 s (html2canvas klont die ganze Seite), Messe-Drehbuch „Mein Partner“ greift noch auf `#dppk-ov` (Videos neu), Portfolio/Track Record ohne Kundenbezug, Prod.

### N175 · Partnerlogo: zuschneiden, Darstellung auf dunklem Grund, Größe in App und PDF, Verwaltung einfacher, Logo mittig, Akzent-Auswahl mit Standard (Marcel 17.11.2026) — **v3630–v3630e (`748c759f`, `2ec2e852`, `13c85961`, `0649f690`, `e286c7bb`) auf Staging nachgemessen; Prod NICHT ausgerollt**
- v3630k–m (`66624ce6`, `8d497fd4`, `b4fc056f`): Verwaltung im Standard des Reiters Objekt (gemessen, #dppk-verw in einheitlich.css), Ablagefläche statt Datei-Knopf, Vorschau je Bereich in der Liste, Kopfkarte „So sieht es aus“ im Bereich Marke. Offen: neues Logo vor dem Speichern nicht live in der Leiste, wenn vorher keins gespeichert war.
- v3630i–j (`03ec11d6`, `faf2d36e`): Verwaltung zweispaltig statt Schrittleiste (Liste mit Stand links, Inhalt rechts, Leiste Speichern · Änderungen verwerfen fest unten), „Auf DealPilot zurücksetzen“ (nur ausschalten oder alles auf Standard). Ursache: dp_wl_cache färbte vor dem Abruf, erst das zweite Neuladen zeigte DealPilot. Jetzt einmal neu laden, Verwaltung öffnet sich wieder.
- v3630f–h (`00dbb590`, `991c1377`, `88623999`, `1b79bef6`, `468f3e15`): mit Marcels Logo. Ursache der falschen Dunkelfassung: deckend weiße Innenräume der Buchstaben im Upload und „Automatisch“ nach dem Farbmittelwert. Neue Darstellung „Hell eingefärbt, ohne Fläche“, Innenweiß ohne Saum heraus, Automatisch nach Anteil lesbarer Punkte, Raster 400 px, Größe bis 250 % mit voller Breite (Migration 116/117), Verwaltung in Reitern Marke · Logo · Farben · Dokumente · Plätze & Abo mit fester Speicher-Leiste. Offen: Marcel wählt in seinem Konto die neue Darstellung und speichert.
- v3630e (`e286c7bb`): Ausrichtung Links/Mittig (Migration 115, nur Menüleiste, PDF-Seitenkopf bleibt links wegen des mittigen Seitentitels), Akzent-Schnellwahl mit Standard (DealPilot-Gold) und 18 gemessenen Tönen (≥ 3 : 1 auf Obsidian und Weiß, ohne Statusfarben), Knöpfe „Standard“.
- Zuschnitt beim Hochladen (Rand aus den Ecken, Flutfüllung, Farbe-zu-Alpha), vier Darstellungen auf dunklem Grund als fertiges PNG (`brand_logo_auf_dunkel`), Rahmen in der Akzentfarbe der Marke, Logogröße App 60–160 % und PDF 60–150 % (Grenzen je Stelle), Migrationen 112 und 114.
- Verwaltung: Marke · Logo · Farben · Dokumente, Farben direkt und live, Zurücksetzen, Vorschau Deckblatt/Seitenkopf. DealPilot-Chip im Boarding Pass bleibt DealPilot. Fehler seit v3299 behoben (Kontaktdaten-Speichern warf wegen `var _v`).
- Nachweis: `Dateien/Partner-Logo-Nachweis-2026-11-17/`, Einzelheiten `wissen/2026-11-17.md`.
- Offen: Reihenfolge der Karten gehört in `partner-kunden.js` `verwaltungZeichnen()` (dort parallel gearbeitet), Track-Record-Deckblatt folgt der PDF-Logogröße nicht, Rechte-Sperre um `exportPDF` beim Partner-Testkonto prüfen, Prod.

### N174 · Auftragsverarbeitungsvertrag (AVV) für Partner zum Abhaken (Marcel 17.11.2026) — **v3620–v3620d (`4245de90`, `d1fdbc0a`, `b28e901d`, `ed2f8af3`, `954c7f84`) auf Staging nachgemessen, AVV-Version 1.1; Prod NICHT ausgerollt**
- Marcels Antworten 17.11. eingearbeitet (v3620d, `954c7f84`, AVV-Version **1.1**, weil auf Staging schon ein echtes Konto 1.0 abgeschlossen hatte): Fristen 30 Tage / 48 h / 14 Tage bestätigt; Vertraulichkeit nur der Inhaber; TOM ohne Firewall/SSH-Behauptung (SSH-Passwort bleibt, Marcel); Hetzner-AVV besteht, OpenAI mit EU-Standardvertragsklauseln; gutachten.org als eigener Verantwortlicher nur auf Bestellung (Name/Firma, Anschrift, E-Mail, Telefon, Objekt, Unterlagen, gemessen in `evalionClient.js`/`routes/gutachterpartner.js`), Datenschutzerklärung 1.7; Bewertungspartner und Marktdatenquelle ohne Namen in eigener Tabelle „nur Objektangaben“ (gemessen: `sprengnetter-client.js`/`pricehubble-client.js` senden Anschrift und Objektmerkmale, keine Personenfelder). PDF `Dateien/Rechtliches/AVV-Partner-Version-1.1-Entwurf.pdf`. Prüfer A grün, B --live grün mit 1.1.
- Noch offen: (1) Mailversand-Anbieter wechselt (Alfahosting steht mit Hinweis drin), neuer Anbieter → Anlage 3 und Ankündigung nach § 7 Abs. 2, Version 1.2. (2) ~~Nextcloud~~ erledigt in v3620e: aus AVV und Datenschutzerklärung entfernt, nicht genutzt, Code sendet ohne Zugangsdaten nichts. (3) Rechtliche Prüfung des Entwurfs, darin die Rollenverteilung bei Kundenkonten (eigenes Konto mit eigener AGB-Zustimmung). (4) Prod.
- Erledigt: `frontend/landing/avv.html` (Version 1.0, Stand 17.11.2026, Druckansicht, PDF `Dateien/Rechtliches/AVV-Partner-Version-1.0-Entwurf.pdf`), Weiche `frontend/avv.html`; Häkchen im Kauf-Fenster Partner-Plan (Server 400 ohne, 409 alte Version), bestehende Partner einmal beim Öffnen des Cockpits, Speicherung `consent_log` art `avv` (Konto, Version, Zeitpunkt, Wortlaut, Weg), Admin › Reseller Spalte AVV; neue Version (`avvService.AVV_VERSION` + Kopf avv.html) erzwingt erneute Zustimmung. Landing: sicherheit/partner/fragen verlinken avv.html; fragen/preise ohne „eigene Domain/Absenderadresse“ und „DealPilot tritt nicht in Erscheinung“. Datenschutzerklärung 1.6. Prüfer `tools/avv-pruefen.js` (A Dateien, B --live 22 Punkte grün).
- Offen für Marcel (im Vertrag sichtbar als [offen: …], 19 Stellen, `node tools/avv-pruefen.js` zählt sie): Rollenverteilung bei Kundenkonten (eigenes Konto mit eigener AGB-Zustimmung), weitere Personen mit Zugriff und deren Vertraulichkeitsverpflichtung, Widerspruchsfrist Unterauftrag 30 Tage, Meldefrist 48 h, Kontrollen vor Ort (14 Tage, Kosten), Sicherungsweg/Firewall/SSH auf Prod (Staging: ufw aktiv, SSH-Passwort noch erlaubt), AVV mit Alfahosting, OpenAI (SCC Modul 3, Vertragspartei EWR, DPF), Geoapify/GeoMap/Google Firmierung und Grundlage, Overpass (öffentlicher Dienst ohne Vertrag), Bewertungspartner (Staging AVM_MODE=stub, Prod nicht gemessen; Nennung nach Art. 28 Abs. 2 gegen Anbieter-Neutralität), gutachten.org (Rolle), Nextcloud (Staging nicht eingerichtet). IP-Hash: AGB/consent_log speichert bewusst KEINE IP (Migration 090), der AVV folgt dem; IP-Hash nur auf Entscheidung (dann Datenschutzerklärung anpassen). Der Text ist ein Entwurf nach Muster und vor dem Einsatz rechtlich zu prüfen. Prod erst nach Klärung der [offen]-Punkte (Seite steht auf noindex).

### N173 · Partner-Plan per Stripe kaufen, Plätze ändern, kündigen (Marcel 17.11.2026) — **v3610–v3610c (`749f3e80`, `34e98872`, `ffdede8c`, `072cfb96`) auf Staging mit Testkarte nachgemessen; Prod NICHT ausgerollt**
- Erledigt: Kauf im Preis-Fenster (99 € / 1.089 €, 0–500 Plätze, Volume 19/15/12 €, keine Testphase, kein Rabattcode), Webhook setzt Plan + Plätze, Cockpit „Plätze ändern“ (Untergrenze belegt + reserviert), „Partner-Plan kündigen“ (Cockpit, Einstellungen, Preis-Fenster) mit den Folgen für die Kunden; Laufzeitende-Fehler der Webhook-Fassung 2026-04-22.dahlia behoben (alle Pläne). Messung: wissen/2026-11-17.md, Bilder `Dateien/Partner-Kauf-Nachweis-2026-11-17/`.
- **Entscheidungen Marcel:** (1) Proration: mehr Plätze sofort anteilig berechnen, weniger als Gutschrift auf die nächste Rechnung — so gebaut, bitte bestätigen. (2) Wer schon ein bezahltes Abo (Starter/Investor/Pro) hat, muss es erst kündigen; kein automatischer Wechsel ins Partner-Abo. (3) Rabattcodes sind beim Partner-Kauf ganz abgeschaltet (auch echte Rabatte, nicht nur Testphasen-Codes). (4) Kündigungsfolgen sind die bestehende Regel (30 Tage Frist, danach Kundenkonto gelöscht) — so hart soll es angezeigt werden? (5) Landing `preise.html` sagt „Partner schalten wir derzeit persönlich frei“ / „Direkt buchen · demnächst“ — mit Prod umstellen?
- **Prod-Liste (nichts angelegt, nur nachsehen, Prod nicht gemessen):** im Live-Konto müssen `dp_plan_partner_monthly`/`_yearly` (99 / 1.089 €) und `dp_seat_monthly`/`_yearly` (volume 19/15/12 bzw. 209/165/132 €) aktiv sein; `plans.partner.stripe_price_*_id` auf die Live-Preise (plans-preise-sync zieht sie über lookup_key); Webhook-Endpunkt Prod mit checkout.session.completed + customer.subscription.created/updated/deleted; Portal-Konfiguration Kündigung `at_period_end` aktiv. Danach Backend-Rebuild (keine Migration, keine neue .env).
- Altlast: Partner mit einem älteren reinen Platz-Abo (`kind = partner_seats`) können keinen Partner-Plan dazukaufen (409 `platz_abo_vorhanden`) — auf Staging 2 Reseller mit Abo-ID, Prod laut v3303 0.

### N172 · Vorschau-Funktionen: Unfertiges auf Prod nur für uns (Marcel 17.11.2026) — **v3600/v3600a (`04adcfa6`, `d3b389e8`) auf Staging nachgemessen; Prod offen (geht mit dem nächsten Rollout mit)**
- Erledigt: eine Liste `backend/src/services/vorschau-funktionen.json` (gutachten_org, vermoegen, umsetzungswuensche), `services/vorschau.js`, `GET /api/v1/vorschau`, `js/vorschau.js`, Routen 403, Admin › System › Vorschau (für wen, „für alle“, Freigabeliste), `claude/vorschau-funktionen.md`, `tools/vorschau-pruefen.mjs` in deploy-staging und rollout-prod (Gegenprobe 10/10 rot). Messung: wissen/2026-11-17.md.
- Vor dem Prod-Rollout: auf Prod nachsehen, welche Konten `role = admin` haben (Admin › Vorschau zeigt es) – nur die sehen gutachten.org und Vermögen; sonst Konto auf die Freigabeliste.
- Staging-Abnahme durch Marcel: Admin › Vorschau im Browser (nicht gemessen – kein Admin-Token ohne Marcels Anmeldung).
- Offen bei Marcel: welche weiteren Staging-Funktionen (149 Commits vor main: Partner-Plan-Kauf v3610, Jahresabgleich, Pilot …) als unfertig auf die Liste gehören. Der alte gutachten.org-Weg aus dem RND-Wizard (`gutachten-org.js`, v1447, Mail/Formular) ist seit September auf Prod und nicht gesperrt – so lassen?

### N171 · Partnerkonzept geprüft, Partner-Aufzug kompakter, Vorschau Startseite mit DealPilot-Strecke (Marcel 17.11.2026) — **landing-partner-3 / landing-strecke-1 (`3a756995`) auf Staging nachgemessen; Optik der Vorschau entscheidet Marcel, dann Prod**
- Erledigt: `partner.html` Strecke 4.719 → 2.992 px (1280) und 4.991 → 3.200 px (390), am Handy jetzt auch Aufzug (Schirm sticky). Fünf Fragen vor dem Kauf ergänzt (Abo-Ende und Kunden, was Kunden von DealPilot sehen, Objekt übergeben, Team-Konto, AVV), Video-Hinweis auf die echten fünf Folgen. Einzelheiten `wissen/2026-11-17.md`.
- Ansehen: https://staging.dealpilot.immo/index-vorschau.html (Strecke „Vom Exposé bis in den Bestand“), https://staging.dealpilot.immo/partner.html#strecke
- Offen bei Marcel: (1) Vorschau übernehmen? Willkommen-Band, Workflow/SEO-Karten, 19 Module, F&E-Band raus, Datenbasis-Karten zum Aufklappen. (2) „DealPilot live“ (1.422 px) neben der Strecke behalten, kürzen oder hinter die Strecke? (3) AVV-Muster vorhanden? Steht auf sicherheit/fragen/partner als „stellen wir bereit“, liegt nicht im Repo. (4) `fragen.html` „eigene Domain … eigene Absenderadresse“ und „DealPilot tritt nicht in Erscheinung“ stimmen nicht mit dem Code (Absendername und Reply-To ja, Adresse und Fuß „Plattform: DealPilot“ bleiben) – Einzelleistung gemeint oder Text ändern?
- Offen (abstimmen mit v3610 Partner-Plan-Kauf): Preiskarte „Direkt buchen · demnächst“ und „persönlich frei“ auf `partner.html`/`preise.html` ersetzen, sobald der Kauf auf Prod ist; Kündigungsweg (zum Periodenende) dann in die Frage „Was passiert mit meinen Kunden …“ ergänzen.
- Offen (Live-Startseite, klein): die fünf SEO-Verweise unter #software (`.btn-l` auf Creme) sind kaum lesbar – erledigt sich mit der Vorschau, sonst eigene Farbe.

### N169 · RND beim unabhängigen Gutachterpartner anfragen (Evalion Partner Form API, Marcel 16.11.2026) — **Staging v3540–v3542, v3570/v3571 (`f425ba54`, `ae3bcc20`): App-Fenster, deutsche Optionen, volle Vorbelegung, Ersteinschätzung sofort über die Direct-API (26DP04054: 16 J., 8,2 s); Zugang läuft seit 16.11. nachmittags; Abnahme durch Marcel und Prod offen**
- v3570: Antworten an Marcel und die Feldtabelle stehen in `wissen/2026-11-16.md` (Nachtrag v3570). Offen beim Anbieter: warum die Form-API kein `result` liefert, warum AfA ≠ 100 ÷ RND.
- v3590/v3591: RND-Gutachten über Junker Immobilien – Junker Solution als Anfragender beim Partner, Bestellung mit Preis aus `gutachtenPreise.js` (vorläufig, eine Stelle), Junker5, Zustimmung des Kunden, Admin › Gutachtenaufträge, verbindliches Absenden hinter `GUTACHTEN_BEAUFTRAGUNG_AKTIV` (aus). Offen: Antwort des Partners (Beauftragung aus Software, Preise per API), Widerrufsbelehrung, Rabattbezug, Preise im Admin pflegbar, Prod-Variablen.
- v3580/v3581 (`dc1c0d50`, `281e5738`): Marcels Entscheidungen umgesetzt (AfA 100 ÷ RND, Marke und Logo gutachten.org, Ersteinschätzung kostenlos, frei für alle), Reiter wie der RND-Rechner, Kern gegen Partner (Migration 109, `tools/rnd-partner-abgleich.mjs`). Offen: ab etwa 10 echten Fällen den Abgleich mit Marcel ansehen (heute Kern im Mittel 15 Jahre über dem Partner, nur Testfälle); Admin-Bericht „Kern gegen Partner“ (optional) nicht gebaut; Prod.
- Gebaut: `services/evalionClient.js` (HMAC nach Vertrag, alle Aufrufe, ETag, Idempotency-Key, feldgenaue Fehler ohne Anbietername), `routes/gutachterpartner.js` (`/api/v1/gutachterpartner`, nur Admin oder Zusatz „gutachterpartner“, Protokoll `gutachter_aufrufe`, Anfrage-ID am Objekt `gutachter_anfragen`, Migration 108), Admin-Schalter, Reiter Steuer › AfA-Satz „Eigenen Satz …“ › „Ersteinschätzung (Gutachterpartner)“ / „Gutachten beauftragen (Gutachterpartner)“, Prüfer `tools/evalion-pruefen.mjs` (44 Punkte grün), Testkonto `tools/gutachterpartner-testkonto.js`.
- **Blocker:** Jeder signierte Aufruf an `partner-api-staging.evalion.net` antwortet 401 `authentication_failed` — von Marcels Rechner und aus dem Staging-Container, Zeitabweichung 0–1 s, auch mit vertauschter Key-ID/Secret, Secret base64/hex und acht anderen Kanonisierungen; ebenso am Direct-RUL-IA-Endpunkt. Die Signatur folgt wörtlich der Doku. → Marcel/Anbieter: ist der Testschlüssel aktiv und für die Partner Form API freigeschaltet, gehört er zur TEST-Umgebung, ist eine IP-Freigabe nötig (Staging 116.203.214.11)? Danach `node tools/evalion-pruefen.mjs --live --env=Dateien/Testunterlagen/evalion-test.env` (3 Lite + 1 Entwurf voll).
- Offen bei Marcel: Preis je Gutachten (Kostentext ist Platzhalter), wer anfragen darf (Plan/Zusatz), Anbietername nach außen (der Partner mailt dem Anfragenden womöglich selbst), RND-Übernahme in Steuer/KPA automatisch oder nur auf Klick (heute: nur Klick), „10 - 20 Jahre“ → 15–20 (vorsichtig) richtig?
- Nach gültigem Zugang: echte Formulardefinition voll (Dateifelder, Arrays) im Browser nachmessen — gemessen ist bisher nur am gekürzten Lite-Beispiel der Doku.
- **08.12.2026 (v6900 bis v6900b):** Strecke für Sachsenstraße 18 und Westerfeldstr. 140 auf Staging durchgespielt (wissen 08.12. „gutachten-mail-1“). **BLOCKIERT:** Kunden-Mail der Ersteinschätzung abschalten, der Partner hat den Feldnamen nicht dokumentiert (Vertrag 0.2.0 kennt nur das Antwortfeld `customerEmailWillBeSentByEvalion`, gemessen true). Frage an den Partner steht in wissen 08.12. **v6910 (08.12.):** RND = Mitte der Spanne (Marcels Entscheidung), Untergrenze/Mitte damit erledigt.

### N168 · Partner-Videos und Pilot-Analyse-Videos (Marcel 16.11.2026) — **fünf Partner-Videos, Übergeben-Reiter (v3500), Videoreihe-Konto (v3502), Module 11/14/26/27/29 und Parkstraße neu aufgenommen; Rest offen**
- Fertig: Demo-Partner Nordlicht (`tools/partner-demo-anlegen.js`), Partner-Videos 1–5 (stumm, onyx, Marcel 2–5), Videothek Reihe „Für Partner“ (Marcel-Fassung 2–5, 1 noch onyx der früheren Aufnahme), Reiter Übergeben im Cockpit, `tools/videoreihe-konto-anlegen.js`, Neuaufnahmen 11/14/26/27/29 mit onyx, Parkstraße.
- Offen: Partner-Video 1 Zeile 07 mit Marcels Stimme neu sprechen (Text in `texte-marcel-p1.json`, Nr. 07: „… hier für 5 Plätze 95 € je Monat (19 € je Platz). Plätze kommen zum Partner-Plan dazu …“). Die gelieferte 07 sagt 99 € und passt nicht zum Bild (95 € = 5 Plätze × 19 €, der Partner-Plan 99 € ist ein anderer Preis). Danach `node marcel-mischen.mjs p1`, Videothek P1 auf Marcel.
- Offen: Marcel-Fassungen der Neuaufnahmen 11/14/26/27/29 (Texte bereit: `Dateien/Messe/Videos/Videoreihe-Marcel/TEXTE-BEREIT-v3502.md`), danach Videothek-Dateien dieser Module tauschen.
- Offen: Spots „Das Haus hab ich.“ A/B und Webinar Lindenallee im Kopie-Konto nicht sauber (Marktberichte hängen am Original, heutige Lindenallee ohne Pilot-Analyse) – alte Fassungen bleiben. Entscheidung: Berichte in der mb-DB mitkopieren oder je Objekt einmal echt abrufen (Kosten).
- Offen: Bank-PDF Seite Wertpotenzial (Fortsetzung) zeigt Ertragswert je Stufe als Striche im Videoreihe-Konto – Ursache messen (Bericht Stufe 3 fehlt an der Kopie?).
- Offen: Komplettbeispiel MFH (Überblick 3) im Kopie-Konto aufgenommen (35 Min.), aber Kapitel 10 zeigt „Deal Score – · –“ und das Drehbuch wirft bei Zeile 8135 (zielEl, nextElementSibling von null) – nicht ersetzt, Drehbuch nachziehen.

### N167 · Partnerseite der Landing mit Strecke und Reihe „Für Partner“ in der Videothek (Marcel 16.11.2026) — **landing-partner-1/-1a (`53dc7e7e`, `5f920212`) und v3490 (`842de190`) auf Staging nachgemessen; Abnahme der Optik durch Marcel, dann Prod**
- Ansehen: https://staging.dealpilot.immo/partner.html (Strecke unter „So läuft es ab“), Startseite Abschnitt „Für Partner“, https://staging.dealpilot.immo/videothek.html#reihe-partner.
- Offen: Partner-Videos des Video-Agenten eintragen (`node tools/partner-videos-eintragen.mjs`, Quelle `Dateien/Messe/Videos/Partner/videos.json`), MP4s per scp, Buster ziehen.
- Offen: Sitemap-Eintrag `partner.html` erst nach Prod (Marker `landing-partner-1:partner`). Prod per Cherry-Pick der Landing-Commits (wie landing-seo), v3490 kommt mit dem nächsten App-Rollout.
- ~~Offen (Fehler): Toast „kundenstand_schreibgeschuetzt“~~ **erledigt v3491 (`7dc6031b`)**, nachgemessen.
- **erledigt landing-partner-2/-2a (`b9ce4ff7`, `06a924dc`):** Preise auf partner.html im Paketdesign, neue Navigation auf leistungsumfang/fragen/sicherheit/api, Kartentitel auf preise.html wieder sichtbar.
- landing-partner-1b: Logo „Muster Finanzberatung“ (`design/logo/partner-demo/`) im Testkonto hinterlegt, Bilder neu.
- **erledigt landing-app-bilder-1 (`d148a0a9`):** echte App-Bilder in leistungsumfang.html, Kapitel 09, 11, 14, 16. Offen: kopierte Pilot-Analysen im Testkonto zeigen „gehört zu einem anderen Objekt“.
- Fragen an Marcel: Preis- und Freischalttext („wir schalten Partner persönlich frei“) noch gültig? Zielgruppen-Reihenfolge? Soll die Seite „Partner-Programm“ heißen?

### N166 · Kanzlei-Mappe: Rest nach v3480/v3481 (Marcel 16.11.2026) — **offen, nur nach Rückfrage**
- § 23 bei Überführung ohne anschaffungsnahe Sanierung in den fortgeführten AK (P-25/G-18/N-03) – Abgrenzung Erhaltungsaufwand / nachträgliche HK, Vorschlag im Bericht v3480.
- Eigentumsanteile (`eig_anteil_*`) werden gespeichert, aber nirgends gerechnet (N-02); verbilligte Vermietung (§ 21 Abs. 2) wird gewarnt, nicht eingerechnet.
- Bemerkungen je Werbungskostenfeld erscheinen nicht im PDF.
- Kaufpreisaufteilung: Zeile „Stichtag“ bleibt leer (Marcels Wunsch v1495/v1497) – Kaufvertragsdatum drucken? Jacoby-Satz im Vertragstext behalten?
- Kanzlei-Antworten N-01 bis N-03 (`Dateien/Steuern/Fragenliste.md`) abwarten; N-04/N-05 hat Marcel am 16.11. mit Ja beantwortet.

### N164 · Steuer-Audit: offene Entscheidungen (Marcel 14.11.2026: „bitte prüfe auch noch mal alle Steuerberechnungen“) — **v3380/v3381, v3400–v3402 (15.11.) auf Staging, Bericht `Dateien/Fehler/steuer-audit-2026-11-14.md`; offen:**
- ~~BMF-Arbeitshilfe auf neue Fassung~~ **erledigt v3400 (`8b1a9c6e`, 15.11.2026, Staging):** Stand März 2026 (BMF-Datenportal 16.03.2026), Index 177,9/183,3/189,1, Sachwert +1,1 bis +3,5 Pkt, Ertragswert −0,3 bis −1,0 Pkt; Anleitungsbeispiele I–III nachgerechnet (`steuer-audit-pruefen --live`). Offen: RND-Gutachten-Feld D16/D17 befüllen (Pipeline/Modal), Browser-Abnahme, Prod
- ~~IRR ohne § 23~~ **erledigt v3401 (`85cf7dbb`)**: ETW-Beispiel btj 10 IRR 11,98 → 8,40 %
- ~~RND-Vorteil doppelt~~ **erledigt v3402 (`85cf7dbb`)**: Barwert der Verschiebung bis btj, 43.881 → 22.923 €
- Flow-API-Steuer ist Näherung, kein Prüfer; Kirchensteuer-Sonderausgabe; Kleinpunkte (Zeile 57 ff., GWG, Disagio)

### N163 · Jahresabgleich im Bestand + E4 echte Miete (Marcel 14.11.2026) — **E4 v3366 (`dd484834`) auf Staging nachgemessen; Konzept + Klickdummy `design/Vorschläge/jahresabgleich.html`, Entscheidung Marcel offen; Prod-Liste alt→neu braucht Freigabe zum Lesen der Prod-DB**

### N162 · Denkmal-AfA § 7i / § 7h EStG (Marcel 13.11.2026 „ja“, aus dem Abgleich mit einem Steuer-Ratgeber für Vermieter) — **offen**

- Gemessen 13.11.2026: `afa-engine.js` kennt linear 2/2,5/3 %, degressiv 5 % (§ 7 Abs. 5a) und § 7b, **aber keine Denkmal-AfA**; „7i“ steht nur in `anlage-v-2025.js` (Formularzeile) und `voice-import.js`.
- Umfang: begünstigte Sanierungskosten (Bescheinigung der Denkmalbehörde, § 7i Abs. 2; Sanierungsgebiet § 7h) 9 % über 8 Jahre, dann 7 % über 4 Jahre; Altbausubstanz/Kaufpreisanteil Gebäude weiter linear. Eigenes Feld „begünstigte Kosten“, Steuerverlauf, Anlage-V-Zeile, Bankfassung. Eigennutzung (§ 10f) nicht.
- Erledigt am selben Tag aus demselben Abgleich (v3348): Hinweis Jahresende (§ 11 EStG) und Grundsteuer-Teilerlass (§§ 34, 35 GrStG) im Steuerformular je Jahr, Hinweis „Sanierung auf Raten“ an der 15-%-Pille. Bewusst NICHT: Ehegattenschaukel, Nießbrauch, Stiftung, Holding, Share Deal (Gestaltungsberatung).

### N161 · Pilot-Analyse: Übersicht schlank, Potenzialanalyse, Hausverlauf, keine Empfehlung im Bestand (Marcel 12.11.2026: „eine Empfehlung … nur im Ankauf … wirklich Übersicht … noch einen Reiter Potenzialanalyse … Hausverlauf“) — **v3323–v3323d (`d13a1f3c`, `7b536581`, `42de121e`, `58f7a38c`, `ed78be23`) auf Staging nachgemessen 12.11.2026, backend + mb-backend neu gebaut; Abnahme durch Marcel und Prod offen**
- Gebaut: Übersicht nur Gesamtbewertung (einmal) · Einordnung · Investmentbewertung · Bestandsstrategie mit „Deine Strategie“ (Exitstrategie + Investmentprofil) · Insight; Wegweiser-Karten je Reiter (gemessen Westerfeld Detail 26.314 → 7.892 Zeichen). Blocksatz mit Silbentrennung, nie mitten im Satz gekürzt. Score nur der im Plan sichtbare (App + Prompt `score_sichtbar`), Score-Vergleich nur bei „beide“, Investor-Fit nur Ankauf. „Pilot beim Ankauf“ statt Tafel Ankauf|Heute, „Steuerlich: Ankauf gegen heute“ unter Steuer (App + PDF). Wert & Verlauf: Verlauf auch in Einfach, KI-Einordnung „Kurz gesagt“ + 3 Abschnitte. Neue Reiter Potenzialanalyse (`pa-potenzial.js`) und Hausverlauf (`hausverlauf.js`, Auswertung verlangt `weg.chronik`, Prüfer `hausverlauf-pruefen.mjs` 25/25).
- **Offen:** (1) Zielkaufpreis fehlt in der Potenzialanalyse (nur der Quick-Check rechnet ihn, `qc-heuristik.js zielKaufpreis(d)` braucht QC-Daten — kein zweiter Rechenweg gebaut). (2) Hausverlauf mit echter `chronik` erst nach dem nächsten Einlesen von WEG-Unterlagen nachmessbar (heute: alte Auswertung, nur Jahre). (3) Bestand-Prompt ohne Empfehlung wirkt erst bei „Neu abrufen“; die gespeicherten Analysen sagen weiter „sollte gehalten werden“. (4) Hinweis „Absolutwerte in der Tabelle“ unter der Index-Grafik steht auch in Einfach, wo die Tafel fehlt.

### N160 · KI-Verbrauch erfassen und auf 3–4 € je Kunde und Monat begrenzen (Marcel 12.11.2026: „die abrufe begrenzen, dass wir nicht auf die hohen maximalen KI-Kosten kommen können … max 3–4 euro pro monat“) — **FERTIG auf Staging 12.11.2026, v3318 (`f0963060`); Prod offen (Migration 103, keine neue .env nötig)**
- Gebaut: `ki_verbrauch` (eine Zeile je OpenAI-Aufruf, alle 10 Aufrufstellen + KI-Marktbericht/Verlaufstext über den mb-Dienst, `marktbericht_cost_log.openai_eur` jetzt gefüllt), Monatsdeckel in Euro je Konto (`config.js ki.deckelEur`: Free 0,75 · Starter 2 · Investor 3 · Pro/Partner 3,50 · Testphase 2,50 · Testkonto 10 · Admin ohne), Monatsgrenzen je Funktion (Analyse/Recherche/Dokument), `/ai/analyze` 12 je Stunde, Co-Pilot-Tageszähler in `ki_tageszaehler` (überlebt Deploys), `maxTokens` wirkt, Websuche aus bei Extraktionen und Co-Pilot ohne `allowWeb`. Anzeige: Einstellungen › Kontingent „KI-Nutzung diesen Monat“ (Prozent), Admin › Guthaben & Kosten „KI-Verbrauch“ (Euro je Konto/Funktion/Monat). Prüfer `tools/ki-deckel-pruefen.mjs`.
- Gemessen Staging: 5 echte Aufrufe mit Testkonto → 5 Zeilen (Co-Pilot mit Websuche 2,35 ct, ohne 0,04 ct, RND 0,13 ct, Sprache-Text 0,14 ct, Verlaufstext 0,07 ct); Deckel per `KI_DECKEL_EUR={"test":0.02}` → 429 „Dein KI-Kontingent für diesen Monat ist aufgebraucht. Ab dem 1. Dezember …“ in 9–21 ms, keine Zeile, kein OpenAI-Aufruf; danach .env byte-gleich zurück. Zähler nach `docker restart` unverändert.
- Offen: KI-Vollbericht (Stufe 2/3) live nicht ausgelöst (kostet GeoMap) — erste echte Zeile `marktbericht/full` auf Staging/Prod ansehen; `routes/rechenkerne.js:300` ruft mb direkt (nur Schnellmodus?, nicht erfasst); Abgleich mit der OpenAI-Rechnung (Admin-Key `api.usage.read`); `copilot_usage` (033) ist tot und kann weg; Deckelwerte nach dem ersten Monat mit echten Zahlen prüfen.

### N159 · Portfolio-Cockpit einfacher, schlüssiger (Marcel 12.11.2026: „Geh den Tab nochmal durch, überarbeite den. Deutlich einfacher, schlüssiger“) — **v3321–v3321c auf Staging 12.11.2026; Abnahme durch Marcel und Prod offen**
- Gebaut: Einfach = vier Karten (Heute · Gesamtbewertung · Bestand → Zielbild · Steuer & Ausblick), „Seit dem Kauf“ als Zeile, Pilot-Fragen als Auswahlfeld, Gold nur noch Abschnitt 01, Bestand & Zielbild mit Schritten je Stufe und Balken „Woher das Plus kommt“, Steuer-Mappe in 04 (07 entfällt), Wirkung je Objekt als waagerechte Balken mit Summe, Progressionskurve auf den Bereich der Objekte mit Nummern. Bilder: `Dateien/Portfolio-Cockpit/vorher|nachher/`.
- **Offen:** (1) Kartenmodus am Handy (`tabellen-karten.js`, ≤ 600 px): Zeile Kaltmiete der Zusammenfassung — Beschriftung „Zielbild Umbau, Neuvermietung“ läuft in den Wert. (2) Steuerbalken am Handy: bei großen negativen Beträgen berührt die Zahl die Namensspalte. (3) Ansichtstext der Pilot-Zeile „Letzte Portfolio-Analyse … neu starten“ unverändert. (4) Abschnittskopf und Kartenkopf „Bestand & Zielbild“ stehen doppelt untereinander. (5) Telegram-Bot: `frontend-konstanten.json` (Hilfetexte) ist ins Backend-Image gebacken — Backend nicht neu gebaut.

### N158 · Aufgeteilt → Vergleichswert je Einheit führt, überall ausgewiesen (Marcel 12.11.2026: „Haben wir das überall berücksichtigt? … auch unter Einheiten und unter Pilotanalyse“) — **v3322 (`6ebfe657`) auf Staging, backend + mb-backend neu gebaut 12.11.2026; Browser-Abnahme und Prod offen**
- Getan: Aufteilerwert (PotenzialService `aufteilerRechnen`, je Wohnung Herkunft, IRW beim Namen) jetzt auch im gespeicherten Stand → Portfolio-Cockpit (Zeile „aufgeteilt · führend: Vergleichswert je Einheit“), Pilot-Analyse/Bewertung „Wert je Verfahren“ (Zeile führt, Haus-Ertragswert stützend, Wertanker unverändert), Liste „Wert je Wohnung“ in Pilot-Analyse und Reiter Einheiten, Tabelle in beiden PDFs, Pilot-Auftrag (KI). Prüfer: wertermittlung-pruefen B66, neu `tools/aufteilung-pruefen.mjs` (20), prompt-lecks +7.
- Gemessen: auf Staging ist KEIN Objekt „aufgeteilt“ (alle Westerfeld-Kopien `aufgeteilt: false`). Westerfeld nachgestellt mit Haken (Kosten 0): Haus 735.000 · Σ Ertragswerte als ETW 685.000 (stützend) · Σ Vergleichswerte je Einheit 1.074.000 (6× indikativ aus Angeboten, Abschlag 0,4/2,1 % örtlich gemessen) — amtlicher ETW-Vergleichsfaktor für Bielefeld nicht im Register.
- Offen (Marcel): Fachfragen 1–4 in `wissen/2026-11-12.md` (Abschnitt v3322); Marktbericht-Kern bewertet weiter das Haus als Ganzes.

### N157 · Steuerjahr des heutigen Cashflows nach Steuern + kein Speichern auf halben Steuergrundlagen (Marcel 11.11.2026: „ja umsetzen“, Folge von N156) — **v3314/v3314a/v3314b (`8fe1e920`, `dd452393`, `d061b1eb`) auf Staging nachgemessen 11.11.2026; Prod offen**
- **Regel 1:** Steuer des „heute“-Jahres beim Ankauf (kein Datum, Kaufjahr ≥ laufendes Jahr) im **Kaufjahr**, im Bestand (Kaufjahr vor dem laufenden, WÜ vor Kaufdatum) im **laufenden Jahr** — mit dessen Steuerzeitraum (zvE) und dem Saldo der übrigen Objekte dieses Jahres. Eine Stelle: `DealPilotAnteilig.steuerjahrHeute(heuteJahr)` (`anteilig.js`), gelesen von `calc.js` (`_stJahrInfo`); `State.kpis.steuerjahr/_art/_text`, am Objekt `_kpis_steuerjahr`. Text an der Zahl: CF-Box „(Steuerwirkung 2026, laufendes Jahr)“ bzw. „(… Kaufjahr)“, Titel an den Kacheln/Phasentabelle, Bank-PDF und Dokumente. Nicht betroffen: Ende Zinsbindung/Anschluss (eigene Jahre), Backend (`objektRechnung.js` rechnet linear mit `grenz`, kein Jahr) — `flow-berechnen-pruefen` RC=0.
- **Regel 2:** `DpSteuerGrundlagen` (`wk-aggregator.js`) kennt den Ladezustand von `/tax-periods` und `/tax-snapshots` (`bereit | laedt | fehler`, Ereignis `dp:steuer-grundlagen`). `saveObj` wartet bei „laedt“ auf das Ereignis (kein Timer/Polling; Frist 20 s gegen Endloswarten), rechnet neu und speichert einmal. Bei „fehler“ bleibt `_kpis_cf_ns` stehen (ohne alten Wert: gespeichert mit `_steuer_vorlaeufig`), CF-Box „vorläufig“; Ladefehler als `console.error` mit Status (429 „Anfragebremse“).
- **Nachweis (Headless im PDF-Container, Staging):** Westerfeldstr. ae155d38 live 10.185,16 „Steuerwirkung 2026, laufendes Jahr“; beide Abrufe mit 429 → `fehler`, PUT trägt weiter 7.727,25; Snapshots 9 s verzögert → `saveObj` wartet 9,6 s, speichert 10.185,16. Ein echter 502 (Backend-Neustart eines anderen Strangs) wurde im Lauf genauso abgefangen. Prüfer `steuerjahr-pruefen` 25/25, `flow-berechnen` RC=0, `score-ketten` 216, `wertermittlung` RC=0, `ueberfuehrung` 106/106, `buster-ebenen` sauber.
- **v3314a/b (Koordination 11.11.: „Steuer 2026 mit Erhaltung 2025 ist widersprüchlich“):** im Bestand ist der GANZE Heute-Wert die Zeile des Steuerjahres der Projektion (`State.kpis.heute`): Miete, BWK, Zins, Tilgung, Einmalkosten, AfA, Steuer (`_computeYearTotal`, zvE und Saldo des Jahres), CF v. St. und CF n. St. — CF n. St. = CF v. St. + Steuerwirkung im selben Jahr. Cashflow-Box, Kacheln, Spalte „heute“ der Phasentabelle, Bank-PDF und Dokumente (`window._dpKpisHeute`) gehen in sich auf (gemessen an allen 11 Objekten). Renditen, DSCR, LTV bleiben beim eingeschwungenen ersten Jahr; Ankauf unverändert; Projektion und Phasen EZB/Anschluss unberührt. Prüfer `steuerjahr-pruefen` 36/36 (Abschnitt D).
- **Demo-Konto Staging zweimal neu gespeichert** (Sicherungen `/root/backups/demo-objekte-staging-20261111-1523-vor-v3314.tsv.gz` und `…-1549-vor-v3314b.tsv.gz`, keine Eingabe-Diffs). `_kpis_cf_ns` vor v3314 → nach v3314b: 1041 Westerfeldstr. 7.727 → 6.752 · 1119 Westerfeld-Doppel (verloren) 5.308 → 7.283 · 1157 Konstanz −8.475 → −2.265 · 1052 Gohliser 9.554 → 11.596 · 1056 Parkstr. 9 8.963 → 9.390 · 1054 Bismarck −7.286 → −882 · 1040 Am Markt 18 1.641 → 2.112 · 1042 Alexander 555 → 858 · 999 Musterstr. 12 −257 → 344 · 1053 Ravensberger 10.398 → 9.919 · 1002 Am Markt 9 (verloren) 871 → 856. Scores: Alexander DS 66 → 67, Musterstr. 12 DS 47 → 48, Westerfeldstr. Investor 68 → 69, sonst gleich. (Zwischenstand v3314 mit Einmalkosten des ersten Jahres: Westerfeldstr. 10.185, Konstanz 8.487.)
- **Erwartung 10.185 zurückgenommen:** sie enthielt die Erhaltung 10.000 aus 2025 in der Steuer 2026 (Konstanz 38.000). Richtig ist 6.752: Kaltmiete 2026 39.995 − BWK 11.738 − Zins 18.613 − Tilgung 5.008 = 4.636 + Erstattung 2.116.

### N156 · Zielmiete über der Mietpreisbremse wird umgetragen (Marcel 11.11.2026: „Vielleicht können wir dann einfach das Maximum übernehmen … dann wird das einfach an den Stellen umgetragen.“) — **v3312/v3312a/v3312b (`b99e135d`, `81c90b68`, `0f574242`) auf Staging nachgemessen 11.11.2026; Prod offen (mit dem Staging-Stand)**
- **Regel:** gilt die Bremse (`gilt === true`) und ist die Vergleichsmiete bekannt, ist die Zielmiete höchstens Vergleichsmiete × 1,10 (Kern `zielmieteBremse`, dieselbe Obergrenze wie der Vorschlag nach Sanierung). Ausnahme § 556e/§ 556f eingetragen → Eintrag bleibt. Bremse gilt nicht / bitte prüfen / ohne Vergleichsmiete → unverändert.
- **Wo:** Rechnung immer im Modell (Balken, Summen, Zielbild-Ertragswert, PDF); Feld umgetragen beim Eingeben (change) und für den Altbestand beim ersten Zeichnen, mit Merker des Eintrags (`zb_ziel_bremse` „ein|auf“, je Wohnung `ziel_bremse`). Ausnahme-Auswahl: `zb_bremse_ausnahme` am Objekt, `bremse_ausnahme` im Wohnungsfenster.
- **Nachweis:** `mietpotenzial-pruefen` 286/286 (Abschnitt O, 31 Punkte), `wertermittlung-pruefen` RC=0 (B64/B65 unverändert). Westerfeldstr. ae155d38 auf Staging per App geladen/gespeichert: WE 1/3/4/5 9,50 → 9,27 (Merker 9,5|9,27), Mietrecht-Karte „auf die Mietpreisbremse begrenzt (eingetragen 9,50 €/m²)“, kein Rot. Sicherung `/root/backups/westerfeld-ae155-20261111-vor-v3312.json.gz`.
- **Beobachtung (erledigt):** beim Neuspeichern fiel `_kpis_cf_ns` 10.185 → 7.727 (`_steuerwirkung` 6.008 → 3.550), nicht v3312. **Geklärt 11.11.2026 (nur gemessen, kein Code geändert):** 7.727 ist richtig, 10.185 war ein Ladezustand. Der Cashflow nach Steuern des vollen Jahres rechnet die Steuer im **Kaufjahr** (`_calYearBase` = Jahr von `kaufdat` = 2025), nicht 2026 — der zvE-Wechsel 68.000 → 90.000 (nur Zeitraum 2026) wirkt hier also gar nicht. Rechenweg: Ergebnis des Objekts −12.781 € (Miete 39.420 − BWK 10.824 − Zins 18.897 − AfA 12.481 − Erhaltung 10.000); Basis 2025 = zvE 68.000 (Zeitraum 2023–2025) + Bestandssaldo 2025 −33.399 (Musterstr. −3.412, Gohliser +14.112, Ravensberger −649, Bismarck −9.967, Parkstr. 9 −33.483) = 34.601 → Steuerlast(34.601) − Steuerlast(21.820) = **3.550** → 4.177 + 3.550 = 7.727. **10.185 nachgestellt** (Headless, nur lesend): `/api/v1/tax-periods` UND `/api/v1/tax-snapshots` gesperrt → Rückfall Feld-zvE 90.000 ohne Saldo → 6.007,91 → 10.185,16 auf den Cent (nur Zeiträume gesperrt 8.720, nur Saldo gesperrt 9.235). Der Speicherlauf um 14:17 UTC hat also gerechnet, bevor Steuerzeiträume und Bestandssaldo geladen waren (Ursache des Nichtladens nicht belegt, Verdacht Anfragebremse der Schleife). Zur Richtungsfrage: ein höherer Grenzsatz hätte die Erstattung beim Verlust ERHÖHT — der Sprung ging nach unten, also war er nie der zvE. **Beantwortet 11.11.2026 („ja umsetzen“) → N157 / v3314.** War offen als Frage an Marcel: Soll die Steuer des „heutigen“ vollen Jahres bei Bestandsobjekten das laufende Jahr (2026: 90.000 + Saldo +5.142 → 6.008, CF n. St. 10.185) statt des Kaufjahres nehmen? Und: Speichern ohne geladene Steuerzeiträume/Snapshots schreibt still eine zu gute Zahl.

### N155 · Skalierung: Fotos aus der Objektzeile + Sperre gegen Doppellauf der Takte (Marcel 11.11.2026, freigegeben; Befund `Dateien/Architektur/Skalierung-und-Makler-Hub-2026-11-11.md`) — **v3310/v3311 (`04efa6cf`, `b55dc487`) auf Staging nachgemessen 11.11.2026; Prod offen (Rollout von der Berechtigung blockiert)**
- **Fotos (v3310):** neue Fotos gehen über `services/objektFotos.js` in die Dateiablage (verschlüsselt, `dateien.quelle = 'objektfoto'`), in `objects.photos` steht `dpfoto:<uuid>`. `getById` löst die Verweise wieder in data-URLs auf – alle Leser (Karte, Galerie, Exposé, PDF-Dienst, Partner-Freigabe, Pass, Export, Kopieren) bleiben unverändert; es gibt keine eigene Foto-Adresse.
- **Takte (v3311):** `backend/src/utils/taktSperre.js` + `marktbericht/backend/src/lib/taktSperre.js`, 10 Takte + plans-sync, Prüfer `tools/takt-sperre-pruefen.mjs [--live]`.
- **Staging gemessen:** Altbestand umgezogen (`node tools/fotos-auslagern.mjs --ausfuehren --vacuum`): Tabelle `objects` 36,50 → 4,92 MB, Spalte photos 23,06 → 0,22 MB, 99 Fotos in 55 Objekten → 96 Dateien (16,96 MB), 1 Titelbild ohne `_thumb` bleibt inline; `updated_at` unverändert.
- **Offen:** Prod-Rollout (trägt den ganzen Staging-Stand inkl. N152/N153/N154, die auf Marcels Abnahme warten); danach auf Prod `node tools/fotos-auslagern.mjs --prod` (Trockenlauf) und den Umzug selbst nur mit Freigabe (Prod heute: objects 32 MB, photos 24 MB, 56 Objekte mit Inline-Fotos, 8 ohne `_thumb`). Browser-Nachmessung der Karte mit Anmeldung steht aus (gemessen über listForUser und PDF-Dienst).

### N154 · Partner-Paket ohne inklusive Kundenplätze + Seat-Abgleich im Webhook (Marcel 11.11.2026, Preis freigegeben) — **ERLEDIGT 11.11.2026 auf Staging, v3303 (`9db0623f`); Prod offen (mit dem Staging-Stand, wartet auf N152)**
- `INKLUSIV_MANDANTEN` 3 → 0, `getPool` inklusiv 0 / bezahlt = gekauft. Preisseite, FAQ (+ JSON-LD), Portal-Kaufpanel ohne „3 Plätze inklusive“.
- Stripe-Webhook gleicht `partner_seats` selbst ab (Checkout, Abo angelegt/geändert/gekündigt), idempotent, nur freie Plätze werden abgebaut. Prüfer `tools/partner-seats-webhook-pruefen.mjs` 18/18.
- Staging gemessen: frischer Partner 0, Kessler & Roth 3/3/0 unverändert. Demo-Partner mit Abo (voraussichtlich Marcel Junker 13 → 10, Nordwind 4 → 1) verlieren beim nächsten Portal-Aufruf die freien Inklusiv-Plätze.

### N153 · Partner sieht seine Marke selbst (Marcel 11.11.2026: „Er stellt sich das ein für seine Firma und sieht das selber auch. Das muss auf beiden Seiten so sein.“) — **v3301/v3301a/v3301b (`9ba776de`, `cf2be764`, `ab7c31da`) auf Staging nachgemessen 11.11.2026; Prod offen**
- **Ursache:** `GET /reseller-invite/my-branding` lieferte nur an `reseller_clients` (Kommentar „nicht für den Owner“). Alle Leser hängen daran: `mandant-branding.js` (App, PDFs, Tab-Titel, Boarding-Zeile), `qc-whitelabel.js`, `mb-whitelabel.js`, der PDF-Dienst.
- **Änderung:** zweiter Weg im Backend für Owner und Mitglieder (`reseller_members`), **nie für Admins** (info@ führt auf Staging den Test-Reseller „Schmidt & Partner“), gleiche Rangfolge wie `getResellerForUser`; Antwort trägt `rolle: 'mandant' | 'partner'`. Beim Partner gilt nur die MARKE — `brand_display` (seine Vorgabe für Mandanten) wird bei ihm nicht angewandt, seine Darstellung „für mich“ bleibt. Portal: Haken „Ansicht meiner Mandanten“ beim Partner durch Hinweis ersetzt; 31 Stilzeilen in `reseller-portal.js` auf `var(--wl-*)` (gold-audit 46 → 4, Basislinie 408 → 366), Text auf Akzentflächen hell/dunkel nach Kontrast (`_rpTinte`), Akzent als Schrift auf Schwarz über `--gold-2`.
- **Gemessen (Headless-Chromium im PDF-Container, echter Login):** Partner `--gold` = Partnerakzent in App, Quick-Check und Marktbericht-App, Tab „Kessler & Roth Finanzierung“ / „… Boarding“ / „… · Marktbericht“, Leistenlogo 216 × 54 px Kontrast 19,43 : 1, Portal 0 sichtbar goldene Flächen (vorher 6), `branding.get()` = Partnerfirma, Logo-Varianten, PDF-Palette = Akzent. Kunde A unverändert Partnermarke. Nach Abmelden `--gold` #C9A84C, kein `dp_wl_cache`, Titel DealPilot. info@: Backend-Abfrage liefert null (Admin). Bilder: `Dateien/Partner-Demo/Demo-Konto/partner-selbst/`.
- **Prod offen:** `rollout-prod.ps1` nimmt den ganzen Staging-Stand mit — dort liegt auch **landing-kern-1/1a (N152), das Marcel erst sehen soll**, und v3302 eines anderen Strangs. Ausrollen, sobald N152 freigegeben ist (Backend-Rebuild nötig).
- **Nebenbefund:** Marcel hat um 15:11 im Edge als Kessler-Partner den Akzent auf **#572836** gespeichert (vorher #8E2C48) — Messung danach mit #572836. Der Einrichtungs-Assistent trägt im Kopf weiter „DealPilot“.

### N152 · Landing „Kern“: Startseite kürzen, Preise oben, Datenbasis gemessen, SEO (Marcel 11.11.2026) — **landing-kern-1/1a (`a9593297`, `11de45e5`) auf Staging nachgemessen 11.11.2026; Prod offen (Marcel soll die Optik erst sehen)**
- **Startseite** 11.952 → 8.851 px (1440 px): kompakte Tarifkarten direkt nach Hero (Preise ab 944 px, Karten enden 1.660 px; Handy 390: Preise ab 1.448, erste Karte 1.692 px), Zusagen am Knopf (keine Zahlungsdaten · 4 Wochen Pro · danach automatisch Free, belegt: config.js `trial_days` 28, `plan_trials`), neuer Abschnitt **#daten**.
- **Gewandert:** Partner & Whitelabel, Mandantenstaffel, Rechenkerne-Module, Kontingent, Cockpit-Matrix → `preise.html` (alte Sprungziele `/#partner-plan|module|nachkauf|feature-matrix` leiten weiter); Live-Marktzinsen → `methodik.html`.
- **methodik.html** heißt jetzt „Datenbasis und Prüfung“: Grundsätze, Umfang, Abruftakte, Prüfung, Grenzen, Rechtsrahmen — kein Rechenweg mehr (15-Kapitel-Fassung in git vor `a9593297`); PDF `assets/dealpilot-methodik.pdf` entlinkt und per robots gesperrt, Datei liegt noch.
- **Datenumfang gemessen** (`tools/datenumfang-messen.mjs`, Staging nur lesend): 1.099.779 amtliche Datenpunkte (Zensus 894.880, Regionaldatenbank 108.137, Bautätigkeit 56.128, AK OGA 28.827, Register 6.187, GAA-Kennzahlen 2.557, Indizes 299, Bundesbank 2.764), 36 amtliche Dienste/Tabellen (10 BORIS-Dienste, 24 Statistik-Tabellen/Reihen, Bundesbank, AK OGA), 118 Ausschuss-Portale.
- **Fuß** aller Landing-Seiten: „DealPilot ist eine Marke von Junker Solution“, © Junker Solution; Sachverständigenbüro bleibt als eigene Spalte verlinkt. **6085** → 6.187 statisch.
- **SEO:** title mit Suchbegriff, canonical, og/twitter mit `assets/og-dealpilot.jpg` (1200×630), JSON-LD SoftwareApplication (4 Angebote aus config.js), FAQPage (27 Fragen, `tools/faq-schema.mjs`), Sitemap + preise.html.
- **Hero-Video** lädt erst nach dem Laden und nur ab 900 px (`dp2-kern.js`); Handy lädt nur das Poster.
- **Runde 2 (Marcel: „sieht mega geil aus“, 11.11.2026) — landing-kern-2/2a/2b/2c (`693cb38e`, `4acb9a4a`, `bf3657cf`, `78279796`) auf Staging nachgemessen:** öffentlicher **Deal-Check** (#dealcheck) mit den echten Kernen aus der App (dscr-engine, deal-kpis, score-tiers, dealscore; gleiche Buster, buster-ebenen SAUBER), Zins indikativ live; **geschichten.html** (16 Geschichten als Liste, im Menü), F&E nur noch als Band; `/#stories` und `/#forschung` leiten weiter; Betreibertext leistungsumfang → Junker Solution; **gelöscht:** Methodik-PDF, dp2-video.js, dp2-ablauf.js, pricing-plugin.js/.css, intro-kerosin.js, effects.js, env.js, market-live.js, hero-werbung.jpg. Startseite 8.157 px (1440), keine Scrollleiste bei 1440/1200/1100/390 auf Start, Preise, Datenbasis, Geschichten.
- **Offen:** Prod-Rollout nach Marcels Blick; Übergabe der Deal-Check-Werte in die App (dort gibt es keinen Weg); Kundenstimmen (keine erfunden); verwaiste Vorlagen bewusst behalten (alt-original, entwurf-*, demo-*, einstieg.*, messe-popup.js).

### N151 · Partner-Branding für das Partnergespräch 12.11. (Partner-Demo, 11.11.2026) — **v3299/v3299a (`616d4aea`, `60d783d5`) auf Staging nachgemessen; Prod offen (Marcel)**
Befund und Vorher/Nachher: `Dateien/Partner-Demo/Befund.md` (Abschnitt „Stand nach v3299a“), Bilder je Marke unter `<Marke>/nachher/`.
- **Logo-Kontrast (L1/L4/L10):** `js/logo-kontrast.js` vermisst beim Speichern im Portal, legt je Grund ein PNG ab (Migration 101). Gemessen: Kessler dunkler Grund 1,03 → 14,81 : 1 (weiß eingefärbt), Nordwind heller Grund 1,02 → 18,4 : 1 (dunkel eingefärbt), Lumen eigene Fläche unverändert. Schienen-Logo 84×21 → 216×54 px. Zweites Feld „Logo für dunklen Grund“ mit Vorrang, Ampel im Portal.
- **Mails (L7):** gehostete Logo-Route `/api/v1/public/partner-logo/:id/:art.png`, Einladung „<Partner> lädt dich ein“, `brand_mail_accent`, Absendername des Partners, Reply-To Partnerkontakt; Bestätigungs-Mail mit Logo und Partnerfuß.
- **Marktbericht-PDF klassisch (L3):** Partnerlogo, Artwork in Partnerfarbe, Fuß = Website des Partners.
- **DealPilot-Reste (L5):** Tab-Titel, „· Boarding/Quickboarding“, Markteinschätzungs-Karte, Erststart-Titel.
- **Offen:** Prod-Rollout (Migration 101 → Backend-Rebuild; danach öffnet jeder Partner einmal sein Portal oder die Varianten werden im Browser nachgerechnet). Nicht gebaut (Marcels Entscheidung): inklusive Plätze ohne Kauf, Webhook `partner_seats`, Objektübergabe Partner→Kunde, Subdomain/Login-Branding. Weiter offen: Text im Erststart-Assistenten nennt DealPilot noch im Fließtext, Willkommens-Mail ohne Logo, Bordeaux-Akzent auf Obsidian-KPI-Zahlen mit wenig Kontrast, Partner-Portal selbst hart Gold (L9).

### N150 · „WGFZ fehlt“ — WGFZ des Objekts ableiten (Marcel 11.11.2026) — **v3293 (`21ec8499`) auf Staging, mb-backend neu gebaut 11.11.2026; Prod offen**
Marcel: *„Wir haben oft ‚WGFZ fehlt‘. Können wir das ändern?“* `wgfzAbleitung()` (umrechnung_wgfz.js): Haus mit NHK-Gebäudeart aus BGF (bzw. Wohnfläche × SW-RL-Faktor), MFH/WGH aus Wohnfläche : 0,8 (GAA Bremen; Münster 0,75 im eigenen Bezirk); ETW ohne Gesamtgebäude bleibt „fehlt“; immer Stufe N, „eigene Angabe genauer“. Reiter zeigt „WGFZ x,xx · abgeleitet“. Gemessen (82 Staging-Berichte): Reiter-„fehlt“ 6 → 1; Berichte mit Umrechnung +1 (MFH Detmold, Bodenwert 476.000 → rd. 371.600 €). Prüfer `uk-wgfz-pruefen` ABLEITUNG 12/12, `wertermittlung-pruefen` grün (Ebene C unverändert).
- **Staging nachgemessen (Container, POST /potenzial und /wertparameter/zinssatz):** Bismarckstr. 27 Detmold Bodenwert 476.000 → 371.566 €, Ertragswert 900.000 → 865.000 €; Reiter-Antwort wgfz_abgeleitet: Detmold 1,00 (Wohnfläche), ZFH Löhner Str. 0,34 (BGF), EFH 2026-1132 0,26 (BGF), ETW 2026-001 fehlt.
- **Offen:** Browser-Abnahme Reiter Objekt (Detmold, ein EFH), Prod-Rollout mit mb-Rebuild.
- **Entscheidung offen (Marcel):** ETW über den MEA ableiten wie Bremen (Wfl. : 0,8 : (MEA × Grundstück))? Setzt voraus, dass der MEA dem Wohnflächenanteil folgt. Die 5 gemessenen ETW-Fälle hätten es nicht gelöst — ihnen fehlen Grundstück und MEA ganz.
- **Recherche (nicht gebaut):** NRW-WFS ALKIS vereinfacht (`wfs_nw_alkis_vereinfacht`, dl-de/zero-2-0) liefert je Gebäude Grundriss, Funktion, Gemeindeschlüssel — gemessen 11.11. an 30 Gebäuden in Bielefeld: **keine Geschosszahl**. Die führt nur das NAS-/AAA-Schema (AX_Gebaeude `anzahlDerOberirdischenGeschosse`, oft unbelegt; nicht gemessen). Ableitung „Grundfläche × Geschosse“ wäre ein zweiter Schritt mit eigener Messung.

### N149 · FLOW INVESTOR — Schnittstelle für den Makler-Hub (DealPilot Flow), 11.11.2026
Auftrag: `Dateien/Makler-Hub/Flow-Investor-Schnittstelle.md` (liegt nicht im Git; Marcels Antworten vom 11.11. stehen dort unten). Reihenfolge nach Nutzen: 7, 1, 3, 4, 2, 6, 5.
Marcels Entscheidungen 11.11.2026: Flow Investor wird ein eigenes Produkt, Preis/Plan offen → Freischaltung ohne Code (Plan-Merkmal `flow_linien` ODER Zusatz je Konto im Admin); Flow-Schlüssel (Bereich `flow`) nur mit freigeschalteter Linie, dann auch in der Testphase; automatische Kosten nur nach gezielter Genehmigung (Voreinstellung `frage`, `auto` nur ausdrücklich, mit Monatsgrenze); Co-Pilot mit Schreibrechten ja, mit Bestätigung.
- **7 · Linien und Zugang — IN ARBEIT, gebaut v3289 (`9d2b5549`, lokal, NICHT ausgerollt).** Migration `098_flow_linien.sql` (Spalte `user_zusaetze.linien`, KEIN Plan bekommt `flow_linien` — auch Partner nicht, nur vorbereitet), `zusatzService.flowLinien()` (Plan `makler_hub` = makler, Plan `flow_linien`, Zusatz `flow`), `maklerHubService.konto()` liefert `paket.flow_linien`, Hub-Schlüssel für jede Firma mit Linie: makler `crud` (wie bisher), investor/privat `flow`, beides `crud flow`; `middleware/flow.js` (FLOW_ROUTEN, `requireFlowLinie`), `auth.js` Flow-Weg; Admin › Nutzer › „Zusatz: DealPilot Flow“ mit drei Schaltern. Prüfer `tools/flow-zugang-pruefen.mjs` (36/36). v3290: `GET /hub/konto` zieht den Bereich selbst nach (`maklerHubService.bereichNachziehen`, Prüfpunkt Z6; ohne aktiven Schlüssel kommt einmal ein neuer als `api_key`). Offen: Staging-Abnahme (Admin-Schalter, Hub verbinden, Bereich im Protokoll `hub_protokoll` art `bereich`), echter Durchlauf mit dem Hub.
- **1 · Kennzahlen und Quick-Check auf dem Server — IN ARBEIT, gebaut v3289 (`9d2b5549`, lokal, NICHT ausgerollt).** `POST /api/v1/objects/:id/berechnen` (Linie investor, kostenlos, `expectedVersion`/409, `speichern:false`), Ergebnis in `data._flow_berechnung`; `GET /api/v1/objects/felder` (Feldkatalog des Agenten, `?suche=`). Abbildung Objekt → Kerne aus `objekt_schnellblick` herausgelöst nach `services/objektRechnung.js` (Bot und Flow rechnen über dieselbe), Investmentprofil als Parameter (Score-Gewichte über neues `DealScore.gewichteAus()`, Ampel-Schwellen, Lage-Ziel, Profil-Sätze). Prüfer `tools/flow-berechnen-pruefen.mjs` gegen 57 eingefrorene Objekte (Demo-Konto + Rundgang-Objekt, nur Rechenfelder): E1 Kern bitgleich 57/57, E2 Browser 37 von 45 gleich bis auf Rundung, 8 Abweichungen mit gemessener Ursache in `tools/flow-berechnen-basislinie.json`. Offen: Staging-Abnahme an echten Objekten; **nicht abgebildet** (bekannt, Basislinie): Tilgungsaussetzung mit Bausparvertrag am Darlehen I, Überführung (verkehrswert_ueberf/ueberf_restschuld), weitere Darlehen (`weitere_darlehen`), Erbbau-Abschlag auf den Wert; **Entschieden 11.11.:** ohne Bewirtschaftung kein Score – so lassen. v3290: `/berechnen` rechnet mit den Zielen aus Punkt 3 (min_bruttorendite als Zielrendite an den Kern, max_kaufpreis/max_faktor deckeln den Zielpreis, `quickcheck.ziele`).
- **3 · Richtwerte und Ziele als festes Profil — IN ARBEIT, gebaut v3290 (`c469647a`, Staging seit 11.11.).** `GET/PUT /api/v1/flow/profil` (`routes/flow.js`, `services/flowProfil.js`, Linie investor, in FLOW_ROUTEN). Keine dritte Ablage: Investmentprofil in `browser_vorgaben` (keys.dp_investment_profile, Ziele/Alarme/Freigaben dort unter `flow`; ziele.min_dscr = ip.min_dscr, ziele.min_cashflow_monat = ip.min_cashflow_vor_st), Lage-Ziele in `lage_profil`. Freigaben `auto|frage|nie`, Voreinstellung frage, `auto` nur mit `monatsgrenze_eur` > 0 und Vermerk. `PUT /user-settings/browser_vorgaben` behält den jüngeren Flow-Block (`flowBewahren`), damit ein alter Browser-Tab ihn nicht löscht. Prüfer: `flow-berechnen-pruefen` E4 (17). Offen: Staging-Abnahme der Route mit echter DB (PUT → App zeigt die Werte im Investmentprofil, Bot rechnet damit); Ziel-Felder `min_bruttorendite`, `max_faktor`, `max_kaufpreis` hat die App-Oberfläche noch nicht; Alarme nutzt erst Punkt 4, Freigaben erst Punkt 6. Grenze: ip-Felder (min_dscr …) schützt `flowBewahren` nicht – ein alter Tab kann sie zurückschreiben wie jede andere Einstellung. **v3292 (`5f334fd4`, Staging):** Lücke geschlossen – legte der Hub `browser_vorgaben` für ein Konto ohne Blob an, hätte `vorgaben-sync.js` (Zweig „Server gewinnt“, `setzen(server)`) beim ersten Laden Bewertungsvorlage, Gewichte und eigene Profilfelder entfernt. Jetzt Marke `flow_angelegt`, der Browser führt zusammen. Prüfer E5; echter Lauf auf Staging mit Wegwerf-Konto grün (siehe Journal v3292).
- **4 · ImmoMetrica-Stände und Preissenkungen — GEBAUT v3298/v3298a (`c5b1256b`, Staging 11.11.), JOB AUS.** Migration 100 (`immometrica_staende`, `immometrica_ereignisse`, `immometrica_abruf`), `services/immometricaFlow.js` (Erkennung neu/preis_gesenkt/unter_zielpreis/offline/wieder_online, Verknüpfung über `_immometrica_id`, Preishistorie `data._preishistorie`, Webhook über `maklerHubService.ereignis` mit Nutzlast), `GET /api/v1/immometrica/ereignisse?seit=`. Prüfer `immometrica-flow-pruefen` (24). **Messung 11.11. (1 Ergebnisabruf, Demo-Konto):** Kontingent 600/Monat, 158 genutzt, 0 verborgen; Suche 110695 hat 1.495 Treffer, Seite 1 = 50. Ein voller Grundstand hätte das Monatskontingent gesprengt → Grundstand nur Seite 1 (`FLOW_IMMOMETRICA_GRUNDSTAND_SEITEN`), danach nur inkrementell. **BLOCKIERT:** Freigabe des Jobs durch Marcel (`FLOW_IMMOMETRICA_JOB=an`, Rhythmus `FLOW_IMMOMETRICA_STUNDEN`, Vorgabe 6). Offen: Job berücksichtigt nur Konten mit Zusatz `flow` investor (nicht Plan-Merkmal).
- **2 · Offerte nur mit der Objekt-Id — GEBAUT v3295 (`5bcc5de6`, Staging 11.11.).** `POST /api/v1/objects/:id/offerte`: Auftrag auf dem Server (`services/offertePayload.js`, Blöcke und Feld-Ids wie `ui.js _buildAIPayload`, Kennzahlen aus `objektRechnung`), Marktbericht-Verlauf wie `/ai/analyze`, dieselbe `analyze()` mit `_offerteDeckeln` und `_bestandModus`, als `ai_analysis` mit Versionssperre, nichts versendet, Monatsgrenze `ai_analysis` des Plans; `vorschau:true` ohne KI. Prüfer `offerte-payload-pruefen` gegen den Auftrag aus `prompt-lecks-pruefen` (kein unbekannt fehlendes Feld; nur im Browser: Steuer-Jahresverlauf/Wende/Werbungskosten, Potenzial, Indexmiete, Bestand, RND-Assistent, Investor Deal Score, Equity Multiple, KI-Stil – mit Grund gelistet). Staging: Vorschau + 1 echte Offerte (125.000 € bei KP 132.000, Mail-Entwurf, gespeichert). Offen: die nur-im-Browser-Felder, falls der Hub sie braucht (Jahresschleife serverseitig wäre ein eigenes Paket); `investor_profil` ohne App-Vorgaben (nur Gesetztes).
- **6 · Freigabe für kostenpflichtige Stufen — GEBAUT v3296 (`9904f8df`, Staging 11.11.).** `POST /api/v1/kosten/anfrage|freigeben|ablehnen` (`services/kostenFreigabe.js`, Tabelle `kosten_freigaben`, Migration 099): Preis je Bewertung (Spiegel `config.js EINZELKAUF`, geprüft), Kontingent-Rest, Regel aus `profil.freigaben` (auto bis Monatsgrenze, frage, nie), Token je Stufe und Objekt, 24 h, einmal. `runReport` verlangt für Flow-Schlüssel (und jeden, der einen schickt) einen eingelösten `kosten_token`, sonst 402 mit Weg; Token wird bei Fehler/no_data wieder frei. Telegram-Bot geht denselben Weg (Ja = Freigabe, nie = kein Abruf). Prüfer `kosten-freigabe-pruefen` (33). Staging: 402 ohne Token / ohne Freigabe / falsches Objekt, 403 bei nie – kein echter Bericht abgerufen. Offen: echter Bericht mit Token (kostet) bei der Abnahme; Browser-Sitzung bleibt bewusst ohne Token.
- **5 · Co-Pilot über die API — GEBAUT v3297 (`d27eb1a3`, Staging 11.11.).** `POST /api/v1/agent/frage|bestaetigen|verwerfen` (`services/flowAgent.js`): `agentLauf` mit allen Werkzeugen, schreibende nur als Vorschlag (Tabelle `agent_vorschlaege`, Token) und erst mit `bestaetigen` ausgeführt (`bestaetigt:true`), kostenpflichtige nur mit `darf_kosten` + freigegebenem `kosten_token` (legt Stufe und Objekt fest), sonst `kosten_vorschlag`; Tageslimit = `copilotKontingent` (ein Zähler mit App und Bot). Prüfer `flow-agent-pruefen` (12, Modell als Drehbuch). Staging: 1 echter Lauf – Notiz-Änderung vorgeschlagen, nicht geschrieben, nach Bestätigung geschrieben, zweites Bestätigen 404. Offen: Antwortformat ist Telegram-Markdown (SYSTEM des Bots) – ggf. eigener Stil für den Hub.
- **V · Marcels Vision (11.11.2026) — eigener KI-Agent im Flow, wie der Co-Pilot.** Per Sprache E-Mails vorformulieren, Abfragen stellen, Termine über Telegram abfragen und anlegen, Protokolle diktieren, gebündelt Daten aufnehmen und sortiert in Listen ablegen. Alexa-Skill später im Hinterkopf. Baut auf 5 (Agent über die API) und 3 (Profil) auf; Demo-first, bevor gebaut wird.
- **Gefunden beim Bau von 1, mitbehoben in v3289 (Bot rechnet seitdem anders, näher an der App):** Abbildung zählte `ji_p` (sonstige Nebenkosten) nicht; `mietausfall` doppelt zum Leerstand (seit v3238 zählt calc.js ihn nicht mehr); Erbbauzins fehlte; Darlehen II fehlte; ein im Browser gestempeltes Objekt ohne `_dealpilot_score` bekam ein abgeleitetes Darlehen statt Barkauf. **v3290 behoben:** Bot-Vorgabe `ek_quote` kommt jetzt an (`botVorgabenService.ergaenzung`, nur wenn am Objekt kein Eigenkapital steht); der Bot rechnet den Score mit dem Bewertungsprofil des Kontos (dieselben Gewichte wie `/berechnen`, `flowProfil.lesen`).

### N146 · v3279 auf Staging (10.11.2026) — Staging-Abnahme offen, dann Prod
Gebaut und auf Staging ausgerollt (fe30f51d, 660a76c7): Miete je m² ohne Zuschläge (Mietentwicklung und DS2-Kennzahl Ist-/Marktmiete), Rückfrage bei abweichender Adresse (Datenaufnahme und Dokument-Einlesen), getrennter Score im Abschluss der geführten Eingabe, Beispiele zur Standardstufe, Infotexte Notar (GNotKG) und Kappungsgrenze. Nachgemessen: Buster v3279 geladen, 900 + 40 € auf 100 m² ergibt 9,00 €/m², Adressvergleich im Knoten getestet. **Noch nicht im Browser bedient:** die Rückfrage mit einem echten PDF fremder Adresse und der Abschluss der geführten Eingabe mit „Zwei Scores“. Danach Prod.
- Offen dazu: Rechnungen (Beleg-Leser) lesen keine Objektanschrift, dort gibt es weiter keinen Abgleich.
- Offen dazu: `tools/handbuch-erzeugen.mjs` ist rot (14 Belege in `tools/handbuch-ablaeufe.mjs` veraltet), das Handbuch trägt deshalb noch den alten Notar-Text.

### N147 · Video Sachsenstraße 18 (Modul 07) neu: Miete unter Vergleichsmiete (10.11.2026)
Marcel: Beispiel schlecht gewählt, die Miete lag über dem Mietspiegel und der Stellplatz zählte mit. Kaltmiete im Drehbuch unter 7,80 €/m² setzen (z. B. 700 €), damit die Erhöhungstreppe mit Kappungsgrenze zu sehen ist, Stellplatz erkennbar extra. Außerdem Modul 26 Wohnung 1 prüfen: die errechnete Mieterhöhung liegt unter der Bestandsmiete.
- **Stand 11.11.2026 (v3281–v3281b, 2c1d9482):** Drehbuch auf 600 € umgebaut, Prüflauf sauber (Treppe, Kappung, verlangbar/wirksam ab). Aufgenommen 11.11.: stumm und onyx, 4:20, in Videoreihe/Modul 07; Stimme Marcel offen (N145).
- Gefunden dabei: `calc.js` Z. 4164 „Aktuelle Miete pro m²“ zählt den Stellplatz weiter mit (Rest von v3279, App-Fehler, offen).
- Modul 26 Wohnung 1: App-Logik, kein Drehbuchfehler – Bestand rechnet die untermarktliche Ist-Miete (6,00 €/m², Band ab 6,16) mit der marktüblichen 7,70 €/m², die Mieterhöhung mit der Soll-Miete 469 € ab Wirksamkeit → 106.000 statt 107.000 €. **Behoben 11.11.2026 in v3283 (`2ad90286`, nur Staging):** Marcel „nimm das, was richtig ist“ — ImmoWertA 31 c: Mindermiete je Wohnung als boG auch im Bestand, Anteil am Haus aus dem Ertragswert der Wohnung; jetzt ETW 105.000 / 106.000 €, Anteil 111.711 / 112.749 €. **v3287 (`82c492e3`): Zielbild nie unter der Mieterhöhung; Bandänderung 7,70 → 7,30 kommt vom Stichtag 01.01.2025 (Kaufdatum → Übergang → Stichtag), Satz 2024 statt 2025 — Entscheidung Marcel offen, welcher Stichtag in Modul 26 gilt.** **v3288–v3288b (11.11.2026, `56cea8ae`, `a359f47c`, `e27a365d`): Stichtag = Tag des Laufs (Marcel), Mitschnitt `zielbild26` neu, Video 26 neu aufgenommen (14:21, stumm + onyx).** Offen: Videothek mit Marcels Stimme, Browser-Abnahme Detailansicht, Prod, Szene 12b Marktpreise (Knopf seit v4 unter „Abrufe“).
- **Entscheidung Marcel 11.11.2026:** Modul 07 bleibt in der Fassung vom 11.11. früh, obwohl bei 3:13–3:55 noch die alte Opportunitäts-Anzeige (−23,1 %, vor v3286) zu sehen ist — keine Neuaufnahme.

### N148 · Demo-Objekte: 90 Felder in keinem der 54 Objekte gefüllt (10.11.2026, gemessen auf Staging)
Unter anderem Inventar (inv_kueche, inv_stellplatz …), Sonderumlage weg_su, Kaufpreisraten kp2–kp4, Darlehen II und Bausparvertrag, § 7b, Mietspiegel ms_*, Zielbild zb_*, Mietvertrag mv_*, Eigentum eig_*, Gesellschafterdarlehen, Erbbaurecht, Sanierungsplan. Vorschlag: ein eigenes Prüfobjekt „Vollausstattung“ im Demo-Konto. Entscheidung Marcel offen (Storybook und Videos zählen 54 Objekte).

### N145 · Videothek auf die neuen Messe-Videos (10.11.2026) — **STAGING ERLEDIGT 11.11.2026 (v3285 2545a72d, 26: v3291 cc14d70b), Prod offen**
**Stand 11.11.2026 (v3285):** 20 Videos (Ü1, Ü2, 02, 03, 05–09, 10a–c, 11–15, 21, 24, 25) auf Staging: stumm aus Videoreihe/, Ton = Marcels Stimme aus Videoreihe-Marcel/_landing (Bytegröße gegen Server gleich), alte 40 Dateien in `medien/videothek/alt-vor-v3276/`; `videos.json` Dauer, Kapitel je Szene (07 neu aus schnellem Lauf), Stichworte ohne Straßen/Orte, 20 Poster neu, Ü1 „Quick-Check“, Story/Unterzeile 11, 12, 15 neu; Medien-/Poster-Buster v3285, landing-videothek-8. Im Browser gemessen: alle 20 laden stumm und mit Ton, Dauer ±1 s, Kapitel 07 (1:21) und 11 (3:20) springen richtig. **Prod offen:** die 40 MP4s nach `/opt/dealpilot/frontend/landing/medien/videothek/` (alte nach `alt-vor-v3276/`) und v3285 ausrollen. **26 (v3291):** Aufnahme v3288b, 861 s, 16 Kapitel, Ton Marcel, neues Poster; auf Staging gemessen (lädt stumm/Ton, Kapitel 4:21 und 9:20 springen richtig). Prod: 42 MP4s statt 40.
**BLOCKIERT:** Die Landing-Videothek spielt mit Ton Marcels Stimmklon (ElevenLabs, ~0,3 Credits je Zeile). Die 21 heute neu aufgenommenen Videos (Ü1, Ü2, 02, 03, 05–09, 10a–c, 11–15 ohne 04, 21, 24, 25, 26) haben nur onyx. Neu mit Marcels Stimme: **405 Zeilen, ~49.000 Zeichen, rund 120 Credits** – braucht Marcels Freigabe. Ohne sie passt die alte Sprecherspur nicht mehr zum neuen Bild.
- Marcel entscheidet: (a) Marcels Stimme neu (Credits), (b) onyx-Fassungen nehmen, (c) neu nur stumm (`datei_ton` weg).
- Danach: MP4s nach `frontend/landing/medien/videothek/` (Staging, dann Prod; alte nach `alt-vor-v3276/`), `videos.json` mit neuer Dauer und Kapiteln je Szene: `scratchpad/kapitel.cjs` liest sie aus schnellen Läufen (`?tempo=0.35`, 21 Module, `empfang/k_<nr>.json`) und `texte.json`; alle 21 zugeordnet (Probelauf, nicht geschrieben). `messe-schleife-daten.mjs` danach laufen lassen.
- Inhaltlich prüfen: Story/Unterzeile von 11, 12, 15 (neu geschrieben) und Ü1-Titel (Video sagt „Quick-Check“, Videothek „Quick Boarding“). 28 der Videothek ist die lange Fassung (553 s) und bleibt; 29, 30 stehen nicht in der Videothek.

### N144 · Abend 09.11. (v3261–v3268, Prod 1.0.92–1.0.96) — **ERLEDIGT bis auf „Offen“**

v3261 Darlehen II Bank-PDF + Tilgungs-/Zinsplan, Finanzierung als Kacheln je Darlehen (finanzierung-kopf.js), _v()-Fehler „3.50“→350 behoben · v3262 RND-Assistent 8 Schritte (Sachverständiger raus) · v3264 Konditionen offen · Mietspiegel: 78 Wertedateien (Tabelle + Regression, werte.js erweitert), Verzeichnis werte_nutzung verboten (56) / vorbehalt (9) · v3265 Einheiten: Vergleichswert je Wohnung bei WEG (amtlich → Angebotsniveau Abruf „Marktpreise“ − Abschlag → Ertragswert ersatzweise), Wohnungsfenster in Karten, „Vom Haus geerbt“ einzeilig, Sicherheitslücke POST /potenzial markt:true geschlossen · v3266 DealPilot-Näherung Vergleichsmiete (Zensus × Baujahr/Größe, Faktor 1,109, LOO 7,5 %, 59 Städte) · v3267 Näherung zählt für die Mietpreisbremse, mit Begründung · v3268 Steuer je Halter: GmbH/UG „Betriebsausgaben“ (kostenBegriff), Gesellschaftskosten am Mandanten, Hinzurechnung § 8 Nr. 1 GewStG, Verkauf in der GmbH steuerpflichtig (Exit/IRR/Prompt korrigiert), KSt-Senkung 2028–2032, UG-Rücklage nach Verlustvortrag, einfache Kürzung 0,11 % Grundsteuerwert (vorher Grundsteuer ×12!), Rücklagen nicht mehr als Werbungskosten, § 82b nur privat, GbR nur eigener Anteil + Feststellung § 180 AO · Demo Staging: Westerfeldstr. 140 Werbungskosten ergänzt, Hölderlinstr. 1 (Demo Immobilien GmbH) Betriebsausgaben + Gesellschaftskosten 3.930 €/J · Mappe Dateien/Steuern (00/01/02 HTML+PDF, Fragenliste 49 Fragen).

**Offen (Marcel):** grenzsteuer_vorgabe 40,45 % (Text sagte 42 % × 1,055 = 44,31 %) — welcher Wert? · Steuer-PDFs der Beispielobjekte in die Mappe (Download-Freigabe) · Demo-Objekte auch auf Prod? · Videos: Freigaben (Kopien im Demo-Konto, 3 KI-Abrufe, Muster-PDFs auf Staging, Aufnahmezeit, Vertonung); Reihen 11/12/15 brechen, 04/16/18 ersetzen · Mietspiegel: Speicherverbot-Städte Freigabe anfragen?, nur-Spanne-Städte, Regensburg/Neuss/… Vorbehalt · Kanzlei-Fragen P-01…P-27, G-01…G-22.

### N143 · Runde 09.11. spät (v3252–v3260, Prod 1.0.90/1.0.91) — **ERLEDIGT bis auf „Offen“**

v3252 WGFZ-/SWF-/UK-Kachel zeigt den Wert aus dem letzten Bericht (history: wgfz_angewandt, wgfz_schritt), Einheiten-Fenster gegliedert (Vom Haus / Vorgabe je Wohnung, Knöpfe bündig, WEG-Tooltip) · v3253 Deal-Aktion: kein Absprung mehr in die Marktbericht-Ansicht (dpMbAbrufZeigen/dpMbBerichteZeigen), Dokument-Kacheln gleich groß, BMF-Rechner-Absprung raus, Schrift wie Reiter Objekt · v3254 „DSCR-Grenze greift“ unter dem Gesamturteil raus → Satz im Rechenweg (ScoreTier.deckelSatz), Cockpit zwei Karten über DealPilotScoreHero.zweiAnsicht (dieselbe Funktion wie Reiter Bewertung) · v3255 Mietspiegel-Werte Stufe 2: Format, werte.js, Route /mietspiegel?ags=&baujahr=&wfl=, Prüfer mietspiegel-werte-pruefen.mjs; 31 Städte (9 Demo-Orte, 13 NRW, 9 übrige), 82 Prüfbeispiele · v3256 Finanzierung: Marktzins-Knopf unter Tilgung, Fehlt-Box kompakt, weitere Darlehen mit Tilgungs-/Zinsplan (DpDarlehenWeitere.monatsplan) und Bank-PDF-Import, Wortwahl Tilgungsaussetzung; Ist gegen Soll in den Reiter Bewertung (stammte aus v1451, hing hinter #r-sanfin) · v3257 Fotos gleich groß, Menü ⋯ für Vorher/Nachher/Titelbild; WEG-Rücklage-Info als Zeile; Steuer-Diagramm eingeklappt · v3258 RND-Assistent im Makler-Hub-Stil · v3259 Pilot-Analyse eine Kopfzeile + Reiterleiste · v3260 Mietspiegel-Werte mit Rechtevorbehalt (Minden, Leipzig, Detmold: freigabe gesperrt) außerhalb Staging gesperrt (Proxy setzt nur_frei=1 nach APP_URL) · Verzeichnis: unklar 33 → 7, München = Regression.

**Offen (Marcel):** Nutzungsrechte Minden/Leipzig/Detmold (dann freigabe-Feld entfernen) · Köln, Düsseldorf, Leverkusen, Duisburg, Bremerhaven untersagen Speicherung → Freigabe anfragen? · ~~Mietspiegel nur mit Spanne ohne Mittelwert (Stolberg, Euskirchen, Erfurt) zulassen?~~ ja, Mitte der Spanne (Marcel 05.12.2026, Runde 4) · Gronau „keiner“ nur per Kreisbericht belegt · Feld „Wohnlage laut Mietspiegel“ + Merkmale (Balkon, Bad …) am Objekt? · Sparrate bei Tilgungsaussetzung weiterer Darlehen/D2 · ~~Regressions-/Punkte-Mietspiegel (München, Essen, Duisburg …) ernten~~ Runde 4: München schon M5, Essen und Duisburg Raster vollständig · übrige Tabellen-Mietspiegel (Wiesbaden, Mainz, Kassel …) · Wuppertal ab 01.12.2026, Dortmund ab 01.01.2027 nachernten · handbuch-daten.js neu erzeugen (Stand v2555).

### N142 · § 558 rechtlich nachgezogen, Mietspiegel-Verzeichnis, Objekt/Cockpit (09.11. abends, v3246–v3251) — **ERLEDIGT bis auf „Offen“**

v3246 Vergleichsmiete: eigene belegte → Mietspiegel (Spanne, Standard OBERER Wert mit Hinweis, je Objekt umschaltbar Mittel/Unter; Felder ms_art/ms_unten/ms_mittel/ms_oben/ms_stand/ms_url/ms_wahl) → amtliche Mietpreisübersicht → Schätzung Angebotsmiete minus Abschlag nach Marktlage (config.js mieteAngebotAbschlag: angespannt 22 % = Bremse oder 15-%-Kappung, mittel 10 %, entspannt 5 % nur mit Einwohnerzahl < 20.000; Berlin Warnung; Jahreswert miete_angebot_abschlag) · eigene Soll über Kappung gekappt · v3249 eigene Soll auch auf belegte Vergleichsmiete × Fläche begrenzt (Schätzung: nur Hinweis) · Mietspiegel-Verzeichnis Phase 1 (marktbericht/backend/src/lib/mietspiegel/verzeichnis.json, 198 Sätze, alle 195 Städte ≥ 50.000 + Demo-Orte; 129 qualifiziert, 35 einfach, 1 keiner, 33 unklar; Prüfer mietspiegel-verzeichnis-pruefen.mjs) · v3250 Route GET /marktbericht/mietspiegel?ags=, Anzeige „Mietspiegel der Gemeinde …“ am Objekt, Jahreswert mietspiegel_verzeichnis · v3251 AGS ging nach loadData verloren (eigener Speicher PLZ→AGS) · v3247 Objekt: Wertkacheln in Pilot-Optik ohne „Karte“, Einheiten-Knopf im Kasten „n Einheiten erfasst“, Pilot-Lage über der Lageklasse mit Kopfknopf, Abweichungen zum Marktbericht eingeklappt · v3248 Cockpit: Bereiche je Teil-Score (Investment 4, Finanzierung 2) aus DealScore2._zweiScores, Zusammenfassung Bestand|Soll|Zielbild, Tabelle je Objekt ohne Summenzeile, „Auswertung“ ersetzt durch Liste „Pilot fragen“ (9 Fragen, /ai/copilot portfolio), Steuer über alle Objekte lädt bei direktem Einstieg nach + Kachel in „Einfach“.

**Offen:** Mietspiegel Phase 2 (Werte; 93 frei verfügbar, NRW zuerst) · 33 unklare Verzeichnissätze · abgelaufen: Cottbus, Schwäbisch Gmünd, Görlitz · Abschlag-Stufe „entspannt“ greift erst mit Einwohnerzahl am Objekt · Abschlag selbst messen, sobald Mietspiegelwerte vorliegen · ms_*-Felder nicht in der Detailgrad-Zuordnung (zählen als Experte; detailgrad-pruefen Experte 301 ≠ 287, Altbefund) · Messe-Drehbuch: .hbars-Bereichsnamen bei Zwei-Score-Ansicht, #mfh-oeffnen neue Position.

### N141 · Entscheidungen 09.11. nachmittags (v3242–v3245) — **ERLEDIGT bis auf „Offen“**

v3242 Vergleichswert ETW ohne amtliche Kaufpreisbasis führt als Stufe M (Angebot minus Abschlag, indikativ, Weg zum Ausschuss, Belastbarkeit −30; wertermittlung-pruefen B60) · v3243 Halter & Eigentum als Karte im Reiter Steuer (Experte, IDs unverändert), Sanierungs-Werbungskosten-Haken ab Einsteiger · v3244 § 558 nur, wo § 558 gilt: Staffel/Index/Gewerbe § 558-Anteil = Ist, eigene Soll als Posten „nach Vertrag“ (§ 557a/557b); Vergleichsmiete ohne me_soll (kam aus den Einheiten-Soll-Mieten), Rangfolge eigene → amtlich (Mietspiegel/Mietpreisübersicht) → Marktmiete als Ersatz · v3245 die von mietrecht() (v3158) gemerkte GENUTZTE Vergleichsmiete wurde als amtlich zurückgelesen (Bismarckstr. 10,72, Gohliser 10,40) → eigener Schlüssel.

**Offen:** Mietspiegel-Register (qualifiziert/einfach je Gemeinde) — heute kennt die App amtlich nur die Mietpreisübersicht Minden-Lübbecke; Detmold, Leipzig u. a. fallen auf Marktmiete (Ersatz) oder eigene Vergleichsmiete · eigene Soll-Miete einer Einheit geht bei normalem Vertrag weiter als § 558-Wert durch (nur Hinweis über Kappung, nicht gedeckelt) — kappen? · Stufe M: echter Bericht auf Staging nicht erzeugt (nur Prüffälle) · zielbild-haus-pruefen rot seit v3150 · deploy-staging baut die Backends NICHT neu (09.11. von Hand).

### N140 · Runde 09.11. (v3233–v3241) — **ERLEDIGT bis auf „Offen“**

v3233 Vermögen & Haushalt auf BEIDEN Prod-Adressen gesperrt (APP_DOMAIN hat app.dealpilot.immo UND app.dealpilot.junker-immobilien.io; die Sperre kannte nur die erste), Umsetzungswünsche per Klasse versteckt · v3234 Cockpit: zwei Scores (Investment/Finanzierung) bei Einstellung „Zwei Scores“, Score-Karte wie vor v3227, Geteilte Objekte raus, „Wie wird gerechnet“ eingeklappt, Zielbild-Tabelle je Objekt (Bestand → Soll → Zielbild) · v3235 Einstellungen: Co-Pilot (KI) ausgeblendet (N139), Karte im Objekt fest Bütten, Layout „DealPilot“ raus (Rückfall Aktenmappe), Objektkarten Aktenreiter/Ampel/Minimal/Kennzahlen raus (Rückfall Bordkarte), Score-Leiste minimiert raus, PDF-Export-Einstellungen raus · v3236 Detailgrad: Import füllt nur sichtbare Felder (Rest gelistet, nach höherer Stufe erneut einlesen füllt leere), ein Einheiten-Knopf, Einsteiger ohne Einheiten/Eigentum & Erwerb/Mietentwicklung-Detail, Sanierungskosten ab Einsteiger, leere Abschnitte aus · v3237 Objekt: Lage kompakt, Wertparameter als Kacheln (Genau ansehen = alte Zeilen), Bodenrichtwert-Karte mit Zonen (bundesweiter WMS der Gutachterausschüsse; BY/SH Link aufs Landesportal), Einklappen dezent · v3238 Finanzierung in Gruppen, Anschlussfinanzierung als Kasten mit Beginn; Mietausfall = Jahresnettokaltmiete × Leerstand % (vorher Doppelzählung Mietausfall + Leerstand im Cashflow; alte Werte umgerechnet bzw. als Hinweis `mietausfall_alt`) · v3239/v3241 einheitlich.css: Felder/Karten/Hinweise aller Reiter und Fenster wie Reiter Objekt, Handy-Felder 16 px/44 px.

**Offen:** Vergleichswert ETW ohne amtliche Grundlage — Angebotsmedian minus Abschlag als führend (indikativ)? Entscheidung Marcel · Eigentum & Erwerb in den Steuer-Reiter („Halter & Eigentum“, Experte)? Empfehlung liegt vor · Einsteiger: Sanierungssumme nur in Gesamtinvestition, Werbungskosten-Haken aus — gewollt? · Sprechlauf-Vorschau (voice-import.js) rechnet noch eigenen Mietausfall-Posten · `mietausfall_pct` in Einstellungen/Onboarding/Standardwerte ohne Wirkung · „Eigenes Wissen“ (Co-Pilot) nirgends mehr änderbar · tools/detailgrad-pruefen.mjs rot schon vor dieser Runde (#dpuew-stage seit v3191 weg, Experte 294 statt 287) · Messe-Drehbuch öffnet `#dp-hero-auf` (gibt es nicht mehr) · „Wunschliste“ auf Prod nicht gefunden — Screenshot von Marcel.

### N139 · Co-Pilot (KI)-Einstellungen ausgeblendet am 09.11.2026 (v3235) — Funktion besteht weiter, **offen**

Marcel 09.11.2026: *„Unter Einstellungen können wir zudem den Co-Pilot (KI) rausnehmen, dürfen aber nicht vergessen, dass wir den noch haben.“* Ausgeblendet ist nur der **Reiter** (`frontend/js/settings.js`, Knopf `data-tab="api"` mit `style="display:none !important"`). Pane, Felder `set_ai_*`, Speichern und Prompt-Aufbau sind unverändert; früher gespeicherte Vorgaben (Länge, Ton, Fokus, eigene Anweisungen, Vorlagen, eigenes Wissen für alle Piloten) gelten weiter. Strategie und Risikoneigung hebt `einstellungen-schlank.js` weiter nach „Mein Profil“.
- **Wieder einblenden, sobald** Marcel die KI-Vorgaben wieder für Kunden öffnen will oder „Eigenes Wissen“ einen neuen Ort braucht — dazu nur das `style`/`aria-hidden`/`tabindex` am Knopf entfernen und den Hilfetext (`help.js`, Abschnitt „Kontakt & Logo“ und „Die Reiter im Überblick“) zurücknehmen.
- Bis dahin: **wer „Eigenes Wissen“ ändern will, kommt nicht mehr hin** — das ist der eine Wert, der dort nur einstellbar war. Vor dem nächsten Kundengespräch dazu klären.

### N138 · Runde 08.11. nachmittags (Prod 1.0.83, v3223–v3230) — **ERLEDIGT**

W-4 Pilot als ganze Figur, ein/aus (am Konto, DpHinweise `pilot_blase`), aus = Fragezeichen oben; Tower-Pilot ausgeblendet, „Feld erklären“ und „Hilfe“ im Fenster · W-15 15-%-Frist auf den Monat, AfA im Kaufjahr anteilig ab Übergangsmonat, danach volles Jahr (R 7.4 Abs. 9 EStR) · W-17 weitere Darlehen im Investment-PDF eine Zeile je Darlehen, mit Darlehen untereinander (vorher Sprung auf Folgeseite und Überlauf rechts) · Marktberichte in Deal-Aktion als Liste, „PDF abrufen“ = Profi (Stufe 1/2 weiter altes PDF, Profi gibt es dort nicht) · Reiter Objekt: „Im Marktbericht öffnen“ raus · Teilen raus (Kachel, Knopf, Tour, QR-Pass; Cockpit-Abschnitt nur mit aktiven Pässen) · Objektdaten in fünf Gruppen, nicht passende Felder aus · Wertanker-Vergleich eingeklappt als eigene Zeile · Vermögen-PDF im Dokument-Design · Cockpit vereinfacht (Score-Karte, Kennzahl-Kacheln, Gesamtbewertung, Bestand↔Zielbild-Tabelle, Listen eingeklappt) · Jahresabschluss unter Mandanten je GmbH/UG · Anlegerprofil-Sets 2×2 ohne Überlauf · Demo-Konto STAGING: ältere Marktberichte von 11 Bestandsobjekten über die Jahre seit Kauf verteilt, Werte vom letzten Bericht mit 2–3 %/Jahr zurückgerechnet (Sicherung `/root/backups/mb-20261108-1526-vor-demoverlauf.sql.gz` auf Staging).

**W-10 gestrichen** (Marcel 08.11.: „kannst du weg lassen“).

**Nachtrag 1.0.84/1.0.85:** Demo-Verlauf auf Prod (Marcel „ja“; fehlende Berichte als Kopien ergänzt, ~1,5 je Jahr, Sicherung `/root/backups/mb-20261108-1630-vor-demoverlauf.sql.gz`) · Datenschutz 1.5 mit Abschnitt 10 (6) Erinnerungsmail · Quick-Check-Pass aus (`qc-bridge.js _handleAutopass`), Tour qb-pass raus · **Vermögen & Haushalt auf Prod gesperrt** bis Marcels Freigabe (`vermoegen.js PROD_GESPERRT`) · v3232 Deal-Aktion in weißen Karten wie Reiter Objekt.

**Offen:** Steuer Gesellschaften (Befund 08.11.): GmbH rechnet KSt/GewSt, aber mit der privaten Werbungskosten-Tabelle; GewSt ohne Hinzurechnung § 8 Nr. 1a; GbR-Objekt selbst geht mit 100 % statt Quote ins zvE; keine Feststellung je Gesellschafter · Importe nur D1/D2 (bleibt Backlog) · Quick-Check-Pass mit QR (qc-bridge) und Tour „qb-pass“ noch da — gehört das zu „Teilen raus“?

### N137 · Umsetzungswünsche des Entwicklungspartners W-3 bis W-20 (Staging, 06./07.11.2026) — **ERLEDIGT 08.11.2026, Prod 1.0.82** außer W-10 (Rückfrage Partner) und W-12a (Instagram, bleibt Backlog)

**Gebaut (Marcel 08.11.: „arbeite alles ab“, offene Fragen nach Claudes Vorschlag):** v3213/a W-6 Ziel-Bruttomietrendite in Stufen im Zielbild, W-7 Tooltips Risikoneigung, W-8 Set „Eigenes“, W-9 „Vorbelegung für neue Objekte“ eingeklappt, W-13 Knopf „was fehlt“ weg + Stufen-Kurztext, W-14 Schieberegler Aktionen/Portfolio, W-16 LTV-Häkchen entfernt (rechnete lockerer statt strenger), W-18 Bewirtschaftung zweispaltig, W-19 Sonderumlage Tooltips + Regler Gesamt × MEA · v3214 W-15 Sanierungsliste (`san_plan`, Cashflow im Jahr, Erhaltung/Herstellung, 15-%-Grenze, nicht in GIK) · v3215 W-17 weitere Darlehen (`darlehen_weitere`, Kern `darlehen-weitere.js` gespiegelt) · v3216 W-3 Cockpit-Kennzahlen · v3217 W-11/W-5/W-20 Vermögen & Haushalt, Profilfoto, Vorher/Nachher im Track Record · v3218 W-4 Pilot-Blase, W-12b Erinnerung vor Mieterhöhung (Einwilligung, Standard aus). Prüfer: darlehen 58/58, sanierung 36/36, sonderumlage 26/26, mietpotenzial 112/112, score-ketten, objekt-mapper, wertermittlung, rnd, prompt-lecks grün.

**Offen:** W-10 beim Partner nachfragen · Datenschutzerklärung: Abschnitt Erinnerungsmail (W-12b) · Importe (voice, immokalk, financing-pdf) kennen nur D1/D2 · Vermögenszuwachs-Schleife calc.js rechnet nur D1 (Altmangel, D2 fehlt dort auch) · W-6 Ziellinie nicht in Jahresständen/Pilot-Payload · `detailgrad-pruefen` rot (2 Altbefunde: `#dpuew-stage`, Experte 295/287) · Steuerfragen W-15: letztes Jahr der 15-%-Frist ganz, Herstellung volles Jahr AfA · PDF-Dienst auf Prod nicht neu gebaut (v3219 `__dpFertig`-Warten fehlt dort).

_Ursprüngliche Bestandsaufnahme:_

Bestandsaufnahme gegen den Code am 08.11.2026 (nur gelesen). Pakete:

- **P1 Schnell (je < 1 Std):** W-7 Tooltip Risikoneigung (`einstellungen-schlank.js:64`, `ai_risk` ohne `dp-tip`) · W-13 Knopf „was fehlt“ doppelt zur Chip-Liste, Stufen-Kurztext sichtbar machen (`objekt-reiter.js:840-871`, N103) · W-14 Seitenleisten-Umschalter Portfolio/Aktionen als Schieberegler (`layout-varianten.js:1170`, `toggle-slim`) · **W-16 Fehler:** Häkchen `#ek_inkl_nk` rechnet LTV gegen GIK (`calc.js:1741`), GIK > KP → LTV kleiner, also LOCKERER, Beschriftung sagt „strenger“ · W-19 Tooltips im Sonderumlage-Eintrag.
- **P2 Profil aufräumen:** W-9 Standort/Nebenkosten (genutzt für GrESt-Fallback, Nebenkosten-Übernahme, Makler-Vorgabe) · W-10 Feld unklar (Bild zeigt Lageklassen A·B·C) · W-8 eigenes benanntes Anlegerprofil-Set (`standardwerte-karten.js:23-34`) · W-6 Ziel-Bruttomietrendite gestaffelt nach Jahren (heute je Lageklasse ein Wert).
- **P3 Bedienung:** W-18 Bewirtschaftung kompakter (umlagefähig/nicht umlagefähig in einen Block, `index.html:3117/3123`), danach Muster für andere Masken · W-19 Regler „Gesamtbetrag × MEA / direkter Anteil“.
- **P4 Rechenmodell:** W-15 mehrere Sanierungen je Jahr (Muster `weg_su`/`DpSonderumlage.jeJahr`) · W-17 weitere Darlehen (D2 in 13 Frontend-, 7 Backend-Dateien; Umbau auf Liste, N91).
- **P5 Portfolio-Cockpit:** W-3 KPI-Spalte (CF vor/nach Steuer, Tilgung, GIK, Darlehen, EK, EK-Rendite, Darlehen ↔ Bewertung); „Rendite“ ist die Deal-Score-Kategorie (Brutto 25, Netto 30, CF 25, CoC 20), nicht die Bruttomietrendite. Daten in `dashboard.js aggStats()`; BACKLOG „Offen“ Punkt 6.
- **P6 Vermögen und Broschüre:** W-11 Vermögensaufstellung/Haushaltsrechnung mit Ständen und Verlauf (BACKLOG „Gesamtvermögensbilanz … USP“) · W-5 Profilfoto, Anhänge, Checkliste · W-20 Vorher/Nachher-Fotos im Track Record (`track-record.js:279` nimmt nur das erste Foto).
- **P7 Pilot:** W-4 Chat-Blase überall (Co-Pilot nur im Reiter Pilot-Analyse, `pilot-tower.js` global, Änderungen per Chat gibt es schon in `copilot-aenderungen.js`).
- **P8 Kundenbindung:** W-12 Instagram-Hinweis (klein) und Erinnerung vor möglicher Mieterhöhung (Termine rechnet nur das Frontend, `mietpotenzial-kern.js mhTermine`).

Bilder: `Dateien/Backlog-Bilder/staging-W<n>-*.jpg`; W-10, W-12, W-14 zeigen andere Stellen als der Text.

### N136 · Marktbericht Variante D und Sonderumlagen in Raten (08.11.2026) — **ERLEDIGT v3211/v3212b, Prod 1.0.81**

Profi-Bericht im Aufbau der Variante D ohne Angebotspreis, Titelbild ganz bzw. Karte, Bodenrichtwerte im Kartenausschnitt; Sonderumlagen aus WEG-Protokollen je Rate im Fälligkeitsjahr. **Offen:** Abnahme Sonderumlage mit echtem Protokoll mit Raten; Variante D auch für den normalen Marktbericht?

### N135 · Inventur-Befunde und IWA-Objektkarte (07.11.2026) — **ERLEDIGT v3208/v3209/v3210, Prod 1.0.80**
- **Erledigt:** Bayern-Link in den BayernAtlas ohne Wert (v3208); Harvest-Takt: `portal_defekt` erst nach 3 Fehlschlägen, Neuversuch nach 14 Tagen, Fehler an der Quelle, Läufe in `mb.harvest_laeufe` (Migration 026), 29 Quellen reaktiviert; `laender-registry.js` auf Stand 07.11.; Zins-Rückfallwerte; Schnittstellenliste mit Spalte „Wo verwendet“ (Drive); **Bodenrichtwertzonen als Kartenebene im Marktbericht** (v3209, bundesweiter WMS, ab Zoom 14, abschaltbar).
- **Offen:** Kappung Hessen ab 15.11. erneut prüfen (Verordnung angekündigt); portal_url fehlt bei Leipzig, Erfurt, Darmstadt, Frankfurt; ~~Zonen auch in die PDF-Karte des Profi-Berichts~~ erledigt v3210a (Nahkarte, Prod 1.0.80); Zonen in BY/SH leer (nicht im bundesweiten Dienst, gdi.bayern.de nur „private Nutzung“).
- **Bewusst NICHT übernommen:** IWA-Objektkarte als Makler-CRM (Status, Lead-Herkunft, Wiedervorlage) – nicht unser Kern. Portfolio-Karte erst, wenn Kunden mit vielen Objekten danach fragen.

### N134 · Abgleich mit IWA (07.11.2026): was DealPilot besser machen kann
**Stand 07.11. abends (v3207, Prod 1.0.76):** a) `[object Object]` behoben, Kasten nur noch mit Sachwert; b) MEA „8,5 %“ behoben; c) Seite heißt ohne Sachwert „Bodenwert“ (die Zeile 504.000 € war richtig: Fläche × BRW vor dem MEA-Anteil); **d) zurückgenommen** — die Tabelle der Vergleichsangebote ist im PDF korrekt, verrutscht war nur die Textauslesung (pdftotext); e) Prüfung 6 „Marktwert = Kopfzahl“ in `ki_text_pruefung.js` + Anweisung im Prompt, ki-text-zahlen-pruefen 39/39; **f) offen** (Überlaufseiten, braucht echten Bericht zum Messen). Übernahmen von IWA und HH-ETW-Rückfrage offen.
Gemessen in Marcels IWA-Testzugang, Einzelheiten `Dateien/Wettbewerb/IWA/Analyse-IWA-2026-11-07.md`.
- **Fehler bei uns (Profi-Bericht):** a) „Sachwertfaktor – Quelle: [object Object]“ — `frontend/js/marktbericht-profi.js:291` gibt `l.satz` (Objekt) aus; b) Miteigentumsanteil „8.5 %“ ohne deutsches Zahlformat — `ErtragswertService.js:224` `${round2(mea)} %`; c) Abschnittskopf „Bodenwert und Sachwert 504.000 €“ bei ETW zeigt den vollen Bodenwert statt des MEA-Anteils (42.840 €) und nennt einen Sachwert, den es nicht gibt; d) Tabelle Vergleichsangebote: Spalten verrutscht, €/m² in eigener Zeile, Baujahr „-“; e) KI-Text widerspricht der Kopfzahl (Westerfeld: Text „Marktwert 875.000 €“, Kopf 735.000 € Ertragswert) — Prüfer `ki_text_pruefung` muss den Kopfwert abgleichen; f) Überlaufseiten mit wenigen Zeilen (Westerfeld S. 3, 11, 13).
- **Von IWA übernehmen:** Vergleichsobjekte von Hand oder aus Inseraten erfassen, mit Zu-/Abschlägen je Objekt und Streudiagramm „€/m² über Wohnfläche, Ihr Objekt markiert“; Vollständigkeitsprüfung vor dem PDF; Abschnitt „Preisentwicklung“ (bei uns aus Daten statt von Hand).
- **Rückfrage statt Rückfall bei ETW in Hamburg:** Geschosslage, Einbauküche, Aufzug abfragen, dann amtliche Vergleichsfaktoren statt Angebotsindikation.
- **Werbung (belegt):** IWA rechnet Altbauten ohne Modernisierungsangaben mit Gebäudewert 0 (Minden 1928: 42.840 € gegen unsere 83.000 €; Harburg-Portfolio nach IWA-Rechenweg 3,59 Mio. € gegen 4,87 Mio. €), schreibt „realisierte Kaufpreise“ bei Angebotspreisen, rundet den Barwertfaktor auf eine Stelle, nimmt im BWK-Prozentfeld keine Nachkommastellen.

### N132 · Hamburg: Mindest-Restnutzungsdauer 30 Jahre des Zinsmodells anwenden (07.11.2026, gemessen am Harburg-Portfolio)
- Immobilienmarktbericht Hamburg 2026, Kap. 7.3.3: der MFH-Zins ist mit einer RND von mindestens 30 Jahren abgeleitet („regelhaft unterstellt“). DealPilot rechnet mit Anlage 2 (0 Modernisierungspunkte → 12 bis 21,5 J.) – Modellbruch nach § 10 ImmoWertV. Gemessen (Naeherung): 4 Haeuser mit HH-Zins 2.705 T€ → 3.740 T€ (+38 %).
- Umsetzung: Mindest-RND als Zahl in `modellansaetze` des Satzes (z. B. `rnd_min_jahre: 30`), CrossCheck/Potenzial lesen sie am Zinssatz (wie `gnd_jahre`). Marcel fragen, ob das so gilt.

### N133 · Zielbild ueber der Bandkante faellt auf die Bandmitte (07.11.2026)
- Eine Zielmiete ueber der Obergrenze der Marktueblichkeit setzt der Kern (§ 31 Abs. 2) auf die Bandmitte – eine hoehere Zielmiete ergibt dann einen NIEDRIGEREN Ertragswert als das Soll (Bleicherweg: Ziel 11,48 €/m² → 580.000 €, Soll 9,97 €/m² → 630.000 €). Fuer Neuvermietung im Zielbild ist die Bandkante der richtige Deckel. Ausserdem: Frontend-Zielbild „bei Mieterwechsel“ rechnete nicht alle Wohnungen zum Zielwert.
- Frontend: `DpPotenzial.mietpreisbremse()` meldet in Hamburg „Gemeinde noch nicht ermittelt“ (12-stellige AGS 0200000007xx) – Register fuehrt HH (Bremse bis 2029, Kappung 15 %).

### N129 · Portfolio / Paket aus mehreren Objekten (Marcel 07.11.2026) — **ERLEDIGT v3202–v3204, Prod 1.0.75** (Quick-Check als Ganzes ✓, Share Deal fragt die Beteiligung ab ✓)
- Exposé Harburg-Portfolio (Dateien/Testunterlagen/Expose): 7 MFH, je Haus Kaufpreis, Eckdaten, Mieterliste; Share Deal (Grunderwerbsteuer-Frage!). Ziel: im Quick-Check als Ganzes bewerten, beim Speichern als 7 Einzelobjekte anlegen, verbunden über eine Paket-Kennung mit Gesamtsicht.
- Bausteine: Exposé-Auslese liefert objekte[] statt eines Objekts; Import-Fenster „Paket mit N Objekten“; Objekte mit paket{id,name,gesamt_kp}; Paket-Übersicht (Summen, Rendite); Kaufnebenkosten beim Share Deal.

### N130 · Quick-Check-Optik wie Reiter Objekt/Miete (Marcel 07.11.2026) — **ERLEDIGT v3201b/c, Prod 1.0.72** (gemessen gegen #s0)
- Schrift, Schriftgrößen, Farben, Textfelder, Hintergründe, Rahmen einheitlich mit Objekt/Miete. Eigenes Dokument (quickcheck-app.html) – erbt kein CSS.

### N131 · Aufteilerwert: Reste (v3200) — **ERLEDIGT bis auf Vertriebskosten** (HH vermietet, IRW je Wohnung, stützendes Verfahren; Prod 1.0.72)
- Hamburg vermietete Wohnungen: Umrechnung vermietet/unvermietet (IMB 7.6.3: 0,6578 + 0,0513 × Rendite) maschinenlesbar in den Satz, dann im Auswerter.
- Immobilienrichtwert (NRW) je Wohnung als zweite amtliche Quelle.
- Führendes/stützendes Verfahren auch in Ankauf/Bestand/Zielbild und im Marktbericht-PDF ausdrücklich benennen.
- Optional Vertriebskosten/Verkaufsdauer im Aufteilerwert (Marcel: erst mal nur Aufteilungskosten).

### N128 · Quick-Check „Speichern & übernehmen“ legt ein LEERES Objekt an — **BEHOBEN v3199 (07.11.2026, Staging `32dca81`)**
- **Ursache:** im QC-iframe ist `QcApp` ein const; der Empfänger des Import-Ergebnisses prüfte `window.QcApp` (immer undefined) → `setPdfPending` lief nie, die Zusatzdaten (Einheiten, Risiken, Stellplätze …) fehlten in der Übernahme-Liste (gemessen: pending=6 rein, items=0 raus). Dazu v3198a (Reset abwarten). Gemessen nach dem Fix: 8 Einheiten mit Vertragsart, nkm 3.660, wfl 518, ze 210 auf dem Server (gespeichert wird wie überall beim Reiterwechsel/Speichern, V47).
- **Messfehler am 05.11. (zurückgenommen):** das Testskript klickte das ältere Übernahmefenster IM iframe, nicht `#qcpm-ok` im Hauptdokument.
- **Befund (Staging, Satz `Dateien/Testunterlagen/Lindenallee 14`, 13 PDFs):** Import im Quick-Check ist seit v3198 vollständig (52 Zeilen, 8 Einheiten, Mietverträge in Whg. 1/3/6 eingearbeitet, Risiken, These, Auswertung, Summe 3.870 € stimmt). Nach „Speichern & übernehmen“ steht aber ein leeres Objekt (Version 1) auf dem Server, das Formular ist leer. Das zuvor offene Objekt bleibt unberührt.
- **Drei Anläufe, Ursache noch nicht gefunden:** (1) v1268-Abbruch durch die Quellen-Auswahl von `newObj` → `ohneAuswahl:true`; (2) `newObj` wartet den Sicherungs-Save ab und leert danach → `newObj` gibt das Promise zurück, `_handleSave` wartet (v3198a). Danach kein v1268 mehr, trotzdem leer. **Nächster Schritt: messen, nicht patchen** – `saveObj`, `newObj`, `_newObjLeeren`, `qcSaveAsObject` mit Zeitstempel und Stapel protokollieren, ein Quick-Check OHNE Import (nur Adresse + Kaufpreis) als kleinster Fall, dann mit Import.
- **Prüfen:** Ist das auf Prod auch so (dann seit wann)? Der Fall ohne Import zeigt es.
- Erledigt in v3198/v3198a (Staging, NICHT auf Prod): Nummernkollision speichert (Backend + Client übernimmt Server-Nummer), abgebrochener Eigen-Save wird nachgeholt, Mietverträge in importierte Einheiten, Quick-Check-Unterlagenzeilen, Miete der Liste vor Vertragsmiete, Überführung wartet den Reset ab (UNGETESTET), Export `buchwert` + `gewerbeanteil_quelle`, Gewerbeanteil null statt 0.
- Testobjekte auf Staging (leer bzw. Test, auf „verloren“ setzen oder löschen – Marcel): `0923a10f`, `9e6ff9e0`, `010ce3ba`, `9cb8c1e1` (Kaufpreis 654321), `64084eab` (888000), `3aa7249a`.

### N127 · Makler-Hub-Anbindung — Stufe 1 auf Staging (v3190, 05.11.2026)
- Gebaut: OAuth-Anmeldung mit PKCE, Token/Konto/Trennen, Webhook, Verbinden-Ebene; Partner enthält den Makler-Hub (Marcel: gleicher Preis, gleiche Plätze, Partner-Kontingent). Vertrag und Stand: Dateien/Makler-Hub/Anmeldung-Schnittstelle.md.
- Offen: Geheimnis in den Hub übertragen und echten Durchlauf mit dem Hub testen; Registrierung ?produkt=makler-hub; 402 mit nachkauf_url; Partnertypen (Makler, Steuerberater, Finanzierer, Sonstige) als Module; Prod-Einrichtung (.env).

### N123 · Marktbericht Profi — GEBAUT v3176 (Prod 1.0.52, 04.11.2026) — **abgenommen von Marcel 05.11.2026**
- Fertig: marktbericht-profi.js, PDF-Dienst-Art marktbericht_profi, Wahl im PDF-Dialog, 5 Beispiel-PDFs unter Dateien/Berichte/Marktbericht-Profi. Offen: Abnahme durch Marcel; Knopf auch im Marktbericht-Fenster; Seitenumbruch bei sehr langen Hinweisen; Energiekennwert (kWh) als Objektfeld fehlt — die Skala zeigt nur die Klasse.
- (Demo davor:)
- Demo: design/Vorschläge/marktbericht-profi-demo.html (Artifact TfoLtXDkLcf3sbQxmceGaY), echte Zahlen Bericht 541. Wartet auf Marcels Abnahme der Gestaltung (sachliche Schriften, keine Serifen — Marcel 04.11.).
- Danach: als Stufe-3-PDF-Variante „Profi“ bauen (Abschnitte Ergebnis, Angaben/Annahmen, Bodenwert+Sachwert, Vergleichswert, Ertragswert, Quellen), Daten aus cross_check, jede Zeile mit Fundstelle.
- Mitnehmen aus IWA: Vollständigkeitsprüfung vor dem PDF, „Link teilen“, Kontaktkarte/nächste Schritte als abschaltbarer Makler-Teil.

### N126 · Reste vom 05.11.2026 (BMF-Rechner, Steuer, Deal-Aktion)
- Messe-Videos mit dem BMF-Rechner neu aufnehmen: Drehbuch angepasst (Jacoby in Schritt 3, keine Aggressiv-Karte), Szene 5 zielt noch auf die alten Karten `r6BmfKarte` – ungetestet.
- Klassische Kaufpreisaufteilung (jsPDF, Einstellung „Klassisch“) kennt Jacoby nicht.
- Gutachten-Anfrage Kaufpreisaufteilung: PDF-Anhang beim echten Versand noch nicht gesehen (nur geöffnet, nicht gesendet).
- Selbstauskunft ist Demo – Marcel legt ggf. eine Bank-Vorlage in den Ordner.
- Steuerzeitraum 2026 (68.000 €) gegen Feld zvE (90.000 €) in Marcels Profil: App rechnet nach Regel (v3188), Werte prüft Marcel.

### N125 · Kaufpreisaufteilung: mehrere Flurstücke, Nebengebäude, Leerstand — **wird nicht gebaut (Marcel 05.11.2026: normale Aufteilung reicht)**
Sonderfall vom 04.11.2026 (leerstehendes ZFH mit Scheune, drei Flurstücke). Das BMF-Modul kennt ein Gebäude und eine Bodenfläche. Fehlt: Flurstücke mit eigenem Bodenansatz (Bauland/Hinterland/Grün), ein zweites Gebäude mit eigener NHK/GND/RND, ein Schalter „leerstehend“ (dann kein Ertragswert-Weg). Mittlere Priorität — selten, aber dann steuerlich viel Geld (AfA-Basis). Hinterland gibt es im Marktbericht schon (Bodenwert 950 × 90 + 828 × 5).

### N124 · Gewerbeobjekt mit Wohnanteil ohne Miete rechnet keinen Ertragswert
- Ibbenbüren (GESCH, 402 m² Wohnen ohne Ist-Miete): Bericht 547 empfiehlt „Objektart MFH wählen“. Besser: Wohnteil mit Marktmiete ansetzen und kennzeichnen oder die Aufteilung im Objekt abfragen. Entscheidung Marcel.

### N116 · Ein Eingang für Belege, Unterlagen, Rechnungen — Stufe 1 ✅ auf Staging (v3120–v3120c, 03.11.2026), Rest offen

Marcel 03.11.2026: „EIN Bereich ‚Belege, Unterlagen, Rechnungen‘, egal was man reinpackt … Mietverträge den Einheiten/Mietern zuordnen, Rechnungen zu Werbungskosten, Wirtschaftspläne auslesen, WEG-Protokolle auslesen, und im Reiter Unterlagen & WEG den Verlauf tracken.“

**Gemessen, was es gab (nicht neu gebaut):** `object-actions.js` openCombinedImport („PDFs einlesen“): mehrere Dateien/Fotos, Typ je Datei, Auslesen über DokumentImport (Mietvertrag, Hausgeld = Wirtschaftsplan/Abrechnung, WEG-Protokoll, Mietaufstellung …), ein Prüf-Fenster, Steuer je Jahr (v3017, nie vorgehakt), Sonderumlage (N100), WEG-Auswertung (unterlagen.js); `beleg-import.js` Rechnungen → Werbungskosten je Jahr (Modus wk).

**Gebaut (Stufe 1, nur Staging):** `js/unterlagen-eingang.js` (DpEingang). Ein Eingang = derselbe Import, Titel „Belege, Unterlagen & Rechnungen einlesen“, aus Pilot-Analyse › Unterlagen & WEG, der Belege-Karte im Unterreiter Steuer und dem Knopf im Reiter Steuer. **Rechnungen** werden erkannt (eindeutige Merkmale, nie Wirtschaftsplan/Protokoll/Mietvertrag) und ohne KI-Abruf im Import geparkt; Knopf „Als Werbungskosten auslesen“ übergibt sie an den Beleg-Leser (`oeffnenMit`). **Mietvertrag → Einheit** (Haus mit Einheiten): Zeile mit Auswahl der Einheit (Nr. · Lage · m² · Mieter); Vorschlag über Nummer/Lage (sicher, vorgehakt) oder Fläche (unsicher); unsicher = nicht vorgehakt, ohne gewählte Einheit wird nichts übernommen. Übernahme: Miete, Vertragsart, Beginn, Kaution, NK, Stellplatz, Befristung, nächste Staffel; ein neuer Vertrag leert die alten Vertragsdaten; Objektmiete = Summe der Einheiten (`DpMfhEinheiten._summe`). Bisher schrieb EIN Vertrag seine Miete in die Objektmiete des ganzen Hauses. **Herkunftsmarke** je Steuerposten (`#_dok_eingang`, gespeichert): Übernahme aus Unterlage (dpSteuerSetzen mit Quelle) oder Beleg (dpWkUebernehmen) setzt sie, eine Änderung von Hand löscht sie; Belege-Karte zeigt „durch Unterlagen belegt (n)“. **Verlauf** im Reiter Unterlagen & WEG: Datum, Unterlagen mit Typ, was übernommen wurde, Einheiten-Zuordnungen mit Vorwert. Nebenbei: Mietverträge mit „DealPilot“ im Text (die Test-Verträge 11–13) liefen als Marktbericht – der Schutz für eigene Berichte greift jetzt nur, wenn kein Leitbegriff im Titel steht.

**Gemessen auf Staging** (Parkstr. 9, 5 Einheiten, Lindenallee-Unterlagen, nichts gespeichert, Server-Stand danach unverändert): WE 1 „EG links“ → Whg. 1 sicher, WE 3 „1. OG links, Whg. 3“ → Whg. 3 sicher, WE 6 → unsicher, ohne Wahl nicht übernommen; Objektmiete 3.195 → 2.772 € (= Summe); Wirtschaftsplan 2026 → Steuer 2026 (Hausverwaltung 3.313 €) mit Herkunft, Änderung von Hand löscht sie; Verlauf im Reiter. Rechnungserkennung an Beispieltexten (Rechnung, Quittung ja; Wirtschaftsplan, Protokoll nein).

**Offen:** (1) Rechnungs-Pfad mit echter Rechnung im Browser testen (kein Test-PDF vorhanden). (2) Der Mieter-Name wird nie ausgelesen (Schema: „KEINE Namen der Mieter“) – bei neuem Vertrag wird der alte Name geleert und muss von Hand eingetragen werden; Marcel entscheiden, ob der Name gelesen werden darf. (3) Hinweis „keine Einheit gewählt“ landet nach dem Schließen nur in der Hinweisliste – besser vor dem Übernehmen sperren. (4) Protokolle → Beschlüsse/Sonderumlagen/Hausgeld über die Jahre als eigene Zeitleiste (heute: Auswertung + Verlauf). (5) In der Zeile „Auswertung der Unterlagen“ steht „Unterlagen undefined“ als Quelle (vorhanden, nicht von v3120). (6) **Datenraum überwachen** (Konzept): Ordner-Links liegen in user_settings (Datenraum, v1375); ein Server-Takt müsste die verknüpften Ordner lesen können – bei Google-Drive-/Dropbox-Links braucht das eine Anmeldung je Kunde (OAuth), bei reinen Links nur Lesen öffentlicher Ordner. Vorschlag: Stufe 2 = Knopf „Datenraum jetzt prüfen“ (neue Dateien seit letztem Verlauf-Eintrag in den Eingang laden), Stufe 3 = Takt mit Mitteilung. Prod erst nach Abnahme.

### N98 · Pilot-Analyse neu — Fassung 4 auf Staging, Marcels Durchsicht umgesetzt (v3099e–h, 03.11.2026), Abnahme bei Marcel

**Durchsicht Marcel 03.11. umgesetzt (v3099e–v3099h, nur Staging):** (1) „Pilot-Analyse starten“ oben ist in der v4-Hülle ausgeblendet, stattdessen „↻ Analyse neu abrufen“ unter der Stand-Zeile; PDF-Bausteine nur über „PDF zusammenstellen“. (2) Einfach/Detail griff nicht überall – gemessen: Anschluss & Exit in beiden gleich (5.887 Zeichen); der gedrückte Knopf hatte keinen Hintergrund, weil `.sec button:not(…)×8` (style.css 30577, Spezifität 0,9,1) gewann → alle Knöpfe tragen `btn-clean` (von der Regel ausgenommen), Unterreiter jetzt unterstrichen wie in der Demo; Modus-Zeile „Kurzfassung“/„Ausführlich“, Detail mit Goldkante; fremde Reiter (Offerte, Bank, Lage, Anschluss & Exit, Unterlagen) werden für Einfach gekürzt; Schalter von Zielbild und Unterlagen folgen dem Kopf. (3) Bestand: kein Urteil („Halten“) in der Übersicht, „Einordnung“ statt „Begründung des Urteils“; Ankauf unverändert. (4) Ankauf · Bestand · Soll · Zielbild im Detail: zuerst die Tabelle Ankauf · Bestand · Mieterhöhung · Zielbild, dann Zielerreichung/Jahresstände, dann Ankauf gegen Bestand und Pilot damals/heute (vorher Jahresstände oben, in beiden Modi). (5) Einfach kürzer (Parkstr. 9: Übersicht 2.520 → 1.457 Zeichen, Lage 3.319 → 766, Risiken 3.405 → 1.281, Anschluss & Exit 5.887 → 2.456). (6) Kleine Grafiken in Einfach: Übersicht „Vermögen aus dem Objekt“ (Eigenkapital nach Plan + Cashflow n. St. aufsummiert), Zielbild „Miete und Cashflow je Monat“ (Ankauf · Bestand · Soll · Zielbild), Lage (Mikro/Makro-Balken, Preistrend), Steuer (Steuerverlauf), Wert & Verlauf (Wert gegen Plan). (7) Belege: gefunden – Belege einlesen gibt es seit v1406 (`beleg-import.js` Modus `wk`), nur im Reiter Steuer; Fassung 4 zeigte je Jahr „erklärt / Belege fehlen“. Gebaut: im Unterreiter Steuer Karte „Belege“ mit Stand je Jahr und Knopf „Belege & Abrechnungen einlesen (KI)“; Unterlagen & WEG steht immer da mit Einstieg „Unterlagen einlesen“ (DokumentImport) und Belege. **Grenze:** `dpWkUebernehmen` speichert keine Herkunft – Belege und Eingaben von Hand sind dieselben Jahreswerte; der Stand heißt deshalb „eigene Angaben (n)“ bzw. „Belege fehlen“, nicht „durch Belege erklärt“. Wenn Marcel echtes „erklärt“ will: Herkunftsmarke je Posten in `_taxYearlyOverrides` (neues Paket). **Offen:** Abnahme; Plan als Base Case; Beobachtung: Mini-Grafik Lindenhof zeigt Cashflow n. St. aufsummiert steigend (cfRows.cfns_y enthält die Erstattungen, 2027 +13.005 €), die Kachel nennt State.kpis.cf_ns −870 €/Monat – zwei verschiedene Jahresmaße des Kerns, zu klären. Prod erst nach Abnahme.

**Stand v3099–v3099d:**

**Gebaut (Marcel 03.11.: „das machst du jetzt einfach mal fertig“), NUR Staging:** `js/pilot-analyse-v4.js`, ui.js setzt die bisherigen Bausteine in die neue Hülle (ohne die Datei oder bei einem Fehler bleibt der alte Reiter). Kopfzeile: Phase (Ankauf/Bestand automatisch), „PDF zusammenstellen“ (öffnet die Bausteine), **Einfach | Detail** (ein Schalter für den ganzen Reiter, steuert auch Einfach/Genau in Ankauf · Bestand · Zielbild). Unterreiter waagrecht wie Fassung 4. Ankauf: Übersicht · Ankauf · Soll · Zielbild · Wert & Verlauf · Lage & Markt · Risiken & Szenarien · Kaufpreis & Offerte · Finanzierung & Bank · Steuer · Unterlagen & WEG. Bestand: Übersicht · Ankauf · Bestand · Soll · Zielbild · Wert & Verlauf · Lage & Markt · Steuer · Risiken & Szenarien · Unterlagen & WEG · Anschluss & Exit. **Übersicht:** Einfach = Briefing (Urteil, Investor Deal Score, 3 + 2 Sätze), Kennzahlen (Kaufpreis, Cashflow, DSCR, Marktpreis Ø mit „ohne Abschlag“, Ertragswert ohne Spanne, Score), im Bestand „Was du jetzt tun kannst“, „Worauf es ankommt“ (je 3 dafür/dagegen). Detail = **Gesamtstatement** in bis zu 15 Abschnitten aus allen KI-Feldern, dazu Score-Vergleich und Investor-Fit. **Risiken & Szenarien:** Stärken, Risiken, Risikoanalyse (Einfach erster Satz), Worst · **Plan** · Best (Plan = heutige Rechnung aus State.kpis, als „Vorschlag“ markiert), im Detail Erklärtext, optischer Eindruck, Anschlussfinanzierung (Ankauf). **Steuer:** Steuerverlauf wie im Reiter Steuer, im Detail Tabelle nach den tax.js-Gruppen mit Steuerwirkung und Wendepunkt. **Wert & Verlauf:** neue Grafik „Wert gegen Plan“ (Plan-Wert wert_y, Restschuld, Marktpreis Ø mit/ohne Abschlag, Kaufpreis) und der Index-Verlauf als SVG in der Bauart des Steuerverlaufs (kein Chart.js mehr). Lage & Markt: Abgleich, Gegenüberstellung, Quellen nur im Detail. **Offen bei Marcel:** abnehmen; Plan als Base Case behalten?; Lage & Markt als eigener Unterreiter (war es schon); Stil der Unterreiter-Knöpfe (die alten Regeln mit !important gewinnen teils, die Knöpfe sind umrandet statt unterstrichen); die Zuordnung der PDF-Bausteine zu den neuen Unterreitern ist unverändert. Prod erst nach Abnahme.

**Fassung 4 als Demo:**

**Fassung 4 gebaut** (`8f24553f`, Artifact https://claude.ai/artifact/JwQwWMA1vqub5wmuPqi4q2 v7, `design/Vorschläge/pilot-analyse-neu.html`): alle acht Punkte unten umgesetzt — Marktpreis Ø auf allen Karten (ohne Abschlag darunter, Spanne nur im Detail; Soll = Bestand, Zielbild mit besserer Ausstattung), Ertragswert überall ohne Spanne, Gesamtbewertung als Text (Detail = Briefing-Abschnitte), neue Unterreiter **Risiken & Szenarien** (Stärken, Risiken, Risikoanalyse, Worst · **Plan** · Best — Plan als Vorschlag für den fehlenden Base Case) und **Lage & Markt** (Werte zu einem Zeitpunkt, keine Zeitreihen), PDF-Auswahl nach Unterreitern (Unterlagen & WEG gesperrt), Wert- und Steuerverlauf neu (eine €-Achse, Fadenkreuz, Legende, Farben geprüft), Steuer nach den tax.js-Gruppen mit Steuerwirkung, Steuer auch im Ankauf. **Offen bei Marcel:** Fassung 4 abnehmen; Plan als Base Case in die Analyse aufnehmen?; Lage & Markt als eigener Unterreiter (Vorschlag) oder in Wert & Verlauf.

**Auftrag Fassung 4 (erledigt):**

**Marcel zu Fassung 3:** „gut umgesetzt“. Für Fassung 4 (Demo, noch NICHT in die App bauen):
1. **Marktpreisindikation auf allen Karten** (Ankauf, Bestand, Soll, Zielbild): erst der Durchschnitt, dazu „mit/ohne Abschlag“; im Detail die Spanne.
2. **Ertragswert ohne Spanne.** DealPilot rechnet einen festen Ertragswert — die Spanne in Fassung 3 (189–208 T€ usw.) war von mir erfunden (aus einer LZS-Spanne abgeleitet). Zurückgenommen, raus.
3. **Gesamtbewertung als Text:** Übersicht wenige Sätze; Detail ausführlich wie das heutige **Briefing** (Gesamtbewertung, Bestand/Strategie, Investmentbewertung, Investor-Fit, Insight).
4. **Stärken & Risiken, Risiko & Szenarien (Worst/Best Case — einen Base Case gibt es heute nicht)** einbauen; prüfen, was davon in den Ankauf gehört.
5. **PDF-Auswahl** wie heute (Bausteine `ai-pdf-sec-*`, index.html:3184-3210) — was soll aus dem neuen Reiter ins PDF; WEG-Unterlagen nicht, Risiken für die Bank ja („dass wir uns damit beschäftigt haben“).
6. **Lage & Markt** fehlt: Makro, Mikro, Entwicklung (heute Unterreiter „Lage & Markt“, ki-lage.js, Lage-Gegenüberstellung) — eigener Unterreiter oder in Wert & Verlauf. Zeitreihen (Bevölkerung, Kaufkraft, Mietentwicklung) gibt es heute NICHT, nur Texte und Stufen.
7. **Grafiken professionell**, auch **Steuerverlauf** (heute handgezeichnetes SVG `steuer-verlauf.js`: Balken Ergebnis V+V, Linie Cashflow nach Steuer, Marken Zinsbindung/§ 23).
8. **Steuer-Tabelle erklären:** „Ergebnis Anlage V −1.840 €“ allein sagt nichts — Einnahmen und Werbungskosten nach Gruppen zeigen (tax.js `_computeYearTotal` 1801-1884: Finanzierung, Betriebskosten, Verwaltung, Sonstiges, AfA, Erhaltung/anschaffungsnah), Steuerwirkung dazu.
**Bestandsaufnahme der heutigen Pilot-Analyse** (Agent, 02.11.2026): Inhalt in `ui.js _renderAIServerAnalysis` 1912-2533; Unterreiter Ankauf: Briefing · Stärken & Risiken · Risiko & Szenarien · [Unterlagen & WEG] · Lage & Markt · [Wert & Marktpreis] · Verhandlung & Offerte · Bank · Steuer · Ankauf/Bestand/Zielbild; Bestand: Briefing · ABZ · [Wert & Marktpreis] · Lage & Markt · Steuer · Anschlussfinanzierung · Exit · Risiko & Szenarien · [Unterlagen & WEG]. KI-Felder: openaiService.js 1793-1891. Marktbericht-Verlauf: `ui.js _dpLoadVerlauf` 3518ff (Chart.js); Löschen von Berichten heute nur im Tab Deal-Aktion (`deal-action-boarding.js` 1081, DELETE /marktbericht/reports/:id). Stress-Test gerechnet: `bank-charts.js` 993-1123.

### N109 · Bodenrichtwerte Bayern: Antwort der Geschäftsstelle des Oberen Gutachterausschusses (03.11.2026) — **neu zu entscheiden (Korrektur 04.11.): Prod holt den Wert automatisch, Schalter BORIS_BY_WERT=aus auf Staging**

**Marcel 03.11.2026:** „in Bayern, dann lassen wir das genau so, wie es ist.“ Der Kunde trägt den Wert selbst ein, wir rufen ihn nicht automatisch ab. Rest nur noch: Quellenvermerk bei Gelegenheit auf den Wortlaut der Metadaten bringen.

**KORREKTUR 04.11.2026 (Claude):** Die Beschreibung unten ("der WERT wird nicht übernommen") war FALSCH, und Marcels Entscheidung vom 03.11. beruhte auf ihr. Gemessen am Demo-Objekt Würzburg (Sanderstraße 10, Staging): Die App holte den Wert automatisch über gdi.bayern.de (2.000 €/m², Zone 16197, Stichtag 01.01.2026). Seit v3165 gibt es den Schalter  (nur Staging gesetzt, Prod unverändert). Damit kommen nur Zone, Stichtag und Nutzung als Weg, der Kunde trägt den Wert aus dem Portal ein, und der Bericht führt ihn als Kundeneingabe mit Quellenvermerk CC BY-ND 4.0. **Offen: Marcel entscheidet, ob der Schalter auf Prod gesetzt wird.**

Antwort vom 03.11.: keine Genehmigung über die Metadaten hinaus; weitergehende Nutzung nur mit den ÖRTLICHEN Ausschüssen, kein Anspruch auf eine Lizenz. Die Metadaten nennen CC BY-ND 4.0 mit Quellenvermerk „© Daten der Gutachterausschüsse für Grundstückswerte [Jahr], CC BY-ND 4.0, https://www.bodenrichtwerte.bayern.de“. Die Nutzungseinschränkungen gehen aber weiter: Abruf nur mit den Funktionen des Portals (andere Mittel untersagt), Speicherung, Weitergabe und Veröffentlichung nur mit schriftlicher Einwilligung des örtlichen Ausschusses, „unmittelbare und mittelbare Vermarktung“ untersagt. Ausgenommen ist nur die Darstellung EINZELNER Richtwerte für ein konkretes Objekt in Gutachten oder Exposés. Heute (`connectors/boris/registry.js` `by`): Zone, Gemarkung und Stichtag kommen über den GDI-Dienst, der WERT wird nicht übernommen, der Kunde trägt ihn selbst ein. **Einschätzung Claude (keine Rechtsberatung):** Ein automatischer Abruf des Werts über den WMS ist „anderes Mittel“ plus mittelbare Vermarktung, also ohne Vereinbarung nicht gedeckt. Gedeckt ist der heutige Weg: Der Nutzer schlägt den Wert im Portal nach, trägt ihn ein, und er steht im Bericht für dieses eine Objekt mit Quellenvermerk. **Offen:** (a) heutigen Weg so lassen, Quellenvermerk auf den Wortlaut der Metadaten bringen; (b) einzelne große örtliche Ausschüsse (München, Nürnberg, Augsburg) um eine Vereinbarung bitten; (c) prüfen, ob auch der automatische Abruf von Zone und Gemarkung unter „andere Mittel“ fällt.

### N110 · Bordbuch — Abnahme auf Staging, dann Prod (Marcel 03.11.2026)

Gebaut v3110–v3111 (siehe Fertig), nur Staging. **Offen:** Marcel testet die Tab-Aufnahme (Chrome fragt „Diesen Tab teilen?“; das ließ sich nicht automatisch bestätigen); danach Prod-Rollout (Migrationen 094 ist schon auf Prod, 095 kommt mit) und Freischaltung „Backlog-User“ im Admin für Marcel und den Entwicklungspartner. `tools/wuensche-holen.mjs` liest Prod nur mit Marcels Rechtefreigabe (in dieser Sitzung verweigert). Testeinträge auf Staging: W-1, W-2 (abgelehnt).

### N111 · `State.kpis.steuer` und `cf_ns` rechnen verschiedene Zeiträume (03.11.2026) — Entscheidung Marcel

Gefunden beim Lindenhof-Abgleich (Pilot-Analyse v3099j): `calc.js` 3702–3711 setzt `kpis.steuer` auf die Steuer des ERSTEN Kalenderjahrs (Lindenhof −47.378 €), `kpis.cf_ns` bleibt auf dem vollen, eingeschwungenen Jahr (−10.445 €, Erstattung 27.053 €). Damit gilt `cf_op − steuer = cf_ns` nicht. Die Pilot-Analyse beschriftet beides jetzt eindeutig; der Kern ist nicht angefasst. Zu entscheiden: beide auf dasselbe Jahr bringen (welches?) oder getrennt benennen.

### N112 · Register: Reste aus der Ernte UK/WGFZ/IRW (03.11.2026)

(1) ~~Rund 2.400 alte UK-/IRW-Sperren ohne Feld `zugang` (BW 920, WGFZ 880, NW, NI, SN, HE) — eigener Durchgang mit Kontrolle, nicht automatisch aus Freitext.~~ **Erledigt 05.12.2026:** 273 (HE RP SH MV TH ST BB NW, `443ac4bb4`) + 1.905 (BW 1.837, NI 42, SN 10, SL 10, HH 4, BE 1, HB 1, `06b6f61d6`), je Textgruppe gelesen, Gegenprobe „nur `zugang` neu“. Keine VGF/UK/WGFZ/IRW-Sperre mehr ohne `zugang`. 52 Zweifelsfälle als „nicht abgeleitet“ (Ravensburg-West WGFZ, Künzelsau, Biberach-Mitte, Öhringen, Tübingen, Gerlingen, Meißen) stehen in `Dateien/Register/Ernte-2026-12-05-zugang.md` und gehören angefragt. Rest: Kassel `bodenpreisindex` (laender3.json #8) ohne Sperrtext. (2) Südhessen: Flächentabelle nur für Gewerbe ≥ 10.000 m² ohne Anwendungsbeispiel — aufnehmen? (Reihenfolge der Sätze je AGS beachten.) (3) Kern-Formen fehlen für Warendorf (Kreuztabelle), Minden (Mehrfläche gestuft), Viersen (Gartenland zweistufig), Bochum (Stufen ohne Bezugsgröße) — Tabellen liegen unter `formel_vorgemerkt`. (4) NI-WGFZ hängt an der BRW-Zone, nicht an der Gemeinde — Bauaufgabe. (5) BW Fachinformationen 2026 nur einzeln prüfbar.

### N122 · Wettbewerbsabgleich IWA Suite und Übernahmen (Marcel 04.11.2026) — Programm, in Arbeit

Analyse: Dateien/Wettbewerb/IWA/Analyse-IWA-2026-11-04.md. Marcel: „übernehmen wir die Sachen, die sinnvoll sind … nach und nach … immer sagen, wenn wir besser sind, und festhalten“.

**A · IVD-Spannen für den Liegenschaftszins** (Stand 01.01.2025, bundesweit je Objektart): wo DealPilot keinen eigenen Wert hat, Mittelwert der Spanne ansetzen, Spanne aufklappbar, Hinweis „nicht empirisch abgeleitet, Orientierungswert“. Offen: Lizenz verlangt Quellennachweis (IVD) bei Nachdruck/Veröffentlichung – mit Marcels Wunsch „nicht ausweisen“ abgleichen; Stelle in der Kaskade (unter Stufe C, neben § 256 BewG?).
**B · Übernahmen aus IWA:** Vollständigkeitsprüfung vor dem PDF (Pflicht/Empfohlen mit Zähler), „Link teilen“ für den Bericht, Exposé-Titelseite, Modernisierung per Zeitspanne als Eingabehilfe (→ Anlage-2-Punkte).
**C · Prüfprogramm beide Seiten, gleiche Eingaben:** EFH Sachwert (NHK 2010 vs. Basis 1913/Ross), Vergleichswert ETW und EFH, MFH, Gewerbe/gemischt; je eine Großstadt (z. B. Köln, München, Berlin, Hamburg) und Land; Testobjekt **Habighorst 17, 32278 Kirchlengern** (EFH 140 m², Bj 2009, KfW 40, sehr guter Zustand, Garage, Wärmepumpe, PV, **Erbbaurecht**). Ergebnis je Fall: gleich / wir genauer (mit Grund) / wir schlechter (→ Backlog).
**Stand 04.11.:** Ertragswert ETW/ZFH/MFH bei gleichen Eingaben gleich (Hüllhorst 218.382/218.000, Bismarck 904.365/900.000); Unterschiede RND bei 0–1 Punkten (IWA linear) und Alter ≥ GND (IWA RND 0).

### N121 · Marktstatistik je Kreis für das Portfolio-Modul (Anforderung 04.11.2026) — **gebaut v3172–v3172b, Prod**

**Gebaut:** mb.baustatistik (Migration 025), Import monatlich (Takt 20 min nach Start, dann alle 12 h prüfen, alle 30 Tage holen), GET /api/v1/market-stats/baukosten[?ags=] und /index, Doku docs/api-einrichtung.md Abschnitt 7. Gemessen Staging: 400 Kreise (Genehmigungen bis 2024 je Kreis, Fertigstellungen bis 2024, Bauland bis 2025), 16 Länder mit Baukosten bis 2025 (NRW 2.461 €/m²), Index 141,7 (08/2026, +5,5 %). **v3173:** Kopf markt.baukosten im Portfolio-Export gebaut (Kreis je Objekt aus _marktdaten / _potenzial.ags, objekte[].kreis_ags). **Korrektur 04.11.:** Der „Nebenbefund“ (BPI-Abruf liest nur 2020) war FALSCH – der JahreswerteService speichert nur Werte, die NICHT schon in lib/baupreisindex.js stehen (Lauf 28.10.: 4 neu, Rest „gleich“). Die Schnittstelle nimmt die Code-Tabelle und einen neueren aktiven DB-Wert – richtig so.

Alter Titel: Befund, Marcel entscheidet

**Gemessen 04.11.2026 (Staging, Regionaldatenbank und GENESIS-Online):** Veranschlagte Baukosten gibt es amtlich NUR je Land und Bund (GENESIS 31111-0100, Merkmal VKB001, Tsd. EUR, mit Wohnfläche FLC014 und Wohnungen WOHN01 je Gebäudeart; NRW 2024 Wohngebäude-Neubau 6.993.093 TEUR / 2.983 Tsd. m² = rund 2.344 €/m²). Die Regionaldatenbank führt je Kreis nur Gebäude, Wohnungen und Wohnfläche (31111-01-02-4 Genehmigungen, 31121-01-02-4 Fertigstellungen, bis 2024), aber KEINE Kosten (Kostentabellen auf Kreisebene: Code 104). Bauland je Kreis gibt es: 61511-01-03-4 (Fälle, Fläche, Kaufsumme, €/m² insgesamt und baureif, schon 2025; Minden-Lübbecke baureif 122,24 €/m²). Baupreisindex 61261 ist schon da (destatis_reihen.js). **Vorschlag:** eigene Tabelle wie mb.makro_werte, monatlicher Abgleich; Endpunkt liefert je Kreis baukosten=null mit Landeswert als land_baukosten (ausgewiesen), Fallzahlen und Bauland je Kreis, Kopf mit Baupreisindex. Kein Kreis-€/m² erfinden.

### N113 · DealPilot-Agent: passende Angebote anfragen, Unterlagen abwarten, automatisch durchrechnen (Marcel 03.11.2026) — Demo überarbeitet 04.11., Schnittstelle v3168, Marcel entscheidet Stufe 1

**Rückmeldung ImmoMetrica-Support (04.11.2026):** kein Preisverlauf und kein Kennzeichen neu/geändert in `results/`; `last_modified` ändert sich bei jeder Änderung. Filter `offer_id_gt`, `last_modified_after`, `offline_date_after`, `reactivated_after` (je Abruf nur ein Zeitstempel-Filter, ein paar Minuten überlappen, über ID entdoppeln). Keine Webhooks. Kontingent: jedes eindeutige Objekt je Monat und Land einmal, Wiederholungen/Blättern/Suchliste frei; erschöpft = HTTP 200, neue Objekte fehlen, Header `X-Limit`/`X-Limit-Used`/`X-Limit-Hidden`, anhebbar bis 2.000 je Land. Bis 5.000 Anfragen/h (429), große Suchen 503 nach 25 s. **Keine Kontaktdaten**, nur `platforms[].url`. Unbeantwortet: Nutzung im Auftrag von Kunden, Speichern von Preisverläufen. Doku `searchapi/v1/docs` nur angemeldet.
**Gebaut v3168:** Kontingent aus den Headern, klare Meldungen 429/503, Filter mit 5 min Überlappung und ID-Entdoppelung, Route `/immometrica/searches/:id/aenderungen`, `/immometrica/kontingent`. **Folge für das Konzept:** Anfrage läuft über das Inserat (Text kopieren + Inserat öffnen), Automatik „ab −x % selbst anfragen“ entfällt; Stufe 1 jetzt 3–5 Tage, Stufe 2 1–2 Tage.

**Demo** (`ff896e17`, `design/Vorschläge/deal-agent-immometrica.html`, Artifact https://claude.ai/artifact/25BjP98icw63CNpphmme2T): Beobachtung mit Takt (täglich/stündlich/30 min) und Kontingent-Rechnung, neu/Preis gesenkt/wieder eingestellt, Profilfilter, Preisverlauf; Anfrage als Entwurf aus dem eigenen Postfach, Automatik ab −x % nur nach zweiter Bestätigung; Tracking in vier Schritten; Aufstellung; „Was steckt dahinter“ mit Ablauf, Leitplanken, Stufenplan (4–6 / 5–8 + Google-Prüfung / 8–12 Tage). **Recherche:** ImmoMetrica bewirbt Preisverlauf, Suche nach Preissenkungen und Benachrichtigung bei Preisänderungen (E-Mail, Telegram); API-Zugang nur im Tarif Investor Pro mit 600 Objekten/Monat; keine öffentliche API-Doku, keine Webhooks; unsere Treffer enthalten keine Kontaktadresse des Anbieters. **Fragen an den Support** (stehen in der Demo): Preisverlauf/früherer Preis in `results/`, Kennzeichen neu/geändert oder Parameter „geändert seit“, Webhooks, Zählweise der 600, erlaubter Abruftakt, Kontaktdaten in den Treffern, Nutzung im Auftrag von Kunden und Speichern von Preisverläufen. Mobil 390 px nicht nachgemessen.

Marcel: Objekte aus ImmoMetrica, die zum Kunden passen (neu oder im Preis gesenkt), automatisch anfragen, auf die Antwort mit Unterlagen warten, dann Quick-Check mit Marktpreisindikation rechnen und eine Aufstellung der angefragten Objekte zeigen; Postfach je Kunde oder eigenes Postfach verknüpfen; Push-Benachrichtigung. **Befund 03.11.:** Unsere Anbindung (`immometricaService.js`) liest gespeicherte Suchen und deren Treffer (`searches/`, `searches/<id>/results/`, Favoriten); gemappt sind u. a. `buying_price`, `online_since`, `offline_since`, `last_modified`, `reactivated_at` — **ein Preisverlauf kommt in unserer Anbindung nicht vor**. ImmoMetrica selbst zeigt Preissenkungen in seiner Oberfläche; ob die Such-API sie liefert, ist nicht dokumentiert → beim Support erfragen. Unabhängig davon können wir es selbst erkennen: Treffer täglich abrufen, je Inserat den letzten Preis speichern, Unterschied = „neu“ / „Preis gesenkt“. Vorschlag in Stufen: (1) Beobachtung + Push (Telegram-Bot vorhanden), (2) Anfrage als Entwurf zur Freigabe aus dem eigenen Postfach (Gmail/Microsoft per Anmeldung), (3) Eingang beobachten, Unterlagen über den vorhandenen Import lesen, Quick-Check + Marktpreisindikation rechnen, Aufstellung. Kein Versand ohne Freigabe des Kunden in Stufe 2; keine Kontaktformulare der Portale automatisch bedienen.

### N117 · Stufe 3 „Neuvermietungspotenzial“ (Marcel 03.11.2026) — **gebaut v3152, nur Staging**

v3152/v3152a (`3439e180`, `5a950a58`): Marcel: „Feld Leerstand in Prozent nehmen“. Rechnung in `PotenzialService.stufeNeuvermietung` auf der Stufe Mieterhöhung: Mehrmiete (Neuvermietungsmiete − Zielmiete Mieterhöhung) erst bei Mieterwechsel, abgezinst, minus Leerstand (Feld `leerstand`) und 1 Monatsmiete Kosten je erstem Wechsel, RND-Deckel. Neuvermietungsmiete = Mitte des Marktdurchschnitts bzw. Marktmiete, Mietpreisbremse (Kern `neuvermietung`). Westerfeld: 760.000 → 795.000 € (+34.012 €). **Offen:** Fluktuation 8 % und Kosten 1 Monatsmiete bestätigen; eigene Spalte in Wert & Zielbild und PDF (heute Satz im Erklärblock). Prüfer B62.

### N120 · Schnittstelle vollumfänglich (Marcel 03.11.2026, Protokoll Portfolio-Strategie) — **gebaut v3157–v3161a, nur Staging**

Bewertungsverlauf mit Stufen A–E/N und Quellen, Beleihungswert, Bauzins-Tabelle (+ /market-rates/bauzins/matrix), Lexikon, Rate-Limit Schlüssel, _marktdaten (Kappung, Bremse, Markt-/Vergleichsmiete, Zensus), _soll_einheiten mit Gewerk, /objects/:id/wissen, mv_historie, _kpis_rs_bindung/anschl_rate/bindung_ende/bsv_luecke, avm_verlauf (ohne Anbieter), Indexreihen, openapi.yaml, Doku. **Offen:** Dateiablage Unterlagen (Entscheidung Ablageort/Datenschutz).

### N119 · Belegscanner: Prüfansicht, Sicherheitsschleife, Verlauf zurücknehmen (Marcel 03.11.2026) — **gebaut v3153–v3155c, nur Staging** (v3155: großes Prüffenster mit Objekt, Belegleiste, bisher/neu, Betrag korrigierbar, Eingang öffnet es selbst)

Marcel: „Verlauf … löschen und zurücknehmen“, „immer das eingescannte Bild und daneben die eingelesenen Werte“, „davor warnen“, „Sicherheitsschleife“. Gebaut: Verlauf mit Zurücknehmen (Steuerwerte, Felder, Einheiten je vorher/nachher, nur wo unverändert) und Löschen; Prüfansicht Bild|Werte im Beleg-Leser und im Eingang („Ansehen“); unlesbare Dateien als rote Zeile + Banner; zweiter Leseversuch je Datei (max. 5); Prüfpille je Zeile; Summen-/Gesamt-/Doppelzeilen abgewählt; Gegenprobe Positionen gegen Rechnungsbetrag; PDF-Textebene statt Texterkennung (Server schwärzt); Kategorien Übernachtung/Hotel und Verpflegung (nur Pauschale); Rechnungserkennung zweisprachig. Nebenbei behoben: leere Steuer-Jahreswerte wurden nicht gespeichert (v3154h), Pilot-Analyse sprang beim Neuzeichnen auf „Übersicht“.

**Offen:**
- Hotelrechnung (Testdatei Immobiliengipfel_Hotel): Einzelzahlen jetzt exakt, aber die KI fasst den 7-%-Block teils mit dem Frühstück zusammen → Gegenprobe meldet 18 € Differenz. Nicht weiter am Prompt gedreht (drei Anläufe).
- Kassenbon-Fotos (Thermopapier, zerknittert, überlagert): Texterkennung findet nichts → rot markiert. Besser lesbar nur mit Bild an die KI (gesperrt seit v3089, Schwärzen) oder besserer Vorverarbeitung (Kontrast, Entzerren) vor Tesseract.
- Undo im Eingang für Sonderumlage, Unterlagen-Auswertung, Einheitenliste, Sterne: nur benannt, nicht automatisch.
- Marcel-Abnahme, dann Prod.

### N118 · Mietername auch aus gescannten Mietverträgen (03.11.2026)

v3150 liest den Namen des Mieters ohne KI nur aus PDFs mit Textebene (`/ai/extract-dokument`, `services/mieterName.js`). Bei Scans wird der Text schon beim Erkennen geschwärzt (`/ai/seiten-lesen`, `ocr.js`), der Name kommt nicht mehr an. Lösung: Regel dort auf dem rohen Text laufen lassen und den Namen getrennt an die App geben.

### N114 · Ertragswert bei Miete unter Marktniveau: Mindermiete bis zur rechtlich zulässigen Anpassung (Marcel 03.11.2026) — gebaut v3140, **Marcels drei Festlegungen umgesetzt v3150**

**v3150 (`c069cc6c`, nur Staging):** (1) Stufe Mieterhöhung = Wert zum Stichtag: Erhöhungen nach § 558 erst ab Wirksamkeit, Mindermiete bis dahin als abgezinster boG, RND/Punkte/Kosten des Bestands; Modernisierung, Umlage § 559 und längere RND nur im Zielbild. (2) Ziel = ortsübliche Vergleichsmiete; Mietspiegel vor Marktmiete, nur Marktmiete → Anker der Wertermittlung. (3) Ohne Erhöhungshistorie erste Anhebung nach 36 Monaten als vorsichtige Annahme mit Sensitivität (auch im Bestand). Westerfeld: Bestand 740.000, Mieterhöhung 785.000 → **760.000 €** (RND 26,3 wie Bestand), Zielbild 795.000 € (RND 30,5). Prüfer B61 neu. Stufe 3 → N117.


Marcel: „Ertragswert ist erhöht, obwohl nur die gesetzliche Mieterhöhung möglich ist“ (Westerfeldstr. 140, Demo-Konto 2026-1041). „Wenn wir das machen können, umsetzen — aber es muss wirklich den Vorgaben eines Sachverständigenbüros entsprechen.“

**Befund (gemessen 03.11.2026, Staging):** Die vermutete Ursache (v2367, 30 %-Regel ohne Abzug) gibt es so nicht mehr. Seit v2600 gilt das Band Anker ± 20 % je Wohnung, unter dem Band rechnet der Ertragswert mit der marktüblichen Miete und zieht die Mindermiete als boG ab, seit v2993 entlang des Erhöhungspfads nach § 558 BGB (`lib/kappung.js`). **Westerfeld ist davon gar nicht betroffen:** alle sechs Wohnungen liegen im Band (Ist 7,55–8,57 €/m², Anker Ø Miete des Bielefelder LZS 7,30, Band 5,84–8,76), der Bestand rechnet mit der Ist-Miete 38.340 €/J → **Ertragswert 740.000 €** (Bericht 528, Potenzial-Abruf 03.11.), unverändert. Erhöht ist die Stufe **„Mieterhöhung“** im Potenzial (Ausblick, Kennzeichnung v2870): **785.000 €** (+44.000 €), davon nur rund 20.000 € aus der gesetzlich möglichen Mieterhöhung (WE 4/5/6 nach Kappung und Vergleichsmiete 8,40, +1.104 €/J), rund 23.000 € aus der Restnutzungsdauer 26,3 → 28,3 J. (WE 3: Bad und Böden im bewohnten Zustand, 16.000 €, +0,5 Punkte). Die Stufe kapitalisiert die Soll-Miete ab dem Stichtag.

**Echte Lücke (gefunden beim Messen):** der § 558-Pfad unterstellte immer „Wartefrist erfüllt“ und rechnete die Kappung auf die heutige Miete. Eine Wohnung, die vor sechs Monaten erhöht wurde, kam 15 Monate zu früh und zu hoch auf die Marktmiete — Mindermiete zu klein, Ertragswert zu hoch. Genau das, was Marcel beschreibt, nur am Underrent-Fall.

**Konzept (Normbezug):** § 27 Abs. 1, § 31 Abs. 2 ImmoWertV: Ertragswert aus marktüblich erzielbaren Erträgen. ImmoWertA 31.(2) a) (Muster-AH FK Städtebau 20.09.2023, hess. Fassung S. 33): tatsächliche Erträge, wenn sie in der Bandbreite des Marktüblichen liegen, sonst c). 31.(2) b): „Bei bestehenden Mietverhältnissen sind Mieterhöhungsmöglichkeiten zu berücksichtigen. Bei Wohnraummietverhältnissen sind insoweit … die differenzierten Vorgaben des BGB … zu beachten.“ 31.(2) c): vorläufiger Ertragswert mit den marktüblichen Erträgen, die Abweichung als boG (§ 8 Abs. 3), Mieterhöhungsmöglichkeiten berücksichtigen. ImmoWertA 8.(3).2: besondere Ertragsverhältnisse „auf Grund wohnungs-, vertrags-, pacht- oder mietrechtlicher Bindungen“. Rechnung: Barwert der Reinertragsdifferenz (Ist − marktüblich) Monat für Monat bis zur rechtlich erreichbaren Anpassung, abgezinst mit dem Liegenschaftszins (EW-RL Anl. 3 Bsp. 1, wie v2600). Rechtlich erreichbar heißt: Wartefrist 15 Monate nach der letzten Erhöhung (§ 558 Abs. 1, § 558b Abs. 1), Kappung auf die Miete drei Jahre vor Wirksamwerden (§ 558 Abs. 3, Landesverordnung 15 %), nie über die marktübliche Miete; Staffel-/Indexmiete kein § 558 (§ 557a Abs. 2, § 557b Abs. 2). Wo Eingaben fehlen, kein erfundener Abzug: ohne letzte Erhöhung bleibt die Annahme „Wartefrist erfüllt“ benannt; ohne ihren Betrag gilt die Kappung erst, wenn sie aus dem Fenster fällt (sicher erreichbar), und der Bericht sagt es; Staffel/Index ohne Laufzeit → nicht angesetzt, Grund genannt.

**Gebaut v3140** (`e3bf5d80`, Staging): `lib/kappung.js` `erhoehungspfad558(…, opts)` mit Wartefrist, Kappungs-Anrechnung und `ausschluss558()`; Mapper reicht `mv_letzte_erhoehung`/`_betrag` je Wohnung und am Einzelobjekt, `mv_art`; Rechenweg „Mindermiete bis zur rechtlich zulässigen Anpassung: … erste ab MM/JJJJ, n J., Barwert …“, Notiz mit Fundstelle. Prüfer B21b (Wartefrist, Anrechnung, ohne Betrag, Staffel) und B21c (Termin = `mhTermine()` des Frontends an 8 Daten). Ebene A/B/C unverändert (die eingefrorenen Fälle führen keine letzte Erhöhung).

**Offen bei Marcel:** (1) Soll die Stufe „Mieterhöhung“ statt der vollen Kapitalisierung ab heute den Wert ZUM STICHTAG zeigen (Bestand + Barwert der Mehrmiete ab Wirksamwerden)? Und gehört die RND-Verlängerung aus Maßnahmen im bewohnten Zustand in diese Stufe oder nur ins Zielbild? (2) Ortsübliche Vergleichsmiete unter der marktüblichen Miete (Anker): der Pfad endet heute an der marktüblichen Miete; § 558 erlaubt nur bis zur Vergleichsmiete, der Rest erst bei Neuvermietung (unbekannte Dauer → nur Szenario). Umsetzen? (3) Ohne Betrag der letzten Erhöhung bewusst vorsichtig (Kappung erst nach 36 Monaten) — so lassen?

### N115 · Zielmiete nach Sanierung je Einheit vorschlagen (Marcel 03.11.2026) — Vorschlag Claude: ja, als Vorschlag

Je Einheit eine vorgeschlagene Zielmiete aus Marktmiete nach Wohnungsgröße (v2556b) für den sanierten Zustand, mit Herkunft und gedeckelt durch die Mietpreisbremse bei Neuvermietung; nie vorbelegt übernehmen, sondern „übernehmen“ je Einheit. Bei laufenden Mietverhältnissen gilt weiter die zulässige Miete (Kappung), die Zielmiete erst bei Neuvermietung bzw. Modernisierungsumlage (§ 559 BGB).

**Gebaut v3130 (`45372f07`, nur Staging), siehe Fertig.** **Offen bei Marcel:** (1) Ansatz „sanierter Zustand = obere Spanne (75 %) des Marktdurchschnitts“ — eine Annahme, keine eigene Abfrage nach Zustand; besser wäre ein eigener Mietabruf mit Zustandsfilter „saniert“ (Backend, kostet einen Abruf). (2) Die Marktmiete gilt für die MITTLERE Wohnungsgröße; Wohnungen, die mehr als 35 % davon abweichen, bekommen nur einen Hinweis, keine eigene Zahl. (3) Prod-Rollout nach Abnahme.

### N107 · `rollout-prod.ps1` prüft die Frontend-Konstanten nicht (03.11.2026)

`deploy-staging.ps1` bricht ab, wenn `backend/src/generated/frontend-konstanten.json` veraltet ist. `rollout-prod.ps1` tut das nicht: Prod 1.0.42 ging mit Konstanten vor v3092 raus (Feld `weg_su`, Hilfe). Prod 1.0.43 hat das nachgeholt. Abhilfe: dieselbe Prüfung (`node tools/frontend-konstanten.mjs --pruefen`) in die Vorbedingungen von `rollout-prod.ps1` aufnehmen.

### N108 · Entwicklungspartner: Konto auf Staging und Weg ins Backlog (Marcel 03.11.2026)

**Erledigt 03.11. auf Staging:** Das Konto des Entwicklungspartners hat Pro (wie Admin › Plan ändern, 1 Jahr, ohne Stripe). Die 19 Demo-Objekte des Demo-Kontos sind kopiert (neue IDs, Objekt-ID auch in `data` und `ai_analysis` ersetzt; Steuer 285 Zeilen, Bemerkungen, Snapshots, AVM). Dazu 115 Marktberichte samt Zuordnung (`mb.object_snapshots` `dp:<neue ID>`). Das Demo-Konto ist unverändert. Nicht übernommen: die Gewichtung Lage-Fokus (`user_settings.browser_vorgaben`), deshalb können seine Scores bei Neuberechnung von der Demo abweichen. **Weg ins Backlog gebaut (v3097, Marcel 03.11.: „kannst du ihm dort vlt was in der App bauen?“):** App › System › Umsetzungswünsche, nur mit dem Zusatz „Entwicklungspartner“ (Admin › Nutzer › Details). Auf Staging sind das Partnerkonto und das Demo-Konto freigeschaltet. **Offen:** Auf Prod schaltet Marcel im Admin frei (sein Konto und das des Partners). `tools/wuensche-holen.mjs` darf Prod nur lesen, wenn Marcel die Rechte dafür freigibt; in dieser Sitzung hat die Rechteprüfung das Lesen auf Prod abgelehnt.

### N98-alt · Pilot-Analyse neu: Ankauf und Bestand — Verlauf Fassung 1–3

Marcel: *„dass wir die Pilotanalyse komplett neu aufbauen, ähnlich mit den Reitern, aber übersichtlicher, einmal für Ist im Ankauf und aber auch im Bestand … mit Pillen … Unterlagen nachreichen (Wirtschaftsplan, WEG-Protokolle, Abrechnungen), ordnet automatisch zu und fragt, ob übernehmen … Wert und Marktpreis mit Stufen … Exit, Anschlussfinanzierung, Stresstest.“*
Demo: `design/Vorschläge/pilot-analyse-neu.html` (sieben Ideen: Cockpit-Karten, Flugbahn Plan/Ist, Unterlagen-Eingang mit Übernahme, WEG-Radar, Flugbuch je Jahr, Szenarien-Regler, Pilot-Fragenzeile). Vorschlag: 1+3+4+6+7 zuerst, 2+5 als zweite Stufe (brauchen gespeicherte Jahresstände).
**Marcel 02.11.2026 zu Fassung 1:** Cockpit-Karten super, aber zu viel drin; Wert-Karte muss Verfahren und Stufe nennen (Marktpreisindikation, Ertragswert); kein Flugplan/Flugbuch; Ankauf · Bestand · Zielbild mit Tabellen muss bleiben; ganzer Reiter statt Ideen untereinander; Verlauf der Marktberichte gegen das Einkalkulierte. **Fassung 2** (gleiche Datei, Artifact v2): Reiter mit Phase, Unterreitern (Bestand: Übersicht · Ankauf/Bestand/Zielbild · Wert & Verlauf · Steuer · Unterlagen & WEG · Anschluss & Exit; Ankauf: Übersicht · Kaufpreis & Offerte · Finanzierung & Stresstest · Ankauf/Zielbild · Unterlagen & WEG), Einfach/Detail, Pilot-Fragenzeile mit Sprung.
**Marcel zu Fassung 2 (02.11.2026):** Phasenwechsel automatisch, nur Einfach/Detail; Tabellen großartig; Ankauf · Bestand · Zielbild schon im Ankauf (mit gesetzlich umsetzbarer Soll-Miete, Marktpreisindikation mit Spanne/Herkunft/Abschlag, Ertragswert) fürs Bankgespräch; Wert & Verlauf: Marktbericht dort abrufen, Berichte aus der Bewertung nehmen oder löschen (gelöscht = auch im Tab Deal Score weg); Unterlagen & WEG als Mischung aus heutigem Reiter (Karten) und Demo; Bestand-Übersicht nicht „Halten“; im Detail Spannen und führendes Verfahren, in Auflistungen nur das führende. **Fassung 3** (Artifact v3): Bestand-Urteil = Kurs („Auf Kurs“, Plan gegen Ist) mit nächsten Schritten; Ankauf-Urteil = Investor Deal Score mit Empfehlung.
**Entschieden:** Wirtschaftsplan-Übernahme nie vorgehakt (gebaut v3088a). **Offen bei Marcel:** Fassung 3 ansehen; Sonderumlage (siehe N100).

### N103 · Objekt: Detailgrad- und Marktbericht-Kacheln verschlanken — Demo liegt vor, Marcel wählt (02.11.2026)

**Demo** `design/Vorschläge/objekt-kacheln-verschlanken.html` (`922b6dcf`): heute 1:1 nachgebaut (Gerüst `index.html:1050`, Statuszeile `objekt-reiter.js:745-751`, Kacheln `stufen()` 851-871, CSS `style.css:39088-39106`) und drei Varianten — **A** Kachel mit Berichtsname, einer Zeile, Pillen (Kopf −⅓ am Desktop, −40 % bei 390 px, **Empfehlung**), **B** Stufenleiste in einer Zeile, **C** Liste mit Auswahlpunkt. Kacheltitel sollen den Berichtsnamen tragen statt „Einsteiger · Stufe 1“ (vermischt Detailgrad und Stufe). Der falsche Zusatz „die Stufe folgt dem Detailgrad“ ist schon raus (v3094a). **Offen:** Marcels Wahl, dann bauen.


Marcel: *„oben den Detailgrad, Marktbericht abrufen … die Kacheln sind cool, jede Stufe … mit weniger Text darstellen und ein bisschen verschlanken.“* Erst messen (welche Texte, wo gebaut), dann Demo mit vorher/nachher.

### N104 · Testobjekt Lindenallee 14 erweitern (Marcel 02.11.2026) — Verträge da, **bleibt MFH (Marcel 03.11.2026)**

**Entschieden 03.11.:** Lindenallee bleibt Mehrfamilienhaus, keine Umstellung auf ETW. Noch offen ist nur die Frage nach der Fälligkeit der Sonderumlage (01.03.2026, vor dem Übergang → zahlt der Verkäufer). Sie bleibt so, bis Marcel etwas anderes sagt.

**Gemacht (02.11.2026; `Dateien/Testunterlagen` ist nicht versioniert):** `11 Mietvertrag WE 1 (unbefristet …)`, `12 … WE 3 (Staffelmiete)`, `13 … WE 6 (Indexmiete)` passend zur Mietaufstellung, Platzhalter statt Namen; Protokoll 2025 mit Kasten „Auftrag bereits erteilt“ (04.07.2025); Kaution WE 6 auf 1.410 € (§ 551 BGB). Alte 02/07 unter `Lindenallee 14 (Fassung 28.10. nachmittags, vor N104)`. **Widerspruch:** Exposé, Mietaufstellung, Drehbuch und `unterlagen.js` beschreiben ein **MFH-Paket mit 8 Wohnungen** (1.090.000 €) — nur der Wirtschaftsplan hat zusätzlich den Einzelplan WE 5, und WE 5 steht leer. Deshalb NICHT auf ETW umgestellt; die Investitionsthese („das gesamte Gebäude“) lag richtig. **Zeitachse:** SU fällig 01.03.2026, Kauf heute → nach BGH schuldet der Verkäufer; soll der Käufer zahlen, Fälligkeit hinter den Übergang (z. B. 01.03.2027). Ungereimtheiten (Wittekind/Weserland, PLZ 32049/32052, Wohnung 3 139/1000 gegen WE 5 118/1000) — evtl. gewollte Prüffallen. Messe-Kopien `frontend/messe-dateien/lindenallee-14/` unverändert.

**Ursprünglicher Auftrag:** 
Mietverträge zum Einlesen ergänzen: einer mit **Indexmiete**, einer mit **Staffelmiete**, einer normal (sofort erhöhbar) — „wirklich ein ganzheitliches Bild“, auch für die Übernahme. **Flachdach-Sonderumlage:** Lindenallee ist der Kauf EINER Wohnung (Einzelplan WE 5); eine beschlossene, nach dem Eigentumswechsel fällige Sonderumlage trifft den Käufer (BGH V ZR 257/16). Beim Kauf des ganzen Hauses wäre der Käufer allein die Gemeinschaft und könnte den Beschluss aufheben, ein bereits erteilter Auftrag bliebe bindend. Im Protokoll der Testunterlage deshalb „Auftrag bereits erteilt“ ergänzen. Investitionsthese sagte bei leerer Objektart „das gesamte Gebäude“ — beim Neubau der Testunterlagen die Objektart (ETW) im Exposé eindeutig machen. Testunterlagen liegen unter `Dateien/Testunterlagen/`; ein Scan-Test (Bild-PDF + JPG, nur Seite 1) unter `Dateien/Testunterlagen/Scan-Test/`.

### N105 · Steuerkanzlei-Brücke — Konzept liegt vor, Marcel entscheidet (02.11.2026)

Konzept: `design/Vorschläge/steuerkanzlei-bruecke.md`. Lesefassung: `design/Vorschläge/steuerkanzlei-bruecke.html` (Artifact https://claude.ai/artifact/NLcZai63Wcs3fi4B1WUHu2). Vorhanden: Partner-Konten (Rolle steuerberater), Seats per Stripe, Einladung, Freigabe je Objekt mit share_audit (055_reseller_core.sql, resellerService.js, mandant-freigaben.js). Fehlt: Freigabe je Steuerjahr, eingefrorener Stand, Selbstverbinden bestehender Nutzer, mehrere Kanzleien, Rückgabe mit Grund. DATEV/Addison: kein Import von Anlage-V-Daten in die ESt belegt (DATEV-Format nur Buchhaltung, Marktplatz ab 25 Kunden); ELSTER direkt = ganze Erklärung. Empfehlung Stufe 1: Freigabe je Steuerjahr + Kanzlei-Paket (PDF + CSV je Anlage-V-Zeile). **Fragen an Marcel** stehen im Konzept (u. a. „Aviso“ = WISO Steuer?, Preis für Weg 2, darf die Kanzlei korrigieren).

### N106 · Kleinigkeiten aus dem Browsertest 02.11.2026 — Online-Dauer ✅ v3095 (Prod 1.0.43)

**Online-Dauer gebaut** (Marcel 03.11.: „auf jeden Fall“), siehe Fertig. **Rest:** Admin-Ansicht im Browser ansehen (die Anmeldung braucht Marcels Passwort; SQL und Formatierung wurden einzeln geprüft); Datenschutz-Absatz „Nutzungszeit“ (Version 1.4) gegenlesen.

**Erledigt** v3093/v3093a (Prod 1.0.42), siehe Fertig. **Offen:** Online-Dauer braucht eine neue Aktivitätstabelle mit Herzschlag (heute nur `audit_log`-Zeitpunkte, `landing_events` anonym) — Marcel entscheidet; Abnahme register-with-verify/verify-email mit echter Mail; eine Wirtschaftsplan-Seite allein wird als „Marktbericht“ eingeordnet (Rückfall in `resolveType`).


- `users.last_login_at` bleibt nach Registrierung + erstem Einstieg leer (5 von 16 Nutzern auf Prod) — beim Einstieg nach der Verifizierung mitsetzen.
- Eine Online-Dauer wird nirgends erfasst; wer sie will, braucht eine Sitzungs-/Aktivitätstabelle (Datenschutz: nur Zeitpunkte, Zweck nennen).
- Handbuch-Erzeugung ist rot mit 11 alten Belegen (N93), deshalb steht im Handbuch noch der alte Fenstertitel „PDFs einlesen“.
- Foto-Import: mehrere Fotos derselben Unterlage werden noch nicht zu einem Dokument zusammengeführt.

### N100 · Sonderumlage — ✅ gebaut v3092/a/b (Prod 1.0.42), Rest: Abnahme

Siehe Fertig. **Rest:** echter Import Lindenallee (08/06/07) mit SU, Speichern/Laden `weg_su`; „Zurücknehmen“ setzt eine eigene Angabe statt die Überschreibung zu löschen (tax.js hat keine Löschfunktion); 15-%-Prüfung zählt Rücklagen-Entnahmen nicht mit.


**Bauen:** Cashflow automatisch im Fälligkeitsjahr (Liquidität); Steuer nur als Vorschlag mit Feldern „Jahr der Verwendung“ und „Art“ (Erhaltung/Herstellung), Vorbelegung Fälligkeitsjahr bei sofortiger Maßnahme; in den 3 Jahren nach Kauf gegen die 15-%-Grenze prüfen. Erst messen, wo einmalige Ausgaben je Jahr im Cashflow (calc.js `cfRows`) und in der Steuer je Jahr (`dpSteuerWert`) landen können. Anteil nach MEA wie v3090a.

**Recherche:**

Marcel: *„Da müssen wir schauen, wie es rechtlich gemacht wird.“* Recherche (Agent, mit Quellen): **Liquidität** im Jahr der Fälligkeit; Erwerber schuldet, was nach dem Eigentumswechsel fällig wird, auch wenn vorher beschlossen (BGH V ZR 257/16, Fälligkeitstheorie; § 28 Abs. 3 WEG). **Steuer:** BFH 14.01.2025, IX R 19/24 — Zahlungen in die Erhaltungsrücklage erst bei Verausgabung durch die WEG Werbungskosten; ein Urteil eigens zur Sonderumlage gibt es nicht, nach der Begründung zählt auch dort die Verwendung. Innerhalb von 3 Jahren nach Kauf: 15-%-Grenze § 6 Abs. 1 Nr. 1a EStG (anteiliger Aufwand am Gemeinschaftseigentum zählt mit, nur Fachaufsatz). **Vorschlag:** Cashflow automatisch im Fälligkeitsjahr; Steuer nur als Vorschlag mit Feldern „Jahr der Verwendung“ und „Art“ (Erhaltung/Herstellung), Vorbelegung Fälligkeitsjahr bei sofortiger Maßnahme, Prüfung gegen die 15-%-Grenze. `dokument-import.js steuerVorschlaege` rechnet heute schon „im Jahr ihrer Verwendung“.

### N101 · KI-Verarbeitung in der EU — Option, Marcel entscheidet (02.11.2026)

Marcel: *„ob wir deutsche Server auch bekommen, wo wir die Sachen an OpenAI schicken.“* Recherche: **Deutschland allein gibt es nicht** im Standardbetrieb. OpenAI direkt: Projekt mit Datenresidenz Europa (`eu.api.openai.com`, Speicherung UND Rechnung in EWR/CH), Voraussetzung Zero Data Retention bzw. Modified Abuse Monitoring (Freigabe über OpenAI-Vertrieb), Modellnamen mit Datum statt `gpt-4o`, Systemdaten evtl. außerhalb; kein Aufpreis für gpt-4o/4.1. Azure OpenAI Frankfurt (Germany West Central): gpt-4o/4.1 nur „Data Zone EU“ (Rechnen irgendwo in der EU) oder Global; rein Frankfurt nur mit reservierter Kapazität (PTU, teuer). Code: Basis-URL und Schlüssel tauschen (`OPENAI_URL` in openaiService.js). AVV/Drittland prüft Marcel bzw. sein Datenschutzberater.


### N96 · Quick-Check: Gemeinde per AGS statt Ortsname (02.11.2026)

Der Quick-Check ordnet Kappung und Mietpreisbremse über den Ortsnamen zu (`_qcMietpotenzial`), der Hauptteil per AGS
(`potenzial.js agsHolen` → `/marktbericht/wertparameter/zinssatz`). Seit v3083 trifft der Namensstamm 909/942
Schreibweisen; 29 bleiben mehrdeutig („bitte prüfen“). Mit AGS wären es alle. Kosten: ein Backend-Abruf je PLZ. **Erledigt v3084/a/b (02.11.2026, Prod 1.0.32).**

### N95 · Quick-Check-Bewertung neu (02.11.2026)

Befund und Demo: `wissen/2026-11-02.md` Teil 14, `frontend/demo-quickcheck-bewertung.html`. Eine Karte statt sechs Blöcke, eine
Schrift, Lageklasse Standard B und wirksam im Ergebnis, Marktspanne als „im Rahmen", Zielkaufpreis mit greifender Grenze,
keine Kappungserhöhung ohne Mieter, Rechtsquelle mit Link (`mietpotenzial-kern.js:130` „von DealPilot gesetzt“ ersetzen).
**Umgesetzt v3081/a/b (02.11.2026)** nach Marcels Abnahme — Score unberührt, Urteil „Objekt passt — Finanzierung prüfen" mit Eigenkapitalbedarf, Lageklasse Standard B. Lageklassen A/B/C am 02.11.2026 nachgemessen (wissen „Lageklassen A/B/C“).

### N94 · Bayern-Bodenrichtwerte — Bezugswege (02.11.2026)

Recherche `design/Vorschläge/bayern-bodenrichtwerte-bezugswege.md`: keine freie Alternative; 40/54 Ausschüsse zeigen den
Wert offen, 13 gebührenpflichtig (München, Nürnberg, Augsburg …). 1. BayernAtlas-iFrame mit BRW-Ebene an der Adresse
(erlaubt, 0 €) + eigener Eintrag. 2. `registry.js`-Hinweistext berichtigen (kein LDBV-Lizenzprodukt). 3. **Marcel:**
Die „Freigabe (Aktennotiz Junker Solution)“ im Bayern-Adapter ist im Repo nicht belegt — Schreiben vorlegen oder Zeile
streichen. 4. Anfrage an den Oberen Gutachterausschuss (Entwurf Abschnitt 7) — nicht gesendet. 5. Lizenzen je Ausschuss
nur nach Marcels Entscheidung (Geld).

### N102 · ✅ erledigt v3091 (Prod 1.0.41) — Quick-Check: Anteil nicht umlagefähig je Objektart (02.11.2026)

Marcel: *„30 % … Ist das irgendwo eine Grundlage? … genauer, wir wissen das Mehrfamilienhaus oder so … haben wir Tabellen?“* **Befund:** 30 % ist keine amtliche Quote, sondern Marcels Abnahme der Demo v2183 (`bwk-profil.js` STANDARD.etw.nul_pct); im Formular steht als Rückfall noch 22 % (`quickcheck-app.html` qc_hg_split). Der Quick-Check nimmt für JEDE Objektart den ETW-Anteil. **Tabellen vorhanden:** ImmoWertV Anlage 3, fortgeschrieben (Verwaltung 439 € je ETW / 367 € je Wohnung, Instandhaltung 14,40 €/m², `bwk-profil.js`, `marktbericht/.../immowertv.js` BWK je Jahr). **Vorschlag:** ETW: nicht umlagefähig in Euro = Verwaltung ETW (Anlage 3) + Rücklage (bis Wirtschaftsplan vorliegt: Annahme, Marcel entscheidet die Größe), Anteil daraus statt fester 30 % — kleine Wohnungen bekommen so einen höheren Anteil (Verwaltung ist fix je Einheit). Häuser (EFH/MFH): wie die Haupt-App, Verwaltung je Einheit + Instandhaltung je m² (Anlage 3) gegen Betriebskosten; braucht für MFH die Zahl der Einheiten im Quick-Check.

### N93 · Hilfen und „Wie wir rechnen“ — 1–3 ✅ v3094 (Prod 1.0.42); Drehbücher entfallen (Messe vorbei); Zielkaufpreis ✅ v3096a; Rest: Upside/Potenzial-Bonus der Haupt-App

**03.11.2026, Marcel: „welche Messe-Drehbücher? Die Messe war schon.“** Punkt 4 (Drehbücher, Storybook) entfällt, die Liste darunter bleibt nur als Befund stehen. Sollen die Messe-Videos oder das Storybook je wieder laufen, ist sie der Einstieg.

**Offen (Punkt 4, gemessen 02.11.):** Quick-Check-Szenen (`messe-drehbuch.js` 537–551, 676–745, 844–863, 1152) zeigen auf seit v3081 ausgeblendete `#score-block/#ai-verdict/#ai-negotiate-v`, `qcScore()` liest versteckte Elemente; Z.744 „Pro und Contra“, Z.700 `#ai-opinion` zugeklappt, Z.666 „Wohnung ist leer“; alte Stufennamen Einfach/Mittel/Ausgiebig (Z.2036/2038/2047/2092); `DpDetailgrad.setzen` ohne `fluechtig` (Z.1818/1959/2083/2088/5220) speichert `dp_stufe` ins Objekt; Investition Z.2292/2309 (Standardwerte statt GNotKG, „Sonstige vorbelegt“, „Standardwerte“ → „Mein Profil“). Storybook vom 29.10. neu erzeugen (2026-1051 evtl. jetzt „Kritisch“). **Entscheidung Marcel:** die zweite Stufe des Zielkaufpreises (Miete in 3 J.) ist seit v3081 im Quick-Check nicht mehr sichtbar (`quickcheck-app.html:5728`) — zurück in die Karte? Haupt-App: Upside/Potenzial-Bonus rechnen noch mit Marktmiete bzw. „Mietsteigerung“, nicht mit zulässiger Miete.

**Ursprünglicher Auftrag:**

Marcel: *„Ändern bzw. ergänzen wir dann auch, wie wir rechnen, und unsere Hilfen und Anleitungen …, auch wie der
Quick-Check bewertet, mit welchen Daten und woher sie kommen.“*

1. `frontend/landing/methodik.html` („Wie wir rechnen“): DSCR-Staffel (v3070), Mietpotenzial nur aus zulässiger Miete,
   Zielkaufpreis zweistufig, zwei Scores (Investment/Finanzierung), Quick-Check-Bewertung mit Daten und Herkunft
   (Kappung/Mietpreisbremse aus Landesverordnungen, Vergleichsmiete, Marktpreisindikation, Lage) — keine Quellennamen
   nach außen (CLAUDE.md: „aktueller Marktdurchschnitt“).
2. `frontend/js/help.js`: Themen zu Detailstufen, Mietleiter, Mietrecht-Karte, FESH-Hinweis, Förderregister, zwei Scores, Quick-Check.
3. Handbuch/Prozess-Atlas (`handbuch.html`, `prozess-atlas.js`) und Tour (`tour-content.js`) auf die Stufen prüfen.
4. Messe-Drehbücher (`messe-drehbuch.js`) und Storybook gegen die neuen Ansichten prüfen (Memory „Storybook muss passen“).

### N92 · P1 — Quick-Check Mietpotenzial und Bewertungsschema (Marcel 02.11.2026, Priorität sehr hoch)

Marcels Auftrag (eingefügt am 02.11.2026, vollständig im Chat): P1.1 Mietpotenzial im Quick-Check (aktuelle Miete,
Sollmiete, Kappung, rechtlich zulässige Entwicklung) · P1.2 Drei-Jahres-Prognose (Jahres-NKM, Bruttorendite) · P1.3
persönliche Zielrendite → Zielkaufpreis · P1.4 Bewertungsschema analysieren · P1.5 LTV-Gewichtung prüfen · P1.6
Benchmark A–H (heute vs. Alternative: Wirtschaftlichkeit 25 / Mietpotenzial 20 / Kaufpreis vs. Marktwert 20 /
Standort 15 / Zustand 10 / Finanzierung 10, oder zwei Scores Investment/Finanzierung) · P1.7 Gesamtbewertung (KI)
erweitern · P1.8 Score transparent (Punkte je Kategorie, positive/negative Faktoren). Ziel: realistisch, nicht
möglichst viele gute Scores. „Angebotsmieten und rechtlich zulässige Bestandsmieten nicht gleichsetzen.“

1. Messen: `design/Vorschläge/score-benchmark-p1.md` (Bestand je Score mit Datei:Zeile, was es zu P1.1–P1.3 schon gibt —
   u. a. `zielKaufpreis()`, Zielrendite je Lage, `potenzial.js sollFuer/mhTermine/mietpreisbremse`).
2. Entscheidung Marcel zur Gewichtung anhand des Benchmarks.
3. Bauen: Kerne (`dealscore.js` u. a.) + `rechenkerne-spiegeln` + `score-ketten-pruefen` + Telegram-Bot.

### N91 · KfW/Förderung aktuell halten, Darlehensarten, Neubau mit Bauphase — Marcel 02.11.2026

Marcel: *„an einigen Stellen fragen wir KfW-Programme ab — können wir diese immer aktuell halten? … die Konditionen
auslesen und unterschiedliche Darlehensarten? Geht die Berechnung auch mit Neubau? Und dann KfW-Programme zum Auswählen?“*

**Gemessen 02.11.:** Empfehlungen fest im Code (`calc.js updateFESH()` ~Z. 4384: KfW 261/458/159, BAFA; `financing.js:464`),
ohne Stand und Quelle, wahrscheinlich veraltet. Darlehen: D1 Annuität/Tilgungsaussetzung, D2 + KfW. Neubau: AfA ja
(§ 7 Abs. 5a degressiv, § 7b), Bauphase (Bauzeit, Teilauszahlung, Bereitstellungszinsen) nein.

1. **Förderregister** wie das Jahreswerte-Register: je Programm (261, 297/298, 300, 308, 458, 159, BAFA BEG EM …)
   Bedingungen, Höchstbetrag, Zuschuss, Zins je Laufzeit/Zinsbindung, Stand, Quelle (kfw.de/konditionen) — Pflege per
   Agent, Fälligkeit im Deploy-Prüfer. Vorher prüfen, ob kfw.de/konditionen maschinenlesbar ist.
2. Feste Empfehlungen in `updateFESH()` auf das Register umstellen (nie ohne Stand anzeigen).
3. KfW als wählbares Darlehen mit Programm (Zins aus dem Register, tilgungsfreie Jahre, Tilgungszuschuss).
4. Neubau-Modus: Bauphase mit Teilauszahlungen und Bereitstellungszinsen, Mietbeginn nach Fertigstellung.

### N90 · Befunde aus dem Wissens-Rückblick (02.11.2026)

1. **Rechtstext:** `frontend/legal/agb.html:77` „angeboten von Junker Immobilien“ (verlinkt aus `reseller.html:397`,
   Prod 200) — Betreiber ist Junker Solution (`frontend/agb.html` richtig). Marcel entscheidet, ob die Reseller-AGB
   angeglichen oder auf `agb.html` umgelenkt wird.
2. **CLAUDE.md nachmessen** und korrigieren (mit „Hier stand bis …“): Kerosin-Zahl/N60.24, ~~Gold-Basislinie 468 → 413~~ (✅ 02.11.),
   UK-Flächenformel auch MFH (v2360), GND-Absatz, Baupreisindex-Zahl.
3. ~~**Memory** `gutachterpruefung-entscheidungen`: E5 als zurückgenommen (v2612) kennzeichnen.~~ ✅ 02.11.
4. **Westerfeldstr. 140:** vier oder sechs Wohnungen (Marcel vs. Gutachten laut Journal)?

### N89 · Detailstufen Anfänger bis Profi + Zielbild als Mietleiter — Marcel 02.11.2026 (Messe-Feedback), Demo zuerst

Marcel: *„von Anfänger bis Profi alles dabei … Anfänger mit dem Umfang überfordert … mit Umschalten den Detailgrad
erweitern oder vereinfachen … mit jeder Stufe zu einer Bewertung und einem Investment-PDF … ein einfach angelegtes
Objekt später erweitern.“* Und: Zielbild *„cool, aber überfordernd“*; erreichbare Miete nach Sanierung **und** bei
Mieterwechsel ohne Maßnahme prognostizieren.

**Gemessen** (`wissen/2026-11-02.md` Teil 2): Eingabetiefe 1/2/3 gibt es schon, aber nur im Reiter Objekt.
Kappung und nächste Erhöhung werden gerechnet. **Mietpreisbremse:** Daten da, nicht ausgewertet. **Mietspiegel:**
Paket `mietrecht-ort` liegt ungenutzt. **Neuvertragsmiete:** fehlt. Miete nach Sanierung amtlich nur Minden-Lübbecke.

0a. **Vorschlag 02.11. (abends):** Einsteiger ~45 · Fortgeschritten ~150 · Experte = alle 288 Felder; Namen NICHT „Investor/Profi“ (kollidieren mit den Plannamen Investor/Pro). Entscheidung Marcel offen.
0. **Neu 02.11. (der erste Entwurf ging am Thema vorbei — Marcel meinte die TABS des Arbeitsbereichs):** `design/Vorschläge/arbeitsbereich-detailgrad-demo.html` + `arbeitsbereich-detailgrad-bestand.md`. Vor dem Bau: `d1` im Hauptformular rechnen, EK-Vorgabe ohne Kaufpreis, „Bereit für die Bank" je Stufe, AfA-Vorgabe nach Baujahr. Offen außerdem: § 558-Soll rechnet auf `ds2_marktmiete` (Angebotsmiete) statt ortsüblicher Vergleichsmiete.
1. ~~✅ Entwurf `design/Vorschläge/detailstufen-konzept.md`~~ (überholt) + `detailstufen-demo.html` (02.11., 9/21/33 Felder je Stufe).
   **Entscheidungen offen:** (a) Namen Sichtflug · Instrumentenflug · Langstrecke mit Klarnamen; (b) Einstieg bekommt
   Kaufpreis + Kaltmiete als Pflicht (heute Stufe 1 ohne beide → keine Investment-Bewertung möglich); (c) 70-%-Schwelle
   des Investor Deal Score: Empfehlung „vorläufig · n von 24 aus Vorgaben“, Hauptergebnis DealPilot-Score; (d) Stufe
   global + je Objekt; (e) drei Stufen-Mechaniken (`dp_zielstufe`, `workflow_detail_level`, Einfach|Genau) zu einem
   Merker; (f) Mieterwechsel-Sprosse mit genäherter Vergleichsmiete gekennzeichnet zeigen; (g) Kundentext „aktueller
   Marktdurchschnitt im Zustand modernisiert“. Vorgänger-Entwurf vom 07.09.: `eingabemodus-demo.html`.
2. Danach in dieser Reihenfolge: Mietpreisbremse anzeigen (Daten vorhanden) → Mietleiter-Karte (ETW + MFH je
   Wohnung) → Neuvertragsmiete aus Angebotsmieten (Herkunft „Marktdaten“, nie amtlich) → `mietrecht-ort` einbinden.

### N88 · Einstellungen: Plan-Reiter und Modal vereinfachen — Marcel 02.11.2026, Demo zuerst

Marcel: *„Plan … sieht zusammengewürfelt aus und weicht optisch vom Gesamtkonzept ab. Schriftarten, Farbe und Form
sollten passen. Generell könnte das Modal und die Unterreiter … deutlich einfacher … dargestellt werden.“*
**Gemessen:** drei Schriftfamilien im Plan-Reiter (Cormorant, Space Grotesk, JetBrains Mono), drei Blockformen,
12 Reiter, unten „Auto-Save aktiv“ **und** „Speichern“. Entwurf `design/Vorschläge/einstellungen-einfach-demo.html`
(A: aufgeräumt, B: weniger Reiter) → Marcels Wahl → bauen. ✅ Entwurf liegt (02.11.).
**Entscheidungen offen:** A oder B (B: 5 Bereiche Konto · Mein Profil & Score · Darstellung & Marke · Plan &
Abrechnung · Hilfe & Rechtliches); nur Auto-Save oder nur Speichern; Kachel „Marktwert · nicht im Plan“ weg?; eigenes
Nachkaufpaket für Partner (Viertel-Regel 24,75 €) — `settings.js:2050 PAKET_PLAENE` kennt Partner nicht. Der
12. Reiter ist „Partner-Portal“ (nur Plan partner, `data-rp="1"`).

### N87 · Portfolio-Cockpit › Steuer-Gesamtbetrachtung — Marcel 02.11.2026, Demo zuerst

Marcel: *„Steuerliche Gesamtbetrachtung mit Steuerverlauf und Steuer-Modul über alles mit den Karten und den
Grafiken sollte unter Portfolio-Cockpit erreichbar und zu sehen sein … den Unterpunkt Steuer könnten wir dort
vielleicht mit den anderen Bereichen in einzelne Unter-Tabs umgliedern und alles einfach mit Visualisierung und
Karten darstellen und zusätzlich in genau.“*

**Gemessen 02.11.:** Das Cockpit hat Portfolio Score, Ansicht Einfach/Genau (Karten Vermögen, Miete, Cashflow
vor/nach Steuer, Zielbild, Entwicklung, Deal Score), 04 Geteilte Objekte, 08 Steuer-Mappe (Anlage V, PDF),
09 Jahresabschluss — **keinen** Steuerverlauf über alle Objekte. Das Objekt zeigt seit v3060 nur noch seine eigene
Wirkung (`wissen/2026-11-02.md` Abschnitt 4).

1. **Demo** in `design/Vorschläge/` mit echten Zahlen des Demo-Kontos: Unter-Reiter (z. B. Überblick · Steuer ·
   Finanzierung · Bewertung · Mappe/Abschluss), Steuer einfach (Karten: Erstattung/Nachzahlung gesamt je Jahr,
   Wendepunkt des Portfolios, Verlustjahre) und genau (Tabelle je Jahr × Objekt, zvE, Steuer ohne/mit Bestand).
2. Rechnung: je Jahr die Summe der Objekt-V+V-Ergebnisse auf zvE, gegen zvE ohne Immobilien — **eine** Rechnung
   (`Tax.calcImmoTaxImpact`), keine zweite; Daten aus den gespeicherten `State.taxTimeline`-Schnappschüssen je Objekt
   prüfen (Steuer-Mappe nutzt `_computeYearTotal` mit `vorgabe`).
3. Nach Abnahme bauen, Staging, Prod.

### N86 · Nach dem Neuabruf der Demo-Objekte (29.10.2026)

1. ✅ gemessen: kein Anfragesturm (43 Anfragen beim Öffnen) — **Musterstraße 12 (Prod, Demo-Konto):** löste beim Öffnen zweimal die Anfragebremse aus (600/15 min) und schaltete einmal die Seitenleiste ins Menü - auf Staging unauffällig. Netzwerk beim Öffnen messen (read_network_requests), Schleife/Polling suchen.
2. ✅ 2026-1040/1002/1082 von Prod angelegt, Storybook vollständig — **Storybook:** `messe-storybook.mjs` meldete „FEHLT in der DB: 2026-1040, 2026-1002“ (Am Markt 9 Kabelsketal: RND-Gutachten, Privat oder GmbH). Kürzel/Status der Objekte auf Staging prüfen (privat-Fassung steht laut [[demo-konto-staging-prod]] auf „Verloren“).
3. ✅ Status abgeglichen, Verloren-Fehler behoben (v3046) — **Feld-Diff Staging = Prod** der Demo-Objekte nach dem Neuabruf - Prod-DB-Lesen war im Auto-Modus gesperrt; über die App-API (je Objekt, mit Pausen) oder mit Marcels Freigabe per psql.
4. ~~Abnahme RND-Anfrage~~ — gestrichen, Marcel testet selbst (29.10.2026).
5. ✅ v3048 (Prod 1.0.11) nur mit angelegtem Zielbild — **Zielanzeige im Kopf** („Ziel x %“, `jahresstaende.js kopfRing()`): erscheint, sobald EIN Hebel rechenbar ist — bei finanzierten Objekten meist nur die Entschuldung bis Ende Zinsbindung (Hölderlinstr.: „Ziel 3 % aus 1 Hebel“), auch ohne Zielbild. Entscheidung Marcel: nur mit definiertem Zielbild zeigen?
6. **N84.9 Hölderlinstr.:** `svw_herkunft = bank` setzen — direkter DB-Schreibzugriff auf Prod im Auto-Modus gesperrt; Marcel setzt es in der App (Objekt › Wert › Herkunft) oder gibt die Regel frei.

### N85 · ✅ v3051 Tafel (30.10.2026, Browser-Abnahme offen) · BMF-Rechner (Reiterfolge ✅ v3047; Entwurf abgenommen 29.10., Dateien/Entwuerfe-2026-10-29/N85-…) : Optimierungen und umgekehrte Ertragswertmethode vergleichen und übernehmen (29.10.2026)

Marcel: „im BMF-Rechner machen wir die 4 Optimierungen und die umgekehrte Ertragswertmethode nach Jacoby – da muss besser hervorgehen, dass man beides vergleicht, auch die optimierten Varianten, und dann entweder oder übernimmt. Das muss einfach dargestellt werden.“ Optik → erst Demo zeigen: eine Vergleichstafel (amtlich · konservativ 15 % · optimiert 20 % · aggressiv 25 % · Jacoby) mit Gebäudeanteil, AfA/Jahr, Steuerwirkung, Begründungspflicht; je Zeile EIN Knopf „übernehmen“, der in den Reiter Steuer schreibt. Dateien: `js/bmf-bodenabschlag.js`, `js/bmf-modal.js`; `js/bmf-modal-v292.js` steht unter „Nicht anfassen“ (nicht löschen) – nur mit Rückfrage ändern.

### N84 · Marktbericht nach Hüllhorst/Detmold — Marcels Entscheidungen vom 29.10.2026, nächste Sitzung

Übergeben, weil die Sitzung nach dreimal demselben Fehler zu lang war (Regel 4). Stand und Nachweise: Journal `claude/projektanweisung-hauptapp.md`, Einträge v3040/v3041.

1. ✅ Prod 1.0.4 **v3041 auf Prod** — liegt auf Staging (`5b68200f`): Angebotsabschlag max. 10 %, Ø Kaufpreis aus Kauffällen (Marktbericht + Pilot-Analyse), Abschlag mit Betrag davor. Abnahme: Bericht Bismarckstr. 27 Detmold auf Staging neu abrufen (Erwartung: Abschlag 10 % „gemessen 22,8 %, gedeckelt“, Gegenprobe ≈ 680.000 €), Pilot-Analyse ansehen, dann `rollout-prod.ps1 -Freigabe`.
2. ✅ v3043 **Garage mit eigener Restnutzungsdauer** — Marcel: „soll seine eigene RND bekommen, wenn es nicht groß viele Felder bekommt“. Gemessen: `marktbericht/backend/src/lib/nhk2010.js:924` nimmt ohne `garagen_rnd` die RND des HAUSES (`Math.min(_garGnd, rnd)`) — Hüllhorst (Bericht 370): Garage 64,6 m² mit RND 41,7 J. = 43.537 €. Neu: RND = GND 60 − Alter der Garage; Alter aus EINEM optionalen Feld „Baujahr Garage“, ohne Angabe Baujahr des Hauses (dann bei alten Häusern RND nahe 0 — Mindest-RND klären, nicht erfinden). Danach `wertermittlung-pruefen.mjs` (Ebene C bewusst neu einfrieren, wenn Demo-Objekte Garagen haben).
3. ✅ v3043 **Sachwert nur, wo er gebraucht wird** — Marcel: „Sachwert kann da raus, wo er nicht gebraucht wird“. Hüllhorst ist eine ETW: Sachwert 273.328 € ohne Sachwertfaktor neben Vergleichswert 145.000 € (amtlicher Vergleichsfaktor) und Ertragswert 156.000 €. Regel: Sachwert erscheint nur, wo die Verfahrenswahl (`cross_check.verfahrenswahl`) ihn führt oder ein Sachwertfaktor vorliegt (Ein-/Zweifamilienhaus, DHH/RH); bei ETW und Renditeobjekten nicht. Web, PDF und Pilot-Analyse gleich.
4. ✅ v3050 (30.10.2026, nur Web-Ansicht; Entwurf am 29.10. abgenommen) **Marktbericht einfacher, weniger Text** — Marcel: „die Angaben dürfen auch einfacher verständlich dargestellt werden, mit weniger Text“. Optik → erst Demo zeigen (Wertkarten: Zahl groß, eine Zeile Herkunft, Rechenweg aufklappbar). Umgesetzt in `_renderWertverfahren()` (`frontend/marktbericht-app/app.js`): je Wert eine Karte, ein `<details>` je Karte, „führend“-Marke, Sachwert entfällt/ohne Wert als eine Zeile, Gegenprobe Kauffälle als eigene Karte, Bodenwert und Miete als kleine Karten, Fußzeile § 194 BauGB. PDF unverändert (eigener jsPDF-Weg). Offen: Abnahme im Browser (hell/dunkel, 390 px), Messe-Drehbücher (Reihenfolge Bodenwert jetzt unten), Titel „Marktpreisindikation“ statt „Marktwert“ wie im Entwurf — Marcel fragen.
5. ✅ v3043 **Zensus-Miete fortgeschrieben auch anzeigen** — `frontend/marktbericht-app/app.js:101` (`_zensusZeilen`, Web + PDF) und Prompt der Pilot-Analyse `backend/src/services/openaiService.js:1238` (Endpunkt `/zensus/fortgeschrieben`). Leerstand, Eigentümerquote, Baualter bleiben „Stichtag 15.05.2022“.
6. Parkstr. 9 bleibt unverändert (Marcel).
7. ✅ v3043 **Steuer-Reiter GmbH: Hinweis „Hebesatz fehlt“ bei beantragter erweiterter Kürzung** — Marcel 29.10.2026 an der Hölderlinstr.: „wir haben doch keinen Hebesatz, wenn VV-GmbH“. Gemessen: `js/tax.js:1690–1692` rechnet bei „beantragt, Prüfpunkte offen“ (`ueberfuehrung-kern.js:254`, vier Prüfpunkte) OHNE erweiterte Kürzung und meldet den fehlenden Hebesatz rot. Vorschlag: bei beantragter Kürzung nicht den Hebesatz anmahnen, sondern auf die offenen Prüfpunkte im Mandanten verweisen (Absprung), und den Betrag ohne Hebesatz als „nicht rechenbar“ statt „0 €“ zeigen.
8. ✅ v3043 **Deckelung des Abschlags als Einstellung** — Marcel 29.10.2026: „in den Einstellungen im Set unter Marktbewertung angeben und dann eine Checkbox mit Deckelung, Standard auf 10 %“. Ort: Investmentprofil, Abschnitt „Marktbewertung“ (`js/investment-profile.js:383`, neben `ip_angebot_abschlag_pct`): Checkbox „örtlich gemessenen Abschlag deckeln“ (Standard an) + Feld „Obergrenze“ (Standard 10 %). Weg in den Bericht wie `angebot_abschlag_pct` (`dealpilot-mb.js:233`, `dealpilot-mb-qc.js:169`) als Parameter `abschlag_deckel_pct` (null = keine Deckelung); `ValuationService.gedeckelt()` (v3041, heute feste `ABSCHLAG_OBERGRENZE = 10`) liest ihn aus `ref` — der Kern liest nie Einstellungen. Das Investmentprofil gleicht `vorgaben-sync.js` schon mit dem Konto ab. Mit Punkt 1 (v3041 auf Prod) zusammen ausrollen.
9. **Hölderlinstr. (Demo, Staging `a021f2c2`): Ankauf 139.000 € / LTV 70,53 % / DSCR 1,37 gegen Bestand 125.000 € / 94,52 % / 1,18** — Marcel 29.10.2026 „warum?“. Gemessen: dieselbe Restschuld 118.150 €, aber Ankauf ÷ `svwert` 167.529 € = 70,53 %, Bestand ÷ Kaufpreis 125.000 € = 94,52 %. Seit v3006 trägt `svwert` die LTV nur mit Herkunft Gutachten/Bank (`deal-kpis.js:151`); hier ist `svw_herkunft` leer → Kaufpreis. Der Ankauf-Stand ist ohne Version gespeichert („Stand ?“), also vermutlich mit der alten Regel. DSCR: Miete (660 €) und Cashflow (1.035 €) sind in beiden Spalten gleich, der DSCR nicht — der Kaufpreis geht in den DSCR gar nicht ein; Ursache ist ein anderer Rechenstand oder eine andere Formel, NICHT der niedrigere Kaufpreis. Offen: warum `d1` heute 106.250 € ist, die Restschuld-Projektion aber von 118.150 € ausgeht, und woher die 139.000 € im Ankauf kommen. Lösung entscheiden: Ankauf-Stand mit heutiger Regel neu rechnen oder die Herkunft des Werts (Bank/Gutachten) setzen.
10. **Alle Demo-Objekte neu abrufen (Pilot-Analyse „Abruf Marktpreise“), Staging UND Prod** — Marcel 29.10.2026 „ja alle Demo-Objekte dann neu abrufen, damit es passt“ (Freigabe liegt vor). Grund: die Tafeln zeigen gespeicherte Abrufe (Bismarckstr. 21.10.: 22,7 % / 725.000 €) ohne v3041 (10 %-Deckel, Ø Kaufpreis aus Kauffällen). Reihenfolge: v3041/v3042 auf Prod → je Konto alle 19 Objekte abrufen → Staging = Prod per Feld-Diff prüfen ([[demo-konto-staging-prod]]) → `node tools/messe-storybook.mjs` neu, Geschichten prüfen ([[storybook-muss-passen]]). Achtung: beim Öffnen eines Objekts schreibt die App einen Jahresstand (gesehen 29.10. 17:27, Hölderlinstr.).

---

### N83 · Nach der Vollprüfung v3029 — Marcels Entscheidungen vom 28.10.2026 (abends), nächste Sitzung

Marcel: *„machen wir heute nicht … notier das einfach nur, machen wir nächstes Mal."*

> **Stand 29.10.2026, spaeter:** 3 (DSCR netto) erledigt mit v3031, Prod 119b7ac. Offen: Nachrechnen der Prod-Objekte (Freigabe abgelehnt, Marcel entscheidet), Telegram-MPI ohne Objekt (v3036) echter Test vor Prod, Plan-Kacheln (v3033) Abnahme.
>
> **Stand 29.10.2026:**
> - Erledigt auf Staging (`7ab5fb69`, v3030): **1** (Bodenrichtwert-Schätzung entfernt), **2** (Leerstand rechnet
>   mit) und **4** (kein Abschlag-Prozentsatz im PDF).
> - Aus **5** in der Kabine nachgemessen:
>   - Folgen-Kette nach dem Import: EK, Mietausfall, AfA nach Baujahr und GrESt nach PLZ (5 Stichproben)
>   - Hausgeld-Aufteilung 78 : 22 als Vorgabe gekennzeichnet
>   - Track-Record-Prognose beim offenen Objekt (Kennung passt, 5 Zeilen)
> - Die beiden roten Prüfer sind repariert (`79a1485c`, v3030b).
> - **Offen:**
>   - **3** (DSCR-Ampel netto, wartet auf Marcels Go, siehe unten)
>   - Seitenbild der Bankfassung mit Bausparvertrag: Abnahme an einem echten Export, das Abfangen des Speicherns in
>     der Kabine lief zweimal ins Leere
>   - KfW mit tilgungsfreien Anlaufjahren ist ein eigenes Feature, nicht begonnen.
>
> **Zu 3, Recherche:** Banken prüfen die Kapitaldienstfähigkeit am Reinertrag: Miete minus
> Bewirtschaftungskosten (Instandhaltung, Verwaltung, Mietausfallwagnis), geteilt durch den Kapitaldienst.
> Quellen: kreditwesen.de (Fachaufsatz Kapitaldienstfähigkeit von Immobilien), Dr. Klein (Finanzlexikon
> Kapitaldienstfähigkeit), wohnglueck.de (Mietausfallwagnis); als Mindestwert gilt allgemein 1,2.
> Vorschlag: Ampel und Score-Teilnote auf netto stellen und beide Werte beschriftet zeigen.
> Wirkung an Parkstr. 9: brutto 2,43, netto 1,96, Score bleibt 94; ändern würden sich nur knappe Objekte und
> die DSCR-Zahlen im Messe-Storybook.

0. ~~Prod-Rollout v3029 + landing-videothek-7~~ **erledigt 29.10.2026, Prod `dc0cdf7`** (Videos per Skript hochgeladen, md5 gleich).
1. **„Bodenrichtwert schätzen" raus.** Marcel: *„totalen Quatsch … brauchen wir nicht."* Zu entfernen:
   - der Knopf `#brw-ai-btn` (`index.html` ~1167)
   - der automatische Rückfall `askAi()` nach leerem BORIS-Abruf (`bodenrichtwert.js` ~959)
   - der Hinweis in `help.js:332` und im Hilfetext an `tab1.bodenrichtwert` (`index.html:1169`)

   Bleibt ein leeres Feld, steht daneben der Weg zum Landesportal (Doktrin „kein Treffer heißt kein
   Wert"). Prüfen, ob `brw_ki_result` aus `storage.js` (277/637) dann mitfallen kann; gespeicherte
   Altwerte nicht löschen, nur nicht mehr anzeigen. Marcel sah den Knopf nur auf dem Handy, auf dem
   Desktop nicht: messen, ob er dort verdeckt oder ausgeblendet ist.
2. **Leerstand einrechnen.** Marcel: *„zwei Prozent nehmen wir einfach mal an … dann wird's abgezogen."*
   - Heute füllt `#leerstand` (`main.js:168`, Vorgabe `leerstand_pct` 2 %) nur Score und PDF.
     `calc.js`, `tax.js`, `deal-kpis.js` und `mietentwicklung.js` lesen das Feld nicht, und das PDF
     schreibt „Leerstand 2,0 % · Vollvermietung angenommen" (`pdf.js:3969`).
   - Umsetzen: in der Jahresschleife von der Miete abziehen, dabei klären, wie es zum kalkulatorischen
     Mietausfall steht (nicht doppelt rechnen).
   - DealKpis ist ein gespiegelter Kern, danach `rechenkerne-spiegeln`. Prüffälle bewusst neu messen.
3. **DSCR-Ampel brutto oder netto: recherchieren, wie Banken es in der Praxis machen.** Heute stuft
   `dscr-engine.js` brutto ein (Miete ÷ Kapitaldienst), ebenso die Risiko-Teilnote (`dealscore.js:155`).
   Beispiel: brutto 1,20 „Standard", netto 0,96. Mit Quelle belegen, dann Ampel und Score umstellen oder
   als brutto beschriften.
4. **Abschlag-Wortlaut im Wert-&-Zielbild-PDF** (`pdf-wert-zielbild.js:76-77`, `:373`, „nach X %
   Abschlag auf Angebotspreise"): recherchieren, wie es fachlich richtig und schlüssig heißt, und dabei
   Marcels Regel vom 28.10. beachten, dass niemand die Rechenwege herauslesen soll.
5. Offen aus v3029, auf Staging nachmessen:
   - Hausgeld-Aufteilung 22 % aus dem Exposé
   - Folgen-Kette nach dem Import (Grunderwerbsteuer, Eigenkapital, Mietausfall, AfA) im Browser
   - Track-Record-Prognose beim offenen Objekt
   - Seitenbild der Phasentabellen mit Bausparvertrag
   - KfW mit tilgungsfreien Anlaufjahren ist nicht abgebildet
   - `bestand-reiter-pruefen` (4 rot) und `feld-waechter` (185 Felder) waren schon vor v3029 rot

### N82 · Flugplan / Zielbild-Umbau — GEPARKT (28.10.2026)

**GEPARKT:** Marcel am 28.10.2026: „können wir das erstmal los lassen und bauen wir später um?“ — erst nach der Messe (31.10.–01.11.) wieder aufnehmen.

Sieben Demo-Fassungen liegen vor: `design/mockups/flugplan-demo.html`, veröffentlicht unter https://claude.ai/artifact/QckHnnmYVyRRL6hCZ4Ckib
(Karten-Baukasten · Zielbild-Assistent · Flugroute · Wertsäulen · Bank-Exposé · Portfolio-Cockpit · Soll/Ist). Marcels Wahl der Fassung
(oder Kombination, z. B. Assistent + Baukasten + Exposé) steht aus. Bekannte Lücke der Demo: Bad, Böden und Grundriss in den Wohnungen bringen
dort 0 Punkte statt bis zu +2 nach Anlage 2 (die App rechnet es richtig). Das heutige Zielbild in der App bleibt bis dahin unverändert.

### N81 · Telegram-Bot: Hilfe, Bewertung Stufe 1–3, PDFs — Rest: Abnahme und Prod (26.10.2026)

Gebaut und auf Staging gemessen in v2960–v2961 (`4b87c710`, `7bc8b184`, s. Fertig). Offen:

1. **Abnahme im eigenen Telegram-Chat** (nicht automatisch getestet, kein Versand): „wie funktioniert der Quick-Check?“ · „hol mir die Wertermittlung für …“ → Bestätigungssatz → „Ja“ → Bericht als PDF-Datei · „schick mir das Bank-PDF / die Kurzfassung / den Bankexport“.
2. **PDF-Dienst auf Prod** nur mit Freigabe: `.env` um `PDF_DIENST_SECRET`, Dienst über `pdf-dienst/docker-compose.pdf.yml` starten (oder Block in `docker-compose.prod.yml` übernehmen, Beschreibung im Journal v2960–v2961), Backend neu erzeugen. Abbild 1,38 GB, Spitze bis 710 MB je PDF. Ohne Dienst sagt der Bot ehrlich „noch nicht“.
3. Klein: `mod_punkte` beim MFH und der eigene Angebotsabschlag kommen im Bot nicht wie im Browser an (Browser-Zustand); Sammelabruf „für alle Objekte“ nur einzeln.

### N79 · Portfolio-Cockpit Runde 2 (25.10.2026) — Rest nach v2955a

Erledigt in v2952–v2955a (25.10.2026, s. Journal): Parkstr. 9 (Ankauf-Sanierung im Bestand kein Stau, Modernisierung eingetragen), zweiter und dritter Pilot-Lauf abgenommen (Prüfregel e), Bewertung je Objekt im Cockpit, alle 10 Bestandsobjekte mit Bericht Stufe 3, Kaufpreise der Demo angeglichen, Messe-Storybook neu, Zeitraum 10/20/30 zieht überall mit, Co-Pilot-Limits 10/20/50/100, Migration (3 h) raus. Optik (gekürzte Achse, Einfach als Standard) bleibt so. Rest:
- **Endgültig löschen (Marcel selbst):** Westerfeldstr. 140 Kopie `c5a78c89` (Kürzel E2E) und Am Markt 9 privat `cea958eb` stehen auf „Verloren“ — aus dem Bestand raus, aber noch da. Behalten: `ae155d38` (Spot/Videos) und `ec2d0f32` (VV-GmbH).
- **Spracheingabe:** seit v2956 je angefangene 2 Minuten eine Frage (Prod 25.10.) — Abnahme mit echter Aufnahme durch Marcel; Live-Vorschau (`transcribe-chunk`) und `voice-stream` zählen nicht.

### N78 · Pilot-Analyse durchgesehen (25.10.2026) — Rest nach v2946

Gemessen an Westerfeldstr. 140 (Staging, Analyse vom 13.10., Bericht vom 20.10.).
Erledigt in v2944–v2946: Wert & Zielbild beim Vermögenszuwachs mit Brücke,
Wert-Anker aus dem Marktbericht, Zielbild als Plan-Zeile, Hinweis auf neueren
Bericht, Offerte über Kaufpreis gesperrt, Steuerverlauf mit allen Verlustjahren,
Steuerverlauf und „Ankauf gegen Bestand" aus dem heutigen Stand.

Punkte 1–6 erledigt in v2947/v2947a (25.10.2026, `cb9043be`, `fde07f9b`, s. Fertig). Rest:
- **Entscheidung Marcel:** Steuerzeiträume 2025–2027 stehen auf Einzelveranlagung (`splitting: false`, keine KiSt). Gemessen: 2025 zvE 68.000 − 65.820 Vorobjekte = 2.180 € → Steuer 0 (unter Grundfreibetrag); 2026 zvE 41.195 € → +1.655 € auf +5.025 € (33 %, Grenzsatz Zone 3); 2027 zvE 103.506 € → +2.418 € auf +5.144 € (47 % = 42 % ESt + Soli-Milderungszone). Rechnerisch plausibel — stimmt die Veranlagungsart?
- **§ 7b „angehakt“ nicht nachstellbar:** alle fünf § 7b-Felder sind im Objekt UND im Ankauf-Stand `false`, die Analyse vom 13.10. erwähnt § 7b nicht. Wo es zu sehen war, bitte zeigen (Bild).
- Verlauf: Zeile „Abschlag auf Angebotspreise“ zeigt Δ „+0,0 %“ (0 → 15,9 %) — Prozent einer Null ist keine Aussage, kosmetisch.

### N77 · Kappungsgrenzen HE und BW — Wiedervorlage (20.10.2026)

Marcel 20.10.2026: „vor dem 25.11. prüfen, ob Hessen verlängert". Beide Nachfolge-Verordnungen sind am 20.10. nur **Entwurf in der Anhörung**, nichts verkündet. Belege stehen in `frontend/js/data/kappungsgrenzen.json` unter `unsicher_grund`.
- **HE (Mieterschutzverordnung, gilt bis 25.11.2026):** Der Entwurf mit 71 Gemeinden ist seit 24.09.2026 in der Anhörung, das Kabinett soll Mitte November entscheiden. **Ab Mitte November das GVBl. prüfen.** Ohne Verkündung bis zum 25.11. gilt ab dem 26.11. keine 15-%-Kappung. DealPilot rechnet dann von selbst mit 20 % und zeigt den Hinweis „ausgelaufen". Bei Verkündung die 71 Gemeinden mit AGS eintragen. Zur Wirksamkeit der Verlängerung läuft noch ein Streit (AG Frankfurt, 33029 C 130/25).
- **BW (KappVO und MietBegrenzVO, gelten bis 31.12.2026):** Der Ministerrat hat die Entwürfe am 22.09.2026 freigegeben. Neu sollen Mannheim, Konstanz und Kehl dazukommen. **Im Dezember das GBl. prüfen.**
- Seit v2545 meldet `deploy-staging.ps1` jede Verordnung, die in 120 Tagen ausläuft (`kappungsgrenzen-pruefen.mjs`).

### N76 · Messe-Rundgang und Abschlag — Reste nach Prod-Rollout (21) (14.10.2026)
> Prod = Staging auf v2238a (`1fc4be87`). Video `Dateien/Messe/Videos/quickcheck-rundgang-studio_2026-10-14.mp4` (220 s) ist fertig.
1. **Abnahme Marcel auf Prod:** Quick-Check mit DealPilot-Abruf und C-Lage — Karte mit „inkl. 5,8 % Abschlag“, Überschrift „· aber … unter Marktwert“, Pilot-Analyse mit zwei Sichten.
2. **Altes Drehbuch `quickcheck`** trägt noch die alte `KI_ANALYSE` (Score 76) ohne Marktwert-Sicht: neu aufzeichnen oder durch `quickcheck-rundgang` ersetzen.
3. **Alte `_mb_state`-Schnappschüsse** tragen keinen Abschlag; die Karte zeigt Angebotsniveau, bis neu abgerufen wird. Bewusst nicht nachgerechnet (Abruf kostet Kontingent).
4. **Regel seit 14.10.:** nach außen keine Quellennamen (auch nicht ImmobilienScout). Quelle, Stand und Link des Abschlags nur intern in `config.js angebotAbschlagMarkt`.

### N72 · Quick-Check: DealPilot-Marktwert erreicht den Score nicht — offen, Entscheidung Marcel
> Gefunden beim Messe-Drehbuch (v2222). `QcApp.registerDpmb` füllt `_avmResults` (Potenzial-Teilscore, Pro/Contra „Preis vs. Marktwert"). Der einzige Aufruf steht in `frontend/js/dealpilot-mb-qc.js:298` hinter dem `return` aus v832c und nutzt `global.QcApp`, das als `const` nicht am window hängt.
> Gemessen: Potenzial 30 bei Marktwert 199–351 T€ und Kaufpreis 139 T€. Eine Korrektur ändert Quick-Check-Scores, deshalb erst nach Freigabe.

### N71 · Marcel 14.10.2026 (achte Runde) — Rest: Abnahme (Erledigtes s. Fertig)

- **Offen:** Marcel nimmt Drehbuch 1 ab (`?messe=parkstrasse`), danach Drehbücher 2–10.

### N70 · Marcel 14.10.2026 (siebte Runde) — Rest: Abnahmen (Erledigtes s. Fertig)

1. **Offen:** Halten zum Sprechen auf echtem Handy abnehmen.
2. **Offen:** Marktbericht Parkstraße neu (482.000 € Marktwert gegen 780.000 € Kaufpreis) — Kontingent, Entscheidung Marcel offen.
3. **Offen:** Messe-Videos — Vorschlag liegt bei Marcel.

### N69 · Marcel 14.10.2026 (sechste Runde) — Rest (Erledigtes s. Fertig)

1. **Offen:** Pilot-Analyse Parkstraße neu abrufen (veraltet, DSCR 0,30) — kostet Kontingent, Entscheidung Marcel offen.
2. **Offen:** Gesamt-Atlas am Handy messen.

### N64 · Marcels Antworten vom 14.10.2026 — Rest: Entscheidungen zu noch offenen Punkten (Erledigtes s. Fertig)

- N62.8 Integrationsservice / Bestandsmigration: **„auf Anfrage“**, kein Festpreis — Bau offen.
- N62.24 Kontrast: dunkleres Grün und Rot für kleine Zahlen erlaubt — Umsetzung offen.
- N62.12 geführte Datenaufnahme: durchgehen, mit allen Stufen.
- Tour am Handy bleibt so; Quick-Check-Hausnummer keine Pflicht.
- Rumpfjahr-Rest: Auszahlung mitten in Jahr 2 läuft dort voll.
- N60.19 Demo-Objekte: Marcel fragt, was er entscheiden soll → Frage konkret stellen.

### N62 · Marcels Paket vom 12.10.2026 (abends) — zwölf Punkte, abgeglichen

**Marcel hat ausdrücklich darum gebeten:** *„Also das müsstest du einmal
mit Backlog abgleichen, ob der Punkt dann da schon drinne steht."*

**Gemessen am 12.10.2026 gegen die 23.117 Zeilen dieser Datei: SECHS von
zehn Punkten standen überhaupt nicht drin, vier nur teilweise.**

| # | Punkt | stand im Backlog |
|---|---|---|
| 1 | Tour in Aktenmappe, Tower, Kanzlei | **T1, offen** (Z. 9619) — Kanzlei und Tower *„nicht fertig gemessen"* |
| 2 | Kanzlei-Schalter: Position und Optik | **nein** |
| 3 | Pilot-Analyse: alle Daten einbeziehen | **N60.4 erledigt**, aber Liegenschaftszins und Wertgutachten fehlen; die inhaltliche Verbesserung der Kategorien steht nirgends |
| 4 | Lage & Markt: Netz + Zensus + Gegenüberstellung | **N61.4, offen** — Zensus, Preisniveau mit Quellen und die Gegenüberstellung fehlen |
| 5 | Eigener Reiter „Quellen" | **nein** |
| 6 | Steuerliche Zusammenfassung → Soll/Ist | **N60.18**, nur als Stichwort (*„Was aber vielleicht auch geil wäre, wäre Steuer"*) |
| 7 | Landingpage: Leistungsumfang unter Funktionen | **nein** |
| 8 | Preise: Integrationsservice + Bestandsmigration | **nein** (null Treffer für „Integrationsservice") |
| 9 | Subpage F&E / Portfolio-Strategie | **nein** — es gibt nur N14 (BSFZ-Siegel) und N21 (Stundennachweise) |
| 10 | Tab Steuern: Vorjahr duplizieren | **nein** |

> **Das ist die Antwort auf Marcels Frage, und sie ist unangenehm:** er
> hat diese Dinge im Gespräch gesagt, und sie sind nicht angekommen. Ein
> Punkt, der nur in einem Chat lebt, fehlt beim nächsten Mal — deshalb
> stehen sie hier jetzt wörtlich, bevor einer davon gebaut wird.

#### N62.4 · Lage & Markt: Netz UND Zensus UND die Objektfelder gegenüberstellen — Rest: Abnahme (Erledigtes s. Fertig)

- Ob das Modell die Zeilen der Gegenüberstellung sinnvoll füllt, zeigt nur ein echter Analyselauf.
- Weiter möglich (gemessen): Zensus-Nettokaltmiete je Kreis nach Baujahr (4000W-0005) und Fläche (4000W-0009), Durchschnittsmiete je Gemeinde (GEOGM4), marktaktive Leerstandsquote (4000W-0002). Zensus-Miete = Bestandsmiete zum 15.05.2022, keine Angebotsmiete.

#### N63 · Marcels Liste vom 13.10.2026 abends — Rest: Abnahme (Erledigtes s. Fertig)

- N63.8 Tour: Darstellung nur Schritt 1–2 bei 1280 geprüft (verdecktes Fenster drosselt) → Abnahme am Gerät.

#### N62.24 · Rest aus dem Responsive-Check (13.10.2026, v2198–v2198c)

Gemessen in der Messkabine (11 Breiten × 9 Reiter + 8 Ansichten). Überlauf, Herausragen und Unerreichbar stehen nach v2198c überall auf 0. Offen, weil Gestaltungsfragen und nicht Fehler:
1. **Kontrast:** 288 Stellen auf dem Handy, 433 auf Tablet/Desktop. Meist Grautöne knapp unter 4,5:1 (Steuertabelle, Bank-Cockpit, Hilfstexte), dazu Status-Grün/-Rot auf Creme. Grün/Rot sind laut Markenregel unantastbar — Marcel entscheidet, ob für kleine Zahlen eine dunklere Statusvariante erlaubt ist.
2. **Touch-Flächen unter 40 px:** vor allem die Kartenknöpfe der Objektliste (26 px) und die i-Knöpfe (18 px sichtbar, mit 44-px-Trefferfläche seit v1441 — die zählt die Messung nicht).
3. **Nicht geprüft:** Anmeldung und Registrierung (Abmelden nötig), öffentliche Startseite (andere Domain), Bildschirmtastatur und echte Touch-Geräte, andere Rollen als Pro, leeres Konto. → Abnahme durch Marcel am Gerät.

#### N62.22 · Neue Hilfe: Pilot auf F1/?, Prozess-Atlas — Rest (Erledigtes s. Fertig)

1. Sichtabnahme bei SICHTBAREM Fenster (Animationen laufen im Hintergrund-Tab nicht), Handy 390 px (Tower als Bodenblatt, Atlas einspaltig).
2. Quick-Check soll die eigenen Tabellen nutzen (Makro, Zensus, Register), wo direkter Zugriff besteht — Marcel 13.10.2026. Erst messen, was der QC-Abruf heute liest.

#### N62.21 · Marktbericht: Bewirtschaftungskosten im Ertragswert — Rest (Erledigtes s. Fertig)

- LZS-Zweig nach Gewerbeanteil steht nur als Hinweis (laut N65, Stand `v2210b`).

#### N62.20 · Offen aus Marcels Liste vom 13.10.2026 — Rest (Erledigtes s. Fertig)

1. **Tour messen bei SICHTBAREM Fenster:** Ablauf nach Erstanmeldung mit Standardobjekt, Quick-Boarding-Schritt „Als Objekt speichern“ (zielt auf `#save-btn` im iframe — springt der Spot hin?).
2. **Tour auf dem Handy:** `tour.css:348` schaltet die Hervorhebung unter 768 px ab — gewollt? Seitenleisten-Schritte zielen auf `.sb-act-accent`, am Handy heißt der Knopf `.bsheet-tile-accent`.
3. Bewirtschaftung: Fortschreibungsfaktor 2026, Abnahme Schritt 3 mit Testkonto.

#### N62.19 · Pakete A → B → C — Rest: Abnahme (Erledigtes s. Fertig)

- Die Schwellen der 5-Stufen-Abbildung in B (Lage aus eigenen Daten) sind von Marcel abzunehmen.

#### N62.18 · Eigene Datenhaltung, Warteschlange, Laufzeiten — Rest (Erledigtes s. Fertig)

3. **Bodenrichtwerte:** Treffer je Abfragepunkt mit Stichtag speichern, Wiederverwendung im Umkreis nur bei gleicher Zone; nach Stichtag erneuern.
4. **GeoMap:** nur Kurzzeit-Zwischenspeicher — dauerhaftes Ablegen erst nach Klärung der Lizenz mit GeoMap (Entscheidung Marcel offen).
5. **Warteschlange in der DB** für Marktbericht UND Pilot-Analyse (heute im Arbeitsspeicher, MAX 6, beim Neustart weg), mit Status für den Kunden.

#### N62.15 · Datenschutz: KI-Datenfluss gegen die Rechtstexte — Rest (Erledigtes s. Fertig)

Am 25.10.2026 per grep noch gefunden:
- `frontend/datenschutz.html:179` nennt weiter die „OpenAI Chat Completions API“ (es ist Responses/Realtime).
- `frontend/js/settings.js:2781/2788`: „OpenAI Ireland Ltd., KI-Lage-Analyse (auf Anfrage)“ und „Keine personenbezogenen Daten Dritter … werden übermittelt“ — stimmt nicht mehr.
- Die rechtliche Bewertung übernimmt Marcel selbst.

#### N62.13 · Offen aus dem 13.10.2026 (v2163–v2166) — Rest (Erledigtes s. Fertig)

1. **Modell der Pilot-Analyse** — gpt-4o-mini hält Längen nicht; Wechsel kostet (Entscheidung Marcel offen).
2. **Neuabruf aller Pilot-Analysen** — 4/33 auf Staging erledigt; Rest nach der Modellfrage.

#### N62.4b · Zensus in der Datenbank — Rest (Erledigtes s. Fertig)

- Tabellengröße 430 MB (Lizenz/URL je Zeile) — vor Prod den Platz dort messen, ggf. Lizenz je Tabelle auslagern. Prod braucht Migration, Import und Sicherung vorher.
- Einmal fehlten nach dem Seitenaufruf die Hinweise (Ladeversuch mit leerem Schlüssel), nicht nachstellbar. Optik bei 390 px nicht im Bild abgenommen.

#### N62.4a · Makro-Score: Ersatzwerte gelten als gemessen — Rest: Abnahme (Erledigtes s. Fertig)

- Bestehende Berichte tragen weiter den alten Score und die alte Makrolage (Bericht 176), bis sie neu berechnet werden. Ein frischer Berichtslauf ist Abnahmepunkt.

#### N62.6 · Steuerliche Zusammenfassung in der Pilot-Analyse — Rest: Abnahme (Erledigtes s. Fertig)

- Abnahme offen: ein echter Analyselauf.

#### N62.8 · Preise: Integrationsservice und Bestandsmigration

**Marcel:** *„dann wäre es cool, wenn wir unter Preise auch so einen
Integrationsservice anbieten. … Und auch den Integrationsservice, dass wir
sagen, wir migrieren auch Objektbestände. Das kann man bei uns anfragen,
wenn das gemacht werden soll."*

> **⚠ GELD. Wird nicht ohne Marcels Freigabe gebaut.** Ein
> Integrationsservice braucht einen Preis, und der ist seine Entscheidung
> — ebenso, ob es ein Festpreis, ein Tagessatz oder „auf Anfrage" ist.
> Vorher gehört geprüft, ob die beworbene Leistung Code hat (es gibt einen
> Portfolio-Import, `portfolioExport.js`/API) oder ob sie Handarbeit ist.

#### N62.10 · Tab Steuern: das Vorjahr duplizieren — Rest: Abnahme (Erledigtes s. Fertig)

- Abnahme: Liste der wiederkehrenden Posten mit Marcel durchgehen.

#### N62.11 · Eine Standard-Lageklasse, und sie muss sich diktieren lassen — Rest: Abnahme (Erledigtes s. Fertig)

- Onboarding-Schritt mit der neuen Auswahl nur per Code geprüft, nicht im Bild.

#### N62.12 · Die geführte Eingabe durchgehen — Plausibilität und Vollständigkeit

> **Marcel am 13.10.2026:** *„bitte beachten das wir microlage und makrolage
> auch über die geomap schnittselle bekommen."* Gemessen im Code: der
> `GeoMapConnector` liefert heute nur Angebote; die Mikrolage kommt aus dem
> Geoapify-Score (`MarketInsightsService.js:96`), die Makrolage aus dem
> Makro-Score (seit v2158 nur gemessene Kennzahlen). **Prüfen:** welche
> Lage-Endpunkte GeoMap anbietet und ob die geführte Eingabe (`abruf: 'lage'`)
> sie nutzen kann, statt den Nutzer zu fragen.


**Marcel:** *„dass wir das auch in der geführten Tour haben. Also die
nochmal durchgehen: Plausibilität, sind alle Daten drin, sind alle Stufen
drin, wird der Kunde da vernünftig durchgeführt. Das sollten wir auch
nochmal machen."*

Gemeint ist die **geführte Datenaufnahme** (`dp-diktat.js`,
`pilot-sprache.js`, `voice-import.js`), nicht die Onboarding-Tour aus
N62.1. Vier Fragen, und jede braucht eine eigene Messung:

1. **Plausibilität** — fängt die Strecke unsinnige Angaben ab, oder
   schreibt sie sie durch? (Vgl. `N60.x` und die Lehre aus
   `stille-verwerfung`: unbekannte Felder wurden bei `/bmf/aufteilung`
   kommentarlos übersprungen.)
2. **Sind alle Daten drin** — welche Felder des Reiters Objekt lassen sich
   diktieren, und welche nicht? Die Lageklasse ist schon als fehlend
   gemessen (N62.11).
3. **Sind alle Stufen drin** — die Erfassung hat Etappen; kommt der Nutzer
   durch alle, oder endet die Strecke vorzeitig?
4. **Wird der Kunde vernünftig durchgeführt** — Reihenfolge, Rückfragen,
   was passiert bei einer Lücke.

**Reihenfolge laut Marcel:** *„Aber das machst du im Anschluss an die
ganzen Punkte, die du jetzt gerade abarbeitest."* Also **nach** N62.3
bis N62.6 (Pilot-Analyse).

---

### N61 · Marcels Paket vom 12.10.2026 — sechs Punkte, wörtlich aufgenommen

**Marcel hat sie aufgegeben, weil er sie im Backlog vermisste:** *„was mir
irgendwie fehlt ist ein punkt wo ich gesagt habe …"* Genau dafür steht das
hier. Ein Punkt, der nur in einem Chat lebt, fehlt beim nächsten Mal.

#### N61.1 · Der Aussehen-Schritt: die App soll sich im Hintergrund mitändern — Rest: Abnahme (Erledigtes s. Fertig)

- Sichtabnahme mit einem frischen Testkonto (ohne Objekte ist der Hintergrund leer); unter 900 px füllt der Kasten den Schirm (`onboarding.js:1198`), dort gibt es kein „dahinter“.

#### N61.5 · Die Demo-Objekte

**Marcel:** *„dann die demo objekte"* — gemeint ist **N60.19** („Die Demodaten
erzählen keine Geschichte"), dort steht der Punkt mit Messung. Er hängt an
einer Entscheidung von Marcel und ist nicht blockiert, sondern **unbeantwortet**.

#### N61.6 · Das Unterlagen-Modul ergänzen — Rest (Erledigtes s. Fertig)

- Prod-Bot-Token gegen Staging prüfen.
- Kontingent für die Ämtersuche (Web wie Bot heute keins) — Entscheidung Marcel offen.
- Alte PLZ-Sätze verdecken gemeindeweite.

---

### N60 · Marcels Paket vom 08.10.2026 — zehn Punkte, wörtlich aufgenommen

**Marcel hat am 08.10.2026 ein ganzes Paket aufgegeben. Es steht hier
vollständig, weil ein Paket, das nur in einem Chat lebt, beim nächsten
Mal zur Hälfte fehlt.** Die Reihenfolge unten ist meine Einschätzung der
Abhängigkeit, nicht seine Priorität.

---

#### N60.1 · Lageklassen ermitteln und vergeben — Rest: Gegenlesen (Erledigtes s. Fertig)

- Marcel sollte die drei neutral vergebenen B\* gegenlesen: 2026-1082 (Herford, keine Lagedaten), 2026-1079 und 2026-1078 (Bad Oeynhausen, aus dem Ort bei Gleichstand).

#### N60.2 · Messkabine-Matrix — Rest (Erledigtes s. Fertig)

- **Entscheidung Marcel offen — Konsole:** (a) aus dem Umschalter nehmen (`THEMES` in `ui-varianten.js`, am 25.10.2026 noch drin, Z. 51) oder (b) fertigbauen mit eigener Textschicht (60–90 Regeln). Vorschlag: (a) jetzt, (b) später.
- Die feineren Achsen (6 Themes × 4 Cards × 2 Surfaces = 384 Punkte) als Nachtlauf; `kartenvariante` unter einem Theme als „fremdbestimmt“ kennzeichnen.

#### N60.4 · Pilot-Analyse: Datenzugriff — Rest (Erledigtes s. Fertig)

- Kein RAG → N60.7.
- Anzeige-Spiegel tot: `investment-profile.js:138-155` `syncAiParamsToTab()` schreibt in `#ai_strat`, `#ai_verk`, `#ai_risk`, `#ai_markt`, `#ai-param-*-display` — diese Ids gibt es in `index.html` nicht. Ändert nichts an der Analyse; abtragen, wenn das Panel ohnehin angefasst wird.

#### N60.5 · TEILERLEDIGT (`v2081`, `v2141`, `v2143`, `v2144`) — Rest: Abnahme am Bot, „kein Objekt gefunden“, Cashflow-Skala

Erledigtes s. Fertig („Bot-Kennzahlen und Barkauf im Score“). Offen:
- **Abnahme am echten Bot** mit Sachsenstraße 18 (KP 180.000, Kaltmiete 940): kommen 11.280 € / 6,27 % / 15,96 / 9,40 €/m² an? Braucht Telegram, Abnahmepunkt.
- **„kein Objekt gefunden“** unmittelbar nachdem der Bot das Objekt selbst angelegt hatte (IMG_1554, IMG_1558/1559) — unberührt.
- **Cashflow-Skala beim Barkauf** (−200 € → 0, 0 € → 50, +200 € → 100) misst beim Barkauf nichts. **Entscheidung Marcel offen:** ab welcher Rendite auf das eingesetzte Geld ist ein Barkauf gut? (geratene 4 % ausdrücklich zurückgenommen)
- Bilder: `Dateien/bot/IMG_1554.PNG` … `IMG_1559.PNG`.

#### N60.4d · Fotos ausgewertet (`v2013`) — Rest: „alle Daten“

Foto-Auswertung erledigt, s. Fertig. Offen für Marcels „alle Daten“:
- Die **sieben Blöcke auch für den Portfolio-Piloten** — er sieht je Objekt weiter nur 24 Zahlenfelder.
- Das **Investmentprofil** (24 Schlüssel) liegt nur im `localStorage` und erreicht keinen Prompt.
- **Pilot-Analyse ← Telegram:** der Bot kann sie lesen, aber nicht auslösen.

#### N60.6 · Auskunft: immer Score, KPIs und eine Gesamtbewertung — Rest: Abnahme am Bot

Regeln 7k/7l gebaut (`v2016`), s. Fertig. Offen: die Pflicht liegt nur im **Prompt**, kein Code verwirft eine Antwort ohne Score — **Abnahme am echten Bot** steht aus (vgl. N60.5: vier Verbote, alle gebrochen).

#### N60.7 · Datenraum je Objekt (OneDrive · Google Drive · Nextcloud)
Marcel: „für jedes Objekt einen Datenraum über gängige Cloudanbieter
anbinden können. Dort können Unterordner drin sein und die KI weiß
genau, wo was liegt, und kann dann auch im Co-Piloten darauf zugreifen
und Fragen zu Verträgen beantworten."

Nötig: OAuth je Anbieter, Ordnerbindung je Objekt, Indexierung
(Dateiname → Kategorie), Textauszug, und ein Abrufweg für den Co-Piloten.
**Hier entsteht die erste echte Dokumentenrecherche der App.**

#### N60.8-alt · Mietverträge, Minimum gebaut (`v2087`) — Rest: Marcels Fachliste

Minimum (Vertragsart, Beginn, letzte Erhöhung) erledigt, s. Fertig. Offen:
- **Entscheidung Marcel offen:** welche Felder der Fachliste (Staffel/Index mit nächstem Termin, Kaution, Befristung, Kündigungsverzicht, Gewerbe mit Laufzeit und Option) das Objektformular (ETW, EFH) braucht. Die MFH-Einheiten führen das meiste schon (`mv_kaution`, `mv_befristet_bis`, `mv_kuendigungsverzicht_bis`, `mv_naechste_anpassung`, `mv_erhoehung_art/_wert`, `mv_rhythmus_jahre`).
- **Kappungsgrenze und Erhöhungspotenzial:** am 10.10. null Treffer; inzwischen gibt es `frontend/js/data/kappungsgrenzen.json` (vgl. N77, N60.36). Ob das die Objektebene abdeckt, am 25.10.2026 nicht nachgemessen.

#### N60.9 · Wohnungen mit Detailfenster (`v2021`, `v2022`) — Rest: Augenprüfung

Gebaut, s. Fertig. Offen ist nur **Marcels Augenprüfung**, ob der MFH-Bereich zum umgebauten Reiter Objekt passt — kein Codemangel.

#### N60.10 · RND-Gutachten je Wohnung, MFH als Unterbaum — Rest

Vererbung und Kern-Eingabe erledigt (`v2095`, `v2095a`), s. Fertig. Offen:
- **Entscheidung Marcel offen:** RND je Einheit für den **Verkehrswert** (heutiger Stichtag, `zweck='verkehrswert'`) oder für die **AfA** (wirtschaftlicher Übergang) — oder beide getrennt? Beispiel Bj 1960, GND 80, 12 Punkte: 43,47 gegen 44,62 Jahre, 237 € AfA im Jahr. Bis dahin steht der Stichtag sichtbar da.
- **Unterbaum im Menü** („wenn das geteilt ist … als Unterbaum angezeigt“) — nicht gebaut; `window._dpMfh.aufgeteilt` trägt es schon.
- **RND-Gutachten je Einheit als Dokument** (PDF/Bericht mit Modellvermerk je Einheit).
- **Kernsanierung je Einheit** — erbt heute vom Gebäude; `istKernsaniert()` greift auf den MFH-Stufen `0/h/v` nie.

---

#### N60.19 · Die Demodaten erzählen keine Geschichte — und einige Zustände gibt es nicht
Marcel, 10.10.2026: *„Wir haben aktuell auch Häuser oder Wohnungen, die
im Bestand stehen, aber gar nicht auf Gewonnen gesetzt sind. Das sind
Zustände, die gehen nicht."*

**(1) Unmögliche Zustände aufräumen**
- Objekte **im Bestand ohne „gewonnen"** — den Widerspruch erst messen
  (wie viele?), dann entscheiden: aufräumen oder die Regel durchsetzen.
- **Nur zwei Objekte im Ankauf.** *„Das könnten wir besser auswiegen,
  dass das besser passt."*

**(2) Alle Felder füllen, damit die App zeigt, was sie kann**
- **Restnutzungsdauer** abfragen und setzen (seit `v2068` wird das
  Wizard-Ergebnis als `_rnd` festgehalten — die Objekte haben es noch
  nicht)
- **BMF-Rechner** bei Wohnungen *und* Häusern durchlaufen lassen
- **MFH-Konfigurator** anpassen
- **Marktberichte** bei den Objekten

**(3) Beispiele, die eine Geschichte erzählen** (hängt an N60.18)
- eine Wohnung **über Plan**, eine **unter Plan**
- eine mit **drei Jahren** Historie, eine mit **sechs**
- **ein Objekt, bei dem man steuerlich über den Verlauf sieht:**
  *„Oh, wir müssen irgendwo im Jahr 5 oder 6 investieren und da was
  machen."*

> **Warum das kein Kosmetikpunkt ist:** *„dass wir auch für die Messe
> dann gut vorbereitet sind."* Eine App, die auf dem Messestand leere
> Felder zeigt, beweist nichts — und ein Soll/Ist-Vergleich, bei dem
> alles passt, zeigt die Hälfte dessen, was er kann.

---

#### N60.33 · API-Export: Punkte 1–3 erledigt (`v2102`, `v2103`) — Rest: Rechtsform, Steuersätze

Erledigtes s. Fertig. Offen:
- **Punkt 4 Rechtsform — Entscheidung Marcel offen:** sollen die Mandanten (Steuernummer, Finanzamt, HR, USt-ID, Anschrift) aus `localStorage` (`dp_mandanten`) auf den Server? Technisch ein Schlüssel in `user_settings` (keine Migration); sobald der Server damit rechnet, eine eigene typisierte Tabelle. Hängt an N60.28 Schritt 0.
- **Punkt 5 „Steuersätze über die Jahre“ — Entscheidung Marcel offen:** Kosten je Jahr (Struktur steht), Sätze je Jahr (Umbau am Mandanten-Formular) oder beides?
- **8 von 21 Demo-Objekten** mit 0,00 % bzw. pauschal 5,50 % GrESt — gehört zu N60.19, DB-Eingriff mit Marcels Freigabe.
- **Staging-Abnahmepunkt:** der Export-Zweig für eine Mandanten-ID, sobald es einen Mandanten gibt.
- Punkt 6 (§ 23 EStG, Zeiträume eigener Nutzung) von Marcel zurückgestellt.

---

#### N60.35 · ⚠ Die Farbregler der Darstellung wirken ohne Vorlage NICHT (11.10.2026)

**Gefunden beim Nachmessen von `v2105`, und größer als der Kontrastpunkt,
aus dem es entstand.**

Ich hatte vermutet, der Regler „Objektkarten" greife in der Grundfassung
nicht. Nachgemessen mit **reinem Rot** — der lautesten möglichen Probe,
damit kein „sieht man kaum" als Erklärung durchgeht:

| Regler | Ziel | Token gesetzt | Fläche geändert |
|---|---|---|---|
| `_dpDispHeader` | `header.hdr` | `#FF0000` | **NEIN** (Verlauf bleibt) |
| `_dpDispSide` | `aside.sidebar` | `#FF0000` | **NEIN** (`rgb(5,5,5)` bleibt) |
| `_dpDispObj` | `.sb-card` | `#FF0000` | **NEIN** (Verlauf bleibt) |
| `_dpDispKpi` | `--dp-card` | `#FF0000` | **NEIN** (siehe unten) |
| `_dpDispHero` | `--dpuv-hero-card` | `#FF0000` | **NEIN — und zwar NIE** |

### Deckungslücke geschlossen, über die Kaskade statt über das DOM

Die zwei fehlenden Flächen gab es in der gemessenen Ansicht nicht
(`.sc-pill`, `.kpi-card`, `.hero-card`: **null** Treffer). Statt
Selektoren zu raten, habe ich gelesen, **wer die Tokens überhaupt
liest** — der verlässlichere Weg, und er deckt alle Fassungen auf
einmal:

| Regler | Token | gelesen von | ohne Vorlage? |
|---|---|---|---|
| Kopfleiste | `--dpuv-header-bg` | `html[data-ui-theme] body header.hdr` | **nein** |
| Objektleiste | `--dpuv-side-bg` | `html[data-ui-theme] body` → `--dp-s0/-s1` | **nein** |
| KPI-Karten | `--dpuv-kpi-card` | `html[data-ui-theme] body` → `--dp-card` | **nein** |
| Objektkarten | `--dpuv-obj-card` | `html[data-ui-theme] body … .sb-card` | **nein** |
| Hero | `--dpuv-hero-card` | **niemand, in keiner Datei** | **nein, nie** |

> **⚠ KORREKTUR meiner eigenen Zeile von vorhin.** Ich hatte geschrieben:
> *„`--dpuv-hero-card` hat NULL Leser … er ist überall ohne Wirkung."*
> Der erste Halbsatz stimmt, der zweite nicht.
>
> **Nachgemessen liest niemand `--dpuv-hero-card` — aber `--dp-hero-card`
> hat DREI Leser**, alle in `style.css` unter `body.dp-chrome-hell`
> (`:36197`, `:36224`, `:36227`, die Score-Karte im Kopf). Und
> `settings.js:3694` setzt genau diesen Namen.
>
> **Der Hero-Regler wirkt also — im hellen Skin, und nur dort.** Was
> fehlt, ist der Leser im `--dpuv-`-Namensraum: `v1104` hat das Token in
> `BEREICH_VARS`/`BEREICH_LS` aufgenommen und die Regel dazu nie
> geschrieben. Die vier Geschwister haben ihre.
>
> *Ich hatte aus „kein Treffer für EINEN Namen" geschlossen „wirkt
> nirgends". Das ist derselbe Fehler wie beim Grund: ein abgebrochener
> Suchlauf ist kein negativer Befund.*

**Damit sieht die Lage je Regler verschieden aus — und genau das ist der
Punkt:**

| Regler | wirkt mit Vorlage | wirkt im hellen Skin | wirkt im Auslieferungszustand |
|---|---|---|---|
| Kopfleiste | ja | nein | **nein** |
| Objektleiste | ja | nein | **nein** |
| KPI-Karten | ja | nein | **nein** |
| Objektkarten | ja | ja | **nein** |
| Hero | **nein** | ja | **nein** |

> **Die eine Spalte, die überall „nein" sagt, ist der
> Auslieferungszustand.** Das ist der gemeinsame Befund; alles andere
> ist je Regler anders und muss je Regler gemessen werden.

**Alle fünf hängen am selben `html[data-ui-theme]`** — und der Kommentar
bei `ui-varianten.css:230` nennt die Bedingung selbst:

> *„Der Bereichsregler „Objektleiste" setzt `--dp-side-bg` — der bekommt
> hier den Vortritt, sonst wäre er **unter jeder Vorlage** wirkungslos."*

`v1102` hat die Regler also **unter den Vorlagen** verdrahtet und dabei
richtig gedacht. Die Grundfassung stand nicht in der Fragestellung. *Ein
Satz, der „unter jeder Vorlage" sagt, beschreibt genau die Lücke, die er
hinterlässt — er nennt sie nur nicht.*

### Warum: die Tokens landen, und niemand liest sie

Der Regler setzt den Wert **inline am `body`** (`--dpuv-obj-card` und
`--dp-obj-card`, `ui-varianten.js` `bereicheUmhuellen()`). Gelesen wird er
an genau **zwei** Stellen, und beide haben eine Bedingung:

```css
html[data-ui-theme] body aside.sidebar .sb-card {   /* ui-varianten.css:488 */
  background-image: none !important;
  background-color: var(--dpuv-obj-card, var(--uv-card)) !important;
}
body.dp-chrome-hell aside.sidebar .sb-card {        /* style.css:36164 */
  background: var(--dp-obj-card, var(--dp-card,#F6F2E9)) !important;
}
```

**Ohne Vorlage und ohne hellen Skin greift keine von beiden** — und das
ist der Auslieferungszustand, also was ein neuer Nutzer sieht.

> Das ist das Gegenstück zu `gebaut-aber-unerreichbar`: dort wirkten 199
> Regeln und der Schalter setzte nichts. **Hier setzt der Schalter, und
> keine Regel liest.** Ein Farbwähler, der nichts färbt, ist schlimmer
> als ein fehlender: der Nutzer sucht den Fehler bei sich.

Dass es so gemeint war, steht im Blatt selbst (`ui-varianten.css:239`):
*„`--dp-obj-card` NICHT hier: der Regler setzt genau diesen Namen
inline"* — der `--dpuv-*`-Namensraum wurde in `v1104` **genau dafür**
gebaut. Die Grundfassung wurde dabei nie verdrahtet.

### ⚠ Nicht gebaut, weil es eine Optikentscheidung ist

Die Vorlagen lösen es so: **`background-image: none !important`** plus
`background-color`. Sie räumen den Verlauf also ab. Überträgt man das auf
die Grundfassung, fällt der dekorative Verlauf der Objektkarte
(`linear-gradient(135deg, rgba(20,15,5,0.6) …)`) und beim Kopf unter
Umständen der **Runway** — das ist eine Markenfläche, kein Detail.

**Zwei Wege, und sie sehen verschieden aus:**

| | Wie | Folge |
|---|---|---|
| (a) | wie die Vorlagen: Verlauf abräumen, Farbe setzen | die gewählte Farbe kommt rein, die Fläche wird flach |
| (b) | Farbe **unter** den halbtransparenten Verlauf legen | Verlauf bleibt, die Farbe wirkt getönt statt satt |

> *Welcher richtig ist, ist Marcels Entscheidung — Demo bauen und zeigen.*
> Ich habe in dieser Sitzung zweimal gegen eine Annahme gebaut und beides
> zurückgenommen; ein dritter Anlauf auf eine ungeklärte Optikfrage wäre
> derselbe Fehler zum dritten Mal.

**Die Liste ist vollständig** — fünf Regler, fünf Mal ohne Wirkung im
Auslieferungszustand, einer (`Hero`) überhaupt nie. Was fehlt, ist die
Entscheidung (a) oder (b), nicht die Messung.

> **Der kleinste echte Teilschritt wäre `--dpuv-hero-card`:** ein Token
> ohne jeden Leser ist entweder ein fehlender Leser oder ein Regler, der
> ins Panel gehört und nicht ins Produkt. Auch das ist eine Entscheidung,
> aber eine viel kleinere.

---

#### N60.36 · Mietrecht im Reiter Miete — Marcels Modul (11.10.2026)

**Marcel:** *„Ich habe dir unter Dateien einen neuen Ordner Mietrecht
reingepackt … dass wir das im Tab Miete vielleicht oben. Wir haben ja dort
Pilot Mietpreisanalyse. Da mal abgleichen, was die hergibt und dann mal
schauen, was jetzt das Mietrecht hier ausgibt … alles zum Thema Mieten,
Mietrecht angeben, also alles, was wir wissen, mit Quellen und so."*

### Was im Paket steckt (ausgepackt und gelesen, nicht vermutet)

```
mietrecht-ort 1.3.0 · 26 Dateien · 3,7 MB
```

| Datei | was sie kann |
|---|---|
| `mietrecht-ort.js` | `ortsrecht(ort, stichtag)` → Kappung, Bremse, Sperrfrist; `einheiten(mfh, opts)` je Einheit |
| `ortsrecht.json` | **alle 16 Länder**, 838 Gemeinden, Verordnungen mit Quelle, Link und Ablaufdatum |
| `gemeinden.json` | amtliches Gemeindeverzeichnis, **10.943 Gemeinden** (Destatis GV-ISys) |
| `normen/*.json` | **amtlicher Wortlaut** von 7 BGB- und 5 GEG-Normen, mit Hash und Abrufdatum |
| `mietspiegel/*.json` | Bielefeld 2026, Detmold 2025, Bad Oeynhausen 2026 — mit Quelle **und Seite** |
| `energie-pflichten.js` | GEG-Pflichten je Objekt, `umlage559e(kosten_we, foerderung_we, wfl)` |
| `MODUL.json` | Version, Stand, **SHA-256 je Datei** |

### ⚠ Der wichtigste Befund: es spricht unser Format schon

Die Eingabe ist **`objekt._mfh.einheiten[]`** mit genau den Feldern
`mv_art`, `mv_beginn`, `mv_letzte_erhoehung`, `mv_naechste_anpassung`.

> **Das sind dieselben Felder, nach denen Marcel in N60.33 Punkt 3
> gefragt hat** („Mietverträge, also Vertragsart, Beginn und letzte
> Erhöhung"). Dort hatte ich gemessen: je Einheit vorhanden, auf
> Objektebene gesammelt, aber **von keinem Objekt gefüllt**. Das Modul
> erklärt, wofür sie da sind — und es meldet fehlende Vertragsdaten
> ausdrücklich unter `vertrag.fehlt`, *„nicht still angenommen"*.

Dieselbe Doktrin wie bei uns, bis in den Wortlaut: Entwürfe tragen
`entwurf: true` und **rechnen nicht**; nicht gelistete Gemeinden sind
`bekannt: false` statt stillschweigend „keine Verordnung"; ein eigener
Abschnitt **„Grenzen (bewusst)"** nennt fünf Dinge, die es NICHT kann.

### Die Gestaltung, auf die Marcel zeigt, gibt es schon

Er meint das Feld aus Tab Objekt, Stufe 3. Gemessen ist das
**`.oe-quellen`** (`style.css:38867`): Zeilen `.oe-qz` im Raster
`150px | Wert | Aktion`, Links in `var(--wl-b8932f, #b8932f)` — und
`.oe-qz.fehlt { color: #B8625C }`. **Das ist sein „leicht rötliches":**
rot wird, *was fehlt*, nicht die ganze Fläche. Gebaut in
`objekt-reiter.js:404`.

> Das Muster passt eins zu eins: Beschriftung, Wert, Quelle als Link,
> rot wo nichts da ist. Es muss nicht erfunden werden, nur gefüllt.

### ⚠ Marcels Frage: gehört das Heizungsgesetz zu Miete oder Investition?

**Meine Einschätzung: die Trennlinie ist nicht das Gesetz, sondern was
die Pflicht BEWEGT.**

| | Reiter | warum |
|---|---|---|
| § 35 oberste Geschossdecke | **Investition** | einmalige Ausgabe, ändert keine Miete |
| § 43 Bio-Treppe bei neuer Gas-/Ölheizung | **Investition** | Betriebskosten und Anschaffung |
| § 60b Heizungsprüfung ab 6 Wohnungen | **Investition** | Pflicht am Gebäude, Frist 30.09.2027 |
| §§ 80/87 Energieausweis | **Investition** | Pflicht beim Verkauf/Vermietung, keine Mietwirkung |
| **§ 559e BGB Umlage nach Heizungstausch** | **MIETE** | steht im **BGB**, nicht im GEG — es ist eine Mieterhöhung |
| § 559 Abs. 3a Kappung 2 €/m² unter 7 €/m² | **MIETE** | deckelt genau diese Erhöhung |
| Fernablesung bis 31.12.2026 (HeizkostenV) | **Miete** | Betriebskostenabrechnung |

> **Der Prüfstein ist der Paragraf, nicht das Thema.** § 559e steht im
> BGB zwischen den Mieterhöhungsvorschriften, obwohl ihn ein
> Heizungstausch auslöst. Wer nach Thema sortiert („Heizung = Technik =
> Investition"), zerreißt § 559 und § 559e, die zusammengehören.

**Vorschlag:** die GEG-Pflichten als Liste in **Investition** (sie kosten
Geld), die Umlagewirkung in **Miete** (sie ändert die Miete) — und in
beiden Reitern ein Verweis auf den anderen, damit niemand die Hälfte
sieht. Das ist zu entscheiden, nicht zu messen.

### ✓ Der Abgleich ist gefahren (11.10.2026) — am ECHTEN Objekt

Marcel hatte ihn verlangt: *„da mal abgleichen, was die hergibt und dann
mal schauen, was jetzt das Mietrecht hier ausgibt."*

Gefahren mit dem **echten Modul** (`node test.js` vorweg: **38 ok, 0
Fehler**) gegen ein **echtes Objekt** aus dem Staging-Bestand —
`DEMO-BI3`, Bielefeld 33719, 8 Einheiten.

#### Was das Mietrecht-Modul liefert

| | |
|---|---|
| Kappungsgrenze § 558 Abs. 3 | **15 %** |
| Mietpreisbremse § 556d | **ja, bis 31.12.2029** |
| Kündigungssperre § 577a | **8 Jahre**, 01.03.2025–28.02.2030 |
| Quellen am Ergebnis | 2, u. a. MietSchVO NRW |
| Erhöhung § 558 im Jahr | **5.784 €** |
| Neuvermietung / Umlage § 559 | 0 / 0 |

Je Einheit, Beispiel Nr. 1: `ist 640` → `ziel 703`, `pot558_m 63`.

#### ⚠ Und zwei Befunde, die den Wert heute begrenzen

**1 · `ohne_vertragsart: 8` — alle acht Einheiten.** Das Modul meldet je
Einheit `vertrag.fehlt: ["Vertragsart","Mietbeginn","letzte Erhöhung"]`.

> Das sind **genau die Felder aus N60.33 Punkt 3**, die ich dort als
> „vorhanden, aber von keinem Objekt gefüllt" gemessen hatte. Das Modul
> erklärt endlich, **wofür** sie da sind: ohne sie gibt es keine Frist
> und keinen Termin, nur die Obergrenze. Die 5.784 € stehen also ohne
> den Zeitpunkt, zu dem man sie verlangen darf.

**2 · Der Mietspiegel greift nicht — wegen uns, nicht wegen ihm.**
`MietrechtOrt.mietspiegel('Bielefeld', {wfl, baujahr, lage})` kam leer
zurück. Ursache gemessen: **`baujahr` ist am Objekt `null`.**

> Bitter, weil Bielefeld der **einzige** Mietspiegel im Paket ist, der
> `belastbar: true` trägt. Das Objekt liegt in genau der Stadt, für die
> es eine gesicherte Matrix gäbe — und kann sie nicht nutzen, weil ein
> Pflichtfeld fehlt. *Kein Treffer heißt kein Wert; hier heißt es: kein
> Treffer wegen einer Lücke bei uns.*

#### Der eigentliche Abgleich: zwei Werkzeuge, zwei Fragen

| | Pilot-Mietpreisanalyse | mietrecht-ort |
|---|---|---|
| wo | `ki-miete.js` → `POST /api/v1/ai/ds2-suggest` | `einheiten()` lokal |
| Quelle | **KI-Schätzung** | Normen, Verordnungen, Mietspiegel |
| Ausgabe | `ds2_marktmiete`, `ds2_mietausfall`, je `{label, value}` | je Einheit Ziel, Potenzial, Fristen, Termine |
| Beleg am Wert | **keiner** | Quelle, Seite, Hash, Abrufdatum |
| beantwortet | **„Was zahlt der Markt?"** | **„Was ist erlaubt?"** |

> **Sie überschneiden sich nicht — sie widersprechen sich im Zweifel.**
> In einem Bremsengebiet kann die marktübliche Miete deutlich über dem
> liegen, was man verlangen DARF. Beide Zahlen nebeneinander sind der
> eigentliche Gewinn; eine davon wegzulassen macht die andere
> gefährlich.

**Damit ist Marcels Frage beantwortet:** nicht „welches ersetzt welches",
sondern *beide nebeneinander, und die Differenz ist die Aussage.*

### Was zuerst gemessen werden muss, bevor etwas gebaut wird

1. **Was gibt die Pilot-Mietpreisanalyse heute aus, und wo überschneidet
   sie sich mit `einheiten()`?** Marcel will den Abgleich; ohne ihn baut
   man zwei Anzeigen, die sich widersprechen können.
2. **Deckung der Mietspiegel:** drei Städte (Bielefeld, Detmold, Bad
   Oeynhausen), davon nur **Bielefeld** mit `belastbar: true`. Für alle
   anderen Orte gibt es keinen Mietspiegel im Paket — *kein Treffer heißt
   kein Wert*, und der Kunde bekommt den Weg zur Quelle.
3. **Lizenz der Mietspiegel-Tabellen — auf drei Zeilen eingedampft
   (11.10.2026 nachgesehen).** Jede Tabelle trägt `quelle: {url, seiten,
   abgerufen_am, lizenz}` — die Struktur für den Nachweis ist also da,
   es fehlt nur der Wert:

   | Mietspiegel | Art | Status laut Paket | Lizenz |
   |---|---|---|---|
   | Bielefeld 2026 | qualifiziert | gesichert (Textebene des PDF) | **nicht angegeben, § 5 UrhG zu prüfen** |
   | Detmold 2025 | qualifiziert | gesichert, Anwendungsbeispiel S. 15 bestanden | **nicht angegeben, § 5 UrhG zu prüfen** |
   | Bad Oeynhausen 2026 | einfach | **„zu prüfen … nicht für Berechnungen"** | nicht angegeben |

   > **Das ist dieselbe Frage wie beim Register** — und dort ist sie
   > beantwortet: genannt wird nur, was in *diesem* Bericht wirklich
   > steckt, und wo die Lizenz fehlt, lässt sich nicht entscheiden, ob
   > ein Vermerk nötig wäre. Vor der Anzeige im Kundenbericht zu klären,
   > nicht danach.

   **Bad Oeynhausen ist ohnehin gesperrt** — das Paket schreibt selbst
   „nicht für Berechnungen". Bleiben zwei Städte, beide mit demselben
   offenen Punkt. *Marcels Frage, nicht meine: er ist der
   DESAG-geprüfte Sachverständige und der Betreiber.*

   Das Paket sagt es selbst:
   *„Nutzungsbedingungen der Gemeinden nicht angegeben (§ 5 UrhG zu
   prüfen)."* Dieselbe Frage wie beim Register — **vor** der Anzeige im
   Kundenbericht zu klären, nicht danach.
4. **Wie kommt es ins Repo?** Das Paket sagt: *„wird daraus gebaut und
   nie von Hand geändert"* — Quelle der Wahrheit ist das
   Portfolio-Strategie-Modul. Also keine Kopie pflegen, sondern einen
   Einspielweg wie bei `tools/frontend-konstanten.mjs`.
5. **1,2 MB `gemeinden-daten.js` im Browser** ist kein Beiwerk. Entweder
   nachladen, wenn der Reiter geöffnet wird, oder serverseitig auflösen.

---

#### N60.38 · Welche Kartenstile das Aussehen „DealPilot“ verträgt — Rest: Auswahl einschränken

Standardkarte (`v2114`), Bordkarte (`v2115`) und Score-Kante (`v2116`) erledigt, s. Fertig. Offen:
- **Entscheidung Marcel offen (Geschmack, kein Defekt mehr):** Score-Kante und Bordkarte beim Aussehen „DealPilot“ nicht mehr anbieten? Dann braucht `objektkarten-stil.js` `data-ui-theme` als Eingabe, einen Neubau der heute einmal gebauten Liste (`data-gebaut`), einen zweiten Beobachter und einen neuen Fußtext („Wirkt in allen Ansichten“ wäre falsch); Regel je Paar Aussehen × Stil.
- **Ungemessen:** die Schienen-Fassung (`:7211`) trägt dieselbe Konstruktion wie die Bordkarte — auf einer Aktenmappen-Ansicht nachmessen.

---

#### N60.39 · Die Datenaufnahme-Karte über alle Geräte — Rest: Optikfrage 1440 px

Vier Befunde und der Stil „Zeile“ erledigt, s. Fertig. Offen: bei **1440 px** ist die Zeile **132 px** hoch (Vorgabe 78, bei 1920 px 80) — nichts abgeschnitten, die Leiste bricht eine Zeile mehr um. **Optikfrage am Entwurf, Entscheidung Marcel offen.**

---

#### N60.40 · Cockpit-Vollbild — Rest: Entscheidung Marcel

Stummel entfernt (`v2128`), s. Fertig. **Entscheidung Marcel offen:** soll das Cockpit ein Vollbild bekommen? (a) keins — `toggleSidebar()`, `dp-show` und `dp-dash-fullscreen` ausbauen (samt Regel `style.css:32836`); (b) Knopf 44 × 44 in der Cockpit-Kopfzeile; (c) nur per Tastatur. Für die Layouts hat Marcel den vergleichbaren Schalter entfernen lassen (`layout-varianten.css:1499`); ein echtes Vollbild müsste die 248-px-Schiene ausblenden.

---

#### N60.30 · Anbieter-Neutralität: die Regel steht in CLAUDE.md und wird nicht eingehalten

**CLAUDE.md:** *„Sprengnetter und PriceHubble nie namentlich nach außen —
„unabhängige Bewertungspartner". ImmoMetrica darf genannt werden."*

**Gefunden am 10.10.2026** vom Kerosin-Wächter, der die Regel jetzt
mitbewacht. Zwei Kundensätze in `quickcheck-app.html` sind in `v2097`
ersetzt. **Was bleibt, ist Marcels Entscheidung**, denn es sind drei
verschiedene Dinge:

| Art | Beispiel | meine Einschätzung |
|---|---|---|
| **Bezeichner** | `sprengnetter-client.js`, `avm-section.js`-Variablen, Prompt-Schlüssel in `openaiService.js` | **kein Verstoß** — darf so heißen |
| **Partner-Logos** | `landing/index.html:562` `alt="PriceHubble"`, `alt="Sprengnetter"` | **kein Verstoß** — eine Logo-Wand ist Marketing, keine Herkunftsangabe. Marcels Entscheidung |
| **Anzeige-Beschriftungen** | `quickcheck-app.html` Quellen-Chips (`name:'PriceHubble'`), `help.js:217/225` („Sprengnetter (aktiv)"), `tour-content.js:167`, `object-actions.js:1626` | **hier greift die Regel** |

> **Die dritte Gruppe hängt zusammen:** die Produkttour (`tour-content.js`)
> zeigt auf **Knöpfe**, und die `help.js`-Abschnitte erklären **genau**
> **diese Knöpfe**. Wer die Knöpfe umbenennt, muss Tour und Hilfe
> mitziehen — und umgekehrt ergibt es keinen Sinn, die Hilfe zu
> anonymisieren, während der Knopf den Namen trägt.
>
> **Ich habe nichts davon still umbenannt.** Welche Anbieter der Kunde
> namentlich sieht, ist eine Marken- und Vertragsfrage (manche Verträge
> verlangen die Nennung, andere verbieten sie). Gemessen ist der Umfang:
> **rund 60 Anzeige-Stellen**, der Rest Bezeichner.

**Zu entscheiden:** anonymisieren (Knöpfe, Chips, Hilfe, Tour zusammen)
oder die Regel in CLAUDE.md auf „nicht als Herkunft einer Zahl" schärfen.
Der Wächter läuft ab jetzt mit und hält den Stand fest.

#### N60.31 · `kerosin-confirm-lage.js` ist gebaut und nicht verdrahtet

**Gemessen am 10.10.2026:** die Datei wird von **keiner** HTML und
**keinem** JS geladen, ihre `kcl-`-Klassen kommen **nur in ihr selbst**
vor, und ihr Aufsatz auf `window.runKiLage` läuft nie.

Inhaltlich ist es ein **Bestätigungsfenster vor dem Verbrauch**: „Für die
KI-Lagebewertung wird Kontingent verbraucht: 1 Anfrage — Möchtest du
fortfahren?", mit einem Haken „Nicht mehr fragen".

> **Nicht gelöscht.** CLAUDE.md: `js/bmf-modal-v292.js` wurde einmal
> fälschlich als „Leiche" entfernt. Hier gilt dasselbe — und anders als
> dort ist der Inhalt offensichtlich nützlich: ein Kunde, der versehentlich
> Kontingent verbraucht, beschwert sich zu Recht.

**Zu entscheiden:** verdrahten (ein `<script>`-Eintrag plus Buster) oder
bewusst verwerfen. Ihre Texte sind in `v2097` schon richtiggestellt, falls
sie verdrahtet wird.

Marcel, 10.10.2026: *„ich sehe die ganze Zeit irgendwas mit Kerosin.
Das haben wir schon lange nicht mehr."*

**Der Nachfolgebegriff ist belegt, nicht geraten:** `config.js:238`
trägt die Überschrift *„v1176 · Kontingente statt Kerosin"*, die alten
Pakete darunter sind als *„STILLGELEGT v1183"* markiert. Es heißt
**Kontingent**, und die Einheit **„Liter" ist mit weggefallen.**

**GEMESSEN am 10.10.2026** (Kommentare abgezogen, Archiv und Entwürfe
ausgenommen): **77 Treffer im Nutztext, 24 Dateien.** Die teuersten
zuerst, weil der Kunde sie liest:

| Datei | Nutztext | was der Kunde sieht |
|---|---:|---|
| `backend/src/services/welcomeMail.js` | 9 | **die Willkommens-Mail** |
| `backend/templates/credit-pack-confirmation.html` | 4 | **die Kaufbestätigung** |
| `frontend/js/pricing-modal.js` | 12 | **das Preis-Fenster** |
| `backend/src/services/creditPacks.js` | 12 | Paketnamen im Backend |
| `frontend/js/config.js` | 4 | `kerosin_10/28/90/160`, `label: '10 Liter'` |
| `frontend/admin/js/admin-stats.js` | 3 | Admin-Auswertung |
| `frontend/js/kerosin-confirm-lage.js` | 3 | **die Datei heißt so** |
| `frontend/landing/assets/intro-kerosin.js` | 1 | **die Datei heißt so** |
| 16 weitere | je 1–3 | |

**Zwei Fallen bei der Abtragung:**

> **1 · Ein grep nach „Kerosin" findet nicht alles.** Die Einheit ist
> mitgefallen: **„Liter"**, `per_liter`, `gauge_*`, `Kurzstrecke`,
> `Interkontinental`. Das ist dieselbe Falle wie bei der Währung
> (`waehrung-steckt-in-der-einheit`) — **die Einheit steckt nicht im
> Begriff.** Also zusätzlich nach `liter`, `Strecke` und den
> Flugzeug-Zeichen suchen.
>
> **2 · Zwei Dateinamen tragen den Begriff.** Umbenennen heißt: jeden
> `script src`-Verweis und jeden Cache-Buster mitziehen. Billiger ist,
> die Datei zu lassen und nur den **Nutztext** darin zu ändern — der
> Dateiname steht in keiner Oberfläche.

> ### Nachgemessen: es waren 23, nicht 77 — und nur 6 erreichbar
>
> Der erste Zähler hat **Funktionsnamen und IDs mitgezählt**
> (`_kerosinStripHtml`, `_kerosinGauge`, `id="pm-kerosin-strip"`,
> `kerosin_10`). Präzise gemessen: **23 Stellen Anzeigetext in 11
> Dateien**, davon **6 erreichbar** — alle in `v2078` behoben:
> `neues-objekt-quellen.js`, `tour-content.js`, `credits.js` und
> **zweimal das Admin-Portal** (`admin-stats.js` zwei Kacheln,
> `admin/index.html` zwei Spaltentitel). Das Admin-Portal ist die
> wahrscheinliche Antwort auf Marcels *„die ganze Zeit"* — es sieht
> nur er.
>
> **Die restlichen 16 sind nachweislich unerreichbar**, nicht
> übersehen: `welcomeMail.js` (6) und `credit-pack-confirmation.html`
> (4) hängen am stillgelegten Kaufweg `creditPackWebhook.js`;
> `pricing-modal.js` filtert das Wort in Z. 169 sogar **aktiv heraus**
> und die Liter-Karten in `_kerosinCard` ruft niemand;
> `kerosin-confirm-lage.js` ist in keiner HTML eingebunden.
>
> **Ein Befund, der mehr wiegt als der Begriff:** jener Dialog
> kündigt *„Für die KI-Lagebewertung wird Kerosin verbraucht: 1 L"*
> an. Gemessen bucht `/ai/lage` **gar nichts** ab — `logExtract`
> mit dem Vermerk *„v1183: im Plan enthalten"*. Der Dialog hätte
> Nutzer von einer kostenlosen Funktion abgehalten. Er ist nicht
> eingebunden, also harmlos; `object-actions.js` hat dasselbe für
> sich in v1194 schon behoben.
>
> Nachmessen: `node tools/kerosin-reste-pruefen.mjs` — trennt
> Anzeigetext von Bezeichnern und nennt die Stellen je Datei.

**Was NICHT mitfallen darf:** die Luftfahrt-Bildsprache als Ganze.
Cockpit, Runway, Pre-Flight, QuickBoarding, Co-Pilot und Score-Dial
bleiben — abgeschafft ist nur **Kerosin als Name des Guthabens** und
die Liter-Rechnung darunter. `CLAUDE.md` führt „Kerosin (KI-Guthaben)"
noch als Markenbegriff und **gehört mit korrigiert**, sonst baut der
nächste Durchgang ihn wieder ein.

---

#### N60.32 · Der Quick-Check ignoriert das gewählte Design — und hat eigene Kontrastfehler

**Rest** (Messung und `v2100` s. Fertig):
- **Entscheidung Marcel offen:** soll der Quick-Check der gewählten Darstellung folgen (`ui-varianten.js`, `layout-varianten.js`, `karten-stil.js`, `objektkarten-stil.js` nachladen, dann ganze Matrix) oder bewusst eigene Fassung? Gemessen 25.10.2026: `quickcheck-app.html` lädt die Varianten weiter nicht.
- Quick-Check-Kontraste (eigenes Dokument, `style.css` nicht geladen): Gold auf Gold k 1,68, `button.btn.primary` 2,53, `span.hint` 3,06. 7-px-Text im Boarding-Pass `#qb-bp` bewusst nicht angefasst.
- Marktbericht: goldene Textfarben (`#E8CC7A` 1,42/1,53, `#C9A84C` 1,97) im `data-mb-theme=„light“`-Block nach dem Weg aus N60.29 (Weg a/c) mitziehen.
- **Entscheidung Marcel offen:** Warnfarbe `#e8b84f` (k 1,84 auf Weiß) — abdunkeln würde sie zu Oliv.

#### N60.25 · Drei tote Gutschrift-Pfade (Texte erledigt, s. Fertig)

- `routes/admin.js:1088-1094` und `aiCreditsService.addBonus()` schreiben `bonus_credits` — die Spalte ist seit v1183 stillgelegt, `consumeArt`/`getStatus` lesen sie nicht: eine Admin-Gutschrift erzeugt **kein nutzbares Guthaben**. Am 25.10.2026 steht der INSERT noch in `admin.js:1089`.
- `services/creditPackWebhook.js:78-85` bucht ebenfalls auf `bonus_credits`, erreichbar über `POST /credits/checkout` mit einer Nicht-Bewertungs-SKU — ein Kauf über eine Alt-SKU wäre bezahlt und ohne Wirkung.

---

#### N60.27 · BFH IX R 7/12 — fachliche Frage (Zitat entfernt, s. Fertig)

**Entscheidung Marcel offen:** Ist IX R 7/12 für Schadensabschläge auf die RND einschlägig? Wenn ja: mit geprüftem Leitsatz an der Stelle zitieren, die es trägt (Zulässigkeit, nicht Höhe). Wenn nein: die Abschläge bleiben Modellansatz und brauchen einen Modellvermerk, sobald sie in einem Gutachten erscheinen (§ 10 ImmoWertV).

---

#### N60.28 · Die Rechtsform der aufnehmenden Gesellschaft fehlt im Export (Server-Teil erledigt, s. Fertig)

- `portfolioExport.js` `halterFuer()` liefert für eine Mandanten-ID weiter `rechtsform: null` mit dem Vermerk „liegt im localStorage“ — der Vermerk ist seit `v2212a` überholt. Zu tun: Block `mandanten` neben `objekte` (Name, `rechtsform`, `rfLabel`, `isCorp`) aus `user_settings.mandanten`, `daten.halter` verweist darauf; keine zweite Fassung von `sphaere()`.
- Danach `lexikon.strukturen` und `docs/api-einrichtung.md` nachziehen.
- Betreiberform von DealPilot (Einzelunternehmen) nicht mit der Rechtsform eines Mandanten vermischen.

---

#### N60.18 · Der Soll/Ist-Abgleich muss bankfähig werden — und erklären
Marcel, 10.10.2026: *„Ich finde, du hast das auch schon gut gemacht bei
der Pilotanalyse mit dem Soll-Ist-Abgleich. Was aber vielleicht auch
geil wäre, wäre Steuer. … Das muss halt bankfähig sein."*

**Der Reiter gibt es seit `v2043` (N60.12). Er zeigt eine Tabelle. Was
fehlt, ist der Satz dazu** — und mehrere Kennzahlen, die ein Banker
zuerst sucht.

**(1) Was zusätzlich in den Vergleich gehört**

| Kennzahl | warum Marcel sie nennt |
|---|---|
| **Gesamtwerbungskosten / Verlust** | „die Gesamtwerbungskosten, die wir dort haben, also Verlust und allem" |
| **Cashflow VOR Steuer** | „den normalen Cashflow mit rein" — bisher steht dort nur der nach Steuer |
| **IRR** | „dass er was sagen kann zum IRR" |
| **Break-Even** | „ob das dann tatsächlich gepasst hat … solche Fehler sind dann schon entscheidend" |
| **Mietentwicklung** | „ob wir dort im Kurs sind, ob das passt, also ob wir unsere Ziele auch erreichen" |

> **Vor dem Bauen die Liste vervollständigen:** *„Geh da noch mal alles
> durch, was du hast, was noch in die Soll-Ist-Vergleich rein kann."*
> Also erst alle vorhandenen Kennzahlen auflisten und je eine
> Entscheidung treffen — nicht die fünf oben abarbeiten und aufhören.

**(2) Der Text ist der eigentliche Auftrag**

Nicht nur Zahlen gegenüberstellen, sondern **begründen** — in beide
Richtungen:

- **unter Plan:** was fehlt, und was wir tun müssten, um das Ziel noch
  zu erreichen
- **über Plan:** was wir besser gemacht haben, wo mehr herauszuholen war

*„damit wir sowas auch begründen können. Das muss halt bankfähig
sein."* Länge: ein paar Sätze, nicht immer sechs oder sieben — *„was
das beschreibt"*.

**(3) Testobjekte, ausdrücklich verlangt**

*„da kannst du auch mal ein paar Objekte anlegen oder bestehende
Objekte anpassen mit Mehrfamilienhäusern und wo du eine Mietentwicklung
machst … der Ankauf irgendwie drei Jahre vorher"*

- ein **MFH mit Mietentwicklung**, Ankauf-Stand rund **drei Jahre**
  zurück
- **eines, das nach Plan läuft** — der Text muss das auch sagen dürfen
- **eines, das NICHT nach Plan läuft**
- je ein Beispiel, wo der **Break-Even passt und wo nicht**

> **Warum Testobjekte zum Auftrag gehören und nicht zur Kür:** ein
> Abgleichstext, der nur an einem Objekt gesehen wurde, kennt nur
> dessen Fall. „Alles nach Plan" und „wir hängen hinterher" sind zwei
> verschiedene Texte, und der zweite ist der schwierigere.

**Was dafür schon steht:** `ankauf.js` (eingefrorener Stand, neun
Kennzahlen, `abweichung()`), der Reiter *Soll/Ist-Abgleich*, die
Abweichungstafel im Objekt (`v2034`) und die Mietentwicklung mit
Herkunft. **Die Kennzahlen liegen also vor — es fehlt die Auswertung
und ihre Sprache.**

---

#### N60.13 · Export je Objekt und PDF-Wege (Portfolio-Export und Excel erledigt, s. Fertig)

- **Entscheidung Marcel offen:** welche Spalten Investment-PDF und Bankexport tragen sollen.
- Die Exporte JE OBJEKT (PDF, Bankexport, xlsx/docx, `pdf-import`, `voice-import`) tragen die neuen Felder noch nicht (Liste „Was durch muss“ in der Git-Fassung vom 09.10.2026).
- Lücken: BMF-Detailrechnung bleibt im Modal (nur `geb_ant` kommt zurück); Wohnungen reisen nur zusammengefasst zum Piloten.
- Prüfstrecke je Objektart (kommt der Wert an?), Einstieg `tools/feld-waechter.mjs`.
- **Abnahme Marcel:** er bekommt die Dateien und sagt, ob er damit arbeiten kann.

---

#### N60.14 · VPI-Rechner für Indexmietverträge — Empfehlung liegt vor
Marcel: „bei den Index-Mietverträgen haben wir da irgendwie die
Möglichkeit, wenn wir Angaben gemacht haben zum Objekt, den VPI-Rechner
mit zu verknüpfen? Also macht das Sinn?"

**Ja, und es ist sogar die einzige Art, eine Indexmiete ehrlich zu
rechnen.** § 557b BGB knüpft an den Verbraucherpreisindex für
Deutschland (Destatis, Basis 2020 = 100). Die zulässige Erhöhung ist

```
neue Miete = alte Miete × (Index_heute / Index_bei_letzter_Anpassung)
```

Seit `v2025` steht an beiden Stellen dran, dass die hinterlegte Höhe eine
**Annahme** ist. Ein VPI-Bezug macht aus der Annahme eine Rechnung —
rückwirkend sogar eine exakte.

**Empfehlung: die Indexreihe in die Datenbank, nicht live abfragen.**
- Es sind zwölf Zahlen im Jahr, einmal jährlich nachzutragen — dieselbe
  Pflege wie beim Register.
- Eine Laufzeitabhängigkeit von einem fremden Dienst bricht genau dann,
  wenn jemand einen Bericht erzeugt. `FALLEN.md` führt dafür schon den
  Notnagel, der einen dauerhaft kaputten Abruf verdeckt.
- **Die Reihe trägt einen Stichtag je Monat.** Genau hier sind der
  Baupreisindex (`1.91` als Konstante) und die GND schon zweimal
  danebengegangen: eine Zahl ohne Stichtagsbezug rechnet für einen
  Stichtag in der Vergangenheit zwangsläufig falsch, und nichts
  widerspricht.

**Was es braucht:** eine Tabelle `vpi_monat (jahr, monat, index, basis,
quelle, abgerufen_am)`, ein Feld je Mietvertrag für den Monat der letzten
Anpassung (steht als `mv_letzte_erhoehung` schon da), und die Rechnung in
`mietentwicklung.js` statt des angenommenen Prozentsatzes. Die
Kennzeichnung aus `v2025` bleibt, wechselt aber den Text: aus „Annahme"
wird „VPI-gerechnet, Stand <Monat>".

**Vor dem Bauen zu klären (Bewertungsfrage, gehört Marcel):** viele
Verträge erlauben die Anpassung erst ab einer Mindestveränderung oder
nach frühestens zwölf Monaten (§ 557b Abs. 2). Ob DealPilot das aus dem
Vertrag mitführt oder pauschal jährlich rechnet, ist eine fachliche
Entscheidung, keine technische.

---

#### N60.15 · Die geführte Eingabe ist überladen — Rest (Erledigtes s. Fertig)

- Punkt 3: Tonfrage steht allein, aber als `.vi-rf-wozu`-Kasten **in** der Begrüßungsblase statt als eigene Frage.
- Punkt 5 (mehr Platz für Felder und Verlauf) nicht als erledigt ausgewiesen.
- Vorhandene Daten werden erkannt (✓), aber nicht angesagt: `vorTxt` bleibt leer, `_rfVorbefuellt` liefert ein leeres Objekt — Ursache nicht gemessen.
- Im Lauf folgen je Antwort weiter zwei bis drei Co-Blasen.
- Prüfstrecke: Marktpreisindikation, tiefere Stufe, Kombinatorik nicht durchgespielt; Kontraste, Touch, Bildschirmtastatur und Höhen über 757 px ungeprüft.

---

#### N60.17 · Responsive-Durchgang der ganzen App — Rest (Werkzeug und erste Durchgänge s. Fertig)

- Marktbericht mit echt abgerufenem Bericht und `#genProgress` nur als Gerüst geprüft.
- `GERAETE` in `messkabine.html` ohne 320 und 1920 px (Stand 12.10.2026).
- Touch-Gesten, Bildschirmtastatur, Tastaturnavigation, Querformat, 2560 px, Höhen über 757 px.
- Übrige Punkte des Master-Prompts: Anmeldung/Registrierung, Upload-Flächen, Lade-/Fehler-/Leerzustände, Diagramme, Kanban, Einstellungen, Dialoge.
- 25 Breakpoints: zusammengehörige Paare auf dieselbe Grenze legen, wenn eine Datei ohnehin angefasst wird.

#### N60.29 · Kontrast-Rest nach `v2101d` (Umsetzung s. Fertig)

- Beinahe-Treffer für eine weitere Abdunklungsrunde: 115× `rgb(113,108,102)` bei 3,78, 9× Gold 3,20, 9× Grün 3,01–3,08, 4× Rot 3,69–4,18, eine Stelle `div.v` bei 2,29.
- `.kc.tg .sc` / `.kc.tr .sc` (große Score-Zahl, `.kc-flat` bei 7,5 px) erst messen.

---

### N59 · Lageklassen der Bestandsobjekte (08.10.2026) — Rest: Marcel trägt ein

- Von 21 Objekten trägt keines eine Lageklasse (gemessen 08.10.2026). A/B/C ist nicht ableitbar und verschiebt den Zielkaufpreis — **Entscheidung Marcel offen**: die 20 echten Objekte in der Übersicht zuordnen. Erledigtes s. Fertig.

### N58 · Marktbericht — Rest aus Marcels Meldung (08.10.2026)

- Meldung „Objektdaten übernommen" samt goldener Feldliste besser gliedern (Marcel: „in Gold mit einem I dahinter, nicht so schön").
- `.mbrep-head`/`.mbrep-body` in `marktbericht-app/index.html`: Schmalregeln auf Klassen, die das Markup nicht führt (am 25.10.2026 noch 2 Treffer in index.html, 0 in app.js).
- Lageklassen der Bestandsobjekte: siehe N59.
Erledigtes s. Fertig.

### N56 · ImmoMetrica — Rest (08.10.2026)

- **Rangfolge für LEERE Objekte** (Marktbericht > Exposé > ImmoMetrica > Geführte Eingabe/Sprache): `applyImmometrica()` schreibt an `_merged` vorbei direkt in die Felder, heute gewinnt der Letzte. ImmoMetrica über `addRow()` mit Rang führen.
- Feldabgleich gegen `https://www.immometrica.com/searchapi/v1/`: welche Felder lesen wir nicht, welche gibt es nicht mehr (nicht belegt).
Erledigtes s. Fertig.

### N55 · ⚠ Eine korrigierte Quell-URL erzeugt eine ZWEITE Zeile (08.10.2026)

**Gemessen, nicht vermutet — und zwar an einem Schaden, den ich selbst erzeugt habe.**

In `v1983` habe ich bei den zwei Essener Sachwertfaktoren den `quelle_url` korrigiert:
der alte Portal-Link gibt **403**, die BORIS-PDF **200**, und nur sie trägt den
Lizenzblock. Nach dem Säen standen **vier** Zeilen in `mb.param_modell` statt zwei:

```
ezfh  lizenz=NULL            https://gmb.gutachterausschuss-essen.de/gmb_10900_2026/
ezfh  lizenz=dl-de/zero-2-0  https://www.boris.nrw.de/borisfachdaten/gmb/2026/GMB_…pdf
rmh   lizenz=NULL            https://gmb.gutachterausschuss-essen.de/gmb_10900_2026/
rmh   lizenz=dl-de/zero-2-0  https://www.boris.nrw.de/borisfachdaten/gmb/2026/GMB_…pdf
```

**Die Ursache steht im Upsert-Schlüssel.** Er lautet

```
land_code | ags | kennzahl | zweig | berichtsjahr | quelle_url
```

Die URL ist Teil des Schlüssels. Wer sie korrigiert, trifft also nicht mehr dieselbe
Zeile — die Saat **fügt eine neue hinzu und lässt die alte stehen**. Die alte Zeile
kommt in keiner Saatdatei mehr vor, wird von keiner Prüfung erwähnt und ist von außen
nicht zu sehen.

> **Warum das teuer ist:** welche der beiden Zeilen ein Bericht erwischt, ist Zufall.
> Erwischt er die alte, zitiert er eine Quelle, die 403 gibt, und **behauptet dabei
> keine Lizenz** — genau das, was die Doktrin verbietet. Der Fehler ist dabei lautlos:
> es fehlt nichts, es steht etwas Falsches zu viel da. Und er trifft jede
> Linkkorrektur, also genau die Pflege, die das Register braucht.

**Sofort erledigt (nur Staging):** die zwei Waisen gelöscht, nach eigener Sicherung
(`/root/backups/mb-vor-essen-waisen-20261008-1034.sql.gz`, 3,4 MB, 40.014 Zeilen,
nachgesehen). Ein `DELETE` auf den alten Link traf genau 2 Zeilen.
Danach: 3.570 Sätze, Essen je Zweig **eine** Zeile mit Lizenz, und ohne Lizenz nur noch
die **zwei BY-Sperren ohne Wert** — eine Sperre braucht keine Lizenz, weil sie keinen
Wert trägt. **Damit führt jeder Wert im Register eine Lizenzangabe.**

**Zu tun (die Ursache, nicht der Fall):**
1. `register-saat.mjs` braucht einen **Aufräum-Lauf**: Zeilen, die zu keiner Saatdatei
   mehr gehören, benennen und auf Verlangen löschen. Heute gibt es dafür nur
   `--trocken` und `--nur=XX`.
2. Oder — besser — **die URL aus dem Upsert-Schlüssel nehmen** und stattdessen die
   `fundstelle` oder eine eigene Satzkennung führen. Die Quelle ist eine *Eigenschaft*
   des Satzes, nicht seine *Identität*: derselbe Wert desselben Ausschusses für dasselbe
   Berichtsjahr bleibt derselbe Satz, auch wenn das Amt seine Seite umzieht.
3. Bis dahin: **wer eine `quelle_url` ändert, prüft danach auf Doppelzeilen.** Der
   Prüfer `saat-pruefen.mjs` findet Dubletten nur *innerhalb* einer Datei, nicht in der
   Datenbank.

> Für Punkt 2 gilt die Gegenprobe: eine Schlüsseländerung lässt **alle** 3.570 Zeilen
> neu entstehen. Das gehört in einem Zug mit einem Aufräum-Lauf gemacht, sonst
> verdoppelt sich das Register einmal komplett.

---

### N54 · Der Saatprüfer: 49 Restbefunde, einer davon echt (08.10.2026)

**Vorgeschichte.** `node tools/saat-pruefen.mjs` **ohne Dateiargument prüfte null
Sätze und gab RC=0** — eine Zeile Ausgabe, und ich habe sie als „der neue Satz ist in
Ordnung" gelesen. Dasselbe Muster wie beim `gold-audit`, der mit relativem Pfad 6 statt
181 Dateien las. Behoben in **v1981c**: ohne Argument der ganze Registerordner, und die
**Deckung ist Teil des Befundes** (56 Dateien, 4.832 Sätze). Null geprüft ist jetzt RC=1.

Danach fiel Schicht für Schicht auf, und zwar in dieser Reihenfolge — **weil die
Fehlerliste je Datei bei 40 gekappt ist und die obere Schicht die untere verdeckt:**

| gefunden | Art | behoben in |
|---|---|---|
| 1.019 Sätze mit `gaa_name: null` | **echt** — der Ausschuss stand im Nachbarfeld `quellenvermerk` | v1981d |
| 17 Sätze ohne Lizenzangabe | **echt** — nachgeerntet und selbst nachgemessen | v1983 |
| 129 Sätze „beleg ohne Seite/Fundstelle" | **Schein** — eine CSV-Ausleitung hat keine Seitenzahl | v1983a |
| 17 Sätze „ags nicht 5- oder 8-stellig" | **Schein** — der Landesschlüssel ist zweistellig (12 = BB) | v1983b |

> **Zweimal derselbe Fehler am selben Wächter.** `v1975` hatte schon einmal
> Scheinbefunde an genau dieser Belege-Zeile behoben (Belege als String statt als
> Objekt, sechs von acht Befunden waren keine), und die Lehre stand als Kommentar
> daneben: *„Ein Wächter, der auf RICHTIGE Daten rot wird, ist so schädlich wie einer,
> der auf falsche grün wird: man lernt, ihn zu ignorieren."* Genau das war eingetreten —
> ich habe nach `fehlt` gegrept, 0 Treffer gelesen und **„0 Befunde" gemeldet, während
> 129 Zeilen dastanden.** Mein Suchmuster kannte die Meldung nicht, die ich nicht
> erwartet hatte.

**Stand jetzt: RC=1 mit 49 Restbefunden, aufgeschlüsselt — und nur die erste Gruppe
ist ein Datenfehler:**

| Anzahl | Datei | Befund | Urteil |
|---|---|---|---|
| **24** | `swf-nw-2026-block2.json` | `fundstelle` ist **leer** | **echt.** Ein Beleg ohne jede Ortsangabe. Nachzutragen, wenn die Datei ohnehin angefasst wird — die Seite steht nur im Quell-PDF |
| 18 | `lzs-st-th-sh-ni-2025.json` | „Dokument ohne Zahlenangabe, siehe `warum_kein_wert`" | Schein. Das sind **Sperren** ohne Wert; eine Seitenangabe gibt es dort nicht zu holen |
| 5 | `ost.json` | „Sachwertfaktortabelle nebst zugehöriger Schätzfunktion" | Schein. Eine benannte Tabelle ist eine Fundstelle, auch ohne Ziffer |
| 2 | `ost.json` | „Abschnitt I … Ortstabelle" | Schein. Römische Zahl |

**Zu tun:**
1. Die **24 leeren Fundstellen** in `swf-nw-2026-block2.json` nachtragen (aus dem
   Quell-PDF je Ausschuss die Kapitelangabe).
2. Dann die Regel schärfen, damit der Wächter wieder RC=0 erreichen **kann**: Sperren
   (`vollstaendig: false`) von der Fundstellen-Pflicht ausnehmen — dort ist die
   Abwesenheit der Wert — und eine benannte Tabelle oder einen römisch nummerierten
   Abschnitt als Ortsangabe zulassen.
3. **Die Kappung bei 40 Befunden je Datei abschaffen oder beziffern.** Sie hat die
   `ags`-Schicht verborgen, bis die Lizenz-Schicht weg war. Mindestens muss dastehen,
   wie viele nicht gezeigt werden — das tut sie heute nur, wenn mehr als 40 kommen.

> **Der Grundsatz dahinter:** ein Wächter, der dauerhaft rot ist, wird nicht gelesen.
> Entweder sind die 24 nachgetragen oder die Regel ist richtig — ein RC=1, das man
> „kennt", ist derselbe stille Rückfall wie ein RC=0, das nichts geprüft hat.

---

### N52 · Grunderwerbsteuer nach Adresse (08.10.2026) — Rest

- Hinweis am Feld auch bei Übersteuerung („amtlich wäre 6,5 % (NRW), du rechnest mit 3,5 %") — nicht nachgemessen.
Erledigtes s. Fertig.

### N53 · Einstellungen und Formatierungen durchgehen (08.10.2026)

**Marcels Liste.** Die Felder liegen in `frontend/js/investment-profile.js`
(Abschnitt „Standardwerte", `settings.js:1172`: „Vorgaben, die in jede Kalkulation
einfliessen"). Gemessene Feld-Ids in Klammern.

| Punkt | Befund |
|---|---|
| **Grünes Icon bei „DealPilot Score"** | noch nicht lokalisiert — Marcel: „gibt es noch bei Deal Pilot Score oben ein Icon, das ist irgendwie noch grün" |
| **Mindest-Cashflow / Monat** (`ip_min_cashflow_vor_st`) | Hinweis sagt nur „vor Steuer" — wie der Wert in Score und Ampel eingeht, steht nirgends |
| **Farbliche Marker** | Marcel: „diese Werte erscheinen ab V3-60-77 als farbliche Marker. Ich glaube, das interessiert den Kunden nicht." Die Zeichenfolge `V3-60-77` ist im Code **nicht** gefunden — am Bildschirm nachsehen, was er gesehen hat |
| **A/B/C-Lagen** (v1956, `lageklasse`) | taucht in den Standardwerten **nicht** auf. Die Zielrenditen (A 3,5 / B 5,0 / C 7,0) liegen in `lage-profil.js`, getrennt von diesem Abschnitt — zwei Orte für dieselbe Sorte Vorgabe |
| **Marktzins gegen eigenen Zins** (`ip_zins_margin`) | der Hinweis sagt bereits „nur bei indikativem Zins (eigener Zinssatz übersteuert)". Marcels Wunsch: eine **Checkbox** „Indikative Marktzinsen übernehmen" statt eines Hinweises, den man lesen muss |
| **LTV-Schwelle** (`ip_max_ltv`) | Hinweis nur „Beleihungsauslauf" — keine Erklärung, was beim Überschreiten passiert |
| **Bewirtschaftung** (`ip_bwk_ul_pct_default`, `ip_bwk_anteil_default`) | umlagefähig „typisch 15–20 %", nicht umlagefähig „typisch 15–22 %" — beide als % der NKM |
| **Hausgeld-Annahme** (`ip_hausgeld_sel`, `ip_hausgeld_pct`) | Marcel: „Eigentlich setzt sich ja das Hausgeld aus den beiden Zahlen zusammen. Daher finde ich das komisch." Der Hinweis sagt schon „Fallback — nur wenn keine Wohnfläche vorliegt (sonst Wohnflächen-Schätzung)". **Zu prüfen: wird es bei gesetzter Wohnfläche doppelt gezählt?** |
| **Grenzsteuersatz** (`ip_grenzsteuersatz`) | Hinweis nur „für Steuer-Modul". Er hängt mit Mandanten → Privat → bearbeiten zusammen und kann sich dort ändern — welcher gewinnt, steht nirgends |

**Zu tun:** jeden Punkt am Bildschirm messen (Kontrast, Beschriftung, Hinweis), die
Doppelungen auflösen (Lage-Zielrenditen, Hausgeld), und je Feld einen Satz, der sagt
**wohin der Wert fließt** — nicht nur was er ist.

> **Die Checkbox ist der beste Teil des Auftrags:** „Indikative Marktzinsen übernehmen"
> macht aus einer Regel, die man im Hinweistext findet, eine Entscheidung, die man sieht.

---

### N49e · `rnd-styles.css`: 78 von 111 Klassen ohne Schreiber (08.10.2026)

**Der Befund ist größer als N49 (e) behauptete.** Dort stand „`.rnd-result*` (17×),
`.rnd-method*` (7×), `.rnd-afa*` (5×)". Gemessen über alle js- und html-Dateien unter
`frontend/` sind es:

```
1.494  Zeilen in frontend/css/rnd-styles.css
  111  rnd-Klassen insgesamt
   33  haben einen Schreiber
   78  haben KEINEN
  706  Zeilen fielen bei einem Probelauf weg (rund 47 Prozent der Datei)
```

**Die Regel ist fast ein Präfix, aber nur fast.** Alle 33 lebenden Klassen heißen
`rnd-wiz-*` — es ist die Oberfläche des Wizards. Die 78 toten gehören zur in **v1968**
gelöschten `rnd-ui.js` (`rnd-root`, `rnd-card`, `rnd-btn`, `rnd-mod-*`, `rnd-ampel*`,
`rnd-afa*`, `rnd-methods-table`, `rnd-gate*`, `rnd-vorteil*` …) und zum in **v1970**
entfernten Ergebnis-Bildschirm.

> **Ein Präfix-Lauf wäre falsch:** `rnd-wiz-result` lebt, aber
> `rnd-wiz-result-hero`, `-grid`, `-card`, `-card-label`, `-card-value`, `-card-unit`
> sind tot; `rnd-wiz-full` und `rnd-wiz-spreizung` ebenfalls. Es muss je KLASSENNAME
> gemessen werden, nicht je Präfix.

> **Und je Klassenname, nicht per grep auf das Präfix:** `deal-action.js` enthält
> `rnd-result-modal` — eine ELEMENT-ID. Ein grep nach „rnd-result" hält damit die
> ganze `.rnd-result-hero*`-Familie für lebend, obwohl keine einzige dieser Klassen
> geschrieben wird.

**Warum das nicht am 08.10.2026 mitgemacht wurde:** 706 Zeilen aus dem Stylesheet einer
**lebenden** Oberfläche zu schneiden ist kein Nebenbei-Schritt. Ein Probelauf lief, und
der eigene Prüfer meldete, dass die Entfernung unvollständig war (eine tote Klasse stand
danach noch als Regelkopf) — also war die Schnittlogik selbst nicht fertig. Abgebrochen,
nichts geschrieben.

**Zu tun, in dieser Reihenfolge:**
1. **Vorher** den Wizard in allen neun Schritten im Browser messen und festhalten:
   Geometrie je Schritt, Farben der Knöpfe, die Fortschrittsleiste. Ohne Vorher-Bild ist
   nachher nicht entscheidbar, ob etwas fehlt.
2. Je Klassenname messen, welche Datei sie schreibt (nicht je Präfix, nicht per grep auf
   die ID).
3. Nur Regeln entfernen, deren Selektoren **ausschließlich** tote Klassen nennen.
   `@media`-Blöcke nie als Ganzes.
4. Klammertiefe verfolgen, nicht Paare zählen — ein zitiertes `*/` im Kommentar zerlegt
   die Datei, und eine Bilanz findet das nie.
5. Nachher dieselbe Messung und gegenhalten.

> **Nebenbefund, mit v1974 erledigt:** `frontend/css/marktbewertung-card.css` war
> **nicht** die reine Dublette, die N49 (c) beschrieb. Sie trug einen eigenen Block
> `#dp-mb-host .dpmb-*` (v541, „Karte volle Breite im Objekt-Tab") und ein hartes
> Gold-Literal, wo die benutzte Fassung `var(--wl-e8c766, …)` führt. Der Block war
> gleichwohl unerreichbar: `#dp-mb-host` gibt es nur in der Hauptapp, die `dpmb-*`-
> Klassen schreibt nur `marktbericht-app/marktbewertung-card.js`, und dort gibt es
> kein `#dp-mb-host`. `dealpilot-mb-qc.js:226` sagt es selbst: „v832c: alte
> dp-mb-host-Tacho-Karte deaktiviert". Beide Dateien sind raus.

---

### N50 · Vergleichsfaktoren — Rest (08.10.2026)

- **Berlin ETW**: Entscheidungsbäume, Endknoten geerntet, Split-Schwellen nicht — mit Rasterizer (`pdftoppm`/Ghostscript) auflösbar.
- Korrekturen `gebaeudestellung`/`bauzustand` werden nicht geliefert (`korrekturen_offen`) — Zuordnung zu `haustyp`/`ds2_zustand` ist eine Entscheidung über amtliche Klassen (**Entscheidung Marcel offen**), Anzeige fehlt.
- Weitere Länder: Augsburg (50 €), Landesbericht Saarland (75 €).
- Drei Rücknahmen am Register: `quellen_links.js:716-723` (falscher Herausgeber SL), zwei Aussagen in `verfuegbarkeit-sl.json`.
Erledigtes s. Fertig.

### N48 · Angebotspreis als Vergleichswert (08.10.2026) — Rest

- Angebotsbasis anbieterneutral in den Quellennachweis („Angebotsdaten aus Immobilienportalen, Median €/m², N Angebote, Stand …") — am 25.10.2026 in `CrossCheckService.js` nicht gefunden.
Erledigtes s. Fertig.

### N49 · Altlasten RND — Rest (08.10.2026)

- **(b)** `marktbericht/frontend/` nur zusammen mit dem Dienst entfernen (`Dockerfile`, `server.js:15-33`, `score-ketten-pruefen.mjs`).
- **(d)** `calcVogels`, `calcRoss`, `calcParabel` in `rnd-calc.js` werden weiter in `calcAll` gerechnet (25.10.2026 noch vorhanden), Abnehmer sind seit v1970 weg.
- **(e)** toter CSS-Block → N49e.
Erledigtes s. Fertig.

### N46 · Punkt-Dezimalzahlen — Rest (07.10.2026)

- Die 25 Objekte tragen noch falsch gerechnete `_kpis_*`-Schnappschüsse aus früheren Läufen; ein Lauf über den Bestand wäre ehrlicher als aufs nächste Speichern zu warten.
- Prüfen, ob derselbe Umwandler anderswo steht (`backend/src/`, Bot-Pfad) — nicht belegt.
Erledigtes s. Fertig.

### N45 · Datenaufnahme — kosmetischer Rest (07.10.2026)

- Grüner Ring der Lampe: `border-color` greift nicht, `box-shadow` derselben Regel schon — unerklärt.
- `span.bp "BOARDING PASS"` mit `font-size:0` im DOM und `bordkarte`-Selektoren in `datenaufnahme.css` — gehört zu N49e.
Erledigtes s. Fertig.

### N44 · Stufe 3 (Wertermittlung ImmoWertV) am echten Objekt nachsehen (07.10.2026)

Marcel am 07.10.2026, wörtlich ins Backlog gegeben:

> „wir müssen nochmal bei mehreren Objekten die Stufe 3 Wertermittlung auslösen und schauen was
> passiert im Tab Objekt. Wird das PDF dann erzeugt? Wo steht der Verkehrswert? Geben wir vorher
> an, welche Stufe wir genau bei der Stufe 3 erreichen können? Also haben wir alle Werte für eine
> vollständige ImmoWertV-Verkehrswertberechnung oder fehlt uns etwas? Das könnten wir mit der
> Datenbank abgleichen. Das ist wichtig, dass wir schauen, was dort passiert. Irgendwie muss der
> Kunde das ja sehen."

**Der Kern ist nicht „funktioniert es", sondern „WAS BEKOMMT DER KUNDE ZU SEHEN".** Er hat nach
einer Analyse zwei Zahlen aus zwei Verfahren:

> „er hat bei der Analyse ja einen vollständigen Marktbericht mit Marktpreisindikation UND den
> Verkehrswert, und **die Wahrheit wird wohl dazwischen liegen**."

Das ist die eigentliche Aufgabe: die beiden Zahlen nebeneinanderstellen und die Spanne erklären,
statt eine davon zu behaupten.

**Zu messen, Objekt für Objekt (mehrere, nicht eines):**

1. **Stufe 3 auslösen** und beobachten, was im Reiter Objekt geschieht. Kein Rückschluss aus dem
   Code — der Lauf am echten Objekt.
2. **Wird das PDF erzeugt?** Wo landet es, ist es erreichbar, trägt es den Rechenweg?
3. **Wo steht der Verkehrswert** nach dem Lauf? In welchem Feld, an welcher Stelle sichtbar?
4. **Vollständigkeit VORHER ansagen.** Bevor Stufe 3 läuft, muss dastehen, welche Tiefe damit
   überhaupt erreichbar ist: liegen alle Pflichtangaben für eine vollständige
   ImmoWertV-Verkehrswertermittlung vor, oder fehlt etwas? **Gegen die Datenbank abgleichen**
   (Registerdatensatz: Liegenschaftszinssatz, Sachwertfaktor, GND, Baupreisindex, BWK-Modell).
5. **Begründung in die Pilot-Analyse** übernehmen.
6. **Marktbericht immer ins Objektwissen.**

> **Warum Punkt 4 der wichtigste ist:** CLAUDE.md sagt „Kein Verfahren rechnet halb" und „Wo die
> Quelle endet, endet die Rechnung". Eine Stufe 3, die startet und erst hinterher merkt, dass ihr
> die Hälfte fehlt, verkauft dem Kunden eine Tiefe, die es nicht gibt — und Stufe 3 kostet. Die
> Ansage gehört VOR den Abruf, nicht in die Fehlermeldung danach.

#### N44-BEFUND · Am 07.10.2026 gegen die Datenbank gemessen

Marcel: „das könnten wir mit der Datenbank abgleichen." Gemacht — `dealpilot-mb-db`,
`mb.market_reports`, **156 Berichte**, nur gelesen.

**Die Frage „haben wir alle Werte für eine vollständige ImmoWertV-Verkehrswertermittlung"
ist damit beantwortet: nein, und zwar in der großen Mehrheit nicht.**

```
156  Berichte insgesamt
115  tragen einen cross_check mit Ertrags- und Sachwert-Zweig

 95  Ertragswertverfahren laeuft                      61 %
 46  Sachwertverfahren laeuft                         29 %
  3  davon MARKTANGEPASST (mit Sachwertfaktor)         2 %   <-- der Kern
 32  nur vorlaeufiger Sachwert, ohne Marktanpassung
  5  Bodenwert fehlt ganz
  0  amtlicher Vergleichsfaktor nach § 20 ImmoWertV    0 %

  0  Schluessel "verkehrswert" - den gibt es im cross_check NICHT
```

> **In 3 von 156 Berichten ist der Sachwert marktangepasst.** Alles andere ist eine
> Herstellungskostenrechnung — die Berichte sagen das selbst: „Ausgewiesen ist der vorläufige
> Sachwert ohne Marktanpassung — das ist eine Herstellungskostenrechnung, kein Marktwert."

**Und jeder einzelne der 115 trägt diesen Satz:**

> „Vereinfachtes Sachwert-/Ertragswertverfahren nach ImmoWertV-Logik als
> Plausibilitäts-Quercheck. **Indikativ, kein Gutachten n. § 194 BauGB.**"

**Die häufigsten Lücken, gezählt über die `notes`:**

| Berichte | Lücke |
|---:|---|
| 115 | „indikativ, kein Gutachten" — ausnahmslos |
| 95 | Gesamtnutzungsdauer aus einer **nicht gegen Anlage 1 ImmoWertV verifizierten** Tabelle |
| 65 | „Sachwert nicht ausgewiesen" — das Verfahren rechnet gar nicht |
| 46 | kein Immobilienrichtwert beschlossen (Vergleichswert stützt sich auf **Angebotspreise**) |
| 34 | kein Sachwertfaktor verfügbar |
| 25 | Grundstück erheblich größer als das Richtwertgrundstück, § 41 **nicht angewandt** |
| 24 | BWK-Ansätze nicht gegen Anlage 3 verifiziert |
| 17 | Restnutzungsdauer nach Anlage 2 — mittlerer Modernisierungsgrad |
| 7 | Sachwertfaktor 1,0 angesetzt → **keine** Marktanpassung |

**Das PDF entsteht im Browser**, nicht auf dem Server: `frontend/marktbericht-app/app.js` mit
jsPDF. Es wird **nicht gespeichert** — wer es später wieder braucht, muss den Bericht erneut
öffnen.

**Wo der Verkehrswert steht: nirgends.** Es gibt keinen Schlüssel `verkehrswert`. Vorhanden
sind `sachwert.value_eur`, der Ertragswert-Zweig und die Marktpreisindikation
(`market_value.estimated` mit Spanne) — **drei Zahlen, aus denen niemand automatisch einen
Verkehrswert macht.** Genau das ist Marcels Punkt: „er hat die Marktpreisindikation UND den
Verkehrswert, und die Wahrheit wird wohl dazwischen liegen."

**Was daraus folgt — die Arbeit, nicht mehr die Messung:**

1. **Die Vollständigkeits-Ansage VOR den Abruf.** Alle Angaben dafür liegen schon vor: ob ein
   Sachwertfaktor im Register steht, ob ein Immobilienrichtwert beschlossen ist, ob eine GND
   als Zahl hinterlegt ist. Heute erfährt der Kunde es erst **danach**, aus den `notes` — und
   Stufe 3 kostet.
2. **Die Spanne zeigen statt einer Zahl.** Marktpreisindikation und Sachwert nebeneinander, mit
   dem Abstand dazwischen und der Begründung, warum er so groß ist.
3. **Die Begründung in die Pilot-Analyse**, der Marktbericht ins Objektwissen.

> **Noch nicht gemessen, weil es Geld kostet:** ein echter Stufe-3-Abruf an mehreren Objekten
> und was dabei im Reiter Objekt passiert. Das braucht Marcels Freigabe — die Daten oben
> stammen aus bereits bezahlten Läufen.

---

**Bekannter Anknüpfungspunkt:** der Sammelweg `marktbericht_preis_alle` prüft bereits PLZ/Ort,
Objektart und Wohnfläche je Objekt und meldet `fehlende_angaben` — der Weg für ein EINZELNES
Objekt tut das nicht (gemessen am 07.10.2026). Dieselbe Prüfung existiert also schon, nur auf dem
selteneren Pfad.

---

## → NEU und OBERSTE PRIORITÄT: Der Reiter Objekt wird neu geordnet (04.10.2026)

Marcel am 04.10.2026, abends. Sieben Punkte, von ihm selbst ins Backlog
gegeben: *„Kannst du ins backlog schreiben und dann abarbeiten wenn du die
anderen sachen ausgiebig gemacht hast."*

Der Kern ist **N4** — alles andere hängt davon ab oder ist klein.

---

### N3 (04.10.) · Gemarkung aus BORIS mitfüllen — Rest

- Die BORIS-Antwort trägt Gemarkungsnummer und -name (siehe `boris-liefert-die-gemarkung`); das Feld beim Bodenrichtwert-Abruf mitfüllen — nicht belegt. Erledigtes s. Fertig.

### N4 (04.10.) · Reiter Objekt — Rest

- **N4-P5** — GeoMap-Filter (Zimmer, Grundstück, Heizung): erst messen, ob die Vergleichsmenge nicht zu klein wird.
Erledigtes s. Fertig.

### N6b · Der zweite Geldweg im Browser-Co-Piloten — offen

- Die Zustimmung im Browser ist rein clientseitig (`copilot-aenderungen.js`); der geprüfte Geldweg des Telegram-Agenten (`darfKosten` + Angebot, v1821) gilt dort nicht. Browser-Chat über dieselben Werkzeuge mit Stufe `kostet` führen. Erledigtes (N6) s. Fertig.

### N7 · Pilot-Analyse — Rest

- Sechs Objekte des Testkontos trugen byte-identisch dieselbe Analyse (Gohliser Str. Leipzig sprach von Bielefeld). Wie die Kopien entstanden, ist offen: `storage.js` beim Duplizieren und bei Adressänderung auf `ai_analysis` prüfen. Erledigtes s. Fertig.

### N43 · Diagramme auslesen — Marcels Entscheidung steht aus (06.10.2026)

Marcel: „zur ernte. koennen wir die diagramme auslesen und daraus ernten?"

**Die Antwort ist teils ja, teils nein — und die Trennung läuft nicht zwischen den Dokumenten,
sondern zwischen den Kennzahlen.** Gemessen mit `pdfimages -list` je Seite:

```
Bodensee  Zinssatz 7.1-7.4  (Balken)     0 Bildobjekte   VEKTOR, Labels als Text
Bodensee  Zinssatz 7.5-7.7  (Streuung)   0 Bildobjekte   Vektor, aber OHNE Labels
Bodensee  Sachwertfaktor 8.1-8.5         4-6 je Seite    RASTER, 3637 x 3002 px
Blumberg  alle Diagramme                 1596 x 1006     RASTER, 0 Textzahlen
```

**Der entscheidende Punkt, und er korrigiert meine eigene Fragestellung:** die Datenlabels sind
**exakter Text im PDF**, keine gezeichneten Balkenhöhen. Die Zahl wird also **gelesen, nicht
geschätzt**. Die Geometrie leistet nur die Zuordnung — welche Zahl zu welcher Wohnungsklasse und
zu welcher Reihe (Maximum / gewogenes Mittel / Minimum) gehört. Beides steht ebenfalls als Text da.

> Ich hatte als Prüfkriterium „die Rückrechnung muss die Nachkommastelle treffen" vorgegeben.
> **Das wäre der falsche Test gewesen** und hätte die Methode zu Unrecht verworfen: Excel setzt
> das Label mit festem Abstand ÜBER den Balken, die Rückrechnung weicht deshalb immer ab (3,81
> gedruckt gegen 4,14 gerechnet = 10 pt Versatz). Das richtige Kriterium ist, **ob der Versatz
> über das Diagramm konstant ist** — gemessen ±0,04 Einheiten.

**Die Rückrechnung bleibt trotzdem wertvoll, als Wächter.** Sie hat einen Fehler des Auslesers
gefangen: zwei Diagramme in einer Achsenspalte ergaben Abweichungen von ±2,5 statt ±0,27. Eine
falsche Zuordnung wird rot, eine richtige grün.

**Sicherheitsabstand, über alle 90 Labels:** engster Abstand zweier Labels in einer Kategorie
27,1 pt, größter Labelversatz 11,7 pt → **Faktor 2,3**. Kategorien liegen 73,2 pt auseinander,
also nie verwechselbar. Achsen-Linearität über alle Ticks: Abweichung 0,002 Einheiten.

**Deckung: 22 Diagrammflächen gemessen, 8 lesbar** (Bodensee Zinssatz, Seiten 33–36).

**Was der Ertrag wäre:** 90 Einzelwerte = **30 gewogene Mittel**, jedes mit Spanne, für
Friedrichshafen · Immenstaad/Kressbronn/Langenargen · Eriskirch/Meckenbeuren/Neukirch/Tettnang ·
Neubau Gesamtgebiet. Modellvermerke stehen vollständig als Text: Bewirtschaftung pauschal 18 %,
Miete nach Mietpreisspiegel, Verkaufsjahr 2024, Wohnfläche nach WoFlV.

> **Und genau hier greift die Oberursel-Lehre zwingend:** derselbe Teilmarkt ist in ZWEI
> GND-Varianten veröffentlicht (70 und 80), und sie unterscheiden sich um bis zu 0,5
> Prozentpunkte — Klasse „2-4 WE": 1,76 bei GND 70 gegen 2,29 bei GND 80. Ohne `gnd_jahre` als
> ZAHL im Satz wäre nicht entscheidbar, welcher Wert gilt.

**MARCELS ENTSCHEIDUNG, drei Punkte:**

1. **Rang der Angabe.** Der Zahlenwert ist die gedruckte Angabe des Ausschusses. Die ZUORDNUNG zu
   Klasse und Reihe ist eine Schlussfolgerung aus dem Layout, abgesichert mit Faktor 2,3 und einem
   Wächter. Hat das den Rang einer amtlichen Angabe?
2. **Was geerntet würde, ist eine Verteilung**, kein Einzelwert. Gewogenes Mittel als Ansatz, die
   Spanne als Modellvermerk — oder gar nicht?
3. **Die 7.5–7.7-Gleichungen bleiben draußen**, R² 0,019 bis 0,183. Dort gibt es auch keine
   Labels, also keinen zweiten Weg.

**Unabhängig davon bleibt ein zweiter Blocker:** die acht Gemeinden des Ausschusses stehen nicht
mit Gemeindeschlüssel im Register, und die Kreisebene wäre falsch, weil Überlingen zu einem
ANDEREN Ausschuss gehört. Die Schlüssel kommen aus einer belastbaren Quelle oder gar nicht.

### N42 · Quick-Check: Bewertungsbox im Browser abnehmen (06.10.2026)

Der Telegram-Weg ist fertig und gegengemessen: `objekt_schnellblick` liefert Deal-Score, Stufe,
Empfehlung, Einschätzung und die fünf Teilnoten; Score und Kennzahlen stimmen über fünf Objekte
auf die Nachkommastelle mit den Werten überein, die der Browser geschrieben hat.

**Was NICHT nachgewiesen ist: der Klick-Durchlauf im Quick-Check der App.** Belegt ist:

```
qc-heuristik.js geladen          ja, VOR quick-check.js (richtige Reihenfolge)
window.QcHeuristik               object · einschaetzung, empfehlung, zielKaufpreis,
                                 bewerten, SCHWELLE
Probe empfehlung(score 77 …)     KAUFEN · Begruendung · ziel_kp 180.000
                                 — wortgleich zur Bot-Ausgabe
Identitaetspruefung (Agent)      2520 Faelle, null Abweichungen
```

**Nicht belegt:** dass die Box nach einem echten Rechenlauf im Browser auch erscheint. Drei
Anläufe mit von Hand gefüllten Feldern haben sie nicht erzeugt — ich kenne die Pflichtfelder des
Quick-Checks nicht und habe aufgehört zu raten.

> **Ein Werkzeug, dessen Eingaben ich nicht kenne, bediene ich nicht blind.** Drei Versuche mit
> geratenen Feldern beweisen nichts — weder dass es geht, noch dass es nicht geht.

**Dabei gemessen, als eigener Punkt:** der Quick-Check der App läuft in einem eigenen Rahmen
(`quickcheck-app.html`), und dort ist `qc-heuristik.js` NICHT geladen — der Rahmen lädt nur
`dscr-engine`, `deal-kpis`, `score-tiers` und `dealscore`. Die Bewertungsbox gehört zu
`quick-check.js` im Hauptdokument. **Ob beide Wege dieselbe Bewertung zeigen, ist offen.** Siehe
[[iframe-erbt-nichts]].

**Für Marcel:** einmal durchklicken, 30 Sekunden. Zeigt die Box unten Einschätzung und
Kaufempfehlung?

### N35 · Heute/Aktenmappe — Rest (06.10.2026)

- Kopf auf dem Handy 93 px gegen 57 px am Schreibtisch — kompakter? **Entscheidung Marcel offen.**
- Marke fehlt auf dem Handy in der Aktenmappe (stand in der entfernten Schiene) — klein in die Kopfzeile? **Entscheidung Marcel offen.**
- Kanzlei und Tower auf 390 px in derselben Tiefe nachprüfen.
Erledigtes s. Fertig.

### N34 · Steuer/Bewirtschaftung — Rest (06.10.2026)

- `kontofuehrung` 8 € und `porto` 5 € stehen auf 0 — nicht von Marcel entschieden: **Entscheidung Marcel offen** (abnehmen oder zurücknehmen).
- `dashboard.js:482` und `quick-check-tab.js:87` rufen `DealKpis.compute()` ohne `bwk_nul_st`; der Telegram-Bot gibt das Feld noch nicht mit.
- Alte `steuer_snapshot`s (12 von 20) und fehlende neue Kennzahlen erneuern sich erst beim Öffnen.
- `Tax.calcImmoResult`/`calculateForObject` und der Quick-Check-UI-Weg ohne Aufrufer — weg, wenn ohnehin angefasst.
Erledigtes s. Fertig.

### N30 · Ernte Linie 7 (TH/ST/SN/MV) und die Aurich-Korrektur — v1886–v1887a, auf Prod

**Marcel entscheidet:** Lizenz Sachsen-Anhalt ist ungeklärt (45 neue Sätze tragen „ungeklärt, vor
Kundeneinsatz klären") — **und das Register widerspricht sich**: `swf-st.json` führt 28 Sätze als
„frei zugänglich". Eine Mail ans LVermGeo klärt 73 Sätze auf einmal. **MV-Sachwertfaktoren stehen
unter einer Lizenz, die es nicht gibt** (`swf-mv.json`: „Wiedergabe mit Quellenangabe", gemessen
verlangen MSE und VR eine Genehmigung) — Genehmigung einholen oder sechs Sätze zurückziehen.
**Dresden und Leipzig (64 Sätze)** stehen im Register, obwohl ihre Lizenz eine Erlaubnis verlangt.
Sachsen: fünf Ausschüsse brauchen nur einen Brief, sechs kosten 60–167 €.

### N31 · Linie 8 (NI/SH/RP/SL) liegt ungesät — Entscheidung über 280 Sperren

> **Gemessen am 06.10.2026, und es verkleinert die Frage:** die beiden Dateien sind **je Gebiet**
> gebaut (RP 35 Gebiete × 4 Zweige × 2 Kennzahlen = 280, SL 6 × 4 × 2 = 48), weil eine Sperre mit
> `zweig: "alle"` von `zweigWaehlen()` **nicht getroffen wird, sobald der Aufrufer eine Objektart
> nennt** — sie erreicht den Nutzer dann nicht. Eine Zusammenfassung „je Land" ginge deshalb
> **nur für den Liegenschaftszinssatz, nicht für den Sachwertfaktor**: dort filtert
> `EBENE_GESPERRT` die Landesebene heraus, bevor `unvollstaendig()` greift, und die Sperre wäre
> unsichtbar. **Die Entscheidung lautet also nicht „je Gebiet oder je Land", sondern: beim
> Zinssatz zusammenfassen, ja oder nein.** Der Generator liegt bereit und erzeugt beide Formen in
> Minuten.


411 Sätze im Arbeitsbaum, 16 Werte (Hameln-Hannover, Sulingen-Verden; darunter Spezialobjekte wie
Altenpflegeheim und Wochenendhaus), 395 Sperren. 280 davon sagen dasselbe: RP und SL sind
kostenpflichtig und genehmigungspflichtig. **Frage:** je Gebiet eine Sperre (so wie geliefert) oder
eine je Land? Dazu aus demselben Lauf: Otterndorf-Resthöfe 2024 → 2026 fortschreiben? Ostfriesische
Ferienwohnungen auf Gemeindeebene ernten (Inseln sind eigene Gemeinden)?

### N32 · ⚠ OFFEN im Kern — nachgemessen 12.10.2026, die Zahl ist gewachsen

> `gutachterausschuss.js:430-443` (`unvollstaendig()`) liest **nur**
> `unvollstaendig_grund`. `warum_kein_wert` kommt in der ganzen Datei
> **nicht vor** — weder gesetzt noch gelesen noch weitergegeben.
>
> Am Registerbestand gezählt (alle 62 Dateien geparst):
>
> ```
>   1.393 Saetze tragen warum_kein_wert, alle mit vollstaendig=false
>      33 davon tragen es OHNE unvollstaendig_grund
>          -> ihre Begruendung faellt still auf den Boden
>     109 Saetze tragen umgekehrt nur unvollstaendig_grund
> ```
>
> *(N32 nannte 34 von 86 — derselbe Befund, der Bestand ist gewachsen.)*
>
> **Ein zweiter Kanal funktioniert:** `quellen_links.js:474` gibt
> `warum_kein_wert` aus einer **handgeführten** Liste aus, und die
> Marktbericht-Ansicht zeigt es (`app.js:782`, `:884`, `:4215`). Der Text
> erreicht den Nutzer also — aber nur, wenn jemand ihn dort eingetragen
> hat. Der aus dem **Registersatz** erreicht ihn nicht.

**Der ursprüngliche Text:**

### N32 · Befunde am Rechenkern aus den Ernteläufen (05.10.2026)

**`warum_kein_wert` erreicht den Nutzer nicht:** `gutachterausschuss.js:438` liest
`unvollstaendig_grund`; von 86 Altsperren tragen 34 nur das andere Feld — ihre Begründung fällt
still auf den Boden. **Sperren mit `zweig:"alle"` sind unerreichbar**, sobald der Aufrufer eine
Objektart nennt (betrifft die SH-Zinssperren und Northeim). **`EBENE_GESPERRT` filtert auch
Sperren** — eine Landes-Sperre für den Sachwertfaktor kann es nicht geben. **Die Prüfstrecke
stürzt ab**, sobald ein Sperrsatz mit `formel: null` in der Datei liegt, und sie liest nur
`belege[0]`. **`formelwerk` kennt der Auswerter nicht** (Hamburg komplett, Magdeburg, Kiel) —
Auswerter in Arbeit.

### N29 · Aktenmappe Handy — Rest

- Ansehen, ob dasselbe Muster Aktionsblock und Nutzerblock betrifft (dort sind die Schienen-Regeln nach `[data-stellung]` gefiltert und nicht geklont). Bei Änderung an den Schienen-Regeln den Generator erneut laufen lassen. Erledigtes s. Fertig.

### N26 · Endabnahme Handy — Rest zum Bewerten

- Heute-Kopf bei A+ mit Objekt 117 px (Zähler-Pille rutscht in eigene Zeile); Investor-Band in der Schublade bei aktiver Karte kontrastarm; Panel-Text „In der Kanzlei tauschen Navigation und Aktionen" veraltet. Erledigtes s. Fertig.

### N28 · Ernte Linie 6 (BB regional 86 Werte, BE/HB Sperren) auf Staging und Prod — v1884

**Marcel entscheidet:** Bremen Vollbericht (50 €) kaufen und Genehmigung einholen (CC BY-NC-ND)
oder Sperre belassen; Bremerhaven Vollbericht bestellen; Sätze mit ≤ 5 Kauffällen (Barnim ETW WM,
Frankfurt MFH, Prignitz EFH, LDS WGH, Oberhavel ETW WM mit Minimum −1,81) als Stufe A ausliefern?
Berlin ETW/EFH: Vergleichsfaktoren als eigene Kennzahl ernten?
**Technisch offen:** OGA-Landessätze in lzs-bb.json unerreichbar (Zweige mfh_bu/we_wm passen zu
keiner ART_RANG-Zeile) → auf `mfh_lage_berliner_umland` umziehen; Resolver Gemeinde → Raumkategorie
(`lage`) fehlt; `liegenschaftszinssatz()` ruft findeZweig ohne `lage`.

### N27 · Ernte NRW Block 5 (26) auf Staging und Prod — Marcel entscheidet

Arnsberg/Lippstadt: log-Funktionen ohne Gültigkeitsspanne im Bericht (rechnen überall) —
Spanne aus Stichprobe als Sperre oder „Anwender würdigt"? Gütersloh 2026 (Nachtrag bereit, zwei
2025-Sätze aus Block 2 ersetzen; vorher prüfen, was `gutachterausschuss.js` bei zwei Jahrgängen
tut). Olpe `berichtsjahr 2025` bei 2026-Quelle korrigieren? Velbert nur als Tabelle (Formel im
PDF als Symbolschrift). Bergisch Gladbach braucht `baujahr_fiktiv` (Verzweigung liest Baujahr).

### N24 · Handy/Tablet — Rest zum Bewerten (nicht dringend)

- Marktbericht-Ansicht auf dem Handy ohne eigenen Zurück-Knopf; Reiterleiste zeigt am Desktop-Kabinen-Bildschirm einen Scrollbalken. Erledigtes s. Fertig.

### N25 · Ernte 05.10.2026 — NRW Faktoren Block 3 (47) + Block 4 Kreise (30) + Kassel 2026, auf Staging und Prod

**Marcel entscheidet:** Rheine rhdhh (Beispiel 0,98 gegen Formel 0,9748) freigeben? Kassel 2024
neben 2026 — jüngstes Jahr bevorzugen oder 2024 streichen. **Nächste Blöcke:** Stadt Wesel
(GMB 29400), restliche NRW-Kreise, dann BY/BW-Ausschüsse mit Genehmigung. **Feldbrücke:** sieben
neue Eingabefelder (bodenwertanteil_prozent, bodenwert, sachwert_bauliche_anlagen,
ortsteil_einwohner, mietsituation, ortsteil, wohnlageklasse) fehlen in CrossCheckService →
diese Sätze antworten bis dahin `feld_fehlt`.

### N22 · Modul Portfolio-Strategie (05.10.2026) — angelegt v1880, hinter Feature-Schlüssel

Weg 2 (Marcels Wahl): im Repo, hinter `portfolio_strategie` (Migration 085, überall false;
Staging Partner-Plan an). Heute: Bestand mit Fristen (AP 7), AP-Liste, Tabelle für Läufe.
**Nächste Schritte:** volles Objekt je Zeile (Sanierungsquote, AfA-Reihe), Investorprofil (AP 9),
erste Versuchsreihe AP 6 mit vorab gesetzter Schwelle (< 2 % zum Referenzoptimum kleiner Bestände).

### N23 · Ernte 05.10.2026 — Rest

- Herford/Minden-Lübbecke werden von Hand-Modulen verdeckt (Register nie erreicht); Kreissätze decken Städte mit eigenem Ausschuss; Aachen ohne Soll; Kassel SWF 2026 nachernten; negative Zinssätze (Frankfurt) lehnt der Auswerter ab. Erledigtes s. Fertig.

### N20 · Aktenmappe Handy — Rest

- Die anderen Layouts (Kanzlei v2b, v3–v5) auf 390 px mit der Messkabine durchgehen; Marcels Blick aufs echte iPhone. Erledigtes s. Fertig.

### N21 · Forschungszulage: Stundennachweise (05.10.2026) — angelegt, Prüfung durch Marcel offen

`Forschungszulage/Stundennachweise/` + Generator. Marcel: Blätter prüfen,
Januar–April von Hand, Tage ohne Commit nachtragen, 40-h-Wochen kürzen,
unterschreiben; ab jetzt täglich fortschreiben.

### N18 · Steuer — Rest (05.10.2026)

- **Abnahme:** ein § 7b-Objekt auf Staging anlegen und Cashflow-Projektion Jahr 4 → 5 (Sonder-AfA fällt weg) gegen den Reiter Steuer halten.
- Fraglich: Soli/KiSt/Splitting, überlappende Steuerzeiträume, Sprach-Import 3 % (BWK 55 % und ein zvE in der Projektion mit N34/v1898 geschlossen).
Erledigtes s. Fertig.

### N17 · Ernte-Automatik — Rest (Stand unklar, am 25.10.2026 nicht nachgemessen)

- Nur NRW-LZS vollautomatisch; Vorschlag „Auto-Ernte-Vorschlag mit Freigabe" in 4 Stufen (10–17 Tage) — **Entscheidung Marcel offen** (Details Journal 37). Erledigtes s. Fertig.

### N16 · Rest (Daten, kein Code)

- Die Pilot-Analyse der Parkstr. 9 nennt die Westerfeldstraße 140 — neu laufen lassen. Erledigtes s. Fertig.

### N13 · Parkstr. 9 — Rest (05.10.2026)

- „KI-Lauf" statt „Stufe 2/3" in der Verkehrswert-Übernahme — siehe N12 (25.10.2026: `objekt-reiter.js:950` gibt weiter „KI-Lauf").
- Drei tote Quell-Links aus N12 prüfen.
Erledigtes s. Fertig.

### N12 · Gesamtdurchgang — Rest (04.10.2026)

- Verkehrswert-Übernahme nennt Berichte aus dem Dialog „KI-Lauf" statt „Stufe 2/3": die Stufe steht nicht in der History-Antwort (`/marktbericht/objects/history`) — aufnehmen (MB-Backend, Rebuild), `_stufeAus()` darauf lesen.
- Drei tote Quell-Links (Stand 04.10.): Remscheid GMB 2025 (gars.nrw, 404), Brandenburg GMB_LOS.pdf (404), Horb id=4870 (404). Register-Zahlen von damals sind überholt (s. CLAUDE.md, Stand 22.10.2026).
Erledigtes s. Fertig.

### N10 · Reiter Objekt — Rest

- Hilfetexte für die ~130 Felder ohne gepflegten Tooltip (heute Rückfall Beschriftung + Verwendung) — Redaktionsarbeit (Marcel/Fachlichkeit), kein Code. Erledigtes s. Fertig.

### N9 · BMF/RND — Rest (Abnahme)

- Vorbelegung bis Schritt 5/6 im Browser durchklicken; das erste Öffnen (Markup aus dem Netz) am echten Erstkontakt messen. Erledigtes s. Fertig.

---


## → NEU und OBERSTE PRIORITÄT: Der Copilot wird ein Agent (02.10.2026)

A-1 bis A-8 gebaut und durchgetestet (v1800–v1808), Erledigtes s. Fertig. Offen:

### A-9 · E-Mail- und Aufgabenabgleich (Punkt 8)

Der Agent gleicht gelesene, ungelesene und abgelegte Mails gegen offene Aufgaben ab, ordnet sie Objekt und Vorgang zu, legt sie ab, erledigt die Aufgabe und schreibt einen Vermerk („Erledigt am … aufgrund der E-Mail von …, Betreff: …, vom …“).

**BLOCKIERT:** Es gibt keine Mail-Anbindung — eigener Bau (Zugang, Ablagestruktur, Aufgabenmodell). Siehe G1 (Google Drive).

---


## → NEU: Telegram-Bot als zweiter Zugang zur App (01.10.2026)

Bot gebaut (v1791–v1798: eigener Bot je Kunde, Webhook, Einmal-Code, Auskunft, Anlage, Sprachnachricht), Erledigtes s. Fertig. Offen bleibt nur G1:

### G1 · Google Drive — **entfällt (Marcel 04.11.2026: „Google Drive und Cloud-Anbindung nehmen wir raus“)**. Konzept bleibt in docs/cloud-anbindung-google-drive.md, Datei-Ablage v3162 bleibt abgeschaltet.

Marcel ausdrücklich: *„Das wäre aber ein extra Thema."* Was die Anleitung und
`bau-cockpit/lib/drive.js` (101 Zeilen) dazu hergeben, steht fest:

- OAuth 2.0, Client-Typ **Desktop-App**, Einmal-Anmeldung über
  `http://127.0.0.1:53682/callback`, Scope `…/auth/drive`,
  `access_type=offline` **und** `prompt=consent` — ohne beides kommt **kein**
  Refresh-Token.
- Das Bau-Cockpit führt **mehrere Konten**: Token je Konto in
  `data/google-accounts/<email>.json`, aktives Konto in `data/google-active.json`.
- `supportsAllDrives=true` bei jedem Aufruf, sonst fehlen geteilte Ablagen.
- **`invalid_grant` nach 7 Tagen**, solange die App im Testmodus steht.

**Für DealPilot ist das ein Server-Betrieb**, also Client-Typ
„Webanwendung" mit `GOOGLE_REDIRECT_URI` — nicht der Desktop-Weg der
Anleitung. Das gehört beim Angehen gemessen, nicht übernommen.

---

## → ERNTE: Stand und nächste Schritte (01.10.2026)

> **Stand nach v1768b, in der Datenbank nachgemessen:** 2.573 Zeilen,
> 14 Länder, 8 Kennzahlen, kein Satz ohne Link. **Zehn Länder führen einen
> Liegenschaftszinssatz** (Beginn der vorigen Sitzung: sechs, drei davon
> mit einem Alibi-Satz). Neu in v1768: MV 4 Zins / 10 SWF, TH 2 Zins,
> BE 7 Zins.
>
> **Bremen und Saarland sind nachweislich zu, nicht unbearbeitet.**
> Bremen führt gar keine Sachwertfaktoren (der Ausschuss schreibt, er sei
> personell nicht dazu in der Lage) und seine Zinssätze stehen nur im
> 50-€-Vollbericht. Für das Saarland ist die Quelle gefunden, aber jede
> Wiedergabe braucht die Genehmigung des Herausgebers.
>
> **Der nächstgrößte Gewinn ist Rostock:** Werte vorhanden und
> maschinenlesbar, nur genehmigungspflichtig — das hängt an einer Mail,
> nicht an Arbeit.

### E2 · `modellansaetze` ist nur zu 58,8 % gefüllt — OFFEN, wichtig (Stand unklar, am 25.10.2026 nicht nachgemessen)

Gemessen über alle 2.515 Sätze des Dateiregisters:

```
Pflichtfelder (land_code, ags, ebene, gebiet_name, kennzahl,
  zweig, formel, belege, stufe, berichtsjahr, modellversion)   100 %
geltungsbereich                                               94,4 %
modellansaetze                                                58,8 %   ←
fallzahl                                                      55,7 %
korrekturen                                                    1,8 %   (nur wo nötig)
```

> **Das ist die Stelle, an der still falsch gerechnet wird.** Führt ein
> Ausschuss eine abweichende Gesamtnutzungsdauer oder einen eigenen
> Baupreisindex und steht die Zahl nur im Fließtext statt in
> `modellansaetze`, rechnet das System mit der Konstanten — und nichts
> widerspricht. Derselbe Befund wie bei Oberursel (GND 70) am 14.09.2026.

### E3 · Wo weiter geerntet werden kann — die Landkarte

Aus `connectors/opendata/laender-registry.js` gelesen:

| Status | Länder |
|---|---|
| **produktiv** | NRW |
| **adresse-bekannt** (Quelle da, nicht geerntet) | NI · BE · BB · MV · SN · ST · HE · RP · SH · HH |
| **gesperrt** | BW · TH |
| **nur Landesebene** | BY |
| **Lücke** (keine Quelle gefunden) | **HB · SL** |

### E4 · Rheinland-Pfalz geprüft — Daten nicht frei verfügbar

Erster echter Ernteversuch am 01.10.2026, Befund:

```
LGMB-2025_Online_1_3.pdf     106 Seiten, 219.387 Zeichen, 0 leer
  „Sachwertfaktor"           nur S. 9 und 83 — Inhaltsverzeichnis, ESG-Text
  „Liegenschaftszins"        nur S. 9 und 93 — Rechtsgrundlage
  Der Dateiname sagt es: Online_1_3 = Kapitel 1 bis 3.
  Kapitel 4 trägt die Wertermittlungsdaten und ist NICHT frei.

Zwischenauswertung_Beschluss_SWF_LZ_LGMB2025_bf.pdf   8 S., 12.453 Z.
  Enthält Zu-/Abschläge auf die LGMB-2025-Werte, KEINE Absolutwerte.
  Stichtag 01.01.2025, 6 Marktsegmente, 352 Kauffälle.
  Aussage des Ausschusses: „keine bzw. nur gering signifikante
  Differenzen" — die Werte von 2024 gelten weiter.
```

**Daraus folgt für RP:** ohne das kostenpflichtige Kapitel 4 kein Wert. Das
ist genau der Fall, für den die Doktrin den Weg vorsieht — der Kunde bekommt
den zuständigen Ausschuss und den Link, mit dem Hinweis auf die Kosten.
Der Status im Register gehört von `adresse-bekannt` auf
`daten-kostenpflichtig` präzisiert.

### E5 · Es wird nichts automatisch geerntet — OFFEN (Stand unklar, am 25.10.2026 nicht nachgemessen)

```
mb.etl_runs      0 Einträge
mb.param_lauf    5 Läufe (2x NRW-Saat 12.08., 1x imbde 03.08., 2x v1751)
crontab          kein Eintrag
systemd-Timer    keiner
```

Eine jährliche Nachernte braucht einen Plan, sonst fängt sie jedes Mal bei
der Recherche an. **Das Werkzeug dafür steht jetzt:**
`tools/pdf-lies.mjs` liest PDF-Text mit pdf.js und nennt seine Deckung
(Seiten, Zeichen, leere Seiten) — ein Latin-1-Prüfer scheitert an
komprimierten CID-Strömen und liefert Buchstabensalat.

---

## → OFFEN aus dem 01.10.2026, nachmittags (Setup-Fenster und die Piloten)

U1–U8 und U8-R erledigt (v1749–v1776), s. Fertig. Offen:

#### U8-R · Greifen die Finanzierungsgrenzen WIRKLICH überall?

Gemessen ist nur ein Leser (die Ampel in `dealscore2-ui.js`). Marcel: „und die müssen überall greifen“ — zu prüfen, ob Empfehlungstexte, PDF-Ausgaben und der Co-Pilot dieselbe Schwelle verwenden oder eigene Konstanten führen.

---


## → NEU: Die beiden Piloten sollen sprechen können (01.10.2026)

V1–V7 gebaut (v1760–v1769c), Erledigtes s. Fertig. Offen:

- **V3/V5/V7 · Abnahme:** je ein echter Sprechlauf gegen ein belegtes Feld (sagt er, was drinsteht?), gegen ein leeres, und einer mit Blick auf die Kostenansage.
- **V6 · Prod:** `tools/mb-uid-zuordnen.mjs` muss auf Prod eigens laufen (prüft die Eindeutigkeit dort neu) — nicht belegt, ob das beim Prod-Rollout geschehen ist. Die 21 Zeilen ohne Kennung bleiben bewusst stehen.

---


## → OFFEN aus dem 01.10.2026 (Rundgang, Erstanmeldung, BMF-Ausgabe)

Marcels Durchgang am 01.10.2026. **Reihenfolge wie von ihm genannt.**
Zwei Punkte sind beim Aufschreiben schon gefallen (T3, T4) — sie stehen
trotzdem hier, damit die Abnahme nachvollziehbar bleibt.

### T1 · Die Tour in jeder Ansicht — Rest (Hänger behoben v1774/v1779/v1780, s. Fertig)

- **Schritt 24 (Stress-Test, Tab `s6`):** Spot liegt außerhalb — `_applySubHl` scrollt 420 ms nach dem Spot ein zweites Mal für das Unterziel. Vermutete Lösung: Unterziel schon beim ersten Scrollen berücksichtigen (eigener Umbau; v1781 und v1782 zurückgenommen).
- **B1:** Spot der Quick-Boarding-Schritte 4–6 war 2.216 px hoch bei 988 px Fenster (Unterziel gegen Container) — seit v1779 nicht eigens nachgemessen.
- **Schritt 37 und 38** erreicht kein Zweig in der Standardansicht.
- **Kanzlei und Tower** nie vollständig mit dem Läufer gemessen (Prüferproblem); seit v2154 klappt die Tour dort die Schiene auf.

### T4 · Demo-Objekt für die Tour vorhalten — Rest: Abnahme (Bau s. Fertig)

**BLOCKIERT:** Abnahme des Pfads „Nutzer hat KEIN Objekt“ — am Konto mit 17 Objekten nicht herstellbar (`_ensureObjectLoaded` kehrt vorher an `#hdr-obj` zurück). Gehört an einem frischen Konto abgenommen.

### T7 · Erstanmeldung: Einstellungen müssen ankommen UND wiederfindbar sein

Marcel: „Das Ziel ist, dass wenn der Kunde sich anmeldet, die Einstellungen
vernünftig funktionieren, auch der erste Schritt vernünftig funktioniert,
dass er das Design auswählen kann, dass er die Grunddaten eingibt und dass
er später auch wiederfindet."

Das letzte Drittel ist der ungeprüfte Teil: **wiederfindet.** Jeder im Setup
gesetzte Wert muss an der Stelle stehen, an der der Nutzer ihn später sucht —
und zwar an der, die die App auch LIEST.

> **Am 01.10.2026 teuer gelernt:** das Setup schreibt nach
> `dp_investment_profile`, meine Sicherung lag auf `profil`. Zwei Schlüssel
> mit demselben Inhalt, 18 Felder beide — und nur einer wird gelesen. Beim
> Zurücklegen hätte das stillschweigend die falschen Werte zementiert.

### T8 · Kaufpreisaufteilung „Am Markt 18" gegen unsere rechnen — GEMESSEN, ENTSCHEIDUNG OFFEN

**Es sind zwei verschiedene Verfahren.** Marcels Dokument rechnet nach der
**umgekehrten Ertragswertmethode („Kaufpreisaufteilung nach Jacoby®")**,
zugelassen durch BFH-Urteil vom 20.09.2022, IX R 12/21. DealPilot rechnet die
**BMF-Arbeitshilfe** — gemessen in `bmf-modal.js:519-521` kennt das Modul
genau drei Wege: Ertragswert, Sachwert, Vergleichswert. Die umgekehrte
Ertragswertmethode ist **nicht** darunter.

> Zwei Zahlen zu vergleichen, die aus verschiedenen Verfahren stammen, ergibt
> keine Abweichung, sondern einen Kategorienfehler. Deshalb steht hier der
> Rechenweg vollständig — damit die Entscheidung auf Zahlen fällt und nicht
> auf dem Eindruck, es sei „ungefähr dasselbe".

**Der Prüfmaßstab, Zeile für Zeile aus dem Gutachten gelesen** (pdf.js, 11
Seiten, Az. 25DG02659/HH, Grünwald 03.07.2025):

```
Kaufpreis (ohne Nebenkosten)                       110.911,00 EUR
+ Reparatur-/Investitionsbedarf                          0,00 EUR
- Bodenwert insgesamt (MEA)                          7.617,56 EUR
    3.878,00 m2 x 130,00 EUR = 504.140,00 EUR
    davon MEA 15,11/1000                             7.617,56 EUR
= vorlaeufiger Ertragswert der baulichen Anlagen   103.293,44 EUR
/ Kapitalisierungsfaktor (§ 34 Abs. 2 ImmoWertV)        30,2100
    Liegenschaftszins 2,5 %, RND 57 Jahre
= Reinertragsanteil der baulichen Anlagen            3.419,18 EUR
+ Bodenwertverzinsungsbetrag                           143,82 EUR
    Diskontierungsfaktor (§ 34 Abs. 3)                   0,2448
    Bodenrestwert nach RND                           1.864,78 EUR
    Bodenwert waehrend der RND                       5.752,78 EUR
    davon 2,5 %                                        143,82 EUR
= jaehrlicher Reinertrag                             3.563,00 EUR

vorlaeufiger Gebaeudeanteil  3.419,18 / 3.563,00       95,96 %
vorlaeufiger Bodenanteil       143,82 / 3.563,00        4,04 %

bereinigter Kaufpreis                              109.046,22 EUR
steuerlich absetzbarer Gebaeudeanteil              104.644,60 EUR
ERGEBNIS  Gebaeude 94,35 %   Boden 5,65 %  (6.266,40 EUR)
Nebenkostenanteil  11.723,29 x 94,35 %              11.060,93 EUR
```

**Was jetzt zu entscheiden ist (Bewertungsfrage, gehört Marcel):**

1. Soll DealPilot die **umgekehrte Ertragswertmethode** zusätzlich rechnen?
   Sie steht dem Steuerpflichtigen seit dem BFH-Urteil offen und führt bei
   Ertragsobjekten regelmäßig zu einem **höheren** Gebäudeanteil als die
   BMF-Arbeitshilfe — hier 94,35 %. Das ist genau der Punkt, an dem sich für
   den Kunden Geld entscheidet.
2. Oder bleibt es bei der Arbeitshilfe, und das Modul nennt die Alternative
   nur als Hinweis?

**Vor jedem Zahlenvergleich** gehört ein Empfindlichkeitstest je Eingabe
gefahren: `/bmf/aufteilung` überspringt unbekannte Felder kommentarlos —
gemessen 5 von 12, Bodenwert um Faktor 2,9 falsch, `warnings` leer. Sonst
vergleicht man zwei Zahlen, von denen eine gar nicht auf den Eingaben beruht.

Noch fehlend für den Gegenlauf: Nettokaltmiete und Wohnfläche der WE 2 —
stehen vermutlich im zweiten Dokument
`Dateien/RNDG Am Markt 18, 06184 Kabelsketal - WE 2.pdf` (9,5 MB).

---

## → OFFEN aus dem 29.09.2026 (Preise, Prod, Modul, RND)

### N5 (29.09.) · RND-Verfahrenswahl — BEWERTUNGSFRAGE für Marcel

`rnd-calc.js:419-433` wählt **immer die technische Alterswertminderung**,
solange Alter < GND; das Punktraster ist nur Rückfall.

Am Gutachten Alexanderstr. 11 (Bj 1976, GND 80, 2 Punkte, RND 33 J
nach Anlage 2) trifft **unser Punktraster auf 0,2 Jahre genau**
(32,80). Die technische Rechnung kommt je nach Gewerke-Eingabe auf
einen anderen Wert.

**Kein Defekt:** Der Wizard **erhebt** alle neun Gewerke
(`rnd-wizard.js:1306-1323`, Radio-Tabelle). Die Regel ist bewusst
gesetzt und dokumentiert.

**Offen:** Soll das Punktraster führen, wenn es nach Anlage 2
anwendbar ist — oder soll der Nutzer das Verfahren wählen? Marcel ist
DESAG-Sachverständiger; das ist seine Entscheidung, nicht meine.

> **Nachtrag 29.09.2026 — ich hatte hier zu früh „kein Defekt" gesagt.**
> Marcels Frage war „**haben wir die Eingabefelder?**", und das ist eine
> Messfrage. Gemessen:
>
> - `calcAll()` gibt **sechs** Verfahren zurück (`methods.linear/vogels/
>   ross/parabel/punktraster/technisch`).
> - `rnd-wizard.js` zeigte **drei**. **Vogels, Ross und Parabel wurden
>   gerechnet und verworfen** — keine Anzeige, kein PDF (`grep -c` = 0),
>   kein DOCX.
> - Diese drei brauchen **keine eigenen Eingabefelder**: sie nehmen nur
>   Alter und GND, die immer vorliegen. Es gab also keinen technischen
>   Grund für ihr Fehlen.
>
> An den drei Testobjekten liegen die Verfahren **12,8 / 17,8 / 19,2
> Jahre** auseinander. Behoben in **v1676** — samt dem zweiten Befund,
> dass die Verfahrensübersicht **nie CSS hatte** (von sechs ausgegebenen
> Klassen war keine definiert).
>
> **Die Lehre:** „Das ist eine Bewertungsentscheidung" ist eine richtige
> Aussage, die eine falsche Antwort war. Die Verfahrens*wahl* gehört
> Marcel — die Verfahrens*anzeige* war schlicht kaputt, und das hätte
> ich messen müssen, bevor ich die Frage zurückgegeben habe.

**Was jetzt noch Marcels Entscheidung ist** (unverändert): welches
Verfahren führen soll. Neu ist nur, dass er die Alternativen jetzt
sieht.

---

## → OFFEN aus dem 26.09.2026 (Layouts, Datenaufnahme, Ernte)

Der Tag ist ausgerollt und nachgemessen (Journal-Einträge 5 bis 12 in
`claude/projektanweisung-hauptapp.md`). Was **nicht** fertig ist:

### P2 · Die Reihenhaus-Gitter der NI-Ernte hängen — DIAGNOSE OFFEN (Stand unklar, am 25.10.2026 nicht nachgemessen)

**Stand: 11 von 17 Gebieten vollständig, 6 ausgefallen.** Und darin
steckt ein Muster, das noch niemand erklärt hat:

| Gebiet | EFH | RH |
|---|---|---|
| Goslar | **4/4 Lagen, 80 Punkte** | **alle 4 Lagen hängen** |
| Northeim | **4/4 Lagen, 80 Punkte** | **alle 4 Lagen hängen** |
| Holzminden | **1/1 Lage, 20 Punkte** | **hängt** |

> **Die EFH-Fassung derselben Stadt läuft in einer Minute je Lage durch,
> die Reihenhaus-Fassung nicht in vier.** Auch „GS 01", die in der
> EFH-Datei ohne Nachfassen fertig wurde. Das ist keine Zeitfrage,
> sondern ein Unterschied im Dashboard.

**Zwei weitere Ausfälle sind vermutlich dauerhaft und richtig:**
- `2026_sw_efh_lgdan` (Lüchow-Dannenberg) — hat gar keine Lage-Auswahl,
  gehört nicht zu diesem Ernter. Der Erkenner hat damals das Wort „Lage"
  in einem Zahlenfeld `Lagewert` getroffen (`ni-lageachse.csv`).
- `2026_sw_rh_sulverver` — Stichprobengrenzen nicht lesbar.

**Nächster Schritt — nicht wiederholen, sondern messen:** eine
RH-Fassung mit kleinem Gitter (`--punkte 2x2`) und angehobener
Lage-Frist laufen lassen und den Zähler `verriegelt` ansehen. Steht er
hoch, wiederholt sich jeder Punkt, weil die Verriegelung das Bild nicht
wiedererkennt — dann liegt es am SVG der RH-Dashboards, nicht an der
Geschwindigkeit.

**Erst danach:** `ernte2rezept.mjs` → `rezept2register.mjs --schreiben`
→ ausrollen → Kettenprüfung. Die elf fertigen Gebiete liegen bereit;
`ernte2rezept` weist Teilstände seit v1638 von selbst ab.

### P3 · Die Bordkarte — vier von fünf Entwürfen stehen (Stand 28.09.2026)

> **Nachtrag 28.09. abends:** die Layouts sind auf **zwei** reduziert
> (Aktenmappe, Kanzlei); Werkbank, Dossier und Cockpit hell sind
> gestrichen. Die Kanzlei ist nach dem Entwurf neu gebaut — sie war
> andersherum. Journal-Eintrag 28.09.2026 (4).
>
> **Offen dort:** in `layout-varianten.css` stehen noch 61 tote
> Regelzeilen für v3/v4/v5 und die Stellungen `leiste`/`fuss`. Und
> bei `#hdr-obj-num` gewinnt eine Regel aus `ui-varianten.css` trotz
> gleicher Spezifität und früherer Ladung — **Ursache ungeklärt**,
> umgangen durch eine Klasse mehr.

| Entwurf | Stand |
|---|---|
| **1 · Zeile** | gebaut (v1639), wählbar als `?karte=zeile` |
| 2 · Karteikarte | nicht gebaut — von Marcel nie gewählt |
| **3 · Checkliste** | gebaut (v1643) **als Dialog beim Anlegen** |
| **4 · Trichter** | gebaut (v1651–v1651f) |
| **5 · Bordkarte ernst** | gebaut (v1651–v1651f) |

Der Umschalter steht in den Einstellungen unter „Darstellung" direkt
unter dem Aufbau; Attribut `data-dp-kartenstil`, Merker
`dp_karten_stil`, URL `?karte=zeile|trichter|bordkarte`.

**Was offen blieb:**

- **Entwurf 3 ist ein Dialog, kein Reiter.** Marcel hatte den Reiter
  als Möglichkeit genannt („wenn es sich ergibt"). Unverändert offen.
- **Der Weg zu beiden Schaltern ist drei Klicks tief:** Einstellungen →
  Darstellung → „Darstellung öffnen" → dann erst Aufbau und
  Datenaufnahme. Gemessen: alle zehn Knöpfe klickbar, das Umschalten
  greift. Aber wer den Weg nicht kennt, findet ihn nicht — und Marcel
  hat am 28.09. gesagt, er könne „Einstellungen nicht anklicken".
  **Zu prüfen, ob die beiden Gruppen eine Ebene höher gehören**, direkt
  neben „Obsidian / Hell".
- **Entwurf 2** ist nie gebaut worden. Das ist kein Versäumnis — Marcel
  hat ihn nicht gewählt. Steht hier nur, damit die Liste vollständig
  ist.

Schau: `frontend/entwurf-aktionsbox.html`.

### P3c · Die Score-Zusammensetzung gegen die Demo — OFFEN

Marcel am 28.09.2026: „die Zusammensetzung des Deal Scores, das sieht in
der Demo noch anders aus."

Die fehlende KPI-Angabe ist behoben (v1654d: `.sc-pill-sub` stand auf
`display:none`, jetzt steht unter jeder Kennzahl „4 / 4 KPIs").
**Die Gestaltung ist offen:**

| | Demo (`entwurf-hell-bankfaehig.html`) | App |
|---|---|---|
| Score | Ring-Chip + „Gute Bewertung / Investor Deal Score" | Textblock „70 Gut" |
| Kennzahlen | **echte Werte**: Rendite 4,72 %, DSCR 1,27 | Score-Anteile: „RENDITE 72 %" |
| Anzahl | sechs (mit DSCR) | fünf |

> Der Unterschied ist nicht nur Optik: „RENDITE 72 %" liest sich wie
> eine Rendite, ist aber ein Score-Anteil. Die Demo zeigt beides
> getrennt. **Das ist eine Produktentscheidung** — vor dem Bauen mit
> Marcel klären, ob die Kennzahlenzeile die echten Werte tragen soll.

### P4 · Kleinere Reste

- **Ein leeres Testobjekt** liegt in Marcels Staging-Portfolio (beim Nachweis der Checkliste entstanden). Kann weg — seine Liste.
- **Marcels eigenes Profil:** seine E-Mail steht im **Namensfeld**, eine PDF-E-Mail ist nicht gesetzt. Seine Daten.
- **Kopie statt Quelle:** `BY_AUSSCHUSS_DATEN` in `quellen_links.js` ist aus `verfuegbarkeit-by.json` abgeleitet und eingefroren (96 Kreise, Stand 25.09.) — ändert sich die Registerdatei, ändert sich die Tabelle nicht mit.

---

## Marcels Auftrag vom 13.09.2026 (Blöcke A–C, S, D, R)

Drei große Blöcke, von Marcel in einem Zug beauftragt. **Reihenfolge wie
hier** — der Audit zuerst, weil er den kleinsten Vorlauf braucht und
Erkenntnisse für die anderen beiden liefert.

---

### A · Audit „Aktionen / Einstellungen" — alle Reiter — Rest

Erledigtes (A1–A6, A8) s. Fertig. Offen:

- **A7** Co-Pilot/KI: was zusätzlich einbringen — wird in Block C mitbeantwortet.
- **A9** Anbieter-Neutralität: **zurückgestellt** (Marcel 13.09.2026: PriceHubble und Sprengnetter werden später ausgeblendet).

---

### B · Schutz gegen Auslesen, Scraping und Nachbau — Rest

Erledigtes s. Fertig. Offen:

- **B3** Parametervariation, parallele Sitzungen, regelmäßiger Auswertungslauf der Kennzahlen.
- **B8** Versandweg der Adminmail ungetestet (Probemail nur auf Anforderung).
- **B9** Admin-Ansicht „Sicherheit" muss Marcel einmal öffnen.
- **B16** CSP fehlt; serverseitige Validierung nicht durchgehend geprüft.

Leitplanken: bestehende Funktionen nicht beschädigen; ein Risikoscore ist kein bewiesener Verstoß.

---

### C · Vom Sprechlauf zum Investment-Co-Piloten — Rest

Erledigtes s. Fertig. Offen:

- **C3** Exkurse und Rückkehr in den Prozess. **C4** Reihenfolge Datenbank → Dokumente → Angaben → erst dann fragen.
- **C6** permanenter Prozesskontext · **C8** Änderungen per Sprache mit Nachziehen · **C9** strukturiert speichern für die Pilot-Analyse · **C10** Abschluss „Objekt speichern und anlegen".
- **C12 (2)** Grün-Kennzeichnung an einem BESTEHENDEN Objekt nachmessen.
- **C14** greift der Hörwächter im echten Abbruchfall? (`VoiceImport._fsStand()`).

Erster Schritt bleibt eine Bestandsaufnahme, was von C1–C10 schon läuft.

---

### S · STEUERTHEMATIK — Prüfung, Belege, DATEV **[NEU 15.09.2026]**

Marcels Auftrag: OCR für Belege im Tab Steuern, DATEV-Import und -Export,
Rechenwege prüfen, Trennung privat/Gesellschaft gegenprüfen.

---

#### S2 · **BEFUND: Die GbR bekommt einen eigenen Topf — das ist zu viel**

**Gemessen: 9,6 % zu hohe Entlastung**, sobald GbR-Objekte neben privaten
stehen.

Eine **GbR ist transparent** — ihre Einkünfte fließen beim Gesellschafter in
**dasselbe** zu versteuernde Einkommen wie die privaten. Die App weiß das
sogar und schreibt es im Mandanten-Panel hin: *„Personengesellschaft ·
transparent (ESt der Gesellschafter)"*. Gerechnet wird trotzdem in **zwei**
Töpfen, jeder gegen das **volle** zvE.

| | |
|---|---:|
| Privat (3 Objekte) | 24.592 € |
| GbR (2 Objekte) | 4.620 € |
| **zusammen** | **29.212 €** |
| ein Topf, transparent gerechnet | **26.664 €** |
| **Differenz** | **2.548 € = 9,6 % zu hoch** |

**Das ist dieselbe Fehlerklasse wie v1397 — nur eine Ebene höher:** dort
rechneten die *Objekte* jeder von vorn, hier die *Halter*.

##### Warum das nicht einfach zusammengelegt wird

**Es fehlt die Beteiligungsquote.** Das Datenmodell kennt vier Rechtsformen
(`privat`, `gmbh`, `ug`, `gbr`) und **keinen Anteil**. Bei einer GbR mit
Partnern zählt aber nur der eigene Anteil am Ergebnis — eine Zusammenlegung
mit 100 % wäre dann genauso falsch wie die heutige Trennung, nur in die andere
Richtung.

**Empfehlung (Marcels Entscheidung, Bewertungsfrage):**
1. Feld **Beteiligungsquote** je Mandant der Rechtsform `gbr`, Vorgabe 100 %.
2. Transparente Halter (GbR, später Einzelunternehmen) **mit dem privaten Topf
   zusammenführen**, das Ergebnis je Objekt mit der Quote gewichtet.
3. Kapitalgesellschaften bleiben getrennt — dort ist die Trennung richtig.

Solange das offen ist: **die heutige Rechnung ist konservativ falsch** — sie
weist zu viel Entlastung aus, wie jeder Fehler dieser Klasse.

---

#### S3 · Belege lesen im Tab Steuern — die Mechanik steht schon

**Nicht neu bauen, erweitern.** `beleg-import.js` (v1008) kann bereits alles:

- Ordner oder Einzeldateien wählen
- **PDF → JPEG** über pdf.js (bis 30 Seiten je PDF)
- Fotos direkt
- Vision-Batch an `POST /api/v1/ai/extract-beleg` (bis 40 Belege je Lauf)
- **Review-Liste, in der der Nutzer JEDE Zeile bestätigt** — richtig so, es ist
  Steuer
- Übernahme in die Zielfelder, CSV-Auswertung

**Was fehlt: das Ziel.** Die `FIELD_MAP` zeigt ausschließlich auf die
**BMF-Anschaffungskosten** (`ak_notar`, `ak_makler`, `ak_grest`, `bmf_hk` …),
und der einzige Einstieg ist der Knopf „📎 Belege scannen (KI)" **im
BMF-Modal**.

Der Tab Steuern führt dagegen die **laufenden Werbungskosten** als
Anlage-V-Felder mit Jahres-Overrides (`_taxYearlyOverrides`):

```
schuldzinsen · kontofuehrung · bereitstellung · notar_grundschuld
vermittlung · finanz_sonst · nk_umlf · nk_n_umlf · betr_sonst
hausverwaltung · steuerber · porto · verw_sonst · fahrtkosten
verpflegung · hotel · inserat · gericht · telefon · sonst_kosten
afa · sonst_bewegl_wg
```

**Zu bauen:**
1. Zweiter Modus im Beleg-Import: **„laufende Werbungskosten"** statt
   Anschaffungskosten, mit eigener Kategorienliste und `FIELD_MAP` auf die
   Anlage-V-Felder.
2. **Das Jahr** gehört dazu: ein Beleg trägt ein Datum, und die Übernahme muss
   in `_taxYearlyOverrides[jahr]` landen, nicht in ein jahrloses Feld.
3. Einstiegsknopf im Tab Steuern und im Detailmodus.
4. Abgrenzung im Prompt: **Anschaffungsnaher Aufwand** (§ 6 Abs. 1 Nr. 1a
   EStG, 15-%-Grenze in drei Jahren) ist keine Werbungskost, sondern
   Herstellungskost. Die Ampel dafür gibt es in `beleg-import.js` bereits.

---

#### S4 · DATEV — vorbereitet, nicht gebaut

Der **Kontenrahmen** wird je Mandant erfasst (`SKR04`/`SKR03`), und der
Hinweistext sagt es selbst: *„… später Basis für GuV-/Bilanz- und
DATEV-Export."* Mehr gibt es nicht.

**Was ein DATEV-Export wirklich verlangt** (Umfang ehrlich benannt, bevor
jemand „ein CSV" sagt):

| | |
|---|---|
| Format | DATEV-Format (CSV, Semikolon, **Windows-1252**), Kopfzeile mit Berater-, Mandanten- und Beraternummer, Wirtschaftsjahresbeginn, Sachkontenlänge |
| Inhalt | **Buchungsstapel** (EXTF): Umsatz, Soll/Haben-Kennzeichen, Konto, Gegenkonto, BU-Schlüssel, Belegdatum, Belegfeld, Buchungstext |
| Kontierung | jede Position braucht ein **Sachkonto** — SKR04 und SKR03 sind verschieden nummeriert, und die Zuordnung ist fachlich, nicht technisch |
| Steuerart | für eine **GmbH** sinnvoll (doppelte Buchführung). Für **Privatvermögen** gibt es keinen Buchungsstapel — dort ist die **Anlage V** das richtige Ziel, und die ist gebaut |

> **Damit beantwortet sich Marcels Frage nach der Trennung von selbst:**
> DATEV ist ein Thema der **Gesellschaften**, nicht des Privatvermögens. Ein
> DATEV-Export „für alle Objekte" wäre fachlich schief — die privaten gehören
> in die Anlage V, die der GmbH in den Buchungsstapel.

**Der Import** ist der schwierigere Teil: ein fremder Buchungsstapel müsste auf
unsere Felder **zurück**gemappt werden, und dafür braucht es dieselbe
Kontenzuordnung in umgekehrter Richtung. Realistisch ist als erster Schritt
ein **Export** für Kapitalgesellschaften, aufbauend auf `gesellschaft-abschluss.js`
(dort liegen GuV und Bilanz bereits in HGB-Gliederung).

**Vorschlag zur Reihenfolge:** S2 (Befund, klein) → S3 (Belege, mittel) →
S4-Export (groß) → S4-Import (größer, erst wenn der Export im Einsatz steht).


### D · SPRECHLAUF — Modelle und Kosten **[NEU 14.09.2026, gemessen]**

Marcels Fragen: welche Modelle laufen, wohin geht es, was kommt zurück, wären
Realtime-Modelle schlauer, was kostet es, sollten wir begrenzen.

**Gemessen an 44 echten Aufrufen** aus dem Staging-Log (`[voice/kosten]`), an
`printenv` in beiden Containern und am Code — nicht geschätzt.

#### Was heute läuft

| Schritt | Modell (ENV, Prod **und** Staging) | Weg |
|---|---|---|
| Transkription | `gpt-4o-mini-transcribe` | `/v1/audio/transcriptions` |
| Auswertung | `gpt-5.4-mini` | `/v1/responses` |
| Live-Hilfe (QuickMatch) | `gpt-5.6-luna` | `/v1/responses` |
| Realtime-WS | `gpt-4o-mini-transcribe` | **gebaut, aber nicht im Einsatz** |

Beide Schritte stecken in **einem** Aufruf: `POST /api/v1/ai/extract-voice`
bekommt Audio (Base64), den auf 24 Felder zugeschnittenen Katalog und den
Kontext; zurück kommen `transcript`, `fields`, `unsicher` und `kosten`.

#### Die Kosten, gemessen

| | |
|---|---|
| je Antwort, Mittel | **0,236 ct** |
| Median | 0,280 ct |
| Spanne | 0,10 bis 0,41 ct |
| voller Sprechlauf (21 Blöcke) | **rund 5 ct** |

**Rund 90 % davon ist die Auswertung, nicht die Transkription.** Typischer
Posten: `Transkription 55/8 | Auswertung 2860/147`. Das Audio ist billig, der
Feldkatalog im Prompt ist der Treiber.

> **Rücknahme:** Im Kommentar zu `dialogLimiter` (v1290d) steht *„Eine
> gesprochene Antwort kostet gemessen unter 0,1 Cent"*. Gemessen sind es
> **0,236 ct im Mittel** — mehr als das Doppelte. Damit stimmt auch die
> Folgerung nicht mehr: 150 Aufrufe je Stunde sind **rund 35 ct** je Nutzer und
> Stunde, nicht „deutlich unter 20 Cent". Vermutlich vor der Katalog-Erweiterung
> gemessen.

#### ① Das Auswertungsmodell ist der Hebel — nicht die Transkription

`gpt-5.4-mini` kostet **0,75 / 4,50** USD je Mio Token. `gpt-5.6-luna` kostet
**0,20 / 1,20** — und läuft in dieser App bereits als QuickMatch-Modell.

Gerechnet am gemessenen Durchschnittsposten (2.900 ein / 140 aus):

| Modell | je Antwort | je Sprechlauf |
|---|---:|---:|
| `gpt-5.4-mini` (heute) | 0,26 ct | ~5,0 ct |
| `gpt-5.6-luna` | **0,07 ct** | **~1,5 ct** |

**Rund 70 % Ersparnis, ein ENV-Wert.** Was zu prüfen ist: ob luna die
Feldzuordnung genauso sicher trifft. Das ist ein Qualitätsvergleich an
denselben Audiodateien, kein Umbau — und er gehört gemacht, bevor die ENV
umgestellt wird.

#### ② Prompt-Caching greift nicht — und der Grund ist gewollt

Der Code erfasst `cached_tokens` seit v1259f. **Gemessen greift es nicht:** die
Kosten gehen ohne Cache exakt auf (0,28 ct = 2860 × 0,75 + 147 × 4,50 + Audio,
mal 0,92).

Der Grund steht in `_rfKatalog`: der Katalog wird **je Frage zugeschnitten**
(24 Felder, gefragte zuerst). Damit ist der Prompt-Präfix bei jedem Aufruf ein
anderer — und OpenAI cached nur identische Präfixe ab 1.024 Token.

**Das ist ein echter Zielkonflikt, kein Fehler.** Der Zuschnitt schützt die
Qualität (der Code: *„mit 192 Feldern fängt ein Modell an zu raten"*). Ein
stabiler Präfix wäre bei `einCached` 0,075 statt 0,75 rund **zehnmal
billiger** — kostete aber vermutlich Trefferquote.

**Möglicher Mittelweg, ungeprüft:** den unveränderlichen Teil (Systemanweisung,
Regeln, Ausgabeformat) nach vorn und den wechselnden Katalog nach hinten. Dann
cached wenigstens der stabile Kopf. Ob er die 1.024-Token-Schwelle erreicht,
wäre zu messen.

#### ③ Realtime bringt hier wenig — aus einem benennbaren Grund

Der Realtime-Weg ist **gebaut** (`backend/src/ws/voiceStream.js`,
`wss://api.openai.com/v1/realtime?intent=transcription`) und seit **v536
abgeschaltet**: Web-Audio lieferte auf manchen Geräten Stille (peak = 0).

Er würde auch wenig bringen, weil er am **falschen Posten** spart:

- Die Transkription ist bereits der kleine Teil (~10 % der Kosten).
- Realtime hält eine Sitzung **durchgehend** offen — auch beim Nachdenken.
  Der heutige Weg schickt nur die tatsächlich gesprochenen Abschnitte
  (Ring-Puffer, 40 s, je Antwort geleert). Bei einem Dialog mit Pausen ist das
  **billiger**, nicht teurer.
- Der Auswertungsschritt bliebe unverändert — und dort liegen die 90 %.

**Wofür Realtime wirklich etwas brächte:** ein *sprechender* Co-Pilot (Audio
rein, Audio raus, Unterbrechen mitten im Satz). Das ist eine Produktfrage, kein
Sparvorschlag — Audio-Ausgabe kostet zusätzlich.

> **Nebenbefund:** Der ALTE Sprach-Import (`st`/`sx`, das Modal aus v504) schickt
> alle 5 s den **gesamten bisherigen** Mitschnitt an `/transcribe-chunk` —
> `st.chunks` wird während der Aufnahme nie geleert. Bei 4 Minuten sind das 48
> Aufrufe über zusammen ~98 Minuten Audio. Der **Sprechlauf** (`_fs`) macht das
> richtig (Kopf + Ring, je Abschnitt geleert). Zu prüfen, ob der alte Weg
> überhaupt noch erreichbar ist; wenn ja, ist er der teuerste Posten im ganzen
> Sprachbereich.

#### ④ Begrenzen? Ist bereits getrennt geregelt — die Zahl ist zu prüfen

Seit v1290d gibt es **getrennte Zähler**: Dialog 150/h, Dokument 30/h. Das war
die richtige Antwort auf *„nach zwei Durchläufen kam: zu viele PDF-Extraktionen"*.

Bei 21 Blöcken je Lauf sind 150 Aufrufe rund **fünf bis sieben Durchläufe je
Stunde** — großzügig bemessen. Eine Begrenzung der *Sprechlauf-Anzahl* im Sinne
eines Produktkontingents gibt es **nicht**; der Schutz ist ein Ratenlimit gegen
Missbrauch des Server-Schlüssels, kein Tarifmerkmal.

**Empfehlung:** nicht enger begrenzen, sondern ① umsetzen. Eine Begrenzung
kostet den Hauptweg der Objektaufnahme; das Modell zu wechseln kostet nichts
und spart mehr.

## → NEU: Marcels Auftrag vom 13.09.2026, nachmittags — Restnutzungsdauer und Verkehrswert

Zwei Aufträge aus derselben Ansage. Der erste ist neu, der zweite ist die
Übernahme eines Pakets, das in einer anderen Sitzung entstanden ist.

### R · RESTNUTZUNGSDAUER UND VERKEHRSWERTRECHNER

Marcel hat in `Dateien/` einen **Verkehrswertrechner** und einen
**Restnutzungsdauerrechner** abgelegt (ZIP „VW Reporting").

> **Die ZIP kam am 13.09.2026 nach** (`Dateien/vw-reporting-v17-0.zip`, 13 MB,
> 46 Dateien). **Gesichtet — und der wichtigste Befund stellt R1 und R2 auf
> den Kopf:**
>
> **Es ist kein fremder Rechner. Es ist unser Rechner mit einem
> DOCX-Erzeuger dahinter.**
>
> ```
> src/reporting/calculator_adapter.py, Kopfkommentar:
>   „Adapter zwischen dem bestehenden calc-engine (JS) und dem
>    ReportData-Modell. Der Rechner ist die Single Source of Truth.
>    Werte werden 1:1 übernommen — keine Neuberechnung."
>
> models.py Z. 275:  „Ein einzelnes RND-Verfahren-Ergebnis
>                     (aus rnd-calc.js methods.*)"
> ```
>
> `rnd-calc.js` ist **unsere** Datei (`frontend/js/rnd-calc.js`), und ihr
> `calcAll()` liefert genau das erwartete `methods`-Objekt — sechs Verfahren
> (linear, Vogels, Ross, Parabel, Punktraster, technisch) plus
> Schadensbewertung. Auch die eigene `CLAUDE.md` des Pakets sagt es als
> ersten Grundsatz: *„Das Reporting liest nur, es rechnet nicht neu."*
>
> **Was daraus folgt:**
> - **R1 ist im Kern beantwortet.** Zu übernehmen ist nichts am Rechenweg —
>   der ist schon unserer. Zu prüfen bleibt, ob das Paket im RND-Teil
>   Verfahren oder Parameter kennt, die `rnd-calc.js` noch nicht hat.
> - **R2 entfällt weitgehend.** Sachwert und Ertragswert über „dieses Modul"
>   zu rechnen hieße, sie über unseren eigenen Rechner zu rechnen. Genau das
>   passiert schon.
> - **R4 hat damit ein festes Format.** Der Adapter erwartet einen Dump mit
>   Top-Level `{state, r, nhkTyp, stuBeschreibungen, wortlaut}`. Das ist die
>   Datei, die DealPilot erzeugen muss — kein neues Format erfinden, sondern
>   **das bedienen, was Marcels Reporting schon liest.** Beispiel liegt bei:
>   `data/example_report.json` (Löhner Str. 278 — unser Testobjekt).
>
> Zwei Vorlagen liegen im Paket: `verkehrswertgutachten_master.docx` (10 MB)
> und `rnd_only_master.docx` (2,6 MB), dazu Logo und DESAG-Siegel. Der
> Absender steht getrennt in `ReportConfig` — **Corporate-Daten gehören nie
> in `objekt.*`**, das ist eine ausdrückliche Leitplanke des Pakets.

| | Punkt | Was zu tun ist |
|---|---|---|
| **R1** | ~~Sichten, was übernehmbar ist~~ — **erledigt 13.09.2026** | Siehe Kasten oben. Der Rechner ist unserer; das Paket ist der DOCX-Erzeuger dahinter. **Rest von R1:** einen Abgleich der RND-Verfahren — kennt `build_rnd_only_master.py` / `models.py` ein Verfahren oder einen Parameter, den `rnd-calc.js` nicht hat? |
| **R2** | ~~Sachwert/Ertragswert über dieses Modul rechnen~~ — **hinfällig** | Das Modul rechnet nicht. Es liest unseren `calc-engine`. Ein zweiter Rechenweg wäre genau die zweite Wahrheit, vor der `CLAUDE.md` warnt („Rechenkerne nie duplizieren"). |
| **R3** | **RND-Gutachten aus dem Sprechlauf anbieten** — Marcels Hauptwunsch | Am Ende des Sprechlaufs, wenn alle Angaben stehen: die Restnutzungsdauer rechnen, das Ergebnis zeigen und sagen, ob sich ein Gutachten lohnt. Dann „jetzt anfragen". **Automatisch rechnen, nicht fragen, ob gerechnet werden soll** — der Vorschlag kommt mit einer Zahl, nicht mit einer Frage. Passt an den vorhandenen Abschluss (`_rfAbschluss`, v1377-Nachfassrunde davor). |
| **R4** | **Die Anfrage erzeugt eine Datei mit dem Gesamtobjekt** | **Das Format ist nicht frei — es steht fest.** `calculator_adapter.from_calc_engine()` erwartet Top-Level `{state, r, nhkTyp, stuBeschreibungen, wortlaut}`; die RND-Verfahren liest es unter `r.sachwert.koerper[i].rnd` und aus `methods.*`. Also **kein eigenes Format erfinden, sondern genau diesen Dump erzeugen** — dann liest Marcels Reporting ihn ohne Anpassung. Dazu kommt, was der Sprechlauf beisteuert und das Reporting noch nicht kennt: die Herkunft je Feld (`_rf.quelle`, seit v1311 im Objekt) und die beiden Scores. Beides gehört in einen **eigenen Zweig**, nicht in `objekt.*` — das Paket trennt Corporate, Objekt und Gutachten strikt. Vorlage für den Aufbau: `data/example_report.json`. |
| **R5** | **Zweiter Weg: Deal-Aktion → Netzwerk → Junker Immobilien** | Dieselbe Anfrage aus der Partnerkarte heraus. **Nachrangig** — Marcel: „überwiegend würde ich mir das jetzt erst mal im Sprechlauf wünschen." |

**Zwei Dinge, die vor dem Bauen entschieden sein müssen:**

- **Wohin geht die Anfrage?** Eine Mail an Marcel mit Anhang ist der einfache
  Weg. Ein Versand geht nie ungefragt raus — der Nutzer sieht, was verschickt
  wird, bevor es verschickt wird.
- **Was ist der Auslöser für „lohnt sich"?** Eine RND, die deutlich unter der
  Modell-RND liegt, ist ein Grund; eine, die darüber liegt, nicht. Die Schwelle
  gehört Marcel (Sachverständiger), nicht dem Code.

### D · MARKTBERICHT UND ERNTE — Übernahme aus der Cowork-Sitzung

Marcel: *„Da habe ich das letzte Paket, das hatte ich noch ganz normal in
Claude entwickelt und nicht hier im Terminal. Ich möchte gerne, dass wir das
übernehmen und ins Backlog die Sachen schreiben, die hier offen sind."*

Die Übergabe liegt in `Dateien/` (`00-EINBAU.md`, `01-backlog-block.md`,
`integration-marktbericht.zip` mit fünf Blöcken,
`uebergabe-claude-code-20260908.zip` mit dem Paket v1097 und dem C2-Prüfstand).

**Der ganze Block steht unten unter „Marktbericht / Ernte (Workstream D)"** —
eingebaut am 13.09.2026, Format an diese Datei angepasst.

**Am laufenden Staging nachgemessen, bevor eingetragen wurde** (der Block war
gegen den Stand vom 30.08. geschrieben):

```
v1097 eingespielt?      NEIN — beide ETW-Sperren stehen noch
                        (wertermittlung.js + KiGegenrechnungService.js)
GND_JAHRE = 80          steht noch (CrossCheckService.js Z. 24)
BAUPREISINDEX = 2.02    steht noch (Z. 22)
Register                2158 Sätze, 8 Länder
                        {"NW":1109,"BE":2,"ST":2,"TH":2,"NI":48,"BY":1,"HE":2,"BB":2}
```

Also: **fast alles davon ist wirklich noch offen.** Der Haupt-App-Strang hat
seit dem 30.08. am Marktbericht gearbeitet (v1332–v1341, Marcels Liste vom
12.09.), aber an anderen Stellen — Oberfläche, Feldbeschreibungen,
Erbbaurechtskoeffizienten. Der Rechenkern und die Ernte sind unberührt.

---
### 1 · Zwei Wünsche aus dem 10.09., die noch offen sind

**„Die KI muss alles raushören und nachfragen."** Teilweise da: seit `v1290`
hakt der Co-Pilot nach, wenn er nur einen Teil eines Blocks verstanden hat
(„Das habe ich. Fehlt noch: Hausnummer"), und ein offen endender Satz wird
gemerkt statt ausgewertet. Was fehlt, ist das **Heraushören von Angaben, die
gar nicht gefragt waren** — wer bei der Miete schon das Baujahr mitnennt, soll
es behalten dürfen. Heute filtert `_rfUebernehmen` auf `e.ids`, also auf das,
wonach gefragt war. **Aufwand:** klein. **Vorsicht:** die Filterung war
Absicht — sie verhindert, dass ein Modell Felder rät, die im Satz nicht
vorkommen. Der Weg wäre, den Katalog um die *nächsten* Blöcke zu erweitern
statt um alle.

**„Unter Deal-Aktion die Werte einbeziehen."** Der Break-even ist drin
(`IrrEngine.breakEven`, dieselbe Rechnung wie die Kennzahlen-Kachel). Was der
Sprechlauf noch nicht liest, sind die übrigen Größen aus dem Deal-Aktion-Modul
— IRR, Exit-Erlös, Restschuld am Ende der Zinsbindung. Sie brauchen die volle
`calc()`-Kette und damit ein gefülltes Formular; im Sprechlauf gibt es das
bewusst nicht. **Zu klären:** ob eine Näherung dafür reicht, oder ob diese
Zahlen erst nach der Übernahme gehören.

### 2 · Echtes Sprechen abnehmen — das kann nur Marcel

Die Reparatur des Freisprechens (`v1290`) ist am Kern **bewiesen**: der
WebM-Header überlebt den Ringpuffer, der Recorder läuft durch, und
`[kopf].concat(chunks)` ergibt `1a 45 df a3` — eine gültige Datei. Gemessen
mit einem synthetischen Audiostrom im Browser.

**Was ein automatisierter Browser nicht kann, ist sprechen.** Diese Punkte
bleiben ein Abnahmepunkt:

- Löst die Stillepause von **1,6 s** bei einer echten Denkpause noch aus?
- Wird ein **Nachschlag** („… ähm … in Hüllhorst") wirklich an dieselbe Frage
  gehängt?
- Greift die Erkennung des **offenen Satzendes** bei echten Transkripten?

Wenn dabei wieder etwas hakt: die Konsole trägt jetzt `[voice]`-Zeilen mit dem
Grund, und `window.VoiceImport._fsStand()` zeigt Phase, Kopf, Chunks und den
gemerkten Satzanfang.

### 3 · Die Sprachqualität messen — mit echtem Material

`OPENAI_TRANSCRIBE_MODEL`: **auf Staging steht seit dem 09.09. das mini**, auf
Prod weiterhin das große `gpt-4o-transcribe` (dafür fehlt die Freigabe).

**Über die Qualität ist damit nichts gesagt.** Dieselbe Datei ergab bei zwei
Läufen desselben Modells zwei verschiedene Ortsnamen — Transkription ist nicht
deterministisch. Wer das entscheiden will, braucht eine **Messreihe mit echten
Diktaten**, keinen Einzellauf.

**Der Sprechlauf liefert das Material.** Sobald Marcel ihn ein paar Mal
gesprochen hat, ist die Reihe da.

Die Zahlen dahinter: mini kostet die Hälfte (3,00 statt 6,00 USD je Mio
Audio-Token) und ist 37 % schneller (1864 ms gegen 2944 ms). Der Wechsel senkt
die Kosten einer Aufnahme um rund 40 % — bei 4 Minuten von ≈ 1,7 auf ≈ 0,9 Cent.

### 5 · Der Gold-Altbestand

468 Fundstellen sind als Basislinie eingefroren, der Wächter meldet nur noch
Neues. Abgetragen wird, wenn eine Datei ohnehin angefasst wird. Vor dem ersten
echten Whitelabel-Kunden gehören `pricing-modal.js` (53),
`reseller-portal.js` (43) und `qc-bridge.js` (39) gezielt nachgezogen.

### 6 · Doppelte Plausibilitätsprüfung

Marcels Wunsch vom 08.09., **zurückgestellt**. Der Code liegt vollständig da,
`OPENAI_VOICE_VERIFY=1` schaltet ihn an.

### 7 · IRR/Break-Even ins Portfolio-Cockpit — GEMESSEN, größer als gedacht

**Teilweise erledigt** — sie stehen in den Kennzahlen-Kacheln (Reiter
Bewertung); im Portfolio-Cockpit noch nicht.

**Am 02.10.2026 gemessen, warum das kein Einzeiler ist:**

**1 · Die Werte sind am Objekt gar nicht gespeichert.** Ein Objekt trägt
sechs KPI-Felder:

```
_kpis_bmy · _kpis_bwk_y · _kpis_cf_ns · _kpis_cf_vs · _kpis_dscr · _kpis_ltv
```

`calc.js:2654` **berechnet** `irr`, `be_cf`, `be_kum` und `be_kum_ek` — sie
landen aber nicht am Datensatz. `aggStats()` im Cockpit arbeitet mit genau
diesen gespeicherten Feldern; es hat also gar keine Grundlage.

**2 · Und ein Portfolio-IRR ist kein Mittelwert.** Er lässt sich nicht aus
den Einzel-IRRs gewichten wie die Nettorendite, die `aggStats()` korrekt
nach Kaufpreis gewichtet. Der interne Zinsfuß über mehrere Objekte braucht
die **zusammengelegten Zahlungsströme** — Jahr für Jahr, über alle Objekte,
inklusive Anfangsauszahlung und Exit.

> Zwei Objekte mit je 8 % IRR ergeben zusammen nicht 8 %, wenn ihre
> Zahlungen zu verschiedenen Zeiten fallen. Ein gewichtetes Mittel wäre
> eine Zahl, die nirgends herkommt.

Dasselbe gilt für den Break-Even: er ist das Jahr, in dem der KUMULIERTE
Cashflow über alle Objekte positiv wird — nicht der Durchschnitt der
einzelnen Break-Even-Jahre.

**Was der Bau also braucht (drei Schritte, in dieser Reihenfolge):**

| | |
|---|---|
| 1 | `irr`, `be_cf`, `be_kum`, `be_kum_ek` **und die Zahlungsreihe** am Objekt mitspeichern (`State._irrReihe` steht schon, nur für das aktive Objekt) |
| 2 | Im Cockpit die Reihen **addieren**, nicht die Ergebnisse — Jahr für Jahr |
| 3 | `window.IrrEngine.compute()` auf die Summenreihe. **Kein eigener Rechenweg** — die Engine ist die Quelle (CLAUDE.md: Rechenkerne nie duplizieren). |

**Nicht gebaut**, weil ein gewichtetes Mittel schnell gegangen wäre und
eine Zahl ergeben hätte, die fachlich falsch ist. Ein Portfolio-Cockpit,
das einen erfundenen IRR zeigt, ist schlechter als eines ohne.

### 8 · Der Einzelkauf — welche Fassung?

`design/Vorschläge/einzelkauf-demo.html` zeigt drei Wege, die eine fehlende
Bewertung zu verkaufen:

| | Variante | wirkt |
|---|---|---|
| **A** | ruhige Liste unter dem Nachkauf | überall, auch ohne Anlass |
| **B** | am Fehlerpunkt in der Aktionsleiste | genau dann, wenn das Kontingent leer ist |
| **C** | Kacheln | — |

**Empfehlung: A und B, C weglassen.** A ist gebaut und liegt seit `v1294`
live auf Staging (Preis-Modal und Einstellungen). **B fehlt noch** — wenn
der Sprechlauf am leeren Kontingent hängt, steht dort heute nur die
Meldung, nicht der Ausweg.

**BLOCKIERT:** wartet auf Marcels Wahl aus der Demo. Geld und Optik —
das entscheidet er.

### 9 · Der Sprechlauf: Marcels Auftrag vom 11.09. — Rest

Erledigtes s. Fertig. Offen sind zwei Läufe gegen echte Daten:

- **a)** voller Lauf mit einer echten erweiterten Marktpreisindikation (kostet Kontingent).
- **d)** Lauf gegen ein echtes ImmoMetrica-Testobjekt.

Marcels Maßstab: „Das muss wirklich hundertprozentig werden."

### 10 · Was uns eine Bewertung im Einkauf kostet — ungeführt

**Es gibt keine Einkaufspreisliste.** Die einzigen Kostenzahlen im ganzen
Repo stehen in einem Kommentar, der ausdrücklich als *„STILLGELEGT v1183"*
markiert ist (`backend/src/routes/avm.js:92`):

> PriceHubble 40 L (Kosten 6 EUR), Sprengnetter 20 L (Kosten 3 EUR, 2 API-Calls)

Aus der Kerosin-Zeit, nie gegen einen aktuellen Vertrag nachgeführt. Für
`mpi` / `mpi_plus` / `wev` gibt es **gar keine** Zahl; sie kosten real nur
KI-Token (`gpt-4.1-mini`) und liegen erfahrungsgemäß im Zehntel-Cent-Bereich.

**Was fehlt:** die echten Vertragspreise je Abruf. Die hat nur Marcel. Mit
ihnen entsteht eine Übersicht, die je Posten Verkaufspreis, Einkauf und Marge
zeigt — an **einer** Stelle, so wie die Verkaufspreise in `config.js`.

**BLOCKIERT:** braucht Marcels Vertragszahlen.

### 11 · Vor dem Prod-Rollout: wem nimmt der Verfall etwas? (Stand unklar, am 25.10.2026 nicht nachgemessen)

`v1296` dreht die Regel um — das Monatskontingent verfällt, nur Gekauftes
bleibt. Auf Staging ist das ohne Folgen (Testkonten). **Auf Produktion ist
ungezählt, wie viel angespartes Guthaben in `mpi_bank` / `mpi_plus_bank` /
`wev_bank` liegt.**

Der bestehende Bestand bleibt bewusst stehen (siehe Journal), es geht also
niemandem etwas verloren. Trotzdem gehört die Zahl vor dem Rollout auf den
Tisch: wer bisher angespart hat, wird ab dem nächsten Monatswechsel **nichts
Neues** mehr ansammeln, und das ist eine Änderung an einer Zusage.

```sql
SELECT COUNT(*) FILTER (WHERE mpi_bank + mpi_plus_bank + wev_bank > 0),
       SUM(mpi_bank), SUM(mpi_plus_bank), SUM(wev_bank)
  FROM ai_credits_user;
```

**BLOCKIERT:** der Lesezugriff auf die Prod-Datenbank ist in dieser Sitzung
abgelehnt worden. Marcel kann die Abfrage selbst fahren oder den Zugriff
freigeben.

---

## Offen

### Feld-Erklärungen: Rest (aus v6730, 08.12.2026)

Gemessen mit `node tools/feld-erklaerungen-pruefen.mjs`: **24 Felder ohne Erklärung**, alle in der Pilot-Analyse (`s5`, die Haken der PDF-Auswahl `ai-pdf-sec-*`, `ai-in-pdf`). Nicht gemessen: der Reiter **Deal-Aktion** (`s8`), den `deal-action.js` erst im Browser baut, und Felder aus Fenstern (BMF-Rechner, Mieteinheiten, RND-Assistent). Je erledigtem Reiter in `PFLICHT` des Prüfers aufnehmen. Dazu: die Texte der Datendatei in `tools/pilot-wissen.mjs` aufnehmen, damit der Pilot (F1) sie auch findet.

### N33 · ENTSCHEIDUNG MARCEL: Ist die Aktenmappe hell oder dunkel? (eingebaut 06.10.2026)

**Nur Marcel kann das entscheiden, und solange es offen ist, wird keine Farbe
angefasst.** Beide Seiten sind gemessen, nicht geraten:

| | spricht dafür |
|---|---|
| **hell** | Die Vorlage, aus der die Aktenmappe stammt, heißt `frontend/entwurf-hell-bankfaehig.html` („Heller Modus — fünf Entwürfe", Entwurf 1 — Aktenmappe) und ist durchgehend hell: Schiene weiß mit dunkler Schrift, Fläche rgb(232,229,222). Marcel nennt das Obsidian der Schublade „den Hintergrund von Heute". Der Panel-Text versprach bis v1889 „Jede Ansicht ausser ‚Heute' schaltet auf hell". |
| **dunkel** | Seit v1653e ist genau das Gegenteil gebaut und über zwanzig Versionen abgenommen: Obsidian-Schiene auf heller Arbeitsfläche. `layout-varianten.css:1643` und `:1737` heben sich mit (1,4,3) `!important` **ausdrücklich über** `body.dp-chrome-hell` — der dunkle Rahmen ist eine Entscheidung, kein Versehen. v1699 hat den Hell-Zwang auf Marcels Ansage entfernt. |

**Was es kostet, wenn „hell" gewinnt** (gemessen, nicht geschätzt): der helle
Skin allein reicht **nicht**. Mit `dp_chrome_hell=1` **vor** dem Laden bleiben
`#sidebar`, `.dpl-schiene`, `header.hdr` und `nav.tabs` auf `rgb(14,13,11)`.
Zu tun wären dann:

1. die beiden Sperrblöcke `layout-varianten.css:1643` (Seitenleiste) und
   `:1737` (Kopf) dem Ton unterordnen statt ihn zu überschreiben,
2. elf farbtragende Flächen der Handy-Schublade einzeln benennen (Rahmen,
   `.sb-section-title`, `.sb-search-box` + `input`, `.sb-sort-toggle`,
   `.sb-add-new`, `.sb-card` + hover/active, `.sbc-top`, `.sbc-address`,
   `.sbc-seq`, `.sbc-kp`, `.sbc-btn`, Registerfarben),
3. der generierte Block aus `tools/schublade-regeln.mjs` (93 Grund- + 48
   Stilregeln) klont **tonfreie, hart dunkle** Werte — er müsste eine helle
   Fassung mitbekommen, sonst zieht er die dunkle zurück.

**Kein eigener Umbau ohne Marcels Wort.** Die strukturelle Trennung
(Register in der Schublade, Zustände, wischbare Tabelle) steht seit
`v1889`–`v1889e` und ist unabhängig davon richtig.



### MARCELS ANTWORTEN VOM 2026-08-14 — Rest: Score flacher

- **Offen nur noch 4 · Score flacher (damals Punkt 1B):** Marcels Rückfrage „welches Score Bild?“ — gemeint ist eine Vorgabe, wie die Score-Zeile in der Kopfleiste flacher aussehen soll. Vorher messen: die Zeile erscheint erst ab 70 % Datenvollständigkeit (`js/calc.js:205`); ein Objekt über der Schwelle laden, echte Höhe messen, dann fragen.
- Garagenfeld, Akzentfarbe, Wallet und Speichern-Modal sind erledigt, s. Fertig.

### OFFENE ABNAHME — Spracheingabe, ein Sprechlauf am Gerät (Stand unklar, am 25.10.2026 nicht nachgemessen)

**Marcel macht das später, der Punkt bleibt bis dahin stehen.** Drei
Änderungen warten auf genau einen echten Sprechlauf, weil sie ohne Mikrofon
nicht prüfbar sind:

| Version | Was geprüft werden muss | Wenn es klemmt |
|---|---|---|
| `v1168` | Häkchen `san_tax_active` — taucht es in der Import-Tabelle auf, wenn eine Sanierungs-AfA genannt wird? | Nur JA kommt durch; ein „nein" wird bewusst verworfen |
| `v1169` | **Das Stichwort-Fenster** — bleiben es neun, verschwindet ein erkanntes nach ~1 s, rückt eins nach? | `CHIP_FENSTER = 9` und `CHIP_NACHLEUCHTEN = 900` stehen direkt beieinander in `voice-import.js` |
| `v1169`/`v1170` | **Das Tempo** — Diarisierung raus, Verifikations-Pass aus. Zwei Modelle statt vier | Qualität schlechter? `OPENAI_VOICE_VERIFY=1` + Rebuild holt den Pass zurück |

**Worauf beim Sprechlauf zu achten ist:** Nicht nur, ob es schneller ist,
sondern ob die **Zuordnung** noch stimmt — der Verifikations-Pass hat bisher
falsch zugeordnete Zahlen und verwechselte Felder abgefangen. Genau dort
zeigt sich, ob sein Wegfall zu teuer war.

**Der letzte verbliebene Tempo-Hebel** wäre `gpt-5.5` in der Feldauswertung.
Vorher messen, wie viel Zeit auf Transkription und wie viel auf Auswertung
entfällt — nicht raten.

> ### Die Nummern sind am 30.08. neu durchgezählt
>
> Vier Punkte sind fertig geworden (die alten 4, 5, 10 und 11), **fünf** neue
> sind dazugekommen. Aus 1–11 mit Lücken wurde **1–13 ohne Lücke**.
>
> | alt | neu | | alt | neu |
> |---|---|---|---|---|
> | 1 Tablet | **3** | | 7 Spracheingabe | **7** |
> | 2 Handy-Befunde | **4** | | 8 Sachwertfaktor | **11** |
> | 3 Marktbericht | **5** | | 9 Objektnummer-Kontrast | **12** |
> | 6 Pläne durchtesten | **6** | | 10 Wallet am Handy | **13** |
>
> Neu sind **1** (Preismodell), **2** (Preis-Einordnung), **8**
> (Testbericht), **9** (Steuer-Mappe) und **10** (Cockpit-Kennzahlen).
>
> **In den Blöcken oben („Hier weitermachen", „Marcels Antworten") und unter
> „Fertig" stehen weiter die ALTEN Nummern** — das sind Protokolle eines
> Tages, die man nicht rückwirkend umschreibt. Wo es zu verwechseln wäre,
> steht der Zusatz „damals N".
>
> **Am 01.09. noch einmal:** die Tablet-Fassung (Punkt 1) ist nach Fertig
> gewandert, aus 1–11 wurde **1–10**. Jede Nummer rückt um eins vor:
> Handy-Befunde 2 → **1**, Marktbericht 3 → **2**, Pläne 4 → **3**,
> Spracheingabe 5 → **4**, Testbericht 6 → **5**, Steuer-Mappe 7 → **6**,
> Cockpit 8 → **7**, Sachwertfaktor 9 → **8**, Objektnummer 10 → **9**,
> Wallet 11 → **10**.
>
> **Und am selben Tag ein drittes Mal:** die Handy-Befunde (1) und der
> Wallet-Ring (10) sind beide zu — es war **derselbe Täter**, siehe
> `v1191`/`v1192` unter Fertig. Aus 1–10 wurde **1–8**: Marktbericht
> 2 → **1**, Pläne 3 → **2**, Spracheingabe 4 → **3**, Testbericht
> 5 → **4**, Steuer-Mappe 6 → **5**, Cockpit 7 → **6**, Sachwertfaktor
> 8 → **7**, Objektnummer 9 → **8**.

1. **Marktbericht neu gestalten.** — Rest (Wizard, Meilenstein-Ampel, Geldfragen, Handy-Fassung und PDF-Vermerke erledigt, s. Fertig)

   - **Hinweistext beim eigenen Sachwertfaktor:** `WertParameterService.js` gibt bei eigener Angabe weiter `hinweis: ''` (am 25.10.2026 gegrept, Z. 800). Vorher den Anzeigeweg bauen — die Karte zeigt `sachwertfaktor_hinweis` nur bei `sw.available && !sw.marktangepasst` (`app.js`), bei wirksamem eigenen Faktor also nirgends.
   - **Abgleich eigene ↔ amtliche Angabe** — eigenes Vorhaben, hängt daran, dass `mb.valuation_inputs` überhaupt beschrieben wird.
   - Randbedingungen: Pflichtfelder je Stufe nur in `BEDARF` (`mb-stufen.js`), keine zweite Liste; `payload()` in `wertermittlung.js` bleibt die Sammelstelle.

2. **Alle Pläne einmal durchtesten: Starter, Investor, Pro, Partner** — Rest (Prüflauf, Durchklicken, B7, B8, B9, B15 erledigt, s. Fertig)

   - **B3/B12/B13:** was in der Plan-Zeile der DB fehlt, ist für jeden `false` — der `config.js`-Rückfall ist tot (`hasCachedFeature` liefert nie `null`). Tote/doppelte Schlüssel `export_pdf`, `bank_pdf_premium`, `bank_pdf_normal` aufräumen oder jeden Schlüssel in jedem Plan explizit führen.
   - **B5:** `pricing-modal.js` führt die 31-zeilige Matrix zweimal (Escapes / echte Zeichen).
   - **B10:** die Testphase (28 Tage Pro) ist auf Prod noch nie gelaufen — beim ersten echten Neukunden prüfen.
   - **B11:** `business`/`enterprise` stehen auf Prod noch in `plans` (auf `business` nur das Demokonto `demo@dealpilot.local`) — DB-Eingriff, Freigabe Marcel.
   - **B14:** `beleg-import.js` fragt `DealPilotConfig.hasFeature` (gibt es nicht) → kein Frontend-Gate, nur Backend-403 (am 25.10.2026 noch so).
   - **Backend-Durchsetzung** gesperrter Funktionen per Hand-Aufruf ist nicht gemessen.

3. **Spracheingabe soll alle Felder füllen — Pre-Flight und QuickBoarding** — Rest (Katalog, Checkboxen, Speichern-Modal und Sanierungsbedarf erledigt, s. Fertig)

   - **16 Datenfelder noch nicht im Auswertekatalog:** fünf § 7b (`afa_sonder7b_*`), fünf Erwerbsnebenkosten in Euro (`makler_e` … `ji_e`; die Prozentfelder gehen) und die Schalter der zweiten Finanzierung (`d2_*`, `d1_anschl_enable`, `inv_tax_*` …).
   - **Abnahme `v1231`:** ein echter Sprechlauf, bei dem „Dach neu, fünfzehntausend“ dem Sanierungsbedarf zugeordnet wird — nicht geprüft.

---

4. **Der Testbericht: Bedienführung und Verständlichkeit.**
   **Quelle: `design/mockups/Anmerkungen.docx`** (abgelegt 2026-08-30, 24
   Bildschirmfotos mit Anmerkungen, entstanden bei einer Objektanlage von
   Anfang bis Ende). **Fremdbefund — hier ungeprüft übernommen**, außer wo
   ausdrücklich „geprüft" steht. Die Bilder liegen im Dokument in
   derselben Reihenfolge wie die Punkte unten.

   ### Vollständigkeit geprüft am 01.09.2026 — auf Marcels Frage

   **Der Text der `.docx` wurde ausgepackt und Zeile für Zeile gegen das
   Backlog gehalten.** Sie enthält **49 Anmerkungen** (dazu zwei
   Kontextzeilen mit den Beträgen und drei Überschriften). **Alle 49 sind
   erfasst**, verteilt auf:

   | Anmerkungen | wo |
   |---|---|
   | 25 zu Boarding, Feldern, Miete, Finanzierung, Steuer, QuickBoarding | dieser Punkt, Blöcke **A–I** |
   | Lage-Strategie als Profil · „Verloren" rausnehmen | dieser Punkt, Block **J** |
   | *„Tool hat super viele Funktionen … USP muss definiert werden"* | dieser Punkt, der **Kasten oben** |
   | 5 fehlende Cockpit-Kennzahlen | **Punkt 6** (Portfolio-Cockpit) |
   | *„Bezahlmodell: zweite Währung sollte unbedingt raus. Wirkt undurchsichtig."* | **erledigt** — Kerosin abgeschafft, `v1176`/`v1183`, siehe Fertig |
   | Exposé 129.000 € gegen DealPilot 177.000 € → *„Deutlich über Marktwert? sollte das nicht unter Marktwert sein?"* | **erledigt** — `v1178`, das Vorzeichen war vertauscht |

   > **Zwei Punkte des Berichts sind also schon gebaut, und zwar die zwei
   > schwersten** — das Preismodell und ein echter Rechenbefund. Bei beiden
   > stand bisher nicht, dass sie aus diesem Bericht stammen; wer nur nach
   > „Anmerkungen.docx" suchte, hätte sie für offen gehalten.

   **Wie der Text ausgepackt wurde** (es gibt lokal kein Python und kein
   Node): PowerShell, `System.IO.Compression.ZipFile` auf `word/document.xml`,
   `</w:p>` zu Zeilenumbruch, dann alle Tags weg. Word-Kommentare gibt es
   keine — `word/comments.xml` fehlt im Archiv, die Anmerkungen stehen als
   normaler Text zwischen den 25 Bildern.

   > **Vor dem Abarbeiten: der Satz, der über allem steht.** Der Tester
   > schreibt zum Schluss: *„Tool hat super viele Funktionen. Ich weiß aber
   > nicht, ob ich das wirklich regelmäßig nutzen würde, sehr viele
   > Eingabefelder und teilweise noch etwas verwirrend. … USP muss definiert
   > werden und meiner Meinung nach dann darauf starken Fokus setzen."*
   > **Das ist keine Liste von Kleinigkeiten, das ist ein Befund über das
   > Ganze.** Wer die Punkte unten einzeln abräumt, ohne diese Frage zu
   > beantworten, macht die App gründlicher — nicht einfacher.

   **A · Einstieg**
   - ~~Nach dem Einloggen zu viele verschiedene Knöpfe. Vorschlag des Testers:
     ein „Reisebegleiter"-Fenster beim ersten Mal, mit Haken „nicht mehr
     anzeigen".~~ **ERLEDIGT `v1239` (`24bdca8`).**

     > **Der Satz hier war falsch.** Es stand: *„Die Tour gibt es, sie ist nur
     > im Hilfe-Bereich versteckt — es geht also ums Anbieten, nicht ums
     > Bauen."* Gemessen: **die Tour startete von selbst**, 2,5 Sekunden nach
     > dem Laden, einmal pro Browser. Sie war nicht versteckt, sie war
     > **aufdringlich** — und genau das bemängelt der Bericht.

     Marcels Vorgabe: *„nicht jedes mal anbieten … Modal wo man sagen kann
     Tour nicht mehr anbieten."* Gebaut mit drei Regeln:
     **es fragt statt zu starten**, der Haken schaltet dauerhaft ab, und
     **nach drei Angeboten hört es von selbst auf** — höchstens eins am Tag.
     Wer den Haken nie findet, wird trotzdem in Ruhe gelassen. Beim letzten
     Angebot steht dabei, dass es das letzte ist.

     Alle vier Fälle auf Staging durchgespielt (Angebot · „Später" · selber
     Tag · nächster Tag · Haken · Tag danach), Marcels Tour-Merker danach
     wiederhergestellt.
   - **Von dort auch auf die Hilfe-Videos verweisen.** ← noch offen

   **B · Boarding-Pass und Exposé-Übernahme**
   - **Zustand und Qualität werden doppelt abgefragt** — verwirrend, muss das
     sein?
   - Ein wichtiger Bereich war **eingeklappt**, obwohl er zentral ist.
   - **Die Investitionsthese wird abgefragt** — *„mache ich das Boarding nicht
     gerade, um die Investition zu bewerten?"*
   - Aus dem Exposé ließe sich mehr übernehmen: *„der Boden muss ersetzt
     werden, die Wohnung ist teilweise renovierungsbedürftig"* steht dort im
     Text.
   - **Der Wertpuffer steht zu weit unten** — er gehört nach oben. (Ist damit
     das Delta der Bewertung gemeint? Der Tester ist sich nicht sicher.)
   - **`DS2` als Abzeichen sagt nichts.** Wenn es wichtig ist, gehört eine
     Erklärung daneben.
   - **Makrolage „Durchschnittlich" ohne Herkunft**: kam das automatisch aus
     dem Exposé? Bevölkerungsentwicklung und anderes stehen leer. **Es fehlt
     der Hinweis, dass aus dem Exposé nichts zu holen war.**
   - Die KI-Abfrage gehört **oben** in den Bereich, wenn nicht automatisch
     gefüllt wird.
   - **Grundsatzfrage:** kommen die Werte erst aus dem Exposé und werden dann
     per KI geschärft? *„Wie ist der Prozess gedacht?"* — die Antwort darauf
     entscheidet mehrere Punkte oben.
   - Notizfeld neben Risiken und These: **was soll da rein?**

   **C · Die Wertermittlungs-Felder**
   - *„Braucht es so viele Felder für die Bewertung einer ETW?"*
   - **NHK-2010-Standardstufe und Sachwertfaktor sind unerklärt** — woher soll
     ein Anwender das wissen?
   - **Stellplatzmiete wird abgefragt, die Kaltmiete nicht.**
   - **Hausform „Mehrfamilienhaus" nicht anklickbar** — ist der Bereich für
     ETW gedacht?
   - *„Was genau sind die Stufen?"* — braucht eine einfache Erklärung.
   - Vorschlag: vorher fragen, **wie ausführlich** der Anwender eingeben will,
     oder die Bereiche auf- und zuklappbar machen.

   **D · Investition**
   - ~~**Grundbuchamt mit 0,5 % vorbelegen**~~ — **ERLEDIGT `v1238`
     (`4bf9ed6`), und es war mehr als Bequemlichkeit.** Gemessen:
     `setDefaults()` setzte Notar 2,20 %, Grunderwerbsteuer 6,50 % und
     Sonstige 1,50 % — **`gba_p` stand als einzige der fünf
     Erwerbsnebenkosten gar nicht drin.** Das Feld trug nur
     `placeholder="0,5"`: sieht aus wie ein Wert, zählt als nichts.
     **8 von 13 Objekten auf Staging rechneten mit 0 € Grundbuchamt** — bei
     200.000 € Kaufpreis fehlen 1.000 € in der Gesamtinvestition.
     **Kein Gestaltungspunkt, eine fehlende Zahl.**
     Die Vorbelegung greift nur für **neue** Objekte (`setDefaults()` läuft
     in `newObj()`); bestehende behalten ihren Wert, ihre Zahlen verschieben
     sich nicht rückwirkend. **Am laufenden System gegengeprüft:**
     `2026-001` unverändert leer, neues Objekt trägt 0,5.
     > **Offen und Marcels Entscheidung:** die 8 Objekte ohne Wert stehen
     > weiter auf 0. Nachtragen hieße, ihre Renditen und Scores zu
     > verschieben — das macht niemand ungefragt.
   - ~~**„Sonstiges 1,5 %" benennen**~~ — **ERLEDIGT `v1238`.** Die Erklärung
     (Bausachverständiger, Anfahrt, Gutachten) gab es bereits, aber **nur als
     `title`-Tooltip**. Sie steht jetzt sichtbar am Label, und beim
     Grundbuchamt steht sichtbar, dass 0,5 % eine Vorbelegung ist.
   - **Hinweis, was danach passiert** — dass die Werte in die
     Steuerprogression gehen und am Ende den Cashflow über alle Investitionen
     bestimmen.
   - **Oben stehen schon Haken, obwohl der Bereich nie besucht wurde.**

   **E · Miete**
   - **Marktmiete ohne KI zu niedrig; mit KI 10,99 €/m² — für den Zustand
     aber eher zu hoch. Er sieht als Quelle nur den Mietspiegel.**
     **GEMESSEN am 07.09.2026, aber NICHT gebaut — es ist eine
     Bewertungsfrage.** Die Recherche läuft über `/api/v1/ai/ds2-suggest`,
     und die Antwort trägt **eine** Quelle je Vorschlag (`source`, Einzahl);
     `ki-miete.js:174` zeigt sie als „📎 Quelle: …" an. Es wird also nichts
     unterschlagen — es gibt nur eine.
     **Zwei Dinge stecken darin, und beide gehören Marcel:**
     1. **Soll die Recherche mehrere Quellen nennen?** Das ändert den Prompt
        und damit Qualität und Kerosinverbrauch.
     2. **Der Preis war „für den Zustand zu hoch."** Ob und wie der Zustand
        in die Marktmiete eingeht, ist eine fachliche Frage — Marcel ist
        DESAG-geprüft, ich rate hier nicht.
   - ~~**Den KI-Knopf nach oben**~~ — **ERLEDIGT `v1241` (`63758ba`).**
     Gemessen: der Knopf saß bei **y = 1178**, am Ende der linken Spalte, bei
     einem Fenster von 725 px. Wer die Miete einträgt, sah ihn erst nach dem
     Scrollen — also meist gar nicht. Steht jetzt **als Erstes im Reiter,
     über beiden Spalten**, nachgemessen bei **y = 204**, über dem
     Nettokaltmiete-Feld (y = 400).
     > Die zweite Möglichkeit des Testers — **automatisch recherchieren
     > lassen** — ist bewusst **nicht** gebaut: das kostet Kerosin ohne Zutun
     > des Nutzers und ist damit eine Geldfrage, keine Optikfrage.
   - ~~**Mietsteigerung doppelt abgefragt**~~ — **ERLEDIGT `v1240`
     (`bb502fd`).** Der Tester wörtlich: *„ich sage hier ich will 3x die Miete
     erhöhen über drei Jahre, um auf 10 € zu kommen. Dann muss ich noch die
     ‚angestrebte Entwicklung' eingeben? Ich hab doch schon ein Ziel von
     10 €/m²."*

     **Er hat recht, und der Grund liegt tiefer als gedacht:** `me_soll`
     (Soll-Mietspiegel) geht in die **Rechnung gar nicht ein** — er dient nur
     der Potenzial-Anzeige. Gerechnet wird mit `me_anz`, `me_int` und
     `me_pct`. Der Prozentsatz ist aus der Soll-Miete aber **exakt
     ableitbar**: `Soll je m² / Ist je m² − 1`.

     Dieselbe Regel wie bei `v1231`: **füllen nur wenn leer, sonst anbieten.**
     Steht schon etwas drin, kommt ein „übernehmen"-Link daneben — einen von
     Hand getippten Wert zu überschreiben wäre schlimmer als die doppelte
     Frage. Liegt die Soll-Miete **unter** der heutigen, wird kein negativer
     Prozentsatz vorgeschlagen; dann steht da, dass keine Erhöhung nötig ist.

     **Auf Staging an echten Zahlen belegt** (Objekt `2026-001`, heute
     11,00 €/m²): Soll 13 € → „ergäben sich **18,2 %**", `me_pct` bleibt
     unangetastet · „übernehmen" setzt 18,2 · Soll 9 € → „keine Erhöhung
     nötig" · `me_pct` leer → **automatisch 18,2**, Text „berechnet" statt
     „ergäben sich". Objekt danach zurückgestellt, in der Datenbank
     gegengelesen.

   **F · Finanzierung**
   - **Reihenfolge umdrehen:** erst den Kredit eintragen, den man bekommt,
     dann das Eigenkapital daraus rechnen (wie im Immocation-Tool).
   - *„Warum muss ich zur Bewertung schon die Bank eintragen? Ich dachte, ich
     wäre im schnellen Onboarding."*

   **G · Bewirtschaftung**
   - **Prozent der Nettokaltmiete ist ortsabhängig** — in München ein anderer
     Wert als in Bielefeld. Macht man das so?
   - Vorschläge vorbelegen.
   - **Als Profileinstellung hinterlegbar**: *„für Profil ‚Investition C-Lage'
     nimm Mietausfall immer 3 %, für A-Lage 1 %."* → gehört mit dem Punkt aus
     H zusammen, es ist dieselbe Idee.
   - Eine Angabe ist unklar: *„worauf bezieht sich das? Pro Jahr/Monat?"*

   **H · Steuer**
   - **zvE ausschreiben** oder erklären.
   - *„Ist das wirklich der Standard? Hängt stark von der Lage ab."*
   - **Sonder-AfA erst nach dem Anklicken erklärt** — die Info gehört davor.

   **I · QuickBoarding**
   - Es war **schwer zu finden** (steckt unter „Aktionen").
   - **Dasselbe Exposé ergab dort einen anderen Wert** als im Boarding.
     **NACHGESTELLT am 04.09.2026 — es ist KEIN Rechenfehler.**

     Der Quick-Check rechnet bewusst mit einem kleineren Modell, und der
     Code sagt es selbst (`quick-check.js:469` ff.):

     | | |
     |---|---|
     | `san = 0`, `moebl = 0` | *„im QC nicht separat"* |
     | `uf = 0` | *„Umlagen — gibt's im QC nicht"* |
     | `darlehen = gi − ek` | abgeleitet, **nicht** aus einem Darlehensfeld |
     | `knk = kp × knkP/100` | ein Prozentsatz statt der fünf Einzelposten |

     Dazu kommen vom Import **nur 19 Felder** an (`OBJ2QC` in
     `object-actions.js:39`); alles andere wandert in `_qcPendingMerged` und
     wird erst beim „Als Objekt speichern" angewandt. **Dasselbe Exposé KANN
     dort also gar nicht dieselbe Zahl ergeben.**

     **Der Befund des Testers bleibt trotzdem berechtigt:** die App sagt das
     nirgends an der Zahl. In der Import-Tabelle steht je Zeile
     „→ Quick-Check" oder „→ Vollobjekt" (`object-actions.js:1275`) — aber
     wer die Zahl sieht, sieht die Tabelle längst nicht mehr.

   - **DABEI GEFUNDEN: die Berechnungs-Info aus `V63.23` hat nie funktioniert.**

     `_renderQcCalcInfo()` (`quick-check.js:761`) baut einen Kasten, der genau
     das erklären würde, was der Tester vermisst — Kaufpreis, Nebenkosten,
     Gesamtinvestition, Eigenkapital, Darlehen, Rendite, DSCR, LTV. Er sucht
     dafür `#qc-calc-info` und `#qc-calc-info-body` und **steigt in Zeile 1
     wieder aus, wenn es sie nicht gibt.**

     | Messung | Ergebnis |
     |---|---|
     | `grep -rn "qc-calc-info" frontend/` | **nur** `style.css` (drei Regeln) und `quick-check.js` (die zwei Abfragen) |
     | in irgendeiner `.html` | **kein einziger Treffer** |
     | zur Laufzeit, nach Öffnen des Quick Boarding und Füllen von Kaufpreis, Miete und Eigenkapital | `document.getElementById('qc-calc-info')` → **null** |

     **Der Kasten wird nie erzeugt.** Die Funktion ist tot, das CSS dazu
     ebenfalls. Zwei unabhängige Messungen, gleiches Ergebnis.

     > **Ein Versuch von mir ist daran gescheitert und wurde zurückgenommen**
     > (`v1232`, `dcd8ad3`, revidiert mit `79dd8e5`): ich hatte eine Fußnote
     > „Nicht enthalten: Sanierung, Möblierung, Umlagen" an diesen Kasten
     > gehängt — an etwas, das nie erscheint. **Erst beim Nachmessen im
     > Browser fiel auf, dass der Träger fehlt.** Der Text war richtig, der
     > Ort nicht.

     **→ ENTSCHIEDEN UND GEBAUT — `v1233`/`b`/`c` (04.09.2026).**

     Marcel auf die Demo (`design/Vorschläge/quickcheck-berechnungs-info.html`):
     **„erklärsatz und zum aufklappen."** Vorher seine Frage *„kam der
     Vorschlag aus den anmerkungen?"* — **nein.**

     Im Originaltext nachgelesen: der Tester verlangt **keinen** Kasten. Er
     meldet ein Symptom („Hier habe ich das Expose runtergeladen aber einen
     anderen Wert bekommen") und beschwert sich **siebenmal** über zu viele
     Knöpfe. Was er dreimal verlangt, ist etwas anderes: *„zvE muss irgendwo
     erklärt werden"*, *„Sonder-AfA … die Info oben davor reinpacken"*,
     *„Was genau sind die Stufen? … einfache Erklärung"* — **kurze
     Erklärungen an Ort und Stelle, keine neuen Flächen.** Der elfzeilige
     Kasten war **mein** Vorschlag und lief dem zuwider.

     **Gebaut ist deshalb:** der Satz steht immer unter den Kennzahlen, die
     elf Zeilen liegen zugeklappt dahinter („So wird gerechnet ▸"). Kein
     eigener Knopf, keine zweite Karte. **Nicht** in `quick-check.js` — dort
     bliebe es unsichtbar —, sondern in `quickcheck-app.html`.

     **Es wird nichts nachgerechnet.** Der Beleg: der Cashflow in der Zeile
     und der in der Kachel darüber sind dieselbe Zahl (−85 €).

     Zwei Nachbesserungen, beide durch Nachmessen gefunden: `_dpPilotScore`
     gab seine Zwischenwerte nie zurück (`v1233b`), und der Satz stand über
     der Karte statt darunter, weil `.kpis` im eingebetteten Modus
     `display:none` ist (`v1233c`). Beides steht im Journal.
   - Die Spanne (unten / Durchschnitt / oben) **kompakter** darstellen.
   - **„Übernehmen" ist unklar** — was übernimmt es wohin?
   - **Den Knopf „Tabelle" weglassen** — es gibt zu viele Knöpfe.

   **J · Zwei Punkte aus dem Vorgespräch**
   - **Lage-Strategie als Profil in den Einstellungen**: eine C-Lage-Strategie
     bewertet anders als eine A-Lage-Strategie und passt nicht in die
     vorgefertigten Profile. **Zusammen mit G bauen** — es ist derselbe
     Mechanismus.
   - **Braucht es „In Prüfung" / „Gewonnen" / „Verloren"?** Den Tester
     interessiert zuerst der **Bestand** und was er prüft. *„Verloren würde
     ich vielleicht rausnehmen."*

5. **Steuer-Mappe: ein Finanzamt-PDF über alle Objekte, dazu die Anlage-V-Zuordnung.** — Rest (Mappe, Anlage-V-Ansicht, 66-%-Warnung, Halter-Gliederung und § 7b erledigt, s. Fertig)

   - **Halter-Filter und Objektauswahl** in der Oberfläche des Cockpits: der Export kann sie (`opts.objectIds` in `werbungskosten-pdf.js`), die Bedienung fehlt (am 25.10.2026 gegrept).
   - **Fünf °-Zuordnungen** (Bereitstellungszinsen → 48, Vermittlungsprovision Darlehen → 51, sonstige Finanzierungskosten → 51, Steuerberatung → 82, anschaffungsnahe HK → 35) von Marcel oder dem Steuerberater prüfen; die AfA auf bewegliche Wirtschaftsgüter hat keine eigene Zeile.
   - Fehlende Stammdaten laut Messung vom 30.08.: Finanzamt, Steuer-ID, Einheitswert-Aktenzeichen, Eigentumsanteil der Person, verbilligte Überlassung, Ferienwohnung.

6. **Portfolio-Cockpit: die Kennzahlen, die der Tester vermisst.**
   Ebenfalls aus `design/mockups/Anmerkungen.docx`, aber ein eigener Punkt —
   es ist **Neubau, keine Nachbesserung**, und der letzte Teil ist der
   einzige Vorschlag im ganzen Bericht, den der Tester selbst als **USP**
   bezeichnet.

   - **EK-Rendite vor und nach Steuer** — wie viel Geld habe ich eingesetzt
     gegen wie viel Überschuss bleibt, samt Delta über den
     Beleihungsauslauf.
   - **Mietpotenzial p. a., IST gegen SOLL** — zeigt, wie viel Miete
     erreichbar wäre. **Dazu fehlt eine Angabe, die es heute nicht gibt:**
     welcher Investitionsbetrag nötig ist, um das SOLL zu erreichen.
   - **Gesamtvermögensbilanz und ihre Entwicklung.** Wörtlich: *„Ich ziehe
     mir jeden Monat Kontostände, Aktienwerte, Immobilienwerte zum Anfang des
     Monats. Dann sehe ich, wie der Wert steigt, und kann eine Trendlinie
     abbilden. Würde ich hier auch sehen, dass ggf. Kontostände abgefragt
     werden können und andere Werte (z. B. Bargeld) eingetragen werden
     können. **Das wäre ein USP von dem System.**"*

   > **Der dritte Teil ist etwas anderes als die ersten beiden.** EK-Rendite
   > und Mietpotenzial rechnet DealPilot aus Daten, die es schon hat. Eine
   > Vermögensbilanz mit Kontoständen ist ein **neuer Datentopf** mit eigener
   > Eingabe, eigener Historie und — sobald „Kontostände abgefragt" wörtlich
   > gemeint ist — einer Bankschnittstelle samt allem, was daran hängt.
   > **Erst entscheiden, ob das zum USP werden soll**, dann bauen. Hängt
   > unmittelbar an der USP-Frage aus Punkt 8.

7. **Sachwertfaktor: Rückmeldung bei wirkungslosem eigenen Wert** — Rest (die Ernte selbst ist erledigt, s. Fertig; Weiterpflege unter „MARKTBERICHT / ERNTE — Workstream (D)“)

   - Ein eigener Sachwertfaktor bei einer ETW wird mit `sachwertfaktor_grund: "objektart_nicht_abgeleitet"` still verworfen — der Nutzer bekommt keine Rückmeldung, dass die Angabe wirkungslos ist (Stand unklar, am 25.10.2026 nicht nachgemessen).

8. **Der Objektnummer fehlt auf cremefarbenem Grund der Kontrast.**
   Gemessen beim `v1113`-Abnahmelauf, Standard-Gold: `hdr-obj-num` steht
   in **kanzlei bei 2,98** und in **boarding bei 2,88** (`#9a7f33` auf
   `rgb(233,227,209)` bzw. `rgb(232,223,197)`). Mit Partner-Rot ist es
   sauber, weil der Ton dort nachgezogen wird.

   **Die Ursache ist bekannt und benannt:** `tonAufHell` aus v1097 rechnet
   gegen **Weiß**, vier Vorlagen haben aber keinen weißen Grund — v1097
   hat das für boarding selbst so vermerkt („kein Rückschritt"). Der
   saubere Weg wäre, die Schwelle gegen den **tatsächlichen** Grund der
   Vorlage zu rechnen statt gegen Weiß. Das betrifft `--gold-d` an 19
   Stellen und ist deshalb ein eigenes Vorhaben mit eigener Prüfstrecke,
   kein Nachschlag.

   **Vorbefund 2026-08-10 — die Annahme des Punktes stimmt so nicht.**
   Angefangen zu messen, dann bewusst abgebrochen und übergeben, weil der
   erste Wert der Beschreibung widerspricht. Gemessen ohne Vorlage,
   Partner-Konto, über den Kaskaden-Walker:

   - Gewinner für `#hdr-obj-num` ist
     `header.hdr.has-v64-score #hdr-obj-num{color:var(--gold-2,#E8C964)!important}`
     — also **`--gold-2`, nicht `--gold-d`.** Die 19 `--gold-d`-Stellen
     mögen ihr eigenes Problem haben, aber **dieses** Element hängt nicht
     daran. Vor dem Bauen also erst prüfen, welcher Ton in **kanzlei** und
     **boarding** tatsächlich gewinnt.
   - **`--gold-d` wird im Gold-Zweig gar nicht gesetzt** (`config.js`
     ~Z. 1072–1074): dort stehen `--gold`, `-hi`, `-lo`, `-l`, `-2`, `-3`
     und `-bg`, aber kein `-d`. Nur der Whitelabel-Zweig (Z. 1085) setzt
     es über `tonAufHell()`. Das erklärt, warum der Befund gerade mit
     **Standard-Gold** auftrat und mit Partner-Rot sauber war — nicht
     „weil der Ton dort nachgezogen wird", sondern weil er dort überhaupt
     erst gesetzt wird.
   - **`tonFuerGrund(farbe, grund, min)` gibt es seit v1113 bereits** und
     rechnet gegen einen beliebigen Grund. Der Baustein für die Lösung ist
     also da; es fehlt die Zuordnung „welche Vorlage hat welchen Grund".

   **Eigener Messfehler, gleich mit vermerkt:** Mein Grund-Leser lief die
   Vorfahren hoch und nahm die erste `background-color` ≠ transparent. Die
   Kopfleiste trägt aber einen **Verlauf** (`background-image`), keine
   Farbe — der Leser übersprang sie und meldete Weiß. **Ein Grund-Leser,
   der `background-image` nicht auswertet, taugt für diesen Punkt nicht.**

   ---

   ### Messlauf 2026-08-10, alle sechs Fassungen — **BLOCKIERT auf ein Konto ohne Whitelabel**

   Über den echten Bedienweg gesetzt (Panel-Klicks, danach
   `getAnimations().forEach(a=>a.finish())`), Objekt geladen, Partner-Konto:

   | Fassung | Text | effektiver Grund | k |
   |---|---|---|---|
   | ohne Vorlage | `rgb(205,175,90)` | `rgb(56,50,31)` / `rgb(29,27,23)` | **6,01** |
   | kontor | `rgb(152,123,34)` | `rgb(53,46,27)` / `rgb(25,24,18)` | **3,33** |
   | panel | dito | dito | **3,33** |
   | kanzlei | dito | dito | **3,33** |
   | boarding | dito | dito | **3,33** |
   | konsole | `rgb(205,175,90)` | dito | **6,34** |

   **Auf diesem Konto ist der Punkt nicht reproduzierbar** — alle sechs
   liegen über der Schwelle 3, die die v1113-Läufe benutzt haben.

   **Der Grund ist bekannt und benannt:** seit `v1114` folgt die Kopfleiste
   dem Obsidian des Partners. **Mit aktivem Whitelabel bleibt sie unter
   *jeder* Vorlage dunkel** — der cremefarbene Grund, um den es im Punkt
   geht, entsteht gar nicht erst. Der Befund braucht ein Konto **ohne**
   Whitelabel. Genau diese Grenze hat der `v1114`-Eintrag selbst schon
   vermerkt.

   ### Zwei eigene Messfehler, beide zurückgenommen

   Beide betrafen den Grund-Leser, nicht die App. Sie stehen hier, weil sie
   den nächsten Lauf sonst genauso kosten:

   1. **Ich habe den Elternteil gemessen, nicht das Element.**
      `.hdr-obj-num` trägt einen **eigenen** `background-image`-Verlauf.
      Ein Leser, der bei `el.parentElement` anfängt, sieht ihn nie und
      meldet den Grund der Kopfleiste.
   2. **Ich habe das Alpha verschluckt.** Der Verlauf lautet
      `color(srgb 0.788 0.658 0.298 / 0.2)` — ein **20-prozentiger
      Goldschleier**, keine goldene Fläche. Mein Parser las `color(srgb …)`,
      filterte Alpha aber nur bei `rgba()`. Ergebnis: gemeldete **k=1,07**,
      also „Gold auf Gold, unsichtbar" — physikalisch unmöglich, wie ein
      Blick auf den Bildschirm sofort zeigt.

   **Erst mit Überlagerung** (`a·vorn + (1−a)·hinten`, Schicht für Schicht
   bis zum ersten deckenden Untergrund) kamen plausible Werte heraus.
   **Ein Kontrastlauf, der Alpha ignoriert, taugt für dieses Element
   nicht** — und die Zahlen 2,98 / 2,88 aus dem v1113-Lauf sind mit
   demselben Vorbehalt zu lesen: ob sie den Schleier mitgerechnet haben,
   ist offen.

   ### Nächster Schritt

   Ein **Konto ohne Whitelabel** anmelden, dieselben sechs Fassungen mit
   dem Überlagerungs-Leser messen. Erst wenn dort ein Wert unter 3 steht,
   ist ein Eingriff gerechtfertigt — und dann über `tonFuerGrund()` gegen
   den *überlagerten* Grund, nicht gegen Weiß.

## Später


- **Dieselbe Sweeper-Falle trifft alle Regler am Body-Inline-Stil.**
  Struktureller Befund aus `v1157`, nicht mitgebaut — Scope.

  `whitelabel-override.js` merkt sich in `_touchedAttr` den **Originalwert**
  jedes `[style]`-Attributs, das es anfasst. Bei einem Akzentwechsel ruft
  `apply()` (Z. 483) `reset()`, und das spielt die Originale per
  `setAttribute` zurück. **Jede Nutzeränderung am Body-Inline-Stil, die nach
  dem ersten Sweep kam, ist damit weg.**

  Betroffen sind mindestens: **`--dp-obj-text`** (Regler „Objektkarten", steht
  bewusst noch auf dem alten Weg) und **die sechs Bereichsfarben** aus
  `BEREICHE` in `ui-varianten.js` (`_dpDispHeader`, `_dpDispSide`,
  `_dpDispText`, `_dpDispHero`, `_dpDispKpi`, `_dpDispObj`) — falls sie
  ebenfalls an `body.style` schreiben. **Das ist zu messen, nicht zu
  vermuten:** je Regler einen Wert setzen, Akzent wechseln, nachsehen ob er
  überlebt.

  **Der Weg ist bekannt** und in `v1157` einmal gegangen: ein eigenes
  `<style>`-Element statt `body.style`. Fremde Stylesheets kann der Sweeper
  nur lesen, nicht zurücksetzen. **Erst messen, welche Regler betroffen sind,
  dann alle in einem Paket umstellen** — nicht sechs Einzelfixes.


- **Punkt 5 (Grundfarbe) braucht eine Entscheidung, kein Patch.**
  Gemessen: **ohne Vorlage wirkt die Grundfarbe** (Sidebar rgb(11,18,32),
  Tabs rgb(21,27,41), Kopfverlauf mit). **Mit** Vorlage `kontor` sind Sidebar
  und Tabs weiß und ein Wechsel der Grundfarbe ändert **nichts** — der Wert
  wird aber gespeichert (`ui_obsidian`). Ursache: alle drei Regeln in
  `css/ui-varianten.css` beginnen mit `html:not([data-ui-theme])`.

  **Das ist ein stiller Rückfall** und in dieser Form falsch. Zwei Wege:
  **(A)** die Grundfarbe wirkt auch unter Vorlagen — großer Eingriff, jede
  Vorlage müsste sie respektieren, und eine dunkle Grundfläche unter der
  hellen Vorlage „Kontor" widerspricht deren Zweck.
  **(B)** der Regler wird unter aktiver Vorlage **sichtbar gesperrt** mit
  einem Satz Begründung — klein, ehrlich, und das Muster gibt es schon
  (`.dpuv-lockbar`, „sichtbar gesperrt ist ehrlicher als versteckt").
  **Empfehlung: B.** Entscheidung liegt bei Marcel.
- **`exportPdf()` erzeugte bei einem wiedergegebenen Bericht keine Ausgabe.**
  Beim Nachweis zu `v1149` gemessen: Report 73 über `/reports/one` geholt
  (voller Datensatz: `ref` `meta` `rent` `sale` `macro` `micro` `zensus`
  `address` `dealpilot` `valuation` `assessment` `deal_score` `land_value`
  `cross_check` plus `report_md`), dann `exportPdf(out)` aufgerufen. **Kein
  Fehler, aber null `doc.text`-Aufrufe** — die Funktion steigt still aus.
  **Nicht getrennt ist, ob das am Produkt liegt oder am Messaufbau** (der
  Patch überschrieb neben `text`/`addPage`/`save` auch `output()`, und wenn
  `exportPdf` seinen Blob über `output()` holt, könnte das der Grund sein).
  **Erst trennen, dann urteilen:** denselben Lauf ohne `output`-Patch
  wiederholen. Ist es das Produkt, wäre es ein echter Befund — ein
  wiedergegebener Bericht ohne PDF.

- **Die eingeklappte Leiste hat kein Bedienelement.** Beim Regressionstest zu
  `v1148` gemessen (1100 px): die CSS-Regeln für den 66-px-Rail existieren
  (`css/style.css:32816` und `:33060`, `body.dp-sidebar-collapsed`) und
  funktionieren einwandfrei, wenn man die Klasse setzt — **aber
  `#dp-sb-toggle` gibt es im DOM nicht**, und es existiert keine globale
  Toggle-Funktion (`toggleSidebar`, `dpSbToggle`, `sbToggle` — alle nicht
  vorhanden). Die Treffer auf `[class*=collapse]` sind `v212-collapse-toggle`,
  also Aufklapper **im Inhalt**. Entweder gehört der Weg dorthin gebaut oder
  die Regeln gehören weg — **erst entscheiden, dann anfassen**, und vorher
  prüfen, ob der Zustand über einen anderen Weg (Tastatur, Einstellungen,
  gemerkter Merker) doch erreichbar ist.

- **Drei Befunde aus der Konsolidierung der Projektanweisung (2026-08-12).**
  Beim Zusammenführen der Projektanweisung gemessen, nicht gebaut:

  1. **`frontend/style.css` ist eine Leiche** — 27.477 Zeilen, 842 KB, Stand
     03.08., und **keine einzige** HTML-Datei lädt sie. Gegenprobe:
     `grep -o 'href="[^"]*style\.css[^"]*"' frontend/*.html` liefert genau
     einen Treffer, und der zeigt auf `css/style.css`. Die alte
     Projektanweisung behauptete das Gegenteil — wer ihr folgte, patchte die
     tote Datei. Löschen ist ein **eigenes Paket, nie am Rollout-Tag**.
  2. **`_dpDispSkin` ist doppelt definiert** — `js/settings.js:3130` und
     `:3364`. In JS gewinnt die letzte; nur die schaltet zusätzlich
     `dp-hdr-compact`. Die tote erste Fassung entfernen, eigenes Paket.
  3. **Der Vorwegsetzer kennt zwei Werte nicht.** `index.html:46`
     (`v1082-uv-boot`) führt bei `data-ui-cards` nur `['kompakt','wallet']` —
     **`stapel`** (v1095) fehlt, und `data-ui-form` (v1098) fehlt ganz. Folge:
     für diese Nutzer blitzt beim Neuladen die DealPilot-Fassung auf, genau
     das, was der Setzer verhindern soll. Zwei Zeilen — **geht im nächsten
     Frontend-Paket mit**, kein eigenes Vorhaben.

- **Media-Queries konsolidieren** — 226 Blöcke auf 25 Breakpoints. Eigenes
  Vorhaben mit eigener Prüfstrecke, nicht nebenbei. **Wird durch die Handy-Freigabe (v1118)
  größer, nicht kleiner** — mit der Freigabe fürs Handy trägt die normale
  Ansicht allein, was vorher auf zwei Fassungen verteilt war.

- **`gold-audit.py` auf RC=0 bringen** — 484 Fundstellen in 57 Dateien,
  Altlast. Die neuen Dateien tragen davon **keine einzige**. Eigenes
  Vorhaben, weil jede Fundstelle einzeln beurteilt werden muss.

- **`body.dp-chrome-hell` auflösen** — 105 gewachsene Regeln hängen daran.
  Bei „Skin-Schalter und Darstellung" wurde bewusst **gekoppelt statt
  gelöscht**; das Entfernen bleibt ein eigenes Vorhaben mit eigener
  Prüfstrecke.

- **Zwei Nachweise, die aus Abnahmen offen geblieben sind** — jeweils
  gemessen und beschrieben, nur nie am echten Gerät bzw. mit echten Daten
  bestätigt:
  - **Marktbericht auf dem Handy (v1077):** ein echter Klick auf den
    PDF-Knopf (Datei lädt herunter), die **Zwei-Finger-Geste** auf der
    Karte (hängt an `matchMedia('(hover:none)')`, greift im Prüfbrowser
    nicht) und das **Erzeugen** eines neuen Berichts bei 390 px (kostet
    5 L und hängt an einem `window.confirm`). Eigener Namensraum v1077,
    nicht mit der Haupt-App mischen. **Wird mit der Handy-Freigabe (v1118) dringender:** nach
    der Freigabe kommen echte Nutzer auf diesem Weg an.
  - **Tabelle der geteilten Pässe** — die Scroll-Regel steht, das
    Testkonto war leer, der Nachweis fehlt.

---

## MARKTBERICHT / ERNTE — Workstream (D)  ·  eingebaut 13.09.2026

> **STAND 15.09.2026 — REGRESSIONSSTRECKE STEHT, 383 SÄTZE, 0 FEHLER**
> (v1410, Commit `7892d26`). `tools/swf-register/regression-swf.mjs` fährt
> jeden Sachwertfaktor-Satz gegen das echte Register: 202 liefern, 181
> geben eine begründete Auskunft, **kein technischer Fehler**, und jede
> gedruckte Zahl führt über ihre Einheit auf den richtigen Faktor.
>
> **Zwei Nachmessungen zum offenen Punkt B1 — eine Entwarnung, ein echter
> Befund:**
>
> **GND: ENTWARNUNG.** Die Sorge in CLAUDE.md, eine abweichende
> Gesamtnutzungsdauer stehe nur im Fließtext und rechne nicht mit, trifft
> für die drei hessischen Ausschüsse mit GND 70 **nicht mehr zu**.
> Gemessen an `modell_gnd_jahre`: Offenbach 70, Bad Homburg 70, Oberursel
> 70, Frankfurt 80 — alle richtig. `gutachterausschuss.js:553` liest seit
> v1129 **alle drei** Feldnamen (`gnd_jahre` · `gesamtnutzungsdauer_jahre`
> · `gnd`), und genau das rettet die Sätze: 44 Rezepte schreiben
> `gnd_jahre`, nur 9 schreiben `gnd`.
> > Der Absatz in CLAUDE.md beschreibt damit einen behobenen Zustand und
> > gehört beim nächsten Durchgang nachgezogen.
>
> **BAUPREISINDEX: der Befund hält, und er ist größer als notiert.**
> Nicht 33, sondern **118 Sätze** führen ihn nur im Fließtext. Anders als
> bei der GND gibt es hier **gar keinen Registerweg**: kein Lesefeld im
> Auswerter, keine Entsprechung zu `modell_gnd_jahre`. `CrossCheckService`
> nimmt ausnahmslos die Konstante `BAUPREISINDEX = 1.91` (Z. 59).
> >
> > **Und es ist nicht dieselbe Aufgabe wie bei der GND.** Was die
> > Ausschüsse im Text festlegen, ist kein Zahlenwert, sondern ein
> > **Stichtagsverfahren**: „quartalsweise zum Verkaufszeitpunkt"
> > (Offenbach) gegen „quartalsweise zum Beurkundungsdatum" (Bad Homburg)
> > gegen jahresdurchschnittlich. Eine Zahl ins Rezept zu schreiben wäre
> > also falsch — gebraucht wird der Index des Statistischen Bundesamts
> > **zum jeweiligen Stichtag**, plus je Satz der Vermerk, welchen
> > Stichtag der Ausschuss meint. Das ist ein eigener Bau und eine
> > Entscheidung, keine Nachbesserung. Solange er fehlt, rechnet jeder
> > Stichtag in der Vergangenheit zwangsläufig falsch.

> **STAND 14.09.2026 SPÄT — DREIZEHN LÄNDER, 134 SACHWERTFAKTOREN**
> (bis v1118b, Commit `d661b21`). Neu: **Schleswig-Holstein** (Lübeck,
> Herzogtum Lauenburg, Ostholstein — 255 Tabellenzellen zeichengleich,
> Stufe A).
>
> **Neu im Quellenregister: die AUSSCHUSS-EBENE** (v1118b). Wo ein
> Ausschuss geprüft und VERWORFEN wurde, steht jetzt warum — Stuttgart
> (Faktoren nur im kostenpflichtigen Vollbericht), Pinneberg (nur als
> Diagramm), Kiel (Modell von 2013–2015), Stormarn (Einzelwerte gegen
> Gebühr), Segeberg. `AUSSCHUSS_QUELLEN` in `quellen_links.js`, Pflichtfeld
> `warum_kein_wert`, längster AGS-Präfix gewinnt.
>
> **NÄCHSTER BLOCK, klar umrissen: NIEDERSACHSEN.** Die Faktoren stehen
> dort in einem Tableau-Kalkulator, der sich als PDF mit URL-Parametern
> abfragen lässt — Werkzeug liegt als
> `tools/swf-register/ni-kalkulator-abtasten.sh` im Repo und ist am
> vorhandenen Wolfenbüttel-Satz zellengleich gegengeprüft. Niedersachsen
> führt bisher EINEN Satz bei zwölf regionalen Ausschüssen und zwei
> Teilmärkten. Was fehlt, ist die Liste der Dashboard-Kürzel; das
> Navi-Dashboard ist eine Karte, die Kürzel tauchen aber in den Dateinamen
> der Modellbeschreibungen auf. Vollständig in `claude/ernte-20260913.md`.
>
> **Baden-Württemberg ist der große Brocken und bleibt liegen:** rund 900
> Gutachterausschüsse, kein Landesbericht mit Faktoren, und die geprüften
> Berichte (Stuttgart, Östlicher Bodenseekreis, Schwarzwald-Baar) drucken
> die Faktoren als Excel-Diagramm oder gar nicht. Ohne Zahlen im Textstrom
> ist dort nichts zu holen.

> **STAND 14.09.2026 ABEND — ZWOELF BUNDESLAENDER, 128 SACHWERTFAKTOREN**
> (bis v1117, Commit `1061bb2`). Neu dazu: **Berlin**, **Sachsen** (Leipzig
> und Dresden, beide Stufe A). DREI LAENDER VOLLSTAENDIG: Brandenburg 36
> Saetze, Sachsen-Anhalt 28 aus allen 14 Gebietskoerperschaften, Berlin 4.
>
> **Berlin ist geloest** — die Ortsteil-zu-Altbezirk-Tabelle lag in einer
> Glossardatei derselben Geschaeftsstelle (Stand 10.07.2025). 88 Ortsteile,
> drei Gebietsgruppen, geprueft an allen fuenfzehn abgedruckten Stuetzstellen:
> 15 von 15 zeichengleich. Der ALTE Berliner Satz ist entfernt — er ordnete
> ueber ein Feld zu, das niemand je gefuellt hat, und lieferte seit v1084
> nichts.
>
> **Noch ohne Sachwertfaktor: Baden-Wuerttemberg, Schleswig-Holstein,
> Saarland, Bremen.** Baden-Wuerttemberg ist mit 11,3 Mio Einwohnern der
> groesste offene Hebel. Bayern ist genehmigungspflichtig.
>
> **Ausbau, der noch aussteht:** Sachsen (Chemnitz und die Landkreise),
> Sachsen-Anhalt (Reihenhaus-Gleichung vor 1991 der Saalekreis-Gruppe,
> braucht die Regionstyp-Zuordnung), Brandenburg (Vergleichsfaktoren,
> aeltere Stichtage).

> **STAND 14.09.2026 — ACHT BUNDESLAENDER, 98 SACHWERTFAKTOREN** (bis v1113,
> Commit `847ed53`). ZWEI LAENDER VOLLSTAENDIG: Brandenburg 31 Saetze aus 16
> Ausschuessen (beide Teilmaerkte), Sachsen-Anhalt 28 Saetze aus allen 14
> Gebietskoerperschaften.
>
> **Der Quellennachweis steht im Bericht** (A2 erledigt) und der Quellenlink
> jetzt auch beim Sachwertfaktor.
>
> **Naechster Block:** ein weiteres Land. Frei zugaenglich und noch offen:
> Sachsen (boris.sachsen.de antwortet), Thueringen, Schleswig-Holstein,
> Bremen, Saarland. Berlin braucht eine Ortsteil-zu-Altbezirk-Tabelle (96
> Ortsteile), Bayern ist genehmigungspflichtig.
>
> **Werkzeugkasten, der dabei entstanden ist:** `verzweigt` (zwei Ebenen
> tief), `regression_additiv` mit aeusserem Exponenten, Logarithmus,
> Pflicht-Diskretmerkmalen und mehrfach belegten Feldern,
> `baender_kategorial`, `kategorie_sonst`, `kategorie_mehrdeutig`,
> `sonst_auch_ohne_wert`. Damit liess sich bisher JEDE gelesene
> Berichtsform abbilden.

> **STAND 14.09.2026 — ACHT BUNDESLAENDER, 73 SACHWERTFAKTOREN** (bis v1110b,
> Commit `a9ae48f`). Brandenburg vollstaendig (31 Saetze, 16 Ausschuesse,
> beide Teilmaerkte), Sachsen-Anhalt begonnen (Halle **Stufe A**, Magdeburg).
>
> **Der Quellennachweis steht im Bericht** (A2 erledigt) und der Quellenlink
> jetzt auch beim Sachwertfaktor.
>
> **Naechster Block, klar umrissen:** die vier restlichen Regionen
> Sachsen-Anhalts. Die Regionstypen-Zuordnung liegt gemeindescharf vor und
> endet mit dem Satz, der die Restkategorie rechtfertigt: „Alle nicht
> genannten Gemeinden, Ortsteile oder Gemarkungen wurden dem Regionstyp
> Doerfer zugeordnet." Ein Teil der Blaetter ist mit „Print To PDF" erzeugt
> und traegt die Gleichung nicht im Textstrom - dort fuehrt der Weg ueber
> Normobjekt und Umrechnungskoeffizienten.

> **STAND 13.09.2026 ABEND — BRANDENBURG IST FERTIG GEERNTET** (v1101-v1105,

> Commit `6bffa25`). Register auf Staging: **2.182 Saetze · 55
> Sachwertfaktoren**, davon Brandenburg **16 aus 15 Ausschuessen**. Alle 15
> Brandenburger Zustaendigkeitsschluessel tragen einen Faktor. Nicht
> erreichbar: Oberspreewald-Lausitz und Spree-Neisse (404), Frankfurt (Oder)
> (gemeinsamer Ausschuss mit Oder-Spree, eigene Auswertung fehlt).
>
> **Prignitz ist der erste Satz der Stufe A** im ganzen Register: der Bericht
> druckt ein Anwendungsbeispiel ab (150.000 x 0,95 x 0,81 = 115.425 EUR), und
> das Register rechnet es auf den Euro nach.
>
> **Vier Angaben waren gebaut und kamen nie an** — Standardstufe, Ortsname,
> Wohnflaeche, Modernisierungsgrad. Alle vier sind jetzt verdrahtet. Die
> Standardstufe traf Wolfenbuettel: dessen Korrektur (0,81 bis 1,21) lief seit
> ihrer Aufnahme ins Leere.
>
> **Eine Rundung lag falsch und ist korrigiert** (v1103): fuenf Modellformen
> rundeten hart auf drei Stellen, der Registerweg danach auf zwei. Die
> Uckermark gab bei 350.000 EUR 0,89 statt der abgedruckten 0,88. Ein
> Regressionslauf ueber 70 Modelle und 11.340 Rechnungen zeigt vier bewegte
> Stellen, alle vier doppelt gerundet.
>
> **Neue Modellformen:** `verzweigt` (je Kategorie ein vollstaendiges Modell,
> zwei Ebenen tief), `baender_kategorial`, dazu `kategorie_sonst` und
> `kategorie_mehrdeutig`. Vollstaendig in `claude/ernte-20260913.md`.
>
> **Was als naechstes ohne eine einzige neue Datei geht:** Reihenhaeuser und
> Doppelhaushaelften stehen in JEDEM Brandenburger Bericht als eigenes Kapitel
> 8.3.2 — dieselben 18 PDFs liegen unter `/opt/dealpilot-quellen/`.
>
> **Der Olpe-Punkt unter E1 ist technisch geloest:** `verzweigt` rechnet
> mehrere Regressionen nach Bodenrichtwertbereich. Das Rezept liegt noch im
> ZIP von v1094 und ist noch nicht eingelesen.



**Wo dieser Strang steht (Stand 30.08.2026, am laufenden Prod gemessen):**

```
Prod-Commit  74ae2e3   Tags rollout-20260814 · marktbericht-v1096a-20260814
Prod-Anker   2165738
Register     2150 Saetze · 525 Gebiete · Herkunft param_modell+saatdatei
             {"NW":1109,"BE":2,"ST":2,"TH":2,"NI":41,"BY":1,"HE":2,"BB":2}
Kennzahlen   liegenschaftszinssatz 1078 · bodenpreisniveau 403
             durchschnittspreis 386 · preisentwicklung 215
             sachwertfaktor 52 · erbbauzinssatz 15 · bodenpreisindex 1
```

**Zwei Nummernkreise laufen parallel.** Dieser Strang vergibt `v1084`–`v1097`,
der Haupt-App-Strang `v1148`–`v12xx`. **Nur ein Chat fasst git an** — vor jedem
Rollout absprechen, wessen Release es ist.

**Vor der ersten Codeänderung neu messen** — die Zahlen oben sind vom 30.08.,
der Parallel-Strang lief weiter (zuletzt gesehen v1173b):

```
docker exec dealpilot-mb-backend node -e "fetch('http://localhost:4000/api/v1/marktbericht/register/stand').then(r=>r.json()).then(d=>console.log(d.saetze,d.herkunft,JSON.stringify(d.laender)))"
```

**Nicht über einen frisch gestarteten Node-Prozess prüfen** — der liest nur die
Saatdatei und meldet Zahlen, die es im Betrieb nicht gibt.

> **Beim Einbau am 13.09.2026 nachgemessen** (Staging), damit niemand mit den
> Zahlen vom 30.08. weiterarbeitet:
>
> ```
> v1097 eingespielt?     NEIN — beide ETW-Sperren stehen noch
> GND_JAHRE = 80         steht noch  (CrossCheckService.js Z. 24)
> BAUPREISINDEX = 2.02   steht noch  (Z. 22)
> Register               2158 Sätze (war 2150), weiter 8 Länder
>                        NW 1109 · NI 48 · BE/ST/TH/HE/BB je 2 · BY 1
> ```
>
> **A1, A2 und B1 sind also unverändert offen.** Der Haupt-App-Strang hat seit
> dem 30.08. am Marktbericht gearbeitet (v1332–v1341), aber an der Oberfläche,
> den Feldbeschreibungen und den Erbbaurechtskoeffizienten — **Rechenkern und
> Ernte sind unberührt.**

---

### A · SOFORT

#### A1 — v1097 einspielen — Rest: Test 2 (Erledigtes s. Fertig)

- **Test 2 offen:** dieselbe ETW mit Bruttogrundfläche und Standardstufe gefüllt → im Bericht muss ein Sachwert erscheinen. Braucht einen echten Berichtslauf (Marktbericht-Journal unter v1097). Kommt kein Sachwert: Befund ausdrücklich zurücknehmen, neu diagnostizieren.

---

### B · RECHENKERN

#### B1 — v1098 · Modellvermerk-Leser — Rest (① und ② teils erledigt, s. Fertig)

- **② Rest:** Baupreisindex als Zahl zum jeweiligen Stichtag statt Konstante 1,91 — für Stichtage in der Vergangenheit rechnet die Konstante zwangsläufig falsch. Sätze ohne Bezugszeitpunkt bleiben Sperre.
- **③ NRW-Bewirtschaftungskosten** sind stichtagsabhängig (AGVGA, Ausgangswerte 01.01.2002, Fortschreibung über den VPI); das hinterlegte Paar gilt nur für den 01.01.2015.
- **④ Baujahrsschranke** eines Sachwertfaktors (Vorpommern-Rügen ab Bj. 1990, Brandenburg ab 1984): `vorbedingungen` im Modell, Meldung `ausserhalb_der_stichprobe` statt stumm zu rechnen. Vorher messen, welche Rezepte die Schranke nur im Hinweistext tragen.
- Hüllhorst- und Löhner-Sollwerte gegen das Gutachten neu abnehmen.

#### B1b — Steuerliche Portfolio-Betrachtung — Rest (Erledigtes s. Fertig, v1397)

- **Forward-Betrachtung über Jahre:** eine durchgerechnete Jahresreihe über alle Objekte gibt es nur in der Modellprojektion des Cockpits, mit Näherungen (`ASSUMP`) statt der echten `calc.js`-Pipeline.
- Bewusst außen vor: Verlustverrechnungsbeschränkungen (§ 15a, § 15b, § 10d EStG) — braucht die Steuerbescheide der Vorjahre, ist Steuerberatung.

#### B1c — Der Löhner-Sollwert und die Software gehen auseinander **[NEU 14.09.2026]**

**Beim Regressionslauf aufgefallen, ALTBEFUND — nicht durch die Arbeit vom
14.09. entstanden.** Der Beweis steht weiter unten.

`CLAUDE.md` nennt als Prüfmaßstab für die **Löhner Straße 278** (Kreis
Herford, `05758016`):

> vorläufiger Sachwert 326.649 € × **SWF 0,889 Stufe A**
> (Tabelle 0,899, kRnd −0,01, kBgf 0) = **290.391 €** marktangepasst

**Gemessen liefert die Software 0,841** — und `korrekturen` ist **leer**.
Die in CLAUDE.md genannte Restnutzungsdauer-Korrektur von −0,01 wird nicht
angewandt, weil sie im Registerdatensatz nicht steht.

##### Der Faktor hängt am Bodenrichtwert

| BRW €/m² | Faktor |
|---:|---:|
| 80 | 0,833 |
| 90 | 0,841 |
| 100 | 0,849 |
| 120 | 0,865 |

Kein Bodenrichtwert im plausiblen Bereich führt auf 0,899. Der Sollwert
liegt **außerhalb** dessen, was der hinterlegte Satz hergibt.

##### Warum das kein Schaden vom 14.09. ist

Gemessen gegen den Registerstand **vor** allen Änderungen dieses Tages
(`git show 7b11e27`):

- `"korrekturen": []` steht **31 mal** — im alten wie im neuen Stand
- **31 von 31 NRW-Sätzen rechnerisch identisch** (verglichen wurden `ags`,
  `gebiet_name`, `zweig`, `formel`, `korrekturen`, `stufe`, `kennzahl`)
- Geändert haben sich nur zwei Formatfelder: `vollstaendig` /
  `unvollstaendig_grund` entfallen, `verwendung` / `auflagen` neu — genau
  die verhaltensneutrale Umstellung aus `v1157b`

##### Was zu klären ist — und das ist eine Bewertungsfrage

`CLAUDE.md` kennzeichnet die Löhner-Sollwerte selbst als vorläufig:

> „Sie sind unter der Restnutzungsdauer 18 entstanden — also ohne erfassten
> Modernisierungsgrad. Sobald der Klicktest mit Modernisierungspunkten
> läuft, ändern sich beide Regressionswerte und müssen neu festgelegt und
> **gegen das Gutachten** abgenommen werden."

Drei Möglichkeiten, und nur Marcel kann sie auseinanderhalten:

1. **Der Sollwert ist überholt** — dann gehört er in CLAUDE.md ersetzt,
   nachdem er am Gutachten nachgerechnet wurde.
2. **Die kRnd-Korrektur fehlt im Registerdatensatz** — dann muss sie ins
   Herforder Rezept, und der Bericht ist die Fundstelle.
3. **Der Bodenrichtwert im Testfall ist ein anderer** — 0,899 entspräche
   einem BRW deutlich über 120 €/m². Welcher am Objekt gilt, steht im
   Gutachten.

**Bis das geklärt ist, taugt die Löhner Straße nicht als Prüfmaßstab** —
ein Sollwert, den die Software nie erreicht, macht jede Prüfstrecke rot,
ohne etwas zu zeigen.

#### B2 — `mb.valuation_inputs` wird nicht beschrieben

Die Berichte sind **nicht reproduzierbar** — man kann zwei Jahre später nicht
zeigen, mit welchen Eingangsgrößen gerechnet wurde. Für alles Richtung
Gutachten der schwerste formale Mangel. Braucht eine mb-Migration.

**Vor dem Schreiben die Tabelle lesen** — die Spalten sind nicht dokumentiert:
`docker exec dealpilot-mb-db psql -U mb -d marktbericht -c "\d mb.valuation_inputs"`

---

### C · REGISTER UND QUELLENREGISTER

#### C2 — Kunden-Verlinkung — Rest (Erledigtes s. Fertig)

- Link je **Ausschuss aus der Datenbank** (`mb.gaa_sources`/`gaa_documents`, C1) statt aus der Konstante `quellen_links.js` — keine zweite Wahrheit neben C1.
- Die drei Texte für die drei Fälle (kein Wert / kostenpflichtig / vorhanden) sind erst in einer Fassung formuliert.
- Regeln bleiben: nicht suggerieren, dass DealPilot den Wert liefert · kein Betrag ohne Beleg · nur die Landingseite verlinken, nie das Jahrgangs-PDF.

#### C3 — Admin-View „Ausschuss-Register“ — Rest: Reiter „Bestand“ (Erledigtes s. Fertig)

- Ansicht der Registersätze selbst, read-only, filterbar nach Land / Kennzahl / Ausschuss / Berichtsjahr. Stand 12.10.2026: `register/stand` nur im mb-Container (`api.js:61`), im Haupt-Backend nicht durchgeschleift. Ob v2591 („Register & Ernte“) das inzwischen abdeckt, ist nicht nachgemessen.
- Quellen-Filter „nächste Prüfung fällig“ und „Jahrgang verfügbar > Jahrgang im Register“ (Arbeitsansicht der jährlichen Nachernte).
- Fallen: Admin-API-Wrapper ohne `call()` · eigener SVG-Helfer statt Chart.js · `var(--text)` löst im Admin dunkel auf · Daten in der mb-DB, Weg über den Proxy (bewusst entscheiden).

#### C4 — Sachwertfaktoren ins Register — Rest: Reihenfolge umdrehen (Erledigtes s. Fertig)

- `sachwertfaktor()` fragt weiter zuerst die handgeschriebenen Module (`gutachterausschuss.js:722 ff.`, am 25.10.2026 per grep gesehen): für Minden-Lübbecke (05770) und Herford (05758) wird das Register nie gefragt. Ziel: Register zuerst, Rückgabeform unverändert, die zwei Module (Umrechnungskoeffizienten, Gartenland) als Rückfall.

#### C5 — Ersatzebenen C1 + C2 *(Marcels Entscheidung vom 30.08.)*

**C1 — fremder amtlicher Wert bei nachgewiesener Modellgleichheit**
(ImmoWertA Nr. 9 Abs. 3). Der Nachweis ist **maschinell führbar**, weil jeder
Registerdatensatz seinen Modellvermerk mitführt (GND, RND, BWK-Quote,
Marktmiete). Nur innerhalb desselben Bundeslandes · der Spender muss
lizenzrechtlich sauber sein · der Bericht nennt Spender, Stichtag und den
Modellvergleich Feld für Feld · **Stufe C, nie A**.

**C2 — eigenes Schätzmodell, nur für den Liegenschaftszins, nur nach
bestandener Validierung.** Prüfstand liegt fertig bei:
`c2_validierung.py` (im ZIP von 08.09.). Abnahmekriterien stehen **vor** der
Messung fest: Kreuzvalidierung über die 73 NRW-Ausschüsse ≤ **0,4 Pp** bei
Wohnen, Fremdprobe gegen Niedersachsen ≤ **0,6 Pp**.

**Ehrliche Erwartung: C2 fällt durch.** Grund ist ein Leckage-Befund — Miete
und Kaufpreis stehen in derselben CSV-Zeile wie der Zinssatz, und der Zinssatz
*ist* näherungsweise Reinertrag durch Kaufpreis. Übrig bleiben Objektart und
Bodenrichtwertniveau. **Ein Durchfallen ist ein gültiges Ergebnis**, kein
Fehlschlag.

**Der Sachwertfaktor bekommt C2 nicht** — 52 Datensätze sind keine Basis, und
der Faktor ist konstruktionsbedingt die lokale Eigenheit, die man nicht
fortschreiben kann.

Zurückgestellt: **Anlage 25 BewG** — steuerliche Größe im Verkehrswertkontext,
Bewertungsfrage, gehört Marcel.

---

### D · ZU MESSEN, BEVOR GEBAUT WIRD

Jeder Punkt ist ein Befehl, kein Projekt.

| | Befehl / Frage |
|---|---|
| **`param_modell_ebene_check`** — der erlaubte Wertebereich ist unbekannt. `gemeinde` und `kreis` sind belegt, `gemeinde_verbund` fiel durch und kostete 24 Sätze; **`gaa` und `land` (49 Sätze) liegen im Bestand und sind ungemessen** | `docker exec dealpilot-mb-db psql -U mb -d marktbericht -c "select pg_get_constraintdef(oid) from pg_constraint where conname = 'param_modell_ebene_check';"` |
| **Die DDL von fünf Tabellen** — Rollen bekannt, Spalten nicht: `gaa_sources`, `gaa_documents`, `param_probe`, `param_lauf`, `valuation_inputs`. **Nichts hineinschreiben, was nicht vorher gelesen wurde** | `docker exec dealpilot-mb-db psql -U mb -d marktbericht -c "\d mb.gaa_sources"` (usw.) |
| **`market=seed`** — der alte offene Punkt „Kunden sehen Seed-Daten" ist **nicht belegt**. `MARKET_SOURCE: seed` wird nur geloggt; ob GeoMap läuft, entscheiden `GEOMAP_TOKEN` und `MB_DEMO` | `docker exec dealpilot-mb-backend sh -c 'echo MB_DEMO=[$MB_DEMO]; [ -n "$GEOMAP_TOKEN" ] && echo GEOMAP_TOKEN=gesetzt \|\| echo GEOMAP_TOKEN=LEER'` |
| **NRW-Landesbericht S. 141–142** — enthält er verwertbare Modelle oder nur Spannen? Eine Landesübersicht ohne Korrekturen und Modellvermerk liefert **keinen** Registerdatensatz. **Seite 182 ist sicher wertvoll**: die amtliche Zuständigkeitsliste der 73 Ausschüsse, auf die sich die Kaskade heute nicht stützen kann | erst messen, dann planen |
| **Handel 5,5 % gegen 5,6 %** — Medianliste und Streuungstabelle widersprechen sich, in Projektanweisung *und* Erntedokument. Vermutlich harmlos (Median über alle Sätze gegen die 471 mit Streuungsangabe) | an `lzs.csv` nachmessen, in einem Halbsatz erklären |

---

### E · DER ERNTE-DAUERAUFTRAG

> **Das ist der Punkt, an dem permanent weitergearbeitet wird, wenn sonst
> nichts drängt.**

**Ziel:** für jedes der 16 Bundesländer beide Kennzahlen im Register —
Liegenschaftszinssatz und Sachwertfaktor — plus die Quelle in der Datenbank
(C1). **Stand: 6 von 16 Ländern**, rund 40 % der Einwohner beim Zins, 25 % beim
Faktor.

**Die realistische Obergrenze ist nicht 16.** In fünf Ländern sperrt die Lizenz
die kommerzielle Verwertung. Dort ist das Ziel **der Link plus die ehrliche
Aussage, warum wir nichts führen** — und, wo möglich, eine Anfrage.

#### E1 — Was ohne neue Recherche geht

**Elf Rezepte liegen fertig geprüft** in `v1094/rezepte/` und warten je auf
**eine** Voraussetzung. Die drei teuersten:

| Rezept | fehlt | Aufwand |
|---|---|---|
| **Wiesbaden Vergleichsfaktoren** | zweidimensionale Korrekturtabelle — der Auswerter kann nur 1D | eine Modellform; Sollwert steht bereit: 5.171 − 855 = **4.316** bei 500 m², Bj. 1980 |
| **Hameln-Hannover** | Schlüsselkollision zweier Lagen unter demselben AGS | eine Messung am Dokument, **kein geratener Gemeindeschlüssel** |
| **Northeim** | achtstelliger Gemeindeschlüssel unbestätigt | ein Abruf im Gemeindeverzeichnis |

**Eine fehlende Modellform:** Regression nach Band ausgewählt. Kreis Olpe führt
drei efh-Regressionen nach Bodenrichtwertbereich; zwei stehen heute als
`verfeinerungen:` **ausgewiesen statt gerechnet**.

#### E2 — Die Länder, nach Aufwand pro Einwohner

Abzuarbeiten, sobald das jeweilige Dokument vorliegt (Marcel lädt die
robots-gesperrten selbst — siehe F):

| # | Land / Quelle | Wirkung | Zustand |
|---|---|---|---|
| 1 | **Hamburg** | 1,9 Mio. Einwohner, **ein** Ausschuss | ✅ **VOLLSTÄNDIG IM REGISTER seit v1408** — alle **19 Faktoren** des Produktmodells, Stufe A, Normobjekt 0,7667 getroffen. ~~„Zum Registereintrag fehlt nur die Modellform `produkt_faktoren`"~~ **war doppelt überholt:** die Mechanik gab es seit v1098-WPOT (`konstante` + multiplikative Korrekturen), den Registereintrag seit der Ernte. Zwei echte Rechenfehler wurden dabei gefunden und behoben: der **RND-Deckel** fehlte (v1398, bei RND 80 rechnete Hamburg 3,90 % zu niedrig — bei jedem Neubau) und der **Modernisierungsfaktor** (v1408, Spanne −4,4 % bis +10,8 %). |
| 2 | **NRW-Sachwertfaktoren vervollständigen** | 39 von 73 Gebieten fehlen, darunter Münster, Bonn, Wuppertal, Mönchengladbach, Gelsenkirchen, Aachen | teils robots-gesperrt → Mail an den Oberen GAA |
| 3 | **Brandenburg** | 16 Kreisberichte, seitengenau kartiert; Modellvermerk landesweit über die **VV EW-SW** geklärt (HTML, keine Abbruchseite) | Jahrgangsentscheidung offen (F1) |
| 4 | **Hessen ausbauen** | Lizenz bedingungsfrei | ✅ **13.09.2026: Kassel geerntet** (2 Matrizen, 144 Zellen, rechnet) **+ das Sachwertmodell Hessen landesweit** (2 Matrizen, 850/497 Kauffälle, Stufe C, bewusst ausgefiltert). **Darmstadt fällt aus** — Marktanpassungsfaktoren nur als Streudiagramm, keine Tabelle, keine Gleichung. Nächste: Wiesbaden, Offenbach und die übrigen über `gds.hessen.de` (Downloadcenter, 10 Jahrgänge kostenfrei). Darmstadt hat dafür **Vergleichsfaktoren nach § 193 BauGB als Tabellen** — eigene Kennzahl, eigener Fund. |
| 5 | **Rheinland-Pfalz** | Mainz frei | ✅ **13.09.2026: MAINZ GEERNTET, Stufe A** — der bisher einzige. Der Bericht 2025 druckt die **Funktion** ab (Polynom 3. Grades über den vorläufigen Sachwert) **und ein Anwendungsbeispiel**; beides nachgerechnet, beides zeichengleich (350.000 × 1,44 = 504.000 €). 24 Spannen, 213 Kauffälle, gültig für **alle Teilmärkte** — der Bericht prüft die Objekttypen einzeln und stellt fest, dass sich die Trendlinien überlagern. Lizenz: „nur mit Quellenangaben gestattet". **Offen bleibt der Landesbericht** („Vervielfältigung nur mit Erlaubnis") und die Lageanpassung, die Mainz selbst nicht beziffert. **Als Nächstes:** die übrigen RLP-Ausschüsse und die landesweite Zwischenauswertung des Oberen GAA (Sachwertfaktoren + Liegenschaftszinssätze EFH/ZFH zum 01.01.2025, `gutachterausschuesse.rlp.de`). |
| 6 | **Mecklenburg-Vorpommern** | Ludwigslust-Parchim ist der einzige verwendbare Ausschuss | ✅ **04.10.2026 GEERNTET: 7 Liegenschaftszinssätze, Stufe A.** ⚠ **Die Sperre vom 13.09.2026 war falsch** — das Zitat unten endet mitten im entscheidenden Satz. Am Originalimpressum (S. 2) steht er vollständig: *„Auszugsweise Wiedergabe mit eindeutigen Quellenangaben verbunden mit der Zusendung eines Belegexemplars an den Herausgeber **ist ohne Genehmigung gestattet**."* Wortgleich mit Schwerin — **gemeinsame Geschäftsstelle**. `swf-mv.json` hatte die Lizenz die ganze Zeit richtig erkannt; nur hier stand die Falschaussage, also dort, wo entschieden wird. Geerntet: ezfh 3,7 · rhdhh 4,5 · efh_rmh 4,2 · we_v 3,9 · wgh 6,7 · mfh_bis6 5,4 · mfh_ueber6 6,2 (`ludwigslust-parchim.json`, Tabelle 31, S. 66). Belegexemplar ist eine offene Auflage. **Der alte Eintrag zum Nachlesen:** ⛔ 13.09.2026 geprüft: LIZENZ SPERRT. Der Bericht ist frei abrufbar (3,6 MB), aber das Impressum sagt: *„Der Bericht über den Grundstücksmarkt ist urheberrechtlich geschützt. **Vervielfältigungen sind nur mit Genehmigung des Herausgebers gestattet.** Auszugsweise Wiedergabe mit eindeutigen Quellenangaben verbunden mit der Zusendung eines Belegexemplars."* Nicht übernehmen — MV gehört zu F2 (Anfrage). |
| 7 | **Schleswig-Holstein** | eine Anfrage öffnet **alle 15** Ausschüsse | F2 |
| 8 | **Niedersachsen-Sachwertfaktoren** | liegen hinter Tableau-Dashboards, nicht im PDF | ✅ **13.09.2026: der Weg steht, erster Ausschuss geerntet.** ~~F2 (LGLN)~~ war überholt — die Lizenz (`dl-de/by-2-0`) erlaubt es längst. **Landkreis Wolfenbüttel** ist im Register (30 Stützpunkte + 3 Korrekturkurven, Stufe B). **Der Abrufweg, der trägt:** frische URL mit `?Brw=…&Sach=…` plus **7 Sekunden warten**, dann den Ergebnisbereich zoomen — vier Messungen je Durchgang. Messreihen im selben Tab scheitern am Renderer-Timeout. Damit sind die übrigen niedersächsischen Ausschüsse und **beide Kennzahlen** (8 Teilmärkte Liegenschaftszins, 4 Sachwertfaktor) erreichbar. Einzelheiten in E2-NI unten und `claude/ernte-20260913.md`. |

**Gesperrt und nur über eine Anfrage erreichbar:** Sachsen (sechs Vermerke
einzeln am Dokument gelesen, alle sperren die kommerzielle Verwertung) ·
Baden-Württemberg (dort zusätzlich **Darstellungsform** —
Sachwertfaktoren als Streudiagramm **ohne Zahlentabelle und ohne Gleichung**,
an sieben Ausschüssen belegt).

> **Bremen und Saarland standen hier bis zum 14.09.2026 — beide zu Unrecht in
> demselben Topf.** Gemessen und mit v1396 ins Quellenregister geschrieben:
>
> - **Bremen ist nicht gesperrt, sondern leer.** Der Ausschuss leitet keine
>   Sachwertfaktoren ab und schreibt das in Kapitel 8.4 seines Berichts selbst
>   (unzureichende Personalausstattung). **Der 50-€-Vollbericht enthält sie
>   ebenfalls nicht** — eine Anfrage wie eine Zahlung wären hier vergeblich.
>   Bremerhaven dagegen hat sie, ab Seite 31, hinter der Kasse.
> - **Das Saarland ist weder gesperrt noch leer, sondern zentral.** Nicht der
>   örtliche Ausschuss veröffentlicht, sondern die Zentrale Geschäftsstelle im
>   Grundstücksmarktbericht Saarland (so der Saarbrücker Bericht selbst,
>   Kapitel 7.3). Das Hindernis ist technisch: **`saarland.de` gibt unserer
>   Server-IP durchgehend HTTP 403**, auch auf der Startseite — der
>   Thüringen-Fall. **Marcel kann den Bericht von seinem Rechner holen**, dann
>   ist das Saarland erntbar.
>
> Beides steht mit Fundstelle in `claude/ernte-20260913.md` und als Eintrag in
> `quellen_links.js`; der Kunde bekommt dort den Weg statt einer Leerstelle.


### E2-NI · NIEDERSACHSEN — Rest (Erledigtes s. Fertig)

- Nachernte 2027 nach `tools/swf-register/ernter/vizql/README.md` (Abschnitt „Die Nachernte 2027“).
- Deckung je Ausschuss und Teilmarkt (8 Liegenschaftszins-, 4 Sachwertfaktor-Teilmärkte) gegen das Register messen, nicht annehmen. Prüfstand ist der Kalkulator selbst: Eingabe dort = Antwort aus dem Register, zeichengleich.
- Messbefunde vom 13.09. (Normobjekt 120 m² · RND 40 · Stufe 2,5, drei Korrekturkurven, Stützpunkte) in `claude/ernte-20260913.md`.

#### E3 — Die Regeln, die bei jeder Ernte gelten

- **Lizenz und Inhaltsverzeichnis im ERSTEN Abruf zusammen lesen.** *Kiels
  Daten wären lesbar gewesen; die Lizenzprüfung kam zu spät.*
- **Die Lizenz ist jahrgangsgebunden.** Derselbe NRW-Landesbericht trägt 2016
  `by-2-0` und 2025 `zero-2-0`.
- **robots-Sperre und Captcha sind Ansagen, keine Hürden** — auch nicht über
  einen ferngesteuerten Browser. **Kostenpflichtige Berichte NIE abrufen.**
- **`pdftotext -layout` statt WebFetch.** Die WebFetch-Grenze ist eine
  Textmenge, keine Seitenzahl — Abbruch zwischen Seite 21 und 55, über zehn
  Läufe gemessen. `pdftotext` schafft 458 Seiten am Stück.
- **Kein Registerdatensatz ohne bestandenen Prüfstand.** Der Prüfmaßstab ist
  das **Anwendungsbeispiel des Dokuments**, nie eine selbst gerechnete Zahl —
  einschließlich der Rundung.
- **Die Zählprüfung ist nicht verhandelbar.** Beim fehlerhaften Suchmuster vom
  11.08. gingen Monotonie, Wertebereich und Anwendungsbeispiel **alle** durch —
  nur das Nachzählen fand die Lücke.
- **Nach jedem Saatlauf `docker restart dealpilot-mb-backend`** — das Register
  liegt im Speicher.
- **Quellenregister-Zeile mitpflegen** (C1): Status, Jahrgang, nächste Prüfung.

Vollständiger Ablauf: Block 04, Abschnitt „Wie die Ernte abläuft".

---

### F · HÄNGT AN MARCEL, NICHT AM CODE

**Nicht selbst versuchen — hier ist eine Entscheidung oder ein Browser nötig.**

| | | Gewinn |
|---|---|---|
| **F1** | **Entscheidung: Brandenburg-Liegenschaftszins auf Jahrgang 2023 freigeben** (Lizenz belegt) statt auf 2025 zu warten (ungeklärt) | **+10 Gebietskörperschaften** für eine Antwort |
| **F2** | **Vier bis sechs Mails.** Oberer GAA NRW (Text liegt seit 11.08. fertig im Projekt — die Berichte sind kostenfrei und Zero 2.0, **gesperrt ist nur der Verteilweg**) · LGLN Niedersachsen `oga@lgln.niedersachsen.de` · LVermGeoSH · LVermGeo Sachsen-Anhalt · Vogtlandkreis oder Tübingen · München | LGLN öffnet 9 Ausschüsse, LVermGeoSH **alle 15** |
| **F3** | **Sechs PDF im Browser laden und anhängen** | siehe Tabelle unten |
| **F4** | **Drei einzelne Seiten:** Hamm (S. 64/65), Krefeld (S. 66), Kreis Unna (Kap. 8.1) | drei NRW-Sachwertfaktoren, Tabellen sind geerntet und geprüft |
| **F5** | **Entscheidung: RLP-Landesbericht kaufen?** ✅ **Preis bestätigt 14.09.2026: 150 € PDF** (200 Druck, 300 kombiniert, LVermGeo-GeoShop) — die frühere Spanne „150 gegen 28" ist damit erledigt. Inhalt am Verzeichnis belegt: **fünf** Objektarten-Gruppen Sachwertfaktoren (4.2.2 bis 4.2.6) **plus** Liegenschaftszinssätze (4.3). Offen bleibt **nur** die Lizenz: „Vervielfältigung nur mit Erlaubnis", aber „Wiedergabe von Daten jedweder Art … mit Quellenangabe gestattet" — zwei Sätze, die verschieden weit gehen. Einzelheiten unter **F5** weiter unten | **ein Bundesland, 4,1 Mio Einwohner, beide Kennzahlen** |

#### F5 (12.09.) · ⏸ ZURÜCKGESTELLT 12.10.2026 — Landesgrundstücksmarktbericht RLP, 150 €

> **Marcels Entscheidung am 12.10.2026: „wir kaufen den bericht erst
> nicht aber bitte weis mich drauf hin wenn wir das nächste mal
> ernten."**
>
> Also **nicht gekauft, aber nicht verworfen.** Die Vorlage unten bleibt
> vollständig stehen — sie ist am Inhaltsverzeichnis des kostenfreien
> Auszugs belegt und veraltet nicht so schnell wie eine Preisangabe.
>
> **⚠ WIEDERVORLAGE: beim nächsten Erntelauf.** Wer eine Ernte für ein
> weiteres Bundesland plant, prüft zuerst diesen Punkt — 150 € für
> 4,1 Mio Einwohner mit beiden Kennzahlen in EINEM Dokument ist der
> beste Schnitt, den die Ernte bisher gefunden hat. Vor dem Kauf die
> **Lizenz klären**, nicht vermuten: das Impressum verbietet
> „Digitalisieren, Scannen sowie Speicherung auf Datenträgern" ohne
> Erlaubnis des Herausgebers.

#### F5 (12.09.) · KAUFENTSCHEIDUNG: Landesgrundstücksmarktbericht RLP, 150 € **[NEU 14.09.2026]**

**Das ist die klarste Kaufvorlage, die die Ernte bisher hervorgebracht hat** —
und das Gegenstück zur Bayern-Empfehlung („nicht kaufen").

##### Was drinsteht, gemessen am Inhaltsverzeichnis

Der kostenfreie Auszug (Kapitel 1–3, 105 Seiten) **enthält das vollständige
Inhaltsverzeichnis** — damit ist belegbar, was der Vollbericht führt, ohne ihn
zu haben:

| Kapitel | Inhalt | Seite |
|---|---|---:|
| 4.2.2 | Sachwertfaktoren Ein-/Zweifamilienhäuser | 116 |
| 4.2.3 | Sachwertfaktoren Wohnungseigentum | 127 |
| 4.2.4 | Sachwertfaktoren Mehrfamilienhäuser | 136 |
| 4.2.5 | Sachwertfaktoren Wohn-/Geschäftshäuser | 143 |
| 4.2.6 | Sachwertfaktoren Wirtschaftsimmobilien | 148 |
| 4.3 | Liegenschaftszinssätze (ab 4.3.2 EFH/ZFH S. 158) | 156 |

**Fünf Objektarten-Gruppen plus Liegenschaftszinssätze, landesweit** — beide
Kennzahlen der Ernte in einem Dokument.

##### Warum das anders liegt als Bayern

| | Bayern | Rheinland-Pfalz |
|---|---|---|
| Preis | ~800 € für 13 Einzelberichte | **150 €**, ein Dokument |
| Struktur | dezentral, je Ausschuss | **zentral**, Land führt selbst |
| Einwohner | 13,2 Mio (Teilabdeckung) | **4,1 Mio, vollständig** |
| Zusatz | — | webgestützter Immobilienrechner + Vergleichsfaktorenlisten |
| Empfehlung | **nicht kaufen** | **kaufen — nach Lizenzklärung** |

Bezug: LVermGeo-GeoShop, 150 € als PDF (200 gedruckt, 300 kombiniert),
umsatzsteuerfrei, Versand per E-Mail.

##### Die Lizenz — und warum sie zu klären ist, nicht zu vermuten

Das Impressum sagt **wörtlich**:

> „Vervielfältigung dieses Marktberichtes ist nur mit Erlaubnis des
> Herausgebers gestattet. Als Vervielfältigungen gelten z. B. Nachdruck,
> Fotokopien, Mikroverfilmung, Digitalisieren, Scannen sowie Speicherung auf
> Datenträgern. **Eine Wiedergabe von Daten jedweder Art ist nur mit
> Quellenangabe gestattet.**"

**Zwei Sätze, die verschieden weit gehen.** Der erste verbietet die
Vervielfältigung des *Berichtes* — der zweite erlaubt die Wiedergabe von
*Daten* mit Quellenangabe. Unser Register führt den Quellenvermerk ohnehin je
Datensatz (`quellenvermerk`).

**Das ist eine Rechtsfrage, keine technische.** Sie gehört vor dem Kauf
geklärt, am besten durch eine kurze Anfrage beim Oberen Gutachterausschuss —
dieselbe Mail, die ohnehin für NRW, LGLN und LVermGeoSH offen ist (F2). Eine
Antwort deckt dann Kauf und Verwendung.

##### Was ohne Kauf gilt

Der kostenfreie Weg in Rheinland-Pfalz **endet bei Mainz** (im Register,
Stufe A). Gemessen:

- **Koblenz veröffentlicht keinen eigenen Bericht mehr** und verweist
  ausdrücklich auf den Landesbericht.
- Die sechs Bereichsausschüsse (Osteifel-Hunsrück, Rheinhessen-Nahe,
  Rheinpfalz, Westeifel-Mosel, Westerwald-Taunus, Westpfalz) stellen auf der
  Landesseite **nichts** bereit — dort steht „Zur Zeit liegen keine weiteren
  Informationen vor".
- Eigene Berichte gibt es nur für Kaiserslautern, Koblenz, Ludwigshafen,
  Mainz, Trier und Worms, zu beziehen **bei den Städten selbst**; über den
  GeoShop laufen sie nicht.

##### Nebenbefund: ein Zugang, der falsch ausgewiesen war

`LAND_QUELLEN['07']` führte `zugang: 'kostenfrei'`. Das stimmte nicht — und
ein Zugang, der als kostenfrei geführt wird und es nicht ist, schickt den
Nutzer zweimal los. Korrigiert auf `kostenpflichtig`, mit dem vollständigen
Weg im Hinweis.


**Die sechs PDF (F3), alle frei, Lizenz geprüft, Seitenzahl gemessen:**

| # | Dokument | Inhalt | Seite |
|---|---|---|---|
| 1 | **NRW-Landesbericht 2025** | SWF-Übersicht aller 73 Ausschüsse · **amtliche Zuständigkeitsliste** | 141–142 · **182** |
| 2 | **Hamburg** Immobilienmarktbericht | Sachwertfaktor · Liegenschaftszins | 117 · 116 ff. |
| 3 | **Brandenburg**, 16 Kreisberichte | seitengenau kartiert | `_fehlend.md` |
| 4 | **Mainz** GMB | Sachwertfaktoren · Liegenschaftszins | 49 · 64–94 |
| 5 | **Kassel / Darmstadt** | Bodenpreisindex · Vergleichsfaktoren **mit Anwendungsbeispiel** | 24 · 35–40 |
| 6 | **Ludwigslust-Parchim** | beide Kennzahlen | 63 · 65 |

---

### G · BETRIEB UND AUFRÄUMEN

- **`tools/abnahme.sh` im Repo ist die kaputte Host-Fassung.** Sie wertete mit
  `node -e` auf dem **Host** aus — Staging hat Node 18, **Prod hat kein node
  auf dem Host**. Ergebnis: dreizehn Fehlalarme, während das Serverlog sauber
  meldete. Die richtige Fassung liegt auf Prod unter `/tmp/abnahme.mjs` und ist
  **nicht committet** — `/tmp` überlebt keinen Neustart.
  **Im nächsten Paket an ihren Platz committen.**
- **Reste auf Staging:** `*.pre-v1094`, `*.pre-v1095`, `*.pre-v1096*`,
  `patchesold/` und eine Datei namens **`tname`** (zerschossener
  `hostname`-Aufruf).
- **Konsolidierung der beiden Marktbericht-Projektanweisungen** zu einer
  Fassung. Rezept steht im Nachtrag, Abschnitt 6. Gehört an den **Anfang** einer
  Sitzung, mit dem Originaltext im Zugriff — nicht aus dem Gedächtnis.
- **Aus einem anderen Workstream, ebenfalls uneingespielt:**
  `kpa-standalone.zip` (Kaufpreisaufteilung, Workstream **(A)**), seit 04.09.
  Kollidiert nicht mit v1097 — aber **nur ein Chat fasst git an**.

---

### H · WAS NICHT VERIFIZIERT IST

Damit es niemand für gemessen hält:

- **Der Klicktest zu v1097** (A1) — die eigentliche Bestätigung des Befunds
- **Der geänderte KI-Prompt** — braucht einen Lauf mit `KI_GEGENRECHNUNG=1`
- **Der Serverstand seit dem 30.08.** — vor der ersten Codeänderung neu messen
- **Die DDL der fünf Tabellen** und der Wertebereich von
  `param_modell_ebene_check` (D)
- **Die C2-Validierung** — Prüfstand getestet (Selbsttest **und** Gegenprobe auf
  Rauschdaten), aber nie gegen echte Daten gelaufen
- **`market=seed`** — ein Etikett, kein Befund (D)
- **Der Preis des RLP-Landesberichts**

---

## Fertig
- **v7300/v7300a Connector Quick-Check Runde 2: ein Hochladen, weiter von selbst, Zwischenspeicher, eine Auswertung mit Herkunft** (10.12.2026, nur Staging): Punkte 1 bis 6 und A (15 Dateien, Hochladen ohne Rückfrage, Weiter-Nachricht der Ansicht, Zwischenspeicher mit 7-Tage-Takt mcpZwischen und Übernahme nach Art und Jahr, akquise_expose ohne eigene Auswertung mit einer Bewertungsfrage, Karte „So gerechnet“). Prüfer mcp-zwischenspeicher 54. Offen: Abnahme in Claude, 16 Altdateien (quelle claude ohne Objekt) auf Prod, Prod-Rollout. Details wissen/2026-12-10.md.
- **v7290/v7290a Mietpotenzial mit Ort, Herkunft, Stufen, Leerstand, CSV** (10.12.2026, df3db0e79, 17b748263, nur Staging): Runde 2 Nachträge B (ohne B.5) und C, Punkte 7 (für Mietpotenzial), 8, 9. Rest der Runde 2 offen (A, 1 bis 6, 10, 11, B.5). Details wissen/2026-12-10.md.
- **v7280 Hausbild statt Lagekarte, Angebotsmieten kostenlos** (10.12.2026, fca2e86ff, 85b802689, 17518df4c, a10612304, nur Staging): Objektfoto bzw. Foto aus Unterlagen/Exposé statt Karte in `wohnung_bewerten`, Angebotsmieten als „aktueller Marktdurchschnitt“ ohne Kontingent. Rücklage-Anteil bewusst nicht gebaut (Marcel). Rest: Exposé-Foto in Claude abnehmen.
- **v7260 Sonderumlage und Hausgeld aus Unterlagen ins Objekt** (09.12.2026, b09d5ae1a, nur Staging): Sonderumlage über die Kette der App (`sonderumlagenAus → uebernehmen → weg_su`, gespiegelt), alt/neu mit Fundstelle in der Rückfrage von einlesen_uebernehmen, akquise_anlegen, quickcheck_uebernehmen; Hausgeld laut Wirtschaftsplan in hg_ul/hg_nul/weg_r nur leer, Quick-Check-Ansatz bleibt bei Widerspruch. **Rest:** kein Objektfeld für den Rücklagenstand (Vorschlag Feld „Rücklage Anteil Wohnung“), Abnahme Marcel, dann Prod.
- **v7250 gehaltene Werte bei der Übernahme, Stufen ohne Objekt** (09.12.2026, 1417cef1a, nur Staging): Quick-Check-Eckdaten bleiben, weitere Felder aus Unterlagen mit Fundstelle; Live-Prüfer `mcp-unterlagen-pruefen.live.cjs`. **Rest:** Sonderumlage, Rücklage und Hausgeld laut WEG-Protokoll gehen noch nicht ins Objekt (keine Objektfelder).
- **v7220/v7230/v7240 Bewertung und Quick-Check im Connector, Eingabemaske mit Reitern** (09.12.2026, ee816b1b3, a5910b661, nur Staging 96242a16f): `wohnung_bewerten` (Adresse → Kauf-€/m² und Mietspanne, mit Angaben Vergleichsmiete mit Aufbau und Investor-Ansatz, Karte, Stufen 1 bis 3), Quick-Check wie in der App, Kaufpreis für Ziel-Cashflow, Wunschmiete eingeordnet, Risiken und Sonderumlagen aus allen Unterlagen, Maske „Annahmen ändern“ mit Reitern. Prüfer `mcp-bewertung-pruefen` 71 Punkte. **Rest:** Abnahme Marcel (Optik, Kartenstil, Marktdurchschnitt nur mit Stufe 1), dann Prod.
- **Akquise-Gesamtvideo Runde 2** (09.12.2026, 2a5478205, Prod 92621e0bc): Vorspann/Abspann wie die Videothek, Kapitel „Grobeinschätzung in Sekunden“ mit Kennzahlfeld, Hochformat mit Ausschnitt je Szene, Ü4 als v1209b (549 s). Werbeordner neu, Freigabe Marcel offen.
- **Akquise-Gesamtvideo** (09.12.2026, 30c5c8cc3, Prod ce49ca8): Erklärvideo 16:9 mit 11 Kapiteln in der Videothek (Ü4), Kurzfassung und Werbefilm 9:16/4:5 im Werbeordner zur Freigabe, Endprüfung ohne private Angabe. Offen: Hub-Szene mit Kennung und Aufgabe „Exposé zuordnen“ fehlt (Hub legt die Aufgabe nicht an, Outlook-Aufnahme unbrauchbar), Marcels Freigabe des Werbepakets.

- **07.12.2026 · v6490 Ablage: Objekte als Ordner mit Vorschaubild (nur Staging, c1f7b4ee7, 64aea4caf):** Marcel „1–4 ja so machen“: leere Standardordner eingeklappt ans Ende, Allgemein ans Ende, Bestand vor Ankauf vor Verloren je nach Nummer, Fenster am Objekt ohne Ablagefeld. Objekte im Explorer mit Vorschaubild, Übersicht als Kacheln, direkt in Einstellungen › Dokumente. Prüfer `ablage-ordner-pruefen` 48. Prod offen (mit v6470).
- **07.12.2026 · v6480/v6485/v6486 Haus: Geschosszahl laut Modell des Ausschusses unter „Anzahl Etagen“ (nur Staging, da4dec49d, 16edcccae, Merge 7bbcebeb4):** Marcel „ja“ zum Feld Vollgeschosse und „wir haben aber ein Feld Anzahl Etagen“. Kein zweites Feld, sondern eine kleine Zeile IN der Zelle „Anzahl Etagen“ (Feld `vollgeschosse`), nur EFH/ZFH/DHH/RH und nur, wo das IRW-Modell an der Adresse die Geschosszahl führt (mb `POST /irw/geschosse`). Beschriftung je Zählweise: Minden-Lübbecke, Lippe „davon Vollgeschosse“ (Vorschlag aus NHK), Siegen und Mönchengladbach „Geschosse laut Modell des Ausschusses“. „Anzahl Etagen“ wird beim Haus weiter nicht als Vollgeschosse gelesen. Fehlt-Text beim Haus korrigiert (seit v2660 „Etagen gesamt“). Prüfer irw/objekt-mapper/wertermittlung/saat/buster RC 0. Nicht auf Prod. Abschnitt `vollgeschosse-feld` in wissen/2026-12-07.md.

- **07.12.2026 · v6470 Eine Ablage: Objekt › Ordner › Dateien (nur Staging, 88816482f, 7990e84da):** Einstellungen › Dokumente, das Fenster „Ablage“ am Objekt und die alte Liste zeigen denselben Explorer aus einer Quelle. Oben Allgemein (ohne Objekt), dann je Objekt Nummer, Anschrift, Bestand/Ankauf, darunter Standardordner, eigene Ordner, Unterordner, die Dateien des Objekts. Ordner gehören zu einem Objekt (Migration 152). Prüfer `ablage-ordner-pruefen` 38. Prod offen, Abnahme durch Marcel.

- **02.12.2026 · v5700 Potenzial erst mit vollständigen Eingaben (Prod, main 1658a228e, staging 9f9a52f27):** Beim Öffnen von Westerfeldstr. 146 rechnete `rechnen()` vor dem Mietspiegel und speicherte Zielbild 845.000 statt 880.000 € ohne Neuvermietung. Jetzt wartet es auf Mietspiegel und Marktbericht, ein überholtes Ergebnis wird nicht mehr abgelegt. Prod: ein Kunden-MFH ist Verdachtsfall, nicht angefasst (Selbstheilung beim Öffnen).

- **02.12.2026 · v5640 landing-dealcheck-zustand-1 (Prod 8f0c4747a, 3c0389f1f):** Deal-Check mit Zustand (mod_punkte), Haus-Check-Zins stufenlos wie die App, Oberwert nur aus mietanker (oben_wohnung), schnellcheck-Speicher am Kalibrierstand, Menü Haus-Check auf #dealcheck. **Offen:** Demo landing-haus-hero-1 (eigener Selbstnutzer-Kopf auf haus-check.html) nur Staging (200c5132c, 9c2443ca5), wartet auf Marcel.

- **02.12.2026 · landing-perf-1 Startseite mobil (Prod, main eb8b2e115, 083314fdd):** Hero-Poster WebP, je Breite vorgeladen, Handy-Poster ohne Umweg über das Seitenende, Kachel hero-400.webp, preconnect App-Domain; Lighthouse mobil 76/5,9 s → 87–88/3,8–3,9 s (Streuung bis 78/5,4 s); Google-Extended in robots.txt erlaubt; Caddy-encode market-rates; Staging-Landing X-Robots-Tag noindex. Offen: LCP unter 2,5 s (13 Stylesheets, videos.json doppelt).

- **01.12.2026 · landing-seo-7 SEO/GEO (Prod, main 5d293542c, 95a915279):** robots.txt mit erlaubten KI-Suchcrawlern und gesperrten Trainings-Crawlern, sechs Ratgeberseiten (Mietrendite, AfA, Finanzierung, Excel oder Software, Kapitalanlage, Portfolio) und Glossar (24 Begriffe), eine Entität im JSON-LD (#organisation Junker Solution, #software DealPilot), WebPage und Breadcrumb auf elf Seiten, llms.txt, Sitemap-lastmod aus git (tools/sitemap-lastmod.mjs), Prüfer tools/landing-schema-pruefen.mjs, GEO-Monitoring (Dateien/Konzepte/GEO-Monitoring.md). Offen: erster eigener GEO-Lauf, LCP Startseite 6,2 s (Rückfrage), externe Schritte Marcel (Bing, Adressänderung, Bewertungsportale, Social-Profile), Entscheidung Google-Extended.

- **01.12.2026 · v5630 Newsletter-Einwilligung (Prod e5e087c11):** Häkchen bei der Registrierung kommt an (vorher still verworfen), Double-Opt-in, Abmeldelink mit List-Unsubscribe, Schalter in Einstellungen, Werbesperre im Betriebsmodus, Admin-Vorlage Black Week. Prüfer newsletter-einwilligung-pruefen 51/51. Offen: 0 Empfänger, Versand nur durch Marcel.

- **30.11.2026 · W- Wunsch Portfolio-Strategie, erledigt · v5450a2 Angebotswert immer daneben (Prod 1.0.281):** Feld `angebotswert` in `cross_check`, GET /objects/history und Schnittstelle `marktbericht.verlauf[]`, auch neben amtlichem Wert, mit Abweichung zum amtlichen und zum führenden Wert. Führendes Verfahren unverändert. Commits staging `efc4c4d86`, Prod `5a705921a` + `8d174ba87`. Offen bei Marcel: Zeile zur Plausibilisierung im Profi-Bericht ja/nein.

- **30.11.2026 · v5370f6 bis v5370f6e (F6, Staging):** DSCR in „Das Wichtigste“ aus dem Kern, ViVi-Euro mit 2 Stellen, fällige Staffelstufen werden Ist (§ 557a BGB, Index nicht), nächste Erhöhung auf den zulässigen Wert, vivi-pruefen unter Windows grün, Erbbaurecht-Rechenweg im PDF in ganzen Euro, Profi ohne doppeltes „je Jahr“. Commits b21e21558 bis 3751c48d9. Offen: Staffel bei Einzelobjekten ohne Einheitenliste.


- **30.11.2026 · v5340e4–v5340e4b · Erbbauzins Kreis Herford 3 % ins Register (GMB 2026 Kap. 7), Rechenweg Erbbaurecht Zeile für Zeile in Marktbericht Web/PDF/Profi und Haus-Check, Erbbaurecht als Eingabe im Haus-Check der Landing, Erbbau-Kasten zeigt die Rechnung des Berichts** (staging `42e30d8b4`, `d035d3770`, `514881c69`): Habighorst 17 Bericht 630: 421.574 € statt 374.649 €. **Offen:** Erbbaurechtsfaktoren NRW (Herford keiner), GMD-Jahrgang 2025 der Erbbauzinssätze (16 Werte, Liste `Dateien/Register/Erbbauzins-NRW-2026-11-30.md`) ins Register.
- **30.11.2026 · v5320e3–v5320e3c · Erbbaurecht nach ImmoWertA, Außenanlagen-Regelansatz, Begriff als Tooltip** (staging `0418fd0f2`, `9cf70cad3`, `fcbd9dd49`, `273e0ab3e`): Kapitalisierung und Abzinsung mit dem Liegenschaftszins des Berichts, angemessener Erbbauzins örtlich, sonst hilfsweise der Liegenschaftszins (ImmoWertA 50.1, 50.(2).1, 50.(2).5), § 193 BewG nur noch Rückfall ohne Bericht. Bodenwert roh (§ 50 Abs. 2 Nr. 1, Anhang G). Prüfer gegen ImmoWertA Anhang G Fall (1) und (2). App-Wertanker nimmt den Erbbaurechtswert des Berichts (463 € weg). Außenanlagen nach Modell automatisch, wenn nichts eingetragen. KI-Prompt Balkon/Terrasse neutral. Tooltip „Erbbaurecht, umgangssprachlich Erbpacht“ in App, Marktbericht-Web, Profi-Bericht, im PDF einmal ausgeschrieben. KI-Text im Web ohne Semikolon. Habighorst 17 neu bewertet (Bericht 629): 374.649 € statt 423.541 €. Herleitung `Dateien/Konzepte/Erbbaurecht-Bewertung-2026-11-30.md`. **Offen:** Erbbaurechtsfaktoren und örtliche Erbbauzinssätze ernten (Herford fehlt), Erbbau-Kasten im Reiter Objekt rechnet weiter mit dem Kaufpreis als Volleigentum (210.453 €), Ebene C ohne Fall mit Regelansatz.

- **30.11.2026 · v5290f5–v5290f5b · Befunde P1/H1/F3** (staging `bccdb8af2`, `ba894a52`, `df8cd25e9`): Zeitraum bis heute, Beleihung heute im Bestand, Bank-PDF als Anhang, Rückfragen im DealPilot-Design in Deal-Aktion und Ankauf-Stand, künftige Mieterhöhung, Marktbericht-Kundentext, zielerreichung-pruefen 58/58. Offen: Cashflow heute im Bestand (erstes Jahr), rund 120 Browser-Dialoge in anderen Bereichen (Liste in wissen/2026-11-30.md).

- **30.11.2026 · v5170m1, v5190m1a/b · Mietkette M1: zulässig neben Maximum, ohne Bremse zählt der Markt** (staging c8bf0cedf 60298628e 7eb70e8c7, main b75328bba 0a3d28ba3 1e4822af9 f153df66c, Prod 1.0.267). Marcel 30.11.: „ja setz alle 3 sachen so um wie du meinst“. Rest: Zielmiete-Deckelung „wistg“ auf Oberwert × Faktor, PotenzialService/Deal-Check ohne Marktdurchschnitt, Video M26.
- **26.11.2026 · v5070 · Handy-Menü wieder wie am Schreibtisch, Schublade schmaler** (staging `988e8440`, main `34f026ff` `a74d10f6`, Prod 1.0.232). Marcel 26.11.: v5000 sah anders aus als am Schreibtisch, Leiste zu breit. Reiter-Karten 84×44 statt einzeilig, Schublade 280 statt 359 px bei 390, Anschrift zweizeilig neben Knöpfen und Score. Schreibtisch unverändert gemessen.
- **25.11.2026 · v5000–v5000c · Handy: Menüband kompakt, lange Feldtexte ins ⓘ, Portfolio-Cockpit bei 390/822 px** (staging `0ba16f76` `6d5716e6` `4977d183` `014a7814`, main `b9b6dc0b`, Prod 1.0.228). Marcel 25.11.: Menüband „nicht so breit“, Mieterhöhung-Text in den Tooltip, Portfolio-Cockpit am Handy im Stil der anderen Tabs.
- **16.11.2026 · v3480–v3481a · N165 Kanzlei-Mappe: AfA-Warnung vor 1925, Jahresabschluss und BMF-Anlage im einheitlichen Dokument, Kaufpreisaufteilung nachgeschärft** (`bbdab0e7`, `1b413d97`, `da774b28`, nur Staging). Warnung „AfA-Satz prüfen: Fertigstellung vor 1925“ (Steuer-Reiter, Steuer-PDFs, Anlagenspiegel, Überführung), still bei eigenem Satz; Typ `jahresabschluss`; BMF-Anlage-Inhalt in der Kaufpreisaufteilung; Veranlagungsart in den Steuer-PDFs; GmbH-Verlust ohne „Erstattung“; Anlage V Zeile 38/87 ohne interne Begriffe; Vertragstext ohne Abschlag-Satz, RND nur je Objekt, kein § 199 BewG, Abschreibung je Aufteilung mit Spanne. Prüfer `steuer-audit-pruefen` 99 grün. PDFs `Dateien/Steuern/PDF-aus-der-App/20–23`. Rest → N166.
- **16.11.2026 · v3470–v3472 · Kanzlei-Mappe neu, Überführung als Gruppe, Steuer-Mappe im einheitlichen Design** (`4aac3746`, `0067178a`, `b254aa39`, nur Staging). Marcel 16.11.: Mappe mit den zwei zuerst gekauften Objekten, alle Felder befüllt, Überführung einer Gruppe nach und nach in eine bestehende GmbH; Korrektur: „du hast da die alten Vorlagen genommen“. **Befund:** der Cockpit-Knopf „Steuer-Mappe erstellen“ lief immer über die jsPDF-Fassung (`exportSteuerMappePDF` war nicht in `dok-weiche.js`); der Assistent speicherte das eingefrorene Privatobjekt ohne `calc()` (Steuersätze mit voller Jahresmiete im Stichtagsjahr). Mappe: `Dateien/Steuern/` 00, 03, 04 + `PDF-aus-der-App/` 10–17; Testkonto `tools/steuer-mappe-testkonto.js`.
- **16.11.2026 · v3460/v3460a · E-Mail an den Kunden bei Rückmeldung (Marcel 16.11.: „E-Mail an den Kunden kann man im Portal-Cockpit auswählen, wo man die Einstellungen für den Kunden macht.“)** (`0e9e8a47`, `553c2c0f`, nur Staging): Schalter je Kunde im Partner-Cockpit › Kunden & Plätze › „Stufe und Rechte“ bzw. „Notiz und E-Mail“, Vorgabe an (Migration 107); Mail im Partner-Rahmen mit Objekt, Zahl der Anmerkungen, Begleittext und Knopf in Mein Partner › Aufgaben; Testadressen nie über SMTP, Mailfehler bricht nicht ab. Prüfer 46 + live 39 Punkte grün. Offen: echte Zustellung an ein reales Postfach, Prod.
- **12.11.2026 · v3317b · Kundenplatz mitschicken bei der Objekt-Übergabe (Marcel 12.11.: „Kann er vielleicht direkt ein Häkchen setzen ‚Platz freigeben‘ und der wird gleich mitgeschickt?“)** (`04ad6df3`, nur Staging): Häkchen „Kundenplatz mitschicken“ im Übergeben-Formular, nur bei neuer Adresse mit freiem Platz, vorbelegt an; gesetzt → beim SENDEN wird ein freier Platz für genau diese Übergabe reserviert (atomar, Migration **104** `licenses.reserviert_fuer` + `objekt_uebergaben.lizenz_id`), Portal zeigt „1 Platz reserviert für <Adresse>“ und „Plätze: x frei · y reserviert“; Widerruf gibt sofort frei, Ablauf ohne Takt (abgelaufene Reservierung zählt als frei); Übernahme bekommt GENAU diesen Platz. Mail und Band: „Dein Zugang ist schon freigeschaltet“. Kein freier Platz → statt gesperrtem Knopf „Erst einen Platz kaufen →“ (vorhandener Kauf in der Übersicht, kein Stripe-Zugriff). Bestandsmandant: kein Häkchen, nie Reservierung. Frei-Bedingung an EINER Stelle: `resellerService.FREI_SQL` für Zählen (`getPool`, neu `reserviert`), Abbauen (`syncPoolQuantity` baut Reservierte nie ab) und Zuweisen (`assignSeat(…, {lizenzId})`). **Gemessen:** `objekt-uebergabe-pruefen` 44 offline + `--live` gesamt 121/121 (neu u. a. gleichzeitige Doppelreservierung → eine gewinnt, keine verwaiste Zeile; `syncPoolQuantity(0)` lässt 2 Reservierte stehen); `partner-seats-webhook-pruefen` 21/21 (neu 9b). Im Portal (Headless, Demo-Partner): ohne Platz Kauf-Knopf statt Senden; mit Testplatz Häkchen sichtbar und gesetzt, Senden → „1 PLATZ RESERVIERT“, Plätze 0 frei · 1 reserviert; Widerruf → wieder 1 frei; Testplatz gelöscht, Demo-Partner wieder 3/3. buster sauber, gold-audit auf Basislinie. **Offen:** Prod-Rollout zusammen mit v3317 (Migrationen 102 und 104, Backend-Rebuild, keine .env).
- **12.11.2026 · v3324, landing-dealcheck-2/2a–2d · Deal-Check als Wendekarte, Zins je Zinsbindung, Schnellcheck Lage & Markt** (`a91dddee`, `2768263c`, `50cd064c`, `3057b8f1`, `25e2a383`, nur Staging). Marcel: „cooler animieren … Wendekarte … Score mit Progress-Bar … einfacher, kleiner … Zins über die Jahre auswählen … Schnellcheck mit Lage und Markt — ist das für uns umsonst?“. **Gebaut:** Vorderseite nur Kaufpreis, Kaltmiete, Zinsbindung 5/10/15/20 J (Zins je Bindung aus `/api/v1/market-rates/bauzins`, Stufe standard = 80 % Beleihung, Stand-Datum klein, ohne Zins KEIN erfundener Wert, dann Feld zum Selbsteintragen), optional PLZ; Rückseite Score-Ring zählt hoch, Stufe (ScoreTier), Skala mit Stufengrenzen, Cashflow/Monat, Bruttorendite, DSCR, Lage-Kacheln, „In DealPilot weiterrechnen“ (Übernahme unverändert, dealcheck-uebernahme.js). „Keine Zahlungsdaten“ im Rechner raus. prefers-reduced-motion: keine Drehung, kein Zählen. Neue Datei `landing/dp2-dealcheck.css` (Präfix dk-, keine Gold-Literale). **Backend v3324:** `GET /api/v1/market-stats/schnellcheck?plz=` (in routes/marketStats.js, öffentlich, 30 Abrufe/10 min je IP + 60/min am Mount, 24 h Speicher je PLZ+Ort) — liest nur eigene Tabellen über das mb-Backend: Makro-Score + Bevölkerung (mb.makro_werte), Zensus-Leerstand, Zensus-Bestandsmiete fortgeschrieben (Nettokaltmieten-Index), Mietspiegel-Verzeichnis. **Kosten je Schnellcheck 0 €.** Bewusst weg: Bodenrichtwert (BORIS braucht Koordinaten → Geocoding mit Kontingent), Mikrolage (Geoapify), Vermarktungsdauer/Angebotsmieten (Angebotsdaten), KI. **Befund:** die Landing-Domain leitet nur einzelne /api-Pfade weiter (Caddy: market-rates, public/stats, track) — der Schnellcheck geht deshalb an `app.<host>/api/v1` (wie erstflug-popup.js, CORS erlaubt). **Gemessen Staging:** 150.000/880/10 J (4,16 %) → CF +23 €, DSCR 1,03, BMR 7,04 %, **62 · Solide**; 20 J (4,44 %) → CF −4 €; Herford 32049: Makro 57, Einwohner ±0,0 %/J, Leerstand 1,8 %, Miete 6,30 €/m² (einf. Mietspiegel); München 80331: 74 / +0,5 % / 1,4 % / 14,04 €. Karte 420 × 443 px (Vorderseite) Desktop, 390 px ohne waagerechte Scrollleiste (Messung im iframe). buster-ebenen SAUBER, gold-audit Staging RC=0. Screenshots `Dateien/Landing/dealcheck-2/`. **Offen:** Prod-Rollout (Backend-Rebuild nötig); Zinsbindung und PLZ reisen noch nicht in die App mit (dealcheck-uebernahme.js kennt nur kp/nkm/ek/zins/nk); Stufe „standard“ (80 %) obwohl das Darlehen hier ≈ 100 % des Kaufpreises ist — wie bisher, Marcel entscheidet; alte .dc-*-Regeln in dp2-kern.css sind jetzt ohne Abnehmer.
- **12.11.2026 · v3321–v3321c · Portfolio-Cockpit einfacher (N159)** (`03815424`, `cc37b64e`, `96ec189d`, `e54d926a`, `c30c2ec4`, `969cec0f`, `18744686`, nur Staging): Einfach mit rotem Faden, Pilot-Fragen als Auswahlfeld, Steuer-Mappe in 04, Steuerbalken waagerecht, Progressionskurve gezoomt, Bestand & Zielbild ohne „davon“-Strichzeilen und ohne Marktpreis-Zeile; Buster-Prüfer und frontend-konstanten grün. Prod offen.
- **12.11.2026 · v3317/v3317a · Objekt an Kunden übergeben (Partner → Kunde per E-Mail, Marcels freigegebene Spezifikation 12.11.)** (`db0cdf9d`, `9ee91d4e`, nur Staging): Partner-Portal › „Übergeben“: eigenes Objekt + E-Mail + optional Name/Satz; Vorprüfung sagt VOR dem Senden „bereits Mandant“ / „bekommt einen freien Platz“ / „kein freier Platz → Seats kaufen“ (Knopf gesperrt, Server 409). Mail in Partnermarke über DENSELBEN Rahmen wie die Einladung (`resellerInviteMail.marke/rahmen/knopf/senden` herausgelöst, Einladung Zeichen für Zeichen gleich): Logo, Farbe, Absendername, Reply-To, „Plattform: DealPilot“ im Fuß; Adresse, Titelfoto (eigener Bildschlüssel, nicht das Token), Score + ScoreTier-Stufe, Cashflow n. St. Monat/Jahr, Bruttomietrendite, DSCR, Wertangabe (svwert + Herkunft) — nur GESPEICHERTE Werte. Token 32 Byte, nur SHA-256 gespeichert, 30 Tage, einmalig (atomares UPDATE); Status gesendet → geöffnet → übernommen, widerrufbar. Übernahme: Kunde wird Mandant (neu: freier Platz über `assignSeat`, Plan Investor), bekommt eine KOPIE (`objectService.create`, Fotos in SEINE Ablage, ohne Nummer/Gewonnen/Halter, mit `_uebergabe`), Original bleibt. Abgewiesen: Partnerkonten, Mandanten eines anderen Partners. Migration **102_objekt_uebergaben**. Testadressen (.test/.invalid/example.*) gehen nie über SMTP (Link ins Protokoll, Mail als Datei unter /tmp). **Gemessen Staging:** `objekt-uebergabe-pruefen.mjs` 39/39 offline, `--live` 96/96 (erster Lauf 1 ROT = Prüferfehler: zwei byte-gleiche Testbilder, die objektFotos richtig nur einmal ablegt); E2E mit Demo-Partner Kessler: ohne Platz 409, Testplatz → Neukunde übernimmt (Mandant, Platz, Investor, Marke Kessler), zweite Übernahme 409, Bestandsmandant übernimmt ohne Platz, Kopie 2026-003 im Browser nach echtem Login über die Anmeldemaske geöffnet, Kennzahlen gleich (79 / 10.398 / 5,41 / 1,21); Mail-Bilder `mail-2.png` (Logo 960×240, Foto 1100×825). Demo-Partner danach wieder 3/3 Plätze, 3 Mandanten. buster-ebenen sauber, gold-audit auf Basislinie. **Offen:** Prod-Rollout (Migration 102, Backend-Rebuild, keine neue .env); echter Mailversand an eine echte Adresse nicht getestet (Staging-Tests nur an Testadressen); Objekt-PDF als Link nicht gebaut (PDFs entstehen im Browser — der Kunde erzeugt sie in seinem Konto in Partnermarke); Knopf „An Kunden übergeben“ direkt am Objekt fehlt (Einstieg nur über das Portal, `DealPilotResellerPortal.uebergeben(objektId)` steht bereit); der Marktbericht (eigene DB) wird nicht mitkopiert.
- **11.11.2026 · v3313/v3313a, landing-kern-3 · Deal-Check der Startseite: freundlichere Vorbelegung und Übernahme in die App (N152-Folge, Marcel „ja alles fertig machen“)** (`b642a036`, `0c6b93e9`, nur Staging): Vorbelegung 150.000 € / 880 € (Faktor 14,2, BMR 7,0 %) statt 200.000 / 1.100 — mit Live-Zins 4,10 %: CF +30 €, DSCR 1,04, **62 · Solide** (3,6 %: +93 €, 69 · Solide; 4,6 %: −32 €, 53 · Solide; echte Kerne in Node). Übergabe: Knopf `#dcLos` trägt kp/nkm/ek/zins/nk als **Fragment** (`?register=1#dc=1&…`, geht an keinen Server, nichts Personenbezogenes); `js/dealcheck-uebernahme.js` nimmt es vor auth.js an (localStorage `dp_dealcheck_uebergabe`, 7 Tage), bietet nach Anmeldung „Deal-Check übernehmen?“ an, prüft `max_objects` (voll → „Dein Tarif ist voll“, Übergabe bleibt gemerkt) und legt über newObj → Felder → calcNow → EIN saveObj das Objekt „Deal-Check vom TT.MM.“ an (Kürzel trägt den Namen, storage.js `_name`; keine Adresse/Objektart/Wohnfläche erfunden; BWK 16 % „% der NKM“ + 1 % Leerstand). Gemessen headless auf Staging: App rechnet BMR 7,04 / NMR 5,31 / CF +30,40 / DSCR 1,04 = Landing, genau ein POST, Übergabe danach weg, Neuladen legt nichts doppelt an, „Nein, danke“/„Verwerfen“ löschen; Band 390 px: 16 px Rand, 358 px breit, keine Scrollleiste. **Befund v3313a:** calc() ist entprellt (300 ms) — der erste Lauf stempelte Kennzahlen 0, jetzt calcNow(). Testkonten: `v3313-dealcheck@dealpilot.test` (1 Objekt, Kennzahlen noch 0 aus v3313), `v3313-dealcheck2@dealpilot.test` (1 Objekt). Prod offen. **Nebenbefund:** neu registrierte Konten stehen auf Staging auf **free** (Limit 1 Objekt), die Landing verspricht „4 Wochen Pro kostenlos“ — nicht geprüft, ob die Probezeit erst nach der Bestätigung startet.
- **11.11.2026 · v3314 · Steuerjahr heute (Ankauf Kaufjahr, Bestand laufendes Jahr) + Speichern wartet auf Steuergrundlagen (N157)** (`8fe1e920`, nur Staging): v3314a/b (`dd452393`, `d061b1eb`): Heute-Wert im Bestand ganz aus dem Steuerjahr. Westerfeldstr. 7.727 → 6.752; bei 429 bleibt die gespeicherte Zahl; Prüfer `steuerjahr-pruefen` 36/36; 11 Demo-Objekte neu gespeichert. Prod offen.
- **11.11.2026 · v3312/v3312a/v3312b · Zielmiete über der Mietpreisbremse auf die Obergrenze umgetragen (N156)** (`b99e135d`, `81c90b68`, `0f574242`, nur Staging): Westerfeldstr. 9,50 → 9,27 €/m² mit Hinweis; Ausnahme § 556e/§ 556f erfassbar; Prüfer Abschnitt O. Prod offen.
- **11.11.2026 · v3310/v3311 · Fotos in die Dateiablage, Sperre gegen Doppellauf der Takte (N155)** (`04efa6cf`, `b55dc487`, nur Staging): `objects` auf Staging 36,50 → 4,92 MB; `fotos-pruefen.js` 12/12, `takt-sperre-pruefen.mjs --live` RC=0, PDF-Dienst mit ausgelagerten Fotos 7 Bilder. Prod offen.
- **05.11.2026 · v3184–v3189 · BMF-Rechner neu geordnet, Steuer-Reiter, Deal-Aktion seriös** (Prod 1.0.60–1.0.62, `c45cf7f`, `6c85d88`, `d0347d5`): Deal-Aktion Dokumente (zwei Investment-Fassungen, Steuer & Finanzamt, nur ziehbare Dokumente, Selbstauskunft-Demo), BMF-Rechner fünf Schritte mit Übersicht & Ausgabe, Jacoby als vierte Stufe bis ins PDF, Wählen/Übernehmen getrennt, ein Erscheinungsbild (`css/bmf-einheitlich.css`), Grenzsteuersatz erklärt, zvE je Jahr nach Jahressteuerprinzip, Deal-Aktion ohne Flug-Bildsprache. Befunde: `pdf-wahl.vorgabe()` gab `design` nicht heraus (Klassisch wirkte nie); KPA-PDF neuen Designs druckte nur amtlich; PDF-Prüfung sperrte KPA aus der Deal-Aktion; Pipeline-Ergebnis eines anderen Objekts; letzter Steuerzeitraum galt für alle Zukunftsjahre. Einzelheiten `wissen/2026-11-05.md`.

_Ältere erledigte Einträge (vor dem 04.11.2026) und alte Übergabe-Notizen stehen wörtlich in `BACKLOG-archiv.md` (verschoben am 02.12.2026)._