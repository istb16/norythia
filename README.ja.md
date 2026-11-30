# NORYTHIA

[English](./README.md)

NORYTHIA は、図形の規則を見抜く課題で流動性推理（Gf）を測定する、成人向けの認知測定サービスです。回答と結果はお使いのブラウザ内で処理され、サーバーに送信されることはありません。

**公開サイト: [https://norythia.tk3.biz](https://norythia.tk3.biz)**

登録は要りません。ブラウザで開けば、練習問題のあとにそのまま受検できます（所要時間は 20〜35 分ほど）。結果は区間つきの得点と、その意味・限界の説明で示します。参照した資料と得点の計算方法は、サイトの「[参照資料と測定方法](https://norythia.tk3.biz/sources)」にあります。

## このサービスが主張しないこと

- 本サービスは IQ テストではありません。
- IQ の値は算出せず、表示もしない。
- 医療・臨床上の診断を目的とするものではありません。
- 項目パラメータは、オンラインで募集した米国の成人による較正の値を、NORYTHIA 独自の描画に近似として当てはめたものです。同等性は確かめておらず、尺度の標準化も行われていません。パーセンタイルや T スコアも表示しません。
- 結果は 1 回の測定の目安で、人の価値や優劣を表すものではありません。

## 機能

- MIT ライセンスの MaRs-IB のデータにある較正済みの問題構造を元に、NORYTHIA が自前で描画した図形行列課題（本番 64 問、4 択、1 問 30 秒。練習 2 問）
- 固定の形式: 全員が 64 問すべてに、測定ごとに開始時に決まる順序で回答する
- 3PL 項目反応理論による EAP 推定（ブラウザ内で計算）
- 結果を「NORYTHIA Gf θ（暫定）」と約 95% の区間、項目パラメータの基準にした集団についての説明で表示
- 参照資料と測定方法のページ（`/sources`）
- X への投稿リンク（投稿文は編集でき、スコアを含めるかは選べる。初期値は含めない）
- 受検の中断・再開（localStorage。途中は 24 時間、結果は 1 時間で削除）と、保存データの削除
- 日本語 / 英語の切り替え（初回はブラウザの言語に合わせる）
- ダークモード（端末の設定に合わせる。課題の図形はどちらでも同じ白い紙面に描く）
- キーボードだけで受検できる（数字キーで選択、Enter で確定）
- スマホ対応

## はじめかた

Node 24 以上が必要です。コマンドはすべてリポジトリのルートで実行します。

```bash
npm ci          # 依存関係のインストール
npm run dev     # 開発サーバー
npm test        # 単体テスト
npm run build   # 本番ビルド（dist/）
```

技術スタック、コマンドの一覧、テスト、項目データの再生成など、開発の詳細は [`docs/development/guide.md`](./docs/development/guide.md) にあります。

## 資料

| 資料 | 内容 |
|---|---|
| [`docs/README.md`](./docs/README.md) | 資料の索引、フォルダの構成（`design/`・`development/`・`reference/`）、用語 |
| [`docs/development/guide.md`](./docs/development/guide.md) | 技術スタック、構成、コマンド、テスト、項目データの再生成 |
| [`docs/development/deployment.md`](./docs/development/deployment.md) | デプロイの設定、サイトの URL、アクションの固定、ヘッダーの確認 |
| [`docs/design/brand-design.md`](./docs/design/brand-design.md) | ブランド、配色、コピー、文言ルール |
| [`docs/design/implementation-design.md`](./docs/design/implementation-design.md) | 構成、データ形式、測定仕様、プライバシー |
| [`docs/reference/research-notes.md`](./docs/reference/research-notes.md) | 参照資料、研究上の根拠、較正の計画 |
| [`AGENTS.md`](./AGENTS.md) | このリポジトリでの作業ルール（リリースの手順を含む） |
| [`CHANGELOG.md`](./CHANGELOG.md) | 変更履歴 |

## プライバシー

- 回答と結果はブラウザの localStorage にだけ保存し、送信しません。途中の進捗は 24 時間、結果は 1 時間で期限切れになります。
- 期限切れの削除は、サイトを開いたときに行われます。
- ホスティング事業者は、IP アドレスを含む通常のアクセスログを受け取ります。

## ライセンス

- **コードと資料**: [MIT License](./LICENSE)。
- **外部のデータ**: 測定の準備に使う外部のデータは [`docs/reference/datasets/`](./docs/reference/datasets/README.md) に、元のライセンスのまま保存しています。各データの出典・著作権表示・ライセンスは、それぞれの `NOTICE.md` にあります。問題の画像は外部のものを使わず、絵は NORYTHIA の描画で作っています。
- **名前とロゴ**: 「NORYTHIA」の名前とロゴ（`public/logo.svg`、`public/logo-mark.svg`、`public/favicon.svg`）は上のライセンスの対象外です。コードの再利用は自由ですが、この名前とロゴを使って、NORYTHIA 本体と誤解されるサービスを配布・公開することは許諾していません。
