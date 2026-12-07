# mh-fuehrung-1 · „Mieterhöhung vorbereiten“ führt zur Eingabe (06.12.2026)

**Bericht Marcel:** „Ich bin unter Jahresabgleich, Schritt 1, und lese ‚Luft bis zur zulässigen Miete. Erhöhung
vorbereiten.‘ Ich drücke ‚Mieterhöhung vorbereiten‘. Der springt nur in den Tab Miete und nicht an die richtige Stelle.
Und was muss ich dort dann machen? Wo kann ich die Erhöhung eintragen?“

Objekt: Marcels Bestandsobjekt (ETW). Bilder: `Dateien/Fehler/mh-fuehrung-2026-12-06/`.

## 1 · Nachgestellt

**Prod, nur lesend (SQL, nichts geladen oder gespeichert):** Das Objekt ist eine ETW mit 118 m² und 700 € Kaltmiete.
Es gibt keine Einheiten, keine Liste `_erhoehungen`, keine letzte Erhöhung und keinen Mietbeginn. **`zb_aktiv = false`**,
der Haken „Zielbild festlegen“ ist also nicht gesetzt. Der Spiegel `dp_stufe` im Objekt steht auf 3 (Experte). Der
Detailgrad selbst liegt nur im Browser (`dp_detailgrad_zuletzt`), nicht in der DB.

**Staging, Demostraße 5** (ETW, Experte, Zielbild ebenfalls ohne Haken). Gemessen wurde derselbe Codeweg wie beim Klick,
`DpJahresabgleich.zuMiete('mh')`. Speichern war stummgeschaltet, und das Objekt wurde vorher und nachher in der DB
verglichen (Version 273, md5 unverändert):

| Kandidat (in dieser Reihenfolge) | im DOM | sichtbar | versteckt durch |
|---|---|---|---|
| `#zb_soll_qm` | ja | **nein** (offsetParent null, Höhe 0) | `#zb-inhalt` display:none, weil der Haken „Zielbild festlegen“ fehlt |
| `#mv-erh-host` | ja | ja (nach dem Reiterwechsel) | |
| `#mv_letzte_erhoehung` | ja | ja | |

Nach dem Klick stand der Reiter Miete offen, aber `.main-col scrollTop = 0`. Das ist Bild 1.

## 2 · Ursache (mit Beleg)

`zuMiete('mh')` nahm den ersten **vorhandenen** Kandidaten, nicht den ersten **sichtbaren**. Das war `#zb_soll_qm` in der
Karte Zielbild. Ohne den Haken „Zielbild festlegen“ ist diese Karte zugeklappt (display:none). `warteSichtbar` wartete
3 s, gab dann das unsichtbare Feld zurück, `scrollIntoView` auf einem display:none-Element tut nichts, und die Seite blieb
oben. Bei Marcels Objekt trifft genau das zu (`zb_aktiv = false`).

**Warum der Fix v4090 (23.11.) hier nicht griff:** v4090 behob ein **Zeitproblem**. Damals wurde 300 ms nach dem
Reiterwechsel gerollt, die Karte war da noch nicht sichtbar. Seitdem wartet der Sprung, bis das Ziel sichtbar ist. Das
half dem Ziel `'erh'` („Erhöhung eintragen“), dessen erster Kandidat `#mv-erh-host` sichtbar wird. Ziel `'mh'` bekam in
v4090 aber `#zb_soll_qm` als ersten Kandidaten. Der wird nie sichtbar, solange das Zielbild aus ist, und auch nicht beim
MFH (Karte `#zb-einzel`). Das Warten ging also ins Leere. Dazu kam: Die Karte Zielbild ist erst ab Experte freigegeben
(Detailgrad 3). Und selbst wenn sie sichtbar gewesen wäre, ist die Soll-Miete keine Stelle, an der man eine Erhöhung
einträgt. Das beantwortet Marcels zweite Frage nicht.

## 3 · Neue Führung (Ablauf)

1. **Knopf „Mieterhöhung vorbereiten“** (Jahresabgleich, laufendes Jahr, nur wenn Luft da ist)
   - ETW, EFH: Reiter Miete, Karte Mietvertrag, **Liste der Mieterhöhungen** (`#mv-erh-host`).
   - MFH: Das Fenster Einheiten öffnet die **Wohnung, die heute Luft hat**, an deren Liste der Mieterhöhungen. Wer heute
     Luft hat, rechnet derselbe Kern wie für den Entwurf. Gemessen an Musterpark 21: Vorher ging Wohnung 1 ohne Luft auf.
2. Dort steht ein **Entwurf, noch nicht gespeichert** (gelb gerahmt). Er liegt nur im Speicher der Seite, nie im Objekt.
   Ein Objektwechsel räumt ihn weg.
   - Art: § 558.
   - von: Miete heute (`DpErhoehungen.mieteMonat`).
   - auf: zulässige Miete heute (`sollAm` → `DpMietpotenzial.sollFuer` und `teil558`, also Vergleichsmiete und
     Kappungsgrenze mit Anrechnung der letzten Erhöhung). Das ist dieselbe Rechnung wie „Luft bis zur zulässigen Miete“.
   - Wirksam ab: frühestes Datum aus dem Kern `DpMietpotenzial.mhTermine`. Erstens die Sperre von 12 Monaten nach der
     letzten Erhöhung (§ 558 Abs. 1 Satz 2 BGB). Zweitens der Beginn des dritten Kalendermonats nach Zugang (§ 558b Abs. 1
     BGB). Zusammen sind das die 15 Monate. Ohne eingetragene Erhöhung zählt der **Mietbeginn**, denn die Miete ist seitdem
     unverändert (§ 558 Abs. 1 Satz 1 BGB). Fehlt beides, sagt der Entwurf: „Sperrfrist nicht geprüft“.
   - Ein Satz zur Herkunft, zum Beispiel: „Vorschlag aus deinen Angaben: von 655 € auf 679,32 € im Monat (Grenze:
     Vergleichsmiete). Frühestens wirksam ab 01.03.2027 …“
   - Hinweis: „So gehst du vor: 1. Erhöhungsverlangen an den Mieter (Textform, Begründung z. B. Mietspiegel).
     2. Zustimmung abwarten. 3. Hier mit dem Datum eintragen, ab dem die neue Miete gilt.“ Darunter: „Ein Hinweis aus deinen
     Angaben, keine Rechtsberatung.“
   - Knöpfe **Übernehmen** (derselbe Weg wie bisher „Eintragen“: `_erhoehungen` bzw. `e.erhoehungen`, setzt „Letzte
     Erhöhung“ und speichert) und **Verwerfen**.
   - MFH: Der Text sagt, dass die Wohnung danach mit „Fertig“ und „Speichern“ im Fenster Einheiten gespeichert wird.
   - „Mieterhöhung in ViVi anlegen“ bleibt, wie bisher, oben in der Liste, wenn ViVi verknüpft ist. Daneben gibt es
     weiter den Knopf „In ViVi anlegen“ im Jahresabgleich.
3. **Detailgrad:** Ist die Karte Mietvertrag ausgeblendet (Einsteiger, die Karte gehört zu Stufe 2), blendet DealPilot sie
   **nur für diese Ansicht** ein (`DpDetailgrad.setzen(2, {fluechtig:true})`), und der Entwurf sagt das. Die Einstellung
   des Nutzers bleibt. Begründung: Marcel hat den Knopf gedrückt, um etwas einzutragen. Ein Hinweis „ausgeblendet“ ohne
   Ziel wäre der gleiche Fehler noch einmal. Das dauerhafte Hochsetzen der Stufe wäre ein ungefragter Eingriff. Beim
   MFH hängt das Fenster Einheiten nicht am Detailgrad.
   - **Nebenbefund, mit behoben:** `partner-kunden.js` umhüllt `DpDetailgrad.setzen` und **ließ die Optionen fallen**.
     Jedes „flüchtige“ Setzen wurde dadurch zur gespeicherten Einstellung. Gemessen auf Staging: Merker 3 → 2. Danach
     wiederhergestellt. Jetzt werden die Optionen durchgereicht. Das betraf auch die Drehbücher, die flüchtig setzen.
4. **Danach** zeigt der Jahresabgleich den neuen Stand. Eine eingetragene Erhöhung mit Datum nach heute steht als
   „Erhöhung ab TT.MM.JJJJ eingetragen“, sofern keine andere Wohnung heute noch Luft hat. Ein zweiter Entwurf neben einer
   schon eingetragenen künftigen Erhöhung wird nicht angeboten (gemessen Musterpark 21, Wohnung 6).
5. **„Erhöhung eintragen“** (`'erh'`) nutzt dieselbe Führung ohne Vorbelegung: Überschrift „Mieterhöhung eintragen“,
   leere Felder, dieselben drei Schritte, Übernehmen und Verwerfen.

## 4 · Prüfer

`node tools/mh-fuehrung-pruefen.mjs` → **62 grün, 0 rot** (echte Dateien, nachgebautes DOM):
- **Z** Sprungziel bei ETW, EFH und MFH, mit und ohne Ausblendung durch den Detailgrad. Ziel ist die Liste, nie
  `#zb_soll_qm`. Detailgrad nur flüchtig. MFH öffnet die Wohnung mit Luft heute. 'erh' ohne Vorbelegung.
- **K** Entwurf gleich den Kernwerten (vier Fälle Kappung und Vergleichsmiete, Beispiel 700 € auf 840 € bei 20 %).
- **S** Nichts ohne Übernehmen: Liste leer, kein Speichern, Entwurf nicht im Objekt. Verwerfen räumt weg. Übernehmen
  schreibt genau einen Eintrag und speichert einmal.
- **D** Datum-Regel mit Beispielen, Stand 04.12.2026:
  - letzte Erhöhung 01.10.2025 → 01.03.2027
  - letzte Erhöhung 15.03.2026 → 01.06.2027
  - Erhöhung in der Liste 01.01.2026 → 01.04.2027
  - eine Umlage nach § 559 setzt keine Sperre, Mietbeginn 2019 → 01.03.2027
  - Mietbeginn 01.06.2026 → 01.09.2027
  - ohne Angaben → 01.03.2027 mit „nicht geprüft“
  - eingetragene künftige Erhöhung → kein zweiter Vorschlag
  - Kern: Zugang 20.12.2026 → 01.03.2027
- **T** Texte ohne „–“ und „;“, Hinweis „keine Rechtsberatung“, `partner-kunden.js` reicht die Optionen durch, Buster.

Gegenprobe: Mit dem alten `jahresabgleich.js` bricht der Prüfer ab bzw. wird rot.

Ebenfalls grün: `mietpotenzial-pruefen` (320/320), `steuerjahr-pruefen` (43), `jahresbuch-pruefen` (68),
`mieterhoehung-termine-pruefen` (50), `buster-ebenen-pruefen` (SAUBER).
`jahresabgleich-pruefen` 178/179: Das eine Rot („Buster ab v3430 für object-actions.js“) ist auf origin/staging schon vorher
rot und gehört nicht zu diesem Paket. Zwei seiner Prüfpunkte habe ich an die neue Führung angepasst (Buster mit
Paketnamen, Entwurf statt aufgeklapptem details).

## 5 · Stand

Staging: siehe Commits `mhf-1` bis `mhf-1e`. Gemessen im Browser nach dem Ausrollen:

| Fall | Ergebnis |
|---|---|
| ETW Experte (Zielbild aus) | Reiter Miete, Entwurf sichtbar, Oberkante 371 px (Bild 2) |
| ETW Einsteiger | Karte eingeblendet, Merker bleibt 3, Entwurf sichtbar, Hinweis „eingeblendet“ (Bild 3) |
| MFH | Fenster Einheiten mit Wohnung 6 (die einzige mit Luft heute), Entwurf 655 € → 679,32 €, wirksam ab 01.03.2027, Sperrfrist ab Mietbeginn |
| MFH „Erhöhung eintragen“ | leerer Entwurf in der Wohnung, nach der Rolle im Fenster sichtbar (Bild 4) |

Testobjekte Demostraße 5 und Musterpark 21: vorher und nachher Version und md5 gleich (273 / 55). Sicherung auf Staging:
`/root/backups/mhf-testobjekte-20261204-1253.tsv.gz`.

**Prod (04.12.2026):** Vorher geprüft, dass kein Rollout läuft und der Arbeitsbaum sauber ist. Haupt-DB gesichert und
angesehen: `/root/backups/haupt-20261204-1324-vor-mhf.sql.gz`, 7,4 MB, Kopf „PostgreSQL database dump“. Die Code-Commits
`mhf-1` bis `mhf-1e` wurden per cherry-pick in einer eigenen Arbeitskopie auf origin/main gelegt (main `20407acf1`), die
Dateien sind gleich denen auf Staging, die Prüfer dort grün. Danach Frontend-Pull auf dem Server. Nachgemessen nur durch
Laden der Seite auf beiden Adressen (app.dealpilot.immo und die Zweitadresse): Buster `jahresabgleich.js?v=mh-fuehrung-1c`,
`mieterhoehungen.js?v=mh-fuehrung-1a`, `partner-kunden.js?v=mh-fuehrung-1`, die ausgelieferten Dateien tragen die neuen
VERSION-Marken. Kein Objekt wurde geöffnet oder gespeichert.

## 6 · Hinweis für Marcel

Der Knopf „Mieterhöhung vorbereiten“ bringt dich jetzt direkt zur Liste der Mieterhöhungen im Reiter Miete. Dort steht ein
gelb gerahmter Vorschlag mit deiner heutigen Miete, der zulässigen Miete und dem frühesten Datum. Darunter stehen drei
Schritte: Schreiben an den Mieter, Zustimmung abwarten, dann mit dem Datum eintragen, ab dem die neue Miete gilt. Erst
„Übernehmen“ speichert. „Verwerfen“ lässt alles, wie es war.

Bei deinem Objekt fehlen letzte Erhöhung und Mietbeginn. Der Vorschlag sagt dann „Sperrfrist nicht geprüft“. Trag oben in
der Karte Mietvertrag den Mietbeginn oder die letzte Erhöhung ein, dann stimmt auch das Datum.
