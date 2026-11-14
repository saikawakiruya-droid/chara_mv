# 引き継ぎ: Charakuru と iMATE を個人の環境で動かしてデモにする

作成: 2026-11-15(tech_watch vault のセッションから)

ユーザーは、この2つを chara_mv で触ってみたいと考えています。このファイルは、そのための前提知識をまとめたものです。調査の詳細と出典は、cc_space の次の場所にあります。

- `docs/tech_watch/topics/charakuru/`(overview、2026-11-15_link_charakuru、2026-11-15_x_reactions)
- `docs/tech_watch/topics/imate/`(overview、2026-11-15_link_imate_demo、2026-11-15_x_reactions)

X の内容は Grok による要約です(確度は中)。

## まだ決まっていないこと(最初にユーザーに聞く)

- **デモの用途**: 自分で触るだけか、誰かに見せる(配信・動画・発表)のか。iMATE は個人の私的・非商用の利用に限られ、配信・動画・イベントでは事前に開発元への連絡が要る。Charakuru で作ったモデルは自分のもので、自由に見せられる。
- **デモの形**(どれにするか):
  - A. 2つを別々に動かす(Charakuru で VRM を1体作る/iMATE で3人と話す)
  - B. 自分で組んでつなげる: Charakuru で作った VRM を three-vrm で表示し、聞き取り(hayamimi)→ 返事(OpenAI か Claude)→ 声(VOICEVOX)をつなぐ
  - C. 手軽な iMATE を先に動かす
- **2つはそのままではつながらない。** iMATE が表示するのは Mesh Avatar 形式の決まった3人だけで、自分の VRM を読み込めるという記述は見つかっていない。Charakuru が作るのは VRM 1.0。

## このPCの状態(2026-11-15 に確認)

| もの | 状態 |
|---|---|
| OS | Windows 11 Pro(x64) |
| Node.js | v24.16.0 |
| Python / Git / Claude Code | あり |
| Codex | PATH には見つからない |
| Blender | 見つからない(Charakuru には 5.2 以上が必須) |
| GPU / メモリ | AMD Radeon の内蔵 GPU / 約 29GB |

---

## Charakuru(きゃらくる)

- 全身イラスト1枚から VRM 1.0 を作るキット。作者は Nano、スポンサーは Tripo。https://github.com/nanocle/Charakuru
- 最新は 1.1.1(2026-11-02)。README の表記は 1.1.0 のまま。開発途中で、ドキュメントは AI が書いたもの。
- 3D の候補は Tripo(クラウド)が作る。リギング・ウェイト・揺れもの・書き出しは、Blender を Blender MCP 経由で操作して行う。人が判断する確認ポイントが約5か所ある。

### 用意するもの

1. Blender 5.2 以上、VRM Add-on for Blender、Blender MCP
2. Tripo のアカウントとクレジット。試した人の例では、1体で約 $4.45 だった
3. 画像生成とブラウザ操作ができる Codex(想定されているエージェント)
   - Claude Code から動かす非公式の skill もある: https://github.com/kokushin/charakuru-claude-code
   - ただし画像生成は Codex CLI、Tripo の操作は Claude in Chrome を使う。キットを更新すると壊れることがある。Windows では Git for Windows が必要
   - X には「Opus でも動いた(画像生成のときだけ GPT)」という報告もある
4. 権利を持っている全身イラスト(PNG / JPEG / WebP、20MB まで)

### 手順

1. Releases(https://github.com/nanocle/Charakuru/releases)の Assets から `charakuru-<版>-….zip` をダウンロードして展開する。**GitHub が自動で作る「Source code」の ZIP にはキット本体が入っていない。**
2. 展開したフォルダを Codex で開き、「ルートの AGENTS.md を読んで、このキットでキャラ制作を始めるのを手伝って」と頼む。
3. `npm start` を実行し(`npm install` は要らない)、`http://127.0.0.1:8766` を開いたままにする。
4. アプリで「次へ」を押すと依頼文が出る。それをエージェントのチャットに**貼って送信する**。候補は「この候補に決定」を押さないと採用されない。
5. 最後に、VRM 1.0 で書き出す。

### つまずきやすいところ

- Windows の Codex では、古い `start` コマンドがブロックされることがある。新しい依頼文は `begin` を使う。
- Tripo のダウンロードがブラウザにブロックされたら、指示されたファイルだけを手で保存する。
- 前の工程を変えると、それより後の工程はやり直しになる。プロジェクトを移すときはフォルダ全体を移す。
- 視線(LookAt)には対応していない。表情は 1.1.0 からの表情制作タブで付けられる。
- 難しいという声が多いところ: 顔と体のつなぎ目、後頭部の抜け、指、長いコートやスカート。作者自身も、v1.1.1 でも首や口まわりに粗さがあると書いている。
- ライセンス: 独自の source-available。作ったモデルは自分のもので、販売してもよい。キットの再配布と、同梱素材を単体で取り出すことはできない。

---

## iMATE 体験版

- BOOTH「箱庭コレクション」 https://95inari.booth.pm/items/9127874 (無料、v0.1.1、公開は 2026-11-10)。開発はいなりくこ / 合同会社Nyagsic で、法人向けの「iMATE Engine」の個人向け体験版。
- 仕組み: マイク → hayamimi(ローカルの音声認識、https://github.com/oboroge0/hayamimi 、MIT)→ OpenAI → VOICEVOX(同梱)か Gemini
- キャラ: Deepseekちゃん、みらいちゃん、金狐院 琥珀。Mesh Avatar Studio(https://github.com/shinshin86/mesh-avatar-studio)の形式で表示する。

### 先に確かめること

- **BOOTH のページが 2026-11-15 の時点で「非公開中」と表示されていた。** まだダウンロードできるか確かめる。
- Windows 版は署名がなく、「Windows実機での動作確認は未実施」と書かれている。実行してよいかはユーザーが決める。

### 用意するものと手順

- OpenAI の APIキー(必須、利用料は自分持ち)。空き容量 5GB 以上、マイクと音声出力。Python と Node は先に入れなくてよい。
- `iMATE-Demo-0.1.1-Windows-x64.zip` を展開して起動する → 初回の一括セットアップ → APIキーを設定する → キャラと声を選んで話しかける。
- 会話の文章は OpenAI に送られる。Deepseekちゃんの絵は CC BY-NC-SA 4.0。

---

## B の形にする場合の部品(参考)

| 役割 | 候補 | メモ |
|---|---|---|
| アバター | Charakuru で作った VRM 1.0 | three-vrm で表示できることは、試した人の報告にある |
| 表示 | three-vrm(ブラウザ) | |
| 聞き取り | hayamimi | CPU だけで動く。日本語は ReazonSpeech。Python 3.10 以上と ffmpeg が要る |
| 返事 | OpenAI / Claude API | |
| 声 | VOICEVOX | |
| 2D でよい場合 | Mesh Avatar Studio | 1枚の絵から動くアバター(`.mavatar`)を作る。MIT |

## 記録の約束

- 試した結果(動いたこと・つまずいたこと・かかった時間と費用)は、chara_mv の会話ログに残してください。tech_watch 側の試用レポート(`docs/tech_watch/topics/<技術名>/`)にも反映すると、後から辿りやすくなります。
