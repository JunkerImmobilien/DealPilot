// Zeitplan der beiden Fassungen aus plan.json. Einheitlicher Übergang: Blende über Schwarz (8 Bilder rein, 10 raus).
// Musik liegt über dem ganzen Film und wird unter der Stimme abgesenkt (Ducking), Lautheit danach per ffmpeg auf −15 LUFS.
import React from 'react';
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { ladeSchriften, CL } from './theme';
import { Untertitel, Hinweis } from './teile';
import { Intro, Titel, Verbinden, Handy, Investor, Hook, Spanne, MieteEuro, Ziel, Outro } from './szenen';
import { Startbild, START_S } from './startbild';
import { D } from './daten';
import PLAN from './plan.json';
import WOERTER from './woerter.json';

export const FPS = 30;
type Eintrag = { id: string; s: number; ton?: string; ab?: number; ub?: boolean };
type W = { w: string; s: number; e: number };
const TEXTE = PLAN.texte as Record<string, string>;

// Bild (in der Szene), an dem ein Wort des Takes beginnt
const wort = (take: string, ab: number, w: string, n = 1) => {
  const ww = (WOERTER as Record<string, W[]>)[take]; let k = 0;
  for (const x of ww) if (x.w.toLowerCase().replace(/[^a-z0-9äöüß]/g, '') === w.toLowerCase() && ++k === n) return Math.round((ab + x.s) * FPS);
  throw new Error('Wort fehlt: ' + take + ' ' + w);
};

const HINWEIS: Record<string, string> = {
  handy: D.fussnote,
  spanne: 'Qualifizierter Mietspiegel der Stadt, Stand 03/2026. Bestand bis zum Oberwert, wenn die Wohnung ihn trägt. Orientierung, keine Rechtsberatung.',
  spanneKurz: 'Qualifizierter Mietspiegel der Stadt, Stand 03/2026. Bestand bis zum Oberwert, wenn die Wohnung ihn trägt. Orientierung, keine Rechtsberatung.',
  miete: 'Mieterliste des Beispielhauses, Wohnungen ohne Stellplätze. Bestand wirksam ab 03/2027, Kappungsgrenze und Sperrfrist beachtet. Keine Rechtsberatung.',
  ziel: 'Zielkaufpreis ist ein Verhandlungsrahmen, kein Wert. Verkehrswert indikativ, kein Gutachten. ' + D.fussnote,
};

const teil = (x: Eintrag, d: number): React.ReactNode => {
  const ab = x.ab || 0;
  switch (x.id) {
    case 'intro': return <Intro dauer={d} />;
    case 'introKurz': return <Intro dauer={d} kurz />;
    case 'titel': return <Titel dauer={d} />;
    case 'verbinden': return <Verbinden dauer={d} />;
    case 'handy': return <Handy dauer={d} />;
    case 'investor': return <Investor dauer={d} />;
    case 'hook': return <Hook dauer={d} />;
    case 'spanne': return <Spanne dauer={d} takt={{ mittel: wort('n2', ab, 'mittelwert'), investor: wort('n2', ab, 'dealpilot'), bestand: wort('n2', ab, 'bestand'), neu: wort('n2', ab, 'neuvermietung') }} />;
    case 'spanneKurz': return <Spanne dauer={d} titelVoll={false} takt={{ mittel: 0, investor: Math.max(30, wort('a2', ab, 'denk')), bestand: wort('a2', ab, 'bestand'), neu: wort('a2', ab, 'neuvermietung') }} />;
    case 'miete': return <MieteEuro dauer={d} takt={{ balken: wort('n3', ab, 'mit', 2) - 6, bestand: wort('n3', ab, '103'), ziel: wort('n3', ab, 'neuvermietung'), zielbild: wort('n3', ab, 'das') }} />;
    case 'ziel': return <Ziel dauer={d} />;
    case 'outro': return <Outro dauer={d} />;
  }
  throw new Error('Szene fehlt: ' + x.id);
};

export const liste = (fassung: 'lang' | 'anzeige') => (PLAN as unknown as Record<string, Eintrag[]>)[fassung];
export const dauerF = (l: Eintrag[]) => l.reduce((s, x) => s + Math.round(x.s * FPS), 0);
export const START_F = Math.round(START_S * FPS);
export type Props = { fassung: 'lang' | 'anzeige'; musik?: boolean; startbild?: boolean };

// Stimme: Intervalle [von, bis] in Bildern über den ganzen Film, für das Ducking der Musik
const stimme = (l: Eintrag[]) => {
  const r: [number, number][] = []; let ab = 0;
  for (const x of l) {
    const d = Math.round(x.s * FPS);
    if (x.ton) { const ww = (WOERTER as Record<string, W[]>)[x.ton]; const s = ab + Math.round(((x.ab || 0) + ww[0].s) * FPS); r.push([s, ab + Math.round(((x.ab || 0) + ww[ww.length - 1].e) * FPS)]); }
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
    const pegel = LAUT - (LAUT - LEISE) * duck;
    return pegel * interpolate(f, [0, 6, durationInFrames - 36, durationInFrames - 2], [0, 1, 1, 0], CL);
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
