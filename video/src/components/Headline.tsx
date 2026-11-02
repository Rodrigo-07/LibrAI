import React from 'react';
import {interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {COLORS, fredoka, poppins} from '../theme';

type Props = {
  text: string;
  delay?: number;
  stagger?: number;
  size?: number;
  color?: string;
  highlight?: string[]; // palavras em amarelo
  highlightColor?: string;
  font?: 'fredoka' | 'poppins';
  weight?: number;
  align?: 'left' | 'center' | 'right';
  maxWidth?: number;
  exit?: number; // frame local para iniciar a saída (fade/slide)
  style?: React.CSSProperties;
  lineHeight?: number;
};

export const Headline: React.FC<Props> = ({text, delay = 0, stagger = 4, size = 120, color = COLORS.blue, highlight = [], highlightColor = COLORS.yellow, font = 'fredoka', weight = 700, align = 'center', maxWidth, exit, style, lineHeight = 1.08}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const words = text.split(' ');
  const exitP = exit === undefined ? 0 : interpolate(frame, [exit, exit + 14], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <div
      style={{
        fontFamily: font === 'fredoka' ? fredoka : poppins,
        fontWeight: weight,
        fontSize: size,
        lineHeight,
        color,
        textAlign: align,
        maxWidth,
        opacity: 1 - exitP,
        transform: `translateY(${-exitP * 24}px)`,
        filter: exitP > 0 ? `blur(${exitP * 6}px)` : undefined,
        ...style,
      }}
    >
      {words.map((w, i) => {
        const s = spring({frame: frame - delay - i * stagger, fps, config: {damping: 16, stiffness: 120, mass: 0.8}});
        const clean = w.replace(/[.,!?:]/g, '');
        return (
          <span key={i} style={{display: 'inline-block', marginRight: '0.28em', opacity: Math.min(1, s * 1.4), transform: `translateY(${(1 - s) * 46}px) scale(${0.94 + 0.06 * s})`, filter: `blur(${(1 - s) * 8}px)`, color: highlight.includes(clean) ? highlightColor : undefined}}>
            {clean === 'LibrAI' ? (
              <>
                Libr<span style={{color: COLORS.yellow}}>AI</span>
                {w.slice(6)}
              </>
            ) : (
              w
            )}
          </span>
        );
      })}
    </div>
  );
};
