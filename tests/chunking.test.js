import test from 'node:test';
import assert from 'node:assert/strict';
import { chunkFixedSize } from '../js/core/chunkers/fixedSize.js';
import { chunkRecursive } from '../js/core/chunkers/recursive.js';
import { chunkSentence } from '../js/core/chunkers/sentence.js';
import { chunkPageBased } from '../js/core/chunkers/pageBased.js';

test('fixed size chunker covers the whole page with overlap', () => {
  const chunks = chunkFixedSize([{ pageNumber: 1, text: 'A'.repeat(1200) }], { chunkSize: 500, chunkOverlap: 50 });
  assert.ok(chunks.length >= 3);
  assert.ok(chunks.every((c) => c.text.length <= 500 && c.pageNumber === 1));
});

test('recursive chunker splits on paragraph boundaries', () => {
  const text = 'First paragraph with details.\n\nSecond paragraph, another topic.\n\nThird paragraph, a summary.';
  const chunks = chunkRecursive([{ pageNumber: 2, text }], { chunkSize: 60, chunkOverlap: 0 });
  assert.ok(chunks.length >= 3);
  assert.ok(chunks.every((c) => c.text.length <= 60));
  assert.equal(chunks[0].pageNumber, 2);
});

test('sentence chunker never cuts a sentence in half', () => {
  const text = 'One short sentence. Another short sentence. A third short sentence here.';
  const chunks = chunkSentence([{ pageNumber: 1, text }], { chunkSize: 45, chunkOverlap: 0 });
  assert.ok(chunks.every((c) => /[.!?]$/.test(c.text)));
});

test('page based chunker skips empty pages', () => {
  const chunks = chunkPageBased([{ pageNumber: 1, text: 'hello' }, { pageNumber: 2, text: '  ' }]);
  assert.equal(chunks.length, 1);
});
