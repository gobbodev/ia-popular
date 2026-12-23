# Refatoração do site: plano

## Plano inicial (congelado)

Congelado em 2026-12-23, com o ok do Gabriel. P01 foi executado antes, a pedido dele.

Objetivo: cada parte do chat em seu lugar, seguindo as skills da Vercel, e corrigir os defeitos que a revisão encontrou, sem mudar o visual.

Limites:
- Só `site/`. Contrato da API, rotas do servidor do site e formato do histórico salvo no navegador não mudam.
- Sem biblioteca nova de estado ou de busca de dados: o site já usa `useSyncExternalStore` em `turnstile.tsx` e `taxado.ts`, e isso basta.
- Recursos desligados de propósito (paletas e anúncios) ficam.
- Comportamento só muda nos itens que dizem isso (P05 e P06), com teste no mesmo item.

Critérios de aceite:
- `conversation.tsx` só escolhe a conversa e monta as partes. Nenhum arquivo do chat mistura rede, estado e tela.
- As 77 fotos de referência (7 tamanhos de tela, 11 estados) continuam iguais, fora o que P05 e P06 mudarem de propósito.
- Os testes do chat existentes passam sem edição, fora os de P05 e P06.
- As sabotagens da demanda `testes-do-chat` continuam reprovadas depois da divisão.
- Lint, tipos, testes e build passam.

Itens:
- P01. Remover o que nunca aparece: barra antiga, cabeçalho e calçadão do chat, variantes de componente, função, ícone e regras de CSS sem uso.
- P02. Tirar a rede da tela: envio das mensagens em `transport.ts` e um `status.ts` único para `/api/status`, usado pelo chat e pelo mascote da página inicial. Substitui os eventos `polvo:*` de cota e de atualização. Skills: `state-decouple-implementation`, `state-lift-state`, `client-swr-dedup`.
- P03. Dividir a tela em barra do topo, mensagens, campo de escrita e janelas. As duas janelas passam a usar uma base comum. Mensagem pronta não renderiza de novo a cada pedaço da resposta. Skills: `architecture-compound-components`, `patterns-explicit-variants`, `rerender-memo`.
- P04. Separar o CSS por parte, juntar as regras repetidas e trocar os nomes `mobile*`, que hoje valem também no computador.
- P05. Corrigir defeitos: abrir uma conversa antiga não pode mudá-la de posição (`rerender-move-effect-to-event`), e começar conversa nova não pode travar o campo.
- P06. Acessibilidade e uso (`web-design-guidelines`): título da página para leitor de tela, nome no campo, rolagem presa dentro das janelas e confirmação no lugar certo.
- P07. Página inicial montada no servidor, com só o menu no navegador.

## Plano real (vigente)

Objetivo: cada parte do chat em seu lugar, seguindo as skills da Vercel, e corrigir os defeitos que a revisão encontrou, sem mudar o visual.

Limites:
- Só `site/`. Contrato da API, rotas do servidor do site e formato do histórico salvo no navegador não mudam.
- Sem biblioteca nova de estado ou de busca de dados: o site já usa `useSyncExternalStore` em `turnstile.tsx` e `taxado.ts`, e isso basta.
- Recursos desligados de propósito (paletas e anúncios) ficam.
- Comportamento só muda nos itens que dizem isso (P05 e P06), com teste no mesmo item.

Critérios de aceite:
- `conversation.tsx` só escolhe a conversa e monta as partes. Nenhum arquivo do chat mistura rede, estado e tela.
- As 77 fotos de referência (7 tamanhos de tela, 11 estados) continuam iguais, fora o que P05 e P06 mudarem de propósito.
- Os testes do chat existentes passam sem edição, fora os de P05 e P06.
- As sabotagens da demanda `testes-do-chat` continuam reprovadas depois da divisão.
- Lint, tipos, testes e build passam.

Itens:
- P01. Remover o que nunca aparece: barra antiga, cabeçalho e calçadão do chat, variantes de componente, função, ícone e regras de CSS sem uso.
- P02. Tirar a rede da tela: envio das mensagens em `transport.ts` e um `status.ts` único para `/api/status`, usado pelo chat e pelo mascote da página inicial. Substitui os eventos `polvo:*` de cota e de atualização. Skills: `state-decouple-implementation`, `state-lift-state`, `client-swr-dedup`.
- P03. Dividir a tela em barra do topo, mensagens, campo de escrita e janelas. As duas janelas passam a usar uma base comum. Mensagem pronta não renderiza de novo a cada pedaço da resposta. Skills: `architecture-compound-components`, `patterns-explicit-variants`, `rerender-memo`.
- P04. Separar o CSS por parte, juntar as regras repetidas e trocar os nomes `mobile*`, que hoje valem também no computador.
- P05. Corrigir defeitos: abrir uma conversa antiga não pode mudá-la de posição (`rerender-move-effect-to-event`), e começar conversa nova não pode travar o campo. O aviso de "Resultado copiado" aparece em qualquer tela, e apagar a conversa que acabou de nascer limpa a tela. [CHANGED: D05]
- P06. Acessibilidade e uso (`web-design-guidelines`): título da página para leitor de tela, nome no campo, rolagem presa dentro das janelas e confirmação ao apagar, não ao começar outra conversa. [CHANGED: D03]
- P07. Página inicial montada no servidor, com só o menu no navegador.

## Decisões

- D01. 2026-12-23. Remover o código morto primeiro e só depois planejar a divisão com base nas skills, em uma demanda só. Origem: Gabriel.
- D02. 2026-12-23. Um PR único para a `stage-1`, com tudo pronto e testado. O andamento é acompanhado pelas tarefas, não por commits. Origem: Gabriel.

- D03. 2026-12-23. P06. "Nova conversa" passa a ser direta, e apagar uma conversa salva passa a pedir confirmação. Começar ou abrir outra conversa no meio de uma resposta salva antes o que já chegou, porque sem a confirmação isso se perderia. Origem: Gabriel, com o detalhe do salvamento do orquestrador.
- D04. 2026-12-23. As ondas 2 e 3 são feitas em série por um executor só. As partes dividem os mesmos tipos e o mesmo CSS, que são reescritos juntos; separar em paralelo criaria conflito em vez de ganho. Origem: orquestrador.
- D05. 2026-12-23. P05. Incluir os defeitos F09 e F10, encontrados durante a divisão. Origem: orquestrador.

## Descobertas

- F01. O cabeçalho, o calçadão e a barra do chat ficavam escondidos em qualquer largura: uma regra os escondia até 760 px e outra a partir de 761 px. `chat.module.css`, antes de P01.
- F02. Abrir uma conversa antiga regrava a data dela e a leva para o topo da lista. Reproduzido: `nova, antiga` virou `antiga, nova` só de abrir. A causa é o efeito que salva sempre que há mensagens e o chat está pronto. Leva a P05.
- F03. Ao começar conversa nova, o campo fica travado até `/api/status` responder: 2 s com a resposta atrasada em 1,5 s. O estado mora dentro da conversa, que é remontada. Leva a P02 e P05.
- F04. O chat não tem nenhum título de nível 1 para leitor de tela: o `h1` existe, mas está com `display: none`. Leva a P06.
- F05. "Nova conversa" pede confirmação, mas a conversa continua salva. Apagar uma conversa salva é definitivo e não pede nada. Leva a P06 e à dúvida aberta.
- F06. Digitar não é lento. Com 60 mensagens e processador 4x mais lento, cada tecla custa 13,7 ms, contra 8,3 ms com 2 mensagens. A otimização de P03 é para a resposta chegando aos poucos, que passa pelo mesmo caminho; isso não foi medido. Depois de P03, com as mesmas 60 mensagens, a tecla custa 7,9 ms.
- F07. O peso das páginas está no mascote: 1,3 MB de imagem no chat e 1,7 MB na página inicial, contra cerca de 200 KB de código. Cada pose nova baixa mais 1,2 a 3,1 MB. Fora desta demanda.
- F08. O limite de 640 caracteres está fixo em quatro pontos do site, e a API já o informa em `/api/status`. O aviso de 1.300 tokens também é fixo. Leva a P02.
- F09. "Resultado copiado!" nunca aparecia no computador: o aviso só era visível até 760 px. Leva a D05.
- F10. Apagar a conversa recém-criada não limpava a tela, e a mensagem seguinte a salvava de novo. Leva a D05.
- F11. Montar a página inicial no servidor não reduziu o código baixado: cerca de 200 KB antes e depois. O ganho de P07 é de organização, não de peso.
- F12. As fotos pegaram duas regressões que os testes não viam, ambas corrigidas: título longo na lista de chats e ícone do Grilo, que dependia de um `id` em `theme.css`.
