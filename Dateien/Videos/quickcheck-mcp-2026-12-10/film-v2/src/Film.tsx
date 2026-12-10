// Zeitplan der beiden Fassungen aus plan.json (wie Werbefilm v3). Übergang: Blende über Schwarz (8 Bilder rein, 10 raus).
// Musik über dem ganzen Film, unter der Stimme abgesenkt (Ducking), Lautheit danach per ffmpeg auf −15 LUFS (rendern.sh).
import React from 'react';
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { ladeSchriften, CL } from './theme';
import { Untertitel, Hinweis } from './teile';
import { Intro, Titel, Outro } from './basis';
import { Upload, Inhalt, QuickCheck, Mieten, NeuRechnen, Potenzial, Protokoll, Baulast, Uebernahme, Hook } from './szenen';
import { Startbild, START_S } from './startbild';
import PLAN from './plan.json';
import WOERTER from './woerter.json';

export const FPS = 30;
type Eintrag = { id: string; s: number; ton?: string; ab?: number; ub?: boolean };
type W = { w: string; s: number; e: number };
const TEXTE = PLAN.texte as Record<string, string>;

// Bild (in der Szene), an dem ein Wort des Takes beginnt
const wort = (take: string, ab: number, w: string, n = 1) => {
  const ww = (WOERTER as Record<string, W[]>)[take]; let k = 0;
  for (const x of ww) if (x.w.toLowerCase().replace(/[^a-z0-9äöüß]/g, '') === w && ++k === n) return Math.round((ab + x.s) * FPS);
  throw new Error('Wort fehlt: ' + take + ' ' + w);
};

const CHAT = 'Testunterlagen, alle Angaben erfunden. Chat nachgebaut, Ergebnisse aus DealPilot.';
const HINWEIS: Record<string, string> = {
  upload: CHAT, inhalt: CHAT, mieten: CHAT, uebernahme: CHAT,
  quickcheck: CHAT + ' Quick-Check mit 100 % Finanzierung zum Marktzins, Lageklasse B.',
  neu: CHAT + ' Quick-Check mit 100 % Finanzierung zum Marktzins, Lageklasse B.',
  potenzial: 'Bestand je Wohnung nach Kappungsgrenze, Sperrfrist, Staffel, Index und Oberwert. Leere Wohnung frei vereinbar. Keine Rechtsberatung.',
  protokoll: 'Aus den Protokollen und Wirtschaftsplänen der Testunterlagen. Alle Angaben erfunden.',
  baulast: 'Skizze nach der Baulastenauskunft der Testunterlagen, nicht maßstäblich. Keine Rechtsberatung.',
};
const FUSS = <>Stimme und Musik KI-erzeugt. Chat nachgebaut, Ergebnisse aus DealPilot, Testunterlagen erfunden.<br />Claude ist eine Marke von Anthropic.</>;

const teil = (x: Eintrag, d: number): React.ReactNode => {
  const ab = x.ab || 0;
  switch (x.id) {
    case 'intro': return <Intro dauer={d} unter="QUICK-CHECK MIT UNTERLAGEN" />;
    case 'introKurz': return <Intro dauer={d} kurz unter="QUICK-CHECK MIT UNTERLAGEN" />;
    case 'titel': return <Titel dauer={d} kicker="DIREKT IM CHAT MIT CLAUDE" z1="Quick-Check" z2="mit Unterlagen." />;
    case 'upload': return <Upload dauer={d} />;
    case 'inhalt': return <Inhalt dauer={d} />;
    case 'quickcheck': return <QuickCheck dauer={d} takt={{ score: wort('q3', ab, 'score'), fehlen: wort('q3', ab, 'fehlen') }} />;
    case 'mieten': return <Mieten dauer={d} takt={{ annahme: wort('q4', ab, 'annahme') }} />;
    case 'neu': return <NeuRechnen dauer={d} takt={{ miete: wort('q5', ab, 'miete'), score: wort('q5', ab, 'score'), gespeichert: wort('q5', ab, 'gespeichert') }} />;
    case 'potenzial': return <Potenzial dauer={d} takt={{ bestand: wort('q6', ab, 'bestand'), leer: wort('q6', ab, 'leere'), zusammen: wort('q6', ab, 'zusammen') }} />;
    case 'protokoll': return <Protokoll dauer={d} takt={{ ruecklage: wort('q7', ab, 'danach'), neu: wort('q7', ab, 'neu'), raten: wort('q7', ab, 'raten') }} />;
    case 'baulast': return <Baulast dauer={d} takt={{ zufahrt: wort('q8', ab, 'zufahrts'), vereinigung: wort('q8', ab, 'vereinigungsbaulast'), schwer: wort('q8', ab, 'schwer'), abstand: wort('q8', ab, 'abstandsfläche') }} />;
    case 'uebernahme': return <Uebernahme dauer={d} />;
    case 'hook': return <Hook dauer={d} takt={{ chat: wort('k1', ab, 'chat') - 4, claude: wort('k1', ab, 'claude') }} />;
    case 'outro': return <Outro dauer={d} kicker="QUICK-CHECK MIT UNTERLAGEN" fuss={FUSS} />;
  }
  throw new Error('Szene fehlt: ' + x.id);
};

export const liste = (fassung: 'lang' | 'kurz') => (PLAN as unknown as Record<string, Eintrag[]>)[fassung];
export const dauerF = (l: Eintrag[]) => l.reduce((s, x) => s + Math.round(x.s * FPS), 0);
export const START_F = Math.round(START_S * FPS);
export type Props = { fassung: 'lang' | 'kurz'; musik?: boolean; startbild?: boolean };

const stimme = (l: Eintrag[]) => {
  const r: [number, number][] = []; let ab = 0;
  for (const x of l) {
    const d = Math.round(x.s * FPS);
    if (x.ton) { const ww = (WOERTER as Record<string, W[]>)[x.ton]; r.push([ab + Math.round(((x.ab || 0) + ww[0].s) * FPS), ab + Math.round(((x.ab || 0) + ww[ww.length - 1].e) * FPS)]); }
    ab += d;
  }
  return r;
};

const Blende: React.FC<{ d: number; children: React.ReactNode }> = ({ d, children }) => {
  const f = useCurrentFrame();
  const o = Math.min(interpolate(f, [0, 8], [0, 1], CL), interpolate(f, [d - 10, d], [1, 0], CL));
  return <AbsoluteFill style={{ opacity: o }}>{children}</AbsoluteFill>;
};

// musik=false: nur Stimme, keine Musikspur. startbild=true: Logo-Startbild (DealPilot funktioniert mit Claude und ChatGPT)
// vor dem Film, alles Übrige rückt um START_F Bilder nach hinten (Marcel 10.12.2026, Fassung ohne Musik)
export const Film: React.FC<Props> = ({ fassung, musik = true, startbild = false }) => {
  ladeSchriften();
  const { durationInFrames } = useVideoConfig();
  const l = liste(fassung); const sv = stimme(l);
  const LEISE = 0.15, LAUT = 0.75, RAMPE = 9;
  const musikVol = (f: number) => {
    let duck = 0;
    for (const [s, e] of sv) duck = Math.max(duck, interpolate(f, [s - RAMPE, s, e, e + RAMPE], [0, 1, 1, 0], CL));
    return (LAUT - (LAUT - LEISE) * duck) * interpolate(f, [0, 6, durationInFrames - 45, durationInFrames - 2], [0, 1, 1, 0], CL);
  };
  let ab = 0;
  return (
    <AbsoluteFill style={{ background: '#050505' }}>
      {startbild && <Sequence durationInFrames={START_F} name="startbild"><Blende d={START_F}><Startbild /></Blende></Sequence>}
      <Sequence from={startbild ? START_F : 0} name="film">
      {musik && <Audio src={staticFile(fassung === 'lang' ? 'musik-lang.mp3' : 'musik-kurz.mp3')} volume={musikVol} />}
      {l.map((x) => {
        const d = Math.round(x.s * FPS); const von = ab; ab += d; const a = Math.round((x.ab || 0) * FPS);
        return (
          <Sequence key={x.id + von} from={von} durationInFrames={d} name={x.id}>
            <Blende d={d}>
              {teil(x, d)}
              {x.ub && x.ton && <Untertitel text={TEXTE[x.ton]} take={x.ton} ab={a} />}
              {HINWEIS[x.id] && <Hinweis text={HINWEIS[x.id]} />}
            </Blende>
            {x.ton && <Sequence from={a}><Audio src={staticFile(x.ton + '.mp3')} /></Sequence>}
          </Sequence>
        );
      })}
      </Sequence>
    </AbsoluteFill>
  );
};
