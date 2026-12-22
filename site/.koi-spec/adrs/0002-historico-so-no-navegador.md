# 0002: histórico de conversas só no navegador

- Data: 2026-12-21 (registrado em 2026-12-22)
- Status: accepted
- Origem: plano do MVP
- Plano: [MVP](../implementations/archived/mvp/plan.md), D09

## Contexto

O chat não tem login, e o projeto decidiu não guardar o texto das conversas no servidor.

## Decisão

As conversas ficam no `localStorage`, com limite de 13. O cliente envia o histórico a cada mensagem.

## Alternativas

Não registradas na época.

## Consequências

- Limpar o navegador ou trocar de aparelho perde o histórico, e não há como recuperá-lo.
- Quem usa o mesmo navegador vê as conversas salvas.
- Quando o armazenamento enche, o site mantém só as 6 conversas mais recentes.
- O histórico que chega ao servidor é informado pelo cliente e não prova o que o modelo respondeu antes.

## Referências

- `site/app/chat/history.ts`
