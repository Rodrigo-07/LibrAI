import React from 'react';
import {AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Background, FloatingDecor, makeDecor} from '../components/Background';
import {Headline} from '../components/Headline';
import {COLORS, easeInOut, easeOut, fredoka, poppins, sec} from '../theme';

const decor = makeDecor(22, 71, {x0: 0, y0: 0, x1: 1860, y1: 980});
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const LINES = [
  {t: 'Para crianças.', at: sec(0.5)},
  {t: 'Para famílias.', at: sec(2.3)},
  {t: 'Para educadores.', at: sec(3.65)},
];
export const S7_LINES = LINES.map((l) => l.at);

export const Scene7Impact: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const shrink = interpolate(frame, [sec(4.7), sec(5.4)], [0, 1], {...clamp, easing: easeInOut});
  const approach = interpolate(frame, [0, sec(5.2)], [0, 1], {...clamp, easing: easeInOut});
  const lamp = spring({frame: frame - sec(5.2), fps, config: {damping: 10, stiffness: 110}});
  return (
    <AbsoluteFill>
      <Background kind="blue" />
      <FloatingDecor items={decor} opacity={0.35} speed={0.8} />
      {/* duas mãos que se aproximam */}
      <Img src={staticFile('brand/hands-yellow.png')} style={{position: 'absolute', left: 80 + approach * 220, top: 600 - approach * 10, width: 260, opacity: 0.95, transform: `rotate(${-14 + approach * 12}deg)`, filter: 'drop-shadow(0 20px 30px rgba(6,18,50,0.35))'}} />
      <Img src={staticFile('brand/hands-yellow.png')} style={{position: 'absolute', left: 1580 - approach * 220, top: 600 - approach * 10, width: 260, opacity: 0.95, transform: `rotate(${14 - approach * 12}deg) scaleX(-1)`, filter: 'drop-shadow(0 20px 30px rgba(6,18,50,0.35))'}} />
      <div style={{position: 'absolute', left: 960 - 110, top: 590, width: 220, opacity: lamp, transform: `scale(${0.4 + 0.6 * lamp})`, filter: 'drop-shadow(0 0 60px rgba(245,190,58,0.9))'}}>
        <Img src={staticFile('brand/lamp.png')} style={{width: 220}} />
      </div>
      {/* três públicos */}
      <div style={{position: 'absolute', left: 0, width: 1920, top: 130 - shrink * 70, display: 'flex', flexDirection: 'column', alignItems: 'center', transform: `scale(${1 - shrink * 0.62})`, transformOrigin: '50% 0', opacity: 1 - shrink * 0.35}}>
        {LINES.map((l, i) => {
          const p = spring({frame: frame - l.at, fps, config: {damping: 14, stiffness: 110}});
          return (
            <div key={l.t} style={{fontFamily: fredoka, fontWeight: 700, fontSize: 124, lineHeight: 1.18, color: i === 2 ? COLORS.yellow : COLORS.white, opacity: Math.min(1, p * 1.5), transform: `translateY(${(1 - p) * 60}px)`}}>
              {l.t}
            </div>
          );
        })}
      </div>
      <div style={{position: 'absolute', left: 0, top: 330, width: 1920, display: 'flex', justifyContent: 'center'}}>
        {frame >= sec(4.9) && <Headline text="A tecnologia pode aproximar pessoas." delay={sec(5.0)} size={92} maxWidth={1500} stagger={4} color={COLORS.white} highlight={['aproximar']} />}
      </div>
      <div style={{position: 'absolute', left: 600, top: 800, width: 720, textAlign: 'center', fontFamily: poppins, fontWeight: 500, fontSize: 28, lineHeight: 1.35, color: COLORS.cream, opacity: interpolate(frame, [sec(6.4), sec(6.9)], [0, 0.85], clamp), transform: `translateY(${interpolate(frame, [sec(6.4), sec(6.9)], [14, 0], {...clamp, easing: easeOut})}px)`}}>
        O alfabeto manual é um primeiro passo: a Libras é uma língua completa, com gramática própria.
      </div>
    </AbsoluteFill>
  );
};
