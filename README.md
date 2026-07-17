# Alexa Photo Icon Cropper

[English](#english) | [日本語](#日本語)

**Live site / 公開サイト:** https://hide-g.github.io/alexa-photo-icon-cropper/

## English

A browser-based tool for cropping photos into circular Alexa skill icons. Position the subject with drag, zoom, and rotation controls, then export both required image sizes at once.

### Features

- Import PNG, JPEG, or WebP images up to 30 MB
- Preview the circular crop while dragging, zooming, and rotating
- Choose a background color for uncovered areas
- Preview and download `icon_512.png` and `icon_108.png`
- Download both PNG files together as a ZIP archive
- Warn when the source image is smaller than 512 px
- Responsive mouse, touch, and keyboard controls
- Process images entirely in the browser without uploading them to a server

### Use

1. Open the [live site](https://hide-g.github.io/alexa-photo-icon-cropper/).
2. Drop a photo or select one from your device.
3. Adjust its position, zoom, rotation, and background color.
4. Review both previews and download the PNG files individually or as a ZIP.

### Local development

```bash
npm ci
npm run dev
```

Create a production build with `npm run build`. The output is written to `dist/`.

### Deployment

Before the first deployment, select **GitHub Actions** as the source under **Settings → Pages**. Pushes to `main` are then built and deployed by `.github/workflows/deploy-pages.yml`. Pull requests run the same production build without deploying it.

### Privacy and disclaimer

Selected images remain on your device and are processed with browser APIs. This is an independent utility and is not an official Amazon or Alexa service.


## 日本語

写真を円形のAlexaスキルアイコンへ切り抜くブラウザツールです。ドラッグ、拡大、回転で被写体を配置し、必要な2種類のサイズをまとめて出力できます。

### 機能

- 最大30 MBのPNG、JPEG、WebP画像を読み込み
- ドラッグ、拡大、回転を円形プレビューへ即時反映
- 画像が足りない部分の背景色を選択
- `icon_512.png` と `icon_108.png` をプレビューして個別保存
- 2枚のPNGをZIPで一括保存
- 元画像が512 px未満の場合に警告
- マウス、タッチ、キーボードに対応したレスポンシブUI
- 画像をサーバーへ送信せず、すべてブラウザ内で処理

### 使い方

1. [公開サイト](https://hide-g.github.io/alexa-photo-icon-cropper/)を開きます。
2. 写真をドロップするか、端末から選択します。
3. 位置、拡大率、回転、背景色を調整します。
4. 2種類のプレビューを確認し、PNGを個別またはZIPで保存します。

### ローカル開発

```bash
npm ci
npm run dev
```

`npm run build`で本番ビルドを作成します。生成物は`dist/`へ出力されます。

### デプロイ

初回デプロイ前に、**Settings → Pages**の公開元（Source）として**GitHub Actions**を選択してください。その後、`main`へのpushを契機に`.github/workflows/deploy-pages.yml`がビルドし、GitHub Pagesへデプロイします。Pull Requestでは同じ本番ビルドを実行しますが、公開は行いません。

### プライバシーと免責事項

選択した画像は端末内にとどまり、ブラウザAPIで処理されます。本ツールは独立したユーティリティであり、AmazonまたはAlexaの公式サービスではありません。
