# Segurança e privacidade

[Início](README.md) · [Configuração local](docs/DESENVOLVIMENTO.md) · [Operação](PAGES.md)

## Como relatar uma falha

Envie um relato privado aos mantenedores. Se a opção **Report a vulnerability** estiver habilitada na aba **Security** do GitHub, use esse canal. Caso contrário, solicite um contato privado sem descrever a falha em público. Informe o componente, a versão, o impacto e uma reprodução com dados fictícios.

Não anexe gravações de crianças, dados de contas, códigos escolares, tokens ou capturas que identifiquem pessoas. Se houver uma credencial exposta, revogue ou troque o valor no serviço de origem. Apagar o texto do último commit não invalida a credencial.

## O que sai do dispositivo

| Situação | Destino e conteúdo |
| --- | --- |
| Reconhecimento no Pages | A câmera é processada no navegador. O site baixa modelos, referências e vídeos. |
| Reconhecimento no protótipo Python | Os quadros da câmera seguem para os WebSockets configurados. Mantenha os servidores restritos à máquina de desenvolvimento. |
| Sem conta | O progresso fica associado ao navegador e à origem do site. |
| Com conta | O serviço configurado recebe dados de perfil, progresso e resultados, inclusive os códigos dos ajustes. A escola acessa o que a família vinculada compartilha. |
| Tutor e conversa com IA | Conforme o recurso, podem ser enviados texto digitado, identificadores de sinais e medidas de prática. Evite informações pessoais em campos livres. |

O cadastro publicado usa o e-mail como identificador de login. Não há confirmação de propriedade nem recuperação de senha por e-mail. Confirme o código com a escola antes de vincular uma família. O identificador derivado do e-mail é pseudônimo.

## Credenciais e ambientes

- Mantenha `.env` e `librAI/.env.development.local` fora do Git. O [exemplo do Vite](librAI/.env.example) contém apenas endereços locais.
- [A configuração do Pages](librAI/.env.pages) contém parâmetros de cliente publicados no bundle. Nunca use o prefixo `VITE_` em chaves administrativas, senhas ou strings de conexão.
- O acesso deve ser limitado pelas permissões do banco e pela sessão autenticada. Confira as [migrações](supabase/migrations/) e execute [os testes de isolamento](supabase/tests/access.sql) em um ambiente de teste.
- Mantenha bancos SQLite, backups, gravações, conjuntos privados de treinamento e bancos locais de frases fora do controle de versão. Sirva apenas a pasta pública.
- Para uma instalação independente, configure o seu próprio Supabase antes de usar contas. Um fork com a configuração original continua conectado ao serviço do projeto.

## Antes de abrir o repositório

1. Revise arquivos, histórico, branches, tags, releases e artefatos. A lista de exclusões do Git só protege arquivos ainda não rastreados.
2. Troque segredos compartilhados fora do canal apropriado. Revise tokens, permissões de escrita e acesso aos dados de produção.
3. Confira o direito de distribuir [os materiais e dados derivados](docs/MATERIAIS.md). Use exemplos sintéticos em issues, testes e demonstrações.
4. Teste o fluxo de perfis e o isolamento entre famílias e escolas em ambiente de teste antes de alterar permissões.
