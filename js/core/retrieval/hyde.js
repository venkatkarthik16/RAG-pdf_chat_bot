export async function generateHypotheticalDocument(query, llmCall) {
  if (!query || !llmCall) return query;

  try {
    const prompt = `Write a brief, matter-of-fact passage or excerpt from a formal document that answers the following question. Do not add conversational filler.
Question: "${query}"
Passage:`;

    const passage = await llmCall(prompt);
    return passage?.trim() || query;
  } catch (err) {
    console.warn('HyDE generation failed, falling back to original query:', err);
    return query;
  }
}
