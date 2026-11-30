# Mietspiegel und Urheberrecht: Warum Städte das Speichern verbieten und was davon trägt

Stand 30.11.2026 (Fork R9). **Recherche, keine Rechtsberatung.** Die Einschätzungen ersetzen keine anwaltliche Prüfung. Gesetzestexte gelesen bei buzer.de (gesetze-im-internet.de war aus der Arbeitsumgebung nicht erreichbar). Urteile nur aus Leitsätzen und Sekundärquellen, Volltexte nicht gelesen.

## Fazit für Marcel

1. Die eine Gerichtsentscheidung zum Thema, OLG Stuttgart vom 14.07.2010 (4 U 24/10, Mietspiegel Heilbronn), sagt: Ein gemeindlicher qualifizierter Mietspiegel ist kein amtliches Werk und kann als Sprachwerk geschützt sein.
2. Begründet hat das Gericht das damit, dass es an einer „Veröffentlichung zur allgemeinen Kenntnisnahme“ fehle. Genau das hat sich 2022 geändert: Seitdem schreibt § 558c Abs. 4 Satz 3 BGB vor „Die Mietspiegel und ihre Änderungen sind zu veröffentlichen“, und § 21 MsV verlangt für qualifizierte Mietspiegel die kostenfreie Bereitstellung im Internet.
3. Ob gemeindliche Mietspiegel deshalb heute frei sind (§ 5 Abs. 2 UrhG, bei Tabellen als Datenbank über die Analogie des BGH), ist nicht entschieden. Es spricht einiges dafür, gesichert ist es nicht.
4. Mietspiegel von Haus und Grund, Mietervereinen oder der Rheinischen Immobilienbörse sind keine amtlichen Werke. Dort gilt der Vermerk, ohne Zustimmung keine Übernahme.
5. Sicher und sofort nutzbar sind drei Wege: Rechteanfrage, eigener Eintrag des Kunden und die Interpolation aus freien Mietspiegeln. Die Grundsatzfrage sollte dein Anwalt mit den drei Fragen unten klären, weil sie auf einen Schlag bis zu 116 gesperrte gemeindliche Mietspiegel öffnen könnte (Gruppen a und c).

## Zahlen

Gesperrte Einträge im Verzeichnis (`marktbericht/backend/src/lib/mietspiegel/verzeichnis.json`, Feld `werte_nutzung`): **143** (98 mit Speicherverbot, 45 mit Rechtevorbehalt). Davon 90 Gemeinden mit mehr als 50.000 Einwohnern.

| Gruppe | Bedeutung | alle | davon ab 50.000 EW | Einwohner gesamt |
|---|---|---:|---:|---:|
| a | Herausgeber ist die Gemeinde oder ein Gutachterausschuss, qualifizierter Mietspiegel. Kandidat für § 5 Abs. 2 UrhG nach der Reform | 88 | 61 | rund 10,8 Mio. |
| b | Herausgeber ist ein Verband oder Verein (Haus und Grund, Mieterverein, Rheinische Immobilienbörse). Kein amtliches Werk, Rechte beim Verband | 27 | 16 | rund 3,2 Mio. |
| c | Herausgeber ist die Gemeinde, aber einfacher Mietspiegel (keine Internetpflicht nach § 21 MsV) | 28 | 13 | rund 1,6 Mio. |

Hinweis zu den Instituten: Bei 55 Mietspiegeln der Gruppe a hat ein Institut die Erhebung gemacht (EMA 32, ALP 8, IGES 6, DOMUS 6, F+B, GEWOS, weitere). In den gelesenen Vermerken liegt das Urheberrecht dort ausdrücklich bei der Stadt (z. B. Passau, Wolfenbüttel, Freising: „Das Urheberrecht liegt bei der Stadt …“). Datenbankhersteller ist nach § 87a Abs. 2 UrhG, „wer die Investition … vorgenommen hat“, also in der Regel die zahlende Gemeinde. Ein eigenes Recht des Instituts ist deshalb nicht der Normalfall. Belastbar ist die Gruppenbildung nur grob: Sie stützt sich auf das Feld „ersteller“ und die Art im Verzeichnis, Verträge zwischen Stadt und Institut kennen wir nicht.

## 1. Rechtslage mit Wortlaut

**§ 5 UrhG, amtliche Werke** (buzer.de):
„(1) Gesetze, Verordnungen, amtliche Erlasse und Bekanntmachungen sowie Entscheidungen und amtlich verfaßte Leitsätze zu Entscheidungen genießen keinen urheberrechtlichen Schutz. (2) Das gleiche gilt für andere amtliche Werke, die im amtlichen Interesse zur allgemeinen Kenntnisnahme veröffentlicht worden sind, mit der Einschränkung, daß die Bestimmungen über Änderungsverbot und Quellenangabe in § 62 Abs. 1 bis 3 und § 63 Abs. 1 und 2 entsprechend anzuwenden sind.“
Folge bei Abs. 2: frei nutzbar, aber nicht verfälschen und Quelle nennen.

**OLG Stuttgart, Urteil vom 14.07.2010, 4 U 24/10** (Heilbronn; amtliche Leitsätze nach Haufe):
„Einem qualifizierten Mietspiegel kann aufgrund einer klaren Konzeption der Gliederung und einer verständlichen und einleuchtenden Darstellung des Stoffs Schutz als Sprachwerk i.S. des § 2 Abs. 1 Nr. 1 UrhG zukommen. Mangels Regelungscharakter ist ein qualifizierter Mietspiegel kein amtlicher Erlass i.S. des § 5 Abs. 1 UrhG. Ein qualifizierter Mietspiegel ist auch kein sonstiges amtliches Werk i.S. des § 5 Abs. 2 UrhG, weil es an einer Veröffentlichung zur allgemeinen Kenntnisnahme und damit an einem spezifischen Verbreitungsinteresse fehlt.“
Sachverhalt: Die Stadt verkaufte die Broschüre für 6,50 €, im Impressum stand „Es ist insbesondere nicht gestattet, diese Daten oder Teile daraus zu vervielfältigen oder in elektronischen Systemen zu speichern und anzubieten.“ Genau dieser Satz steht heute fast wortgleich in vielen gesperrten Mietspiegeln (EMA-Vorlage).
Wichtig: Der Schutz als Sprachwerk betrifft Gliederung und Darstellung, also Text und Aufbau. Die Zahlen selbst sind als Fakten nicht nach § 2 geschützt. Für die Zahlentabelle ist das Datenbankrecht die eigentliche Frage.

**Was sich seit 2010 geändert hat** (Mietspiegelreformgesetz vom 10.08.2021, in Kraft 01.07.2022):
§ 558c Abs. 4 BGB: „1 Die nach Landesrecht zuständigen Behörden sollen Mietspiegel erstellen, … 2 Für Gemeinden mit mehr als 50.000 Einwohnern sind Mietspiegel zu erstellen. 3 Die Mietspiegel und ihre Änderungen sind zu veröffentlichen.“ (Vorher: „sollen veröffentlicht werden“.)
§ 21 Abs. 1 MsV (Mietspiegelverordnung vom 28.10.2021): Der qualifizierte Mietspiegel ist mit Dokumentation kostenfrei im Internet zu veröffentlichen, für gedruckte Exemplare darf ein Entgelt verlangt werden (Wortlaut nach Sekundärquelle, gesetze-im-internet.de nicht erreichbar).
Damit trägt das zentrale Argument des OLG Stuttgart („kein spezifisches Verbreitungsinteresse“) für Pflichtmietspiegel nicht mehr ohne Weiteres. Ein Urteil nach der Reform haben wir nicht gefunden.

**BGH zum Begriff „amtliches Werk“:** BGH, 21.01.2021, I ZR 59/19 (Kartenausschnitt): Amtlich sind Werke, die von einem Amt herrühren, auch wenn Dritte im Auftrag mitgewirkt haben. Die Ausnahme wird eng ausgelegt, „zur allgemeinen Kenntnisnahme“ ist nach der Kommentierung auf Werke für sehr weite Verbreitung beschränkt. BGH, I ZR 185/03 (Bodenrichtwertsammlung, 2006): Eine Bodenrichtwertsammlung ist kein amtliches Werk nach § 5 Abs. 1. Beides spricht für Vorsicht.

**Datenbankrecht § 87a, § 87b UrhG** (buzer.de):
§ 87a Abs. 1: Datenbank ist „eine Sammlung von Werken, Daten oder anderen unabhängigen Elementen, die systematisch oder methodisch angeordnet und einzeln … zugänglich sind und deren Beschaffung, Überprüfung oder Darstellung eine nach Art oder Umfang wesentliche Investition erfordert.“ Abs. 2: „Datenbankhersteller … ist derjenige, der die Investition … vorgenommen hat.“
§ 87b Abs. 1: Der Hersteller hat das ausschließliche Recht, „die Datenbank insgesamt oder einen nach Art oder Umfang wesentlichen Teil der Datenbank zu vervielfältigen, zu verbreiten und öffentlich wiederzugeben“. Gleichgestellt ist „die wiederholte und systematische Vervielfältigung … von nach Art und Umfang unwesentlichen Teilen …, sofern diese Handlungen einer normalen Auswertung der Datenbank zuwiderlaufen oder die berechtigten Interessen des Datenbankherstellers unzumutbar beeinträchtigen.“
Eine Mietspiegeltabelle (Erhebung bei hunderten Haushalten, Auswertung durch ein Institut) dürfte die „wesentliche Investition“ regelmäßig erfüllen.

**Gilt § 5 auch für Datenbanken?** BGH, Beschluss vom 28.09.2006, I ZR 261/03 („Sächsischer Ausschreibungsdienst“, GRUR 2007, 500): „Nach autonomem deutschem Recht“ ist § 5 UrhG auf Datenbanken nach § 87a „entsprechend anzuwenden“. Der BGH hat die Frage wegen der EU-Datenbankrichtlinie dem EuGH vorgelegt. Wie das Verfahren ausging, konnten wir nicht belegen. Wenn ein gemeindlicher Mietspiegel heute amtliches Werk nach § 5 Abs. 2 ist, spricht diese BGH-Linie dafür, dass auch das Datenbankrecht nicht entgegensteht. Das ist der Kern der Anwaltsfrage.

**Text und Data Mining, § 44b UrhG** (über § 87c Abs. 1 Nr. 4 auch für Datenbanken):
„(2) Zulässig sind Vervielfältigungen von rechtmäßig zugänglichen Werken für das Text und Data Mining. Die Vervielfältigungen sind zu löschen, wenn sie für das Text und Data Mining nicht mehr erforderlich sind. (3) Nutzungen nach Absatz 2 Satz 1 sind nur zulässig, wenn der Rechtsinhaber sich diese nicht vorbehalten hat. Ein Nutzungsvorbehalt bei online zugänglichen Werken ist nur dann wirksam, wenn er in maschinenlesbarer Form erfolgt.“
Bedeutung: Eine rein statistische Auswertung (z. B. Kalibrierung eines Mietmodells, ohne die Tabelle dauerhaft zu speichern oder auszugeben) könnte zulässig sein, wenn der Vermerk im PDF kein wirksamer maschinenlesbarer Vorbehalt ist. Ob ein Satz im Impressum „maschinenlesbar“ ist, ist umstritten und nicht entschieden.

**Datennutzungsgesetz (DNG 2021):** Es schafft keinen Anspruch auf Bereitstellung, gilt nicht für Daten mit geistigem Eigentum Dritter, und nach Sekundärquellen dürfen sich öffentliche Stellen in seinem Anwendungsbereich nicht auf das Datenbankrecht nach § 87b berufen (§ 2 Abs. 5 DNG, Wortlaut nicht selbst gelesen). Ob ein Mietspiegel, den die Gemeinde von sich aus veröffentlicht, darunter fällt, ist offen. Auch das ist eine Anwaltsfrage.

**Einfach und qualifiziert:** § 558c Abs. 1 BGB: „Ein Mietspiegel ist eine Übersicht über die ortsübliche Vergleichsmiete, soweit die Übersicht von der nach Landesrecht zuständigen Behörde oder von Interessenvertretern der Vermieter und der Mieter gemeinsam erstellt oder anerkannt worden ist.“ Ein von Verbänden erstellter einfacher Mietspiegel ist kein Werk eines Amtes, auch wenn die Gemeinde ihn anerkennt. Die Internetpflicht des § 21 MsV gilt nur für den qualifizierten Mietspiegel, die Veröffentlichungspflicht des § 558c Abs. 4 Satz 3 für alle.

**Abmahnungen gegen Portale:** Einen dokumentierten Fall gegen ein Mietspiegelportal haben wir nicht gefunden. Das OLG Stuttgart betraf einen Vermieter, der den Mietspiegel vollständig kopiert hatte.

## 2. Praktische Wege mit Risiko

| Weg | Was | Risiko |
|---|---|---|
| Rechteanfrage | Schriftliche Erlaubnis je Herausgeber, Text unten | keins, kostet Zeit. Gruppe b nur so |
| Eigener Eintrag | Kunde trägt den Wert aus dem Rechner der Stadt selbst ein, Bericht sagt „eigene Angabe“, Link auf die Stadt | sehr gering, wir speichern nichts aus dem Mietspiegel |
| Einzelwert je Abfrage | Bei jeder Kundenfrage nur die eine passende Zelle nachschlagen, Tabelle nicht speichern | mittel bis hoch: über viele Kunden ist das „wiederholt und systematisch“ (§ 87b Abs. 1 Satz 2) und läuft der Auswertung durch die Stadt zuwider. Nicht empfohlen ohne Anwalt |
| Interpolation aus freien Mietspiegeln | DealPilot-Mietmodell, kalibriert nur an freien Nachbarmietspiegeln | keins, die gesperrten Zahlen werden nicht genutzt |
| Kalibrierung auch an gesperrten (Text und Data Mining) | Gesperrte nur statistisch auswerten, Kopien löschen | unklar, hängt am Vorbehalt nach § 44b Abs. 3. Nur nach Anwalt |
| Leicht veränderte Werte | Zahlen abschreiben und verschieben | hoch und fachlich falsch. Nicht machen |

## 3. Drei Fragen an den Anwalt

1. Ist ein von der Gemeinde herausgegebener qualifizierter Mietspiegel seit der Veröffentlichungspflicht (§ 558c Abs. 4 Satz 3 BGB, § 21 MsV) ein amtliches Werk nach § 5 Abs. 2 UrhG, entgegen OLG Stuttgart 4 U 24/10, und schließt das über die Analogie des BGH (I ZR 261/03) auch das Datenbankrecht nach § 87b aus? Gilt dasselbe für einfache Mietspiegel einer Gemeinde und für Erhebungen durch beauftragte Institute?
2. Ist ein Vermerk wie „Speicherung in elektronische Systeme nur mit ausdrücklicher Genehmigung“ im Impressum eines frei abrufbaren PDF rechtlich verbindlich, und dürfen wir die reinen Zahlen (ohne Text und Gestaltung) in eine eigene Datenbank übernehmen und je Kundenabfrage einzelne Werte ausgeben?
3. Dürfen wir gesperrte Mietspiegel zu einer rein statistischen Kalibrierung unseres Mietmodells auswerten (§ 44b, § 87c Abs. 1 Nr. 4 UrhG), wenn wir die Tabelle danach löschen und keine Einzelwerte ausgeben, und gilt der Satz im PDF als wirksamer maschinenlesbarer Vorbehalt? Spielt § 2 Abs. 5 DNG eine Rolle?

## 4. Mustertext Rechteanfrage

Betreff: Nutzung der Werte des Mietspiegels [Stadt] in einer Bewertungssoftware

Sehr geehrte Damen und Herren,

ich betreibe DealPilot, eine Software zur Bewertung von Wohnimmobilien (Junker Solution, [Ort]). Für Mietberechnungen möchten wir die Werte Ihres Mietspiegels [Jahr] nutzen.

Konkret würden wir die Tabellenwerte (Spannen und Mittelwerte nach Baujahr, Größe und Merkmalen) in unserer Datenbank hinterlegen. Sie werden nicht als Tabelle veröffentlicht und nicht weitergegeben. Unsere Nutzer sehen nur den für ihr Objekt berechneten Wert, stets mit der Quellenangabe „Mietspiegel [Stadt] [Jahr]“ und einem Link auf Ihre Veröffentlichung. Den Text und die Gestaltung Ihrer Broschüre übernehmen wir nicht. Bei einer neuen Fassung aktualisieren wir die Werte.

Wir bitten um Ihre Zustimmung zu dieser Nutzung oder um Mitteilung, unter welchen Bedingungen sie möglich ist, gegebenenfalls auch gegen Entgelt.

Mit freundlichen Grüßen
Marcel Junker
DealPilot · Junker Solution
[Telefon] · [E-Mail]

## Quellen

- § 5 UrhG: https://www.buzer.de/5_UrhG.htm
- § 87a UrhG: https://www.buzer.de/87a_UrhG.htm · § 87b: https://www.buzer.de/87b_UrhG.htm · § 87c: https://www.buzer.de/87c_UrhG.htm · § 44b: https://www.buzer.de/44b_UrhG.htm
- § 558c BGB (Fassung MsRG): https://www.buzer.de/558c_BGB.htm
- § 21 MsV: https://www.gesetze-im-internet.de/msv/__21.html (nicht erreichbar, Inhalt nach Suchergebnis)
- OLG Stuttgart 14.07.2010, 4 U 24/10, Leitsätze und Sachverhalt: https://www.haufe.de/id/kommentar/urheberrechtsschutz-fuer-mietspiegel-HI2645032.html ; Bericht: https://www.strunz-alter.de/aktuelle-informationen/auch-ein-kommunaler-qualifizierter-mietspiegel-ist-urheberrechtlich-geschuetzt/
- BGH 28.09.2006, I ZR 261/03 (Sächsischer Ausschreibungsdienst): https://lexetius.com/2006,3016
- BGH I ZR 185/03 (Bodenrichtwertsammlung), BGH 21.01.2021 I ZR 59/19: https://datenbank.nwb.de/Dokument/849848/ ; Kommentierung: https://blog.wikimedia.de/2023/02/23/monsters-of-law/
- DNG: https://lexmea.de/de/gesetz/dng/2 ; Übersicht: https://bertelsmann-stiftung.de/fileadmin/files/Projekte/Daten_fuer_die_Gesellschaft/Downloads/Praesentation_David_Wagner_zum_Download.pdf
- Vermerke der Städte: Register `verzeichnis.json`, Felder `werte_nutzung_beleg` (mit PDF-Seite), Stand 30.11.2026

## Anhang A: Gesperrte Gemeinden ab 50.000 Einwohnern (90)

| Gemeinde | Land | Einwohner | Art | Herausgeber | Sperre | Vermerk (Auszug, Seite im Register) | Gruppe |
|---|---|---:|---|---|---|---|---|
| München | BY | 1.505.005 | qualifiziert | Landeshauptstadt München (Sozialreferat, Statistisches Amt) | Vorbehalt | „Vervielfältigungen jeder Art, sowie Verkauf und alle sonstigen Rechte am Mietspiegel … bleiben der Landeshauptstadt München vorbehalten.“ (M5, Broschüre S. 2) | a |
| Köln | NW | 1.024.621 | einfach | Rheinische Immobilienbörse e. V. mit Arbeitskreis Miets | Speicherverbot | „Nachdruck und/oder Wiedergabe im Internet und anderen Kommunikationsmitteln nur mit vorheriger Zustimmung.“ | b |
| Frankfurt am Main | HE | 756.021 | qualifiziert | Stadt Frankfurt am Main | Vorbehalt | „© Alle Rechte vorbehalten“ | a |
| Düsseldorf | NW | 618.685 | einfach | Haus und Grund Düsseldorf und Umgebung e.V. und Mieterv | Speicherverbot | „© 2026 urheberrechtlich geschützt, Abdruck verboten“ | b |
| Stuttgart | BW | 612.663 | qualifiziert | Landeshauptstadt Stuttgart  | Speicherverbot | „Ansonsten ist es, ohne ausdrückliche Genehmigung der Herausgeberin nicht gestattet, diese Daten oder Teile daraus zu vervielfältigen oder in elektronischen Systemen zu sp …“ | a |
| Leipzig | SN | 611.850 | qualifiziert | Stadt Leipzig  | Vorbehalt | „Alle Rechte vorbehalten“ | a |
| Essen | NW | 574.682 | qualifiziert | Stadt Essen  | Speicherverbot | „Alle Rechte vorbehalten. Vervielfältigung (auch auszugsweise) und Speicherung in elektronische „Systeme“ | a |
| Nürnberg | BY | 529.508 | qualifiziert | Stadt Nürnberg (Erstellung EMA) | Speicherverbot | „Es ist nicht gestattet, ohne ausdrückliche Genehmigung die Daten der Dokumentation oder Teile daraus zu vervielfältigen und in elektronischen Systemen zu speichern und an …“ | a |
| Duisburg | NW | 502.270 | qualifiziert | Mietspiegel-AG Stadt Duisburg (Erstellung DOMUS) | Speicherverbot | „Alle Rechte vorbehalten. Vervielfältigung (auch auszugsweise) und Speicherung in elektronische „Systeme“ | a |
| Mannheim | BW | 318.035 | qualifiziert | Stadt Mannheim  | Speicherverbot | „Es ist nicht gestattet, ohne ausdrückliche Genehmigung des Fachbereichs Geoinformation und Stadtplanung, diese Veröffentlichung oder Teile daraus für gewerbliche Zwecke z …“ | a |
| Karlsruhe | BW | 309.050 | qualifiziert | Stadt Karlsruhe, Amt für Stadtentwicklung | Vorbehalt | „Vervielfältigungen und Veröffentlichungen jeder Art … bleiben der Stadt Karlsruhe vorbehalten.“ (M5, PDF-S. 2) | a |
| Münster | NW | 308.258 | qualifiziert | Stadt Münster  | Speicherverbot | „Alle Rechte vorbehalten. Der Mietspiegel einschließlich seines Titels ist urheberrechtlich geschützt. Jede Veröffentlichung und Verwertung außerhalb der Grenzen des Urheb …“ | a |
| Augsburg | BY | 301.105 | qualifiziert | Stadt Augsburg (Erstellung EMA) | Speicherverbot | „Es ist nicht gestattet, ohne ausdrückliche Genehmigung der Stadt die Daten der Dokumentation oder Teile daraus zu vervielfältigen und in elektronischen Systemen zu speich …“ | a |
| Wiesbaden | HE | 288.850 | einfach | Landeshauptstadt Wiesbaden | Speicherverbot | „Nachdruck verboten !“ | c |
| Braunschweig | NI | 252.962 | qualifiziert | Stadt Braunschweig  | Speicherverbot | „Alle Rechte vorbehalten. Vervielfältigung (auch auszugsweise) und Speicherung in elektronische „Systeme“ | a |
| Kiel | SH | 252.668 | qualifiziert | Landeshauptstadt Kiel (Erstellung ALP) | Speicherverbot | laut Impressum (Erntepaket 09.11.2026) — Wortlaut nicht hinterlegt, im Mietspiegel nachlesen | a |
| Chemnitz | SN | 245.618 | qualifiziert | Stadt Chemnitz  | Speicherverbot | „Alle Rechte vorbehalten Es ist nicht gestattet, ohne ausdrückliche Genehmigung der Abteilung Statistik, Wahlen diese Veröffentlichung oder Teile daraus für gewerbliche Zw …“ | a |
| Magdeburg | ST | 244.329 | qualifiziert | Landeshauptstadt Magdeburg  | Speicherverbot | „Die Vervielfältigung, Verwendung und / oder Verbreitung von Veröffentlichungen oder Daten …“ | a |
| Freiburg im Breisgau | BW | 237.460 | qualifiziert | Stadt Freiburg (Erstellung EMA) | Speicherverbot | „Alle Rechte vorbehalten. Es ist insbesondere nicht gestattet, ohne ausdrückliche Genehmigung der Herausgeberin die Daten des Mietspiegels oder Teile daraus zu vervielfält …“ | a |
| Halle (Saale) | ST | 226.767 | qualifiziert | Stadt Halle  | Speicherverbot | „Alle Rechte vorbehalten. Vervielfältigung (auch auszugsweise) und Speicherung in elektronische „Systeme“ | a |
| Hagen | NW | 190.384 | qualifiziert | Gutachterausschuss für Grundstückswerte in der Stadt Ha | Vorbehalt | „Nachdruck, Vervielfältigung oder Wiedergabe auch von Teilen des Mietspiegels ist nur mit Genehmigung des Herausgebers gestattet.“ | a |
| Ludwigshafen am Rhein | RP | 177.222 | qualifiziert | Stadt Ludwigshafen am Rhein | Speicherverbot | „Alle Rechte vorbehalten. Es ist insbesondere nicht gestattet, ohne ausdrückliche Genehmigung der Herausgeberin die Daten des Mietspiegels oder Teile daraus zu vervielfält …“ | a |
| Leverkusen | NW | 168.581 | qualifiziert | Stadt Leverkusen | Speicherverbot | „Alle Rechte vorbehalten. Vervielfältigung (auch auszugsweise) und Speicherung in elektronische „Systeme“ | a |
| Solingen | NW | 165.626 | einfach | Mieterbund Rheinisch-Bergisches Land e.V. | Vorbehalt | „Vervielfältigung über Druckerzeugnisse oder elektronische Medien, auch auszugsweise, wird zivil- und strafrechtlich verfolgt.“ | b |
| Heidelberg | BW | 155.756 | qualifiziert | Stadt Heidelberg, Amt für Stadtentwicklung und Statistik | Vorbehalt | „Abdruck (auch auszugsweise) nur mit ausdrücklicher Genehmigung der Stadt Heidelberg.“ (M5, Impressum) | a |
| Neuss | NW | 154.317 | einfach | Haus- | Vorbehalt | „Eine Veröffentlichung des Mietspiegels ist ohne die Genehmigung der o.g. Vereine nicht gestattet“ | b |
| Regensburg | BY | 151.389 | qualifiziert | Stadt Regensburg | Vorbehalt | „Herausgeber und Layout: © Stadt Regensburg“ | a |
| Ingolstadt | BY | 141.185 | qualifiziert | Stadt Ingolstadt | Speicherverbot | „Vervielfältigung (auch auszugsweise) und Speicherung in elektronische „Systeme“ nur mit ausdrücklicher Genehmigung des Herausgebers.“ (M5, PDF-S. 13) | a |
| Würzburg | BY | 133.258 | qualifiziert | Stadt Würzburg (Erstellung EMA) | Speicherverbot | „Alle Rechte vorbehalten. Es ist insbesondere nicht gestattet, ohne ausdrückliche Genehmigung der Herausgeberin die Daten des Mietspiegels oder Teile daraus zu vervielfält …“ | a |
| Heilbronn | BW | 131.986 | qualifiziert | Stadt Heilbronn | Vorbehalt | „Dieser Mietspiegel ist in allen Teilen urheberrechtlich geschützt. Alle Rechte vorbehalten.“ | a |
| Göttingen | NI | 127.259 | einfach | Stadt Göttingen | Speicherverbot | „Alle Rechte vorbehalten. Vervielfältigung (auch auszugsweise) und Speicherung in elektronische „Systeme“ | c |
| Reutlingen | BW | 118.852 | qualifiziert | Stadt Reutlingen (Erstellung EMA) | Speicherverbot | „Alle Rechte vorbehalten. Es ist insbesondere nicht gestattet, ohne ausdrückliche Genehmigung der Herausgeberin, die Daten des Mietspiegels oder Teile daraus zu vervielfäl …“ | a |
| Bremerhaven | HB | 118.610 | einfach | Magistrat der Stadt Bremerhaven  | Speicherverbot | „Dieser Mietspiegel ist gesetzlich geschützt. Vervielfältigungen nur mit schriftlicher Genehmigung der Herausgeber. Als Vervielfältigung gelten z.B. Nachdruck, Fotokopie,  …“ | c |
| Recklinghausen | NW | 115.344 | einfach | Stadt Recklinghausen  | Vorbehalt | „Nachdruck, Vervielfältigung oder Wiedergabe jedweder Art, auch auszugsweise, ist nur mit Zustimmung des Herausgebers und unter Angabe des Herkunftsvermerkes gestattet“ | c |
| Remscheid | NW | 113.828 | qualifiziert | Stadt Remscheid (Erstellung DOMUS) | Speicherverbot | „Alle Rechte vorbehalten. Vervielfältigung (auch auszugsweise) und Speicherung in elektronische ‚Systeme‘ nur mit ausdrücklicher Genehmigung des Herausgebers.“ | a |
| Koblenz | RP | 113.378 | qualifiziert | Stadt Koblenz | Speicherverbot | „© 2024 Stadt Koblenz. Der Mietspiegel ist urheberrechtlich geschützt. Die Stadt Koblenz behält sich daher alle Rechte hieran vor. Es ist nicht gestattet, ohne ausdrücklic …“ | a |
| Bergisch Gladbach | NW | 111.361 | einfach | Haus und Grund Rhein-Berg e. V.  | Vorbehalt | „Nachdruck und/oder Wiedergabe im Internet und anderen Kommunikationsmitteln nur mit ausdrücklicher Genehmigung.“ | b |
| Salzgitter | NI | 104.970 | einfach | Stadt Salzgitter  (Erstellung DOMUS) | Speicherverbot | „Alle Rechte vorbehalten. Vervielfältigung (auch auszugsweise) und Speicherung in elektronische „Systeme“ | c |
| Kaiserslautern | RP | 100.426 | qualifiziert | Stadt Kaiserslautern  (Erstellung EMA) | Speicherverbot | „Alle Rechte vorbehalten. Es ist insbesondere nicht gestattet, ohne ausdrückliche Genehmigung der Herausgeberin die Daten des Mietspiegels oder Teile daraus zu vervielfält …“ | a |
| Hildesheim | NI | 98.510 | einfach | Stadt Hildesheim  | Speicherverbot | „Dieser Mietspiegel ist gesetzlich geschützt. Vervielfältigungen nur mit schriftlicher Genehmigung der Herausgeberin. Als Vervielfältigung gelten z. B. Nachdruck, Fotokopi …“ | c |
| Flensburg | SH | 96.326 | qualifiziert | Stadt Flensburg  | Speicherverbot | „Alle Rechte vorbehalten. Vervielfältigung (auch auszugsweise) und Speicherung in elektronische „Systeme“ | a |
| Esslingen am Neckar | BW | 96.182 | qualifiziert | Stadt Esslingen am Neckar  (Erstellung ALP) | Speicherverbot | „Alle Rechte vorbehalten. Vervielfältigung (auch auszugsweise) und Speicherung in elektronische Systeme nur mit ausdrücklicher Genehmigung der Stadt Esslingen am Neckar.“ | a |
| Cottbus/Chóśebuz | BB | 95.123 | qualifiziert | Stadt Cottbus/Chóśebuz  | Vorbehalt | „© 2024 Stadt Cottbus/Chóśebuz . Alle Rechte vorbehalten.“ | a |
| Ludwigsburg | BW | 92.858 | qualifiziert | Städte Ludwigsburg und Kornwestheim (Erstellung EMA) | Speicherverbot | „Alle Rechte vorbehalten. Es ist nicht gestattet, ohne ausdrückliche Genehmigung der Herausgeberinnen die Daten der Dokumentation oder Teile daraus zu vervielfältigen und  …“ | a |
| Villingen-Schwenningen | BW | 89.756 | qualifiziert | Stadt Villingen-Schwenningen | Speicherverbot | „Alle Rechte vorbehalten. Vervielfältigungen (auch auszugsweise) und Speicherung in elektronischen Systemen nur mit ausdrücklicher Genehmigung des Herausgebers.“ | a |
| Ratingen | NW | 89.368 | einfach | Haus und Grund Düsseldorf und Umgebung e.V. und Mieterv | Speicherverbot | „© 2026 Urheberrechtlich geschützt, Abdruck verboten“ | b |
| Zwickau | SN | 87.410 | einfach | Stadt Zwickau | Speicherverbot | „Ansonsten ist es ohne ausdrückliche Genehmigung der Herausgeber nicht gestattet, diese Daten oder Teile daraus zu vervielfältigen oder in elektronischen Systemen zu speic …“ | c |
| Konstanz | BW | 86.919 | qualifiziert | Stadt Konstanz (Erstellung EMA) | Speicherverbot | „Alle Rechte vorbehalten. Es ist nicht gestattet, ohne ausdrückliche Genehmigung der Herausgeberinnen die Daten der Dokumentation oder Teile daraus zu vervielfältigen und  …“ | a |
| Worms | RP | 86.753 | qualifiziert | Stadt Worms  (Erstellung IGES) | Speicherverbot | „Alle Rechte vorbehalten. Vervielfältigung (auch auszugsweise) und Speicherung in elektronische „Systeme“ | a |
| Minden | NW | 84.013 | qualifiziert | Stadt Minden  (Erstellung F+B) | Vorbehalt | © 2026 Stadt Minden, alle Rechte vorbehalten; Vervielfältigung nur mit Genehmigung (Wertedatei werte/05770024.json, frei | a |
| Velbert | NW | 82.463 | einfach | Mieterverein Velbert und Umgebung e. V. und Haus & Grun | Vorbehalt | „Vervielfältigungen sind nicht erlaubt.“ | b |
| Delmenhorst | NI | 81.406 | qualifiziert | Stadt Delmenhorst (Erstellung Institut) | Speicherverbot | „Alle Rechte vorbehalten. Vervielfältigung (auch auszugsweise) und Speicherung in elektronische „Systeme“ | a |
| Viersen | NW | 78.373 | einfach | Stadt Viersen | Vorbehalt | „Nachdruck oder Vervielfältigung, auch auszugsweise, nur mit Genehmigung des Herausgebers“ | c |
| Dessau-Roßlau | ST | 75.402 | qualifiziert | Stadt Dessau-Roßlau (Erstellung IGES) | Speicherverbot | „Alle Rechte vorbehalten. Vervielfältigung (auch auszugsweise) und Speicherung in elektronische Systeme nur mit ausdrücklicher Genehmigung des Herausgebers.“ | a |
| Dorsten | NW | 75.277 | einfach | Arbeitskreis Mietspiegel: Haus- | Vorbehalt | „Vervielfältigungen zum Verkauf sind gemäß Urheberrechtsgesetz untersagt.“ | b |
| Arnsberg | NW | 74.879 | qualifiziert | Stadt Arnsberg | Speicherverbot | „Alle Rechte vorbehalten. Vervielfältigung (auch auszugsweise) und Speicherung in elektronische „Systeme“ | a |
| Detmold | NW | 74.278 | qualifiziert | Stadt Detmold | Vorbehalt | © Stadt Detmold (Wertedatei werte/05766020.json, freigabe gesperrt) | a |
| Brandenburg an der Havel | BB | 74.113 | qualifiziert | Stadt Brandenburg an der Havel  | Speicherverbot | „Es ist nicht gestattet, ohne ausdrückliche Genehmigung des Herausgebers diese Veröffentlichung oder Auszüge daraus für gewerbliche Zwecke zu vervielfältigen oder in elekt …“ | a |
| Castrop-Rauxel | NW | 73.282 | einfach | Arbeitskreis Mietspiegel Castrop-Rauxel 2025: Haus- | Speicherverbot | „Alle Rechte vorbehalten. Vervielfältigung (auch auszugsweise) und Speicherung in elektronische „Systeme“ | b |
| Aschaffenburg | BY | 73.091 | qualifiziert | Stadt Aschaffenburg  (Erstellung ALP) | Speicherverbot | „Alle Rechte vorbehalten. Vervielfältigung (auch auszugsweise) und Speicherung in elektronische Systeme nur mit ausdrücklicher Genehmigung des Herausgebers.“ | a |
| Landshut | BY | 71.863 | qualifiziert | Stadt Landshut  | Speicherverbot | „Alle Rechte vorbehalten. Es ist insbesondere nicht gestattet, ohne ausdrückliche Genehmigung der Herausgeberin die Daten des Mietspiegels oder Teile daraus zu vervielfält …“ | a |
| Aalen | BW | 67.621 | qualifiziert | Städte Aalen und Essingen (Erstellung ALP) | Speicherverbot | „© 2025 beim Herausgeber / Alle Rechte vorbehalten. Vervielfältigung (auch auszugsweise) und Speicherung in elektronische Systeme nur mit ausdrucklicher Genehmigung des He …“ | a |
| Neuwied | RP | 67.083 | qualifiziert | Stadt Neuwied (Erstellung EMA) | Speicherverbot | „Alle Rechte vorbehalten. Es ist insbesondere nicht gestattet, ohne ausdrückliche Genehmigung der Herausgeberin die Daten des Mietspiegels oder Teile daraus zu vervielfält …“ | a |
| Celle | NI | 66.834 | qualifiziert | Stadt Celle (Erstellung DOMUS) | Speicherverbot | „Alle Rechte vorbehalten. Vervielfältigung (auch auszugsweise) und Speicherung in elektronische „Systeme“ | a |
| Kerpen | NW | 66.585 | einfach | Arbeitskreis Mietspiegel bei der Rheinischen Immobilien | Vorbehalt | „Nachdruck und/oder Wiedergabe im Internet und anderen Kommunikationsmitteln nur mit vorheriger Genehmigung“ | b |
| Plauen | SN | 65.599 | qualifiziert | Stadt Plauen  | Speicherverbot | „Alle Rechte vorbehalten. Vervielfältigung (auch auszugsweise) und Speicherung in elektronische „Systeme“ | a |
| Fulda | HE | 65.434 | qualifiziert | Stadt Fulda  (Erstellung EMA) | Speicherverbot | „Alle Rechte vorbehalten. Es ist insbesondere nicht gestattet, ohne ausdrückliche Genehmigung der Herausgeberin die Daten des Mietspiegels oder Teile daraus zu vervielfält …“ | a |
| Schwäbisch Gmünd | BW | 64.416 | qualifiziert | Stadt Schwäbisch Gmünd (Erstellung EMA) | Speicherverbot | „Es ist insbesondere nicht gestattet, ohne ausdrückliche Genehmigung des Herausgebers die Daten des Mietspiegels oder Teile daraus zu vervielfältigen und in elektronischen …“ | a |
| Dormagen | NW | 63.799 | einfach | Haus- | Vorbehalt | „Eine Veröffentlichung des Mietspiegels ist ohne die Genehmigung der o.g. Vereine nicht gestattet“ | b |
| Offenburg | BW | 62.993 | qualifiziert | Stadt Offenburg | Speicherverbot | „Alle Rechte vorbehalten. Vervielfältigung (auch auszugsweise) und Speicherung in elektronische Systeme nur mit ausdrücklicher Genehmigung des Herausgebers.“ | a |
| Friedrichshafen | BW | 62.796 | qualifiziert | Stadt Friedrichshafen  (Erstellung EMA) | Speicherverbot | „© 2026 Stadt Friedrichshafen Alle Rechte vorbehalten. Vervielfältigung (auch auszugsweise) und Speicherung in elektronische Systeme nur mit ausdrücklicher Genehmigung des …“ | a |
| Neu-Ulm | BY | 62.641 | qualifiziert | Städte Ulm und Neu-Ulm  (Erstellung EMA) | Speicherverbot | „Es ist nicht gestattet, ohne ausdrückliche Genehmigung der beteiligten Städte die Daten der Dokumentation oder Teile daraus zu vervielfältigen und in elektronischen Syste …“ | a |
| Hürth | NW | 62.160 | einfach | Arbeitskreis Mietspiegel bei der Rheinischen Immobilien | Vorbehalt | „Nachdruck und/oder Wiedergabe im Internet und anderen Kommunikationsmitteln nur mit vorheriger Genehmigung“ | b |
| Bergheim | NW | 61.611 | einfach | Arbeitskreis Mietspiegel bei der Rheinischen Immobilien | Vorbehalt | „Nachdruck und/oder Wiedergabe im Internet und anderen Kommunikationsmitteln nur mit vorheriger Genehmigung“ | b |
| Sindelfingen | BW | 61.422 | qualifiziert | Städte Sindelfingen und Böblingen | Speicherverbot | „Alle Rechte vorbehalten. Vervielfältigung (auch auszugsweise) und Speicherung in elektronische Systeme nur mit ausdrücklicher Genehmigung des Herausgebers.“ | a |
| Wesel | NW | 60.785 | einfach | Stadt Wesel  (Erstellung IGES) | Speicherverbot | „Alle Rechte vorbehalten. Vervielfältigung (auch auszugsweise) und Speicherung in elektronische Systeme nur mit ausdrücklicher Genehmigung des Herausgebers.“ | c |
| Göppingen | BW | 58.937 | qualifiziert | Stadt Göppingen  (Erstellung EMA) | Speicherverbot | „© Stadt Göppingen. Alle Rechte vorbehalten. Es ist insbesondere nicht gestattet, ohne ausdrückliche Genehmigung der Herausgeberin die Daten des Mietspiegels oder Teile da …“ | a |
| Hameln | NI | 58.244 | einfach | Stadt Hameln  | Speicherverbot | „Alle Rechte vorbehalten. Vervielfältigung (auch auszugsweise) und Speicherung in elektronische „Systeme“ | c |
| Waiblingen | BW | 57.313 | qualifiziert | Stadt Waiblingen mit Gemeinde Korb | Speicherverbot | „Alle Rechte vorbehalten. Vervielfältigung (auch auszugsweise) und Speicherung in elektronische Systeme nur mit ausdrücklicher Genehmigung des Herausgebers.“ | a |
| Meerbusch | NW | 57.078 | einfach | Mieterverein Düsseldorf e. V. | Vorbehalt | „Eine Veröffentlichung des Mietspiegels ist ohne die Genehmigung der o.g. Vereine nicht gestattet“ | b |
| Nordhorn | NI | 56.973 | qualifiziert | Stadt Nordhorn (Erstellung IGES) | Speicherverbot | „Alle Rechte vorbehalten. Vervielfältigung (auch auszugsweise) und Speicherung in elektronische Systeme nur mit ausdrücklicher Genehmigung des Herausgebers“ | a |
| Baden-Baden | BW | 56.881 | einfach | Stadt Baden-Baden (Erstellung IGES) | Speicherverbot | „Alle Rechte vorbehalten. Vervielfältigung (auch auszugsweise) und Speicherung in elektronische Systeme nur mit ausdrücklicher Genehmigung des Herausgebers.“ | c |
| Pulheim | NW | 56.150 | einfach | Arbeitskreis Mietspiegel bei der Rheinischen Immobilien | Vorbehalt | „Nachdruck und/oder Wiedergabe im Internet und anderen Kommunikationsmitteln nur mit ausdrücklicher Genehmigung“ | b |
| Greifswald | MV | 56.092 | qualifiziert | Universitäts- und Hansestadt Greifswald (Erstellung IGES) | Speicherverbot | „Alle Rechte vorbehalten. Vervielfältigung (auch auszugsweise) und Speicherung in elektronische Systeme nur mit ausdrücklicher Genehmigung der Herausgeberin.“ | a |
| Hilden | NW | 55.157 | einfach | Stadt Hilden  | Speicherverbot | „Alle Rechte vorbehalten. Vervielfältigung (auch auszugsweise) und Speicherung in elektronische Systeme nur mit ausdrücklicher Genehmigung des Herausgebers.“ | c |
| Stralsund | MV | 54.094 | qualifiziert | Hansestadt Stralsund  (Erstellung EMA) | Speicherverbot | „Alle Rechte vorbehalten. Es ist insbesondere nicht gestattet, ohne ausdrückliche Genehmigung der Herausgeberin, die Daten des Mietspiegels oder Teile daraus zu vervielfäl …“ | a |
| Bad Salzuflen | NW | 53.958 | qualifiziert | Stadt Bad Salzuflen  | Speicherverbot | „Alle Rechte vorbehalten. Vervielfältigung (auch auszugsweise) und Speicherung in elektronische Systeme nur mit ausdrücklicher Genehmigung des Herausgebers.“ | a |
| Passau | BY | 53.039 | qualifiziert | Stadt Passau | Speicherverbot | „Das Urheberrecht liegt bei der Stadt Passau. Alle Rechte vorbehalten. Es ist insbesondere nicht gestattet, ohne ausdrückliche Genehmigung der Herausgeberin die Daten des  …“ | a |
| Neustadt an der Weinstraße | RP | 52.945 | einfach | Stadt Neustadt an der Weinstraße | Speicherverbot | „Alle Rechte vorbehalten. Vervielfältigung (auch auszugsweise) und Speicherung in elektronische „Systeme“ | c |
| Wolfenbüttel | NI | 52.604 | qualifiziert | Stadt Wolfenbüttel (Erstellung EMA) | Vorbehalt | „Das Urheberrecht liegt bei der Stadt Wolfenbüttel. Alle Rechte vorbehalten.“ | a |
| Frechen | NW | 52.309 | einfach | Arbeitskreis Mietspiegel bei der Rheinischen Immobilien | Vorbehalt | „Nachdruck und/oder Wiedergabe im Internet und anderen Kommunikationsmitteln nur mit vorheriger Genehmigung“ | b |
| Böblingen | BW | 51.483 | qualifiziert | Städte Böblingen und Sindelfingen | Speicherverbot | „Alle Rechte vorbehalten. Vervielfältigung (auch auszugsweise) und Speicherung in elektronische Systeme nur mit ausdrücklicher Genehmigung des Herausgebers.“ | a |
| Rastatt | BW | 50.741 | qualifiziert | Stadt Rastatt  | Vorbehalt | „Copyright © 2025 Stadt Rastatt. Alle Rechte vorbehalten. Abdruck (auch auszugsweise) nur mit ausdrücklicher Genehmigung der Stadt Rastatt.“ | a |
| Ravensburg | BW | 50.628 | qualifiziert | Stadt Ravensburg | Speicherverbot | „Alle Rechte vorbehalten. Vervielfältigung (auch auszugsweise) und Speicherung in elektronische Systeme nur mit ausdrücklicher Genehmigung des Herausgebers.“ | a |

> M5 01.12.2026: München, Karlsruhe, Heidelberg (Vorbehalt, Wertedatei gesperrt) und Ingolstadt (Speicherverbot) nachgetragen; die Zählungen oben (Abschnitt Zahlen) sind der Stand von R9.

## Anhang B: Gesperrte Gemeinden unter 50.000 Einwohnern (53)

| Gemeinde | Land | Einwohner | Art | Herausgeber | Sperre | Vermerk (Auszug, Seite im Register) | Gruppe |
|---|---|---:|---|---|---|---|---|
| Speyer | RP | 49.564 | qualifiziert | Stadt Speyer  (Erstellung ALP) | Speicherverbot | „Copyright beim Herausgeber: © 2025 Stadt Speyer Alle Rechte vorbehalten. Vervielfältigung (auch auszugsweise) und Speicherung in elektronische Systeme nur mit ausdrücklic …“ | a |
| Straubing | BY | 49.002 | qualifiziert | Stadt Straubing  (Erstellung EMA) | Speicherverbot | „Es ist nicht gestattet, ohne ausdrückliche Genehmigung der Stadt die Daten der Dokumentation oder Teile daraus zu vervielfältigen und in elektronischen Systemen zu speich …“ | a |
| Freising | BY | 48.928 | qualifiziert | Stadt Freising (Erstellung EMA) | Speicherverbot | „Das Urheberrecht liegt bei der Stadt Freising. Alle Rechte vorbehalten. Es ist insbesondere nicht gestattet, ohne ausdrückliche Genehmigung der Herausgeberin die Daten de …“ | a |
| Erftstadt | NW | 48.772 | einfach | Arbeitskreis bei der Rheinischen Immobilienbörse e.V.:  | Vorbehalt | „Nachdruck und/oder Wiedergabe im Internet und anderen Kommunikationsmitteln nur mit vorheriger Genehmigung“ | b |
| Hennef (Sieg) | NW | 48.188 | qualifiziert | Stadt Hennef  (Erstellung EMA) | Speicherverbot | „Das Urheberrecht liegt bei der Stadt Hennef (Sieg). Alle Rechte vorbehalten. Es ist insbesondere nicht gestattet, ohne ausdrückliche Genehmigung der Herausgeberin die Dat …“ | a |
| Dachau | BY | 47.138 | qualifiziert | Stadt Dachau (Erstellung ALP) | Speicherverbot | „Der Mietspiegel ist urheberrechtlich geschützt. Verkauf sowie Vervielfältigungen jeglicher Art, auch die Einreichung in elektronische Datensysteme, bleiben der Stadt Dach …“ | a |
| Brühl | NW | 45.555 | einfach | Arbeitskreis Mietspiegel bei der Rheinischen Immobilien (Erstellung GmbH) | Vorbehalt | „Nachdruck und/oder Wiedergabe im Internet und anderen Kommunikationsmitteln nur mit vorheriger Genehmigung“ | b |
| Wismar | MV | 43.329 | qualifiziert | Hansestadt Wismar  | Speicherverbot | „Alle Rechte vorbehalten. Vervielfältigung (auch auszugsweise) und Speicherung in elektronische „Systeme“ | a |
| Kaarst | NW | 43.295 | einfach | Haus- | Vorbehalt | „Eine Veröffentlichung des Mietspiegels ist ohne die Genehmigung der o.g. Vereine nicht gestattet.“ | b |
| Weiden in der Oberpfalz | BY | 42.453 | qualifiziert | Stadt Weiden i.d.OPf.  | Speicherverbot | „© 2024 Stadt Weiden i.d.OPf. … Alle Rechte vorbehalten. Vervielfältigung (auch auszugsweise) und Speicherung in elektronische ‚Systeme‘ nur mit ausdrücklicher Genehmigung …“ | a |
| Freiberg | SN | 41.519 | qualifiziert | Universitätsstadt Freiberg  (Erstellung EMA) | Speicherverbot | „Das Urheberrecht liegt bei der Universitätsstadt Freiberg. Alle Rechte vorbehalten. Es ist insbesondere nicht gestattet, ohne ausdrückliche Genehmigung der Herausgeberin  …“ | a |
| Neumarkt in der Oberpfalz | BY | 41.103 | qualifiziert | Stadt Neumarkt i.d.OPf. (Erstellung EMA) | Speicherverbot | „Copyright 2024 beim Herausgeber: Alle Rechte vorbehalten. Es ist insbesondere nicht gestattet, ohne ausdrückliche Genehmigung des Herausgebers die Daten des Mietenspiegel …“ | a |
| Buxtehude | NI | 40.886 | qualifiziert | Hansestadt Buxtehude  | Speicherverbot | „Alle Rechte vorbehalten. Vervielfältigung (auch auszugsweise) und Speicherung in elektronische Systeme nur mit ausdrücklicher Genehmigung des Herausgebers.“ | a |
| Schwabach | BY | 40.835 | qualifiziert | Stadt Schwabach (Erstellung DOMUS) | Speicherverbot | „Copyright beim Herausgeber: © 2024 Stadt Schwabach Alle Rechte vorbehalten. Vervielfältigung (auch auszugsweise) und Speicherung in elektronische „Systeme“ | a |
| Nürtingen | BW | 40.773 | qualifiziert | Gemeinsamer Gutachterausschuss im Landkreis Esslingen m (Erstellung EMA) | Speicherverbot | „Das Urheberrecht liegt bei den kooperierenden Städten und Gemeinden und dem Gemeinsamen Gutachterausschuss im Landkreis Esslingen als bevollmächtigter Auftraggeber. Alle  …“ | a |
| Pirna | SN | 40.128 | einfach | Große Kreisstadt Pirna | Speicherverbot | „Alle Rechte vorbehalten. Es ist insbesondere nicht gestattet, ohne ausdrückliche Genehmigung des Herausgebers die Daten des Mietspiegels oder Teile daraus zu vervielfälti …“ | c |
| Backnang | BW | 38.818 | einfach | Stadt Backnang mit Arbeitskreis Mietspiegel  (Erstellung EMA) | Speicherverbot | „Copyright beim Herausgeber … Alle Rechte vorbehalten. Es ist insbesondere nicht gestattet, ohne ausdrückliche Genehmigung des Herausgebers die Daten des Mietspiegels oder …“ | c |
| Ettlingen | BW | 38.578 | qualifiziert | Stadt Ettlingen (Erstellung EMA) | Speicherverbot | „Das Urheberrecht liegt bei der Stadt Ettlingen. Alle Rechte vorbehalten. Es ist insbesondere nicht gestattet, ohne ausdrückliche Genehmigung der Herausgeberin die Daten d …“ | a |
| Wesseling | NW | 38.106 | einfach | Arbeitskreis bei der Rheinischen Immobilienbörse e.V.:  | Vorbehalt | „Nachdruck und/oder Wiedergabe im Internet und anderen Kommunikationsmitteln nur mit vorheriger Genehmigung“ | b |
| Warendorf | NW | 37.703 | qualifiziert | Gutachterausschuss für Grundstückswerte  | Vorbehalt | „Die Mietspiegel sind urheberrechtlich geschützt. Die Marktdaten dürfen zu eigenen Zwecken verwendet werden. Eine Vervielfältigung und Verbreitung der Mietspiegel (auch au …“ | a |
| Erding | BY | 37.171 | qualifiziert | Stadt Erding (Erstellung ALP) | Speicherverbot | „Der Mietspiegel ist urheberrechtlich geschützt. Verkauf sowie Vervielfältigungen jeglicher Art, auch die Einreichung in elektronische Datensysteme, bleiben der Stadt Erdi …“ | a |
| Korschenbroich | NW | 34.600 | einfach | Haus- | Vorbehalt | „Eine Veröffentlichung des Mietspiegels ist ohne die Genehmigung der o.g. Vereine nicht gestattet.“ | b |
| Zweibrücken | RP | 33.323 | qualifiziert | Stadt Zweibrücken (Erstellung DOMUS) | Speicherverbot | „Copyright beim Herausgeber: © 2026 Stadt Zweibrücken Alle Rechte vorbehalten. Vervielfältigung (auch auszugsweise) und Speicherung in elektronische „Systeme“ | a |
| Radolfzell am Bodensee | BW | 31.734 | qualifiziert | Stadtverwaltung Radolfzell (Erstellung EMA) | Speicherverbot | „Alle Rechte vorbehalten. Vervielfältigung (auch auszugsweise) und Speicherung in elektronische Systeme nur mit ausdrücklicher Genehmigung des Herausgebers.“ | a |
| Hoyerswerda | SN | 30.759 | qualifiziert | Stadt Hoyerswerda mit Arbeitsgruppe | Speicherverbot | „Alle Rechte vorbehalten. Vervielfältigung (auch auszugsweise) und Speicherung in elektronische „Systeme“ | a |
| Rösrath | NW | 28.709 | einfach | Haus und Grund Rhein-Berg e. V.  | Vorbehalt | „Nachdruck und/oder Wiedergabe im Internet und anderen Kommunikationsmitteln nur mit ausdrücklicher Genehmigung.“ | b |
| Wangen im Allgäu | BW | 28.412 | qualifiziert | Stadt Wangen im Allgäu (Erstellung EMA) | Speicherverbot | „Das Urheberrecht liegt bei der Stadt Wangen im Allgäu. Alle Rechte vorbehalten. Es ist insbesondere nicht gestattet, ohne ausdrückliche Genehmigung der Herausgeberin die  …“ | a |
| Reinbek | SH | 28.274 | einfach | Stadt Reinbek  (Erstellung GEWOS) | Speicherverbot | „Alle Rechte vorbehalten. Vervielfältigung und/oder Speicherung in elektronische „Systeme“ | c |
| Pfaffenhofen a.d.Ilm | BY | 26.996 | qualifiziert | Stadt Pfaffenhofen a. d. Ilm (Erstellung EMA) | Speicherverbot | „Alle Rechte vorbehalten. Es ist insbesondere nicht gestattet, ohne ausdrückliche Genehmigung des Herausgebers die Daten des Mietspiegels oder Teile daraus zu vervielfälti …“ | a |
| Overath | NW | 26.663 | einfach | Haus und Grund Rhein-Berg e. V.  | Vorbehalt | „Nachdruck und/oder Wiedergabe im Internet und anderen Kommunikationsmitteln nur mit ausdrücklicher Genehmigung.“ | b |
| Neckarsulm | BW | 26.431 | einfach | Stadt Neckarsulm | Speicherverbot | „Copyright bei der Herausgeberin Alle Rechte vorbehalten. Eine Vervielfältigung für den eigenen Gebrauch einschließlich der Weitergabe an Mieter zur Begründung von Mieterh …“ | c |
| Lauf a.d.Pegnitz | BY | 26.106 | einfach | Stadt Lauf a.d.Pegnitz mit Haus & Grund Lauf (Erstellung EMA) | Speicherverbot | „Copyright beim Herausgeber: Alle Rechte vorbehalten. Es ist insbesondere nicht gestattet, ohne ausdrückliche Genehmigung des Herausgebers die Daten des Mietspiegels oder  …“ | c |
| Bedburg | NW | 25.316 | einfach | Arbeitskreis bei der Rheinischen Immobilienbörse e.V.:  | Vorbehalt | „Nachdruck und/oder Wiedergabe im Internet und anderen Kommunikationsmitteln nur mit vorheriger Genehmigung“ | b |
| Herzogenaurach | BY | 24.237 | qualifiziert | Stadt Herzogenaurach (Erstellung ALP) | Vorbehalt | siehe werte/09572132.json, freigabe_grund | a |
| Laupheim | BW | 22.839 | qualifiziert | Stadt Laupheim (Erstellung EMA) | Speicherverbot | „Das Urheberrecht liegt bei der Stadt Laupheim. Alle Rechte vorbehalten. Es ist insbesondere nicht gestattet, ohne ausdrückliche Genehmigung der Herausgeberin die Daten de …“ | a |
| Überlingen | BW | 22.735 | qualifiziert | Große Kreisstadt Überlingen | Speicherverbot | „Copyright beim Herausgeber: © 2026 Große Kreisstadt Überlingen Alle Rechte vorbehalten. Vervielfältigung (auch auszugsweise) und Speicherung in elektronische Systeme nur  …“ | a |
| Schwetzingen | BW | 21.767 | einfach | Gemeinsamer Gutachterausschuss Südwestlicher Rhein-Neck | Vorbehalt | siehe werte/08226084.json, freigabe_grund | c |
| Hockenheim | BW | 21.623 | einfach | Gemeinsamer Gutachterausschuss Südwestlicher Rhein-Neck | Vorbehalt | siehe werte/08226032.json, freigabe_grund | c |
| Elsdorf | NW | 21.424 | einfach | Arbeitskreis bei der Rheinischen Immobilienbörse e.V.:  | Vorbehalt | „Nachdruck und/oder Wiedergabe im Internet und anderen Kommunikationsmitteln nur mit vorheriger Genehmigung“ | b |
| Rheinstetten | BW | 21.267 | einfach | Stadt Rheinstetten | Speicherverbot | „Copyright bei der Herausgeberin Alle Rechte vorbehalten. Vervielfältigung (auch auszugsweise) und Speicherung in elektronische Systeme nur mit ausdrücklicher Genehmigung  …“ | c |
| Puchheim | BY | 20.858 | qualifiziert | Stadt Puchheim | Speicherverbot | „Copyright beim Herausgeber: 2024 Stadt Puchheim. Alle Rechte vorbehalten. Vervielfältigung (auch auszugsweise) und Speicherung in elektronische „Systeme“ | a |
| Bad Waldsee | BW | 20.838 | qualifiziert | Stadt Bad Waldsee (Erstellung EMA) | Speicherverbot | „Das Urheberrecht liegt bei der Stadt Bad Waldsee. Alle Rechte vorbehalten. Es ist insbesondere nicht gestattet, ohne ausdrückliche Genehmigung der Herausgeberin die Daten …“ | a |
| Kürten | NW | 20.033 | einfach | Haus und Grund Rhein-Berg e. V.  | Vorbehalt | „Nachdruck und/oder Wiedergabe im Internet und anderen Kommunikationsmitteln nur mit ausdrücklicher Genehmigung.“ | b |
| Odenthal | NW | 15.782 | einfach | Haus und Grund Rhein-Berg e. V.  | Vorbehalt | „Nachdruck und/oder Wiedergabe im Internet und anderen Kommunikationsmitteln nur mit ausdrücklicher Genehmigung.“ | b |
| Eppelheim | BW | 15.663 | einfach | Gemeinsamer Gutachterausschuss Südwestlicher Rhein-Neck | Vorbehalt | siehe werte/08226018.json, freigabe_grund | c |
| Brühl | BW | 14.328 | einfach | Gemeinsamer Gutachterausschuss Südwestlicher Rhein-Neck | Vorbehalt | siehe werte/08226009.json, freigabe_grund | c |
| Feucht | BY | 13.714 | einfach | Markt Feucht mit Haus & Grund Nürnberg und Mieterverein (Erstellung EMA) | Speicherverbot | „Copyright beim Herausgeber: Alle Rechte vorbehalten. Es ist insbesondere nicht gestattet, ohne ausdrückliche Genehmigung des Herausgebers die Daten des Mietspiegels oder  …“ | c |
| Ketsch | BW | 13.117 | einfach | Gemeinsamer Gutachterausschuss Südwestlicher Rhein-Neck | Vorbehalt | siehe werte/08226037.json, freigabe_grund | c |
| Oftersheim | BW | 12.272 | einfach | Gemeinsamer Gutachterausschuss Südwestlicher Rhein-Neck | Vorbehalt | siehe werte/08226062.json, freigabe_grund | c |
| Plankstadt | BW | 10.644 | einfach | Gemeinsamer Gutachterausschuss Südwestlicher Rhein-Neck | Vorbehalt | siehe werte/08226063.json, freigabe_grund | c |
| Allensbach | BW | 7.353 | qualifiziert | Stadt Konstanz (Erstellung EMA) | Speicherverbot | „Das Urheberrecht liegt bei den Kommunen Konstanz, Allensbach und Reichenau. Alle Rechte vorbehalten. Es ist insbesondere nicht gestattet, ohne ausdrückliche Genehmigung d …“ | a |
| Altlußheim | BW | 6.317 | einfach | Gemeinsamer Gutachterausschuss Südwestlicher Rhein-Neck | Vorbehalt | siehe werte/08226003.json, freigabe_grund | c |
| Reichenau | BW | 5.189 | qualifiziert | Stadt Konstanz (Erstellung EMA) | Speicherverbot | „Das Urheberrecht liegt bei den Kommunen Konstanz, Allensbach und Reichenau. Alle Rechte vorbehalten. Es ist insbesondere nicht gestattet, ohne ausdrückliche Genehmigung d …“ | a |
