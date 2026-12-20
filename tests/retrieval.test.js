import test from 'node:test';
import assert from 'node:assert/strict';
import { cosineSimilarity, l2Normalize } from '../js/utils/vector.js';
import { BM25Index, tokenize } from '../js/core/retrieval/bm25.js';
import { reciprocalRankFusion } from '../js/core/retrieval/hybridSearch.js';
import { maximalMarginalRelevance } from '../js/core/retrieval/mmr.js';

test('cosine similarity of identical and orthogonal vectors', () => {
  assert.ok(Math.abs(cosineSimilarity([1, 0, 0], [1, 0, 0]) - 1) < 1e-9);
  assert.equal(cosineSimilarity([1, 0, 0], [0, 1, 0]), 0);
  assert.equal(cosineSimilarity([1, 2], [1, 2, 3]), 0);
});

test('l2Normalize returns a unit vector', () => {
  const v = l2Normalize([3, 4]);
  assert.ok(Math.abs(Math.hypot(...v) - 1) < 1e-9);
});

test('tokenizer drops stop words and keeps non-latin letters', () => {
  const tokens = tokenize('The quick fox jumps over cafés und जानकारी');
  assert.ok(!tokens.includes('the'));
  assert.ok(tokens.includes('fox'));
  assert.ok(tokens.includes('cafés'));
  assert.ok(tokens.includes('जानकारी'));
});

test('BM25 ranks the matching chunk first and respects document scope', () => {
  const index = new BM25Index();
  index.buildIndex([
    { id: 'a', docId: 'd1', text: 'Operating profit grew fifteen percent year over year.' },
    { id: 'b', docId: 'd2', text: 'The engineering team refactored the database layer.' },
    { id: 'c', docId: 'd2', text: 'Profit margins were stable.' }
  ]);

  assert.equal(index.search('operating profit')[0].chunk.id, 'a');
  assert.deepEqual(index.search('profit', { documentIds: ['d2'] }).map((r) => r.chunk.id), ['c']);
  assert.deepEqual(index.search('unrelated zebra'), []);
});

test('reciprocal rank fusion boosts chunks found by both rankers', () => {
  const chunk = (id) => ({ id });
  const vector = [{ chunk: chunk('x'), score: 0.9 }, { chunk: chunk('y'), score: 0.8 }];
  const keyword = [{ chunk: chunk('y'), score: 5 }, { chunk: chunk('z'), score: 4 }];
  const merged = reciprocalRankFusion(vector, keyword, { topK: 3 });
  assert.equal(merged[0].chunk.id, 'y');
  assert.equal(merged.length, 3);
});

test('MMR keeps the best hit and avoids a near-duplicate', () => {
  const mk = (id, score, embedding) => ({ chunk: { id, embedding }, score });
  const picked = maximalMarginalRelevance(
    [mk('a', 0.02, [1, 0]), mk('b', 0.019, [1, 0.01]), mk('c', 0.015, [0, 1])],
    { lambda: 0.5, topK: 2 }
  );
  assert.equal(picked[0].chunk.id, 'a');
  assert.equal(picked[1].chunk.id, 'c');
});
