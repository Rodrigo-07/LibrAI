# Landing page e trilha demonstrativa

A pasta `pages/` contém a landing (`index.html` e `landing.css`), a primeira demo da trilha Fazenda (`fazenda.html`) e, depois do build, a plataforma em `pages/plataforma/`. Gere a plataforma com `npm --prefix librAI run build:pages`: o build usa caminhos relativos e `VITE_RECOGNIZER=browser` (`librAI/.env.pages`), que troca a API por WebSocket pelo MediaPipe Hands e pelo MLP de `pages/assets/`. Para testar a partir da raiz do repositório, execute `python3 -m http.server 8080 --bind 127.0.0.1 --directory pages` e abra `http://127.0.0.1:8080/`. O fluxo funciona sem webcam, com a opção de pular a câmera. A etapa Fazer junto de reconhecimento usa a câmera apenas quando a pessoa a ativa.

## Publicação

Em **Settings → Pages → Build and deployment**, selecione **GitHub Actions**. Envie a pasta `pages/` e o workflow `.github/workflows/pages.yml` para a branch `master`. O workflow gera a plataforma a partir de `librAI/` e publica a pasta quando `pages/` ou `librAI/` mudam e também pode ser iniciado em **Actions → Publicar landing page da LibrAI → Run workflow**. O endereço esperado para este repositório é `https://rodrigo-07.github.io/LibrAI/`.


### Conta da família e tutor no site publicado

O Pages só serve arquivos estáticos; a conta da família, o tutor e as falas da conversa escolhidas pelo Gemini precisam da API de `back/` rodando em outro serviço (por exemplo Render, Railway ou Fly.io), com HTTPS, um disco para o banco (`LIBRAI_DB`) e a chave `GEMINI_API_KEY` guardada nesse serviço. Com a API publicada, crie em **Settings → Secrets and variables → Actions → Variables** a variável `LIBRAI_API_URL` com o endereço dela (por exemplo `https://librai-api.onrender.com`) e rode o workflow de novo. A plataforma publicada passa a mostrar **Entrar**, o tutor e o painel da escola. O reconhecimento continua no navegador: a câmera não envia quadros para essa API, e a prática das palavras segue com o espelho e a confirmação do adulto. Sem a variável, o site fica como está, sem conta. Para testar localmente, gere o build com `VITE_API_URL=<endereço> npm --prefix librAI run build:pages`.

A identidade visual vem de `video/public/brand/`. As animações são as referências do acervo da UFES usadas na trilha Fazenda. As imagens WebP das letras são detalhes de quadros dos GIFs, usados como prévias e quando as animações estão desligadas. Os arquivos `*.lento.gif` são cópias dos GIFs com o triplo da duração de cada quadro, para a câmera lenta. Com movimento reduzido, os sinais começam parados e tocam quando a pessoa pede. As fontes Fredoka e Poppins acompanham suas licenças na pasta de assets.

A landing fala com a família ouvinte de uma criança surda e com quem apoia o projeto. Os botões **Experimentar** abrem `plataforma/`. Os desenhos de `pages/assets/arte/` são SVGs gerados a partir dos componentes da plataforma (cenas, capas das trilhas e mascote); ao mudar um desenho na plataforma, gere-os de novo com `npm --prefix librAI run art:landing`. O rodapé mantém o link para `fazenda.html`, com o mapa de trilhas e a trilha Fazenda (A a E) em sessões de até três sinais: Ver, Reconhecer e Fazer junto. No fim da trilha vêm a ponte com o português e a missão da família. O progresso, o álbum e a missão ficam no `localStorage` do navegador. A landing apresenta a trilha Fazenda disponível e a proposta das rotinas em família, organizada em quatro níveis de Bloom.

## Reconhecimento na demo

Na trilha Fazenda, escolha uma letra e use **Ativar câmera** em HTTPS ou localhost. A câmera, o detector MediaPipe Hands e o classificador trabalham no navegador. O site carrega os arquivos do detector e os pesos a partir da própria origem, após a autorização. A referência é para a mão direita. A prévia é espelhada apenas na tela.

O classificador é o MLP da execução de 09/09/2025, com as 21 classes originais. A prática propõe A–E e permite explorar U e V para comparar configurações parecidas. A inferência centraliza os 21 pontos no pulso, normaliza pela distância máxima no plano da imagem e aplica as camadas densas treinadas. Para reduzir oscilações, o resultado aparece após três previsões consecutivas iguais com escore de pelo menos 0,65. Esse limiar é uma escolha de apresentação.

Os pesos já estão em `pages/assets/mlp/`. Para regerá-los a partir do artefato scikit-learn, execute `back/.venv/bin/python scripts/export_pages_mlp.py` na raiz. A distribuição estática inclui a versão de MediaPipe Hands usada pelo frontend do projeto (0.4.1675469240), sob licença Apache-2.0.
