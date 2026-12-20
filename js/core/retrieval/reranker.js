export async function rerankWithLLM(query, candidates, llmCall, topK = 4) {
  if (!candidates || candidates.length <= 1 || !llmCall) {
    return candidates;
  }

  try {
    const formattedCandidates = candidates.map((c, i) => `[${i + 1}] ${c.chunk.text.slice(0, 300)}`).join('\n\n');

    const prompt = `You are an expert retrieval judge. Given the question and candidate passages, rate the relevance of each passage on a scale from 0 to 10 (10 = directly answers the question, 0 = completely irrelevant).
Question: "${query}"

Candidates:
${formattedCandidates}

Return JSON strictly in the format: [{"id": 1, "score": 9.5}, {"id": 2, "score": 4.0}, ...]
Scores only:`;

    const response = await llmCall(prompt);
    const jsonMatch = response.match(/\[\s*\{[\s\S]*\}\s*\]/);

    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      const scored = candidates.map((cand, idx) => {
        const item = parsed.find(p => p.id === idx + 1);
        const rerankScore = item ? Number(item.score) / 10 : cand.score;
        return {
          ...cand,
          score: rerankScore,
          rerankScore
        };
      });

      return scored.sort((a, b) => b.score - a.score).slice(0, topK);
    }
  } catch (err) {
    console.warn('LLM reranking failed, keeping initial ranking:', err);
  }

  return candidates.slice(0, topK);
}
