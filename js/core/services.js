import { GeminiClient } from './generation/geminiClient.js';
import { GeminiEmbedder } from './embeddings/geminiEmbedder.js';
import { settingsStore } from '../storage/settingsStore.js';

export function makeClient() {
  return new GeminiClient({ apiKey: settingsStore.getApiKey() });
}

export function makeEmbedder() {
  return new GeminiEmbedder({
    apiKey: settingsStore.getApiKey(),
    model: settingsStore.get('embeddingModel')
  });
}

// One-shot text completion used for query rewriting, reranking, judging, etc.
export function makeLlmCall(model) {
  const client = makeClient();
  return async (prompt) => {
    const res = await client.generate({
      model: model || settingsStore.get('generationModel'),
      contents: [{ role: 'user', parts: [{ text: prompt }] }]
    });
    return res.text;
  };
}
