import test from 'node:test';
import assert from 'node:assert/strict';
import { renderMarkdown, formatCitations } from '../js/core/generation/citationFormatter.js';
import { highlightKeywords } from '../js/ui/components/citationCard.js';

test('model output cannot inject HTML', () => {
  const html = renderMarkdown('<img src=x onerror=alert(1)> **bold** <script>x</script>');
  assert.ok(!html.includes('<img'));
  assert.ok(!html.includes('<script'));
  assert.ok(html.includes('<strong>bold</strong>'));
});

test('citations become buttons and keep the real document name', () => {
  const html = renderMarkdown('Revenue rose [Q&A Report.pdf, p. 12].');
  assert.ok(html.includes('class="citation-chip"'));
  assert.ok(html.includes(`data-citation-doc="${encodeURIComponent('Q&A Report.pdf')}"`));
  assert.ok(html.includes('data-citation-page="12"'));
});

test('consecutive bullets share one list', () => {
  const html = renderMarkdown('Intro\n\n- one\n- two\n\nOutro');
  assert.equal((html.match(/<ul>/g) || []).length, 1);
  assert.equal((html.match(/<li>/g) || []).length, 2);
});

test('code fences are escaped and left alone', () => {
  const html = renderMarkdown('```\n<b>x</b> [a.pdf, p. 1]\n```');
  assert.ok(html.includes('&lt;b&gt;'));
  assert.ok(!html.includes('citation-chip'));
});

test('formatCitations ignores text without a citation', () => {
  assert.equal(formatCitations('plain text'), 'plain text');
});

test('keyword highlighting does not break escaped entities', () => {
  const html = highlightKeywords('Tom & amp Jerry', 'amp');
  assert.ok(html.includes('Tom &amp; <mark class="hit">amp</mark> Jerry'));
});
