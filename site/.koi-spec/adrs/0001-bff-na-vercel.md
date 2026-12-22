# 0001: BFF na Vercel entre o navegador e a API

- Data: 2026-12-21 (registrado em 2026-12-22)
- Status: accepted
- Origem: plano do MVP
- Plano: [MVP](../implementations/archived/mvp/plan.md), D08

## Contexto

A API é privada e protege uma GPU cara. Se o navegador a chamasse direto, o endereço ficaria exposto e os dados de IP e identidade viriam do cliente.

## Decisão

O navegador só chama rotas do próprio site (`/api/chat`, `/api/status`, `/api/ads`). As Route Handlers repassam para a API, com autenticação entre servidores e variáveis que nunca usam o prefixo `NEXT_PUBLIC_`.

## Alternativas

Não registradas na época.

## Consequências

- IP e país do visitante vêm dos headers da borda da Vercel. Hospedar em outro lugar exige rever `backend.ts`.
- O estado da GPU é consultado a cada 30 s, em vez de manter uma conexão aberta em função serverless.
- Sem `POLVO_API_URL`, o site roda em modo de prévia, então o repositório público funciona sozinho.
- Recurso novo da API precisa de uma rota correspondente aqui.

## Referências

- `site/src/lib/server/backend.ts`
- `site/app/api/`
