import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { preloadSigns } from "@/components/flow/SignMedia";
import { useReducedMotion } from "@/components/flow/useReducedMotion";
import { Sign, Trail } from "@/domain/routine/trails";
import { FazerResult, giveMission, isDone, isLearned, markStep, resetTrail, useProgress } from "@/domain/routine/progress";
import { StepReconhecer, StepVer } from "@/components/flow/steps";
import { StepFazerJunto } from "@/components/flow/StepFazerJunto";
import { StepDesafio } from "@/components/flow/StepDesafio";
import { StepAprendeu, StepDesafioIntro } from "@/components/flow/LevelUp";
import { TrailEnd } from "@/components/flow/TrailEnd";
import { StepAlbum } from "@/components/flow/StepAlbum";
import { Celebrate } from "@/components/flow/Celebrate";
import { SignName, SignThumb } from "@/components/flow/SignBits";
import { Scene } from "@/components/flow/scenes/Scenes";
import { ArrowLeftIcon, BarButton, GoButton, Mascot, RestartIcon, ScreenTitle } from "@/components/flow/ui";

type Step = "inicio" | "ver" | "reconhecer" | "fazer" | "aprendeu" | "desafioIntro" | "desafio" | "fim" | "album";
const SIGN_STEPS: { id: Step; label: string }[] = [
  {id: "ver", label: "Ver"},
  {id: "reconhecer", label: "Reconhecer"},
  {id: "fazer", label: "Praticar"},
];

interface Props {
  trail: Trail;
  onExit: () => void;
  onOpenAlbum: () => void;
}

// Trilha da criança: o mascote abre, os seis sinais vêm em sequência
// (Ver → Reconhecer → Praticar, com comemoração a cada um), depois o desafio
// com as cenas e, no fim, a tela da família com a missão e as tirinhas.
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

  function advance() {
    if (index < plan.signs.length - 1) {
      setIndex(i => i + 1);
      go("ver");
    } else {
      go("desafioIntro");
    }
  }

  useEffect(() => { preloadSigns(plan.signs); }, [plan]);

  // Voltar: uma etapa para trás; do Ver, volta ao Fazer junto do sinal anterior.
  function back() {
    if (step === "fazer") go("reconhecer");
    else if (step === "reconhecer") go("ver");
    else if (step === "ver" && index > 0) { setIndex(i => i - 1); go("fazer"); }
    else if (step === "ver") go("inicio");
    else if (step === "desafio") go("desafioIntro");
    else if (step === "desafioIntro" || step === "aprendeu") go("fazer");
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

  const inSign = step === "ver" || step === "reconhecer" || step === "fazer";

  return (
    <div className="min-h-screen bg-sky flex flex-col overflow-x-hidden">
      {/* Barra da sessão: casa, um círculo por sinal e as três etapas */}
      <header className="flex flex-wrap items-center gap-3 px-4 py-2 md:px-8">
        <button type="button" onClick={onExit} aria-label="Sair da sessão e voltar às trilhas" title="Voltar às trilhas"
          className="w-14 h-14 rounded-full bg-white border-2 border-[#9cb1cd] text-2xl grid place-items-center">🏠</button>
        {(inSign || step === "aprendeu" || step === "desafioIntro" || step === "desafio" || step === "album") && (
          <BarButton label="Voltar para a etapa anterior" onClick={back}><ArrowLeftIcon /></BarButton>
        )}
        <BarButton label={`Recomeçar a trilha ${trail.name}`} onClick={restart}><RestartIcon /></BarButton>
        {(inSign || step === "inicio") && (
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
        {inSign && (
          <ol className="flex gap-1.5 m-0 p-0 list-none md:ml-auto w-full md:w-auto justify-between" aria-label="Etapas do sinal">
            {SIGN_STEPS.map((item, i) => {
              const position = SIGN_STEPS.findIndex(s => s.id === step);
              const state = i < position ? "done" : i === position ? "current" : "next";
              return (
                <li key={item.id} aria-current={state === "current" ? "step" : undefined}
                  aria-label={item.label}
                  className={`flex items-center rounded-full px-3 sm:px-4 py-2 font-head text-sm md:text-base whitespace-nowrap
                    ${state === "current" ? "bg-brand text-white" : state === "done" ? "bg-[#e2f2e7] text-[#286640]" : "bg-white text-slate-500"}`}>
                  <span aria-hidden="true">{item.label}</span>
                </li>
              );
            })}
          </ol>
        )}
      </header>

      <main className="flex-1 flex flex-col items-center justify-center gap-[clamp(0.5rem,2svh,1.5rem)] px-4 pb-2 text-center">
        {step === "inicio" && (
          <>
            <ScreenTitle>Começar a sessão da trilha {trail.name}</ScreenTitle>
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
            nextIsChallenge={index === plan.signs.length - 1} />
        )}
        {step === "desafioIntro" && <StepDesafioIntro trail={trail} onTip={setTip} onStart={() => go("desafio")} />}
        {step === "desafio" && <StepDesafio trail={trail} onTip={setTip} onCelebrate={celebrate} onDone={() => { giveMission(trail.id); go("fim"); }} />}
        {step === "fim" && <TrailEnd trail={trail} signs={plan.signs} onNext={() => go("album")} />}
        {step === "album" && <StepAlbum trail={trail} onCelebrate={celebrate} onTip={setTip} onHome={onExit} onAlbum={onOpenAlbum} />}
      </main>

      <p className="m-0 px-4 pb-3 text-center text-sm md:text-base text-slate-600 min-h-[2.5rem]" role="status">
        {(tip || defaultTip(step, trail, plan.signs.length)) && (
          <><strong className="text-brand">Para o adulto · </strong>{tip || defaultTip(step, trail, plan.signs.length)}</>
        )}
      </p>
      <Celebrate burst={burst} />
    </div>
  );
}

function defaultTip(step: Step, trail: Trail, count: number) {
  switch (step) {
    case "inicio": return `Sente perto da criança. São ${count} sinais, um depois do outro. Toque no botão grande para começar.`;
    case "ver": return "Assistam juntos. Use 🔁 para repetir e 🐢 para ver mais devagar.";
    case "reconhecer": return "A criança toca na figura que combina com o sinal.";
    case "desafio": return "Desafio da trilha: a criança lembra cada sinal pela cena.";
    case "fim": return `Trilha ${trail.name} concluída! Leiam a missão e imprimam as tirinhas para usar os sinais em casa.`;
    default: return "";
  }
}
