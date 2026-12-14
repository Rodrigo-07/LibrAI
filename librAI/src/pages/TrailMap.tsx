import { activeChild, useSession } from "@/domain/account/session";
import { trails, Trail } from "@/domain/routine/trails";
import { doneCount, isLearned, today, useProgress } from "@/domain/routine/progress";
import { Mascot } from "@/components/flow/ui";
import { hasTrailArt, TrailArt } from "@/components/flow/TrailArt";
import { SignThumb } from "@/components/flow/SignBits";

interface Props {
  onSelectTrail: (trail: Trail) => void;
  onOpenFamily: () => void;
  onOpenAlbum: () => void;
  onOpenRobot: () => void;
  onOpenChat: () => void;
  onOpenAccount?: () => void;     // só no protótipo com servidor
}

// Mapa de trilhas pensado para a criança: figuras grandes, uma bolinha por sinal
// e um único botão por trilha. As rotinas da casa vêm primeiro; o alfabeto
// aparece depois, como ponte com o português. O texto é para o adulto.
export function TrailMap({ onSelectTrail, onOpenFamily, onOpenAlbum, onOpenRobot, onOpenChat, onOpenAccount }: Props) {
  const session = useSession();
  const child = activeChild(session);
  const progress = useProgress();
  const missionPending = progress.mission && progress.mission.used == null && progress.mission.date !== today();
  // Hora de acordar e Hora de dormir ficam lado a lado, abrindo e fechando o dia.
  const routineOrder = ["acordar", "dormir", "jantar", "sentir", "familia", "escola"];
  const routines = trails.filter(trail => trail.group === "rotina")
    .sort((a, b) => routineOrder.indexOf(a.id) - routineOrder.indexOf(b.id));
  const alphabet = trails.filter(trail => trail.group === "alfabeto");
  const stickers = trails.flatMap(trail => trail.signs).filter(sign => isLearned(progress, sign)).length;

  function TrailButton({ trail, big }: { trail: Trail; big?: boolean }) {
    const count = doneCount(progress, trail);
    const complete = count === trail.signs.length;
    return (
      <button type="button" onClick={() => onSelectTrail(trail)}
        aria-label={`${trail.name}, ${count} de ${trail.signs.length} sinais. ${complete ? "Jogar de novo" : count ? "Continuar" : "Começar"}`}
        className={`w-full h-full grid grid-cols-[auto_1fr_auto] items-center gap-4 rounded-3xl border-[3px] text-left transition hover:shadow-lg ${big ? "p-5 md:p-6" : "p-4"}`}
        style={{ background: `linear-gradient(${trail.color}55, ${trail.color}55), #fff`, borderColor: trail.color }}>
        {hasTrailArt(trail.id)
          ? <TrailArt trailId={trail.id} className="w-24 md:w-28 h-auto" />
          : <span className={`${big ? "text-6xl md:text-7xl" : "text-5xl"} leading-none`} aria-hidden="true">{trail.icon}</span>}
        <span className="flex flex-col gap-2 min-w-0">
          <strong className={`font-head font-medium ${big ? "text-2xl md:text-3xl" : "text-xl"}`}>{trail.name}</strong>
          <span className="flex flex-wrap gap-1.5" aria-hidden="true">
            {trail.signs.map(sign => (
              <SignThumb key={sign.id} sign={sign} className={`${big ? "w-10 h-10 text-lg" : "w-8 h-8 text-base"} border-2
                ${isLearned(progress, sign) ? "border-brand" : "border-[#9cb1cd] grayscale opacity-60"}`} />
            ))}
          </span>
        </span>
        <span className={`${big ? "w-16 h-16 text-3xl" : "w-12 h-12 text-2xl"} rounded-full bg-brand text-white grid place-items-center`} aria-hidden="true">▶</span>
      </button>
    );
  }

  return (
    <div className="theme-bg min-h-screen bg-paper">
      <header className="border-b border-[#dadfea] bg-white">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <span className="flex shrink-0 items-center gap-2" role="img" aria-label="LibrAI">
            <Mascot className="h-12 w-auto" still />
            <img src={`${import.meta.env.BASE_URL}wordmark.png`} alt="" className="h-7 w-auto" />
          </span>
          <div className="flex flex-wrap justify-end items-center gap-2 whitespace-nowrap">
          <button type="button" onClick={onOpenRobot} aria-label="Meu robô"
            className="relative flex items-center gap-1 rounded-full bg-white border-2 border-[#9cb1cd] px-1 sm:pr-4 py-0.5 font-head text-brand">
            <Mascot className="h-10 w-auto" still />
            <span className="hidden sm:inline">Meu robô</span>
          </button>
          <button type="button" onClick={onOpenAlbum} aria-label={`Meu álbum: ${stickers} figurinhas`}
            className="relative flex items-center gap-2 rounded-full bg-sun border-2 border-gold pl-2 pr-4 py-1.5 font-head text-deep shadow-[0_4px_0_#c99620] active:translate-y-0.5">
            <svg viewBox="0 0 32 32" className="w-8 h-8" aria-hidden="true">
              <rect x="4" y="5" width="22" height="24" rx="3" fill="#1d458d" />
              <rect x="7" y="3" width="21" height="24" rx="3" fill="#fff" stroke="#12295a" strokeWidth="2" />
              <rect x="10" y="7" width="7" height="8" rx="1.5" fill="#9bc9ef" transform="rotate(-6 13 11)" />
              <rect x="18" y="13" width="7" height="8" rx="1.5" fill="#f5be3a" transform="rotate(5 21 17)" />
              <rect x="10" y="18" width="7" height="6" rx="1.5" fill="none" stroke="#c6d7ea" strokeDasharray="2 1.5" />
            </svg>
            Meu álbum
            <span className="rounded-full bg-white px-2 text-sm">{stickers}</span>
          </button>
          <button type="button" onClick={onOpenChat}
            className="flex items-center gap-2 rounded-full border-2 border-[#9cb1cd] bg-white px-4 py-2 font-head text-brand">
            <span aria-hidden="true">🤟</span> Conversar
          </button>
          <button type="button" onClick={onOpenFamily}
            className="relative flex items-center gap-2 rounded-full border-2 border-[#9cb1cd] bg-white px-4 py-2 font-head text-brand">
            Para a família
            {missionPending && <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#c75608]" aria-label="Missão esperando resposta" />}
          </button>
          {onOpenAccount && (
            <button type="button" onClick={onOpenAccount}
              aria-label={child ? `Conta: ${child.name} está brincando` : session.me ? "Conta: escolher quem vai brincar" : "Entrar ou criar conta"}
              className="flex items-center gap-2 rounded-full border-2 border-[#9cb1cd] bg-white pl-1.5 pr-4 py-1 font-head text-brand">
              <span className="w-9 h-9 rounded-full bg-sky grid place-items-center text-xl" aria-hidden="true">{child?.avatar || "👤"}</span>
              {child ? child.name : session.me ? "Quem brinca?" : "Entrar"}
            </button>
          )}
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6 md:py-10">
        <section className="rounded-[30px] bg-brand text-white p-6 md:p-10 flex items-center justify-between gap-6">
          <div>
            <p className="m-0 text-xs font-semibold uppercase tracking-widest text-sun">Rotinas da casa</p>
            <h1 className="font-head text-4xl md:text-6xl leading-none my-2">Qual momento do dia?</h1>
            <p className="m-0 max-w-xl text-white/90">Escolham uma rotina. Cada rotina tem seis ou sete sinais: a criança vê o sinal, reconhece a cena e pratica com você. A cada três sinais, um desafio curto abre a caixa do robô; no fim, uma missão para usar os sinais em casa.</p>

          </div>
          <Mascot className="hidden sm:block w-28 md:w-40 shrink-0" />
        </section>

        <h2 className="sr-only">Rotinas da casa</h2>
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6 p-0 list-none">
          {routines.map(trail => (
            <li key={trail.id}><TrailButton trail={trail} big /></li>
          ))}
        </ul>
        <p className="text-sm text-slate-600 mt-3">Os vídeos dos sinais vêm do V-LIBRASIL (UFPE) e do Dicionário de Libras do INES e precisam de internet. Os sinais ainda serão validados por um consultor surdo, considerando as variações regionais da Libras.</p>

        <section className="mt-10" aria-labelledby="alphabet-title">
          <h2 id="alphabet-title" className="font-head text-2xl md:text-3xl mt-1 mb-1">Ponte com o português: Alfabeto</h2>
          <p className="text-slate-600 mt-0 max-w-3xl">Para a criança que está se alfabetizando: cada letra vem com uma figura que começa com ela. Nas letras, a câmera confere a forma da mão.</p>
          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 p-0 list-none">
            {alphabet.map(trail => <li key={trail.id}><TrailButton trail={trail} /></li>)}
          </ul>
        </section>

        {/* Só no servidor de desenvolvimento: atalho para a tela de teste dos modelos de sinais. */}
        {import.meta.env.DEV && (
          <p className="mt-10 text-sm text-slate-600">
            Desenvolvimento: <a href="#teste-sinais" className="text-brand underline underline-offset-4">teste do reconhecimento de sinais pela webcam</a>
          </p>
        )}
      </main>
    </div>
  );
}
