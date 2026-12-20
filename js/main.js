import { store } from './ui/store.js';
import { SidebarComponent } from './ui/components/sidebar.js';
import { AppRouter } from './ui/router.js';
import { renderCitationCard } from './ui/components/citationCard.js';
import { PdfViewerComponent } from './ui/components/pdfViewer.js';
import { settingsStore } from './storage/settingsStore.js';
import { toast } from './ui/toast.js';
import { ingestPdfFiles } from './core/ingestion.js';
import { sanitizeHtml } from './utils/fileHelpers.js';

let pdfViewer = null;

async function bootstrap() {
  // A key in .env counts as credentials too
  await settingsStore.checkServerKey();

  document.documentElement.setAttribute('data-theme', settingsStore.get('theme') || 'light');

  const sidebarEl = document.querySelector('#app-sidebar');
  if (sidebarEl) {
    new SidebarComponent(sidebarEl).render();
  }

  const pdfViewerSlot = document.querySelector('#pdf-viewer-slot');
  if (pdfViewerSlot) {
    pdfViewer = new PdfViewerComponent(pdfViewerSlot);
    pdfViewer.render();
  }

  const viewContainer = document.querySelector('#view-container');
  const router = new AppRouter(viewContainer, {
    onOpenInspectorWithDoc: (docName, pageNumber) => {
      store.toggleInspector(true);
      if (pdfViewer) {
        pdfViewer.loadDocPage(docName, pageNumber);
      }
    }
  });

  store.subscribe((state, keys) => {
    const inspectorEl = document.querySelector('#app-inspector');
    if (inspectorEl) {
      if (state.inspectorOpen) {
        inspectorEl.classList.remove('collapsed');
      } else {
        inspectorEl.classList.add('collapsed');
      }
    }

    if (!keys || keys.includes('activeInspectorData')) {
      renderInspectorChunks(state.activeInspectorData);
    }
  });

  function renderInspectorChunks(data) {
    const chunksSlot = document.querySelector('#inspector-chunks-slot');
    if (!chunksSlot) return;

    if (!data.chunks || data.chunks.length === 0) {
      chunksSlot.innerHTML = `
        <div style="padding: 24px 12px; text-align: center; color: var(--text-tertiary); font-size: 0.82rem;">
          Ask a question and the passages used for the answer will appear here.
        </div>
      `;
      return;
    }

    chunksSlot.innerHTML = `
      <div style="font-size: 0.8rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; color: var(--text-tertiary); margin-bottom: 8px;">
        Passages used (${data.chunks.length})
      </div>
      ${data.chunks.map((chunk, idx) => renderCitationCard(chunk, idx, data.query)).join('')}
    `;

    // Attach click to jump PDF
    chunksSlot.querySelectorAll('.jump-pdf-btn').forEach(btn => {
      btn.onclick = () => {
        const doc = decodeURIComponent(btn.dataset.doc);
        const page = btn.dataset.page;
        if (pdfViewer) {
          pdfViewer.loadDocPage(doc, page);
        }
      };
    });
  }

  const toggleInspectorBtn = document.querySelector('#toggle-inspector-btn');
  if (toggleInspectorBtn) {
    toggleInspectorBtn.onclick = () => {
      store.toggleInspector();
    };
  }

  const closeInspectorBtn = document.querySelector('#close-inspector-btn');
  if (closeInspectorBtn) {
    closeInspectorBtn.onclick = () => {
      store.toggleInspector(false);
    };
  }

  // Global hidden file picker for immediate OS file explorer trigger
  const globalFileInput = document.querySelector('#global-pdf-file-input');
  const headerUploadBtn = document.querySelector('#header-upload-btn');

  if (headerUploadBtn && globalFileInput) {
    headerUploadBtn.onclick = () => {
      globalFileInput.click();
    };
  }

  if (globalFileInput) {
    globalFileInput.onchange = async () => {
      if (globalFileInput.files && globalFileInput.files.length > 0) {
        const files = Array.from(globalFileInput.files);
        globalFileInput.value = '';
        await runGlobalFileUpload(files);
      }
    };
  }

  async function runGlobalFileUpload(files) {
    const progressEl = document.createElement('div');
    progressEl.className = 'toast toast-info';
    progressEl.style.position = 'fixed';
    progressEl.style.bottom = '24px';
    progressEl.style.left = '24px';
    progressEl.style.zIndex = '3000';
    progressEl.style.minWidth = '280px';
    document.body.appendChild(progressEl);

    await ingestPdfFiles(files, {
      onProgress: (p) => {
        progressEl.innerHTML = `
          <div style="flex: 1;">
            <div style="display: flex; justify-content: space-between; font-weight: 600; font-size: 0.82rem; margin-bottom: 4px;">
              <span>${sanitizeHtml(p.stage)}</span>
              <span class="mono">${p.percent}%</span>
            </div>
            <div style="font-size: 0.76rem; color: var(--text-secondary);">${sanitizeHtml(p.details)}</div>
          </div>
        `;
      }
    });

    setTimeout(() => {
      if (progressEl.parentNode) progressEl.parentNode.removeChild(progressEl);
    }, 3000);
  }

  window.addEventListener('keydown', (e) => {
    const mod = e.ctrlKey || e.metaKey;

    // Browsers keep Ctrl/Cmd+N and Ctrl+U for themselves, so these use Alt
    if (e.altKey && e.key.toLowerCase() === 'n') {
      e.preventDefault();
      store.createNewSession();
    } else if (e.altKey && e.key.toLowerCase() === 'u') {
      e.preventDefault();
      globalFileInput?.click();
    } else if (mod && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      const textarea = document.querySelector('#chat-textarea');
      if (textarea) textarea.focus();
      else store.setView('chat');
    } else if (e.key === 'Escape' && !document.querySelector('.modal-overlay')) {
      store.toggleInspector(false);
    }
  });

  await store.loadInitialData();
  router.renderView(store.getState().activeView);
}

// Bootstrap on DOM ready
const start = () => bootstrap().catch((err) => {
  console.error('Startup failed:', err);
  toast.error(`PageTalk could not start: ${err.message}`);
});

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
else start();
