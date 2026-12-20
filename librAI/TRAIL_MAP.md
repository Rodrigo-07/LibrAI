# Trilhas, sessão e progresso

[Frontend](README.md) · [Arquitetura](ARCHITECTURE.md) · [Definição dos sinais](src/domain/routine/trails.ts)

O [mapa](src/pages/TrailMap.tsx) lê as trilhas de `src/domain/routine/trails.ts`. O identificador de uma trilha pode diferir do título exibido. Por exemplo, **Hora de comer** usa `jantar`.

| Grupo | Trilhas |
| --- | --- |
| Rotinas | Hora de acordar, Hora de comer, Como me sinto, Hora de dormir, Família e Escola |
| Alfabeto | Fazenda (A–E), Zoológico (F–J), Feira (K–O), Lanche (P–T) e Surpresas (U–Z) |

Nas trilhas do alfabeto, a figura ajuda a associar uma palavra à inicial. A abelha representa a letra A. O GIF mostra a letra do alfabeto manual.

## Exemplo de sessão

A [sessão](src/pages/TrailSession.tsx) organiza as atividades. Em **Hora de comer**, a ordem é ESTOU COM FOME, ÁGUA, MAIS, POR FAVOR, OBRIGADO e ACABOU.

1. **Ver.** A família observa o sinal. Quando há movimento correspondente, pode alternar entre a pessoa e o robô. A escolha fica ativa ao avançar entre sinais compatíveis.
2. **Reconhecer.** A criança escolhe a cena que corresponde ao sinal. Veja [as duas primeiras etapas](src/components/flow/steps.tsx).
3. **Fazer junto.** A família pratica e pode usar a câmera. [A etapa de prática](src/components/flow/StepFazerJunto.tsx) coordena a demonstração, a tentativa e a confirmação.
4. **Desafio.** A cada grupo, a criança ajuda o robô a lembrar os sinais. É possível rever o vídeo ou pular. Consulte o [desafio](src/components/flow/StepDesafio.tsx) e as [recompensas](src/components/flow/Rewards.tsx).
5. **Missão.** A família escolhe onde retomar os sinais fora da tela. A área da família acompanha o uso no cotidiano.

## Persistência e reinício

O [módulo de progresso](src/domain/routine/progress.ts) separa o uso sem conta do perfil selecionado. Com uma conta, a sessão também sincroniza os resultados com o serviço configurado. Cada confirmação, tentativa e sinal pulado tem significado próprio. Uma atividade pulada não equivale a um acerto.

O botão de seta circular pede confirmação antes de recomeçar a trilha. A ação remove o avanço dos sinais da trilha e volta a trancar suas caixas. Os enfeites ganhos permanecem. O reinício não apaga o histórico de tentativas da conta.

## Ao adicionar um sinal

- Escolha um identificador estável e confira a correspondência entre legenda, cena e vídeo. Alterar um identificador pode afetar o progresso salvo.
- Verifique a origem e as condições de uso do material. Para o robô, confira a entrada no [repertório](public/robo-sinais/index.json) e o movimento correspondente.
- Teste a atividade com e sem câmera. Confira telas pequenas, movimento reduzido, repetição e o caminho de volta ao mapa.
- Revise o sinal e suas variantes com pessoas fluentes em Libras. Uma animação tecnicamente estável ainda pode exigir ajustes linguísticos.
