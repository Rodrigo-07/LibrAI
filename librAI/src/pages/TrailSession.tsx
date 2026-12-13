import { groupOf, useTrailBox } from "@/domain/routine/rewards";
import { BoxOpening, BoxPath, KeyRing, StoryIntro } from "@/components/flow/Rewards";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { preloadSigns } from "@/components/flow/SignMedia";
import { useReducedMotion } from "@/components/flow/useReducedMotion";
import { Sign, Trail } from "@/domain/routine/trails";
import { FazerResult, giveMission, isDone, isLearned, markStep, relockBoxes, resetTrail, useProgress } from "@/domain/routine/progress";
import { StepReconhecer, StepVer } from "@/components/flow/steps";
import { StepFazerJunto } from "@/components/flow/StepFazerJunto";
import { StepDesafio } from "@/components/flow/StepDesafio";
import { StepAprendeu } from "@/components/flow/LevelUp";
import { TrailEnd } from "@/components/flow/TrailEnd";
import { StepAlbum } from "@/components/flow/StepAlbum";
import { Celebrate } from "@/components/flow/Celebrate";
import { SignName, SignThumb } from "@/components/flow/SignBits";
import { Scene } from "@/components/flow/scenes/Scenes";
import { ArrowLeftIcon, BarButton, GoButton, Mascot, RestartIcon, ScreenTitle } from "@/components/flow/ui";

type Step = "inicio" | "caminho" | "ver" | "reconhecer" | "fazer" | "aprendeu" | "desafio" | "caixa" | "fim" | "album";

interface Props {
  trail: Trail;
  onExit: () => void;
  onOpenAlbum: () => void;
}

// Trilha da criança, de 3 em 3 sinais: a historinha do robô, o caminho até a
// caixa, os sinais (Ver → Reconhecer → Praticar, cada um vale uma chave), o
// mini-desafio "o robô esqueceu" e a caixa abrindo. Depois de todas as caixas,
// a tela final com a missão da família e as tirinhas.
export function TrailSession({ trail, onExit, onOpenAlbum }: Props) {
  const progress = useProgress();
  const [round, setRound] = useState(0);
  // A trilha é jogada inteira, sinal após sinal: os que faltam ou, numa trilha
  // já concluída, todos de novo. A lista é fixada quando a trilha começa.
  const plan = useMemo(() => {
    const pending = trail.signs.filter(sign => !isDone(progress, sign));
    return {signs: pending.length ? pending : trail.signs};
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trail, round]);

  const [index, setIndex] = useState(0);
  const [step, setStep] = useState<Step>("inicio");
  const [tip, setTip] = useState("");
  const [burst, setBurst] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const reduced = useReducedMotion();
  const celebrate = useCallback(() => setBurst(b => b + 1), []);
  const sign: Sign = plan.signs[index];
  // Enquanto a trilha tem caixa trancada, a sessão abre com a historinha do robô.
  const trailBox = useTrailBox(trail);
  const story = Boolean(trailBox);
  // Repetir uma trilha com as caixas já abertas: elas trancam de novo e a historinha volta.
  useLayoutEffect(() => { if (!trailBox) relockBoxes(trail.id); }, [trail.id, round]); // eslint-disable-line react-hooks/exhaustive-deps
  const [storyDone, setStoryDone] = useState(false);
  const [storyLeaving, setStoryLeaving] = useState(false);
  const storyTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => clearTimeout(storyTimer.current), []);
  // Sinais do mini-desafio da vez e o que vem depois da caixa abrir.
  const [challenge, setChallenge] = useState<Sign[]>([]);
  const afterBox = useRef<() => void>(() => {});

  const boxOpen = (s: Sign) => (progress.rewards.boxes ?? []).includes(groupOf(trail, s).key);

  // Entrar no sinal da vez: se ele é de uma caixa nova, primeiro o caminho até ela.
  function enterSign(at: number, fromSign?: Sign) {
    const next = plan.signs[at];
    const group = groupOf(trail, next);
    const newBox = !boxOpen(next) && (!fromSign || groupOf(trail, fromSign).key !== group.key);
    setStoryLeaving(false);
    go(newBox ? "caminho" : "ver");
  }

  function startChallenge(signs: Sign[], after: () => void) {
    setChallenge(signs);
    afterBox.current = after;
    go("desafio");
  }

  // ▶ da historinha: o robô sai andando. Se as chaves da caixa já estão todas na
  // mão (a criança saiu antes do desafio), o desafio vem direto; senão, o caminho.
  function leaveStory() {
    const proceed = () => {
      if (trailBox?.ready) startChallenge(trailBox.signs, () => enterSign(index));
      else enterSign(index);
    };
    if (reduced) return proceed();
    setStoryLeaving(true);
    storyTimer.current = window.setTimeout(proceed, 1000);
  }

  function go(next: Step) {
    setTip("");
    setStep(next);
    window.scrollTo({top: 0});
  }

  // Cada sinal feito ganha a tela de comemoração; quem pulou segue direto.
  function finishSign(result: FazerResult) {
    markStep(sign.id, "fazer", result);
    if (result === "pulou") advance(); else go("aprendeu");
  }

  function nextSign() {
    if (index < plan.signs.length - 1) {
      setIndex(i => i + 1);
      enterSign(index + 1, sign);
    } else {
      giveMission(trail.id);
      go("fim");
    }
  }

  // Fim de um grupo de sinais (o próximo é de outra caixa, ou acabou a trilha):
  // vem o mini-desafio da caixa, se ela ainda estiver trancada.
  const groupEnds = (at: number) => {
    const current = plan.signs[at];
    const next = plan.signs[at + 1];
    return !boxOpen(current) && (!next || groupOf(trail, next).key !== groupOf(trail, current).key);
  };

  function advance() {
    if (groupEnds(index)) startChallenge(groupOf(trail, sign).signs, nextSign);
    else nextSign();
  }

  useEffect(() => { preloadSigns(plan.signs); }, [plan]);

  // Voltar: uma etapa para trás; do Ver, volta ao Fazer junto do sinal anterior.
  function back() {
    if (step === "fazer") go("reconhecer");
    else if (step === "reconhecer") go("ver");
    else if (step === "caminho") go("inicio");
    else if (step === "ver" && index > 0) { setIndex(i => i - 1); go("fazer"); }
    else if (step === "ver") go("inicio");
    else if (step === "aprendeu") go("fazer");
    else if (step === "album") go("fim");
  }

  function restart() {
    if (!window.confirm(`Recomeçar a trilha ${trail.name}? O progresso dos sinais desta trilha volta para o início.`)) return;
    resetTrail(trail);
    setRound(r => r + 1);
    setIndex(0);
    go("inicio");
  }

  const leaveTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => clearTimeout(leaveTimer.current), []);
  function startGame() {
    clearTimeout(leaveTimer.current);
    setLeaving(false);
    go("ver");
  }

  const goToBox = useCallback(() => go("caixa"), []);

  const inSign = step === "ver" || step === "reconhecer" || step === "fazer";

  return (
    <div className="theme-bg min-h-screen bg-sky flex flex-col overflow-x-hidden">
      {/* Barra da sessão: casa, um círculo por sinal e as três etapas */}
      <header className="flex flex-wrap items-center gap-3 px-4 py-2 md:px-8">
        <button type="button" onClick={onExit} aria-label="Sair da sessão e voltar às trilhas" title="Voltar às trilhas"
          className="w-14 h-14 rounded-full bg-white border-2 border-[#9cb1cd] text-2xl grid place-items-center">🏠</button>
        {(inSign || step === "aprendeu" || step === "album") && (
          <BarButton label="Voltar para a etapa anterior" onClick={back}><ArrowLeftIcon /></BarButton>
        )}
        <BarButton label={`Recomeçar a trilha ${trail.name}`} onClick={restart}><RestartIcon /></BarButton>
        {(inSign || step === "inicio" || step === "caminho") && (
          <ol className="flex flex-wrap gap-1.5 m-0 p-0 list-none" aria-label="Sinais da trilha">
            {plan.signs.map((s, i) => {
              const state = i < index ? "done" : i === index && step !== "inicio" ? "current" : "next";
              return (
                <li key={s.id} aria-label={`Sinal ${i + 1} de ${plan.signs.length}`} aria-current={state === "current" ? "step" : undefined}
                  className={`rounded-full border-[3px] ${state === "done" ? "border-[#468159]" : state === "current" ? "border-brand" : "border-[#c6d7ea] opacity-50 grayscale"}`}>
                  <SignThumb sign={s} className="w-11 h-11 text-xl" />
                </li>
              );
            })}
          </ol>
        )}
        {/* Chaveiro do robô: uma chave por sinal aprendido da caixa da vez. */}
        {(inSign || step === "aprendeu") && <KeyRing trail={trail} fresh={step === "aprendeu"} />}
      </header>

      <main className="flex-1 flex flex-col items-center justify-center gap-[clamp(0.5rem,2svh,1.5rem)] px-4 pb-2 text-center">
        {step === "inicio" && (
          <>
            <ScreenTitle>Começar a sessão da trilha {trail.name}</ScreenTitle>
            {story ? (
              <>
                {/* Historinha: o robô não consegue abrir a caixa e pede AJUDA; depois aparece o ▶. */}
                <div className="w-full overflow-hidden flex justify-center pb-2">
                  <StoryIntro trail={trail} onStoryDone={() => setStoryDone(true)} leaving={storyLeaving} />
                </div>
                <div className={storyDone && !storyLeaving ? "pop" : "invisible"}>
                  <GoButton label="Ajudar o robô" onClick={leaveStory}>▶</GoButton>
                </div>
              </>
            ) : <>
            {/* O mascote entra andando da esquerda; no ▶, segue para a direita e o jogo começa. */}
            <div className="w-full overflow-hidden flex justify-center pb-2">
              <div className={`relative ${leaving ? "walk-out" : "walk-in"}`}
                onAnimationEnd={event => { if (leaving && event.target === event.currentTarget) startGame(); }}>
                <Mascot className={`w-32 md:w-40 ${leaving ? "bob" : "bob-in"}`} />
                <span className={`block mx-auto -mt-1 h-3 w-24 rounded-[50%] bg-deep/15 ${leaving ? "shadow-step" : "shadow-step-in"}`} aria-hidden="true" />
              </div>
            </div>
            <ul className={`flex flex-wrap justify-center gap-2 sm:gap-3 m-0 p-0 list-none max-w-4xl ${leaving ? "opacity-0 transition-opacity duration-300" : "pop-late"}`} aria-hidden="true">
              {/* Capa da trilha: sinal aprendido fica colorido e com estrela; o que falta, em preto e branco. */}
              {trail.signs.map((s, i) => {
                const learned = isLearned(progress, s);
                return (
                  <li key={s.id} className={`relative ${s.kind === "letter"
                    ? "rounded-2xl bg-white border-4 border-white shadow px-3 py-2 text-2xl sm:text-3xl"
                    : `w-20 sm:w-32 rounded-xl border-4 shadow bg-white ${i % 2 ? "rotate-2" : "-rotate-2"}`} ${learned ? "border-[#468159]" : "border-white"}`}>
                    <span className={`block overflow-hidden rounded-lg ${learned ? "" : "grayscale opacity-70"}`}>
                      {s.kind === "letter" ? <SignName sign={s} /> : <Scene signId={s.id} single />}
                    </span>
                    {learned && <span className="absolute -top-3 -right-3 w-8 h-8 rounded-full bg-sun border-2 border-gold grid place-items-center text-base">⭐</span>}
                  </li>
                );
              })}
            </ul>
            <div className={leaving ? "invisible" : "pop-late"}>
              <GoButton label="Começar" onClick={() => {
                if (reduced) return go("ver");
                setLeaving(true);
                // Se a animação não terminar (aba em segundo plano), o jogo começa mesmo assim.
                leaveTimer.current = window.setTimeout(startGame, 1300);
              }}>▶</GoButton>
            </div>
            </>}
          </>
        )}
        {step === "caminho" && (
          <>
            <ScreenTitle>Caminho até a caixa do robô</ScreenTitle>
            <BoxPath key={trailBox?.key ?? ""} trail={trail} />
            <div className="pop-seq" style={{animationDelay: "3s"}}>
              <GoButton label="Começar os sinais" onClick={() => go("ver")}>▶</GoButton>
            </div>
          </>
        )}
        {step === "ver" && <StepVer key={sign.id} sign={sign} onDone={() => { markStep(sign.id, "ver"); go("reconhecer"); }} />}
        {step === "reconhecer" && (
          <StepReconhecer key={sign.id} sign={sign} trail={trail} onTip={setTip} onCelebrate={celebrate}
            onDone={() => { markStep(sign.id, "reconhecer"); go("fazer"); }} />
        )}
        {step === "fazer" && <StepFazerJunto key={sign.id} sign={sign} onTip={setTip} onCelebrate={celebrate} onDone={finishSign} />}
        {step === "aprendeu" && (
          <StepAprendeu key={sign.id} trail={trail} sign={sign} onCelebrate={celebrate} onTip={setTip} onNext={advance}
            nextIsChallenge={groupEnds(index)} />
        )}
        {step === "desafio" && <StepDesafio trail={trail} signs={challenge} onTip={setTip} onCelebrate={celebrate} onDone={goToBox} />}
        {step === "caixa" && <BoxOpening trail={trail} onCelebrate={celebrate} onDone={() => afterBox.current()} />}
        {step === "fim" && <TrailEnd trail={trail} signs={plan.signs} onNext={() => go("album")} />}
        {step === "album" && <StepAlbum trail={trail} onCelebrate={celebrate} onTip={setTip} onHome={onExit} onAlbum={onOpenAlbum} />}
      </main>

      <p className="m-0 px-4 pb-3 text-center text-sm md:text-base text-slate-600 min-h-[2.5rem]" role="status">
        {(tip || defaultTip(step, trail, plan.signs.length, story)) && (
          <><strong className="text-brand">Para o adulto · </strong>{tip || defaultTip(step, trail, plan.signs.length, story)}</>
        )}
      </p>
      <Celebrate burst={burst} />
    </div>
  );
}

function defaultTip(step: Step, trail: Trail, count: number, story: boolean) {
  switch (step) {
    case "inicio": return `${story ? "O robô não consegue abrir a caixa e pede AJUDA em Libras. Cada sinal aprendido vale uma chave; depois de cada grupo de sinais, a criança ensina os sinais ao robô e a caixa abre. " : ""}Sente perto da criança. Toque no botão grande para começar.`;
    case "caminho": return "Cada cena é um sinal: aprendendo, a criança ganha uma chave. Depois, no desafio, ela ensina estes sinais ao robô, as chaves abrem os cadeados e a caixa abre. Toque no botão grande para começar.";
    case "caixa": return "A caixa abriu! A primeira traz um enfeite surpresa para o robô; a última, um fundo novo para a criança escolher.";
    case "ver": return "Assistam juntos. Use 🔁 para repetir e 🐢 para ver mais devagar.";
    case "reconhecer": return "A criança toca na figura que combina com o sinal.";
    case "fim": return `Trilha ${trail.name} concluída! Leiam a missão e imprimam as tirinhas para usar os sinais em casa.`;
    default: return "";
  }
}
