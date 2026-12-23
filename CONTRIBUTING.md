# Como contribuir

Toda mudança passa pela `stage-1` antes de chegar à `main`, sempre por pull request.

A `stage-1` é a branch permanente de staging. O caminho de uma mudança é:

1. A branch de trabalho nasce da `stage-1`, e o PR aponta para ela (merge com squash).
2. A mudança é testada no ambiente de staging, junto com as outras.
3. Depois de testada, um PR da `stage-1` para a `main` publica em produção (**merge commit**, nunca squash: o squash faria as duas branches se desencontrarem).

A `stage-1` nunca é apagada. Correção urgente pode ir direto para a `main`; logo depois, traga a `main` para a `stage-1`.

| Item | Regra | Exemplo |
| --- | --- | --- |
| Branch | `tipo/descricao-curta`, em minúsculas e sem acento | `feat/limite-diario` |
| Commit | `tipo(area): descrição`; a área é opcional | `fix(chat): corrige a rolagem no celular` |
| Título do PR | igual ao do commit, porque vira o commit na `stage-1` | `docs: explica o treino` |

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

1. Crie a branch a partir da `stage-1` atualizada.
2. Rode `bun install` em `site/`. Isso também liga o Husky, inclusive em cada worktree nova.
3. Se mexeu no site, rode `bun run lint` e `bun run build` em `site/`. Para o modelo, veja [`modelo/README.md`](modelo/README.md).
4. Abra o PR para a `stage-1` e espere as checagens. Faça squash e apague a branch de trabalho.
5. Para continuar, crie outra branch a partir da `stage-1`. Depois do squash, a antiga não serve mais.

O Husky avisa antes de o erro sair do seu computador, e a pipeline confere de novo no PR. No commit, ele também roda o lint nos arquivos alterados do site.
