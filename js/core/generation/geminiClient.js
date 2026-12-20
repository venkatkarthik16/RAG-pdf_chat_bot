import { withExponentialBackoff } from '../../utils/errors.js';
import { geminiLimiter } from '../../utils/rateLimiter.js';

const API = '/api/gemini';

// Gemini can come back with HTTP 200 and no text (safety block, empty candidate)
function explainEmptyResponse(data) {
  const blocked = data?.promptFeedback?.blockReason;
  if (blocked) return `The prompt was blocked (${blocked}).`;
  const reason = data?.candidates?.[0]?.finishReason;
  if (reason && reason !== 'STOP' && reason !== 'MAX_TOKENS') return `Generation stopped: ${reason}.`;
  return 'The model returned an empty response.';
}

function textOf(data) {
  const parts = data?.candidates?.[0]?.content?.parts;
  return Array.isArray(parts) ? parts.map((p) => p.text || '').join('') : '';
}

async function failFrom(res, fallback) {
  const body = await res.json().catch(() => ({}));
  const err = new Error(body?.error?.message || `${fallback} (${res.status})`);
  err.status = res.status;
  const retryAfter = Number(res.headers.get('retry-after'));
  if (retryAfter > 0) err.retryAfterSeconds = retryAfter;
  return err;
}

export class GeminiClient {
  // apiKey is optional: without one the server falls back to GEMINI_API_KEY from .env
  constructor({ apiKey = '' } = {}) {
    this.apiKey = apiKey;
  }

  headers() {
    const h = { 'Content-Type': 'application/json' };
    if (this.apiKey) h['x-goog-api-key'] = this.apiKey;
    return h;
  }

  buildBody({ model, systemInstruction, contents, generationConfig = {} }) {
    const body = {
      model,
      contents,
      generationConfig: {
        temperature: 0.2,
        topP: 0.95,
        maxOutputTokens: 2048,
        ...generationConfig
      }
    };
    if (systemInstruction) body.systemInstruction = { parts: [{ text: systemInstruction }] };
    return body;
  }

  async generate({ model = 'gemini-3.5-flash-lite', systemInstruction = '', contents = [], generationConfig = {}, onRetry = null }) {
    const body = this.buildBody({ model, systemInstruction, contents, generationConfig });

    return withExponentialBackoff(async () => {
      await geminiLimiter.acquire();
      const res = await fetch(`${API}/generate`, { method: 'POST', headers: this.headers(), body: JSON.stringify(body) });
      if (!res.ok) throw await failFrom(res, 'Gemini request failed');

      const data = await res.json();
      const text = textOf(data);
      if (!text) throw new Error(explainEmptyResponse(data));
      return { text, usageMetadata: data.usageMetadata || {} };
    }, { onRetry });
  }

  async stream({ model = 'gemini-3.5-flash-lite', systemInstruction = '', contents = [], generationConfig = {}, onChunk = null, onRetry = null }) {
    const body = this.buildBody({ model, systemInstruction, contents, generationConfig });

    return withExponentialBackoff(async () => {
      await geminiLimiter.acquire();
      const res = await fetch(`${API}/stream`, { method: 'POST', headers: this.headers(), body: JSON.stringify(body) });
      if (!res.ok) throw await failFrom(res, 'Gemini stream failed');

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let fullText = '';
      let usageMetadata = {};
      let lastEvent = null;
      let buffer = '';

      const handleLine = (line) => {
        if (!line.startsWith('data:')) return;
        const json = line.slice(5).trim();
        if (!json) return;
        let event;
        try {
          event = JSON.parse(json);
        } catch {
          return;
        }
        lastEvent = event;
        const piece = textOf(event);
        if (piece) {
          fullText += piece;
          onChunk?.({ text: piece, fullText });
        }
        if (event.usageMetadata) usageMetadata = event.usageMetadata;
      };

      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';
        lines.forEach(handleLine);
      }
      handleLine(buffer);

      if (!fullText) throw new Error(explainEmptyResponse(lastEvent));
      return { fullText, usageMetadata };
    }, { onRetry });
  }
}
