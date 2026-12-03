# Messkabine 03.12.2026: Darstellung und Texte

Gemessen wurde in `messkabine.html` auf Staging mit dem Demo-Konto, Schreibsperre der Messkabine an. Objekte: Westerfeldstr. 146 (MFH, Bestand) und Musterhof 8 (MFH), dazu der leere Stand. Breiten: 360, 390, 768, 1280 px. Je Reiter liefen `DPM.messe` (Überlauf, raus, verdeckt, Kontrast), ein Textscan (NaN, undefined, null, € €, Kerosin/Liter, falsche Score-Wörter, „–“ und „;“ im Kundentext, Datenquellen, Schrift unter 8,5 px) und ein Abschneide-Scan (`overflow:hidden` mit `scrollWidth`/`scrollHeight` größer als der Kasten, ohne Ellipse).

Sicherung vorher: `/root/backups/obj-demo-voll-vor-messkabine-20261203.tsv.gz` (alle 53 Demo-Objekte) und die Prüfsummen in `obj-demo-vor-messkabine-20261203.tsv`. Danach ist keine Prüfsumme eines bestehenden Objekts verändert. Neu hinzugekommen sind nur die Objekte der parallelen Testreihe B.

Behoben in **v5850 (messkabine-1)**, auf Staging und Prod.

| Ansicht | Gerät | Befund | Stand | Bild |
|---|---|---|---|---|
| Eingangsfenster (Belege, Unterlagen einlesen) | 390 | Der Knopf „Schließen“ lag 80 px links außerhalb des Fensters. Die Fußleiste stand auf `flex-end` und `nowrap` | behoben: unter 640 px steht „Original aufbewahren“ in einer eigenen Zeile (`object-actions.js`) | |
| Eingang › Ablage / Speicherort | alle | Die Markenleiste mit dem Schließen-Kreuz verschwand beim Reiterwechsel | behoben (`ablage-explorer.js`) | |
| Marktbericht-Pille „✓ Marktbericht fertig · Adresse, öffnen“ | 390 | Die Pille brach in drei Zeilen um, das Komma stand allein | behoben: eine Zeile, nur die Adresse wird gekürzt (`mb-auftrag.js`) | |
| Marktbericht-Pille | 390 | Sie lag über dem offenen Handy-Menü (z 9990 gegen 1060) und verdeckte dort „Export“ | behoben: bei offenem Menü ausgeblendet | |
| Reiter Objekt, Raster (MFH) | 390 | Das DS2-Schild lief über das Auswahlfeld „Zustand des Gebäudes“. Bei „Energieklasse“ war es abgeschnitten (26 > 20 px) | behoben: Beschriftung mit Schild oder Pflichtmarke wächst mit (`objektdaten-raster.css`) | |
| Objektkarten, Gestaltung Bordkarte | 1280 | Objektnummer und Investor-Band mit 7,5 px, also unter dem Schriftboden von 8,5 px | behoben: 8,5 px (`layout-varianten.css`) | |
| Bewertung › Wert & Zielbild | alle | „… ohne Finanzierung — aus den Maßnahmen …; Sanierungskosten …“ und „… vom 12.11.2026; die Angaben …“ | behoben: Punkt und Komma (`wert-zielbild.js`) | |
| Einstellungen › Deal Score, Mein Profil, Zugänge | 390 | Gedankenstrich und Semikolon in drei Hinweistexten | behoben (`dealscore2-ui.js`, `einstellungen-schlank.js`, `provider-keys.js`) | |
| Finanzierung › Bankargumente | alle | „LTV: 86,7 %: ✓ Solide“ mit doppeltem Doppelpunkt und Spanne „90–100 %“ | behoben: „LTV: 86,7 % ✓ Solide (bis 90 %)“, Spanne mit „bis“ (`calc.js`) | |
| BMF-Fenster, Schritt 1 | 390 | Interner Name „(V292-Pipeline)“ im Kundentext | behoben (`bmf-modal.js`) | |
| BMF-Fenster, Schritt 1 | 390 | Interner Feldname „Sonstiges (ji_e)“ | **offen**: steht in `bmf-modal-v292.js`, die Datei ist unter „Nicht anfassen“ und das Bearbeiten wurde abgelehnt. Marcel entscheidet, ob die zwei Beschriftungen dort raus dürfen | |
| Marktbericht-Pille | 390 und 1280 | Liegt mittig über dem Inhalt, bis man sie öffnet (z. B. über dem Text in Finanzierung, über Knöpfen der Deal-Aktion) | **offen, Vorschlag**: in die Ecke rücken, ein Schließen-Kreuz geben oder nach 20 s zur kleinen Marke zusammenfalten | `1280-finanzierung-pille.jpg` |
| Seitenleiste Score-Block | 1280 × 800 | Offen 313 px hoch, das Aktionsmenü darüber bleibt rund 90 px mit eigener Scrollleiste, 2 Menüpunkte als „verdeckt“ gemessen | **offen, Vorschlag**: unter 900 px Fensterhöhe zugeklappt starten (die Zuklapp-Funktion aus v5750 gibt es) | `1280-finanzierung-pille.jpg` |
| Raster Objekt (MFH) | 390 | Mit dem Umbruch steht das Auswahlfeld „Zustand“ rund 18 px tiefer als „Standardstufe“ daneben. Beide Auswahlfelder kürzen ihren Wert („Normaler Zus…“, „— keine Anga…“) | **offen, Vorschlag**: Raster unter 420 px einspaltig | |
| DSCR-Hinweis | alle | „⚠ Ausreichend (1,0–1,2)“ mit Bis-Strich | **offen**: steht im Rechenkern `dscr-engine.js` (Backend-Spiegel), nur mit `rechenkerne-spiegeln` zu ändern | |
| Eingang › Ablage | 390 | „Je Datei höchstens 20,0 MB“ gegen „max 100 MB je Datei“ beim Einlesen | **offen**: zwei Grenzen für zwei Wege (Import gegen Ablage)? Prüfen und einheitlich benennen | |
| Einstellungen › Account | 390 | „Ändern“ neben der E-Mail und darunter ein zweiter Knopf „E-Mail ändern“ | offen (Kleinigkeit) | |
| Seitenleiste, Plan-Pille „Partner“ | alle | Kontrast 1,99 (hellgrau auf weiß) | offen (Kleinigkeit) | |
| Alle 9 Reiter, Objekt-Cockpit (7 Unterreiter), Einstellungen (11 Bereiche), Objektlisten Ankauf (34) und Bestand (22) | 360/390/768/1280 | kein Überlauf, nichts außerhalb des Rahmens, kein NaN, undefined oder null, kein „€ €“, kein Kerosin oder Liter, keine falschen Score-Wörter, kein Zensus, ImmobilienScout, Sprengnetter oder PriceHubble im sichtbaren Text | ok | |

Hinweis zum Überlauf bei 768 px: Die Messkabine meldet 1 px. Das ist eine Rundung (`app-wrap` 767,8 px gegen `clientWidth` 767), es gibt keinen echten Scroll (`scrollWidth` 767).

Nicht im Umfang: Starter- und Free-Plan (das Demo-Konto ist Partner), Eigennutzer-Objekt und Pilot-Analyse mit Inhalt (geprüft nur im leeren Stand).
