import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Sign, trails } from "@/domain/routine/trails";
import { api, ApiError, Summary, TutorMessage } from "@/services/api";
import { useSession } from "@/domain/account/session";
import { markReviewed } from "@/domain/routine/progress";
import { SignCard, useSignClip } from "@/hooks/useSignClip";
import { SignMedia } from "@/components/flow/SignMedia";
import { SignThumb } from "@/components/flow/SignBits";
import { ArrowLeftIcon, BarButton } from "@/components/flow/ui";
import { canCoach, CoachPractice } from "@/components/coach/CoachPractice";
import { routineSigns, signById, trailOf } from "@/components/coach/labels";
import { Mascot3D, Mood } from "@/components/mascot/Mascot3D";

// Espaço do adulto: consultar qualquer sinal das rotinas, treinar com a câmera
// recebendo a leitura detalhada (lugar, movimento, forma da mão) e conversar com
// o tutor sobre como usar os sinais em casa. O que o adulto pratica fica
// guardado na conta dele, separado do caderno da criança.

const plain = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// startSign: sinal que a missão da família pediu para treinar; o treino já abre nele.
export function ParentsPage({ onBack, onOpenAccount, startSign }: { onBack: () => void; onOpenAccount: () => void; startSign?: string }) {
  const session = useSession();
  const clip = useSignClip();
  const [query, setQuery] = useState("");
  const [sign, setSign] = useState<Sign>(() => (startSign && signById(startSign)) || routineSigns[0]);
  const [practising, setPractising] = useState(Boolean(startSign));
  const [mine, setMine] = useState<Summary | null>(null);
  const [version, setVersion] = useState(0);
  const practice = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (session.status !== "ready") { setMine(null); return; }
    api.mySummary().then(setMine).catch(() => {});
  }, [session.status, version]);

  const found = useMemo(() => {
    const words = plain(query).split(/\s+/).filter(Boolean);
    if (!words.length) return null;
    return routineSigns.filter(item => {
      const text = plain(`${item.label} ${item.word} ${trailOf(item)?.name ?? ""}`);
      return words.every(word => text.includes(word));
    });
  }, [query]);

  function open(next: Sign, train = false) {
    setSign(next);
    setPractising(train);
    if (train) setTimeout(() => practice.current?.scrollIntoView({behavior: "smooth", block: "start"}), 50);
  }

  const stats = mine?.signs.find(item => item.sign_id === sign.id);
  const card = clip.cards[sign.id];
  const ready = canCoach(clip, sign);

  return (
    <div className="min-h-screen bg-paper">
      <header className="border-b border-[#dadfea] bg-white">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center gap-3">
          <BarButton label="Voltar" onClick={onBack}><ArrowLeftIcon /></BarButton>
          <div className="flex-1 min-w-[14rem]">
            <h1 className="font-head text-2xl md:text-3xl m-0 leading-tight">Aprender Libras para usar em casa</h1>
            <p className="m-0 text-sm text-slate-600">Para o adulto: consulte um sinal, treine com a câmera e converse com o tutor.</p>
          </div>
          {session.status === "guest" && (
            <button type="button" onClick={onOpenAccount} className="rounded-full border-2 border-[#9cb1cd] bg-white px-4 py-2 font-head text-brand">Entrar para guardar o treino</button>
          )}
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-5 grid gap-6 items-start lg:grid-cols-[minmax(0,21rem)_minmax(0,1fr)]">
        <aside className="rounded-3xl bg-white border-2 border-[#dadfea] p-3 flex flex-col gap-3 lg:sticky lg:top-4 lg:max-h-[calc(100svh-2rem)] lg:overflow-y-auto">
          <label className="flex flex-col gap-1 text-sm font-semibold text-deep">
            Procurar um sinal
            <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="água, dormir, dor…"
              className="rounded-2xl border-2 border-[#c6d7ea] px-4 py-2.5 text-base font-normal focus:border-brand outline-none" />
          </label>
          {found ? (
            found.length ? <SignList signs={found} selected={sign} summary={mine} onChoose={open} />
              : <p className="m-0 text-slate-600" role="status">Nenhum sinal das rotinas com esse nome. Pergunte ao tutor, logo abaixo da prática.</p>
          ) : trails.filter(trail => trail.group === "rotina").map(trail => (
            <section key={trail.id} aria-label={trail.name}>
              <h2 className="m-0 mb-1 text-xs font-semibold uppercase tracking-wide text-slate-600"><span aria-hidden="true">{trail.icon}</span> {trail.name}</h2>
              <SignList signs={trail.signs} selected={sign} summary={mine} onChoose={open} />
            </section>
          ))}
        </aside>

        <div className="flex flex-col gap-5 min-w-0">
          <section aria-labelledby="sign-title" className="rounded-3xl bg-white border-2 border-[#dadfea] p-4 grid gap-4 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] items-start">
            <div className="min-w-0"><SignMedia key={sign.id} sign={sign} size="panel" /></div>
            <div className="flex flex-col gap-3 min-w-0">
              <div>
                <p className="m-0 text-xs font-semibold uppercase tracking-wide text-slate-600">{trailOf(sign)?.name}</p>
                <h2 id="sign-title" className="font-head text-2xl md:text-3xl m-0">{sign.label}</h2>
              </div>
              {card ? <SignSheet card={card} /> : (
                <p className="m-0 text-sm text-slate-600">{clip.status === "CONNECTED"
                  ? "Este sinal ainda não tem ficha medida. Vejam o vídeo e pratiquem juntos."
                  : "A ficha do sinal e o treino com a câmera aparecem quando o servidor de sinais está ligado."}</p>
              )}
              {stats && (
                <p className="m-0 text-sm text-slate-600">Você já treinou este sinal {stats.attempts} {stats.attempts === 1 ? "vez" : "vezes"}; a câmera reconheceu {stats.passed}.</p>
              )}
              {!practising && (
                <button type="button" onClick={() => open(sign, true)} disabled={!ready}
                  className="self-start rounded-full bg-brand text-white font-head text-lg px-6 h-12 shadow-[0_4px_0_#12295a] active:translate-y-0.5 disabled:opacity-50 disabled:shadow-none">
                  🎬 Treinar com a câmera
                </button>
              )}
            </div>
          </section>

          <div ref={practice} className="scroll-mt-4">
            {practising && ready && (
              <section aria-label={`Treino de ${sign.label}`} className="rounded-3xl bg-white border-2 border-[#dadfea] p-4 flex flex-col items-center gap-3">
                {/* Quando a câmera reconhece, o sinal entra como revisto na missão da família. */}
                <CoachPractice key={sign.id} sign={sign} clip={clip} audience="adult" onTip={() => setVersion(n => n + 1)}
                  onPassed={() => { const trail = trailOf(sign); if (trail) markReviewed(trail.id, sign.id); }} />
              </section>
            )}
          </div>

          <Tutor onOpen={open} onOpenAccount={onOpenAccount} />
        </div>
      </main>
    </div>
  );
}

function SignList({ signs, selected, summary, onChoose }: { signs: Sign[]; selected: Sign; summary: Summary | null; onChoose: (sign: Sign) => void }) {
  return (
    <ul className="m-0 p-0 list-none grid grid-cols-2 gap-1.5">
      {signs.map(item => {
        const stats = summary?.signs.find(row => row.sign_id === item.id);
        return (
          <li key={item.id}>
            <button type="button" onClick={() => onChoose(item)} aria-pressed={item.id === selected.id}
              className={`w-full flex items-center gap-2 rounded-2xl border-2 p-1.5 text-left transition ${item.id === selected.id ? "border-brand bg-sky" : "border-transparent hover:border-[#9cb1cd]"}`}>
              <SignThumb sign={item} className="w-10 h-10 text-lg border-2 border-[#9cb1cd] shrink-0" />
              <span className="min-w-0 flex-1 font-head text-sm leading-tight break-words">{item.label}</span>
              {stats && stats.passed > 0 && <span className="text-[#468159]" role="img" aria-label="Já reconhecido pela câmera">✓</span>}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

const FINGER_NAME: Record<string, string> = { thumb: "polegar", index: "indicador", middle: "médio", ring: "anelar", pinky: "mínimo" };

// Ficha do sinal, medida no vídeo de referência: o que observar antes de treinar.
function SignSheet({ card }: { card: SignCard }) {
  const rows: [string, string, string][] = [
    ["🙌", "Mãos", card.hands === 2 ? "as duas mãos" : "uma mão"],
    ["📍", "Lugar", card.zone],
    ["↔️", "Movimento", card.movement === "parado" ? "a mão fica quase parada" : `${card.movement}${card.repeated ? ", repetido" : ""}`],
    ["✋", "Dedos esticados", card.fingers.length === 5 ? "todos (mão aberta)" : card.fingers.length ? card.fingers.map(finger => FINGER_NAME[finger] ?? finger).join(", ") : "nenhum (mão fechada)"],
  ];
  return (
    <dl className="m-0 grid grid-cols-[auto_auto_1fr] gap-x-2 gap-y-1.5 rounded-2xl bg-paper p-3 text-sm">
      {rows.map(([icon, name, value]) => (
        <div key={name} className="contents">
          <span aria-hidden="true">{icon}</span>
          <dt className="font-semibold text-deep">{name}</dt>
          <dd className="m-0 text-slate-700">{value}</dd>
        </div>
      ))}
      <p className="col-span-3 m-0 mt-1 text-xs text-slate-500">Ficha medida automaticamente no vídeo de referência.</p>
    </dl>
  );
}

interface Line extends TutorMessage { signs?: string[]; practice?: string | null; source?: "gemini" | "regras" }

const STARTERS = ["Como peço para a criança escovar os dentes?", "Meu filho está com medo na hora de dormir. Que sinais uso?", "Como começar a usar Libras no jantar?"];

// Conversa com o tutor. Ele só indica sinais que existem na plataforma; os
// botões abrem o vídeo ou o treino do sinal citado.
function Tutor({ onOpen, onOpenAccount }: { onOpen: (sign: Sign, train?: boolean) => void; onOpenAccount: () => void }) {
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

  return (
    <section aria-labelledby="tutor-title" className="rounded-3xl bg-white border-2 border-[#dadfea] p-4 flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <Mascot3D mood={mood} className="w-24 h-28 shrink-0" />
        <div>
          <h2 id="tutor-title" className="font-head text-xl md:text-2xl m-0">Pergunte ao tutor</h2>
          <p className="m-0 text-sm text-slate-600">Conte uma situação do dia a dia. O tutor sugere sinais da plataforma e como praticá-los com a criança.</p>
        </div>
      </div>
      {session.status !== "ready" ? (
        <p className="m-0 rounded-2xl bg-paper p-3">
          A conversa com o tutor usa a conta da família.{" "}
          <button type="button" onClick={onOpenAccount} className="underline text-brand font-semibold">Entrar ou criar conta</button>
        </p>
      ) : (
        <>
          {lines.length === 0 && (
            <ul className="m-0 p-0 list-none flex flex-wrap gap-2">
              {STARTERS.map(item => (
                <li key={item}><button type="button" onClick={() => ask(item)} className="rounded-full bg-sky px-3 py-1.5 text-sm text-deep hover:bg-[#cfe2f7]">{item}</button></li>
              ))}
            </ul>
          )}
          {lines.length > 0 && (
            <ol className="m-0 p-0 list-none flex flex-col gap-2 max-h-[28rem] overflow-y-auto" aria-live="polite">
              {lines.map((line, index) => (
                <li key={index} ref={index === lines.length - 1 ? end : undefined}
                  className={`max-w-[88%] rounded-2xl px-3 py-2 ${line.role === "user" ? "self-end bg-brand text-white" : "self-start bg-paper text-deep"}`}>
                  <span className="sr-only">{line.role === "user" ? "Você: " : "Tutor: "}</span>
                  <span className="whitespace-pre-line">{line.text}</span>
                  {line.role === "bot" && (line.signs?.length || line.practice) ? (
                    <span className="mt-2 flex flex-wrap gap-2">
                      {line.signs?.map(id => signById(id)).filter((item): item is Sign => Boolean(item)).map(item => (
                        <button key={item.id} type="button" onClick={() => onOpen(item)}
                          className="flex items-center gap-1.5 rounded-full bg-white border-2 border-[#9cb1cd] pl-1 pr-3 py-0.5 font-head text-sm">
                          <SignThumb sign={item} className="w-7 h-7 text-sm" />Ver {item.label}
                        </button>
                      ))}
                      {line.practice && signById(line.practice) && (
                        <button type="button" onClick={() => onOpen(signById(line.practice!)!, true)}
                          className="rounded-full bg-sun border-2 border-gold px-3 py-0.5 font-head text-sm">🎬 Treinar {signById(line.practice)!.label}</button>
                      )}
                    </span>
                  ) : null}
                </li>
              ))}
              {busy && <li className="self-start rounded-2xl bg-paper px-3 py-2 text-slate-600" role="status">O tutor está pensando…</li>}
            </ol>
          )}
          {error && <p role="alert" className="m-0 text-[#8f2a1c]">{error}</p>}
          <form onSubmit={submit} className="flex gap-2">
            <input value={text} onChange={event => setText(event.target.value)} maxLength={600} aria-label="Sua pergunta para o tutor" placeholder="Escreva sua pergunta"
              className="flex-1 min-w-0 rounded-full border-2 border-[#c6d7ea] px-4 h-12 focus:border-brand outline-none" />
            <button type="submit" disabled={busy || !text.trim()} className="rounded-full bg-brand text-white font-head px-5 h-12 disabled:opacity-50">Enviar</button>
          </form>
          <p className="m-0 text-xs text-slate-500">O tutor é uma IA: confira as orientações com uma pessoa fluente em Libras ou com a escola. Não escreva dados pessoais da criança.</p>
        </>
      )}
    </section>
  );
}
