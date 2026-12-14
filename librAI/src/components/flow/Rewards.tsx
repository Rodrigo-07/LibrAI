import React, { Fragment, useEffect, useRef, useState } from "react";
import { chooseTheme, isLearned, openBox, useProgress } from "@/domain/routine/progress";
import { Reward, themeChoices, TrailBox, useCollection, useTrailBox } from "@/domain/routine/rewards";
import { Trail, trails } from "@/domain/routine/trails";
import { Accessory, Mascot } from "./Robot";
import { NextButton, ScreenTitle } from "./ui";
import { SignMedia } from "./SignMedia";
import { Scene } from "./scenes/Scenes";
import { SignName } from "./SignBits";
import { useReducedMotion } from "./useReducedMotion";

// A historinha da caixa do robô, contada dentro da trilha, de 3 em 3 sinais:
// 1. Abertura: o robô tenta abrir a caixa, não consegue e pede AJUDA em Libras.
// 2. Cada sinal aprendido: uma chave vai para o chaveiro do robô.
// 3. Mini-desafio: o robô esqueceu os sinais; cada cena lembrada gira uma chave num cadeado.
// 4. A caixa abre: a primeira traz um enfeite surpresa; a última, a escolha de um fundo.

const INK = "#12295a";
const allSigns = trails.flatMap(trail => trail.signs);
const signAjuda = allSigns.find(sign => sign.id === "ajudar");
const signObrigado = allSigns.find(sign => sign.id === "obrigado");

function PadlockShape({ x, y, open }: { x: number; y: number; open: boolean }) {
  return (
    <g transform={`translate(${x - 14} ${y - 17}) scale(1.4)`}>
      <path d={open ? "M5 9 V4 a5 5 0 0 1 10 0 V0" : "M5 11 V7 a5 5 0 0 1 10 0 V11"} fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
      <rect x="1" y="10" width="18" height="15" rx="4" fill={open ? "#68b36b" : "#f5be3a"} stroke={INK} strokeWidth="2.5" />
      {open
        ? <path d="M6 17.5 l3 3 5 -6" stroke="#fff" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        : <circle cx="10" cy="17" r="2.2" fill={INK} />}
    </g>
  );
}

function KeyShape() {
  return (
    <g>
      <circle cx="0" cy="0" r="7" fill="#f5be3a" stroke={INK} strokeWidth="2.5" />
      <circle cx="0" cy="0" r="2.5" fill="#fff" stroke={INK} strokeWidth="1.5" />
      <path d="M7 0 H24 M18 0 v5 M22 0 v4" stroke={INK} strokeWidth="3" strokeLinecap="round" />
    </g>
  );
}

export function KeyIcon({ className = "" }: { className?: string }) {
  return <svg viewBox="-9 -9 36 18" className={`overflow-visible ${className}`} aria-hidden="true"><KeyShape /></svg>;
}

// Chaveiro do robô, no topo da tela: uma vaga por sinal da caixa da vez.
// fresh: a chave que acabou de chegar entra pulando.
export function KeyRing({ trail, fresh = false }: { trail: Trail; fresh?: boolean }) {
  const box = useTrailBox(trail);
  if (!box) return null;
  return (
    <div className="flex items-center gap-1 rounded-full bg-white border-2 border-[#9cb1cd] pl-1 pr-2 py-1"
      role="img" aria-label={`Chaves da caixa do robô: ${box.open} de ${box.locks}`}>
      <Mascot accessory={undefined} still className="w-8 h-9" />
      {Array.from({length: box.locks}, (_, i) => (
        <span key={i} className={`w-9 h-6 grid place-items-center ${i < box.open ? "" : "opacity-25 grayscale"} ${fresh && i === box.open - 1 ? "pop-late" : ""}`}>
          <KeyIcon className="w-9" />
        </span>
      ))}
    </div>
  );
}

// Caixa do robô com uma corrente e um cadeado por sinal.
// fresh: cadeado que abre agora (a chave entra e ele abre na tela).
// opening: a tampa voa e a caixa se abre.
export function LockedChest({ locks, open, fresh = -1, opening = false, rattle = false, className = "" }: {
  locks: number; open: number; fresh?: number; opening?: boolean; rattle?: boolean; className?: string;
}) {
  const spacing = Math.min(34, 112 / locks);
  const lockX = (i: number) => 80 + (i - (locks - 1) / 2) * spacing;
  return (
    <svg viewBox="0 0 160 150" className={`overflow-visible ${className}`} aria-hidden="true">
      {opening && <circle cx="80" cy="70" r="70" fill="#ffdb7b" opacity=".6" className="pop" />}
      <g className={rattle ? "rattle" : ""}>
        <rect x="22" y="62" width="116" height="80" rx="8" fill="#e0607e" stroke={INK} strokeWidth="4" />
        <rect x="72" y="62" width="16" height="80" fill="#f5be3a" stroke={INK} strokeWidth="3" />
        <g className={opening ? "lid-off" : ""}>
          <rect x="14" y="40" width="132" height="26" rx="6" fill="#ef7f99" stroke={INK} strokeWidth="4" />
          <rect x="72" y="40" width="16" height="26" fill="#f5be3a" stroke={INK} strokeWidth="3" />
          <path d="M80 40 C58 10 34 28 56 40 Z M80 40 C102 10 126 28 104 40 Z" fill="#f5be3a" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
        </g>
        {!opening && <>
          {/* corrente que segura a tampa */}
          <path d={`M24 ${100} H136`} stroke="#9aa3ad" strokeWidth="5" strokeDasharray="7 3" strokeLinecap="round" />
          {Array.from({length: locks}, (_, i) => {
            const x = lockX(i);
            if (i === fresh) {
              return (
                <g key={i}>
                  <g className="lock-shut"><PadlockShape x={x} y={108} open={false} /></g>
                  <g className="lock-open" style={{transformOrigin: `${x}px 112px`}}><PadlockShape x={x} y={108} open /></g>
                  <g transform={`translate(${x} 117)`}><g className="key-in"><KeyShape /></g></g>
                </g>
              );
            }
            return <PadlockShape key={i} x={x} y={108} open={i < open} />;
          })}
        </>}
      </g>
    </svg>
  );
}

// Amostra de um fundo: um pedaço da tela com o robô.
export function RewardPreview({ reward, className = "" }: { reward: Reward; className?: string }) {
  return (
    <span data-theme={reward.id} className={`theme-bg theme-swatch block rounded-3xl border-4 border-white shadow-lg overflow-hidden ${className}`}>
      <Mascot accessory={null} still className="w-1/2 mx-auto mt-[12%]" />
    </span>
  );
}

// O que saiu da caixa: o robô feliz com o enfeite e o sinal OBRIGADO.
export function PrizeReveal({ prize, onClose }: { prize: Reward | null; onClose: () => void }) {
  const reduced = useReducedMotion();
  // Tudo em imagem, sem precisar ler: a caixa abre, o enfeite sai de dentro,
  // cresce para a criança ver e voa até o robô. Só então ele agradece.
  const [landed, setLanded] = useState(reduced || !prize);
  useEffect(() => {
    if (landed) return;
    const timer = window.setTimeout(() => setLanded(true), 2600);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div role="dialog" aria-modal="true" aria-label={prize ? `O robô ganhou: ${prize.name}` : "O robô abriu a caixa"}
      className="fixed inset-0 z-40 bg-deep/95 flex flex-col items-center justify-center gap-4 p-4 text-center overflow-y-auto">
      <div className="flex flex-wrap items-center justify-center gap-6 md:gap-10">
        <div className="relative w-[min(56vw,260px)]">
          <span className="rays absolute -inset-8 rounded-full" aria-hidden="true" />
          <Mascot accessory={landed && prize ? prize.id : null} face={landed ? "happy" : "smile"} still={!landed}
            className={`relative w-full ${landed && !reduced ? "jump" : ""}`} />
          {/* A caixa aberta na frente do robô; some quando o enfeite chega. */}
          <LockedChest locks={0} open={0} opening
            className={`absolute left-1/2 -translate-x-1/2 bottom-[-4%] w-[52%] ${landed ? "box-away" : "pop"}`} />
          {/* O enfeite, no mesmo desenho do robô: sobe da caixa e encaixa no lugar certo. */}
          {prize && !landed && (
            <svg viewBox="0 0 210 250" className="acc-rise absolute inset-x-0 top-0 w-full overflow-visible z-10" aria-hidden="true">
              <Accessory id={prize.id} />
            </svg>
          )}
          {prize && !landed && <span className="sparkle absolute left-1/2 bottom-[18%] text-5xl" aria-hidden="true">✨</span>}
        </div>
        {signObrigado && landed && (
          <div className="pop flex flex-col items-center gap-1">
            <span className="font-head text-3xl md:text-4xl text-sun">OBRIGADO!</span>
            <SignMedia sign={signObrigado} size="sm" slowControl={false} />
          </div>
        )}
      </div>
      <div className={`flex flex-col items-center gap-3 ${landed ? "pop" : "invisible"}`}>
        <p className="m-0 text-white/90 max-w-lg">
          <strong className="text-sun">Para o adulto · </strong>
          A criança ajudou o robô a abrir a caixa{prize ? ` e ele ganhou: ${prize.name}` : ""}! Ele agradece em Libras: façam o sinal OBRIGADO de volta para ele.
        </p>
        {landed && <NextButton onClick={onClose} label="De nada! Continuar" />}
      </div>
    </div>
  );
}

// Abre a caixa: a tampa voa, o enfeite vai para o robô e o prêmio aparece.
// Ao fechar o prêmio, a caixa vazia vai embora e a trilha segue (onFinished).
function useOpenBox(onCelebrate?: () => void, onFinished?: () => void) {
  const collection = useCollection();
  const reduced = useReducedMotion();
  const [phase, setPhase] = useState<"closed" | "opening" | "revealed" | "leaving" | "done">("closed");
  const [prize, setPrize] = useState<Reward | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  function open(box: TrailBox) {
    const next = collection.next;
    setPrize(next);
    setPhase("opening");
    timer.current = window.setTimeout(() => {
      openBox(box.key, next?.id ?? null);
      setPhase("revealed");
      onCelebrate?.();
    }, reduced ? 0 : 900);
  }
  function close() {
    setPhase("leaving");
    timer.current = window.setTimeout(() => { setPhase("done"); onFinished?.(); }, reduced ? 0 : 650);
  }
  return {phase, prize, open, close};
}

// Caixa aberta depois do mini-desafio. Primeira caixa: a silhueta do enfeite
// treme dentro dela, a caixa abre sozinha e o enfeite voa para o robô.
// Última caixa: saem dois fundos e a criança escolhe um tocando nele.
export function BoxOpening({ trail, onCelebrate, onDone }: { trail: Trail; onCelebrate?: () => void; onDone: () => void }) {
  const live = useTrailBox(trail);
  const [box] = useState(live);
  const collection = useCollection();
  const [choices] = useState(() => themeChoices(trail, collection.themes));
  const [peek] = useState(collection.next);
  const reduced = useReducedMotion();
  const opener = useOpenBox(onCelebrate, onDone);
  const [lidOff, setLidOff] = useState(false);
  const [picked, setPicked] = useState<{id: string; x: number; y: number} | null>(null);
  const [chosen, setChosen] = useState(false);
  const using = useProgress().rewards.theme;
  const timers = useRef<number[]>([]);
  useEffect(() => {
    if (box?.kind === "enfeite") timers.current.push(window.setTimeout(() => opener.open(box), reduced ? 200 : 2200));
    else timers.current.push(window.setTimeout(() => { setLidOff(true); onCelebrate?.(); }, reduced ? 200 : 1200));
    const list = timers.current;
    return () => list.forEach(clearTimeout);
    // Só na chegada à tela.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!box) return null;

  function pick(theme: Reward, event: React.MouseEvent<HTMLButtonElement>) {
    if (picked || !box) return;
    const rect = event.currentTarget.getBoundingClientRect();
    setPicked({id: theme.id, x: rect.left + rect.width / 2, y: rect.top + rect.height / 2});
    timers.current.push(window.setTimeout(() => { chooseTheme(box.key, theme.id); setChosen(true); onCelebrate?.(); }, reduced ? 0 : 600));
    timers.current.push(window.setTimeout(() => setPicked(null), reduced ? 0 : 1100));
  }

  if (box.kind === "enfeite") {
    return (
      <>
        <ScreenTitle>A caixa do robô vai abrir</ScreenTitle>
        <div className="flex items-end justify-center gap-4 sm:gap-10">
          <Mascot face="happy" className="w-28 sm:w-36 md:w-40" />
          <div className="relative w-40 sm:w-52">
            {/* Silhueta do enfeite tremendo dentro da caixa: dá curiosidade antes da surpresa. */}
            {peek && opener.phase === "closed" && (
              <span className="rattle absolute left-1/2 -translate-x-1/2 -top-14 text-6xl [filter:brightness(0)] opacity-40" aria-hidden="true">{peek.icon}</span>
            )}
            {opener.phase === "closed" && <span className="pop absolute -top-16 right-0 font-head text-5xl text-[#c75608]" aria-hidden="true">?</span>}
            <LockedChest locks={box.locks} open={box.locks} opening={opener.phase !== "closed"} rattle={opener.phase === "closed" && !reduced} className="w-full" />
          </div>
        </div>
        {opener.phase === "revealed" && <PrizeReveal prize={opener.prize} onClose={opener.close} />}
      </>
    );
  }

  return (
    <>
      <ScreenTitle>A caixa abriu: escolha um fundo novo</ScreenTitle>
      <div className="flex items-end justify-center gap-4 sm:gap-8">
        <Mascot face="happy" className={`w-24 sm:w-32 md:w-36 ${chosen && !reduced ? "jump" : ""}`} />
        <LockedChest locks={box.locks} open={box.locks} opening={lidOff} className="w-36 sm:w-44" />
      </div>
      {/* Dois fundos saem da caixa: a criança toca no que quiser. */}
      <div className={`flex items-center justify-center gap-6 sm:gap-12 ${lidOff ? "" : "invisible"}`}>
        {choices.map((theme, i) => {
          const selected = chosen && using === theme.id;
          return (
            <button key={theme.id} type="button" onClick={event => pick(theme, event)} disabled={chosen}
              aria-label={`Escolher o fundo ${theme.name}`} aria-pressed={selected}
              className={`pop-seq relative w-28 h-28 sm:w-36 sm:h-36 rounded-full border-[6px] bg-white shadow-xl transition
                ${selected ? "border-[#468159] scale-110" : chosen ? "border-white opacity-40 scale-90" : "border-sun ring-pulse"}`}
              style={{animationDelay: `${0.2 + i * 0.3}s`}}>
              <span data-theme={theme.id} className="theme-bg theme-swatch absolute inset-0 rounded-full overflow-hidden grid place-items-center">
                <Mascot accessory={null} still className="w-1/2 mt-2" />
              </span>
              {selected && <span className="pop absolute -top-1 -right-1 w-11 h-11 rounded-full bg-[#468159] border-4 border-white text-white text-2xl grid place-items-center" aria-hidden="true">✓</span>}
              {!chosen && i === 0 && <span className="tap-hint absolute -bottom-3 -right-4 text-5xl drop-shadow" aria-hidden="true">👆</span>}
            </button>
          );
        })}
      </div>
      <div className={chosen ? "pop" : "invisible"}>
        <NextButton onClick={onDone} label="Continuar" autoFocus={chosen} />
      </div>
      {picked && (
        <div data-theme={picked.id} className="theme-bg theme-reveal" aria-hidden="true"
          style={{"--x": `${picked.x}px`, "--y": `${picked.y}px`} as React.CSSProperties} />
      )}
    </>
  );
}

// Abertura da trilha, contada em três tempos: o robô chega ao lado da caixa,
// tenta abrir (a caixa chacoalha e não abre) e pede AJUDA em Libras.
export function StoryIntro({ trail, onStoryDone, leaving = false }: { trail: Trail; onStoryDone?: () => void; leaving?: boolean }) {
  const box = useTrailBox(trail);
  const reduced = useReducedMotion();
  const [beat, setBeat] = useState(reduced ? 2 : 0);
  useEffect(() => {
    if (reduced) { onStoryDone?.(); return; }
    const timers = [
      window.setTimeout(() => setBeat(1), 1700),
      window.setTimeout(() => { setBeat(2); onStoryDone?.(); }, 3600),
    ];
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!box) return null;

  return (
    <div className="flex flex-wrap items-end justify-center gap-3 sm:gap-6 w-full max-w-4xl">
      {/* Balão do robô pedindo AJUDA; o espaço fica reservado para a cena não pular. */}
      <div className={`flex flex-col items-center rounded-3xl bg-white border-4 border-[#9cb1cd] p-2 shadow-lg self-center
        ${beat === 2 && !leaving ? "pop" : "invisible"}`} aria-hidden={beat !== 2}>
        <span className="font-head text-2xl md:text-3xl text-[#c75608] leading-none mb-1">AJUDA!</span>
        {signAjuda && <SignMedia sign={signAjuda} size="hint" slowControl={false} />}
      </div>
      {/* No ▶, o robô sai andando para a direita, rumo ao caminho dos cadeados. */}
      <div className={`relative z-10 ${leaving ? "walk-out" : "walk-in-short"}`}>
        <Mascot className={`w-28 sm:w-36 md:w-40 ${beat === 0 ? "bob-in" : leaving ? "bob" : ""}`}
          face={leaving ? "smile" : beat === 0 ? "smile" : beat === 1 ? "think" : "sad"} right={leaving ? "down" : beat === 1 ? "reach" : beat === 2 ? "up" : "down"} still />
      </div>
      <div className="relative w-36 sm:w-44 md:w-48 shrink-0">
        <LockedChest locks={box.locks} open={0} rattle={beat === 1} className="w-full" />
        {beat === 1 && <span className="pop absolute -top-4 right-2 font-head text-4xl text-[#c75608]" aria-hidden="true">!?</span>}
      </div>
    </div>
  );
}

function LockIcon({ open, className = "" }: { open: boolean; className?: string }) {
  return <svg viewBox="-2 -2 32 40" className={`overflow-visible ${className}`} aria-hidden="true"><PadlockShape x={14} y={17} open={open} /></svg>;
}

// Transição entre a historinha e o jogo: o caminho até a caixa. Cada cena é um
// sinal e tem um cadeado em cima; as setas levam à caixa trancada. Assim a
// criança entende, sem ler, que aprender estes sinais abre a caixa do robô.
export function BoxPath({ trail }: { trail: Trail }) {
  const box = useTrailBox(trail);
  const progress = useProgress();
  if (!box) return null;
  const arrow = (delay: number) => (
    <span className="pop-seq self-center text-2xl lg:text-4xl text-[#9cb1cd] font-head pb-6" style={{animationDelay: `${delay}s`}} aria-hidden="true">➜</span>
  );
  return (
    <ol className="flex flex-wrap items-end justify-center gap-x-2 sm:gap-x-3 gap-y-8 m-0 p-0 list-none max-w-5xl">
      <li className="walk-in-short self-end" aria-hidden="true">
        <Mascot className="w-16 sm:w-20 lg:w-28" face="think" still />
      </li>
      {box.signs.map((sign, i) => {
        const learned = isLearned(progress, sign);
        return (
          <Fragment key={sign.id}>
            {arrow(1.2 + i * 0.5)}
            <li className="pop-seq relative pt-7" style={{animationDelay: `${1.4 + i * 0.5}s`}}
              aria-label={`Sinal ${i + 1}: ${sign.label}${learned ? ". Chave ganha" : ""}`}>
              <LockIcon open={false} className="absolute top-0 left-1/2 -translate-x-1/2 w-11 h-14 z-10 drop-shadow" />
              {learned && <KeyIcon className="absolute -bottom-2 -right-3 w-12 z-10 drop-shadow" />}
              <span className={`block w-24 sm:w-28 lg:w-36 rounded-xl overflow-hidden border-4 shadow bg-white ${learned ? "border-[#468159]" : "border-white"} ${i % 2 ? "rotate-2" : "-rotate-2"}`}>
                {sign.kind === "letter"
                  ? <span className="block px-3 py-4 text-3xl font-head"><SignName sign={sign} /></span>
                  : <Scene signId={sign.id} single />}
              </span>
            </li>
          </Fragment>
        );
      })}
      {arrow(1.2 + box.signs.length * 0.5)}
      <li className="pop-seq" style={{animationDelay: `${1.4 + box.signs.length * 0.5}s`}} aria-label="A caixa do robô">
        <LockedChest locks={box.locks} open={0} className="w-28 sm:w-28 lg:w-40" />
      </li>
    </ol>
  );
}
