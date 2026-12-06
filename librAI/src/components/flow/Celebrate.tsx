import { useMemo } from "react";
import { useReducedMotion } from "./useReducedMotion";

const colors = ["#f5be3a", "#1d458d", "#ffdb7b", "#468159", "#e5733a", "#9bc9ef"];

// Confete de acerto. Com movimento reduzido, a celebração fica só no ✓.
export function Celebrate({ burst }: { burst: number }) {
  const reduced = useReducedMotion();
  const pieces = useMemo(() => Array.from({length: 36}, (_, i) => ({
    left: Math.random() * 100,
    delay: Math.random() * 0.25,
    drift: Math.random() * 160 - 80,
    color: colors[i % colors.length],
  })), [burst]);
  if (!burst || reduced) return null;
  return (
    <div key={burst} className="fixed inset-0 pointer-events-none overflow-hidden z-50" aria-hidden="true">
      {pieces.map((piece, i) => (
        <i key={i} className="confetti-piece" style={{
          left: piece.left + "%", background: piece.color, animationDelay: piece.delay + "s",
          ["--drift" as string]: piece.drift + "px",
        }} />
      ))}
    </div>
  );
}
