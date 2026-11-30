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

## コマンド

Node 24 以上が必要です。コマンドはすべてリポジトリのルートで実行します。

```sh
npm ci                # 依存関係のインストール
npm run dev           # 開発サーバー
npm run typecheck     # 型検査
npm run lint          # ESLint
npm test              # テスト（Vitest）
npm run build         # 本番ビルド（dist/）
npm run preview       # ビルド結果の確認
npm run gen:items     # public/data/ の項目ファイルを再生成
```

- `gen:items` で生成したファイルはコミットします。生成結果とコミット済みのファイルが一致することをテストで確認しています。

## デプロイ前に `SITE_URL` を変更する

`src/config.ts` の `SITE_URL` は、共有テキストと `index.html` の `og:url` に使うサイトの URL です。

- 初期値 `https://norythia.web.app` は、Firebase プロジェクトができるまでの仮の値です。
- 最初のデプロイの前に、実際のホスト `https://<プロジェクト ID>.web.app` に書き換えてください。`index.html` の `og:url` も同じ値にします（テストで一致を確認します）。
- **デプロイのガード**: deploy ジョブは、`src/config.ts` に `"https://${FIREBASE_PROJECT_ID}.web.app"` が含まれていない場合に失敗します。シークレットが空の場合も失敗します。自分のものでないホストへのリンクが投稿されるのを防ぐためです。

## デプロイの設定

デプロイは `.github/workflows/ci.yml` の `deploy` ジョブが行います。`verify`（型検査、Lint、テスト、ビルド）が成功し、`main` への push で、かつフォークでない場合だけ動きます。

1. Firebase プロジェクトを作り、Hosting を有効にします。`.firebaserc` はリポジトリに含めず、プロジェクト ID はシークレットで渡します。
2. Google Cloud でデプロイ用のサービスアカウントを作り、**Firebase Hosting 管理者（Firebase Hosting Admin）のロールだけ**を付けます。JSON キーを発行します。
3. GitHub のリポジトリ設定で、環境 `production` を作ります。
   - 必須のレビュー担当者を設定するか、デプロイできるブランチを `main` に限定して、環境を保護してください。設定しないまま最初のデプロイが走ると、環境は保護なしで作られます。
4. 環境 `production` に、次の 2 つのシークレットを登録します（リポジトリ全体のシークレットではなく、環境のシークレットにします）。

   | シークレット | 値 |
   |---|---|
   | `FIREBASE_PROJECT_ID` | Firebase のプロジェクト ID |
   | `FIREBASE_SERVICE_ACCOUNT` | 手順 2 のサービスアカウントの JSON キー（全文） |

5. `SITE_URL` と `og:url` を実際のホストに書き換えてから `main` に push します。

### 初回の push について

最初に `main` へ push した時点では、上の 2 つのシークレットが未登録で、`SITE_URL` も仮の値のままなので、`deploy` ジョブは失敗します。これは想定どおりの動きです。設定を終えてから再実行してください。`verify` ジョブはシークレットなしで成功します。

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

未定です。ライセンスを決めるまで、このリポジトリのコード、課題、資料の利用は許諾していません。
