import { EmbedderInterface } from './embedder.interface.js';
import { TASK_TYPES } from '../../config/constants.js';
import { getDatabase } from '../../storage/db.js';
import { calculateHash } from '../../utils/fileHelpers.js';
import { withExponentialBackoff, sleep } from '../../utils/errors.js';
import { geminiLimiter } from '../../utils/rateLimiter.js';
import { l2Normalize } from '../../utils/vector.js';
import { chunkArray } from './batcher.js';

const API = '/api/gemini/embed';
const DIMENSIONS = 768;
const BATCH_SIZE = 20;

export class GeminiEmbedder extends EmbedderInterface {
  constructor({ apiKey = '', model = 'gemini-embedding-001' } = {}) {
    super();
    this.apiKey = apiKey;
    this.model = model;
    this.dimensions = DIMENSIONS;
  }

  headers() {
    const h = { 'Content-Type': 'application/json' };
    if (this.apiKey) h['x-goog-api-key'] = this.apiKey;
    return h;
  }

  entry(text, taskType) {
    return {
      model: `models/${this.model}`,
      content: { parts: [{ text }] },
      taskType,
      outputDimensionality: this.dimensions
    };
  }

  async post(method, payload, onRetry) {
    return withExponentialBackoff(async () => {
      await geminiLimiter.acquire();
      const res = await fetch(API, {
        method: 'POST',
        headers: this.headers(),
        body: JSON.stringify({ model: this.model, method, payload })
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        const err = new Error(body?.error?.message || `Embedding request failed (${res.status})`);
        err.status = res.status;
        const retryAfter = Number(res.headers.get('retry-after'));
        if (retryAfter > 0) err.retryAfterSeconds = retryAfter;
        throw err;
      }
      return res.json();
    }, { onRetry });
  }

  async embedQuery(text, { onRetry = null } = {}) {
    const data = await this.post('embedContent', this.entry(text.trim(), TASK_TYPES.QUERY), onRetry);
    const values = data?.embedding?.values;
    if (!values?.length) throw new Error('Embedding response was empty.');
    return l2Normalize(values);
  }

  // Cache key includes model and size so switching either never reuses old vectors
  cacheKey(hash) {
    return `${this.model}:${this.dimensions}:${hash}`;
  }

  async embedDocuments(chunks, { onProgress = null, onRetry = null } = {}) {
    const db = await getDatabase();
    const results = new Array(chunks.length);
    const missing = [];

    for (let i = 0; i < chunks.length; i++) {
      const hash = chunks[i].hash || (await calculateHash(chunks[i].text));
      const cached = await db.get('embeddingCache', this.cacheKey(hash));
      if (cached?.embedding) results[i] = cached.embedding;
      else missing.push({ index: i, text: chunks[i].text, hash });
    }

    let done = chunks.length - missing.length;
    if (missing.length === 0) {
      onProgress?.({ completed: done, total: chunks.length, status: 'Embeddings loaded from cache' });
      return results;
    }

    const batches = chunkArray(missing, BATCH_SIZE);
    for (let b = 0; b < batches.length; b++) {
      const batch = batches[b];
      onProgress?.({
        completed: done,
        total: chunks.length,
        status: `Embedding chunks ${done + 1} to ${done + batch.length} of ${chunks.length}`
      });

      const data = await this.post(
        'batchEmbedContents',
        { requests: batch.map((item) => this.entry(item.text, TASK_TYPES.DOCUMENT)) },
        onRetry
      );

      const vectors = (data?.embeddings || []).map((e) => e.values);
      if (vectors.length !== batch.length || vectors.some((v) => !v?.length)) {
        throw new Error('Gemini returned fewer embeddings than requested.');
      }

      const tx = db.transaction('embeddingCache', 'readwrite');
      batch.forEach((item, i) => {
        const vec = l2Normalize(vectors[i]);
        results[item.index] = vec;
        tx.store.put({ hash: this.cacheKey(item.hash), embedding: vec });
      });
      await tx.done;

      done += batch.length;
      if (b < batches.length - 1) await sleep(250);
    }

    onProgress?.({ completed: chunks.length, total: chunks.length, status: 'Embeddings complete' });
    return results;
  }
}
