// Werbefilm „Vom Auto bis zur Bank“ (10.12.2026) · Marke, Kurven und gemeinsame Helfer, aus dem Werbefilm v3 übernommen
import { loadFont } from '@remotion/fonts';
import { interpolate, Easing, staticFile, useVideoConfig } from 'remotion';

export const C = {
  obsidian: '#050505', grund: '#14110c', gold: '#C9A84C', goldHell: '#E8CC7A', goldDunkel: '#b8932f',
  gruen: '#3FA56C', rot: '#D8564C', creme: '#FDFCFA', grau: '#A8A196', grauDunkel: '#6F685C', karte: '#12100c',
};
export const F = { display: 'SpaceGrotesk', body: 'Inter', mono: 'JetBrainsMono' };
export const RUNWAY = `linear-gradient(110deg, ${C.goldHell}, ${C.gold} 55%, ${C.goldDunkel})`;

let geladen = false;
export const ladeSchriften = () => {
  if (geladen) return; geladen = true;
  loadFont({ family: 'SpaceGrotesk', url: staticFile('SpaceGrotesk-Bold.ttf'), weight: '700' });
  loadFont({ family: 'SpaceGrotesk', url: staticFile('SpaceGrotesk-Medium.ttf'), weight: '500' });
  loadFont({ family: 'Inter', url: staticFile('Inter-Medium.ttf'), weight: '500' });
  loadFont({ family: 'Inter', url: staticFile('Inter.ttf'), weight: '400' });
  loadFont({ family: 'JetBrainsMono', url: staticFile('JetBrainsMono-Medium.ttf'), weight: '500' });
};

// Kurven im ruhigen Premium-Stil: langer Auslauf beim Eintreten, kurzer beim Gehen, weich bei Kamerafahrten
export const raus = Easing.bezier(0.16, 1, 0.3, 1);
export const weich = Easing.bezier(0.65, 0, 0.35, 1);
export const rein = Easing.bezier(0.7, 0, 0.84, 0);

export const CL = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

// Einblenden aus der Unschärfe ab Bild a über d Bilder
export const ein = (f: number, a: number, d = 28, weg = 36) => {
  const p = interpolate(f, [a, a + d], [0, 1], { ...CL, easing: raus });
  return { opacity: p, filter: `blur(${(1 - p) * 14}px)`, transform: `translateY(${(1 - p) * weg}px)` } as const;
};
export const wert = (f: number, a: number, b: number, von: number, bis: number, ease = raus) =>
  interpolate(f, [a, b], [von, bis], { ...CL, easing: ease });

// Hochformat (9:16) oder Feed (4:5): Maßstab für Schrift und Abstände
export const useMass = () => {
  const { width, height } = useVideoConfig();
  const hoch = height / width > 1.5;
  return { W: width, H: height, hoch, k: hoch ? 1 : 0.86 };
};

export const euro = (n: number) => Math.round(n).toLocaleString('de-DE') + ' €';
