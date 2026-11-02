import React from 'react';
import {interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {COLORS} from '../theme';

// VISUALIZAÇÃO ILUSTRATIVA: 21 pontos na topologia do MediaPipe Hands, em pose desenhada à mão (não é captura do sistema).
const P: [number, number][] = [
  [0, 0],
  [-0.2, -0.12], [-0.32, -0.28], [-0.34, -0.46], [-0.3, -0.64],
  [-0.15, -0.42], [-0.16, -0.55], [-0.12, -0.5], [-0.1, -0.4],
  [0, -0.45], [0, -0.59], [0.04, -0.53], [0.04, -0.42],
  [0.14, -0.42], [0.15, -0.55], [0.18, -0.5], [0.17, -0.4],
  [0.26, -0.35], [0.28, -0.47], [0.3, -0.43], [0.29, -0.34],
];
const LINES: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17],
];
const TIPS = [4, 8, 12, 16, 20];

export const HandSkeleton: React.FC<{size: number; start?: number; highlight?: number; color?: string}> = ({size, start = 0, highlight = 0, color = COLORS.yellow}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / 30;
  const pts = P.map(([x, y], i) => {
    const s = spring({frame: frame - start - i * 2, fps, config: {damping: 14, stiffness: 140}});
    const jx = Math.sin(t * 2.3 + i) * 0.006, jy = Math.cos(t * 2.1 + i * 1.7) * 0.006;
    return {x: (x + jx) * size + size * 0.55, y: (y + jy) * size + size * 0.95, s};
  });
  const lineP = interpolate(frame, [start + 22, start + 50], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <svg width={size * 1.1} height={size * 1.05} style={{overflow: 'visible', filter: `drop-shadow(0 0 ${10 + highlight * 18}px rgba(245,190,58,${0.5 + highlight * 0.4}))`}}>
      {LINES.map(([a, b], i) => {
        const A = pts[a], B = pts[b];
        const x2 = A.x + (B.x - A.x) * lineP, y2 = A.y + (B.y - A.y) * lineP;
        return <line key={i} x1={A.x} y1={A.y} x2={x2} y2={y2} stroke={color} strokeWidth={size * 0.014} strokeLinecap="round" opacity={Math.min(A.s, B.s)} />;
      })}
      {pts.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={(TIPS.includes(i) ? size * 0.026 : size * 0.019) * p.s * (1 + highlight * 0.25)} fill={TIPS.includes(i) ? COLORS.white : COLORS.blueDeep} stroke={color} strokeWidth={size * 0.01} />
      ))}
    </svg>
  );
};
