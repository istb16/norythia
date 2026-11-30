# reference — 参照資料と外部データ

設計の**根拠になる外部の資料**を置きます。論文の調査、外部のデータ、較正の計画などです。

| 資料 | 内容 |
|---|---|
| [`research-notes.md`](./research-notes.md) | 確立した知見、仮説、開発上の提案。参照資料の内容に触れるのはこの資料だけ |
| [`datasets/`](./datasets/README.md) | 外部データの保管庫。データごとに `ds-<番号>/` に分け、`NOTICE.md` を添える |

- サイトの `/sources`（`src/core/sources/sources.ts`）に載せる書誌情報は、ここで一次情報を確かめてから載せます。
- `datasets/ds-*/` のファイルは取得したときのバイト列のまま保ちます（`.gitattributes`）。決まりは [`datasets/README.md`](./datasets/README.md)。
- 外部データは元のライセンスのままで、文言ルールのテストの対象外です。
