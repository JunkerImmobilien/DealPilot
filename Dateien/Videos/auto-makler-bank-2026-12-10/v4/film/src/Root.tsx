import React from 'react';
import { Composition } from 'remotion';
import { Film, liste, dauerF, FPS } from './Film';

export const Root: React.FC = () => (
  <>
    <Composition id="Lang916" component={Film} defaultProps={{ fassung: 'lang' as const }} durationInFrames={dauerF(liste('lang'))} fps={FPS} width={1080} height={1920} />
    <Composition id="Anzeige916" component={Film} defaultProps={{ fassung: 'anzeige' as const }} durationInFrames={dauerF(liste('anzeige'))} fps={FPS} width={1080} height={1920} />
    <Composition id="Anzeige45" component={Film} defaultProps={{ fassung: 'anzeige' as const }} durationInFrames={dauerF(liste('anzeige'))} fps={FPS} width={1080} height={1350} />
    {/* Marcel 12.12.2026: Kurzfassung bis zum Preisband (Wertspannen), danach direkt das Outro */}
    <Composition id="Preisband916" component={Film} defaultProps={{ fassung: 'preisband' as const }} durationInFrames={dauerF(liste('preisband'))} fps={FPS} width={1080} height={1920} />
    <Composition id="Preisband45" component={Film} defaultProps={{ fassung: 'preisband' as const }} durationInFrames={dauerF(liste('preisband'))} fps={FPS} width={1080} height={1350} />
  </>
);
