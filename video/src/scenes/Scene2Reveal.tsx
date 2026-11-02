import React from 'react';
import {AbsoluteFill, Easing, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Background, FloatingDecor, makeDecor} from '../components/Background';
import {Headline} from '../components/Headline';
import {IrisRing} from '../components/IrisRing';
import {Mascot} from '../components/Mascot';
import {COLORS, sec} from '../theme';
import {LAMP_POS, LOCKUP_POS, LOCKUP_SCALE} from './layout';

const decor = makeDecor(10, 21, {x0: 900, y0: 790, x1: 1800, y1: 990});

export const Scene2Reveal: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const IRIS = 6;
  const r = interpolate(frame, [IRIS, IRIS + 56], [0, 2400], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(0.4, 0, 0.2, 1)});
  const lamp = interpolate(frame, [IRIS, IRIS + 16], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const wm = spring({frame: frame - 38, fps, config: {damping: 14, stiffness: 100}});
  const k = LOCKUP_SCALE;
  return (
    <AbsoluteFill>
      {/* palco escuro com bulbo apagado */}
      <Background kind="dim" pattern={0.03} />
      <Img src={staticFile('brand/mascot-bulb-off.png')} style={{position: 'absolute', left: LOCKUP_POS.x, top: LOCKUP_POS.y, width: 605 * k, opacity: 1 - lamp}} />
      <AbsoluteFill style={{clipPath: `circle(${r}px at ${LAMP_POS.x}px ${LAMP_POS.y}px)`}}>
        <Background kind="cream" />
        <FloatingDecor items={decor} opacity={0.35} appear={40} />
        <div style={{position: 'absolute', left: LOCKUP_POS.x, top: LOCKUP_POS.y, width: 755 * k, height: 655 * k}}>
          <Mascot width={605 * k} lamp={lamp} wave={interpolate(frame, [26, 40], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})} />
          <Img
            src={staticFile('brand/wordmark.png')}
            style={{position: 'absolute', left: 10 * k, top: 461 * k, width: 745 * k, opacity: Math.min(1, wm * 1.5), transform: `translateY(${(1 - wm) * 50}px) scale(${0.88 + 0.12 * wm})`, transformOrigin: '50% 100%'}}
          />
        </div>
        <div style={{position: 'absolute', left: 1010, top: 270, width: 800}}>
          <Headline text="Conheça a LibrAI." delay={sec(1.0)} size={132} align="left" stagger={5} style={{marginLeft: 0}} />
        </div>
        <div style={{position: 'absolute', left: 1014, top: 590, width: 740}}>
          <Headline text="Aprender Libras pode ser uma descoberta compartilhada." delay={sec(4.0)} size={46} font="poppins" weight={500} align="left" stagger={3} color={COLORS.blue} lineHeight={1.3} />
        </div>
      </AbsoluteFill>
      <IrisRing cx={LAMP_POS.x} cy={LAMP_POS.y} start={IRIS} duration={56} easing={Easing.bezier(0.4, 0, 0.2, 1)} />
    </AbsoluteFill>
  );
};
