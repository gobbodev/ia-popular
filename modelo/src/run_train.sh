#!/usr/bin/env bash
set -euo pipefail
CONFIG="$(realpath "${1:?Usage: run_train.sh <config.yaml>}")"
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/configs/env.sh"
cd "$PROJECT_ROOT"

echo "=== Disk check before run ==="
df -h "$PROJECT_ROOT"
echo "=== GPU check before run ==="
/usr/lib/wsl/lib/nvidia-smi --query-gpu=name,driver_version,memory.total,memory.used,memory.free --format=csv,noheader

echo "=== Syntax check ==="
"$PYTHON_BIN" -m py_compile "$WIN_ROOT/src/train_sft.py"

LOG_NAME="$(basename "$CONFIG" .yaml)"
LOG_FILE="$PROJECT_ROOT/logs/${LOG_NAME}.log"
echo "=== Running train_sft.py with $CONFIG (log: $LOG_FILE) ==="
"$PYTHON_BIN" "$WIN_ROOT/src/train_sft.py" --config "$CONFIG" 2>&1 | tee "$LOG_FILE"