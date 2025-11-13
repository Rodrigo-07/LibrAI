# LibrAI - Arquitetura Escalável 🚀

## 📐 Visão Geral da Arquitetura

- **A metodologia pedagógica** (trilhas, fases, Bloom, competências) fica em **dados estruturados**
- **O React é um "motor de atividades"** que lê esses dados e monta as telas dinamicamente

---

## 🗂️ Estrutura de Diretórios

```
src/
├── domain/                    # Lógica de negócio e dados pedagógicos
│   ├── trails/
│   │   ├── types.ts          # Tipos TypeScript (TrailConfig, ActivityConfig, etc.)
│   │   └── alphabetTrails.ts # 5 trilhas do alfabeto (Fazenda, Feira, Cidade, Floresta, Escola)
│   └── pedagogy/
│       └── competencies.ts   # Mapeamento Bloom → Competências
│
├── components/               # Componentes React reutilizáveis
│   ├── activities/
│   │   ├── ActivityPlayer.tsx      # Router de atividades (switch por tipo)
│   │   ├── StagePlayer.tsx         # Gerencia sequência de atividades
│   │   └── ActivitySignLetter.tsx  # Atividade "Aplicar" com IA
│   ├── camera/
│   │   └── SignCamera.tsx          # Captura de webcam isolada
│   └── feedback/
│       ├── Confetti.tsx            # Animação de confete
│       ├── FeedbackOverlay.tsx     # Alvo vs Detectado
│       ├── VictoryMessage.tsx      # Mensagem de vitória
│       └── ConnectionStatus.tsx    # Latência e status WS
│
├── hooks/
│   └── useWebSocketSign.ts   # Hook para WebSocket de reconhecimento
│
└── App.jsx                   # Ponto de entrada (carrega trilha + stage)
```

---

## 🎓 Metodologia Pedagógica em Dados

### Níveis de Bloom Implementados

| Nível | Atividade | Tipo | Componente |
|-------|-----------|------|------------|
| **Lembrar** | Quiz "Qual sinal é esse?" | `QUIZ_RECOGNIZE_SIGN` | 🚧 Em desenvolvimento |
| **Compreender** | Associar imagem → letra → sinal | `MATCH_IMAGE_LETTER` | 🚧 Em desenvolvimento |
| **Aplicar** | Fazer o sinal com IA | `SIGN_LETTER` | ✅ **Implementado** |
| **Analisar** | Identificar erro em sinais | `SPOT_ERROR` | 🚧 Em desenvolvimento |
| **Avaliar** | Auto-avaliação com gravação | `SELF_REVIEW` | 🚧 Em desenvolvimento |
| **Criar** | Soletrar palavra completa | `SPELL_WORD` | 🚧 Em desenvolvimento |

### 5 Trilhas do Alfabeto

1. **Fase 1 - Fazenda** (A-E) - Mascote: Bidu 🐄
2. **Fase 2 - Feira** (F-J) - Mascote: Frutinha 🍎
3. **Fase 3 - Cidade** (K-O) - Mascote: Urbano 🚗
4. **Fase 4 - Floresta** (P-T) - Mascote: Verde 🌳
5. **Fase 5 - Escola** (U-Z) - Mascote: Sapiente 🦉

Cada trilha tem 2 fases:
- **Explorar**: Vídeo introdutório (Lembrar)
- **Treinar**: Sequência de atividades práticas (Lembrar → Compreender → Aplicar)

---

## 🔧 Como Funciona

### 1. Definir uma Trilha (Dados)

```typescript
// src/domain/trails/alphabetTrails.ts
export const fazendaTrail: TrailConfig = {
  id: "fazenda-a-e",
  name: "Fase 1 - Fazenda",
  theme: "FARM",
  type: "ALPHABET",
  letters: ["A", "B", "C", "D", "E"],
  stages: [
    {
      id: "train",
      name: "Treinar",
      mode: "TRAIN",
      activities: [
        {
          id: "faca-o-sinal",
          title: "Mostre o sinal!",
          bloomLevel: "APPLY",
          type: "SIGN_LETTER",
          payload: {
            cards: [
              { word: "Banana", img: "..." },
              { word: "Cavalo", img: "..." }
            ]
          }
        }
      ]
    }
  ]
};
```

### 2. Tocar a Trilha (React)

```jsx
// src/App.jsx
import { fazendaTrail } from "./domain/trails/alphabetTrails";
import { StagePlayer } from "./components/activities/StagePlayer";

function App() {
  const stage = fazendaTrail.stages.find(s => s.id === "train");
  return <StagePlayer stage={stage} />;
}
```

O `StagePlayer` automaticamente:
- Toca cada atividade em sequência
- Usa o `ActivityPlayer` para decidir qual componente renderizar
- Mostra progresso (Atividade X de Y)

---

## 🎯 Benefícios da Arquitetura

### ✅ Escalabilidade
- **Adicionar nova fase**: criar objeto em `alphabetTrails.ts`
- **Adicionar nova atividade**: criar componente + registrar no `ActivityPlayer`
- **Mudar sequência pedagógica**: editar array `activities[]`

### ✅ Separação de Responsabilidades
- **`domain/`**: O QUE ensinar (metodologia)
- **`components/`**: COMO ensinar (UX/UI)
- **`hooks/`**: Abstrações técnicas (WebSocket, storage)

### ✅ Análise Pedagógica Automática
Como tudo é dados, você pode:
- Gerar dashboards de progresso
- Mapear competências desenvolvidas por trilha
- Criar relatórios automáticos para professores

Exemplo:
```typescript
// Quais competências a Fase Fazenda desenvolve?
fazendaTrail.stages
  .flatMap(s => s.activities)
  .flatMap(a => competenciesByBloom[a.bloomLevel])
  .filter((v, i, arr) => arr.indexOf(v) === i);
// → ["Percepção visual", "Motricidade fina", ...]
```

---

## 🚀 Próximos Passos

### 1. Implementar Atividades Restantes
- [ ] `ActivityQuizRecognizeSign` (Lembrar)
- [ ] `ActivityMatchImageLetter` (Compreender)
- [ ] `ActivitySpotError` (Analisar)
- [ ] `ActivitySelfReview` (Avaliar)
- [ ] `ActivitySpellWord` (Criar)

### 2. Sistema de Rotas
```
/home              → Mapa de trilhas
/trail/:id         → Página da trilha (escolher Explorar/Treinar)
/trail/:id/:stage  → StagePlayer (joga as atividades)
```

### 3. Persistência de Progresso
- Hook `useProgress()` para salvar no `localStorage`
- Backend opcional para sync multi-dispositivo

### 4. Trilhas de Palavras (Fase 6+)
```typescript
export const saudacoesTrail: TrailConfig = {
  theme: "GREETINGS",
  type: "WORDS",
  vocabulary: ["OLÁ", "TCHAU", "BOM DIA", ...]
};
```

---

## 🎨 Design System

### Cores da Marca (BRAND)
```typescript
{
  blue: "#173a7a",      // Azul principal
  blueLight: "#2d68c4", // Azul claro
  cream: "#fffaf2",     // Creme (fundo)
  yellow: "#f5be3a"     // Amarelo (destaque)
}
```

### Componentes de Feedback
- `<Confetti />` - Animação de vitória
- `<FeedbackOverlay />` - Alvo vs Detectado
- `<VictoryMessage />` - "Parabéns!"
- `<ConnectionStatus />` - Latência + Status WS

---

## 🧪 Como Testar

```bash
# Frontend (porta 5173)
cd librAI
npm run dev

# Backend (porta 8000)
cd back
uv run fastapi dev main.py
```

Acesse: http://localhost:5173

A aplicação carrega automaticamente a **Fase Treinar da Trilha Fazenda** com 3 atividades:
1. Quiz (placeholder)
2. Associar (placeholder)
3. **Fazer o sinal** (funcional com IA!)

---

## 📊 Exemplo de Infográfico Automático

Com essa arquitetura, você pode gerar visualizações assim:

```typescript
// Quantas atividades de cada nível por trilha?
alphabetTrails.map(trail => ({
  nome: trail.name,
  bloom: {
    REMEMBER: trail.stages.flatMap(s => s.activities).filter(a => a.bloomLevel === "REMEMBER").length,
    APPLY: trail.stages.flatMap(s => s.activities).filter(a => a.bloomLevel === "APPLY").length,
    // ...
  }
}));
```

Resultado:
```
Fazenda: 1x Lembrar, 1x Compreender, 1x Aplicar
Feira:   0x Lembrar, 0x Compreender, 1x Aplicar
...
```

---

## 💡 Filosofia

> **"Metodologia em dados, React como motor"**

Ao separar O QUE ensinar (dados) de COMO ensinar (componentes), a plataforma se torna:
- **Escalável**: adicionar conteúdo = adicionar objetos
- **Testável**: dados podem ser validados independentemente
- **Analítica**: progresso e competências rastreáveis automaticamente

---

Feito com 💛 por LibrAI Team
