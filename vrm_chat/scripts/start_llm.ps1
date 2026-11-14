# Start the local LLM (llama.cpp llama-server) on 127.0.0.1:8080.
# Keep this file ASCII-only: Windows PowerShell 5.1 misreads UTF-8 without BOM.
# Override the locations with the LLAMA_DIR / LLM_MODEL environment variables.
$llamaDir = 'D:\WorkSpaceclaude_code\local_llm\llama-b12024'
if ($env:LLAMA_DIR) { $llamaDir = $env:LLAMA_DIR }
$model = 'D:\WorkSpaceclaude_code\local_llm\models\qwen2.5-1.5b-instruct-q4_k_m.gguf'
if ($env:LLM_MODEL) { $model = $env:LLM_MODEL }

& (Join-Path $llamaDir 'llama-server.exe') -m $model --host 127.0.0.1 --port 8080 -c 4096
