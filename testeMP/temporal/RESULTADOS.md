# Reconhecimento de palavras e expressões em Libras · V-Librasil

> O primeiro quadro descreve o experimento inicial com Transformer. Para a rede CNN + Transformer da aplicação e a comparação geométrica, consulte a [arquitetura atual](../../librAI/ARCHITECTURE.md).

O Transformer acertou **12 de 1.359 clipes (0,88%)** ao reconhecer sinais de uma pessoa que ficou fora do treino e da validação. Esta execução (`p0-fold3`, dezembro de 2026) avalia uma palavra ou expressão por clipe, com o início e o fim já definidos pelo vídeo.

## Resultados

| Medida | Validação · Articulador2 | Teste · Articulador3 |
| --- | ---: | ---: |
| Primeira previsão correta (top-1) | 23 de 1.357 (1,69%) | 12 de 1.359 (0,88%) |
| Resposta entre as cinco primeiras (top-5) | Sem registro no histórico | 30 de 1.359 (2,21%) |
| F1 macro (escala de 0 a 1) | 0,009499 | 0,003990 |

As duas colunas usam os pesos da **época 49**, escolhida pelo maior F1 macro na validação. O F1 macro dá o mesmo peso a cada classe presente na partição avaliada. Com 1.361 classes possíveis, um palpite uniforme teria probabilidade de acerto de aproximadamente 0,073% no top-1.

## Dados e protocolo

Dos 4.086 clipes listados, 4.077 foram processados e nove arquivos de vídeo estavam ausentes. Cada articulador aparece em uma única partição. Todas as classes presentes na validação e no teste tinham um exemplo no treino.

| Partição | Pessoa | Clipes | Classes distintas |
| --- | --- | ---: | ---: |
| Treino | Articulador1 | 1.361 | 1.361 |
| Validação | Articulador2 | 1.357 | 1.357 |
| Teste | Articulador3 | 1.359 | 1.359 |

O modelo recebeu sequências dos pontos das duas mãos, amostradas a até 12 instantes por segundo, com até 64 instantes por clipe. O Transformer usou largura 96, duas camadas e quatro cabeças. O treino em CPU completou 50 épocas com lotes de 16 e semente 42.

## Interpretação

A perda de treino caiu de 7,3919 para 0,8479. Mesmo na melhor época de validação, o modelo reconheceu menos de 2% dos clipes do segundo articulador. Com uma única execução de cada sinal no treino, há pouca evidência sobre como o mesmo sinal varia entre pessoas. A avaliação cobre um articulador de teste e indica desempenho insuficiente para corrigir sinais pela webcam. O reconhecimento de sinais encadeados em vídeo contínuo exige uma avaliação própria.

<details>
<summary>Histórico das 50 épocas</summary>

| Época | Perda de treino | Top-1 na validação | F1 macro na validação (0 a 1) |
| ---: | ---: | ---: | ---: |
| 1 | 7,3919 | 0,07% | 0,000007 |
| 2 | 7,2496 | 0,22% | 0,000061 |
| 3 | 7,1753 | 0,22% | 0,000089 |
| 4 | 7,0706 | 0,37% | 0,000297 |
| 5 | 6,9221 | 0,29% | 0,000413 |
| 6 | 6,7600 | 0,37% | 0,000243 |
| 7 | 6,5909 | 0,22% | 0,000233 |
| 8 | 6,4323 | 0,22% | 0,000768 |
| 9 | 6,2591 | 0,29% | 0,000575 |
| 10 | 6,0985 | 0,44% | 0,000438 |
| 11 | 5,9746 | 0,52% | 0,001576 |
| 12 | 5,8195 | 0,59% | 0,001296 |
| 13 | 5,6903 | 0,59% | 0,001858 |
| 14 | 5,5426 | 0,66% | 0,002989 |
| 15 | 5,4241 | 0,59% | 0,000859 |
| 16 | 5,2923 | 0,52% | 0,001490 |
| 17 | 5,1569 | 0,59% | 0,001677 |
| 18 | 5,0246 | 0,66% | 0,002616 |
| 19 | 4,8680 | 0,74% | 0,002605 |
| 20 | 4,7673 | 0,66% | 0,002089 |
| 21 | 4,6225 | 0,96% | 0,003184 |
| 22 | 4,4791 | 1,03% | 0,003842 |
| 23 | 4,3332 | 0,96% | 0,003829 |
| 24 | 4,1969 | 1,03% | 0,002716 |
| 25 | 4,0581 | 1,25% | 0,005388 |
| 26 | 3,9158 | 1,33% | 0,005448 |
| 27 | 3,7747 | 1,25% | 0,005078 |
| 28 | 3,6232 | 1,18% | 0,005101 |
| 29 | 3,4838 | 1,18% | 0,003837 |
| 30 | 3,3402 | 1,33% | 0,005615 |
| 31 | 3,1848 | 1,18% | 0,005610 |
| 32 | 3,0620 | 1,18% | 0,005023 |
| 33 | 2,8914 | 1,25% | 0,005985 |
| 34 | 2,7697 | 1,40% | 0,006680 |
| 35 | 2,6026 | 1,18% | 0,005620 |
| 36 | 2,4941 | 1,25% | 0,006013 |
| 37 | 2,3287 | 1,25% | 0,005562 |
| 38 | 2,1844 | 1,40% | 0,007043 |
| 39 | 2,0565 | 1,47% | 0,008031 |
| 40 | 1,9226 | 1,40% | 0,006723 |
| 41 | 1,7968 | 1,33% | 0,006325 |
| 42 | 1,6793 | 1,40% | 0,007051 |
| 43 | 1,5533 | 1,47% | 0,007571 |
| 44 | 1,4299 | 1,55% | 0,008383 |
| 45 | 1,3339 | 1,40% | 0,008106 |
| 46 | 1,2269 | 1,33% | 0,006903 |
| 47 | 1,1214 | 1,47% | 0,008855 |
| 48 | 1,0174 | 1,55% | 0,008953 |
| 49 | 0,9260 | 1,69% | 0,009499 |
| 50 | 0,8479 | 1,40% | 0,008413 |

</details>

## Feedback do sinal

Medições de `evaluate_feedback.py` com as execuções `app-train-test1`, `app-train-test2` e `app-train-test3` (cada uma reserva um articulador) e as referências dos 30 sinais do V-Librasil usados na plataforma. Em cada rodada, o clipe do articulador reservado é comparado com os outros dois.

| Medida | Resultado |
| --- | --- |
| Separar o sinal pedido dos outros 29 (AUC do classificador entre os sinais da plataforma) | 0,965 |
| Sinais corretos aceitos com 5% de sinais trocados aceitos | 86% |
| Sinais corretos aceitos com 1% de sinais trocados aceitos | 77% |
| Regra usada na plataforma (confiança de pelo menos 0,2) | aceita 78% dos corretos e 1,1% dos trocados |
| Separar só pela distância às referências (AUC) | 0,840 |
| Clipes corretos que recebem algum aviso | 38% |

| Erro injetado no clipe | Apontado pelo feedback |
| --- | --- |
| Mão abaixo do lugar do sinal | 74% |
| Mão acima do lugar do sinal | 84% |
| Forma da mão trocada | 90% |
| Mão girada | 94% |
| Segunda mão removida | 71% |
| Movimento encolhido | 40% |

O classificador sozinho quase não muda de resposta quando a mão é deslocada ou o movimento é encolhido; por isso o veredito combina o classificador com a comparação geométrica. Os 38% de avisos em clipes corretos são um teto pessimista: cada clipe foi comparado com apenas dois articuladores, e alguns sinais têm variantes entre eles. Na plataforma, o aviso aparece como sugestão e o acerto continua valendo. Os números vêm de três sinalizadores adultos em estúdio; a qualidade com crianças e webcams de casa precisa de avaliação própria.

## Origem dos valores

O cache local contém a contagem de vídeos em `artifacts/cache/manifest.json`. Na pasta local `artifacts/p0-fold3/`, a divisão por pessoa está em `split.json`, a configuração em `config.json`, o histórico em `history.jsonl` e a avaliação final em `test.json`. Os caminhos partem de `testeMP/temporal/`. [Instruções para reproduzir a execução](README.md)
