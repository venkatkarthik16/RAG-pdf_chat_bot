const STOP_WORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'but', 'by', 'for', 'if', 'in',
  'into', 'is', 'it', 'no', 'not', 'of', 'on', 'or', 'such', 'that', 'the',
  'their', 'then', 'there', 'these', 'they', 'this', 'to', 'was', 'will', 'with'
]);

export function tokenize(text) {
  if (!text || typeof text !== 'string') return [];
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s-]/gu, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOP_WORDS.has(t));
}

export class BM25Index {
  constructor({ k1 = 1.2, b = 0.75 } = {}) {
    this.k1 = k1;
    this.b = b;
    this.reset();
  }

  reset() {
    this.corpusSize = 0;
    this.avgDocLength = 0;
    this.docLengths = new Map();
    this.postings = new Map(); // term -> Map(chunkId -> term frequency)
    this.documents = new Map();
  }

  buildIndex(chunks) {
    this.reset();
    this.corpusSize = chunks.length;
    let totalLength = 0;

    for (const chunk of chunks) {
      const tokens = tokenize(chunk.text);
      this.docLengths.set(chunk.id, tokens.length);
      this.documents.set(chunk.id, chunk);
      totalLength += tokens.length;

      for (const token of tokens) {
        let posting = this.postings.get(token);
        if (!posting) this.postings.set(token, (posting = new Map()));
        posting.set(chunk.id, (posting.get(chunk.id) || 0) + 1);
      }
    }

    this.avgDocLength = this.corpusSize ? totalLength / this.corpusSize : 0;
  }

  search(query, { topK = 10, documentIds = null } = {}) {
    if (this.corpusSize === 0) return [];
    const terms = [...new Set(tokenize(query))];
    const allowed = documentIds?.length ? new Set(documentIds) : null;
    const scores = new Map();

    for (const term of terms) {
      const posting = this.postings.get(term);
      if (!posting) continue;

      const df = posting.size;
      const idf = Math.log(1 + (this.corpusSize - df + 0.5) / (df + 0.5));

      for (const [chunkId, tf] of posting) {
        if (allowed && !allowed.has(this.documents.get(chunkId).docId)) continue;
        const len = this.docLengths.get(chunkId);
        const norm = tf + this.k1 * (1 - this.b + this.b * (len / (this.avgDocLength || 1)));
        scores.set(chunkId, (scores.get(chunkId) || 0) + idf * ((tf * (this.k1 + 1)) / norm));
      }
    }

    return [...scores]
      .map(([id, score]) => ({ chunk: this.documents.get(id), score }))
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);
  }
}
