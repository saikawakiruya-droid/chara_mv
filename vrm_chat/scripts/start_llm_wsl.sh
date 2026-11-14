#!/bin/sh
# Start the local LLM (llama.cpp llama-server, Linux CPU build) inside WSL Ubuntu.
# Used because Smart App Control blocks the unsigned Windows build.
# From Windows:  wsl -d Ubuntu -- sh <path to this file as /mnt/c/...>
# Override with LLAMA_DIR / LLM_MODEL.
LLAMA_DIR="${LLAMA_DIR:-$HOME/local_llm/llama-b12024/llama-b12024}"
LLM_MODEL="${LLM_MODEL:-/mnt/d/WorkSpaceclaude_code/local_llm/models/qwen2.5-1.5b-instruct-q4_k_m.gguf}"
exec "$LLAMA_DIR/llama-server" -m "$LLM_MODEL" --host 127.0.0.1 --port 8080 -c 4096
