# Deal-Check-Reel v2 · neues Beispiel 96.000 € / 520 € (09.12.2026)

Ersetzt `2026-12-06-runde3b/C-deal-check/C-reel-deal-check.mp4` (Beispiel 180.000 € / 1.050 €, Score 81, Gut).
Marcels Entscheidung 1 der Runde 3b: Beispiel wechselt auf 96.000 € / 520 € / 75 m² / Baujahr 1975.
Nachtrag Marcel 09.12.: mit Sprecher (Klonstimme Marcel) und Untertiteln.

**Datei:** `C-reel-deal-check.mp4` (30 s, 1080x1920, 30 fps, H.264, Ton AAC 192 kbit/s, Sprecher, keine Musik).
Untertitel eingebrannt (Zeile bei 1462 bis 1530 px, oberhalb der unteren 20 %), dazu `C-reel-deal-check-v2.srt` für
YouTube (dort optional hochladen, im Bild stehen sie schon).

## Messung (Prod, heute)

Startseite `dealpilot.immo/#dealcheck`, eigener Headless-Chrome (Port 9333, nicht die Chrome-Erweiterung), ohne Anmeldung,
nichts gespeichert, 09.12.2026 vormittags. Skript `quelle/m5.mjs dc`, Beleg `quelle/mess/dc-geo.js`.
Eingabe: „Zum Vermieten“, PLZ 44137, Eigentumswohnung, Kaufpreis 96.000, Kaltmiete 520, unter „Erweiterte Angaben“
Baujahr 1975 und Wohnfläche 75 m². Die Karte setzt damit das Hausgeld (nicht umlagefähig) als Vorgabe auf 128 €.

Ergebnis: **63 / 100, Solide, Ring Gold rgb(201,168,76), Stempel „Prüfen und verhandeln“ (Gold, rgb 232 204 122),
+7 € Cashflow im Monat, DSCR 1,02, Bruttorendite 6,5 %**. Sätze der Karte: „Die Miete trägt Rate und Kosten.“, „Die Miete
deckt den Kapitaldienst nur knapp (DSCR 1,02).“, „Bruttorendite 6,5 %, der Preis passt zur Miete.“ Zins 10 Jahre 4,45 %
(Stand laut Karte 08.12.2026).

**Abweichung zur Messung vom 05.12. (62, +2 €, DSCR 1,01):** heute 63, +7 €, DSCR 1,02. Der Zins für 10 Jahre ist seitdem
von 4,52 auf 4,45 % gefallen. Genommen ist die heutige Messung.

## Hook

Geprüft gegen die Solide-Aussage: „Rechnet sich die Wohnung?“ öffnet die Frage, das Reel beantwortet sie ehrlich mit
„knapp, prüfen und verhandeln“. Passt, bleibt.

| Hook | Summe |
|---|---|
| A: Rechnet sich die Wohnung? Prüf es, bevor du anrufst. | 13 |
| B: Kaufpreis, Miete, PLZ. Dann siehst du, ob es trägt. | 13 |
| Sieben Euro Cashflow. Reicht dir das? | 11 |

```kunde hook
Rechnet sich die Wohnung? Prüf es, bevor du anrufst.
```

## Sprechertext (Klonstimme Marcel, 9 Zeilen, 64 Wörter)

So geschrieben an die Stimme (Schreibweise für die Aussprache: „Deal-Pilot“, „www Punkt Dealpilot Punkt immo“),
Zahl als Wort. Tempo 1,1. Im Bild und in den Untertiteln steht „DealPilot“, „63“, „7“, „www.dealpilot.immo“.

```kunde sprecher
Rechnet sich die Wohnung? Prüf es, bevor du anrufst.
Deal-Pilot ist die Plattform für Immobilieninvestoren. Vom Exposé bis in den Bestand.
Kaufpreis, Miete, Postleitzahl.
Baujahr und Finanzierung nur, wenn du willst.
Dann ein Klick auf Deal prüfen.
Score dreiundsechzig. Solide.
Solide heißt: prüfen und verhandeln.
Sieben Euro Cashflow. Die Miete trägt die Rate, nur knapp.
Deal-Check kostenlos prüfen. www Punkt Dealpilot Punkt immo.
```

Gegenprobe der fertigen Tonspur (`quelle/aussprache-transkribieren.mjs`, zwei Erkennungen): beide hören den Text Wort für
Wort, „Dealpilot“ (nicht „Die Pilot“), „Score 63, solide“, „Deal prüfen“. Die Webadresse hören sie als „dealpilot.imo“
bzw. „dealpilot.immow“, das ist die von dir gewählte Schreibweise Nr. 4 vom 08.12.

## Text im Reel (Überschriften und Untertitel)

```kunde bild
Rechnet sich die Wohnung? Prüf es, bevor du anrufst.
Was DealPilot macht. Die Plattform für Immobilieninvestoren. Vom Exposé bis in den Bestand.
Deal prüfen. Score aus 24 Kennzahlen.
Wert ermitteln. nach ImmoWertV, mit amtlichen Daten.
Finanzierung. Zins tagesaktuell, Cashflow im Monat.
Steuer. AfA und Kaufpreisaufteilung.
Bestand. alle Objekte im Cockpit.
Schritt 1 · Objekt. Kaufpreis, Miete, PLZ. Mehr braucht es nicht.
Schritt 2 · Erweitert. Baujahr und mehr, nur wenn du willst.
Schritt 3 · Finanzierung. Zins tagesaktuell je Zinsbindung.
Startfreigabe. Ein Klick auf Deal prüfen.
Ergebnis. Score 63 von 100. Solide.
Der Stempel. Solide heißt: Prüfen und verhandeln.
Auf einen Blick. Cashflow, DSCR und Bruttorendite.
Deal-Check kostenlos prüfen. dealpilot.immo
Beispielrechnung mit den Standardannahmen des Deal-Checks. Indikation, keine Anlage- oder Finanzierungsberatung.
```

Untertitel: `C-reel-deal-check-v2.srt` (13 Zeilen, wird vom Prüfskript mitgeprüft).

## Instagram (Reel)

```kunde instagram
Rechnet sich die Wohnung? Prüf es, bevor du den Makler anrufst.
⠀
Im Deal-Check auf dealpilot.immo trägst du Kaufpreis, Kaltmiete und PLZ ein. Baujahr, Wohnfläche und Finanzierung klappst du nur auf, wenn du sie kennst. Ein Klick auf Deal prüfen, dann dreht die Karte.
⠀
Im Beispiel: Eigentumswohnung, 96.000 € Kaufpreis, 520 € Kaltmiete, 75 m², Baujahr 1975. Ergebnis Score 63, Solide, Stempel „Prüfen und verhandeln“. 7 € Cashflow im Monat, DSCR 1,02. Die Miete trägt die Bankrate also, aber nur knapp.
⠀
Kostenlos prüfen, ohne Anmeldung. Link in der Bio.
⠀
Schick das jemandem, der gerade Exposés durchgeht.
⠀
Beispielrechnung mit den Standardannahmen des Deal-Checks. Indikation, keine Anlage- oder Finanzierungsberatung. Stimme und Hintergrundbilder KI-erzeugt.
⠀
#immobilien #kapitalanlage #immobilieninvestment #vermieten #eigentumswohnung #cashflow #dealcheck #dealpilot
```

## TikTok

```kunde tiktok
Rechnet sich die Wohnung? 96.000 € Kaufpreis, 520 € Miete: Score 63, Solide. Würdest du verhandeln? Link in der Bio. Beispielrechnung, keine Beratung. Stimme und Hintergrund KI-erzeugt.
#kapitalanlage #immobilieninvestment #vermieten #eigentumswohnung #dealpilot
```

## YouTube Shorts

Titel (54 Zeichen):

```kunde shorts
Rechnet sich die Wohnung? Deal-Check in 30 Sekunden
```

Beschreibung:

```kunde shorts
Kaufpreis, Miete, PLZ, ein Klick. Im Beispiel (96.000 € Kaufpreis, 520 € Kaltmiete, 75 m², Baujahr 1975) zeigt der Deal-Check Score 63, Solide, Stempel „Prüfen und verhandeln“: 7 € Cashflow im Monat, DSCR 1,02.
Kostenlos prüfen: https://dealpilot.immo/?utm_source=youtube&utm_campaign=dealcheck-v2&utm_content=reel#dealcheck
Beispielrechnung, Indikation, keine Anlage- oder Finanzierungsberatung. Stimme und Hintergrundbilder KI-erzeugt.
#kapitalanlage #immobilien #dealpilot
```

## LinkedIn · Unternehmensseite DealPilot

```kunde linkedin
Rechnet sich die Wohnung?

Eine Eigentumswohnung für 96.000 €, 520 € Kaltmiete, 75 m², Baujahr 1975. Auf den ersten Blick 6,5 % Bruttorendite. Der Deal-Check von DealPilot rechnet weiter: Score 63, Solide, Stempel „Prüfen und verhandeln“. Es bleiben 7 € Cashflow im Monat, die Miete deckt den Kapitaldienst nur knapp (DSCR 1,02).

So sieht ein Deal aus, der nicht schlecht ist, aber am Preis verhandelt werden will. Kaufpreis, Kaltmiete und PLZ reichen für den ersten Blick, Baujahr, Wohnfläche und Finanzierung klappen nur bei Bedarf auf.

Kostenlos prüfen, ohne Anmeldung. Link im ersten Kommentar.

Beispielrechnung mit den Standardannahmen des Deal-Checks. Indikation, keine Anlageberatung. Stimme und Hintergrundbilder KI-erzeugt.

#Immobilien #Kapitalanlage #Immobilieninvestment #PropTech
```

LinkedIn Profil Marcel: entfällt (deine Entscheidung 09.12.).

## Links (UTM)

**Ohne Beispielwerte im Link.** Gemessen: der Link mit `#dealcheck&kp=96000&nkm=520&plz=44137&wfl=75&bj=1975` rechnet
auf Prod **72, Gut, „Freigabe mit Hinweisen“, +51 €, DSCR 1,13**, weil der Link die Objektart nicht setzen kann
(`frontend/landing/dealcheck-link.js` kennt nur kp, nkm, wfl, bj, plz). Ohne „Eigentumswohnung“ zieht die Karte kein
Hausgeld ab. Ein vorbelegter Link würde also etwas anderes zeigen als das Reel. Deshalb öffnet der Link nur den leeren
Deal-Check. (Vorschlag fürs Backlog: Parameter `art=ETW` in `dealcheck-link.js`, dann kann der Link das Beispiel tragen.)

- Instagram (Bio): https://dealpilot.immo/?utm_source=instagram&utm_campaign=dealcheck-v2&utm_content=reel#dealcheck
- TikTok (Bio): https://dealpilot.immo/?utm_source=tiktok&utm_campaign=dealcheck-v2&utm_content=reel#dealcheck
- YouTube (Beschreibung): https://dealpilot.immo/?utm_source=youtube&utm_campaign=dealcheck-v2&utm_content=reel#dealcheck
- LinkedIn (erster Kommentar): https://dealpilot.immo/?utm_source=linkedin&utm_campaign=dealcheck-v2&utm_content=reel#dealcheck

## Alt-Text / Beschreibung

```kunde alt
Kurzvideo: DealPilot-Logo mit der Frage Rechnet sich die Wohnung? Dann die Deal-Check-Karte von DealPilot vor einem abgedunkelten Mehrfamilienhaus. Eingetragen werden PLZ 44137, Kaufpreis 96.000 Euro und Kaltmiete 520 Euro, unter Erweiterte Angaben Baujahr 1975 und 75 Quadratmeter. Nach dem Klick auf Deal prüfen dreht die Karte: Score 63 von 100, Solide, Stempel Prüfen und verhandeln, plus 7 Euro Cashflow im Monat, DSCR 1,02, Bruttorendite 6,5 Prozent. Am Ende: Deal-Check kostenlos prüfen, dealpilot.immo.
```

Hashtags: Grundlage `Dateien/Social-Media/quickboarding-2026-10-27/hashtags.md` und Runde 3b, Websuche am 09.12.2026:
#immobilien bleibt der größte, aber sehr umkämpfte Tag, #kapitalanlage und #immobilieninvestment sind die passenden
Nischentags, auf TikTok und Instagram 3 bis 5 bzw. 5 bis 8 gezielte Tags statt vieler allgemeiner. Vor dem Posten in der
App gegenprüfen.
