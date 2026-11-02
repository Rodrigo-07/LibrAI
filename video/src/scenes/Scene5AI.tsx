import React from 'react';
import {AbsoluteFill, Img, OffthreadVideo, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Background, FloatingDecor, makeDecor} from '../components/Background';
import {HandSkeleton} from '../components/HandSkeleton';
import {Headline} from '../components/Headline';
import {Mascot} from '../components/Mascot';
import {HAS_REAL_DEMO, REAL_DEMO_FILE} from '../config';
import {COLORS, easeInOut, fredoka, poppins, sec} from '../theme';

export const S5_SUCCESS = 376; // frame local do reconhecimento (global 59,4 s)
export const S5_STEPS = [110, 180, 237, 279];
const decor = makeDecor(14, 57, {x0: 0, y0: 0, x1: 1860, y1: 980});
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const rand = (n: number) => { const x = Math.sin(n * 91.7 + 17.3) * 43758.5453; return x - Math.floor(x); };

const PANEL = {x: 640, y: 120, w: 800, h: 640};
const STEPS = ['Frame da webcam', 'WebSocket → servidor FastAPI', 'MediaPipe: 21 pontos da mão', 'Classificador: letra'];

const Burst: React.FC<{cx: number; cy: number; start: number}> = ({cx, cy, start}) => {
  const frame = useCurrentFrame();
  const t = frame - start;
  if (t < 0 || t > 90) return null;
  return (
    <>
      {Array.from({length: 30}, (_, i) => {
        const ang = rand(i) * Math.PI * 2;
        const v = 7 + rand(i + 50) * 13;
        const x = cx + Math.cos(ang) * v * t * 0.9;
        const y = cy + Math.sin(ang) * v * t * 0.9 + 0.09 * t * t * 2;
        const kind = i % 4;
        const a = interpolate(t, [0, 8, 60, 90], [0, 1, 1, 0], clamp);
        const size = 26 + rand(i + 9) * 36;
        const rot = t * (rand(i + 3) - 0.5) * 14;
        const base: React.CSSProperties = {position: 'absolute', left: x - size / 2, top: y - size / 2, width: size, opacity: a, transform: `rotate(${rot}deg)`};
        if (kind === 0) return <Img key={i} src={staticFile('brand/lamp.png')} style={base} />;
        if (kind === 1) return <Img key={i} src={staticFile('brand/hands-yellow.png')} style={base} />;
        return <div key={i} style={{...base, height: size * 0.5, width: size * 0.5, borderRadius: '50%', background: kind === 2 ? COLORS.yellow : COLORS.white}} />;
      })}
    </>
  );
};

export const Scene5AI: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const panelIn = spring({frame: frame - 14, fps, config: {damping: 18, stiffness: 90}});
  const promptIn = spring({frame: frame - 30, fps, config: {damping: 12, stiffness: 120}});
  const succ = spring({frame: frame - S5_SUCCESS, fps, config: {damping: 9, stiffness: 140}});
  const flash = interpolate(frame, [S5_SUCCESS, S5_SUCCESS + 6, S5_SUCCESS + 40], [0, 1, 0], clamp);
  const scan = interpolate(frame, [100, 140], [0, 1], {...clamp, easing: easeInOut});
  const scanOp = interpolate(frame, [100, 106, 134, 142], [0, 1, 1, 0], clamp);
  const box = spring({frame: frame - 144, fps, config: {damping: 14, stiffness: 120}});
  const cheer = frame >= S5_SUCCESS ? interpolate(frame, [S5_SUCCESS, S5_SUCCESS + 20, S5_SUCCESS + 110], [0, 1, 0], clamp) : 0;
  const analyzing = frame > S5_STEPS[3] && frame < S5_SUCCESS;
  const size = 640;
  const skelLeft = PANEL.w / 2 - size * 0.53;
  const skelTop = PANEL.h / 2 - size * 0.63;
  const bx = PANEL.w / 2 - size * 0.37, by = PANEL.h / 2 - size * 0.37, bw = size * 0.74, bh = size * 0.74;

  return (
    <AbsoluteFill>
      <Background kind="deep" pattern={0.05} />
      <FloatingDecor items={decor} opacity={0.14} />

      {/* títulos */}
      <div style={{position: 'absolute', left: 110, top: 96, width: 520}}>
        <Headline text="Faça o sinal." delay={sec(0.4)} size={96} align="left" color={COLORS.white} exit={S5_SUCCESS - 8} stagger={5} />
      </div>
      <div style={{position: 'absolute', left: 110, top: 96, width: 520}}>
        {frame >= S5_SUCCESS - 4 && <Headline text="A IA reconhece." delay={S5_SUCCESS + 6} size={96} align="left" color={COLORS.white} highlight={['IA']} stagger={5} />}
      </div>
      <div style={{position: 'absolute', left: 114, top: 322, width: 540}}>
        <Headline text="Você aprende na prática." delay={sec(14.3)} size={40} font="poppins" weight={600} align="left" color={COLORS.cream} stagger={3} lineHeight={1.25} />
      </div>

      {/* letra pedida */}
      <div style={{position: 'absolute', left: 114, top: 440, opacity: Math.min(1, promptIn * 1.5), transform: `translateY(${(1 - promptIn) * 40}px)`, display: 'flex', alignItems: 'center', gap: 26}}>
        <div style={{width: 156, height: 156, borderRadius: '50%', background: COLORS.yellow, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: fredoka, fontWeight: 700, fontSize: 112, color: COLORS.blue, boxShadow: `0 0 ${flash * 70}px ${flash * 20}px rgba(245,190,58,0.8)`, transform: `scale(${1 + 0.1 * (frame >= S5_SUCCESS ? succ : 0) - 0.1 * (frame >= S5_SUCCESS + 20 ? 0 : 0)})`}}>A</div>
        <div style={{fontFamily: poppins, fontWeight: 500, fontSize: 30, color: COLORS.cream, lineHeight: 1.3}}>
          Letra
          <br />
          pedida
        </div>
      </div>
      <div style={{position: 'absolute', left: 110, top: 668, opacity: interpolate(frame, [sec(1.2), sec(1.8)], [0, 1], clamp)}}>
        <Mascot width={320} lamp={1} wave={frame < S5_SUCCESS ? 0.0 : 1} cheer={cheer} bob={3} blinkOffset={20} />
      </div>

      {/* painel da "câmera" */}
      <div style={{position: 'absolute', left: PANEL.x, top: PANEL.y, width: PANEL.w, height: PANEL.h, opacity: Math.min(1, panelIn * 1.5), transform: `translateY(${(1 - panelIn) * 70}px) scale(${0.96 + 0.04 * panelIn})`}}>
        <div style={{position: 'absolute', inset: 0, borderRadius: 40, overflow: 'hidden', background: 'linear-gradient(160deg,#1b3f82 0%,#0d2250 100%)', border: `6px solid rgba(255,255,255,${0.16 + flash * 0.8})`, boxShadow: `0 40px 80px rgba(4,12,34,0.5), 0 0 ${flash * 90}px rgba(245,190,58,${flash})`}}>
          <div style={{position: 'absolute', inset: 0, backgroundImage: 'radial-gradient(rgba(255,255,255,0.12) 2px, transparent 2px)', backgroundSize: '44px 44px'}} />
          {HAS_REAL_DEMO && <OffthreadVideo src={staticFile(REAL_DEMO_FILE)} style={{position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover'}} muted />}
          <div style={{position: 'absolute', left: 26, top: 22, fontFamily: poppins, fontWeight: 600, fontSize: 24, color: COLORS.white, background: 'rgba(255,255,255,0.14)', padding: '6px 18px', borderRadius: 20}}>Webcam</div>
          {!HAS_REAL_DEMO && (
            <div style={{position: 'absolute', left: skelLeft, top: skelTop}}>
              <HandSkeleton size={size} start={54} highlight={flash} />
            </div>
          )}
          {/* varredura */}
          <div style={{position: 'absolute', left: 0, right: 0, top: scan * PANEL.h - 40, height: 80, opacity: scanOp, background: 'linear-gradient(180deg, rgba(245,190,58,0), rgba(245,190,58,0.45), rgba(245,190,58,0))'}} />
          {/* caixa de detecção */}
          {!HAS_REAL_DEMO && frame >= 144 && (
            <svg style={{position: 'absolute', left: bx - 10, top: by - 10, overflow: 'visible', opacity: Math.min(1, box * 1.5), transform: `scale(${0.9 + 0.1 * box})`, transformOrigin: `${bw / 2}px ${bh / 2}px`}} width={bw + 20} height={bh + 20}>
              {[[0, 0, 1, 1], [bw + 20, 0, -1, 1], [0, bh + 20, 1, -1], [bw + 20, bh + 20, -1, -1]].map(([x, y, dx, dy], i) => (
                <path key={i} d={`M ${x} ${y + dy * 46} L ${x} ${y} L ${x + dx * 46} ${y}`} fill="none" stroke={COLORS.white} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
              ))}
            </svg>
          )}
        </div>
      </div>

      {/* aviso de transparência */}
      <div style={{position: 'absolute', left: PANEL.x, top: PANEL.y + PANEL.h + 22, width: PANEL.w, fontFamily: poppins, fontWeight: 500, fontSize: 25, lineHeight: 1.35, color: COLORS.cream, opacity: interpolate(frame, [sec(1.6), sec(2.2)], [0, 0.85], clamp), textAlign: 'center'}}>
        {HAS_REAL_DEMO ? 'Gravação real do sistema.' : 'Visualização ilustrativa da tecnologia — não é uma captura do sistema.'}
      </div>

      {/* pipeline */}
      <div style={{position: 'absolute', left: 1500, top: 130, width: 370}}>
        <div style={{fontFamily: fredoka, fontWeight: 600, fontSize: 42, color: COLORS.white, marginBottom: 22, opacity: interpolate(frame, [40, 56], [0, 1], clamp)}}>Como funciona</div>
        {STEPS.map((t, i) => {
          const at = S5_STEPS[i];
          const lit = frame >= at;
          const p = spring({frame: frame - at, fps, config: {damping: 14, stiffness: 150}});
          const pulse = analyzing && i === 3 ? 0.5 + 0.5 * Math.sin(frame / 4) : 0;
          return (
            <div key={t} style={{display: 'flex', alignItems: 'center', gap: 16, marginBottom: 20, opacity: interpolate(frame, [at - 14, at], [0.35, 1], clamp)}}>
              <div style={{width: 46, height: 46, borderRadius: '50%', flex: '0 0 46px', background: lit ? COLORS.yellow : 'transparent', border: `3px solid ${lit ? COLORS.yellow : 'rgba(255,255,255,0.5)'}`, color: COLORS.blue, fontFamily: fredoka, fontWeight: 700, fontSize: 26, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${lit ? 1 + 0.2 * (1 - p) + pulse * 0.15 : 1})`}}>{lit ? i + 1 : ''}</div>
              <div style={{fontFamily: poppins, fontWeight: 600, fontSize: 25, lineHeight: 1.25, color: COLORS.white}}>{t}</div>
            </div>
          );
        })}
      </div>

      {/* resultado */}
      <div style={{position: 'absolute', left: 1500, top: 600, width: 330, height: 250, borderRadius: 36, background: 'rgba(255,255,255,0.1)', border: '3px solid rgba(255,255,255,0.25)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', opacity: interpolate(frame, [S5_STEPS[3] - 20, S5_STEPS[3]], [0, 1], clamp), transform: `scale(${1 + 0.06 * (frame >= S5_SUCCESS ? succ : 0)})`}}>
        {frame < S5_SUCCESS ? (
          <>
            <div style={{display: 'flex', gap: 12}}>
              {[0, 1, 2].map((i) => (
                <div key={i} style={{width: 20, height: 20, borderRadius: 10, background: COLORS.yellow, opacity: 0.35 + 0.65 * Math.max(0, Math.sin(frame / 5 - i * 0.9))}} />
              ))}
            </div>
            <div style={{fontFamily: poppins, fontWeight: 600, fontSize: 28, color: COLORS.cream, marginTop: 20}}>Analisando…</div>
          </>
        ) : (
          <>
            <div style={{fontFamily: fredoka, fontWeight: 700, fontSize: 150, lineHeight: 1, color: COLORS.yellow, transform: `scale(${0.4 + 0.6 * succ})`}}>A</div>
            <div style={{fontFamily: poppins, fontWeight: 600, fontSize: 28, color: COLORS.white, marginTop: 6}}>Letra reconhecida ✓</div>
          </>
        )}
      </div>
      <Burst cx={PANEL.x + PANEL.w / 2} cy={PANEL.y + PANEL.h / 2} start={S5_SUCCESS} />
    </AbsoluteFill>
  );
};
