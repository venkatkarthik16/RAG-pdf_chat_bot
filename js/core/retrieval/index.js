import { searchVector } from './vectorSearch.js';
import { BM25Index } from './bm25.js';
import { reciprocalRankFusion } from './hybridSearch.js';
import { maximalMarginalRelevance } from './mmr.js';
import { rewriteQuery } from './queryRewriter.js';
import { generateHypotheticalDocument } from './hyde.js';
import { rerankWithLLM } from './reranker.js';
import { getDatabase } from '../../storage/db.js';
import { cosineSimilarity } from '../../utils/vector.js';

const bm25 = new BM25Index();
let bm25Ready = false;

export async function refreshBm25Index() {
  const db = await getDatabase();
  bm25.buildIndex(await db.getAll('chunks'));
  bm25Ready = true;
}

export async function retrieveContext(rawQuery, {
  embedder,
  settings,
  recentHistory = [],
  documentScope = null,
  llmCall = null
} = {}) {
  const started = performance.now();
  const topK = settings.topK;
  const mode = settings.retrievalMode || 'hybrid';

  let query = rawQuery;
  if (settings.useQueryRewriter && recentHistory.length > 0) {
    query = await rewriteQuery(rawQuery, recentHistory, llmCall);
  }

  if (!bm25Ready) await refreshBm25Index();

  let queryVec = null;
  if (mode !== 'bm25') {
    const embedText = settings.useHyde && llmCall ? await generateHypotheticalDocument(query, llmCall) : query;
    queryVec = await embedder.embedQuery(embedText);
  }

  const vectorHits = queryVec
    ? await searchVector(queryVec, { topK: topK * 3, documentIds: documentScope })
    : [];
  const keywordHits = mode === 'vector'
    ? []
    : bm25.search(query, { topK: topK * 3, documentIds: documentScope });

  let ranked;
  if (mode === 'vector') ranked = vectorHits;
  else if (mode === 'bm25') ranked = keywordHits;
  else {
    ranked = reciprocalRankFusion(vectorHits, keywordHits, {
      k: 60,
      vectorWeight: settings.hybridWeight ?? 0.5,
      topK: topK * 2
    });
  }

  if (settings.useMmr && ranked.length > topK) {
    ranked = maximalMarginalRelevance(ranked, { lambda: settings.mmrLambda ?? 0.7, topK: topK * 2 });
  }

  if (settings.useReranker && llmCall && ranked.length > 1) {
    ranked = await rerankWithLLM(query, ranked, llmCall, topK);
  } else {
    ranked = ranked.slice(0, topK);
  }

  // Cosine similarity is the only score that means the same thing in every
  // mode, so it drives both the "% match" label and the refusal threshold.
  const chunks = ranked.map((r) => ({
    ...r.chunk,
    score: r.score,
    similarity: queryVec ? cosineSimilarity(queryVec, r.chunk.embedding) : null,
    bm25Score: r.bm25Score
  }));

  const maxSimilarity = queryVec && chunks.length ? Math.max(...chunks.map((c) => c.similarity)) : null;
  const threshold = settings.similarityThreshold ?? 0.4;
  const lowConfidence = chunks.length === 0 || (maxSimilarity !== null && maxSimilarity < threshold);

  return {
    chunks,
    effectiveQuery: query,
    retrievalTimeMs: Math.round(performance.now() - started),
    lowConfidence,
    maxSimilarity
  };
}
