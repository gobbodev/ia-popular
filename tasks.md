# tasks.md — Tarefas e Rastreamento (IA do Polvo)

> **Última atualização:** 2026-12-19  
> **Plano técnico:** [docs/plan.md](./docs/plan.md) · **Travas de produção:** [docs/travas-producao-concorrencia.md](./docs/travas-producao-concorrencia.md) · **Inferência local:** [docs/ferramentas-inferencia-local.md](./docs/ferramentas-inferencia-local.md)

---

## Quadro de tarefas (Grilo — `NVIDIA-Nemotron-3.5-Bolt-E4B`)

| ID | Tarefa | Dep. | Status | Critério de aceite |
| :---: | :--- | :---: | :---: | :--- |
| **T01** | Configurar ambiente isolado no WSL2 (`~/ia-do-polvo/.venv-train`, Python 3.12, Unsloth + TRL + TensorBoard) e Unsloth Studio (`http://localhost:8888`) | — | `done` | `torch.cuda.is_available() == True` na RTX 4070 Ti Super; `reports/env-versions.txt` registrado; Studio acessível via `src/run_studio.sh`. |
| **T02** | Preparar pipeline reproduzível de dataset (ZERO system prompt, 323 treino / 28 val / 24 holdout), treino SFT/QLoRA e avaliação cega A/B/C | T01 | `done` | Scripts em `src/` passando `py_compile`; auditoria estrita do dataset (`0` acentos/pontuação/maiúsculas/`oi`, 11 blocos Python AST, `0` duplicatas). |
| **T03** | Estruturar backend (`private-api` + `private-framework`), contrato `openapi.public.json`, frontend Next.js (`site/`) e servidor OpenAI local (`serve_local_llm.py`) | T01 | `done` | `site/` (`tsc`, `eslint`, `next build`) e `private-api` (`tsc`, testes, `gbo build`) verdes; streaming SSE + `/v1/gpu/status/stream` + `/v1/ads` validados. |
| **T04** | Documentar travas de concorrência/produção (`docs/travas-producao-concorrencia.md`) e ferramentas de inferência local (`docs/ferramentas-inferencia-local.md`) | T03 | `done` | Checklist completo para `vLLM` + `private-api` salvo e vinculado ao plano vigente. |
| **T05** | Validar chat template (`enable_thinking=False`, `conversational_mode`, máscara de *loss*) e rodar baseline zero-shot do **`nvidia/NVIDIA-Nemotron-3.5-Bolt-E4B-BF16`** no `eval_holdout` | T02 | `pending` | Template e máscara auditados com `0` vazamentos; baseline PT-BR registrado em `reports/` com TTFT, `tok/s` e VRAM. |
| **T06** | Treinar **LoRA ZERO system prompt** no **`nvidia/NVIDIA-Nemotron-3.5-Bolt-E4B-BF16`** (smoke → treino completo) e rodar avaliação A/B/C no holdout inédito | T05 | `pending` | Curva `train/eval loss` sem overfitting, passos/tempo/VRAM registrados em `reports/`, aderência estrita ≥ 95% com `0` tokens de system prompt e `0` loops. |
| **T07** | Publicar adaptador vencedor no Unsloth Studio e validar E2E ao vivo com `serve_local_llm.py` + `private-api` + `site/` | T06 | `pending` | Chat ao vivo no frontend respondendo no estilo exato do Polvo com `0` system prompt e métricas SSE funcionando. |
| **T08** | Implementar travas de produção (`docs/travas-producao-concorrencia.md`) e subir serving público em `vLLM` na AWS (`g6.xlarge` L4 24 GB) | T07 | `pending` | `vllm bench serve` validado em concorrência `1`, `8` e `24`; Turnstile, rate limit, `AbortSignal`, `max_model_len` e Prometheus ativos. |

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
