import { useEffect, useRef, useState } from "react";
import { vLibrasilVideo } from "@/domain/routine/trails";

export function SignView({ robot, select }: { robot: boolean; select: (robot: boolean) => void }) {
  return <div role="group" aria-label="Como ver o sinal" className="flex self-center rounded-full bg-[#eaf2fb] p-1 gap-1 max-w-full">
    {[false, true].map(value => <button key={String(value)} type="button" aria-pressed={robot === value}
      onClick={() => { if (robot !== value) select(value); }}
      className={`flex items-center justify-center gap-1 min-h-10 px-2 sm:px-3 rounded-full font-head text-sm leading-tight ${robot === value ? "bg-brand text-white" : "text-deep"}`}>
      <span aria-hidden="true">{value ? "🤖" : "🎥"}</span>{value ? "Robô 3D" : "Vídeo original"}
    </button>)}
  </div>;
}

// Na conversa cada sinal tem um vídeo inteiro. Espera o fim de cada clipe,
// mesmo se a rede demorar mais que a animação correspondente.
export function OriginalSigns({ signs, moving, slow, onIndex, onFinish, onFailure }: {
  signs: string[]; moving: boolean; slow: boolean; onIndex?: (index: number) => void;
  onFinish: () => void; onFailure: () => void;
}) {
  const [part, setPart] = useState(0);
  const video = useRef<HTMLVideoElement>(null);
  const media = vLibrasilVideo(signs[part]);
  useEffect(() => {
    const el = video.current;
    if (!el) return;
    el.playbackRate = slow ? 0.6 : 1;
    if (!moving) { el.pause(); return; }
    let active = true;
    el.play().catch(() => { if (active) onFailure(); });
    return () => { active = false; };
  }, [part, moving, slow, onFailure]);
  if (media.type !== "video") return null;
  return <video key={part} ref={video} src={media.clips[0].src} muted playsInline preload="auto"
    aria-label={`Vídeo original de ${signs[part]} · V-LIBRASIL (UFPE)`} className="absolute inset-0 w-full h-full object-contain"
    onError={onFailure} onEnded={() => {
      if (part + 1 >= signs.length) onFinish();
      else { setPart(part + 1); onIndex?.(part + 1); }
    }} />;
}
