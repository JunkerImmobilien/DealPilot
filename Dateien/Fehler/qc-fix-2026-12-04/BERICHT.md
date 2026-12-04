# qc-fix-1 · Kein Reiter Objekt unter dem Quick-Check, Zustand ohne Angabe ausgeblendet

Auftrag Marcel 04.12.2026: „Im Quick-Check habe ich das Problem, dass unter dem Quick-Check auf einmal der Tab Objekt
anfängt. Der wird nicht richtig angezeigt. Und wir können im Quick-Check auch ohne Zustand ‚keine Angabe‘ machen. Dann
sollte er unten auch nicht mit Zustand und Modernisierung angezeigt werden. Dann entfällt das halt.“

Staging `cba837169`, Prod `d2ba7e76d` (Prod-Variante, nur dieser Fix, ohne qc-score-1 und start-wahl-1).

## 1 · Reiter Objekt unter dem Quick-Check

**Befund (gemessen):** Es trifft nur **selbst genutzte Objekte** (Eigennutzer-Modus, `body.eig-obj`). Mit einem
vermieteten Objekt war unter dem Quick-Check nichts, auf Prod und auf Staging (alle `.sec` außer `#s-quick` aus).

Mit einem selbst genutzten Objekt auf Staging, Quick-Check offen: sichtbar waren `nav.tabs.eig-tabs` (Reiterleiste
Überblick, Haus, Preis und Wert … oben), `#s-quick`, darunter `#eig-panel` (Auswertung „Selbst genutzt · Übersicht“)
und, sobald der Reiter „Haus“ gewählt ist (`data-eig-sec="s0"`), der ganze **Reiter Objekt `#s0`** („Objekt & Fotos“,
4.599 px). Bei 390 px dasselbe.

**Ursache:** `js/eigennutzer-app.js` spritzt eigenes CSS ein (`#eig-css`):

```
body.eig-obj[data-eig-sec="s0"] #s0, … #s1, … #s3 {display:block!important}
body.eig-obj nav.tabs.eig-tabs {display:flex!important}
body.eig-obj #eig-panel {display:block!important}
```

`enterQuickCheckMode()` (ui.js) nimmt allen Reitern `.active` und `style.css` blendet im Quick-Check `nav.tabs` aus
(`body.qc-standalone-active nav.tabs`, 0,1,2). Die Regeln des Eigennutzers kennen den Quick-Check-Modus nicht, haben
höhere Spezifität und `!important`, und gewinnen. Nicht durch start-wahl-1 oder qc-score-1 entstanden:
`eigennutzer-app.js` ist auf main und staging gleich (v5650f).

**Prod:** Dasselbe CSS liegt auf Prod. Nachgewiesen ohne Speichern: im Quick-Check `eig-obj` und `data-eig-sec=s0`
nur im DOM gesetzt, sichtbar wurden `eig-tabs`, `#eig-panel`, `#s0`. Marcels Konto hat auf Prod keine selbst genutzten
Objekte (Vorschau `eigennutzer`), es trifft dort jeden mit dieser Vorschau.

**Behebung (Ursache, nicht verdeckt):** Die drei Freigaben gelten nur noch außerhalb des Quick-Check-Modus
(`body.eig-obj:not(.qc-standalone-active)`), `frontend/js/eigennutzer-app.js:54-56, 76, 77`. Nach dem Verlassen des
Quick-Checks ist alles wie vorher (gemessen: `eig-tabs`, `#eig-panel`, `#s0` wieder da).

**Nachher:** Staging, selbst genutztes Objekt, Reiter Haus, Quick-Check: nur `#s-quick` sichtbar, keine eigene
Reiterleiste, unter dem Quick-Check 80 px Rand, bei 390 px Seite endet mit „Als Objekt speichern“. Prod: dieselbe
DOM-Probe zeigt nur noch `#s-quick`.

## 2 · Zustand „keine Angabe“

**Gefunden:** Im Ergebnis des Quick-Checks (`quickcheck-app.html`, Abschnitt Bewertung) gibt es genau eine Zeile dazu:
„Zustand und Modernisierung“ bzw. „Restnutzungsdauer x Jahre“ mit „x von 20 Modernisierungspunkte“ und dem Satz
„Angenommen, da kein Zustand angegeben …“. Teilscores, Score-Karte und Seitenleiste führen keinen Zustand.

**Behebung:** Die Zeile entfällt, wenn Zustand leer ist und keine Ableitung je Gewerk (`qc_mod_ableitung`, aus den
Bildern) vorliegt, `frontend/quickcheck-app.html:6110-6114`. Nur Anzeige.

Gemessen (Staging und Prod): keine Angabe → Zeile weg, „gut“ → Zeile da, zurück auf keine Angabe → weg. Score in allen
drei Fällen gleich (Staging 34).

**Wie der Score ohne Zustand rechnet (Kern unverändert):**
- Deal Score (`dealscore.js` `_zustandDeckel`): ohne Angabe keine Grenze, es wird **kein** Zustand angenommen.
- Mietnäherung im Quick-Check (`_qcModPunkte`): ein angenommener Grad gibt keine Punkte mit, Miete wie ohne Zustand.
- **Zu melden:** `DpModernisierung.bestimmen()` nimmt ohne Zustand einen Modernisierungsgrad an (nach Baujahr bzw.
  Energieklasse). Den Satz dazu zeigte bisher genau diese Zeile. Ob die Marktbewertung (Restnutzungsdauer) damit rechnet,
  ist nicht Teil dieses Pakets und nicht geändert; mit der ausgeblendeten Zeile steht die Annahme im Quick-Check nicht
  mehr sichtbar.

## Buster

Staging: `qc-bridge.js?v=qc-fix-1`, `eigennutzer-app.js?v=qc-fix-1` (index.html), `IFRAME_SRC` in qc-bridge.js
`quickcheck-app.html?v=qc-fix-1`. Prod: dieselben Namen, gezogen vom Prod-Stand (v5600g, v5650f, qc-v5600g).
qcpm-Overlay unberührt, nur die Zeile `IFRAME_SRC`.

## Prüfer

buster-ebenen-pruefen SAUBER (Staging und Prod-Arbeitskopie) · score-ketten-pruefen alle fünf Stellen gleich ·
vorschau-pruefen SAUBER (Prod-Arbeitskopie) · `node --check` eigennutzer-app.js, qc-bridge.js · Inline-Skripte von
quickcheck-app.html syntaktisch heil · gold-audit: keine neue Gold-Fundstelle in den Änderungen (die Gesamtausgabe
unter Windows ist rot, weil Basislinie mit `/` und Lauf mit `\` vergleicht, unabhängig von diesem Paket).

## Bilder (nicht committet)

- `01-staging-vorher-breit-reiter-objekt-unter-qc.jpg`
- `02-staging-vorher-390-reiter-objekt-unter-qc.jpg`
- `03-staging-nachher-breit-nichts-unter-qc.jpg`
- `04-staging-nachher-breit-ergebnis-ohne-zustand.jpg`
- `05-staging-nachher-390-nichts-unter-qc.jpg`

Das Browserfenster ließ sich nicht verkleinern (2.133 CSS-px), 390 px in einem iframe der App im selben Tab
(innerWidth 387).

## Nebenbefund (nicht behoben)

Auf Staging liegt der Quick-Check beim Öffnen von der Startseite aus unter dem Start (Start bleibt oben stehen,
`#s-quick` beginnt bei 1.045 px). Das ist der umgekehrte Fall zu start-wahl-1 und gehört dorthin.

Gemessen wurde nur ansehend: Quick-Check-Felder im iframe befüllt, nichts gespeichert. Das selbst genutzte Testobjekt
auf Staging (`ee67d3a9-…`, Verloren) wurde nur geöffnet.
