# Landing-Durchsicht 03.12.2026 · Einheitlichkeit

Auftrag Marcel 03.12.2026: „manchmal ist das alles in der Mitte, manchmal links … nicht ganz so einheitlich. Auch mit dem hell-dunkel Bereich.“

Gemessen auf Staging (staging.dealpilot.immo) im gleich-Origin-iframe bei 1440 und 390 px: je Abschnitt Ausrichtung von
Kicker (.eye), Überschrift, Unterzeile, Knopfreihe (computed text-align bzw. justify-content), Hintergrund hell/dunkel,
padding oben/unten, Schriftgröße der Überschrift. Seiten: Startseite, preise, partner, haus-check, loesungen, methodik.

## Befund Startseite 1440 px

| Abschnitt | Fläche | Abstand | Kopf | h2 |
|---|---|---|---|---|
| hero | dunkel (Video) | – | links (Zweispalter) | 45 |
| n6-band (Ansichten) | dunkel | 26/20 | – | – |
| #dealcheck | dunkel | 72/72 | links (Zweispalter) | 44 |
| #pricing | dunkel | **64/58** | mittig | 50 |
| Laufband | dunkel | – | – | – |
| #workflow | dunkel | 104/104 | mittig | 50 |
| #einlesen | **hell** | 104/104 | mittig | 50 |
| #live (Videothek) | dunkel | 104/104 | links (Kopf + Reiter rechts) | 44 |
| #daten | hell | 104/104 | mittig | 50 |
| #fuer-partner | dunkel | 104/104 | links (Zweispalter) | 44 |
| #partner | hell | 104/104 | mittig | 50 |
| #ratgeber | hell | 104/104 | mittig | 50 |
| board-band | Gold | – | links (Ticket) | 34 |

Regel, die der Code schon hat: **zentrierter Abschnittskopf 50 px, Kopf neben einem Bild (Zweispalter) links 44 px.** Das ist einheitlich.

## Abweichungen

| # | Wo | Abweichung | Datei | Stand |
|---|---|---|---|---|
| 1 | partner.html, loesungen.html, alle `.lz-kopf` | zentrierter Kopf 44 px / 600, Abstand 52, Unterzeile 16,5 px, Startseite und Preise 50 px / 700, 46, 17 px | dp2-loesungen.css | **behoben** (landing-einheit-1) |
| 2 | Startseite 390 px, #fuer-partner | Kopf links, alle Köpfe davor und danach mittig | partner.css | **behoben**, Liste bleibt links |
| 3 | Startseite und haus-check 390 px, #live (Videothek) | Kopf und Reiter links, Nachbarn mittig | landing-faecher.css | **behoben** |
| 4 | methodik.html #zinsen | einziger Abschnitt mit Startseiten-Kopf (50 px, 104 px Abstand) zwischen lauter `.kz` (34 px, 64 px, links) | methodik.html | **behoben**, Kopf auf der Textspalte |
| 5 | partner.css Buster | index/haus-check `gold-hell-1`, partner `landing-partner-preise-1` (gleiche Datei, zwei Stände) | 3 HTML | **behoben**, alle `landing-einheit-1` |
| 6 | Startseite #pricing | 64/58 statt 104 px | dp2-kern.css `.tarif-kompakt` | offen, bewusst „kompakt“ (Kommentar im Code), Geschmack |
| 7 | Schluss-Band | Startseite, Preise, Haus-Check: Gold-Ticket links (`.board-band`), Partner und Lösungen: zentriertes `.lz-cta` | – | offen, Geschmack |
| 8 | Zweispalter-h2 | dealcheck, Videothek, Für Partner 44 px / 600, Lösungen #makler-hub 50 px | – | offen, klein |
| 9 | Hell/Dunkel Startseite | sieben dunkle Flächen hintereinander bis #einlesen, danach Wechsel dunkel/hell, am Ende zwei helle | – | offen, Geschmack, siehe Idee 5 |
| 10 | partner.html #fragen | padding-top 0 (schließt an #videos an) | – | offen, vermutlich gewollt |

## Nach dem Ausrollen gemessen (Staging, Commit db2806379)

- partner.html 1440: #funktionen h2 50px/700 = #preis h2 50px/700
- Startseite 390: #fuer-partner h2 text-align center, .eye und .lz-btns justify center, .pt-mini left; .n6-vt-kopf und .n6-vt-reiter center
- methodik 1440: section#zinsen padding 64, h2 34px wie #umfang
- sitemap-lastmod (3 neu), landing-schema-pruefen sauber (209 Punkte), buster-ebenen SAUBER

## Geschmacksfragen (nur in den Demos gezeigt)

Reihenfolge hell/dunkel (Idee 5), Schluss-Band einheitlich, mehr helle Flächen (Ideen 1, 2, 4, 6), Fotos statt dunkler
Flächen (Idee 3). Demos: `Dateien/Demos/landing-freundlich-2026-12-03/index.html`.
