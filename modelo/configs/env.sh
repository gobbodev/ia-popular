# Ambiente isolado para a IA do Polvo no Ubuntu (WSL2)
# Uso: source ./configs/env.sh

export PROJECT_ROOT="$HOME/ia-do-polvo"
export WIN_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

export UV_INSTALL_DIR="$PROJECT_ROOT/.tools"
export UV_NO_MODIFY_PATH=1
export UV_PYTHON_INSTALL_DIR="$PROJECT_ROOT/.python"
export UV_CACHE_DIR="$PROJECT_ROOT/cache/uv"

export HF_HOME="$PROJECT_ROOT/cache/hf"
export TRITON_CACHE_DIR="$PROJECT_ROOT/cache/triton"
export TORCH_HOME="$PROJECT_ROOT/cache/torch"

export TOKENIZERS_PARALLELISM=false
export PYTORCH_CUDA_ALLOC_CONF="expandable_segments:True"
export VENV_TRAIN="$PROJECT_ROOT/.venv-train"
export PYTHON_BIN="$VENV_TRAIN/bin/python"
