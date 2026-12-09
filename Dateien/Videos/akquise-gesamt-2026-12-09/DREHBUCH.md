# Drehbuch: Akquise von der offenen Anzeige bis zum Objekt im Bestand

Stand 09.12.2026, Vorbereitung. Noch nichts aufgenommen.

Marcel 09.12.2026: ein Video über den ganzen Ablauf. Claude und ChatGPT anbinden, Anzeigen aus offenen Tabs lesen (ImmoScout und
Ohne-Makler, Wohnungen in Leipzig, Dortmund und Eching bei München, dazu Mehrfamilienhäuser), Demo-Exposés per Mail, Unterlagen
einlesen, Quick-Check, Daten übernehmen, Akquise im Makler-Hub mit dem Akquise-Konto (Investor-Linie), Objekt übertragen. Am Schluss
muss klar sein: das Objekt ist im Bestand.

## Regeln für diese Aufnahme

- **Portale dürfen sichtbar sein** (Marcel 09.12.: „b“). Das ist eine Ausnahme von „keine Quelle nach außen“, nur für dieses Video.
- **Keine personenbezogenen Daten im Bild:** Name, E-Mail, Telefon, Foto von Anbietern und Maklern, die eigene Mailadresse im
  Formular ebenfalls. Wegschneiden oder Milchglas (Kästen wie bei Werbung v3c, `milchglas/hand-kaesten.json`). Danach
  `adressen-liste-pruefen.mjs` bzw. Sichtprüfung je Szene.
- **Echte Anbieter werden nie angeschrieben.** In Szene D füllt Claude das Formular aus, abgeschickt wird nicht. Der Schnitt endet vor
  dem Senden-Knopf. „Gesendet“ zeigen wir nur am Demo-Fall (Rückmeldung an DealPilot, Status „Angefragt“).
- Echte Anschriften: nur PLZ, Ort und Ortsteil aus den Anzeigen sind im Bild. Straßen stehen nur in den Demo-Exposés und sind erfunden.
- Kein Pilot und kein Mechaniker im Bild. Kein Nachbau der Claude- oder ChatGPT-Oberfläche, nur echte Aufnahmen (05.12.).
  Logos von Anthropic und OpenAI erst nach der Markenanfrage im fertigen Schnitt verwenden (offen seit 08.12.).
- Andere Claude-Sitzungen dürfen während der Aufnahme nicht auf Chrome zugreifen (10.11.): vorher `ListAgents`, Makler-Hub- und
  Homepage-Sitzung um Pause bitten. Aufnahmefenster nur per Titel greifen, nie per `MainWindowHandle` (14.10.).
- Sprecher: Marcels Stimmklon (Higgsfield/ElevenLabs), jeden Absatz per Transkription gegen den Text prüfen. Ohne Sprecher als
  stumme Fassung mit Untertiteln möglich.
- Umgebung: DealPilot **Staging**, Hub **lokal** (localhost:4170) mit Staging verknüpft, Exposés gehen als `datei_base64`.

## Format und Länge (Vorschlag)

- **16:9, 1920 × 1080, etwa 7 bis 9 Minuten**, mit Kapitelmarken A bis G. Das ist die Hauptfassung für YouTube und die Videothek.
- **9:16 als Kurzfassung, 60 bis 75 Sekunden:** nur C → D → F → G (Tabs lesen, Grobeinschätzung, Sammel-Ja, Quick-Check,
  Bestand). Für Reels, Shorts und TikTok.
- Kapitel A und B (Anbinden) sind auch einzeln nutzbar (je etwa 60 bis 90 Sekunden).

## Fälle

Eckdaten in `anzeigen.json` (nur gelesen, nichts abgeschickt). Demo-Unterlagen in `exposes/` (Erzeuger `exposes-erzeugen.mjs`).

| Fall | Portal | Objekt | Preis | Fläche | Rolle im Film |
|---|---|---|---:|---:|---|
| L1 | Ohne-Makler | ETW Leipzig-Südvorstadt, 1,5 Zi., vermietet | 144.500 € | 40,79 m² | Kennung im Betreff, wird übernommen und in den Bestand übertragen |
| L2 | Ohne-Makler | ETW Leipzig-Südvorstadt, 2 Zi., TG, vermietet | 180.000 € | 60,11 m² | **unklarer Fall**: Exposé ohne Kennung, nur „ca. 60 m², VB“, Hub fragt nach |
| D1 | Ohne-Makler | ETW Dortmund-Holte, 2 Zi., vermietet | 89.900 € | 46 m² | Kennung, Grobeinschätzung „nicht spannend“ möglich (Hausgeld 285 €) |
| E1 | Ohne-Makler | ETW Eching bei München, 2 Zi. | 315.000 € | 59 m² | Anzeige ohne Miete und Hausgeld, Exposé **ohne Kennung**, Zuordnung über Zahlen |
| M1 | ImmoScout | MFH Dortmund-Nordmarkt, 4 WE + Laden | 450.000 € | 307,59 m² | Kennung, Mieterliste als zweite Mail |
| M2 | ImmoScout | MFH Leipzig-Neuschönefeld, 8 WE | 649.000 € | 336 m² | Kennung, Mieterliste, zweiter Kandidat für den Bestand |

## Szenen

Spalten: **Werkzeug** · **Eingabe** · **erwartete Anzeige** · **Schnitt**.

### A · Claude anbinden (ca. 75 s)

| # | Werkzeug | Eingabe | Erwartete Anzeige | Schnitt |
|---|---|---|---|---|
| A1 | DealPilot Staging, Start › „Verbinden und lernen“ | Kachel „Mit Claude verbinden“ | Fenster mit Anleitung, Adresse des Connectors | Mailadresse oben rechts unter Milchglas |
| A2 | claude.ai › Einstellungen › Connectors | Connector-Adresse einfügen, „Verbinden“ | Zustimmungsseite von DealPilot | Anmeldung wegschneiden (Passwort nie im Bild) |
| A3 | DealPilot Zustimmungsseite | Häkchen „Claude darf Inhalte meiner Belege und Unterlagen lesen“ setzen, zustimmen | zurück in Claude, Connector „verbunden“ | Häkchen groß zeigen, Sprecher: Freigabe ist freiwillig, standardmäßig aus |
| A4 | Claude-Chat | „Was kann DealPilot für mich tun?“ | `dealpilot_start` mit Übersicht | 3 s stehen lassen |

### B · ChatGPT anbinden (ca. 60 s)

| # | Werkzeug | Eingabe | Erwartete Anzeige | Schnitt |
|---|---|---|---|---|
| B1 | DealPilot Start › Kachel „Mit ChatGPT verbinden“ | Klick | Anleitung mit Abschnitt ChatGPT offen | wie A1 |
| B2 | chatgpt.com › Einstellungen › Apps/Connectors | Adresse einfügen, verbinden, DealPilot zustimmen | Connector aktiv | Anmeldung wegschneiden |
| B3 | DealPilot Start › „Verbindungen“ | Klick | Zeilen Claude und ChatGPT getrennt, je „verbunden“ | Übergang: „Ab hier zeigen wir es in Claude, in ChatGPT geht es genauso.“ |

### C · Anzeigen aus offenen Tabs (ca. 90 s)

| # | Werkzeug | Eingabe | Erwartete Anzeige | Schnitt |
|---|---|---|---|---|
| C1 | Chrome | sechs Tabs offen: L1, L2, D1, E1 (Ohne-Makler), M1, M2 (ImmoScout) | Tableiste mit sechs Anzeigen | Kurz durch die Tabs klicken; Anbieterkasten rechts (Name, Foto, Telefon) unter Milchglas |
| C2 | Claude mit Chrome-Erweiterung | „Lies die Anzeigen aus meinen offenen Tabs und schätz sie grob ein.“ | Claude liest Tab für Tab (Balken der Erweiterung sichtbar), ruft `akquise_grobeinschaetzung` mit 6 Anzeigen, Herkunft „Tab“ | Lesen auf 2× beschleunigen |
| C3 | Ansicht Grobeinschätzung | – | sechs Karten mit Score, Stufe, Urteil, Zielkaufpreis, „aus Anzeige gelesen“; ohne Straße „Lage angenommen: Stadtgebiet Südvorstadt in Leipzig“ bzw. „Ortskern von Eching“; Annahmen (Hausgeld) an der Karte | Halt 4 s, Sprecher erklärt Annahme und Stufe |
| C4 | Claude | – | Abschlusssatz: welche spannend, welche nicht | – |

### D · Spannend → Sammelanfrage mit einem Ja (ca. 75 s)

| # | Werkzeug | Eingabe | Erwartete Anzeige | Schnitt |
|---|---|---|---|---|
| D1 | Claude | „L1, E1, M1, M2 und L2 sind spannend, frag die Exposés an.“ | `akquise_anfragen` Vorschau: je Anzeige Text mit Kennung DP-xxxxxx, Absender = eigener Name und Mail | eigene Mail und eigener Name im Bild unter Milchglas (Marcel: personenbezogene Daten nicht zeigen) |
| D2 | Claude | „Ja“ | ein Ja für alle fünf | – |
| D3 | Chrome (Erweiterung) | Claude öffnet den Tab L1, füllt das Kontaktformular aus (Text mit Kennung) | ausgefülltes Formular | **Schnitt vor dem Senden-Knopf.** Untertitel „Im Film nicht abgeschickt, echte Anbieter“ |
| D4 | Claude › `akquise_pipeline` | – | Pipeline: Fälle in „Treffer“ bzw. „Anfrage vorbereitet“, nach Senden „Angefragt“ (v7170: erst nach dem Senden) | „Angefragt“ nur zeigen, wenn ein Demo-Senden gemeldet wurde, sonst den Vorbereitet-Stand |

### E · Exposés kommen per Mail in den Hub (ca. 90 s)

| # | Werkzeug | Eingabe | Erwartete Anzeige | Schnitt |
|---|---|---|---|---|
| E1 | Hub lokal, Postfach der Investor-Linie | Mails laut Versandplan (unten) | Eingang mit vier bis sechs Mails | Absenderadressen der Demo-Mails sind erfunden, trotzdem prüfen |
| E2 | Hub › Telegram/Aufgaben | – | Meldung „Exposé zu DP-xxxxxx eingegangen“ (L1), Zuordnung über Kennung | Telegram-Ausschnitt nur, wenn keine Nummer im Bild |
| E3 | Hub | Mail E1 ohne Kennung | DealPilot ordnet über Zahlen zu: „vermutlich E1, Preis, Fläche, Zimmer, PLZ stimmen“ | – |
| E4 | Hub › Aufgabe „Exposé zuordnen“ | Mail L2 (unklar) | Aufgabe mit Knöpfen: „L1, DP-…“, „L2, DP-…“, „Neuer Fall“; Klick auf L2 | Sprecher: „Wenn es nicht eindeutig ist, fragt DealPilot nach statt zu raten.“ |
| E5 | Hub | zweite Mail zu M1 mit Mieterliste und Energieausweis | weitere Unterlagen am Fall | – |

### F · Quick-Check, Gegenprüfung, Übernahme (ca. 120 s)

| # | Werkzeug | Eingabe | Erwartete Anzeige | Schnitt |
|---|---|---|---|---|
| F1 | Claude › `akquise_expose` (bzw. vom Hub ausgelöst) | Fall E1 | Exposé eingelesen, Felder mit „neu“ (Miete 890 €, Hausgeld 310 €) | – |
| F2 | `akquise_gegenpruefung` | Fall E1 | Anzeige gegen Exposé: was neu, was abweicht; Score vorher/nachher | Halt 4 s |
| F3 | Quick-Check-Fenster in DealPilot | Fall L1 öffnen | Quick-Check mit Annahmen sichtbar (v7170), Urteil passend zur Stufe (v7160); Ja/Nein-Karte Marktpreisindikation, hier „Nein“ (kein Kontingent verbrauchen) | – |
| F4 | Unterlagen | Teilungserklärung und Energieausweis L1 hochladen | eingelesen, MEA 38/1.000, Energieklasse übernommen | – |
| F5 | `quickcheck_uebernehmen` bzw. „Objekt anlegen“ | Ja | Objekt angelegt mit allen Feldern aus Anzeige, Exposé und Unterlagen | – |

### G · Übertragen in den Bestand (ca. 60 s)

| # | Werkzeug | Eingabe | Erwartete Anzeige | Schnitt |
|---|---|---|---|---|
| G1 | DealPilot, Objekt L1 | Status „gewonnen“ bzw. `objekt_status_aendern` (Kauf beurkundet) | Pipeline-Fall „Gekauft“, Objekt im Bestand | – |
| G2 | DealPilot Portfolio / Dashboard | – | **Objektkarte L1 im Bestand**, Portfolio-Summen enthalten L1 | Zoom auf die Karte, Untertitel „Jetzt im Bestand“ |
| G3 | Claude › `portfolio_lesen` | „Wie steht mein Portfolio jetzt?“ | Dashboard mit L1 im Bestand | Schlussbild 4 s, Abspann |

## Versandplan der Demo-Mails (nur Plan, nichts gesendet)

Absender: erfundene Adresse der Demo-Firma (z. B. `expose@demo-immobilien.test`, Domain `.test`, kommt nie bei echten Servern an),
Empfänger: Postfach der Investor-Linie im lokalen Hub. Die Kennung DP-xxxxxx entsteht erst beim Anfragen (erste sechs Hex-Zeichen der
pipeline_id) und wird kurz vor dem Versand eingesetzt.

| Reihenfolge | Fall | Betreff | Anhänge | Erwartete Zuordnung |
|---|---|---|---|---|
| 1 | L1 | `AW: Ihre Anfrage DP-xxxxxx Wohnung Leipzig-Südvorstadt` | L1-expose.pdf | Kennung |
| 2 | M1 | `AW: DP-xxxxxx Mehrfamilienhaus Dortmund` | M1-expose.pdf | Kennung |
| 3 | E1 | `Exposé Eigentumswohnung Eching` (ohne Kennung) | E1-expose.pdf | Zahlen: 315.000 €, 59 m², 2 Zi., 85386, ETW |
| 4 | L2 | `Ihre Anfrage zur Wohnung in Leipzig` (ohne Kennung) | L2-expose.pdf (Preis VB, ca. 60 m²) | **unklar** → Aufgabe „Exposé zuordnen“, Kandidaten L1/L2 |
| 5 | M2 | `AW: DP-xxxxxx MFH Leipzig` | M2-expose.pdf, M2-mieterliste.pdf | Kennung |
| 6 | M1 | `AW: DP-xxxxxx weitere Unterlagen` | M1-mieterliste.pdf, M1-energieausweis.pdf | Kennung, Unterlagen an bestehenden Fall |
| 7 | L1 | `AW: DP-xxxxxx Unterlagen` | L1-teilungserklaerung.pdf, L1-energieausweis.pdf | Kennung |

D1 bekommt keine Mail (im Film „nicht spannend“, keine Anfrage).

## Was für die Aufnahme noch fehlt

1. **v7170 auf Staging** (läuft): Postfach-Zuordnung nur Investor-Linie, Name im Formular, „Angefragt“ erst nach Senden, Exposé-Quick-Check mit Annahmen.
2. **Hub lokal mit DealPilot Staging verknüpfen** (Hub-Sitzung, 0.50.0): Hub-Firma mit dem Staging-Konto verknüpfen, Investor-Linie an dieser Firma.
3. **Secrets setzt Marcel selbst:** `DP_HUB_SECRET` (Hub lokal) passend zu Staging und `HUB_MCP_SECRET` auf DealPilot Staging. Anleitung kommt von der Hub-Sitzung.
4. **Versand der Demo-Mails** ins lokale Hub-Postfach: Weg klären (SMTP des Hubs lokal, oder Einspielen über den Hub-Assistenten „Exposé an DealPilot“ mit `datei_base64`).
5. **ChatGPT-Anmeldung** in Chrome mit Marcels Konto (Marcel meldet sich selbst an), Claude-Konto mit Chrome-Erweiterung im Aufnahme-Profil.
6. **Andere Sitzungen pausieren:** Makler-Hub-Sitzung und Homepage-Sitzung greifen sonst auf Chrome zu.
7. **Anzeigen kurz vor der Aufnahme prüfen:** sind die sechs noch online? Sonst Ersatz aus derselben Suche (Eckdaten in `anzeigen.json` und Exposé neu erzeugen, Zahlen müssen gleich sein).
8. **Sprechertext** schreiben und mit dem Klon erzeugen (Credits frei, Kosten im Bericht nennen).
9. **Logos Anthropic/OpenAI:** Markenanfrage offen, bis dahin ohne Logos im Abspann.
