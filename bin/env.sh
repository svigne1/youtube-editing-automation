# Source this before running anything in this project:  source bin/env.sh
# Pins Node 22 (needed by HyperFrames) for this project only, without touching the system Node.
export YEA_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]:-${(%):-%x}}")/.." && pwd)"
export PATH="/opt/homebrew/opt/node@22/bin:$YEA_ROOT/bin:$PATH"
export WHISPER_MODELS="$YEA_ROOT/models"
export WHISPER_MODEL_DEFAULT="$WHISPER_MODELS/ggml-large-v3-turbo.bin"
export WHISPER_MODEL_FAST_EN="$WHISPER_MODELS/ggml-small.en.bin"
