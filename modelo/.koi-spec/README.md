# .koi-spec: modelo

Demandas que só mexem em `modelo/`. Padrão: [`koi-spec`](../../.agents/skills/koi-spec/SKILL.md). A regra de onde cada demanda fica está no [AGENTS.md](../../AGENTS.md) da raiz. Decisões duráveis: [adrs/](adrs/README.md).

## Abertas

| Demanda | Estado | Próximo passo |
| --- | --- | --- |
| [modelo-v1-4-lore-mensagens](implementations/modelo-v1-4-lore-mensagens/plan.md) | `v1.41` validada em vLLM FP8 (PR #8 · `feat/modelo-v1-4-lore-mensagens`) | revisar/mergear PR #8 e publicar `v1.41` quando desejar |

Os dois itens de observabilidade de [travas-producao-concorrencia.md](../docs/travas-producao-concorrencia.md) seguem pendentes, sem demanda aberta.

## Arquivadas

| Demanda | Resultado |
| --- | --- |
| [llama-local-na-gpu](implementations/archived/llama-local-na-gpu/plan.md) | descartada sem execução; o vLLM ficou como único caminho |
| [mvp](implementations/archived/mvp/plan.md) | Grilo v1.31 treinado, avaliado e no ar; decisões D01 a D07 |

O plano do MVP é anterior ao koi-spec e mantém o formato original. Ele cobria o projeto inteiro e foi dividido: a parte do site está em [`site/.koi-spec/`](../../site/.koi-spec/implementations/archived/mvp/plan.md), e a da API, no repositório dela.

## Mapa de migração

Os textos arquivados citam os caminhos antigos.

| Antes | Agora |
| --- | --- |
| repositório `ia-do-polvo` | `ia-popular` |
| `~/ia-do-polvo`, no WSL2 | `~/ia-popular` |
| `docs/plan.md` | `implementations/archived/mvp/plan.md`, aqui e em `site/.koi-spec/` |
| `tasks.md` | `implementations/archived/mvp/tasks.md`, aqui e em `site/.koi-spec/` |
| `docs/` (demais arquivos) | `modelo/docs/` |
| `src/`, `configs/`, `reports/` | `modelo/src/`, `modelo/configs/`, `modelo/reports/` |
