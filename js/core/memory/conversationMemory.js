import { countTokens } from '../../utils/tokenCounter.js';

export class ConversationMemory {
  constructor({ maxTokens = 2000, windowSize = 8 } = {}) {
    this.maxTokens = maxTokens;
    this.windowSize = windowSize;
    this.summary = '';
  }

  async prepareContext(messages, summarizerFn = null) {
    if (!messages || messages.length === 0) return [];

    // Keep sliding window
    const recent = messages.slice(-this.windowSize);
    let totalTokens = recent.reduce((sum, m) => sum + countTokens(m.text), 0);

    // If within budget, return directly
    if (totalTokens <= this.maxTokens || recent.length <= 2) {
      return recent;
    }

    // If older messages exist and summarizer is provided, condense older messages
    if (messages.length > this.windowSize && summarizerFn && !this.summary) {
      try {
        const older = messages.slice(0, -this.windowSize);
        const olderText = older.map(m => `${m.role}: ${m.text}`).join('\n');
        this.summary = await summarizerFn(`Summarize key entities and facts in 2 sentences:\n${olderText}`);
      } catch (e) {
        console.warn('Memory summarization skipped:', e);
      }
    }

    return recent;
  }

  getSummary() {
    return this.summary;
  }

  clear() {
    this.summary = '';
  }
}
