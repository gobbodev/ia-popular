# .koi-spec: site

Demandas que só mexem em `site/`. Padrão: [`koi-spec`](../../.agents/skills/koi-spec/SKILL.md). A regra de onde cada demanda fica está no [AGENTS.md](../../AGENTS.md) da raiz. Decisões duráveis: [adrs/](adrs/README.md).

## Abertas

Nenhuma.

## Arquivadas

| Demanda | Resultado |
| --- | --- |
| [refatoracao-do-site-2](implementations/archived/refatoracao-do-site-2/plan.md) | rotas, página inicial, jogo e mascote organizados; foco do teclado corrigido |
| [refatoracao-do-site](implementations/archived/refatoracao-do-site/plan.md) | chat dividido por responsabilidade, defeitos corrigidos e página inicial no servidor |
| [quebra-mensagens-chat](implementations/archived/quebra-mensagens-chat/plan.md) | respostas em balões, com bloco de código inteiro |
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
