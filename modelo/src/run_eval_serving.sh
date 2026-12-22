#!/usr/bin/env bash
set -euo pipefail

# Uso:
#   bash src/run_eval_serving.sh
PORT="${PORT:-8000}"
QUANT="${QUANT:-fp8_per_tensor}"
WIN_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
LOG_DIR="$HOME/ia-do-polvo/logs"
mkdir -p "$LOG_DIR"

LOG_FILE="$LOG_DIR/eval-vllm-${QUANT}.log"
SRV_SCRIPT="$WIN_ROOT/src/run_vllm_local.sh"
RUNTIME="vllm-${QUANT}"
PRECISION="${QUANT}"
PREFIX="eval-bolt-e4b-v1.31-vllm-fp8"
WAIT_SECS=300

echo "=== [T06b] Iniciando servidor ($RUNTIME) — log em $LOG_FILE ==="
bash "$SRV_SCRIPT" >"$LOG_FILE" 2>&1 &
SRV_PID=$!

cleanup() {
  if kill -0 "$SRV_PID" 2>/dev/null; then
    kill "$SRV_PID" 2>/dev/null || true
    wait "$SRV_PID" 2>/dev/null || true
  fi
}
trap cleanup EXIT

READY=0
for i in $(seq 1 "$WAIT_SECS"); do
  if ! kill -0 "$SRV_PID" 2>/dev/null; then
    echo "=== [ERRO] Servidor encerrou antes de ficar pronto! Ultimas linhas do log: ===" >&2
    tail -n 60 "$LOG_FILE" >&2
    exit 1
  fi
  if curl -sf "http://127.0.0.1:${PORT}/v1/models" >/dev/null 2>&1; then
    READY=1
    echo "=== Servidor pronto em ${i}s (porta ${PORT}) ==="
    break
  fi
  sleep 1
done

if [[ "$READY" -ne 1 ]]; then
  echo "=== [ERRO] Timeout aguardando servidor em ${WAIT_SECS}s. Ultimas linhas do log: ===" >&2
  tail -n 60 "$LOG_FILE" >&2
  exit 1
fi

python3 "$WIN_ROOT/src/eval_serving.py" \
  --base-url "http://127.0.0.1:${PORT}/v1" \
  --model ia-do-polvo-bolt-e4b-v1.31 \
  --runtime "$RUNTIME" \
  --precision "$PRECISION" \
  --prefix "$PREFIX"
