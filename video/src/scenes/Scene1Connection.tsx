import React from 'react';
import {AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {evolvePath, getLength, getPointAtLength, getTangentAtLength} from '@remotion/paths';
import {Background, CornerArc, FloatingDecor, makeDecor} from '../components/Background';
import {Headline} from '../components/Headline';
import {COLORS, W, easeInOut, sec} from '../theme';
import {LOCKUP_SCALE, LOCKUP_POS} from './layout';

const LEFT = 'M 120 840 C 420 880 560 520 905 600';
const RIGHT = `M ${W - 120} 840 C ${W - 420} 880 ${W - 560} 520 ${W - 905} 600`;
const decor = makeDecor(14, 5, {x0: 600, y0: 700, x1: 1300, y1: 1000});

const Hand: React.FC<{d: string; progress: number; mirror?: boolean; size?: number}> = ({d, progress, mirror, size = 190}) => {
  const frame = useCurrentFrame();
  const total = getLength(d);
  const pt = getPointAtLength(d, total * progress);
  const tan = getTangentAtLength(d, total * progress);
  const ang = Math.atan2(tan?.y ?? 0, tan?.x ?? 1) * (180 / Math.PI);
  const bob = Math.sin(frame / 14 + (mirror ? 2 : 0)) * 6;
  const rot = (mirror ? -1 : 1) * Math.max(-25, Math.min(25, ang * 0.5 + 10));
  return (
    <Img
      src={staticFile('brand/hands-yellow.png')}
      style={{position: 'absolute', left: (pt?.x ?? 0) - size / 2, top: (pt?.y ?? 0) - size * 0.58 + bob, width: size, transform: `rotate(${rot}deg) scaleX(${mirror ? -1 : 1})`, filter: 'drop-shadow(0 12px 14px rgba(29,69,141,0.18))'}}
    />
  );
};

export const Scene1Connection: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  // aproximação 20..120, afastamento 135..200
  const approach = interpolate(frame, [20, 120], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: easeInOut});
  const apart = interpolate(frame, [138, 200], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: easeInOut});
  const prog = approach * 0.88 * (1 - apart * 0.62);
  const drawP = interpolate(frame, [14, 110], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: easeInOut});
  const lineFade = 1 - apart * 0.85;
  const meet = spring({frame: frame - 120, fps, config: {damping: 10, stiffness: 120}});
  const lampBright = interpolate(frame, [120, 134, 160], [0, 1, 0.3], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const dim = interpolate(frame, [250, 300], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: easeInOut});
  const bulbIn = interpolate(frame, [268, 292], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const arc = spring({frame, fps, config: {damping: 200}, durationInFrames: 45});
  const e1 = evolvePath(drawP, LEFT);
  const e2 = evolvePath(drawP, RIGHT);

  return (
    <AbsoluteFill>
      <Background kind="cream" />
      <CornerArc progress={arc} r={330} />
      <FloatingDecor items={decor} opacity={0.35} appear={10} />
      <svg width={1920} height={1080} style={{position: 'absolute', inset: 0, opacity: lineFade}}>
        {[LEFT, RIGHT].map((d, i) => {
          const e = i ? e2 : e1;
          return <path key={i} d={d} fill="none" stroke={COLORS.blue} strokeWidth={10} strokeLinecap="round" strokeDasharray={e.strokeDasharray} strokeDashoffset={e.strokeDashoffset} opacity={0.9} />;
        })}
      </svg>
      <Hand d={LEFT} progress={prog} />
      <Hand d={RIGHT} progress={prog} mirror />
      {/* faísca da conexão */}
      <div style={{position: 'absolute', left: 960 - 130, top: 580 - 130 - 90, width: 260, height: 260, opacity: lampBright, transform: `scale(${0.4 + meet * 0.6})`}}>
        <Img src={staticFile('brand/lamp.png')} style={{width: 260}} />
      </div>
      <div style={{position: 'absolute', left: 960 - 200, top: 600 - 200, width: 400, height: 400, borderRadius: '50%', background: 'radial-gradient(circle, rgba(245,190,58,0.55), rgba(245,190,58,0) 65%)', opacity: lampBright * 0.9, transform: `scale(${0.5 + meet})`}} />
      <div style={{position: 'absolute', top: 200, left: 0, width: W, display: 'flex', justifyContent: 'center'}}>
        <Headline text="Comunicação é conexão." delay={sec(0.8)} size={128} exit={sec(4.2)} stagger={5} />
      </div>
      <div style={{position: 'absolute', top: 190, left: 0, width: W, display: 'flex', justifyContent: 'center'}}>
        <Headline text="Mas nem sempre compartilhamos a mesma língua." delay={sec(4.6)} size={96} maxWidth={1400} stagger={4} exit={sec(8.5)} color={COLORS.blue} highlight={['língua']} highlightColor={COLORS.blueLight} />
      </div>
      {/* transição para a Cena 2: escurece e fica só a lâmpada apagada do robô */}
      <AbsoluteFill style={{opacity: dim, background: `radial-gradient(110% 110% at 50% 40%, #1a3a78 0%, ${COLORS.blueDeep} 80%)`}} />
      <Img src={staticFile('brand/mascot-bulb-off.png')} style={{position: 'absolute', left: LOCKUP_POS.x, top: LOCKUP_POS.y, width: 605 * LOCKUP_SCALE, opacity: bulbIn}} />
    </AbsoluteFill>
  );
};
