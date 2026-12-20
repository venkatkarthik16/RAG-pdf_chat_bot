import { makeClient } from '../core/services.js';
import { settingsStore } from '../storage/settingsStore.js';
import { buildRagPrompt } from '../core/generation/promptBuilder.js';
import { judgeAnswer } from './llmJudge.js';

export async function runModelComparison({
  question,
  retrievedChunks = [],
  modelIds = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'],
  groundTruth = ''
}) {
  const client = makeClient();
  const { systemInstruction, contents } = buildRagPrompt(question, retrievedChunks);

  const promises = modelIds.map(async (modelId) => {
    const startTime = performance.now();
    try {
      const response = await client.generate({
        model: modelId,
        systemInstruction,
        contents,
        generationConfig: { temperature: 0.1 }
      });

      const latencyMs = Math.round(performance.now() - startTime);

      // Run judge on response
      const judgeResult = await judgeAnswer({
        question,
        answer: response.text,
        groundTruth,
        contextTexts: retrievedChunks.map(c => c.text),
        llmCall: (prompt) => client.generate({ model: settingsStore.get('judgeModel'), contents: [{ role: 'user', parts: [{ text: prompt }] }] }).then(r => r.text)
      });

      return {
        modelId,
        text: response.text,
        latencyMs,
        tokensIn: response.usageMetadata?.promptTokenCount || 0,
        tokensOut: response.usageMetadata?.candidatesTokenCount || 0,
        totalTokens: response.usageMetadata?.totalTokenCount || 0,
        judge: judgeResult,
        status: 'success'
      };
    } catch (err) {
      return {
        modelId,
        text: `Error: ${err.message}`,
        latencyMs: Math.round(performance.now() - startTime),
        tokensIn: 0,
        tokensOut: 0,
        judge: { verdict: 'Incorrect', score: 0, reasoning: err.message },
        status: 'error'
      };
    }
  });

  return await Promise.all(promises);
}
