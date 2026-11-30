# NORYTHIA

NORYTHIA は、図形の規則を見抜く課題で流動性推理（Gf）を測定する、成人向けの認知測定サービスです。回答と結果はお使いのブラウザ内で処理され、サーバーに送信されることはありません。

- React + TypeScript + Vite の SPA で、Firebase Hosting から静的に配信します。
- 独自の図形行列課題を、ブラウザ内の 2PL 項目反応理論で適応的に出題し、「NORYTHIA Gf θ（暫定）」を区間つきで示します。
- 設計資料は [`docs/`](./docs/README.md) にあります。

## このサービスが主張しないこと

- 本サービスは IQ テストではありません。
- IQ の値は算出せず、表示もしない。
- 医療・臨床上の診断を目的とするものではありません。
- 項目パラメータは暫定値で、標準化は行われていません。パーセンタイルや T スコアも表示しません。
- 結果は 1 回の測定の目安で、人の価値や優劣を表すものではありません。

## 機能

- 規則から生成した独自の図形行列課題（本番 24 問、練習 2 問）
- 2PL 項目反応理論による適応型の出題と EAP 推定（ブラウザ内で計算）
- 結果を「NORYTHIA Gf θ（暫定）」と約 95% の区間、暫定の 5 段階で表示
- 参照資料と測定方法のページ（`/sources`）
- X への投稿リンク（投稿文は編集でき、スコアを含めるかは選べる。初期値は含めない）
- 受検の中断・再開（localStorage。途中は 24 時間、結果は 1 時間で削除）と、保存データの削除
- 日本語 / 英語の切り替え（初回はブラウザの言語に合わせる）
- ダークモード（端末の設定に合わせる。課題の図形はどちらでも同じ白い紙面に描く）
- キーボードだけで受検できる（数字キーで選択、Enter で確定）
- スマホ対応

## 配色

色は `src/styles/tokens.css` の変数から取る。画面の色（`--color-*`）はライトとダークの値を持ち、`@media (prefers-color-scheme: dark)` で切り替える。課題の図形の色（`--item-*`）は、テーマによって刺激が変わらないよう明暗どちらでも同じ値にしている。コンポーネントに色の値を直に書かない。文字と背景のコントラストは 4.5:1 以上、入力欄の枠は 3:1 以上にし、`src/styles/tokens.test.ts` で確かめている。値の一覧は [`docs/brand-design.md`](./docs/brand-design.md)。

## 技術スタック

| カテゴリ | ライブラリ / バージョン |
|---|---|
| UI フレームワーク | React 19 |
| ビルドツール | Vite 8 |
| 言語 | TypeScript 6 |
| データ検証 | valibot 1 |
| フォント | Inter Variable（@fontsource で同梱。日本語はシステムフォント） |
| テスト | Vitest 5（jsdom / Playwright の Chromium） |
| ホスティング | Firebase Hosting |

## 構成

Vite のプロジェクトルートはリポジトリのルートです。

| パス | 内容 |
|---|---|
| `src/` | アプリのコード（`core/` は React と DOM に依存しないロジック） |
| `public/` | ロゴなどの静的ファイル |
| `public/data/` | 実行時に読み込むデータ（項目、モデルの定数、尺度、結果の文面） |
| `tools/` | 開発用の Node コード（項目ジェネレーター、リポジトリ単位のテスト）。バンドルしません |
| `docs/` | 設計資料（日本語） |
| `firebase.json` | Hosting の設定（リライトとセキュリティヘッダー） |
| `.github/` | CI とデプロイのワークフロー、Dependabot |

## セットアップ

Node 24 以上が必要です。コマンドはすべてリポジトリのルートで実行します。

```bash
npm ci
```

## 開発

```bash
npm run dev
```

## ビルド

```bash
npm run build
```

ビルド結果は `dist/` に出力されます。確認は `npm run preview`。

## 型チェック・Lint

```bash
npm run typecheck
npm run lint
```

### TypeScript 7 への移行条件

TypeScript は 6.0 系（`~6.0.3`）に据え置き、Dependabot でも `typescript >=6.1` は上げない。以下が対応したら上げる。

- `typescript-eslint`: peerDependencies が `typescript >=4.8.4 <6.1.0` で、6.1 以降を含まない
- 確認方法: `npm view typescript-eslint peerDependencies`

## テスト

```bash
npm test               # 単体テスト（Vitest。node / jsdom）
npm run test:watch     # 変更を監視して実行
npm run test:coverage  # カバレッジ（coverage/ に HTML も出力）
npm run test:browser   # 実ブラウザテスト（Playwright の Chromium）
npm run test:all       # 単体テストと実ブラウザテストの両方
```

- 実ブラウザテスト（`*.browser.test.ts(x)`、設定は `vitest.browser.config.ts`）は、初回だけ `npx playwright install chromium` が必要です。対象は、実際のキー入力とフォーカスの移動、図形のレイアウト、`prefers-color-scheme` での配色の切り替えのように、jsdom では確かめられないものに限っています。
- CI（`.github/workflows/ci.yml` の `verify`）は、型チェック、Lint、単体テスト、実ブラウザテスト、ビルドを実行します。
- 1 ファイルだけ: `npx vitest run src/core/irt/eap.test.ts`

## 項目データの再生成

```bash
npm run gen:items
```

`public/data/` の `items.v1.json`・`practice.v1.json`・`manifest.json` を `tools/items/` の仕様から生成します。生成したファイルはコミットし、生成結果と一致することをテストで確かめています。

## リリース

版番号は [Semantic Versioning](https://semver.org/lang/ja/) に従い、変更は [`CHANGELOG.md`](./CHANGELOG.md) に書きためます。手順は [`AGENTS.md`](./AGENTS.md#リリース) にあります。

## サイトの URL（`SITE_URL`）

`src/config.ts` の `SITE_URL` は、共有テキストと `index.html` の `og:url` に使うサイトの URL です。

- 値はカスタムドメイン `https://norythia.tk3.biz` です（Firebase プロジェクト `norythia-2453c`）。環境 `production` の変数 `SITE_URL` にも同じ値を設定しています。
- 既定のドメイン `https://norythia-2453c.web.app` でも同じ内容が配信されます。
- 値を変えるときは、`index.html` の `og:url` も同じ値にします（テストで一致を確認します）。
- **デプロイのガード**: deploy ジョブは、`src/config.ts` に `export const SITE_URL = "<期待する URL>";` の行がなければ失敗します。期待する URL は、環境 `production` の変数 `SITE_URL` があればその値、なければ `https://<FIREBASE_PROJECT_ID>.web.app` です。プロジェクト ID のシークレットが空の場合や、期待する URL がパスを含むなど `https://<ホスト>` の形でない場合も失敗します。自分のものでないホストへのリンクが投稿されるのを防ぐためです。

### カスタムドメインに移す

2026-11-30 に、次の手順で `norythia.tk3.biz` に移しました。ドメインを変えるときも同じ手順です。

1. Firebase コンソールの Hosting で「カスタムドメインを追加」を選び、`norythia.tk3.biz` を登録します。
2. 表示された DNS レコードを `tk3.biz` の DNS に追加し、Firebase 側で証明書が発行されて「接続済み」になるまで待ちます（`https://norythia.tk3.biz` が開けることを確かめる）。
3. 環境 `production` に変数を設定します: `gh variable set SITE_URL --env production --repo istb16/norythia --body https://norythia.tk3.biz`
4. ブランチを切り、`src/config.ts` の `SITE_URL` と `index.html` の `og:url` を `https://norythia.tk3.biz` に変えて PR を作り、マージします。
   - 手順 3 と 4 の間に `main` へ push すると、ガードでデプロイが止まります（変数と `SITE_URL` が食い違うため）。続けて行ってください。
5. 移したあとも `https://norythia-2453c.web.app` は同じ内容を配信し続けます。

## デプロイの設定

デプロイは `.github/workflows/ci.yml` の `deploy` ジョブが行います。`verify`（型検査、Lint、テスト、ビルド）が成功し、`main` への push で、かつフォークでない場合だけ動きます。

1. Firebase プロジェクトを作り、Hosting を有効にします。`.firebaserc` はリポジトリに含めず、プロジェクト ID はシークレットで渡します。
2. Google Cloud でデプロイ用のサービスアカウントを作り、次の 3 つのロールだけを付けます。JSON キーを発行します。
   - **Firebase Hosting 管理者**（`roles/firebasehosting.admin`）: デプロイに必要
   - **API キー閲覧者**（`roles/serviceusage.apiKeysViewer`）: CLI でのデプロイに必要（`action-hosting-deploy` の `docs/service-account.md`）
   - **Service Usage ユーザー**（`roles/serviceusage.serviceUsageConsumer`）: Firebase CLI がプロジェクトを指定して API を呼ぶのに必要（`serviceusage.services.use`）。上の資料には載っていないが、付けないと「Caller does not have required permission to use project」の 403 でデプロイが失敗する
   - 同じ資料にある Firebase Authentication 管理者と Cloud Run 閲覧者は、プレビューチャネルや Cloud Run へのリライトを使わないので付けません。
3. GitHub のリポジトリ設定で、環境 `production` を作ります。
   - 必須のレビュー担当者を設定するか、デプロイできるブランチを `main` に限定して、環境を保護してください。設定しないまま最初のデプロイが走ると、環境は保護なしで作られます。
4. 環境 `production` に、次の 2 つのシークレットを登録します（リポジトリ全体のシークレットではなく、環境のシークレットにします）。

   | シークレット | 値 |
   |---|---|
   | `FIREBASE_PROJECT_ID` | Firebase のプロジェクト ID |
   | `FIREBASE_SERVICE_ACCOUNT` | 手順 2 のサービスアカウントの JSON キー（全文） |

5. `SITE_URL` と `og:url` がプロジェクトのホストと一致していることを確かめてから `main` に push します。

### 設定の状況

- 2026-11-30 に、環境 `production`（デプロイできるブランチは `main` だけ）と、2 つのシークレットを設定しました。
- それより前の `main` への push では、シークレットが未登録だったため `deploy` ジョブが失敗しています。`verify` ジョブはシークレットなしで成功します。

### アクションの固定

ワークフローのアクションは、リリースタグを `git ls-remote https://github.com/<owner>/<repo> refs/tags/<tag>` でコミット SHA に解決し、SHA で固定しています（注釈付きタグは `^{}` の SHA を使います）。対応は次のとおりです。

| アクション | タグ | コミット SHA |
|---|---|---|
| `actions/checkout` | `v7.0.1` | `3d3c42e5aac5ba805825da76410c181273ba90b1` |
| `actions/setup-node` | `v7.1.0` | `949feb2413d6458794dcd2491c4babbbce0c15c1` |
| `actions/upload-artifact` | `v7.0.2` | `cf430e030ddbb5b0abf93d22962f4752f3646cd9` |
| `actions/download-artifact` | `v8.0.2` | `9000827ccba6bdab643e8b6fd33ac0654aef8333` |
| `FirebaseExtended/action-hosting-deploy` | `v0.11.0` | `500ac625ca2dd40cbd15f7659af953801858032a` |

- この表は `ci.yml` の固定値と同じ内容です（2026-11-30 に `git ls-remote` で照合。5 つとも軽量タグで、`^{}` の行はありませんでした）。
- `firebase-tools` は、アクションの `firebaseToolsVersion` 入力で `15.37.0` に固定しています（このバージョンが npm に存在することは確認済み）。入力がアクションに存在しない場合は、devDependency として固定した `firebase-tools` による `npx firebase deploy --only hosting` に切り替えます。
- 以後の更新は Dependabot が行います。

## デプロイ後のヘッダー確認

`firebase.json` では、`**` にセキュリティヘッダーと `Cache-Control: no-cache` を、`/assets/**` に長期キャッシュだけを設定しています。後のエントリが `Cache-Control` を上書きするかは未確認なので、デプロイ後に確認してください。

```sh
curl -sI https://<プロジェクト ID>.web.app/result
curl -sI https://<プロジェクト ID>.web.app/assets/<ビルドで出力されたファイル名>
```

- `/result`: `Content-Security-Policy`、`X-Content-Type-Options`、`Referrer-Policy`、`Permissions-Policy`、`Strict-Transport-Security` と `Cache-Control: no-cache` が付いていること。
- `/assets/...`: `Cache-Control: public, max-age=31536000, immutable` になっていること。`no-cache` のままでも動作に問題はありませんが、読み込みが遅くなります。

## 正答の公開について

リポジトリとビルド結果は公開されるため、項目の正答は `public/data/` にそのまま含めており、難読化していません。秘匿できないものを隠しているように見せないためです。その代わり、項目の露出が大きいことを前提に、将来は較正済みの、より大きな項目バンクに移る計画です（[`docs/research-notes.md`](./docs/research-notes.md)）。

## プライバシー

- 回答と結果はブラウザの localStorage にだけ保存し、送信しません。途中の進捗は 24 時間、結果は 1 時間で期限切れになります。
- 期限切れの削除は、サイトを開いたときに行われます。
- ホスティング事業者は、IP アドレスを含む通常のアクセスログを受け取ります。

## ライセンス

- **コードと資料**: [MIT License](./LICENSE)。
- **OMIB 由来の問題データ**: [Open Matrices Item Bank（OMIB）](https://osf.io/4km79/)（Koch, Spinath, Greiff & Becker, 2022, *Journal of Intelligence* 10(3):41）の問題の構造とパラメータを元にしたデータは、OMIB と同じ **GPLv3** で提供します。OMIB の画像は使わず、絵は NORYTHIA の描画で作っています。
  - 対象のファイルは、取り込むときに `LICENSES/GPL-3.0.txt`（GPLv3 の全文）とあわせて置き、置き場所と出典をこの節に書きます（#12）。
  - アプリは問題データを JSON として実行時に読み込むだけなので、問題データとアプリのコードは別々の著作物として一緒に配布しています（GPLv3 でいう集積物）。そのためアプリのコードは MIT のままです。
- **名前とロゴ**: 「NORYTHIA」の名前とロゴ（`public/logo.svg`、`public/logo-mark.svg`、`public/favicon.svg`）は上のライセンスの対象外です。コードの再利用は自由ですが、この名前とロゴを使って、NORYTHIA 本体と誤解されるサービスを配布・公開することは許諾していません。
