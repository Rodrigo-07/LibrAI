import { Sign, Trail, trails } from "./trails";
import { isLearned, useProgress } from "./progress";

// A historinha das recompensas, dentro de cada trilha: o robô tem uma caixa
// trancada com um cadeado por sinal e não consegue abri-la. Cada sinal
// aprendido abre um cadeado; no último, a caixa abre e o robô ganha um enfeite.
// As trilhas têm duas caixas (3 + 3, 3 + 4 ou 2 + 3 cadeados), para a meta
// ficar curta. O prêmio é do robô: a criança ajudou um amigo.
// Os fundos são um bônus mais raro, por trilha concluída.

export interface Reward {
  id: string;
  kind: "acessorio" | "tema";
  name: string;   // para o adulto ler em voz alta
  icon: string;
}

// Os enfeites saem sempre na mesma ordem: nada de sorteio.
export const ACCESSORIES: Reward[] = [
  {id: "festa", kind: "acessorio", name: "Chapéu de festa", icon: "🥳"},
  {id: "oculos", kind: "acessorio", name: "Óculos escuros", icon: "😎"},
  {id: "coroa", kind: "acessorio", name: "Coroa", icon: "👑"},
  {id: "gravata", kind: "acessorio", name: "Gravata borboleta", icon: "🎀"},
  {id: "fones", kind: "acessorio", name: "Fones de ouvido", icon: "🎧"},
  {id: "flor", kind: "acessorio", name: "Flor", icon: "🌼"},
  {id: "bone", kind: "acessorio", name: "Boné", icon: "🧢"},
  {id: "cachecol", kind: "acessorio", name: "Cachecol", icon: "🧣"},
  {id: "bigode", kind: "acessorio", name: "Bigode", icon: "👨"},
  {id: "estrela", kind: "acessorio", name: "Estrela", icon: "⭐"},
];

// Um fundo novo a cada trilha concluída: um para cada uma das 11 trilhas.
export const THEMES: Reward[] = [
  {id: "mar", kind: "tema", name: "Fundo do mar", icon: "🐠"},
  {id: "espaco", kind: "tema", name: "Espaço", icon: "🚀"},
  {id: "floresta", kind: "tema", name: "Floresta", icon: "🌳"},
  {id: "doce", kind: "tema", name: "Doceria", icon: "🧁"},
  {id: "ceu", kind: "tema", name: "Céu de nuvens", icon: "☁️"},
  {id: "neve", kind: "tema", name: "Neve", icon: "⛄"},
  {id: "por-do-sol", kind: "tema", name: "Pôr do sol", icon: "🌅"},
  {id: "deserto", kind: "tema", name: "Deserto", icon: "🌵"},
  {id: "jardim", kind: "tema", name: "Jardim", icon: "🌷"},
  {id: "cidade", kind: "tema", name: "Cidade", icon: "🏙️"},
  {id: "arco-iris", kind: "tema", name: "Arco-íris", icon: "🌈"},
];

// Cada trilha tem o seu fundo: chegar ao fim dela libera esse fundo.
export function themeFor(trail: Trail): Reward {
  return THEMES[Math.max(0, trails.indexOf(trail)) % THEMES.length];
}

// Quantos cadeados tem cada caixa da trilha: duas caixas, a maior no fim.
export function boxSizes(trail: Trail): number[] {
  const n = trail.signs.length;
  const count = Math.max(1, Math.round(n / 3));
  return Array.from({length: count}, (_, i) => Math.floor(n / count) + (i >= count - (n % count) ? 1 : 0));
}

export const boxKey = (trail: Trail, index: number) => `${trail.id}:${index}`;

// Ciclo da trilha, de 3 em 3 sinais: cada sinal aprendido dá uma chave; no
// mini-desafio, cada cena lembrada gira uma chave num cadeado; com todos
// abertos, a caixa abre. A primeira caixa traz um enfeite surpresa; a última,
// a escolha de um fundo novo.
export interface TrailBox {
  key: string;
  index: number;      // qual caixa da trilha (0 ou 1)
  kind: "enfeite" | "fundo";
  locks: number;      // cadeados desta caixa (um por sinal)
  open: number;       // chaves já ganhas: sinais desta caixa aprendidos
  ready: boolean;     // todas as chaves na mão: falta o mini-desafio
  signs: Sign[];      // os sinais da trilha desta caixa
}

export interface BoxGroup { index: number; key: string; kind: TrailBox["kind"]; start: number; signs: Sign[] }

export function boxGroups(trail: Trail): BoxGroup[] {
  const sizes = boxSizes(trail);
  let start = 0;
  return sizes.map((size, index) => {
    const group = {index, key: boxKey(trail, index), kind: index === sizes.length - 1 && sizes.length > 1 ? "fundo" as const : "enfeite" as const,
      start, signs: trail.signs.slice(start, start + size)};
    start += size;
    return group;
  });
}

export const groupOf = (trail: Trail, sign: Sign) =>
  boxGroups(trail).find(group => group.signs.includes(sign)) ?? boxGroups(trail)[0];

// A caixa da vez na trilha: a primeira que o robô ainda não abriu.
// null quando todas as caixas da trilha já foram abertas.
export function useTrailBox(trail: Trail): TrailBox | null {
  const progress = useProgress();
  const opened = new Set(progress.rewards.boxes ?? []);
  const group = boxGroups(trail).find(g => !opened.has(g.key));
  if (!group) return null;
  const open = group.signs.filter(sign => isLearned(progress, sign)).length;
  return {key: group.key, index: group.index, kind: group.kind, locks: group.signs.length, open, ready: open === group.signs.length, signs: group.signs};
}

export interface Collection {
  unlocked: Reward[];          // enfeites que já saíram das caixas
  next: Reward | null;         // o enfeite da próxima caixa (null: todos já saíram)
  themes: Reward[];            // fundos liberados pelas trilhas concluídas
}

export function useCollection(): Collection {
  const progress = useProgress();
  const earned = new Set(progress.rewards.earned ?? []);
  const finished = new Set(progress.rewards.finished ?? []);
  // Fundos da criança: os escolhidos nas caixas e, de versões anteriores, os
  // liberados por trilha concluída.
  const unlockedThemes = new Set(trails
    .filter(trail => finished.has(trail.id))
    .map(trail => themeFor(trail).id));
  (progress.rewards.themes ?? []).forEach(id => unlockedThemes.add(id));
  // Quem jogou antes desta mudança mantém os fundos que já tinha.
  THEMES.slice(0, progress.rewards.themesSeen ?? 0).forEach(theme => unlockedThemes.add(theme.id));
  const themes = THEMES.filter(theme => unlockedThemes.has(theme.id));
  return {
    unlocked: ACCESSORIES.filter(reward => earned.has(reward.id)),
    next: ACCESSORIES.find(reward => !earned.has(reward.id)) ?? null,
    themes,
  };
}

// Dois fundos para a criança escolher: de preferência os que ela ainda não tem,
// começando pelo fundo da trilha.
export function themeChoices(trail: Trail, owned: Reward[]): Reward[] {
  const has = new Set(owned.map(theme => theme.id));
  const start = THEMES.indexOf(themeFor(trail));
  const ordered = [...THEMES.slice(start), ...THEMES.slice(0, start)];
  const fresh = ordered.filter(theme => !has.has(theme.id));
  return [...fresh, ...ordered.filter(theme => has.has(theme.id))].slice(0, 2);
}
