import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { SignRobot, SignMotion } from "@/components/mascot/SignRobot";
import { ArrowLeftIcon, BarButton, RestartIcon } from "@/components/flow/ui";
import { RoundButton } from "@/components/flow/SignMedia";
import { useReducedMotion } from "@/components/flow/useReducedMotion";
import { api, BankPhrase, getToken, HAS_SERVER, PhraseBankStatus, PhraseReply, PhraseTurn } from "@/services/api";
import { REST } from "@/domain/conversa/phrase";

// Conversa em que o robô responde com frases inteiras de Libras. A pessoa escreve em português;
// o servidor procura no banco de frases reais (SignVerse-2M, montado por
// testeMP/temporal/build_phrase_bank.py) a que melhor responde e o robô repete os pontos das mãos
// daquele trecho. Com a conta aberta, o modelo de linguagem escolhe a frase; sem conta, vale a mais
// parecida com o que foi escrito. Tela de experimento para o adulto: abre em #conversa-frases.

type Entry = { who: "robo"; reply: PhraseReply } | { who: "pessoa"; text: string };
type Stage = "loading" | "turn" | "answer" | "thinking";

const OPENING = "Oi, tudo bem?";
const FIRST = ["Oi, tudo bem?", "Qual é o seu nome?", "Eu estou aprendendo Libras.", "Do que você gosta?"];
const REPLY_TIMEOUT = 25000;
const SLOW = 0.6;
const timeout = <T,>(promise: Promise<T>, ms: number) =>
  Promise.race([promise, new Promise<never>((_, reject) => setTimeout(() => reject(new Error("tempo esgotado")), ms))]);

function toHistory(log: Entry[]): PhraseTurn[] {
  return log.flatMap((entry): PhraseTurn[] => {
    if (entry.who === "pessoa") return [{ who: "pessoa", text: entry.text }];
    return entry.reply.phrase ? [{ who: "robo", text: entry.reply.phrase.text, id: entry.reply.phrase.id }] : [];
  });
}

export default function PhraseChatPage({ onBack }: { onBack: () => void }) {
  const reduced = useReducedMotion();
  const [bank, setBank] = useState<PhraseBankStatus | null>(null);
  const [problem, setProblem] = useState("");
  const [log, setLog] = useState<Entry[]>([]);
  const [stage, setStage] = useState<Stage>("loading");
  const [motion, setMotion] = useState<SignMotion | null>(null);
  const [moving, setMoving] = useState(false);
  const [slow, setSlow] = useState(false);
  const [text, setText] = useState("");
  const timeline = useRef({ started: Infinity, rate: 1 });
  const run = useRef(0);
  const list = useRef<HTMLOListElement>(null);

  const last = [...log].reverse().find(entry => entry.who === "robo");
  const reply = last?.who === "robo" ? last.reply : null;
  const seconds = motion ? motion.frames.length / motion.fps : 0;
  const withAi = Boolean(getToken());

  // O robô lê este relógio a cada quadro; parado no fim, as mãos ficam abaixadas.
  const clock = useCallback(() => {
    const { started, rate } = timeline.current;
    return motion ? Math.min(Math.max(0, (performance.now() - started) / 1000 * rate), seconds) : 0;
  }, [motion, seconds]);

  const start = useCallback((rate: number) => {
    timeline.current = { started: performance.now(), rate };
    setMoving(true);
  }, []);

  const say = useCallback(async (next: PhraseReply, id: number) => {
    setLog(list => [...list, { who: "robo", reply: next }]);
    if (!next.phrase) { setStage("answer"); return; }
    setStage("turn");
    try {
      const loaded = await api.phraseMotion(next.phrase.id);
      if (run.current !== id) return;
      timeline.current = { started: Infinity, rate: 1 };
      setMotion(loaded);
      // Com movimento reduzido, a frase só toca quando a pessoa pede.
      if (reduced) { setMoving(false); setStage("answer"); } else start(slow ? SLOW : 1);
    } catch {
      if (run.current === id) { setProblem("Não foi possível carregar o movimento desta frase."); setStage("answer"); }
    }
  }, [reduced, slow, start]);

  const begin = useCallback(async () => {
    const id = ++run.current;
    setLog([]);
    setProblem("");
    setMotion(null);
    setMoving(false);
    setStage("thinking");
    try {
      // O robô abre com o cumprimento mais curto que o banco tiver.
      const greetings = await api.phraseSearch(OPENING, 12);
      const first = [...greetings].sort((a, b) => a.text.length - b.text.length).find(entry => /^(oi|olá)/i.test(entry.text)) ?? greetings[0];
      if (run.current !== id) return;
      if (first) say({ phrase: first, intent: OPENING, close: false, replies: FIRST, source: "regras" }, id);
      else setStage("answer");
    } catch {
      if (run.current === id) { setProblem("Não foi possível falar com o servidor da LibrAI."); setStage("answer"); }
    }
  }, [say]);

  useEffect(() => {
    if (!HAS_SERVER) return;
    let alive = true;
    api.phraseStatus().then(status => {
      if (!alive) return;
      setBank(status);
      if (status.available) begin(); else setStage("answer");
    }).catch(() => { if (alive) { setProblem("Não foi possível falar com o servidor da LibrAI. Confira se ele está ligado."); setStage("answer"); } });
    return () => { alive = false; run.current++; };
    // A conversa começa uma vez, ao abrir a tela.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // No fim da frase, a vez passa para a pessoa.
  useEffect(() => {
    if (!moving || !motion) return;
    const timer = setInterval(() => {
      if (clock() >= seconds) {
        setMoving(false);
        setStage(current => (current === "turn" ? "answer" : current));
      }
    }, 80);
    return () => clearInterval(timer);
  }, [moving, motion, clock, seconds]);

  // Só a lista rola até a última fala; a página fica onde está, com o robô à vista.
  useEffect(() => { if (list.current) list.current.scrollTop = list.current.scrollHeight; }, [log]);

  async function send(message: string) {
    const said = message.trim().slice(0, 300);
    if (!said || stage === "thinking" || stage === "loading" || !bank?.available) return;
    const id = ++run.current;
    const next: Entry[] = [...log, { who: "pessoa", text: said }];
    setLog(next);
    setText("");
    setProblem("");
    timeline.current = { started: 0, rate: 1 };      // encerra a frase em andamento: mãos abaixadas
    setMoving(false);
    setStage("thinking");
    try {
      const answer = await timeout(api.phraseChat(toHistory(next).slice(-20)), REPLY_TIMEOUT);
      if (run.current === id) say(answer, id);
    } catch {
      if (run.current === id) { setProblem("O robô não conseguiu responder agora. Tentem de novo."); setStage("answer"); }
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    send(text);
  }

  const busy = stage === "thinking" || stage === "loading";
  const status = stage === "loading" ? "Abrindo o banco de frases…"
    : stage === "thinking" ? "O robô está procurando uma frase…"
    : moving ? "O robô está sinalizando"
    : "Sua vez de escrever";
  const suggestions = reply?.replies.length ? reply.replies : FIRST;

  return (
    <div className="min-h-screen bg-paper">
      <header className="border-b border-[#dadfea] bg-white">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center gap-3">
          <BarButton label="Voltar" onClick={onBack}><ArrowLeftIcon /></BarButton>
          <div className="min-w-[14rem] flex-1">
            <h1 className="font-head text-2xl md:text-3xl m-0 leading-tight">Conversar com frases reais</h1>
            <p className="m-0 text-sm text-slate-600">Escrevam em português. O robô responde com uma frase inteira de Libras, sinalizada por uma pessoa em um vídeo público.</p>
          </div>
          <BarButton label="Recomeçar a conversa" onClick={() => { if (bank?.available) begin(); }}><RestartIcon /></BarButton>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-5 flex flex-col gap-4">
        {!HAS_SERVER && (
          <p className="m-0 rounded-2xl border-2 border-[#9cb1cd] bg-white px-4 py-3">Esta conversa usa o servidor local da LibrAI e o banco de frases montado no computador. Ela não está disponível na versão publicada.</p>
        )}
        {problem && <p role="alert" className="m-0 rounded-2xl border-2 border-[#d9857a] bg-[#fde8e4] text-[#8f2a1c] px-4 py-3">{problem}</p>}
        {bank && !bank.available && (
          <p className="m-0 rounded-2xl border-2 border-[#9cb1cd] bg-white px-4 py-3">
            O banco de frases ainda não foi montado neste computador. Rodem <code>build_phrase_bank.py</code> em <code>testeMP/temporal</code>; as instruções estão no README dessa pasta.
          </p>
        )}

        {HAS_SERVER && (
          <div className="grid md:grid-cols-[1.15fr_1fr] gap-4 items-start">
            <section className="rounded-3xl bg-white border-2 border-brand p-3 flex flex-col gap-3 min-w-0" aria-labelledby="robot-says">
              <h2 id="robot-says" className="sr-only">O que o robô sinaliza</h2>
              <div className="relative w-full aspect-[4/3] rounded-2xl overflow-hidden bg-[#122448]">
                <SignRobot motion={motion ?? REST} clock={clock} mood={stage === "thinking" ? "think" : "idle"} className="absolute inset-0 w-full h-full"
                  label={reply?.phrase ? `Robô sinalizando a frase: ${reply.phrase.text}` : "Robô"} />
                <span role="status" className={`absolute top-3 left-3 rounded-full px-3 py-1 font-head text-sm ${stage === "answer" && !moving ? "bg-sun text-deep" : "bg-white/95 text-deep"}`}>{status}</span>
              </div>

              {reply?.phrase && (
                <div className="flex flex-col gap-1.5">
                  <p className="m-0 text-xs text-slate-500">Legenda do trecho que o robô sinaliza</p>
                  <p className="m-0 font-head text-xl leading-snug text-deep">“{reply.phrase.text}”</p>
                  {reply.source === "gemini" && reply.intent && (
                    <p className="m-0 text-slate-700">O robô queria dizer: <em>{reply.intent}</em></p>
                  )}
                  {reply.phrase.timing === "uniforme" && (
                    <p className="m-0 text-xs text-slate-500">≈ Neste vídeo a legenda foi dividida por igual e pode não coincidir com os sinais.</p>
                  )}
                </div>
              )}
              {reply && !reply.phrase && (
                <p className="m-0 text-slate-700" role="status">O robô não encontrou no banco uma frase para responder. Tentem dizer de outro jeito.</p>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <RoundButton label="Ver o robô sinalizar de novo" onClick={() => { if (motion) start(slow ? SLOW : 1); }}>↻</RoundButton>
                <RoundButton label="Devagar" pressed={slow} onClick={() => { const next = !slow; setSlow(next); if (motion) start(next ? SLOW : 1); }}>🐢</RoundButton>
                <span className="flex-1" />
                {reply?.phrase && reply.source === "gemini" && reply.close && (
                  <span className="rounded-full bg-[#fff6dc] border border-gold px-3 py-1 text-xs text-deep">Frase mais próxima que o banco tem</span>
                )}
                {reply?.phrase && log.length > 1 && (
                  <span className="rounded-full bg-[#eef3fa] px-3 py-1 text-xs text-slate-600">{reply.source === "gemini" ? "Frase escolhida pela IA" : "Frase mais parecida com a sua"}</span>
                )}
              </div>
            </section>

            <section className="rounded-3xl bg-white border-2 border-[#dadfea] p-3 flex flex-col gap-3 min-w-0" aria-labelledby="your-turn">
              <h2 id="your-turn" className="m-0 font-head text-xl">Sua fala</h2>
              <form onSubmit={submit} className="flex gap-2">
                <label htmlFor="phrase-chat-text" className="sr-only">Escreva para o robô</label>
                <input id="phrase-chat-text" value={text} onChange={event => setText(event.target.value)} maxLength={300} autoComplete="off"
                  placeholder="Escreva para o robô" disabled={!bank?.available}
                  className="flex-1 min-w-0 rounded-full border-2 border-[#9cb1cd] bg-white px-4 h-12 focus:border-brand focus:outline-none" />
                <button type="submit" disabled={busy || !text.trim() || !bank?.available} className="rounded-full bg-brand text-white font-head px-5 h-12 disabled:opacity-50">Enviar</button>
              </form>

              <div className="flex flex-wrap gap-2" aria-label="Sugestões de fala">
                {suggestions.map(suggestion => (
                  <button key={suggestion} type="button" disabled={busy || !bank?.available} onClick={() => send(suggestion)}
                    className="rounded-full border-2 border-[#9cb1cd] bg-white text-brand px-4 min-h-10 py-1 text-left disabled:opacity-50 hover:border-brand">{suggestion}</button>
                ))}
              </div>

              <p className="m-0 text-xs text-slate-500">
                {withAi
                  ? "Com a conta aberta, o que vocês escrevem aqui é enviado ao Gemini para escolher a resposta. Não escrevam nomes nem dados pessoais."
                  : "Sem a conta da família aberta, o robô mostra a frase mais parecida com o que foi escrito. Com a conta, uma IA escolhe a resposta."}
              </p>

              {log.length > 0 && (
                <ol ref={list} aria-label="Conversa até agora" className="m-0 p-0 list-none flex flex-col gap-2 max-h-72 overflow-y-auto">
                  {log.map((entry, index) => (
                    <li key={index} className={`rounded-2xl px-3 py-2 max-w-[92%] ${entry.who === "pessoa" ? "self-end bg-brand text-white" : "self-start bg-[#eef3fa] text-deep"}`}>
                      <span className="sr-only">{entry.who === "pessoa" ? "Vocês: " : "Robô: "}</span>
                      {entry.who === "pessoa" ? entry.text : entry.reply.phrase ? `🤟 ${entry.reply.phrase.text}` : "(sem frase no banco)"}
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>
        )}

        <p className="m-0 text-sm text-slate-600 max-w-3xl">
          {bank?.available && <>O banco deste computador tem {bank.phrases.toLocaleString("pt-BR")} frases de {bank.videos.toLocaleString("pt-BR")} vídeos (cerca de {bank.hours.toLocaleString("pt-BR")} h). </>}
          As frases são trechos de vídeos públicos feitos para adultos (aulas, palestras, vlogs), reunidos no conjunto SignVerse-2M (CC BY-NC 4.0), e a legenda é a do próprio vídeo.
          O robô repete os pontos das mãos em 2D, sem profundidade e sem a expressão do rosto, que também faz parte da Libras. É um experimento para o adulto e ainda precisa da avaliação de pessoas surdas.
        </p>
      </main>
    </div>
  );
}
