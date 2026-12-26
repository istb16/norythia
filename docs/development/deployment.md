# デプロイと運用

NORYTHIA のデプロイの設定、サイトの URL、ワークフローのアクションの固定、デプロイ後の確認をまとめます。開発のコマンドは [`guide.md`](./guide.md) にあります。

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
4. ブランチを切り、`src/config.ts` の `SITE_URL` と `index.html` の `og:url` を `https://norythia.tk3.biz` に変えて PR を作り、マージして、版を出します（デプロイはリリースの公開で動きます）。
   - 手順 3 のあと、手順 4 の変更を含まない版を公開すると、ガードでデプロイが止まります（変数と `SITE_URL` が食い違うため）。続けて行ってください。
5. 移したあとも `https://norythia-2453c.web.app` は同じ内容を配信し続けます。

## デプロイの設定

デプロイは `.github/workflows/ci.yml` の `deploy` ジョブが行います。`verify`（型検査、Lint、テスト、ビルド）が成功し、GitHub Release の公開（`release` の `published`）で、かつプレリリースでもフォークでもない場合だけ動き、リリースのタグのコミットをデプロイします（所有者の決定 2026-12-26。それまでは `main` への push でデプロイしていました）。`main` への push、タグの push、下書きの保存ではデプロイしません。版の出し方は [`AGENTS.md`](../../AGENTS.md#リリース) にあります。

1. Firebase プロジェクトを作り、Hosting を有効にします。`.firebaserc` はリポジトリに含めず、プロジェクト ID はシークレットで渡します。
2. Google Cloud でデプロイ用のサービスアカウントを作り、次の 3 つのロールだけを付けます。JSON キーを発行します。
   - **Firebase Hosting 管理者**（`roles/firebasehosting.admin`）: デプロイに必要
   - **API キー閲覧者**（`roles/serviceusage.apiKeysViewer`）: CLI でのデプロイに必要（`action-hosting-deploy` の `docs/service-account.md`）
   - **Service Usage ユーザー**（`roles/serviceusage.serviceUsageConsumer`）: Firebase CLI がプロジェクトを指定して API を呼ぶのに必要（`serviceusage.services.use`）。上の資料には載っていないが、付けないと「Caller does not have required permission to use project」の 403 でデプロイが失敗する
   - 同じ資料にある Firebase Authentication 管理者と Cloud Run 閲覧者は、プレビューチャネルや Cloud Run へのリライトを使わないので付けません。
3. GitHub のリポジトリ設定で、環境 `production` を作ります。
   - デプロイできるブランチとタグ（Deployment branches and tags）を、タグの規則 `v*` に限定して、環境を保護してください。リリースのワークフローはタグの ref で動くので、`main` だけを許可していると `deploy` ジョブは始まらずに失敗します。設定しないまま最初のデプロイが走ると、環境は保護なしで作られます。
4. 環境 `production` に、次の 2 つのシークレットを登録します（リポジトリ全体のシークレットではなく、環境のシークレットにします）。

   | シークレット | 値 |
   |---|---|
   | `FIREBASE_PROJECT_ID` | Firebase のプロジェクト ID |
   | `FIREBASE_SERVICE_ACCOUNT` | 手順 2 のサービスアカウントの JSON キー（全文） |

5. `SITE_URL` と `og:url` がプロジェクトのホストと一致していることを確かめてから、GitHub Release を公開します。

### 設定の状況

- 2026-11-30 に、環境 `production`（デプロイできるブランチは `main` だけ）と、2 つのシークレットを設定しました。
- 2026-12-26 に、デプロイのきっかけを GitHub Release の公開に変えました。この変更のあとの最初のリリースの前に、環境 `production` にタグの規則 `v*` を足す必要があります。
- それより前の `main` への push では、シークレットが未登録だったため `deploy` ジョブが失敗しています。`verify` ジョブはシークレットなしで成功します。

### アクションの固定

ワークフローのアクションは、リリースタグを `git ls-remote https://github.com/<owner>/<repo> refs/tags/<tag>` でコミット SHA に解決し、SHA で固定しています（注釈付きタグは `^{}` の SHA を使います）。対応は次のとおりです。

| アクション | タグ | コミット SHA |
|---|---|---|
| `actions/checkout` | `v7.0.1` | `3d3c42e5aac5ba805825da76410c181273ba90b1` |
| `actions/setup-node` | `v7.2.0` | `8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce` |
| `actions/upload-artifact` | `v7.0.2` | `cf430e030ddbb5b0abf93d22962f4752f3646cd9` |
| `actions/download-artifact` | `v8.0.2` | `9000827ccba6bdab643e8b6fd33ac0654aef8333` |
| `FirebaseExtended/action-hosting-deploy` | `v0.12.0` | `29553fc0f0df023a63adbadd02d89f8e4011932a` |

- この表は `ci.yml` の固定値と同じ内容です（2026-11-30 に `git ls-remote` で照合。`action-hosting-deploy` の `v0.12.0` は 2026-12-21 に照合し、注釈付きタグなので `^{}` の SHA を使っています。ほかの 4 つは軽量タグです）。一致は `tools/workflow.test.ts` で検査しています。
- `firebase-tools` は、アクションの `firebaseToolsVersion` 入力で `16.0.1` に固定しています（このバージョンが npm に存在することは確認済み）。入力がアクションに存在しない場合は、devDependency として固定した `firebase-tools` による `npx firebase deploy --only hosting` に切り替えます。
- 以後の更新は Dependabot が行います。

## リライト

`firebase.json` は `!/assets/**`（`/assets/` の下を除くすべてのパス）を `/index.html` にリライトします（#74）。リライトはファイルがないときだけ当たるので、ディープリンクと `/data/` の下のないファイルは `index.html` になり、`/assets/` の下のないファイル（サイトの更新で消えた古いチャンクなど）は 404 になります。アプリはこれを画面の読み込みの失敗として扱います。glob の読み方は `tools/hosting.test.ts` が minimatch で確かめていますが、Firebase 自身の読み方は次のデプロイ後の確認が正です。

## デプロイ後の確認（#74）

画面とカタログを必要になったときに読み込むようにしたので、デプロイのたびに本番のサイトで次を手で確かめます（CI には CSP を適用した確認はありません）。

1. 開発者ツールのコンソールを開いたまま、`/start`、`/symmetry-span/start`、`/mental-rotation/start`、`/symbol-coding/start` を直接開きます。どれも開始前の確認の画面が出て、CSP の違反と読み込めなかったチャンクがコンソールにないこと。
2. トップでヘッダーの言語を切り替え、表示が変わり、CSP の違反と読み込めなかったチャンクがないこと。
3. 次の `curl -sI` の結果を確かめ、PR か作業の記録に残します。

```sh
curl -sI https://norythia.tk3.biz/assets/missing.js
curl -sI https://norythia.tk3.biz/assets
curl -sI https://norythia.tk3.biz/.well-known/x
```

- `/assets/missing.js`: 状態が 404 であること。`Content-Security-Policy` と `X-Content-Type-Options` が付いていること。`Cache-Control` の値を記録します。
- `/assets`（末尾の `/` なし）と `/.well-known/x`: 状態とヘッダーを記録します（リライトされて `index.html` の 200 になる想定）。

**既知の制限**: `/assets/**` のヘッダーの規則はないファイルにも当たるので、ないチャンクの 404 に `Cache-Control: public, max-age=31536000, immutable` が付くことがあります。同じハッシュの名前がまた現れるとき（ロールバックのあとなど）だけ問題になり、リライトしていたときの `index.html` の応答も同じ条件でした。付いていたら、この制限として受け入れます（所有者の決定、2026-12-10）。キャッシュの期間を短くすると、すべての再訪が遅くなるためです。

## デプロイ後のヘッダー確認

`firebase.json` では、`**` にセキュリティヘッダーと `Cache-Control: no-cache` を、`/assets/**` に長期キャッシュだけを設定しています。後のエントリが `Cache-Control` を上書きするかは未確認なので、デプロイ後に確認してください。

```sh
curl -sI https://<プロジェクト ID>.web.app/result
curl -sI https://<プロジェクト ID>.web.app/assets/<ビルドで出力されたファイル名>
```

- `/result`: `Content-Security-Policy`、`X-Content-Type-Options`、`Referrer-Policy`、`Permissions-Policy`、`Strict-Transport-Security` と `Cache-Control: no-cache` が付いていること。
- `/assets/...`: `Cache-Control: public, max-age=31536000, immutable` になっていること。`no-cache` のままでも動作に問題はありませんが、読み込みが遅くなります。
