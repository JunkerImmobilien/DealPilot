// Szenen des Werbefilms. Jede Szene beginnt bei Bild 0 (Sequence).
import React from 'react';
import { AbsoluteFill, Img, OffthreadVideo, staticFile, useCurrentFrame, useVideoConfig, interpolate, Easing, spring } from 'remotion';
import { C, F, ein, wert, aus, useMass } from './theme';
import { Grund, Kicker, Karte } from './teile';
import { D, MIETE } from './daten';

const CL = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

// ---------- Vorspann im Muster der Videothek (Ü4): dunkel, Kicker, Wortmarke, Pille, Titel, Unterzeile ----------
export const Vorspann: React.FC<{ kicker: string; pille: string; titel: string[]; unter: string; dauer: number }> = ({ kicker, pille, titel, unter, dauer }) => {
  const f = useCurrentFrame(); const { W, H, hoch } = useMass();
  const s = hoch ? 1.35 : 1.2; const ref = hoch ? H * 0.62 : H * 0.8; const oben = (H - ref) / 2; const Y = (a: number) => oben + ref * a;
  const wm = interpolate(f, [15, 33], [0, 1], { ...CL, easing: Easing.out(Easing.cubic) });
  return (
    <Grund>
      <AbsoluteFill style={{ opacity: aus(f, dauer, 12) }}>
        <div style={{ position: 'absolute', left: W * 0.03, width: W * 0.94 * wert(f, 9, 30, 0, 1), top: Y(0.155), height: 1.5, background: 'rgba(201,168,76,0.5)' }} />
        <div style={{ position: 'absolute', top: Y(0.12), width: W, textAlign: 'center', fontFamily: F.mono, fontWeight: 500, fontSize: 19 * s, letterSpacing: 4 * s, color: C.gold, ...ein(f, 9, 14, 0) }}>{kicker}</div>
        <Img src={staticFile('wortmarke.png')} style={{ position: 'absolute', top: Y(0.22), left: (W - 560 * s) / 2, width: 560 * s, opacity: wm, transform: `scale(${0.96 + 0.04 * wm})`, filter: `blur(${(1 - wm) * 8}px)` }} />
        <div style={{ position: 'absolute', top: Y(0.44), width: W, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 18 * s, ...ein(f, 39, 14, 16) }}>
          <span style={{ fontFamily: F.mono, fontSize: 15 * s, letterSpacing: 2 * s, color: C.gold }}>NEU</span>
          <span style={{ background: C.gold, color: C.obsidian, fontFamily: F.display, fontWeight: 700, fontSize: 40 * s, padding: `${8 * s}px ${30 * s}px`, borderRadius: 4 }}>{pille}</span>
        </div>
        <div style={{ position: 'absolute', top: Y(0.57), width: W, textAlign: 'center', ...ein(f, 54, 16, 24) }}>
          {titel.map((z, i) => <div key={i} style={{ fontFamily: F.display, fontWeight: 700, fontSize: 60 * s, lineHeight: 1.12, color: i === titel.length - 1 ? C.goldHell : C.creme }}>{z}</div>)}
        </div>
        <div style={{ position: 'absolute', top: Y(0.57) + titel.length * 70 * s + 26 * s, width: W, textAlign: 'center', fontFamily: F.body, fontSize: 24 * s, color: C.grau, ...ein(f, 69, 16, 14) }}>{unter}</div>
      </AbsoluteFill>
    </Grund>
  );
};

// ---------- Abspann im Muster der Videothek: Rahmenlogo, „Erst prüfen, dann boarden.“, Fußzeile ----------
export const Abspann: React.FC<{ fuss: string; dauer: number }> = ({ fuss, dauer }) => {
  const f = useCurrentFrame(); const { W, H, hoch } = useMass();
  const s = hoch ? 1.35 : 1.2; const ref = hoch ? H * 0.62 : H * 0.8; const oben = (H - ref) / 2; const Y = (a: number) => oben + ref * a;
  const rl = interpolate(f, [8, 30], [0, 1], { ...CL, easing: Easing.out(Easing.cubic) });
  return (
    <Grund>
      <AbsoluteFill style={{ opacity: aus(f, dauer, 14) }}>
        <Img src={staticFile('rahmen.png')} style={{ position: 'absolute', top: Y(hoch ? 0.22 : 0.2), left: (W - 560 * s) / 2, width: 560 * s, opacity: rl, transform: `scale(${0.95 + 0.05 * rl})` }} />
        <div style={{ position: 'absolute', top: Y(0.56), width: W, textAlign: 'center', fontFamily: F.display, fontWeight: 700, fontSize: 52 * s, color: C.creme, ...ein(f, 30, 14, 20) }}>Erst prüfen,</div>
        <div style={{ position: 'absolute', top: Y(0.56) + 68 * s, width: W, textAlign: 'center', fontFamily: F.display, fontWeight: 700, fontSize: 52 * s, color: C.goldHell, ...ein(f, 40, 14, 20) }}>dann boarden.</div>
        <div style={{ position: 'absolute', top: Y(0.78), width: W, display: 'flex', justifyContent: 'center', ...ein(f, 55, 14, 14) }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 * s, background: C.obsidian, border: `1.5px solid ${C.gold}`, borderRadius: 60, padding: `${14 * s}px ${34 * s}px` }}>
            <div style={{ width: 13 * s, height: 13 * s, borderRadius: 7 * s, background: C.gruen }} />
            <span style={{ fontFamily: F.display, fontWeight: 700, fontSize: 34 * s, color: C.goldHell }}>www.dealpilot.immo</span>
          </div>
        </div>
        <div style={{ position: 'absolute', top: Y(0.93), width: W, textAlign: 'center', fontFamily: F.mono, fontSize: 14 * s, letterSpacing: 2, color: C.grauDunkel, ...ein(f, 60, 14, 0) }}>{fuss}</div>
        <div style={{ position: 'absolute', bottom: hoch ? H * 0.06 : 26, left: 50, right: 50, textAlign: 'center', fontFamily: F.body, fontSize: 18 * s * 0.85, lineHeight: 1.45, color: C.grauDunkel, ...ein(f, 60, 14, 0) }}>
          Stimme KI-erzeugt. Chat-Oberfläche nachgebaut, Ergebnisse aus DealPilot (Testunterlagen, alles erfunden).<br />Claude ist eine Marke von Anthropic.
        </div>
      </AbsoluteFill>
    </Grund>
  );
};

// ---------- Hook-Karte der Anzeige (dunkel wie der Vorspann) ----------
export const Hook: React.FC<{ dauer: number }> = ({ dauer }) => {
  const f = useCurrentFrame(); const { W, H, hoch, k } = useMass();
  const s = hoch ? 1.35 : 1.15;
  const wm = interpolate(f, [0, 16], [0, 1], { ...CL, easing: Easing.out(Easing.cubic) });
  return (
    <Grund>
      <AbsoluteFill style={{ opacity: aus(f, dauer, 8), display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 40 * k, paddingBottom: hoch ? H * 0.12 : 40 }}>
        <Img src={staticFile('wortmarke.png')} style={{ width: 400 * s, opacity: wm }} />
        <div style={{ fontFamily: F.mono, fontSize: 20 * s, letterSpacing: 4 * s, color: C.gold, ...ein(f, 6, 12, 0) }}>IN CLAUDE UND CHATGPT</div>
        <div style={{ textAlign: 'center', marginTop: 30 * k }}>
          <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 92 * k, lineHeight: 1.05, color: C.creme, ...ein(f, 10, 12, 30) }}>Trägt sich</div>
          <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 92 * k, lineHeight: 1.05, color: C.goldHell, ...ein(f, 16, 12, 30) }}>das Haus?</div>
        </div>
        <div style={{ width: 260 * k, height: 6, background: C.gold, transform: `scaleX(${wert(f, 22, 40, 0, 1)})` }} />
      </AbsoluteFill>
    </Grund>
  );
};

// ---------- Verbinden: Claude und ChatGPT an DealPilot, darunter das echte Verbinden-Fenster ----------
export const Verbinden: React.FC<{ dauer: number }> = ({ dauer }) => {
  const f = useCurrentFrame(); const { W, H, hoch, k } = useMass();
  const chip = (text: string, a: number) => (
    <div style={{ ...ein(f, a, 12, 24), fontFamily: F.display, fontWeight: 700, fontSize: 42 * k, color: C.creme, background: 'rgba(255,255,255,0.06)', border: '1.5px solid rgba(253,252,250,0.35)', borderRadius: 60, padding: `${14 * k}px ${38 * k}px` }}>{text}</div>
  );
  const linie = wert(f, 22, 44, 0, 1);
  const kartenB = hoch ? 700 : 560; const kartenH = kartenB * 1636 / 1088;
  const zoom = interpolate(f, [0, dauer], [1.0, 1.06], CL);
  return (
    <Grund>
      <AbsoluteFill style={{ opacity: aus(f, dauer, 8) }}>
        <Kicker text="EINMAL VERBINDEN" top={hoch ? 140 : 40} />
        <div style={{ position: 'absolute', top: hoch ? 250 : 120, width: W, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 26 * k }}>
          {chip('Claude', 4)}{chip('ChatGPT', 9)}
          <div style={{ width: 90 * k, height: 4, background: `linear-gradient(90deg, ${C.gold}, ${C.goldHell})`, transform: `scaleX(${linie})`, transformOrigin: 'left' }} />
          <div style={{ ...ein(f, 30, 12, 24), background: C.gold, borderRadius: 60, padding: `${14 * k}px ${34 * k}px`, fontFamily: F.display, fontWeight: 700, fontSize: 42 * k, color: C.obsidian }}>DealPilot</div>
        </div>
        <div style={{ position: 'absolute', top: hoch ? 400 : 230, left: (W - kartenB) / 2, width: kartenB, height: hoch ? kartenH : 820, overflow: 'hidden', borderRadius: 24, border: '1.5px solid rgba(201,168,76,0.5)', boxShadow: '0 30px 90px rgba(0,0,0,0.6)', ...ein(f, 18, 18, 60) }}>
          <OffthreadVideo src={staticFile('clip-verbinden.mp4')} muted style={{ width: kartenB, transform: `scale(${zoom})`, transformOrigin: '50% 10%' }} />
        </div>
      </AbsoluteFill>
    </Grund>
  );
};

// ---------- Handy: Adresse einsprechen, Quick-Check antwortet ----------
const Welle: React.FC<{ f: number; aktiv: number }> = ({ f, aktiv }) => (
  <div style={{ display: 'flex', gap: 6, alignItems: 'center', height: 44 }}>
    {Array.from({ length: 22 }).map((_, i) => {
      const h = 8 + aktiv * (14 + 16 * Math.abs(Math.sin(f / 3.1 + i * 0.9)) * Math.abs(Math.cos(f / 7 + i * 0.37)));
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

export const Handy: React.FC<{ dauer: number; kicker?: string }> = ({ dauer, kicker = 'UNTERWEGS · VOR DEM HAUS' }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig(); const { W, H, hoch, k } = useMass();
  const PH = hoch ? 1150 : 1040, PB = PH * 0.49;
  const rein = spring({ frame: f, fps, config: { damping: 18, stiffness: 90 } });
  const T0 = 14, T1 = 100;                       // Sprechen und Mitschrift
  const zeichen = Math.round(interpolate(f, [T0 + 6, T1], [0, D.gesprochen.length], CL));
  const hoert = f >= T0 && f < T1 + 4 ? 1 : 0;
  const R0 = T1 + 12, R1 = R0 + 34;              // „DealPilot rechnet“, dann Ergebnis
  const ergebnis = interpolate(f, [R1, R1 + 26], [0, 1], { ...CL, easing: Easing.out(Easing.cubic) });
  const zeile = (lab: string, w: string, a: number, farbe = C.creme) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', padding: '9px 0', borderTop: '1px solid rgba(255,255,255,0.08)', ...ein(f, a, 10, 10) }}>
      <span style={{ fontFamily: F.body, fontSize: 21, color: C.grau }}>{lab}</span>
      <span style={{ fontFamily: F.display, fontWeight: 700, fontSize: 27, color: farbe }}>{w}</span>
    </div>
  );
  return (
    <Grund>
      <AbsoluteFill style={{ opacity: aus(f, dauer, 8) }}>
        <Kicker text={kicker} top={hoch ? 90 : 26} />
        <div style={{ position: 'absolute', left: (W - PB) / 2, top: (hoch ? 200 : 92) + (1 - rein) * 200, width: PB, height: PH, opacity: rein,
          borderRadius: 64, background: '#0d0c0a', border: '10px solid #2b2925', boxShadow: '0 40px 120px rgba(0,0,0,0.7), 0 0 0 2px rgba(201,168,76,0.35)', overflow: 'hidden', transformOrigin: '50% 50%', transform: `scale(${hoch ? 1 : 0.98})` }}>
          {/* Statuszeile und Kopf */}
          <div style={{ height: 46, display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 34px', fontFamily: F.body, fontSize: 18, color: C.creme }}>
            <span>9:41</span><div style={{ width: 110, height: 28, borderRadius: 16, background: '#000' }} /><span>5G</span>
          </div>
          <div style={{ padding: '10px 24px 14px', borderBottom: '1px solid rgba(255,255,255,0.08)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontFamily: F.display, fontWeight: 700, fontSize: 26, color: C.creme }}>Claude</span>
            <span style={{ fontFamily: F.mono, fontSize: 14, color: C.gruen, border: `1px solid ${C.gruen}`, borderRadius: 20, padding: '4px 10px' }}>● DealPilot verbunden</span>
          </div>
          <div style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Sprechblase des Nutzers mit Mitschrift */}
            {f >= T0 && (
              <div style={{ alignSelf: 'flex-end', maxWidth: '88%', background: '#2a2620', borderRadius: '22px 22px 6px 22px', padding: '14px 18px', ...ein(f, T0, 8, 12) }}>
                <div style={{ fontFamily: F.body, fontSize: 21, lineHeight: 1.4, color: C.creme, minHeight: 30 }}>
                  {D.gesprochen.slice(0, zeichen)}{hoert ? <span style={{ color: C.gold }}>▍</span> : null}
                </div>
              </div>
            )}
            {/* DealPilot rechnet */}
            {f >= R0 && f < R1 + 8 && (
              <div style={{ fontFamily: F.mono, fontSize: 17, color: C.gold, ...ein(f, R0, 8, 6) }}>
                DealPilot · Quick-Check rechnet{'.'.repeat(1 + Math.floor((f - R0) / 6) % 3)}
              </div>
            )}
            {/* Ergebnis wie die Quick-Check-Ansicht */}
            {f >= R1 && (
              <div style={{ background: '#15130f', border: '1.5px solid rgba(201,168,76,0.5)', borderRadius: 20, overflow: 'hidden', opacity: ergebnis, transform: `translateY(${(1 - ergebnis) * 40}px)` }}>
                <div style={{ background: C.obsidian, padding: '10px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontFamily: F.display, fontWeight: 700, fontSize: 22 }}><span style={{ color: C.creme }}>Deal</span><span style={{ color: C.gold }}>Pilot</span></span>
                  <span style={{ fontFamily: F.mono, fontSize: 13, color: C.grau, letterSpacing: 1 }}>QUICK-CHECK · {D.kurzAdresse}</span>
                </div>
                <div style={{ padding: '14px 18px 10px', display: 'flex', gap: 16, alignItems: 'center' }}>
                  <Dial score={D.score} p={ergebnis} farbe={C.gruen} r={52} />
                  <div>
                    <div style={{ display: 'inline-block', background: C.gruen, color: C.creme, fontFamily: F.mono, fontSize: 16, letterSpacing: 2, padding: '4px 10px', borderRadius: 6 }}>{D.stufe}</div>
                    <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 27, lineHeight: 1.15, color: C.creme, marginTop: 8 }}>{D.urteil}</div>
                  </div>
                </div>
                <div style={{ padding: '0 18px 12px' }}>
                  {zeile('Cashflow im Monat', D.cashflow, R1 + 16, C.gruen)}
                  {zeile('Bruttorendite', D.bruttorendite, R1 + 22)}
                  {zeile('DSCR', D.dscr, R1 + 28, C.gruen)}
                  {zeile('Verkehrswert (indikativ)', D.verkehrswert, R1 + 34, C.goldHell)}
                </div>
              </div>
            )}
          </div>
          {/* Eingabeleiste mit Mikrofon */}
          <div style={{ position: 'absolute', left: 16, right: 16, bottom: 20, height: 74, borderRadius: 40, background: '#1d1b17', border: '1px solid rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', padding: '0 14px 0 24px', gap: 12 }}>
            <div style={{ flex: 1, display: 'flex', alignItems: 'center' }}>
              {hoert ? <Welle f={f} aktiv={1} /> : <span style={{ fontFamily: F.body, fontSize: 20, color: C.grauDunkel }}>Nachricht an Claude</span>}
            </div>
            <div style={{ width: 52, height: 52, borderRadius: 26, background: hoert ? C.gold : '#2e2b26', display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: hoert ? `0 0 0 ${6 + 4 * Math.abs(Math.sin(f / 5))}px rgba(201,168,76,0.25)` : 'none' }}>
              <svg width="24" height="24" viewBox="0 0 24 24"><rect x="8.5" y="3" width="7" height="12" rx="3.5" fill={hoert ? C.obsidian : C.creme} /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" stroke={hoert ? C.obsidian : C.creme} strokeWidth="2" fill="none" strokeLinecap="round" /></svg>
            </div>
          </div>
        </div>
      </AbsoluteFill>
    </Grund>
  );
};

// ---------- Eine Adresse reicht ----------
export const Adresse: React.FC<{ dauer: number }> = ({ dauer }) => {
  const f = useCurrentFrame(); const { W, hoch, k } = useMass();
  const kachel = (kopf: string, gross: string, unter: string, a: number, gold = false) => (
    <Karte style={{ width: 860 * k, padding: `${26 * k}px ${34 * k}px`, ...ein(f, a, 14, 40) }}>
      <div style={{ fontFamily: F.mono, fontSize: 20 * k, letterSpacing: 3, color: C.gold }}>{kopf}</div>
      <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 50 * k, color: gold ? C.goldHell : C.creme, marginTop: 8 * k }}>{gross}</div>
      <div style={{ fontFamily: F.body, fontSize: 24 * k, color: C.grau, marginTop: 4 * k }}>{unter}</div>
    </Karte>
  );
  return (
    <Grund>
      <AbsoluteFill style={{ opacity: aus(f, dauer, 8) }}>
        <Kicker text="EINE ADRESSE REICHT" top={hoch ? 140 : 36} />
        <div style={{ position: 'absolute', top: hoch ? 270 : 120, width: W, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 26 * k }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 18 * k, background: C.creme, borderRadius: 70, padding: `${18 * k}px ${36 * k}px`, ...ein(f, 2, 14, 30) }}>
            <svg width={38 * k} height={38 * k} viewBox="0 0 24 24"><path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z" fill={C.goldDunkel} /></svg>
            <span style={{ fontFamily: F.display, fontWeight: 700, fontSize: 44 * k, color: C.obsidian }}>{D.adresse}</span>
          </div>
          <div style={{ height: 10 * k }} />
          {kachel('SCHNELLEINSCHÄTZUNG', 'Lage und Umfeld', 'Lagekarte zur Adresse, sofort', 14)}
          {kachel('ORTSÜBLICHE VERGLEICHSMIETE', D.vergleich.qm, D.vergleich.quelle, 28, true)}
          {kachel('MARKTPREISINDIKATION', 'auf Wunsch dazu', 'Marktwert-Spanne zur Adresse', 42)}
        </div>
      </AbsoluteFill>
    </Grund>
  );
};

// ---------- Exposé und Unterlagen: echter Hochlade-Ablauf ----------
export const Unterlagen: React.FC<{ dauer: number }> = ({ dauer }) => {
  const f = useCurrentFrame(); const { W, hoch, k } = useMass();
  const dateien = ['Exposé', 'Mietaufstellung', 'Energieausweis', 'Teilungserklärung', 'Protokolle ETV', 'Wirtschaftsplan'];
  const KB = hoch ? 860 : 700;
  return (
    <Grund>
      <AbsoluteFill style={{ opacity: aus(f, dauer, 8) }}>
        <Kicker text="MIT EXPOSÉ UND UNTERLAGEN" top={hoch ? 140 : 36} />
        <div style={{ position: 'absolute', top: hoch ? 250 : 110, width: W, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 14 * k, padding: '0 70px' }}>
          {dateien.map((d, i) => (
            <div key={d} style={{ ...ein(f, 4 + i * 4, 10, 20), display: 'flex', alignItems: 'center', gap: 10 * k, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(201,168,76,0.4)', borderRadius: 14, padding: `${10 * k}px ${18 * k}px` }}>
              <svg width={24 * k} height={24 * k} viewBox="0 0 24 24"><path d="M6 2h8l5 5v15H6z" fill="none" stroke={C.gold} strokeWidth="1.8" /><path d="M14 2v5h5" fill="none" stroke={C.gold} strokeWidth="1.8" /></svg>
              <span style={{ fontFamily: F.body, fontSize: 26 * k, color: C.creme }}>{d}</span>
            </div>
          ))}
        </div>
        <div style={{ position: 'absolute', top: hoch ? 470 : 290, left: (W - KB) / 2, width: KB, height: KB * 920 / 880, borderRadius: 24, overflow: 'hidden', border: '1.5px solid rgba(201,168,76,0.5)', boxShadow: '0 30px 90px rgba(0,0,0,0.6)', background: '#000', ...ein(f, 14, 16, 50) }}>
          <OffthreadVideo src={staticFile('clip-unterlagen.mp4')} startFrom={24} muted style={{ width: KB }} />
        </div>
      </AbsoluteFill>
    </Grund>
  );
};

// ---------- Ortsübliche Miete und Mietpotenzial (v2: Bestand und Neuvermietung getrennt, Summe dazu) ----------
export const Miete: React.FC<{ dauer: number }> = ({ dauer }) => {
  const f = useCurrentFrame(); const { W, hoch, k } = useMass();
  const BB = 820 * k;
  const groesster = Math.max(MIETE.ist, ...MIETE.zeilen.map((z) => z.betrag)) * 1.08;
  const balken = (lab: string, betrag: number, text: string, plus: string, a: number, farbe: string) => {
    const p = wert(f, a, a + 22, 0, 1);
    return (
      <div key={lab} style={{ ...ein(f, a, 12, 20), width: BB }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: F.body, fontSize: 25 * k, color: C.grau, marginBottom: 8 * k }}>
          <span>{lab}</span><span style={{ fontFamily: F.display, fontWeight: 700, color: C.creme }}>{text} {plus && <span style={{ color: C.gruen }}>{plus}</span>}</span>
        </div>
        <div style={{ height: 34 * k, borderRadius: 10, background: 'rgba(255,255,255,0.07)', overflow: 'hidden' }}>
          <div style={{ height: '100%', width: `${(betrag / groesster) * 100 * p}%`, background: farbe, borderRadius: 10 }} />
        </div>
      </div>
    );
  };
  const textKarte = (kopf: string, unter: string, a: number) => (
    <Karte key={kopf} style={{ width: BB, padding: `${20 * k}px ${30 * k}px`, ...ein(f, a, 12, 24) }}>
      <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 38 * k, color: C.creme }}>{kopf}</div>
      <div style={{ fontFamily: F.body, fontSize: 23 * k, color: C.grau, marginTop: 4 * k }}>{unter}</div>
    </Karte>
  );
  return (
    <Grund>
      <AbsoluteFill style={{ opacity: aus(f, dauer, 8) }}>
        <Kicker text="WAS AM ORT ÜBLICH IST" top={hoch ? 140 : 36} />
        <div style={{ position: 'absolute', top: hoch ? 270 : 115, width: W, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 26 * k }}>
          <Karte style={{ width: 880 * k, padding: `${28 * k}px ${36 * k}px`, textAlign: 'center', ...ein(f, 2, 14, 40) }}>
            <div style={{ fontFamily: F.mono, fontSize: 20 * k, letterSpacing: 3, color: C.gold }}>ORTSÜBLICHE VERGLEICHSMIETE</div>
            <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 96 * k, color: C.goldHell, lineHeight: 1.1 }}>{D.vergleich.qm}</div>
            <div style={{ fontFamily: F.body, fontSize: 24 * k, color: C.grau }}>Spanne {D.vergleich.spanne} · {D.vergleich.quelle}</div>
          </Karte>
          <div style={{ fontFamily: F.mono, fontSize: 20 * k, letterSpacing: 3, color: C.gold, marginTop: 10 * k, ...ein(f, 20, 12, 10) }}>MIETPOTENZIAL IM MONAT</div>
          {MIETE.ohneZahl ? (
            <>
              {textKarte('Im Bestand', 'je Wohnung, bis zur Vergleichsmiete und Kappungsgrenze', 28)}
              {textKarte('Bei Neuvermietung', 'Satz für freie Wohnungen nach dem Mietspiegel', 46)}
            </>
          ) : (
            <>
              {balken('Ist heute', MIETE.ist, MIETE.istT, '', 26, C.grauDunkel)}
              {MIETE.zeilen.map((z, i) => balken(z.lab, z.betrag, z.text, z.plus, 46 + i * 22, z.farbe || (i === 0 ? C.gruen : '#2f8a58')))}
              {MIETE.summe && (
                <div style={{ width: BB, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', borderTop: `1.5px solid ${C.gold}`, paddingTop: 14 * k, ...ein(f, 46 + MIETE.zeilen.length * 22, 12, 16) }}>
                  <span style={{ fontFamily: F.body, fontSize: 27 * k, color: C.creme }}>{MIETE.summe.lab}</span>
                  <span style={{ fontFamily: F.display, fontWeight: 700, fontSize: 40 * k, color: C.goldHell }}>{MIETE.summe.text} <span style={{ color: C.gruen }}>{MIETE.summe.plus}</span></span>
                </div>
              )}
            </>
          )}
        </div>
      </AbsoluteFill>
    </Grund>
  );
};

// ---------- Zielkaufpreis vor der Besichtigung (v2: guter Deal, Preis passt, Verkehrswert als Puffer) ----------
export const Ziel: React.FC<{ dauer: number; kurz?: boolean }> = ({ dauer, kurz = false }) => {
  const f = useCurrentFrame(); const { W, hoch, k } = useMass();
  const haken = wert(f, 30, 44, 0, 1);
  const potenzial = MIETE.ohneZahl ? 'im Bestand und bei Neuvermietung' : (MIETE.summe ? MIETE.summe.plus + ' im Monat' : (MIETE.kurz || ''));
  return (
    <Grund>
      <AbsoluteFill style={{ opacity: aus(f, dauer, 8) }}>
        <Kicker text={kurz ? 'WERT UND MIETPOTENZIAL' : 'VOR DER BESICHTIGUNG'} top={hoch ? 140 : 36} />
        <div style={{ position: 'absolute', top: hoch ? 270 : 150, width: W, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 22 * k }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 * k, ...ein(f, 2, 12, 20) }}>
            <span style={{ background: C.gruen, color: C.creme, fontFamily: F.mono, fontSize: 22 * k, letterSpacing: 2, padding: `${6 * k}px ${14 * k}px`, borderRadius: 6 }}>QUICK-CHECK {D.score} · {D.stufe}</span>
                      </div>
          {/* Koordinator 10.12.2026: kein Zielkaufpreis aus dem Connector-Quick-Check (Zielrendite App 5 % gegen Connector 6 % wird angeglichen),
              deshalb ohne Zahl. Verkehrswert (indikativ) und Score stammen aus demselben Quick-Check-Lauf. */}
          <Karte style={{ width: 880 * k, padding: `${30 * k}px ${36 * k}px`, textAlign: 'center', border: `2px solid ${C.gold}`, ...ein(f, 12, 16, 40) }}>
            <div style={{ fontFamily: F.mono, fontSize: 22 * k, letterSpacing: 3, color: C.gold }}>VERKEHRSWERT (INDIKATIV)</div>
            <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 120 * k, lineHeight: 1.05, color: C.goldHell }}>{D.verkehrswert}</div>
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 12 * k, marginTop: 6 * k }}>
              <svg width={34 * k} height={34 * k} viewBox="0 0 24 24"><path d="M4 12.5l5 5L20 6.5" stroke={C.gruen} strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="30" strokeDashoffset={30 * (1 - haken)} /></svg>
              <span style={{ fontFamily: F.body, fontSize: 27 * k, color: C.creme }}>Angebot {D.kaufpreis}, <span style={{ color: C.gruen, fontWeight: 700 }}>{D.wertpuffer}</span> Puffer</span>
            </div>
          </Karte>
          <Karte style={{ width: 880 * k, padding: `${22 * k}px ${36 * k}px`, ...ein(f, 50, 16, 30) }}>
            <div style={{ fontFamily: F.mono, fontSize: 19 * k, letterSpacing: 3, color: C.gold }}>ZIELKAUFPREIS</div>
            <div style={{ fontFamily: F.body, fontSize: 27 * k, color: C.creme, marginTop: 6 * k }}>Rechnet der Quick-Check gleich mit. Du verhandelst mit einer Zahl, nicht mit einem Gefühl.</div>
          </Karte>
          {kurz && potenzial && (
            <div style={{ fontFamily: F.body, fontSize: 28 * k, color: C.creme, textAlign: 'center', ...ein(f, 74, 14, 16) }}>
              Mietpotenzial <span style={{ fontFamily: F.display, fontWeight: 700, color: C.gruen }}>{potenzial}</span>
            </div>
          )}
        </div>
      </AbsoluteFill>
    </Grund>
  );
};

// ---------- Kernsatz ----------
export const Kernsatz: React.FC<{ dauer: number }> = ({ dauer }) => {
  const f = useCurrentFrame(); const { W, H, hoch, k } = useMass();
  const z = (t: string, a: number, farbe: string) => (
    <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 104 * k, lineHeight: 1.08, color: farbe, ...ein(f, a, 14, 50), filter: `blur(${wert(f, a, a + 12, 8, 0)}px)` }}>{t}</div>
  );
  return (
    <Grund>
      <AbsoluteFill style={{ opacity: aus(f, dauer, 10), display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', paddingBottom: hoch ? H * 0.16 : 60, textAlign: 'center' }}>
        {z('Einsprechen.', 2, C.creme)}
        {z('Bewertung.', 16, C.creme)}
        {z('Amtliche Zahlen.', 30, C.goldHell)}
        <div style={{ marginTop: 40 * k, width: 320 * k, height: 6, background: C.gold, transform: `scaleX(${wert(f, 44, 64, 0, 1)})` }} />
      </AbsoluteFill>
    </Grund>
  );
};
