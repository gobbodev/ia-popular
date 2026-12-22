#!/usr/bin/env bash
set -euo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/configs/env.sh"
cd "$PROJECT_ROOT"
mkdir -p "$WIN_ROOT/reports"

echo "=== Saving env-versions.txt ==="
{
  echo "# Recorded: $(date -Iseconds)"
  echo "# OS: $(grep PRETTY_NAME /etc/os-release)"
  echo "# GPU: $(/usr/lib/wsl/lib/nvidia-smi --query-gpu=name,driver_version,memory.total --format=csv,noheader)"
  echo "# Python: $("$PYTHON_BIN" --version)"
  "$PYTHON_BIN" -m pip freeze
} > "$WIN_ROOT/reports/env-versions.txt"
echo "Saved $(wc -l < "$WIN_ROOT/reports/env-versions.txt") lines."

echo "=== Syntax check ==="
"$PYTHON_BIN" -m py_compile "$WIN_ROOT/src/dataset_seed.py" "$WIN_ROOT/src/build_dataset.py" "$WIN_ROOT/src/validate_template.py" "$WIN_ROOT/src/train_sft.py"
echo "Syntax OK"

echo "=== Building curated dataset (ZERO system prompt) ==="
"$PYTHON_BIN" "$WIN_ROOT/src/build_dataset.py" --out-dir "$PROJECT_ROOT/data" --summary-json "$WIN_ROOT/reports/dataset-summary.json"

echo "=== Validating NVIDIA-Nemotron-3.5-Bolt-E4B chat template ==="
"$PYTHON_BIN" "$WIN_ROOT/src/validate_template.py" --model nvidia/NVIDIA-Nemotron-3.5-Bolt-E4B-BF16 --train-file "$PROJECT_ROOT/data/train.jsonl" --out-json "$WIN_ROOT/reports/template-validation.json"