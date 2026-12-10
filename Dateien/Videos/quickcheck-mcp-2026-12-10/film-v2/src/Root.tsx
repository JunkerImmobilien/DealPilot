import React from 'react';
import { Composition } from 'remotion';
import { Film, liste, dauerF, FPS, START_F, Props } from './Film';

// Länge aus dem Zeitplan, mit Startbild um START_F länger
const meta = ({ props }: { props: Props }) => ({ durationInFrames: dauerF(liste(props.fassung)) + (props.startbild ? START_F : 0) });

export const Root: React.FC = () => (
  <>
    <Composition id="Lang169" component={Film} defaultProps={{ fassung: 'lang' as const }} calculateMetadata={meta} fps={FPS} width={1920} height={1080} />
    <Composition id="Kurz916" component={Film} defaultProps={{ fassung: 'kurz' as const }} calculateMetadata={meta} fps={FPS} width={1080} height={1920} />
  </>
);
