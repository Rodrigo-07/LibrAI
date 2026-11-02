import React from 'react';
import {AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {COLORS, W, H} from '../theme';

export type BgKind = 'cream' | 'blue' | 'deep' | 'dim';

const fills: Record<BgKind, string> = {
  cream: COLORS.cream,
  blue: `radial-gradient(120% 120% at 20% 10%, ${COLORS.blueLight} 0%, ${COLORS.blue} 70%)`,
  deep: `radial-gradient(110% 110% at 70% 20%, ${COLORS.blue} 0%, ${COLORS.blueDeep} 75%)`,
  dim: `radial-gradient(110% 110% at 50% 40%, #1a3a78 0%, ${COLORS.blueDeep} 80%)`,
};

// Padrão de lâmpadas da identidade (páginas 6/7 do manual), em deriva lenta (parallax)
export const Background: React.FC<{kind?: BgKind; pattern?: number; drift?: number}> = ({kind = 'cream', pattern, drift = 1}) => {
  const frame = useCurrentFrame();
  const op = pattern ?? (kind === 'cream' ? 0.07 : 0.07);
  const size = 150;
  const dx = (frame * 0.35 * drift) % size;
  const dy = (frame * 0.2 * drift) % (size * 2);
  return (
    <AbsoluteFill style={{background: fills[kind]}}>
      <AbsoluteFill style={{opacity: op, overflow: 'hidden'}}>
        {[0, 1].map((layer) => (
          <div
            key={layer}
            style={{
              position: 'absolute',
              left: -size * 2,
              top: -size * 2,
              width: W + size * 4,
              height: H + size * 4,
              // eslint-disable-next-line @remotion/no-background-image -- padrão repetido; renderiza corretamente no render
              backgroundImage: `url(${staticFile('brand/lamp.png')})`,
              backgroundSize: `${size * 0.45}px`,
              backgroundRepeat: 'repeat',
              backgroundPosition: `${dx + (layer ? size / 2 : 0)}px ${dy + (layer ? size / 2 : 0)}px`,
            }}
          />
        ))}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

type Item = {kind: 'hand' | 'lamp'; x: number; y: number; size: number; rot: number; phase: number; amp: number};

const rand = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export const makeDecor = (count: number, seed = 1, area = {x0: 0, y0: 0, x1: W, y1: H}): Item[] =>
  Array.from({length: count}, (_, i) => ({
    kind: rand(seed + i * 3.1) > 0.45 ? 'lamp' : 'hand',
    x: area.x0 + rand(seed + i * 7.7) * (area.x1 - area.x0),
    y: area.y0 + rand(seed + i * 5.3) * (area.y1 - area.y0),
    size: 44 + rand(seed + i * 2.9) * 70,
    rot: (rand(seed + i * 9.1) - 0.5) * 50,
    phase: rand(seed + i * 1.3) * 6.28,
    amp: 8 + rand(seed + i * 4.4) * 14,
  }));

export const FloatingDecor: React.FC<{items: Item[]; opacity?: number; speed?: number; appear?: number}> = ({items, opacity = 1, speed = 1, appear = 0}) => {
  const frame = useCurrentFrame();
  const t = (frame / 30) * speed;
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      {items.map((it, i) => {
        const a = interpolate(frame, [appear + i * 3, appear + i * 3 + 20], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
        return (
          <Img
            key={i}
            src={staticFile(it.kind === 'hand' ? 'brand/hands-yellow.png' : 'brand/lamp.png')}
            style={{
              position: 'absolute',
              left: it.x,
              top: it.y + Math.sin(t * 0.9 + it.phase) * it.amp,
              width: it.size,
              opacity: opacity * a,
              transform: `translateX(${Math.cos(t * 0.6 + it.phase) * it.amp * 0.6}px) rotate(${it.rot + Math.sin(t * 0.7 + it.phase) * 8}deg) scale(${0.85 + a * 0.15})`,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

const cornerItems = makeDecor(26, 11, {x0: 20, y0: 20, x1: 520, y1: 520});
// Canto azul com borda amarela do manual (pág. 1/3), com mãos e lâmpadas
export const CornerArc: React.FC<{progress?: number; r?: number}> = ({progress = 1, r = 620}) => {
  const rr = r * progress;
  return (
    <div style={{position: 'absolute', left: 0, top: 0, width: r, height: r, overflow: 'hidden', pointerEvents: 'none'}}>
      <div
        style={{
          position: 'absolute',
          left: -40 - r + rr,
          top: -40 - r + rr,
          width: r + 40,
          height: r + 40,
          borderRadius: '0 0 100% 0',
          background: COLORS.blue,
          border: `0 solid ${COLORS.yellow}`,
          borderRightWidth: 14,
          borderBottomWidth: 14,
          overflow: 'hidden',
        }}
      >
        <div style={{position: 'absolute', left: 40, top: 40, width: 600, height: 600}}>
          <FloatingDecor items={cornerItems} opacity={0.95} speed={0.8} />
        </div>
      </div>
    </div>
  );
};
