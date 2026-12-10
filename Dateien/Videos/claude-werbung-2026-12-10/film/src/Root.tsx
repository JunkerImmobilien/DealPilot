import React from 'react';
import { Composition } from 'remotion';
import { Film, LANG, ANZEIGE, dauerF, FPS } from './Film';

export const Root: React.FC = () => (
  <>
    <Composition id="Lang916" component={Film} defaultProps={{ fassung: 'lang' as const }} durationInFrames={dauerF(LANG())} fps={FPS} width={1080} height={1920} />
    <Composition id="Anzeige916" component={Film} defaultProps={{ fassung: 'anzeige' as const }} durationInFrames={dauerF(ANZEIGE())} fps={FPS} width={1080} height={1920} />
    <Composition id="Anzeige45" component={Film} defaultProps={{ fassung: 'anzeige' as const }} durationInFrames={dauerF(ANZEIGE())} fps={FPS} width={1080} height={1350} />
  </>
);
