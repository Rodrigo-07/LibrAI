# LibrAI

A LibrAI nasceu de uma iniciação científica no Inteli sobre como crianças surdas podem praticar Libras por meio de jogos visuais. A plataforma publicada traz as rotinas da casa, as trilhas do alfabeto, a área Para a família e o álbum de figurinhas, com o reconhecimento de letras pela webcam no próprio navegador. [Experimentar a plataforma](https://rodrigo-07.github.io/librAI/plataforma/) · [Conhecer o projeto](https://rodrigo-07.github.io/librAI/)

A próxima etapa da pesquisa leva a Libras para as rotinas da família. No exemplo do jantar, a criança vê o sinal de ÁGUA, reconhece a figura do copo, pratica com o adulto e, mais tarde, usa o sinal à mesa. A proposta adapta quatro níveis de Bloom a essa sequência. As missões, o álbum e a área Para a família já podem ser testados e ficam salvos no navegador. A demo reconhece letras estáticas; as palavras são confirmadas pelo adulto.

## Rodar a demo localmente

A plataforma é gerada a partir de `librAI/` em `pages/plataforma/` (a pasta fica fora do Git e o GitHub Actions a gera na publicação). A partir da raiz do repositório, com Node.js e Python 3 instalados:

```sh
npm --prefix librAI ci
npm --prefix librAI run build:pages
python3 -m http.server 8080 --bind 127.0.0.1 --directory pages
```

Abra a [landing local](http://localhost:8080/) ou vá direto à [plataforma](http://localhost:8080/plataforma/). Em cada sinal, a criança vê o sinal, reconhece a cena e pratica com a câmera, que abre ligada. Nas trilhas do alfabeto, o modelo confere a letra. A primeira demo continua em [fazenda.html](http://localhost:8080/fazenda.html). O navegador pede permissão. O acesso à câmera requer HTTPS ou localhost.

## Componentes do repositório

| Diretório | Função |
| --- | --- |
| [pages/](pages/) | Landing e demo estáticas em HTML, CSS e JavaScript. É a pasta publicada no GitHub Pages. |
| [librAI/](librAI/) | Plataforma em React, TypeScript e Vite com o fluxo da criança. As trilhas principais são as rotinas da casa (Hora de acordar, Hora de comer, Como me sinto, Hora de dormir, Família, Escola), com frases que a criança usa com os pais, como BOM DIA, ESTOU COM FOME e ESTOU COM DOR. Cada palavra tem uma cena ilustrada e um vídeo do V-LIBRASIL ou do Dicionário de Libras do INES; as trilhas do alfabeto fazem a ponte com o português. Cada trilha tem seis ou sete sinais em sequência, cada um com Ver, Reconhecer e Praticar, agrupados de 3 em 3: cada sinal aprendido dá uma chave e, no fim de cada grupo, um mini-desafio (as cenas voltam sem o vídeo e a criança ensina os sinais ao robô, com a câmera ou o adulto conferindo) abre a caixa do robô, com um enfeite na primeira e a escolha de um fundo na segunda. A trilha termina com a missão da família. A área Para a família reúne a missão da semana, os sinais que a criança pulou e um cartão por sinal aprendido, onde o adulto marca o que já usaram no dia a dia. O reconhecimento de letras usa a API por WebSocket; as palavras ainda são confirmadas pelo adulto. |
| [back/](back/) | API FastAPI do protótipo. Recebe quadros da câmera, extrai pontos da mão e executa um Random Forest em Python. |
| [testeMP/](testeMP/) | Extração de características, treinamento e avaliação dos classificadores. |
| [scripts/export_pages_mlp.py](scripts/export_pages_mlp.py) | Converte o MLP treinado pelo scikit-learn para os arquivos lidos pelo navegador. |
| [video/](video/README.md) | Vídeo de apresentação em Remotion e recursos da identidade visual. |

## Como a previsão funciona no navegador

1. A [prática com câmera](pages/camera.mjs) inicia a captura após a ação da pessoa. O MediaPipe Hands extrai 21 pontos da mão, cada um com coordenadas x, y e z. Os quadros permanecem no dispositivo.
2. O [código de inferência](pages/predict.mjs) centraliza os pontos no pulso e normaliza a escala pela maior distância ao pulso no plano da imagem. O resultado é um vetor de 63 valores.
3. O MLP aplica duas camadas ocultas de 256 e 128 unidades com ReLU e calcula as probabilidades de 21 letras com softmax. A ordem das classes está em [model.json](pages/assets/mlp/model.json). Os pesos e o detector são servidos pelo próprio site.
4. A interface mostra uma letra depois de três previsões consecutivas iguais com escore de pelo menos 0,65. Para algumas confusões, oferece uma dica sobre a letra desejada. A regra de estabilidade é parte da interface.

No teste interno de setembro de 2025, o MLP obteve **97,18% de acurácia** e **0,972 de F1 macro** no conjunto de avaliação. Esses números descrevem aquele experimento. A qualidade com crianças e famílias em casa precisa de avaliação própria. [Resultado registrado](testeMP/testeComDataset/runs/20250909_100231/best_model.json)

## Executar o protótipo React e a API

Use dois terminais, ambos inicialmente na raiz do repositório. Para a API, use `uv` e Python 3.12. Inicie o processo dentro de `back/` para que ele encontre o modelo padrão.

```sh
cd back
uv run --locked uvicorn main:app --host 127.0.0.1 --port 8000
```

Para o frontend, use Node.js 22.13+ da série 22 ou Node.js 24 com npm:

```sh
cd librAI
npm ci
npm run dev
```

Abra a URL impressa pelo Vite. O [endpoint de saúde](http://localhost:8000/health) informa o modelo carregado. Nesse protótipo, as atividades integradas a `/ws/predict` enviam quadros à API local. Na demo do Pages, a inferência inteira acontece no navegador.

## Treinamento e publicação

O treinamento a partir das imagens usa o dataset privado `rodrigo-07/LibraAIdata`. O token de leitura pertence ao ambiente de treinamento. A demo usa os pesos exportados e dispensa credenciais. O script `training.py` treina um Random Forest; o MLP da demo vem da execução de comparação de modelos em `testeComDataset/runs/`. [Instruções de treinamento](testeMP/README.md)

O GitHub Actions publica `pages/` quando um push na `master` altera o site ou o workflow. Para testar ou publicar a demo, os arquivos estáticos já estão prontos no repositório. [Guia de publicação](PAGES.md) · [Workflow](.github/workflows/pages.yml)

## Equipe e materiais

Nathália Pires de Figueredo trabalha na metodologia pedagógica, Davi Nascimento de Jesus no design e na experiência de uso, e Rodrigo Sales Freire dos Santos na plataforma e no reconhecimento dos sinais. A pesquisa teve orientação de Cristiano da Silva Benites. [Artigo no 25º CONIC-SEMESP](https://www.conic-semesp.org.br/anais/files/2025/trabalho-1000014735.pdf) · [Vídeo do projeto](https://www.youtube.com/watch?v=6s7l8U4bDMI)

As animações do alfabeto são do [acervo da UFES](https://acervo.sead.ufes.br/materiais/artes/libras/). O site inclui os créditos das fontes Fredoka e Poppins e a licença do MediaPipe Hands em [pages/assets/](pages/assets/).

## Painel da família

O [contexto do painel da família](pages/PAINEL-FAMILIA.md) registra a evolução do protótipo, como revisá-lo e o que ainda exige validação para uso com famílias.
