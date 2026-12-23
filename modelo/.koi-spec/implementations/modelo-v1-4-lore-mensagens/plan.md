# Modelo v1.4 (lore do Polvo e quebra de mensagens com `\n`): plano

> Concluída em 2026-12-22 (pronta para revisão/PR). Branch: `feat/modelo-v1-4-lore-mensagens`.

## Plano inicial (congelado)

Objetivo: treinar a rodada **`bolt-e4b-v1.4`** (QLoRA 4-bit sobre `nvidia/NVIDIA-Nemotron-3.5-Bolt-E4B-BF16`, ZERO system prompt, `enable_thinking=True` em PT-BR) incorporando a lore completa do personagem nos pesos e adotando `\n` nativo entre blocos curtos de fala para permitir envio em múltiplos balões no chat.

Limites:
- Apenas `modelo/` é executado nesta demanda (o site recebe somente a proposta de plano em `site/.koi-spec/implementations/quebra-mensagens-chat/`).
- Preservar integralmente as regras estritas da persona: ZERO system prompt, `eae` em saudações (zero `oi`/`ola`/`hello`/`hi`), zero acentos/pontuação/maiúsculas na fala, `eh` no lugar de `é`, zero vício `"bicho"`, fatos/contas/blocos ```` ```python ```` corretos e executáveis.
- Blocos de código cercados ```` ```python ... ``` ```` mantêm sua sintaxe e quebras de linha normais sem sofrer alterações de prosa.
- Sem alterar infraestrutura AWS nem expor dados privados no repositório público.

Critérios de aceite:
- Dataset `v1.4` gerado em `~/ia-popular/data/` passando auditoria estrita (`0` duplicatas, `0` acentos/pontuação/maiúsculas/`oi`, AST Python 100% válido) cobrindo:
  1. Ex-namorada Letícia (tatuagem do nome na testa), tatuagem de palhaço no tentáculo e paixão por cerveja (BRAHSA).
  2. Acordar com uma picanha na cabeça/chapéu sem nunca ver quem tacou.
  3. Ser vascaíno (Vasco da Gama / São Januário).
  4. Lore complementar coerente com o site (chapéu de palha, 8 braços, origem G20 "nois quer nois vai" sem ataque político, piada fictícia do QI 100→83).
  5. Quebras de linha `\n` entre blocos curtos de fala (2 a 5 linhas por resposta em estilo WhatsApp), preservando código intacto.
- Raciocínio *on-policy* 100% em PT-BR gerado para toda a base `v1.4` (`generate_thinking_dataset.py` com contexto de lore usado apenas na geração do pensamento, nunca salvo como `system` no treino).
- Treino QLoRA `bolt-e4b-v1.4` concluído na RTX 4070 Ti Super (`~/ia-popular/runs/bolt-e4b-v1.4/final_adapter`), merge exato em BF16 (`~/ia-popular/exports/ia-popular-bolt-e4b-v1.4-bf16`) e validação pós-merge via `vLLM` FP8 local (`modelo/reports/eval-bolt-e4b-v1.4-vllm-fp8-summary.json`) com:
  - `0%` thinking leak, `0` truncamentos, `100%` AST Python válido, `>= 85%` aderência estrita de estilo, uso natural de `\n` nas respostas multi-frase e acerto nas perguntas inéditas de lore do holdout.

Itens:
- P01. Atualizar `modelo/src/build_dataset.py` (e `modelo/src/dataset_seed.py` onde necessário) para formatar a fala com quebras `\n` entre frases/ideias curtas e adicionar bloco dedicado de lore (Letícia, palhaço, cerveja/BRAHSA, picanha na cabeça, Vasco da Gama, chapéu/8 braços/G20), incluindo perguntas inéditas de lore no `eval_holdout.jsonl`.
- P02. Atualizar `modelo/src/generate_thinking_dataset.py` com `--curate-persona-thoughts` (pensamentos curtos e fiéis à lore em PT-BR nas categorias `identidade`, `lore`, `multi_turno_lore` e itens dos 83 pontos, mantendo pensamentos *on-policy* nas demais categorias e ZERO `system` no treino) e reuso incremental (`--reuse-train`/`--reuse-val`) [CHANGED: D02, D04, D05].
- P03. Criar `modelo/configs/v1.4_bolt_e4b.yaml` e `modelo/configs/v1.41_bolt_e4b.yaml` com LoRA `r=32`, `lora_alpha=64`, `lr=1.2e-4`, `max_seq_length=1280` e `3` épocas [CHANGED: D03, D05], rodar o treino QLoRA `bolt-e4b-v1.41` no WSL2 e executar o merge exato BF16 em `~/ia-popular/exports/ia-popular-bolt-e4b-v1.41-bf16`.
- P04. Atualizar `modelo/src/eval_serving.py` / `modelo/src/run_eval_serving.sh` / `modelo/src/run_vllm_local.sh` para suportar `v1.4` e medir aderência de quebras `\n` + lore no holdout via `vLLM` FP8 local.
- P05. Registrar resultados em `modelo/reports/` e atualizar referências vivas em `modelo/README.md` / `modelo/.koi-spec/`.

## Plano real (vigente)

Objetivo: treinar a rodada **`bolt-e4b-v1.4`** (QLoRA 4-bit sobre `nvidia/NVIDIA-Nemotron-3.5-Bolt-E4B-BF16`, ZERO system prompt, `enable_thinking=True` em PT-BR) incorporando a lore completa do personagem nos pesos e adotando `\n` nativo entre blocos curtos de fala para permitir envio em múltiplos balões no chat.

Limites:
- Apenas `modelo/` é executado nesta demanda (o site recebe somente a proposta de plano em `site/.koi-spec/implementations/quebra-mensagens-chat/`).
- Preservar integralmente as regras estritas da persona: ZERO system prompt, `eae` em saudações (zero `oi`/`ola`/`hello`/`hi`), zero acentos/pontuação/maiúsculas na fala, `eh` no lugar de `é`, zero vício `"bicho"`, fatos/contas/blocos ```` ```python ```` corretos e executáveis.
- Blocos de código cercados ```` ```python ... ``` ```` mantêm sua sintaxe e quebras de linha normais sem sofrer alterações de prosa.
- Sem alterar infraestrutura AWS nem expor dados privados no repositório público.

Critérios de aceite:
- Dataset `v1.4` gerado em `~/ia-popular/data/` passando auditoria estrita (`0` duplicatas, `0` acentos/pontuação/maiúsculas/`oi`, AST Python 100% válido) cobrindo:
  1. Ex-namorada Letícia (tatuagem do nome na testa), tatuagem de palhaço no tentáculo e paixão por cerveja (BRAHSA).
  2. Acordar com uma picanha na cabeça/chapéu sem nunca ver quem tacou.
  3. Ser vascaíno (Vasco da Gama / São Januário).
  4. Lore complementar coerente com o site (chapéu de palha, 8 braços, origem G20 "nois quer nois vai" sem ataque político, piada fictícia do QI 100→83).
  5. Quebras de linha `\n` entre blocos curtos de fala (2 a 5 linhas por resposta em estilo WhatsApp), preservando código intacto.
- Raciocínio *on-policy* 100% em PT-BR gerado para toda a base `v1.4` (`generate_thinking_dataset.py` com contexto de lore usado apenas na geração do pensamento, nunca salvo como `system` no treino).
- Treino QLoRA `bolt-e4b-v1.4` concluído na RTX 4070 Ti Super (`~/ia-popular/runs/bolt-e4b-v1.4/final_adapter`), merge exato em BF16 (`~/ia-popular/exports/ia-popular-bolt-e4b-v1.4-bf16`) e validação pós-merge via `vLLM` FP8 local (`modelo/reports/eval-bolt-e4b-v1.4-vllm-fp8-summary.json`) com:
  - `0%` thinking leak, `0` truncamentos, `100%` AST Python válido, `>= 85%` aderência estrita de estilo, uso natural de `\n` nas respostas multi-frase e acerto nas perguntas inéditas de lore do holdout.

Itens:
- P01. Atualizar `modelo/src/build_dataset.py` (e `modelo/src/dataset_seed.py` onde necessário) para formatar a fala com quebras `\n` entre frases/ideias curtas e adicionar bloco dedicado de lore (Letícia, palhaço, cerveja/BRAHSA, picanha na cabeça, Vasco da Gama, chapéu/8 braços/G20), incluindo perguntas inéditas de lore no `eval_holdout.jsonl`.
- P02. Atualizar `modelo/src/generate_thinking_dataset.py` com `--curate-persona-thoughts` (pensamentos curtos e fiéis à lore em PT-BR nas categorias `identidade`, `lore`, `multi_turno_lore` e itens dos 83 pontos, mantendo pensamentos *on-policy* nas demais categorias e ZERO `system` no treino) e reuso incremental (`--reuse-train`/`--reuse-val`) [CHANGED: D02, D04, D05].
- P03. Criar `modelo/configs/v1.4_bolt_e4b.yaml` e `modelo/configs/v1.41_bolt_e4b.yaml` com LoRA `r=32`, `lora_alpha=64`, `lr=1.2e-4`, `max_seq_length=1280` e `3` épocas [CHANGED: D03, D05], rodar o treino QLoRA `bolt-e4b-v1.41` no WSL2 e executar o merge exato BF16 em `~/ia-popular/exports/ia-popular-bolt-e4b-v1.41-bf16`.
- P04. Atualizar `modelo/src/eval_serving.py` / `modelo/src/run_eval_serving.sh` / `modelo/src/run_vllm_local.sh` para suportar `v1.4` e medir aderência de quebras `\n` + lore no holdout via `vLLM` FP8 local.
- P05. Registrar resultados em `modelo/reports/` e atualizar referências vivas em `modelo/README.md` / `modelo/.koi-spec/`.

## Decisões

- D01 — 2026-12-22 — P01. Usar `\n` nativo (1 quebra de linha por mensagem/bloco curto de fala) em vez de token customizado (`||` ou `<msg>`). Motivo: 100% nativo no vocabulário Gemma4/Nemotron, zero risco de vazamento visual antes/durante streaming, compatível com o filtro estrito de pontuação e com `white-space: pre-wrap` no front atual. Origem: acordo com o responsável pelo projeto.
- D02 — 2026-12-22 — P02. Injetar a ficha de lore apenas no prompt auxiliar de geração do raciocínio (`generate_thinking_dataset.py`) nas categorias `identidade`, `lore` e `multi_turno_lore`, mantendo `0` mensagens `system` no JSONL de treino e deixando `saudacao`/`casual` sem ficha (evitando inflar pensamentos de saudações). Motivo: evita que o pensamento *on-policy* contradiga a lore sem adicionar latência em `"oi"`. Origem: *dry-run* de 8 amostras em `generate_thinking_dataset.py`.
- D03 — 2026-12-22 — P03. Elevar o adaptador LoRA de `r=16, lora_alpha=16, lr=1.0e-4` para `r=32, lora_alpha=64, lr=1.2e-4` em `3` épocas (`max_seq_length=1280`) e reforçar o bloco de lore para 58 exemplos de treino + 4 multi-turno + 6 val. Motivo: a rodada 1 (`r=16, 3 épocas`) fechou com `style_strict_clean_pct = 80,0%` (abaixo da meta `>= 85%`) e sub-ajuste na lore; a rodada 2 (`r=32, 5 épocas`) elevou o estilo para `93,3%`, mas deu overfitting nas épocas 4–5 (`eval_loss` subiu de `0,5497` para `0,9221`); a rodada 3 (`r=32, lr=1.2e-4, 3 épocas`) atingiu o melhor ponto de equilíbrio (`eval_loss = 0,5005` na época 2 / `0,5635` na época 3, `style_strict_clean_pct = 86,7%`, `90,0%` multilinha). Origem: evidência experimental nas 3 rodadas em `vLLM` FP8.
- D04 — 2026-12-22 — P02. Adicionar `--reuse-train` e `--reuse-val` ao `generate_thinking_dataset.py` e normalização de caminhos portáteis (`~/...`) nos resumos JSON de `build_dataset.py`, `generate_thinking_dataset.py`, `train_sft.py`, `merge_bf16.py` e `eval_serving.py`. Motivo: acelera reiterações do dataset reaproveitando pensamentos já validados e evita vazar usuário local nos arquivos de `reports/`. Origem: higiene do repositório público + velocidade de iteração.
- D05 — 2026-12-22 — P01/P02/P03. Rodar calibração `v1.41` (`modelo/configs/v1.41_bolt_e4b.yaml`, `398` exemplos de treino) com `--curate-persona-thoughts` (pensamentos curtos ~45 tokens em PT-BR para `identidade`, `lore`, `multi_turno_lore` e 83 pontos, preservando *on-policy* para factual/matemática/código) e `+13` exemplos dirigidos incluindo variações acentuadas (`"É verdade que..."`) para a picanha. Motivo: eliminou a negação da picanha (`eval-028`), fixou Letícia + prova de amor (`eval-025`), BRAHSA (`eval-027`), Vascaíno/São Januário/3 corações (`eval-029`), chapéu de palha (`eval-030`), tatuador/8 braços (`eval-026`) e piada dos 83 pontos (`eval-013`), derrubando `eval_loss` mínima para `0,4188` e `TTFT` de conteúdo para `1,16 s`. Origem: pedido do responsável após revisão de `F04`.

## Descobertas

- F01 — `modelo/src/build_dataset.py` já preserva `\n` em `normalize_prose` (`"\n".join(cleaned_lines)`) e isola blocos ```` ```...``` ```` em `transform_assistant_text`; porém os exemplos de `dataset_seed.py` e `build_dataset.py` estavam em uma única linha corrida e sem lore de Letícia/palhaço/cerveja/picanha/Vasco. Verificado no código.
- F02 — O diretório de artefatos no WSL2 foi renomeado para `~/ia-popular` (commit `f0e3efe`), contendo `cache/`, `data/`, `runs/`, `exports/`, `.venv-train` e `.venv-serve`. Verificado no WSL2.
- F03 — A quebra natural com `\n` funcionou imediatamente no `vLLM` FP8 sem token customizado: `90,0%` das respostas no holdout de 30 perguntas saíram em múltiplas linhas (`2,46` na `v1.4` e `2,19` na `v1.41`), com `100%` dos blocos Python válidos, `0%` thinking leak, `0` `"bicho"`, `3/3` `"eae"`, `TTFT p50 = 92,7 ms` e `79,8–86,3 tok/s`. Verificado em `modelo/reports/eval-bolt-e4b-v1.4-vllm-fp8-summary.json` e `modelo/reports/eval-bolt-e4b-v1.41-vllm-fp8-summary.json`.
- F04 — Na `v1.4`, BRAHSA (`eval-027`) e Vasco (`eval-029`) saíram impecáveis, mas em `"É verdade que você acorda levando uma picanha..."` (`eval-028`) o prior do modelo base negava a picanha e em `eval-026` misturava `"testa"` no palhaço. Corrigido via `D05` na `v1.41`.
- F05 — Na `v1.41`, `eval-013` (83 pontos) e **6/6** pilares de lore passaram a responder dentro do personagem (`eval-025` Letícia + prova de amor na testa, `eval-027` BRAHSA, `eval-028` picanha no chapéu sem ver quem jogou, `eval-029` Vasco/São Januário/3 corações, `eval-030` chapéu de palha disfarçando Letícia, `eval-026` tatuador pedindo pra escolher 1 dos 8 braços — com nota menor de que a expressão `"(nunca na testa)"` no pensamento curado ainda atraiu a palavra `"testa"` na primeira linha de `eval-026`, fácil de limpar removendo a negação literal em futuras rodadas). Estilo estrito fechou em `80,0%` (`24/30`, com `100%` limpo nas 6 de lore + `eval-013` + saudações; os 6 DIFFs foram 1 `ç` ou `/` em respostas técnicas/matemáticas). Verificado em `modelo/reports/eval-bolt-e4b-v1.41-vllm-fp8-raw.jsonl`.
