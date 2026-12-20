# Publicar a LibrAI no GitHub Pages

[Início](README.md) · [Desenvolvimento](docs/DESENVOLVIMENTO.md) · [Segurança](SECURITY.md)

O [workflow de publicação](.github/workflows/pages.yml) gera a aplicação em `pages/plataforma/` e publica a pasta `pages/`. A pasta gerada fica fora do Git. A landing em `pages/index.html` e a primeira demo em `pages/fazenda.html` são páginas estáticas separadas.

## Reproduzir a versão publicada

Na raiz do repositório, com Node.js 22.13+ da série 22 ou Node.js 24 e Python 3, execute os comandos abaixo.

```sh
npm --prefix librAI ci
node librAI/scripts/fetch-models.mjs
npm --prefix librAI run build:pages
python3 -m http.server 5194 --bind 127.0.0.1 --directory pages
```

Abra [a landing](http://127.0.0.1:5194/) e clique em **Experimentar**. Teste também [a primeira demo](http://127.0.0.1:5194/fazenda.html). Se o manifesto faltar no momento do build, o Vite pode concluir sem incluir a inferência temporal. Confira os três modelos e o arquivo de referências na saída de `fetch-models.mjs`.

O modo `pages` usa [a configuração pública](librAI/.env.pages). A inferência de letras e palavras roda no navegador. Contas, serviços de IA e o acervo de frases dependem de serviços externos. Para validar um fork com dados isolados, configure outro projeto Supabase e confira se nenhuma variável local sobrescreve a configuração do build.

## Testar os três modelos

O laboratório compara `app-test-extras`, `vl-pre40` e `vl-scratch`. A prática usa o primeiro modelo e as referências. O MediaPipe Holistic localiza as mãos e o corpo. Um Web Worker executa a inferência e a comparação temporal.

Abra [o laboratório](http://127.0.0.1:5194/plataforma/#testar-processamento) no computador que executa o servidor. O padrão é WebAssembly. [Testar WebGPU](http://127.0.0.1:5194/plataforma/?webgpu=1#testar-processamento) solicita a GPU e permite voltar ao WebAssembly se necessário.

### Equivalência com Python

Este teste de pesquisa exige os três checkpoints PyTorch, `artifacts/references.npz`, o [ambiente temporal](testeMP/temporal/README.md) e Chrome. Os modelos baixados para o Pages bastam para usar a aplicação, mas não incluem os checkpoints de pesquisa.

Mantenha o servidor estático em execução. Em outro terminal na raiz, rode os comandos abaixo. O script usa o caminho padrão do Chrome no macOS. Em outros sistemas defina `CHROME` com o caminho do executável.

```sh
npm --prefix video ci
uv pip install --python testeMP/temporal/.venv/bin/python onnx==1.17.0
testeMP/temporal/.venv/bin/python testeMP/temporal/browser_cases.py /tmp/librai-cases.jsonl
node librAI/scripts/test-browser-inference.mjs /tmp/librai-cases.jsonl
```

Os casos incluem as referências originais, espelhadas, com mudança de altura e com outro sinal como alvo. Medem a equivalência entre implementações. A avaliação de precisão com crianças exige amostras independentes.

### Atualizar os modelos

Para exportar pesos próprios, use `testeMP/temporal/.venv/bin/python testeMP/temporal/export_browser.py` com os artefatos de pesquisa e a versão de ONNX acima. Faça o build logo após exportar. Executar o script de download outra vez restaura a versão publicada.

A URL pública do Storage e o SHA-256 do manifesto estão em `librAI/scripts/models.json`. O script confere o manifesto e cada arquivo antes de usá-los. A pasta `librAI/.temporal/` é ignorada pelo Git. O navegador baixa os modelos do próprio Pages.

Para trocar a versão, publique os quatro arquivos de dados e o manifesto em uma nova pasta do bucket público `librai-modelos`, com o SHA-256 do manifesto como nome. Atualize a URL e o hash em `models.json`. Preserve a pasta anterior para permitir reversão. Nunca coloque credenciais, dados de contas ou gravações de usuários nesse bucket.

## Publicação

Em **Settings → Pages → Build and deployment**, selecione **GitHub Actions**. Envie a pasta `pages/` e o workflow `.github/workflows/pages.yml` para a branch `master`. O workflow gera a plataforma a partir de `librAI/` e publica a pasta quando `pages/` ou `librAI/` mudam e também pode ser iniciado em **Actions → Publicar landing page da LibrAI → Run workflow**. O endereço esperado para este repositório é `https://rodrigo-07.github.io/LibrAI/`.


Confira a conclusão das etapas `package` e `deploy`. Abra o [site publicado](https://rodrigo-07.github.io/LibrAI/) em janela privada, teste a trilha Hora de comer e confira as requisições em `/LibrAI/plataforma/temporal/`. Uma resposta HTTP 200 na landing, sozinha, não confirma a atualização da plataforma.

## Conta da família e tutor no site publicado

O React do Pages usa o Supabase Auth e a API de dados com a chave publicável de `librAI/.env.pages`. A câmera e o reconhecimento continuam no navegador. [Conta](https://rodrigo-07.github.io/LibrAI/plataforma/#conta) permite adicionar crianças, escolher quem pratica e vincular uma escola pelo código. A escola recebe os apelidos e os resumos do grupo vinculado. O treino do adulto fica separado. Desvincular interrompe novas consultas da escola.

O e-mail serve apenas para login. O navegador normaliza o endereço e usa 192 bits do SHA-256 para formar um identificador interno no domínio reservado `.invalid`. O banco recebe esse identificador, que é pseudônimo e pode ser correlacionado por quem conhece o e-mail. Ele não comprova a identidade de uma escola ou família. Não há envio, confirmação ou recuperação de senha por e-mail. A senha tem pelo menos dez caracteres. Confirme o código com a escola antes de compartilhar resultados.

A [conversa com frases](https://rodrigo-07.github.io/LibrAI/plataforma/#conversa-frases) é um experimento para adultos. O índice pesquisa legendas em português no PostgreSQL. Os blocos públicos do Storage contêm trajetórias 2D do [SignVerse-2M](https://huggingface.co/datasets/SignerX/SignVerse-2M) ([CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/)). A plataforma acrescenta profundidade zero ao reproduzir as mãos. Os trechos podem não coincidir com a legenda. O banco guarda o identificador de vídeo de origem de cada trecho.

A função `librai` consulta o Gemini para orientar o adulto e escolher perguntas da conversa. Na conversa com sinais, envia apenas os identificadores do roteiro. O tutor e a conversa com frases enviam o texto que o adulto digitou. Evite dados pessoais. A função valida o token pelo PostgREST, que executa a reserva de cota com a identidade do usuário antes de qualquer chamada externa. Cada perfil tem até oito chamadas por minuto e 80 por dia. Sem resposta, o aplicativo usa orientações e sugestões locais.

### Administração do Supabase

Os scripts de administração usam Node 22 ou superior e o `.env` da raiz, ignorado pelo Git. Mantenha fora do frontend `SUPABASE_DB_URL` (ou a URI PostgreSQL em `SUPABASE_URL`), `SUPABASE_SECRET_KEY`, `SUPABASE_ACCESS_TOKEN` e `GEMINI_KEY`. A URL HTTPS e a chave publicável do projeto são `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY`.

- Em um projeto novo, aplique os arquivos de `supabase/migrations/` em ordem uma só vez com `node scripts/librai-db.mjs -f caminho.sql`. Confira o isolamento com `node scripts/librai-db.mjs -f supabase/tests/access.sql`. O teste termina com rollback.
- Para gerar o acervo a partir de `back/frases`, execute `back/.venv/bin/python scripts/pack-phrases.py /tmp/librai-frases` e `node scripts/upload-phrases.mjs /tmp/librai-frases`. Para a primeira importação, execute `psql` na pasta dos blocos com conexão TLS ao projeto e use `\i` com o caminho absoluto de `supabase/import-phrases.sql`. O índice só é confirmado se os movimentos existirem.
- No projeto dedicado à LibrAI, `node scripts/deploy-supabase.mjs --email-login` ativa o filtro de cadastro e o acesso imediato. Requer a migração de identificadores. Essa configuração vale para o projeto inteiro e bloqueia cadastros convencionais. Não use em projetos compartilhados.
- Para publicar a função e seu segredo, execute `node scripts/deploy-supabase.mjs --functions`. A função usa a chave do Gemini somente no servidor.
- Para testar, instale as dependências de `video/`, inicie o servidor na porta 5194 e execute `node librAI/scripts/test-cloud.mjs` na raiz. O teste usa duas contas temporárias reais, apaga as duas ao fim e consome cota do Gemini. Para testar o site publicado, defina `LIBRAI_URL=https://rodrigo-07.github.io/LibrAI/plataforma/`.

## Landing e materiais visuais

A identidade visual vem de `video/public/brand/`. As animações são as referências do acervo da UFES usadas na trilha Fazenda. As imagens WebP das letras são detalhes de quadros dos GIFs, usados como prévias e quando as animações estão desligadas. Os arquivos `*.lento.gif` são cópias dos GIFs com o triplo da duração de cada quadro, para a câmera lenta. Com movimento reduzido, os sinais começam parados e tocam quando a pessoa pede. As fontes Fredoka e Poppins acompanham suas licenças na pasta de assets.

A landing fala com a família ouvinte de uma criança surda e com quem apoia o projeto. Os botões **Experimentar** abrem `plataforma/`. Os desenhos de `pages/assets/arte/` são SVGs gerados a partir dos componentes da plataforma (cenas, capas das trilhas e mascote); ao mudar um desenho na plataforma, gere-os de novo com `npm --prefix librAI run art:landing`. O rodapé mantém o link para `fazenda.html`, com o mapa de trilhas e a trilha Fazenda (A a E) em sessões de até três sinais: Ver, Reconhecer e Fazer junto. No fim da trilha vêm a ponte com o português e a missão da família. O progresso, o álbum e a missão ficam no `localStorage` do navegador. O [histórico do painel da família](pages/PAINEL-FAMILIA.md) documenta o protótipo estático.

## Reconhecimento na demo

Na trilha Fazenda, escolha uma letra e use **Ativar câmera** em HTTPS ou localhost. A câmera, o detector MediaPipe Hands e o classificador trabalham no navegador. O site carrega os arquivos do detector e os pesos a partir da própria origem, após a autorização. A referência é para a mão direita. A prévia é espelhada apenas na tela.

O classificador é o MLP da execução de 09/09/2025, com as 21 classes originais. A prática propõe A–E e permite explorar U e V para comparar configurações parecidas. A inferência centraliza os 21 pontos no pulso, normaliza pela distância máxima no plano da imagem e aplica as camadas densas treinadas. Para reduzir oscilações, o resultado aparece após três previsões consecutivas iguais com escore de pelo menos 0,65. Esse limiar é uma escolha de apresentação.

Os pesos já estão em `pages/assets/mlp/`. Para regerá-los a partir do artefato scikit-learn, execute `back/.venv/bin/python scripts/export_pages_mlp.py` na raiz. A distribuição estática inclui a versão de MediaPipe Hands usada pelo frontend do projeto (0.4.1675469240), sob licença Apache-2.0.
