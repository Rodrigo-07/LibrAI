import React from 'react';
import {AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {Background, FloatingDecor, makeDecor} from '../components/Background';
import {BrowserMock, Screen} from '../components/BrowserMock';
import {Mascot} from '../components/Mascot';
import {COLORS, easeInOut, easeOut, fredoka, poppins, sec} from '../theme';

const decor = makeDecor(14, 33, {x0: 660, y0: 0, x1: 1860, y1: 980});
const TRAILS = [
  {name: 'Fazenda', letters: 'A–E', emoji: '🐄'},
  {name: 'Feira', letters: 'F–J', emoji: '🍎'},
  {name: 'Cidade', letters: 'K–O', emoji: '🏙️'},
  {name: 'Floresta', letters: 'P–T', emoji: '🌳'},
  {name: 'Escola', letters: 'U–Z', emoji: '🦉'},
];
// geometria medida na captura real (px CSS, viewport 1440)
const CARD = (i: number) => ({top: 284 + 420 * i, left: i % 2 ? 160 : 96, width: 1184, height: 388});
export const S3_DWELL = (i: number) => 55 + i * 56; // frame local em que a câmera chega na trilha i

const MOCK = {x: 660, y: 92, w: 1160, h: 800};
const VIEW = {w: MOCK.w - 32, h: MOCK.h - 32 - 64};

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

export const Scene3Trails: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const frames: number[] = [0];
  const fys: number[] = [CARD(0).top + 194 - 140];
  const zooms: number[] = [1];
  TRAILS.forEach((_, i) => {
    const c = S3_DWELL(i);
    const y = CARD(i).top + 194;
    frames.push(c - 14, c + 14);
    fys.push(y, y);
    zooms.push(1.18, 1.18);
    if (i < TRAILS.length - 1) {
      const y2 = CARD(i + 1).top + 194;
      frames.push(c + 28);
      fys.push((y + y2) / 2);
      zooms.push(1.0);
    }
  });
  frames.push(330, 372);
  fys.push(CARD(4).top + 194, 1480);
  zooms.push(1.18, 0.58);
  const fyv = interpolate(frame, frames, fys, {...clamp, easing: easeInOut});
  const zoom = interpolate(frame, frames, zooms, {...clamp, easing: easeInOut});
  const cardIdxFloat = (i: number) => CARD(i).left + 592;
  // foco horizontal acompanha o zigue-zague
  const fxFrames = TRAILS.map((_, i) => S3_DWELL(i));
  const fx = interpolate(frame, [0, ...fxFrames, 372], [688, ...TRAILS.map((_, i) => cardIdxFloat(i)), 720], {...clamp, easing: easeInOut});
  const s = (VIEW.w / 1440) * zoom;
  const toView = (cx: number, cy: number) => ({x: VIEW.w / 2 + (cx - fx) * s, y: VIEW.h / 2 + (cy - fyv) * s});

  const mockIn = spring({frame: frame - 6, fps, config: {damping: 18, stiffness: 90}});
  const mascotIn = spring({frame: frame - 30, fps, config: {damping: 12, stiffness: 100}});
  const titleP = interpolate(frame, [sec(8.6), sec(9.4)], [1, 0], clamp);
  const words = [
    {t: 'Explore.', at: sec(9.6)},
    {t: 'Descubra.', at: sec(10.62)},
    {t: 'Aprenda.', at: sec(11.65)},
  ];

  return (
    <AbsoluteFill>
      <Background kind="blue" />
      <FloatingDecor items={decor} opacity={0.16} appear={10} />

      {/* coluna esquerda */}
      <div style={{position: 'absolute', left: 110, top: 110, width: 520, opacity: titleP}}>
        <div style={{fontFamily: fredoka, fontWeight: 700, fontSize: 92, lineHeight: 1.05, color: COLORS.white, opacity: interpolate(frame, [sec(0.6), sec(1.1)], [0, 1], clamp), transform: `translateY(${interpolate(frame, [sec(0.6), sec(1.1)], [30, 0], {...clamp, easing: easeOut})}px)`}}>
          Cinco <span style={{color: COLORS.yellow}}>trilhas</span>
        </div>
        <div style={{fontFamily: poppins, fontWeight: 500, fontSize: 36, color: COLORS.cream, marginTop: 14, opacity: interpolate(frame, [sec(1.0), sec(1.5)], [0, 0.9], clamp)}}>para aprender o alfabeto manual de Libras</div>
        <div style={{marginTop: 38, display: 'flex', flexDirection: 'column', gap: 14}}>
          {TRAILS.map((t, i) => {
            const c = S3_DWELL(i);
            const lit = frame >= c - 14 && frame < c + 40;
            const passed = frame >= c + 40;
            const pop = spring({frame: frame - (c - 14), fps, config: {damping: 12, stiffness: 160}});
            return (
              <div
                key={t.name}
                style={{
                  height: 70,
                  borderRadius: 35,
                  padding: '0 28px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 16,
                  fontFamily: poppins,
                  fontWeight: 600,
                  fontSize: 32,
                  background: lit ? COLORS.yellow : passed ? 'rgba(255,255,255,0.2)' : 'transparent',
                  color: lit ? COLORS.blue : COLORS.white,
                  border: `2px solid ${lit ? COLORS.yellow : 'rgba(255,255,255,0.4)'}`,
                  opacity: lit || passed ? 1 : 0.6,
                  transform: `scale(${lit ? 1 + 0.04 * pop : 1}) translateX(${lit ? 10 * pop : 0}px)`,
                  transformOrigin: '0 50%',
                }}
              >
                <span style={{fontSize: 34}}>{i + 1}</span>
                <span>{t.name}</span>
                <span style={{marginLeft: 'auto', opacity: 0.85}}>{t.letters}</span>
              </div>
            );
          })}
        </div>
      </div>
      <div style={{position: 'absolute', left: 110, top: 250, width: 520}}>
        {words.map((w, i) => {
          const p = spring({frame: frame - w.at, fps, config: {damping: 14, stiffness: 120}});
          const u = interpolate(frame, [w.at + 6, w.at + 22], [0, 1], {...clamp, easing: easeOut});
          return (
            <div key={w.t} style={{position: 'relative', fontFamily: fredoka, fontWeight: 700, fontSize: 124, lineHeight: 1.25, color: i === 2 ? COLORS.yellow : COLORS.white, opacity: Math.min(1, p * 1.5), transform: `translateX(${(1 - p) * -60}px)`}}>
              {w.t}
              <div style={{position: 'absolute', left: 6, bottom: 18, height: 10, width: `${u * 88}%`, borderRadius: 5, background: i === 2 ? COLORS.white : COLORS.yellow, opacity: 0.9}} />
            </div>
          );
        })}
      </div>

      {/* janela do navegador com a interface real */}
      <div style={{position: 'absolute', left: MOCK.x, top: MOCK.y, opacity: Math.min(1, mockIn * 1.6), transform: `translateY(${(1 - mockIn) * 380}px) scale(${0.94 + 0.06 * mockIn})`}}>
        <BrowserMock width={MOCK.w} height={MOCK.h}>
          <Screen src="real/map-full.jpg" viewW={VIEW.w} viewH={VIEW.h} fx={fx} fy={fyv} zoom={zoom} />
          {TRAILS.map((_, i) => {
            const c = S3_DWELL(i);
            const ring = interpolate(frame, [c - 10, c + 4, c + 26, c + 36], [0, 1, 1, 0], clamp);
            if (ring <= 0) return null;
            const p = toView(CARD(i).left + 56, CARD(i).top + 184);
            const rr = 58 * s;
            return (
              <div key={i} style={{position: 'absolute', left: p.x - rr, top: p.y - rr, width: rr * 2, height: rr * 2, borderRadius: '50%', border: `${6}px solid ${COLORS.yellow}`, boxShadow: '0 0 30px rgba(245,190,58,0.8)', opacity: ring, transform: `scale(${0.7 + 0.3 * ring + Math.sin(frame / 4) * 0.03})`}} />
            );
          })}
        </BrowserMock>
      </div>
      <div style={{position: 'absolute', left: 1640, top: 700, opacity: Math.min(1, mascotIn * 1.5), transform: `translateY(${(1 - mascotIn) * 120}px)`}}>
        <Mascot width={235} lamp={1} wave={1} blinkOffset={40} />
      </div>
    </AbsoluteFill>
  );
};
