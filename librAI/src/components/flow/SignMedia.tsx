import { SignView } from "./SignView";
import { SignRobot, type SignMotion } from "@/components/mascot/SignRobot";
import { loadMotion } from "@/domain/conversa/phrase";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Sign } from "@/domain/routine/trails";
import { useReducedMotion } from "./useReducedMotion";

let preferRobot = false;

// Referência do sinal com repetir, pausar e câmera lenta.
// Letras usam GIFs; palavras usam vídeos do V-LIBRASIL ou do INES.
// Repetir troca a URL do GIF para que ele recomece do primeiro quadro.
// A câmera lenta desenha os quadros num canvas com ImageDecoder, quando o
// navegador oferece essa API; sem ela, o botão não aparece.

const blobs = new Map<string, Promise<Blob>>();
const getBlob = (src: string) => {
  if (!blobs.has(src)) blobs.set(src, fetch(src).then(response => response.blob()));
  return blobs.get(src)!;
};
const canSlow = typeof window !== "undefined" && "ImageDecoder" in window;

type Size = "lg" | "md" | "sm" | "panel" | "hint";
interface Props {
  sign: Sign;
  size?: Size;
  slowControl?: boolean;
  side?: boolean;        // controles numa coluna à direita, para sobrar altura
}

// As medidas olham a altura da janela para a tela caber sem rolagem.
const sizes: Record<Size, string> = {
  lg: "w-[min(78vw,420px,calc(100svh-300px))]", md: "w-[min(60vw,230px)]", sm: "w-[min(40vw,170px)]",
  panel: "w-[min(100%,calc(100svh-340px))]", hint: "w-[min(60vw,240px,calc(100svh-470px))]",
};
const videoSizes: Record<Size, string> = {
  lg: "w-[min(90vw,600px,calc((100svh-300px)*16/9))]", md: "w-[min(84vw,400px)]", sm: "w-[min(80vw,300px)]",
  panel: "w-[min(100%,calc((100svh-330px)*16/9))]", hint: "w-[min(80vw,360px,calc((100svh-470px)*16/9))]",
};

const PlayIcon = () => <svg viewBox="0 0 24 24" className="w-6 h-6" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" /></svg>;
const PauseIcon = () => <svg viewBox="0 0 24 24" className="w-6 h-6" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1.5" /><rect x="14" y="5" width="4" height="14" rx="1.5" /></svg>;
const ReplayIcon = () => (
  <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4.5h4.5" />
  </svg>
);

// Moldura comum: mídia (com partes e crédito) e os controles embaixo ou ao lado.
function Frame({ side, fill, media, controls }: { side?: boolean; fill?: boolean; media: ReactNode; controls: ReactNode }) {
  return (
    <figure className={`m-0 flex items-center gap-3 ${side ? "flex-row justify-center" : "flex-col"} ${fill ? "w-full" : ""}`}>
      <div className={`flex flex-col items-center gap-2 ${fill ? "flex-1 min-w-0" : ""}`}>{media}</div>
      <div className={`flex gap-3 ${side ? "flex-col" : ""}`}>{controls}</div>
    </figure>
  );
}

export function SignMedia(props: Props) {
  return props.sign.media.type === "video" ? <SignVideo {...props} /> : <SignAnimation {...props} />;
}

function SignAnimation({ sign, size = "lg", slowControl = true, side }: Props) {
  const gif = (sign.media as Extract<Sign["media"], {type: "gif"}>).src;
  const reduced = useReducedMotion();
  const [playing, setPlaying] = useState(!reduced);
  const [slow, setSlow] = useState(false);
  const [restart, setRestart] = useState(0);
  const [src, setSrc] = useState(gif);
  const canvas = useRef<HTMLCanvasElement>(null);
  const objectUrl = useRef<string | null>(null);

  useEffect(() => { setSrc(gif); setSlow(false); setPlaying(!reduced); }, [gif, reduced]);
  useEffect(() => () => { if (objectUrl.current) URL.revokeObjectURL(objectUrl.current); }, []);

  async function repeat() {
    setPlaying(true);
    setRestart(r => r + 1);
    const url = URL.createObjectURL(await getBlob(gif));
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = url;
    setSrc(url);
  }

  // Câmera lenta: cada quadro dura o triplo.
  useEffect(() => {
    if (!slow || !playing || !canvas.current) return;
    let stopped = false;
    let timer: number;
    const Decoder = (window as any).ImageDecoder;
    (async () => {
      const blob = await getBlob(gif);
      const decoder = new Decoder({data: await blob.arrayBuffer(), type: "image/gif"});
      await decoder.tracks.ready;
      const total = decoder.tracks.selectedTrack.frameCount;
      const ctx = canvas.current?.getContext("2d");
      let index = 0;
      const step = async () => {
        if (stopped || !ctx || !canvas.current) return;
        const {image} = await decoder.decode({frameIndex: index});
        canvas.current.width = image.displayWidth;
        canvas.current.height = image.displayHeight;
        ctx.drawImage(image, 0, 0);
        const duration = (image.duration || 30000) / 1000;
        image.close();
        index = (index + 1) % total;
        timer = window.setTimeout(step, duration * 3);
      };
      step();
    })().catch(() => setSlow(false));
    return () => { stopped = true; clearTimeout(timer); };
  }, [slow, playing, gif, restart]);

  const still = !playing;
  return (
    <Frame side={side} fill={size === "panel"} media={
      <div className={`${sizes[size]} aspect-square rounded-3xl bg-white shadow-md border-4 border-white overflow-hidden relative`}>
        {slow && playing
          ? <canvas ref={canvas} className="w-full h-full object-contain" aria-label={`Sinal ${sign.label}, em câmera lenta`} />
          : <img src={src} alt={`Sinal ${sign.label}`} className={`w-full h-full object-contain ${still ? "opacity-0" : ""}`} draggable={false} />}
        {still && (
          <button type="button" onClick={() => setPlaying(true)} aria-label="Mostrar o movimento do sinal"
            className="absolute inset-0 grid place-items-center bg-[#eaf2fb] text-6xl">▶</button>
        )}
      </div>
    } controls={<>
      <RoundButton label={playing ? "Pausar o sinal" : "Mostrar o movimento do sinal"} pressed={playing} onClick={() => setPlaying(p => !p)}>{playing ? <PauseIcon /> : <PlayIcon />}</RoundButton>
      <RoundButton label="Repetir o sinal" onClick={repeat}><ReplayIcon /></RoundButton>
      {slowControl && canSlow && (
        <RoundButton label="Câmera lenta" pressed={slow} onClick={() => { setSlow(s => !s); setPlaying(true); }}>🐢</RoundButton>
      )}
    </>} />
  );
}

// Vídeo da palavra: repete em laço, sem som, com câmera lenta pelo playbackRate.
// Sinais compostos (BOM + DIA) tocam as partes em sequência.
function SignVideo({ sign, size = "lg", slowControl = true, side }: Props) {
  const reduced = useReducedMotion();
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(!reduced);
  const [slow, setSlow] = useState(false);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [part, setPart] = useState(0);
  const media = sign.media as Extract<Sign["media"], {type: "video"}>;
  const [robot, setRobot] = useState(preferRobot);
  const [motion, setMotion] = useState<SignMotion | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [restart, setRestart] = useState(0);
  const available = Boolean(sign.gloss?.vLibrasil);
  const showRobot = available && robot && motion?.id === sign.id;
  useEffect(() => {
    setUnavailable(false);
    if (!available || !robot) return;
    let active = true;
    loadMotion(sign.id).then(data => { if (active) setMotion(data); }).catch(() => {
      if (active) { setRobot(false); setUnavailable(true); }
    });
    return () => { active = false; };
  }, [sign.id, available, robot]);
  const clips = media.clips;
  const src = clips[part]?.src ?? clips[0].src;

  useEffect(() => { setPart(0); setFailed(false); setLoaded(false); }, [sign.id]);
  useEffect(() => {
    const el = video.current;
    if (!el) return;
    el.playbackRate = slow ? 0.5 : 1;
    if (playing) el.play().catch(() => { if (!el.error && el.paused && el.readyState > 0) setPlaying(false); }); else el.pause();
  }, [playing, slow, src]);

  function repeat() {
    setPart(0);
    if (failed || !loaded) setRestart(n => n + 1);
    if (video.current) video.current.currentTime = 0;
    setPlaying(true);
    video.current?.play().catch(() => {});
  }

  function ended() {
    if (clips.length > 1) setPart(p => (p + 1) % clips.length);
  }

  return (
    <Frame side={side} fill={size === "panel"} media={<>
      <div className={`${videoSizes[size]} aspect-video rounded-3xl bg-white shadow-md border-4 border-white overflow-hidden relative`}>
        {failed ? (showRobot ? null : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#eaf2fb] text-slate-600 font-head p-4 text-center">
            <span className="text-4xl" aria-hidden="true">📶</span>Vídeo indisponível. Confira a internet.
          </div>
        )) : (
          <video aria-hidden={showRobot} ref={video} src={src} muted loop={clips.length === 1} playsInline preload="auto" aria-label={`Vídeo do sinal ${sign.label}`}
            onError={() => setFailed(true)} onLoadedData={() => setLoaded(true)} onEnded={ended} className="w-full h-full object-contain bg-white" />
        )}
        {showRobot && <SignRobot key={restart} motion={motion} label={`Robô 3D sinalizando ${sign.label}`}
          clock={() => loaded && !failed ? video.current?.currentTime ?? null : null}
          speed={playing ? (slow ? 0.5 : 1) : 0} className="absolute inset-0 w-full h-full bg-[#122448]" />}
        {!showRobot && !loaded && !failed && (
          <div className="absolute inset-0 grid place-items-center pointer-events-none" aria-hidden="true">
            <span className="w-10 h-10 rounded-full border-4 border-[#dbe6f3] border-t-brand animate-spin" />
          </div>
        )}
        {!playing && (showRobot || (!failed && loaded)) && (
          <button type="button" onClick={() => setPlaying(true)} aria-label="Mostrar o movimento do sinal"
            className="absolute inset-0 grid place-items-center bg-[#eaf2fb]/70 text-6xl">▶</button>
        )}
      </div>
      {clips.length > 1 && (
        <ol className="flex items-center gap-2 m-0 p-0 list-none font-head text-lg" aria-label="Partes do sinal">
          {clips.map((clip, i) => (
            <li key={clip.src} aria-current={i === part ? "step" : undefined}
              className={`rounded-full px-3 py-0.5 ${i === part ? "bg-brand text-white" : "bg-white text-slate-500"}`}>
              {clip.label}
            </li>
          ))}
        </ol>
      )}
      {available && <SignView robot={robot} select={value => { preferRobot = value; setRobot(value); }} />}
      {unavailable && <span role="status">Robô indisponível. Tente novamente.</span>}
      <figcaption className="text-[11px] text-slate-500">{showRobot ? "Movimentos do V-LIBRASIL (UFPE)" : media.credit}</figcaption>
    </>} controls={<>
      <RoundButton label={playing ? "Pausar o sinal" : "Mostrar o movimento do sinal"} pressed={playing} onClick={() => setPlaying(p => !p)}>{playing ? <PauseIcon /> : <PlayIcon />}</RoundButton>
      <RoundButton label="Repetir o sinal" onClick={repeat}><ReplayIcon /></RoundButton>
      {slowControl && <RoundButton label="Câmera lenta" pressed={slow} onClick={() => { setSlow(s => !s); setPlaying(true); }}>🐢</RoundButton>}
    </>} />
  );
}

// Baixa os vídeos dos próximos sinais para que apareçam sem espera.
const warmed = new Set<string>();
export function preloadSigns(signs: Sign[]) {
  for (const sign of signs) {
    if (sign.media.type !== "video") continue;
    for (const clip of sign.media.clips) {
      if (warmed.has(clip.src)) continue;
      warmed.add(clip.src);
      const video = document.createElement("video");
      video.preload = "auto";
      video.muted = true;
      video.src = clip.src;
      video.load();
    }
  }
}

export function RoundButton({ label, pressed, onClick, children, big = false }: {
  label: string; pressed?: boolean; onClick: () => void; children: ReactNode; big?: boolean;
}) {
  return (
    <button type="button" aria-label={label} title={label} aria-pressed={pressed} onClick={onClick}
      className={`${big ? "w-16 h-16 text-3xl" : "w-12 h-12 text-xl"} rounded-full grid place-items-center border-2 text-deep transition
        ${pressed ? "bg-[#ffdb7b] border-[#f5be3a]" : "bg-white border-[#9cb1cd] hover:border-[#1d458d]"}`}>
      {children}
    </button>
  );
}
