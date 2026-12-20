# API da LibrAI

[Início](../README.md) · [Configurar o frontend](../docs/DESENVOLVIMENTO.md) · [Segurança](../SECURITY.md)

API FastAPI do protótipo. Além do reconhecimento de letras por WebSocket (`/ws/predict`), ela guarda as contas, o progresso das crianças e as tentativas com a câmera, e oferece o tutor que escreve dicas e lê o progresso.

```sh
cd back
uv run --locked --python 3.12 uvicorn main:app --host 127.0.0.1 --port 8000
```

Os próximos comandos partem de `back/`. Acesse [a documentação interativa](http://127.0.0.1:8000/docs). O Pages usa Supabase e reconhecimento no navegador, por isso a demonstração publicada funciona sem este processo.

## Câmera e disponibilidade

- `GET /health` retorna `ok`, `model` e `seq_len`. O modelo padrão é `alphabet_rf.joblib`.
- `WS /ws/predict` aceita um quadro JPEG binário ou JSON com a chave `image_b64`. Uma imagem válida sem mão retorna `{"letter":"","hand":false}` após o período de retenção da última letra. A conexão deve ser encerrada ao sair da atividade.
- A análise de palavras em Python fica no [servidor temporal](../testeMP/temporal/README.md#5-testar-com-a-webcam-na-plataforma). Use somente endereços locais para estes serviços de desenvolvimento.

## Contas e resultados

O banco é um arquivo SQLite (`back/librai.db`, fora do Git; troque com `LIBRAI_DB`). As senhas são guardadas com scrypt e as sessões usam um token enviado em `Authorization: Bearer`.

| Rota | O que faz |
| --- | --- |
| `POST /api/auth/register`, `/login`, `/logout` | Cria conta de família ou de escola e abre ou encerra a sessão. A escola recebe um código. |
| `GET /api/me` | Quem entrou, as crianças da família e a escola vinculada. |
| `POST /api/children`, `PATCH` e `DELETE /api/children/{id}` | A família cadastra as crianças pelo apelido. |
| `GET` e `PUT /api/children/{id}/progress` | Progresso das trilhas da criança. |
| `POST /api/attempts` | Guarda uma tentativa com a câmera: sinal, acerto, nota e códigos dos ajustes. |
| `GET /api/children/{id}/summary`, `GET /api/me/summary` | Resumo por sinal, por dia e por ajuste, da criança ou do treino do adulto. |
| `POST` e `DELETE /api/family/school` | A família digita o código da escola para compartilhar os resultados e pode parar quando quiser. |
| `GET /api/school/overview` | A escola vê as famílias vinculadas, as crianças e o resumo de cada uma. |

A escola só lê dados de famílias que digitaram o código dela. Nenhuma imagem da câmera chega à API de contas.

## Tutor

`llm.py` usa o Gemini pela API REST quando a variável `GEMINI_KEY` existe no ambiente ou no `.env` da raiz; sem chave, as mesmas rotas respondem por regras.

| Rota | O que faz |
| --- | --- |
| `POST /api/coach` | Reescreve os ajustes medidos pela câmera numa dica curta para o adulto. |
| `POST /api/tutor` | Conversa com a família e indica sinais que existem na plataforma. |
| `GET /api/children/{id}/insights` | Lê o resumo da criança e sugere o que praticar. |
| `POST /api/conversa` | Escolhe a próxima fala do robô na conversa em Libras, só com sinais que ele sabe fazer. |
| `GET /api/frases/status` | Diz se o banco de frases reais existe neste computador e quantas frases tem. |
| `GET /api/frases?q=` | Busca nas legendas do banco as frases mais parecidas com o texto. |
| `GET /api/frases/{id}` | Devolve o movimento de uma frase no formato do robô. |
| `POST /api/frases/conversa` | Escolhe a frase do banco que o robô sinaliza em resposta ao que a pessoa escreveu. |

O modelo recebe o nome do sinal, os ajustes medidos e os números do resumo. Nomes, e-mails e imagens ficam fora do pedido. O tutor só recebe a lista fechada de ajustes do detector e, quando não há ajuste, não é chamado. Na conversa com o robô, o modelo recebe só os ids dos sinais de cada turno e a lista de sinais de `librAI/public/robo-sinais/index.json`; uma fala com sinal fora da lista é descartada e a plataforma usa o roteiro local. O modelo padrão é `gemini-flash-lite-latest` (troque com `GEMINI_MODEL`).

As rotas de `/api/frases` leem o banco de `back/frases/` (ou da pasta em `LIBRAI_PHRASES`), montado por `testeMP/temporal/build_phrase_bank.py`; o índice é relido quando o arquivo muda. A busca é por palavras (BM25) e dispensa conta. Na conversa com frases, quem está na conta tem a resposta escolhida em duas consultas ao modelo: a primeira recebe as últimas falas escritas e propõe o que o robô diria; a segunda escolhe, entre as frases encontradas no banco, a que será sinalizada. O texto que a pessoa escreve é enviado ao modelo, e a tela avisa disso. Sem conta ou sem chave, vale a frase mais parecida com a última fala. Sem o banco, a conversa responde 503.

## Dados de demonstração

```sh
uv run --locked python seed_demo.py --db demo.db
LIBRAI_DB=demo.db uv run --locked uvicorn main:app --host 127.0.0.1 --port 8000
```

Pare a API anterior antes de reutilizar a porta 8000. O primeiro comando cria uma escola, três famílias e duas semanas de prática inventada, para apresentar o painel da escola. As contas e a senha aparecem no terminal. O segundo comando usa esse banco separado. Repetir a carga recria as contas fictícias.

## Testes

```sh
uv run --locked --with httpx --with pytest pytest -q
```
