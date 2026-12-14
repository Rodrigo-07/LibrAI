// Roteiro local da conversa com o robô. Cada turno do robô tem uma ou duas frases curtas
// (ids de sinais que ele sabe fazer, com a tradução para o adulto) e as respostas sugeridas.
// Com a conta da família e o servidor, o turno pode vir do modelo de linguagem (back/llm.py);
// este roteiro vale no Pages, sem conta e sempre que o servidor não responde.

export interface Sentence { signs: string[]; text: string }
export interface Turn { sentences: Sentence[]; replies: string[]; source: "gemini" | "regras" }
export interface Exchange { who: "robo" | "crianca"; signs: string[] }

interface Question extends Sentence { replies: string[] }

const QUESTIONS: Question[] = [
  { signs: ["quer", "que"], text: "O que você quer?", replies: ["agua", "leite", "comer", "bola", "livro", "abraco"] },
  { signs: ["sentir", "como"], text: "Como você está se sentindo?", replies: ["feliz", "triste", "cansado", "frio", "medo", "fome"] },
  { signs: ["gostar", "quem"], text: "De quem você gosta?", replies: ["mae", "pai", "avo", "bebe", "amigo"] },
  { signs: ["comer", "gostar", "que"], text: "O que você gosta de comer?", replies: ["banana", "bolo", "pao", "biscoito", "chocolate", "fruta"] },
  { signs: ["escola", "gostar"], text: "Você gosta da escola?", replies: ["sim", "nao", "amigo", "livro", "lapis"] },
  { signs: ["casa", "quem"], text: "Quem está em casa?", replies: ["mae", "pai", "avo", "bebe", "gato"] },
];
// Assuntos da conversa, ligados às rotinas da plataforma. Cada um começa pelas suas perguntas;
// depois delas, o robô segue para as outras. Acordar e dormir ainda não têm perguntas próprias
// porque o robô não sabe fazer BOM DIA nem ESCOVAR.
export interface Topic { id: string; name: string; questions: number[] }
export const TOPICS: Topic[] = [
  { id: "livre", name: "Conversa livre", questions: [] },
  { id: "jantar", name: "Hora de comer", questions: [3, 0] },
  { id: "sentir", name: "Como me sinto", questions: [1] },
  { id: "familia", name: "Família", questions: [2, 5] },
  { id: "escola", name: "Escola", questions: [4] },
];
const topicOf = (id?: string) => TOPICS.find(topic => topic.id === id);

// Respostas que puxam uma pergunta do mesmo assunto.
const FOLLOW: Record<string, number> = { fome: 3, comer: 3, escola: 4, casa: 5, familia: 5 };

const tasty = (id: string, text: string): Sentence => ({ signs: [id, "delicioso"], text });
const loved = (id: string, text: string): Sentence => ({ signs: [id, "gostar", "muito"], text });
const REACTIONS: Record<string, Sentence> = {
  oi: { signs: ["oi", "feliz"], text: "Oi! Estou feliz em ver você." },
  sim: { signs: ["bem"], text: "Que bom!" },
  nao: { signs: ["tudo-certo"], text: "Tudo certo." },
  feliz: { signs: ["feliz", "tambem"], text: "Eu também estou feliz!" },
  triste: { signs: ["triste", "abraco"], text: "Triste? Um abraço para você." },
  cansado: { signs: ["cansado", "depois", "dormir"], text: "Cansado? Depois vamos dormir." },
  fome: { signs: ["fome", "comer", "vamos"], text: "Com fome? Vamos comer!" },
  comer: { signs: ["comer", "vamos"], text: "Vamos comer!" },
  frio: { signs: ["frio", "abraco"], text: "Com frio? Um abraço quentinho." },
  medo: { signs: ["medo", "nao", "juntos"], text: "Sem medo. Estamos juntos." },
  agua: { signs: ["agua", "pronto"], text: "Água! Aqui está." },
  leite: tasty("leite", "Leite é gostoso!"),
  banana: tasty("banana", "Banana é uma delícia!"),
  bolo: tasty("bolo", "Bolo é uma delícia!"),
  pao: tasty("pao", "Pão é uma delícia!"),
  biscoito: tasty("biscoito", "Biscoito é uma delícia!"),
  chocolate: tasty("chocolate", "Chocolate é uma delícia!"),
  fruta: tasty("fruta", "Fruta é uma delícia!"),
  bola: { signs: ["bola", "gostar", "tambem"], text: "Eu também gosto de bola!" },
  livro: { signs: ["livro", "ver", "juntos"], text: "Vamos ver o livro juntos!" },
  lapis: { signs: ["lapis", "aprender"], text: "Com o lápis a gente aprende!" },
  abraco: { signs: ["abraco", "gostar"], text: "Eu gosto de abraço!" },
  beijo: { signs: ["beijo", "obrigado"], text: "Um beijo! Obrigado." },
  mae: loved("mae", "Você gosta muito da mamãe!"),
  pai: loved("pai", "Você gosta muito do papai!"),
  avo: loved("avo", "Você gosta muito da vovó!"),
  bebe: loved("bebe", "Você gosta muito do bebê!"),
  amigo: loved("amigo", "Você gosta muito do amigo!"),
  gato: { signs: ["gato", "bonito"], text: "O gato é bonito!" },
  machucar: { signs: ["machucar", "beijo"], text: "Machucou? Um beijo para melhorar." },
  obrigado: { signs: ["feliz"], text: "Fico feliz!" },
  "eu-amo-voce": { signs: ["eu-amo-voce", "tambem"], text: "Eu também amo você!" },
  dormir: { signs: ["noite", "dormir"], text: "De noite, dormir." },
};

// Com um assunto escolhido, o robô cumprimenta e já faz a primeira pergunta dele.
export function opening(topicId?: string): Turn {
  const first = topicOf(topicId)?.questions[0];
  if (first !== undefined) {
    const question = QUESTIONS[first];
    return { sentences: [{ signs: ["oi"], text: "Oi!" }, { signs: question.signs, text: question.text }], replies: question.replies, source: "regras" };
  }
  return {
    sentences: [{ signs: ["oi"], text: "Oi!" }, { signs: ["tudo-certo"], text: "Tudo certo?" }],
    replies: ["oi", "sim", "feliz", "triste", "cansado"], source: "regras",
  };
}

const same = (a: string[], b: string[]) => a.length === b.length && a.every((id, i) => id === b[i]);
const endsWith = (signs: string[], tail: string[]) => signs.length >= tail.length && same(signs.slice(-tail.length), tail);

// Próximo turno do roteiro: uma reação ao último sinal da criança e uma pergunta ainda não feita.
export function localTurn(history: Exchange[], labels: (id: string) => string, topicId?: string): Turn {
  const last = [...history].reverse().find(turn => turn.who === "crianca")?.signs[0];
  const asked = QUESTIONS.map(question => history.some(turn => turn.who === "robo" && endsWith(turn.signs, question.signs)));
  const own = topicOf(topicId)?.questions ?? [];
  const order = [...own, ...QUESTIONS.map((_, index) => index).filter(index => !own.includes(index))];
  const preferred = last !== undefined ? FOLLOW[last] : undefined;
  if (preferred !== undefined) order.unshift(preferred);
  // Depois de todas as perguntas, recomeça pela que foi feita há mais tempo.
  const oldest = (index: number) => history.reduce((at, turn, t) => (turn.who === "robo" && endsWith(turn.signs, QUESTIONS[index].signs) ? t : at), -1);
  const pick = order.find(index => !asked[index]) ?? [...order].sort((a, b) => oldest(a) - oldest(b))[0];
  const question = QUESTIONS[pick];
  const reaction = last === undefined ? null : REACTIONS[last] ?? { signs: [last], text: `${labels(last)}!` };
  return {
    sentences: [...(reaction ? [reaction] : []), { signs: question.signs, text: question.text }],
    replies: question.replies, source: "regras",
  };
}

// Mantém só o que o robô sabe fazer. Um turno sem frases ou sem respostas não serve.
export function usable(turn: Turn, known: (id: string) => boolean): Turn | null {
  const sentences = turn.sentences.map(sentence => ({ ...sentence, signs: sentence.signs.filter(known) })).filter(sentence => sentence.signs.length);
  const replies = [...new Set(turn.replies.filter(known))];
  return sentences.length && replies.length >= 2 ? { ...turn, sentences, replies } : null;
}

export const toHistory = (log: ({ who: "robo"; turn: Turn } | { who: "crianca"; sign: string })[]): Exchange[] =>
  log.map(entry => entry.who === "robo" ? { who: "robo", signs: entry.turn.sentences.flatMap(sentence => sentence.signs) } : { who: "crianca", signs: [entry.sign] });
