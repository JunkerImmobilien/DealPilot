// Szenen „Vom Auto bis zur Bank“ v3 (10.12.2026; v2 erweitert: Marcel als Bild-im-Bild neben den Ansichten, Aussteigen, Reaktion, Nahaufnahmen in Treppe und Bank).
// Aus v2: Marcel als Hauptfigur: seine Szenen sind PLÄTZE (Platz), die einen KI-Clip zeigen,
// sobald er in plan.json unter "clip" steht und in public liegt. Ohne Clip zeigt der Platz eine gekennzeichnete Tafel (Vorschau).
// Handy: Rahmen nachgebaut, darin die ECHTEN Ansichten aus dem Connector (Bilder in public/a-*.png, 420 CSS-px breit, Faktor 2,5).
// Zahlen nur aus daten.ts.
import React from 'react';
import { AbsoluteFill, Sequence, Img, OffthreadVideo, staticFile, useCurrentFrame, useVideoConfig, interpolate, spring, Easing } from 'remotion';
import { C, F, CL, RUNWAY, ein, wert, raus, weich, useMass, euro } from './theme';
import { Grund, Kamera, Karte } from './teile';
import { D, ARGUMENTE, BANK } from './daten';

const Glanz: React.FC<{ children: React.ReactNode; f: number; dauer: number }> = ({ children, f, dauer }) => (
  <span style={{
    backgroundImage: `linear-gradient(100deg, ${C.goldDunkel} 0%, ${C.goldHell} 40%, #fff6da 50%, ${C.goldHell} 60%, ${C.gold} 100%)`,
    backgroundSize: '220% 100%', backgroundPosition: `${interpolate(f, [0, dauer], [100, 0], CL)}% 50%`,
    WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent',
  }}>{children}</span>
);

// ---------- Platz für eine Szene mit Marcel (KI-Clip) ----------
// v4: ton = Ton des Clips spielen (lippensynchrone KI-Clips, die Stimme steckt im Clip), oben = Bildausschnitt in % (objectPosition)
export type Platz = { clip?: string | null; titel: string; bild: string; ab?: number; rate?: number; ton?: boolean; oben?: number };
export const PlatzBild: React.FC<{ p: Platz; zoom?: [number, number]; dunkel?: number; blur?: number }> = ({ p, zoom = [1.0, 1.05], dunkel = 0, blur = 0 }) => {
  const f = useCurrentFrame(); const { durationInFrames, fps } = useVideoConfig(); const { W, H, k } = useMass();
  const s = interpolate(f, [0, durationInFrames], zoom, { ...CL, easing: weich });
  if (p.clip) {
    return (
      <AbsoluteFill style={{ background: C.obsidian }}>
        <AbsoluteFill style={{ transform: `scale(${s})`, filter: blur ? `blur(${blur}px)` : undefined }}>
          <OffthreadVideo src={staticFile(p.clip)} muted={!p.ton} playbackRate={p.rate || 1} startFrom={Math.round((p.ab || 0) * fps)} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: `50% ${p.oben ?? 50}%` }} />
        </AbsoluteFill>
        <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(5,5,5,0.55) 0%, rgba(5,5,5,0) 22%, rgba(5,5,5,0) 58%, rgba(5,5,5,0.55) 100%)' }} />
        {dunkel > 0 && <AbsoluteFill style={{ background: `rgba(5,5,5,${dunkel})` }} />}
      </AbsoluteFill>
    );
  }
  // Vorschau ohne Clip: gekennzeichnete Tafel
  return (
    <Grund licht={[50, 45]} staerke={0.1}>
      <AbsoluteFill style={{ filter: blur ? `blur(${blur * 0.4}px)` : undefined, opacity: 1 - dunkel * 0.6 }}>
        <div style={{ position: 'absolute', left: 70, right: 70, top: H * 0.3, height: H * 0.34, border: `3px dashed rgba(201,168,76,0.55)`, borderRadius: 36,
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 40, textAlign: 'center' }}>
          <div style={{ fontFamily: F.mono, fontSize: 22 * k, letterSpacing: 5 * k, color: C.gold }}>KI-SZENE MIT MARCEL · FOLGT</div>
          <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 46 * k, color: C.creme, marginTop: 18 * k, lineHeight: 1.15 }}>{p.titel}</div>
          <div style={{ fontFamily: F.body, fontSize: 24 * k, color: C.grau, marginTop: 16 * k, lineHeight: 1.4, maxWidth: W - 260 }}>{p.bild}</div>
        </div>
      </AbsoluteFill>
    </Grund>
  );
};

// Kopfzeile über dem Bild
export const Kopf: React.FC<{ kicker: string; zeile?: string; a?: number }> = ({ kicker, zeile, a = 4 }) => {
  const f = useCurrentFrame(); const { W, hoch, k } = useMass();
  return (
    <div style={{ position: 'absolute', top: hoch ? 150 : 50, width: W, textAlign: 'center' }}>
      <div style={{ fontFamily: F.mono, fontWeight: 500, fontSize: 24 * k, letterSpacing: 7 * k, color: C.goldHell, textShadow: '0 2px 14px rgba(0,0,0,0.8)', ...ein(f, a, 22, 10) }}>{kicker}</div>
      {zeile && <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 70 * k, lineHeight: 1.05, letterSpacing: '-0.03em', color: C.creme, marginTop: 14 * k,
        textShadow: '0 4px 30px rgba(0,0,0,0.75)', ...ein(f, a + 4, 26, 24) }}>{zeile}</div>}
    </div>
  );
};

// Vorgeschlagener Wortlaut ohne Ton (Vorschau), gleiche Stelle wie die Untertitel
export const Vorschlag: React.FC<{ text: string; sprecher: string; a?: number; bis?: number }> = ({ text, sprecher, a = 6, bis = 99999 }) => {
  const f = useCurrentFrame(); const { H, hoch, k } = useMass();
  return (
    <div style={{ position: 'absolute', left: 60, right: 60, top: hoch ? H * 0.6 : H * 0.55, display: 'flex', flexDirection: 'column', alignItems: 'center', ...ein(f, a, 20, 10), opacity: Math.min(ein(f, a, 20, 10).opacity, interpolate(f, [bis - 8, bis], [1, 0], CL)) }}>
      <div style={{ fontFamily: F.mono, fontSize: 18 * k, letterSpacing: 4 * k, color: C.obsidian, background: C.gold, padding: `${4 * k}px ${12 * k}px`, borderRadius: 8, marginBottom: 8 * k }}>
        {sprecher} · VORSCHLAG WORTLAUT, NOCH OHNE TON</div>
      <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 40 * k, lineHeight: 1.22, textAlign: 'center', color: C.creme, background: 'rgba(12,11,9,0.82)',
        padding: `${12 * k}px ${24 * k}px`, borderRadius: 16, border: '2px dashed rgba(201,168,76,0.6)' }}>{text}</div>
    </div>
  );
};

// ---------- Telefon: Rahmen nachgebaut, Kopf „Claude · DealPilot verbunden“, Inhalt frei ----------
export const useTelefon = () => {
  const { W, hoch } = useMass();
  const PH = hoch ? 1300 : 1060; const PB = Math.round(PH * (hoch ? 0.492 : 0.5));
  return { PH, PB, IB: PB - 20, links: (W - PB) / 2, top: hoch ? 140 : 40, KOPF: 112 };
};
const Mikro: React.FC<{ an: boolean; f: number }> = ({ an, f }) => (
  <div style={{ width: 56, height: 56, borderRadius: 28, background: an ? C.gold : '#2e2b26', display: 'flex', alignItems: 'center', justifyContent: 'center',
    boxShadow: an ? `0 0 0 ${6 + 4 * Math.abs(Math.sin(f / 5))}px rgba(201,168,76,0.25)` : 'none' }}>
    <svg width="26" height="26" viewBox="0 0 24 24"><rect x="8.5" y="3" width="7" height="12" rx="3.5" fill={an ? C.obsidian : C.creme} /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" stroke={an ? C.obsidian : C.creme} strokeWidth="2" fill="none" strokeLinecap="round" /></svg>
  </div>
);
const Welle: React.FC<{ f: number }> = ({ f }) => (
  <div style={{ display: 'flex', gap: 6, alignItems: 'center', height: 44 }}>
    {Array.from({ length: 24 }).map((_, i) => {
      const h = 22 + 16 * Math.abs(Math.sin(f / 3.1 + i * 0.9)) * Math.abs(Math.cos(f / 7 + i * 0.37));
      return <div key={i} style={{ width: 5, height: h, borderRadius: 3, background: C.goldHell, opacity: 0.85 }} />;
    })}
  </div>
);
export const Telefon: React.FC<{ auf?: number; children: React.ReactNode; eingabe?: boolean; hoert?: boolean; tipp?: number; label?: string }> = ({ auf = 1, children, eingabe = true, hoert = false, tipp = -100, label }) => {
  const f = useCurrentFrame(); const { W } = useMass(); const T = useTelefon();
  const tp = interpolate(f, [tipp, tipp + 14], [0, 1], CL);
  return (
    <>
      <div style={{ position: 'absolute', left: T.links, top: T.top, width: T.PB, height: T.PH, opacity: auf,
        transform: `perspective(1600px) translateY(${(1 - auf) * 220}px) rotateX(${(1 - auf) * 14}deg)`, transformOrigin: '50% 30%',
        borderRadius: 66, background: '#0b0b0a', border: '10px solid #24221e', boxShadow: '0 50px 130px rgba(0,0,0,0.75), 0 0 0 1.5px rgba(201,168,76,0.35)', overflow: 'hidden' }}>
        <div style={{ height: 46, display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 36px', fontFamily: F.body, fontSize: 18, color: C.creme, background: '#0b0b0a', position: 'relative', zIndex: 3 }}>
          <span>9:41</span><div style={{ width: 110, height: 28, borderRadius: 16, background: '#000' }} /><span>5G</span>
        </div>
        <div style={{ height: 66, padding: '0 24px', borderBottom: '1px solid rgba(255,255,255,0.08)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#0b0b0a', position: 'relative', zIndex: 3 }}>
          <span style={{ fontFamily: F.display, fontWeight: 700, fontSize: 26, color: C.creme }}>Claude</span>
          <span style={{ fontFamily: F.mono, fontSize: 14, color: C.gruen, border: `1px solid ${C.gruen}`, borderRadius: 20, padding: '4px 10px' }}>● DealPilot verbunden</span>
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: T.KOPF, bottom: 0, overflow: 'hidden' }}>{children}</div>
        {eingabe && (
          <div style={{ position: 'absolute', left: 16, right: 16, bottom: 22, height: 78, borderRadius: 40, background: '#1d1b17', border: '1px solid rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', padding: '0 12px 0 24px', gap: 12, zIndex: 4 }}>
            <div style={{ flex: 1, display: 'flex', alignItems: 'center' }}>
              {hoert ? <Welle f={f} /> : <span style={{ fontFamily: F.body, fontSize: 20, color: C.grauDunkel }}>Nachricht an Claude</span>}
            </div>
            <div style={{ position: 'relative' }}>
              <Mikro an={hoert} f={f} />
              {tp > 0 && tp < 1 && <div style={{ position: 'absolute', left: 28 - 40 * tp, top: 28 - 40 * tp, width: 80 * tp, height: 80 * tp, borderRadius: '50%', border: `3px solid ${C.goldHell}`, opacity: 1 - tp }} />}
            </div>
          </div>
        )}
      </div>
      <div style={{ position: 'absolute', top: T.top + T.PH + 12, width: W, textAlign: 'center', fontFamily: F.mono, fontSize: 16, letterSpacing: 3, color: C.grau, opacity: auf }}>
        {label || 'RAHMEN NACHGEBAUT · ANSICHT AUS DEALPILOT'}</div>
    </>
  );
};

// Echte Ansicht (Bild) im Telefon, gescrollt nach Schlüsselbildern [Bild, y in CSS-px der Ansicht]
export const Ansicht: React.FC<{ src: string; keys: [number, number][]; oben?: number }> = ({ src, keys, oben = 0 }) => {
  const f = useCurrentFrame(); const T = useTelefon();
  const s = (T.PB - 20) / 1050 * 2.5;
  const y = keys.length > 1 ? interpolate(f, keys.map((x) => x[0]), keys.map((x) => x[1]), { ...CL, easing: Easing.bezier(0.65, 0, 0.35, 1) }) : keys[0][1];
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top: oben, bottom: 0, overflow: 'hidden' }}>
      <Img src={staticFile(src)} style={{ position: 'absolute', left: 0, top: -y * s, width: T.PB - 20 }} />
    </div>
  );
};

const Blase: React.FC<{ text: string; f: number; a: number; zeichen?: number; cursor?: boolean }> = ({ text, f, a, zeichen, cursor }) => (
  <div style={{ alignSelf: 'flex-end', maxWidth: '88%', background: '#2a2620', borderRadius: '22px 22px 6px 22px', padding: '14px 18px', ...ein(f, a, 12, 10) }}>
    <div style={{ fontFamily: F.body, fontSize: 21, lineHeight: 1.4, color: C.creme }}>{zeichen === undefined ? text : text.slice(0, zeichen)}{cursor ? <span style={{ color: C.gold }}>▍</span> : null}</div>
  </div>
);
const Status: React.FC<{ text: string; f: number; a: number; b: number }> = ({ text, f, a, b }) => (
  <div style={{ fontFamily: F.mono, fontSize: 17, color: C.gold, opacity: interpolate(f, [a, a + 6, b, b + 8], [0, 1, 1, 0], CL) }}>
    {text}{'.'.repeat(1 + Math.floor(Math.max(0, f - a) / 6) % 3)}</div>
);

// ============ START: DealPilot funktioniert mit Claude und ChatGPT (aus v1, offizielle Logos unverändert) ============
export const Start: React.FC<{ dauer: number }> = ({ dauer }) => {
  const f = useCurrentFrame(); const { W, H, k } = useMass();
  const LB = 620 * k, LH = LB * 247 / 1600; const top = H * 0.36;
  const linie = wert(f, 18, 40, 0, 1, weich); const raus_ = interpolate(f, [dauer - 12, dauer], [1, 0], CL);
  const CW = 300 * k, CH = CW * 2000 / 9156; const BW = 92 * k;
  return (
    <Grund licht={[50, 40]} staerke={0.14}>
      <AbsoluteFill style={{ opacity: raus_ }}>
        <div style={{ position: 'absolute', top, left: (W - LB) / 2, width: LB, height: LH, ...ein(f, 0, 22, 0) }}>
          <Img src={staticFile('dealpilot-wortmarke-1600.png')} style={{ width: LB, height: LH }} />
        </div>
        <div style={{ position: 'absolute', top: top + LH + 50 * k, width: W, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 20 * k }}>
          <div style={{ width: 70 * k, height: 2, background: RUNWAY, transform: `scaleX(${linie})`, transformOrigin: 'right' }} />
          <span style={{ fontFamily: F.mono, fontSize: 24 * k, letterSpacing: 7 * k, color: C.gold, ...ein(f, 12, 22, 8) }}>FUNKTIONIERT MIT</span>
          <div style={{ width: 70 * k, height: 2, background: RUNWAY, transform: `scaleX(${linie})`, transformOrigin: 'left' }} />
        </div>
        <div style={{ position: 'absolute', top: top + LH + 140 * k, width: W, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 110 * k }}>
          <div style={{ ...ein(f, 20, 24, 16) }}><Img src={staticFile('logo-claude.svg')} style={{ width: CW, height: CH, display: 'block' }} /></div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 22 * k, ...ein(f, 26, 24, 16) }}>
            <Img src={staticFile('logo-openai-blossom.svg')} style={{ width: BW, height: BW, display: 'block' }} />
            <span style={{ fontFamily: F.body, fontWeight: 500, fontSize: 50 * k, color: C.creme }}>ChatGPT</span>
          </div>
        </div>
      </AbsoluteFill>
    </Grund>
  );
};

// ============ 2 AUTO ============
export const Auto: React.FC<{ p: Platz; hook?: boolean }> = ({ p, hook }) => (
  <AbsoluteFill>
    <PlatzBild p={p} zoom={[1.0, 1.06]} />
    {hook ? <Kopf kicker="GLEICH BESICHTIGUNG" zeile="Nichts vorbereitet." a={0} /> : <Kopf kicker="VOR DEM HAUS" zeile="Noch im Auto." a={2} />}
  </AbsoluteFill>
);

// ============ 3 HOCHLADEN: Marcel tippt, dann 15 Dateien ============
export const Hochladen: React.FC<{ p: Platz; dauer: number }> = ({ p, dauer }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig();
  const PA = 42; const auf = spring({ frame: f - PA, fps, config: { damping: 200, mass: 1.2 } });
  const fertig = PA + 20 + D.dateien.length * 3;
  return (
    <AbsoluteFill>
      <PlatzBild p={p} zoom={[1.0, 1.08]} dunkel={0.55 * auf} blur={6 * auf} />
      {f < PA + 10 && <Kopf kicker="UNTERLAGEN HOCHLADEN" a={2} />}
      <Telefon auf={auf} label="RAHMEN NACHGEBAUT · DATEIEN DES BEISPIELHAUSES">
        <div style={{ padding: '20px 20px', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ alignSelf: 'flex-end', width: '92%', background: '#2a2620', borderRadius: '22px 22px 6px 22px', padding: '14px 16px' }}>
            <div style={{ fontFamily: F.mono, fontSize: 15, color: C.gold, letterSpacing: 2, marginBottom: 8 }}>{Math.min(D.dateien.length, Math.max(0, Math.floor((f - PA - 14) / 3)))} VON 15 DATEIEN</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
              {D.dateien.map((d, i) => (
                <span key={i} style={{ fontFamily: F.body, fontSize: 15, color: C.creme, background: '#1a1814', border: '1px solid rgba(201,168,76,0.3)', borderRadius: 10, padding: '5px 9px', ...ein(f, PA + 14 + i * 3, 10, 6) }}>{d}</span>
              ))}
            </div>
          </div>
          {f > fertig && <Status text="DealPilot liest die Unterlagen" f={f} a={fertig} b={dauer} />}
        </div>
      </Telefon>
    </AbsoluteFill>
  );
};

// ============ 4 SPRACHNACHRICHT: Handy am Mund, Tipp auf das Mikrofon ============
export const Sprach: React.FC<{ p: Platz; dauer: number; T0: number; T1: number }> = ({ p, T0, T1 }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig();
  const auf = spring({ frame: f - 2, fps, config: { damping: 200, mass: 1.2 } });
  const tipp = T0 - 10; const hoert = f >= tipp + 4 && f < T1 + 4;
  const zeichen = Math.round(interpolate(f, [T0, T1], [0, D.sprach.length], CL));
  return (
    <AbsoluteFill>
      <PlatzBild p={p} zoom={[1.02, 1.1]} dunkel={0.5 * auf} blur={5 * auf} />
      <Telefon auf={auf} hoert={hoert} tipp={tipp} label="RAHMEN NACHGEBAUT · GESPROCHEN, NICHT GETIPPT">
        <div style={{ padding: '20px 20px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ alignSelf: 'flex-end', width: '80%', background: '#2a2620', borderRadius: 16, padding: '8px 14px', fontFamily: F.mono, fontSize: 15, color: C.grau }}>15 Dateien · Lindenallee 14</div>
          {f >= T0 && <Blase text={D.sprach} f={f} a={T0} zeichen={zeichen} cursor={hoert} />}
        </div>
      </Telefon>
    </AbsoluteFill>
  );
};

// ============ 5 bis 7: echte Ansichten im Telefon ============
// v3: mit reaktion (KI-Clip mit Marcel) steht das Telefon links (Faktor 0,78) und Marcel rechts daneben als Bild-im-Bild.
export const Reaktion: React.FC<{ p: Platz }> = ({ p }) => {
  const f = useCurrentFrame(); const { W, hoch } = useMass();
  const B = 420, HB = hoch ? 600 : 520, L = W - B - 50, T = hoch ? 300 : 110;
  const e = interpolate(f, [6, 26], [0, 1], { ...CL, easing: raus });
  return (
    <div style={{ position: 'absolute', left: L, top: T, width: B, height: HB, borderRadius: 34, overflow: 'hidden', border: '2px solid rgba(201,168,76,0.6)',
      boxShadow: '0 40px 100px rgba(0,0,0,0.7)', opacity: e, transform: `translateX(${(1 - e) * 60}px)` }}>
      <OffthreadVideo src={staticFile(p.clip as string)} muted playbackRate={p.rate || 1} startFrom={Math.round((p.ab || 0) * 30)} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 30%' }} />
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 70, background: 'linear-gradient(180deg, rgba(5,5,5,0), rgba(5,5,5,0.7))' }} />
    </div>
  );
};
// v3b: fuss = Pille unter dem Telefon (z. B. die ganze Spanne der Marktpreisindikation)
/* v5 · Fassung 2 (Marcel 11.12.2026 „nimm b“, Vorschau vorschau-v5.html ?v=2): die echte Ansicht im Telefon wird abgedunkelt,
   davor eine große Karte mit den drei Zahlen des Moments. Sie bewegt sich mit dem Telefon (gleiche Verschiebung wie die Ansicht). */
export type ZahlKarte = { ab: number; k: string; z: React.ReactNode; t: string; zl?: string; zw?: React.ReactNode };
const KarteGross: React.FC<{ c: ZahlKarte; f: number }> = ({ c, f }) => {
  const T = useTelefon(); const u = T.PB / 860;
  return (
    <div style={{ position: 'absolute', left: T.links - 30 * u, width: T.PB + 60 * u, top: T.top + T.PH * 0.30, background: '#FBF6E9', color: C.obsidian,
      borderRadius: 36 * u, padding: `${50 * u}px ${56 * u}px`, boxShadow: '0 30px 90px rgba(0,0,0,.7)', boxSizing: 'border-box', ...ein(f, c.ab, 16, 30) }}>
      <div style={{ fontFamily: F.mono, fontSize: 26 * u, letterSpacing: 3.5 * u, color: '#8a7a4c' }}>{c.k}</div>
      <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 118 * u, lineHeight: 1.05, margin: `${14 * u}px 0 ${6 * u}px` }}>{c.z}</div>
      <div style={{ fontFamily: F.body, fontSize: 37 * u, lineHeight: 1.35, color: '#2b2b2b' }}>{c.t}</div>
      {c.zl && <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 20 * u, borderTop: `2px solid #e5dcc4`, paddingTop: 24 * u, marginTop: 28 * u }}>
        <span style={{ fontFamily: F.body, fontSize: 33 * u, color: '#444' }}>{c.zl}</span>
        <b style={{ fontFamily: F.display, fontSize: 62 * u, whiteSpace: 'nowrap' }}>{c.zw}</b>
      </div>}
    </div>
  );
};

export const AnsichtSzene: React.FC<{ src: string; keys: [number, number][]; kicker: string; status?: string; dauer: number; reaktion?: Platz; fuss?: string; karte?: ZahlKarte }> = ({ src, keys, kicker, status, reaktion, fuss, karte }) => {
  const f = useCurrentFrame(); const { W, hoch } = useMass(); const R = status ? 22 : 0;
  const e = interpolate(f, [R, R + 18], [0, 1], { ...CL, easing: raus });
  const T = useTelefon(); const SK = 0.78;
  const dx = reaktion && reaktion.clip ? 50 + T.PB * SK / 2 - W / 2 : 0;
  return (
    <Grund licht={[50, 20]} staerke={0.12}>
      <AbsoluteFill style={reaktion && reaktion.clip ? { transform: `translateX(${dx}px) scale(${SK})`, transformOrigin: `50% ${T.top}px` } : undefined}>
      <Telefon eingabe={false}>
        {status && f < R + 10 && <div style={{ padding: 22 }}><Status text={status} f={f} a={0} b={R} /></div>}
        <div style={{ position: 'absolute', inset: 0, opacity: e, transform: `translateY(${(1 - e) * 40}px)`,
          filter: karte ? `brightness(${1 - 0.62 * interpolate(f, [karte.ab, karte.ab + 12], [0, 1], CL)}) blur(${2 * interpolate(f, [karte.ab, karte.ab + 12], [0, 1], CL)}px)` : undefined }}>
          <Ansicht src={src} keys={keys.map(([a, y]) => [a + R, y] as [number, number])} />
        </div>
      </Telefon>
      {karte && <KarteGross c={karte} f={f} />}
      </AbsoluteFill>
      {reaktion && reaktion.clip && <Reaktion p={reaktion} />}
      {fuss && <div style={{ position: 'absolute', top: hoch ? 1196 : 880, width: W, display: 'flex', justifyContent: 'center', ...ein(f, 40, 20, 12) }}>
        <div style={{ fontFamily: F.mono, fontSize: 26, letterSpacing: 3, color: C.obsidian, background: RUNWAY, borderRadius: 30, padding: '10px 26px' }}>{fuss}</div></div>}
      {hoch && <div style={{ position: 'absolute', top: 84, width: '100%', textAlign: 'center', fontFamily: F.mono, fontSize: 22, letterSpacing: 6, color: C.goldHell, ...ein(f, 0, 18, 8) }}>{kicker}</div>}
    </Grund>
  );
};

// ============ 8 PREISBAND (Standbild mit echten Zahlen) ============
export const Preisband: React.FC<{ dauer: number }> = () => {
  const f = useCurrentFrame(); const { W, H, hoch } = useMass();
  const s = interpolate(f, [0, 200], [1.0, 1.03], CL);
  return (
    <AbsoluteFill style={{ background: C.obsidian }}>
      {/* v3: 4:5 hat ein eigenes Bild (preisband-45.png, preisband.html?f=45), v2 schnitt dort oben an */}
      <div style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, ...ein(f, 0, 20, 0), transform: `scale(${s})`, transformOrigin: '50% 45%' }}>
        <Img src={staticFile(hoch ? 'preisband-v4.png' : 'preisband-v4-45.png')} style={{ width: W, display: 'block' }} />
      </div>
    </AbsoluteFill>
  );
};

// ============ 9 BOTSCHAFT: Antwort im Chat ============
export const Botschaft: React.FC<{ dauer: number }> = () => {
  const f = useCurrentFrame();
  return (
    <Grund licht={[50, 30]} staerke={0.14}>
      <Telefon eingabe label="RAHMEN NACHGEBAUT · ZAHL AUS DEALPILOT">
        <div style={{ padding: '24px 22px', display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Status text="Claude schreibt" f={f} a={0} b={16} />
          <div style={{ alignSelf: 'flex-start', maxWidth: '94%', ...ein(f, 18, 18, 12) }}>
            <div style={{ fontFamily: F.body, fontSize: 25, lineHeight: 1.45, color: C.creme }}>
              Wohnung 5 neu vermietet, B-Lage, 6 % Ziel, das ergibt <span style={{ color: C.goldHell, fontWeight: 700 }}>852.000 €</span>.
            </div>
          </div>
          <div style={{ ...ein(f, 34, 18, 10) }}>
            <Karte style={{ padding: '18px 20px', borderRadius: 20 }}>
              <div style={{ fontFamily: F.mono, fontSize: 14, letterSpacing: 2, color: C.grau }}>ZIELKAUFPREIS · RENDITE-ZIEL B-LAGE</div>
              <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 52, color: C.goldHell, marginTop: 6 }}>852.000 €</div>
              <div style={{ fontFamily: F.body, fontSize: 18, color: C.grau, marginTop: 4 }}>Angebot 1.090.000 € · Miete 4.260 € mit Wohnung 5</div>
            </Karte>
          </div>
        </div>
      </Telefon>
    </Grund>
  );
};

// ============ 10 TREPPENHAUS: Zielkaufpreis und Argumente ============
export const Treppe: React.FC<{ p: Platz; vorschlag?: string; p2?: Platz; wechsel?: number }> = ({ p, vorschlag, p2, wechsel = 99999 }) => {
  const f = useCurrentFrame(); const { W, hoch, k } = useMass();
  return (
    <AbsoluteFill>
      <PlatzBild p={p} zoom={[1.0, 1.05]} />
      {p2 && <Sequence from={wechsel} layout="none"><AbsoluteFill><PlatzBild p={p2} zoom={[1.0, 1.06]} /></AbsoluteFill></Sequence>}
      <Kopf kicker="BESICHTIGUNG" a={2} />
      {/* v3: in der Nahaufnahme (ab wechsel) gehen die Argumente aus dem Bild, sonst liegen sie über dem Gesicht */}
      <div style={{ position: 'absolute', top: hoch ? 250 : 110, left: 60, right: 60, display: 'flex', flexWrap: 'wrap', gap: 14 * k, justifyContent: 'center', opacity: interpolate(f, [wechsel - 12, wechsel], [1, 0], CL) }}>
        {ARGUMENTE.map((x, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'baseline', gap: 10, background: x.gold ? RUNWAY : 'rgba(12,11,9,0.85)', border: x.gold ? 'none' : '1.5px solid rgba(201,168,76,0.5)',
            borderRadius: 40, padding: `${12 * k}px ${22 * k}px`, ...ein(f, 14 + i * 9, 18, 14) }}>
            <span style={{ fontFamily: F.body, fontSize: 24 * k, color: x.gold ? C.obsidian : C.grau }}>{x.t}</span>
            <span style={{ fontFamily: F.display, fontWeight: 700, fontSize: 28 * k, color: x.gold ? C.obsidian : C.creme }}>{x.w}</span>
          </div>
        ))}
      </div>
      {vorschlag && <Vorschlag text={vorschlag} sprecher="MARCEL" a={60} />}
      <div style={{ position: 'absolute', width: W }} />
    </AbsoluteFill>
  );
};

// ============ 11 ZUSCHLAG ============
export const Zuschlag: React.FC<{ p: Platz; dauer: number; ab?: number }> = ({ p, ab = 6 }) => {
  const f = useCurrentFrame(); const { W, hoch, k } = useMass();
  return (
    <AbsoluteFill>
      <PlatzBild p={p} zoom={[1.0, 1.05]} />
      <div style={{ position: 'absolute', top: hoch ? 190 : 60, width: W, display: 'flex', justifyContent: 'center' }}>
        <div style={{ background: RUNWAY, borderRadius: 26, padding: `${16 * k}px ${40 * k}px`, textAlign: 'center', boxShadow: '0 30px 80px rgba(0,0,0,0.6)', ...ein(f, ab, 22, 20) }}>
          <div style={{ fontFamily: F.mono, fontSize: 20 * k, letterSpacing: 5 * k, color: C.obsidian }}>ZUSCHLAG</div>
          <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 76 * k, color: C.obsidian, lineHeight: 1.05 }}>{D.zuschlag}</div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ============ 12 BANK: Investment Case ============
export const Bank: React.FC<{ p: Platz; kurz?: boolean; vorschlag?: string; p2?: Platz; wechsel?: number; karteAb?: number; aufteilAb?: number; pilleAb?: number; oben?: number }> = ({ p, kurz, vorschlag, p2, wechsel = 99999, karteAb = 4, aufteilAb = 30, pilleAb, oben }) => {
  const f = useCurrentFrame(); const { W, H, hoch, k } = useMass(); const KA = karteAb;
  const zeile = (l: string, w: string, a: number, farbe: string = C.creme) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', padding: `${9 * k}px 0`, borderTop: '1px solid rgba(255,255,255,0.08)', ...ein(f, a, 16, 8) }}>
      <span style={{ fontFamily: F.body, fontSize: 24 * k, color: C.grau }}>{l}</span>
      <span style={{ fontFamily: F.display, fontWeight: 700, fontSize: 32 * k, color: farbe }}>{w}</span>
    </div>
  );
  const nach = pilleAb ?? (kurz ? KA + 36 : wechsel + 75);
  return (
    <AbsoluteFill>
      <PlatzBild p={p} zoom={[1.0, 1.05]} dunkel={0.1} />
      {p2 && <Sequence from={wechsel} layout="none"><AbsoluteFill><PlatzBild p={p2} zoom={[1.0, 1.04]} dunkel={0.1} /></AbsoluteFill></Sequence>}
      <div style={{ position: 'absolute', top: oben ?? (hoch ? H * 0.43 : H * 0.36), left: (W - 860 * k) / 2, width: 860 * k }}>
        <Karte style={{ padding: `${22 * k}px ${30 * k}px`, ...ein(f, KA, 22, 20) }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontFamily: F.display, fontWeight: 700, fontSize: 30 * k }}><span style={{ color: C.creme }}>Deal</span><span style={{ color: C.gold }}>Pilot</span></span>
            <span style={{ fontFamily: F.mono, fontSize: 16 * k, letterSpacing: 3, color: C.grau }}>INVESTMENT CASE · {D.kurz}</span>
          </div>
          <div style={{ marginTop: 10 * k }}>
            {zeile('Ankauf (Zuschlag)', BANK.ankauf, KA + 6, C.goldHell)}
            {zeile('Ertragswert · Marktbericht Stufe 3', BANK.bestand, KA + 14)}
            {zeile('Aufteilerwert · Vergleichswert (Annahme)', BANK.aufteiler, aufteilAb)}
            {zeile('Wertreserve aus der Aufteilung', BANK.aufteilReserve, aufteilAb + 10, C.gruen)}
          </div>
        </Karte>
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: 18 * k }}>
          <div style={{ fontFamily: F.mono, fontSize: 20 * k, letterSpacing: 3, color: C.goldHell, background: 'rgba(12,11,9,0.85)', border: '1.5px solid rgba(201,168,76,0.6)',
            borderRadius: 30, padding: `${10 * k}px ${22 * k}px`, ...ein(f, nach, 20, 10) }}>WERTRESERVE · KEINE BANKZUSAGE</div>
        </div>
      </div>
      {vorschlag && <Vorschlag text={vorschlag} sprecher="MARCEL" a={60} bis={200} />}
    </AbsoluteFill>
  );
};

// ============ SCHLUSS und OUTRO ============
export const Schluss: React.FC<{ dauer: number }> = ({ dauer }) => {
  const f = useCurrentFrame(); const { W, H, k } = useMass();
  return (
    <Grund licht={[50, 40]} staerke={0.16}>
      <Kamera bis={1.04}>
        <AbsoluteFill style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', paddingBottom: H * 0.14 }}>
          <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 104 * k, lineHeight: 1.02, letterSpacing: '-0.04em', color: C.creme, ...ein(f, 2, 26, 30) }}>Vom Auto</div>
          <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 104 * k, lineHeight: 1.06, letterSpacing: '-0.04em', ...ein(f, 12, 26, 30) }}><Glanz f={f} dauer={dauer}>bis zur Bank.</Glanz></div>
          <div style={{ width: W * 0.2, height: 3, background: RUNWAY, marginTop: 40 * k, transform: `scaleX(${wert(f, 20, 50, 0, 1, weich)})` }} />
          <div style={{ fontFamily: F.mono, fontSize: 22 * k, letterSpacing: 5 * k, color: C.grau, marginTop: 34 * k, textAlign: 'center', ...ein(f, 26, 24, 10) }}>
            UNTERLAGEN · QUICK-CHECK · MARKTBERICHT · INVESTMENT CASE
          </div>
        </AbsoluteFill>
      </Kamera>
    </Grund>
  );
};

export const Outro: React.FC<{ dauer: number }> = ({ dauer }) => {
  const f = useCurrentFrame(); const { W, H, hoch, k } = useMass();
  const LB = 600 * k, LH = LB * 322 / 1024; const top = hoch ? H * 0.2 : H * 0.18;
  const logo = wert(f, 4, 40, 0, 1); const glanz = interpolate(f, [30, 70], [-30, 130], CL);
  return (
    <Grund licht={[50, 30]} staerke={0.16}>
      <Kamera bis={1.03}>
        <div style={{ position: 'absolute', top, left: (W - LB) / 2, width: LB, height: LH, opacity: logo, filter: `blur(${(1 - logo) * 14}px)`, transform: `scale(${1.05 - 0.05 * logo})` }}>
          <Img src={staticFile('dealpilot-logo-rahmen-1024.png')} style={{ width: LB, height: LH }} />
          <div style={{ position: 'absolute', inset: 0, borderRadius: 40, background: `linear-gradient(105deg, rgba(255,255,255,0) ${glanz - 10}%, rgba(255,246,218,0.22) ${glanz}%, rgba(255,255,255,0) ${glanz + 10}%)` }} />
        </div>
        <div style={{ position: 'absolute', top: top + LH + 70 * k, width: W, textAlign: 'center' }}>
          <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 72 * k, lineHeight: 1.05, letterSpacing: '-0.03em', color: C.creme, ...ein(f, 10, 30, 30) }}>Kluger Investor?</div>
          <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 72 * k, lineHeight: 1.08, letterSpacing: '-0.03em', ...ein(f, 40, 30, 30) }}><Glanz f={f} dauer={dauer}>Entscheide datenbasiert.</Glanz></div>
        </div>
        <div style={{ position: 'absolute', top: top + LH + (hoch ? 320 : 270) * k, width: W, display: 'flex', flexDirection: 'column', alignItems: 'center', ...ein(f, 40, 28, 20) }}>
          <div style={{ background: RUNWAY, borderRadius: 70, padding: `${18 * k}px ${44 * k}px`, boxShadow: '0 20px 60px rgba(201,168,76,0.25)' }}>
            <span style={{ fontFamily: F.display, fontWeight: 700, fontSize: 42 * k, color: C.obsidian }}>www.dealpilot.immo</span>
          </div>
        </div>
      </Kamera>
      <div style={{ position: 'absolute', bottom: hoch ? H * 0.205 : 18, left: 60, right: 60, textAlign: 'center', fontFamily: F.body, fontSize: 17 * k, lineHeight: 1.45, color: C.grauDunkel, ...ein(f, 46, 24, 0) }}>
        Stimme und Bilder KI-erzeugt. Handy-Oberfläche nachgebaut, Ergebnisse aus DealPilot.<br />
        Beispielhaus mit fiktiven Unterlagen. Indikativ, keine Anlage- oder Finanzierungsberatung.<br />
        Claude ist eine Marke von Anthropic, ChatGPT eine Marke von OpenAI.
      </div>
    </Grund>
  );
};

// ============ v3: AUSSTEIGEN und REAKTION (Marcel länger im Bild) ============
export const Aussteigen: React.FC<{ p: Platz }> = ({ p }) => (
  <AbsoluteFill>
    <PlatzBild p={p} zoom={[1.0, 1.04]} />
    <Kopf kicker="ZUR BESICHTIGUNG" zeile="Gut vorbereitet." a={4} />
  </AbsoluteFill>
);
export const ReaktionVoll: React.FC<{ p: Platz }> = ({ p }) => (
  <AbsoluteFill><PlatzBild p={p} zoom={[1.02, 1.08]} /></AbsoluteFill>
);

// ============ v4: SCHLUSS MIT MARCEL (Kling-Clip, er geht hinaus) ============
export const Raus: React.FC<{ p: Platz }> = ({ p }) => (
  <AbsoluteFill>
    <PlatzBild p={p} zoom={[1.0, 1.04]} />
    <Kopf kicker="UND DANN DAS NÄCHSTE HAUS" a={4} />
  </AbsoluteFill>
);
// v4: Szene mit lippensynchronem Clip ohne Einblendung außer Kopfzeile
export const Gespraech: React.FC<{ p: Platz; kicker: string }> = ({ p, kicker }) => (
  <AbsoluteFill>
    <PlatzBild p={p} zoom={[1.0, 1.03]} />
    <Kopf kicker={kicker} a={2} />
  </AbsoluteFill>
);

// ============ v4: BANK mit Marcel am Tisch (lippensynchroner Clip), Karte im Weitwinkel, Pille in der Nahaufnahme ============
export const BankV4: React.FC<{ p: Platz; karteAb: number; aufteilAb: number; karteBis: number; pilleAb: number; kurz?: boolean }> = ({ p, karteAb, aufteilAb, karteBis, pilleAb, kurz }) => {
  const f = useCurrentFrame(); const { W, hoch, k } = useMass(); const KA = karteAb;
  const zeile = (l: string, w: string, a: number, farbe: string = C.creme) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 20, padding: `${8 * k}px 0`, borderTop: '1px solid rgba(255,255,255,0.08)', ...ein(f, a, 16, 8) }}>
      <span style={{ fontFamily: F.body, fontSize: 23 * k, color: C.grau }}>{l}</span>
      <span style={{ fontFamily: F.display, fontWeight: 700, fontSize: 31 * k, color: farbe, whiteSpace: 'nowrap' }}>{w}</span>
    </div>
  );
  const aus = interpolate(f, [karteBis - 8, karteBis], [1, 0], CL);
  return (
    <AbsoluteFill>
      <PlatzBild p={p} zoom={[1.0, 1.03]} />
      <div style={{ position: 'absolute', top: hoch ? 120 : 40, left: (W - 900 * k) / 2, width: 900 * k, opacity: aus }}>
        <Karte style={{ padding: `${18 * k}px ${28 * k}px`, ...ein(f, KA, 22, 20) }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontFamily: F.display, fontWeight: 700, fontSize: 28 * k }}><span style={{ color: C.creme }}>Deal</span><span style={{ color: C.gold }}>Pilot</span></span>
            <span style={{ fontFamily: F.mono, fontSize: 15 * k, letterSpacing: 3, color: C.grau }}>INVESTMENT CASE · {D.kurz}</span>
          </div>
          <div style={{ marginTop: 8 * k }}>
            {zeile('Ankauf (Zuschlag)', BANK.ankauf, KA + 6, C.goldHell)}
            {!kurz && zeile('Ertragswert · Marktbericht Stufe 3', BANK.bestand, KA + 14)}
            {zeile('Aufteilerwert · Vergleichswert (Annahme)', BANK.aufteiler, aufteilAb)}
            {zeile('Wertreserve aus der Aufteilung', BANK.aufteilReserve, aufteilAb + 10, C.gruen)}
          </div>
        </Karte>
      </div>
      <div style={{ position: 'absolute', top: hoch ? 150 : 50, width: W, display: 'flex', justifyContent: 'center' }}>
        <div style={{ textAlign: 'center', background: 'rgba(12,11,9,0.88)', border: '1.5px solid rgba(201,168,76,0.6)', borderRadius: 26, padding: `${12 * k}px ${26 * k}px`, ...ein(f, pilleAb, 20, 10) }}>
          <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 44 * k, color: C.gruen }}>{BANK.aufteilReserve}</div>
          <div style={{ fontFamily: F.mono, fontSize: 18 * k, letterSpacing: 3, color: C.goldHell, marginTop: 4 }}>WERTRESERVE AUS DER AUFTEILUNG · KEINE BANKZUSAGE</div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
