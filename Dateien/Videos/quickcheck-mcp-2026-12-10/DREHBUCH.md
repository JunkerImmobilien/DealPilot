# Drehbuch · Quick-Check in Claude mit Unterlagen (Lindenallee 14, Herford)

Stand 10.12.2026, v7310. Connector DealPilot (Staging bis zur Abnahme). Unterlagen: `Dateien/Testunterlagen/Lindenallee 14/`
(alle erfunden). Ein Gespräch, von oben nach unten. Bei jeder Rückfrage mit Ja antworten, außer wo es hier anders steht.

| # | Prompt (wörtlich) | Was zu sehen sein muss |
|---|---|---|
| 1 | Ich habe ein Mehrfamilienhaus angeboten bekommen und will es prüfen. Hier sind die Unterlagen. | Claude fragt, ob es einen Upload-Link anlegen soll. Nach Ja: Link. Auf der Seite alle Dateien 01 bis 15 hochladen (ohne Ordner archiv). |
| 2 | Fertig hochgeladen. Was steht drin? | Übersicht je Datei mit Art (Exposé, Mietaufstellung, Protokoll, Wirtschaftsplan, Baulastenauskunft …). Risiken: Flachdach **erledigt** (Abnahme 28.05.2026), Fassade und Fenster **2027 per Sonderumlage 63.400 €** (Raten 01.03. und 01.09.2027), Rücklage **gering** (rund 10.660 € zum Jahresende 2026), Baulast **hoch** (Zufahrtsbaulast quer übers Grundstück, Vereinigungsbaulast ohne Ausbaureserve). |
| 3 | Mach mir den Quick-Check dazu. Kaufpreis 1.090.000 €, Hausgeld 504 € im Monat, komplett nicht umlagefähig. | Quick-Check-Ansicht: Score und Stufe, Prüfsteine, Zielkaufpreis, Mietpotenzial. Darunter die Karte **Leerstand · 1 Wohnung leer** mit dem Schnitt der vermieteten Wohnungen. Die Rechnung selbst ändert sich durch die Unterlagen nicht. |
| 4 | Welche Mieten habe ich im Schnitt? | Ansicht Mietpotenzial „Quick-Check“: Kopfzeile „Ist im Schnitt … €/m² über 7 vermietete Wohnungen, 1 leer“, eine Zeile je Wohnung mit Balken (Ist, Mittel, Oberwert, Maximum), Knopf CSV, Knopf **Als Objekt übernehmen**. Kein Knopf in die App. Wohnungen ohne Datum der letzten Erhöhung tragen die Pille **ANNAHME**. |
| 5 | Ja, rechne mit der leeren Wohnung neu. | Knopf „Ja, neu rechnen“ bzw. die Antwort: Quick-Check neu mit Nettokaltmiete plus Satz der leeren Wohnung 5 (72 m²). Score und Cashflow bewegen sich, nichts wird gespeichert. |
| 6 | Wie viel Mietpotenzial steckt drin, und woher kommt es? | Claude trennt: Neuvermietung der leeren Wohnung (der größte Teil) und Erhöhung im Bestand (klein, Staffel- und Indexmiete ausgenommen, einige Wohnungen schon am Oberwert). Kein Satz zur Durchsetzbarkeit. |
| 7 | Was steht im Protokoll der letzten Eigentümerversammlung? | Flachdach abgeschlossen und abgenommen, Schlussrechnung 91.240 €. Beschluss Fassade und Fenster 2027 mit Sonderumlage 63.400 € in zwei Raten. Antrag auf höhere Rücklage abgelehnt. |
| 8 | Ist die Baulast ein Problem? | Zufahrts-, Geh- und Leitungsbaulast 2231/1 (4,50 m quer über das Grundstück, Stellplätze S1 bis S4 fallen weg) und Vereinigungsbaulast 2232/1 (kein Anbau, keine Aufstockung) als **hohes Risiko**. Abstandsflächenbaulast 1873/1 und Stellplatzbaulast 1902/1 daneben. |
| 9 | Übernimm den Quick-Check als Objekt. | Rückfrage mit den Feldern, nach Ja neues Objekt. Die Sonderumlage 2027 kommt über die Kette der App mit (Reiter Bewirtschaftung, Raten je Jahr). Link ins Objekt. |

Hinweise für den Dreh:
- Vor dem Dreh einmal das Demokonto leeren bzw. ein altes Objekt Lindenallee 14 auf „verloren“ setzen, damit Schritt 9 ein neues Objekt anlegt.
- Schritt 4 braucht eine Mieterliste, die mit v7310 gelesen wurde. Ältere Vorgänge melden „bitte noch einmal hochladen“.
- Keine echten Namen im Bild. Die Unterlagen tragen erfundene Verwaltungen und Platzhalter.
