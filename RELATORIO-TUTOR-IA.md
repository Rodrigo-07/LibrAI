# Relatório: tutor com IA, robô 3D, contas e painel da escola

Branch local `claude/new-feats` (sem push), criada a partir da `master`. Este relatório conta o que foi construído durante a noite de 12 para 13 de dezembro de 2026, o que foi medido, o que ficou sem verificar e as ideias que surgiram.

## Resumo

A criança pratica uma palavra das rotinas e um robô em 3D conduz a vez dela: acena, conta 3, 2, 1 nos dedos, olha o sinal e responde com uma figura e um replay das mãos dela sobre as mãos do vídeo de referência. O adulto lê em texto o que ajustar. O responsável tem um espaço próprio para consultar sinais, treinar com nota por parâmetro e conversar com um tutor. A família cria conta, cadastra as crianças e pode compartilhar os resultados com a escola, que tem um painel com as crianças vinculadas.

Tudo roda no protótipo com servidor (React + API + servidor de sinais). A versão do Pages continua como estava.

## O que dá para testar

| Pedido | O que foi feito | Onde ver |
| --- | --- | --- |
| O modelo mostrar o que errou e dizer como arrumar | Comparação do clipe com os vídeos de referência por parâmetro da Libras (mãos, lugar, movimento, forma e direção da mão); até três ajustes, nota por parâmetro e replay dos esqueletos | Etapa Praticar de qualquer palavra das rotinas; `testeMP/temporal/feedback.py` |
| Camada de LLM dizendo as melhorias | O Gemini reescreve os ajustes medidos numa dica curta para o adulto; sem chave, vale o texto das regras | Faixa "Para o adulto" e "Dica do tutor"; `back/llm.py` |
| Visão de aprendizado dos pais | Espaço do adulto: busca de sinais, ficha medida do sinal, treino com a câmera, conversa com o tutor | Para a família → Abrir o espaço do adulto |
| IA animada que interage com a criança | Robô 3D desenhado em WebGL, com 11 estados (acenar, contar nos dedos, olhar, pensar, comemorar, incentivar, apontar) | Etapa Praticar; galeria em `/#mascote` no modo de desenvolvimento |
| Conta, criança vinculada ao responsável | Cadastro de família ou escola, crianças por apelido, progresso separado por criança e sincronizado | Botão Entrar no mapa de trilhas |
| Visão da escola | Painel com famílias vinculadas por código, crianças, sinais que pedem prática e ajustes mais frequentes | Entrar com uma conta de escola |
| Salvar os resultados e gerar insights | Cada tentativa com a câmera é guardada; a página Para a família e o painel da escola mostram números e uma leitura escrita pelo tutor | Para a família → Como a criança está aprendendo |

Para apresentar com o painel já preenchido, `back/seed_demo.py` cria uma escola, três famílias e duas semanas de prática inventada. Os comandos para ligar os três processos estão no [README](README.md#experimentar-o-robô-que-mostra-o-que-ajustar-as-contas-e-o-painel-da-escola).

## Como o feedback do sinal funciona

1. O servidor de sinais guarda, a cada quadro, os pontos das mãos e a posição do nariz e da boca em relação aos ombros.
2. Ao fim da gravação, `feedback.py` corta o repouso e o transporte da mão, reduz o trecho do sinal a 32 instantes e mede, por instante: mãos visíveis, altura da mão em relação à cabeça, extensão de cada dedo, pinça, direção dos dedos e lado da palma.
3. O clipe é alinhado no tempo (DTW) com cada vídeo de referência do sinal, também na versão espelhada para quem sinaliza com a mão esquerda. Fica a referência mais próxima.
4. Cada desvio é dividido pela variação medida entre os três articuladores de referência para aquele sinal. Só vira aviso o que passa dessa tolerância.
5. O veredito combina o classificador (`app-test-extras`) com a comparação: confiança de pelo menos 0,2 entre os sinais da plataforma aceita o sinal, e a mão longe do lugar impede o acerto. Desde 14/12/2026, uma mão faltando não impede mais o acerto nem aparece como ajuste na prática.
6. A tela mostra um ajuste por vez para a criança, como figura, e o replay destaca o parâmetro em questão. O adulto recebe o texto.

## O que foi medido

Avaliação com um articulador reservado por rodada (`evaluate_feedback.py`, três rodadas, 30 sinais).

| Medida | Resultado |
| --- | --- |
| Separar o sinal pedido dos outros 29 (AUC) | 0,965 |
| Corretos aceitos com 5% de trocados aceitos | 86% |
| Regra usada (confiança de pelo menos 0,2) | aceita 78% dos corretos e 1,1% dos trocados |
| Erro de forma da mão apontado | 90% |
| Mão girada apontada | 94% |
| Mão acima ou abaixo do lugar apontada | 84% e 74% |
| Segunda mão faltando apontada | 71% |
| Movimento encolhido apontado | 40% |
| Clipes corretos que recebem algum aviso | 38% |

Três achados orientaram o desenho:

- **O classificador quase não reage ao lugar da mão nem ao tamanho do movimento.** Deslocar a mão ou encolher o movimento pouco muda a resposta dele. Por isso o "o que ajustar" vem da geometria, e o classificador decide só "foi o sinal ou não".
- **Trocar um parâmetro do clipe pelo da referência e ver se o classificador melhora** (uma forma de perguntar ao modelo o que está errado) não ordenou bem os erros. Ficou só na avaliação.
- **Os 38% de avisos em clipes corretos** vêm de comparar com apenas dois articuladores e de sinais com variantes. Na interface, um sinal aceito continua aceito e o aviso aparece como sugestão.

## Decisões sobre a IA

- **O LLM escreve; quem mede é o detector.** O Gemini recebe a lista fechada de ajustes já medidos e reescreve para o adulto. Sem ajuste, ele não é chamado. A literatura de feedback em língua de sinais aponta que modelos de linguagem inventam correções quando leem o sinal direto, e os modelos multimodais atuais leem sinais mal sem treino específico.
- **Um ajuste por vez para a criança, sem tela de "errado".** A referência foram os tutores Learn2Sign e CopyCat: mostrar um erro, repetir o vídeo do modelo, incentivar.
- **O robô não sinaliza.** A comunidade surda prefere sinalizadores humanos a avatares, e a qualidade de avatar de Libras gerado na hora ainda é discutida. O robô chama a atenção, conta, aponta e comemora; quem mostra o sinal é o vídeo humano do V-Librasil ou do INES.
- **Atenção em sequência.** Uma criança surda não olha para dois lugares ao mesmo tempo. O robô age antes e depois da gravação e aponta para o vídeo quando é hora de olhar para ele.
- **Modelo rápido.** `gemini-flash-lite-latest` respondeu em cerca de 1,4 segundo. Os modelos maiores levaram de 20 a 30 segundos, tempo demais para uma criança esperar.
- **Privacidade.** O pedido ao Gemini leva o nome do sinal, os ajustes e os números do resumo. Nomes, e-mails e imagens ficam fora. A escola só vê famílias que digitaram o código dela, e a família pode desfazer o vínculo. A câmera envia quadros apenas ao servidor de sinais local.

## O que foi verificado e o que não foi

Verificado:

- 15 testes do modelo temporal e do feedback, e 35 testes da API de contas, passando.
- `npm run build` e `npm run build:pages` concluídos.
- No navegador, pelo fluxo da pessoa: criar conta de família, cadastrar criança, praticar na trilha com o robô (resultado "tentar de novo" com replay e dica, e acerto com avanço automático para a comemoração), espaço do adulto com notas por parâmetro e dica do Gemini, conversa com o tutor, leitura do aprendizado, vínculo por código e painel da escola. Layout conferido em 375 px de largura.

Não verificado:

- **Nenhum teste com webcam real nem com pessoas.** O ambiente de teste não tem câmera. Os quadros enviados ao servidor nos testes de tela vieram de vídeos do V-Librasil, que são dos mesmos articuladores das referências; as notas próximas de 100 nesses testes não representam uma criança em casa. Este é o primeiro teste a fazer.
- A animação do robô foi conferida por imagens de cada estado; o movimento contínuo ficou a 2 quadros por segundo no painel de teste e precisa de um olhar num navegador comum.
- O projeto não tem verificação de tipos do TypeScript configurada; o build do Vite não confere tipos.
- Tolerâncias e veredito foram calibrados com três adultos em estúdio. Mãos pequenas, enquadramento de celular e luz de casa podem pedir novos limites.

## O que precisa da sua decisão

1. **Juntar com a branch `codex/new-feats`.** O Codex trabalhou na pasta principal do repositório durante a mesma noite e também fez conta de família e escola, um caderno do responsável e um ensaio com o robô. Para não misturar o trabalho, esta branch ficou num worktree separado (`.claude/worktrees/new-feats`). As duas partem da `master` e tocam arquivos em comum (`progress.ts`, `useSignClip.ts`, `serve.py`, `StepFazerJunto.tsx`, `FamilyPage.tsx`, `TrailMap.tsx`), então a união pede uma escolha por área. O que só existe aqui: feedback por parâmetro com tolerâncias medidas, replay dos esqueletos, robô 3D, tutor em conversa, painel da escola com leitura por criança e a avaliação com erros injetados.
2. **Biblioteca 3D.** O AGENTS.md pede confirmação antes de uma dependência de produção, então o robô foi escrito em WebGL puro, sem `three`. Se você aprovar a dependência, dá para trocar por um modelo pronto, como o RobotExpressive (licença CC0), com animações mais ricas.
3. **Banco e chaves.** O banco fica em `back/librai.db`, fora do Git. O tutor lê a `GEMINI_KEY` do `.env` da raiz só em tempo de execução; as outras duas chaves não foram usadas.

Dois detalhes do ambiente: o arquivo `artifacts/references.npz` foi criado na pasta `testeMP/temporal/artifacts` do repositório principal, porque o worktree aponta para ela por link e a pasta está fora do Git; e o arquivo `.claude/launch.json` do worktree tem uma configuração local de teste que ficou sem commit.

## Ideias para as próximas etapas

- **Gravar um pequeno conjunto com crianças e famílias** (com consentimento) para recalibrar as tolerâncias e medir os avisos indevidos fora do estúdio.
- **Levar o feedback para o navegador.** A comparação é geometria e DTW sobre pontos das mãos; com o MediaPipe do navegador e as referências exportadas em JSON, a prática com o robô funcionaria no Pages, sem enviar quadros.
- **Robô que espelha a criança.** Usar os pontos do corpo para o robô imitar a postura da criança enquanto espera, um jogo de atenção conjunta antes do sinal.
- **Expressão facial.** Vários sinais das rotinas (MEDO, TRISTE, DOR) dependem do rosto. Os pontos do rosto já chegam ao servidor; falta medir sobrancelhas e boca.
- **Revisão espaçada guiada pelos erros.** O resumo já sabe quais sinais e quais ajustes se repetem; a trilha pode trazer esses sinais de volta em dias alternados.
- **VLibras como apoio opcional para o adulto.** O widget oficial traduz texto para um avatar; a rota programática não é documentada, então serviria como link de consulta, com o aviso de que os vídeos humanos são a referência.
- **Validação por pessoa surda fluente.** As fichas medidas e os textos dos ajustes precisam da revisão de um consultor surdo antes de chegarem a famílias.
- **Relatório para a escola em PDF** e convites por turma, para a escola acompanhar um grupo de crianças ao longo do semestre.
