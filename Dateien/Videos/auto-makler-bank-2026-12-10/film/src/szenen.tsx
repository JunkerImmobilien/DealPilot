// Szenen „Vom Auto bis zur Bank“ (10.12.2026). Realfilm-Clips (Higgsfield, KI) mit Grafiken im Stil des Werbefilms v3.
// Jede Szene beginnt bei Bild 0. wz(take, wort, n) liefert das Bild in der Szene, an dem das Wort gesprochen wird.
// Zahlen nur aus daten.ts. Handy-Oberfläche nachgebaut und so gekennzeichnet.
import React from 'react';
import { AbsoluteFill, Img, OffthreadVideo, staticFile, useCurrentFrame, useVideoConfig, interpolate, spring } from 'remotion';
import { C, F, CL, RUNWAY, ein, wert, raus, weich, useMass, euro } from './theme';
import { Grund, Kamera, Kicker, Karte } from './teile';
import { D, SPANNE, MIETE, IC } from './daten';

export type WZ = (take: string, wort: string, n?: number) => number;

const Glanz: React.FC<{ children: React.ReactNode; f: number; dauer: number }> = ({ children, f, dauer }) => (
  <span style={{
    backgroundImage: `linear-gradient(100deg, ${C.goldDunkel} 0%, ${C.goldHell} 40%, #fff6da 50%, ${C.goldHell} 60%, ${C.gold} 100%)`,
    backgroundSize: '220% 100%', backgroundPosition: `${interpolate(f, [0, dauer], [100, 0], CL)}% 50%`,
    WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent',
  }}>{children}</span>
);

// ---------- Realfilm: Clip füllt das Bild, ruhiger Push-in, Verläufe oben und unten für Schrift ----------
export const Clip: React.FC<{ src: string; ab?: number; rate?: number; zoom?: [number, number]; dunkel?: number; blur?: number }> = ({ src, ab = 0, rate = 1, zoom = [1.0, 1.05], dunkel = 0, blur = 0 }) => {
  const f = useCurrentFrame(); const { durationInFrames, fps } = useVideoConfig();
  const s = interpolate(f, [0, durationInFrames], zoom, { ...CL, easing: weich });
  return (
    <AbsoluteFill style={{ background: C.obsidian }}>
      <AbsoluteFill style={{ transform: `scale(${s})`, filter: blur ? `blur(${blur}px)` : undefined }}>
        <OffthreadVideo src={staticFile(src)} muted playbackRate={rate} startFrom={Math.round(ab * fps)}
          style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(5,5,5,0.55) 0%, rgba(5,5,5,0) 22%, rgba(5,5,5,0) 58%, rgba(5,5,5,0.55) 100%)' }} />
      {dunkel > 0 && <AbsoluteFill style={{ background: `rgba(5,5,5,${dunkel})` }} />}
    </AbsoluteFill>
  );
};

// Kopfzeile über dem Realfilm: kleine Marke plus eine kurze Zeile
const Kopf: React.FC<{ kicker: string; zeile?: string; a?: number }> = ({ kicker, zeile, a = 4 }) => {
  const f = useCurrentFrame(); const { W, hoch, k } = useMass();
  return (
    <div style={{ position: 'absolute', top: hoch ? 150 : 50, width: W, textAlign: 'center' }}>
      <div style={{ fontFamily: F.mono, fontWeight: 500, fontSize: 24 * k, letterSpacing: 7 * k, color: C.goldHell, textShadow: '0 2px 14px rgba(0,0,0,0.8)', ...ein(f, a, 22, 10) }}>{kicker}</div>
      {zeile && <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 70 * k, lineHeight: 1.05, letterSpacing: '-0.03em', color: C.creme, marginTop: 14 * k,
        textShadow: '0 4px 30px rgba(0,0,0,0.75)', ...ein(f, a + 4, 26, 24) }}>{zeile}</div>}
    </div>
  );
};

// ============ START: DealPilot funktioniert mit Claude und ChatGPT (offizielle Logos, unverändert) ============
export const Start: React.FC<{ dauer: number }> = ({ dauer }) => {
  const f = useCurrentFrame(); const { W, H, k } = useMass();
  const LB = 620 * k, LH = LB * 247 / 1600;
  const top = H * 0.36;
  const linie = wert(f, 18, 40, 0, 1, weich);
  const raus_ = interpolate(f, [dauer - 12, dauer], [1, 0], CL);
  const CW = 300 * k, CH = CW * 2000 / 9156;            // Claude-Logo (Wortmarke mit Spark), Seitenverhältnis der Datei
  const BW = 92 * k;                                     // OpenAI-Blossom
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
          <div style={{ ...ein(f, 20, 24, 16) }}>
            <Img src={staticFile('logo-claude.svg')} style={{ width: CW, height: CH, display: 'block' }} />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 22 * k, ...ein(f, 26, 24, 16) }}>
            <Img src={staticFile('logo-openai-blossom.svg')} style={{ width: BW, height: BW, display: 'block' }} />
            <span style={{ fontFamily: F.body, fontWeight: 500, fontSize: 50 * k, color: C.creme }}>ChatGPT</span>
          </div>
        </div>
      </AbsoluteFill>
    </Grund>
  );
};

// ============ AUTO: vor dem Haus, die Maklerin geht hinein ============
export const Auto: React.FC<{ dauer: number; hook?: boolean }> = ({ hook = false }) => (
  <AbsoluteFill>
    <Clip src="c1.mp4" ab={hook ? 0.6 : 0.3} zoom={[1.0, 1.06]} />
    {hook ? <Kopf kicker="VOR DEM HAUS" zeile="Noch im Auto." a={0} /> : <Kopf kicker="VOR DEM HAUS" zeile="Noch im Auto." a={2} />}
  </AbsoluteFill>
);

// ============ HANDY: Eckdaten einsprechen, Quick-Check antwortet (Oberfläche nachgebaut) ============
const Welle: React.FC<{ f: number }> = ({ f }) => (
  <div style={{ display: 'flex', gap: 6, alignItems: 'center', height: 44 }}>
    {Array.from({ length: 22 }).map((_, i) => {
      const h = 22 + 16 * Math.abs(Math.sin(f / 3.1 + i * 0.9)) * Math.abs(Math.cos(f / 7 + i * 0.37));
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

// T0/T1: Sprechen und Mitschrift, R0: „rechnet“, R1: Ergebnis. kurz: Mitschrift steht schon (Anzeige)
export const Handy: React.FC<{ dauer: number; T0: number; T1: number; R0: number; clipAb?: number; kurz?: boolean }> = ({ dauer, T0, T1, R0, clipAb = 0, kurz = false }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig(); const { W, H, hoch } = useMass();
  const PH = hoch ? 1000 : 900, PB = PH * (hoch ? 0.5 : 0.6);   // im 4:5 breiter, damit Beträge nicht umbrechen
  const PA = kurz ? 0 : Math.max(0, T0 - 8);                     // Handy kommt mit dem ersten Wort ins Bild
  const auf = spring({ frame: f - PA, fps, config: { damping: 200, mass: 1.2 } });
  const zeichen = kurz ? D.gesprochen.length : Math.round(interpolate(f, [T0, T1], [0, D.gesprochen.length], CL));
  const hoert = !kurz && f >= T0 && f < T1 + 4;
  const R1 = R0 + 24;
  const erg = interpolate(f, [R1, R1 + 30], [0, 1], { ...CL, easing: raus });
  const zoom = interpolate(f, [R1, dauer], [1, 1.03], { ...CL, easing: weich });
  const zeile = (lab: string, w: string, a: number, farbe: string = C.creme) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', padding: '9px 0', borderTop: '1px solid rgba(255,255,255,0.08)', ...ein(f, a, 18, 8) }}>
      <span style={{ fontFamily: F.body, fontSize: 21, color: C.grau }}>{lab}</span>
      <span style={{ fontFamily: F.display, fontWeight: 700, fontSize: 27, color: farbe }}>{w}</span>
    </div>
  );
  const top = hoch ? 190 : 60;
  return (
    <AbsoluteFill>
      <Clip src="c2.mp4" ab={clipAb} rate={kurz ? 1 : 0.29} zoom={[1.02, 1.1]} dunkel={0.55 * auf} blur={6 * auf} />
      {!kurz && f < PA + 20 && <Kopf kicker="EINSPRECHEN STATT TIPPEN" a={2} />}
      <div style={{ position: 'absolute', left: (W - PB) / 2, top, width: PB, height: PH, opacity: auf,
        transform: `perspective(1600px) translateY(${(1 - auf) * 220}px) rotateX(${(1 - auf) * 14}deg) scale(${zoom * (hoch ? 1 : 0.95)})`, transformOrigin: '50% 30%',
        borderRadius: 64, background: '#0d0c0a', border: '10px solid #24221e', boxShadow: '0 50px 130px rgba(0,0,0,0.75), 0 0 0 1.5px rgba(201,168,76,0.35)', overflow: 'hidden' }}>
        <div style={{ height: 46, display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 34px', fontFamily: F.body, fontSize: 18, color: C.creme }}>
          <span>9:41</span><div style={{ width: 110, height: 28, borderRadius: 16, background: '#000' }} /><span>5G</span>
        </div>
        <div style={{ padding: '10px 24px 14px', borderBottom: '1px solid rgba(255,255,255,0.08)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontFamily: F.display, fontWeight: 700, fontSize: 26, color: C.creme }}>Claude</span>
          <span style={{ fontFamily: F.mono, fontSize: 14, color: C.gruen, border: `1px solid ${C.gruen}`, borderRadius: 20, padding: '4px 10px' }}>● DealPilot verbunden</span>
        </div>
        <div style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          {(kurz || f >= T0) && (
            <div style={{ alignSelf: 'flex-end', maxWidth: '90%', background: '#2a2620', borderRadius: '22px 22px 6px 22px', padding: '14px 18px', ...(kurz ? {} : ein(f, T0, 12, 10)) }}>
              <div style={{ fontFamily: F.body, fontSize: 21, lineHeight: 1.4, color: C.creme, minHeight: 30 }}>
                {D.gesprochen.slice(0, zeichen)}{hoert ? <span style={{ color: C.gold }}>▍</span> : null}
              </div>
            </div>
          )}
          {f >= R0 && f < R1 + 8 && (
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
                {zeile('Bruttorendite', D.bruttorendite, R1 + 14)}
                {zeile('Verkehrswert (indikativ)', D.verkehrswert, R1 + 22, C.goldHell)}
                {zeile('Kaufpreis ' + D.kaufpreis, D.unterWert, R1 + 30, C.gruen)}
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
      <div style={{ position: 'absolute', top: top + PH + 14, width: W, textAlign: 'center', fontFamily: F.mono, fontSize: 16, letterSpacing: 3, color: C.grau, opacity: auf }}>DARSTELLUNG NACHGEBAUT · ERGEBNIS AUS DEALPILOT</div>
    </AbsoluteFill>
  );
};

// ============ SPANNE: Mietspiegel, Mittelwert grau, Investor rechnet Oberwert und Neuvermietung (aus v3) ============
export type Takt = { investor: number; bestand: number; neu: number };
export const Spanne: React.FC<{ dauer: number; takt: Takt }> = ({ dauer, takt }) => {
  const f = useCurrentFrame(); const { W, hoch, k } = useMass();
  const L = 110, R = W - 110; const MIN = 5.6, MAX = 9.8;
  const x = (v: number) => L + ((v - MIN) / (MAX - MIN)) * (R - L);
  const yLin = hoch ? 640 : 380;
  const kartenTop = hoch ? 770 : 470;
  const spanne = wert(f, 4, 30, 0, 1, weich);
  const gestrichen = wert(f, takt.investor, takt.investor + 22, 0, 1, weich);
  const bestand = wert(f, takt.bestand, takt.bestand + 30, 0, 1);
  const neu = wert(f, takt.neu, takt.neu + 34, 0, 1);
  const zahl = (v: number) => v.toFixed(2).replace('.', ',');
  const pin = (v: number, farbe: string, text: string, p: number, oben = true) => (
    <div style={{ position: 'absolute', left: x(v) - 80, width: 160, top: oben ? yLin - 92 : yLin + 30, opacity: p, textAlign: 'center', transform: `translateY(${(1 - p) * (oben ? -16 : 16)}px)` }}>
      {oben && <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 36 * k, color: farbe }}>{text}</div>}
      <div style={{ width: 3, height: oben ? 30 : 22, margin: oben ? '6px auto 0' : '0 auto 6px', background: farbe }} />
      {!oben && <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 36 * k, color: farbe }}>{text}</div>}
    </div>
  );
  const karte = (a: number, farbe: string, kopf: string, gross: string, unter: string, aus = 0) => (
    <div style={{ opacity: 1 - aus * 0.55 }}><Karte style={{ width: W - 2 * L, padding: `${18 * k}px ${30 * k}px`, borderColor: farbe, borderLeft: `6px solid ${farbe}`, ...ein(f, a, 26, 30) }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 20 }}>
        <span style={{ fontFamily: F.mono, fontSize: 20 * k, letterSpacing: 3, color: farbe }}>{kopf}</span>
        <span style={{ position: 'relative', fontFamily: F.display, fontWeight: 700, fontSize: 44 * k, color: C.creme, whiteSpace: 'nowrap' }}>
          {gross}
          {aus > 0 && <span style={{ position: 'absolute', left: -6, right: -6, top: '52%', height: 4, background: C.grau, transform: `scaleX(${aus})`, transformOrigin: 'left' }} />}
        </span>
      </div>
      <div style={{ fontFamily: F.body, fontSize: 22 * k, color: C.grau, marginTop: 6 * k }}>{unter}</div>
    </Karte></div>
  );
  return (
    <Grund licht={[50, 30]}>
      <Kicker text="MIETE · WAS WIRKLICH GEHT" top={hoch ? 140 : 30} />
      <div style={{ position: 'absolute', top: hoch ? 250 : 100, width: W, textAlign: 'center', ...ein(f, 2, 24, 20) }}>
        <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 72 * k, lineHeight: 1.05, letterSpacing: '-0.03em', color: C.creme }}>DealPilot denkt</div>
        <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 72 * k, lineHeight: 1.05, letterSpacing: '-0.03em' }}><Glanz f={f} dauer={dauer}>wie ein Investor.</Glanz></div>
      </div>
      <div style={{ position: 'absolute', left: L, width: R - L, top: yLin - 6, height: 12, borderRadius: 6, background: 'rgba(255,255,255,0.08)' }} />
      <div style={{ position: 'absolute', left: x(SPANNE.unten), width: (x(SPANNE.oben) - x(SPANNE.unten)) * spanne, top: yLin - 6, height: 12, borderRadius: 6,
        background: 'linear-gradient(90deg, rgba(168,161,150,0.35), rgba(201,168,76,0.75))' }} />
      <div style={{ position: 'absolute', left: x(SPANNE.oben), width: (x(SPANNE.neu) - x(SPANNE.oben)) * neu, top: yLin - 6, height: 12, borderRadius: 6, background: C.gruen }} />
      <div style={{ position: 'absolute', left: x(SPANNE.unten) - 60, width: 120, top: yLin + 22, textAlign: 'center', fontFamily: F.mono, fontSize: 22 * k, color: C.grauDunkel, opacity: spanne }}>{zahl(SPANNE.unten)}</div>
      <div style={{ position: 'absolute', left: L, right: W - R, top: yLin + 70, fontFamily: F.mono, fontSize: 18 * k, letterSpacing: 2, color: C.grauDunkel, opacity: spanne }}>SPANNE DES MIETSPIEGELS · €/m²</div>
      <div style={{ opacity: 1 - 0.55 * gestrichen }}>{pin(SPANNE.mittel, C.grau, zahl(SPANNE.mittel), spanne)}</div>
      {pin(SPANNE.oben, C.goldHell, zahl(SPANNE.oben), bestand)}
      {pin(SPANNE.neu, C.gruen, zahl(SPANNE.neu), neu, false)}
      <div style={{ position: 'absolute', top: kartenTop, left: L, display: 'flex', flexDirection: 'column', gap: 16 * k }}>
        {karte(6, C.grau, 'MITTELWERT', `${zahl(SPANNE.mittel)} €/m²`, 'So rechnen viele.', gestrichen)}
        {f >= takt.bestand && karte(takt.bestand, C.goldHell, 'BESTAND · OBERWERT', `${zahl(SPANNE.oben)} €/m²`, 'Kappungsgrenze 15 % in 3 Jahren')}
        {f >= takt.neu && karte(takt.neu, C.gruen, 'NEUVERMIETUNG', `${zahl(SPANNE.neu)} €/m²`, 'Vergleichsmiete plus 10 % (Mietpreisbremse)')}
      </div>
    </Grund>
  );
};

// ============ ZIEL: Miete im Monat bis zum Zielbild, dann der Zielkaufpreis ============
export const Ziel: React.FC<{ dauer: number; takt: { zielbild: number; kauf: number } }> = ({ takt }) => {
  const f = useCurrentFrame(); const { W, hoch, k } = useMass();
  const max = MIETE.ziel * 1.06, min = MIETE.ist * 0.8; const BB = W - 220;
  const zeile = (a: number, lab: string, betrag: number, plus: string, farbe: string, glanz = false) => {
    const p = wert(f, a, a + 26, 0, 1);
    const n = Math.round(interpolate(f, [a, a + 26], [MIETE.ist, betrag], { ...CL, easing: raus }));
    return (
      <div key={lab} style={{ width: BB, ...ein(f, a, 22, 18) }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 * k }}>
          <span style={{ fontFamily: F.body, fontWeight: 500, fontSize: 26 * k, color: C.grau }}>{lab}</span>
          <span style={{ fontFamily: F.display, fontWeight: 700, fontSize: 40 * k, color: C.creme }}>
            {euro(f >= a + 26 ? betrag : n)} {plus && <span style={{ fontSize: 28 * k, color: farbe }}>{plus}</span>}
          </span>
        </div>
        <div style={{ height: 26 * k, borderRadius: 10, background: 'rgba(255,255,255,0.06)', overflow: 'hidden' }}>
          <div style={{ height: '100%', width: `${((betrag - min) / (max - min)) * 100 * p}%`, background: farbe, borderRadius: 10,
            boxShadow: glanz ? `0 0 ${26 * wert(f, a + 20, a + 40, 0, 1)}px rgba(63,165,108,0.8)` : 'none' }} />
        </div>
      </div>
    );
  };
  const kauf = wert(f, takt.kauf - 4, takt.kauf + 24, 0, 1);
  return (
    <Grund licht={[50, 30]}>
      <Kicker text="MIETE IM MONAT · 6 WOHNUNGEN" top={hoch ? 140 : 30} />
      <div style={{ position: 'absolute', top: hoch ? 250 : 95, left: 110, display: 'flex', flexDirection: 'column', gap: 30 * k }}>
        {zeile(4, 'Heute', MIETE.ist, '', 'rgba(253,252,250,0.55)')}
        {zeile(14, 'Bestand ab 2027', MIETE.bestand, '+103 €', C.goldHell)}
        {zeile(Math.max(24, takt.zielbild - 8), 'Zielbild · Neuvermietung', MIETE.ziel, '+420 €', C.gruen, true)}
      </div>
      <div style={{ position: 'absolute', top: hoch ? 760 : 480, width: W, display: 'flex', justifyContent: 'center', opacity: kauf, transform: `translateY(${(1 - kauf) * 40}px)`, filter: `blur(${(1 - kauf) * 8}px)` }}>
        <Karte style={{ width: W - 180, padding: `${24 * k}px ${34 * k}px`, border: `2px solid ${C.gold}`, background: '#14120e' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontFamily: F.mono, fontSize: 20 * k, letterSpacing: 3, color: C.gold }}>ZIELKAUFPREIS</div>
              <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 74 * k, lineHeight: 1.05, color: C.goldHell }}>{D.zielkaufpreis}</div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 * k, background: 'rgba(63,165,108,0.14)', border: `1.5px solid ${C.gruen}`, borderRadius: 40, padding: `${8 * k}px ${18 * k}px` }}>
              <svg width={28 * k} height={28 * k} viewBox="0 0 24 24"><path d="M4 12.5l5 5L20 6.5" stroke={C.gruen} strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="30" strokeDashoffset={30 * (1 - wert(f, takt.kauf + 26, takt.kauf + 42, 0, 1))} /></svg>
              <span style={{ fontFamily: F.body, fontWeight: 500, fontSize: 24 * k, color: C.creme }}>{D.zielText}</span>
            </div>
          </div>
          <div style={{ fontFamily: F.body, fontSize: 23 * k, color: C.grau, marginTop: 12 * k, borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 12 * k }}>
            Rendite-Ziel B-Lage 5 % brutto erfüllt · Verkehrswert (indikativ) <span style={{ color: C.creme, fontWeight: 500 }}>{D.verkehrswert}</span>
          </div>
        </Karte>
      </div>
    </Grund>
  );
};

// ============ TREPPE: Besichtigung ============
export const Treppe: React.FC<{ dauer: number }> = () => (
  <AbsoluteFill>
    <Clip src="c3.mp4" ab={0} zoom={[1.0, 1.04]} />
    <Kopf kicker="BESICHTIGUNG" a={2} />
  </AbsoluteFill>
);

// ============ ANGEBOT: Zielkaufpreis mit Begründung, WEG-Unterlagen ============
export const Angebot: React.FC<{ dauer: number; takt: { preis: number; fin: number; weg: number } }> = ({ takt }) => {
  const f = useCurrentFrame(); const { W, hoch, k } = useMass();
  const chip = (a: number, text: string, farbe: string) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12 * k, background: 'rgba(12,11,9,0.82)', border: `1.5px solid ${farbe}`, borderRadius: 50,
      padding: `${10 * k}px ${24 * k}px`, ...ein(f, a, 20, 16) }}>
      <svg width={24 * k} height={24 * k} viewBox="0 0 24 24"><path d="M4 12.5l5 5L20 6.5" stroke={farbe} strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
      <span style={{ fontFamily: F.display, fontWeight: 700, fontSize: 34 * k, color: C.creme }}>{text}</span>
    </div>
  );
  const weg = f >= takt.weg;
  return (
    <AbsoluteFill>
      <Clip src="c4.mp4" ab={0} rate={0.55} zoom={[1.0, 1.06]} />
      <div style={{ position: 'absolute', top: hoch ? 140 : 40, width: W, textAlign: 'center', fontFamily: F.mono, fontSize: 24 * k, letterSpacing: 7 * k, color: C.goldHell, textShadow: '0 2px 14px rgba(0,0,0,0.8)', ...ein(f, 2, 22, 10) }}>DAS ANGEBOT</div>
      <div style={{ position: 'absolute', top: hoch ? 210 : 95, width: W, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 * k }}>
        {f >= takt.preis && chip(takt.preis, 'Zielkaufpreis ' + D.zielkaufpreis, C.gold)}
        {f >= takt.fin && chip(takt.fin, 'Finanzierung trägt sich', C.gruen)}
        {weg && chip(takt.weg, 'WEG-Unterlagen geprüft', C.gruen)}
      </div>
      {weg && (
        <div style={{ position: 'absolute', top: hoch ? 470 : 310, width: W, display: 'flex', justifyContent: 'center' }}>
          <Karte style={{ width: W - 200, padding: `${16 * k}px ${26 * k}px`, ...ein(f, takt.weg + 10, 22, 20) }}>
            <div style={{ fontFamily: F.mono, fontSize: 18 * k, letterSpacing: 3, color: C.gold }}>DEALPILOT LIEST MIT</div>
            <div style={{ fontFamily: F.body, fontWeight: 500, fontSize: 25 * k, lineHeight: 1.35, color: C.creme, marginTop: 6 * k }}>
              WEG-Protokoll und Wirtschaftsplan: angekündigte Sonderumlagen, Hausgeld, Rücklage.
            </div>
          </Karte>
        </div>
      )}
    </AbsoluteFill>
  );
};

// ============ ZUSCHLAG ============
export const Zuschlag: React.FC<{ dauer: number; kurz?: boolean }> = ({ dauer, kurz = false }) => {
  const f = useCurrentFrame(); const { W, hoch, k } = useMass();
  const a = Math.round(dauer * 0.55);
  return (
    <AbsoluteFill>
      <Clip src="c5.mp4" ab={kurz ? 0.8 : 0.5} zoom={[1.0, 1.05]} />
      <div style={{ position: 'absolute', top: hoch ? 170 : 60, width: W, textAlign: 'center' }}>
        <div style={{ fontFamily: F.mono, fontSize: 24 * k, letterSpacing: 7 * k, color: C.goldHell, textShadow: '0 2px 14px rgba(0,0,0,0.8)', ...ein(f, 2, 22, 10) }}>IM GEBÄUDE</div>
        <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 96 * k, letterSpacing: '-0.03em', marginTop: 10 * k, textShadow: '0 4px 30px rgba(0,0,0,0.6)', ...ein(f, a, 24, 24) }}>
          <span style={{ color: C.creme }}>Zuschlag</span><span style={{ color: C.goldHell }}>.</span>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ============ BANKWEG: mit dem Investment Case zur Bank (echte erste Seite des Beispiel-PDF) ============
const Deckblatt: React.FC<{ a: number; breite: number; top: number }> = ({ a, breite, top }) => {
  const f = useCurrentFrame(); const { W, k } = useMass();
  const p = wert(f, a, a + 26, 0, 1);
  return (
    <div style={{ position: 'absolute', top, left: (W - breite) / 2, width: breite, opacity: p,
      transform: `translateX(${(1 - p) * 220}px) rotate(${-3 + 3 * (1 - p)}deg)`, filter: `blur(${(1 - p) * 8}px)` }}>
      <div style={{ borderRadius: 12, overflow: 'hidden', boxShadow: '0 40px 100px rgba(0,0,0,0.7)', border: '1px solid rgba(201,168,76,0.5)' }}>
        <Img src={staticFile('ic-seite-1.webp')} style={{ width: breite, display: 'block' }} />
      </div>
      <div style={{ textAlign: 'center', marginTop: 12 * k, fontFamily: F.mono, fontSize: 18 * k, letterSpacing: 3, color: C.grau }}>INVESTMENT CASE · BEISPIEL MIT VERÄNDERTEN WERTEN</div>
    </div>
  );
};

export const Bankweg: React.FC<{ dauer: number }> = () => {
  const { hoch } = useMass();
  return (
    <AbsoluteFill>
      <Clip src="c6.mp4" ab={0.2} zoom={[1.0, 1.05]} dunkel={0.15} />
      <Deckblatt a={14} breite={hoch ? 440 : 360} top={hoch ? 640 : 330} />
    </AbsoluteFill>
  );
};

// ============ BANK: Ankauf, Bestand, Zielbild, Finanzierung, Möglichkeit der Nachbeleihung ============
export const Bank: React.FC<{ dauer: number; takt: { ziel: number; nach: number; antwort: number } }> = ({ takt }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig(); const { W, hoch, k } = useMass();
  const schnitt = takt.antwort - 10;                               // Gegenschuss auf den Bankberater kurz vor seiner Antwort
  const spalte = (a: number, kopf: string, wertText: string, unter: string, farbe: string) => (
    <div style={{ flex: 1, textAlign: 'center', ...ein(f, a, 22, 16) }}>
      <div style={{ fontFamily: F.mono, fontSize: 18 * k, letterSpacing: 3, color: farbe }}>{kopf}</div>
      <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 40 * k, color: C.creme, marginTop: 6 * k, whiteSpace: 'nowrap' }}>{wertText}</div>
      <div style={{ fontFamily: F.body, fontSize: 19 * k, color: C.grau, marginTop: 4 * k }}>{unter}</div>
    </div>
  );
  return (
    <AbsoluteFill>
      {f < schnitt ? <Clip src="c7.mp4" ab={0} rate={0.7} zoom={[1.0, 1.05]} /> :
        <AbsoluteFill><Sequenz von={schnitt}><Clip src="c8.mp4" ab={0} zoom={[1.0, 1.05]} /></Sequenz></AbsoluteFill>}
      <div style={{ position: 'absolute', top: hoch ? 140 : 36, width: W, textAlign: 'center', fontFamily: F.mono, fontSize: 24 * k, letterSpacing: 7 * k, color: C.goldHell, textShadow: '0 2px 14px rgba(0,0,0,0.8)', ...ein(f, 2, 22, 10) }}>BEI DER BANK</div>
      <div style={{ position: 'absolute', top: hoch ? 210 : 90, left: 70, right: 70 }}>
        <Karte style={{ padding: `${20 * k}px ${16 * k}px`, ...ein(f, 6, 26, 24) }}>
          <div style={{ display: 'flex', alignItems: 'flex-start' }}>
            {spalte(8, 'ANKAUF', D.kaufpreis, 'Kaufpreis', C.grau)}
            {spalte(16, 'BESTAND', IC.wertHeute, 'Ertragswert heute', C.goldHell)}
            {spalte(takt.ziel, 'ZIELBILD 2030', IC.wertZiel, 'Ertragswert 2030', C.gruen)}
          </div>
          <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', marginTop: 16 * k, paddingTop: 12 * k, textAlign: 'center', fontFamily: F.body, fontSize: 22 * k, color: C.grau, ...ein(f, 24, 22, 8) }}>
            Finanzierung im Investment Case: DSCR <span style={{ color: C.gruen, fontWeight: 500 }}>{IC.dscr}</span>, von Anfang an über 1,2
          </div>
        </Karte>
      </div>
      {f >= takt.nach && (
        <div style={{ position: 'absolute', top: hoch ? 560 : 360, width: W, display: 'flex', justifyContent: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 * k, background: 'rgba(12,11,9,0.85)', border: `1.5px solid ${C.gold}`, borderRadius: 50,
            padding: `${12 * k}px ${28 * k}px`, ...ein(f, takt.nach, 22, 16) }}>
            <span style={{ fontFamily: F.mono, fontSize: 20 * k, letterSpacing: 3, color: C.gold }}>NACHBELEIHUNG</span>
            <span style={{ fontFamily: F.display, fontWeight: 700, fontSize: 32 * k, color: C.creme }}>möglich, keine Zusage</span>
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
};

// Hilfs-Sequenz ohne Import-Zyklus: verschiebt die Zeit für den Gegenschuss
import { Sequence } from 'remotion';
const Sequenz: React.FC<{ von: number; children: React.ReactNode }> = ({ von, children }) => (
  <Sequence from={von} layout="absolute-fill">{children}</Sequence>
);

// ============ BANK KURZ (Anzeige): Gespräch mit dem Deckblatt ============
export const BankKurz: React.FC<{ dauer: number }> = () => {
  const { hoch } = useMass();
  return (
    <AbsoluteFill>
      <Clip src="c7.mp4" ab={0} rate={0.9} zoom={[1.0, 1.05]} dunkel={0.1} />
      <Deckblatt a={10} breite={hoch ? 500 : 380} top={hoch ? 280 : 110} />
    </AbsoluteFill>
  );
};

// ============ SCHLUSS: „Vom Auto bis zur Bank.“ ============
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
            QUICK-CHECK · MIETE · ZIELKAUFPREIS · INVESTMENT CASE
          </div>
        </AbsoluteFill>
      </Kamera>
    </Grund>
  );
};

// ============ OUTRO (aus v3): Logo, Claim, Adresse ============
export const Outro: React.FC<{ dauer: number }> = ({ dauer }) => {
  const f = useCurrentFrame(); const { W, H, hoch, k } = useMass();
  const LB = 600 * k, LH = LB * 322 / 1024;
  const top = hoch ? H * 0.2 : H * 0.18;
  const logo = wert(f, 4, 40, 0, 1);
  const glanz = interpolate(f, [30, 70], [-30, 130], CL);
  return (
    <Grund licht={[50, 30]} staerke={0.16}>
      <Kamera bis={1.03}>
        <div style={{ position: 'absolute', top, left: (W - LB) / 2, width: LB, height: LH, opacity: logo, filter: `blur(${(1 - logo) * 14}px)`, transform: `scale(${1.05 - 0.05 * logo})` }}>
          <Img src={staticFile('dealpilot-logo-rahmen-1024.png')} style={{ width: LB, height: LH }} />
          <div style={{ position: 'absolute', inset: 0, borderRadius: 40,
            background: `linear-gradient(105deg, rgba(255,255,255,0) ${glanz - 10}%, rgba(255,246,218,0.22) ${glanz}%, rgba(255,255,255,0) ${glanz + 10}%)` }} />
        </div>
        <div style={{ position: 'absolute', top: top + LH + 70 * k, width: W, textAlign: 'center' }}>
          <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 84 * k, lineHeight: 1.05, letterSpacing: '-0.03em', color: C.creme, ...ein(f, 20, 30, 30) }}>Erst prüfen,</div>
          <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 84 * k, lineHeight: 1.08, letterSpacing: '-0.03em', ...ein(f, 28, 30, 30) }}><Glanz f={f} dauer={dauer}>dann boarden.</Glanz></div>
        </div>
        <div style={{ position: 'absolute', top: top + LH + (hoch ? 320 : 270) * k, width: W, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20 * k, ...ein(f, 40, 28, 20) }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 * k, background: RUNWAY, borderRadius: 70, padding: `${18 * k}px ${44 * k}px`, boxShadow: '0 20px 60px rgba(201,168,76,0.25)' }}>
            <span style={{ fontFamily: F.display, fontWeight: 700, fontSize: 42 * k, color: C.obsidian }}>www.dealpilot.immo</span>
          </div>
        </div>
      </Kamera>
      <div style={{ position: 'absolute', bottom: hoch ? H * 0.205 : 18, left: 60, right: 60, textAlign: 'center', fontFamily: F.body, fontSize: 17 * k, lineHeight: 1.45, color: C.grauDunkel, ...ein(f, 46, 24, 0) }}>
        Szenen, Personen und Stimmen KI-erzeugt. Handy-Oberfläche nachgebaut, Ergebnisse aus DealPilot.<br />
        Beispielhaus mit veränderten Werten. Indikativ, keine Anlage- oder Finanzierungsberatung.<br />
        Claude ist eine Marke von Anthropic, ChatGPT eine Marke von OpenAI.
      </div>
    </Grund>
  );
};
