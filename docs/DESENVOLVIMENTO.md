# Desenvolvimento e testes

[Início](../README.md) · [Frontend](../librAI/README.md) · [API](../back/README.md) · [Publicação](../PAGES.md)

## Escolha o ambiente

| Objetivo | Comando ou guia | Dados |
| --- | --- | --- |
| Experimentar a plataforma com reconhecimento no navegador | [Build do Pages](../README.md#rodar-a-plataforma-no-computador) | Sem conta, progresso no navegador. Com conta, Supabase configurado. |
| Editar a interface, testar contas fictícias e letras | Terminais 1 e 2 abaixo | SQLite e navegador local. |
| Investigar o reconhecimento de palavras em Python | Acrescente o terminal 3 | Checkpoints e referências de pesquisa. |
| Ver somente a landing e a primeira demo Fazenda | `python3 -m http.server 5194 --bind 127.0.0.1 --directory pages` | Acesse `/fazenda.html`. Para abrir `/plataforma/`, gere o build do Pages. |

## Protótipo com FastAPI

Use Node.js 22.13+ da série 22 ou Node.js 24, npm, Python 3.12 e [uv](https://docs.astral.sh/uv/). Os terminais começam na raiz. O projeto usa arquivos de lock separados. Os comandos de ativação e caminhos de ambientes abaixo seguem macOS e Linux.

### Terminal 1 · API de contas e letras

```sh
cd back
uv run --locked --python 3.12 uvicorn main:app --host 127.0.0.1 --port 8000
```

Confira [a saúde da API](http://127.0.0.1:8000/health) e [as rotas](http://127.0.0.1:8000/docs). A API procura `alphabet_rf.joblib` no diretório atual. Para testar o painel com dados fictícios, consulte o [gerador de demonstração](../back/README.md#dados-de-demonstração).

### Terminal 2 · Interface

```sh
npm --prefix librAI ci
npm --prefix librAI run dev -- --host 127.0.0.1 --port 5183 --strictPort
```

Abra [a plataforma](http://127.0.0.1:5183/). O Vite ocupa a porta 5183 só se ela estiver livre. Para alterar endpoints, copie [o exemplo](../librAI/.env.example) para `librAI/.env.development.local` se esse arquivo ainda não existir. Reinicie o Vite após editar. Se o servidor estiver na porta 8010, ajuste tanto `VITE_API_URL` quanto `VITE_SIGN_WS_URL`.

### Terminal 3 · Palavras e expressões

Este servidor é opcional. Um clone limpo não contém os checkpoints PyTorch. Para gerá-los e montar `artifacts/references.npz`, siga o [guia temporal](../testeMP/temporal/README.md). Para usar os modelos já publicados sem treinamento, prefira o build do Pages.

```sh
cd testeMP/temporal
.venv/bin/python serve.py artifacts/app-test-extras artifacts/vl-pre40 artifacts/vl-scratch
```

Abra [Testar processamento](http://127.0.0.1:5183/#testar-processamento). O primeiro modelo fornece o veredito. A porta padrão do servidor de sinais é 8001. Neste modo, os quadros seguem por WebSocket aos processos locais.

## Configuração opcional

| Variável | Onde definir | Uso |
| --- | --- | --- |
| `LIBRAI_DB` | Ambiente do processo FastAPI | Arquivo SQLite alternativo. O padrão é `back/librai.db`. |
| `MODEL_PATH` e `SEQ_LEN` | Ambiente do processo FastAPI | Modelo de letras e tamanho da janela de previsões. |
| `GEMINI_KEY` | Ambiente do processo ou `.env` na raiz | Tutor opcional da API local. Sem chave, há respostas por regras. |
| `HF_TOKEN` | Ambiente de treinamento autorizado | Acesso ao dataset privado do alfabeto. |

As variáveis com prefixo `VITE_` podem aparecer no JavaScript entregue ao navegador. Veja [Segurança e dados](../SECURITY.md).

## Testes reproduzíveis

Execute cada bloco a partir da raiz. A suíte da API usa bancos temporários. O teste de câmera usa uma imagem vazia, sem acesso à webcam.

```sh
npm --prefix librAI ci
node --experimental-strip-types --test librAI/scripts/test-robot-motion.mjs
npm --prefix librAI run build
```

```sh
cd back
uv run --locked --python 3.12 --with httpx --with pytest pytest -q
```

Com o [ambiente temporal preparado](../testeMP/temporal/README.md#1-preparar-o-ambiente), execute também a suíte de pesquisa.

```sh
cd testeMP/temporal
.venv/bin/python -m unittest -v
```

O [guia de publicação](../PAGES.md) inclui o teste de equivalência entre Python e navegador. Ele mede se as implementações produzem resultados compatíveis. A qualidade dos sinais e a experiência das crianças exigem uma avaliação própria.

## Verificação manual antes de entregar

- Abra a landing em tela larga e estreita. Entre em **Experimentar** e confira se as imagens e os GIFs aparecem.
- Em **Hora de comer**, alterne entre vídeo e robô, pause, repita e use a câmera lenta. Avance até a missão e confira o álbum com um perfil fictício.
- Em **Conversa**, confira a abertura com “Oi!”, escolha uma resposta e teste a repetição. Repita com movimento reduzido.
- Recuse a câmera e verifique o caminho sem gravação. Depois autorize em uma sessão de teste e confirme que a captura termina ao sair.
- Teste o vínculo família–escola em banco descartável. Ao desvincular, confira se a escola perde acesso.

## Se algo falhar

| Sintoma | Verificação |
| --- | --- |
| A plataforma retorna 404 | Confira se existe `pages/plataforma/index.html` e se o servidor está servindo `pages/`. |
| O laboratório não mostra os três modelos | Baixe os arquivos antes de executar `build:pages`. No protótipo, confira os três argumentos do servidor temporal. |
| A câmera não abre pelo IP do computador no celular | Use o endereço HTTPS do site publicado. No celular, `localhost` aponta para o próprio aparelho. |
| O vídeo demora ou não abre | Verifique a conexão com o provedor do vídeo. Use o robô se houver movimento correspondente. |
| O progresso parece ter sumido | Confira o perfil, o navegador e o endereço. Portas e hosts distintos têm armazenamento local separado. |
| A conta da demo não funciona no ambiente local | O protótipo usa SQLite e o site publicado usa Supabase. Os logins pertencem a ambientes diferentes. |
