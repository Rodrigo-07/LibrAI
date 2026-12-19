import { useEffect, useRef, useState } from "react";
import { Mascot as FlatMascot } from "@/components/flow/Robot";
import { useReducedMotion } from "@/components/flow/useReducedMotion";
import { createMascot, Mascot, Mood } from "./robot3d";

export type { Mood } from "./robot3d";

// O robô em 3D. mood escolhe o que ele faz agora (acenar, apontar, contar nos dedos,
// pensar, comemorar). Sem WebGL, aparece o robô desenhado de sempre.
export function Mascot3D({ mood = "idle", className = "", label }: { mood?: Mood; className?: string; label?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const mascot = useRef<Mascot | null>(null);
  const reduced = useReducedMotion();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!canvas.current) return;
    const created = createMascot(canvas.current, reduced);
    if (!created) { setFailed(true); return; }
    mascot.current = created;
    return () => { created.dispose(); mascot.current = null; };
  }, [reduced]);

  useEffect(() => { mascot.current?.setMood(mood); }, [mood, reduced, failed]);

  if (failed) return <FlatMascot className={className} still={reduced} face={mood === "cheer" ? "happy" : mood === "sad" ? "sad" : mood === "think" ? "think" : "smile"} />;
  return <canvas ref={canvas} className={`block ${className}`} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} />;
}
