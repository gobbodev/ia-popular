#!/usr/bin/env bash
set -euo pipefail
source ./configs/env.sh
export UNSLOTH_STUDIO_HOME="$PROJECT_ROOT/studio"
export PATH="$UNSLOTH_STUDIO_HOME/bin:$PROJECT_ROOT/.tools:$PATH"
cd "$PROJECT_ROOT"

PORT="${PORT:-8888}"
echo "=== Starting Unsloth Studio on http://localhost:${PORT} ==="
echo "STUDIO_HOME=$UNSLOTH_STUDIO_HOME"
echo "Adapters LoRA publicados em: $UNSLOTH_STUDIO_HOME/outputs/"
exec "$UNSLOTH_STUDIO_HOME/bin/unsloth" studio --host 127.0.0.1 --port "$PORT" --no-cloudflare --disable-tools "$@"
