# IA do Polvo

- Antes de planejar ou executar trabalho com várias etapas, leia `.agents/skills/koi-spec/SKILL.md`. Correção local pequena dispensa plano.
- Cada parte tem o próprio `.koi-spec/`: demanda que só mexe em `site/` fica em `site/.koi-spec/`, e a que só mexe em `modelo/` fica em `modelo/.koi-spec/`. Demanda que toca a API ou cruza as partes fica no `.koi-spec/` do repositório da API, que é privado. Não crie `.koi-spec/` nesta raiz.
- Ao mexer em `site/`, leia também `site/AGENTS.md`. As skills de lá ficam em `site/.agents/skills/` e nem todo agente as descobre sozinho a partir da raiz, então abra o `SKILL.md` pelo caminho.
- A `stage-1` é a branch permanente de staging: crie a sua a partir dela e abra o PR para ela. Só o PR da `stage-1` leva mudança para a `main` (merge commit, sem apagar a `stage-1`).
- Toda mudança entra por PR, em branch `tipo/descricao-curta`, com commits e título `tipo(area): descrição`. Tipos: `feat`, `fix`, `refactor`, `docs`, `test`, `ci`, `chore`. Não envie direto para a `main` ou a `stage-1` nem pule os hooks. Detalhes no [CONTRIBUTING.md](CONTRIBUTING.md).
- `site/openapi.public.json` é o contrato com a API e é gerado a partir dela. Mudança de contrato começa na API, e a pipeline reprova o site se a API em produção não atender o que ele lê.
- Este repositório foi feito para ser público. Não registre aqui endereço de infraestrutura, nome de projeto privado nem detalhe de vulnerabilidade ainda aberta, porque o histórico do git preserva o que for apagado depois.
- `site/.env.local` tem segredo real. Para conhecer as variáveis, leia `site/.env.example`.
- Treino e inferência rodam no WSL2, não no Python do Windows. Os comandos estão em `modelo/README.md`.
