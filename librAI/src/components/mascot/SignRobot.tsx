import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "@/components/flow/useReducedMotion";
import { createMascot, Mascot, Mood, SignMotion } from "./robot3d";

export type { SignMotion } from "./robot3d";

// O robô repetindo um sinal: braços e mãos seguem os pontos rastreados no vídeo de
// referência. clock devolve o instante do vídeo para os dois andarem juntos; quando
// devolve null, o robô repete o sinal no próprio ritmo, na velocidade speed.
// mood muda o rosto do robô (olhando, pensando) enquanto as mãos seguem o sinal.
export function SignRobot({ motion, clock, speed = 1, mood = "idle", className = "", label }: {
  motion: SignMotion | null; clock?: () => number | null; speed?: number; mood?: Mood; className?: string; label?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const mascot = useRef<Mascot | null>(null);
  const reduced = useReducedMotion();
  const [failed, setFailed] = useState(false);
  const playbackClock = useRef(clock);

  useEffect(() => {
    if (!canvas.current) return;
    const created = createMascot(canvas.current, reduced);
    if (!created) { setFailed(true); return; }
    mascot.current = created;
    return () => { created.dispose(); mascot.current = null; };
  }, [reduced]);

  // Sincronizar o vídeo não deve reiniciar a pose dos braços.
  useEffect(() => { playbackClock.current = clock; }, [clock]);
  useEffect(() => {
    mascot.current?.setSign(motion, () => playbackClock.current?.() ?? null);
  }, [motion, reduced]);
  useEffect(() => { mascot.current?.setSignSpeed(speed); }, [speed, reduced]);
  useEffect(() => { mascot.current?.setMood(mood); }, [mood, reduced]);

  if (failed) {
    return <p className={`m-0 grid place-items-center text-center text-slate-600 p-4 ${className}`}>Este navegador não desenha o robô em 3D.</p>;
  }
  return <canvas ref={canvas} className={`block ${className}`} role="img" aria-label={label ?? "Robô repetindo o sinal"} />;
}
