// v4 (10.12.2026): neue Szenen neu (Quick-Check neu gerechnet), dialog, handschlag, bankV4, raus. Ton der Gesprächsclips steckt im Clip
//   (fertig geschnitten per ffmpeg, Marcel = Stimmklon, Maklerin und Berater = Stimme des Clips), Untertitel dazu über Takes mit 5. Feld true (stumm).
// Zeitplan „Vom Auto bis zur Bank“ v3 aus plan.json (v3: jede Bildschirmszene vertont, Marcel als Bild-im-Bild, MPI 708 und Stufe 3 Bericht 709).
// Aus v2: Übergang: Blende über Schwarz (8 Bilder rein, 10 raus).
// KEINE Musik (Marcel 10.12.2026): nur Stimmen und leise Geräusche je Szene. Lautheit danach per ffmpeg auf −15 LUFS (rendern.sh).
// Plätze mit Marcel (plan.json "plaetze"): ohne Clip gekennzeichnete Tafel, mit Clip der KI-Clip aus public.
import React from 'react';
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { ladeSchriften, CL } from './theme';
import { Untertitel, Hinweis } from './teile';
import { Start, Auto, Hochladen, Sprach, AnsichtSzene, ZahlKarte, Preisband, Botschaft, Treppe, Zuschlag, Bank, Schluss, Outro, Platz, Aussteigen, Raus, Gespraech, BankV4 } from './szenen2';
import PLAN from './plan.json';
import WOERTER from './woerter.json';

export const FPS = 30;
type Ton = [string, number, boolean, string?, boolean?];
type Eintrag = { id: string; s: number; toene?: Ton[]; sfx?: string };
type W = { w: string; s: number; e: number };
const TEXTE = PLAN.texte as Record<string, string>;
const VOR = (PLAN as unknown as { vorschlaege: Record<string, string | null> }).vorschlaege;
const P = (PLAN as unknown as { plaetze: Record<string, Platz> }).plaetze;
const WW = WOERTER as Record<string, W[]>;

const einsatz = (x: Eintrag, take: string) => { const t = (x.toene || []).find((y) => y[0] === take); if (!t) throw new Error('Take fehlt: ' + x.id + ' ' + take); return t[1]; };
const wortNr = (x: Eintrag, take: string, i: number) => Math.round((einsatz(x, take) + WW[take][i].s) * FPS);
const ende = (x: Eintrag, take: string) => { const ww = WW[take]; return Math.round((einsatz(x, take) + ww[ww.length - 1].e) * FPS); };

const HINWEIS: Record<string, string> = {
  unterlagen: 'Beispielhaus, fiktive Testunterlagen. Ansicht „Unterlagen geprüft“ aus DealPilot, im Film gescrollt.',
  unterlagenKurz: 'Beispielhaus, fiktive Testunterlagen. Ansicht aus DealPilot.',
  quick: 'Quick-Check mit 80 % Finanzierung zu 4,20 % Zins, Lage B, Ziel 6 % brutto. Zielkaufpreis ist ein Verhandlungsrahmen, kein Wert.',
  quickKurz: 'Quick-Check, Lage B, Ziel 6 % brutto. Zielkaufpreis ist ein Verhandlungsrahmen, kein Wert.',
  miete: 'Zulässige Miete nach Kappung und Vergleichsmiete je Wohnung. Orientierung, keine Rechtsberatung.',
  mpi: 'Marktpreisindikation ohne angelegtes Objekt, aus Angeboten abgeleitet. Indikativ, kein Gutachten.',
  stufe3: 'Marktbericht Stufe 3 zum Beispielhaus, Testkonto, Annahmen: Gewerke nicht modernisiert, Leerstand Wohnung 5 abgezogen. Indikative Wertermittlung, kein Gutachten nach § 194 BauGB.',
  bank: 'Ertragswert aus dem Marktbericht Stufe 3, indikativ, kein Gutachten. Finanzierung mit den Annahmen des Quick-Checks beim Zuschlag. Die Bank bewertet selbst, keine Zusage.',
  bankKurz: 'Investment Case des Beispielhauses, Ertragswert indikativ. Die Bank bewertet selbst, keine Zusage.',
  neu: 'Quick-Check mit Wohnung 5 neu vermietet (4.260 € Miete), Lage B, Ziel 6 % brutto. Zielkaufpreis ist ein Verhandlungsrahmen, kein Wert.',
  bankV4: 'Ertragswert indikativ aus dem Marktbericht Stufe 3. Aufteilerwert ist eine Annahme, keine Wertermittlung. Die Bank bewertet selbst, keine Zusage.',
  bankV4Kurz: 'Aufteilerwert ist eine Annahme. Die Bank bewertet selbst, keine Zusage.',
};

// Schlüsselbilder [Bild, y in CSS-px der Ansicht], gemessen am Ansichts-DOM (render-lauf.mjs, Abschnitte über getBoundingClientRect)
/* v5u (11.12.2026, Haus nicht aufgeteilt): Lage aus a-unterlagen-v5u.abschnitte.json (CSS-px): Risiken 347, Kommende Belastungen 1787, Baulasten 1930, Argumente 2797 */
const K_UNTERLAGEN: [number, number][] = [[0, 0], [45, 0], [75, 330], [110, 330], [140, 1770], [195, 1770], [222, 2780], [255, 2780], [278, 2900]];
const K_UNTERLAGEN_KURZ: [number, number][] = [[0, 0], [30, 0], [55, 1770], [95, 1770], [118, 2780], [156, 2880]];
const K_QUICK: [number, number][] = [[0, 0], [55, 0], [80, 1230], [128, 1230], [156, 2690], [240, 2860]];
const K_QUICK_KURZ: [number, number][] = [[0, 0], [48, 0], [72, 1230], [126, 1260]];
// Ab Wohnung 1: der Kopf der Ansicht nennt eine amtliche Statistik beim Namen (y 560 bis 700), der bleibt aus dem Bild.
const K_MIETE: [number, number][] = [[0, 1290], [60, 1290], [195, 1430]];
// v3: Ansichten MPI (Bericht 708) und Stufe 3 (Bericht 709) sind VOR dem Abschnitt „Einschätzung“ abgeschnitten (public/a-mpi.png 3760 px,
// a-stufe3.png 4380 px hoch). Grund: 708 zeigt dort einen internen Modus-Hinweis, 709 nennt eine zweite Marktpreisindikation (790.000 €),
// die im Film nicht vorkommt (eine Größe, eine Quelle). Sichtbar im Telefon sind rund 805 CSS-px.
// v3b: a-mpi-v3b.png ohne den Block „Wertspanne: Nur ein Wert, keine Spanne“ (px 3130 bis 3310 herausgeschnitten, 3580 px hoch), die Spanne steht in „Die Verfahren“
const K_MPI: [number, number][] = [[0, 0], [70, 0], [150, 627]];
// v3b: Bericht 711 (Testhaus geändert), a-stufe3-v3b.png 4480 px hoch, ebenfalls vor „Einschätzung“ abgeschnitten (sie nennt die Marktpreisindikation von 711)
const K_STUFE3: [number, number][] = [[0, 0], [60, 0], [140, 987]];
// v4: a-stufe3-v4.png (Bericht 711 mit Titelbild, 4470 px, vor „Einschätzung“ abgeschnitten), a-qc-neu.png (Quick-Check 1.090.000 € mit Miete 4.260 €):
//   angesetzte Miete bei y 1880, Zielkaufpreis-Block bei y 1245 (gemessen am Bild, Faktor 2,5)
const K_STUFE3_V4: [number, number][] = [[0, 0], [60, 0], [140, 983]];
const K_NEU: [number, number][] = [[0, 1860], [150, 1860], [185, 1240], [400, 1240]];
const K_NEU_KURZ: [number, number][] = [[0, 1240]];
/* v5 · Fassung 2: Zahlenkarten aus Lauf v5a (Staging, Testkonto, 80 % Finanzierung, 4,20 %, Ziel 6 %, Lage B), Ansichten v5/ansichten/q1, q2
   als a-q1-v5.png, a-q2-v5.png. q1: Ersteinschätzung oben (y 126), q2: Zielkaufpreis-Karte bei y 1221. */
const ROT = '#B8625C', GOLD = '#b8932f';
const KQ = (ab: number): ZahlKarte => ({ ab, k: 'ERSTEINSCHÄTZUNG', z: <><span style={{ color: ROT }}>30</span> <span style={{ fontSize: '0.54em' }}>KRITISCH</span></>,
  t: 'Rendite 4,0 % statt 6 % Ziel', zl: 'Cashflow bei 80 % Finanzierung', zw: <span style={{ color: ROT }}>−1.059 €</span> });
const KN = (ab: number): ZahlKarte => ({ ab, k: 'ZIELKAUFPREIS · 6 % BRUTTO', z: <span style={{ color: GOLD }}>852.000 €</span>,
  t: 'Miete 4.260 € im Monat, Wohnung 5 neu vermietet' }); // Marcel 11.12.: Zeile „Cashflow null erst bei 966.000 €“ raus
const K_Q1: [number, number][] = [[0, 0]];
const K_Q2: [number, number][] = [[0, 0], [40, 0], [80, 1180]];
const BANKZEIT = { aufteil: 7.0, pille: 17.6 };

const teil = (x: Eintrag, d: number): React.ReactNode => {
  switch (x.id) {
    case 'start': return <Start dauer={d} />;
    case 'auto': return <Auto p={P.auto} />;
    case 'autoHook': return <Auto p={P.auto} hook />;
    case 'hochladen': return <Hochladen p={P.tippen} dauer={d} />;
    case 'sprach': return <Sprach p={P.mund} dauer={d} T0={wortNr(x, 'sprach', 0)} T1={ende(x, 'sprach')} />;
    case 'unterlagen': return <AnsichtSzene src="a-unterlagen-v5u.png" keys={K_UNTERLAGEN} kicker="UNTERLAGEN GEPRÜFT" status="DealPilot prüft 15 Dateien" dauer={d} reaktion={P.rUnterlagen} />;
    case 'unterlagenKurz': return <AnsichtSzene src="a-unterlagen-v5u.png" keys={K_UNTERLAGEN_KURZ} kicker="15 DATEIEN GEPRÜFT" dauer={d} reaktion={P.rUnterlagen} />;
    case 'quick': return <AnsichtSzene src="a-q1-v5.png" keys={K_Q1} kicker="QUICK-CHECK · ANGEBOT 1,09 MIO. €" dauer={d} reaktion={P.rQuick} karte={KQ(45)} />;
    case 'mpi': return <AnsichtSzene src="a-mpi-v3b.png" keys={K_MPI} kicker="MARKTPREISINDIKATION" dauer={d} reaktion={P.rMpi} fuss="SPANNE 685.000 BIS 915.000 €" />;
    case 'stufe3': return <AnsichtSzene src="a-stufe3-v4.png" keys={K_STUFE3_V4} kicker="MARKTBERICHT STUFE 3" dauer={d} reaktion={P.rStufe3} />;
    case 'neu': return <AnsichtSzene src="a-q2-v5.png" keys={K_Q2} kicker="NEU GERECHNET · MIT MIETPOTENZIAL" dauer={d} reaktion={P.rMiete} karte={KN(110)} />;
    case 'neuKurz': return <AnsichtSzene src="a-q2-v5.png" keys={[[0, 1180]]} kicker="ZIELKAUFPREIS" dauer={d} karte={KN(14)} />;
    case 'dialog': return <Gespraech p={P.dialog} kicker="BESICHTIGUNG" />;
    // Pille „Zuschlag“ erst, wenn die Maklerin ihn ausspricht (Clip: „Sie bekommen den Zuschlag“ ab 7,5 s)
    case 'handschlag': return <Zuschlag p={P.handschlag} dauer={d} ab={Math.round(7.4 * FPS)} />;
    case 'handschlagKurz': return <Zuschlag p={P.handschlagKurz} dauer={d} ab={Math.round(3.5 * FPS)} />;
    // Zeiten in s ab Szenenbeginn, gemessen an c-bank-v4.mp4 (Wortzeiten k1, k3): „nach Aufteilung“ und „Wertreserve“
    case 'bankV4': return <BankV4 p={P.bankV4} karteAb={Math.round(0.3 * FPS)} aufteilAb={Math.round(BANKZEIT.aufteil * FPS)} karteBis={Math.round(12.0 * FPS)} pilleAb={Math.round(BANKZEIT.pille * FPS)} />;
    case 'bankV4Kurz': return <BankV4 p={P.bankV4Kurz} kurz karteAb={2} aufteilAb={Math.round(1.4 * FPS)} karteBis={Math.round(5.6 * FPS)} pilleAb={Math.round(5.8 * FPS)} />;
    case 'raus': return <Raus p={P.raus} />;
    case 'aussteigen': return <Aussteigen p={P.aussteigen} />;
    case 'quickKurz': return <AnsichtSzene src="a-q1-v5.png" keys={K_Q1} kicker="QUICK-CHECK · ANGEBOT 1,09 MIO. €" dauer={d} reaktion={P.rQuick} karte={KQ(36)} />;
    case 'miete': return <AnsichtSzene src="a-miete.png" keys={K_MIETE} kicker="MIETPOTENZIAL JE WOHNUNG" dauer={d} reaktion={P.rMiete} />;
    case 'preisband': return <Preisband dauer={d} />;
    case 'botschaft': return <Botschaft dauer={d} />;
    case 'treppe': return <Treppe p={P.treppe} vorschlag={VOR.treppe || undefined} p2={P.treppeNah} wechsel={Math.round(8.6 * FPS)} />;
    case 'zuschlag': return <Zuschlag p={P.zuschlag} dauer={d} />;
    case 'bank': return <Bank p={P.bankNah} vorschlag={VOR.bank || undefined} p2={P.bankHoert} wechsel={Math.round(6.6 * FPS)} karteAb={Math.round(4.6 * FPS)} />;
    case 'bankKurz': return <Bank p={P.bankHoert} kurz karteAb={4} />;
    case 'schluss': return <Schluss dauer={d} />;
    case 'outro': return <Outro dauer={d} />;
  }
  throw new Error('Szene fehlt: ' + x.id);
};

export const liste = (fassung: 'lang' | 'anzeige' | 'preisband') => (PLAN as unknown as Record<string, Eintrag[]>)[fassung];
export const dauerF = (l: Eintrag[]) => l.reduce((s, x) => s + Math.round(x.s * FPS), 0);

const Blende: React.FC<{ d: number; children: React.ReactNode }> = ({ d, children }) => {
  const f = useCurrentFrame();
  const o = Math.min(interpolate(f, [0, 8], [0, 1], CL), interpolate(f, [d - 10, d], [1, 0], CL));
  return <AbsoluteFill style={{ opacity: o }}>{children}</AbsoluteFill>;
};
const Geraeusch: React.FC<{ src: string; d: number }> = ({ src, d }) => (
  <Audio src={staticFile('sfx-' + src + '.mp3')} volume={(f) => 0.55 * interpolate(f, [0, 10, d - 12, d], [0, 1, 1, 0], CL)} />
);

export const Film: React.FC<{ fassung: 'lang' | 'anzeige' | 'preisband' }> = ({ fassung }) => {
  ladeSchriften();
  const l = liste(fassung);
  let ab = 0;
  return (
    <AbsoluteFill style={{ background: '#050505' }}>
      {l.map((x) => {
        const d = Math.round(x.s * FPS); const von = ab; ab += d;
        return (
          <Sequence key={x.id + von} from={von} durationInFrames={d} name={x.id}>
            <Blende d={d}>
              {teil(x, d)}
              {(x.toene || []).filter((t) => t[2]).map((t) => <Untertitel key={t[0]} text={TEXTE[t[0]]} take={t[0]} ab={Math.round(t[1] * FPS)} sprecher={t[3]} />)}
              {HINWEIS[x.id] && <Hinweis text={HINWEIS[x.id]} />}
            </Blende>
            {x.sfx && <Geraeusch src={x.sfx} d={d} />}
            {(x.toene || []).filter((t) => !t[4]).map((t) => <Sequence key={'a' + t[0]} from={Math.round(t[1] * FPS)}><Audio src={staticFile(t[0] + '.mp3')} volume={(f) => interpolate(f, [d - Math.round(t[1] * FPS) - 6, d - Math.round(t[1] * FPS)], [1, 0], CL)} /></Sequence>)}
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
