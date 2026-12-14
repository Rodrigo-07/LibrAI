// Trilhas do fluxo da criança (Posicionamento, pp. 5 e 6).
// As rotinas da casa são as trilhas principais. O alfabeto vem depois, como
// ponte com o português. Cada trilha tem seis ou sete sinais em sequência:
// Ver, Reconhecer e Praticar; no fim vêm o desafio e a missão da família.

// Um vídeo pode ter partes: BOM DIA, no dicionário do INES, é BOM seguido de DIA.
export interface Clip { src: string; label?: string }
export type SignMedia =
  | { type: "gif"; src: string }
  | { type: "video"; clips: Clip[]; credit: string };

export interface Sign {
  id: string;            // chave única do progresso ("A", "agua")
  label: string;         // o que a criança comunica: "A", "ESTOU COM FOME"
  word: string;          // palavra-chave: "ABELHA" para A, "FOME" para ESTOU COM FOME
  icon: string;          // figura que a criança reconhece sem ler
  kind: "letter" | "word";
  media: SignMedia;
  // Glosa nos conjuntos de dados, para treinar o reconhecimento das palavras.
  gloss?: { vLibrasil?: string; ines?: string[]; eqtUece?: string };
}

export interface Trail {
  id: string;
  group: "rotina" | "alfabeto";
  name: string;
  icon: string;
  color: string;
  signs: Sign[];
  mission: string;
}

// Letras que o modelo de reconhecimento conhece. As demais (H, J, X, Y, Z)
// têm movimento. Os sinais de palavras ainda não estão no modelo.
const RECOGNIZED_LETTERS = new Set("ABCDEFGIKLMNOPQRSTUVW".split(""));
export const isRecognized = (sign: Sign) => sign.kind === "letter" && RECOGNIZED_LETTERS.has(sign.id);

export const letterGif = (letter: string) =>
  `${import.meta.env.BASE_URL}gifs_letras_libras/letra_${letter.normalize("NFD").replace(/[̀-ͯ]/g, "").charAt(0).toUpperCase()}.gif`;

const letter = (id: string, word: string, icon: string): Sign => ({
  id, label: id, word, icon, kind: "letter", media: {type: "gif", src: letterGif(id)},
});

// Vídeos de palavras. O V-LIBRASIL (UFPE) é servido pelo dataset
// ibmectech/v-librasil-raw; o que falta vem do Dicionário de Libras do INES.
const VLIBRASIL = "https://huggingface.co/datasets/ibmectech/v-librasil-raw/resolve/main/videos/";
const INES = "https://dicionario.ines.gov.br/public/media/palavras/videos/";

export const vLibrasilVideo = (gloss: string): SignMedia =>
  ({type: "video", clips: [{src: VLIBRASIL + encodeURIComponent(`${gloss}_Articulador1.mp4`)}], credit: "Vídeo: V-LIBRASIL (UFPE)"});

interface WordSource { vLibrasil?: string; ines?: [file: string, label: string][]; eqtUece?: string }
const word = (id: string, label: string, keyWord: string, icon: string, source: WordSource): Sign => ({
  id, label, word: keyWord, icon, kind: "word",
  media: source.vLibrasil
    ? vLibrasilVideo(source.vLibrasil)
    : {type: "video", clips: source.ines!.map(([file, part]) => ({src: `${INES}${file}Sm_Prog001.mp4`, label: part})), credit: "Vídeo: Dicionário de Libras do INES"},
  gloss: {vLibrasil: source.vLibrasil, ines: source.ines?.map(([file]) => file), eqtUece: source.eqtUece},
});
const vl = (vLibrasil: string, eqtUece?: string): WordSource => ({vLibrasil, eqtUece});
const ines = (...parts: [file: string, label: string][]): WordSource => ({ines: parts});

// As rotinas reúnem o que a criança precisa dizer aos pais em cada momento do
// dia: cumprimentar, pedir, avisar que está com fome, com dor ou com medo.
export const trails: Trail[] = [
  // ---------- Rotinas da casa ----------
  {
    id: "acordar", group: "rotina", name: "Hora de acordar", icon: "☀️", color: "#ffd66b",
    signs: [
      word("bom-dia", "BOM DIA", "BOM DIA", "🌞", ines(["bom1", "BOM"], ["dia2", "DIA"])),
      word("xixi", "XIXI", "XIXI", "🚽", ines(["xixi", "XIXI"])),
      word("lavar-rosto", "LAVAR O ROSTO", "LAVAR", "🧼", vl("Lavar o rosto")),
      word("escovar-dentes", "ESCOVAR OS DENTES", "ESCOVAR", "🪥", vl("Escovar os dentes")),
      word("leite", "LEITE", "LEITE", "🥛", vl("Leite")),
      word("sapato", "SAPATO", "SAPATO", "👟", vl("Sapato")),
    ],
    mission: "Ao acordar, sinalizem BOM DIA um para o outro. Durante a manhã, esperem a criança avisar XIXI ou pedir LEITE em Libras antes de calçar o SAPATO.",
  },
  {
    id: "jantar", group: "rotina", name: "Hora de comer", icon: "🍽️", color: "#ff9f6b",
    signs: [
      word("fome", "ESTOU COM FOME", "FOME", "🤤", vl("Fome")),
      word("agua", "ÁGUA", "ÁGUA", "💧", vl("Água")),
      word("mais", "MAIS", "MAIS", "➕", vl("Mais", "Mais")),
      word("por-favor", "POR FAVOR", "POR FAVOR", "🙏", vl("Por favor")),
      word("obrigado", "OBRIGADO", "OBRIGADO", "💛", vl("Obrigado")),
      word("acabar", "ACABOU", "ACABOU", "🙌", vl("Acabar")),
    ],
    mission: "Na próxima refeição, esperem a criança pedir ÁGUA ou MAIS antes de servir e respondam em Libras.",
  },
  {
    id: "sentir", group: "rotina", name: "Como me sinto", icon: "🩹", color: "#f4a6b7",
    signs: [
      word("dor", "ESTOU COM DOR", "DOR", "🤕", ines(["dor", "DOR"])),
      word("machucar", "MACHUQUEI", "MACHUCAR", "🩹", vl("Machucar")),
      word("frio", "ESTOU COM FRIO", "FRIO", "🥶", vl("Frio")),
      word("medo", "ESTOU COM MEDO", "MEDO", "😨", vl("Com medo")),
      word("triste", "ESTOU TRISTE", "TRISTE", "😢", vl("Triste")),
      word("raiva", "ESTOU ZANGADO", "ZANGADO", "😠", ines(["zangado", "ZANGADO"])),
      word("ajudar", "ME AJUDA", "AJUDA", "🤝", vl("Ajudar")),
    ],
    mission: "Quando a criança chorar ou ficar chateada, perguntem em Libras: DOR? FRIO? MEDO? ZANGADO? Esperem que ela mostre com o sinal.",
  },
  {
    id: "dormir", group: "rotina", name: "Hora de dormir", icon: "🌙", color: "#a9b4f2",
    signs: [
      word("banho", "BANHO", "BANHO", "🛁", vl("Banho")),
      word("sono", "ESTOU COM SONO", "SONO", "🥱", ines(["sono", "SONO"])),
      word("dormir", "DORMIR", "DORMIR", "😴", vl("Dormir")),
      word("beijo", "BEIJO", "BEIJO", "😘", vl("Beijo")),
      word("eu-amo-voce", "EU AMO VOCÊ", "AMO", "🤟", vl("Eu amo você")),
      word("boa-noite", "BOA NOITE", "BOA NOITE", "🌜", ines(["boa1", "BOA"], ["noite1", "NOITE"])),
    ],
    mission: "Antes de apagar a luz, sinalizem BOA NOITE e EU AMO VOCÊ.",
  },
  {
    id: "familia", group: "rotina", name: "Família", icon: "👨‍👩‍👧", color: "#8ccf7e",
    signs: [
      word("mae", "MÃE", "MÃE", "👩", vl("Mãe")),
      word("pai", "PAI", "PAI", "👨", vl("Pai")),
      word("avo", "VOVÓ", "VOVÓ", "👵", vl("Avó")),
      word("bebe", "BEBÊ", "BEBÊ", "👶", vl("Bebê")),
      word("abraco", "ABRAÇO", "ABRAÇO", "🤗", vl("Abraço")),
      word("brincar", "VAMOS BRINCAR", "BRINCAR", "🧸", ines(["brincar", "BRINCAR"])),
    ],
    mission: "Olhem fotos da família e façam o sinal de cada pessoa. Depois, troquem um ABRAÇO e esperem a criança chamar alguém para BRINCAR.",
  },
  {
    id: "escola", group: "rotina", name: "Escola", icon: "🎒", color: "#9bc9ef",
    signs: [
      word("escola", "ESCOLA", "ESCOLA", "🏫", vl("Escola")),
      word("amigo", "AMIGO", "AMIGO", "🧒", vl("Amigo")),
      word("mochila", "MOCHILA", "MOCHILA", "🎒", vl("Mochila")),
      word("livro", "LIVRO", "LIVRO", "📕", vl("Livro")),
      word("lapis", "LÁPIS", "LÁPIS", "✏️", vl("Lápis")),
      word("bola", "BOLA", "BOLA", "⚽", vl("Bola")),
    ],
    mission: "Na volta da escola, perguntem como foi o dia usando ESCOLA e AMIGO.",
  },

  // ---------- Alfabeto: ponte com o português ----------
  {
    id: "fazenda", group: "alfabeto", name: "Fazenda", icon: "🐮", color: "#f5be3a",
    signs: [letter("A", "ABELHA", "🐝"), letter("B", "BOI", "🐂"), letter("C", "CAVALO", "🐴"), letter("D", "DINOSSAURO", "🦕"), letter("E", "ELEFANTE", "🐘")],
    mission: "Procurem juntos um animal da Fazenda num livro, desenho ou brinquedo e façam a letra inicial do nome dele.",
  },
  {
    id: "zoologico", group: "alfabeto", name: "Zoológico", icon: "🦁", color: "#8ccf7e",
    signs: [letter("F", "FOCA", "🦭"), letter("G", "GIRAFA", "🦒"), letter("H", "HIPOPÓTAMO", "🦛"), letter("I", "IGUANA", "🦎"), letter("J", "JACARÉ", "🐊")],
    mission: "Num livro ou desenho, apontem um bicho do zoológico e façam juntos a letra inicial do nome dele.",
  },
  {
    id: "feira", group: "alfabeto", name: "Feira", icon: "🧺", color: "#ff9f6b",
    signs: [letter("K", "KIWI", "🥝"), letter("L", "LARANJA", "🍊"), letter("M", "MAÇÃ", "🍎"), letter("N", "NOZ", "🌰"), letter("O", "OVO", "🥚")],
    mission: "Na cozinha ou na feira, mostrem uma fruta e façam juntos a letra inicial do nome dela.",
  },
  {
    id: "lanche", group: "alfabeto", name: "Lanche", icon: "🥪", color: "#9bc9ef",
    signs: [letter("P", "PÃO", "🍞"), letter("Q", "QUEIJO", "🧀"), letter("R", "ROSQUINHA", "🍩"), letter("S", "SORVETE", "🍦"), letter("T", "TOMATE", "🍅")],
    mission: "No lanche de hoje, façam a letra inicial do que vão comer antes da primeira mordida.",
  },
  {
    id: "surpresas", group: "alfabeto", name: "Surpresas", icon: "🎁", color: "#c9a7ef",
    signs: [letter("U", "URSO", "🐻"), letter("V", "VACA", "🐄"), letter("W", "WAFFLE", "🧇"), letter("X", "XÍCARA", "☕"), letter("Y", "IOIÔ", "🪀"), letter("Z", "ZEBRA", "🦓")],
    mission: "Soletrem juntos o nome da criança com as letras que vocês já conhecem.",
  },
];

export const findTrail = (id: string) => trails.find(trail => trail.id === id);
export const allSigns = trails.flatMap(trail => trail.signs);
