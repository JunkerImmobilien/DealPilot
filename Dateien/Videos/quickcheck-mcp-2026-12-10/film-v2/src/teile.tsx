// Bausteine v3: Hintergrund mit einem Lichtkegel, Kamera, Augenbraue (Kicker), Untertitel im Creator-Stil, Karte, Hinweis
import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { C, F, CL, ein, weich, useMass } from './theme';
import WOERTER from './woerter.json';

// Schwarz mit EINEM weichen Goldlicht, leicht wandernd, dazu Vignette. Kein Raster, keine Partikel.
export const Grund: React.FC<{ children?: React.ReactNode; licht?: [number, number]; staerke?: number }> = ({ children, licht = [50, 30], staerke = 0.14 }) => {
  const f = useCurrentFrame();
  const x = licht[0] + Math.sin(f / 120) * 4, y = licht[1] + Math.cos(f / 140) * 3;
  return (
    <AbsoluteFill style={{ background: C.obsidian }}>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 70% 45% at ${x}% ${y}%, rgba(201,168,76,${staerke}), rgba(201,168,76,0) 70%)` }} />
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.55) 100%)' }} />
      {children}
    </AbsoluteFill>
  );
};

// Ruhige Kamera: langsamer Push-in über die ganze Einstellung
export const Kamera: React.FC<{ children: React.ReactNode; von?: number; bis?: number }> = ({ children, von = 1, bis = 1.035 }) => {
  const f = useCurrentFrame(); const { durationInFrames } = useVideoConfig();
  const s = interpolate(f, [0, durationInFrames], [von, bis], { ...CL, easing: weich });
  return <AbsoluteFill style={{ transform: `scale(${s})` }}>{children}</AbsoluteFill>;
};

export const Kicker: React.FC<{ text: string; a?: number; top: number }> = ({ text, a = 0, top }) => {
  const f = useCurrentFrame(); const { k } = useMass();
  const linie = interpolate(f, [a + 6, a + 30], [0, 1], { ...CL, easing: weich });
  return (
    <div style={{ position: 'absolute', top, left: 0, right: 0, textAlign: 'center' }}>
      <div style={{ fontFamily: F.mono, fontWeight: 500, fontSize: 24 * k, letterSpacing: 7 * k, color: C.gold, ...ein(f, a, 24, 12) }}>{text}</div>
      <div style={{ margin: `${18 * k}px auto 0`, width: 96 * k, height: 2, background: C.gold, opacity: 0.85, transform: `scaleX(${linie})` }} />
    </div>
  );
};

// ---------- Untertitel im Creator-Stil: Wortgruppen, das gesprochene Wort in Gold ----------
type Wort = { w: string; s: number; e: number };
// @ts-ignore  reines JS, dieselbe Datei nutzt srt-v3.mjs
import { zeitenFuer as zf, gruppen as gr } from './zeiten.js';
const zeitenFuer = (text: string, take: string): Wort[] => zf(text, (WOERTER as Record<string, Wort[]>)[take] || []);
const gruppen = (w: Wort[]): Wort[][] => gr(w);

export const Untertitel: React.FC<{ text: string; take: string; ab?: number }> = ({ text, take, ab = 0 }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig(); const { H, hoch, k } = useMass();
  const t = (f - ab) / fps;
  const w = zeitenFuer(text, take); if (!w.length) return null;
  if (t < w[0].s - 0.05 || t > w[w.length - 1].e + 0.35) return null;
  const gs = gruppen(w);
  let g = gs[0];
  for (const x of gs) { if (t >= x[0].s - 0.05) g = x; }
  const start = g[0].s; const p = interpolate(t, [start - 0.05, start + 0.1], [0, 1], CL);
  const top = hoch ? H * 0.695 : H * 0.835;
  return (
    <div style={{ position: 'absolute', left: 50, right: 50, top, display: 'flex', justifyContent: 'center' }}>
      <div style={{
        fontFamily: F.display, fontWeight: 700, fontSize: 54 * k, lineHeight: 1.18, textAlign: 'center', letterSpacing: '-0.01em',
        background: 'rgba(12,11,9,0.78)', padding: `${10 * k}px ${26 * k}px ${12 * k}px`, borderRadius: 16, maxWidth: 940,
        transform: `scale(${0.94 + 0.06 * p})`, opacity: p,
      }}>
        {g.map((x, i) => {
          const gesprochen = t >= x.s - 0.02;
          return <span key={i} style={{ color: gesprochen ? (t < x.e + 0.08 ? C.goldHell : C.creme) : 'rgba(253,252,250,0.45)' }}>{x.w}{i < g.length - 1 ? ' ' : ''}</span>;
        })}
      </div>
    </div>
  );
};


export const Karte: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <div style={{
    background: 'linear-gradient(180deg, rgba(28,24,17,0.94), rgba(14,12,9,0.96))', border: '1px solid rgba(201,168,76,0.38)',
    borderRadius: 28, boxShadow: '0 40px 90px rgba(0,0,0,0.6)', ...style,
  }}>{children}</div>
);

export const Hinweis: React.FC<{ text: string }> = ({ text }) => {
  const { k, hoch, H } = useMass(); const f = useCurrentFrame();
  return (
    <div style={{ position: 'absolute', left: 60, right: 60, top: hoch ? H * 0.775 : H * 0.955, textAlign: 'center',
      fontFamily: F.body, fontSize: 19 * k, lineHeight: 1.4, color: C.grauDunkel, opacity: interpolate(f, [10, 30], [0, 1], CL) }}>{text}</div>
  );
};
