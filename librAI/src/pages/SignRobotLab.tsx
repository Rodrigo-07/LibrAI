import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { SignRobot, SignMotion } from "@/components/mascot/SignRobot";
import { signById } from "@/components/coach/labels";
import { ArrowLeftIcon, BarButton } from "@/components/flow/ui";
import { RoundButton } from "@/components/flow/SignMedia";
import { api, BankPhrase, HAS_SIGN_SERVER as HAS_SERVER, PhraseBankStatus } from "@/services/api";

// Protótipo: o robô repete o sinal do vídeo de referência. Os pontos das mãos vêm de
// testeMP/temporal/export_robot_signs.py e ficam em public/robo-sinais. O robô acompanha
// o instante do vídeo; sem vídeo (sem internet), repete o sinal no próprio ritmo.
// Abre em #robo-sinais e não aparece no fluxo da criança.

interface Entry { id: string; label: string; seconds: number }
// Frases contínuas convertidas do SignVerse-2M por testeMP/temporal/convert_signverse.py. Ficam
// fora do Git, então a seção só aparece em quem gerou os arquivos em public/robo-frases.
// Com a API local ligada e o banco completo montado (build_phrase_bank.py), a busca procura
// nas legendas de todas as frases e o robô repete a escolhida.
interface PhraseEntry { id: string; text: string; seconds: number; timing: "manual" | "uniforme" }
const DATA = `${import.meta.env.BASE_URL}robo-sinais/`;
const PHRASES = `${import.meta.env.BASE_URL}robo-frases/`;

export default function SignRobotLab({ onBack }: { onBack: () => void }) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [phrases, setPhrases] = useState<PhraseEntry[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [motion, setMotion] = useState<SignMotion | null>(null);
  const [problem, setProblem] = useState("");
  const [playing, setPlaying] = useState(true);
  const [slow, setSlow] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [moment, setMoment] = useState(0);
  const [bank, setBank] = useState<PhraseBankStatus | null>(null);
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<BankPhrase[] | null>(null);
  const [searching, setSearching] = useState(false);
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    fetch(`${DATA}index.json`).then(response => response.json()).then((list: Entry[]) => {
      setEntries(list);
      setSelected(current => current ?? list[0]?.id ?? null);
    }).catch(() => setProblem("Não foi possível carregar a lista de sinais do robô."));
  }, []);

  useEffect(() => {
    fetch(`${PHRASES}index.json`).then(response => response.json())
      .then((list: PhraseEntry[]) => { if (Array.isArray(list)) setPhrases(list); })
      .catch(() => undefined);      // sem os arquivos locais, a seção não aparece
  }, []);

  useEffect(() => {
    if (!HAS_SERVER) return;
    api.phraseStatus().then(setBank).catch(() => undefined);      // sem a API local, a busca não aparece
  }, []);

  const fromBank = found?.find(entry => entry.id === selected);
  const phrase = fromBank ?? phrases.find(entry => entry.id === selected);
  const remote = Boolean(fromBank);

  async function search(event: FormEvent) {
    event.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    try {
      setFound(await api.phraseSearch(query.trim(), 18));
      setProblem("");
    } catch {
      setProblem("Não foi possível buscar no banco de frases.");
    } finally {
      setSearching(false);
    }
  }

  useEffect(() => {
    if (!selected) return;
    let alive = true;
    setMotion(null);
    setVideoReady(false);
    setVideoFailed(false);
    setMoment(0);
    (remote ? api.phraseMotion(selected) : fetch(`${phrase ? PHRASES : DATA}${selected}.json`).then(response => response.json()))
      .then((data: SignMotion) => { if (alive) { setMotion(data); setProblem(""); } })
      .catch(() => { if (alive) setProblem("Não foi possível carregar o movimento deste sinal."); });
    return () => { alive = false; };
    // phrase só importa por existir ou não: a busca seguinte não deve recarregar o movimento.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, Boolean(phrase), remote]);

  const sign = selected && !phrase ? signById(selected) : undefined;
  const source = sign && sign.media.type === "video" ? sign.media.clips[0].src : undefined;
  const synced = Boolean(source) && videoReady && !videoFailed;

  useEffect(() => {
    const element = video.current;
    if (!element || !synced) return;
    element.playbackRate = slow ? 0.5 : 1;
    if (playing) element.play().catch(() => setPlaying(false)); else element.pause();
  }, [playing, slow, synced, source]);

  // O robô lê o instante do vídeo a cada quadro desenhado.
  const clock = useCallback(() => (synced && video.current ? video.current.currentTime : null), [synced]);
  const length = motion ? motion.frames.length / motion.fps : 0;

  function seek(value: number) {
    setMoment(value);
    setPlaying(false);
    if (video.current && motion) video.current.currentTime = motion.start + value;
  }

  return (
    <div className="min-h-screen bg-paper">
      <header className="border-b border-[#dadfea] bg-white">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center gap-3">
          <BarButton label="Voltar para as trilhas" onClick={onBack}><ArrowLeftIcon /></BarButton>
          <div className="min-w-[14rem] flex-1">
            <h1 className="font-head text-2xl md:text-3xl m-0 leading-tight">O robô faz o sinal</h1>
            <p className="m-0 text-sm text-slate-600">Protótipo: as mãos do robô seguem os pontos da mão da pessoa no vídeo.</p>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-5 flex flex-col gap-4">
        <nav aria-label="Sinais" className="flex flex-wrap gap-2">
          {entries.map(entry => (
            <button key={entry.id} type="button" onClick={() => { setSelected(entry.id); setPlaying(true); }} aria-pressed={entry.id === selected}
              className={`rounded-full border-2 px-4 h-11 font-head ${entry.id === selected ? "bg-sun border-gold text-deep" : "bg-white border-[#9cb1cd] text-slate-600 hover:border-brand"}`}>
              {entry.label}
            </button>
          ))}
        </nav>

        {phrases.length > 0 && (
          <section aria-labelledby="phrases-title" className="flex flex-col gap-2">
            <h2 id="phrases-title" className="m-0 font-head text-lg">Frases reais em Libras (amostra local do SignVerse-2M)</h2>
            <p className="m-0 text-sm text-slate-600">Trechos de vídeos públicos sinalizados por pessoas, com a legenda em português. Os pontos são 2D, sem profundidade.
              Nos trechos marcados com ≈, a legenda foi dividida por igual e pode não coincidir com os sinais.</p>
            <nav aria-label="Frases" className="flex flex-wrap gap-2">
              {phrases.map(entry => (
                <button key={entry.id} type="button" onClick={() => { setSelected(entry.id); setPlaying(true); }} aria-pressed={entry.id === selected} title={entry.text}
                  className={`rounded-full border-2 px-4 h-11 max-w-[19rem] truncate ${entry.id === selected ? "bg-sun border-gold text-deep" : "bg-white border-[#9cb1cd] text-slate-600 hover:border-brand"}`}>
                  {entry.timing === "uniforme" ? "≈ " : ""}{entry.text}
                </button>
              ))}
            </nav>
          </section>
        )}

        {bank?.available && (
          <section aria-labelledby="bank-title" className="rounded-3xl bg-white border-2 border-[#dadfea] p-3 flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <h2 id="bank-title" className="m-0 font-head text-lg flex-1 min-w-[14rem]">Buscar no banco de frases reais</h2>
              <a href="#conversa-frases" className="rounded-full bg-brand text-white font-head px-4 h-10 inline-flex items-center no-underline">💬 Conversar com frases reais</a>
            </div>
            <p className="m-0 text-sm text-slate-600">
              {bank.phrases.toLocaleString("pt-BR")} frases de {bank.videos.toLocaleString("pt-BR")} vídeos em Libras do SignVerse-2M (cerca de {bank.hours.toLocaleString("pt-BR")} h).
              Escrevam uma palavra ou frase; a busca procura nas legendas e o robô repete o trecho escolhido.
            </p>
            <form onSubmit={search} className="flex gap-2">
              <label htmlFor="bank-query" className="sr-only">Palavra ou frase para buscar</label>
              <input id="bank-query" value={query} onChange={event => setQuery(event.target.value)} maxLength={300} autoComplete="off" placeholder="Por exemplo: bom dia"
                className="flex-1 min-w-0 rounded-full border-2 border-[#9cb1cd] bg-white px-4 h-11 focus:border-brand focus:outline-none" />
              <button type="submit" disabled={searching || !query.trim()} className="rounded-full border-2 border-brand bg-white text-brand font-head px-5 h-11 disabled:opacity-50">Buscar</button>
            </form>
            {found && found.length === 0 && <p className="m-0 text-slate-700" role="status">Nenhuma frase do banco tem essas palavras.</p>}
            {found && found.length > 0 && (
              <nav aria-label="Frases encontradas" className="flex flex-wrap gap-2">
                {found.map(entry => (
                  <button key={entry.id} type="button" onClick={() => { setSelected(entry.id); setPlaying(true); }} aria-pressed={entry.id === selected} title={entry.text}
                    className={`rounded-full border-2 px-4 h-11 max-w-[19rem] truncate ${entry.id === selected ? "bg-sun border-gold text-deep" : "bg-white border-[#9cb1cd] text-slate-600 hover:border-brand"}`}>
                    {entry.timing === "uniforme" ? "≈ " : ""}{entry.text}
                  </button>
                ))}
              </nav>
            )}
          </section>
        )}

        {problem && <p role="alert" className="m-0 rounded-2xl border-2 border-[#d9857a] bg-[#fde8e4] text-[#8f2a1c] px-4 py-3">{problem}</p>}

        <div className="grid md:grid-cols-2 gap-4 items-stretch">
          <section className="rounded-3xl bg-white border-2 border-[#dadfea] p-3 flex flex-col gap-2 min-w-0" aria-labelledby="video-title">
            <h2 id="video-title" className="m-0 font-head text-base text-slate-600">{phrase ? "Legenda do trecho" : "Pessoa no vídeo"}</h2>
            <div className="relative w-full aspect-[4/3] rounded-2xl overflow-hidden bg-black grid place-items-center">
              {source && !videoFailed ? (
                <video key={source} ref={video} src={source} muted loop playsInline preload="auto" aria-label={`Vídeo do sinal ${sign?.label ?? ""}`}
                  onLoadedData={() => setVideoReady(true)} onError={() => setVideoFailed(true)}
                  onTimeUpdate={event => { if (motion) setMoment(Math.min(Math.max(event.currentTarget.currentTime - motion.start, 0), length)); }}
                  className="w-full h-full object-contain" />
              ) : (
                <p className="m-0 px-4 text-center text-white font-head">{phrase ? `“${phrase.text}”` : "Vídeo indisponível. O robô repete o sinal no próprio ritmo."}</p>
              )}
            </div>
            <p className="m-0 text-xs text-slate-500">{phrase ? "Pontos e legenda: SignVerse-2M (CC BY-NC 4.0). O vídeo original não faz parte do conjunto." : "Vídeo: V-LIBRASIL (UFPE)"}</p>
          </section>

          <section className="rounded-3xl bg-white border-2 border-brand p-3 flex flex-col gap-2 min-w-0" aria-labelledby="robot-title">
            <h2 id="robot-title" className="m-0 font-head text-base text-slate-600">Robô</h2>
            <div className="relative w-full aspect-[4/3] rounded-2xl overflow-hidden bg-[#122448]">
              <SignRobot motion={motion} clock={clock} speed={playing ? (slow ? 0.5 : 1) : 0} className="absolute inset-0 w-full h-full"
                label={phrase ? `Robô repetindo a frase: ${phrase.text}` : sign ? `Robô repetindo o sinal ${sign.label}` : undefined} />
            </div>
            <p className="m-0 text-xs text-slate-500">A parte laranja é a palma da mão; as pontas dos dedos também são laranja.</p>
          </section>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <RoundButton label={playing ? "Pausar" : "Tocar"} pressed={playing} onClick={() => setPlaying(on => !on)}>{playing ? "⏸" : "▶"}</RoundButton>
          <RoundButton label="Câmera lenta" pressed={slow} onClick={() => { setSlow(on => !on); setPlaying(true); }}>🐢</RoundButton>
          {synced && (
            <input type="range" min={0} max={length || 1} step={0.01} value={Math.min(moment, length)} onChange={event => seek(Number(event.target.value))}
              aria-label="Momento do sinal" className="flex-1 min-w-[10rem] accent-[#1d458d]" />
          )}
        </div>

        <p className="m-0 text-sm text-slate-600 max-w-3xl">
          O robô repete o lugar, o movimento e a forma das mãos medidos no vídeo. A expressão do rosto, que também faz parte da Libras,
          ele ainda não reproduz, e a profundidade das mãos é estimada. O vídeo com a pessoa continua sendo a referência do sinal.
        </p>
      </main>
    </div>
  );
}
