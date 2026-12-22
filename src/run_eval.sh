#!/usr/bin/env bash
set -euo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/configs/env.sh"
cd "$PROJECT_ROOT"

mkdir -p "$PROJECT_ROOT/logs"
LOG_FILE="$PROJECT_ROOT/logs/eval_abc.log"

echo "=== Syntax check ==="
"$PYTHON_BIN" -m py_compile "$WIN_ROOT/src/inference_common.py" "$WIN_ROOT/src/eval_abc.py"

echo "=== Running eval_abc.py (log: $LOG_FILE) ==="
"$PYTHON_BIN" "$WIN_ROOT/src/eval_abc.py" "$@" 2>&1 | tee "$LOG_FILE"
