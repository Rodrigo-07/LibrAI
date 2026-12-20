# Plataforma React da LibrAI

[Início](../README.md) · [Guia local](../docs/DESENVOLVIMENTO.md) · [Arquitetura](ARCHITECTURE.md) · [Mapa das trilhas](TRAIL_MAP.md)

A interface usa React, TypeScript e Vite. O ponto de entrada é [main.jsx](src/main.jsx). [App.tsx](src/App.tsx) escolhe a tela e abre os laboratórios sob demanda.

## Comandos

Execute dentro de `librAI/` após `npm ci`.

| Comando | Resultado |
| --- | --- |
| `npm run dev` | Vite com atualização automática. O protótipo usa as APIs locais. |
| `npm run build` | Gera `dist/` para o modo padrão. |
| `node scripts/fetch-models.mjs` | Baixa e verifica modelos e referências em `.temporal/`. |
| `npm run build:pages` | Substitui o conteúdo gerado em `../pages/plataforma/`. Baixe os modelos antes. |
| `npm run art:landing` | Atualiza os desenhos da landing a partir dos componentes. Revise as imagens geradas antes do commit. |

## Onde editar

| Alteração | Arquivos |
| --- | --- |
| Sinais, vídeos e rotinas | [trails.ts](src/domain/routine/trails.ts), [SignMedia.tsx](src/components/flow/SignMedia.tsx) e [SignView.tsx](src/components/flow/SignView.tsx) |
| Mapa e sessão | [TrailMap](src/pages/TrailMap.tsx), [TrailSession](src/pages/TrailSession.tsx) e [etapas](src/components/flow/) |
| Prática e dicas | [CoachPractice](src/components/coach/CoachPractice.tsx) e [useSignClip](src/hooks/useSignClip.ts) |
| Robô e movimentos | [Renderizador WebGL](src/components/mascot/robot3d.ts), [estabilização](src/components/mascot/stabilizeMotion.ts) e [repertório](public/robo-sinais/index.json) |
| Conversa por sinais e busca de frases | [ChatPage](src/pages/ChatPage.tsx), [PhraseChatPage](src/pages/PhraseChatPage.tsx) e [roteiro](src/domain/conversa/script.ts) |
| Família e contas | [FamilyPage](src/pages/FamilyPage.tsx), [AccountPage](src/pages/AccountPage.tsx) e [serviços](src/services/) |

## Cuidados com a experiência visual

Mantenha as mãos, o rosto e os controles visíveis em tela pequena. Teste o sinal sem áudio e com movimento reduzido. Mostre a opção de alternar apenas quando as duas fontes estiverem disponíveis. Na conversa por sinais, o vídeo reproduz os clipes em sequência. Na conversa por frases, muitos trechos só têm trajetórias.

Ao reexportar o clipe de “Oi”, verifique as poses originais antes de aplicar [o ajuste específico](scripts/fix-oi-motion.mjs). O script modifica `public/robo-sinais/oi.json`. Rode [os testes dos movimentos](scripts/test-robot-motion.mjs) e revise também a animação com uma pessoa fluente em Libras.
