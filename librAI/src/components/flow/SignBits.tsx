import { Sign } from "@/domain/routine/trails";
import { hasScene, Scene } from "./scenes/Scenes";

// Miniatura redonda de um sinal: a cena da rotina recortada no círculo ou,
// nas letras, a própria letra.
export function SignThumb({ sign, className = "" }: { sign: Sign; className?: string }) {
  if (sign.kind === "word" && hasScene(sign.id)) {
    return <span className={`block rounded-full overflow-hidden bg-white ${className}`} aria-hidden="true"><Scene signId={sign.id} cover /></span>;
  }
  return (
    <span className={`grid place-items-center rounded-full bg-white font-head font-bold text-brand leading-none ${className}`} aria-hidden="true">
      <span className="text-[0.9em]">{sign.kind === "letter" ? sign.id : sign.icon}</span>
    </span>
  );
}

// No alfabeto, a palavra inteira com a primeira letra em destaque: ABELHA.
export function LetterWord({ sign, className = "" }: { sign: Sign; className?: string }) {
  const word = sign.word.toUpperCase();
  return (
    <span className={`font-head tracking-wide ${className}`} aria-label={`${sign.id} de ${sign.word.toLowerCase()}`}>
      <span className="inline-block rounded-lg bg-sun text-deep px-1.5 mr-0.5 shadow-[0_3px_0_#c99620]">{word.charAt(0)}</span>
      <span className="text-deep">{word.slice(1)}</span>
    </span>
  );
}

// Nome do sinal para mostrar à criança: a palavra destacada nas letras.
export function SignName({ sign, className = "" }: { sign: Sign; className?: string }) {
  return sign.kind === "letter" ? <LetterWord sign={sign} className={className} /> : <span className={className}>{sign.label}</span>;
}
