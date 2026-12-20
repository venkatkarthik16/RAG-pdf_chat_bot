import { DEFAULT_SETTINGS } from '../config/defaults.js';
import { STORAGE_KEYS, GEMINI_MODELS } from '../config/constants.js';
import { geminiLimiter } from '../utils/rateLimiter.js';

function cleanKey(raw) {
  if (typeof raw !== 'string') return '';
  return raw.trim().replace(/^['"]|['"]$/g, '').trim();
}

const knownModels = {
  generationModel: GEMINI_MODELS.GENERATION,
  judgeModel: GEMINI_MODELS.JUDGE,
  helperModel: GEMINI_MODELS.GENERATION,
  embeddingModel: GEMINI_MODELS.EMBEDDINGS
};

// A saved model id that no longer exists in the dropdowns falls back to the default
function validated(settings) {
  const out = { ...settings };
  for (const [field, models] of Object.entries(knownModels)) {
    if (!models.some((m) => m.id === out[field])) out[field] = DEFAULT_SETTINGS[field];
  }
  return out;
}

class SettingsStore {
  constructor() {
    this.settings = this.load();
    this.hasServerKey = false;
    geminiLimiter.setLimit(this.settings.rpmLimit);
  }

  load() {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.SETTINGS);
      if (stored) return validated({ ...DEFAULT_SETTINGS, ...JSON.parse(stored) });
    } catch (err) {
      console.warn('Could not read saved settings:', err);
    }
    return { ...DEFAULT_SETTINGS };
  }

  save(updates) {
    this.settings = validated({ ...this.settings, ...updates });
    geminiLimiter.setLimit(this.settings.rpmLimit);
    try {
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(this.settings));
    } catch (err) {
      console.error('Could not save settings:', err);
    }
    return this.settings;
  }

  getApiKey() {
    return cleanKey(localStorage.getItem(STORAGE_KEYS.API_KEY) || localStorage.getItem(STORAGE_KEYS.LEGACY_API_KEY));
  }

  setApiKey(key) {
    const cleaned = cleanKey(key);
    if (cleaned) localStorage.setItem(STORAGE_KEYS.API_KEY, cleaned);
    else localStorage.removeItem(STORAGE_KEYS.API_KEY);
  }

  // Asks the dev server whether GEMINI_API_KEY is set in .env
  async checkServerKey() {
    try {
      const res = await fetch('/api/gemini/status');
      this.hasServerKey = res.ok ? Boolean((await res.json()).hasServerKey) : false;
    } catch {
      this.hasServerKey = false;
    }
    return this.hasServerKey;
  }

  hasUsableCredentials() {
    return Boolean(this.getApiKey() || this.hasServerKey);
  }

  get(key) {
    return this.settings[key];
  }

  // Settings only. The API key is deliberately not part of this object.
  getAll() {
    return { ...this.settings };
  }
}

export const settingsStore = new SettingsStore();
