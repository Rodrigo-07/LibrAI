import React from 'react';
import {AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Background, FloatingDecor, makeDecor} from '../components/Background';
import {HandSkeleton} from '../components/HandSkeleton';
import {Headline} from '../components/Headline';
import {COLORS, easeOut, fredoka, poppins, sec} from '../theme';

const decor = makeDecor(16, 63, {x0: 0, y0: 0, x1: 1860, y1: 980});
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

// Cartões em escada. Miniaturas: capturas reais (quiz e associar) e ícones da marca.
const CARDS = [
  {word: 'Reconhecer', sub: 'Qual sinal é esse?', at: sec(2.9), kind: 'quiz'},
  {word: 'Compreender', sub: 'Imagem → Letra → Sinal', at: sec(4.0), kind: 'match'},
  {word: 'Praticar', sub: 'Mostre o sinal!', at: sec(5.0), kind: 'hand'},
  {word: 'Criar', sub: 'Soletrar palavras', at: sec(6.0), kind: 'lamp'},
] as const;
export const S6_CARD_TIMES = CARDS.map((c) => c.at);
const CW = 370, CH = 300;
const pos = (i: number) => ({x: 150 + i * 410, y: 570 - i * 112});

const Thumb: React.FC<{kind: string; p: number}> = ({kind, p}) => {
  const box: React.CSSProperties = {position: 'relative', width: CW - 44, height: 130, borderRadius: 20, overflow: 'hidden', background: '#E9EFFB'};
  if (kind === 'quiz')
    return (
      <div style={box}>
        <Img src={staticFile('real/quiz-q1-correct.jpg')} style={{position: 'absolute', width: 1440 * 0.52, left: -300 * 0.52, top: -470 * 0.52}} />
      </div>
    );
  if (kind === 'match')
    return (
      <div style={box}>
        <Img src={staticFile('real/match.jpg')} style={{position: 'absolute', width: 1440 * 0.5, left: -160 * 0.5, top: -390 * 0.5}} />
      </div>
    );
  if (kind === 'hand')
    return (
      <div style={{...box, background: COLORS.blueDeep}}>
        <div style={{position: 'absolute', left: 163 - 0.53 * 170, top: 68 - 0.63 * 170}}>
          <HandSkeleton size={170} start={Math.round(p)} />
        </div>
      </div>
    );
  return (
    <div style={{...box, background: COLORS.cream, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
      <Img src={staticFile('brand/lamp.png')} style={{height: 112}} />
    </div>
  );
};

export const Scene6Science: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const titleSwap = interpolate(frame, [sec(6.25), sec(6.5)], [0, 1], clamp);
  return (
    <AbsoluteFill>
      <Background kind="cream" />
      <FloatingDecor items={decor} opacity={0.3} />
      {/* chip e título */}
      <div style={{position: 'absolute', left: 0, top: 96, width: 1920, display: 'flex', justifyContent: 'center', opacity: 1 - titleSwap}}>
        <div style={{fontFamily: fredoka, fontWeight: 600, fontSize: 70, color: COLORS.blue, background: COLORS.yellow, padding: '8px 46px', borderRadius: 60, opacity: interpolate(frame, [sec(0.6), sec(1.1)], [0, 1], clamp), transform: `translateY(${interpolate(frame, [sec(0.6), sec(1.1)], [30, 0], {...clamp, easing: easeOut})}px)`}}>Taxonomia de Bloom</div>
      </div>
      <div style={{position: 'absolute', left: 0, top: 56, width: 1920, display: 'flex', justifyContent: 'center'}}>
        {frame >= sec(6.25) && <Headline text="Uma jornada de aprendizado, construída passo a passo." delay={sec(6.45)} size={68} maxWidth={1800} stagger={3} />}
      </div>
      {/* trilha tracejada */}
      <svg width={1920} height={1080} style={{position: 'absolute', inset: 0}}>
        <path
          d={CARDS.map((_, i) => `${i ? 'L' : 'M'} ${pos(i).x + CW / 2} ${pos(i).y + CH - 20}`).join(' ')}
          stroke={COLORS.yellow}
          strokeWidth={8}
          strokeDasharray="4 22"
          strokeLinecap="round"
          fill="none"
          opacity={interpolate(frame, [sec(2.9), sec(6)], [0, 0.9], clamp)}
        />
      </svg>
      {CARDS.map((c, i) => {
        const p = spring({frame: frame - c.at, fps, config: {damping: 13, stiffness: 110}});
        const lamp = interpolate(frame, [c.at + 10, c.at + 24], [0, 1], clamp);
        const { x, y } = pos(i);
        return (
          <div key={c.word} style={{position: 'absolute', left: x, top: y, width: CW, height: CH, borderRadius: 40, background: COLORS.white, boxShadow: '0 30px 60px rgba(29,69,141,0.22), 0 6px 14px rgba(29,69,141,0.12)', padding: 22, boxSizing: 'border-box', opacity: Math.min(1, p * 1.4), transform: `translateY(${(1 - p) * 120}px) scale(${0.9 + 0.1 * p})`}}>
            <Thumb kind={c.kind} p={c.at + 6} />
            <div style={{fontFamily: fredoka, fontWeight: 700, fontSize: 52, color: COLORS.blue, marginTop: 16, lineHeight: 1}}>{c.word}</div>
            <div style={{fontFamily: poppins, fontWeight: 500, fontSize: 25, color: COLORS.blueLight, marginTop: 10}}>{c.sub}</div>
            <div style={{position: 'absolute', right: 18, top: -34, width: 76, opacity: lamp, transform: `scale(${0.6 + 0.4 * lamp})`, filter: 'drop-shadow(0 0 16px rgba(245,190,58,0.9))'}}>
              <Img src={staticFile('brand/lamp.png')} style={{width: 76}} />
            </div>
            <div style={{position: 'absolute', left: 22, top: -26, width: 52, height: 52, borderRadius: 26, background: COLORS.blue, color: COLORS.white, fontFamily: fredoka, fontWeight: 700, fontSize: 30, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>{i + 1}</div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};
