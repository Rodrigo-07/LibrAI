# Treinamento com o dataset de Libras

O treinamento usa as imagens do [dataset privado LibraAIdata](https://huggingface.co/datasets/rodrigo-07/LibraAIdata). Com a CLI `hf` instalada e uma conta com acesso de leitura, execute a partir da raiz do projeto:

```sh
hf auth login
cd testeMP/testeComDataset
uv run --locked training.py
```

O script baixa a revisão fixada de forma reproduzível no cache do Hugging Face, gera `dataset_mediapipe.csv` e treina `alphabet_rf2.joblib` no diretório atual. Para usar outra versão, passe `--revision <commit>`. Para treinar com o CSV existente, use `--reuse-csv`.

Em CI, disponibilize o secret `HF_TOKEN` apenas na etapa de treinamento. A publicação do frontend e a execução da API com o modelo já treinado dispensam acesso ao dataset.

Para vídeos de palavras e expressões do V-Librasil, consulte o [treinamento dos encoders temporais](temporal/README.md).
