export class RagError extends Error {
  constructor(message, code = 'RAG_ERROR', details = null) {
    super(message);
    this.name = 'RagError';
    this.code = code;
    this.details = details;
  }
}

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function isRetryable(err) {
  if (err?.status === 429 || (err?.status >= 500 && err.status < 600)) return true;
  // fetch() rejects with a TypeError when the network or the local server is down
  return err instanceof TypeError;
}

// Retries 429s, 5xx and network blips with exponential backoff.
// onRetry({ attempt, maxRetries, waitSeconds }) lets the UI show a countdown.
export async function withExponentialBackoff(fn, { maxRetries = 4, initialDelayMs = 2000, onRetry = null } = {}) {
  let delay = initialDelayMs;

  for (let attempt = 1; ; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if (attempt > maxRetries || !isRetryable(err)) throw err;

      const jitter = Math.random() * 500;
      const serverWait = err.retryAfterSeconds ? err.retryAfterSeconds * 1000 : 0;
      const waitMs = Math.round(Math.max(delay + jitter, serverWait));

      if (onRetry) onRetry({ attempt, maxRetries, waitSeconds: Math.ceil(waitMs / 1000) });
      await sleep(waitMs);
      delay *= 2;
    }
  }
}
