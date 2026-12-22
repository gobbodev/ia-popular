#!/usr/bin/env bash
set -euo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/configs/env.sh"
export UNSLOTH_STUDIO_HOME="$PROJECT_ROOT/studio"
export PATH="$UNSLOTH_STUDIO_HOME/bin:$PROJECT_ROOT/.tools:$PATH"
cd "$PROJECT_ROOT"

PORT="${PORT:-8888}"
if [ "${SECURE:-0}" = "1" ]; then
  echo "=== Starting Unsloth Studio (SECURE Cloudflare HTTPS tunnel) on port ${PORT} ==="
  exec "$UNSLOTH_STUDIO_HOME/bin/unsloth" studio --secure --port "$PORT" --disable-tools "$@"
else
  echo "=== Starting Unsloth Studio on http://localhost:${PORT} ==="
  exec "$UNSLOTH_STUDIO_HOME/bin/unsloth" studio --host 127.0.0.1 --port "$PORT" --no-cloudflare --disable-tools "$@"
fi
