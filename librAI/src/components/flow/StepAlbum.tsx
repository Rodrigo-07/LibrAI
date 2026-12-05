import { useEffect, useState } from "react";
import { Trail } from "@/domain/routine/trails";
import { isLearned, markAlbumSeen, useProgress } from "@/domain/routine/progress";
import { AlbumSpread } from "@/pages/AlbumPage";
import { useReducedMotion } from "./useReducedMotion";
import { Mascot, ScreenTitle } from "./ui";

// Depois da parte da família, o álbum se abre na página da trilha e as
// figurinhas novas são coladas uma a uma. Só figuras: nenhuma palavra.
export function StepAlbum({ trail, onCelebrate, onTip, onHome, onAlbum }: {
  trail: Trail; onCelebrate: () => void; onTip: (text: string) => void; onHome: () => void; onAlbum: () => void;
}) {
  const progress = useProgress();
  const reduced = useReducedMotion();
  // As novas são as aprendidas que a criança ainda não viu no álbum.
  const [fresh] = useState(() => trail.signs.filter(s => isLearned(progress, s) && !progress.signs[s.id]?.album).map(s => s.id));
  const [pasted, setPasted] = useState(reduced ? fresh.length : 0);
  const done = pasted >= fresh.length;

  useEffect(() => {
    onTip(fresh.length
      ? `As figurinhas novas da trilha ${trail.name} estão sendo coladas no álbum. Toque numa figurinha para ver o sinal de novo.`
      : `A página ${trail.name} do álbum. Toque numa figurinha para ver o sinal de novo.`);
  }, [fresh.length, trail.name, onTip]);

  useEffect(() => {
    if (done) {
      fresh.forEach(markAlbumSeen);
      if (fresh.length) onTip("Figurinhas coladas! Toque no álbum para ver todas ou na casinha para voltar às trilhas.");
      return;
    }
    const timer = window.setTimeout(() => { setPasted(n => n + 1); onCelebrate(); }, pasted === 0 ? 700 : 950);
    return () => clearTimeout(timer);
  }, [pasted, done, fresh, onCelebrate, onTip]);

  const hidden = new Set(fresh.slice(pasted));
  const pasting = pasted > 0 && !done ? fresh[pasted - 1] : undefined;

  return (
    <>
      <ScreenTitle>Álbum: {fresh.length} figurinhas novas da trilha {trail.name}</ScreenTitle>
      <div className="flex items-end gap-4 w-full max-w-6xl">
        <Mascot className={`hidden md:block w-28 lg:w-36 shrink-0 ${done ? "jump" : ""}`} />
        <AlbumSpread trail={trail} hidden={hidden} pasting={pasting} onOpen={onAlbum} className="rounded-[28px] min-h-0" />
      </div>
      <div className={`flex items-center gap-6 ${done ? "pop" : "invisible"}`}>
        <button type="button" onClick={onHome} aria-label="Voltar às trilhas" title="Voltar às trilhas"
          className="w-20 h-20 rounded-full bg-white border-2 border-[#9cb1cd] text-4xl grid place-items-center">🏠</button>
        <button type="button" onClick={onAlbum} aria-label="Abrir o álbum" title="Abrir o álbum"
          className="w-24 h-24 rounded-full bg-sun border-4 border-gold shadow-[0_5px_0_#c99620] grid place-items-center active:translate-y-1">
          <svg viewBox="0 0 32 32" className="w-12 h-12" aria-hidden="true">
            <rect x="4" y="5" width="22" height="24" rx="3" fill="#1d458d" />
            <rect x="7" y="3" width="21" height="24" rx="3" fill="#fff" stroke="#12295a" strokeWidth="2" />
            <rect x="10" y="7" width="7" height="8" rx="1.5" fill="#9bc9ef" transform="rotate(-6 13 11)" />
            <rect x="18" y="13" width="7" height="8" rx="1.5" fill="#f5be3a" transform="rotate(5 21 17)" />
            <rect x="10" y="18" width="7" height="6" rx="1.5" fill="none" stroke="#c6d7ea" strokeDasharray="2 1.5" />
          </svg>
        </button>
      </div>
    </>
  );
}
