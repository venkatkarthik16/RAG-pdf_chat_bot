export class EmbedderInterface {
  async embedQuery(text) {
    throw new Error('Method embedQuery() must be implemented.');
  }

  async embedDocuments(texts, onProgress) {
    throw new Error('Method embedDocuments() must be implemented.');
  }
}
