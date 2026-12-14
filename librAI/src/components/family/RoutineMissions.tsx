import { useEffect, useRef, useState } from "react";
import { MissionText } from "./MissionText";
import { Sign, Trail, trails } from "@/domain/routine/trails";
import { familyPractice, markHome, markReviewed, markTogether, ProgressState, useProgress } from "@/domain/routine/progress";
import { SignMedia } from "@/components/flow/SignMedia";
import { ScenePanel } from "@/components/flow/TrailEnd";
import { hasTrailArt, TrailArt } from "@/components/flow/TrailArt";

// Painel da família com os dados da criança: a parte do adulto na missão de cada
// rotina (rever os sinais, praticar juntos, usar em casa), as etapas de cada
// sinal e os sinais para relembrar. Nasceu do protótipo pages/painel-familia.html,
// que usa dados de exemplo; aqui tudo vem do progresso salvo.

export const nameOf = (sign: Sign) => sign.kind === "letter" ? `${sign.id} · ${sign.word.toLowerCase()}` : sign.label;

const touched = (progress: ProgressState, trail: Trail) => trail.signs.some(sign => progress.signs[sign.id]);

function missionOf(progress: ProgressState, trail: Trail) {
  const practice = familyPractice(progress, trail.id);
  const reviewed = trail.signs.filter(sign => practice.reviewed.includes(sign.id));
  const used = trail.signs.filter(sign => progress.signs[sign.id]?.casa);
  const steps: [string, boolean][] = [
    ["Rever os sinais", reviewed.length > 0],
    ["Praticar com a criança", practice.together],
    ["Usar um sinal na rotina", used.length > 0],
  ];
  const done = steps.filter(([, ok]) => ok).length;
  return {practice, reviewed, used, steps, complete: done === steps.length, started: done > 0};
}

const statusText = (mission: ReturnType<typeof missionOf>) => mission.complete ? "Concluída" : mission.started ? "Em andamento" : "Ainda não iniciada";

// Quantos sinais o adulto já reviu, somando as rotinas.
export const reviewedCount = (progress: ProgressState) =>
  trails.reduce((total, trail) => total + missionOf(progress, trail).reviewed.length, 0);

export function RoutineMissions({ onOpenParents }: { onOpenParents?: (signId: string) => void }) {
  const progress = useProgress();
  const [open, setOpen] = useState<Trail | null>(null);
  const routines = trails.filter(trail => trail.group === "rotina" && touched(progress, trail));
  // A próxima é a que já está em andamento; senão, a primeira ainda não concluída.
  const pending = routines.filter(trail => !missionOf(progress, trail).complete);
  const next = pending.find(trail => missionOf(progress, trail).started) ?? pending[0];

  return (
    <section aria-labelledby="routines-title">
      <h2 id="routines-title" className="font-head text-xl md:text-2xl m-0">Sua parte nas missões</h2>
      <p className="m-0 mb-3 text-sm text-slate-600">Em cada rotina que a criança já começou, você revê os mesmos sinais, pratica com ela e usa um sinal em casa. No ritmo de vocês.</p>
      {routines.length === 0 ? (
        <p className="rounded-2xl bg-white border border-[#dde5f0] p-4 text-slate-600 m-0">As missões aparecem quando a criança começar uma rotina.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 m-0 p-0 list-none">
          {routines.map(trail => {
            const mission = missionOf(progress, trail);
            const isNext = trail === next;
            return (
              <li key={trail.id}>
                <article className={`h-full rounded-3xl bg-white border-2 p-4 flex flex-col gap-3 ${isNext ? "border-gold shadow-[0_5px_0_#c99620]" : mission.complete ? "border-[#468159]" : "border-[#dde5f0]"}`}>
                  <div className="flex items-center gap-3">
                    {hasTrailArt(trail.id)
                      ? <TrailArt trailId={trail.id} className="w-16 h-auto shrink-0" />
                      : <span className="text-4xl" aria-hidden="true">{trail.icon}</span>}
                    <div className="min-w-0">
                      {isNext && <p className="m-0 font-head text-xs tracking-widest text-[#7a5a0c]">PRÓXIMA MISSÃO</p>}
                      <h3 className="font-head text-lg leading-tight m-0">{trail.name}</h3>
                      <span className={`inline-block mt-1 rounded-full px-2.5 py-0.5 text-xs font-head ${mission.complete ? "bg-[#e2f2e7] text-[#286640]" : mission.started ? "bg-sun text-deep" : "bg-sky text-deep"}`}>{statusText(mission)}</span>
                    </div>
                  </div>
                  <ol className="m-0 p-0 list-none flex flex-col gap-1 text-sm">
                    {mission.steps.map(([label, ok]) => (
                      <li key={label} className="flex items-center justify-between gap-2">
                        <span>{label}</span>
                        <span className={`rounded-full px-2 py-0.5 text-xs font-head ${ok ? "bg-[#e2f2e7] text-[#286640]" : "bg-slate-100 text-slate-600"}`}>{ok ? "Feito" : "Pendente"}</span>
                      </li>
                    ))}
                  </ol>
                  <button type="button" onClick={() => setOpen(trail)}
                    className={`mt-auto rounded-full font-head px-5 h-11 ${isNext ? "bg-brand text-white shadow-[0_4px_0_#12295a] active:translate-y-0.5" : "bg-white border-2 border-[#9cb1cd] text-brand"}`}>
                    {mission.complete ? "Rever registro" : mission.started ? "Continuar missão" : "Começar missão"}
                    <span className="sr-only">: {trail.name}</span>
                  </button>
                </article>
              </li>
            );
          })}
        </ul>
      )}
      {open && <MissionDialog trail={open} onClose={() => setOpen(null)} onOpenParents={onOpenParents} />}
    </section>
  );
}

const childStage = (progress: ProgressState, sign: Sign) => {
  const steps = progress.signs[sign.id];
  if (steps?.fazer === "camera" || steps?.fazer === "adulto") return "a criança já fez";
  if (steps?.fazer === "pulou") return "a criança pulou";
  if (steps?.reconhecer) return "a criança reconheceu";
  if (steps?.ver) return "a criança viu";
  return "a criança ainda não viu";
};

// Missão de uma rotina, vista pelo adulto. Cada marcação já fica salva.
function MissionDialog({ trail, onClose, onOpenParents }: { trail: Trail; onClose: () => void; onOpenParents?: (signId: string) => void }) {
  const progress = useProgress();
  const mission = missionOf(progress, trail);
  const [mode, setMode] = useState<"dupla" | "adulto">("dupla");
  const [watching, setWatching] = useState<Sign | null>(null);
  const opener = useRef<Element | null>(null);

  useEffect(() => {
    opener.current = document.activeElement;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      if (opener.current instanceof HTMLElement) opener.current.focus({preventScroll: true});
    };
  }, [onClose]);

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="mission-dialog-title"
      className="fixed inset-0 z-40 bg-deep/80 flex items-start md:items-center justify-center p-3 overflow-y-auto" onClick={onClose}>
      <div className="relative bg-white rounded-[2rem] p-5 md:p-6 w-full max-w-3xl my-4 flex flex-col gap-4 text-left" onClick={event => event.stopPropagation()}>
        <button type="button" autoFocus onClick={onClose} aria-label="Fechar missão"
          className="absolute top-3 right-3 w-11 h-11 rounded-full border-2 border-[#9cb1cd] bg-white text-lg">✕</button>
        <div className="pr-12">
          <p className="m-0 font-head text-xs tracking-widest text-[#7a5a0c]">MISSÃO · {trail.name.toUpperCase()}</p>
          <h2 id="mission-dialog-title" className="font-head text-xl md:text-2xl leading-snug m-0 mt-1"><MissionText text={trail.mission} /></h2>
        </div>

        <label className="flex flex-wrap items-center gap-2 text-sm font-semibold text-deep">
          Como vocês vão praticar?
          <select value={mode} onChange={event => setMode(event.target.value as "dupla" | "adulto")}
            className="rounded-full border-2 border-[#c6d7ea] bg-white px-3 h-10 font-normal">
            <option value="dupla">Em dupla (5 a 8 anos)</option>
            <option value="adulto">Com o adulto na tela (0 a 4 anos)</option>
          </select>
        </label>

        <section aria-labelledby="mission-learn" className="rounded-2xl bg-paper p-3 md:p-4">
          <h3 id="mission-learn" className="font-head text-lg m-0">1. Sua vez de aprender</h3>
          <p className="m-0 mb-2 text-sm text-slate-600">
            Reveja os sinais da trilha da criança, começando por um só.
            {onOpenParents ? " No treino com a câmera, o sinal fica marcado sozinho quando a câmera reconhece." : ""}
          </p>
          <ul className="m-0 p-0 list-none flex flex-col gap-2">
            {trail.signs.map(sign => {
              const reviewed = mission.practice.reviewed.includes(sign.id);
              return (
                <li key={sign.id} className={`rounded-2xl bg-white border-2 p-2 flex flex-wrap items-center gap-x-3 gap-y-2 ${reviewed ? "border-[#468159]" : "border-[#dde5f0]"}`}>
                  <span className="w-14 rounded-xl overflow-hidden shrink-0"><ScenePanel sign={sign} /></span>
                  <span className="flex-1 min-w-[8rem] flex flex-col">
                    <strong className="font-head leading-tight">{nameOf(sign)}</strong>
                    <span className="text-xs text-slate-500">{childStage(progress, sign)}</span>
                  </span>
                  <button type="button" aria-pressed={watching === sign} onClick={() => setWatching(watching === sign ? null : sign)}
                    className="rounded-full bg-brand text-white text-sm font-head px-3 h-9">▶ Ver<span className="sr-only"> o sinal {nameOf(sign)}</span></button>
                  {onOpenParents && sign.kind === "word" && (
                    <button type="button" onClick={() => onOpenParents(sign.id)}
                      className="rounded-full bg-sun border-2 border-gold text-deep text-sm font-head px-3 h-9">🎬 Treinar<span className="sr-only"> {nameOf(sign)} com a câmera</span></button>
                  )}
                  <label className="flex items-center gap-2 text-sm font-head cursor-pointer">
                    <input type="checkbox" checked={reviewed} onChange={event => markReviewed(trail.id, sign.id, event.target.checked)} className="w-5 h-5 accent-[#468159]" />
                    Revi<span className="sr-only"> {nameOf(sign)}</span>
                  </label>
                  {watching === sign && <div className="basis-full flex justify-center"><SignMedia key={sign.id} sign={sign} size="md" /></div>}
                </li>
              );
            })}
          </ul>
        </section>

        <label className="rounded-2xl bg-paper p-3 md:p-4 flex items-start gap-3 cursor-pointer">
          <input type="checkbox" checked={mission.practice.together} onChange={event => markTogether(trail.id, event.target.checked)} className="mt-1 w-6 h-6 accent-[#468159] shrink-0" />
          <span>
            <strong className="font-head text-lg block">{mode === "adulto" ? "2. Convide a criança fora da tela" : "2. Agora, vocês dois"}</strong>
            <span className="text-sm text-slate-600">{mode === "adulto"
              ? "Mostre o sinal num momento da rotina e dê tempo para a criança olhar ou responder do jeito dela."
              : "Convide a criança a mostrar o sinal, tente você também e troquem de vez, sem pressão para acertar."}</span>
          </span>
        </label>

        <fieldset className="rounded-2xl bg-paper p-3 md:p-4 m-0 border-0">
          <legend className="font-head text-lg float-left w-full">3. Quais sinais vocês usaram em casa?</legend>
          <p className="m-0 mb-2 text-sm text-slate-600 clear-both">Marque um sinal apenas se ele foi usado fora da tela, num momento de verdade.</p>
          <div className="flex flex-wrap gap-2">
            {trail.signs.map(sign => {
              const used = !!progress.signs[sign.id]?.casa;
              return (
                <label key={sign.id} className={`flex items-center gap-2 rounded-full border-2 px-3 py-1.5 text-sm font-head cursor-pointer ${used ? "bg-[#e2f2e7] border-[#468159] text-[#286640]" : "bg-white border-[#c6d7ea]"}`}>
                  <input type="checkbox" checked={used} onChange={event => markHome(sign.id, event.target.checked)} className="w-5 h-5 accent-[#468159]" />
                  {nameOf(sign)}
                </label>
              );
            })}
          </div>
        </fieldset>

        <p className="m-0 text-sm text-slate-600" role="status">
          {mission.complete ? "Missão concluída. " : ""}As marcações já ficam salvas; vocês podem continuar depois.
          Se a escola usa outro sinal, sigam a variante da criança. Outra referência é o{" "}
          <a href="https://dicionario.ines.gov.br/" target="_blank" rel="noopener noreferrer" className="underline text-brand">Dicionário de Libras do INES (abre em nova aba)</a>.
        </p>
      </div>
    </div>
  );
}

const STAGES = ["Viu", "Reconheceu", "Fez", "Em casa"];

// Etapas de cada sinal em que a criança já tocou, na trilha e em casa.
export function SignStages() {
  const progress = useProgress();
  const [filter, setFilter] = useState("todas");
  const started = trails.filter(trail => touched(progress, trail));
  if (!started.length) return null;
  const shown = started.filter(trail => filter === "todas" || trail.id === filter);

  return (
    <section aria-labelledby="stages-title">
      <h2 id="stages-title" className="font-head text-xl md:text-2xl m-0">Etapas de cada sinal</h2>
      <p className="m-0 mb-3 text-sm text-slate-600">O caminho de cada sinal: na trilha, a criança vê, reconhece e faz; em casa, vocês usam.</p>
      {started.length > 1 && (
        <div role="group" aria-label="Filtrar sinais por trilha" className="flex flex-wrap gap-1.5 mb-3 font-head text-sm">
          {[{id: "todas", name: "Todas"}, ...started].map(item => (
            <button key={item.id} type="button" aria-pressed={filter === item.id} onClick={() => setFilter(item.id)}
              className={`rounded-full border-2 px-3 py-1.5 ${filter === item.id ? "bg-brand border-brand text-white" : "bg-white border-[#c6d7ea] text-slate-600"}`}>{item.name}</button>
          ))}
        </div>
      )}
      <ul className="m-0 p-0 list-none grid gap-x-6 gap-y-2 lg:grid-cols-2">
        {shown.flatMap(trail => trail.signs.filter(sign => progress.signs[sign.id]).map(sign => {
          const steps = progress.signs[sign.id];
          const made = steps.fazer === "camera" || steps.fazer === "adulto";
          const on = [!!steps.ver, !!steps.reconhecer, made, !!steps.casa];
          const status = steps.casa ? "Usou em casa" : made ? "Já fez" : steps.fazer === "pulou" ? "Pulou" : steps.reconhecer ? "Reconheceu" : "Viu";
          return (
            <li key={sign.id} className="rounded-2xl bg-white border border-[#dde5f0] px-3 py-2 grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5">
              <span className="flex flex-col min-w-0">
                <strong className="font-head leading-tight truncate">{nameOf(sign)}</strong>
                <span className="text-xs text-slate-500">{trail.name}</span>
              </span>
              <span className={`sm:order-last justify-self-end rounded-full px-2.5 py-0.5 text-xs font-head ${steps.casa ? "bg-[#e2f2e7] text-[#286640]" : steps.fazer === "pulou" ? "bg-[#fff4ea] text-[#a14406]" : "bg-sky text-deep"}`}>{status}</span>
              <ol className="col-span-2 sm:col-span-1 m-0 p-0 list-none grid grid-cols-4 gap-1" aria-label={`Etapas de ${nameOf(sign)}`}>
                {STAGES.map((stage, index) => (
                  <li key={stage} className={`rounded-full text-center text-[0.7rem] leading-5 font-head truncate px-1 ${on[index] ? index === 3 ? "bg-[#468159] text-white" : "bg-brand text-white" : "bg-[#e6edf6] text-slate-500"}`}>
                    {stage}<span className="sr-only">: {on[index] ? "sim" : "ainda não"}</span>
                  </li>
                ))}
              </ol>
            </li>
          );
        }))}
      </ul>
    </section>
  );
}

// Sinais que a família já usou em casa: um convite para usar de novo em outro momento.
export function ReviewTogether({ onOpenSign }: { onOpenSign: (sign: Sign) => void }) {
  const progress = useProgress();
  const used = trails.flatMap(trail => trail.signs.filter(sign => progress.signs[sign.id]?.casa).map(sign => ({trail, sign})));
  if (!used.length) return null;
  return (
    <section aria-labelledby="review-title" className="rounded-3xl bg-white border-2 border-[#dadfea] p-4 md:p-5">
      <h2 id="review-title" className="font-head text-xl md:text-2xl m-0">Relembrar juntos</h2>
      <p className="mt-1 mb-3 text-sm text-slate-600">Escolham um sinal que vocês já usaram em casa e usem de novo em outro momento. Não é preciso registrar outra vez.</p>
      <ul className="flex flex-wrap gap-2 m-0 p-0 list-none">
        {used.map(({trail, sign}) => (
          <li key={sign.id}>
            <button type="button" onClick={() => onOpenSign(sign)} aria-label={`Rever o sinal ${nameOf(sign)}`}
              className="flex items-center gap-2 rounded-full bg-white border-2 border-[#9cb1cd] hover:border-brand pl-1 pr-4 py-1 font-head text-sm">
              <span className="w-9 rounded-full overflow-hidden"><ScenePanel sign={sign} /></span>
              {nameOf(sign)} <span className="text-xs text-slate-500 font-normal">· {trail.name}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
