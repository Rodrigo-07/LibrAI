import { useEffect, useState, type ReactNode } from "react";
import { Sign, Trail, trails } from "@/domain/routine/trails";
import { isLearned, markAlbumSeen, useProgress } from "@/domain/routine/progress";
import { SignMedia } from "@/components/flow/SignMedia";
import { Celebrate } from "@/components/flow/Celebrate";
import { hasTrailArt, TrailArt } from "@/components/flow/TrailArt";
import { SignName } from "@/components/flow/SignBits";
import { hasScene, Scene } from "@/components/flow/scenes/Scenes";
import { ArrowLeftIcon, BarButton, Mascot } from "@/components/flow/ui";

// Álbum de figurinhas da criança. Cada trilha é uma página com um espaço por
// sinal: o sinal aprendido vira figurinha colada (com a cena); o que falta
// aparece como espaço vazio, numerado. Ao tocar numa figurinha, ela abre
// grande com a cena e o vídeo do sinal. Figurinha que ainda não foi aberta
// ganha a fita NOVA.

const ORDER = ["acordar", "dormir", "jantar", "sentir", "familia", "escola"];
const pages = [
  ...trails.filter(t => t.group === "rotina").sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id)),
  ...trails.filter(t => t.group === "alfabeto"),
];

function Picture({ sign, single = false }: { sign: Sign; single?: boolean }) {
  return hasScene(sign.id)
    ? <Scene signId={sign.id} single={single} />
    : <span className="w-full aspect-[4/3] grid place-items-center text-6xl bg-sky" aria-hidden="true">{sign.icon}</span>;
}

function TrailIcon({ trail, className }: { trail: Trail; className: string }) {
  return hasTrailArt(trail.id)
    ? <TrailArt trailId={trail.id} className={className} />
    : <span className="text-4xl leading-none" aria-hidden="true">{trail.icon}</span>;
}

type Progress = ReturnType<typeof useProgress>;
const isNewSticker = (progress: Progress, sign: Sign) => isLearned(progress, sign) && !progress.signs[sign.id]?.album;

// Estrela que marca figurinha nova (sem texto: a criança ainda não lê).
const NewBadge = () => (
  <svg viewBox="0 0 40 40" className="absolute -top-3 -right-3 w-10 h-10 drop-shadow" aria-hidden="true">
    <path d="M20 2l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z" fill="#e5733a" stroke="#fff" strokeWidth="3" strokeLinejoin="round" />
  </svg>
);

// Uma página aberta do álbum: a capa da trilha à esquerda, com uma estrela por
// sinal, e os espaços das figurinhas à direita. Sem palavras: só figuras.
// hidden: figurinhas que ainda vão ser coladas (aparecem como espaço vazio);
// pasting: a figurinha que está sendo colada agora.
export function AlbumSpread({ trail, onOpen, hidden, pasting, children, className = "" }: {
  trail: Trail; onOpen?: (sign: Sign) => void; hidden?: Set<string>; pasting?: string; children?: ReactNode; className?: string;
}) {
  const progress = useProgress();
  const shown = (sign: Sign) => isLearned(progress, sign) && !hidden?.has(sign.id);
  const pageGot = trail.signs.filter(shown).length;
  const complete = pageGot === trail.signs.length;
  return (
    <section aria-label={`Página ${trail.name}: ${pageGot} de ${trail.signs.length} figurinhas`}
      className={`relative flex-1 grid md:grid-cols-[minmax(200px,1fr)_2.6fr] bg-[#fffaf0] shadow-[0_12px_0_#12295a55] overflow-hidden ${className}`}>
      <div className="flex md:flex-col items-center justify-center gap-4 p-5 md:shadow-[inset_-16px_0_18px_-14px_#00000040]" style={{background: trail.color + "40"}}>
        <TrailIcon trail={trail} className="w-24 md:w-40 h-auto" />
        <div className="flex flex-col items-center gap-3">
          <ol className="flex flex-wrap justify-center gap-1 m-0 p-0 list-none max-w-[9rem]" aria-hidden="true">
            {trail.signs.map(sign => (
              <li key={sign.id} className={`text-2xl leading-none transition ${shown(sign) ? "" : "grayscale opacity-30"} ${pasting === sign.id ? "pop" : ""}`}>⭐</li>
            ))}
          </ol>
          {complete && <span key={String(complete)} className="pop text-6xl leading-none" aria-label="Página completa">🏆</span>}
        </div>
      </div>

      <div className="p-4 pb-20 md:p-6 md:pb-16 flex items-center">
        <ol className="grid grid-cols-2 sm:grid-cols-3 gap-4 md:gap-6 w-full m-0 p-0 list-none">
          {trail.signs.map((sign, i) => {
            const isNew = shown(sign) && isNewSticker(progress, sign);
            const tilt = i % 3 === 0 ? "-rotate-2" : i % 3 === 1 ? "rotate-1" : "rotate-2";
            return (
              <li key={sign.id} className="relative">
                {shown(sign) ? (
                  <button type="button" onClick={() => onOpen?.(sign)} aria-label={`Figurinha ${sign.label}${isNew ? ", nova" : ""}`}
                    className={`group relative w-full rounded-2xl bg-white p-2 shadow-[0_6px_14px_#12295a33] transition hover:-translate-y-1 hover:rotate-0
                      ${tilt} ${pasting === sign.id ? "paste" : ""}`}>
                    <span className="block rounded-xl overflow-hidden border-2 border-[#e6edf6]"><Picture sign={sign} single /></span>
                    {sign.kind === "letter" && <span className="block font-head text-lg pt-1.5"><SignName sign={sign} /></span>}
                    <span className="absolute inset-0 rounded-2xl bg-gradient-to-br from-white/50 via-transparent to-transparent pointer-events-none" aria-hidden="true" />
                    {isNew && <NewBadge />}
                  </button>
                ) : (
                  <div className="w-full rounded-2xl border-[3px] border-dashed border-[#d6cdb8] bg-[#f4eedf] p-2" aria-label={`Espaço ${i + 1}: figurinha ainda não conquistada`}>
                    <span className="relative block rounded-xl overflow-hidden">
                      <span className="block grayscale opacity-15"><Picture sign={sign} single /></span>
                      <span className="absolute inset-0 grid place-items-center font-head text-5xl text-[#b9ac8e]" aria-hidden="true">?</span>
                    </span>
                    {sign.kind === "letter" && <span className="block font-head text-lg pt-1.5 text-[#b9ac8e]">{sign.id}</span>}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </div>
      {children}
    </section>
  );
}

export function AlbumPage({ onBack }: { onBack: () => void }) {
  const progress = useProgress();
  const [page, setPage] = useState(() => Math.max(0, pages.findIndex(t => t.signs.some(s => isNewSticker(progress, s)))));
  const [open, setOpen] = useState<Sign | null>(null);
  const [burst, setBurst] = useState(0);
  const trail = pages[page];
  const total = pages.reduce((n, t) => n + t.signs.length, 0);
  const got = pages.reduce((n, t) => n + t.signs.filter(s => isLearned(progress, s)).length, 0);

  function show(sign: Sign) {
    if (!progress.signs[sign.id]?.album) setBurst(b => b + 1);
    markAlbumSeen(sign.id);
    setOpen(sign);
  }

  return (
    <div className="min-h-screen bg-brand bg-[radial-gradient(#ffffff14_2px,transparent_2px)] [background-size:22px_22px] flex flex-col">
      <header className="max-w-6xl w-full mx-auto px-4 pt-3 flex items-center gap-3">
        <BarButton label="Voltar para as trilhas" onClick={onBack}><ArrowLeftIcon /></BarButton>
        <Mascot className="h-14 w-auto shrink-0" still />
        <h1 className="sr-only">Meu álbum de sinais</h1>
        <div className="ml-auto flex items-center gap-2 whitespace-nowrap rounded-full bg-white/95 pl-2 pr-4 py-1.5 font-head text-deep" aria-label={`${got} de ${total} figurinhas`}>
          <span className="w-8 h-8 rounded-full bg-sun border-2 border-gold grid place-items-center" aria-hidden="true">⭐</span>
          <span className="text-xl">{got}</span><span className="text-slate-500">/ {total}</span>
        </div>
      </header>

      {/* Abas: o desenho da trilha e uma bolinha por figurinha */}
      <nav aria-label="Páginas do álbum" className="max-w-6xl w-full mx-auto px-4 mt-3 overflow-x-auto [scrollbar-width:none]">
        <ul className="flex gap-1.5 m-0 p-0 list-none min-w-max">
          {pages.map((t, i) => {
            const isNew = t.signs.some(s => isNewSticker(progress, s));
            return (
              <li key={t.id}>
                <button type="button" onClick={() => setPage(i)} aria-current={i === page ? "page" : undefined} aria-label={t.name}
                  className={`relative flex flex-col items-center gap-1 rounded-t-2xl px-3 pt-1.5 pb-2 transition
                    ${i === page ? "bg-[#fffaf0]" : "bg-white/20 hover:bg-white/30"}`}>
                  <TrailIcon trail={t} className="w-10 h-10" />
                  <span className="flex gap-0.5" aria-hidden="true">
                    {t.signs.map(s => <span key={s.id} className={`w-1.5 h-1.5 rounded-full ${isLearned(progress, s) ? "bg-gold" : i === page ? "bg-[#d6cdb8]" : "bg-white/40"}`} />)}
                  </span>
                  {isNew && <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-[#e5733a] border-2 border-white" aria-label="Figurinha nova" />}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <main className="max-w-6xl w-full mx-auto px-4 pb-6 flex-1 flex">
        <AlbumSpread trail={trail} onOpen={show} className="rounded-b-[28px] rounded-tr-[28px]">
          <PageArrow side="left" disabled={page === 0} onClick={() => setPage(p => p - 1)} />
          <PageArrow side="right" disabled={page === pages.length - 1} onClick={() => setPage(p => p + 1)} />
        </AlbumSpread>
      </main>

      {open && <StickerDialog sign={open} onClose={() => setOpen(null)} />}
      <Celebrate burst={burst} />
    </div>
  );
}

function PageArrow({ side, disabled, onClick }: { side: "left" | "right"; disabled: boolean; onClick: () => void }) {
  if (disabled) return null;
  return (
    <button type="button" onClick={onClick} aria-label={side === "left" ? "Página anterior" : "Próxima página"}
      className={`absolute bottom-3 ${side === "left" ? "left-3" : "right-3"} w-12 h-12 rounded-full bg-white border-2 border-[#9cb1cd] text-brand grid place-items-center shadow`}>
      <ArrowLeftIcon className={`w-6 h-6 ${side === "right" ? "rotate-180" : ""}`} />
    </button>
  );
}

// A figurinha aberta: a cena grande e o vídeo do sinal, lado a lado.
function StickerDialog({ sign, onClose }: { sign: Sign; onClose: () => void }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-label={`Figurinha ${sign.label}`}
      className="fixed inset-0 z-40 bg-deep/80 flex items-center justify-center p-3 overflow-y-auto" onClick={onClose}>
      <div className="pop relative w-full max-w-4xl rounded-[2rem] bg-white p-4 md:p-6 border-[10px] border-sun shadow-2xl" onClick={event => event.stopPropagation()}>
        <button type="button" autoFocus onClick={onClose} aria-label="Fechar"
          className="absolute top-3 right-3 w-12 h-12 rounded-full border-2 border-[#9cb1cd] bg-white text-xl z-10">✕</button>
        {sign.kind === "letter" && <p className="m-0 mb-3 text-center font-head text-4xl"><SignName sign={sign} /></p>}
        <div className="grid md:grid-cols-2 gap-4 items-center pt-10 md:pt-6">
          <div className="rounded-2xl overflow-hidden border-4 border-sky"><Picture sign={sign} /></div>
          <div className="flex justify-center"><SignMedia sign={sign} size="md" /></div>
        </div>
      </div>
    </div>
  );
}
