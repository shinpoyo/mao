# 2026-12-11 古い公開の仕組みを消す

## 依頼
- 元リポジトリから公開失敗のメールが来た件で「あなたが状況を確認して」「やって」

## やったこと
- `.github/workflows/deploy-pages.yml` を消した。このゲームは shinpoyo.github.io（shinpoyo.com）から公開しているので、このリポジトリの GitHub Pages は使っていない
- 残っていると、プッシュのたびに「Pages が見つからない」で失敗し、メールが届いていた

## 確かめたこと
- サイト側の公開は shinpoyo.github.io の build-games.yml が行っていて、このファイルを消しても影響はない

## できなかったこと・残り
- これからこのゲームを直すときは、shinpoyo.github.io の `_games/<id>/` で作業する
