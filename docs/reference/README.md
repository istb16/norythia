# reference — 参照資料と外部データ

設計の**根拠になる資料**を置きます。論文の調査、外部のデータ、較正の計画、それらにもとづく自前の検証のまとめ（技術資料）などです。

| 資料 | 内容 |
|---|---|
| [`research-notes.md`](./research-notes.md) | 確立した知見、仮説、開発上の提案。参照資料の内容に触れるのはこの資料だけ |
| [`technical-report.md`](./technical-report.md) | 技術資料（中間版）。呼称の受け入れ基準の各行を、今ある証拠で判定したもの。NORYTHIA が自分で計算した値だけを載せ、資料やデータの中身は調査ノートへのリンクで示す |
| [`datasets/`](./datasets/README.md) | 外部データの保管庫。データごとに `ds-<番号>/` に分け、`NOTICE.md` を添える |

- サイトの `/sources`（`src/core/sources/sources.ts`）に載せる書誌情報は、ここで一次情報を確かめてから載せます。
- `datasets/ds-*/` のファイルは取得したときのバイト列のまま保ちます（`.gitattributes`）。決まりは [`datasets/README.md`](./datasets/README.md)。
- 外部データは元のライセンスのままで、文言ルールのテストの対象外です。
