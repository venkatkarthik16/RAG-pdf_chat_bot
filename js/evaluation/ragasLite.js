// Scores are 0..1, or null when the judge reply could not be parsed. Failures are not
// replaced with made-up numbers.
function clampScore(value) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : null;
}

export async function evaluateFaithfulness(answer, contextTexts, llmCall) {
  if (!answer || contextTexts.length === 0 || !llmCall) return null;

  const prompt = `You are evaluating Faithfulness in a RAG pipeline.
Given the retrieved context and the generated answer, determine what proportion of statements in the answer can be directly inferred from the context.
Penalize external knowledge or hallucination.

CONTEXT:
${contextTexts.slice(0, 3).join('\n---\n')}

ANSWER:
${answer}

Return JSON strictly:
{
  "faithfulnessScore": 0.0 to 1.0,
  "unsupportedClaims": ["claim 1", ...]
}`;

  try {
    const raw = await llmCall(prompt);
    const match = raw.match(/\{[\s\S]*\}/);
    if (match) {
      const data = JSON.parse(match[0]);
      return clampScore(data.faithfulnessScore);
    }
  } catch (e) {
    console.warn('Faithfulness evaluation fallback:', e);
  }
  return null;
}

export async function evaluateAnswerRelevance(question, answer, llmCall) {
  if (!question || !answer || !llmCall) return null;

  const prompt = `Evaluate Answer Relevance on a 0.0 to 1.0 scale.
Does this answer directly address what was asked in the question?

QUESTION: "${question}"
ANSWER: "${answer}"

Return JSON strictly:
{ "relevanceScore": 0.0 to 1.0 }`;

  try {
    const raw = await llmCall(prompt);
    const match = raw.match(/\{[\s\S]*\}/);
    if (match) {
      const data = JSON.parse(match[0]);
      return clampScore(data.relevanceScore);
    }
  } catch (e) {
    console.warn('Relevance evaluation fallback:', e);
  }
  return null;
}

export async function evaluateContextPrecision(contextTexts, groundTruth, llmCall) {
  if (contextTexts.length === 0 || !groundTruth || !llmCall) return null;

  const chunksFormatted = contextTexts.map((c, i) => `[Rank ${i + 1}]: ${c.slice(0, 200)}`).join('\n');
  const prompt = `Evaluate Context Precision for RAG retrieval.
Given the expected ground truth and the ranked retrieved passages, which ranks are truly relevant?
Ground Truth: "${groundTruth}"

Passages:
${chunksFormatted}

Return JSON strictly with the binary relevance for each rank:
{
  "relevantRanks": [1, 2],
  "precisionScore": 0.0 to 1.0
}`;

  try {
    const raw = await llmCall(prompt);
    const match = raw.match(/\{[\s\S]*\}/);
    if (match) {
      const data = JSON.parse(match[0]);
      return clampScore(data.precisionScore);
    }
  } catch (e) {
    console.warn('Precision evaluation fallback:', e);
  }
  return null;
}

export async function evaluateContextRecall(contextTexts, groundTruth, llmCall) {
  if (contextTexts.length === 0 || !groundTruth || !llmCall) return null;

  const prompt = `Evaluate Context Recall for RAG retrieval.
Does the retrieved context contain all the essential factual elements mentioned in the ground truth?

GROUND TRUTH: "${groundTruth}"

CONTEXT:
${contextTexts.slice(0, 3).join('\n---\n')}

Return JSON strictly:
{ "recallScore": 0.0 to 1.0 }`;

  try {
    const raw = await llmCall(prompt);
    const match = raw.match(/\{[\s\S]*\}/);
    if (match) {
      const data = JSON.parse(match[0]);
      return clampScore(data.recallScore);
    }
  } catch (e) {
    console.warn('Recall evaluation fallback:', e);
  }
  return null;
}
