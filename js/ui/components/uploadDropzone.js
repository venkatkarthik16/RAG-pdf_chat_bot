import { settingsStore } from '../../storage/settingsStore.js';
import { store } from '../store.js';
import { icons } from '../icons.js';
import { ingestPdfFiles } from '../../core/ingestion.js';

export class UploadDropzoneComponent {
  constructor(containerElement, onUploadComplete = null) {
    this.container = containerElement;
    this.onUploadComplete = onUploadComplete;
  }

  render() {
    if (!this.container) return;
    const settings = settingsStore.getAll();

    this.container.innerHTML = `
      <div class="dropzone" id="file-dropzone" style="cursor: pointer;">
        <input type="file" id="pdf-file-input" accept=".pdf,application/pdf" multiple style="display: none;" />
        <div class="dropzone-icon">${icons.upload}</div>
        <div class="dropzone-title">Drop PDF documents here, or <span style="color: var(--accent-primary); text-decoration: underline; font-weight: 600;">browse files</span></div>
        <div class="dropzone-subtitle">Multi-PDF supported &bull; Scanned OCR enabled &bull; Files stay completely local on your device</div>
      </div>

      <div class="ingestion-options-card">
        <div style="font-weight: 600; font-size: 0.88rem; margin-bottom: 12px; display: flex; align-items: center; justify-content: space-between;">
          <span>Ingestion Parameters</span>
          <span style="font-size: 0.75rem; color: var(--text-tertiary);">Configures chunking and index representation</span>
        </div>
        <div class="options-grid">
          <div class="form-group">
            <label class="label">Chunking Strategy</label>
            <select class="select-field" id="opt-chunk-strategy">
              <option value="recursive" selected>Recursive Character (Default)</option>
              <option value="paragraph">Paragraph-based</option>
              <option value="sentence">Sentence-based</option>
              <option value="fixedSize">Fixed Character Size</option>
              <option value="pageBased">Page-by-page (1 page / chunk)</option>
              <option value="semantic">Semantic / Section Headers</option>
              <option value="parentChild">Parent-Child (Hierarchical)</option>
            </select>
          </div>

          <div class="form-group">
            <label class="label">Target Chunk Size (chars)</label>
            <div style="display: flex; align-items: center; gap: 8px;">
              <input type="range" class="range-slider" id="opt-chunk-size" min="256" max="1500" step="64" value="${settings.chunkSize || 512}" />
              <span class="mono" id="val-chunk-size" style="font-size: 0.85rem; min-width: 40px;">${settings.chunkSize || 512}</span>
            </div>
          </div>

          <div class="form-group">
            <label class="label">Chunk Overlap (chars)</label>
            <div style="display: flex; align-items: center; gap: 8px;">
              <input type="range" class="range-slider" id="opt-chunk-overlap" min="0" max="256" step="16" value="${settings.chunkOverlap || 64}" />
              <span class="mono" id="val-chunk-overlap" style="font-size: 0.85rem; min-width: 40px;">${settings.chunkOverlap || 64}</span>
            </div>
          </div>

          <div class="form-group" style="display: flex; flex-direction: column; justify-content: center;">
            <label class="label">OCR Fallback for Scans</label>
            <label style="display: flex; align-items: center; gap: 8px; font-size: 0.85rem; cursor: pointer; margin-top: 6px;">
              <input type="checkbox" id="opt-ocr" ${settings.enableOcrFallback ? 'checked' : ''} />
              <span>Extract text from scanned pages</span>
            </label>
          </div>
        </div>
      </div>

      <div id="ingest-progress-container"></div>
    `;

    // Sliders
    const sizeSlider = this.container.querySelector('#opt-chunk-size');
    const sizeVal = this.container.querySelector('#val-chunk-size');
    sizeSlider.oninput = (e) => {
      sizeVal.textContent = e.target.value;
      settingsStore.save({ chunkSize: Number(e.target.value) });
    };

    const overlapSlider = this.container.querySelector('#opt-chunk-overlap');
    const overlapVal = this.container.querySelector('#val-chunk-overlap');
    overlapSlider.oninput = (e) => {
      overlapVal.textContent = e.target.value;
      settingsStore.save({ chunkOverlap: Number(e.target.value) });
    };

    const stratSelect = this.container.querySelector('#opt-chunk-strategy');
    stratSelect.onchange = (e) => {
      settingsStore.save({ chunkStrategy: e.target.value });
    };

    const ocrCheckbox = this.container.querySelector('#opt-ocr');
    ocrCheckbox.onchange = (e) => {
      settingsStore.save({ enableOcrFallback: e.target.checked });
    };

    // Dropzone Events
    const dropzone = this.container.querySelector('#file-dropzone');
    const fileInput = this.container.querySelector('#pdf-file-input');

    dropzone.onclick = () => fileInput.click();

    dropzone.ondragover = (e) => {
      e.preventDefault();
      dropzone.classList.add('dragover');
    };

    dropzone.ondragleave = () => {
      dropzone.classList.remove('dragover');
    };

    dropzone.ondrop = async (e) => {
      e.preventDefault();
      dropzone.classList.remove('dragover');
      if (e.dataTransfer.files?.length > 0) {
        await this.handleFiles(Array.from(e.dataTransfer.files));
      }
    };

    fileInput.onchange = async () => {
      if (fileInput.files?.length > 0) {
        await this.handleFiles(Array.from(fileInput.files));
        fileInput.value = '';
      }
    };
  }

  async handleFiles(files) {
    const progressContainer = this.container.querySelector('#ingest-progress-container');
    const startTime = performance.now();

    await ingestPdfFiles(files, {
      onProgress: (p) => {
        if (!progressContainer) return;
        progressContainer.innerHTML = `
          <div class="ingest-progress-box">
            <div class="ingest-progress-header">
              <div>
                <strong style="font-size: 0.92rem;">Ingesting Document</strong>
                <div style="font-size: 0.78rem; color: var(--text-tertiary);">${p.details}</div>
              </div>
              <span class="badge badge-accent mono">${p.percent}%</span>
            </div>

            <div class="progress-bar-container">
              <div class="progress-bar-fill" style="width: ${p.percent}%;"></div>
            </div>

            <div class="progress-details-text">
              <span><strong>${p.stage}</strong></span>
              <span class="mono">${((performance.now() - startTime) / 1000).toFixed(1)}s elapsed</span>
            </div>
          </div>
        `;
      }
    });

    if (this.onUploadComplete) {
      this.onUploadComplete();
    }

    setTimeout(() => {
      if (progressContainer) progressContainer.innerHTML = '';
    }, 3500);
  }
}
