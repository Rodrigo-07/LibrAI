# LibrAI - Mapa de Trilhas 🗺️

## ✅ O que foi implementado

### 1. **Tela de Mapa de Trilhas** (`TrailMap.tsx`)
Inspirada no Khan Kids, mostra todas as 5 fases do alfabeto em uma trilha visual:

- **Layout em zigue-zague** com linha conectora (estilo Khan Kids)
- **5 trilhas temáticas**:
  - 🐄 Fase 1 - Fazenda (A-E)
  - 🍎 Fase 2 - Feira (F-J)
  - 🏙️ Fase 3 - Cidade (K-O)
  - 🌳 Fase 4 - Floresta (P-T)
  - 🦉 Fase 5 - Escola (U-Z)
- **Cada card mostra**:
  - Banner colorido com tema
  - Nome do mascote
  - Letras que serão ensinadas
  - Número de fases e atividades
  - Botão "Começar Trilha"
- **Hover interativo** com animação scale e borda colorida
- **Barra de progresso** no header
- **Seção de competências** no final (Percepção Visual, Motricidade Fina, Autonomia)

### 2. **Tela de Detalhes da Trilha** (`TrailDetail.tsx`)
Quando o usuário clica em uma trilha, vê:

- **Hero Section** com o tema da trilha e mascote
- **Escolha entre 2 fases**:
  - 🎥 **Explorar** (vídeos introdutórios)
  - 🎮 **Treinar** (atividades interativas)
- **Lista completa de atividades** em cada fase com:
  - Número sequencial
  - Título e descrição
  - Nível de Bloom (badge)
- **Dica pedagógica** recomendando começar pelo Explorar
- **Botão "Voltar ao Mapa"**

### 3. **Sistema de Navegação** (`App.tsx`)
Fluxo completo implementado:

```
Mapa de Trilhas 
    ↓ (clica em trilha)
Detalhes da Trilha (escolhe Explorar ou Treinar)
    ↓ (clica em fase)
Jogando Atividades (StagePlayer)
    ↓ (completa todas)
Volta ao Mapa 🎉
```

Com botões de navegação:
- ← Voltar ao Mapa (na tela de detalhes)
- ← Voltar (quando está jogando, volta para escolher outra fase)

---

## 🎨 Design System

### Cores por Trilha
- **Fazenda**: `#8b4513` (marrom terra)
- **Feira**: `#ff6347` (tomate vermelho)
- **Cidade**: `#4169e1` (azul urbano)
- **Floresta**: `#228b22` (verde floresta)
- **Escola**: `#ffa500` (laranja conhecimento)

### Cores da Marca
- **Azul Principal**: `#173a7a`
- **Azul Claro**: `#2d68c4`
- **Creme**: `#fffaf2`
- **Amarelo**: `#f5be3a`

---

## 🚀 Como testar

⚠️ **IMPORTANTE**: Você precisa atualizar o Node.js para versão 20.19+ ou 22.12+

### Opção 1: Usar NVM (recomendado)
```bash
# Instalar NVM se não tiver
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.0/install.sh | bash

# Instalar Node.js 20
nvm install 20
nvm use 20

# Verificar versão
node --version  # deve mostrar v20.x.x
```

### Opção 2: Atualizar Node.js manualmente
Baixe e instale a versão LTS do Node.js: https://nodejs.org/

### Depois de atualizar o Node.js:

```bash
# Terminal 1 - Backend
cd ~/Repos/IC-Cris/back
uv run fastapi dev main.py

# Terminal 2 - Frontend
cd ~/Repos/IC-Cris/librAI
npm run dev
```

Acesse: http://localhost:5173

---

## 🎮 Fluxo da Experiência do Usuário

1. **Tela inicial**: Mapa visual com 5 trilhas
2. **Clica em "Fase 1 - Fazenda"**
3. **Vê detalhes**: Escolhe entre Explorar (🎥) ou Treinar (🎮)
4. **Clica em "Treinar"**
5. **Joga 6 atividades em sequência**:
   - Quiz (placeholder - pula)
   - Associar (placeholder - pula)
   - **✋ Mostre o sinal!** (FUNCIONA com IA!)
   - Identificar erro (placeholder - pula)
   - Compare seu sinal (placeholder - pula)
   - Soletre palavras (placeholder - pula)
6. **Completa todas → volta ao mapa** 🎉

---

## 📊 Estrutura de Dados vs UI

### A metodologia está nos dados:
```typescript
// src/domain/trails/alphabetTrails.ts
fazendaTrail = {
  name: "Fase 1 - Fazenda",
  letters: ["A", "B", "C", "D", "E"],
  stages: [
    { mode: "EXPLORE", activities: [...] },
    { mode: "TRAIN", activities: [
      { bloomLevel: "REMEMBER", type: "QUIZ_RECOGNIZE_SIGN" },
      { bloomLevel: "UNDERSTAND", type: "MATCH_IMAGE_LETTER" },
      { bloomLevel: "APPLY", type: "SIGN_LETTER" }, // ✅ Funciona!
      { bloomLevel: "ANALYZE", type: "SPOT_ERROR" },
      { bloomLevel: "EVALUATE", type: "SELF_REVIEW" },
      { bloomLevel: "CREATE", type: "SPELL_WORD" }
    ]}
  ]
}
```

### O React só lê e renderiza:
- `TrailMap` lê `alphabetTrails[]` e mostra os cards
- `TrailDetail` lê `trail.stages[]` e mostra as fases
- `StagePlayer` lê `stage.activities[]` e toca em sequência
- `ActivityPlayer` decide qual componente usar baseado em `activity.type`

---

## 🎯 Fase 1 - Fazenda (Completa!)

### Explorar
- **Vídeo introdutório** com 5 animais:
  - 🐝 Abelha (A)
  - 🐂 Boi (B)
  - 🐴 Cavalo (C)
  - 🦕 Dinossauro (D)
  - 🐘 Elefante (E)

### Treinar - 6 Atividades (Taxonomia de Bloom)

| # | Atividade | Bloom | Status |
|---|-----------|-------|--------|
| 1 | 🎯 Qual sinal é esse? | Lembrar | 🚧 Placeholder |
| 2 | 🔗 Imagem → Letra → Sinal | Compreender | 🚧 Placeholder |
| 3 | ✋ Mostre o sinal! | Aplicar | ✅ **Funciona com IA!** |
| 4 | 🔍 Qual está errado? | Analisar | 🚧 Placeholder |
| 5 | 📹 Compare seu sinal | Avaliar | 🚧 Placeholder |
| 6 | 🎨 Soletre os animais | Criar | 🚧 Placeholder |

---

## 🔧 Próximos Passos

### 1. Implementar componentes faltantes
- [ ] `ActivityQuizRecognizeSign` (quiz múltipla escolha)
- [ ] `ActivityMatchImageLetter` (arrastar e soltar)
- [ ] `ActivitySpotError` (comparar 2 execuções)
- [ ] `ActivitySelfReview` (gravar e comparar)
- [ ] `ActivitySpellWord` (soletrar sequência de letras)

### 2. Vídeos introdutórios
- [ ] Criar vídeo da Fase Fazenda (A-E)
- [ ] Criar vídeos das outras 4 fases

### 3. Sistema de progresso
- [ ] Salvar no localStorage quais atividades foram completadas
- [ ] Atualizar barra de progresso no header
- [ ] Mostrar estrelas/badges nas trilhas completadas

### 4. Animações e feedback
- [ ] Adicionar mascote animado
- [ ] Sons de feedback (acerto/erro)
- [ ] Transições suaves entre telas

---

## 📱 Responsividade

Todas as telas foram desenvolvidas com design responsivo:
- ✅ Desktop (layout em 2 colunas)
- ✅ Tablet (layout adaptativo)
- ✅ Mobile (layout em coluna única)

---

## 💡 Destaques da Implementação

### 1. **Arquitetura Escalável**
- Adicionar nova trilha = criar objeto em `alphabetTrails.ts`
- Não precisa mexer em componentes React!

### 2. **Pedagogicamente Fundamentada**
- Toda atividade tem nível de Bloom mapeado
- Competências calculadas automaticamente
- Progressão: Lembrar → Compreender → Aplicar → Analisar → Avaliar → Criar

### 3. **UX Inspirada no Khan Kids**
- Trilha visual com números
- Cores temáticas por fase
- Animações suaves de hover
- Feedback visual claro

### 4. **Pronta para Analytics**
Como tudo é dados, você pode facilmente:
```typescript
// Quais competências a criança desenvolveu?
stage.activities
  .flatMap(a => competenciesByBloom[a.bloomLevel])
  
// Quanto tempo levou em cada atividade?
// (quando implementar tracking)

// Qual o nível de acerto em cada letra?
// (quando tiver histórico)
```

---

Feito com 💛 por LibrAI Team
