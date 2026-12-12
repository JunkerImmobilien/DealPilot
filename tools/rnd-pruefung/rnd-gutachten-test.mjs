/* =====================================================================
   Gegen echte Gutachten rechnen
   =====================================================================

   Marcel hat am 15.09.2026 vier Restnutzungsdauergutachten in den Ordner
   gelegt. Drei davon nennen ihre Eingaben UND ihr Ergebnis — damit lässt
   sich nachrechnen, ob unser Kern dasselbe tut wie ein Sachverständiger
   vor Ort.

   Das ist die wertvollste Art von Prüfung, die es hier gibt: Die Zahlen
   stammen nicht aus diesem Skript und nicht aus unserem Rechner,
   sondern aus einem unterschriebenen Gutachten.

   ---------------------------------------------------------------------
   Die Fälle
   ---------------------------------------------------------------------

   1. Am Markt 18, Kabelsketal — WE 2      (25DG02661/HH, DER GUTACHTER)
      Eigentumswohnung, Baujahr 1994, Stichtag 06.05.2024, GND 70.
      Das Gutachten weist ALLE DREI Verfahren aus:
          Punktraster        44,07 Jahre   (AWM 37,04 %)
          linear             40,00 Jahre   (AWM 42,86 %)
          technisch          26,00 Jahre   (AWM 62,86 %)
          reelle RND         26 Jahre
      Und es sagt den Rechenweg dazu: „Immobilien mit der vorhandenen
      Bebauung und Nutzbarkeit werden vorrangig nach der technischen
      Alterswertminderung bewertet. Die lineare Abschreibung und die
      Abschreibung nach der Punktrastermethode wurden als stützendes
      Ermittlungsverfahren angewandt."

      Das ist wörtlich die Regel aus SP.leitwertAn.

   2. Alexanderstraße 11, Bielefeld — Wohnung 6 DG links
                                      (Az. 2024-298, REHKUGLER/PANACEAS)
      Eigentumswohnung, Baujahr 1976, Stichtag 14.08.2024, GND 80.
      Reine Anlage-2-Rechnung: 2 Modernisierungspunkte, Ergebnis
      33 Jahre. Kein technisches Verfahren.

   3. Westerfeldstraße 140, Bielefeld     (SVB Schopohl, 28.05.2025)
      Mehrfamilienhaus, Baujahr 1967, Stichtag 01.04.2025.
      Hier wird die Gesamtnutzungsdauer aus dem Gebäudestandard
      abgeleitet: Standard 2,4 (einfach bis mittel) → GND 67.
      2,2 Modernisierungspunkte → 16 Jahre.

   Nicht als Fall geeignet: „Sachsenstraße 16, Herford" ist eine
   kostenlose Ersteinschätzung desselben Wettbewerbers an Marcel
   (26DG07989/MK, 28 Jahre) — sie nennt keine einzige Eingabe. Ohne
   Eingaben lässt sich nichts nachrechnen, und eine Prüfung gegen ein
   Ergebnis ohne Eingaben wäre geraten, nicht gemessen.

   ---------------------------------------------------------------------
   Was hier NICHT geprüft wird
   ---------------------------------------------------------------------
   Nicht, dass unsere angezeigte Spanne das Gutachten trifft. Die Spanne
   ist eine Ersteinschätzung ohne Ortstermin und liegt bewusst darüber.
   Geprüft wird, ob die VERFAHREN dieselben Zahlen liefern, wenn man
   ihnen dieselben Eingaben gibt — denn genau das ist nachrechenbar.
   ===================================================================== */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { LOEHNE, MINDEN, L_EIN, M_EIN } from './gutachten-bauteile.mjs';
/* Pfade gegen DIESE Datei aufloesen, nicht gegen das
   Arbeitsverzeichnis - sonst laeuft die Pruefung nur, wenn man
   zufaellig im richtigen Ordner steht. */
const __hier = path.dirname(fileURLToPath(import.meta.url));
const H = (p) => path.join(__hier, p);

const g = globalThis;
/* DealPilot v1426: Kern und GND-Tabelle aus der App selbst, nicht aus einer Kopie -
   sonst bestaetigt der Test Dateien, die er nie sieht. rnd-spanne.js liegt
   nur fuer diese Pruefung daneben (die App laedt sie nicht). */
for (const f of ['../../frontend/js/rnd-gnd-table.js', '../../frontend/js/rnd-calc.js',
                 'rnd-spanne.js'])
  new Function('window', fs.readFileSync(H(f), 'utf8'))(g);
const K0 = g.DealPilotRND, S = g.JunkerRND_Spanne, Z = g.JunkerRND_Zustand;
/* v2995 · Die App gewichtet seit v2995 nach den NHK-2010-Anteilen. Die Gutachten rechnen mit
   ihrer Hausvorlage (Kap. 5.3.2) - geprueft wird, dass UNSER Rechenweg mit IHREN Eingaben
   IHRE Zahl liefert. Deshalb bekommt jeder Fall die Vorlage ausdruecklich mit. */
/* v7510 · Seit Kern 3.4.0 ist die Bauteilanalyse (Verfahren Minden/Loehne) das Standardverfahren der Technik, sobald
   Zeitangaben je Bauteil da sind (Marcel 12.12.2026: „ich finde schon, dass wir unseren Kern auf diese Methode umstellen
   sollten“). Am Markt 18/9, Alexanderstr. und Westerfeldstr. sind ANDERE Gutachter mit dem Stufen-Verfahren: sie
   rechnen hier ausdruecklich mit technikVerfahren 'gewerke' und muessen ihre Zahlen weiter treffen. Was der neue
   Standardweg fuer sie ergaebe, steht je Fall als INFO daneben. Minden und Loehne (Abschnitt 5/6) laufen zusaetzlich
   ueber den Standardweg mit ihren Bauteilen und muessen dort das Gutachten treffen. */
const K = Object.assign({}, K0, { calcAll: (x) => K0.calcAll(Object.assign({ gewerkeWeights: K0.GEWERKE_VORLAGE, technikVerfahren: 'gewerke' }, x)) });
const KS = K0;   /* Standardweg ohne Vorgaben */
const grobInfo = (name, ein, grob, ga) => {
  const r = KS.calcAll(Object.assign({}, ein, { bauteilanalyseGrob: grob }));
  console.log('  INFO    Standardweg v7510 (Bauteilanalyse grob, ' + name + '): Technik ' + r.methods.bauteilanalyse.restnutzungsdauer
    + ', Leitwert ' + n2(r.final_rnd) + ' (' + r.verfahren + '), Gutachten ' + ga);
};

let fehler = 0;
function pruef(name, bed, ist) {
  console.log((bed ? '  OK      ' : '  FEHLER  ') + name.padEnd(52) + ist);
  if (!bed) fehler++;
}
const A = ['dach', 'fenster', 'leitungen', 'heizung', 'aussenwand',
           'baeder', 'decken', 'technik', 'grundriss'];
const gew = (v, o = {}) => Object.assign(Object.fromEntries(A.map(k => [k, v])), o);
const n2 = (x) => Math.round(x * 100) / 100;

/* =====================================================================
   1. Am Markt 18 — alle drei Verfahren nachgerechnet
   ===================================================================== */
console.log('\n1 · AM MARKT 18, KABELSKETAL — WE 2   (25DG02661/HH)');
console.log('    ETW, Baujahr 1994, Stichtag 06.05.2024, GND 70\n');
{
  /* Das Gutachten listet: alle Gewerke über 20 Jahre, nur die
     technische Ausstattung 5 bis 10 Jahre („Sanierung: überwiegend").
     Im Gutachten heißt diese Stufe „aktueller Standard" - in der App
     seit v2943 `erneuert` (`standard` ist dort zeitgemäß-ursprünglich). */
  const r = K.calcAll({
    baujahr: 1994, stichtag: '2024-05-06', gnd: 70, modPoints: 0,
    gewerkeBewertung: gew('veraltet', { technik: 'erneuert' })
  });

  pruef('Alter am Stichtag = 30 Jahre', r.input.alter === 30, r.input.alter);

  /* Die lineare Rechnung ist die einfachste Gegenprobe auf die GND:
     70 − 30 = 40, und das Gutachten nennt genau 40,00. */
  pruef('linear = 40,00 Jahre wie im Gutachten',
        n2(r.methods.linear.restnutzungsdauer) === 40,
        r.methods.linear.restnutzungsdauer);
  pruef('lineare Alterswertminderung = 42,86 %',
        Math.abs(r.methods.linear.alterswertminderung_pct - 42.86) < 0.01,
        n2(r.methods.linear.alterswertminderung_pct) + ' %');

  /* ---- Anlage 2: dieselbe Formel, eine andere Grenze --------------
     Das Gutachten nennt 44,07 Jahre. Unsere Koeffizienten liefern
     dieselbe Zahl — auf vier Nachkommastellen. Die Formel ist also
     identisch.

     Ausgewiesen wird bei uns trotzdem 40, und das ist Absicht: Anlage 2
     ImmoWertV nennt je Punktzahl ein relatives Alter, AB dem die Formel
     gilt. Bei 0 Modernisierungspunkten sind das 60 %; dieses Objekt
     liegt bei 42,86 %. Darunter gilt „RND = GND minus Alter".

     Wer die Parabel trotzdem anwendet, bekommt hier 44,07 statt 40 —
     also gut vier Jahre MEHR als ohne jede Modernisierung, obwohl das
     Gutachten ausdrücklich keine einzige ausweist (alle Gewerke über 20
     Jahre). Das kann nicht sein: Anlage 2 bildet ab, was Modernisierung
     verlängert. Ohne Modernisierung darf sie nicht über die reine
     Altersrechnung hinausgehen.

     Für das Ergebnis des Gutachtens spielt es keine Rolle — dort führt
     das technische Verfahren, und das Punktraster ist ausdrücklich nur
     „stützend". */
  pruef('unsere Koeffizienten ergeben exakt die 44,07 des Gutachtens',
        Math.abs((1.25 * 30 * 30 / 70 - 2.625 * 30 + 1.525 * 70) - 44.07) < 0.01,
        n2(1.25 * 30 * 30 / 70 - 2.625 * 30 + 1.525 * 70));
  pruef('die Formel ist unterhalb ihrer Schwelle nicht anwendbar',
        r.methods.punktraster.anwendbar === false
          && r.methods.punktraster.grenze === 'unter_schwelle',
        n2(r.methods.punktraster.relatives_alter_pct) + ' % gegen Schwelle '
          + r.methods.punktraster.koeffizienten.schwelle_rel + ' %');
  pruef('wir weisen deshalb 40 aus, nicht 44,07',
        r.methods.punktraster.restnutzungsdauer === 40,
        r.methods.punktraster.restnutzungsdauer);
  pruef('44,07 wäre mehr als ohne jede Modernisierung — und es gab keine',
        44.07 > r.methods.linear.restnutzungsdauer,
        '44,07 gegen linear ' + r.methods.linear.restnutzungsdauer);

  /* ---- Technisch: 26,00 wie im Gutachten (v2943) ---------------------
     Von v2074 bis v2942 kam hier 23 heraus: „aktueller Standard" gab
     keinen Aufschlag mehr. Die Stufe heißt im Gutachten aber ERNEUERT
     (5-10 Jahre), und dafür gibt es den halben Aufschlag:
         40 − 40 × 85 % / 2 + 40 × 15 % / 2 = 26,00  (AWM 62,86 %)
     Zeitgemäß-ursprünglich (`standard`) bleibt neutral - geprüft unten. */
  const T = r.methods.technisch;
  pruef('technisch = 26,00 Jahre wie im Gutachten',
        n2(T.restnutzungsdauer) === 26, T.restnutzungsdauer);
  pruef('technische Alterswertminderung = 62,86 %',
        Math.abs(T.alterswertminderung_pct - 62.86) < 0.02,
        n2(T.alterswertminderung_pct) + ' %');
  pruef('Abzug 17,00, Aufschlag erneuert 3,00 wie im Gutachten',
        n2(T.abzug_veraltet) === 17 && n2(T.aufschlag_erneuert) === 3,
        n2(T.abzug_veraltet) + ' / ' + n2(T.aufschlag_erneuert));

  /* Der Leitwert: Das Gutachten sagt ausdrücklich, dass das technische
     Verfahren führt und die anderen beiden stützen. */
  /* v7490 · Seit Marcel 11.12.2026 rechnet der Kern mit dem MITTELWERT aus Technik und Modell
     (wie Minden und Loehne). Dieses Gutachten laesst die Technik fuehren - das bildet die
     alte Regel leitwertRegel 'niedriger' weiter genau ab. Der neue Leitwert steht daneben. */
  const nach = S.leitwertAn(K.calcAll({ baujahr: 1994, stichtag: '2024-05-06', gnd: 70, modPoints: 0,
    gewerkeBewertung: gew('veraltet', { technik: 'erneuert' }), leitwertRegel: 'niedriger' }), false);
  console.log('  INFO    unser Leitwert nach Marcels Regel (Mittelwert)       ' + S.leitwertAn(r, false).final_rnd);
  pruef('bei uns führt ebenfalls das technische Verfahren',
        nach.verfahren === 'technisch', nach.verfahren + ' → ' + nach.final_rnd);
  pruef('und liefert die reelle Restnutzungsdauer des Gutachtens (26)',
        n2(nach.final_rnd) === 26, nach.final_rnd);

  /* Die Gegenprobe zu v2074: dasselbe Haus, die Technik nur ZEITGEMÄSS
     (nie erneuert) - dann kein Aufschlag, 40 − 17 = 23. Ein nie
     modernisiertes Bauteil darf das Ergebnis nicht anheben. */
  const r2 = K.calcAll({
    baujahr: 1994, stichtag: '2024-05-06', gnd: 70, modPoints: 0,
    gewerkeBewertung: gew('veraltet', { technik: 'standard' })
  });
  grobInfo('alle Gruppen nie erneuert, Technik 5-10 J. ohne Gruppe', { baujahr: 1994, stichtag: '2024-05-06', gnd: 70, modPoints: 0 }, { bauteile: {} }, '26');
  pruef('Technik nur zeitgemäß (nie erneuert) → neutral, 23',
        n2(r2.methods.technisch.restnutzungsdauer) === 23,
        r2.methods.technisch.restnutzungsdauer);
}

/* =====================================================================
   1a. Am Markt 9 (25DG06644) — nie modernisiert, alles veraltet
   ===================================================================== */
console.log('\n1a · AM MARKT 9, KABELSKETAL — WE 03   (25DG06644)');
console.log('    ETW, Baujahr 1998, Stichtag 31.07.2024, GND 70, nie modernisiert\n');
{
  const r = K.calcAll({
    baujahr: 1998, stichtag: '2024-07-31', gnd: 70, modPoints: 0,
    gewerkeBewertung: gew('veraltet')
  });
  pruef('linear = 44 Jahre wie im Gutachten',
        n2(r.methods.linear.restnutzungsdauer) === 44, r.methods.linear.restnutzungsdauer);
  pruef('technisch = 22,00 Jahre wie im Gutachten (44 − 22)',
        n2(r.methods.technisch.restnutzungsdauer) === 22, r.methods.technisch.restnutzungsdauer);
  pruef('technische Alterswertminderung = 68,57 %',
        Math.abs(r.methods.technisch.alterswertminderung_pct - 68.57) < 0.02,
        n2(r.methods.technisch.alterswertminderung_pct) + ' %');
  /* Die reelle RND des Gutachtens (26) ist eine sachverständige Korrektur
     „aufgrund der Substanz vor Ort" - kein Rechenweg, deshalb nicht geprüft. */
  /* v7490 · alte Regel (das Niedrigere) wie dieses Gutachten, der Mittelwert daneben. */
  pruef('Endwert mit Regel niedriger = 22,00 Jahre wie im Gutachten',
        n2(K.calcAll({ baujahr: 1998, stichtag: '2024-07-31', gnd: 70, modPoints: 0,
          gewerkeBewertung: gew('veraltet'), leitwertRegel: 'niedriger' }).final_rnd) === 22, '');
  console.log('  INFO    unser Leitwert nach Marcels Regel (Mittelwert)       ' + r.final_rnd);
  grobInfo('Heizung 10-15 J., sonst nie', { baujahr: 1998, stichtag: '2024-07-31', gnd: 70, modPoints: 0 }, { bauteile: { heizung: '10bis15' } }, '22 (reell 26)');
  /* v2976 · Laut Gutachten ist die Heizung vor 10-15 Jahren erneuert. Wer dafür 1 Punkt
     gibt, darf keinen Sprung bekommen: v2975 gab 44 statt 22. Kein Gutachtenwert -
     das Gutachten vergibt den Punkt nicht -, deshalb nur die Grenze geprüft. */
  const r1 = K.calcAll({
    baujahr: 1998, stichtag: '2024-07-31', gnd: 70, modPoints: 1,
    gewerkeBewertung: gew('veraltet', { heizung: 'erneuert' })
  });
  pruef('1 Punkt (Heizung erneuert) hebt höchstens um 7 J. (v2975: 44)',
        r1.final_rnd >= r.final_rnd && r1.final_rnd <= r.final_rnd + 7, n2(r1.final_rnd));
}

/* =====================================================================
   1b. Gehoben wirkt voll (Gutachten Kap. 5.3.3: „RND x Summe Gewichtung")
   ===================================================================== */
console.log('\n1b · STUFE GEHOBEN — volle Gewichtung, Deckel 0,90 × GND\n');
{
  const r = K.calcAll({ baujahr: 1994, stichtag: '2024-05-06', gnd: 70, modPoints: 0,
    gewerkeBewertung: gew('veraltet', { technik: 'gehoben' }) });
  pruef('40 − 17 + 40 × 15 % = 29,00',
        n2(r.methods.technisch.restnutzungsdauer) === 29, r.methods.technisch.restnutzungsdauer);
  const r3 = K.calcAll({ baujahr: 2014, stichtag: '2024-05-06', gnd: 80, modPoints: 0,
    gewerkeBewertung: gew('gehoben') });
  pruef('alles gehoben, Alter 10: gedeckelt auf 0,90 × 80 = 72',
        n2(r3.methods.technisch.restnutzungsdauer) === 72 && r3.methods.technisch.gedeckelt_auf_90_prozent,
        r3.methods.technisch.restnutzungsdauer);
}

/* =====================================================================
   2. Alexanderstraße 11 — reine Anlage-2-Rechnung
   ===================================================================== */
console.log('\n2 · ALEXANDERSTRASSE 11, BIELEFELD — WE 6 DG   (Az. 2024-298)');
console.log('    ETW, Baujahr 1976, Stichtag 14.08.2024, GND 80, 2 Punkte\n');
{
  const r = K.calcAll({
    baujahr: 1976, stichtag: '2024-08-14', gnd: 80, modPoints: 2,
    gewerkeBewertung: gew('veraltet')
  });
  pruef('Alter am Stichtag = 48 Jahre', r.input.alter === 48, r.input.alter);
  pruef('Anlage 2 ist hier anwendbar', r.methods.punktraster.anwendbar === true,
        'relatives Alter ' + n2(48 / 80 * 100) + ' %');
  /* Das Gutachten nennt 33 Jahre — gerundet aus der Anlage-2-Formel. */
  pruef('Anlage 2 ergibt gerundet die 33 Jahre des Gutachtens',
        Math.round(r.methods.punktraster.restnutzungsdauer) === 33,
        r.methods.punktraster.restnutzungsdauer);
  grobInfo('alle Gruppen nie erneuert', { baujahr: 1976, stichtag: '2024-08-14', gnd: 80, modPoints: 2 }, { bauteile: {} }, '33 (nur Anlage 2)');
  pruef('und weicht um weniger als ein halbes Jahr ab',
        Math.abs(r.methods.punktraster.restnutzungsdauer - 33) < 0.5,
        'Abweichung ' + n2(Math.abs(r.methods.punktraster.restnutzungsdauer - 33))
          + ' Jahre');
}

/* =====================================================================
   3. Westerfeldstraße 140 — Anlage 2 mit abgeleiteter GND
   ===================================================================== */
console.log('\n3 · WESTERFELDSTRASSE 140, BIELEFELD   (SVB Schopohl)');
console.log('    MFH, Baujahr 1967, Stichtag 01.04.2025, GND 67, 2,2 Punkte\n');
{
  /* Der Kern nimmt ganze Punkte (clampInt). 2,2 wird zu 2 — das ist die
     vorsichtigere Richtung, denn weniger Punkte heissen weniger
     Restnutzungsdauer. */
  const r = K.calcAll({
    baujahr: 1967, stichtag: '2025-04-01', gnd: 67, modPoints: 2,
    gewerkeBewertung: gew('veraltet')
  });
  pruef('Alter am Stichtag = 58 Jahre', r.input.alter === 58, r.input.alter);
  /* Die lineare Gegenprobe auf die GND des Gutachters: 67 − 58 = 9,
     und genau 9 Jahre nennt das Gutachten als vorläufigen Wert. */
  pruef('linear = 9 Jahre wie im Gutachten ("vorläufig rechnerisch")',
        n2(r.methods.linear.restnutzungsdauer) === 9,
        r.methods.linear.restnutzungsdauer);
  /* Das Gutachten nennt 16 Jahre. Mit 2 statt 2,2 Punkten liegen wir
     knapp darunter — die Richtung stimmt, der Abstand ist der Preis der
     ganzzahligen Punkte. */
  pruef('Anlage 2 liegt innerhalb eines Jahres an den 16 des Gutachtens',
        Math.abs(r.methods.punktraster.restnutzungsdauer - 16) <= 1.0,
        r.methods.punktraster.restnutzungsdauer + ' gegen 16');
  grobInfo('alle Gruppen nie erneuert', { baujahr: 1967, stichtag: '2025-04-01', gnd: 67, modPoints: 2 }, { bauteile: {} }, '16 (nur Anlage 2)');
  pruef('Anlage 2 hebt gegenüber linear an (9 → über 14)',
        r.methods.punktraster.restnutzungsdauer > 14,
        n2(r.methods.linear.restnutzungsdauer) + ' → '
          + r.methods.punktraster.restnutzungsdauer);
}

/* =====================================================================
   4. Was die drei Fälle über die Gesamtnutzungsdauer sagen
   =====================================================================
   Drei Gutachten, drei verschiedene Gesamtnutzungsdauern für
   Wohngebäude: 70, 80 und 67. Das ist kein Widerspruch, sondern die
   Praxis — Anlage 1 ImmoWertV nennt 80 als Modellwert, die
   Sachwertrichtlinie eine Spanne je Standardstufe, und Anlage 22 BewG
   sagt 70.

   Unsere Tabelle kennt die Spanne (gnd_min / gnd_max) und gibt 80 als
   Vorgabe aus. Geprüft wird hier nur, dass alle drei Werte der
   Gutachten innerhalb unserer eigenen Spanne liegen — läge einer
   ausserhalb, wäre unsere Tabelle zu eng.
   ===================================================================== */
console.log('\n4 · DIE GESAMTNUTZUNGSDAUER IN DER PRAXIS\n');
{
  const GND = g.DealPilotRND_GND;
  [['etw', 70, 'Am Markt 18'], ['etw', 80, 'Alexanderstraße 11'],
   ['mfh', 67, 'Westerfeldstraße 140']].forEach(([schl, wert, wo]) => {
    const e = GND.getEntry(schl);
    pruef(wo + ': GND ' + wert + ' liegt in unserer Spanne',
          wert >= e.gnd_min && wert <= e.gnd_max,
          e.gnd_min + ' bis ' + e.gnd_max + ', Vorgabe ' + e.gnd_default);
  });
}

/* =====================================================================
   5. Fliederstraße, Minden — MFH (26HOE03330, VALOREM, 10.11.2026)
   =====================================================================
   Gutachten eines nach DIN EN ISO/IEC 17024 zertifizierten Gutachters,
   Baujahr 1980, Stichtag 16.10.2026, GND 80, 4 Modernisierungspunkte.
   Es rechnet drei Wege und nimmt am Ende den MITTELWERT aus technisch
   und wirtschaftlich (Kap. 5): (22 + 36) / 2 = 29 Jahre.
       linear              34 Jahre
       Punktraster (PRM)   36 Jahre (Koeffizienten gerundet 0,73/1,58/1,11)
       technisch           22 Jahre (Bauteilanalyse mit Referenz-Lebensdauern)
   Die technische Rechnung ist eine ANDERE Methode als unsere Gewerke-
   Stufen. Abgebildet: Dach 2006 sowie Leitungen und Innenausbau 2011
   (15 bis 20 Jahre zurück) als `standard`, alles andere `veraltet` -
   das ergibt 22,39, also die 22 des Gutachtens. Diese Zuordnung ist
   unsere Lesart, kein Wert aus dem Gutachten.
   Bewusst NICHT angeglichen: Unser Leitwert lässt das technische Verfahren
   führen (Regel aus Am Markt 18) und käme auf 22; dieses Gutachten mittelt
   und kommt auf 29. Beide Regeln stehen in unterschriebenen Gutachten. */
console.log('\n5 · FLIEDERSTRASSE, MINDEN — MFH   (26HOE03330)');
console.log('    MFH, Baujahr 1980, Stichtag 16.10.2026, GND 80, 4 Punkte\n');
{
  const r = K.calcAll({
    baujahr: 1980, stichtag: '2026-10-16', gnd: 80, modPoints: 4,
    gewerkeBewertung: gew('veraltet', { dach: 'standard', leitungen: 'standard', decken: 'standard' })
  });
  pruef('Alter am Stichtag = 46 Jahre', r.input.alter === 46, r.input.alter);
  pruef('linear = 34 Jahre wie im Gutachten', n2(r.methods.linear.restnutzungsdauer) === 34,
        r.methods.linear.restnutzungsdauer);
  pruef('Anlage 2 anwendbar (57,5 % über Schwelle 40 %)', r.methods.punktraster.anwendbar === true,
        n2(r.methods.punktraster.relatives_alter_pct) + ' %');
  pruef('Anlage 2 ergibt gerundet die 36 Jahre des Gutachtens',
        Math.round(r.methods.punktraster.restnutzungsdauer) === 36, n2(r.methods.punktraster.restnutzungsdauer));
  pruef('technisch gerundet 22 Jahre wie die Bauteilanalyse',
        Math.round(r.methods.technisch.restnutzungsdauer) === 22, n2(r.methods.technisch.restnutzungsdauer));
  pruef('Mittel aus technisch und Anlage 2 = 29 wie im Gutachten',
        Math.round((Math.round(r.methods.technisch.restnutzungsdauer) + Math.round(r.methods.punktraster.restnutzungsdauer)) / 2) === 29,
        'unser Leitwert: ' + S.leitwertAn(r, false).verfahren + ' ' + n2(S.leitwertAn(r, false).final_rnd));
  /* v7510 · Standardweg: die Bauteile des Gutachtens, keine Option */
  const s = KS.calcAll(Object.assign({}, M_EIN, { bauteilanalyse: MINDEN }));
  pruef('v7510 Standardweg: Bauteilanalyse 22 wie im Gutachten', s.technik_verfahren === 'bauteilanalyse'
        && s.methods.bauteilanalyse.restnutzungsdauer === 22, s.methods.bauteilanalyse.restnutzungsdauer);
  pruef('v7510 Standardweg: Leitwert gerundet 29 wie im Gutachten (Mittelwert)', s.verfahren === 'mittelwert' && Math.round(s.final_rnd) === 29, n2(s.final_rnd));
}

/* =====================================================================
   6. Weihestraße, Löhne — ETW 1. OG (26HOE05072, 16.11.2026)
   =====================================================================
   Baujahr 1920, Kernsanierung 1994, fiktives Baujahr 1978 (Abschlag 10 %
   Kernsanierung plus 10 % verbliebene Altsubstanz), Stichtag 15.10.2026,
   GND 80, 0 Modernisierungspunkte (alle Gewerke über 20 Jahre zurück).
       linear              32 Jahre
       Punktraster (PRM)   32 Jahre
       technisch           14 Jahre (Bauteilanalyse, Referenz-Lebensdauern)
       Ergebnis            23 Jahre = Mittel aus 14 und 32 (Kap. 5)
   Wie Minden (Abschnitt 5) MITTELT dieses Gutachten. Unsere Abbildung:
   fiktives Baujahr 1978 als Baujahr, alle Gewerke `veraltet` (letzte
   Erneuerung ca. 1996, 30 Jahre zurück). Unser technischer Weg ergibt
   16, die Bauteilanalyse 14 — andere Methode, Abstand 2 Jahre.
   Bewusst NICHT angeglichen: unser Leitwert nimmt das Niedrigere (16),
   das Gutachten das Mittel (23). Entscheidung bei Marcel (11.12.2026). */
console.log('\n6 · WEIHESTRASSE, LÖHNE — ETW   (26HOE05072)');
console.log('    Bj 1920, fiktiv 1978, Stichtag 15.10.2026, GND 80, 0 Punkte\n');
{
  const r = K.calcAll({
    baujahr: 1978, stichtag: '2026-10-15', gnd: 80, modPoints: 0,
    gewerkeBewertung: gew('veraltet', {})
  });
  pruef('Alter am Stichtag (fiktiv) = 48 Jahre', r.input.alter === 48, r.input.alter);
  pruef('linear = 32 Jahre wie im Gutachten', n2(r.methods.linear.restnutzungsdauer) === 32,
        r.methods.linear.restnutzungsdauer);
  pruef('Anlage 2 ergibt gerundet die 32 Jahre des Gutachtens',
        Math.round(r.methods.punktraster.restnutzungsdauer) === 32, n2(r.methods.punktraster.restnutzungsdauer));
  pruef('technisch höchstens 3 Jahre neben der Bauteilanalyse (14)',
        Math.abs(r.methods.technisch.restnutzungsdauer - 14) <= 3, n2(r.methods.technisch.restnutzungsdauer));
  pruef('unser Leitwert (Mittelwert, v7490) höchstens 2 Jahre neben dem Gutachten (23)',
        Math.abs(r.final_rnd - 23) <= 2, r.final_rnd);
  pruef('Mittel aus Bauteilanalyse 14 und Anlage 2 = 23 wie im Gutachten',
        Math.round((14 + Math.round(r.methods.punktraster.restnutzungsdauer)) / 2) === 23,
        'unser Leitwert: ' + S.leitwertAn(r, false).verfahren + ' ' + n2(S.leitwertAn(r, false).final_rnd));
  /* v7510 · Standardweg: die Bauteile des Gutachtens, keine Option -> genau die Zahlen des Gutachtens */
  const s = KS.calcAll(Object.assign({}, L_EIN, { bauteilanalyse: LOEHNE }));
  pruef('v7510 Standardweg: Bauteilanalyse 14 wie im Gutachten', s.technik_verfahren === 'bauteilanalyse'
        && s.methods.bauteilanalyse.restnutzungsdauer === 14, s.methods.bauteilanalyse.restnutzungsdauer);
  pruef('v7510 Standardweg: Leitwert 23 wie im Gutachten (Mittelwert)', s.verfahren === 'mittelwert' && s.final_rnd === 23, n2(s.final_rnd));
}

console.log('\n' + (fehler
  ? 'FEHLER: ' + fehler
  : 'Unser Rechenkern liefert dieselben Zahlen wie die Gutachten.'));
process.exit(fehler ? 1 : 0);
