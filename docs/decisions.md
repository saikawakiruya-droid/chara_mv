# 決めたこと

## 2026-11-15 デモは個人で触るだけ、まず自作の VRM 会話デモを作る

- 決定: 用途は自分で触るだけ。iMATE を参考にしつつ、OSS の部品を組んで自作する。アバターは VRM(3D)
- 理由: 自分の VRM を使えて、中身を自由に変えられる。iMATE は決まった3人しか表示できない
- 代替案: iMATE をそのまま動かす(ダウンロード済み。見本として後で使える)/ 2D の Mesh Avatar Studio

## 2026-11-15 返事は、最初はローカルの小さい LLM(llama.cpp + Qwen2.5 1.5B)

- 決定: llama.cpp(Vulkan 版 b12024)の `llama-server` と `qwen2.5-1.5b-instruct-q4_k_m.gguf` を `D:\WorkSpaceclaude_code\local_llm\` に置く
- 理由: ユーザーの希望(最初は弱いローカルLLMでよい、速度は気にしない)。Ollama はインストーラーで C ドライブに入るため、書き込みの決まりに合わない。llama.cpp は展開するだけで動き、OpenAI 互換の API を持つ
- 代替案: Ollama / Claude API(APIキーが未設定)/ もっと大きいモデル(あとで差し替えられる)

## 2026-11-15 llama-server は WSL の Ubuntu で動かす(Linux 版、CPU)

- 決定: llama.cpp b12024 の Linux 版(`llama-b12024-bin-ubuntu-x64.tar.gz`、ハッシュ確認済み)を WSL Ubuntu の `~/local_llm/` に置き、`vrm_chat/scripts/start_llm_wsl.sh` で起動する。Windows からは 127.0.0.1:8080 でつながる
- 理由: Windows 版は、ユーザーが AppLocker で exe を許可したあとも、スマート アプリ コントロール(ポリシー `VerifiedAndReputableDesktop`)が署名のない `llama-server-impl.dll` を止めた。スマート アプリ コントロールはファイルごとに許可できない
- 代替案: Docker で Ollama / スマート アプリ コントロールを切る(PC 全体の守りが弱くなるので選ばない)
- 実測: 短い返事で約13秒、少し長い返事で40秒台(CPU のみ。デモなので速度は問わない)

## 2026-11-15 返事のモデルを Qwen2.5 7B に替え、キャラ設定を強める

- 決定: `qwen2.5-7b-instruct-q4_k_m`(2分割、ハッシュ確認済み)を既定にする。WSL の中(`~/local_llm/models/`)に写しがあればそれを使う。キャラ設定に年齢・好物・趣味・一人称・「AIだと言わない」「英語を使わない」を足した
- 理由: 1.5B は「私はAIなので」と答えてキャラが崩れた。7B では名前・好物を答え、「AIなの?」も否定できた
- 実測: 返事に 72〜125 秒(CPU のみ、sd-cli と同時でメモリ不足のとき)。メモリが空いていれば約8秒。D:\ から読むと起動に約8分半かかった
- 返事にかなを含まない文(中国語など)が混ざることがあるので、サーバーで落とす
- 代替案: 3B(中間)/ 1.5B に戻す(`LLM_MODEL` で切り替えられる)

## 2026-11-15 検証用の VRM は three-vrm のサンプル

- 決定: `VRM1_Constraint_Twist_Sample.vrm`(pixiv、three-vrm v3.5.5 のサンプル)
- 理由: VRM 1.0 で、再配布・改変が許可されている。口の形(aa/ih/ou/ee/oh)と瞬きの表情がある
- モデルはリポジトリに入れず、スクリプトで取ってくる

## 2026-11-15 声は VOICEVOX、無ければブラウザの読み上げ

- 決定: VOICEVOX エンジン(127.0.0.1:50021)が動いていれば使い、音素のタイミングで口パクする。動いていなければブラウザの読み上げ(speechSynthesis)で代わりにしゃべる
- 理由: VOICEVOX はまだ入っていない。入れなくてもデモが動くようにする

## 2026-11-15 VOICEVOX は WSL の Ubuntu で動かす(Linux CPU 版)

- 決定: VOICEVOX エンジン 0.26.1 の Linux CPU 版を WSL の `~/local_tts/` に展開し、`start_voicevox_wsl.sh` で起動する。Windows からは 127.0.0.1:50021
- 理由: Windows の tar ではアーカイブ内のシンボリックリンクを作れない。llama-server と同じく WSL にそろえる。展開はユーザーが自分で実行(Claude Code の自動許可判定で止められたため)
- 代替案: Docker の公式イメージ / Windows 版 VOICEVOX(スマート アプリ コントロールに止められるおそれ)

## 2026-11-15 表情は LLM の気持ちタグ、動きはコードで計算する

- 決定: LLM に返事の先頭へ `[happy]` などのタグを付けさせ、サーバーで取り出す(タグが無ければ文から推測)。体の動きは、骨の角度を時刻と状態から計算する(`motion.js`)
- 理由: 別のモデルで感情を判定するより軽く、7B でもタグを守れた。アニメーションのファイル(VRMA など)を用意しなくても、どの VRM でも動く
- 代替案: キーワードだけで判定(外れやすい)/ VRMA や Mixamo のアニメーションを読み込む(より自然だが、素材の用意とライセンス確認が要る。あとで足せる)
- 話しかける機能(hayamimi)より先にやる(ユーザーの希望)
