# Refatoração do site, parte 2: tarefas

Fonte de escopo: [plan.md](plan.md). Um executor, em série (D02).

## Onda 1: proteção

- [x] T01 → P01. `e2e/rotas.spec.ts`, jogo inteiro e trava de VPN em `e2e/home.spec.ts`. Evidência: 70 testes passando no código antigo e 131 fotos de referência, em 7 tamanhos de tela.

## Onda 2: servidor

- [x] T02 → P02. `callBackend` em `src/lib/server/backend.ts` e `app/api/chat/demo.ts`. Evidência: os testes de T01 passaram sem edição; o modo de demonstração foi conferido à mão, rota por rota.

## Onda 3: página inicial

- [x] T03 → P03. `mascot.tsx` só desenha; a consulta do status ficou em `home/hero-mascot.tsx`.
- [x] T04 → P04. `memory-rules.ts`, `memory-cards.tsx`, `memory-chart.tsx` e `memory-game.tsx`. Evidência: `scripts/memory-rules.test.mjs`.
- [x] T05 → P05. Um CSS por parte em `app/home/`. Evidência: 131 fotos sem diferença, fora duas variações que já existiam entre duas fotos do código antigo.
- [x] T06 → P06. Evidência: três testes só com teclado.

## Onda 4: fechamento

- [x] T07 → P07. README e `AGENTS.md`.
- [x] T08. Quinze sabotagens, todas reprovadas pelos testes. Conferido no preview do PR #19, com a API de stage: página inicial, jogo, status, contrato, anúncio e uma conversa.

## Próximo passo

- Nenhum.

## Fechamento

- Data: 2026-12-23. Critérios de aceite atendidos. Entrega no PR #19, para a `stage-1`.

## Dúvidas abertas

- Nenhuma.
