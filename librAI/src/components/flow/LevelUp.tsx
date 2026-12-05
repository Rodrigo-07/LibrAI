import { useEffect, useMemo } from "react";
import { Sign, Trail } from "@/domain/routine/trails";
import { hasScene, Scene } from "./scenes/Scenes";
import { SignName, SignThumb } from "./SignBits";
import { GoButton, Mascot, NextButton, ScreenTitle } from "./ui";

// Telas de passagem de nível dentro da trilha: a comemoração de cada sinal
// aprendido e a abertura do desafio. O caminho mostra os sinais da trilha
// como estações, com a bandeira do desafio no fim.

function TrailPath({ trail, reached, flag = false }: { trail: Trail; reached: number; flag?: boolean }) {
  return (
    <ol className="relative flex items-center justify-center gap-0.5 sm:gap-3 m-0 p-0 list-none" aria-label={`${reached} de ${trail.signs.length} sinais aprendidos`}>
      {trail.signs.map((s, i) => {
        const done = i < reached;
        const current = i === reached - 1 && !flag;
        return (
          <li key={s.id} className="flex items-center gap-0.5 sm:gap-3" aria-hidden="true">
            <span className={`relative rounded-full border-[3px] transition
              ${current ? "border-gold pop" : ""}
              ${done && !current ? "border-[#468159]" : ""} ${!done ? "border-[#c6d7ea] grayscale opacity-60" : ""}`}>
              <SignThumb sign={s} className={current ? "w-12 h-12 sm:w-16 sm:h-16 text-2xl sm:text-3xl" : "w-9 h-9 sm:w-12 sm:h-12 text-lg sm:text-xl"} />
              {done && <span className="absolute -top-2 -right-2 text-base">⭐</span>}
            </span>
            {i < trail.signs.length - 1 && <span className={`w-2 sm:w-4 h-1 shrink-0 rounded-full ${i < reached - 1 ? "bg-[#468159]" : "bg-[#c6d7ea]"}`} />}
          </li>
        );
      })}
      <li className="flex items-center gap-0.5 sm:gap-3" aria-hidden="true">
        <span className={`w-2 sm:w-4 h-1 shrink-0 rounded-full ${reached >= trail.signs.length ? "bg-[#468159]" : "bg-[#c6d7ea]"}`} />
        <span className={`grid place-items-center rounded-full border-[3px] ${flag ? "w-12 h-12 sm:w-16 sm:h-16 text-2xl sm:text-3xl bg-sun border-gold pop" : "w-9 h-9 sm:w-12 sm:h-12 text-lg sm:text-xl bg-white border-[#c6d7ea]"}`}>🏁</span>
      </li>
    </ol>
  );
}

const ordinal = (n: number) => `${n}ª`;

interface AprendeuProps {
  trail: Trail;
  sign: Sign;
  onCelebrate: () => void;
  onTip: (text: string) => void;
  onNext: () => void;
  nextIsChallenge: boolean;
}

// UHUL! Depois do Fazer junto, a criança vê o sinal virar estrela no caminho.
export function StepAprendeu({ trail, sign, onCelebrate, onTip, onNext, nextIsChallenge }: AprendeuProps) {
  const reached = trail.signs.indexOf(sign) + 1;
  const total = trail.signs.length;
  const unit = sign.kind === "letter" ? "letra" : "palavra";
  useEffect(() => {
    onCelebrate();
    onTip(reached === total
      ? `Todos os ${total} sinais da trilha! Comemorem juntos: depois vem o desafio.`
      : `Comemorem juntos! A criança aprendeu a ${ordinal(reached)} ${unit} da trilha: ${sign.label}.`);
  }, [sign, reached, total, unit, onCelebrate, onTip]);

  return (
    <>
      <ScreenTitle>Uhul! Você aprendeu a {ordinal(reached)} {unit}: {sign.label}. {reached} de {total}.</ScreenTitle>
      <p className="pop m-0 font-head font-bold text-[clamp(3rem,min(12vw,12svh),6rem)] leading-none text-gold drop-shadow-[0_4px_0_#c99620]" aria-hidden="true">UHUL!</p>
      <div className="relative flex items-end justify-center gap-2 sm:gap-6">
        <Mascot className="jump w-24 sm:w-28 md:w-[min(9rem,22svh)] shrink-0" />
        <div className="relative">
          <span className="rays absolute -inset-10 rounded-full" aria-hidden="true" />
          <figure className="pop relative m-0 w-[min(56vw,280px,calc((100svh-490px)*4/3))] rounded-3xl bg-white border-[6px] border-white shadow-xl rotate-2 overflow-hidden">
            {hasScene(sign.id)
              ? <Scene signId={sign.id} />
              : <span className="w-full aspect-[4/3] grid place-items-center text-[6rem] bg-sky" aria-hidden="true">{sign.icon}</span>}
            <figcaption className="font-head text-xl sm:text-2xl py-1.5 text-center"><SignName sign={sign} /></figcaption>
          </figure>
        </div>
      </div>
      <TrailPath trail={trail} reached={reached} />
      <NextButton onClick={onNext} label={nextIsChallenge ? "Ir para o desafio" : "Próximo sinal"} />
    </>
  );
}

// Abertura do desafio: o mascote apresenta e mostra as cenas que vão voltar.
export function StepDesafioIntro({ trail, onTip, onStart }: { trail: Trail; onTip: (text: string) => void; onStart: () => void }) {
  const preview = useMemo(() => [...trail.signs].sort(() => Math.random() - 0.5), [trail]);
  useEffect(() => {
    onTip("Agora é o desafio: as cenas voltam sem o vídeo e a criança lembra cada sinal. Se esquecer, o botão ? mostra os sinais.");
  }, [onTip]);
  return (
    <>
      <ScreenTitle>Desafio da trilha {trail.name}: lembre os {trail.signs.length} sinais</ScreenTitle>
      <div className="relative flex flex-col items-center">
        <span className="rays absolute -inset-8 rounded-full" aria-hidden="true" />
        <Mascot className="jump relative w-28 md:w-[min(10rem,20svh)]" />
        <span className="pop absolute -right-6 -top-2 text-6xl" aria-hidden="true">🏆</span>
      </div>
      <p className="pop m-0 font-head font-bold text-[clamp(2.6rem,min(10vw,10svh),5rem)] leading-none text-brand" aria-hidden="true">DESAFIO!</p>
      <ul className="flex flex-wrap justify-center gap-2 sm:gap-3 m-0 p-0 list-none max-w-5xl" aria-hidden="true">
        {preview.map((s, i) => (
          <li key={s.id} className={`w-28 sm:w-[min(10rem,13vw,calc((100svh-480px)*4/3))] rounded-xl overflow-hidden border-4 border-white shadow bg-white ${i % 2 ? "rotate-3" : "-rotate-3"}`}>
            {hasScene(s.id) ? <Scene signId={s.id} single /> : <span className="w-full aspect-[4/3] grid place-items-center text-4xl bg-sky">{s.icon}</span>}
          </li>
        ))}
      </ul>
      <GoButton label="Começar o desafio" onClick={onStart}>▶</GoButton>
    </>
  );
}
