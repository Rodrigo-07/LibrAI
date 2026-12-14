import { useEffect, useState } from "react";
import { api, ApiError, Overview } from "@/services/api";
import { useSession } from "@/domain/account/session";
import { Mascot } from "@/components/flow/ui";
import { hardest, LearningSummary, useInsights } from "@/components/coach/LearningSummary";
import { dayText, ISSUE_LABEL, plural, signLabel } from "@/components/coach/labels";

// Painel da escola: as famílias que escolheram compartilhar os resultados, as
// crianças de cada uma e o que a câmera registrou. A escola vê apelidos,
// sinais e ajustes medidos; nenhuma imagem chega até aqui.

type ChildRow = Overview["families"][number]["children"][number];

export function SchoolPage({ onOpenAccount }: { onOpenAccount: () => void }) {
  const session = useSession();
  const [overview, setOverview] = useState<Overview | null>(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<number | null>(null);

  function load() {
    setError("");
    api.overview().then(setOverview).catch(problem => setError(problem instanceof ApiError ? problem.message : "Não foi possível carregar o painel."));
  }
  useEffect(load, []);

  const school = overview?.school ?? session.me?.school;
  const children = overview?.families.flatMap(family => family.children) ?? [];
  const attempts = children.reduce((sum, child) => sum + child.summary.attempts, 0);
  const passed = children.reduce((sum, child) => sum + child.summary.passed, 0);

  // Sinais em que mais crianças têm dificuldade: bom assunto para a aula.
  const trouble = new Map<string, number>();
  const issues = new Map<string, number>();
  for (const child of children) {
    for (const item of hardest(child.summary)) trouble.set(item.sign_id, (trouble.get(item.sign_id) ?? 0) + 1);
    for (const issue of child.summary.issues) issues.set(issue.code, (issues.get(issue.code) ?? 0) + issue.count);
  }
  const top = (map: Map<string, number>, size: number) => [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, size);

  return (
    <div className="min-h-screen bg-paper">
      <header className="border-b border-[#dadfea] bg-white">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center gap-3">
          <Mascot className="h-12 w-auto" still />
          <div className="flex-1 min-w-[14rem]">
            <h1 className="font-head text-2xl md:text-3xl m-0 leading-tight">{school?.name ?? "Escola"}</h1>
            <p className="m-0 text-sm text-slate-600">Painel da escola · código para as famílias: <strong className="font-head tracking-widest text-brand">{school?.code}</strong></p>
          </div>
          <button type="button" onClick={load} className="rounded-full border-2 border-[#9cb1cd] bg-white px-4 py-2 font-head text-brand">Atualizar</button>
          <button type="button" onClick={onOpenAccount} className="rounded-full border-2 border-[#9cb1cd] bg-white px-4 py-2 font-head text-brand">Conta</button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6 flex flex-col gap-6">
        {error && <p role="alert" className="m-0 rounded-2xl bg-[#fde8e4] border-2 border-[#d9857a] text-[#8f2a1c] px-4 py-3">{error}</p>}
        {!overview && !error && <p role="status" className="text-slate-600">Carregando…</p>}

        {overview && (
          <>
            <section aria-label="Resumo da escola" className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                [overview.families.length, overview.families.length === 1 ? "família vinculada" : "famílias vinculadas"],
                [children.length, children.length === 1 ? "criança" : "crianças"],
                [attempts, "tentativas com a câmera"],
                [attempts ? `${Math.round((passed / attempts) * 100)}%` : "–", "reconhecidas pela câmera"],
              ].map(([value, label]) => (
                <div key={label} className="rounded-2xl bg-white border-2 border-[#dde5f0] p-4">
                  <p className="m-0 font-head text-3xl md:text-4xl leading-none text-brand">{value}</p>
                  <p className="m-0 mt-1 text-sm text-slate-600">{label}</p>
                </div>
              ))}
            </section>

            {(trouble.size > 0 || issues.size > 0) && (
              <section aria-labelledby="class-title" className="rounded-3xl bg-sun/60 border-2 border-gold p-5 grid gap-4 md:grid-cols-2">
                <div>
                  <h2 id="class-title" className="font-head text-xl m-0">Para retomar com a turma</h2>
                  {trouble.size ? (
                    <ul className="m-0 mt-2 pl-5">
                      {top(trouble, 4).map(([id, count]) => <li key={id}><strong>{signLabel(id)}</strong>: {plural(count, "criança", "crianças")} com dificuldade</li>)}
                    </ul>
                  ) : <p className="m-0 mt-2 text-slate-700">Nenhum sinal com dificuldade repetida até agora.</p>}
                </div>
                <div>
                  <h3 className="font-head text-xl m-0">Ajustes mais apontados pela câmera</h3>
                  <ul className="m-0 mt-2 pl-5">
                    {top(issues, 4).map(([code, count]) => <li key={code}>{ISSUE_LABEL[code] ?? code} ({count})</li>)}
                  </ul>
                </div>
              </section>
            )}

            {overview.families.length === 0 && (
              <section className="rounded-3xl bg-white border-2 border-dashed border-[#9cb1cd] p-6 text-center">
                <h2 className="font-head text-2xl m-0">Nenhuma família vinculada ainda</h2>
                <p className="m-0 mt-2 text-slate-600">Passe o código <strong className="font-head tracking-widest text-brand">{school?.code}</strong> para as famílias. Cada uma digita o código em Conta → Escola para compartilhar os resultados.</p>
              </section>
            )}

            {overview.families.map(family => (
              <section key={family.id} aria-label={`Família de ${family.name}`} className="rounded-3xl bg-white border-2 border-[#dadfea] p-4 md:p-5 flex flex-col gap-3">
                <header className="flex flex-wrap items-baseline gap-x-3">
                  <h2 className="font-head text-xl md:text-2xl m-0">Família de {family.name}</h2>
                  <span className="text-sm text-slate-600">vinculada em {dayText(family.linked_at)}</span>
                </header>
                {family.children.length === 0 && <p className="m-0 text-slate-600">Esta família ainda não cadastrou crianças.</p>}
                <ul className="m-0 p-0 list-none flex flex-col gap-2">
                  {family.children.map(child => (
                    <li key={child.id}>
                      <ChildCard child={child} open={open === child.id} onToggle={() => setOpen(open === child.id ? null : child.id)} />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </>
        )}
      </main>
    </div>
  );
}

function ChildCard({ child, open, onToggle }: { child: ChildRow; open: boolean; onToggle: () => void }) {
  const { summary } = child;
  const rate = summary.attempts ? Math.round((summary.passed / summary.attempts) * 100) : null;
  const hard = hardest(summary);
  return (
    <div className="rounded-2xl border-2 border-[#dde5f0]">
      <button type="button" onClick={onToggle} aria-expanded={open}
        className="w-full grid grid-cols-[auto_1fr_auto] items-center gap-3 p-3 text-left">
        <span className="w-12 h-12 rounded-full bg-sky grid place-items-center text-3xl" aria-hidden="true">{child.avatar || "🙂"}</span>
        <span className="min-w-0">
          <strong className="font-head text-lg">{child.name}</strong>
          <span className="block text-sm text-slate-600">
            {plural(summary.learned.length, "sinal aprendido", "sinais aprendidos")} · {plural(summary.attempts, "tentativa", "tentativas")}
            {rate !== null ? ` · ${rate}% reconhecidas` : ""} · última prática: {dayText(summary.last_at)}
          </span>
          {hard.length > 0 && <span className="block text-sm text-[#a14406]">Pede ajuda em: {hard.slice(0, 3).map(item => signLabel(item.sign_id)).join(", ")}</span>}
        </span>
        <span className="text-brand font-head" aria-hidden="true">{open ? "▲" : "▼"}</span>
      </button>
      {open && <ChildDetail child={child} />}
    </div>
  );
}

function ChildDetail({ child }: { child: ChildRow }) {
  const insights = useInsights(child.id, child.summary.attempts);
  return (
    <div className="border-t-2 border-[#dde5f0] p-3 md:p-4">
      <LearningSummary summary={child.summary} insights={insights} />
    </div>
  );
}
