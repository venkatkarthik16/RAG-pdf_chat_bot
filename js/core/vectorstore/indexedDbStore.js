import { VectorStoreInterface } from './vectorStore.interface.js';
import { getDatabase } from '../../storage/db.js';
import { cosineSimilarity } from '../../utils/vector.js';

export class IndexedDbVectorStore extends VectorStoreInterface {
  async add(chunks) {
    const db = await getDatabase();
    const tx = db.transaction('chunks', 'readwrite');
    for (const chunk of chunks) {
      await tx.store.put(chunk);
    }
    await tx.done;
  }

  async search(queryEmbedding, { topK = 4, minScore = 0.0, documentIds = null } = {}) {
    const db = await getDatabase();
    const allChunks = await db.getAll('chunks');

    const validChunks = allChunks.filter(chunk => {
      if (!chunk.embedding || chunk.embedding.length === 0) return false;
      if (documentIds && documentIds.length > 0) {
        return documentIds.includes(chunk.docId);
      }
      return true;
    });

    const scored = validChunks.map(chunk => {
      const score = cosineSimilarity(queryEmbedding, chunk.embedding);
      return { chunk, score };
    });

    return scored
      .filter(item => item.score >= minScore)
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);
  }

  async deleteByDocument(docId) {
    const db = await getDatabase();
    const tx = db.transaction('chunks', 'readwrite');
    const index = tx.store.index('by_docId');
    let cursor = await index.openCursor(docId);
    while (cursor) {
      await cursor.delete();
      cursor = await cursor.continue();
    }
    await tx.done;
  }

  async listByDocument(docId) {
    const db = await getDatabase();
    const index = db.transaction('chunks').store.index('by_docId');
    return await index.getAll(docId);
  }

  async clear() {
    const db = await getDatabase();
    await db.clear('chunks');
  }
}

export const indexedDbVectorStore = new IndexedDbVectorStore();
