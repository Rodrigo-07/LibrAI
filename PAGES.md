# Landing page e trilha demonstrativa

A pasta `pages/` contém a landing (`index.html` e `landing.css`), a primeira demo da trilha Fazenda (`fazenda.html`) e, depois do build, a plataforma em `pages/plataforma/`. Gere a plataforma com `npm --prefix librAI run build:pages`: o build usa caminhos relativos e `VITE_RECOGNIZER=browser` (`librAI/.env.pages`), que troca a API por WebSocket pelo MediaPipe Hands e pelo MLP de `pages/assets/`. Para testar a partir da raiz do repositório, execute `python3 -m http.server 8080 --bind 127.0.0.1 --directory pages` e abra `http://127.0.0.1:8080/`. O fluxo funciona sem webcam, com a opção de pular a câmera. A etapa Fazer junto de reconhecimento usa a câmera apenas quando a pessoa a ativa.

## Teste local dos três modelos de sinais

O laboratório compara `app-test-extras`, `vl-pre40` e `vl-scratch`. As práticas carregam apenas `app-test-extras` e as referências de movimento. O MediaPipe Holistic extrai os pontos da câmera no navegador. Um Web Worker executa o ONNX e compara a tentativa com a referência. O navegador pode guardar os pesos e as referências no Cache Storage. Contas, tutor e banco completo de frases continuam dependendo do servidor.

Use o ambiente de treinamento de `testeMP/temporal` com os checkpoints, as referências e `onnx==1.17.0` para a exportação. Na raiz do repositório, execute os comandos abaixo.

```sh
testeMP/temporal/.venv/bin/python testeMP/temporal/export_browser.py
npm --prefix librAI ci
npm --prefix librAI run build:pages
python3 -m http.server 5194 --bind 127.0.0.1 --directory pages
```

Abra [o laboratório](http://127.0.0.1:5194/plataforma/#testar-processamento) no computador que executa o servidor. O padrão é WebAssembly. [Testar WebGPU](http://127.0.0.1:5194/plataforma/?webgpu=1#testar-processamento) solicita a GPU e permite voltar ao WebAssembly se necessário.

Para comparar com o Python, instale as dependências de `video/` para usar o Puppeteer e mantenha o servidor aberto. A variável `CHROME` permite indicar o executável fora do caminho padrão do macOS.

```sh
testeMP/temporal/.venv/bin/python testeMP/temporal/browser_cases.py /tmp/librai-cases.jsonl
node librAI/scripts/test-browser-inference.mjs /tmp/librai-cases.jsonl
LIBRAI_URL='http://127.0.0.1:5194/plataforma/?webgpu=1' node librAI/scripts/test-browser-inference.mjs /tmp/librai-cases.jsonl
```

Os casos incluem as referências originais, espelhadas, com mudança de altura e com outro sinal como alvo. Medem a equivalência entre implementações. A avaliação de precisão com crianças exige amostras independentes.

Para reproduzir a versão publicada sem treinar, execute `node librAI/scripts/fetch-models.mjs` antes do build. O workflow faz isso automaticamente. A URL pública do Storage e o SHA-256 do manifesto estão em `librAI/scripts/models.json`. O script confere o manifesto e cada arquivo antes de usá-los. A pasta `librAI/.temporal/` é ignorada pelo Git. O navegador baixa os modelos do próprio Pages.

Para trocar a versão, publique os quatro arquivos de dados e o manifesto em uma nova pasta do bucket público `librai-modelos`, com o SHA-256 do manifesto como nome. Atualize a URL e o hash em `models.json`. Preserve a pasta anterior para permitir reversão. Nunca coloque credenciais, dados de contas ou gravações de usuários nesse bucket.

## Publicação

Em **Settings → Pages → Build and deployment**, selecione **GitHub Actions**. Envie a pasta `pages/` e o workflow `.github/workflows/pages.yml` para a branch `master`. O workflow gera a plataforma a partir de `librAI/` e publica a pasta quando `pages/` ou `librAI/` mudam e também pode ser iniciado em **Actions → Publicar landing page da LibrAI → Run workflow**. O endereço esperado para este repositório é `https://rodrigo-07.github.io/LibrAI/`.


### Conta da família e tutor no site publicado

O React do Pages usa o Supabase Auth e a API de dados com a chave publicável de `librAI/.env.pages`. A câmera e o reconhecimento continuam no navegador. [Conta](https://rodrigo-07.github.io/LibrAI/plataforma/#conta) permite adicionar crianças, escolher quem pratica e vincular uma escola pelo código. A escola recebe os apelidos e os resumos do grupo vinculado. O treino do adulto fica separado. Desvincular interrompe novas consultas da escola.

O e-mail serve apenas para login. O navegador normaliza o endereço e usa 192 bits do SHA-256 para formar um identificador interno no domínio reservado `.invalid`. O banco recebe esse identificador, que é pseudônimo e pode ser correlacionado por quem conhece o e-mail. Ele não comprova a identidade de uma escola ou família. Não há envio, confirmação ou recuperação de senha por e-mail. A senha tem pelo menos dez caracteres. Confirme o código com a escola antes de compartilhar resultados.

A [conversa com frases](https://rodrigo-07.github.io/LibrAI/plataforma/#conversa-frases) é um experimento para adultos. O índice pesquisa legendas em português no PostgreSQL. Os blocos públicos do Storage contêm trajetórias 2D do [SignVerse-2M](https://huggingface.co/datasets/SignerX/SignVerse-2M) ([CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/)). A plataforma acrescenta profundidade zero ao reproduzir as mãos. Os trechos podem não coincidir com a legenda. O banco guarda o identificador de vídeo de origem de cada trecho.

A função `librai` consulta o Gemini para orientar o adulto e escolher perguntas da conversa. Na conversa com sinais, envia apenas os identificadores do roteiro. O tutor e a conversa com frases enviam o texto que o adulto digitou. Evite dados pessoais. A função valida o token pelo PostgREST, que executa a reserva de cota com a identidade do usuário antes de qualquer chamada externa. Cada perfil tem até oito chamadas por minuto e 80 por dia. Sem resposta, o aplicativo usa orientações e sugestões locais.

#### Operação

Os scripts de administração usam Node 22 ou superior e o `.env` da raiz, ignorado pelo Git. Mantenha fora do frontend `SUPABASE_DB_URL` (ou a URI PostgreSQL em `SUPABASE_URL`), `SUPABASE_SECRET_KEY`, `SUPABASE_ACCESS_TOKEN` e `GEMINI_KEY`. A URL HTTPS e a chave publicável do projeto são `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY`.

- Em um projeto novo, aplique os arquivos de `supabase/migrations/` em ordem uma só vez com `node scripts/librai-db.mjs -f caminho.sql`. Confira o isolamento com `node scripts/librai-db.mjs -f supabase/tests/access.sql`. O teste termina com rollback.
- Para gerar o acervo a partir de `back/frases`, execute `back/.venv/bin/python scripts/pack-phrases.py /tmp/librai-frases` e `node scripts/upload-phrases.mjs /tmp/librai-frases`. Para a primeira importação, execute `psql` na pasta dos blocos com conexão TLS ao projeto e use `\i` com o caminho absoluto de `supabase/import-phrases.sql`. O índice só é confirmado se os movimentos existirem.
- No projeto dedicado à LibrAI, `node scripts/deploy-supabase.mjs --email-login` ativa o filtro de cadastro e o acesso imediato. Requer a migração de identificadores. Essa configuração vale para o projeto inteiro e bloqueia cadastros convencionais. Não use em projetos compartilhados.
- Para publicar a função e seu segredo, execute `node scripts/deploy-supabase.mjs --functions`. A função usa a chave do Gemini somente no servidor.
- Para testar, instale as dependências de `video/`, inicie o servidor na porta 5194 e execute `node librAI/scripts/test-cloud.mjs` na raiz. O teste usa duas contas temporárias reais, apaga as duas ao fim e consome cota do Gemini. Para testar o site publicado, defina `LIBRAI_URL=https://rodrigo-07.github.io/LibrAI/plataforma/`.

A identidade visual vem de `video/public/brand/`. As animações são as referências do acervo da UFES usadas na trilha Fazenda. As imagens WebP das letras são detalhes de quadros dos GIFs, usados como prévias e quando as animações estão desligadas. Os arquivos `*.lento.gif` são cópias dos GIFs com o triplo da duração de cada quadro, para a câmera lenta. Com movimento reduzido, os sinais começam parados e tocam quando a pessoa pede. As fontes Fredoka e Poppins acompanham suas licenças na pasta de assets.

A landing fala com a família ouvinte de uma criança surda e com quem apoia o projeto. Os botões **Experimentar** abrem `plataforma/`. Os desenhos de `pages/assets/arte/` são SVGs gerados a partir dos componentes da plataforma (cenas, capas das trilhas e mascote); ao mudar um desenho na plataforma, gere-os de novo com `npm --prefix librAI run art:landing`. O rodapé mantém o link para `fazenda.html`, com o mapa de trilhas e a trilha Fazenda (A a E) em sessões de até três sinais: Ver, Reconhecer e Fazer junto. No fim da trilha vêm a ponte com o português e a missão da família. O progresso, o álbum e a missão ficam no `localStorage` do navegador. A landing apresenta a trilha Fazenda disponível e a proposta das rotinas em família, organizada em quatro níveis de Bloom.

## Reconhecimento na demo

Na trilha Fazenda, escolha uma letra e use **Ativar câmera** em HTTPS ou localhost. A câmera, o detector MediaPipe Hands e o classificador trabalham no navegador. O site carrega os arquivos do detector e os pesos a partir da própria origem, após a autorização. A referência é para a mão direita. A prévia é espelhada apenas na tela.

O classificador é o MLP da execução de 09/09/2025, com as 21 classes originais. A prática propõe A–E e permite explorar U e V para comparar configurações parecidas. A inferência centraliza os 21 pontos no pulso, normaliza pela distância máxima no plano da imagem e aplica as camadas densas treinadas. Para reduzir oscilações, o resultado aparece após três previsões consecutivas iguais com escore de pelo menos 0,65. Esse limiar é uma escolha de apresentação.

Os pesos já estão em `pages/assets/mlp/`. Para regerá-los a partir do artefato scikit-learn, execute `back/.venv/bin/python scripts/export_pages_mlp.py` na raiz. A distribuição estática inclui a versão de MediaPipe Hands usada pelo frontend do projeto (0.4.1675469240), sob licença Apache-2.0.
