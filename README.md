# mojiokosi — Whisper Local Studio

M2 Macを主対象とした、ブラウザ内で動く日本語音声文字起こしアプリ。WebGPU（GPU計算）またはWebAssembly（CPU計算）でWhisperを実行します。

## 使い方
GitHub Pages: https://708san.github.io/mojiokosi/ （Pages公開設定後に利用可能）

1. マイクで録音するか、MP3/WAV/M4A/MP4などのファイルを選択（複数可）。ZIPは先に解凍。
2. 既定の「自動（安定性と精度の両立）」で端末能力とモデルの読み込み成否をもとに候補を選択。「自動（高精度優先）」なら大容量large-v3-turboも試します。必要ならtiny/base/small/turboとGPU/CPUを手動指定。文字起こしを開始。
3. 時刻付きの結果を編集・コピー・TXT保存。

**注意**: マイク録音はHTTPSの公開URLでブラウザの許可が必要です。初回のモデル取得にはネット接続が必要です。音声そのものをアップロードするサーバーは設けません。長時間MP4直接入力・途中再開・精度保証は未実装です。約2時間46分の講義は、当面5〜10分程度に音声を分割して投入してください。

## 開発
```sh
npm ci
npm test
npm run build
npm run dev
```
開発体制と評価条件は [AGENTS.md](AGENTS.md) および [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)。Forge参照版: `3fdc107c60e1c8d13c00f446cd26349b4a260824` (v0.18.0-preview.13)。Forgeを継続的に取得しなくても本リポジトリ単独で開発できます。

## 公開
GitHub Settings → Pages → Build and deployment → SourceをGitHub Actionsに切り替えてください。Actions側からの自動初期化も試みますが、権限によっては管理者による手動選択が必要です。mainへのpushでCIとPagesジョブが動きます。公開URLは設定とジョブ成功後に有効になります。

## モデル自動選択の限界
WebGPU利用可能性、公開されるメモリ容量（対応ブラウザのみ）、GPUバッファ上限からlarge-v3-turbo/small/base/tinyの順を調整し、読み込みに失敗した場合は軽量モデル/CPUに切り替えます。多くのブラウザでは実際のメモリ容量を正確には取得できず、既定の自動モードは慎重にsmall以下を選ぶ場合があります。高精度優先モードはモデル読み込みやブラウザの強制終了リスクが高まります。精度を測定して最適モデルを実証する機能ではありません。Safari等でメモリ情報が取得できない場合は推定値を使用しません。長時間の文字起こしではメモリ使用量と音声の欠落に注意してください。
