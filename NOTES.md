# NOTES（実装中の判断記録）

指示書に書かれていない細部や、指示書と異なる判断をここに記録する。

## 指示書からの変更（ユーザー指示）
- アプリ名：「確定拠出年金管理」。manifest の `name` / `<title>` / apple-mobile-web-app-title に使用。`short_name` は暫定で「確定拠出年金」。メイン画面の大タイトルは指示書どおり「年金」。
- リポジトリ名：`401k_Management`。`VITE_BASE` の既定値は `/401k_Management/`。
- バンドルサイズ制限（200KB）は撤廃。最終ビルドのサイズだけ記録する。
- ダークモードのグラフ差の塗り：不透明度 18%（ライトは 12%）。`--fill-opacity`。
- 指示書への追加：最終書き出しから90日超でメインにバックアップ促進バナーを表示。

## 追加したデザイントークン（暫定）
- `--ahead-bg` / `--behind-bg`：緑・橙の12%（バッジ背景）
- `--overlay`：ライト 0.4 / ダーク 0.6
- `--delete`：ライト #D70015（#FF3B30 は白地で約3.6:1 のため不採用）/ ダーク #FF453A
- `--fill-opacity`：ライト 0.12 / ダーク 0.18

## レビュー反映（ステップ1〜2）
- 色（指示書の値から変更。ユーザー判断：指示書の「4.5:1」を優先）：ライト `--ahead` #248A3D → #1B7632、ライト `--behind` #C93400 → #BF3000。バッジ背景上でも 4.5:1 以上（`npm run contrast` で確認）。ダークは変更なし。
- 追加トークン：`--surface-2`、`--on-accent`（ダークの塗りボタンの文字は黒。白だと 2.97:1）、`--focus`。
- Dynamic Type：`font: -apple-system-body` の後の `font-size: 100%` を削除。rem の基準が iOS の文字サイズ設定で変わる前提。Hero 44px などの実寸は実機で確認する（実機確認事項）。
- `addSegment`：同じ開始月への置き換えは不可（過去固定の原則）。最後の区間の開始月より後のみ追加できる。`goalFromSegments` で `goal` を作る。
- スキーマ：未知のキーは取り除く（`.strict()` にしない）。2区間目以降の開始点は「記録がある月」かつ開始額＝その月の運用額。年は 1900〜2200 に制限。
- 目標月ちょうどの目標額は、浮動小数点誤差で差額の符号が反転しないよう目標額をそのまま返す。
- 外部URL検査（`npm run check:external`）の許可リスト：SVG 名前空間（w3.org）、React のエラーURL、Tailwind のライセンスコメント。いずれも通信しない文字列。
- Node は `.nvmrc`（24）で固定。CI は `deploy.yml` で `npm test` → `contrast` → `build` → 外部URL検査。

## TODO（後のステップ）
- ステップ4：`MotionConfig reducedMotion="user"` を適用。
- ステップ8：manifest リンク、`apple-touch-icon`（180px）、192/512 アイコン、`useRegisterSW` の更新トースト。`tsconfig` の types に `vite-plugin-pwa/client` を追加。
- 実機確認：Dynamic Type、`short_name` の表示、戻るスワイプ、キーボード時のシート。

## 環境
- Node.js は winget で LTS を導入（v26.13.1）。
