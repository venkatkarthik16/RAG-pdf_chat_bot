import { sanitizeHtml, unescapeHtml } from '../../utils/fileHelpers.js';

const CITATION = /\[([^,\]]+),\s*(?:p\.|pp\.|page)\s*(\d+)(?:\s*[-\u2013]\s*\d+)?\]/gi;

const DOC_ICON = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align: middle;"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline></svg>';

// Expects text that is already HTML-escaped, turns [Doc.pdf, p. 3] into a clickable chip
export function formatCitations(escapedHtml) {
  if (!escapedHtml) return '';
  return escapedHtml.replace(CITATION, (_, rawDoc, page) => {
    const doc = unescapeHtml(rawDoc.trim());
    return `<button type="button" class="citation-chip" data-citation-doc="${encodeURIComponent(doc)}" data-citation-page="${page}">${DOC_ICON}<span>${sanitizeHtml(doc)}, p. ${page}</span></button>`;
  });
}

function inline(escaped) {
  return escaped
    .split(/(`[^`\n]+`)/)
    .map((part, i) => {
      if (i % 2 === 1) return `<code>${part.slice(1, -1)}</code>`;
      return part
        .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
        .replace(/(^|[^*\w])\*(?!\s)([^*\n]+?)(?<!\s)\*(?![*\w])/g, '$1<em>$2</em>');
    })
    .join('');
}

function renderBlocks(text) {
  const lines = sanitizeHtml(text).split('\n');
  const out = [];
  let paragraph = [];
  let list = null;
  let quote = [];

  const flushParagraph = () => {
    if (paragraph.length) out.push(`<p>${paragraph.map(inline).join('<br/>')}</p>`);
    paragraph = [];
  };
  const flushList = () => {
    if (list) out.push(`<${list.tag}>${list.items.map((li) => `<li>${inline(li)}</li>`).join('')}</${list.tag}>`);
    list = null;
  };
  const flushQuote = () => {
    if (quote.length) out.push(`<blockquote>${quote.map(inline).join('<br/>')}</blockquote>`);
    quote = [];
  };
  const flushAll = () => { flushParagraph(); flushList(); flushQuote(); };

  for (const line of lines) {
    const heading = line.match(/^(#{1,3})\s+(.*)$/);
    const bullet = line.match(/^\s*[-*]\s+(.*)$/);
    const numbered = line.match(/^\s*\d+[.)]\s+(.*)$/);
    const quoted = line.match(/^&gt;\s?(.*)$/);

    if (!line.trim()) {
      flushAll();
    } else if (heading) {
      flushAll();
      out.push(`<h${heading[1].length}>${inline(heading[2])}</h${heading[1].length}>`);
    } else if (bullet || numbered) {
      flushParagraph();
      flushQuote();
      const tag = bullet ? 'ul' : 'ol';
      if (list && list.tag !== tag) flushList();
      list = list || { tag, items: [] };
      list.items.push((bullet || numbered)[1]);
    } else if (quoted) {
      flushParagraph();
      flushList();
      quote.push(quoted[1]);
    } else {
      flushList();
      flushQuote();
      paragraph.push(line);
    }
  }
  flushAll();

  return formatCitations(out.join('\n'));
}

export function renderMarkdown(markdown) {
  if (!markdown) return '';

  const html = [];
  const fence = /```[\w-]*\n([\s\S]*?)```/g;
  let last = 0;
  let match;

  while ((match = fence.exec(markdown))) {
    html.push(renderBlocks(markdown.slice(last, match.index)));
    html.push(`<pre><code>${sanitizeHtml(match[1].trim())}</code></pre>`);
    last = fence.lastIndex;
  }
  html.push(renderBlocks(markdown.slice(last)));

  return html.join('\n');
}
