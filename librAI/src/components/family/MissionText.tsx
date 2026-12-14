// Texto da missão para o adulto ler. Nos dados, as palavras dos sinais vêm em maiúsculas
// (BOM DIA, ESCOLA); aqui elas aparecem em minúsculas e em negrito, para destacar o sinal
// sem parecer que o texto está gritando, com um marca-texto amarelo por trás.
const GLOSS = /(?<!\p{L})(\p{Lu}{2,}(?:\s+\p{Lu}+)*)(?!\p{L})/gu;

export function MissionText({ text }: { text: string }) {
  const parts = text.split(GLOSS);
  return <>{parts.map((part, index) => index % 2 ? <strong key={index} className="font-bold rounded-md px-1 bg-[#ffe08a] [box-decoration-break:clone]">{part.toLocaleLowerCase("pt-BR")}</strong> : part)}</>;
}
