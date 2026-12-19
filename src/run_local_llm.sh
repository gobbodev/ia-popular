#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
WIN_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
source "$WIN_ROOT/configs/env.sh"

cd "$PROJECT_ROOT"
exec "$PYTHON_BIN" "$WIN_ROOT/src/serve_local_llm.py" "$@"
