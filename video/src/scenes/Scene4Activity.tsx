import React from 'react';
import {AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Background, FloatingDecor, makeDecor} from '../components/Background';
import {BrowserMock, Cursor, Screen} from '../components/BrowserMock';
import {COLORS, easeInOut, easeOut, fredoka, poppins} from '../theme';

const decor = makeDecor(14, 41, {x0: 0, y0: 0, x1: 1860, y1: 980});
const MOCK = {x: 320, y: 128, w: 1280, h: 772};
const VIEW = {w: MOCK.w - 32, h: MOCK.h - 32 - 64};
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

type Cam = {fx: number; fy: number; zoom: number};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const camA = (f: number): Cam => {
  const t = interpolate(f, [18, 112], [0, 1], {...clamp, easing: easeInOut});
  return {fx: lerp(760, 976, t), fy: lerp(290, 1175, t), zoom: lerp(1.35, 1.65, t)};
};
const camB = (f: number): Cam => ({fx: 700 + (f - 150) * 0.25, fy: 640, zoom: 1.12 + (f - 150) * 0.0006});
const camC = (f: number): Cam => ({fx: 650, fy: 610 + (f - 235) * 0.08, zoom: 2.1 + (f - 235) * 0.0006});

const toView = (c: Cam, cx: number, cy: number) => {
  const s = (VIEW.w / 1440) * c.zoom;
  return {x: VIEW.w / 2 + (cx - c.fx) * s, y: VIEW.h / 2 + (cy - c.fy) * s, s};
};

const Chip: React.FC<{label: string; at: number; active?: boolean; style?: React.CSSProperties}> = ({label, at, active, style}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = spring({frame: frame - at, fps, config: {damping: 13, stiffness: 150}});
  return (
    <div style={{fontFamily: fredoka, fontWeight: 600, fontSize: 44, padding: '10px 34px', borderRadius: 40, background: active ? COLORS.yellow : 'rgba(255,255,255,0.16)', color: active ? COLORS.blue : COLORS.white, border: `3px solid ${active ? COLORS.yellow : 'rgba(255,255,255,0.45)'}`, opacity: Math.min(1, p * 1.5), transform: `translateY(${(1 - p) * 30}px) scale(${0.9 + 0.1 * p})`, ...style}}>
      {label}
    </div>
  );
};

export const Scene4Activity: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const mockIn = spring({frame: frame - 2, fps, config: {damping: 20, stiffness: 90}});

  const fadeB = interpolate(frame, [150, 160], [0, 1], clamp);
  const fadeC = interpolate(frame, [235, 245], [0, 1], clamp);
  const correct = interpolate(frame, [289, 295], [0, 1], clamp);
  const cb = camB(frame);
  const cc = camC(frame);
  const ca = camA(Math.min(frame, 150));

  // cursor
  let cursor: {x: number; y: number; click: number; show: number} = {x: 0, y: 0, click: 0, show: 0};
  if (frame >= 96 && frame < 150) {
    const target = toView(ca, 976, 1372);
    const p = interpolate(frame, [96, 138], [0, 1], {...clamp, easing: easeOut});
    cursor = {x: lerp(VIEW.w - 140, target.x, p), y: lerp(VIEW.h * 0.2, target.y, p), click: interpolate(frame, [142, 160], [0, 1], clamp), show: 1};
  } else if (frame >= 160 && frame < 235) {
    const a = toView(cb, 298, 468), b = toView(cb, 865, 513);
    const p = interpolate(frame, [172, 214], [0, 1], {...clamp, easing: easeInOut});
    const enter = interpolate(frame, [160, 172], [0, 1], clamp);
    cursor = {x: lerp(a.x, b.x, p) + 220 * (1 - enter), y: lerp(a.y, b.y, p) + 120 * (1 - enter), click: interpolate(frame, [214, 232], [0, 1], clamp), show: 1};
  } else if (frame >= 249 && frame < 330) {
    const a = toView(cc, 564, 515);
    const p = interpolate(frame, [252, 284], [0, 1], {...clamp, easing: easeOut});
    cursor = {x: lerp(a.x + 260, a.x, p), y: lerp(a.y + 150, a.y, p), click: interpolate(frame, [286, 306], [0, 1], clamp), show: 1};
  }
  const ghostP = interpolate(frame, [172, 214], [0, 1], {...clamp, easing: easeInOut});
  const ghostShow = frame >= 172 && frame < 222 ? 1 : 0;
  const ghostPos = toView(cb, lerp(298, 865, ghostP), lerp(468, 513, ghostP));

  const chipsFade = interpolate(frame, [146, 160], [1, 0], clamp);

  return (
    <AbsoluteFill>
      <Background kind="blue" />
      <FloatingDecor items={decor} opacity={0.2} />
      <div style={{position: 'absolute', left: 320, top: 36, display: 'flex', gap: 18, alignItems: 'center', opacity: chipsFade}}>
        <Chip label="Explorar" at={58} active={frame < 104} />
        <span style={{fontFamily: fredoka, fontSize: 44, color: COLORS.yellow, opacity: interpolate(frame, [92, 104], [0, 1], clamp)}}>→</span>
        <Chip label="Treinar" at={104} active={frame >= 104} />
      </div>
      <div style={{position: 'absolute', left: MOCK.x, top: MOCK.y, opacity: Math.min(1, mockIn * 1.6), transform: `translateY(${(1 - mockIn) * 120}px) scale(${0.96 + 0.04 * mockIn})`}}>
        <BrowserMock width={MOCK.w} height={MOCK.h}>
          <div style={{position: 'absolute', inset: 0, opacity: 1}}>
            <Screen src="real/trail-detail-full.jpg" viewW={VIEW.w} viewH={VIEW.h} fx={ca.fx} fy={ca.fy} zoom={ca.zoom} />
          </div>
          <div style={{position: 'absolute', inset: 0, opacity: fadeB}}>
            <Screen src="real/match.jpg" viewW={VIEW.w} viewH={VIEW.h} fx={cb.fx} fy={cb.fy} zoom={cb.zoom} />
          </div>
          <div style={{position: 'absolute', inset: 0, opacity: fadeC, background: '#e8eefc'}}>
            <Screen src="real/quiz-q1.jpg" viewW={VIEW.w} viewH={VIEW.h} fx={cc.fx} fy={cc.fy} zoom={cc.zoom} />
            <div style={{position: 'absolute', inset: 0, opacity: correct}}>
              <Screen src="real/quiz-q1-correct.jpg" viewW={VIEW.w} viewH={VIEW.h} fx={cc.fx} fy={cc.fy} zoom={cc.zoom} />
            </div>
          </div>
          {ghostShow > 0 && (
            <div style={{position: 'absolute', left: ghostPos.x - 130 * ghostPos.s, top: ghostPos.y - 60 * ghostPos.s, width: 260 * ghostPos.s, height: 120 * ghostPos.s, overflow: 'hidden', borderRadius: 14 * ghostPos.s, boxShadow: '0 18px 30px rgba(0,0,0,0.3)', transform: 'rotate(-4deg)', background: '#fff'}}>
              <Img src={staticFile('real/match.jpg')} style={{position: 'absolute', width: 1440 * ghostPos.s, left: -168 * ghostPos.s, top: -408 * ghostPos.s}} />
            </div>
          )}
          {cursor.show > 0 && <Cursor x={cursor.x} y={cursor.y} click={cursor.click} />}
        </BrowserMock>
      </div>
      <div style={{position: 'absolute', left: 1660, top: 340, display: 'flex', flexDirection: 'column', gap: 22}}>
        <Chip label="Letra" at={228} active={frame >= 228 && frame < 255} />
        <Chip label="Sinal" at={255} active={frame >= 255 && frame < 278} />
        <Chip label="Feedback" at={278} active={frame >= 278} style={{fontSize: 40}} />
      </div>
      <div style={{position: 'absolute', left: 1660, top: 250, fontFamily: poppins, fontWeight: 500, fontSize: 26, color: COLORS.cream, opacity: interpolate(frame, [228, 242], [0, 0.85], clamp)}}>a cada passo</div>
    </AbsoluteFill>
  );
};
