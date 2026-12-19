import { useEffect, useRef, useState } from "react";
import { HandPoints, IssueGroup, Replay } from "@/hooks/useSignClip";
import { useReducedMotion } from "@/components/flow/useReducedMotion";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { ChildDrawing, PauseDrawing, PlayDrawing, TurtleDrawing, VideoDrawing } from "@/components/flow/drawings";

// Replay do sinal: as mãos de quem gravou (azul) sobre as mãos do vídeo de
// referência (verde), já alinhadas no tempo. As medidas vêm em larguras de
// ombro a partir do centro dos ombros. O desenho é espelhado, como a câmera.

const BONES: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17],
];
const VIEW = { left: -1.8, right: 1.8, top: -1.9, bottom: 1.5 };
const USER = "#1d458d";
const REFERENCE = "#3c9a5f";
const FRAME_MS = 110;

type Track = Replay["user"];

function mix(a: HandPoints, b: HandPoints, t: number): HandPoints {
  if (!a || !b) return t < 0.5 ? a : b;
  return a.map(([x, y], i) => [x + (b[i][0] - x) * t, y + (b[i][1] - y) * t] as [number, number]);
}

function draw(canvas: HTMLCanvasElement, replay: Replay, position: number, highlight?: IssueGroup) {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const width = canvas.clientWidth, height = canvas.clientHeight;
  if (!width || !height) return;
  if (canvas.width !== Math.round(width * ratio)) { canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio); }
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const scale = Math.min(width / (VIEW.right - VIEW.left), height / (VIEW.bottom - VIEW.top)) * ratio;
  const originX = canvas.width / 2 + ((VIEW.left + VIEW.right) / 2) * scale;
  const originY = canvas.height / 2 - ((VIEW.top + VIEW.bottom) / 2) * scale;
  const px = (x: number) => originX - x * scale;            // espelhado
  const py = (y: number) => originY + y * scale;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Corpo de apoio: cabeça, ombros e tronco, na altura da cabeça de quem gravou.
  const head = replay.head.user || 0.62;
  ctx.fillStyle = "#dfe9f6";
  ctx.strokeStyle = "#b9cbe3";
  ctx.lineWidth = 2 * ratio;
  ctx.beginPath();
  ctx.roundRect(px(0.62), py(-0.08), 1.24 * scale, 1.9 * scale, 0.3 * scale);
  ctx.fill(); ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(px(0), py(-head * 0.98), 0.33 * scale, 0.4 * scale, 0, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();

  const steps = replay.user.length;
  const index = Math.min(Math.floor(position), steps - 1);
  const next = Math.min(index + 1, steps - 1);
  const t = position - index;

  const trail = (track: Track, color: string) => {
    for (const side of [0, 1] as const) {
      ctx.beginPath();
      let started = false;
      for (const frame of track) {
        const hand = frame[side];
        if (!hand) { started = false; continue; }
        const x = px(hand[9][0]), y = py(hand[9][1]);
        if (started) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        started = true;
      }
      ctx.strokeStyle = color;
      ctx.globalAlpha = highlight === "movement" || highlight === "location" ? 0.5 : 0.22;
      ctx.lineWidth = (highlight === "movement" ? 5 : 3) * ratio;
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.setLineDash(color === REFERENCE ? [6 * ratio, 6 * ratio] : []);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }
  };

  const hands = (track: Track, color: string, alpha: number) => {
    for (const side of [0, 1] as const) {
      const hand = mix(track[index][side], track[next][side], t);
      if (!hand) continue;
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = (highlight === "handshape" || highlight === "orientation" ? 5 : 4) * ratio;
      ctx.lineCap = "round";
      ctx.beginPath();
      for (const [a, b] of BONES) { ctx.moveTo(px(hand[a][0]), py(hand[a][1])); ctx.lineTo(px(hand[b][0]), py(hand[b][1])); }
      ctx.stroke();
      for (const tip of [4, 8, 12, 16, 20]) {
        ctx.beginPath();
        ctx.arc(px(hand[tip][0]), py(hand[tip][1]), 3.5 * ratio, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  };

  trail(replay.reference, REFERENCE);
  trail(replay.user, USER);
  hands(replay.reference, REFERENCE, 0.85);
  hands(replay.user, USER, 1);

  // Seta do lugar: da mão de quem gravou até onde a mão do vídeo está.
  if (highlight === "location") {
    for (const side of [0, 1] as const) {
      const mine = replay.user[index][side], model = replay.reference[index][side];
      if (!mine || !model) continue;
      const fromX = px(mine[9][0]), fromY = py(mine[9][1]), toX = px(model[9][0]), toY = py(model[9][1]);
      const length = Math.hypot(toX - fromX, toY - fromY);
      if (length < 0.25 * scale) continue;
      const angle = Math.atan2(toY - fromY, toX - fromX);
      ctx.strokeStyle = ctx.fillStyle = "#c75608";
      ctx.lineWidth = 5 * ratio;
      ctx.beginPath(); ctx.moveTo(fromX, fromY); ctx.lineTo(toX, toY); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(toX, toY);
      ctx.lineTo(toX - 14 * ratio * Math.cos(angle - 0.5), toY - 14 * ratio * Math.sin(angle - 0.5));
      ctx.lineTo(toX - 14 * ratio * Math.cos(angle + 0.5), toY - 14 * ratio * Math.sin(angle + 0.5));
      ctx.closePath(); ctx.fill();
    }
  }
}

interface ReplayProps { replay: Replay; highlight?: IssueGroup; className?: string }

// Se o desenho falhar, some só o replay: a prática e o texto do ajuste continuam.
export function SkeletonReplay(props: ReplayProps) {
  if (!props.replay?.user?.length || props.replay.user.length !== props.replay.reference?.length) return <ReplayUnavailable className={props.className} />;
  return (
    <ErrorBoundary resetKey={props.replay} fallback={<ReplayUnavailable className={props.className} />}>
      <ReplayPlayer {...props} />
    </ErrorBoundary>
  );
}

function ReplayUnavailable({ className = "" }: { className?: string }) {
  return (
    <div className={`grid place-items-center text-center text-slate-600 ${className}`} role="status">
      <p className="m-0 px-3"><VideoDrawing className="block mx-auto w-10 h-10 text-brand" />O replay deste sinal não pôde ser desenhado. Vejam o vídeo e gravem de novo.</p>
    </div>
  );
}

function ReplayPlayer({ replay, highlight, className = "" }: ReplayProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();
  const steps = replay.user.length;
  const [playing, setPlaying] = useState(!reduced);
  const [slow, setSlow] = useState(false);
  const [position, setPosition] = useState(reduced ? Math.floor(steps / 2) : 0);
  const current = useRef(position);

  useEffect(() => { current.current = position; }, [position]);

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      // O primeiro timestamp pode anteceder o início do efeito no mesmo quadro.
      const step = Math.max(0, now - last) / (FRAME_MS * (slow ? 3 : 1));
      last = now;
      // Uma pausa curta no fim antes de recomeçar.
      let next = current.current + step;
      if (next >= steps + 4) next = 0;
      current.current = next;
      setPosition(next);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, slow, steps]);

  useEffect(() => {
    if (canvas.current) draw(canvas.current, replay, Math.min(position, steps - 1), highlight);
  }, [replay, position, highlight, steps]);

  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      <canvas ref={canvas} className="w-full flex-1 min-h-0 rounded-2xl bg-[#f3f8fe]" role="img"
        aria-label="Replay: as suas mãos em azul e as mãos do vídeo em verde" />
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => setPlaying(on => !on)} aria-label={playing ? "Pausar o replay" : "Tocar o replay"}
          className="w-10 h-10 shrink-0 rounded-full bg-white border-2 border-[#9cb1cd] text-brand grid place-items-center">{playing ? <PauseDrawing className="w-5 h-5" /> : <PlayDrawing className="w-5 h-5" />}</button>
        <button type="button" onClick={() => setSlow(on => !on)} aria-pressed={slow} aria-label="Câmera lenta" title="Câmera lenta"
          className={`w-10 h-10 shrink-0 rounded-full border-2 text-lg grid place-items-center ${slow ? "bg-sun border-gold" : "bg-white border-[#9cb1cd]"}`}><TurtleDrawing className="w-7 h-7" /></button>
        <input type="range" min={0} max={steps - 1} step={1} value={Math.min(Math.round(position), steps - 1)} aria-label="Momento do sinal"
          onChange={event => { setPlaying(false); setPosition(Number(event.target.value)); }} className="flex-1 min-w-0 accent-[#1d458d]" />
      </div>
      {/* Legenda por figuras: a criança (azul) e o vídeo (verde). */}
      <p className="m-0 flex flex-wrap justify-center gap-x-5">
        <span className="flex items-center gap-1.5"><span className="w-4 h-4 rounded-full" style={{background: USER}} aria-hidden="true" /><ChildDrawing className="w-6 h-6 text-[#1d458d]" /><span className="sr-only">você</span></span>
        <span className="flex items-center gap-1.5"><span className="w-4 h-4 rounded-full" style={{background: REFERENCE}} aria-hidden="true" /><VideoDrawing className="w-6 h-6 text-[#3c9a5f]" /><span className="sr-only">vídeo</span></span>
      </p>
    </div>
  );
}
