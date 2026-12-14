import { useEffect, useState } from "react";
import { api, Insights, Summary } from "@/services/api";
import { Sign } from "@/domain/routine/trails";
import { SignThumb } from "@/components/flow/SignBits";
import { dayText, ISSUE_LABEL, plural, signById, signLabel } from "./labels";

// Resumo do que a câmera registrou de uma criança: quanto praticou, quais sinais
// saem bem, quais pedem ajuda e a leitura do tutor. Usado pela família e pela escola.

export const hardest = (summary: Summary) => summary.signs
  .filter(item => item.attempts >= 2 && item.passed / item.attempts < 0.5)
  .sort((a, b) => a.passed / a.attempts - b.passed / b.attempts);

export function useInsights(childId: number | null, attempts: number) {
  const [insights, setInsights] = useState<Insights | null>(null);
  useEffect(() => {
    setInsights(null);
    if (childId == null) return;
    let alive = true;
    api.insights(childId).then(reply => { if (alive) setInsights(reply); }).catch(() => {});
    return () => { alive = false; };
  }, [childId, attempts]);
  return insights;
}

function Figure({ value, label }: { value: string | number; label: string }) {
  return (
    <div className="rounded-2xl bg-paper px-3 py-2">
      <p className="m-0 font-head text-2xl leading-none text-brand">{value}</p>
      <p className="m-0 mt-1 text-xs text-slate-600">{label}</p>
    </div>
  );
}

// Barras dos últimos dias com prática: altura pelas tentativas, verde pelos acertos.
function Days({ days }: { days: Summary["by_day"] }) {
  const recent = days.slice(-14);
  const top = Math.max(1, ...recent.map(day => day.attempts));
  if (!recent.length) return null;
  return (
    <div>
      <p className="m-0 mb-1 text-xs font-semibold uppercase tracking-wide text-slate-600">Dias com prática</p>
      <ol className="m-0 p-0 list-none flex items-end gap-1.5 h-20" aria-label="Tentativas por dia">
        {recent.map(day => (
          <li key={day.date} className="flex-1 max-w-10 h-full flex flex-col justify-end items-center gap-0.5"
            title={`${dayText(day.date + "T12:00:00")}: ${plural(day.attempts, "tentativa", "tentativas")}, ${day.passed} reconhecidas`}>
            <span className="w-full rounded-t-md bg-[#c6d7ea] flex flex-col justify-end overflow-hidden" style={{height: `${Math.max(12, (day.attempts / top) * 100)}%`}}>
              <span className="block w-full bg-[#468159]" style={{height: `${(day.passed / day.attempts) * 100}%`}} />
            </span>
            <span className="text-[10px] text-slate-500">{day.date.slice(8)}/{day.date.slice(5, 7)}</span>
            <span className="sr-only">{plural(day.attempts, "tentativa", "tentativas")}, {day.passed} reconhecidas</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function LearningSummary({ summary, insights, onOpenSign }: { summary: Summary; insights: Insights | null; onOpenSign?: (sign: Sign) => void }) {
  const hard = hardest(summary).slice(0, 4);
  const rate = summary.attempts ? Math.round((summary.passed / summary.attempts) * 100) : 0;
  const next = insights?.next_sign ? signById(insights.next_sign) : undefined;
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <Figure value={summary.learned.length} label={summary.learned.length === 1 ? "sinal aprendido nas trilhas" : "sinais aprendidos nas trilhas"} />
        <Figure value={summary.attempts} label="tentativas com a câmera" />
        <Figure value={summary.attempts ? `${rate}%` : "–"} label="reconhecidas pela câmera" />
        <Figure value={summary.days_active} label={summary.days_active === 1 ? "dia com prática" : "dias com prática"} />
      </div>

      {insights && (
        <div className="rounded-2xl bg-sky p-4 flex flex-col gap-2">
          <p className="m-0 font-head text-lg text-deep">{insights.headline}</p>
          {insights.strengths.length > 0 && (
            <ul className="m-0 p-0 list-none">{insights.strengths.map(line => <li key={line}><span aria-hidden="true">✅ </span>{line}</li>)}</ul>
          )}
          {insights.focus.length > 0 && (
            <ul className="m-0 p-0 list-none">{insights.focus.map(line => <li key={line}><span aria-hidden="true">🎯 </span>{line}</li>)}</ul>
          )}
          {next && (
            <p className="m-0 flex flex-wrap items-center gap-2">
              Próximo sinal sugerido:
              {onOpenSign
                ? <button type="button" onClick={() => onOpenSign(next)} className="flex items-center gap-1.5 rounded-full bg-white border-2 border-[#9cb1cd] pl-1 pr-3 py-0.5 font-head text-sm"><SignThumb sign={next} className="w-7 h-7 text-sm" />{next.label}</button>
                : <strong>{next.label}</strong>}
            </p>
          )}
          <p className="m-0 text-xs text-slate-600">
            {insights.source === "gemini" ? "Leitura escrita pelo tutor (IA) a partir dos números acima." : "Leitura feita por regras a partir dos números acima."}
            {" "}Ela ajuda a escolher o que praticar e não é uma avaliação da criança.
          </p>
        </div>
      )}

      <Days days={summary.by_day} />

      {hard.length > 0 && (
        <div>
          <p className="m-0 mb-1 text-xs font-semibold uppercase tracking-wide text-slate-600">Sinais que pedem mais prática</p>
          <ul className="m-0 p-0 list-none flex flex-col gap-1.5">
            {hard.map(item => {
              const top = Object.entries(item.issues).sort((a, b) => b[1] - a[1])[0];
              return (
                <li key={item.sign_id} className="rounded-2xl border-2 border-[#f1c9a5] bg-[#fff4ea] px-3 py-2 flex flex-wrap items-baseline gap-x-2">
                  <strong className="font-head">{signLabel(item.sign_id)}</strong>
                  <span className="text-sm text-slate-700">{item.passed} de {item.attempts} tentativas reconhecidas{top ? `; ajuste mais frequente: ${ISSUE_LABEL[top[0]] ?? top[0]}` : ""}.</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {summary.issues.length > 0 && (
        <div>
          <p className="m-0 mb-1 text-xs font-semibold uppercase tracking-wide text-slate-600">Ajustes que a câmera mais apontou</p>
          <ul className="m-0 p-0 list-none flex flex-wrap gap-1.5">
            {summary.issues.slice(0, 5).map(issue => (
              <li key={issue.code} className="rounded-full bg-white border border-[#c6d7ea] px-3 py-0.5 text-sm">{ISSUE_LABEL[issue.code] ?? issue.code} · {issue.count}</li>
            ))}
          </ul>
        </div>
      )}

      {summary.attempts === 0 && (
        <p className="m-0 text-slate-600">Ainda não há tentativas com a câmera. Elas aparecem aqui quando a criança pratica um sinal das rotinas com o robô.</p>
      )}
      {summary.last_at && <p className="m-0 text-xs text-slate-500">Última prática: {dayText(summary.last_at).replace(/\.$/, "")}.</p>}
    </div>
  );
}
