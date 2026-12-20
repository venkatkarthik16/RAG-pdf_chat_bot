export async function judgeAnswer({
  question,
  answer,
  groundTruth = '',
  contextTexts = [],
  llmCall
}) {
  if (!llmCall) {
    return { verdict: 'Unknown', score: 0, reasoning: 'Judge LLM not available' };
  }

  const prompt = `You are an expert impartial evaluation judge assessing a RAG chatbot answer.

QUESTION:
${question}

${groundTruth ? `EXPECTED GROUND TRUTH:\n${groundTruth}\n` : ''}

${contextTexts.length > 0 ? `RETRIEVED CONTEXT:\n${contextTexts.slice(0, 3).join('\n---\n')}\n` : ''}

MODEL GENERATED ANSWER:
${answer}

Analyze the answer for factual correctness, completeness, and adherence to the evidence.
Assign one of three verdicts:
- "Correct": The answer is factually accurate, answers the question, and does not hallucinate.
- "Partially Correct": The answer contains accurate elements but misses crucial details or has minor inaccuracies.
- "Incorrect": The answer contradicts the evidence, hallucinates, or fails to answer the question.

Respond STRICTLY in valid JSON format:
{
  "verdict": "Correct" | "Partially Correct" | "Incorrect",
  "score": 1.0 | 0.5 | 0.0,
  "reasoning": "1-2 sentence justification"
}`;

  try {
    const raw = await llmCall(prompt);
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      return {
        verdict: parsed.verdict || 'Partially Correct',
        score: Number.isFinite(Number(parsed.score)) ? Number(parsed.score) : 0.5,
        reasoning: parsed.reasoning || ''
      };
    }
  } catch (err) {
    console.warn('Judge evaluation failed:', err);
  }

  return {
    verdict: 'Unknown',
    score: 0.5,
    reasoning: 'Automated evaluation parsing fallback'
  };
}
