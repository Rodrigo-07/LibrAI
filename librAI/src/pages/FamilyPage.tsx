import { useEffect, useState, type ReactNode } from "react";
import { MissionText } from "@/components/family/MissionText";
import { Mascot3D } from "@/components/mascot/Mascot3D";
import { TrailArt } from "@/components/flow/TrailArt";
import { Mascot } from "@/components/flow/Robot";
import { findTrail, Sign, trails } from "@/domain/routine/trails";
import { answerMission, markHome, useProgress } from "@/domain/routine/progress";
import { SignMedia } from "@/components/flow/SignMedia";
import { ScenePanel } from "@/components/flow/TrailEnd";
import { ArrowLeftIcon, BarButton } from "@/components/flow/ui";
import { api, HAS_SERVER, Summary } from "@/services/api";
import { activeChild, useSession } from "@/domain/account/session";
import { LearningSummary, useInsights } from "@/components/coach/LearningSummary";
import { nameOf } from "@/components/family/RoutineMissions";
import { pretty } from "@/components/coach/labels";

// Área da família, para o adulto. Ordem de importância: a missão da semana, os recursos
// para o adulto aprender (dicionário, conversa com o robô, tutor) e o acompanhamento da
// criança: em que rotina ela está, que sinais já dá para usar em casa e com quais ela
// precisa de ajuda.

export function FamilyPage({ onBack, onOpenParents, onOpenChat, onOpenAccount }: {
  onBack: () => void; onOpenParents: (signId?: string, tab?: "dicionario" | "tutor") => void; onOpenChat: (topic?: string) => void; onOpenAccount?: () => void;
}) {
  const progress = useProgress();
  const [shown, setShown] = useState<Sign | null>(null);
  const learned = (sign: Sign) => progress.signs[sign.id]?.fazer === "camera" || progress.signs[sign.id]?.fazer === "adulto";

  return (
    <div className="min-h-screen bg-paper">
      <header className="border-b border-[#dadfea] bg-white">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center gap-3">
          <BarButton label="Voltar para as trilhas" onClick={onBack}><ArrowLeftIcon /></BarButton>
          <h1 className="flex-1 min-w-0 font-head text-2xl md:text-3xl m-0 leading-tight">Para a família</h1>
          {onOpenAccount && (
            <button type="button" onClick={onOpenAccount} className="rounded-full border-2 border-[#9cb1cd] bg-white px-4 py-2 font-head text-brand">Conta</button>
          )}
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6 flex flex-col gap-10">
        <WeeklyMission />
        <AdultTools onOpenParents={onOpenParents} onOpenChat={onOpenChat} />
        <ChildProgress onOpenSign={setShown} />
        {onOpenAccount && <ChildLearning onOpenAccount={onOpenAccount} onOpenSign={setShown} />}
      </main>

      {shown && <SignDialog sign={shown} used={!!progress.signs[shown.id]?.casa} learned={learned(shown)} onClose={() => setShown(null)} />}
    </div>
  );
}

// Acompanhamento da criança, no que ajuda o adulto a agir: em que rotina ela está, que
// sinais ela já sabe e ainda não apareceram em casa.
function ChildProgress({ onOpenSign }: { onOpenSign: (sign: Sign) => void }) {
  const progress = useProgress();
  const [showUsed, setShowUsed] = useState(false);
  const [allToUse, setAllToUse] = useState(false);
  const routines = trails.filter(trail => trail.group === "rotina");
  const state = (sign: Sign) => progress.signs[sign.id];
  const knowsSign = (sign: Sign) => state(sign)?.fazer === "camera" || state(sign)?.fazer === "adulto";
  const all = routines.flatMap(trail => trail.signs);
  const knows = all.filter(knowsSign);
  const toUse = knows.filter(sign => !state(sign)?.casa);
  const used = knows.filter(sign => state(sign)?.casa);

  return (
    <section aria-labelledby="child-title" className="flex flex-col gap-4">
      <div>
        <h2 id="child-title" className="font-head text-2xl md:text-3xl m-0">Como seu filho está indo</h2>
        <p className="m-0 mt-1 text-slate-600">{knows.length
          ? `A criança já sabe ${knows.length} ${knows.length === 1 ? "sinal" : "sinais"} das rotinas${used.length ? ` e ${used.length} já ${used.length === 1 ? "apareceu" : "apareceram"} em casa` : ""}.`
          : "Quando a criança aprender os primeiros sinais nas trilhas, eles aparecem aqui."}</p>
      </div>

      <ul className="m-0 p-0 list-none grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3" aria-label="Rotinas">
        {routines.map(trail => {
          const done = trail.signs.filter(knowsSign).length;
          const total = trail.signs.length;
          return (
            <li key={trail.id} className="rounded-2xl bg-white border-2 border-[#dde5f0] p-3 flex flex-col gap-2">
              <span className="flex flex-col items-center gap-1 text-center font-head text-deep leading-tight"><TrailArt trailId={trail.id} className="w-16 h-16" />{trail.name}</span>
              <span className="h-2.5 rounded-full bg-[#e6edf6] overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label={`${trail.name}: ${done} de ${total} sinais`}>
                <span className="block h-full rounded-full" style={{width: `${done / total * 100}%`, background: done === total ? "#468159" : "#3f7fd0"}} />
              </span>
              <span className="text-xs text-slate-500 text-center">{done === total ? "Concluída" : done ? `${done} de ${total} sinais` : "Ainda não começou"}</span>
            </li>
          );
        })}
      </ul>

      <div>
        <div className="rounded-[2rem] bg-white border-2 border-[#dde5f0] p-4 md:p-5 flex flex-col gap-3">
          <div>
            <h3 className="font-head text-xl m-0">Use em casa esta semana</h3>
            <p className="m-0 text-sm text-slate-600">A criança já sabe estes sinais. Usar no dia a dia é o que ajuda a lembrar. Marque quando usarem.</p>
          </div>
          {toUse.length ? (
            <ul className="m-0 p-0 list-none grid gap-2 md:grid-cols-2">
              {(allToUse ? toUse : toUse.slice(0, 4)).map(sign => <SignRow key={sign.id} sign={sign} onOpen={() => onOpenSign(sign)}
                action={<button type="button" onClick={() => markHome(sign.id, true)}
                  className="rounded-full bg-[#468159] text-white font-head text-sm px-4 h-10 shrink-0">Usamos</button>} />)}
              {toUse.length > 4 && (
                <li><button type="button" onClick={() => setAllToUse(open => !open)} className="font-head text-brand text-sm">
                  {allToUse ? "Mostrar menos ▲" : `Ver mais ${toUse.length - 4} ${toUse.length - 4 === 1 ? "sinal" : "sinais"} ▼`}</button></li>
              )}
            </ul>
          ) : (
            <p className="m-0 rounded-2xl bg-paper p-3 text-slate-600">{knows.length ? "Vocês já usaram em casa todos os sinais que a criança sabe. Que beleza!" : "Nada por aqui ainda."}</p>
          )}
          {used.length > 0 && (
            <div className="border-t border-[#eef2f7] pt-3">
              <button type="button" aria-expanded={showUsed} onClick={() => setShowUsed(open => !open)} className="font-head text-[#286640] text-sm">
                {used.length} {used.length === 1 ? "sinal já usado" : "sinais já usados"} em casa {showUsed ? "▲" : "▼"}
              </button>
              {showUsed && (
                <ul className="m-0 mt-2 p-0 list-none flex flex-col gap-2">
                  {used.map(sign => <SignRow key={sign.id} sign={sign} onOpen={() => onOpenSign(sign)}
                    action={<button type="button" onClick={() => markHome(sign.id, false)} className="text-xs underline text-slate-500 shrink-0">Desmarcar</button>} />)}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function SignRow({ sign, onOpen, action }: { sign: Sign; onOpen: () => void; action: ReactNode }) {
  const trail = trails.find(item => item.signs.includes(sign));
  return (
    <li className="flex items-center gap-3 rounded-2xl bg-white border border-[#e6edf6] p-2 pr-3">
      <button type="button" onClick={onOpen} aria-label={`Ver o vídeo do sinal ${pretty(nameOf(sign))}`} className="flex flex-1 min-w-0 items-center gap-3 text-left">
        <span className="w-16 rounded-xl overflow-hidden shrink-0"><ScenePanel sign={sign} /></span>
        <span className="flex flex-col min-w-0">
          <strong className="font-head text-lg leading-tight text-deep">{pretty(nameOf(sign))}</strong>
          <span className="text-xs text-slate-500">{trail?.name} · ▶ ver o sinal</span>
        </span>
      </button>
      {action}
    </li>
  );
}

// Os recursos do adulto, lado a lado: o dicionário, a conversa com o robô pela câmera
// e o tutor por escrito. É o espaço do adulto aprender sozinho para depois usar com a criança.
function AdultTools({ onOpenParents, onOpenChat }: {
  onOpenParents: (signId?: string, tab?: "dicionario" | "tutor") => void; onOpenChat: (topic?: string) => void;
}) {
  // Cada bloco começa pela situação de quem chega; o botão diz o que fazer com ela.
  const card = "rounded-[2rem] p-5 md:p-6 flex flex-col gap-4 text-white";
  const button = "mt-auto w-full rounded-full bg-white font-head text-lg px-5 h-14 active:translate-y-0.5 flex items-center justify-center gap-2";
  return (
    <section aria-labelledby="adult-title" className="flex flex-col gap-4">
      <div>
        <h2 id="adult-title" className="font-head text-2xl md:text-3xl m-0">Quer ajudar melhor seu filho?</h2>
        <p className="m-0 mt-1 text-slate-600">Aprofunde seus conhecimentos de Libras.</p>
      </div>

      <div className={`grid gap-4 ${HAS_SERVER ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
        <article className={`${card} bg-brand shadow-[0_8px_0_#12295a]`}>
          <Mascot still accessory={null} face="think" right="down" className="w-20 h-24 -mb-1" />
          <h3 className="font-head text-2xl md:text-[1.7rem] m-0 leading-tight">Esqueceu um sinal?</h3>
          <p className="m-0 text-white/90">Procure a palavra e veja o vídeo.</p>
          <button type="button" onClick={() => onOpenParents(undefined, "dicionario")}
            className={`${button} text-brand shadow-[0_4px_0_#12295a]`}>Abrir o dicionário <span aria-hidden="true">→</span></button>
        </article>

        <article className={`${card} bg-[#f5b301] !text-deep shadow-[0_8px_0_#b88400]`}>
          <Mascot still accessory={null} face="happy" right="wave" className="w-20 h-24 -mb-1" />
          <h3 className="font-head text-2xl md:text-[1.7rem] m-0 leading-tight">Tem vergonha de conversar em Libras?</h3>
          <p className="m-0 text-deep/85">O robô pergunta em Libras e você responde com sinais pela câmera.</p>
          <button type="button" onClick={() => onOpenChat("livre")}
            className={`${button} text-deep shadow-[0_4px_0_#b88400]`}>Praticar com o robô <span aria-hidden="true">→</span></button>
        </article>

        {HAS_SERVER && (
          <article className={`${card} bg-[#2f8f4e] shadow-[0_8px_0_#1f6136]`}>
            <Mascot still accessory={null} face="smile" right="reach" className="w-20 h-24 -mb-1" />
            <h3 className="font-head text-2xl md:text-[1.7rem] m-0 leading-tight">Não sabe que sinal usar?</h3>
            <p className="m-0 text-white/90">Conte a situação por escrito e o tutor indica os sinais.</p>
            <button type="button" onClick={() => onOpenParents(undefined, "tutor")}
              className={`${button} text-[#1f6136] shadow-[0_4px_0_#1f6136]`}>Perguntar ao tutor <span aria-hidden="true">→</span></button>
          </article>
        )}
      </div>
    </section>
  );
}

// Missão da semana: o que fazer em casa, em destaque, e a resposta.
function WeeklyMission() {
  const progress = useProgress();
  const mission = progress.mission;
  const trail = mission ? findTrail(mission.trailId) : undefined;

  if (!mission || !trail) {
    return (
      <section aria-labelledby="mission-title" className="rounded-[2rem] bg-white border-2 border-dashed border-gold p-5 md:p-6 flex items-center gap-4">
        <Mascot still accessory={null} face="think" className="w-14 h-16 shrink-0" />
        <div>
          <h2 id="mission-title" className="font-head text-xl md:text-2xl m-0">A missão da semana chega no fim de uma trilha</h2>
          <p className="m-0 mt-1 text-slate-600">É uma tarefa simples para usar os sinais em casa.</p>
        </div>
      </section>
    );
  }

  const done = mission.used === true;
  // A missão é o destaque: o texto grande, o robô acenando ao lado (e comemorando quando
  // a família responde Fizemos) e a resposta logo abaixo.
  return (
    <section aria-labelledby="mission-title"
      className={`relative overflow-hidden rounded-[2rem] px-5 py-5 md:px-8 md:py-6 grid gap-4 md:grid-cols-[minmax(0,1fr)_auto] items-center
        ${done ? "bg-[#e6f4ea] border-2 border-[#9fd0ae] text-deep" : "bg-[#fffaeb] border-2 border-[#f3dc9a] text-deep"}`}>
      <div className="flex flex-col gap-3 min-w-0">
        <div className="flex items-center gap-3">
          <span className={`font-head text-lg md:text-xl leading-tight ${done ? "text-[#286640]" : "text-[#9a6b00]"}`}>{done ? "Missão cumprida!" : "Missão da semana"}</span>
        </div>
        <h2 id="mission-title" className="font-head text-2xl md:text-[2rem] leading-snug m-0"><MissionText text={trail.mission} /></h2>
        {done ? (
          <button type="button" onClick={() => answerMission(null)} className="self-start text-sm underline text-slate-600">Desmarcar</button>
        ) : (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <button type="button" onClick={() => answerMission(true)}
              className="rounded-full bg-brand text-white h-12 px-7 font-head text-lg hover:brightness-110">Fizemos</button>
            {mission.used === false
              ? <span className="font-head text-slate-600">Tudo bem, ainda dá tempo.</span>
              : <button type="button" onClick={() => answerMission(false)} className="font-head underline text-slate-600">Ainda não</button>}
          </div>
        )}
      </div>
      <div className="hidden md:grid place-items-center relative w-36 lg:w-40 aspect-square shrink-0" aria-hidden="true">
        <span className={`absolute inset-3 rounded-full ${done ? "bg-[#cdebd6]" : "bg-[#ffe9a8]"}`} />
        <Mascot3D mood={done ? "cheer" : "wave"} className="relative w-full h-full" />
      </div>
    </section>
  );
}

function HomeCheck({ sign, used }: { sign: Sign; used: boolean }) {
  return (
    <label className={`flex items-center gap-3 rounded-xl px-3 py-2.5 cursor-pointer font-head text-sm md:text-base
      ${used ? "bg-[#e2f2e7] text-[#286640]" : "bg-sky text-deep"}`}>
      <input type="checkbox" checked={used} onChange={event => markHome(sign.id, event.target.checked)}
        className="w-6 h-6 accent-[#468159] shrink-0" />
      Já usamos no dia a dia
    </label>
  );
}


function SignDialog({ sign, used, learned, onClose }: { sign: Sign; used: boolean; learned: boolean; onClose: () => void }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-label={`Sinal ${nameOf(sign)}`}
      className="fixed inset-0 z-40 bg-deep/80 flex items-center justify-center p-3 overflow-y-auto" onClick={onClose}>
      <div className="relative bg-white rounded-[2rem] p-5 md:p-6 w-full max-w-3xl flex flex-col items-center gap-4" onClick={event => event.stopPropagation()}>
        <button type="button" autoFocus onClick={onClose} aria-label="Fechar"
          className="absolute top-3 right-3 w-11 h-11 rounded-full border-2 border-[#9cb1cd] bg-white text-lg">✕</button>
        <h2 className="font-head text-3xl m-0 pr-12">{pretty(nameOf(sign))}</h2>
        <div className="flex flex-wrap items-center justify-center gap-4">
          <div className="w-[min(80vw,240px)] rounded-2xl overflow-hidden border-2 border-[#dde5f0]"><ScenePanel sign={sign} /></div>
          <SignMedia sign={sign} size="md" />
        </div>
        {learned && <div className="w-full max-w-xs"><HomeCheck sign={sign} used={used} /></div>}
      </div>
    </div>
  );
}


// O que a câmera registrou da criança que está brincando, com a leitura do tutor.
// Aparece no protótipo com servidor; sem conta, convida a criar uma.
function ChildLearning({ onOpenAccount, onOpenSign }: { onOpenAccount: () => void; onOpenSign: (sign: Sign) => void }) {
  const session = useSession();
  const child = activeChild(session);
  const [summary, setSummary] = useState<Summary | null>(null);
  const insights = useInsights(summary && child ? child.id : null, summary?.attempts ?? 0);

  useEffect(() => {
    setSummary(null);
    if (!child) return;
    let alive = true;
    api.childSummary(child.id).then(reply => { if (alive) setSummary(reply); }).catch(() => {});
    return () => { alive = false; };
  }, [child?.id]);

  if (session.status === "loading") return null;
  if (!child) {
    return (
      <section aria-labelledby="learning-title" className="rounded-3xl bg-sky border-2 border-[#c6d7ea] p-4 md:p-5 flex flex-wrap items-center gap-4">
        <div className="flex-1 min-w-[14rem]">
          <h2 id="learning-title" className="font-head text-xl md:text-2xl m-0">Guardem o aprendizado da criança</h2>
          <p className="m-0 text-sm text-slate-700">{session.me
            ? "Escolham quem está brincando para ver as tentativas com a câmera e a leitura do tutor."
            : "Com a conta da família, as tentativas com a câmera ficam guardadas, o tutor sugere o que praticar e vocês podem compartilhar os resultados com a escola."}</p>
        </div>
        <button type="button" onClick={onOpenAccount} className="rounded-full bg-white border-2 border-[#9cb1cd] text-brand font-head text-lg px-6 h-12">{session.me ? "Escolher criança" : "Criar conta ou entrar"}</button>
      </section>
    );
  }
  return (
    <section aria-labelledby="learning-title" className="rounded-3xl bg-white border-2 border-[#dadfea] p-4 md:p-5 flex flex-col gap-3">
      <h2 id="learning-title" className="font-head text-xl md:text-2xl m-0"><span aria-hidden="true">{child.avatar} </span>Como {child.name} está aprendendo</h2>
      {summary ? <LearningSummary summary={summary} insights={insights} onOpenSign={onOpenSign} /> : <p className="m-0 text-slate-600" role="status">Carregando…</p>}
    </section>
  );
}
