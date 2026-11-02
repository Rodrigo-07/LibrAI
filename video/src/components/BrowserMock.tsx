import React from 'react';
import {Img, staticFile} from 'remotion';
import {COLORS, fredoka} from '../theme';

// Moldura de navegador no estilo do mockup do manual (pág. 5): borda azul institucional, barra azul média, 3 pontos
export const BAR = 64;
export const BEZEL = 16;
export const BrowserMock: React.FC<{width: number; height: number; children: React.ReactNode; style?: React.CSSProperties}> = ({width, height, children, style}) => (
  <div style={{width, height, borderRadius: 34, background: COLORS.blue, padding: BEZEL, boxSizing: 'border-box', boxShadow: '0 40px 90px rgba(6,18,50,0.45), 0 8px 24px rgba(6,18,50,0.3)', ...style}}>
    <div style={{width: '100%', height: '100%', borderRadius: 20, overflow: 'hidden', background: COLORS.cream, display: 'flex', flexDirection: 'column'}}>
      <div style={{height: BAR, background: '#3376B8', display: 'flex', alignItems: 'center', padding: '0 24px', gap: 12, flex: '0 0 auto'}}>
        <Img src={staticFile('brand/mascot-full.png')} style={{height: 42, width: 'auto'}} />
        <span style={{fontFamily: fredoka, fontWeight: 600, fontSize: 34, color: COLORS.white}}>LibrAI</span>
        <div style={{marginLeft: 'auto', display: 'flex', gap: 10}}>
          {[0, 1, 2].map((i) => (
            <div key={i} style={{width: 14, height: 14, borderRadius: 7, background: COLORS.blue}} />
          ))}
        </div>
      </div>
      <div style={{position: 'relative', flex: 1, overflow: 'hidden'}}>{children}</div>
    </div>
  </div>
);

// Mostra uma captura real (1440 px CSS de largura) numa janela, com foco (x,y em px CSS) e zoom
export const Screen: React.FC<{src: string; viewW: number; viewH: number; fx: number; fy: number; zoom?: number; cssW?: number; style?: React.CSSProperties}> = ({src, viewW, viewH, fx, fy, zoom = 1, cssW = 1440, style}) => {
  const s = (viewW / cssW) * zoom;
  return (
    <Img
      src={staticFile(src)}
      style={{position: 'absolute', left: 0, top: 0, width: cssW, height: 'auto', transformOrigin: '0 0', transform: `translate(${viewW / 2 - fx * s}px, ${viewH / 2 - fy * s}px) scale(${s})`, ...style}}
    />
  );
};

export const Cursor: React.FC<{x: number; y: number; click?: number; scale?: number}> = ({x, y, click = 0, scale = 1}) => (
  <div style={{position: 'absolute', left: x, top: y, pointerEvents: 'none', transform: `scale(${scale * (1 - 0.12 * Math.sin(click * Math.PI))})`, transformOrigin: '0 0'}}>
    {click > 0 && click < 1 && <div style={{position: 'absolute', left: -34, top: -34, width: 68, height: 68, borderRadius: '50%', border: `5px solid ${COLORS.yellow}`, opacity: 1 - click, transform: `scale(${0.4 + click})`}} />}
    <svg width="46" height="56" viewBox="0 0 23 28" style={{filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.35))'}}>
      <path d="M2 2 L2 22 L7.5 17.2 L11 25.5 L14.6 24 L11.2 15.9 L18.5 15.6 Z" fill="#fff" stroke={COLORS.blue} strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  </div>
);
