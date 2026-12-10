# Alle Funktionen von DealPilot in Claude

Vollständige Liste der Werkzeuge des Connectors DealPilot, nach Bereichen. Welche ein Konto sieht, hängt vom Paket ab (`pakete_und_preise` zeigt es, ohne Preise im Chat zu nennen). **lesen** ändert nichts, **schreiben** nur nach Rückfrage und Ja, **kostet** verbraucht Kontingent und fragt vorher.

Zeig diese Liste, wenn der Nutzer fragt „was kann DealPilot?“ oder „welche Funktionen gibt es?“, in eigenen Worten und nach Bereichen gekürzt. Werkzeugnamen nennst du dem Nutzer nur, wenn er danach fragt.

## Start und Einrichtung

| Werkzeug | Art | wofür |
|---|---|---|
| `dealpilot_start` | lesen | Startansicht: einrichten, neues Objekt, Quick-Check |
| `einrichtung_gefuehrt` | lesen | DealPilot Schritt für Schritt einrichten (Anlegerprofil, Finanzierung, Steuer, Bewertung, Detailgrad, Stammdaten) |
| `einrichtung_speichern` | schreiben | einen Schritt der Einrichtung speichern |
| `vorgaben_setzen` | schreiben | Vorgaben des Kontos setzen |
| `einstellung_mpi_automatik` | schreiben | Marktpreisindikation automatisch ein oder aus |
| `pakete_und_preise` | lesen | welche Funktionen in welchem Paket sind |
| `integrationen_status` | lesen | Stand von Makler-Hub, ViVi, Telegram, API-Schlüsseln, ImmoMetrica, Claude-Verbindung und Abo |
| `integration_einrichten` | lesen | durch eine Integration führen und die Verbindung testen |
| `integration_trennen` | schreiben | Makler-Hub trennen oder Telegram stilllegen |

## Objekte und Portfolio

| Werkzeug | Art | wofür |
|---|---|---|
| `objekte_liste` | lesen | Objekte als Karten, mit Suche |
| `objekt_lesen` | lesen | alle Angaben eines Objekts |
| `objekt_steckbrief` | lesen | Steckbrief als Ansicht |
| `objekt_cockpit` | lesen | Cockpit eines Objekts |
| `objekt_kennzahlen` | lesen | Kennzahlen eines Objekts |
| `objekt_schnellblick` | lesen | Kurzüberblick eines Objekts |
| `objekte_vergleich` | lesen | Objekte nebeneinander |
| `objekte_rangliste` | lesen | Rangliste nach Score oder Kennzahl |
| `score_detail` | lesen | Deal-Score im Detail |
| `portfolio_lesen` | lesen | Portfolio-Dashboard |
| `portfolio_analyse_lesen` | lesen | Analyse des Portfolios |
| `portfolio_potenzial` | lesen | Potenziale im Bestand |
| `portfolio_todos` | lesen | offene Aufgaben im Bestand |
| `bank_uebersicht` | lesen | Übersicht für die Bank |
| `pilot_analyse_lesen` | lesen | Pilot-Analyse eines Objekts |
| `cashflow_hebel` | lesen | Hebel für den Cashflow eines Objekts |
| `cashflow_hebel_portfolio` | lesen | Hebel für den Cashflow im Bestand |
| `was_waere_wenn` | lesen | Szenario rechnen, ohne zu speichern |
| `duplikate_finden` | lesen | doppelte Objekte finden |
| `track_record_lesen` | lesen | Track Record |
| `vermoegen_lesen` | lesen | Vermögen und Haushalt |
| `aufgaben_lesen` | lesen | Aufgaben |
| `objekte_felder` | lesen | ausgewählte Felder mehrerer Objekte |
| `objekt_felder_liste` | lesen | Felder eines Objekts |
| `feld_katalog` | lesen | welche Felder es gibt |

## Objekt anlegen und pflegen

| Werkzeug | Art | wofür |
|---|---|---|
| `objekt_neu` | lesen | neues Objekt: vermieten oder selbst nutzen |
| `objekt_gefuehrt` | lesen | Objekt geführt erfassen |
| `objekt_anlegen` | schreiben | Objekt anlegen |
| `felder_aendern` | schreiben | Felder eines Objekts ändern |
| `felder_fehlend` | lesen | fehlende Felder |
| `feld_vorschlag` | lesen | Vorschlag für einen Feldwert |
| `anlage_luecken` | lesen | Lücken beim Anlegen |
| `objekt_status_aendern` | schreiben | Status ändern (zum Beispiel verloren statt löschen) |
| `finanzierung_lesen` | lesen | Darlehen eines Objekts |
| `finanzierung_aendern` | schreiben | Darlehen ändern |
| `bewirtschaftung_lesen` | lesen | Bewirtschaftung, umlagefähig und nicht umlagefähig |
| `einheiten_lesen` | lesen | Mieterliste und Einheiten |
| `sanierung_lesen` | lesen | Sanierung |
| `steuerzeitraeume_lesen` | lesen | Steuerzeiträume, Kaufdatum |

## Ankauf und Quick-Check

| Werkzeug | Art | wofür |
|---|---|---|
| `quickcheck_gefuehrt` | lesen | Quick-Check Schritt für Schritt |
| `quickcheck_auswertung` | lesen | Quick-Check mit Gesamtauswertung |
| `quickcheck_uebernehmen` | schreiben | Quick-Check als Objekt anlegen |
| `quickcheck_zuordnen` | schreiben | Quick-Check einem Objekt zuordnen |
| `schnellcheck` | lesen | Schnellcheck aus Eckdaten |
| `haus_check` | lesen | Haus-Check für Selbstnutzer |
| `expose_text_einlesen` | lesen | Exposé-Text einlesen |
| `akquise_grobeinschaetzung` | lesen | Mehrere Anzeigen grob einschätzen (Score, Urteil, Zielkaufpreis, ohne Offerte) |
| `akquise_vormerken` | schreiben | Anzeige vormerken (anfragen) oder als nicht spannend verwerfen, nach dem Senden „Angefragt“ |
| `akquise_anfragen` | schreiben | Mehrere Anzeigen auf einmal vormerken und anfragen, Texte mit Kennung, ein Ja für alle |
| `akquise_gegenpruefung` | lesen | Anzeige gegen Exposé, Score vorher und nachher, Offerte |
| `akquise_expose` | lesen | Exposé einlesen und prüfen (auch nach dem Hochlade-Link mit der Vorgangskennung), Ansicht „Unterlagen geprüft“: offene Risiken, kommende Belastungen, Rücklage, Baulasten, Erledigtes, Hinweise, Argumente |
| `akquise_anlegen` | schreiben | Akquise-Objekt anlegen |
| `akquise_fall_anlegen` | schreiben | Akquise-Fall anlegen |
| `akquise_status_setzen` | schreiben | Status eines Akquise-Falls |
| `akquise_verwerfen` | schreiben | Akquise-Fall verwerfen |
| `akquise_pipeline` | lesen | Akquise-Pipeline |
| `immometrica_treffer` | lesen | Suchaufträge und Treffer aus ImmoMetrica |
| `immometrica_angebote` | schreiben | Angebote einer Suche abrufen |
| `immometrica_uebernehmen` | schreiben | Angebot übernehmen |
| `immometrica_kontingent` | lesen | Kontingent bei ImmoMetrica |
| `immometrica_abruf_automatik` | schreiben | Abruf ohne Rückfrage ein oder aus |
| `immometrica_regeln` | lesen | Regeln des Wächters |
| `immometrica_regel_setzen` | schreiben | Regel des Wächters setzen |

## Markt, Miete und Zinsen

| Werkzeug | Art | wofür |
|---|---|---|
| `marktbericht_preis` | lesen | was ein Marktbericht für ein Objekt kostet |
| `marktbericht_preis_alle` | lesen | dasselbe für alle Objekte |
| `marktbericht_abrufen` | kostet | Marktbericht abrufen |
| `marktbericht_anzeigen` | lesen | Marktbericht als Ansicht |
| `marktberichte_liste` | lesen | Marktberichte des Kontos |
| `marktpreis_ohne_objekt` | lesen | Marktpreisindikation ohne Objekt, Preis vorab |
| `marktpreis_ohne_objekt_abrufen` | kostet | Marktpreisindikation ohne Objekt abrufen |
| `marktmiete` | lesen | Marktmiete |
| `mietspiegel` | lesen | Mietspiegel und ortsübliche Vergleichsmiete |
| `wohnung_bewerten` | lesen | Wohnung bewerten, auch nur mit der Adresse: Karte, Kauf- und Mietpreise je m², Vergleichsmiete mit Aufbau, Bewertungsstufen |
| `miettabelle` | lesen | Vergleichsmiete nach Baujahr und Größe |
| `potenzial_lesen` | lesen | Mietpotenzial eines Objekts |
| `soll_ist_lesen` | lesen | Plan beim Kauf gegen Ist |
| `mietpotenzial_objekt` | lesen | Mietpotenzial je Einheit, Ansicht |
| `mietpotenzial_portfolio` | lesen | Mietpotenzial im Bestand, Ansicht |
| `mieterhoehung_berechnen` | lesen | zulässige Miete, Sperrfrist, Termin |
| `mieterhoehung_eintragen` | schreiben | Mieterhöhung in DealPilot eintragen |
| `mieterhoehung_schreiben` | schreiben | Mieterhöhungsverlangen als PDF |
| `marktzinsen` | lesen | Bauzinsen je Bindung, Anschlussfinanzierung |
| `objekt_zielbild` | lesen | Ist, Soll und Zielbild |
| `zielbild_festlegen` | schreiben | Bestand als Soll, Neuvermietung als Zielbild in die Felder der App |

## Steuer, Belege und Jahresabschluss

| Werkzeug | Art | wofür |
|---|---|---|
| `steuer_je_jahr` | lesen | Steuerwerte je Jahr mit AfA und Schuldzinsen |
| `steuer_verlauf` | lesen | Steuerverlauf mit Grafik |
| `objekt_steuer` | lesen | Steuer und Anlage V, Ansicht |
| `steuer_checkliste` | lesen | Steuer-Checkliste je Jahr |
| `belege_liste` | lesen | Belege je Jahr mit Abgleich mit ViVi |
| `dokument_lesen` | lesen | einen Beleg lesen (braucht die Freigabe für Inhalte) |
| `objekt_unterlagen` | lesen | Unterlagen eines Objekts |
| `ablage_liste` | lesen | Unterlagen-Ablage |
| `ablage_datei_link` | lesen | Datei aus der Ablage als Link |
| `ablage_datei_oeffnen` | lesen | Datei der Ablage in DealPilot öffnen |
| `unterlagen_hochladen` | schreiben | Unterlagen hochladen, Ansicht zum Hineinziehen |
| `einlesen_stand` | lesen | Stand des Einlesens |
| `einlesen_uebernehmen` | schreiben | eingelesene Werte übernehmen |
| `jahresabschluss` | lesen | Jahresabschluss als Strecke |
| `jahresabgleich_gefuehrt` | schreiben | Werte des Jahres geführt eintragen |
| `jahresabschluss_festschreiben` | schreiben | Jahr festschreiben |
| `pdf_erstellen` | lesen | PDF erstellen (zum Beispiel Werbungskosten mit Anlage V) |

## Fragen je Objekt

| Werkzeug | Art | wofür |
|---|---|---|
| `objekt_termine` | lesen | Termine und Fristen |
| `objekt_verkauf` | lesen | Verkauf und Exit |
| `objekt_versicherungen` | lesen | Versicherungen |
| `objekt_energie` | lesen | Energie und Pflichten |

## ViVi über DealPilot (nur lesen, nur verknüpfte Objekte)

| Werkzeug | Art | wofür |
|---|---|---|
| `vivi_einheiten` | lesen | Mietverhältnisse, Vorauszahlungen, letzte Erhöhung |
| `vivi_belege` | lesen | Buchungen, Kostenarten, Summen je Zeile der Anlage V |
| `vivi_darlehen` | lesen | Darlehen laut Tilgungsplan |
| `vivi_vorgaenge` | lesen | offene Vorgänge und Schäden |
| `vivi_handwerker` | lesen | Handwerkeraufträge und Rechnungen |

Buchen, Anlegen und Ändern in ViVi, Mietzahlungen je Monat und das Mieterkonto gibt es nur über den eigenen Connector von ViVi (`https://mcp.vivi-immo.de/mcp`). Seine Werkzeugnamen kommen von ViVi.

## Hilfe

| Werkzeug | Art | wofür |
|---|---|---|
| `hilfe_suchen` | lesen | Hilfe, Glossar, Feld-Erklärungen, Lernvideos, Fachfragen |
| `dealpilot_copilot` | lesen | den Co-Pilot von DealPilot fragen |

## Partner (nur mit Partner-Paket)

| Werkzeug | Art | wofür |
|---|---|---|
| `partner_cockpit` | lesen | Kunden und Plätze |
| `partner_kunde` | lesen | ein Kunde |
| `partner_anmerkung_schreiben` | schreiben | Anmerkung am Kundenstand |
| `partner_rueckmeldung_senden` | schreiben | Rückmeldung an den Kunden |
| `partner_objekt_uebergeben` | schreiben | eigenes Objekt an einen Kunden übergeben |
| `partner_einladungen` | lesen | Einladungen an Kunden |
| `partner_plaetze` | lesen | Plätze und Team |
| `partner_marke` | lesen | Marke und Whitelabel |
| `partner_aufgaben` | lesen | Aufgaben an Kunden |
| `partner_meldungen` | lesen | Meldungen |
| `partner_kunde_einladen` | schreiben | Kunden einladen |
| `partner_einladung_widerrufen` | schreiben | Einladung zurückziehen |
| `partner_platz_zuweisen` | schreiben | Kundenplatz geben |
| `partner_aufgabe_anlegen` | schreiben | Aufgabe an einen Kunden |
| `partner_aufgabe_erinnern` | schreiben | an eine Aufgabe erinnern |
| `partner_aufgabe_abschliessen` | schreiben | Aufgabe abschließen |
| `partner_uebergabe_widerrufen` | schreiben | Übergabe widerrufen |
| `partner_meldungen_gelesen` | schreiben | Meldungen als gelesen markieren |

## Makler-Hub (nur wenn verknüpft)

Eigene Werkzeuge von DealPilot:

| Werkzeug | Art | wofür |
|---|---|---|
| `hub_linien` | lesen | Linien Makler, Privat, Investor |
| `hub_linien_setzen` | schreiben | Linien des Pakets ab- oder wieder anwählen |
| `tagesplan` | lesen | Termine und Aufgaben eines Tages, Ansicht |
| `postfach` | lesen | neueste Mails, Ansicht |

Werkzeuge des Hubs (kommen über DealPilot, Namen so nehmen, wie der Connector sie anbietet):

| Werkzeug | Art | wofür |
|---|---|---|
| `hub_vorgaenge`, `hub_vorgang` | lesen | Makler-Vorgänge mit Schritt und Status (Linie Makler) |
| `hub_interessenten`, `hub_bewertungen` | lesen | Interessenten und Bewertungen (Linie Makler) |
| `hub_unterschrift_status` | lesen | Stand der Unterschriften |
| `hub_notiz_speichern` | schreiben | Notiz an einem Vorgang |
| `hub_vorgang_anlegen`, `hub_vorgang_aktion` | schreiben | Vorgang anlegen bzw. Schritt ausführen, als Vorhaben |
| `hub_interessent_erfassen`, `hub_interessent_verschieben` | schreiben | Interessenten erfassen bzw. verschieben, als Vorhaben |
| `hub_bewertung_anstossen` | schreiben | Bewertung anstoßen, als Vorhaben |
| `hub_unterschrift_anfordern` | schreiben | Unterschrift anfordern, als Vorhaben |
| `hub_vorhaben_bestaetigen` | schreiben | ein Vorhaben nach dem Ja ausführen |
| `hub_dokumente_entwerfen`, `hub_entwurf_senden` | schreiben | Mail-Entwurf, gesendet erst nach dem Ja |
| `hub_einrichtung_start`, `hub_einrichtung_stand`, `hub_einrichtung_weiter` | lesen | Einrichtung des Hubs (Firmen-Admins) |
| `hub_einrichtung_auswahl` | schreiben | Auswahl in der Einrichtung, nach Ja |
| `hub_einrichtung_zugang` | lesen | sicherer Link für Zugangsdaten |
