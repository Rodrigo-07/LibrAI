import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame} from 'remotion';
import {COLORS, easeOut} from '../theme';

// Anel amarelo luminoso na borda de uma revelação circular (acompanha clip-path circle)
export const IrisRing: React.FC<{cx: number; cy: number; start?: number; duration?: number; max?: number; easing?: (t: number) => number}> = ({cx, cy, start = 0, duration = 40, max = 2400, easing = easeOut}) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [start, start + duration], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing});
  if (p <= 0 || p >= 1) return null;
  const r = p * max;
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <div
        style={{
          position: 'absolute',
          left: cx - r,
          top: cy - r,
          width: r * 2,
          height: r * 2,
          borderRadius: '50%',
          border: `${10 + 14 * (1 - p)}px solid ${COLORS.yellow}`,
          opacity: (1 - p) * 0.95,
          boxShadow: `0 0 60px 20px rgba(245,190,58,${0.5 * (1 - p)}), inset 0 0 60px 10px rgba(245,190,58,${0.35 * (1 - p)})`,
        }}
      />
    </AbsoluteFill>
  );
};
