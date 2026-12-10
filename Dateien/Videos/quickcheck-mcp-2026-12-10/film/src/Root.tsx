import React from 'react';
import { Composition } from 'remotion';
import { Film, LANG, KURZ, dauerF, FPS } from './chat';

export const Root: React.FC = () => (
  <>
    <Composition id="Lang169" component={Film} defaultProps={{ fassung: 'lang' as const }} durationInFrames={dauerF(LANG())} fps={FPS} width={1920} height={1080} />
    <Composition id="Kurz916" component={Film} defaultProps={{ fassung: 'kurz' as const }} durationInFrames={dauerF(KURZ())} fps={FPS} width={1080} height={1920} />
  </>
);
