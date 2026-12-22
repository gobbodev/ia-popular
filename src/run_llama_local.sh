#!/usr/bin/env bash
set -euo pipefail

# Sobe o fallback local `llama-server` (llama.cpp compilado pela Unsloth)
# servindo o GGUF Q4_K_M ja exportado da v1.31 na porta 8000 (API OpenAI-compatible).
MODEL_GGUF="${MODEL_GGUF:-$HOME/ia-do-polvo/studio/exports/ia-do-polvo-bolt-e4b-v1.31/ia-do-polvo-bolt-e4b-v1.31-Q4_K_M.gguf}"
SERVED_NAME="${SERVED_NAME:-ia-do-polvo-bolt-e4b-v1.31}"
LLAMA_BIN="${LLAMA_BIN:-$HOME/ia-do-polvo/studio/llama.cpp/build/bin/llama-server}"
HOST="${HOST:-0.0.0.0}"
PORT="${PORT:-8000}"
CTX="${CTX:-4096}"
SLOTS="${SLOTS:-4}"

if [[ ! -x "$LLAMA_BIN" ]]; then
  echo "[erro] llama-server nao encontrado em $LLAMA_BIN" >&2
  exit 1
fi
if [[ ! -f "$MODEL_GGUF" ]]; then
  echo "[erro] GGUF nao encontrado em $MODEL_GGUF" >&2
  exit 1
fi

echo "=== Subindo llama-server ($SERVED_NAME) em http://$HOST:$PORT (ctx=$CTX, slots=$SLOTS) ==="
exec "$LLAMA_BIN" \
  -m "$MODEL_GGUF" \
  --alias "$SERVED_NAME" \
  --host "$HOST" \
  --port "$PORT" \
  -ngl 99 \
  -c "$CTX" \
  -np "$SLOTS" \
  --jinja \
  --reasoning-format auto \
  --metrics
