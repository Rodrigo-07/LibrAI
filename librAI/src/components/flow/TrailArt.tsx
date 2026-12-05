import type { ReactNode } from "react";
import { INK, Robot } from "./Robot";

// Capa de cada rotina: o mascote vivendo aquele momento do dia, para a criança
// reconhecer o tema sem ler. As trilhas do alfabeto mantêm a figura própria.

const Heart = ({ x, y, s = 1, fill = "#e0607e" }: { x: number; y: number; s?: number; fill?: string }) => (
  <path transform={`translate(${x} ${y}) scale(${s})`} d="M0 10C-14 0-18-8-12-14c4-4 10-2 12 3 2-5 8-7 12-3 6 6 2 14-12 24z" fill={fill} stroke={INK} strokeWidth="3" />
);

const Star = ({ x, y, r = 6 }: { x: number; y: number; r?: number }) => (
  <path transform={`translate(${x} ${y})`} d={`M0 ${-r}L${r * 0.3} ${-r * 0.3} ${r} 0 ${r * 0.3} ${r * 0.3} 0 ${r} ${-r * 0.3} ${r * 0.3} ${-r} 0 ${-r * 0.3} ${-r * 0.3}Z`} fill="#ffe9a3" />
);

const arts: Record<string, ReactNode> = {
  acordar: (
    <>
      <g stroke="#f5be3a" strokeWidth="7" strokeLinecap="round">
        {[0, 45, 90, 135, 180, 225, 270, 315].map(a => (
          <line key={a} x1="55" y1="20" x2="55" y2="6" transform={`rotate(${a} 55 52)`} />
        ))}
      </g>
      <circle cx="55" cy="52" r="24" fill="#ffd66b" stroke="#f5be3a" strokeWidth="4" />
      <g transform="translate(30 6) scale(.9)"><Robot face="happy" left="up" right="up" /></g>
    </>
  ),
  dormir: (
    <>
      <path d="M205 14a28 28 0 1 0 20 46 22 22 0 1 1-20-46z" fill="#ffe9a3" stroke="#e0b94a" strokeWidth="3" />
      <Star x={30} y={30} /><Star x={170} y={20} r={5} /><Star x={22} y={90} r={4} />
      <g transform="translate(24 10) scale(.9)">
        <Robot face="sleep" lamp={false} right="hold"
          hat={<><path d="M44 84Q70 22 150 66Q120 52 100 70Z" fill="#7f8be0" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
            <path d="M40 92Q100 52 160 74" stroke={INK} strokeWidth="9" strokeLinecap="round" fill="none" />
            <path d="M40 92Q100 52 160 74" stroke="#fff" strokeWidth="4" strokeLinecap="round" fill="none" />
            <circle cx="150" cy="64" r="9" fill="#fff" stroke={INK} strokeWidth="3" /></>}
          inHand={<g stroke={INK} strokeWidth="3"><circle cx="96" cy="170" r="8" fill="#c98a52" /><circle cx="116" cy="170" r="8" fill="#c98a52" />
            <circle cx="106" cy="184" r="16" fill="#c98a52" /><ellipse cx="106" cy="190" rx="6" ry="4" fill="#e9c49a" strokeWidth="2" /></g>} />
      </g>
      <text x="186" y="104" fontSize="26" fontWeight="800" fill="#7f8be0" fontFamily="sans-serif">Z<tspan fontSize="18" dy="-10">z</tspan></text>
    </>
  ),
  jantar: (
    <>
      <g transform="translate(30 0) scale(.9)">
        <Robot face="happy" right="up"
          hat={<path d="M70 150h60l-6 34q-24 10-48 0z" fill="#fff" stroke={INK} strokeWidth="4" strokeLinejoin="round" />} />
        <g stroke={INK} strokeWidth="5" strokeLinecap="round"><path d="M172 104V60" /><path d="M164 60v14q8 8 16 0V60M172 60v12" fill="none" strokeWidth="4" /></g>
      </g>
      <rect x="6" y="196" width="228" height="16" rx="6" fill="#b9784a" stroke={INK} strokeWidth="4" />
      <ellipse cx="120" cy="192" rx="44" ry="10" fill="#fff" stroke={INK} strokeWidth="4" />
      <ellipse cx="110" cy="186" rx="14" ry="6" fill="#e5733a" /><ellipse cx="132" cy="187" rx="11" ry="5" fill="#68b36b" />
      <path d="M190 160h20l-3 34h-14z" fill="#cfe7fb" stroke={INK} strokeWidth="4" strokeLinejoin="round" /><path d="M193 172h14l-2 20h-10z" fill="#7cc3f0" />
    </>
  ),
  sentir: (
    <g transform="translate(24 8) scale(.9)">
      <Robot face="ouch" right="hold"
        hat={<g transform="rotate(-30 128 92)"><rect x="110" y="84" width="38" height="14" rx="7" fill="#f6c99b" stroke={INK} strokeWidth="3" />
          <rect x="122" y="84" width="14" height="14" fill="#e9b07c" /></g>}
        inHand={<Heart x={104} y={182} s={1.6} />} />
      <path d="M70 116q-4 8 0 12q4-4 0-12z" fill="#7cc3f0" />
    </g>
  ),
  familia: (
    <>
      <Heart x={120} y={34} s={1.4} />
      <g transform="translate(112 75) scale(.52)"><Robot right="wave" face="happy" /></g>
      <g transform="translate(0 22) scale(.78)"><Robot right="reach" face="happy" /></g>
    </>
  ),
  escola: (
    <>
      <rect x="10" y="12" width="78" height="46" rx="4" fill="#2f6b4f" stroke="#8f5833" strokeWidth="4" />
      <text x="20" y="44" fontSize="20" fontWeight="800" fill="#fff" fontFamily="sans-serif">ABC</text>
      <g transform="translate(36 10) scale(.88)">
        <rect x="140" y="140" width="46" height="62" rx="14" fill="#e5733a" stroke={INK} strokeWidth="5" />
        <Robot face="happy" right="hold"
          hat={<path d="M70 152l8 56M130 152l-8 56" stroke="#c4471f" strokeWidth="7" strokeLinecap="round" />}
          inHand={<g stroke={INK} strokeWidth="3.5" strokeLinejoin="round">
            <path d="M104 178q-14-6-30-2v34q16-4 30 2z" fill="#fff" /><path d="M104 178q14-6 30-2v34q-16-4-30 2z" fill="#fff" />
            <path d="M74 176v34M134 176v34" stroke="#d9534f" strokeWidth="4" /></g>} />
      </g>
    </>
  ),
};

export function hasTrailArt(trailId: string) {
  return trailId in arts;
}

export function TrailArt({ trailId, className = "" }: { trailId: string; className?: string }) {
  return (
    <svg viewBox="0 0 240 250" className={`overflow-visible ${className}`} aria-hidden="true">
      {arts[trailId]}
    </svg>
  );
}
