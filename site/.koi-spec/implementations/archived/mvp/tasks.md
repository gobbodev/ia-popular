# Tarefas do MVP: site

> Plano anterior ao koi-spec, sem plano inicial congelado. Em 2026-12-22 o documento único foi dividido por parte do projeto. O texto e os IDs são os originais; só os links mudaram. Por isso faltam números na sequência.

| ID | Tarefa | Dep. | Status | Critério de aceite |
| :---: | :--- | :---: | :---: | :--- |
| **T03** | Estruturar backend (API privada), contrato `openapi.public.json`, frontend Next.js (`site/`) e servidor OpenAI local (`serve_local_llm.py`) | T01 | `done` | `site/` (`tsc`, `eslint`, `next build`) e API verdes; streaming SSE + `/v1/gpu/status/stream` + `/v1/ads` validados. |
| **T07** | Publicar adaptador vencedor e validar E2E ao vivo no navegador (`Next.js BFF :3000` → API local `:3333` → `vLLM 0.35.0 FP8 :8000`) | T06b | `done` | Validado ao vivo em `http://localhost:3000/chat` via BFF proxy (`/api/status` e `/api/chat`): seletor exibindo `Grilo ia-do-polvo-bolt-e4b-v1.31`, resposta real sem mock (`"eae companheiro tudo certo por aqui manda o que ce precisa"`), telemetria, barra de contexto e zero erros de console. |
| **T08** | Implementar travas de produção ([docs/travas-producao-concorrencia.md](../../../../../modelo/docs/travas-producao-concorrencia.md)) e subir serving público em `vLLM` na AWS (`g6.xlarge` L4 24 GB) | T07 | `done` | `vLLM 0.35.0` FP8 (64k contexto, KV cache `197.746` tokens) em produção na `g6.xlarge` (L4 24 GB) com `vllm bench serve` validado em `1`, `8` e `24` simultâneos (`reports/bench-g6-xlarge-l4-v1.31.json`: pico `840 tok/s`, `33,3 tok/s` por usuário e TTFT mediano `166,5 ms` em 24x, `0` falhas); front publicado na Vercel em `https://www.iapopular.com` com BFF proxy, Turnstile e proteções de cota ativas. |

As três cruzam as partes. Aqui interessam o frontend, o BFF e a publicação na Vercel.

## Fechamento

- Data do arquivamento: 2026-12-22. As tarefas já constavam como `done`; nada foi testado de novo para arquivar.
- Decisões que viraram ADR: D08 → [0001](../../../adrs/0001-bff-na-vercel.md), D09 (histórico) → [0002](../../../adrs/0002-historico-so-no-navegador.md).
- A curva do QI, também em D09, é regra de produto e está em `site/app/score.ts`.
