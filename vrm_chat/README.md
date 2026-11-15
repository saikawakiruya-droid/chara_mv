# vrm_chat

VRM のキャラクターと文字で話すデモ。返事はローカルの LLM、声は VOICEVOX(無ければブラウザの読み上げ)、口パクと瞬きつき。

返事の気持ち(うれしい/かなしい/おこる/おどろく/のんびり)に合わせて表情と体の動きが変わる。あいさつで手を振り、お礼でおじぎ、相づちでうなずく。考え中は首をかしげ、待っている間もときどきよそ見をする。目線はカメラを追う。

```
ブラウザ(three-vrm で VRM を表示)
  │ 入力した文章
  ▼
server.mjs ── /api/chat ──▶ llama-server(llama.cpp、OpenAI 互換 API、:8080)
          └── /api/tts  ──▶ VOICEVOX エンジン(:50021) … 無ければブラウザの読み上げ
```

## 使う部品

| 役割 | 部品 | 置き場所 |
|---|---|---|
| 表示 | three.js 0.185.0 / @pixiv/three-vrm 3.5.5(CDN から読む) | `public/index.html` |
| 返事 | llama.cpp b12024(WSL で Linux 版)+ Qwen2.5 7B Instruct(Q4_K_M、1.5B も可) | `D:\WorkSpaceclaude_code\local_llm\`、WSL の `~/local_llm/` |
| 声 | VOICEVOX エンジン 0.26.1(Linux CPU 版、任意) | WSL の `~/local_tts/` |
| モデル | `VRM1_Constraint_Twist_Sample.vrm`(pixiv Inc.、再配布・改変可) | `public/models/`(git には入れない) |

## 動かし方

1. モデルが無ければ取ってくる: `sh scripts/fetch_sample_model.sh`
2. ローカルLLMを起動する(別のターミナル。開いたままにする)
   - **このPCでは WSL で動かす**(スマート アプリ コントロールが、署名のない Windows 版の DLL を止めるため):
     `wsl -d Ubuntu -- sh "/mnt/c/<chara_mv までのパス>/vrm_chat/scripts/start_llm_wsl.sh"`
     Linux 版(CPU)は WSL の `~/local_llm/llama-b12024/` に置いてある。モデルは D:\ のものを `/mnt/d/...` で読む
   - Windows 版が動く PC なら: `powershell -ExecutionPolicy Bypass -File scripts\start_llm.ps1`
3. VOICEVOX を使うなら、起動しておく(声はずんだもん ノーマル = speaker 3。別のターミナルで開いたままにする)
   - 初回だけ入れる: `wsl -d Ubuntu -- sh "/mnt/c/<chara_mv までのパス>/vrm_chat/scripts/install_voicevox_wsl.sh"`(sudo のパスワードを聞かれる)
   - 起動: `wsl -d Ubuntu -- sh "/mnt/c/<chara_mv までのパス>/vrm_chat/scripts/start_voicevox_wsl.sh"`
4. このフォルダで `npm start` → http://127.0.0.1:8765 を開く

### 設定(環境変数)

| 名前 | 既定 | 内容 |
|---|---|---|
| `PORT` | 8765 | この画面のポート |
| `LLM_URL` | http://127.0.0.1:8080 | llama-server の場所 |
| `VOICEVOX_URL` | http://127.0.0.1:50021 | VOICEVOX エンジンの場所 |
| `VOICEVOX_SPEAKER` | 3 | 声の番号 |
| `SYSTEM_PROMPT` | (シードという女の子) | キャラの設定 |

### 表情と動きのしくみ

- LLM に返事の先頭へ気持ちのタグ(`[happy]` など)を付けてもらい、サーバーが取り出して `emotion` として返す(`server.mjs` の `parseEmotion`)。タグが無いときは文から推測する
- 体の動きは `public/lib/motion.js` の `computePose` で、時刻と状態(気持ち・しゃべっているか・考え中・ジェスチャー・待機中の動き)から骨の角度を計算する。キーフレームのアニメーションは使っていない

### 背景

背景の壁紙は `public/lib/background.js` が canvas に描く(画像ファイルなし)。既定は部屋(花柄の壁紙・窓・額縁・観葉植物)。`?bg=sky` で空と丘になる。

別の VRM を使うときは `public/models/` に置き、`http://127.0.0.1:8765/?model=models/<ファイル名>.vrm` で開く。

## テスト

`../tests/README.md` を参照。
