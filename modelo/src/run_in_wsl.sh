#!/usr/bin/env bash
set -euo pipefail

# Wrapper reproduzivel para rodar scripts no ambiente isolado do WSL2.
# Uso: bash ./src/run_in_wsl.sh <comando...>

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
WIN_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
# shellcheck source=/dev/null
source "$WIN_ROOT/configs/env.sh"
cd "$PROJECT_ROOT"

exec "$@"
