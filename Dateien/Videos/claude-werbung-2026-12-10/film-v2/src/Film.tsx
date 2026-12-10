// Zeitplan der beiden Fassungen. Jede Szene: Bauteil, Dauer (s), Sprechtake, Einsatz des Takes (s), Untertitel.
import React from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile } from 'remotion';
import { ladeSchriften } from './theme';
import { Untertitel, Hinweis } from './teile';
import { Vorspann, Abspann, Hook, Verbinden, Handy, Adresse, Unterlagen, Miete, Ziel, Kernsatz } from './szenen';
import { D } from './daten';

type Szene = { id: string; s: number; ton?: string; tonD?: number; ab?: number; text?: string; teil: (dauerF: number) => React.ReactNode; hinweis?: string };
export const FPS = 30;

// Takes (Marcels Stimmklon, Higgsfield text2speech_v2 elevenlabs), Dauer gemessen mit ffprobe, Wortlaut per Transkription geprüft
const T = {
  t0: { d: 1.92, text: 'Wir revolutionieren den Ankauf.' },
  t1: { d: 4.24, text: 'Claude verbindest du in einer Minute mit DealPilot. ChatGPT genauso.' },
  t2: { d: 6.88, text: 'Du bist unterwegs, öffnest die App und sprichst die Adresse ein. Sekunden später sagt dir der Quick-Check, ob sich das Objekt trägt.' },
  t3: { d: 4.96, text: 'Eine Adresse reicht für die Schnelleinschätzung. Auf Wunsch kommt die Marktpreisindikation dazu.' },
  t4: { d: 6.64, text: 'Hast du das Exposé und weitere Unterlagen, lädst du sie einfach hoch. Die Bewertung rechnet dann direkt mit deinen Unterlagen.' },
  t5: { d: 6.80, text: 'Du siehst, was am Ort üblich ist. Die ortsübliche Miete und dein Mietpotenzial, im Bestand und bei Neuvermietung.' },
  t6: { d: 6.56, text: 'So bewertest du schon vor der Besichtigung. Und verhandelst direkt mit dem Zielkaufpreis, den du gleich mitbekommst.' },
  t7: { d: 4.08, text: 'Du sprichst es einfach ein und bekommst direkt eine Bewertung. Mit amtlichen Zahlen.' },
  t8: { d: 5.04, text: 'Erst prüfen, dann boarden. Mehr auf www.dealpilot.immo.' },
  t9: { d: 5.28, text: 'Trägt sich das Haus? Sprich die Adresse ein, und du weißt es in Sekunden.' },
  t10: { d: 3.68, text: 'Mit Zielkaufpreis, Mietpotenzial und amtlichen Zahlen.' },
};
export const setzeDauer = (id: keyof typeof T, d: number) => { T[id].d = d; };

const sz = (id: string, s: number, teil: Szene['teil'], ton?: keyof typeof T, ab = 0.3, untertitel = true, hinweis?: string): Szene =>
  ({ id, s, teil, ton: ton ? ton + '.mp3' : undefined, tonD: ton ? T[ton].d : 0, ab, text: ton && untertitel ? T[ton].text : undefined, hinweis });

export const LANG = (): Szene[] => [
  sz('vorspann', 5.6, (d) => <Vorspann dauer={d} kicker="DEALPILOT IN CLAUDE UND CHATGPT" pille="Ankauf" titel={['Ankauf,', 'neu gedacht.']} unter="Einsprechen, prüfen, verhandeln." />, 't0', 2.0, false),
  sz('verbinden', 5.4, (d) => <Verbinden dauer={d} />, 't1', 0.3),
  sz('handy', 10.6, (d) => <Handy dauer={d} />, 't2', 0.4, true, D.fussnote),
  sz('adresse', 5.8, (d) => <Adresse dauer={d} />, 't3', 0.3),
  sz('unterlagen', 7.4, (d) => <Unterlagen dauer={d} />, 't4', 0.3),
  sz('miete', 7.8, (d) => <Miete dauer={d} />, 't5', 0.4, true, 'Orientierung, keine Rechtsberatung.'),
  sz('ziel', 7.6, (d) => <Ziel dauer={d} />, 't6', 0.4, true, 'Verkehrswert indikativ, kein Gutachten. ' + D.fussnote),
  sz('kernsatz', 4.8, (d) => <Kernsatz dauer={d} />, 't7', 0.3),
  sz('abspann', 7.2, (d) => <Abspann dauer={d} fuss="DEALPILOT IN CLAUDE UND CHATGPT" />, 't8', 1.3, false),
];

export const ANZEIGE = (): Szene[] => [
  sz('hook', 5.9, (d) => <Hook dauer={d} />, 't9', 0.3),
  sz('handy', 9.6, (d) => <Handy dauer={d} />, 't2', 0.3, true, D.fussnote),
  sz('ziel', 5.6, (d) => <Ziel dauer={d} kurz />, 't10', 0.4, true, 'Verkehrswert indikativ, kein Gutachten. ' + D.fussnote),
  sz('abspann', 6.6, (d) => <Abspann dauer={d} fuss="DEALPILOT IN CLAUDE UND CHATGPT" />, 't8', 1.3, false),
];

export const dauerF = (liste: Szene[]) => liste.reduce((s, x) => s + Math.round(x.s * FPS), 0);

export const Film: React.FC<{ fassung: 'lang' | 'anzeige' }> = ({ fassung }) => {
  ladeSchriften();
  const liste = fassung === 'lang' ? LANG() : ANZEIGE();
  let ab = 0;
  return (
    <AbsoluteFill style={{ background: '#050505' }}>
      {liste.map((x) => {
        const d = Math.round(x.s * FPS); const von = ab; ab += d;
        return (
          <Sequence key={x.id + von} from={von} durationInFrames={d} name={x.id}>
            {x.teil(d)}
            {x.ton && <Sequence from={Math.round(x.ab! * FPS)}><Audio src={staticFile(x.ton)} /></Sequence>}
            {x.text && <Untertitel text={x.text} dauer={x.tonD!} ab={Math.round(x.ab! * FPS)} />}
            {x.hinweis && <Hinweis text={x.hinweis} />}
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
