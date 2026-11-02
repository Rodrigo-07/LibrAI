import React from 'react';
import {Img, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {COLORS, easeOut} from '../theme';

// Camadas recortadas do robô oficial (PDF). Todas 605x460, sobrepostas em 0,0.
const L = (n: string) => staticFile(`brand/${n}.png`);
export const MASCOT_W = 605;
export const MASCOT_H = 460;

export type MascotProps = {
  width?: number;
  lamp?: number; // 0 apagada -> 1 acesa
  lampFrame?: number; // frame local em que a lâmpada acende (para o "pop" dos raios)
  wave?: number; // 0..1 intensidade do aceno
  bob?: number; // amplitude do balanço do corpo (px no espaço 605)
  cheer?: number; // 0..1 reação positiva (pulo + aceno maior)
  blinkOffset?: number;
  glow?: boolean;
  style?: React.CSSProperties;
};

export const Mascot: React.FC<MascotProps> = ({width = 605, lamp = 1, wave = 1, bob = 4, cheer = 0, blinkOffset = 0, glow = true, style}) => {
  const frame = useCurrentFrame();
  const k = width / MASCOT_W;
  const t = frame / 30;
  const bounce = cheer > 0 ? -Math.abs(Math.sin(t * 7)) * 18 * cheer : 0;
  const bodyY = Math.sin(t * 1.8) * bob + bounce;
  const waveAngle = (Math.sin(t * 5.2) * 9 + 4) * wave * (1 + cheer * 0.7);

  // piscada a cada ~3,3s, ~6 frames
  const period = 100;
  const bf = (frame + blinkOffset) % period;
  const closure = bf < 6 ? interpolate(bf, [0, 2, 4, 6], [0, 1, 1, 0]) : 0;

  const pop = interpolate(lamp, [0, 0.5, 1], [0.6, 1.25, 1], {easing: easeOut});
  const glowPulse = 1 + Math.sin(t * 3) * 0.05;

  return (
    <div style={{position: 'relative', width: MASCOT_W * k, height: MASCOT_H * k, ...style}}>
      <div style={{position: 'absolute', left: 0, top: 0, width: MASCOT_W, height: MASCOT_H, transform: `scale(${k}) translateY(${bodyY}px)`, transformOrigin: '0 0'}}>
        {glow && lamp > 0 && (
          <div
            style={{
              position: 'absolute',
              left: 190 - 360 * lamp,
              top: 110 - 360 * lamp,
              width: 720 * lamp,
              height: 720 * lamp,
              borderRadius: '50%',
              background: `radial-gradient(circle, rgba(245,190,58,${0.55 * Math.min(1, lamp * 1.4)}) 0%, rgba(245,190,58,0.18) 40%, rgba(245,190,58,0) 70%)`,
              transform: `scale(${glowPulse})`,
            }}
          />
        )}
        <Img src={L('mascot-body')} style={{position: 'absolute', inset: 0}} />
        <Img src={L('mascot-bulb-off')} style={{position: 'absolute', inset: 0, opacity: 1 - lamp}} />
        <Img src={L('mascot-bulb-on')} style={{position: 'absolute', inset: 0, opacity: lamp, transformOrigin: '190px 120px', transform: `scale(${pop})`}} />
        <Img src={L('mascot-rays')} style={{position: 'absolute', inset: 0, opacity: lamp, transformOrigin: '190px 120px', transform: `scale(${1 + (pop - 1) * 1.6})`}} />
        <Img src={L('mascot-hand')} style={{position: 'absolute', inset: 0, transformOrigin: '445px 395px', transform: `rotate(${waveAngle}deg)`}} />
        {closure > 0 && (
          <svg width={MASCOT_W} height={MASCOT_H} style={{position: 'absolute', inset: 0}}>
            {[154, 264].map((cx) => (
              <g key={cx}>
                <ellipse cx={cx} cy={313} rx={19} ry={29 * closure + 1} fill="rgb(119,185,231)" />
                {closure > 0.6 && <path d={`M${cx - 13} 313 Q${cx} 321 ${cx + 13} 313`} stroke={COLORS.blue} strokeWidth={5} strokeLinecap="round" fill="none" />}
              </g>
            ))}
          </svg>
        )}
      </div>
    </div>
  );
};

// Lockup oficial: mascote (605x460) + wordmark (745x194) em 755x655
export const LOCKUP_W = 755;
export const LOCKUP_H = 655;
export const Wordmark: React.FC<{style?: React.CSSProperties; white?: boolean}> = ({style, white}) => (
  <Img src={L(white ? 'wordmark-white' : 'wordmark')} style={{width: 745, height: 194, ...style}} />
);
