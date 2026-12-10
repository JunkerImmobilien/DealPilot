// Zeitplan „Vom Auto bis zur Bank“ aus plan.json. Übergang: Blende über Schwarz (8 Bilder rein, 10 raus).
// KEINE Musik (Marcel 10.12.2026): nur Stimmen und leise Geräusche je Szene. Lautheit danach per ffmpeg auf −15 LUFS.
import React from 'react';
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { ladeSchriften, CL } from './theme';
import { Untertitel, Hinweis } from './teile';
import { Start, Auto, Handy, Spanne, Ziel, Treppe, Angebot, Zuschlag, Bankweg, Bank, BankKurz, Schluss, Outro } from './szenen';
import { D } from './daten';
import PLAN from './plan.json';
import WOERTER from './woerter.json';

export const FPS = 30;
type Ton = [string, number, boolean, string?];
type Eintrag = { id: string; s: number; toene?: Ton[]; sfx?: string };
type W = { w: string; s: number; e: number };
const TEXTE = PLAN.texte as Record<string, string>;
const WW = WOERTER as Record<string, W[]>;

// Bild (in der Szene), an dem ein Wort des Takes beginnt
const einsatz = (x: Eintrag, take: string) => { const t = (x.toene || []).find((y) => y[0] === take); if (!t) throw new Error('Take fehlt: ' + x.id + ' ' + take); return t[1]; };
const wort = (x: Eintrag, take: string, w: string, n = 1) => {
  let k = 0; const ab = einsatz(x, take);
  for (const y of WW[take]) if (y.w.toLowerCase().replace(/[^a-z0-9äöüß]/g, '') === w.toLowerCase() && ++k === n) return Math.round((ab + y.s) * FPS);
  throw new Error('Wort fehlt: ' + take + ' ' + w);
};
const ende = (x: Eintrag, take: string) => { const ww = WW[take]; return Math.round((einsatz(x, take) + ww[ww.length - 1].e) * FPS); };

const MIETSPIEGEL = 'Qualifizierter Mietspiegel der Stadt, Stand 03/2026. Bestand bis zum Oberwert, wenn die Wohnung ihn trägt. Orientierung, keine Rechtsberatung.';
const HINWEIS: Record<string, string> = {
  handy: D.fussnote,
  handyKurz: D.fussnote,
  spanne: MIETSPIEGEL,
  ziel: 'Miete der Wohnungen ohne Stellplätze. Zielkaufpreis ist ein Verhandlungsrahmen, kein Wert. Verkehrswert indikativ, kein Gutachten.',
  angebot: 'Funktion allgemein gezeigt. Für das Beispielhaus liegen keine WEG-Protokolle vor.',
  bank: 'Investment Case des Beispielhauses, Beispiel mit veränderten Werten. Nachbeleihung nur nach Bewertung und Entscheidung der Bank. Kein Versprechen, keine Finanzierungsberatung.',
  bankKurz: 'Investment Case des Beispielhauses, Beispiel mit veränderten Werten.',
};

const teil = (x: Eintrag, d: number): React.ReactNode => {
  switch (x.id) {
    case 'start': return <Start dauer={d} />;
    case 'auto': return <Auto dauer={d} />;
    case 'autoHook': return <Auto dauer={d} hook />;
    case 'handy': { const T0 = wort(x, 'v2', 'mehrfamilienhaus'); const T1 = ende(x, 'v2'); return <Handy dauer={d} T0={T0} T1={T1} R0={T1 + 4} />; }
    case 'handyKurz': return <Handy dauer={d} T0={0} T1={0} R0={-40} clipAb={0} kurz />;
    case 'spanne': return <Spanne dauer={d} takt={{ investor: wort(x, 'v4', 'investor'), bestand: wort(x, 'v4', 'bestand'), neu: wort(x, 'v4', 'neuvermietung') }} />;
    case 'ziel': return <Ziel dauer={d} takt={{ zielbild: wort(x, 'v5', 'zielbild'), kauf: wort(x, 'v5', 'zielkaufpreis') }} />;
    case 'treppe': return <Treppe dauer={d} />;
    case 'angebot': return <Angebot dauer={d} takt={{ preis: wort(x, 'v6', '495'), fin: wort(x, 'v6', 'finanzierung'), weg: wort(x, 'v6', 'weg') }} />;
    case 'zuschlag': return <Zuschlag dauer={d} />;
    case 'bankweg': return <Bankweg dauer={d} />;
    case 'bank': return <Bank dauer={d} takt={{ ziel: wort(x, 'v9', 'zielbild'), nach: wort(x, 'v9', 'nachbeleihung'), antwort: Math.round(einsatz(x, 'b1') * FPS) }} />;
    case 'bankKurz': return <BankKurz dauer={d} />;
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

// Geräusch leise unter der Szene, weich ein- und ausgeblendet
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
            {(x.toene || []).map((t) => <Sequence key={'a' + t[0]} from={Math.round(t[1] * FPS)}><Audio src={staticFile(t[0] + '.mp3')} /></Sequence>)}
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
