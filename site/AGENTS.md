<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Este projeto

Planos ficam em `.koi-spec/` ([índice](.koi-spec/README.md)); a skill do padrão está em `../.agents/skills/koi-spec/SKILL.md`.

Skills em `.agents/skills/`, instaladas pelo skills.sh e fixadas em `skills-lock.json`:

| Skill | Quando abrir |
| --- | --- |
| `vercel-react-best-practices` | escrever ou revisar componente, busca de dados ou bundle |
| `vercel-composition-patterns` | dividir componente grande ou redesenhar props |
| `web-design-guidelines` | revisar interface, acessibilidade e UX |
| `next-dev-loop` | conferir uma mudança no app rodando; exige `agent-browser` 0.31.1 ou mais novo |

Se uma skill divergir dos docs em `node_modules/next/dist/docs/`, valem os docs, porque acompanham a versão instalada.

A identidade visual já foi escolhida (paletas em `app/theme.css`, mascote próprio). As skills de interface servem para corrigir uso e acessibilidade, não para trocar o visual.

O site usa bun para instalar e chamar os scripts (`bun.lock` é o único lockfile); o Next e o Playwright rodam em Node. Use `bun run test`, porque `bun test` chama outro executor.

Em `app/chat/`, cada arquivo cuida de uma coisa: `transport.ts` fala com a API, `use-chat-session.ts` guarda a conversa e as telas recebem tudo por propriedades. O status da API vem só de `app/status.ts`; não faça outra consulta a `/api/status`. Cada parte tem o próprio CSS.

A página inicial fica em `app/home/`, também com um CSS por parte; em `globals.css` fica só o que ela divide com o chat. A regra do jogo está em `memory-rules.ts`, sem React. As rotas de `app/api/` chamam a API só por `callBackend` (`src/lib/server/backend.ts`), que põe o segredo, o tempo limite e o cancelamento.

`bun run lint` e `bun run typecheck` são as checagens rápidas. `bun run test` cobre a comparação de contrato e a regra do jogo. `bun run test:e2e` compila o site e testa as rotas, o chat e a página inicial no navegador, em computador e celular, contra uma API falsa (`e2e/api-falsa.mjs`). A pipeline roda tudo em cada PR.

Na primeira vez, instale o navegador com `bunx playwright install chromium`. Se mudar o comportamento do chat de propósito, mude o teste no mesmo PR.

`bun run contract:check` compara o `openapi.public.json` com a API em produção, pela rota `/api/contract`. A pipeline roda isso nos PRs para a `main` e uma vez por dia (na `stage-1` não, porque lá o site pode depender de algo que a API ainda não publicou): campo ou rota que falta reprova, novidade só avisa. Se reprovar, publique a API primeiro.
