import { useEffect, useState } from "react";
import { findTrail, Sign, trails } from "@/domain/routine/trails";
import { answerMission, markHome, useProgress } from "@/domain/routine/progress";
import { SignMedia } from "@/components/flow/SignMedia";
import { ScenePanel, signFrames } from "@/components/flow/TrailEnd";
import { ArrowLeftIcon, BarButton } from "@/components/flow/ui";
import { api, Summary } from "@/services/api";
import { activeChild, useSession } from "@/domain/account/session";
import { LearningSummary, useInsights } from "@/components/coach/LearningSummary";
import { nameOf, ReviewTogether, reviewedCount, RoutineMissions, SignStages } from "@/components/family/RoutineMissions";

// Área da família, pensada para o adulto que aprende junto com a criança.
// Ordem de importância: o que fazer nesta semana (missão), a parte do adulto em
// cada rotina, o que precisa de ajuda (sinais pulados) e o que já foi aprendido,
// sinal por sinal, com a palavra em português, a cena, o sinal e a marcação de
// uso no dia a dia.

const addDays = (date: string, days: number) => {
  const d = new Date(`${date}T12:00:00`);
  d.setDate(d.getDate() + days);
  return d.toLocaleDateString("pt-BR", {weekday: "long", day: "numeric", month: "long"});
};

export function FamilyPage({ onBack, onOpenParents, onOpenAccount }: { onBack: () => void; onOpenParents?: (signId?: string) => void; onOpenAccount?: () => void }) {
  const progress = useProgress();
  const [shown, setShown] = useState<Sign | null>(null);
  const [onlyPending, setOnlyPending] = useState(false);

  const withTrail = trails.flatMap(trail => trail.signs.map(sign => ({trail, sign})));
  const learned = withTrail.filter(({sign}) => {
    const fazer = progress.signs[sign.id]?.fazer;
    return fazer === "camera" || fazer === "adulto";
  });
  const skipped = withTrail.filter(({sign}) => progress.signs[sign.id]?.fazer === "pulou");
  const usedCount = learned.filter(({sign}) => progress.signs[sign.id]?.casa).length;
  const visible = onlyPending ? learned.filter(({sign}) => !progress.signs[sign.id]?.casa) : learned;
  const groups = trails
    .map(trail => ({trail, signs: visible.filter(item => item.trail === trail).map(item => item.sign)}))
    .filter(group => group.signs.length);

  return (
    <div className="min-h-screen bg-paper">
      <header className="border-b border-[#dadfea] bg-white">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center gap-3">
          <BarButton label="Voltar para as trilhas" onClick={onBack}><ArrowLeftIcon /></BarButton>
          <div className="flex-1 min-w-0">
            <h1 className="font-head text-2xl md:text-3xl m-0 leading-tight">Para a família</h1>
            <p className="m-0 text-sm text-slate-600">O que a criança aprendeu e como levar os sinais para o dia a dia.</p>
          </div>
          {onOpenAccount && (
            <button type="button" onClick={onOpenAccount} className="rounded-full border-2 border-[#9cb1cd] bg-white px-4 py-2 font-head text-brand">Conta</button>
          )}
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6 flex flex-col gap-8">
        <WeeklyMission />
        <RoutineMissions onOpenParents={onOpenParents} />
        <ReviewTogether onOpenSign={setShown} />

        {onOpenParents && (
          <section aria-labelledby="parents-title" className="rounded-3xl bg-white border-2 border-[#dadfea] p-4 md:p-5 flex flex-wrap items-center gap-4">
            <span className="text-5xl" aria-hidden="true">🧑‍🏫</span>
            <div className="flex-1 min-w-[14rem]">
              <h2 id="parents-title" className="font-head text-xl md:text-2xl m-0">Aprenda os sinais antes de usar em casa</h2>
              <p className="m-0 text-sm text-slate-600">Consulte qualquer sinal das rotinas, treine com a câmera vendo o que ajustar e tire dúvidas com o tutor.</p>
            </div>
            <button type="button" onClick={() => onOpenParents()} className="rounded-full bg-brand text-white font-head text-lg px-6 h-12 shadow-[0_4px_0_#12295a] active:translate-y-0.5">Abrir o espaço do adulto</button>
          </section>
        )}

        {onOpenAccount && <ChildLearning onOpenAccount={onOpenAccount} onOpenSign={setShown} />}

        <section aria-label="Resumo" className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Stat value={learned.length} label={learned.length === 1 ? "sinal aprendido" : "sinais aprendidos"} />
          <Stat value={reviewedCount(progress)} label="revistos por você" />
          <Stat value={`${usedCount}/${learned.length}`} label="já usados em casa" bar={learned.length ? usedCount / learned.length : 0} />
          <Stat value={skipped.length} label="para praticar de novo" warn={skipped.length > 0} />
        </section>

        {skipped.length > 0 && (
          <section aria-labelledby="skipped-title" className="rounded-3xl bg-[#fff4ea] border-2 border-[#f1c9a5] p-4 md:p-5">
            <h2 id="skipped-title" className="font-head text-xl md:text-2xl m-0">Para praticar de novo</h2>
            <p className="mt-1 mb-3 text-sm text-slate-700">
              A criança pulou estes sinais porque ainda não conseguiu fazer. Vejam o vídeo juntos, sem pressa.
              Quando ela jogar a trilha de novo, eles voltam.
            </p>
            <ul className="flex flex-wrap gap-3 m-0 p-0 list-none">
              {skipped.map(({sign, trail}) => (
                <li key={sign.id}>
                  <button type="button" onClick={() => setShown(sign)}
                    className="flex items-center gap-3 rounded-2xl bg-white border-2 border-[#f1c9a5] hover:border-[#c75608] p-2 pr-4 text-left">
                    <span className="w-20 rounded-xl overflow-hidden shrink-0"><ScenePanel sign={sign} /></span>
                    <span className="flex flex-col">
                      <strong className="font-head text-lg leading-tight">{nameOf(sign)}</strong>
                      <span className="text-xs text-slate-500">{trail.name}</span>
                      <span className="text-sm text-[#a14406] font-head">▶ Ver como se faz</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <SignStages />

        <section aria-labelledby="learned-title">
          <div className="flex flex-wrap items-end justify-between gap-3 mb-3">
            <div>
              <h2 id="learned-title" className="font-head text-xl md:text-2xl m-0">Sinais que a criança aprendeu</h2>
              <p className="m-0 text-sm text-slate-600">Cada cartão liga a palavra em português ao sinal. Marque quando vocês usarem o sinal numa situação real.</p>
            </div>
            {learned.length > 0 && (
              <div role="group" aria-label="Filtrar sinais" className="flex rounded-full bg-white border-2 border-[#c6d7ea] p-1 font-head text-sm">
                {[false, true].map(pending => (
                  <button key={String(pending)} type="button" aria-pressed={onlyPending === pending} onClick={() => setOnlyPending(pending)}
                    className={`rounded-full px-3 py-1.5 ${onlyPending === pending ? "bg-brand text-white" : "text-slate-600"}`}>
                    {pending ? "Ainda não usados" : "Todos"}
                  </button>
                ))}
              </div>
            )}
          </div>

          {learned.length === 0 && (
            <p className="rounded-2xl bg-white border border-[#dde5f0] p-4 text-slate-600 m-0">
              Os cartões aparecem quando a criança pratica o primeiro sinal de uma trilha.
            </p>
          )}
          {learned.length > 0 && groups.length === 0 && (
            <p className="rounded-2xl bg-[#e2f2e7] p-4 text-[#286640] font-head m-0">Vocês já usaram todos os sinais aprendidos em casa. Que beleza!</p>
          )}

          <div className="flex flex-col gap-6">
            {groups.map(({trail, signs}) => (
              <div key={trail.id}>
                <h3 className="font-head text-lg m-0 mb-2 flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full" style={{background: trail.color}} aria-hidden="true" />{trail.name}
                </h3>
                <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 m-0 p-0 list-none">
                  {signs.map(sign => (
                    <li key={sign.id}>
                      <SignCard sign={sign} used={!!progress.signs[sign.id]?.casa} onOpen={() => setShown(sign)} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      </main>

      {shown && <SignDialog sign={shown} used={!!progress.signs[shown.id]?.casa}
        learned={learned.some(item => item.sign === shown)} onClose={() => setShown(null)} />}
    </div>
  );
}

// Missão da semana: o destaque da página. Diz o que fazer em casa e, quando a
// família fizer, o adulto marca aqui.
function WeeklyMission() {
  const progress = useProgress();
  const mission = progress.mission;
  const trail = mission ? findTrail(mission.trailId) : undefined;

  if (!mission || !trail) {
    return (
      <section aria-labelledby="mission-title" className="rounded-[2rem] bg-white border-2 border-dashed border-gold p-5 md:p-6">
        <p className="m-0 font-head text-xs tracking-widest text-[#8a6410]">MISSÃO DA SEMANA</p>
        <h2 id="mission-title" className="font-head text-2xl m-0 mt-1">A missão chega no fim de uma trilha</h2>
        <p className="m-0 mt-1 text-slate-600">Quando a criança terminar uma rotina, aparece aqui uma tarefa simples para usar os sinais em casa durante a semana.</p>
      </section>
    );
  }

  return (
    <section aria-labelledby="mission-title"
      className="rounded-[2rem] bg-sun border-4 border-gold shadow-[0_8px_0_#c99620] p-5 md:p-7 grid gap-5 md:grid-cols-[1fr_auto] items-center">
      <div>
        <p className="m-0 font-head text-xs tracking-widest text-[#7a5a0c]">MISSÃO DA SEMANA · {trail.name.toUpperCase()}</p>
        <h2 id="mission-title" className="font-head text-2xl md:text-3xl leading-snug m-0 mt-2 text-deep">{trail.mission}</h2>
        <p className="m-0 mt-2 text-sm text-[#5c4a1e]">Até {addDays(mission.date, 7)}.</p>
        <ul className="flex flex-wrap gap-2 m-0 mt-3 p-0 list-none" aria-label="Sinais da missão">
          {trail.signs.map(sign => (
            <li key={sign.id} className="flex items-center gap-1.5 rounded-full bg-white/80 pl-1 pr-3 py-1 font-head text-sm text-deep">
              <span className="w-8 rounded-full overflow-hidden"><ScenePanel sign={sign} /></span>{nameOf(sign)}
            </li>
          ))}
        </ul>
      </div>
      <div className="rounded-3xl bg-white p-4 md:p-5 md:w-64 text-center flex flex-col items-center gap-3">
        {mission.used === true ? (
          <>
            <span className="text-5xl" aria-hidden="true">🎉</span>
            <strong className="font-head text-xl text-[#286640]">Missão cumprida!</strong>
            <button type="button" onClick={() => answerMission(null)} className="text-sm underline text-slate-600">Desmarcar</button>
          </>
        ) : (
          <>
            <strong className="font-head text-lg leading-tight">Vocês fizeram a missão?</strong>
            <button type="button" onClick={() => answerMission(true)}
              className="w-full rounded-2xl bg-[#468159] text-white px-4 py-3 font-head text-lg shadow-[0_4px_0_#286640] active:translate-y-0.5">Fizemos!</button>
            {mission.used === false
              ? <span className="text-sm text-slate-600">Tudo bem. Ainda dá tempo nesta semana.</span>
              : <button type="button" onClick={() => answerMission(false)} className="text-sm underline text-slate-600">Ainda não</button>}
          </>
        )}
      </div>
    </section>
  );
}

function Stat({ value, label, bar, warn = false }: { value: number | string; label: string; bar?: number; warn?: boolean }) {
  return (
    <div className={`rounded-2xl p-3 md:p-4 border-2 ${warn ? "bg-[#fff4ea] border-[#f1c9a5]" : "bg-white border-[#dde5f0]"}`}>
      <p className={`m-0 font-head text-2xl md:text-4xl leading-none ${warn ? "text-[#a14406]" : "text-brand"}`}>{value}</p>
      <p className="m-0 mt-1 text-xs md:text-sm text-slate-600">{label}</p>
      {bar !== undefined && (
        <span className="block mt-2 h-2 rounded-full bg-[#e6edf6] overflow-hidden" aria-hidden="true">
          <span className="block h-full bg-[#468159]" style={{width: `${Math.round(bar * 100)}%`}} />
        </span>
      )}
    </div>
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

// Cartão do sinal: palavra em português, a cena em que se usa e os quadros do sinal.
function SignCard({ sign, used, onOpen }: { sign: Sign; used: boolean; onOpen: () => void }) {
  const frames = signFrames(sign);
  return (
    <article className={`h-full rounded-2xl bg-white border-2 p-3 flex flex-col gap-2 ${used ? "border-[#468159]" : "border-[#dde5f0]"}`}>
      <button type="button" onClick={onOpen} aria-label={`Ver o vídeo do sinal ${nameOf(sign)}`} className="text-left flex flex-col gap-2 group">
        <span className="grid grid-cols-[2fr_3fr] gap-3 items-center">
          <span className="rounded-xl overflow-hidden border border-[#dde5f0]"><ScenePanel sign={sign} /></span>
          <span className="flex flex-col items-start gap-1.5">
            <strong className="font-head text-xl leading-tight">{nameOf(sign)}</strong>
            <span className="rounded-full bg-brand text-white text-xs font-head px-2.5 py-1 group-hover:bg-deep">▶ Ver o vídeo</span>
          </span>
        </span>
        <span className={`grid gap-1 ${frames.length > 1 ? "grid-cols-3" : "grid-cols-1 w-1/2 mx-auto"}`} aria-label={`Sinal ${nameOf(sign)} em quadros`} role="img">
          {frames.map(src => (
            <img key={src} src={src} alt="" loading="lazy" className="w-full aspect-[4/3] object-cover rounded-md bg-sky" />
          ))}
        </span>
      </button>
      <div className="mt-auto"><HomeCheck sign={sign} used={used} /></div>
    </article>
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
        <h2 className="font-head text-3xl m-0 pr-12">{nameOf(sign)}</h2>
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
