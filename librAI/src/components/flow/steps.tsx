import { useMemo, useState } from "react";
import { Sign, Trail } from "@/domain/routine/trails";
import { SignMedia } from "./SignMedia";
import { hasScene, Scene } from "./scenes/Scenes";
import { LetterWord } from "./SignBits";
import { NextButton, ScreenTitle, SkipLink } from "./ui";

const shuffle = <T,>(items: T[]) => {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};
const capitalize = (word: string) => word.charAt(0) + word.slice(1).toLowerCase();

interface StepProps {
  sign: Sign;
  trail: Trail;
  onTip: (text: string) => void;
  onCelebrate: () => void;
  onDone: () => void;
}

// 1. Ver (Lembrar): a criança observa o sinal ao lado da figura.
export function StepVer({ sign, onDone }: Pick<StepProps, "sign" | "onDone">) {
  return (
    <>
      <ScreenTitle>Ver o sinal {sign.label}</ScreenTitle>
      <div className="flex flex-wrap items-center justify-center gap-6 md:gap-12">
        {hasScene(sign.id)
          ? <div className="w-[min(86vw,440px,calc((100svh-310px)*4/3))] rounded-3xl overflow-hidden border-4 border-white shadow-md"><Scene signId={sign.id} /></div>
          : <span className="flex flex-col items-center gap-3">
              <span className="text-[clamp(5rem,14vw,9rem)] leading-none" aria-hidden="true">{sign.icon}</span>
              {sign.kind === "letter" && <LetterWord sign={sign} className="text-4xl md:text-5xl" />}
            </span>}
        <SignMedia sign={sign} side />
      </div>
      <NextButton onClick={onDone} label="Já vi, continuar" autoFocus={false} />
    </>
  );
}

// 2. Reconhecer (Compreender): três figuras grandes, uma combina com o sinal.
export function StepReconhecer({ sign, trail, onTip, onCelebrate, onDone }: StepProps) {
  const options = useMemo(
    () => shuffle([sign, ...shuffle(trail.signs.filter(other => other !== sign)).slice(0, 2)]),
    [sign, trail],
  );
  const [wrong, setWrong] = useState<string[]>([]);
  const [right, setRight] = useState(false);
  // Com cenas para todas as opções, a criança escolhe a situação; senão, a figura.
  const useScenes = options.every(option => hasScene(option.id));

  function choose(option: Sign) {
    if (right) return;
    if (option !== sign) {
      setWrong(list => [...list, option.id]);
      onTip(sign.kind === "letter"
        ? `Ainda não. Vejam o sinal de novo e procurem a figura que começa com ${sign.id}.`
        : "Ainda não. Vejam o sinal de novo e procurem a figura que combina com ele.");
      return;
    }
    setRight(true);
    onCelebrate();
    onTip(sign.kind === "letter" ? `Isso! ${capitalize(sign.word)} começa com ${sign.id}.` : `Isso! Esse é o sinal de ${sign.label}.`);
  }

  return (
    <>
      <ScreenTitle>Reconhecer: qual figura combina com o sinal?</ScreenTitle>
      <SignMedia sign={sign} size="md" slowControl={false} />
      <div className={`grid gap-3 md:gap-5 w-full ${useScenes
        ? "grid-cols-1 sm:grid-cols-3 max-w-[900px]"
        : "grid-cols-3 max-w-[620px]"}`}>
        {options.map(option => {
          const isWrong = wrong.includes(option.id);
          const isRight = right && option === sign;
          return (
            <button key={option.id} type="button" aria-label={option.word.toLowerCase()} disabled={isWrong || right}
              onClick={() => choose(option)}
              className={`rounded-3xl border-4 bg-white overflow-hidden transition
                ${useScenes ? "p-0" : "aspect-square grid place-items-center text-[clamp(3.2rem,11vw,5.5rem)]"}
                ${isRight ? "border-[#468159] bg-[#e2f2e7]" : isWrong ? "opacity-40 border-slate-200 shake" : "border-[#c6d7ea] hover:border-brand"}`}>
              {useScenes ? <span aria-hidden="true"><Scene signId={option.id} /></span> : <span aria-hidden="true">{option.icon}</span>}
            </button>
          );
        })}
      </div>
      {right && <NextButton onClick={onDone} />}
    </>
  );
}
