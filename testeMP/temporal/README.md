# Reconhecimento temporal com V-Librasil

[Início](../../README.md) · [Guia de datasets](../README.md) · [Arquitetura atual](../../librAI/ARCHITECTURE.md) · [Resultados experimentais](RESULTADOS.md)

Este experimento treina um encoder para reconhecer uma palavra ou expressão por vídeo. A coluna `class` já é o alvo: “Abrir a porta” é uma classe inteira. O cache é compartilhado pelo Transformer inspirado em P0 e pela TCN. Ambos recebem as mesmas sequências das duas mãos. O MLP de letras é independente. Para executar a versão publicada sem refazer o treino, consulte o [guia do Pages](../../PAGES.md).

Os comandos abaixo partem da **raiz do clone da LibrAI**. A pasta irmã esperada é `../Vlibras/v-librasil/`, com `annotations.csv` e `videos/`. Ajuste esse caminho se necessário.

**Caminho rápido para o laboratório.** Use as etapas 1 e 2 até o ensaio de uma época. Depois siga para a etapa 5 com o modelo do ensaio. A etapa 3 compara arquiteturas experimentais. A etapa 4 explica a transferência de aprendizado.

## 1. Preparar o ambiente

Instale o [uv](https://docs.astral.sh/uv/getting-started/installation/) e use Bash ou Zsh.

```sh
cd testeMP/temporal
uv venv --python 3.12 .venv
uv pip install --python .venv/bin/python -r requirements.txt
.venv/bin/python -m unittest -v
```

Execute as próximas etapas desse mesmo diretório. As dependências são exclusivas do experimento. CPU é o padrão. Use `--device mps` no Mac Apple Silicon ou `--device cuda` em um ambiente PyTorch compatível com a GPU.

## 2. Extrair os pontos uma vez

Baixe o [V-LIBRASIL no Hugging Face](https://huggingface.co/datasets/ibmectech/v-librasil-raw). Se já tiver os arquivos, pule os dois primeiros comandos. Confira se `annotations.csv` e `videos/` estão lado a lado. O extrator procura cada MP4 pelo campo `video_name` e usa `video_id`, `class` e `user_id` para identificar o clipe, o sinal e a pessoa.

```sh
uv tool install huggingface_hub
hf download ibmectech/v-librasil-raw --repo-type dataset --local-dir ../../../Vlibras/v-librasil
.venv/bin/python extract.py ../../../Vlibras/v-librasil artifacts/cache
```

O extrator lê o FPS do MP4, amostra até 12 instantes por segundo e grava uma sequência compactada por clipe. Em cada instante usa o centro e a distância dos ombros para normalizar XY das duas mãos. Z é relativo ao pulso de cada mão e escalado pela largura dos ombros. Cada mão contribui com 63 coordenadas e um indicador de presença. O timestamp acompanha a sequência. Um instante sem detecção mantém seu lugar no tempo.

`artifacts/cache/manifest.json` associa as sequências aos vídeos, classes e sinalizantes e registra vídeos ausentes, ilegíveis ou sem detecção válida. Confira as exclusões antes de interpretar os resultados. A extração pode ser interrompida e repetida: cada NPZ é gravado atomicamente; arquivos válidos da mesma versão, tamanho e data são reaproveitados. Se o contrato de extração mudar, incremente `SCHEMA` em `data.py` antes de reutilizar um cache.

### Treinar o modelo de sinais do zero

Faça um ensaio curto para conferir o ambiente. Use uma pasta de saída nova a cada execução. O script recusa diretórios existentes para proteger resultados anteriores.

```sh
.venv/bin/python transfer.py artifacts/cache artifacts/ensaio --test-signer Articulador3 --trim-rest --focus sinais_do_app.txt --epochs 1 --device cpu
```

Confira `artifacts/ensaio/`. A configuração fica em `config.json`, as perdas em `history.jsonl` e as métricas em `test.json`. O arquivo `model.pt` guarda a rede completa e `encoder.pt` guarda os pesos que podem iniciar outro treinamento. Uma época serve para testar o fluxo.

Para treinar o **vl-scratch** com a configuração de 120 épocas, execute o comando abaixo. Na extração do projeto, 4.077 clipes ficaram disponíveis. Os articuladores 1 e 2 forneceram 2.718 clipes de treino e o terceiro ficou reservado para teste. O parâmetro `--focus` acrescenta métricas para 30 sinais sem restringir o vocabulário de treino.

```sh
.venv/bin/python transfer.py artifacts/cache artifacts/vl-scratch --test-signer Articulador3 --trim-rest --focus sinais_do_app.txt --epochs 120 --batch-size 64 --device cpu
```

### Cache de pré-treino com o GISLR

Esta etapa é opcional. Para continuar com o modelo treinado do zero, vá à seção 5.

O pacote `asl-signs` do Kaggle (Google Isolated Sign Language Recognition) traz cerca de 94 mil clipes de 250 sinais da língua de sinais americana, já em landmarks do MediaPipe Holistic. Aceite as regras na [página da competição](https://www.kaggle.com/competitions/asl-signs/data) e configure o token da API antes de baixar.

```sh
uvx kaggle competitions download -c asl-signs -p ../../../Vlibras/asl-signs
unzip -q ../../../Vlibras/asl-signs/asl-signs.zip -d ../../../Vlibras/asl-signs
.venv/bin/python convert_gislr.py ../../../Vlibras/asl-signs artifacts/cache-gislr-full --fps 12
```

Os clipes do GISLR são curtos: a mediana é de 23 quadros. Com `--fps 12`, cada quadro vira um instante e nenhum é descartado; o cache fica com 94.476 clipes de 250 sinais e 21 participantes. Sem essa opção, a amostragem a 12 instantes por segundo deixa uma mediana de 9 instantes por clipe. Em uma amostra de 1.500 clipes, as duas mãos aparecem juntas em 0,4% dos quadros, então esse cache ensina principalmente a forma e o movimento de uma mão.

O conversor lê `train.csv` e os Parquet de `train_landmark_files/`, mantém as mãos e os ombros e grava um cache com o mesmo contrato do extrator: `sign` vira a classe e `participant_id` vira o sinalizante. Depois da conversão, o `.zip` e os Parquet podem ser apagados. Arquivos listados em `train.csv` e ausentes da pasta entram em `skipped`, o que permite converter um download parcial.

O pacote não registra a taxa de quadros nem a proporção dos vídeos originais. O conversor assume 30 quadros por segundo e proporção 1; ajuste com `--fps` e `--aspect` se souber os valores. O pacote também não traz a visibilidade dos ombros, usada pelo extrator de vídeo para descartar instantes. Para treinar, escolha dois `participant_id` de `train.csv` para `--val-signer` e `--test-signer`.

## 3. Treinar e comparar

```sh
.venv/bin/python train.py artifacts/cache artifacts/p0-fold3 --arch transformer --val-signer Articulador2 --test-signer Articulador3
.venv/bin/python train.py artifacts/cache artifacts/tcn-fold3 --arch tcn --val-signer Articulador2 --test-signer Articulador3
```

Use uma pasta de saída nova para cada execução. O encoder processa até 64 instantes distribuídos ao longo do clipe, com máscara de padding e média temporal antes do classificador. O Transformer usa projeção de largura 96, posições senoidais baseadas no tempo, duas camadas e quatro cabeças. A TCN usa convoluções residuais dilatadas. A seleção de checkpoint usa F1 macro na validação; o teste é calculado ao fim com o checkpoint escolhido.

Para comparar arquiteturas, mantenha a mesma semente, o mesmo cache e as mesmas divisões. Para três folds, use (validação, teste) = (2, 3), (3, 1), (1, 2), passando IDs completos como nos comandos. Com três articuladores, isso deixa **uma pessoa no treino em cada fold**. Avalie a variação entre folds. Classes ausentes no treino são excluídas da avaliação de vocabulário fechado e seus vídeos são listados no relatório de divisão.

| Saída | Conteúdo |
| --- | --- |
| `split.json` | Vídeos, sinalizantes, classes e arquivos de cache por partição, além dos vídeos de classes desconhecidas |
| `config.json` + `best.pt` | Configuração, classes na ordem da saída e pesos do melhor encoder/classificador |
| `history.jsonl` | Perda de treino e métricas de validação por época |
| `test.json` | Época escolhida, top-1, top-5, F1 macro e F1 por classe com suporte no teste |

## 4. Pré-treinar no GISLR e ajustar no V-Librasil

`transfer.py` usa outro encoder e outras características. De cada mão ele lê a posição do pulso, a forma relativa ao pulso dividida pelo tamanho da mão e a presença; instantes sem mão são descartados e cada clipe é reamostrado para 32 instantes. O encoder repete duas vezes três blocos de convolução separável e um de atenção, com largura 192, no arranjo da solução vencedora do GISLR. O treino aplica espelho, rotação, escala, deslocamento, ruído e corte das pontas.

```sh
.venv/bin/python transfer.py artifacts/cache-gislr-full artifacts/gislr-pre40 --val-signer 26734 --test-signer 28656 --epochs 40 --batch-size 128 --device cpu
.venv/bin/python transfer.py artifacts/cache artifacts/vl-pre40 --init artifacts/gislr-pre40/encoder.pt --test-signer Articulador3 --trim-rest --focus sinais_do_app.txt --epochs 120 --batch-size 64 --device cpu
```

O primeiro comando grava `encoder.pt`; o segundo o reaproveita com `--init` e cria um classificador para as classes do V-Librasil. Sem `--val-signer`, todos os outros sinalizantes entram no treino e vale a última época. `--trim-rest` corta a posição neutra do início e do fim dos vídeos do V-Librasil. `--epochs 0` só avalia o encoder de `--init` por vizinho mais próximo, com os clipes de treino como referência. `--focus` recebe um rótulo por linha e acrescenta a `test.json` o acerto restrito a esses rótulos; `sinais_do_app.txt` lista os 30 sinais das rotinas da plataforma que têm vídeo no V-Librasil.

Use `--device mps` ou `cuda`: na CPU este encoder levou cerca de 8 segundos por lote de 128 clipes, contra 20 milissegundos na GPU de um Mac Apple Silicon.

Teste no Articulador3, treino com os Articuladores 1 e 2, 120 épocas (dezembro de 2026):

| Configuração | Top-1 em 1.361 classes | Top-5 | Top-1 entre os 30 sinais do app |
| --- | ---: | ---: | ---: |
| Encoder do GISLR congelado, vizinho mais próximo | 13,2% | — | — |
| Do zero, sementes 42 e 43 | 16,0% e 16,3% | 31,2% e 30,7% | 10 e 13 de 30 |
| Com pré-treino de 10 épocas, sementes 42 e 43 | 20,8% e 20,2% | 38,3% e 37,3% | 18 e 19 de 30 |
| Com pré-treino de 40 épocas, sementes 42 e 43 | 23,3% e 22,0% | 39,7% e 39,1% | 20 e 23 de 30 |

No GISLR, o pré-treino de 10 épocas chegou a 79,3% de top-1 no participante de validação e 54,6% no de teste; o de 40 épocas, a 81,7% e 57,2%. A linha do encoder congelado usa o pré-treino de 10 épocas; com 40 épocas o valor foi 13,4%. A coluna do app tem 30 clipes, um por sinal, então cada clipe vale 3,3 pontos. Todas as linhas avaliam uma única pessoa em vídeos de estúdio.

Repetindo o ajuste com o pré-treino de 40 épocas e a semente 42 para cada articulador de teste, o top-1 em todas as classes foi 26,7% (Articulador1), 26,4% (Articulador2) e 23,3% (Articulador3). Entre os 30 sinais do app, a soma dos três testes foi 67 de 90 no primeiro palpite e 75 de 90 entre os três primeiros.

### O que muda no app-test-extras?

O **vl-pre40** ajusta em Libras o encoder pré-treinado por 40 épocas em ASL. O **app-test-extras** parte do mesmo pré-treino e usa os 4.077 clipes do V-LIBRASIL no ajuste. O teste separa 41 clipes externos identificados como `Extras`. Esse cache adicional está fora do Git e o download do V-LIBRASIL sozinho é insuficiente para reproduzir a avaliação. Para comparar os três modelos já treinados, use os [pesos ONNX no navegador](../../README.md#rodar-a-plataforma-no-computador).

## 5. Testar com a webcam na plataforma

`serve.py` carrega uma ou mais execuções de `transfer.py` e atende a tela de teste da plataforma por WebSocket. Para cada quadro da webcam ele usa o mesmo rastreador e a mesma normalização do extrator; ao fim de uma gravação, monta o clipe e devolve os palpites de cada modelo.

```sh
.venv/bin/python serve.py artifacts/ensaio
```

Para comparar os dois treinos completos, use `.venv/bin/python serve.py artifacts/vl-pre40 artifacts/vl-scratch`. A primeira pasta define o modelo que dá o veredito. O servidor lê os arquivos PyTorch de cada execução.

Em outro terminal, a partir da raiz do repositório, inicie a plataforma com `npm --prefix librAI run dev` e abra `/#teste-sinais` na URL impressa pelo Vite (há um atalho no fim do mapa de trilhas). A tela mostra os sinais das rotinas, o vídeo de referência e a webcam. Escolha um sinal, toque em Gravar sinal e faça o sinal depois da contagem, começando e terminando com as mãos abaixadas. Os dois ombros precisam aparecer: o indicador sobre a câmera mostra o que o rastreador vê.

Para cada modelo, o resultado traz os cinco palpites entre os sinais da plataforma, os cinco entre todas as classes e a posição do sinal pedido. A faixa de instantes mostra quando as mãos foram vistas, e o placar da sessão soma, por modelo, os acertos no primeiro palpite e entre os três primeiros. Sinais das rotinas sem classe no modelo aparecem em cinza.

O servidor escuta em `ws://127.0.0.1:8001` e só aceita páginas abertas no mesmo computador. Use `--port` para trocar a porta e `VITE_SIGN_LAB_WS_URL` para apontar a tela para outro endereço. A CPU basta: em um Mac Apple Silicon, o rastreamento levou cerca de 30 milissegundos por quadro e a classificação de um clipe por três modelos, 150 milissegundos. Na versão publicada, o laboratório usa ONNX diretamente no navegador.

## 6. Dizer o que ajustar no sinal

`feedback.py` compara o clipe gravado com os vídeos de referência do sinal pedido e devolve o que ajustar, separado pelos parâmetros da Libras: mãos usadas, lugar do sinal, movimento, forma da mão e direção da mão. Ele corta o repouso, alinha os dois clipes no tempo, também testa o clipe espelhado (para quem sinaliza com a mão esquerda) e só aponta um desvio quando ele passa da variação medida entre os três articuladores de referência. A resposta traz no máximo três ajustes, uma nota de 0 a 100 por parâmetro e os dois esqueletos alinhados, que a plataforma desenha como replay.

Para gerar `artifacts/references.npz`, o script exige duas pastas de vídeos. Além do V-LIBRASIL, obtenha no [Dicionário do INES](https://dicionario.ines.gov.br/) os trechos indicados pelo campo `ines` de [app_signs.json](app_signs.json). Salve os arquivos em `../../../Vlibras/ines-app/videos/` com o padrão `<nome>Sm_Prog001.mp4`, por exemplo `bom1Sm_Prog001.mp4`. Confira os nomes necessários antes de executar o extrator. Para testar só a classificação, basta a etapa 5.

Encerre o servidor anterior com `Ctrl+C` e use a pasta do modelo que você treinou.

```sh
.venv/bin/python build_references.py ../../../Vlibras/v-librasil/videos ../../../Vlibras/ines-app/videos
.venv/bin/python serve.py artifacts/vl-scratch
```

Com `artifacts/references.npz` presente, `serve.py` aceita o campo `sign` (o id do sinal na plataforma) na mensagem `end` e acrescenta à resposta o `verdict` (`ok`, `quase` ou `tentar`) e o `feedback`. O veredito usa o classificador e um veto da comparação: a mão longe do lugar do sinal impede o acerto, porque o classificador quase não reage ao lugar. As mãos usadas ficam fora do veredito: quem faz com uma mão um sinal de duas ainda acerta. `send_video.py` envia um vídeo ao servidor como se fosse a webcam, para testar sem câmera.

`evaluate_feedback.py` mede três coisas: quantos clipes corretos recebem algum aviso, quantos erros injetados (mão deslocada, movimento encolhido, mão aberta ou girada, mão removida) são apontados e quão bem o conjunto separa o sinal pedido dos outros 29. [Resultados medidos](RESULTADOS.md#feedback-do-sinal)

## 7. Exportar o movimento para o robô

`export_robot_signs.py` rastreia o vídeo que a plataforma mostra (o `Articulador1` do V-Librasil) com o MediaPipe Holistic, a até 30 quadros por segundo, e grava um arquivo por sinal, a 15 quadros por segundo, em `librAI/public/robo-sinais/`. Sem `--signs`, exporta os sinais das rotinas (`app_signs.json`) e as palavras da conversa com o robô (`robot_vocab.json`); para o robô aprender outra palavra, acrescente nesse arquivo o id, a glosa, o nome do vídeo e um emoji. Cada quadro traz os 21 pontos de cada mão e os cotovelos, em larguras de ombro a partir do centro dos ombros. Falhas de rastreio de até 0,3 s são preenchidas e o clipe é cortado no trecho em que as mãos estão levantadas.

```sh
.venv/bin/python export_robot_signs.py --videos ../../../Vlibras/v-librasil/videos
.venv/bin/python export_robot_signs.py --videos ../../../Vlibras/v-librasil/videos --signs agua mae
```

Com `--signs`, só os sinais informados são refeitos e a lista da página mantém os demais. O robô da plataforma desenha a mão diretamente sobre esses pontos (um tubo por osso, uma esfera por articulação e a palma), em vez de girar os ossos de um esqueleto, e posiciona os braços do ombro até o pulso. A página `#robo-sinais` toca o robô no tempo do vídeo. Na conversa (`#conversa`), os sinais de uma frase são emendados: o arquivo de cada sinal traz quanto repouso há antes e depois (`lead` e `tail`), e a plataforma corta esse repouso e liga um sinal ao outro. A expressão do rosto fica de fora e a profundidade entre as duas mãos é estimada.

Após reexportar o sinal de Oi, confira os quadros-chave e siga as [instruções de estabilização](../../librAI/README.md#cuidados-com-a-experiência-visual).

## 8. Testar frases contínuas do SignVerse-2M

O [SignVerse-2M](https://huggingface.co/datasets/SignerX/SignVerse-2M) reúne pontos do DWPose e legendas de vídeos públicos em mais de 55 línguas de sinais, com licença CC BY-NC 4.0. Para Libras (`bzs`) há 839 vídeos, cerca de 101 horas segundo o YouTube-SL-25, de onde vêm os vídeos. `convert_signverse.py` transforma cada trecho de legenda de uma amostra em uma frase para o robô:

```sh
mkdir amostra && tar -xf Sign_DWPose_NPZ_000489.tar -C amostra
.venv/bin/python convert_signverse.py amostra
```

As frases vão para `librAI/public/robo-frases/`, que fica fora do Git por serem pontos de pessoas reais, e aparecem na página `#robo-sinais` com a legenda em português. Os pontos do conjunto são 2D, então a mão do robô fica sem profundidade. O arquivo de quadros usa pickle; o conversor só aceita arrays do numpy ao abri-lo. Legendas com todos os trechos do mesmo tamanho são marcadas como `uniforme`: foram divididas por igual e não acompanham os sinais.

## 9. Montar o banco de frases para a conversa

`build_phrase_bank.py` baixa, um a um, os 98 arquivos `.tar` do SignVerse-2M que têm vídeos de Libras (cerca de 49 GB no total), converte as frases de cada vídeo e apaga o arquivo baixado:

```sh
.venv/bin/python build_phrase_bank.py --jobs 4
```

O resultado vai para `back/frases/`, fora do Git: um `.npy` por vídeo, com os pontos 2D das duas mãos a 12 quadros por segundo, e `index.jsonl`, com uma linha por frase (legenda, duração, se a legenda acompanha os sinais e onde a frase está no `.npy`). Ficam os trechos de 1,5 a 10 segundos em que o corpo e as mãos aparecem. O comando pode ser interrompido e retomado: `done.txt` guarda os arquivos já convertidos. Com `--limit 2`, baixa só dois arquivos para um teste rápido. O download usa o `curl` do sistema; uma conexão parada por um minuto é abandonada e retomada de onde o arquivo parou.

Na execução de 13 de dezembro de 2026, os 98 arquivos renderam 42.330 frases de 797 vídeos, cerca de 56 horas de sinalização, em 398 MB. Os outros 42 vídeos não tinham trechos aproveitáveis. Em 336 frases a legenda foi dividida por igual (`uniforme`); a conversa só as usa quando não há outra.

A API lê esse banco e serve a busca e a conversa de `#conversa-frases` ([rotas](../../back/README.md)). `test_signverse.py` confere que um banco escrito pelo conversor é lido pela API.

## Limite para uso contínuo

Esta etapa aprende **qual expressão está no clipe**. O classificador fechado sempre distribui o escore entre as classes conhecidas. Para usar a webcam continuamente, o próximo experimento precisa de janelas temporais, rejeição de pausas e gestos desconhecidos, e avaliação de inícios, fins e repetições em gravações contínuas de pessoas novas. A primeira execução do Transformer acertou 12 de 1.359 clipes do articulador reservado para teste. [Resultados e histórico das 50 épocas](RESULTADOS.md)
