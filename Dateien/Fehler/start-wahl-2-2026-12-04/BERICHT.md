# start-wahl-2 · Fenster „Was hast du vor?“ im DealPilot-Look, kein „verwalten“ im Quick-Check, Dokumente in die Ablage, Marktpreisindikation vorausgewählt

Stand 04.12.2026, nur Staging (116.203.214.11, `git pull --ff-only`). Commits `f5a32415f` (start-wahl-2),
`add4da04d` (2a), `345000bc2` (2b), `0dca6679b` (2c). Nicht auf Prod.

## 1 · Fenster nach dem Dateiwählen auf der Startseite

**Vorher (gemessen, Bild `vorher-1-wahl-1280.jpg`):** dunkle Karte (#0E0D0B) mit vier gleich aussehenden
Rahmenknöpfen, keine Auswahlmarke, „Weiter“ wirkte golden und aktiv, obwohl `disabled`. Sah nicht nach Auswahl aus
und nicht wie die übrigen Fenster der App.

**Nachher (`frontend/js/startbereich.js:148-330`, `wahl()` ab Z. 225):** Gestaltung der App-Fenster
(`modal-boarding-skin.js`, Boarding-Look): Obsidian-Markenleiste mit Logo, „PRE-FLIGHT · START“ und Schließen-Kreuz,
goldener Kopf „Was hast du vor?“ mit Dateinamen, helle Fläche (#FDFCFA).
- Schrittanzeige „1 Nutzung · 2 Ziel“, erledigte Schritte mit Haken, der aktuelle mit Goldring.
- Vier Auswahlkarten (`role=radio`, `aria-checked`): Symbol, Titel, Satz, Auswahlkreis oben rechts. Gewählt: Goldrand,
  heller Goldton, Symbol auf Obsidian, gefüllter Haken. Hover hebt die Karte an, Fokus mit Goldring.
- Gesperrt (Selbst nutzen ohne Vorschau `eigennutzer`, Quick-Check bei Selbst nutzen): gestrichelt, blass, der Grund
  steht IN der Karte.
- Fuß: Stand in einem Satz („Wähle zuerst, wofür das Objekt ist.“ … „Vermieten, nur Quick-Check.“), „Weiter →“
  Obsidian mit Goldschrift, grau, bis beide Fragen beantwortet sind.
- Gold nur über `var(--wl-…)`, Schließen nur per × oder Esc (Klick daneben gemessen: Fenster bleibt).
- Wege danach unverändert (start-wahl-1).

**Gemessen:** 1280 px Karte 640 × 597 px, zwei Spalten. 390 px (Messkabine iPhone 14): Karte 368 × 717 px im 757 px
hohen Fenster, eine Spalte, kein Überlauf (`scrollWidth` 387 = Breite). Weiter disabled bis beide gewählt.

## 2 · „verwalten“ unten beim Einlesen für den Quick-Check

**Befund:** Im Einlese-Fenster (`openCombinedImport`, object-actions.js) steht unten „Original aufbewahren“ mit der
Belegung der Ablage und dem Link „verwalten“ (`DpAblage.belegungHtml`, v4910). Im Quick-Check gibt es noch kein
Objekt, dessen Ablage man verwalten könnte (die Dateien wandern erst beim Speichern als Objekt hinein). Ohne Reiter
Ablage führte der Link nach Einstellungen › Dokumente. Hatte die App im Hintergrund ein Objekt offen, baute
`ablage-explorer.js` sogar die Reiter Ablage/Speicherort dieses fremden Objekts ins Quick-Check-Fenster.

**Behebung:** Das Fenster trägt im Quick-Check `data-ziel="qc"` (`object-actions.js:3090-3094`). Dort steht die
Belegung ohne „verwalten“ (`object-actions.js:3117`, `ohneLink: _qcMode`), und `ablage-explorer.js:222` baut keine
Reiter ein. In der Objekt-Ablage bleibt alles wie es war (nachgemessen: Reiter und „verwalten“ da).

**Gemessen (390 px, Start › Vermieten + Nur Quick-Check):** `data-ziel=qc`, keine `.dpx-reiter`, kein
`[data-ab-verwalten]`, „Original aufbewahren“ mit Belegung bleibt.

## 3 · „Dokumente“ öffnet die Einstellungen

**Befund (gemessen):** In Menü und Seitenleiste gibt es keinen Eintrag „Dokumente“. Der einzige Weg von außen nach
Einstellungen › Dokumente ist „verwalten“ an der Belegung (`dateiablage.js:86`, `showSettings('dokumente')`), zu
sehen in der Karte „Meine Dokumente“ der Pilot-Analyse und (Punkt 2) im Quick-Check-Einlesen. Dazu der Reiter
„Dokumente“ in den Einstellungen selbst (Liste je Objekt, ohne Ordnerverwaltung).

**Behebung (nichts neu gebaut, vorhandenes Fenster v5660/v5760):**
- `DpAblageExplorer.oeffnen()` (`ablage-explorer.js:343-366`): öffnet mit offenem Objekt „Belege, Unterlagen &
  Rechnungen“ (`DpEingang.oeffnen`) direkt im Reiter Ablage (Ordnerbaum, Neuer Ordner, Verschieben, Umbenennen).
- „verwalten“ an der Belegung geht mit offenem Objekt dorthin (`dateiablage.js:78-79`), ohne Objekt (Konto) weiter
  nach Einstellungen › Dokumente, dort stehen alle Objekte.
- Einstellungen › Dokumente: mit offenem Objekt oben ein Satz und der Knopf „Ablage mit Ordnern öffnen“
  (`dateiablage.js:372-376`), der die Einstellungen schließt und das Fenster öffnet (`dateiablage.js:99-105`).

**Eigene Fehler, im Browser gefunden und behoben:**
- 2b: der Knopf rief `obj()` auf, in `vZeichnen` ist `obj` aber eine lokale Liste (`var obj = {}`). TypeError, die
  Einstellungen zeigten nur „Ablage wird geladen …“. Jetzt `window._currentObjKey`.
- 2c: das Einstellungsfenster hält Klicks in der Blasenphase an (gemessen: Dokument-Listener 0 Treffer, Capture 1),
  der Knopf reagierte nicht. Eigener Capture-Listener.

**Gemessen (1280 px, Testobjekt):** „verwalten“ öffnet das Fenster im Reiter Ablage, Einstellungen bleiben zu. Knopf
in Einstellungen › Dokumente: Einstellungen zu, Fenster im Reiter Ablage.

## 4 · Marktpreisindikation im Quick-Check vorausgewählt

**Befund:** Die Datenaufnahme des Quick-Checks hat die Kachel „DealPilot“ (Marktbewertung, Quelle `dpmb`), die nur
per Klick angehakt wurde. Abgerufen wird beim Knopf „Abrufen“ (`DealPilotMBQc.run`,
`/marktbericht/reports/from-dealpilot` mit `fast`), abgerechnet Stufe 1 = Kontingent `mpi`
(`aiCreditsService.STUFE_ART`). Der Hinweis daneben sagte „1 Bewertung“, ohne Rest.

**Neu:**
- Einstellung „Marktpreisindikation im Quick-Check automatisch abrufen“ in Einstellungen › Darstellung, Abschnitt
  Quick-Check (`settings.js:994-1009`, Schalter `settings.js:3746`). Merker `dp_qc_mpi_auto`, fehlt = an (Vorgabe AN),
  „0“ = aus. Am Konto über `vorgaben-sync.js:52` (user_settings `browser_vorgaben`, keine Migration).
- Quick-Check (`quickcheck-app.html:7289-7310`): beim Laden und nach „Neuer Vorgang“ liest er `/ai/credits`. Rest ≥ 1:
  Kachel angehakt (über `change`, damit Zähler „aktiv“ mitzählt), Hinweis „Vorausgewählt laut Einstellungen. Beim
  Abrufen wird 1 Marktpreisindikation (noch N) aus deinem Kontingent verbraucht.“ Rest 0: nicht angehakt, Hinweis
  „Marktpreisindikation nicht vorausgewählt: dein Kontingent ist aufgebraucht.“ Kontingent nicht lesbar: nichts
  vorausgewählt. Einstellung aus: nichts vorausgewählt, kein Hinweis.
- Abgerufen und abgerechnet wird weiter nur mit „Abrufen“. Kein Abruf ausgelöst.
- 2a: der Hinweis in der Pille brach je `<b>` in Spalten und lief am Handy rechts hinaus. Jetzt ein Textblock
  (`quickcheck-app.html:8642-8644`).

**Gemessen:** 390 px: Kachel angehakt, „1 aktiv“, Hinweis mit „(noch 13)“, Hinweis endet bei 294 px in der Pille
(309 px). Einstellung aus: Kachel nicht angehakt, Hinweis aus, „0 aktiv“. Danach wieder an.
**Abnahmepunkt:** der Fall „Kontingent leer“ ist nur aus dem Code geprüft, im Konto lagen 13.

## Buster

`index.html`: startbereich, object-actions, ablage-explorer, settings, vorgaben-sync auf `start-wahl-2`,
dateiablage `start-wahl-2b`, qc-bridge `start-wahl-2a`. `IFRAME_SRC` in `qc-bridge.js` `start-wahl-2a`
(qcpm-Overlay unberührt). Diese Dateien lädt nur `index.html`.

## Prüfer

buster-ebenen-pruefen SAUBER · vorschau-pruefen SAUBER (8 Funktionen, Gegenprobe 16/16) · score-ketten-pruefen
alle fünf Stellen gleich (216 Punkte) · gold-audit auf Staging unter der Basislinie (keine Datei gestiegen) ·
`node --check` aller Skripte, Skriptblöcke von quickcheck-app.html geparst.

## Nebenbefund

Der Browser hielt `index.html` aus dem HTTP-Cache (`transferSize 0`, alte Buster `dateiablage.js?v=v5760`), obwohl
der Server die neue Fassung lieferte. Erst eine Adresse mit Parameter lud neu. Wer auf Staging nachsieht, lädt am
besten mit `?x=1`.

## Testobjekt

`2026-1299` „Teststraße 1, Musterstadt“ (erfunden), angelegt für Punkt 3, danach auf Verloren gesetzt.

## Bilder (`Dateien/Fehler/start-wahl-2-2026-12-04/`)

- `vorher-1-wahl-1280.jpg`
- `nachher-1-wahl-1280-leer.jpg`, `nachher-1-wahl-1280-gewaehlt.png`, `nachher-1-wahl-1280-gesperrt.png`, `nachher-1-wahl-390.jpg`
- `nachher-2-qc-einlesen-390.jpg`
- `nachher-3-verwalten-oeffnet-ablage-1280.jpg`, `nachher-3-einstellungen-dokumente-1280.jpg`, `nachher-3-knopf-oeffnet-ablage-1280.jpg`
- `nachher-4-qc-vorauswahl-390.png`, `nachher-4-einstellung-390.png`

Ein Vorher-Bild zu Punkt 2 bis 4 fehlt: die Stände waren schon ausgerollt, als gemessen wurde. Der Vorher-Zustand ist
aus dem Code belegt (Zeilen oben).
