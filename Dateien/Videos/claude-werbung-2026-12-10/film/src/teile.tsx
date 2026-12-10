// Bausteine: Hintergrund, Kicker, Untertitel, Karte
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { C, F, ein, useMass } from './theme';

export const Grund: React.FC<{ children?: React.ReactNode; schimmer?: boolean }> = ({ children, schimmer = true }) => {
  const f = useCurrentFrame();
  const { W, H } = useMass();
  const x = 70 + Math.sin(f / 90) * 8, y = 12 + Math.cos(f / 110) * 4;
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 45%, ${C.grund} 0%, #0b0a08 62%, ${C.obsidian} 100%)` }}>
      {schimmer && <AbsoluteFill style={{ background: `radial-gradient(circle at ${x}% ${y}%, rgba(201,168,76,0.16), rgba(201,168,76,0) 45%)` }} />}
      <AbsoluteFill style={{
        backgroundImage: 'linear-gradient(rgba(201,168,76,0.045) 1px, transparent 1px), linear-gradient(90deg, rgba(201,168,76,0.045) 1px, transparent 1px)',
        backgroundSize: `${Math.round(W / 12)}px ${Math.round(W / 12)}px`, maskImage: 'radial-gradient(ellipse at 50% 40%, black 20%, transparent 75%)',
        WebkitMaskImage: 'radial-gradient(ellipse at 50% 40%, black 20%, transparent 75%)', height: H,
      }} />
      {children}
    </AbsoluteFill>
  );
};

export const Kicker: React.FC<{ text: string; a?: number; top: number }> = ({ text, a = 0, top }) => {
  const f = useCurrentFrame(); const { k } = useMass();
  return (
    <div style={{ position: 'absolute', top, left: 0, right: 0, textAlign: 'center', ...ein(f, a, 14, 20) }}>
      <div style={{ fontFamily: F.mono, fontWeight: 500, fontSize: 26 * k, letterSpacing: 6 * k, color: C.gold }}>{text}</div>
      <div style={{ margin: `${16 * k}px auto 0`, width: 120 * k, height: 3, background: C.gold, opacity: 0.8 }} />
    </div>
  );
};

// Untertitel: Satzstücke im Verhältnis der Zeichen über die Dauer des Takes verteilt
export const Untertitel: React.FC<{ text: string; dauer: number; ab?: number }> = ({ text, dauer, ab = 0 }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig(); const { H, hoch, k } = useMass();
  const teile: string[] = [];
  for (const satz of text.split(/(?<=[.?!])\s+/)) {
    if (satz.length <= 44) { teile.push(satz); continue; }
    const st = satz.split(/(?<=,)\s+/); let akt = '';
    for (const s of st) { if ((akt + ' ' + s).trim().length > 44 && akt) { teile.push(akt); akt = s; } else akt = (akt + ' ' + s).trim(); }
    if (akt) teile.push(akt);
  }
  const gesamt = teile.reduce((s, t) => s + t.length, 0);
  const t = (f - ab) / fps; if (t < 0 || t > dauer + 0.4) return null;
  let acc = 0, aktiv = teile[teile.length - 1];
  for (const s of teile) { const d = dauer * s.length / gesamt; if (t < acc + d) { aktiv = s; break; } acc += d; }
  const unten = hoch ? H * 0.205 : 46;
  return (
    <div style={{ position: 'absolute', left: 60, right: 60, bottom: unten, display: 'flex', justifyContent: 'center' }}>
      <div style={{
        fontFamily: F.body, fontWeight: 500, fontSize: 40 * k, lineHeight: 1.3, color: C.creme, textAlign: 'center',
        background: 'rgba(5,5,5,0.72)', padding: `${12 * k}px ${26 * k}px`, borderRadius: 14, maxWidth: 900,
        border: '1px solid rgba(201,168,76,0.25)',
      }}>{aktiv}</div>
    </div>
  );
};

export const Karte: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <div style={{
    background: 'linear-gradient(180deg, rgba(30,26,19,0.96), rgba(17,15,11,0.96))', border: '1.5px solid rgba(201,168,76,0.45)',
    borderRadius: 26, boxShadow: '0 30px 80px rgba(0,0,0,0.55), 0 0 0 1px rgba(0,0,0,0.4)', ...style,
  }}>{children}</div>
);

export const Hinweis: React.FC<{ text: string }> = ({ text }) => {
  const { k, hoch, H } = useMass();
  return (
    <div style={{ position: 'absolute', left: 40, right: 40, bottom: hoch ? H * 0.175 : 12, textAlign: 'center',
      fontFamily: F.body, fontSize: 19 * k, color: C.grauDunkel }}>{text}</div>
  );
};
