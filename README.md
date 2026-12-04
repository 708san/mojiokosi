# mojiokosi — Whisper Local Studio

M2 Macを主対象とした、ブラウザ内で動く日本語音声文字起こしアプリ。WebGPU（GPU計算）またはWebAssembly（CPU計算）でWhisperを実行します。

## 使い方
GitHub Pages: https://708san.github.io/mojiokosi/ （Pages公開設定後に利用可能）

1. MP3/WAV/M4Aなどの音声を選択（複数可）。ZIPは先に解凍。
2. モデルと実行方式を選択し、文字起こしを開始。
3. 時刻付きの結果を編集・コピー・TXT保存。

**注意**: 初回のモデル取得にはネット接続が必要です。音声そのものをアップロードするサーバーは設けません。長時間MP4直接入力・途中再開・精度保証は未実装です。約2時間46分の講義は、当面5〜10分程度に音声を分割して投入してください。

## 開発
```sh
npm ci
npm test
npm run build
npm run dev
```
開発体制と評価条件は [AGENTS.md](AGENTS.md) および [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)。Forge参照版: `3fdc107c60e1c8d13c00f446cd26349b4a260824` (v0.18.0-preview.13)。Forgeを継続的に取得しなくても本リポジトリ単独で開発できます。

## 公開
GitHub Settings → Pages → Build and deployment → GitHub Actions に切り替えてください。mainへのpushでCIとPagesジョブが動きます。公開URLは設定とジョブ成功後に有効になります。
