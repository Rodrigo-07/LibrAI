# Como treinar os modelos da LibrAI

[Rodar a plataforma](../README.md#rodar-a-plataforma-no-computador) · [Treinar sinais em vídeo](temporal/README.md) · [Fontes e permissões](../docs/MATERIAIS.md)

## Quais dados baixar?

Escolha uma tarefa. A plataforma já possui modelos treinados e pode rodar sem baixar os conjuntos de treinamento.

| Objetivo | Dados necessários | Como começar |
| --- | --- | --- |
| Treinar letras estáticas | CSV local autorizado com 21 pontos por mão | Siga o exemplo abaixo. |
| Recriar o CSV de letras | [LibraAIdata](https://huggingface.co/datasets/rodrigo-07/LibraAIdata), privado | Requer permissão de leitura. |
| Reconhecer sinais em vídeo | [V-LIBRASIL](https://huggingface.co/datasets/ibmectech/v-librasil-raw) | [Baixar vídeos, extrair pontos e treinar do zero](temporal/README.md) |
| Pré-treinar o encoder em língua de sinais americana (ASL) | [GISLR no Kaggle](https://www.kaggle.com/competitions/asl-signs/data) e V-LIBRASIL para o ajuste em Libras | [Pré-treino e ajuste](temporal/README.md#4-pré-treinar-no-gislr-e-ajustar-no-v-librasil) |

Os vídeos do [INES](https://dicionario.ines.gov.br/) complementam as referências de movimento. O [SignVerse-2M](https://huggingface.co/datasets/SignerX/SignVerse-2M) alimenta o experimento de conversa por frases. Ambos são opcionais para treinar os classificadores. O [guia temporal](temporal/README.md) detalha esses usos nas seções 6 a 9.

## Treino de letras com dados locais

Instale o [uv](https://docs.astral.sh/uv/getting-started/installation/). Execute em Bash ou Zsh, na raiz do clone. O uv prepara o Python 3.12 e as dependências de `uv.lock`. O exemplo cria uma pasta de saída fora do Git para preservar os pesos originais.

```sh
ROOT="$PWD"
OUT="$ROOT/../Vlibras/letras"
mkdir -p "$OUT"
```

O CSV e os pesos dos experimentos ficam fora do Git. Escolha uma das duas opções no mesmo terminal.

**Com acesso às imagens privadas**, gere o CSV e treine o modelo. O script baixa uma revisão fixa e extrai os pontos com MediaPipe. Em CI, forneça `HF_TOKEN` apenas à etapa de treinamento.

```sh
uv tool install huggingface_hub
hf auth login
(cd "$OUT" && uv run --project "$ROOT/testeMP" --locked --python 3.12 "$ROOT/testeMP/testeComDataset/training.py")
```

**Com um CSV autorizado**, salve o arquivo em `$OUT/dataset_mediapipe.csv` com as colunas `label` e `f0` a `f62`. Para treinar sem baixar imagens, execute o comando abaixo.

```sh
(cd "$OUT" && uv run --project "$ROOT/testeMP" --locked --python 3.12 "$ROOT/testeMP/testeComDataset/training.py" --reuse-csv)
```

Cada linha contém a letra e 63 coordenadas normalizadas (X, Y e Z de 21 pontos). O script separa 20% dos exemplos para teste, preserva a proporção das classes e treina uma floresta aleatória com 600 árvores. Confira as métricas por letra no terminal e o arquivo `$OUT/alphabet_rf2.joblib`. Para guardar outra execução, mude `OUT` antes de repetir o bloco.

### Testar o modelo na API

No mesmo terminal, execute o comando abaixo. `MODEL_PATH` seleciona o arquivo recém-treinado para essa execução. O modelo padrão continua em `back/alphabet_rf.joblib`.

```sh
(cd back && MODEL_PATH="$OUT/alphabet_rf2.joblib" uv run --locked --python 3.12 uvicorn main:app --host 127.0.0.1 --port 8000)
```

Abra [a verificação da API](http://127.0.0.1:8000/health). Em outro terminal, siga o [guia de desenvolvimento](../docs/DESENVOLVIMENTO.md) para iniciar o frontend em modo local.

### Treinar o MLP usado no navegador

Com `ROOT` e `OUT` definidos pelo primeiro bloco, execute a comparação de classificadores. O uv inclui Matplotlib apenas nessa execução.

```sh
(cd "$OUT" && uv run --project "$ROOT/testeMP" --locked --python 3.12 --with matplotlib "$ROOT/testeMP/testeComDataset/train_with_evaluation.py" --csv dataset_mediapipe.csv)
```

Em `$OUT/runs/`, procure a pasta da execução com `summary_results.csv` e `alphabet_MLP.joblib`. O [exportador](../scripts/export_pages_mlp.py) espera um arquivo local em `testeMP/testeComDataset/runs/20250909_100231/alphabet_MLP.joblib`. Para substituir o modelo publicado, confira o caminho de entrada, a ordem das letras e a normalização. Compare as previsões de Python e JavaScript nas mesmas amostras antes de publicar `model.json` e `weights.bin` juntos. Consulte o [guia de publicação](../PAGES.md).
