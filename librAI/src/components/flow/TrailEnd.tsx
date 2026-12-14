import { useRef } from "react";
import { MissionText } from "@/components/family/MissionText";
import { Sign, Trail } from "@/domain/routine/trails";
import { isLearned, useProgress } from "@/domain/routine/progress";
import { hasScene, Scene } from "./scenes/Scenes";
import { Mascot, NextButton, ScreenTitle } from "./ui";

// Quadros do sinal para a tirinha: três momentos do vídeo, extraídos em
// public/sign-frames. Nas letras, o GIF do alfabeto manual.
export const signFrames = (sign: Sign) => sign.media.type === "gif"
  ? [sign.media.src]
  : [1, 2, 3].map(n => `${import.meta.env.BASE_URL}sign-frames/${sign.id}-${n}.jpg`);

export function ScenePanel({ sign }: { sign: Sign }) {
  return hasScene(sign.id)
    ? <Scene signId={sign.id} />
    : <span className="w-full aspect-[4/3] grid place-items-center text-5xl bg-sky" aria-hidden="true">{sign.icon}</span>;
}

// Tirinha: a cena da rotina e, ao lado, o sinal em quadros numerados.
// done: carimbo automático com o que a criança já fez na trilha.
export function SignStrip({ sign, done }: { sign: Sign; done?: boolean }) {
  const frames = signFrames(sign);
  return (
    <figure className="strip m-0 rounded-2xl bg-white border-[3px] border-deep p-2 shadow-[4px_4px_0_#12295a]">
      <figcaption className="flex items-baseline justify-between gap-2 px-1 pb-1.5">
        <strong className="font-head text-lg md:text-xl tracking-wide">{sign.label}</strong>
        <span className="flex items-center gap-2">
          <span className="hidden sm:inline text-[11px] text-slate-500">Quando acontece · Como sinalizar</span>
          {done !== undefined && (
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-head border-2 ${done ? "bg-[#e2f2e7] text-[#286640] border-[#468159]" : "bg-[#fff4ea] text-[#a14406] border-[#f1c9a5]"}`}>
              {done ? "✓ Feito" : "Praticar de novo"}
            </span>
          )}
        </span>
      </figcaption>
      <div className="grid grid-cols-[1.3fr_auto_3fr] items-center gap-1.5">
        <div className="rounded-lg overflow-hidden border-2 border-deep"><ScenePanel sign={sign} /></div>
        <span className="text-deep text-xl font-bold" aria-hidden="true">→</span>
        <ol className={`grid gap-1 m-0 p-0 list-none ${frames.length === 1 ? "grid-cols-1 max-w-[45%]" : "grid-cols-3"}`} aria-label={`Sinal ${sign.label} em quadros`}>
          {frames.map((src, i) => (
            <li key={src} className="relative rounded-lg overflow-hidden border-2 border-deep bg-white">
              <img src={src} alt={frames.length > 1 ? `Sinal ${sign.label}, momento ${i + 1}` : `Sinal ${sign.label}`}
                className="block w-full aspect-[4/3] object-cover" loading="lazy" />
              {frames.length > 1 && (
                <span className="absolute top-1 left-1 w-5 h-5 rounded-full bg-sun border border-deep text-[11px] font-bold grid place-items-center" aria-hidden="true">{i + 1}</span>
              )}
            </li>
          ))}
        </ol>
      </div>
    </figure>
  );
}

// Fim da trilha: comemoração para a criança e, logo abaixo, a parte da família
// com a missão e as tirinhas para imprimir e colar em casa.
export function TrailEnd({ trail, signs, onNext }: { trail: Trail; signs: Sign[]; onNext: () => void }) {
  const sheet = useRef<HTMLElement>(null);
  const progress = useProgress();
  function print() {
    document.querySelectorAll(".print-target").forEach(node => node.classList.remove("print-target"));
    sheet.current?.classList.add("print-target");
    window.print();
  }

  return (
    <>
      <ScreenTitle>Trilha {trail.name} concluída</ScreenTitle>
      {/* Comemoração: o robô enfeitado no fundo que a criança escolheu e as figurinhas da trilha. */}
      <section className="flex flex-col items-center gap-5 w-full max-w-4xl">
        <div className="relative">
          <span className="rays absolute -inset-8 rounded-full" aria-hidden="true" />
          <Mascot className="jump relative w-28 sm:w-36 md:w-40" />
        </div>
        <p className="pop m-0 font-head font-bold text-[clamp(2rem,7vw,3.5rem)] leading-none text-brand">Trilha concluída!</p>
        <ul className="flex flex-wrap justify-center gap-3 m-0 p-0 list-none" aria-label="Sinais aprendidos na trilha">
          {trail.signs.filter(s => isLearned(progress, s) || signs.includes(s)).map((s, i) => (
            <li key={s.id} aria-label={s.label} className="pop-seq relative w-24 sm:w-28 rounded-2xl overflow-hidden border-4 border-white bg-white shadow" style={{animationDelay: `${0.3 + i * 0.12}s`}}>
              <ScenePanel sign={s} />
              {isLearned(progress, s) && <span className="absolute top-0.5 right-0.5 text-lg drop-shadow" aria-hidden="true">⭐</span>}
            </li>
          ))}
        </ul>
      </section>

      <section ref={sheet} aria-labelledby="family-title"
        className="w-full max-w-5xl text-left rounded-[2rem] bg-white shadow-[0_8px_0_#c6d7ea] p-5 md:p-8 mt-4">
        <p className="m-0 text-xs font-semibold uppercase tracking-widest text-brand">Para a família · Trilha {trail.name}</p>
        <h3 id="family-title" className="font-head text-2xl md:text-3xl mt-1 mb-4">A missão de hoje</h3>
        <div className="rounded-2xl bg-[#fff2d2] border-l-8 border-gold p-4 md:p-5">
          <p className="m-0 font-head text-xl md:text-2xl leading-snug"><MissionText text={trail.mission} /></p>
          <p className="m-0 mt-2 text-sm text-slate-600">Não precisa sinalizar perfeito: o importante é usar o sinal com a criança, no momento certo da rotina.</p>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-3 mt-7 mb-3">
          <div>
            <h4 className="font-head text-xl md:text-2xl m-0">Tirinhas dos sinais</h4>
            <p className="m-0 text-sm text-slate-600">Cada tirinha liga a cena da rotina ao sinal. Imprimam e colem onde a cena acontece: no banheiro, na cozinha, perto da cama.</p>
          </div>
          <button type="button" onClick={print}
            className="no-print rounded-full bg-brand text-white px-5 py-2.5 font-head shadow-[0_4px_0_#12295a] active:translate-y-0.5">Imprimir as tirinhas</button>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {trail.signs.map(sign => <SignStrip key={sign.id} sign={sign} done={isLearned(progress, sign)} />)}
        </div>
        <p className="m-0 mt-4 text-xs text-slate-500">
          {trail.group === "rotina" ? "Quadros dos sinais: V-LIBRASIL (UFPE) e Dicionário de Libras do INES." : "Animações do alfabeto: acervo da UFES."} Amanhã, abram a área da família para marcar se usaram os sinais.
        </p>
      </section>

      {/* Depois da parte da família, a criança vê as figurinhas novas no álbum. */}
      <NextButton onClick={onNext} label="Ver as figurinhas no álbum" autoFocus={false} />
    </>
  );
}
