# Lagefeld und Cockpit-Symbol am Handy (v5880, 03.12.2026)

Commits: `8c179ee39` (Code), `fc75ba6eb` (index.html: Buster und Beschriftung). Staging ausgerollt, mb-backend neu gebaut. Nicht auf Prod.

## A) Lagefeld (Befund 4 der Testreihe B)

**Befund.** Frankfurt staffelt den Liegenschaftszins nach Lage. Register `lzs-he-2026.json`, MFH reine Wohnnutzung:
sehr gut 2,8 %, gehoben 3,0 %, mittel 2,9 %, einfach / sehr einfach 4,3 % (Zweige `mfh_lage_*`). EZFH und WE
unvermietet: zentral, sehr gut / gehoben, mittel / einfach. Ohne Lage fragte die Zweigwahl
(`lib/zweigwahl.js:484`) nach der Lagestufe, der Bericht rechnete § 256 BewG (4,5 %, Stufe D).

**Ursache.** `ReportOrchestrator` gab `ref.lage` an Zins, Sachwertfaktor, ETW-Zins und Angebotsabschlag weiter,
aber `ref` hatte kein Feld `lage`, und der Mapper setzte es nie.

**Änderung (nichts neu gebaut, das vorhandene Feld `vgf_wohnlage` verdrahtet):**
- `DealPilotObjectMapper.js` (nach `vgf_wohnlage`): `lage` aus `lage` bzw. `vgf_wohnlage`.
- `ReportOrchestrator.js` (ref, nach `vgf_wohnlage`): `lage: input.lage || input.vgf_wohnlage`.
- `routes/api.js` `POST /wertparameter/zinssatz`: nimmt die Lage mit (`m.lage`) und liefert `wohnlage`
  `{ noetig, gewaehlt, stufen: [{wert, text}] }`, Text lesbar aus dem Register.
- `vgf-merkmale.js`: zweite Quelle für das Feld (Ereignis `dp:zins-abruf`). Das Feld erscheint nur, wo der Zins
  oder der Vergleichsfaktor nach Lage staffelt, und ist nur rot umrandet, wenn die Angabe fehlt. Platzhalter
  „keine Angabe“ (vorher mit Gedankenstrich).
- `objekt-reiter.js`: Lage geht in die Auskunft, die Zeile Liegenschaftszins sagt „Wohnlage fehlt“ mit Knopf
  „Wohnlage angeben“ bzw. nennt die gewählte Stufe. `vgf_wohnlage` löst die Automatik neu aus.
- `index.html`: Beschriftung neutral „Wohnlage“, Tooltip ohne Ausschuss- und Ortsnamen.
- Kein Gebiet im Register staffelt Zins und Vergleichsfaktor zugleich nach Lage (gemessen: Zins-Lage in 21 AGS,
  Vergleichsfaktor-Wohnlage unter drei AGS (08335043, 08421000, 09161)), ein Feld reicht deshalb.

**Nachweis.**
- `wertermittlung-pruefen` RC 0, neu B73 (9 Punkte: Rückfrage ohne Lage, vier Stufen mit Sollwert, „sehr gut“
  mit Leerzeichen, unbekannte Lage ohne Raten, Mapper). `objekt-mapper-pruefen`, `prompt-lecks-pruefen`,
  `buster-ebenen-pruefen` sauber.
- Staging, `/wertparameter/zinssatz`, Frankfurt MFH 60316: ohne Lage 4,5 % Stufe D mit `noetig: true`,
  mittel 2,9 % A, sehr gut 2,8 % A, einfach 4,3 % A.
- Staging, Rechenkern des Berichts im mb-backend-Container (`ReportOrchestrator.generate`, `nurWertBasis`,
  `ohneAblage`, kein Kontingent, keine Ablage), Berger Straße 100 (Muster), MFH 600 m²:
  ohne Wohnlage `ref.lage` null, 4,5 % D, Hinweis „die Lage fehlt“; Wohnlage mittel `ref.lage` mittel, 2,9 % A;
  sehr gut 2,8 % A, Hinweis entfällt.
- Feld in der App: Auswahl „keine Angabe / einfach / sehr einfach / sehr gut / gehoben / mittel“, roter Rand
  nur ohne Angabe, ohne Staffel wieder ausgeblendet.

**Offen.**
- Kein voller Stufe-3-Bericht über die App gezogen (Kontingent des Demo-Kontos), der Kern ist oben im Container
  nachgewiesen. Abnahme in der App: Frankfurter MFH, Wohnlage wählen, Stufe 3.
- Frankfurter Mietspiegel: er staffelt nach Lage-Kategorie 1 bis 10 (Wohnlagenkarte), eine andere Skala als der
  Zins. `mietanker_kontext.js` gibt keine Lage weiter. Das Wort „mittel“ dort einzusetzen wäre geraten, deshalb
  nicht verdrahtet. Braucht ein eigenes Feld (Lage-Kategorie) oder die Zuordnung aus der Wohnlagenkarte.
- Reihenfolge der Stufen im Feld folgt dem Register (einfach zuerst), schöner wäre sehr gut bis einfach.

## B) Handy 390 px, Objekt-Cockpit: Gold ohne Symbol

**Befund (gemessen in der Messkabine, iPhone 14, Westerfeldstr. 146, gewonnen).** Die aktive Reiterkachel
`nav.tabs .tab.dp-tab-cockpit.active` ist eine Goldfläche (Runway-Verlauf), unter 641 px ohne Text
(`.tab-lbl` display none). Das Kompass-Symbol hat `stroke="currentColor"`, die Farbe war dunkel (`#1a1712`), der
Strich aber `rgb(201,168,76)`: Gold auf Gold.

**Ursache.** `layout-varianten.css`: `html[data-dp-layout][data-dp-layout] body:has(#sb-user) nav.tabs .tab svg,
… svg *` setzt `stroke: var(--wl-c9a84c, #C9A84C) !important` für alle Reiter-Symbole.

**Änderung.** `objekt-cockpit.js` `stil()`: für die aktive Cockpit-Kachel `svg` und `svg *` dieselbe Selektorkette
plus Klasse mit `stroke: currentColor !important`. Keine neue Goldangabe, die Fläche bleibt Whitelabel.

**Nachweis.** Strich danach `rgb(26,23,18)`. Bilder: `handy-cockpit-2026-12-03/vorher-390.png`,
`vorher-reiterleiste.png`, `nachher-390.png`.

**Andere Deutungen.** Die nicht aktive Cockpit-Kachel (Gold 28 % mit Goldsymbol) ist lesbar und blieb.
Auch der Desktop hatte denselben Goldstrich auf der aktiven Kachel, dort stand aber der Text daneben. Die
Korrektur gilt für beide.
