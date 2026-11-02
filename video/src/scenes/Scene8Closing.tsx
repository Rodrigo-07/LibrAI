import React from 'react';
import {AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Background, CornerArc, FloatingDecor, makeDecor} from '../components/Background';
import {Headline} from '../components/Headline';
import {Mascot} from '../components/Mascot';
import {COLORS, sec} from '../theme';

const decor = makeDecor(8, 83, {x0: 1560, y0: 40, x1: 1860, y1: 980});
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
export const S8_SIGN = sec(3.9); // assinatura (3,9 s -> global 86,9 s)

export const Scene8Closing: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const k = 0.68;
  const arc = spring({frame, fps, config: {damping: 200}, durationInFrames: 50});
  const m = spring({frame: frame + 6, fps, config: {damping: 13, stiffness: 100}});
  const lamp = interpolate(frame, [4, 20], [0, 1], clamp);
  const wm = spring({frame: frame - 16, fps, config: {damping: 14, stiffness: 100}});
  const pulse = frame > S8_SIGN ? 1 + 0.018 * Math.sin((frame - S8_SIGN) / 8) * interpolate(frame, [S8_SIGN, S8_SIGN + 20], [0, 1], clamp) : 1;
  return (
    <AbsoluteFill>
      <Background kind="cream" />
      <CornerArc progress={arc} r={560} />
      <FloatingDecor items={decor} opacity={0.4} />
      <div style={{position: 'absolute', left: (1920 - 755 * k) / 2, top: 100, width: 755 * k, height: 655 * k, transform: `scale(${(0.8 + 0.2 * m) * pulse})`, opacity: Math.min(1, m * 1.5), transformOrigin: '50% 60%'}}>
        <Mascot width={605 * k} lamp={lamp} wave={1} blinkOffset={30} />
        <Img src={staticFile('brand/wordmark.png')} style={{position: 'absolute', left: 10 * k, top: 461 * k, width: 745 * k, opacity: Math.min(1, wm * 1.5), transform: `translateY(${(1 - wm) * 36}px) scale(${0.9 + 0.1 * wm})`, transformOrigin: '50% 100%'}} />
      </div>
      <div style={{position: 'absolute', left: 0, top: 622, width: 1920, display: 'flex', justifyContent: 'center'}}>
        <Headline text="Fundamentos que se constroem com as mãos." delay={sec(0.95)} size={78} maxWidth={1700} stagger={5} highlight={['mãos']} highlightColor={COLORS.blueLight} />
      </div>
      <div style={{position: 'absolute', left: 0, top: 770, width: 1920, display: 'flex', justifyContent: 'center'}}>
        <Headline text="Inteligência artificial que aproxima." delay={S8_SIGN} size={46} font="poppins" weight={500} stagger={3} color={COLORS.blue} />
      </div>
    </AbsoluteFill>
  );
};
