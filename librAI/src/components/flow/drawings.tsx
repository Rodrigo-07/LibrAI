import type { ReactElement } from "react";
import type { IssueGroup } from "@/hooks/useSignClip";

// Desenhos de traço para as telas da criança, no lugar de emojis e palavras:
// gravar, acertou, não deu, pular e a figura de cada ajuste do sinal.

type Props = { className?: string };
const stroke = { fill: "none", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round" } as const;

export const PlayDrawing = ({ className = "w-8 h-8" }: Props) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true"><path d="M8 4.8v14.4c0 .8.9 1.3 1.6.9l11-7.2a1 1 0 0 0 0-1.8l-11-7.2C8.9 3.5 8 4 8 4.8z" /></svg>
);

export const PauseDrawing = ({ className = "w-6 h-6" }: Props) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1.5" /><rect x="14" y="5" width="4" height="14" rx="1.5" /></svg>
);

export const CheckDrawing = ({ className = "w-8 h-8" }: Props) => (
  <svg viewBox="0 0 24 24" className={className} {...stroke} strokeWidth="3.4" aria-hidden="true"><path d="M4.5 12.5l5 5L19.5 7" /></svg>
);

export const CrossDrawing = ({ className = "w-8 h-8" }: Props) => (
  <svg viewBox="0 0 24 24" className={className} {...stroke} strokeWidth="3.4" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
);

export const SkipDrawing = ({ className = "w-7 h-7" }: Props) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
    <path d="M4 6.2v11.6c0 .8.9 1.2 1.5.7L12 13v4.8c0 .8.9 1.2 1.5.7l7-5.8a1 1 0 0 0 0-1.4l-7-5.8c-.6-.5-1.5-.1-1.5.7V11L5.5 5.5C4.9 5 4 5.4 4 6.2z" />
  </svg>
);

export const AgainDrawing = ({ className = "w-8 h-8" }: Props) => (
  <svg viewBox="0 0 24 24" className={className} {...stroke} strokeWidth="2.8" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7" /><path d="M4 4v4.5h4.5" /></svg>
);

export const NextDrawing = ({ className = "w-8 h-8" }: Props) => (
  <svg viewBox="0 0 24 24" className={className} {...stroke} strokeWidth="3" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
);

// Tartaruga: câmera lenta.
export const TurtleDrawing = ({ className = "w-6 h-6" }: Props) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path d="M3.5 15.5a7.5 6.5 0 0 1 15 0z" fill="#468159" />
    <path d="M7 15.5l2.5-5 3 0 2.5 5M8.5 12.5h7" fill="none" stroke="#2c5a3c" strokeWidth="1.2" strokeLinejoin="round" />
    <circle cx="20" cy="13.5" r="2.2" fill="#6aa97a" /><circle cx="20.6" cy="13" r=".5" fill="#12295a" />
    <path d="M6 15.5v2.5M15.5 15.5v2.5" stroke="#6aa97a" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

// Criança (as mãos dela no replay, em azul) e o vídeo (as mãos da pessoa, em verde).
export const ChildDrawing = ({ className = "w-5 h-5" }: Props) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true"><circle cx="12" cy="7" r="4" /><path d="M4.5 21a7.5 7.5 0 0 1 15 0z" /></svg>
);
export const VideoDrawing = ({ className = "w-5 h-5" }: Props) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <rect x="2.5" y="4.5" width="19" height="15" rx="3.5" fill="currentColor" /><path d="M10 9v6l5-3z" fill="#fff" />
  </svg>
);

// Gravando: ponto vermelho que pulsa.
export const RecDrawing = ({ className = "w-8 h-8" }: Props) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true"><circle cx="12" cy="12" r="9" fill="#fff" /><circle cx="12" cy="12" r="6" fill="#c8503f" /></svg>
);

// Ombros na imagem: pessoa com setas para trás.
export const StepBackDrawing = ({ className = "w-8 h-8" }: Props) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <circle cx="12" cy="8" r="3.2" fill="currentColor" /><path d="M6 20a6 6 0 0 1 12 0z" fill="currentColor" />
    <path d="M3.5 9l-2 2.5 2 2.5M20.5 9l2 2.5-2 2.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

// Estrelinhas em volta do selo de acerto.
export const Sparkles = ({ className = "" }: Props) => (
  <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
    {[[12, 18, 9], [86, 14, 11], [92, 70, 8], [8, 78, 7], [50, 4, 6]].map(([x, y, r], i) => (
      <path key={i} fill="#f5be3a" stroke="#c99620" strokeWidth="1"
        d={`M${x} ${y - r}L${x + r * 0.3} ${y - r * 0.3}L${x + r} ${y}L${x + r * 0.3} ${y + r * 0.3}L${x} ${y + r}L${x - r * 0.3} ${y + r * 0.3}L${x - r} ${y}L${x - r * 0.3} ${y - r * 0.3}Z`} />
    ))}
  </svg>
);

// ---------- Figura de cada ajuste ----------
const arrow = (d: string) => <path d={d} {...stroke} strokeWidth="2.6" />;
const palm = <rect x="7" y="11" width="10" height="9" rx="3.5" fill="currentColor" />;
const finger = (x: number, top: number) => <path d={`M${x} 12V${top}`} {...stroke} strokeWidth="2.4" />;
const openHand = <>{palm}{finger(8.6, 5)}{finger(11.2, 3.5)}{finger(13.8, 4)}{finger(16.2, 6)}<path d="M7.5 15L4.5 11.5" {...stroke} strokeWidth="2.4" /></>;
const fist = <><rect x="6.5" y="8" width="11" height="12" rx="4" fill="currentColor" /><path d="M9 11h6M9 14h6" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" /></>;

const ISSUE_DRAWING: Record<string, ReactElement> = {
  "location.low": arrow("M12 20V4M6 10l6-6 6 6"),
  "location.high": arrow("M12 4v16M6 14l6 6 6-6"),
  "location.out": <>{arrow("M2.5 12h6M6 9l3 3-3 3")}{arrow("M21.5 12h-6M18 9l-3 3 3 3")}</>,
  "location.in": <>{arrow("M9 12H2.5M5.5 9l-3 3 3 3")}{arrow("M15 12h6.5M18.5 9l3 3-3 3")}</>,
  "movement.small": <>{arrow("M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4")}</>,
  "movement.large": <>{arrow("M2 12h7M6 9l3 3-3 3")}{arrow("M22 12h-7M18 9l-3 3 3 3")}</>,
  "movement.direction": arrow("M5 9a8 8 0 0 1 14 0M19 15a8 8 0 0 1-14 0M19 4v5h-5M5 20v-5h5"),
  "movement.repeat": arrow("M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3M18 3v4h-4M6 21v-4h4"),
  "handshape.open": openHand,
  "handshape.close": fist,
  "handshape.extend": <>{fist}{finger(9.5, 2.5)}</>,
  "handshape.curl": <>{fist}<path d="M9.5 8.5V4.5a2.5 2.5 0 0 1 4 1" {...stroke} strokeWidth="2.4" /></>,
  "handshape.pinch": <>{palm}<circle cx="10" cy="7" r="3" {...stroke} strokeWidth="2.4" />{finger(13.8, 5)}{finger(16.2, 6.5)}</>,
  "orientation.fingers": <>{palm}{finger(12, 4)}{arrow("M3.5 9a9 9 0 0 1 3-4.5M20.5 9a9 9 0 0 0-3-4.5M5 5h2v2")}</>,
  "orientation.palm": <>{openHand}{arrow("M2.5 20a9 9 0 0 0 19 0M18.5 22.5l3-2.5-3.5-1")}</>,
};
const GROUP_DRAWING: Record<IssueGroup, ReactElement> = {
  hands: <>{openHand}</>,
  location: <><circle cx="12" cy="10" r="5" {...stroke} strokeWidth="2.6" /><path d="M12 15v6" {...stroke} strokeWidth="2.6" /></>,
  movement: ISSUE_DRAWING["movement.small"],
  handshape: openHand,
  orientation: ISSUE_DRAWING["orientation.palm"],
};

export function IssueDrawing({ code, group, className = "w-10 h-10" }: { code?: string; group?: IssueGroup; className?: string }) {
  if (code === "movement.fast") return <TurtleDrawing className={className} />;
  const art = (code && ISSUE_DRAWING[code]) ?? (group ? GROUP_DRAWING[group] : openHand);
  return <svg viewBox="0 0 24 24" className={className} aria-hidden="true">{art}</svg>;
}
