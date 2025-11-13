// Níveis da Taxonomia de Bloom
export type BloomLevel =
  | "REMEMBER"      // Lembrar
  | "UNDERSTAND"    // Compreender
  | "APPLY"         // Aplicar
  | "ANALYZE"       // Analisar
  | "EVALUATE"      // Avaliar
  | "CREATE";       // Criar

// Tipos de atividades (mapeiam para componentes React)
export type ActivityType =
  | "QUIZ_RECOGNIZE_SIGN"     // Quiz: "Qual sinal é esse?" (Lembrar)
  | "MATCH_IMAGE_LETTER"      // Associar imagem → letra → sinal (Compreender)
  | "SIGN_LETTER"             // Fazer o sinal com IA (Aplicar)
  | "SPOT_ERROR"              // Identificar erro em sinais (Analisar)
  | "SELF_REVIEW"             // Auto-avaliação com gravação (Avaliar)
  | "SPELL_WORD"              // Soletrar palavra completa (Criar)
  | "VIDEO_INTRO"             // Vídeo introdutório
  | "INES_VIDEOS";            // Vídeos oficiais do dicionário INES

// Configuração de uma atividade individual
export interface ActivityConfig {
  id: string;
  title: string;
  description: string;
  bloomLevel: BloomLevel;
  type: ActivityType;
  payload: Record<string, any>; // dados específicos da atividade
}

// Fase (Explorar ou Treinar)
export interface StageConfig {
  id: string;
  name: string;
  mode: "EXPLORE" | "TRAIN";
  activities: ActivityConfig[];
}

// Temas visuais das trilhas
export type TrailTheme = 
  | "FARM"      // Fazenda
  | "FAIR"      // Feira
  | "CITY"      // Cidade
  | "FOREST"    // Floresta
  | "SCHOOL"    // Escola
  | "GREETINGS" // Saudações
  | "FAMILY"    // Família
  | "EMOTIONS"; // Emoções

// Configuração completa de uma trilha
export interface TrailConfig {
  id: string;
  name: string;
  theme: TrailTheme;
  mascot: {
    name: string;
    img: string;
    color: string; // cor principal do mascote
  };
  type: "ALPHABET" | "WORDS";
  letters?: string[];        // para trilhas do alfabeto
  vocabulary?: string[];     // para trilhas de palavras
  stages: StageConfig[];     // Explorar + Treinar
}

// Card usado em várias atividades
export interface CardConfig {
  word: string;
  img: string;
  letter?: string; // letra inicial extraída automaticamente
}
