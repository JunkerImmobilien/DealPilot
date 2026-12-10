// Startbild (Marcel 10.12.2026, nur Fassung ohne Musik): DealPilot „funktioniert mit“ Claude und ChatGPT.
// Logos unverändert aus den Presse-/Brand-Paketen (Anthropic Press Kit „Claude logo - Ivory.svg“, OpenAI
// openai-logos.zip „OAI_OpenAI-Blossom_White.svg“), nur proportional skaliert. DealPilot bleibt das größte Zeichen.
// Markenrecht vor Veröffentlichung prüfen (siehe FREIGABE.md im Ordner ohne-musik).
import React from 'react';
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from 'remotion';
import { C, F, RUNWAY, ein, wert, weich, useMass } from './theme';
import { Grund } from './teile';

export const START_S = 2.6;

export const Startbild: React.FC = () => {
  const f = useCurrentFrame(); const { W, H, k } = useMass();
  const quer = W > H;
  const LB = (quer ? 620 : 700) * k, LH = LB * 247 / 1600;     // DealPilot-Wortmarke 1600 × 247
  const CB = (quer ? 360 : 400) * k, CH = CB * 2000 / 9156;     // Claude-Logo 9156 × 2000
  const OB = CH * 1.9;                                          // Blossom quadratisch, optisch gleich schwer wie das Claude-Logo
  const linie = wert(f, 10, 34, 0, 1, weich);
  return (
    <Grund licht={[50, 42]} staerke={0.12}>
      <AbsoluteFill style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', paddingBottom: H * (quer ? 0.02 : 0.06) }}>
        <div style={ein(f, 0, 24, 24)}>
          <Img src={staticFile('dealpilot-wortmarke-1600.png')} style={{ width: LB, height: LH, display: 'block' }} />
        </div>
        <div style={{ width: W * (quer ? 0.22 : 0.4), height: 2, background: RUNWAY, margin: `${46 * k}px 0 ${30 * k}px`, transform: `scaleX(${linie})` }} />
        <div style={{ fontFamily: F.mono, fontSize: 24 * k, letterSpacing: 9 * k, color: C.gold, marginBottom: 54 * k, ...ein(f, 14, 22, 10) }}>
          FUNKTIONIERT MIT
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 76 * k }}>
          <div style={ein(f, 22, 24, 18)}>
            <Img src={staticFile('logo-claude-ivory.svg')} style={{ width: CB, height: CH, display: 'block' }} />
          </div>
          <div style={{ width: 2, height: OB * 1.1, background: C.grauDunkel, opacity: wert(f, 26, 40, 0, 0.8) }} />
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 * k, ...ein(f, 30, 24, 18) }}>
            <Img src={staticFile('logo-openai-blossom-white.svg')} style={{ width: OB, height: OB, display: 'block' }} />
            <div style={{ fontFamily: F.body, fontWeight: 500, fontSize: 30 * k, color: C.creme, letterSpacing: '0.01em' }}>ChatGPT</div>
          </div>
        </div>
      </AbsoluteFill>
    </Grund>
  );
};
