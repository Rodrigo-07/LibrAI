import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Sign, trails } from "@/domain/routine/trails";
import { api, ApiError, HAS_SERVER, HAS_SIGN_SERVER, Summary, TutorMessage } from "@/services/api";
import { useSession } from "@/domain/account/session";
import { markReviewed } from "@/domain/routine/progress";
import { SignCard, useSignClip } from "@/hooks/useSignClip";
import { SignMedia } from "@/components/flow/SignMedia";
import { SignThumb } from "@/components/flow/SignBits";
import { ScenePanel } from "@/components/flow/TrailEnd";
import { hasScene } from "@/components/flow/scenes/Scenes";
import { ArrowLeftIcon, BarButton } from "@/components/flow/ui";
import { canCoach, CoachPractice } from "@/components/coach/CoachPractice";
import { pretty, signById, trailOf } from "@/components/coach/labels";
import { dictionaryOf, extraTrailOf } from "@/domain/routine/dictionary";
import { Mascot3D, Mood } from "@/components/mascot/Mascot3D";

// Espaço do adulto, em duas partes bem separadas:
// - Dicionário: achar um sinal das rotinas em segundos, ver o vídeo, entender como se faz
//   e, com o servidor de sinais, treinar com a câmera.
// - Pergunte ao tutor: conversa escrita, em português, sobre situações da casa; o tutor
//   indica sinais do dicionário.
// startSign: sinal que a missão da família pediu para treinar; o dicionário já abre nele.
export type ParentsTab = "dicionario" | "tutor";

const plain = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const ROUTINES = trails.filter(trail => trail.group === "rotina");
const ALL = ROUTINES.flatMap(dictionaryOf);
const routineOf = (sign: Sign) => trailOf(sign) ?? extraTrailOf(sign);

export function ParentsPage({ onBack, onOpenAccount, startSign, startTab = "dicionario" }: {
  onBack: () => void; onOpenAccount?: () => void; startSign?: string; startTab?: ParentsTab;
}) {
  const session = useSession();
  const clip = useSignClip();
  const [tab, setTab] = useState<ParentsTab>(HAS_SERVER ? startTab : "dicionario");
  const [open, setOpen] = useState<{ sign: Sign; train: boolean } | null>(() => {
    const sign = startSign ? signById(startSign) : undefined;
    return sign ? {sign, train: true} : null;
  });
  const [mine, setMine] = useState<Summary | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (session.status !== "ready") { setMine(null); return; }
    api.mySummary().then(setMine).catch(() => {});
  }, [session.status, version]);

  const show = (sign: Sign, train = false) => setOpen({sign, train});
  const tabs: [ParentsTab, string][] = [["dicionario", "Dicionário"], ["tutor", "Pergunte ao tutor"]];

  return (
    <div className="min-h-screen bg-paper">
      <header className="bg-white border-b border-[#dadfea]">
        <div className="max-w-6xl mx-auto px-4 pt-3 flex flex-wrap items-center gap-3">
          <BarButton label="Voltar para a família" onClick={onBack}><ArrowLeftIcon /></BarButton>
          <div className="flex-1 min-w-[12rem]">
            <p className="m-0 text-xs font-semibold tracking-wide text-slate-500">ESPAÇO DO ADULTO</p>
            <h1 className="font-head text-2xl md:text-3xl m-0 leading-tight">{tab === "dicionario" ? "Dicionário de Libras da família" : "Pergunte ao tutor"}</h1>
          </div>
          {session.status === "guest" && onOpenAccount && (
            <button type="button" onClick={onOpenAccount} className="rounded-full border-2 border-[#9cb1cd] bg-white px-4 h-11 font-head text-brand">Entrar</button>
          )}
        </div>
        {HAS_SERVER && (
          <nav aria-label="Partes do espaço do adulto" className="max-w-6xl mx-auto px-4 mt-3 flex gap-1">
            {tabs.map(([id, name]) => (
              <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}
                className={`flex items-center gap-2 rounded-t-2xl px-5 h-12 font-head text-base md:text-lg border-b-4 transition
                  ${tab === id ? "border-brand text-brand bg-sky/60" : "border-transparent text-slate-500 hover:text-deep"}`}>
                {name}
              </button>
            ))}
          </nav>
        )}
      </header>

      <main className="max-w-6xl mx-auto px-4 py-5">
        {tab === "dicionario"
          ? <Dictionary summary={mine} onOpen={show} />
          : <Tutor onOpen={show} onOpenAccount={onOpenAccount} />}
      </main>

      {open && (
        <SignDetail key={open.sign.id} sign={open.sign} startTraining={open.train} clip={clip} summary={mine}
          onTrained={() => setVersion(n => n + 1)} onClose={() => setOpen(null)} />
      )}
    </div>
  );
}

// Dicionário: busca, filtro por rotina e um cartão por sinal, com a cena e a palavra.
function Dictionary({ summary, onOpen }: { summary: Summary | null; onOpen: (sign: Sign) => void }) {
  const [query, setQuery] = useState("");
  const [routine, setRoutine] = useState<string | null>(null);

  const shown = useMemo(() => {
    const words = plain(query).split(/\s+/).filter(Boolean);
    return ALL.filter(item => {
      if (routine && routineOf(item)?.id !== routine) return false;
      const text = plain(`${item.label} ${item.word} ${routineOf(item)?.name ?? ""}`);
      return words.every(word => text.includes(word));
    });
  }, [query, routine]);

  return (
    <div className="flex flex-col gap-4">
      <label className="relative block">
        <span className="sr-only">Procurar um sinal</span>
        <svg viewBox="0 0 24 24" className="absolute left-4 top-1/2 -translate-y-1/2 w-6 h-6 text-slate-400" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>
        <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Procure: água, dormir, dor…"
          className="w-full rounded-full border-2 border-[#c6d7ea] bg-white pl-12 pr-4 h-14 text-lg shadow-[0_3px_0_#dde5f0] focus:border-brand outline-none" />
      </label>

      <div role="group" aria-label="Filtrar por rotina" className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
        {[null, ...ROUTINES.map(trail => trail.id)].map(id => {
          const trail = id ? ROUTINES.find(item => item.id === id) : undefined;
          const active = routine === id;
          return (
            <button key={id ?? "todas"} type="button" aria-pressed={active} onClick={() => setRoutine(id)}
              className={`shrink-0 flex items-center gap-1.5 rounded-full border-2 px-4 h-10 font-head text-sm transition
                ${active ? "bg-brand border-brand text-white" : "bg-white border-[#c6d7ea] text-deep hover:border-brand"}`}>
              {trail?.name ?? "Todos os sinais"}
            </button>
          );
        })}
      </div>

      <p className="m-0 text-sm text-slate-600" role="status">
        {shown.length ? `${shown.length} ${shown.length === 1 ? "sinal" : "sinais"}. Toque em um para ver como se faz.` : "Nenhum sinal com esse nome nas rotinas. Tente outra palavra ou pergunte ao tutor."}
      </p>

      <ul className="m-0 p-0 list-none grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-4">
        {shown.map(item => {
          return (
            <li key={item.id}>
              <button type="button" onClick={() => onOpen(item)}
                className="group w-full h-full rounded-3xl bg-white border-2 border-[#dde5f0] p-2 text-left flex flex-col gap-2 transition hover:border-brand hover:-translate-y-0.5 hover:shadow-[0_6px_0_#dde5f0]">
                <span className="relative block rounded-2xl overflow-hidden">
                  <SignPicture sign={item} />
                  <span className="absolute bottom-2 right-2 w-10 h-10 rounded-full bg-white/95 grid place-items-center text-brand shadow group-hover:bg-sun transition" aria-hidden="true">▶</span>
                </span>
                <span className="px-1 pb-1 flex flex-col gap-0.5">
                  <strong className="font-head text-lg md:text-xl leading-tight text-deep">{pretty(item.label)}</strong>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// Janela do sinal: o vídeo grande, como se faz em linguagem simples e o treino com a câmera.
// Imagem do sinal no dicionário: a cena ilustrada, quando a palavra tem uma; senão um
// quadro do próprio vídeo, carregado só quando o cartão aparece na tela.
function SignPicture({ sign }: { sign: Sign }) {
  const box = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(false);
  const src = sign.media.type === "video" ? sign.media.clips[0]?.src : undefined;
  useEffect(() => {
    if (hasScene(sign.id) || !box.current) return;
    const watcher = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { setVisible(true); watcher.disconnect(); } }, {rootMargin: "200px"});
    watcher.observe(box.current);
    return () => watcher.disconnect();
  }, [sign.id]);
  if (hasScene(sign.id) || !src) return <ScenePanel sign={sign} />;
  return (
    <span ref={box} className="block w-full aspect-[4/3] bg-[#e9eef5]">
      {visible && <video src={`${src}#t=1.2`} muted playsInline preload="metadata" className="w-full h-full object-cover" aria-hidden="true" />}
    </span>
  );
}

function SignDetail({ sign, startTraining, clip, summary, onTrained, onClose }: {
  sign: Sign; startTraining: boolean; clip: ReturnType<typeof useSignClip>; summary: Summary | null; onTrained: () => void; onClose: () => void;
}) {
  const [training, setTraining] = useState(startTraining);
  const trail = routineOf(sign);
  const childTrail = trailOf(sign);
  const card = clip.cards[sign.id];
  const ready = canCoach(clip, sign);
  const stats = summary?.signs.find(item => item.sign_id === sign.id);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="sign-title"
      className="fixed inset-0 z-40 bg-deep/70 flex items-end sm:items-center justify-center sm:p-4" onClick={onClose}>
      <div className="relative bg-white w-full max-w-4xl max-h-[100svh] sm:max-h-[94svh] overflow-y-auto rounded-t-[2rem] sm:rounded-[2rem] p-4 md:p-6 flex flex-col gap-4"
        onClick={event => event.stopPropagation()}>
        <div className="flex items-start gap-3 pr-12">
          <span className="w-14 h-14 rounded-2xl overflow-hidden shrink-0 border-2 border-[#dde5f0]"><SignPicture sign={sign} /></span>
          <div className="min-w-0">
            {trail && <p className="m-0 flex items-center gap-1.5 text-sm text-slate-500"><span className="w-2.5 h-2.5 rounded-full" style={{background: trail.color}} aria-hidden="true" />{trail.name}</p>}
            <h2 id="sign-title" className="font-head text-3xl md:text-4xl m-0 leading-tight">{pretty(sign.label)}</h2>
          </div>
        </div>
        <button type="button" autoFocus onClick={onClose} aria-label="Fechar"
          className="absolute top-4 right-4 w-11 h-11 rounded-full border-2 border-[#9cb1cd] bg-white text-lg">✕</button>

        {training && ready ? (
          <section aria-label={`Treino de ${pretty(sign.label)}`} className="flex flex-col items-center gap-3">
            {/* Quando a câmera reconhece, o sinal entra como revisto na missão da família. */}
            <CoachPractice key={sign.id} sign={sign} clip={clip} audience="adult" onTip={onTrained}
              onPassed={() => { if (childTrail) markReviewed(childTrail.id, sign.id); onTrained(); }} />
            <button type="button" onClick={() => setTraining(false)} className="rounded-full border-2 border-[#9cb1cd] bg-white text-brand font-head px-5 h-11">Voltar ao vídeo</button>
          </section>
        ) : (
          <div className="grid gap-5 md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] items-start">
            <div className="min-w-0"><SignMedia sign={sign} size="panel" /></div>
            <div className="flex flex-col gap-3 min-w-0">
              <h3 className="m-0 font-head text-xl">Como se faz</h3>
              {card ? <SignSheet card={card} /> : (
                <p className="m-0 rounded-2xl bg-paper p-3 text-slate-700">Assista ao vídeo com calma e repita junto. Use o botão da tartaruga para ver mais devagar.</p>
              )}
              {stats && (
                <p className="m-0 text-sm text-slate-600">Você treinou este sinal {stats.attempts} {stats.attempts === 1 ? "vez" : "vezes"}; a câmera reconheceu {stats.passed}.</p>
              )}
              {ready ? (
                <button type="button" onClick={() => setTraining(true)}
                  className="rounded-full bg-brand text-white font-head text-lg px-6 h-12 shadow-[0_4px_0_#12295a] active:translate-y-0.5">
                  Treinar com a câmera
                </button>
              ) : HAS_SIGN_SERVER && (
                <p className="m-0 text-xs text-slate-500">O treino com a câmera aparece quando o servidor de sinais está ligado.</p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const FINGER_NAME: Record<string, string> = { thumb: "polegar", index: "indicador", middle: "médio", ring: "anelar", pinky: "mínimo" };

// Ficha do sinal, medida no vídeo de referência: o que observar antes de treinar.
function SignSheet({ card }: { card: SignCard }) {
  const rows: [string, string][] = [
    ["Mãos", card.hands === 2 ? "Use as duas mãos" : "Use uma mão"],
    ["Onde", pretty(card.zone)],
    ["Movimento", card.movement === "parado" ? "A mão fica quase parada" : pretty(`${card.movement}${card.repeated ? ", repetido" : ""}`)],
    ["Dedos", card.fingers.length === 5 ? "Mão aberta, todos esticados" : card.fingers.length ? `Esticados: ${card.fingers.map(finger => FINGER_NAME[finger] ?? finger).join(", ")}` : "Mão fechada"],
  ];
  return (
    <div className="flex flex-col gap-2">
      <ul className="m-0 p-0 list-none grid grid-cols-2 gap-2">
        {rows.map(([name, value]) => (
          <li key={name} className="rounded-2xl bg-paper p-3 flex flex-col gap-0.5">
            <span className="text-xs font-semibold text-slate-500">{name}</span>
            <span className="text-deep leading-snug">{value}</span>
          </li>
        ))}
      </ul>
      <p className="m-0 text-xs text-slate-500">Medido automaticamente no vídeo de referência.</p>
    </div>
  );
}

interface Line extends TutorMessage { signs?: string[]; practice?: string | null; source?: "gemini" | "regras" }

const STARTERS = [
  "Como peço para a criança escovar os dentes?",
  "Meu filho está com medo na hora de dormir. Que sinais uso?",
  "Como começar a usar Libras no jantar?",
  "Como pergunto onde está doendo?",
];

// Conversa com o tutor. Ele só indica sinais que existem na plataforma; os
// botões abrem o vídeo ou o treino do sinal citado.
function Tutor({ onOpen, onOpenAccount }: { onOpen: (sign: Sign, train?: boolean) => void; onOpenAccount?: () => void }) {
  const session = useSession();
  const [lines, setLines] = useState<Line[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const end = useRef<HTMLLIElement>(null);
  const mood: Mood = busy ? "think" : lines.length ? "idle" : "wave";

  async function ask(question: string) {
    const clean = question.trim();
    if (!clean || busy) return;
    const next: Line[] = [...lines, {role: "user", text: clean}];
    setLines(next);
    setText("");
    setBusy(true);
    setError("");
    try {
      const reply = await api.tutor(next.slice(-12).map(({role, text}) => ({role, text})));
      setLines([...next, {role: "bot", text: reply.text, signs: reply.signs, practice: reply.practice, source: reply.source}]);
      setTimeout(() => end.current?.scrollIntoView({behavior: "smooth", block: "nearest"}), 50);
    } catch (problem) {
      setError(problem instanceof ApiError ? problem.message : "O tutor não respondeu. Tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  const submit = (event: FormEvent) => { event.preventDefault(); ask(text); };
  const bubble = lines.length ? "Quer perguntar mais alguma coisa?" : "Oi! Me conte uma situação da sua casa e eu digo quais sinais usar.";

  return (
    <div className="grid gap-5 md:grid-cols-[15rem_minmax(0,1fr)] items-start">
      <aside className="flex md:flex-col items-center gap-3 md:sticky md:top-4">
        <Mascot3D mood={mood} className="w-28 h-32 md:w-52 md:h-56 shrink-0" label="Robô tutor" />
        <p className="m-0 relative rounded-3xl bg-white border-2 border-[#dde5f0] px-4 py-3 font-head text-deep leading-snug">{busy ? "Deixa eu pensar…" : bubble}</p>
      </aside>

      <section aria-label="Conversa com o tutor" className="rounded-[2rem] bg-white border-2 border-[#dde5f0] flex flex-col min-h-[26rem] overflow-hidden">
        <div className="px-4 md:px-5 py-3 border-b border-[#eef2f7] flex flex-wrap items-center gap-2 text-sm text-slate-600">
          <span className="rounded-full bg-[#e2f2e7] text-[#286640] px-3 py-1 font-semibold">Escrito, em português</span>
          Para tirar dúvidas do dia a dia. Para treinar sinais, use o dicionário.
        </div>

        {session.status !== "ready" ? (
          <div className="flex-1 grid place-items-center p-6 text-center">
            <div className="flex flex-col items-center gap-3 max-w-sm">
              <p className="m-0 text-deep">O tutor usa a conta da família, para lembrar o que vocês já aprenderam.</p>
              {onOpenAccount && (
                <button type="button" onClick={onOpenAccount} className="rounded-full bg-brand text-white font-head text-lg px-6 h-12 shadow-[0_4px_0_#12295a]">Entrar ou criar conta</button>
              )}
            </div>
          </div>
        ) : (
          <>
            <div className="flex-1 p-4 md:p-5 overflow-y-auto max-h-[60svh]">
              {lines.length === 0 ? (
                <div className="flex flex-col gap-3">
                  <p className="m-0 font-head text-deep">Comece com uma destas perguntas:</p>
                  <ul className="m-0 p-0 list-none grid gap-2 sm:grid-cols-2">
                    {STARTERS.map(item => (
                      <li key={item}>
                        <button type="button" onClick={() => ask(item)}
                          className="w-full h-full flex items-center gap-3 rounded-2xl border-2 border-[#dde5f0] bg-paper px-3 py-3 text-left text-deep hover:border-brand transition">
                          <span className="leading-snug">{item}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <ol className="m-0 p-0 list-none flex flex-col gap-3" aria-live="polite">
                  {lines.map((line, index) => (
                    <li key={index} ref={index === lines.length - 1 ? end : undefined}
                      className={`max-w-[88%] rounded-3xl px-4 py-3 leading-relaxed ${line.role === "user" ? "self-end bg-brand text-white rounded-br-md" : "self-start bg-paper text-deep rounded-bl-md"}`}>
                      <span className="sr-only">{line.role === "user" ? "Você: " : "Tutor: "}</span>
                      <span className="whitespace-pre-line">{line.text}</span>
                      {line.role === "bot" && (line.signs?.length || line.practice) ? (
                        <span className="mt-3 flex flex-col gap-2">
                          <span className="text-xs font-semibold text-slate-500">Sinais do dicionário</span>
                          <span className="flex flex-wrap gap-2">
                            {line.signs?.map(id => signById(id)).filter((item): item is Sign => Boolean(item)).map(item => (
                              <button key={item.id} type="button" onClick={() => onOpen(item)}
                                className="flex items-center gap-2 rounded-2xl bg-white border-2 border-[#c6d7ea] pl-1.5 pr-3 py-1 font-head text-deep hover:border-brand">
                                <SignThumb sign={item} className="w-9 h-9 text-base" />{pretty(item.label)}<span className="text-brand" aria-hidden="true">▶</span>
                              </button>
                            ))}
                            {line.practice && signById(line.practice) && (
                              <button type="button" onClick={() => onOpen(signById(line.practice!)!, true)}
                                className="rounded-2xl bg-sun border-2 border-gold px-3 py-1 font-head text-deep">Treinar {pretty(signById(line.practice)!.label)}</button>
                            )}
                          </span>
                        </span>
                      ) : null}
                    </li>
                  ))}
                  {busy && <li className="self-start rounded-3xl rounded-bl-md bg-paper px-4 py-3 text-slate-600" role="status">O tutor está escrevendo…</li>}
                </ol>
              )}
              {error && <p role="alert" className="m-0 mt-3 text-[#8f2a1c]">{error}</p>}
            </div>
            <form onSubmit={submit} className="border-t border-[#eef2f7] p-3 flex gap-2 bg-white">
              <input value={text} onChange={event => setText(event.target.value)} maxLength={600} aria-label="Sua pergunta para o tutor" placeholder="Escreva sua dúvida…"
                className="flex-1 min-w-0 rounded-full border-2 border-[#c6d7ea] px-5 h-12 text-base focus:border-brand outline-none" />
              <button type="submit" disabled={busy || !text.trim()} aria-label="Enviar"
                className="w-12 h-12 shrink-0 rounded-full bg-brand text-white text-xl grid place-items-center disabled:opacity-40">➤</button>
            </form>
            <p className="m-0 px-4 pb-3 text-xs text-slate-500">O tutor é uma IA: confira as orientações com uma pessoa fluente em Libras ou com a escola. Não escreva dados pessoais da criança.</p>
          </>
        )}
      </section>
    </div>
  );
}
