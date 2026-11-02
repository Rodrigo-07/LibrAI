import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {CAPTIONS} from '../captions.generated';
import {COLORS, poppins} from '../theme';

export const Captions: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const cap = CAPTIONS.find((c) => t >= c.start - 0.05 && t <= c.end + 0.25);
  if (!cap) return null;
  const a = interpolate(t, [cap.start - 0.05, cap.start + 0.12, cap.end + 0.05, cap.end + 0.25], [0, 1, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill style={{justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 64}}>
      <div
        style={{
          fontFamily: poppins,
          fontWeight: 600,
          fontSize: 44,
          lineHeight: 1.25,
          color: COLORS.white,
          background: 'rgba(18,41,90,0.88)',
          padding: '14px 36px',
          borderRadius: 28,
          opacity: a,
          transform: `translateY(${(1 - a) * 10}px)`,
          maxWidth: 1500,
          textAlign: 'center',
          boxShadow: '0 8px 30px rgba(10,25,60,0.25)',
        }}
      >
        {cap.text}
      </div>
    </AbsoluteFill>
  );
};
