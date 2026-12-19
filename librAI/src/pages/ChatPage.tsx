import { OriginalSigns, SignView } from "@/components/flow/SignView";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SignRobot } from "@/components/mascot/SignRobot";
import { SignCamera } from "@/components/camera/SignCamera";
import { SignThumb } from "@/components/flow/SignBits";
import { ArrowLeftIcon, BarButton, RestartIcon } from "@/components/flow/ui";
import { RoundButton } from "@/components/flow/SignMedia";
import { useReducedMotion } from "@/components/flow/useReducedMotion";
import { pretty, signById } from "@/components/coach/labels";
import { useSignClip } from "@/hooks/useSignClip";
import { api, getToken, HAS_SERVER, CAN_RECOGNIZE } from "@/services/api";
import { buildPhrase, loadVocab, Phrase, REST, VocabEntry } from "@/domain/conversa/phrase";
import { localTurn, opening, toHistory, TOPICS, Turn, usable } from "@/domain/conversa/script";

// Conversa em Libras com o robô. O robô sinaliza uma frase curta e faz uma pergunta; a
// pessoa adulta responde com um sinal para a câmera (com o servidor de sinais ligado) ou tocando
// na figura. O próximo turno vem do modelo de linguagem, para quem entrou na conta da
// família, ou do roteiro local. Só os ids dos sinais saem do navegador.

type Entry = { who: "robo"; turn: Turn } | { who: "crianca"; sign: string; via: "camera" | "toque" };
type Stage = "loading" | "turn" | "answer" | "thinking";
type Vocab = Map<string, VocabEntry>;

const FPS = 12;                 // mesma taxa dos clipes usados no treino do reconhecedor
const RECORD_SECONDS = 3;
const MIN_HAND_INSTANTS = 4;
const AI_TIMEOUT = 9000;
// Os vídeos de referência mostram cada sinal isolado e devagar; na frase o robô anda um pouco mais rápido.
const PACE = 1.25, SLOW = 0.7;
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
const timeout = <T,>(promise: Promise<T>, ms: number) =>
  Promise.race([promise, new Promise<never>((_, reject) => setTimeout(() => reject(new Error("tempo esgotado")), ms))]);

function Picture({ entry, className }: { entry: VocabEntry; className: string }) {
  const sign = signById(entry.id);
  if (sign) return <SignThumb sign={sign} className={className} />;
  return <span className={`grid place-items-center rounded-full bg-white leading-none ${className}`} aria-hidden="true">{entry.emoji ?? entry.label[0]}</span>;
}

export default function ChatPage({ onBack, startTopic = "livre" }: { onBack: () => void; startTopic?: string }) {
  const [topic, setTopic] = useState(startTopic);
  const reduced = useReducedMotion();
  const [vocab, setVocab] = useState<Vocab | null>(null);
  const [problem, setProblem] = useState("");
  const [log, setLog] = useState<Entry[]>([]);
  const [stage, setStage] = useState<Stage>("loading");
  const [phrase, setPhrase] = useState<Phrase | null>(null);
  const [demo, setDemo] = useState<string | null>(null);     // sinal que o robô está mostrando a pedido
  const [robot, setRobot] = useState(true);
  const [playId, setPlayId] = useState(0);
  const [moving, setMoving] = useState(false);
  const [moment, setMoment] = useState(0);
  const [slow, setSlow] = useState(false);
  // Sinal que o robô acabou de mostrar a pedido de quem conversa: dá para responder com ele.
  const [shown, setShown] = useState<string | null>(null);
  const [guess, setGuess] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const timeline = useRef({ started: Infinity, rate: 1 });
  const run = useRef(0);

  const turn = useMemo(() => {
    const last = [...log].reverse().find(entry => entry.who === "robo");
    return last?.who === "robo" ? last.turn : null;
  }, [log]);
  const options = useMemo(() => (turn && vocab ? turn.replies.map(id => vocab.get(id)).filter((entry): entry is VocabEntry => Boolean(entry)) : []), [turn, vocab]);
  const label = useCallback((id: string) => pretty(vocab?.get(id)?.label ?? id), [vocab]);

  // O robô lê este relógio a cada quadro; parado no fim, as mãos ficam abaixadas.
  const clock = useCallback(() => {
    const { started, rate } = timeline.current;
    return phrase ? Math.min(Math.max(0, (performance.now() - started) / 1000 * rate), phrase.seconds) : 0;
  }, [phrase]);

  const originals = phrase?.marks.map(mark => vocab?.get(mark.id)?.class ?? "") ?? [];
  const available = originals.length > 0 && originals.every(Boolean);
  const original = !robot && available;
  const videoFailed = useCallback(() => {
    setRobot(true);
    setProblem("Vídeo indisponível. Veja o sinal com o robô.");
    timeline.current.started = performance.now();
  }, []);
  function finishVideo() {
    setMoving(false);
    setStage(current => current === "turn" ? "answer" : current);
  }

  const start = useCallback((rate: number) => {
    timeline.current = { started: performance.now(), rate };
    setMoment(0);
    setPlayId(id => id + 1);
    setMoving(true);
  }, []);

  // Monta o movimento da frase e começa a sinalizar. Com movimento reduzido, espera o botão.
  const present = useCallback(async (sentences: string[][], shown: string | null, id: number) => {
    const built = await buildPhrase(sentences);
    if (run.current !== id) return;
    timeline.current = { started: Infinity, rate: 1 };
    setPhrase(built);
    setDemo(shown);
    if (reduced) { setMoment(0); setMoving(false); setStage("answer"); } else start(slow ? SLOW : PACE);
  }, [reduced, slow, start]);

  const say = useCallback(async (next: Turn, id: number) => {
    setLog(list => [...list, { who: "robo", turn: next }]);
    setGuess(null);
    setNote("");
    setStage("turn");
    try {
      await present(next.sentences.map(sentence => sentence.signs), null, id);
    } catch {
      if (run.current === id) { setProblem("Não foi possível carregar os sinais do robô. Confira a conexão e recomece."); setStage("answer"); }
    }
  }, [present]);

  const begin = useCallback((known: Vocab, subject: string) => {
    const id = ++run.current;
    setLog([]);
    setProblem("");
    const first = usable(opening(subject), sign => known.has(sign));
    if (first) say(first, id); else setProblem("Os sinais do robô não estão disponíveis nesta versão.");
  }, [say]);

  useEffect(() => {
    let alive = true;
    loadVocab().then(list => {
      if (!alive) return;
      const known: Vocab = new Map(list.map(entry => [entry.id, entry]));
      setVocab(known);
      begin(known, topic);
    }).catch(() => { if (alive) setProblem("Não foi possível carregar os sinais do robô."); });
    return () => { alive = false; run.current++; };
    // A conversa começa uma vez, ao abrir a tela.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Acompanha a frase para destacar o sinal da vez e passar a vez a quem conversa no fim.
  useEffect(() => {
    if (original || !moving || !phrase) return;
    const timer = setInterval(() => {
      const now = clock();
      setMoment(now);
      if (now >= phrase.seconds) {
        setMoving(false);
        setStage(current => (current === "turn" ? "answer" : current));
      }
    }, 80);
    return () => clearInterval(timer);
  }, [original, moving, phrase, clock]);

  async function answer(sign: string, via: "camera" | "toque") {
    if (!vocab || stage === "thinking") return;
    const id = ++run.current;
    const next: Entry[] = [...log, { who: "crianca", sign, via }];
    setLog(next);
    setGuess(null);
    setShown(null);
    setNote("");
    timeline.current = { started: 0, rate: 1 };     // encerra o que o robô estava mostrando: mãos abaixadas
    setMoving(false);
    setStage("thinking");
    const history = toHistory(next).slice(-20);
    let reply: Turn | null = null;
    if (HAS_SERVER && getToken()) {
      try {
        const data = await timeout(api.chat(history), AI_TIMEOUT);
        if (data.source === "gemini") reply = usable(data, known => vocab.has(known));
      } catch { /* sem servidor ou sem resposta: segue o roteiro local */ }
    }
    if (run.current !== id) return;
    reply ??= usable(localTurn(history, label, topic), known => vocab.has(known));
    if (reply) say(reply, id); else { setProblem("O robô ficou sem resposta. Recomece a conversa."); setStage("answer"); }
  }

  function replay(rate = slow ? SLOW : PACE) {
    if (!turn) return;
    const id = run.current;
    if (demo && !original) present(turn.sentences.map(sentence => sentence.signs), null, id).catch(() => undefined);
    else if (phrase) start(rate);
  }

  // Tocar numa cena sempre mostra o sinal no robô; responder com ele é o botão que aparece em seguida.
  function choose(entry: VocabEntry) {
    setShown(entry.id);
    present([[entry.id]], entry.id, run.current).catch(() => setNote("Não foi possível carregar este sinal."));
  }

  const active = moving && phrase
    ? phrase.marks.findIndex(mark => (original || moment >= mark.from) && moment < mark.to)
    : -1;
  // Posição de cada sinal do turno entre as marcas da frase, para destacar o que está sendo feito.
  const offsets = turn ? turn.sentences.map((_, index) => turn.sentences.slice(0, index).reduce((sum, sentence) => sum + sentence.signs.length, 0)) : [];
  const status = stage === "loading" ? "Carregando os sinais…"
    : original && moving ? "Vídeo original · V-LIBRASIL"
    : stage === "thinking" ? "O robô está pensando…"
    : demo && moving ? `O robô mostra ${label(demo)}`
    : stage === "turn" ? "O robô está sinalizando"
    : "Sua vez de responder";
  const canAnswer = stage === "answer" && options.length > 0;
  const withAi = HAS_SERVER && Boolean(getToken());

  return (
    <div className="min-h-screen bg-paper">
      <header className="border-b border-[#dadfea] bg-white">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center gap-3">
          <BarButton label="Voltar para a família" onClick={onBack}><ArrowLeftIcon /></BarButton>
          <div className="min-w-[14rem] flex-1">
            <h1 className="font-head text-2xl md:text-3xl m-0 leading-tight">Conversar em Libras com o robô</h1>
            <p className="m-0 text-sm text-slate-600">Para o adulto praticar: o robô pergunta em Libras e você responde com um sinal para a câmera.</p>
          </div>
          <BarButton label="Recomeçar a conversa" onClick={() => vocab && begin(vocab, topic)}><RestartIcon /></BarButton>
        </div>
        <div className="max-w-6xl mx-auto px-4 pb-3">
          <div role="group" aria-label="Assunto da conversa" className="flex gap-2 overflow-x-auto pb-1">
            {TOPICS.map(item => (
              <button key={item.id} type="button" aria-pressed={topic === item.id}
                onClick={() => { setTopic(item.id); if (vocab) begin(vocab, item.id); }}
                className={`shrink-0 rounded-full border-2 px-4 h-10 font-head text-sm flex items-center gap-1.5 transition
                  ${topic === item.id ? "bg-brand border-brand text-white" : "bg-white border-[#c6d7ea] text-deep hover:border-brand"}`}>
                {item.name}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-5 flex flex-col gap-4">
        {problem && <p role="alert" className="m-0 rounded-2xl border-2 border-[#d9857a] bg-[#fde8e4] text-[#8f2a1c] px-4 py-3">{problem}</p>}

        <div className="grid md:grid-cols-[1.15fr_1fr] gap-4 items-start">
          <section className="rounded-3xl bg-white border-2 border-brand p-3 flex flex-col gap-3 min-w-0" aria-labelledby="robot-says">
            <h2 id="robot-says" className="sr-only">O que o robô diz</h2>
            {available && <SignView robot={robot} select={value => {
                setRobot(value);
                setProblem("");
                if (!reduced || moving) start(slow ? SLOW : PACE);
              }} />}
            <div className="relative w-full aspect-[4/3] rounded-2xl overflow-hidden bg-[#122448]">
              {original ? <OriginalSigns key={JSON.stringify([playId, originals])} signs={originals} moving={moving} slow={slow}
                onFinish={finishVideo} onFailure={videoFailed} onIndex={i => setMoment(phrase!.marks[i].from)} /> : <SignRobot motion={phrase?.motion ?? REST} clock={clock} mood={stage === "thinking" ? "think" : "idle"}
                className="absolute inset-0 w-full h-full" label={turn ? `Robô sinalizando: ${turn.sentences.map(sentence => sentence.text).join(" ")}` : "Robô"} />}
              <span role="status" className={`absolute top-3 left-3 rounded-full px-3 py-1 font-head text-sm ${stage === "answer" && !moving ? "bg-sun text-deep" : "bg-white/95 text-deep"}`}>{status}</span>
            </div>

            {turn && (
              <div className="flex flex-col gap-2">
                {turn.sentences.map((sentence, index) => (
                  <div key={index} className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                    <span className="flex flex-wrap gap-1.5">
                      {sentence.signs.map((id, position) => (
                        <span key={position} className={`rounded-full border-2 px-3 py-1 font-head text-sm transition
                          ${!demo && active === offsets[index] + position ? "bg-sun border-gold text-deep" : "bg-white border-[#9cb1cd] text-slate-600"}`}>{label(id)}</span>
                      ))}
                    </span>
                    <span className="text-slate-700">{sentence.text}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <RoundButton label={original ? "Repetir vídeo original" : "Ver o robô sinalizar de novo"} onClick={() => replay()}>↻</RoundButton>
              <RoundButton label="Devagar" pressed={slow} onClick={() => { const next = !slow; setSlow(next); replay(next ? SLOW : PACE); }}>🐢</RoundButton>
              <span className="flex-1 min-w-[10rem] text-xs text-slate-500">O destaque acompanha o sinal em exibição. O texto ao lado é a tradução para o adulto.</span>
              {turn && HAS_SERVER && (
                <span className="rounded-full bg-[#eef3fa] px-3 py-1 text-xs text-slate-600">{turn.source === "gemini" ? "Fala escolhida pela IA" : "Fala do roteiro"}</span>
              )}
            </div>
          </section>

          <section className="rounded-3xl bg-white border-2 border-[#dadfea] p-3 flex flex-col gap-3 min-w-0" aria-labelledby="your-turn">
            <h2 id="your-turn" className="m-0 font-head text-xl">Sua resposta</h2>

            {CAN_RECOGNIZE && vocab && (
              <CameraReply options={options} enabled={canAnswer && !guess} onGuess={setGuess} onNote={setNote} />
            )}

            {guess && vocab?.get(guess) && (
              <div className="rounded-2xl border-2 border-gold bg-[#fff6dc] p-3 flex flex-wrap items-center gap-3" role="status">
                <Picture entry={vocab.get(guess)!} className="w-14 h-14 text-3xl border-2 border-gold" />
                <p className="m-0 flex-1 min-w-[9rem] font-head text-deep">O robô entendeu <strong>{label(guess)}</strong>. É isso?</p>
                <button type="button" onClick={() => answer(guess, "camera")} className="rounded-full bg-brand text-white font-head px-5 h-11">Isso mesmo</button>
                <button type="button" onClick={() => { setGuess(null); setNote("Grave de novo ou toque no sinal que você fez."); }}
                  className="rounded-full border-2 border-[#9cb1cd] bg-white text-brand font-head px-5 h-11">Foi outro sinal</button>
              </div>
            )}
            {note && <p className="m-0 text-slate-700" role="status">{note}</p>}

            <p className="m-0 font-head text-slate-600">Toque em um sinal para o robô mostrar como faz</p>
            <ul className="grid grid-cols-2 sm:grid-cols-3 gap-2 p-0 m-0 list-none">
              {options.map(entry => (
                <li key={entry.id}>
                  <button type="button" disabled={!canAnswer} onClick={() => choose(entry)}
                    aria-label={`Ver o robô fazer ${pretty(entry.label)}`} aria-pressed={shown === entry.id}
                    className={`w-full h-full rounded-2xl border-2 ${shown === entry.id ? "border-brand bg-[#e7effa]" : "border-[#9cb1cd] bg-[#f5f8fc]"} p-2 flex flex-col items-center gap-1.5 text-center transition hover:border-brand disabled:opacity-50 disabled:hover:border-[#9cb1cd]`}>
                    <Picture entry={entry} className="w-16 h-16 text-4xl border-2 border-[#c6d7ea]" />
                    <span className="font-head text-sm text-deep leading-tight">{pretty(entry.label)}</span>
                  </button>
                </li>
              ))}
            </ul>
            {shown && vocab?.get(shown) && !guess && (
              <div className="rounded-2xl border-2 border-[#9cb1cd] bg-[#f5f8fc] p-3 flex flex-wrap items-center gap-3">
                <Picture entry={vocab.get(shown)!} className="w-12 h-12 text-2xl border-2 border-[#c6d7ea]" />
                <p className="m-0 flex-1 min-w-[9rem] font-head text-deep">O robô mostrou <strong>{label(shown)}</strong>.</p>
                <button type="button" disabled={!canAnswer} onClick={() => answer(shown, "toque")}
                  className="rounded-full bg-brand text-white font-head px-5 h-11 disabled:opacity-50">Responder com este sinal</button>
              </div>
            )}
          </section>
        </div>

        {log.length > 1 && (
          <section className="rounded-3xl bg-white border-2 border-[#dadfea] p-4" aria-labelledby="so-far">
            <h2 id="so-far" className="m-0 mb-2 font-head text-lg">A conversa até aqui</h2>
            <ol className="m-0 p-0 list-none flex flex-col gap-1.5">
              {log.slice(-8).map((entry, index) => entry.who === "robo" ? (
                <li key={index} className="flex gap-2">
                  <span><span className="sr-only">Robô: </span><strong className="font-head font-medium text-deep">{entry.turn.sentences.map(sentence => sentence.signs.map(label).join(" ")).join(" · ")}</strong>
                    <span className="text-slate-600"> — {entry.turn.sentences.map(sentence => sentence.text).join(" ")}</span></span></li>
              ) : (
                <li key={index} className="flex gap-2 justify-end text-right"><span><span className="sr-only">Você: </span>
                  <strong className="font-head font-medium text-brand">{label(entry.sign)}</strong>
                  <span className="text-slate-500 text-sm"> ({entry.via === "camera" ? "pela câmera" : "pelo toque"})</span></span></li>
              ))}
            </ol>
          </section>
        )}

        <p className="m-0 text-sm text-slate-600 max-w-3xl">
          Protótipo. As frases do robô são sequências curtas de sinais do V-LIBRASIL (UFPE), sem a expressão do rosto, e ainda precisam da revisão de uma pessoa surda fluente em Libras.
          {CAN_RECOGNIZE && " A câmera compara o sinal só com as respostas sugeridas; por isso o robô pergunta se entendeu."}
          {HAS_SERVER && (withAi
            ? " As falas do robô são escolhidas por um modelo de linguagem (Gemini), que recebe só a lista de sinais da conversa; sem resposta dele, vale o roteiro da plataforma."
            : " Entrem na conta da família para o robô responder com um modelo de linguagem; sem conta, ele segue o roteiro da plataforma.")}
        </p>
      </main>
    </div>
  );
}

type RecordPhase = { name: "idle" } | { name: "countdown"; left: number } | { name: "recording" } | { name: "waiting" };

// Resposta pela câmera: grava três segundos e pergunta ao servidor de sinais qual das
// respostas sugeridas mais se parece com o que foi feito.
function CameraReply({ options, enabled, onGuess, onNote }: {
  options: VocabEntry[]; enabled: boolean; onGuess: (id: string) => void; onNote: (text: string) => void;
}) {
  const clip = useSignClip();
  const connected = clip.status === "CONNECTED";
  const [cameraOn, setCameraOn] = useState(true);
  const [phase, setPhase] = useState<RecordPhase>({ name: "idle" });
  const run = useRef(0);
  const known = useMemo(() => options.filter(entry => entry.class && clip.labels.has(entry.class)), [options, clip.labels]);
  const busy = phase.name !== "idle";

  useEffect(() => () => { run.current++; clip.cancel(); }, [clip.cancel]);
  // Um turno novo cancela a gravação em andamento.
  useEffect(() => { if (!enabled) { run.current++; clip.cancel(); setPhase({ name: "idle" }); } }, [enabled, clip.cancel]);

  async function record() {
    const id = ++run.current;
    const stale = () => run.current !== id;
    onNote("");
    for (let left = 3; left > 0; left--) {
      setPhase({ name: "countdown", left });
      await wait(900);
      if (stale()) return;
    }
    clip.start();
    setPhase({ name: "recording" });
    await wait(RECORD_SECONDS * 1000);
    if (stale()) return;
    setPhase({ name: "waiting" });
    try {
      const result = await clip.finish(undefined, known.map(entry => entry.class!));
      if (stale()) return;
      const best = result.with_hands >= MIN_HAND_INSTANTS ? result.models[0]?.app?.[0]?.label : undefined;
      const match = known.find(entry => entry.class === best);
      if (match) onGuess(match.id);
      else onNote("A câmera não viu as mãos por tempo suficiente. Fique de frente, com os ombros e as mãos na imagem, e grave de novo.");
    } catch (error) {
      if (!stale()) onNote(error instanceof Error ? error.message : "Não foi possível analisar a gravação.");
    } finally {
      if (!stale()) setPhase({ name: "idle" });
    }
  }

  if (!connected) {
    return <p className="m-0 rounded-2xl bg-[#f5f8fc] border-2 border-dashed border-[#9cb1cd] px-4 py-3 text-sm text-slate-600">
      A câmera ainda não está pronta. Por enquanto, responda tocando na figura.</p>;
  }
  const framing = cameraOn && !busy && clip.live && !clip.live.body;
  return (
    <div className="flex flex-col gap-2">
      <div className="relative w-full aspect-[4/3] rounded-2xl overflow-hidden bg-deep grid place-items-center">
        {cameraOn ? <SignCamera fps={enabled || busy ? FPS : 0} onFrame={clip.sendFrame} />
          : <p className="m-0 px-4 text-center text-white font-head">Câmera desligada</p>}
        {phase.name === "countdown" && (
          <span key={phase.left} className="pop absolute top-3 right-3 w-20 h-20 rounded-full bg-white/95 grid place-items-center font-head font-bold text-5xl text-brand" role="status">{phase.left}</span>
        )}
        {phase.name === "recording" && <span className="absolute top-3 right-3 w-16 h-16 rounded-full bg-[#c8503f] grid place-items-center breathe" role="status" aria-label="Gravando"><span className="w-6 h-6 rounded-full bg-white" /></span>}
        {phase.name === "waiting" && <span className="absolute inset-0 bg-deep/45" role="status" aria-label="Analisando o sinal" />}
        {framing && <span className="absolute bottom-3 inset-x-0 mx-auto w-fit max-w-[90%] rounded-2xl bg-white/95 px-3 py-1.5 font-head text-deep text-center text-sm" role="status">Afastem-se até os dois ombros aparecerem</span>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={record} disabled={!enabled || busy || !cameraOn || known.length < 2 || clip.warming}
          className="flex-1 min-w-[12rem] rounded-full bg-brand text-white font-head text-lg h-12 px-5 disabled:opacity-50">
          {phase.name === "countdown" ? "Preparar…" : phase.name === "recording" ? "Gravando o sinal…" : phase.name === "waiting" ? "O robô está olhando…" : "Responder em Libras"}
        </button>
        <button type="button" onClick={() => setCameraOn(on => !on)} aria-pressed={cameraOn}
          className="rounded-full border-2 border-[#9cb1cd] bg-white text-brand font-head text-sm h-12 px-4">{cameraOn ? "Desligar câmera" : "Ligar câmera"}</button>
      </div>
    </div>
  );
}
