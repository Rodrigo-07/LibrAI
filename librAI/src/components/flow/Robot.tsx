import type { ReactNode } from "react";

// O robô da LibrAI de corpo inteiro, desenhado em SVG para ficar solto na cena.
// Coordenadas de 0 a 200 na largura e de 0 a 250 na altura. A mão direita é
// desenhada por último, na frente do corpo e da cabeça.

export const INK = "#12295a";
const BODY = "#3f7fd0";
const LIGHT = "#5b97e0";

export type RobotFace = "smile" | "happy" | "sleep" | "ouch";
export type RobotArm = "wave" | "down" | "up" | "hold" | "reach";

interface RobotProps {
  face?: RobotFace;
  left?: Exclude<RobotArm, "wave" | "hold" | "reach">;
  right?: RobotArm;
  lamp?: boolean;
  waveClass?: string;     // animação da mão que acena
  hat?: ReactNode;        // gorro, curativo e outros enfeites por cima da cabeça
  inHand?: ReactNode;     // o que a mão direita segura na frente do corpo
}

function Arm({ d }: { d: string }) {
  return (
    <>
      <path d={d} stroke={INK} strokeWidth="18" strokeLinecap="round" fill="none" />
      <path d={d} stroke={BODY} strokeWidth="9" strokeLinecap="round" fill="none" />
    </>
  );
}

const Mitten = ({ x, y }: { x: number; y: number }) => <circle cx={x} cy={y} r="10" fill={LIGHT} stroke={INK} strokeWidth="5" />;

function OpenHand({ x, y }: { x: number; y: number }) {
  // Palma aberta com quatro dedos e o polegar, centrada em (x, y).
  return (
    <g fill={LIGHT} stroke={INK} strokeWidth="4.5">
      {[-12, -4, 4, 12].map((dx, i) => (
        <rect key={dx} x={x + dx - 4} y={y - (i === 0 || i === 3 ? 24 : 30)} width="9" height="28" rx="4.5" transform={`rotate(${dx * 0.8} ${x + dx} ${y})`} />
      ))}
      <rect x={x - 15} y={y - 8} width="30" height="24" rx="11" />
      <rect x={x - 22} y={y - 4} width="9" height="18" rx="4.5" transform={`rotate(-35 ${x - 18} ${y + 5})`} />
    </g>
  );
}

export function Robot({ face = "smile", left = "down", right = "wave", lamp = true, waveClass = "", hat, inHand }: RobotProps) {
  return (
    <g>
      <path d="M100 2v10M72 12l6 8M128 12l-6 8" stroke={INK} strokeWidth="5" strokeLinecap="round" opacity={lamp ? 1 : 0} />
      <circle cx="100" cy="38" r="17" fill={lamp ? "#f5be3a" : "#d9dee8"} stroke={INK} strokeWidth="5" />
      <path d="M100 52V36M94 40l6 6 6-6" stroke={INK} strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="90" y="52" width="20" height="12" rx="3" fill={LIGHT} stroke={INK} strokeWidth="5" />
      {/* pernas e pés */}
      <rect x="72" y="200" width="20" height="30" rx="8" fill={BODY} stroke={INK} strokeWidth="5" />
      <rect x="108" y="200" width="20" height="30" rx="8" fill={BODY} stroke={INK} strokeWidth="5" />
      <path d="M62 238q0-12 20-12t16 12z" fill={INK} />
      <path d="M102 238q-4-12 16-12t20 12z" fill={INK} />
      {/* braço esquerdo, atrás do corpo */}
      {left === "down" && <><Arm d="M62 170q-22 12-20 34" /><Mitten x={42} y={208} /></>}
      {left === "up" && <><Arm d="M62 168q-30-10-34-48" /><Mitten x={28} y={116} /></>}
      {right === "down" && <><Arm d="M138 170q22 12 20 34" /><Mitten x={158} y={208} /></>}
      {right === "reach" && <><Arm d="M138 170q26 4 34 32" /><Mitten x={172} y={206} /></>}
      {/* corpo */}
      <rect x="56" y="150" width="88" height="62" rx="24" fill={BODY} stroke={INK} strokeWidth="5" />
      <path d="M100 194c-9-7-13-11-13-16a6 6 0 0 1 13-3 6 6 0 0 1 13 3c0 5-4 9-13 16z" fill="#f5be3a" stroke={INK} strokeWidth="3" />
      {/* cabeça */}
      <rect x="22" y="94" width="20" height="36" rx="9" fill={LIGHT} stroke={INK} strokeWidth="5" />
      <rect x="158" y="94" width="20" height="36" rx="9" fill={LIGHT} stroke={INK} strokeWidth="5" />
      <rect x="36" y="62" width="128" height="92" rx="34" fill={BODY} stroke={INK} strokeWidth="5" />
      <rect x="52" y="76" width="96" height="64" rx="24" fill="#a6d2f4" stroke={INK} strokeWidth="5" />
      {face === "sleep" || face === "ouch"
        ? <path d={face === "sleep" ? "M74 104q8 7 16 0M110 104q8 7 16 0" : "M74 98l12 6-12 6M126 98l-12 6 12 6"} stroke={INK} strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        : <><ellipse cx="82" cy="104" rx="6" ry="9" fill={INK} /><ellipse cx="118" cy="104" rx="6" ry="9" fill={INK} /></>}
      {face === "happy" && <path d="M84 118q16 18 32 0z" fill={INK} stroke={INK} strokeWidth="4" strokeLinejoin="round" />}
      {face === "smile" && <path d="M86 122q14 11 28 0" stroke={INK} strokeWidth="5" fill="none" strokeLinecap="round" />}
      {face === "sleep" && <ellipse cx="100" cy="124" rx="6" ry="5" fill={INK} />}
      {face === "ouch" && <path d="M88 126q12-8 24 0" stroke={INK} strokeWidth="5" fill="none" strokeLinecap="round" />}
      {hat}
      {/* braço direito, na frente do corpo e da cabeça */}
      {right === "wave" && (
        <g className={waveClass} style={{transformOrigin: "140px 168px"}}>
          <Arm d="M138 168q34-4 46-42" />
          <OpenHand x={186} y={112} />
        </g>
      )}
      {right === "up" && <><Arm d="M138 168q30-10 34-48" /><Mitten x={172} y={116} /></>}
      {right === "hold" && <><Arm d="M140 174q8 22-20 26" />{inHand}<Mitten x={116} y={200} /></>}
    </g>
  );
}

export function Mascot({ className = "", still = false }: { className?: string; still?: boolean }) {
  return (
    <svg viewBox="0 0 210 250" className={`overflow-visible ${className}`} aria-hidden="true">
      <Robot waveClass={still ? "" : "wave"} />
    </svg>
  );
}
