// Zeitplan „Vom Auto bis zur Bank“ v2 aus plan.json. Übergang: Blende über Schwarz (8 Bilder rein, 10 raus).
// KEINE Musik (Marcel 10.12.2026): nur Stimmen und leise Geräusche je Szene. Lautheit danach per ffmpeg auf −15 LUFS (rendern.sh).
// Plätze mit Marcel (plan.json "plaetze"): ohne Clip gekennzeichnete Tafel, mit Clip der KI-Clip aus public.
import React from 'react';
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { ladeSchriften, CL } from './theme';
import { Untertitel, Hinweis } from './teile';
import { Start, Auto, Hochladen, Sprach, AnsichtSzene, Preisband, Botschaft, Treppe, Zuschlag, Bank, Schluss, Outro, Platz } from './szenen2';
import PLAN from './plan.json';
import WOERTER from './woerter.json';

export const FPS = 30;
type Ton = [string, number, boolean, string?];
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
  quick: 'Quick-Check mit 100 % Finanzierung zum Marktzins, Lage B, Ziel 6 % brutto. Zielkaufpreis ist ein Verhandlungsrahmen, kein Wert.',
  quickKurz: 'Quick-Check, Lage B, Ziel 6 % brutto. Zielkaufpreis ist ein Verhandlungsrahmen, kein Wert.',
  miete: 'Zulässige Miete nach Kappung und Vergleichsmiete je Wohnung. Orientierung, keine Rechtsberatung.',
  bank: 'Investment Case des Beispielhauses, Ertragswert indikativ, kein Gutachten. Finanzierung mit den Annahmen des Quick-Checks beim Zuschlag. Nachbeleihung nur nach Bewertung und Entscheidung der Bank, keine Zusage.',
  bankKurz: 'Investment Case des Beispielhauses, Ertragswert indikativ. Nachbeleihung nur nach Entscheidung der Bank.',
};

// Schlüsselbilder [Bild, y in CSS-px der Ansicht], gemessen am Ansichts-DOM (render-lauf.mjs, Abschnitte über getBoundingClientRect)
const K_UNTERLAGEN: [number, number][] = [[0, 0], [45, 0], [75, 2180], [125, 2180], [150, 2650], [190, 2650], [215, 4318], [250, 4318], [278, 4620]];
const K_UNTERLAGEN_KURZ: [number, number][] = [[0, 0], [30, 0], [55, 2180], [95, 2180], [118, 4318], [156, 4420]];
const K_QUICK: [number, number][] = [[0, 0], [55, 0], [80, 1230], [128, 1230], [156, 2690], [240, 2860]];
const K_QUICK_KURZ: [number, number][] = [[0, 0], [48, 0], [72, 1230], [126, 1260]];
// Ab Wohnung 1: der Kopf der Ansicht nennt eine amtliche Statistik beim Namen (y 560 bis 700), der bleibt aus dem Bild.
const K_MIETE: [number, number][] = [[0, 1290], [60, 1290], [195, 1430]];

const teil = (x: Eintrag, d: number): React.ReactNode => {
  switch (x.id) {
    case 'start': return <Start dauer={d} />;
    case 'auto': return <Auto p={P.auto} />;
    case 'autoHook': return <Auto p={P.auto} hook />;
    case 'hochladen': return <Hochladen p={P.tippen} dauer={d} />;
    case 'sprach': return <Sprach p={P.mund} dauer={d} T0={wortNr(x, 'sprach', 0)} T1={ende(x, 'sprach')} />;
    case 'unterlagen': return <AnsichtSzene src="a-unterlagen.png" keys={K_UNTERLAGEN} kicker="UNTERLAGEN GEPRÜFT" status="DealPilot prüft 15 Dateien" dauer={d} />;
    case 'unterlagenKurz': return <AnsichtSzene src="a-unterlagen.png" keys={K_UNTERLAGEN_KURZ} kicker="15 DATEIEN GEPRÜFT" dauer={d} />;
    case 'quick': return <AnsichtSzene src="a-quickcheck.png" keys={K_QUICK} kicker="QUICK-CHECK" dauer={d} />;
    case 'quickKurz': return <AnsichtSzene src="a-quickcheck.png" keys={K_QUICK_KURZ} kicker="QUICK-CHECK" dauer={d} />;
    case 'miete': return <AnsichtSzene src="a-miete.png" keys={K_MIETE} kicker="MIETPOTENZIAL JE WOHNUNG" dauer={d} />;
    case 'preisband': return <Preisband dauer={d} />;
    case 'botschaft': return <Botschaft dauer={d} />;
    case 'treppe': return <Treppe p={P.treppe} vorschlag={VOR.treppe || undefined} />;
    case 'zuschlag': return <Zuschlag p={P.zuschlag} dauer={d} />;
    case 'bank': return <Bank p={P.bank} vorschlag={VOR.bank || undefined} />;
    case 'bankKurz': return <Bank p={P.bank} kurz />;
    case 'schluss': return <Schluss dauer={d} />;
    case 'outro': return <Outro dauer={d} />;
  }
  throw new Error('Szene fehlt: ' + x.id);
};

export const liste = (fassung: 'lang' | 'anzeige') => (PLAN as unknown as Record<string, Eintrag[]>)[fassung];
export const dauerF = (l: Eintrag[]) => l.reduce((s, x) => s + Math.round(x.s * FPS), 0);

const Blende: React.FC<{ d: number; children: React.ReactNode }> = ({ d, children }) => {
  const f = useCurrentFrame();
  const o = Math.min(interpolate(f, [0, 8], [0, 1], CL), interpolate(f, [d - 10, d], [1, 0], CL));
  return <AbsoluteFill style={{ opacity: o }}>{children}</AbsoluteFill>;
};
const Geraeusch: React.FC<{ src: string; d: number }> = ({ src, d }) => (
  <Audio src={staticFile('sfx-' + src + '.mp3')} volume={(f) => 0.55 * interpolate(f, [0, 10, d - 12, d], [0, 1, 1, 0], CL)} />
);

export const Film: React.FC<{ fassung: 'lang' | 'anzeige' }> = ({ fassung }) => {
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
            {(x.toene || []).map((t) => <Sequence key={'a' + t[0]} from={Math.round(t[1] * FPS)}><Audio src={staticFile(t[0] + '.mp3')} volume={(f) => interpolate(f, [d - Math.round(t[1] * FPS) - 6, d - Math.round(t[1] * FPS)], [1, 0], CL)} /></Sequence>)}
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
