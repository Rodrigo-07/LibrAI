import { useEffect, useMemo, useState } from "react";
import { isRecognized, Sign, Trail } from "@/domain/routine/trails";
import { FazerResult } from "@/domain/routine/progress";
import { SignMedia } from "./SignMedia";
import { CameraStage, Panel, PillButton } from "./practice";
import { hasScene, Scene } from "./scenes/Scenes";
import { SignName } from "./SignBits";
import { ArrowLeftIcon, BarButton, NextButton, ScreenTitle, SkipLink } from "./ui";

const shuffle = <T,>(items: T[]) => {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};

const marks: Record<FazerResult, { icon: string; label: string }> = {
  camera: {icon: "✅", label: "a câmera reconheceu"},
  adulto: {icon: "👍", label: "o adulto confirmou"},
  pulou: {icon: "⏭", label: "pulou"},
};

const SignPicture = ({ sign }: { sign: Sign }) => hasScene(sign.id)
  ? <Scene signId={sign.id} />
  : <span className="w-full aspect-[4/3] grid place-items-center text-[7rem] bg-sky" aria-hidden="true">{sign.icon}</span>;

interface Props {
  trail: Trail;
  onTip: (text: string) => void;
  onCelebrate: () => void;
  onDone: () => void;
}

// Desafio do fim da trilha: as cenas voltam, uma seguida da outra, sem o
// vídeo. A criança lembra o sinal e faz para a câmera; ao acertar, passa
// sozinha para a próxima cena. Letras estáticas são
// conferidas pelo modelo; nos outros sinais, o adulto confere. O botão ?
// abre os sinais da trilha para relembrar.
export function StepDesafio({ trail, onTip, onCelebrate, onDone }: Props) {
  const order = useMemo(() => shuffle(trail.signs), [trail]);
  const [round, setRound] = useState(0);
  const [results, setResults] = useState<Record<string, FazerResult>>({});
  const [cameraOn, setCameraOn] = useState(true);
  const [help, setHelp] = useState<Sign | "all" | null>(null);
  const finished = round >= order.length;
  const sign = order[Math.min(round, order.length - 1)];
  const result = results[sign.id];
  const judged = isRecognized(sign);

  useEffect(() => {
    if (finished) {
      onTip("Desafio concluído! Vejam juntos os sinais que a criança lembrou.");
    } else if (!result) {
      onTip(judged
        ? "A criança olha a cena, lembra o sinal e faz para a câmera. O ✅ aparece quando a câmera reconhece. Toque em ? para rever os sinais."
        : "A criança olha a cena, lembra o sinal e faz para você. A câmera ainda não confere este sinal: você confere e toca em ✅. Toque em ? para rever os sinais.");
    }
  }, [finished, result, judged, onTip]);

  // Acertou: a cena seguinte entra sozinha, uma depois da outra, com a câmera
  // ainda ligada. Pular avança na hora.
  useEffect(() => {
    if (!result || finished) return;
    const timer = window.setTimeout(() => setRound(r => r + 1), result === "pulou" ? 250 : 1600);
    return () => clearTimeout(timer);
  }, [result, finished]);

  function finish(how: FazerResult) {
    setResults(r => ({...r, [sign.id]: how}));
    if (how !== "pulou") onCelebrate();
    onTip(how === "camera" ? `Isso! A câmera reconheceu ${sign.label}.` : how === "adulto" ? `Muito bem! Esse é o sinal de ${sign.label}.` : "Tudo bem, esse fica para a próxima.");
  }

  if (finished) {
    const remembered = order.filter(s => results[s.id] && results[s.id] !== "pulou").length;
    return (
      <>
        <ScreenTitle>Desafio concluído: {remembered} de {order.length} sinais</ScreenTitle>
        <p className="m-0 font-head text-4xl" aria-hidden="true">🏆 {remembered}/{order.length}</p>
        <ul className="grid grid-cols-2 sm:grid-cols-3 gap-3 w-full max-w-3xl m-0 p-0 list-none">
          {order.map(s => (
            <li key={s.id} className="relative rounded-2xl overflow-hidden border-4 border-white shadow bg-white">
              <SignPicture sign={s} />
              <span className="block font-head text-sm md:text-base py-1">{s.label}</span>
              <span className="absolute top-1 right-1 w-10 h-10 rounded-full bg-white grid place-items-center text-2xl shadow"
                aria-label={marks[results[s.id] ?? "pulou"].label}>{marks[results[s.id] ?? "pulou"].icon}</span>
            </li>
          ))}
        </ul>
        <NextButton onClick={onDone} />
      </>
    );
  }

  return (
    <>
      <ScreenTitle>Desafio da trilha: lembre o sinal desta cena. {round + 1} de {order.length}</ScreenTitle>
      <HelpButton onClick={() => setHelp("all")} />
      <ol className="flex gap-2 m-0 p-0 list-none" aria-label="Cenas do desafio">
        {order.map((s, i) => (
          <li key={s.id} aria-current={i === round ? "step" : undefined}
            className={`w-10 h-10 rounded-full grid place-items-center text-lg border-[3px]
              ${results[s.id] ? "bg-[#e2f2e7] border-[#468159]" : i === round ? "bg-white border-brand" : "bg-white/60 border-[#c6d7ea]"}`}>
            <span aria-hidden="true">{results[s.id] ? marks[results[s.id]].icon : "🏁"}</span>
          </li>
        ))}
      </ol>
      <div className="grid w-full max-w-6xl grid-cols-1 md:grid-cols-2 gap-8 md:gap-5 items-stretch">
        <Panel>
          <div key={sign.id} className="pop w-full max-w-[min(260px,calc((100svh-370px)*4/3))] md:max-w-[calc((100svh-370px)*4/3)] rounded-3xl overflow-hidden"><SignPicture sign={sign} /></div>
          <p className="m-0 font-head text-2xl min-h-[2rem]">{result ? <SignName sign={sign} /> : ""}</p>
        </Panel>
        <Panel>
          <CameraStage sign={sign} on={cameraOn} onToggle={() => setCameraOn(on => !on)} done={!!result && result !== "pulou"}
            onMatch={() => finish("camera")} onTip={onTip}
            placeholder={<span className="h-full grid place-items-center text-[8rem]" aria-hidden="true">🙋</span>} />
          {judged && <p className="m-0 text-sm text-slate-600">A câmera confere a forma da mão.</p>}
        </Panel>
      </div>
      {result ? (
        <p className="pop m-0 font-head text-2xl md:text-3xl text-[#286640] min-h-14 flex items-center" aria-live="polite">
          {result === "pulou" ? "" : round < order.length - 1 ? "Acertou! Próxima cena…" : "Acertou!"}
        </p>
      ) : (
        <div className="flex flex-wrap items-center justify-center gap-4">
          <PillButton icon="✅" label={judged ? "Fez certo" : "Acertou!"} onClick={() => finish("adulto")} />
          <PillButton icon="👀" tone="white" label="Ver o sinal" onClick={() => setHelp(sign)} />
          <SkipLink onClick={() => finish("pulou")}>⏭ Pular</SkipLink>
        </div>
      )}
      {help && <TrailHelp trail={trail} start={help === "all" ? null : help} onClose={() => setHelp(null)} />}
    </>
  );
}

export function HelpButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label="Rever os sinais da trilha" title="Rever os sinais da trilha"
      className="fixed top-3 right-3 md:top-4 md:right-6 z-30 w-16 h-16 rounded-full bg-sun border-4 border-gold font-head text-4xl font-bold text-deep shadow-[0_5px_0_#c99620] active:translate-y-1">
      ?
    </button>
  );
}

// Tudo o que a criança aprendeu na trilha: cada cena com o nome e, ao tocar,
// o vídeo do sinal.
export function TrailHelp({ trail, start, onClose }: { trail: Trail; start: Sign | null; onClose: () => void }) {
  const [open, setOpen] = useState<Sign | null>(start);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div role="dialog" aria-modal="true" aria-label={`Sinais da trilha ${trail.name}`}
      className="fixed inset-0 z-40 bg-deep/80 flex items-start md:items-center justify-center p-3 overflow-y-auto" onClick={onClose}>
      <div className="relative w-full max-w-4xl bg-white rounded-[2rem] p-4 md:p-6 my-4 text-center" onClick={event => event.stopPropagation()}>
        <button type="button" autoFocus onClick={onClose} aria-label="Fechar"
          className="absolute top-3 right-3 w-12 h-12 rounded-full border-2 border-[#9cb1cd] bg-white text-xl">✕</button>
        <h2 className="font-head text-2xl md:text-3xl m-0 mb-4 pr-14 text-left">Sinais da trilha {trail.name}</h2>
        {open ? (
          <div className="flex flex-col items-center gap-3">
            <div className="flex flex-wrap items-center justify-center gap-4">
              <div className="w-[min(80vw,280px)] rounded-3xl overflow-hidden border-4 border-sky"><SignPicture sign={open} /></div>
              <SignMedia key={open.id} sign={open} size="md" />
            </div>
            <p className="m-0 font-head text-3xl">{open.label}</p>
            <BarButton label="Voltar para todos os sinais" onClick={() => setOpen(null)}><ArrowLeftIcon /></BarButton>
          </div>
        ) : (
          <ul className="grid grid-cols-2 md:grid-cols-3 gap-3 m-0 p-0 list-none">
            {trail.signs.map(s => (
              <li key={s.id}>
                <button type="button" onClick={() => setOpen(s)} aria-label={`Ver o sinal ${s.label}`}
                  className="w-full rounded-2xl overflow-hidden border-4 border-sky hover:border-brand bg-white transition">
                  <SignPicture sign={s} />
                  <span className="flex items-center justify-center gap-1 font-head text-sm md:text-base py-1.5"><span aria-hidden="true">▶</span>{s.label}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
