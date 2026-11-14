#!/bin/sh
# Start the local LLM (llama.cpp llama-server, Linux CPU build) inside WSL Ubuntu.
# Used because Smart App Control blocks the unsigned Windows build.
# From Windows:  wsl -d Ubuntu -- sh <path to this file as /mnt/c/...>
# Override with LLAMA_DIR / LLM_MODEL (e.g. the 1.5B model for faster replies).
# For a split GGUF, point LLM_MODEL at the -00001-of-0000N file.
# A copy inside WSL (~/local_llm/models) loads much faster than /mnt/d.
LLAMA_DIR="${LLAMA_DIR:-$HOME/local_llm/llama-b12024/llama-b12024}"
NAME=qwen2.5-7b-instruct-q4_k_m-00001-of-00002.gguf
if [ -f "$HOME/local_llm/models/$NAME" ]; then MODELS="$HOME/local_llm/models"; else MODELS=/mnt/d/WorkSpaceclaude_code/local_llm/models; fi
LLM_MODEL="${LLM_MODEL:-$MODELS/$NAME}"
exec "$LLAMA_DIR/llama-server" -m "$LLM_MODEL" --host 127.0.0.1 --port 8080 -c 4096
