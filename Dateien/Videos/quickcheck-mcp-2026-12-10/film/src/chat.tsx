// Erklärvideo „Quick-Check mit Unterlagen in Claude“ (10.12.2026, Lindenallee 14, Testunterlagen, alles erfunden).
// Der Chat ist NACHGEBAUT (keine Aufnahme von claude.ai). Jede Zahl stammt aus echten Werkzeug-Ergebnissen des Connectors auf
// Staging (Trockenlauf tools/video-mcp-trocken.cjs, ROLLBACK, nichts gespeichert). Die DealPilot-Ansichten sind die echten
// ui://-Seiten, headless im simulierten Host gerendert (ansichten-rendern.mjs). Schreibende Schritte nur als Rückfrage.
import React from 'react';
import { AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame, interpolate, Easing } from 'remotion';
import { C, F, ein, wert, aus, useMass, ladeSchriften } from './theme';
import { Untertitel } from './teile';
import { Vorspann, Abspann } from './szenen';

export const FPS = 30;
const CL = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const CH = { grund: '#262624', bubble: '#3a3936', text: '#ECE9E2', leise: '#A9A49A', linie: '#3d3b37' };

// ---------- Chat-Rahmen ----------
const Rahmen: React.FC<{ children: React.ReactNode; dauer: number }> = ({ children, dauer }) => {
  const f = useCurrentFrame(); const { W, hoch } = useMass();
  return (
    <AbsoluteFill style={{ background: CH.grund, opacity: Math.min(wert(f, 0, 6, 0, 1), aus(f, dauer, 6)) }}>
      <div style={{ height: hoch ? 96 : 64, borderBottom: `1px solid ${CH.linie}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 36px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <span style={{ fontFamily: F.body, fontWeight: 500, fontSize: hoch ? 30 : 24, color: CH.text }}>Claude</span>
          <span style={{ fontFamily: F.mono, fontSize: hoch ? 18 : 15, color: C.gold, border: `1px solid ${C.gold}`, borderRadius: 20, padding: '3px 12px' }}>DealPilot verbunden</span>
        </div>
        {!hoch && <span style={{ fontFamily: F.mono, fontSize: 15, color: CH.leise }}>Oberfläche nachgebaut, Ergebnisse aus DealPilot</span>}
      </div>
      {hoch && <div style={{ position: 'absolute', top: 104, width: W, textAlign: 'center', fontFamily: F.mono, fontSize: 17, color: CH.leise }}>Oberfläche nachgebaut, Ergebnisse aus DealPilot</div>}
      {children}
    </AbsoluteFill>
  );
};
const spalte = (W: number, hoch: boolean) => { const b = hoch ? W - 80 : 1240; return { left: (W - b) / 2, width: b }; };

const Nutzer: React.FC<{ text: string; top: number }> = ({ text, top }) => {
  const f = useCurrentFrame(); const { W, hoch } = useMass(); const s = spalte(W, hoch);
  return (
    <div style={{ position: 'absolute', top, left: s.left, width: s.width, display: 'flex', justifyContent: 'flex-end', ...ein(f, 2, 10, 14) }}>
      <div style={{ maxWidth: s.width * 0.78, background: CH.bubble, color: CH.text, fontFamily: F.body, fontSize: hoch ? 32 : 25, lineHeight: 1.4, padding: hoch ? '18px 26px' : '14px 22px', borderRadius: 18 }}>{text}</div>
    </div>
  );
};
const Antwort: React.FC<{ top: number; a?: number; children: React.ReactNode }> = ({ top, a = 14, children }) => {
  const f = useCurrentFrame(); const { W, hoch } = useMass(); const s = spalte(W, hoch);
  return <div style={{ position: 'absolute', top, left: s.left, width: s.width, color: CH.text, fontFamily: F.body, fontSize: hoch ? 30 : 31, lineHeight: 1.45, ...ein(f, a, 12, 12) }}>{children}</div>;
};

// Echte DealPilot-Ansicht als Bild (2x gerendert, 760 css px breit), scrollt über Stützpunkte [Sekunde, png-y]
const Ansicht: React.FC<{ src: string; top: number; hoehe: number; breite?: number; a?: number; punkte?: [number, number][] }> = ({ src, top, hoehe, breite, a = 18, punkte = [[0, 0]] }) => {
  const f = useCurrentFrame(); const { W, hoch } = useMass(); const s = spalte(W, hoch); const b = breite || s.width;
  const m = b / 1520; const t = f / FPS;
  const xs = punkte.map((p) => p[0]), ys = punkte.map((p) => p[1] * m);
  const y = punkte.length > 1 ? interpolate(t, xs, ys, { ...CL, easing: Easing.inOut(Easing.cubic) }) : ys[0];
  return (
    <div style={{ position: 'absolute', top, left: s.left + (s.width - b) / 2, width: b, height: hoehe, overflow: 'hidden', borderRadius: 14, border: `1px solid ${CH.linie}`, ...ein(f, a, 14, 20) }}>
      <Img src={staticFile(src)} style={{ width: b, transform: `translateY(${-y}px)` }} />
    </div>
  );
};

const Punkt: React.FC<{ farbe?: string; children: React.ReactNode; a: number }> = ({ farbe = C.gold, children, a }) => {
  const f = useCurrentFrame();
  return <div style={{ display: 'flex', gap: 14, marginTop: 10, ...ein(f, a, 10, 10) }}><span style={{ color: farbe, fontWeight: 700 }}>●</span><span>{children}</span></div>;
};
const Klein: React.FC<{ children: React.ReactNode }> = ({ children }) => <span style={{ fontFamily: F.mono, fontSize: '0.62em', color: CH.leise }}> {children}</span>;

// ---------- Szenen ----------
const DATEIEN = ['01 Expose Lindenallee 14.pdf', '02 Mietaufstellung Lindenallee 14.pdf', '03 Grundbuchauszug Blatt 20412.pdf', '04 Teilungserklaerung 2014.pdf',
  '05 Energieausweis und Flurkarte.pdf', '06 Protokoll Eigentuemerversammlung 2024.pdf', '07 Protokoll Eigentuemerversammlung 2025.pdf', '08 Wirtschaftsplan 2026.pdf',
  '09 Baulastenauskunft.pdf', '10 Marktbericht Lindenallee 14.pdf', '11 Mietvertrag WE 1.pdf', '12 Mietvertrag WE 3 (Staffelmiete).pdf', '13 Mietvertrag WE 6 (Indexmiete).pdf',
  '14 Protokoll Eigentuemerversammlung 2026.pdf', '15 Wirtschaftsplan 2027.pdf'];

const Upload: React.FC<{ dauer: number }> = ({ dauer }) => {
  const f = useCurrentFrame(); const { W, hoch } = useMass(); const s = spalte(W, hoch);
  const top = hoch ? 150 : 96;
  return (
    <Rahmen dauer={dauer}>
      <Nutzer top={top} text="Ich habe ein Mehrfamilienhaus angeboten bekommen und will es prüfen. Hier sind die Unterlagen." />
      <Antwort top={top + (hoch ? 190 : 110)}>Ich öffne dir die Hochlade-Ansicht. Wähl dort alle Dateien auf einmal, bis zu 15 PDFs.</Antwort>
      <Ansicht src="ans-hochladen.png" top={top + (hoch ? 330 : 180)} hoehe={hoch ? 300 : 250} breite={hoch ? s.width : 760} a={24} />
      <div style={{ position: 'absolute', top: top + (hoch ? 660 : 450), left: s.left + (hoch ? 0 : (s.width - 1000) / 2), width: hoch ? s.width : 1000, ...ein(f, 60, 12, 10) }}>
        <div style={{ fontFamily: F.mono, fontSize: hoch ? 18 : 17, color: CH.leise, marginBottom: 8 }}>DATEIAUSWAHL (NACHGEBAUT) · 15 DATEIEN</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px 18px' }}>
          {DATEIEN.map((d, i) => (
            <div key={d} style={{ fontFamily: F.body, fontSize: hoch ? 20 : 19, color: CH.text, display: 'flex', gap: 8, opacity: wert(f, 64 + i * 6, 70 + i * 6, 0, 1) }}>
              <span style={{ color: C.gruen }}>✓</span><span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{d}</span>
            </div>
          ))}
        </div>
      </div>
    </Rahmen>
  );
};

const RISIKEN: [string, string, string][] = [
  ['Flachdach: Sonderumlage 42.000 €, beschlossen, fällig 01.03.2026', 'Datei 7', C.rot],
  ['Rücklage nach der Flachdachsanierung nur noch 5.060 €', 'Datei 14', C.rot],
  ['Fassade und Fenster: Sonderumlage 63.400 € für 2027, beschlossen', 'Datei 14', C.rot],
  ['Wohnung 5 steht seit September 2026 leer', 'Datei 2', C.gold],
  ['Leitungsrecht der Stadtwerke im Grundbuch', 'Datei 3', C.gold],
];
const ARTEN = ['Exposé', 'Mieterliste', 'Grundbuchauszug', 'Teilungserklärung', 'Energieausweis', 'WEG-Protokoll ×3', 'Wirtschaftsplan ×2', 'Baulastenauskunft', 'Marktbericht', 'Mietvertrag ×3'];

const Inhalt: React.FC<{ dauer: number }> = ({ dauer }) => {
  const f = useCurrentFrame(); const { hoch } = useMass(); const top = hoch ? 150 : 96;
  return (
    <Rahmen dauer={dauer}>
      <Nutzer top={top} text="Fertig hochgeladen. Was steht drin?" />
      <Antwort top={top + (hoch ? 120 : 90)}>
        <div>Alle 15 Dateien sind gelesen und zugeordnet:</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 12 }}>
          {ARTEN.map((a, i) => <span key={a} style={{ fontFamily: F.mono, fontSize: hoch ? 20 : 21, color: C.goldHell, border: `1px solid ${C.gold}`, borderRadius: 8, padding: '4px 12px', opacity: wert(f, 24 + i * 4, 30 + i * 4, 0, 1) }}>{a}</span>)}
        </div>
        <div style={{ marginTop: 26, ...ein(f, 80, 12, 10) }}>Was mir in den Unterlagen auffällt:</div>
        {RISIKEN.map((r, i) => <Punkt key={i} farbe={r[2]} a={92 + i * 22}>{r[0]}<Klein>{r[1]}</Klein></Punkt>)}
      </Antwort>
    </Rahmen>
  );
};

const QuickCheck: React.FC<{ dauer: number; kurz?: boolean }> = ({ dauer, kurz }) => {
  const { hoch, H } = useMass(); const top = hoch ? 150 : 96;
  const oben = top + (hoch ? 200 : 110);
  return (
    <Rahmen dauer={dauer}>
      <Nutzer top={top} text="Mach mir den Quick-Check dazu. Kaufpreis 1.090.000 €, Hausgeld 504 € im Monat, komplett nicht umlagefähig." />
      <Ansicht src="ans-qc1.png" top={oben} hoehe={H - oben - (hoch ? 430 : 150)} a={14}
        punkte={kurz ? [[0, 0], [15.2, 0], [16.8, 2260], [18.4, 2260]] : [[0, 0], [11.5, 0], [13, 560], [16.2, 560], [17.6, 2260], [19, 2260]]} />
    </Rahmen>
  );
};

const Mieten: React.FC<{ dauer: number }> = ({ dauer }) => {
  const { hoch, H } = useMass(); const top = hoch ? 150 : 96; const oben = top + (hoch ? 130 : 90);
  return (
    <Rahmen dauer={dauer}>
      <Nutzer top={top} text="Welche Mieten habe ich im Schnitt?" />
      <Ansicht src="ans-miete.png" top={oben} hoehe={H - oben - (hoch ? 430 : 150)} a={14} punkte={[[0, 0], [5, 0], [7.5, 1820], [10.5, 1820], [12.5, 2900], [14, 2900]]} />
    </Rahmen>
  );
};

const Chip: React.FC<{ lab: string; alt: string; neu: string; a: number; gut?: boolean }> = ({ lab, alt, neu, a }) => {
  const f = useCurrentFrame(); const { hoch } = useMass();
  return (
    <div style={{ background: 'rgba(5,5,5,0.9)', border: `1.5px solid ${C.gold}`, borderRadius: 14, padding: hoch ? '14px 20px' : '10px 18px', ...ein(f, a, 12, 16) }}>
      <div style={{ fontFamily: F.mono, fontSize: hoch ? 17 : 14, color: C.gold, letterSpacing: 2 }}>{lab}</div>
      <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: hoch ? 34 : 30, color: C.creme }}>{alt} <span style={{ color: C.gold }}>→</span> <span style={{ color: C.goldHell }}>{neu}</span></div>
    </div>
  );
};
const NeuRechnen: React.FC<{ dauer: number }> = ({ dauer }) => {
  const { hoch, H, W } = useMass(); const top = hoch ? 150 : 96; const oben = top + (hoch ? 130 : 90); const s = spalte(W, hoch);
  return (
    <Rahmen dauer={dauer}>
      <Nutzer top={top} text="Ja, rechne mit der leeren Wohnung neu." />
      <Ansicht src="ans-qc2.png" top={oben} hoehe={H - oben - (hoch ? 430 : 150)} a={12} />
      <div style={{ position: 'absolute', left: s.left + 20, right: W - s.left - s.width + 20, top: hoch ? H - 700 : oben + 470, display: 'flex', flexWrap: 'wrap', gap: 14, justifyContent: 'center' }}>
        <Chip lab="MIETE IM MONAT" alt="3.660 €" neu="4.260 €" a={60} />
        <Chip lab="CASHFLOW IM MONAT" alt="−2.503 €" neu="−1.915 €" a={90} />
        <Chip lab="SCORE" alt="23" neu="25 · KRITISCH" a={120} />
      </div>
    </Rahmen>
  );
};

const Zeile: React.FC<{ z: string[]; a: number; fett?: boolean }> = ({ z, a, fett }) => {
  const f = useCurrentFrame();
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '2.2fr 1fr 1fr 1fr', padding: '10px 0', borderTop: `1px solid ${CH.linie}`, fontWeight: fett ? 700 : 500, ...ein(f, a, 10, 8) }}>
      {z.map((x, i) => <span key={i} style={{ textAlign: i ? 'right' : 'left', color: i === 3 ? C.gruen : CH.text }}>{x}</span>)}
    </div>
  );
};
const Potenzial: React.FC<{ dauer: number }> = ({ dauer }) => {
  const { hoch } = useMass(); const top = hoch ? 150 : 96;
  return (
    <Rahmen dauer={dauer}>
      <Nutzer top={top} text="Wie viel Mietpotenzial steckt drin, und woher kommt es?" />
      <Antwort top={top + (hoch ? 190 : 100)}>
        <div>Mietpotenzial im Monat, getrennt nach Bestand und leerer Wohnung:</div>
        <div style={{ marginTop: 14, fontSize: '0.95em' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '2.2fr 1fr 1fr 1fr', fontFamily: F.mono, fontSize: '0.62em', color: CH.leise, letterSpacing: 1 }}>
            <span>TEIL</span><span style={{ textAlign: 'right' }}>HEUTE</span><span style={{ textAlign: 'right' }}>IN 3 JAHREN</span><span style={{ textAlign: 'right' }}>PLUS</span></div>
          <Zeile z={['Bestand, 7 vermietete Wohnungen', '3.660 €', '3.723 €', '+63 €']} a={30} />
          <Zeile z={['Neuvermietung leer, Wohnung 5 (8,34 €/m²)', '0 €', '600 €', '+600 €']} a={60} />
          <Zeile z={['Zusammen', '3.660 €', '4.323 €', '+663 €']} a={90} fett />
        </div>
        <Punkt a={150}>Der größte Teil kommt aus der leeren Wohnung.</Punkt>
        <Punkt a={190}>Im Bestand bleibt wenig: drei Wohnungen liegen schon am Oberwert, Wohnung 3 und 6 haben Staffel- bzw. Indexmiete.</Punkt>
      </Antwort>
    </Rahmen>
  );
};

const Weg: React.FC<{ dauer: number }> = ({ dauer }) => {
  const { hoch } = useMass(); const top = hoch ? 150 : 96;
  return (
    <Rahmen dauer={dauer}>
      <Nutzer top={top} text="Was steht in den Protokollen der Eigentümerversammlungen?" />
      <Antwort top={top + (hoch ? 190 : 100)}>
        <div>Aus den drei Protokollen und den Wirtschaftsplänen:</div>
        <Punkt a={40} farbe={C.rot}>Flachdach: Sonderumlage 42.000 € beschlossen, fällig 01.03.2026.<Klein>Datei 7, 8, 14</Klein></Punkt>
        <Punkt a={150} farbe={C.rot}>Nach der Sanierung beträgt die Rücklage nur noch 5.060 €, deutlich unter der empfohlenen Mindestreserve.<Klein>Datei 14</Klein></Punkt>
        <Punkt a={290} farbe={C.rot}>Fassade und Fenster: Sonderumlage 63.400 € für 2027, beschlossen.<Klein>Datei 14, 15</Klein></Punkt>
        <Punkt a={420} farbe={C.gold}>Die jährliche Zuführung zur Rücklage stieg auf 9.600 €.<Klein>Datei 7</Klein></Punkt>
      </Antwort>
    </Rahmen>
  );
};

const FELDER: [string, string][] = [['Kaufpreis', '1.090.000 €'], ['Nettokaltmiete', '4.260,48 € im Monat'], ['Wohnfläche', '518 m²'], ['Objektart · Baujahr', 'MFH · 1996'],
  ['Nicht umlagefähig', '6.048 € im Jahr'], ['Grundstück', '1.150 m² (Datei 1)'], ['Einheiten', '8 (Datei 1)'], ['Energieausweis', 'Klasse D, Erdgas (Datei 5)'], ['WEG-Rücklage', '9.600 € im Jahr (Datei 15)']];
const Uebernahme: React.FC<{ dauer: number }> = ({ dauer }) => {
  const f = useCurrentFrame(); const { hoch } = useMass(); const top = hoch ? 150 : 96;
  return (
    <Rahmen dauer={dauer}>
      <Nutzer top={top} text="Übernimm den Quick-Check als Objekt." />
      <Antwort top={top + (hoch ? 120 : 90)}>
        <div style={{ fontWeight: 700 }}>Soll ich das so in DealPilot ausführen: Quick-Check als Objekt anlegen?</div>
        <div style={{ position: 'relative', marginTop: 16, border: `2px dashed ${C.gold}`, borderRadius: 16, padding: hoch ? '18px 22px' : '14px 22px', ...ein(f, 30, 12, 10) }}>
          <div style={{ fontFamily: F.mono, fontSize: '0.6em', color: C.gold, letterSpacing: 2, marginBottom: 6 }}>VORSCHAU · NEUES OBJEKT · NOCH NICHT ANGELEGT</div>
          <div style={{ display: 'grid', gridTemplateColumns: hoch ? '1fr' : '1fr 1fr', gap: '2px 40px', fontSize: '0.86em' }}>
            {FELDER.map((x, i) => <div key={x[0]} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, borderBottom: `1px solid ${CH.linie}`, padding: '5px 0', opacity: wert(f, 40 + i * 6, 46 + i * 6, 0, 1) }}>
              <span style={{ color: CH.leise }}>{x[0]}</span><span>{x[1]}</span></div>)}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 16, marginTop: 18, ...ein(f, 120, 12, 10) }}>
          <span style={{ background: C.gold, color: C.obsidian, borderRadius: 10, padding: '8px 22px', fontWeight: 700 }}>Ja, anlegen</span>
          <span style={{ border: `1px solid ${CH.linie}`, borderRadius: 10, padding: '8px 22px' }}>Angaben ändern</span>
        </div>
        <div style={{ marginTop: 14, fontFamily: F.mono, fontSize: '0.6em', color: CH.leise, ...ein(f, 150, 12, 6) }}>Im Film nicht ausgeführt. Erst nach deinem Ja legt DealPilot das Objekt an.</div>
      </Antwort>
    </Rahmen>
  );
};

const Hook: React.FC<{ dauer: number }> = ({ dauer }) => {
  const f = useCurrentFrame(); const { hoch, W } = useMass(); const s = spalte(W, hoch);
  return (
    <Rahmen dauer={dauer}>
      <Nutzer top={hoch ? 170 : 110} text="Hier sind die Unterlagen. Prüf mir das Haus." />
      <div style={{ position: 'absolute', top: hoch ? 340 : 220, left: s.left, width: s.width }}>
        {DATEIEN.map((d, i) => (
          <div key={d} style={{ fontFamily: F.body, fontSize: hoch ? 26 : 20, color: CH.text, display: 'flex', gap: 12, padding: '5px 0', opacity: wert(f, 8 + i * 5, 14 + i * 5, 0, 1) }}>
            <span style={{ color: C.gruen }}>✓</span><span>{d}</span>
          </div>
        ))}
      </div>
    </Rahmen>
  );
};

// ---------- Ablauf ----------
type Szene = { id: string; s: number; teil: (d: number) => React.ReactNode; ton?: string; ab: number; text?: string };
export const T = {
  b0: { d: 3.52, text: 'Quick-Check mit Unterlagen. Direkt im Chat mit Claude.' },
  b1: { d: 8.72, text: 'Ein Mehrfamilienhaus in Herford, acht Wohnungen, fünfzehn Unterlagen. Claude legt dir einen Upload-Link an, und du lädst alles auf einmal hoch.' },
  b2: { d: 11.12, text: 'Jede Datei liest DealPilot und ordnet sie zu: Exposé, Mieterliste, Grundbuch, Protokolle, Wirtschaftspläne. Die Risiken stehen gleich dabei, mit der Datei, aus der sie kommen.' },
  b3: { d: 16.96, text: 'Dann der Quick-Check. Kaufpreis 1.090.000 Euro, Hausgeld 504 Euro im Monat, nichts davon umlagefähig. Das Ergebnis ist deutlich: Score 23, kritisch. Voll finanziert fehlen jeden Monat rund 2.500 Euro.' },
  b4: { d: 12.48, text: 'Die Mieterliste ist gelesen. Im Schnitt 8,21 Euro je Quadratmeter, über sieben vermietete Wohnungen. Wohnung 5 steht leer. Wo das Datum der letzten Erhöhung fehlt, steht die Annahme offen dabei.' },
  b5: { d: 10.8, text: 'Du sagst Ja, und DealPilot rechnet mit der leeren Wohnung neu. Die Miete steigt auf 4.260 Euro im Monat, der Score auf 25. Gespeichert wird dabei nichts.' },
  b6: { d: 10.32, text: 'Das Mietpotenzial steckt fast ganz in der leeren Wohnung. Im Bestand bleibt wenig: drei Wohnungen liegen schon am Oberwert, zwei haben eine Staffel- oder Indexmiete.' },
  b7: { d: 19.28, text: 'Aus den Protokollen der Eigentümer: Für das Flachdach gibt es eine Sonderumlage von 42.000 Euro. Danach bleiben nur 5.060 Euro Rücklage. Und für Fassade und Fenster ist die nächste schon beschlossen: 63.400 Euro, fällig 2027.' },
  b8: { d: 9.92, text: 'Zum Schluss: Übernimm den Quick-Check als Objekt. Claude fragt erst nach und zeigt dir, was aus den Unterlagen mitkommt. Erst nach deinem Ja legt DealPilot das Objekt an.' },
  b9: { d: 4.32, text: 'Fünfzehn Unterlagen, ein Chat. Claude prüft das Haus mit DealPilot.' },
  b10: { d: 7.44, text: 'Claude rechnet den Quick-Check mit deinen Unterlagen. DealPilot. Jetzt auf www.dealpilot.immo.' },
  abspann: { d: 6.59, text: '' },
};
const sz = (id: string, s: number, teil: Szene['teil'], ton?: keyof typeof T, ab = 0.8, ut = true): Szene =>
  ({ id, s, teil, ton: ton ? ton + '.mp3' : undefined, ab, text: ton && ut ? T[ton].text : undefined });
const FUSS = 'VIDEO QUICK-CHECK MIT UNTERLAGEN IN CLAUDE';

export const LANG = (): Szene[] => [
  sz('vorspann', 6.5, (d) => <Vorspann dauer={d} kicker="SO FUNKTIONIERT DEALPILOT" pille="Quick-Check" titel={['Quick-Check', 'mit Unterlagen']} unter="Vom Exposé bis zur Rückfrage. Alles im Chat." />, 'b0', 1.6, false),
  sz('upload', 10.5, (d) => <Upload dauer={d} />, 'b1'),
  sz('inhalt', 12.8, (d) => <Inhalt dauer={d} />, 'b2'),
  sz('quickcheck', 18.6, (d) => <QuickCheck dauer={d} />, 'b3'),
  sz('mieten', 14.0, (d) => <Mieten dauer={d} />, 'b4'),
  sz('neu', 12.4, (d) => <NeuRechnen dauer={d} />, 'b5'),
  sz('potenzial', 11.8, (d) => <Potenzial dauer={d} />, 'b6'),
  sz('weg', 20.8, (d) => <Weg dauer={d} />, 'b7'),
  sz('uebernahme', 12.6, (d) => <Uebernahme dauer={d} />, 'b8'),
  sz('abspann', 7.2, (d) => <Abspann dauer={d} fuss={FUSS} />, 'abspann', 0.3, false),
];
export const KURZ = (): Szene[] => [
  sz('hook', 5.4, (d) => <Hook dauer={d} />, 'b9', 0.5),
  sz('quickcheck', 18.4, (d) => <QuickCheck dauer={d} kurz />, 'b3', 0.6),
  sz('neu', 12.0, (d) => <NeuRechnen dauer={d} />, 'b5', 0.6),
  sz('abspann', 8.6, (d) => <Abspann dauer={d} fuss={FUSS} />, 'b10', 0.6),
];
export const dauerF = (l: Szene[]) => l.reduce((s, x) => s + Math.round(x.s * FPS), 0);

export const Film: React.FC<{ fassung: 'lang' | 'kurz' }> = ({ fassung }) => {
  ladeSchriften();
  const liste = fassung === 'lang' ? LANG() : KURZ();
  let ab = 0;
  return (
    <AbsoluteFill style={{ background: '#050505' }}>
      {liste.map((x) => {
        const d = Math.round(x.s * FPS); const von = ab; ab += d;
        return (
          <Sequence key={x.id + von} from={von} durationInFrames={d} name={x.id}>
            {x.teil(d)}
            {x.ton && <Sequence from={Math.round(x.ab * FPS)}><Audio src={staticFile(x.ton)} /></Sequence>}
            {x.text && <Untertitel text={x.text} dauer={T[x.ton!.replace('.mp3', '') as keyof typeof T].d} ab={Math.round(x.ab * FPS)} />}
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
