# Skill „DealPilot und ViVi“: Anleitung

Stand 08.12.2026, v6580 (zuerst v6270). Mit dem Skill nutzt Claude die Connectoren DealPilot und ViVi zusammen für die Jahresarbeit an vermieteten Objekten. Claude liest und rechnet, geändert wird nur nach deinem Ja. Keine Steuer- und keine Rechtsberatung.

## Was der Skill kann

| Ablauf | Beispielsatz | liest aus ViVi | liest aus DealPilot |
|---|---|---|---|
| Nebenkostenabrechnung prüfen | „Prüf meine Nebenkostenabrechnung 2025 für die Lindenallee.“ | Kosten je Kostenart, Vorauszahlungen, Mietzeiträume | Wohnungen und Flächen, umlagefähig und nicht umlagefähig, Belege |
| Anlage V vorbereiten | „Bereite die Anlage V 2025 vor.“ | Summen je Zeile der Anlage V, Posten, Zinsen laut Tilgungsplan | Steuerwerte mit AfA und Schuldzinsen, Lücken, PDF Werbungskosten mit Anlage V |
| Mieteingänge gegen Soll | „Sind 2025 alle Mieten eingegangen?“ | Mietzahlungen und Mieterkonto (nur mit Connector ViVi), sonst Jahressumme | Ist-Miete je Wohnung, Plan gegen Ist |
| Mieterhöhungsspielraum | „Wo kann ich die Miete erhöhen?“ | letzte Erhöhung, Index, Staffel | Mietspiegel, zulässige Miete, frühester Termin |
| Jahresabschluss je Objekt | „Jahresabschluss 2025 für die Lindenallee.“ | offene Vorgänge, Handwerkerrechnungen, Restschuld | Jahresabschluss, geführter Abgleich, Festschreiben auf Wunsch |
| Fragen je Objekt (seit v6420) | „Welche Fristen stehen an?“, „Was bleibt beim Verkauf?“, „Wie ist das Objekt versichert?“, „Wann läuft der Energieausweis ab?“ | Versicherungskosten zum Vergleich | `objekt_termine`, `objekt_verkauf`, `objekt_versicherungen`, `objekt_energie` |
| Buchhaltung mit ViVi (seit v6430) | „Ordne meine Belege 2025 der Anlage V zu.“ | Buchungen und Belege, Buchen nur über den Connector ViVi nach Ja | `belege_liste`, `vivi_belege`, `unterlagen_hochladen`, `jahresabgleich_gefuehrt` |
| Hilfe und Fachfragen (seit v6430) | „Was ist der Liegenschaftszins?“, „Wie funktioniert die Kappungsgrenze?“ | nicht nötig | `hilfe_suchen`, für aktuelle Daten von außen die eigene Websuche, gekennzeichnet |

Die Abrechnung an die Mieter mit Mieterbrief erstellt ViVi selbst. Der Skill prüft sie vorher.

**Neu in v6580 (Marcel 08.12.2026):**

- **Erklärung und Einstieg am Anfang** (was der Skill ist, drei Connectoren, erste Schritte, Beispielsätze) und eine **vollständige Liste aller Funktionen** in `referenz/funktionen.md` (alle Werkzeuge von DealPilot nach Bereichen, dazu die des Makler-Hubs).
- **Prüfung zu Beginn, einmal je Chat:** welche Connectoren im Chat verbunden sind und, über `integrationen_status`, ob ViVi und der Makler-Hub im DealPilot-Konto eingerichtet sind. Fehlendes schlägt Claude **einmal** am Ende der ersten Antwort vor, mit Anleitung und dem Link aus dem Werkzeug. Sagt man nein, kommt es im selben Chat nicht wieder.
- **Anleitungen** in `referenz/einrichtung.md`: DealPilot in Claude und ChatGPT verbinden, ViVi in DealPilot verbinden (Token, Link, Objekt verknüpfen), Connector ViVi hinzufügen, Makler-Hub verbinden und einrichten.
- **Buchen in ViVi nur über den eigenen Connector von ViVi**, nach Vorschau und Ja. Die Anbindung in DealPilot liest nur. Nie über den Browser.
- **Makler-Hub:** nur, wenn er im Paket ist oder seine Werkzeuge da sind. Linien, Makler-Vorgänge mit Vorhaben und Ja, Einrichtung des Hubs mit sicherem Link für Zugangsdaten.
- **Name bleibt `dealpilot-vivi`**, damit das Hochladen die alte Fassung in Claude ersetzt statt einen zweiten Skill daneben zu legen.

Im Connector selbst (v6580): Ist ViVi im Konto nicht verbunden, sagt DealPilot das Claude beim Verbinden einmal mit (instructions), mit Link in die Einstellungen. Die Werkzeuge `vivi_*` geben ohne Token zusätzlich Link und Nutzen mit (`services/mcp/viviHinweis.js`).

## Einrichten in Claude (einmal, am Rechner)

1. **DealPilot verbinden** (Pflicht): Claude › Einstellungen › Connectors › „Eigenen Connector hinzufügen“, Name `DealPilot`, Adresse `https://app.dealpilot.immo/mcp`, verbinden, in DealPilot zustimmen. Für Nebenkosten und Belege beim Zustimmen auch das Häkchen „Belege und Unterlagen lesen“ setzen (nachträglich unter DealPilot › Einstellungen › Konto › „Mit Claude verbunden“).
2. **ViVi verbinden** (empfohlen): in ViVi unter Einstellungen › Integrationen › „MCP-Verbindung“ steht die Anleitung. Kurz: in Claude „Eigenen Connector hinzufügen“, Name `ViVi`, Adresse `https://mcp.vivi-immo.de/mcp`, hinzufügen, bei ViVi „Erlauben“. Die Verbindung richtest du im Hauptkonto von ViVi ein. Ohne diesen Connector liest Claude ViVi über DealPilot (Objekt muss in DealPilot mit ViVi verknüpft sein, Paket ab Investor), dann fehlen nur die Mietzahlungen je Monat und das Mieterkonto.
3. **Skill herunterladen:** DealPilot › Einstellungen › Konto › „Skill für Abrechnungen mit ViVi“ › „Skill herunterladen“, oder im Fenster „DealPilot mit Claude verbinden“ unter „Skill für Abrechnungen mit ViVi“. Die Datei heißt `dealpilot-vivi-skill.zip`. Nicht entpacken.
4. **Skill hochladen:** Claude › Einstellungen › Fähigkeiten. Ist „Code-Ausführung und Dateierstellung“ aus, einschalten. Unter „Skills“ auf „Skill hochladen“ und die ZIP-Datei wählen. Danach steht `dealpilot-vivi` in der Liste und ist eingeschaltet.
5. Im Chat einfach fragen. Claude lädt den Skill von selbst, wenn die Frage passt.

Skills gibt es je nach Claude-Tarif. Ein Skill gilt nur für dein Claude-Konto. In einem Team lädt ihn jedes Mitglied selbst hoch bzw. der Admin stellt ihn bereit.

## ChatGPT

ChatGPT kennt keine Skills in diesem Format. Derselbe Ablauf steht im Connector DealPilot als geführter Ablauf **„Abrechnung mit ViVi“** (MCP-Prompt `abrechnung_mit_vivi`, Argumente ablauf, objekt, jahr). Zeigt ChatGPT die Abläufe nicht an, schreib in die Anweisungen des Projekts: „Nutze für Abrechnungen den Ablauf Abrechnung mit ViVi von DealPilot“, oder lade die Datei `SKILL.md` aus dem ZIP als Projektdatei hoch. Der Connector von ViVi funktioniert laut ViVi auch in ChatGPT.

## Regeln im Skill

- Zahlen nur aus den Werkzeugen, jede Zahl mit „laut ViVi“ oder „laut DealPilot“, Abweichungen nebeneinander, nichts doppelt zählen.
- Schreiben in DealPilot oder ViVi nur nach ausdrücklichem Ja mit alt und neu, Löschen nie, Mails und Briefe an Mieter nur als Entwurf.
- Am Ende jedes Steuer- oder Nebenkostenergebnisses: „Das ist eine Vorbereitung und keine Steuer- oder Rechtsberatung.“
- Mieter nur mit Wohnung und Abkürzung, nie Bankdaten. Namen nie in DealPilot-Felder.
- Quellen nach außen nur DealPilot, ViVi und ImmoMetrica.
- Kundentexte ohne Gedankenstrich und Semikolon.

## Dateien

| | |
|---|---|
| Skill (Quelle) | `Dateien/MCP/skills/dealpilot-vivi/SKILL.md`, `referenz/ablaeufe.md`, `referenz/einrichtung.md`, `referenz/funktionen.md` |
| ZIP zum Herunterladen | `frontend/downloads/dealpilot-vivi-skill.zip`, gebaut mit `node tools/skill-zip-bauen.mjs dealpilot-vivi` (bitgenau reproduzierbar) |
| MCP-Prompt | `backend/src/services/mcp/prompts.js`, `abrechnung_mit_vivi` |
| Prüfer | `node tools/mcp-integrationen-pruefen.mjs` (Prompt je Ablauf, Werkzeuge vorhanden auch hub_, Ergebnisfelder im Code, Einstieg, Prüfung zu Beginn, Buchen nur über ViVi, alle Werkzeuge in funktionen.md, nur bekannte Adressen, mit `--netz` erreichbar, ViVi-Hinweis im Connector, ZIP passt zur Quelle) |

**Wer den Skill ändert, baut das ZIP neu** (`node tools/skill-zip-bauen.mjs dealpilot-vivi`) und zieht den Buster `?v=` von `SKILL_ZIP` in `frontend/js/mcp-apps.js` hoch. Sonst wird der Prüfer rot bzw. der Browser liefert das alte ZIP.
