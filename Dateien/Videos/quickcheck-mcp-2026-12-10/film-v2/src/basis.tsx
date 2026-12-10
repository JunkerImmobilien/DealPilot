// Basis-Szenen (aus dem Werbefilm v3 übernommen): Glanz, Intro, Titel, Dial, Outro. Gleiche Bildsprache in beiden Filmen.
import React from 'react';
import { AbsoluteFill, Img, staticFile, useCurrentFrame, interpolate } from 'remotion';
import { C, F, CL, RUNWAY, ein, wert, raus, weich, useMass } from './theme';
import { Grund, Kamera } from './teile';

// Goldene Schrift mit langsam wanderndem Glanz (nur EIN Wort oder EINE Zeile je Szene)
export const Glanz: React.FC<{ children: React.ReactNode; f: number; dauer: number }> = ({ children, f, dauer }) => (
  <span style={{
    backgroundImage: `linear-gradient(100deg, ${C.goldDunkel} 0%, ${C.goldHell} 40%, #fff6da 50%, ${C.goldHell} 60%, ${C.gold} 100%)`,
    backgroundSize: '220% 100%', backgroundPosition: `${interpolate(f, [0, dauer], [100, 0], CL)}% 50%`,
    WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent',
  }}>{children}</span>
);

// ============ INTRO: Logo-Reveal Gold auf Obsidian ============
export const Intro: React.FC<{ dauer: number; kurz?: boolean; unter: string }> = ({ dauer, kurz = false, unter }) => {
  const f = useCurrentFrame(); const { W, H, k } = useMass();
  const t = kurz ? 0.65 : 1;                                     // Anzeige: dieselbe Bewegung, schneller
  const LB = 760 * k, LH = LB * 247 / 1600; const top = H * 0.44 - LH / 2;
  const linie = wert(f, 0, 20 * t, 0, 1, weich);
  const auf = wert(f, 8 * t, 44 * t, 0, 1);                      // Maske öffnet von der Mitte nach außen
  const glanz = interpolate(f, [34 * t, 70 * t], [-30, 130], CL);
  const raus_ = interpolate(f, [dauer - 14, dauer], [1, 0], CL);
  return (
    <Grund licht={[50, 44]} staerke={0.1 + 0.08 * auf}>
      <AbsoluteFill style={{ opacity: raus_, filter: `blur(${(1 - raus_) * 10}px)` }}>
        <div style={{ position: 'absolute', top: top + LH + 46 * k, left: (W - W * 0.5 * linie) / 2, width: W * 0.5 * linie, height: 2, background: RUNWAY }} />
        <div style={{ position: 'absolute', top, left: (W - LB) / 2, width: LB, height: LH,
          clipPath: `inset(0 ${50 * (1 - auf)}% 0 ${50 * (1 - auf)}%)`, filter: `blur(${(1 - auf) * 10}px)`, transform: `scale(${1.04 - 0.04 * auf})` }}>
          <Img src={staticFile('dealpilot-wortmarke-1600.png')} style={{ width: LB, height: LH }} />
          {/* Lichtkante über die Wortmarke, nur auf der Schrift */}
          <div style={{ position: 'absolute', inset: 0,
            background: `linear-gradient(105deg, rgba(255,255,255,0) ${glanz - 12}%, rgba(255,246,218,0.85) ${glanz}%, rgba(255,255,255,0) ${glanz + 12}%)`,
            WebkitMaskImage: `url(${staticFile('dealpilot-wortmarke-1600.png')})`, WebkitMaskSize: '100% 100%', maskImage: `url(${staticFile('dealpilot-wortmarke-1600.png')})`, maskSize: '100% 100%' }} />
        </div>
        <div style={{ position: 'absolute', top: top + LH + 82 * k, width: W, textAlign: 'center', fontFamily: F.mono, fontSize: 24 * k, letterSpacing: 9 * k, color: C.gold, ...ein(f, kurz ? 8 : 24, kurz ? 18 : 26, 10) }}>
          {unter}
        </div>
      </AbsoluteFill>
    </Grund>
  );
};

// ============ TITEL: „Ankauf, neu gedacht.“ ============
export const Titel: React.FC<{ dauer: number; kicker: string; z1: string; z2: string }> = ({ dauer, kicker, z1, z2 }) => {
  const f = useCurrentFrame(); const { W, H, k } = useMass();
  return (
    <Grund licht={[50, 40]}>
      <Kamera>
        <AbsoluteFill style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', paddingBottom: H * 0.12 }}>
          <div style={{ fontFamily: F.mono, fontSize: 24 * k, letterSpacing: 7 * k, color: C.grau, marginBottom: 36 * k, ...ein(f, 2, 26, 10) }}>{kicker}</div>
          <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 150 * k, lineHeight: 1.0, letterSpacing: '-0.04em', color: C.creme, ...ein(f, 8, 32, 40) }}>{z1}</div>
          <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 150 * k, lineHeight: 1.04, letterSpacing: '-0.04em', ...ein(f, 16, 32, 40) }}>
            <Glanz f={f} dauer={dauer}>{z2}</Glanz>
          </div>
          <div style={{ width: W * 0.2, height: 3, background: RUNWAY, marginTop: 50 * k, transform: `scaleX(${wert(f, 30, 60, 0, 1, weich)})` }} />
        </AbsoluteFill>
      </Kamera>
    </Grund>
  );
};


export const Dial: React.FC<{ score: number; p: number; farbe: string; r: number }> = ({ score, p, farbe, r }) => {
  const u = 2 * Math.PI * r; const anteil = (score / 100) * p;
  return (
    <svg width={r * 2 + 16} height={r * 2 + 16}>
      <circle cx={r + 8} cy={r + 8} r={r} stroke="rgba(255,255,255,0.12)" strokeWidth={12} fill="none" />
      <circle cx={r + 8} cy={r + 8} r={r} stroke={farbe} strokeWidth={12} fill="none" strokeLinecap="round"
        strokeDasharray={`${u * anteil} ${u}`} transform={`rotate(-90 ${r + 8} ${r + 8})`} />
      <text x="50%" y="54%" textAnchor="middle" dominantBaseline="middle" fill={C.creme} style={{ fontFamily: F.display, fontWeight: 700, fontSize: r * 0.78 }}>{Math.round(score * p)}</text>
    </svg>
  );
};

// ============ OUTRO: Logo, Claim, Adresse ============
export const Outro: React.FC<{ dauer: number; kicker: string; fuss: React.ReactNode }> = ({ dauer, kicker, fuss }) => {
  const f = useCurrentFrame(); const { W, H, hoch, k } = useMass();
  const LB = 600 * k, LH = LB * 322 / 1024;
  const top = hoch ? H * 0.2 : H * 0.21;
  const logo = wert(f, 4, 40, 0, 1);
  const glanz = interpolate(f, [30, 70], [-30, 130], CL);
  return (
    <Grund licht={[50, 30]} staerke={0.16}>
      <Kamera bis={1.03}>
        <div style={{ position: 'absolute', top: top - 70 * k, width: W, textAlign: 'center', fontFamily: F.mono, fontSize: 24 * k, letterSpacing: 8 * k, color: C.gold, ...ein(f, 14, 26, 10) }}>{kicker}</div>
        <div style={{ position: 'absolute', top, left: (W - LB) / 2, width: LB, height: LH, opacity: logo, filter: `blur(${(1 - logo) * 14}px)`, transform: `scale(${1.05 - 0.05 * logo})` }}>
          <Img src={staticFile('dealpilot-logo-rahmen-1024.png')} style={{ width: LB, height: LH }} />
          <div style={{ position: 'absolute', inset: 0, borderRadius: 40,
            background: `linear-gradient(105deg, rgba(255,255,255,0) ${glanz - 10}%, rgba(255,246,218,0.22) ${glanz}%, rgba(255,255,255,0) ${glanz + 10}%)` }} />
        </div>
        <div style={{ position: 'absolute', top: top + LH + 80 * k, width: W, textAlign: 'center' }}>
          <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 84 * k, lineHeight: 1.05, letterSpacing: '-0.03em', color: C.creme, ...ein(f, 26, 30, 30) }}>Erst prüfen,</div>
          <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 84 * k, lineHeight: 1.08, letterSpacing: '-0.03em', ...ein(f, 34, 30, 30) }}><Glanz f={f} dauer={dauer}>dann boarden.</Glanz></div>
        </div>
        <div style={{ position: 'absolute', top: top + LH + (hoch ? 330 : 290) * k, width: W, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 22 * k, ...ein(f, 48, 28, 20) }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 * k, background: RUNWAY, borderRadius: 70, padding: `${18 * k}px ${44 * k}px`, boxShadow: '0 20px 60px rgba(201,168,76,0.25)' }}>
            <span style={{ fontFamily: F.display, fontWeight: 700, fontSize: 42 * k, color: C.obsidian }}>www.dealpilot.immo</span>
          </div>
          <div style={{ fontFamily: F.mono, fontSize: 20 * k, letterSpacing: 5 * k, color: C.grau }}>IN CLAUDE UND CHATGPT</div>
        </div>
      </Kamera>
      <div style={{ position: 'absolute', bottom: hoch ? H * 0.2 : 22, left: 60, right: 60, textAlign: 'center', fontFamily: F.body, fontSize: 17 * k, lineHeight: 1.45, color: C.grauDunkel, ...ein(f, 56, 24, 0) }}>
        {fuss}
      </div>
    </Grund>
  );
};
