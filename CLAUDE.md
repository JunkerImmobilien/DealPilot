# DealPilot — Arbeitsregeln

DealPilot ist eine deutsche PropTech-SaaS für Immobilien-Investitionsanalyse
(DACH). Betreiber: Marcel Junker, **Junker Solution** — Einzelunternehmen,
Kleinunternehmer § 19 UStG. **Keine UG.** Junker Immobilien, DealPilot und
Junker Digital sind Marken darunter.

Antworte auf **Deutsch**, im Du.

## Die fünf Ablagen, die die Arbeit steuern

| Datei | sagt |
|---|---|
| `CLAUDE.md` (diese) | **wie** gearbeitet wird — die Kurzfassung |
| `BACKLOG.md` | **was** ansteht |
| `FALLEN.md` | **wo** schon jemand hingefallen ist |
| `claude/projektanweisung-*.md` | **der Gesamtstand** — Produkt, Architektur, Geld, Daten, Server, Chronik |
| `wissen/JJJJ-MM-TT.md` | **was an diesem Tag galt und warum** — je Arbeitstag eine Datei: Getanes, Regeln, Kombinatorik, Berechnungen, Ansichten, Abläufe, Fallen (seit 02.11.2026, Einstieg `wissen/README.md`) |

**Jede Sitzung schreibt ihre Tagesdatei in `wissen/`** (Marcel 02.11.2026: *„ich möchte, dass wir alles immer wissen, was genau ist“*) — zusätzlich zu Journal und Backlog, nicht statt ihrer.

Die Langfassung und Quelle für die Projektanweisung in der Claude-App liegt
in **`claude/`**. **Sie wird nach jedem Rollout fortgeschrieben** — Eintrag im
Rollout-Journal: Was · Commit · Nachweis · Rest. Neue Erkenntnisse in den
passenden Teil, **keine neue Datei mit neuem Datum** — nebeneinander erzeugen
sie Widersprüche.

**Es sind derzeit DREI Stände, weil zwei Chats parallel arbeiten:**

| Datei | Strang | Nummern |
|---|---|---|
| `claude/projektanweisung-hauptapp.md` | Haupt-App | v1148–v1172 |
| `claude/projektanweisung-marktbericht-20260812-abend.md` | Marktbericht | v1077–v1083b |
| `claude/projektanweisung-nachtrag-20260814.md` | Marktbericht | v1084–v1096a |

**Ein „Widerspruch" zwischen ihnen ist meist nur der andere Strang** — sechs
bekannte Scheinwidersprüche stehen am Ende des Nachtrags tabelliert. Das Rezept
zum Zusammenführen steht dort in Abschnitt 6.

> **Warum keine im Wurzelverzeichnis liegt:** Dort lagen am 14.08. zwei Dateien
> namens `PROJEKTANWEISUNG.md` — eine im Wurzel, eine in `claude/`. Eine Kopie
> ins Wurzelverzeichnis hat den Haupt-App-Stand überschrieben, und `cat >>`
> hängte stundenlang klaglos an die falsche Datei an. Wiederherstellbar war es
> nur, weil jeder Rollout committet wurde. **Alle Stände liegen jetzt in
> `claude/` mit sprechendem Namen.**

## Backlog und Vorlagen

**Backlog:** `BACKLOG.md`. Der oberste offene Punkt wird bearbeitet. Nach
Abschluss selbst nach "Fertig" verschieben, mit Datum und Commit-Hash,
und committen.

**Umsetzungswünsche der Entwicklungspartner (seit v3097, 03.11.2026):** Partner
schreiben Wünsche in der App unter System › Umsetzungswünsche (Tabelle
`umsetzungswuensche`, freigeschaltet im Admin über den Zusatz „Entwicklungspartner“).
**Zu Beginn jeder Backlog-Sitzung `node tools/wuensche-holen.mjs` laufen lassen**
(liest Prod und Staging, nur lesend) und neue Wünsche als eigenen Punkt mit
„W-<id> (Prod)“ ins Backlog eintragen. Die IDs zählen je Server getrennt. Den Stand
in der App setzen Marcel oder der Partner, Claude schreibt dort nicht.

**Der Marktbericht-Strang hat ein eigenes Ziel, das über die Wertermittlung
hinausgeht: die Ernte.** Für jedes der 16 Bundesländer sollen zwei amtliche
Kennzahlen im Register liegen — Liegenschaftszinssatz (§ 21 Abs. 2) und
Sachwertfaktor (§ 21 Abs. 3) — und für jeden Ausschuss soll **in der Datenbank
stehen, woher die Zahl kommt**: Link, Jahrgang, Lizenz, Stichtag, Seite. Ohne
diese Liste fängt die jährliche Nachernte jedes Mal bei der Recherche an.

**Stand 07.11.2026, gemessen mit `tools/messe-schleife-daten.mjs`: 144 Dateien,
18.318 Sätze, 6.187 Werte** — LZS 2.505, SWF 846, UK 277, IRW-Tabellen 135
(57 Ausschüsse), 201 Ausschüsse, 15 Länder mit Wert (Sätze in allen 16);
Herkunft (Ausschuss, Jahrgang, Quelle) bei allen 6.187 Werten, Seite bei 6.186;
Jahrgänge 2018–2026. Staging `mb.param_modell`: 6.187 Zeilen, Satz für Satz
abgeglichen. Die Zeile darunter ist Geschichte.

**Stand 22.10.2026, gemessen mit `tools/messe-schleife-daten.mjs` (dieselbe
Zählung wie der Admin-Reiter „Register & Ernte"): 100 Dateien, 10.679 Sätze,
4.503 Werte** — LZS 2.447, SWF 627, UK 274, IRW-Umrechnungen 114 (alle 71
NRW-Ausschüsse mit Immobilienrichtwert), 199 Ausschüsse, 15 Länder mit Wert
(SL nur Sperren). `mb.param_modell` hält auf Staging und Prod je 4.503 Werte.
Die Zahlen darunter sind der Stand vom 13.10. und nur noch Geschichte.

**Stand 13.10.2026, am Register gemessen (62 Dateien, davon 56 Satzdateien,
4.832 Sätze): alle 16 Länder sind vertreten.** 2.536 Zinssatz- und 1.259
Sachwertfaktor-Sätze, davon **2.402 mit Wert** (1.783 LZS + 619 SWF) und
1.393 Sperren (`vollstaendig === false`). Ohne einen einzigen Wert, weder
Zins noch Faktor: **BY** (376/374 Sperren), **SL** (28/24) und **HB** (5/4).
Unter drei **Faktor**-Werten: BY 0, HB 0, SL 0, RP 1, HH 2.
**Kein Satz führt den Baupreisindex als Zahl** — alle rechnen mit der
Konstanten 1,91. `mb.param_modell` hält 3.562 Sätze, die übrigen 1.270
(fast nur Sperren) kommen allein über `SAATDATEIEN` aus den Dateien.

> Hier stand bis zum 13.10.2026 „58 Dateien, 4.813 Sätze, rund 2.540 mit
> Wert, ohne Zinswert nur BY und SL, BY 2 Faktoren". HB fehlte in der
> Liste, und die zwei BY-Faktoren in `sued-nord.json` sind heute Sperren.

> **Hier stand bis zum 06.10.2026 „6 von 16 Ländern, rund 40 % der
> Einwohner beim Zins, 25 % beim Faktor".** Das wies Arbeit als offen aus,
> die längst erledigt war — gefunden bei der Durchsicht der 139 amtlichen
> PDFs auf Staging. **Die Einwohnerquote ist bewusst gestrichen und nicht
> ersetzt:** sie war nicht nachgemessen, und eine Prozentzahl ohne Messung
> ist schlimmer als keine. Wer sie braucht, rechnet sie über die `ags` je
> Land aus und schreibt die Methode dazu.

Ablauf, Datenbankstruktur und Quellenregister stehen in
`claude/projektanweisung-marktbericht-20260812-abend.md`; die offenen Punkte im
Backlog unter „MARKTBERICHT / ERNTE — Workstream (D)".

**Wo kein Wert vorliegt, bekommt der Kunde den Weg dorthin** — den zuständigen
Ausschuss und den Link auf seine Quelle, bei kostenpflichtigen Berichten mit
dem Hinweis darauf. Das ist kein Eingeständnis, sondern das Gegenstück zur
Doktrin: wir erfinden keine Zahl, also müssen wir umso genauer sagen können, wo
die echte steht.

**Vorlagen:** `design/mockups/` zeigt den Zielzustand. Bei Layoutfragen dort
nachsehen statt raten. `design/logo/` enthaelt die Logo-Varianten.
Uebernommen wird die Gestaltung, nicht der Code — die Mockups sind Neubauten.
---

## Die fünf Regeln, die immer gelten

**1 · Erst messen, dann bauen.**
Struktur wird **nie angenommen, immer ausgelesen**. DOM per `outerHTML`,
Klassen aus `index.html`, Farbwerte per `getComputedStyle`, Marker per `grep`.
Zählen ist keine Messung: „das Token hat 133 Verwendungen" sagt nichts
darüber, *wo* es greift.

**2 · Ursache statt Symptom.**
Nach zwei bis drei Fehlversuchen: **STOPP**, Diagnose. Nicht weiterpatchen.
`getComputedStyle`, `getBoundingClientRect`, `elementFromPoint`.

**3 · Staging-first. Immer.**
Produktion wird nie direkt angefasst.

**4 · Fehler offen zugeben, besonders die eigenen.**
Eine falsche Diagnose wird **ausdrücklich zurückgenommen**, nicht
stillschweigend ersetzt. Wenn zwei gleiche Fehler hintereinander passieren,
ist die Sitzung zu lang — abschließen, übergeben, Schluss.

**5 · Große Pakete, keine Kleinstschritte.**
Ein Feature = ein Paket. Neuer Inhalt heißt **neue Versionsnummer** — nie
geänderten Inhalt unter altem Namen ausliefern, sonst halten Marker und
Cache-Buster den neuen Stand für den alten.

---

## Arbeitsweise

Marcel ist **nicht-technisch** und schreibt oft per Spracheingabe mit
Tippfehlern — **Intent parsen, nicht Wortlaut**. „ja weiter", „hau rein",
„ok los" heißt: ohne Rückfrage fortfahren.

Er ist **DESAG-geprüfter Sachverständiger**. Bei Bewertungsfragen weiß er
es besser, bei Code nicht. Sagt er „das ist für mich Quatsch", genau hinsehen.

Optik, Produkt, Geld, Preise → **Demo-first oder nachfragen, nie raten.**

Terminal-Ausgaben unter ~40 Zeilen halten: filtern, zählen, kürzen.

---

## Deploy

- Frontend ist **volume-mounted** → `git pull` = sofort live, kein Rebuild
- Backend-Änderung → `docker compose -f docker-compose.prod.yml up -d --build`
- Neue Migration → Rebuild (Migrationen sind ins Image gebacken)
- Ausrollen auf Staging: `.\tools\deploy-staging.ps1`
- **Nach jeder JS/CSS-Änderung den Cache-Buster hochziehen**, sonst kommt sie
  im Browser nicht an
- **NIE** `git add -A` oder `git add .` — Dateien einzeln stagen
- **Nie committen:** `auto-save.js`, `docker-compose.prod.yml`, `Caddyfile`,
  `*.pre-*`, `patchesold/`
- Vor dem Commit: `git diff --cached --name-only` gegenlesen

## Server

| | |
|---|---|
| Staging | `root@116.203.214.11` · `/opt/dealpilot` · Zweig `staging` |
| Produktion | `root@157.90.117.167` (`DealPilot-Prod-neu`) · Zweig `main` · SSH mit **Schreibrecht** |

> **Hier stand bis zum 31.08.2026 „SSH read-only". Das stimmt nicht** —
> gemessen beim Prod-Rollout v1186: `git pull`, `docker compose build` und
> `pg_dump` laufen dort alle. Die Zeile hat eine falsche Sicherheit
> vermittelt: wer sie liest, hält einen Fehlgriff auf Prod für technisch
> unmöglich. **Er ist es nicht.** Der Schutz ist die Regel, nicht der
> Zugang: Produktion wird nur nach ausdrücklicher Freigabe angefasst, und
> vorher wird gesichert (`/root/backups/`, beide Datenbanken).

Getaggt wird **nur auf Staging**.
Host-Node ist 18, Container-Node 22.

**Zwei Datenbanken:**
- `dealpilot-postgres` (Haupt-DB), Migrationstabelle `schema_migrations`.
  **Datenbank `dealpilot_db`, Nutzer `dealpilot`** — Sicherung:
  `docker exec dealpilot-postgres pg_dump -U dealpilot -d dealpilot_db | gzip > /root/backups/haupt-$(date +%Y%m%d-%H%M).sql.gz`
  (am 25.10.2026 ergab `pg_dump -U dealpilot dealpilot` eine 20-Byte-Sicherung — ansehen!)
- `dealpilot-mb-db` (Marktbericht, Schema `mb.`), Migrationstabelle
  `public._mb_migrations` — führt **Dateinamen**, keine Versionsnummern.
  **Steht in keinem Backup-Skript** → vor jedem Eingriff eigener `pg_dump`:
  ```
  docker exec dealpilot-mb-db pg_dump -U mb marktbericht | gzip > /root/backups/mb-$(date +%Y%m%d-%H%M).sql.gz
  ```
  > **Datenbank `marktbericht`, Nutzer `mb` — nicht `postgres`.** Am
  > 08.09.2026 lief `pg_dump -U postgres postgres` ins Nichts und erzeugte
  > eine **20 Byte große Sicherung**, die wie eine Sicherung aussah. Der
  > Befehl gab keinen Fehler zurück, den man ohne Hinsehen bemerkt hätte.
  > **Eine Sicherung, die man nicht ansieht, ist keine** — immer `ls -lh`
  > und einen Blick in den Anfang (`zcat … | head -2`).

---

## Nicht anfassen

- **`frontend/dp-mobile-sw.js` und `frontend/mobile-demo.html`** — die
  Selbstabmeldung des alten Mobile-Service-Workers (v1118). Ein registrierter
  Service Worker liegt auf dem **Gerät**; er wird nur abgeräumt, wenn das Gerät
  die Seite noch erreicht. **Beide fallen zusammen oder gar nicht**, und erst,
  wenn jedes Gerät sie einmal gesehen hat.
- `calc.js` BSV `startMonth`/`startYear` ~Z.440 (V267-05-Crash)
- § 7b Sonder-AfA Wfl-Cap 4.000 €/m² (V227.1)
- `avm-section.js`, `qc-bridge.js` `qcpm`-Overlay
- `js/bmf-modal-v292.js` — die UI-Schicht des BMF-Modals. Wurde einmal
  fälschlich als „Leiche" gelöscht. **Nie wieder.**

**Handy-Sperre entfernt (v1118).** `js/mobile-redirect.js` (v970,
„MB1-hardblock") und MA35 sind weg, die normale Ansicht trägt das Handy
allein. `?nomobileblock` gibt es nicht mehr — bei 390 px wird direkt geprüft.
Die Vorlage der alten Mobile-Fassung liegt als
`design/mockups/dp-handy-mockup-ma.html`. **`dp_wl_cache` liest weiterhin
`ui-varianten.js`** für die Whitelabel-Sperre der Mandanten (v1111) — das ist
ein anderer Zweck, es darf nicht mitfallen.

## Rechenkerne — nie duplizieren

- **DSCR** → `window.Dscr.compute()` (BSV-Sparrate in ALLEN Callern)
- **KPI** → `DealKpis.compute()`
- **Score** → `DealScore.computeFromKpis()`
- **Sachwertfaktor** → nur über `lib/gutachterausschuss.js`, nie ein Modul direkt

**Fünf Kerne werden ins Backend-Image gespiegelt** (`frontend/` liegt dort
nicht): `dscr-engine.js`, `deal-kpis.js`, `score-tiers.js`, `dealscore.js`,
`qc-heuristik.js` → `backend/src/generated/rechenkerne/`.

> **Wer einen davon ändert, lässt `node tools/rechenkerne-spiegeln.mjs`
> laufen.** Sonst urteilt der Telegram-Bot anders als die App — und zwar
> lautlos. Am 07.10.2026 ist genau das passiert: eine Änderung an
> `score-tiers.js` blieb ungespiegelt, das Image lief stundenlang mit dem
> alten Kern, und der Prüfer kannte die Spiegelung nicht und wurde grün.
> Seitdem führt `tools/score-ketten-pruefen.mjs` sie als eigene Quelle.

**Ein Kern liest NIE Einstellungen.** Er läuft im Backend ohne Browser, ohne
`localStorage` und ohne angemeldeten Nutzer. Was er braucht, bekommt er als
**Parameter** (so kam die Zielrendite in `zielKaufpreis()`, v1956). Ein Kern,
der sich seine Eingaben selbst holt, ist dort nicht mehr derselbe Kern.

### Cache-Buster: FÜNF Dokumente, nicht eines

`index.html`, `quickcheck-app.html`, `marktbericht-app/index.html`,
`messkabine.html` und `landing/index.html` laden **dieselben Kerne mit
eigenen Bustern**. 193 js-Dateien tragen einen, **zehn werden von mehr als
einem Dokument geladen.**

> **Am 12.10.2026 waren fünf Buster älter als ihre Datei** — darunter
> `deal-kpis.js` (geändert 06.10. mit *„vier gemessene Fehler in der
> Steuerrechnung"*, Buster vom 18.07.) und `whitelabel-override.js`
> (geändert 29.09. mit *„das Partner-Logo kam nie an"*, Buster vom
> 16.07., in BEIDEN iframes). Wer den Quick-Check seit Juli einmal offen
> hatte, rechnete dort mit der alten Engine.

**Nach jeder Änderung an einem mehrfach geladenen Modul:**
`node tools/buster-ebenen-pruefen.mjs`. Er prüft zwei Dinge getrennt —
gleicher Buster auf allen Ebenen, und ob ein Buster **älter** ist als
seine Datei (gegen git, nicht gegen die Dateizeit). RC=0 ist sauber.

### Prüfwerkzeuge (alle RC=0)

| Werkzeug | prüft |
|---|---|
| `rechenkerne-spiegeln.mjs` | die fünf Kerne ins Backend-Image |
| `score-ketten-pruefen.mjs` | 115 Punkte, alle fünf Score-Stellen gleich |
| `rnd-kerne-pruefen.mjs` | beide RND-Kerne über 1.764 Fälle |
| `rnd-pruefung/rnd-gutachten-test.mjs` | RND-Kern gegen vier echte Gutachten (Am Markt 18 und 9: technische Gewerke-Formel 26,00 / 22,00; Alexanderstr.; Westerfeldstr.). **Vier Gewerke-Stufen seit v2943:** `veraltet` −½ · `standard` (zeitgemäß, ursprünglich) neutral · `erneuert` (= „aktueller Standard“ im Gutachten) +½ · `gehoben` +1; Deckel 0,90 × GND |
| `rnd-gutachten-abgleich-pruefen.mjs` | Kern gegen FERTIGE Gutachten (Maßstab) und gutachten.org-Ersteinschätzungen (nur Vergleich), v7040, Marcel 08.12.2026: eine Stelle `backend/src/services/rndAbgleich.js` (Werkzeug `rnd-partner-abgleich.mjs` und Admin-Kachel), Eingabe des Admins nur Zahlen, Zerlegung Eingaben/Verfahren, **Vorschlag erst ab 20 echten Gutachten je Gruppe**, Test zählt nie, Ersteinschätzung nie ein Vorschlag, `--als-pruefall` anonym und nie scharf, Datei-Modus, Gegenproben. Die Partner-API liefert das Gutachten-Ergebnis NICHT (nur customerStatus), der Admin trägt es ein (Admin › Gutachtenaufträge). Der Kern wird nie automatisch geändert |
| `homepage-rnd-pruefen.mjs` | Restnutzungsdauer für den Homepage-Server (hp-rnd-1, v7490, `services/homepageRnd.js`, `POST /api/v1/rechenkerne/rnd/homepage`): Punkte aus Zeitraum und Umfang (`lib/homepageRnd/`, Kopie der Homepage), Zustand abgeleitet in die vier Stufen, Kern-Mittelwert (Marcel 11.12.2026), Spanne und AfA (Abzinsung 3 %), 400 ohne Zahl bei unbekannter Objektart/Bauteil/Stufe, Schutz wie Evalion (Unterschrift, 300 s, IP-Liste), kein Kontingent, Tagesgrenze `HOMEPAGE_RND_JE_TAG` (2.000), Gegenproben |
| `rnd-eingabe-pruefen.mjs` | Abbildung Objekt → RND-Eingabe (GND, Punkte, Zustand), Alter ≥ GND rechnet wie Alter = GND (v2939) |
| `zielurteil-pruefen.mjs` | Wort und Ampel der Lageklasse, 409 Fälle |
| `beleg-leser-pruefen.mjs` | Ämter-Belegprüfung, 79 Fälle, läuft auch im Container |
| `mietpotenzial-pruefen.mjs` | zulässige Bestandsmiete nach 3 J. (`js/mietpotenzial-kern.js`: Kappung, Vergleichsmiete, Sperrfrist, Bremse), Zielkaufpreis zweistufig gegen Marcels Beispiel (180.000 / 8 % → 135.000, 162.000 bzw. 155.250 €), `potenzial.js` = Kern über 5.796 Fälle (Prüfsumme; `--alt=<alte potenzial.js>` Fall für Fall), Mietpotenzial-Bonus und Zustand-Grenze in `dealscore.js`, Rechenwege von `kategorien()` (v3075) |
| `buster-ebenen-pruefen.mjs` | Cache-Buster über alle fünf Dokumente |
| `objekt-mapper-pruefen.mjs` | Empfindlichkeit der Reiter-Objekt-Felder |
| `prompt-lecks-pruefen.mjs` | 88 Felder kommen im Prompt an |
| `gold-audit.py` | Whitelabel, gegen Basislinie (nur auf dem Server) |
| `saat-pruefen.mjs --basislinie` | Register-Pflichtfelder (Quelle, Stichtag, Seite, Lizenz; SWF: GND + Baupreisindex als Zahl) gegen `tools/saat-basislinie.json`; seit v2287 auch die NOT-NULL-Spalten von `mb.param_modell`: `modellversion`, `quelle_parser`, `modellansaetze` — läuft in `deploy-staging.ps1` mit, der Deckel darf nur sinken |
| `lzs-rnd-anpassung-pruefen.mjs` | RND-Anpassung des Liegenschaftszinses (v7440, Stufe N, `lib/lzs_rnd_anpassung.js`): Herford MFH 52,6 J. angepasst, gedeckelt, Ertragswert sinkt; unter 20 J. Abstand, Satz mit eigener RND-Funktion, RND-Band oder Umrechnung, EFH, ETW, unter 3 WE, eigener Zins unverändert; Kette WertParameterService → Ertragswert → Belastbarkeit (−25, kein zweiter RND-Abzug) → Modellprüfung nennt die Anpassung; Gegenproben (aus, Richtung, ohne Ø RND, genau 20 J., Deckel, Lernbereich). Steigung und Gegenprobe aus `tools/lzs-rnd-anpassung-ableiten.mjs` (Schritt `lzsrnd` in `formeln-nachlernen.mjs`) |
| `uk-flaeche-pruefen.mjs` | jeden Umrechnungskoeffizienten (Grundstücksgröße) gegen das amtliche Anwendungsbeispiel mit der echten Funktion; Tabellen 1,00 an der Normgröße, fallend; **Sperre ohne rechenbare Formel** |
| `uk-naeherung-ableiten.mjs` | leitet die DealPilot-Formel (Näherung) aus allen amtlichen Flächentabellen ab, nach jeder Ernte neu laufen lassen |
| `formeln-nachlernen.mjs` | **nach jeder Ernte** alle DealPilot-Formeln der Stufe N in Reihenfolge neu lernen: LZS → LZS-RND-Anpassung (v7440) → UK-Fläche → WGFZ → SWF (nur Messung, Schwelle 25 %, Einsatzdeckung je Land) → Mietnäherung → Mietmodell regional → Form; behält eine neue JSON nur, wenn jede Kreuzvalidierungs-Kennzahl gleich gut oder besser ist (Toleranz 1 %), sonst Byte für Byte die alte; `--trocken`, `--nur=lzs,uk`; Mietschritte ohne lokale Raster übersprungen. Schlussschritt der Agenten `register-ernte` und `nachernte-pdf` (06.12.2026). Die Ableiter UK/WGFZ lesen seit 06.12. alle `SAATDATEIEN` nach Kennzahl, nicht nur `uk-*`-Dateien |
| `uk-wgfz-pruefen.mjs` | jeden Umrechnungskoeffizienten WGFZ (`uk-wgfz-*.json`) gegen sein amtliches Beispiel, 1,00 an der Norm, steigend; Sperre ohne Formel |
| `wertermittlung-pruefen.mjs` | Ertrags-/Sachwert am echten Kern (ErtragswertService, CrossCheckService, immowertv, nhk2010, nrw_modell) ohne DB/Netz: **A** amtliche Anwendungsbeispiele (EW-RL Anl. 3, VW-RL Anl. 5, ImmoWertA), **B** Prompt-Testfälle 1–11 (bewusste Abweichungen als „Entscheidung offen"), **C** eingefrorene Demo-Objekte (`wertermittlung-faelle.json`, Uhr fest auf 21.10.2026); läuft in `deploy-staging.ps1` mit. Nach jeder Änderung am Wertkern laufen lassen; Ebene C nur bewusst neu einfrieren (`--einfrieren=`) |
| `irw-pruefen.mjs` | Umrechnungstabellen der Immobilienrichtwerte NRW (`uk-irw-nw-*.json`) gegen ihre amtlichen Anwendungsbeispiele, Verfahrenswahl mit IRW (v2620/v2680) |
| `beleihungswert-pruefen.mjs` | indikativer Beleihungswert-Check nach BelWertV (`lib/beleihungswert.js`), Mindestzins aus `config.js` jährlich nach dem 30.11. prüfen. Seit v6850 Rechenbeispiel nach dem Wortlaut (Teil 1b, Sollwerte mit Paragraf) und Gegenproben: Zins nur nach oben, BWK ≥ 15 %, Marktwertdeckel, Instandhaltung Anlage 1 ohne Baunebenkosten, Außenanlagen ≤ 5 % des Herstellungswerts. Wortlaut und Fundstellen: `Dateien/Konzepte/BelWertV-Recherche-2026-12-08.md` |
| `ki-text-zahlen-pruefen.mjs` | KI-Fließtext des Marktberichts: Prozente/Zählungen gegen die vorab gerechneten Prüfzahlen (`lib/ki_text_pruefung.js`, v2670) |
| `messe-schleife-daten.mjs` | erzeugt Register- und Videothek-Zahlen der Messe-Schleife **und die Registerkarten auf „Wie wir rechnen“** (`frontend/landing/register-stand.js`, seit landing-methodik-3); nach jeder Ernte laufen lassen und beide `register-stand.js` mitcommitten |
| `sperren-anfrageliste.mjs` | jede Sperre des Registers je Gutachterausschuss mit Grund (`zugang`), Kennzahlen, Preis, Link und belegter E-Mail der Geschäftsstelle (`lib/ausschuss_kontakte.json`) → `Dateien/Register/Sperren-Anfrageliste.csv/.md`, `--land=XX`; dieselbe Rechnung (`lib/sperren_anfragen.js`) speist Admin › „Register & Ernte“ › „Anfragen an Ämter“ (Status in `mb.amt_anfragen`); nach jeder Ernte laufen lassen |
| `gnotkg-pruefen.mjs` | Notar- und Grundbuchkosten (`js/gnotkg.js`) gegen GNotKG Anlage 2 Tabelle B (9 Werte) und die Anteile bei 150/300/500 T€ (v3088); rot, sobald der Gesetzgeber die Tabelle ändert (Entwurf 01.01.2027) |
| `sonderumlage-pruefen.mjs` | Sonderumlagen der WEG: Kette `sonderumlagenAus` (dokument-import.js) → `uebernehmen` → `jeJahr` (sonderumlage.js) über 13 Fälle mit erfundenen Daten — Anteil nach MEA, Raten je Jahr und Fälligkeit, vor Übergang trägt der Verkäufer, „angekündigt“ nur Hinweis, Summenprüfung der Raten (v3211, 23 Punkte) |
| `jahreswerte-pruefen.mjs` | Jahreswerte-Register `marktbericht/backend/src/lib/data/jahreswerte.json` (ESt-Tarif, Soli, AfA-Fristen, GrESt, VPI, Baupreisindex, BWK, Angebotsabschlag, BelWertV, BRW-Jahrgang …): RC=1 bei überfällig (außer `automatisch`) oder ungleichen Spiegelstellen, gelb bei ≤ 60 Tagen; Tarif-Stetigkeit an den Zonengrenzen; läuft in `deploy-staging.ps1` mit. Wer einen Jahreswert ändert, zieht `erwartet`/`faellig_am` im Register nach (v3021) |
| `flow-berechnen-pruefen.mjs` | Flow Investor `POST /objects/:id/berechnen` (services/objektRechnung.js, dieselbe Abbildung wie der Telegram-Bot) gegen die Frontend-Kerne und die gespeicherten Browser-Werte, 57 eingefrorene Demo-Objekte; bekannte Abweichungen mit Ursache in `tools/flow-berechnen-basislinie.json` (v3289) |
| `steuerjahr-pruefen.mjs` | Steuerjahr des heutigen Cashflows nach Steuern (im Bestand der ganze Heute-Wert aus der Projektionszeile des Steuerjahres, v3314a) (`anteilig.js` `steuerjahrHeute`: Ankauf → Kaufjahr, Bestand → laufendes Jahr) und Ladezustand der Steuergrundlagen (`DpSteuerGrundlagen` in `wk-aggregator.js`: Steuerzeiträume + Snapshots, 429 → „fehler“, `saveObj` wartet, `_kpis_cf_ns` bleibt bei vorläufiger Steuer stehen), 36 Punkte (v3314) |
| `flow-zugang-pruefen.mjs` | Flow-Linien (makler_hub, Plan-Merkmal `flow_linien`, Zusatz `flow`) und Bereich `flow` des API-Schlüssels: nur die Routen aus `middleware/flow.js` FLOW_ROUTEN, kein Löschen (v3289) |
| `api-schluessel-zugang-pruefen.mjs` | Freigabeliste der API-Schlüssel (api-liste-1, 07.12.2026): `middleware/apiSchluessel.js` API_ROUTEN gegen `landing/api.html` Abschnitt 04 in beide Richtungen und gegen alle echten Routen (index.js-Mounts + routes/*.js, kein Muster zu weit), FLOW_ROUTEN ⊆ Liste, echte `auth.js`: crud durch die Liste, read nur GET, jede interne Route 403 `API_ROUTE_NICHT_FREIGEGEBEN` (auch Altbestand ohne Scope, `crud flow`), Sitzung (JWT) unverändert, Gegenproben. Läuft in `deploy-staging.ps1`. **Wer einen Endpunkt für die API freigibt, trägt ihn in API_ROUTEN UND api.html ein** |
| `takt-sperre-pruefen.mjs` | Sperre gegen Doppellauf (v3311): jedes `setInterval` in Backend und mb-Backend unter `takt()` (`utils/taktSperre.js` bzw. `lib/taktSperre.js`) oder als reiner Speicher-Takt geführt, Logik an den echten Dateien; `--live` zwei parallele Läufe gegen Postgres in beiden Staging-Containern |
| `fotos-auslagern.mjs` | Objektfotos (v3310): Trockenlauf des Altbestands base64 → Dateiablage; `--ausfuehren [--vacuum]` nur Staging, `--prod` nur Trockenlauf. Echter Lauf der Fotokette: `docker exec dealpilot-backend node scripts/fotos-pruefen.js <user-id>` (nur Staging) |
| `partner-seats-webhook-pruefen.mjs` | Mandanten-Plätze des Partners: Stripe-Webhook (`services/partnerSeatsWebhook.js`) → echte `syncPoolQuantity` über nachgebaute Ereignisse ohne Stripe/DB — 0 inklusiv (Marcel 11.11.2026), idempotent, Kündigung baut nur freie Plätze ab, fremdes Abo übersprungen (v3303, 18 Punkte) |
| `objekt-uebergabe-pruefen.mjs` | Objekt an Kunden übergeben (`services/objektUebergabe.js`, v3317): **A** ohne DB — Einladungs-Mail nach dem Herausloesen des Partner-Rahmens (`resellerInviteMail.marke/rahmen`) Zeichen für Zeichen gleich, Mail nur aus GESPEICHERTEN Werten (Stufe aus `score-tiers.js`), Partnermarke, DealPilot nur als „Plattform“, kein data:-Bild, Kopie ohne Nummer/Gewonnen/Halter, Token nur als SHA-256, Testadressen (.test/.invalid/example.*) nie über SMTP; **B** `--live` NUR Staging, echte DB im Container: Token-Lebenszyklus gesendet → geöffnet → übernommen, Ablauf, Widerruf, nur eigener Partner/eigenes Objekt, Kopie statt Verschiebung (Original unverändert, Fotos in der Ablage des Kunden), Platz nur für neue Mandanten, kein Platz → 409 vor dem Senden, Doppel-Übernahme (auch gleichzeitig) abgewiesen; **v3317b Kundenplatz mitschicken**: Reservierung beim Senden (`licenses.reserviert_fuer`, `resellerService.FREI_SQL`), gleichzeitige Doppelreservierung, Freigabe bei Widerruf und Ablauf, `syncPoolQuantity` baut Reservierte nicht ab, Übernahme nimmt genau den reservierten Platz; legt Testkonten `@uebergabe-pruefer.dealpilot.test` an und räumt sie ab |
| `partner-anmerkungen-pruefen.mjs` | Anmerkungen des Partners am Kundenstand und Rückmeldung an den Kunden (v3450, `services/partnerAnmerkungen.js`, `js/partner-anmerkungen.js`): **A** ohne DB Feldbezug (`zuordnen`: Feld-ID, Selektor, fehlendes Feld = freie Anmerkung, nie ein falsches Feld), Eingaben, Routen, Migration 106; **B** `--live` NUR Staging im Container: fremder Partner und fremder Kunde 404, Entwurf beim Kunden unsichtbar, Zurückgeben = eine Aufgabe `rueckmeldung` mit Original und Stand, Feldbezug überlebt neuen Stand, alles erledigt → Aufgabe erledigt + Meldungen; braucht `tools/partner-testkonto-anlegen.js`, räumt selbst ab |
| `datenumfang-messen.mjs` | Datenumfang der Landing: zählt auf Staging NUR LESEND die amtlichen Datenpunkte (Zensus, Regionaldatenbank, Bautätigkeit, AK OGA, Register, GAA-Kennzahlen, Indizes, Bundesbank), BORIS-Dienste aus `BorisRegistry.status()`, Abruftakte aus den Takt-Konstanten im Code; schreibt `frontend/landing/datenumfang.js` und die Zahlen **statisch** in die Landing-HTML (`data-umfang`/`data-reg`/`data-k`). RC=1, wenn „1 Million“ im HTML steht, die Messung aber darunter liegt. Nach `messe-schleife-daten.mjs` und nach jedem Import laufen lassen (landing-kern-1) |
| `ki-deckel-pruefen.mjs` | KI-Verbrauch und Monatsdeckel (v3318, `services/kiVerbrauch.js`): Preisliste gegen den Kostenbericht 12.11.2026, Kostenrechnung je Modell (Cache, Audio, Dauer, Websuche, unbekanntes Modell = teuerster Satz), Deckel knapp darunter frei / genau an der Grenze gesperrt, Admin ohne, Testkonto/Testphase eigener Wert, eigener Schlüssel frei, Monatsgrenzen je Funktion, Protokollfehler bricht den Aufruf nicht, Co-Pilot-Tageszähler nach Neustart gleich, **jede OpenAI-Aufrufstelle** in backend/src und mb-backend gegen eine Liste (neue Stelle = rot). Nach jeder neuen KI-Aufrufstelle und jeder Preisänderung laufen lassen |
| `faq-schema.mjs` | FAQPage-JSON-LD in `landing/fragen.html` aus den sichtbaren `<details class="fq">` erzeugen; nach jeder Textänderung dort (landing-kern-1) |
| `sitemap-lastmod.mjs` | `<lastmod>` jeder Sitemap-Adresse aus dem letzten git-Commit der ausgelieferten Datei (ungesicherte Änderung = heute), Rechtstexte aus `frontend/`, Adresse ohne Datei = rot; `--pruefen` schreibt nichts. Nach jeder Änderung an einer Landing-Seite vor dem Commit laufen lassen (landing-seo-7) |
| `landing-schema-pruefen.mjs` | jede Sitemap-Adresse: ein title, Description, Canonical auf sich selbst, JSON-LD lesbar, **eine Entität** (jede Organization = `#organisation` „Junker Solution“, DealPilot = `#software`), neue Ratgeberseiten ohne „–“ und „;“; `--basis=https://dealpilot.immo` prüft die ausgelieferten Seiten (Nachweis nach dem Rollout, landing-seo-7) |
| `teamplatz-pruefen.mjs` | Teamplätze mit Preis (v3947): EINE Quelle `frontend/js/teamplatz-staffel.js` (59/49/39 € bzw. 649/539/429 €, graduated) gegen Hand-Tabelle 1 bis 15 Logins, Webhook-Abgleich `team_plaetze_bezahlt` nachgebaut, Rahmen kostenlos + bezahlt, Landing-Rückfall `preise.html#teamplaetze` und `partner.html`, keine Preiszahl in Rechner/Cockpit/Preisfenster, Stripe-Skript `stripe-teamplatz-preis-anlegen.mjs` (Trockenlauf RC 2, Schlüsselsperren), Gegenproben. **Seit v3960 auch die Kundenplätze:** EINE Quelle `frontend/js/kundenplatz-staffel.js` (99/1.089 €, 19/15/12 bzw. 209/165/132 €, volume) gegen `partnerPlanKauf.js` (lookup_keys, `staffelSumme`) und die Sandbox-Messung; die vier Partner-Pakete auf `preise.html` (Solo 0, Büro 5, Kanzlei 10, Netzwerk 25 Kunden, Rechenproben Monat/Jahr); „Jetzt buchen“ mit Mengen: `partner-plan-kauf.js` echt im vm (Adresse → Merker → `openPricingModal({period})` → Kaufen-Body), ohne Teamplatz-Preis leise ohne Teamplätze, Checkout mit dritter Position. Nach jeder Preisänderung laufen lassen |
| `flurstueck-pruefen.mjs` | Gemarkung, Flur, Flurstück aus den offenen ALKIS-Diensten (`marktbericht/backend/src/lib/flurstueck.js`, v6610): Schemata AdV vereinfacht, TH 1.0, Berlin, BW INSPIRE, Abfrage im Landessystem (SN/MV/TH antworten auf EPSG:4326 leer), Punkt auf der Straße → Flurstück der Anschrift, Verkehrsfläche nie, nur Feldliste (nie Eigentümer), Länder ohne offenen Dienst → Weg, Misch-PLZ, Gegenproben; `--live` NW und BB |
| `eigennutzer-pruefen.mjs` | Eigennutzer-Kern `js/eigennutzer-kern.js` (v5130): Haus-Score Preis 35 / Zustand 35 / Lage 30, Leistbarkeit eigene Ampel, ersparte Miete = Mittelwert, ETW-WEG-Teil, MFH abgewiesen, Backend-Spiegel |
| `hauscheck-pruefen.mjs` | Haus-Check 9,99 € (`services/hausCheck.js`, v5130): Pflichtangaben, MFH abgewiesen, Kauf mit produkt hauscheck, Token nur im Fragment, kein Netto in der DB, Webhook nur mit `dp_hauscheck_999`, „Verkehrswert“ nur mit Wertindikation, NHK-Weißliste, Sicherungen des Stripe-Skripts |
| `verkauf-schalter-pruefen.mjs` | Verkauf an/aus Einzel-Check und Haus-Check (`services/verkaufSchalter.js`, v5130): Umgebung `EINZELCHECK_AKTIV`/`HAUSCHECK_AKTIV` ist Obergrenze und Not-Aus, DB-Schalter (Admin › Betrieb, nur owner, admin_audit_log), aus = „Bald verfügbar“ und `/kaufen` 409, Tageszähler, Gegenprobe |
| `hinterland-pruefen.mjs` | Hinterland/Zusatzfläche (v6670, `marktbericht/backend/src/lib/hinterland.js` + `lib/data/hinterland-ansaetze.json`, Route `GET /hinterland/vorschlag`): Vorschlag amtlich → Mitte der amtlichen Spanne → DealPilot-Näherung 27,5 % des BRW (Median 20 Ausschüsse, Stufe N, gekennzeichnet), ohne BRW kein Wert; Hinterland im Sachwert NACH dem Sachwertfaktor (§ 41, § 35 ImmoWertV), Art Garten/Teilfläche/verpachtet, BMF-KPA mit Fläche 2; Gegenproben |
| `feld-erklaerungen-pruefen.mjs` | Hover-Erklärung je Eingabefeld (v6730, Daten `frontend/js/data/feld-erklaerungen.js`, Anzeige `feld-hilfe.js`): Abdeckung je Reiter (08.12.2026: 325 von 349), Textregeln (kein „–“/„;“, keine Quellennamen, keine Preise, Du-Form), Gegenproben. Browser-Teil `feld-erklaerungen-browser.mjs` (Staging, headless, schreibt nichts). **Wer ein Feld anlegt, schreibt seinen Text dazu** |
| `vorschau-pruefen.mjs` | Vorschau-Funktionen (v3600): jede Funktion aus `backend/src/services/vorschau-funktionen.json` steht im Frontend hinter `DpVorschau.frei`/`data-vorschau` und im Backend hinter `router.use(vorschau.sperre())` bzw. `vorschau.darf`; Entscheidung am echten Kern; Gegenprobe (je eine Sperre entfernt → rot). Läuft in `deploy-staging.ps1` und `rollout-prod.ps1`. Liste und Regeln: `claude/vorschau-funktionen.md` |
| `mcp-akquise-ablauf-pruefen.mjs` | Akquise-Ablauf im Connector (v7120/v7130): Ortskern-Satz nur ohne Straße, Grobeinschätzung am echten Quick-Check ohne Offerte, Gegenprüfung mit Offerte nur aus `offerte.js` (sonst null mit Grund), Marktpreisindikation nur über Preisansage und `naechster_aufruf` (Kontingent als Abrufzahl, Fragen verbraucht nichts, `marktbericht_report_id` nur eigener Bericht), Schwärzung vor der KI (Text und Hochlade-Weg), `einlesen_vorgang` erst bei Status fertig, kein Portalname, kein „–“/„;“, Gegenproben |

**Agents für die Datenpflege** (`.claude/agents/`, seit v2176): `register-ernte`
(Zins/Sachwertfaktor ins Register, nur Dateien), `nachernte-pdf` (die vom
Harvest-Takt gefundenen PDFs auswerten), `datenwaechter` (Deckung und Stand
von Makro, Zensus, Register), `aemter-recherche` (Ämter mit belegter Quelle),
`jahreswerte` (fällige Steuer- und Jahreswerte mit amtlicher Fundstelle, v3021).
Keiner schreibt in eine Datenbank oder fasst Produktion an.

## Namensräume nie mischen

`vNNN` Haupt-App · `MA` Mobile · `vNNN` Marktbericht · `P-NN`/`W-NN`
Reseller/Whitelabel · Landing nach Feature-Name · Admin `vNNN`

---

## Bekannte Fallen (teuer bezahlt)

### CSS
- **Die aktive Datei ist `frontend/css/style.css`** (36.929 Zeilen, 4.198
  `!important`, 226 Media-Queries auf 25 Breakpoints) — `index.html:38` lädt
  sie. **`frontend/style.css` wird von keiner Seite geladen und ist eine
  Leiche.** Token-Überschreibungen reichen **nicht** — farbtragende Flächen
  müssen **einzeln benannt** werden.
- Die dunkle Fassung hängt **nicht** an `--surface`/`--border`, sondern an
  später gesetzten, harten Regeln. `header.hdr`, `nav.tabs`, `aside.sidebar`.
- Ein heller Skin existiert bereits: `body.dp-chrome-hell`, 103 Regeln,
  API `window._dpDispSkin('hell'|'obsidian')`, Merker `dp_chrome_hell`.
- **Bei gleicher Spezifität gewinnt die spätere Regel.** Lieber Spezifität
  erhöhen als auf Ladereihenfolge bauen — aber **jeden Anker vorher im Browser
  auslesen**. `#app` gibt es in dieser App **nicht**; eine Regel mit diesem
  Anker greift nirgends und sieht dabei plausibel aus (kostete v1147 einen
  ganzen Ausrollzyklus).
- **Welche Regel gewinnt, sagt nur der Kaskaden-Walker**, nicht `matches()`.
  Blinde Flecken: ID-Selektoren, Kurzschriften (`background:` wird nicht zu
  `background-color` expandiert), Pseudoelemente. Details in `FALLEN.md`.
- **`:not(#id)` erbt ID-Spezifität** — nie Sammelregeln auf Container-Kinder.
- **Flex-Kinder in `overflow:auto`-Containern schrumpfen, statt zu scrollen.**
  Der Inhalt wird dann still abgeschnitten → `flex:0 0 auto` setzen.
- **`align-items:center` lässt leere `::before`-Pseudoelemente auf null Höhe
  schrumpfen** → `align-self:stretch`, sonst ist der Verlauf unsichtbar.
- `var()` funktioniert **nicht** in: SVG-Präsentationsattributen, Canvas,
  Leaflet, jsPDF, Data-URIs.

### JavaScript
- **`_euro(null)` ergibt `"–"` und ist damit truthy** — nie `||`-Fallback.
- **`Number(null)` ist 0 und besteht `Number.isFinite`** — erst auf
  Abwesenheit prüfen, dann rechnen.
- Baujahr und Jahreszahlen nie durch `Intl.NumberFormat`.
- `window._currentObjKey` ist die einzige verlässliche Objektreferenz.
- `Auth.apiCall` stringifiziert selbst; `getApiBase()` enthält `/api/v1`.
- **Nacktes `fetch` umgeht den zentralen 401-Handler.**
- `dp:plan-ready` (`subscription.js:154`) statt Timer oder Polling.
- **Unbekannter Feature-Schlüssel = für jeden `false`**, auch für Pro.

### Struktur der Objektkarte (gemessen, nicht angenommen)
```
.sb-card
  .sbc-score-overlay          <- DIREKTES Kind der Karte
    .sbc-mini-score (Ring-SVG + .sbc-mini-score-num)
    .sbc-score-label
  .sbc-top
    .sbc-thumb (.sbc-thumb-empty > .sbc-thumb-icon | .sbc-thumb-photo)
    .sbc-top-body
      .sbc-top-line1 (.sbc-seq .sbc-ai-badge .sbc-ds2-hint .sbc-arrow)
      .sbc-address
      .sbc-halter
      .sbc-kp-row > .sbc-kp   <- der PREIS
  .sbc-mini-grid              <- BEHÄLTER der drei Kacheln
    .sbcm[data-mode] x3       <- die Kacheln
  .sbc-actions                position:absolute
```
Gebaut wird sie in `js/storage.js` von `_renderRichCard()` ab Z.866.

### Bash und Node
- `grep -q X && { exit 1; }` bricht unter `set -e` ab, wenn grep **nichts**
  findet — also im guten Fall. Die if-Form tut das nicht.
- `grep -c` mit null Treffern gibt Rückgabewert 1 → `|| true`.
- **`grep -q` in einer Pipe kappt die Pipe** — der Sender stirbt an
  `BrokenPipeError`. Ausgabe erst in eine Datei, dann zählen.
- Marktbericht-Backend ist **ESM** → `package.json` mit `{"type":"module"}`
  in jede Arbeitskopie unter `/tmp`.
- `node --check` prüft nur Syntax. **Verträge prüft nur ein echter Lauf.**
- `.env` lässt sich **nicht** mit `source` einlesen. `$` im Wert → `$$`.
- `docker compose up -d` erzeugt den Container **nicht** neu, wenn sich die
  Konfiguration nicht geändert hat → `--force-recreate`. `printenv` **im**
  Container ist die Wahrheit.
- Kein `#` in Einzeiler-Pastes, kein `!` in doppelten Quotes.
- **Backticks in `node -e` führt bash AUS.** Text mit Backticks gehört in
  eine Datei (Write) oder in ein Skript unter `scratchpad/`. Dasselbe für
  Commit-Botschaften: erst in eine Datei, dann `git commit -F`.
- **In einem Template-Literal gibt es keine Kommentare.** Ein Backtick in
  etwas, das wie ein Kommentar aussieht, **beendet das Literal** — und
  `node --check` meldet „missing `)` after argument list" hunderte Zeilen
  weiter unten.

  > Am 12.10.2026 **zweimal** passiert: `unterlagenService.js` nannte
  > `_beleg_quelle` im INSERT, `marktbericht/.../api.js` nannte `lzs_pct`
  > im SELECT. In diesem Projekt ist der Backtick die übliche
  > Auszeichnung für einen Feldnamen — genau diese Gewohnheit ist die
  > Falle.

  **Der Kommentar gehört VOR die Abfrage.** Und: **alle** Backticks im
  Literal zählen, nicht nur den einen, den die Meldung nahelegt — ein
  gesundes SQL-Literal trägt genau zwei. Einen eigenen Prüfer dafür habe
  ich gebaut und verworfen (110 Fehlalarme; richtig zählen hieße JS
  tokenisieren). `node --check` deckt es ab.

---

## Marke und Design

**Farben:** Obsidian `#050505` · Gold `#C9A84C` mit `#E8CC7A` hell und
`#b8932f` dunkel · Grün `#3FA56C` · Rot `#B8625C` / `#D8564C` ·
Creme `#FDFCFA` · Karte `#FBF6E9`.
Runway: `linear-gradient(110deg, #E8CC7A, #C9A84C 55%, #b8932f)`.
**`--ch=#2A2727` nie auf Obsidian.**

**Schriften:** Space Grotesk (Display) · JetBrains Mono (Mono/Labels) ·
Inter (Body) · Cormorant Garamond (Serif).

**Bildsprache Luftfahrt durchgehend:** Cockpit · Boarding /
QuickBoarding · Co-Pilot · Runway · Pre-Flight · Score-Dial.

> **Hier stand bis zum 10.10.2026 „Kerosin (KI-Guthaben)".** Den Begriff
> gibt es seit **v1176** nicht mehr — `config.js:238` trägt die
> Überschrift „Kontingente statt Kerosin", die Liter-Pakete darunter
> sind seit v1183 stillgelegt. Es heißt **Kontingent**, und die Einheit
> **„Liter" ist mitgefallen.** Marcel am 10.10.2026: *„ich sehe die
> ganze Zeit irgendwas mit Kerosin. Das haben wir schon lange nicht
> mehr."* Gemessen stehen noch **77 Treffer im Nutztext in 24 Dateien**,
> darunter Willkommens-Mail, Kaufbestätigung und Preis-Fenster —
> Abtragung im Backlog unter **N60.24**. Solange der Begriff hier als
> Marke geführt wird, baut ihn der nächste Durchgang wieder ein.
> **Der Rest der Bildsprache bleibt** — abgeschafft ist nur der Name
> des Guthabens, nicht die Luftfahrt.

**Score-Stufen — die Kette der Objektkarte gilt.** Geschrieben wird die
Pille in `js/storage.js` von `_scoreLabel()` (Z. 3637, gerufen aus
`_renderRichCard()` in Z. 1243); dieselbe Kette steht in
`js/dashboard.js:390`:

| Score | Stufe |
|---|---|
| ≥ 85 | **SEHR GUT** |
| ≥ 70 | **GUT** |
| ≥ 50 | **SOLIDE** |
| ≥ 35 | **SCHWACH** |
| < 35 | **KRITISCH** |

Auf der Karte als Versalien-Pille, in Fließtext und Überschriften in
Kamelschrift (`Sehr gut`, `Gut`, …). **Die Kette steht an EINER Stelle:
`js/score-tiers.js` (`ScoreTier.stufe(score)` → `{wort, versal, farbe}`)**;
jede andere Stelle liest sie von dort. Seit v1863 heißt die oberste Stufe
**„Sehr gut"** statt „TOP" — Marcels Entscheidung vom 04.10.2026 („mit
gut, sehr gut und dann halt die anderen"); die Schwellen bleiben.
Backend-Texte (openaiService, telegramDialogService, ai.js) führen
dieselben Wörter. **Die Schwellen sind überall dieselben** —
auch die Farbketten (`top` / `green` / `gold` / `red`) brechen bei
85 / 70 / 50.

> **Hier stand bis zum 02.09.2026 „STARK / SOLIDE / SCHWACH bei ≥ 70 /
> ≥ 50 / < 50".** Das war weder die Karte noch sonst eine Stelle im Code:
> „STARK" kommt als Score-Stufe nirgends vor, und die vierte und fünfte
> Stufe fehlten ganz. Gefunden, als der Marktbericht am selben Score
> zweimal ein anderes Wort zeigte (`v1203`). **Marcels Entscheidung: es
> gilt, was die Haupt-App tut.**
>
> **Hier standen bis zum 07.10.2026 „zwei Abweichungen, gemessen und noch
> offen": `js/dashboard.js:1283` mit vier Stufen und der Marktbericht-Backend
> (`ScoringService`) mit eigenem Vokabular. Beides war schon erledigt** —
> `dashboard.js` liest `ScoreTier.stufe()` seit `v1861` (die Worte dort sind
> nur noch Rückfall), und der `ScoringService`-Rating wird seit `v1203` nicht
> mehr angezeigt. Die genannte Zeilennummer trug längst Steuer-Code. **Ein
> offener Punkt, der nicht mehr offen ist, kostet jedes Mal eine Messung —
> und wer ihm folgt, prüft die falsche Datei.**
>
> **Echt offen waren zwei andere, beide am 07.10.2026 behoben (`v1950`,
> `v1950a`):** der Marktbericht sagte in Ring, Text und PDF weiter „Top"
> statt „Sehr gut" (`frontend/marktbericht-app/app.js` — eigenes Dokument,
> `score-tiers.js` war dort nie eingebunden), und `marktbericht/frontend/app.js`
> führte nur vier Stufen ohne KRITISCH. Letztere liegt im mb-Backend-Image
> hinter `express.static` und ist von außen **nicht** erreichbar — aber sie
> wird live, sobald jemand auf die mb-Wurzel routet.
>
> **Die Ursache der Doppelung stand im Kopf von `score-tiers.js` selbst:**
> er beschrieb vier Bänder und sagte „Label + Farbe bleiben pro Anzeige
> lokal (gleiche Werte, andere Worte)" — die Doktrin, die dieser Abschnitt
> aufhebt. Er hat die Doppelung nicht verschwiegen, sondern **erlaubt**.
>
> **Es gibt vier Kopien, und drei müssen es bleiben** (das Backend-Image
> kopiert `frontend/` nicht, der Marktbericht ist ein eigenes Dokument).
> Statt einer Zusammenlegung hält sie `tools/score-ketten-pruefen.mjs`
> zusammen: er lädt alle vier **echten** Dateien und vergleicht 115 Punkte
> (0–100, 13 Grenzen, Abwesenheit). RC=0 ist sauber. **Nach jeder Änderung
> an einem Score-Wort laufen lassen.**
>
> **Eine dritte kam am 30.09.2026 dazu — auf der Karte selbst, also an
> genau der Stelle, auf die dieser Abschnitt sich beruft.** `_scoreLabel()`
> in `js/storage.js` führte vier Stufen: `Sehr gut · Gut · Okay · Schwach`.
> „Okay" kommt in der Kette oben nicht vor, und **KRITISCH fehlte ganz** —
> alles unter 50 hiess „Schwach", auch eine 12. Aufgefallen an einem frisch
> angelegten Objekt mit Score 56, das „Okay" statt „SOLIDE" trug.
> Begründet war es im Kommentar mit „Konsistent mit `dealscore2.js`" — die
> Konsistenz bestand also zu einem anderen Modul, nicht zur Doktrin.
> **Behoben in `v1734`.**
>
> **Hier stand dabei auch ein falscher Verweis:** „die Kette der
> Objektkarte gilt (`js/dashboard.js:390`)". Dort stimmt die Kette zwar,
> aber die Objektkarte baut `_renderRichCard()` in `js/storage.js` — was
> weiter oben in dieser Datei unter „Struktur der Objektkarte" richtig
> steht. Wer dem Verweis folgte, prüfte die falsche Datei und fand alles in
> Ordnung.

### Whitelabel-Pflicht
Jedes Gold-Literal steht als `var(--wl-<hex>, #<hex>)`. Tokens stehen in
**keinem** `:root`; nur `whitelabel-override.js` setzt sie.
`DealPilotWhitelabel.apply()` setzt `--gold`, `--gold-hi/-lo/-l/-2/-3/-bg/-d/-soft`,
`--obsidian` und 25 `--wl-<hex>`-Tokens am `<html>`.
Vor jedem Rollout: `python3 tools/gold-audit.py /opt/dealpilot/frontend`,
RC=0 ist sauber. **Den Pfad mitgeben** — ohne ihn nimmt das Skript seinen
eingebauten Default, und der stimmt nur auf dem Server.

> **Hier stand bis zum 08.09.2026 nur „RC=0 ist sauber".** Der Audit gab
> aber seit Langem RC=1 zurück: **468 Fundstellen in 56 Dateien** hartes
> Gold, das sich beim Mandanten nicht umfärbt. Ein Rot, das immer rot ist,
> wird nicht gelesen — der Wächter war damit wirkungslos, obwohl er lief.
>
> **Seit v1259 vergleicht er gegen `tools/gold-audit-basislinie.txt`** —
> je Datei eine Zahl, damals 468 eingefroren — **heute 408 in 52 Dateien**
> (Kopf der Basislinie, nachgemessen 05.11.2026, davor 413 in 53; hier stand bis 02.11. nur
> „468 eingefroren“). **Mehr als dort steht = rot**, auch
> wenn die Gesamtzahl gleich bliebe; eine Datei, die dort gar nicht steht,
> ist immer rot. Weniger = grün mit dem Hinweis, die Basislinie zu senken
> (`--basislinie-schreiben`). **Der Deckel darf sinken, nie steigen.**
>
> Der Altbestand wird abgetragen, wenn eine Datei ohnehin angefasst wird —
> kein eigener Umbau. Vor dem ersten echten Whitelabel-Kunden gehören die
> sichtbaren Flächen gezielt nachgezogen: `pricing-modal.js` (53),
> `reseller-portal.js` (43), `qc-bridge.js` (39). Heute trifft es
> niemanden — es gibt genau **ein** Partner-Abo.
>
> **Beim Einfrieren fiel ein Fehler im Wächter selbst auf:** mit einem
> RELATIVEN Pfad las er **6 statt 181 Dateien** und meldete trotzdem
> „sauber" — 175 Dateien ungeprüft. Ursache war eine doppelte
> Pfadauflösung. Behoben (`BASE` wird absolut), und die Basislinie führt
> jetzt die Zahl der eingelesenen Dateien mit: unter 90 % Deckung bricht
> der Audit ab, statt grün zu werden.
**Statusfarben nie tokenisieren** — Grün und Rot bleiben in jeder Marke gleich.

**Anbieter-Neutralität:** Sprengnetter und PriceHubble nie namentlich nach
außen — „unabhängige Bewertungspartner". ImmoMetrica darf genannt werden.
**Auch keine Datenquelle nach außen** (Marcel 14.10.2026: „bitte auch keine
Quelle wie ImmobilienScout angeben") — Kundentext sagt „aktueller
Marktdurchschnitt"; Quelle, Stand und Link stehen nur intern (z. B.
`config.js angebotAbschlagMarkt`).

---

## Wertermittlung (Marktbericht)

**Modellkonformität ist das Leitprinzip** (§ 10 ImmoWertV). Jeder Parameter
trägt einen Modellvermerk.

**Der Prüfmaßstab ist das Anwendungsbeispiel des amtlichen Dokuments** — nie
eine selbst ausgerechnete Zahl.

- **Kein Verfahren rechnet halb.** Fehlt eine Pflichtangabe, erscheint das
  Verfahren nicht.
- **Wo die Quelle endet, endet die Rechnung.**
- **Kein Treffer heißt kein Wert** — nie ein Nachbarkreis, nie ein Landesmittel.
  **Ausnahme Liegenschaftszins (Marcel 19.10.2026):** dort gibt es IMMER einen
  Wert (Kaskade bis Landes-/Bundeswert, DealPilot-Formel und § 256 BewG,
  Stufe B–D), damit der
  Ertragswert rechnet — aber jede Ebene unter A wird im Bericht ausgewiesen, mit
  dem Satz, dass es genauer geht (örtlichen Zins eintragen, Weg zum Ausschuss).
  Für Sachwertfaktor, UK und alle übrigen Werte gilt die Regel unverändert.
  **Ausnahme Miete, DealPilot-Mietmodell (Marcel 30.11.2026: „ja setz das alles um auch mit der interpolation.
  durchziehen“):** Die Mietnäherung (`lib/mietspiegel/naeherung.js`, Stufe N) nimmt statt des bundesweiten
  Kalibrierfaktors den Median der freien Mietspiegel aus Kreis bzw. Regierungsbezirk (mindestens 4
  Herausgeber-Familien, zum Bundesfaktor geschrumpft, keine Landesstufe, weil gemessen schlechter). Die Zensusmiete
  bleibt die der Gemeinde, das Tabellenende eines Mietspiegels bleibt ohne Wert (Option B). **Marcel 30.11.2026:
  gesperrte Gemeinde-Mietspiegel nur zur Kalibrierung, Ausgabe als DealPilot-Mietmodell** („nimm die und nutz die
  aber keine Quelle sondern DealPilot-Formel“): aus einem gesperrten Mietspiegel mit Gemeinde bzw.
  Gutachterausschuss als Herausgeber (Gruppen a, c in `Dateien/Recht/Mietspiegel-Urheberrecht-2026-11-30.md`) kommt
  nur EINE Zahl je Stadt (Quotient zum Zensus-Modell), nie eine Tabellenzelle; sie gilt als eigener Faktor dieser
  Gemeinde (in die Nachbarschaft nicht, gemessen nicht besser). Verbands-Mietspiegel nie. Nach außen nur
  „DealPilot-Näherung, abgeglichen an n Mietspiegeln aus dem Kreis/der Region“, keine Stadt- oder Herausgebernamen.
  Ableitung `tools/mietmodell-regional-ableiten.mjs` (Leave-one-Familie-out, Feld-Median 6,5 % statt 6,8 %,
  Normwohnung 5,0 % statt 5,6 %; Bericht `Dateien/Konzepte/Mietmodell-Genauigkeit-2026-11-30.md`), Prüfer
  `tools/mietmodell-pruefen.mjs`. Nach jeder Neukalibrierung der Näherung (`mietspiegel-naeherung-ableiten.mjs`)
  und jeder Mietspiegel-Ernte die regionale Ableitung neu laufen lassen.
  **M7 (Marcel 01.12.2026: „mach das wir dürfen auch speichern“):** Raster gesperrter Gemeinde-Mietspiegel (a, c) liegen als
  Kalibrierdaten in `Dateien/Mietspiegel-Kalibrierung/raster/<ags>.json` (in `.gitignore`, nie in ein Remote, nie in `werte/`).
  **M8 (Marcel 01.12.2026: „1. und 2. ja“, Rechtsrisiko bewusst):** In Städten mit gesperrtem Gemeinde-Mietspiegel (a, c) gibt
  DealPilot den Mietspiegelwert selbst aus, nur den EINEN Wert der Anfrage, nie Tabelle, Zellen oder Liste (`/mietspiegel/raster`
  rechnet dort die Näherung), Verbands-Mietspiegel (b) nie. Eine Stelle `werte.js ausgabeWerteFuer()`. Die Raster gehen per
  **scp** (nie git) nach `marktbericht/backend/daten-lokal/mietspiegel-gesperrt/` auf Staging und Prod (gitignored, ins
  mb-backend-Image gebacken, nach jedem neuen Raster scp + `up -d --build mb-backend`); fehlt der Ordner, rechnet die Näherung.
  Ausreißer der Kalibrierung: `kalibrierung_region: false` (ziehen keine Nachbarn) bzw. `kalibrierung_merkmale` (Basismiete
  auf typische Ausstattung) in der Wertedatei, Prüfer `mietmodell-pruefen` M.
  Dazu eine bundesweite **Formkorrektur** (`naeherung-form.json`, `tools/mietmodell-form-ableiten.mjs`: Größeneffekt des Zensus
  flacher, Faktor je Zensus-Klassenpaar), gemessen auf einem dichten Raster Leave-one-Familie-out. Nach jeder Mietspiegel-Ernte
  erst die regionale, dann die Form-Ableitung neu laufen lassen.
- **Stufe N · DealPilot-Formel (seit v2401, Marcel 19.10.2026)** — zwischen C
  und D; D heißt nur noch „gesetzlicher Auffangwert § 256 BewG". N tragen die
  UK-Flächen-, die WGFZ- und die LZS-Formel; nie amtlich, im Bericht immer
  „abgeleitet aus der DealPilot-Formel". Die **LZS-Formel**
  (`lib/lzs_naeherung.js`) greift nur: Wohnnutzung, RND 5–80, in den Ländern,
  in denen sie gemessen genauer ist als § 256 (BB BW HE NI NW RP SN, aus
  `lzs-naeherung.json` `pruefung.je_land`), und **nie, wenn das Register für
  die AGS einen Satz führt** — auch keinen gesperrten und keinen mit
  Rückfrage (dann § 256 mit Weg zum Ausschuss). **Ausnahme (Marcel
  22.10.2026, v2730):** ist der geltende Satz NUR gesperrt, weil der Wert
  kostenpflichtig, genehmigungspflichtig, nichtkommerziell oder auf Anfrage
  ist (Feld `zugang`, nie Freitext), rechnet N weiter — mit dem Weg zum
  Bericht (Preis, Bestell-Link); `registerSperreKlasse()`, Prüfer B37. Sie wird vor jeder
  § 256-Zeile von `mb.wert_parameter` versucht (die Tabelle führt § 256
  selbst als Qualität D, Ebene bund). Belastbarkeit −25 (C −20, D −40).
  Gemessen 19.10.2026: wirksam fast nur in BW (1.040 Gemeinden ohne
  Registersatz) und zwei Orten in HE; NW, NI, SN, RP, BB haben überall einen
  Satz oder eine Sperre.
  **Zweiter Weg in N, nur LZS (v2611, E6): das DealPilot-Landesmittel**
  (`lzsLandesmittel()`, `lzs-naeherung.json` `landesmittel.zellen`) — Median
  der amtlichen Sätze je Land × Objektart, nur mit ≥ 8 Ausschüssen und nur,
  wo es per Leave-one-Ausschuss-out genauer ist als § 256 und die Formel;
  dieselben Sperren wie die Formel, im Bericht „DealPilot-Landesmittel aus n
  amtlichen Zinssätzen (Land, Objektart, Jahrgänge)". Für SWF/UK nie.
  **Dritter Weg in N, nur LZS: die RND-Anpassung (v7440, Marcel 10.12.2026: „recherchier das mal ob das
  richtig ist wenn wir das machen. wenn das so ist ja“, Recherche `Dateien/Konzepte/LZS-Anpassung-Modellabweichung-2026-12-10.md`)**
  — § 33 ImmoWertV verlangt die Anpassung des Satzes an das Objekt. `lib/lzs_rnd_anpassung.js`: nur
  Mehrfamilienhäuser (Zweig `mfh*`/`dreifh*`, Objekt ab 3 WE), nur wo der Satz KEINE RND-Funktion, kein
  RND-Band und keine Umrechnung führt (sonst rechnet `lzs_anpassung.js`, nichts doppelt), nur mit Ø RND der
  Stichprobe, nur bei Abstand über 20 Jahre. LZS + s × (RND im Lernbereich − Ø RND), s aus den amtlichen
  MFH-Sätzen innerhalb Land × Jahrgang × Teilmarkt (`tools/lzs-rnd-anpassung-ableiten.mjs` →
  `lib/data/lzs-rnd-anpassung.json`, 10.12.: 0,025 pp/Jahr, Lernbereich 15–51 J.), gedeckelt auf ±0,5 pp bzw.
  die halbe Streuung des Satzes. Eingeschaltet je Richtung nur, wenn Leave-one-Ausschuss-out am
  Vergleichswert der Kauffälle genauer (10.12.: beide Richtungen), sonst Variante B (Wert bleibt amtlich).
  Miete wird nicht zusätzlich angepasst (Doppelberücksichtigung, nur Hinweis). Amtlicher Satz bleibt sichtbar
  („3,30 % (amtlich 2,80 %, DealPilot-Anpassung an die Restnutzungsdauer …)“), Stufe des Satzes bleibt,
  Belastbarkeit wie N (−25, kein zweiter RND-Abzug der Modellprüfung), eigener Zins schlägt sie.
  Herford MFH 52,6 J.: 2,80 → 3,30 %, Ertragswert 940.000 → 845.000 €.
- **Mietmodell, Speicherverbot (M4, 01.12.2026, Marcel „ja mach das“):** aus Gemeinde-Mietspiegeln mit Speicherverbot nur EIN Quotient je Gemeinde (`naeherung-speicherverbot.json`), nie Tabellenzellen; eigener Faktor der Gemeinde, nach außen nur „DealPilot-Näherung, abgeglichen an …“. Prüfer `mietmodell-pruefen` H.
- **Stufe M · Vergleichswert aus Angebotspreisen (seit v3242, Marcel 09.11.2026)** — nur
  typisches Wohnungseigentum ohne amtliche Kaufpreisbasis (IRW, Vergleichsfaktor): dann FÜHRT der
  Angebotswert minus Abschlag (lib/angebot_abschlag.js), bewusste Ausnahme von § 25 Abs. 1
  ImmoWertV, im Bericht immer „indikativ, aus Angebotspreisen abgeleitet“ mit Weg zum Ausschuss,
  Belastbarkeit −30. Ohne Abschlagsangabe kein führendes Verfahren. Prüfer: wertermittlung-pruefen B60.
- Jede Zahl trägt Herkunft: Stufe A–E, M und N, Modellvermerk, `indikativ`, Ausschuss.
- Eine Restnutzungsdauer für alle Verfahren.
- BWK-Quoten stehen auf dem **gesamten** Rohertrag inklusive Stellplätzen.
- Verwaltungskosten je **bewerteter** Einheit.
- ETW ohne Miteigentumsanteil: **kein** Bodenwert.
- Nur der **rentierliche** Bodenwert wird verzinst (§ 41).

**Testobjekte für jede Prüfstrecke:**

> **⚠ Seit v2541 (20.10.2026) verschieben sich Ertragswerte gewollt** — RND ohne
> Punkte nach Anlage 2 mit 0 Punkten statt linear, obere Bandkante × 1,15 statt
> × 1,3, Stellplätze ohne Miete ohne Kosten. Gemessen am Prüfsatz
> (`faelle.json`, Journal v2541): Hüllhorst (chk-Eingabe, Ist 10 €/m²) 410.000 →
> **383.000 €** (Ist jetzt über der Kante 9,27), Demo-MFH 610.000 → 635.000 €,
> Westerfeld (body) 780.000 → 785.000 €. Wer gegen ältere Zahlen prüft, findet
> eine Abweichung, die keine ist.

- **Hüllhorst**, Hermannstr. 9, 32609, ETW 165 m², Bj 1968 — Sachwert
  305.937 / 348.687 €, Zinsanpassung 2,56 %, Miete 4,83 €/m²
- **Löhner Str. 278**, 32120 Hiddenhausen, ZFH 233 m², Bj 1964 —
  Verkehrswert 350.094,36 €, BGF 346,62 m², Bodenwert 144.840 €

> **⚠ Diese Sachwerte sind mit dem alten Baupreisindex 2,02 entstanden und
> liegen seit v1407 rund 5,8 Prozent zu hoch.** Am echten Rechenkern
> (`nhk2010.js`) gemessen:
>
> | | mit 2,02 | mit 1,91 | Unterschied |
> |---|---:|---:|---:|
> | EFH 233 m², RND 18/80 | 137.002 € | 129.542 € | −7.460 € |
> | EFH 150 m², RND 40/80 | 196.500 € | 185.800 € | −10.700 € |
> | MFH 100 m², RND 24/70 | 89.636 € | 84.755 € | −4.881 € |
>
> **Wer gegen die Zahlen oben prüft, findet eine Abweichung, die keine ist.**
> Die Sollwerte gehören am Gutachten neu abgenommen — bis dahin ist die
> RICHTUNG der Prüfmaßstab: der Sachwert muss jetzt niedriger liegen als
> dort notiert, und zwar um rund 5,8 Prozent des Gebäudeanteils.> **Der Prüfmaßstab ist der DATENSATZ, nicht die Adresse.** Das Objekt
> `2026-001` in der App trägt dieselbe Anschrift wie das Testobjekt Hüllhorst,
> aber **andere Werte**: ETW **100 m²**, Bj **1962**, Grundstück 950 m² plus
> 828 m² Hinterland, MEA 50 %. Gemessen am 03.09.2026 rechnet es Sachwert
> **242.274 €** und amtliche Miete **4,89 €/m²** — beides korrekt für *diese*
> Angaben, beides weit weg von den Zahlen oben. Wer `2026-001` lädt und gegen
> die Zeile darüber prüft, findet eine Abweichung, die keine ist. **Die
> Mietpreisübersicht staffelt nach Fläche und Baujahr** — 4,83 gegen 4,89 ist
> genau dieser Effekt, kein Fehler.
>
> Nachgerechnet und in Ordnung (Bericht 83, Stufe 3): der Ertragswert-
> Rechenweg Zeile für Zeile bis 193.940 €, der Sachwert-Rechenweg bis
> 242.274 €, der Bodenwert 950 × 90 + 828 × 5, −10 % Lärm, × 50 % MEA
> = 40.338 €. Die BWK-Quote steht auf dem **gesamten** Rohertrag inklusive
> Stellplätzen, wie es sein muss.

**Drei Dinge, die im Rechenkern still falsch rechnen** (am 13.09.2026 auf
Staging nachgemessen, alle drei offen, im Backlog unter B1):

- **`GND_JAHRE = 80` ist die Rückfallzahl, nicht mehr die einzige** —
  seit v1338 liest `CrossCheckService` die Gesamtnutzungsdauer aus dem
  Registerdatensatz (`modellansaetze.gnd_jahre`) und leitet die
  Restnutzungsdauer im richtigen Rahmen **neu** ab (Anlage 2, aus Baujahr
  und Modernisierungspunkten) — statt eine fertige Zahl umzurechnen. Das
  ist der Unterschied, auf den es ankommt: 34/80 auf 70 ergibt je nach Weg
  30 oder 24 Jahre, an einem Reihenhaus rund 19.000 €.
  > **Der Fehler ist damit verlagert, nicht verschwunden:** er sitzt jetzt
  > im REZEPT. Führt ein Ausschuss eine abweichende GND und steht sie nur
  > im Fließtext der `auflagen` statt als Zahl in `modellansaetze.gnd_jahre`,
  > rechnet das System weiter mit 80 — und nichts widerspricht. Gemessen
  > am 14.09.2026 an Oberursel (GND **70**): `modellansaetze` war leer,
  > die 70 stand nur im Text. **Beim Anlegen eines Rezepts gehört jede
  > abweichende GND als ZAHL ins Feld**, und danach wird sie nachgemessen.
  >
  > **Hier stand bis zum 01.10.2026 `modellansaetze.gnd`.** Das Feld heißt
  > in 19 von 22 Registerdateien `gnd_jahre`; `gutachterausschuss.js:662`
  > liest **alle drei** Namen in dieser Rangfolge:
  >
  > ```
  > gnd_jahre  >  gesamtnutzungsdauer_jahre  >  gnd
  > ```
  >
  > Wer nach `gnd` greppt, findet drei Dateien und hält die anderen
  > neunzehn für lückenhaft. **Neue Sätze tragen `gnd_jahre`** — und sie
  > tragen sie am SACHWERTFAKTOR, nicht am Zinssatz: `modell_gnd_jahre`
  > wird nur im Sachwert-Zweig gelesen (`CrossCheckService.js:372`).
- **Der Baupreisindex ist korrigiert, aber immer noch eine Konstante.** *(Stand bis v2995 — seit v2996 nach Stichtag aus der Destatis-Tabelle, `lib/baupreisindex.js`, August 2026 = 2,00.)*
  Bis v1406 stand dort `2.02`; gemessen sagen **zwei** unabhängige amtliche
  Quellen zum 01.01.2026 etwas anderes — Hamburg **1,911**, Dortmund
  **1,906**. Seit **v1407** steht dort `1.91`, und der Sachwert fällt rund
  **5,8 %** niedriger aus (am echten `nhk2010.js` gemessen: bei 150 m² und
  RND 40/80 sind das 10.700 €).
  > **Der Rest des Befundes bleibt:** eine Konstante hat keinen
  > Stichtagsbezug und rechnet für einen Stichtag in der Vergangenheit
  > zwangsläufig falsch. Der richtige Weg ist der Registerdatensatz — und
  > dort liegt dasselbe Problem wie vor v1338 bei der Gesamtnutzungsdauer:
  > **33 Sätze führen den Index bereits, aber als Fließtext**
  > („Preisindizes des Statistischen Bundesamtes für den Neubau von
  > Wohngebäuden") statt als Zahl. **Nur Hamburg hat ihn beziffert**
  > (`modellansaetze.baupreisindex_stichtag`). Beim Anlegen eines Rezepts
  > gehört der Index als ZAHL ins Feld, sonst rechnet das System weiter mit
  > der Konstanten — und nichts widerspricht.

  **Entscheidung Marcel 22.10.2026 (v2720):** Nennt das Modell den Index
  nicht als Zahl, aber mit eindeutigem **Bezug zum Kaufzeitpunkt**
  („zum Beurkundungsdatum", „zum Vertragszeitpunkt"), ist der Faktor ein
  **Wert** — abgeleitet mit dem Index zum Kaufzeitpunkt, angewandt mit dem
  Index zum Wertermittlungsstichtag (§ 36 Abs. 2 ImmoWertV, ImmoWertA 36),
  also genau der heutige Weg. Im Satz: `baupreisindex_bezug: 'kaufzeitpunkt'`
  plus `baupreisindex_wortlaut` und `baupreisindex_seite`; der Rechenweg sagt
  dann „Baupreisindex zum Wertermittlungsstichtag (Modell des Ausschusses:
  Index zum Kaufzeitpunkt)". ~~Ohne Bezugszeitpunkt bleibt es eine Sperre —
  gilt für neu geerntete Sätze.~~ **Aufgehoben am 28.10.2026 (v3019, Marcel:
  „ja, wenn das sinnvoll ist")**: auch NEU geerntete Sätze ohne Bezugszeitpunkt
  sind Werte mit `baupreisindex_bezug: 'stichtag_regelfall'` plus Wortlaut und
  Seite; der Rechenweg sagt „Baupreisindex zum Wertermittlungsstichtag
  (Regelfall § 36 Abs. 2 ImmoWertV; Modell des Ausschusses nennt keinen
  abweichenden Bezug)". So wurden Bruchsal, Böblingen, Lahr,
  Schwarzwald-Baar-Südwest und Ludwigslust-Parchim zu Werten.

  > **Entscheidung 27.10.2026 (Marcel: „so umsetzen, dass es passt"):** Die
  > rund 420 Bestandssätze, deren Modell den Index gar nicht nennt, bleiben
  > Werte. Nennt ein Ausschuss keinen abweichenden Bezug, gilt der Regelfall
  > des § 36 Abs. 2 ImmoWertV (Index zum Wertermittlungsstichtag) — genau so
  > rechnet DealPilot. Gesperrt wird nur, wo das Modell einen ANDEREN,
  > unbekannten Bezug nahelegt. Der Index selbst kommt seit v2996 nach
  > Stichtag aus der Destatis-Tabelle (`lib/baupreisindex.js`), nicht mehr
  > als Konstante 1,91.
- **Die NRW-Bewirtschaftungskosten sind stichtagsabhängig** — das AGVGA-Modell
  schreibt die Ausgangswerte von 2002 über den VPI fort. Das hinterlegte Paar
  gilt nur für den 01.01.2015.

**Umrechnungskoeffizient Grundstücksgröße (§ 19/§ 40 ImmoWertV, seit v2280).**
Kennzahl `umrechnungskoeffizient_flaeche` im Register (`uk-flaeche-*.json`), Kern
`lib/umrechnung_flaeche.js`. Marcels Regeln vom 16.10.2026:
- **„Amtlich nur da, wo es auch so ist."** Ein Wert nur aus dem Dokument des
  Ausschusses, in SEINEM Geltungsbereich (Objektart, Geschosszahl, BRW-Spanne,
  Ortsteil, Haustyp, Tabellenkennung der Zone). Landeswert nur, wo ein Land ihn
  ausdrücklich als Ersatz veröffentlicht und die Lizenz die Nutzung trägt
  (HE und TH deshalb gesperrt). Bundesweite Tabellen gibt es seit 2022 nicht mehr.
- **Variante A:** ohne Koeffizient volle Fläche, aber markiert („nicht an die
  Grundstücksgröße angepasst", Ertrags-/Sachwert insoweit vorläufig, Link).
- **Kunden tragen fehlende Werte selbst ein** (Feld `uk_flaeche`, wie Zins und
  Faktor) — das Feld erscheint nur, wo es gebraucht wird; im Bericht „eigene Angabe".
- **Stufe darunter: die DealPilot-Formel.** Wo kein amtlicher Wert vorliegt,
  rechnet eine aus allen amtlichen Tabellen abgeleitete Näherung
  (UK = (Fläche/Bezugsgröße)^b) — im Bericht IMMER als „abgeleitet aus der
  DealPilot-Formel" gekennzeichnet, nie als amtlich. Nur Ein-/Zweifamilien-,
  Doppel-, Reihenhaus, nur Zonen bis II Vollgeschosse (Geschosszahl aus BORIS),
  nie wo der Ausschuss über Tiefe oder WGFZ rechnet. Marcel will dasselbe Prinzip
  später auch für Liegenschaftszins und Sachwertfaktor prüfen.
- **WGFZ-Umrechnung (§ 16 Abs. 4, § 40 ImmoWertV, seit v2361)** — Kennzahl `umrechnungskoeffizient_wgfz`,
  Kern `lib/umrechnung_wgfz.js`: BW = BRW × UK(WGFZ Objekt) / UK(WGFZ Zone), linear interpoliert, nie
  extrapoliert. Greift nur, wenn die Zone eine GFZ führt (BORIS-NRW-Feld `Geschossflächenzahl`) und der
  Nutzer die WGFZ des Objekts einträgt (`wgfz_objekt`) — **oder sie abgeleitet wird (seit v3293):**
  Hier stand bis 11.11.2026 „keine Näherung". Aufgehoben durch Marcel 11.11.2026 („Wir haben oft
  ‚WGFZ fehlt'. Können wir das ändern?"): ohne Eintrag leitet `wgfzAbleitung()` sie ab — Haus mit
  NHK-Gebäudeart aus BGF (BGF / Ebenen × (Vollgeschosse + 0,75 DG), Keller nicht, § 16 Abs. 4),
  ohne BGF über den SW-RL-Faktor aus der Wohnfläche; MFH/WGH aus Wohnfläche : 0,8 (GAA Bremen,
  Umrechnungstabelle 100012; im eigenen Bezirk Münster 0,75, GMB 2025 S. 31). ETW ohne Angaben
  zum ganzen Gebäude bleibt „fehlt". Immer „WGFZ abgeleitet aus … (DealPilot-Ableitung, Stufe N),
  eigene Angabe genauer", nie amtlich; die eigene Angabe schlägt sie. Prüfer `uk-wgfz-pruefen.mjs`
  (Abschnitt ABLEITUNG). **Amtlich vor Näherung:** wo sie
  greift, rechnet die DealPilot-Formel nicht zusätzlich über die Fläche. Sätze: Bielefeld + 8 NRW (`uk-wgfz-nw-2026.json`, Formen `wgfz_tabelle`, `wgfz_wurzel`, `wgfz_polynom`, `wgfz_exp`, `wgfz_matrix`).
- **Eine Sperre trägt KEINE rechenbare `formel`** — `mb.param_modell` kennt kein
  Sperr-Feld; eine Sperre mit Tabelle kam dort als WERT an (v2287b). Vorgemerkte
  Tabellen stehen unter `formel_vorgemerkt`.

**Die Namensnennung ist erfüllt — die frühere Sperre gilt nicht mehr.**
Sätze unter `dl-de/by-2-0` verlangen eine Namensnennung, und die steht jetzt
im Bericht: `CrossCheckService` sammelt die Vermerke der **tatsächlich
verwendeten** Registersätze entdoppelt in `quellen_nachweis`, die Web-Ansicht
zeigt sie als Block „Quellennachweis", das PDF druckt sie mit Kennzahl und URL.

> **Hier stand bis zum 15.09.2026:** „Der Vermerk hängt an jedem
> Registerdatensatz im Feld `quellenvermerk` und **fehlt im Bericht**. Solange
> das so ist, dürfen diese Zahlen in keinen Kundenbericht."
>
> **Gemessen am 15.09.2026 stimmt das nicht mehr:** von 383
> Sachwertfaktor-Sätzen tragen **355 einen Quellenvermerk**, und von den
> **47 Sätzen unter `by-2-0` fehlt er bei keinem einzigen**. Beide
> Ausgabewege sind gebaut. Eine Sperre, die nicht mehr gilt, hält Arbeit auf,
> die längst erlaubt ist — deshalb steht sie hier nicht mehr.

**Die Regel dahinter bleibt:** genannt wird nur, was in *diesem* Bericht
wirklich steckt. Eine Namensnennung für einen Ausschuss, der gar nicht
vorkommt, ist genauso falsch wie eine fehlende — sie behauptet eine Herkunft.

**Offen ist eine Kleinigkeit, am 06.10.2026 neu gemessen:** von den
LZS/SWF-**Werten** führen **172 keinen Quellenvermerk** — aber **169 davon
stehen unter `zero-2-0`**, wo keine Namensnennung verlangt ist. Das ist
richtig so und kein offener Punkt.

Echt offen sind zwei kleine Listen:
- **19 Werte ohne jede Lizenzangabe:** 14× BB Oberer Gutachterausschuss
  (`lzs-bb.json`), 2× BY (`sued-nord.json`), 2× NW (`swf-nrw.json`),
  1× ST (`ost.json`). Ohne Lizenz lässt sich nicht entscheiden, ob ein
  Vermerk nötig wäre.
- **5 Werte, die weder Lizenz noch Vermerk führen** — die Schnittmenge der
  Liste oben.

Nachzutragen, wenn diese Sätze ohnehin angefasst werden.

> **Hier stand bis zum 06.10.2026 „28 Sätze … bei elf (Dortmund 3,
> Duisburg 4, Essen 2, München 2) fehlt die Lizenzangabe selbst".** Keine
> der vier Städte steht heute auf der Liste, und es sind 19, nicht 11 —
> die Zahlen sind seit der Messung durch mehrere Erntelinien gewandert.
> **Eine namentliche Liste in CLAUDE.md veraltet schneller als die
> Messung**, deshalb steht jetzt die Datei dabei: `lzs-bb.json`,
> `sued-nord.json`, `swf-nrw.json`, `ost.json` sind der Einstieg, die
> aktuelle Liste liefert ein Lauf über das Register.

---

## Auslieferung von Paketen

- **`apply.sh` = alles oder nichts:** Kopien unter `/tmp` patchen, alle
  Prüfungen, dann tauschen.
- **Anker:** Python `str_replace` mit `count == 1` — Fehltreffer bricht ab,
  nichts wird geschrieben. **Pfadbasiert routen, nicht per basename.**
- **Marker sagen „hier war ich", nicht „hier ist alles gut."** Marker gehören
  in Kommentare, **nie in Nutztext**.
- **Backups `.pre-<paket>` nur anlegen, wenn keins existiert** — nie
  überschreiben.
- **Rollback über `git checkout --`**, nicht über die Backups.
- **Prüfstrecke vor jeder Auslieferung:** `node --check`, Doppellauf muss
  `skip` melden, echter Funktionslauf gegen das Anwendungsbeispiel,
  Kettenprüfung (kommt der Wert an?), Klammerbilanz.
- **Beweisen statt behaupten.** Untestbares ehrlich als Staging-Abnahmepunkt
  kennzeichnen.

## Arbeitsmodus — durchziehen statt nachfragen

**Standard ist: machen.** Nicht fragen, ob gebaut werden soll — bauen,
ausrollen, prüfen, nachbessern, bis es steht.

Der Kreislauf pro Aufgabe:
1. Messen (DOM, Konsole, getBoundingClientRect) und den Befund nennen
2. Ändern
3. `.\tools\deploy-staging.ps1`
4. Im Browser nachmessen, ob es wirklich wirkt
5. Bei Abweichung: zurück zu 1 — **nicht** fragen, ob weitergemacht werden soll

Erst melden, wenn es **funktioniert** oder wenn du **nicht weiterkommst**.
Zwischenstände nur, wenn ein Befund die Richtung ändert.

**Prod-Rollout: stehende Freigabe seit 27.10.2026.** Marcel: *„künftig möchte
ich keine Freigaben mehr machen … das hast du sonst auch immer selber gemacht
und das ist auch ok so."* Ist ein Paket auf Staging nachgemessen und sind alle
Prüfer grün, rollt Claude selbst mit `tools/rollout-prod.ps1 -Freigabe` aus,
misst auf Prod nach und schreibt das Journal fort. Einzelheiten:
`claude/projektanweisung-hauptapp.md`, Abschnitt „Produktion per
`tools/rollout-prod.ps1`“.

**Nachfragen nur bei:**
- Datenbank-Eingriffen auf Prod außerhalb von Migrationen, Geld, Preisen,
  Stripe-Schreibzugriffen, Kündigungen
- Optik und Produktentscheidungen ohne klare Vorgabe → Demo bauen und zeigen
- Etwas aus „Nicht anfassen" müsste angefasst werden
- Nach drei erfolglosen Anläufen: STOPP, Diagnose, melden

**Nicht nachfragen bei:** Datei-Änderungen im Repo, Commits, Ausrollen auf
Staging, Messen im Browser, Zwischenversionen. Das ist der Auftrag.

Staging darf kaputtgehen. Dafür ist es da.
