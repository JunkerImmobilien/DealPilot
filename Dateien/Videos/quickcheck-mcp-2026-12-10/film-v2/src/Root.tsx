import React from 'react';
import { Composition } from 'remotion';
import { Film, liste, dauerF, FPS } from './Film';

export const Root: React.FC = () => (
  <>
    <Composition id="Lang169" component={Film} defaultProps={{ fassung: 'lang' as const }} durationInFrames={dauerF(liste('lang'))} fps={FPS} width={1920} height={1080} />
    <Composition id="Kurz916" component={Film} defaultProps={{ fassung: 'kurz' as const }} durationInFrames={dauerF(liste('kurz'))} fps={FPS} width={1080} height={1920} />
  </>
);
