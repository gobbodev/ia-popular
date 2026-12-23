# Como contribuir

Toda mudança entra na `main` por pull request.

Mudanças grandes passam antes por uma branch de stage, numerada por lote: `stage-1`, `stage-2` e assim por diante. Os PRs do lote apontam para ela. Quando tudo estiver testado no preview, um PR leva a stage inteira para a `main`, e ela é apagada. Correção urgente vai direto para a `main`.

| Item | Regra | Exemplo |
| --- | --- | --- |
| Branch | `tipo/descricao-curta`, em minúsculas e sem acento | `feat/limite-diario` |
| Branch de stage | `stage-N` | `stage-1` |
| Commit | `tipo(area): descrição`; a área é opcional | `fix(chat): corrige a rolagem no celular` |
| Título do PR | igual ao do commit, porque vira o commit na `main` | `docs: explica o treino` |

| Tipo | Quando usar |
| --- | --- |
| `feat` | algo novo para quem usa |
| `fix` | correção de defeito |
| `refactor` | muda o código, não o comportamento |
| `docs` | documentação |
| `test` | testes |
| `ci` | pipeline e deploy |
| `chore` | manutenção, dependências e configuração |

## Passo a passo

1. Crie a branch a partir da `main` atualizada, ou da `stage-N`, se a mudança fizer parte do lote.
2. Rode `npm ci` em `site/`. Isso também liga o Husky, inclusive em cada worktree nova.
3. Se mexeu no site, rode `npm run lint` e `npm run build` em `site/`. Para o modelo, veja [`modelo/README.md`](modelo/README.md).
4. Abra o PR e espere as checagens. O merge é sempre squash, e a branch é apagada.
5. Para continuar, crie outra branch a partir da mesma base. Depois do squash, a antiga não serve mais.

O Husky avisa antes de o erro sair do seu computador, e a pipeline confere de novo no PR. No commit, ele também roda o lint nos arquivos alterados do site.
