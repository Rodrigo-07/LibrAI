# Painel da família: contexto e evolução

> Este histórico acompanha a [demonstração estática](painel-familia.html) com dados de exemplo. Para a versão da plataforma, consulte a [área da família](../librAI/src/pages/FamilyPage.tsx).

## Estado do protótipo

- **06/12/2026 | Revisão em família.** A prática rápida de DORMIR aparece em “Relembrar juntos” após o registro, inclusive ao recarregar se o navegador permitir salvar. A revisão não registra de novo nem duplica DORMIR se o sinal for marcado na missão completa. O registro rápido não muda os indicadores da criança nem conclui a missão.

- **06/12/2026 | Interface do painel.** Rótulos e textos mais diretos, sem repetição de “Visão geral” nem aviso lateral.

- **06/12/2026 | Ajuste visual.** Retirados o selo “Dados de exemplo” e o aviso de demonstração do painel e ajustada a redação da missão de dormir. A orientação sobre referências e variantes em Libras continua. Nenhuma alteração nos dados fictícios, no registro local ou nas integrações. Verificado em Chromium (1440, 390 e 320 px): aviso ausente, missão de dormir, registro único com persistência, progresso inalterado e nenhuma requisição de rede.
- **06/12/2026 | Protótipo V4.** O painel mostra um progresso infantil fictício, os sinais já vistos e as missões de rotina. A criança e o responsável revisam o mesmo vocabulário e se revezam na prática em casa; o adulto não é apenas quem confere a atividade.
- **Piloto DORMIR.** Na missão de dormir, o adulto revê o sinal e convida a criança a praticar fora da tela. O botão “Praticamos juntos” registra a prática uma vez neste navegador. O registro não altera os indicadores de domínio infantil. A referência externa é opcional e pode usar uma variante diferente daquela aprendida pela criança.
- **Dados e integração.** Os exemplos são fictícios. Não há conta, câmera, envio de dados, telemetria ou integração com trilha infantil/API. Os registros da demo ficam só neste navegador e não são sincronizados. A demo não substitui orientação em Libras.

- **13/12/2026 | Painel com dados da criança.** Na branch `new-feat`, a área Para a família da plataforma React (`librAI/src/components/family/RoutineMissions.tsx`) traz as missões por rotina, as etapas de cada sinal e o Relembrar juntos com o progresso real da criança. O treino do adulto com a câmera marca o sinal como revisto. Esta página estática continua com dados de exemplo.

## Revisão

Abra [painel-familia.html](painel-familia.html) com o mesmo servidor local usado para a pasta `pages/` no README. Para revisão manual, abra a missão de dormir, marque “Praticamos juntos”, tente registrar novamente e recarregue. O registro deve aparecer uma vez, sem alterar o progresso infantil. Verifique as outras missões, o fechamento por Escape com retorno de foco e a navegação em telas estreitas.

Antes de qualquer teste com famílias: revisar sinal, variante e material com educador surdo de Libras; decidir como a trilha real vai informar o vocabulário da criança e como o registro será protegido. Manter esta página atualizada quando mudar uma rotina, sinal, dado, teste ou ponto pendente. Não confundir evolução do protótipo com validação pedagógica.
