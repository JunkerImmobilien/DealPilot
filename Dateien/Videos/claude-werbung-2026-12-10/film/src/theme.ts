// Werbefilm „DealPilot in Claude und ChatGPT“ (10.12.2026) · Marke und gemeinsame Helfer
import { loadFont } from '@remotion/fonts';
import { interpolate, Easing, staticFile, useVideoConfig } from 'remotion';

export const C = {
  obsidian: '#050505', grund: '#1a1712', gold: '#C9A84C', goldHell: '#E8CC7A', goldDunkel: '#b8932f',
  gruen: '#3FA56C', rot: '#D8564C', creme: '#FDFCFA', grau: '#BDB6A6', grauDunkel: '#8A8170', karte: '#16130E',
};
export const F = { display: 'SpaceGrotesk', body: 'Inter', mono: 'JetBrainsMono' };

let geladen = false;
export const ladeSchriften = () => {
  if (geladen) return; geladen = true;
  loadFont({ family: 'SpaceGrotesk', url: staticFile('SpaceGrotesk-Bold.ttf'), weight: '700' });
  loadFont({ family: 'SpaceGrotesk', url: staticFile('SpaceGrotesk-Medium.ttf'), weight: '500' });
  loadFont({ family: 'Inter', url: staticFile('Inter-Medium.ttf'), weight: '500' });
  loadFont({ family: 'Inter', url: staticFile('Inter.ttf'), weight: '400' });
  loadFont({ family: 'JetBrainsMono', url: staticFile('JetBrainsMono-Medium.ttf'), weight: '500' });
};

const CL = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
// Einblenden ab Bild a über d Bilder: Deckkraft und kleiner Weg nach oben
export const ein = (f: number, a: number, d = 14, weg = 40) => {
  const p = interpolate(f, [a, a + d], [0, 1], { ...CL, easing: Easing.out(Easing.cubic) });
  return { opacity: p, transform: `translateY(${(1 - p) * weg}px)` };
};
export const wert = (f: number, a: number, b: number, von: number, bis: number, ease = Easing.out(Easing.cubic)) =>
  interpolate(f, [a, b], [von, bis], { ...CL, easing: ease });
export const aus = (f: number, dauer: number, d = 10) => interpolate(f, [dauer - d, dauer], [1, 0], CL);

// Hochformat (9:16) oder Feed (4:5): Maßstab für Schrift und Abstände
export const useMass = () => {
  const { width, height } = useVideoConfig();
  const hoch = height / width > 1.5;
  return { W: width, H: height, hoch, k: hoch ? 1 : 0.84 };
};

export const euro = (n: number) => n.toLocaleString('de-DE') + ' €';
