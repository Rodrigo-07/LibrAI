<img src="librAI/public/mascot-full.webp" alt="Mascote azul da LibrAI" width="118" align="right">

# LibrAI

A LibrAI ajuda crianças surdas e suas famílias a praticar a Língua Brasileira de Sinais (Libras) em situações do dia a dia. O projeto nasceu de uma iniciação científica no Inteli.

[**Experimentar a plataforma**](https://rodrigo-07.github.io/LibrAI/plataforma/) · [Conhecer o projeto](https://rodrigo-07.github.io/LibrAI/) · [Assistir à apresentação](https://www.youtube.com/watch?v=6s7l8U4bDMI)

[Como rodar](#rodar-a-plataforma-no-computador) · [Como treinar](#como-treinar-os-modelos) · [Quais dados baixar](testeMP/README.md) · [Desenvolvimento local](docs/DESENVOLVIMENTO.md)

## Uma primeira atividade em família

Abra **Hora de comer**. A trilha reúne seis sinais, de **ESTOU COM FOME** a **ACABOU**.

1. Assistam à pessoa sinalizando. Alternem entre **Vídeo original** e **Robô 3D** e usem a câmera lenta para observar as mãos.
2. Peça à criança que escolha a cena correspondente. Pratiquem juntos e usem a câmera se quiserem receber uma dica visual.
3. Depois de três sinais, ajudem o robô a lembrar o que aprendeu. No fim da trilha, escolham um momento da refeição para usar um dos sinais.

É possível começar sem conta. O vídeo humano é a referência para a execução. O mascote estima a profundidade das mãos e ainda não reproduz todas as expressões faciais da Libras. As dicas da câmera são sugestões de prática e podem falhar.

## O que explorar

| Área | O que você encontra |
| --- | --- |
| [Trilhas](https://rodrigo-07.github.io/LibrAI/plataforma/) | Seis rotinas, cinco trilhas do alfabeto, desafios, álbum e missões para casa. |
| Para a família | Dicionário, ensaio do adulto e acompanhamento do progresso por criança. |
| [Contas e escola](https://rodrigo-07.github.io/LibrAI/plataforma/#conta) | A família vincula a escola pelo código e pode interromper o compartilhamento. |
| [Conversa em Libras](https://rodrigo-07.github.io/LibrAI/plataforma/#conversa) | O adulto escolhe um assunto e responde por toque ou câmera entre as opções sugeridas. A conversa livre começa com “Oi!”. |
| [Conversa por frases](https://rodrigo-07.github.io/LibrAI/plataforma/#conversa-frases) | Experimento de busca de trechos sinalizados a partir do português. A correspondência pode ser aproximada. |
| [Laboratório de sinais](https://rodrigo-07.github.io/LibrAI/plataforma/#testar-processamento) | Compara três modelos sobre a mesma tentativa. |

## Rodar a plataforma no computador

Para reproduzir o site publicado, use Git, Node.js 22.13+ da série 22 ou Node.js 24, npm e Python 3. Se já tiver o repositório, abra um terminal na raiz e pule a clonagem. É preciso ter internet para baixar os modelos e carregar os vídeos externos.

```sh
git clone https://github.com/Rodrigo-07/LibrAI.git
cd LibrAI
```

Baixe as dependências e os pesos, gere o site e inicie o servidor local.

```sh
npm --prefix librAI ci
node librAI/scripts/fetch-models.mjs
npm --prefix librAI run build:pages
python3 -m http.server 5194 --bind 127.0.0.1 --directory pages
```

Abra [a plataforma local](http://127.0.0.1:5194/plataforma/) ou [a página inicial](http://127.0.0.1:5194/). Para encerrar o servidor, pressione `Ctrl+C`. Sirva apenas a pasta `pages/`. A câmera precisa de permissão e de HTTPS ou acesso local.

**Este build usa o Supabase configurado para o site publicado.** Uma conta criada nele grava dados no serviço real. Para desenvolvimento com banco isolado, siga o [guia local](docs/DESENVOLVIMENTO.md). A demonstração comum dispensa credenciais privadas, treinamento e servidores Python de reconhecimento.

## Como funciona

Na versão publicada, o navegador processa os quadros da câmera. Para letras estáticas, o classificador usa 21 pontos de uma mão. Para palavras das rotinas, uma rede temporal analisa uma sequência de movimentos. A comparação com o sinal de referência ajuda a apontar o que observar na próxima tentativa.

A prática cobre **21 letras estáticas** e **30 sinais das rotinas** com reconhecimento. Há também atividades sem avaliação automática. Os 74 sinais do repertório do robô incluem sinais de conversa. Esses números descrevem funções diferentes. A avaliação de um sinal isolado não mede fluência em Libras.

## Como treinar os modelos

Para o primeiro treino, use o **[guia de letras com dados locais](testeMP/README.md)**. Ele mostra como instalar o ambiente com Python 3.12 e uv, treinar a partir dos pontos das mãos e testar o resultado na API.

Para **[treinar sinais em vídeo](testeMP/temporal/README.md)**, baixe o [V-LIBRASIL](https://huggingface.co/datasets/ibmectech/v-librasil-raw), extraia os movimentos com MediaPipe e faça um ensaio de uma época. Para comparar o treino do zero com a transferência de aprendizado, baixe também o [GISLR](https://www.kaggle.com/competitions/asl-signs/data). O guia inclui os comandos, as divisões por sinalizante e os limites de reprodução dos três modelos.

## Guia do repositório

| Objetivo | Comece por |
| --- | --- |
| Desenvolver e testar | [Ambientes, portas e verificações](docs/DESENVOLVIMENTO.md) · [Como contribuir](CONTRIBUTING.md) |
| Entender a experiência | [Frontend React](librAI/README.md) · [Trilhas e progresso](librAI/TRAIL_MAP.md) |
| Entender os modelos | [Arquitetura](librAI/ARCHITECTURE.md) · [Datasets e treino de letras](testeMP/README.md) · [Treinamento temporal](testeMP/temporal/README.md) |
| Trabalhar com contas | [API local](back/README.md) · [Migrações e funções](supabase/) |
| Publicar | [GitHub Pages e Supabase](PAGES.md) · [Segurança e dados](SECURITY.md) |
| Consultar a pesquisa | [Relatório do tutor](RELATORIO-TUTOR-IA.md) · [Resultados por experimento](testeMP/temporal/RESULTADOS.md) · [Vídeo em Remotion](video/README.md) |

## Equipe e créditos

Nathália Pires de Figueredo desenvolveu a metodologia pedagógica, Davi Nascimento de Jesus trabalhou no design e na experiência de uso, e Rodrigo Sales Freire dos Santos na plataforma e no reconhecimento de sinais. A pesquisa teve orientação de Cristiano da Silva Benites. [Artigo no 25º CONIC-SEMESP](https://www.conic-semesp.org.br/anais/files/2025/trabalho-1000014735.pdf)

Os materiais incluem vídeos do [V-LIBRASIL](https://huggingface.co/datasets/ibmectech/v-librasil-raw) e do [INES](https://dicionario.ines.gov.br/), animações da [UFES](https://acervo.sead.ufes.br/materiais/artes/libras/) e trajetórias do [SignVerse-2M](https://huggingface.co/datasets/SignerX/SignVerse-2M). Consulte as [fontes e condições de reutilização](docs/MATERIAIS.md) antes de redistribuir conteúdo ou modelos.
