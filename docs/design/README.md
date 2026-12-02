# design — 設計

NORYTHIA が**何であるか**を決める資料を置きます。サービスの振る舞い、見た目、文言を変えるときは、ここの資料を先に読み、変更と同じ commit で直します。

| 資料 | 内容 |
|---|---|
| [`brand-design.md`](./brand-design.md) | コンセプト、ロゴ、配色、書体、コピー、トーン、文言ルール（「文言チェック」） |
| [`iq-readiness.md`](./iq-readiness.md) | 呼称の受け入れ基準。当面の目標、標準化の基準、解禁までの二つの道筋 |
| [`administration-conditions.md`](./administration-conditions.md) | 監督のない受検の実施条件。受検前の確認、回答のパターンと再受検の規則、完了日の記録、端末の違いを調べられない理由、限界、国際的な指針との対応 |
| [`implementation-design.md`](./implementation-design.md) | 構成、画面遷移、データスキーマ、測定仕様、プライバシーとセキュリティ、共有、アクセシビリティ、テスト計画、ロードマップ |

- ここに置くのは、仕様・方針・決まりごとです。作業の手順は [`../development/`](../development/README.md)、外部の根拠は [`../reference/`](../reference/README.md) に置きます。
- 配色や文言、測定の数値の正はコードとデータ（`src/styles/tokens.css`、`src/i18n/messages/`、`public/data/`）です。資料はそれに合わせます。
