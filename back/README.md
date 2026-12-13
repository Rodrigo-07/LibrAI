# API da LibrAI

API FastAPI do protótipo. Além do reconhecimento de letras por WebSocket (`/ws/predict`), ela guarda as contas, o progresso das crianças e as tentativas com a câmera, e oferece o tutor que escreve dicas e lê o progresso.

```sh
cd back
uv run --locked uvicorn main:app --host 127.0.0.1 --port 8000
```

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

O modelo recebe o nome do sinal, os ajustes medidos e os números do resumo. Nomes, e-mails e imagens ficam fora do pedido. O tutor só recebe a lista fechada de ajustes do detector e, quando não há ajuste, não é chamado. Na conversa com o robô, o modelo recebe só os ids dos sinais de cada turno e a lista de sinais de `librAI/public/robo-sinais/index.json`; uma fala com sinal fora da lista é descartada e a plataforma usa o roteiro local. O modelo padrão é `gemini-flash-lite-latest` (troque com `GEMINI_MODEL`).

## Dados de demonstração

```sh
uv run --locked python seed_demo.py
```

Cria uma escola, três famílias e duas semanas de prática inventada, para apresentar o painel da escola. As contas e a senha aparecem no terminal.

## Testes

```sh
uv run --locked --with httpx --with pytest pytest -q test_api.py
```
