export const APP_NAME = 'PageTalk';
export const APP_VERSION = '1.0.0';

export const GEMINI_MODELS = {
  GENERATION: [
    { id: 'gemini-3.5-flash-lite', name: 'Gemini 3.5 Flash-Lite (recommended)' },
    { id: 'gemini-3.8-flash', name: 'Gemini 3.8 Flash (most capable Flash)' },
    { id: 'gemini-3.6-flash', name: 'Gemini 3.6 Flash' },
    { id: 'gemini-3.1-flash-lite', name: 'Gemini 3.1 Flash-Lite' },
    { id: 'gemini-4-hydrogen', name: 'Gemini 4 Hydrogen' }
  ],
  EMBEDDINGS: [
    { id: 'gemini-embedding-001', name: 'gemini-embedding-001 (768 dimensions)', dimension: 768 }
  ],
  JUDGE: [
    { id: 'gemini-3.5-flash-lite', name: 'Gemini 3.5 Flash-Lite' },
    { id: 'gemini-3.8-flash', name: 'Gemini 3.8 Flash' },
    { id: 'gemini-3.6-flash', name: 'Gemini 3.6 Flash' }
  ]
};

export const CHUNKING_STRATEGIES = [
  { id: 'recursive', name: 'Recursive Character (Recommended)', desc: 'Splits on paragraphs, sentences, and words recursively' },
  { id: 'paragraph', name: 'Paragraph-based', desc: 'Preserves natural paragraph boundaries' },
  { id: 'sentence', name: 'Sentence-based', desc: 'Maintains complete grammatical sentences' },
  { id: 'fixedSize', name: 'Fixed Character Size', desc: 'Strict chunk sizes with fixed overlap' },
  { id: 'pageBased', name: 'Page-by-page', desc: '1 chunk per PDF page (ideal for slides/forms)' },
  { id: 'semantic', name: 'Semantic / Header boundary', desc: 'Splits along major headings and thematic sections' },
  { id: 'parentChild', name: 'Parent-Child (Hierarchical)', desc: 'Small child chunks for search, larger parent context for generation' }
];

export const RETRIEVAL_MODES = [
  { id: 'hybrid', name: 'Hybrid (keyword + vector, merged with RRF)' },
  { id: 'vector', name: 'Vector only (cosine similarity)' },
  { id: 'bm25', name: 'Keyword only (BM25)' }
];

export const VECTOR_STORES = [
  { id: 'indexeddb', name: 'IndexedDB (in this browser)', active: true }
];

export const STORAGE_KEYS = {
  API_KEY: 'pagetalk_gemini_api_key',
  SETTINGS: 'pagetalk_settings_v1',
  LEGACY_API_KEY: 'lexicon_gemini_api_key'
};

export const TASK_TYPES = {
  DOCUMENT: 'RETRIEVAL_DOCUMENT',
  QUERY: 'RETRIEVAL_QUERY'
};
