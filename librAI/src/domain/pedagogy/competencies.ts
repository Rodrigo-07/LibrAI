import { BloomLevel } from "../trails/types";

// Mapeamento de competências por nível de Bloom
export const competenciesByBloom: Record<BloomLevel, string[]> = {
  REMEMBER: [
    "Percepção visual",
    "Atenção seletiva",
    "Reconhecimento simbólico",
    "Memória visual de curto prazo"
  ],
  UNDERSTAND: [
    "Reconhecimento simbólico",
    "Consciência linguística visual",
    "Memória visual",
    "Associação semântica"
  ],
  APPLY: [
    "Motricidade fina",
    "Coordenação visomotora",
    "Autopercepção gestual",
    "Execução práxica"
  ],
  ANALYZE: [
    "Raciocínio analítico",
    "Percepção de movimento e forma",
    "Discriminação visual",
    "Atenção aos detalhes"
  ],
  EVALUATE: [
    "Autonomia comunicativa",
    "Autocrítica construtiva",
    "Metacognição",
    "Autoavaliação"
  ],
  CREATE: [
    "Criatividade e expressão simbólica",
    "Integração linguística",
    "Fluência comunicativa",
    "Autonomia expressiva"
  ]
};

// Descrições dos níveis de Bloom no contexto de Libras
export const bloomDescriptions: Record<BloomLevel, string> = {
  REMEMBER: "Reconhecer e lembrar sinais e símbolos visuais",
  UNDERSTAND: "Compreender relações entre sinais, letras e significados",
  APPLY: "Executar sinais corretamente em contextos práticos",
  ANALYZE: "Identificar diferenças e padrões nos sinais",
  EVALUATE: "Avaliar a própria performance e autocorrigir",
  CREATE: "Compor palavras e frases com autonomia"
};
