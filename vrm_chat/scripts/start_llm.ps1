# ローカルLLM(llama.cpp の llama-server)を起動する。
# 置き場所を変えたときは、環境変数 LLAMA_DIR / LLM_MODEL で指定する。
$llamaDir = if ($env:LLAMA_DIR) { $env:LLAMA_DIR } else { 'D:\WorkSpaceclaude_code\local_llm\llama-b12024' }
$model = if ($env:LLM_MODEL) { $env:LLM_MODEL } else { 'D:\WorkSpaceclaude_code\local_llm\models\qwen2.5-1.5b-instruct-q4_k_m.gguf' }

& (Join-Path $llamaDir 'llama-server.exe') -m $model --host 127.0.0.1 --port 8080 -c 4096
