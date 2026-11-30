# Videothek: Minuten und Abdeckung (Stand 30.11.2026, Fork V4)

## A · Warum 179 statt 206 Minuten?

**Die Zahl stimmt.** Die Videothek zählt sie im Browser selbst (`frontend/landing/dp2-live.js`, `thek()`): Summe von `dauer_ton` (vertonte Fassung, sonst `dauer`) aus `assets/videothek/videos.json`, gerundet auf Minuten. Es gibt keine zweite, gepflegte Zahl.

| Stand | Videos | vertont | stumm |
|---|---:|---:|---:|
| bis 30.11. (`e6500ee46`, landing-pruefung-1) | 38 | 206,4 min | 210,7 min |
| landing-videothek-18 (`e78ebbcee`, 30.11.) | 45 | 178,9 min | 183,2 min |
| heute Staging und Prod (`83df27374`) | 45 | **179,3 min** | 183,6 min |

Die 45 vertonten Dateien wurden auf Prod per `ffprobe` über https gemessen. Zusammen sind es 10.760 s = **179,3 min**, jede Datei weicht höchstens 0,7 s von `videos.json` ab. Es liegt also kein Zählfehler vor, und es wurde nichts korrigiert.

**Woher die 27 Minuten kommen:**

1. **Sieben Neuaufnahmen sind sehr viel kürzer** und haben weniger Kapitel. Zusammen fehlen dadurch 1.839 s, rund **31 min**:

| Video | vorher | jetzt | Kapitel | was fehlt |
|---|---:|---:|---|---|
| 26 Mieterhöhung und Zielbild | 12:26 | 1:13 | 16 → 4 | Schritt für Schritt je Wohnung (Mietvertrag, Soll, Zielbild, Ertragswert), Tab Miete, Bewertung, Bank-PDF |
| 15 Steuer im Bestand | 5:07 | 1:02 | 13 → 4 | Halter, AfA, Steuer-Modul, Steuerformular pro Jahr, Detail-Modus, Erhaltungsaufwand |
| 28 Alle Unterlagen reinladen | 5:07 | 1:10 | 21 → 4 | 13 Dateien einzeln, Art erkennen, Schwärzung, Auswertung, Übernehmen, Wohnungen |
| 11 Pilot-Analyse | 5:27 | 1:57 | 14 → 6 | Stärken/Risiken, Verhandlung, Bankargumente, „Einfach statt Detail“, „was der Pilot nicht tut“ |
| 12 Bewertung und KPIs | 4:22 | 1:14 | 13 → 4 | wie gerechnet wird, Ampel je Kennzahl, Bewertungsprofil, zwei Teil-Scores |
| 13 Deal-Aktion | 3:49 | 0:54 | 8 → 3 | Bereit zum Abflug, Netzwerk, Gutachter und Beratung |
| 21 Portfolio-Cockpit | 3:00 | 1:09 | 11 → 4 | Portfolio-Score, Steuer über alle, Projektion, Portfolio-Pilot fragen |

2. **Weitere Kürzungen um 15,7 min**, meist der weggeschnittene stumme Start oder einzelne Kapitel:

| Video | gekürzt um |
|---|---:|
| Ü3 | 181 s (3 min) |
| 25 | 189 s, Kapitel „Im Reiter Objekt“ fehlt |
| 27 | 104 s, Tooltip, Erstattungen und Pilot-Steuer fehlen |
| 10a | 55 s |
| 02 | 48 s |
| 03 | 40 s |
| Ü1 | 32 s |
| 14 | 27 s |
| Ü2 | 16 s |

3. **Neu dazugekommen sind 20,0 min:**

| Video | Länge |
|---|---:|
| Spot 2 | 3:35 |
| Modul 30 | 4:31 |
| 31 Objekt-Cockpit | 1:27 |
| 32 Jahresabgleich | 1:01 |
| 33 Belege | 1:05 |
| 34 EK-Rendite | 0:47 |
| 35 ViVi | 0:59 |
| 36 Deal-Check | 1:37 |

**Unterm Strich:** 7 Videos mehr, aber 27 min weniger. Inhaltlich fehlen jetzt die ausführlichen Durchgänge von **26, 15, 28, 11, 12, 13 und 21**. Am deutlichsten ist das bei 26: Dort fehlen über 11 Minuten Mieterhöhung Wohnung für Wohnung. Die langen Altfassungen gibt es noch, siehe Teil C. Sie ließen sich ohne Credits als zweite Fassung „ausführlich“ wieder einstellen.

M10a, M31 und „Video folgt“ erklären den Rückgang nicht. M31 war nur zwischen landing-videothek-20 und -21 Platzhalter und ist wieder drin.

## B · Haben wir alles erklärt?

Legende: ✓ erklärt · ◐ nur angerissen oder seit der Kürzung zu knapp · ⚠ Video zeigt einen alten Stand · ✗ kein Video

| Bereich / Funktion | Video | Stand |
|---|---|---|
| Quick-Check | Ü1, 02 | ✓ |
| Datenaufnahme (Exposé, Sprache, ImmoMetrica, geführt) | 03, 05, 25 | ✓ |
| Unterlagen einlesen (Mietverträge, Protokolle, WP) | 28 | ◐ seit Kürzung |
| Reiter Objekt, Marktbewertung Stufe 1 bis 3 | 30 | ✓ |
| Investition, Nebenkosten, Sanierung | 06 | ✓ |
| Miete und Mietvertrag | 07 | ⚠ **Mietlogik M1 (1.0.267)** fehlt: „zulässig/Maximum“, „Maximum übernehmen“, Neuvermietung = Marktdurchschnitt minus Abschlag |
| Mieterhöhung und Zielbild | 26 | ◐ ⚠ zu knapp, M1-Logik fehlt |
| Neue Wohneinheiten anlegen (MFH) | Ü3, 26 alt | ◐ kein eigenes Kapitel |
| Finanzierung, Darlehen I/II | 08 | ✓ |
| **KfW** (Förderdarlehen, Zusage einlesen, tilgungsfreie Jahre, Zuschuss) | – | ✗ (Ausbau wartet auf Frage 1) |
| Bewirtschaftung | 09 | ✓ |
| Steuer AfA, BMF, RND, 15 % | 10a, 10b, 10c, 23 | ✓ |
| Steuerverlauf / Wendepunkt | 27 | ✓ |
| Pilot-Analyse | 11, 29 | ◐ seit Kürzung |
| Bewertung, KPIs, Score | 12 | ◐ seit Kürzung |
| EK-Rendite und Hebel | 34 | ✓ |
| Deal-Aktion | 13 | ◐ |
| Bank-PDF, Bankexport | 19, 20 | ✓ |
| Investment-PDF | Ü2 | ✓ |
| Ankauf → Bestand | 14, Spot 2 | ✓ |
| Objekt-Cockpit, Jahresabgleich | 31, 32 | ✓ |
| Steuer im Bestand | 15 | ◐ seit Kürzung |
| Belege / Datenraum | 33 | ✓ kurz. Belege mit Zahlungsjahr und Zinsbescheinigung folgen nach Frage 2/5 |
| ViVi | 35 | ✓ |
| Portfolio-Cockpit und Pilot | 21 | ◐ seit Kürzung |
| Objekt übertragen | 17 | ✓ |
| Telegram-Bot | 22 | ✓ |
| Bodenrichtwert, Ämter | 24 | ✓ |
| Deal-Check (Landing, 3,99 €) | 36 | ✓ |
| **Haus-Check (Landing, 9,99 €)**, Karte, 16-seitiger Bericht | – | ✗ |
| **Marktbericht als eigene App/Bericht** (Lage, Markt am Ort, PDF) | 18 war raus, 30 zeigt nur die Stufen im Objekt | ✗ eigenes Video |
| **Eigennutzer-Modus** (Selbst genutzt, Haus-Score) | – | ✗ erst nach Prod-Rollout E2/F1 |
| Partner-Cockpit, Kunden, Senden, Anmerkungen, Übergabe | P1 bis P5 | ✓ |
| Kunde mit Partner | K1 | ✓ |
| Whitelabel / Darstellung (Farben, Logo) | P1 angerissen | ◐ |
| Einstellungen / Investmentprofil, eigene Grenzen | 08, 12 alt | ◐ seit Kürzung kein Kapitel „Deine Schwellen“ mehr ausführlich |
| Umsetzungswünsche (Entwicklungspartner) | – | ✗ nachrangig |
| Abo, Preise, Kontingente | – | ✗ nachrangig |
| **Objektkarte: Duplizieren und Löschen mit Rückgängig (K1)** | – | ✗ klein, nur auf Staging |

### Vorschläge (nichts aufgenommen, keine Credits ausgegeben)

Für die Credits gilt die Erfahrung aus v3910: 9 Videos kosteten 76 Credits, also rund **8 Credits je Video** bei 2 bis 5 min Stimmklon. Ein Video einstellen ohne neue Aufnahme kostet 0 Credits.

| Prio | Vorschlag | Credits |
|---|---|---:|
| 1 | **Lange Altfassungen von 26, 15, 28, 11, 12, 21 (und 13) als „ausführlich“ wieder einstellen**, neben den Kurzfassungen. Vorher je Fassung prüfen, ob sie alte Optik zeigt (alte Steuergrafik, Mietlogik vor M1). Die Dateien liegen in `/root/backups/videos-alt-20261130/`. Damit kämen etwa 30 min zurück. | 0 |
| 2 | **26 neu, ausführlich und mit Mietlogik M1**: Wohnung für Wohnung, „zulässig/Maximum“, Neuvermietung, Mieterhöhung importieren, neue Wohneinheit anlegen. Testobjekt 2026-1211. | ≈ 12 |
| 3 | **07 Miete auf M1 nachziehen**, Kapitel „zulässig und Maximum“ | ≈ 6 |
| 4 | **Neues Video Haus-Check** (Landing, Karte, Bericht) | ≈ 8 |
| 5 | **Neues Video KfW**: erst nach Marcels Entscheidung zu Frage 1, dann mit Darlehen II und Zusage einlesen | ≈ 8 |
| 6 | **Neues Video Marktbericht**, Bericht und PDF als Ganzes | ≈ 8 |
| 7 | **Neues Video Eigennutzer-Modus**: erst nach Prod-Rollout E2/F1 | ≈ 8 |
| 8 | **15 Steuer im Bestand** ausführlich neu, falls die Altfassung optisch veraltet ist | ≈ 10 |
| 9 | Klein: K1 Karten-Löschen als Kapitel in 31 oder 14 | ≈ 2 |

Zusammen sind das für 2 bis 8 rund 60 Credits.

### Vorgemerkt

- Der Platzhalter **„[Name] & Hof GmbH“ (Mustergasse 3)** ist in Videos zu sehen. Vor der nächsten Aufnahme mit diesem Objekt einen erfundenen Firmennamen eintragen und die betroffenen Szenen neu aufnehmen.
- **Gedankenstriche „—“ in 19 Unterzeilen** von `videos.json`, zum Beispiel Ü1, Ü2, 02, 03, 06, 08. Das ist Kundentext auf der Landing und verstößt gegen die Regel. Nicht geändert, eigener kleiner Schritt.
- **Messe-Rundgang** (`frontend/messe-schleife/rundgang.js`, `videothek-liste.js`) zeigt noch auf alte Dateinamen ohne Version, auch Modul 18. `dealpilot-modul-30-marktbewertung-im-reiter-objekt.mp4` gibt es auf keinem Server (404), auch vorher nicht. Alle vom Rundgang genannten Dateien blieben deshalb liegen.

## C · Alte Dateien verschoben, nicht gelöscht

Gezählt als alt wurde jede Datei in `/opt/dealpilot/frontend/landing/medien/videothek/`, deren Name in keinem Frontend- oder Backend-Code von `origin/main` und `origin/staging` vorkommt. Dazu gehören `videos.json`, der Messe-Rundgang und `videothek-liste.js`. Die Dateien liegen jetzt in **`/root/backups/videos-alt-20261130/`**, mit der Liste `LISTE.txt`.

| Server | verschoben | Ordner vorher | Ordner nachher | Ablage |
|---|---:|---:|---:|---:|
| Prod 157.90.117.167 | 82 (davon 5 Ordner `alt-*`) | 4.140 MB | 1.636 MB | 2,5 GB |
| Staging 116.203.214.11 | 105 (davon 5 Ordner `alt-*`) | 4.530 MB | 1.636 MB | 2,9 GB |

Bei der Gegenprobe liefen alle 89 MP4-Dateien aus `videos.json` auf beiden Servern mit 206. Zurückholen geht so: `mv /root/backups/videos-alt-20261130/<datei> /opt/dealpilot/frontend/landing/medien/videothek/`. Endgültig löschen nur nach Marcels OK.
