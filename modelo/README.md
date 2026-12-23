# IA do Polvo · modelo

Dataset, treino, avaliação e serving do Grilo, um fine-tuning com QLoRA sobre `nvidia/NVIDIA-Nemotron-3.5-Bolt-E4B-BF16`.

1. **Treino:** o modelo base fica congelado em 4 bits (NF4), e só um adaptador LoRA (rank 32 na `v1.41`) é treinado.
2. **Merge:** o adaptador é somado ao modelo base original em BF16.
3. **Serving:** o vLLM serve o modelo já mesclado em FP8. Os 4 bits são só do treino.

Este diretório guarda código, configs e resumos. Pesos, dados, caches e ambientes ficam no WSL2, em `~/ia-popular`. Os scripts acham `src/`, `configs/` e `reports/` a partir da própria localização, então as três pastas precisam continuar lado a lado.

## Comandos

Rode no WSL2, dentro de `modelo/`:

```bash
source ./configs/env.sh

# Gerar o dataset
"$PYTHON_BIN" src/build_dataset.py --out-dir "$PROJECT_ROOT/data" --summary-json "$WIN_ROOT/reports/dataset-v1.41-summary.json"

# Treinar
bash src/run_train.sh configs/v1.41_bolt_e4b.yaml

# Servir na porta 8000
bash src/run_vllm_local.sh

# Avaliar o modelo servido via vLLM
bash src/run_eval_serving.sh

# Unsloth Studio, em http://localhost:8888
bash src/run_studio.sh

# TensorBoard, em http://localhost:6006
"$VENV_TRAIN/bin/tensorboard" --logdir "$PROJECT_ROOT/runs" --port 6006
```

## Versões das rodadas

- `v1.01`: ajuste pequeno.
- `v1.1`: mudança relevante no mesmo modelo base.
- `v2.0`: mudança brusca, como trocar o modelo base.

## Documentos

- [Travas de serving e observabilidade](docs/travas-producao-concorrencia.md)
- [Ferramentas de inferência local](docs/ferramentas-inferencia-local.md)
- [Planos e decisões](.koi-spec/README.md)
