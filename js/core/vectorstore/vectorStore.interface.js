export class VectorStoreInterface {
  async add(chunks) {
    throw new Error('Method add() not implemented.');
  }

  async search(queryEmbedding, { topK = 4, minScore = 0.0, documentIds = null } = {}) {
    throw new Error('Method search() not implemented.');
  }

  async deleteByDocument(docId) {
    throw new Error('Method deleteByDocument() not implemented.');
  }

  async listByDocument(docId) {
    throw new Error('Method listByDocument() not implemented.');
  }

  async clear() {
    throw new Error('Method clear() not implemented.');
  }
}
