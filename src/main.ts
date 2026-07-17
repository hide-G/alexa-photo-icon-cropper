import JSZip from 'jszip';
import './styles.css';

const EDITOR_SIZE = 720;
const CROP_DIAMETER = 640;
const MAX_FILE_SIZE = 30 * 1024 * 1024;
const ACCEPTED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

type SourceImage = {
  element: CanvasImageSource;
  width: number;
  height: number;
  name: string;
  dispose?: () => void;
};

type StatusTone = 'info' | 'error' | 'success';
type Language = 'ja' | 'en';
type TranslationParams = Record<string, string | number>;

const LANGUAGE_STORAGE_KEY = 'alexa-photo-icon-cropper-language';

const japaneseTranslations = {
  privacyBadge: '画像は端末内だけで処理',
  languageToggle: 'English',
  languageToggleAria: '表示言語を英語に切り替える',
  pageTitle: '写真から、公開用アイコンをすぐ作成。',
  introCopy:
    '見せたい場所を円に合わせるだけで、Alexaスキル公開用の512px・108px PNGをまとめて生成します。',
  workspaceLabel: 'アイコン編集',
  uploadDrop: '画像をドロップ',
  uploadSelect: 'またはクリックして選択',
  uploadFormats: 'PNG・JPEG・WebP（最大30MB）',
  editorTitle: '円の中に写真を配置',
  replaceImage: '画像を変更',
  editorCanvasLabel: '画像編集エリア。ドラッグまたは矢印キーで写真を移動できます。',
  dragHint: 'ドラッグして位置を調整',
  controlsLegend: '画像調整',
  zoom: '拡大',
  rotation: '回転',
  backgroundColor: '余白色',
  resetPosition: '位置をリセット',
  outputTitle: '仕上がりを確認',
  largePreviewLabel: '512ピクセル版プレビュー',
  downloadLargeLabel: '512ピクセルPNGを保存',
  smallPreviewLabel: '108ピクセル実寸プレビュー',
  smallSize: '108 × 108 px・実寸',
  downloadSmallLabel: '108ピクセルPNGを保存',
  qualityStandard: '108px版で文字や被写体が見えるか確認してください。',
  qualityLow:
    '元画像の一辺が512px未満です。Large iconがぼやける可能性があります。',
  downloadAll: '2サイズをZIPで保存',
  generatingPng: 'PNGを生成中…',
  privacyTitle: '写真を外部へ送信しません',
  privacyCopy:
    '切り抜きとPNG生成は、すべてこのブラウザ内で完結します。選択した画像がサーバーへアップロードされることはありません。',
  disclaimer: 'AmazonおよびAlexaの公式サービスではありません。',
  invalidFormat: 'PNG・JPEG・WebP形式の画像を選択してください。',
  fileTooLarge: '画像サイズが30MBを超えています。より小さい画像を選択してください。',
  loadingImage: '画像を読み込んでいます…',
  imageLoaded: '画像を読み込みました。円の中で位置を調整してください。',
  imageLoadFailed: '画像を読み込めませんでした。別のファイルをお試しください。',
  iconSaved: '{fileName} を保存しました。',
  pngFailed: 'PNGの生成に失敗しました。',
  zipSaved: '2サイズのPNGをZIPで保存しました。',
  zipFailed: 'ZIPの生成に失敗しました。',
} as const;

type TranslationKey = keyof typeof japaneseTranslations;

const translations: Record<Language, Record<TranslationKey, string>> = {
  ja: japaneseTranslations,
  en: {
    privacyBadge: 'Processed only on this device',
    languageToggle: '日本語',
    languageToggleAria: 'Switch the display language to Japanese',
    pageTitle: 'Create publish-ready icons from your photos.',
    introCopy:
      'Position your photo inside the circle to generate 512px and 108px PNG icons for publishing your Alexa skill.',
    workspaceLabel: 'Icon editor',
    uploadDrop: 'Drop an image here',
    uploadSelect: 'or click to choose a file',
    uploadFormats: 'PNG, JPEG, or WebP (up to 30 MB)',
    editorTitle: 'Position your photo inside the circle',
    replaceImage: 'Change image',
    editorCanvasLabel:
      'Image editing area. Drag the photo or use the arrow keys to reposition it.',
    dragHint: 'Drag to reposition',
    controlsLegend: 'Image adjustments',
    zoom: 'Zoom',
    rotation: 'Rotate',
    backgroundColor: 'Fill color',
    resetPosition: 'Reset position',
    outputTitle: 'Preview the result',
    largePreviewLabel: '512-pixel preview',
    downloadLargeLabel: 'Save the 512-pixel PNG',
    smallPreviewLabel: '108-pixel actual-size preview',
    smallSize: '108 × 108 px · actual size',
    downloadSmallLabel: 'Save the 108-pixel PNG',
    qualityStandard: 'Check that text and the subject remain clear in the 108px version.',
    qualityLow:
      'One side of the source image is under 512px. The large icon may appear blurry.',
    downloadAll: 'Save both sizes as ZIP',
    generatingPng: 'Generating PNGs…',
    privacyTitle: 'Your photos never leave this device',
    privacyCopy:
      'Cropping and PNG generation happen entirely in your browser. Your selected image is never uploaded to a server.',
    disclaimer: 'This is not an official Amazon or Alexa service.',
    invalidFormat: 'Choose a PNG, JPEG, or WebP image.',
    fileTooLarge: 'The image is larger than 30 MB. Choose a smaller image.',
    loadingImage: 'Loading image…',
    imageLoaded: 'Image loaded. Adjust its position inside the circle.',
    imageLoadFailed: 'The image could not be loaded. Try a different file.',
    iconSaved: 'Saved {fileName}.',
    pngFailed: 'Could not generate the PNG.',
    zipSaved: 'Saved both PNG sizes in a ZIP file.',
    zipFailed: 'Could not generate the ZIP file.',
  },
};

const getInitialLanguage = (): Language => {
  try {
    return localStorage.getItem(LANGUAGE_STORAGE_KEY) === 'en' ? 'en' : 'ja';
  } catch {
    return 'ja';
  }
};

let currentLanguage = getInitialLanguage();

const translate = (key: TranslationKey, params: TranslationParams = {}): string =>
  Object.entries(params).reduce(
    (message, [name, value]) => message.replaceAll(`{${name}}`, String(value)),
    translations[currentLanguage][key],
  );

const app = document.querySelector<HTMLDivElement>('#app');

if (!app) {
  throw new Error('Application root was not found.');
}

app.innerHTML = `
  <header class="site-header">
    <div class="header-inner">
      <a class="brand" href="./" aria-label="Alexa Photo Icon Cropper">
        <span class="brand-mark" aria-hidden="true"><span></span></span>
        <span>Alexa Photo Icon Cropper</span>
      </a>
      <div class="header-actions">
        <span class="privacy-badge">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 4.5 5.2v5.6c0 4.8 3.1 9.2 7.5 10.7 4.4-1.5 7.5-5.9 7.5-10.7V5.2L12 2Zm0 4.1a2.7 2.7 0 0 1 2.7 2.7v1h.7v5.8H8.6V9.8h.7v-1A2.7 2.7 0 0 1 12 6.1Zm0 1.6c-.6 0-1.1.5-1.1 1.1v1h2.2v-1c0-.6-.5-1.1-1.1-1.1Z"/></svg>
          <span data-i18n="privacyBadge">画像は端末内だけで処理</span>
        </span>
        <button
          class="language-toggle"
          id="languageToggle"
          type="button"
          data-i18n-aria-label="languageToggleAria"
          aria-label="表示言語を英語に切り替える"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm6.9 6h-3a15.7 15.7 0 0 0-1.4-3.4A8.1 8.1 0 0 1 18.9 8ZM12 4c.8 1 1.5 2.3 1.9 4h-3.8c.4-1.7 1.1-3 1.9-4ZM4.3 14a8 8 0 0 1 0-4h3.4a16.9 16.9 0 0 0 0 4H4.3Zm.8 2h3a15.7 15.7 0 0 0 1.4 3.4A8.1 8.1 0 0 1 5.1 16Zm3-8h-3a8.1 8.1 0 0 1 4.4-3.4A15.7 15.7 0 0 0 8.1 8Zm3.9 12c-.8-1-1.5-2.3-1.9-4h3.8c-.4 1.7-1.1 3-1.9 4Zm2.3-6H9.7a14.7 14.7 0 0 1 0-4h4.6a14.7 14.7 0 0 1 0 4Zm.2 5.4a15.7 15.7 0 0 0 1.4-3.4h3a8.1 8.1 0 0 1-4.4 3.4Zm1.8-5.4a16.9 16.9 0 0 0 0-4h3.4a8 8 0 0 1 0 4h-3.4Z"/></svg>
          <span data-i18n="languageToggle">English</span>
        </button>
      </div>
    </div>
  </header>

  <main class="app-shell">
    <section class="intro" aria-labelledby="page-title">
      <p class="eyebrow">ALEXA SKILL ASSET TOOL</p>
      <h1 id="page-title" data-i18n="pageTitle">写真から、公開用アイコンをすぐ作成。</h1>
      <p class="intro-copy" data-i18n="introCopy">見せたい場所を円に合わせるだけで、Alexaスキル公開用の512px・108px PNGをまとめて生成します。</p>
    </section>

    <section class="workspace" data-i18n-aria-label="workspaceLabel" aria-label="アイコン編集">
      <div class="editor-column">
        <div class="card upload-card" id="uploadCard">
          <input id="fileInput" type="file" accept="image/png,image/jpeg,image/webp" hidden />
          <label class="drop-zone" id="dropZone" for="fileInput">
            <span class="upload-icon" aria-hidden="true">
              <svg viewBox="0 0 32 32"><path d="M16 3a8 8 0 0 0-7.8 6.3A6.5 6.5 0 0 0 8.5 22H13v-2H8.5a4.5 4.5 0 1 1 .8-8.9l1 .2.1-1A6 6 0 0 1 22 8.1l.5.9 1-.3a5.5 5.5 0 0 1 1.2 10.8l.4 2A7.5 7.5 0 0 0 23.4 6.7 8 8 0 0 0 16 3Zm0 9-5 5h4v9h2v-9h4l-5-5Z"/></svg>
            </span>
            <strong data-i18n="uploadDrop">画像をドロップ</strong>
            <span data-i18n="uploadSelect">またはクリックして選択</span>
            <small data-i18n="uploadFormats">PNG・JPEG・WebP（最大30MB）</small>
          </label>
        </div>

        <div class="card editor-card is-hidden" id="editorCard">
          <div class="card-heading">
            <div>
              <p class="step-label">STEP 1</p>
              <h2 data-i18n="editorTitle">円の中に写真を配置</h2>
            </div>
            <button class="text-button" id="replaceButton" type="button" data-i18n="replaceImage">画像を変更</button>
          </div>

          <div class="editor-frame">
            <canvas
              id="editorCanvas"
              width="${EDITOR_SIZE}"
              height="${EDITOR_SIZE}"
              tabindex="0"
              data-i18n-aria-label="editorCanvasLabel"
              aria-label="画像編集エリア。ドラッグまたは矢印キーで写真を移動できます。"
            ></canvas>
            <span class="drag-hint" aria-hidden="true" data-i18n="dragHint">ドラッグして位置を調整</span>
          </div>

          <fieldset class="controls" id="controls" disabled>
            <legend class="sr-only" data-i18n="controlsLegend">画像調整</legend>
            <label class="control-row" for="zoomInput">
              <span data-i18n="zoom">拡大</span>
              <input id="zoomInput" type="range" min="1" max="3" step="0.01" value="1" />
              <output id="zoomOutput" for="zoomInput">100%</output>
            </label>
            <label class="control-row" for="rotationInput">
              <span data-i18n="rotation">回転</span>
              <input id="rotationInput" type="range" min="-180" max="180" step="1" value="0" />
              <output id="rotationOutput" for="rotationInput">0\u00B0</output>
            </label>
            <div class="control-actions">
              <label class="color-control" for="backgroundInput">
                <span data-i18n="backgroundColor">余白色</span>
                <input id="backgroundInput" type="color" value="#ffffff" />
              </label>
              <button class="secondary-button" id="resetButton" type="button" data-i18n="resetPosition">位置をリセット</button>
            </div>
          </fieldset>

          <div class="file-summary" id="fileSummary"></div>
        </div>
      </div>

      <aside class="card output-card" aria-labelledby="output-title">
        <div class="card-heading">
          <div>
            <p class="step-label">STEP 2</p>
            <h2 id="output-title" data-i18n="outputTitle">仕上がりを確認</h2>
          </div>
        </div>

        <div class="preview-list">
          <section class="preview-item preview-large">
            <div class="preview-surface">
              <canvas id="largePreview" width="512" height="512" data-i18n-aria-label="largePreviewLabel" aria-label="512ピクセル版プレビュー"></canvas>
              <span class="empty-preview" aria-hidden="true">512</span>
            </div>
            <div class="preview-meta">
              <div><strong>Large icon</strong><span>512 \u00D7 512 px</span></div>
              <button class="icon-button" id="downloadLargeButton" type="button" disabled data-i18n-aria-label="downloadLargeLabel" aria-label="512ピクセルPNGを保存">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 3h2v10.2l3.6-3.6 1.4 1.4-6 6-6-6 1.4-1.4 3.6 3.6V3ZM5 19h14v2H5v-2Z"/></svg>
              </button>
            </div>
          </section>

          <section class="preview-item preview-small">
            <div class="preview-surface small-surface">
              <canvas id="smallPreview" width="108" height="108" data-i18n-aria-label="smallPreviewLabel" aria-label="108ピクセル実寸プレビュー"></canvas>
              <span class="empty-preview" aria-hidden="true">108</span>
            </div>
            <div class="preview-meta">
              <div><strong>Small icon</strong><span data-i18n="smallSize">108 \u00D7 108 px\u30FB実寸</span></div>
              <button class="icon-button" id="downloadSmallButton" type="button" disabled data-i18n-aria-label="downloadSmallLabel" aria-label="108ピクセルPNGを保存">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 3h2v10.2l3.6-3.6 1.4 1.4-6 6-6-6 1.4-1.4 3.6 3.6V3ZM5 19h14v2H5v-2Z"/></svg>
              </button>
            </div>
          </section>
        </div>

        <div class="quality-note" id="qualityNote">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 7h2v2h-2V7Zm0 4h2v6h-2v-6Zm1-9a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16Z"/></svg>
          <span id="qualityNoteText" data-i18n="qualityStandard">108px版で文字や被写体が見えるか確認してください。</span>
        </div>

        <button class="primary-button" id="downloadAllButton" type="button" disabled>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 3h2v10.2l3.6-3.6 1.4 1.4-6 6-6-6 1.4-1.4 3.6 3.6V3ZM5 19h14v2H5v-2Z"/></svg>
          <span id="downloadAllLabel" data-i18n="downloadAll">2サイズをZIPで保存</span>
        </button>
        <p class="output-detail">icon_512.png・icon_108.png</p>
      </aside>
    </section>

    <div class="status-message" id="statusMessage" role="status" aria-live="polite"></div>

    <section class="how-it-works" aria-labelledby="how-title">
      <div>
        <p class="eyebrow">PRIVATE BY DESIGN</p>
        <h2 id="how-title" data-i18n="privacyTitle">写真を外部へ送信しません</h2>
      </div>
      <p data-i18n="privacyCopy">切り抜きとPNG生成は、すべてこのブラウザ内で完結します。選択した画像がサーバーへアップロードされることはありません。</p>
    </section>
  </main>

  <footer>
    <p>Alexa Photo Icon Cropper</p>
    <p data-i18n="disclaimer">AmazonおよびAlexaの公式サービスではありません。</p>
    <p class="author-credit">
      <a href="https://x.com/nagata_hideyuki" target="_blank" rel="noopener noreferrer">
        長田英幸 (Hideyuki Nagata) / AWS Community Builder - AI Engineering
      </a>
    </p>
  </footer>
`;

const getElement = <T extends HTMLElement>(selector: string): T => {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Required element not found: ${selector}`);
  return element;
};

const fileInput = getElement<HTMLInputElement>('#fileInput');
const languageToggle = getElement<HTMLButtonElement>('#languageToggle');
const uploadCard = getElement<HTMLDivElement>('#uploadCard');
const dropZone = getElement<HTMLLabelElement>('#dropZone');
const editorCard = getElement<HTMLDivElement>('#editorCard');
const editorCanvas = getElement<HTMLCanvasElement>('#editorCanvas');
const editorContext = editorCanvas.getContext('2d');
const controls = getElement<HTMLFieldSetElement>('#controls');
const zoomInput = getElement<HTMLInputElement>('#zoomInput');
const zoomOutput = getElement<HTMLOutputElement>('#zoomOutput');
const rotationInput = getElement<HTMLInputElement>('#rotationInput');
const rotationOutput = getElement<HTMLOutputElement>('#rotationOutput');
const backgroundInput = getElement<HTMLInputElement>('#backgroundInput');
const replaceButton = getElement<HTMLButtonElement>('#replaceButton');
const resetButton = getElement<HTMLButtonElement>('#resetButton');
const fileSummary = getElement<HTMLDivElement>('#fileSummary');
const largePreview = getElement<HTMLCanvasElement>('#largePreview');
const smallPreview = getElement<HTMLCanvasElement>('#smallPreview');
const downloadLargeButton = getElement<HTMLButtonElement>('#downloadLargeButton');
const downloadSmallButton = getElement<HTMLButtonElement>('#downloadSmallButton');
const downloadAllButton = getElement<HTMLButtonElement>('#downloadAllButton');
const downloadAllLabel = getElement<HTMLSpanElement>('#downloadAllLabel');
const qualityNote = getElement<HTMLDivElement>('#qualityNote');
const qualityNoteText = getElement<HTMLSpanElement>('#qualityNoteText');
const statusMessage = getElement<HTMLDivElement>('#statusMessage');

if (!editorContext) throw new Error('Canvas is not supported by this browser.');

let sourceImage: SourceImage | null = null;
let zoom = 1;
let rotation = 0;
let offsetX = 0;
let offsetY = 0;
let backgroundColor = '#ffffff';
let activePointerId: number | null = null;
let lastPointerPosition = { x: 0, y: 0 };
let statusTimer: number | undefined;
let isGeneratingArchive = false;
let currentStatus: {
  key: TranslationKey;
  tone: StatusTone;
  params: TranslationParams;
} | null = null;

const updateQualityNote = (): void => {
  const isLowResolution = Boolean(
    sourceImage && (sourceImage.width < 512 || sourceImage.height < 512),
  );
  qualityNote.classList.toggle('is-warning', isLowResolution);
  qualityNoteText.textContent = translate(isLowResolution ? 'qualityLow' : 'qualityStandard');
};

const updateDownloadAllLabel = (): void => {
  downloadAllLabel.textContent = translate(isGeneratingArchive ? 'generatingPng' : 'downloadAll');
};

const applyTranslations = (): void => {
  document.documentElement.lang = currentLanguage;

  document.querySelectorAll<HTMLElement>('[data-i18n]').forEach((element) => {
    const key = element.dataset.i18n as TranslationKey;
    element.textContent = translate(key);
  });

  document.querySelectorAll<HTMLElement>('[data-i18n-aria-label]').forEach((element) => {
    const key = element.dataset.i18nAriaLabel as TranslationKey;
    element.setAttribute('aria-label', translate(key));
  });

  updateQualityNote();
  updateDownloadAllLabel();

  if (currentStatus) {
    statusMessage.textContent = translate(currentStatus.key, currentStatus.params);
  }
};

const setLanguage = (language: Language): void => {
  currentLanguage = language;
  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  } catch {
    // The interface still switches language if browser storage is unavailable.
  }
  applyTranslations();
};

const setStatus = (
  key: TranslationKey,
  tone: StatusTone = 'info',
  params: TranslationParams = {},
): void => {
  window.clearTimeout(statusTimer);
  currentStatus = { key, tone, params };
  statusMessage.textContent = translate(key, params);
  statusMessage.dataset.tone = tone;
  statusMessage.classList.add('is-visible');

  if (tone !== 'error') {
    statusTimer = window.setTimeout(() => {
      statusMessage.classList.remove('is-visible');
      statusMessage.textContent = '';
      currentStatus = null;
    }, 4200);
  }
};

const drawCheckerboard = (context: CanvasRenderingContext2D): void => {
  const square = 20;
  for (let y = 0; y < EDITOR_SIZE; y += square) {
    for (let x = 0; x < EDITOR_SIZE; x += square) {
      context.fillStyle = (x / square + y / square) % 2 === 0 ? '#f3f6f7' : '#e5ebee';
      context.fillRect(x, y, square, square);
    }
  }
};

const getFitScale = (): number => {
  if (!sourceImage) return 1;
  return Math.max(CROP_DIAMETER / sourceImage.width, CROP_DIAMETER / sourceImage.height);
};

const drawImageWithTransform = (
  context: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  transformFactor: number,
): void => {
  if (!sourceImage) return;

  context.translate(centerX + offsetX * transformFactor, centerY + offsetY * transformFactor);
  context.rotate((rotation * Math.PI) / 180);
  context.scale(getFitScale() * zoom * transformFactor, getFitScale() * zoom * transformFactor);
  context.drawImage(sourceImage.element, -sourceImage.width / 2, -sourceImage.height / 2);
};

const renderOutput = (canvas: HTMLCanvasElement, size: number): void => {
  const context = canvas.getContext('2d');
  if (!context) return;

  canvas.width = size;
  canvas.height = size;
  context.clearRect(0, 0, size, size);
  if (!sourceImage) return;

  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  context.save();
  context.beginPath();
  context.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
  context.clip();
  context.fillStyle = backgroundColor;
  context.fillRect(0, 0, size, size);
  drawImageWithTransform(context, size / 2, size / 2, size / CROP_DIAMETER);
  context.restore();
};

const render = (): void => {
  editorContext.clearRect(0, 0, EDITOR_SIZE, EDITOR_SIZE);
  drawCheckerboard(editorContext);

  const center = EDITOR_SIZE / 2;
  const radius = CROP_DIAMETER / 2;

  if (sourceImage) {
    editorContext.save();
    editorContext.beginPath();
    editorContext.arc(center, center, radius, 0, Math.PI * 2);
    editorContext.clip();
    editorContext.fillStyle = backgroundColor;
    editorContext.fillRect(0, 0, EDITOR_SIZE, EDITOR_SIZE);
    editorContext.imageSmoothingEnabled = true;
    editorContext.imageSmoothingQuality = 'high';
    drawImageWithTransform(editorContext, center, center, 1);
    editorContext.restore();
  }

  const outsideMask = new Path2D();
  outsideMask.rect(0, 0, EDITOR_SIZE, EDITOR_SIZE);
  outsideMask.arc(center, center, radius, 0, Math.PI * 2);
  editorContext.fillStyle = 'rgba(4, 21, 30, 0.64)';
  editorContext.fill(outsideMask, 'evenodd');

  editorContext.beginPath();
  editorContext.arc(center, center, radius, 0, Math.PI * 2);
  editorContext.lineWidth = 4;
  editorContext.strokeStyle = '#ffffff';
  editorContext.stroke();
  editorContext.beginPath();
  editorContext.moveTo(center - 18, center);
  editorContext.lineTo(center + 18, center);
  editorContext.moveTo(center, center - 18);
  editorContext.lineTo(center, center + 18);
  editorContext.lineWidth = 2;
  editorContext.strokeStyle = 'rgba(255, 255, 255, 0.8)';
  editorContext.stroke();

  renderOutput(largePreview, 512);
  renderOutput(smallPreview, 108);
};

const resetTransform = (): void => {
  zoom = 1;
  rotation = 0;
  offsetX = 0;
  offsetY = 0;
  zoomInput.value = '1';
  rotationInput.value = '0';
  zoomOutput.value = '100%';
  rotationOutput.value = '0\u00B0';
  render();
};

const loadImageElement = async (file: File): Promise<SourceImage> => {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    return {
      element: bitmap,
      width: bitmap.width,
      height: bitmap.height,
      name: file.name,
      dispose: () => bitmap.close(),
    };
  } catch {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.decoding = 'async';
    image.src = url;

    try {
      await image.decode();
      return {
        element: image,
        width: image.naturalWidth,
        height: image.naturalHeight,
        name: file.name,
        dispose: () => URL.revokeObjectURL(url),
      };
    } catch (error) {
      URL.revokeObjectURL(url);
      throw error;
    }
  }
};

const validateFile = (file: File): TranslationKey | null => {
  if (!ACCEPTED_IMAGE_TYPES.has(file.type)) {
    return 'invalidFormat';
  }
  if (file.size > MAX_FILE_SIZE) {
    return 'fileTooLarge';
  }
  return null;
};

const handleFile = async (file: File): Promise<void> => {
  const validationError = validateFile(file);
  if (validationError) {
    setStatus(validationError, 'error');
    return;
  }

  dropZone.classList.add('is-loading');
  setStatus('loadingImage');

  try {
    const nextImage = await loadImageElement(file);
    sourceImage?.dispose?.();
    sourceImage = nextImage;
    resetTransform();

    uploadCard.classList.add('is-hidden');
    editorCard.classList.remove('is-hidden');
    controls.disabled = false;
    downloadLargeButton.disabled = false;
    downloadSmallButton.disabled = false;
    downloadAllButton.disabled = false;
    document.querySelectorAll('.empty-preview').forEach((element) => element.classList.add('is-hidden'));

    const megapixels = ((sourceImage.width * sourceImage.height) / 1_000_000).toFixed(1);
    fileSummary.innerHTML = `<strong>${escapeHtml(sourceImage.name)}</strong><span>${sourceImage.width} \u00D7 ${sourceImage.height} px\u30FB${megapixels} MP</span>`;

    updateQualityNote();

    setStatus('imageLoaded', 'success');
    editorCanvas.focus();
  } catch {
    setStatus('imageLoadFailed', 'error');
  } finally {
    dropZone.classList.remove('is-loading');
    fileInput.value = '';
  }
};

const escapeHtml = (value: string): string => {
  const element = document.createElement('span');
  element.textContent = value;
  return element.innerHTML;
};

const canvasToBlob = (canvas: HTMLCanvasElement): Promise<Blob> =>
  new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('PNG generation failed.'));
    }, 'image/png');
  });

const saveBlob = (blob: Blob, fileName: string): void => {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};

const downloadIcon = async (size: 108 | 512): Promise<void> => {
  if (!sourceImage) return;
  try {
    const canvas = document.createElement('canvas');
    renderOutput(canvas, size);
    saveBlob(await canvasToBlob(canvas), `icon_${size}.png`);
    setStatus('iconSaved', 'success', { fileName: `icon_${size}.png` });
  } catch {
    setStatus('pngFailed', 'error');
  }
};

const downloadAll = async (): Promise<void> => {
  if (!sourceImage) return;
  isGeneratingArchive = true;
  downloadAllButton.disabled = true;
  updateDownloadAllLabel();

  try {
    const largeCanvas = document.createElement('canvas');
    const smallCanvas = document.createElement('canvas');
    renderOutput(largeCanvas, 512);
    renderOutput(smallCanvas, 108);

    const [largeBlob, smallBlob] = await Promise.all([
      canvasToBlob(largeCanvas),
      canvasToBlob(smallCanvas),
    ]);

    const zip = new JSZip();
    zip.file('icon_512.png', largeBlob);
    zip.file('icon_108.png', smallBlob);
    const archive = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
    saveBlob(archive, 'alexa-skill-icons.zip');
    setStatus('zipSaved', 'success');
  } catch {
    setStatus('zipFailed', 'error');
  } finally {
    isGeneratingArchive = false;
    updateDownloadAllLabel();
    downloadAllButton.disabled = false;
  }
};

languageToggle.addEventListener('click', () => {
  setLanguage(currentLanguage === 'ja' ? 'en' : 'ja');
});

fileInput.addEventListener('change', () => {
  const file = fileInput.files?.[0];
  if (file) void handleFile(file);
});

replaceButton.addEventListener('click', () => fileInput.click());
resetButton.addEventListener('click', resetTransform);

zoomInput.addEventListener('input', () => {
  zoom = Number(zoomInput.value);
  zoomOutput.value = `${Math.round(zoom * 100)}%`;
  render();
});

rotationInput.addEventListener('input', () => {
  rotation = Number(rotationInput.value);
  rotationOutput.value = `${rotation}\u00B0`;
  render();
});

backgroundInput.addEventListener('input', () => {
  backgroundColor = backgroundInput.value;
  render();
});

for (const eventName of ['dragenter', 'dragover'] as const) {
  dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropZone.classList.add('is-dragging');
  });
}

for (const eventName of ['dragleave', 'drop'] as const) {
  dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropZone.classList.remove('is-dragging');
  });
}

dropZone.addEventListener('drop', (event) => {
  const file = event.dataTransfer?.files[0];
  if (file) void handleFile(file);
});

editorCanvas.addEventListener('pointerdown', (event) => {
  if (!sourceImage) return;
  activePointerId = event.pointerId;
  lastPointerPosition = { x: event.clientX, y: event.clientY };
  editorCanvas.setPointerCapture(event.pointerId);
  editorCanvas.classList.add('is-dragging');
});

editorCanvas.addEventListener('pointermove', (event) => {
  if (event.pointerId !== activePointerId) return;
  const rectangle = editorCanvas.getBoundingClientRect();
  const factor = EDITOR_SIZE / rectangle.width;
  offsetX += (event.clientX - lastPointerPosition.x) * factor;
  offsetY += (event.clientY - lastPointerPosition.y) * factor;
  lastPointerPosition = { x: event.clientX, y: event.clientY };
  render();
});

const finishPointerInteraction = (event: PointerEvent): void => {
  if (event.pointerId !== activePointerId) return;
  activePointerId = null;
  editorCanvas.classList.remove('is-dragging');
};

editorCanvas.addEventListener('pointerup', finishPointerInteraction);
editorCanvas.addEventListener('pointercancel', finishPointerInteraction);

editorCanvas.addEventListener(
  'wheel',
  (event) => {
    if (!sourceImage) return;
    event.preventDefault();
    zoom = Math.min(3, Math.max(1, zoom + (event.deltaY > 0 ? -0.05 : 0.05)));
    zoomInput.value = String(zoom);
    zoomOutput.value = `${Math.round(zoom * 100)}%`;
    render();
  },
  { passive: false },
);

editorCanvas.addEventListener('keydown', (event) => {
  if (!sourceImage) return;
  const step = event.shiftKey ? 16 : 4;
  let handled = true;

  switch (event.key) {
    case 'ArrowLeft':
      offsetX -= step;
      break;
    case 'ArrowRight':
      offsetX += step;
      break;
    case 'ArrowUp':
      offsetY -= step;
      break;
    case 'ArrowDown':
      offsetY += step;
      break;
    case '+':
    case '=':
      zoom = Math.min(3, zoom + 0.05);
      zoomInput.value = String(zoom);
      zoomOutput.value = `${Math.round(zoom * 100)}%`;
      break;
    case '-':
      zoom = Math.max(1, zoom - 0.05);
      zoomInput.value = String(zoom);
      zoomOutput.value = `${Math.round(zoom * 100)}%`;
      break;
    default:
      handled = false;
  }

  if (handled) {
    event.preventDefault();
    render();
  }
});

downloadLargeButton.addEventListener('click', () => void downloadIcon(512));
downloadSmallButton.addEventListener('click', () => void downloadIcon(108));
downloadAllButton.addEventListener('click', () => void downloadAll());

window.addEventListener('beforeunload', () => sourceImage?.dispose?.());
applyTranslations();
render();
