import { useEffect, useRef, type ReactNode } from "react";

// Peças visuais repetidas em todas as telas da criança: o botão de seguir fica
// sempre no mesmo lugar e tem o mesmo formato.

export function NextButton({ onClick, label = "Continuar", autoFocus = true }: { onClick: () => void; label?: string; autoFocus?: boolean }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (autoFocus) ref.current?.focus({preventScroll: true}); }, [autoFocus]);
  return (
    <button ref={ref} type="button" onClick={onClick} aria-label={label} title={label}
      className="w-20 h-20 md:w-24 md:h-24 rounded-full bg-sun border-4 border-gold text-4xl shadow-[0_5px_0_#c99620] active:translate-y-1 active:shadow-[0_2px_0_#c99620] transition">
      <svg viewBox="0 0 24 24" className="w-10 h-10 md:w-12 md:h-12 mx-auto text-deep" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M5 12h14M13 6l6 6-6 6" />
      </svg>
    </button>
  );
}

export function GoButton({ onClick, label, children, tone = "blue", small = false }: {
  onClick: () => void; label: string; children: ReactNode; tone?: "blue" | "orange"; small?: boolean;
}) {
  const colors = tone === "orange" ? "bg-[#c75608] shadow-[0_6px_0_#7a3305]" : "bg-brand shadow-[0_6px_0_#12295a]";
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label}
      className={`${small ? "w-20 h-20 text-4xl" : "w-28 h-28 md:w-32 md:h-32 text-5xl"} rounded-full text-white grid place-items-center ${colors} active:translate-y-1 transition`}>
      {children}
    </button>
  );
}

export function SkipLink({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="text-sm text-slate-600 underline underline-offset-4 px-2 py-2">
      {children}
    </button>
  );
}

export function ScreenTitle({ children }: { children: ReactNode }) {
  // Título para leitores de tela; a criança se guia pelas figuras.
  const ref = useRef<HTMLHeadingElement>(null);
  const text = Array.isArray(children) ? children.join("") : String(children);
  // Só move o foco quando a tela muda, não a cada renderização.
  useEffect(() => { ref.current?.focus({preventScroll: true}); }, [text]);
  return <h2 ref={ref} tabIndex={-1} className="sr-only">{children}</h2>;
}

export { Mascot } from "./Robot";

// Ícones de traço simples, na cor da marca, para os controles da barra.
export function ArrowLeftIcon({ className = "w-7 h-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M19 12H5M11 6l-6 6 6 6" />
    </svg>
  );
}

export function RestartIcon({ className = "w-7 h-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 12a8 8 0 1 0 2.4-5.7" /><path d="M4 4v4.5h4.5" />
    </svg>
  );
}

export function BarButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label}
      className="w-14 h-14 rounded-full bg-white border-2 border-[#9cb1cd] text-brand grid place-items-center hover:border-brand transition">
      {children}
    </button>
  );
}
