import { sanitizeHtml } from '../../utils/fileHelpers.js';

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Splits on the query terms first and escapes each piece, so highlighting can't break entities
export function highlightKeywords(text, query) {
  if (!text) return '';
  const terms = (query || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s-]/gu, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 2);

  if (terms.length === 0) return sanitizeHtml(text);

  const pattern = new RegExp(`(${terms.map(escapeRegex).join('|')})`, 'gi');
  return text
    .split(pattern)
    .map((piece, i) => (i % 2 === 1 ? `<mark class="hit">${sanitizeHtml(piece)}</mark>` : sanitizeHtml(piece)))
    .join('');
}

export function renderCitationCard(chunk, index, query = '') {
  const docName = chunk.docName || 'Document';
  const page = chunk.pageNumber || 1;
  const match = typeof chunk.similarity === 'number' ? Math.round(chunk.similarity * 100) : null;
  const excerpt = highlightKeywords(chunk.text.slice(0, 360), query);

  return `
    <div class="card source-card" data-chunk-id="${sanitizeHtml(chunk.id)}">
      <div class="source-card-head">
        <span class="badge badge-accent mono">#${index + 1} &middot; page ${page}</span>
        ${match !== null ? `<span class="badge badge-default mono" title="Cosine similarity to the question">${match}% similar</span>` : ''}
      </div>
      <div class="source-card-doc">${sanitizeHtml(docName)}</div>
      <div class="source-card-text">${excerpt}${chunk.text.length > 360 ? '&hellip;' : ''}</div>
      <div class="source-card-foot">
        <button type="button" class="btn btn-ghost btn-sm jump-pdf-btn" data-doc="${encodeURIComponent(docName)}" data-page="${page}">View page ${page}</button>
      </div>
    </div>
  `;
}
