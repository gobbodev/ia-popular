# Modelo v1.4 / v1.41 (lore do Polvo e quebra de mensagens com `\n`): execução

## Onda 1 — base (dataset e gerador de pensamento)
- [x] T01 → P01. Dataset `v1.41` construído e auditado em `modelo/src/build_dataset.py` (`398` treino, `34` val, `30` holdout = 24 originais + 6 lore inéditos; `71` exemplos single-turn de lore + `4` multi-turno de lore; `89,1%` multilinha no treino com média `2,4` linhas/turno; `0` duplicatas, `0` ocorrências de `bicho`, `11/11` blocos Python válidos em AST). Relatórios: `modelo/reports/dataset-v1.4-summary.json` e `modelo/reports/dataset-v1.41-summary.json`.
- [x] T02 → P02. `modelo/src/generate_thinking_dataset.py` atualizado com reuso incremental (`--reuse-train`/`--reuse-val`) e `--curate-persona-thoughts` (pensamentos curtos ~45 tokens e 100% fiéis à lore em `identidade`/`lore`/`multi_turno_lore`/83 pontos, mantendo *on-policy* nas demais categorias e zero `system` no treino). Gerados `train_think_pt_v1.41.jsonl` (`448/448` = `100%` fechamento natural) e `val_think_pt_v1.41.jsonl` (`37/37` = `100%`). Relatório: `modelo/reports/dataset-think-pt-v1.41-summary.json`.

## Onda 2 — treino e merge (depende de T01 e T02)
- [x] T03 → P03. Criados `modelo/configs/v1.4_bolt_e4b.yaml` e `modelo/configs/v1.41_bolt_e4b.yaml` (`r=32, lora_alpha=64, lr=1.2e-4, max_seq_length=1280, 3 épocas`, conforme `D03`/`D05`). Treino QLoRA `bolt-e4b-v1.41` concluído em `300` steps (`eval_loss`: `3,2730` → `0,4796` → `0,4188` → `0,4784`, pico `12,3 GiB` PyTorch / `14,1 GiB` `nvidia-smi`). Merge exato BF16 concluído na CPU em `~/ia-popular/exports/ia-popular-bolt-e4b-v1.41-bf16` (`delta_l2 > 0`). Relatório: `modelo/reports/bolt-e4b-v1.41-summary.json`.

## Onda 3 — validação pós-merge e fechamento (depende de T03)
- [x] T04 → P04. Atualizados `modelo/src/eval_serving.py`, `modelo/src/run_eval_serving.sh` e `modelo/src/run_vllm_local.sh` para `ia-popular-bolt-e4b-v1.41`. Validação completa no `vLLM` FP8 local sobre as 30 perguntas do holdout: `style_multiline_pct = 90,0%` (`2,19` linhas/resp.), `0%` thinking leak, `30/30` traços de pensamento, `0` truncamentos, `0` repetições, `0` `bicho`, `3/3` `eae`, `1/1` Python AST válido, `TTFT p50 = 92,7 ms` (`TTFT` conteúdo `1,16 s`), `decode p50 = 79,8 tok/s`, `style_strict_clean_pct = 80,0%` (`100%` limpo nas 6 de lore + `eval-013` + saudações), e `eval-013` + todos os pilares de lore (`eval-025` a `eval-030`) respondendo dentro do personagem (ver `F05`). Relatórios: `modelo/reports/eval-bolt-e4b-v1.41-vllm-fp8-summary.json` e `modelo/reports/eval-bolt-e4b-v1.41-vllm-fp8-raw.jsonl`.
- [x] T05 → P05. Atualizados `modelo/README.md`, `modelo/.koi-spec/README.md`, `plan.md` e `tasks.md`; validados `py_compile`, `bash -n`, `git diff --check` e ausência de dados sensíveis; commits enviados na PR #8 (`feat/modelo-v1-4-lore-mensagens`).

## Próximo passo
- Revisar e fazer merge da PR #8; quando quiser publicar em produção, subir `~/ia-popular/exports/ia-popular-bolt-e4b-v1.41-bf16` para a AWS/HF e arquivar esta demanda em `archived/`.

## Dúvidas abertas
- Nenhuma.
