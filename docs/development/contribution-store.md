# 回答の保存先（#11）

同意した人の回答をためる Cloud Firestore の作り方と、運用の手順です。何を送り、何を送らないかは [実装設計](../design/implementation-design.md) の「回答の提供」にあります。

保存先は 2026-12-26 に作り、`src/config.ts` の `CONTRIBUTION_STORE` に設定しました。0.12.0 から、本番のサイトで、選んだ人の回答を集めます。`CONTRIBUTION_STORE` が `null` の間は、画面に何も出ず、何も送りません。

## 保存先を作る

サイトを配信している Firebase プロジェクト（`norythia-2453c`）に足します（所有者の希望 2026-12-26）。デプロイ用のサービスアカウントは [`deployment.md`](./deployment.md) の 3 つのロールだけなら回答を読めないので、ロールを足さないでください。

1. [Firestore の画面](https://console.firebase.google.com/project/norythia-2453c/firestore)で「データベースを作成」を押し、`(default)` の名前、Standard エディション、場所 `asia-northeast1`（東京）、本番環境モードで作ります。場所はあとから変えられません。同意の文は「東京」と書いているので、ほかの場所にするときは文も直します。
2. 「ルール」タブの中身を、`contribution-store/firestore.rules` の中身に置き換えて公開します。コマンドで入れるときは、`contribution-store/` で次を実行します。

   ```bash
   npx firebase-tools@16.0.1 deploy --only firestore:rules --project norythia-2453c
   ```

3. [プロジェクトの設定](https://console.firebase.google.com/project/norythia-2453c/settings/general)の「マイアプリ」で、ウェブアプリの `apiKey` を確かめます（なければウェブアプリを足します）。キーは Firebase のサービスだけに限られていることを確かめ、ウェブサイトの制限は付けません（送信のときに参照元を付けないため）。キーは秘密ではなく、守るのは規則です。
4. プロジェクトを開ける人を確かめ、2 段階認証を有効にします。
5. プランが Spark なら、無料枠を超えても保存が止まるだけで請求はありません。Blaze なら、超えた分が請求されるので、予算のアラートを付けます。

## 設定するときに変えるもの

別の保存先に移すときなど、設定を変えるときの手順です。同じ PR で変えます。どれかが残っていると、`tools/contribution/rules.test.ts` か文言の検査が落ちます。

1. `src/config.ts` の `CONTRIBUTION_STORE` に、プロジェクトの ID と API キーを入れます。カタログの文は自動で替わります。
2. `index.html` の 2 つの説明文、`README.md`、`README.ja.md` の、回答を送らないという文を、選んだ場合だけ送るという文に直します。
3. `AGENTS.md`、[実装設計](../design/implementation-design.md)、[ブランド設計](../design/brand-design.md)、[呼称の受け入れ基準](../design/iq-readiness.md)、[技術資料](../reference/technical-report.md) の、保存先と集め始めについての文を確かめます。
4. `CHANGELOG.md` に書きます。

デプロイは GitHub Release を公開したときに行われます。デプロイのあと、本番で一度だけ送り、コンソールで文書を確かめ、画面から消せることを確かめます。

## 規則を確かめる

規則か、送る文書の形（`src/core/contribution/document.ts`）を変えたら、エミュレーターで確かめます。Java が要ります。

```bash
cd contribution-store
npx firebase-tools@16.0.1 emulators:start --only firestore --project demo-contribution
```

別の端末で、リポジトリのルートから実行します。

```bash
node tools/contribution/rules-check.ts
```

正しい文書を足せること、二度目を拒否すること、形の違う文書、読むこと、一覧、書き換えを拒否すること、番号で消せることを確かめます。規則を変えたら、保存先にも入れ直します。先に規則、あとからサイトの順にします。

## 運用

- **件数を見る**: コンソールの使用量で、1 日の書き込みの数を見ます。だれでも形の合う文書を送れるので、不自然に増えた日の回答は分析から外し、外した日と理由を調査ノートに書きます。
- **期限で消す**: 受け取ってから 2 年を過ぎた文書を、毎月、所有者が消します。`month` の項目で選べます。自動の削除（TTL）は課金を有効にしないと使えません。消す作業は、最初の回答を受け取ってから 2 年たつまでに用意します。
- **取り出す**: 規則は読むことを許さないので、所有者の権限で取り出します。取り出したファイルはリポジトリに置かず、コミットしません。公開するのは集計した値だけです。
- **消したい人への対応**: 本人は番号で消せます。番号がないと、どの回答かは分かりません。
- **候補の問題**: 集め始めたら、その `candidateVersion` の問題を変えません。

## 止める

- すぐに止めるときは、規則の `allow create` を外して入れ直します。画面では「回答を送れませんでした」と示し、受検と結果はそのまま動きます。`allow delete` は残します。
- 続けて止めるときは、チェックを出さない版を出します。`CONTRIBUTION_STORE` を `null` に戻すと、送った回答を画面から消せなくなるので、保存先の回答をすべて消したあとにだけ戻します。
