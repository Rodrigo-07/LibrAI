# Arquitetura da LibrAI

[Início](../README.md) · [Trilhas](TRAIL_MAP.md) · [Treinamento](../testeMP/temporal/README.md) · [Operação](../PAGES.md)

## Da câmera à orientação

No GitHub Pages, a interface React carrega os modelos no dispositivo. O fluxo abaixo mostra a prática de uma palavra das rotinas com referência disponível.

```mermaid
flowchart TD
  A[Câmera] --> B[MediaPipe Holistic]
  B --> C[Pontos das mãos e do corpo]
  C --> D[Sequência normalizada]
  D --> E[Encoder temporal CNN + Transformer]
  E --> F[Classificação do sinal]
  C --> G[Alinhamento temporal por DTW]
  H[Movimento de referência] --> G
  G --> I[Comparação de forma, posição, orientação e movimento]
  F --> J[Decisão da prática]
  I --> J
  J --> K[Resposta visual e orientação para o adulto]
```

O [worker de inferência](src/domain/temporal/inference.worker.ts) executa o modelo com ONNX Runtime Web. A [preparação dos pontos](src/domain/temporal/features.ts) e a [comparação geométrica](src/domain/temporal/feedback.ts) têm funções diferentes.

- **Reconhecimento.** O encoder transforma a sequência de posições em características do movimento. A rede classifica um sinal isolado. O vocabulário considerado pode ser restrito às opções da atividade.
- **Comparação.** O DTW (*Dynamic Time Warping*) alinha os instantes da tentativa e da referência, preservando a ordem. Assim, um movimento mais lento pode ser comparado à mesma fase do sinal original. Desvios geométricos ajudam a escolher uma dica.
- **Retorno.** A prática combina as informações disponíveis para orientar uma nova tentativa. O adulto pode consultar o detalhe e o replay. Uma nota de semelhança com o vídeo não é uma probabilidade de acerto nem uma avaliação linguística.

### Treino e inferência

O [treinamento temporal](../testeMP/temporal/transfer.py) permite iniciar o encoder do zero ou aproveitar pesos aprendidos com exemplos da língua de sinais americana (ASL). Ao ajustar o modelo em Libras, a rede aprende com o novo vocabulário. Na aplicação, cada modelo executa um único encoder com os pesos finais fixos.

| Modelo | Inicialização | Uso |
| --- | --- | --- |
| `app-test-extras` | Pré-treino em ASL e ajuste em Libras | Prática e primeiro modelo do laboratório |
| `vl-pre40` | Pré-treino em ASL | Comparação com transferência de aprendizado |
| `vl-scratch` | Pesos iniciais aleatórios | Comparação sem pré-treino |

No laboratório, os três modelos avaliam a mesma gravação. A [exportação](../testeMP/temporal/export_browser.py) prepara os modelos e as referências para o navegador. Ao comparar resultados, informe o modelo, o conjunto de teste, os articuladores e o número de sinais candidatos. Os [resultados do experimento inicial](../testeMP/temporal/RESULTADOS.md) incluem outro protocolo.

### Letras

O classificador de letras usa os 21 pontos de uma mão e três coordenadas por ponto. A [implementação no navegador](../pages/predict.mjs) centraliza as coordenadas no pulso e normaliza a escala. O MLP usa duas camadas ocultas de 256 e 128 unidades e distingue 21 letras estáticas. A [API Python](../back/main.py) usa um Random Forest para o mesmo tipo de tarefa.

O [experimento de setembro de 2025](../testeMP/testeComDataset/runs/20250909_100231/best_model.json) registrou 97,18% de acurácia para o MLP de letras. Esse resultado se aplica àquela avaliação, sem extrapolação para palavras ou crianças em casa.

## Como o robô sinaliza

1. O [exportador](../testeMP/temporal/export_robot_signs.py) extrai das gravações os pontos das mãos e as referências corporais. O [repertório](public/robo-sinais/index.json) associa cada sinal ao seu arquivo de movimento.
2. A [montagem da frase](src/domain/conversa/phrase.ts) ajusta a taxa de quadros, faz transições e marca o tempo de cada sinal. A [estabilização](src/components/mascot/stabilizeMotion.ts) suaviza o pulso e as posições relativas dos dedos.
3. O [renderizador WebGL](src/components/mascot/robot3d.ts) posiciona braços, mãos e dedos. A profundidade estimada e os limites das expressões faciais tornam importante consultar também o vídeo humano.

Na conversa guiada, o roteiro ou o Gemini escolhe sinais disponíveis. A conversa por frases consulta legendas e reproduz trajetórias recuperadas do acervo SignVerse-2M. O sistema pode devolver um trecho próximo ao texto pedido. Não há tradução livre de qualquer frase nem reconhecimento contínuo de Libras pela câmera.

## Dados e serviços

| Componente | Site publicado | Protótipo com servidores locais |
| --- | --- | --- |
| Letras | MediaPipe Hands e MLP no dispositivo | WebSocket de FastAPI, porta 8000 |
| Palavras | Holistic, ONNX e DTW no dispositivo | Servidor temporal, porta 8001 |
| Conta e resultados | Supabase Auth e PostgreSQL | FastAPI e SQLite |
| Tutor opcional | Edge Function no Supabase | [Gemini ou regras locais](../back/llm.py) |
| Busca de frases | Índice no PostgreSQL e movimentos no Storage | [Banco local](../back/phrases.py) em `back/frases/` |

O [cliente da API](src/services/api.ts) diferencia os modos. O [cliente Supabase](src/services/cloud.ts) só é criado com a configuração pública, reconhecimento no navegador e sem uma URL de API sobrescrevendo o serviço. Veja também [dados enviados em cada modo](../SECURITY.md).
