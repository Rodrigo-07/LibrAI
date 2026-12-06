# Trabalhar na LibrAI

Leia o [README](README.md) para entender a proposta em família, o escopo da demo e como executar cada componente. As orientações abaixo valem para este repositório.

## Escolha do componente

- Para pedidos sobre a landing, o site publicado ou a demo Fazenda, edite `pages/`. A landing está em `index.html` e `landing.css`; a plataforma React é publicada em `pages/plataforma/` pelo build `npm run build:pages` de `librAI/`, com o reconhecimento no navegador. Na demo antiga, o fluxo da criança (trilhas, sessão, Ver, Reconhecer, Fazer junto, ponte e missão) em `fazenda.mjs` e a prática com webcam em `camera.mjs`.
- Para o protótipo React com servidor, trabalhe em `librAI/` e `back/`. O fluxo da criança fica em `src/pages/` (`TrailMap`, `TrailSession`, `FamilyPage`), nas etapas de `src/components/flow/` e nos dados de `src/domain/routine/`. Confira o contrato do WebSocket em `back/main.py`; a resposta traz `letter` e `hand`. A API carrega um Random Forest; o Pages carrega um MLP.
- Para mudar o modelo publicado, confira o artefato de treinamento e o exportador em `scripts/export_pages_mlp.py`. Mantenha consistentes a normalização, a ordem das classes, as dimensões das camadas e o par `model.json` / `weights.bin`. Compare as previsões de Python e JavaScript nas mesmas amostras antes de entregar.
- Para conteúdo público, use português brasileiro e descreva as capacidades que a pessoa consegue testar. Apresente as rotinas, o álbum, as missões e o painel como propostas enquanto estiverem em desenvolvimento. Os GIFs da Fazenda representam letras do alfabeto manual; por exemplo, A é a inicial de abelha.

## Desenvolvimento e verificação

- Execute os testes depois de alterar código-fonte. Verifique o fluxo afetado pelo ponto de entrada usado pela pessoa. Peça confirmação antes de adicionar uma dependência de produção e escreva mensagens de commit claras e concisas.
- No Pages, preserve caminhos relativos para que imagens, fontes, módulos e pesos carreguem também em `/librAI/`. Mantenha os quadros da câmera no navegador. Credenciais do dataset pertencem ao treinamento.
- Para mudanças na interface, sirva `pages/` com o comando do README e teste em desktop e celular. Conforme a alteração, confira a entrada pela landing, os GIFs e o modo de movimento reduzido, a conclusão e o reinício dos jogos ou a permissão e o desligamento da webcam.
- No frontend React, execute `npm run build` a partir de `librAI/`. Para alterações na API, verifique `GET /health` e a troca de quadros e previsões em `/ws/predict` se o reconhecimento foi afetado.
- Para publicação, consulte [PAGES.md](PAGES.md). Para reproduzir o treinamento, consulte [testeMP/README.md](testeMP/README.md).
