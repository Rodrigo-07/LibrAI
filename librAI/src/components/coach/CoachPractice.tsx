import { useEffect, useMemo, useRef, useState } from "react";
import { Sign, trails } from "@/domain/routine/trails";
import { ClipResult, Feedback, Issue, IssueGroup, useSignClip, Verdict } from "@/hooks/useSignClip";
import { SignCamera } from "@/components/camera/SignCamera";
import { Mascot3D, Mood } from "@/components/mascot/Mascot3D";
import { api } from "@/services/api";
import { saveAttempt, useSession } from "@/domain/account/session";
import { SkeletonReplay } from "./SkeletonReplay";

// Prática com o robô: ele chama, conta nos dedos, olha a criança fazer o sinal e
// mostra o que ajustar. A câmera grava um clipe curto; o servidor de sinais
// (testeMP/temporal/serve.py) compara com o vídeo de referência e devolve o
// veredito, um ajuste por parâmetro do sinal e os dois esqueletos para o replay.
// A criança vê figuras e o replay; o texto vai para o adulto.

export type SignClip = ReturnType<typeof useSignClip>;

const FPS = 12;
const routineSigns = trails.filter(trail => trail.group === "rotina").flatMap(trail => trail.signs);
const classOf = (sign: Sign) => sign.gloss?.vLibrasil;
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export const canCoach = (clip: SignClip, sign: Sign) => clip.status === "CONNECTED" && Boolean(clip.cards[sign.id]);

// Figura de cada ajuste, com uma legenda curta embaixo para quem está ao lado.
const ISSUE_ICON: Record<string, string> = {
  "location.low": "⬆️", "location.high": "⬇️", "location.out": "➡️⬅️", "location.in": "⬅️➡️",
  "movement.small": "↔️", "movement.large": "🤏", "movement.direction": "🔄", "movement.repeat": "🔁", "movement.fast": "🐢",
  "handshape.open": "🖐️", "handshape.close": "✊", "handshape.extend": "☝️", "handshape.curl": "✊", "handshape.pinch": "👌",
  "orientation.fingers": "🔃", "orientation.palm": "🔃",
};
const ISSUE_HINT: Record<string, string> = {
  "location.low": "Mais para cima", "location.high": "Mais para baixo", "location.out": "Mais perto do corpo", "location.in": "Mais para o lado",
  "movement.small": "Movimento maior", "movement.large": "Movimento menor", "movement.direction": "Outra direção", "movement.repeat": "Repita o movimento", "movement.fast": "Mais devagar",
  "handshape.open": "Abra mais a mão", "handshape.close": "Feche mais a mão", "handshape.extend": "Estique o dedo", "handshape.curl": "Dobre o dedo", "handshape.pinch": "Junte polegar e indicador",
  "orientation.fingers": "Gire a mão", "orientation.palm": "Vire a palma",
};

// As mãos usadas ficam fora da leitura: fazer com uma mão um sinal de duas não
// vira ajuste nem tira o acerto (o servidor também não conta no veredito).
const SHOWN_GROUPS: IssueGroup[] = ["location", "movement", "handshape", "orientation"];
export const issuesOf = (feedback: Feedback) => feedback.issues.filter(issue => issue.group !== "hands");
export const overallOf = (feedback: Feedback) =>
  Math.round(SHOWN_GROUPS.reduce((sum, group) => sum + (feedback.scores[group] ?? 0), 0) / SHOWN_GROUPS.length);

// O adulto escolhe se a leitura detalhada fica aberta; a escolha vale para os próximos sinais.
const REPORT_KEY = "librai.coach.report";
function savedReport(fallback: boolean) {
  try { const saved = localStorage.getItem(REPORT_KEY); return saved == null ? fallback : saved === "1"; } catch { return fallback; }
}

export const GROUP_LABEL: Record<IssueGroup, string> = {
  hands: "Mãos usadas", location: "Lugar do sinal", movement: "Movimento", handshape: "Forma da mão", orientation: "Direção da mão",
};
const GROUP_ICON: Record<IssueGroup, string> = { hands: "🙌", location: "📍", movement: "↔️", handshape: "✋", orientation: "🔃" };

type Phase =
  | { name: "idle" }
  | { name: "countdown"; left: number }
  | { name: "recording" }
  | { name: "waiting" }
  | { name: "result"; result: ClipResult };

interface Props {
  sign: Sign;
  clip: SignClip;
  audience: "family" | "adult";
  onPassed?: () => void;                 // a câmera reconheceu o sinal
  onNext?: () => void;                   // depois do acerto, o botão Avançar leva à próxima etapa
  onMiss?: () => void;                   // ainda não: quem chama pode repetir o vídeo
  onTip?: (text: string) => void;        // texto para o adulto
}

export function CoachPractice({ sign, clip, audience, onPassed, onNext, onMiss, onTip }: Props) {
  const session = useSession();
  const [phase, setPhase] = useState<Phase>({name: "idle"});
  const [greeting, setGreeting] = useState(true);
  const [pointing, setPointing] = useState(false);
  const [tip, setTip] = useState("");
  const [tipSource, setTipSource] = useState<"gemini" | "regras" | null>(null);
  const [problem, setProblem] = useState("");
  const [reportOpen, setReportOpen] = useState(() => savedReport(audience === "adult"));
  const run = useRef(0);
  const seconds = sign.media.type === "video" && sign.media.clips.length > 1 ? 4 : 3;

  const focus = useMemo(() => routineSigns.map(classOf).filter((label): label is string => Boolean(label) && clip.labels.has(label!)), [clip.labels]);
  const say = (text: string, source: "gemini" | "regras" | null = null) => { setTip(text); setTipSource(source); onTip?.(text); };

  useEffect(() => { const timer = setTimeout(() => setGreeting(false), 3200); return () => clearTimeout(timer); }, []);
  useEffect(() => () => { run.current++; clip.cancel(); }, [clip.cancel]);

  async function record() {
    const id = ++run.current;
    const stale = () => run.current !== id;
    setProblem("");
    setPointing(false);
    setGreeting(false);
    for (let left = 3; left > 0; left--) {
      setPhase({name: "countdown", left});
      await wait(900);
      if (stale()) return;
    }
    clip.start();
    setPhase({name: "recording"});
    await wait(seconds * 1000);
    if (stale()) return;
    setPhase({name: "waiting"});
    try {
      const target = classOf(sign);
      const result = await clip.finish(target && clip.labels.has(target) ? target : undefined, focus, sign.id);
      if (stale()) return;
      setPhase({name: "result", result});
      settle(result, id);
    } catch (error) {
      if (stale()) return;
      setProblem(error instanceof Error ? error.message : "Não foi possível analisar a gravação.");
      setPhase({name: "idle"});
    }
  }

  function settle(result: ClipResult, id: number) {
    const feedback = result.feedback ?? null;
    const verdict = result.verdict ?? null;
    if (!feedback || !verdict) {
      say("A câmera não viu as mãos por tempo suficiente. Fiquem de frente, com os ombros e as mãos dentro da imagem, e gravem de novo.");
      return;
    }
    const issues = issuesOf(feedback);
    saveAttempt({
      sign_id: sign.id, mode: "practice", passed: verdict === "ok", score: overallOf(feedback),
      issues: issues.map(issue => issue.code), source: "camera",
    }, audience === "adult");

    const first = issues[0];
    say(verdict === "ok"
      ? `A câmera reconheceu ${sign.label}.${first ? ` Para ficar ainda mais parecido: ${first.text}` : ""}${onNext ? " Quando quiserem, toquem em Avançar." : ""}`
      : first ? first.text
      // Nada medido fora da variação dos vídeos, mas o modelo não reconheceu o sinal.
      : `A câmera ainda não reconheceu ${sign.label}, mas o lugar, o movimento e a forma da mão ficaram parecidos com o vídeo. Façam de novo devagar, de frente para a câmera, começando e terminando com as mãos abaixadas.`, "regras");

    // No acerto a tela fica: quem está praticando vê o replay e avança pelo botão.
    if (verdict === "ok") {
      onPassed?.();
    } else {
      onMiss?.();
      setTimeout(() => { if (run.current === id) setPointing(true); }, 2600);
    }

    // Com conta, o tutor reescreve os ajustes medidos numa dica curta. Sem ajuste, não há o que reescrever.
    if (session.status === "ready" && issues.length) {
      api.coach({
        sign_id: sign.id, audience, verdict,
        issues: issues.map(({code, group, text}) => ({code, group, text})),
        scores: feedback.scores, child_id: audience === "adult" ? null : session.childId,
      }).then(reply => { if (run.current === id && reply.text) say(reply.text, reply.source); }).catch(() => {});
    }
  }

  function again() {
    run.current++;
    setPhase({name: "idle"});
    setPointing(false);
    setTip("");
  }

  const result = phase.name === "result" ? phase.result : null;
  const feedback: Feedback | null = result?.feedback ?? null;
  const verdict: Verdict | null = result?.verdict ?? null;
  const main: Issue | undefined = feedback ? issuesOf(feedback)[0] : undefined;
  const hint = verdict === "ok" ? "Acertou!" : main ? ISSUE_HINT[main.code] ?? GROUP_LABEL[main.group] : feedback ? "Tente de novo" : "Mostre as mãos";
  const busy = phase.name === "countdown" || phase.name === "recording" || phase.name === "waiting";

  const mood: Mood = phase.name === "countdown" ? (`count${phase.left}` as Mood)
    : phase.name === "recording" ? "watch"
    : phase.name === "waiting" ? "think"
    : result ? (verdict === "ok" ? "cheer" : pointing ? "point-left" : "encourage")
    : greeting ? "wave" : "idle";

  const framing = !busy && !result && clip.live && !clip.live.body;

  return (
    <div className="w-full flex flex-col items-center gap-3">
      <div className={`relative w-full max-w-[calc((100svh-330px)*4/3)] aspect-[4/3] rounded-3xl overflow-hidden ${result ? "bg-white border-2 border-[#dbe6f3]" : "bg-deep"}`}>
        {!result && <SignCamera fps={FPS} onFrame={clip.sendFrame} />}

        {phase.name === "countdown" && (
          <span key={phase.left} className="pop absolute top-3 right-3 w-20 h-20 rounded-full bg-white/95 grid place-items-center font-head font-bold text-5xl text-brand" role="status">
            {phase.left}
          </span>
        )}
        {phase.name === "recording" && (
          <>
            <span className="absolute top-3 right-3 w-16 h-16 rounded-full bg-[#c8503f] text-3xl grid place-items-center breathe" role="status" aria-label="Gravando">👀</span>
            <span className="absolute bottom-0 inset-x-0 h-3 bg-white/30" aria-hidden="true">
              <span className="lab-fill block h-full bg-sun" style={{animationDuration: `${seconds}s`}} />
            </span>
          </>
        )}
        {phase.name === "waiting" && <span className="absolute inset-0 bg-deep/45" role="status" aria-label="Analisando o sinal" />}
        {framing && (
          <span className="pop absolute top-3 inset-x-0 mx-auto w-fit max-w-[85%] rounded-2xl bg-white/95 px-3 py-1.5 font-head text-deep text-center" role="status">
            <span aria-hidden="true">↔️ </span>Afastem-se até os ombros aparecerem
          </span>
        )}

        {result && (
          <div className="absolute inset-0 flex">
            <div className="w-[36%] flex flex-col items-center justify-start gap-1 pt-[5%] px-1">
              {verdict === "ok"
                ? <span className="pop text-5xl md:text-6xl" aria-hidden="true">⭐</span>
                : <span key={main?.code ?? "none"} className="pop rounded-3xl bg-[#fff2d2] border-2 border-gold px-3 py-1 text-3xl md:text-4xl leading-tight"
                    aria-hidden="true">{main ? ISSUE_ICON[main.code] ?? GROUP_ICON[main.group] : feedback ? "🔁" : "✋"}</span>}
              <span className={`font-head text-xs sm:text-sm md:text-base leading-tight text-center ${verdict === "ok" ? "text-[#286640]" : "text-[#7a3305]"}`} role="status">{hint}</span>
            </div>
            <div className="flex-1 min-w-0 p-2 flex">
              {feedback
                ? <SkeletonReplay replay={feedback.replay} highlight={verdict === "ok" ? undefined : main?.group} className="w-full h-full" />
                : <div className="m-auto text-center font-head text-deep px-3"><div className="text-6xl" aria-hidden="true">✋📷</div>Mostrem as mãos para a câmera</div>}
            </div>
          </div>
        )}

        <Mascot3D mood={mood} label="Robô da LibrAI"
          className={`absolute bottom-0 left-0 pointer-events-none ${result ? "w-[36%] h-[52%]" : "w-[34%] h-[50%]"}`} />
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3 min-h-14">
        {!result && !busy && (
          <button type="button" onClick={record} disabled={clip.status !== "CONNECTED" || clip.warming}
            className="flex items-center gap-2 rounded-full h-14 pl-3 pr-6 font-head text-lg text-deep bg-sun border-2 border-gold shadow-[0_5px_0_#c99620] active:translate-y-1 transition disabled:opacity-50">
            <span className="text-3xl leading-none" aria-hidden="true">🎬</span>{clip.warming ? "Preparando a câmera…" : "Mostrar para o robô"}
          </button>
        )}
        {busy && phase.name !== "waiting" && (
          <button type="button" onClick={again} className="rounded-full h-12 px-5 font-head bg-white text-deep border-2 border-[#9cb1cd]">Cancelar</button>
        )}
        {phase.name === "waiting" && <span className="font-head text-deep" role="status">O robô está pensando…</span>}
        {result && verdict === "ok" && onNext && (
          <button type="button" onClick={onNext}
            className="flex items-center gap-2 rounded-full h-14 pl-4 pr-6 font-head text-lg text-white bg-[#468159] shadow-[0_5px_0_#286640] active:translate-y-1 transition">
            <span className="text-2xl leading-none" aria-hidden="true">▶</span>Avançar
          </button>
        )}
        {result && (
          <button type="button" onClick={again}
            className="flex items-center gap-2 rounded-full h-14 pl-3 pr-6 font-head text-lg text-deep bg-white border-2 border-[#9cb1cd] shadow-[0_5px_0_#c6d7ea] active:translate-y-1 transition">
            <span className="text-3xl leading-none" aria-hidden="true">🔁</span>{verdict === "ok" ? "Gravar outra vez" : "Tentar de novo"}
          </button>
        )}
      </div>

      {problem && <p role="alert" className="m-0 rounded-2xl border-2 border-[#d9857a] bg-[#fde8e4] text-[#8f2a1c] px-4 py-2 text-sm">{problem}</p>}

      {result && (
        <details open={reportOpen} className="group w-full"
          onToggle={event => {
            const open = event.currentTarget.open;
            setReportOpen(open);
            try { localStorage.setItem(REPORT_KEY, open ? "1" : "0"); } catch { /* modo privado: vale só nesta visita */ }
          }}>
          <summary className="mx-auto w-fit cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden flex items-center gap-2 rounded-full border-2 border-[#9cb1cd] bg-white px-4 h-10 font-head text-sm text-brand">
            Para o adulto: o que a câmera mediu
            <span className="transition-transform group-open:rotate-180" aria-hidden="true">▾</span>
          </summary>
          <div className="mt-2"><AdultReport feedback={feedback} verdict={verdict} tip={tip} tipSource={tipSource} /></div>
        </details>
      )}
    </div>
  );
}

const VERDICT_TEXT: Record<Verdict, { label: string; tone: string }> = {
  ok: {label: "Sinal reconhecido", tone: "bg-[#e2f2e7] text-[#286640] border-[#468159]"},
  quase: {label: "Quase lá", tone: "bg-[#fff2d2] text-[#7a3305] border-[#f5be3a]"},
  tentar: {label: "Ainda diferente do vídeo", tone: "bg-[#fde8e4] text-[#8f2a1c] border-[#d9857a]"},
};

// Leitura detalhada para o adulto: veredito, nota de cada parâmetro e os ajustes.
export function AdultReport({ feedback, verdict, tip, tipSource }: { feedback: Feedback | null; verdict: Verdict | null; tip: string; tipSource: "gemini" | "regras" | null }) {
  if (!feedback || !verdict) return <p className="m-0 text-slate-600" role="status">{tip}</p>;
  const issues = issuesOf(feedback);
  return (
    <section aria-label="Leitura do sinal" aria-live="polite" className="w-full rounded-3xl bg-white border-2 border-[#dadfea] p-4 flex flex-col gap-3 text-left">
      <header className="flex flex-wrap items-center gap-2">
        <span className={`rounded-full border-2 px-3 py-0.5 font-head ${VERDICT_TEXT[verdict].tone}`}>{VERDICT_TEXT[verdict].label}</span>
        <span className="text-sm text-slate-600">Parecido com o vídeo: <strong className="text-deep">{overallOf(feedback)} de 100</strong></span>
      </header>
      <ul className="m-0 p-0 list-none grid sm:grid-cols-2 gap-x-6 gap-y-2">
        {SHOWN_GROUPS.map(group => {
          const score = Math.round(feedback.scores[group] ?? 0);
          return (
            <li key={group} className="flex items-center gap-2">
              <span aria-hidden="true">{GROUP_ICON[group]}</span>
              <span className="w-32 text-sm">{GROUP_LABEL[group]}</span>
              <span className="flex-1 h-2.5 rounded-full bg-[#e6edf6] overflow-hidden" role="img" aria-label={`${score} de 100`}>
                <span className={`block h-full rounded-full ${score >= 75 ? "bg-[#468159]" : score >= 50 ? "bg-gold" : "bg-[#c8503f]"}`} style={{width: `${score}%`}} />
              </span>
              <span className="w-8 text-right tabular-nums text-sm text-slate-600">{score}</span>
            </li>
          );
        })}
      </ul>
      {issues.length > 0 ? (
        <ol className="m-0 pl-5 flex flex-col gap-1">
          {issues.map(issue => <li key={issue.code}><strong>{GROUP_LABEL[issue.group]}:</strong> {issue.text}</li>)}
        </ol>
      ) : <p className="m-0 text-slate-600">Nenhum ajuste medido: o lugar, o movimento e a forma da mão ficaram dentro da variação entre os sinalizadores de referência.</p>}
      {tip && tipSource === "gemini" && (
        <p className="m-0 rounded-2xl bg-sky px-3 py-2"><strong className="text-brand">Dica do tutor · </strong>{tip}</p>
      )}
      <p className="m-0 text-xs text-slate-500">
        Comparação com {feedback.mirrored ? "o vídeo de referência espelhado (sinal feito com a mão esquerda)" : "o vídeo de referência"}.
        A leitura é uma ajuda para o treino e não substitui a avaliação de uma pessoa fluente em Libras.
      </p>
    </section>
  );
}
