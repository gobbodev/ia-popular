#!/usr/bin/env bash
set -euo pipefail

# Sobe o vLLM local (WSL2 .venv-serve) servindo o checkpoint BF16 mergeado da v1.31
# em FP8 (ou quantizacao configuravel via QUANT=fp8|bitsandbytes) na porta 8000.
VENV_SERVE="${VENV_SERVE:-$HOME/ia-do-polvo/.venv-serve}"
MODEL_DIR="${MODEL_DIR:-$HOME/ia-do-polvo/exports/ia-do-polvo-bolt-e4b-v1.31-bf16}"
SERVED_NAME="${SERVED_NAME:-ia-do-polvo-bolt-e4b-v1.31}"
HOST="${HOST:-0.0.0.0}"
PORT="${PORT:-8000}"
QUANT="${QUANT:-fp8_per_tensor}"
KV_DTYPE="${KV_DTYPE:-fp8}"
GPU_UTIL="${GPU_UTIL:-0.88}"
# 32768 local na RTX 4070 Ti Super (pool KV ~51k tokens); na AWS g6.xlarge (L4 24 GB) usar MAX_LEN=65536
MAX_LEN="${MAX_LEN:-32768}"
MAX_SEQS="${MAX_SEQS:-4}"
MAX_BATCHED_TOKENS="${MAX_BATCHED_TOKENS:-2048}"
EXTRA_ARGS="${EXTRA_ARGS:-}"

if [[ ! -x "$VENV_SERVE/bin/vllm" ]]; then
  echo "[erro] vllm nao encontrado em $VENV_SERVE/bin/vllm" >&2
  exit 1
fi
if [[ ! -d "$MODEL_DIR" ]]; then
  echo "[erro] Modelo BF16 mergeado nao encontrado em $MODEL_DIR" >&2
  exit 1
fi

CHAT_TEMPLATE_ARGS=()
if [[ -f "$MODEL_DIR/chat_template.jinja" ]]; then
  CHAT_TEMPLATE_ARGS=(--chat-template "$MODEL_DIR/chat_template.jinja")
fi

echo "=== Subindo vLLM ($SERVED_NAME | quant=$QUANT | kv=$KV_DTYPE | ctx=$MAX_LEN) em http://$HOST:$PORT ==="
# shellcheck disable=SC2086
exec "$VENV_SERVE/bin/vllm" serve "$MODEL_DIR" \
  --served-model-name "$SERVED_NAME" \
  --host "$HOST" \
  --port "$PORT" \
  --quantization "$QUANT" \
  --kv-cache-dtype "$KV_DTYPE" \
  --gpu-memory-utilization "$GPU_UTIL" \
  --max-model-len "$MAX_LEN" \
  --max-num-seqs "$MAX_SEQS" \
  --max-num-batched-tokens "$MAX_BATCHED_TOKENS" \
  --compilation-config '{"mode":0,"cudagraph_mode":"FULL_DECODE_ONLY","cudagraph_capture_sizes":[1,2,4,8]}' \
  --reasoning-parser gemma4 \
  --limit-mm-per-prompt '{"image":0,"video":0,"audio":0}' \
  "${CHAT_TEMPLATE_ARGS[@]}" \
  $EXTRA_ARGS
