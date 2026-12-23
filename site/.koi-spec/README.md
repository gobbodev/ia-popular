# .koi-spec: site

Demandas que só mexem em `site/`. Padrão: [`koi-spec`](../../.agents/skills/koi-spec/SKILL.md). A regra de onde cada demanda fica está no [AGENTS.md](../../AGENTS.md) da raiz. Decisões duráveis: [adrs/](adrs/README.md).

## Abertas

| Demanda | Estado | Próximo passo |
| --- | --- | --- |
| [quebra-mensagens-chat](implementations/quebra-mensagens-chat/plan.md) | concluída na PR #8 (`stage-1`) | validar no preview da Vercel e arquivar após merge |

## Arquivadas

| Demanda | Resultado |
| --- | --- |
| [jogo-cinco-fases](implementations/archived/jogo-cinco-fases/plan.md) | cinco fases, sorteio de qualquer posição e pontuação por erros |
| [seo-compartilhamento](implementations/archived/seo-compartilhamento/plan.md) | marca IA Popular, ícones, prévia social e metadados das duas páginas |
| [testes-do-chat](implementations/archived/testes-do-chat/plan.md) | chat testado no navegador em cada PR, antes da refatoração |
| [mvp](implementations/archived/mvp/plan.md) | chat no ar em www.iapopular.com, com BFF, Turnstile e histórico local; decisões D08 e D09 |
| [previa-site](implementations/archived/previa-site/plan.md) | landing page, mascote e paletas; o chat entrou depois, no MVP |

## Mapa de migração

| Antes | Agora |
| --- | --- |
| `site/plan.md` | `implementations/archived/previa-site/plan.md` |
| `site/tasks.md` | `implementations/archived/previa-site/tasks.md` |
| `docs/plan.md` e `tasks.md`, na parte do site | `implementations/archived/mvp/` |
