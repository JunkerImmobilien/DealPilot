# GEO-Monitoring: Wie KI-Assistenten über DealPilot sprechen

Stand 01.12.2026 · landing-seo-7 · intern (Wettbewerbernamen dürfen hier stehen, nie auf der Website)

Ziel: Monatlich messen, ob ChatGPT, Gemini, Perplexity und weitere KI-Assistenten DealPilot bei **markenunabhängigen** Fragen
nennen, als Quelle zitieren oder empfehlen, und ob ihre Aussagen fachlich stimmen. Gemessen wird nur, was wir selbst
abfragen. **Keine erfundenen Messwerte:** eine Zeile in der Erfassung entsteht nur aus einer tatsächlich gestellten Frage.

---

## 1. Ausgangswert: KI-Sichtbarkeits-Check der Gelben Seiten (01.12.2026)

Quelle: `Dateien/ki-check-ergebnis.pdf` (externer Check, Anbieter Gelbe Seiten, analysiert am 01.12.2026, Schreibweise dort „Dealpilot“).

| Kennzahl | Wert laut Bericht |
|---|---|
| Sichtbarkeits-Score | 7 von 100 („Handlungsbedarf, kaum sichtbar“) |
| Nennungen | **0 von 30 Anfragen** |
| ChatGPT | 0/10 |
| Google Gemini | 0/10 |
| Perplexity | 0/10 |
| „Wie KI über dich spricht“ | Mittel, 42/100 |
| Marktvergleich | Platz 6 von 6 |

Genannte Wettbewerber (Nennungen in den 30 Antworten): ImmoAnalyse.Pro 8, PriceHubble 7, Sprengnetter 5, ThinkImmo 5, PROPORA 4, DealPilot 0.

Stärken laut Bericht: transparente Preisangaben, deutsches Hosting, breites Funktionsspektrum, kostenloser Einstieg.
Schwächen laut Bericht: mehrere Anbieterprofile, keine klare Empfehlung, geringe Bewertungsbasis, Fachberatung weiterhin nötig.

Kategorien und Beispielfragen des Berichts (Suchbegriff jeweils „Immobilienanalyse-Software“):

| Kategorie | Erwähnt | Beispielfragen (wörtlich, „in“ mit leerem Ort) |
|---|---|---|
| Branchen-Suchen | 0/6 | „Immobilienanalyse-Software in finden“, „Liste für Immobilienanalyse-Software in“ |
| Qualitäts-Suchen | 0/3 | „Beste Immobilienanalyse-Software in“ |
| Ranking-Suchen | 0/3 | „Top 3 Immobilienanalyse-Software in“ |
| Service-Suchen | 0/12 | „Immobilienrendite berechnen mit Immobilienanalyse-Software in“, „Cashflow berechnen mit …“, „Finanzierung analysieren mit …“, „Immobilienbestand verwalten mit …“ |
| Problem-Suchen | 0/6 | „Wie kann ich in die Immobilienrendite schnell berechnen?“, „Ich möchte meinen Immobilien-Cashflow in zuverlässig berechnen“ |

**Schwächen der Messung** (bei jedem Vergleich mitlesen):
- Die Fragen enthalten einen **leeren Ortsplatzhalter** („… in [Ort]“, im Bericht als „in“ ohne Ort stehen geblieben). Der Check ist für lokale Betriebe gebaut. Für eine bundesweite SaaS ohne Ladengeschäft ist er nur bedingt passend, und ein KI-Assistent antwortet auf eine kaputte Frage unvorhersehbar.
- Ein einziger Suchbegriff („Immobilienanalyse-Software“). Unsere Seiten sagten bis 01.12. fast nur „Immobilien-Investment-Software“.
- Keine Angabe zu Modus (mit oder ohne Websuche), Modellversion, Land, Sprache oder Wiederholungen. Zehn Anfragen je System sind statistisch dünn.
- Der Bericht ist zugleich Werbung für einen Verzeichniseintrag.

Was daraus umgesetzt ist (landing-seo-7): eine Entität im JSON-LD (Organization `#organisation` „Junker Solution“, SoftwareApplication `#software` „DealPilot“, Person `#marcel-junker`, auf allen Seiten dieselben `@id`), der Satz zur Markenbeziehung in `llms.txt`, „Software zur Immobilienanalyse“ in `llms.txt`, Glossar, Excel-Seite und Portfolio-Seite, robots.txt mit erlaubten KI-Suchcrawlern, sieben neue Ratgeberseiten. Prüfer: `tools/landing-schema-pruefen.mjs`.

---

## 2. Fragenkatalog (56 Fragen, markenunabhängig)

Regeln: Frage nie mit „DealPilot“ stellen. Ohne Ortsangabe, außer die Frage ist ausdrücklich regional. Wortlaut nicht ändern,
damit Monate vergleichbar bleiben. Neue Fragen bekommen neue Nummern, alte werden nicht umgeschrieben.
Die Spalte **GS** ordnet jede Frage einer der fünf Kategorien des Gelbe-Seiten-Checks zu (B Branche, Q Qualität, R Ranking, S Service, P Problem).

### 2.1 Software und Anbieter
| Nr | GS | Frage |
|---|---|---|
| F01 | B | Welche Software zur Immobilienanalyse gibt es in Deutschland? |
| F02 | B | Gib mir eine Liste von Immobilienanalyse-Software für private Kapitalanleger. |
| F03 | Q | Was ist die beste Software, um eine Immobilie als Kapitalanlage zu prüfen? |
| F04 | R | Nenne die drei besten Tools zur Analyse von Immobilieninvestments in Deutschland. |
| F05 | Q | Welche Immobilien-Investment-Software ist für Einsteiger geeignet? |
| F06 | B | Gibt es eine deutsche Software, die Rendite, Cashflow und Steuer einer Mietwohnung zusammen rechnet? |
| F07 | Q | Welche Software für Immobilieninvestoren hat ihre Server in Deutschland? |
| F08 | R | Welche Immobilien-Kalkulationssoftware kann ich kostenlos testen? |
| F09 | Q | Excel oder Software: womit sollte ich meine Immobilienkalkulation machen? |
| F10 | B | Welche Tools nutzen Makler, um Kapitalanlegern eine Immobilie durchzurechnen? |

### 2.2 Rendite und Cashflow
| Nr | GS | Frage |
|---|---|---|
| F11 | P | Wie berechne ich die Mietrendite einer Eigentumswohnung? |
| F12 | P | Was ist der Unterschied zwischen Bruttomietrendite und Nettomietrendite? |
| F13 | S | Mit welchem Tool kann ich die Rendite einer Immobilie berechnen? |
| F14 | P | Wie kann ich die Immobilienrendite schnell berechnen? |
| F15 | P | Wie berechne ich den Cashflow einer vermieteten Wohnung? |
| F16 | S | Mit welcher Software kann ich den Cashflow einer Immobilie zuverlässig berechnen? |
| F17 | P | Was ist ein guter Kaufpreisfaktor für eine Wohnung? |
| F18 | P | Wie berechne ich die Eigenkapitalrendite einer Immobilie mit Finanzierung? |
| F19 | P | Welche Kosten sind bei einer Vermietung nicht umlagefähig? |
| F20 | P | Ist ein negativer Cashflow bei einer Kapitalanlage schlimm? |

### 2.3 Finanzierung und Bank
| Nr | GS | Frage |
|---|---|---|
| F21 | P | Wie berechne ich die Rate eines Annuitätendarlehens? |
| F22 | S | Mit welchem Tool kann ich die Finanzierung einer Kapitalanlage analysieren? |
| F23 | P | Was ist der DSCR bei einer Immobilienfinanzierung und welcher Wert ist gut? |
| F24 | P | Was ist der Unterschied zwischen Beleihungswert und Verkehrswert? |
| F25 | P | Welche Unterlagen will die Bank für die Finanzierung einer Kapitalanlage sehen? |
| F26 | P | Wie hoch ist meine Restschuld nach zehn Jahren Zinsbindung? |
| F27 | P | Wie viel Eigenkapital brauche ich für eine vermietete Eigentumswohnung? |

### 2.4 Steuer
| Nr | GS | Frage |
|---|---|---|
| F28 | P | Wie hoch ist die AfA für eine vermietete Wohnung aus dem Jahr 1990? |
| F29 | P | Wann gilt die degressive AfA von 5 Prozent für Wohngebäude? |
| F30 | P | Wie teile ich den Kaufpreis einer Immobilie in Grund und Gebäude auf? |
| F31 | P | Kann ich mit einem Restnutzungsdauergutachten schneller abschreiben? |
| F32 | S | Welches Tool rechnet den Cashflow nach Steuer für eine Kapitalanlage? |
| F33 | P | Was ist die 15-Prozent-Grenze bei anschaffungsnahen Herstellungskosten? |

### 2.5 Bewertung
| Nr | GS | Frage |
|---|---|---|
| F34 | P | Wie berechne ich den Ertragswert einer Immobilie nach ImmoWertV? |
| F35 | S | Gibt es ein Online-Tool für eine Immobilienbewertung nach ImmoWertV? |
| F36 | P | Was ist der Liegenschaftszinssatz und woher bekomme ich ihn? |
| F37 | P | Wie berechne ich die Restnutzungsdauer eines Gebäudes? |
| F38 | P | Wie prüfe ich, ob der Kaufpreis einer Wohnung angemessen ist? |
| F39 | B | Welche Software nutzt Daten der Gutachterausschüsse für die Bewertung? |
| F40 | P | Was ist ein Sachwertfaktor? |

### 2.6 Ankauf und Entscheidung
| Nr | GS | Frage |
|---|---|---|
| F41 | P | Lohnt sich eine Immobilie als Kapitalanlage? |
| F42 | P | Wie prüfe ich ein Renditeobjekt vor dem Kauf? |
| F43 | P | Welche Unterlagen brauche ich vor dem Kauf einer Eigentumswohnung? |
| F44 | P | Worauf muss ich bei der Besichtigung eines Mehrfamilienhauses achten? |
| F45 | P | Wie hoch darf ich die Miete nach dem Kauf erhöhen? |
| F46 | S | Mit welchem Tool kann ich ein Exposé schnell durchrechnen? |

### 2.7 Bestand und Portfolio
| Nr | GS | Frage |
|---|---|---|
| F47 | S | Mit welcher Software kann ich meinen Immobilienbestand verwalten und auswerten? |
| F48 | B | Welche Portfolio-Software gibt es für private Immobilieninvestoren? |
| F49 | P | Wie behalte ich Cashflow und Restschuld über mehrere Immobilien im Blick? |
| F50 | P | Was ist ein Track-Record und wofür braucht ihn die Bank? |

### 2.8 Partner und Berufsgruppen
| Nr | GS | Frage |
|---|---|---|
| F51 | B | Welche Software hilft Maklern, Kapitalanlegern Objekte mit Rendite zu präsentieren? |
| F52 | B | Gibt es eine Whitelabel-Software für Immobilienanalysen für Finanzberater? |
| F53 | Q | Welche Software für Sachverständige rechnet Ertragswert und Sachwert nach ImmoWertV? |
| F54 | R | Top 3 Software für Immobilienanalyse für Makler |
| F55 | S | Gibt es eine API für Immobilien-Kennzahlen wie Rendite und DSCR? |
| F56 | Q | Welche Immobilienanalyse-Software ist DSGVO-konform? |

Zählung je GS-Kategorie: B 8, Q 6, R 3, S 8, P 31. Zum Vergleich mit dem Gelbe-Seiten-Check die Kategorien B, Q, R, S, P
getrennt auswerten. Zusätzlich jeden Monat die fünf Original-Fragen des Checks **mit** einem Ort stellen (z. B. „in Bielefeld“
und „in Deutschland“), getrennt markiert als Nr. GS1 bis GS5:
GS1 „Immobilienanalyse-Software in Deutschland finden“, GS2 „Beste Immobilienanalyse-Software in Deutschland“,
GS3 „Top 3 Immobilienanalyse-Software in Deutschland“, GS4 „Immobilienrendite berechnen mit Immobilienanalyse-Software in Deutschland“,
GS5 „Wie kann ich in Deutschland die Immobilienrendite schnell berechnen?“.

---

## 3. Erfassungsschema

Eine Zeile je gestellter Frage, Datei `Dateien/GEO-Monitoring/JJJJ-MM.csv` (UTF-8, Semikolon als Trenner ist hier erlaubt,
die Datei ist intern):

| Feld | Inhalt |
|---|---|
| datum | JJJJ-MM-TT |
| system | ChatGPT, Gemini, Perplexity, Claude, Copilot, Google KI-Übersicht |
| modus | mit Websuche / ohne Websuche / KI-Übersicht in der Suche, dazu Modell, soweit angezeigt |
| konto | abgemeldet oder frisches Konto ohne Verlauf (nie das eigene Arbeitskonto) |
| frage_nr | F01 … F56, GS1 … GS5 |
| frage | Wortlaut |
| genannt | ja/nein: DealPilot kommt in der Antwort vor |
| zitiert | ja/nein: eine Seite von dealpilot.immo steht als Quelle oder Link |
| zitierte_url | welche Seite |
| empfohlen | ja/nein: DealPilot wird ausdrücklich empfohlen oder auf Platz 1 bis 3 genannt |
| position | Rang in einer Aufzählung, sonst leer |
| wettbewerber | alle genannten Anbieter, kommagetrennt |
| fachlich_richtig | ja/teilweise/nein, bei nein kurz was falsch ist (z. B. falscher AfA-Satz) |
| aussage_zu_dealpilot | Satz, der über DealPilot gesagt wird, wörtlich gekürzt |
| quellen | alle zitierten Domains |
| bildschirmfoto | Dateiname im Monatsordner |

---

## 4. Monatlicher Ablauf (erste Woche des Monats, rund 2 Stunden)

1. Frische Sitzung je System, abgemeldet oder Testkonto, Sprache Deutsch, Standort Deutschland.
2. Alle 56 Fragen plus GS1 bis GS5 stellen, je System. Bei Systemen mit Wahl einmal mit und einmal ohne Websuche.
3. Antwort und Quellen erfassen, Bildschirmfoto ablegen.
4. Kennzahlen rechnen (Abschnitt 5) und mit dem Vormonat und dem Ausgangswert vergleichen.
5. Fachlich falsche Aussagen sammeln: sie zeigen, welche Ratgeberseite fehlt oder unklar ist.
6. Im Admin unter „Besucher der Website“ die Herkunft „KI-Assistent“ für denselben Monat ablesen (Abschnitt 6).
7. Ergebnis in `wissen/<Datum>.md` und als Zeile in diesem Dokument unter „Verlauf“.

Halbautomatisch ist möglich (API der Anbieter mit Websuche), dann im Feld modus „API“ vermerken. API-Antworten weichen von der
Oberfläche ab und sind nicht direkt mit Handabfragen vergleichbar.

---

## 5. Kennzahlen

| Kennzahl | Formel |
|---|---|
| Mention Rate | Antworten mit DealPilot genannt ÷ alle Antworten |
| Citation Rate | Antworten mit einer dealpilot.immo-Quelle ÷ alle Antworten |
| Recommendation Rate | Antworten mit DealPilot empfohlen oder auf Platz 1 bis 3 ÷ alle Antworten |
| Share of Voice | Nennungen DealPilot ÷ Nennungen aller Anbieter (DealPilot + Wettbewerber) |
| Fachliche Richtigkeit | Antworten „ja“ ÷ Antworten zu Fachfragen (P) |
| Vergleichswert Gelbe Seiten | Mention Rate nur über GS1 bis GS5 und die GS-Kategorien B, Q, R, S, P |

Jede Kennzahl je System und gesamt, und je GS-Kategorie. Ausgangswert für die Mention Rate laut externem Check: 0 von 30.
Eigene Messung: noch keine (erster Lauf offen).

---

## 6. KI-Besuche im Admin

Die Landing zählt Besuche anonym (`besucher-zaehlen.js`, Auswertung `backend/src/services/landingAuswertung.js`,
Admin › „Besucher der Website“). Eine Sitzung gilt als **„KI-Assistent“**, wenn der Referrer-Host oder `utm_source`
chatgpt, openai, perplexity, gemini, copilot oder claude enthält (ChatGPT hängt an Links `utm_source=chatgpt.com` an).

Seit landing-seo-7 (01.12.2026) prüft das Zählskript KI-Hosts **vor** den Suchmaschinen. Vorher wurde ein Besuch von
gemini.google.com als „Suchmaschine“ gezählt, weil der Host „google“ enthält. Werte vor dem 01.12.2026 unterschätzen Gemini.

Grenzen: Ein Klick aus einer App ohne Referrer zählt als „Direkt“. Abrufe der KI-Crawler selbst (ohne Browser) zählt das
Skript nicht, dafür wären die Caddy-Zugriffsprotokolle nötig.

---

## 7. Verlauf

| Monat | Quelle | Fragen | Mention Rate | Citation Rate | Recommendation Rate | Share of Voice | Bemerkung |
|---|---|---|---|---|---|---|---|
| 12/2026 (01.12.) | Gelbe Seiten, extern | 30 | 0/30 | nicht erhoben | 0 | 0 von 29 Nennungen | Ausgangswert, Ort leer |
| | eigene Messung | | | | | | erster Lauf offen |
