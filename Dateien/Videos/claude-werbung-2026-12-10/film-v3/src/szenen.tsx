// Szenen des Werbefilms v3. Jede Szene beginnt bei Bild 0 (Sequence). Bildsprache: Schwarz, ein Goldlicht, Blur-in mit
// langem Auslauf, ruhige Kamera, eine Aussage je Einstellung. Zahlen nur aus daten.ts (Connector, Staging).
import React from 'react';
import { AbsoluteFill, Img, OffthreadVideo, staticFile, useCurrentFrame, useVideoConfig, interpolate, spring } from 'remotion';
import { C, F, CL, RUNWAY, ein, wert, raus, weich, useMass, euro } from './theme';
import { Grund, Kamera, Kicker, Karte } from './teile';
import { D, SPANNE, MIETE } from './daten';

// Goldene Schrift mit langsam wanderndem Glanz (nur EIN Wort oder EINE Zeile je Szene)
const Glanz: React.FC<{ children: React.ReactNode; f: number; dauer: number }> = ({ children, f, dauer }) => (
  <span style={{
    backgroundImage: `linear-gradient(100deg, ${C.goldDunkel} 0%, ${C.goldHell} 40%, #fff6da 50%, ${C.goldHell} 60%, ${C.gold} 100%)`,
    backgroundSize: '220% 100%', backgroundPosition: `${interpolate(f, [0, dauer], [100, 0], CL)}% 50%`,
    WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent',
  }}>{children}</span>
);

// ============ INTRO: Logo-Reveal Gold auf Obsidian ============
export const Intro: React.FC<{ dauer: number; kurz?: boolean }> = ({ dauer, kurz = false }) => {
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
          IN CLAUDE UND CHATGPT
        </div>
      </AbsoluteFill>
    </Grund>
  );
};

// ============ TITEL: „Ankauf, neu gedacht.“ ============
export const Titel: React.FC<{ dauer: number }> = ({ dauer }) => {
  const f = useCurrentFrame(); const { W, H, k } = useMass();
  return (
    <Grund licht={[50, 40]}>
      <Kamera>
        <AbsoluteFill style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', paddingBottom: H * 0.12 }}>
          <div style={{ fontFamily: F.mono, fontSize: 24 * k, letterSpacing: 7 * k, color: C.grau, marginBottom: 36 * k, ...ein(f, 2, 26, 10) }}>DEALPILOT · ANKAUF</div>
          <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 150 * k, lineHeight: 1.0, letterSpacing: '-0.04em', color: C.creme, ...ein(f, 8, 32, 40) }}>Ankauf,</div>
          <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 150 * k, lineHeight: 1.04, letterSpacing: '-0.04em', ...ein(f, 16, 32, 40) }}>
            <Glanz f={f} dauer={dauer}>neu gedacht.</Glanz>
          </div>
          <div style={{ width: W * 0.2, height: 3, background: RUNWAY, marginTop: 50 * k, transform: `scaleX(${wert(f, 30, 60, 0, 1, weich)})` }} />
        </AbsoluteFill>
      </Kamera>
    </Grund>
  );
};

// ============ VERBINDEN: Claude und ChatGPT an DealPilot, darunter das echte Verbinden-Fenster ============
export const Verbinden: React.FC<{ dauer: number }> = ({ dauer }) => {
  const f = useCurrentFrame(); const { W, H, hoch, k } = useMass();
  const chip = (text: string, a: number) => (
    <div style={{ ...ein(f, a, 24, 20), fontFamily: F.display, fontWeight: 700, fontSize: 40 * k, color: C.creme, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(253,252,250,0.28)', borderRadius: 60, padding: `${12 * k}px ${32 * k}px` }}>{text}</div>
  );
  const KB = hoch ? 640 : 470; const fenster = hoch ? H * 0.68 - 380 : H * 0.8 - 230;
  const fahrt = interpolate(f, [10, dauer], [0, -120], { ...CL, easing: weich });
  return (
    <Grund licht={[50, 22]}>
      <Kicker text="EINMAL VERBINDEN" top={hoch ? 150 : 40} />
      <div style={{ position: 'absolute', top: hoch ? 250 : 110, width: W, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 22 * k }}>
        {chip('Claude', 4)}{chip('ChatGPT', 9)}
        <div style={{ width: 80 * k, height: 3, background: RUNWAY, transform: `scaleX(${wert(f, 20, 44, 0, 1, weich)})`, transformOrigin: 'left' }} />
        <div style={{ ...ein(f, 28, 24, 20), background: RUNWAY, borderRadius: 60, padding: `${12 * k}px ${30 * k}px`, fontFamily: F.display, fontWeight: 700, fontSize: 40 * k, color: C.obsidian }}>DealPilot</div>
      </div>
      <div style={{ position: 'absolute', top: hoch ? 380 : 210, left: (W - KB) / 2, width: KB, height: fenster, overflow: 'hidden', borderRadius: 26,
        border: '1px solid rgba(201,168,76,0.45)', boxShadow: '0 40px 100px rgba(0,0,0,0.7)', ...ein(f, 14, 34, 60) }}>
        <div style={{ transform: `translateY(${fahrt}px)` }}>
          <OffthreadVideo src={staticFile('clip-verbinden.mp4')} muted style={{ width: KB }} />
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 90, background: 'linear-gradient(180deg, rgba(5,5,5,0), rgba(5,5,5,0.9))' }} />
      </div>
    </Grund>
  );
};

// ============ HANDY: Adresse einsprechen, Quick-Check antwortet ============
const Welle: React.FC<{ f: number }> = ({ f }) => (
  <div style={{ display: 'flex', gap: 6, alignItems: 'center', height: 44 }}>
    {Array.from({ length: 22 }).map((_, i) => {
      const h = 8 + 14 + 16 * Math.abs(Math.sin(f / 3.1 + i * 0.9)) * Math.abs(Math.cos(f / 7 + i * 0.37));
      return <div key={i} style={{ width: 5, height: h, borderRadius: 3, background: C.goldHell, opacity: 0.85 }} />;
    })}
  </div>
);

const Dial: React.FC<{ score: number; p: number; farbe: string; r: number }> = ({ score, p, farbe, r }) => {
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

export const Handy: React.FC<{ dauer: number }> = ({ dauer }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig(); const { W, H, hoch } = useMass();
  const PH = hoch ? 1060 : 940, PB = PH * 0.5;
  const auf = spring({ frame: f, fps, config: { damping: 200, mass: 1.2 } });
  const T0 = 12, T1 = 96;                        // Sprechen und Mitschrift
  const zeichen = Math.round(interpolate(f, [T0 + 6, T1], [0, D.gesprochen.length], CL));
  const hoert = f >= T0 && f < T1 + 4;
  const R0 = T1 + 10, R1 = R0 + 30;              // „DealPilot rechnet“, dann Ergebnis
  const erg = interpolate(f, [R1, R1 + 30], [0, 1], { ...CL, easing: raus });
  const zoom = interpolate(f, [R1, dauer], [1, 1.025], { ...CL, easing: weich });
  const zeile = (lab: string, w: string, a: number, farbe: string = C.creme) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', padding: '9px 0', borderTop: '1px solid rgba(255,255,255,0.08)', ...ein(f, a, 18, 8) }}>
      <span style={{ fontFamily: F.body, fontSize: 21, color: C.grau }}>{lab}</span>
      <span style={{ fontFamily: F.display, fontWeight: 700, fontSize: 27, color: farbe }}>{w}</span>
    </div>
  );
  return (
    <Grund licht={[50, 35]}>
      <Kicker text="UNTERWEGS · VOR DEM HAUS" top={hoch ? 120 : 28} />
      <div style={{ position: 'absolute', left: (W - PB) / 2, top: (hoch ? 220 : 92), width: PB, height: PH, opacity: auf,
        transform: `perspective(1600px) translateY(${(1 - auf) * 160}px) rotateX(${(1 - auf) * 16}deg) scale(${zoom * (hoch ? 1 : 0.98)})`, transformOrigin: '50% 30%',
        borderRadius: 64, background: '#0d0c0a', border: '10px solid #24221e', boxShadow: '0 50px 130px rgba(0,0,0,0.75), 0 0 0 1.5px rgba(201,168,76,0.35)', overflow: 'hidden' }}>
        <div style={{ height: 46, display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 34px', fontFamily: F.body, fontSize: 18, color: C.creme }}>
          <span>9:41</span><div style={{ width: 110, height: 28, borderRadius: 16, background: '#000' }} /><span>5G</span>
        </div>
        <div style={{ padding: '10px 24px 14px', borderBottom: '1px solid rgba(255,255,255,0.08)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontFamily: F.display, fontWeight: 700, fontSize: 26, color: C.creme }}>Claude</span>
          <span style={{ fontFamily: F.mono, fontSize: 14, color: C.gruen, border: `1px solid ${C.gruen}`, borderRadius: 20, padding: '4px 10px' }}>● DealPilot verbunden</span>
        </div>
        <div style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: 16 }}>
          {f >= T0 && (
            <div style={{ alignSelf: 'flex-end', maxWidth: '88%', background: '#2a2620', borderRadius: '22px 22px 6px 22px', padding: '14px 18px', ...ein(f, T0, 12, 10) }}>
              <div style={{ fontFamily: F.body, fontSize: 21, lineHeight: 1.4, color: C.creme, minHeight: 30 }}>
                {D.gesprochen.slice(0, zeichen)}{hoert ? <span style={{ color: C.gold }}>▍</span> : null}
              </div>
            </div>
          )}
          {f >= R0 && (
            <div style={{ fontFamily: F.mono, fontSize: 17, color: C.gold, opacity: interpolate(f, [R0, R0 + 6, R1, R1 + 8], [0, 1, 1, 0], CL) }}>
              DealPilot · Quick-Check rechnet{'.'.repeat(1 + Math.floor((f - R0) / 6) % 3)}
            </div>
          )}
          {f >= R1 && (
            <div style={{ background: '#15130f', border: '1.5px solid rgba(201,168,76,0.5)', borderRadius: 20, overflow: 'hidden', opacity: erg, transform: `translateY(${(1 - erg) * 40}px)`, filter: `blur(${(1 - erg) * 8}px)` }}>
              <div style={{ background: C.obsidian, padding: '10px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontFamily: F.display, fontWeight: 700, fontSize: 22 }}><span style={{ color: C.creme }}>Deal</span><span style={{ color: C.gold }}>Pilot</span></span>
                <span style={{ fontFamily: F.mono, fontSize: 13, color: C.grau, letterSpacing: 1 }}>QUICK-CHECK · {D.kurzAdresse}</span>
              </div>
              <div style={{ padding: '14px 18px 10px', display: 'flex', gap: 16, alignItems: 'center' }}>
                <Dial score={D.score} p={erg} farbe={C.gruen} r={52} />
                <div>
                  <div style={{ display: 'inline-block', background: C.gruen, color: C.creme, fontFamily: F.mono, fontSize: 16, letterSpacing: 2, padding: '4px 10px', borderRadius: 6 }}>{D.stufe}</div>
                  <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 27, lineHeight: 1.15, color: C.creme, marginTop: 8 }}>{D.urteil}</div>
                </div>
              </div>
              <div style={{ padding: '0 18px 12px' }}>
                {zeile('Cashflow im Monat', D.cashflow, R1 + 14, C.gruen)}
                {zeile('Bruttorendite', D.bruttorendite, R1 + 20)}
                {zeile('DSCR', D.dscr, R1 + 26, C.gruen)}
                {zeile('Verkehrswert (indikativ)', D.verkehrswert, R1 + 32, C.goldHell)}
              </div>
            </div>
          )}
        </div>
        <div style={{ position: 'absolute', left: 16, right: 16, bottom: 20, height: 74, borderRadius: 40, background: '#1d1b17', border: '1px solid rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', padding: '0 14px 0 24px', gap: 12 }}>
          <div style={{ flex: 1, display: 'flex', alignItems: 'center' }}>
            {hoert ? <Welle f={f} /> : <span style={{ fontFamily: F.body, fontSize: 20, color: C.grauDunkel }}>Nachricht an Claude</span>}
          </div>
          <div style={{ width: 52, height: 52, borderRadius: 26, background: hoert ? C.gold : '#2e2b26', display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: hoert ? `0 0 0 ${6 + 4 * Math.abs(Math.sin(f / 5))}px rgba(201,168,76,0.25)` : 'none' }}>
            <svg width="24" height="24" viewBox="0 0 24 24"><rect x="8.5" y="3" width="7" height="12" rx="3.5" fill={hoert ? C.obsidian : C.creme} /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" stroke={hoert ? C.obsidian : C.creme} strokeWidth="2" fill="none" strokeLinecap="round" /></svg>
          </div>
        </div>
      </div>
    </Grund>
  );
};

// ============ INVESTOR: „DealPilot denkt wie ein Investor.“ ============
export const Investor: React.FC<{ dauer: number }> = ({ dauer }) => {
  const f = useCurrentFrame(); const { W, H, k } = useMass();
  const LB = 420 * k;
  return (
    <Grund licht={[50, 42]} staerke={0.18}>
      <Kamera bis={1.05}>
        <AbsoluteFill style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', paddingBottom: H * 0.12 }}>
          <Img src={staticFile('dealpilot-wortmarke-1600.png')} style={{ width: LB, height: LB * 247 / 1600, marginBottom: 46 * k, ...ein(f, 0, 26, 0) }} />
          <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 112 * k, lineHeight: 1.02, letterSpacing: '-0.04em', color: C.creme, textAlign: 'center', ...ein(f, 6, 30, 40) }}>denkt wie ein</div>
          <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 150 * k, lineHeight: 1.05, letterSpacing: '-0.045em', ...ein(f, 14, 32, 40) }}>
            <Glanz f={f} dauer={dauer}>Investor.</Glanz>
          </div>
          <div style={{ width: W * 0.22, height: 3, background: RUNWAY, marginTop: 44 * k, transform: `scaleX(${wert(f, 28, 60, 0, 1, weich)})` }} />
        </AbsoluteFill>
      </Kamera>
    </Grund>
  );
};

// ============ HOOK der Anzeige: „Mittelwert?“ wird durchgestrichen ============
export const Hook: React.FC<{ dauer: number }> = ({ dauer }) => {
  const f = useCurrentFrame(); const { W, H, k } = useMass();
  const strich = wert(f, dauer - 30, dauer - 12, 0, 1, weich);
  return (
    <Grund licht={[50, 40]}>
      <Kamera>
        <AbsoluteFill style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', paddingBottom: H * 0.12 }}>
          <div style={{ fontFamily: F.mono, fontSize: 24 * k, letterSpacing: 7 * k, color: C.gold, marginBottom: 30 * k, ...ein(f, 0, 22, 10) }}>MIETE IM MIETSPIEGEL</div>
          <div style={{ fontFamily: F.display, fontWeight: 500, fontSize: 64 * k, color: C.grau, ...ein(f, 3, 26, 20) }}>Rechnest du noch mit dem</div>
          <div style={{ position: 'relative', fontFamily: F.display, fontWeight: 700, fontSize: 150 * k, lineHeight: 1.08, letterSpacing: '-0.04em', color: C.creme, ...ein(f, 10, 28, 40) }}>
            Mittelwert?
            <div style={{ position: 'absolute', left: '-2%', top: '54%', width: '104%', height: 10 * k, background: C.goldHell, borderRadius: 6, transform: `scaleX(${strich})`, transformOrigin: 'left' }} />
          </div>
          <div style={{ width: W * 0.0, height: 0 }} />
        </AbsoluteFill>
      </Kamera>
    </Grund>
  );
};

// ============ SPANNE: Mietspiegel-Spanne, Mittelwert grau, DealPilot zeigt auf Oberwert und Neuvermietung ============
export type Takt = { mittel: number; investor: number; bestand: number; neu: number; ziel?: number };
export const Spanne: React.FC<{ dauer: number; takt: Takt; titelVoll?: boolean }> = ({ dauer, takt, titelVoll = true }) => {
  const f = useCurrentFrame(); const { W, H, hoch, k } = useMass();
  const L = 110, R = W - 110; const MIN = 5.6, MAX = 9.8;
  const x = (v: number) => L + ((v - MIN) / (MAX - MIN)) * (R - L);
  const yLin = hoch ? 700 : 400;                                     // Lineal
  const kartenTop = hoch ? 830 : 500;
  const spanne = wert(f, 4, 30, 0, 1, weich);
  const mittelAn = interpolate(f, [takt.mittel, takt.mittel + 14], [0, 1], CL);
  const gestrichen = wert(f, takt.investor, takt.investor + 22, 0, 1, weich);
  const bestand = wert(f, takt.bestand, takt.bestand + 30, 0, 1);
  const neu = wert(f, takt.neu, takt.neu + 34, 0, 1);
  const ueberschrift = interpolate(f, [takt.investor - 6, takt.investor + 10], [0, 1], CL);
  const zahl = (v: number) => v.toFixed(2).replace('.', ',');
  const pin = (v: number, farbe: string, text: string, p: number, oben = true) => (
    <div style={{ position: 'absolute', left: x(v) - 80, width: 160, top: oben ? yLin - 92 : yLin + 30, opacity: p, textAlign: 'center',
      transform: `translateY(${(1 - p) * (oben ? -16 : 16)}px)` }}>
      {oben && <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 36 * k, color: farbe }}>{text}</div>}
      <div style={{ width: 3, height: oben ? 30 : 22, margin: oben ? '6px auto 0' : '0 auto 6px', background: farbe }} />
      {!oben && <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 36 * k, color: farbe }}>{text}</div>}
    </div>
  );
  const karte = (a: number, farbe: string, kopf: string, gross: string, unter: string, aus = 0) => (
    <div style={{ opacity: 1 - aus * 0.55 }}><Karte style={{ width: W - 2 * L, padding: `${20 * k}px ${30 * k}px`, borderColor: farbe, borderLeft: `6px solid ${farbe}`, ...ein(f, a, 26, 30) }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 20 }}>
        <span style={{ fontFamily: F.mono, fontSize: 20 * k, letterSpacing: 3, color: farbe }}>{kopf}</span>
        <span style={{ position: 'relative', fontFamily: F.display, fontWeight: 700, fontSize: 46 * k, color: C.creme, whiteSpace: 'nowrap' }}>
          {gross}
          {aus > 0 && <span style={{ position: 'absolute', left: -6, right: -6, top: '52%', height: 4, background: C.grau, transform: `scaleX(${aus})`, transformOrigin: 'left' }} />}
        </span>
      </div>
      <div style={{ fontFamily: F.body, fontSize: 23 * k, color: C.grau, marginTop: 6 * k }}>{unter}</div>
    </Karte></div>
  );
  return (
    <Grund licht={[50, 30]}>
      <Kicker text="WAS WIRKLICH GEHT" top={hoch ? 150 : 36} />
      {/* Überschrift wechselt von „So rechnen viele“ zu „DealPilot rechnet wie ein Investor“ */}
      <div style={{ position: 'absolute', top: hoch ? 270 : 120, width: W, textAlign: 'center' }}>
        {titelVoll && <div style={{ position: 'absolute', width: W, opacity: 1 - ueberschrift }}><div style={ein(f, 2, 26, 20)}>
          <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 76 * k, lineHeight: 1.05, letterSpacing: '-0.03em', color: C.grau }}>Viele rechnen mit</div>
          <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 76 * k, lineHeight: 1.05, letterSpacing: '-0.03em', color: C.creme }}>dem Mittelwert.</div>
        </div></div>}
        <div style={{ position: 'absolute', width: W, opacity: titelVoll ? ueberschrift : wert(f, 2, 22, 0, 1), filter: `blur(${(1 - (titelVoll ? ueberschrift : wert(f, 2, 22, 0, 1))) * 10}px)` }}>
          <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 76 * k, lineHeight: 1.05, letterSpacing: '-0.03em', color: C.creme }}>DealPilot rechnet,</div>
          <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 76 * k, lineHeight: 1.05, letterSpacing: '-0.03em' }}><Glanz f={f} dauer={dauer}>was wirklich geht.</Glanz></div>
        </div>
      </div>
      {/* Lineal in €/m² */}
      <div style={{ position: 'absolute', left: L, width: R - L, top: yLin - 6, height: 12, borderRadius: 6, background: 'rgba(255,255,255,0.08)' }} />
      <div style={{ position: 'absolute', left: x(SPANNE.unten), width: (x(SPANNE.oben) - x(SPANNE.unten)) * spanne, top: yLin - 6, height: 12, borderRadius: 6,
        background: 'linear-gradient(90deg, rgba(168,161,150,0.35), rgba(201,168,76,0.75))' }} />
      <div style={{ position: 'absolute', left: x(SPANNE.oben), width: (x(SPANNE.neu) - x(SPANNE.oben)) * neu, top: yLin - 6, height: 12, borderRadius: 6, background: C.gruen }} />
      {/* Enden der Spanne und Herkunft */}
      <div style={{ position: 'absolute', left: x(SPANNE.unten) - 60, width: 120, top: yLin + 22, textAlign: 'center', fontFamily: F.mono, fontSize: 22 * k, color: C.grauDunkel, opacity: spanne }}>{zahl(SPANNE.unten)}</div>
      <div style={{ position: 'absolute', left: L, right: W - R, top: yLin + 76, textAlign: 'left', fontFamily: F.mono, fontSize: 18 * k, letterSpacing: 2, color: C.grauDunkel, opacity: spanne }}>
        SPANNE DES MIETSPIEGELS · €/m²
      </div>
      {/* Marker */}
      <div style={{ opacity: 1 - 0.55 * gestrichen }}>{pin(SPANNE.mittel, C.grau, zahl(SPANNE.mittel), mittelAn)}</div>
      {pin(SPANNE.oben, C.goldHell, zahl(SPANNE.oben), bestand)}
      {pin(SPANNE.neu, C.gruen, zahl(SPANNE.neu), neu, false)}
      {/* Karten */}
      <div style={{ position: 'absolute', top: kartenTop, left: L, display: 'flex', flexDirection: 'column', gap: 18 * k }}>
        {f >= takt.mittel && karte(takt.mittel, C.grau, 'MITTELWERT', `${zahl(SPANNE.mittel)} €/m²`, 'So rechnen viele. Hier wäre kein Euro Potenzial.', gestrichen)}
        {f >= takt.bestand && karte(takt.bestand, C.goldHell, 'BESTAND · OBERWERT', `${zahl(SPANNE.oben)} €/m²`, 'Kappungsgrenze 15 % in 3 Jahren')}
        {f >= takt.neu && karte(takt.neu, C.gruen, 'NEUVERMIETUNG', `${zahl(SPANNE.neu)} €/m²`, 'Vergleichsmiete plus 10 % (Mietpreisbremse)')}
      </div>
      {takt.ziel != null && f >= takt.ziel && (
        <div style={{ position: 'absolute', top: hoch ? 1235 : 1010, width: W, textAlign: 'center', fontFamily: F.display, fontWeight: 700, fontSize: 40 * k, color: C.creme, ...ein(f, takt.ziel, 24, 16) }}>
          Zielbild <span style={{ color: C.gruen }}>{euro(MIETE.ziel)}</span> statt {euro(MIETE.ist)} im Monat
        </div>
      )}
    </Grund>
  );
};

// ============ MIETE IN EURO: echte Ansicht „Mit dem Mittelwert +0 €“, dann Balken bis zum Zielbild ============
export const MieteEuro: React.FC<{ dauer: number; takt: { balken: number; bestand: number; ziel: number; zielbild: number } }> = ({ dauer, takt }) => {
  const f = useCurrentFrame(); const { W, H, hoch, k } = useMass();
  // Phase 1: echte Ansicht (Mietpotenzial je Objekt) mit ruhiger Fahrt und Markierung der Kachel „Mit dem Mittelwert“
  const ansicht = interpolate(f, [0, 16, takt.balken - 10, takt.balken + 6], [0, 1, 1, 0], CL);
  const VB = W - 120, sk = VB / 1080, VH = Math.round(360 * sk);   // nur Kopf und Kacheln, keine Herkunftsnamen
  const fahrt = interpolate(f, [0, takt.balken], [80, 110], { ...CL, easing: weich });
  const mark = wert(f, 26, 48, 0, 1);
  // Phase 2: Balken
  const max = MIETE.ziel * 1.06; const BB = W - 220;
  const zeile = (a: number, lab: string, betrag: number, text: string, plus: string, farbe: string, glanz = false) => {
    const p = wert(f, a, a + 30, 0, 1);
    const n = Math.round(interpolate(f, [a, a + 30], [MIETE.ist, betrag], { ...CL, easing: raus }));
    return (
      <div key={lab} style={{ width: BB, ...ein(f, a, 24, 20) }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 * k }}>
          <span style={{ fontFamily: F.body, fontWeight: 500, fontSize: 27 * k, color: C.grau }}>{lab}</span>
          <span style={{ fontFamily: F.display, fontWeight: 700, fontSize: 42 * k, color: C.creme }}>
            {f >= a + 30 ? text : euro(n)} {plus && <span style={{ fontSize: 30 * k, color: farbe === C.grau ? C.grau : farbe }}>{plus}</span>}
          </span>
        </div>
        <div style={{ height: 30 * k, borderRadius: 10, background: 'rgba(255,255,255,0.06)', overflow: 'hidden' }}>
          <div style={{ height: '100%', width: `${((betrag - MIETE.ist * 0.8) / (max - MIETE.ist * 0.8)) * 100 * p}%`, background: farbe, borderRadius: 10,
            boxShadow: glanz ? `0 0 ${30 * wert(f, takt.zielbild, takt.zielbild + 20, 0, 1)}px rgba(63,165,108,0.8)` : 'none' }} />
        </div>
      </div>
    );
  };
  return (
    <Grund licht={[50, 30]}>
      <Kicker text="MIETE IM MONAT · 6 WOHNUNGEN" top={hoch ? 150 : 36} />
      {/* Phase 1 */}
      <div style={{ position: 'absolute', top: hoch ? 300 : 130, left: 60, width: VB, height: VH, overflow: 'hidden', borderRadius: 26, opacity: ansicht,
        border: '1px solid rgba(201,168,76,0.45)', boxShadow: '0 40px 100px rgba(0,0,0,0.7)', transform: `scale(${1 + 0.03 * ansicht})` }}>
        <div style={{ position: 'absolute', left: 0, top: -fahrt * sk, width: VB }}>
          <Img src={staticFile('02-mietpotenzial_objekt.png')} style={{ width: VB }} />
          <div style={{ position: 'absolute', left: 40 * sk, top: 330 * sk, width: 250 * sk, height: 100 * sk, borderRadius: 16, border: `4px solid ${C.goldHell}`,
            boxShadow: `0 0 ${40 * mark}px rgba(232,204,122,0.7)`, opacity: mark, transform: `scale(${1.15 - 0.15 * mark})` }} />
        </div>
      </div>
      {f < takt.balken + 6 && (
        <div style={{ position: 'absolute', top: (hoch ? 300 : 130) + VH + 40, width: W, textAlign: 'center', opacity: ansicht }}>
          <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 64 * k, color: C.creme, ...ein(f, 30, 26, 20) }}>Mit dem Mittelwert: <span style={{ color: C.grau }}>+0 €</span></div>
          <div style={{ fontFamily: F.body, fontSize: 26 * k, color: C.grau, marginTop: 10 * k, ...ein(f, 40, 26, 10) }}>Echte Auswertung des Beispielhauses in DealPilot</div>
        </div>
      )}
      {/* Phase 2 */}
      {f >= takt.balken - 4 && (
        <div style={{ position: 'absolute', top: hoch ? 300 : 120, left: 110, display: 'flex', flexDirection: 'column', gap: 36 * k }}>
          {zeile(takt.balken, 'Heute', MIETE.ist, euro(MIETE.ist), '', 'rgba(253,252,250,0.55)')}
          {zeile(takt.balken + 10, 'Mit dem Mittelwert', MIETE.mittel, euro(MIETE.mittel), '+0 €', C.grau)}
          {zeile(takt.bestand, 'DealPilot · Bestand ab 2027', MIETE.bestand, euro(MIETE.bestand), '+103 €', C.goldHell)}
          {zeile(takt.ziel, 'DealPilot · Zielbild', MIETE.ziel, euro(MIETE.ziel), '+420 €', C.gruen, true)}
          {f >= takt.zielbild && (
            <div style={{ alignSelf: 'center', marginTop: 10 * k, display: 'flex', alignItems: 'center', gap: 16 * k, background: 'rgba(63,165,108,0.12)', border: `1.5px solid ${C.gruen}`,
              borderRadius: 60, padding: `${12 * k}px ${30 * k}px`, ...ein(f, takt.zielbild, 24, 16) }}>
              <span style={{ fontFamily: F.mono, fontSize: 22 * k, letterSpacing: 3, color: C.gruen }}>ZIELBILD</span>
              <span style={{ fontFamily: F.display, fontWeight: 700, fontSize: 36 * k, color: C.creme }}>Neuvermietung zum Maximum</span>
            </div>
          )}
        </div>
      )}
    </Grund>
  );
};

// ============ ZIEL: echte Quick-Check-Ansicht, Kamera fährt vom Urteil zum Zielkaufpreis ============
export const Ziel: React.FC<{ dauer: number }> = ({ dauer }) => {
  const f = useCurrentFrame(); const { W, H, hoch, k } = useMass();
  const VB = hoch ? 860 : 700, sk = VB / 1080, VH = hoch ? 600 : 470;
  const fahrt = interpolate(f, [8, dauer - 40], [150, 1190], { ...CL, easing: weich });
  const karte = 70;
  return (
    <Grund licht={[50, 28]}>
      <Kicker text="VOR DER BESICHTIGUNG" top={hoch ? 150 : 36} />
      <div style={{ position: 'absolute', top: hoch ? 260 : 110, left: (W - VB) / 2, width: VB, height: VH, overflow: 'hidden', borderRadius: 26,
        border: '1px solid rgba(201,168,76,0.45)', boxShadow: '0 40px 100px rgba(0,0,0,0.7)', ...ein(f, 0, 30, 50) }}>
        <div style={{ position: 'absolute', left: 0, top: -fahrt * sk, width: VB }}>
          <Img src={staticFile('01-quickcheck_auswertung.png')} style={{ width: VB }} />
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 120, background: 'linear-gradient(180deg, rgba(5,5,5,0), rgba(5,5,5,0.95))' }} />
      </div>
      <div style={{ position: 'absolute', top: (hoch ? 260 : 110) + VH - 60, width: W, display: 'flex', justifyContent: 'center' }}>
        <Karte style={{ width: W - 180, padding: `${26 * k}px ${34 * k}px`, border: `2px solid ${C.gold}`, background: '#14120e', ...ein(f, karte, 30, 40) }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontFamily: F.mono, fontSize: 20 * k, letterSpacing: 3, color: C.gold }}>ZIELKAUFPREIS</div>
              <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 76 * k, lineHeight: 1.05, color: C.goldHell }}>{D.zielkaufpreis}</div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 * k, background: 'rgba(63,165,108,0.14)', border: `1.5px solid ${C.gruen}`, borderRadius: 40, padding: `${8 * k}px ${18 * k}px` }}>
              <svg width={28 * k} height={28 * k} viewBox="0 0 24 24"><path d="M4 12.5l5 5L20 6.5" stroke={C.gruen} strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="30" strokeDashoffset={30 * (1 - wert(f, karte + 30, karte + 46, 0, 1))} /></svg>
              <span style={{ fontFamily: F.body, fontWeight: 500, fontSize: 24 * k, color: C.creme }}>{D.zielText}</span>
            </div>
          </div>
          <div style={{ fontFamily: F.body, fontSize: 24 * k, color: C.grau, marginTop: 12 * k, borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 12 * k, ...ein(f, karte + 40, 24, 10) }}>
            Angebot {D.kaufpreis} · Verkehrswert (indikativ) <span style={{ color: C.creme, fontWeight: 500 }}>{D.verkehrswert}</span>
          </div>
        </Karte>
      </div>
    </Grund>
  );
};

// ============ OUTRO: Logo, Claim, Adresse ============
export const Outro: React.FC<{ dauer: number }> = ({ dauer }) => {
  const f = useCurrentFrame(); const { W, H, hoch, k } = useMass();
  const LB = 600 * k, LH = LB * 322 / 1024;
  const top = hoch ? H * 0.2 : H * 0.21;
  const logo = wert(f, 4, 40, 0, 1);
  const glanz = interpolate(f, [30, 70], [-30, 130], CL);
  return (
    <Grund licht={[50, 30]} staerke={0.16}>
      <Kamera bis={1.03}>
        <div style={{ position: 'absolute', top: top - 70 * k, width: W, textAlign: 'center', fontFamily: F.mono, fontSize: 24 * k, letterSpacing: 8 * k, color: C.gold, ...ein(f, 14, 26, 10) }}>DENKT WIE EIN INVESTOR</div>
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
        Stimme und Musik KI-erzeugt. Handy-Oberfläche nachgebaut, Ergebnisse aus DealPilot.<br />Claude ist eine Marke von Anthropic, ChatGPT eine Marke von OpenAI.
      </div>
    </Grund>
  );
};
