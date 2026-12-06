# Funktionsmatrix DealPilot gegen Claude-Connector (MCP)

Stand 06.12.2026, v6370 (Start, Einrichtung, Neues Objekt, Quick-Check und Haus-Check geführt), davor v6360 und v6240. Zuerst 03.12.2026, v6000 (Abschnitt 14 des Ausbauauftrags), nach dem Abschluss aller Stränge nachgetragen. Gemessen an `frontend/index.html` (Reiter `nav.tabs`, Seitenleiste `.sb-act-item`), den js-Modulen, den Routen unter `backend/src/routes` (Mount in `backend/src/index.js`) und der echten Werkzeugliste `services/mcpWerkzeuge.liste()`. Admin ist ausgenommen.

Spalten: **API** = Route der App (Sitzung des Nutzers). **MCP** = Werkzeugname im Connector. **L/S** = lesend oder schreibend. **Visuell** = Ansicht als MCP App (`_meta.ui`, Strang v5970). **Interaktiv** = Rückfrage oder Bestätigung im Gespräch. **Status**: vorhanden (vor v5960) · neu v6000 · umgesetzt v59x0 (anderer Strang, nach `git pull` am Ende nachgemessen) · fehlt (mit Grund).

## Objekte und Reiter

| Bereich | Funktion der App | API | MCP | L/S | Visuell | Interaktiv | Abhängigkeiten | Status |
|---|---|---|---|---|---|---|---|---|
| Objekte | Liste, Suche, Objektnummer, Status | GET /objects | objekte_liste | L | nein | Rückfrage bei gleicher Adresse | | vorhanden |
| Objekte | Objekt anlegen | POST /objects | objekt_anlegen | S | nein | ja, Objektgrenze des Plans | mcp_schreiben | vorhanden |
| Objekte | Objekt duplizieren (Knopf) | im Browser (dupSaved) | nein | | | | | fehlt bewusst: legt nur eine Kopie an, kein Mehrwert im Gespräch |
| Objekte | doppelt angelegte Objekte erkennen | keine eigene | duplikate_finden | L | nein | nein | | neu v6000 |
| Objekte | Objekt löschen | DELETE /objects/:id | nein | | | | | fehlt bewusst: Löschen ist im Connector ausgeschlossen |
| Reiter Objekt | alle Felder lesen | GET /objects/:id | objekt_lesen, objekt_felder_liste, objekte_felder, feld_katalog | L | nein | | | vorhanden |
| Reiter Objekt | Felder ändern | PUT /objects/:id | felder_aendern | S | nein | ja, alt und neu vor dem Überschreiben (v6000) | mcp_schreiben | vorhanden, Schutz neu v6000 |
| Reiter Objekt | Steckbrief | GET /objects/:id | objekt_steckbrief | L | ja | | | umgesetzt v5970, Prüfer grün |
| Reiter Investition | Kaufnebenkosten, Sanierung beim Kauf, spätere Maßnahmen | PUT /objects/:id (san, san_plan) | sanierung_lesen | L | nein | | | neu v6000 (ändern über felder_aendern) |
| Reiter Miete | Mieterliste, Einheiten, leer/vermietet | PUT /objects/:id (_mfh) | einheiten_lesen | L | nein | | Mieter als Platzhalter | neu v6000 |
| Reiter Miete | Mietpotenzial, Mieterhöhung, Zielbild (gespeicherter Stand) | GET /objects/:id/wissen | potenzial_lesen, portfolio_potenzial | L | nein | | | vorhanden |
| Reiter Miete | Mietleiter je Wohnung: heute, zulässig nach § 558 (Kappung, Vergleichsmiete, Sperrfrist, Vertragsart), Ziel bei Neuvermietung (Mietpreisbremse, eigene Zielmiete nie unter Ist), Termine verlangbar und wirksam, Summen | Kern js/mietpotenzial-kern.js (gespiegelt), Mietspiegel-Route | mieterhoehung_berechnen | L | ja (eingabe-v6240, Mietleiter) | Knopf „Erhöhung eintragen“ über die Rückfrage | | neu v6240, Prüfer mcp-mieterhoehung-pruefen |
| Reiter Miete | Mieterhöhung in die Liste eintragen (Datum in der Zukunft = geplant) | PUT /objects/:id (_erhoehungen, Wohnung erhoehungen) | mieterhoehung_eintragen | S | nein | Rückfrage alt und neu, Einmal-Token, Versionsbindung, § 558 höchstens zulässig und frühestens wirksam | mcp_schreiben | neu v6240 |
| Reiter Miete | Mieterhöhungsverlangen als Brief | keine | nein | | | | | fehlt bewusst: die App hat keine Vorlage (gemessen 06.12.2026), der Connector nennt Termin, Betrag und Begründung |
| Reiter Miete | Mietspiegel, Vergleichsmiete | /marktbericht (Mietspiegel) | mietspiegel, marktmiete | L | nein | | | umgesetzt v5960, Prüfer grün |
| Reiter Finanzierung | Darlehen I und II lesen | GET /objects/:id | finanzierung_lesen | L | nein | | | neu v6000 |
| Reiter Finanzierung | Darlehen ändern | PUT /objects/:id | finanzierung_aendern | S | nein | ja, zweistufig mit Versionsprüfung | mcp_schreiben | neu v6000 |
| Reiter Finanzierung | weitere Darlehen (Liste) | PUT /objects/:id | finanzierung_lesen (weitere_darlehen, nur lesen) | L | | | | teilweise: ändern nur in der App |
| Reiter Bewirtschaftung | Hausgeld, Grundsteuer, Mietausfall, Prozentmodus | PUT /objects/:id | bewirtschaftung_lesen | L | nein | | | neu v6000 (ändern über felder_aendern) |
| Reiter Steuer | Steuerwerte je Jahr | /tax-records | steuer_je_jahr | L | nein | | | vorhanden |
| Reiter Steuer | Steuer-Checkliste | /tax-records, objects | steuer_checkliste | L | nein | | | vorhanden |
| Reiter Steuer | Steuerzeiträume (zvE, Splitting, Kirchensteuer) | /tax-periods | steuerzeitraeume_lesen | L | nein | | | neu v6000, ändern fehlt bewusst (persönliche Einkommensdaten nur in der App) |
| Reiter Steuer | Kaufpreisaufteilung (BMF) | /bmf | pdf_erstellen art kaufpreisaufteilung | L | PDF | | | vorhanden (Rechnung selbst nur in der App) |
| Reiter Steuer | Belege und Unterlagen lesen | objects.data | dokument_lesen, belege_liste | L | nein | Freigabe der Verbindung | dokumente_lesen | vorhanden |
| Pilot-Analyse (Bestand) | Jahresabschluss je Objekt und Jahr: Anlage V als Wasserfall, Steuerwirkung, Cashflow Plan und Jahresstand, Ist gegen Plan, Schritte, Belege | objects.data, tax_records | jahresabschluss mit objekt_id | L | ja, eigene Ansicht jahresabschluss-v6210 | Knöpfe „Mit Claude durchführen“, Absprung &jahr= | | neu v6210 |
| Pilot-Analyse (Bestand) | Jahresabschluss des Portfolios: Summen, Ø Bruttorendite, Ø DSCR, Leerstand, Ergebnis je Objekt, Tabelle sortierbar, Fortschritt je Objekt | objects.data, tax_records | jahresabschluss ohne objekt_id | L | ja | Zeile öffnet das Objekt | | neu v6210 |
| Jahresabgleich | Miete des Jahres, Leerstand, Restschuld, Steuerstand | PUT /objects/:id (_jahre) | jahresabgleich_gefuehrt | S | ja | Rückfrage alt und neu, Einmal-Token | mcp_schreiben | vorhanden v6050c |
| Jahresabgleich | Posten der Anlage V (Mieteinnahmen, Umlagen, Schuldzinsen, Nebenkosten, Erhaltung, Verwaltung, Kontoführung), Werte aus Unterlagen übernehmen | PUT /objects/:id (_tax_overrides, _dok_eingang) | jahresabgleich_gefuehrt Schritt steuer | S | ja | Rückfrage alt und neu, Einmal-Token | mcp_schreiben | neu v6210 (Ergebnis und Steuerwirkung rechnet die App beim Speichern) |
| Jahresabgleich | Wert des Jahres mit Marktbericht, Mieterhöhungen, Sonderumlagen | im Browser | nein | | | | | fehlt bewusst: Absprung in die App (sprung.js &jahr=, Reiter Miete) |
| Jahresabgleich | Jahr bzw. Schritte festschreiben | PUT /objects/:id (_jahre.fest) | jahresabschluss_festschreiben | S | nein | Rückfrage, Einmal-Token | mcp_schreiben | vorhanden v6030, Freigeben nur in der App |
| Reiter Pilot-Analyse | Analyse lesen | objects.data | pilot_analyse_lesen | L | nein | | | vorhanden |
| Reiter Pilot-Analyse | Analyse neu erzeugen | POST /ai/analyze | nein | | | | KI-Kontingent | fehlt: läuft im Browser mit Kontingent, als Werkzeug wäre es ein Kostenabruf ohne Preisansage |
| Reiter Bewertung | Kennzahlen, Score, Empfehlung | objects (Kerne) | objekt_kennzahlen, objekt_schnellblick | L | nein | | | vorhanden |
| Reiter Bewertung | Score im Detail mit Ansicht | objects | score_detail | L | ja | | | umgesetzt v5970, Prüfer grün |
| Reiter Deal-Aktion | Status Ankauf / Bestand / Verloren | PUT /objects/:id | objekt_status_aendern | S | nein | ja, zweistufig, Ankauf-Stand ruht | mcp_schreiben | neu v6000 |
| Reiter Deal-Aktion | Bank- oder Finanzierungsanfrage senden | POST /deal-action/submit | nein | | | | | fehlt bewusst: sendet an Dritte |
| Soll/Ist | Plan gegen heute | objects (_ankauf) | soll_ist_lesen | L | nein | | | vorhanden |
| Rechnen | Was wäre wenn | Kerne | was_waere_wenn | L | nein | | | vorhanden |
| Rechnen | Cashflow-Hebel | Kerne | cashflow_hebel, cashflow_hebel_portfolio | L | nein | | | vorhanden |

## Anlegen, Quick-Check, Import

| Bereich | Funktion der App | API | MCP | L/S | Visuell | Interaktiv | Abhängigkeiten | Status |
|---|---|---|---|---|---|---|---|---|
| Quick-Check | Eckdaten rechnen | Kerne | schnellcheck | L | nein | | | vorhanden |
| Quick-Check | Auswertung mit Ansicht, übernehmen, zuordnen | objects | quickcheck_auswertung, quickcheck_uebernehmen, quickcheck_zuordnen | L/S | ja | ja | | umgesetzt v5970, Prüfer grün |
| Start | „Womit willst du starten?“: Einrichten, Neues Objekt, Quick-Check | startbereich.js | dealpilot_start, Prompt dealpilot_starten | L | ja (start-v6370, Wahlkarten) | Wahl per Klick | | neu v6370, Prüfer mcp-einrichtung |
| Neues Objekt | Wahl Vermieten oder Selbst nutzen, dann Quick-Check bzw. Haus-Check oder komplettes Objekt | startbereich.js wahl(), nutzung-anlegen.js | objekt_neu, objekt_gefuehrt mit nutzung, objekt_anlegen mit nutzung | L (S über objekt_anlegen) | ja (Wahlkarten, danach Fortschritt in eingabe-v6240) | Rückfrage beim Anlegen | Vorschau eigennutzer für Selbst nutzen | neu v6370 |
| Quick-Check | geführt, sechs Pflichtangaben nacheinander oder auf einmal, Score-Dial, Ampeln, Zielkaufpreis bzw. Halten und optimieren | quickcheck-app (Quick Boarding) | quickcheck_gefuehrt (derselbe Eintrag wie quickcheck_auswertung) | L | ja (start-v6370) | „Als Objekt anlegen“ über quickcheck_uebernehmen | | neu v6370 |
| Haus-Check | Haus-Score und Leistbarkeit für Selbstnutzer | eigennutzer-kern.js (gespiegelt), /market-stats/schnellcheck | haus_check | L | ja (start-v6370) | | Vorschau eigennutzer | neu v6370 (nur Vorschau-Konten) |
| Objekte | Vergleich mehrerer Objekte | objects | objekte_vergleich | L | ja | | | umgesetzt v5970, Prüfer grün |
| Import | Unterlagen hochladen und einlesen | /ai/extract-*, /dateien | unterlagen_hochladen, einlesen_stand, einlesen_uebernehmen, expose_text_einlesen | S | nein | ja | KI-Kontingent | umgesetzt v5980, Prüfer grün |
| Import | ViVi-Import | /vivi | nein (ViVi nur lesen: vivi_*) | | | | Zugangsdaten | teilweise: Import selbst in der App |
| ImmoMetrica | Suchaufträge und gemeldete Ereignisse (ohne Kontingent) | /immometrica/searches, immometrica_ereignisse | immometrica_treffer | L | nein | | Zugangsdaten nur in der App | vorhanden v6080, mit suche_id seit v6240 nur Cache bzw. Schalter |
| ImmoMetrica | Angebote einer Suche, ein Angebot im Detail | /immometrica/searches/:id/results | immometrica_angebote | L (Stufe schreiben nur für die Rückfrage) | ja (eingabe-v6240) | Rückfrage mit Verbrauch („bis zu 50, Stand 158 von 600“), Einmal-Token, Schalter am Konto | mcp_lesen (mcpRechte.LESEN_MIT_RUECKFRAGE) | neu v6240: Cache 24 h, Connector höchstens 20 % des Monatskontingents, nie über 95 % gesamt (schlechtester Fall der Seite) |
| ImmoMetrica | Kontingent des Monats, Anteil des Connectors, Schalter | Köpfe X-Limit, X-Limit-Used (immometrica_kontingent, immometrica_abruf) | immometrica_kontingent | L | ja | | | neu v6240 |
| ImmoMetrica | Abruf ohne Rückfrage (Schalter am Konto dp_imo_mcp_auto) | user_settings browser_vorgaben | immometrica_abruf_automatik | S | nein | Rückfrage, Einmal-Token | mcp_schreiben | neu v6240 |
| ImmoMetrica | Angebot als Objekt übernehmen | wie der Import der App (immometricaMapping) | immometrica_uebernehmen | S | über die Ansicht | Vorschau mit Quick-Check, Einmal-Token | mcp_schreiben | vorhanden v6080, seit v6240 nur aus dem Cache (kein eigener Abruf mehr) |
| ImmoMetrica | Wächter je Suchauftrag | immometricaFlow | immometrica_regeln, immometrica_regel_setzen | L/S | nein | Rückfrage alt und neu | mcp_schreiben | vorhanden v6150 |
| Ablage | Dateien auflisten | /dateien | ablage_liste, ablage_datei_link | L | nein | | | vorhanden (Datei selbst nie an Claude) |
| Vorgaben | Standardwerte für neue Objekte | /flow/profil | vorgaben_setzen | S | nein | Client fragt | mcp_schreiben | vorhanden |
| Neuanlage | fehlende Angaben | Kerne | anlage_luecken | L | nein | | | vorhanden |
| Neuanlage | geführte Eingabe (Datenaufnahme, Kachel „Geführte Eingabe“): Schritte in der Reihenfolge der App, Pflichtschritte, Auswahlwerte, Kennzahlen nach den Pflichtschritten | fuehrungService (frontend-konstanten.json), flowBerechnung | objekt_gefuehrt | L (speichert über objekt_anlegen bzw. felder_aendern) | ja (eingabe-v6240: Fortschritt, fehlende Pflicht, Formular, Kennzahlen mit Stufe) | eine Rückfrage zum Speichern, Überspringen | mcp_schreiben beim Speichern | vorhanden v6080, Ansicht neu v6240 |

## Portfolio und Ausgaben

| Bereich | Funktion der App | API | MCP | L/S | Visuell | Interaktiv | Abhängigkeiten | Status |
|---|---|---|---|---|---|---|---|---|
| Portfolio-Cockpit | Zahlen, Rangliste | /portfolio-spiegel | portfolio_lesen, objekte_rangliste | L | nein | | Spiegel aus dem Browser | vorhanden |
| Portfolio-Cockpit | Portfolio-Analyse | user_settings | portfolio_analyse_lesen | L | nein | | | vorhanden |
| Portfolio | To-dos je Objekt | /objects/:id/wissen | portfolio_todos | L | nein | | | vorhanden |
| Portfolio-Strategie | Strategieläufe | /ai | nein | | | | KI-Kontingent | fehlt: Lauf im Browser mit Kontingent |
| Track Record | Ansicht | im Browser | track_record_lesen | L | nein | | | neu v6000 |
| Track Record | PDF | /rechenkerne/dok-pdf | pdf_erstellen art trackrecord | L | PDF | | mcp_pdf | vorhanden |
| Bankexport | Ansicht und PDF | im Browser, PDF-Dienst | bank_uebersicht, pdf_erstellen art bankexport | L | PDF | | | vorhanden |
| Export | Investment Case, Bankfassung, Kurzfassung, Werbungskosten | /rechenkerne/dok-pdf | pdf_erstellen | L | PDF | | mcp_pdf | vorhanden |
| Export | CSV, verschlüsselter Export | /export | nein | | | | | fehlt bewusst: Datei mit allen Daten, nicht für den Chat |
| Vermögen & Haushalt | Aufstellung lesen | /user-settings/vermoegen | vermoegen_lesen | L | nein | | Vorschau `vermoegen` | neu v6000 (nur mit Vorschau-Freigabe) |
| Vermögen & Haushalt | PDF | dok_vermoegen | nein | | | | Vorschau `vermoegen` | fehlt bewusst: pdf_erstellen führt kein dok_vermoegen (Prüfer mcp-pruefen) |

## Markt und Bewertung (kostenpflichtig)

| Bereich | Funktion der App | API | MCP | L/S | Visuell | Interaktiv | Abhängigkeiten | Status |
|---|---|---|---|---|---|---|---|---|
| Marktbericht | Preis der drei Stufen | /credits | marktbericht_preis, marktbericht_preis_alle | L | nein | Preisansage | | vorhanden |
| Marktbericht | abrufen | /marktbericht/reports/generate | marktbericht_abrufen | S (kostet) | nein | Preisansage, Ja, bestaetigt | Kontingent | vorhanden |
| Marktbericht | ohne Objekt | /marktbericht | marktpreis_ohne_objekt, …_abrufen | S (kostet) | nein | wie oben | Kontingent | vorhanden |
| Marktbericht | PDF Profi-Bericht | /rechenkerne/profi-pdf | pdf_erstellen art marktbericht | L | PDF | | | vorhanden | ohne Objekt mit report_id (v6200)
| Marktbericht | Ansicht wie das Profi-PDF, mit und ohne Objekt | /marktbericht/reports/one | marktbericht_anzeigen (id oder nur report_id), marktberichte_liste | L | ja (marktbericht-v6200) | | | umgesetzt v6200, Daten aus marktbericht-profi-daten.js (dieselbe Aufbereitung wie das PDF) |
| AVM | Bewertungspartner direkt | /avm | nein | | | | Kosten | fehlt bewusst: läuft über den Marktbericht |
| Marktzinsen | Bauzins, Pfandbrief | /market-rates | nein | | | | | fehlt: Kandidat für ein Lesewerkzeug (kein Kostenabruf) |
| Gutachten | gutachten.org | /gutachterpartner | nein | | | | Vorschau `gutachten_org` | fehlt bewusst: Vorschau und Bestellung mit Preis |

## Konto, Partner, Integrationen, Hilfe

| Bereich | Funktion der App | API | MCP | L/S | Visuell | Interaktiv | Abhängigkeiten | Status |
|---|---|---|---|---|---|---|---|---|
| Pakete | Pakete und Preise | /plans | pakete_und_preise | L | nein | | | vorhanden |
| Hilfe | Hilfe-Fenster, FAQ | help.js | hilfe_suchen, Ressourcen dealpilot://hilfe/… | L | nein | | | vorhanden, Ressourcen umgesetzt v5990 |
| Co-Pilot | Frage an den Co-Piloten | /ai/copilot | dealpilot_copilot | L | nein | | Tageslimit | vorhanden |
| Abläufe | geführte Abläufe | | Prompts | | | ja | | umgesetzt v5990, Prüfer grün |
| Integrationen | Hub, ViVi, Telegram, API-Schlüssel verbinden | /hub, /vivi, /telegram, /api-keys | integrationen_status, integration_einrichten, integration_trennen | L/S | nein | ja, Zugangsdaten nur in der App | | umgesetzt v5990, Prüfer grün |
| ViVi | Einheiten, Belege, Vorgänge, Handwerker, Darlehen | /vivi | vivi_* | L | nein | | Plan-Merkmal vivi, Verknüpfung | vorhanden |
| ViVi-Abrechnung (Skill) | Nebenkosten prüfen, Anlage V, Mieteingänge, Mieterhöhung, Jahresabschluss mit DealPilot und Connector ViVi | Einstellungen › Konto | Prompt abrechnung_mit_vivi, Skill dealpilot-vivi | L | nein (Schreiben nur nach Ja, über die vorhandenen Werkzeuge) | | Plan-Merkmal vivi für vivi_* | umgesetzt v6270, Prüfer grün |
| Hub | Werkzeuge des Makler-Hubs | Hub | hub_… | je Hub | | je Hub | HUB_MCP_SECRET | vorhanden (Prod), Vertrag v6010 |
| Hub 0.45.0 | Besprechungsprotokoll, Aufnahme hochladen und abschreiben | Hub | hub_protokoll_anlegen, hub_aufnahme_hochladen, hub_aufnahme_text | je Hub | | Protokoll: Rücktausch von text, zusammenfassung, teilnehmer wie Mail-Entwürfe, mit aufnahme_id holt der Hub den Klartext | Abschreiben wenige Cent je Stunde (Hub) | durchgereicht über hubAufruf, Transkript pseudonymisiert auch in Stufe „dokumente“ (v6200, mcp-postfach-pruefen D2) |
| Hub 0.46.0 Linie Makler | Vorgänge (Eigentümer, Objekt, Schritt, Status) | Hub | hub_vorgaenge | L | ja (makler-v6360, Liste) | Klick öffnet den Vorgang | Linie makler (Plan flow_linien bzw. makler_hub, Zusatz flow, ohne Abwahl) | neu v6360, Prüfer mcp-makler-pruefen |
| Hub 0.46.0 Linie Makler | ein Vorgang: Schritt, Aktionen, Dokumente mit Unterschrift-Stand, Interessenten nach Spalte, Notizen, Entwürfe | Hub | hub_vorgang (holt unterschrift_status {vorgang} dazu) | L | ja (Vorgang) | Aktion geht als Auftrag in den Chat, nie direkt | Linie makler | neu v6360 |
| Hub 0.46.0 Linie Makler | Interessenten, Bewertungen und Bewertungsanfragen | Hub | hub_interessenten, hub_bewertungen | L | nein | | Linie makler | neu v6360 |
| Hub 0.46.0 Linie Makler | Notiz zu Vorgang oder Interessent | Hub | hub_notiz_speichern | S (ohne Außenwirkung) | nein | nein | Linie makler | neu v6360 |
| Hub 0.46.0 Linie Makler | Vorgang anlegen, Interessent erfassen, Karte verschieben, Schritt im Ablauf (Exposé …), Bewertung rechnen bzw. Marktbericht (kostet) | Hub | hub_vorgang_anlegen, hub_interessent_erfassen, hub_interessent_verschieben, hub_vorgang_aktion, hub_bewertung_anstossen → hub_vorhaben_bestaetigen | S | nein | EINE Rückfrage: das Vorhaben des Hubs trägt das Einmal-Token von DealPilot (naechster_aufruf), ohne Token nichts | Linie makler | neu v6360 |
| Hub 0.46.0 alle Linien (v6360b) | Unterschrift für beliebig viele Dokumente (Dropbox Sign, ein Feld je Unterzeichner auf jedem Dokument, höchstens 6 Unterzeichner) | Hub | hub_unterschrift_anfordern → hub_vorhaben_bestaetigen, hub_unterschrift_status | S / L | ja (Matrix Dokumente × Unterzeichner, „vollständig“ nur, wenn alle unterschrieben haben) | Vorhaben mit Vorschau (Zahl der Dokumente und Unterzeichner) | jede Linie (auch ohne Makler, v6360b), beim Hub Dropbox Sign eingerichtet (kein DocuSign) | neu v6360 |
| Hub 0.46.0 Linie Makler | Dokumente der Akte per Mail | Hub | hub_dokumente_entwerfen → hub_entwurf_senden | S | nein | Entwurf trägt das Einmal-Token für hub_entwurf_senden | Linie makler | neu v6360 |
| Partner (Kundensicht) | Aufgaben, Anfragen, Erinnerung Mieterhöhung | /mein-partner, /erinnerungen | aufgaben_lesen | L | nein | | | neu v6000 (Bearbeiten nur in der App) |
| Partner (Partnersicht) | Kunden, Aufgaben stellen, Meldungen | /partner | nein | | | | Rolle Partner | fehlt: eigener Ausbau, Mandantendaten Dritter |
| Einstellungen | Einrichtungsfenster: Anlegerprofil (Ausgewogen, Vorsichtig, Renditeorientiert, selbst festlegen), Steuer (Veranlagung, Kirchensteuer, Grenzsteuersatz), Bewertungsprofil, Wohnort für die Grunderwerbsteuer | user_settings browser_vorgaben (vorgaben-sync.js) | einrichtung_gefuehrt, einrichtung_speichern | L/S | ja (start-v6370, Schrittleiste, Karten, Zusammenfassung alt und neu) | Einmal-Token, alt und neu | mcp_schreiben | neu v6370 |
| Einstellungen | Aussehen, Detailgrad, Rundgang, Stammdaten für PDFs, zu versteuerndes Einkommen | nur Browser (dp_layout, dp_detailgrad_zuletzt) bzw. user_settings stammdaten | nur Link in die App | | | | | fehlt bewusst: liegt im Browser bzw. persönliche Daten, gemessen 06.12.2026 |
| Einstellungen | Profil, Investmentprofil, Darstellung (übrige Felder) | /user-settings, /flow | vorgaben_setzen (teilweise) | | | | | teilweise |
| Konto | Abo, Zahlung, Passwort, 2FA | /subscription, /auth | nein | | | | | fehlt bewusst: Geld und Sicherheit nur in der App |
| Feedback, Wünsche | Support, Umsetzungswünsche | /feedback, /wuensche | nein | | | | | fehlt: Kandidat (Support-Ticket aus Claude) |

## Zusammenfassung

| | Anzahl |
|---|---|
| Werkzeuge in tools/list (Admin, Plan pro, ohne Hub) | 107 (81 lesend, 26 schreibend bzw. kostend), gemessen 06.12.2026 an v6370 (mcpWerkzeuge.liste) |
| neu in v6360 | 14 Werkzeuge der Linie Makler des Hubs (durchgereicht, nur mit Linie makler), Ansicht makler-v6360 für hub_vorgaenge, hub_vorgang, hub_unterschrift_status |
| neu in v6240 | mieterhoehung_berechnen, mieterhoehung_eintragen, immometrica_angebote, immometrica_kontingent, immometrica_abruf_automatik, Ansicht eingabe-v6240 für objekt_gefuehrt |
| neu in v6000 | 11 (10 Werkzeuge plus felder_aendern mit Schutz) |
| bewusst ohne Werkzeug | Löschen, Abo und Zahlung, Bankanfrage an Dritte, CSV-Export, Vermögen-PDF, gutachten.org, AVM direkt |
| Pakete mit Connector | Investor, Pro, Partner (Plan-Merkmale mcp_lesen, mcp_schreiben, mcp_pdf, Migration 146, mcp-investor-1). Free und Starter nur Hilfe und Pakete |
| offen als Kandidat | Marktzinsen lesen, Support-Ticket, Darlehen II weitere Liste ändern, Partnersicht |
