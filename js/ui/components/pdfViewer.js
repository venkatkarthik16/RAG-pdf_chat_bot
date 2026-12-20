import { getDatabase } from '../../storage/db.js';
import { sanitizeHtml } from '../../utils/fileHelpers.js';
import { store } from '../store.js';

export class PdfViewerComponent {
  constructor(containerElement) {
    this.container = containerElement;
    this.currentDoc = null;
    this.currentPage = 1;
  }

  async loadDocPage(docName, pageNumber = 1) {
    this.currentDoc = docName;
    this.currentPage = Number(pageNumber);

    const db = await getDatabase();
    // Query chunks for this document & page
    const allChunks = await db.getAll('chunks');
    const pageChunks = allChunks.filter(c => {
      const name = c.metadata?.docName || c.docName;
      return name === docName && c.pageNumber === this.currentPage;
    });

    this.render(pageChunks);
  }

  render(pageChunks = []) {
    if (!this.container) return;

    if (!this.currentDoc) {
      this.container.innerHTML = `
        <div style="padding: 24px; text-align: center; color: var(--text-tertiary); font-size: 0.85rem;">
          Click a citation in the chat to read that page here.
        </div>
      `;
      return;
    }

    const pageContent = pageChunks.map(c => c.text).join('\n\n') || '(No text was extracted from this page)';
    const totalPages = store.getState().documents.find(d => d.name === this.currentDoc)?.pagesCount || Infinity;

    this.container.innerHTML = `
      <div style="border: 1px solid var(--border-subtle); border-radius: var(--radius-sm); background: var(--bg-surface); overflow: hidden;">
        <div style="padding: 8px 12px; background: var(--bg-subtle); border-bottom: 1px solid var(--border-subtle); display: flex; align-items: center; justify-content: space-between; font-size: 0.8rem;">
          <div style="font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 180px;">
            ${sanitizeHtml(this.currentDoc)}
          </div>
          <div style="display: flex; align-items: center; gap: 6px;">
            <button type="button" class="btn btn-ghost btn-sm prev-page-btn" ${this.currentPage <= 1 ? 'disabled' : ''}>&larr;</button>
            <span style="font-family: var(--font-mono); font-size: 0.78rem;">p. ${this.currentPage}</span>
            <button type="button" class="btn btn-ghost btn-sm next-page-btn" ${this.currentPage >= totalPages ? 'disabled' : ''}>&rarr;</button>
          </div>
        </div>
        <div style="padding: 12px; font-size: 0.82rem; line-height: 1.6; max-height: 280px; overflow-y: auto; color: var(--text-secondary); white-space: pre-wrap; font-family: var(--font-sans);">
          ${sanitizeHtml(pageContent)}
        </div>
      </div>
    `;

    const prevBtn = this.container.querySelector('.prev-page-btn');
    const nextBtn = this.container.querySelector('.next-page-btn');

    if (prevBtn) {
      prevBtn.onclick = () => {
        if (this.currentPage > 1) this.loadDocPage(this.currentDoc, this.currentPage - 1);
      };
    }
    if (nextBtn) {
      nextBtn.onclick = () => {
        this.loadDocPage(this.currentDoc, this.currentPage + 1);
      };
    }
  }
}
