export function reciprocalRankFusion(
  vectorResults = [],
  bm25Results = [],
  { k = 60, vectorWeight = 0.5, topK = 4 } = {}
) {
  const merged = new Map();
  const bm25Weight = 1 - vectorWeight;

  // Process vector results
  vectorResults.forEach((item, index) => {
    const rank = index + 1;
    const rrfScore = vectorWeight * (1 / (k + rank));
    merged.set(item.chunk.id, {
      chunk: item.chunk,
      score: rrfScore,
      vectorScore: item.score,
      bm25Score: 0,
      vectorRank: rank
    });
  });

  // Process BM25 results
  bm25Results.forEach((item, index) => {
    const rank = index + 1;
    const rrfScore = bm25Weight * (1 / (k + rank));
    if (merged.has(item.chunk.id)) {
      const entry = merged.get(item.chunk.id);
      entry.score += rrfScore;
      entry.bm25Score = item.score;
      entry.bm25Rank = rank;
    } else {
      merged.set(item.chunk.id, {
        chunk: item.chunk,
        score: rrfScore,
        vectorScore: 0,
        bm25Score: item.score,
        bm25Rank: rank
      });
    }
  });

  return Array.from(merged.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}
