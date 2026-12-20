import { settingsStore } from '../../storage/settingsStore.js';
import { clearEntireDatabase } from '../../storage/db.js';
import { exportToJson } from '../../evaluation/exporter.js';
import { getDatabase } from '../../storage/db.js';
import { store } from '../store.js';
import { toast } from '../toast.js';
import { GeminiClient } from '../../core/generation/geminiClient.js';
import { sanitizeHtml } from '../../utils/fileHelpers.js';
import { refreshBm25Index } from '../../core/retrieval/index.js';
import { GEMINI_MODELS } from '../../config/constants.js';

export class SettingsPanelComponent {
  constructor(containerElement) {
    this.container = containerElement;
    this.testStatus = null;
  }

  render() {
    if (!this.container) return;
    const settings = settingsStore.getAll();
    const currentApiKey = settingsStore.getApiKey();

    this.container.innerHTML = `
      <div class="settings-view">
        <h2 style="font-size: 1.5rem; margin-bottom: var(--space-4);">Settings</h2>

                <div class="settings-section">
          <div class="settings-section-title">Gemini API key</div>
          <div class="settings-section-desc">A key pasted here is kept in this browser's localStorage and sent to Google through the local server for each request. You can also set GEMINI_API_KEY in .env instead.</div>

          <div class="form-group">
            <label class="label">API key</label>
            <div style="display: flex; gap: 8px;">
              <input type="password" id="input-api-key" class="input-field" placeholder="AIzaSy..." value="${sanitizeHtml(currentApiKey)}" style="flex: 1;" />
              <button type="button" class="btn btn-primary" id="btn-test-key">Test key</button>
            </div>
            <div class="form-help">
              No key yet? Create one at <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener">Google AI Studio</a>.
            </div>
          </div>

          <div id="test-key-result"></div>

          <div class="quota-meter-box">
            <div class="quota-meter-info">
              <strong style="font-size: 0.88rem;">Key in use</strong>
              <span style="font-size: 0.78rem; color: var(--text-tertiary);">${currentApiKey ? 'The key saved in this browser is used.' : (settingsStore.hasServerKey ? 'No key saved here, so GEMINI_API_KEY from .env is used.' : 'No key found yet. Paste one above or add it to .env.')}</span>
            </div>
            <span class="badge ${currentApiKey || settingsStore.hasServerKey ? 'badge-success' : 'badge-warning'}">${currentApiKey ? 'Browser' : (settingsStore.hasServerKey ? '.env' : 'Missing')}</span>
          </div>
        </div>

                <div class="settings-section">
          <div class="settings-section-title">Models</div>
          <div class="settings-section-desc">Which Gemini models answer questions, create embeddings and grade evaluation runs.</div>

          <div class="settings-row">
            <div class="settings-row-info">
              <div class="settings-row-label">Answer model</div>
              <div class="settings-row-desc">Writes the answers.</div>
            </div>
            <select class="select-field" id="sel-gen-model" style="width: 240px;">
              ${GEMINI_MODELS.GENERATION.map(m => `
                <option value="${m.id}" ${settings.generationModel === m.id ? 'selected' : ''}>${m.name}</option>
              `).join('')}
            </select>
          </div>

          <div class="settings-row">
            <div class="settings-row-info">
              <div class="settings-row-label">Embedding model</div>
              <div class="settings-row-desc">Turns chunks and questions into 768-number vectors. Re-index documents after changing it.</div>
            </div>
            <select class="select-field" id="sel-embed-model" style="width: 240px;">
              ${GEMINI_MODELS.EMBEDDINGS.map(m => `
                <option value="${m.id}" ${settings.embeddingModel === m.id ? 'selected' : ''}>${m.name}</option>
              `).join('')}
            </select>
          </div>

          <div class="settings-row">
            <div class="settings-row-info">
              <div class="settings-row-label">Judge model</div>
              <div class="settings-row-desc">Grades answers on the Evaluation page.</div>
            </div>
            <select class="select-field" id="sel-judge-model" style="width: 240px;">
              ${GEMINI_MODELS.JUDGE.map(m => `
                <option value="${m.id}" ${settings.judgeModel === m.id ? 'selected' : ''}>${m.name}</option>
              `).join('')}
            </select>
          </div>

          <div class="settings-row">
            <div class="settings-row-info">
              <div class="settings-row-label">Temperature</div>
              <div class="settings-row-desc">Lower is more literal. 0.2 works well for document questions.</div>
            </div>
            <div class="range-slider-wrap">
              <input type="range" class="range-slider" id="rng-temperature" min="0.0" max="1.0" step="0.05" value="${settings.temperature ?? 0.2}" />
              <span class="range-value mono" id="val-temperature">${settings.temperature ?? 0.2}</span>
            </div>
          </div>

          <div class="settings-row">
            <div class="settings-row-info">
              <div class="settings-row-label">Requests per minute</div>
              <div class="settings-row-desc">The app waits instead of sending more than this. The free tier allows about 10 for Flash.</div>
            </div>
            <div class="range-slider-wrap">
              <input type="range" class="range-slider" id="rng-rpm" min="2" max="60" step="1" value="${settings.rpmLimit}" />
              <span class="range-value mono" id="val-rpm">${settings.rpmLimit}</span>
            </div>
          </div>
        </div>

                <div class="settings-section">
          <div class="settings-section-title">Retrieval</div>
          <div class="settings-section-desc">How passages are found and when the app should say it found nothing.</div>

          <div class="settings-row">
            <div class="settings-row-info">
              <div class="settings-row-label">Search mode</div>
              <div class="settings-row-desc">Hybrid merges keyword and vector rankings.</div>
            </div>
            <select class="select-field" id="sel-retrieval-mode" style="width: 240px;">
              <option value="hybrid" ${settings.retrievalMode === 'hybrid' ? 'selected' : ''}>Hybrid (Vector + BM25 with RRF)</option>
              <option value="vector" ${settings.retrievalMode === 'vector' ? 'selected' : ''}>Pure Vector (Dense Cosine)</option>
              <option value="bm25" ${settings.retrievalMode === 'bm25' ? 'selected' : ''}>Pure BM25 (Keyword matching)</option>
            </select>
          </div>

          <div class="settings-row">
            <div class="settings-row-info">
              <div class="settings-row-label">Passages per question</div>
              <div class="settings-row-desc">How many excerpts are sent to the model.</div>
            </div>
            <div class="range-slider-wrap">
              <input type="range" class="range-slider" id="rng-top-k" min="1" max="10" step="1" value="${settings.topK || 4}" />
              <span class="range-value mono" id="val-top-k">${settings.topK || 4}</span>
            </div>
          </div>

          <div class="settings-row">
            <div class="settings-row-info">
              <div class="settings-row-label">Minimum similarity</div>
              <div class="settings-row-desc">If the best cosine match is below this, the app answers that it found nothing instead of asking the model. Raise it if unrelated questions still get answers.</div>
            </div>
            <div class="range-slider-wrap">
              <input type="range" class="range-slider" id="rng-similarity-threshold" min="0.10" max="0.80" step="0.05" value="${settings.similarityThreshold || 0.40}" />
              <span class="range-value mono" id="val-similarity-threshold">${settings.similarityThreshold || 0.40}</span>
            </div>
          </div>

          <div class="settings-row">
            <div class="settings-row-info">
              <div class="settings-row-label">Diverse results (MMR)</div>
              <div class="settings-row-desc">Avoids sending several near-identical passages.</div>
            </div>
            <label class="toggle-switch">
              <input type="checkbox" id="chk-use-mmr" ${settings.useMmr ? 'checked' : ''} />
              <span class="slider-round"></span>
            </label>
          </div>

          <div class="settings-row">
            <div class="settings-row-info">
              <div class="settings-row-label">Rewrite follow-ups</div>
              <div class="settings-row-desc">Rewrites short follow-ups such as "what about the second one?" using the chat so far.</div>
            </div>
            <label class="toggle-switch">
              <input type="checkbox" id="chk-use-rewriter" ${settings.useQueryRewriter ? 'checked' : ''} />
              <span class="slider-round"></span>
            </label>
          </div>

          <div class="settings-row">
            <div class="settings-row-info">
              <div class="settings-row-label">HyDE</div>
              <div class="settings-row-desc">Searches with a short imagined answer instead of the question. Costs one extra request.</div>
            </div>
            <label class="toggle-switch">
              <input type="checkbox" id="chk-use-hyde" ${settings.useHyde ? 'checked' : ''} />
              <span class="slider-round"></span>
            </label>
          </div>
        </div>

                <div class="settings-section">
          <div class="settings-section-title">Your data</div>
          <div class="settings-section-desc">Documents, embeddings and chats are stored in this browser's IndexedDB. Exports do not include your API key.</div>

          <div style="display: flex; flex-wrap: wrap; gap: 10px; margin-top: 12px;">
            <button type="button" class="btn btn-secondary" id="btn-export-all">Export data (JSON)</button>
            <button type="button" class="btn btn-secondary" id="btn-clear-history">Delete chat history</button>
            <button type="button" class="btn btn-danger" id="btn-clear-all">Delete all documents and index</button>
          </div>
        </div>
      </div>
    `;

    // Sliders Live Updates
    const bindSlider = (sliderId, valId, settingKey) => {
      const slider = this.container.querySelector(`#${sliderId}`);
      const val = this.container.querySelector(`#${valId}`);
      if (!slider || !val) return;
      slider.oninput = (e) => {
        val.textContent = e.target.value;
        settingsStore.save({ [settingKey]: Number(e.target.value) });
      };
    };

    bindSlider('rng-temperature', 'val-temperature', 'temperature');
    bindSlider('rng-rpm', 'val-rpm', 'rpmLimit');
    bindSlider('rng-top-k', 'val-top-k', 'topK');
    bindSlider('rng-similarity-threshold', 'val-similarity-threshold', 'similarityThreshold');

    // Selects
    const bindSelect = (selectId, settingKey) => {
      const sel = this.container.querySelector(`#${selectId}`);
      if (!sel) return;
      sel.onchange = (e) => {
        settingsStore.save({ [settingKey]: e.target.value });
        toast.info('Setting updated');
      };
    };

    bindSelect('sel-gen-model', 'generationModel');
    bindSelect('sel-embed-model', 'embeddingModel');
    bindSelect('sel-judge-model', 'judgeModel');
    bindSelect('sel-retrieval-mode', 'retrievalMode');

    // Toggles
    const bindToggle = (toggleId, settingKey) => {
      const chk = this.container.querySelector(`#${toggleId}`);
      chk.onchange = (e) => {
        settingsStore.save({ [settingKey]: e.target.checked });
        toast.info('Setting updated');
      };
    };

    bindToggle('chk-use-mmr', 'useMmr');
    bindToggle('chk-use-rewriter', 'useQueryRewriter');
    bindToggle('chk-use-hyde', 'useHyde');

    // Test Key Button
    const apiKeyInput = this.container.querySelector('#input-api-key');
    const testKeyBtn = this.container.querySelector('#btn-test-key');
    const testResult = this.container.querySelector('#test-key-result');

    apiKeyInput.onchange = () => {
      settingsStore.setApiKey(apiKeyInput.value.trim());
      toast.info('API key updated');
    };

    testKeyBtn.onclick = async () => {
      const key = apiKeyInput.value.trim();
      await settingsStore.checkServerKey();
      if (!key && !settingsStore.hasServerKey) {
        toast.error('Enter an API key, or set GEMINI_API_KEY in your .env file and restart the server.');
        return;
      }
      settingsStore.setApiKey(key);
      testKeyBtn.disabled = true;
      testResult.innerHTML = `<span style="font-size: 0.82rem; color: var(--text-tertiary);">Contacting Gemini...</span>`;

      try {
        const client = new GeminiClient({ apiKey: key });
        await client.generate({
          model: settingsStore.get('generationModel'),
          contents: [{ role: 'user', parts: [{ text: 'Ping test. Reply with "OK".' }] }]
        });

        testResult.innerHTML = `
          <div style="margin-top: 8px; padding: 8px 12px; background: var(--color-success-bg); border: 1px solid var(--color-success); border-radius: var(--radius-sm); font-size: 0.82rem; color: var(--color-success); display: flex; align-items: center; gap: 6px;">
            <span>The key works.</span>
          </div>
        `;
        toast.success('Key verified');
      } catch (err) {
        testResult.innerHTML = `
          <div style="margin-top: 8px; padding: 8px 12px; background: var(--color-danger-bg); border: 1px solid var(--color-danger); border-radius: var(--radius-sm); font-size: 0.82rem; color: var(--color-danger);">
            <strong>Failed:</strong> ${sanitizeHtml(err.message)}
          </div>
        `;
        toast.error(`Key check failed: ${err.message}`);
      } finally {
        testKeyBtn.disabled = false;
      }
    };

    // Data Management Buttons
    const exportBtn = this.container.querySelector('#btn-export-all');
    exportBtn.onclick = async () => {
      const db = await getDatabase();
      const docs = await db.getAll('documents');
      const sessions = await db.getAll('chatSessions');
      const messages = await db.getAll('messages');
      const evalRuns = await db.getAll('evalRuns');
      const dump = {
        exportedAt: new Date().toISOString(),
        settings: settingsStore.getAll(),
        documents: docs,
        sessions,
        messages,
        evalRuns
      };
      exportToJson(dump, `pagetalk_backup_${Date.now()}.json`);
      toast.success('Export downloaded');
    };

    const clearHistoryBtn = this.container.querySelector('#btn-clear-history');
    clearHistoryBtn.onclick = async () => {
      if (confirm('Delete all chats?')) {
        const db = await getDatabase();
        await db.clear('chatSessions');
        await db.clear('messages');
        await store.loadInitialData();
        toast.success('Chat history cleared');
      }
    };

    const clearAllBtn = this.container.querySelector('#btn-clear-all');
    clearAllBtn.onclick = async () => {
      if (confirm('Delete every document, embedding and chat? This cannot be undone.')) {
        await clearEntireDatabase();
        await refreshBm25Index();
        store.setState({ selectedDocScope: [], inspectorOpen: store.getState().inspectorOpen });
        await store.loadInitialData();
        toast.success('All index data reset');
      }
    };
  }
}
