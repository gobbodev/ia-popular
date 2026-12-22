# tasks.md — Tarefas e Rastreamento (IA do Polvo)

> **Última atualização:** 2026-12-22  
> **Plano técnico:** [docs/plan.md](./docs/plan.md) · **Travas de produção:** [docs/travas-producao-concorrencia.md](./docs/travas-producao-concorrencia.md) · **Inferência local:** [docs/ferramentas-inferencia-local.md](./docs/ferramentas-inferencia-local.md)

---

## Quadro de tarefas (Grilo — `NVIDIA-Nemotron-3.5-Bolt-E4B`)

| ID | Tarefa | Dep. | Status | Critério de aceite |
| :---: | :--- | :---: | :---: | :--- |
| **T01** | Configurar ambiente isolado no WSL2 (`~/ia-do-polvo/.venv-train`, Python 3.12, Unsloth + TRL + TensorBoard) e Unsloth Studio (`http://localhost:8888`) | — | `done` | `torch.cuda.is_available() == True` na RTX 4070 Ti Super; `reports/env-versions.txt` registrado; Studio acessível via `src/run_studio.sh`. |
| **T02** | Preparar pipeline reproduzível de dataset (ZERO system prompt, 323 treino / 28 val / 24 holdout), treino SFT/QLoRA e avaliação cega A/B/C | T01 | `done` | Scripts em `src/` passando `py_compile`; auditoria estrita do dataset (`0` acentos/pontuação/maiúsculas/`oi`, 11 blocos Python AST, `0` duplicatas). |
| **T03** | Estruturar backend (`private-api` + `private-framework`), contrato `openapi.public.json`, frontend Next.js (`site/`) e servidor OpenAI local (`serve_local_llm.py`) | T01 | `done` | `site/` (`tsc`, `eslint`, `next build`) e `private-api` (`tsc`, testes, `gbo build`) verdes; streaming SSE + `/v1/gpu/status/stream` + `/v1/ads` validados. |
| **T04** | Documentar travas de concorrência/produção ([docs/travas-producao-concorrencia.md](./docs/travas-producao-concorrencia.md)) e ferramentas de inferência local (`docs/ferramentas-inferencia-local.md`) | T03 | `done` | Checklist de serving vinculado ao plano; checklist da API em `private-api/docs/travas-producao-concorrencia.md`. |
| **T05** | Validar chat template (`enable_thinking=False`, `conversational_mode`, máscara de *loss*) e rodar baseline zero-shot do **`nvidia/NVIDIA-Nemotron-3.5-Bolt-E4B-BF16`** no `eval_holdout` | T02 | `done` | Template (`<|turn>model\n` → `<turn|>`, `0` tags de thinking) e máscara auditados; baseline 4-bit NF4 concluído em `69,34 s` (`103,6–106,7 tok/s`, `~9,06 GiB` PyTorch / `10,49 GiB nvidia-smi`, `0%` vazamento, `0` loops) em `reports/eval-bolt-e4b-baseline-summary.json`. |
| **T06** | Treinar **LoRA ZERO system prompt** no **`nvidia/NVIDIA-Nemotron-3.5-Bolt-E4B-BF16`** (smoke → `v1` → `v1.1`/`v1.2`/`v1.3` com raciocínio on-policy em PT-BR) e exportar GGUF `Q4_K_M` | T05 | `done` | Smoke (`62,3 s`) e `v1` (`enable_thinking=False`, **95,8% estrito**) concluídos. `v1.1` (mascarado `-100`) revelou colapso de thinking (`thought_tokens=0`); `v1.2` (supervisão on-policy como âncora KL, `146,7 s`, **95,8% estrito**, `100%` zero acentos) validou o raciocínio ativo; **`v1.3`** (dataset on-policy **100% em PT-BR**, `365/365` fechamento natural, `163,3 s`, `eval_loss` `2,49 → 0,49`) validada em `reports/eval-bolt-e4b-v1.3-summary.json`: **`24/24` pensando em português**, `1,73 s` méd., `0%` thinking leak, `0` truncamentos, `100%` minúsculas/zero `oi`, `1/1` Python AST OK. Merges BF16 exatos + GGUF `Q4_K_M` (`5,06 GB`) publicados em `studio/exports/ia-do-polvo-bolt-e4b-v1.2` e `ia-do-polvo-bolt-e4b-v1.3`. |
| **T06b** | **Validação pós-merge:** rodar o `eval_holdout.jsonl` diretamente sobre o artefato final mergeado e quantizado (`v1.31` em `FP8` no `vLLM` e `Q4_K_M` no `llama-server`) via API OpenAI | T06 | `done` | Validado em `src/eval_serving.py` sobre as 24 perguntas do `eval_holdout.jsonl` (`0` system prompt, `enable_thinking=True`): **`vLLM 0.35.0` FP8** (`reports/eval-bolt-e4b-v1.31-vllm-fp8-summary.json`: `83,3%` estrito, `0%` thinking leak, `24/24` thought, `0` truncamentos, `1/1` Python AST, `3/3` `eae`, TTFT p50 `219,3 ms`, `10,44 GiB` pesos / `14,6 GiB` total) e **`llama-server` `Q4_K_M`** (`reports/eval-bolt-e4b-v1.31-llama-q4km-summary.json`: `87,5%` estrito, `0%` leak, `1/1` Python AST, `3/3` `eae`, binário CPU-only `23,1 tok/s`). |
| **T07** | Publicar adaptador vencedor e validar E2E ao vivo no navegador (`Next.js BFF :3000` → `private-api :3333` → `vLLM 0.35.0 FP8 :8000`) | T06b | `done` | Validado ao vivo em `http://localhost:3000/chat` via BFF proxy (`/api/status` e `/api/chat`, zero chamadas diretas para `:3333`): seletor exibindo `Grilo ia-do-polvo-bolt-e4b-v1.31`, resposta real sem mock (`"eae companheiro tudo certo por aqui manda o que ce precisa"`), telemetria (`165,2 tok/s · TTFT 3439 ms`), barra de contexto (`102 / 4.096 tokens`), visual do Astra preservado e zero erros de console. |
| **T08** | Implementar travas de produção ([docs/travas-producao-concorrencia.md](./docs/travas-producao-concorrencia.md)) e subir serving público em `vLLM` na AWS (`g6.xlarge` L4 24 GB) | T07 | `done` | `vLLM 0.35.0` FP8 (64k contexto, KV cache `197.746` tokens) em produção na `g6.xlarge` (L4 24 GB) com `vllm bench serve` validado em `1`, `8` e `24` simultâneos (`reports/bench-g6-xlarge-l4-v1.31.json`: pico `840 tok/s`, `33,3 tok/s` por usuário e TTFT mediano `166,5 ms` em 24x, `0` falhas); front publicado na Vercel em `https://www.iapopular.com` com BFF proxy, Turnstile e proteções de cota ativas. |

---

## Caminhos canônicos

- **Windows (repositório público):** `<repo-root>`
  - `docs/` (`plan.md`, `travas-producao-concorrencia.md`, `ferramentas-inferencia-local.md`)
  - `configs/` (`env.sh` + YAMLs de treino)
  - `src/` (dataset, validação de template, treino SFT, avaliação A/B/C, servidor local e wrappers WSL)
  - `reports/` (`env-versions.txt` + resumos das rodadas)
  - `site/` (frontend Next.js 16 + `openapi.public.json`)
- **WSL2 (artefatos pesados — não versionados):** `~/ia-do-polvo`
  - `.tools/uv`, `.python/` (Python 3.12.16), `.venv-train/`, `studio/`
  - `cache/` (`hf/`, `triton/`, `torch/`, `uv/`), `data/`, `logs/`, `runs/`

---

## Comandos úteis

```bash
# 1. Validar ambiente e gerar dataset (ZERO system prompt: 323 treino, 28 val, 24 holdout)
bash ./src/run_in_wsl.sh "$PYTHON_BIN" "$WIN_ROOT/src/build_dataset.py" --out-dir "$PROJECT_ROOT/data" --summary-json "$WIN_ROOT/reports/dataset-summary.json"

# 2. Abrir Unsloth Studio local (http://localhost:8888)
bash ./src/run_studio.sh

# 3. Visualizar TensorBoard local (http://localhost:6006)
source ./configs/env.sh
"$VENV_TRAIN/bin/tensorboard" --logdir "$PROJECT_ROOT/runs" --port 6006
```
