import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame} from 'remotion';
import {OVERLAP, easeInOut} from '../theme';

type Kind = 'none' | 'fade' | 'iris' | 'wipeUp' | 'wipeLeft';
export const Reveal: React.FC<{kind?: Kind; cx?: number; cy?: number; children: React.ReactNode}> = ({kind = 'fade', cx = 960, cy = 540, children}) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [0, OVERLAP], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: easeInOut});
  let style: React.CSSProperties = {};
  if (kind === 'fade') style = {opacity: p};
  if (kind === 'iris') style = {clipPath: `circle(${p * 2400}px at ${cx}px ${cy}px)`};
  if (kind === 'wipeUp') style = {clipPath: `inset(${(1 - p) * 100}% 0 0 0)`};
  if (kind === 'wipeLeft') style = {clipPath: `inset(0 0 0 ${(1 - p) * 100}%)`};
  return <AbsoluteFill style={style}>{children}</AbsoluteFill>;
};
