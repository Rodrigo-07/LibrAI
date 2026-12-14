import { Sign, Trail, trails, vLibrasilVideo } from "./trails";

// Palavras extras do dicionário dos pais, por rotina. A criança aprende os sinais das
// trilhas; o adulto pode ir além com outras palavras do mesmo momento do dia. Todas têm
// vídeo no V-LIBRASIL (UFPE) e entram só no dicionário, sem cena nem progresso.
const dic = (id: string, label: string, icon: string, gloss: string): Sign => ({
  id: `dic-${id}`, label, word: label, icon, kind: "word", media: vLibrasilVideo(gloss), gloss: {vLibrasil: gloss},
});

const EXTRAS: Record<string, Sign[]> = {
  acordar: [
    dic("acordar-manha", "MANHÃ", "🌅", "Manhã"),
    dic("acordar-chuveiro", "CHUVEIRO", "🚿", "Chuveiro"),
    dic("acordar-toalha", "TOALHA", "🧖", "Toalha"),
    dic("acordar-lavar", "LAVAR", "🫧", "Lavar"),
    dic("acordar-banheiro", "BANHEIRO", "🚻", "Banheiro"),
    dic("acordar-cafe", "CAFÉ", "☕", "Café"),
    dic("acordar-cabelo", "CABELO", "💇", "Cabelo"),
    dic("acordar-escova-de-cabelo", "ESCOVA DE CABELO", "🪮", "Escova de cabelo"),
    dic("acordar-escova-de-dente", "ESCOVA DE DENTE", "🪥", "Escova de dente"),
    dic("acordar-calca", "CALÇA", "👖", "Calça"),
    dic("acordar-vestido", "VESTIDO", "👗", "Vestido"),
    dic("acordar-dia", "DIA", "☀️", "Dia"),
  ],
  jantar: [
    dic("jantar-comer", "COMER", "🍽️", "Comer"),
    dic("jantar-bebida", "BEBIDA", "🧃", "Bebida"),
    dic("jantar-almoco", "ALMOÇO", "🍲", "Almoço"),
    dic("jantar-garfo", "GARFO", "🍴", "Garfo"),
    dic("jantar-faca", "FACA", "🔪", "Faca"),
    dic("jantar-pao", "PÃO", "🍞", "Pão"),
    dic("jantar-carne", "CARNE", "🥩", "Carne"),
    dic("jantar-feijoes", "FEIJÕES", "🫘", "Feijões"),
    dic("jantar-batata", "BATATA", "🥔", "Batata"),
    dic("jantar-salada", "SALADA", "🥗", "Salada"),
    dic("jantar-sopa", "SOPA", "🥣", "Sopa"),
    dic("jantar-fruta", "FRUTA", "🍎", "Fruta"),
    dic("jantar-banana", "BANANA", "🍌", "Banana"),
    dic("jantar-bolo", "BOLO", "🍰", "Bolo"),
    dic("jantar-biscoito", "BISCOITO", "🍪", "Biscoito"),
    dic("jantar-delicioso", "DELICIOSO", "😋", "Delicioso"),
  ],
  sentir: [
    dic("sentir-feliz", "FELIZ", "😊", "Feliz"),
    dic("sentir-calmo", "CALMO", "😌", "Calmo"),
    dic("sentir-cansado", "CANSADO", "🥱", "Cansado"),
    dic("sentir-nervoso", "NERVOSO", "😬", "Nervoso"),
    dic("sentir-vergonha", "VERGONHA", "😳", "Vergonha"),
    dic("sentir-choro", "CHORO", "😭", "Choro"),
    dic("sentir-doente", "DOENTE", "🤒", "Doente"),
    dic("sentir-dor-de-cabeca", "DOR DE CABEÇA", "🤕", "Dor de cabeça"),
    dic("sentir-dor-de-garganta", "DOR DE GARGANTA", "😣", "Dor de garganta"),
    dic("sentir-dor-de-ouvido", "DOR DE OUVIDO", "👂", "Dor de ouvido"),
    dic("sentir-tosse", "TOSSE", "😷", "Tosse"),
    dic("sentir-medicamento", "MEDICAMENTO", "💊", "Medicamento"),
    dic("sentir-medico", "MÉDICO", "🩺", "Médico (doutor)"),
    dic("sentir-hospital", "HOSPITAL", "🏥", "Hospital"),
    dic("sentir-desculpa", "DESCULPA", "🙏", "Desculpa"),
    dic("sentir-sentir", "SENTIR", "💗", "Sentir"),
  ],
  dormir: [
    dic("dormir-noite", "NOITE", "🌙", "Noite"),
    dic("dormir-quarto-de-dormir", "QUARTO DE DORMIR", "🚪", "Quarto de dormir"),
    dic("dormir-cama", "CAMA", "🛏️", "Cama"),
    dic("dormir-travesseiro", "TRAVESSEIRO", "☁️", "Travesseiro"),
    dic("dormir-cobertor", "COBERTOR", "🧣", "Cobertor"),
    dic("dormir-deitar", "DEITAR", "🛌", "Deitar-se"),
    dic("dormir-luz", "LUZ", "💡", "Luz"),
    dic("dormir-apagar", "APAGAR", "🔌", "Apagar"),
    dic("dormir-escuro", "ESCURO", "🌑", "Escuro (sombrio)"),
    dic("dormir-sonho", "SONHO", "💭", "Sonho"),
    dic("dormir-historia", "HISTÓRIA", "📖", "História"),
    dic("dormir-lua", "LUA", "🌛", "Lua"),
    dic("dormir-estrela", "ESTRELA", "⭐", "Estrela"),
  ],
  familia: [
    dic("familia-familia", "FAMÍLIA", "👨‍👩‍👧", "Família"),
    dic("familia-casa", "CASA", "🏠", "Casa"),
    dic("familia-avo", "AVÔ", "👴", "Avô"),
    dic("familia-irma", "IRMÃ", "👧", "Irmã"),
    dic("familia-filho", "FILHO", "👦", "Filho"),
    dic("familia-filha", "FILHA", "👧", "Filha"),
    dic("familia-tio", "TIO", "👨", "Tio"),
    dic("familia-tia", "TIA", "👩", "Tia"),
    dic("familia-primo", "PRIMO", "🧒", "Primo"),
    dic("familia-prima", "PRIMA", "🧒", "Prima"),
    dic("familia-gato", "GATO", "🐱", "Gato"),
  ],
  escola: [
    dic("escola-aprender", "APRENDER", "🧠", "Aprender"),
    dic("escola-estudo", "ESTUDO", "📝", "Estudo"),
    dic("escola-escrever", "ESCREVER", "✍️", "Escrever"),
    dic("escola-pintura", "PINTURA", "🎨", "Pintura"),
    dic("escola-cor", "COR", "🌈", "Cor"),
    dic("escola-numero", "NÚMERO", "🔢", "Número"),
    dic("escola-cola", "COLA", "🧴", "Cola"),
  ],
};

// Sinais do dicionário de cada rotina: primeiro os da trilha da criança, depois os extras.
export const dictionaryOf = (trail: Trail): Sign[] => [...trail.signs, ...(EXTRAS[trail.id] ?? [])];
export const extraSigns: Sign[] = Object.values(EXTRAS).flat();
export const isExtra = (sign: Sign) => sign.id.startsWith("dic-");
const owner = new Map(trails.flatMap(trail => (EXTRAS[trail.id] ?? []).map(sign => [sign.id, trail] as const)));
export const extraTrailOf = (sign: Sign) => owner.get(sign.id);
