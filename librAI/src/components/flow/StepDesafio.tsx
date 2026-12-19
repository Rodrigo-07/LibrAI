import { useEffect, useMemo, useState } from "react";
import { isRecognized, Sign, Trail } from "@/domain/routine/trails";
import { FazerResult } from "@/domain/routine/progress";
import { SignMedia } from "./SignMedia";
import { CameraStage, Panel } from "./practice";
import { hasScene, Scene } from "./scenes/Scenes";
import { SignName } from "./SignBits";
import { ArrowLeftIcon, BarButton, ScreenTitle } from "./ui";
import { LockedChest } from "./Rewards";
import { Mascot } from "./Robot";
import { CAN_RECOGNIZE } from "@/services/api";
import { WordPractice } from "./StepFazerJunto";
import { CheckDrawing, CrossDrawing, PlayDrawing, SkipDrawing } from "./drawings";

const shuffle = <T,>(items: T[]) => {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};


const SignPicture = ({ sign }: { sign: Sign }) => hasScene(sign.id)
  ? <Scene signId={sign.id} />
  : <span className="w-full aspect-[4/3] grid place-items-center text-[7rem] bg-sky" aria-hidden="true">{sign.icon}</span>;

interface Props {
  trail: Trail;
  signs: Sign[];      // os sinais da caixa da vez (3 em 3)
  onTip: (text: string) => void;
  onCelebrate: () => void;
  onDone: () => void;
}

// Mini-desafio a cada 3 sinais: "o robô esqueceu!". As cenas da caixa voltam
// sem o vídeo, o robô fica com cara de dúvida e a criança ensina o sinal para
// ele. Cada cena gira uma chave num cadeado da caixa; a caixa abre sempre no
// fim. Letras estáticas são conferidas pelo modelo. Com o servidor de sinais
// ligado, as palavras das rotinas também: o robô olha o clipe e confere. Nos
// outros casos, o adulto confere. O robô de ajuda mostra o vídeo.
export function StepDesafio({ trail, signs, onTip, onCelebrate, onDone }: Props) {
  const order = useMemo(() => shuffle(signs), [signs]);
  const [round, setRound] = useState(0);
  const [results, setResults] = useState<Record<string, FazerResult>>({});
  const [helped, setHelped] = useState<Record<string, boolean>>({});
  const [cameraOn, setCameraOn] = useState(true);
  const [help, setHelp] = useState<Sign | null>(null);
  const [coached, setCoached] = useState(false);
  // A câmera já reconheceu esta cena: fica só a seta do robô para avançar.
  const [recognized, setRecognized] = useState<string | null>(null);
  const finished = round >= order.length;
  const sign = order[Math.min(round, order.length - 1)];
  const result = results[sign.id];
  const judged = isRecognized(sign);
  const opened = Object.keys(results).length;

  useEffect(() => {
    if (finished || result) return;
    onTip(`O robô esqueceu o sinal desta cena! A criança ensina: ${coached
      ? "toquem no play amarelo, o robô conta 3, 2, 1 e olha o sinal; quando a câmera reconhecer, aparece a seta verde para seguir (se não der, toquem em pular)"
      : `faz o sinal ${judged ? "para a câmera (a cena avança quando ela reconhece)" : "para você, que confere e toca no certo verde"}`}. Se ela não lembrar, o robô de ajuda mostra o vídeo. Cada cena abre um cadeado da caixa.`);
  }, [finished, result, judged, coached, onTip]);

  // Cada cena: a chave gira no cadeado e a próxima cena entra sozinha.
  useEffect(() => {
    if (!result || finished) return;
    const timer = window.setTimeout(() => setRound(r => r + 1), 1900);
    return () => clearTimeout(timer);
  }, [result, finished]);

  // Todos os cadeados abertos: segue para a caixa abrir.
  useEffect(() => {
    if (!finished) return;
    const timer = window.setTimeout(onDone, 300);
    return () => clearTimeout(timer);
  }, [finished, onDone]);

  function finish(how: FazerResult) {
    setResults(r => ({...r, [sign.id]: how}));
    if (how !== "pulou") onCelebrate();
    onTip(how === "pulou" ? "Tudo bem: o cadeado abre mesmo assim. Esse sinal fica para treinar em casa."
      : `Isso! A criança ensinou ${sign.label} para o robô${helped[sign.id] ? " depois de rever o vídeo" : ""}.`);
  }


  const stage = (
    <CameraStage sign={sign} on={cameraOn} onToggle={() => setCameraOn(on => !on)} done={!!result && result !== "pulou"}
      onMatch={() => { if (!result) finish("camera"); }} onTip={onTip} robot
      placeholder={<span className="h-full grid place-items-center" aria-hidden="true"><Mascot face="smile" accessory={null} still className="w-1/3" /></span>} />
  );

  return (
    <>
      <ScreenTitle>Desafio: o robô esqueceu o sinal desta cena. {Math.min(round + 1, order.length)} de {order.length}</ScreenTitle>
      {/* A caixa com um cadeado por cena: cada cena ensinada gira uma chave. */}
      <div className="flex items-center gap-3">
        <LockedChest key={opened} locks={order.length} open={opened} fresh={opened - 1} className="w-28 sm:w-32" />
        <ol className="flex gap-1.5 m-0 p-0 list-none" aria-label="Cenas do desafio">
          {order.map((s, i) => (
            <li key={s.id} aria-current={i === round ? "step" : undefined}
              aria-label={results[s.id] ? "cadeado aberto" : `cena ${i + 1}`}
              className={`w-9 h-9 rounded-full grid place-items-center text-lg border-[3px]
                ${results[s.id] ? "bg-[#68b36b] border-[#468159]" : i === round ? "bg-white border-brand" : "bg-white/60 border-[#c6d7ea]"}`}>
            </li>
          ))}
        </ol>
      </div>
      <div className="grid w-full max-w-6xl grid-cols-1 md:grid-cols-2 gap-8 md:gap-5 items-stretch">
        <Panel>
          <div key={sign.id} className="pop w-full max-w-[min(260px,calc((100svh-370px)*4/3))] md:max-w-[calc((100svh-370px)*4/3)] rounded-3xl overflow-hidden"><SignPicture sign={sign} /></div>
          <p className="m-0 font-head text-2xl min-h-[2rem]">{result ? <SignName sign={sign} /> : ""}</p>
        </Panel>
        <Panel>
          {CAN_RECOGNIZE && sign.kind === "word" && cameraOn && !result
            ? <WordPractice key={sign.id} sign={sign} onTip={onTip} onPassed={() => finish("camera")} onMiss={() => {}} onCoached={setCoached} onRecognized={() => setRecognized(sign.id)} fallback={stage} />
            : stage}
        </Panel>
      </div>
      {result || recognized === sign.id ? (
        <span className="min-h-20 md:min-h-24" aria-hidden="true" />
      ) : (
        <div className="flex flex-wrap items-center justify-center gap-4">
          {/* Sem a câmera conferindo, o adulto confere: só o desenho do certo, com o nome para leitores de tela.
              Com a câmera, o acerto libera a seta do robô. */}
          {!coached && <button type="button" onClick={() => finish("adulto")} aria-label={judged ? "Fez certo" : "Acertou"} title={judged ? "Fez certo" : "Acertou"}
            className="w-20 h-20 md:w-24 md:h-24 rounded-full bg-[#468159] text-white grid place-items-center shadow-[0_5px_0_#286640] active:translate-y-1 active:shadow-[0_2px_0_#286640] transition">
            <CheckDrawing className="w-11 h-11 md:w-12 md:h-12" />
          </button>}
          {/* Ajuda sem texto: o robô com cara de dúvida mostra o vídeo do sinal. */}
          <button type="button" onClick={() => { setHelped(h => ({...h, [sign.id]: true})); setHelp(sign); }} aria-label="Ajuda: ver o sinal" title="Ajuda: ver o sinal"
            className="relative w-20 h-20 md:w-24 md:h-24 rounded-full bg-white border-4 border-[#9cb1cd] shadow-[0_5px_0_#9cb1cd] active:translate-y-1 active:shadow-[0_2px_0_#9cb1cd] transition grid place-items-center">
            <Mascot face="think" accessory={null} still className="w-14 md:w-16 -mb-1" />
            <span className="absolute -top-2 -right-1 w-8 h-8 rounded-full bg-sun border-[3px] border-gold font-head text-lg font-bold text-deep grid place-items-center" aria-hidden="true">?</span>
          </button>
          <button type="button" onClick={() => finish("pulou")} aria-label="Pular" title="Pular"
            className="w-14 h-14 rounded-full bg-white/80 border-2 border-[#9cb1cd] text-slate-500 grid place-items-center active:translate-y-0.5 transition">
            <SkipDrawing className="w-7 h-7" />
          </button>
        </div>
      )}
      {help && <TrailHelp trail={trail} start={help} onClose={() => setHelp(null)} />}
    </>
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
          className="absolute top-3 right-3 w-12 h-12 rounded-full border-2 border-[#9cb1cd] bg-white text-deep grid place-items-center"><CrossDrawing className="w-6 h-6" /></button>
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
                  <span className="flex items-center justify-center gap-1 font-head text-sm md:text-base py-1.5"><PlayDrawing className="w-4 h-4 text-brand" />{s.label}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
