import { useEffect, useRef, useState, type ReactNode } from "react";
import { isRecognized, Sign } from "@/domain/routine/trails";
import { useWebSocketSign } from "@/hooks/useWebSocketSign";
import { useBrowserSign } from "@/hooks/useBrowserSign";
import { SignCamera } from "../camera/SignCamera";
import { Mascot } from "./ui";

// Peças da prática com câmera, usadas no Fazer junto e no desafio da trilha.
// Letras estáticas são conferidas pelo modelo. Para palavras e letras com
// movimento, a câmera funciona como espelho e o adulto confere.

export function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <section className={`relative rounded-[2rem] bg-white border-4 border-white shadow-[0_8px_0_#c6d7ea] p-3 flex flex-col items-center gap-2 ${className}`}>
      {children}
    </section>
  );
}

type Verdict = { icon: string; text: string; tone: "info" | "try" | "ok" | "off" };

interface CameraProps {
  sign: Sign;
  on: boolean;
  onToggle: () => void;
  done: boolean;
  onMatch: () => void;
  onTip: (text: string) => void;
  placeholder?: ReactNode;
  robot?: boolean;     // desafio: o robô com dúvida fica no canto da câmera
}

// Área "Sua vez": a câmera já abre ligada e mostra a criança em espelho, com um
// balão de retorno nas letras. O ✕ desliga; desligada, o botão grande religa.
export function CameraStage({ sign, on, onToggle, done, onMatch, onTip, placeholder, robot = false }: CameraProps) {
  const judged = isRecognized(sign);
  return (
    <div className={`relative w-full max-w-[calc((100svh-330px)*4/3)] aspect-[4/3] rounded-3xl overflow-hidden ${on && !done ? "bg-deep" : "bg-sky"}`}>
      {on && !done && (judged
        ? <LiveJudge key={sign.id} target={sign.id} onMatch={onMatch} onTip={onTip} />
        : <Mirror />)}
      {!on && !done && (
        <>
          <div className="absolute inset-0 opacity-55">{placeholder}</div>
          <button type="button" onClick={onToggle} aria-label="Ligar a câmera"
            className="absolute inset-0 m-auto w-28 h-28 rounded-full bg-sun border-4 border-gold text-5xl shadow-[0_6px_0_#c99620] grid place-items-center breathe">
            📷
          </button>
          <span className="absolute bottom-3 inset-x-0 mx-auto w-fit rounded-full bg-white/90 px-3 py-0.5 font-head text-deep text-sm">Ligar a câmera</span>
        </>
      )}
      {on && !done && (
        <button type="button" onClick={onToggle} aria-label="Desligar a câmera" title="Desligar a câmera"
          className="absolute top-2 right-2 w-11 h-11 rounded-full bg-white/90 text-xl grid place-items-center">✕</button>
      )}
      {/* Desafio: o robô esqueceu o sinal e espera a criança ensinar, no canto da câmera. */}
      {robot && !done && (
        <div className="absolute left-2 bottom-2 w-16 sm:w-20 z-10" aria-hidden="true">
          <Mascot face="think" still className="w-full" />
          <span className="absolute -top-2 -right-2 w-9 h-9 rounded-full bg-white border-[3px] border-[#9cb1cd] font-head text-xl text-[#c75608] grid place-items-center">?</span>
        </div>
      )}
      {/* Acertou: o robô cresce feliz no meio da câmera, sem texto. */}
      {done && (
        <div className="absolute inset-0 grid place-items-center bg-[#fff2d2]" role="img" aria-label="Muito bem!">
          <Mascot face="happy" className="grow-big w-[55%] max-w-64" />
        </div>
      )}
    </div>
  );
}

function Bubble({ verdict }: { verdict: Verdict }) {
  const tones = {
    info: "bg-white text-deep", try: "bg-[#fff2d2] text-[#7a3305] border-[#c75608]",
    ok: "bg-[#e2f2e7] text-[#286640] border-[#468159]", off: "bg-slate-100 text-slate-600",
  };
  return (
    <div key={verdict.text} className={`pop absolute top-3 left-3 right-14 mx-auto w-fit max-w-[90%] flex items-center gap-2 rounded-2xl border-2 border-transparent px-3 py-1.5 font-head text-base md:text-lg shadow-md ${tones[verdict.tone]}`}
      role="status">
      <span className="text-3xl leading-none" aria-hidden="true">{verdict.icon}</span>{verdict.text}
    </div>
  );
}

// Espelho: a criança se vê fazendo o sinal e compara com o vídeo.
function Mirror() {
  return (
    <>
      <SignCamera fps={0} onFrame={() => {}} />
    </>
  );
}

// Na versão do Pages (VITE_RECOGNIZER=browser), o modelo roda no navegador;
// no protótipo com servidor, a API responde por WebSocket.
const useSign = (import.meta as any).env?.VITE_RECOGNIZER === "browser" ? useBrowserSign : useWebSocketSign;

// Montada só com a câmera ligada: abre a conexão, envia quadros e mostra o
// que o modelo viu. O acerto vem quando a letra prevista é a esperada.
function LiveJudge({ target, onMatch, onTip }: { target: string; onMatch: () => void; onTip: (text: string) => void }) {
  const { letter, hand, received, wsState, sendFrame } = useSign();
  const [verdict, setVerdict] = useState<Verdict>({icon: "🔌", text: "Conectando…", tone: "off"});
  const done = useRef(false);

  useEffect(() => {
    if (done.current) return;
    const detected = letter.toUpperCase();
    let next: Verdict;
    if (wsState !== "CONNECTED") {
      next = wsState === "ERROR"
        ? {icon: "🔌", text: "Sem reconhecimento agora", tone: "off"}
        : {icon: "🔌", text: "Conectando…", tone: "off"};
      onTip(wsState === "ERROR" ? "O reconhecimento não respondeu. Confiram juntos e toquem em 👍." : "Conectando ao reconhecimento…");
    } else if (detected === target) {
      done.current = true;
      onMatch();
      return;
    } else if (!received || (hand === false && !detected)) {
      next = {icon: "✋", text: "Mostre a mão", tone: "info"};
      onTip("Mostre a mão direita inteira para a câmera.");
    } else if (!detected) {
      next = {icon: "⏸", text: "Segure parado", tone: "info"};
      onTip("Mantenha a mão parada por um instante.");
    } else {
      next = {icon: "🤔", text: `Parece ${detected}. Tente de novo!`, tone: "try"};
      onTip(`A câmera viu ${detected}. Comparem a forma da mão com o sinal de ${target}.`);
    }
    setVerdict(v => v.text === next.text ? v : next);
  }, [letter, hand, received, wsState, target, onMatch, onTip]);

  return (
    <>
      <SignCamera onFrame={sendFrame} />
      <Bubble verdict={verdict} />
    </>
  );
}

// Botão em pílula: ícone e texto lado a lado, baixo para sobrar altura na tela.
export function PillButton({ onClick, label, icon, tone = "green" }: { onClick: () => void; label: string; icon: string; tone?: "green" | "white" }) {
  const colors = tone === "green"
    ? "bg-[#468159] text-white shadow-[0_5px_0_#286640]"
    : "bg-white text-deep border-2 border-[#9cb1cd] shadow-[0_5px_0_#c6d7ea]";
  return (
    <button type="button" onClick={onClick}
      className={`flex items-center gap-2 rounded-full pl-3 pr-6 h-14 font-head text-lg active:translate-y-1 transition ${colors}`}>
      <span className="text-3xl leading-none" aria-hidden="true">{icon}</span>{label}
    </button>
  );
}

// Botão redondo com legenda curta embaixo, para o adulto saber o que faz.
export function LabeledButton({ onClick, label, icon, tone = "blue", autoFocus = false }: {
  onClick: () => void; label: string; icon: string; tone?: "blue" | "green" | "white"; autoFocus?: boolean;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (autoFocus) ref.current?.focus({preventScroll: true}); }, [autoFocus]);
  const colors = {
    blue: "bg-brand text-white shadow-[0_6px_0_#12295a]",
    green: "bg-[#468159] text-white shadow-[0_6px_0_#286640]",
    white: "bg-white border-2 border-[#9cb1cd] shadow-[0_6px_0_#c6d7ea]",
  }[tone];
  return (
    <button ref={ref} type="button" onClick={onClick} className="flex flex-col items-center gap-1.5 font-head text-sm md:text-base text-deep">
      <span className={`w-20 h-20 rounded-full grid place-items-center text-4xl active:translate-y-1 transition ${colors}`} aria-hidden="true">{icon}</span>
      {label}
    </button>
  );
}
