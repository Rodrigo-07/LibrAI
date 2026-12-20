# Como contribuir com a LibrAI

O objetivo é apoiar as interações em Libras entre crianças surdas e suas famílias. Ao propor uma mudança, descreva a situação de uso, o que a pessoa vê hoje e o que deve conseguir fazer depois.

## Preparar uma alteração

1. Leia o [guia local](docs/DESENVOLVIMENTO.md) e escolha o componente no [mapa do projeto](README.md#guia-do-repositório).
2. Crie uma branch a partir da `master` atualizada. Mantenha a mudança focada e converse com os mantenedores antes de incluir dependências de produção.
3. Teste o caminho afetado pela mesma tela usada pela família. Inclua uma verificação de regressão quando corrigir um erro.
4. Abra um pull request com o comportamento esperado, as verificações realizadas e as limitações restantes. Use somente exemplos fictícios e imagens autorizadas.

## O que conferir

| Mudança | Como revisar |
| --- | --- |
| Texto, documentação ou exemplos | Abra os links relativos, execute os comandos na pasta indicada e revise termos em português brasileiro. |
| Atividade ou mascote | Confira em desktop e celular, sem som, com movimento reduzido, repetição e câmera opcional. Valide a forma dos sinais com pessoas fluentes. |
| Frontend | Rode o build e os testes do robô. Para o Pages, gere também o build com modelos e teste os caminhos relativos. |
| API | Rode os testes da API, incluindo abertura e fechamento da câmera. |
| Modelo ou pré-processamento | Registre o conjunto de teste, os sinais candidatos e a separação entre treino e avaliação. Confira a equivalência entre implementações. |
| Banco ou permissões | Teste em ambiente isolado com famílias diferentes e acesso da escola antes e depois da desvinculação. |

Veja os [comandos de teste](docs/DESENVOLVIMENTO.md#testes-reproduzíveis) e as [instruções de publicação](PAGES.md). O envio de alterações em `librAI/`, `pages/` ou no workflow para a `master` pode publicar o site.

## Materiais e dados

Use nomes fictícios e não envie dados de crianças, segredos ou bancos locais. Para novas imagens, vídeos, fontes ou modelos, registre origem, autoria, condições de uso e modificações. Consulte [Segurança e privacidade](SECURITY.md) para comunicar uma falha em particular.
