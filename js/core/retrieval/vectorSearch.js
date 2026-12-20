import { indexedDbVectorStore } from '../vectorstore/indexedDbStore.js';

export async function searchVector(queryEmbedding, { topK = 10, minScore = 0.0, documentIds = null } = {}) {
  return await indexedDbVectorStore.search(queryEmbedding, { topK, minScore, documentIds });
}
