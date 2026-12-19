import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Sign, trails } from "@/domain/routine/trails";
import { ClipResult, Feedback, Issue, IssueGroup, useSignClip, Verdict } from "@/hooks/useSignClip";
import { SignCamera } from "@/components/camera/SignCamera";
import { Mascot3D, Mood } from "@/components/mascot/Mascot3D";
import { api } from "@/services/api";
import { saveAttempt, useSession } from "@/domain/account/session";
import { SkeletonReplay } from "./SkeletonReplay";
import { SignMedia } from "@/components/flow/SignMedia";
import {
  AgainDrawing, CheckDrawing, CrossDrawing, IssueDrawing, NextDrawing, PlayDrawing, RecDrawing, Sparkles, StepBackDrawing, VideoDrawing,
} from "@/components/flow/drawings";

// Prática com o robô: ele chama, conta nos dedos, olha a criança fazer o sinal e
// mostra o que ajustar. A câmera grava um clipe curto; o servidor de sinais
// (testeMP/temporal/serve.py) compara com o vídeo de referência e devolve o
// veredito, um ajuste por parâmetro do sinal e os dois esqueletos para o replay.
// A criança vê figuras, o robô reagindo, o vídeo e o replay; o texto vai para o adulto.

export type SignClip = ReturnType<typeof useSignClip>;

const FPS = 12;
const routineSigns = trails.filter(trail => trail.group === "rotina").flatMap(trail => trail.signs);
const classOf = (sign: Sign) => sign.gloss?.vLibrasil;
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export const canCoach = (clip: SignClip, sign: Sign) => clip.status === "CONNECTED" && Boolean(clip.cards[sign.id]);

// Legenda de cada ajuste: para leitores de tela e para o adulto; a criança vê o desenho.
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
  video?: boolean;                       // mostra o vídeo de referência no resultado (falso quando a tela já o mostra ao lado)
}

export function CoachPractice({ sign, clip, audience, onPassed, onNext, onMiss, onTip, video = true }: Props) {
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
      // Primeiro o robô fica triste; depois anima a tentar de novo.
      setTimeout(() => { if (run.current === id) setPointing(true); }, 3000);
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
  const hint = verdict === "ok" ? "Acertou!" : main ? `Ainda não. ${ISSUE_HINT[main.code] ?? GROUP_LABEL[main.group]}` : feedback ? "Ainda não. Tente de novo" : "Mostre as mãos";
  const busy = phase.name === "countdown" || phase.name === "recording" || phase.name === "waiting";

  const mood: Mood = phase.name === "countdown" ? (`count${phase.left}` as Mood)
    : phase.name === "recording" ? "watch"
    : phase.name === "waiting" ? "think"
    : result ? (verdict === "ok" ? "cheer" : pointing ? "encourage" : "sad")
    : greeting ? "wave" : "idle";

  const framing = !busy && !result && clip.live && !clip.live.body;
  const kid = audience === "family";
  const ok = verdict === "ok";
  const hands = !(kid && ok);           // a criança vê as mãos desenhadas só quando falta ajustar

  return (
    <div className="w-full flex flex-col items-center gap-3">
      {result ? (
        <div className="w-full flex flex-col gap-2">
          {/* Para o adulto: o veredito em palavras, o que fazer agora e a nota, numa faixa só. */}
          {!kid && (
            <div role="status" className={`pop flex items-center gap-3 rounded-3xl border-2 p-3 sm:p-4 ${ok ? "bg-[#e2f2e7] border-[#468159]" : verdict === "quase" ? "bg-[#fff6dc] border-gold" : "bg-[#fdeee9] border-[#e0907f]"}`}>
              <Mascot3D mood={mood} label="Robô da LibrAI" className="hidden sm:block w-20 h-24 shrink-0 pointer-events-none" />
              <span className={`grid place-items-center w-12 h-12 shrink-0 rounded-full text-white ${ok ? "bg-[#468159]" : verdict === "quase" ? "bg-[#c99620]" : "bg-[#c8503f]"}`} aria-hidden="true">
                {ok ? <CheckDrawing className="w-7 h-7" /> : main ? <IssueDrawing code={main.code} group={main.group} className="w-7 h-7" /> : <AgainDrawing className="w-7 h-7" />}
              </span>
              <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                <p className="m-0 font-head text-xl text-deep">{verdict ? VERDICT_TEXT[verdict].label : "A câmera não viu as mãos"}</p>
                {tip && <p className="m-0 text-slate-700 leading-snug">{tip}{tipSource === "gemini" && <span className="text-xs text-slate-500"> · dica do tutor</span>}</p>}
              </div>
              {feedback && (
                <p className="m-0 shrink-0 text-center leading-tight">
                  <span className="block font-head text-3xl text-brand tabular-nums">{overallOf(feedback)}</span>
                  <span className="block text-xs text-slate-600">de 100<br />parecido</span>
                </p>
              )}
            </div>
          )}
          {/* Acertou ou ainda não: cor, selo e o robô reagindo, sem palavras. */}
          {kid && <div role="status" aria-label={hint}
            className={`pop flex items-center justify-center gap-2 sm:gap-4 rounded-3xl border-4 px-2 ${ok ? "bg-[#e2f2e7] border-[#468159]" : "bg-[#fdeee9] border-[#e0907f]"}`}>
            <Mascot3D mood={mood} label="Robô da LibrAI" className="w-28 h-32 sm:w-36 sm:h-40 shrink-0 pointer-events-none" />
            <span className={`relative grid place-items-center w-20 h-20 sm:w-24 sm:h-24 shrink-0 rounded-full text-white ${ok ? "bg-[#468159] shadow-[0_5px_0_#286640]" : "bg-[#c8503f] shadow-[0_5px_0_#8f2a1c]"}`} aria-hidden="true">
              {ok ? <CheckDrawing className="w-12 h-12 sm:w-14 sm:h-14" /> : <CrossDrawing className="w-11 h-11 sm:w-12 sm:h-12" />}
              {ok && <Sparkles className="absolute -inset-6 w-[calc(100%+3rem)] h-[calc(100%+3rem)] max-w-none" />}
            </span>
            {!ok && feedback && (
              <span key={main?.code ?? "again"} className="pop grid place-items-center w-16 h-16 sm:w-20 sm:h-20 shrink-0 rounded-full bg-white border-4 border-gold text-[#7a3305]" aria-hidden="true">
                {main ? <IssueDrawing code={main.code} group={main.group} className="w-10 h-10 sm:w-12 sm:h-12" /> : <AgainDrawing className="w-10 h-10" />}
              </span>
            )}
          </div>}
          {/* O vídeo da pessoa ao lado das mãos desenhadas: verde é o vídeo, azul é quem gravou.
              Quando a criança acerta, basta a festa do robô: as mãos desenhadas só aparecem para mostrar o que ajustar. */}
          {(video || hands) && <div className={`grid gap-2 ${video && hands ? "grid-cols-2" : "grid-cols-1"}`}>
            {video && <figure className={`m-0 relative ${hands ? "" : "w-full max-w-sm mx-auto "}rounded-3xl border-4 border-[#3c9a5f] bg-white p-1.5 flex flex-col items-center justify-center`}>
              <span className="absolute -top-3 -left-3 z-10 w-10 h-10 rounded-full bg-white border-4 border-[#3c9a5f] grid place-items-center" aria-hidden="true">
                <VideoDrawing className="w-6 h-6 text-[#3c9a5f]" />
              </span>
              {!kid && <p className="m-0 self-start pl-9 pb-1 text-sm font-head text-deep">Vídeo de referência</p>}
              <SignMedia sign={sign} size="panel" />
              <figcaption className="sr-only">Vídeo do sinal {sign.label}</figcaption>
            </figure>}
            {hands && <div className={`rounded-3xl border-4 border-[#dbe6f3] bg-white p-1.5 flex flex-col ${video ? "min-h-[200px]" : "min-h-[220px] w-full max-w-sm mx-auto"}`}>
              {!kid && <p className="m-0 pb-1 text-sm font-head text-deep">Suas mãos <span className="text-[#1d458d]">(azul)</span> sobre as do vídeo <span className="text-[#3c9a5f]">(verde)</span></p>}
              {feedback
                ? <SkeletonReplay replay={feedback.replay} highlight={ok ? undefined : main?.group} className="w-full flex-1" />
                : <div className="m-auto text-center font-head text-deep px-3 flex flex-col items-center gap-2">
                    <StepBackDrawing className="w-20 h-20 text-brand" />
                    <span className={kid ? "sr-only" : ""}>Mostrem as mãos e os ombros para a câmera</span>
                  </div>}
            </div>}
          </div>}
        </div>
      ) : (
        <div className="relative w-full max-w-[calc((100svh-330px)*4/3)] aspect-[4/3] rounded-3xl overflow-hidden bg-deep">
          <SignCamera fps={FPS} onFrame={clip.sendFrame} />

          {phase.name === "countdown" && (
            <span key={phase.left} className="pop absolute top-3 right-3 w-20 h-20 rounded-full bg-white/95 grid place-items-center font-head font-bold text-5xl text-brand" role="status">
              {phase.left}
            </span>
          )}
          {phase.name === "recording" && (
            <>
              <span className="absolute top-3 right-3 w-16 h-16 rounded-full grid place-items-center breathe" role="status" aria-label="Gravando">
                <RecDrawing className="w-16 h-16" />
              </span>
              <span className="absolute bottom-0 inset-x-0 h-3 bg-white/30" aria-hidden="true">
                <span className="lab-fill block h-full bg-sun" style={{animationDuration: `${seconds}s`}} />
              </span>
            </>
          )}
          {phase.name === "waiting" && <span className="absolute inset-0 bg-deep/45" role="status" aria-label="Analisando o sinal" />}
          {framing && (
            <span className="pop absolute top-3 inset-x-0 mx-auto w-fit max-w-[85%] rounded-2xl bg-white/95 px-3 py-1.5 font-head text-deep flex items-center gap-2" role="status"
              aria-label="Afastem-se até os ombros aparecerem">
              <StepBackDrawing className="w-10 h-10 text-brand" />{!kid && "Afastem-se até os ombros aparecerem"}
            </span>
          )}

          <Mascot3D mood={mood} label="Robô da LibrAI" className="absolute bottom-0 left-0 pointer-events-none w-[34%] h-[50%]" />
        </div>
      )}

      <div className="flex flex-wrap items-center justify-center gap-4 min-h-20">
        {!result && !busy && (
          <Action label={clip.warming ? "Preparando a câmera" : "Gravar o sinal para o robô"} showLabel={!kid} tone="sun" big
            onClick={record} disabled={clip.status !== "CONNECTED" || clip.warming}>
            {clip.warming ? <span className="w-9 h-9 rounded-full border-4 border-deep/25 border-t-deep animate-spin" /> : <PlayDrawing className="w-10 h-10 ml-1" />}
          </Action>
        )}
        {busy && phase.name !== "waiting" && (
          <Action label="Cancelar" showLabel={!kid} tone="white" onClick={again}><CrossDrawing className="w-7 h-7" /></Action>
        )}
        {phase.name === "waiting" && (
          <span className="flex gap-2" role="status" aria-label="O robô está pensando">
            {[0, 1, 2].map(i => <span key={i} className="w-4 h-4 rounded-full bg-brand animate-bounce" style={{animationDelay: `${i * 150}ms`}} />)}
          </span>
        )}
        {result && (
          <Action label={ok ? "Gravar outra vez" : "Tentar de novo"} showLabel={!kid} tone={ok ? "white" : "sun"} big={!ok} onClick={again}>
            <AgainDrawing className={ok ? "w-8 h-8" : "w-10 h-10"} />
          </Action>
        )}
        {result && ok && onNext && (
          <Action label="Avançar" showLabel={!kid} tone="green" big onClick={onNext}><NextDrawing className="w-10 h-10" /></Action>
        )}
      </div>

      {problem && <p role="alert" className="m-0 rounded-2xl border-2 border-[#d9857a] bg-[#fde8e4] text-[#8f2a1c] px-4 py-2 text-sm">{problem}</p>}

      {result && !kid && feedback && verdict && <AdultReport feedback={feedback} verdict={verdict} tip={tip} tipSource={tipSource} compact />}

      {result && kid && (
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
// compact: o veredito, a nota e a dica já aparecem acima; aqui ficam as medidas.
export function AdultReport({ feedback, verdict, tip, tipSource, compact = false }: {
  feedback: Feedback | null; verdict: Verdict | null; tip: string; tipSource: "gemini" | "regras" | null; compact?: boolean;
}) {
  if (!feedback || !verdict) return <p className="m-0 text-slate-600" role="status">{tip}</p>;
  const issues = issuesOf(feedback);
  return (
    <section aria-label="Leitura do sinal" aria-live="polite" className="w-full rounded-3xl bg-white border-2 border-[#dadfea] p-4 flex flex-col gap-3 text-left">
      {compact ? (
        <h3 className="m-0 font-head text-lg text-deep">O que a câmera mediu em cada parte do sinal</h3>
      ) : <header className="flex flex-wrap items-center gap-2">
        <span className={`rounded-full border-2 px-3 py-0.5 font-head ${VERDICT_TEXT[verdict].tone}`}>{VERDICT_TEXT[verdict].label}</span>
        <span className="text-sm text-slate-600">Parecido com o vídeo: <strong className="text-deep">{overallOf(feedback)} de 100</strong></span>
      </header>}
      <ul className="m-0 p-0 list-none grid sm:grid-cols-2 gap-x-6 gap-y-2">
        {SHOWN_GROUPS.map(group => {
          const score = Math.round(feedback.scores[group] ?? 0);
          return (
            <li key={group} className="flex items-center gap-2">
              <IssueDrawing group={group} className="w-5 h-5 text-brand shrink-0" />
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
        <ol className="m-0 pl-5 flex flex-col gap-1" aria-label="Ajustes, do mais importante ao menos">
          {issues.map(issue => <li key={issue.code}><strong>{GROUP_LABEL[issue.group]}:</strong> {issue.text}</li>)}
        </ol>
      ) : !compact && <p className="m-0 text-slate-600">Nenhum ajuste medido: o lugar, o movimento e a forma da mão ficaram dentro da variação entre os sinalizadores de referência.</p>}
      {!compact && tip && tipSource === "gemini" && (
        <p className="m-0 rounded-2xl bg-sky px-3 py-2"><strong className="text-brand">Dica do tutor · </strong>{tip}</p>
      )}
      <p className="m-0 text-xs text-slate-500">
        Comparação com {feedback.mirrored ? "o vídeo de referência espelhado (sinal feito com a mão esquerda)" : "o vídeo de referência"}.
        A leitura é uma ajuda para o treino e não substitui a avaliação de uma pessoa fluente em Libras.
      </p>
    </section>
  );
}

// Botão das telas de prática: para a criança, só o desenho (com nome para leitores
// de tela); para o adulto, o desenho e o texto.
const TONES = {
  sun: "bg-sun border-2 border-gold text-deep shadow-[0_5px_0_#c99620]",
  green: "bg-[#468159] text-white shadow-[0_5px_0_#286640]",
  white: "bg-white border-2 border-[#9cb1cd] text-deep shadow-[0_5px_0_#c6d7ea]",
};
function Action({ label, showLabel, tone, big = false, disabled, onClick, children }: {
  label: string; showLabel: boolean; tone: keyof typeof TONES; big?: boolean; disabled?: boolean; onClick: () => void; children: ReactNode;
}) {
  const shape = showLabel ? "h-14 pl-3 pr-6 gap-2 font-head text-lg" : big ? "w-20 h-20 md:w-24 md:h-24 justify-center" : "w-16 h-16 justify-center";
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-label={showLabel ? undefined : label} title={label}
      className={`flex items-center rounded-full active:translate-y-1 transition disabled:opacity-50 ${shape} ${TONES[tone]}`}>
      <span className="grid place-items-center" aria-hidden="true">{children}</span>{showLabel && label}
    </button>
  );
}
