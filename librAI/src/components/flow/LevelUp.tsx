import { KeyIcon } from "./Rewards";
import { useTrailBox } from "@/domain/routine/rewards";
import { useEffect } from "react";
import { Sign, Trail } from "@/domain/routine/trails";
import { hasScene, Scene } from "./scenes/Scenes";
import { SignName, SignThumb } from "./SignBits";
import { Mascot, NextButton, ScreenTitle } from "./ui";

// Tela de passagem de nível dentro da trilha: a comemoração de cada sinal
// aprendido. O caminho mostra os sinais da trilha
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

// UHUL! Depois do Fazer junto, a criança vê o sinal virar estrela no caminho
// e ganha uma chave, que voa para o chaveiro do robô no topo da tela.
export function StepAprendeu({ trail, sign, onCelebrate, onTip, onNext, nextIsChallenge }: AprendeuProps) {
  const reached = trail.signs.indexOf(sign) + 1;
  const total = trail.signs.length;
  const unit = sign.kind === "letter" ? "letra" : "palavra";
  const box = useTrailBox(trail);
  useEffect(() => {
    onCelebrate();
    onTip(`Comemorem juntos! A criança aprendeu a ${ordinal(reached)} ${unit} da trilha: ${sign.label}.${box ? " Ela ganhou uma chave para a caixa do robô." : ""}${nextIsChallenge ? " Agora vem o desafio: o robô esqueceu os sinais e a criança ensina." : ""}`);
    // A dica vale para a chegada na tela.
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
          {/* A chave ganha: aparece grande sobre a cena e voa para o chaveiro, no topo. */}
          {box && <KeyIcon className="key-fly absolute left-1/2 top-1/3 w-28 z-20 drop-shadow-lg" />}
        </div>
      </div>
      <TrailPath trail={trail} reached={reached} />
      <NextButton onClick={onNext} label={nextIsChallenge ? "Ir para o desafio" : "Próximo sinal"} />
    </>
  );
}
