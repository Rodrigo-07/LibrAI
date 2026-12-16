import { LOCAL_SIGNS } from "@/services/api";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Sign, trails } from "@/domain/routine/trails";
import { ClipResult, LabModel, ModelResult, SIGN_LAB_WS_URL, useSignClip } from "@/hooks/useSignClip";
import { SignCamera } from "@/components/camera/SignCamera";
import { SignMedia } from "@/components/flow/SignMedia";
import { SignThumb } from "@/components/flow/SignBits";
import { ArrowLeftIcon, BarButton } from "@/components/flow/ui";
import { AdultReport } from "@/components/coach/CoachPractice";
import { SkeletonReplay } from "@/components/coach/SkeletonReplay";

// Tela de teste dos modelos de sinais em estudo (testeMP/temporal). Mostra os
// sinais das rotinas, o vídeo de referência e a webcam. A pessoa grava um sinal
// e vê os palpites dos modelos locais ou do servidor. Quando há referências,
// também recebe sugestões de ajuste. É uma tela de
// desenvolvimento: abre em #teste-sinais ou #testar-processamento e não aparece
// no fluxo da criança.

const FPS = 12;          // mesma taxa dos clipes usados no treino
const COUNTDOWN = 3;
const DURATIONS = [2, 3, 4];

const signs = trails.filter(trail => trail.group === "rotina").flatMap(trail => trail.signs);
const classOf = (sign: Sign) => sign.gloss?.vLibrasil;
const signOfClass = new Map(signs.filter(classOf).map(sign => [classOf(sign)!, sign]));
const percent = (value: number) => value.toLocaleString("pt-BR", {style: "percent", maximumFractionDigits: value < 0.1 ? 1 : 0});
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

type Phase = { name: "idle" } | { name: "countdown"; left: number } | { name: "recording" } | { name: "waiting" };
interface Attempt { sign: Sign; result: ClipResult }

// Posição do sinal pedido entre os sinais da plataforma, para um modelo.
const placeOf = (model?: ModelResult) => model?.target?.app_rank ?? null;
const toneOf = (place: number | null) => place === null ? "none" : place === 1 ? "ok" : place <= 3 ? "near" : "miss";
const tones = {
  ok: "bg-[#e2f2e7] text-[#286640] border-[#468159]",
  near: "bg-[#fff2d2] text-[#7a3305] border-[#f5be3a]",
  miss: "bg-[#fde8e4] text-[#8f2a1c] border-[#d9857a]",
  none: "bg-slate-100 text-slate-600 border-slate-300",
};
const dots = { ok: "bg-[#468159]", near: "bg-gold", miss: "bg-[#c8503f]", none: "bg-slate-400" };
const verdictOf = (place: number | null) =>
  place === null ? "Sem palpite" : place === 1 ? "Acertou no primeiro palpite" : `Ficou em ${place}º`;

export default function SignLabPage({ onBack }: { onBack: () => void }) {
  const clip = useSignClip(SIGN_LAB_WS_URL, true);
  const connected = clip.status === "CONNECTED";
  const [sign, setSign] = useState<Sign>(() => signs.find(classOf)!);
  const [cameraOn, setCameraOn] = useState(true);
  const [seconds, setSeconds] = useState(3);
  const [phase, setPhase] = useState<Phase>({name: "idle"});
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [shown, setShown] = useState<Attempt | null>(null);
  const [problem, setProblem] = useState("");
  const run = useRef(0);

  // Sinais que o modelo conhece. Sem servidor, vale a classe anotada na trilha.
  const testable = (item: Sign) => Boolean(classOf(item)) && (!connected || clip.labels.has(classOf(item)!));
  const focus = useMemo(
    () => signs.filter(item => classOf(item) && (!connected || clip.labels.has(classOf(item)!))).map(item => classOf(item)!),
    [connected, clip.labels]);
  const busy = phase.name !== "idle";
  const canRecord = connected && !clip.warming && cameraOn && !busy && testable(sign);

  useEffect(() => () => { run.current++; }, []);

  function stop() {
    run.current++;
    clip.cancel();
    setPhase({name: "idle"});
  }

  async function record() {
    const id = ++run.current;
    const stale = () => run.current !== id;
    setProblem("");
    setShown(null);
    for (let left = COUNTDOWN; left > 0; left--) {
      setPhase({name: "countdown", left});
      await wait(1000);
      if (stale()) return;
    }
    clip.start();
    setPhase({name: "recording"});
    await wait(seconds * 1000);
    if (stale()) return;
    setPhase({name: "waiting"});
    try {
      const result = await clip.finish(classOf(sign)!, focus, sign.id);
      if (stale()) return;
      const attempt = {sign, result};
      setAttempts(list => [attempt, ...list]);
      setShown(attempt);
    } catch (error) {
      if (!stale()) setProblem(error instanceof Error ? error.message : "Não foi possível analisar a gravação.");
    } finally {
      if (!stale()) setPhase({name: "idle"});
    }
  }

  function choose(next: Sign) {
    setSign(next);
    setShown(null);
    setProblem("");
  }

  const hint = !connected ? (LOCAL_SIGNS ? "Aguarde os modelos para gravar." : "Ligue o servidor de teste para gravar.")
    : clip.warming && cameraOn ? "Permita a câmera e aguarde o rastreamento das mãos."
    : !cameraOn ? "Ligue a câmera para gravar."
    : clip.live && !clip.live.body ? "Afaste-se até os dois ombros aparecerem na imagem."
    : "Comece e termine com as mãos abaixadas, como no vídeo de referência.";

  return (
    <div className="min-h-screen bg-paper">
      <header className="border-b border-[#dadfea] bg-white">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center gap-3">
          <BarButton label="Voltar para as trilhas" onClick={onBack}><ArrowLeftIcon /></BarButton>
          <div className="min-w-[14rem] flex-1">
            <h1 className="font-head text-2xl md:text-3xl m-0 leading-tight">Teste do reconhecimento de sinais</h1>
            <p className="m-0 text-sm text-slate-600">Grave um sinal das rotinas para comparar os palpites dos modelos. {LOCAL_SIGNS && "As imagens ficam neste aparelho."}</p>
          </div>
          <ServerStatus status={clip.status} models={clip.models} />
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-5 grid gap-6 items-start lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
        <SignPicker selected={sign} onChoose={choose} disabled={busy} testable={testable} attempts={attempts} />

        <div className="flex flex-col gap-4 min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className="font-head text-2xl md:text-3xl m-0">{sign.label}</h2>
            <span className="text-sm text-slate-600">classe “{classOf(sign)}” do V-LIBRASIL</span>
          </div>

          <div className="grid md:grid-cols-2 gap-4 items-start">
            <Card title="Sinal de referência">
              <SignMedia key={sign.id} sign={sign} size="panel" />
            </Card>
            <Card title="Sua vez">
              <div className={`relative w-full aspect-[4/3] rounded-3xl overflow-hidden ${cameraOn ? "bg-deep" : "bg-sky"}`}>
                {cameraOn ? (
                  <>
                    <SignCamera fps={connected ? FPS : 0} onFrame={clip.sendFrame} />
                    {connected && clip.live && <LiveChips live={clip.live} />}
                    {!busy && (
                      <button type="button" onClick={() => setCameraOn(false)} aria-label="Desligar a câmera" title="Desligar a câmera"
                        className="absolute top-2 right-2 w-11 h-11 rounded-full bg-white/90 text-xl grid place-items-center">✕</button>
                    )}
                    {phase.name === "countdown" && (
                      <span key={phase.left} className="pop absolute inset-0 m-auto w-28 h-28 rounded-full bg-white/90 grid place-items-center font-head font-bold text-7xl text-brand" role="status">
                        {phase.left}
                      </span>
                    )}
                    {phase.name === "recording" && (
                      <>
                        <span className="absolute top-3 left-0 right-0 mx-auto w-fit flex items-center gap-2 rounded-full bg-[#c8503f] text-white px-3 py-1 font-head" role="status">
                          <span className="w-3 h-3 rounded-full bg-white breathe" aria-hidden="true" />Gravando
                        </span>
                        <span className="absolute bottom-0 inset-x-0 h-2 bg-white/30" aria-hidden="true">
                          <span className="lab-fill block h-full bg-[#c8503f]" style={{animationDuration: `${seconds}s`}} />
                        </span>
                      </>
                    )}
                    {phase.name === "waiting" && (
                      <span className="absolute inset-0 grid place-items-center bg-deep/60 text-white font-head text-xl" role="status">Analisando…</span>
                    )}
                  </>
                ) : (
                  <button type="button" onClick={() => setCameraOn(true)}
                    className="absolute inset-0 flex flex-col items-center justify-center gap-2 font-head text-deep">
                    <span className="w-24 h-24 rounded-full bg-sun border-4 border-gold text-5xl shadow-[0_6px_0_#c99620] grid place-items-center" aria-hidden="true">📷</span>
                    Ligar a câmera
                  </button>
                )}
              </div>
            </Card>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            {busy && phase.name !== "waiting" ? (
              <button type="button" onClick={stop}
                className="rounded-full h-14 px-6 font-head text-lg bg-white text-deep border-2 border-[#9cb1cd] shadow-[0_5px_0_#c6d7ea] active:translate-y-1 transition">
                Cancelar
              </button>
            ) : (
              <button type="button" onClick={record} disabled={!canRecord}
                className="flex items-center gap-2 rounded-full h-14 pl-4 pr-6 font-head text-lg text-white bg-[#c8503f] shadow-[0_5px_0_#8f2a1c] active:translate-y-1 transition disabled:bg-slate-300 disabled:shadow-none disabled:text-slate-600">
                <span className="w-5 h-5 rounded-full bg-white" aria-hidden="true" />
                {phase.name === "waiting" ? "Analisando…" : "Gravar sinal"}
              </button>
            )}
            <fieldset className="m-0 p-0 border-0 flex items-center gap-2" disabled={busy}>
              <legend className="float-left mr-2 text-sm text-slate-600">Duração</legend>
              {DURATIONS.map(value => (
                <button key={value} type="button" onClick={() => setSeconds(value)} aria-pressed={seconds === value}
                  className={`w-12 h-10 rounded-full border-2 font-head ${seconds === value ? "bg-sun border-gold text-deep" : "bg-white border-[#9cb1cd] text-slate-600"}`}>
                  {value} s
                </button>
              ))}
            </fieldset>
            <p className="m-0 text-sm text-slate-600 basis-full">{hint}</p>
          </div>

          {problem && <p role="alert" className="m-0 rounded-2xl border-2 border-[#d9857a] bg-[#fde8e4] text-[#8f2a1c] px-4 py-3">{problem}</p>}
          {clip.status === "OFFLINE" && <OfflineHelp />}
          {shown && <ResultView attempt={shown} models={clip.models} focusCount={focus.length} hasReference={Boolean(clip.cards[shown.sign.id])} />}
          {attempts.length > 0 && <Tally attempts={attempts} />}
        </div>
      </main>
    </div>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-3xl bg-white border-2 border-[#dadfea] p-3 flex flex-col gap-2 min-w-0">
      <h3 className="m-0 font-head text-base text-slate-600">{title}</h3>
      {children}
    </section>
  );
}

function ServerStatus({ status, models }: { status: "CONNECTING" | "CONNECTED" | "OFFLINE"; models: LabModel[] }) {
  const text = status === "CONNECTED" ? `${LOCAL_SIGNS ? "Neste aparelho" : "Servidor ligado"} · ${models.length} ${models.length === 1 ? "modelo" : "modelos"}`
    : LOCAL_SIGNS ? (status === "OFFLINE" ? "Modelos indisponíveis" : "Carregando os modelos…")
    : status === "OFFLINE" ? "Servidor desligado" : "Conectando…";
  return (
    <span role="status" className={`flex items-center gap-2 rounded-full border-2 px-3 py-1.5 font-head text-sm ${status === "CONNECTED" ? tones.ok : status === "OFFLINE" ? tones.miss : tones.none}`}>
      <span className={`w-2.5 h-2.5 rounded-full ${status === "CONNECTED" ? dots.ok : status === "OFFLINE" ? dots.miss : dots.none}`} aria-hidden="true" />
      {text}
    </span>
  );
}

// Uma linha por rotina, com os seis sinais. O ponto colorido mostra o resultado
// da última tentativa de cada sinal (primeiro modelo da lista).
function SignPicker({ selected, onChoose, disabled, testable, attempts }: {
  selected: Sign; onChoose: (sign: Sign) => void; disabled: boolean; testable: (sign: Sign) => boolean; attempts: Attempt[];
}) {
  const routines = trails.filter(trail => trail.group === "rotina");
  const missing = signs.filter(sign => !testable(sign));
  return (
    <aside aria-labelledby="picker-title" className="rounded-3xl bg-white border-2 border-[#dadfea] p-3 lg:sticky lg:top-4">
      <h2 id="picker-title" className="font-head text-lg m-0 mb-2">Sinais da plataforma</h2>
      <div className="flex flex-col gap-3">
        {routines.map(trail => (
          <section key={trail.id} aria-label={trail.name}>
            <h3 className="m-0 mb-1 text-xs font-semibold uppercase tracking-wide text-slate-600">
              <span aria-hidden="true">{trail.icon}</span> {trail.name}
            </h3>
            <ul className="grid grid-cols-6 gap-1 m-0 p-0 list-none">
              {trail.signs.map(sign => {
                const usable = testable(sign);
                const last = attempts.find(attempt => attempt.sign.id === sign.id);
                const tone = last ? toneOf(placeOf(last.result.models[0])) : null;
                return (
                  <li key={sign.id}>
                    <button type="button" onClick={() => onChoose(sign)} disabled={disabled || !usable} aria-pressed={sign.id === selected.id}
                      aria-label={`${sign.label}${usable ? "" : ", fora do modelo"}${last ? `, última tentativa: ${verdictOf(placeOf(last.result.models[0])).toLowerCase()}` : ""}`}
                      title={usable ? sign.label : `${sign.label}: fora do modelo`}
                      className={`relative w-full flex flex-col items-center gap-0.5 rounded-xl border-2 p-1 transition
                        ${sign.id === selected.id ? "border-brand bg-sky" : "border-transparent hover:border-[#9cb1cd]"}
                        ${usable ? "" : "opacity-40 grayscale"}`}>
                      <SignThumb sign={sign} className="w-11 h-11 text-xl border-2 border-[#9cb1cd]" />
                      <span className="font-head text-[11px] leading-[1.1] text-center break-words" aria-hidden="true">{sign.word}</span>
                      {tone && <span className={`absolute top-0.5 right-0.5 w-3 h-3 rounded-full border-2 border-white ${dots[tone]}`} aria-hidden="true" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      {missing.length > 0 && (
        <p className="m-0 mt-3 text-xs text-slate-600">
          Em cinza, {missing.length === 1 ? "o sinal que o modelo ainda não conhece" : `os ${missing.length} sinais que o modelo ainda não conhece`}: {missing.map(sign => sign.label).join(", ")}.
        </p>
      )}
    </aside>
  );
}

// O que o detector viu no último quadro, para ajustar o enquadramento antes de gravar.
function LiveChips({ live }: { live: { body: boolean; hands: [boolean, boolean] } }) {
  const chip = (on: boolean, label: string) => (
    <li className={`rounded-full px-2 py-0.5 text-xs font-head ${on ? "bg-[#e2f2e7] text-[#286640]" : "bg-white/80 text-slate-500 line-through"}`}>
      {label}<span className="sr-only">{on ? ": visível" : ": não visível"}</span>
    </li>
  );
  return (
    <ul className="absolute bottom-3 left-2 flex gap-1 m-0 p-0 list-none" aria-label="O que a câmera vê">
      {chip(live.body, "Ombros")}
      {chip(live.hands[0], "Mão esquerda")}
      {chip(live.hands[1], "Mão direita")}
    </ul>
  );
}

function OfflineHelp() {
  if (LOCAL_SIGNS) return <p role="alert">Confira a conexão e o suporte a WebGL no aparelho. <button className="underline" onClick={() => location.reload()}>Tentar novamente</button></p>;
  return (
    <section className="rounded-3xl border-2 border-[#dadfea] bg-white p-4" aria-labelledby="offline-title">
      <h2 id="offline-title" className="font-head text-xl m-0">Ligue o servidor de teste</h2>
      <p className="mt-1 mb-2 text-slate-600">A tela procura o servidor em <code>{SIGN_LAB_WS_URL}</code> e reconecta sozinha. Em outro terminal, a partir da raiz do repositório:</p>
      <pre className="m-0 rounded-2xl bg-deep text-white text-sm p-3 overflow-x-auto"><code>{"cd testeMP/temporal\n.venv/bin/python serve.py artifacts/PASTA-DA-EXECUCAO"}</code></pre>
      <p className="mt-2 mb-0 text-sm text-slate-600">Troque a pasta por uma execução de <code>transfer.py</code>. Passe mais de uma pasta para comparar modelos na mesma gravação.</p>
    </section>
  );
}

function ResultView({ attempt, models, focusCount, hasReference }: { attempt: Attempt; models: LabModel[]; focusCount: number; hasReference: boolean }) {
  const { sign, result } = attempt;
  return (
    <section aria-labelledby="result-title" aria-live="polite" className="flex flex-col gap-3">
      <h2 id="result-title" className="font-head text-xl m-0">Resultado para {sign.label}</h2>
      <ClipStrip result={result} />
      <FeedbackCard result={result} hasReference={hasReference} />
      {result.models.map(model => (
        <ModelCard key={model.name} model={model} sign={sign} focusCount={focusCount}
          classes={models.find(item => item.name === model.name)?.classes} />
      ))}
    </section>
  );
}

// O que ajustar no sinal: a comparação do clipe com os vídeos de referência
// (testeMP/temporal/feedback.py). O veredito junta essa comparação com o palpite
// do primeiro modelo da lista.
function FeedbackCard({ result, hasReference }: { result: ClipResult; hasReference: boolean }) {
  const feedback = result.feedback ?? null;
  const judge = result.models[0]?.name;
  return (
    <article className="rounded-3xl bg-white border-2 border-brand p-4 flex flex-col gap-3">
      <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h3 className="m-0 font-head text-lg">O que ajustar no sinal</h3>
        <span className="text-sm text-slate-600">
          comparação com os vídeos de referência{judge ? <>; o veredito usa o palpite de <span className="font-mono">{judge}</span></> : null}
        </span>
      </header>
      {!hasReference ? (
        <p className="m-0 text-slate-600">
          {LOCAL_SIGNS ? "Este sinal ainda não tem uma referência neste aparelho." : (
            <>O servidor não tem referência para este sinal. Gere o arquivo com <code>build_references.py</code> e reinicie o servidor de teste.</>
          )}
        </p>
      ) : !feedback ? (
        <p className="m-0 text-slate-600">A mão apareceu em poucos instantes e a comparação com o vídeo não foi feita. Grave de novo com as mãos dentro da imagem.</p>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="h-72 w-full max-w-md mx-auto">
            <SkeletonReplay replay={feedback.replay} highlight={result.verdict === "ok" ? undefined : feedback.issues[0]?.group} className="w-full h-full" />
          </div>
          <AdultReport feedback={feedback} verdict={result.verdict ?? null} tip="" tipSource={null} />
        </div>
      )}
    </article>
  );
}

// Um quadradinho por instante gravado: mostra quando as mãos foram vistas.
function ClipStrip({ result }: { result: ClipResult }) {
  const colors = ["bg-slate-200", "bg-[#7fa6dd]", "bg-[#7fa6dd]", "bg-brand"];
  const share = result.instants ? result.with_hands / result.instants : 0;
  return (
    <div className="rounded-2xl bg-white border-2 border-[#dadfea] p-3">
      <div className="flex gap-px h-4 rounded overflow-hidden" role="img"
        aria-label={`${result.with_hands} de ${result.instants} instantes com mão visível`}>
        {result.timeline.map((value, index) => <span key={index} className={`flex-1 ${colors[value] ?? colors[0]}`} />)}
      </div>
      <p className="m-0 mt-2 text-sm text-slate-600">
        {result.instants} instantes gravados, {result.with_hands} com mão visível.{" "}
        <span className="whitespace-nowrap"><span className="inline-block w-3 h-3 rounded-sm bg-slate-200 align-[-1px]" aria-hidden="true" /> sem mão</span>{" "}
        <span className="whitespace-nowrap"><span className="inline-block w-3 h-3 rounded-sm bg-[#7fa6dd] align-[-1px]" aria-hidden="true" /> uma mão</span>{" "}
        <span className="whitespace-nowrap"><span className="inline-block w-3 h-3 rounded-sm bg-brand align-[-1px]" aria-hidden="true" /> duas mãos</span>
      </p>
      {share < 0.5 && (
        <p className="m-0 mt-1 text-sm text-[#7a3305]">A mão apareceu em menos da metade da gravação. Confira a luz e se os ombros e as mãos cabem na imagem.</p>
      )}
    </div>
  );
}

function ModelCard({ model, sign, focusCount, classes }: { model: ModelResult; sign: Sign; focusCount: number; classes?: number }) {
  const place = placeOf(model);
  const target = model.target;
  return (
    <article className="rounded-3xl bg-white border-2 border-[#dadfea] p-4 flex flex-col gap-3">
      <header className="flex flex-wrap items-center gap-2">
        <h3 className="m-0 font-mono text-sm text-slate-600">{model.name}</h3>
        <span className={`ml-auto rounded-full border-2 px-3 py-0.5 font-head ${tones[toneOf(place)]}`}>{verdictOf(place)}</span>
      </header>
      {model.error ? <p className="m-0 text-slate-600">{model.error}</p> : (
        <>
          <div className="grid sm:grid-cols-2 gap-4">
            <GuessList title={`Entre os ${focusCount} sinais da plataforma`} guesses={model.app ?? []} target={target?.label} thumbs />
            <GuessList title={classes ? `Entre as ${classes.toLocaleString("pt-BR")} classes do modelo` : "Entre todas as classes do modelo"}
              guesses={model.all ?? []} target={target?.label} />
          </div>
          {target && (
            <p className="m-0 text-sm text-slate-600">
              {sign.label}: {target.app_rank ? `${target.app_rank}º entre os sinais da plataforma, ` : ""}{target.rank}º entre todas as classes, com escore de {percent(target.score)}.
              {" "}O modelo usou {model.used} instantes depois de cortar o repouso.
            </p>
          )}
        </>
      )}
    </article>
  );
}

function GuessList({ title, guesses, target, thumbs = false }: { title: string; guesses: { label: string; score: number }[]; target?: string; thumbs?: boolean }) {
  return (
    <div className="min-w-0">
      <h4 className="m-0 mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600">{title}</h4>
      <ol className="m-0 p-0 list-none flex flex-col gap-1">
        {guesses.map((guess, index) => {
          const known = signOfClass.get(guess.label);
          const hit = guess.label === target;
          return (
            <li key={guess.label} className={`relative flex items-center gap-2 rounded-xl px-2 py-1 overflow-hidden ${hit ? "ring-2 ring-[#468159]" : ""}`}>
              <span className={`absolute inset-y-0 left-0 ${hit ? "bg-[#e2f2e7]" : "bg-sky"}`} style={{width: `${Math.max(guess.score * 100, 1)}%`}} aria-hidden="true" />
              <span className="relative w-5 text-sm text-slate-500">{index + 1}º</span>
              {thumbs && known && <SignThumb sign={known} className="relative w-7 h-7 text-sm border border-[#9cb1cd] shrink-0" />}
              <span className={`relative flex-1 min-w-0 truncate ${hit ? "font-semibold" : ""}`}>{thumbs && known ? known.label : guess.label}</span>
              <span className="relative tabular-nums text-sm text-slate-600">{percent(guess.score)}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

// Placar da sessão, por modelo: quantas gravações acertaram no primeiro palpite
// e quantas ficaram entre os três primeiros. Some ao recarregar a página.
function Tally({ attempts }: { attempts: Attempt[] }) {
  const names = [...new Set(attempts.flatMap(attempt => attempt.result.models.map(model => model.name)))];
  const rows = names.map(name => {
    const places = attempts.map(attempt => attempt.result.models.find(model => model.name === name))
      .filter((model): model is ModelResult => Boolean(model)).map(placeOf);
    return {name, total: places.length, first: places.filter(place => place === 1).length,
      top3: places.filter(place => place !== null && place <= 3).length};
  });
  return (
    <section aria-labelledby="tally-title" className="rounded-3xl bg-white border-2 border-[#dadfea] p-4">
      <h2 id="tally-title" className="font-head text-xl m-0">Nesta sessão</h2>
      <p className="mt-1 mb-3 text-sm text-slate-600">
        {attempts.length} {attempts.length === 1 ? "gravação" : "gravações"} em {new Set(attempts.map(attempt => attempt.sign.id)).size} sinais. O placar some ao recarregar a página.
      </p>
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="text-xs uppercase tracking-wide text-slate-600">
              <th className="font-semibold py-1 pr-3">Modelo</th>
              <th className="font-semibold py-1 px-3 text-right">Gravações</th>
              <th className="font-semibold py-1 px-3 text-right">Primeiro palpite</th>
              <th className="font-semibold py-1 pl-3 text-right">Entre os três primeiros</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(row => (
              <tr key={row.name} className="border-t border-[#dadfea]">
                <th scope="row" className="font-mono font-normal text-sm py-1.5 pr-3">{row.name}</th>
                <td className="py-1.5 px-3 text-right tabular-nums">{row.total}</td>
                <td className="py-1.5 px-3 text-right tabular-nums">{row.first} ({percent(row.first / row.total)})</td>
                <td className="py-1.5 pl-3 text-right tabular-nums">{row.top3} ({percent(row.top3 / row.total)})</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ol className="flex flex-wrap gap-1.5 m-0 mt-3 p-0 list-none" aria-label="Gravações, da mais recente para a mais antiga">
        {attempts.map((attempt, index) => {
          const place = placeOf(attempt.result.models[0]);
          return (
            <li key={attempts.length - index} className={`rounded-full border px-2.5 py-0.5 text-sm ${tones[toneOf(place)]}`}>
              {attempt.sign.word} · {place === null ? "sem palpite" : `${place}º`}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
