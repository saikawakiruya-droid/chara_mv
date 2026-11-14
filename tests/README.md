# tests

chara_mv のプロジェクトのテスト。プロジェクト本体とは別のフォルダに置き、外部パッケージは使わない(Node 標準の `node:test`)。

## 動かし方

chara_mv の直下で:

```
node --test "tests/**/*.test.mjs"
```

## 中身

| ファイル | 確かめること |
|---|---|
| `vrm_chat/lipsync.test.mjs` | VOICEVOX の audio_query・文章から口パクの時間割を作る処理 |
| `vrm_chat/server.test.mjs` | `/api/chat`(偽の LLM サーバーを使う)、`/api/tts` の VOICEVOX が無いとき、画面の配信 |

本物の LLM・VOICEVOX・ブラウザでの表示は、ここでは確かめない(手で動かして確認する)。
