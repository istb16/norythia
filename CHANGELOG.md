# Changelog

このプロジェクトの主な変更をここに記録します。

形式は [Keep a Changelog](https://keepachangelog.com/ja/1.1.0/) に、版番号は [Semantic Versioning](https://semver.org/lang/ja/) に従います。1.0.0 までは、マイナー版で互換性のない変更（データファイルの形式や保存データのキーの変更など）を含むことがあります。

## [Unreleased]

### Added

- 流動性推理（Gf）を測る、完全クライアントサイドの SPA（React + TypeScript + Vite、Firebase Hosting）。
  - 規則から生成した独自の図形行列課題（本番 24 問、練習 2 問）。パラメータは暫定値。
  - 2PL 項目反応理論による適応型の出題と EAP 推定。結果は「NORYTHIA Gf θ（暫定）」と約 95% の区間、暫定の 5 段階で示し、IQ・百分位は出さない。
  - トップ、測定について、受検前の確認、練習、本番、完了、結果、結果の詳細、プライバシー、参照資料と測定方法の各画面。
  - X への投稿リンク、localStorage による中断・再開（途中 24 時間、結果 1 時間で削除）と保存データの削除。
  - 日本語 / 英語、ダークモード、キーボード操作。
- 設計資料（`docs/`）: ブランド設計、実装設計、調査ノート。
- CI（型チェック、Lint、単体テスト、実ブラウザテスト、ビルド）と、`main` への push での Firebase Hosting へのデプロイ。
