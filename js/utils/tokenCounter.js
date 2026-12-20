export function countTokens(text) {
  if (!text || typeof text !== 'string') return 0;
  // Combine word count and character count for robust estimation across languages
  const trimmed = text.trim();
  if (trimmed.length === 0) return 0;
  const words = trimmed.split(/\s+/).length;
  const charEstimate = Math.ceil(trimmed.length / 4);
  const wordEstimate = Math.ceil(words * 1.3);
  return Math.max(1, Math.round((charEstimate + wordEstimate) / 2));
}
