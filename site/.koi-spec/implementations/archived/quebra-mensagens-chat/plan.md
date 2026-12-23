# Quebra de mensagens do Polvo em balões no chat: plano

> Concluída em 2026-12-23 na PR #8 (`feat/modelo-v1-4-lore-mensagens` → `stage-1`).

## Plano inicial (congelado)

Objetivo: renderizar cada bloco de fala separado por `\n` nas respostas do Polvo como um balão consecutivo próprio no chat (ritmo de quem digita dando Enter no WhatsApp), preservando blocos de código cercados ```` ```...``` ```` inteiros dentro de um único bloco e mantendo o streaming SSE fluido sem pulos bruscos de layout.

Limites:
- Apenas `site/` (`app/chat/**` e testes/utilitários de parsing no front). Não altera contrato da API nem o fluxo do `useChat` / BFF.
- Preservar integralmente a identidade visual, paletas (`app/theme.css`), acessibilidade, histórico salvo em `localStorage` (até 13 chats) e o comportamento do controle *"Ver pensamento"*.
- Blocos cercados ```` ```...``` ```` **nunca** são divididos por `\n` interno; apenas prosa fora de cercas de código vira balões separados.
- Durante o streaming, balões já concluídos não piscam nem remontam; o último balão ativo recebe os tokens em tempo real e um novo balão surge suavemente ao chegar um `\n` fora de cerca de código.

Critérios de aceite:
- Função pura de segmentação (`splitPolvoBubbles(text)`) separa prosa fora de ```` ```...``` ```` por `\n+` em balões consecutivos (ignorando linhas vazias) e preserva blocos de código cercados intactos (inclusive código em streaming ainda sem fechamento ```` ``` ````).
- Respostas antigas sem `\n` (compatibilidade com `v1.31` e modo prévia) continuam renderizando em um único balão idêntico ao atual.
- Uma resposta multi-linha do Polvo exibe 1 único cabeçalho de autor (`Polvo`), 1 único bloco *"Ver pensamento"* acima dos balões, N balões empilhados com espaçamento compacto de grupo (estilo mensageiro) e 1 única pílula de telemetria (`tok/s · TTFT`) abaixo do último balão.
- `npm run lint`, `npm run typecheck` e `npm run build` passam em `site/`, validados em desktop e mobile (`360px` e `1280px`).

Itens:
- P01. Criar utilitário puro `splitPolvoBubbles(text)` para segmentar texto em balões de prosa + blocos de código (lidando com cercas ```` ``` ```` abertas durante o streaming SSE).
- P02. Atualizar a renderização de mensagens do assistente em `site/app/chat/conversation.tsx` para empilhar os balões retornados por `splitPolvoBubbles`, mantendo um único *"Ver pensamento"* e uma única telemetria por turno.
- P03. Ajustar o espaçamento, raios de borda de grupo (primeiro/meio/último balão) e animação suave de entrada em `site/app/chat/chat.module.css` (respeitando `prefers-reduced-motion`).
- P04. Validar em desktop e mobile com respostas curtas, respostas com 4+ linhas, blocos Python em streaming e chats salvos antigos sem `\n`.

## Plano real (vigente)

Objetivo: renderizar cada bloco de fala separado por `\n` nas respostas do Polvo como um balão consecutivo próprio no chat (ritmo de quem digita dando Enter no WhatsApp), preservando blocos de código cercados ```` ```...``` ```` inteiros dentro de um único bloco e mantendo o streaming SSE fluido sem pulos bruscos de layout.

Limites:
- Apenas `site/` (`app/chat/**`, prévia local em `app/api/chat/route.ts` e suíte E2E `e2e/`). Não altera contrato da API nem o fluxo do `useChat` / BFF.
- Preservar integralmente a identidade visual, paletas (`app/theme.css`), acessibilidade, histórico salvo em `localStorage` (até 13 chats) e o comportamento do controle *"Ver pensamento"*.
- Blocos cercados ```` ```...``` ```` **nunca** são divididos por `\n` interno; apenas prosa fora de cercas de código vira balões separados.
- Durante o streaming, balões já concluídos não piscam nem remontam; o último balão ativo recebe os tokens em tempo real e um novo balão surge suavemente ao chegar um `\n` fora de cerca de código.

Itens:
- P01. Criado utilitário puro `splitPolvoBubbles(text)` em `site/app/chat/bubbles.ts` tratando `\r\n`, linhas vazias, cercas ```` ``` ```` completas e cercas abertas durante o streaming SSE.
- P02. Atualizado `site/app/chat/conversation.tsx` para empilhar balões de prosa (`data-bubble="text"`) e blocos de código (`data-bubble="code"`) com `data-pos` (`single`/`first`/`middle`/`last`), mantendo 1 único autor, 1 único *"Ver pensamento"* e 1 única telemetria por turno, sem alterar o texto bruto enviado no histórico.
- P03. Atualizado `site/app/chat/chat.module.css` com espaçamento compacto de grupo, raios de canto agrupados em desktop e mobile, visual de bloco de código compatível com as 3 paletas e animação suave `bubbleIn` desativada em `prefers-reduced-motion`.
- P04. Atualizado o modo prévia local (`site/app/api/chat/route.ts`) com respostas multi-linha usando `\n` [ADDED: D01] e coberto nos testes automatizados Playwright (`site/e2e/api-falsa.mjs` + `site/e2e/chat.spec.ts`) em desktop e celular (`38/38` passando) [ADDED: D02].

## Decisões

- D01 — 2026-12-23 — P04. Renderizar cada novo balão imediatamente assim que `\n` chega no SSE (sem atraso artificial) e atualizar as respostas do modo prévia local (`site/app/api/chat/route.ts`) com `\n`. Motivo: preserva a latência/velocidade real do modelo e permite testar o ritmo de múltiplos balões localmente sem GPU. Origem: acordo com o responsável pelo projeto (PR #8 → `stage-1`).
- D02 — 2026-12-23 — P04. Cobrir respostas multi-linha em streaming e blocos Python cercados diretamente na suíte E2E do Playwright (`site/e2e/chat.spec.ts` + `site/e2e/api-falsa.mjs`), rodando em `computador` e `celular`. Motivo: `stage-1` trouxe a suíte E2E obrigatória no CI (`site.yml`). Origem: integração com `origin/stage-1`.

## Descobertas

- F01 — A decisão de usar `\n` nativo como delimitador de mensagem foi fechada no plano `modelo/.koi-spec/implementations/modelo-v1-4-lore-mensagens/plan.md` (D01), garantindo compatibilidade retroativa com respostas em linha única e legibilidade caso o texto seja exibido sem parsing.
- F02 — O histórico salvo em `localStorage` (`history.ts`) e o payload enviado a `/api/chat` (`prepareSendMessagesRequest`) usam `plain(m)` sem alteração; assim, todos os 34 testes E2E preexistentes e os 4 novos testes (2 cenários × desktop/celular) passaram (`38/38`). Verificado com `npm run test:e2e`.
