# Datenschutzerklärung, neuer Abschnitt 11a (Entwurf, Version 1.9)

Stand 30.11.2026. Nur auf Staging eingebaut (frontend/datenschutz.html). Nach Prod erst, wenn Marcel den Text gelesen hat (oder sein Anwalt).

Grundlage: Variante B (Marcel 30.11.2026, „ja ok weiter“). Die Zählung speichert und liest nichts mehr im Browser, deshalb braucht sie keine Einwilligung nach § 25 TDDDG und keinen Banner. Löschfrist der Einzelereignisse 12 Monate, automatisch (Takt `landingLoeschen`).

## 11a. Besucherzählung auf der Website

Um zu verstehen, welche Inhalte unserer Website genutzt werden und wo wir sie verbessern können, zählen wir Besuche auf dealpilot.immo anonym. Erfasst werden die aufgerufene Seite, welche Abschnitte sichtbar wurden und wie weit gescrollt wurde, die Verweildauer, Klicks auf zentrale Schaltflächen und Links (zum Beispiel Registrieren oder Preise), die Geräteklasse (Smartphone, Tablet oder Computer), die grobe Herkunft (Suchmaschine, soziales Netzwerk, eine unserer eigenen Seiten oder direkter Aufruf) und, falls im Link enthalten, Kampagnenangaben (utm_source, utm_campaign).

Für die Zählung speichern wir keine IP-Adresse und keine Browserkennung. Wir setzen keine Cookies und speichern oder lesen nichts auf Ihrem Endgerät. Die Zählung verwendet eine zufällige Kennung, die nur besteht, solange die Seite geöffnet ist, und danach verfällt. Eine Zuordnung zu einer Person, zu einem Nutzerkonto oder zu einem späteren Besuch findet nicht statt.

**Speicherdauer:** Die einzelnen Ereignisse löschen wir automatisch nach 12 Monaten. Zusammengefasste Wochenwerte ohne Bezug zu einzelnen Besuchen bewahren wir auf.

**Rechtsgrundlage:** Art. 6 Abs. 1 lit. f DSGVO. Unser berechtigtes Interesse liegt darin, unsere Website zu verbessern. Sie können der Verarbeitung jederzeit widersprechen (Ziffer 13).

## Weitere Änderungen in Version 1.9

- Ziffer 11, nach „Es ist kein Cookie-Banner erforderlich.“: „Zur anonymen Besucherzählung ohne Cookies siehe Ziffer 11a.“
- Ziffer 12, neue Tabellenzeile: „Besucherzählung der Website (Ziffer 11a): Einzelne Ereignisse 12 Monate, danach automatische Löschung. Wochenwerte ohne Bezug zu einzelnen Besuchen bleiben erhalten.“
- Kopf und Fuß: Stand 30. November 2026, Version 1.9.

## Zur Prüfung

- Version 1.8 (Prod) sagt nichts Gegenteiliges: sie erwähnt die Zählung gar nicht und sagt in Ziffer 11 nur „keine Tracking-, Marketing- oder Analyse-Cookies“. Das stimmt auch für die Zählung.
- Was technisch dahintersteht: `frontend/landing/besucher-zaehlen.js` (landing-zaehlen-3), `backend/src/routes/track.js` (keine IP, kein User-Agent), Löschung in `backend/src/services/landingAuswertung.js`. Prüfer `tools/landing-zaehlen-pruefen.mjs` (Abschnitte E, L, M).
- Ich bin kein Anwalt. Der Text beschreibt, was der Code tut. Ob er rechtlich ausreicht, sollte jemand mit Fachkenntnis bestätigen.
