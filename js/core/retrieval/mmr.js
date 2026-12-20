import { cosineSimilarity } from '../../utils/vector.js';

// Candidate scores come from different scales (cosine, RRF, BM25), so
// relevance is rescaled to 0..1 before it is traded off against redundancy.
export function maximalMarginalRelevance(candidates, { lambda = 0.7, topK = 4 } = {}) {
  if (!candidates?.length) return [];
  if (candidates.length <= topK) return candidates;

  const top = Math.max(...candidates.map((c) => c.score)) || 1;
  const selected = [candidates[0]];
  const remaining = candidates.slice(1);

  while (selected.length < topK && remaining.length > 0) {
    let bestIndex = 0;
    let bestValue = -Infinity;

    remaining.forEach((cand, i) => {
      let redundancy = 0;
      for (const chosen of selected) {
        redundancy = Math.max(redundancy, cosineSimilarity(cand.chunk.embedding, chosen.chunk.embedding));
      }
      const value = lambda * (cand.score / top) - (1 - lambda) * redundancy;
      if (value > bestValue) {
        bestValue = value;
        bestIndex = i;
      }
    });

    selected.push(remaining.splice(bestIndex, 1)[0]);
  }

  return selected;
}
