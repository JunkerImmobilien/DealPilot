# start-wahl-1 · Start fragt nach dem Dateiwählen, kein QuickBoarding unter dem Start, Landing ohne Kästchen

Stand 04.12.2026, nur Staging. Commit `a238969e3` (Zweig staging, auf 116.203.214.11 per `git pull --ff-only`).

## 1 · Startseite „Womit willst du starten?“: Dateien wählen oder hineinziehen

**Heutiger Weg (gemessen, `frontend/js/startbereich.js` v5660):** Drop oder „Dateien auswählen“ rief
`dateienNehmen()` → `newObj()` ohne Argument. Die Hülle aus `nutzung-anlegen.js` fragte dann nur
„Vermieten / Selbst nutzen“ (und nur mit Vorschau `eigennutzer`), danach öffnete
`ObjectActions.openImport` (= `openCombinedImport`, object-actions.js) und bekam die Dateien über
`#oabi-input`. Ein Quick-Check war von dort nicht erreichbar.

**Neu:** Nach dem Wählen oder Hineinziehen erscheint das Fenster „Was hast du vor?“ (Obsidian-Karte wie
`nutzung-anlegen.js`, Gold nur als Akzent über Whitelabel-Tokens, schließt nur per × oder Esc, Klick
daneben schließt nicht, nachgemessen). Zwei Fragen, „Weiter“ erst, wenn beide beantwortet sind:

| Wahl | Weg (alles vorhanden, nichts neu gelesen oder gerechnet) |
|---|---|
| Vermieten + Komplettes Objekt | `newObj({ohneAuswahl:true})` → `ObjectActions.openImport(null, {})` → Dateien in `#oabi-input` |
| Selbst nutzen + Komplettes Objekt | wie oben, danach `DpNutzungAnlegen.setzen('eigen')` (setzt `_nutzung` und ruft `DpEigApp.nutzung`). Nur mit Vorschau `eigennutzer` (`DpVorschau.frei('eigennutzer')`), sonst ausgegraut mit Satz |
| Vermieten + Nur Quick-Check | `sbActionsAction('quickcheck')`, dann dieselbe Nachricht wie der Knopf „Exposé/Marktbericht“ im Boarding (`{source:'dp-qc', type:'qc-import-pdf'}` → qc-bridge.js `_handleImportPdf` → `openImport(…, {target:'qc'})`), Werte gehen als `qc-import-result` in die Felder |
| Selbst nutzen + Nur Quick-Check | ausgegraut mit Satz: den Eigennutzer-Umschalter im Quick-Check gibt es seit v5150qq6 nicht mehr. Für das Zuhause wird das Objekt angelegt (Haus-Score, Leistbarkeit) |

Dateien bleiben erhalten wie bisher: im Import-Fenster steht „Original aufbewahren“ (Ablage), im
Quick-Check wandern sie beim Speichern als Objekt in die Ablage (object-actions.js v4860).
`qc-bridge.js` (Nicht anfassen) ist unverändert, die Nachricht geht nur an seinen vorhandenen Empfänger.

## 2 · QuickBoarding unter der Startseite

**Ursache (gemessen):** Quick Boarding offen, dann Aktionen › Start. `DealPilotAnsichten.abraeumen('start')`
setzt `#s-quick` inline auf `display:none`, aber `css/style.css:21348` (V63.76) gewinnt:

```
body.qc-standalone-active #s-quick { display: block !important; }
```

Der Quick-Check-Modus blieb an, `#s-quick` stand mit dem iframe `qc-v17-frame` (2.304 px hoch) direkt
unter dem Start (Start endete bei 1.015 px, `#s-quick` begann bei 1.025 px).

**Absicht dahinter:** keine. Das Boarding war nie als Teil des Starts gedacht. Zwei Absichten trafen sich:
- `style.css` V63.76: „Standalone-Section sichtbar wenn body-Klasse gesetzt ist“, für den Quick-Check-Modus.
- `auth.js:503` V225: „Quick-Check automatisch öffnen nach erfolgreicher Anmeldung“.
- `startbereich.js` wollte den Fall ausschließen („Quick-Check-Modus, Cockpit oder Tabelle schon offen?
  Dann nicht dazwischen“), prüfte aber `.sec.qc-standalone-active, body.qc-mode, html.qc-mode`. Keiner
  dieser Selektoren trifft, die Klasse heißt `qc-standalone-active` und sitzt am `body`.

**Behebung:** Der Start verlässt beim Öffnen den Quick-Check-Modus (`exitQuickCheckMode()`), wie es
`partner-kunden.js` und `marktbericht-view.js` beim Öffnen ihres Arbeitsbereichs schon tun. Die
Startprüfung fragt die echte Klasse ab. Quick Boarding bleibt über Menü, Karte und alle bisherigen Wege
erreichbar.

## 3 · Kästchen unten links auf der Staging-Landing

**Herkunft:** `.ci-leiste` „Ideen-Demo (nur Staging)“ mit vier Häkchen, erzeugt von
`frontend/landing/checks-ideen.js` (landing-checks-ideen-1, Marcel 02.12.2026 „ideen möchte ich sehen als
demo“), eingebunden in `landing/index.html` und `landing/haus-check.html`. Das Skript läuft nur auf
staging/localhost. **Auf Prod nicht vorhanden** (`dealpilot.immo` und `/haus-check.html`: 0 Treffer, main
bindet das Skript nicht ein). Nicht `#dp-kv-panel` oder `.dpl-schalter`.

**Behebung:** Nur die Leiste fällt weg, sie erscheint nur noch mit `?ideen=` in der Adresse. Die Ideen selbst
bleiben, wie im Browser gemerkt (Entscheidung über die Ideen steht weiter aus, wissen/2026-12-02.md).

## Änderungen

- `frontend/js/startbereich.js:128-295` Fenster `wahl()`, `alsObjekt()`, `alsQuickCheck()`, `inImport()`, neues `dateienNehmen()`
- `frontend/js/startbereich.js:336-341` Quick-Check-Modus beim Öffnen des Starts verlassen
- `frontend/js/startbereich.js:377` Startprüfung auf `body.qc-standalone-active`
- `frontend/js/startbereich.js:112` Satz in der Ablagefläche nennt die Frage danach
- `frontend/js/nutzung-anlegen.js:134` `DpNutzungAnlegen.setzen` nach außen
- `frontend/index.html:4855` Buster `start-wahl-1` (beide Skripte, nur dieses Dokument lädt sie)
- `frontend/landing/checks-ideen.js:110-114` Leiste nur mit `?ideen=`
- `frontend/landing/index.html:763`, `frontend/landing/haus-check.html:493` Buster `start-wahl-1`
- `frontend/landing/sitemap.xml` lastmod der beiden Seiten (sitemap-lastmod.mjs)

## Prüfer

buster-ebenen-pruefen SAUBER · vorschau-pruefen SAUBER (8 Funktionen, Gegenprobe 16/16) ·
landing-schema-pruefen 39 Adressen sauber · sitemap-lastmod 2 Adressen nachgezogen · `node --check` alle drei Skripte.

## Nachweis auf Staging (Chrome, angemeldet)

Das Browserfenster ließ sich nicht verkleinern (maximiert, 2.133 CSS-px breit). Breit gemessen im Fenster,
390 px in einem iframe derselben App (innerWidth 390) im selben Tab.

- Quick Boarding offen, dann Start: `qc-standalone-active` aus, `#s-quick` display none, kein sichtbares
  iframe, Seite 1.050 px. Bei 390 px nach ganz unten gescrollt: kein Bereich unter dem Start, keine
  waagrechte Scrollbreite (392 = Breite). → `01-start-gescrollt-ohne-quickboarding-breit.jpg`, `05-start-390-gescrollt-ohne-quickboarding.png`
- Testdatei hineingezogen → Fenster, Klick daneben schließt nicht, Esc schließt. „Selbst nutzen“ graut
  „Nur Quick-Check“ mit Satz aus. → `02-fenster-selbst-nutzen-objekt-breit.jpg`, `06-fenster-390-selbst-nutzen-quickcheck-aus.png`
- Selbst nutzen + Objekt: neues Objekt `ee67d3a9-…`, `_nutzung = eigen` (auch in der DB), Reiterleiste
  des Eigennutzers, Import-Fenster mit der Datei und den ausgelesenen Werten, „Original aufbewahren“
  sichtbar. → `03-eigennutzer-objekt-import-offen-breit.jpg`
- Vermieten + Quick-Check: Boarding offen, Import im Quick-Check-Modus mit der Datei, nach „Ausgewählte
  übernehmen“ stehen Straße, PLZ, Ort, Kaufpreis, Wohnfläche und Baujahr im Boarding, kein neues Objekt.
  → `04-vermieten-quickcheck-werte-im-boarding-breit.jpg`
- Landing staging: 0 × `.ci-leiste` auf `/` und `/haus-check.html`. → `07-landing-staging-ohne-kaestchen.jpg`

**Testobjekt:** Nicht endgültig gelöscht (Regel „Verloren statt löschen“), sondern auf Verloren gesetzt
(`_deal_lost: true` per API nachgelesen): Staging, `ee67d3a9-d8ec-4dea-87c1-dcff6d1d7e22`, Musterweg 1,
12345 Musterstadt, selbst genutzt. Marcel löscht es mit einem Klick. Der Quick-Check-Weg legt kein Objekt an.

## Offen

- Die Hinweise „Marktbericht fertig“ liegen am Handy über dem Fenster (eigene Ebene der Hinweise, vorher schon so).
- Kein Prod-Rollout (Auftrag). Prod hat den Start v5660 bereits, also auch das QuickBoarding darunter.

## Nachtrag start-wahl-1a · Gegenrichtung: Quick Boarding unter dem offenen Start

**Befund (eines anderen Agenten, nachgemessen):** Start offen, dann Quick Boarding über das Menü
(`sbActionsAction('quickcheck')`) oder direkt `enterQuickCheckMode()`. Der Start blieb offen (986 px hoch),
`#s-quick` stand ab 1.045 px darunter. Über die Karte „Quick Boarding“ im Start und über den Weg
„Vermieten + Nur Quick-Check“ trat es nicht auf, weil beide den Start vorher selbst schließen.

**Ursache:** `enterQuickCheckMode()` (ui.js) geht nicht durch das Register `DealPilotAnsichten`, also
ruft niemand den Schließer des Starts. Es setzt nur `body.qc-standalone-active`.

**Behebung:** `frontend/js/startbereich.js:360-371`: der Start beobachtet die Klasse am body
(MutationObserver) und schließt sich, sobald der Quick-Check-Modus angeht. Beobachtet wird die Klasse, nicht
die Funktion, weil `sidebar-collapse.js` `enterQuickCheckMode` umhüllt. Buster `start-wahl-1a`
(`frontend/index.html:4855`). Commit `55c70f555`, nach Rebase auf qc-fix-1 (`cba837169`), nur der eigene
Abschnitt von `index.html` gestaged (dort lag eine fremde, ungesicherte Änderung an `potenzial.js`).

**Nachweis (Staging, breit 2.133 px und 390 px im iframe derselben App), alle fünf Wechsel je Breite:**

| Wechsel | Start | Quick-Check-Modus | #s-quick |
|---|---|---|---|
| Start → Menü Quick Boarding | zu | an | oben (59 bzw. 71 px) |
| Quick Boarding → Start | offen | aus | display none |
| Start → enterQuickCheckMode() | zu | an | oben |
| Quick Boarding → Start öffnen | offen | aus | display none |
| Start → Karte Quick Boarding | zu | an | oben |
| 390 px: Datei → Vermieten + Nur Quick-Check | zu | an | oben, Import offen |

Bilder: `08-start-dann-quickboarding-breit-start-weg.jpg`, `09-start-dann-quickboarding-390-start-weg.png`.
Kein neues Testobjekt entstanden (Objektkennung blieb leer). buster-ebenen und vorschau-pruefen SAUBER.
