export const DEFAULT_SETTINGS = {
  // Model Settings
  generationModel: 'gemini-3.5-flash-lite',
  embeddingModel: 'gemini-embedding-001',
  judgeModel: 'gemini-3.5-flash-lite',
  // cheap model for background work: query rewriting, follow-ups, summaries
  helperModel: 'gemini-3.1-flash-lite',
  temperature: 0.2,
  topP: 0.95,
  maxOutputTokens: 4096,

  // Retrieval Settings
  topK: 4,
  similarityThreshold: 0.4, // best cosine match below this means "not found in your documents"
  retrievalMode: 'hybrid', // 'hybrid' | 'vector' | 'bm25'
  hybridWeight: 0.5, // 0 = all bm25, 1 = all vector
  mmrLambda: 0.7, // 1 = pure relevance, 0 = pure diversity
  useMmr: true,
  useReranker: false,
  useQueryRewriter: true,
  useHyde: false, // Hypothetical Document Embeddings

  // Chunking Defaults
  chunkStrategy: 'recursive',
  chunkSize: 512,
  chunkOverlap: 64,
  enableOcrFallback: true,

  // Vector Store
  vectorStore: 'indexeddb',

  // UI & Theme
  theme: 'light', // 'light' | 'dark' | 'system'
  inspectorOpen: true,

  // requests per minute; the free tier allows about 10 for Flash
  rpmLimit: 10
};
