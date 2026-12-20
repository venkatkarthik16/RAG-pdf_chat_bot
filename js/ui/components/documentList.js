import { store } from '../store.js';
import { formatBytes, sanitizeHtml } from '../../utils/fileHelpers.js';
import { icons } from '../icons.js';
import { getDatabase } from '../../storage/db.js';
import { indexedDbVectorStore } from '../../core/vectorstore/indexedDbStore.js';
import { refreshBm25Index } from '../../core/retrieval/index.js';
import { toast } from '../toast.js';
import { Modal } from '../modal.js';

export class DocumentListComponent {
  constructor(containerElement) {
    this.container = containerElement;
    this.unsubscribe = store.subscribe((state, keys) => {
      if (!keys || keys.includes('documents')) this.render();
    });
  }

  destroy() {
    this.unsubscribe?.();
  }

  render() {
    if (!this.container) return;
    const state = store.getState();
    const docs = state.documents || [];

    if (docs.length === 0) {
      this.container.innerHTML = `
        <div style="padding: 40px 20px; text-align: center; border: 1px dashed var(--border-default); border-radius: var(--radius-sm); background: var(--bg-surface);">
          <div style="font-size: 1.1rem; font-family: var(--font-serif); margin-bottom: 6px;">No documents indexed yet</div>
          <p style="font-size: 0.88rem; color: var(--text-tertiary); max-width: 440px; margin: 0 auto;">
            Add a PDF above and it will show up here.
          </p>
        </div>
      `;
      return;
    }

    this.container.innerHTML = `
      <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px;">
        <h3 style="font-size: 1.1rem; font-family: var(--font-serif);">Indexed documents (${docs.length})</h3>
        <span style="font-size: 0.78rem; color: var(--text-tertiary);">Untick a document to leave it out of searches</span>
      </div>

      <div class="document-grid">
        ${docs.map(doc => `
          <div class="doc-card" data-doc-id="${sanitizeHtml(doc.id)}">
            <div class="doc-info-left">
              <input type="checkbox" class="doc-scope-toggle" data-doc-id="${sanitizeHtml(doc.id)}" ${doc.enabled !== false ? 'checked' : ''} title="Include in search scope" />
              <div class="doc-icon-wrapper">${icons.fileText}</div>
              <div class="doc-details">
                <div class="doc-name">${sanitizeHtml(doc.name)}</div>
                <div class="doc-meta">
                  <span>${formatBytes(doc.size)}</span>
                  <span>&bull;</span>
                  <span>${doc.pagesCount || 1} pages</span>
                  <span>&bull;</span>
                  <span class="mono">${doc.chunksCount || 0} chunks</span>
                  <span>&bull;</span>
                  <span class="badge badge-default" style="font-size: 0.7rem;">${doc.strategy || 'recursive'}</span>
                </div>
                ${doc.summary ? `
                  <div style="font-size: 0.8rem; color: var(--text-secondary); margin-top: 6px; line-height: 1.4;">
                    ${sanitizeHtml(doc.summary)}
                  </div>
                ` : ''}
              </div>
            </div>

            <div class="doc-actions-right">
              <button type="button" class="btn btn-ghost btn-sm preview-doc-btn" data-doc-id="${sanitizeHtml(doc.id)}" title="Preview Document Excerpts">
                ${icons.eye} Preview
              </button>
              <button type="button" class="btn btn-ghost btn-sm btn-icon delete-doc-btn" data-doc-id="${sanitizeHtml(doc.id)}" title="Delete document">
                ${icons.trash}
              </button>
            </div>
          </div>
        `).join('')}
      </div>
    `;

    // Event Bindings
    const checkboxes = this.container.querySelectorAll('.doc-scope-toggle');
    checkboxes.forEach(cb => {
      cb.onchange = async () => {
        const docId = cb.dataset.docId;
        const db = await getDatabase();
        const doc = await db.get('documents', docId);
        if (doc) {
          doc.enabled = cb.checked;
          await db.put('documents', doc);
          await store.refreshDocuments();
          toast.info(`Updated "${sanitizeHtml(doc.name)}"`);
        }
      };
    });

    const previewButtons = this.container.querySelectorAll('.preview-doc-btn');
    previewButtons.forEach(btn => {
      btn.onclick = async () => {
        const docId = btn.dataset.docId;
        const doc = docs.find(d => d.id === docId);
        if (!doc) return;

        const chunks = await indexedDbVectorStore.listByDocument(docId);

        const sampleChunks = chunks.slice(0, 5);
        const modalHtml = `
          <div style="display: flex; flex-direction: column; gap: 12px;">
            <div style="font-size: 0.85rem; color: var(--text-secondary);">
              <strong>Document:</strong> ${sanitizeHtml(doc.name)} &bull; ${doc.chunksCount} chunks indexed
            </div>
            ${doc.suggestedQuestions && doc.suggestedQuestions.length > 0 ? `
              <div style="background: var(--bg-subtle); padding: 10px; border-radius: var(--radius-sm);">
                <div style="font-weight: 600; font-size: 0.8rem; margin-bottom: 4px;">Suggested Questions:</div>
                <ul style="padding-left: 18px; font-size: 0.82rem; color: var(--text-secondary);">
                  ${doc.suggestedQuestions.map(q => `<li>${sanitizeHtml(q)}</li>`).join('')}
                </ul>
              </div>
            ` : ''}
            <div style="font-weight: 600; font-size: 0.85rem; margin-top: 6px;">Indexed Excerpts Preview:</div>
            <div style="max-height: 260px; overflow-y: auto; display: flex; flex-direction: column; gap: 8px;">
              ${sampleChunks.map((c, i) => `
                <div style="padding: 8px 10px; border: 1px solid var(--border-subtle); border-radius: var(--radius-sm); font-size: 0.8rem; background: var(--bg-surface);">
                  <div class="mono" style="font-size: 0.72rem; color: var(--accent-primary); margin-bottom: 2px;">Chunk #${i + 1} (Page ${c.pageNumber || 1})</div>
                  <div>${sanitizeHtml(c.text.slice(0, 240))}&hellip;</div>
                </div>
              `).join('')}
            </div>
          </div>
        `;

        const modal = new Modal({
          title: sanitizeHtml(doc.name),
          bodyHtml: modalHtml,
          footerHtml: `<button type="button" class="btn btn-secondary close-modal-btn">Close</button>`
        });
        const overlay = modal.render();
        overlay.querySelector('.close-modal-btn').onclick = () => modal.close();
      };
    });

    const deleteButtons = this.container.querySelectorAll('.delete-doc-btn');
    deleteButtons.forEach(btn => {
      btn.onclick = async () => {
        const docId = btn.dataset.docId;
        const doc = docs.find(d => d.id === docId);
        if (confirm(`Delete "${doc?.name}" and its index?`)) {
          const db = await getDatabase();
          await indexedDbVectorStore.deleteByDocument(docId);
          await db.delete('documents', docId);
          await refreshBm25Index();
          await store.refreshDocuments();
          toast.success('Document deleted');
        }
      };
    });
  }
}
