# Quebra de mensagens do Polvo em balões no chat: execução

## Onda 1 — base
- [x] T01 → P01. Criado `site/app/chat/bubbles.ts` com `splitPolvoBubbles(text)` (suporta texto em 1 linha, múltiplas quebras `\n`, linhas vazias, blocos ```` ```python ... ``` ```` fechados e abertos durante streaming SSE).

## Onda 2 — interface (depende de T01)
- [x] T02 → P02, P03. Atualizados `site/app/chat/conversation.tsx` (renderização agrupada com `data-bubble` e `data-pos`, 1 único *"Ver pensamento"* e 1 única telemetria por turno) e `site/app/chat/chat.module.css` (raios de grupo desktop/mobile, bloco de código com rolagem horizontal e animação `bubbleIn` respeitando `prefers-reduced-motion`). Atualizadas também as respostas de prévia local em `site/app/api/chat/route.ts` com `\n`.

## Onda 3 — integração e QA visual (depende de T02)
- [x] T03 → P04. Adicionados 2 novos cenários na suíte Playwright (`site/e2e/api-falsa.mjs` e `site/e2e/chat.spec.ts`: streaming multi-linha + preservação de bloco Python + preservação do `\n` no histórico). Validados `npm ci`, `npm run lint`, `npm run typecheck`, `npm test` (`15/15`) e `npm run test:e2e` (`38/38` em `computador` e `celular`).

## Próximo passo
- Nenhum.

## Fechamento
- Data: 2026-12-23. Balões e bloco de código conferidos no navegador, no staging; em produção pela PR #12.

## Dúvidas abertas
- Nenhuma.
