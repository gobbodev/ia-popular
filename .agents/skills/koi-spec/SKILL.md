---
name: koi-spec
description: koi-spec pattern, mandatory for every new implementation plan. Maintain active plan.md and tasks.md under .koi-spec/implementations/<demand>/, move completed demands to .koi-spec/implementations/archived/, and map architecture decisions in .koi-spec/adrs/. Use when planning, dispatching parallel subagents, continuing, changing, validating or archiving an implementation, or recording architecture decisions. Preserve an initial snapshot and an evolving real plan with [CHANGED] markers.
---

# koi-spec

koi-spec é o padrão para planejar, acompanhar e executar implementações: manter o acordo de implementação legível para quem retomar o trabalho sem acesso ao chat e executá-lo com subagentes em paralelo sem que eles se cruzem. Todo plano novo segue obrigatoriamente este padrão; planos antigos em outros formatos ficam onde estão, sem migração. Aplicar a tarefas com várias etapas, mudanças de escopo ou duração de várias sessões; uma correção local simples dispensa plano e segue a convenção do projeto.

## Estrutura e autoridade

Guardar `plan.md` e `tasks.md` em `.koi-spec/implementations/<demanda>/`, na raiz do projeto (em workspace com vários repositórios, na raiz do workspace), onde `<demanda>` é um nome curto e estável, como `blog-pacote-compartilhado`. Criar a estrutura se não existir:

```text
.koi-spec/
├── README.md                         # índice das implementações e mapa de migração
├── implementations/
│   ├── <demanda>/                     # implementação aberta: plan.md + tasks.md
│   └── archived/
│       └── <demanda>/                 # implementação concluída, registro preservado
└── adrs/
    ├── README.md                      # panorama das decisões arquiteturais
    ├── template.md                    # modelo de ADR
    └── NNNN-<decisao>.md              # registro de decisão arquitetural
```

Antes de criar uma demanda, procurar tanto em `implementations/` quanto em `implementations/archived/` (e na raiz antiga de `.koi-spec/`, se ainda não foi migrada). Se existir, ler seu estado e continuar nela, sem duplicá-la. Reservar `archived` para a pasta de arquivo. Manter o nome da demanda estável e nunca apagar seu registro; movimentações permitidas são migração para esta estrutura, arquivamento ao concluir e retorno para a área ativa ao reabrir. Mover sempre a pasta inteira, preservando artefatos e histórico; não sobrescrever um destino existente. Não sobrescrever planos existentes sem antes ler seu estado. Atualizar o índice `.koi-spec/README.md` e os links vivos quando o caminho mudar; referências históricas podem ser resolvidas pelo mapa de migração, sem reescrever snapshots.

Em `plan.md`, manter **nesta ordem**:

1. **Plano inicial (congelado)**: objetivo, limites, critérios de aceite e itens da proposta acordada quando a implementação começou. Nunca reescrever este snapshot depois disso.
2. **Plano real (vigente)**: cópia inicial integral do plano congelado, depois atualizada conforme decisões e descobertas. Esta seção define a intenção atual, inclusive os critérios de aceite.
3. **Decisões**: escolhas que alteram escopo, comportamento, contrato, arquitetura ou abordagem relevante.
4. **Descobertas**: fatos encontrados no código, testes ou pesquisa, com evidência e impacto. Distinguir fatos verificados de hipóteses.

Em `tasks.md`, manter apenas trabalho e validação: tarefas agrupadas em ondas de execução, vinculadas aos IDs do plano real, cada uma com dependências, território e estado — `[ ]` pendente, `[~]` em execução, `[x]` concluída, `[!]` bloqueada, `[-]` cancelada. O código e os testes demonstram a implementação; o plano real descreve a intenção; `tasks.md` descreve o andamento. Evitar copiar as decisões integralmente para `tasks.md`.

## Criar e atualizar

1. Investigar o projeto — em paralelo quando houver áreas independentes (ver **Executar em paralelo**) — e formular objetivo, restrições e critérios verificáveis. Durante a elaboração, revisar livremente a proposta. Ao começar a implementação, congelar o plano inicial e copiá-lo integralmente, com os mesmos IDs, para o plano real.
2. Dar IDs estáveis aos itens (`P01`, `P02`...), às decisões (`D01`...) e às descobertas (`F01`...). Não renumerar IDs existentes. Criar tarefas (`T01`...) conforme **Montar as tarefas**: cada uma aponta para o item de plano pertinente, declara dependências e território e indica como verificar a conclusão.
3. Quando uma conversa ou evidência mudar uma escolha relevante, atualizar **antes de prosseguir com o trabalho dependente**: registrar a decisão e sua justificativa, editar o item no plano real, ajustar as tarefas afetadas. Não modificar o plano inicial. Uma descoberta que muda o plano deve apontar para a decisão correspondente.
4. Marcar ao final de cada linha relevante do plano real que difere do plano inicial: `[CHANGED: Dnn]` para alteração, `[ADDED: Dnn]` para item novo e `[REMOVED: Dnn]` para item descartado. Aplicar também a objetivos, restrições e critérios de aceite que mudarem. Manter um item removido de forma concisa, claramente inativo. Linhas iguais ao plano inicial ficam sem marcador.
5. Se outra decisão mudar novamente o mesmo item, atualizar o marcador para a decisão vigente e registrar na decisão nova qual anterior foi substituída. Nunca deixar duas decisões incompatíveis parecendo simultaneamente vigentes. O histórico completo fica na seção Decisões e no versionamento.
6. Atualizar o estado das tarefas somente com base no trabalho realizado. Antes de marcar uma tarefa como concluída, registrar o teste, comando, inspeção ou outra evidência de validação apropriada; o relatório de um subagente, sozinho, não é evidência. Registrar falhas e bloqueios sem declarar sucesso presumido.
7. Antes de encerrar uma sessão, fazer uma passagem curta de continuidade: plano real, decisões recentes, tarefas — inclusive as `[~]` despachadas sem retorno confirmado — e estado do código. Registrar o próximo passo e dúvidas abertas no `tasks.md`. Antes do PR ou handoff, reconciliar os dois arquivos com o código e os critérios de aceite; relatar divergências não resolvidas. Ao concluir, registrar o fechamento no `tasks.md` e arquivar conforme a seção seguinte.

## Concluir, arquivar e retomar

- Arquivar somente quando os critérios de aceite do plano real estiverem atendidos, as validações exigidas tiverem evidência e nenhuma tarefa obrigatória estiver pendente, em execução ou bloqueada. Itens cancelados só deixam de impedir o fechamento com decisão explícita e ajuste correspondente do plano real. Dúvida sobre conclusão mantém a demanda ativa; interrupção de sessão não significa conclusão.
- Registrar no `tasks.md` a data de fechamento, resultado e evidências, além de pendências externas ao escopo quando houver. Não confundir commit/push, publicação ou follow-up explicitamente fora do escopo com implementação ainda aberta; se fizerem parte do aceite, impedem o arquivamento.
- Mover a pasta completa de `.koi-spec/implementations/<demanda>/` para `.koi-spec/implementations/archived/<demanda>/`. Atualizar o índice e as referências externas, inclusive ADRs. Não apagar, renomear o identificador nem recriar a demanda em outro plano. O arquivamento registra entrega; não transforma o plano em fonte de verdade acima do código.
- Para reabrir a mesma demanda, ler o registro arquivado, movê-lo de volta para `implementations/<demanda>/`, registrar o motivo no plano real/Decisões e ajustar tarefas e índice antes de executar. Preservar o plano inicial congelado e o fechamento anterior como histórico. Se for uma demanda nova, criar outro identificador e vincular a anterior.
- Em migrações de registros antigos, usar as evidências já documentadas e preservar o conteúdo original. Registrar a classificação e os caminhos no índice, sem inventar testes novos ou reescrever decisões passadas.

## ADRs — panorama de decisões arquiteturais

As decisões `Dnn` de `plan.md` continuam registrando o acordo local de cada implementação. Uma escolha arquitetural durável — fronteira entre módulos, fonte de verdade, integração, padrão transversal ou trade-off relevante — também deve ter um ADR em `.koi-spec/adrs/`. Não criar ADR para cada ajuste local, tarefa, mudança de nome ou escolha de formatação.

1. Consultar `.koi-spec/adrs/README.md` e os ADRs relevantes antes de propor uma escolha; não duplicar nem contradizer silenciosamente decisões vigentes. Se o projeto ainda não tiver os guias, criá-los seguindo a estrutura e os campos desta seção.
2. Usar `.koi-spec/adrs/template.md` e o próximo número livre no formato `NNNN-<decisao>.md` (começando em `0001`, sem renumerar nem reutilizar IDs). Manter título, data, status (`proposed`, `accepted`, `deprecated` ou `superseded`), responsáveis/origem, contexto, decisão, alternativas, consequências e referências/evidências. Hipótese ou decisão sem aprovação permanece `proposed`, não vira fato aceito.
3. Vincular a `Dnn` do plano ao ADR e referenciar o plano no ADR. O ADR explica a decisão durável; não copia o plano/tasks inteiro nem substitui seu acompanhamento. ADR sem implementação associada é válido, indicando que não se aplica esse vínculo.
4. Atualizar a tabela de panorama em `.koi-spec/adrs/README.md` com ID, título, status, data, escopo e relação de substituição. Esta tabela permite enxergar decisões vigentes e históricas sem abrir todos os planos.
5. Quando a arquitetura mudar, criar novo ADR com a relação de substituição; marcar o anterior `superseded` e apontar para o novo. Não apagar nem reescrever o contexto/decisão histórica do anterior. Usar `deprecated` quando a decisão deixar de valer sem substituta, sempre com motivo e data. Somente o orquestrador edita ADRs/índices durante uma onda; executores propõem decisões no retorno.

Decisões antigas podem ser mapeadas progressivamente com evidência e origem, sem inventar consenso nem migrar em massa documentação legada. O ADR documenta a intenção arquitetural; código, testes e configuração executável continuam sendo a fonte de verdade.

## Montar as tarefas

A lista de tarefas é o plano de paralelização: é nela que se decide o que vem primeiro, o que pode correr junto e quem mexe em quê.

- Montar `tasks.md` depois da investigação e antes de iniciar a implementação ou despachar qualquer executor. A investigação pode ser delegada; a implementação só começa quando a lista existe. Não deixar a divisão para ser feita durante a execução nem por cada executor.
- Quem monta e mantém a lista é o agente que coordena a execução (orquestrador), o único agente que edita `plan.md` e `tasks.md`. Subagentes relatam andamento, descobertas e propostas de mudança no retorno; o orquestrador decide e registra (ver **Quando o executor quiser mudar o plano ou a tarefa**).
- Se o plano veio de outra sessão, revalidar as tarefas contra o código atual antes de despachar; se ainda não houver tarefas, montá-las nesse momento. Reorganização que muda a abordagem do plano vira decisão (`Dnn`).
- Cada tarefa é um pacote entregável por um único executor: objetivo, território, dependências e verificação. Os passos internos do pacote ficam com quem o executa e não entram em `tasks.md`.
- Detalhar apenas a próxima onda. As seguintes ficam com uma linha por item do plano e são detalhadas quando a onda anterior fechar, já com as descobertas dela.

## Executar em paralelo

Usar subagentes em paralelo por padrão, na análise e na execução, sempre que o ambiente oferecer: vários executores alteram código ao mesmo tempo, inclusive na mesma árvore, desde que com territórios disjuntos. Serializar somente com motivo explícito: dependência real, recurso exclusivo que não pode ser dividido nem isolado, ou mudança pequena demais para compensar a delegação. Sem subagentes, seguir as mesmas ondas em série.

1. **Analisar em paralelo antes de dividir.** Levantamentos somente leitura (código afetado, contratos, consumidores, testes existentes) não colidem: distribuí-los por área. Com os resultados, o orquestrador fecha o desenho; não delegar decisão de arquitetura ainda aberta.
2. **Classificar cada tarefa.**
   - **Base**: o que outras tarefas consomem — contrato, schema/migração, helper compartilhado, configuração, fixture. Vai na primeira onda ou tem a interface fixada antes (item 4), para não travar as demais.
   - **Paralela**: independente e com território disjunto das outras tarefas da mesma onda.
   - **Sequencial**: depende do resultado de outra tarefa cuja interface não pode ser fixada antes.
   - **Integração**: ligar entradas centrais, rodar os gates completos e revisar o conjunto depois que os escritores pararem. Fica com o orquestrador ou com um executor exclusivo.
3. **Ondas e território.** Uma onda só começa quando suas dependências estão concluídas e verificadas. Cada tarefa declara os arquivos que pode e os que não pode alterar. Artefato singular (schema, lockfile, registro de rotas, configuração central, código gerado) tem um único dono por onda; quem mais precisar dele descreve a mudança no retorno em vez de editar.
4. **Contrato antes do código.** Se várias tarefas dependem de algo ainda inexistente, fixar no plano um contrato curto (caminho/export, entradas, saída, erros, dono), marcado como a implementar. Produtor e consumidores podem então ficar na mesma onda, avançando contra o contrato; o orquestrador confere a aderência na integração.
5. **Isolamento real.** Subagentes isolam contexto, não arquivos, banco, portas ou caches de build. O território disjunto resolve os arquivos; o que não pode ser dividido (banco/schema, porta, cache de build, fixture) fica com um dono único ou vai para worktree ou ambiente isolado. Durante a onda, cada executor roda só verificações focadas no próprio território; typecheck, build e suíte completa ficam para a integração, porque na mesma árvore um executor enxergaria o trabalho em andamento do outro como erro seu.
6. **Briefing completo.** Entregar a cada subagente o texto integral da tarefa, não só o ID: objetivo, item do plano, aceite e verificação, território permitido e proibido, contratos de que depende, arquivos já localizados na análise, armadilhas conhecidas, formato de retorno e a regra da seção seguinte, porque o executor pode não ter esta skill carregada. Subagentes não commitam nem editam `plan.md` ou `tasks.md`.
7. **Retorno é autodeclaração.** Exigir arquivos alterados, evidência de verificação, descobertas, bloqueios e propostas de mudança. Confirmar com evidência independente (diff, saída de teste, artefato) antes de marcar concluída. Tarefa despachada sem retorno confirmado continua `[~]`; na retomada, inspecionar o código antes de redisparar.
8. **Fechar a onda.** Integrar os resultados, registrar descobertas e decisões, ajustar as tarefas afetadas e só então detalhar e disparar a próxima onda. Se uma descoberta afetar um executor ainda ativo, avisá-lo diretamente: editar só o arquivo não atualiza o contexto dele.

## Quando o executor quiser mudar o plano ou a tarefa

Vale para subagentes. Um agente que assume o plano sozinho é o orquestrador da própria execução e segue o passo 3 de **Criar e atualizar**.

O executor pode concluir que a tarefa ou o plano estão errados. Isso é informação valiosa, mas quem muda o acordo é o orquestrador.

- **Ajuste local**, dentro do território e sem alterar objetivo, contrato ou critério de aceite (nome interno, organização do código, arquivo auxiliar no próprio território): o executor faz e relata.
- **Qualquer outra mudança** (sair do território, dividir ou juntar tarefas, mudar dependência, verificação, contrato, escopo ou critério de aceite): o executor não edita `plan.md` nem `tasks.md` e não implementa a alternativa por conta própria. Conclui o que não depende da mudança e devolve a proposta: o que mudar, por quê, evidência e o que ela afeta. Se a mudança bloquear o essencial da tarefa, devolve cedo como bloqueada em vez de contornar.

O orquestrador confere a proposta no código antes de decidir:

- **Mudança de tarefa aceita**: atualizar `tasks.md` e redisparar o que depende dela.
- **Mudança de plano aceita, dentro da autoridade técnica do orquestrador**: registrar `Dnn` (e `Fnn` com a evidência), marcar a linha afetada no plano real e ajustar as tarefas antes de redisparar o trabalho dependente.
- **Requisito de negócio ou ponto acordado com o responsável**: registrar como dúvida aberta em `tasks.md` e pedir a decisão; o trabalho dependente espera, o independente segue.
- **Proposta recusada**: responder ao executor com o motivo e manter a tarefa.

Se a decisão afetar outro executor ainda ativo, avisá-lo (item 8 de **Executar em paralelo**).

## Critério para registrar mudanças

Registrar alterações que afetam o resultado esperado, limites da feature, APIs, dependências entre módulos, estratégia de migração ou validação. Não criar uma decisão para renomeações, formatação ou ajustes locais que não mudam o acordo. Reordenar ondas ou redistribuir território entre tarefas é andamento, registrado em `tasks.md`; só vira decisão se mudar algo acordado no plano. Se o agente propuser mudar um requisito de negócio ainda não decidido, registrar como questão em aberto e buscar a decisão de quem é responsável pelo requisito; não apresentá-la como aprovada.

Em cada decisão, anotar data, item afetado, o que foi escolhido, por que, impacto e origem da decisão (pessoa, evidência do repositório ou hipótese pendente). Em cada descoberta, citar arquivo, teste ou resultado que permita verificá-la. Manter o texto curto; nunca colar transcrições do chat.

## Exemplo mínimo

`.koi-spec/implementations/blog-pacote-compartilhado/plan.md`:

```md
# Blog — plano de implementação

## Plano inicial (congelado)
Objetivo: disponibilizar a feature de blog em uma aplicação Next.js.
Critérios de aceite: renderizar a home; executar build e testes relevantes.
- P01. Extrair a feature para um pacote compartilhado.
- P02. Mover os estilos existentes para o pacote.
- P03. Integrar o pacote à aplicação Next.js.

## Plano real (vigente)
Objetivo: disponibilizar a feature de blog em uma aplicação Next.js.
Critérios de aceite: renderizar a home; executar build e testes relevantes.
- P01. Extrair a feature para um pacote compartilhado.
- P02. Expor estilos por áreas customizáveis do componente. [CHANGED: D01]
- P03. Integrar o pacote à aplicação Next.js.
- P04. Impedir imports de Next.js dentro do pacote via lint. [ADDED: D02]

## Decisões
- D01 — 2026-09-28 — P02. Adotar áreas customizáveis porque os estilos globais dificultam o reúso. Origem: decisão do responsável pela feature.
- D02 — 2026-09-28 — P04. Manter a integração com Next.js no app para preservar a independência do pacote. Origem: F01.

## Descobertas
- F01 — O componente atual importa `next/image` em `src/blog/Card.tsx`. Verificado no código; motivou D02.
```

`.koi-spec/implementations/blog-pacote-compartilhado/tasks.md`:

```md
# Blog — execução

## Onda 1 — base
- [x] T01 → P01. Extrair o pacote. Território: `packages/blog/**`, `package.json`. Evidência: testes do pacote passaram.

## Onda 2 — paralela (depende de T01)
- [~] T02 → P02. Expor áreas customizáveis. Território: `packages/blog/src/**`. Verificar renderização em dois usos.
- [x] T03 → P04. Criar regra de lint. Território: `packages/blog/eslint.config.js`. Evidência: o lint rejeitou um import de `next/image` no pacote.

## Onda 3 — integração (depende de T02 e T03)
- [ ] T04 → P03. Integrar à home e rodar os gates completos. Território: `apps/web/**`. Verificar build e página renderizada.

## Próximo passo
- Conferir o diff e a evidência de T02; com T02 e T03 concluídas, liberar a onda 3.

## Dúvidas abertas
- O executor de T02 propôs expor também uma área para o rodapé, fora de P02. Aguarda o responsável pela feature; T02 segue sem ela.
```

Adaptar nomes, comandos e caminhos ao projeto. Não tratar os caminhos e verificações do exemplo como fatos do repositório em uso.
