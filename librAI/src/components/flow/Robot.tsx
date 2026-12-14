import { useMemo, type ReactNode } from "react";
import { robotImage } from "@/components/mascot/robotImage";
import { useProgress } from "@/domain/routine/progress";

// O robô da LibrAI de corpo inteiro, desenhado em SVG para ficar solto na cena.
// Coordenadas de 0 a 200 na largura e de 0 a 250 na altura. A mão direita é
// desenhada por último, na frente do corpo e da cabeça.

export const INK = "#12295a";
const BODY = "#3f7fd0";
const LIGHT = "#5b97e0";

export type RobotFace = "smile" | "happy" | "sleep" | "ouch" | "think" | "sad";
export type RobotArm = "wave" | "down" | "up" | "hold" | "reach";

interface RobotProps {
  face?: RobotFace;
  left?: Exclude<RobotArm, "wave" | "hold" | "reach">;
  right?: RobotArm;
  lamp?: boolean;
  waveClass?: string;     // animação da mão que acena
  hat?: ReactNode;        // gorro, curativo e outros enfeites por cima da cabeça
  inHand?: ReactNode;     // o que a mão direita segura na frente do corpo
  accessory?: string | null; // enfeite ganho na caixa surpresa
}

// Enfeites das caixas surpresa, nas mesmas coordenadas do robô.
export function Accessory({ id }: { id: string }) {
  switch (id) {
    case "festa": return (
      <g transform="rotate(-18 66 70)">
        <path d="M44 74 L66 12 L88 74 Z" fill="#e0607e" stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
        <path d="M52 52 L80 52 M48 64 L84 64" stroke="#ffdb7b" strokeWidth="5" />
        <circle cx="66" cy="10" r="8" fill="#f5be3a" stroke={INK} strokeWidth="4" />
      </g>
    );
    case "oculos": return (
      <g>
        <path d="M60 96 H140" stroke={INK} strokeWidth="5" />
        <rect x="60" y="92" width="36" height="24" rx="10" fill="#1b1b2b" stroke={INK} strokeWidth="4" />
        <rect x="104" y="92" width="36" height="24" rx="10" fill="#1b1b2b" stroke={INK} strokeWidth="4" />
        <path d="M68 98 l8 -2 M112 98 l8 -2" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".7" />
      </g>
    );
    case "coroa": return (
      <path d="M48 72 L54 34 L70 54 L84 28 L92 56 H108 L116 28 L130 54 L146 34 L152 72 Z" fill="#f5be3a" stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
    );
    case "gravata": return (
      <g>
        <path d="M100 160 L74 146 V176 Z M100 160 L126 146 V176 Z" fill={"#d9534f"} stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
        <rect x="92" y="152" width="16" height="16" rx="5" fill="#b8383a" stroke={INK} strokeWidth="4" />
      </g>
    );
    case "fones": return (
      <g>
        <path d="M30 104 Q30 50 100 50 Q170 50 170 104" stroke={INK} strokeWidth="9" fill="none" strokeLinecap="round" />
        <path d="M30 104 Q30 50 100 50 Q170 50 170 104" stroke="#e5733a" strokeWidth="4" fill="none" strokeLinecap="round" />
        <rect x="16" y="90" width="26" height="44" rx="12" fill="#e5733a" stroke={INK} strokeWidth="5" />
        <rect x="158" y="90" width="26" height="44" rx="12" fill="#e5733a" stroke={INK} strokeWidth="5" />
      </g>
    );
    case "flor": return (
      <g>
        {[0, 72, 144, 216, 288].map(angle => (
          <ellipse key={angle} cx="146" cy="56" rx="9" ry="15" fill="#fff" stroke={INK} strokeWidth="3.5" transform={`rotate(${angle} 146 70)`} />
        ))}
        <circle cx="146" cy="70" r="9" fill="#f5be3a" stroke={INK} strokeWidth="3.5" />
      </g>
    );
    case "bone": return (
      <g>
        <path d="M42 86 Q42 48 100 48 Q158 48 158 86 Z" fill="#d9534f" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <path d="M150 84 Q184 80 192 92 L150 92 Z" fill="#b8383a" stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
        <circle cx="100" cy="50" r="6" fill="#b8383a" stroke={INK} strokeWidth="3.5" />
      </g>
    );
    case "cachecol": return (
      <g>
        <rect x="54" y="142" width="92" height="20" rx="10" fill="#68b36b" stroke={INK} strokeWidth="4.5" />
        <rect x="116" y="152" width="20" height="42" rx="6" fill="#68b36b" stroke={INK} strokeWidth="4.5" />
        <path d="M74 144 v16 M94 144 v16 M120 170 h12 M120 182 h12" stroke="#fff" strokeWidth="4" opacity=".8" />
      </g>
    );
    case "bigode": return (
      <path d="M100 116 C92 106 78 106 70 116 C66 120 60 118 58 113 C58 124 72 128 84 124 C92 122 98 120 100 118 C102 120 108 122 116 124 C128 128 142 124 142 113 C140 118 134 120 130 116 C122 106 108 106 100 116 Z"
        fill="#3b2a20" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
    );
    case "estrela": return (
      <path d="M100 -22 L106 -8 L121 -7 L110 3 L113 18 L100 10 L87 18 L90 3 L79 -7 L94 -8 Z" fill="#f5be3a" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
    );
    default: return null;
  }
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

// Onde o retrato 3D entra nas coordenadas do desenho (0 a 210 por 0 a 250), para a
// cabeça cair no mesmo lugar e os enfeites, o gorro e o que a mão segura servirem.
export const SHOT_BOX = {x: -20.75, y: -1.25, width: 241.5, height: 287.5};

// O robô da LibrAI é o robô 3D. Aqui ele entra como imagem dentro do mesmo SVG de sempre;
// sem WebGL, volta o desenho plano.
export function Robot(props: RobotProps) {
  const { face = "smile", left = "down", right = "wave", lamp = true, hat, inHand, accessory } = props;
  const src = useMemo(() => robotImage({face, right: right === "wave" || right === "down" || right === "up" || right === "hold" || right === "reach" ? right : "wave", left, lamp}),
    [face, right, left, lamp]);
  if (!src) return <FlatRobot {...props} />;
  return (
    <g>
      <image href={src} {...SHOT_BOX} />
      {hat}
      {accessory && <Accessory id={accessory} />}
      {inHand}
    </g>
  );
}

function FlatRobot({ face = "smile", left = "down", right = "wave", lamp = true, waveClass = "", hat, inHand, accessory }: RobotProps) {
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
        : face === "think"
          // Olhando para cima, pensando no que tem na caixa.
          ? <><ellipse cx="86" cy="98" rx="6" ry="9" fill={INK} /><ellipse cx="122" cy="98" rx="6" ry="9" fill={INK} /><path d="M112 84l18-4" stroke={INK} strokeWidth="4" strokeLinecap="round" /></>
          : <><ellipse cx="82" cy="104" rx="6" ry="9" fill={INK} /><ellipse cx="118" cy="104" rx="6" ry="9" fill={INK} /></>}
      {face === "sad" && <><path d="M86 128q14-12 28 0" stroke={INK} strokeWidth="5" fill="none" strokeLinecap="round" /><path d="M70 94l14-6M130 94l-14-6" stroke={INK} strokeWidth="4" strokeLinecap="round" /><path d="M76 114q-3 6 0 9q3-3 0-9z" fill="#7cc3f0" /></>}
      {face === "think" && <path d="M88 126q6-5 12 0t12 0" stroke={INK} strokeWidth="5" fill="none" strokeLinecap="round" />}
      {face === "happy" && <path d="M84 118q16 18 32 0z" fill={INK} stroke={INK} strokeWidth="4" strokeLinejoin="round" />}
      {face === "smile" && <path d="M86 122q14 11 28 0" stroke={INK} strokeWidth="5" fill="none" strokeLinecap="round" />}
      {face === "sleep" && <ellipse cx="100" cy="124" rx="6" ry="5" fill={INK} />}
      {face === "ouch" && <path d="M88 126q12-8 24 0" stroke={INK} strokeWidth="5" fill="none" strokeLinecap="round" />}
      {hat}
      {accessory && <Accessory id={accessory} />}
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

// O mascote da criança: usa o enfeite escolhido, salvo no progresso.
export function Mascot({ className = "", still = false, accessory, face, right, inHand }: {
  className?: string; still?: boolean; accessory?: string | null; face?: RobotFace; right?: RobotArm; inHand?: ReactNode;
}) {
  const worn = useProgress().rewards.accessory;
  return (
    <svg viewBox="0 0 210 250" className={`overflow-visible ${className}`} aria-hidden="true">
      <Robot waveClass={still ? "" : "wave"} accessory={accessory === undefined ? worn : accessory} face={face} right={right} inHand={inHand} />
    </svg>
  );
}
