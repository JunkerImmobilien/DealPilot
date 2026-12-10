// Szenen „Quick-Check mit Unterlagen in Claude“ v2. Jede Szene beginnt bei Bild 0. Der Chat ist NACHGEBAUT (keine Aufnahme),
// die DealPilot-Ansichten sind die echten ui://-Seiten mit echten Werkzeug-Ergebnissen, headless gerendert (ansichten-rendern.mjs).
// Bildsprache wie Werbefilm v3: Schwarz, ein Goldlicht, Blur-in, ruhige Kamera, eine Aussage je Einstellung.
import React from 'react';
import { AbsoluteFill, Img, staticFile, useCurrentFrame, interpolate, Easing } from 'remotion';
import { C, F, CL, RUNWAY, ein, wert, raus, weich, useMass, euro } from './theme';
import { Grund, Kamera, Kicker, Karte } from './teile';
import { Dial, Glanz } from './basis';
import { QC, MP, DATEIEN, RISIKEN, FELDER } from './daten';

const FPS = 30;
const CH = { text: '#ECE9E2', leise: '#A9A49A', linie: 'rgba(255,255,255,0.09)', bubble: '#2b2822' };

// ---------- Chatfenster (nachgebaut) ----------
const rahmen = (W: number, H: number, hoch: boolean) => hoch ? { x: 40, y: 150, w: W - 80, h: 1150 } : { x: 190, y: 56, w: W - 380, h: 806 };
export const Fenster: React.FC<{ children: React.ReactNode; licht?: [number, number] }> = ({ children, licht = [50, 25] }) => {
  const f = useCurrentFrame(); const { W, H, hoch, k } = useMass(); const r = rahmen(W, H, hoch);
  return (
    <Grund licht={licht}>
      <Kamera bis={1.02}>
        <div style={{ position: 'absolute', left: r.x, top: r.y, width: r.w, height: r.h, borderRadius: 30, overflow: 'hidden',
          background: 'linear-gradient(180deg, #1b1915, #121110)', border: '1px solid rgba(201,168,76,0.32)', boxShadow: '0 50px 120px rgba(0,0,0,0.7)', ...ein(f, 0, 22, 30) }}>
          <div style={{ height: 64 * k, borderBottom: `1px solid ${CH.linie}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: `0 ${30 * k}px` }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 * k }}>
              <span style={{ fontFamily: F.display, fontWeight: 700, fontSize: 28 * k, color: CH.text }}>Claude</span>
              <span style={{ fontFamily: F.mono, fontSize: 16 * k, color: C.gruen, border: `1px solid ${C.gruen}`, borderRadius: 20, padding: `${3 * k}px ${12 * k}px` }}>● DealPilot verbunden</span>
            </div>
            <span style={{ fontFamily: F.mono, fontSize: 15 * k, color: CH.leise, letterSpacing: 1 }}>OBERFLÄCHE NACHGEBAUT · ERGEBNISSE AUS DEALPILOT</span>
          </div>
          <div style={{ position: 'absolute', left: 0, top: 64 * k, right: 0, bottom: 0 }}>{children}</div>
        </div>
      </Kamera>
    </Grund>
  );
};
export const useInnen = () => { const { W, H, hoch, k } = useMass(); const r = rahmen(W, H, hoch); return { iw: r.w, ih: r.h - 64 * k, hoch, k, W, H }; };

const Nutzer: React.FC<{ text: string; top?: number; a?: number }> = ({ text, top = 28, a = 6 }) => {
  const f = useCurrentFrame(); const { iw, k } = useInnen();
  return (
    <div style={{ position: 'absolute', top, right: 36 * k, maxWidth: iw * 0.62, ...ein(f, a, 20, 16) }}>
      <div style={{ background: CH.bubble, color: CH.text, fontFamily: F.body, fontSize: 27 * k, lineHeight: 1.4, padding: `${14 * k}px ${22 * k}px`, borderRadius: '22px 22px 6px 22px' }}>{text}</div>
    </div>
  );
};
const Antwort: React.FC<{ top: number; a?: number; children: React.ReactNode; breite?: number }> = ({ top, a = 20, children, breite }) => {
  const f = useCurrentFrame(); const { iw, k } = useInnen();
  return <div style={{ position: 'absolute', top, left: 40 * k, width: breite || iw - 80 * k, color: CH.text, fontFamily: F.body, fontSize: 27 * k, lineHeight: 1.45, ...ein(f, a, 20, 12) }}>{children}</div>;
};

// Echte DealPilot-Ansicht (PNG 1520 px breit), Ausschnitt fährt über Stützpunkte [Sekunde, PNG-y]
const Ansicht: React.FC<{ src: string; x: number; y: number; w: number; h: number; punkte: [number, number][]; a?: number; sicht?: number }> = ({ src, x, y, w, h, punkte, a = 14, sicht = 1 }) => {
  const f = useCurrentFrame(); const m = w / 1520; const t = f / FPS;
  const py = punkte.length > 1 ? interpolate(t, punkte.map((p) => p[0]), punkte.map((p) => p[1] * m), { ...CL, easing: Easing.bezier(0.65, 0, 0.35, 1) }) : punkte[0][1] * m;
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: w, height: h, opacity: sicht }}>
      <div style={{ width: w, height: h, overflow: 'hidden', borderRadius: 16, border: '1px solid rgba(201,168,76,0.28)', ...ein(f, a, 24, 24) }}>
        <Img src={staticFile(src)} style={{ width: w, transform: `translateY(${-py}px)` }} />
      </div>
    </div>
  );
};

const Chip: React.FC<{ lab: string; alt?: string; neu: string; a: number; farbe?: string }> = ({ lab, alt, neu, a, farbe = C.goldHell }) => {
  const f = useCurrentFrame(); const { k } = useMass();
  return (
    <Karte style={{ padding: `${16 * k}px ${26 * k}px`, borderRadius: 20, background: 'rgba(14,12,9,0.97)', border: `1.5px solid ${C.gold}`, ...ein(f, a, 24, 24) }}>
      <div style={{ fontFamily: F.mono, fontSize: 17 * k, letterSpacing: 3, color: C.gold }}>{lab}</div>
      <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 40 * k, color: C.creme, whiteSpace: 'nowrap' }}>
        {alt && <><span style={{ color: C.grau }}>{alt}</span> <span style={{ color: C.gold }}>→</span> </>}<span style={{ color: farbe }}>{neu}</span>
      </div>
    </Karte>
  );
};

// ============ 1 · HOCHLADEN ============
export const Upload: React.FC<{ dauer: number }> = () => {
  const f = useCurrentFrame(); const { iw, k } = useInnen();
  const AW = 700, AH = AW * 890 / 1520;
  return (
    <Fenster>
      <Nutzer text="Ich habe ein Mehrfamilienhaus angeboten bekommen und will es prüfen. Hier sind die Unterlagen." />
      <Antwort top={150} a={34} breite={AW + 40}>Ich lege dir einen Hochlade-Link an. Wähl dort alle Dateien auf einmal.</Antwort>
      <Ansicht src="01-unterlagen_hochladen.png" x={40 * k} y={250} w={AW} h={AH} punkte={[[0, 0]]} a={50} />
      <div style={{ position: 'absolute', left: AW + 90 * k, right: 40 * k, top: 160, ...ein(f, 80, 20, 10) }}>
        <div style={{ fontFamily: F.mono, fontSize: 16 * k, color: CH.leise, letterSpacing: 2, marginBottom: 12 }}>DATEIAUSWAHL · 15 PDF</div>
        {DATEIEN.map(([n, art], i) => {
          const da = wert(f, 96 + i * 7, 110 + i * 7, 0, 1);
          return (
            <div key={n} style={{ display: 'flex', alignItems: 'center', gap: 12, fontFamily: F.body, fontSize: 21 * k, color: CH.text, padding: '4px 0', opacity: 0.25 + 0.75 * da }}>
              <span style={{ width: 22, color: C.gruen, opacity: da }}>✓</span>
              <span style={{ fontFamily: F.mono, fontSize: 16 * k, color: CH.leise, width: 70 }}>Datei {n}</span>
              <span>{art}</span>
            </div>
          );
        })}
        <div style={{ marginTop: 14, height: 6, borderRadius: 3, background: 'rgba(255,255,255,0.08)' }}>
          <div style={{ height: 6, borderRadius: 3, background: RUNWAY, width: `${100 * wert(f, 96, 96 + 15 * 7 + 14, 0, 1, weich)}%` }} />
        </div>
      </div>
      <div style={{ position: 'absolute', left: 40 * k, width: iw * 0.4, top: 250 + AH + 26, fontFamily: F.body, fontSize: 20 * k, color: CH.leise, ...ein(f, 70, 20, 8) }}>
        Die echte Hochlade-Ansicht von DealPilot im Chat.
      </div>
    </Fenster>
  );
};

// ============ 2 · WAS STEHT DRIN ============
export const Inhalt: React.FC<{ dauer: number }> = () => {
  const f = useCurrentFrame(); const { iw, k } = useInnen();
  const links = iw * 0.4;
  return (
    <Fenster>
      <Nutzer text="Fertig hochgeladen. Was steht drin?" />
      <Antwort top={120} a={22} breite={links}>
        <div style={{ fontFamily: F.mono, fontSize: 16 * k, color: C.gold, letterSpacing: 3, marginBottom: 10 }}>15 VON 15 GELESEN UND ZUGEORDNET</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 12px' }}>
          {DATEIEN.map(([n, art], i) => (
            <div key={n} style={{ fontFamily: F.body, fontSize: 19 * k, color: CH.text, border: '1px solid rgba(201,168,76,0.3)', borderRadius: 10, padding: '6px 10px', whiteSpace: 'nowrap', ...ein(f, 30 + i * 4, 16, 10) }}>
              <span style={{ fontFamily: F.mono, fontSize: 14 * k, color: CH.leise }}>{n} </span>{art}
            </div>
          ))}
        </div>
      </Antwort>
      <div style={{ position: 'absolute', left: links + 90 * k, right: 40 * k, top: 120 }}>
        <div style={{ fontFamily: F.mono, fontSize: 16 * k, color: C.gold, letterSpacing: 3, marginBottom: 14, ...ein(f, 120, 20, 8) }}>RISIKEN AUS DEN UNTERLAGEN</div>
        {RISIKEN.map((r, i) => {
          const fa = r.farbe === 'rot' ? C.rot : C.gold;
          return (
            <div key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, marginBottom: 14, padding: `${14 * k}px ${20 * k}px`,
              borderRadius: 14, background: 'rgba(255,255,255,0.03)', borderLeft: `5px solid ${fa}`, ...ein(f, 136 + i * 26, 22, 18) }}>
              <span style={{ fontFamily: F.body, fontWeight: 500, fontSize: 25 * k, color: CH.text }}>{r.text}</span>
              <span style={{ fontFamily: F.mono, fontSize: 15 * k, color: CH.leise, whiteSpace: 'nowrap' }}>{r.datei}</span>
            </div>
          );
        })}
      </div>
    </Fenster>
  );
};

// ============ 3 · QUICK-CHECK (16:9 und 9:16) ============
export const QuickCheck: React.FC<{ dauer: number; takt: { score: number; fehlen: number } }> = ({ takt }) => {
  const f = useCurrentFrame(); const { iw, ih, hoch, k } = useInnen();
  const AW = hoch ? iw - 60 : 860; const AX = hoch ? 30 : 40 * k; const AY = hoch ? 210 : 150; const AH = ih - AY - 30;
  const ts = takt.score / FPS, tf = takt.fehlen / FPS;
  const karte = wert(f, takt.score - 4, takt.score + 26, 0, 1);
  return (
    <Fenster>
      <Nutzer text="Mach mir den Quick-Check dazu. Kaufpreis 1.090.000 €, Hausgeld 504 € im Monat, komplett nicht umlagefähig." />
      <Ansicht src="04-quickcheck_auswertung.png" x={AX} y={AY} w={AW} h={AH} a={20}
        punkte={hoch ? [[0, 630], [tf - 0.6, 630], [tf + 0.6, 4180], [tf + 9, 4180]] : [[0, 0], [tf - 0.6, 0], [tf + 0.6, 4180], [tf + 9, 4180]]} />
      <div style={{ position: 'absolute', left: hoch ? 60 : AX + AW + 40, right: hoch ? 60 : 40 * k, top: hoch ? AY + AH - 470 : AY + 10, display: 'flex', flexDirection: 'column', gap: 18 }}>
        <Karte style={{ padding: `${22 * k}px ${28 * k}px`, background: 'rgba(14,12,9,0.97)', border: `1.5px solid ${C.rot}`, opacity: karte, transform: `translateY(${(1 - karte) * 30}px)`, filter: `blur(${(1 - karte) * 8}px)` }}>
          <div style={{ fontFamily: F.mono, fontSize: 17 * k, letterSpacing: 3, color: C.rot }}>ERSTEINSCHÄTZUNG</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 20 * k, marginTop: 8 }}>
            <Dial score={QC.score} p={karte} farbe={C.rot} r={52 * k} />
            <div>
              <div style={{ display: 'inline-block', background: C.rot, color: C.creme, fontFamily: F.mono, fontSize: 18 * k, letterSpacing: 2, padding: '4px 12px', borderRadius: 6 }}>{QC.stufe}</div>
              <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 34 * k, color: C.creme, marginTop: 8 }}>{QC.urteil}</div>
            </div>
          </div>
        </Karte>
        {f >= takt.fehlen - 6 && <Chip lab="CASHFLOW IM MONAT · VOLL FINANZIERT" neu={QC.cashflow} farbe={C.rot} a={takt.fehlen - 6} />}
        {!hoch && f >= takt.fehlen + 30 && <Chip lab="DSCR" neu={`${QC.dscr} · kritisch`} farbe={C.rot} a={takt.fehlen + 30} />}
      </div>
      {/* Zeitmarke zur Ruhe der Fahrt */}
      <div style={{ display: 'none' }}>{ts}</div>
    </Fenster>
  );
};

// ============ 4 · MIETEN JE WOHNUNG ============
export const Mieten: React.FC<{ dauer: number; takt: { annahme: number } }> = ({ takt }) => {
  const f = useCurrentFrame(); const { iw, ih, k } = useInnen();
  const AW = 960, AX = (iw - AW) / 2 - 160, AY = 130, AH = ih - AY - 30;
  const kopf = interpolate(f, [0, 10, takt.annahme - 70, takt.annahme - 56], [0, 1, 1, 0], CL);   // Kopf mit Schnitt, ohne Herkunftszeile
  const liste = interpolate(f, [takt.annahme - 60, takt.annahme - 44], [0, 1], CL);
  const tl = (f - (takt.annahme - 60)) / FPS;
  return (
    <Fenster>
      <Nutzer text="Welche Mieten habe ich im Schnitt?" />
      <Ansicht src="05-mietpotenzial_objekt.png" x={AX} y={AY} w={AW} h={Math.min(AH, 640 * AW / 1520)} punkte={[[0, 0]]} sicht={kopf} />
      {liste > 0 && <Ansicht src="05-mietpotenzial_objekt.png" x={AX} y={AY} w={AW} h={AH} a={-100} sicht={liste}
        punkte={[[0, 1950], [Math.max(0.1, tl), 1950]]} />}
      <div style={{ position: 'absolute', left: AX + AW + 40, right: 40 * k, top: AY, display: 'flex', flexDirection: 'column', gap: 18 }}>
        <Chip lab="IST IM SCHNITT" neu="8,21 €/m²" a={40} />
        <Chip lab="VERMIETET · LEER" neu="7 · 1" a={70} />
        {f >= takt.annahme - 4 && (
          <Karte style={{ padding: `${16 * k}px ${22 * k}px`, borderRadius: 20, background: 'rgba(14,12,9,0.97)', border: `1.5px dashed ${C.gold}`, ...ein(f, takt.annahme - 4, 22, 20) }}>
            <span style={{ fontFamily: F.mono, fontSize: 16 * k, color: C.obsidian, background: C.gold, borderRadius: 6, padding: '2px 8px' }}>ANNAHME</span>
            <div style={{ fontFamily: F.body, fontSize: 21 * k, color: CH.text, marginTop: 10, lineHeight: 1.4 }}>Datum der letzten Erhöhung fehlt. DealPilot sagt offen, was es annimmt.</div>
          </Karte>
        )}
      </div>
    </Fenster>
  );
};

// ============ 5 · NEU RECHNEN ============
export const NeuRechnen: React.FC<{ dauer: number; takt: { miete: number; score: number; gespeichert: number } }> = ({ takt }) => {
  const f = useCurrentFrame(); const { ih, k } = useInnen();
  const AW = 860, AX = 40 * k, AY = 130, AH = ih - AY - 30;
  return (
    <Fenster>
      <Nutzer text="Ja, rechne mit der leeren Wohnung neu." />
      <Ansicht src="06-quickcheck_auswertung.png" x={AX} y={AY} w={AW} h={AH} punkte={[[0, 0]]} />
      <div style={{ position: 'absolute', left: AX + AW + 40, right: 40 * k, top: AY, display: 'flex', flexDirection: 'column', gap: 20 }}>
        <Chip lab="MIETE IM MONAT" alt="3.660 €" neu="4.260 €" a={takt.miete - 6} />
        <Chip lab="CASHFLOW IM MONAT" alt={QC.cashflow} neu={QC.cashflow2} a={takt.miete + 24} />
        <Chip lab="SCORE" alt={String(QC.score)} neu={`${QC.score2} · KRITISCH`} farbe={C.rot} a={takt.score - 6} />
        <div style={{ fontFamily: F.mono, fontSize: 16 * k, color: CH.leise, letterSpacing: 2, marginTop: 6, ...ein(f, takt.gespeichert - 6, 20, 10) }}>NICHTS GESPEICHERT</div>
      </div>
    </Fenster>
  );
};

// ============ 6 · POTENZIAL (animierte Balken, Achse ab 3.000 €) ============
export const Potenzial: React.FC<{ dauer: number; takt: { bestand: number; leer: number; zusammen: number } }> = ({ dauer, takt }) => {
  const f = useCurrentFrame(); const { W, H, k } = useMass();
  const BX = 360, BW = W - 720, NULL = 3000, MAX = 4500;
  const x = (v: number) => ((v - NULL) / (MAX - NULL)) * BW;
  const zeile = (y: number, a: number, lab: string, teile: { von: number; bis: number; farbe: string; a: number }[], wert_: string, plus?: string, plusFarbe = C.gold) => (
    <div style={{ position: 'absolute', left: BX, top: y, width: BW + 300, ...ein(f, a, 24, 20) }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', width: BW, alignItems: 'baseline', marginBottom: 12 }}>
        <span style={{ fontFamily: F.body, fontWeight: 500, fontSize: 30 * k, color: C.grau }}>{lab}</span>
        <span style={{ fontFamily: F.display, fontWeight: 700, fontSize: 46 * k, color: C.creme }}>{wert_} {plus && <span style={{ fontSize: 32 * k, color: plusFarbe }}>{plus}</span>}</span>
      </div>
      <div style={{ position: 'relative', width: BW, height: 34 * k, borderRadius: 10, background: 'rgba(255,255,255,0.06)', overflow: 'hidden' }}>
        {teile.map((t, i) => {
          const p = wert(f, t.a, t.a + 30, 0, 1);
          return <div key={i} style={{ position: 'absolute', left: x(t.von), top: 0, height: '100%', width: (x(t.bis) - x(t.von)) * p, background: t.farbe }} />;
        })}
      </div>
    </div>
  );
  const sum = wert(f, takt.zusammen - 6, takt.zusammen + 20, 0, 1);
  return (
    <Grund licht={[50, 30]}>
      <Kicker text="MIETPOTENZIAL IM MONAT" top={70} />
      <div style={{ position: 'absolute', top: 150, width: W, textAlign: 'center', fontFamily: F.display, fontWeight: 700, fontSize: 64 * k, letterSpacing: '-0.03em', color: C.creme, ...ein(f, 4, 26, 20) }}>
        Bestand und leere Wohnung, <Glanz f={f} dauer={dauer}>sauber getrennt.</Glanz>
      </div>
      {zeile(300, 20, 'Ist heute, 7 vermietete Wohnungen', [{ von: NULL, bis: MP.ist, farbe: C.grau, a: 26 }], euro(MP.ist))}
      {zeile(430, takt.bestand - 8, 'Bestand in 3 Jahren', [{ von: NULL, bis: MP.ist, farbe: C.grau, a: takt.bestand - 8 }, { von: MP.ist, bis: MP.bestand, farbe: C.goldHell, a: takt.bestand + 10 }], euro(MP.bestand), '+63 €')}
      {zeile(560, takt.leer - 8, 'Mit Neuvermietung der leeren Wohnung', [{ von: NULL, bis: MP.ist, farbe: C.grau, a: takt.leer - 8 }, { von: MP.ist, bis: MP.bestand, farbe: C.goldHell, a: takt.leer }, { von: MP.bestand, bis: MP.zusammen, farbe: C.gruen, a: takt.leer + 14 }], euro(MP.zusammen), '+600 € leer', C.gruen)}
      <div style={{ position: 'absolute', left: BX, top: 700, width: BW, display: 'flex', gap: 30 * k, fontFamily: F.mono, fontSize: 17 * k, color: C.grau, letterSpacing: 2, ...ein(f, 40, 20, 8) }}>
        <span><span style={{ color: C.grau }}>■</span> IST</span><span><span style={{ color: C.goldHell }}>■</span> BESTAND, KAPPUNG UND OBERWERT</span><span><span style={{ color: C.gruen }}>■</span> LEERE WOHNUNG 72 M², 8,34 €/M²</span>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 770, display: 'flex', justifyContent: 'center', opacity: sum, transform: `scale(${0.96 + 0.04 * sum})` }}>
        <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 40 * k, color: C.creme, background: 'rgba(63,165,108,0.12)', border: `1.5px solid ${C.gruen}`, borderRadius: 60, padding: `${10 * k}px ${34 * k}px` }}>
          Zusammen <span style={{ color: C.gruen }}>{euro(MP.zusammen)}</span> statt {euro(MP.ist)} im Monat
        </div>
      </div>
      <div style={{ position: 'absolute', left: BX, top: 270, fontFamily: F.mono, fontSize: 14 * k, color: C.grauDunkel }}>{''}</div>
      <div style={{ display: 'none' }}>{H}</div>
    </Grund>
  );
};

// ============ 7 · PROTOKOLLE: Zeitstrahl der Sonderumlagen ============
export const Protokoll: React.FC<{ dauer: number; takt: { ruecklage: number; neu: number; raten: number } }> = ({ dauer, takt }) => {
  const f = useCurrentFrame(); const { W, k } = useMass();
  const L = 220, R = W - 220, Y = 470;
  // Zeitachse Jan 2026 bis Dez 2027
  const xm = (jahr: number, monat: number) => L + (((jahr - 2026) * 12 + (monat - 1)) / 23) * (R - L);
  const achse = wert(f, 6, 50, 0, 1, weich);
  const heute = xm(2026, 12);
  const punkt = (x: number, a: number, farbe: string, oben: React.ReactNode, unten: React.ReactNode, hohl = false, bw = 380) => (
    <>
      <div style={{ position: 'absolute', left: x - 13, top: Y - 13, width: 26, height: 26, borderRadius: 13, background: hohl ? C.obsidian : farbe, border: `3px solid ${farbe}`, ...ein(f, a, 18, 0) }} />
      <div style={{ position: 'absolute', left: x - bw / 2, width: bw, top: Y - 210, height: 180, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', alignItems: 'center', textAlign: 'center', ...ein(f, a + 4, 22, 16) }}>{oben}</div>
      <div style={{ position: 'absolute', left: x - bw / 2, width: bw, top: Y + 34, textAlign: 'center', ...ein(f, a + 8, 22, 16) }}>{unten}</div>
    </>
  );
  const klein = (t: string, farbe = C.grau) => <div style={{ fontFamily: F.mono, fontSize: 18 * k, letterSpacing: 2, color: farbe }}>{t}</div>;
  const gross = (t: string, farbe = C.creme) => <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 44 * k, color: farbe, lineHeight: 1.1 }}>{t}</div>;
  const text = (t: string) => <div style={{ fontFamily: F.body, fontSize: 23 * k, color: C.grau, marginTop: 6, lineHeight: 1.35 }}>{t}</div>;
  const strich = wert(f, takt.raten, takt.raten + 40, 0, 1, weich);
  return (
    <Grund licht={[50, 35]}>
      <Kicker text="AUS DEN PROTOKOLLEN DER EIGENTÜMER" top={70} />
      <div style={{ position: 'absolute', left: L, top: Y - 2, width: (R - L) * achse, height: 4, background: 'rgba(255,255,255,0.16)', borderRadius: 2 }} />
      <div style={{ position: 'absolute', left: xm(2027, 3), top: Y - 3, width: (xm(2027, 9) - xm(2027, 3)) * strich, height: 6, background: C.rot, borderRadius: 3 }} />
      {[2026, 2027].map((j) => <div key={j} style={{ position: 'absolute', left: xm(j, 1) - 60, width: 120, textAlign: 'center', top: Y + 230, fontFamily: F.mono, fontSize: 20 * k, color: C.grauDunkel, opacity: achse }}>{j}</div>)}
      <div style={{ position: 'absolute', left: heute - 1, top: Y - 60, width: 2, height: 120, background: C.goldHell, opacity: wert(f, 30, 50, 0, 1) }} />
      <div style={{ position: 'absolute', left: heute - 80, width: 160, top: Y - 92, textAlign: 'center', fontFamily: F.mono, fontSize: 16 * k, letterSpacing: 3, color: C.goldHell, opacity: wert(f, 30, 50, 0, 1) }}>HEUTE</div>
      {punkt(xm(2026, 3), 20, C.grau,
        <>{klein('01.03.2026 · FLACHDACH')}{gross('42.000 €', C.grau)}</>,
        <>{text('Sonderumlage, fällig im März 2026.')}{text('Liegt hinter dir.')}<div style={{ fontFamily: F.mono, fontSize: 17 * k, color: C.gruen, marginTop: 8 }}>✓ VERGANGEN · DATEI 7, 8, 14</div></>, true)}
      <div style={{ position: 'absolute', left: xm(2026, 3) + 170, top: Y + 40, width: 260, padding: `${14 * k}px ${22 * k}px`, borderRadius: 16, background: 'rgba(201,168,76,0.08)', borderLeft: `4px solid ${C.gold}`, ...ein(f, takt.ruecklage, 22, 16) }}>
        {klein('RÜCKLAGE DANACH · DATEI 14', C.gold)}{gross('5.060 €', C.goldHell)}{text('Nach der Flachdachsanierung.')}
      </div>
      {punkt(xm(2027, 3), takt.raten, C.rot, <>{klein('01.03.2027 · RATE 1', C.rot)}{gross('31.700 €')}</>, <>{text('Fassade und Fenster')}</>)}
      {punkt(xm(2027, 9), takt.raten + 20, C.rot, <>{klein('01.09.2027 · RATE 2', C.rot)}{gross('31.700 €')}</>, <>{text('Fassade und Fenster')}</>)}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 150, display: 'flex', justifyContent: 'center', ...ein(f, takt.neu, 26, 20) }}>
        <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 40 * k, color: C.creme, background: 'rgba(184,98,92,0.12)', border: `1.5px solid ${C.rot}`, borderRadius: 60, padding: `${10 * k}px ${34 * k}px` }}>
          Neu beschlossen: Sonderumlage Fassade und Fenster <span style={{ color: '#E58A82' }}>63.400 €</span>
        </div>
      </div>
      <div style={{ display: 'none' }}>{dauer}</div>
    </Grund>
  );
};

// ============ 8 · BAULASTEN (Skizze, nicht maßstäblich), 16:9 und 9:16 ============
export const Baulast: React.FC<{ dauer: number; takt: { zufahrt: number; vereinigung: number; schwer: number; abstand: number } }> = ({ takt }) => {
  const f = useCurrentFrame(); const { W, H, hoch, k } = useMass();
  // Skizze: Flurstück 345 mit Haus, Streifen 4,50 m, Nachbarflurstück 346 (Vereinigung)
  const SX = hoch ? 90 : 160, SY = hoch ? 340 : 190, SW = hoch ? W - 180 : 820, SH = hoch ? 520 : 560;
  const g = wert(f, 4, 36, 0, 1);
  const streifen = wert(f, takt.zufahrt, takt.zufahrt + 30, 0, 1, weich);
  const verein = wert(f, takt.vereinigung, takt.vereinigung + 30, 0, 1);
  const flW = SW * 0.62;
  const karte = (a: number, farbe: string, pille: string, titel: string, unter: string) => (
    <div style={{ display: 'flex', gap: 18 * k, alignItems: 'flex-start', padding: `${14 * k}px ${20 * k}px`, borderRadius: 16, background: 'rgba(255,255,255,0.03)', borderLeft: `5px solid ${farbe}`, ...ein(f, a, 22, 18) }}>
      <span style={{ fontFamily: F.mono, fontSize: 15 * k, letterSpacing: 2, color: farbe === C.grau ? C.obsidian : C.creme, background: farbe, borderRadius: 6, padding: '3px 10px', whiteSpace: 'nowrap', marginTop: 4 }}>{pille}</span>
      <div>
        <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 30 * k, color: C.creme, lineHeight: 1.15 }}>{titel}</div>
        <div style={{ fontFamily: F.body, fontSize: 21 * k, color: C.grau, marginTop: 4 }}>{unter}</div>
      </div>
    </div>
  );
  return (
    <Grund licht={[40, 35]}>
      <Kicker text="BAULASTENAUSKUNFT · DATEI 9" top={hoch ? 200 : 60} />
      <div style={{ position: 'absolute', left: SX, top: SY, width: SW, height: SH, opacity: g, transform: `scale(${0.97 + 0.03 * g})` }}>
        {/* Flurstück 345 */}
        <div style={{ position: 'absolute', left: 0, top: 0, width: flW, height: SH, border: '2px solid rgba(253,252,250,0.5)', borderRadius: 6 }} />
        <div style={{ position: 'absolute', left: 16, top: 12, fontFamily: F.mono, fontSize: 17 * k, color: C.grau }}>FLURSTÜCK 345</div>
        {/* Haus */}
        <div style={{ position: 'absolute', left: flW * 0.18, top: SH * 0.16, width: flW * 0.62, height: SH * 0.46, background: 'rgba(201,168,76,0.14)', border: `2px solid ${C.gold}`, borderRadius: 4,
          display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: F.display, fontWeight: 700, fontSize: 28 * k, color: C.goldHell }}>MFH · 8 WE</div>
        {/* Streifen 4,50 m quer über das Grundstück, Südseite */}
        <div style={{ position: 'absolute', left: 0, top: SH * 0.72, width: flW * streifen, height: SH * 0.14, background: 'repeating-linear-gradient(135deg, rgba(216,86,76,0.55) 0 14px, rgba(216,86,76,0.25) 14px 28px)', border: streifen > 0 ? `2px solid ${C.rot}` : 'none' }} />
        <div style={{ position: 'absolute', left: 14, top: SH * 0.87 + 6, fontFamily: F.mono, fontSize: 16 * k, color: '#E58A82', opacity: streifen }}>ZUFAHRT, WEG, LEITUNGEN · 4,50 M</div>
        {/* Nachbarflurstück 346 */}
        <div style={{ position: 'absolute', left: flW + 14, top: 0, width: SW - flW - 14, height: SH, border: '2px dashed rgba(253,252,250,0.3)', borderRadius: 6 }} />
        <div style={{ position: 'absolute', left: flW + 28, top: 12, fontFamily: F.mono, fontSize: 17 * k, color: C.grau }}>346</div>
        <div style={{ position: 'absolute', left: -10, top: -10, width: SW + 20, height: SH + 20, border: `3px solid ${C.rot}`, borderRadius: 12, opacity: verein, boxShadow: `0 0 ${30 * verein}px rgba(216,86,76,0.35)` }} />
        <div style={{ position: 'absolute', left: 0, right: 0, top: -54, textAlign: 'center', fontFamily: F.mono, fontSize: 16 * k, color: '#E58A82', opacity: verein }}>VEREINIGUNGSBAULAST 345 UND 346</div>
        <div style={{ position: 'absolute', right: 0, bottom: -34, fontFamily: F.mono, fontSize: 14 * k, color: C.grauDunkel }}>SKIZZE, NICHT MASSSTÄBLICH</div>
      </div>
      <div style={{ position: 'absolute', left: hoch ? 60 : SX + SW + 70, right: hoch ? 60 : 110, top: hoch ? SY + SH + 46 : SY, display: 'flex', flexDirection: 'column', gap: 16 * k }}>
        {karte(takt.zufahrt, C.rot, 'SCHWER', 'Zufahrts-, Wege- und Leitungsbaulast', '4,50 m Streifen für das Hinterliegergrundstück')}
        {karte(takt.vereinigung, C.rot, 'SCHWER', 'Vereinigungsbaulast', 'Mit Flurstück 346, Erweiterung nur mit Änderungen dort')}
        {karte(takt.abstand, C.gold, 'MITTEL', 'Abstandsflächenbaulast', 'Abstandsfläche liegt auf dem Nachbarflurstück')}
        {karte(takt.abstand + 24, C.grau, 'HINWEIS', 'Stellplatzbaulast', 'Zugunsten dieses Grundstücks')}
      </div>
      <div style={{ display: 'none' }}>{H}{takt.schwer}</div>
    </Grund>
  );
};

// ============ 9 · ÜBERNAHME (nur Rückfrage) ============
export const Uebernahme: React.FC<{ dauer: number }> = () => {
  const f = useCurrentFrame(); const { iw, k } = useInnen();
  return (
    <Fenster>
      <Nutzer text="Übernimm den Quick-Check als Objekt." />
      <Antwort top={120} a={20}><span style={{ fontWeight: 500 }}>Soll ich das so in DealPilot ausführen: Quick-Check als Objekt anlegen?</span></Antwort>
      <div style={{ position: 'absolute', left: 40 * k, width: iw - 80 * k, top: 190, border: `2px dashed ${C.gold}`, borderRadius: 20, padding: `${18 * k}px ${26 * k}px`, ...ein(f, 36, 24, 14) }}>
        <div style={{ fontFamily: F.mono, fontSize: 16 * k, color: C.gold, letterSpacing: 3, marginBottom: 8 }}>VORSCHAU · NEUES OBJEKT · NOCH NICHT ANGELEGT</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 60px' }}>
          {FELDER.map(([a, b], i) => (
            <div key={a} style={{ display: 'flex', justifyContent: 'space-between', gap: 16, borderBottom: `1px solid ${CH.linie}`, padding: '9px 0', fontFamily: F.body, fontSize: 24 * k, opacity: wert(f, 50 + i * 6, 62 + i * 6, 0, 1) }}>
              <span style={{ color: CH.leise }}>{a}</span><span style={{ color: CH.text, fontWeight: 500 }}>{b}</span>
            </div>
          ))}
        </div>
      </div>
      <div style={{ position: 'absolute', left: 40 * k, top: 540, display: 'flex', gap: 18, ...ein(f, 120, 22, 12) }}>
        <span style={{ background: RUNWAY, color: C.obsidian, borderRadius: 12, padding: '10px 28px', fontFamily: F.display, fontWeight: 700, fontSize: 26 * k }}>Ja, anlegen</span>
        <span style={{ border: `1px solid rgba(253,252,250,0.3)`, color: CH.text, borderRadius: 12, padding: '10px 28px', fontFamily: F.body, fontSize: 24 * k }}>Angaben ändern</span>
      </div>
      <div style={{ position: 'absolute', left: 40 * k, top: 620, fontFamily: F.mono, fontSize: 16 * k, color: CH.leise, letterSpacing: 1, ...ein(f, 150, 22, 8) }}>IM FILM NICHT AUSGEFÜHRT · ERST NACH DEINEM JA LEGT DEALPILOT DAS OBJEKT AN</div>
    </Fenster>
  );
};

// ============ HOOK (9:16): 15 Unterlagen, ein Chat ============
export const Hook: React.FC<{ dauer: number; takt: { chat: number; claude: number } }> = ({ dauer, takt }) => {
  const f = useCurrentFrame(); const { W, k } = useMass();
  return (
    <Grund licht={[50, 32]}>
      <Kamera>
        <div style={{ position: 'absolute', top: 230, width: W, textAlign: 'center' }}>
          <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 130 * k, lineHeight: 1, letterSpacing: '-0.04em', color: C.creme, ...ein(f, 2, 26, 30) }}>15 Unterlagen.</div>
          <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 130 * k, lineHeight: 1.08, letterSpacing: '-0.04em', ...ein(f, takt.chat, 26, 30) }}><Glanz f={f} dauer={dauer}>Ein Chat.</Glanz></div>
        </div>
        <div style={{ position: 'absolute', top: 600, left: 120, right: 120, display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 14 }}>
          {DATEIEN.map(([n, art], i) => (
            <div key={n} style={{ border: '1px solid rgba(201,168,76,0.35)', borderRadius: 12, padding: '10px 12px', background: 'rgba(255,255,255,0.03)', ...ein(f, 8 + i * 3, 18, 20) }}>
              <div style={{ fontFamily: F.mono, fontSize: 20, color: C.gold }}>PDF {n}</div>
              <div style={{ fontFamily: F.body, fontWeight: 500, fontSize: 28, color: C.creme, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{art}</div>
            </div>
          ))}
        </div>
      </Kamera>
    </Grund>
  );
};
